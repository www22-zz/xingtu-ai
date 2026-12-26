/* Model profile manager: Settings panel + compact chat composer switcher.
 * Plaintext API keys never live in browser storage; keys are sent only to the
 * loopback host over X-Xingtu-Token and returned masked. */
(function (root) {
  'use strict';

  const e = value => (root.XingtuRich && typeof root.XingtuRich.escape === 'function')
    ? root.XingtuRich.escape(value)
    : String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const STORAGE_KEY = () => (typeof root.XingtuDataKey === 'function' ? root.XingtuDataKey('xingtu-chat-model-id') : 'xingtu-chat-model-id');

  let defaultProfileId = 'preset:default';
  let memorySelectedId = '';
  let profiles = [];
  let loaded = false;
  let editingId = null;
  let formOpen = false;
  let formStatus = '';
  let formStatusKind = '';
  let testingId = '';
  let activePopover = null;
  const listeners = new Set();

  function notify() {
    for (const fn of listeners) {
      try { fn(); } catch {}
    }
  }

  function token() {
    return root.XingtuPlatform?.token || '';
  }

  async function api(path, options = {}) {
    const t = token();
    if (!t) throw new Error('本地服务未连接，请先启动本地服务。');
    const res = await fetch('/api/platform/models' + path, {
      method: options.method || 'GET',
      headers: {
        'X-Xingtu-Token': t,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });
    const data = await res.json().catch(() => ({ ok: false, error: 'INVALID_RESPONSE' }));
    if (!res.ok || !data.ok) {
      const messages = {
        INVALID_MODEL_NAME: '请填写 1–60 字的显示名称。',
        INVALID_MODEL_ID: '模型 ID 格式不正确（仅支持字母、数字及 . _ : / -）。',
        INVALID_MODEL_BASE_URL: 'API 地址须为合法的 https:// 地址（本机调试允许 http://127.0.0.1）。',
        INVALID_API_KEY: '请填写有效的 API Key。',
        TOO_MANY_MODEL_PROFILES: '最多可保存 20 个自定义模型。',
        MODEL_PROFILE_NOT_FOUND: '未找到该模型配置。',
        EXAM_AI_FORBIDDEN: '408 考试进行中，暂不允许测试模型连接。',
      };
      const err = new Error(data.message || messages[data.error] || ('操作失败：' + (data.error || res.status)));
      err.code = data.error || 'REQUEST_FAILED';
      throw err;
    }
    return data;
  }

  function applyListing(data) {
    if (!data || !Array.isArray(data.profiles)) return;
    defaultProfileId = data.defaultProfileId || 'preset:default';
    profiles = data.profiles;
    loaded = true;
    const saved = memorySelectedId || readSavedId();
    if (saved && profiles.some(p => p.id === saved && p.configured)) {
      memorySelectedId = saved;
    } else {
      memorySelectedId = '';
      if (saved) writeSavedId('');
    }
    syncComposerButtons();
    notify();
  }

  function readSavedId() {
    const key = STORAGE_KEY();
    try {
      const v = localStorage.getItem(key);
      if (v) return v;
    } catch {}
    try {
      return sessionStorage.getItem(key) || '';
    } catch {
      return '';
    }
  }

  function writeSavedId(id) {
    const key = STORAGE_KEY();
    try {
      if (id) localStorage.setItem(key, id);
      else localStorage.removeItem(key);
    } catch {}
    try {
      if (id) sessionStorage.setItem(key, id);
      else sessionStorage.removeItem(key);
    } catch {}
  }

  async function refresh() {
    if (!token()) return null;
    try {
      const data = await api('');
      applyListing(data);
      return data;
    } catch {
      return null;
    }
  }

  function getConfiguredProfiles() {
    return profiles.filter(p => p.configured);
  }

  function getSelectedId() {
    const saved = memorySelectedId || readSavedId();
    if (saved && profiles.some(p => p.id === saved && p.configured)) return saved;
    if (defaultProfileId && profiles.some(p => p.id === defaultProfileId && p.configured)) return defaultProfileId;
    const first = getConfiguredProfiles()[0];
    return first ? first.id : '';
  }

  function getSelectedProfile() {
    const id = getSelectedId();
    return profiles.find(p => p.id === id) || null;
  }

  function syncComposerButtons() {
    const available = getConfiguredProfiles();
    const active = getSelectedProfile() || available[0];
    if (!active) return;
    const title = `当前模型：${active.name}（${active.model}），点击切换或配置自定义模型`;
    document.querySelectorAll('[data-model-picker]').forEach(btn => {
      btn.setAttribute('title', title);
      btn.setAttribute('aria-label', title);
      const nameEl = btn.querySelector('.composer-model-name');
      if (nameEl) nameEl.textContent = shortLabel(active);
    });
  }

  function setSelectedId(id) {
    const targetId = String(id || '').trim();
    if (!targetId || !profiles.some(p => p.id === targetId && p.configured)) {
      memorySelectedId = '';
      writeSavedId('');
    } else if (targetId === defaultProfileId) {
      memorySelectedId = targetId;
      writeSavedId('');
    } else {
      memorySelectedId = targetId;
      writeSavedId(targetId);
    }
    syncComposerButtons();
    notify();
  }

  function shortLabel(profile) {
    if (!profile) return '默认模型';
    const name = String(profile.name || profile.model || '模型').trim();
    return name.length > 18 ? name.slice(0, 17) + '…' : name;
  }

  function thinkingText(mode) {
    return mode === 'enabled' ? '支持深度思考' : mode === 'disabled' ? '关闭思考参数' : '自动适配思考';
  }

  function renderComposerButton(locked) {
    const available = getConfiguredProfiles();
    if (!loaded || !available.length) return '';
    const active = getSelectedProfile() || available[0];
    const title = `当前模型：${active.name}（${active.model}），点击切换或配置自定义模型`;
    return `<button type="button" class="composer-model-btn" data-model-picker aria-haspopup="menu" aria-label="${e(title)}" title="${e(title)}" ${locked ? 'disabled' : ''}>` +
      `<span class="composer-model-dot" aria-hidden="true"></span>` +
      `<span class="composer-model-name">${e(shortLabel(active))}</span>` +
      `<span class="composer-model-caret" aria-hidden="true">▾</span>` +
      `</button>`;
  }

  function closePopover() {
    if (activePopover) {
      activePopover.remove();
      activePopover = null;
    }
  }

  function openPopover(anchor, { onSelect } = {}) {
    if (!anchor) return;
    if (activePopover && activePopover._anchor === anchor) {
      closePopover();
      return;
    }
    closePopover();
    const available = getConfiguredProfiles();
    const currentId = getSelectedId();
    const menu = document.createElement('div');
    menu.className = 'composer-model-popover';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', '选择对话模型');
    menu._anchor = anchor;
    menu.innerHTML = `<div class="cmp-head">切换对话模型</div>` +
      `<div class="cmp-list">${available.map(p => {
        const active = p.id === currentId;
        return `<button type="button" class="cmp-item ${active ? 'is-active' : ''}" role="menuitemradio" aria-checked="${active}" data-pick-model="${e(p.id)}">` +
          `<span class="cmp-item-main"><strong>${e(p.name)}</strong><small>${e(p.model)}${p.source === 'custom' ? ' · 自定义' : ''}</small></span>` +
          `<span class="cmp-check" aria-hidden="true">${active ? '✓' : ''}</span>` +
        `</button>`;
      }).join('')}</div>` +
      `<div class="cmp-foot"><button type="button" class="cmp-manage" data-open-model-settings>⚙ 配置与管理模型…</button></div>`;
    document.body.appendChild(menu);
    activePopover = menu;

    const rect = anchor.getBoundingClientRect();
    const mw = menu.offsetWidth || 260;
    const mh = menu.offsetHeight || 220;
    const left = Math.max(12, Math.min(window.innerWidth - mw - 12, rect.right - mw));
    const top = Math.max(12, rect.top - mh - 8);
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;

    menu.addEventListener('click', event => {
      event.stopPropagation();
      const pick = event.target.closest('[data-pick-model]');
      if (pick) {
        event.preventDefault();
        setSelectedId(pick.getAttribute('data-pick-model') || pick.dataset.pickModel);
        closePopover();
        onSelect?.();
        return;
      }
      if (event.target.closest('[data-open-model-settings]')) {
        event.preventDefault();
        closePopover();
        root.XingtuPreferences?.open?.('models');
      }
    });
  }

  document.addEventListener('click', event => {
    if (!activePopover) return;
    if (activePopover.contains(event.target) || event.target.closest('[data-model-picker]')) return;
    closePopover();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && activePopover) closePopover();
  });

  function renderPanel() {
    const host = document.querySelector('#modelSettingsPanel');
    if (!host) return;
    if (!token()) {
      host.innerHTML = `<div class="pref-head"><h3>模型配置</h3><p>本地服务未连接。启动本地服务后可查看内置模型并添加自定义 OpenAI 兼容模型。</p></div>`;
      return;
    }
    const builtins = profiles.filter(p => p.source === 'env');
    const customs = profiles.filter(p => p.source === 'custom');
    const editTarget = editingId ? customs.find(p => p.id === editingId) : null;

    const cardHtml = p => {
      const isTesting = testingId === p.id;
      return `<article class="ms-card ${p.isDefault ? 'is-default' : ''}">` +
        `<div class="ms-card-main">` +
          `<div class="ms-card-title"><strong>${e(p.name)}</strong>` +
            (p.isDefault ? '<span class="ms-badge is-primary">默认</span>' : '') +
            `<span class="ms-badge ${p.configured ? 'is-ok' : 'is-warn'}">${p.configured ? '已就绪' : '未配置密钥'}</span>` +
          `</div>` +
          `<div class="ms-card-meta"><code>${e(p.model)}</code><span>${e(thinkingText(p.thinking))}</span>${p.keyMask ? `<span>密钥：${e(p.keyMask)}</span>` : ''}</div>` +
          (p.baseUrl ? `<div class="ms-card-url">${e(p.baseUrl)}</div>` : '') +
        `</div>` +
        `<div class="ms-card-actions">` +
          (p.configured ? `<button type="button" class="ms-btn" data-ms-test="${e(p.id)}" ${isTesting ? 'disabled' : ''}>${isTesting ? '测试中…' : '测试'}</button>` : '') +
          (p.configured && !p.isDefault ? `<button type="button" class="ms-btn" data-ms-default="${e(p.id)}">设为默认</button>` : '') +
          (p.source === 'custom' ? `<button type="button" class="ms-btn" data-ms-edit="${e(p.id)}">编辑</button><button type="button" class="ms-btn is-danger" data-ms-delete="${e(p.id)}">删除</button>` : '') +
        `</div>` +
      `</article>`;
    };

    const formHtml = formOpen ? `<form class="ms-form" id="modelProfileForm">` +
      `<div class="ms-form-head"><strong>${editTarget ? '编辑自定义模型' : '添加自定义模型（OpenAI 兼容接口）'}</strong><button type="button" class="ms-btn" data-ms-cancel-form>收起</button></div>` +
      `<div class="ms-form-grid">` +
        `<label class="ms-field"><span>显示名称</span><input name="name" required maxlength="60" placeholder="例如：Qwen3 Max / DeepSeek R1" value="${e(editTarget?.name || '')}"></label>` +
        `<label class="ms-field"><span>模型 ID</span><input name="model" required maxlength="120" placeholder="例如：qwen3-max / deepseek-chat" value="${e(editTarget?.model || '')}"></label>` +
      `</div>` +
      `<label class="ms-field"><span>API 地址（Base URL，以 /v1 结尾）</span><input name="baseUrl" type="url" required maxlength="300" placeholder="https://api.example.com/v1" value="${e(editTarget?.baseUrl || '')}"></label>` +
      `<div class="ms-form-grid">` +
        `<label class="ms-field"><span>API Key${editTarget ? '（留空保持原密钥）' : ''}</span><input name="apiKey" type="password" autocomplete="off" ${editTarget ? '' : 'required'} maxlength="512" placeholder="${editTarget ? '留空不修改' : 'sk-...'}"></label>` +
        `<label class="ms-field"><span>深度思考参数</span><select name="thinking"><option value="unknown" ${(editTarget?.thinking || 'unknown') === 'unknown' ? 'selected' : ''}>自动适配</option><option value="enabled" ${editTarget?.thinking === 'enabled' ? 'selected' : ''}>支持深度思考</option><option value="disabled" ${editTarget?.thinking === 'disabled' ? 'selected' : ''}>关闭思考参数</option></select></label>` +
      `</div>` +
      `<label class="ms-check"><input type="checkbox" name="setDefault" ${editTarget?.isDefault ? 'checked' : ''}> <span>保存后设为默认模型</span></label>` +
      `<div class="ms-form-actions">` +
        `<button type="button" class="ms-btn" data-ms-test-draft>测试连接</button>` +
        `<button type="submit" class="ms-btn is-primary">保存配置</button>` +
      `</div>` +
    `</form>` : '';

    host.innerHTML = `<div class="pref-head">` +
      `<h3>模型配置</h3>` +
      `<p>管理对话模型与自定义 OpenAI 兼容接口。API Key 仅加密/私密保存在本机服务端，不会写入浏览器或导出包，配置后可在聊天框右下角一键切换，无需重启。</p>` +
    `</div>` +
    (formStatus ? `<p class="ms-status ${formStatusKind ? 'is-' + formStatusKind : ''}" role="status">${e(formStatus)}</p>` : '') +
    `<div class="ms-section-head"><span>自定义模型（${customs.length}）</span>${formOpen ? '' : '<button type="button" class="ms-btn is-primary" data-ms-add>+ 添加模型</button>'}</div>` +
    formHtml +
    (customs.length ? `<div class="ms-list">${customs.map(cardHtml).join('')}</div>` : (formOpen ? '' : '<p class="ms-empty">尚未添加自定义模型，点击右上角「+ 添加模型」接入任意 OpenAI 兼容接口。</p>')) +
    `<div class="ms-section-head" style="margin-top:18px"><span>内置通道（来自本机 .env）</span></div>` +
    `<div class="ms-list">${builtins.map(cardHtml).join('')}</div>`;
  }

  function bindPanelEvents() {
    const dialog = document.querySelector('#appSettingsDialog');
    if (!dialog || dialog.dataset.modelSettingsBound === 'true') return;
    dialog.dataset.modelSettingsBound = 'true';

    dialog.addEventListener('click', async event => {
      const target = event.target;
      if (!target.closest('#modelSettingsPanel')) return;
      if (target.closest('[data-ms-add]')) {
        editingId = null; formOpen = true; formStatus = ''; renderPanel(); return;
      }
      if (target.closest('[data-ms-cancel-form]')) {
        editingId = null; formOpen = false; formStatus = ''; renderPanel(); return;
      }
      const editBtn = target.closest('[data-ms-edit]');
      if (editBtn) {
        editingId = editBtn.dataset.msEdit; formOpen = true; formStatus = ''; renderPanel(); return;
      }
      const defaultBtn = target.closest('[data-ms-default]');
      if (defaultBtn) {
        try {
          const data = await api('/default', { method: 'POST', body: { profileId: defaultBtn.dataset.msDefault } });
          memorySelectedId = '';
          writeSavedId('');
          applyListing(data);
          formStatus = '已切换默认模型。'; formStatusKind = 'ok';
          renderPanel();
        } catch (err) {
          formStatus = err.message; formStatusKind = 'err'; renderPanel();
        }
        return;
      }
      const delBtn = target.closest('[data-ms-delete]');
      if (delBtn) {
        try {
          const data = await api('/' + encodeURIComponent(delBtn.dataset.msDelete), { method: 'DELETE' });
          if (editingId === delBtn.dataset.msDelete) { editingId = null; formOpen = false; }
          applyListing(data);
          formStatus = '已删除该自定义模型。'; formStatusKind = 'ok';
          renderPanel();
        } catch (err) {
          formStatus = err.message; formStatusKind = 'err'; renderPanel();
        }
        return;
      }
      const testBtn = target.closest('[data-ms-test]');
      if (testBtn) {
        testingId = testBtn.dataset.msTest;
        formStatus = '正在发送最小连通性探测…'; formStatusKind = '';
        renderPanel();
        try {
          const res = await api('/test', { method: 'POST', body: { profileId: testingId } });
          formStatus = `连接成功（${res.model} · ${res.latencyMs}ms）`; formStatusKind = 'ok';
        } catch (err) {
          formStatus = err.message; formStatusKind = 'err';
        } finally {
          testingId = ''; renderPanel();
        }
        return;
      }
      if (target.closest('[data-ms-test-draft]')) {
        const form = dialog.querySelector('#modelProfileForm');
        if (!form) return;
        const fd = new FormData(form);
        formStatus = '正在测试连接…'; formStatusKind = '';
        renderPanel();
        try {
          const res = await api('/test', {
            method: 'POST',
            body: {
              ...(editingId ? { id: editingId } : {}),
              baseUrl: String(fd.get('baseUrl') || '').trim(),
              model: String(fd.get('model') || '').trim(),
              apiKey: String(fd.get('apiKey') || '').trim(),
            },
          });
          formStatus = `测试通过（${res.model} · ${res.latencyMs}ms）`; formStatusKind = 'ok';
        } catch (err) {
          formStatus = err.message; formStatusKind = 'err';
        }
        renderPanel();
      }
    });

    dialog.addEventListener('submit', async event => {
      if (event.target.id !== 'modelProfileForm') return;
      event.preventDefault();
      const fd = new FormData(event.target);
      try {
        const data = await api('', {
          method: 'POST',
          body: {
            ...(editingId ? { id: editingId } : {}),
            name: String(fd.get('name') || '').trim(),
            model: String(fd.get('model') || '').trim(),
            baseUrl: String(fd.get('baseUrl') || '').trim(),
            apiKey: String(fd.get('apiKey') || '').trim(),
            thinking: String(fd.get('thinking') || 'unknown'),
            setDefault: fd.get('setDefault') === 'on',
          },
        });
        if (fd.get('setDefault') === 'on') {
          memorySelectedId = '';
          writeSavedId('');
        }
        applyListing(data);
        editingId = null; formOpen = false;
        formStatus = '模型配置已保存，可直接在聊天框切换使用。'; formStatusKind = 'ok';
        renderPanel();
      } catch (err) {
        formStatus = err.message; formStatusKind = 'err'; renderPanel();
      }
    });
  }

  async function mountPanel() {
    bindPanelEvents();
    renderPanel();
    await refresh();
    renderPanel();
  }

  root.XingtuModels = {
    refresh,
    getProfiles: getConfiguredProfiles,
    getSelectedId,
    getSelectedProfile,
    setSelectedId,
    renderComposerButton,
    openPopover,
    closePopover,
    mountPanel,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
})(window);
