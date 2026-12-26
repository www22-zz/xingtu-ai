/* 星途 · 408 考研中心 · 考点专项练习子模块 */
(function (root) {
  'use strict';
  root.__XingtuExam408Special = function (ctx) {
    var rt = ctx.rt, state = ctx.state, REVIEW_CAUSE_LABEL = ctx.REVIEW_CAUSE_LABEL, REVIEW_STATUS_LABEL = ctx.REVIEW_STATUS_LABEL, ROUTES = ctx.ROUTES, SUBJECTS = ctx.SUBJECTS, TYPE_LABEL = ctx.TYPE_LABEL, api = ctx.api, apiGet = ctx.apiGet, emptyState = ctx.emptyState, escapeHtml = ctx.escapeHtml, guard = ctx.guard, inlineText = ctx.inlineText, number = ctx.number, pageHead = ctx.pageHead, pct = ctx.pct, postJson = ctx.postJson, proseHtml = ctx.proseHtml, renderFailure = ctx.renderFailure, replaceHash = ctx.replaceHash, setLoading = ctx.setLoading, subjectByCourse = ctx.subjectByCourse, subjectNameOfCourse = ctx.subjectNameOfCourse, toast = ctx.toast, typeLabel = ctx.typeLabel, uuid = ctx.uuid;

  /* ------------------------------------------------------------ 3. 考点专项 */
  var DRILL_TOPICS = {
    DS: '线性表、树与图、查找与排序',
    CO: '数据表示、存储系统、指令与处理器',
    OS: '进程与线程、内存管理、文件系统',
    CN: '物理层、数据链路层、网络层与传输层'
  };
  var LAST_SPECIAL_COURSE_KEY = 'xingtu.e4.lastSpecialCourse';
  function getLastSpecialCourseId() {
    try {
      var v = localStorage.getItem(LAST_SPECIAL_COURSE_KEY) || '';
      return subjectByCourse(v) ? v : '';
    } catch (e) { return ''; }
  }
  function setLastSpecialCourseId(courseId) {
    if (!subjectByCourse(courseId)) return;
    try { localStorage.setItem(LAST_SPECIAL_COURSE_KEY, courseId); } catch (e) {}
  }
  var DRILL_BOOK_COVER = {
    DS: 'assets/exam408/cover-ds.webp?v=2',
    CO: 'assets/exam408/cover-co.webp?v=2',
    OS: 'assets/exam408/cover-os.webp?v=2',
    CN: 'assets/exam408/cover-cn.webp?v=2'
  };
  var DRILL_HERO_ART = {
    DS: 'assets/exam408/ds-hero.webp',
    CO: 'assets/exam408/co-hero.webp',
    OS: 'assets/exam408/os-hero.webp',
    CN: 'assets/exam408/cn-hero.webp'
  };
  function drillBookHtml(abbr, isHero) {
    var src = DRILL_BOOK_COVER[abbr] || DRILL_BOOK_COVER.DS;
    return '<div class="e4-3d-book-stage' + (isHero ? ' is-hero' : '') + '" aria-hidden="true">' +
      '<div class="e4-3d-book">' +
        '<div class="e4-3d-back"></div>' +
        '<div class="e4-3d-spine"></div>' +
        '<div class="e4-3d-pages"></div>' +
        '<div class="e4-3d-top"></div>' +
        '<div class="e4-3d-cover"><img src="' + src + '" alt=""></div>' +
      '</div>' +
    '</div>';
  }
  function drillSegBar(done, total, count, label) {
    var segs = count || 10;
    var exact = total > 0 ? Math.max(0, Math.min(segs, (Number(done) || 0) / Number(total) * segs)) : 0;
    var html = '<div class="e4-drill-segs" role="progressbar" aria-label="' + escapeHtml(label || '练习进度') + '" aria-valuemin="0" aria-valuemax="' + (total || 0) + '" aria-valuenow="' + (done || 0) + '">';
    for (var i = 0; i < segs; i += 1) {
      var fill = Math.max(0, Math.min(1, exact - i));
      html += '<span class="e4-drill-seg"><i style="width:' + Math.round(fill * 100) + '%"></i></span>';
    }
    return html + '</div>';
  }
  function drillChapterIcon(title) {
    var t = String(title || '');
    if (/树|二叉/.test(t)) return 'account_tree';
    if (/图|网络|拓扑/.test(t)) return 'hub';
    if (/查找|排序|检索/.test(t)) return 'sort';
    if (/存储|内存|缓冲/.test(t)) return 'layers';
    if (/指令|处理器|CPU|运算/.test(t)) return 'memory';
    if (/进程|线程|调度|同步/.test(t)) return 'terminal';
    if (/文件|输入|输出|I\/O/i.test(t)) return 'folder_open';
    if (/物理|链路|传输|应用|协议/.test(t)) return 'lan';
    return 'format_list_bulleted';
  }
  function drillHubChapters(graph) {
    var nodes = (graph && graph.nodes) || [];
    return nodes.filter(function (node) { return number(node.level) === 0; }).sort(function (a, b) {
      return (number(a.sort) - number(b.sort)) || String(a.title).localeCompare(String(b.title), 'zh');
    });
  }
  function openDrillSubjects() {
    var token = ++rt.seq;
    state.special.courseId = '';
    state.special.nodeId = '';
    state.special.detailLoading = '';
    state.special.focus = false;
    if (!state.special.hubGraphs) state.special.hubGraphs = {};
    setLoading('正在读取四科进度…');
    apiGet('/api/learning/space/catalog/mastery').then(function (mastery) {
      if (!guard(token)) return;
      var courses = mastery.courses || [];
      function courseOf(id) {
        for (var i = 0; i < courses.length; i += 1) if (courses[i].courseId === id) return courses[i];
        return null;
      }
      var activeId = state.special.hubCourseId;
      if (!subjectByCourse(activeId)) {
        var lastSaved = getLastSpecialCourseId();
        if (lastSaved) {
          activeId = lastSaved;
        } else {
          var best = null;
          SUBJECTS.forEach(function (item) {
            var row = courseOf(item.id);
            var tried = row ? number(row.attempted) : 0;
            if (!best || tried > best.tried) best = { id: item.id, tried: tried };
          });
          activeId = (best && best.tried > 0) ? best.id : SUBJECTS[0].id;
        }
        state.special.hubCourseId = activeId;
      }

      function renderHub(graphState) {
        if (!guard(token) || !rt.target) return;
        var active = subjectByCourse(state.special.hubCourseId) || SUBJECTS[0];
        var activeRow = courseOf(active.id);
        var activeDone = activeRow ? number(activeRow.attempted) : 0;
        var activeTotal = activeRow ? number(activeRow.questionCount) : 0;
        var activePct = pct(activeDone, activeTotal);
        var activeHeroMode = 'etching';
        var activeArtHtml = '<img src="' + (DRILL_HERO_ART[active.abbr] || DRILL_HERO_ART.DS) + '" alt="">';
        var activeCta = activeDone > 0 ? '继续练习' : '开始练习';

        var chaptersExpanded = !!state.special.hubChaptersExpanded;
        var COLLAPSED_LIMIT = 4;
        var chaptersHtml = '';
        if (graphState === 'loading') {
          chaptersHtml = '<div class="e4-drill-ch-state"><span class="e4-spinner" aria-hidden="true"></span><span>正在读取章节目录…</span></div>';
        } else if (graphState === 'error') {
          chaptersHtml = '<div class="e4-drill-ch-state">章节目录暂不可用，可直接进入科目开始练习。</div>';
        } else {
          var chList = drillHubChapters(graphState);
          if (!chList.length) {
            chaptersHtml = '<div class="e4-drill-ch-state">暂无章节记录，点击上方「' + activeCta + '」查看考点。</div>';
          } else {
            var visible = chaptersExpanded ? chList : chList.slice(0, COLLAPSED_LIMIT);
            chaptersHtml = visible.map(function (ch) {
              var chHref = ROUTES.special + '/' + encodeURIComponent(active.id) + '/' + encodeURIComponent(ch.id);
              return '<a class="e4-drill-ch-row" href="' + chHref + '">' +
                '<span class="e4-drill-ch-icon material-symbols-outlined" aria-hidden="true">' + drillChapterIcon(ch.title) + '</span>' +
                '<span class="e4-drill-ch-title">' + escapeHtml(ch.title || '未命名章节') + '</span>' +
                '<span class="e4-drill-ch-arrow material-symbols-outlined" aria-hidden="true">chevron_right</span>' +
                '</a>';
            }).join('');
            if (chList.length > COLLAPSED_LIMIT) {
              chaptersHtml += '<button type="button" class="e4-drill-ch-toggle" data-e4-hub-toggle-chapters aria-expanded="' + (chaptersExpanded ? 'true' : 'false') + '">' +
                '<span>' + (chaptersExpanded ? '收起章节列表' : '展开全部（共 ' + chList.length + ' 章）') + '</span>' +
                '<span class="material-symbols-outlined" aria-hidden="true">' + (chaptersExpanded ? 'expand_less' : 'expand_more') + '</span>' +
                '</button>';
            }
          }
        }

        var sideCards = SUBJECTS.filter(function (item) { return item.id !== active.id; }).map(function (item) {
          var row = courseOf(item.id);
          var done = row ? number(row.attempted) : 0;
          var total = row ? number(row.questionCount) : 0;
          var percent = pct(done, total);
          var href = ROUTES.special + '/' + encodeURIComponent(item.id);
          return '<div class="e4-drill-side-card" role="button" tabindex="0" data-e4-hub-select="' + item.id + '" aria-label="切换预览 ' + escapeHtml(item.name) + '">' +
            '<div class="e4-drill-side-book">' + drillBookHtml(item.abbr, false) + '</div>' +
            '<div class="e4-drill-side-body">' +
              '<h3>' + escapeHtml(item.name) + '</h3>' +
              '<p>' + escapeHtml(DRILL_TOPICS[item.abbr] || '') + '</p>' +
              '<div class="e4-drill-progress-meta">' +
                (row ? '<span>练习进度 <b>' + done + ' / ' + total + '</b></span><small>' + percent + '%</small>' : '<span>进度暂不可用</span>') +
              '</div>' +
              (row ? drillSegBar(done, total, 8, item.name + '练习进度') : '') +
            '</div>' +
            '<a class="e4-drill-side-go" href="' + href + '" data-e4-subject="' + item.id + '" aria-label="进入' + escapeHtml(item.name) + '练习" title="直接进入练习">' +
              '<span aria-hidden="true">→</span>' +
            '</a>' +
          '</div>';
        }).join('');

        var heroHref = ROUTES.special + '/' + encodeURIComponent(active.id);
        rt.target.innerHTML = '<div class="e4-root e4-drill-hub-root">' +
          '<div class="e4-drill-hub-head">' +
            '<div class="e4-drill-hub-title">' +
              '<h1>408 考点专项</h1>' +
              '<p>按学科与章节系统练习 408 核心考点，夯实基础、查漏补缺。</p>' +
            '</div>' +
            '<a class="e4-drill-hub-back" href="' + ROUTES.home + '"><span aria-hidden="true">←</span> 备考中心</a>' +
          '</div>' +
          '<div class="e4-drill-hub">' +
            '<section class="e4-drill-hub-main" aria-label="当前主推科目">' +
              '<div class="e4-drill-hero is-' + activeHeroMode + '" data-e4-active-subject="' + active.id + '">' +
                '<div class="e4-drill-hero-art" aria-hidden="true">' + activeArtHtml + '</div>' +
                '<div class="e4-drill-hero-copy">' +
                  '<h2>' + escapeHtml(active.name) + '</h2>' +
                  '<p class="e4-drill-hero-topics">' + escapeHtml(DRILL_TOPICS[active.abbr] || '') + '</p>' +
                  '<div class="e4-drill-progress-meta is-hero">' +
                    (activeRow ? '<span>练习进度 <b>' + activeDone + ' / ' + activeTotal + '</b></span><small>' + activePct + '%</small>' : '<span>进度暂不可用</span>') +
                  '</div>' +
                  (activeRow ? drillSegBar(activeDone, activeTotal, 10, active.name + '练习进度') : '') +
                  '<a class="e4-drill-hero-btn" href="' + heroHref + '" data-e4-subject="' + active.id + '">' +
                    activeCta + ' <span aria-hidden="true">→</span>' +
                  '</a>' +
                '</div>' +
              '</div>' +
              '<div class="e4-drill-chapters">' +
                '<div class="e4-drill-ch-head">' +
                  '<span class="material-symbols-outlined" aria-hidden="true">menu_book</span>' +
                  '<h3>章节练习</h3>' +
                '</div>' +
                '<nav class="e4-drill-ch-list" aria-label="' + escapeHtml(active.name) + '章节列表">' + chaptersHtml + '</nav>' +
              '</div>' +
            '</section>' +
            '<aside class="e4-drill-hub-side" aria-label="切换其他科目">' + sideCards + '</aside>' +
          '</div>' +
        '</div>';

        var chToggle = rt.target.querySelector('[data-e4-hub-toggle-chapters]');
        if (chToggle) {
          chToggle.addEventListener('click', function () {
            state.special.hubChaptersExpanded = !state.special.hubChaptersExpanded;
            renderHub(graphState);
          });
        }

        rt.target.querySelectorAll('[data-e4-hub-select]').forEach(function (card) {
          function pick(event) {
            if (event && event.target && event.target.closest && event.target.closest('.e4-drill-side-go')) return;
            var nextId = card.getAttribute('data-e4-hub-select');
            if (!nextId || nextId === state.special.hubCourseId) return;
            state.special.hubCourseId = nextId;
            state.special.hubChaptersExpanded = false;
            loadHubGraph(nextId);
          }
          card.addEventListener('click', pick);
          card.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              pick(event);
            }
          });
        });
      }

      function loadHubGraph(courseId) {
        var cached = state.special.hubGraphs[courseId];
        if (cached) {
          renderHub(cached);
          return;
        }
        renderHub('loading');
        apiGet('/api/learning/space/catalog/courses/' + encodeURIComponent(courseId) + '/graph').then(function (graph) {
          state.special.hubGraphs[courseId] = graph;
          if (guard(token) && state.special.hubCourseId === courseId) renderHub(graph);
        }).catch(function () {
          if (guard(token) && state.special.hubCourseId === courseId) renderHub('error');
        });
      }

      loadHubGraph(activeId);
    }).catch(function (error) { if (guard(token)) renderFailure(error.message); });
  }

  function openSpecialRoute(courseId, nodeId) {
    clearDrillEffects();
    rt.currentRetry = function () { openSpecialRoute(courseId, nodeId); };
    var subject = subjectByCourse(courseId);
    if (!subject) return openDrillSubjects();
    var cid = subject.id;
    setLastSpecialCourseId(cid);
    state.special.hubCourseId = cid;
    var progressRequest = apiGet('/api/learning/space/catalog/courses/' + encodeURIComponent(cid) + '/progress').catch(function () { return null; });
    var token = ++rt.seq;
    setLoading('正在读取四科考点与题库…');
    var questionsRequest = apiGet('/api/learning/space/catalog/courses/' + encodeURIComponent(cid) + '/questions');
    var planRequest = apiGet('/api/learning/space/catalog/review/plan').catch(function () { return null; });
    Promise.all([
      apiGet('/api/learning/space/catalog/courses'),
      apiGet('/api/learning/space/catalog/mastery'),
      apiGet('/api/learning/space/catalog/review').catch(function () { return { questions: [], count: 0 }; }),
      apiGet('/api/learning/space/catalog/courses/' + encodeURIComponent(cid) + '/graph'),
      apiGet('/api/learning/space/catalog/exam-frequency').catch(function () { return null; }),
      apiGet('/api/learning/space/catalog/favorites').catch(function () { return { favorites: [], available: false }; }),
      questionsRequest, planRequest, progressRequest
    ]).then(function (values) {
      if (!guard(token)) return;
      state.special.courses = values[0];
      state.special.mastery = values[1];
      state.special.review = values[2];
      state.special.courseId = cid;
      state.special.graph = values[3];
      state.special.indexStats = values[4] || null;
      state.special.favorites = (values[5] && values[5].favorites) || [];
      state.special.favoriteAvailable = !!(values[5] && values[5].available);
      state.special.favoriting = false;
      state.special.questions = values[6].questions || [];
      state.special.detail = null;
      state.special.detailId = '';
      state.special.detailLoading = '';
      state.special.detailError = '';
      var progress = values[8];
      state.special.answered = new Set(((progress && progress.latest) || []).map(function (row) { return row.question_id; }));
      var wanted = specialLeafNodes().find(function (node) { return node.id === nodeId; });
      var chapters = specialChapters();
      var chapter = chapters.find(function (item) { return item.id === nodeId; }) || chapters[0];
      state.special.chapterId = wanted ? wanted.parent_id : (chapter && chapter.id);
      state.special.nodeId = wanted ? wanted.id : '';
      state.special.view = wanted ? 'node' : 'guide';
      state.special.typeFilter = '';
      state.special.expanded = true;
      state.special.side = false;
      state.special.treeOpen = true;
      var path = location.hash.split('/');
      if (!wanted && nodeId && nodeId === state.special.chapterId) {
        if (['types', 'sections'].includes(path[5])) state.special.view = path[5];
        if (path[5] === 'type') {
          var start = drillQuestions().find(function (q) { return q.type === path[6]; });
          if (start) {
            state.special.typeFilter = start.type;
            state.special.nodeId = start.nodeId;
            state.special.view = 'type';
          }
        }
      }
      state.special.questionIndex = 0;
      state.special.result = null;
      state.special.resultQuestionId = '';
      state.special.reviewItem = null;
      state.special.plan = values[7] || null;
      state.special.planError = '';
      state.special.attemptId = '';
      state.special.selectedCause = '';
      state.special.causeNote = '';
      state.special.diagnosisSaving = false;
      state.special.diagnosisSaved = false;
      state.special.diagnosisError = '';
      state.special.variants = [];
      state.special.variantsLoading = false;
      state.special.variantError = '';
      state.special.reviewTarget = null;
      state.special.variant = null;
      state.special.rounds = {};
      state.special.drafts = {};
      state.special.focus = false;
      drillHash();
      renderSpecial();
    }).catch(function (error) { if (guard(token)) renderFailure(error.message); });
  }
  function specialChapters() {
    var nodes = (state.special.graph && state.special.graph.nodes) || [];
    return nodes.filter(function (node) { return number(node.level) === 0; }).sort(function (a, b) {
      return (number(a.sort) - number(b.sort)) || String(a.title).localeCompare(String(b.title), 'zh');
    });
  }
  function specialLeafNodes() {
    var nodes = (state.special.graph && state.special.graph.nodes) || [];
    return nodes.filter(function (node) { return number(node.level) >= 1; });
  }
  function specialNodeQuestions(nodeId) {
    if (!nodeId) return [];
    return state.special.questions.filter(function (question) { return question.nodeId === nodeId; });
  }
  function specialChildNodes(chapterId) {
    return specialLeafNodes().filter(function (node) { return node.parent_id === chapterId; });
  }
  function specialCurrentNode() {
    var nodes = specialLeafNodes();
    for (var i = 0; i < nodes.length; i += 1) if (nodes[i].id === state.special.nodeId) return nodes[i];
    return null;
  }
  function specialFilteredQuestions() {
    if (!['type','node'].includes(state.special.view)) return [];
    var list = state.special.view === 'type' ? drillQuestions() : specialNodeQuestions(state.special.nodeId);
    var filter = state.special.typeFilter;
    if (filter) list = list.filter(function (question) { return question.type === filter; });
    return list;
  }
  function specialCurrentQuestion() {
    var list = specialFilteredQuestions();
    if (!list.length) return null;
    var index = Math.max(0, Math.min(state.special.questionIndex, list.length - 1));
    return list[index];
  }
  function specialRoundsFor(nodeId) {
    var rounds = state.special.rounds || {};
    return rounds[nodeId] || {};
  }
  function specialRoundRecord(nodeId, questionId) {
    if (!nodeId || !questionId) return null;
    return specialRoundsFor(nodeId)[questionId] || null;
  }
  function rememberSpecialRound(nodeId, questionId, patch) {
    if (!nodeId || !questionId) return null;
    if (!state.special.rounds) state.special.rounds = {};
    var map = state.special.rounds[nodeId] || (state.special.rounds[nodeId] = {});
    var record = map[questionId] || {
      result: null, attemptId: '', selectedCause: '', causeNote: '',
      diagnosisSaved: false, variants: [], variantError: ''
    };
    Object.keys(patch || {}).forEach(function (key) { record[key] = patch[key]; });
    map[questionId] = record;
    return record;
  }
  function forgetSpecialRound(nodeId, questionId) {
    var map = state.special.rounds && state.special.rounds[nodeId];
    if (!map) return;
    delete map[questionId];
    if (!Object.keys(map).length) delete state.special.rounds[nodeId];
  }
  function specialRoundMark(record) {
    if (!record || !record.result) return '';
    if (record.result.status === 'graded') return record.result.correct ? 'correct' : 'wrong';
    return 'pending';
  }
  function specialRoundSummary(questionList) {
    var total = questionList.length, answered = 0, correct = 0, pending = 0;
    questionList.forEach(function (question) {
      var record = specialRoundRecord(question.nodeId, question.id);
      if (!record || !record.result) return;
      answered += 1;
      if (record.result.status === 'graded') {
        if (record.result.correct) correct += 1;
      } else {
        pending += 1;
      }
    });
    return { total: total, answered: answered, correct: correct, pending: pending };
  }
  function specialRoundSummaryText(questionList) {
    var summary = specialRoundSummary(questionList);
    return '本轮 ' + summary.answered + ' / ' + summary.total + ' · 答对 ' + summary.correct +
      (summary.pending ? ' · 待复核 ' + summary.pending : '');
  }
  function specialDraftsFor(nodeId) {
    var drafts = state.special.drafts || {};
    return drafts[nodeId] || {};
  }
  function specialDraftFor(nodeId, questionId) {
    if (!nodeId || !questionId) return [];
    var values = specialDraftsFor(nodeId)[questionId];
    return Array.isArray(values) ? values : [];
  }
  function setSpecialDraft(nodeId, questionId, values) {
    if (!nodeId || !questionId) return;
    if (!state.special.drafts) state.special.drafts = {};
    var map = state.special.drafts[nodeId] || (state.special.drafts[nodeId] = {});
    if (values && values.length) map[questionId] = values;
    else {
      delete map[questionId];
      if (!Object.keys(map).length) delete state.special.drafts[nodeId];
    }
  }
  function applySpecialRound(nodeId, questionId) {
    var record = specialRoundRecord(nodeId, questionId);
    state.special.result = record && record.result ? record.result : null;
    state.special.resultQuestionId = record && record.result ? questionId : '';
    state.special.attemptId = record ? record.attemptId || '' : '';
    state.special.selectedCause = record ? record.selectedCause || '' : '';
    state.special.causeNote = record ? record.causeNote || '' : '';
    state.special.diagnosisSaved = !!(record && record.diagnosisSaved);
    state.special.diagnosisError = '';
    state.special.variants = record && Array.isArray(record.variants) ? record.variants.slice() : [];
    state.special.variantsLoading = false;
    state.special.variantError = record && record.variantError ? record.variantError : '';
    state.special.variant = null;
    state.special.reviewItem = null;
  }
  function updateCurrentSpecialRound(patch) {
    var qid = state.special.resultQuestionId;
    if (!qid || !specialRoundRecord(state.special.nodeId, qid)) return;
    rememberSpecialRound(state.special.nodeId, qid, patch);
  }
  function specialOnQuestion(nodeId, questionId) {
    if (!rt.mounted || !rt.target || !questionId) return false;
    if (state.special.variant || state.special.reviewItem) return false;
    if (state.special.nodeId !== nodeId) return false;
    var current = specialCurrentQuestion();
    return !!(current && current.id === questionId);
  }
  function specialViewingQuestion(nodeId, questionId, attemptId) {
    if (!specialOnQuestion(nodeId, questionId)) return false;
    if (state.special.resultQuestionId !== questionId) return false;
    if (attemptId != null && state.special.attemptId !== attemptId) return false;
    return true;
  }
  function specialMasteryNode(nodeId) {
    var courses = (state.special.mastery && state.special.mastery.courses) || [];
    for (var i = 0; i < courses.length; i += 1) {
      if (courses[i].courseId !== state.special.courseId) continue;
      var nodes = courses[i].nodes || [];
      for (var j = 0; j < nodes.length; j += 1) if (nodes[j].nodeId === nodeId) return nodes[j];
    }
    return null;
  }
  function specialReviewForCourse() {
    var list = (state.special.review && state.special.review.questions) || [];
    return list.filter(function (item) { return item.courseId === state.special.courseId; });
  }
  function specialSubjectFrequency() {
    var subjects = (state.special.indexStats && state.special.indexStats.subjects) || [];
    for (var i = 0; i < subjects.length; i += 1) {
      if (subjects[i].courseId === state.special.courseId) return subjects[i];
    }
    return null;
  }
  function specialNodeFrequency(nodeId) {
    if (!nodeId || !state.special.indexStats) return null;
    if (!specialSubjectFrequency()) return null;
    var record = (state.special.indexStats.nodes || {})[nodeId];
    if (record) return { mapped: true, count: number(record.count), years: record.years || [], topics: record.topics || [] };
    return { mapped: false };
  }
  function specialFavoritesForCourse() {
    return (state.special.favorites || []).filter(function (item) { return item.courseId === state.special.courseId; });
  }
  function isSpecialFavorite(nodeId) {
    return (state.special.favorites || []).some(function (item) { return item.nodeId === nodeId; });
  }
  function toggleSpecialFavorite(nodeId) {
    if (!nodeId || state.special.favoriting) return;
    if (!state.special.favoriteAvailable) { toast('收藏功能暂不可用，请刷新后重试。'); return; }
    var want = !isSpecialFavorite(nodeId);
    state.special.favoriting = true;
    postJson('/api/learning/space/catalog/favorites', { nodeId: nodeId, favorite: want }).then(function (value) {
      state.special.favoriting = false;
      var list = (state.special.favorites || []).filter(function (item) { return item.nodeId !== nodeId; });
      if (value.favorited) {
        var node = specialCurrentNode();
        list.unshift({ nodeId: nodeId, courseId: state.special.courseId, courseName: subjectNameOfCourse(state.special.courseId),
                       title: node ? node.title : nodeId, level: node ? node.level : 1, favoritedAt: new Date().toISOString() });
      }
      state.special.favorites = list;
      renderSpecial();
      toast(value.favorited ? '已收藏该考点（仅本人可见）' : '已取消收藏');
    }).catch(function (error) {
      state.special.favoriting = false;
      toast('收藏未保存：' + (error.message || '未知错误'));
    });
  }
  function resetSpecialDetail() {
    state.special.detail = null;
    state.special.detailId = '';
    state.special.detailLoading = '';
    state.special.detailError = '';
  }
  function ensureSpecialDetail() {
    var current = specialCurrentQuestion();
    if (!current || state.special.detailError) return;
    if (state.special.detail && state.special.detail.id === current.id) return;
    if (state.special.detailLoading === current.id) return;
    state.special.detailLoading = current.id;
    var requested = current.id, courseId = state.special.courseId, nodeId = state.special.nodeId;
    apiGet('/api/learning/space/catalog/questions/' + encodeURIComponent(requested)).then(function (value) {
      if (!rt.mounted) return;
      if (state.special.courseId !== courseId || state.special.nodeId !== nodeId || state.special.detailLoading !== requested) return;
      state.special.detail = value.question || null;
      state.special.detailId = requested;
      state.special.detailLoading = '';
      state.special.detailError = '';
      renderSpecial();
    }).catch(function (error) {
      if (!rt.mounted || state.special.detailLoading !== requested) return;
      state.special.detailLoading = '';
      state.special.detailError = error.message || '题目详情读取失败';
      renderSpecial();
    });
  }
  function showSpecialQuestionAt(index) {
    var list = specialFilteredQuestions();
    if (!list.length) {
      state.special.questionIndex = 0;
      applySpecialRound(state.special.nodeId, '');
      resetSpecialDetail();
      renderSpecial();
      return;
    }
    var next = Number(index);
    if (!isFinite(next)) next = 0;
    state.special.questionIndex = ((next % list.length) + list.length) % list.length;
    var current = list[state.special.questionIndex];
    state.special.nodeId = current.nodeId;
    applySpecialRound(state.special.nodeId, current ? current.id : '');
    resetSpecialDetail();
    renderSpecial();
  }
  function setSpecialNode(nodeId) {
    var selected = specialLeafNodes().find(function (node) { return node.id === nodeId; });
    if (!selected) return;
    state.special.nodeId = nodeId;
    state.special.chapterId = selected.parent_id;
    state.special.view = 'node';
    state.special.expanded = true;
    state.special.typeFilter = '';
    state.special.questionIndex = 0;
    replaceHash('space/exam408/special/' + encodeURIComponent(state.special.courseId) + '/' + encodeURIComponent(nodeId));
    showSpecialQuestionAt(0);
  }
  function specialFocusBarHtml(subject, selectedNode, questionList) {
    return '<div class="e4-focus-bar" role="region" aria-label="专注模式控制栏">' +
      '<div class="e4-focus-info"><span class="e4-focus-eyebrow">FOCUS DRILL</span>' +
      '<strong class="e4-focus-title">' + escapeHtml(subject.name) + ' · ' + escapeHtml(selectedNode ? selectedNode.title : '未选择考点') + '</strong>' +
      '<span class="e4-focus-summary" role="status" aria-live="polite">' + escapeHtml(specialRoundSummaryText(questionList)) + '</span></div>' +
      '<button type="button" class="e4-btn e4-focus-exit" data-e4-focus-toggle aria-pressed="true">退出专注</button></div>';
  }
  var releaseDrill, lastDrillView;
  function clearDrillEffects() {
    if (releaseDrill) releaseDrill();
    releaseDrill = null;
  }
  function drillQuestions() {
    var ids = new Set(specialChildNodes(state.special.chapterId).map(function (n) { return n.id; }));
    return state.special.questions.filter(function (q) { return ids.has(q.nodeId); });
  }
  function drillHash() {
    var sp = state.special;
    var suffix = sp.view === 'node' ? encodeURIComponent(sp.nodeId) : encodeURIComponent(sp.chapterId || '') +
      (sp.view === 'guide' ? '' : '/' + sp.view + (sp.view === 'type' ? '/' + encodeURIComponent(sp.typeFilter) : ''));
    replaceHash('space/exam408/special/' + encodeURIComponent(sp.courseId) + '/' + suffix);
  }
  function drillView(view, type) {
    var sp = state.special;
    sp.view = view;
    sp.typeFilter = type || '';
    sp.expanded = true;
    sp.nodeId = '';
    sp.reviewTarget = null;
    drillHash();
    showSpecialQuestionAt(0);
  }
  function drillDone(list) {
    return list.filter(function (q) { return state.special.answered.has(q.id); }).length;
  }
  function drillTree(chapters) {
    var sp = state.special;
    return chapters.map(function (chapter, i) {
      var active = sp.chapterId === chapter.id;
      var open = active && sp.expanded;
      var total = 0;
      var rows = specialChildNodes(chapter.id).map(function (node) {
        var list = specialNodeQuestions(node.id), done = drillDone(list);
        total += list.length;
        var selected = sp.nodeId === node.id;
        var status = !done ? 'idle' : done === list.length ? 'done' : 'partial';
        return '<button class="ccv-tree-node' + (selected ? ' is-active' : '') + '" data-e4-node="' + escapeHtml(node.id) +
          '" aria-current="' + selected + '"' + (list.length ? '' : ' disabled') + '><span class="ccv-tree-node__dot ccv-tree-node__dot--' + status +
          '"></span><span class="ccv-tree-node__name">' + escapeHtml(node.title) + '</span><small>' + done + '/' + list.length + '</small></button>';
      }).join('');
      return '<div class="ccv-tree-chapter' + (open ? ' is-open' : '') + '"><button class="ccv-tree-item" data-e4-chapter="' +
        escapeHtml(chapter.id) + '" aria-expanded="' + open + '"><span class="ccv-tree-number">' + String(i+1).padStart(2,'0') +
        '</span><span class="ccv-tree-item__label">' + escapeHtml(chapter.title) + '</span><small>' + total +
        ' 题</small><span class="material-symbols-outlined ccv-tree-item__chevron" aria-hidden="true">expand_more</span></button>' +
        (open ? '<div class="ccv-tree-children">' + rows + '</div>' : '') + '</div>';
    }).join('');
  }
  function drillFrequency(node) {
    var stats = state.special.indexStats;
    var subject = specialSubjectFrequency();
    var freq = node && specialNodeFrequency(node.id);
    var label = '考频与范围';
    var body = '';
    if (!subject || !stats) {
      body = '<p class="e4-meta">本科目考频暂不可用。</p>';
    } else {
      if (freq && freq.mapped) {
        label = '本考点考频 · ' + freq.count + ' 次';
        body = '<p class="e4-meta">' + escapeHtml(node.title) + ' · ' + freq.count + ' 次' +
          (freq.years.length ? '（' + escapeHtml(freq.years.join('、')) + '）' : '') + '</p>';
      } else if (node) {
        body = '<p class="e4-meta">当前考点暂无已映射真题。</p>';
      }
      var topics = (subject.topics || []).slice(0, 5);
      body += '<p class="e4-freq-heading">本科目高频考点 · ' + number(subject.verifiedEntries) + ' 条记录</p>' +
        '<ul class="e4-topic-freq">' + topics.map(function (item) {
          return '<li><span>' + escapeHtml(item.nodeTitle || item.topic || '未映射考点') +
            '</span><small>' + number(item.count) + ' 次</small></li>';
        }).join('') + '</ul><p class="e4-meta">统计范围 · 四科共 ' + number(stats.verifiedEntries) +
          (stats.realQuestionCount ? ' 道真题' : ' 条已核验索引') + '</p>';
    }
    return '<details class="e4-freq"><summary>' + label + '</summary><div class="e4-freq-body" tabindex="0">' + body + '</div></details>';
  }

  function drillSidePanel(key, title, info, body) {
    var open = rt.target.querySelector('[data-e4-panel="' + key + '"][open]');
    return '<details class="e4-panel e4-side-panel e4-fold" data-e4-panel="' + key + '"' + (open ? ' open' : '') +
      '><summary><span>' + title + '</span>' + info + '</summary>' + body + '</details>';
  }

  function drillMain(current, list, node, parent) {
    var sp = state.special;
    var chapter = specialChapters().find(function (c) { return c.id === sp.chapterId; });
    if (!chapter || sp.reviewItem || sp.variant) return specialMainHtml(current, list, node, parent);
    var questions = drillQuestions(), scope = current ? list : questions;
    var nodes = specialChildNodes(chapter.id).filter(function (n) { return specialNodeQuestions(n.id).length; });
    var done = drillDone(scope), percent = scope.length ? Math.round(100 * done / scope.length) : 0;
    var subtitle = sp.view === 'type' ? typeLabel(sp.typeFilter) : node && node.title;
    var bar = '<div class="ccv-practice__bar"><div class="ccv-practice__crumb"><div class="e4-drill-label">' +
      '<span class="ccv-eyebrow">当前练习</span>' + drillFrequency(node) + '</div><strong>' +
      escapeHtml(chapter.title + (subtitle ? ' → ' + subtitle : '')) + '</strong></div>' +
      '<div class="ccv-practice__progress"><span class="ccv-practice__progress-label">已作答 ' + done + ' / ' + scope.length +
      '</span><progress aria-label="当前范围作答进度" value="' + done + '" max="' + (scope.length || 1) + '"></progress><small>' + percent + '%</small></div>' +
      (current ? '<div class="e4-actions"><button class="e4-btn" data-e4-view="guide">返回章节</button></div>' : '') + '</div>';
    if (current) return bar + specialMainHtml(current,list,node,parent);
    if (!questions.length) return bar + '<div class="e4-panel">本章暂无已发布题目。</div>';
    var arrow = '<span class="ccv-choice-arrow" aria-hidden="true">→</span>';
    function entry(view, icon, title, hint) {
      return '<button class="ccv-route-card" data-e4-view="' + view + '"><span class="material-symbols-outlined" aria-hidden="true">' +
        icon + '</span><strong>' + title + '</strong><span>' + hint + '</span>' + arrow + '</button>';
    }
    if (sp.view === 'guide') return bar + '<section class="ccv-panel ccv-choices"><h2>从哪里开始练习？</h2><div class="ccv-route-grid">' +
      entry('types','category','从题目出发','按题型专项训练 · 共 ' + questions.length + ' 题') +
      entry('sections','account_tree','从知识小节出发','逐个攻克考点 · 共 ' + nodes.length + ' 节') + '</div></section>';
    var types = sp.view === 'types';
    var head = '<section class="ccv-panel ccv-choices"><div class="ccv-choice-head"><h2>' + (types ? '从题目出发' : '从知识小节出发') +
      '</h2><button class="ccv-btn ccv-btn--primary" data-e4-view="guide">← 重新选择</button></div>';
    if (types) {
      var counts = new Map();
      questions.forEach(function (q) { counts.set(q.type,(counts.get(q.type) || 0) + 1); });
      return bar + head + '<div class="ccv-choice-types">' + Array.from(counts).sort(function (a, b) {
        var order = Object.keys(TYPE_LABEL);
        return order.indexOf(a[0]) - order.indexOf(b[0]);
      }).map(function (pair) {
        var key = escapeHtml(pair[0]);
        return '<button class="ccv-choice" data-e4-drill-type="' + key + '" data-ccv-start-type="' + key + '"><span class="ccv-badge" data-ccv-type="' +
          key + '">' + escapeHtml(typeLabel(pair[0])) + '</span><span>' + pair[1] + ' 题</span>' + arrow + '</button>';
      }).join('') + '</div></section>';
    }
    return bar + head + nodes.map(function (n,i) {
      var items = specialNodeQuestions(n.id);
      return '<button class="ccv-choice" data-ccv-start-node="' + escapeHtml(n.id) + '" data-e4-node="' + escapeHtml(n.id) +
        '"><span class="ccv-tree-number">' + String(i+1).padStart(2,'0') + '</span><strong>' + escapeHtml(n.title) +
        '</strong><small>已答 ' + drillDone(items) + ' / ' + items.length + '</small>' + arrow + '</button>';
    }).join('') + '</section>';
  }
  function renderSpecial() {
    if (!state.special.courseId) return;
    clearDrillEffects();
    var oldTree = rt.target.querySelector('.e4-tree');
    var scroll = oldTree ? oldTree.scrollTop : 0;
    var courseId = state.special.courseId;
    var subject = subjectByCourse(courseId) || SUBJECTS[0];
    var chapters = specialChapters();
    var leafNodes = specialLeafNodes();
    var selectedNode = specialCurrentNode();
    var questionList = specialFilteredQuestions();
    var current = specialCurrentQuestion();
    var totalQuestions = leafNodes.reduce(function (sum, node) { return sum + specialNodeQuestions(node.id).length; }, 0);
    var focusBar = state.special.focus ? specialFocusBarHtml(subject, selectedNode, questionList) : '';

    var treeHtml = drillTree(chapters);
    var currentNodeMastery = selectedNode ? specialMasteryNode(selectedNode.id) : null;
    var masteryLine = currentNodeMastery
      ? '已作答 ' + number(currentNodeMastery.attempted) + ' / ' + number(currentNodeMastery.questionCount) + ' 题 · 掌握 ' + number(currentNodeMastery.mastered) + ' 题'
      : (selectedNode ? '该考点尚无作答记录（未学习）' : '');
    var chapterOfNode = null;
    if (selectedNode) {
      for (var i = 0; i < chapters.length; i += 1) {
        if (chapters[i].id === selectedNode.parent_id) { chapterOfNode = chapters[i]; break; }
      }
    }
    var courseGraphHref = '#space/learn/' + encodeURIComponent(courseId) + '/graph' + (selectedNode ? '/' + encodeURIComponent(selectedNode.id) : '');

    var favoriteSelected = selectedNode ? isSpecialFavorite(selectedNode.id) : false;
    var courseFavorites = specialFavoritesForCourse();
    var favoritesHtml = !state.special.favoriteAvailable
      ? '<p class="e4-meta">收藏数据暂不可用；当前不显示收藏状态，也不伪造收藏。</p>'
      : (courseFavorites.length
        ? '<div class="e4-wrong-list">' + courseFavorites.slice(0, 6).map(function (item) {
          return '<button type="button" class="e4-wrong-item" data-e4-fav-node="' + escapeHtml(item.nodeId) + '">' +
            '<span class="e4-wrong-title">' + escapeHtml(item.title) + '</span><span class="e4-meta">已收藏 · 点击定位</span></button>';
        }).join('') + '</div>'
        : '<p class="e4-meta">还没有收藏本考点的知识点；在“当前考点”点击 ☆ 收藏，收藏仅本人可见。</p>');
    var reviewItems = specialReviewForCourse();
    var reviewHtml = reviewItems.length ? '<div class="e4-wrong-list">' + reviewItems.slice(0, 5).map(function (item) {
      return '<button type="button" class="e4-wrong-item" data-e4-review="' + escapeHtml(item.questionId) + '">' +
        '<span class="e4-wrong-title">' + escapeHtml(item.nodeTitle || item.topic || '错题') + '</span>' +
        '<span class="e4-meta">错 ' + number(item.wrongCount) + ' 次 · ' + escapeHtml(typeLabel(item.type)) + '</span></button>';
    }).join('') + '</div>' : '<p class="e4-meta">本科目暂无关联错题。完成练习后，答错的课程题会自动出现在这里。</p>';

    var treeWidth = 290;
    try {
      var savedW = Number(localStorage.getItem('xingtu.e4.treeWidth'));
      if (savedW >= 210 && savedW <= 480) treeWidth = savedW;
    } catch (e) {}

    rt.target.innerHTML = '<div class="e4-root e4-drill-page">' +
      pageHead({
        eyebrow: 'TOPIC DRILL · ' + escapeHtml(subject.name),
        title: '408 考点专项',
        quote: 'One concept at a time, four subjects within reach.',
        back: { href: ROUTES.special, label: '返回科目选择' },
        sub: '选择章节，按题型或知识小节开始练习。'
      }) +
      '<div class="e4-special is-resizable" style="--e4-tree-w:' + treeWidth + 'px">' +
        '<aside class="e4-tree-panel" aria-label="四科考点树">' +
          '<div class="ccv-tree-overview"><div class="ccv-tree-all"><span>全部章节</span><small>' + drillDone(state.special.questions) + ' / ' + totalQuestions +
          ' 题</small></div><progress aria-label="本科目作答进度" max="' + (totalQuestions || 1) + '" value="' + drillDone(state.special.questions) + '"></progress></div>' +
          '<div class="e4-tree" role="group" aria-label="' + escapeHtml(subject.name) + '章节与考点">' + (treeHtml || '<p class="e4-meta">课程图谱暂不可用</p>') + '</div>' +
        '</aside>' +
        '<div class="e4-tree-resizer" role="separator" aria-orientation="vertical" aria-label="拖动调整考点树宽度" title="拖动调整宽度，双击重置" tabindex="0"></div>' +
        '<section class="e4-special-main" aria-label="专项答题区">' + drillMain(current, questionList, selectedNode, chapterOfNode) + '</section>' +
      '</div></div>';
    bindSpecial();
    var split = rt.target.querySelector('.e4-special.is-resizable');
    var resizer = rt.target.querySelector('.e4-tree-resizer');
    if (split && resizer) {
      function applyTreeWidth(px, persist) {
        var clamped = Math.max(210, Math.min(480, Math.round(px)));
        split.style.setProperty('--e4-tree-w', clamped + 'px');
        resizer.setAttribute('aria-valuenow', String(clamped));
        if (persist) {
          try { localStorage.setItem('xingtu.e4.treeWidth', String(clamped)); } catch (e) {}
        }
        return clamped;
      }
      resizer.setAttribute('aria-valuemin', '210');
      resizer.setAttribute('aria-valuemax', '480');
      resizer.setAttribute('aria-valuenow', String(treeWidth));
      resizer.addEventListener('pointerdown', function (event) {
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        event.preventDefault();
        var startX = event.clientX;
        var treePanel = split.querySelector('.e4-tree-panel');
        var startW = treePanel ? treePanel.getBoundingClientRect().width : treeWidth;
        var latest = startW;
        resizer.classList.add('is-dragging');
        document.body.classList.add('e4-is-resizing');
        try { resizer.setPointerCapture(event.pointerId); } catch (e) {}
        function onMove(ev) {
          latest = applyTreeWidth(startW + (ev.clientX - startX), false);
        }
        function onUp() {
          resizer.classList.remove('is-dragging');
          document.body.classList.remove('e4-is-resizing');
          resizer.removeEventListener('pointermove', onMove);
          resizer.removeEventListener('pointerup', onUp);
          resizer.removeEventListener('pointercancel', onUp);
          applyTreeWidth(latest, true);
        }
        resizer.addEventListener('pointermove', onMove);
        resizer.addEventListener('pointerup', onUp);
        resizer.addEventListener('pointercancel', onUp);
      });
      resizer.addEventListener('dblclick', function () { applyTreeWidth(290, true); });
      resizer.addEventListener('keydown', function (event) {
        var cur = Number(resizer.getAttribute('aria-valuenow')) || treeWidth;
        if (event.key === 'ArrowLeft') { event.preventDefault(); applyTreeWidth(cur - 20, true); }
        if (event.key === 'ArrowRight') { event.preventDefault(); applyTreeWidth(cur + 20, true); }
        if (event.key === 'Home') { event.preventDefault(); applyTreeWidth(290, true); }
      });
    }
    var tree = rt.target.querySelector('.e4-tree');
    tree.scrollTop = scroll;
    var selected = tree.querySelector('.is-active') || tree.querySelector('.is-open .ccv-tree-item');
    if (selected) {
      var rect = selected.getBoundingClientRect(), bounds = tree.getBoundingClientRect();
      if (rect.bottom > bounds.bottom) tree.scrollTop += rect.bottom - bounds.bottom + 8;
      if (rect.top < bounds.top) tree.scrollTop += rect.top - bounds.top - 8;
    }
    var panel = rt.target.querySelector('.ccv-choices');
    var key = state.special.chapterId + '/' + state.special.view;
    if (panel && root.XingtuPracticeEffects) releaseDrill = root.XingtuPracticeEffects.mount(panel, key !== lastDrillView);
    lastDrillView = key;
  }
  function specialMainHtml(current, questionList, selectedNode, chapterOfNode) {
    if (state.special.variant) return specialVariantHtml();
    if (state.special.reviewItem) return specialReviewCardHtml(state.special.reviewItem);
    if (!selectedNode) {
      return '<div class="e4-panel">' + emptyState('account_tree', '选择一个考点', '请展开章节，选择要练习的知识小节。', '') + '</div>';
    }
    if (!questionList.length) {
      return '<div class="e4-panel">' + emptyState('quiz', '该考点暂无匹配题目', '请返回章节，选择其他题型或知识小节。', '') + '</div>';
    }
    if (!current) return '<div class="e4-panel">' + emptyState('quiz', '暂无题目', '', '') + '</div>';
    var index = Math.max(0, Math.min(state.special.questionIndex, questionList.length - 1));
    var navHtml = '<div class="e4-qnav-head"><span class="e4-qnav-summary" role="status" aria-live="polite">' + escapeHtml(specialRoundSummaryText(questionList)) + '</span>' +
      '<span class="e4-qnav-legend" aria-hidden="true"><i class="is-correct"></i>答对<i class="is-wrong"></i>答错<i class="is-pending"></i>待复核</span></div>' +
      '<div class="e4-qnav" role="group" aria-label="题号导航">' + questionList.map(function (item, qi) {
        var mark = specialRoundMark(specialRoundRecord(item.nodeId, item.id));
        var markLabel = mark === 'correct' ? '答对' : (mark === 'wrong' ? '答错' : (mark === 'pending' ? '待复核' : '未作答'));
        return '<button type="button" class="e4-qnav-btn' + (qi === index ? ' is-active' : '') + (mark ? ' is-' + mark : '') +
          '" data-e4-special-jump="' + qi + '" aria-label="第 ' + (qi + 1) + ' 题，' + markLabel + '" title="第 ' + (qi + 1) + ' 题 · ' + markLabel + '">' + (qi + 1) + '</button>';
      }).join('') + '</div>';
    var detail = state.special.detail && state.special.detail.id === current.id ? state.special.detail : null;
    var result = state.special.resultQuestionId === current.id ? state.special.result : null;
    var options = result && Array.isArray(result.correctAnswer) ? result.correctAnswer : (result && typeof result.correctAnswer === 'number' ? [result.correctAnswer] : []);
    var userAnswer = result && result.userAnswer != null ? result.userAnswer : null;
    var draft = specialDraftFor(state.special.nodeId, current.id);
    var optionHtml = '';
    if (!detail) {
      optionHtml = '<div class="e4-detail-loading" role="status"><span class="e4-spinner" aria-hidden="true"></span><span>' +
        (state.special.detailError ? '选项读取失败：' + escapeHtml(state.special.detailError) : '正在读取选项与解析…') + '</span></div>';
    } else if (current.type === 'single' || current.type === 'multiple') {
      var optionList = detail.options || [];
      optionHtml = '<div class="e4-options" role="group" aria-label="选项">' + optionList.map(function (text, optionIndex) {
        var inputType = current.type === 'multiple' ? 'checkbox' : 'radio';
        var isCorrect = result && options.indexOf(optionIndex) !== -1;
        var isWrongPick = result && userAnswer != null && (Array.isArray(userAnswer) ? userAnswer.indexOf(optionIndex) !== -1 : Number(userAnswer) === optionIndex) && !isCorrect;
        var isChecked = !result && draft.indexOf(String(optionIndex)) !== -1;
        return '<label class="e4-option' + (isChecked ? ' is-checked' : '') + (isCorrect ? ' is-correct' : '') + (isWrongPick ? ' is-wrong' : '') + '">' +
          '<input type="' + inputType + '" name="e4-special-answer" value="' + optionIndex + '" data-e4-option="' + optionIndex + '"' + (isChecked ? ' checked' : '') + (result ? ' disabled' : '') + '>' +
          '<span class="e4-option-key">' + String.fromCharCode(65 + optionIndex) + '</span>' +
          '<span class="e4-option-text">' + inlineText(text) + '</span></label>';
      }).join('') + '</div>';
    } else if (current.type === 'boolean') {
      var trueChecked = !result && draft.indexOf('true') !== -1;
      var falseChecked = !result && draft.indexOf('false') !== -1;
      optionHtml = '<div class="e4-options" role="group" aria-label="判断">' +
        '<label class="e4-option' + (trueChecked ? ' is-checked' : '') + '"><input type="radio" name="e4-special-answer" value="true" data-e4-option="true"' + (trueChecked ? ' checked' : '') + (result ? ' disabled' : '') + '><span class="e4-option-key">T</span><span class="e4-option-text">正确</span></label>' +
        '<label class="e4-option' + (falseChecked ? ' is-checked' : '') + '"><input type="radio" name="e4-special-answer" value="false" data-e4-option="false"' + (falseChecked ? ' checked' : '') + (result ? ' disabled' : '') + '><span class="e4-option-key">F</span><span class="e4-option-text">错误</span></label></div>';
    } else if (current.type === 'fill' || current.type === 'short' || current.type === 'comprehensive') {
      var saved = result ? (Array.isArray(userAnswer) ? userAnswer : [userAnswer]) : draft;
      var disabled = result ? ' disabled' : '';
      if (current.type === 'fill') {
        var blanks = (String(detail.prompt || current.prompt).match(/____/g) || []).length || 1;
        for (var blank = 0; blank < blanks; blank++) {
          optionHtml += '<input class="e4-drill-input" data-e4-text-answer aria-label="第 ' + (blank+1) + ' 空" placeholder="第 ' +
            (blank+1) + ' 空" value="' + escapeHtml(saved[blank] || '') + '"' + disabled + '>';
        }
      } else optionHtml = '<textarea class="e4-drill-input" rows="6" data-e4-text-answer aria-label="综合应用题作答" placeholder="写下解题思路与答案"' +
        disabled + '>' + escapeHtml(saved[0] || '') + '</textarea>';
    } else {
      optionHtml = '<div class="e4-banner e4-banner-warn" role="note"><div><strong>该题型暂不支持在专项中作答</strong><p>当前专项支持单选、多选与判断题；其它题型请到课程练习或模拟考试完成。</p></div></div>';
    }
    var feedback = '';
    if (result) {
      if (result.status === 'graded') {
        feedback = '<div class="e4-feedback ' + (result.correct ? 'is-good' : 'is-bad') + '" role="status">' +
          '<strong>' + (result.correct ? '回答正确' : '回答错误') + '</strong>' +
          '<p>你的答案：' + escapeHtml(formatAnswerValue(userAnswer, detail)) + ' · 参考答案：' + escapeHtml(formatAnswerValue(result.correctAnswer, detail)) + '</p>' +
          (result.explanation ? proseHtml(result.explanation) : '') + '</div>';
      } else {
        feedback = '<div class="e4-feedback" role="status"><strong>已保存，待复核</strong><p>' + escapeHtml(result.feedback || '该题未自动判定，不记零分。') + '</p>' +
          (result.explanation ? proseHtml(result.explanation) : '') + '</div>';
      }
    }
    var actions = result
      ? '<button type="button" class="e4-btn" data-e4-special-next>下一题</button><button type="button" class="e4-btn" data-e4-special-retry>重做本题</button>'
      : '<button type="button" class="e4-btn e4-btn-primary" data-e4-special-submit' + (detail ? '' : ' disabled') + '>提交答案</button><button type="button" class="e4-btn" data-e4-special-next>下一题</button>';
    return '<article class="e4-panel e4-question">' +
      navHtml +
      '<div class="e4-q-meta"><span class="ccv-badge" data-ccv-type="' + escapeHtml(current.type) + '">' + escapeHtml(typeLabel(current.type)) + '</span>' +
        '<span class="e4-meta">第 ' + (index + 1) + ' / ' + questionList.length + ' 题 · ' + escapeHtml(chapterOfNode ? chapterOfNode.title : '') + ' · ' + escapeHtml(selectedNode.title) + '</span></div>' +
      '<div class="e4-question-prompt">' + proseHtml((detail && detail.prompt) || current.prompt) + '</div>' +
      (current.type === 'multiple' ? '<p class="e4-hint">多选题：请选择所有正确选项（至少 2 项）。</p>' : '') +
      optionHtml + feedback +
      (result && result.status === 'graded' && !result.correct && state.special.resultQuestionId === current.id ? specialDiagnosisHtml() : '') +
      '<div class="e4-question-actions">' + actions + '<button type="button" class="e4-btn" data-e4-special-feedback>反馈本题</button></div>' +
      '</article>';
  }
  function reviewCauseLabel(cause) { return REVIEW_CAUSE_LABEL[cause] || '未标注'; }
  function planDueText(item) {
    if (item.status === 'mastered') return '已掌握';
    if (item.status === 'pending') return '待判定';
    if (item.overdue) return '已到回访时间';
    if (!item.dueAt) return '';
    var date = new Date(item.dueAt);
    if (isNaN(date.getTime())) return '';
    return (date.getMonth() + 1) + ' 月 ' + date.getDate() + ' 日回访';
  }
  function specialPlanHtml() {
    if (state.special.planError) return '<p class="e4-meta">回访计划暂时读取失败：' + escapeHtml(state.special.planError) + '</p>';
    var plan = state.special.plan;
    if (!plan) return '<p class="e4-meta">回访计划已准备好，作答后按 2 / 3 天节奏提醒回访。</p>';
    var counts = [['due', '待回访'], ['scheduled', '已排期'], ['pending', '待判定'], ['mastered', '已掌握']];
    var summary = '<div class="e4-plan-counts">' + counts.map(function (pair) {
      return '<span class="e4-plan-count is-' + pair[0] + '"><b>' + (Number(plan[pair[0]]) || 0) + '</b>' + pair[1] + '</span>';
    }).join('') + '</div>';
    var cid = state.special.courseId;
    var items = (plan.questions || []).filter(function (item) { return item.courseId === cid; }).slice(0, 6);
    var list = items.length ? items.map(function (item) {
      var active = state.special.reviewTarget && state.special.reviewTarget.questionId === item.questionId;
      var bare = String(item.prompt || '').replace(/<[^>]*>/g, ' ').slice(0, 46);
      return '<button type="button" class="e4-plan-item' + (active ? ' is-active' : '') + '" data-e4-plan-open="' + escapeHtml(item.questionId) + '" aria-label="回访错题：' + escapeHtml(bare) + '">' +
        '<span class="e4-plan-main"><b>' + escapeHtml(item.nodeTitle || item.topic || '408 错题') + '</b><small>' + escapeHtml(bare) + '</small></span>' +
        '<span class="e4-plan-state is-' + escapeHtml(item.status || 'due') + '">' + escapeHtml(REVIEW_STATUS_LABEL[item.status] || item.status || '待回访') + '</span>' +
        '<span class="e4-plan-due">' + escapeHtml(planDueText(item)) + (item.cause ? ' · ' + escapeHtml(reviewCauseLabel(item.cause)) : '') + '</span></button>';
    }).join('') : '<p class="e4-meta">当前课程暂无错题回访，答错的题会自动出现在这里。</p>';
    return summary + list + '<p class="e4-footnote">记录错因 → 同考点变式 → 2 天、3 天后回访；回访答对逐步升级，三次拿下标为已掌握。</p>';
  }
  function specialDiagnosisHtml() {
    if (!state.special.resultQuestionId || !state.special.attemptId) return '';
    var causes = ['concept', 'careless', 'method', 'calculation', 'other'];
    var buttons = causes.map(function (key) {
      var active = state.special.selectedCause === key;
      return '<button type="button" class="e4-cause' + (active ? ' is-active' : '') + '" data-e4-cause="' + key + '" aria-pressed="' + active + '">' + escapeHtml(REVIEW_CAUSE_LABEL[key]) + '</button>';
    }).join('');
    var saved = state.special.diagnosisSaved ? '<span class="e4-chip e4-chip-ok">错因已记录</span>' : '';
    var variants = '';
    if (state.special.variantsLoading) variants = '<p class="e4-meta">正在同考点里找变式题…</p>';
    else if (state.special.variantError) variants = '<p class="e4-meta">变式题暂时读取失败：' + escapeHtml(state.special.variantError) + '</p>';
    else if (state.special.variants.length) {
      variants = '<div class="e4-variant-list"><p class="e4-meta">同考点变式题（任选一道）：</p>' + state.special.variants.map(function (item, i) {
        var bare = String(item.prompt || '').replace(/<[^>]*>/g, ' ').slice(0, 42);
        return '<button type="button" class="e4-variant-item" data-e4-variant-start="' + escapeHtml(item.questionId) + '"><span><b>变式 ' + (i + 1) + '</b> · ' + escapeHtml(typeLabel(item.type)) + ' · ' + escapeHtml(item.topic || '同考点') + '<small>' + escapeHtml(bare) + '</small></span><em>去做 →</em></button>';
      }).join('') + '</div>';
    } else if (state.special.diagnosisSaved) variants = '<p class="e4-meta">同考点暂时没有可用的变式题，已记录错因并加入回访计划。</p>';
    return '<section class="e4-diagnosis" aria-label="错因诊断"><div class="e4-diagnosis-head"><strong>这一步错在哪？</strong><span class="e4-meta">选一个原因，2 / 3 天后回访；也可以马上做一道同考点变式。</span></div>' +
      '<div class="e4-cause-grid" role="group" aria-label="错因">' + buttons + '</div>' +
      '<textarea class="e4-textarea e4-cause-note" data-e4-cause-note rows="2" maxlength="300" placeholder="补充一句当时的想法（可选）">' + escapeHtml(state.special.causeNote || '') + '</textarea>' +
      '<div class="e4-diagnosis-actions"><button type="button" class="e4-btn e4-btn-primary" data-e4-cause-save' + (state.special.selectedCause && !state.special.diagnosisSaving ? '' : ' disabled') + '>' + (state.special.diagnosisSaving ? '保存中…' : '保存错因') + '</button>' + saved +
      (state.special.diagnosisError ? '<span class="e4-diag-error" role="alert">' + escapeHtml(state.special.diagnosisError) + '</span>' : '') + '</div>' + variants + '</section>';
  }
  function specialVariantHtml() {
    var v = state.special.variant;
    if (!v) return '';
    var back = '<button type="button" class="e4-btn" data-e4-variant-back>← 回到刚才的错题</button>';
    if (v.loading) return '<article class="e4-panel e4-question"><p class="e4-detail-loading" role="status"><span class="e4-spinner" aria-hidden="true"></span><span>正在读取同考点变式题…</span></p><div class="e4-question-actions">' + back + '</div></article>';
    if (v.error && !v.question) return '<article class="e4-panel e4-question"><div class="e4-banner e4-banner-warn" role="alert"><div><strong>变式题读取失败</strong><p>' + escapeHtml(v.error) + '</p></div></div><div class="e4-question-actions">' + back + '</div></article>';
    var q = v.question;
    var result = v.result || null;
    var optionHtml = '';
    if (q.type === 'single' || q.type === 'multiple' || q.type === 'boolean') {
      var items = q.type === 'boolean' ? [['true', 'T', '正确'], ['false', 'F', '错误']] : (q.options || []).map(function (text, i) { return [String(i), String.fromCharCode(65 + i), String(text)]; });
      var inputType = q.type === 'multiple' ? 'checkbox' : 'radio';
      optionHtml = '<div class="e4-options" role="group" aria-label="变式题选项">' + items.map(function (item) {
        return '<label class="e4-option"><input type="' + inputType + '" name="e4-variant-answer" value="' + escapeHtml(item[0]) + '"' + (result ? ' disabled' : '') + '><span class="e4-option-key">' + escapeHtml(item[1]) + '</span><span class="e4-option-text">' + escapeHtml(item[2]) + '</span></label>';
      }).join('') + '</div>' + (q.type === 'multiple' ? '<p class="e4-hint">多选题：请选择所有正确选项（至少 2 项）。</p>' : '');
    } else {
      optionHtml = '<textarea class="e4-textarea" data-e4-variant-text rows="4" placeholder="写下你的答案或关键步骤"' + (result ? ' disabled' : '') + '>' + escapeHtml(v.answerText || '') + '</textarea>';
    }
    var feedback = '';
    if (result) {
      feedback = result.status === 'graded'
        ? '<div class="e4-feedback ' + (result.correct ? 'is-good' : 'is-bad') + '" role="status"><strong>' + (result.correct ? '变式答对，掌握度升级' : '变式再试一次') + '</strong><p>你的答案：' + escapeHtml(formatAnswerValue(result.userAnswer, q)) + ' · 参考答案：' + escapeHtml(formatAnswerValue(result.correctAnswer, q)) + '</p>' + (result.explanation ? proseHtml(result.explanation) : '') + '</div>'
        : '<div class="e4-feedback" role="status"><strong>已保存，待复核</strong><p>' + escapeHtml(result.feedback || '该题未自动判定，不记零分。') + '</p></div>';
    }
    return '<article class="e4-panel e4-question e4-variant-card">' +
      '<div class="e4-q-meta"><span class="e4-chip e4-chip-ok">同考点变式</span><span class="e4-meta">' + escapeHtml(typeLabel(q.type)) + ' · ' + escapeHtml(q.topic || '') + ' · 由刚才的错题生成回访</span></div>' +
      '<div class="e4-question-prompt">' + proseHtml(q.prompt || '') + '</div>' + optionHtml + feedback +
      (v.error ? '<p class="e4-diag-error" role="alert">' + escapeHtml(v.error) + '</p>' : '') +
      '<div class="e4-question-actions">' + (result ? '' : '<button type="button" class="e4-btn e4-btn-primary" data-e4-variant-submit' + (v.submitting ? ' disabled' : '') + '>' + (v.submitting ? '提交中…' : '提交变式') + '</button>') + back + '</div>' +
      '<p class="e4-footnote">答对变式后，原错题会在 3 天后回访；下一次答对即标为已掌握。</p></article>';
  }
  function startSpecialVariant(questionId) {
    if (!questionId) return;
    var parentId = state.special.resultQuestionId || '';
    if (!parentId) { toast('请先完成当前题目'); return; }
    state.special.variant = { parentId: parentId, questionId: questionId, version: '', type: '', loading: true, error: '', question: null, result: null, submitting: false };
    renderSpecial();
    apiGet('/api/learning/space/catalog/questions/' + encodeURIComponent(questionId)).then(function (value) {
      if (!rt.mounted || !state.special.variant || state.special.variant.questionId !== questionId) return;
      state.special.variant.question = value.question || null;
      if (!state.special.variant.question) state.special.variant.error = '题目不存在或尚未发布';
      state.special.variant.loading = false;
      renderSpecial();
    }).catch(function (error) {
      if (!rt.mounted || !state.special.variant || state.special.variant.questionId !== questionId) return;
      state.special.variant.loading = false;
      state.special.variant.error = error.message || '变式题读取失败';
      renderSpecial();
    });
  }
  function submitSpecialVariant() {
    var v = state.special.variant;
    if (!v || !v.question || v.submitting) return;
    var q = v.question;
    var answer;
    if (q.type === 'single') {
      var checked = rt.target.querySelector('input[name="e4-variant-answer"]:checked');
      if (!checked) { toast('请先选择一个选项'); return; }
      answer = Number(checked.value);
    } else if (q.type === 'multiple') {
      var picks = Array.prototype.slice.call(rt.target.querySelectorAll('input[name="e4-variant-answer"]:checked')).map(function (input) { return Number(input.value); });
      if (picks.length < 2) { toast('多选题请至少选择 2 个选项'); return; }
      answer = picks;
    } else if (q.type === 'boolean') {
      var bool = rt.target.querySelector('input[name="e4-variant-answer"]:checked');
      if (!bool) { toast('请选择正确或错误'); return; }
      answer = bool.value === 'true';
    } else {
      var field = rt.target.querySelector('[data-e4-variant-text]');
      var text = field ? field.value.trim() : '';
      if (!text) { toast('请写下你的答案或关键步骤'); return; }
      v.answerText = text;
      answer = text;
    }
    v.submitting = true;
    v.error = '';
    renderSpecial();
    postJson('/api/learning/space/catalog/attempts', {
      questionId: v.questionId,
      questionVersion: q.version || v.version,
      scene: q.scene || 'course',
      answer: answer,
      operationId: 'e4var-' + uuid(),
      reviewParentQuestionId: v.parentId
    }).then(function (value) {
      if (!rt.mounted || !state.special.variant || state.special.variant.questionId !== v.questionId) return;
      var attempt = value.attempt || {};
      var evidence = attempt.evidence || {};
      state.special.variant.submitting = false;
      state.special.variant.result = evidence.result || { status: 'pending-review' };
      renderSpecial();
      refreshSpecialPlan();
    }).catch(function (error) {
      if (!rt.mounted || !state.special.variant || state.special.variant.questionId !== v.questionId) return;
      state.special.variant.submitting = false;
      state.special.variant.error = error.message || '提交失败';
      renderSpecial();
    });
  }
  function saveSpecialDiagnosis() {
    if (!state.special.attemptId) { toast('请先完成本题再记录错因'); return; }
    if (!state.special.selectedCause) { toast('请选择一个错因'); return; }
    state.special.diagnosisSaving = true;
    state.special.diagnosisError = '';
    renderSpecial();
    var nodeId = state.special.nodeId;
    var qid = state.special.resultQuestionId;
    var attemptId = state.special.attemptId;
    var cause = state.special.selectedCause;
    var note = state.special.causeNote || '';
    var saved = false;
    postJson('/api/learning/space/catalog/review/diagnose', { attemptId: attemptId, cause: cause, note: note }).then(function () {
      if (!rt.mounted) return null;
      state.special.diagnosisSaving = false;
      var record = specialRoundRecord(nodeId, qid);
      if (!record || record.attemptId !== attemptId) { renderSpecial(); return null; }
      saved = true;
      rememberSpecialRound(nodeId, qid, { diagnosisSaved: true, selectedCause: cause, causeNote: note });
      if (specialViewingQuestion(nodeId, qid, attemptId)) {
        state.special.diagnosisSaved = true;
        state.special.variantsLoading = true;
        state.special.variantError = '';
      }
      renderSpecial();
      return apiGet('/api/learning/space/catalog/review/variants?questionId=' + encodeURIComponent(qid) + '&exclude=' + encodeURIComponent(qid));
    }).then(function (value) {
      if (!rt.mounted || !value) return;
      var record = specialRoundRecord(nodeId, qid);
      if (!record || record.attemptId !== attemptId) return;
      var variants = value.variants || [];
      rememberSpecialRound(nodeId, qid, { variants: variants, variantError: '' });
      if (specialViewingQuestion(nodeId, qid, attemptId)) {
        state.special.variants = variants.slice();
        state.special.variantsLoading = false;
        renderSpecial();
      }
      refreshSpecialPlan();
    }).catch(function (error) {
      if (!rt.mounted) return;
      state.special.diagnosisSaving = false;
      var record = specialRoundRecord(nodeId, qid);
      if (saved) {
        var variantError = error.message || '变式题读取失败';
        if (record && record.attemptId === attemptId) rememberSpecialRound(nodeId, qid, { variantError: variantError });
        if (specialViewingQuestion(nodeId, qid, attemptId)) {
          state.special.variantsLoading = false;
          state.special.variantError = variantError;
          renderSpecial();
        }
        return;
      }
      if (record && record.attemptId === attemptId && specialViewingQuestion(nodeId, qid, attemptId)) {
        state.special.variantsLoading = false;
        state.special.diagnosisError = error.message || '保存错因失败';
        renderSpecial();
      } else {
        renderSpecial();
        toast('保存错因失败：' + (error.message || '未知错误'));
      }
    });
  }
  function refreshSpecialPlan() {
    apiGet('/api/learning/space/catalog/review/plan').then(function (value) {
      if (!rt.mounted) return;
      state.special.plan = value || null;
      state.special.planError = '';
      renderSpecial();
    }).catch(function (error) {
      if (!rt.mounted) return;
      state.special.planError = error.message || '回访计划读取失败';
      renderSpecial();
    });
  }
  function openPlanQuestion(questionId) {
    if (!questionId) return;
    var item = null;
    var planList = (state.special.plan && state.special.plan.questions) || [];
    for (var i = 0; i < planList.length; i += 1) if (planList[i].questionId === questionId && planList[i].courseId === state.special.courseId) { item = planList[i]; break; }
    var question = null;
    for (var j = 0; j < state.special.questions.length; j += 1) if (state.special.questions[j].id === questionId) { question = state.special.questions[j]; break; }
    if (!item || !question) { toast('该错题不在当前课程列表中'); return; }
    var nodeId = item.nodeId || question.nodeId || '';
    state.special.reviewItem = null;
    var selected = specialLeafNodes().find(function (node) { return node.id === nodeId; });
    if (!selected) return;
    state.special.nodeId = nodeId;
    state.special.chapterId = selected.parent_id;
    state.special.view = 'node';
    state.special.expanded = true;
    state.special.typeFilter = '';
    forgetSpecialRound(nodeId, questionId);
    setSpecialDraft(nodeId, questionId, []);
    var filtered = specialFilteredQuestions();
    var index = 0;
    for (var k = 0; k < filtered.length; k += 1) if (filtered[k].id === questionId) { index = k; break; }
    state.special.questionIndex = index;
    state.special.reviewTarget = { questionId: questionId, stage: Number(item.stage) || 0 };
    applySpecialRound(nodeId, questionId);
    resetSpecialDetail();
    replaceHash('space/exam408/special/' + encodeURIComponent(state.special.courseId) + '/' + encodeURIComponent(nodeId));
    renderSpecial();
  }
  function formatAnswerValue(value, question) {
    if (value == null || value === '') return '未作答';
    var options = (question && question.options) || [];
    function one(item) {
      if (typeof item === 'number' && options[item] != null) return String.fromCharCode(65 + item) + '. ' + options[item];
      if (typeof item === 'boolean') return item ? '正确' : '错误';
      return String(item);
    }
    if (Array.isArray(value)) return value.map(one).join('；');
    if (value && typeof value === 'object') return Object.keys(value).map(function (key) { return key + '：' + value[key]; }).join('；');
    return one(value);
  }
  function specialReviewCardHtml(item) {
    var options = item.options || [];
    var answerIndexes = Array.isArray(item.answer) ? item.answer : (typeof item.answer === 'number' ? [item.answer] : []);
    var optionHtml = options.length ? '<div class="e4-options">' + options.map(function (text, index) {
      var isCorrect = answerIndexes.indexOf(index) !== -1;
      return '<div class="e4-option' + (isCorrect ? ' is-correct' : '') + '"><span class="e4-option-key">' + String.fromCharCode(65 + index) + '</span>' +
        '<span class="e4-option-text">' + inlineText(text) + '</span>' + (isCorrect ? '<span class="e4-chip e4-chip-ok">正确选项</span>' : '') + '</div>';
    }).join('') + '</div>' : '';
    return '<article class="e4-panel e4-question">' +
      '<div class="e4-q-meta"><span class="e4-chip">错题回顾</span><span class="e4-meta">' + escapeHtml(item.courseId ? subjectNameOfCourse(item.courseId) : '408 题池') + ' · ' + escapeHtml(typeLabel(item.type)) + ' · 错 ' + number(item.wrongCount) + ' 次</span></div>' +
      '<div class="e4-question-prompt">' + proseHtml(item.prompt) + '</div>' + optionHtml +
      (item.explanation ? '<div class="e4-feedback"><strong>解析</strong>' + proseHtml(item.explanation) + '</div>' : '') +
      (item.nodeTitle ? '<p class="e4-meta">关联考点：' + escapeHtml(item.nodeTitle) + '</p>' : '') +
      '<p class="e4-footnote">408 题池题目不开放单独重做（避免与运行中考试答案旁路冲突）；可在模拟考试整卷中作答。课程题错题可点左侧考点重做。</p>' +
      '<div class="e4-question-actions"><button type="button" class="e4-btn" data-e4-special-back>返回考点</button>' +
      (item.nodeId && item.courseId ? '<a class="e4-btn" href="#space/exam408/special/' + encodeURIComponent(item.courseId) + '/' + encodeURIComponent(item.nodeId) + '">去对应考点重做</a>' : '') +
      '</div></article>';
  }
  function saveSpecialFeedback(question) {
    if (!question) return;
    var note = window.prompt('请描述本题的问题（题干、选项、答案或解析）：', '');
    if (note == null) return;
    note = String(note).trim();
    if (!note) return;
    var key = 'xingtu-special-feedback-v1';
    var rows = [];
    try { rows = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { rows = []; }
    rows.push({ questionId: question.id, version: question.current_version || question.version || 1, note: note.slice(0, 1000), at: new Date().toISOString() });
    rows = rows.slice(-100);
    try { localStorage.setItem(key, JSON.stringify(rows)); } catch (e) {}
    if (window.toast) window.toast('反馈已保存到本机，感谢指出问题');
  }
  function toggleSpecialFocus() {
    state.special.focus = !state.special.focus;
    renderSpecial();
  }
  function syncSpecialOptionMarks() {
    if (!rt.target) return;
    rt.target.querySelectorAll('.e4-option').forEach(function (label) {
      var input = label.querySelector('input[type="radio"], input[type="checkbox"]');
      if (!input) return;
      label.classList.toggle('is-checked', !!input.checked);
    });
  }
  function handleSpecialKeydown(event) {
    if (!rt.mounted || !rt.target) return;
    if (event.defaultPrevented || event.isComposing) return;
    if (document.querySelector('dialog[open], .e4-past-modal, [data-e4-dialog]')) return;
    var key = event.key || '';
    if (key === 'Escape') {
      if (state.special.focus) {
        event.preventDefault();
        toggleSpecialFocus();
      }
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (state.special.variant || state.special.reviewItem || !specialCurrentQuestion()) return;
    var active = document.activeElement;
    if (active) {
      var tag = (active.tagName || '').toLowerCase();
      var isOption = !!(active.matches && active.matches('input[name="e4-special-answer"]'));
      var onButton = tag === 'button';
      if (!isOption && (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'a' || tag === 'summary' || active.isContentEditable)) return;
    }
    var current = specialCurrentQuestion();
    if (!current) return;
    var result = state.special.resultQuestionId === current.id ? state.special.result : null;
    var lower = key.length === 1 ? key.toLowerCase() : key;
    if (!result) {
      if ((current.type === 'single' || current.type === 'multiple') && lower.length === 1 && lower >= 'a' && lower <= 'd') {
        var optionIndex = lower.charCodeAt(0) - 97;
        var input = rt.target.querySelector('input[name="e4-special-answer"][data-e4-option="' + optionIndex + '"]');
        if (input && !input.disabled) { event.preventDefault(); input.click(); }
        return;
      }
      if (current.type === 'boolean' && (lower === 't' || lower === 'f')) {
        var boolInput = rt.target.querySelector('input[name="e4-special-answer"][data-e4-option="' + (lower === 't' ? 'true' : 'false') + '"]');
        if (boolInput && !boolInput.disabled) { event.preventDefault(); boolInput.click(); }
        return;
      }
      if (lower === 'Enter') {
        if (onButton) return;
        var submitButton = rt.target.querySelector('[data-e4-special-submit]');
        if (submitButton && !submitButton.disabled) { event.preventDefault(); submitButton.click(); }
      }
      return;
    }
    if (lower === 'Enter') {
      if (onButton) return;
      var nextButton = rt.target.querySelector('[data-e4-special-next]');
      if (nextButton) { event.preventDefault(); nextButton.click(); }
    }
  }
  function bindSpecial() {
    if (!rt.target) return;
    rt.target.querySelectorAll('[data-e4-chapter]').forEach(function (button) {
      button.onclick = function () {
        var id = button.dataset.e4Chapter;
        var sp = state.special;
        if (sp.chapterId === id && sp.view === 'guide' && !sp.reviewItem) {
          sp.expanded = !sp.expanded;
          renderSpecial();
        } else {
          sp.chapterId = id;
          drillView('guide');
        }
      };
    });
    var frequency = rt.target.querySelector('.e4-freq');
    if (frequency) {
      frequency.ontoggle = function () {
        if (!frequency.open) return;
        var body = frequency.querySelector('.e4-freq-body');
        if (body.getBoundingClientRect().bottom > window.innerHeight) {
          frequency.closest('.ccv-practice__bar').scrollIntoView({ block: 'start' });
        }
      };
      frequency.onkeydown = function (event) {
        if (event.key === 'Escape' && frequency.open) {
          event.stopPropagation();
          frequency.open = false;
          frequency.querySelector('summary').focus();
        }
      };
      frequency.onfocusout = function (event) {
        if (!frequency.contains(event.relatedTarget)) frequency.open = false;
      };
    }
    var side = rt.target.querySelector('[data-e4-side]');
    if (side) side.onclick = function () { state.special.side = !state.special.side; renderSpecial(); };
    rt.target.querySelectorAll('[data-e4-view]').forEach(function (button) {
      button.onclick = function () { drillView(button.dataset.e4View); };
    });
    rt.target.querySelectorAll('[data-e4-drill-type]').forEach(function (button) {
      button.onclick = function () { drillView('type', button.dataset.e4DrillType); };
    });
    rt.target.querySelectorAll('[data-e4-text-answer]').forEach(function (field) {
      field.oninput = function () {
        var values = Array.from(rt.target.querySelectorAll('[data-e4-text-answer]'), function (input) { return input.value; });
        setSpecialDraft(state.special.nodeId, specialCurrentQuestion().id, values);
      };
    });
    rt.target.querySelectorAll('[data-e4-node]').forEach(function (button) {
      button.onclick = function () { setSpecialNode(button.dataset.e4Node); };
    });
    var favoriteButton = rt.target.querySelector('[data-e4-favorite]');
    if (favoriteButton) favoriteButton.onclick = function () { toggleSpecialFavorite(favoriteButton.getAttribute('data-e4-favorite')); };
    rt.target.querySelectorAll('[data-e4-fav-node]').forEach(function (button) {
      button.onclick = function () { setSpecialNode(button.getAttribute('data-e4-fav-node')); };
    });
    var toggleTree = rt.target.querySelector('[data-e4-toggle-tree]');
    if (toggleTree) toggleTree.onclick = function () { state.special.treeOpen = !state.special.treeOpen; renderSpecial(); };
    rt.target.querySelectorAll('[data-e4-focus-toggle]').forEach(function (button) {
      button.onclick = function () { toggleSpecialFocus(); };
    });
    rt.target.querySelectorAll('.e4-option input[type="radio"], .e4-option input[type="checkbox"]').forEach(function (input) {
      input.onchange = function () {
        syncSpecialOptionMarks();
        if (input.name !== 'e4-special-answer') return;
        var question = specialCurrentQuestion();
        if (!question) return;
        var picks = Array.prototype.slice.call(rt.target.querySelectorAll('input[name="e4-special-answer"]:checked')).map(function (item) { return item.value; });
        setSpecialDraft(state.special.nodeId, question.id, picks);
      };
    });
    var submit = rt.target.querySelector('[data-e4-special-submit]');
    if (submit) submit.onclick = submitSpecialAnswer;
    rt.target.querySelectorAll('[data-e4-cause]').forEach(function (button) {
      button.onclick = function () {
        var noteInput = rt.target.querySelector('[data-e4-cause-note]');
        if (noteInput) state.special.causeNote = noteInput.value;
        state.special.selectedCause = button.dataset.e4Cause || '';
        state.special.diagnosisError = '';
        updateCurrentSpecialRound({ selectedCause: state.special.selectedCause, causeNote: state.special.causeNote });
        renderSpecial();
      };
    });
    var causeNote = rt.target.querySelector('[data-e4-cause-note]');
    if (causeNote) causeNote.oninput = function () {
      state.special.causeNote = causeNote.value;
      updateCurrentSpecialRound({ causeNote: state.special.causeNote });
    };
    var diagnoseSave = rt.target.querySelector('[data-e4-cause-save]');
    if (diagnoseSave) diagnoseSave.onclick = saveSpecialDiagnosis;
    rt.target.querySelectorAll('[data-e4-variant-start]').forEach(function (button) {
      button.onclick = function () { startSpecialVariant(button.dataset.e4VariantStart || ''); };
    });
    var variantSubmit = rt.target.querySelector('[data-e4-variant-submit]');
    if (variantSubmit) variantSubmit.onclick = submitSpecialVariant;
    var variantBack = rt.target.querySelector('[data-e4-variant-back]');
    if (variantBack) variantBack.onclick = function () { state.special.variant = null; renderSpecial(); };
    rt.target.querySelectorAll('[data-e4-plan-open]').forEach(function (button) {
      button.onclick = function () { openPlanQuestion(button.dataset.e4PlanOpen || ''); };
    });
    rt.target.querySelectorAll('[data-e4-special-jump]').forEach(function (button) {
      button.onclick = function () { showSpecialQuestionAt(Number(button.dataset.e4SpecialJump) || 0); };
    });
    var feedbackButton = rt.target.querySelector('[data-e4-special-feedback]');
    if (feedbackButton) feedbackButton.onclick = function () { saveSpecialFeedback(specialCurrentQuestion()); };
    var next = rt.target.querySelector('[data-e4-special-next]');
    if (next) next.onclick = function () {
      var list = specialFilteredQuestions();
      if (!list.length) return;
      var nextIndex = (Math.min(state.special.questionIndex, list.length - 1) + 1) % list.length;
      showSpecialQuestionAt(nextIndex);
    };
    var retry = rt.target.querySelector('[data-e4-special-retry]');
    if (retry) retry.onclick = function () {
      var question = specialCurrentQuestion();
      if (question) {
        forgetSpecialRound(state.special.nodeId, question.id);
        setSpecialDraft(state.special.nodeId, question.id, []);
      }
      applySpecialRound(state.special.nodeId, question ? question.id : '');
      state.special.diagnosisSaving = false;
      renderSpecial();
    };
    syncSpecialOptionMarks();
    ensureSpecialDetail();
    var back = rt.target.querySelector('[data-e4-special-back]');
    if (back) back.onclick = function () { state.special.reviewItem = null; renderSpecial(); };
    rt.target.querySelectorAll('[data-e4-review]').forEach(function (button) {
      button.onclick = function () {
        var id = button.dataset.e4Review;
        var list = (state.special.review && state.special.review.questions) || [];
        for (var i = 0; i < list.length; i += 1) {
          if (list[i].questionId === id) {
            if (list[i].nodeId && list[i].courseId) { setSpecialNode(list[i].nodeId); return; }
            state.special.reviewItem = list[i];
            state.special.result = null;
            renderSpecial();
            var panel = rt.target && rt.target.querySelector('.e4-special-main');
            if (panel && panel.scrollIntoView) panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
            return;
          }
        }
      };
    });
  }
  function submitSpecialAnswer() {
    var question = specialCurrentQuestion();
    if (!question) return;
    var detail = state.special.detail && state.special.detail.id === question.id ? state.special.detail : null;
    if (!detail) { toast('题目仍在读取，请稍候'); return; }
    var answer;
    if (question.type === 'single') {
      var checked = rt.target.querySelector('input[name="e4-special-answer"]:checked');
      if (!checked) { toast('请先选择一个选项'); return; }
      answer = Number(checked.value);
    } else if (question.type === 'multiple') {
      var picks = Array.prototype.slice.call(rt.target.querySelectorAll('input[name="e4-special-answer"]:checked')).map(function (input) { return Number(input.value); });
      if (picks.length < 2) { toast('多选题请至少选择 2 个选项'); return; }
      answer = picks;
    } else if (question.type === 'boolean') {
      var bool = rt.target.querySelector('input[name="e4-special-answer"]:checked');
      if (!bool) { toast('请选择正确或错误'); return; }
      answer = bool.value === 'true';
    } else if (['fill', 'short', 'comprehensive'].includes(question.type)) {
      var values = Array.from(rt.target.querySelectorAll('[data-e4-text-answer]'), function (input) { return input.value.trim(); });
      if (!values.length || values.some(function (value) { return !value; })) { toast('请填写完整答案'); return; }
      answer = question.type === 'fill' ? values : values[0];
    } else {
      toast('该题型暂不支持在专项中作答');
      return;
    }
    var button = rt.target.querySelector('[data-e4-special-submit]');
    if (button) { button.disabled = true; button.textContent = '提交中…'; }
    var reviewStage;
    if (state.special.reviewTarget && state.special.reviewTarget.questionId === question.id) reviewStage = Math.min(2, (Number(state.special.reviewTarget.stage) || 0) + 1);
    var nodeId = state.special.nodeId;
    var questionId = question.id;
    postJson('/api/learning/space/catalog/attempts', {
      questionId: detail.id,
      questionVersion: detail.version,
      scene: detail.scene || 'course',
      answer: answer,
      reviewStage: reviewStage,
      operationId: 'e4sp-' + uuid()
    }).then(function (value) {
      if (!rt.mounted) return;
      var attempt = value.attempt || {};
      var evidence = attempt.evidence || {};
      if (evidence.result && evidence.result.userAnswer == null) evidence.result.userAnswer = answer;
      state.special.answered.add(questionId);
      rememberSpecialRound(nodeId, questionId, {
        result: evidence.result || { status: 'pending-review' },
        attemptId: attempt.id || '',
        selectedCause: '', causeNote: '', diagnosisSaved: false,
        variants: [], variantError: ''
      });
      setSpecialDraft(nodeId, questionId, []);
      if (state.special.reviewTarget && state.special.reviewTarget.questionId === questionId) state.special.reviewTarget = null;
      if (specialOnQuestion(nodeId, questionId)) {
        applySpecialRound(nodeId, questionId);
        renderSpecial();
      }
      refreshSpecialPlan();
    }).catch(function (error) {
      if (!rt.mounted) return;
      if (specialOnQuestion(nodeId, questionId)) {
        var currentButton = rt.target.querySelector('[data-e4-special-submit]');
        if (currentButton) { currentButton.disabled = false; currentButton.textContent = '提交答案'; }
      }
      toast('提交失败：' + (error.message || '未知错误'));
    });
  }


    return { clearDrillEffects: clearDrillEffects, handleSpecialKeydown: handleSpecialKeydown, openSpecialRoute: openSpecialRoute };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
