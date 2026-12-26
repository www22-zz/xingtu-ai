/* 星途 · 408 考研中心 · 历年真题子模块 */
(function (root) {
  'use strict';
  root.__XingtuExam408Past = function (ctx) {
    var rt = ctx.rt, ROUTES = ctx.ROUTES, SUBJECTS = ctx.SUBJECTS, api = ctx.api, apiGet = ctx.apiGet, chip = ctx.chip, emptyState = ctx.emptyState, escapeHtml = ctx.escapeHtml, fmtClock = ctx.fmtClock, fmtDateTime = ctx.fmtDateTime, guard = ctx.guard, inlineText = ctx.inlineText, linkButton = ctx.linkButton, number = ctx.number, openReportRoute = ctx.openReportRoute, pad2 = ctx.pad2, pageHead = ctx.pageHead, pct = ctx.pct, postJson = ctx.postJson, progressBar = ctx.progressBar, proseHtml = ctx.proseHtml, renderFailure = ctx.renderFailure, replaceHash = ctx.replaceHash, setLoading = ctx.setLoading, toast = ctx.toast, typeLabel = ctx.typeLabel, uuid = ctx.uuid;

  /* ------------------------------------------------------------ 2. 历年真题 */
  var PAST_PAPERS = '/api/learning/space/catalog/past-papers';
  function pastRoute(year, view, id) {
    return ROUTES.years + '/' + encodeURIComponent(year) + (view ? '/' + view : '') + (id ? '/' + encodeURIComponent(id) : '');
  }
  function examListRoute(paper) {
    return paper.mode === 'past_exam' ? ROUTES.pastRecords : ROUTES.papers;
  }
  function reportRoute(paper) {
    return paper.mode === 'past_exam' ? pastRoute(paper.exam_year, 'review', paper.id) :
      '#space/exam408/report/' + encodeURIComponent(paper.id);
  }
  // Paint the distant stars once. Only the few foreground stars twinkle via CSS.
  function paintPastSky(canvas) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var seed = 408;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    function glow(x, y, size, color) {
      var light = ctx.createRadialGradient(x, y, 0, x, y, size);
      light.addColorStop(0, color);
      light.addColorStop(1, 'transparent');
      ctx.fillStyle = light;
      ctx.fillRect(x - size, y - size, size * 2, size * 2);
    }
    var colors = ['#fff', '#ccc', '#eee', '#ddd'];
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 2300; i++) {
      var x = random() * canvas.width;
      var y = random() * canvas.height;
      // Concentrate fine dust along a curved band that crosses the top of the fan.
      var dust = i < 1250;
      if (dust) {
        y = 420 - x * .19 + 85 * Math.cos(x / 245) + (random() + random() - 1) * 220;
        if (i < 145) glow(x, y, 36 + random() * 120, '#ffffff05');
      }
      var radius = dust ? .35 + random() * .65 : .5 + Math.pow(random(), 5) * 1.65;
      if (radius > 1.8) glow(x, y, 12, '#ffffff48');
      ctx.globalAlpha = (dust ? .16 : .35) + random() * .54;
      ctx.fillStyle = colors[Math.floor(random() * colors.length)];
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function openYearsRoute(initialYear) {
    rt.currentRetry = function () { openYearsRoute(initialYear); };
    var token = ++rt.seq;
    setLoading('正在读取历年真题…');
    apiGet(PAST_PAPERS).then(function (value) {
      if (!guard(token)) return;
      var years = Array.from(new Set(value.papers.filter(function (item) {
        return item.questionCount && /^\d{4}$/.test(item.year);
      }).map(function (item) { return Number(item.year); }))).sort(function (a, b) { return a - b; });
      var sub = years.length ? years[0] + ' — ' + years[years.length - 1] + ' 年 · 共 ' + years.length + ' 套试卷' : '暂无真题';
      var sheets = [
        { key: 'train', icon: 'timer', title: '整套练习', code: 'FULL EXAM', description: '按考试时间完成整张试卷' },
        { key: 'practice', icon: 'edit_note', title: '逐题查看', code: 'BY QUESTION', description: '按科目和题号选题作答' },
        { key: 'history', icon: 'history', title: '做题记录', code: 'ARCHIVE LOG', description: '继续做题或回顾已交试卷' }
      ];
      var tabs = sheets.map(function (sheet, index) {
        return `<button type="button" data-e4-select="${sheet.key}">${pad2(index + 1)} ${sheet.title}</button>`;
      }).join('');
      var range = years.length ? years[0] + ' — ' + years[years.length - 1] : '';
      rt.target.innerHTML = `<div class="e4-root e4-past-hub e4-archive">
        ${pageHead({ title: '历年真题', sub: sub, actions: tabs + '<a class="e4-drill-hub-back" href="' + ROUTES.home + '"><span aria-hidden="true">←</span> 备考中心</a>' })}
        <section class="e4-desk" aria-label="真题练习方式">
          <div class="e4-sky" aria-hidden="true">
            <canvas width="2000" height="1000"></canvas>
            <i></i><i></i><i></i><i></i><i></i><i></i>
          </div>
          <div class="e4-archive-stamp">408 ARCHIVE · ${range}</div>
          <div class="e4-past-menu">${sheets.map(function (sheet, index) {
            var action = '进入' + sheet.title + '<span class="material-symbols-outlined" aria-hidden="true">arrow_forward</span>';
            return `<article class="e4-fan-sheet" data-sheet="${sheet.key}">
              <button type="button" class="e4-sheet-face" data-e4-select="${sheet.key}" aria-label="抽出${sheet.title}">
                <span class="e4-sheet-top">SHEET ${pad2(index + 1)} · ${sheet.code}
                  <span class="material-symbols-outlined" aria-hidden="true">${sheet.icon}</span>
                </span>
                <strong>${sheet.title}</strong>
                <span class="e4-sheet-desc">${sheet.description}</span>
                <span class="e4-sheet-stats"></span>
              </button>
              ${sheet.key === 'history' ? `<a class="e4-sheet-enter" href="${ROUTES.pastRecords}">${action}</a>` :
                `<button type="button" class="e4-sheet-enter" data-e4-picker="${sheet.key}" aria-haspopup="dialog"${years.length ? '' : ' disabled'}>${action}</button>`}
            </article>`;
          }).join('')}</div>
        </section></div>`;

      var desk = rt.target.querySelector('.e4-desk');
      paintPastSky(desk.querySelector('.e4-sky canvas'));
      var controls = rt.target.querySelectorAll('[data-e4-select]');
      function selectSheet(key) {
        desk.dataset.active = key;
        controls.forEach(function (control) {
          control.setAttribute('aria-pressed', String(control.dataset.e4Select === key));
        });
      }
      controls.forEach(function (control) {
        control.onclick = function () { selectSheet(control.dataset.e4Select); };
      });
      selectSheet('practice');
      desk.querySelectorAll('[data-e4-picker]').forEach(function (button) {
        button.onclick = function () {
          openPastPicker(years, button.dataset.e4Picker, null, button.closest('.e4-fan-sheet'));
          selectSheet(button.dataset.e4Picker);
        };
      });

      function showStats(key, entries) {
        desk.querySelector('[data-sheet="' + key + '"] .e4-sheet-stats').innerHTML = entries.map(function (entry) {
          return `<span>${entry[0]}<b>${escapeHtml(entry[1])}</b></span>`;
        }).join('');
      }
      function paperValue(field, unit) {
        var values = new Set(value.papers.filter(function (paper) { return paper.questionCount; })
          .map(function (paper) { return number(paper[field]); }));
        var first = values.values().next().value;
        return values.size === 1 && first ? first + unit : '以试卷为准';
      }
      showStats('train', [['模拟限时', paperValue('durationMinutes', ' MIN')], ['试卷总分', paperValue('totalScore', ' PTS')],
        ['覆盖年份', years.length + ' 套真题']]);
      showStats('practice', [['四大科目', 'DS / CO / OS / CN'], ['题型筛选', '选择 + 综合应用'], ['作答方式', '逐题提交']]);
      apiGet(PAST_PAPERS + '/records').then(function (data) {
        if (!guard(token)) return;
        var active = data.records.find(function (row) { return row.status === 'running' && !row.expired; });
        var done = data.records.filter(function (row) { return row.status === 'submitted'; });
        var graded = done.filter(function (row) { return row.score != null && !row.pendingPoints; }).slice(0, 5);
        var sum = graded.reduce(function (total, row) { return total + number(row.score); }, 0);
        showStats('history', [['最近进行', active ? active.year + ' 年真题' : '暂无'],
          ['已交试卷', done.length + ' 次'], ['近期均分', graded.length ? Math.round(sum / graded.length) + ' 分' : '—']]);
      }).catch(function () {
        if (guard(token)) showStats('history', [['记录概览', '暂时无法读取']]);
      });
      if (initialYear) {
        replaceHash(ROUTES.years.slice(1));
        if (years.includes(Number(initialYear))) openPastPicker(years, 'year', initialYear);
      }
    }).catch(function (error) { if (guard(token)) renderFailure(error.message); });
  }

  function pastAction(icon, title) {
    return `<span class="material-symbols-outlined" aria-hidden="true">${icon}</span>
      <strong>${title}</strong><span class="material-symbols-outlined" aria-hidden="true">arrow_forward</span>`;
  }
  // Measure the actual fan position, including hover and any unfinished sheet movement.
  function pickerOrigin(sheet, dialog) {
    var from = sheet.getBoundingClientRect();
    var to = dialog.getBoundingClientRect();
    var dx = from.left + from.width / 2 - to.left - to.width / 2;
    var dy = from.top + from.height / 2 - to.top - to.height / 2;
    var matrix = new DOMMatrixReadOnly(getComputedStyle(sheet).transform);
    var angle = Math.atan2(matrix.b, matrix.a);
    var scale = .72 * Math.min(from.width / to.width, from.height / to.height, 1);
    return { transform: `translate(${dx}px, ${dy}px) rotate(${angle}rad) scale(${scale})`, opacity: 0 };
  }

  function openPastPicker(years, mode, year, sheet) {
    var token = rt.seq;
    var dialog = document.createElement('dialog');
    var title = year ? year + ' 年真题' : mode === 'train' ? '整套练习' : '逐题查看';
    dialog.className = 'e4-past-picker';
    dialog.setAttribute('aria-labelledby', 'e4-picker-title');
    var choices = year ? `<div class="e4-past-actions">
      <button type="button" data-e4-start-past="${year}">${pastAction('timer', '整套练习')}</button>
      <a href="${pastRoute(year, 'practice')}">${pastAction('edit_note', '逐题查看')}</a></div>` :
      `<div class="e4-picker-years">${years.slice().reverse().map(function (value) {
        return mode === 'train' ? `<button type="button" data-e4-start-past="${value}">${value} 年</button>` :
          `<a href="${pastRoute(value, 'practice')}">${value} 年</a>`;
      }).join('')}</div>`;
    dialog.innerHTML = `<header><h2 id="e4-picker-title">${title}</h2>
      <button type="button" data-e4-picker-close aria-label="关闭"><span class="material-symbols-outlined" aria-hidden="true">close</span></button></header>
      ${year ? '' : '<p>选择试卷年份</p>'}${choices}
      <div role="status"></div>`;
    rt.target.querySelector('.e4-past-hub').appendChild(dialog);
    var status = dialog.querySelector('[role="status"]');
    var close = dialog.querySelector('[data-e4-picker-close]');
    var opening;
    function motionEnabled() {
      return sheet && sheet.isConnected && dialog.animate && root.DOMMatrixReadOnly &&
        document.documentElement.dataset.motion !== 'reduce' && !root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    function dismiss() {
      if (close.disabled) return;
      if (!opening || !motionEnabled()) { dialog.close(); return; }
      close.disabled = true;
      dialog.querySelector('.e4-picker-years').inert = true;
      var style = getComputedStyle(dialog);
      var current = { transform: style.transform, opacity: style.opacity };
      opening.cancel();
      dialog.classList.add('is-closing');
      var closing = dialog.animate([current, pickerOrigin(sheet, dialog)], {
        duration: 225, easing: 'cubic-bezier(.45, 0, .75, .38)', fill: 'forwards'
      });
      closing.onfinish = function () { dialog.close(); };
    }
    close.onclick = dismiss;
    dialog.onclose = function () { dialog.remove(); };
    dialog.oncancel = function (event) { event.preventDefault(); dismiss(); };
    dialog.querySelectorAll('a').forEach(function (link) {
      link.onclick = function () { dialog.close(); };
    });
    dialog.querySelectorAll('[data-e4-start-past]').forEach(function (button) {
      button.onclick = async function () {
        var selectedYear = button.dataset.e4StartPast;
        var path = PAST_PAPERS + '/' + selectedYear;
        var options = dialog.querySelector('.e4-picker-years, .e4-past-actions');
        if (close.disabled) return;
        options.inert = true;
        close.disabled = true;
        status.textContent = '正在打开 ' + selectedYear + ' 年真题…';
        try {
          var history = await apiGet(path + '/records');
          if (!guard(token)) return;
          var active = history.records.find(function (row) { return row.status === 'running' && !row.expired; });
          var paper = active || (await postJson(path + '/start', {})).paper;
          if (!guard(token)) return;
          dialog.close();
          location.hash = pastRoute(selectedYear, 'train', paper.id);
        } catch (error) {
          if (!guard(token)) return;
          status.textContent = '试卷打开失败，请重试。';
          options.inert = false;
          close.disabled = false;
          button.focus();
        }
      };
    });
    if (sheet) dialog.style.setProperty('--binding', getComputedStyle(sheet).getPropertyValue('--binding'));
    dialog.showModal();
    if (motionEnabled()) {
      opening = dialog.animate([
        { ...pickerOrigin(sheet, dialog), easing: 'cubic-bezier(.2, .72, .24, 1)' },
        { opacity: 1, offset: .35 },
        { transform: 'translate(0, -4px) rotate(0rad) scale(1.016)', offset: .76, easing: 'ease-in-out' },
        { transform: 'none', opacity: 1 }
      ], { duration: 435 });
    }
  }

  function trashIcon() {
    return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 6h18M9 6V3h6v3M5.5 6l1 13a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2l1-13M10 10v7m4-7v7"/>
    </svg>`;
  }

  function openPastRecords() {
    rt.currentRetry = openPastRecords;
    var token = ++rt.seq;
    setLoading('正在读取做题记录…');
    apiGet(PAST_PAPERS + '/records').then(function (value) {
      if (!guard(token)) return;
      var rows = value.records.map(function (row) {
        var done = row.status === 'submitted';
        var score = row.score == null ? '暂无成绩' : number(row.score) + ' / ' + number(row.totalScore) + ' 分';
        if (row.pendingPoints) score += ' · 待评 ' + number(row.pendingPoints) + ' 分';
        var label = done ? '试题回顾' : row.expired ? '去交卷' : '继续做题';
        var duration = done && row.secondsUsed != null ? '<small>用时 ' + fmtClock(row.secondsUsed) + '</small>' : '';
        return `<li><a href="${pastRoute(row.year, done ? 'review' : 'train', row.id)}">
          <strong>${escapeHtml(row.year)} 年真题</strong>
          <time>${escapeHtml(fmtDateTime(row.date))}${duration}</time>
          ${chip(done ? '已完成' : row.expired ? '已到时' : '进行中', done ? 'ok' : 'warn')}
          <span class="e4-past-score">${done ? score : '—'}</span>
          <span class="e4-past-go">${label}<span class="material-symbols-outlined" aria-hidden="true">chevron_right</span></span>
        </a><button type="button" class="e4-trash" data-e4-record-delete title="删除记录"
          aria-label="删除 ${escapeHtml(row.year)} 年真题 ${escapeHtml(fmtDateTime(row.date))} 的记录">${trashIcon()}</button></li>`;
      }).join('');
      rt.target.innerHTML = `<div class="e4-root e4-past-hub e4-past-history">
        ${pageHead({ title: '做题记录', back: { href: ROUTES.years, label: '返回历年真题' } })}
        <section class="e4-panel e4-records" aria-label="整套练习记录">
          ${rows ? `<div class="e4-record-head"><span>真题年份</span><span>做题时间</span><span>状态</span><span>成绩</span><span>操作</span></div>
            <ol>${rows}</ol>` : emptyState('history', '暂无整套练习记录', '开始整套练习后，可以在这里继续做题或回顾试卷。', linkButton(ROUTES.years, '选择试卷'))}
        </section></div>`;
      rt.target.querySelectorAll('[data-e4-record-delete]').forEach(function (button, index) {
        var row = value.records[index];
        button.onclick = async function () {
          var message = '删除 ' + row.year + ' 年真题在 ' + fmtDateTime(row.date) + ' 的做题记录？';
          if (row.status === 'running') message += '删除后将无法继续本次作答。';
          if (!root.confirm(message)) return;
          var item = button.closest('li');
          item.inert = true;
          try {
            await api(PAST_PAPERS + '/records/' + encodeURIComponent(row.id), { method: 'DELETE' });
            if (!guard(token)) return;
            var next = item.nextElementSibling || item.previousElementSibling;
            item.remove();
            if (next) next.querySelector('a').focus({ preventScroll: true });
            else openPastRecords();
          } catch (error) {
            if (!guard(token)) return;
            item.inert = false;
            button.focus();
            toast('删除记录失败，请重试');
          }
        };
      });
    }).catch(function (error) { if (guard(token)) renderFailure(error.message); });
  }

  function openYearRoute(year, view, id) {
    if (!/^\d{4}$/.test(year)) { openYearsRoute(); return; }
    if (view === 'train' && id) { ctx.openPaperRoute(id, year); return; }
    if (view === 'review' && id) { openReportRoute(id, year); return; }
    if (view !== 'practice') { openYearsRoute(year); return; }
    rt.currentRetry = function () { openYearRoute(year, view); };
    var token = ++rt.seq;
    var path = PAST_PAPERS + '/' + year;
    setLoading('正在读取 ' + year + ' 年真题…');
    Promise.all([apiGet(path + '/records'), apiGet(path)]).then(function (values) {
      if (guard(token)) renderPastPractice(year, values[1].questions, new Set(values[0].practicedIds));
    }).catch(function (error) { if (guard(token)) renderFailure(error.message); });
  }
  function rangeLabel(entries) {
    var positions = entries.map(function (entry) { return number(entry.number); }).filter(Boolean).sort(function (a, b) { return a - b; });
    if (!positions.length) return '';
    var groups = [], start = positions[0], prev = positions[0];
    for (var i = 1; i < positions.length; i += 1) {
      if (positions[i] === prev + 1) { prev = positions[i]; continue; }
      groups.push(start === prev ? String(start) : start + '–' + prev);
      start = prev = positions[i];
    }
    groups.push(start === prev ? String(start) : start + '–' + prev);
    return groups.join('、');
  }
  function renderPastPractice(year, questions, practiced) {
    var groups = SUBJECTS.map(function (subject) {
      return questions.filter(function (item) { return item.body.subject === subject.name; });
    });
    var selected = Math.max(0, groups.findIndex(function (group) { return group.length > 0; }));
    var current = groups[selected][0], openType = '', expanded = true;
    var panels = new Map();

    rt.target.innerHTML = `<div class="e4-root">
      ${pageHead({ title: year + ' 年真题 · 逐题查看', back: { href: ROUTES.years, label: '返回历年真题' } })}
      <div class="e4-past-practice">
        <aside class="e4-panel e4-past-nav" aria-label="真题题号导航">
          <div class="e4-panel-head"><h2>答题卡</h2><span data-e4-past-total></span></div>
          <div data-e4-past-progress></div>
          <button type="button" class="e4-btn e4-past-nav-toggle" aria-expanded="false" aria-controls="e4-past-groups">选题</button>
          <div id="e4-past-groups"></div>
        </aside>
        <section class="e4-panel e4-past-main" aria-label="当前题目"></section>
      </div></div>`;

    var nav = rt.target.querySelector('#e4-past-groups');
    var total = rt.target.querySelector('[data-e4-past-total]');
    var progress = rt.target.querySelector('[data-e4-past-progress]');
    var navToggle = rt.target.querySelector('.e4-past-nav-toggle');
    var main = rt.target.querySelector('.e4-past-main');

    function completed(items) {
      return items.filter(function (item) { return practiced.has(item.questionId); }).length;
    }

    function drawNav() {
      var focusId = nav.contains(document.activeElement) ? document.activeElement.id : '';
      var done = completed(questions);
      total.textContent = done + ' / ' + questions.length + ' 题';
      progress.innerHTML = progressBar(pct(done, questions.length));
      nav.innerHTML = SUBJECTS.map(function (subject, index) {
        var group = groups[index];
        var open = index === selected && expanded;
        var types = Array.from(new Set(group.map(function (item) { return item.body.type; })));
        return `<div class="e4-past-group ${index === selected ? 'is-current' : ''}">
          <button type="button" id="e4-past-subject-${index}" data-e4-subject="${index}" aria-expanded="${open}" aria-controls="e4-past-types-${index}">
            ${subject.name}<small>${completed(group)}/${group.length}</small>
            <span class="material-symbols-outlined" aria-hidden="true">${open ? 'expand_less' : 'expand_more'}</span>
          </button>
          <div id="e4-past-types-${index}"${open ? '' : ' hidden'}>${open ? types.map(function (type, typeIndex) {
            var subset = group.filter(function (item) { return item.body.type === type; });
            var typeOpen = openType === type;
            var id = 'e4-past-type-' + index + '-' + typeIndex;
            return `<button type="button" id="${id}" data-e4-type="${escapeHtml(type)}" aria-expanded="${typeOpen}" aria-controls="${id}-numbers">
              ${escapeHtml(typeLabel(type))}题<small>${completed(subset)}/${subset.length}</small>
              <span class="material-symbols-outlined" aria-hidden="true">${typeOpen ? 'expand_less' : 'expand_more'}</span></button>
              <div id="${id}-numbers" class="e4-past-numbers"${typeOpen ? '' : ' hidden'}>${typeOpen ? subset.map(function (item) {
                var answered = practiced.has(item.questionId);
                return `<button type="button" id="e4-past-number-${item.position}" data-e4-position="${item.position}"
                  aria-label="第 ${item.position} 题${answered ? '，已作答' : ''}" ${item === current ? 'aria-current="true"' : ''}
                  class="${answered ? 'is-answered' : ''}">${item.position}</button>`;
              }).join('') : ''}</div>`;
          }).join('') : ''}</div>
        </div>`;
      }).join('');
      var focused = focusId && document.getElementById(focusId);
      if (focused) focused.focus({ preventScroll: true });
    }

    function showQuestion(item) {
      current = item;
      if (!item) { main.innerHTML = '<p>该科目暂无题目</p>'; return; }
      if (!panels.has(item)) panels.set(item, createPastQuestion(item, function () {
        practiced.add(item.questionId);
        drawNav();
      }));
      var panel = panels.get(item);
      if (main.firstElementChild !== panel) main.replaceChildren(panel);
    }

    navToggle.onclick = function () {
      navToggle.setAttribute('aria-expanded', navToggle.getAttribute('aria-expanded') === 'false');
    };
    nav.onclick = function (event) {
      var button = event.target.closest('button');
      if (!button) return;
      var data = button.dataset;
      if (data.e4Subject !== undefined) {
        var index = Number(data.e4Subject);
        if (index !== selected) {
          selected = index;
          expanded = true;
          openType = '';
          showQuestion(groups[selected][0]);
        } else {
          expanded = !expanded;
        }
      } else if (data.e4Type !== undefined) {
        openType = openType === data.e4Type ? '' : data.e4Type;
      } else if (data.e4Position !== undefined) {
        showQuestion(groups[selected].find(function (item) { return item.position === Number(data.e4Position); }));
        if (navToggle.getClientRects().length) {
          navToggle.setAttribute('aria-expanded', 'false');
          main.querySelector('h2').focus({ preventScroll: true });
        }
        main.querySelector('h2').scrollIntoView({ block: 'nearest' });
      }
      drawNav();
    };
    showQuestion(current);
    drawNav();
  }

  function createPastQuestion(item, onSubmitted) {
    var body = item.body, single = body.type === 'single', token = rt.seq;
    var panel = document.createElement('form');
    panel.className = 'e4-past-question';
    var options = single ? (body.options || []).map(function (text, index) {
      return `<label class="e4-option"><input type="radio" name="e4-past-answer" value="${index}">
        <span class="e4-option-key">${String.fromCharCode(65 + index)}</span><span class="e4-option-text">${inlineText(text)}</span></label>`;
    }).join('') : '<textarea class="e4-textarea" rows="6" maxlength="10000" aria-label="你的作答" placeholder="写下你的解题过程和答案"></textarea>';
    panel.innerHTML = `<header class="e4-past-question-head">
      <h2 tabindex="-1">第 ${item.position} 题</h2>
      <span class="e4-meta">${escapeHtml(body.subject)} · ${escapeHtml(typeLabel(body.type))}题 · ${number(item.points)} 分</span></header>
      <div class="e4-q-prompt">${proseHtml(body.prompt)}</div>
      <div class="e4-options">${options}</div>
      <div class="e4-past-question-actions">
        <button type="submit" class="e4-btn e4-btn-primary" data-e4-past-submit>提交答案</button>
        <button type="button" class="e4-btn" data-e4-past-reset hidden>重新作答</button>
      </div>
      <div data-e4-past-feedback role="status"></div>`;
    var operation = '', previous;
    var feedback = panel.querySelector('[data-e4-past-feedback]');
    var button = panel.querySelector('[data-e4-past-submit]');
    var reset = panel.querySelector('[data-e4-past-reset]');
    var fields = panel.querySelectorAll('input,textarea');
    reset.onclick = function () {
      panel.reset();
      operation = '';
      previous = undefined;
      feedback.textContent = '';
      fields.forEach(function (field) { field.disabled = false; });
      button.disabled = false;
      button.textContent = '提交答案';
      reset.hidden = true;
      fields[0].focus();
    };
    panel.onsubmit = async function (event) {
      event.preventDefault();
      if (button.disabled) return;
      var input = panel.querySelector(single ? 'input:checked' : 'textarea');
      if (!input || !input.value.trim()) { feedback.textContent = single ? '请先选择一个选项' : '请先填写答案'; return; }
      var answer = single ? Number(input.value) : input.value.trim();
      if (previous !== answer) { operation = 'pastp-' + uuid(); previous = answer; }
      button.disabled = true;
      button.textContent = '提交中…';
      feedback.textContent = '';
      fields.forEach(function (field) { field.disabled = true; });
      try {
        var result = await postJson('/api/learning/space/catalog/attempts', {
          questionId: item.questionId, questionVersion: item.questionVersion, scene: 'exam408', answer: answer, operationId: operation
        });
        var grade = result.attempt.evidence.result;
        if (!guard(token)) return;
        var correct = grade.correct === true || grade.status === 'correct';
        var message = single ? (correct ? '回答正确' : '回答错误') : '答案已保存，综合题待评';
        feedback.innerHTML = `<div class="e4-feedback ${single ? (correct ? 'is-good' : 'is-bad') : ''}">
          <strong>${message}</strong>
          ${single && grade.correctAnswer != null ? '<p>参考答案：' + String.fromCharCode(65 + Number(grade.correctAnswer)) + '</p>' : ''}
          ${grade.explanation ? proseHtml(grade.explanation) : ''}</div>`;
        button.textContent = '已提交';
        reset.hidden = false;
        onSubmitted();
      } catch (error) {
        if (!guard(token)) return;
        fields.forEach(function (field) { field.disabled = false; });
        button.disabled = false;
        button.textContent = '重新提交';
        feedback.textContent = error.message === 'EXAM_ANSWER_FORBIDDEN' ? '本题正在整套训练中，请先交卷。' : error.message || '提交失败';
      }
      if (panel.isConnected) feedback.scrollIntoView({ block: 'nearest' });
    };
    return panel;
  }

    return { pastRoute: pastRoute, examListRoute: examListRoute, reportRoute: reportRoute, rangeLabel: rangeLabel, trashIcon: trashIcon, openYearsRoute: openYearsRoute, openPastRecords: openPastRecords, openYearRoute: openYearRoute };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
