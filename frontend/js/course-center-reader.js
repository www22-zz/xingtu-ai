/* 星途 · 课程中心 · 双页电子书阅读器子模块 */
(function (root) {
  'use strict';
  root.__XingtuCourseCenterReader = function (C) {
    var S = C.S, LICENSE_LABELS = C.LICENSE_LABELS, SUMMARY_STATUS = C.SUMMARY_STATUS, esc = C.esc, rich = C.rich, richInline = C.richInline, clip = C.clip, uid = C.uid, percent = C.percent, api = C.api, post = C.post, toast = C.toast, statusChip = C.statusChip, emptyState = C.emptyState, loadingState = C.loadingState, errorState = C.errorState, skeletonState = C.skeletonState, unifiedError = C.unifiedError, replaceUrl = C.replaceUrl, courseUrl = C.courseUrl, bookUrl = C.bookUrl, rememberVisit = C.rememberVisit, nodeById = C.nodeById, chapterList = C.chapterList, childNodes = C.childNodes, allLeafNodes = C.allLeafNodes, nodeStats = C.nodeStats, nodeStatus = C.nodeStatus, chapterTitleOf = C.chapterTitleOf, courseProgressStats = C.courseProgressStats, examNodeFrequency = C.examNodeFrequency, favoriteSet = C.favoriteSet, recommendNode = C.recommendNode, questionsOfChapter = C.questionsOfChapter, loadCourse = C.loadCourse, ensureQuestions = C.ensureQuestions, loadMaterials = C.loadMaterials, loadProgrammingIfNeeded = C.loadProgrammingIfNeeded, destroyStarMap = C.destroyStarMap;

  /* --------------------------------------------------------------- reader */
  function readerPrefsKey() { return root.XingtuDataKey ? root.XingtuDataKey('course-reader-settings') : 'course-reader-settings'; }
  function clampReaderSetting(value, min, max, fallback, decimals) {
    var number = Number(value);
    if (!isFinite(number)) number = fallback;
    number = Math.max(min, Math.min(max, number));
    var factor = Math.pow(10, decimals || 0);
    return Math.round(number * factor) / factor;
  }
  function mergeReaderPrefs(prefs, saved) {
    if (!saved || typeof saved !== 'object') return prefs;
    if (saved.font !== undefined && saved.font !== null) prefs.font = clampReaderSetting(saved.font, 14, 22, 16, 0);
    if (saved.line !== undefined && saved.line !== null) prefs.line = clampReaderSetting(saved.line, 1.5, 2.2, 1.8, 1);
    if (saved.measure !== undefined && saved.measure !== null) prefs.measure = clampReaderSetting(saved.measure, 30, 40, 37, 0);
    if (saved.spacing !== undefined && saved.spacing !== null) prefs.spacing = clampReaderSetting(saved.spacing, -0.02, 0.1, 0, 2);
    return prefs;
  }
  function readReaderPrefs() {
    var prefs = { font: 16, line: 1.8, measure: 37, spacing: 0 };
    try { mergeReaderPrefs(prefs, JSON.parse(localStorage.getItem('xingtu-reader-defaults') || 'null')); } catch (error) { /* global defaults are optional */ }
    try { mergeReaderPrefs(prefs, JSON.parse(localStorage.getItem(readerPrefsKey()) || 'null')); } catch (error) { /* scoped overrides are optional */ }
    return prefs;
  }
  function saveReaderPrefs(prefs) {
    try { localStorage.setItem(readerPrefsKey(), JSON.stringify(prefs || {})); } catch (error) { /* optional persistence */ }
  }
  function parseCssColor(value) {
    var match = String(value || '').match(/rgba?\(([^)]+)\)/);
    if (!match) return null;
    var parts = match[1].split(/[\s,\/]+/).filter(function (part) { return part !== ''; });
    if (parts.length < 3) return null;
    return [Number(parts[0]), Number(parts[1]), Number(parts[2]), parts.length > 3 ? Number(parts[3]) : 1];
  }
  function effectiveBackgroundColor(element) {
    var current = element;
    while (current && current.nodeType === 1) {
      var rgba = parseCssColor(root.getComputedStyle(current).backgroundColor);
      if (rgba && rgba[3] > 0.01) return rgba;
      current = current.parentElement;
    }
    return [255, 255, 255, 1];
  }
  function relativeLuminance(rgba) {
    var channels = [0, 1, 2].map(function (index) {
      var value = Math.min(255, Math.max(0, rgba[index])) / 255;
      return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }
  function contrastRatio(foreground, background) {
    var left = relativeLuminance(foreground), right = relativeLuminance(background);
    return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
  }
  function formatReaderSpacing(value) {
    var text = Number(value).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    return (text === '' || text === '-0' ? '0' : text) + ' em';
  }
  function readReaderMode() {
    try { var v = localStorage.getItem('xingtu-reader-mode'); return v === 'scroll' ? 'scroll' : 'spread'; } catch (e) { return 'spread'; }
  }
  function saveReaderMode(mode) {
    try { localStorage.setItem('xingtu-reader-mode', mode === 'scroll' ? 'scroll' : 'spread'); } catch (e) {}
  }
  function readReaderPaper() {
    try { var v = localStorage.getItem('xingtu-reader-paper'); return (v === 'cream' || v === 'dark') ? v : 'auto'; } catch (e) { return 'auto'; }
  }
  function saveReaderPaper(paper) {
    try { localStorage.setItem('xingtu-reader-paper', (paper === 'cream' || paper === 'dark') ? paper : 'auto'); } catch (e) {}
  }
  function effectiveReaderPaper() {
    var choice = S.readerPaper || readReaderPaper();
    if (choice === 'cream' || choice === 'dark') return choice;
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'cream' : 'dark';
  }
  function readerPalette() {
    if (C.books && typeof C.books.palette === 'function') return C.books.palette(S.course || { id: S.courseId });
    var fallback = C.bookDesign(S.course || { id: S.courseId });
    return { tint: fallback.tint || '#234642', ink: fallback.ink || '#e9bd6d', english: '' };
  }
  function detachReaderKeydown() {
    if (S.readerKeydown) {
      document.removeEventListener('keydown', S.readerKeydown);
      S.readerKeydown = null;
    }
  }
  function readerRelationChips(detail, direction) {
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
    return ids.map(function (id) { return '<button type="button" class="ccv-chip ccv-chip--link" data-ccv-read-node="' + esc(id) + '">' + esc(nodes[id].title) + '</button>'; }).join('');
  }
  function loadReaderSources(nodeId) {
    var detail = S.readerDetail;
    if (!detail || !detail.node || detail.node.id !== nodeId) return;
    if (S.readerSourcesNodeId === nodeId && (S.readerSources || S.readerSourcesLoading)) return;
    var sourceIds = {};
    (detail.resources || []).forEach(function (r) { if (r && r.source_id) sourceIds[r.source_id] = true; });
    var ids = Object.keys(sourceIds);
    S.readerSourcesNodeId = nodeId;
    if (!ids.length) { S.readerSources = []; S.readerSourcesLoading = false; updateReaderDrawerDom(); return; }
    S.readerSourcesLoading = true; S.readerSources = null;
    updateReaderDrawerDom();
    var token = S.token;
    Promise.all(ids.map(function (id) {
      return api('/api/learning/space/catalog/sources/' + encodeURIComponent(id)).then(function (v) { return v.source || null; }).catch(function () { return null; });
    })).then(function (sources) {
      if (token !== S.token || !S.mounted || S.tab !== 'read' || S.readerSourcesNodeId !== nodeId) return;
      S.readerSources = sources.filter(Boolean);
      S.readerSourcesLoading = false;
      updateReaderDrawerDom();
    }).catch(function () {
      if (token !== S.token || !S.mounted || S.tab !== 'read' || S.readerSourcesNodeId !== nodeId) return;
      S.readerSources = [];
      S.readerSourcesLoading = false;
      updateReaderDrawerDom();
    });
  }
  function toggleReaderFavorite() {
    var detail = S.readerDetail;
    var node = detail && detail.node;
    if (!node || S.favoriting) return;
    if (!S.favoritesAvailable || detail.favoriteAvailable === false) { toast('收藏功能需先迁移数据库（catalog schema v5）。'); return; }
    var want = !detail.favorited;
    S.favoriting = true;
    post('/api/learning/space/catalog/favorites', { nodeId: node.id, favorite: want }).then(function (value) {
      S.favoriting = false;
      if (S.readerDetail && S.readerDetail.node && S.readerDetail.node.id === node.id) S.readerDetail.favorited = !!value.favorited;
      var set = favoriteSet();
      if (value.favorited) set[node.id] = true; else delete set[node.id];
      S.favorites = Object.keys(set);
      if (S.mounted && S.tab === 'read') {
        var favBtn = S.host && S.host.querySelector('[data-ccv-read-fav]');
        if (favBtn) {
          var on = !!value.favorited;
          favBtn.classList.toggle('is-on', on);
          favBtn.setAttribute('aria-pressed', String(on));
          favBtn.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">' + (on ? 'bookmark' : 'bookmark_border') + '</span>' + (on ? '已收藏' : '收藏');
        }
      }
      toast(value.favorited ? '已收藏该知识点（仅本人可见）' : '已取消收藏');
    }).catch(function (error) {
      S.favoriting = false;
      toast('收藏未保存：' + (error.message || '未知错误'));
    });
  }
  var segGooeyStates = {};
  var segGooeyTimers = {};
  var segSwitchTimer = 0;
  function readerGooeySvg() {
    return '<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none" aria-hidden="true" focusable="false"><defs><filter id="xingtu-reader-gooey" x="-25%" y="-60%" width="150%" height="220%"><feGaussianBlur in="SourceGraphic" stdDeviation="4.4" result="blur"></feGaussianBlur><feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo"></feColorMatrix><feComposite in="SourceGraphic" in2="goo" operator="atop"></feComposite></filter></defs></svg>';
  }
  function segGooeyLayerHtml() {
    return '<span class="ccv-seg-gooey-shadow" aria-hidden="true"><span class="ccv-seg-gooey"><span class="gooey-blob is-lead"></span><span class="gooey-blob is-trail"></span></span></span>';
  }
  function syncReaderSegGooey(bar, key, animate) {
    if (!bar) return;
    var active = bar.querySelector('button.is-active');
    if (!active || !active.offsetWidth) return;
    var nextId = active.getAttribute('data-ccv-reader-paper') || active.getAttribute('data-ccv-reader-mode') || '';
    var nextX = active.offsetLeft;
    var nextY = active.offsetTop;
    var nextW = active.offsetWidth;
    var nextH = active.offsetHeight;
    var prev = segGooeyStates[key] || null;
    var place = function (x, y, w, h) {
      bar.querySelectorAll('.ccv-seg-gooey .gooey-blob').forEach(function (el) {
        el.style.width = w + 'px';
        el.style.height = h + 'px';
        el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      });
    };
    var canAnimate = !!animate && prev && prev.id !== nextId && prev.w > 0;
    if (!canAnimate) {
      bar.classList.add('is-instant');
      bar.classList.remove('is-moving');
      place(nextX, nextY, nextW, nextH);
      void bar.offsetWidth;
      bar.classList.remove('is-instant');
    } else {
      bar.classList.add('is-instant');
      bar.classList.remove('is-moving');
      place(prev.x, prev.y, prev.w, prev.h);
      void bar.offsetWidth;
      bar.classList.remove('is-instant');
      bar.classList.add('is-moving');
      place(nextX, nextY, nextW, nextH);
      clearTimeout(segGooeyTimers[key]);
      segGooeyTimers[key] = setTimeout(function () { bar.classList.remove('is-moving'); }, 540);
    }
    segGooeyStates[key] = { id: nextId, x: nextX, y: nextY, w: nextW, h: nextH };
  }
  function readerSegsMarkup(mode, resolvedPaper) {
    return readerGooeySvg() +
      (mode === 'spread' ? '<div class="ccv-reader-seg" data-ccv-seg="paper" role="group" aria-label="纸张色调">' +
        segGooeyLayerHtml() +
        '<button type="button" class="' + (resolvedPaper === 'dark' ? 'is-active' : '') + '" data-ccv-reader-paper="dark" title="哑光黑底白字笔记本">黑纸</button>' +
        '<button type="button" class="' + (resolvedPaper === 'cream' ? 'is-active' : '') + '" data-ccv-reader-paper="cream" title="米白纸质书页">米白</button>' +
      '</div>' : '') +
      '<div class="ccv-reader-seg" data-ccv-seg="mode" role="group" aria-label="阅读模式">' +
        segGooeyLayerHtml() +
        '<button type="button" class="' + (mode === 'spread' ? 'is-active' : '') + '" data-ccv-reader-mode="spread" aria-pressed="' + (mode === 'spread') + '"><span class="material-symbols-outlined" aria-hidden="true">menu_book</span>双页书本</button>' +
        '<button type="button" class="' + (mode === 'scroll' ? 'is-active' : '') + '" data-ccv-reader-mode="scroll" aria-pressed="' + (mode === 'scroll') + '"><span class="material-symbols-outlined" aria-hidden="true">view_agenda</span>滚动阅读</button>' +
      '</div>';
  }
  function bindReaderSegs(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('[data-ccv-seg="paper"]').forEach(function (bar) {
      syncReaderSegGooey(bar, 'paper', false);
      bar.querySelectorAll('[data-ccv-reader-paper]').forEach(function (button) {
        button.onclick = function () {
          var nextPaper = button.getAttribute('data-ccv-reader-paper');
          if (nextPaper !== 'cream' && nextPaper !== 'dark' && nextPaper !== 'auto') return;
          if (effectiveReaderPaper() === nextPaper) return;
          S.readerPaper = nextPaper;
          saveReaderPaper(nextPaper);
          bar.querySelectorAll('[data-ccv-reader-paper]').forEach(function (b) {
            b.classList.toggle('is-active', b.getAttribute('data-ccv-reader-paper') === nextPaper);
          });
          syncReaderSegGooey(bar, 'paper', true);
          var stage = S.host && S.host.querySelector('.ccv-book-stage');
          if (stage) {
            stage.setAttribute('data-paper', nextPaper);
            applyReaderPrefs();
          } else {
            C.renderCourse();
          }
        };
      });
    });
    rootEl.querySelectorAll('[data-ccv-seg="mode"]').forEach(function (bar) {
      syncReaderSegGooey(bar, 'mode', false);
      bar.querySelectorAll('[data-ccv-reader-mode]').forEach(function (button) {
        button.onclick = function () {
          var nextMode = button.getAttribute('data-ccv-reader-mode') === 'scroll' ? 'scroll' : 'spread';
          if (S.readerMode === nextMode) return;
          bar.querySelectorAll('[data-ccv-reader-mode]').forEach(function (b) {
            var active = b.getAttribute('data-ccv-reader-mode') === nextMode;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', String(active));
          });
          syncReaderSegGooey(bar, 'mode', true);
          S.readerMode = nextMode;
          S.readerDrawer = '';
          S.readerTurnDir = '';
          saveReaderMode(nextMode);
          clearTimeout(segSwitchTimer);
          var reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (reduced) { C.renderCourse(); return; }
          segSwitchTimer = setTimeout(function () { if (S.mounted && S.tab === 'read') C.renderCourse(); }, 220);
        };
      });
    });
  }
  function readerBarMarkup(mode, course, chapter, node) {
    var resolved = effectiveReaderPaper();
    return '<div class="ccv-reader-bar">' +
      '<div class="ccv-reader-bar__info">' +
        '<span>' + esc(course.name || '课程') + (chapter ? ' · ' + esc(chapter.title) : '') + '</span>' +
        '<span aria-hidden="true">/</span>' +
        '<strong>' + esc(node.title || '') + '</strong>' +
      '</div>' +
      '<div class="ccv-reader-bar__actions">' + readerSegsMarkup(mode, resolved) + '</div>' +
    '</div>';
  }
  function readerSettingsFieldsHtml(prefs) {
    var fields = [
      { key: 'font', label: '字号', min: 14, max: 22, step: 1, value: prefs.font, output: prefs.font + ' px' },
      { key: 'line', label: '行高', min: 1.5, max: 2.2, step: 0.1, value: prefs.line, output: prefs.line.toFixed(1) },
      { key: 'measure', label: '行宽', min: 30, max: 40, step: 1, value: prefs.measure, output: prefs.measure + ' 字' },
      { key: 'spacing', label: '字距', min: -0.02, max: 0.1, step: 0.01, value: prefs.spacing, output: formatReaderSpacing(prefs.spacing) }
    ];
    return fields.map(function (field) {
      var id = 'ccv-reader-setting-' + field.key;
      return '<div class="ccv-reader__field"><div class="ccv-reader__field-head"><label for="' + id + '">' + esc(field.label) + '</label><output for="' + id + '" data-ccv-reader-output="' + field.key + '">' + esc(field.output) + '</output></div>' +
        '<input id="' + id + '" type="range" min="' + field.min + '" max="' + field.max + '" step="' + field.step + '" value="' + field.value + '" data-ccv-reader-setting="' + field.key + '"></div>';
    }).join('');
  }
  function readerDrawerHtml(toc, prefs) {
    if (!S.readerDrawer) return '';
    var side = S.readerDrawer === 'toc' ? 'left' : 'right';
    var title = S.readerDrawer === 'toc' ? '课程目录' : S.readerDrawer === 'refs' ? '参考资料' : '阅读排版';
    var inner = '';
    if (S.readerDrawer === 'toc') {
      inner = '<div class="ccv-reader__toc-list">' + toc + '</div>';
    } else if (S.readerDrawer === 'refs') {
      if (S.readerSourcesLoading) inner = loadingState('正在读取参考资料…');
      else if (!S.readerSources || !S.readerSources.length) inner = emptyState('暂无关联参考资料', '该知识点资源关联为空，不展示虚构来源。');
      else inner = '<ul class="ccv-source-list">' + S.readerSources.map(function (source) {
        return '<li class="ccv-source-row"><div><strong>' + esc(source.title || source.id) + '</strong><span class="ccv-source-meta">' +
          esc(source.publisher || '来源方未知') + ' · ' + esc(LICENSE_LABELS[source.license_status] || source.license_status || '许可未知') + '</span></div>' +
          (source.url ? '<a class="ccv-source-link" href="' + esc(source.url) + '" target="_blank" rel="noopener noreferrer">打开 ↗</a>' : '<span class="ccv-muted">仅元数据</span>') + '</li>';
      }).join('') + '</ul>';
    } else {
      var paper = S.readerPaper || readReaderPaper();
      inner = '<p class="ccv-eyebrow" style="margin:0 0 6px">纸张色调</p>' +
        '<div class="ccv-paper-toggle">' +
          '<button type="button" class="' + (paper === 'auto' ? 'is-active' : '') + '" data-ccv-reader-paper="auto">随主题</button>' +
          '<button type="button" class="' + (paper === 'dark' ? 'is-active' : '') + '" data-ccv-reader-paper="dark">黑纸</button>' +
          '<button type="button" class="' + (paper === 'cream' ? 'is-active' : '') + '" data-ccv-reader-paper="cream">米白</button>' +
        '</div>' +
        readerSettingsFieldsHtml(prefs) +
        '<div class="ccv-reader__contrast"><span>对比度</span><strong data-ccv-reader-contrast>计算中…</strong></div>' +
        '<p class="ccv-reader__tip">一行 35–40 个汉字更好读；米白纸质书页在深色环境下也能独立开启。</p>' +
        '<button type="button" class="ccv-btn ccv-btn--ghost ccv-reader__reset" style="margin-top:10px;width:100%" data-ccv-reader-reset>重置排版参数</button>';
    }
    return '<div class="ccv-book-drawer-backdrop" data-ccv-drawer-close></div>' +
      '<aside class="ccv-book-drawer ccv-book-drawer--' + side + '" role="dialog" aria-modal="false" aria-label="' + esc(title) + '">' +
        '<div class="ccv-book-drawer__head"><h2>' + esc(title) + '</h2><button type="button" class="ccv-iconbtn" data-ccv-drawer-close aria-label="关闭' + esc(title) + '">×</button></div>' +
        '<div class="ccv-book-drawer__body">' + inner + '</div>' +
      '</aside>';
  }
  function updateReaderDrawerDom() {
    if (!S.mounted || !S.host || S.tab !== 'read') return;
    if ((S.readerMode || readReaderMode()) !== 'spread') return;
    C.renderCourse();
  }
  function applyReaderPrefs() {
    if (!S.host) return;
    var prefs = S.readerPrefs || readReaderPrefs();
    var article = S.host.querySelector('[data-ccv-reader-article]');
    if (!article) return;
    article.style.setProperty('--reader-font-size', prefs.font + 'px');
    article.style.setProperty('--reader-line-height', String(prefs.line));
    article.style.setProperty('--reader-measure', String(prefs.measure));
    article.style.setProperty('--reader-letter-spacing', prefs.spacing + 'em');
    var outputValues = { font: prefs.font + ' px', line: prefs.line.toFixed(1), measure: prefs.measure + ' 字', spacing: formatReaderSpacing(prefs.spacing) };
    S.host.querySelectorAll('[data-ccv-reader-output]').forEach(function (output) {
      var key = output.getAttribute('data-ccv-reader-output');
      if (Object.prototype.hasOwnProperty.call(outputValues, key)) output.textContent = outputValues[key];
    });
    var content = S.host.querySelector('[data-ccv-reader-content]');
    var contrast = S.host.querySelector('[data-ccv-reader-contrast]');
    if (content && contrast) {
      var surface = S.host.querySelector('.ccv-page--left') || article;
      var foreground = parseCssColor(root.getComputedStyle(content).color);
      var background = effectiveBackgroundColor(surface);
      if (foreground && background) {
        var ratio = contrastRatio(foreground, background);
        contrast.textContent = '正文对比度 ' + ratio.toFixed(1) + ' : 1 · WCAG ' + (ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : '偏低');
      }
    }
  }
  function readerMarkup() {
    if (S.readerError) return '<div class="ccv-reader__state">' + unifiedError('文章读取失败', S.readerError, 'data-ccv-reader-retry', '#space/learn') + '</div>';
    if (!S.readerDetail || !S.readerDetail.node) return '<div class="ccv-reader__state">' + skeletonState('course', '正在打开阅读') + '</div>';
    var node = S.readerDetail.node;
    var mode = S.readerMode || readReaderMode();
    var prefs = S.readerPrefs || readReaderPrefs();
    var nodes = nodeById();
    var course = S.course || {};
    var chapter = node.level === 0 ? node : (nodes[node.parent_id] || null);
    var l1Html = node.content_l1 || '';
    var l2Html = node.content_l2 || '';
    var htmlContent = l2Html || l1Html || node.summary || '';
    var combinedPlain = String((l1Html + ' ' + l2Html) || node.summary || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, '');
    var charCount = Array.from(combinedPlain).length;
    var minutes = Math.max(1, Math.ceil(charCount / 400));
    var toc = chapterList().map(function (chapterNode) {
      var chapterActive = chapterNode.id === node.id;
      var chapterButton = '<button type="button" class="ccv-reader__toc-chapter' + (chapterActive ? ' is-active' : '') + '" data-ccv-read-node="' + esc(chapterNode.id) + '"' + (chapterActive ? ' aria-current="page"' : '') + '>' + esc(chapterNode.title) + '</button>';
      var kids = childNodes(chapterNode.id);
      var children = kids.length ? '<div class="ccv-reader__toc-children">' + kids.map(function (kid) {
        var active = kid.id === node.id;
        var kidStats = nodeStats(kid.id);
        var status = nodeStatus(kid.id);
        return '<button type="button" class="ccv-reader__toc-node' + (active ? ' is-active' : '') + '" data-ccv-read-node="' + esc(kid.id) + '"' + (active ? ' aria-current="page"' : '') + '>' +
          '<span class="ccv-reader__toc-dot ccv-reader__toc-dot--' + esc(status) + '" aria-hidden="true"></span>' +
          '<span class="ccv-reader__toc-label">' + esc(kid.title) + '</span>' +
          (kidStats.questionCount ? '<small>' + kidStats.mastered + '/' + kidStats.questionCount + '</small>' : '') +
          '</button>';
      }).join('') + '</div>' : '';
      return '<div class="ccv-reader__toc-group">' + chapterButton + children + '</div>';
    }).join('');
    var leaves = allLeafNodes();
    var currentIndex = -1;
    for (var index = 0; index < leaves.length; index += 1) { if (leaves[index].id === node.id) { currentIndex = index; break; } }
    var previous = currentIndex > 0 ? leaves[currentIndex - 1] : null;
    var next = currentIndex >= 0 && currentIndex < leaves.length - 1 ? leaves[currentIndex + 1] : null;
    var practiceCount = node.level === 0 ? Math.max(nodeStats(node.id).questionCount, questionsOfChapter(node.id).length) : nodeStats(node.id).questionCount;
    var practiceLabel = node.level === 0 ? '练习本章 ' : '练习本节 ';
    var bar = readerBarMarkup(mode, course, chapter, node);

    if (mode === 'scroll') {
      var body = htmlContent
        ? '<div class="ccv-reader__content ccv-rich rich-content" data-ccv-reader-content>' + rich(htmlContent) + '</div>'
        : emptyState('暂无正文内容', '该知识点尚未提供可阅读正文。');
      return bar + '<div class="ccv-reader">' +
        '<aside class="ccv-reader__toc" aria-label="课程目录"><div class="ccv-reader__toc-head"><p class="ccv-eyebrow">目录</p><h2>课程目录</h2></div><div class="ccv-reader__toc-list">' + toc + '</div></aside>' +
        '<article class="ccv-reader__article" data-ccv-reader-article style="--reader-font-size:' + prefs.font + 'px;--reader-line-height:' + prefs.line + ';--reader-measure:' + prefs.measure + ';--reader-letter-spacing:' + prefs.spacing + 'em">' +
          '<header class="ccv-reader__head"><p class="ccv-eyebrow ccv-reader__course">' + esc((course.name || '课程') + (chapter ? ' · ' + chapter.title : '')) + '</p>' +
          '<h1 class="ccv-reader__title">' + esc(node.title || '') + '</h1>' +
          '<div class="ccv-reader__meta">' + statusChip(nodeStatus(node.id)) + '<span>约 ' + charCount + ' 字</span><span>阅读约 ' + minutes + ' 分钟</span></div></header>' +
          body +
          '<footer class="ccv-reader__foot">' +
            '<button type="button" class="ccv-btn ccv-btn--ghost ccv-reader__step" data-ccv-read-node="' + (previous ? esc(previous.id) : '') + '"' + (previous ? '' : ' disabled') + '>← 上一节</button>' +
            '<button type="button" class="ccv-btn ccv-btn--primary ccv-reader__practice" data-ccv-read-practice' + (practiceCount ? '' : ' disabled') + '>' + esc(practiceLabel + practiceCount + ' 题 →') + '</button>' +
            '<button type="button" class="ccv-btn ccv-btn--ghost ccv-reader__step" data-ccv-read-node="' + (next ? esc(next.id) : '') + '"' + (next ? '' : ' disabled') + '>下一节 →</button>' +
          '</footer>' +
        '</article>' +
        '<aside class="ccv-reader__settings" aria-label="阅读排版">' +
          '<div class="ccv-reader__settings-head"><h2>阅读排版</h2><button type="button" class="ccv-btn ccv-btn--ghost ccv-reader__reset" data-ccv-reader-reset>重置</button></div>' +
          readerSettingsFieldsHtml(prefs) +
          '<div class="ccv-reader__contrast"><span>对比度</span><strong data-ccv-reader-contrast>计算中…</strong></div>' +
          '<p class="ccv-reader__tip">一行 35–40 个汉字更好读。</p>' +
        '</aside>' +
      '</div>';
    }

    // 方案 B：语义双页对开书本阅读器（左页：快速理解·骨架 / 右页：深入学习·正文）
    var pal = readerPalette();
    var paper = effectiveReaderPaper();
    var model = spreadModelFor(S.readerDetail);
    var turnHint = '<span aria-hidden="true">·</span><span>按 <kbd>←</kbd> <kbd>→</kbd> 翻页</span>';
    var hasHeaderSlot = !!document.querySelector('[data-book-header-controls]');
    var controlsHtml = '<div class="ccv-reader-bar__actions">' + readerSegsMarkup('spread', paper) + '</div>';
    var stageTop = hasHeaderSlot ? '' : '<div class="ccv-book-stage__top">' + controlsHtml + '</div>';

    return '<div class="ccv-book-stage" data-paper="' + esc(paper) + '" style="--book-tint:' + esc(pal.tint) + ';--book-ink:' + esc(pal.ink) + '">' +
        stageTop +
        '<div class="ccv-book-loading-pill" role="status" aria-live="polite"><span class="ccv-spinner" aria-hidden="true"></span><span>正在翻阅…</span></div>' +
        '<button type="button" class="ccv-book-nav ccv-book-nav--prev" data-ccv-book-prev data-ccv-read-node="' + (model.previous ? esc(model.previous.id) : '') + '"' + (model.previous ? '' : ' disabled') + ' aria-label="上一节' + (model.previous ? '：' + esc(model.previous.title) : '') + '" title="上一节（←）"><span class="material-symbols-outlined" aria-hidden="true">chevron_left</span></button>' +
        '<div class="ccv-spread-wrap">' +
          '<nav class="ccv-book-tabs" aria-label="书页工具标签">' +
            '<div class="ccv-book-tabs__group">' +
              '<button type="button" class="ccv-book-tab ccv-book-tab--toc' + (S.readerDrawer === 'toc' ? ' is-active' : '') + '" data-ccv-read-drawer="toc" aria-expanded="' + (S.readerDrawer === 'toc') + '"><span class="material-symbols-outlined" aria-hidden="true">toc</span>目录</button>' +
              '<button type="button" class="ccv-book-tab ccv-book-tab--refs' + (S.readerDrawer === 'refs' ? ' is-active' : '') + '" data-ccv-read-drawer="refs" aria-expanded="' + (S.readerDrawer === 'refs') + '"><span class="material-symbols-outlined" aria-hidden="true">menu_book</span>参考</button>' +
            '</div>' +
            '<div class="ccv-book-tabs__group">' +
              '<button type="button" class="ccv-book-tab ccv-book-tab--fav' + (model.favOn ? ' is-on' : '') + '" data-ccv-read-fav aria-pressed="' + model.favOn + '"' + (model.starAvailable ? '' : ' disabled title="收藏功能需数据库迁移（catalog schema v5）"') + '><span class="material-symbols-outlined" aria-hidden="true">' + (model.favOn ? 'bookmark' : 'bookmark_border') + '</span>' + (model.favOn ? '已收藏' : '收藏') + '</button>' +
              '<button type="button" class="ccv-book-tab ccv-book-tab--aa' + (S.readerDrawer === 'settings' ? ' is-active' : '') + '" data-ccv-read-drawer="settings" aria-expanded="' + (S.readerDrawer === 'settings') + '" title="阅读排版与纸张">Aa</button>' +
              '<button type="button" class="ccv-book-tab ccv-book-tab--practice" data-ccv-book-tab-practice data-ccv-read-practice' + (model.practiceCount ? '' : ' disabled') + '><span class="material-symbols-outlined" aria-hidden="true">quiz</span>' + esc(model.practiceCount ? '练习 ' + model.practiceCount + ' 题' : '暂无配题') + '</button>' +
            '</div>' +
          '</nav>' +
          '<div class="ccv-spread-cover">' +
            '<div class="ccv-spread-inner" data-ccv-spread-inner>' +
              '<div class="ccv-spread" data-ccv-reader-article style="--reader-font-size:' + prefs.font + 'px;--reader-line-height:' + prefs.line + ';--reader-measure:' + prefs.measure + ';--reader-letter-spacing:' + prefs.spacing + 'em">' +
                model.leftHtml +
                model.rightHtml +
                '<div class="ccv-spread__spine" aria-hidden="true"></div>' +
              '</div>' +
              cornerZonesHtml(model) +
            '</div>' +
          '</div>' +
          '<div class="ccv-spread-progress">' +
            '<span data-ccv-spread-chapter>' + esc(model.chapterTitle) + '</span>' +
            '<span class="ccv-spread-progress__track" aria-hidden="true"><i data-ccv-spread-bar style="width:' + model.progressPct + '%"></i></span>' +
            '<span data-ccv-spread-count>' + model.folioNum + ' / ' + model.totalNum + '</span>' +
            turnHint +
          '</div>' +
        '</div>' +
        '<button type="button" class="ccv-book-nav ccv-book-nav--next" data-ccv-book-next data-ccv-read-node="' + (model.next ? esc(model.next.id) : '') + '"' + (model.next ? '' : ' disabled') + ' aria-label="下一节' + (model.next ? '：' + esc(model.next.title) : '') + '" title="下一节（→）"><span class="material-symbols-outlined" aria-hidden="true">chevron_right</span></button>' +
        readerDrawerHtml(toc, prefs) +
      '</div>';
  }
  function spreadModelFor(detail) {
    var node = (detail && detail.node) || {};
    var nodes = nodeById();
    var course = S.course || {};
    var chapter = node.level === 0 ? node : (nodes[node.parent_id] || null);
    var l1Html = node.content_l1 || '';
    var l2Html = node.content_l2 || '';
    var combinedPlain = String((l1Html + ' ' + l2Html) || node.summary || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, '');
    var charCount = Array.from(combinedPlain).length;
    var minutes = Math.max(1, Math.ceil(charCount / 400));
    var leaves = allLeafNodes();
    var currentIndex = -1;
    for (var index = 0; index < leaves.length; index += 1) { if (leaves[index].id === node.id) { currentIndex = index; break; } }
    var previous = currentIndex > 0 ? leaves[currentIndex - 1] : null;
    var next = currentIndex >= 0 && currentIndex < leaves.length - 1 ? leaves[currentIndex + 1] : null;
    var practiceCount = node.level === 0 ? Math.max(nodeStats(node.id).questionCount, questionsOfChapter(node.id).length) : nodeStats(node.id).questionCount;
    var practiceLabel = node.level === 0 ? '练习本章 ' : '练习本节 ';
    var goals = [];
    try { goals = JSON.parse(node.goals_json || '[]'); } catch (error) { goals = []; }
    var freq = examNodeFrequency(node);
    var freqHtml = '';
    if (freq) {
      freqHtml = '<div class="ccv-page__freq">' + (freq.mapped
        ? '<strong>408 索引考频：</strong>在 ' + freq.verifiedEntries + ' 条已核验真题索引中出现 <strong>' + freq.count + '</strong> 次' + (freq.years.length ? '（' + esc(freq.years.join('、')) + '）' : '') + '。仅索引级元数据。'
        : '<strong>408 索引考频：</strong>暂未映射到已核验真题索引（空态）。') + '</div>';
    }
    var folioNum = currentIndex >= 0 ? String(currentIndex + 1).padStart(2, '0') : '00';
    var totalNum = String(leaves.length || 0).padStart(2, '0');
    var pageLeftNum = currentIndex >= 0 ? String(currentIndex * 2 + 1).padStart(2, '0') : '01';
    var pageRightNum = currentIndex >= 0 ? String(currentIndex * 2 + 2).padStart(2, '0') : '02';
    var progressPct = leaves.length && currentIndex >= 0 ? Math.round(((currentIndex + 1) / leaves.length) * 100) : 0;
    var favOn = !!(detail && detail.favorited);
    var starAvailable = S.favoritesAvailable && (!detail || detail.favoriteAvailable !== false);
    var leftBody = l1Html
      ? '<div class="ccv-page__body ccv-rich rich-content" data-ccv-reader-content>' + rich(l1Html) + '</div>'
      : (node.summary
          ? '<div class="ccv-page__body ccv-rich rich-content" data-ccv-reader-content><p>' + esc(node.summary) + '</p></div>'
          : '<div class="ccv-page__empty-note" data-ccv-reader-content><strong>本节暂无快速理解摘要</strong>请直接阅读右侧正文。</div>');
    var rightBody = l2Html
      ? '<div class="ccv-page__body ccv-rich rich-content">' + rich(l2Html) + '</div>'
      : '<div class="ccv-page__empty-note"><strong>本节目前只有快速理解内容</strong>阅读左侧概念骨架后，可直接点击下方按钮进入针对性练习。</div>';
    var nodeStatsInfo = nodeStats(node.id);
    var chapterTitle = chapter ? chapter.title : (course.name || '课程');
    var leftHtml = '<section class="ccv-page ccv-page--left" aria-label="本节概览">' +
      '<div class="ccv-page__head"><span class="ccv-page__folio"><span class="ccv-page__stamp">№ ' + folioNum + '</span><span>本节概览</span></span><span class="ccv-page__chapter">' + esc(chapterTitle) + '</span></div>' +
      '<div class="ccv-page__scroll">' +
        '<h1 class="ccv-page__title">' + esc(node.title || '') + '</h1>' +
        '<div class="ccv-page__meta">' + statusChip(nodeStatus(node.id)) + '<span>约 ' + charCount + ' 字</span><span>阅读约 ' + minutes + ' 分钟</span><span>已作答 ' + nodeStatsInfo.attempted + ' / ' + nodeStatsInfo.questionCount + ' 题</span></div>' +
        '<p class="ccv-page__section-label">快速理解</p>' +
        leftBody +
        (goals.length ? '<div class="ccv-page__goals"><h3>学习目标</h3><ul>' + goals.map(function (goal) { return '<li>' + esc(goal) + '</li>'; }).join('') + '</ul></div>' : '') +
        '<div class="ccv-page__rels"><div><h4>前置知识</h4>' + readerRelationChips(detail, 'pre') + '</div><div><h4>后续知识</h4>' + readerRelationChips(detail, 'post') + '</div></div>' +
        freqHtml +
      '</div>' +
      '<div class="ccv-page__foot"><span>' + esc(course.name || '星途丛书') + '</span><span>P. ' + pageLeftNum + '</span></div>' +
    '</section>';
    var rightHtml = '<section class="ccv-page ccv-page--right" aria-label="深入学习">' +
      '<div class="ccv-page__head"><span class="ccv-page__folio"><span>深入学习</span></span><span class="ccv-page__chapter">' + esc(node.title || '') + '</span></div>' +
      '<div class="ccv-page__scroll">' +
        '<p class="ccv-page__section-label">推导 · 详解 · 示例</p>' +
        rightBody +
      '</div>' +
      '<div class="ccv-page__foot">' +
        '<div class="ccv-page__foot-actions">' +
          '<button type="button" class="ccv-page__mini-btn" data-ccv-read-node="' + (previous ? esc(previous.id) : '') + '"' + (previous ? '' : ' disabled') + '>← 上一节</button>' +
          '<button type="button" class="ccv-page__mini-btn ccv-page__mini-btn--primary" data-ccv-read-practice' + (practiceCount ? '' : ' disabled') + '>' + esc(practiceLabel + practiceCount + ' 题 →') + '</button>' +
          '<button type="button" class="ccv-page__mini-btn" data-ccv-read-node="' + (next ? esc(next.id) : '') + '"' + (next ? '' : ' disabled') + '>下一节 →</button>' +
        '</div>' +
        '<span>P. ' + pageRightNum + '</span>' +
      '</div>' +
    '</section>';
    return {
      leftHtml: leftHtml, rightHtml: rightHtml,
      folioNum: folioNum, totalNum: totalNum, progressPct: progressPct,
      chapterTitle: chapterTitle, courseName: course.name || '课程', nodeTitle: node.title || '',
      previous: previous, next: next,
      practiceCount: practiceCount, practiceLabel: practiceLabel,
      favOn: favOn, starAvailable: starAvailable
    };
  }
  function prefetchReaderNode(nodeId) {
    if (!nodeId || !S.mounted || !S.courseId) return;
    if (S.readerCache[nodeId] || S.readerPrefetching[nodeId]) return;
    var token = S.token, courseId = S.courseId;
    S.readerPrefetching[nodeId] = true;
    api('/api/learning/space/catalog/nodes/' + encodeURIComponent(nodeId)).then(function (value) {
      delete S.readerPrefetching[nodeId];
      if (token !== S.token || !S.mounted || S.courseId !== courseId) return;
      S.readerCache[nodeId] = value;
    }).catch(function () {
      delete S.readerPrefetching[nodeId];
    });
  }
  function prefetchAdjacentNodes(nodeId) {
    var leaves = allLeafNodes();
    var idx = -1;
    for (var i = 0; i < leaves.length; i += 1) { if (leaves[i].id === nodeId) { idx = i; break; } }
    if (idx < 0) return;
    if (leaves[idx + 1]) prefetchReaderNode(leaves[idx + 1].id);
    if (leaves[idx - 1]) prefetchReaderNode(leaves[idx - 1].id);
    if (leaves[idx + 2]) prefetchReaderNode(leaves[idx + 2].id);
  }
  function cancelSpreadFlip() {
    var session = S.readerFlipSession;
    if (!session) return;
    S.readerFlipSession = null;
    if (session.animations) session.animations.forEach(function (a) { try { a.cancel(); } catch (e) {} });
    if (session.cleanup) session.cleanup();
  }
  function parsePageNode(html) {
    var tpl = document.createElement('template');
    tpl.innerHTML = html;
    return tpl.content.firstElementChild;
  }
  function bindSpreadPageActions(container) {
    if (!container) return;
    container.querySelectorAll('[data-ccv-read-node]').forEach(function (button) {
      button.onclick = function () { var target = button.getAttribute('data-ccv-read-node'); if (target) openReader(target); };
    });
    container.querySelectorAll('[data-ccv-read-practice]').forEach(function (btn) {
      btn.onclick = function () { triggerReaderPractice(); };
    });
  }
  function triggerReaderPractice() {
    var node = S.readerDetail && S.readerDetail.node;
    if (!node) return;
    ensureQuestions().then(function () {
      if (S.tab !== 'read' || !S.readerDetail || !S.readerDetail.node || S.readerDetail.node.id !== node.id) return;
      var list = node.level === 0 ? questionsOfChapter(node.id) : (S.questions || []).filter(function (question) { return question.nodeId === node.id; });
      if (!list.length) { toast('本节暂无已发布题目。'); return; }
      C.openPractice(node.id, list[0].id);
    });
  }
  function cornerZonesHtml(model) {
    var prevId = model.previous ? esc(model.previous.id) : '';
    var nextId = model.next ? esc(model.next.id) : '';
    var prevTitle = model.previous ? '上一节：' + esc(model.previous.title) + '（点击或拖拽翻页）' : '';
    var nextTitle = model.next ? '下一节：' + esc(model.next.title) + '（点击或拖拽翻页）' : '';
    function one(pos, dir, id, title) {
      return '<button type="button" class="ccv-corner ccv-corner--' + pos + '" data-ccv-corner="' + dir + '" data-ccv-read-node="' + id + '"' +
        (id ? '' : ' disabled') + ' aria-label="' + title + '" title="' + title + '">' +
        '<span class="ccv-corner__peel" aria-hidden="true"></span>' +
        '<span class="ccv-corner__back" aria-hidden="true"></span>' +
      '</button>';
    }
    return one('tl', 'prev', prevId, prevTitle) +
      one('bl', 'prev', prevId, prevTitle) +
      one('tr', 'next', nextId, nextTitle) +
      one('br', 'next', nextId, nextTitle);
  }
  function buildCurlLeaf(dir, oldPageEl, newPageEl, spreadEl) {
    var STRIPS = 4;
    var sign = dir === 'next' ? -1 : 1;
    var curlRoot = document.createElement('div');
    curlRoot.className = 'ccv-curl-root ccv-curl-root--' + dir;
    curlRoot.setAttribute('aria-hidden', 'true');
    ['--reader-font-size', '--reader-line-height', '--reader-measure', '--reader-letter-spacing'].forEach(function (prop) {
      var val = spreadEl.style.getPropertyValue(prop);
      if (val) curlRoot.style.setProperty(prop, val);
    });

    var oldScroll = oldPageEl.querySelector('.ccv-page__scroll');
    var savedScrollTop = oldScroll ? oldScroll.scrollTop : 0;
    var strips = [];
    var frontShades = [];
    var backShades = [];
    var parent = curlRoot;

    for (var k = 0; k < STRIPS; k += 1) {
      var strip = document.createElement('div');
      strip.className = 'ccv-curl-strip';

      // Front slice of old page
      var frontFace = document.createElement('div');
      frontFace.className = 'ccv-curl-face ccv-curl-face--front';
      var frontSlice = document.createElement('div');
      frontSlice.className = 'ccv-curl-slice';
      var frontIdx = dir === 'next' ? k : (STRIPS - 1 - k);
      frontSlice.style.left = (-frontIdx * 100) + '%';
      var fClone = oldPageEl.cloneNode(true);
      var fScroll = fClone.querySelector('.ccv-page__scroll');
      if (fScroll) fScroll.scrollTop = savedScrollTop;
      frontSlice.appendChild(fClone);
      var frontShade = document.createElement('div');
      frontShade.className = 'ccv-curl-shade';
      frontFace.append(frontSlice, frontShade);

      // Back slice of new page (mirrored index so text reads left-to-right on flip)
      var backFace = document.createElement('div');
      backFace.className = 'ccv-curl-face ccv-curl-face--back';
      var backSlice = document.createElement('div');
      backSlice.className = 'ccv-curl-slice';
      var backIdx = dir === 'next' ? (STRIPS - 1 - k) : k;
      backSlice.style.left = (-backIdx * 100) + '%';
      var bClone = newPageEl.cloneNode(true);
      backSlice.appendChild(bClone);
      var backShade = document.createElement('div');
      backShade.className = 'ccv-curl-shade';
      backFace.append(backSlice, backShade);

      strip.append(frontFace, backFace);
      parent.appendChild(strip);
      strips.push(strip);
      frontShades.push(frontShade);
      backShades.push(backShade);
      parent = strip;
    }

    var castReveal = document.createElement('div');
    castReveal.className = 'ccv-flip-cast ccv-flip-cast--' + (dir === 'next' ? 'right' : 'left');
    var castLand = document.createElement('div');
    castLand.className = 'ccv-flip-cast ccv-flip-cast--' + (dir === 'next' ? 'left' : 'right');

    // Slight cascading bend per child strip (peaks at mid-turn sin(p*PI), flat at 0 and 1)
    var bendWeights = [0, 9, 13, 9];
    function applyProgress(rawP) {
      var p = Math.max(0, Math.min(1, rawP));
      var bend = Math.sin(p * Math.PI);
      for (var i = 0; i < STRIPS; i += 1) {
        if (i === 0) {
          strips[i].style.transform = 'rotateY(' + (sign * p * 180) + 'deg)';
        } else {
          strips[i].style.transform = 'rotateY(' + (sign * bend * bendWeights[i]) + 'deg)';
        }
        frontShades[i].style.opacity = String(Math.min(0.75, p * 0.62 + bend * (0.14 + i * 0.04)));
        backShades[i].style.opacity = String(Math.min(0.75, (1 - p) * 0.62 + bend * (0.14 + i * 0.04)));
      }
      castReveal.style.opacity = String(Math.max(0, (1 - p) * 0.56));
      castLand.style.opacity = String(Math.max(0, bend * 0.38));
    }

    applyProgress(0);
    return {
      root: curlRoot,
      castReveal: castReveal,
      castLand: castLand,
      applyProgress: applyProgress,
      remove: function () {
        curlRoot.remove();
        castReveal.remove();
        castLand.remove();
      }
    };
  }
  function animateCurlProgress(leafObj, fromP, toP, durationMs, onDone) {
    var startTime = performance.now();
    var rafId = 0;
    var cancelled = false;
    function ease(t) {
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    }
    function step(now) {
      if (cancelled) return;
      var t = durationMs > 0 ? Math.min(1, (now - startTime) / durationMs) : 1;
      leafObj.applyProgress(fromP + (toP - fromP) * ease(t));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else if (onDone) {
        onDone();
      }
    }
    rafId = requestAnimationFrame(step);
    return {
      cancel: function () {
        cancelled = true;
        if (rafId) cancelAnimationFrame(rafId);
      }
    };
  }
  function bindSpreadCorners() {
    if (!S.host) return;
    var inner = S.host.querySelector('[data-ccv-spread-inner]');
    if (!inner) return;
    inner.querySelectorAll('[data-ccv-corner]').forEach(function (corner) {
      var drag = null;
      corner.onpointerdown = function (event) {
        if (event.button !== 0 || corner.disabled) return;
        var dir = corner.getAttribute('data-ccv-corner');
        var targetId = corner.getAttribute('data-ccv-read-node');
        if (!dir || !targetId) return;
        if (root.innerWidth <= 960 || (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
          return;
        }
        event.preventDefault();
        try { corner.setPointerCapture(event.pointerId); } catch (e) {}
        drag = {
          id: event.pointerId,
          dir: dir,
          targetId: targetId,
          startX: event.clientX,
          lastX: event.clientX,
          lastTime: event.timeStamp,
          velocity: 0,
          active: false,
          progress: 0,
          session: null
        };
      };
      corner.onpointermove = function (event) {
        if (!drag || event.pointerId !== drag.id) return;
        var rawDx = drag.dir === 'next' ? (drag.startX - event.clientX) : (event.clientX - drag.startX);
        var dt = event.timeStamp - drag.lastTime;
        if (dt > 0) {
          var instDx = drag.dir === 'next' ? (drag.lastX - event.clientX) : (event.clientX - drag.lastX);
          drag.velocity = 0.65 * (instDx / dt) + 0.35 * drag.velocity;
          drag.lastX = event.clientX;
          drag.lastTime = event.timeStamp;
        }
        if (!drag.active) {
          if (Math.abs(event.clientX - drag.startX) < 8) return;
          if (!S.readerCache[drag.targetId]) {
            // Silently trigger prefetch; on pointerup we'll flip once fetched
            prefetchReaderNode(drag.targetId);
            return;
          }
          cancelSpreadFlip();
          var spread = S.host.querySelector('.ccv-spread');
          if (!spread) return;
          var oldLeft = spread.querySelector('.ccv-page--left');
          var oldRight = spread.querySelector('.ccv-page--right');
          if (!oldLeft || !oldRight) return;
          var nextDetail = S.readerCache[drag.targetId];
          var model = spreadModelFor(nextDetail);
          var newLeft = parsePageNode(model.leftHtml);
          var newRight = parsePageNode(model.rightHtml);
          bindSpreadPageActions(newLeft);
          bindSpreadPageActions(newRight);
          var oldPageEl = drag.dir === 'next' ? oldRight : oldLeft;
          var newBackEl = drag.dir === 'next' ? newLeft : newRight;
          var leafObj = buildCurlLeaf(drag.dir, oldPageEl, newBackEl, spread);
          var savedReveal = drag.dir === 'next' ? oldRight : oldLeft;
          if (drag.dir === 'next') oldRight.replaceWith(newRight);
          else oldLeft.replaceWith(newLeft);
          inner.classList.add('is-flipping');
          inner.append(leafObj.castReveal, leafObj.castLand, leafObj.root);
          drag.active = true;
          drag.session = {
            leafObj: leafObj, spread: spread, savedReveal: savedReveal,
            oldLeft: oldLeft, oldRight: oldRight,
            newLeft: newLeft, newRight: newRight,
            nextDetail: nextDetail, model: model, dir: drag.dir, targetId: drag.targetId
          };
        }
        var spreadW = Math.max(320, inner.getBoundingClientRect().width || 800);
        drag.progress = Math.max(0, Math.min(1, rawDx / (spreadW * 0.56)));
        drag.session.leafObj.applyProgress(drag.progress);
      };
      function finishDrag(event, cancelled) {
        if (!drag || event.pointerId !== drag.id) return;
        var d = drag;
        drag = null;
        if (!d.active) {
          if (!cancelled && event.type === 'pointerup') {
            openReader(d.targetId);
          }
          return;
        }
        var s = d.session;
        var shouldComplete = !cancelled && (d.progress > 0.3 || d.velocity > 0.35);
        var duration = Math.max(160, Math.min(460, Math.round((shouldComplete ? (1 - d.progress) : d.progress) * 480)));
        if (shouldComplete) {
          var node = nodeById()[d.targetId];
          S.readerNodeId = d.targetId;
          S.readerDetail = s.nextDetail;
          S.readerLoading = false;
          S.readerError = '';
          replaceUrl(courseUrl(S.courseId, '/read/' + encodeURIComponent(d.targetId)));
          if (node) rememberVisit({ course: S.courseId, courseName: S.course ? S.course.name : '', tab: 'read', chapterTitle: node.level === 0 ? node.title : chapterTitleOf(d.targetId), nodeTitle: node.title, node: d.targetId });
          updateSpreadChrome(s.model);
          var runner = null;
          var done = false;
          function commit() {
            if (done) return;
            done = true;
            if (runner) runner.cancel();
            s.leafObj.remove();
            inner.classList.remove('is-flipping');
            if (d.dir === 'next') {
              var curL = s.spread.querySelector('.ccv-page--left');
              if (curL && curL !== s.newLeft) curL.replaceWith(s.newLeft);
            } else {
              var curR = s.spread.querySelector('.ccv-page--right');
              if (curR && curR !== s.newRight) curR.replaceWith(s.newRight);
            }
            applyReaderPrefs();
            if (S.readerFlipSession === flipSession) S.readerFlipSession = null;
            prefetchAdjacentNodes(d.targetId);
          }
          var flipSession = { animations: [], cleanup: commit };
          runner = animateCurlProgress(s.leafObj, d.progress, 1, duration, commit);
          flipSession.animations = [runner];
          S.readerFlipSession = flipSession;
        } else {
          var backRunner = null;
          var reverted = false;
          function revert() {
            if (reverted) return;
            reverted = true;
            if (backRunner) backRunner.cancel();
            s.leafObj.remove();
            inner.classList.remove('is-flipping');
            if (d.dir === 'next') {
              var liveR = s.spread.querySelector('.ccv-page--right');
              if (liveR && liveR !== s.savedReveal) liveR.replaceWith(s.savedReveal);
            } else {
              var liveL = s.spread.querySelector('.ccv-page--left');
              if (liveL && liveL !== s.savedReveal) liveL.replaceWith(s.savedReveal);
            }
            applyReaderPrefs();
            if (S.readerFlipSession === revertSession) S.readerFlipSession = null;
          }
          var revertSession = { animations: [], cleanup: revert };
          backRunner = animateCurlProgress(s.leafObj, d.progress, 0, Math.max(150, duration), revert);
          revertSession.animations = [backRunner];
          S.readerFlipSession = revertSession;
        }
      }
      corner.onpointerup = function (e) { finishDrag(e, false); };
      corner.onpointercancel = function (e) { finishDrag(e, true); };
      corner.onlostpointercapture = function (e) { if (drag && e.pointerId === drag.id) finishDrag(e, true); };
      corner.onclick = function (e) {
        // Prevent synthetic click after pointerup already handled it
        if (e.detail > 0) e.preventDefault();
        else { var id = corner.getAttribute('data-ccv-read-node'); if (id) openReader(id); }
      };
    });
  }
  function updateSpreadChrome(model) {
    if (!S.host) return;
    var barInfo = S.host.querySelector('.ccv-reader-bar__info');
    if (barInfo) {
      barInfo.innerHTML = '<span>' + esc(model.courseName + (model.chapterTitle ? ' · ' + model.chapterTitle : '')) + '</span><span aria-hidden="true">/</span><strong>' + esc(model.nodeTitle) + '</strong>';
    }
    var bookTitle = document.querySelector('[data-book-title]');
    if (bookTitle && model.courseName) {
      bookTitle.textContent = model.courseName + (model.chapterTitle && model.chapterTitle !== model.courseName ? ' · ' + model.chapterTitle : '');
    }
    var ruler = S.host.querySelector('[data-ccv-spread-ruler]');
    if (ruler) ruler.textContent = 'NO. ' + model.folioNum + ' / ' + model.totalNum;
    var chapterEl = S.host.querySelector('[data-ccv-spread-chapter]');
    if (chapterEl) chapterEl.textContent = model.chapterTitle;
    var barEl = S.host.querySelector('[data-ccv-spread-bar]');
    if (barEl) barEl.style.width = model.progressPct + '%';
    var countEl = S.host.querySelector('[data-ccv-spread-count]');
    if (countEl) countEl.textContent = model.folioNum + ' / ' + model.totalNum;
    var prevBtn = S.host.querySelector('[data-ccv-book-prev]');
    if (prevBtn) {
      prevBtn.disabled = !model.previous;
      prevBtn.setAttribute('data-ccv-read-node', model.previous ? model.previous.id : '');
      prevBtn.setAttribute('aria-label', '上一节' + (model.previous ? '：' + model.previous.title : ''));
    }
    var nextBtn = S.host.querySelector('[data-ccv-book-next]');
    if (nextBtn) {
      nextBtn.disabled = !model.next;
      nextBtn.setAttribute('data-ccv-read-node', model.next ? model.next.id : '');
      nextBtn.setAttribute('aria-label', '下一节' + (model.next ? '：' + model.next.title : ''));
    }
    var practiceTab = S.host.querySelector('[data-ccv-book-tab-practice]');
    if (practiceTab) {
      practiceTab.disabled = !model.practiceCount;
      practiceTab.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">quiz</span>' + esc(model.practiceCount ? '练习 ' + model.practiceCount + ' 题' : '暂无配题');
    }
    var favBtn = S.host.querySelector('[data-ccv-read-fav]');
    if (favBtn) {
      favBtn.disabled = !model.starAvailable;
      favBtn.classList.toggle('is-on', model.favOn);
      favBtn.setAttribute('aria-pressed', String(model.favOn));
      favBtn.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">' + (model.favOn ? 'bookmark' : 'bookmark_border') + '</span>' + (model.favOn ? '已收藏' : '收藏');
    }
    S.host.querySelectorAll('[data-ccv-corner="prev"]').forEach(function (c) {
      c.disabled = !model.previous;
      c.setAttribute('data-ccv-read-node', model.previous ? model.previous.id : '');
      var lbl = model.previous ? '上一节：' + model.previous.title + '（点击或拖拽翻页）' : '';
      c.setAttribute('aria-label', lbl);
      c.title = lbl;
    });
    S.host.querySelectorAll('[data-ccv-corner="next"]').forEach(function (c) {
      c.disabled = !model.next;
      c.setAttribute('data-ccv-read-node', model.next ? model.next.id : '');
      var lbl = model.next ? '下一节：' + model.next.title + '（点击或拖拽翻页）' : '';
      c.setAttribute('aria-label', lbl);
      c.title = lbl;
    });
    S.host.querySelectorAll('.ccv-reader__toc-chapter,.ccv-reader__toc-node').forEach(function (btn) {
      var active = btn.getAttribute('data-ccv-read-node') === S.readerNodeId;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
    });
  }
  function flipSpreadTo(nextDetail, dir) {
    if (!S.host) return false;
    var stage = S.host.querySelector('.ccv-book-stage');
    var inner = S.host.querySelector('[data-ccv-spread-inner]');
    var spread = S.host.querySelector('.ccv-spread');
    if (!stage || !inner || !spread) return false;
    stage.classList.remove('is-fetching');
    cancelSpreadFlip();

    var model = spreadModelFor(nextDetail);
    var newLeft = parsePageNode(model.leftHtml);
    var newRight = parsePageNode(model.rightHtml);
    bindSpreadPageActions(newLeft);
    bindSpreadPageActions(newRight);

    var oldLeft = spread.querySelector('.ccv-page--left');
    var oldRight = spread.querySelector('.ccv-page--right');
    var spine = spread.querySelector('.ccv-spread__spine');

    var reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var narrow = root.innerWidth <= 960;
    if (!dir || reduced || narrow || !oldLeft || !oldRight || typeof Element.prototype.animate !== 'function') {
      if (oldLeft) oldLeft.replaceWith(newLeft);
      if (oldRight) oldRight.replaceWith(newRight);
      updateSpreadChrome(model);
      applyReaderPrefs();
      return true;
    }

    // 4-strip cascading soft-paper 3D curl leaf (GPU-composited at 60fps)
    var oldPageEl = dir === 'next' ? oldRight : oldLeft;
    var newBackEl = dir === 'next' ? newLeft : newRight;
    var leafObj = buildCurlLeaf(dir, oldPageEl, newBackEl, spread);

    // Immediately swap the page revealed underneath the turning leaf
    if (dir === 'next') {
      oldRight.replaceWith(newRight);
    } else {
      oldLeft.replaceWith(newLeft);
    }

    inner.classList.add('is-flipping');
    inner.append(leafObj.castReveal, leafObj.castLand, leafObj.root);
    updateSpreadChrome(model);
    applyReaderPrefs();

    var committed = false;
    var runner = null;
    function cleanup() {
      if (committed) return;
      committed = true;
      if (runner) runner.cancel();
      leafObj.remove();
      inner.classList.remove('is-flipping');
      var curSpread = S.host && S.host.querySelector('.ccv-spread');
      if (curSpread) {
        if (dir === 'next') {
          var liveLeft = curSpread.querySelector('.ccv-page--left');
          if (liveLeft && liveLeft !== newLeft) liveLeft.replaceWith(newLeft);
        } else {
          var liveRight = curSpread.querySelector('.ccv-page--right');
          if (liveRight && liveRight !== newRight) liveRight.replaceWith(newRight);
        }
        if (spine && !spine.parentNode) curSpread.appendChild(spine);
        applyReaderPrefs();
      }
      if (S.readerFlipSession === session) S.readerFlipSession = null;
    }

    var session = { animations: [], cleanup: cleanup };
    runner = animateCurlProgress(leafObj, 0, 1, 560, cleanup);
    session.animations = [runner];
    S.readerFlipSession = session;
    return true;
  }
  function loadReaderNode() {
    if (!S.mounted || S.tab !== 'read' || !S.course) return;
    var id = S.readerNodeId;
    var nodes = nodeById();
    if (!id || !nodes[id]) {
      var recommendation = recommendNode();
      var fallback = recommendation && recommendation.node ? recommendation.node.id : (allLeafNodes()[0] ? allLeafNodes()[0].id : '');
      if (!fallback) {
        if (S.readerError !== '当前课程暂无可阅读的知识点。') { S.readerLoading = false; S.readerDetail = null; S.readerError = '当前课程暂无可阅读的知识点。'; C.renderCourse(); }
        return;
      }
      S.readerNodeId = fallback; S.readerDetail = S.readerCache[fallback] || null; S.readerError = ''; S.readerLoading = false;
      replaceUrl(courseUrl(S.courseId, '/read/' + encodeURIComponent(fallback)));
      C.renderCourse();
      return;
    }
    if (S.readerCache[id] && (!S.readerDetail || !S.readerDetail.node || S.readerDetail.node.id !== id)) {
      S.readerDetail = S.readerCache[id];
      S.readerLoading = false; S.readerError = '';
      C.renderCourse();
      prefetchAdjacentNodes(id);
      return;
    }
    if (S.readerDetail && S.readerDetail.node && S.readerDetail.node.id === id) {
      prefetchAdjacentNodes(id);
      return;
    }
    if (S.readerLoading) return;
    var token = S.token, courseId = S.courseId;
    S.readerLoading = true; S.readerError = '';
    api('/api/learning/space/catalog/nodes/' + encodeURIComponent(id)).then(function (value) {
      if (token !== S.token || !S.mounted || S.courseId !== courseId) return;
      S.readerCache[id] = value;
      if (S.tab !== 'read' || S.readerNodeId !== id) return;
      S.readerDetail = value; S.readerLoading = false; S.readerError = '';
      C.renderCourse();
      prefetchAdjacentNodes(id);
    }).catch(function (error) {
      if (token !== S.token || !S.mounted || S.tab !== 'read' || S.courseId !== courseId || S.readerNodeId !== id) return;
      S.readerLoading = false; S.readerError = error.message || '文章读取失败';
      C.renderCourse();
    });
  }
  function openReader(nodeId) {
    var node = nodeById()[nodeId];
    if (!node) { toast('该知识点不在当前课程图谱中。'); return; }
    if (S.tab === 'read' && S.readerNodeId === nodeId && S.readerDetail && S.readerDetail.node && S.readerDetail.node.id === nodeId) {
      if (S.readerDrawer) { S.readerDrawer = ''; C.renderCourse(); }
      return;
    }
    var inSpread = S.tab === 'read' && (S.readerMode || readReaderMode()) === 'spread' && S.host && !!S.host.querySelector('[data-ccv-spread-inner]');
    var prevId = S.tab === 'read' ? S.readerNodeId : '';
    if (S.tab && S.tab !== 'read') rememberBookBack('read');
    var dir = '';
    if (prevId && (S.readerMode || readReaderMode()) === 'spread') {
      var leaves = allLeafNodes();
      var fromIdx = -1, toIdx = -1;
      for (var i = 0; i < leaves.length; i += 1) {
        if (leaves[i].id === prevId) fromIdx = i;
        if (leaves[i].id === nodeId) toIdx = i;
      }
      if (fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx) dir = toIdx > fromIdx ? 'next' : 'prev';
    }
    C.closeNodeModal(true);
    S.tab = 'read'; S.readerNodeId = nodeId; S.readerError = '';
    S.readerDrawer = ''; S.readerSources = null; S.readerSourcesLoading = false; S.readerSourcesNodeId = '';
    S.currentQuestionId = ''; S.attempt = null; S.questionDetail = null; S.questionError = ''; S.submitError = '';
    replaceUrl(courseUrl(S.courseId, '/read/' + encodeURIComponent(nodeId)));
    rememberVisit({ course: S.courseId, courseName: S.course ? S.course.name : '', tab: 'read', chapterTitle: node.level === 0 ? node.title : chapterTitleOf(nodeId), nodeTitle: node.title, node: nodeId });

    // Instant zero-flash flip when already inside the spread book and target is cached!
    if (inSpread && S.readerCache[nodeId]) {
      S.readerDetail = S.readerCache[nodeId];
      S.readerLoading = false;
      flipSpreadTo(S.readerDetail, dir);
      prefetchAdjacentNodes(nodeId);
      return;
    }

    // Keep the current spread visible with a tiny status pill while fetching an uncached node!
    if (inSpread) {
      var stage = S.host.querySelector('.ccv-book-stage');
      if (stage) stage.classList.add('is-fetching');
      var token = S.token, courseId = S.courseId;
      S.readerLoading = true;
      api('/api/learning/space/catalog/nodes/' + encodeURIComponent(nodeId)).then(function (value) {
        if (token !== S.token || !S.mounted || S.courseId !== courseId) return;
        S.readerCache[nodeId] = value;
        if (S.tab !== 'read' || S.readerNodeId !== nodeId) return;
        S.readerDetail = value; S.readerLoading = false; S.readerError = '';
        if (!flipSpreadTo(value, dir)) C.renderCourse();
        prefetchAdjacentNodes(nodeId);
      }).catch(function (error) {
        if (token !== S.token || !S.mounted || S.tab !== 'read' || S.courseId !== courseId || S.readerNodeId !== nodeId) return;
        S.readerLoading = false;
        if (stage) stage.classList.remove('is-fetching');
        toast('章节读取失败：' + (error.message || '请稍后重试'));
      });
      return;
    }

    S.readerDetail = S.readerCache[nodeId] || null;
    S.readerLoading = false;
    S.readerTurnDir = ''; S.readerTurnPending = dir;
    if (S.readerTurnTimer) { clearTimeout(S.readerTurnTimer); S.readerTurnTimer = 0; }
    C.resetShelfTransient();
    C.renderCourse();
  }
  function clearBookHeaderControls() {
    var slot = document.querySelector('[data-book-header-controls]');
    if (slot) slot.innerHTML = '';
  }
  function bookBackKey(destTab) {
    return 'xingtu-book-back:' + (S.courseId || '') + ':' + (destTab || '');
  }
  function rememberBookBack(destTab) {
    if (!root.XingtuBookPage || !S.courseId || !destTab) return;
    var labelMap = { overview: '返回课程', read: '返回阅读', graph: '返回星轨', practice: '返回练习' };
    var label = labelMap[S.tab] || '返回课程';
    var href = root.location.href;
    if (S.tab === 'overview') href = bookUrl(S.courseId, '');
    try {
      sessionStorage.setItem(bookBackKey(destTab), JSON.stringify({ label: label, href: href }));
    } catch (e) {}
  }
  function clearBookBackLink() {
    var link = document.querySelector('[data-book-back]');
    if (!link) return;
    link.textContent = '返回书架';
    link.setAttribute('href', './#space/learn');
  }
  function syncBookBackLink() {
    var link = document.querySelector('[data-book-back]');
    if (!link || !root.XingtuBookPage) return;
    if (!S.courseId || !S.tab || S.tab === 'overview') {
      clearBookBackLink();
      return;
    }
    var defaultHref = bookUrl(S.courseId, '');
    var label = '返回课程';
    var href = defaultHref;
    try {
      var saved = JSON.parse(sessionStorage.getItem(bookBackKey(S.tab)) || 'null');
      if (saved && saved.href && saved.label) {
        // Avoid looping back to the same tab we are already on
        var curHash = (root.location.hash || '').split('/');
        var savedHash = '';
        try { savedHash = (new URL(saved.href, root.location.href).hash || '').split('/')[3] || 'overview'; } catch (e) {}
        if (savedHash !== (curHash[3] || 'overview')) {
          label = saved.label;
          href = saved.href;
        }
      }
    } catch (e) {}
    link.textContent = label;
    link.setAttribute('href', href);
  }
  function syncBookHeaderTitle() {
    var titleEl = document.querySelector('[data-book-title]');
    if (!titleEl || !S.course) return;
    var node = S.tab === 'read' && S.readerDetail && S.readerDetail.node;
    var chapterTitle = node ? (node.level === 0 ? node.title : chapterTitleOf(node.id)) : '';
    titleEl.textContent = (S.course.name || '课程') + (chapterTitle && chapterTitle !== S.course.name ? ' · ' + chapterTitle : '');
  }
  function syncBookHeaderControls() {
    var slot = document.querySelector('[data-book-header-controls]');
    if (!slot) return;
    var mode = S.readerMode || readReaderMode();
    if (S.tab !== 'read' || mode !== 'spread' || !S.readerDetail || !S.readerDetail.node) {
      slot.innerHTML = '';
      return;
    }
    var paper = effectiveReaderPaper();
    slot.innerHTML = readerSegsMarkup('spread', paper);
    bindReaderSegs(slot);
  }
  function bindReader() {
    detachReaderKeydown();
    if (!S.host) return;
    if (S.tab !== 'read') { clearBookHeaderControls(); return; }
    syncBookHeaderTitle();
    syncBookHeaderControls();
    S.host.querySelectorAll('[data-ccv-read-node]').forEach(function (button) {
      if (button.hasAttribute('data-ccv-corner')) return;
      button.onclick = function () { var target = button.getAttribute('data-ccv-read-node'); if (target) openReader(target); };
    });
    bindSpreadCorners();
    bindReaderSegs(S.host);
    S.host.querySelectorAll('[data-ccv-read-drawer]').forEach(function (button) {
      button.onclick = function () {
        var target = button.getAttribute('data-ccv-read-drawer') || '';
        S.readerDrawer = S.readerDrawer === target ? '' : target;
        if (S.readerDrawer === 'refs' && S.readerDetail && S.readerDetail.node) {
          loadReaderSources(S.readerDetail.node.id);
        } else {
          C.renderCourse();
        }
      };
    });
    S.host.querySelectorAll('[data-ccv-drawer-close]').forEach(function (el) {
      el.onclick = function () { S.readerDrawer = ''; C.renderCourse(); };
    });
    var favButton = S.host.querySelector('[data-ccv-read-fav]');
    if (favButton) favButton.onclick = function () { toggleReaderFavorite(); };
    var retry = S.host.querySelector('[data-ccv-reader-retry]');
    if (retry) retry.onclick = function () { S.readerDetail = null; S.readerError = ''; S.readerLoading = false; C.renderCourse(); };
    S.host.querySelectorAll('[data-ccv-reader-setting]').forEach(function (input) {
      input.oninput = function () {
        var prefs = S.readerPrefs || readReaderPrefs();
        var key = input.getAttribute('data-ccv-reader-setting');
        if (key === 'font') prefs.font = clampReaderSetting(input.value, 14, 22, 16, 0);
        else if (key === 'line') prefs.line = clampReaderSetting(input.value, 1.5, 2.2, 1.8, 1);
        else if (key === 'measure') prefs.measure = clampReaderSetting(input.value, 30, 40, 37, 0);
        else if (key === 'spacing') prefs.spacing = clampReaderSetting(input.value, -0.02, 0.1, 0, 2);
        S.readerPrefs = prefs;
        saveReaderPrefs(prefs);
        applyReaderPrefs();
      };
    });
    var reset = S.host.querySelector('[data-ccv-reader-reset]');
    if (reset) reset.onclick = function () {
      S.readerPrefs = { font: 16, line: 1.8, measure: 37, spacing: 0 };
      saveReaderPrefs(S.readerPrefs);
      C.renderCourse();
    };
    var practiceButton = S.host.querySelectorAll('[data-ccv-read-practice]');
    practiceButton.forEach(function (btn) {
      btn.onclick = function () { triggerReaderPractice(); };
    });
    S.readerKeydown = function (event) {
      if (!S.mounted || S.tab !== 'read' || S.nodeModal) return;
      var tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (event.target && event.target.isContentEditable)) return;
      if (event.key === 'Escape' && S.readerDrawer) {
        event.preventDefault();
        S.readerDrawer = '';
        C.renderCourse();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if ((S.readerMode || readReaderMode()) !== 'spread') return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        var leaves = allLeafNodes();
        var current = S.readerNodeId;
        var idx = -1;
        for (var i = 0; i < leaves.length; i += 1) { if (leaves[i].id === current) { idx = i; break; } }
        var target = event.key === 'ArrowLeft' ? (idx > 0 ? leaves[idx - 1] : null) : (idx >= 0 && idx < leaves.length - 1 ? leaves[idx + 1] : null);
        if (target) {
          event.preventDefault();
          openReader(target.id);
        }
      }
    };
    document.addEventListener('keydown', S.readerKeydown);
    applyReaderPrefs();
  }


    return { applyReaderPrefs: applyReaderPrefs, bindReader: bindReader, cancelSpreadFlip: cancelSpreadFlip, clearBookHeaderControls: clearBookHeaderControls, clearBookBackLink: clearBookBackLink, detachReaderKeydown: detachReaderKeydown, loadReaderNode: loadReaderNode, openReader: openReader, readReaderMode: readReaderMode, readReaderPaper: readReaderPaper, readReaderPrefs: readReaderPrefs, readerMarkup: readerMarkup, rememberBookBack: rememberBookBack, syncBookBackLink: syncBookBackLink, syncBookHeaderTitle: syncBookHeaderTitle, syncBookHeaderControls: syncBookHeaderControls };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
