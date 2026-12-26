/* 星途 · 算法交互实验室 · 树、链表与图渲染器 (tree / linked-list / graph) */
(function () {
  'use strict';
  const { RETURN_LIST, MAX_STEPS, DEFAULT_SPEED, SPEED_OPTIONS, POINTER_LABELS, VIZ_LABELS, DEFAULT_POSES, esc, isObj, isArr, has, clampNum, asNum, pick, firstValue, fmt, make, clearNode, SVG_NS, svgNode, markSet, matchMark, countKeys, coordOf, normalizeGrid, isTruthyCell, isBinaryGrid, legacyState, stateOf, pickArray, pointerLabel, pointersOf, cubeCellSize, buildCubeCells, renderStateFallback } = window.XingtuAlgoLab;

  /* ================= 渲染器 5：tree 树结构 ================= */

  /** 后端把结构对象包装成 {__type__: 'TreeNode', values: [层序含 null]}。 */
  function wrapperOf(value) {
    if (!isObj(value) || typeof value.__type__ !== 'string') return null;
    return { type: value.__type__, values: isArr(value.values) ? value.values : [], cycle: value.cycle === true };
  }

  function treeFromLevelOrder(values) {
    if (!isArr(values) || !values.length || values[0] === null || values[0] === undefined) return null;
    const root = { id: 't0', val: values[0], ids: ['t0', '0', String(values[0])], children: [] };
    const nodes = [root];
    const queue = [root];
    let cursor = 1;
    while (queue.length && cursor < values.length) {
      const parent = queue.shift();
      for (let side = 0; side < 2 && cursor < values.length; side += 1) {
        const value = values[cursor];
        const idx = cursor;
        cursor += 1;
        if (value === null || value === undefined) continue;
        const child = { id: 't' + idx, val: value, ids: ['t' + idx, String(idx), String(value)], children: [] };
        parent.children.push(child);
        nodes.push(child);
        queue.push(child);
      }
    }
    return { nodes: nodes, root: root };
  }

  function flattenTreeRoot(rootValue) {
    const nodes = [];
    let counter = 0;
    function walk(value) {
      if (value === null || value === undefined) return null;
      const info = wrapperOf(value);
      if (info && String(info.type).indexOf('TreeNode') >= 0) return treeFromLevelOrder(info.values).root;
      if (!isObj(value)) {
        const leaf = { id: 'n' + counter, val: value, ids: ['n' + counter, String(counter), String(value)], children: [] };
        counter += 1;
        nodes.push(leaf);
        return leaf;
      }
      const label = firstValue(value.val, value.value, value.label, value.data, '');
      const node = { id: 'n' + counter, val: label, ids: ['n' + counter, String(counter), String(label)], children: [] };
      counter += 1;
      nodes.push(node);
      [value.left, value.right].forEach(function (child) {
        if (child === null || child === undefined) return;
        const built = walk(child);
        if (built) node.children.push(built);
      });
      return node;
    }
    const root = walk(rootValue);
    return root ? { nodes: nodes, root: root } : null;
  }

  function treeFromFlat(rawNodes, rawEdges) {
    const nodes = [];
    const byId = Object.create(null);
    rawNodes.forEach(function (raw, index) {
      let value = raw;
      const ids = [];
      if (isObj(raw)) {
        value = firstValue(raw.val, raw.value, raw.label, raw.data, '');
        ids.push(raw.id, raw.key, raw.index, index);
      } else {
        ids.push(index);
      }
      const node = { id: 'f' + index, val: value, ids: ['f' + index, String(index), String(value)], children: [] };
      ids.forEach(function (id) { if (has(id)) { node.ids.push(String(id)); byId[String(id)] = node; } });
      nodes.push(node);
    });
    function resolve(value) {
      if (!has(value) || isObj(value)) return null;
      return byId[String(value)] || null;
    }
    rawEdges.forEach(function (edge) {
      let from;
      let to;
      if (isArr(edge) && edge.length >= 2) { from = edge[0]; to = edge[1]; }
      else if (isObj(edge)) { from = firstValue(edge.parent, edge.from, edge.source, edge.a); to = firstValue(edge.child, edge.to, edge.target, edge.b); }
      const parent = resolve(from);
      const child = resolve(to);
      if (parent && child) parent.children.push(child);
    });
    if (!rawEdges.length) {
      rawNodes.forEach(function (raw, index) {
        if (!isObj(raw)) return;
        [raw.left, raw.right].forEach(function (child) {
          const target = resolve(child);
          if (target) nodes[index].children.push(target);
        });
      });
    }
    const childIds = Object.create(null);
    nodes.forEach(function (node) { node.children.forEach(function (child) { childIds[child.id] = true; }); });
    const root = nodes.filter(function (node) { return !childIds[node.id]; })[0] || nodes[0];
    return root ? { nodes: nodes, root: root } : null;
  }

  function treeFromAny(value) {
    if (!has(value)) return null;
    const info = wrapperOf(value);
    if (info && String(info.type).indexOf('TreeNode') >= 0 && info.values.length) return treeFromLevelOrder(info.values);
    if (isObj(value) && (value.left !== undefined || value.right !== undefined || value.val !== undefined || value.value !== undefined)) return flattenTreeRoot(value);
    return null;
  }

  /** 层序数组（含 null 占位）可直接还原成二叉树；inputs.root 常用这种形式。 */
  function treeFromLevelArray(value) {
    if (!isArr(value) || !value.length) return null;
    if (!value.some(function (item) { return item === null || item === undefined; })) return null;
    return treeFromLevelOrder(value);
  }

  function extractTree(state, demo) {
    const inputRoot = pick(demo.inputs, ['root', 'tree', 'bst']);
    if (isArr(inputRoot)) {
      const level = treeFromLevelOrder(inputRoot);
      if (level) return level;
    }
    const fromInputObject = treeFromAny(inputRoot);
    if (fromInputObject) return fromInputObject;
    if (isObj(demo.inputs)) {
      const inputKeys = Object.keys(demo.inputs);
      for (let index = 0; index < inputKeys.length; index += 1) {
        const value = demo.inputs[inputKeys[index]];
        const found = treeFromAny(value) || (inputKeys[index] === 'root' ? treeFromLevelArray(value) : null);
        if (found) return found;
      }
    }
    const rawNodes = pick(demo.inputs, ['nodes', 'vertices', 'nodeList']);
    const rawEdges = pick(demo.inputs, ['edges', 'links']);
    if (isArr(rawNodes) && rawNodes.length) {
      const flat = treeFromFlat(rawNodes, isArr(rawEdges) ? rawEdges : []);
      if (flat) return flat;
    }
    // state.root 常是递归函数的当前子树参数；仅在没有完整输入树时作为树源。
    const fromState = treeFromAny(pick(state, ['root', 'tree', 'bst']));
    if (fromState) return fromState;
    if (isObj(state)) {
      const stateKeys = Object.keys(state);
      for (let index = 0; index < stateKeys.length; index += 1) {
        const found = treeFromAny(state[stateKeys[index]]);
        if (found) return found;
      }
    }
    return null;
  }

  function computeTreeLayout(tree) {
    const positions = Object.create(null);
    const seen = Object.create(null);
    let order = 0;
    let maxDepth = 0;
    function walk(node, depth) {
      if (!node || seen[node.id]) return null;
      seen[node.id] = true;
      if (depth > maxDepth) maxDepth = depth;
      const xs = [];
      node.children.forEach(function (child) {
        const value = walk(child, depth + 1);
        if (value !== null) xs.push(value);
      });
      let x;
      if (!xs.length) { x = order; order += 1; }
      else { x = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2; }
      positions[node.id] = { x: x, y: depth };
      return x;
    }
    walk(tree.root, 0);
    tree.nodes.forEach(function (node) {
      if (!positions[node.id]) { positions[node.id] = { x: order, y: maxDepth + 1 }; order += 1; }
    });
    const gapX = 96;
    const gapY = 88;
    const width = Math.max(380, order * gapX + 60);
    const height = Math.max(240, (maxDepth + 3) * gapY);
    const placed = Object.create(null);
    Object.keys(positions).forEach(function (id) {
      placed[id] = { x: 50 + positions[id].x * gapX, y: 50 + positions[id].y * gapY, depth: positions[id].y };
    });
    return { positions: placed, width: width, height: height, maxDepth: maxDepth };
  }

  function buildTreeScene(inst, tree) {
    const layout = computeTreeLayout(tree);
    clearNode(inst.root);
    const edges = svgNode('svg', { class: 'tree-edges', width: layout.width, height: layout.height });
    const nodeEls = Object.create(null);
    const edgeEls = [];
    tree.nodes.forEach(function (node) {
      const from = layout.positions[node.id];
      node.children.forEach(function (child) {
        const to = layout.positions[child.id];
        const line = svgNode('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y, class: 'tree-edge' });
        edges.appendChild(line);
        edgeEls.push({ line: line, parent: node.id, child: child.id });
      });
    });
    inst.root.appendChild(edges);
    tree.nodes.forEach(function (node) {
      const pos = layout.positions[node.id];
      const el = make('div', 'tree-node');
      el.style.left = pos.x + 'px';
      el.style.top = pos.y + 'px';
      el.style.setProperty('--tz', ((pos.depth || 0) * 18) + 'px');
      el.appendChild(make('span', 'tree-node-value', fmt(node.val, 10)));
      el.title = '节点 ' + fmt(node.val, 40);
      inst.root.appendChild(el);
      nodeEls[node.id] = el;
    });
    inst.root.style.width = layout.width + 'px';
    inst.root.style.height = layout.height + 'px';
    inst.width = layout.width;
    inst.height = layout.height;
    inst.tree = tree;
    inst.nodeEls = nodeEls;
    inst.edgeEls = edgeEls;
  }

  function nodeInSet(node, set) {
    if (!set) return false;
    for (let index = 0; index < node.ids.length; index += 1) {
      if (set[node.ids[index]]) return true;
    }
    return false;
  }

  function nodeMatches(node, raw) {
    if (raw === undefined || raw === null) return false;
    if (isObj(raw)) {
      const value = firstValue(raw.val, raw.value, raw.label, raw.data);
      if (has(value) && String(value) === String(node.val)) return true;
      const info = wrapperOf(raw);
      if (info && info.values.length && String(info.values[0]) === String(node.val)) return true;
      const id = firstValue(raw.id, raw.key, raw.index);
      return has(id) ? node.ids.indexOf(String(id)) >= 0 : false;
    }
    const text = String(raw);
    return node.ids.indexOf(text) >= 0 || String(node.val) === text;
  }

  const vizTree = {
    id: 'tree',
    label: '树结构遍历',
    legend: function () {
      return [
        { tone: 'current', label: '当前节点' },
        { tone: 'visited', label: '已访问' },
        { tone: 'pointer', label: '关联节点（p / q / node）' },
        { tone: 'dim', label: '未访问' }
      ];
    },
    build: function () {
      return { root: make('div', 'tree-scene'), tree: null, nodeEls: null, edgeEls: null, signature: '', width: 520, height: 360 };
    },
    render: function (inst, demo, step, state) {
      const tree = extractTree(state, demo);
      if (!tree) {
        return renderStateFallback(inst, state, '当前快照缺少树节点（TreeNode 包装或层序数组）');
      }
      const signature = tree.nodes.map(function (node) { return node.id + ':' + node.val + '>' + node.children.map(function (child) { return child.id; }).join('.'); }).join('|');
      if (signature !== inst.signature) {
        buildTreeScene(inst, tree);
        inst.signature = signature;
      }
      const visited = markSet(pick(state, ['visited', 'seen', 'explored']));
      const pathSet = markSet(pick(state, ['path', 'route', 'trail']));
      const currentMarks = [];
      ['root', 'current', 'cur', 'curr', 'node', 'currentNode', 'p', 'q', 'left', 'right'].forEach(function (key) {
        if (state[key] !== undefined && state[key] !== null) currentMarks.push({ key: key, value: state[key] });
      });
      const marked = Object.create(null);
      const currentLabels = [];
      const relatedLabels = [];
      let visitedCount = 0;
      tree.nodes.forEach(function (node) {
        const el = inst.nodeEls[node.id];
        const classes = ['tree-node'];
        const isVisited = nodeInSet(node, visited);
        if (isVisited) { classes.push('visited'); visitedCount += 1; }
        if (nodeInSet(node, pathSet)) classes.push('path');
        let isCurrent = false;
        let isRelated = false;
        currentMarks.forEach(function (mark) {
          if (!nodeMatches(node, mark.value)) return;
          const relatedKey = mark.key === 'p' || mark.key === 'q' || mark.key === 'left' || mark.key === 'right';
          if (relatedKey) {
            isRelated = true;
            if (relatedLabels.indexOf(mark.key) < 0) relatedLabels.push(mark.key);
          } else {
            isCurrent = true;
            if (currentLabels.indexOf(mark.key) < 0) currentLabels.push(mark.key);
          }
        });
        if (isCurrent) classes.push('current');
        if (isRelated) classes.push('related');
        if (isVisited || isCurrent || isRelated || classes.indexOf('path') >= 0) marked[node.id] = true;
        el.className = classes.join(' ');
      });
      inst.edgeEls.forEach(function (edge) {
        const active = !!marked[edge.parent] && !!marked[edge.child];
        edge.line.setAttribute('class', active ? 'tree-edge active' : 'tree-edge');
      });
      const parts = ['节点 ' + tree.nodes.length];
      if (visitedCount > 0) parts.push('已访问 ' + visitedCount);
      if (currentLabels.length) parts.push('当前 ' + currentLabels.join('/'));
      if (relatedLabels.length) parts.push('关联 ' + relatedLabels.join('/'));
      return { caption: parts.join(' · ') };
    }
  };

  /* ================= 渲染器 6：linked-list 链表 ================= */

  /** 从包装对象取链值；随机链表 Node 的 values 是 [值, random 下标] 对。 */
  function chainValuesFromWrapper(info) {
    if (!info || !isArr(info.values) || !info.values.length) return null;
    if (info.type === 'Node' || info.type === 'RandomNode') {
      return info.values.map(function (item) { return isArr(item) ? fmt(item[0], 8) : fmt(item, 8); });
    }
    return info.values.map(function (item) { return fmt(item, 8); });
  }

  const LIST_POINTER_KEYS = ['prev', 'curr', 'current', 'next', 'node', 'p', 'q', 'slow', 'fast', 'headA', 'headB', 'l1', 'l2', 'list1', 'list2', 'head', 'newHead'];

  function extractLinkedChains(state, demo) {
    const chains = [];
    const seen = Object.create(null);
    function add(label, value) {
      const info = wrapperOf(value);
      if (!info) return;
      const values = chainValuesFromWrapper(info);
      if (!values || !values.length) return;
      const cycle = info.cycle === true;
      const signature = JSON.stringify(values) + '|' + (cycle ? 'cycle' : '');
      if (seen[signature]) return;
      seen[signature] = true;
      chains.push({ label: label, values: values, cycle: cycle, type: info.type });
    }
    if (isObj(demo.inputs)) Object.keys(demo.inputs).forEach(function (key) { add(key, demo.inputs[key]); });
    Object.keys(state).forEach(function (key) { add(key, state[key]); });
    if (chains.length) {
      const preferred = ['head', 'list', 'root', 'headA', 'l1', 'list1', 'headB', 'l2', 'list2'];
      chains.sort(function (a, b) {
        const ai = preferred.indexOf(a.label);
        const bi = preferred.indexOf(b.label);
        return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
      });
      return { chains: chains.slice(0, 4), fromValues: false };
    }
    const values = pickArray(state, demo, ['values', 'vals', 'nums', 'list', 'items']);
    if (values && values.length) {
      return { chains: [{ label: 'list', values: values.map(function (item) { return fmt(item, 8); }), cycle: false, type: 'array' }], fromValues: true };
    }
    const nested = pick(state, ['head', 'list', 'linkedList']);
    if (isObj(nested)) {
      const collected = [];
      let node = nested;
      let guard = 0;
      while (has(node) && guard < 100) {
        if (isObj(node)) {
          collected.push(fmt(firstValue(node.val, node.value, node.data, '?'), 8));
          node = node.next;
        } else {
          collected.push(fmt(node, 8));
          node = null;
        }
        guard += 1;
      }
      if (collected.length) return { chains: [{ label: 'head', values: collected, cycle: false, type: 'nested' }], fromValues: false };
    }
    return { chains: [], fromValues: false };
  }

  function buildListScene(inst, chains) {
    clearNode(inst.root);
    inst.rows = [];
    let maxLength = 0;
    chains.forEach(function (chain) { if (chain.values.length > maxLength) maxLength = chain.values.length; });
    const compact = maxLength > 12;
    const nodeWidth = compact ? 56 : 82;
    const arrowWidth = compact ? 22 : 36;
    chains.forEach(function (chain, chainIndex) {
      const row = make('div', 'list-row');
      row.appendChild(make('span', 'list-row-label', chain.label));
      const track = make('div', 'list-track');
      const items = [];
      chain.values.forEach(function (value, index) {
        const node = make('div', 'list-node');
        node.style.width = nodeWidth + 'px';
        const pointers = make('div', 'list-pointers');
        node.appendChild(pointers);
        node.appendChild(make('span', 'list-node-value', value));
        node.title = chain.label + '[' + index + '] = ' + value;
        track.appendChild(node);
        items.push({ el: node, pointers: pointers, index: index, value: value });
        const isLast = index === chain.values.length - 1;
        const arrow = make('span', 'list-arrow', isLast && chain.cycle ? '↺' : '→');
        if (isLast && chain.cycle) arrow.classList.add('cycle');
        track.appendChild(arrow);
      });
      const tail = make('div', 'list-node list-null');
      tail.style.width = (compact ? 46 : 60) + 'px';
      tail.appendChild(make('span', 'list-node-value', chain.cycle ? '环' : 'null'));
      track.appendChild(tail);
      row.appendChild(track);
      inst.root.appendChild(row);
      inst.rows.push({ label: chain.label, items: items, chain: chain });
    });
    inst.width = 150 + maxLength * (nodeWidth + arrowWidth);
    inst.height = 30 + chains.length * (compact ? 66 : 88);
    inst.root.style.width = inst.width + 'px';
    inst.root.style.height = inst.height + 'px';
    inst.chains = chains;
  }

  const vizLinked = {
    id: 'linked-list',
    label: '链表指针',
    legend: function () {
      return [
        { tone: 'current', label: '指针指向' },
        { tone: 'visited', label: '已访问' },
        { tone: 'accent', label: '节点值' },
        { tone: 'dim', label: 'null / 环' }
      ];
    },
    build: function () {
      return { root: make('div', 'list-scene'), rows: [], chains: [], signature: '', width: 520, height: 220 };
    },
    render: function (inst, demo, step, state) {
      const result = extractLinkedChains(state, demo);
      const chains = result.chains;
      if (!chains.length) {
        return renderStateFallback(inst, state, '当前快照缺少链表节点（ListNode / Node 包装）');
      }
      const signature = JSON.stringify(chains.map(function (chain) { return [chain.label, chain.values, chain.cycle]; }));
      if (signature !== inst.signature) {
        buildListScene(inst, chains);
        inst.signature = signature;
      }
      const visited = markSet(pick(state, ['visited', 'seen']));
      const primary = inst.rows[0];
      inst.rows.forEach(function (row) {
        row.items.forEach(function (item) {
          clearNode(item.pointers);
          item.el.classList.remove('current', 'visited');
          if (visited[String(item.index)] || visited[String(item.value)]) item.el.classList.add('visited');
        });
      });
      // 每条链自己的指针变量（prev / curr / next / p / q ...）标在本链首节点上；
      // 兄弟链表 headA / headB / l1 / l2 是独立输入，不做跨链误标。
      const POINTER_LABEL_KEYS = ['prev', 'curr', 'current', 'next', 'node', 'p', 'q', 'slow', 'fast', 'mid', 'left', 'right', 'newHead'];
      inst.rows.forEach(function (row, rowIndex) {
        if (rowIndex === 0 || !row.items.length) return;
        if (POINTER_LABEL_KEYS.indexOf(row.label) < 0) return;
        const chip = make('span', 'list-pointer', row.label);
        chip.title = row.label + ' 指向该节点';
        row.items[0].pointers.appendChild(chip);
        row.items[0].el.classList.add('current');
      });
      if (primary) {
        LIST_POINTER_KEYS.forEach(function (key) {
          const chainRow = inst.rows.filter(function (row) { return row.label === key; })[0];
          if (chainRow) return;
          const numeric = asNum(state[key]);
          if (numeric === null || !primary.items[numeric]) return;
          const chip = make('span', 'list-pointer', key);
          primary.items[numeric].pointers.appendChild(chip);
          primary.items[numeric].el.classList.add('current');
        });
      }
      const parts = ['链表 ' + chains[0].label + ' · ' + chains[0].values.length + ' 个节点'];
      if (chains[0].cycle) parts.push('有环');
      if (chains.length > 1) parts.push('按指针分别展开，同一节点可能出现多次');
      return { caption: parts.join(' · ') };
    }
  };

  /* ================= 渲染器 7：graph 图与遍历 ================= */

  function normalizeGraph(state, demo) {
    const inputs = isObj(demo.inputs) ? demo.inputs : {};
    const order = [];
    const indexOf = Object.create(null);
    function register(id) {
      if (!has(id)) return null;
      const key = String(id);
      if (!(key in indexOf)) { indexOf[key] = order.length; order.push(key); }
      return key;
    }
    const graphRaw = firstValue(pick(state, ['graph', 'adj', 'adjacency', 'neighbors']), pick(inputs, ['graph', 'adj', 'adjacency', 'neighbors']));
    let adjacencyList = null;
    let adjacencyMap = null;
    if (isArr(graphRaw)) {
      if (graphRaw.length && graphRaw.every(function (row) { return isArr(row); })) adjacencyList = graphRaw;
    } else if (isObj(graphRaw)) {
      adjacencyMap = graphRaw;
    }
    const rawNodes = firstValue(pick(state, ['nodes', 'vertices', 'vertexes']), pick(inputs, ['nodes', 'vertices']));
    const rawEdges = firstValue(pick(state, ['edges', 'links', 'connections']), pick(inputs, ['edges', 'links']));
    const nodeCount = asNum(firstValue(state.numCourses, state.n, inputs.numCourses, inputs.n));
    if (isArr(rawNodes)) {
      rawNodes.forEach(function (node, index) {
        const id = isObj(node) ? firstValue(node.id, node.key, node.name, node.label, index) : node;
        register(id);
      });
    }
    if (adjacencyList) adjacencyList.forEach(function (targets, index) { register(index); });
    if (adjacencyMap) Object.keys(adjacencyMap).forEach(function (key) { register(key); });
    if (nodeCount !== null && nodeCount <= 200) {
      for (let index = 0; index < nodeCount; index += 1) register(index);
    }
    const nodeCoords = Object.create(null);
    if (isArr(rawNodes)) {
      rawNodes.forEach(function (raw, index) {
        if (!isObj(raw)) return;
        const x = asNum(raw.x);
        const y = asNum(raw.y);
        if (x !== null && y !== null) nodeCoords[String(firstValue(raw.id, raw.key, raw.name, index))] = [x, y];
      });
    }
    const edgePairs = [];
    const seenEdges = Object.create(null);
    function addEdge(from, to) {
      const a = register(from);
      const b = register(to);
      if (a === null || b === null) return;
      const key = a + '>' + b;
      if (seenEdges[key]) return;
      seenEdges[key] = true;
      edgePairs.push([a, b]);
    }
    if (adjacencyList) {
      adjacencyList.forEach(function (targets, index) {
        if (!isArr(targets)) return;
        targets.forEach(function (target) { addEdge(index, target); });
      });
    }
    if (adjacencyMap) {
      Object.keys(adjacencyMap).forEach(function (key) {
        const targets = adjacencyMap[key];
        if (isArr(targets)) targets.forEach(function (target) { addEdge(key, target); });
      });
    }
    if (isArr(rawEdges)) {
      rawEdges.forEach(function (edge) {
        if (isArr(edge) && edge.length >= 2) addEdge(edge[0], edge[1]);
        else if (isObj(edge)) addEdge(firstValue(edge.from, edge.a, edge.source, edge.u), firstValue(edge.to, edge.b, edge.target, edge.v));
      });
    }
    if (!order.length) return null;
    let directed = state.directed === true;
    if (!directed && adjacencyList) {
      for (let index = 0; index < adjacencyList.length && !directed; index += 1) {
        const targets = adjacencyList[index];
        if (!isArr(targets)) continue;
        for (let cursor = 0; cursor < targets.length; cursor += 1) {
          const to = asNum(targets[cursor]);
          if (to === null || !isArr(adjacencyList[to])) continue;
          const reverse = adjacencyList[to].some(function (value) { return asNum(value) === index; });
          if (!reverse) { directed = true; break; }
        }
      }
    }
    const labels = firstValue(pick(state, ['labels', 'names']), pick(inputs, ['labels', 'names']));
    const nodes = order.map(function (id, index) {
      return {
        id: id,
        index: index,
        label: isArr(labels) && has(labels[index]) ? labels[index] : id,
        ids: [id, String(index)],
        x: null,
        y: null,
        coord: nodeCoords[id] || null
      };
    });
    const edges = edgePairs.map(function (pair) {
      return [indexOf[pair[0]], indexOf[pair[1]]];
    });
    const indegreeRaw = firstValue(pick(state, ['indegree', 'inDegree', 'degrees']), pick(inputs, ['indegree', 'inDegree', 'degrees']));
    const indegree = isArr(indegreeRaw) ? indegreeRaw.map(asNum) : null;
    return { nodes: nodes, edges: edges, directed: directed, indegree: indegree };
  }

  function layoutGraph(graph) {
    const width = 620;
    const height = 440;
    const allCoords = graph.nodes.length > 1 && graph.nodes.every(function (node) { return !!node.coord; });
    if (allCoords) {
      let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
      graph.nodes.forEach(function (node) {
        minX = Math.min(minX, node.coord[0]); maxX = Math.max(maxX, node.coord[0]);
        minY = Math.min(minY, node.coord[1]); maxY = Math.max(maxY, node.coord[1]);
      });
      const spanX = Math.max(maxX - minX, 1);
      const spanY = Math.max(maxY - minY, 1);
      graph.nodes.forEach(function (node) {
        node.x = 70 + ((node.coord[0] - minX) / spanX) * (width - 140);
        node.y = 70 + ((node.coord[1] - minY) / spanY) * (height - 140);
      });
      return { width: width, height: height };
    }
    const total = graph.nodes.length;
    const cx = width / 2;
    const cy = height / 2;
    const radius = total <= 1 ? 0 : Math.min(215, 80 + total * 16);
    graph.nodes.forEach(function (node, index) {
      const angle = -Math.PI / 2 + (Math.PI * 2 * index) / Math.max(total, 1);
      node.x = total === 1 ? cx : cx + Math.cos(angle) * radius;
      node.y = total === 1 ? cy : cy + Math.sin(angle) * radius + 6;
    });
    return { width: width, height: height };
  }

  function buildGraphScene(inst, graph) {
    const size = layoutGraph(graph);
    clearNode(inst.root);
    const svg = svgNode('svg', { class: 'graph-edges', width: size.width, height: size.height });
    let markerId = null;
    if (graph.directed) {
      inst.markerSeq = (inst.markerSeq || 0) + 1;
      markerId = 'graph-arrow-' + inst.markerSeq;
      const defs = svgNode('defs', {});
      const marker = svgNode('marker', { id: markerId, markerWidth: '8', markerHeight: '8', refX: '7', refY: '3', orient: 'auto' });
      marker.appendChild(svgNode('path', { d: 'M0,0 L7,3 L0,6 z', fill: '#8bb7ff' }));
      defs.appendChild(marker);
      svg.appendChild(defs);
    }
    const edgeEls = [];
    graph.edges.forEach(function (pair) {
      const from = graph.nodes[pair[0]];
      const to = graph.nodes[pair[1]];
      if (!from || !to || from === to) return;
      const line = svgNode('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y, class: 'graph-edge' });
      if (markerId) line.setAttribute('marker-end', 'url(#' + markerId + ')');
      svg.appendChild(line);
      edgeEls.push({ line: line, from: from.index, to: to.index });
    });
    const nodeEls = [];
    graph.nodes.forEach(function (node) {
      const group = svgNode('g', { class: 'graph-node', transform: 'translate(' + node.x + ',' + node.y + ')' });
      group.appendChild(svgNode('circle', { r: '23', class: 'graph-node-circle' }));
      const label = svgNode('text', { class: 'graph-node-label', 'text-anchor': 'middle', dy: '5' });
      label.textContent = fmt(node.label, 4);
      group.appendChild(label);
      const badge = svgNode('text', { class: 'graph-node-badge', 'text-anchor': 'middle', y: '44' });
      group.appendChild(badge);
      svg.appendChild(group);
      nodeEls.push({ group: group, badge: badge, node: node });
    });
    inst.root.appendChild(svg);
    inst.root.style.width = size.width + 'px';
    inst.root.style.height = size.height + 'px';
    inst.width = size.width;
    inst.height = size.height;
    inst.graph = graph;
    inst.nodeEls = nodeEls;
    inst.edgeEls = edgeEls;
  }

  function graphMarkSet(raw, graph) {
    const set = markSet(raw);
    graph.nodes.forEach(function (node) { if (set[node.id]) set[String(node.index)] = true; });
    return set;
  }

  const vizGraph = {
    id: 'graph',
    label: '图与遍历',
    legend: function () {
      return [
        { tone: 'current', label: '当前节点' },
        { tone: 'visited', label: '已访问 / 已选课' },
        { tone: 'pointer', label: '待访问（队列 / 栈）' },
        { tone: 'dim', label: '未访问' }
      ];
    },
    build: function () {
      return { root: make('div', 'graph-scene'), graph: null, nodeEls: null, edgeEls: null, signature: '', width: 620, height: 440, markerSeq: 0 };
    },
    render: function (inst, demo, step, state) {
      const graph = normalizeGraph(state, demo);
      if (!graph) {
        return renderStateFallback(inst, state, '当前快照缺少邻接表 / 边（state.graph / prerequisites）');
      }
      const signature = JSON.stringify({
        nodes: graph.nodes.map(function (node) { return node.id; }),
        edges: graph.edges,
        directed: graph.directed
      });
      if (signature !== inst.signature) {
        buildGraphScene(inst, graph);
        inst.signature = signature;
      }
      const visited = graphMarkSet(pick(state, ['taken', 'visited', 'seen', 'explored']), graph);
      const frontier = graphMarkSet(firstValue(state.queue, state.frontier, state.stack), graph);
      const currentRaw = firstValue(state.node, state.current, state.cur, state.curr);
      const currentNode = graph.nodes.filter(function (node) { return nodeMatches(node, currentRaw); })[0] || null;
      const order = isArr(pick(state, ['order', 'visitedOrder', 'visitOrder'])) ? pick(state, ['order', 'visitedOrder', 'visitOrder']) : null;
      const orderIndex = Object.create(null);
      if (order) order.forEach(function (value, index) { orderIndex[String(value)] = index + 1; });
      let visitedCount = 0;
      inst.nodeEls.forEach(function (entry) {
        const node = entry.node;
        const classes = ['graph-node'];
        const seen = nodeInSet(node, visited);
        if (seen) { classes.push('visited'); visitedCount += 1; }
        if (nodeInSet(node, frontier)) classes.push('frontier');
        if (currentNode && currentNode.index === node.index) classes.push('current');
        entry.group.setAttribute('class', classes.join(' '));
        let badgeText = '';
        if (orderIndex[node.id] !== undefined) badgeText = '#' + orderIndex[node.id];
        else if (orderIndex[String(node.index)] !== undefined) badgeText = '#' + orderIndex[String(node.index)];
        else if (graph.indegree && graph.indegree[node.index] !== null) badgeText = '入度 ' + graph.indegree[node.index];
        entry.badge.textContent = badgeText;
      });
      inst.edgeEls.forEach(function (edge) {
        const classes = ['graph-edge'];
        if (currentNode && (edge.from === currentNode.index || edge.to === currentNode.index)) {
          if (nodeInSet(inst.graph.nodes[edge.from], visited) || nodeInSet(inst.graph.nodes[edge.to], visited)) classes.push('active');
        } else if (nodeInSet(inst.graph.nodes[edge.from], visited) && nodeInSet(inst.graph.nodes[edge.to], visited)) {
          classes.push('visited');
        }
        edge.line.setAttribute('class', classes.join(' '));
      });
      const parts = ['图 ' + graph.nodes.length + ' 节点 · ' + graph.edges.length + ' 条边' + (graph.directed ? ' · 有向' : '')];
      if (visitedCount > 0) parts.push('已访问 ' + visitedCount);
      if (currentNode) parts.push('当前 ' + fmt(currentNode.label, 8));
      const queue = firstValue(state.queue, state.frontier, state.stack);
      if (isArr(queue)) parts.push((state.queue !== undefined ? '队列 ' : '待访问 ') + '[' + queue.map(function (item) { return fmt(item, 6); }).join(', ') + ']');
      const takenCount = asNum(state.taken);
      if (takenCount !== null) parts.push('已完成 ' + takenCount + ' / ' + graph.nodes.length);
      const result = pick(state, ['result', 'canFinish']);
      if (result !== undefined) parts.push('结果 ' + fmt(result, 12));
      return { caption: parts.join(' · ') };
    }
  };


  Object.assign(window.XingtuAlgoLab.renderers, {
    tree: vizTree,
    'linked-list': vizLinked,
    graph: vizGraph
  });
})();
