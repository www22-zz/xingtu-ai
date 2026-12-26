"""Declarative exam-time AI capability policy and route-table auditor.

Every FastAPI route under ``/api/`` must be explicitly classified in either
``EXAM_FORBIDDEN_ROUTES`` (blocked with ``409 EXAM_AI_FORBIDDEN`` while the
account has an active exam) or ``EXAM_ALLOWED_ROUTES`` (permitted during an
exam, e.g. exam answering/submission, account auth, health, static catalog
reads).  Dynamic catch-all routers (``/api/{task:path}``,
``/api/learning/{path:path}``, ``/api/platform/{path:path}``, etc.) additionally
declare exact prefix/subpath rules in ``EXAM_FORBIDDEN_DYNAMIC_PREFIXES``.

``audit_app_routes(app)`` walks every registered route (including nested
FastAPI ``_IncludedRouter`` wrappers) and reports any unclassified ``/api/``
route so new AI endpoints cannot silently bypass the exam guard.
"""
from __future__ import annotations

import re

# Concrete FastAPI route templates forbidden while an exam is active.
EXAM_FORBIDDEN_ROUTES: frozenset[tuple[str, str]] = frozenset({
    # Core AI / speech / model testing
    ('POST', '/api/tts'),
    ('POST', '/api/platform/models/test'),
    # Learning chat, companion, framework, quiz & plan AI generation
    ('POST', '/api/learning/chat/respond'),
    ('POST', '/api/learning/space/chat/plan'),
    ('POST', '/api/learning/space/chat/quiz'),
    ('POST', '/api/learning/space/companion/chat'),
    ('POST', '/api/learning/space/companion/stream'),
    ('POST', '/api/learning/space/course-graph/continue'),
    ('POST', '/api/learning/space/framework/generate'),
    ('POST', '/api/learning/space/framework/jobs'),
    ('POST', '/api/learning/space/materials/prepare'),
    ('POST', '/api/learning/space/materials/supplement'),
    ('POST', '/api/learning/space/plan/draft'),
    ('POST', '/api/learning/space/plan/generate'),
    ('POST', '/api/learning/space/quiz/attempts/{attempt_id}/{action}'),
    ('POST', '/api/learning/space/quiz/generate'),
    ('POST', '/api/learning/space/quiz/grade'),
    ('POST', '/api/learning/space/quiz/jobs'),
    # Catalog AI exam generation, AI grading & AI diagnosis
    ('POST', '/api/learning/space/catalog/exams/ai'),
    ('GET', '/api/learning/space/catalog/exams/ai/requests'),
    ('POST', '/api/learning/space/catalog/exams/ai/requests'),
    ('GET', '/api/learning/space/catalog/exams/ai/requests/{request_id}'),
    ('POST', '/api/learning/space/catalog/exams/ai/requests/{request_id}/cancel'),
    ('GET', '/api/learning/space/catalog/exams/ai/requests/{request_id}/events'),
    ('POST', '/api/learning/space/catalog/exams/{paper_id}/ai-score'),
    ('POST', '/api/learning/space/catalog/review/diagnose'),
    # Practice AI analysis & generation
    ('GET', '/api/practice/analysis'),
    ('POST', '/api/practice/analysis'),
    ('POST', '/api/practice/analysis/candidates/{candidate_id}/submit'),
    ('GET', '/api/practice/analysis/jobs/{job_id}'),
    ('GET', '/api/practice/analysis/reports/{report_id}'),
    ('POST', '/api/practice/analysis/reports/{report_id}/chat'),
    ('POST', '/api/practice/analysis/schedule'),
    ('GET', '/api/practice/analysis/sources'),
    ('POST', '/api/practice/generation/{set_id}/resume'),
})

# Concrete FastAPI route templates explicitly allowed during an active exam
# (or dynamic dispatchers whose AI subpaths are guarded below).
EXAM_ALLOWED_ROUTES: frozenset[tuple[str, str]] = frozenset({
    # Health, auth & lifecycle
    ('GET', '/api/health'),
    ('POST', '/api/parse'),
    ('POST', '/api/platform/shutdown'),
    ('POST', '/api/account/login'),
    ('POST', '/api/account/logout'),
    ('POST', '/api/account/password'),
    ('POST', '/api/account/register'),
    ('POST', '/api/account/setup'),
    ('GET', '/api/account/status'),
    # Model configuration metadata (non-inference)
    ('GET', '/api/platform/models'),
    ('POST', '/api/platform/models'),
    ('POST', '/api/platform/models/default'),
    ('DELETE', '/api/platform/models/{profile_id}'),
    # Dynamic dispatchers (individual AI subpaths are blocked by EXAM_FORBIDDEN_DYNAMIC_PREFIXES)
    ('POST', '/api/{task:path}'),
    ('DELETE', '/api/learning/{path:path}'),
    ('GET', '/api/learning/{path:path}'),
    ('PATCH', '/api/learning/{path:path}'),
    ('POST', '/api/learning/{path:path}'),
    ('PUT', '/api/learning/{path:path}'),
    ('GET', '/api/platform/{path:path}'),
    ('PUT', '/api/platform/{path:path}'),
    ('GET', '/api/platform/knowledge/{operation}'),
    ('POST', '/api/platform/knowledge/{operation}'),
    ('GET', '/api/platform/library/{operation}'),
    ('POST', '/api/platform/library/{operation}'),
    ('GET', '/api/platform/rag/{operation}'),
    ('POST', '/api/platform/rag/{operation}'),
    ('GET', '/api/platform/workbench/{operation}'),
    ('POST', '/api/platform/workbench/{operation}'),
    # Active exam lifecycle & non-AI study space endpoints
    ('GET', '/api/learning/space/algorithm-demo/{question_id}'),
    ('GET', '/api/learning/space/attendance'),
    ('POST', '/api/learning/space/attendance'),
    ('GET', '/api/learning/space/companion/guide'),
    ('GET', '/api/learning/space/course-graph'),
    ('GET', '/api/learning/space/courses'),
    ('POST', '/api/learning/space/courses/delete'),
    ('POST', '/api/learning/space/courses/progress'),
    ('POST', '/api/learning/space/courses/save'),
    ('GET', '/api/learning/space/exams'),
    ('POST', '/api/learning/space/exams'),
    ('GET', '/api/learning/space/exams/{exam_id}'),
    ('POST', '/api/learning/space/exams/{exam_id}/{action}'),
    ('GET', '/api/learning/space/favorites'),
    ('POST', '/api/learning/space/favorites/toggle'),
    ('GET', '/api/learning/space/framework/list'),
    ('DELETE', '/api/learning/space/framework/{framework_id}'),
    ('GET', '/api/learning/space/framework/{framework_id}'),
    ('POST', '/api/learning/space/framework/{framework_id}/patch'),
    ('GET', '/api/learning/space/jobs/{job_id}'),
    ('POST', '/api/learning/space/jobs/{job_id}/cancel'),
    ('GET', '/api/learning/space/materials'),
    ('GET', '/api/learning/space/materials/concept/{concept_id}'),
    ('GET', '/api/learning/space/plan/active'),
    ('POST', '/api/learning/space/plan/adjust-preview'),
    ('POST', '/api/learning/space/plan/adopt'),
    ('GET', '/api/learning/space/plan/connectivity'),
    ('GET', '/api/learning/space/plan/list'),
    ('POST', '/api/learning/space/plan/sync-course'),
    ('POST', '/api/learning/space/plan/task/delay'),
    ('POST', '/api/learning/space/plan/task/link'),
    ('POST', '/api/learning/space/plan/task/toggle'),
    ('GET', '/api/learning/space/plan/{plan_id}'),
    ('POST', '/api/learning/space/plan/{plan_id}/practice'),
    ('POST', '/api/learning/space/plan/{plan_id}/route'),
    ('POST', '/api/learning/space/quiz/attempts'),
    ('GET', '/api/learning/space/quiz/attempts/{attempt_id}'),
    ('POST', '/api/learning/space/quiz/fixed-attempt'),
    ('GET', '/api/learning/space/quiz/list'),
    ('GET', '/api/learning/space/quiz/question/{question_id}'),
    ('GET', '/api/learning/space/today'),
    # Catalog static reads, exam taking & non-AI progress
    ('GET', '/api/learning/space/catalog/activity'),
    ('POST', '/api/learning/space/catalog/attempts'),
    ('GET', '/api/learning/space/catalog/attempts/{attempt_id}'),
    ('GET', '/api/learning/space/catalog/courses'),
    ('GET', '/api/learning/space/catalog/courses/{course_id}'),
    ('GET', '/api/learning/space/catalog/courses/{course_id}/graph'),
    ('GET', '/api/learning/space/catalog/courses/{course_id}/programming'),
    ('GET', '/api/learning/space/catalog/courses/{course_id}/progress'),
    ('GET', '/api/learning/space/catalog/courses/{course_id}/questions'),
    ('GET', '/api/learning/space/catalog/exam-frequency'),
    ('GET', '/api/learning/space/catalog/exam-index'),
    ('GET', '/api/learning/space/catalog/exam/questions'),
    ('GET', '/api/learning/space/catalog/exams'),
    ('POST', '/api/learning/space/catalog/exams'),
    ('GET', '/api/learning/space/catalog/exams/ai/templates'),
    ('DELETE', '/api/learning/space/catalog/exams/{paper_id}'),
    ('GET', '/api/learning/space/catalog/exams/{paper_id}'),
    ('POST', '/api/learning/space/catalog/exams/{paper_id}/answers'),
    ('GET', '/api/learning/space/catalog/exams/{paper_id}/report'),
    ('POST', '/api/learning/space/catalog/exams/{paper_id}/retry'),
    ('POST', '/api/learning/space/catalog/exams/{paper_id}/start'),
    ('POST', '/api/learning/space/catalog/exams/{paper_id}/submit'),
    ('GET', '/api/learning/space/catalog/favorites'),
    ('POST', '/api/learning/space/catalog/favorites'),
    ('GET', '/api/learning/space/catalog/learning-loop/evidence'),
    ('GET', '/api/learning/space/catalog/learning-loop/mastery'),
    ('GET', '/api/learning/space/catalog/learning-loop/personal/links'),
    ('POST', '/api/learning/space/catalog/learning-loop/personal/links'),
    ('POST', '/api/learning/space/catalog/learning-loop/personal/links/unlink'),
    ('POST', '/api/learning/space/catalog/learning-loop/retry'),
    ('GET', '/api/learning/space/catalog/learning-loop/retry/{operation_id}'),
    ('GET', '/api/learning/space/catalog/learning-loop/review'),
    ('GET', '/api/learning/space/catalog/learning-loop/summary'),
    ('GET', '/api/learning/space/catalog/learning-loop/weak-points'),
    ('GET', '/api/learning/space/catalog/mastery'),
    ('GET', '/api/learning/space/catalog/nodes'),
    ('GET', '/api/learning/space/catalog/nodes/{node_id}'),
    ('GET', '/api/learning/space/catalog/papers/{paper_id}'),
    ('GET', '/api/learning/space/catalog/past-papers'),
    ('GET', '/api/learning/space/catalog/past-papers/records'),
    ('DELETE', '/api/learning/space/catalog/past-papers/records/{paper_id}'),
    ('GET', '/api/learning/space/catalog/past-papers/{year}'),
    ('GET', '/api/learning/space/catalog/past-papers/{year}/records'),
    ('POST', '/api/learning/space/catalog/past-papers/{year}/start'),
    ('GET', '/api/learning/space/catalog/programming/attempts'),
    ('GET', '/api/learning/space/catalog/programming/problems'),
    ('GET', '/api/learning/space/catalog/programming/problems/{problem_id}'),
    ('GET', '/api/learning/space/catalog/programming/problems/{problem_id}/solution'),
    ('POST', '/api/learning/space/catalog/programming/run'),
    ('GET', '/api/learning/space/catalog/questions/{question_id}'),
    ('GET', '/api/learning/space/catalog/review'),
    ('GET', '/api/learning/space/catalog/review/plan'),
    ('GET', '/api/learning/space/catalog/review/variants'),
    ('GET', '/api/learning/space/catalog/sources/{source_id}'),
    ('GET', '/api/learning/space/catalog/status'),
    # Non-AI practice state & notes
    ('GET', '/api/practice/bank'),
    ('POST', '/api/practice/generation/{set_id}/cancel'),
    ('GET', '/api/practice/notes/{question_id}'),
    ('POST', '/api/practice/ops'),
    ('GET', '/api/practice/state'),
})

# Subpaths handled by dynamic catch-all dispatchers that invoke AI / RAG / tools.
EXAM_FORBIDDEN_DYNAMIC_PREFIXES: tuple[str, ...] = (
    '/api/ai',
    '/api/agent',
    '/api/topics',
    '/api/questions',
    '/api/suggestions',
    '/api/platform/rag/search',
    '/api/platform/rag/read',
    '/api/platform/tools/call',
    '/api/learning/answers',
    '/api/learning/questions/',
    '/api/learning/summary/',
    '/api/learning/compare',
    '/api/learning/graph/',
    '/api/learning/media/',
    '/api/learning/agent-runs',
    '/api/learning/space/workbench/code/analyze',
    '/api/learning/media-workspace/transcribe',
    '/api/learning/media-workspace/video',
    '/api/learning/media-workspace/video-summary',
    '/api/learning/media-workspace/synthesize',
    '/api/learning/space/media-workspace/transcribe',
    '/api/learning/space/media-workspace/video',
    '/api/learning/space/media-workspace/video-summary',
    '/api/learning/space/media-workspace/synthesize',
)


def _compile_template(template: str) -> re.Pattern[str]:
    pattern = re.sub(r'\{[^/}]+\}', r'[^/]+', template)
    return re.compile('^' + pattern + '$')


_COMPILED_FORBIDDEN: tuple[tuple[str, re.Pattern[str]], ...] = tuple(
    (method, _compile_template(template))
    for method, template in sorted(EXAM_FORBIDDEN_ROUTES)
)


def is_exam_ai_forbidden(method: str, path: str) -> bool:
    """Return True when ``(method, path)`` invokes an exam-forbidden capability."""
    upper = (method or 'GET').upper()
    if path.startswith(EXAM_FORBIDDEN_DYNAMIC_PREFIXES):
        return True
    for forbidden_method, regex in _COMPILED_FORBIDDEN:
        if forbidden_method == upper and regex.match(path):
            return True
    return False


def iter_api_routes(app) -> list[tuple[str, str]]:
    """Walk all mounted FastAPI routes (including nested ``_IncludedRouter``)."""
    found: set[tuple[str, str]] = set()

    def _walk(routes, prefix: str = '') -> None:
        for route in routes:
            if hasattr(route, 'original_router'):
                sub_prefix = prefix + getattr(getattr(route, 'include_context', None), 'prefix', '')
                _walk(route.original_router.routes, sub_prefix)
                continue
            path = getattr(route, 'path', None)
            if not path:
                continue
            full_path = prefix + path
            if not full_path.startswith('/api/'):
                continue
            methods = set(getattr(route, 'methods', set()) or set()) - {'HEAD', 'OPTIONS'}
            for method in methods:
                found.add((method.upper(), full_path))

    _walk(app.routes)
    return sorted(found)


def audit_app_routes(app) -> list[tuple[str, str]]:
    """Return any ``/api/`` route not explicitly classified in the exam policy."""
    classified = EXAM_FORBIDDEN_ROUTES | EXAM_ALLOWED_ROUTES
    return [item for item in iter_api_routes(app) if item not in classified]
