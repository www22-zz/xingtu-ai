/* 星途 · 算法交互实验室（主控壳：播放控制、3D 交互与数据加载） */
(function () {
  'use strict';
  const { RETURN_LIST, MAX_STEPS, DEFAULT_SPEED, SPEED_OPTIONS, POINTER_LABELS, VIZ_LABELS, DEFAULT_POSES, esc, isObj, isArr, has, clampNum, asNum, pick, firstValue, fmt, make, clearNode, SVG_NS, svgNode, markSet, matchMark, countKeys, coordOf, normalizeGrid, isTruthyCell, isBinaryGrid, legacyState, stateOf, pickArray, pointerLabel, pointersOf, cubeCellSize, buildCubeCells, renderStateFallback } = window.XingtuAlgoLab;

  /* ================= 渲染器注册表 ================= */

  const RENDERERS = window.XingtuAlgoLab.renderers;

  /* ================= 页面状态与页面外壳 ================= */

  const root = document.getElementById('lab');
  let lesson = null;
  const app = {
    id: '',
    sample: 0,
    token: '',
    demo: null,
    steps: [],
    index: 0,
    timer: null,
    playing: false,
    speed: DEFAULT_SPEED,
    angle: -28,
    tilt: 58,
    zoom: 1,
    fitZoom: 1,
    requestSeq: 0,
    controller: null,
    viz: '',
    renderer: null,
    instance: null,
    warnings: [],
    els: null
  };

  const SWATCH_CLASS = {
    current: 'swatch-current',
    visited: 'swatch-visited',
    accent: 'swatch-accent',
    dim: 'swatch-dim',
    pointer: 'swatch-pointer'
  };

  /** 根据错误码给出中文提示，未知错误码保留原始信息。 */
  function describeError(error) {
    const code = error && error.code ? String(error.code) : 'UNKNOWN';
    const known = {
      QUESTION_REQUIRED: '缺少 question 参数。请从算法练习页的「打开交互演示」入口进入本页。',
      DEMO_NOT_AVAILABLE: '该题暂未提供交互演示（后端尚未生成官方参考解追踪），请回到原题查看题解。',
      DEMO_SAMPLE_NOT_FOUND: '所选示例不存在，请切换示例或返回原题。',
      DEMO_SAMPLE_INVALID: '该示例的输入格式与官方参考解不匹配，暂时无法生成演示。',
      DEMO_EXECUTION_FAILED: '追踪引擎执行官方参考解失败，已停止播放以避免展示错误步骤。',
      DEMO_TIMEOUT: '追踪引擎执行超时，请稍后重试或继续阅读题解。',
      DEMO_RESULT_MISMATCH: '追踪结果与官方样例输出不一致，已停止播放以避免展示错误演示。',
      DEMO_NO_STEPS: '该题暂无可播放的演示步骤。',
      DEMO_EMPTY: '接口没有返回演示数据。',
      DEMO_SCHEMA_OLD: '演示接口返回的仍是旧版数据（缺少 demo-2 契约），暂不能播放；请等待后端追踪引擎更新后重试。',
      BAD_JSON: '接口返回了无法解析的数据，请确认后端版本与本页一致。',
      NETWORK: '无法连接本机星途服务，请确认后端已启动后重试。',
      AUTH_REQUIRED: '登录状态已失效，请重新登录后再打开演示。',
      ORIGIN_FORBIDDEN: '演示仅支持本机访问（127.0.0.1 / localhost）。',
      HTTP_404: '演示接口不存在（404），后端可能尚未部署该功能。'
    };
    if (known[code]) return known[code];
    if (code.indexOf('HTTP_') === 0) return '演示接口请求失败（' + code + '），请稍后重试。';
    return '无法打开本题演示：' + (error && error.message ? String(error.message) : code);
  }

  function setBusy(busy) {
    if (root) root.setAttribute('aria-busy', busy ? 'true' : 'false');
    root.inert = busy;
    if (!app.els) return;
    app.els.stage.classList.toggle('loading', !!busy);
    [app.els.prev, app.els.next, app.els.play, app.els.reset, app.els.sample, app.els.speed, app.els.progress].forEach(function (el) {
      if (el) el.disabled = !!busy;
    });
  }

  function showLoading() {
    if (!app.els) {
      root.innerHTML = '<div class="lab-loading" role="status"><span class="spinner" aria-hidden="true"></span><p>正在读取原题示例…</p></div>';
      return;
    }
    setBusy(true);
    if (app.els.caption) {
      app.els.caption.hidden = false;
      app.els.caption.textContent = '正在载入示例…';
    }
  }

  function showError(error) {
    stopTimer();
    lesson?.dispose();
    lesson = null;
    app.els = null;
    app.instance = null;
    root.inert = false;
    if (app.controller) {
      try { app.controller.abort(); } catch (ignore) { /* 忽略重复取消 */ }
      app.controller = null;
    }
    const message = describeError(error);
    const detail = error && error.detail ? String(error.detail) : '';
    const origin = app.id ? '/#space/practice/hot100/' + encodeURIComponent(app.id) : RETURN_LIST;
    root.setAttribute('aria-busy', 'false');
    root.innerHTML = [
      '<section class="lab-error" role="alert">',
      '<p class="eyebrow">星途 / 算法交互实验室</p>',
      '<h1>演示暂时无法播放</h1>',
      '<p class="lab-error-message">' + esc(message) + '</p>',
      detail ? '<p class="lab-error-detail">接口信息：' + esc(detail) + '</p>' : '',
      '<div class="lab-error-actions">',
      (error && error.code === 'AUTH_REQUIRED' ? '<a class="button" href="/#space/overview">前往登录星途</a>' : ''),
      '<a class="button" href="' + origin + '">返回原题</a>',
      '<button type="button" class="button button-ghost" data-retry>重新加载</button>',
      '</div>',
      '<p class="footnote">演示只展示后端生成的确定性教学步骤，不会执行用户提交的代码。</p>',
      '</section>'
    ].join('');
    const retry = root.querySelector('[data-retry]');
    if (retry) {
      retry.addEventListener('click', function () {
        showLoading();
        loadSample(app.sample);
      });
    }
  }

  function renderWarnings() {
    if (!app.els || !app.els.warnings) return;
    const box = app.els.warnings;
    if (!app.warnings.length) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    const items = app.warnings.map(function (text) { return '<li>' + esc(text) + '</li>'; }).join('');
    box.hidden = false;
    box.innerHTML = '<strong>提示</strong><ul>' + items + '</ul>';
  }

  function updateExample(demo) {
    if (!app.els) return;
    const sample = isObj(demo.sample) ? demo.sample : {};
    if (app.els.exampleInput) app.els.exampleInput.textContent = fmt(firstValue(sample.input, ''), 400);
    if (app.els.exampleOutput) app.els.exampleOutput.textContent = '';
    if (app.els.exampleNote) app.els.exampleNote.textContent = has(sample.explanation) ? String(sample.explanation) : '';
    if (app.els.result) {
      app.els.result.textContent = demo.result !== undefined ? '演示结果：' + fmt(demo.result, 60) : '';
    }
  }

  function renderMeta(demo) {
    if (!app.els || !app.els.meta) return;
    const meta = isObj(demo.meta) ? demo.meta : {};
    const blocks = [];
    if (meta.coreIdea) blocks.push('<div class="meta-block"><h3>核心思路</h3><p>' + esc(meta.coreIdea) + '</p></div>');
    const complexity = meta.complexity;
    if (complexity) {
      let text = '';
      if (typeof complexity === 'string') text = complexity;
      else if (isObj(complexity)) {
        const labels = { time: '时间', space: '空间', average: '平均', worst: '最坏', best: '最好' };
        text = Object.keys(complexity).map(function (key) { return (labels[key] || key) + ' ' + fmt(complexity[key], 24); }).join(' · ');
      }
      if (text) blocks.push('<div class="meta-block"><h3>复杂度</h3><p>' + esc(text) + '</p></div>');
    }
    if (isArr(meta.hints) && meta.hints.length) {
      const items = meta.hints.map(function (hint) { return '<li>' + esc(fmt(hint, 220)) + '</li>'; }).join('');
      blocks.push('<details class="meta-block"><summary>提示（' + meta.hints.length + '）</summary><ul>' + items + '</ul></details>');
    }
    if (meta.summary) blocks.push('<div class="meta-block"><h3>演示结论</h3><p>' + esc(meta.summary) + '</p></div>');
    app.els.meta.innerHTML = blocks.join('');
    if (app.els.codeLang) app.els.codeLang.textContent = demo.codeLanguage ? '（' + fmt(demo.codeLanguage, 16) + '）' : '';
  }

  /** 构建整页外壳（示例切换会整体重建）。 */
  function renderShell(demo) {
    const sampleCount = Math.max(1, Math.round(asNum(demo.sampleCount) || 1));
    const sampleIndexRaw = asNum(demo.sampleIndex);
    const sampleIndex = sampleIndexRaw !== null ? clampNum(Math.round(sampleIndexRaw), 0, sampleCount - 1) : 0;
    const numberText = fmt(firstValue(demo.number, demo.questionId, app.id), 12);
    const titleText = fmt(firstValue(demo.title, app.id), 60);
    const origin = app.id ? '/#space/practice/hot100/' + encodeURIComponent(app.id) : RETURN_LIST;
    const badges = [];
    if (demo.topic) badges.push('<span class="badge">' + esc(fmt(demo.topic, 24)) + '</span>');
    if (demo.difficulty) badges.push('<span class="badge badge-difficulty">' + esc(fmt(demo.difficulty, 12)) + '</span>');
    const sampleOptions = [];
    for (let index = 0; index < sampleCount; index += 1) {
      sampleOptions.push('<option value="' + index + '"' + (index === sampleIndex ? ' selected' : '') + '>示例 ' + (index + 1) + '</option>');
    }
    const speedOptions = SPEED_OPTIONS.map(function (entry) {
      return '<option value="' + entry[0] + '"' + (entry[0] === app.speed ? ' selected' : '') + '>' + entry[1] + '</option>';
    }).join('');
    const codeLines = (isArr(demo.code) ? demo.code : []).map(function (line, index) {
      return '<li data-line="' + (index + 1) + '"><code>' + esc(line) + '</code></li>';
    }).join('');
    const vizKey = fmt(demo.viz, 40);
    const vizLabel = VIZ_LABELS[vizKey] || '数据驱动三维演示';
    document.title = '#' + numberText + ' ' + titleText + ' · 算法交互实验室 · 星途';
    root.setAttribute('aria-busy', 'false');
    root.innerHTML = [
      '<section class="lab-page">',
      '<header class="lab-head">',
      '<div class="lab-title">',
      '<p class="eyebrow">星途 / 算法交互实验室</p>',
      '<h1>#' + esc(numberText) + ' ' + esc(titleText) + '</h1>',
      badges.length ? '<div class="lab-badges">' + badges.join('') + '</div>' : '',
      '</div>',
      '<div class="lab-actions">',
      '<div class="ls-modes"><button data-mode="learn">原理演示</button><button data-mode="debug">逐行调试</button><button data-mode="practice">动手练习</button></div>',
      '<a class="button" href="' + origin + '">返回原题 ↗</a>',
      '</div>',
      '</header>',
      '<div class="lab-warnings" data-warnings hidden></div>',
      '<section class="example" aria-label="示例输入与预期输出">',
      '<label class="sample-picker"><select data-sample aria-label="原题示例">' + sampleOptions + '</select></label>',
      '<code class="example-input" data-example-input></code>',
      '<button data-restore hidden>恢复原题</button><button data-custom hidden>修改输入</button>',
      '<strong class="example-output" data-example-output></strong>',
      '<span class="result-chip" data-result></span>',
      '<p class="example-note" data-example-note></p>',
      '</section>',
      '<section data-lesson></section>',
      '<div class="lab-layout">',
      '<section class="stage-area">',
      '<div class="stage-title"><span data-viz-name>' + esc(vizLabel) + '</span><span class="stage-hint">拖动旋转 · 滚轮缩放 · 双击复位</span></div>',
      '<div class="stage" data-stage tabindex="0" role="application" aria-label="三维演示舞台：拖动旋转，滚轮缩放">',
      '<div class="stage-scene" data-scene></div>',
      '<div class="stage-empty" data-stage-empty hidden></div>',
      '<div class="stage-caption" data-caption hidden></div>',
      '</div>',
      '<div class="legend" data-legend aria-label="图例"></div>',
      '<div class="controls">',
      '<button type="button" data-prev>上一步</button>',
      '<button type="button" class="play-button" data-play aria-pressed="false">播放</button>',
      '<button type="button" data-next>下一步</button>',
      '<button type="button" data-reset>重置</button>',
      '<label class="speed-picker">速度 <select data-speed>' + speedOptions + '</select></label>',
      '<div class="progress"><input type="range" class="progress-scrubber" data-progress min="0" max="0" value="0" step="1" aria-label="演示步骤进度"></div>',
      '</div>',
      '</section>',
      '<aside class="trace" aria-label="执行轨迹">',
      '<div class="trace-head"><p class="eyebrow">执行轨迹</p><p class="step-count"><span data-step>第 1 / 1 步</span><span class="viz-tag" data-viz-tag></span></p></div>',
      '<h2 class="trace-note" data-note aria-live="polite"></h2>',
      '<section class="variables"><h3>变量表</h3><div data-variables></div></section>',
      '<section class="code-panel"><h3>参考代码 <small data-code-lang></small></h3><ol class="code" data-code>' + codeLines + '</ol></section>',
      '<section class="meta" data-meta></section>',
      '<p class="footnote">演示解释官方参考解，不执行用户提交的代码。</p>',
      '</aside>',
      '</div>',
      '</section>'
    ].join('');
    root.querySelector('[data-lesson]').append(document.getElementById('lesson-template').content.cloneNode(true));
    app.els = {
      sample: root.querySelector('[data-sample]'),
      exampleInput: root.querySelector('[data-example-input]'),
      exampleOutput: root.querySelector('[data-example-output]'),
      exampleNote: root.querySelector('[data-example-note]'),
      result: root.querySelector('[data-result]'),
      warnings: root.querySelector('[data-warnings]'),
      stage: root.querySelector('[data-stage]'),
      scene: root.querySelector('[data-scene]'),
      empty: root.querySelector('[data-stage-empty]'),
      caption: root.querySelector('[data-caption]'),
      vizName: root.querySelector('[data-viz-name]'),
      vizTag: root.querySelector('[data-viz-tag]'),
      legend: root.querySelector('[data-legend]'),
      prev: root.querySelector('[data-prev]'),
      play: root.querySelector('[data-play]'),
      next: root.querySelector('[data-next]'),
      reset: root.querySelector('[data-reset]'),
      speed: root.querySelector('[data-speed]'),
      progress: root.querySelector('[data-progress]'),
      step: root.querySelector('[data-step]'),
      note: root.querySelector('[data-note]'),
      variables: root.querySelector('[data-variables]'),
      code: root.querySelector('[data-code]'),
      codeLang: root.querySelector('[data-code-lang]'),
      meta: root.querySelector('[data-meta]')
    };
    updateExample(demo);
    renderMeta(demo);
    app.els.sample.addEventListener('change', function (event) {
      const next = Number(event.target.value);
      if (!Number.isFinite(next) || next < 0) return;
      showLoading();
      loadSample(next);
    });
    app.els.prev.addEventListener('click', function () { stopTimer(); moveStep(-1); });
    app.els.next.addEventListener('click', function () { stopTimer(); moveStep(1); });
    app.els.play.addEventListener('click', togglePlay);
    app.els.reset.addEventListener('click', resetAll);
    app.els.speed.addEventListener('change', function (event) {
      app.speed = Number(event.target.value) || DEFAULT_SPEED;
      if (app.timer) restartTimer();
    });
    if (app.els.progress) {
      app.els.progress.addEventListener('input', function (event) {
        if (!app.steps.length) return;
        const next = clampNum(Math.round(Number(event.target.value) || 0), 0, app.steps.length - 1);
        stopTimer();
        if (next === app.index) return;
        app.index = next;
        draw();
      });
    }
    bindStage();
  }

  /* ================= 渲染与联动 ================= */

  function computeFit(width, height) {
    const stage = app.els && app.els.stage;
    const stageWidth = stage && stage.clientWidth ? stage.clientWidth : 900;
    const stageHeight = stage && stage.clientHeight ? stage.clientHeight : 520;
    return clampNum(Math.min((stageWidth - 56) / Math.max(width, 1), (stageHeight - 64) / Math.max(height, 1)), 0.24, 1.35);
  }

  function applyPose() {
    if (!app.els || !app.els.scene) return;
    app.els.scene.style.setProperty('--tilt', app.tilt + 'deg');
    app.els.scene.style.setProperty('--spin', app.angle + 'deg');
    app.els.scene.style.setProperty('--zoom', app.zoom.toFixed(3));
  }

  function resetView() {
    const pose = DEFAULT_POSES[app.viz] || DEFAULT_POSES.scalar;
    app.angle = pose.angle;
    app.tilt = pose.tilt;
    app.zoom = app.fitZoom || 1;
    applyPose();
  }

  /** 按 viz 选择渲染器并创建场景实例；未知类型回退 scalar。 */
  function buildScene(demo) {
    let viz = fmt(demo.viz, 40);
    let renderer = RENDERERS[viz];
    if (!renderer) {
      app.warnings.push('未知可视化类型 ' + (viz || '（空）') + '，已回退为状态变量卡。');
      viz = 'scalar';
      renderer = RENDERERS.scalar;
    }
    const scene = app.els.scene;
    clearNode(scene);
    scene.setAttribute('data-viz', viz);
    scene.className = 'stage-scene';
    const initialState = stateOf(demo, demo.steps[0] || {});
    let instance;
    try {
      instance = renderer.build(demo, initialState);
    } catch (error) {
      app.warnings.push('场景构建失败，已回退为状态变量卡：' + (error && error.message ? error.message : '未知错误'));
      viz = 'scalar';
      renderer = RENDERERS.scalar;
      instance = renderer.build(demo, initialState);
    }
    scene.appendChild(instance.root);
    scene.style.width = (instance.width || 420) + 'px';
    scene.style.height = (instance.height || 300) + 'px';
    app.viz = viz;
    app.renderer = renderer;
    app.instance = instance;
    const label = VIZ_LABELS[viz] || renderer.label || viz;
    if (app.els.vizName) app.els.vizName.textContent = label + ' · 数据驱动三维演示';
    if (app.els.vizTag) app.els.vizTag.textContent = 'viz · ' + viz;
    applyPose();
    renderWarnings();
  }

  function updateVariables(state, step) {
    const container = app.els.variables;
    if (!container) return;
    const highlights = isArr(step.highlight) ? step.highlight.map(String) : [];
    const keys = Object.keys(state);
    const ordered = keys.slice().sort(function (a, b) {
      const ah = highlights.indexOf(a) >= 0 ? 0 : 1;
      const bh = highlights.indexOf(b) >= 0 ? 0 : 1;
      return ah - bh;
    });
    const limit = 16;
    const rows = ordered.slice(0, limit).map(function (key) {
      const active = highlights.indexOf(key) >= 0;
      const full = fmt(state[key], 400);
      return '<tr' + (active ? ' class="active"' : '') + '><th scope="row">' + esc(key) + '</th><td title="' + esc(full) + '">' + esc(fmt(state[key], 60)) + '</td></tr>';
    });
    if (ordered.length > limit) {
      rows.push('<tr class="muted"><th scope="row">…</th><td>另有 ' + (ordered.length - limit) + ' 个字段</td></tr>');
    }
    container.innerHTML = rows.length ? '<table><tbody>' + rows.join('') + '</tbody></table>' : '<p class="variables-empty">本步没有状态变量</p>';
  }

  function renderLegend(state) {
    const box = app.els.legend;
    if (!box) return;
    const layoutLegend = app.demo && app.demo.layout && isArr(app.demo.layout.legend) ? app.demo.layout.legend : null;
    let entries = null;
    if (app.renderer && typeof app.renderer.legend === 'function') {
      entries = app.renderer.legend(app.demo, state) || [];
    } else if (layoutLegend && layoutLegend.length) {
      const tones = ['current', 'visited', 'accent', 'dim', 'pointer'];
      entries = layoutLegend.map(function (item, index) {
        if (isObj(item)) {
          return {
            tone: fmt(firstValue(item.tone, item.color, tones[index % tones.length]), 20),
            label: fmt(firstValue(item.label, item.text, item), 60)
          };
        }
        return { tone: tones[index % tones.length], label: fmt(item, 80) };
      });
    }
    box.innerHTML = (entries || []).map(function (entry) {
      const swatch = SWATCH_CLASS[entry.tone] || 'swatch-accent';
      return '<span class="legend-item"><i class="swatch ' + swatch + '" aria-hidden="true"></i>' + esc(entry.label) + '</span>';
    }).join('');
  }

  function updateCode(step) {
    const container = app.els.code;
    if (!container) return;
    const line = asNum(step.line);
    let active = null;
    for (let index = 0; index < container.children.length; index += 1) {
      const item = container.children[index];
      const lineNumber = Number(item.getAttribute('data-line'));
      const isActive = line !== null && line > 0 && lineNumber === line;
      item.classList.toggle('active', isActive);
      if (isActive) active = item;
    }
    if (active) {
      container.scrollTop = Math.max(0, active.offsetTop - container.clientHeight / 2);
    }
  }

  function syncControls() {
    if (!app.els) return;
    const total = app.steps.length;
    if (app.els.prev) app.els.prev.disabled = app.index <= 0;
    if (app.els.next) app.els.next.disabled = app.index >= total - 1;
    if (app.els.play) {
      app.els.play.textContent = app.playing ? '暂停' : '播放';
      app.els.play.setAttribute('aria-pressed', app.playing ? 'true' : 'false');
      app.els.play.classList.toggle('playing', app.playing);
    }
    if (app.els.reset) app.els.reset.disabled = false;
    if (app.els.progress) {
      const maxIndex = Math.max(0, total - 1);
      const ratio = total > 1 ? app.index / maxIndex : 1;
      app.els.progress.max = String(maxIndex);
      app.els.progress.value = String(app.index);
      app.els.progress.disabled = total <= 1;
      app.els.progress.style.setProperty('--progress', (ratio * 100).toFixed(2) + '%');
      app.els.progress.setAttribute('aria-valuetext', '第 ' + (app.index + 1) + ' / ' + total + ' 步');
    }
  }

  /** 渲染当前步：三维场景 + 右侧轨迹 + 控件状态。 */
  function draw() {
    if (!app.demo || !app.els) return;
    const step = app.steps[app.index] || {};
    const state = stateOf(app.demo, step);
    let info = {};
    if (app.renderer && app.instance) {
      try {
        info = app.renderer.render(app.instance, app.demo, step, state, app.index) || {};
      } catch (error) {
        info = {
          unavailable: true,
          caption: '场景渲染失败',
          message: '当前步骤渲染失败：' + (error && error.message ? error.message : '未知错误')
        };
      }
    }
    if (app.instance) {
      app.els.scene.style.width = (app.instance.width || 420) + 'px';
      app.els.scene.style.height = (app.instance.height || 300) + 'px';
    }
    if (info.unavailable) {
      app.els.empty.hidden = false;
      app.els.empty.textContent = info.message || info.caption || '当前快照缺少可视化字段';
      app.els.scene.classList.add('is-empty');
    } else {
      app.els.empty.hidden = true;
      app.els.scene.classList.remove('is-empty');
    }
    app.els.scene.classList.toggle('is-fallback', !!info.fallback);
    if (app.els.caption) {
      if (info.caption) {
        app.els.caption.hidden = false;
        app.els.caption.textContent = info.caption;
      } else {
        app.els.caption.hidden = true;
        app.els.caption.textContent = '';
      }
    }
    app.els.note.textContent = has(step.note) ? String(step.note) : '（本步没有文字说明）';
    app.els.step.textContent = '第 ' + (app.index + 1) + ' / ' + app.steps.length + ' 步';
    const rawState = isObj(step.state) ? step.state : legacyState(step);
    updateVariables(Object.keys(rawState).length ? rawState : state, step);
    renderLegend(state);
    updateCode(step);
    syncControls();
    applyPose();
    if (app.els.result) app.els.result.hidden = app.index < app.steps.length - 1;
    if (app.els.vizTag && app.demo) app.els.vizTag.textContent = 'viz · ' + app.viz;
  }

  /* ================= 播放控制 ================= */

  function stopTimer() {
    if (app.timer) {
      clearInterval(app.timer);
      app.timer = null;
    }
    app.playing = false;
    if (app.els && app.els.play) {
      app.els.play.textContent = '播放';
      app.els.play.setAttribute('aria-pressed', 'false');
      app.els.play.classList.remove('playing');
    }
  }

  function moveStep(delta) {
    if (!app.steps.length) return;
    const next = clampNum(app.index + delta, 0, app.steps.length - 1);
    if (next === app.index) return;
    app.index = next;
    draw();
  }

  function tickTimer() {
    if (!app.playing) return;
    if (app.index >= app.steps.length - 1) {
      stopTimer();
      syncControls();
      return;
    }
    app.index += 1;
    draw();
    if (app.index >= app.steps.length - 1) {
      stopTimer();
      syncControls();
    }
  }

  function togglePlay() {
    if (!app.steps.length) return;
    if (app.timer) {
      stopTimer();
      syncControls();
      return;
    }
    if (app.index >= app.steps.length - 1) app.index = 0;
    app.playing = true;
    draw();
    app.timer = setInterval(tickTimer, app.speed);
    syncControls();
  }

  function restartTimer() {
    if (!app.timer) return;
    clearInterval(app.timer);
    app.timer = setInterval(tickTimer, app.speed);
  }

  function resetAll() {
    stopTimer();
    app.index = 0;
    resetView();
    draw();
    syncControls();
  }

  /* ================= 3D 交互 ================= */

  function bindStage() {
    const stage = app.els.stage;
    if (!stage) return;
    let drag = null;
    stage.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      drag = { x: event.clientX, y: event.clientY, angle: app.angle, tilt: app.tilt };
      try { stage.setPointerCapture(event.pointerId); } catch (ignore) { /* 部分浏览器不支持 */ }
      stage.classList.add('dragging');
    });
    stage.addEventListener('pointermove', function (event) {
      if (!drag) return;
      app.angle = drag.angle + (event.clientX - drag.x) * 0.35;
      app.tilt = clampNum(drag.tilt - (event.clientY - drag.y) * 0.3, 10, 82);
      applyPose();
    });
    function endDrag(event) {
      if (!drag) return;
      drag = null;
      stage.classList.remove('dragging');
      try { stage.releasePointerCapture(event.pointerId); } catch (ignore) { /* 忽略 */ }
    }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    stage.addEventListener('wheel', function (event) {
      event.preventDefault();
      app.zoom = clampNum(app.zoom - event.deltaY * 0.0012, 0.35, 2.4);
      applyPose();
    }, { passive: false });
    stage.addEventListener('dblclick', function () { resetView(); });
    stage.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') { event.preventDefault(); stopTimer(); moveStep(-1); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); stopTimer(); moveStep(1); }
      else if (event.key === ' ' || event.key === 'Spacebar') { event.preventDefault(); togglePlay(); }
      else if (event.key === 'Home') { event.preventDefault(); resetAll(); }
    });
  }

  function bindGlobal() {
    document.addEventListener('keydown', function (event) {
      if (event.defaultPrevented) return;
      const target = event.target;
      if (!target) return;
      const tag = String(target.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A' || target.isContentEditable) return;
      if (!app.els || root.inert || event.altKey || event.ctrlKey || event.metaKey) return;
      if (lesson?.active()) {
        if (['ArrowLeft','ArrowRight','Home','End',' '].includes(event.key)) {
          event.preventDefault();
          lesson.key(event.key);
        }
        return;
      }
      if (event.key === 'ArrowLeft') { event.preventDefault(); stopTimer(); moveStep(-1); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); stopTimer(); moveStep(1); }
      else if (event.key === ' ' || event.key === 'Spacebar') { event.preventDefault(); togglePlay(); }
      else if (event.key === 'Home') { event.preventDefault(); resetAll(); }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { stopTimer(); lesson?.stop(); }
    });
    window.addEventListener('resize', function () {
      if (!app.instance || lesson?.active()) return;
      const previousFit = app.fitZoom;
      app.fitZoom = computeFit(app.instance.width, app.instance.height);
      if (Math.abs(app.zoom - previousFit) < 0.002) {
        app.zoom = app.fitZoom;
        applyPose();
      }
    });
    window.addEventListener('pagehide', cleanup);
    window.addEventListener('beforeunload', cleanup);
  }

  /** 页面隐藏 / 卸载时停表、中止在途请求，避免定时器泄漏。 */
  function cleanup() {
    stopTimer();
    lesson?.stop();
    app.requestSeq += 1;
    if (app.controller) {
      try { app.controller.abort(); } catch (ignore) { /* 忽略 */ }
      app.controller = null;
    }
  }

  /* ================= 数据加载 ================= */

  function updateUrl() {
    try {
      const query = '?question=' + encodeURIComponent(app.id) + '&sample=' + app.sample;
      if (location.search !== query) history.replaceState(null, '', location.pathname + query);
    } catch (ignore) { /* file:// 或受限环境忽略 */ }
  }

  async function ensureToken() {
    if (app.token) return app.token;
    let response = null, boot = null;
    try {
      response = await fetch('/api/platform/bootstrap', { cache: 'no-store', headers: { Prefer: 'respond-async' } });
      boot = await response.json().catch(function () { return null; });
    } catch (error) {
      throw { code: 'NETWORK' };
    }
    if (response.status === 401 || response.status === 403 || (boot && (boot.error === 'LOGIN_REQUIRED' || boot.error === 'AUTH_REQUIRED'))) {
      throw { code: 'AUTH_REQUIRED' };
    }
    if (!response.ok || !boot || boot.ok === false || typeof boot.token !== 'string' || !boot.token) throw { code: 'NETWORK' };
    app.token = boot.token;
    return app.token;
  }

  function applyDemo(demo, requestedSample) {
    app.demo = demo;
    if (demo.questionId) app.id = String(demo.questionId);
    app.steps = demo.steps.slice(0, MAX_STEPS);
    app.warnings = [];
    if (demo.steps.length > MAX_STEPS) app.warnings.push('演示步骤过多，仅展示前 ' + MAX_STEPS + ' 步。');
    if (isArr(demo.warnings)) {
      demo.warnings.forEach(function (text) { if (text) app.warnings.push(String(text)); });
    }
    app.index = 0;
    const sampleIndexRaw = asNum(demo.sampleIndex);
    app.sample = sampleIndexRaw !== null ? Math.max(0, Math.round(sampleIndexRaw)) : requestedSample;
    const mode = lesson?.currentMode();
    lesson?.dispose();
    root.classList.remove('is-learning');
    renderShell(demo);
    buildScene(demo);
    const pose = DEFAULT_POSES[app.viz] || DEFAULT_POSES.scalar;
    app.tilt = pose.tilt;
    app.angle = pose.angle;
    app.zoom = 1;
    draw();
    app.fitZoom = computeFit(app.instance.width, app.instance.height);
    resetView();
    updateUrl();
    setBusy(false);
    syncControls();
    lesson = window.XingtuAlgoLab.mountLesson(root, demo, {
      mode,
      stop: stopTimer,
      debug(raw) {
        if (Number.isInteger(raw)) app.index = raw;
        draw();
        app.fitZoom = computeFit(app.instance.width, app.instance.height);
        resetView();
      }
    });
  }

  async function loadSample(sampleIndex) {
    stopTimer();
    lesson?.stop();
    app.requestSeq += 1;
    const seq = app.requestSeq;
    if (app.controller) {
      try { app.controller.abort(); } catch (ignore) { /* 忽略 */ }
    }
    app.controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const sample = Number.isInteger(sampleIndex) && sampleIndex >= 0 ? sampleIndex : 0;
    showLoading();
    try {
      const token = await ensureToken();
      if (seq !== app.requestSeq) return;
      const response = await fetch('/api/learning/space/algorithm-demo/' + encodeURIComponent(app.id) + '?sample=' + sample, {
        headers: { 'X-Xingtu-Token': token },
        cache: 'no-store',
        signal: app.controller ? app.controller.signal : undefined
      });
      let payload = null;
      try { payload = await response.json(); } catch (error) { payload = null; }
      if (seq !== app.requestSeq) return;
      if (!payload) throw { code: 'BAD_JSON' };
      if (!response.ok || payload.ok === false) throw { code: payload.error || ('HTTP_' + response.status) };
      const demo = payload.demo;
      if (!isObj(demo)) throw { code: 'DEMO_EMPTY' };
      if (demo.schemaVersion !== 'demo-2') throw { code: 'DEMO_SCHEMA_OLD', detail: 'schemaVersion=' + fmt(demo.schemaVersion, 40) };
      if (!isArr(demo.steps) || demo.steps.length === 0) throw { code: 'DEMO_NO_STEPS' };
      if (demo.questionId) app.id = String(demo.questionId);
      applyDemo(demo, sample);
    } catch (error) {
      if (seq !== app.requestSeq) return;
      if (error && error.name === 'AbortError') return;
      showError(error);
    }
  }

  /* ================= 启动 ================= */

  function boot() {
    const params = new URLSearchParams(location.search);
    const question = (params.get('question') || '').trim();
    const sampleParam = asNum(params.get('sample'));
    app.sample = sampleParam !== null && sampleParam >= 0 ? Math.floor(sampleParam) : 0;
    bindGlobal();
    if (!question || !/^[A-Za-z0-9_-]+$/.test(question)) {
      showError({ code: 'QUESTION_REQUIRED' });
      return;
    }
    app.id = question;
    showLoading();
    loadSample(app.sample);
  }

  boot();
})();
