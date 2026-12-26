"""Verify real learning-center attempts reach the MCP tools and primary chat."""
import asyncio

from fastapi.testclient import TestClient

from backend.xingtu.account_scope import bind_owner
from backend.xingtu.app import create_app
from backend.xingtu.catalog import CatalogRepository, apply_schema
from backend.xingtu.config import Config
from backend.xingtu.mcp_core import platform_registry


def catalog(platform):
    apply_schema(platform.db)
    repo = CatalogRepository(platform.db).ensure_schema()
    repo.add_course({'id': 'c1', 'name': '数据结构', 'visibility': 'public', 'status': 'published'})
    repo.add_node({'id': 'n1', 'courseId': 'c1', 'title': '链表', 'level': 1,
                   'visibility': 'public', 'status': 'published'})
    repo.add_question({'id': 'q1', 'type': 'single', 'topic': '链表', 'prompt': '链表的存储特点是什么？',
                       'options': ['A. 随机', 'B. 链式'], 'answer': 1, 'explanation': '答案为 B。',
                       'visibility': 'public_fixed', 'scene': 'course', 'sourceType': 'ai_original',
                       'reviewStatus': 'approved', 'licenseStatus': 'original',
                       'knowledge': [{'nodeId': 'n1', 'role': 'primary'}]})
    return repo


def submit(repo, owner, answer):
    repo.submit_attempt(owner, {'questionId': 'q1', 'scene': 'course', 'answer': answer,
                                'operationId': f'op-answer-{answer}'})


def test_account_attempts_scoped_and_latest_grading(platform):
    repo = catalog(platform)
    owner = 'account-test'
    platform.repo.ensure_course(owner, {'id': 'course-default', 'name': '个人参考资料'})
    platform.repo.ensure_course(owner, {'id': 'other', 'name': '其他课程'})

    def read(registry, tool='analyze_progress'):
        result = asyncio.run(registry.call(tool, {}))
        return result.model_dump(by_alias=True)['structuredContent']['data']

    submit(repo, owner, 0)
    with bind_owner(owner):
        registry = platform_registry(platform, platform.scope())
        assert read(registry)['total'] == 1
        assert '链表' in read(registry)['weakTopics'][0]
        wrong = read(registry, 'list_wrong_questions')['items']
        assert len(wrong) == 1 and 'answer' not in wrong[0]
        stamp = platform.db.one("SELECT created_at FROM attempts WHERE question_id='q1'")['created_at']
        snapshot = {'questions': wrong, 'baseDate': stamp[:10],
                    'records': [{'questionId': 'q1', 'correct': False, 'createdAt': stamp}]}
        assert read(platform_registry(platform, platform.scope(), context=snapshot))['total'] == 1
        assert read(platform_registry(platform, platform.scope('other')))['total'] == 0
        submit(repo, owner, 1)
        stats = read(registry)
        assert (stats['total'], stats['correct'], stats['weakTopics']) == (2, 1, [])
        assert not read(registry, 'list_wrong_questions')['items']
    assert read(platform_registry(platform, platform.scope()))['total'] == 0


def test_chat_reads_local_attempts(tmp_path):
    app = create_app(Config(data_dir=tmp_path/'data', api_key=''), start_jobs=False)
    with TestClient(app, base_url='http://127.0.0.1') as client:
        submit(catalog(app.state.platform), 'local-user', 0)
        response = client.post('/api/agent', json={'question': '查看我的错题'})
        assert response.status_code == 200 and '链表的存储特点' in response.json()['answer']
        response = client.post('/api/agent', json={'question': '查看我的错题和学习进度，分析我的薄弱点'})
        result = response.json()
        assert result['artifacts']['progress']['total'] == 1
        assert '链表的存储特点' in result['answer']
        assert [t['tool'] for t in result['toolCalls']] == ['analyze_progress', 'list_wrong_questions']
