"""Incrementally import expanded course content without deleting catalog history.

import_redesign_content.py --replace rebuilds a whole course, which drops existing
question versions and R1 publications.  R4 growth needs the opposite: keep every
historic version/paper/publication, update course and node content in place, and
append only genuinely new questions.  This script does that and then leaves
publication of the new question versions to apply_question_audit.py (the audit
gate stays authoritative).  --verify-only reports per-leaf published coverage.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from backend.xingtu.catalog import CatalogRepository, apply_schema, schema_ready
from backend.xingtu.catalog_course_content import import_incremental
from backend.xingtu.common import require
from backend.xingtu.database import Database


def leaf_published_coverage(db, repo, course_id):
    # Course question versions may predate the courseId/topic metadata repair, so the
    # course is resolved through question_knowledge -> knowledge_nodes, not v.course_id.
    rows = db.all('SELECT DISTINCT q.id,q.current_version,v.content_hash,qk.node_id FROM questions q '
                  'JOIN question_versions v ON v.question_id=q.id AND v.version=q.current_version '
                  'JOIN question_knowledge qk ON qk.question_id=q.id AND qk.question_version=q.current_version '
                  'JOIN knowledge_nodes k ON k.id=qk.node_id '
                  "WHERE k.course_id=? AND q.status='active' AND v.review_status='approved'", (course_id,))
    coverage = {}
    for row in rows:
        if not repo.publication_ok(row['id'], row['current_version'], row['content_hash']):
            continue
        coverage[row['node_id']] = coverage.get(row['node_id'], 0) + 1
    nodes = db.all("SELECT id,parent_id,title,level FROM knowledge_nodes WHERE course_id=? AND parent_id IS NOT NULL ORDER BY sort,title",
                   (course_id,))
    return {node['id']: {'title': node['title'], 'published': coverage.get(node['id'], 0)} for node in nodes}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--course-file', required=True)
    parser.add_argument('--data-dir', required=True)
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--migrate', action='store_true')
    parser.add_argument('--verify-only', action='store_true')
    parser.add_argument('--min-per-leaf', type=int, default=3)
    options = parser.parse_args(argv)
    database = Database(Path(options.data_dir) / 'workspace.sqlite')
    try:
        if not schema_ready(database):
            require(options.migrate, 'CATALOG_SCHEMA_NOT_APPLIED')
            apply_schema(database)
        repo = CatalogRepository(database).ensure_schema()
        if options.verify_only:
            payload = json.loads(Path(options.course_file).read_text(encoding='utf-8'))
            course_id = payload['course']['id']
            coverage = leaf_published_coverage(database, repo, course_id)
            gaps = {node_id: value for node_id, value in coverage.items() if value['published'] < options.min_per_leaf}
            print(json.dumps({'courseId': course_id, 'gate': repo.audit_gate_version(),
                              'leaves': len(coverage), 'covered': len(coverage) - len(gaps),
                              'gaps': gaps}, ensure_ascii=False, indent=2))
            return 0 if not gaps else 1
        payload = json.loads(Path(options.course_file).read_text(encoding='utf-8'))
        result = import_incremental(database, payload, dry_run=not options.apply)
        print(json.dumps(result, ensure_ascii=False, indent=2))
    finally:
        database.close()
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
