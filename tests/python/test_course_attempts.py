from backend.agent.practice_analysis import build_snapshot
from backend.xingtu.catalog import CatalogRepository
from backend.xingtu.config import Config
from backend.xingtu.course_attempts import course_attempts
from backend.xingtu.platform import Platform
from backend.xingtu.practice_analysis import PracticeAnalysis
from backend.xingtu.server import _ensure_catalog_ready


def test_course_retry_is_scoped_and_preserves_first_snapshot(tmp_path):
    config = Config(data_dir=tmp_path, catalog_enabled=True)
    _ensure_catalog_ready(config)
    platform = Platform(tmp_path)
    try:
        analysis = PracticeAnalysis(platform, None, config)
        repo = CatalogRepository(platform.db)
        key = 'ds-c01-n1-q3'
        wrong = {'questionId': key, 'scene': 'course', 'operationId': 'one', 'answer': 0}
        repo.submit_attempt('local-user', wrong)
        repo.submit_attempt('local-user', wrong)
        assert not course_attempts(platform.db, 'different-owner')
        first = analysis.capture('local', {'category': 'all', 'includeCourses': False})
        row = next(q for q in first['questions'] if q['id'] == key)
        assert row['prompt'] and row['title'] and row['category'] == 'course'
        assert (row['courseId'], row['nodeId']) == ('course-data-structures', 'ds-c01-n1')
        assert first['stats']['attempts'] == first['stats']['currentWrong'] == 1
        repo.submit_attempt('local-user', dict(wrong, operationId='two', answer=2))
        second = analysis.capture('local', {'category': 'course'})
        stats = second['stats']
        assert 1 < stats['bankQuestions'] < first['stats']['bankQuestions']
        assert (stats['attempts'], stats['correct'], stats['currentWrong']) == (2, 1, 0)
        assert next(q for q in second['questions'] if q['id'] == key)['lastAnswer']['result'] == 'correct'
        assert row['lastAnswer']['result'] == 'wrong'
        assert first['stats']['bankQuestions'] == stats['bankQuestions'] + 400
        assert analysis.capture('local', {'category': 'exam408'})['stats']['attempts'] == 0
    finally:
        platform.db.close()


def test_long_attempt_history_keeps_full_counts_and_priority_prompts():
    questions = [{'id': str(i), 'type': 'single', 'category': 'course', 'title': '选择题',
                  'subject': '数据结构', 'difficulty': '基础', 'tags': [], 'prompt': '题干' * 100,
                  'courseId': 'course', 'nodeId': 'node'} for i in range(500)]
    events = [{'id': q['id'], 'questionId': q['id'], 'action': 'answer', 'at': '2025-01-01T00:00:00Z',
               'payload': {'result': 'wrong' if q['id'] == '499' else 'correct'}} for q in questions]
    snapshot = build_snapshot(questions, events, {}, {'days': 0})
    assert snapshot['stats']['attempts'] == 500
    assert snapshot['stats']['correct'] == 499
    assert snapshot['questions'][0]['id'] == '499' and snapshot['questions'][0]['prompt']
    assert len(snapshot['questions']) + snapshot['omittedRecordedQuestions'] == 500
