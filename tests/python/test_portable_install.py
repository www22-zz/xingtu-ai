"""Nonblocking browser startup, legacy compatibility and cancellation."""
import asyncio
from threading import Event

from fastapi.testclient import TestClient

from backend.xingtu.app import create_app
from backend.xingtu.config import Config
from backend.xingtu.portable_knowledge import PortableKnowledge

BOOT = '/api/platform/bootstrap'
STATUS = '/api/platform/portable/status'
ASYNC = {'Prefer': 'respond-async'}


def register(client, name):
    result = client.post('/api/account/register', json={
        'username': name, 'password': 'Fixture123', 'confirmPassword': 'Fixture123',
    })
    assert result.status_code == 200


def test_browser_joins_once_per_owner_and_legacy_waits_for_same_result(tmp_path, monkeypatch):
    releases = [Event(), Event()]
    owners = []

    async def blocked(self, owner):
        slot = len(owners)
        owners.append(owner)
        async with asyncio.timeout(15):
            while not releases[slot].is_set():
                await asyncio.sleep(.01)
        return {'status': 'completed', 'newModelRequests': 0}

    monkeypatch.setattr(PortableKnowledge, 'ensure', blocked)
    app = create_app(Config(data_dir=tmp_path, auto_import_stack=True))
    with TestClient(app, base_url='http://127.0.0.1') as client:
        register(client, 'alice')
        first = client.get(BOOT, headers=ASYNC).json()
        pending = {'status': 'running', 'completed': 0, 'total': 1}
        assert first['portableImport'] == pending
        assert client.get(BOOT, headers=ASYNC).json()['portableImport'] == pending
        assert len(owners) == 1
        assert client.get(STATUS).json()['error'] == 'AUTH_REQUIRED'
        auth = {'X-Xingtu-Token': first['token']}
        assert client.get(STATUS, headers=auth).json()['portableImport'] == pending

        register(client, 'bob')
        assert client.get(STATUS, headers=auth).json()['portableImport'] == {'status': 'idle'}
        assert client.get(BOOT, headers=ASYNC).json()['portableImport'] == pending
        assert len(set(owners)) == 2
        releases[1].set()
        legacy = client.get(BOOT).json()
        assert legacy['portableKnowledge'] == {'status': 'completed', 'newModelRequests': 0}
        assert 'portableImport' not in legacy
        assert client.get(STATUS, headers=auth).json()['portableImport']['status'] == 'completed'
        assert app.state.portable_install.status(owners[0]) == pending
        releases[0].set()


def test_shutdown_joins_inflight_installer(tmp_path, monkeypatch):
    started, stopped = Event(), Event()

    async def blocked(self, owner):
        started.set()
        try:
            await asyncio.sleep(10)
        finally:
            stopped.set()

    monkeypatch.setattr(PortableKnowledge, 'ensure', blocked)
    app = create_app(Config(data_dir=tmp_path, auto_import_stack=True))
    with TestClient(app, base_url='http://127.0.0.1') as client:
        assert client.get(BOOT, headers=ASYNC).json()['portableImport']['status'] == 'running'
        assert started.wait(2) and not stopped.is_set()
    assert stopped.is_set()
    assert not app.state.portable_install.tasks
    assert not app.state.portable_install.progress
