"""Regression tests for Agent A backend hardening and dead-code cleanup."""
from __future__ import annotations

import io
import zipfile

import pytest
from fastapi.testclient import TestClient

from backend.xingtu import code_practice, code_runner
from backend.xingtu.agent import Agent
from backend.xingtu.app import create_app
from backend.xingtu.common import AppError, Scope
from backend.xingtu.config import Config, load_config
from backend.xingtu.learning_ui_api import speech_credentials
from backend.xingtu.mcp_core import course_registry
from backend.xingtu.rag_parse import read_zip_member
from backend.xingtu.repository import Repository


def test_exam_ai_forbidden_blocks_bypass_routes_and_local_mode(tmp_path):
    cfg = Config(data_dir=tmp_path / 'data', require_local_token=True, catalog_enabled=True)
    app = create_app(cfg)
    with TestClient(app, base_url='http://127.0.0.1') as client:
        token = client.get('/api/platform/bootstrap').json()['token']
        headers = {'X-Xingtu-Token': token, 'Origin': 'http://127.0.0.1'}
        repo = Repository(app.state.platform.db)
        owner = app.state.platform.scope_user_id
        repo.ensure_course(f'space:{owner}', {'id': 'learning-space', 'name': 'AI学习空间'})
        exam_scope = Scope(user_id=f'space:{owner}', course_id='learning-space')
        repo.put(exam_scope, 'artifact', 'local-running-exam', {
            'id': 'local-running-exam', 'kind': 'exam-session', 'account': owner,
            'status': 'running', 'deadline': 9999999999, 'minutes': 30,
            'questions': [{'id': 'h100-01', 'type': 'code', 'prompt': '两数之和'}],
        }, 0)

        bypass_routes = [
            ('/api/tts', {'text': 'hello'}),
            ('/api/platform/rag/search', {'query': '栈'}),
            ('/api/platform/tools/call', {'name': 'search_web', 'arguments': {'query': 'tcp'}, 'allowWebSearch': True}),
            ('/api/learning/media-workspace/transcribe', {'mediaId': 'm1'}),
            ('/api/learning/space/chat/plan', {'question': '帮我排计划'}),
            ('/api/learning/space/quiz/generate', {'subject': '数据结构'}),
            ('/api/learning/space/catalog/exams/ai/requests', {'operationId': 'op-1'}),
            ('/api/practice/analysis', {'filters': {}}),
        ]
        for path, payload in bypass_routes:
            resp = client.post(path, json=payload, headers=headers)
            assert resp.status_code == 409, (path, resp.status_code, resp.text[:200])
            assert resp.json().get('error') == 'EXAM_AI_FORBIDDEN', (path, resp.text[:200])

        # Expiring the exam lifts the lock immediately.
        row = repo.read(exam_scope, 'artifact', 'local-running-exam')
        repo.put(exam_scope, 'artifact', 'local-running-exam', {**row['value'], 'deadline': 1}, row['version'])
        after = client.post('/api/tts', json={'text': 'hello'}, headers=headers)
        assert after.status_code != 409


@pytest.mark.asyncio
async def test_two_sum_pass_returns_none_not_input_nums():
    stub = (
        'from typing import List\n'
        'class Solution:\n'
        '    def twoSum(self, nums: List[int], target: int) -> List[int]:\n'
        '        pass\n'
    )
    res = await code_runner.run_code({'questionId': 'h100-01', 'language': 'python', 'code': stub})
    assert res['supported'] is True and res['passed'] is False
    assert res['cases'][0]['actual'] == 'null'

    # True in-place problem (#283 moveZeroes) still compares mutated input list.
    move_zeroes = (
        'from typing import List\n'
        'class Solution:\n'
        '    def moveZeroes(self, nums: List[int]) -> None:\n'
        '        j = 0\n'
        '        for i, v in enumerate(nums):\n'
        '            if v != 0:\n'
        '                nums[j], nums[i] = nums[i], nums[j]\n'
        '                j += 1\n'
    )
    mz = await code_runner.run_code({'questionId': 'h100-03', 'language': 'python', 'code': move_zeroes})
    assert mz['supported'] is True and mz['passed'] is True


def test_code_practice_respects_local_exec_disabled(monkeypatch):
    monkeypatch.setenv('XINGTU_LOCAL_CODE_EXEC_ENABLED', '0')
    out = code_practice.execute_cases('def f(x): return x', 'f', [{'input': [1], 'expected': 1}])
    assert out['cases'] == []
    assert 'XINGTU_LOCAL_CODE_EXEC_ENABLED=0' in (out.get('fatal') or '')


def test_speech_credentials_not_overreported_for_distinct_audio_host():
    cfg = Config(api_key='text-only-key', base_url='https://opencode.ai/inference/go/openai/v1',
                 audio_base_url='https://api.xiaomimimo.com/v1', audio_api_key='')
    assert speech_credentials(cfg) == ('https://api.xiaomimimo.com/v1', '')
    cfg_same = Config(api_key='shared-key', base_url='https://api.example.com/v1',
                      audio_base_url='', audio_api_key='')
    assert speech_credentials(cfg_same) == ('https://api.example.com/v1', 'shared-key')


def test_read_zip_member_enforces_actual_decompressed_bytes():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr('big.xml', b'A' * 2048)
    with zipfile.ZipFile(io.BytesIO(buf.getvalue())) as zf:
        assert len(read_zip_member(zf, 'big.xml', 4096, 'TOO_BIG')) == 2048
        with pytest.raises(AppError) as exc:
            read_zip_member(zf, 'big.xml', 1024, 'TOO_BIG')
        assert exc.value.code == 'TOO_BIG'


@pytest.mark.asyncio
async def test_mcp_search_web_blocks_private_query_at_tool_boundary():
    reg = course_registry()
    with pytest.raises(AppError) as exc:
        await reg.call('search_web', {'query': '查一下我的密码和笔记'})
    assert exc.value.code == 'PRIVATE_WEB_QUERY_BLOCKED'


def test_config_clamps_reserved_slots_and_removes_dead_fields(monkeypatch):
    monkeypatch.setenv('API_MAX_CONCURRENT', '2')
    monkeypatch.setenv('XINGTU_TEXT_RESERVED_SLOTS', '6')
    cfg = load_config()
    assert cfg.api_slots == 2 and cfg.text_reserved_slots == 2
    assert not hasattr(cfg, 'general_route_min_score')
    assert not hasattr(Agent, 'with_general_fallback')
    assert not hasattr(Agent, 'can_general_fallback')
