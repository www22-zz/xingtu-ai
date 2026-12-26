"""Join browser and legacy bootstrap calls onto one offline import per account."""
import asyncio
import logging

from .common import Scope
from .portable_knowledge import MARKER as STACK_MARKER
from .portable_corpus import MARKER as CORPUS_MARKER

log = logging.getLogger(__name__)


class PortableInstall:
    def __init__(self, stack, corpus):
        self.stack, self.corpus = stack, corpus
        self.platform = stack.p
        self.tasks = {}
        self.progress = {}
        self.closed = False

    def status(self, owner):
        # Never accept a user id from the request body or return another owner's
        # document ids. The polling endpoint only reports aggregate progress.
        return self.progress.get(owner, {'status': 'idle'})

    async def bootstrap(self, owner, *, background):
        task = self.tasks.get(owner)
        if not task:
            config = self.stack.config
            packages = {}
            if config.auto_import_stack:
                packages['portableKnowledge'] = (self.stack, STACK_MARKER, 1)
            if config.auto_import_corpus and (config.root/'资料库/portable/manifest.json').is_file():
                packages['portableCorpus'] = (self.corpus, CORPUS_MARKER, 7)
            if not packages or self.closed:
                return {}
            scope = Scope(user_id=owner, course_id='course-default')
            results, pending = {}, {}
            for key, (installer, marker, count) in packages.items():
                prior = self.platform.repo.read(scope, 'artifact', marker)
                if prior:
                    results[key] = prior['value']
                    if installer is self.stack and prior['value']['status'] == 'completed':
                        self.stack.repair_subject(scope)
                else:
                    pending[key] = (installer, count)
            if not pending:
                return results
            if self.platform.jobs.stopped:
                return results
            self.progress[owner] = {
                'status': 'running', 'completed': 0, 'total': sum(n for _, n in pending.values())
            }
            task = asyncio.create_task(self._run(owner, pending, results), name='portable-materials')
            self.tasks[owner] = task
        if background:
            return {'portableImport': dict(self.status(owner))}
        # A disconnected legacy caller must not cancel preparation in other tabs.
        return await asyncio.shield(task)

    async def _run(self, owner, pending, results):
        state = self.progress[owner]
        try:
            for key, (installer, count) in pending.items():
                start = state['completed']
                try:
                    if installer is self.corpus:
                        def report(done):
                            state['completed'] = start + done
                        result = await installer.ensure(owner, progress=report)
                    else:
                        result = await installer.ensure(owner)
                except Exception as exc:
                    log.warning("Bundled material preparation failed: %s", type(exc).__name__)
                    result = {'status': 'failed', 'error': 'PORTABLE_IMPORT_FAILED'}
                if result:
                    results[key] = result
                    if result['status'] in ('completed', 'skipped-existing-history'):
                        state['completed'] = start + count
            state['status'] = 'failed' if any(
                r['status'] in ('failed', 'deferred-active-index') for r in results.values()
            ) else 'completed'
            return results
        finally:
            self.tasks.pop(owner, None)

    async def close(self):
        self.closed = True
        tasks = list(self.tasks.values())
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        self.tasks.clear()
        self.progress.clear()
