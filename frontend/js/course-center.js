/* 星途 · 课程中心（R3 重构版）
   页面：课程书架 / 课程主页（概览·知识星轨·章节练习·课程资料）/ 知识点详情弹窗。
   数据全部来自真实 catalog API 与真实作答记录；掌握状态只用已提交作答；
   收藏走 catalog owner 隔离 API（真实表/状态），408 四门课程展示已核验真题索引的 topic 考频（仅元数据）；
   考纲范围（syllabus_mappings 为空）显示明确空态，不伪造数据，不调用付费 AI。
   挂载契约：window.XingtuCourseCenter.mount(el, parts) / unmount()。 */
(function (root) {
  'use strict';
  var esc = root.XingtuRich && root.XingtuRich.escape ? root.XingtuRich.escape : function (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; });
  };
  var TRUSTED_HTML = '<!--xingtu-trusted-html-->';
  var sanitizeTrustedHtml = function (html) {
    return root.XingtuRich && root.XingtuRich.sanitizeTrustedHtml ? root.XingtuRich.sanitizeTrustedHtml(html) : esc(html);
  };
  var trustedHtml = function (value) { var text = String(value == null ? '' : value); return text.indexOf(TRUSTED_HTML) === 0 ? sanitizeTrustedHtml(text.slice(TRUSTED_HTML.length)) : null; };
  var rich = function (value) { var trusted = trustedHtml(value); if (trusted !== null) return trusted; return root.XingtuRich && root.XingtuRich.render ? root.XingtuRich.render(value == null ? '' : value) : esc(value).replace(/\r?\n/g, '<br>'); };
  var richInline = function (value) { var trusted = trustedHtml(value); if (trusted !== null) return trusted; return root.XingtuRich && root.XingtuRich.inline ? root.XingtuRich.inline(value == null ? '' : value) : esc(value); };
  var clip = function (text, limit) { var chars = Array.from(String(text == null ? '' : text)); return chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : chars.join(''); };
  var uid = function () { return 'ccv-' + (root.crypto && root.crypto.randomUUID ? root.crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2)); };
  var percent = function (part, total) { total = Number(total) || 0; return total > 0 ? Math.max(0, Math.min(100, Math.round((Number(part) || 0) * 100 / total))) : 0; };

  var TYPE_LABELS = { single: '单选题', multiple: '多选题', boolean: '判断题', fill: '填空题', short: '简答题', comprehensive: '综合题', code: '编程题' };
  var DIFFICULTY_LABELS = {
    easy: '基础', '简单': '基础', '基础': '基础', '易': '基础',
    medium: '中等', '中等': '中等', '中': '中等', '提高': '中等',
    hard: '困难', '困难': '困难', '较难': '困难', '难': '困难', '进阶': '困难', '综合': '困难', '挑战': '困难'
  };
  var LICENSE_LABELS = { original: '原创', authorized: '已授权', public_domain: '公有领域', cc_by: 'CC BY', cc_by_sa: 'CC BY-SA', index_only: '仅索引/元数据', reference_only: '参考来源', unknown: '许可未知' };
  var SUMMARY_STATUS = { mastered: '已掌握', weak: '待巩固', learning: '学习中', unstarted: '未学习', none: '暂无配题' };

  var S = {
    host: null, mounted: false, token: 0, route: null, lastTimer: 0,
    shelf: null, shelfMeta: null, shelfError: '', shelfLoading: false, shelfSearch: '', shelfFilter: '',
    courseId: '', tab: '', legacyProgress: false, overviewView: 'list',
    course: null, graph: null, progress: null, masteryAll: null, masteryCourse: null, courseError: '', courseLoading: false,
    questions: null, questionsError: '', questionsLoading: false,
    chapterFilter: '', nodeFilter: '', typeFilter: '', choiceView: '', currentQuestionId: '', questionDetail: null, questionLoading: false, questionError: '', attempt: null, submitting: false, submitError: '',
    practiceChapterOpen: {}, practiceChapterPages: {},
    treeOpen: true, auxOpen: false,
    materials: null, materialsLoading: false, materialsError: '',
    nodeModal: null, nodeDetail: null, nodeDetailError: '', nodeTab: 'quick', nodeSources: null, nodeSourcesLoading: false,
    readerNodeId: '', readerDetail: null, readerLoading: false, readerError: '', readerPrefs: null,
    readerMode: 'spread', readerPaper: 'auto', readerDrawer: '', readerTurnDir: '', readerTurnPending: '', readerTurnTimer: 0,
    readerCache: {}, readerPrefetching: {}, readerFlipSession: null,
    readerSources: null, readerSourcesLoading: false, readerSourcesNodeId: '', readerKeydown: null,
    focusNodeRequest: '', pendingPractice: null, resolving: false,
    last: null, starMap: null, programming: null, programmingError: '',
    favorites: [], favoritesAvailable: true, favoriting: false, examFrequency: null
  };
  var ASSETS = { css: false, promise: null };

  /* ------------------------------------------------------------------ utils */
  function api(path, options) {
    if (!root.XingtuPlatform || !root.XingtuPlatform.available) {
      return Promise.reject(Object.assign(new Error('请先启动本地服务并登录后再打开课程学习。'), { code: 'SERVICE_UNAVAILABLE' }));
    }
    return root.XingtuPlatform.spaceFetch(path, options || {}).then(function (response) { return response.json(); });
  }
  function post(path, body, options) {
    return api(path, Object.assign({}, options || {}, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }));
  }
  function toast(message) { if (typeof root.toast === 'function') root.toast(message); }
  function statusIcon(status) { return { mastered: '✓', weak: '!', learning: '◔', unstarted: '○', none: '—' }[status] || '·'; }
  function statusChip(status, text) {
    return '<span class="ccv-status ccv-status--' + esc(status) + '"><span class="ccv-status__icon" aria-hidden="true">' + statusIcon(status) + '</span>' + esc(text || SUMMARY_STATUS[status] || '') + '</span>';
  }
  function emptyState(title, detail, action) {
    return '<div class="ccv-empty" role="status"><strong>' + esc(title) + '</strong>' + (detail ? '<p>' + esc(detail) + '</p>' : '') + (action || '') + '</div>';
  }
  function loadingState(text) { return '<div class="ccv-loading" role="status"><span class="ccv-spinner" aria-hidden="true"></span>' + esc(text || '正在读取…') + '</div>'; }
  function errorState(title, detail, retryAttribute) {
    return '<div class="ccv-error" role="alert"><strong>' + esc(title) + '</strong><p>' + esc(detail || '') + '</p>' +
      (retryAttribute ? '<button type="button" class="ccv-btn" ' + retryAttribute + '>重新读取</button>' : '') + '</div>';
  }
  function skeletonState(kind, label) {
    var fb = window.XingtuFeedback;
    if (fb && fb.skeleton) return fb.skeleton(kind, { label: label || '正在读取', message: '正在加载课程内容…' });
    return loadingState(label || '正在读取…');
  }
  function unifiedError(title, detail, retryAttribute, backHref) {
    var fb = window.XingtuFeedback;
    if (fb && fb.errorBlock) return fb.errorBlock({ title: title, message: detail, retryAttribute: retryAttribute, retryLabel: '重新读取', backHref: backHref || '#space/overview' });
    return errorState(title, detail, retryAttribute);
  }

  /* ------------------------------------------------------------------ route */
  function parseRoute() {
    var parts = String(location.hash || '').replace(/^#/, '').split('/');
    if (parts[0] !== 'space' || parts[1] !== 'learn') return { shelf: true };
    var courseId = parts[2] ? decodeURIComponent(parts[2]) : '';
    if (!courseId) return { shelf: true };
    var rawTab = (parts[3] || '').toLowerCase();
    var tab = ['overview', 'graph', 'practice', 'progress', 'read'].indexOf(rawTab) >= 0 ? rawTab : 'overview';
    return {
      shelf: false, courseId: courseId, rawTab: rawTab,
      tab: tab === 'progress' ? 'overview' : tab,
      extra1: parts[4] ? decodeURIComponent(parts[4]) : '',
      extra2: parts[5] ? decodeURIComponent(parts[5]) : '',
      practiceType: parts[6] === 'type' && parts[7] ? decodeURIComponent(parts[7]) : ''
    };
  }
  function replaceUrl(hash) {
    try { history.replaceState(null, '', '#' + hash); }
    catch (error) { location.hash = hash; }
  }
  function courseUrl(courseId, suffix) { return 'space/learn/' + encodeURIComponent(courseId) + (suffix || ''); }
  function bookUrl(courseId, suffix) {
    var view = String(suffix || '').split('/')[1];
    var query = view === 'graph' || view === 'practice' || view === 'read' ? '&view=' + view : '';
    return 'book.html?courseId=' + encodeURIComponent(courseId) + query + '#' + courseUrl(courseId, suffix);
  }
  function practicePath(questionId) {
    var scope = S.nodeFilter || S.chapterFilter || '';
    return '/practice' + (scope ? '/' + encodeURIComponent(scope) : '') + (questionId ? '/' + encodeURIComponent(questionId) : '') +
      (questionId && S.typeFilter ? '/type/' + encodeURIComponent(S.typeFilter) : '');
  }
  function applyPracticeScope(scopeId) {
    var node = nodeById()[scopeId];
    if (!node) return false;
    if (node.level === 0) { S.chapterFilter = scopeId; S.nodeFilter = ''; }
    else { S.nodeFilter = scopeId; S.chapterFilter = node.parent_id || ''; }
    return true;
  }

  /* ------------------------------------------------------------- last visit */
  function lastKey() { return root.XingtuDataKey ? root.XingtuDataKey('course-center-last') : 'course-center-last'; }
  function recallLast() {
    try {
      var value = JSON.parse(localStorage.getItem(lastKey()) || 'null');
      return value && typeof value.course === 'string' && value.course ? value : null;
    } catch (error) { return null; }
  }
  function normalizeVisit(prev, patch) {
    var input = patch && typeof patch === 'object' ? patch : {};
    var prevObj = prev && typeof prev.course === 'string' && prev.course ? prev : null;
    var course = typeof input.course === 'string' && input.course ? input.course : (prevObj ? prevObj.course : '');
    if (!course) return null;
    var sameCourse = Boolean(prevObj && prevObj.course === course);
    var tab = ['overview', 'read', 'practice', 'graph'].indexOf(input.tab) >= 0
      ? input.tab
      : (sameCourse && ['overview', 'read', 'practice', 'graph'].indexOf(prevObj.tab) >= 0 ? prevObj.tab : 'overview');
    var sameContext = sameCourse && prevObj.tab === tab;
    var next = {
      course: course,
      courseName: input.courseName || (sameCourse ? prevObj.courseName : '') || '',
      tab: tab,
      updatedAt: Date.now()
    };
    if (tab !== 'overview') {
      var hasNode = Object.prototype.hasOwnProperty.call(input, 'node');
      var hasChapter = Object.prototype.hasOwnProperty.call(input, 'chapterTitle');
      var hasNodeTitle = Object.prototype.hasOwnProperty.call(input, 'nodeTitle');
      var node = hasNode ? input.node : (sameContext ? prevObj.node : '');
      var chapterTitle = hasChapter ? input.chapterTitle : (sameContext ? prevObj.chapterTitle : '');
      var nodeTitle = hasNodeTitle ? input.nodeTitle : (sameContext ? prevObj.nodeTitle : '');
      if (node) next.node = String(node);
      if (chapterTitle) next.chapterTitle = String(chapterTitle);
      if (nodeTitle) next.nodeTitle = String(nodeTitle);
      if (tab === 'practice') {
        var hasQ = Object.prototype.hasOwnProperty.call(input, 'questionId');
        var qid = hasQ ? input.questionId : (sameContext ? prevObj.questionId : '');
        if (qid) next.questionId = String(qid);
      }
    }
    return next;
  }
  function rememberVisit(patch) {
    try {
      var next = normalizeVisit(recallLast() || S.last, patch);
      if (!next) return;
      S.last = next;
      localStorage.setItem(lastKey(), JSON.stringify(next));
    } catch (error) { /* navigation memory is optional */ }
  }
  function lastVisitSuffix(last) {
    if (!last) return '';
    var tab = ['overview', 'read', 'practice', 'graph'].indexOf(last.tab) >= 0 ? last.tab : 'overview';
    if (tab === 'read') return last.node ? '/read/' + encodeURIComponent(last.node) : '/read';
    if (tab === 'practice') {
      if (last.node && last.questionId) return '/practice/' + encodeURIComponent(last.node) + '/' + encodeURIComponent(last.questionId);
      if (last.questionId) return '/practice/' + encodeURIComponent(last.questionId);
      if (last.node) return '/practice/' + encodeURIComponent(last.node);
      return '/practice';
    }
    if (tab === 'graph') return last.node ? '/graph/' + encodeURIComponent(last.node) : '/graph';
    return '';
  }
  function visitPatchForCurrentCourse() {
    var patch = { course: S.courseId, courseName: S.course ? S.course.name : '', tab: S.tab };
    var nodes = nodeById();
    if (S.tab === 'read' && S.readerNodeId) {
      var rNode = nodes[S.readerNodeId];
      patch.node = S.readerNodeId;
      if (rNode) {
        patch.chapterTitle = rNode.level === 0 ? rNode.title : chapterTitleOf(S.readerNodeId);
        patch.nodeTitle = rNode.title;
      }
    } else if (S.tab === 'graph' && S.focusNodeRequest) {
      var gNode = nodes[S.focusNodeRequest];
      patch.node = S.focusNodeRequest;
      if (gNode) {
        patch.chapterTitle = gNode.level === 0 ? gNode.title : chapterTitleOf(S.focusNodeRequest);
        patch.nodeTitle = gNode.title;
      }
    } else if (S.tab === 'practice' && S.currentQuestionId) {
      patch.questionId = S.currentQuestionId;
      var q = currentQuestion && currentQuestion();
      var qNode = q && q.nodeId ? nodes[q.nodeId] : null;
      if (qNode) {
        patch.node = qNode.id;
        patch.chapterTitle = qNode.level === 0 ? qNode.title : chapterTitleOf(qNode.id);
        patch.nodeTitle = qNode.title;
      }
    }
    return patch;
  }

  /* ------------------------------------------------------- star map assets */
  function ensureStarMapAssets() {
    if (root.XingtuCourseStarMapV2) return Promise.resolve();
    if (ASSETS.promise) return ASSETS.promise;
    ASSETS.promise = new Promise(function (resolve, reject) {
      if (!document.querySelector('link[data-ccv-star-map-css]')) {
        var link = document.createElement('link');
        link.rel = 'stylesheet'; link.href = 'css/course-star-map-v2.css?v=20261223-1'; link.setAttribute('data-ccv-star-map-css', '');
        document.head.appendChild(link);
      }
      var existing = document.querySelector('script[data-ccv-star-map-js]');
      if (existing && root.XingtuCourseStarMapV2) { resolve(); return; }
      var script = document.createElement('script');
      script.src = 'js/course-star-map-v2.js';
      script.setAttribute('data-ccv-star-map-js', '');
      script.onload = function () { resolve(); };
      script.onerror = function () { reject(new Error('知识星轨组件加载失败，请刷新页面重试。')); };
      document.head.appendChild(script);
    });
    return ASSETS.promise;
  }
  function destroyStarMap() {
    if (S.starMap && typeof S.starMap.destroy === 'function') { try { S.starMap.destroy(); } catch (error) {} }
    S.starMap = null;
  }

  /* --------------------------------------------------------- derived state */
  function nodeList() { return (S.graph && S.graph.nodes) || []; }
  function chapterList() { return nodeList().filter(function (node) { return node.level === 0; }).sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); }); }
  function nodeById() {
    if (S._nodeById && S._nodeByIdFor === S.graph) return S._nodeById;
    var map = {};
    nodeList().forEach(function (node) { map[node.id] = node; });
    S._nodeById = map; S._nodeByIdFor = S.graph;
    return map;
  }
  function childNodes(chapterId) {
    return nodeList().filter(function (node) { return node.parent_id === chapterId; }).sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
  }
  function masteryNodes() {
    if (S._masteryNodes && S._masteryFor === S.masteryCourse) return S._masteryNodes;
    var map = {};
    ((S.masteryCourse && S.masteryCourse.nodes) || []).forEach(function (node) { map[node.nodeId] = node; });
    S._masteryNodes = map; S._masteryFor = S.masteryCourse;
    return map;
  }
  function nodeStats(id) {
    var stats = masteryNodes()[id];
    var questionCount = stats && Number.isInteger(stats.questionCount) ? stats.questionCount : 0;
    var localCount = (S.questions || []).filter(function (q) { return q.nodeId === id; }).length;
    return {
      questionCount: questionCount || localCount,
      attempted: stats && Number.isInteger(stats.attempted) ? stats.attempted : 0,
      mastered: stats && Number.isInteger(stats.mastered) ? stats.mastered : 0
    };
  }
  function nodeStatus(id) {
    var stats = nodeStats(id);
    if (!stats.questionCount) return 'none';
    if (!stats.attempted) return 'unstarted';
    var raw = masteryNodes()[id];
    var backendStatus = raw && typeof raw.status === 'string' ? raw.status : '';
    if (backendStatus === 'mastered' || backendStatus === 'weak' || backendStatus === 'learning') return backendStatus;
    if (backendStatus === 'pending') return 'learning';
    if (backendStatus === 'unlearned') return 'unstarted';
    if (stats.mastered >= stats.questionCount) return 'mastered';
    if (stats.mastered < stats.attempted) return 'weak';
    return 'learning';
  }
  function chapterRollup(chapterId) {
    var total = 0, mastered = 0, started = 0;
    childNodes(chapterId).forEach(function (node) {
      total += 1;
      var status = nodeStatus(node.id);
      if (status === 'mastered') mastered += 1;
      else if (status === 'weak' || status === 'learning') started += 1;
    });
    return { total: total, mastered: mastered, started: started };
  }
  function allLeafNodes() { return nodeList().filter(function (node) { return node.level > 0; }); }
  function weakNodes() {
    return allLeafNodes().filter(function (node) { return nodeStatus(node.id) === 'weak'; });
  }
  function masteredNodeCount() {
    return allLeafNodes().filter(function (node) { return nodeStatus(node.id) === 'mastered'; }).length;
  }
  function recommendNode() {
    var order = chapterList();
    for (var index = 0; index < order.length; index += 1) {
      var children = childNodes(order[index].id);
      for (var row = 0; row < children.length; row += 1) {
        var status = nodeStatus(children[row].id);
        if (status === 'weak' || status === 'learning' || status === 'unstarted') return { chapter: order[index], node: children[row], status: status };
      }
    }
    return null;
  }
  function attemptMap() {
    var map = {};
    ((S.progress && S.progress.latest) || []).forEach(function (item) { map[item.question_id] = item; });
    return map;
  }
  function attemptOf(questionId) {
    var row = attemptMap()[questionId];
    if (!row) return null;
    var status = row.grading_status === 'pending' ? 'pending' : (row.score != null && row.max_score != null && row.score >= row.max_score) ? 'correct' : 'wrong';
    return { status: status, score: row.score, maxScore: row.max_score };
  }
  function courseProgressStats() {
    var progress = S.progress || {};
    var questionCount = S.masteryCourse && Number.isInteger(S.masteryCourse.questionCount) ? S.masteryCourse.questionCount : (progress.questionCount || (S.questions ? S.questions.length : 0));
    var attempted = S.masteryCourse && Number.isInteger(S.masteryCourse.attempted) ? S.masteryCourse.attempted : (progress.attempted || 0);
    var mastered = S.masteryCourse && Number.isInteger(S.masteryCourse.mastered) ? S.masteryCourse.mastered : (progress.mastered || 0);
    var accuracy = S.masteryCourse && S.masteryCourse.accuracy != null ? Math.round(S.masteryCourse.accuracy * 100) : null;
    return {
      questionCount: questionCount, attempted: attempted, mastered: mastered,
      accuracy: accuracy,
      percent: percent(attempted, questionCount),
      masteredNodes: masteredNodeCount(),
      nodeTotal: allLeafNodes().length,
      weak: weakNodes().length
    };
  }

  /* -------------------------------------------------------------- mount flow */
  function resetForMount() {
    S.shelf = null; S.shelfMeta = null; S.shelfError = ''; S.shelfLoading = false;
    S.shelfSearch = ''; S.shelfFilter = '';
    S.course = null; S.graph = null; S.progress = null; S.masteryAll = null; S.masteryCourse = null;
    S.courseError = ''; S.courseLoading = false; S.overviewView = 'list';
    S.questions = null; S.questionsError = ''; S.questionsLoading = false; S.questionsPromise = null;
    S.chapterFilter = ''; S.nodeFilter = ''; S.currentQuestionId = ''; S.questionDetail = null;
    S.questionLoading = false; S.questionError = ''; S.attempt = null; S.submitting = false; S.submitError = '';
    S.materials = null; S.materialsLoading = false; S.materialsError = '';
    S.programming = null; S.programmingError = ''; S._programmingLoading = false;
    S.favorites = []; S.favoritesAvailable = true; S.favoriting = false; S.examFrequency = null;
    S.nodeModal = null; S.nodeDetail = null; S.nodeDetailError = '';
    S.nodeSources = null; S.nodeSourcesLoading = false; S.nodeTab = 'quick';
    S.focusNodeRequest = ''; S.pendingPractice = null; S.resolving = false;
    S.practiceChapterOpen = {}; S.practiceChapterPages = {};
    S.readerNodeId = ''; S.readerDetail = null; S.readerLoading = false; S.readerError = ''; S.readerPrefs = readReaderPrefs();
    S.readerMode = readReaderMode(); S.readerPaper = readReaderPaper(); S.readerDrawer = ''; S.readerTurnDir = ''; S.readerTurnPending = '';
    cancelSpreadFlip();
    S.readerCache = {}; S.readerPrefetching = {};
    if (S.readerTurnTimer) { clearTimeout(S.readerTurnTimer); S.readerTurnTimer = 0; }
    if (shelfSearchTimer) { clearTimeout(shelfSearchTimer); shelfSearchTimer = 0; }
    shelfRenderedIds = '';
    S.readerSources = null; S.readerSourcesLoading = false; S.readerSourcesNodeId = '';
    detachReaderKeydown();
    S._nodeById = null; S._nodeOrder = null; S._masteryNodes = null;
  }
  var treeLayout = root.matchMedia('(min-width:1080px)');
  var auxLayout = root.matchMedia('(min-width:1360px)');
  function syncPracticeLayout(event) {
    if (event.target === treeLayout) S.treeOpen = event.matches;
    else if (!event.matches) S.auxOpen = false;
    if (S.mounted && S.tab === 'practice') renderCourse();
  }
  function mount(host, parts) {
    if (!host) return;
    S.host = host; S.mounted = true; S.token += 1;
    closeNodeModal(true);
    destroyStarMap();
    resetForMount();
    S.last = recallLast();
    S.treeOpen = treeLayout.matches;
    S.auxOpen = false;
    resetPracticeRuntime();
    treeLayout.addEventListener('change', syncPracticeLayout);
    auxLayout.addEventListener('change', syncPracticeLayout);
    renderRoute();
  }
  function unmount() {
    clearPracticeEffects();
    treeLayout.removeEventListener('change', syncPracticeLayout);
    auxLayout.removeEventListener('change', syncPracticeLayout);
    S.mounted = false; S.token += 1;
    clearBookHeaderControls();
    detachReaderKeydown();
    cancelSpreadFlip();
    if (S.readerTurnTimer) { clearTimeout(S.readerTurnTimer); S.readerTurnTimer = 0; }
    if (shelfSearchTimer) { clearTimeout(shelfSearchTimer); shelfSearchTimer = 0; }
    shelfRenderedIds = '';
    closeNodeModal(true);
    destroyStarMap();
    S.host = null;
  }

  function renderRoute() {
    if (!S.mounted || !S.host) return;
    var route = parseRoute();
    S.route = route;
    if (route.shelf) {
      S.courseId = ''; S.tab = ''; S.course = null; S.graph = null; S.progress = null; S.masteryCourse = null;
      S.questions = null; S.currentQuestionId = ''; S.attempt = null;
      loadShelf();
      return;
    }
    var courseChanged = S.courseId !== route.courseId;
    var tabChanged = S.tab !== route.tab;
    var previousReader = S.readerNodeId;
    S.courseId = route.courseId;
    S.tab = route.tab;
    S.legacyProgress = route.rawTab === 'progress';
    // Reset cached favorite/detail if switching course
    if (courseChanged) {
      S.readerCache = {}; S.readerPrefetching = {};
      cancelSpreadFlip();
      S.course = null; S.graph = null; S.progress = null; S.masteryAll = null; S.masteryCourse = null;
      S.questions = null; S.questionsError = ''; S.questionsLoading = false;
      S.chapterFilter = ''; S.nodeFilter = ''; S.currentQuestionId = ''; S.attempt = null;
      S.materials = null; S.programming = null; S.programmingError = '';
      S.favorites = []; S.favoritesAvailable = true; S.favoriting = false; S.examFrequency = null;
      S.practiceChapterOpen = {}; S.practiceChapterPages = {}; S.overviewView = 'list';
    }
    if (tabChanged) {
      if (route.tab !== 'practice') { S.currentQuestionId = ''; S.attempt = null; }
      if (route.tab === 'overview') { S.chapterFilter = ''; S.nodeFilter = ''; }
    }
    if (route.tab === 'read') {
      S.readerNodeId = route.extra1 || '';
      if (courseChanged || tabChanged || previousReader !== S.readerNodeId) {
        S.readerDetail = null; S.readerError = ''; S.readerLoading = false;
      }
    } else {
      S.readerNodeId = ''; S.readerDetail = null; S.readerError = ''; S.readerLoading = false;
    }
    S.focusNodeRequest = route.tab === 'graph' ? (route.extra1 || '') : '';
    S.typeFilter = '';
    S.choiceView = route.tab === 'practice' && ['types', 'sections'].includes(route.extra2) ? route.extra2 : '';
    S.pendingPractice = route.tab === 'practice' && (route.extra1 || route.extra2)
      ? { first: route.extra1 || '', second: route.extra2 || '', type: route.practiceType } : null;
    if (!S.course) loadCourse();
    else if (S.pendingPractice && S.questions && S.graph) applyPending();
    else renderCourse();
  }

  function applyPending() {
    if (S.tab === 'practice' && S.pendingPractice) resolvePendingPractice();
  }
  function resolvePendingPractice() {
    var pending = S.pendingPractice;
    if (!pending || S.resolving) return;
    if (!S.questions || !S.graph) return;
    S.resolving = true;
    S.pendingPractice = null;
    var nodes = nodeById();
    var questions = S.questions || [];
    var isQuestion = function (id) { return !!id && questions.some(function (q) { return q.id === id; }); };
    var first = pending.first || '', second = pending.second || '', questionId = '';
    if (second) {
      // Scope first, then question id, so chapter and node scopes both survive reload.
      applyPracticeScope(first);
      if (isQuestion(second)) questionId = second;
    } else if (isQuestion(first)) {
      // Legacy/book links with only a question id open it in the full question list.
      questionId = first;
      S.chapterFilter = ''; S.nodeFilter = '';
    } else {
      applyPracticeScope(first);
    }
    if (pending.type && S.chapterFilter && !S.nodeFilter &&
        questionsOfChapter(S.chapterFilter).some(function (item) { return item.type === pending.type; })) {
      S.typeFilter = pending.type;
    }
    if (S.nodeFilter || S.typeFilter) {
      var scoped = filteredQuestions();
      if (!scoped.some(function (item) { return item.id === questionId; })) questionId = scoped.length ? scoped[0].id : '';
    }
    S.currentQuestionId = questionId;
    S.attempt = null;
    S.resolving = false;
    renderCourse();
  }

  /* ------------------------------------------------------------------ shelf */
  function loadShelf() {
    var token = ++S.token;
    S.shelfLoading = true; S.shelfError = ''; S.shelf = null; S.shelfMeta = null;
    renderShelf();
    api('/api/learning/space/catalog/courses?summary=1')
      .then(function (value) {
        if (token !== S.token || !S.mounted) return null;
        var courses = (value.courses || []).filter(function (course) {
          if (course.kind === 'personal_material' || String(course.id || '').indexOf('personal-import-') === 0) return false;
          if (course.visibility === 'personal') return true;
          return course.visibility === 'public' && course.status === 'published';
        });
        S.shelf = courses;
        S.shelfMeta = courses.map(function (course, index) { return { course: course, index: index, summary: course.shelfSummary, pending: !course.shelfSummary }; });
        renderShelf();
        return Promise.all(courses.map(function (course, index) {
          if (course.shelfSummary) return { course: course, index: index, summary: course.shelfSummary };
          return Promise.all([
            api('/api/learning/space/catalog/courses/' + encodeURIComponent(course.id) + '/graph').catch(function (error) { return { error: error }; }),
            api('/api/learning/space/catalog/courses/' + encodeURIComponent(course.id) + '/progress').catch(function () { return null; })
          ]).then(function (pair) { return { course: course, graph: pair[0], progress: pair[1], index: index }; });
        }));
      })
      .then(function (meta) {
        if (token !== S.token || !S.mounted) return;
        S.shelfMeta = meta || [];
        S.shelfLoading = false;
        renderShelf();
      })
      .catch(function (error) {
        if (token !== S.token || !S.mounted) return;
        S.shelfLoading = false; S.shelfError = (window.XingtuFeedback && window.XingtuFeedback.describeError ? window.XingtuFeedback.describeError(error, '课程目录读取失败') : error.message || '课程目录读取失败');
        renderShelf();
      });
  }
  function shelfCourses() {
    var term = S.shelfSearch.trim().toLocaleLowerCase();
    return (S.shelfMeta || []).filter(function (item) {
      var course = item.course;
      if (S.shelfFilter) {
        if (S.shelfFilter === 'personal') { if (!isPersonal(course)) return false; }
        else if (S.shelfFilter === 'platform') { if (isPersonal(course)) return false; }
        else if ((course.category || '') !== S.shelfFilter) return false;
      }
      if (!term) return true;
      return [course.name, course.description, course.category].join(' ').toLocaleLowerCase().indexOf(term) >= 0;
    });
  }
  function isPersonal(course) { return course.visibility === 'personal' || (course.kind && course.kind !== 'platform_course'); }
  function shelfMetaOf(courseId) { return (S.shelfMeta || []).filter(function (item) { return item.course.id === courseId; })[0] || null; }
  function shelfFilters() {
    var options = [{ id: '', label: '全部课程' }, { id: 'platform', label: '平台课程' }];
    var categories = {};
    (S.shelf || []).forEach(function (course) {
      var cat = String(course.category || '').trim();
      if (!cat || cat.toLowerCase() === 'personal' || cat === '个人课程') return;
      categories[cat] = true;
    });
    Object.keys(categories).forEach(function (category) { options.push({ id: category, label: category }); });
    return options;
  }
  function metaCounts(meta) {
    if (meta && meta.summary) return { ...meta.summary, error: '' };
    if (!meta || !meta.graph || meta.graph.error) return { chapters: 0, nodes: 0, attempted: 0, questions: 0, error: (meta && meta.graph && meta.graph.error) ? meta.graph.error.message : '' };
    var nodes = meta.graph.nodes || [];
    var progress = meta.progress || {};
    return {
      chapters: nodes.filter(function (node) { return node.level === 0; }).length,
      nodes: nodes.filter(function (node) { return node.level > 0; }).length,
      attempted: progress.attempted || 0,
      questions: progress.questionCount || 0,
      error: ''
    };
  }
  function courseKey(course) { return String((course && course.id) || '').toLowerCase(); }
  // Keep each subject's palette and illustration together across the shelf and book pages.
  function bookDesign(course) {
    var id = courseKey(course);
    if (id.includes('data-structures')) return {
      tint: '#6544b2', ink: '#e3d1ff',
      art: '<path d="M110 24 66 64 40 104M66 64l26 40M110 24l44 40-26 40M154 64l26 40"/>' +
        '<g fill="currentColor"><circle cx="110" cy="24" r="11"/><circle cx="66" cy="64" r="8"/><circle cx="154" cy="64" r="8"/></g>' +
        '<g fill="var(--ccv-book-tint)"><circle cx="40" cy="104" r="6"/><circle cx="92" cy="104" r="6"/><circle cx="128" cy="104" r="6"/><circle cx="180" cy="104" r="6"/></g>'
    };
    if (id.includes('organization')) return {
      tint: '#1565a4', ink: '#a8edff',
      art: '<rect x="70" y="25" width="80" height="80" rx="10" fill="currentColor" fill-opacity=".12"/>' +
        '<path d="M87 25V12m15 13V12m16 13V12m15 13V12M87 105v13m15-13v13m16-13v13m15-13v13M70 42H55m15 15H44m26 16H44m26 15H55M150 42h15m-15 15h26m-26 16h26m-26 15h15"/>' +
        '<rect x="89" y="44" width="42" height="42" rx="5" fill="currentColor" fill-opacity=".32"/><path d="M98 67V53h13M122 63v14h-13"/>'
    };
    if (id.includes('operating')) return {
      tint: '#087860', ink: '#adffda',
      art: '<path opacity=".55" d="M41 78H30V15h116v10M54 93H42V30h119v10"/>' +
        '<rect x="56" y="45" width="128" height="68" rx="7" fill="currentColor" fill-opacity=".1"/>' +
        '<path d="M56 63h128M71 54h1m7 0h1m7 0h1M75 76l10 10-10 10m19 0h20M146 77h22v19h-22z"/>'
    };
    if (id.includes('network')) return {
      tint: '#394fbb', ink: '#c1deff',
      art: '<circle cx="110" cy="65" r="49" fill="currentColor" fill-opacity=".1"/>' +
        '<g opacity=".7"><ellipse cx="110" cy="65" rx="23" ry="49"/><path d="M61 65h98M69 39q41 18 82 0M69 91q41-18 82 0"/></g>' +
        '<ellipse cx="110" cy="65" rx="82" ry="21" transform="rotate(-24 110 65)"/>' +
        '<g fill="currentColor"><circle cx="42" cy="103" r="5"/><circle cx="173" cy="25" r="6"/><circle cx="106" cy="44" r="4"/></g>'
    };
    if (id.includes('database')) return {
      tint: '#ab5826', ink: '#ffe2a6',
      art: '<path d="M56 31v66a54 17 0 0 0 108 0V31" fill="currentColor" fill-opacity=".12"/>' +
        '<ellipse cx="110" cy="31" rx="54" ry="17" fill="currentColor" fill-opacity=".27"/>' +
        '<path d="M56 53a54 17 0 0 0 108 0M56 75a54 17 0 0 0 108 0M72 51l9 3m-9 19 9 3m-9 19 9 3"/>'
    };
    if (id.includes('machine-learning')) return {
      tint: '#117387', ink: '#a1f9ff',
      art: '<path d="M37 14v97h151M51 96C91 88 94 35 131 35c19 0 29 12 52-5"/>' +
        '<path d="M37 45h147M37 78h147M89 14v97M139 14v97" stroke-dasharray="2 8" opacity=".35"/>' +
        '<g fill="currentColor" stroke="none"><circle cx="59" cy="78" r="5"/><circle cx="82" cy="93" r="5"/><circle cx="99" cy="70" r="5"/><circle cx="114" cy="49" r="5"/><circle cx="132" cy="23" r="5"/><circle cx="155" cy="53" r="5"/><circle cx="176" cy="25" r="5"/></g>'
    };
    if (id.includes('deep-learning') || id.includes('deeplearning')) return {
      tint: '#933a88', ink: '#ffd0f1',
      art: '<path d="M44 40 110 17 176 40 110 65 44 40 110 113 176 40M44 90 110 17 176 90 110 65 44 90 110 113 176 90" opacity=".7"/>' +
        '<g fill="currentColor"><circle cx="44" cy="40" r="7"/><circle cx="44" cy="90" r="7"/><circle cx="110" cy="17" r="7"/><circle cx="110" cy="65" r="9"/><circle cx="110" cy="113" r="7"/><circle cx="176" cy="40" r="7"/><circle cx="176" cy="90" r="7"/></g>'
    };
    if (id.includes('agent')) return {
      tint: '#b03e50', ink: '#ffdbba',
      art: '<rect x="57" y="39" width="106" height="70" rx="22" fill="currentColor" fill-opacity=".15"/>' +
        '<path d="M110 38V23M57 62H46v24h11m106-24h11v24h-11M96 89q14 11 28 0"/>' +
        '<circle cx="110" cy="16" r="7" fill="currentColor"/><path d="M88 62v10m44-10v10" stroke-width="8"/>' +
        '<path d="m176 12 4 11 11 4-11 4-4 11-4-11-11-4 11-4Z" fill="currentColor" stroke="none"/>'
    };
    var hash = 0;
    for (var i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 997;
    return {
      tint: ['#51418d', '#215577', '#453d78', '#733d65'][hash % 4], ink: '#e5dcff',
      art: '<path d="M40 78 92 42 150 54 180 92"/><ellipse cx="110" cy="70" rx="58" ry="18" transform="rotate(-12 110 70)" opacity=".5"/><circle cx="40" cy="78" r="4"/><circle cx="92" cy="42" r="4"/><circle cx="150" cy="54" r="4"/><circle cx="180" cy="92" r="4"/>'
    };
  }

  function continueMarkup() {
    var last = S.last;
    var meta = last ? shelfMetaOf(last.course) : null;
    if (!last || !meta) {
      return '<div class="ccv-continue is-empty"><span class="material-symbols-outlined ccv-continue__icon" aria-hidden="true">explore</span>' +
        '<div class="ccv-continue__body"><small>继续学习</small><strong>还没有课程学习记录</strong><p>从下方书架选择一门课程开始；学习位置只记录在本机浏览器。</p></div></div>';
    }
    var counts = metaCounts(meta);
    var suffix = lastVisitSuffix(last);
    var name = (last.courseName || meta.course.name || '课程');
    var tabLabel = last.tab === 'practice' ? '章节练习' : last.tab === 'graph' ? '知识星轨' : last.tab === 'read' ? '阅读页' : '课程概览';
    var where = [last.chapterTitle, last.nodeTitle].filter(Boolean).join(' / ') || tabLabel;
    return '<div class="ccv-continue"><span class="material-symbols-outlined ccv-continue__icon" aria-hidden="true">auto_stories</span>' +
      '<div class="ccv-continue__body"><small>上次学习</small><strong>' + esc(name) + ' · ' + esc(where) + '</strong>' +
      (meta.pending ? '<small>正在读取学习进度…</small>' : '<span class="ccv-bar" role="img" aria-label="已答 ' + counts.attempted + ' / ' + counts.questions + ' 题"><i style="width:' + percent(counts.attempted, counts.questions) + '%"></i></span>' +
      '<small>真实进度：已作答 ' + counts.attempted + ' / ' + counts.questions + ' 题（' + percent(counts.attempted, counts.questions) + '%）</small>') + '</div>' +
      '<a class="ccv-btn ccv-btn--primary" data-ccv-continue-course="' + esc(last.course) + '" href="' + esc(bookUrl(last.course, suffix)) + '">继续学习 →</a></div>';
  }

  var books = root.createCourseBooks({esc, bookDesign, metaCounts, percent, bookUrl, isPersonal});
  var coverMarkup = books.coverMarkup;

  var shelfGooeyState = { id: null, x: 0, y: 0, w: 0, h: 0 };
  var shelfGooeyPending = false;
  var shelfGooeyTimer = null;
  var shelfSearchTimer = 0;
  var shelfRenderedIds = '';
  function syncShelfGooey(instant) {
    if (!S.host) return;
    var bar = S.host.querySelector('.ccv-chips');
    if (!bar) return;
    var active = bar.querySelector('.ccv-chip.is-active');
    if (!active || !active.offsetWidth) return;
    var nextId = active.dataset.ccvShelfFilter || S.shelfFilter || 'all';
    var nextX = active.offsetLeft;
    var nextY = active.offsetTop;
    var nextW = active.offsetWidth;
    var nextH = active.offsetHeight;
    var place = function (x, y, w, h) {
      bar.querySelectorAll('.ccv-chips-gooey .gooey-blob').forEach(function (el) {
        el.style.width = w + 'px';
        el.style.height = h + 'px';
        el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      });
    };
    var canAnimate = !instant && shelfGooeyState.id !== null && shelfGooeyState.id !== nextId && shelfGooeyState.w > 0;
    if (!canAnimate) {
      bar.classList.add('is-instant');
      bar.classList.remove('is-moving');
      place(nextX, nextY, nextW, nextH);
      void bar.offsetWidth;
      bar.classList.remove('is-instant');
    } else {
      bar.classList.add('is-instant');
      bar.classList.remove('is-moving');
      place(shelfGooeyState.x, shelfGooeyState.y, shelfGooeyState.w, shelfGooeyState.h);
      void bar.offsetWidth;
      bar.classList.remove('is-instant');
      bar.classList.add('is-moving');
      place(nextX, nextY, nextW, nextH);
      clearTimeout(shelfGooeyTimer);
      shelfGooeyTimer = setTimeout(function () { bar.classList.remove('is-moving'); }, 540);
    }
    shelfGooeyState = { id: nextId, x: nextX, y: nextY, w: nextW, h: nextH };
  }

  function buildShelfBody() {
    var list = [];
    var body;
    if (S.shelfError) {
      body = unifiedError('课程书架读取失败', S.shelfError, 'data-ccv-retry-shelf', '#space/overview');
    } else if (!S.shelf || !S.shelf.length) {
      body = emptyState('暂无已发布课程', '课程目录服务可用，但当前账号没有可见的已发布课程。');
    } else {
      list = shelfCourses();
      if (!list.length) {
        body = emptyState('没有匹配的课程', '换个关键词或切换分类看看。');
      } else {
        list.sort(function (a,b) { return books.rank(a.course)-books.rank(b.course); });
        body = books.markup(list);
      }
    }
    var key = S.shelfError ? '__err__' : (!S.shelf || !S.shelf.length) ? '__empty__' : !list.length ? '__none__' : list.map(function (item) { return item.course.id; }).join('|');
    return { body: body, list: list, key: key };
  }
  function updateShelfBody() {
    if (!S.host) return;
    var container = S.host.querySelector('[data-ccv-shelf-body]');
    if (!container) { renderShelf(); return; }
    var next = buildShelfBody();
    if (next.key === shelfRenderedIds) return;
    shelfRenderedIds = next.key;
    container.innerHTML = next.body;
    books.bind(S.host, next.list, locateCover);
    var retry = container.querySelector('[data-ccv-retry-shelf]');
    if (retry) retry.onclick = function () { loadShelf(); };
  }
  function renderShelf() {
    if (!S.host) return;
    if (S.shelfLoading) {
      S.host.innerHTML = skeletonState('shelf', '正在寻找图书');
      return;
    }
    var gooeySvg = '<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none" aria-hidden="true" focusable="false"><defs><filter id="xingtu-ccv-gooey" x="-25%" y="-60%" width="150%" height="220%"><feGaussianBlur in="SourceGraphic" stdDeviation="4.6" result="blur"></feGaussianBlur><feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo"></feColorMatrix><feComposite in="SourceGraphic" in2="goo" operator="atop"></feComposite></filter></defs></svg>';
    var gooeyLayer = '<span class="ccv-chips-gooey" aria-hidden="true"><span class="gooey-blob is-lead"></span><span class="gooey-blob is-trail"></span></span>';
    var chips = '<div class="ccv-chips" role="group" aria-label="课程分类">' + gooeySvg + gooeyLayer + shelfFilters().map(function (item) {
      return '<button type="button" class="ccv-chip' + (S.shelfFilter === item.id ? ' is-active' : '') + '" data-ccv-shelf-filter="' + esc(item.id) + '" aria-pressed="' + (S.shelfFilter === item.id) + '">' + esc(item.label) + '</button>';
    }).join('') + '</div>';
    var search = '<label class="ccv-search"><span class="material-symbols-outlined" aria-hidden="true">search</span>' +
      '<input type="search" data-ccv-shelf-search value="' + esc(S.shelfSearch) + '" placeholder="搜索课程、学科或简介" aria-label="搜索课程"></label>';
    var built = buildShelfBody();
    shelfRenderedIds = built.key;
    S.host.innerHTML = '<div class="ccv-root">' + continueMarkup() +
      '<div class="ccv-shelf-toolbar">' + chips + search + '</div>' +
      '<div data-ccv-shelf-body>' + built.body + '</div></div>';
    bindShelf(built.list);
  }
  // Carry only viewport-relative geometry across the native noopener navigation.
  function locateCover(event) {
    if (event.defaultPrevented || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var link = event.currentTarget;
    var original = link.getAttribute('href').replace(/&coverBox=[^&#]*/, '');
    var rect = link.closest('dialog').querySelector('.cb-turn').getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight) return;
    var box = [rect.left / innerWidth, rect.top / innerHeight, rect.width / innerWidth, rect.height / innerHeight];
    var href = original.replace('#', '&coverBox=' + box.map(function (v) { return Math.round(v * 10000); }).join(',') + '#');
    link.setAttribute('href', href);
    setTimeout(function () { if (link.getAttribute('href') === href) link.setAttribute('href', original); }, 0);
  }
  function bindShelf(items) {
    if (!S.host) return;
    books.bind(S.host, items, locateCover);
    S.host.querySelectorAll('.ccv-continue').forEach(function (card) {
      card.addEventListener('pointermove', function (event) {
        var rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        card.style.setProperty('--spot-x', (event.clientX - rect.left).toFixed(1) + 'px');
        card.style.setProperty('--spot-y', (event.clientY - rect.top).toFixed(1) + 'px');
      });
    });
    S.host.querySelectorAll('[data-ccv-shelf-filter]').forEach(function (button) {
      button.onclick = function () {
        var next = button.dataset.ccvShelfFilter;
        if (next === S.shelfFilter) return;
        S.shelfFilter = next;
        shelfGooeyPending = true;
        renderShelf();
      };
    });
    var search = S.host.querySelector('[data-ccv-shelf-search]');
    if (search) {
      var composing = false;
      var applySearch = function (immediate) {
        S.shelfSearch = search.value;
        clearTimeout(shelfSearchTimer);
        if (immediate) {
          updateShelfBody();
        } else {
          shelfSearchTimer = setTimeout(function () {
            shelfSearchTimer = 0;
            if (S.mounted) updateShelfBody();
          }, 110);
        }
      };
      search.addEventListener('compositionstart', function () { composing = true; });
      search.addEventListener('compositionend', function () { composing = false; applySearch(true); });
      search.oninput = function (event) {
        if (composing || (event && event.isComposing)) return;
        applySearch(false);
      };
      search.addEventListener('search', function () { applySearch(true); });
    }
    var retry = S.host.querySelector('[data-ccv-retry-shelf]');
    if (retry) retry.onclick = function () { loadShelf(); };
    syncShelfGooey(!shelfGooeyPending);
    shelfGooeyPending = false;
  }

  /* ----------------------------------------------------------------- course */
  function findMastery(courseId) {
    var rows = (S.masteryAll && S.masteryAll.courses) || [];
    return rows.filter(function (row) { return row.courseId === courseId; })[0] || null;
  }
  function loadCourse() {
    var token = ++S.token;
    S.courseLoading = true; S.courseError = '';
    renderCourse();
    var courseId = S.courseId;
    Promise.all([
      api('/api/learning/space/catalog/courses/' + encodeURIComponent(courseId) + '/graph').then(function (graph) {
        if (token === S.token && S.mounted && graph.course && root.XingtuBookOpening?.preview) {
          var template = document.createElement('template');
          template.innerHTML = coverMarkup(graph.course, 'ccv-book__cover');
          root.XingtuBookOpening.preview(template.content.firstElementChild);
        }
        return graph;
      }),
      api('/api/learning/space/catalog/courses/' + encodeURIComponent(courseId) + '/progress').catch(function () { return { questionCount: 0, attempted: 0, mastered: 0, latest: [] }; }),
      api('/api/learning/space/catalog/mastery').catch(function () { return { courses: [] }; }),
      api('/api/learning/space/catalog/exam-frequency').catch(function () { return null; })
    ]).then(function (values) {
      if (token !== S.token || !S.mounted) return;
      S.courseLoading = false;
      S.course = values[0].course || {};
      S.graph = values[0];
      S.progress = values[1] || {};
      S.masteryAll = values[2] || { courses: [] };
      S.favorites = (values[0].favorites || []).map(String);
      S.favoritesAvailable = values[0].favoriteAvailable !== false;
      S.examFrequency = values[3] || null;
      S.masteryCourse = findMastery(courseId);
      S._nodeById = null; S._masteryNodes = null; S._nodeOrder = null;
      rememberVisit(visitPatchForCurrentCourse());
      renderCourse();
      applyPending();
    }).catch(function (error) {
      if (token !== S.token || !S.mounted) return;
      S.courseLoading = false;
      S.courseError = (window.XingtuFeedback && window.XingtuFeedback.describeError ? window.XingtuFeedback.describeError(error, '课程内容读取失败') : error.message || '课程内容读取失败');
      renderCourse();
    });
  }
  function reloadProgress() {
    var courseId = S.courseId;
    return Promise.all([
      api('/api/learning/space/catalog/courses/' + encodeURIComponent(courseId) + '/progress').catch(function () { return S.progress; }),
      api('/api/learning/space/catalog/mastery').catch(function () { return null; })
    ]).then(function (values) {
      if (S.courseId !== courseId) return;
      S.progress = values[0] || S.progress;
      if (values[1]) { S.masteryAll = values[1]; S.masteryCourse = findMastery(courseId); S._masteryNodes = null; }
    });
  }
  function favoriteSet() {
    var map = {};
    (S.favorites || []).forEach(function (id) { map[String(id)] = true; });
    return map;
  }
  function examSubjectFrequency() {
    var subjects = (S.examFrequency && S.examFrequency.subjects) || [];
    for (var i = 0; i < subjects.length; i += 1) if (subjects[i].courseId === S.courseId) return subjects[i];
    return null;
  }
  function examNodeFrequency(node) {
    if (!node || !S.examFrequency) return null;
    if (!examSubjectFrequency()) return null; // only the four 408 courses carry verified-index metadata
    var record = (S.examFrequency.nodes || {})[node.id];
    if (record) {
      return { mapped: true, count: record.count, years: record.years || [], topics: record.topics || [],
               verifiedEntries: S.examFrequency.verifiedEntries };
    }
    return { mapped: false, verifiedEntries: S.examFrequency.verifiedEntries };
  }
  function examFrequencyForMap() {
    var subject = examSubjectFrequency();
    if (!subject || !S.examFrequency) return null;
    var map = {};
    var all = S.examFrequency.nodes || {};
    Object.keys(all).forEach(function (id) { if (all[id].courseId === S.courseId) map[id] = all[id]; });
    var syllabus = S.examFrequency.syllabus || null;
    var syllabusSubject = null;
    ((syllabus && syllabus.subjects) || []).forEach(function (item) { if (item.courseId === S.courseId) syllabusSubject = item; });
    return { available: true, nodes: map, verifiedEntries: S.examFrequency.verifiedEntries,
             syllabusReady: !!(syllabusSubject && (syllabusSubject.nodeIds || []).length),
             syllabusNodeIds: syllabusSubject ? (syllabusSubject.nodeIds || []) : [],
             syllabusVersion: syllabus ? syllabus.version : '',
             note: '真题考频来自 ' + S.examFrequency.verifiedEntries + ' 道已收录真题的知识节点聚合；' +
               '按名称匹配到 ' + Object.keys(map).length + ' 个章节/知识点，未匹配考点不显示考频。' };
  }
  function ensureQuestions() {
    if (S.questions) return Promise.resolve(S.questions);
    if (S.questionsLoading) return S.questionsPromise;
    S.questionsLoading = true; S.questionsError = '';
    var token = S.token;
    var courseId = S.courseId;
    S.questionsPromise = api('/api/learning/space/catalog/courses/' + encodeURIComponent(courseId) + '/questions')
      .then(function (value) {
        if (token !== S.token || !S.mounted || S.courseId !== courseId) return S.questions;
        S.questions = value.questions || [];
        S.questionsLoading = false;
        if (S.nodeModal) renderNodeModal();
        else if (S.pendingPractice && S.graph) applyPending();
        else renderCourse();
        return S.questions;
      })
      .catch(function (error) {
        if (token !== S.token) return;
        S.questionsLoading = false; S.questionsError = error.message || '题库读取失败';
        renderCourse();
      });
    return S.questionsPromise;
  }
  function questionsSorted() { return (S.questions || []).slice().sort(compareQuestions); }
  function chapterIndexOf() {
    var map = {};
    chapterList().forEach(function (chapter, index) { map[chapter.id] = index; });
    return map;
  }
  function compareQuestions(a, b) {
    if (!S._nodeOrder) {
      var chapters = chapterIndexOf(), order = {};
      nodeList().filter(function (node) { return node.level > 0; }).forEach(function (node) {
        order[node.id] = (chapters[node.parent_id] || 0) * 1000 + (node.sort || 0);
      });
      S._nodeOrder = order;
    }
    var left = S._nodeOrder[a.nodeId] ?? 99999, right = S._nodeOrder[b.nodeId] ?? 99999;
    if (left !== right) return left - right;
    return String(a.id).localeCompare(String(b.id), 'zh-CN', { numeric: true });
  }
  function filteredQuestions() {
    var list = questionsSorted();
    if (S.nodeFilter) return list.filter(function (question) { return question.nodeId === S.nodeFilter; });
    if (S.chapterFilter) return list.filter(function (question) {
      return questionChapterId(question) === S.chapterFilter && (!S.typeFilter || question.type === S.typeFilter);
    });
    return list;
  }
  function currentQuestion() {
    if (!S.currentQuestionId) return null;
    if (S.questionDetail && S.questionDetail.id === S.currentQuestionId) return S.questionDetail;
    return null;
  }
  var PRACTICE_PAGE_SIZE = 20;
  function practiceQuestionRow(id) { return (S.questions || []).filter(function (question) { return question.id === id; })[0] || null; }
  function questionChapterId(question) {
    var node = question ? nodeById()[question.nodeId] : null;
    return node ? (node.level === 0 ? node.id : (node.parent_id || '')) : '';
  }
  function questionsOfChapter(chapterId) {
    if (!chapterId) return [];
    return questionsSorted().filter(function (question) {
      var node = nodeById()[question.nodeId];
      return node && (node.level === 0 ? node.id : node.parent_id) === chapterId;
    });
  }
  function chapterQuestionStats(chapterId) {
    var total = 0, attempted = 0, mastered = 0;
    childNodes(chapterId).forEach(function (node) {
      var stats = nodeStats(node.id);
      total += stats.questionCount; attempted += stats.attempted; mastered += stats.mastered;
    });
    var local = questionsOfChapter(chapterId).length;
    if (local) total = local;
    return { total: total, attempted: Math.min(attempted, total), mastered: Math.min(mastered, total) };
  }
  function practiceRecommendedChapter() {
    var recommendation = recommendNode();
    if (recommendation && recommendation.chapter) return recommendation.chapter.id;
    var latest = (S.progress && S.progress.latest) || [];
    for (var index = 0; index < latest.length; index += 1) {
      var question = practiceQuestionRow(latest[index].question_id);
      if (question) return questionChapterId(question);
    }
    var chapters = chapterList();
    return chapters.length ? chapters[0].id : '';
  }
  function practiceDefaultChapter() {
    if (S.chapterFilter) return S.chapterFilter;
    if (S.nodeFilter) { var node = nodeById()[S.nodeFilter]; if (node) return node.parent_id || ''; }
    var question = currentQuestion() || (S.currentQuestionId ? practiceQuestionRow(S.currentQuestionId) : null);
    if (question) return questionChapterId(question);
    return practiceRecommendedChapter();
  }
  function practiceChapterIsOpen(chapterId) {
    if (typeof S.practiceChapterOpen[chapterId] === 'boolean') return S.practiceChapterOpen[chapterId];
    return chapterId === practiceDefaultChapter();
  }
  function practiceNavigationQuestions() {
    if (S.nodeFilter || S.chapterFilter) return filteredQuestions();
    var question = currentQuestion() || (S.currentQuestionId ? practiceQuestionRow(S.currentQuestionId) : null);
    if (question) {
      var chapterQuestions = questionsOfChapter(questionChapterId(question));
      if (chapterQuestions.length) return chapterQuestions;
    }
    return filteredQuestions();
  }
  function practiceSheetQuestions() {
    if (currentQuestion() || (S.currentQuestionId && practiceQuestionRow(S.currentQuestionId))) return practiceNavigationQuestions();
    if (S.nodeFilter || S.chapterFilter) return filteredQuestions();
    var chapterQuestions = questionsOfChapter(practiceDefaultChapter());
    return chapterQuestions.length ? chapterQuestions : filteredQuestions();
  }
  function practiceSheetContext() {
    var scopeNode = S.nodeFilter ? nodeById()[S.nodeFilter] : null;
    var question = currentQuestion() || (S.currentQuestionId ? practiceQuestionRow(S.currentQuestionId) : null);
    var chapterId = scopeNode ? (scopeNode.parent_id || '') : (S.chapterFilter || (question ? questionChapterId(question) : practiceDefaultChapter()));
    return {
      questions: practiceSheetQuestions(),
      chapterId: chapterId,
      isNode: !!scopeNode,
      node: scopeNode,
      title: scopeNode || S.typeFilter ? practiceRangeLabel() : nodeTitleOf(chapterId)
    };
  }
  function practiceSheetCounts(sheet) {
    var total = sheet.questions.length, attempted = 0, correct = 0, wrong = 0, pending = 0;
    sheet.questions.forEach(function (question) {
      var attempt = attemptOf(question.id);
      if (!attempt) return;
      attempted += 1;
      if (attempt.status === 'correct') correct += 1;
      else if (attempt.status === 'pending') pending += 1;
      else wrong += 1;
    });
    return { total: total, attempted: attempted, correct: correct, wrong: wrong, pending: pending, unanswered: Math.max(0, total - attempted), percent: total ? Math.round(attempted / total * 100) : 0 };
  }
  function practiceResumeTarget(list) {
    if (!list.length) return null;
    var index = S.currentQuestionId ? list.findIndex(function (question) { return question.id === S.currentQuestionId; }) : -1;
    if (index < 0 && S.last && S.last.course === S.courseId && S.last.tab === 'practice' && S.last.questionId) {
      index = list.findIndex(function (question) { return question.id === S.last.questionId; });
    }
    if (index < 0) {
      var latest = (S.progress && S.progress.latest) || [];
      for (var row = 0; row < latest.length && index < 0; row += 1) {
        index = list.findIndex(function (question) { return question.id === latest[row].question_id; });
      }
    }
    if (index < 0) index = 0;
    return { question: list[index], index: index, total: list.length };
  }
  var draftMemory = Object.create(null);
  function draftKey(question) {
    var key = 'course-answer-draft:' + S.courseId + ':' + question.id + ':' + question.version;
    return root.XingtuDataKey ? root.XingtuDataKey(key) : key;
  }
  function readDraft(question) {
    var key = draftKey(question);
    if (draftMemory[key]) return draftMemory[key];
    try {
      var draft = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (draft && Object.prototype.hasOwnProperty.call(draft, 'answer') && typeof draft.operationId === 'string') {
        draft.persisted = true;
        return draftMemory[key] = draft;
      }
    } catch (error) { /* the in-page draft still works when storage is blocked */ }
    return null;
  }
  function writeDraft(question, answer) {
    var key = draftKey(question), previous = readDraft(question);
    var draft = { answer: answer, operationId: previous && JSON.stringify(previous.answer) === JSON.stringify(answer) ? previous.operationId : uid(), persisted: true };
    draftMemory[key] = draft;
    try { sessionStorage.setItem(key, JSON.stringify(draft)); }
    catch (error) { draft.persisted = false; }
    return draft;
  }
  function clearDraft(key) {
    delete draftMemory[key];
    try { sessionStorage.removeItem(key); } catch (error) {}
  }
  function submitErrorMessage(error) {
    var code = error.code || error.message || '';
    var messages = {
      AUTH_REQUIRED: '登录状态已失效，请刷新页面后重新登录。',
      AUTH_SCOPE_MISMATCH: '登录账号发生变化，请刷新页面后重新登录。',
      STALE_QUESTION_VERSION: '题目版本已更新，请重新打开题目核对后提交。',
      EXAM_ANSWER_FORBIDDEN: '这道题仍在未交卷的试卷中，请先交卷后再单题作答。'
    };
    if (messages[code]) return messages[code];
    if (error.name === 'TimeoutError' || error.name === 'AbortError') return '请求超时，暂未确认保存结果，可以重试确认。';
    if (/Failed to fetch|NetworkError|Load failed|SERVICE_UNAVAILABLE/i.test(code)) return '无法连接本地服务，服务恢复后可以重试。';
    return '本次提交未确认成功，请重试。';
  }
  function loadQuestionDetail() {
    var id = S.currentQuestionId;
    if (!id || S.questionLoading === id) return;
    var token = S.token;
    S.questionLoading = id; S.questionError = ''; S.submitError = '';
    api('/api/learning/space/catalog/questions/' + encodeURIComponent(id)).then(function (value) {
      if (token !== S.token || !S.mounted || S.currentQuestionId !== id) return;
      var row = (S.questions || []).filter(function (item) { return item.id === id; })[0] || {};
      S.questionDetail = Object.assign({}, row, value.question || {});
      var latest = attemptMap()[id];
      if (!latest || latest.question_version !== S.questionDetail.version) return null;
      // Restore the latest submitted attempt for every question type, so a
      // reopened or refreshed question keeps its answer and graded feedback.
      return api('/api/learning/space/catalog/attempts/' + encodeURIComponent(latest.id)).then(function (saved) {
        if (token !== S.token || !S.mounted || S.currentQuestionId !== id) return null;
        var draft = readDraft(S.questionDetail), attempt = saved.attempt;
        if (!attempt || attempt.question_id !== id || attempt.question_version !== S.questionDetail.version) return null;
        // A lost acknowledgement can leave a draft whose operation already
        // exists on the host. Restore that receipt rather than submitting twice.
        if (draft && draft.operationId === attempt.idempotency_key) clearDraft(draftKey(S.questionDetail));
        return attempt;
      }).catch(function () { return null; });
    }).then(function (attempt) {
      if (token !== S.token || !S.mounted || S.currentQuestionId !== id) return;
      S.questionLoading = false;
      S.attempt = attempt;
      renderCourse();
      var card = S.host && S.host.querySelector('[data-ccv-qcard]');
      if (card) { try { card.focus({ preventScroll: true }); } catch (error) {} }
    }).catch(function (error) {
      if (token !== S.token || !S.mounted || S.currentQuestionId !== id) return;
      S.questionLoading = false; S.questionError = error.message || '题目读取失败';
      renderCourse();
    });
  }
  function nodeTitleOf(id) { var node = nodeById()[id]; return node ? node.title : ''; }
  function chapterTitleOf(nodeId) { var node = nodeById()[nodeId]; return node ? nodeTitleOf(node.parent_id) : ''; }

  /* ------------------------------------------------- modular sub-views */
  var _ccCtx = {
    DIFFICULTY_LABELS: DIFFICULTY_LABELS,
    LICENSE_LABELS: LICENSE_LABELS,
    PRACTICE_PAGE_SIZE: PRACTICE_PAGE_SIZE,
    S: S,
    SUMMARY_STATUS: SUMMARY_STATUS,
    TYPE_LABELS: TYPE_LABELS,
    allLeafNodes: allLeafNodes,
    api: api,
    applyPracticeScope: applyPracticeScope,
    attemptMap: attemptMap,
    attemptOf: attemptOf,
    bindChapterListActions: bindChapterListActions,
    bookDesign: bookDesign,
    bookUrl: bookUrl,
    chapterList: chapterList,
    chapterQuestionStats: chapterQuestionStats,
    chapterTitleOf: chapterTitleOf,
    childNodes: childNodes,
    clearDraft: clearDraft,
    clip: clip,
    closeNodeModal: closeNodeModal,
    courseProgressStats: courseProgressStats,
    courseUrl: courseUrl,
    currentQuestion: currentQuestion,
    destroyStarMap: destroyStarMap,
    draftKey: draftKey,
    emptyState: emptyState,
    ensureQuestions: ensureQuestions,
    errorState: errorState,
    esc: esc,
    examNodeFrequency: examNodeFrequency,
    favoriteSet: favoriteSet,
    filteredQuestions: filteredQuestions,
    loadCourse: loadCourse,
    loadMaterials: loadMaterials,
    loadProgrammingIfNeeded: loadProgrammingIfNeeded,
    loadQuestionDetail: loadQuestionDetail,
    loadingState: loadingState,
    nodeById: nodeById,
    nodeStats: nodeStats,
    nodeStatus: nodeStatus,
    nodeTitleOf: nodeTitleOf,
    openNodeModal: openNodeModal,
    percent: percent,
    post: post,
    practiceChapterIsOpen: practiceChapterIsOpen,
    practiceDefaultChapter: practiceDefaultChapter,
    practiceNavigationQuestions: practiceNavigationQuestions,
    practicePath: practicePath,
    practiceQuestionRow: practiceQuestionRow,
    practiceResumeTarget: practiceResumeTarget,
    practiceSheetContext: practiceSheetContext,
    practiceSheetCounts: practiceSheetCounts,
    questionChapterId: questionChapterId,
    questionsOfChapter: questionsOfChapter,
    readDraft: readDraft,
    recommendNode: recommendNode,
    reloadProgress: reloadProgress,
    rememberVisit: rememberVisit,
    renderCourse: renderCourse,
    replaceUrl: replaceUrl,
    rich: rich,
    richInline: richInline,
    skeletonState: skeletonState,
    statusChip: statusChip,
    submitErrorMessage: submitErrorMessage,
    switchTab: switchTab,
    toast: toast,
    uid: uid,
    unifiedError: unifiedError,
    writeDraft: writeDraft,
    get coverMarkup() { return coverMarkup; },
    get books() { return books; },
    resetShelfTransient: function () {
      if (shelfSearchTimer) { clearTimeout(shelfSearchTimer); shelfSearchTimer = 0; }
      shelfRenderedIds = '';
    },
    openPractice: function () { return _practice.openPractice.apply(null, arguments); },
    rememberBookBack: function () { return _reader.rememberBookBack.apply(null, arguments); }
  };
  var _reader = root.__XingtuCourseCenterReader(_ccCtx);
  var _practice = root.__XingtuCourseCenterPractice(_ccCtx);
  var applyReaderPrefs = _reader.applyReaderPrefs, bindReader = _reader.bindReader, cancelSpreadFlip = _reader.cancelSpreadFlip, clearBookHeaderControls = _reader.clearBookHeaderControls, clearBookBackLink = _reader.clearBookBackLink, detachReaderKeydown = _reader.detachReaderKeydown, loadReaderNode = _reader.loadReaderNode, openReader = _reader.openReader, readReaderMode = _reader.readReaderMode, readReaderPaper = _reader.readReaderPaper, readReaderPrefs = _reader.readReaderPrefs, readerMarkup = _reader.readerMarkup, rememberBookBack = _reader.rememberBookBack, syncBookBackLink = _reader.syncBookBackLink, syncBookHeaderTitle = _reader.syncBookHeaderTitle, syncBookHeaderControls = _reader.syncBookHeaderControls;
  var bindPractice = _practice.bindPractice, clearPracticeEffects = _practice.clearPracticeEffects, createProgressRun = _practice.createProgressRun, difficultyLabel = _practice.difficultyLabel, openPractice = _practice.openPractice, practiceRangeLabel = _practice.practiceRangeLabel, practiceTabMarkup = _practice.practiceTabMarkup, resetPracticeRuntime = _practice.resetPracticeRuntime, typeBadge = _practice.typeBadge;

  function courseHeadMarkup() {
    var course = S.course || {};
    if (S.tab === 'overview') {
      var stats = courseProgressStats();
      var pal = books && typeof books.palette === 'function' ? books.palette(course) : {};
      var subtitle = pal.english || course.category || '';
      var rec = recommendNode();
      var leaves = allLeafNodes();
      var firstLeaf = leaves[0];
      var readNodeId = (rec && rec.node && rec.node.id) || (firstLeaf && firstLeaf.id) || '';
      var readSuffix = readNodeId ? '/read/' + encodeURIComponent(readNodeId) : '/read';
      var accuracyText = stats.accuracy == null ? '—' : stats.accuracy + '%';
      var masteredCnt = 0, learningCnt = 0, weakCnt = 0;
      leaves.forEach(function (n) {
        var st = nodeStatus(n.id);
        if (st === 'mastered') masteredCnt += 1;
        else if (st === 'weak') weakCnt += 1;
        else if (st === 'learning') learningCnt += 1;
      });
      var totalNodes = leaves.length || stats.nodeTotal || 0;
      var ringR = 40;
      var ringC = 2 * Math.PI * ringR;
      var mLen = totalNodes > 0 ? (masteredCnt / totalNodes) * ringC : 0;
      var lLen = totalNodes > 0 ? (learningCnt / totalNodes) * ringC : 0;
      var wLen = totalNodes > 0 ? (weakCnt / totalNodes) * ringC : 0;
      var mOff = 0;
      var lOff = -mLen;
      var wOff = -(mLen + lLen);
      var masteredPct = totalNodes > 0 ? Math.round((masteredCnt / totalNodes) * 100) : 0;
      var ringTip = '已掌握：该知识点全部配题最新一次均满分&#10;学习中：已做题均满分但尚未做完（含待批改）&#10;待巩固：至少有 1 道题最新一次未满分';
      var ringSvg = '<div class="ccv-hero-ring-box" title="' + ringTip + '">' +
        '<svg class="ccv-hero-ring" width="96" height="96" viewBox="0 0 96 96" role="img" aria-label="知识点分布：掌握 ' + masteredCnt + '，学习中 ' + learningCnt + '，待巩固 ' + weakCnt + '，共 ' + totalNodes + '">' +
          '<circle class="ccv-hero-ring__track" cx="48" cy="48" r="' + ringR + '" fill="none" stroke-width="8"/>' +
          (mLen > 0 ? '<circle cx="48" cy="48" r="' + ringR + '" fill="none" stroke="#34d399" stroke-width="8" stroke-dasharray="' + mLen.toFixed(2) + ' ' + ringC.toFixed(2) + '" stroke-dashoffset="' + mOff.toFixed(2) + '" transform="rotate(-90 48 48)"/>' : '') +
          (lLen > 0 ? '<circle cx="48" cy="48" r="' + ringR + '" fill="none" stroke="#a5b4fc" stroke-width="8" stroke-dasharray="' + lLen.toFixed(2) + ' ' + ringC.toFixed(2) + '" stroke-dashoffset="' + lOff.toFixed(2) + '" transform="rotate(-90 48 48)"/>' : '') +
          (wLen > 0 ? '<circle cx="48" cy="48" r="' + ringR + '" fill="none" stroke="#f59e0b" stroke-width="8" stroke-dasharray="' + wLen.toFixed(2) + ' ' + ringC.toFixed(2) + '" stroke-dashoffset="' + wOff.toFixed(2) + '" transform="rotate(-90 48 48)"/>' : '') +
        '</svg>' +
        '<div class="ccv-hero-ring__center" aria-hidden="true">' +
          '<strong>' + masteredPct + '%</strong>' +
          '<span>已掌握</span>' +
        '</div>' +
      '</div>';
      return '<header class="ccv-hero-compact">' +
        '<div class="ccv-hero-compact__main">' +
          coverMarkup(course, 'ccv-hero-compact__cover') +
          '<div class="ccv-hero-compact__info">' +
            '<h1 class="ccv-hero-compact__title">' + esc(course.name || '课程') + '</h1>' +
            (subtitle ? '<p class="ccv-hero-compact__sub">' + esc(subtitle) + '</p>' : '') +
            '<div class="ccv-hero-compact__actions" role="group" aria-label="课程学习入口">' +
              '<a class="ccv-hero-compact__btn is-primary" data-ccv-book-read href="' + esc(bookUrl(S.courseId, readSuffix)) + '">' +
                '<span class="material-symbols-outlined" aria-hidden="true">menu_book</span><span>翻书阅读</span>' +
              '</a>' +
              '<a class="ccv-hero-compact__btn is-secondary" data-ccv-book-practice href="' + esc(bookUrl(S.courseId, '/practice')) + '">' +
                '<span class="material-symbols-outlined" aria-hidden="true">quiz</span><span>题目练习</span>' +
              '</a>' +
            '</div>' +
            '<div class="ccv-hero-compact__progress">' +
              '<div class="ccv-hero-compact__progress-meta">' +
                '<span class="ccv-hero-compact__pct">' + stats.percent + '%</span>' +
                '<span class="ccv-hero-compact__plabel">课程学习进度</span>' +
                '<span class="ccv-hero-compact__pcount">' + stats.attempted + ' / ' + stats.questionCount + ' 道题</span>' +
              '</div>' +
              '<span class="ccv-bar ccv-hero-compact__bar" role="img" aria-label="课程学习进度 ' + stats.percent + '%"><i style="width:' + stats.percent + '%"></i></span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="ccv-hero-compact__divider" aria-hidden="true"></div>' +
        '<div class="ccv-hero-compact__stats">' +
          '<span class="ccv-hero-compact__stats-title">学习概览</span>' +
          '<div class="ccv-hero-compact__overview-row">' +
            '<div class="ccv-hero-compact__ring-wrap">' +
              ringSvg +
              '<div class="ccv-hero-compact__ring-meta">' +
                '<strong>' + masteredCnt + ' / ' + totalNodes + '</strong>' +
                '<small>已掌握知识点</small>' +
                '<div class="ccv-hero-compact__legend">' +
                  '<span><i style="background:#34d399"></i>掌握 ' + masteredCnt + '</span>' +
                  '<span><i style="background:#a5b4fc"></i>学习中 ' + learningCnt + '</span>' +
                  '<span><i style="background:#f59e0b"></i>待巩固 ' + weakCnt + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="ccv-hero-compact__metric ccv-hero-compact__metric--accuracy"><strong>' + accuracyText + '</strong><small>练习正确率</small></div>' +
          '</div>' +
        '</div>' +
      '</header>';
    }
    var titles = { graph: ['知识星轨', '逐层展开，定位知识点与学习资源；掌握状态来自真实作答记录。'], practice: ['题目练习', '按章节与知识点精确练习；提交后由服务端记录真实作答。'] };
    var info = titles[S.tab] || titles.graph;
    var quote = S.tab === 'practice'
      ? '<blockquote class="ccv-practice-quote" lang="en">“What feels difficult today becomes familiar with practice.”</blockquote>' : '';
    return '<header class="ccv-course-head"><div><p class="ccv-eyebrow">' + esc(course.name || '课程') + '</p>' +
      '<h1 class="ccv-title">' + esc(info[0]) + '</h1><p class="ccv-sub">' + esc(info[1]) + '</p></div>' + quote + '</header>';
  }
  function bookActionsMarkup() {
    if (S.tab !== 'overview') return '';
    var arrow = '<span class="material-symbols-outlined ccv-hero-arrow" aria-hidden="true">arrow_outward</span>';
    var rec = recommendNode();
    var firstLeaf = allLeafNodes()[0];
    var readNodeId = (rec && rec.node && rec.node.id) || (firstLeaf && firstLeaf.id) || '';
    var readSuffix = readNodeId ? '/read/' + encodeURIComponent(readNodeId) : '/read';
    return '<nav class="ccv-hero-actions" aria-label="课程学习入口">' +
      '<a class="ccv-glass-action ccv-hero-link" data-ccv-book-read href="' + esc(bookUrl(S.courseId, readSuffix)) + '"><span class="material-symbols-outlined" aria-hidden="true">menu_book</span>' + arrow + '<span>翻书阅读</span></a>' +
      '<a class="ccv-glass-action ccv-hero-link" data-ccv-book-practice href="' + esc(bookUrl(S.courseId, '/practice')) + '"><span class="material-symbols-outlined" aria-hidden="true">quiz</span>' + arrow + '<span>题目练习</span></a></nav>';
  }
  function renderCourse() {
    clearPracticeEffects();
    if (!S.host) return;
    var crumbs;
    if (S.courseLoading || !S.course) {
      crumbs = '<div class="ccv-root"><p class="ccv-breadcrumb"><a href="#space/learn">课程书架</a></p>';
      S.host.innerHTML = crumbs + (S.courseError ? unifiedError('课程内容读取失败', S.courseError, 'data-ccv-retry-course', '#space/learn') : skeletonState('course', '正在读取课程内容')) + '</div>';
      bindCourse();
      return;
    }
    var shelfUrl = root.XingtuBookPage ? './#space/learn' : '#space/learn';
    var practiceFromBank = S.tab === 'practice' && !root.XingtuBookPage;
    var parentUrl = practiceFromBank ? shelfUrl + '/bank' : shelfUrl;
    var parentLabel = practiceFromBank ? '课程题库' : '课程书架';
    var crumb = S.tab === 'overview' ? (root.XingtuBookPage ? '' : '<p class="ccv-breadcrumb"><a href="' + shelfUrl + '">← 返回课程书架</a></p>') : '<p class="ccv-breadcrumb"><a href="' + parentUrl + '">' + parentLabel + '</a><span aria-hidden="true">/</span><a href="' + esc(bookUrl(S.courseId, '')) + '">' + esc(S.course.name || '课程') + '</a><span aria-hidden="true">/</span><span>' + esc({ graph: '知识星轨', practice: '题目练习', read: '阅读' }[S.tab] || '') + '</span></p>';
    var tabBody;
    if (S.tab === 'read') tabBody = readerMarkup();
    else if (S.tab === 'graph') tabBody = graphTabMarkup();
    else if (S.tab === 'practice') tabBody = practiceTabMarkup();
    else tabBody = overviewMarkup();
    S.host.innerHTML = '<div class="ccv-root">' + crumb + (S.tab === 'read' ? '' : courseHeadMarkup()) + '<div class="ccv-tabpanel">' + tabBody + '</div></div>';
    syncBookHeaderTitle();
    syncBookBackLink();
    bindCourse();
    afterRender();
  }
  function bindCourse() {
    if (!S.host) return;
    var retry = S.host.querySelector('[data-ccv-retry-course]');
    if (retry) retry.onclick = function () { loadCourse(); };
    S.host.querySelectorAll('[data-ccv-goto-graph]').forEach(function (graphButton) { graphButton.onclick = function () { switchTab('graph'); }; });
    S.host.querySelectorAll('[data-ccv-book-read]').forEach(function (link) { link.addEventListener('click', function () { rememberBookBack('read'); }); });
    S.host.querySelectorAll('[data-ccv-overview-view]').forEach(function (button) {
      button.onclick = function () {
        var next = button.getAttribute('data-ccv-overview-view') || 'list';
        if (next === S.overviewView) return;
        S.overviewView = next;
        var toggle = button.closest('[data-ccv-view-toggle]');
        if (toggle) {
          toggle.querySelectorAll('[data-ccv-overview-view]').forEach(function (btn) {
            var active = btn === button;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', String(active));
          });
          syncViewToggleGooey(toggle, false);
        }
        var grid = S.host.querySelector('[data-ccv-overview-grid]');
        var body = S.host.querySelector('[data-ccv-overview-body]');
        var heading = S.host.querySelector('[data-ccv-overview-heading]');
        if (!grid || !body) { renderCourse(); return; }
        if (next === 'graph') {
          grid.classList.add('is-graph');
          if (heading) heading.textContent = '知识星轨';
          body.innerHTML = '<div class="ccv-graph-host ccv-graph-host--inline" data-ccv-graph-host>' + loadingState('正在加载知识星轨…') + '</div>';
          mountGraph(true);
        } else {
          destroyStarMap();
          grid.classList.remove('is-graph');
          if (heading) heading.textContent = '章节清单';
          body.innerHTML = S._overviewChaptersHtml || '';
          bindChapterListActions(body);
        }
      };
    });
    S.host.querySelectorAll('[data-ccv-view-toggle]').forEach(function (toggle) {
      syncViewToggleGooey(toggle, true);
    });
    S.host.querySelectorAll('[data-ccv-book-practice]').forEach(function (link) { link.addEventListener('click', function () { rememberBookBack('practice'); }); });
    S.host.querySelectorAll('[data-ccv-continue-learn]').forEach(function (continueButton) { continueButton.onclick = function () {
      var recommendation = recommendNode();
      if (root.XingtuBookPage) {
        rememberBookBack('graph');
        var suffix = recommendation && recommendation.node ? '/graph/' + encodeURIComponent(recommendation.node.id) : '/graph';
        root.location.href = bookUrl(S.courseId, suffix);
        return;
      }
      if (recommendation && recommendation.node) { S.tab = 'graph'; S.focusNodeRequest = recommendation.node.id; replaceUrl(courseUrl(S.courseId, '/graph/' + encodeURIComponent(recommendation.node.id))); renderCourse(); }
      else switchTab('graph');
    }; });
    S.host.querySelectorAll('[data-ccv-node]').forEach(function (button) {
      button.onclick = function (event) { event.preventDefault(); openNodeModal(button.dataset.ccvNode, button); };
    });
    bindChapterListActions(S.host);
    var sheet = S.host.querySelector('[data-ccv-retry-materials]');
    if (sheet) sheet.onclick = function () { loadMaterials(); };
    if (S.tab === 'practice') bindPractice();
    if (S.tab === 'read') bindReader();
    else { clearBookHeaderControls(); detachReaderKeydown(); cancelSpreadFlip(); }
  }
  function switchTab(tab, options) {
    if (root.XingtuBookPage && (tab === 'graph' || tab === 'practice')) {
      rememberBookBack(tab);
      root.location.href = bookUrl(S.courseId, '/' + tab);
      return;
    }
    options = options || {};
    if (S.tab === tab && !options.force) return;
    S.tab = tab;
    S.attempt = null;
    closeNodeModal(true);
    if (tab !== 'practice') { S.currentQuestionId = ''; }
    replaceUrl(courseUrl(S.courseId, tab === 'overview' ? '' : '/' + tab));
    rememberVisit({ course: S.courseId, courseName: S.course ? S.course.name : '', tab: tab });
    renderCourse();
  }
  function afterRender() {
    if (!S.host || !S.mounted) return;
    if (S.tab === 'graph' || (S.tab === 'overview' && S.overviewView === 'graph')) mountGraph();
    if (S.tab === 'practice') { ensureQuestions(); if (S.currentQuestionId && !currentQuestion()) loadQuestionDetail(); }
    if (S.tab === 'read') { ensureQuestions(); loadReaderNode(); }
    if (S.tab === 'overview') loadProgrammingIfNeeded();
  }

  /* --------------------------------------------------------------- overview */
  function statCard(label, value, detail, extra) {
    return '<div class="ccv-stat">' + (extra ? '<span class="material-symbols-outlined ccv-stat__icon" aria-hidden="true">' + extra + '</span>' : '') +
      '<small>' + esc(label) + '</small><strong>' + value + '</strong>' + (detail ? '<span>' + detail + '</span>' : '') + '</div>';
  }
  function bindChapterListActions(scope) {
    if (!scope) return;
    scope.querySelectorAll('[data-ccv-toc-read]').forEach(function (el) {
      el.onclick = function (event) {
        event.preventDefault();
        event.stopPropagation();
        var nodeId = el.getAttribute('data-ccv-toc-read');
        if (nodeId) openReader(nodeId);
      };
    });
    scope.querySelectorAll('[data-ccv-toc-practice]').forEach(function (el) {
      el.onclick = function (event) {
        event.preventDefault();
        event.stopPropagation();
        if (el.disabled) return;
        var nodeId = el.getAttribute('data-ccv-toc-practice');
        if (!nodeId) return;
        ensureQuestions().then(function () {
          var list = (S.questions || []).filter(function (q) { return q.nodeId === nodeId; });
          if (!list.length) { toast('该知识点暂无已发布配题。'); return; }
          openPractice(nodeId, list[0].id);
        });
      };
    });
    scope.querySelectorAll('.ccv-toc-row[data-ccv-toc-node]').forEach(function (row) {
      row.onclick = function (event) {
        if (event.target.closest('button')) return;
        var nodeId = row.getAttribute('data-ccv-toc-node');
        if (nodeId) openReader(nodeId);
      };
    });
  }
  function syncViewToggleGooey(toggle, instant) {
    if (!toggle) return;
    var active = toggle.querySelector('.ccv-view-toggle__btn.is-active');
    if (!active || !active.offsetWidth) return;
    var x = active.offsetLeft, y = active.offsetTop, w = active.offsetWidth, h = active.offsetHeight;
    var blobs = toggle.querySelectorAll('.ccv-view-toggle__gooey .gooey-blob');
    var place = function () {
      blobs.forEach(function (el) {
        el.style.width = w + 'px';
        el.style.height = h + 'px';
        el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      });
    };
    if (instant) {
      toggle.classList.add('is-instant');
      toggle.classList.remove('is-moving');
      place();
      void toggle.offsetWidth;
      toggle.classList.remove('is-instant');
      return;
    }
    toggle.classList.add('is-moving');
    place();
    clearTimeout(toggle._gooeyTimer);
    toggle._gooeyTimer = setTimeout(function () { toggle.classList.remove('is-moving'); }, 520);
  }
  function overviewMarkup() {
    var recommendation = recommendNode();
    var weak = weakNodes();
    var chapters = chapterList();
    var totalQuestions = 0;
    var chapterHtml = chapters.map(function (chapter, index) {
      var chNo = index + 1;
      var children = childNodes(chapter.id);
      var answered = children.reduce(function (sum, node) { return sum + nodeStats(node.id).attempted; }, 0);
      var total = children.reduce(function (sum, node) { return sum + nodeStats(node.id).questionCount; }, 0);
      totalQuestions += total;
      var pct = percent(answered, total);
      var nodeRows = children.map(function (node, kIdx) {
        var status = nodeStatus(node.id);
        var stats2 = nodeStats(node.id);
        var hasQuestions = stats2.questionCount > 0;
        var qText = hasQuestions ? ('练习 ' + stats2.questionCount + ' 题') : '暂无配题';
        return '<li class="ccv-toc-item">' +
          '<div class="ccv-toc-row" data-ccv-toc-node="' + esc(node.id) + '">' +
            '<span class="ccv-toc-node ccv-toc-node--' + esc(status) + '" aria-hidden="true">' + (status === 'mastered' ? '✓' : status === 'weak' ? '!' : '') + '</span>' +
            '<span class="ccv-toc-num">' + chNo + '.' + (kIdx + 1) + '</span>' +
            '<button type="button" class="ccv-toc-title" data-ccv-toc-read="' + esc(node.id) + '" title="进入阅读页：' + esc(node.title) + '">' + esc(node.title) + '</button>' +
            '<span class="ccv-toc-actions">' +
              '<button type="button" class="ccv-toc-btn ccv-toc-btn--read" data-ccv-toc-read="' + esc(node.id) + '">进入阅读页</button>' +
              '<button type="button" class="ccv-toc-btn ccv-toc-btn--practice" data-ccv-toc-practice="' + esc(node.id) + '"' + (hasQuestions ? '' : ' disabled title="暂无已发布配题"') + '>开始针对练习</button>' +
            '</span>' +
            '<span class="ccv-toc-pill ccv-toc-pill--' + esc(status) + '">' + esc(SUMMARY_STATUS[status] || '未学习') + '</span>' +
            '<span class="ccv-toc-count">' + esc(qText) + '</span>' +
          '</div></li>';
      }).join('');
      return '<li class="ccv-chapter-row"><details ' + (index === 0 ? 'open' : '') + ' data-ccv-chapter-details="' + esc(chapter.id) + '">' +
        '<summary class="ccv-chapter-row__summary">' +
          '<span class="material-symbols-outlined ccv-chapter-row__tri" aria-hidden="true">arrow_right</span>' +
          '<span class="ccv-chapter-row__label">第' + chNo + '章</span>' +
          '<strong class="ccv-chapter-row__name">' + esc(chapter.title) + '</strong>' +
          '<span class="ccv-chapter-row__right">' +
            '<span class="ccv-bar ccv-chapter-row__bar" role="img" aria-label="本章已作答进度 ' + pct + '%"><i style="width:' + pct + '%"></i></span>' +
            '<span class="ccv-chapter-row__meta">' + children.length + ' 节 · ' + total + ' 题</span>' +
          '</span>' +
          '<span class="material-symbols-outlined ccv-chapter-row__chevron" aria-hidden="true">expand_more</span>' +
        '</summary>' +
        (nodeRows ? '<ol class="ccv-toc-list">' + nodeRows + '</ol>' : '<p class="ccv-toc-empty">本章暂无知识点</p>') +
      '</details></li>';
    }).join('');
    var continueCard = recommendation
      ? '<section class="ccv-panel ccv-panel--continue">' +
          '<div class="ccv-continue-card__head"><h2>继续学习</h2>' + statusChip(recommendation.status) + '</div>' +
          '<div class="ccv-continue-card__body">' +
            '<span class="ccv-continue-card__chapter">' + esc(recommendation.chapter.title) + '</span>' +
            '<strong class="ccv-continue-card__node">' + esc(recommendation.node.title) + '</strong>' +
          '</div>' +
          '<button type="button" class="ccv-btn ccv-btn--primary ccv-continue-card__btn" data-ccv-continue-learn>继续学习 →</button>' +
        '</section>'
      : '<section class="ccv-panel ccv-panel--continue">' +
          '<div class="ccv-continue-card__head"><h2>继续学习</h2></div>' +
          '<div class="ccv-continue-card__body"><strong class="ccv-continue-card__node">全部已发布配题均已掌握</strong></div>' +
          '<button type="button" class="ccv-btn ccv-continue-card__btn" data-ccv-goto-graph>打开知识星轨</button>' +
        '</section>';
    var weakHtml = weak.length ? weak.slice(0, 8).map(function (node) {
      return '<button type="button" class="ccv-weak-row" data-ccv-toc-practice="' + esc(node.id) + '"><span>' + esc(node.title) + '</span><small>' + esc(chapterTitleOf(node.id)) + ' · 待巩固</small></button>';
    }).join('') : '<p class="ccv-muted">暂无待巩固知识点。</p>';
    var chaptersListHtml = chapterHtml ? '<ol class="ccv-chapters">' + chapterHtml + '</ol>' : emptyState('课程内容准备中', '该课程暂无已发布的章节与知识点。');
    S._overviewChaptersHtml = chaptersListHtml;
    var isGraph = S.overviewView === 'graph';
    var panelBodyHtml = isGraph
      ? '<div class="ccv-graph-host ccv-graph-host--inline" data-ccv-graph-host>' + loadingState('正在加载知识星轨…') + '</div>'
      : chaptersListHtml;
    return '<div class="ccv-overview-grid' + (isGraph ? ' is-graph' : '') + '" data-ccv-overview-grid><section class="ccv-panel"><div class="ccv-panel__head"><h2 data-ccv-overview-heading>' + (isGraph ? '知识星轨' : '章节清单') + '</h2>' +
      '<div class="ccv-panel__head-right">' +
      (chapters.length ? '<span class="ccv-muted">' + chapters.length + ' 章 · ' + totalQuestions + ' 题</span>' : '') +
      '<div class="ccv-view-toggle" data-ccv-view-toggle role="group" aria-label="知识结构视图">' +
        '<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none" aria-hidden="true" focusable="false"><defs><filter id="xingtu-ccv-vt-gooey" x="-25%" y="-60%" width="150%" height="220%"><feGaussianBlur in="SourceGraphic" stdDeviation="3.8" result="blur"></feGaussianBlur><feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo"></feColorMatrix><feComposite in="SourceGraphic" in2="goo" operator="atop"></feComposite></filter></defs></svg>' +
        '<span class="ccv-view-toggle__shadow" aria-hidden="true"><span class="ccv-view-toggle__gooey"><span class="gooey-blob is-lead"></span><span class="gooey-blob is-trail"></span></span></span>' +
        '<button type="button" class="ccv-view-toggle__btn' + (!isGraph ? ' is-active' : '') + '" data-ccv-overview-view="list" aria-pressed="' + (!isGraph) + '">列表</button>' +
        '<button type="button" class="ccv-view-toggle__btn' + (isGraph ? ' is-active' : '') + '" data-ccv-overview-view="graph" aria-pressed="' + isGraph + '">星轨</button>' +
      '</div></div></div>' +
      '<div data-ccv-overview-body>' + panelBodyHtml + '</div></section>' +
      '<aside class="ccv-aside">' + continueCard +
      '<section class="ccv-panel ccv-panel--weak"><h2>待巩固</h2>' + weakHtml + '</section></aside></div>' +
      (S.legacyProgress ? '<p class="ccv-footnote">你正在访问旧路由“学情与错题”，内容已合并到课程概览。</p>' : '');
  }

  /* ----------------------------------------------------------- graph tab */
  function graphTabMarkup() {
    return '<section class="ccv-graph-wrap"><div class="ccv-graph-host" data-ccv-graph-host>' + loadingState('正在加载知识星轨…') + '</div>' +
      '<p class="ccv-hint">星轨初始只显示课程根节点与一级章；点击章节逐层展开，点击知识点打开宽详情弹窗（不挤压画布）。掌握状态来自真实作答，★ 为本人真实收藏；408 四门课程可开启“索引考频”（仅已核验真题索引元数据，非官方大纲）；考纲范围数据未接入时显示明确空态。</p></section>';
  }
  function mountGraph(autoScroll) {
    var showGraph = S.tab === 'graph' || (S.tab === 'overview' && S.overviewView === 'graph');
    if (!S.host || !showGraph || !S.graph) return;
    var host = S.host.querySelector('[data-ccv-graph-host]');
    if (!host) return;
    destroyStarMap();
    ensureStarMapAssets().then(function () {
      var stillShowing = S.tab === 'graph' || (S.tab === 'overview' && S.overviewView === 'graph');
      if (!S.mounted || !stillShowing || !S.host || !host.isConnected) return;
      host.innerHTML = '';
      var instance = root.XingtuCourseStarMapV2.mount(host, {
        course: S.course,
        nodes: S.graph.nodes || [],
        edges: S.graph.edges || [],
        mastery: (function () {
          var map = {};
          var stats = masteryNodes();
          Object.keys(stats).forEach(function (id) { map[id] = { questionCount: stats[id].questionCount, attempted: stats[id].attempted, mastered: stats[id].mastered }; });
          return map;
        })(),
        syllabusReady: !!(examFrequencyForMap() && examFrequencyForMap().syllabusReady),
        syllabus: (function () { var f = examFrequencyForMap(); return f ? { ready: f.syllabusReady, nodeIds: f.syllabusNodeIds, version: f.syllabusVersion } : null; })(),
        favorites: S.favorites.slice(),
        favoriteAvailable: S.favoritesAvailable,
        frequency: examFrequencyForMap(),
        onOpenNode: function (nodeId, origin) { openNodeModal(nodeId, origin); },
        onPractice: function (nodeId) { openPractice(nodeId, ''); }
      });
      S.starMap = instance;
      if (autoScroll && S.tab === 'overview' && S.overviewView === 'graph') {
        var grid = S.host.querySelector('[data-ccv-overview-grid]');
        if (grid) {
          var behavior = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth';
          setTimeout(function () {
            if (!grid.isConnected || S.overviewView !== 'graph') return;
            var header = document.querySelector('.book-header');
            var headerOffset = header && getComputedStyle(header).position === 'sticky' || (header && getComputedStyle(header).position === 'fixed') ? header.offsetHeight : 0;
            var top = grid.getBoundingClientRect().top + window.scrollY - headerOffset - 12;
            window.scrollTo({ top: Math.max(0, top), behavior: behavior });
          }, 80);
        }
      }
      if (S.focusNodeRequest) {
        var target = S.focusNodeRequest;
        S.focusNodeRequest = '';
        var element = instance.locate(target);
        openNodeModal(target, element);
      }
    }).catch(function (error) {
      if (host) host.innerHTML = errorState('知识星轨加载失败', error.message, 'data-ccv-retry-graph');
      var retry = host && host.querySelector('[data-ccv-retry-graph]');
      if (retry) retry.onclick = function () { mountGraph(); };
    });
  }

  /* ------------------------------------------------------------ materials */
  function materialsTabMarkup() {
    var sources = '<div data-ccv-sources>' + (S.materialsLoading && !S.materials ? loadingState('正在读取课程来源…') : '') + '</div>';
    var programming = '<div data-ccv-programming>' + (S.programming === null ? loadingState('正在读取编程实践…') : '') + '</div>';
    return '<div class="ccv-materials"><section class="ccv-panel"><div class="ccv-panel__head"><h2>课程资料与来源</h2><span class="ccv-muted">按知识点资源关联读取</span></div>' +
      sources + '<p class="ccv-hint">课程正文位于各知识点详情（快速理解 / 深入学习）；这里列出本课程知识点关联的来源与许可状态。</p></section>' +
      '<section class="ccv-panel"><div class="ccv-panel__head"><h2>编程实践</h2><span class="ccv-muted">代码阅读与离线验证，不执行不可信代码</span></div>' + programming + '</section>' +
      '<section class="ccv-panel ccv-panel--note"><h2>资料边界</h2><p class="ccv-muted">平台课程资料只读，个人资料默认私有；课程与 408 场景分开统计。知识点收藏已接通 catalog owner 隔离接口（仅本人可见）；408 四门课程显示已核验索引 topic 考频（仅元数据）；官方考纲范围仍未接入，界面显示明确空态，不伪造。</p>' +
      '<div class="ccv-inline-actions"><a class="ccv-btn" href="#space/knowledge">打开个人资料库</a><a class="ccv-btn" href="#space/materials">旧资料学习页（兼容入口）</a></div></section></div>';
  }
  function loadMaterials() {
    if (!S.graph || S.materialsLoading) return;
    S.materialsLoading = true; S.materialsError = '';
    renderMaterialsOnly();
    var chapters = chapterList();
    var firstNodes = chapters.map(function (chapter) { var children = childNodes(chapter.id); return children[0] ? children[0].id : ''; }).filter(Boolean);
    Promise.all(firstNodes.map(function (nodeId) {
      return api('/api/learning/space/catalog/nodes/' + encodeURIComponent(nodeId)).then(function (value) { return value; }).catch(function () { return null; });
    })).then(function (details) {
      var sourceIds = {};
      details.forEach(function (detail) {
        if (!detail) return;
        (detail.resources || []).forEach(function (resource) { if (resource.source_id) sourceIds[resource.source_id] = true; });
      });
      var ids = Object.keys(sourceIds);
      return Promise.all(ids.map(function (id) {
        return api('/api/learning/space/catalog/sources/' + encodeURIComponent(id)).then(function (value) { return value.source; }).catch(function () { return null; });
      }));
    }).then(function (sources) {
      S.materialsLoading = false;
      S.materials = (sources || []).filter(Boolean);
      renderMaterialsOnly();
    }).catch(function (error) {
      S.materialsLoading = false; S.materialsError = error.message || '课程来源读取失败';
      renderMaterialsOnly();
    });
    loadProgrammingIfNeeded(true);
  }
  function loadProgrammingIfNeeded(force) {
    if (S.programming !== null && !force) return;
    if (S._programmingLoading) return;
    if (S.tab !== 'materials' && !force) return;
    S._programmingLoading = true;
    api('/api/learning/space/catalog/courses/' + encodeURIComponent(S.courseId) + '/programming')
      .then(function (value) { S.programming = value.programming || []; S.programmingError = ''; })
      .catch(function (error) { S.programming = []; S.programmingError = error.message || '编程实践读取失败'; })
      .then(function () { S._programmingLoading = false; renderMaterialsOnly(); });
  }
  function renderMaterialsOnly() {
    if (!S.host) return;
    var sources = S.host.querySelector('[data-ccv-sources]');
    if (sources) {
      if (S.materialsLoading && !S.materials) sources.innerHTML = loadingState('正在读取课程来源…');
      else if (S.materialsError) sources.innerHTML = errorState('课程来源读取失败', S.materialsError, 'data-ccv-retry-materials');
      else if (!S.materials || !S.materials.length) sources.innerHTML = emptyState('暂无课程来源记录', '该课程知识点暂未关联来源；正文仍可在知识点详情中阅读。');
      else sources.innerHTML = '<ul class="ccv-source-list">' + S.materials.map(function (source) {
        return '<li class="ccv-source-row"><div><strong>' + esc(source.title || source.id) + '</strong>' +
          '<span class="ccv-source-meta">' + esc(source.publisher || '来源方未知') + ' · ' + esc(LICENSE_LABELS[source.license_status] || source.license_status || '许可未知') + ' · ' + esc(source.scope || 'metadata') + '</span></div>' +
          (source.url ? '<a class="ccv-source-link" href="' + esc(source.url) + '" target="_blank" rel="noopener noreferrer">打开来源 ↗</a>' : '<span class="ccv-muted">无外部链接</span>') + '</li>';
      }).join('') + '</ul>';
    }
    var programming = S.host.querySelector('[data-ccv-programming]');
    if (programming) {
      if (S.programming === null) programming.innerHTML = loadingState('正在读取编程实践…');
      else if (S.programmingError) programming.innerHTML = emptyState('编程实践暂不可用', S.programmingError);
      else if (!S.programming.length) programming.innerHTML = emptyState('该课程暂无编程实践内容', '课程内容尚未提供编程练习；不会伪造题目。');
      else programming.innerHTML = S.programming.map(function (item) {
        var samples = JSON.stringify(item.samples || [], null, 2);
        return '<details class="ccv-program"><summary><strong>' + esc(item.title || item.id) + '</strong><small>' + esc(item.judgeStatus || 'reference_only_offline') + '</small></summary>' +
          '<p>' + esc(item.prompt || '') + '</p>' +
          '<pre class="ccv-code" tabindex="0" aria-label="样例">' + esc(samples) + '</pre>' +
          '<details><summary>参考实现（Python）</summary><pre class="ccv-code" tabindex="0" aria-label="参考实现">' + esc(((item.solutions || {}).python) || '') + '</pre></details>' +
          '<p class="ccv-field-note">' + esc(item.verificationNote || '仅提供参考实现与样例，不冒充自动判题。') + '</p></details>';
      }).join('');
    }
    var retry = S.host.querySelector('[data-ccv-retry-materials]');
    if (retry) retry.onclick = function () { S.materials = null; S.materialsError = ''; loadMaterials(); };
  }

  /* ---------------------------------------------------------- node modal */
  function modalTabMarkup(active) {
    var tabs = [['quick', '快速理解'], ['deep', '深入学习'], ['practice', '练习实战'], ['refs', '参考资料']];
    return '<nav class="ccv-modal__tabs" role="tablist" aria-label="知识点内容">' + tabs.map(function (item) {
      return '<button type="button" role="tab" aria-selected="' + (active === item[0]) + '" class="ccv-modal__tab' + (active === item[0] ? ' is-active' : '') + '" data-ccv-modal-tab="' + item[0] + '">' + item[1] + '</button>';
    }).join('') + '</nav>';
  }
  function relationChips(detail, direction) {
    var relations = (detail && detail.relations) || [];
    var nodes = nodeById();
    var current = detail && detail.node && detail.node.id;
    var ids = [];
    relations.forEach(function (relation) {
      var other = direction === 'pre' ? (relation.to_node === current ? relation.from_node : '') : (relation.from_node === current ? relation.to_node : '');
      if (other && nodes[other]) ids.push(other);
    });
    ids = ids.filter(function (id, index) { return ids.indexOf(id) === index; });
    if (!ids.length) return '<span class="ccv-muted">无已确认的' + (direction === 'pre' ? '前置' : '后续') + '关系</span>';
    return ids.map(function (id) { return '<button type="button" class="ccv-chip ccv-chip--link" data-ccv-node="' + esc(id) + '">' + esc(nodes[id].title) + '</button>'; }).join('');
  }
  function nodeDetailBody() {
    if (S.nodeDetailError) return errorState('知识点读取失败', S.nodeDetailError, 'data-ccv-modal-retry');
    if (!S.nodeDetail) return loadingState('正在读取知识点…');
    var detail = S.nodeDetail;
    var node = detail.node || {};
    if (S.nodeTab === 'deep') {
      return node.content_l2 ? '<div class="ccv-rich rich-content">' + rich(node.content_l2) + '</div>' : emptyState('暂无深入学习正文', '该知识点目前只有快速理解内容。');
    }
    if (S.nodeTab === 'practice') {
      var questions = (S.questions || []).filter(function (question) { return question.nodeId === node.id; });
      var stats = nodeStats(node.id);
      return '<div class="ccv-node-practice"><p class="ccv-node-practice__meta">真实练习记录：已作答 ' + stats.attempted + ' / ' + stats.questionCount + ' 题，已掌握 ' + stats.mastered + ' 题。' +
        '关联练习共 ' + questions.length + ' 道（提交后才显示答案与解析）。</p>' +
        (questions.length ? '<ol class="ccv-node-practice__list">' + questions.map(function (question) {
          var attempt = attemptOf(question.id);
          var state = attempt ? (attempt.status === 'correct' ? '已答对' : attempt.status === 'pending' ? '待评阅' : '待巩固') : '未作答';
          return '<li><button type="button" class="ccv-node-question" data-ccv-practice-question="' + esc(question.id) + '">' +
            '<span class="ccv-node-question__prompt">' + esc(clip(question.prompt, 90)) + '</span>' +
            '<small>' + typeBadge(question) + '<span class="ccv-node-question__state">' + state + '</span></small></button></li>';
        }).join('') + '</ol>' : emptyState('该知识点暂无已发布配题', '题目通过发布门禁后才会显示。')) +
        '<button type="button" class="ccv-btn ccv-btn--primary" data-ccv-modal-practice data-ccv-modal-practice-first="' + esc(questions.length ? questions[0].id : '') + '">开始针对性练习 →</button></div>';
    }
    if (S.nodeTab === 'refs') {
      if (S.nodeSourcesLoading) return loadingState('正在读取参考资料…');
      if (!S.nodeSources || !S.nodeSources.length) return emptyState('该知识点暂无关联资料', '资源关联为空；不展示虚构参考资料。');
      return '<ul class="ccv-source-list">' + S.nodeSources.map(function (source) {
        return '<li class="ccv-source-row"><div><strong>' + esc(source.title || source.id) + '</strong><span class="ccv-source-meta">' +
          esc(source.publisher || '来源方未知') + ' · ' + esc(LICENSE_LABELS[source.license_status] || source.license_status || '许可未知') + ' · ' + esc(source.scope || 'metadata') + '</span></div>' +
          (source.url ? '<a class="ccv-source-link" href="' + esc(source.url) + '" target="_blank" rel="noopener noreferrer">打开来源 ↗</a>' : '<span class="ccv-muted">仅元数据</span>') + '</li>';
      }).join('') + '</ul>' + (S.nodeDetail && (S.nodeDetail.resources || []).length ? '<p class="ccv-field-note">资源关联 ' + S.nodeDetail.resources.length + ' 条，来源信息来自 catalog sources 接口。</p>' : '');
    }
    var goals = [];
    try { goals = JSON.parse(node.goals_json || '[]'); } catch (error) { goals = []; }
    var status = nodeStatus(node.id);
    var stats = nodeStats(node.id);
    var freq = examNodeFrequency(node);
    var freqHtml = '';
    if (freq) {
      freqHtml = '<div class="ccv-freq"><h4>索引考频（408）</h4>' + (freq.mapped
        ? '<p class="ccv-muted">在 ' + freq.verifiedEntries + ' 条已核验真题索引中出现 <strong>' + freq.count + '</strong> 次' +
          (freq.years.length ? '（' + esc(freq.years.join('、')) + '）' : '') +
          '。仅索引级元数据，不含题面，不等同官方大纲或官方考频。</p>'
        : '<p class="ccv-muted">该知识点未映射到 ' + freq.verifiedEntries + ' 条已核验真题索引：暂无考频（空态），不推断数字。</p>') + '</div>';
    }
    return '<div class="ccv-node-quick">' +
      '<div class="ccv-node-quick__meta">' + statusChip(status) + '<span class="ccv-badge">' + esc(node.level === 0 ? '章节' : '第 ' + (node.level + 1) + ' 层知识点') + '</span>' +
      '<span class="ccv-muted">已作答 ' + stats.attempted + ' / ' + stats.questionCount + ' 题 · 已掌握 ' + stats.mastered + ' 题</span></div>' +
      '<div class="ccv-rich rich-content">' + (node.content_l1 ? rich(node.content_l1) : '<p>' + esc(node.summary || '该知识点暂无快速理解正文。') + '</p>') + '</div>' +
      (goals.length ? '<div class="ccv-goals"><h4>学习目标</h4><ul>' + goals.map(function (goal) { return '<li>' + esc(goal) + '</li>'; }).join('') + '</ul></div>' : '') +
      '<div class="ccv-relations"><div><h4>前置知识</h4>' + relationChips(detail, 'pre') + '</div><div><h4>后续知识</h4>' + relationChips(detail, 'post') + '</div></div>' +
      freqHtml +
      '</div>';
  }
  function renderNodeModal() {
    if (!S.nodeModal) return;
    var modal = document.querySelector('[data-ccv-modal]');
    if (!modal) return;
    var node = (S.nodeDetail && S.nodeDetail.node) || { title: S.nodeModal.title || '知识点' };
    var stats = nodeStats(node.id || S.nodeModal.nodeId);
    var status = node.id ? nodeStatus(node.id) : 'none';
    modal.querySelector('[data-ccv-modal-title]').textContent = node.title || '知识点详情';
    var crumb = modal.querySelector('[data-ccv-modal-crumb]');
    if (crumb) crumb.innerHTML = esc(S.course ? S.course.name : '课程') + ' <span aria-hidden="true">/</span> ' + esc(chapterTitleOf(node.id || '') || '章节') + ' <span aria-hidden="true">/</span> 知识点';
    var favoriteOn = !!(S.nodeDetail && S.nodeDetail.node && S.nodeDetail.node.id === node.id && S.nodeDetail.favorited);
    var starAvailable = S.favoritesAvailable && (!S.nodeDetail || S.nodeDetail.favoriteAvailable !== false);
    var favoriteChip = starAvailable
      ? '<span class="ccv-badge ccv-badge--ghost">' + (favoriteOn ? '已收藏' : '未收藏') + '</span>'
      : '<span class="ccv-badge ccv-badge--ghost" title="收藏功能需数据库迁移（catalog schema v5）">收藏需迁移</span>';
    var meta = modal.querySelector('[data-ccv-modal-meta]');
    if (meta) meta.innerHTML = statusChip(status) + '<span class="ccv-badge">' + esc(LEVEL_LABEL(node)) + '</span><span class="ccv-muted">' + stats.attempted + ' / ' + stats.questionCount + ' 题已作答</span>' + favoriteChip;
    var star = modal.querySelector('[data-ccv-modal-star]');
    if (star) {
      star.disabled = !starAvailable;
      star.setAttribute('aria-pressed', String(favoriteOn));
      star.classList.toggle('is-on', favoriteOn);
      star.textContent = favoriteOn ? '★' : '☆';
      star.setAttribute('aria-label', starAvailable ? (favoriteOn ? '取消收藏该知识点' : '收藏该知识点') : '收藏功能需数据库迁移');
      star.title = starAvailable ? (favoriteOn ? '取消收藏（保存到本人账号）' : '收藏该知识点（保存到本人账号）') : '收藏功能需数据库迁移（catalog schema v5）';
    }
    var tabs = modal.querySelector('[data-ccv-modal-tablist]');
    if (tabs) tabs.innerHTML = modalTabMarkup(S.nodeTab);
    var body = modal.querySelector('[data-ccv-modal-body]');
    if (body) { body.innerHTML = nodeDetailBody(); body.scrollTop = 0; }
    var footer = modal.querySelector('[data-ccv-modal-foot]');
    if (footer) footer.innerHTML = '<div class="ccv-modal__relations"><span class="ccv-muted">前置知识：</span>' + relationChips(S.nodeDetail, 'pre') + '</div>' +
      '<div class="ccv-modal__foot-actions"><button type="button" class="ccv-btn ccv-btn--ghost" data-ccv-modal-close>关闭</button>' +
      '<button type="button" class="ccv-btn ccv-btn--ghost" data-ccv-open-reader>进入阅读页 →</button>' +
      '<button type="button" class="ccv-btn ccv-btn--primary" data-ccv-modal-practice data-ccv-modal-practice-first="">开始针对性练习 →</button></div>';
    bindModal();
  }
  function LEVEL_LABEL(node) { return node && node.level === 0 ? '章节' : '知识点'; }
  function openNodeModal(nodeId, origin, initialTab) {
    var node = nodeById()[nodeId];
    if (!node) { toast('该知识点不在当前课程图谱中。'); return; }
    closeNodeModal(true);
    S.nodeModal = { nodeId: nodeId, origin: origin && origin.focus ? origin : null, title: node.title };
    S.nodeDetail = null; S.nodeDetailError = ''; S.nodeTab = initialTab || 'quick'; S.nodeSources = null; S.nodeSourcesLoading = false;
    var overlay = document.createElement('div');
    overlay.className = 'ccv-modal-overlay';
    overlay.setAttribute('data-ccv-modal-overlay', '');
    overlay.innerHTML = '<div class="ccv-modal" role="dialog" aria-modal="true" aria-labelledby="ccv-modal-title" data-ccv-modal>' +
      '<header class="ccv-modal__head"><div class="ccv-modal__head-main"><p class="ccv-breadcrumb" data-ccv-modal-crumb></p>' +
      '<h2 class="ccv-modal__title" id="ccv-modal-title" data-ccv-modal-title>' + esc(node.title) + '</h2>' +
      '<div class="ccv-modal__meta" data-ccv-modal-meta></div></div>' +
      '<div class="ccv-modal__head-actions"><button type="button" class="ccv-iconbtn" data-ccv-modal-star aria-pressed="false" aria-label="收藏该知识点" title="收藏该知识点">☆</button>' +
      '<button type="button" class="ccv-iconbtn" data-ccv-modal-close aria-label="关闭知识点详情" title="关闭（Esc）">×</button></div></header>' +
      '<div data-ccv-modal-tablist></div>' +
      '<div class="ccv-modal__body" data-ccv-modal-body>' + loadingState('正在读取知识点…') + '</div>' +
      '<footer class="ccv-modal__foot" data-ccv-modal-foot></footer></div>';
    document.body.appendChild(overlay);
    document.body.classList.add('ccv-modal-open');
    overlay.addEventListener('mousedown', function (event) { if (event.target === overlay) closeNodeModal(); });
    S.modalKeydown = function (event) {
      if (!S.nodeModal) return;
      if (event.key === 'Escape') { event.preventDefault(); closeNodeModal(); return; }
      if (event.key !== 'Tab') return;
      var modal = overlay.querySelector('[data-ccv-modal]');
      var focusable = Array.prototype.slice.call(modal.querySelectorAll('button:not([disabled]),a[href],input,textarea,select,[tabindex]:not([tabindex="-1"])')).filter(function (element) { return element.offsetParent !== null; });
      if (!focusable.length) return;
      var first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', S.modalKeydown);
    renderNodeModal();
    var closeButton = overlay.querySelector('[data-ccv-modal-close]');
    if (closeButton) closeButton.focus({ preventScroll: true });
    rememberVisit({ course: S.courseId, courseName: S.course ? S.course.name : '', tab: S.tab, chapterTitle: chapterTitleOf(nodeId), nodeTitle: node.title, node: nodeId });
    ensureQuestions();
    var token = S.token;
    api('/api/learning/space/catalog/nodes/' + encodeURIComponent(nodeId)).then(function (value) {
      if (token !== S.token || !S.nodeModal || S.nodeModal.nodeId !== nodeId) return;
      S.nodeDetail = value;
      renderNodeModal();
      loadNodeSources();
    }).catch(function (error) {
      if (token !== S.token || !S.nodeModal) return;
      S.nodeDetailError = error.message || '知识点读取失败';
      renderNodeModal();
    });
  }
  function loadNodeSources() {
    var detail = S.nodeDetail;
    if (!detail) return;
    var ids = [];
    (detail.resources || []).forEach(function (resource) { if (resource.source_id) ids.push(resource.source_id); });
    ids = ids.filter(function (id, index) { return ids.indexOf(id) === index; });
    if (!ids.length) { S.nodeSources = []; S.nodeSourcesLoading = false; if (S.nodeTab === 'refs') renderNodeModal(); return; }
    S.nodeSourcesLoading = true;
    Promise.all(ids.map(function (id) {
      return api('/api/learning/space/catalog/sources/' + encodeURIComponent(id)).then(function (value) { return value.source; }).catch(function () { return null; });
    })).then(function (sources) {
      S.nodeSources = (sources || []).filter(Boolean);
      S.nodeSourcesLoading = false;
      if (S.nodeTab === 'refs') renderNodeModal();
    });
  }
  function bindModal() {
    var overlay = document.querySelector('[data-ccv-modal-overlay]');
    if (!overlay) return;
    overlay.querySelectorAll('[data-ccv-modal-close]').forEach(function (button) { button.onclick = function () { closeNodeModal(); }; });
    var starButton = overlay.querySelector('[data-ccv-modal-star]');
    if (starButton) starButton.onclick = function () { toggleNodeFavorite(); };
    overlay.querySelectorAll('[data-ccv-modal-tab]').forEach(function (button) {
      button.onclick = function () {
        S.nodeTab = button.dataset.ccvModalTab;
        renderNodeModal();
        if (S.nodeTab === 'refs' && S.nodeSources === null && !S.nodeSourcesLoading) loadNodeSources();
      };
    });
    overlay.querySelectorAll('[data-ccv-modal-practice]').forEach(function (button) {
      button.onclick = function () {
        var nodeId = S.nodeModal ? S.nodeModal.nodeId : '';
        var first = button.dataset.ccvModalPracticeFirst || '';
        if (!first) {
          var questions = (S.questions || []).filter(function (question) { return question.nodeId === nodeId; });
          first = questions.length ? questions[0].id : '';
        }
        ensureQuestions().then(function () {
          var target = '';
          if (first && (S.questions || []).some(function (question) { return question.id === first; })) target = first;
          else {
            var list = (S.questions || []).filter(function (question) { return question.nodeId === nodeId; });
            target = list.length ? list[0].id : '';
          }
          openPractice(nodeId, target);
        });
      };
    });
    overlay.querySelectorAll('[data-ccv-open-reader]').forEach(function (button) {
      button.onclick = function () { if (S.nodeModal) openReader(S.nodeModal.nodeId); };
    });
    overlay.querySelectorAll('[data-ccv-practice-question]').forEach(function (button) {
      button.onclick = function () { openPractice(S.nodeModal ? S.nodeModal.nodeId : '', button.dataset.ccvPracticeQuestion); };
    });
    overlay.querySelectorAll('[data-ccv-node]').forEach(function (button) {
      button.onclick = function (event) { event.preventDefault(); event.stopPropagation(); openNodeModal(button.dataset.ccvNode, button); };
    });
    var retry = overlay.querySelector('[data-ccv-modal-retry]');
    if (retry) retry.onclick = function () { var modal = S.nodeModal; closeNodeModal(true); if (modal) openNodeModal(modal.nodeId, modal.origin, modal.initialTab); };
  }
  function toggleNodeFavorite() {
    var nodeId = S.nodeModal ? S.nodeModal.nodeId : '';
    if (!nodeId || S.favoriting) return;
    if (!S.favoritesAvailable) { toast('收藏功能需先迁移数据库（catalog schema v5）。'); return; }
    var favoriteOn = !!(S.nodeDetail && S.nodeDetail.node && S.nodeDetail.node.id === nodeId && S.nodeDetail.favorited);
    var want = !favoriteOn;
    S.favoriting = true;
    post('/api/learning/space/catalog/favorites', { nodeId: nodeId, favorite: want }).then(function (value) {
      S.favoriting = false;
      if (S.nodeDetail && S.nodeDetail.node && S.nodeDetail.node.id === nodeId) S.nodeDetail.favorited = !!value.favorited;
      var set = favoriteSet();
      if (value.favorited) set[nodeId] = true; else delete set[nodeId];
      S.favorites = Object.keys(set);
      if (S.nodeModal && S.nodeModal.nodeId === nodeId) renderNodeModal();
      if (S.starMap && typeof S.starMap.refreshFavorites === 'function') S.starMap.refreshFavorites(S.favorites);
      toast(value.favorited ? '已收藏该知识点（仅本人可见）' : '已取消收藏');
    }).catch(function (error) {
      S.favoriting = false;
      toast('收藏未保存：' + (error.message || '未知错误'));
    });
  }
  function closeNodeModal(immediate) {
    var overlay = document.querySelector('[data-ccv-modal-overlay]');
    var state = S.nodeModal;
    S.nodeModal = null;
    if (S.modalKeydown) { document.removeEventListener('keydown', S.modalKeydown); S.modalKeydown = null; }
    document.body.classList.remove('ccv-modal-open');
    if (overlay) overlay.remove();
    if (!immediate && state && state.origin && state.origin.isConnected) { try { state.origin.focus({ preventScroll: true }); } catch (error) {} }
  }

  /* -------------------------------------------------------------- exports */
  // A separate book tab can update the last visited node while this shelf stays
  // open. Refresh only the visible shelf so its continue link follows that book.
  function refreshContinueCard() {
    if (!S.mounted || !S.host || !S.route || !S.route.shelf) return;
    S.last = recallLast();
    var card = S.host.querySelector('.ccv-continue');
    if (card) card.outerHTML = continueMarkup();
  }
  root.addEventListener('storage', function (event) {
    if (event.key !== lastKey()) return;
    refreshContinueCard();
  });
  root.addEventListener('pageshow', function (event) {
    if (event && event.persisted) refreshContinueCard();
  });
  root.addEventListener('xingtu:reader-settings', function () {
    S.readerPrefs = readReaderPrefs();
    applyReaderPrefs();
  });
  function resumeLink() {
    var last = recallLast();
    if (!last) return null;
    return {
      url: bookUrl(last.course, lastVisitSuffix(last)),
      title: [last.courseName || '上次课程', last.nodeTitle || last.chapterTitle].filter(Boolean).join(' · '),
      label: last.tab === 'practice' ? '继续练习' : last.tab === 'read' ? '继续阅读' : '继续学习'
    };
  }
  root.XingtuCourseCenter = { resumeLink: resumeLink, mount: mount, unmount: unmount, difficultyLabel: difficultyLabel, typeBadge: typeBadge, createProgressRun: createProgressRun };
})(typeof globalThis !== 'undefined' ? globalThis : this);
