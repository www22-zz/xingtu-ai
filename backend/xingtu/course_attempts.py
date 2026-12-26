"""Read-only course evidence shared by practice analysis and learning tools."""
import json

from .catalog import CatalogRepository, schema_ready
from .learning_loop import LearningLoopService


def course_bank(db, owner_id):
    if not owner_id or not schema_ready(db):
        return {}
    repository = CatalogRepository(db)
    eligible = {r['id'] for r in db.all("SELECT id FROM questions WHERE scene='course' AND status='active'")}
    node_titles = {r['id']: r['title'] for r in db.all('SELECT id,title FROM knowledge_nodes')}
    bank = {}
    # Reuse the course page's visibility, license and publication checks.
    for course in repository.visible_courses(owner_id):
        for question in repository.course_questions(owner_id, course['id'])['questions']:
            key = question['id']
            if key not in eligible or key in bank:
                continue
            topic = node_titles.get(question['topic']) or question['topic'] or node_titles.get(question['nodeId']) or course['name']
            bank[key] = {
                **question, 'category': 'course', 'bankSource': 'course',
                'subject': course['name'], 'courseId': course['id'], 'tags': [topic],
                'topic': topic, 'title': f"{topic} · {question['prompt'][:36]}",
            }
    return bank


def course_attempts(db, owner_id, *, bank=None):
    if not owner_id or not schema_ready(db):
        return []
    rows = db.all(
        "SELECT rowid AS seq,id,question_id,question_version,score,max_score,grading_status,created_at,answer_json "
        "FROM attempts WHERE owner_id=? AND scene='course' AND paper_id IS NULL ORDER BY created_at,rowid",
        (owner_id,))
    if rows and bank is None:
        bank = course_bank(db, owner_id)
    records = []
    for row in rows:
        q = bank.get(row['question_id'])
        if not q or row['question_version'] != q['version']:
            continue  # Never attribute an old answer to a revised or withdrawn prompt.
        outcome = LearningLoopService._outcome(row)
        records.append({
            **{k: q[k] for k in ('topic', 'prompt', 'courseId', 'nodeId', 'subject')},
            'id': row['id'], 'serverSeq': row['seq'], 'questionId': q['id'],
            'createdAt': row['created_at'], 'selected': json.loads(row['answer_json']),
            'correct': None if outcome == 'unresolved' else outcome == 'mastered',
        })
    return records


def course_events(db, owner_id, bank):
    for record in course_attempts(db, owner_id, bank=bank):
        correct = record['correct']
        yield {
            'id': 'catalog:' + record['id'], 'questionId': record['questionId'],
            'serverSeq': record['serverSeq'], 'effectiveAt': record['createdAt'],
            'action': 'pending' if correct is None else 'answer',
            'payload': {'result': 'pending' if correct is None else 'correct' if correct else 'wrong',
                        'selected': record['selected']},
        }
