/* 星途 · 408 考研中心 · 模拟考试与 AI 原创卷子模块 */
(function (root) {
  'use strict';
  root.__XingtuExam408Exam = function (ctx) {
    var rt = ctx.rt, state = ctx.state, ROUTES = ctx.ROUTES, SUBJECTS = ctx.SUBJECTS, api = ctx.api, apiGet = ctx.apiGet, chip = ctx.chip, emptyState = ctx.emptyState, enterSitting = ctx.enterSitting, escapeHtml = ctx.escapeHtml, fmtClock = ctx.fmtClock, fmtDateTime = ctx.fmtDateTime, fmtWallClock = ctx.fmtWallClock, friendlyError = ctx.friendlyError, guard = ctx.guard, inlineText = ctx.inlineText, isShortType = ctx.isShortType, leaveSitting = ctx.leaveSitting, linkButton = ctx.linkButton, metric = ctx.metric, number = ctx.number, openReportRoute = ctx.openReportRoute, pageHead = ctx.pageHead, paperStatusLabel = ctx.paperStatusLabel, paperStatusTone = ctx.paperStatusTone, postJson = ctx.postJson, progressBar = ctx.progressBar, proseHtml = ctx.proseHtml, rawJson = ctx.rawJson, renderFailure = ctx.renderFailure, replaceHash = ctx.replaceHash, setLoading = ctx.setLoading, shortId = ctx.shortId, stopExamClock = ctx.stopExamClock, toast = ctx.toast, typeLabel = ctx.typeLabel;

  /* ------------------------------------------------------------ 4. 模拟考试 */
  function openPapersRoute() {
    rt.currentRetry = openPapersRoute;
    state.papers.selection = null;
    stopAiPolling();
    var token = ++rt.seq;
    setLoading('正在读取模拟试卷…');
    Promise.all([
      apiGet(MOCK_EXAMS + '?library=1'),
      apiGet('/api/learning/space/catalog/exams/ai/templates').catch(function () { return { templates: [] }; }),
      apiGet('/api/learning/space/catalog/exams/ai/requests').then(function (value) {
        return value;
      }).catch(function (error) {
        return { requests: [], error: error };
      })
    ]).then(function (values) {
      if (!guard(token)) return;
      var ai = state.papers.ai;
      ai.requests = [];
      ai.unavailable = false; ai.error = ''; ai.createError = ''; ai.actionError = '';
      ai.creating = false; ai.selectedId = '';
      ai.detail = null; ai.detailError = ''; ai.canceling = '';
      loadMockLibrary(values[0]);
      state.papers.templates = values[1].templates || [];
      if (!state.papers.tab) state.papers.tab = 'featured';
      state.papers.error = '';
      if (values[2].error) {
        ai.unavailable = true;
        ai.error = aiRequestError(values[2].error);
      } else {
        ai.requests = values[2].requests || [];
        ai.nextName = values[2].nextAiName;
      }
      var active = firstActiveAiRequest();
      if (active) ai.selectedId = active.requestId;
      renderPapers();
      if (active) loadAiDetail(active.requestId);
    }).catch(function (error) { if (guard(token)) renderFailure(error.message); });
  }
  function templateMeta(template) {
    var source = template.source || {};
    return { title: source.title || ('408 AI 原创模拟卷 ' + (template.id || '').slice(-2)), questions: number(source.questionCount) || 47, score: number(template.total_score) || 150, minutes: number(template.duration_minutes) || 180, source: source };
  }
  var MOCK_EXAMS = '/api/learning/space/catalog/exams';
  function loadMockLibrary(value) {
    state.papers.exams = value.exams || [];
    state.papers.library = value.mockPapers || [];
    state.papers.standardTasks = value.standardTasks || [];
    state.papers.nextStandardName = value.nextStandardName;
  }
  function mockPaperCover(index) {
    return '<div class="e4-featured-cover e4-cover-' + (index % 5) + '" aria-hidden="true">' +
      '<span class="e4-cover-star">✦</span><span class="e4-cover-kicker">408 · 全真模拟</span><b>' +
      String(index + 1).padStart(2, '0') + '</b><i></i><span class="e4-cover-foot">STARWAY MOCK PAPER</span></div>';
  }
  function featuredCard(template, index) {
    var meta = templateMeta(template);
    return '<article class="e4-featured-card e4-featured-card-v2">' + mockPaperCover(index) +
      '<div class="e4-featured-main"><div class="e4-featured-title"><h3>' + escapeHtml(meta.title) + '</h3>' + chip('已审核', 'ok') + '</div><p class="e4-meta">' + meta.questions + ' 题 · ' + meta.score + ' 分 · ' + meta.minutes + ' 分钟 · 原创 AI 卷</p><p class="e4-meta">开始考试后生成属于当前账号的独立快照；开考前后已作答记录互不影响。</p></div><button type="button" class="e4-btn e4-btn-primary" data-e4-start-template="' + escapeHtml(template.id) + '">开始考试</button></article>';
  }
  function focusText(subjects) {
    return !subjects || subjects.length === 4 ? '综合试卷' : '侧重 ' + subjects.join('、');
  }
  function examIllustration(generating) {
    var sheet = `<rect width="56" height="72" rx="5" fill="#fafaff"/>
      <path d="M8 10h26m-26 5h17" stroke="#6866b1" stroke-width="3" stroke-linecap="round"/>
      <path d="M7 22h42M19 31h28M19 42h22M19 53h26M8 63h21" stroke="#c6cae6" stroke-width="2" stroke-linecap="round"/>
      <g stroke="#989bd1" fill="none"><rect x="8" y="28" width="6" height="6" rx="1.5"/>
        <rect x="8" y="39" width="6" height="6" rx="1.5"/><rect x="8" y="50" width="6" height="6" rx="1.5"/></g>
      <path d="m9 30 2 2 5-6m-7 16 2 2 5-6" stroke="#32a692" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    return `<svg class="e4-exam-art" aria-hidden="true" viewBox="0 0 116 102" fill="none">
      <ellipse cx="58" cy="91" rx="42" ry="5" fill="#141538" opacity=".16"/>
      ${generating ? `<rect x="15" y="54" width="86" height="33" rx="9" fill="#7775d4"/>
        <rect x="15" y="49" width="86" height="29" rx="9" fill="#b6b0ff"/>
        <rect x="23" y="54" width="70" height="9" rx="4" fill="#474581"/>
        <g transform="translate(30 9) scale(1 .68)">${sheet}</g>
        <rect x="24" y="71" width="68" height="7" rx="3" fill="#4e4c89"/>
        <path d="M31 75h54l6 16H25z" fill="#dfe5ff"/>
        <path d="M37 81h40m-42 5h34" stroke="#989bd1" stroke-width="2"/>
        <circle cx="93" cy="68" r="2.5" fill="#58ffcd"/>
        <path d="M88 3q2 14 14 16-12 2-14 16-2-14-14-16Q86 17 88 3" fill="#ffce7e"/>
        <path d="M103 26q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8M16 17q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10" fill="#bbb1ff"/>` :
        `<rect x="25" y="15" width="57" height="73" rx="5" transform="rotate(-13 53 51)" fill="#9998e5"/>
        <rect x="30" y="14" width="57" height="74" rx="5" transform="rotate(-3 58 51)" fill="#c3c6fb"/>
        <g transform="translate(36 9) rotate(7 28 36)">${sheet}
          <path d="M43 14V6a3 3 0 0 1 6 0v7a2 2 0 0 1-4 0V8" stroke="#9a93ed" stroke-width="1.6" stroke-linecap="round"/></g>
        <g transform="translate(95 33) rotate(32)">
          <rect width="10" height="54" rx="3" fill="#ffca73"/>
          <path d="M6 8h4v46H6z" fill="#eda457"/><path d="M0 54h10L5 65z" fill="#ffe1c0"/>
          <path d="M3 61h4l-2 4zM0 6h10v4H0z" fill="#645f9d"/></g>`}
    </svg>`;
  }
  function paperHistory(paper, index) {
    var attempts = paper.attempts || [];
    if (!attempts.length) return '';
    return `<ol hidden class="e4-paper-history" id="e4-history-${index}">
      ${attempts.slice().reverse().map(function (attempt, offset) {
        var pending = attempt.pendingPoints ? ' · 待评 ' + number(attempt.pendingPoints) + ' 分' : '';
        var score = attempt.score == null ? '暂无成绩' : number(attempt.score) + ' / ' + number(attempt.maxScore) + ' 分';
        return `<li><a href="#space/exam408/report/${encodeURIComponent(attempt.id)}">
          <span>第 ${attempts.length - offset} 次</span><time>${escapeHtml(fmtDateTime(attempt.submittedAt))}</time>
          <strong>${escapeHtml(score + pending)}</strong><span class="e4-history-review">试卷回顾 ›</span>
        </a></li>`;
      }).join('')}
    </ol>`;
  }
  function myPaperCard(paper, index) {
    var attempts = paper.attempts || [];
    var latest = attempts[attempts.length - 1];
    var status = paper.current && paper.current.status;
    var kind = { featured: '精选模拟卷', standard: '随机组卷', ai: 'AI 原创卷' }[paper.kind];
    var primary = paper.current
      ? linkButton('#space/exam408/paper/' + encodeURIComponent(paper.current.id), status === 'running' ? '继续考试' : '开始考试', 'e4-btn-primary')
      : latest ? '<button type="button" class="e4-btn e4-btn-primary" data-e4-paper-retry="' + escapeHtml(latest.id) + '">再做一次</button>' : '';
    var id = escapeHtml(paper.id);
    var selected = state.papers.selection;
    var count = '已做 ' + attempts.length + ' 次';
    var toggle = attempts.length
      ? `<button type="button" class="e4-done-count" aria-expanded="false" aria-controls="e4-history-${index}">${count}<span aria-hidden="true"></span></button>`
      : `<span class="e4-done-count">${count}</span>`;
    return `<article class="e4-featured-card e4-my-paper">
      ${selected ? `<input type="checkbox" data-e4-pick="${id}" aria-label="选择${escapeHtml(paper.title)}" ${selected.has(paper.id) ? 'checked' : ''}>` : ''}
      <div class="e4-library-cover">${examIllustration(false)}</div>
      <div class="e4-featured-main">
        <div class="e4-featured-title"><h3>${escapeHtml(paper.title)}</h3>
          ${status ? chip(paperStatusLabel(status), paperStatusTone(status)) : chip('已完成', 'ok')}
        </div>
        <p class="e4-meta">${escapeHtml(kind)}${paper.kind === 'featured' ? '' : ' · ' + escapeHtml(focusText(paper.focusSubjects))} · ${number(paper.questionCount)} 题 · ${number(paper.totalScore)} 分 · ${number(paper.durationMinutes)} 分钟</p>
        ${toggle}
      </div>
      ${selected ? '' : `<div class="e4-my-paper-actions">${primary}
        <button type="button" class="e4-trash" data-e4-paper-delete="${id}" title="删除试卷" aria-label="删除试卷">
          ${ctx.trashIcon()}
        </button>
      </div>`}
      ${paperHistory(paper, index)}
    </article>`;
  }
  function bindPaperLibrary() {
    var pane = rt.target.querySelector('[data-e4-papers-pane="mine"]');
    pane.querySelectorAll('button.e4-done-count').forEach(function (button) {
      button.onclick = function () {
        var list = document.getElementById(button.getAttribute('aria-controls'));
        list.hidden = !list.hidden;
        button.setAttribute('aria-expanded', String(!list.hidden));
      };
    });
    var batch = rt.target.querySelector('[data-e4-batch]');
    if (!batch || state.papers.removing) return;
    var selection = state.papers.selection;
    batch.onclick = function () {
      state.papers.selection = selection ? null : new Set();
      renderPapers();
      rt.target.querySelector('[data-e4-batch]').focus();
    };
    if (!selection) return;
    var all = pane.querySelector('[data-e4-pick-all]');
    var remove = pane.querySelector('[data-e4-batch-delete]');
    var boxes = pane.querySelectorAll('[data-e4-pick]');
    function update() {
      all.checked = selection.size === boxes.length;
      all.indeterminate = selection.size > 0 && !all.checked;
      remove.disabled = !selection.size;
      pane.querySelector('[data-e4-picked]').textContent = '已选 ' + selection.size + ' 份';
    }
    boxes.forEach(function (box) {
      box.onchange = function () {
        if (box.checked) selection.add(box.dataset.e4Pick);
        else selection.delete(box.dataset.e4Pick);
        update();
      };
    });
    all.onchange = function () {
      selection.clear();
      boxes.forEach(function (box) {
        box.checked = all.checked;
        if (box.checked) selection.add(box.dataset.e4Pick);
      });
      update();
    };
    remove.onclick = function () { removeMockPapers(Array.from(selection)); };
    update();
  }
  function renderPapers() {
    if (!rt.target) return;
    var templates = state.papers.templates || [];
    var mine = state.papers.library || [];
    var ai = state.papers.ai || {};
    var tab = state.papers.tab || 'featured';
    var gapsHtml = '';
    if (state.papers.gaps && state.papers.gaps.length) {
      gapsHtml = '<section class="e4-panel e4-gaps" role="alert"><div class="e4-panel-head"><h2>标准卷暂时无法生成</h2>' + chip('服务端真实缺口', 'warn') + '</div><ul class="e4-gap-list">' + state.papers.gaps.map(function (gap) { return '<li><b>第 ' + escapeHtml(gap.position) + ' 题</b> · ' + escapeHtml(gap.subject || '') + ' · ' + escapeHtml(typeLabel(gap.type)) + ' · ' + escapeHtml(gap.points) + ' 分 · 可选 ' + escapeHtml(gap.eligible == null ? 0 : gap.eligible) + ' 道</li>'; }).join('') + '</ul><p class="e4-footnote">题目池暂未满足标准蓝图；不会用旧卷或未审核题目补位。</p></section>';
    }
    var featured = templates.length ? templates.map(featuredCard).join('') : emptyState('auto_awesome', '暂无精选模拟卷', '可先使用上方标准随机组卷，或创建 AI 实时原创卷。', '');
    var selection = state.papers.selection;
    var batchButton = tab === 'mine' && mine.length
      ? `<button type="button" class="e4-batch-toggle" data-e4-batch ${state.papers.removing ? 'disabled' : ''}>${selection ? '取消' : '批量操作'}</button>` : '';
    var toolbar = selection ? `<div class="e4-batch-bar">
      <label><input type="checkbox" data-e4-pick-all>全选</label>
      <span aria-live="polite" data-e4-picked></span>
      <button type="button" data-e4-batch-delete>删除所选</button>
    </div>` : '';
    var mineHtml = state.papers.removing ? '<p class="e4-meta" role="status">正在删除试卷…</p>' :
      mine.length ? toolbar + '<div class="e4-featured-list">' + mine.map(myPaperCard).join('') + '</div>' :
      emptyState('edit_note', '还没有试卷', '生成试卷或从精选卷开始考试后，记录会出现在这里。', '');
    var tabs = [['featured', '精选模拟卷'], ['mine', '我的试卷'], ['jobs', '生成任务']];
    rt.target.innerHTML = '<div class="e4-root">' + pageHead({
      eyebrow: 'MOCK EXAM · 408',
      title: '模拟考试',
      sub: '47 题 · 150 分 · 180 分钟',
      actions: linkButton(ROUTES.analysis, '学情分析') +
        '<a class="e4-drill-hub-back" href="' + ROUTES.home + '"><span aria-hidden="true">←</span> 备考中心</a>'
    }) +
      '<div class="e4-exam-actions">' +
      generationAction('shuffle', '标准随机组卷', '从已审核题库抽题', 'data-e4-create', state.papers.creating) +
      generationAction('auto_awesome', 'AI 原创命题', '实时命题并逐题审核', 'data-e4-ai-create', ai.creating || firstActiveAiRequest()) +
      '</div>' +
      (state.papers.error ? '<div class="e4-banner e4-banner-error" role="alert"><div><strong>组卷失败</strong><p>' + escapeHtml(state.papers.error) + '</p></div></div>' : '') + gapsHtml +
      '<div class="e4-tabs-line"><div class="e4-papers-tabs" role="tablist" aria-label="模拟考试">' + tabs.map(function (item) { return '<button type="button" role="tab" aria-selected="' + (tab === item[0]) + '" class="e4-papers-tab' + (tab === item[0] ? ' is-active' : '') + '" data-e4-papers-tab="' + item[0] + '">' + item[1] + '</button>'; }).join('') + '</div>' + batchButton + '</div>' +
      '<div class="e4-papers-pane" data-e4-papers-pane="featured"' + (tab === 'featured' ? '' : ' hidden') + '><div class="e4-featured-list">' + featured + '</div><p class="e4-footnote">五套精选卷来自已通过真实 API 生成与审核的资产；开考时复制为当前账号的独立快照，不共享作答和成绩。</p></div>' +
      '<div class="e4-papers-pane" data-e4-papers-pane="mine"' + (tab === 'mine' ? '' : ' hidden') + '>' + mineHtml + '</div>' +
      '<div class="e4-papers-pane" data-e4-papers-pane="jobs"' + (tab === 'jobs' ? '' : ' hidden') + '>' + aiSectionHtml() + '</div>' +
      '</div>';
    var create = rt.target.querySelector('[data-e4-create]'); if (create) create.onclick = function () { openGenerationDialog('standard'); };
    rt.target.querySelectorAll('[data-e4-paper-retry], [data-e4-paper-delete]').forEach(function (button) {
      button.onclick = function () {
        if (button.dataset.e4PaperRetry) retryMockPaper(button);
        else removeMockPapers([button.dataset.e4PaperDelete]);
      };
    });
    bindPaperLibrary();
    rt.target.querySelectorAll('[data-e4-papers-tab]').forEach(function (button) { button.onclick = function () { state.papers.selection = null; state.papers.tab = button.dataset.e4PapersTab; renderPapers(); }; });
    rt.target.querySelectorAll('[data-e4-start-template]').forEach(function (button) { button.onclick = function () { startFeaturedTemplate(button, button.dataset.e4StartTemplate); }; });
    bindAiEvents();
  }
  function startFeaturedTemplate(button, templateId) {
    if (!button || button.disabled) return;
    button.disabled = true; var old = button.textContent; button.textContent = '正在创建考试…';
    rawJson('/api/learning/space/catalog/exams/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ templateId: templateId }) }).then(function (result) {
      var data = result.data || {};
      if (!result.ok || !data.ok || !data.paper) throw new Error((data && data.error) || ('创建失败（HTTP ' + result.status + '）'));
      return rawJson('/api/learning/space/catalog/exams/' + encodeURIComponent(data.paper.id) + '/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function (started) {
        var startedData = started.data || {};
        if (!started.ok || !startedData.ok || !startedData.paper) throw new Error((startedData && startedData.error) || ('开始考试失败（HTTP ' + started.status + '）'));
        location.hash = 'space/exam408/paper/' + encodeURIComponent(startedData.paper.id);
      });
    }).catch(function (error) { button.disabled = false; button.textContent = old; state.papers.error = error.message || '开始考试失败'; renderPapers(); });
  }
  function generationAction(icon, title, note, attribute, busy) {
    return `<section class="e4-exam-action">
      <span class="e4-exam-action-icon material-symbols-outlined" aria-hidden="true">${icon}</span>
      <div><h2>${title}</h2><p>${note}</p></div>
      <button type="button" class="e4-btn e4-btn-primary" ${attribute} ${busy ? 'disabled' : ''}>生成试卷</button>
    </section>`;
  }

  function openGenerationDialog(mode) {
    var ai = mode === 'ai';
    var next = ai ? (aiState().nextName || 'AI 原创卷' + (aiState().requests.length + 1)) :
      (state.papers.nextStandardName || '随机组卷1');
    var dialog = document.createElement('dialog');
    dialog.className = 'e4-generation-dialog';
    dialog.setAttribute('aria-labelledby', 'e4-gen-title');
    dialog.innerHTML = `<form>
      <h2 id="e4-gen-title">${ai ? 'AI 原创命题' : '标准随机组卷'}</h2>
      <label class="e4-gen-name">试卷名称<input name="paperName" type="text" maxlength="80" value="${escapeHtml(next)}" autofocus></label>
      <fieldset>
        <legend>侧重科目</legend>
        <div class="e4-gen-options">${SUBJECTS.map(function (subject) {
          return `<label><input type="checkbox" name="focus" value="${subject.name}" checked> ${subject.name}</label>`;
        }).join('')}</div>
        <p class="e4-meta">全选为综合试卷。选择部分科目会增加这些科目的选择题占比。</p>
      </fieldset>
      ${ai ? '<p class="e4-meta">提交后会调用命题模型，并在后台审核题目。</p>' : ''}
      <div class="e4-gen-footer">
        <button type="button" class="e4-btn" data-e4-gen-cancel>取消</button>
        <button type="submit" class="e4-btn e4-btn-primary">确认生成</button>
      </div>
    </form>`;
    rt.target.querySelector('.e4-root').appendChild(dialog);
    var form = dialog.querySelector('form');
    var subjects = Array.from(form.querySelectorAll('[name="focus"]'));
    var submit = form.querySelector('[type="submit"]');
    form.onchange = function () { submit.disabled = !subjects.some(function (option) { return option.checked; }); };
    dialog.querySelector('[data-e4-gen-cancel]').onclick = function () { dialog.close(); };
    dialog.addEventListener('close', function () { dialog.remove(); }, { once: true });
    form.onsubmit = function (event) {
      event.preventDefault();
      var focus = subjects.filter(function (option) { return option.checked; }).map(function (option) { return option.value; });
      if (!focus.length) return;
      var name = form.elements.paperName.value.trim();
      var options = { name: name === next ? '' : name, focusSubjects: focus };
      var key = mode + JSON.stringify(options);
      var operations = state.papers.operations || (state.papers.operations = new Map());
      if (!operations.has(key)) operations.set(key, 'e4-' + crypto.randomUUID());
      options.operationId = operations.get(key);
      dialog.close();
      state.papers.tab = 'jobs';
      state.papers.error = '';
      state.papers.gaps = null;
      var created = ai ? createAiExam(options) : createStandardExam(options, name || next);
      created.then(function (accepted) { if (accepted) operations.delete(key); });
    };
    dialog.showModal();
  }

  async function removeMockPapers(ids) {
    if (!ids.length || state.papers.removing) return;
    var message = '从「我的试卷」删除选中的 ' + ids.length + ' 份试卷？对应的作答记录将从列表移除，进行中的考试将结束。';
    if (!root.confirm(message)) return;
    var token = rt.seq;
    state.papers.removing = true;
    var failures = [];
    try {
      renderPapers();
      // Each request updates a whole attempt group in its own database transaction.
      for (var id of ids) {
        try {
          var result = await rawJson(MOCK_EXAMS + '/' + encodeURIComponent(id), { method: 'DELETE' });
          if (!result.ok || !result.data || !result.data.ok) failures.push(id);
        } catch (error) {
          failures.push(id);
        }
      }
    } finally {
      state.papers.removing = false;
    }
    if (!guard(token) && !rt.target?.querySelector('[data-e4-papers-pane="mine"]')) return;
    if (failures.length) toast('有 ' + failures.length + ' 份试卷删除失败，请重试');
    openPapersRoute();
  }

  function retryMockPaper(button) {
    button.disabled = true;
    var token = rt.seq;
    postJson(MOCK_EXAMS + '/' + encodeURIComponent(button.dataset.e4PaperRetry) + '/retry', {}).then(function (value) {
      if (guard(token)) location.hash = 'space/exam408/paper/' + encodeURIComponent(value.paper.id);
    }).catch(function (error) {
      if (!guard(token)) return;
      button.disabled = false;
      toast(error.message || '操作失败');
    });
  }
  function createStandardExam(options, title) {
    if (state.papers.creating) return Promise.resolve(false);
    var token = rt.seq;
    state.papers.creating = true;
    state.papers.pendingStandard = { title: title, status: 'running', focusSubjects: options.focusSubjects };
    renderPapers();
    return postJson(MOCK_EXAMS, options).then(function (value) {
      state.papers.creating = false;
      state.papers.pendingStandard = null;
      if (!guard(token)) return true;
      var task = value.task;
      if (task && task.gaps) state.papers.gaps = task.gaps;
      return apiGet(MOCK_EXAMS + '?library=1').then(function (listing) {
        if (guard(token)) {
          loadMockLibrary(listing);
          renderPapers();
        }
        return true;
      });
    }).catch(function (error) {
      state.papers.creating = false;
      state.papers.pendingStandard = null;
      if (guard(token)) {
        state.papers.error = error.message || '组卷请求失败';
        renderPapers();
      }
      return false;
    });
  }
  /* ------------------------------------------------ 4b. 实时 AI 原创卷（R5） */
  var AI_STATUS = {
    queued: { label: '排队中', tone: 'muted' },
    running: { label: '生成中', tone: 'info' },
    cancelling: { label: '取消中', tone: 'warn' },
    succeeded: { label: '已生成', tone: 'ok' },
    failed: { label: '生成失败', tone: 'red' },
    cancelled: { label: '已取消', tone: 'muted' }
  };
  function aiStatusMeta(status) {
    return AI_STATUS[status] || { label: status ? String(status) : '未知状态', tone: 'muted' };
  }
  function isAiActive(request) {
    return !!request && ['queued', 'running', 'cancelling'].indexOf(request.status) >= 0;
  }
  function aiState() { return state.papers.ai; }
  function aiRetries(request) {
    var progress = (request && request.progress) || {};
    return Math.max(0, number(progress.evaluations) - number(progress.audited));
  }
  function aiSlotCounts(request) {
    var counts = { pending: 0, approved: 0, retryPending: 0, exhausted: 0 };
    ((request && request.slots) || []).forEach(function (slot) {
      if (slot.status === 'approved') counts.approved += 1;
      else if (slot.status === 'rejected-retry-pending') counts.retryPending += 1;
      else if (slot.status === 'exhausted') counts.exhausted += 1;
      else counts.pending += 1;
    });
    return counts;
  }
  function findAiRequest(requestId) {
    var list = aiState().requests || [];
    for (var i = 0; i < list.length; i += 1) if (list[i].requestId === requestId) return list[i];
    return null;
  }
  function upsertAiRequest(request) {
    if (!request || !request.requestId) return;
    var list = aiState().requests || [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].requestId === request.requestId) { list[i] = request; return; }
    }
    list.unshift(request);
  }
  function firstActiveAiRequest() {
    var list = aiState().requests || [];
    for (var i = 0; i < list.length; i += 1) if (isAiActive(list[i])) return list[i];
    return null;
  }
  function aiSelected() {
    var ai = aiState();
    if (ai.detail && ai.detail.requestId === ai.selectedId) return ai.detail;
    return findAiRequest(ai.selectedId);
  }
  function aiRequestError(error) {
    var code = error && error.code;
    if (code === 'AI_EXAM_REQUEST_NOT_FOUND') return '请求不存在或已过期：服务端没有当前账号名下的这条记录。';
    if (code === 'AUTH_REQUIRED' || code === 'LOGIN_REQUIRED'
      || /AUTH_REQUIRED|LOGIN_REQUIRED|登录状态/.test(String((error && error.message) || ''))) {
      return '登录状态已失效，请刷新页面重新登录。';
    }
    if (code === 'AI_EXAM_INVALID_OPERATION_ID') return '本次操作编号无效，请重新创建。';
    if (code === 'INVALID_REQUEST') return '请求参数不合法：服务端拒绝了本次请求。';
    if (code === 'AI_EXAM_JOB_UNAVAILABLE' || code === 'PLATFORM_DISABLED') return '服务端任务队列未启用，暂时无法创建实时命题任务。';
    return friendlyError((error && error.message) || '请求失败');
  }
  function aiPaperLink(request) {
    if (!request || !request.paperId) return null;
    if (!(state.papers.library || []).some(function (group) {
      return group.id === request.paperId || (group.current && group.current.id === request.paperId) ||
        group.attempts.some(function (attempt) { return attempt.id === request.paperId; });
    })) return null;
    var paper = null, exams = state.papers.exams || [];
    for (var i = 0; i < exams.length; i += 1) if (exams[i].id === request.paperId) { paper = exams[i]; break; }
    var base = '#space/exam408/paper/' + encodeURIComponent(request.paperId);
    if (paper && paper.status === 'submitted') {
      return { href: '#space/exam408/report/' + encodeURIComponent(request.paperId), label: '查看考试报告', note: '该试卷已交卷，报告为真实判分结果。' };
    }
    if (paper && paper.status === 'running') return { href: base, label: '继续考试', note: '该试卷已开考，服务器仍在计时。' };
    if (paper && paper.status !== 'ready') {
      return { href: base, label: '打开试卷', note: '试卷当前状态：' + paperStatusLabel(paper.status) };
    }
    return { href: base, label: '进入考试', note: paper ? '个人实时原创卷已就绪。' : '试卷由本请求实时生成。' };
  }
  function aiListRow(request) {
    var ai = aiState(), meta = aiStatusMeta(request.status), progress = request.progress || {};
    var slots = aiSlotCounts(request), retries = aiRetries(request);
    var selected = request.requestId === ai.selectedId;
    var stage = request.stageLabel || request.stage || '';
    var failure = '';
    if (request.status === 'failed' && request.error) {
      failure = '<span class="e4-ai-row-error">失败原因：' + escapeHtml(String(request.error.reason || request.error.code || '服务端未返回原因')) + '</span>';
    }
    var actions = '';
    if (isAiActive(request)) {
      var canceling = ai.canceling === request.requestId || request.status === 'cancelling';
      actions = '<button type="button" class="e4-btn e4-btn-small" data-e4-ai-cancel="' + escapeHtml(request.requestId) + '"' + (ai.canceling === request.requestId ? ' disabled' : '') + '>' + (canceling ? '正在取消…' : '取消请求') + '</button>';
    } else if (request.status === 'succeeded') {
      var link = aiPaperLink(request);
      if (link) actions = '<a class="e4-btn e4-btn-small e4-btn-primary" href="' + link.href + '">' + escapeHtml(link.label) + '</a>';
    }
    return '<li class="e4-ai-row' + (selected ? ' is-selected' : '') + '">' +
      examIllustration(true) +
      '<button type="button" class="e4-ai-row-main" data-e4-ai-select="' + escapeHtml(request.requestId) + '" aria-pressed="' + (selected ? 'true' : 'false') + '">' +
        '<span class="e4-ai-row-top"><strong>' + escapeHtml(request.title || 'AI 原创卷') + '</strong>' + chip(meta.label, meta.tone) +
          (stage ? '<span class="e4-ai-row-stage">' + escapeHtml(stage) + '</span>' : '') +
          '<span class="e4-meta">完成 ' + number(progress.approved) + ' / ' + number(progress.total) + '</span>' +
          '<span class="e4-meta">重试 ' + retries + ' 次</span>' +
          (slots.retryPending ? '<span class="e4-meta">待重试槽位 ' + slots.retryPending + '</span>' : '') +
          (slots.exhausted ? '<span class="e4-chip e4-chip-red">重试耗尽 ' + slots.exhausted + ' 槽位</span>' : '') +
        '</span>' +
        generationProgress(request) +
        '<span class="e4-ai-row-meta"><span class="e4-meta">创建 ' + escapeHtml(fmtDateTime(request.createdAt)) + ' · 更新 ' + escapeHtml(fmtDateTime(request.updatedAt)) + '</span>' + failure + '</span>' +
      '</button>' +
      (actions ? '<div class="e4-ai-row-actions">' + actions + '</div>' : '') +
    '</li>';
  }
  function generationProgress(request) {
    var progress = request.progress;
    var percent = progress ? Math.max(0, Math.min(100, number(progress.percent))) : null;
    var eta = request.estimatedRemainingSeconds;
    var timing = request.status === 'succeeded' ? '已完成' : '';
    if (isAiActive(request)) {
      timing = eta == null ? (request.status === 'queued' ? '排队中，等待开始' : '预计剩余时间计算中') :
        '预计剩余 ' + (eta < 60 ? '不到 1 分钟' : Math.ceil(eta / 60) + ' 分钟');
    }
    var label = percent == null ? '正在组卷' : '生成进度 ' + percent + '%';
    return `<span class="e4-task-progress">
      <progress max="100" ${percent == null ? '' : 'value="' + percent + '"'} aria-label="${label}"></progress>
      <span>${percent == null ? '' : percent + '%'}</span>
    </span><span class="e4-meta">${escapeHtml(focusText(request.focusSubjects))}${timing ? ' · ' + timing : ''}</span>`;
  }
  function standardTaskRow(request) {
    var status = aiStatusMeta(request.status);
    var link = request.paperId ? aiPaperLink(request) : null;
    return `<li class="e4-ai-row">${examIllustration(true)}<div class="e4-ai-row-main e4-standard-task">
      <span class="e4-ai-row-top"><strong>${escapeHtml(request.title)}</strong>${chip(status.label, status.tone)}</span>
      ${generationProgress(request)}
      ${request.error ? '<span class="e4-ai-row-error">' + escapeHtml(request.error.reason) + '</span>' : ''}
      ${request.createdAt ? '<span class="e4-meta">' + escapeHtml(fmtDateTime(request.createdAt)) + '</span>' : ''}
    </div>${link ? linkButton(link.href, link.label) : ''}</li>`;
  }
  function aiListHtml() {
    var tasks = (state.papers.standardTasks || []).concat(aiState().requests || []);
    tasks.sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); });
    if (state.papers.pendingStandard) tasks.unshift(state.papers.pendingStandard);
    if (!tasks.length) return '<p class="e4-meta e4-ai-empty">还没有生成任务。</p>';
    return '<ul class="e4-ai-list">' + tasks.map(function (task) {
      return task.mode === 'standard' || task === state.papers.pendingStandard ? standardTaskRow(task) : aiListRow(task);
    }).join('') + '</ul>';
  }
  function aiMetric(label, value, note) {
    return '<div class="e4-ai-metric"><span class="e4-meta">' + escapeHtml(label) + '</span><strong>' + escapeHtml(value) + '</strong>' + (note ? '<small class="e4-meta">' + escapeHtml(note) + '</small>' : '') + '</div>';
  }
  function aiDetailHtml() {
    var ai = aiState();
    if (!ai.selectedId) return '<p class="e4-ai-hint e4-meta">选择上方任一请求，查看服务端返回的真实阶段、完成数量、重试次数与失败原因。</p>';
    if (ai.detailError) {
      return '<div class="e4-banner e4-banner-error" role="alert"><div><strong>请求详情读取失败</strong><p>' + escapeHtml(ai.detailError) + '</p></div></div>' +
        '<button type="button" class="e4-btn e4-btn-small" data-e4-ai-detail-retry="' + escapeHtml(ai.selectedId) + '">重新读取</button>';
    }
    var request = aiSelected();
    if (!request) return '<p class="e4-ai-hint e4-meta">正在读取服务端真实进度…</p>';
    var status = aiStatusMeta(request.status);
    var progress = request.progress || {}, blueprint = request.blueprint || {}, usage = request.usage || {};
    var slots = aiSlotCounts(request), retries = aiRetries(request);
    var total = number(progress.total) || number(blueprint.questionCount);
    var stage = request.stageLabel || request.stage || '等待服务端阶段';
    var tone = request.status === 'succeeded' ? 'e4-bar-green' : request.status === 'failed' ? 'e4-bar-warn' : '';
    var errorHtml = '';
    if (request.error) {
      errorHtml = '<div class="e4-ai-error" role="alert"><strong>失败原因</strong><p>' + escapeHtml(String(request.error.reason || request.error.code || '服务端未返回原因')) + '</p>' +
        '<p class="e4-meta">错误码 ' + escapeHtml(String(request.error.code || '—')) +
        (Array.isArray(request.error.positions) && request.error.positions.length ? ' · 涉及槽位 ' + escapeHtml(request.error.positions.join(',')) : '') +
        (request.error.at ? ' · ' + escapeHtml(fmtDateTime(request.error.at)) : '') + '</p></div>';
    }
    var action = '';
    if (request.status === 'succeeded') {
      var link = aiPaperLink(request);
      if (link) action = '<div class="e4-ai-detail-actions"><a class="e4-btn e4-btn-primary" href="' + link.href + '">' + escapeHtml(link.label) + '</a><span class="e4-meta">' + escapeHtml(link.note) + '</span></div>';
      else action = '<p class="e4-meta">请求已完成，但响应未提供 paperId，暂不能进入考试。</p>';
    } else if (isAiActive(request)) {
      var canceling = ai.canceling === request.requestId || request.status === 'cancelling';
      action = '<div class="e4-ai-detail-actions"><button type="button" class="e4-btn" data-e4-ai-cancel="' + escapeHtml(request.requestId) + '"' + (ai.canceling === request.requestId ? ' disabled' : '') + '>' + (canceling ? '正在取消…' : '取消本次实时命题') + '</button>' +
        '<span class="e4-meta">每 2 秒自动刷新真实进度；离开页面后停止刷新，后台任务继续运行。</span></div>';
    } else if (request.status === 'failed') {
      action = '<p class="e4-meta">失败任务不发布任何部分试卷；如需继续，请重新创建新的实时命题请求。</p>';
    } else if (request.status === 'cancelled') {
      action = '<p class="e4-meta">任务已取消，未发布任何试卷；已产生的模型调用仍计入后台账本。</p>';
    }
    var usageText = '模型调用 ' + number(usage.modelCalls) + ' 次（完成 ' + number(usage.completedCalls) + ' / 失败 ' + number(usage.failedCalls) + ' 次）';
    if (usage.promptTokens != null || usage.completionTokens != null) usageText += ' · token ' + number(usage.promptTokens) + ' + ' + number(usage.completionTokens);
    var blueprintText = blueprint.questionCount
      ? 'v' + String(blueprint.version || '?') + ' · ' + number(blueprint.questionCount) + ' 题 / ' + number(blueprint.totalScore) + ' 分 / ' + number(blueprint.durationMinutes) + ' 分钟'
      : '—';
    return '<div class="e4-ai-detail-inner">' +
      '<div class="e4-ai-detail-head"><div><h3>实时命题详情</h3>' +
        '<p class="e4-meta">请求 ' + escapeHtml(String(request.requestId || '—')) + '</p>' +
        '<p class="e4-meta">operationId ' + escapeHtml(String(request.operationId || '—')) + ' · 任务 ' + escapeHtml(String(request.jobId || '—')) + '</p></div>' +
        '<div>' + chip(status.label, status.tone) + '</div></div>' +
      '<p class="e4-ai-stage-line"><span class="e4-ai-stage-label">当前阶段</span><strong>' + escapeHtml(stage) + '</strong>' +
        '<span class="e4-meta">' + (isAiActive(request) ? '自动刷新中' : '已结束') + '</span></p>' +
      progressBar(number(progress.percent), tone) +
      '<p class="e4-meta">已完成 ' + number(progress.approved) + ' / ' + total + (total ? '（' + number(progress.percent) + '%）' : '') +
        ' · 审核评估 ' + number(progress.evaluations) + ' 次 · 已完成重试 ' + retries + ' 次' +
        (slots.retryPending ? ' · 待重试槽位 ' + slots.retryPending : '') + (slots.exhausted ? ' · 重试耗尽槽位 ' + slots.exhausted : '') + '</p>' +
      '<div class="e4-ai-detail-metrics">' +
        aiMetric('蓝图', blueprintText, blueprint.generationMode === 'realtime-ai-original' ? '实时原创模式' : '服务端未标注生成模式') +
        aiMetric('模型账本', usageText, '金额状态 ' + (usage.amountStatus === 'unknown' ? '未知（不虚构金额）' : String(usage.amountStatus || '未提供'))) +
        aiMetric('时间', fmtDateTime(request.createdAt) + ' 创建', (request.finishedAt ? '完成于 ' + fmtDateTime(request.finishedAt) : '更新于 ' + fmtDateTime(request.updatedAt))) +
      '</div>' + errorHtml + action + '</div>';
  }
  function aiSectionHtml() {
    var ai = aiState();
    var message = ai.createError || ai.actionError;
    return `<section class="e4-panel e4-ai-section" data-e4-ai-section aria-labelledby="e4-ai-title">
      <div class="e4-panel-head"><h2 id="e4-ai-title">生成任务</h2></div>
      ${message ? '<p class="e4-ai-row-error" role="alert">' + escapeHtml(message) + '</p>' : ''}
      ${ai.creating ? '<p class="e4-meta" role="status">正在提交 AI 命题任务…</p>' : ''}
      ${ai.unavailable ? '<p class="e4-meta" role="status">' + escapeHtml(ai.error) + '</p>' : ''}
      <div data-e4-ai-list>${aiListHtml()}</div>
      <div class="e4-ai-detail" data-e4-ai-detail ${ai.selectedId ? '' : 'hidden'}>${ai.selectedId ? aiDetailHtml() : ''}</div>
    </section>`;
  }
  function renderAiPanels() {
    if (!rt.target) return;
    var ai = aiState();
    var list = rt.target.querySelector('[data-e4-ai-list]');
    if (list) list.innerHTML = aiListHtml();
    var detail = rt.target.querySelector('[data-e4-ai-detail]');
    if (detail) {
      detail.hidden = !ai.selectedId;
      detail.innerHTML = ai.selectedId ? aiDetailHtml() : '';
    }
    var create = rt.target.querySelector('[data-e4-ai-create]');
    if (create) create.disabled = !!(ai.creating || firstActiveAiRequest());
    bindAiEvents();
  }
  function bindAiEvents() {
    if (!rt.target) return;
    var create = rt.target.querySelector('[data-e4-ai-create]');
    if (create) create.onclick = function () { openGenerationDialog('ai'); };
    rt.target.querySelectorAll('[data-e4-ai-select]').forEach(function (button) {
      button.onclick = function () { selectAiRequest(button.getAttribute('data-e4-ai-select')); };
    });
    rt.target.querySelectorAll('[data-e4-ai-cancel]').forEach(function (button) {
      button.onclick = function () { cancelAiExam(button.getAttribute('data-e4-ai-cancel')); };
    });
    rt.target.querySelectorAll('[data-e4-ai-detail-retry]').forEach(function (button) {
      button.onclick = function () { loadAiDetail(button.getAttribute('data-e4-ai-detail-retry')); };
    });
  }
  function createAiExam(options) {
    var ai = aiState(), token = rt.seq;
    if (ai.creating || firstActiveAiRequest()) return Promise.resolve(false);
    ai.creating = true;
    ai.createError = '';
    ai.actionError = '';
    renderPapers();
    return postJson(MOCK_EXAMS + '/ai/requests', options).then(function (value) {
      ai.creating = false;
      if (!guard(token)) return true;
      var request = value && value.request;
      if (!request || !request.requestId) throw new Error('服务端未返回任务记录');
      ai.nextName = value.nextAiName || '';
      ai.selectedId = request.requestId;
      ai.detail = request;
      upsertAiRequest(request);
      renderPapers();
      if (isAiActive(request)) startAiPolling();
      else finishAiTerminal(request);
      return true;
    }).catch(function (error) {
      ai.creating = false;
      if (guard(token)) {
        ai.createError = aiRequestError(error);
        renderPapers();
      }
      return false;
    });
  }
  function applyAiDetail(request) {
    var ai = aiState();
    ai.detail = request;
    ai.unavailable = false;
    ai.detailError = '';
    upsertAiRequest(request);
    renderAiPanels();
  }
  function stopAiPolling() {
    var ai = aiState();
    if (ai.pollTimer) { clearTimeout(ai.pollTimer); ai.pollTimer = null; }
    ai.pollGen = number(ai.pollGen) + 1;
  }
  function startAiPolling() {
    var ai = aiState();
    if (!rt.mounted || !firstActiveAiRequest() || ai.pollTimer) return;
    var gen = ai.pollGen;
    ai.pollTimer = setTimeout(function () {
      ai.pollTimer = null;
      pollAiTick(gen);
    }, 2000);
  }
  function pollAiTick(gen) {
    var ai = aiState();
    if (!rt.mounted || gen !== ai.pollGen) return;
    var active = firstActiveAiRequest();
    if (!active) return;
    var requestId = active.requestId;
    apiGet(MOCK_EXAMS + '/ai/requests/' + encodeURIComponent(requestId)).then(function (value) {
      if (!rt.mounted || gen !== ai.pollGen) return;
      var request = value.request;
      if (ai.selectedId === requestId) applyAiDetail(request);
      else {
        upsertAiRequest(request);
        renderAiPanels();
      }
      if (!isAiActive(request)) finishAiTerminal(request);
      startAiPolling();
    }).catch(function (error) {
      if (!rt.mounted || gen !== ai.pollGen) return;
      if (error && error.code === 'AI_EXAM_REQUEST_NOT_FOUND') {
        ai.detail = null;
        ai.detailError = aiRequestError(error);
        renderAiPanels();
        stopAiPolling();
        return;
      }
      ai.detailError = aiRequestError(error) + '；将自动重试。';
      renderAiPanels();
      startAiPolling();
    });
  }
  function finishAiTerminal(request) {
    if (!rt.mounted) return;
    if (request.status === 'succeeded') {
      toast('实时 AI 原创卷已生成');
      var token = rt.seq;
      apiGet(MOCK_EXAMS + '?library=1').then(function (value) {
        if (!guard(token)) return;
        loadMockLibrary(value);
        renderPapers();
      }).catch(function () { renderAiPanels(); });
      return;
    }
    if (request.status === 'failed') toast('实时命题失败：' + String((request.error && request.error.reason) || '服务端未返回原因'));
    else if (request.status === 'cancelled') toast('已取消实时命题任务');
    // A terminal request must refresh the page-level metrics/button note, not only the panels.
    renderPapers();
  }
  function loadAiDetail(requestId) {
    if (!requestId) return;
    var ai = aiState();
    ai.selectedId = requestId;
    stopAiPolling();
    var gen = ai.pollGen;
    apiGet('/api/learning/space/catalog/exams/ai/requests/' + encodeURIComponent(requestId)).then(function (value) {
      if (!rt.mounted || gen !== ai.pollGen || ai.selectedId !== requestId) return;
      var request = value.request;
      applyAiDetail(request);
      if (isAiActive(request)) startAiPolling();
      else if (request.status === 'succeeded' && !aiPaperLink(request) &&
          ((state.papers.exams || []).every(function (paper) { return paper.id !== request.paperId; }))) {
        finishAiTerminal(request);
      }
      startAiPolling();
    }).catch(function (error) {
      if (!rt.mounted || gen !== ai.pollGen || ai.selectedId !== requestId) return;
      ai.detail = null;
      ai.detailError = aiRequestError(error);
      renderAiPanels();
      if (!(error && error.code === 'AI_EXAM_REQUEST_NOT_FOUND')) startAiPolling();
    });
  }
  function selectAiRequest(requestId) {
    if (!requestId) return;
    var ai = aiState();
    ai.selectedId = requestId;
    ai.detail = findAiRequest(requestId);
    ai.detailError = '';
    ai.canceling = '';
    ai.actionError = '';
    stopAiPolling();
    renderAiPanels();
    loadAiDetail(requestId);
  }
  function cancelAiExam(requestId) {
    if (!requestId) return;
    var ai = aiState();
    if (ai.canceling) return;
    ai.canceling = requestId;
    ai.actionError = '';
    renderAiPanels();
    postJson('/api/learning/space/catalog/exams/ai/requests/' + encodeURIComponent(requestId) + '/cancel', {})
      .then(function (value) {
        if (!rt.mounted) return;
        ai.canceling = '';
        var request = (value && value.request) || null;
        if (!request) {
          ai.actionError = '服务端未返回取消结果，请稍后重试。';
          renderAiPanels();
          return;
        }
        applyAiDetail(request);
        if (isAiActive(request)) startAiPolling();
        else if (request.status === 'cancelled') {
          toast('已取消实时命题任务');
          renderPapers();
        }
      }).catch(function (error) {
        if (!rt.mounted) return;
        ai.canceling = '';
        ai.actionError = '取消失败：' + aiRequestError(error);
        renderAiPanels();
      });
  }
  function openPaperRoute(paperId, year) {
    rt.currentRetry = function () { openPaperRoute(paperId, year); };
    var token = ++rt.seq;
    setLoading('正在读取试卷…');
    apiGet('/api/learning/space/catalog/exams/' + encodeURIComponent(paperId)).then(function (value) {
      if (!guard(token)) return;
      var paper = value.paper;
      if (!paper || !paper.questions) throw new Error('试卷数据不完整');
      if (year && (paper.mode !== 'past_exam' || String(paper.exam_year) !== year)) throw new Error('试卷与年份不符');
      if (paper.status === 'submitted') { replaceHash(ctx.reportRoute(paper).slice(1)); openReportRoute(paper.id, year); return; }
      if (!year && paper.mode === 'past_exam') replaceHash(ctx.pastRoute(paper.exam_year, 'train', paper.id).slice(1));
      if (paper.status === 'running') { startExamView(paper); return; }
      if (paper.status !== 'ready') throw new Error('这次考试已结束');
      renderReady(paper);
    }).catch(function (error) { if (guard(token)) renderFailure(error.message); });
  }
  function examSectionData(questions) {
    var singles = [], shorts = [];
    questions.forEach(function (item) {
      if (item.body && item.body.type === 'single') singles.push(item);
      else if (item.body && isShortType(item.body.type)) shorts.push(item);
      else if (item.body && item.body.type) singles.push(item);
    });
    function build(key, title, numberTitle, list) {
      if (!list.length) return null;
      var points = list.reduce(function (sum, item) { return sum + number(item.points); }, 0);
      return {
        key: key, title: title, numberTitle: numberTitle, items: list,
        points: points, range: ctx.rangeLabel(list.map(function (item) { return { number: item.position }; }))
      };
    }
    return [
      build('single', '单项选择题', '一、单项选择题', singles),
      build('short', '综合应用题', '二、综合应用题', shorts)
    ].filter(Boolean);
  }
  function renderReady(paper) {
    var questions = paper.questions || [];
    var sections = examSectionData(questions);
    var composition = sections.map(function (section) {
      return section.title + ' ' + section.items.length + ' 题（第 ' + section.range + ' 题）· ' + section.points + ' 分';
    }).join('；');
    var injections = paper.reviewInjections || [];
    var injectionHtml = injections.length ? '<div class="e4-review-insert" role="note">' +
      '<b>回访专练 · 本卷已插入 ' + injections.length + ' 道同考点新题</b>' +
      '<span>来自你以往错过的知识点：' + injections.map(function (item) {
        return escapeHtml(item.nodeTitle || item.nodeId || '知识点');
      }).join('、') + '。答对后会推进对应错题的回访计划。</span></div>' : '';
    rt.target.innerHTML = '<div class="e4-root">' +
      pageHead({
        eyebrow: 'MOCK EXAM · READY',
        title: '全真模拟考试',
        back: { href: ROUTES.papers, label: '模拟考试列表' },
        sub: '考前确认：开考后服务器开始计时，中途刷新会以服务端剩余时间恢复，交卷前不展示答案。'
      }) +
      '<section class="e4-panel e4-ready">' +
        '<div class="e4-ready-main"><h2>' + escapeHtml(paper.title || '计算机学科专业基础 · 模拟卷') + '</h2>' +
          '<p class="e4-meta">' + escapeHtml(shortId(paper.id)) + ' · ' + questions.length + ' 题 · ' + number(paper.total_score) + ' 分 · ' + number(paper.duration_minutes) + ' 分钟' + (paper.blueprintVersion ? ' · 蓝图 v' + escapeHtml(paper.blueprintVersion) : '') + '</p>' +
          '<p class="e4-meta e4-paper-id">试卷 ID：' + escapeHtml(paper.id) + '</p>' +
          '<p class="e4-meta">' + escapeHtml(composition) + '</p>' +
          injectionHtml +
        '</div>' +
        '<div class="e4-ready-actions"><button type="button" class="e4-btn e4-btn-primary e4-btn-lg" data-e4-start>开始考试</button>' +
        '<a class="e4-btn" href="' + ROUTES.papers + '">返回列表</a></div>' +
      '</section>' +
      '<div class="e4-ready-grid">' +
        '<section class="e4-panel"><div class="e4-panel-head"><h2>考试须知</h2></div><ul class="e4-rules">' +
          '<li>开始后由服务端计时 ' + number(paper.duration_minutes) + ' 分钟；剩余时间以服务端为准，刷新不会重置。</li>' +
          '<li>用右侧答题卡跳转题目。支持标记题目，修改自动保存。</li>' +
          '<li>客观题交卷后程序判分；综合题记为待评，不虚构综合题得分。</li>' +
          '<li>考试期间不提供 AI 解题与题库答案旁路；答案在交卷后才随报告返回。</li></ul></section>' +
        '<aside class="e4-panel"><div class="e4-panel-head"><h2>卷面构成</h2></div>' +
          sections.map(function (section) {
            return '<div class="e4-compose-row"><span>' + escapeHtml(section.title) + '</span><b>' + section.items.length + ' 题</b><span class="e4-meta">第 ' + escapeHtml(section.range) + ' 题 · ' + section.points + ' 分</span></div>';
          }).join('') +
          '<p class="e4-footnote">若题目/分值与 v2 蓝图不一致，本页按真实快照展示，不冒充标准卷。</p>' +
        '</aside>' +
      '</div></div>';
    var start = rt.target.querySelector('[data-e4-start]');
    if (start) start.onclick = function () {
      start.disabled = true; start.textContent = '正在开考…';
      postJson('/api/learning/space/catalog/exams/' + encodeURIComponent(paper.id) + '/start', {}).then(function (value) {
        if (!rt.mounted) return;
        startExamView(value.paper);
      }).catch(function (error) {
        start.disabled = false; start.textContent = '开始考试';
        toast('开考失败：' + error.message);
      });
    };
  }

  /* --------------------------------------------------------- 4b. 沉浸式考试 */
  function buildExamSections() {
    var questions = (state.exam.paper && state.exam.paper.questions) || [];
    return examSectionData(questions);
  }
  function examQuestionById(position) {
    var questions = (state.exam.paper && state.exam.paper.questions) || [];
    for (var i = 0; i < questions.length; i += 1) if (number(questions[i].position) === number(position)) return questions[i];
    return null;
  }
  function firstUnansweredPosition() {
    var questions = (state.exam.paper && state.exam.paper.questions) || [];
    for (var i = 0; i < questions.length; i += 1) {
      var item = questions[i];
      if (!examAnswerFilled(item)) return number(item.position);
    }
    return questions.length ? number(questions[0].position) : 1;
  }
  function examAnswerFilled(item) {
    var answer = state.exam.answers[item.questionId];
    if (answer == null) return false;
    if (typeof answer === 'number') return true;
    if (Array.isArray(answer)) return answer.length > 0;
    if (typeof answer === 'object') return Object.keys(answer).some(function (key) { return String(answer[key] || '').trim() !== ''; });
    return String(answer).trim() !== '';
  }
  function answeredCount() {
    var questions = (state.exam.paper && state.exam.paper.questions) || [];
    return questions.filter(examAnswerFilled).length;
  }
  function markedCount() {
    return Object.keys(state.exam.marked).filter(function (key) { return state.exam.marked[key]; }).length;
  }
  function marksStorageKey() { return 'xingtu-exam408-marks:' + ((state.exam.paper && state.exam.paper.id) || ''); }
  function loadMarks() {
    try {
      var raw = localStorage.getItem(marksStorageKey());
      var value = raw ? JSON.parse(raw) : {};
      return value && typeof value === 'object' ? value : {};
    } catch (error) { return {}; }
  }
  function saveMarks() {
    try { localStorage.setItem(marksStorageKey(), JSON.stringify(state.exam.marked)); } catch (error) { }
  }
  function clearMarks(paperId) {
    try { localStorage.removeItem('xingtu-exam408-marks:' + paperId); } catch (error) { }
  }
  function startExamView(paper) {
    state.exam.paper = paper;
    state.exam.answers = Object.assign({}, paper.savedAnswers || {});
    state.exam.marked = loadMarks();
    state.exam.deadline = Date.now() + Math.max(0, number(paper.remainingSeconds)) * 1000;
    state.exam.expired = !!paper.expired || number(paper.remainingSeconds) === 0;
    state.exam.mode = 'paper';
    state.exam.currentPos = firstUnansweredPosition();
    state.exam.dirty = false; state.exam.saving = false; state.exam.pendingSave = false;
    state.exam.savePromise = null; state.exam.submitting = false;
    state.exam.savedAt = null; state.exam.saveError = '';
    enterSitting();
    renderSitting();
    startExamClock();
  }
  function renderSitting() {
    var paper = state.exam.paper;
    if (!paper) return;
    var questions = paper.questions || [];
    var sections = buildExamSections();
    var totalPoints = questions.reduce(function (sum, item) { return sum + number(item.points); }, 0);
    var paperHtml = sections.map(function (section) {
      return '<section class="e4-paper-section" aria-label="' + escapeHtml(section.title) + '">' +
        '<header class="e4-paper-section-head"><h2>' + escapeHtml(section.numberTitle) + '</h2>' +
        '<p>第 ' + escapeHtml(section.range) + ' 题，共 ' + section.items.length + ' 题，' + section.points + ' 分。</p></header>' +
        section.items.map(function (item) { return examQuestionHtml(item); }).join('') + '</section>';
    }).join('');
    var singlePositions = [], shortPositions = [];
    questions.forEach(function (item) {
      if (item.body && item.body.type === 'single') singlePositions.push(number(item.position));
      else shortPositions.push(number(item.position));
    });
    function sheetGroup(title, positions) {
      if (!positions.length) return '';
      return '<div class="e4-sheet-group"><h3>' + escapeHtml(title) + ' <small>' + ctx.rangeLabel(positions.map(function (value) { return { number: value }; })) + '</small></h3>' +
        '<div class="e4-sheet-grid">' + positions.map(function (position) {
          var item = examQuestionById(position);
          var classes = 'e4-sheet-num';
          if (item && examAnswerFilled(item)) classes += ' is-answered';
          if (position === state.exam.currentPos) classes += ' is-current';
          if (state.exam.marked[position]) classes += ' is-marked';
          return '<button type="button" class="' + classes + '" data-e4-goto="' + position + '" aria-label="第 ' + position + ' 题' +
            (item && examAnswerFilled(item) ? '，已作答' : '，未作答') + (state.exam.marked[position] ? '，已标记' : '') + '">' + position + '</button>';
        }).join('') + '</div></div>';
    }
    rt.target.innerHTML = '<div class="e4-root e4-sit">' +
      '<header class="e4-sit-head">' +
        '<div class="e4-sit-id"><a class="e4-sit-exit" href="' + ctx.examListRoute(paper) + '" data-e4-exit>退出考试</a>' +
          '<p class="e4-eyebrow">' + (paper.mode === 'past_exam' ? paper.exam_year + ' 年真题 · 整套练习' : '408 全真模拟 · 服务器计时') + '</p>' +
          '<h1 class="e4-sit-title">' + escapeHtml(paper.title || '计算机学科专业基础') + '</h1>' +
          '<p class="e4-sit-meta">' + questions.length + ' 题 · ' + totalPoints + ' 分 · ' + number(paper.duration_minutes) + ' 分钟 · 交卷前不展示答案</p></div>' +
        '<div class="e4-clock" data-e4-clock-wrap><span>剩余时间</span><strong data-e4-clock>--:--:--</strong></div>' +
        '<div class="e4-sit-side"><span class="e4-save-status" data-e4-save-status role="status">未修改</span>' +
          '<button type="button" class="e4-btn" data-e4-mark aria-pressed="false">标记当前题</button>' +
          '<button type="button" class="e4-btn" data-e4-save>保存</button>' +
          '<button type="button" class="e4-btn e4-btn-primary" data-e4-submit>交卷</button></div>' +
      '</header>' +
      '<div class="e4-sit-toolbar"><div class="e4-mode-group" role="group" aria-label="作答模式">' +
        '<button type="button" class="e4-mode-btn is-active" data-e4-mode="paper" aria-pressed="true">整卷滚动</button>' +
        '<button type="button" class="e4-mode-btn" data-e4-mode="single" aria-pressed="false">单题模式</button></div>' +
        '<div class="e4-sit-progress"><div class="e4-sit-progress-copy">已答 <b data-e4-answered>0</b> / ' + questions.length + ' · 标记 <b data-e4-marked-count>0</b></div>' +
        '<div class="e4-sit-meter" role="progressbar" aria-label="作答进度" aria-valuemin="0" aria-valuemax="' + questions.length + '" aria-valuenow="0" data-e4-progress><i data-e4-progress-fill style="width:0%"></i></div></div>' +
        '<div class="e4-single-nav" data-e4-single-nav hidden><button type="button" class="e4-btn" data-e4-prev>上一题</button>' +
          '<span data-e4-single-label class="e4-meta">第 ' + state.exam.currentPos + ' 题</span>' +
          '<button type="button" class="e4-btn" data-e4-next>下一题</button></div>' +
        '<button type="button" class="e4-btn e4-mobile-sheet-btn e4-toolbar-sheet-btn" data-e4-sheet-toggle aria-expanded="false" aria-controls="e4-sheet">答题卡</button>' +
        '<div class="e4-sit-keys" aria-label="键盘快捷键：A 到 D 或 1 到 4 选择选项，左右方向键切换题目，M 标记题目，回车下一题"><kbd>A</kbd>–<kbd>D</kbd><span>选项</span><i>·</i><kbd>←</kbd><kbd>→</kbd><span>切题</span><i>·</i><kbd>M</kbd><span>标记</span><i>·</i><kbd>Enter</kbd><span>下一题</span></div>' +
        '<span class="e4-timeup-banner" data-e4-timeup hidden>考试时间已到，请交卷</span></div>' +
      '<div class="e4-sit-body">' +
        '<div class="e4-paper-scroll" data-e4-scroll><article class="e4-paper" aria-label="试卷正文">' + paperHtml + '</article></div>' +
        '<button type="button" class="e4-sheet-scrim" data-e4-sheet-close aria-label="关闭答题卡" tabindex="-1"></button>' +
        '<aside class="e4-sheet" id="e4-sheet" data-e4-sheet-mode="all" aria-label="答题卡"><div class="e4-sheet-head"><strong>答题卡</strong><span class="e4-sheet-head-meta"><span class="e4-meta" data-e4-sheet-count>已答 0 / ' + questions.length + '</span><button type="button" class="e4-sheet-close" data-e4-sheet-close aria-label="关闭答题卡">收起</button></span></div>' +
          '<div class="e4-sheet-tools"><div class="e4-sheet-filters" role="group" aria-label="答题卡筛选">' +
            '<button type="button" class="e4-sheet-filter" data-e4-sheet-filter="all" aria-pressed="true">全部 <b data-e4-filter-count="all">' + questions.length + '</b></button>' +
            '<button type="button" class="e4-sheet-filter" data-e4-sheet-filter="unanswered" aria-pressed="false">未答 <b data-e4-filter-count="unanswered">' + questions.length + '</b></button>' +
            '<button type="button" class="e4-sheet-filter" data-e4-sheet-filter="marked" aria-pressed="false">标记 <b data-e4-filter-count="marked">0</b></button>' +
          '</div><div class="e4-sheet-jumps">' +
            '<button type="button" class="e4-sheet-jump" data-e4-jump="unanswered">下一道未答</button>' +
            '<button type="button" class="e4-sheet-jump" data-e4-jump="marked" disabled>下一道标记</button>' +
          '</div></div>' +
          '<div class="e4-sheet-scroll">' + sheetGroup('单项选择题', singlePositions) + sheetGroup('综合应用题', shortPositions) +
            '<p class="e4-sheet-empty" data-e4-sheet-empty hidden>当前筛选下没有题目</p>' +
            '<div class="e4-sheet-legend"><span><i class="is-answered"></i>已答</span><span><i class="is-blank"></i>未答</span><span><i class="is-marked"></i>标记</span><span><i class="is-current"></i>当前</span></div>' +
            '<button type="button" class="e4-btn e4-btn-primary e4-sheet-submit" data-e4-submit>交卷</button>' +
            '<p class="e4-footnote">综合题交卷后记为待评，不虚构分数。</p>' +
          '</div></aside>' +
      '</div>' +
      '<div class="e4-quick-nav" data-e4-quick-nav><button type="button" class="e4-quick-btn" data-e4-prev aria-label="上一题">← 上一题</button><span class="e4-quick-pos" data-e4-quick-pos>第 ' + state.exam.currentPos + ' 题 / 共 ' + questions.length + ' 题</span><button type="button" class="e4-quick-btn e4-mobile-sheet-btn e4-quick-sheet-btn" data-e4-sheet-toggle aria-expanded="false" aria-controls="e4-sheet">答题卡</button><button type="button" class="e4-quick-btn" data-e4-next aria-label="下一题">下一题 →</button></div>' +
      '</div>';
    bindSitting();
    refreshIndicators();
    if (state.exam.expired) expireExamUI();
  }
  function examQuestionHtml(item) {
    var body = item.body || {};
    var position = number(item.position);
    var type = body.type === 'single' ? 'single' : (isShortType(body.type) ? 'short' : 'other');
    var optionsHtml = '';
    if (type === 'single') {
      optionsHtml = '<div class="e4-options" role="group" aria-label="第 ' + position + ' 题选项">' + (body.options || []).map(function (text, index) {
        var checked = state.exam.answers[item.questionId] === index;
        return '<label class="e4-option' + (checked ? ' is-checked' : '') + '">' +
          '<input type="radio" name="e4-exam-' + position + '" value="' + index + '" data-e4-opt data-e4-pos="' + position + '" data-e4-qid="' + escapeHtml(item.questionId) + '"' + (checked ? ' checked' : '') + '>' +
          '<span class="e4-option-key">' + String.fromCharCode(65 + index) + '</span>' +
          '<span class="e4-option-text">' + inlineText(text) + '</span></label>';
      }).join('') + '</div>';
    } else if (type === 'short') {
      var saved = state.exam.answers[item.questionId] || {};
      optionsHtml = '<div class="e4-parts">' + (body.parts || []).map(function (part) {
        var value = saved[part.id] != null ? saved[part.id] : '';
        var rows = number(part.points) >= 8 ? 8 : number(part.points) >= 5 ? 6 : 4;
        return '<div class="e4-part"><label class="e4-part-label" for="e4-part-' + position + '-' + escapeHtml(part.id) + '">' +
          escapeHtml(part.label || '小问') + ' <span>（' + number(part.points) + ' 分）</span></label>' +
          '<textarea id="e4-part-' + position + '-' + escapeHtml(part.id) + '" class="e4-textarea" rows="' + rows + '" placeholder="在此作答（自动保存）" data-e4-part="' + escapeHtml(part.id) + '" data-e4-pos="' + position + '" data-e4-qid="' + escapeHtml(item.questionId) + '">' + escapeHtml(value) + '</textarea></div>';
      }).join('') + '</div>';
    }
    return '<section class="e4-q" data-pos="' + position + '" id="e4-q-' + position + '" aria-labelledby="e4-q-title-' + position + '">' +
      '<header class="e4-q-head"><span class="e4-q-num" id="e4-q-title-' + position + '">第 ' + position + ' 题</span>' +
      '<span class="e4-chip">' + escapeHtml(typeLabel(body.type)) + '</span><span class="e4-chip">' + number(item.points) + ' 分</span>' +
      (body.subject ? '<span class="e4-q-subject">' + escapeHtml(body.subject) + '</span>' : '') + '</header>' +
      '<div class="e4-q-prompt">' + proseHtml(body.prompt || '') + '</div>' + optionsHtml + '</section>';
  }
  function bindSitting() {
    if (!rt.target) return;
    var rootEl = rt.target.querySelector('.e4-sit');
    if (!rootEl) return;
    rootEl.addEventListener('input', onSittingInput);
    rootEl.addEventListener('click', onSittingClick);
    var scroller = rt.target.querySelector('[data-e4-scroll]');
    if (scroller) {
      var scheduled = false;
      state.exam.scrollHandler = function () {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(function () {
          scheduled = false;
          if (state.exam.mode !== 'paper') return;
          var pos = currentPositionFromScroll(scroller);
          if (pos && pos !== state.exam.currentPos) setCurrentPosition(pos, false);
        });
      };
      scroller.addEventListener('scroll', state.exam.scrollHandler, { passive: true });
    }
  }
  function currentPositionFromScroll(scroller) {
    var blocks = scroller.querySelectorAll('.e4-q');
    if (!blocks.length) return 0;
    // 以滚动容器顶部为基准换算题目位置；题目 offsetTop 相对外层 .e4-sit，不含工具栏高度。
    var top = scroller.getBoundingClientRect().top + 120;
    var current = number(blocks[0].dataset.pos);
    for (var i = 0; i < blocks.length; i += 1) {
      if (blocks[i].getBoundingClientRect().top <= top) current = number(blocks[i].dataset.pos); else break;
    }
    return current;
  }
  function onSittingInput(event) {
    var el = event.target;
    if (!el || !el.matches) return;
    if (el.matches('input[data-e4-opt]')) {
      var pos = number(el.dataset.e4Pos), qid = el.dataset.e4Qid;
      state.exam.answers[qid] = Number(el.value);
      var block = rt.target.querySelector('.e4-q[data-pos="' + pos + '"]');
      if (block) {
        block.querySelectorAll('.e4-option').forEach(function (label) {
          var input = label.querySelector('input');
          label.classList.toggle('is-checked', !!(input && input.checked));
        });
      }
      markExamDirty();
      refreshIndicators();
      return;
    }
    if (el.matches('textarea[data-e4-part]')) {
      var position = number(el.dataset.e4Pos), questionId = el.dataset.e4Qid, partId = el.dataset.e4Part;
      var map = Object.assign({}, state.exam.answers[questionId] || {});
      if (el.value.trim()) map[partId] = el.value; else delete map[partId];
      // 全部小问清空时发送 null，让服务端删除旧草稿，避免旧文本残留。
      state.exam.answers[questionId] = Object.keys(map).length ? map : null;
      markExamDirty();
      refreshIndicators();
    }
  }
  function onSittingClick(event) {
    var el = event.target.closest ? event.target.closest('[data-e4-goto],[data-e4-mark],[data-e4-save],[data-e4-submit],[data-e4-exit],[data-e4-mode],[data-e4-prev],[data-e4-next],[data-e4-sheet-toggle],[data-e4-sheet-close],[data-e4-sheet-filter],[data-e4-jump]') : null;
    if (!el) return;
    if (el.hasAttribute('data-e4-sheet-toggle')) { setSheetOpen(!sheetOpen()); return; }
    if (el.hasAttribute('data-e4-sheet-close')) { setSheetOpen(false); return; }
    if (el.hasAttribute('data-e4-sheet-filter')) { setSheetFilter(el.getAttribute('data-e4-sheet-filter')); return; }
    if (el.hasAttribute('data-e4-jump')) { jumpToNext(el.getAttribute('data-e4-jump')); return; }
    if (el.hasAttribute('data-e4-goto')) {
      goToExamPosition(number(el.dataset.e4Goto));
      return;
    }
    if (el.hasAttribute('data-e4-mark')) { toggleMark(); return; }
    if (el.hasAttribute('data-e4-save')) { saveDraft(true); return; }
    if (el.hasAttribute('data-e4-submit')) { confirmSubmit(); return; }
    if (el.hasAttribute('data-e4-exit')) {
      event.preventDefault();
      confirmExit();
      return;
    }
    if (el.hasAttribute('data-e4-mode')) { setExamMode(el.dataset.e4Mode); return; }
    if (el.hasAttribute('data-e4-prev')) { stepSingle(-1); return; }
    if (el.hasAttribute('data-e4-next')) { stepSingle(1); return; }
  }
  function examPositions() {
    return ((state.exam.paper && state.exam.paper.questions) || []).map(function (item) { return number(item.position); });
  }
  function stepSingle(delta) {
    var positions = examPositions();
    if (!positions.length) return;
    var index = positions.indexOf(state.exam.currentPos);
    index = Math.max(0, Math.min(positions.length - 1, (index < 0 ? 0 : index) + delta));
    var nextPosition = positions[index];
    setCurrentPosition(nextPosition, true);
    if (state.exam.mode !== 'single') {
      var block = rt.target.querySelector('.e4-q[data-pos="' + nextPosition + '"]');
      if (block) block.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }
  function sheetOpen() {
    var sit = rt.target && rt.target.querySelector('.e4-sit');
    return !!(sit && sit.classList.contains('is-sheet-open'));
  }
  function setSheetOpen(open) {
    var sit = rt.target && rt.target.querySelector('.e4-sit');
    if (!sit) return;
    sit.classList.toggle('is-sheet-open', !!open);
    rt.target.querySelectorAll('[data-e4-sheet-toggle]').forEach(function (button) {
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    if (open) {
      var close = rt.target.querySelector('.e4-sheet-close');
      if (close) close.focus();
    }
  }
  function setSheetFilter(mode) {
    var sheet = rt.target && rt.target.querySelector('.e4-sheet');
    if (!sheet) return;
    sheet.setAttribute('data-e4-sheet-mode', mode === 'unanswered' || mode === 'marked' ? mode : 'all');
    applySheetFilter();
  }
  function applySheetFilter() {
    if (!rt.target) return;
    var sheet = rt.target.querySelector('.e4-sheet');
    if (!sheet) return;
    var mode = sheet.getAttribute('data-e4-sheet-mode') || 'all';
    var visible = 0;
    sheet.querySelectorAll('.e4-sheet-group').forEach(function (group) {
      var shown = 0;
      group.querySelectorAll('.e4-sheet-num').forEach(function (button) {
        var hide = mode === 'unanswered' ? button.classList.contains('is-answered') : mode === 'marked' ? !button.classList.contains('is-marked') : false;
        button.hidden = hide;
        if (!hide) shown += 1;
      });
      group.hidden = shown === 0;
      visible += shown;
    });
    rt.target.querySelectorAll('[data-e4-sheet-filter]').forEach(function (button) {
      button.setAttribute('aria-pressed', button.getAttribute('data-e4-sheet-filter') === mode ? 'true' : 'false');
    });
    var empty = rt.target.querySelector('[data-e4-sheet-empty]');
    if (empty) empty.hidden = visible !== 0;
  }
  function goToExamPosition(position) {
    var pos = number(position);
    if (!examQuestionById(pos)) return;
    if (sheetOpen()) setSheetOpen(false);
    if (state.exam.mode === 'single') {
      setCurrentPosition(pos, true);
      return;
    }
    var block = rt.target.querySelector('.e4-q[data-pos="' + pos + '"]');
    if (block && block.scrollIntoView) block.scrollIntoView({ block: 'start', behavior: 'smooth' });
    setCurrentPosition(pos, false);
  }
  function jumpToNext(kind) {
    var positions = examPositions();
    if (!positions.length) return;
    var current = state.exam.currentPos;
    var ordered = positions.filter(function (position) { return position > current; }).concat(positions.filter(function (position) { return position <= current; }));
    var found = null;
    for (var i = 0; i < ordered.length; i += 1) {
      var position = ordered[i];
      var item = examQuestionById(position);
      var match = kind === 'marked' ? !!state.exam.marked[position] : !!(item && !examAnswerFilled(item));
      if (match) { found = position; break; }
    }
    if (found == null) { toast(kind === 'marked' ? '当前没有标记题目' : '所有题目都已作答'); return; }
    goToExamPosition(found);
  }
  function setExamMode(mode) {
    state.exam.mode = mode === 'single' ? 'single' : 'paper';
    var sitting = rt.target.querySelector('.e4-sit');
    if (sitting) sitting.classList.toggle('is-single', state.exam.mode === 'single');
    var nav = rt.target.querySelector('[data-e4-single-nav]');
    if (nav) nav.hidden = state.exam.mode !== 'single';
    rt.target.querySelectorAll('[data-e4-mode]').forEach(function (button) {
      var active = button.dataset.e4Mode === state.exam.mode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (state.exam.mode === 'single') {
      setCurrentPosition(state.exam.currentPos, true);
    } else {
      var block = rt.target.querySelector('.e4-q[data-pos="' + state.exam.currentPos + '"]');
      if (block) block.scrollIntoView({ block: 'start', behavior: 'auto' });
    }
  }
  function setCurrentPosition(position, scroll) {
    state.exam.currentPos = number(position);
    rt.target.querySelectorAll('.e4-q').forEach(function (block) {
      block.classList.toggle('is-current', number(block.dataset.pos) === state.exam.currentPos);
    });
    rt.target.querySelectorAll('[data-e4-goto]').forEach(function (button) {
      button.classList.toggle('is-current', number(button.dataset.e4Goto) === state.exam.currentPos);
    });
    var label = rt.target.querySelector('[data-e4-single-label]');
    if (label) label.textContent = '第 ' + state.exam.currentPos + ' 题';
    var quickPos = rt.target.querySelector('[data-e4-quick-pos]');
    if (quickPos) quickPos.textContent = '第 ' + state.exam.currentPos + ' 题 / 共 ' + ((state.exam.paper.questions || []).length) + ' 题';
    var markButton = rt.target.querySelector('[data-e4-mark]');
    if (markButton) {
      var marked = !!state.exam.marked[state.exam.currentPos];
      markButton.setAttribute('aria-pressed', marked ? 'true' : 'false');
      markButton.textContent = marked ? '取消标记' : '标记当前题';
    }
    if (state.exam.mode === 'single') {
      rt.target.querySelectorAll('.e4-q').forEach(function (block) {
        block.classList.toggle('is-active-single', number(block.dataset.pos) === state.exam.currentPos);
      });
      if (scroll) {
        var active = rt.target.querySelector('.e4-q.is-active-single');
        var scroller = rt.target.querySelector('[data-e4-scroll]');
        if (active && scroller) scroller.scrollTop = 0;
      }
    }
  }
  function toggleMark() {
    var position = state.exam.currentPos;
    state.exam.marked[position] = !state.exam.marked[position];
    saveMarks();
    refreshIndicators();
  }
  function markExamDirty() {
    state.exam.dirty = true;
    setSaveStatus('有未保存修改');
    scheduleSave();
  }
  function setSaveStatus(text) {
    var el = rt.target && rt.target.querySelector('[data-e4-save-status]');
    if (el) el.textContent = text;
  }
  function scheduleSave() {
    if (state.exam.expired) return;
    if (state.exam.saveTimer) clearTimeout(state.exam.saveTimer);
    state.exam.saveTimer = setTimeout(function () { state.exam.saveTimer = null; saveDraft(false); }, 900);
  }
  function saveDraft(notify) {
    if (!state.exam.paper) return Promise.resolve();
    if (state.exam.expired) {
      if (notify) toast('考试时间已到，不能保存新作答');
      return Promise.resolve();
    }
    if (state.exam.saving) {
      state.exam.pendingSave = true;
      return state.exam.savePromise || Promise.resolve();
    }
    if (state.exam.saveTimer) { clearTimeout(state.exam.saveTimer); state.exam.saveTimer = null; }
    var paperId = state.exam.paper.id;
    var snapshot = JSON.stringify(state.exam.answers);
    state.exam.saving = true;
    state.exam.pendingSave = false;
    setSaveStatus('保存中…');
    var request = postJson('/api/learning/space/catalog/exams/' + encodeURIComponent(paperId) + '/answers', { answers: state.exam.answers });
    state.exam.savePromise = request;
    return request.then(function (value) {
      state.exam.saving = false;
      state.exam.savePromise = null;
      if (!rt.mounted || !state.exam.paper || state.exam.paper.id !== paperId) return;
      state.exam.saveError = '';
      state.exam.savedAt = new Date();
      if (JSON.stringify(state.exam.answers) === snapshot) {
        state.exam.dirty = false;
        setSaveStatus('已保存 ' + fmtWallClock(state.exam.savedAt));
      } else {
        state.exam.dirty = true;
        setSaveStatus('有未保存修改');
      }
      if (value.paper && typeof value.paper.remainingSeconds === 'number') {
        state.exam.deadline = Date.now() + Math.max(0, number(value.paper.remainingSeconds)) * 1000;
        updateClock();
      }
      if (state.exam.pendingSave) { state.exam.pendingSave = false; scheduleSave(); }
      else if (state.exam.dirty) scheduleSave();
      if (notify) toast('已保存');
    }).catch(function (error) {
      state.exam.saving = false; state.exam.savePromise = null;
      state.exam.saveError = error.message || '保存失败';
      setSaveStatus('保存失败：' + state.exam.saveError + '（可重试）');
      if (notify) toast('保存失败：' + error.message);
    });
  }
  function flushAllSaves() {
    return saveDraft(false).then(function () {
      if (state.exam.dirty && !state.exam.expired) return saveDraft(false);
      return null;
    });
  }
  function startExamClock() {
    stopExamClock();
    updateClock();
    state.exam.timer = setInterval(function () {
      if (!rt.mounted || !state.exam.paper) { stopExamClock(); return; }
      updateClock();
    }, 1000);
  }
  function remainingSeconds() { return Math.max(0, Math.round((state.exam.deadline - Date.now()) / 1000)); }
  function updateClock() {
    var left = remainingSeconds();
    var clock = rt.target && rt.target.querySelector('[data-e4-clock]');
    if (clock) clock.textContent = fmtClock(left);
    var wrap = rt.target && rt.target.querySelector('[data-e4-clock-wrap]');
    if (wrap) {
      wrap.classList.toggle('is-warning', left <= 300 && left > 60);
      wrap.classList.toggle('is-danger', left <= 60);
    }
    if (left <= 0 && !state.exam.expired) expireExamUI();
  }
  function expireExamUI() {
    state.exam.expired = true;
    stopExamClock();
    if (state.exam.saveTimer) { clearTimeout(state.exam.saveTimer); state.exam.saveTimer = null; }
    if (!rt.target) return;
    rt.target.querySelectorAll('.e4-textarea,input').forEach(function (input) { input.disabled = true; });
    var banner = rt.target.querySelector('[data-e4-timeup]');
    if (banner) banner.hidden = false;
    var saveButton = rt.target.querySelector('[data-e4-save]');
    if (saveButton) saveButton.disabled = true;
    setSaveStatus('考试时间已到，仅可交卷');
    var clock = rt.target.querySelector('[data-e4-clock]');
    if (clock) clock.textContent = '00:00:00';
    toast('考试时间已到，请交卷');
  }
  function refreshIndicators() {
    if (!rt.target || !state.exam.paper) return;
    var total = (state.exam.paper.questions || []).length;
    var answered = answeredCount(), marked = markedCount();
    rt.target.querySelectorAll('[data-e4-answered]').forEach(function (el) { el.textContent = String(answered); });
    rt.target.querySelectorAll('[data-e4-marked-count]').forEach(function (el) { el.textContent = String(marked); });
    var sheetCount = rt.target.querySelector('[data-e4-sheet-count]');
    if (sheetCount) sheetCount.textContent = '已答 ' + answered + ' / ' + total;
    var percent = total ? Math.round((answered / total) * 100) : 0;
    var meter = rt.target.querySelector('[data-e4-progress]');
    if (meter) meter.setAttribute('aria-valuenow', String(percent));
    var meterFill = rt.target.querySelector('[data-e4-progress-fill]');
    if (meterFill) meterFill.style.width = percent + '%';
    rt.target.querySelectorAll('[data-e4-goto]').forEach(function (button) {
      var position = number(button.dataset.e4Goto);
      var item = examQuestionById(position);
      button.classList.toggle('is-answered', !!(item && examAnswerFilled(item)));
      button.classList.toggle('is-marked', !!state.exam.marked[position]);
      button.classList.toggle('is-current', position === state.exam.currentPos);
    });
    var markButton = rt.target.querySelector('[data-e4-mark]');
    if (markButton) {
      var isMarked = !!state.exam.marked[state.exam.currentPos];
      markButton.setAttribute('aria-pressed', isMarked ? 'true' : 'false');
      markButton.textContent = isMarked ? '取消标记' : '标记当前题';
    }
    var label = rt.target.querySelector('[data-e4-single-label]');
    if (label) label.textContent = '第 ' + state.exam.currentPos + ' 题';
    var quickPos = rt.target.querySelector('[data-e4-quick-pos]');
    if (quickPos) quickPos.textContent = '第 ' + state.exam.currentPos + ' 题 / 共 ' + total + ' 题';
    var unanswered = Math.max(0, total - answered);
    rt.target.querySelectorAll('[data-e4-filter-count]').forEach(function (el) {
      var key = el.getAttribute('data-e4-filter-count');
      el.textContent = String(key === 'marked' ? marked : key === 'unanswered' ? unanswered : total);
    });
    rt.target.querySelectorAll('[data-e4-jump]').forEach(function (button) {
      var key = button.getAttribute('data-e4-jump');
      button.disabled = key === 'marked' ? marked === 0 : unanswered === 0;
    });
    applySheetFilter();
  }
  function handleSittingKeydown(event) {
    if (!rt.mounted || !rt.target) return;
    if (event.defaultPrevented || event.isComposing) return;
    var sit = rt.target.querySelector('.e4-sit');
    if (!sit) return;
    if (rt.target.querySelector('[data-e4-dialog]')) return;
    var key = event.key || '';
    if (sheetOpen()) {
      if (key === 'Escape') {
        event.preventDefault();
        setSheetOpen(false);
      }
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (state.exam.expired || !state.exam.paper) return;
    var active = document.activeElement;
    var tag = active ? (active.tagName || '').toLowerCase() : '';
    var inputType = tag === 'input' ? (active.type || 'text').toLowerCase() : '';
    if (active && (active.isContentEditable || tag === 'textarea' || tag === 'select' || (tag === 'input' && inputType !== 'radio' && inputType !== 'checkbox'))) return;
    var lower = key.length === 1 ? key.toLowerCase() : key;
    if (lower === 'm') {
      event.preventDefault();
      toggleMark();
      return;
    }
    if (lower === 'Enter') {
      if (tag === 'button' || tag === 'a' || tag === 'summary') return;
      event.preventDefault();
      stepSingle(1);
      return;
    }
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      event.preventDefault();
      stepSingle(key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    var index = -1;
    if (lower.length === 1 && lower >= 'a' && lower <= 'd') index = lower.charCodeAt(0) - 97;
    else if (lower.length === 1 && lower >= '1' && lower <= '4') index = Number(lower) - 1;
    if (index < 0) return;
    var item = examQuestionById(state.exam.currentPos);
    if (!item || !item.body || item.body.type !== 'single') return;
    var input = rt.target.querySelector('.e4-q[data-pos="' + state.exam.currentPos + '"] input[data-e4-opt][value="' + index + '"]');
    if (!input || input.disabled) return;
    event.preventDefault();
    input.click();
  }
  function positionListText(positions) {
    var shown = positions.slice(0, 12);
    var text = '第 ' + shown.join('、') + ' 题';
    if (positions.length > shown.length) text = text.slice(0, -1) + ' 等';
    return text;
  }
  function showExamDialog(options) {
    var existing = rt.target && rt.target.querySelector('[data-e4-dialog]');
    if (existing) existing.remove();
    var holder = document.createElement('div');
    holder.className = 'e4-dialog-backdrop';
    holder.setAttribute('data-e4-dialog', '');
    holder.innerHTML = '<div class="e4-dialog" role="dialog" aria-modal="true" aria-labelledby="e4-dialog-title">' +
      '<h2 id="e4-dialog-title">' + escapeHtml(options.title) + '</h2>' +
      '<div class="e4-dialog-body">' + options.body + '</div>' +
      '<div class="e4-dialog-actions">' + (options.extraLabel ? '<button type="button" class="e4-btn e4-dialog-extra" data-e4-dialog-extra>' + escapeHtml(options.extraLabel) + '</button>' : '') +
      '<button type="button" class="e4-btn" data-e4-dialog-cancel>' + escapeHtml(options.cancelLabel || '取消') + '</button>' +
      '<button type="button" class="e4-btn e4-btn-primary" data-e4-dialog-confirm>' + escapeHtml(options.confirmLabel || '确认') + '</button></div></div>';
    (rt.target.querySelector('.e4-sit') || rt.target).appendChild(holder);
    var close = function () { holder.remove(); };
    holder.querySelector('[data-e4-dialog-cancel]').onclick = function () { close(); if (options.onCancel) options.onCancel(); };
    holder.querySelector('[data-e4-dialog-confirm]').onclick = function () { close(); options.onConfirm(); };
    var extra = holder.querySelector('[data-e4-dialog-extra]');
    if (extra) extra.onclick = function () { close(); if (options.onExtra) options.onExtra(); };
    holder.addEventListener('keydown', function (event) { if (event.key === 'Escape') close(); });
    var focusTarget = extra || holder.querySelector('[data-e4-dialog-confirm]');
    if (focusTarget) focusTarget.focus();
  }
  function confirmSubmit() {
    if (!state.exam.paper || state.exam.submitting) return;
    var questions = state.exam.paper.questions || [];
    var total = questions.length;
    var answered = answeredCount();
    var blankPositions = questions.filter(function (item) { return !examAnswerFilled(item); }).map(function (item) { return number(item.position); });
    var shortPoints = questions.filter(function (item) {
      return item.body && isShortType(item.body.type) && !examAnswerFilled(item);
    }).reduce(function (sum, item) { return sum + number(item.points); }, 0);
    showExamDialog({
      title: '确认交卷？',
      body: '<p>已答 ' + answered + ' / ' + total + ' 题，标记 ' + markedCount() + ' 题。交卷后不可修改答案。</p>' +
        (blankPositions.length ? '<p>未答 ' + blankPositions.length + ' 题：' + positionListText(blankPositions) + '</p>' : '<p>全部题目已作答。</p>') +
        '<p>综合题交卷后记为待评（未作答综合题 ' + shortPoints + ' 分）；本报告不虚构综合题得分。</p>',
      confirmLabel: '确认交卷',
      extraLabel: blankPositions.length ? '先去补未答' : '',
      onExtra: function () { if (blankPositions.length) goToExamPosition(blankPositions[0]); },
      onConfirm: doSubmitExam
    });
  }
  function confirmExit() {
    var paper = state.exam.paper;
    showExamDialog({
      title: '退出考试？',
      body: paper.mode === 'past_exam' ? '<p>保存后可在「历年真题」的「做题记录」里继续作答，退出期间仍会计时。</p>' : '<p>已作答内容会保存为草稿，服务器计时不会暂停；可从「模拟考试」继续本次考试。</p>',
      confirmLabel: '保存并退出',
      onConfirm: function () {
        flushAllSaves().then(function () {
          if (state.exam.paper !== paper) return;
          if (state.exam.dirty && !state.exam.expired) { toast('尚未保存，请重试'); return; }
          leaveSitting();
          stopExamClock();
          location.hash = ctx.examListRoute(paper);
        }).catch(function () {
          toast('保存失败，请重试');
        });
      }
    });
  }
  function doSubmitExam() {
    if (!state.exam.paper || state.exam.submitting || state.exam.expired) {
      if (state.exam.expired) { /* 超时仍允许交卷结算 */ } else return;
    }
    state.exam.submitting = true;
    var paperId = state.exam.paper.id;
    rt.target.querySelectorAll('[data-e4-submit]').forEach(function (button) { button.disabled = true; button.textContent = '交卷中…'; });
    setSaveStatus('交卷中…');
    var savePromise = state.exam.expired ? Promise.resolve() : flushAllSaves();
    savePromise.then(function () {
      return postJson('/api/learning/space/catalog/exams/' + encodeURIComponent(paperId) + '/submit', {});
    }).then(function (value) {
      clearMarks(paperId);
      state.exam.submitting = false;
      leaveSitting();
      stopExamClock();
      location.hash = ctx.reportRoute(value.paper);
    }).catch(function (error) {
      state.exam.submitting = false;
      rt.target.querySelectorAll('[data-e4-submit]').forEach(function (button) { button.disabled = false; button.textContent = '交卷'; });
      setSaveStatus('交卷失败：' + error.message);
      toast('交卷失败：' + error.message);
    });
  }


    return { aiState: aiState, handleSittingKeydown: handleSittingKeydown, openPaperRoute: openPaperRoute, openPapersRoute: openPapersRoute, stopAiPolling: stopAiPolling };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
