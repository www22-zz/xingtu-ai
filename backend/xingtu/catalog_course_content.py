"""Shared course importer for first-run setup and the incremental maintenance CLI."""
from .catalog import CATALOG_VERSION, CatalogRepository
from .common import AppError, digest, dumps, utc_now


class _Rollback(Exception):
    pass


def _node_ref(node):
    return dumps({'sourceRefs': node.get('sourceRefs') or [], 'chapter': node.get('chapterId')})


def _question_value(course, item):
    node_ids = item.get('nodeIds') or []
    return {'id': item['id'], 'type': item['type'], 'prompt': item['prompt'],
            'options': item.get('options'), 'parts': item.get('parts'),
            'answer': item.get('answer'), 'explanation': item.get('explanation', ''),
            'difficulty': item.get('difficulty', ''), 'subject': course['name'],
            'topic': node_ids[0], 'courseId': course['id'], 'sourceType': 'ai_original',
            'sourceRef': dumps({'nodeIds': node_ids, 'review': item.get('review')}),
            'visibility': 'public_fixed', 'ownerId': None, 'scene': 'course',
            'reviewStatus': 'approved', 'licenseStatus': 'original', 'createdAt': utc_now(),
            'knowledge': [{'nodeId': node_id, 'role': 'primary'} for node_id in node_ids]}


def import_incremental(db, payload, *, dry_run=True):
    course = payload['course']
    chapters = payload.get('chapters') or []
    questions = payload.get('questions') or []
    repo = CatalogRepository(db).ensure_schema()
    report = {'course': course['id'], 'dryRun': dry_run, 'courseCreated': False,
              'nodesCreated': 0, 'nodesUpdated': 0, 'questionsInserted': 0,
              'questionsSkippedExisting': 0, 'questionsSkippedNotApproved': 0,
              'questionConflicts': [], 'coverageGaps': [], 'sourcesAdded': 0}
    try:
        with db.transaction():
            existing = db.one('SELECT id,version FROM course_catalog WHERE id=?', (course['id'],))
            if existing is None:
                result = repo.add_course({'id': course['id'], 'ownerId': None,
                                          'kind': course.get('kind', 'platform_course'),
                                          'name': course['name'], 'category': course.get('category', ''),
                                          'description': course.get('description', ''),
                                          'cover': course.get('cover'), 'visibility': 'public',
                                          'status': 'published',
                                          'sourceRef': dumps({'license': 'original',
                                                              'generator': payload.get('generatedBy')})})
                report['courseCreated'] = bool(result.get('created'))
            else:
                db.execute('UPDATE course_catalog SET name=?,category=?,description=?,visibility=?,status=?,'
                           'source_ref=?,updated_at=?,version=version+1 WHERE id=?',
                           (course['name'], course.get('category', ''), course.get('description', ''),
                            'public', 'published',
                            dumps({'license': 'original', 'generator': payload.get('generatedBy')}),
                            utc_now(), course['id']))
            for source in payload.get('sources') or []:
                if db.one('SELECT id FROM content_sources WHERE id=?', (source['id'],)) is None:
                    repo.add_source({'id': source['id'], 'ownerId': None, 'title': source['title'],
                                     'url': source.get('url'), 'publisher': source.get('publisher', ''),
                                     'version': source.get('version', ''),
                                     'licenseStatus': source.get('licenseStatus', 'index_only'),
                                     'scope': source.get('scope', 'metadata'),
                                     'note': source.get('note', '')})
                    report['sourcesAdded'] += 1
            for chapter_index, chapter in enumerate(chapters):
                chapter_id = chapter['id']
                chapter_ref = _node_ref({'sourceRefs': [], 'chapterId': chapter_id})
                if db.one('SELECT id FROM knowledge_nodes WHERE id=?', (chapter_id,)) is None:
                    repo.add_node({'id': chapter_id, 'courseId': course['id'], 'parentId': None,
                                   'ownerId': None, 'sort': chapter_index, 'title': chapter['title'],
                                   'level': 0, 'summary': (chapter.get('summary') or '')[:800],
                                   'status': 'published', 'visibility': 'public', 'sourceRef': chapter_ref})
                    report['nodesCreated'] += 1
                else:
                    db.execute('UPDATE knowledge_nodes SET parent_id=NULL,sort=?,title=?,level=0,summary=?,'
                               'status=?,visibility=?,source_ref=?,updated_at=?,version=version+1 WHERE id=?',
                               (chapter_index, chapter['title'], (chapter.get('summary') or '')[:800],
                                'published', 'public', chapter_ref, utc_now(), chapter_id))
                    report['nodesUpdated'] += 1
                previous = None
                for node_index, node in enumerate(chapter.get('nodes') or []):
                    node_id = node['id']
                    content_l2 = (node.get('contentL2') or '') + chr(10) + chr(10) + '例子：' + (node.get('example') or '')
                    ref = _node_ref({**node, 'chapterId': chapter_id})
                    if db.one('SELECT id FROM knowledge_nodes WHERE id=?', (node_id,)) is None:
                        repo.add_node({'id': node_id, 'courseId': course['id'], 'parentId': chapter_id,
                                       'ownerId': None, 'sort': node_index, 'title': node['title'],
                                       'level': 1, 'summary': node.get('summary', ''),
                                       'contentL1': node.get('contentL1', ''), 'contentL2': content_l2,
                                       'goals': node.get('goals') or [], 'status': 'published',
                                       'visibility': 'public', 'sourceRef': ref})
                        report['nodesCreated'] += 1
                    else:
                        db.execute('UPDATE knowledge_nodes SET parent_id=?,sort=?,title=?,level=1,summary=?,'
                                   'content_l1=?,content_l2=?,goals_json=?,status=?,visibility=?,source_ref=?,'
                                   'updated_at=?,version=version+1 WHERE id=?',
                                   (chapter_id, node_index, node['title'], node.get('summary', ''),
                                    node.get('contentL1', ''), content_l2, dumps(node.get('goals') or []),
                                    'published', 'public', ref, utc_now(), node_id))
                        report['nodesUpdated'] += 1
                    for source_id in node.get('sourceRefs') or []:
                        repo.add_resource({'id': 'res-' + digest([node_id, source_id])[:40],
                                           'courseId': course['id'], 'nodeId': node_id,
                                           'sourceId': source_id, 'ownerId': None,
                                           'kind': 'reference', 'permission': 'public'})
                    if previous:
                        db.execute('INSERT OR IGNORE INTO knowledge_relations(id,from_node,to_node,type,source_id,status,created_at) '
                                   'VALUES(?,?,?,?,?,?,?)',
                                   ('rel-' + digest([previous, node_id])[:40],
                                    previous, node_id, 'prerequisite', 'course-outline', 'confirmed', utc_now()))
                    previous = node_id
            for item in questions:
                if item.get('review', {}).get('status') not in ('approved', 'approved_v2'):
                    report['questionsSkippedNotApproved'] += 1
                    continue
                if not item.get('nodeIds'):
                    report['coverageGaps'].append({'id': item.get('id'), 'reason': 'no-node'})
                    continue
                try:
                    added = repo.add_question(_question_value(course, item))
                except AppError as error:
                    if error.code == 'QUESTION_ID_CONFLICT':
                        report['questionConflicts'].append(item['id'])
                        report['questionsSkippedExisting'] += 1
                        continue
                    raise
                if added.get('status') == 'inserted':
                    report['questionsInserted'] += 1
                else:
                    report['questionsSkippedExisting'] += 1
            if dry_run:
                raise _Rollback()
    except _Rollback:
        report['dryRun'] = True
        return report
    db.execute('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
               ('content:incremental:' + course['id'],
                dumps({'at': utc_now(), 'nodesCreated': report['nodesCreated'],
                       'questionsInserted': report['questionsInserted'], 'version': CATALOG_VERSION})))
    report['dryRun'] = False
    return report
