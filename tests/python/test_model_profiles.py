"""Regression tests for local model profile configuration and runtime model switching."""
from __future__ import annotations

from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from backend.xingtu.app import create_app
from backend.xingtu.config import Config
from backend.xingtu.model_profiles import ModelProfileStore, validate_base_url
from backend.xingtu.common import AppError


def test_validate_base_url_blocks_ssrf_and_insecure_http() -> None:
    assert validate_base_url("https://api.example.com/v1/") == "https://api.example.com/v1"
    assert validate_base_url("http://127.0.0.1:8080/v1") == "http://127.0.0.1:8080/v1"
    for bad in (
        "http://api.example.com/v1",
        "https://169.254.169.254/latest/meta-data",
        "https://10.0.0.5/v1",
        "https://192.168.1.10/v1",
        "https://user:pass@api.example.com/v1",
        "javascript:alert(1)",
    ):
        with pytest.raises(AppError):
            validate_base_url(bad)


def test_model_profiles_crud_masking_and_provider_isolation(tmp_path: Path) -> None:
    cfg = Config(
        data_dir=tmp_path / "data",
        api_key="sk-default-env-secret-1234",
        base_url="https://api.deepseek.example/v1",
        model="deepseek-v4.1-flash",
        video_model="kimi-k3.1-pro",
        video_base_url="https://api.deepseek.example/v1",
        image_model="mimo-v2.6-flash",
        image_base_url="https://api.mimo.example/v1",
        image_api_key="sk-mimo-secret-9999",
    )
    app = create_app(cfg)
    with TestClient(app, base_url="http://127.0.0.1:4173") as client:
        # Unauthenticated request rejected
        assert client.get("/api/platform/models").status_code == 403
        token = client.get("/api/platform/bootstrap").json()["token"]
        headers = {"X-Xingtu-Token": token}

        listed = client.get("/api/platform/models", headers=headers).json()
        assert listed["ok"] is True
        ids = [p["id"] for p in listed["profiles"]]
        assert "preset:default" in ids and "preset:kimi" in ids and "preset:mimo" not in ids
        # Plaintext keys must never appear in response
        raw = str(listed)
        assert "sk-default-env-secret-1234" not in raw
        assert "sk-mimo-secret-9999" not in raw

        # Create custom profile
        created = client.post(
            "/api/platform/models",
            headers=headers,
            json={
                "name": "Qwen3 Max",
                "baseUrl": "https://dashscope.aliyuncs.com/compatible-mode/v1",
                "model": "qwen3-max",
                "apiKey": "sk-custom-secret-5678",
                "thinking": "enabled",
                "setDefault": True,
            },
        ).json()
        assert created["ok"] is True
        pid = created["profile"]["id"]
        assert pid.startswith("custom-")
        assert created["defaultProfileId"] == pid
        assert "sk-custom-secret-5678" not in str(created)
        assert created["profile"]["keyMask"].endswith("5678")

        # Edit name without re-entering API key preserves stored key
        edited = client.post(
            "/api/platform/models",
            headers=headers,
            json={
                "id": pid,
                "name": "Qwen3 Max Pro",
                "baseUrl": "https://dashscope.aliyuncs.com/compatible-mode/v1",
                "model": "qwen3-max",
                "apiKey": "",
                "thinking": "disabled",
            },
        ).json()
        assert edited["ok"] is True
        assert edited["profile"]["name"] == "Qwen3 Max Pro"
        assert edited["profile"]["keyMask"].endswith("5678")

        # Health reflects new default model
        health = client.get("/api/health").json()
        assert health["model"] == "qwen3-max"

        # Provider resolution returns isolated clone without mutating base provider
        store = ModelProfileStore(cfg)
        base_provider = app.state.agent.model
        resolved, is_clone = store.resolve_provider(base_provider, pid)
        assert is_clone is True
        assert resolved.config.model == "qwen3-max"
        assert resolved.config.api_key == "sk-custom-secret-5678"
        assert resolved.config.answer_thinking_capability == "disabled"
        assert base_provider.config.model == "deepseek-v4.1-flash"

        # Delete custom profile resets default back to preset:default
        deleted = client.delete(f"/api/platform/models/{pid}", headers=headers).json()
        assert deleted["ok"] is True
        assert deleted["defaultProfileId"] == "preset:default"
        assert client.get("/api/health").json()["model"] == "deepseek-v4.1-flash"
