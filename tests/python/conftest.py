from __future__ import annotations
import asyncio
from contextlib import contextmanager
from dataclasses import replace
from pathlib import Path
import socket
import shutil
import threading
import time
import json
import httpx
import pytest
import uvicorn
from fastapi.testclient import TestClient
from backend.xingtu.app import create_app
from backend.xingtu.config import Config
from backend.xingtu.platform import Platform


@pytest.fixture
def verify_media_index():
    """Exercise the real queue, persisted vectors and search, with no billable calls."""
    from backend.xingtu.rag_api import ApiSettings, EmbeddingProvider

    def check(client, headers, post, value, summary, spoken):
        rag = client.app.state.rag
        calls = []
        def embed(request):
            payload = json.loads(request.content)
            calls.append(payload)
            rows = []
            for i, text in enumerate(payload['input']):
                vector = ([1, 0, 0] if summary in text or text == '笔记测试词' else
                          [0, 1, 0] if spoken in text or text == '口述测试词' else [0, 0, 1])
                rows.append({'index': i, 'embedding': vector})
            return httpx.Response(200, json={'data': rows})
        rag.embedding = EmbeddingProvider(rag.p, ApiSettings(key='controlled', model='test', dimension=3),
                                          transport=httpx.MockTransport(embed))
        def wait(job):
            for _ in range(600):
                current = client.get('/api/platform/jobs/status?id='+job['id'], headers=headers).json()['job']
                if current['status'] not in ('queued', 'running'):
                    assert current['status'] == 'succeeded', current
                    return current['result']
                time.sleep(.04)
            pytest.fail('Media import timed out')
        request = {**value, 'libraryName': '未分类', 'operationId': 'new-library'}
        imported = post('transcript/import', request)
        library, doc = imported['libraryId'], imported['documentId']
        assert library != 'course-default'
        assert post('transcript/import', {**request, 'operationId': 'second-click'})['documentId'] == doc
        parsed = wait(imported['job'])
        link = {**value, 'libraryId': library, 'documentId': doc}
        assert 'indexJob' not in post('transcript/link', link) and not calls
        link['confirmedExternal'] = True
        built = wait(post('transcript/link', link)['indexJob'])
        assert built['vectorCount'] == parsed['sourceCount'] > 2
        assert post('transcript/link', link)['vectorReady']
        quotes = [text for payload in calls for text in payload['input']]
        assert not any(text.startswith('### 00:00–') for text in quotes)
        assert any(summary in text for text in quotes) and any(spoken in text for text in quotes)
        for mode, query, expected in [('lexical', spoken, spoken), ('vector', '笔记测试词', summary),
                                      ('vector', '口述测试词', spoken), ('hybrid', spoken, spoken)]:
            res = client.post('/api/platform/knowledge/search', headers=headers, json={
                'courseId': library, 'documentIds': [doc], 'query': query, 'mode': mode, 'confirmedExternal': True})
            assert res.status_code == 200, res.text
            evidence = res.json()['evidence']
            assert expected in evidence['sources'][0]['quote'], evidence
            assert not set(evidence['warnings']).intersection({'VECTOR_API_UNAVAILABLE', 'VECTOR_INDEX_UNAVAILABLE'})
        assert any(p['task'] == 'retrieval.query' for p in calls)
        catalog = client.get('/api/platform/library/catalog?courseId='+library, headers=headers).json()
        media = catalog['media'][0]
        original = client.get('/api/platform/library/media-original', headers={**headers, 'Range': 'bytes=0-10'},
                              params={'courseId': library, 'id': media['id'], 'version': media['revision']})
        assert original.status_code == 206 and len(original.content) == 11
        return library, doc
    return check


@pytest.fixture
def workspace():
    return {"version": 3, "activeId": "course-default", "courses": [{"id": "course-default", "name": "数据结构", "archived": False, "data": {"documents": [], "cards": [], "bank": [], "records": [], "messages": [{"id": f"m{i}", "role": "user", "text": f"历史{i}"} for i in range(40)], "sessions": [], "plan": []}}]}


@pytest.fixture
def platform(tmp_path):
    p = Platform(tmp_path / "data")
    yield p
    asyncio.run(p.close())


@pytest.fixture(scope="session")
def http_root(tmp_path_factory):
    root = tmp_path_factory.mktemp("http-root")
    project = Path(__file__).resolve().parents[2]
    for directory in ("frontend", "shared"):
        shutil.copytree(project / directory, root / directory)
    return root


@pytest.fixture
def client(tmp_path, http_root):
    # Default HTTP fixtures must never read the developer's private .env.
    app = create_app(Config(root=http_root, data_dir=tmp_path / "http-data"))
    with TestClient(app, base_url="http://127.0.0.1") as c:
        c.platform = app.state.platform
        c.platform_headers = {"X-Xingtu-Token": c.get("/api/platform/bootstrap").json()["token"]}
        yield c


@contextmanager
def live_server(app):
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(app, log_level="critical", access_log=False, timeout_graceful_shutdown=2))
    thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
    thread.start()
    try:
        for _ in range(200):
            if server.started:
                break
            assert thread.is_alive(), "server startup failed"
            time.sleep(.02)
        assert server.started
        yield f"http://127.0.0.1:{port}"
    finally:
        server.should_exit = True
        thread.join(5)
        sock.close()
        assert not thread.is_alive(), "server failed to stop"
