"""Local-only model profile store for built-in (.env) and user-configured OpenAI-compatible chat models.

API keys are stored exclusively on the local host under <data_dir>/model-profiles.json,
never returned to the browser in plaintext, never logged, and never included in exports.
"""
from __future__ import annotations

import ipaddress
import json
import os
import re
import time
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

import httpx

from .common import AppError, require, utc_now

MODEL_ID_RE = re.compile(r"^[A-Za-z0-9._:/-]{1,120}$")
PROFILE_ID_RE = re.compile(r"^[A-Za-z0-9:._-]{1,80}$")
MAX_CUSTOM_PROFILES = 20
VALID_THINKING = ("unknown", "enabled", "disabled")


def _mask_key(api_key: str) -> str:
    clean = str(api_key or "").strip()
    if not clean:
        return ""
    if len(clean) <= 8:
        return "••••"
    return f"{clean[:3]}••••{clean[-4:]}"


def validate_base_url(value: str) -> str:
    raw = str(value or "").strip().rstrip("/")
    require(bool(raw) and len(raw) <= 300, "INVALID_MODEL_BASE_URL")
    parsed = urlsplit(raw)
    require(parsed.scheme in ("https", "http"), "INVALID_MODEL_BASE_URL")
    require(not parsed.username and not parsed.password, "INVALID_MODEL_BASE_URL")
    host = (parsed.hostname or "").strip().lower()
    require(bool(host), "INVALID_MODEL_BASE_URL")
    if host in ("metadata.google.internal", "metadata"):
        raise AppError("INVALID_MODEL_BASE_URL")
    is_loopback = host in ("localhost", "127.0.0.1", "::1")
    if parsed.scheme == "http":
        require(is_loopback, "INVALID_MODEL_BASE_URL")
    try:
        ip = ipaddress.ip_address(host)
        if not ip.is_loopback and (ip.is_private or ip.is_link_local or ip.is_multicast or ip.is_reserved or ip.is_unspecified):
            raise AppError("INVALID_MODEL_BASE_URL")
    except ValueError:
        pass
    return raw


def _friendly_name(model: str) -> str:
    mapping = {
        "deepseek-v4.1-flash": "DeepSeek V4.1 Flash",
        "kimi-k3.1-pro": "Kimi K3.1 Pro",
        "mimo-v2.6-flash": "MiMo V2.6 Flash",
    }
    return mapping.get(model, model)


class ModelProfileStore:
    def __init__(self, config):
        self.config = config
        self.path = Path(config.data_dir) / "model-profiles.json"

    def builtin_profiles(self) -> list[dict]:
        cfg = self.config
        items: list[dict] = []
        seen_models: set[tuple[str, str]] = set()

        def add(pid: str, name: str, base_url: str, api_key: str, model: str, thinking: str, note: str):
            key = (base_url.rstrip("/"), model)
            if not model or key in seen_models:
                return
            seen_models.add(key)
            items.append({
                "id": pid,
                "name": name,
                "baseUrl": base_url.rstrip("/"),
                "model": model,
                "apiKey": api_key,
                "thinking": thinking if thinking in VALID_THINKING else "unknown",
                "source": "env",
                "configured": bool(api_key),
                "note": note,
            })

        add(
            "preset:default",
            _friendly_name(cfg.model),
            cfg.base_url,
            cfg.api_key,
            cfg.model,
            getattr(cfg, "answer_thinking_capability", "unknown"),
            "默认主模型（来自 .env）",
        )
        video_base = (getattr(cfg, "video_base_url", "") or cfg.base_url).rstrip("/")
        video_key = getattr(cfg, "video_api_key", "") or (cfg.api_key if video_base == cfg.base_url.rstrip("/") else "")
        video_model = getattr(cfg, "video_model", "") or ""
        if video_model and video_key:
            add(
                "preset:kimi",
                _friendly_name(video_model),
                video_base,
                video_key,
                video_model,
                "unknown",
                "内置长文与深度推理通道（来自 .env）",
            )
        image_base = (getattr(cfg, "image_base_url", "") or "").rstrip("/")
        image_key = getattr(cfg, "image_api_key", "") or ""
        image_model = getattr(cfg, "image_model", "") or ""
        if image_model and image_base and image_key:
            add(
                "preset:mimo",
                _friendly_name(image_model),
                image_base,
                image_key,
                image_model,
                "disabled",
                "内置轻量通道（来自 .env）",
            )
        return items

    def _read_raw(self) -> dict:
        if not self.path.is_file():
            return {"defaultProfileId": "preset:default", "profiles": []}
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return {"defaultProfileId": "preset:default", "profiles": []}
        if not isinstance(data, dict):
            return {"defaultProfileId": "preset:default", "profiles": []}
        profiles = data.get("profiles")
        if not isinstance(profiles, list):
            profiles = []
        cleaned = [p for p in profiles if isinstance(p, dict) and isinstance(p.get("id"), str)]
        default_id = data.get("defaultProfileId") if isinstance(data.get("defaultProfileId"), str) else "preset:default"
        return {"defaultProfileId": default_id, "profiles": cleaned}

    def _write_raw(self, payload: dict) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        try:
            os.chmod(tmp, 0o600)
        except OSError:
            pass
        tmp.replace(self.path)

    def all_internal(self) -> tuple[str, list[dict]]:
        stored = self._read_raw()
        builtins = self.builtin_profiles()
        customs = []
        for p in stored["profiles"]:
            customs.append({
                "id": p["id"],
                "name": str(p.get("name") or p.get("model") or "自定义模型"),
                "baseUrl": str(p.get("baseUrl") or "").rstrip("/"),
                "model": str(p.get("model") or ""),
                "apiKey": str(p.get("apiKey") or ""),
                "thinking": p.get("thinking") if p.get("thinking") in VALID_THINKING else "unknown",
                "source": "custom",
                "configured": bool(str(p.get("apiKey") or "").strip()),
                "note": "自定义 OpenAI 兼容模型",
                "updatedAt": p.get("updatedAt") or p.get("createdAt") or "",
            })
        combined = builtins + customs
        valid_ids = {p["id"] for p in combined if p["configured"]}
        default_id = stored["defaultProfileId"]
        if default_id not in valid_ids:
            default_id = "preset:default"
        return default_id, combined

    @staticmethod
    def public_view(profile: dict, default_id: str) -> dict:
        return {
            "id": profile["id"],
            "name": profile["name"],
            "baseUrl": profile["baseUrl"],
            "model": profile["model"],
            "thinking": profile["thinking"],
            "source": profile["source"],
            "configured": bool(profile["configured"]),
            "keyMask": _mask_key(profile.get("apiKey", "")) if profile["source"] == "custom" else ("来自 .env" if profile["configured"] else ""),
            "note": profile.get("note", ""),
            "isDefault": profile["id"] == default_id,
        }

    def list_public(self) -> dict:
        default_id, combined = self.all_internal()
        return {
            "defaultProfileId": default_id,
            "profiles": [self.public_view(p, default_id) for p in combined],
        }

    def save_custom(self, value: dict) -> dict:
        require(isinstance(value, dict), "INVALID_REQUEST")
        name = str(value.get("name") or "").strip()
        require(1 <= len(name) <= 60, "INVALID_MODEL_NAME")
        model = str(value.get("model") or "").strip()
        require(bool(MODEL_ID_RE.fullmatch(model)), "INVALID_MODEL_ID")
        base_url = validate_base_url(value.get("baseUrl", ""))
        thinking = str(value.get("thinking") or "unknown").strip().lower()
        require(thinking in VALID_THINKING, "INVALID_THINKING_MODE")
        raw_key = value.get("apiKey")
        key_provided = isinstance(raw_key, str) and bool(raw_key.strip())
        if key_provided:
            api_key = raw_key.strip()
            require(len(api_key) <= 512 and "\n" not in api_key and "\r" not in api_key, "INVALID_API_KEY")
        else:
            api_key = ""

        stored = self._read_raw()
        profiles = stored["profiles"]
        edit_id = str(value.get("id") or "").strip()
        now = utc_now()
        target = None
        if edit_id:
            require(edit_id.startswith("custom-") and bool(PROFILE_ID_RE.fullmatch(edit_id)), "INVALID_MODEL_PROFILE")
            for p in profiles:
                if p.get("id") == edit_id:
                    target = p
                    break
            require(target is not None, "MODEL_PROFILE_NOT_FOUND")
            final_key = api_key if key_provided else str(target.get("apiKey") or "")
            require(bool(final_key), "INVALID_API_KEY")
            target.update(name=name, baseUrl=base_url, model=model, apiKey=final_key, thinking=thinking, updatedAt=now)
            profile_id = edit_id
        else:
            require(len(profiles) < MAX_CUSTOM_PROFILES, "TOO_MANY_MODEL_PROFILES")
            require(bool(api_key), "INVALID_API_KEY")
            profile_id = f"custom-{uuid4().hex[:12]}"
            profiles.append({
                "id": profile_id,
                "name": name,
                "baseUrl": base_url,
                "model": model,
                "apiKey": api_key,
                "thinking": thinking,
                "createdAt": now,
                "updatedAt": now,
            })
        if value.get("setDefault") is True:
            stored["defaultProfileId"] = profile_id
        self._write_raw(stored)
        listing = self.list_public()
        saved = next((p for p in listing["profiles"] if p["id"] == profile_id), None)
        return {**listing, "profile": saved}

    def set_default(self, profile_id: str) -> dict:
        pid = str(profile_id or "").strip()
        require(bool(PROFILE_ID_RE.fullmatch(pid)), "INVALID_MODEL_PROFILE")
        _, combined = self.all_internal()
        match = next((p for p in combined if p["id"] == pid and p["configured"]), None)
        require(match is not None, "MODEL_PROFILE_NOT_FOUND")
        stored = self._read_raw()
        stored["defaultProfileId"] = pid
        self._write_raw(stored)
        return self.list_public()

    def delete_custom(self, profile_id: str) -> dict:
        pid = str(profile_id or "").strip()
        require(pid.startswith("custom-") and bool(PROFILE_ID_RE.fullmatch(pid)), "INVALID_MODEL_PROFILE")
        stored = self._read_raw()
        before = len(stored["profiles"])
        stored["profiles"] = [p for p in stored["profiles"] if p.get("id") != pid]
        require(len(stored["profiles"]) < before, "MODEL_PROFILE_NOT_FOUND")
        if stored["defaultProfileId"] == pid:
            stored["defaultProfileId"] = "preset:default"
        self._write_raw(stored)
        return self.list_public()

    def find_internal(self, profile_id: str | None = None) -> dict | None:
        default_id, combined = self.all_internal()
        target_id = str(profile_id or "").strip() or default_id
        return next((p for p in combined if p["id"] == target_id and p["configured"]), None)

    def resolve_provider(self, base_provider, profile_id: str | None = None):
        """Return (provider, owned_clone) for the requested or default model profile."""
        requested = str(profile_id or "").strip()
        default_id, combined = self.all_internal()
        target_id = requested or default_id
        if target_id == "preset:default":
            return base_provider, False
        profile = next((p for p in combined if p["id"] == target_id and p["configured"]), None)
        if profile is None:
            if requested:
                raise AppError("MODEL_PROFILE_NOT_FOUND")
            return base_provider, False
        if not hasattr(base_provider, "with_profile"):
            return base_provider, False
        clone = base_provider.with_profile(
            base_url=profile["baseUrl"],
            api_key=profile["apiKey"],
            model=profile["model"],
            thinking_capability=profile["thinking"],
        )
        return clone, True

    async def test_connection(self, value: dict) -> dict:
        """Explicit user-triggered minimal connectivity test (max_tokens=8, never automatic)."""
        require(isinstance(value, dict), "INVALID_REQUEST")
        pid = str(value.get("profileId") or value.get("id") or "").strip()
        if pid and not (value.get("baseUrl") and value.get("apiKey")):
            profile = self.find_internal(pid)
            require(profile is not None, "MODEL_PROFILE_NOT_FOUND")
            base_url, api_key, model = profile["baseUrl"], profile["apiKey"], profile["model"]
        else:
            base_url = validate_base_url(value.get("baseUrl", ""))
            model = str(value.get("model") or "").strip()
            require(bool(MODEL_ID_RE.fullmatch(model)), "INVALID_MODEL_ID")
            raw_key = str(value.get("apiKey") or "").strip()
            if not raw_key and pid:
                existing = self.find_internal(pid)
                raw_key = existing["apiKey"] if existing else ""
            require(bool(raw_key) and len(raw_key) <= 512, "INVALID_API_KEY")
            api_key = raw_key

        headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
        if "opencode.ai" in (urlsplit(base_url).hostname or "").lower():
            import hashlib
            seed = getattr(self.config, "session_id", "") or "xingtu-copilot"
            headers["x-opencode-session"] = "ses_" + hashlib.sha256(seed.encode("utf-8")).hexdigest()[:24]

        payload = {
            "model": model,
            "messages": [{"role": "user", "content": "请回复OK"}],
            "max_tokens": 8,
            "temperature": 0,
            "stream": False,
        }
        started = time.perf_counter()
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(18.0, connect=8.0), follow_redirects=False, headers=headers) as client:
                response = await client.post(f"{base_url}/chat/completions", json=payload)
        except httpx.TimeoutException:
            return {"ok": False, "error": "MODEL_TEST_TIMEOUT", "message": "连接超时，请检查 API 地址或网络。"}
        except httpx.HTTPError:
            return {"ok": False, "error": "MODEL_TEST_NETWORK", "message": "无法连接到该 API 地址。"}
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        if response.status_code in (401, 403):
            return {"ok": False, "error": "MODEL_TEST_AUTH_FAILED", "status": response.status_code, "message": "鉴权失败，请检查 API Key。"}
        if response.status_code >= 400:
            return {"ok": False, "error": "MODEL_TEST_HTTP_ERROR", "status": response.status_code, "message": f"接口返回 HTTP {response.status_code}，请核对模型 ID 与地址。"}
        try:
            data = response.json()
            choice = (data.get("choices") or [{}])[0]
            msg = choice.get("message") or {}
            text = str(msg.get("content") or msg.get("reasoning_content") or "").strip()
        except Exception:
            return {"ok": False, "error": "MODEL_TEST_INVALID_RESPONSE", "message": "返回格式不符合 OpenAI 兼容协议。"}
        return {"ok": True, "reachable": True, "model": model, "latencyMs": elapsed_ms, "replyPreview": text[:60]}
