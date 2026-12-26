/* R3 408 / 考试域 UI（exam408-center.js）
 * 五个主视图：备考中心（四入口）、历年真题（年份二级）、考点专项、模拟考试、学情分析；
 * 加上沉浸式整卷考试与考试报告。所有数字与题目来自 catalog 真实 API，
 * 未核验/未接入的数据（真题题面、考频、收藏、AI 诊断）一律显示明确空态，不造假。
 */
(function (root) {
  'use strict';

  var rich = root.XingtuRich || null;
  var TRUSTED_HTML = '<!--xingtu-trusted-html-->';
  function sanitizeTrustedHtml(html) {
    if (rich && rich.sanitizeTrustedHtml) return rich.sanitizeTrustedHtml(html);
    return escapeHtml(html);
  }
  function trustedHtml(value) {
    var text = String(value == null ? '' : value);
    return text.indexOf(TRUSTED_HTML) === 0 ? sanitizeTrustedHtml(text.slice(TRUSTED_HTML.length)) : null;
  }
  function escapeHtml(value) {
    if (rich && rich.escape) return rich.escape(value);
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function inlineText(value) {
    var trusted = trustedHtml(value);
    if (trusted !== null) return trusted;
    if (rich && rich.inline) return rich.inline(String(value == null ? '' : value));
    return escapeHtml(value);
  }
  function proseHtml(value) {
    var trusted = trustedHtml(value);
    if (trusted !== null) return '<div class="e4-rich">' + trusted + '</div>';
    if (rich && rich.render) return '<div class="e4-rich">' + rich.render(String(value == null ? '' : value)) + '</div>';
    return '<div class="e4-rich"><p>' + escapeHtml(value) + '</p></div>';
  }
  function safeUrl(value) {
    if (rich && rich.safeURL) return rich.safeURL(value);
    return /^https?:\/\//i.test(String(value || '')) ? escapeHtml(value) : '';
  }
  function pad2(n) { n = Number(n) || 0; return n < 10 ? '0' + n : String(n); }
  function fmtClock(seconds) {
    seconds = Math.max(0, Math.floor(Number(seconds) || 0));
    var h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
    return pad2(h) + ':' + pad2(m) + ':' + pad2(s);
  }
  function fmtWallClock(date) { return pad2(date.getHours()) + ':' + pad2(date.getMinutes()) + ':' + pad2(date.getSeconds()); }
  function fmtDateTime(iso) {
    if (!iso) return '—';
    var date = new Date(iso);
    if (isNaN(date.getTime())) return String(iso).replace('T', ' ').replace(/\..*$/, '');
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()) + ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes());
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    var date = new Date(iso);
    if (isNaN(date.getTime())) return String(iso);
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }
  function pct(part, total) {
    if (!total) return 0;
    return Math.max(0, Math.min(100, Math.round((Number(part) || 0) / Number(total) * 100)));
  }
  function number(value) { return value == null ? 0 : Number(value) || 0; }
  function uuid() {
    try { if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID(); } catch (error) { }
    return 'e4-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  }
  function toast(message) { if (typeof root.toast === 'function') root.toast(message); }

  var subjectMeta = {
    '数据结构': { icon: 'account_tree', tone: 'blue' },
    '计算机组成原理': { icon: 'developer_board', tone: 'violet' },
    '操作系统': { icon: 'terminal', tone: 'cyan' },
    '计算机网络': { icon: 'public', tone: 'green' }
  };
  var SUBJECTS = [
    { id: 'course-data-structures', name: '数据结构', abbr: 'DS' },
    { id: 'course-computer-organization', name: '计算机组成原理', abbr: 'CO' },
    { id: 'course-operating-system', name: '操作系统', abbr: 'OS' },
    { id: 'course-computer-network', name: '计算机网络', abbr: 'CN' }
  ];
  var ROUTES = {
    home: '#space/exam408',
    years: '#space/exam408/years',
    pastRecords: '#space/exam408/years/records',
    special: '#space/exam408/special',
    papers: '#space/exam408/papers',
    analysis: '#space/exam408/analysis'
  };
  var TYPE_LABEL = { single: '单项选择', multiple: '多项选择', boolean: '判断', fill: '填空', short: '综合应用', comprehensive: '综合应用' };
  var REVIEW_CAUSE_LABEL = { concept: '概念不清', careless: '审题粗心', method: '方法不当', calculation: '计算失误', other: '其他原因' };
  var REVIEW_STATUS_LABEL = { due: '待回访', scheduled: '已排期', pending: '待判定', mastered: '已掌握' };

  var rt = { target: null, mounted: false, seq: 0, currentRetry: null };
  var state = {
    home: null,
    special: {
      courses: null, mastery: null, review: null, courseId: '', nodeId: '',
      graph: null, questions: [], typeFilter: '', questionIndex: 0,
      detail: null, detailId: '', detailLoading: '', detailError: '',
      result: null, resultQuestionId: '', reviewItem: null,
      favorites: [], favoriteAvailable: true, favoriting: false, indexStats: null,
      chapterId: "", view: "guide", expanded: true, treeOpen: true,
      plan: null, planError: '', attemptId: '', selectedCause: '', causeNote: '',
      diagnosisSaving: false, diagnosisSaved: false, diagnosisError: '',
      variants: [], variantsLoading: false, variantError: '', reviewTarget: null, variant: null,
      rounds: {}, drafts: {}, focus: false
    },
    papers: {
      exams: null, templates: null, gaps: null, creating: false, error: '',
      library: [], standardTasks: [], nextStandardName: '', pendingStandard: null,
      ai: {
        requests: [], unavailable: false, error: '', createError: '', actionError: '',
        creating: false, selectedId: '', detail: null, detailError: '',
        canceling: '', pollTimer: null, pollGen: 0
      }
    },
    exam: {
      paper: null, answers: {}, marked: {}, deadline: 0, timer: null, saveTimer: null,
      dirty: false, saving: false, savedAt: null, saveError: '', currentPos: 0,
      mode: 'paper', expired: false, submitting: false, scrollHandler: null
    },
    report: null
  };

  /* ---------------------------------------------------------------- 数据层 */
  function spaceAvailable() { return !!(root.XingtuPlatform && root.XingtuPlatform.available); }
  function localToken() { return root.__XINGTU_LOCAL_TOKEN__ || ''; }
  function api(path, options) {
    if (!spaceAvailable()) return Promise.reject(new Error('本地服务未连接，请刷新页面后重试'));
    return root.XingtuPlatform.spaceFetch(path, options || {}).then(function (response) {
      return response.json();
    }).then(function (value) {
      if (!value || value.ok !== true) throw new Error((value && value.error) || 'REQUEST_FAILED');
      return value;
    });
  }
  function apiGet(path) { return api(path); }
  function postJson(path, body) {
    return api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  }
  function rawJson(path, options) {
    var init = Object.assign({ credentials: 'same-origin', cache: 'no-store' }, options || {});
    var headers = Object.assign({}, init.headers || {});
    function send(token) {
      if (token) headers['X-Xingtu-Token'] = token;
      init.headers = headers;
      return fetch(path, init).then(function (response) {
        return response.text().then(function (text) {
          var data = null;
          try { data = JSON.parse(text); } catch (error) { data = null; }
          return { status: response.status, ok: response.ok, data: data };
        });
      });
    }
    if (localToken()) return send(localToken());
    return fetch('/api/platform/bootstrap', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (boot) { return send(boot && boot.token ? boot.token : ''); })
      .catch(function () { return send(''); });
  }
  function guard(token) { return rt.mounted && token === rt.seq; }
  function subjectByCourse(courseId) {
    for (var i = 0; i < SUBJECTS.length; i += 1) if (SUBJECTS[i].id === courseId) return SUBJECTS[i];
    return null;
  }
  function courseBySubject(subjectName) {
    for (var i = 0; i < SUBJECTS.length; i += 1) if (SUBJECTS[i].name === subjectName) return SUBJECTS[i];
    return null;
  }
  function subjectNameOfCourse(courseId) {
    var subject = subjectByCourse(courseId);
    return subject ? subject.name : '';
  }
  function typeLabel(type) { return TYPE_LABEL[type] || (type || '未知题型'); }
  function isShortType(type) { return type === 'short' || type === 'comprehensive'; }

  /* ------------------------------------------------------------ 通用 UI 壳 */
  function setLoading(text) {
    if (!rt.target) return;
    rt.target.innerHTML = '<div class="e4-root"><div class="e4-state" role="status"><span class="e4-spinner" aria-hidden="true"></span><p>' + escapeHtml(text || '正在读取…') + '</p></div></div>';
  }
  function friendlyError(message) {
    var text = String(message || '');
    if (/Failed to fetch|NetworkError|Load failed|ERR_FAILED|ERR_CONNECTION|fetch failed/i.test(text)) {
      return '网络请求失败：本地服务可能未启动或连接中断。请确认本地服务已启动后重试。';
    }
    if (/401|LOGIN_REQUIRED|AUTH_REQUIRED/i.test(text)) return '登录状态已失效，请刷新页面重新登录。';
    if (/不完整|REQUEST_FAILED/i.test(text)) return '服务返回的数据不完整，请重试或稍后再试。';
    return text || '请求失败';
  }
  function renderFailure(message, retryLabel) {
    if (!rt.target) return;
    message = friendlyError(message);
    rt.target.innerHTML = '<div class="e4-root"><div class="e4-state e4-state-error" role="alert">' +
      '<span class="material-symbols-outlined" aria-hidden="true">error</span>' +
      '<h2>页面暂时无法读取</h2><p>' + escapeHtml(message || '请求失败') + '</p>' +
      '<div class="e4-state-actions"><button type="button" class="e4-btn e4-btn-primary" data-e4-retry>' + escapeHtml(retryLabel || '重新读取') + '</button>' +
      '<a class="e4-btn" href="' + ROUTES.home + '">返回备考中心</a></div></div></div>';
    var retry = rt.target.querySelector('[data-e4-retry]');
    if (retry) retry.onclick = function () { retryView(); };
  }
  function retryView() { if (typeof rt.currentRetry === 'function') rt.currentRetry(); }
  function pageHead(options) {
    options = options || {};
    var back = options.back ? '<a class="e4-back" href="' + options.back.href + '">← ' + escapeHtml(options.back.label) + '</a>' : '';
    var actions = options.actions ? '<div class="e4-actions">' + options.actions + '</div>' : '';
    return '<header class="e4-head">' + back +
      '<div class="e4-head-row"><div class="e4-head-main">' +
      (options.eyebrow ? '<p class="e4-eyebrow">' + escapeHtml(options.eyebrow) + '</p>' : '') +
      '<h1 class="e4-title">' + escapeHtml(options.title || '408 考研') + '</h1>' +
      (options.sub ? '<p class="e4-sub">' + options.sub + '</p>' : '') +
      '</div>' + (options.quote ? '<blockquote class="ccv-practice-quote" lang="en">“' + escapeHtml(options.quote) + '”</blockquote>' : '') + actions + '</div></header>';
  }
  function linkButton(href, label, variant) {
    return '<a class="e4-btn' + (variant ? ' ' + variant : '') + '" href="' + href + '">' + label + '</a>';
  }
  function chip(text, tone) { return '<span class="e4-chip' + (tone ? ' e4-chip-' + tone : '') + '">' + escapeHtml(text) + '</span>'; }
  function emptyState(icon, title, text, actionHtml) {
    return '<div class="e4-empty"><span class="material-symbols-outlined" aria-hidden="true">' + escapeHtml(icon || 'inbox') + '</span>' +
      '<h3>' + escapeHtml(title || '暂无数据') + '</h3>' +
      (text ? '<p>' + text + '</p>' : '') + (actionHtml || '') + '</div>';
  }
  function metric(label, value, note, tone) {
    return '<div class="e4-metric' + (tone ? ' e4-metric-' + tone : '') + '"><span class="e4-metric-label">' + escapeHtml(label) + '</span>' +
      '<strong class="e4-metric-value">' + escapeHtml(value) + '</strong>' +
      (note ? '<span class="e4-metric-note">' + escapeHtml(note) + '</span>' : '') + '</div>';
  }
  function progressBar(percent, tone) {
    return '<div class="e4-bar' + (tone ? ' e4-bar-' + tone : '') + '"><i style="width:' + Math.max(0, Math.min(100, Number(percent) || 0)) + '%"></i></div>';
  }

  /* --------------------------------------------------------------- 路由入口 */
  function mount(el, pieces) {
    clearDrillEffects();
    rt.target = el; rt.mounted = true; rt.seq += 1;
    stopAiPolling();
    leaveSitting();
    stopExamClock();
    state.exam = {
      paper: null, answers: {}, marked: {}, deadline: 0, timer: null, saveTimer: null,
      dirty: false, saving: false, pendingSave: false, savePromise: null, savedAt: null, saveError: '', currentPos: 0,
      mode: 'paper', expired: false, submitting: false, scrollHandler: null
    };
    var tail = (pieces || location.hash.replace(/^#/, '').split('/')).slice(2);
    var name = tail[0] || 'home';
    if (name === 'paper' && tail[1]) { openPaperRoute(decodeURIComponent(tail[1])); return; }
    if (name === 'report' && tail[1]) { openReportRoute(decodeURIComponent(tail[1])); return; }
    if (name === 'years') {
      if (tail[1] === 'records') openPastRecords();
      else if (tail[1]) openYearRoute(tail[1], tail[2], tail[3] && decodeURIComponent(tail[3]));
      else openYearsRoute();
      return;
    }
    if (name === 'special') { openSpecialRoute(tail[1] ? decodeURIComponent(tail[1]) : '', tail[2] ? decodeURIComponent(tail[2]) : ''); return; }
    if (name === 'papers') { openPapersRoute(); return; }
    if (name === 'analysis') { openAnalysisRoute(); return; }
    openHomeRoute();
  }
  function unmount() {
    clearDrillEffects();
    rt.mounted = false; rt.seq += 1;
    stopAiPolling();
    if (state.exam.timer) { clearInterval(state.exam.timer); state.exam.timer = null; }
    if (state.exam.saveTimer) { clearTimeout(state.exam.saveTimer); state.exam.saveTimer = null; }
    if (state.exam.paper && state.exam.dirty && !state.exam.expired && !state.exam.submitting) {
      flushDraftKeepalive();
    }
    leaveSitting();
    state.special.focus = false;
    rt.target = null; rt.currentRetry = null;
  }
  function stopExamClock() { if (state.exam.timer) { clearInterval(state.exam.timer); state.exam.timer = null; } }
  function enterSitting() {
    document.body.classList.add('e4-sitting-active');
    window.addEventListener('beforeunload', onBeforeUnload);
  }
  function leaveSitting() {
    document.body.classList.remove('e4-sitting-active');
    window.removeEventListener('beforeunload', onBeforeUnload);
  }
  function onBeforeUnload(event) {
    if (state.exam.paper && state.exam.dirty && !state.exam.expired) {
      event.preventDefault();
      event.returnValue = '';
      return '';
    }
    return undefined;
  }
  function flushDraftKeepalive() {
    var paper = state.exam.paper;
    if (!paper) return;
    var headers = { 'Content-Type': 'application/json' };
    var token = localToken();
    if (token) headers['X-Xingtu-Token'] = token;
    try {
      fetch('/api/learning/space/catalog/exams/' + encodeURIComponent(paper.id) + '/answers', {
        method: 'POST', credentials: 'same-origin', keepalive: true, headers: headers,
        body: JSON.stringify({ answers: state.exam.answers })
      }).catch(function () { });
    } catch (error) { }
  }
  function replaceHash(hash) {
    try { history.replaceState(null, '', '#' + hash); } catch (error) { location.hash = hash; }
  }

  /* ------------------------------------------------------------- 1. 备考中心 */
  function openHomeRoute() {
    rt.currentRetry = openHomeRoute;
    var token = ++rt.seq;
    setLoading('正在读取 408 备考数据…');
    Promise.all([
      apiGet('/api/learning/space/catalog/exam-index'),
      apiGet('/api/learning/space/catalog/exam/questions?limit=1'),
      apiGet('/api/learning/space/catalog/mastery'),
      apiGet('/api/learning/space/catalog/exams'),
      apiGet('/api/learning/space/catalog/review').catch(function () { return { questions: [], count: 0 }; }),
      apiGet('/api/learning/space/catalog/past-papers').catch(function () { return { papers: [] }; })
    ]).then(function (values) {
      if (!guard(token)) return;
      state.home = {
        index: values[0], pool: values[1], mastery: values[2], exams: values[3], review: values[4], past: values[5]
      };
      renderHome();
    }).catch(function (error) { if (guard(token)) renderFailure(error.message); });
  }
  function poolTotal(pool) {
    var counts = (pool && pool.counts) || [], total = 0;
    counts.forEach(function (row) { total += number(row.n); });
    return total;
  }
  function masteryForSubject(mastery, subjectName) {
    var courses = (mastery && mastery.courses) || [];
    for (var i = 0; i < courses.length; i += 1) if (courses[i].name === subjectName) return courses[i];
    return null;
  }
  function renderHome() {
    var data = state.home, index = data.index || {}, mastery = data.mastery || {}, exams = (data.exams && data.exams.exams) || [];
    var years = index.years || [], entries = index.entries || [];
    var verified = entries.filter(function (entry) { return entry.verification === 'verified_index'; }).length;
    var poolCount = poolTotal(data.pool);
    var reviewList = (data.review && data.review.questions) || [];
    var courseCount = 0, nodeCount = 0, attemptedTotal = 0;
    var subjectCourseIds = SUBJECTS.map(function (subject) { return subject.id; });
    (mastery.courses || []).forEach(function (course) {
      // This card describes the four 408 subjects; unrelated courses (database,
      // machine-learning, ...) must not be aggregated into the 408 counters.
      if (subjectCourseIds.indexOf(course.courseId || course.id) < 0) return;
      courseCount += number(course.questionCount);
      nodeCount += (course.nodes || []).length;
      attemptedTotal += number(course.attempted);
    });
    var examOnly = Math.max(0, poolCount - courseCount);
    var pastPapers = (data.past && data.past.papers) || [];
    var pastPaperCount = pastPapers.length;
    var realQuestionCount = pastPapers.reduce(function (sum, item) { return sum + number(item.questionCount); }, 0);
    var baseCourseCount = Math.max(0, courseCount - realQuestionCount);
    var submitted = exams.filter(function (exam) { return exam.status === 'submitted'; });
    var running = exams.filter(function (exam) { return exam.status === 'running'; });
    var ready = exams.filter(function (exam) { return exam.status === 'ready'; });

    var totalAnswerable = examOnly + baseCourseCount + realQuestionCount;
    var overallPct = totalAnswerable ? Math.round((attemptedTotal / totalAnswerable) * 1000) / 10 : 0;
    var avgScore = submitted.length
      ? (submitted.reduce(function (sum, ex) { return sum + number(ex.score); }, 0) / submitted.length).toFixed(1) + ' 分'
      : '—';
    var realSubmittedCount = submitted.filter(function (ex) { return ex.mode === 'past_paper' || ex.mode === 'past_exam' || ex.exam_year; }).length;
    var statusText = attemptedTotal === 0 ? '尚未开始' : (reviewList.length > 10 ? '需重点巩固' : (attemptedTotal >= 100 ? '稳步推进' : '初阶起步'));

    // Exam countdown stored locally per browser (default: upcoming Dec 19)
    var targetDateKey = 'xingtu-408-target-date';
    var savedDate = '';
    try { savedDate = localStorage.getItem(targetDateKey) || ''; } catch (err) {}
    if (!/^\d{4}-\d{2}-\d{2}$/.test(savedDate)) {
      var nowD = new Date();
      var y = nowD.getFullYear();
      var cand = new Date(y, 11, 19);
      if (cand.getTime() <= nowD.getTime()) cand = new Date(y + 1, 11, 19);
      savedDate = cand.getFullYear() + '-' + String(cand.getMonth() + 1).padStart(2, '0') + '-' + String(cand.getDate()).padStart(2, '0');
    }
    var diffDays = Math.max(0, Math.ceil((new Date(savedDate + 'T00:00:00').getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000));

    var progressHtml = SUBJECTS.map(function (subject) {
      var course = masteryForSubject(mastery, subject.name);
      var meta = subjectMeta[subject.name] || { icon: 'menu_book', tone: 'blue' };
      var courseId = course ? (course.courseId || course.id || '') : '';
      var href = courseId ? '#space/exam408/special/' + encodeURIComponent(courseId) : ROUTES.special;
      var attempted = course ? number(course.attempted) : 0;
      var qCount = course ? number(course.questionCount) : 0;
      var attemptRatio = course ? pct(attempted, qCount) : 0;
      var wrongRate = course && attempted > 0 && course.accuracy != null
        ? Math.max(0, Math.round((1 - number(course.accuracy)) * 1000) / 10)
        : null;
      var seenWeak = {};
      var subWrong = reviewList.filter(function (item) {
        return (item.courseId && courseId && item.courseId === courseId) || item.subject === subject.name;
      }).map(function (item) { return item.nodeTitle || item.topic; }).filter(function (t) {
        if (!t || seenWeak[t]) return false;
        seenWeak[t] = true;
        return true;
      }).slice(0, 2);
      var metaFoot = wrongRate !== null
        ? ('<span class="e4-wrong-pill">错题率 ' + wrongRate + '%</span>' + (subWrong.length ? '<span class="e4-weak-inline">薄弱点：' + escapeHtml(subWrong.join('、')) + '</span>' : ''))
        : '<span class="e4-meta">尚未开始练习</span>';
      var starPct = Math.max(2, Math.min(99, attemptRatio));
      var starBar = '<div class="e4-star-track" role="progressbar" aria-valuenow="' + attemptRatio + '" aria-valuemin="0" aria-valuemax="100">' +
        '<div class="e4-star-fill e4-fill-' + meta.tone + '" style="width:' + attemptRatio + '%"></div>' +
        (attemptRatio > 0 ? '<span class="e4-star-tip" style="left:' + starPct + '%" aria-hidden="true">✦</span>' : '') +
      '</div>';
      return '<div class="e4-wb-subject">' +
        '<div class="e4-wb-subject-main">' +
          '<div class="e4-wb-subject-head">' +
            '<span class="e4-prog-icon e4-tone-' + meta.tone + ' material-symbols-outlined" aria-hidden="true">' + meta.icon + '</span>' +
            '<span class="e4-progress-name">' + escapeHtml(subject.name) + '</span>' +
            '<span class="e4-wb-ratio">' + (attempted ? (attemptRatio + '% ') : '') + '<small>(' + attempted + '/' + qCount + ' 题)</small></span>' +
          '</div>' +
          '<div class="e4-prog-track">' + starBar + '</div>' +
          '<div class="e4-wb-subject-foot">' + metaFoot + '</div>' +
        '</div>' +
        '<a class="e4-prog-btn" href="' + href + '">' + (attempted ? '继续刷题 →' : '去练习 →') + '</a>' +
      '</div>';
    }).join('');

    var coreEntries = [
      { href: ROUTES.papers, icon: 'edit_note', title: '全真模拟考试', desc: '47 题 · 150 分 · 180 分钟标准考场', cta: ready.length ? '继续开考' : '进入模考' },
      { href: ROUTES.years, icon: 'history_edu', title: '历年真题库', desc: (years.length ? years[0] + '–' + years[years.length - 1] + ' ' : '') + '按年份专项查阅', cta: '浏览真题' },
      { href: ROUTES.special, icon: 'account_tree', title: '考点专项练习', desc: nodeCount + ' 个考点逐章突破，即做即判', cta: '开始练习' },
      { href: ROUTES.analysis, icon: 'insights', title: '学情诊断分析', desc: '定位薄弱考点与复习建议', cta: '查看报告' }
    ];
    var coreGridHtml = coreEntries.map(function (item) {
      return '<a class="e4-wb-entry" href="' + item.href + '">' +
        '<div class="e4-wb-entry-head"><span class="material-symbols-outlined" aria-hidden="true">' + item.icon + '</span><strong>' + escapeHtml(item.title) + '</strong></div>' +
        '<p>' + escapeHtml(item.desc) + '</p>' +
        '<span class="e4-wb-entry-cta">' + escapeHtml(item.cta) + '</span></a>';
    }).join('');

    function paperDisplayName(exam) {
      if (exam.exam_year) return exam.exam_year + ' 年 408 真题卷';
      if (exam.mode === 'past_exam' || exam.mode === 'past_paper') {
        var yr = String(exam.id || '').match(/20\d{2}/);
        return yr ? (yr[0] + ' 年 408 真题卷') : ('408 真题卷 · ' + shortId(exam.id));
      }
      if (exam.mode === 'ai_original') return '408 AI 原创模拟卷';
      return '408 标准模拟卷';
    }
    var recent = exams.slice(0, 4);
    var recentHtml = recent.length ? '<ul class="e4-wb-recent-list">' + recent.map(function (exam) {
      var label = paperDisplayName(exam);
      var action = exam.status === 'submitted' ? '查看报告' : (exam.status === 'running' ? '继续考试' : (exam.status === 'ready' ? '进入考试' : '已隔离'));
      var href = exam.status === 'submitted' ? '#space/exam408/report/' + encodeURIComponent(exam.id) : '#space/exam408/paper/' + encodeURIComponent(exam.id);
      var score = exam.status === 'submitted' && exam.score != null ? number(exam.score) + ' 分' : paperStatusLabel(exam.status);
      return '<li class="e4-wb-recent-row"><span class="e4-wb-recent-title">' + escapeHtml(label) + '</span><span class="e4-wb-recent-score">' + escapeHtml(score) + '</span><span class="e4-meta">' + escapeHtml(fmtDateTime(exam.submitted_at || exam.created_at).slice(5, 16)) + '</span><a class="e4-list-link" href="' + href + '">' + action + ' →</a></li>';
    }).join('') + '</ul>' : '<div class="e4-wb-empty-inline"><p>还没有模考记录，完成首套全真模拟后成绩将显示在这里。</p><a class="e4-prog-btn" href="' + ROUTES.papers + '">进入模拟考试 →</a></div>';

    var runningExam = running[0] || null;
    var resumeBannerHtml = runningExam
      ? '<a class="e4-wb-resume" href="#space/exam408/paper/' + encodeURIComponent(runningExam.id) + '"><div><span class="e4-wb-resume-tag">继续上次学习</span><strong>' + escapeHtml(paperDisplayName(runningExam)) + '</strong></div><span class="e4-btn e4-btn-primary">继续练习 →</span></a>'
      : '';

    rt.target.innerHTML = '<div class="e4-root e4-overview-v2 e4-wb-v3">' +
      '<header class="e4-wb-top">' +
        '<div class="e4-wb-top-left">' +
          '<div class="e4-wb-head-main">' +
            '<h1>408 考研工作台</h1>' +
          '</div>' +
          '<div class="e4-wb-kpi-inline">' +
            '<div class="e4-wb-kpi"><span>总进度</span><div class="e4-wb-kpi-val"><b>' + attemptedTotal + ' / ' + totalAnswerable.toLocaleString('en-US') + ' 题</b><small>(' + overallPct + '%)</small></div></div>' +
            '<div class="e4-wb-kpi"><span>历年真题</span><div class="e4-wb-kpi-val"><b>' + realSubmittedCount + ' / ' + pastPaperCount + ' 套</b></div></div>' +
            '<div class="e4-wb-kpi"><span>错题待复习</span><div class="e4-wb-kpi-val"><b class="' + (reviewList.length ? 'is-rose' : '') + '">' + reviewList.length + ' 题</b></div></div>' +
            '<div class="e4-wb-kpi"><span>模考均分</span><div class="e4-wb-kpi-val"><b>' + escapeHtml(avgScore) + '</b></div></div>' +
            '<div class="e4-wb-kpi"><span>备考状态</span><div class="e4-wb-kpi-val"><b>' + escapeHtml(statusText) + '</b></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="e4-countdown-card" title="点击日期可修改目标初试日">' +
          '<span class="e4-countdown-label">距初试倒计时</span>' +
          '<div class="e4-countdown-num"><strong data-e4-cd-days>' + diffDays + '</strong><span>天</span></div>' +
          '<input type="date" class="e4-countdown-input" data-e4-cd-input value="' + escapeHtml(savedDate) + '" aria-label="目标初试日期">' +
        '</div>' +
      '</header>' +
      resumeBannerHtml +
      '<div class="e4-wb-grid">' +
        '<section class="e4-panel e4-progress-panel"><div class="e4-panel-head"><h2>四科备考进度与核心考点</h2></div>' +
          '<div class="e4-progress-list">' + progressHtml + '</div>' +
        '</section>' +
        '<aside class="e4-wb-side">' +
          '<section class="e4-panel"><div class="e4-panel-head"><h2>核心功能区</h2></div><div class="e4-wb-entries">' + coreGridHtml + '</div></section>' +
          '<section class="e4-panel e4-recent-panel"><div class="e4-panel-head"><h2>最近模考记录</h2>' + (recent.length ? '<a class="e4-list-link" href="' + ROUTES.papers + '">全部试卷</a>' : '') + '</div>' + recentHtml + '</section>' +
        '</aside>' +
      '</div></div>';

    rt.target.querySelectorAll('.e4-wb-resume, .e4-countdown-card').forEach(function (card) {
      card.addEventListener('pointermove', function (event) {
        var rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        card.style.setProperty('--spot-x', (event.clientX - rect.left).toFixed(1) + 'px');
        card.style.setProperty('--spot-y', (event.clientY - rect.top).toFixed(1) + 'px');
      });
    });

    var cdInput = rt.target.querySelector('[data-e4-cd-input]');
    var cdDays = rt.target.querySelector('[data-e4-cd-days]');
    if (cdInput && cdDays) {
      cdInput.addEventListener('change', function () {
        var val = cdInput.value;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return;
        try { localStorage.setItem(targetDateKey, val); } catch (err) {}
        var d = Math.max(0, Math.ceil((new Date(val + 'T00:00:00').getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000));
        cdDays.textContent = String(d);
      });
    }
  }
  function shortId(id) { return String(id || '').replace(/^paper-/, '').slice(0, 10) + '…'; }
  function paperStatusLabel(status) {
    return { ready: '未开考', running: '进行中', submitted: '已交卷', quarantined: '已隔离', superseded: '已归档' }[status] || status || '未知';
  }
  function paperStatusTone(status) {
    return { ready: 'info', running: 'warn', submitted: 'ok', quarantined: 'red' }[status] || '';
  }

  /* ------------------------------------------------- modular sub-views */
  var _e4Ctx = {
    REVIEW_CAUSE_LABEL: REVIEW_CAUSE_LABEL,
    REVIEW_STATUS_LABEL: REVIEW_STATUS_LABEL,
    ROUTES: ROUTES,
    SUBJECTS: SUBJECTS,
    TYPE_LABEL: TYPE_LABEL,
    api: api,
    apiGet: apiGet,
    chip: chip,
    emptyState: emptyState,
    enterSitting: enterSitting,
    escapeHtml: escapeHtml,
    fmtClock: fmtClock,
    fmtDateTime: fmtDateTime,
    fmtWallClock: fmtWallClock,
    friendlyError: friendlyError,
    guard: guard,
    inlineText: inlineText,
    isShortType: isShortType,
    leaveSitting: leaveSitting,
    linkButton: linkButton,
    metric: metric,
    number: number,
    openReportRoute: openReportRoute,
    pad2: pad2,
    pageHead: pageHead,
    paperStatusLabel: paperStatusLabel,
    paperStatusTone: paperStatusTone,
    pct: pct,
    postJson: postJson,
    progressBar: progressBar,
    proseHtml: proseHtml,
    rawJson: rawJson,
    renderFailure: renderFailure,
    replaceHash: replaceHash,
    rt: rt,
    setLoading: setLoading,
    shortId: shortId,
    state: state,
    stopExamClock: stopExamClock,
    subjectByCourse: subjectByCourse,
    subjectNameOfCourse: subjectNameOfCourse,
    toast: toast,
    typeLabel: typeLabel,
    uuid: uuid,
    openPaperRoute: function () { return _examMod.openPaperRoute.apply(null, arguments); },
    examListRoute: function () { return _pastMod.examListRoute.apply(null, arguments); },
    pastRoute: function () { return _pastMod.pastRoute.apply(null, arguments); },
    rangeLabel: function () { return _pastMod.rangeLabel.apply(null, arguments); },
    reportRoute: function () { return _pastMod.reportRoute.apply(null, arguments); },
    trashIcon: function () { return _pastMod.trashIcon.apply(null, arguments); }
  };
  var _pastMod = root.__XingtuExam408Past(_e4Ctx);
  var _specMod = root.__XingtuExam408Special(_e4Ctx);
  var _examMod = root.__XingtuExam408Exam(_e4Ctx);
  var pastRoute = _pastMod.pastRoute, examListRoute = _pastMod.examListRoute, reportRoute = _pastMod.reportRoute, rangeLabel = _pastMod.rangeLabel, trashIcon = _pastMod.trashIcon, openYearsRoute = _pastMod.openYearsRoute, openPastRecords = _pastMod.openPastRecords, openYearRoute = _pastMod.openYearRoute;
  var clearDrillEffects = _specMod.clearDrillEffects, handleSpecialKeydown = _specMod.handleSpecialKeydown, openSpecialRoute = _specMod.openSpecialRoute;
  var aiState = _examMod.aiState, handleSittingKeydown = _examMod.handleSittingKeydown, openPaperRoute = _examMod.openPaperRoute, openPapersRoute = _examMod.openPapersRoute, stopAiPolling = _examMod.stopAiPolling;

  /* ------------------------------------------------------------ 5. 考试报告 */
  function openReportRoute(paperId, year) {
    rt.currentRetry = function () { openReportRoute(paperId, year); };
    var token = ++rt.seq;
    setLoading('正在读取考试报告…');
    Promise.all([
      apiGet('/api/learning/space/catalog/exams/' + encodeURIComponent(paperId) + '/report'),
      apiGet('/api/learning/space/catalog/review').catch(function () { return { questions: [] }; }),
      apiGet('/api/learning/space/catalog/exams').catch(function () { return { exams: [] }; })
    ]).then(function (values) {
      if (!guard(token)) return;
      var paper = values[0].paper;
      if (year && (paper.mode !== 'past_exam' || String(paper.exam_year) !== year)) throw new Error('试卷与年份不符');
      if (!year && paper.mode === 'past_exam') replaceHash(reportRoute(paper).slice(1));
      state.report = { paper: values[0].paper, review: values[1], exams: values[2].exams || [] };
      renderReport();
    }).catch(function (error) { if (guard(token)) renderFailure(error.message); });
  }
  function scoringModeInfo(result) {
    var mode = result.scoringMode;
    if (mode === 'ai-assisted-reference') return { label: 'AI 参考评分', tone: 'violet', note: '综合题分数来自 AI 参考评分，仅供练习参考，不代表官方成绩。' };
    if (mode === 'self-assessment') return { label: '自评', tone: 'blue', note: '综合题分数来自交卷时的自评，仅供练习参考。' };
    if (mode === 'timeout-settlement') return { label: '超时结算', tone: 'warn', note: '截止后交卷：只结算截止前保存的草稿，截止后的作答不计分。' };
    if (!mode) return { label: '未记录评分方式（历史试卷）', tone: 'muted', note: '该卷生成于当前计分格式之前；报告不补造评分方式或 AI 诊断。' };
    return { label: '综合题待评', tone: 'warn', note: '综合题尚未评分，总分只包含客观题；不虚构综合题得分。' };
  }
  function renderReport() {
    var paper = state.report.paper || {};
    var result = paper.result || {};
    var questions = paper.questions || [];
    var answers = paper.answers || {};
    var reviewMap = {};
    ((state.report.review && state.report.review.questions) || []).forEach(function (item) { reviewMap[item.questionId] = item; });
    var modeInfo = scoringModeInfo(result);
    var subjectStats = result.subjectStats || {};
    var results = result.questions || [];
    var resultMap = {};
    results.forEach(function (item) { resultMap[item.questionId] = item; });
    var lost = results.filter(function (item) {
      return item.status === 'pending' || item.correct === false || number(item.score) < number(item.points);
    }).sort(function (a, b) { return number(a.position) - number(b.position); });
    var pending = results.filter(function (item) { return item.status === 'pending'; });
    var pendingPoints = pending.reduce(function (sum, item) { return sum + number(item.points); }, 0);
    if (result.pendingPoints != null) pendingPoints = number(result.pendingPoints);
    var correctCount = results.filter(function (item) { return item.correct === true; }).length;
    var objectiveQuestions = results.filter(function (item) { return item.type === 'single'; });
    var shortQuestions = results.filter(function (item) { return isShortType(item.type); });
    var subjectRows = SUBJECTS.map(function (subject) {
      var stats = subjectStats[subject.name] || { score: 0, maxScore: 0, pending: 0, pendingPoints: 0, questionCount: 0 };
      return '<div class="e4-subject-row"><div class="e4-subject-top"><span>' + escapeHtml(subject.name) + '</span>' +
        '<span class="e4-meta">' + number(stats.score) + ' / ' + number(stats.maxScore) + ' 分' +
        (number(stats.pending) ? ' · ' + number(stats.pending) + ' 题待评（' + number(stats.pendingPoints) + ' 分）' : '') + '</span></div>' +
        progressBar(pct(stats.score, stats.maxScore)) + '</div>';
    }).join('');
    function questionOf(questionId) {
      for (var i = 0; i < questions.length; i += 1) if (questions[i].questionId === questionId) return questions[i];
      return null;
    }
    function answerOf(questionId) { return answers[questionId] || null; }
    function optionText(question, value) {
      var list = (question && question.body && question.body.options) || [];
      return list[value] != null ? String.fromCharCode(65 + value) + '. ' + inlineText(list[value]) : escapeHtml(String(value));
    }
    function formatStudentAnswer(item, question) {
      // result.questions[].answer 是学生作答；paper.answers[].answer 才是参考答案，不能混用。
      var given = item.answer;
      if (given == null) return '未作答';
      if (item.type === 'single') return optionText(question, given);
      if (given && typeof given === 'object') {
        var parts = ((question && question.body && question.body.parts) || []);
        return Object.keys(given).map(function (key) {
          var part = null;
          for (var i = 0; i < parts.length; i += 1) if (parts[i].id === key) part = parts[i];
          return '<span class="e4-answer-part"><b>' + escapeHtml(part ? part.label : key) + '：</b>' + escapeHtml(String(given[key] || '（空）')) + '</span>';
        }).join('');
      }
      return escapeHtml(String(given));
    }
    function referenceAnswer(item, question) {
      var answer = answerOf(item.questionId);
      var rubric = (answer.rubric || []).filter(function (part) { return part.reference; });
      if (answer.answer == null && !rubric.length) return '暂无参考答案';
      if (item.type === 'single') return optionText(question, answer.answer);
      if (rubric.length) {
        return rubric.map(function (part) {
          return '<span class="e4-answer-part"><b>' + escapeHtml(part.label || part.id) + '（' + number(part.points) + ' 分）：</b>' + escapeHtml(String(part.reference || '')) + '</span>';
        }).join('');
      }
      if (answer.answer && typeof answer.answer === 'object') {
        return Object.keys(answer.answer).map(function (key) { return escapeHtml(key + '：' + answer.answer[key]); }).join('；');
      }
      return escapeHtml(String(answer.answer));
    }
    var isMockPaper = paper.mode === 'standard' || paper.mode === 'ai_original';
    var isPast = paper.mode === 'past_exam';
    var reviewed = isMockPaper || isPast ? results.slice().sort(function (a, b) { return number(a.position) - number(b.position); }) : lost;
    var lossHtml = reviewed.length ? reviewed.map(function (item) {
      var question = questionOf(item.questionId);
      var review = reviewMap[item.questionId] || {};
      var subjectName = item.subject || (question && question.body && question.body.subject) || '';
      var statusChip;
      if (item.status === 'pending') statusChip = chip('待评', 'warn');
      else if (item.status === 'ai-assisted-reference') statusChip = chip('AI 参考评分', 'violet');
      else if (item.answer == null) statusChip = chip('未作答', 'muted');
      else if (item.correct === true) statusChip = chip('答对', 'ok');
      else if (item.correct === false) statusChip = chip('答错', 'red');
      else if (number(item.score) === number(item.points)) statusChip = chip('满分', 'ok');
      else statusChip = chip('失分', 'warn');
      var reviewSubject = review.courseId ? subjectNameOfCourse(review.courseId) : subjectName;
      var graphSubject = courseBySubject(reviewSubject) || courseBySubject(subjectName);
      var nodeLink = '';
      if (graphSubject) {
        nodeLink = '<a class="e4-btn e4-btn-small" href="#space/learn/' + encodeURIComponent(graphSubject.id) + '/graph' + (review.nodeId ? '/' + encodeURIComponent(review.nodeId) : '') + '">知识点复习' +
          (review.nodeTitle ? ' · ' + escapeHtml(review.nodeTitle) : ' · ' + escapeHtml(graphSubject.name) + '图谱') + '</a>';
        nodeLink += '<a class="e4-btn e4-btn-small" href="' + ROUTES.special + (review.nodeId ? '/' + encodeURIComponent(graphSubject.id) + '/' + encodeURIComponent(review.nodeId) : '') + '">专项复练</a>';
      }
      return '<details class="e4-loss"><summary><span class="e4-loss-pos">第 ' + number(item.position) + ' 题</span>' +
        '<span class="e4-loss-subject">' + escapeHtml(subjectName) + ' · ' + escapeHtml(typeLabel(item.type)) + '</span>' +
        statusChip + '<span class="e4-loss-score">' + number(item.score) + ' / ' + number(item.points) + ' 分</span></summary>' +
        '<div class="e4-loss-body"><div class="e4-loss-prompt">' + proseHtml(question && question.body ? question.body.prompt : '') + '</div>' +
        ((question && question.body && question.body.options) ? '<div class="e4-options">' + question.body.options.map(function (text, index) {
          var reference = answerOf(item.questionId);
          var isReference = !!(reference && typeof reference.answer === 'number' && reference.answer === index);
          var isStudentWrong = item.answer != null && item.correct === false && Number(item.answer) === index;
          return '<div class="e4-option' + (isReference ? ' is-correct' : '') + (isStudentWrong ? ' is-wrong' : '') + '"><span class="e4-option-key">' + String.fromCharCode(65 + index) + '</span><span class="e4-option-text">' + inlineText(text) + '</span>' +
            (isReference ? '<span class="e4-chip e4-chip-ok">参考答案</span>' : '') + '</div>';
        }).join('') + '</div>' : '') +
        '<div class="e4-loss-answers"><div><h4>你的作答</h4><p>' + formatStudentAnswer(item, question) + '</p></div>' +
        '<div><h4>参考答案</h4><p>' + referenceAnswer(item, question) + '</p></div></div>' +
        (review.explanation ? '<div class="e4-feedback"><strong>解析</strong>' + proseHtml(review.explanation) + '</div>' : '<p class="e4-meta">解析来自题库解析接口；本题未返回解析时如实显示为空。</p>') +
        '<div class="e4-inline-actions">' + nodeLink + '</div></div></details>';
    }).join('') : emptyState('verified', '没有失分题目', '本次考试客观题全部正确，或综合题已评分且满分。', '');
    var subjectLost = {};
    lost.forEach(function (item) {
      var key = item.subject || '其他';
      subjectLost[key] = (subjectLost[key] || 0) + (number(item.points) - number(item.score));
    });
    var priority = Object.keys(subjectLost).sort(function (a, b) { return subjectLost[b] - subjectLost[a]; }).slice(0, 4);
    var priorityHtml = priority.length ? priority.map(function (subjectName) {
      var subject = courseBySubject(subjectName);
      return '<div class="e4-priority-row"><div><span class="e4-list-title">' + escapeHtml(subjectName) + '</span>' +
        '<span class="e4-meta">失分 ' + subjectLost[subjectName] + ' 分</span></div>' +
        (subject ? '<a class="e4-list-link" href="' + ROUTES.special + '/' + encodeURIComponent(subject.id) + '">专项复练 →</a>' : '') + '</div>';
    }).join('') : '<p class="e4-meta">本次没有失分记录。</p>';
    var aiState = result.scoringMode === 'ai-assisted-reference'
      ? chip('已完成（参考）', 'violet') + '<p class="e4-meta">综合题分数来自 AI 参考评分：' + number(result.aiModelCalls) + ' 次模型调用，仅作参考。</p>'
      : chip('未发起', 'muted') + '<p class="e4-meta">本报告未自动调用 AI 参考评分；综合题显示为待评，不虚构分数。可选触发会消耗真实模型调用。</p>';
    if (paper.mode === 'past_exam' && result && result.scoringMode !== 'ai-assisted-reference') {
      aiState += '<button type="button" class="e4-btn e4-btn-small" data-e4-ai-score>AI 参考评分（综合题）</button><p class="e4-meta">可选：对 7 道综合题按评分点调用真实模型给出参考分，仅供练习参考。</p>';
    }
    rt.target.innerHTML = '<div class="e4-root">' +
      pageHead(isPast ? {
        title: paper.exam_year + ' 年真题 · 试卷回顾',
        back: { href: examListRoute(paper), label: '做题记录' },
        actions: linkButton(pastRoute(paper.exam_year, 'practice'), '逐题查看')
      } : {
        eyebrow: 'EXAM REPORT · ' + escapeHtml(shortId(paper.id)),
        title: paper.title || '考试分析报告',
        back: isMockPaper ? { href: ROUTES.papers, label: '模拟考试列表' } : { href: ROUTES.home, label: '备考中心' },
        sub: '试卷 ' + escapeHtml(paper.id) + ' · ' + questions.length + ' 题 / ' + number(paper.total_score) + ' 分 / ' + number(paper.duration_minutes) + ' 分钟' +
          (paper.blueprintVersion ? ' · 蓝图 v' + escapeHtml(paper.blueprintVersion) : '') +
          '。真实得分、待评状态、四科分布与逐题失分；不虚构 AI 诊断，复习入口指向真实考点。',
        actions: linkButton(ROUTES.papers, '再做一套') + linkButton(ROUTES.special, '考点专项')
      }) +
      '<section class="e4-score-hero">' +
        '<div class="e4-score-main"><span class="e4-meta">本次成绩</span><div class="e4-score-big">' + number(result.score) + '<small>/ ' + number(result.maxScore != null ? result.maxScore : paper.total_score) + '</small></div>' +
          '<div class="e4-score-meta"><span>' + escapeHtml(modeInfo.label) + '</span><span>交卷 ' + escapeHtml(fmtDateTime(result.submittedAt || paper.submitted_at)) + '</span>' +
          (result.secondsUsed != null ? '<span>用时 ' + fmtClock(result.secondsUsed) + '</span>' : '') + '</div></div>' +
        '<div class="e4-score-cells">' +
          '<div class="e4-score-cell"><span>客观题</span><b>' + number(result.objectiveScore) + ' / ' + number(objectiveQuestions.reduce(function (sum, item) { return sum + number(item.points); }, 0)) + '</b><small>答对 ' + correctCount + ' 题</small></div>' +
          '<div class="e4-score-cell"><span>综合题</span><b>' + (number(result.subjectiveScore) ? number(result.subjectiveScore) : '待评') + ' / ' + number(shortQuestions.reduce(function (sum, item) { return sum + number(item.points); }, 0)) + '</b><small>' + (pendingPoints ? '待评 ' + pendingPoints + ' 分' : '已评分') + '</small></div>' +
          '<div class="e4-score-cell"><span>评分方式</span><b class="e4-score-mode">' + escapeHtml(modeInfo.label) + '</b><small>' + (paper.mode === 'ai_original' ? 'AI 原创卷' : paper.mode === 'past_exam' ? '历年真题' : '标准模拟卷') + '</small></div>' +
        '</div>' +
      '</section>' +
      '<div class="e4-report-grid">' +
        '<section class="e4-panel"><div class="e4-panel-head"><h2>四科得分</h2><span class="e4-meta">按真实快照的科目统计</span></div>' + subjectRows +
          '<p class="e4-footnote">' + escapeHtml(modeInfo.note) + '</p></section>' +
        '<aside class="e4-panel"><div class="e4-panel-head"><h2>AI 参考评分</h2></div>' + aiState + '</aside>' +
      '</div>' +
      '<section class="e4-panel"><div class="e4-panel-head"><h2>' + (isMockPaper || isPast ? '逐题回顾' : '逐题失分') +
        '</h2><span class="e4-meta">' + lost.length + ' 题需复核 · 共 ' + results.length + ' 题</span></div>' +
        '<div class="e4-loss-list">' + lossHtml + '</div></section>' +
      (isPast ? '<div class="e4-inline-actions">' + linkButton(examListRoute(paper), '返回做题记录') + '</div>' :
      '<div class="e4-report-grid">' +
        '<section class="e4-panel"><div class="e4-panel-head"><h2>优先复习</h2><span class="e4-meta">按失分科目聚合</span></div>' + priorityHtml + '</section>' +
        '<aside class="e4-panel"><div class="e4-panel-head"><h2>下一步</h2></div>' +
          '<p class="e4-meta">用考点专项针对失分科目训练，或再做一套模拟卷检验。所有复习入口都指向真实课程图谱与考点。</p>' +
          '<div class="e4-inline-actions"><a class="e4-btn e4-btn-primary" href="' + ROUTES.papers + '">再做一套</a><a class="e4-btn" href="' + ROUTES.analysis + '">查看学情</a></div></aside>' +
      '</div>') + '</div>';
    var aiButton = rt.target.querySelector('[data-e4-ai-score]');
    if (aiButton) aiButton.onclick = function () {
      aiButton.disabled = true; aiButton.textContent = 'AI 评分中…（真实模型调用）';
      postJson('/api/learning/space/catalog/exams/' + encodeURIComponent(paper.id) + '/ai-score', {}).then(function () {
        openReportRoute(paper.id);
      }).catch(function (error) {
        aiButton.disabled = false; aiButton.textContent = 'AI 参考评分（综合题）';
        toast(error.message || 'AI 评分失败');
      });
    };
  }

  /* ------------------------------------------------------------ 6. 学情分析 */
  function openAnalysisRoute() {
    rt.currentRetry = openAnalysisRoute;
    var token = ++rt.seq;
    setLoading('正在汇总真实作答与试卷记录…');
    Promise.all([
      apiGet('/api/learning/space/catalog/mastery'),
      apiGet('/api/learning/space/catalog/review').catch(function () { return { questions: [], count: 0 }; }),
      apiGet('/api/learning/space/catalog/exams')
    ]).then(function (values) {
      if (!guard(token)) return;
      state.analysis = { mastery: values[0], review: values[1], exams: values[2].exams || [] };
      renderAnalysis();
    }).catch(function (error) { if (guard(token)) renderFailure(error.message); });
  }
  function plainPromptPreview(raw, maxLen) {
    var text = String(raw || '')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<\/?(?:br|p|div|li|tr|h[1-6]|blockquote)\b[^>]*>/gi, ' ')
      .replace(/<\/?(?:span|strong|em|b|i|u|code|pre|sub|sup|ul|ol|table|thead|tbody|th|td|hr|img|a)\b[^>]*>/gi, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();
    var limit = maxLen || 110;
    return text.length > limit ? text.slice(0, limit) + '…' : text;
  }
  function formatAnalysisExamTitle(exam, mockIndex) {
    var rawTitle = String((exam && (exam.title || exam.name)) || '').trim();
    if (rawTitle && !/[a-z0-9]+-[a-z0-9-]+/i.test(rawTitle)) return rawTitle;
    var yr = (exam && exam.exam_year) || (String((exam && exam.id) || '').match(/(?:^|[^0-9])(20\d{2})(?:[^0-9]|$)/) || [])[1];
    if (yr && (exam.exam_year || exam.mode === 'past_exam' || exam.mode === 'past_paper' || /^past-/i.test(String(exam.id || '')))) {
      return yr + ' 年真题';
    }
    return '模拟卷 ' + mockIndex;
  }
  function renderAnalysis() {
    var data = state.analysis || {};
    var mastery = data.mastery || {}, review = data.review || {}, exams = data.exams || [];
    var courses = mastery.courses || [];
    var reviewList = review.questions || [];
    var submitted = exams.filter(function (exam) { return exam.status === 'submitted' && exam.score != null; });
    var running = exams.filter(function (exam) { return exam.status === 'running'; });
    var average = submitted.length ? Math.round(submitted.reduce(function (sum, exam) { return sum + number(exam.score); }, 0) / submitted.length) : null;
    var best = submitted.length ? Math.max.apply(null, submitted.map(function (exam) { return number(exam.score); })) : null;
    var attemptedTotal = courses.reduce(function (sum, course) { return sum + number(course.attempted); }, 0);
    var courseCards = SUBJECTS.map(function (subject) {
      var course = null;
      for (var i = 0; i < courses.length; i += 1) if (courses[i].name === subject.name) course = courses[i];
      if (!course) {
        return '<div class="e4-subject-card"><div class="e4-subject-top"><span>' + escapeHtml(subject.name) + '</span>' + chip('课程未发布', 'muted') + '</div>' +
          '<p class="e4-meta">暂无课程数据</p></div>';
      }
      var weak = (course.nodes || []).filter(function (node) { return number(node.attempted) > number(node.mastered); })
        .sort(function (a, b) { return (number(b.attempted) - number(b.mastered)) - (number(a.attempted) - number(a.mastered)); }).slice(0, 4);
      return '<div class="e4-subject-card"><div class="e4-subject-top"><span>' + escapeHtml(subject.name) + '</span>' +
        '<span class="e4-meta">' + (course.attempted ? '正确率 ' + Math.round(number(course.accuracy) * 100) + '%' : '未学习') + '</span></div>' +
        progressBar(pct(course.attempted, course.questionCount)) +
        '<p class="e4-meta">已答 ' + number(course.attempted) + ' / ' + number(course.questionCount) + ' 题 · 掌握 ' + number(course.mastered) + ' 题</p>' +
        (weak.length ? '<div class="e4-weak-list">' + weak.map(function (node) {
          return '<a class="e4-weak-row" href="#space/exam408/special/' + encodeURIComponent(subject.id) + '/' + encodeURIComponent(node.nodeId) + '">' +
            '<span>' + escapeHtml(node.title) + '</span><small>已答 ' + number(node.attempted) + ' · 掌握 ' + number(node.mastered) + '</small></a>';
        }).join('') + '</div>' : '<p class="e4-meta e4-weak-empty">暂无待巩固考点。</p>') +
        '<div class="e4-subject-links"><a class="e4-list-link" href="#space/learn/' + encodeURIComponent(subject.id) + '/graph">知识图谱</a>' +
        '<a class="e4-list-link" href="' + ROUTES.special + '/' + encodeURIComponent(subject.id) + '">专项练习</a></div></div>';
    }).join('');
    var examRows = exams.slice(0, 20);
    var mockSeq = 0;
    var examHtml = examRows.length ? '<ul class="e4-list">' + examRows.map(function (exam) {
      var isPast = Boolean(exam.exam_year || exam.mode === 'past_exam' || exam.mode === 'past_paper' || /^past-/i.test(String(exam.id || '')));
      if (!isPast) mockSeq += 1;
      var title = formatAnalysisExamTitle(exam, mockSeq);
      var action = exam.status === 'submitted' ? '查看报告' : (exam.status === 'running' ? '继续考试' : '进入考试');
      var href = exam.status === 'submitted' ? '#space/exam408/report/' + encodeURIComponent(exam.id) : '#space/exam408/paper/' + encodeURIComponent(exam.id);
      var score = exam.score != null ? '得分 ' + number(exam.score) + ' / ' + number(exam.total_score) : paperStatusLabel(exam.status);
      return '<li class="e4-list-row"><div class="e4-list-main"><span class="e4-list-title">' + escapeHtml(title) + '</span>' +
        '<span class="e4-meta">' + escapeHtml(score) + ' · ' + escapeHtml(fmtDateTime(exam.submitted_at || exam.created_at)) + '</span></div>' +
        '<a class="e4-list-link" href="' + href + '">' + action + '</a></li>';
    }).join('') + '</ul>' : emptyState('event_note', '还没有考试记录', '完成一次模拟考试后，这里会显示真实成绩。', '<a class="e4-btn e4-btn-primary" href="' + ROUTES.papers + '">去模拟考试</a>');
    var reviewHtml = reviewList.length ? '<div class="e4-review-list">' + reviewList.slice(0, 30).map(function (item) {
      var subject = item.courseId ? subjectByCourse(item.courseId) : courseBySubject(item.subject || '');
      var href = item.nodeId && item.courseId ? '#space/exam408/special/' + encodeURIComponent(item.courseId) + '/' + encodeURIComponent(item.nodeId) : (subject ? ROUTES.special + '/' + encodeURIComponent(subject.id) : ROUTES.special);
      return '<div class="e4-review-row"><div class="e4-review-main"><span class="e4-list-title">' + escapeHtml(item.nodeTitle || item.topic || '待巩固题') + '</span>' +
        '<span class="e4-meta">' + escapeHtml(subject ? subject.name : '408 题池') + ' · 错 ' + number(item.wrongCount) + ' 次 · 最近 ' + escapeHtml(fmtDate(item.lastAttempt && item.lastAttempt.createdAt)) + '</span>' +
        '<span class="e4-review-prompt">' + escapeHtml(plainPromptPreview(item.prompt, 110)) + '</span></div>' +
        '<a class="e4-list-link" href="' + href + '">去巩固</a></div>';
    }).join('') + '</div>' : emptyState('task_alt', '暂无待巩固错题', '完成练习或考试后，答错的题会在这里按真实记录汇总。', '<a class="e4-btn" href="' + ROUTES.special + '">去考点专项</a>');
    rt.target.innerHTML = '<div class="e4-root">' +
      pageHead({
        eyebrow: 'LEARNING DIAGNOSIS · REAL DATA',
        title: '备考学情分析',
        actions: linkButton(ROUTES.papers, '开始模拟') + linkButton(ROUTES.special, '考点专项') +
          '<a class="e4-drill-hub-back" href="' + ROUTES.home + '"><span aria-hidden="true">←</span> 备考中心</a>'
      }) +
      '<div class="e4-metrics">' +
        metric('已交卷', submitted.length + ' 次', '真实判分报告', 'ok') +
        metric('平均分', average == null ? '—' : average + ' 分', submitted.length ? '最高 ' + best + ' 分' : '暂无交卷记录', 'violet') +
        metric('累计已答', attemptedTotal + ' 题', '课程题真实作答记录', 'blue') +
        metric('待巩固错题', reviewList.length + ' 道', '最近一次作答未掌握', 'red') +
      '</div>' +
      '<section class="e4-panel"><div class="e4-panel-head"><h2>四科画像</h2><span class="e4-meta">按课程与考点统计，未作答不预填</span></div>' +
        '<div class="e4-subject-grid">' + courseCards + '</div></section>' +
      '<div class="e4-analysis-grid">' +
        '<section class="e4-panel e4-analysis-card"><div class="e4-panel-head"><h2>最近考试</h2><a class="e4-list-link" href="' + ROUTES.papers + '">全部</a></div>' +
          '<div class="e4-analysis-scroll">' + examHtml + '</div>' +
          (running.length ? '<p class="e4-footnote">' + running.length + ' 套考试进行中，服务器计时仍在继续。</p>' : '') + '</section>' +
        '<section class="e4-panel e4-analysis-card"><div class="e4-panel-head"><h2>待巩固错题</h2><span class="e4-meta">按最近一次作答</span></div>' +
          '<div class="e4-analysis-scroll">' + reviewHtml + '</div></section>' +
      '</div></div>';
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', handleSpecialKeydown);
    document.addEventListener('keydown', handleSittingKeydown);
  }
  root.XingtuExam408 = { mount: mount, unmount: unmount };
})(typeof globalThis !== 'undefined' ? globalThis : this);
