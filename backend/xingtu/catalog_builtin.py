"""Install the reviewed public courses without editing any existing course."""
import json
from pathlib import Path

from .catalog import CatalogRepository
from .catalog_course_content import import_incremental
from .common import digest, dumps, require
from .question_audit import AUDIT_VERSION, content_hash


DATA = Path(__file__).with_name('data') / 'redesign'
COURSES = ('data-structures', 'computer-organization', 'operating-system', 'computer-network',
           'database', 'machine-learning', 'deep-learning', 'ai-agent')
REPORTS = ('courses', 'leftover-courses', 'repairs-courses-merged', 'ds-r4-merged',
           'co-r4-merged', 'os-r4-final', 'cn-r4-final', 'db-r4-final', 'ml-r4-final',
           'dl-r4-final', 'agent-r4-final')


def _approved_records():
    records = {}
    for name in REPORTS:
        report = json.loads((DATA / 'audit' / f'audit-v2-{name}.json').read_text(encoding='utf-8'))
        for row in report['questions']:
            if (row['verdict'] == 'approved' and row['structural']['ok']
                    and row['independent']['status'] == row['semantic']['status'] == 'ok'
                    and row['deterministic']['status'] in ('pass', 'not_applicable')
                    and row.get('auditVersion', AUDIT_VERSION) == AUDIT_VERSION):
                records[row['id'], row['contentHash']] = row
    return records


def _audit_record(course_id, question, records):
    # Older OS questions were audited before the importer added provenance fields.
    audit = question['audit']
    actual = content_hash(question)
    if course_id == 'course-operating-system' and actual != audit['contentHash']:
        actual = content_hash(dict(question, sourceType=None, licenseStatus=None))
    record = records.get((question['id'], actual))
    require(record and actual == audit['contentHash'] and audit['verdict'] == 'approved'
            and audit['auditVersion'] == AUDIT_VERSION and question['sourceType'] == 'ai_original'
            and question['licenseStatus'] == 'original', 'COURSE_AUDIT_MISMATCH')
    audit_id = 'audit-' + digest([question['id'], record['questionVersion'], actual, AUDIT_VERSION])[:40]
    require(audit.get('auditId', audit_id) == audit_id, 'COURSE_AUDIT_ID_MISMATCH')
    return audit_id, record


def _publish(repo, course, item, records):
    audit_id, record = _audit_record(course['id'], item, records)
    row = repo.db.one('SELECT version,content_hash FROM question_versions WHERE question_id=? AND version=1',
                      (item['id'],))
    # The database hash includes routing metadata. Keep the original audited hash
    # as input_hash, and bind publication to the immutable version actually read.
    repo.db.execute(
        'INSERT INTO question_audits(id,question_id,question_version,content_hash,audit_version,scene,'
        'subject,qtype,structural_ok,deterministic_status,independent_status,semantic_status,teaching_status,'
        'verdict,failure_reasons_json,independent_json,semantic_json,deterministic_json,model,input_hash,created_at) '
        'VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        (audit_id, item['id'], row['version'], row['content_hash'], AUDIT_VERSION, 'course',
         course['name'], item['type'], 1, record['deterministic']['status'], record['independent']['status'],
         record['semantic']['status'], 'pass', record['verdict'], dumps(record.get('failureReasons') or []),
         dumps(record['independent']), dumps(record['semantic']), dumps(record['deterministic']),
         record.get('model') or '', record['contentHash'], item['audit']['auditedAt']))
    repo.publish_question(item['id'], row['version'], row['content_hash'], audit_id)


def ensure_builtin_courses(db):
    """Only install absent IDs. Never re-publish quarantined or modified material."""
    repo = CatalogRepository(db).ensure_schema()
    with db.transaction():
        missing = [name for name in COURSES if not db.one(
            'SELECT id FROM course_catalog WHERE id=?', ('course-' + name,))]
        if not missing:
            return {'courses': 0, 'questions': 0}
        records = _approved_records()
        total = 0
        for name in missing:
            payload = json.loads((DATA / 'courses' / f'{name}.json').read_text(encoding='utf-8'))
            course = payload['course']
            require(course['id'] == 'course-' + name, 'COURSE_BUNDLE_ID_MISMATCH')
            leaves = {node['id'] for chapter in payload['chapters'] for node in chapter['nodes']}
            approved = [q for q in payload['questions'] if q['review']['status'] == 'approved_v2']
            require(leaves and approved and all(q['nodeIds'] and set(q['nodeIds']) <= leaves for q in approved),
                    'INVALID_COURSE_QUESTIONS')
            result = import_incremental(db, {**payload, 'questions': approved}, dry_run=False)
            # The maintenance importer can update existing nodes. Any unexpected
            # overlap during setup must roll back the entire installation.
            require(result['courseCreated'] and not result['nodesUpdated']
                    and result['questionsInserted'] == len(approved), 'COURSE_CONTENT_CONFLICT')
            for item in approved:
                _publish(repo, course, item, records)
            total += len(approved)
        return {'courses': len(missing), 'questions': total}


def verify_builtin_courses(db):
    """Check the public shelf and question visibility, not just table counts."""
    repo = CatalogRepository(db).ensure_schema()
    visible = {c['id'] for c in repo.visible_courses('') if c['kind'] == 'platform_course' and not c['owner_id']}
    totals = {'courses': 0, 'chapters': 0, 'nodes': 0, 'questions': 0, 'unavailable': []}
    for name in COURSES:
        course_id = 'course-' + name
        summary = repo.shelf_summary('', course_id) if course_id in visible else {}
        if not all(summary.get(key) for key in ('chapters', 'nodes', 'questions')):
            totals['unavailable'].append(course_id)
            continue
        totals['courses'] += 1
        for key in ('chapters', 'nodes', 'questions'):
            totals[key] += summary[key]
    totals['ready'] = not totals['unavailable']
    return totals
