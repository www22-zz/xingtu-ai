/* Learning overview: today’s plan, last course position, activity and quick actions. */
(() => {
  'use strict';
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function getOverviewPrompts(state) {
    if (window.XingtuPromptRecs && typeof window.XingtuPromptRecs.get === 'function') {
      return window.XingtuPromptRecs.get(state, { count: 3, sessionKey: 'overview' }).items;
    }
    return [
      { tag: '数据结构', text: '二叉搜索树查找复杂度为什么是 O(log n)？' },
      { tag: '数据结构', text: '解析 AVL 树 LL/RR 旋转平衡机制' },
      { tag: '操作系统', text: '操作系统虚拟内存段页式地址转换图解' }
    ];
  }
  function renderOverviewChips(items) {
    return items.map(item => `<button class="overview-prompt-chip" type="button" data-prompt="${escape(item.text)}">${escape(item.text)}</button>`).join('');
  }

  const plansUrl = '#space/analysis/plans';

  function nextAction(task) {
    const target = String(task?.resource?.url || '');
    if (/^#space\/practice\/[A-Za-z0-9%_.\/-]+$/.test(target)) return { url: target, label: '开始练习' };
    if (/^#space\/courses\/[A-Za-z0-9%_.\/-]+$/.test(target)) return { url: target, label: '观看课程' };
    if (task.kind === 'review') return { url: '#space/review', label: '打开错题本' };
    return { url: plansUrl, label: '查看任务' };
  }

  function todayMarkup({ loaded = false, failed = false, hasPlan = false, tasks = [] } = {}) {
    const resume = window.XingtuCourseCenter?.resumeLink?.();
    const remaining = tasks.filter(task => !task.completed);
    const next = remaining[0];
    const done = tasks.length - remaining.length;
    const action = next ? nextAction(next) : resume || { url: '#space/learn', label: '从书架选一门课' };
    const status = failed ? '计划暂时无法同步' : !loaded ? '正在同步计划…'
      : tasks.length ? `已完成 ${done} / ${tasks.length} 项` : hasPlan ? '今天没有安排任务' : '还没有学习计划';
    const title = next ? next.title : tasks.length ? '今天的任务都完成了' : resume?.title || '选一门课，开始今天的学习';
    const detail = next ? [next.minutes > 0 && `预计 ${Number(next.minutes)} 分钟`, remaining[1] && `下一项 · ${remaining[1].title}`].filter(Boolean).join('　')
      : resume ? (tasks.length ? `上次学到 · ${resume.title}` : '从上次停下的位置继续') : '阅读一节教材，做几道随堂题，答错的题会自动加入错题本。';
    const subAction = next && resume ? resume : action.url !== plansUrl ? { url: plansUrl, label: hasPlan || !loaded || failed ? '查看学习计划' : '制定学习计划' } : null;
    return `<div class="ov-day-status"><span>今日任务</span><span>${escape(status)}</span></div>
      <h1>${escape(title)}</h1>
      ${detail ? `<p class="ov-details">${escape(detail)}</p>` : ''}
      <div class="ov-actions">
        <a class="ov-main-action" href="${escape(action.url)}">${escape(action.label)} <span aria-hidden="true">→</span></a>
        ${subAction ? `<a class="ov-alt-action" href="${escape(subAction.url)}">${escape(subAction.label)}${subAction.title ? ' · ' + escape(subAction.title) : ''}</a>` : ''}
      </div>`;
  }

  function showToday(snapshot) {
    const today = document.querySelector('[data-ov-today]');
    if (today) today.innerHTML = todayMarkup(snapshot);
  }

  function render({ state }) {
    const date = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long', timeZone: 'Asia/Shanghai' });
    return `
    <div class="stitch-overview-view">
      <section class="ov-focus">
        <div class="ov-today">
          <div class="ov-date">${date}　·　${escape(window.XingtuAccountId || '同学')}</div>
          <div data-ov-today aria-live="polite">${todayMarkup()}</div>
        </div>

          <!-- Right Frosted 3D Stacked Learning Heatmap -->
          <div class="ov-heatmap-stack relative z-10 flex-shrink-0" data-ov-heatmap>
            <div class="ov-heatmap-tabs-bar">
              <span class="ov-heatmap-bar-label">学习活动</span>
              <div class="ov-heatmap-tabs" role="tablist" aria-label="活动筛选">
                <svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none" aria-hidden="true" focusable="false">
                  <defs>
                    <filter id="xingtu-ov-hm-gooey" x="-30%" y="-60%" width="160%" height="220%">
                      <feGaussianBlur in="SourceGraphic" stdDeviation="3.8" result="blur"></feGaussianBlur>
                      <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo"></feColorMatrix>
                      <feComposite in="SourceGraphic" in2="goo" operator="atop"></feComposite>
                    </filter>
                  </defs>
                </svg>
                <span class="ov-hm-gooey-wrap" aria-hidden="true"><span class="ov-hm-gooey"><span class="gooey-blob is-trail"></span><span class="gooey-blob is-lead"></span></span></span>
                <span class="ov-hm-neu" aria-hidden="true"></span>
                <button type="button" role="tab" class="is-active" data-ov-hm-scene="all">全部</button>
                <button type="button" role="tab" data-ov-hm-scene="course">课程</button>
                <button type="button" role="tab" data-ov-hm-scene="algorithm">算法</button>
                <button type="button" role="tab" data-ov-hm-scene="exam408">408</button>
              </div>
            </div>
            <div class="ov-hm-deck" data-ov-hm-deck>
              <div class="ov-hm-tooltip" data-ov-hm-tip hidden></div>
              <div class="ov-hm-layer" data-scene-card="all" data-depth="0">
                <div class="ov-hm-layer-head"><strong>全部模块</strong><small data-hm-meta="all">最近 14 周</small></div>
                <div class="ov-heatmap-grid" data-hm-grid="all" aria-label="全部学习活动星图"></div>
                <div class="ov-heatmap-foot"><span data-hm-note="all">题+1 / 复练+1 / 章节+2 / 模考+5</span><div class="ov-heatmap-legend" aria-hidden="true"><span>少</span><i data-level="0"></i><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i><span>多</span></div></div>
              </div>
              <div class="ov-hm-layer" data-scene-card="course" data-depth="1">
                <div class="ov-hm-layer-head"><strong>课程学习</strong><small data-hm-meta="course">最近 14 周</small></div>
                <div class="ov-heatmap-grid" data-hm-grid="course" aria-label="课程学习热力图"></div>
                <div class="ov-heatmap-foot"><span data-hm-note="course">章节与视频学习记录</span><div class="ov-heatmap-legend" aria-hidden="true"><span>少</span><i data-level="0"></i><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i><span>多</span></div></div>
              </div>
              <div class="ov-hm-layer" data-scene-card="algorithm" data-depth="2">
                <div class="ov-hm-layer-head"><strong>算法学习</strong><small data-hm-meta="algorithm">最近 14 周</small></div>
                <div class="ov-heatmap-grid" data-hm-grid="algorithm" aria-label="算法学习热力图"></div>
                <div class="ov-heatmap-foot"><span data-hm-note="algorithm">Hot 100 与复练记录</span><div class="ov-heatmap-legend" aria-hidden="true"><span>少</span><i data-level="0"></i><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i><span>多</span></div></div>
              </div>
              <div class="ov-hm-layer" data-scene-card="exam408" data-depth="3">
                <div class="ov-hm-layer-head"><strong>408 考研</strong><small data-hm-meta="exam408">最近 14 周</small></div>
                <div class="ov-heatmap-grid" data-hm-grid="exam408" aria-label="408 考研热力图"></div>
                <div class="ov-heatmap-foot"><span data-hm-note="exam408">408 刷题与模考记录</span><div class="ov-heatmap-legend" aria-hidden="true"><span>少</span><i data-level="0"></i><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i><span>多</span></div></div>
              </div>
            </div>
          </div>
      </section>
      <div class="ov-tools">
        <nav class="ov-sources" aria-label="学习中心">
          <h2>学习中心</h2>
          ${[
            ['#space/learn', 'auto_stories', '课程书架', '教材与知识星轨'],
            ['#space/learn/videos', 'play_circle', '视频课程', '继续观看与做笔记'],
            ['#space/practice', 'quiz', '专项练习与题库', 'Hot100 与 408 专项'],
            ['#space/review', 'edit_note', '错题本', '回看解析与复练'],
            ['#space/knowledge', 'folder', '个人资料库', '查找和阅读原文'],
            ['#space/analysis', 'insights', '学情分析', '薄弱点与学习计划']
          ].map(([url, icon, title, detail]) => `<a href="${url}"><span class="material-symbols-outlined" aria-hidden="true">${icon}</span><span>${title}<small>${detail}</small></span></a>`).join('')}
        </nav>
        <section class="ov-ask">
          <header><h2>AI 伴学助手</h2><span id="overviewEngineBadge" data-engine-label>正在检查服务…</span></header>
          <div class="ov-local" hidden>
            <strong>先读资料，也可以直接练习</strong>
            <p>当前未配置文字模型，提问暂时无法获得 AI 回答。</p>
            <div><a href="#space/knowledge">阅读本地资料 →</a><a href="#space/learn/bank">进入课程题库 →</a></div>
          </div>
          <div class="ov-compose">
            <input id="overviewPromptInput" placeholder="输入课程问题或知识点" aria-label="向伴学助手提问" type="text"/>
            <button id="overviewSubmitPromptBtn" type="button">提问</button>
          </div>
          <div data-ov-prompt-chips>${renderOverviewChips(getOverviewPrompts(state))}</div>
        </section>
      </div>
    </div>`;
  }

  function mountListeners(root, { ask, state, navigate }) {
    if (!root) return;

    /* Single entry for every overview -> ask jump. Prefer the app-level helper
       that keeps the question through the route render and queues it when the
       previous answer is still streaming; fall back to the legacy navigation. */
    function askFromOverview(prompt) {
      const question = String(prompt == null ? '' : prompt).trim();
      if (!question) return false;
      if (typeof window.XingtuOpenAsk === 'function') return window.XingtuOpenAsk(question);
      navigate('#space/ask');
      setTimeout(() => {
        if (typeof ask === 'function') ask(question);
      }, 120);
      return true;
    }

    // Handle suggestion prompt chips via delegation so live recommendation updates stay clickable
    const chipBox = root.querySelector('[data-ov-prompt-chips]');
    if (chipBox) {
      chipBox.addEventListener('click', event => {
        const btn = event.target.closest('.overview-prompt-chip');
        if (!btn) return;
        event.stopPropagation();
        askFromOverview(btn.getAttribute('data-prompt'));
      });
      if (window.XingtuPromptRecs && typeof window.XingtuPromptRecs.ensureLoaded === 'function') {
        window.XingtuPromptRecs.ensureLoaded(() => {
          if (!chipBox.isConnected) return;
          chipBox.innerHTML = renderOverviewChips(getOverviewPrompts(state));
        });
      }
    }

    // Handle overview input submit
    const input = root.querySelector('#overviewPromptInput');
    const submitBtn = root.querySelector('#overviewSubmitPromptBtn');
    function submit() {
      if (!askFromOverview(input?.value)) {
        input?.focus();
      }
    }
    submitBtn?.addEventListener('click', submit);
    input?.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing) submit();
    });

    // Frosted 3D stacked learning activity heatmap deck (all -> course -> algorithm -> exam408)
    const hmBox = root.querySelector('[data-ov-heatmap]');
    if (hmBox) {
      const ORDER = ['all', 'course', 'algorithm', 'exam408'];
      const tabs = hmBox.querySelectorAll('[data-ov-hm-scene]');
      const layers = {};
      ORDER.forEach(sc => { layers[sc] = hmBox.querySelector('[data-scene-card="' + sc + '"]'); });
      let activeScene = 'all';
      const cache = {};

      const starSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5C12.8 7.8 16.2 11.2 22.5 12C16.2 12.8 12.8 16.2 12 22.5C11.2 16.2 7.8 12.8 1.5 12C7.8 11.2 11.2 7.8 12 1.5Z"/></svg>';
      function renderCells(gridEl, days) {
        if (!gridEl) return;
        gridEl.innerHTML = days.map(d => {
          const lv = Number(d.level || 0);
          const parts = [];
          if (d.attempts) parts.push('作答 ' + d.attempts + ' 题');
          if (d.papers) parts.push('交卷 ' + d.papers + ' 套');
          if (d.lessons) parts.push('完成 ' + d.lessons + ' 节');
          if (d.retries) parts.push('复练 ' + d.retries + ' 题');
          const detail = parts.length ? ('积分 ' + d.points + ' · ' + parts.join(' · ')) : '当日暂无学习记录';
          const tip = d.date + ' ' + detail;
          const inner = lv > 0 ? starSvg : '<em class="ov-hm-dot" aria-hidden="true"></em>';
          return '<span class="ov-hm-cell" data-level="' + lv + '" data-tip-date="' + escape(d.date) + '" data-tip-detail="' + escape(detail) + '" aria-label="' + escape(tip) + '">' + inner + '</span>';
        }).join('');
      }

      const deckEl = hmBox.querySelector('[data-ov-hm-deck]');
      const tipEl = hmBox.querySelector('[data-ov-hm-tip]');
      if (deckEl && tipEl) {
        deckEl.addEventListener('mouseover', ev => {
          const cell = ev.target?.closest?.('.ov-hm-cell');
          if (!cell || !deckEl.contains(cell)) return;
          const date = cell.getAttribute('data-tip-date') || '';
          const detail = cell.getAttribute('data-tip-detail') || '';
          tipEl.innerHTML = '<strong>' + escape(date) + '</strong><span>' + escape(detail) + '</span>';
          tipEl.hidden = false;
          const dr = deckEl.getBoundingClientRect();
          const cr = cell.getBoundingClientRect();
          const left = Math.max(8, Math.min(dr.width - 8, (cr.left - dr.left) + cr.width / 2));
          tipEl.style.left = left + 'px';
          tipEl.style.top = ((cr.top - dr.top) - 8) + 'px';
        });
        deckEl.addEventListener('mouseleave', () => { tipEl.hidden = true; });
      }

      const hmTabsWrap = hmBox.querySelector('.ov-heatmap-tabs');
      if (hmTabsWrap && !hmTabsWrap.dataset.neuBound) {
        hmTabsWrap.dataset.neuBound = '1';
        const clearPress = () => hmTabsWrap.classList.remove('is-pressing');
        hmTabsWrap.addEventListener('pointerdown', ev => { if (ev.target.closest('button')) hmTabsWrap.classList.add('is-pressing'); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(evt => hmTabsWrap.addEventListener(evt, clearPress));
      }
      let hmGooeyScene = null, hmGooeyTimer = null;
      function syncHmGooey(instant) {
        if (!hmTabsWrap) return;
        const activeBtn = hmTabsWrap.querySelector('button.is-active');
        if (!activeBtn || !activeBtn.offsetWidth) return;
        const sc = activeBtn.getAttribute('data-ov-hm-scene') || 'all';
        const x = activeBtn.offsetLeft, w = activeBtn.offsetWidth;
        const place = () => hmTabsWrap.querySelectorAll('.ov-hm-gooey .gooey-blob, .ov-hm-neu').forEach(el => {
          el.style.width = w + 'px';
          el.style.transform = 'translate3d(' + x + 'px,0,0)';
        });
        if (instant || hmGooeyScene === null || hmGooeyScene === sc) {
          hmTabsWrap.classList.add('is-instant');
          hmTabsWrap.classList.remove('is-moving');
          place();
          void hmTabsWrap.offsetWidth;
          hmTabsWrap.classList.remove('is-instant');
        } else {
          hmTabsWrap.classList.remove('is-instant');
          hmTabsWrap.classList.remove('is-moving');
          void hmTabsWrap.offsetWidth;
          hmTabsWrap.classList.add('is-moving');
          place();
          clearTimeout(hmGooeyTimer);
          hmGooeyTimer = setTimeout(() => hmTabsWrap.classList.remove('is-moving'), 500);
        }
        hmGooeyScene = sc;
      }

      function applyDeckDepth(frontScene, instantGooey) {
        activeScene = frontScene;
        const startIdx = ORDER.indexOf(frontScene);
        tabs.forEach(btn => {
          const active = btn.getAttribute('data-ov-hm-scene') === frontScene;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-selected', String(active));
        });
        syncHmGooey(Boolean(instantGooey));
        for (let step = 0; step < ORDER.length; step++) {
          const sc = ORDER[(startIdx + step) % ORDER.length];
          const el = layers[sc];
          if (el) el.setAttribute('data-depth', String(step));
        }
      }

      async function fetchScene(scene) {
        if (cache[scene]) return;
        const gridEl = hmBox.querySelector('[data-hm-grid="' + scene + '"]');
        const metaEl = hmBox.querySelector('[data-hm-meta="' + scene + '"]');
        const noteEl = hmBox.querySelector('[data-hm-note="' + scene + '"]');
        if (!window.XingtuPlatform?.available) {
          noteEl.textContent = '学习记录暂时无法同步';
          return;
        }
        noteEl.textContent = '正在同步学习记录…';
        try {
          const tz = new Date().getTimezoneOffset();
          const res = await window.XingtuPlatform.spaceFetch('/api/learning/space/catalog/activity?scene=' + encodeURIComponent(scene) + '&days=98&tzOffsetMinutes=' + tz);
          const data = await res.json();
          if (!hmBox.isConnected) return;
          if (!Array.isArray(data.days)) throw new Error('学习记录格式错误');
          cache[scene] = data;
          renderCells(gridEl, data.days);
          if (metaEl) metaEl.textContent = data.activeDays > 0 ? ('活跃 ' + data.activeDays + ' 天 · 连续 ' + data.streak + ' 天') : '最近 14 周';
          noteEl.textContent = data.totalPoints > 0 ? ('累计 ' + data.totalPoints + ' 积分 · 作答 ' + data.totalAttempts + ' 题') : '最近 14 周还没有学习记录';
        } catch {
          noteEl.textContent = '学习记录暂时无法同步';
        }
      }

      tabs.forEach(btn => {
        btn.addEventListener('click', () => {
          const sc = btn.getAttribute('data-ov-hm-scene') || 'all';
          if (sc === activeScene) return;
          applyDeckDepth(sc);
          void fetchScene(sc);
        });
      });

      applyDeckDepth('all', true);
      // Load active scene immediately and warm the other 3 cards so 3D switching is instant
      ORDER.forEach(sc => { void fetchScene(sc); });
    }
    const engineBadge = document.getElementById('overviewEngineBadge');
    if (engineBadge) {
      const local = root.querySelector('.ov-local');
      const applyEngine = (engine) => {
        if (!engineBadge.isConnected) return;
        const ready = engine && engine !== 'local-fallback';
        engineBadge.textContent = ready ? '已配置' : '本地模式';
        local.hidden = Boolean(ready);
        engineBadge.classList.toggle('opacity-75', !ready);
      };
      if (window.XingtuHealthEngine) applyEngine(window.XingtuHealthEngine);
      else fetch('/api/health', { cache: 'no-store' }).then(r => r.json()).then(d => {
        window.XingtuHealthEngine = d?.engine || 'local-fallback';
        applyEngine(window.XingtuHealthEngine);
      }).catch(() => applyEngine('local-fallback'));
    }
  }

  window.XingtuOverview = { render, mountListeners, showToday };
})();
