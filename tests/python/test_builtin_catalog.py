"""Offline first-run, repair, CLI and read-through checks for packaged courses."""
from contextlib import closing
import json

import pytest
from fastapi.testclient import TestClient

from backend.xingtu import catalog_builtin, cli
from backend.xingtu.app import create_app
from backend.xingtu.catalog import CatalogRepository, apply_schema
from backend.xingtu.catalog_import import import_catalog
from backend.xingtu.common import AppError
from backend.xingtu.config import Config
from backend.xingtu.database import Database
from backend.xingtu.server import _ensure_catalog_ready


EXPECTED = {'ready': True, 'courses': 8, 'chapters': 76, 'nodes': 413, 'questions': 1453,
            'unavailable': []}


def test_fresh_host_can_open_408_subject_and_submit_a_course_question(tmp_path):
    config = Config(data_dir=tmp_path, catalog_enabled=True)
    _ensure_catalog_ready(config)
    app = create_app(config, start_jobs=False)
    with TestClient(app, base_url='http://127.0.0.1') as client:
        assert client.post('/api/account/register', json={
            'username': 'newstudent', 'password': 'Password123', 'confirmPassword': 'Password123'
        }).status_code == 200
        client.headers['X-Xingtu-Token'] = client.get('/api/platform/bootstrap').json()['token']
        prefix = '/api/learning/space/catalog'
        courses = client.get(prefix + '/courses?summary=1').json()['courses']
        assert len([c for c in courses if c['published'] and c['shelfSummary']['questions']]) == 8
        subject = prefix + '/courses/course-data-structures'
        assert len(client.get(subject + '/graph').json()['nodes']) == 74
        assert client.get(subject + '/progress').json()['questionCount'] == 262
        questions = client.get(subject + '/questions').json()['questions']
        q = next(q for q in questions if q['type'] == 'single')
        assert 'answer' not in q
        response = client.post(prefix + '/attempts', json={
            'scene': 'course', 'questionId': q['id'], 'operationId': 'first-try', 'answer': 0})
        assert response.json()['attempt']['grading_status'] == 'graded'
        assert client.get(subject + '/progress').json()['attempted'] == 1
    _ensure_catalog_ready(config)
    with closing(Database(tmp_path / 'workspace.sqlite')) as db:
        assert db.one('SELECT COUNT(*) n FROM attempts')['n'] == 1
        assert db.one('SELECT COUNT(*) n FROM question_audits')['n'] == 1453
        assert db.one('SELECT MAX(version) n FROM knowledge_nodes')['n'] == 1


def test_recover_legacy_video_only_catalog_without_overwriting_existing_records(tmp_path):
    config = Config(data_dir=tmp_path, catalog_enabled=True)
    with closing(Database(tmp_path / 'workspace.sqlite')) as db:
        apply_schema(db)
        import_catalog(db, tmp_path, dry_run=False)
        repo = CatalogRepository(db)
        repo.add_course({'id': 'custom', 'ownerId': 'alice', 'name': '个人课', 'visibility': 'personal'})
        repo.set_audit_gate()
        assert not catalog_builtin.verify_builtin_courses(db)['ready']
    _ensure_catalog_ready(config)
    with closing(Database(tmp_path / 'workspace.sqlite')) as db:
        assert catalog_builtin.verify_builtin_courses(db) == EXPECTED
        assert db.one("SELECT name FROM course_catalog WHERE id='custom'")['name'] == '个人课'
        assert db.one("SELECT COUNT(*) n FROM question_versions WHERE review_status='unreviewed'")['n'] == 750
        db.execute("UPDATE question_publications SET content_hash='stale' WHERE question_id='ds-c01-n1-q3'")
    _ensure_catalog_ready(config)
    with closing(Database(tmp_path / 'workspace.sqlite')) as db:
        assert catalog_builtin.verify_builtin_courses(db)['questions'] == 1452


def test_missing_review_rolls_back_and_next_start_retries(tmp_path, monkeypatch):
    config = Config(data_dir=tmp_path, catalog_enabled=True)
    with monkeypatch.context() as patch:
        patch.setattr(catalog_builtin, '_approved_records', lambda: {})
        with pytest.raises(AppError, match='COURSE_AUDIT_MISMATCH'):
            _ensure_catalog_ready(config)
    with closing(Database(tmp_path / 'workspace.sqlite')) as db:
        assert not db.one("SELECT 1 FROM meta WHERE key='catalog:last-import'")
    _ensure_catalog_ready(config)
    with closing(Database(tmp_path / 'workspace.sqlite')) as db:
        assert catalog_builtin.verify_builtin_courses(db) == EXPECTED


async def test_cli_import_dry_run_and_verify(tmp_path, monkeypatch, capsys):
    config = Config(data_dir=tmp_path / 'data', catalog_enabled=True)
    monkeypatch.setattr(cli, 'load_config', lambda: config)
    await cli.main(['init'])
    await cli.main(['catalog-migrate', '--backup-dir', str(tmp_path / 'migration')])
    capsys.readouterr()
    await cli.main(['catalog-import'])
    assert json.loads(capsys.readouterr().out)['imported']['builtinQuestions'] == 1453
    with pytest.raises(AppError, match='CATALOG_COURSES_NOT_READY'):
        await cli.main(['catalog-verify'])
    assert not json.loads(capsys.readouterr().out)['builtin']['ready']
    await cli.main(['catalog-import', '--apply', '--backup-dir', str(tmp_path / 'import')])
    capsys.readouterr()
    await cli.main(['catalog-verify'])
    assert json.loads(capsys.readouterr().out)['builtin'] == EXPECTED
