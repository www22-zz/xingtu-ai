"""Grounded Q&A, routed learning workflow, practice and persisted execution checkpoints."""
from __future__ import annotations
import asyncio
import json
import logging
import re
from contextlib import aclosing
from copy import deepcopy
from time import perf_counter
from uuid import uuid4

import httpx

from . import learning as L
from . import qa_policy as Q
from .agent_helpers import (
    COURSE_READ_TOOLS,
    LEARNING_READ_TOOLS,
    NARRATIVE_INSTRUCTION,
    _own_course_document_ids,
    bounded_stream,
    build_messages,
    grounded_answer,
    normalize_context,
    normalize_request,
    parse_model_json,
    prepare_sources,
    start_early_review,
    verified_answer_chunks,
    verified_content,
)
from .agent_learning import AgentLearningMixin
from .agent_retrieval import AgentRetrievalMixin
from .answer_cache import AnswerCache
from .chat_policy import answer_unavailable, assistant_identity_question, assistant_identity_reply
from .common import AppError, digest, dumps, require, utc_now
from .evidence_review import EvidenceReviewer
from .execution_budget import budget_scope
from .fast_qa import ClaimStream, DraftStream, fast_messages, ordinary_question
from .mcp_core import open_session, platform_registry
from .qa_latency import ResponseTiming, current_timing
from .rag import retrieve, sanitize_sources
from .rag_search import lexical, rewrite_query
from backend.agent.answer_policy import finalize_answer
from backend.agent.general_chat import general_chat
from backend.agent.tasks import conversation_reply, requires_course_evidence
from backend.agent.tool_adapter import READ_ONLY_TOOLS
from backend.core import DomainError


class Agent(AgentRetrievalMixin, AgentLearningMixin):
    def __init__(self, model, platform=None):
        self.model, self.platform = model, platform
        self.rag, self.learning = None, None

    def with_model(self, model):
        """Return a concurrency-safe shallow clone sharing platform/rag/learning with another provider."""
        clone = Agent(model, self.platform)
        clone.rag, clone.learning = self.rag, self.learning
        return clone

    def material_tool_timeout(self):
        """A remote embedding must not be cancelled by the local-tool default."""
        timeout = getattr(self.model.config, 'tool_timeout', 5)
        embedding = getattr(self.rag, 'embedding', None)
        if embedding is not None:
            timeout = max(timeout, embedding.settings.timeout+2)
        return timeout

    async def general(self, request, scope, *, fallback=False):
        provider = self.model

        class Model:
            async def stream(self, value):
                messages = [dict(message) for message in value['messages']]
                messages[0]['content'] += '用自然连贯的中文段落回答，结合用户指定的例子讲清原因，不要机械罗列定义。用户要求简答、步骤或代码时遵守其要求。' + assistant_identity_reply(provider.config)
                if fallback:
                    messages[0]['content'] += '这是一次独立的模型自主回答，不带知识库证据。直接解决当前问题；不要声称依据课程原文，不要编造引用、页码或用户私有信息。代码问题可直接给出Markdown代码块，并说明采用的约定和必要边界。'
                options = {'timeout': 90, 'fresh_connection': True} if fallback else {}
                thinking_options, _, _ = Q.thinking_options(request, provider.config)
                options.update(thinking_options)
                async with aclosing(provider.stream(messages, scope=scope, response_format=value.get('responseFormat'),
                                                    **options)) as events:
                    async for event in events:
                        yield event

        async with aclosing(general_chat(Model(), request, plain_text=True)) as events:
            async for event in events:
                yield event

    @bounded_stream
    async def direct(self, value, stream=False):
        request = normalize_request(value)
        sources, scope = self.authoritative_sources(value)
        if request.get("webSearch"):
            from .web_search import search_tavily
            if not Q.asks_no_web(request["question"]):
                public_query, _ = Q.public_web_query(
                    request["question"],
                    protected_texts=[s.get("quote", "") for s in sources if isinstance(s, dict)],
                    history=request.get("history") or (),
                )
                if public_query:
                    web_data = await search_tavily(public_query, limit=5)
                    sources.extend(web_data.get("sources", []))
        require(bool(sources), "NO_SOURCES")
        snapshot = self.evidence_snapshot(scope, sources)
        # The initial sample-only compatibility path has no server source rows.
        authoritative = self.platform and (self.current_library(scope) or self.platform.repo.all(scope, 'document') or self.platform.repo.get_workspace(self.platform.scope_user_id) or scope.course_id != 'course-default' or scope.user_id != self.platform.user_id)
        messages = build_messages(request, sources)
        config = self.model.config
        default_limit = getattr(config, 'max_output_tokens', 4096)
        options = {'thinking': {'type': 'disabled'}} if getattr(config, 'answer_thinking_disabled', False) else {}
        output_limit = min(int(getattr(config, 'answer_output_tokens', default_limit) or default_limit), default_limit)
        if stream:
            content, announced = "", False
            async with aclosing(self.model.stream(messages, scope=scope, max_output_tokens=output_limit, **options)) as events:
                async for event in events:
                    if event["type"] == "content":
                        content += event["text"]
                        require(len(content) <= 200000, "AI_INVALID_RESPONSE")
                    if not announced:
                        yield {'type': 'workflow', 'stage': 'generate', 'status': 'running', 'label': '正在核对生成内容与原文'}
                        announced = True
            require(not authoritative or self.evidence_current(scope, sources, snapshot), 'STALE_EVIDENCE')
            result = await grounded_answer(content, sources, self.model.config.model, question=request['question'], mode=request['mode'], review=EvidenceReviewer(self.model, scope))
            require(not authoritative or self.evidence_current(scope, sources, snapshot), 'STALE_EVIDENCE')
            yield verified_content(result)
            yield {"type": "done", **result}
        else:
            response = await self.model.generate(messages, scope=scope, max_output_tokens=output_limit, **options)
            require(not authoritative or self.evidence_current(scope, sources, snapshot), 'STALE_EVIDENCE')
            result = await grounded_answer(response["content"], sources, response["model"], question=request['question'], mode=request['mode'], review=EvidenceReviewer(self.model, scope))
            require(not authoritative or self.evidence_current(scope, sources, snapshot), 'STALE_EVIDENCE')
            yield {"type": "done", **result}

    @bounded_stream
    async def workflow(self, value):
        request = normalize_request(value)
        request['_documentScoped'] = isinstance(value.get('documentIds'), list)
        request['_singleDocumentScope'] = isinstance(value.get('documentIds'), list) and len(value['documentIds']) == 1
        request['_explicitScope'] = False
        selection = None
        if "libraryScope" in value:
            from .personal_library_search import PersonalLibrarySearch, normalize_library_scope
            require(self.platform is not None and self.rag is not None and request["mode"] == "ask",
                    "INVALID_LIBRARY_SCOPE")
            require(value.get("documentIds") is None, "INVALID_LIBRARY_SCOPE")
            selection = normalize_library_scope(value["libraryScope"])
            search = PersonalLibrarySearch(self.platform, self.platform.scope_user_id)
            request["_librarySelection"] = selection
            request["_libraryGroups"] = search.resolve(selection)
            if selection["mode"] != "auto":
                request["_explicitScope"] = True
                request["scopeKind"] = "explicit"
                request["_libraryWebSuppressed"] = request["webSearch"]
                request["webSearch"] = False
            else:
                require(request["scopeKind"] != "explicit", "INVALID_LIBRARY_SCOPE")
        identity = assistant_identity_question(request['question'], request['mode'])
        local_reply = identity or bool(conversation_reply(request['question'], request['mode']))
        context = None
        auto_candidate = False
        scope, run_id, version, done = None, None, None, False
        lazy_auto = False
        if (self.platform and not local_reply and value.get('courseId')
                and request['scopeKind'] in ('default', 'none') and value.get('documentIds') is None):
            scope = self.platform.scope(value['courseId'])
            lazy_auto = self._auto_rag_eligible(request, scope) and self._auto_rag_precheck(request)
        if self.platform and (local_reply or lazy_auto or selection and selection["mode"] != "auto"):
            # Deterministic replies never read course context. A default-scope
            # automatic turn also needs it only if the model calls the RAG tool.
            # Keep course authorization and run persistence in both paths.
            course_id = value.get('courseId')
            ws = self.platform.repo.get_workspace(self.platform.scope_user_id) if not course_id else None
            if scope is None:
                scope = self.platform.scope(course_id or (ws['data']['activeId'] if ws else 'course-default'))
            document_ids = value.get('documentIds')
            require(document_ids is None or isinstance(document_ids, list) and len(document_ids) <= 100
                    and all(isinstance(i, str) for i in document_ids), 'INVALID_FILTER')
            context = {"library": []}
            if lazy_auto:
                request['_scopeLibraryDeferred'] = True
            if (selection or scope.user_id != self.platform.user_id or scope.course_id != 'course-default' or ws
                    or self.platform.db.one('SELECT 1 FROM workspaces WHERE user_id=?', (scope.user_id,))
                    or self.platform.db.one("SELECT 1 FROM entities WHERE user_id=? AND course_id=? "
                                            "AND kind IN ('document', 'source') AND deleted=0 LIMIT 1",
                                            (scope.user_id, scope.course_id))):
                run_id = "run-"+str(uuid4())
                version = self.platform.repo.put(scope, "run", run_id, {"status": "running", "question": request["question"], "startedAt": utc_now()}, 0)["version"]
        elif self.platform:
            ws = self.platform.repo.get_workspace(self.platform.scope_user_id)
            scope = self.platform.scope(value.get('courseId') or (ws['data']['activeId'] if ws else 'course-default'))
            scope_documents, scope_sources = None, None
            if identity:
                library = []
            else:
                scope_documents, scope_sources = self._private_scope_rows(scope)
                library = self._library_from_rows(scope, scope_documents, scope_sources)
            if ws or library or (scope_documents if scope_documents is not None else self.platform.repo.all(scope, 'document')) or scope.course_id != 'course-default' or scope.user_id != self.platform.user_id:
                course = next((c for c in ws['data']['courses'] if c['id'] == scope.course_id), None) if ws else None
                course_data = course['data'] if course else {}
                full_ids = {s["id"] for s in library}
                full_document_ids = {s.get("documentId") for s in library if s.get("documentId")}
                # Top-level request.sources is a browser preview/hit list, not an
                # authoritative scope restriction.  Only explicit documentIds or an
                # explicit context.library selection may narrow the default full
                # authorized course scope.  (Otherwise the built-in demo preview
                # source ids in a browser request hid every uploaded server document.)
                context_value = value.get("context") if isinstance(value.get("context"), dict) else {}
                # The browser always sends a bounded context.library preview in
                # workflow mode.  It is only a scope restriction when the client
                # explicitly asks for an explicit scope (or is a legacy client
                # that omitted scopeKind); scopeKind=default/none means the full
                # authorized course scope remains available.
                raw_scope_kind = value.get("scopeKind")
                explicit_selection = (isinstance(context_value.get("library"), list)
                                      and raw_scope_kind in (None, "explicit"))
                selected = context_value.get("library") if explicit_selection else []
                selected_ids = {s if isinstance(s, str) else s.get("id") for s in selected if isinstance(s, (str, dict))} if isinstance(selected, list) else set()
                document_ids = value.get('documentIds')
                require(document_ids is None or isinstance(document_ids, list) and len(document_ids) <= 100 and all(isinstance(i, str) for i in document_ids), 'INVALID_FILTER')
                own_document_ids = _own_course_document_ids(self.platform, self.rag, scope,
                                                            documents=scope_documents, sources=scope_sources)
                narrowed_documents = bool(document_ids is not None and own_document_ids
                                          and (own_document_ids - set(document_ids)))
                default_document_scope = bool(
                    document_ids is not None and not narrowed_documents
                    and raw_scope_kind != "explicit")
                narrowed_selection = bool(explicit_selection and selected_ids and full_ids
                                          and (full_ids - selected_ids) and not default_document_scope)
                request['_explicitScope'] = bool(request.get('scopeKind') == 'explicit' or narrowed_documents or narrowed_selection)
                if document_ids is not None and not default_document_scope:
                    library = [s for s in library if s.get('documentId') in document_ids]
                elif explicit_selection and selected_ids and not default_document_scope:
                    library = [s for s in library if s["id"] in selected_ids]
                if self.rag and request.get('_singleDocumentScope'):
                    # Host-only rules may need a low-ranked code continuation.
                    # This is already permission-filtered and is never sent to a model.
                    request['_calculationSources'] = library
                # The new policy stream may search the full authorized scope, not
                # the bounded 48-item prompt context.  Keep the permission-filtered
                # library and document/source restrictions as server-owned data.
                request['_scopeLibrary'] = list(library)
                if document_ids is not None and not default_document_scope:
                    request['_scopeDocumentIds'] = list(document_ids)
                    request['_allowedSourceIds'] = None
                elif explicit_selection and selected_ids and not default_document_scope:
                    request['_scopeDocumentIds'] = sorted({s['documentId'] for s in library if s.get('documentId')})
                    request['_allowedSourceIds'] = set(selected_ids)
                else:
                    request['_scopeDocumentIds'] = None
                    request['_allowedSourceIds'] = None
                # Keep current question hits ahead of the bounded browser context.
                if not identity:
                    previous = (value.get('context') or {}).get('previousSourceIds', []) if L.refers_previous(request['question']) else []
                    previous = [key for key in previous if isinstance(key, str)][:3] if isinstance(previous, list) else []
                    request['_previousSourceIds'] = previous
                    auto_candidate = (self._auto_rag_eligible(request, scope, explicit_scope=request['_explicitScope'])
                                      and self._auto_rag_precheck(request))
                    request['_autoRagCandidate'] = auto_candidate
                    if not auto_candidate:
                        query = rewrite_query(request['question'], request['history']) if L.refers_previous(request['question']) else request['question']
                        hits = ([source for _, source in lexical(query, library, limit=24)] if self.rag
                                else retrieve(query, library))
                        hits += [s for s in library if s['id'] in previous and s['id'] not in {h['id'] for h in hits}]
                        library = hits+[s for s in library if s['id'] not in {h['id'] for h in hits}]
                if auto_candidate:
                    # The auto-RAG path only needs the authorized library as a
                    # fallback for _retrieve_full; it never reads questions,
                    # attempts or the bounded normalize_context snapshot.
                    context = {"library": request["_scopeLibrary"]}
                else:
                    context = normalize_context({"library": library, "questions": self.platform.repo.all(scope, "question"), "records": self.platform.repo.all(scope, "attempt"), "examDate": course_data.get("examDate"), "minutes": course_data.get("minutes"), "previousSourceIds": (value.get("context") or {}).get("previousSourceIds")})
                run_id = "run-"+str(uuid4())
                version = self.platform.repo.put(scope, "run", run_id, {"status": "running", "question": request["question"], "startedAt": utc_now()}, 0)["version"]
        if context is None:
            context = {"library": []} if local_reply else normalize_context(value.get("context"), request["sources"])
        timing = current_timing.get()
        if timing:
            timing.mark('contextReady')
        try:
            source_stream = (self.policy_stream(request, context, scope, bool(run_id))
                             if request.get('mode') == 'ask' else
                             self._learning_stream(request, context, scope, bool(run_id)))
            async with aclosing(source_stream) as events:
                async for event in events:
                    if run_id:
                        if event["type"] == "workflow":
                            self.platform.repo.put(scope, "checkpoint", run_id, {"stage": event["stage"], "status": event["status"], "at": utc_now(), **({'agent': event['agent']} if 'agent' in event else {})})
                        if event["type"] == "done":
                            event = {**event, 'sourceDetails': self.source_details(scope, event.get('sources', []))}
                            event = {**event, 'timings': current_timing.get().snapshot()}
                            outcome = event.get('agent', {}).get('status')
                            answer_status = event.get('answerStatus')
                            if outcome == 'awaiting_user':
                                status = 'awaiting_user'
                            elif answer_status == 'partial' or outcome == 'partial':
                                status = 'partial'
                            elif answer_status in ('unavailable', 'stale', 'cancelled'):
                                status = 'failed'
                            else:
                                status = 'succeeded'
                            version = self.platform.repo.put(scope, "run", run_id, {"status": status, "question": request["question"], "result": event, "finishedAt": utc_now()}, version)["version"]
                            done = True
                        event = {**event, "runId": run_id}
                    yield event
        finally:
            if run_id and not done:
                cancelling = bool(asyncio.current_task().cancelling())
                active_timing = current_timing.get()
                if cancelling and active_timing is not None:
                    active_timing.cancelled = True
                timing_snapshot = active_timing.snapshot()
                interrupted = "cancelled" if cancelling else "interrupted"
                if not timing_snapshot.get("failure"):
                    timing_snapshot["failure"] = "STREAM_CANCELLED" if interrupted == "cancelled" else "STREAM_INTERRUPTED"
                self.platform.repo.put(scope, "run", run_id, {"status": interrupted, "question": request["question"], "finishedAt": utc_now(), "failure": timing_snapshot.get("failure"), "activeStage": timing_snapshot.get("activeStage"), "timings": timing_snapshot}, version)

    async def policy_stream(self, request, context, scope, stored):
        """Refactored ask-mode routing: guide/data tools, explicit Planner only, augmented or strict answer."""
        personal_selection = request.get("_librarySelection", {}).get("mode") in ("libraries", "files")
        config = self.model.config
        timing = current_timing.get()
        intent = L.route_task(request["question"], request["mode"])
        trace, tool_calls, notices = [], [], []
        seen_notices = set()

        def add_notice(code, message):
            if code and code not in seen_notices:
                seen_notices.add(code)
                notices.append({"code": code, "message": message})

        def mark(stage, label, status="running"):
            event = {"stage": stage, "label": label, "status": status}
            trace.append(event)
            return {"type": "workflow", **event, **({"toolCalls": deepcopy(tool_calls)} if tool_calls else {})}

        def begin_tool(name, arguments=None):
            tool_calls.append({"id": str(len(tool_calls) + 1), "tool": name,
                               "arguments": arguments or {}, "status": "running"})
            return mark("tool", "正在调用只读工具：" + name)

        def tool_result(value):
            text = dumps(value)
            tool_calls[-1].update(status="completed", data=value if len(text.encode("utf-8")) <= 6000
                                  else {"truncated": True, "preview": text[:1500]})

        def finish(answer, sources=None, **extra):
            source_list = list(sources or [])
            base = {"type": "done", "ok": True, "answer": answer,
                    "sources": list(dict.fromkeys(s["id"] for s in source_list)),
                    "sourceDetails": [], "sourceObjects": prepare_sources(source_list), "knowledgePoints": [],
                    "model": getattr(config, "model", "unconfigured"),
                    "sourcePolicy": request["sourcePolicy"], "scopeKind": request["scopeKind"],
                    "workflow": {"intent": intent, "steps": trace},
                    "answerStatus": "answered", "semanticReview": "not_run", "deepThinkApplied": "disabled",
                    **({"toolCalls": deepcopy(tool_calls)} if tool_calls else {})}
            result = {**base, **extra}
            if timing and result.get("answerStatus") in ("unavailable", "partial", "stale", "cancelled") and not timing.failure:
                timing.failure = result.get("reason") or str(result.get("answerStatus")).upper()
            return result

        # 1. Identity and greeting are fixed host facts, never model calls.
        if assistant_identity_question(request["question"], request["mode"]):
            if timing:
                timing.route = "assistant-info"
            yield finish(assistant_identity_reply(config), [], engine="assistant-info",
                         verification="server-config", model=getattr(config, "model", "unconfigured"),
                         skipSuggestions=True)
            return
        greeting = conversation_reply(request["question"], request["mode"])
        if greeting:
            if timing:
                timing.route = "local-conversation"
            yield finish(greeting, [], engine="local-workflow", verification="local-fixed",
                         model="local-conversation", skipSuggestions=True)
            return

        question, history, page = request["question"], request["history"], request.get("page")
        # 2. System-guide questions are answered only from the real guide index.
        probe = question
        if L.refers_previous(question) and history:
            prev_user = next((m["content"] for m in reversed(history) if m.get("role") == "user" and isinstance(m.get("content"), str)), "")
            if prev_user:
                probe = str(prev_user)[:200] + " " + question
        try:
            guide_question = not personal_selection and Q.main_is_system_question(probe, page)
        except Exception:
            guide_question = False
        if guide_question:
            if timing:
                timing.route = "system-guide"
            yield mark("route", "正在查找系统使用指南", "completed")
            knowledge = await self._guide_knowledge()
            matches, warnings = [], []
            query = Q.planner_context_query(question, history, page)
            if knowledge is not None:
                try:
                    found = await knowledge.search(query, limit=5, gate_text=probe)
                    if getattr(found, "status", None) == "ok":
                        matches = list(getattr(found, "matches", []) or [])
                    warnings = list(getattr(found, "warnings", []) or [])[:8]
                except Exception:
                    warnings = ["GUIDE_SEARCH_FAILED"]
            guide_sources = Q.guide_source_objects(matches, 6)
            links = Q.guide_links(matches, 4)
            if guide_sources:
                yield mark("validate", "已依据系统使用指南核对真实入口", "completed")
                yield finish(Q.guide_answer_text(question, matches, guide_sources), guide_sources,
                             engine="system-guide", verification="guide-source", model="local-guide",
                             links=links, skipSuggestions=True, notices=notices,
                             webStatus={"status": "disabled"},
                             retrieval={"status": "guide", "warnings": warnings, "conflicts": []})
                return
            if knowledge is not None:
                try:
                    known = knowledge.known_areas(6)
                    links = [{"title": str(item.get("title") or "相关页面")[:60], "hash": item["hash"]}
                             for item in known if isinstance(item, dict) and item.get("hash") in Q.KNOWN_PAGE_HASHES][:4]
                except Exception:
                    links = []
            yield mark("validate", "系统使用指南未收录该功能，未编造入口", "degraded")
            yield finish(Q.not_found_text(), [], engine="guide-not-found", verification="guide-no-source",
                         model="local-guide", links=links, skipSuggestions=True, notices=notices,
                         webStatus={"status": "disabled"}, reason="GUIDE_NOT_FOUND",
                         retrieval={"status": "guide_not_found", "warnings": warnings, "conflicts": []})
            return

        # 3. Deterministic host-only rule calculation (never a model answer).
        calculation_sources = request["_calculationSources"] if "_calculationSources" in request else context["library"]
        calculated = None
        if stored and self.rag and intent == "ask" and request.get("_singleDocumentScope"):
            from .queue_calculation import answer as calculate_queue
            calculated = calculate_queue(question, calculation_sources)
            if calculated:
                try:
                    documents = set()
                    for source in calculated["sources"]:
                        details = self.source_details(scope, [source["id"]])
                        require(bool(details), "CALCULATION_SCOPE_AMBIGUOUS")
                        documents.add(details[0].get("documentId"))
                    require(len(documents) == 1, "CALCULATION_SCOPE_AMBIGUOUS")
                    require(self.evidence_current(scope, calculated["sources"]), "STALE_EVIDENCE")
                except AppError:
                    calculated = None
            if calculated and not getattr(config, "api_key", ""):
                if timing:
                    timing.route = "course-rule-calculation"
                yield mark("calculate", "已核对所选资料规则，正在本地计算结果", "completed")
                require(self.evidence_current(scope, calculated["sources"]), "STALE_EVIDENCE")
                yield finish(calculated["answer"], calculated["sources"], model="local-course-rule-calculation",
                             engine="local-workflow", verification="calculated-from-cited-rules",
                             calculation=calculated["calculation"], skipSuggestions=True,
                             webStatus={"status": "disabled"} if not request.get("webSearch") else
                                       {"status": "skipped", "reason": "RULE_CALCULATION"})
                return

        # 4. Explicit multi-dependency learning task -> existing read-only Planner.
        study = not personal_selection and intent in ("plan", "review")
        data_intents = Q.personal_data_intents(question) if not personal_selection else set()
        planner_wanted = not personal_selection and Q.requires_planner(question, intent)
        can_planner = bool(self.platform is not None and scope is not None and
                           getattr(config, "agent_planning_enabled", False) and getattr(config, "api_key", "") and
                           getattr(self.model, "supports_planning", True))
        if planner_wanted and can_planner:
            if timing:
                timing.route = "agent"
                timing.planner = True
            yield mark("route", "正在分析多步学习任务", "completed")
            try:
                from .learning_integration import stream_readonly_agent
                async with aclosing(stream_readonly_agent(self, request, context, scope, True)) as events:
                    async for event in events:
                        if event.get("type") == "done":
                            event = {**event, "sourcePolicy": "augmented", "scopeKind": request["scopeKind"]}
                        yield event
            except asyncio.CancelledError:
                raise
            except Exception as error:
                code = getattr(error, "code", None) or "AGENT_FAILED"
                yield mark("generate", "学习任务处理未完成", "degraded")
                yield finish(answer_unavailable(code, configured=bool(getattr(config, "api_key", ""))), [],
                             engine="local-workflow", answerStatus="unavailable", verification="not-generated",
                             reason=code, skipSuggestions=True)
            return
        if study or data_intents:
            if not planner_wanted:
                pass
            async for event in self._fixed_learning_stream(request, context, scope, stored,
                                                           study=study, data_intents=data_intents):
                yield event
            return

        # 4b. Opt-in model-decided on-demand RAG (default augmented ask only).
        policy = request["sourcePolicy"]
        web_requested = bool(request.get("webSearch"))
        if calculated is None and self._auto_rag_eligible(request, scope, explicit_scope=request.get("_explicitScope", False)):
            async for event in self._auto_rag_stream(request, context, scope, stored, trace, tool_calls,
                                                     mark, finish, add_notice, notices, intent):
                yield event
            return

        # 5. Trusted retrieval over the full authorized scope (course + optional public web).
        web_state = {"status": "disabled"}
        web_sources = []
        if timing:
            timing.route = "augmented-rag" if policy == "augmented" else "strict-rag"
        yield mark("retrieve", "正在检索授权范围内的课程资料")
        retrieval = await self._retrieve_full(request, context, scope)
        evidence = list(retrieval.get("sources") or [])
        if evidence:
            yield mark("retrieve", "找到 %d 个相关原文片段" % len(evidence), "completed")
        else:
            yield mark("retrieve", "当前资料中没有找到足够依据", "completed")
            if personal_selection:
                add_notice("INSUFFICIENT_LIBRARY_EVIDENCE", "所选资料未找到足够依据。若提供通用知识，将标为补充说明。")
        retrieval_meta = {"status": retrieval.get("status", "insufficient"),
                          "warnings": list(retrieval.get("warnings") or [])[:12],
                          "conflicts": list(retrieval.get("conflicts") or [])[:8]}
        if retrieval.get("error"):
            retrieval_meta["fallbackReason"] = retrieval["error"]
        warning_messages = {
            "VECTOR_INDEX_UNAVAILABLE": "部分或全部课程资料尚未建立与当前模型匹配的向量索引，本轮使用关键词检索。",
            "VECTOR_API_UNAVAILABLE": "向量检索服务本次不可用，已降级为关键词检索。",
            "EMBEDDING_UNAVAILABLE": "当前未配置向量检索，本轮使用关键词检索。",
            "RERANK_UNAVAILABLE": "当前未配置重排服务，本轮使用融合排序。",
            "RAG_SEARCH_FALLBACK": "图检索/向量检索本次未完成，已用授权范围内的关键词检索兜底。",
        }
        for code in retrieval_meta["warnings"]:
            if code == "LOW_RELEVANCE_FILTERED":
                continue
            add_notice(code, warning_messages.get(code, "检索能力出现降级（%s），已使用可用的授权检索结果。" % code))
        if retrieval_meta["conflicts"]:
            add_notice("RETRIEVAL_CONFLICT_HINT", "检索结果中可能出现相互矛盾或否定表述，已在资料上下文中标记，请结合原文核对。")
        request["_retrieval_meta"] = retrieval_meta
        if request.get("_libraryWebSuppressed"):
            web_state = {"status": "skipped", "reason": "EXPLICIT_LIBRARY_SCOPE"}
            add_notice("WEB_SEARCH_SKIPPED", "本轮仅在所选资料范围检索，未联网。")

        if web_requested:
            if policy == "strict":
                web_state = {"status": "skipped", "reason": "STRICT_SOURCE_POLICY"}
                add_notice("WEB_SEARCH_SKIPPED", "严格资料模式仅依据指定资料，本轮未联网；回答不包含网络内容。")
            elif Q.asks_no_web(question):
                web_state = {"status": "skipped", "reason": "USER_REQUESTED_OFFLINE"}
                add_notice("WEB_SEARCH_SKIPPED", "按你的要求本轮未联网；回答不包含网络内容。")
            else:
                protected = [str(item.get("quote") or "") for item in (request.get("_scopeLibrary") or context.get("library") or [])
                             if isinstance(item, dict)] + [str(item.get("title") or "") for item in (request.get("_scopeLibrary") or context.get("library") or []) if isinstance(item, dict)]
                public_query, why = Q.public_web_query(question, protected_texts=protected, history=history)
                if why:
                    web_state = {"status": "skipped", "reason": why}
                    if why == "PRIVATE_QUERY":
                        add_notice("WEB_SEARCH_PRIVATE_SKIPPED", "问题可能包含私有资料或历史内容，未自动发送到联网搜索；本轮不包含网络查证。")
                    else:
                        add_notice("WEB_SEARCH_SKIPPED", "问题不足以形成公开检索词，本轮未联网。")
                else:
                    if timing:
                        timing.web_calls += 1
                    yield mark("web_search", "正在联网搜索公开资料")
                    yield begin_tool("search_web", {"limit": 5})
                    try:
                        web_state, web_sources, trace_result = await self._search_web_public(public_query, context, scope, stored)
                        tool_result(trace_result)
                    except asyncio.CancelledError:
                        raise
                    except Exception as error:
                        if tool_calls and tool_calls[-1].get("status") == "running":
                            tool_calls[-1].update(status="failed", data={"error": getattr(error, "code", None) or "WEB_SEARCH_FAILED"})
                        web_state = {"status": "failed", "reason": "WEB_SEARCH_TIMEOUT" if isinstance(error, (TimeoutError, asyncio.TimeoutError, httpx.TimeoutException)) else "WEB_SEARCH_FAILED"}
                    if web_state["status"] == "ok":
                        yield mark("web_search", "联网搜索完成，获取到 %d 条公开网页线索" % len(web_sources), "completed")
                    elif web_state["status"] == "no_results":
                        add_notice("WEB_SEARCH_EMPTY", "联网检索已执行，但没有返回相关网页；本轮回答不包含实时网页依据。")
                        yield mark("web_search", "联网检索已执行但无相关结果", "completed")
                    elif web_state["status"] == "failed":
                        reason = web_state.get("reason")
                        if reason == "WEB_SEARCH_NOT_CONFIGURED":
                            add_notice("WEB_SEARCH_NOT_CONFIGURED", "联网搜索服务未配置，未执行外部检索；本轮回答不包含实时网页依据。")
                        else:
                            add_notice("WEB_SEARCH_FAILED", "联网检索未成功；本轮回答不包含实时网页依据，不会把模型知识冒充已查证结果。")
                        yield mark("web_search", "联网检索未成功，本轮不包含实时网页依据", "degraded")
                    else:
                        add_notice("WEB_SEARCH_SKIPPED", "联网搜索未执行；本轮回答不包含网络内容。")
                        yield mark("web_search", "联网搜索未执行", "degraded")

        # 6. Strict evidence-only path: structured claims + full-prose review, fail closed.
        if policy == "strict":
            if timing:
                timing.route = "strict-rag"
            try:
                async for event in self._strict_stream(request, context, scope, stored, evidence, calculated,
                                                       notices, trace, tool_calls, mark, web_state=web_state):
                    yield event
            except asyncio.CancelledError:
                raise
            except Exception as error:
                error_code = getattr(error, "code", None)
                stale = bool(stored and evidence and (error_code == "STALE_EVIDENCE" or not self.evidence_current(scope, evidence)))
                code = "STALE_EVIDENCE" if stale else (error_code or ("AI_TIMEOUT" if isinstance(error, (TimeoutError, httpx.TimeoutException)) else "AI_GENERATION_FAILED"))
                yield mark("validate", "严格资料核对未完成，未发布未核验正文", "degraded")
                if stale:
                    yield finish("资料已更新或移除，请重新选择有效资料后再提问。", [],
                                 engine="local-workflow", answerStatus="stale", reason="STALE_EVIDENCE",
                                 verification="not-generated", semanticReview="claims-and-prose",
                                 deepThinkApplied="disabled", notices=notices, webStatus=web_state,
                                 retrieval=request.get("_retrieval_meta") or {}, skipSuggestions=True)
                else:
                    yield finish(answer_unavailable(code, configured=bool(getattr(config, "api_key", ""))), evidence,
                                 engine="local-workflow", answerStatus="unavailable", reason=code,
                                 verification="not-generated", semanticReview="claims-and-prose",
                                 deepThinkApplied="disabled", notices=notices, webStatus=web_state,
                                 retrieval=request.get("_retrieval_meta") or {}, skipSuggestions=True)
            return

        # 7. Default augmented path: one text generation, real progressive Markdown SSE.
        sources = evidence + list(web_sources)
        if not sources and web_state.get("status") in ("ok", "no_results", "failed"):
            timing.route = "augmented-web"
        elif not sources:
            timing.route = "augmented-general"
        else:
            timing.route = "augmented-web" if web_sources else "augmented-rag"
        options, applied, deep_notice = Q.thinking_options(request, config)
        if deep_notice:
            add_notice(deep_notice["code"], deep_notice["message"])
        extra = {"retrieval": retrieval_meta, "scope": {"kind": request["scopeKind"], "page": page}}
        if calculated:
            extra["calculation"] = calculated["calculation"]
        messages = Q.augmented_messages(question, history, sources, web_status=web_state,
                                        notices=notices, guide=False, extra=extra)
        if personal_selection:
            messages[0]["content"] += (
                "\n本轮仅检索用户所选资料。清楚区分有引用的资料依据与通用知识补充。"
                "如果来源列表为空，先明确说明没有找到足够的资料依据。")
        default_limit = getattr(config, "max_output_tokens", 4096)
        output_limit = min(int(getattr(config, "answer_output_tokens", default_limit) or default_limit), default_limit)
        course_sources = list(evidence)
        snapshot = self.evidence_snapshot(scope, course_sources) if stored else None
        evidence_guard = None
        if stored and course_sources:
            try:
                from .corpus_cache import EvidenceVersionGuard
                evidence_guard = EvidenceVersionGuard(self.platform, scope, course_sources)
            except Exception:
                evidence_guard = None
        raw, announced, closed = "", False, False
        visible_raw = ""
        followup_filter = Q.FollowupStreamFilter()
        model_name = getattr(config, "model", "unconfigured")
        yield mark("generate", "正在结合资料组织回答")

        def close_content():
            return {"type": "content", "text": '"}', "model": model_name, "format": "markdown"}

        try:
            async with aclosing(self.model.stream(messages, scope=scope, max_output_tokens=output_limit, **options)) as events:
                async for event in events:
                    kind = event.get("type")
                    if kind == "reasoning":
                        if isinstance(event.get("text"), str):
                            yield event
                        continue
                    if kind != "content":
                        continue
                    chunk = event.get("text", "")
                    if not isinstance(chunk, str) or not chunk:
                        continue
                    raw += chunk
                    require(len(raw) <= 200000, "AI_INVALID_RESPONSE")
                    model_name = event.get("model", model_name)
                    if stored and course_sources:
                        if evidence_guard is not None and evidence_guard.current():
                            pass
                        elif not self.evidence_current(scope, course_sources, snapshot):
                            raise AppError("STALE_EVIDENCE")
                        elif evidence_guard is not None:
                            evidence_guard.refresh()
                    visible_piece = followup_filter.feed(chunk)
                    if not visible_piece:
                        continue
                    visible_raw += visible_piece
                    if not announced and not visible_raw.strip():
                        # Buffer whitespace-only prefixes so an empty/whitespace response
                        # never emits a misleading content envelope before unavailable.
                        continue
                    encoded = json.dumps(visible_raw if not announced else visible_piece, ensure_ascii=False)[1:-1]
                    fragment = ('{"answer":"' if not announced else "") + encoded
                    announced = True
                    yield {"type": "content", "text": fragment, "model": model_name, "format": "markdown"}
            flushed = followup_filter.flush()
            if flushed:
                visible_raw += flushed
                if announced or visible_raw.strip():
                    encoded = json.dumps(visible_raw if not announced else flushed, ensure_ascii=False)[1:-1]
                    fragment = ('{"answer":"' if not announced else "") + encoded
                    announced = True
                    yield {"type": "content", "text": fragment, "model": model_name, "format": "markdown"}
            if not raw.strip():
                raise AppError("AI_EMPTY")
            if announced and not closed:
                yield close_content()
                closed = True
            if stored and course_sources and not self.evidence_current(scope, course_sources, snapshot):
                raise AppError("STALE_EVIDENCE")
            body, suggested = Q.split_followup_suggestions(raw)
            cleaned, cited = Q.sanitize_citations(body, len(sources), compact=True)
            if not cleaned:
                raise AppError("AI_EMPTY")
            cited_sources = [sources[i - 1] for i in sorted(cited) if 1 <= i <= len(sources)]
            cited_numbers = list(range(1, len(cited_sources) + 1))
            cited_web = any(Q.source_kind(source) == "web" for source in cited_sources)
            if not sources:
                engine, verification = "general-chat", "general-knowledge"
            elif cited_sources:
                engine = "augmented-web" if cited_web else "augmented-rag"
                verification = "sources-validated"
            else:
                engine = "augmented-web" if web_sources else "augmented-rag"
                verification = "sources-not-cited"
            yield mark("validate", "回答与合法引用来源已整理" if cited_sources else ("通用知识回答已完成" if not sources else "回答未标注来源，未展示未引用资料"), "completed")
            yield finish(cleaned, cited_sources, engine=engine, verification=verification, model=model_name,
                         semanticReview="not_run", deepThinkApplied=applied, webStatus=web_state,
                         retrieval=retrieval_meta, notices=notices, citedSources=cited_numbers,
                         skipSuggestions=True,
                         **({"suggestedQuestions": suggested} if suggested else {}))
        except asyncio.CancelledError:
            raise
        except Exception as error:
            stale = bool(stored and course_sources and not self.evidence_current(scope, course_sources, snapshot))
            if announced and not closed:
                try:
                    yield close_content()
                except Exception:
                    pass
                closed = True
            if stale:
                # Retract the affected body as well as its citations: a completed done
                # must never keep publishing text generated against now-invalid evidence.
                retract = "资料在生成过程中发生变化，已停止生成并撤回本轮正文与引用。请重新选择或确认有效资料后再提问。"
                add_notice("STALE_EVIDENCE", "资料在生成过程中发生变化，已停止生成并撤回本轮正文与引用。")
                yield finish(retract, [],
                             engine="augmented-rag" if sources else "general-chat", answerStatus="stale",
                             verification="not-generated", reason="STALE_EVIDENCE", model=model_name,
                             semanticReview="not_run", deepThinkApplied=applied, webStatus=web_state,
                             retrieval=retrieval_meta, notices=notices, skipSuggestions=True, citedSources=[])
                return
            if raw.strip():
                reason = getattr(error, "code", None) or ("AI_TIMEOUT" if isinstance(error, (TimeoutError, httpx.TimeoutException)) else "AI_GENERATION_FAILED")
                body_partial, _ = Q.split_followup_suggestions(raw)
                cleaned, cited = Q.sanitize_citations(body_partial, len(sources), compact=True)
                cited_sources = [sources[i - 1] for i in sorted(cited) if 1 <= i <= len(sources)]
                cited_numbers = list(range(1, len(cited_sources) + 1))
                add_notice("ANSWER_PARTIAL", "回答生成中断，以下为已接收到的部分内容；未完成的部分不会补写或重试。")
                yield mark("generate", "回答生成中断，已保留部分内容", "degraded")
                done = finish(cleaned if cleaned else "回答生成中断，未完成。", cited_sources,
                              engine="augmented-web" if web_sources else ("augmented-rag" if sources else "general-chat"),
                              answerStatus="partial", verification="partial-answer", reason=reason, model=model_name,
                              semanticReview="not_run", deepThinkApplied=applied, webStatus=web_state,
                              retrieval=retrieval_meta, notices=notices, skipSuggestions=True,
                              citedSources=cited_numbers)
                yield done
                return
            reason = getattr(error, "code", None) or ("AI_TIMEOUT" if isinstance(error, (TimeoutError, httpx.TimeoutException)) else "AI_GENERATION_FAILED")
            if not getattr(config, "api_key", ""):
                reason = "AI_UNAVAILABLE"
            add_notice("ANSWER_UNAVAILABLE", "本次回答未能完成，未生成可用正文；没有自动重试。")
            yield mark("generate", "回答未能完成，未生成可用正文", "degraded")
            configured = bool(getattr(config, "api_key", ""))
            if not sources and not configured:
                failure_answer = "当前尚未配置 AI 问答服务（文字模型 API 密钥），本次未生成回答；请管理员完成配置后重试。"
            elif not sources:
                failure_answer = "这次 AI 回答未能完成，未生成可用正文；没有自动重试。"
            else:
                failure_answer = answer_unavailable(reason, configured=configured)
            yield finish(failure_answer, sources,
                         engine="general-chat-unavailable", answerStatus="unavailable", verification="not-generated",
                         reason=reason, model=model_name, semanticReview="not_run", deepThinkApplied=applied,
                         webStatus=web_state, retrieval=retrieval_meta, notices=notices, skipSuggestions=True)
