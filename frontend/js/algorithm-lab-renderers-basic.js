/* 星途 · 算法交互实验室 · 基础数据结构渲染器 (grid / matrix / array / dp) */
(function () {
  'use strict';
  const { RETURN_LIST, MAX_STEPS, DEFAULT_SPEED, SPEED_OPTIONS, POINTER_LABELS, VIZ_LABELS, DEFAULT_POSES, esc, isObj, isArr, has, clampNum, asNum, pick, firstValue, fmt, make, clearNode, SVG_NS, svgNode, markSet, matchMark, countKeys, coordOf, normalizeGrid, isTruthyCell, isBinaryGrid, legacyState, stateOf, pickArray, pointerLabel, pointersOf, cubeCellSize, buildCubeCells, renderStateFallback, firstArrayValue, valueView } = window.XingtuAlgoLab;

  /* ================= 渲染器 1：grid 三维网格 ================= */

  const vizGrid = {
    id: 'grid',
    label: '三维网格 · DFS / BFS',
    legend: function () {
      return [
        { tone: 'current', label: '当前格' },
        { tone: 'visited', label: '已访问' },
        { tone: 'accent', label: '陆地 / 元素' },
        { tone: 'dim', label: '水域 / 空' }
      ];
    },
    build: function () {
      return { root: make('div', 'grid-scene'), cells: null, rows: 0, cols: 0, cell: 56, grid: null, width: 320, height: 256 };
    },
    render: function (inst, demo, step, state) {
      const grid = normalizeGrid(firstValue(pick(state, ['grid', 'matrix', 'board', 'cells', 'maze']), pick(demo.inputs, ['grid', 'matrix', 'board']), inst.grid));
      if (!grid) {
        return renderStateFallback(inst, state, '当前快照缺少二维网格（state.grid）');
      }
      const cell = cubeCellSize(grid.length, grid[0].length, 600);
      const signature = grid.length + 'x' + grid[0].length + '@' + cell;
      if (signature !== inst.signature) {
        buildCubeCells(inst, grid, cell, function (row, col) {
          const value = grid[row][col];
          if (isBinaryGrid(grid)) return isTruthyCell(value) ? '1' : '';
          return fmt(value, 3);
        });
        inst.signature = signature;
        inst.baseGrid = grid.map(function (row) { return row.slice(); });
        inst.lastGrid = grid.map(function (row) { return row.slice(); });
      }
      inst.grid = grid;
      const binary = isBinaryGrid(grid);
      const visited = markSet(pick(state, ['visited', 'seen', 'explored', 'marked', 'closed']));
      let current = coordOf(pick(state, ['current', 'cur', 'cell', 'pos', 'position', 'node']));
      if (!current) {
        // 官方参考解常在 dfs(i, j) 内层帧留下 i/j，可视为当前格。
        const row = asNum(firstValue(state.i, state.r));
        const col = asNum(firstValue(state.j, state.c));
        if (row !== null && col !== null) current = [row, col];
      }
      let flooded = 0;
      const baseGrid = inst.baseGrid || grid;
      const lastGrid = inst.lastGrid || grid;
      const numericStates = !binary && grid.every(function (row) {
        return row.every(function (value) {
          const numeric = asNum(value);
          return numeric !== null && numeric >= 0 && numeric <= 9 && Math.round(numeric) === numeric;
        });
      });
      inst.cells.forEach(function (cellInfo) {
        const value = grid[cellInfo.row][cellInfo.col];
        const baseValue = baseGrid[cellInfo.row] ? baseGrid[cellInfo.row][cellInfo.col] : value;
        const classes = ['cube'];
        if (binary) {
          if (isTruthyCell(value)) classes.push('land');
          else if (isTruthyCell(baseValue) && !isTruthyCell(value)) { classes.push('visited'); flooded += 1; }
          else classes.push('water');
        } else if (numericStates) {
          // 多态网格按数值着色：0 空、1 待处理、2 已处理，其余值依次用状态色。
          const numeric = asNum(value);
          classes.push(numeric === 0 ? 'water' : 'value-' + String(numeric));
        } else {
          classes.push('neutral');
        }
        if (visited[cellInfo.key]) classes.push('visited');
        if (current && current[0] === cellInfo.row && current[1] === cellInfo.col) classes.push('current');
        const lastValue = lastGrid[cellInfo.row] ? lastGrid[cellInfo.row][cellInfo.col] : value;
        if (binary && String(lastValue) !== String(value)) classes.push('changed');
        cellInfo.cube.className = classes.join(' ');
        if (!binary) cellInfo.top.textContent = fmt(value, 3);
      });
      inst.lastGrid = grid.map(function (row) { return row.slice(); });
      const parts = ['网格 ' + grid.length + '×' + grid[0].length];
      const count = pick(state, ['count', 'islands', 'answer', 'total', 'result']);
      if (count !== undefined) parts.push('计数 ' + fmt(count, 16));
      if (current) parts.push('当前 (' + current[0] + ', ' + current[1] + ')');
      if (flooded > 0) parts.push('已处理 ' + flooded + ' 格');
      if (countKeys(visited) > 0) parts.push('已访问 ' + countKeys(visited));
      const stack = pick(state, ['stack', 'dfsStack']);
      if (isArr(stack)) parts.push('递归栈 ' + stack.length + ' 层');
      return { caption: parts.join(' · ') };
    }
  };

  /* ================= 渲染器 2：matrix 矩阵立方体 ================= */

  const vizMatrix = {
    id: 'matrix',
    label: '矩阵 · 立方体阵列',
    legend: function () {
      return [
        { tone: 'current', label: '当前元素' },
        { tone: 'visited', label: '已处理' },
        { tone: 'accent', label: '矩阵值' },
        { tone: 'pointer', label: '行列高亮' }
      ];
    },
    build: function () {
      return { root: make('div', 'matrix-scene'), cells: null, rows: 0, cols: 0, cell: 56, signature: '', width: 320, height: 256 };
    },
    render: function (inst, demo, step, state) {
      const grid = normalizeGrid(firstValue(pick(state, ['matrix', 'grid', 'board', 'table', 'cells']), pick(demo.inputs, ['matrix', 'grid', 'board']), inst.grid));
      if (!grid) {
        return renderStateFallback(inst, state, '当前快照缺少矩阵（state.matrix / state.grid）');
      }
      const cell = cubeCellSize(grid.length, grid[0].length, 600);
      const signature = grid.length + 'x' + grid[0].length + '@' + cell;
      if (signature !== inst.signature) {
        buildCubeCells(inst, grid, cell, function (row, col) { return fmt(grid[row][col], 4); });
        inst.cells.forEach(function (cellInfo) {
          cellInfo.cube.classList.add('matrix-cube');
        });
        inst.signature = signature;
      }
      inst.grid = grid;
      const visited = markSet(pick(state, ['visited', 'seen', 'visitedCells', 'done']));
      let current = coordOf(pick(state, ['current', 'cur', 'cell', 'pos']));
      const rowIndex = asNum(firstValue(state.i, state.row, state.r));
      const colIndex = asNum(firstValue(state.j, state.col, state.c));
      if (!current && rowIndex !== null && colIndex !== null) current = [rowIndex, colIndex];
      const cols = grid[0].length;
      const flatMid = asNum(state.mid);
      const flatLeft = asNum(state.left);
      const flatRight = asNum(state.right);
      const hasFlatRange = flatMid !== null && flatLeft !== null && flatRight !== null && cols > 0;
      if (!current && flatMid !== null && cols > 0 && flatMid >= 0 && flatMid < grid.length * cols) {
        current = [Math.floor(flatMid / cols), flatMid % cols];
      }
      const focusRow = asNum(firstValue(state.row, state.r, rowIndex));
      const focusCol = asNum(firstValue(state.col, state.c, colIndex));
      inst.cells.forEach(function (cellInfo) {
        const classes = ['cube', 'matrix-cube'];
        const key = cellInfo.key;
        const flatIndex = cellInfo.row * cols + cellInfo.col;
        if (visited[key]) classes.push('visited');
        if (hasFlatRange && (flatIndex < flatLeft || flatIndex > flatRight)) classes.push('excluded');
        if (focusRow !== null && cellInfo.row === focusRow) classes.push('focus-line');
        if (focusCol !== null && cellInfo.col === focusCol) classes.push('focus-line');
        if (current && current[0] === cellInfo.row && current[1] === cellInfo.col) classes.push('current');
        cellInfo.cube.className = classes.join(' ');
        cellInfo.top.textContent = fmt(grid[cellInfo.row][cellInfo.col], 4);
      });
      const parts = ['矩阵 ' + grid.length + '×' + grid[0].length];
      if (current) parts.push('当前 [' + current[0] + '][' + current[1] + '] = ' + fmt(grid[current[0]] ? grid[current[0]][current[1]] : ''));
      return { caption: parts.join(' · ') };
    }
  };

  /* ================= 渲染器 3：array 数组与指针 ================= */

  /** 常见数组入参名；找不到时再按 demo.inputs 的形状扫描。 */
  const ARRAY_KEYS = ['nums', 'arr', 'array', 'values', 'vals', 'height', 'prices', 'temperatures', 'a', 'numbers', 'items', 'seq', 'coins', 'weights', 'ratings'];

  function scanStateArray(state) {
    const skip = { stack: 1, queue: 1, res: 1, ans: 1, results: 1, path: 1, track: 1, visited: 1, seen: 1, order: 1, dp: 1, table: 1, grid: 1, matrix: 1, board: 1, output: 1, mapping: 1, directions: 1, indegree: 1 };
    const keys = Object.keys(state);
    for (let index = keys.length - 1; index >= 0; index -= 1) {
      const key = keys[index];
      if (skip[key]) continue;
      const value = state[key];
      if (isArr(value) && value.length > 0 && value.length <= 80 && value.every(function (item) { return !isArr(item) && !isObj(item); })) return value.slice();
    }
    return null;
  }

  function extractArrayValues(state, demo, fallback) {
    const explicit = pickArray(state, demo, ARRAY_KEYS);
    if (explicit && explicit.length) return explicit;
    const fromInputs = firstArrayValue(demo.inputs);
    if (fromInputs) return fromInputs;
    const fromState = scanStateArray(state);
    if (fromState) return fromState;
    return fallback || null;
  }

  function appendPointerChip(container, pointer) {
    if (!container) return;
    const chip = make('span', 'array-pointer', pointer.label);
    chip.title = '指针 ' + pointer.key + ' = ' + pointer.index;
    container.appendChild(chip);
  }

  function buildArrayCells(inst, values, cell) {
    clearNode(inst.root);
    inst.cells = [];
    inst.endpoint = null;
    inst.cell = cell;
    const width = values.length * (cell + 12) + 12 + (values.length <= 30 ? cell + 12 : 0) + 48;
    inst.width = width;
    inst.height = cell + 150;
    inst.root.style.width = inst.width + 'px';
    inst.root.style.height = inst.height + 'px';
    values.forEach(function (value, index) {
      const item = make('div', 'array-cell');
      item.style.width = cell + 'px';
      const pointers = make('div', 'array-pointers');
      const strong = make('strong', 'array-value', fmt(value, 8));
      const caption = make('span', 'array-index', index);
      item.appendChild(pointers);
      item.appendChild(strong);
      item.appendChild(caption);
      item.title = '下标 ' + index + ' = ' + fmt(value, 40);
      inst.root.appendChild(item);
      inst.cells.push({ cell: item, pointers: pointers, value: strong, index: index });
    });
    if (values.length > 0 && values.length <= 30) {
      const endpoint = make('div', 'array-cell endpoint');
      endpoint.style.width = cell + 'px';
      const pointers = make('div', 'array-pointers');
      endpoint.appendChild(pointers);
      endpoint.appendChild(make('strong', 'array-value', '∅'));
      endpoint.appendChild(make('span', 'array-index', values.length));
      endpoint.title = '数组边界（越界位置）';
      inst.root.appendChild(endpoint);
      inst.endpoint = { cell: endpoint, pointers: pointers };
    }
  }

  const vizArray = {
    id: 'array',
    label: '数组与指针',
    legend: function (demo = {}, state = {}) {
      const items = [{ tone: 'current', label: '当前下标' }, { tone: 'accent', label: '数组元素' }];
      if (demo.layout?.pointers?.length) items.push({tone:'pointer', label:'指针'});
      if (has(state.left) || has(state.l) || has(state.lo) || has(state.start)) {
        items.push({tone:'visited', label:'当前区间'});
      }
      return items;
    },
    build: function () {
      return { root: make('div', 'array-scene'), cells: [], endpoint: null, values: null, signature: '', cell: 64, width: 320, height: 214 };
    },
    render: function (inst, demo, step, state) {
      const values = extractArrayValues(state, demo, inst.values);
      if (!values) {
        return renderStateFallback(inst, state, '当前快照缺少一维数组（state.nums / 入参数组）');
      }
      const count = values.length;
      const cell = count > 24 ? 34 : count > 16 ? 42 : count > 10 ? 52 : 64;
      const signature = JSON.stringify(values);
      if (signature !== inst.signature || cell !== inst.cell) {
        buildArrayCells(inst, values, cell);
        inst.signature = signature;
      }
      inst.values = values;
      const pointers = pointersOf(state, demo, count);
      const pointerByKey = Object.create(null);
      pointers.forEach(function (pointer) { pointerByKey[pointer.key] = pointer.index; });
      const rangeLeft = firstValue(pointerByKey.left, pointerByKey.l, pointerByKey.lo, pointerByKey.start);
      const rangeRight = firstValue(pointerByKey.right, pointerByKey.r, pointerByKey.hi, pointerByKey.end);
      const isBinarySearch = demo.topic === '二分查找' || pointerByKey.mid !== undefined;
      const halfOpen = isBinarySearch && ([34,35].includes(demo.number) || rangeRight === count);
      const hasRange = Number.isInteger(rangeLeft) && Number.isInteger(rangeRight) && rangeLeft <= rangeRight;
      inst.cells.forEach(function (item) {
        clearNode(item.pointers);
        item.cell.classList.remove('current', 'excluded', 'in-range');
      });
      if (inst.endpoint) clearNode(inst.endpoint.pointers);
      const currentIndex = pointers.find(pointer => pointer.index < count)?.index;
      pointers.forEach(function (pointer) {
        if (pointer.index === count) {
          if (inst.endpoint) appendPointerChip(inst.endpoint.pointers, pointer);
          return;
        }
        if (inst.cells[pointer.index]) appendPointerChip(inst.cells[pointer.index].pointers, pointer);
      });
      inst.cells.forEach(function (item) {
        item.cell.classList.toggle('current', currentIndex === item.index);
        if (hasRange) {
          const outside = item.index < rangeLeft || (halfOpen ? item.index >= rangeRight : item.index > rangeRight);
          if (isBinarySearch && outside) item.cell.classList.add('excluded');
          else if (!outside && currentIndex !== item.index) item.cell.classList.add('in-range');
        }
      });
      const parts = ['数组长度 ' + count];
      if (has(state.target)) parts.push('target = ' + fmt(state.target, 20));
      if (pointers.length) {
        parts.push(pointers.map(function (pointer) { return pointer.label + '=' + pointer.index; }).join(' '));
      }
      return { caption: parts.join(' · ') };
    }
  };

  /* ================= 渲染器 4：dp 动态规划状态表 ================= */

  const DP_KEYS = ['dp', 'table', 'f', 'g', 'memo', 'cache', 'ways', 'states', 'lengths', 'counts'];

  function normalizeTable(raw) {
    if (!isArr(raw) || raw.length === 0) return null;
    if (isArr(raw[0])) {
      let cols = 0;
      raw.forEach(function (row) { if (isArr(row) && row.length > cols) cols = row.length; });
      if (cols === 0) return null;
      return raw.map(function (row) {
        const copy = isArr(row) ? row.slice() : [];
        while (copy.length < cols) copy.push(undefined);
        return copy;
      });
    }
    if (raw.every(function (item) { return typeof item === 'string' && item.length > 1; })) {
      return raw.map(function (row) { return row.split(''); });
    }
    if (raw.every(function (item) { return !isArr(item) && !isObj(item); })) return [raw.slice()];
    return null;
  }

  function extractDpTable(state, demo, fallback) {
    for (let index = 0; index < DP_KEYS.length; index += 1) {
      const key = DP_KEYS[index];
      const raw = firstValue(state[key], demo.inputs ? demo.inputs[key] : undefined);
      if (raw !== undefined) {
        const table = normalizeTable(raw);
        if (table) return table;
      }
    }
    const inputKeys = isObj(demo.inputs) ? Object.keys(demo.inputs) : [];
    const stateKeys = Object.keys(state).slice().reverse();
    for (let index = 0; index < stateKeys.length; index += 1) {
      const key = stateKeys[index];
      if (inputKeys.indexOf(key) >= 0) continue;
      const table = normalizeTable(state[key]);
      if (table && table.length >= 1) return table;
    }
    for (let index = 0; index < inputKeys.length; index += 1) {
      const table = normalizeTable(demo.inputs[inputKeys[index]]);
      if (table) return table;
    }
    if (fallback) return fallback;
    return null;
  }

  function dpCellSize(rows, cols) {
    const maxSide = Math.max(rows, cols);
    if (maxSide <= 6) return 50;
    if (maxSide <= 8) return 44;
    if (maxSide <= 10) return 38;
    if (maxSide <= 14) return 32;
    if (maxSide <= 18) return 27;
    if (maxSide <= 24) return 22;
    return Math.max(14, Math.floor(520 / maxSide));
  }

  function buildDpTable(inst, table, cell) {
    const rows = table.length;
    const cols = table[0].length;
    clearNode(inst.root);
    inst.cells = [];
    inst.rows = rows;
    inst.cols = cols;
    inst.cell = cell;
    const gap = cell >= 30 ? 6 : 4;
    const grid = make('div', 'dp-table');
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', ' + cell + 'px)';
    grid.style.gap = gap + 'px';
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const cellEl = make('div', 'dp-cell');
        grid.appendChild(cellEl);
        inst.cells.push({ el: cellEl, row: row, col: col });
      }
    }
    inst.root.appendChild(grid);
    inst.width = cols * (cell + gap) - gap + 40;
    inst.height = rows * (cell + gap) - gap + 40;
    inst.root.style.width = inst.width + 'px';
    inst.root.style.height = inst.height + 'px';
  }

  const vizDp = {
    id: 'dp',
    label: '动态规划状态表',
    legend: function () {
      return [
        { tone: 'current', label: '当前状态' },
        { tone: 'accent', label: '已填充（值越大越亮）' },
        { tone: 'pointer', label: '行列关联' },
        { tone: 'dim', label: '未填充' }
      ];
    },
    build: function () {
      return { root: make('div', 'dp-scene'), cells: [], rows: 0, cols: 0, cell: 44, signature: '', width: 360, height: 240, prevValues: null };
    },
    render: function (inst, demo, step, state) {
      if (demo.number === 70 || demo.number === 198) {
        const names = demo.number === 70 ? ['n','a','b'] : ['x','prev2','prev1'];
        const values = Object.fromEntries(names.filter(key => has(state[key])).map(key => [key,state[key]]));
        const why = demo.number === 70 && state.n <= 2 ? '基础情形，直接返回阶数' : '滚动递推，只保留相邻两步的状态';
        renderStateFallback(inst,values,why);
        return {caption: why};
      }
      const table = extractDpTable(state, demo, null);
      if (!table) {
        return renderStateFallback(inst, state, '当前快照缺少 DP 表（该步可能尚未初始化状态数组）');
      }
      const cell = dpCellSize(table.length, table[0].length);
      const signature = table.length + 'x' + table[0].length + '@' + cell;
      if (signature !== inst.signature) {
        buildDpTable(inst, table, cell);
        inst.signature = signature;
        inst.prevValues = null;
      }
      inst.table = table;
      let rowIndex = asNum(firstValue(state.i, state.row, state.r));
      let colIndex = asNum(firstValue(state.j, state.col, state.c));
      const current = coordOf(pick(state, ['current', 'cell', 'pos']));
      if (current) { rowIndex = current[0]; colIndex = current[1]; }
      let currentRow = null;
      let currentCol = null;
      if (table.length === 1) {
        // 一维滚动 DP（如 LCS 的空间优化版）：j（或 i）是当前列下标。
        const index1d = colIndex !== null ? colIndex : rowIndex;
        if (index1d !== null && index1d >= 0 && index1d < table[0].length) { currentRow = 0; currentCol = index1d; }
      } else if (rowIndex !== null && colIndex !== null && rowIndex >= 0 && rowIndex < table.length && colIndex >= 0 && colIndex < table[0].length) {
        currentRow = rowIndex;
        currentCol = colIndex;
      }
      let maxValue = 0;
      table.forEach(function (row) {
        row.forEach(function (value) {
          const numeric = asNum(value);
          if (numeric !== null && Math.abs(numeric) > maxValue) maxValue = Math.abs(numeric);
        });
      });
      inst.cells.forEach(function (cellInfo) {
        const value = table[cellInfo.row] ? table[cellInfo.row][cellInfo.col] : undefined;
        const empty = value === undefined || value === null || value === '' || value === '.';
        const numeric = asNum(value);
        const previousValue = inst.prevValues && inst.prevValues[cellInfo.row] ? inst.prevValues[cellInfo.row][cellInfo.col] : value;
        const classes = ['dp-cell'];
        if (empty) classes.push('empty');
        else classes.push('filled');
        if (currentRow !== null && cellInfo.row === currentRow && cellInfo.col === currentCol) classes.push('current');
        else if (table.length > 1 && ((rowIndex !== null && cellInfo.row === rowIndex) || (colIndex !== null && cellInfo.col === colIndex))) classes.push('related');
        if (!empty && String(previousValue) !== String(value)) classes.push('changed');
        cellInfo.el.className = classes.join(' ');
        cellInfo.el.textContent = empty ? '' : fmt(value, 6);
        if (!empty && numeric !== null) {
          const level = maxValue > 0 ? clampNum(Math.abs(numeric) / maxValue, 0, 1) : 0;
          const hue = Math.round(205 - 45 * level);
          const light = Math.round(24 + 20 * level);
          cellInfo.el.style.backgroundColor = 'hsl(' + hue + ' 42% ' + light + '%)';
        } else {
          cellInfo.el.style.backgroundColor = '';
        }
      });
      inst.prevValues = table.map(function (row) { return row.slice(); });
      const parts = ['状态表 ' + table.length + '×' + table[0].length];
      if (currentRow !== null && currentCol !== null) {
        const value = table[currentRow] ? table[currentRow][currentCol] : undefined;
        if (table.length === 1) parts.push('dp[' + currentCol + '] = ' + fmt(value, 12));
        else parts.push('dp[' + currentRow + '][' + currentCol + '] = ' + fmt(value, 12));
      }
      const result = pick(state, ['result', 'answer']);
      if (result !== undefined) parts.push('结果 ' + fmt(result, 20));
      return { caption: parts.join(' · ') };
    }
  };


  Object.assign(window.XingtuAlgoLab.renderers, {
    grid: vizGrid,
    matrix: vizMatrix,
    array: vizArray,
    dp: vizDp
  });
})();
