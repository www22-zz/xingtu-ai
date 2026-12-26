/* 星途 · 课程中心 · 随堂练习与答题卡子模块 */
(function (root) {
  'use strict';
  root.__XingtuCourseCenterPractice = function (C) {
    var S = C.S, TYPE_LABELS = C.TYPE_LABELS, DIFFICULTY_LABELS = C.DIFFICULTY_LABELS, PRACTICE_PAGE_SIZE = C.PRACTICE_PAGE_SIZE, esc = C.esc, rich = C.rich, richInline = C.richInline, clip = C.clip, uid = C.uid, percent = C.percent, api = C.api, post = C.post, toast = C.toast, statusChip = C.statusChip, emptyState = C.emptyState, loadingState = C.loadingState, errorState = C.errorState, skeletonState = C.skeletonState, unifiedError = C.unifiedError, replaceUrl = C.replaceUrl, courseUrl = C.courseUrl, bookUrl = C.bookUrl, practicePath = C.practicePath, applyPracticeScope = C.applyPracticeScope, rememberVisit = C.rememberVisit, nodeById = C.nodeById, chapterList = C.chapterList, childNodes = C.childNodes, nodeStats = C.nodeStats, nodeStatus = C.nodeStatus, chapterTitleOf = C.chapterTitleOf, nodeTitleOf = C.nodeTitleOf, attemptMap = C.attemptMap, attemptOf = C.attemptOf, filteredQuestions = C.filteredQuestions, currentQuestion = C.currentQuestion, questionsOfChapter = C.questionsOfChapter, questionChapterId = C.questionChapterId, chapterQuestionStats = C.chapterQuestionStats, practiceChapterIsOpen = C.practiceChapterIsOpen, practiceDefaultChapter = C.practiceDefaultChapter, practiceNavigationQuestions = C.practiceNavigationQuestions, practiceQuestionRow = C.practiceQuestionRow, practiceResumeTarget = C.practiceResumeTarget, practiceSheetContext = C.practiceSheetContext, practiceSheetCounts = C.practiceSheetCounts, draftKey = C.draftKey, readDraft = C.readDraft, writeDraft = C.writeDraft, clearDraft = C.clearDraft, submitErrorMessage = C.submitErrorMessage, reloadProgress = C.reloadProgress, loadQuestionDetail = C.loadQuestionDetail;

  /* ------------------------------------------------------------- practice */
  function questionTypeLabel(question) { return TYPE_LABELS[question.type] || question.type || '题目'; }
  function difficultyLabel(question) {
    var raw = String(question.difficulty || '').trim();
    return DIFFICULTY_LABELS[raw.toLowerCase()] || raw || '难度未标注';
  }
  function typeBadge(question) {
    return '<span class="ccv-badge" data-ccv-type="' + esc(question.type) + '">' + esc(questionTypeLabel(question)) + '</span>';
  }
  function practiceTreeMarkup() {
    var counts = {}, answeredByNode = {}, attemptedMap = attemptMap(), done = 0;
    var questions = S.questions || [];
    questions.forEach(function (question) {
      var id = question.nodeId;
      counts[id] = (counts[id] || 0) + 1;
      if (attemptedMap[question.id]) {
        answeredByNode[id] = (answeredByNode[id] || 0) + 1;
        done++;
      }
    });
    var current = S.currentQuestionId && practiceQuestionRow(S.currentQuestionId);
    var activeNode = S.nodeFilter || (current && current.nodeId);
    var openChapter = S.chapterFilter || (current && questionChapterId(current));
    var chapterRows = chapterList().map(function (chapter, index) {
      var children = childNodes(chapter.id);
      var total = children.reduce(function (sum, node) { return sum + (counts[node.id] || 0); }, counts[chapter.id] || 0);
      var selected = openChapter === chapter.id;
      var panelId = 'ccv-points-' + chapter.id;
      var rows = children.map(function (node) {
        var qCount = counts[node.id] || 0;
        var answered = answeredByNode[node.id] || 0;
        var status = !answered ? 'idle' : answered === qCount ? 'done' : 'partial';
        var active = activeNode === node.id;
        return '<button type="button" class="ccv-tree-node' + (active ? ' is-active' : '') + '" data-ccv-filter-node="' + esc(node.id) + '" aria-current="' + active + '"' + (qCount ? '' : ' disabled aria-disabled="true"') + '>' +
          '<span class="ccv-tree-node__dot ccv-tree-node__dot--' + status + '" aria-hidden="true"></span>' +
          '<span class="ccv-tree-node__name">' + esc(node.title) + '</span>' +
          '<small>' + (qCount ? answered + '/' + qCount : '无配题') + '</small></button>';
      }).join('');
      return '<div class="ccv-tree-chapter' + (selected ? ' is-open' : '') + '">' +
        '<button type="button" class="ccv-tree-item' + (selected && !S.nodeFilter ? ' is-active' : '') + '" data-ccv-filter-chapter="' + esc(chapter.id) + '"' +
        (total > 0 ? ' aria-expanded="' + selected + '" aria-controls="' + esc(panelId) + '"' : '') + '>' +
        '<span class="ccv-tree-number">' + String(index + 1).padStart(2, '0') + '</span>' +
        '<span class="ccv-tree-item__label">' + esc(chapter.title) + '</span><small>' + total + ' 题</small>' +
        (total > 0 ? '<span class="material-symbols-outlined ccv-tree-item__chevron" aria-hidden="true">expand_more</span>' : '') + '</button>' +
        (total > 0 ? '<div class="ccv-tree-reveal" id="' + esc(panelId) + '"' + (selected ? '' : ' inert') +
          '><div class="ccv-tree-clip"><div class="ccv-tree-children">' + rows + '</div></div></div>' : '') + '</div>';
    }).join('');
    var total = questions.length;
    return '<div class="ccv-tree-overview"><div class="ccv-tree-summary"><div class="ccv-tree-all">' +
      '<span>全部章节</span><small>' + (S.questions ? '<span data-ccv-done>' + done + '</span> / ' + total + ' 题' : '加载中') + '</small></div>' +
      '<button type="button" class="ccv-iconbtn" data-ccv-tree-toggle aria-label="收起章节树" aria-expanded="' + S.treeOpen + '">«</button></div>' +
      '<progress aria-label="课程作答进度" max="' + (total || 1) + '" value="' + done + '"></progress></div>' +
      '<div class="ccv-practice__tree-body">' + chapterRows + '</div>';
  }
  function updatePracticeTree() {
    var tree = S.host.querySelector('[data-ccv-tree]');
    tree.querySelectorAll('[data-ccv-filter-chapter]').forEach(function (button) {
      var chapterId = button.dataset.ccvFilterChapter;
      var selected = chapterId === S.chapterFilter;
      button.classList.toggle('is-active', selected && !S.nodeFilter);
      var chapter = button.closest('.ccv-tree-chapter');
      if (!chapter) return;
      chapter.classList.toggle('is-open', selected);
      var panel = chapter.querySelector('.ccv-tree-reveal');
      if (!panel) return;
      button.setAttribute('aria-expanded', String(selected));
      panel.inert = !selected;
    });
    tree.querySelectorAll('[data-ccv-filter-node]').forEach(function (button) {
      var active = button.dataset.ccvFilterNode === S.nodeFilter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-current', String(active));
    });
  }
  function practiceRangeLabel() {
    if (S.nodeFilter) return chapterTitleOf(S.nodeFilter) + ' → ' + nodeTitleOf(S.nodeFilter);
    if (S.typeFilter) return nodeTitleOf(S.chapterFilter) + ' → ' + questionTypeLabel({ type: S.typeFilter });
    if (S.chapterFilter) return nodeTitleOf(S.chapterFilter);
    return '全部章节';
  }
  function practiceTabMarkup() {
    var classes = 'ccv-practice' + (S.treeOpen ? ' is-tree-open' : '') + (S.auxOpen ? ' is-aux-open' : '');
    var tree = '<aside class="ccv-practice__tree" data-ccv-tree aria-label="章节与考点">' +
      practiceTreeMarkup() + '</aside>';
    var main = '<section class="ccv-practice__main" data-ccv-practice-main>' + practiceMainMarkup() + '</section>';
    var aux = '<aside class="ccv-practice__aux" data-ccv-aux aria-label="辅助信息">' + practiceAuxMarkup() + '</aside>';
    return '<div class="' + classes + '" data-ccv-practice>' +
      (S.questionsError ? errorState('题库读取失败', S.questionsError, 'data-ccv-retry-questions') : '') +
      tree + main + aux + '</div>';
  }
  function practiceToolbarMarkup() {
    var list = filteredQuestions();
    var index = S.currentQuestionId ? list.findIndex(function (question) { return question.id === S.currentQuestionId; }) : -1;
    var resume = S.currentQuestionId || S.chapterFilter ? null : practiceResumeTarget(list);
    var scope = practiceSheetContext();
    var compactStats = practiceSheetCounts(scope);
    return '<div class="ccv-practice__bar"><div class="ccv-practice__crumb"><span class="ccv-eyebrow">当前练习</span><strong>' + esc(practiceRangeLabel()) + '</strong>' +
      '<small>' + (S.questions ? list.length + ' 题' : '读取中…') + (index >= 0 ? ' · 第 ' + (index + 1) + ' / ' + list.length + ' 题' : '') + '</small></div>' +
      '<div class="ccv-practice__progress" data-ccv-practice-progress="' + esc([scope.chapterId, S.nodeFilter, S.typeFilter].join('/')) + '" role="progressbar" aria-label="当前范围作答进度" aria-valuemin="0" aria-valuemax="' + compactStats.total + '" aria-valuenow="' + compactStats.attempted + '"><span class="ccv-practice__progress-label">已作答 <span data-ccv-done>' + compactStats.attempted + '</span> / ' + compactStats.total + '</span><span class="ccv-practice__progress-track" aria-hidden="true"><i style="transform:scaleX(' + (compactStats.attempted / (compactStats.total || 1)) + ')"></i></span><small>' + compactStats.percent + '%</small></div>' +
      '<div class="ccv-practice__bar-actions">' +
      (resume ? '<button type="button" class="ccv-btn ccv-btn--primary ccv-practice__resume" data-ccv-resume-practice>继续上次：第 ' + (resume.index + 1) + ' / ' + resume.total + ' 题</button>' : '') +
      '<button type="button" class="ccv-btn ccv-btn--ghost" data-ccv-tree-toggle aria-expanded="' + S.treeOpen + '">' + (S.treeOpen ? '收起章节' : '章节树') + '</button>' +
      '<button type="button" class="ccv-btn ccv-btn--ghost" data-ccv-aux-toggle aria-expanded="' + S.auxOpen + '">' + (S.auxOpen ? '收起辅助' : '辅助栏') + '</button>' +
      '</div></div>';
  }
  function practiceMainMarkup() {
    if (S.questionsLoading && !S.questions) return practiceToolbarMarkup() + '<div class="ccv-panel">' + loadingState('正在读取课程题目…') + '</div>';
    if (S.questionsError && !S.questions) return practiceToolbarMarkup();
    var question = currentQuestion();
    if (S.currentQuestionId && !question) {
      return practiceToolbarMarkup() + '<div class="ccv-panel">' + (S.questionError ? errorState('题目读取失败', S.questionError, 'data-ccv-retry-question') : loadingState('正在读取题目…')) + '</div>';
    }
    if (question) return practiceToolbarMarkup() + questionCardMarkup(question);
    return practiceToolbarMarkup() + (S.chapterFilter ? chapterChoicesMarkup() : practiceListMarkup());
  }
  function chapterChoicesMarkup() {
    var list = questionsOfChapter(S.chapterFilter), attempts = attemptMap();
    var types = new Map(['single', 'multiple', 'fill', 'short'].map(function (type) { return [type, 0]; }));
    var sections = new Map();
    list.forEach(function (item) {
      types.set(item.type, (types.get(item.type) || 0) + 1);
      if (!sections.has(item.nodeId)) sections.set(item.nodeId, { total: 0, done: 0 });
      var section = sections.get(item.nodeId);
      section.total++;
      if (attempts[item.id]) section.done++;
    });
    if (!list.length) return '<div class="ccv-panel">本章暂无可练习的题目。</div>';
    var arrow = '<span aria-hidden="true" class="ccv-choice-arrow">→</span>';
    var nodes = childNodes(S.chapterFilter).filter(function (node) { return sections.has(node.id); });
    var back = '<button type="button" class="ccv-btn ccv-btn--primary ccv-choice-back" data-ccv-choice-view="">← 重新选择</button>';
    if (!S.choiceView) {
      function entry(view, icon, title, hint) {
        return '<button type="button" class="ccv-route-card" data-ccv-choice-view="' + view + '">' +
          '<span class="material-symbols-outlined" aria-hidden="true">' + icon + '</span>' +
          '<strong>' + title + '</strong><span>' + hint + '</span>' + arrow + '</button>';
      }
      return '<section class="ccv-panel ccv-choices"><h2>从哪里开始练习？</h2><div class="ccv-route-grid">' +
        entry('types', 'category', '从题目出发', '按题型练习 · 共 ' + list.length + ' 题') +
        entry('sections', 'account_tree', '从知识小节出发', '按小节练习 · 共 ' + nodes.length + ' 节') +
        '</div></section>';
    }
    if (S.choiceView === 'types') {
      var typeCards = Array.from(types, function (entry) {
        return '<button type="button" class="ccv-choice" data-ccv-start-type="' + esc(entry[0]) + '"' +
          (entry[1] ? '' : ' disabled title="本章暂无此题型"') + '>' + typeBadge({ type: entry[0] }) +
          '<span>' + entry[1] + ' 题</span>' + (entry[1] ? arrow : '') + '</button>';
      }).join('');
      return '<section class="ccv-panel ccv-choices"><div class="ccv-choice-head"><h2>从题目出发</h2>' +
        back + '</div><div class="ccv-choice-types">' + typeCards + '</div></section>';
    }
    var rows = nodes.map(function (node, index) {
      var stats = sections.get(node.id);
      return '<button type="button" class="ccv-choice" data-ccv-start-node="' + esc(node.id) + '">' +
        '<span class="ccv-tree-number">' + String(index + 1).padStart(2, '0') + '</span><strong>' + esc(node.title) +
        '</strong><small>已答 ' + stats.done + ' / ' + stats.total + '</small>' + arrow + '</button>';
    }).join('');
    return '<section class="ccv-panel ccv-choices"><div class="ccv-choice-head"><h2>从知识小节出发</h2>' + back +
      '</div>' + (rows || '本章暂无配题小节。') + '</section>';
  }
  function practiceListMarkup() {
    var list = filteredQuestions();
    if (!list.length) {
      return '<div class="ccv-panel">' + emptyState('该范围内暂无已发布题目', '换一个章节或知识点；题目必须通过发布门禁后才会出现。') + '</div>';
    }
    var chapters = chapterList();
    var chapterPosition = {};
    chapters.forEach(function (chapter, order) { chapterPosition[chapter.id] = order; });
    var grouped = {};
    list.forEach(function (question, index) {
      var chapterId = questionChapterId(question);
      if (!grouped[chapterId]) grouped[chapterId] = [];
      grouped[chapterId].push({ question: question, index: index });
    });
    var defaultChapter = practiceDefaultChapter();
    var groups = chapters.filter(function (chapter) { return grouped[chapter.id] && grouped[chapter.id].length; }).map(function (chapter) {
      var entries = grouped[chapter.id];
      var stats = { total: entries.length, attempted: 0, mastered: 0 };
      entries.forEach(function (entry) {
        var entryAttempt = attemptOf(entry.question.id);
        if (!entryAttempt) return;
        stats.attempted += 1;
        if (entryAttempt.status === 'correct') stats.mastered += 1;
      });
      var open = practiceChapterIsOpen(chapter.id);
      var pageCount = Math.max(1, Math.ceil(entries.length / PRACTICE_PAGE_SIZE));
      var page = Math.min(Math.max(1, parseInt(S.practiceChapterPages[chapter.id], 10) || 1), pageCount);
      S.practiceChapterPages[chapter.id] = page;
      var pageEntries = entries.slice((page - 1) * PRACTICE_PAGE_SIZE, page * PRACTICE_PAGE_SIZE);
      var rows = pageEntries.map(function (entry) {
        var question = entry.question, attempt = attemptOf(question.id);
        var state = attempt ? (attempt.status === 'correct' ? '已答对' : attempt.status === 'pending' ? '待评阅' : '待巩固') : '未作答';
        return '<button type="button" class="ccv-question-row" data-ccv-open-question="' + esc(question.id) + '">' +
          '<span class="ccv-question-row__num">' + String(entry.index + 1).padStart(2, '0') + '</span>' +
          '<span class="ccv-question-row__body"><span class="ccv-question-row__prompt">' + esc(clip(question.prompt, 88)) + '</span>' +
          '<span class="ccv-question-row__meta">' + typeBadge(question) +
          '<span class="ccv-badge ccv-badge--ghost">' + esc(nodeTitleOf(question.nodeId)) + '</span>' +
          '<span class="ccv-question-row__state' + (attempt ? (attempt.status === 'correct' ? ' is-good' : attempt.status === 'pending' ? ' is-pending' : ' is-bad') : '') + '">' + state + '</span></span></span>' +
          '<span class="material-symbols-outlined" aria-hidden="true">chevron_right</span></button>';
      }).join('');
      var pager = pageCount > 1 ? '<div class="ccv-list-pager"><button type="button" class="ccv-btn ccv-btn--ghost" data-ccv-chapter-prev="' + esc(chapter.id) + '"' + (page <= 1 ? ' disabled' : '') + '>上一页</button>' +
        '<span>第 ' + page + ' / ' + pageCount + ' 页 · 每页 ' + PRACTICE_PAGE_SIZE + ' 题</span>' +
        '<button type="button" class="ccv-btn ccv-btn--ghost" data-ccv-chapter-next="' + esc(chapter.id) + '"' + (page >= pageCount ? ' disabled' : '') + '>下一页</button></div>' : '';
      return '<section class="ccv-practice-chapter' + (open ? ' is-open' : '') + '" data-ccv-practice-chapter="' + esc(chapter.id) + '">' +
        '<button type="button" class="ccv-list-chapter" data-ccv-list-chapter="' + esc(chapter.id) + '" aria-expanded="' + open + '">' +
        '<span class="ccv-list-chapter__index">第 ' + ((chapterPosition[chapter.id] || 0) + 1) + ' 章</span>' +
        '<span class="ccv-list-chapter__title">' + esc(chapter.title) + '</span>' +
        (chapter.id === defaultChapter && stats.mastered < stats.total ? '<span class="ccv-list-chapter__flag">正在学</span>' : '') +
        '<span class="ccv-list-chapter__meta">已作答 <b>' + stats.attempted + '</b> · 已掌握 <b>' + stats.mastered + '</b> · 共 <b>' + stats.total + '</b> 题</span>' +
        '<span class="material-symbols-outlined ccv-list-chapter__chevron" aria-hidden="true">expand_more</span></button>' +
        (open ? '<div class="ccv-practice-chapter__body"><div class="ccv-question-list">' + rows + '</div>' + pager + '</div>' : '') +
      '</section>';
    }).join('');
    return '<div class="ccv-panel ccv-practice-list"><div class="ccv-panel__head"><h2>题目列表</h2><span class="ccv-muted">共 ' + list.length + ' 道已发布题目 · 提交后显示答案与解析</span></div>' + groups + '</div>';
  }
  function optionsMarkup(question, attempt) {
    var result = attempt && attempt.evidence && attempt.evidence.result ? attempt.evidence.result : null;
    var revealed = !!result && result.status !== 'pending-review';
    var correct = revealed ? result.correctAnswer : null;
    var draft = attempt ? null : readDraft(question);
    var selected = attempt ? attempt.answer : draft ? draft.answer : null;
    var letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    if (question.type === 'single' || question.type === 'multiple' || question.type === 'boolean') {
      var options = question.type === 'boolean' ? ['正确', '错误'] : (question.options || []);
      var inputType = question.type === 'multiple' ? 'checkbox' : 'radio';
      return '<div class="ccv-options">' + options.map(function (option, index) {
        var value = question.type === 'boolean' ? (index === 0) : index;
        var isChosen = question.type === 'multiple' ? Array.isArray(selected) && selected.indexOf(index) >= 0 : selected === value;
        var isCorrect = false, isWrong = false;
        if (revealed && correct != null) {
          if (question.type === 'multiple') {
            var correctList = Array.isArray(correct) ? correct : [correct];
            isCorrect = correctList.indexOf(index) >= 0;
            isWrong = isChosen && !isCorrect;
          } else {
            var correctValue = question.type === 'boolean' ? (correct === true ? 0 : 1) : correct;
            isCorrect = correctValue === index;
            isWrong = isChosen && !isCorrect;
          }
        }
        return '<label class="ccv-option' + (isCorrect ? ' is-correct' : '') + (isWrong ? ' is-wrong' : '') + (isChosen ? ' is-chosen' : '') + '">' +
          '<input type="' + inputType + '" name="ccv-answer" value="' + esc(String(value === true ? 'true' : value === false ? 'false' : value)) + '"' + (isChosen ? ' checked' : '') + '>' +
          '<span class="ccv-option__key" aria-hidden="true">' + letters[index] + '</span>' +
          '<span class="ccv-option__text">' + richInline(option) + '</span>' +
          (isCorrect ? '<span class="ccv-option__mark is-correct" aria-label="正确选项">✓</span>' : isWrong ? '<span class="ccv-option__mark is-wrong" aria-label="你的错误选项">✕</span>' : '') +
          '</label>';
      }).join('') + '</div>';
    }
    if (question.type === 'fill') {
      var blanks = (String(question.prompt || '').match(/____/g) || []).length || 1;
      var answer = Array.isArray(selected) ? selected : [];
      var expected = result && Array.isArray(result.correctAnswer) ? result.correctAnswer : null;
      var html = '<div class="ccv-fills">';
      for (var index = 0; index < blanks; index += 1) {
        var value = answer[index] || '';
        var ok = null;
        if (expected && expected[index]) {
          var choices = Array.isArray(expected[index]) ? expected[index] : [expected[index]];
          ok = choices.some(function (choice) { return String(choice).trim() === String(value).trim(); });
        }
        html += '<label class="ccv-fill"><span>第 ' + (index + 1) + ' 空</span><input type="text" data-ccv-fill="' + index + '" value="' + esc(value) + '"' + (ok === null ? '' : ok ? ' class="is-correct"' : ' class="is-wrong"') + ' aria-label="第 ' + (index + 1) + ' 空答案"></label>';
      }
      return html + '</div>';
    }
    var textValue = typeof selected === 'string' ? selected : '';
    return '<label class="ccv-textarea-label"><span>' + (question.type === 'code' ? '代码作答' : '文字作答') + '</span>' +
      '<textarea data-ccv-text rows="' + (question.type === 'code' ? 10 : 7) + '" spellcheck="false" aria-label="作答内容" placeholder="' + (question.type === 'code' ? '写出你的实现或伪代码…' : '写出你的分析或解答…') + '">' + esc(textValue) + '</textarea></label>' +
      (question.type === 'code' ? '<p class="ccv-field-note">编程题仅保存作答文本，本版本不提供可信自动判题，不伪造得分。</p>' : '');
  }
  function feedbackMarkup(question, attempt) {
    var evidence = (attempt && attempt.evidence) || {};
    var result = evidence.result || {};
    if (!result || !result.status) {
      return '<div class="ccv-attempt-saved" role="status" data-ccv-feedback>已保存作答（' + esc(attempt.grading_status || 'pending') + '）。</div>';
    }
    var pending = result.status === 'pending-review' || attempt.grading_status === 'pending';
    if (pending) {
      return '<div class="ccv-feedback is-pending" role="status" data-ccv-feedback><div class="ccv-feedback__head"><strong><span aria-hidden="true">◔</span> 作答已保存，待评阅</strong><span>文字题不自动判分</span></div>' +
        (result.feedback ? '<p>' + esc(result.feedback) + '</p>' : '') +
        (result.explanation ? '<div class="ccv-feedback__explain"><h4>解析</h4>' + rich(result.explanation) + '</div>' : '') + '</div>';
    }
    var ok = result.correct === true;
    var yourAnswer = attempt.answer;
    var answerText = '';
    if (question.type === 'single' || question.type === 'boolean') {
      var idx = question.type === 'boolean' ? (yourAnswer === true ? 0 : 1) : yourAnswer;
      answerText = answerLetter(question, idx);
    } else if (question.type === 'multiple') {
      answerText = (Array.isArray(yourAnswer) ? yourAnswer : []).map(function (index) { return answerLetter(question, index); }).join('、') || '未作答';
    } else {
      answerText = Array.isArray(yourAnswer) ? yourAnswer.join(' / ') : String(yourAnswer == null ? '' : yourAnswer);
    }
    var correctText = '';
    if (result.correctAnswer != null) {
      if (question.type === 'single') correctText = answerLetter(question, result.correctAnswer);
      else if (question.type === 'boolean') correctText = result.correctAnswer ? '正确' : '错误';
      else if (question.type === 'multiple') correctText = (Array.isArray(result.correctAnswer) ? result.correctAnswer : []).map(function (index) { return answerLetter(question, index); }).join('、');
      else if (question.type === 'fill') correctText = Array.isArray(result.correctAnswer) ? result.correctAnswer.map(function (choices) { return Array.isArray(choices) ? choices[0] : choices; }).join(' / ') : String(result.correctAnswer);
    }
    return '<div class="ccv-feedback ' + (ok ? 'is-good' : 'is-bad') + '" role="status" data-ccv-feedback>' +
      '<div class="ccv-feedback__head"><strong><span aria-hidden="true">' + (ok ? '✓' : '✕') + '</span> ' + (ok ? '回答正确' : '回答错误') + '</strong><span>已记入真实作答记录</span></div>' +
      '<dl class="ccv-feedback__answer"><div><dt>你的答案</dt><dd>' + esc(answerText) + '</dd></div>' +
      (correctText ? '<div><dt>正确答案</dt><dd>' + esc(correctText) + '</dd></div>' : '') + '</dl>' +
      (result.explanation ? '<div class="ccv-feedback__explain"><h4>解析</h4>' + rich(result.explanation) + '</div>' : '<p class="ccv-muted">该题暂无解析文本。</p>') +
      (result.feedback ? '<p>' + esc(result.feedback) + '</p>' : '') + '</div>';
  }
  function answerLetter(question, index) {
    var letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    if (question.type === 'boolean') return index === 0 ? '正确' : '错误';
    var options = question.options || [];
    return (letters[index] || String(index)) + '. ' + clip(options[index] == null ? '' : options[index], 60);
  }
  function questionCardMarkup(question) {
    var list = practiceNavigationQuestions();
    var index = list.findIndex(function (item) { return item.id === question.id; });
    var attempt = S.attempt && S.attempt.question_id === question.id ? S.attempt : null;
    var submitted = !!attempt;
    var level = esc(difficultyLabel(question));
    var parts = Array.isArray(question.parts) ? question.parts : [];
    var answerArea = optionsMarkup(question, attempt);
    if (parts.length) {
      answerArea += '<div class="ccv-parts">' + parts.map(function (part) { return '<span class="ccv-chip">' + esc(part.label || part.id || '小问') + (part.points ? ' · ' + esc(part.points) + ' 分' : '') + '</span>'; }).join('') + '</div>';
    }
    return '<article class="ccv-qcard" data-ccv-qcard tabindex="-1" aria-label="第 ' + (index + 1) + ' 题">' +
      '<div class="ccv-qcard__head"><span class="ccv-qcard__num">第 ' + (index + 1) + ' / ' + list.length + ' 题</span>' +
      typeBadge(question) +
      '<span class="ccv-badge ccv-badge--ghost" data-ccv-level="' + level + '">' + level + '</span>' +
      '<span class="ccv-badge ccv-badge--ghost">' + esc(nodeTitleOf(question.nodeId)) + '</span>' +
      (submitted ? '<span class="ccv-qcard__submitted">已提交</span>' : '') + '</div>' +
      '<div class="ccv-qcard__prompt">' + richInline(question.prompt) + '</div>' +
      '<fieldset class="ccv-answer-fields" aria-label="作答区域"' + (S.submitting || submitted ? ' disabled' : '') + '>' + answerArea + '</fieldset>' +
      (S.submitError ? '<p class="ccv-submit-error" role="alert">' + esc(S.submitError) + ' 作答内容已保留。</p>' : '') +
      (submitted ? feedbackMarkup(question, attempt) : '<p class="ccv-qcard__hint">答案与解析会在提交后显示；提交由服务端确定性判定客观题并记录真实作答。</p>') +
      '<footer class="ccv-qcard__foot">' +
      '<div class="ccv-qcard__nav">' +
      '<button type="button" class="ccv-btn" data-ccv-prev-question' + (S.submitting || index <= 0 ? ' disabled' : '') + '>← 上一题</button>' +
      '<button type="button" class="ccv-btn' + (submitted ? ' ccv-btn--primary' : '') + '" data-ccv-next-question' +
        (S.submitting || index < 0 || index >= list.length - 1 ? ' disabled' : '') + '>下一题 →</button></div>' +
      '<div class="ccv-qcard__foot-main">' +
      (submitted ? '<button type="button" class="ccv-btn" data-ccv-retry-answer>重新作答</button>' :
        '<button type="button" class="ccv-btn ccv-btn--primary" data-ccv-submit' + (S.submitting ? ' disabled' : '') + '>' + (S.submitting ? '提交中…' : S.submitError ? '重试提交' : '提交答案') + '</button>') +
      '<button type="button" class="ccv-btn ccv-btn--ghost" data-ccv-back-list>返回章节</button></div></footer></article>';
  }
  function practiceAuxMarkup() {
    var sheet = practiceSheetContext();
    var counts = practiceSheetCounts(sheet);
    var question = currentQuestion();
    var cells = sheet.questions.map(function (item, index) {
      var attempt = attemptOf(item.id);
      var stateClass = attempt ? (attempt.status === 'correct' ? ' is-correct' : attempt.status === 'pending' ? ' is-pending' : ' is-wrong') : '';
      var label = '第 ' + (index + 1) + ' 题' + (attempt ? (attempt.status === 'correct' ? '，已答对' : attempt.status === 'pending' ? '，待评阅' : '，待巩固') : '，未作答');
      return '<button type="button" class="ccv-sheet__cell' + stateClass + (question && question.id === item.id ? ' is-current' : '') + '" data-ccv-open-question="' + esc(item.id) + '" aria-label="' + label + '"' + (question && question.id === item.id ? ' aria-current="true"' : '') + '>' + (index + 1) + '</button>';
    }).join('');
    var progress = S.typeFilter ? { total: counts.total, mastered: counts.correct } : sheet.isNode && sheet.node ? nodeStats(sheet.node.id) : chapterQuestionStats(sheet.chapterId);
    var progressTotal = progress.total != null ? progress.total : progress.questionCount;
    var progressMastered = progress.mastered || 0;
    var progressPercent = progressTotal ? Math.round(progressMastered / progressTotal * 100) : 0;
    var infoNodeId = question ? question.nodeId : (sheet.node ? sheet.node.id : (sheet.questions[0] ? sheet.questions[0].nodeId : ''));
    var infoNode = infoNodeId ? nodeById()[infoNodeId] : null;
    var range = practiceRangeLabel();
    return '<div class="ccv-aux-head"><span class="ccv-eyebrow">答题卡</span><button type="button" class="ccv-btn ccv-btn--ghost ccv-aux-close" data-ccv-aux-close aria-label="收起答题卡">收起</button></div>' +
      '<section class="ccv-sheet" aria-label="答题卡">' +
        '<div class="ccv-sheet__title"><div><strong>答题卡</strong><small>' + esc(sheet.title || range) + '</small></div><span>' + counts.attempted + ' / ' + counts.total + '</span></div>' +
        '<div class="ccv-sheet__meter" role="img" aria-label="已作答 ' + counts.attempted + ' / ' + counts.total + ' 题"><i style="width:' + counts.percent + '%"></i></div>' +
        '<div class="ccv-sheet__stats"><div><small>已作答</small><strong>' + counts.attempted + '</strong></div><div><small>答对</small><strong>' + counts.correct + '</strong></div><div><small>答错</small><strong>' + counts.wrong + '</strong></div><div><small>未答</small><strong>' + counts.unanswered + '</strong></div></div>' +
        (counts.pending ? '<p class="ccv-sheet__pending">其中 ' + counts.pending + ' 题待评阅，结果以服务端评阅为准。</p>' : '') +
        '<div class="ccv-sheet__grid">' + cells + '</div>' +
        '<p class="ccv-sheet__tip">点击题号可跳转；已答题目会自动保存，刷新后仍在原题。</p>' +
        '<div class="ccv-sheet__progress"><div class="ccv-sheet__progress-head"><span>' + (S.typeFilter ? '本题型进度' : sheet.isNode ? '本节进度' : '本章进度') + '</span><small>已掌握 ' + progressMastered + ' / ' + progressTotal + ' 题</small></div><div class="ccv-sheet__meter"><i style="width:' + progressPercent + '%"></i></div></div>' +
      '</section>' +
      '<details class="ccv-aux-more"><summary>学习辅助信息</summary><div class="ccv-aux-more__body">' +
        (infoNode ? '<button type="button" class="ccv-aux-node" data-ccv-node="' + esc(infoNode.id) + '"><strong>' + esc(infoNode.title) + '</strong><small>' + esc(chapterTitleOf(infoNode.id) || '课程知识点') + '</small></button>' +
          '<div class="ccv-aux-more__actions"><button type="button" class="ccv-btn ccv-btn--ghost" data-ccv-ai-hint>了解学习建议</button><button type="button" class="ccv-btn ccv-btn--ghost" data-ccv-open-sources>查看本知识点参考资料</button></div>' :
          '<p class="ccv-muted">选择题目后显示知识点与学习辅助信息。</p>') +
        '<p class="ccv-muted">当前练习范围：' + esc(range) + '。掌握度只在提交作答后更新。</p></div></details>';
  }
  function revealTreeSelection(body) {
    var chapter = body.querySelector('.ccv-tree-chapter.is-open');
    if (!chapter || !body.clientHeight) return;
    var target = chapter.offsetHeight <= body.clientHeight ? chapter :
      chapter.querySelector('.ccv-tree-node.is-active') || chapter.querySelector('.ccv-tree-item');
    var viewport = body.getBoundingClientRect(), rect = target.getBoundingClientRect();
    if (rect.top < viewport.top) body.scrollTop += rect.top - viewport.top - 10;
    else if (rect.bottom > viewport.bottom) body.scrollTop += rect.bottom - viewport.bottom + 10;
  }
  // Preserve the clock across question-detail renders and navigation within a scope.
  var progressRuns = new Map(), progressFrame = 0;
  function createProgressRun(target, now, previous) {
    var from = previous ? previous.value : 0;
    var duration = previous ? 240 : Math.min(480, 260 + 4 * target);
    var elapsed = 0, last = now;
    return {
      value: from, target: target,
      advance: function (time, reduced) {
        var step = Math.max(0, time - last);
        last = time;
        elapsed += Math.min(step, 48);
        var t = reduced || this.value === target ? 1 : Math.min(1, elapsed / duration);
        var eased = 1 - Math.pow(1 - t, 3);
        this.value = t === 1 ? target : from + (target - from) * eased;
        return t < 1;
      }
    };
  }
  function animatePracticeProgress() {
    if (!S.questions || !S.questions.length) return;
    var reduced = root.matchMedia('(prefers-reduced-motion: reduce)');
    var now = performance.now();
    var updates = [];
    S.host.querySelectorAll('.ccv-tree-overview, [data-ccv-practice-progress]').forEach(function (box) {
      if (!box.getClientRects().length) return;
      var bar = box.querySelector('progress');
      var counter = box.querySelector('[data-ccv-done]');
      var fill = box.querySelector('i');
      var percent = box.querySelector('small');
      var key = bar ? 'course' : box.dataset.ccvPracticeProgress;
      var total = bar ? bar.max : Number(box.getAttribute('aria-valuemax'));
      var target = bar ? Number(bar.getAttribute('aria-valuenow') || bar.value) : Number(box.getAttribute('aria-valuenow'));
      if (!counter || !total) return;
      if (bar) bar.setAttribute('aria-valuenow', String(target));
      var run = progressRuns.get(key);
      if (!run || run.target !== target) {
        run = createProgressRun(target, now, run);
        progressRuns.set(key, run);
      }
      updates.push(function (time) {
        var active = run.advance(time, reduced.matches);
        var count = String(Math.round(run.value));
        if (counter.textContent !== count) counter.textContent = count;
        if (bar) bar.value = run.value;
        else {
          var ratio = run.value / total;
          fill.style.transform = 'scaleX(' + ratio + ')';
          var label = Math.round(ratio * 100) + '%';
          if (percent.textContent !== label) percent.textContent = label;
        }
        return active;
      });
    });
    function tick(time) {
      var active = false;
      updates.forEach(function (update) { if (update(time)) active = true; });
      if (active) progressFrame = requestAnimationFrame(tick);
    }
    tick(now);
  }
  var disposeEffects, lastChoicePanel;
  function clearPracticeEffects() {
    cancelAnimationFrame(progressFrame);
    if (disposeEffects) disposeEffects();
    disposeEffects = null;
  }
  function bindPractice() {
    var panel = S.host && S.host.querySelector('.ccv-choices');
    var panelKey = panel && S.choiceView ? S.chapterFilter + '/' + S.choiceView : '';
    if (panel && root.XingtuPracticeEffects) {
      disposeEffects = root.XingtuPracticeEffects.mount(panel, panelKey !== lastChoicePanel);
    }
    lastChoicePanel = panelKey;
    if (!S.host) return;
    animatePracticeProgress();
    var body = S.host.querySelector('.ccv-practice__tree-body');
    if (body) {
      revealTreeSelection(body);
      body.ontransitionend = function (event) {
        if (event.propertyName === 'grid-template-rows') revealTreeSelection(body);
      };
    }
    S.host.querySelectorAll('.ccv-answer-fields input,.ccv-answer-fields textarea').forEach(function (input) {
      input.oninput = function () {
        var question = currentQuestion();
        if (question && !S.attempt && !S.submitting) {
          var value = collectAnswer(question, true);
          if (value.ok) writeDraft(question, value.value);
        }
      };
    });
    var retryAnswer = S.host.querySelector('[data-ccv-retry-answer]');
    if (retryAnswer) retryAnswer.onclick = function () {
      var question = currentQuestion();
      if (!question || !S.attempt) return;
      clearDraft(draftKey(question));
      writeDraft(question, S.attempt.answer);
      S.attempt = null; S.submitError = '';
      renderPracticeMainOnly();
    };
    S.host.querySelectorAll('[data-ccv-filter-chapter]').forEach(function (button) {
      button.onclick = function () {
        var next = button.dataset.ccvFilterChapter || '';
        if (next && next === S.chapterFilter && !S.choiceView && !S.currentQuestionId && !S.nodeFilter) {
          var open = button.getAttribute('aria-expanded') !== 'true';
          button.setAttribute('aria-expanded', String(open));
          var group = button.closest('.ccv-tree-chapter');
          group.classList.toggle('is-open', open);
          var panel = group.querySelector('.ccv-tree-reveal');
          if (panel) panel.inert = !open;
          return;
        }
        showChapterChoices(next);
      };
    });
    S.host.querySelectorAll('[data-ccv-choice-view]').forEach(function (button) {
      button.onclick = function (event) {
        function navigate() {
          if (button.isConnected) showChapterChoices(S.chapterFilter, button.dataset.ccvChoiceView);
        }
        if (event.detail && button.querySelector('canvas')) setTimeout(navigate, 160);
        else navigate();
      };
    });
    S.host.querySelectorAll('[data-ccv-filter-node],[data-ccv-start-node],[data-ccv-start-type]:enabled').forEach(function (button) {
      var type = button.dataset.ccvStartType;
      function start() {
        if (!button.isConnected) return;
        var nodeId = button.dataset.ccvFilterNode || button.dataset.ccvStartNode;
        if (nodeId) applyPracticeScope(nodeId);
        else S.nodeFilter = '';
        S.typeFilter = type || '';
        var first = filteredQuestions()[0];
        if (!first) return;
        if (window.innerWidth < 1080) S.treeOpen = false;
        selectQuestion(first.id);
      }
      if (type) {
        var lastWave = 0, lastX = 0, lastY = 0;
        button.onpointerenter = button.onpointermove = function (event) {
          if (event.pointerType === 'touch' || event.buttons) return;
          if (event.type === 'pointermove' && (event.timeStamp - lastWave < 95 ||
              Math.hypot(event.clientX - lastX, event.clientY - lastY) < 13)) return;
          lastWave = event.timeStamp;
          lastX = event.clientX;
          lastY = event.clientY;
          choiceRipple(button, event, false);
        };
      }
      button.onclick = function (event) {
        if (type && event.detail && choiceRipple(button, event, true)) setTimeout(start, 300);
        else start();
      };
    });
    S.host.querySelectorAll('[data-ccv-open-question]').forEach(function (button) {
      button.onclick = function () { selectQuestion(button.dataset.ccvOpenQuestion); };
    });
    S.host.querySelectorAll('[data-ccv-list-chapter]').forEach(function (button) {
      button.onclick = function () {
        var chapterId = button.dataset.ccvListChapter;
        S.practiceChapterOpen[chapterId] = !practiceChapterIsOpen(chapterId);
        renderPracticeMainOnly();
      };
    });
    S.host.querySelectorAll('[data-ccv-chapter-prev], [data-ccv-chapter-next]').forEach(function (button) {
      button.onclick = function () {
        var chapterId = button.dataset.ccvChapterPrev || button.dataset.ccvChapterNext;
        var delta = button.dataset.ccvChapterPrev ? -1 : 1;
        S.practiceChapterPages[chapterId] = Math.max(1, (parseInt(S.practiceChapterPages[chapterId], 10) || 1) + delta);
        renderPracticeMainOnly();
      };
    });
    var resume = S.host.querySelector('[data-ccv-resume-practice]');
    if (resume) resume.onclick = function () { var target = practiceResumeTarget(filteredQuestions()); if (target) selectQuestion(target.question.id); };
    S.host.querySelectorAll('[data-ccv-tree-toggle]').forEach(function (treeToggle) {
      treeToggle.onclick = function () { S.treeOpen = !S.treeOpen; C.renderCourse(); };
    });
    S.host.querySelectorAll('[data-ccv-aux-toggle]').forEach(function (auxToggle) {
      auxToggle.onclick = function () { S.auxOpen = !S.auxOpen; C.renderCourse(); };
    });
    var auxClose = S.host.querySelector('[data-ccv-aux-close]');
    if (auxClose) auxClose.onclick = function () { S.auxOpen = false; C.renderCourse(); };
    var submit = S.host.querySelector('[data-ccv-submit]');
    if (submit) submit.onclick = submitAnswer;
    S.host.querySelectorAll('[data-ccv-prev-question]').forEach(function (prev) { prev.onclick = function () { moveQuestion(-1); }; });
    S.host.querySelectorAll('[data-ccv-next-question]').forEach(function (next) { next.onclick = function () { moveQuestion(1); }; });
    var back = S.host.querySelector('[data-ccv-back-list]');
    if (back) back.onclick = function () {
      showChapterChoices(S.chapterFilter || questionChapterId(practiceQuestionRow(S.currentQuestionId)));
    };
    var retryQuestion = S.host.querySelector('[data-ccv-retry-question]');
    if (retryQuestion) retryQuestion.onclick = function () { S.questionError = ''; S.questionLoading = false; loadQuestionDetail(); };
    var retry = S.host.querySelector('[data-ccv-retry-questions]');
    if (retry) retry.onclick = function () { S.questions = null; S.questionsError = ''; C.renderCourse(); };
    var ai = S.host.querySelector('[data-ccv-ai-hint]');
    if (ai) ai.onclick = function () { toast('AI 提示会调用外部模型并可能产生费用，本次验收未启用；请先阅读知识点与解析，或打开知识星轨回看前置知识。'); };
    var sources = S.host.querySelector('[data-ccv-open-sources]');
    if (sources) sources.onclick = function () {
      var node = currentQuestion() ? currentQuestion().nodeId : S.nodeFilter;
      if (!node) { var sheetContext = practiceSheetContext(); node = sheetContext.node ? sheetContext.node.id : (sheetContext.questions[0] ? sheetContext.questions[0].nodeId : ''); }
      if (node) C.openNodeModal(node, sources, 'refs');
    };
    S.host.querySelectorAll('[data-ccv-node]').forEach(function (button) {
      button.onclick = function (event) { event.preventDefault(); C.openNodeModal(button.dataset.ccvNode, button); };
    });
    C.bindChapterListActions(S.host);
  }
  function choiceRipple(button, event, click) {
    if (!button.animate || root.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    var rect = button.getBoundingClientRect();
    var x = event.clientX - rect.left;
    var y = event.clientY - rect.top;
    var radius = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));
    if (!click) radius = Math.min(radius, 84);
    var wave = document.createElement('span');
    wave.className = 'ccv-choice-wave';
    wave.setAttribute('aria-hidden', 'true');
    wave.style.left = x + 'px';
    wave.style.top = y + 'px';
    wave.style.width = wave.style.height = radius * 2 + 'px';
    button.appendChild(wave);
    var animation = wave.animate([
      { transform: 'translate(-50%,-50%) scale(.02)', opacity: click ? 1 : .68 },
      { transform: 'translate(-50%,-50%) scale(.58)', opacity: click ? .88 : .38, offset: .53 },
      { transform: 'translate(-50%,-50%) scale(1.24)', opacity: 0 }
    ], { duration: click ? 340 : 690, easing: 'cubic-bezier(.2,.5,.4,1)' });
    animation.onfinish = function () { wave.remove(); };
    return true;
  }
  function showChapterChoices(id, view) {
    S.choiceView = view || '';
    S.chapterFilter = id;
    S.nodeFilter = ''; S.typeFilter = ''; S.currentQuestionId = ''; S.questionDetail = null;
    S.questionLoading = false; S.questionError = ''; S.attempt = null; S.submitError = '';
    S.practiceChapterOpen = {}; S.practiceChapterPages = {};
    replaceUrl(courseUrl(S.courseId, practicePath('') + (view ? '/' + view : '')));
    if (window.innerWidth < 1080 && S.treeOpen) {
      S.treeOpen = false;
      C.renderCourse();
    } else {
      updatePracticeTree();
      renderPracticeMainOnly();
    }
  }
  function selectQuestion(id) {
    var question = (S.questions || []).filter(function (item) { return item.id === id; })[0];
    if (!question) return;
    var chapterId = questionChapterId(question);
    if (chapterId) {
      var scopeQuestions = S.chapterFilter ? filteredQuestions() : questionsOfChapter(chapterId);
      var position = scopeQuestions.findIndex(function (item) { return item.id === id; });
      S.practiceChapterPages[chapterId] = position >= 0 ? Math.floor(position / PRACTICE_PAGE_SIZE) + 1 : 1;
      S.practiceChapterOpen[chapterId] = true;
    }
    S.currentQuestionId = id;
    S.questionError = '';
    S.questionDetail = null;
    S.attempt = null; S.submitError = '';
    var node = nodeById()[question.nodeId];
    replaceUrl(courseUrl(S.courseId, practicePath(id)));
    rememberVisit({ course: S.courseId, courseName: S.course ? S.course.name : '', tab: 'practice', node: node ? node.id : (question.nodeId || ''), chapterTitle: node ? (node.level === 0 ? node.title : nodeTitleOf(node.parent_id)) : '', nodeTitle: node ? node.title : '', questionId: id });
    C.renderCourse();
    var card = S.host && S.host.querySelector('[data-ccv-qcard]');
    if (card) { try { card.focus({ preventScroll: true }); card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (error) {} }
  }
  function moveQuestion(delta) {
    var list = practiceNavigationQuestions();
    var index = list.findIndex(function (question) { return question.id === S.currentQuestionId; });
    var next = list[index + delta];
    if (next) selectQuestion(next.id);
  }
  function collectAnswer(question, draftMode) {
    if (!S.host) return { ok: false, message: '页面已刷新，请重新打开题目。' };
    if (question.type === 'single' || question.type === 'boolean') {
      var checked = S.host.querySelector('input[name="ccv-answer"]:checked');
      if (!checked) return draftMode ? { ok: true, value: null } : { ok: false, message: '请先选择一个选项。' };
      return { ok: true, value: question.type === 'boolean' ? checked.value === 'true' : Number(checked.value) };
    }
    if (question.type === 'multiple') {
      var values = Array.prototype.slice.call(S.host.querySelectorAll('input[name="ccv-answer"]:checked')).map(function (input) { return Number(input.value); }).sort(function (a, b) { return a - b; });
      if (!values.length && !draftMode) return { ok: false, message: '请至少选择一个选项。' };
      return { ok: true, value: values };
    }
    if (question.type === 'fill') {
      var inputs = Array.prototype.slice.call(S.host.querySelectorAll('[data-ccv-fill]'));
      var answers = inputs.map(function (input) { return input.value.trim(); });
      if (!draftMode && answers.some(function (value) { return !value; })) return { ok: false, message: '请填写所有空格后再提交。' };
      return { ok: true, value: answers };
    }
    var area = S.host.querySelector('[data-ccv-text]');
    var text = area ? (draftMode ? area.value : area.value.trim()) : '';
    if (!text && !draftMode) return { ok: false, message: '请先填写作答内容。' };
    return { ok: true, value: text };
  }
  function revealPracticeFeedback() {
    if (!S.host) return;
    var target = S.host.querySelector('[data-ccv-qcard] [data-ccv-feedback]');
    if (!target) return;
    var rect = target.getBoundingClientRect();
    // Keep the prompt in view when there is room. A long explanation starts
    // below the actual fixed header, not below an estimated toolbar height.
    var header = document.querySelector('.stitch-topbar, .book-header');
    var pinned = header && /^(sticky|fixed)$/.test(root.getComputedStyle(header).position);
    var safeTop = pinned ? Math.max(0, header.getBoundingClientRect().bottom) + 12 : 12;
    var bottomLimit = root.innerHeight - 16;
    if (rect.top >= safeTop && rect.bottom <= bottomLimit) return;
    var delta = rect.top < safeTop ? rect.top - safeTop : Math.min(rect.top - safeTop, rect.bottom - bottomLimit);
    try { root.scrollBy({ top: delta, left: 0, behavior: 'auto' }); }
    catch (error) { root.scrollBy(0, delta); }
  }
  function submitAnswer() {
    var question = currentQuestion();
    if (!question || S.submitting) return;
    var collected = collectAnswer(question);
    if (!collected.ok) { toast(collected.message); return; }
    var draft = writeDraft(question, collected.value), key = draftKey(question), token = S.token;
    var current = function () { return token === S.token && S.mounted && S.currentQuestionId === question.id; };
    S.submitError = '';
    S.submitting = true;
    renderPracticeMainOnly();
    post('/api/learning/space/catalog/attempts', {
      questionId: question.id,
      questionVersion: question.version,
      scene: 'course',
      answer: collected.value,
      operationId: draft.operationId
    }, { signal: AbortSignal.timeout(20000) }).then(function (result) {
      if (!result.attempt || result.attempt.question_id !== question.id) throw Error('MISSING_ATTEMPT_RECEIPT');
      clearDraft(key);
      if (token !== S.token || !S.mounted) return;
      S.submitting = false;
      if (current()) S.attempt = result.attempt;
      return reloadProgress().then(function () {
        if (!current()) return;
        C.renderCourse();
        revealPracticeFeedback();
      });
    }).catch(function (error) {
      if (token !== S.token || !S.mounted) return;
      S.submitting = false;
      if (!current()) return;
      S.submitError = submitErrorMessage(error);
      renderPracticeMainOnly();
    });
  }
  function renderPracticeMainOnly() {
    clearPracticeEffects();
    if (!S.host) return;
    var main = S.host.querySelector('[data-ccv-practice-main]');
    if (main) main.innerHTML = practiceMainMarkup();
    var aux = S.host.querySelector('[data-ccv-aux]');
    if (aux) aux.innerHTML = practiceAuxMarkup();
    bindPractice();
  }
  function openPractice(nodeId, questionId) {
    if (root.XingtuBookPage) {
      C.rememberBookBack('practice');
      var target = '/practice' + (nodeId ? '/' + encodeURIComponent(nodeId) : '') + (questionId ? '/' + encodeURIComponent(questionId) : '');
      root.location.href = bookUrl(S.courseId, target);
      return;
    }
    C.closeNodeModal(true);
    var node = nodeById()[nodeId];
    S.tab = 'practice';
    S.choiceView = '';
    S.typeFilter = '';
    S.nodeFilter = node && node.level !== 0 ? nodeId : '';
    S.chapterFilter = node ? (node.level === 0 ? nodeId : (node.parent_id || '')) : '';
    S.currentQuestionId = questionId || '';
    if (S.nodeFilter && !questionId) {
      if (!S.questions) S.pendingPractice = { first: nodeId };
      else {
        var first = filteredQuestions()[0];
        if (first) S.currentQuestionId = first.id;
      }
    }
    S.questionDetail = null;
    S.attempt = null;
    var suffix = '/practice' + (nodeId ? '/' + encodeURIComponent(nodeId) : '') + (questionId ? '/' + encodeURIComponent(questionId) : '');
    replaceUrl(courseUrl(S.courseId, suffix));
    C.renderCourse();
  }


  function resetPracticeRuntime() {
    lastChoicePanel = '';
    progressRuns.clear();
  }

    return { bindPractice: bindPractice, clearPracticeEffects: clearPracticeEffects, createProgressRun: createProgressRun, difficultyLabel: difficultyLabel, openPractice: openPractice, practiceRangeLabel: practiceRangeLabel, practiceTabMarkup: practiceTabMarkup, resetPracticeRuntime: resetPracticeRuntime, typeBadge: typeBadge };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
