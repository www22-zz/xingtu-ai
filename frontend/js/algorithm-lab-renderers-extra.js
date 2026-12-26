/* 星途 · 算法交互实验室 · 扩展渲染器 (string / stack-queue / backtracking / design / scalar) */
(function () {
  'use strict';
  const { RETURN_LIST, MAX_STEPS, DEFAULT_SPEED, SPEED_OPTIONS, POINTER_LABELS, VIZ_LABELS, DEFAULT_POSES, esc, isObj, isArr, has, clampNum, asNum, pick, firstValue, fmt, make, clearNode, SVG_NS, svgNode, markSet, matchMark, countKeys, coordOf, normalizeGrid, isTruthyCell, isBinaryGrid, legacyState, stateOf, pickArray, pointerLabel, pointersOf, cubeCellSize, buildCubeCells, renderStateFallback, firstArrayValue, valueView } = window.XingtuAlgoLab;

  /* ================= 渲染器 8：string 字符串匹配 ================= */

  const STRING_KEYS = ['s', 'string', 'text', 'word', 'str', 'chars', 'sequence', 'roman', 'result', 'answer', 'res'];

  function textFromValue(value) {
    if (typeof value === 'string') return value;
    if (isArr(value) && value.length && value.every(function (item) { return !isArr(item) && !isObj(item); })) {
      return value.map(function (item) { return fmt(item, 4); }).join('');
    }
    return null;
  }

  function extractStringState(state, demo) {
    const inputs = isObj(demo.inputs) ? demo.inputs : {};
    const inputTexts = [];
    Object.keys(inputs).forEach(function (key) {
      if (typeof inputs[key] === 'string' && inputs[key].length) inputTexts.push({ key: key, text: inputs[key] });
    });
    let primary = null;
    let primaryKey = '';
    for (let index = 0; index < STRING_KEYS.length; index += 1) {
      const key = STRING_KEYS[index];
      const text = textFromValue(state[key]);
      if (text !== null && text.length) { primary = text; primaryKey = key; break; }
    }
    if (primary === null && inputTexts.length) { primary = inputTexts[0].text; primaryKey = inputTexts[0].key; }
    if (primary === null) {
      let best = null;
      let bestKey = '';
      Object.keys(state).forEach(function (key) {
        if (typeof state[key] !== 'string' || !state[key].length) return;
        if (best === null || state[key].length > best.length) { best = state[key]; bestKey = key; }
      });
      if (best !== null) { primary = best; primaryKey = bestKey; }
    }
    if (primary === null) return null;
    let secondary = null;
    let secondaryKey = '';
    inputTexts.forEach(function (entry) {
      if (secondary !== null || entry.key === primaryKey || entry.text === primary) return;
      secondary = entry.text;
      secondaryKey = entry.key;
    });
    if (secondary === null) {
      Object.keys(state).forEach(function (key) {
        if (secondary !== null || key === primaryKey) return;
        if (typeof state[key] !== 'string' || !state[key].length || state[key] === primary) return;
        if (key === 'operation' || key === 'note') return;
        secondary = state[key];
        secondaryKey = key;
      });
    }
    return { primary: primary, primaryKey: primaryKey, secondary: secondary, secondaryKey: secondaryKey };
  }

  function matchedIndexSet(state, length) {
    const set = Object.create(null);
    ['matched', 'matchedIndices', 'matchPositions', 'positions', 'equalIndexes'].forEach(function (key) {
      const raw = state[key];
      if (!isArr(raw)) return;
      raw.forEach(function (item) {
        if (isArr(item) && item.length >= 2) {
          const value = asNum(item[1]);
          if (value !== null && value >= 0 && value < length) set[value] = true;
        } else {
          const value = asNum(item);
          if (value !== null && value >= 0 && value < length) set[value] = true;
        }
      });
    });
    const flags = pick(state, ['match', 'matches', 'matchedFlags', 'equal']);
    if (isArr(flags) && flags.length === length) {
      flags.forEach(function (flag, index) { if (flag) set[index] = true; });
    }
    return set;
  }

  function stringRow(label, text, cell, className) {
    const row = make('div', 'string-row ' + className);
    row.appendChild(make('span', 'string-row-label', label));
    const track = make('div', 'string-track');
    const cells = [];
    text.split('').forEach(function (ch, index) {
      const item = make('div', 'string-cell');
      item.style.width = cell + 'px';
      const pointers = make('div', 'string-pointers');
      item.appendChild(pointers);
      item.appendChild(make('span', 'string-char', ch === ' ' ? '␣' : ch));
      item.appendChild(make('span', 'string-index', index));
      item.title = label + '[' + index + '] = ' + ch;
      track.appendChild(item);
      cells.push({ el: item, pointers: pointers, index: index, char: ch });
    });
    row.appendChild(track);
    return { row: row, cells: cells, label: label };
  }

  function buildStringScene(inst, model) {
    clearNode(inst.root);
    const length = model.primary.length;
    const cell = length > 40 ? 22 : length > 24 ? 30 : length > 16 ? 38 : 52;
    inst.cell = cell;
    inst.primaryRow = stringRow(model.primaryKey || '字符串', model.primary, cell, 'primary');
    inst.root.appendChild(inst.primaryRow.row);
    inst.secondaryRow = null;
    if (model.secondary) {
      inst.secondaryRow = stringRow(model.secondaryKey || '模式', model.secondary, cell, 'secondary');
      inst.root.appendChild(inst.secondaryRow.row);
    }
    inst.width = Math.max(360, 110 + length * (cell + 8));
    inst.height = 150 + (model.secondary ? 96 : 0);
    inst.root.style.width = inst.width + 'px';
    inst.root.style.height = inst.height + 'px';
    inst.model = model;
  }

  const vizString = {
    id: 'string',
    label: '字符串匹配',
    legend: function () {
      return [
        { tone: 'current', label: '当前位置' },
        { tone: 'pointer', label: '指针 i / j / left / right' },
        { tone: 'visited', label: '已匹配' },
        { tone: 'accent', label: '字符' }
      ];
    },
    build: function () {
      return { root: make('div', 'string-scene'), primaryRow: null, secondaryRow: null, model: null, signature: '', cell: 52, width: 420, height: 240 };
    },
    render: function (inst, demo, step, state) {
      const model = extractStringState(state, demo);
      if (!model) {
        return renderStateFallback(inst, state, '当前快照缺少字符串变量');
      }
      const signature = model.primary + '|' + (model.secondary || '');
      if (signature !== inst.signature) {
        buildStringScene(inst, model);
        inst.signature = signature;
      }
      const matched = matchedIndexSet(state, model.primary.length);
      const pointers = pointersOf(state, demo, model.primary.length - 1);
      const pointerByKey = Object.create(null);
      pointers.forEach(function (pointer) { pointerByKey[pointer.key] = pointer.index; });
      const winLeft = firstValue(pointerByKey.left, pointerByKey.l, pointerByKey.start);
      const winRight = firstValue(pointerByKey.right, pointerByKey.r, pointerByKey.end);
      const hasWindow = Number.isInteger(winLeft) && Number.isInteger(winRight) && winLeft <= winRight;
      inst.primaryRow.cells.forEach(function (item) {
        clearNode(item.pointers);
        item.el.classList.remove('current', 'in-window');
        item.el.classList.toggle('matched', !!matched[item.index]);
        if (hasWindow && item.index >= winLeft && item.index <= winRight) item.el.classList.add('in-window');
      });
      if (inst.secondaryRow) {
        inst.secondaryRow.cells.forEach(function (item) { clearNode(item.pointers); item.el.classList.remove('current'); });
      }
      pointers.forEach(function (pointer) {
        if (inst.primaryRow.cells[pointer.index]) {
          const chip = make('span', 'string-pointer', pointer.label);
          chip.title = '指针 ' + pointer.key + ' = ' + pointer.index;
          inst.primaryRow.cells[pointer.index].pointers.appendChild(chip);
        }
      });
      const current = pointers[0]?.index;
      if (inst.primaryRow.cells[current]) inst.primaryRow.cells[current].el.classList.add('current');
      const matchedCount = countKeys(matched);
      const parts = ['字符串长度 ' + model.primary.length];
      if (pointers.length) parts.push(pointers.map(function (pointer) { return pointer.label + '=' + pointer.index; }).join(' '));
      if (matchedCount > 0) parts.push('已匹配 ' + matchedCount);
      const window = firstValue(state.window, state.counter, state.count);
      if (isObj(window)) parts.push('窗口 ' + fmt(window, 36));
      return { caption: parts.join(' · ') };
    }
  };

  /* ================= 渲染器 9：stack-queue 栈 / 队列 ================= */

  const STACK_NAME_KEYS = ['stack', 'min_stack', 'mono_stack', 'st', '栈'];
  const QUEUE_NAME_KEYS = ['queue', 'deque', 'q', '队列', 'waiting'];
  const HEAP_NAME_KEYS = ['heap', 'min_heap', 'max_heap', 'pq', 'priority', '堆'];

  function isSimpleContainerItem(item) {
    if (!isArr(item) && !isObj(item)) return true;
    if (isArr(item) && item.length > 0 && item.length <= 4) {
      return item.every(function (part) { return !isArr(part) && !isObj(part); });
    }
    return false;
  }

  function formatContainerItem(item) {
    if (isArr(item)) {
      return '(' + item.map(function (part) { return fmt(part, 8); }).join(', ') + ')';
    }
    return fmt(item, 12);
  }

  function extractStackQueue(state, demo) {
    const hint = String((demo.layout && demo.layout.primary) || '').toLowerCase();
    const stacks = [];
    const queues = [];
    const heaps = [];
    Object.keys(state).forEach(function (key) {
      const value = state[key];
      if (!isArr(value)) return;
      if (value.length && !value.every(isSimpleContainerItem)) return;
      const lowered = key.toLowerCase();
      const heapName = lowered === 'pq' || lowered.indexOf('heap') >= 0 || lowered.indexOf('priority') >= 0 || key.indexOf('堆') >= 0;
      const queueName = lowered.indexOf('queue') >= 0 || lowered.indexOf('deque') >= 0 || lowered === 'dq' || key.indexOf('队') >= 0;
      const stackName = lowered.indexOf('stack') >= 0 || key.indexOf('栈') >= 0;
      if (heapName) heaps.push({ key: key, values: value.slice() });
      else if (queueName) queues.push({ key: key, values: value.slice() });
      else if (stackName) stacks.push({ key: key, values: value.slice() });
    });
    if (!stacks.length && !queues.length && !heaps.length) {
      const generic = pick(state, ['items', 'elements', 'values', 'vals', 'data']);
      if (isArr(generic) && generic.every(isSimpleContainerItem)) {
        const isQueue = hint.indexOf('queue') >= 0 || hint.indexOf('队') >= 0;
        if (isQueue) queues.push({ key: 'queue', values: generic.slice() });
        else stacks.push({ key: 'stack', values: generic.slice() });
      }
    }
    if (!stacks.length && !queues.length && !heaps.length) return null;
    return { stacks: stacks.slice(0, 2), queues: queues.slice(0, 2), heaps: heaps.slice(0, 2) };
  }

  function buildStackPanel(entry, previousSize) {
    const panel = make('div', 'sq-panel stack-panel');
    const head = make('div', 'sq-panel-head');
    head.appendChild(make('span', 'sq-panel-title', entry.key + ' · 栈'));
    head.appendChild(make('span', 'sq-panel-hint', entry.values.length ? '栈顶 ↑' : '长度 0'));
    panel.appendChild(head);
    const list = make('div', 'stack-list');
    const items = [];
    const grew = previousSize !== undefined && entry.values.length > previousSize;
    for (let index = entry.values.length - 1; index >= 0; index -= 1) {
      const item = make('div', 'stack-item' + (index === entry.values.length - 1 ? ' top' : ''));
      if (grew && index === entry.values.length - 1) item.classList.add('entering');
      item.appendChild(make('span', 'stack-item-value', formatContainerItem(entry.values[index])));
      item.appendChild(make('span', 'stack-item-index', index));
      list.appendChild(item);
      items.push(item);
    }
    if (!entry.values.length) list.appendChild(make('div', 'sq-empty', '空栈'));
    panel.appendChild(list);
    panel.dataset.size = String(entry.values.length);
    return { panel: panel, items: items, entry: entry, kind: 'stack' };
  }

  function buildHeapPanel(entry, previousSize) {
    const panel = make('div', 'sq-panel heap-panel');
    const head = make('div', 'sq-panel-head');
    head.appendChild(make('span', 'sq-panel-title', entry.key + ' · 堆'));
    head.appendChild(make('span', 'sq-panel-hint', entry.values.length ? '堆顶 ← · 大小 ' + entry.values.length : '空堆'));
    panel.appendChild(head);
    const list = make('div', 'queue-list');
    const items = [];
    const grew = previousSize !== undefined && entry.values.length > previousSize;
    entry.values.forEach(function (value, index) {
      const item = make('div', 'queue-item' + (index === 0 ? ' front' : ''));
      if (grew && index >= previousSize) item.classList.add('entering');
      item.appendChild(make('span', 'queue-item-value', formatContainerItem(value)));
      item.appendChild(make('span', 'queue-item-index', index));
      list.appendChild(item);
      items.push(item);
    });
    if (!entry.values.length) list.appendChild(make('div', 'sq-empty', '空堆'));
    panel.appendChild(list);
    panel.dataset.size = String(entry.values.length);
    return { panel: panel, items: items, entry: entry, kind: 'heap' };
  }

  function buildQueuePanel(entry, previousSize) {
    const panel = make('div', 'sq-panel queue-panel');
    const head = make('div', 'sq-panel-head');
    head.appendChild(make('span', 'sq-panel-title', entry.key + ' · 队列'));
    head.appendChild(make('span', 'sq-panel-hint', entry.values.length ? '队首 ← · 队尾 →' : '长度 0'));
    panel.appendChild(head);
    const list = make('div', 'queue-list');
    const items = [];
    const grew = previousSize !== undefined && entry.values.length > previousSize;
    entry.values.forEach(function (value, index) {
      const item = make('div', 'queue-item');
      if (index === 0) item.classList.add('front');
      if (index === entry.values.length - 1) item.classList.add('rear');
      if (grew && index >= previousSize) item.classList.add('entering');
      item.appendChild(make('span', 'queue-item-value', formatContainerItem(value)));
      item.appendChild(make('span', 'queue-item-index', index));
      list.appendChild(item);
      items.push(item);
    });
    if (!entry.values.length) list.appendChild(make('div', 'sq-empty', '空队列'));
    panel.appendChild(list);
    panel.dataset.size = String(entry.values.length);
    return { panel: panel, items: items, entry: entry, kind: 'queue' };
  }

  const vizStackQueue = {
    id: 'stack-queue',
    label: '栈 / 队列 / 堆',
    legend: function () {
      return [
        { tone: 'current', label: '栈顶 / 队首 / 堆顶' },
        { tone: 'pointer', label: '队尾' },
        { tone: 'accent', label: '元素' },
        { tone: 'dim', label: '空结构' }
      ];
    },
    build: function () {
      return { root: make('div', 'sq-scene'), panels: [], signature: '', sizes: Object.create(null), width: 460, height: 320 };
    },
    render: function (inst, demo, step, state) {
      const model = extractStackQueue(state, demo);
      if (!model) {
        return renderStateFallback(inst, state, '当前快照缺少栈 / 队列 / 堆列表（变量名含 stack / queue / heap）');
      }
      const signature = JSON.stringify({
        stacks: model.stacks.map(function (entry) { return [entry.key, entry.values]; }),
        queues: model.queues.map(function (entry) { return [entry.key, entry.values]; }),
        heaps: model.heaps.map(function (entry) { return [entry.key, entry.values]; })
      });
      if (signature !== inst.signature) {
        clearNode(inst.root);
        inst.panels = [];
        const previousSizes = inst.sizes || Object.create(null);
        model.stacks.forEach(function (entry) { inst.panels.push(buildStackPanel(entry, previousSizes[entry.key])); });
        model.queues.forEach(function (entry) { inst.panels.push(buildQueuePanel(entry, previousSizes[entry.key])); });
        model.heaps.forEach(function (entry) { inst.panels.push(buildHeapPanel(entry, previousSizes[entry.key])); });
        inst.panels.forEach(function (panel) { inst.root.appendChild(panel.panel); });
        const sizes = Object.create(null);
        model.stacks.concat(model.queues, model.heaps).forEach(function (entry) { sizes[entry.key] = entry.values.length; });
        inst.sizes = sizes;
        inst.signature = signature;
        inst.width = 500;
        inst.height = Math.max(240, 100 + model.stacks.length * 130 + (model.queues.length + model.heaps.length) * 120);
        inst.root.style.width = inst.width + 'px';
        inst.root.style.height = inst.height + 'px';
      }
      const parts = [];
      model.stacks.forEach(function (entry) {
        const top = entry.values.length ? formatContainerItem(entry.values[entry.values.length - 1]) : '空';
        parts.push('栈 ' + entry.key + ' 大小 ' + entry.values.length + ' · 栈顶 ' + top);
      });
      model.queues.forEach(function (entry) {
        const front = entry.values.length ? formatContainerItem(entry.values[0]) : '空';
        const rear = entry.values.length ? formatContainerItem(entry.values[entry.values.length - 1]) : '空';
        parts.push('队列 ' + entry.key + ' 长度 ' + entry.values.length + ' · 队首 ' + front + ' · 队尾 ' + rear);
      });
      model.heaps.forEach(function (entry) {
        const top = entry.values.length ? formatContainerItem(entry.values[0]) : '空';
        parts.push('堆 ' + entry.key + ' 大小 ' + entry.values.length + ' · 堆顶 ' + top);
      });
      if (state.operation !== undefined) parts.push('操作 ' + fmt(state.operation, 24));
      if (state.returned !== undefined) parts.push('返回 ' + fmt(state.returned, 20));
      return { caption: parts.join(' · ') };
    }
  };

  /* ================= 渲染器 10：backtracking 回溯搜索 ================= */

  function noteDepth(note) {
    const text = String(note || '');
    const marker = '递归深度';
    const index = text.lastIndexOf(marker);
    if (index < 0) return null;
    let cursor = index + marker.length;
    while (cursor < text.length && (text.charAt(cursor) === ' ' || text.charAt(cursor) === ':' || text.charAt(cursor) === '：')) cursor += 1;
    let digits = '';
    while (cursor < text.length && text.charAt(cursor) >= '0' && text.charAt(cursor) <= '9') { digits += text.charAt(cursor); cursor += 1; }
    return digits ? Number(digits) : null;
  }

  function extractBacktracking(state, demo, step) {
    const frames = isArr(state.stack) ? state.stack : (isArr(state.frames) ? state.frames : null);
    const pathRaw = pick(state, ['path', 'track', 'route', 'combination', 'subset', 'permutation', 'picked']);
    let path = null;
    if (isArr(pathRaw)) path = pathRaw.slice();
    else if (typeof pathRaw === 'string') path = pathRaw.split('');
    const choices = firstValue(pick(state, ['choices', 'candidates', 'options', 'remaining', 'nums', 'numbers']), firstArrayValue(demo.inputs), null);
    let usedFlags = null;
    const flagsRaw = pick(state, ['used', 'taken', 'pickedFlags']);
    if (isArr(flagsRaw) && flagsRaw.length && flagsRaw.every(function (item) { return typeof item === 'boolean'; })) usedFlags = flagsRaw;
    let usedIndices = null;
    const indicesRaw = pick(state, ['usedIndices', 'usedIndexes', 'chosenIndexes', 'pickedIndices', 'indices']);
    if (isArr(indicesRaw) && indicesRaw.length && indicesRaw.every(function (item) { return asNum(item) !== null; })) usedIndices = indicesRaw.map(asNum);
    const results = pick(state, ['res', 'ans', 'results', 'solutions', 'answers', 'output']);
    const board = firstValue(pick(state, ['board', 'queens']), null);
    const depth = noteDepth(step.note);
    return {
      frames: frames,
      path: path,
      choices: isArr(choices) ? choices.slice(0, 24) : null,
      usedFlags: usedFlags,
      usedIndices: usedIndices,
      results: isArr(results) ? results : null,
      board: normalizeGrid(board),
      depth: depth,
      current: pick(state, ['current', 'choice', 'num', 'row', 'col'])
    };
  }

  function buildBoardGrid(board) {
    const grid = make('div', 'bt-board');
    const rows = board.length;
    const cols = board[0].length;
    const cell = Math.min(26, Math.max(12, Math.floor(220 / Math.max(rows, cols))));
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', ' + cell + 'px)';
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const value = board[row][col];
        const item = make('div', 'bt-board-cell');
        if (value === 'Q' || value === 1 || value === '1' || value === true) item.classList.add('queen');
        item.textContent = value === 'Q' || value === 1 || value === '1' || value === true ? 'Q' : '';
        grid.appendChild(item);
      }
    }
    return grid;
  }

  const vizBacktracking = {
    id: 'backtracking',
    label: '回溯搜索',
    legend: function () {
      return [
        { tone: 'current', label: '当前选择' },
        { tone: 'visited', label: '已在路径中' },
        { tone: 'pointer', label: '候选 / 已用' },
        { tone: 'dim', label: '未选' }
      ];
    },
    build: function () {
      return { root: make('div', 'bt-scene'), signature: '', width: 560, height: 360 };
    },
    render: function (inst, demo, step, state) {
      const model = extractBacktracking(state, demo, step);
      if (!model.path && !model.choices && !model.board && !model.results && model.depth === null && !model.frames) {
        return renderStateFallback(inst, state, '当前快照缺少路径 / 候选 / 棋盘');
      }
      const signature = JSON.stringify({
        frames: model.frames,
        path: model.path,
        choices: model.choices,
        usedFlags: model.usedFlags,
        usedIndices: model.usedIndices,
        results: model.results ? model.results.length : 0,
        board: model.board,
        depth: model.depth
      });
      clearNode(inst.root);
      const scene = make('div', 'bt-inner');
      const depth = model.depth !== null ? model.depth : (model.frames ? model.frames.length : null);
      if (depth !== null || model.frames) {
        const head = make('div', 'bt-depth');
        head.appendChild(make('span', 'bt-depth-label', '递归深度'));
        head.appendChild(make('span', 'bt-depth-value', depth !== null ? depth : model.frames.length));
        if (model.frames) {
          const frameText = model.frames.slice(-4).map(function (frame) { return fmt(frame, 20); }).join(' → ');
          head.appendChild(make('span', 'bt-depth-frames', frameText));
        }
        scene.appendChild(head);
      }
      if (model.path || model.choices) {
        const panel = make('div', 'bt-panel');
        panel.appendChild(make('div', 'bt-panel-title', '当前路径'));
        const track = make('div', 'bt-path');
        const pathValues = model.path || [];
        if (!pathValues.length) track.appendChild(make('span', 'bt-empty', '（空路径，尚未选择）'));
        pathValues.forEach(function (value) {
          track.appendChild(make('span', 'bt-chip', fmt(value, 10)));
          track.appendChild(make('span', 'bt-arrow', '→'));
        });
        panel.appendChild(track);
        scene.appendChild(panel);
      }
      if (model.choices) {
        const panel = make('div', 'bt-panel');
        panel.appendChild(make('div', 'bt-panel-title', '候选集合'));
        const track = make('div', 'bt-choices');
        model.choices.forEach(function (value, index) {
          const item = make('div', 'bt-choice');
          item.appendChild(make('span', 'bt-choice-value', fmt(value, 8)));
          item.appendChild(make('span', 'bt-choice-index', index));
          const used = (model.usedFlags && model.usedFlags[index]) || (model.usedIndices && model.usedIndices.indexOf(index) >= 0);
          if (used) item.classList.add('used');
          if ((model.path || []).some(function (itemValue) { return String(itemValue) === String(value); })) item.classList.add('on-path');
          track.appendChild(item);
        });
        panel.appendChild(track);
        scene.appendChild(panel);
      }
      if (model.board) {
        const panel = make('div', 'bt-panel');
        panel.appendChild(make('div', 'bt-panel-title', '棋盘 / 矩阵'));
        panel.appendChild(buildBoardGrid(model.board));
        scene.appendChild(panel);
      }
      if (model.results) {
        const panel = make('div', 'bt-panel');
        panel.appendChild(make('div', 'bt-panel-title', '已找到 ' + model.results.length + ' 个解'));
        const track = make('div', 'bt-results');
        model.results.slice(0, 6).forEach(function (value) { track.appendChild(make('span', 'bt-result', fmt(value, 24))); });
        if (model.results.length > 6) track.appendChild(make('span', 'bt-empty', '…'));
        panel.appendChild(track);
        scene.appendChild(panel);
      }
      inst.root.appendChild(scene);
      inst.width = 560;
      inst.height = Math.max(240, 80 + ((model.path || model.choices) ? 64 : 0) + (model.choices ? 110 : 0) + (model.board ? 210 : 0) + (model.results ? 80 : 0));
      inst.root.style.width = inst.width + 'px';
      inst.root.style.height = inst.height + 'px';
      inst.signature = signature;
      const parts = [];
      if (depth !== null) parts.push('递归深度 ' + depth);
      if (model.path) parts.push('路径长度 ' + model.path.length);
      if (model.results) parts.push('已找到 ' + model.results.length + ' 个解');
      return { caption: parts.join(' · ') };
    }
  };

  /* ================= 渲染器 11：design 操作流水线 ================= */

  /** 把设计类操作对象 {method, args, kwargs} 转成可读标签，如 put(1, 1)。 */
  function operationLabel(op) {
    if (isObj(op)) {
      const method = fmt(firstValue(op.method, op.op, op.name, op.action, op.type, 'op'), 30);
      const args = isArr(op.args) ? op.args : [];
      const kwargs = isObj(op.kwargs) ? op.kwargs : {};
      const pieces = args.map(function (value) { return fmt(value, 20); });
      Object.keys(kwargs).forEach(function (key) { pieces.push(key + '=' + fmt(kwargs[key], 20)); });
      return method + '(' + pieces.join(', ') + ')';
    }
    return fmt(op, 60);
  }

  /** 去掉空白后比较操作文本，兼容后端 operation='put(1, 1)' 与标签 'put(1,1)'。 */
  function normalizeOperationText(text) {
    return String(text === null || text === undefined ? '' : text).split(' ').join('');
  }

  function extractDesign(state, demo) {
    const inputs = isObj(demo.inputs) ? demo.inputs : {};
    let ops = firstValue(pick(inputs, ['operations', 'ops', 'actions']), pick(state, ['operations', 'ops', 'actions']));
    if (!isArr(ops)) ops = null;
    const currentOperation = firstValue(state.operation, state.op, state.call);
    let currentIndex = asNum(firstValue(state.index, state.i, state.step, state.pos, state.cursor));
    let matchIndices = null;
    if (ops && has(currentOperation)) {
      const operationText = normalizeOperationText(currentOperation);
      matchIndices = [];
      ops.forEach(function (op, index) {
        if (normalizeOperationText(operationLabel(op)) === operationText) matchIndices.push(index);
      });
    }
    const returned = firstValue(state.returned, state.return, state.output);
    const inputKeys = isObj(demo.inputs) ? Object.keys(demo.inputs) : [];
    const attrs = [];
    Object.keys(state).forEach(function (key) {
      if (key === 'operation' || key === 'returned' || key === 'return' || key === 'output' || key === 'highlight') return;
      // inputs 里的 className/constructor/operations 是调用序列，不是实例属性快照。
      if (inputKeys.indexOf(key) >= 0 && key !== 'operation') return;
      attrs.push({ key: key, value: state[key] });
    });
    return {
      ops: ops,
      currentIndex: currentIndex,
      matchIndices: matchIndices,
      currentOperation: currentOperation,
      returned: returned,
      attrs: attrs,
      result: demo.result,
      documented: pick(inputs, ['documentedOutput', 'expectedOutput']),
      className: pick(inputs, ['className', 'class'])
    };
  }

  const vizDesign = {
    id: 'design',
    label: '操作流水线',
    legend: function () {
      return [
        { tone: 'current', label: '当前操作' },
        { tone: 'visited', label: '已完成' },
        { tone: 'dim', label: '待执行' },
        { tone: 'accent', label: '实例属性 / 返回值' }
      ];
    },
    build: function () {
      return { root: make('div', 'design-scene'), signature: '', width: 620, height: 360 };
    },
    render: function (inst, demo, step, state, stepIndex) {
      const model = extractDesign(state, demo);
      if (!model.ops && model.currentOperation === undefined && !model.attrs.length) {
        return renderStateFallback(inst, state, '当前快照缺少操作序列（operation / operations）');
      }
      if (model.ops && Number.isInteger(stepIndex) && stepIndex >= 0 && stepIndex < model.ops.length &&
          (!model.matchIndices || model.matchIndices.indexOf(stepIndex) >= 0)) {
        model.currentIndex = stepIndex;
      } else if (model.matchIndices && model.matchIndices.length) {
        if (model.matchIndices.length === 1) {
          model.currentIndex = model.matchIndices[0];
        } else if (Number.isInteger(stepIndex)) {
          let nearest = model.matchIndices[0];
          let bestDist = Math.abs(nearest - stepIndex);
          model.matchIndices.forEach(function (index) {
            const dist = Math.abs(index - stepIndex);
            if (dist < bestDist) { bestDist = dist; nearest = index; }
          });
          model.currentIndex = nearest;
        } else {
          model.currentIndex = model.matchIndices[0];
        }
      } else if (model.currentIndex !== null && model.ops && model.currentIndex >= model.ops.length) {
        model.currentIndex = null;
      }
      clearNode(inst.root);
      const scene = make('div', 'design-inner');
      if (model.className) scene.appendChild(make('div', 'design-class', '设计类：' + fmt(model.className, 30)));
      if (model.ops) {
        const line = make('div', 'design-pipeline');
        model.ops.forEach(function (op, index) {
          const item = make('div', 'design-op');
          item.appendChild(make('span', 'design-op-index', index + 1));
          item.appendChild(make('span', 'design-op-label', fmt(operationLabel(op), 42)));
          if (model.currentIndex !== null) {
            if (index < model.currentIndex) item.classList.add('done');
            else if (index === model.currentIndex) item.classList.add('current');
            else item.classList.add('pending');
          }
          line.appendChild(item);
        });
        scene.appendChild(line);
      }
      const current = make('div', 'design-current');
      current.appendChild(make('span', 'design-current-label', '当前操作'));
      current.appendChild(make('span', 'design-current-value', model.currentOperation !== undefined ? fmt(model.currentOperation, 60) : '（未开始）'));
      if (model.returned !== undefined) {
        current.appendChild(make('span', 'design-returned', '返回 ' + fmt(model.returned, 24)));
      }
      scene.appendChild(current);
      const attrs = make('div', 'design-attrs');
      model.attrs.forEach(function (attr) {
        const card = make('div', 'design-attr');
        card.appendChild(make('span', 'design-attr-key', attr.key));
        card.appendChild(valueView(attr.value));
        attrs.appendChild(card);
      });
      if (model.attrs.length) scene.appendChild(attrs);
      if (model.result !== undefined) {
        const result = make('div', 'design-result');
        result.appendChild(make('span', 'design-result-label', '演示结果'));
        result.appendChild(valueView(model.result));
        scene.appendChild(result);
      }
      inst.root.appendChild(scene);
      inst.width = 620;
      const pipelineRows = model.ops ? Math.max(1, Math.ceil(model.ops.length / 5)) : 0;
      inst.height = Math.max(300, 92 + pipelineRows * 58 + 58 + Math.min(model.attrs.length, 8) * 50 + (model.result !== undefined ? 58 : 0));
      inst.root.style.width = inst.width + 'px';
      inst.root.style.height = inst.height + 'px';
      const parts = [];
      if (model.className) parts.push('类 ' + fmt(model.className, 24));
      if (model.ops) parts.push('操作 ' + (model.currentIndex !== null ? model.currentIndex + 1 : 0) + ' / ' + model.ops.length);
      if (model.returned !== undefined) parts.push('返回 ' + fmt(model.returned, 16));
      return { caption: parts.join(' · ') };
    }
  };

  /* ================= 渲染器 12：scalar 状态变量 ================= */

  const vizScalar = {
    id: 'scalar',
    label: '状态变量',
    legend: function () {
      return [
        { tone: 'current', label: '本步变化字段' },
        { tone: 'accent', label: '普通字段' },
        { tone: 'dim', label: '结果字段' }
      ];
    },
    build: function () {
      return { root: make('div', 'scalar-scene'), signature: '', width: 520, height: 300 };
    },
    render: function (inst, demo, step, state) {
      const keys = Object.keys(state);
      if (!keys.length) {
        return { unavailable: true, caption: '当前快照为空', message: '当前步骤没有可展示的状态变量' };
      }
      const highlights = isArr(step.highlight) ? step.highlight.map(String) : [];
      const ordered = keys.slice().sort(function (a, b) {
        const ah = highlights.indexOf(a) >= 0 ? 0 : 1;
        const bh = highlights.indexOf(b) >= 0 ? 0 : 1;
        return ah - bh;
      });
      const shown = ordered.slice(0, 24);
      const scene = make('div', 'scalar-inner');
      shown.forEach(function (key) {
        const card = make('div', 'scalar-card');
        if (highlights.indexOf(key) >= 0) card.classList.add('active');
        if (key === 'result' || key === 'answer' || key === 'res') card.classList.add('result');
        card.appendChild(make('span', 'scalar-key', key));
        card.appendChild(valueView(state[key]));
        scene.appendChild(card);
      });
      if (ordered.length > shown.length) scene.appendChild(make('div', 'scalar-more', '另有 ' + (ordered.length - shown.length) + ' 个字段，见右侧变量表'));
      clearNode(inst.root);
      inst.root.appendChild(scene);
      inst.width = 540;
      inst.height = Math.max(220, 80 + Math.ceil(shown.length / 2) * 54);
      inst.root.style.width = inst.width + 'px';
      inst.root.style.height = inst.height + 'px';
      const parts = ['状态字段 ' + keys.length + ' 个'];
      if (highlights.length) parts.push('本步变化 ' + highlights.join(', '));
      if (has(state.result)) parts.push('结果 ' + fmt(state.result, 20));
      return { caption: parts.join(' · ') };
    }
  };


  Object.assign(window.XingtuAlgoLab.renderers, {
    string: vizString,
    'stack-queue': vizStackQueue,
    backtracking: vizBacktracking,
    design: vizDesign,
    scalar: vizScalar
  });
})();
