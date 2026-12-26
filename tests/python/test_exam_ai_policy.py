"""Route-level audit and runtime enforcement tests for exam-time AI blocking."""
from __future__ import annotations

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from backend.xingtu.app import create_app
from backend.xingtu.config import load_config
from backend.xingtu.exam_ai_policy import (
    EXAM_ALLOWED_ROUTES,
    EXAM_FORBIDDEN_ROUTES,
    audit_app_routes,
    is_exam_ai_forbidden,
)


def test_every_api_route_is_explicitly_classified_for_exam_policy(tmp_path):
    cfg = replace(load_config(), data_dir=tmp_path, platform_enabled=True, catalog_enabled=True)
    app = create_app(cfg, start_jobs=False)
    overlap = EXAM_FORBIDDEN_ROUTES & EXAM_ALLOWED_ROUTES
    assert not overlap, f'Routes cannot be both allowed and forbidden: {sorted(overlap)}'
    unclassified = audit_app_routes(app)
    assert not unclassified, (
        'Unclassified /api/ routes found — declare each in backend.xingtu.exam_ai_policy: '
        + ', '.join(f'{m} {p}' for m, p in unclassified)
    )


@pytest.mark.parametrize('method,path,expected', [
    ('POST', '/api/learning/space/materials/supplement', True),
    ('POST', '/api/learning/space/catalog/exams/ai', True),
    ('POST', '/api/learning/space/catalog/exams/paper-1/ai-score', True),
    ('POST', '/api/learning/space/catalog/review/diagnose', True),
    ('POST', '/api/learning/space/plan/draft', True),
    ('POST', '/api/learning/space/quiz/attempts/att-1/regrade', True),
    ('POST', '/api/practice/generation/set-1/resume', True),
    ('POST', '/api/ai', True),
    ('POST', '/api/platform/rag/search', True),
    ('POST', '/api/learning/space/catalog/exams/paper-1/answers', False),
    ('POST', '/api/learning/space/catalog/exams/paper-1/submit', False),
    ('GET', '/api/health', False),
    ('GET', '/api/account/status', False),
])
def test_exam_ai_policy_classification(method, path, expected):
    assert is_exam_ai_forbidden(method, path) is expected


def test_active_exam_blocks_previously_uncovered_ai_routes(tmp_path, monkeypatch):
    cfg = replace(
        load_config(),
        data_dir=tmp_path,
        platform_enabled=True,
        catalog_enabled=True,
        require_local_token=True,
    )
    app = create_app(cfg, start_jobs=False)
    with TestClient(app) as client:
        token = app.state.token
        monkeypatch.setattr('backend.xingtu.exam_state.active_exams', lambda db, owner: [{'id': 'exam-1'}])
        headers = {'x-xingtu-token': token}

        for path in (
            '/api/learning/space/materials/supplement',
            '/api/learning/space/catalog/exams/ai',
            '/api/learning/space/catalog/exams/paper-1/ai-score',
            '/api/learning/space/catalog/review/diagnose',
            '/api/learning/space/plan/draft',
        ):
            resp = client.post(path, json={}, headers=headers)
            assert resp.status_code == 409, (path, resp.status_code, resp.text)
            assert resp.json().get('error') == 'EXAM_AI_FORBIDDEN'

        health = client.get('/api/health')
        assert health.status_code == 200
