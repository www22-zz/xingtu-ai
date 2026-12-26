"""Only resume an unfinished CPU parse previously submitted by the installer."""
import asyncio
import json

from .common import digest, require


async def resume_parse(kb, scope, document, key):
    if document.get('activeArtifact'):
        return document
    p = kb.p
    receipt = p.repo.read(scope, 'artifact', 'knowledge-import-' + digest(key)[:40])
    if not receipt or receipt['value']['documentId'] != document['id']:
        return document
    rows = p.db.all("SELECT id,input,status,error FROM jobs WHERE user_id=? AND course_id=? "
                    "AND type='rag-parse' AND resource='cpu' AND idempotency_key=?",
                    (scope.user_id, scope.course_id, 'knowledge-file-' + receipt['value']['signature']))
    for row in rows:
        if json.loads(row['input']).get('documentId') != document['id']:
            continue
        if row['status'] == 'cancelled' and row['error'] == 'JOB_CANCELLED':
            # Explicit user cancellation records 'cancelling' before stopping.
            if p.db.one("SELECT 1 FROM job_events WHERE job_id=? AND json_extract(event,'$.status')='cancelling'", (row['id'],)):
                return document
            p.jobs.retry(row['id'], scope.user_id)
        async with asyncio.timeout(180):
            while True:
                await p.jobs.tick()
                state = p.jobs.get(row['id'], scope.user_id)
                if state['status'] in ('succeeded', 'failed', 'cancelled', 'unknown'):
                    require(state['status'] == 'succeeded', 'PORTABLE_PARSE_FAILED')
                    return kb.rag.document(scope, document['id'], active=True)
                await asyncio.sleep(.02)
    return document
