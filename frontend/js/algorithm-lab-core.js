/* 星途 · 算法交互实验室 · 核心常量、工具与快照读取 */
(function () {
  'use strict';

  /* ================= 常量 ================= */

  const RETURN_LIST = '/#space/practice/hot100';
  const MAX_STEPS = 4000;
  const DEFAULT_SPEED = 800;
  const SPEED_OPTIONS = [[1600, '慢'], [800, '标准'], [350, '快']];
  const POINTER_LABELS = { left: 'L', right: 'R', mid: 'M', l: 'L', r: 'R', slow: 'S', fast: 'F', start: 'S', end: 'E', low: 'L', high: 'H', pivot: 'P', cur: 'C', current: 'C', index: 'I', pos: 'P', match: 'M', ptr: 'P', next: 'N', prev: 'P', h: 'H' };
  const VIZ_LABELS = {
    grid: '三维网格', matrix: '矩阵立方体', array: '数组与指针', dp: '动态规划状态表',
    tree: '树结构遍历', 'linked-list': '链表指针', graph: '图与遍历', string: '字符串匹配',
    'stack-queue': '栈 / 队列', backtracking: '回溯搜索', design: '操作流水线', scalar: '状态变量'
  };
  /** 每个可视化类型的默认视角：网格/矩阵保留明显 3D，文本类只做轻微透视保证可读。 */
  const DEFAULT_POSES = {
    grid: { tilt: 58, angle: -28 },
    matrix: { tilt: 55, angle: -25 },
    dp: { tilt: 30, angle: -12 },
    tree: { tilt: 16, angle: -6 },
    'linked-list': { tilt: 22, angle: -10 },
    graph: { tilt: 8, angle: 0 },
    array: { tilt: 26, angle: -12 },
    string: { tilt: 22, angle: -8 },
    'stack-queue': { tilt: 10, angle: -5 },
    backtracking: { tilt: 12, angle: -5 },
    design: { tilt: 7, angle: -4 },
    scalar: { tilt: 10, angle: -4 }
  };

  /* ================= 基础工具 ================= */

  /** HTML 转义，所有来自接口的文本都必须经过它。 */
  function esc(value) {
    return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function (ch) {
      if (ch === '&') return '&amp;';
      if (ch === '<') return '&lt;';
      if (ch === '>') return '&gt;';
      if (ch === '"') return '&quot;';
      return '&#39;';
    });
  }

  function isObj(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
  function isArr(value) { return Array.isArray(value); }
  function has(value) { return value !== undefined && value !== null; }
  function clampNum(value, min, max) { return Math.min(max, Math.max(min, value)); }

  /** 宽松数字解析：接口里数字可能是 3 或 "3"。 */
  function asNum(value) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
    return null;
  }

  /** 从对象中按候选键顺序取第一个非空字段。 */
  function pick(source, keys) {
    if (!isObj(source)) return undefined;
    for (let index = 0; index < keys.length; index += 1) {
      const value = source[keys[index]];
      if (value !== undefined && value !== null) return value;
    }
    return undefined;
  }

  function firstValue() {
    for (let index = 0; index < arguments.length; index += 1) {
      if (arguments[index] !== undefined && arguments[index] !== null) return arguments[index];
    }
    return undefined;
  }

  /** 把任意快照值压缩成可读文本，用于变量表 / 卡片；depth 限制嵌套展开层数。 */
  function fmt(value, limit, depth) {
    const cap = typeof limit === 'number' ? limit : 48;
    const level = typeof depth === 'number' ? depth : 0;
    if (value === null || value === undefined) return '—';
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'number' || typeof value === 'bigint') return String(value);
    if (typeof value === 'string') return value.length > cap ? value.slice(0, cap) + '…' : value;
    if (isArr(value)) {
      if (value.length === 0) return '[]';
      if (isArr(value[0])) {
        if (level >= 2) return value.length + '×' + (isArr(value[0]) ? value[0].length : 0) + ' 表格';
        const shownRows = value.slice(0, 4).map(function (row) {
          if (!isArr(row)) return fmt(row, 12, level + 1);
          const items = row.slice(0, 4).map(function (item) { return fmt(item, 12, level + 1); });
          return '[' + items.join(', ') + (row.length > 4 ? ', …' : '') + ']';
        });
        return '[' + shownRows.join(', ') + (value.length > 4 ? ', …' : '') + ']';
      }
      const flat = value.every(function (item) { return typeof item === 'number' || typeof item === 'string' || typeof item === 'boolean'; });
      if (flat) {
        const shown = value.slice(0, 8).map(function (item) { return typeof item === 'string' ? JSON.stringify(item) : String(item); });
        return '[' + shown.join(', ') + (value.length > 8 ? ', … 共 ' + value.length + ' 项]' : ']');
      }
      if (level >= 2) return '[' + value.length + ' 项]';
      return '[' + value.slice(0, 4).map(function (item) { return fmt(item, 16, level + 1); }).join(', ') + (value.length > 4 ? ', …' : '') + ']';
    }
    if (isObj(value)) {
      if (typeof value.__type__ === 'string') {
        const items = isArr(value.values) ? value.values : [];
        const shown = items.slice(0, 8).map(function (item) { return fmt(item, 16, level + 1); });
        return value.__type__ + '[' + shown.join(', ') + (items.length > 8 ? ', …' : '') + ']';
      }
      const keys = Object.keys(value);
      if (level >= 3) return '{' + keys.length + ' 个字段}';
      if (keys.length <= 4) {
        const parts = keys.map(function (key) { return key + ': ' + fmt(value[key], 20, level + 1); });
        return '{' + parts.join(', ') + '}';
      }
      return '{' + keys.slice(0, 5).join(', ') + ', …}';
    }
    return String(value);
  }

  /** 创建 DOM 元素。 */
  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svgNode(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) { node.setAttribute(key, String(attrs[key])); });
    }
    return node;
  }

  /** 规范化“已访问集合”：支持 [[r,c]]、二维布尔表、对象映射、标量数组。 */
  function markSet(raw) {
    const set = Object.create(null);
    if (raw === undefined || raw === null) return set;
    if (isArr(raw)) {
      raw.forEach(function (item) {
        if (isArr(item) && item.length >= 2) {
          const row = asNum(item[0]);
          const col = asNum(item[1]);
          if (row !== null && col !== null) set[row + ',' + col] = true;
        } else if (isObj(item)) {
          const inner = firstValue(item.id, item.value, item.val, item.index, item.key);
          if (has(inner)) set[String(inner)] = true;
          const row = asNum(firstValue(item.r, item.row));
          const col = asNum(firstValue(item.c, item.col));
          if (row !== null && col !== null) set[row + ',' + col] = true;
        } else if (has(item)) {
          set[String(item)] = true;
        }
      });
    } else if (isObj(raw)) {
      Object.keys(raw).forEach(function (key) { if (raw[key]) set[key] = true; });
    } else {
      set[String(raw)] = true;
    }
    return set;
  }

  /** 节点是否命中标记集合（同时比较 id / 值 / 下标）。 */
  function matchMark(ids, set) {
    if (!ids || !set) return false;
    for (let index = 0; index < ids.length; index += 1) {
      if (set[String(ids[index])]) return true;
    }
    return false;
  }

  function countKeys(map) {
    let total = 0;
    Object.keys(map).forEach(function (key) { if (map[key]) total += 1; });
    return total;
  }

  /** 把坐标值规范成 [row, col]。 */
  function coordOf(value) {
    if (isArr(value) && value.length >= 2) {
      const row = asNum(value[0]);
      const col = asNum(value[1]);
      if (row !== null && col !== null) return [row, col];
    }
    if (isObj(value)) {
      const row = asNum(firstValue(value.r, value.row, value.i));
      const col = asNum(firstValue(value.c, value.col, value.j));
      if (row !== null && col !== null) return [row, col];
    }
    if (typeof value === 'string') {
      const parts = value.split(',');
      if (parts.length === 2) {
        const row = asNum(parts[0]);
        const col = asNum(parts[1]);
        if (row !== null && col !== null) return [row, col];
      }
    }
    return null;
  }

  /** 规范化二维网格：支持数字/字符二维数组，也支持字符串行。 */
  function normalizeGrid(value) {
    if (!isArr(value) || value.length === 0) return null;
    if (value.every(function (row) { return typeof row === 'string'; })) {
      return value.map(function (row) { return row.split(''); });
    }
    if (value.every(function (row) { return isArr(row) && row.length > 0; })) {
      return value.map(function (row) { return row.slice(); });
    }
    return null;
  }

  /** 单元格取值是否为 truthy 的陆地/1。 */
  function isTruthyCell(value) {
    return value === true || value === 1 || value === '1';
  }

  /** 判断是否是 0/1 二值网格（决定用陆地/水域配色）。 */
  function isBinaryGrid(grid) {
    for (let row = 0; row < grid.length; row += 1) {
      for (let col = 0; col < grid[row].length; col += 1) {
        const value = grid[row][col];
        if (!(value === true || value === false || value === 0 || value === 1 || value === '0' || value === '1')) return false;
      }
    }
    return true;
  }

  /* ================= 快照读取 ================= */

  /** 旧版追踪把状态字段直接放在 step 顶层，这里做兼容提取。 */
  function legacyState(step) {
    const state = {};
    Object.keys(step).forEach(function (key) {
      if (key === 'line' || key === 'note' || key === 'highlight' || key === 'state' || key === 'lineNumber') return;
      state[key] = step[key];
    });
    return state;
  }

  /** 合并 demo.inputs 与当前步快照：inputs 提供静态结构，快照覆盖动态状态。 */
  function stateOf(demo, step) {
    const state = {};
    if (isObj(demo.inputs)) {
      Object.keys(demo.inputs).forEach(function (key) { state[key] = demo.inputs[key]; });
    }
    const raw = isObj(step.state) ? step.state : legacyState(step);
    Object.keys(raw).forEach(function (key) { state[key] = raw[key]; });
    return state;
  }

  /** 从数组类字段中提取一维数组。 */
  function pickArray(state, demo, keys) {
    const sources = [state, demo.inputs];
    for (let sourceIndex = 0; sourceIndex < sources.length; sourceIndex += 1) {
      const source = sources[sourceIndex];
      for (let keyIndex = 0; keyIndex < keys.length; keyIndex += 1) {
        const raw = source ? source[keys[keyIndex]] : undefined;
        if (isArr(raw) && raw.every(function (item) { return !isArr(item) && !isObj(item); })) return raw.slice();
      }
    }
    return null;
  }

  /** 指针标签：L / R / M / i / j ... */
  function pointerLabel(key) {
    const name = String(key);
    return POINTER_LABELS[name] || name;
  }

  /** 读取当前数组上的指针（数字下标）。 */
  function pointersOf(state, demo, length) {
    const found = [];
    const seen = Object.create(null);
    const explicit = isObj(state.pointers) ? state.pointers : null;
    const configured = demo.layout && isArr(demo.layout.pointers) ? demo.layout.pointers.map(String) : null;
    // Empty is intentional. Scalars (x, k, cur, etc.) are not implicit indices.
    const keys = configured || Object.keys(explicit || {});
    keys.forEach(function (key) {
      const raw = explicit && explicit[key] !== undefined ? explicit[key] : state[key];
      const index = asNum(raw);
      if (!Number.isInteger(index) || index < 0 || index > length) return;
      const id = String(key);
      if (seen[id]) return;
      seen[id] = true;
      found.push({ key: id, label: pointerLabel(id), index: index });
    });
    return found;
  }

  /** 选择立方体尺寸，避免大网格溢出舞台。 */
  function cubeCellSize(rows, cols, limit) {
    const maxSide = Math.max(rows, cols);
    if (maxSide <= 5) return 64;
    if (maxSide <= 7) return 52;
    if (maxSide <= 10) return 40;
    if (maxSide <= 14) return 32;
    if (maxSide <= 20) return 24;
    return Math.max(14, Math.floor(limit / maxSide));
  }

  /** 共用几何：生成三维立方体网格（grid / matrix 两个渲染器语义各自独立）。 */
  function buildCubeCells(inst, grid, cell, contentFor) {
    const rows = grid.length;
    const cols = grid[0].length;
    const depth = Math.max(12, Math.round(cell * 0.62));
    clearNode(inst.root);
    inst.cells = [];
    inst.rows = rows;
    inst.cols = cols;
    inst.cell = cell;
    inst.depth = depth;
    inst.width = cols * cell;
    inst.height = rows * cell;
    inst.root.style.width = inst.width + 'px';
    inst.root.style.height = inst.height + 'px';
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const cube = make('div', 'cube');
        cube.style.setProperty('--cell', cell + 'px');
        cube.style.setProperty('--depth', depth + 'px');
        cube.style.left = (col * cell) + 'px';
        cube.style.top = (row * cell) + 'px';
        cube.title = '(' + row + ', ' + col + ')';
        const top = make('div', 'top');
        top.textContent = contentFor(row, col);
        cube.appendChild(top);
        cube.appendChild(make('div', 'front'));
        cube.appendChild(make('div', 'side'));
        inst.root.appendChild(cube);
        inst.cells.push({ cube: cube, top: top, row: row, col: col, key: row + ',' + col });
      }
    }
  }

  /** 缺字段时的统一降级：展示当前快照的状态变量卡，避免舞台空白。 */
  function renderStateFallback(inst, state, message) {
    clearNode(inst.root);
    const wrap = make('div', 'fallback-state');
    wrap.appendChild(make('p', 'fallback-note', message));
    const cards = make('div', 'fallback-cards');
    const keys = Object.keys(state).slice(0, 10);
    keys.forEach(function (key) {
      const card = make('div', 'fallback-card');
      card.appendChild(make('span', 'fallback-key', key));
      card.appendChild(valueView(state[key]));
      cards.appendChild(card);
    });
    if (!keys.length) cards.appendChild(make('div', 'fallback-card', '当前步骤没有状态变量'));
    wrap.appendChild(cards);
    inst.root.appendChild(wrap);
    inst.width = 540;
    inst.height = Math.max(220, 100 + Math.ceil(keys.length / 2) * 56);
    inst.root.style.width = inst.width + 'px';
    inst.root.style.height = inst.height + 'px';
    return { fallback: true, caption: message + ' · 已降级为状态变量卡' };
  }


  function firstArrayValue(source) {
    if (!isObj(source)) return null;
    const keys = Object.keys(source);
    for (let index = 0; index < keys.length; index += 1) {
      const value = source[keys[index]];
      if (isArr(value) && value.length > 0 && value.every(function (item) { return !isArr(item) && !isObj(item); })) return value.slice();
    }
    return null;
  }

  /** 值卡片：一维数组显示 chips；[[k,v]] 保序对显示 k → v；其它显示格式化文本。 */
  function valueView(value) {
    if (isArr(value) && value.length > 0 && value.length <= 16 && value.every(function (item) { return !isArr(item) && !isObj(item); })) {
      const chips = make('div', 'value-chips');
      value.forEach(function (item) { chips.appendChild(make('span', 'value-chip', fmt(item, 10))); });
      return chips;
    }
    if (isArr(value) && value.length > 0 && value.length <= 12 && value.every(function (item) {
      return isArr(item) && item.length <= 4 && item.every(function (part) { return !isArr(part) && !isObj(part); });
    })) {
      const chips = make('div', 'value-chips');
      value.forEach(function (item) {
        chips.appendChild(make('span', 'value-chip', item.map(function (part) { return fmt(part, 10); }).join(' → ')));
      });
      return chips;
    }
    return make('span', 'value-text', fmt(value, 80));
  }

  window.XingtuAlgoLab = {
    RETURN_LIST, MAX_STEPS, DEFAULT_SPEED, SPEED_OPTIONS, POINTER_LABELS, VIZ_LABELS, DEFAULT_POSES, esc, isObj, isArr, has, clampNum, asNum, pick, firstValue, fmt, make, clearNode, SVG_NS, svgNode, markSet, matchMark, countKeys, coordOf, normalizeGrid, isTruthyCell, isBinaryGrid, legacyState, stateOf, pickArray, pointerLabel, pointersOf, cubeCellSize, buildCubeCells, renderStateFallback, firstArrayValue, valueView,
    renderers: {}
  };
})();
