const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeFakeDom() {
  class FakeClassList {
    constructor(el) { this.el = el; }
    _set() { return new Set(String(this.el.className || '').split(/\s+/).filter(Boolean)); }
    _save(set) { this.el.className = Array.from(set).join(' '); }
    add(...names) { const s = this._set(); names.forEach(n => s.add(n)); this._save(s); }
    remove(...names) { const s = this._set(); names.forEach(n => s.delete(n)); this._save(s); }
    toggle(name, force) {
      const s = this._set();
      const on = force === undefined ? !s.has(name) : !!force;
      if (on) s.add(name); else s.delete(name);
      this._save(s);
      return on;
    }
    contains(name) { return this._set().has(name); }
  }
  class FakeElement {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.className = '';
      this.children = [];
      this.attributes = Object.create(null);
      this.dataset = Object.create(null);
      this.style = { setProperty: () => {} };
      this.textContent = '';
      this.title = '';
      this.classList = new FakeClassList(this);
    }
    get firstChild() { return this.children[0] || null; }
    appendChild(child) { this.children.push(child); return child; }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) this.children.splice(idx, 1);
      return child;
    }
    setAttribute(k, v) {
      this.attributes[k] = String(v);
      if (k === 'class') this.className = String(v);
    }
    getAttribute(k) { return this.attributes[k]; }
  }
  const document = {
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (_ns, tag) => new FakeElement(tag),
  };
  return { document, FakeElement };
}

function loadRenderers() {
  const { document } = makeFakeDom();
  const sandbox = { window: {}, document, console };
  sandbox.window = sandbox;
  const root = path.resolve(__dirname, '../../frontend/js');
  for (const file of [
    'algorithm-lab-core.js',
    'algorithm-lab-renderers-basic.js',
    'algorithm-lab-renderers-graph.js',
    'algorithm-lab-renderers-extra.js',
  ]) {
    vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file });
  }
  return sandbox.XingtuAlgoLab;
}

test('tree renderer builds sparse LeetCode level-order arrays with queue semantics', () => {
  const lab = loadRenderers();
  const vizTree = lab.renderers.tree;
  const inst = vizTree.build();
  const demo = { inputs: { root: [1, null, 2, 3] }, layout: { pointers: [] } };
  const info = vizTree.render(inst, demo, { line: 1, note: '' }, { root: [1, null, 2, 3] }, 0);
  assert.ok(!info.fallback);
  assert.equal(inst.tree.nodes.length, 3);
  const root = inst.tree.root;
  assert.equal(root.val, 1);
  assert.equal(root.children.length, 1);
  assert.equal(root.children[0].val, 2);
  assert.equal(root.children[0].children.length, 1);
  assert.equal(root.children[0].children[0].val, 3);
});

test('design renderer highlights exact step index when stepping backward over repeated ops', () => {
  const lab = loadRenderers();
  const vizDesign = lab.renderers.design;
  const inst = vizDesign.build();
  const ops = [
    { method: 'push', args: [1], kwargs: {} },
    { method: 'getMin', args: [], kwargs: {} },
    { method: 'push', args: [2], kwargs: {} },
    { method: 'getMin', args: [], kwargs: {} },
  ];
  const demo = { inputs: { className: 'MinStack', operations: ops }, result: [1, 1] };
  const forward = vizDesign.render(inst, demo, {}, { operation: 'getMin()', returned: 1, stack: [1, 2] }, 3);
  assert.match(forward.caption, /操作 4 \/ 4/);
  const backward = vizDesign.render(inst, demo, {}, { operation: 'getMin()', returned: 1, stack: [1] }, 1);
  assert.match(backward.caption, /操作 2 \/ 4/);
});

test('stack-queue renderer renders heap variables with tuple elements without fallback', () => {
  const lab = loadRenderers();
  const vizSQ = lab.renderers['stack-queue'];
  const inst = vizSQ.build();
  const demo = { inputs: { nums: [1, 1, 2], k: 2 }, layout: { primary: 'stack-queue' } };
  const info = vizSQ.render(inst, demo, {}, { heap: [[1, 2], [2, 1]] }, 0);
  assert.ok(!info.fallback);
  assert.match(info.caption, /堆 heap 大小 2/);
  assert.match(info.caption, /堆顶 \(1, 2\)/);
});

test('array and string renderers highlight search intervals and sliding windows', () => {
  const lab = loadRenderers();
  const vizArray = lab.renderers.array;
  const arrInst = vizArray.build();
  const arrDemo = {
    topic: '二分查找',
    inputs: { nums: [1, 3, 5, 7, 9] },
    layout: { pointers: ['mid', 'left', 'right'] },
  };
  vizArray.render(arrInst, arrDemo, {}, { nums: [1, 3, 5, 7, 9], left: 2, right: 4, mid: 3 }, 0);
  assert.equal(arrInst.cells[0].cell.classList.contains('excluded'), true);
  assert.equal(arrInst.cells[1].cell.classList.contains('excluded'), true);
  assert.equal(arrInst.cells[2].cell.classList.contains('in-range'), true);
  assert.equal(arrInst.cells[3].cell.classList.contains('current'), true);

  const vizString = lab.renderers.string;
  const strInst = vizString.build();
  const strDemo = {
    topic: '滑动窗口',
    inputs: { s: 'abcde' },
    layout: { pointers: ['right', 'left'] },
  };
  vizString.render(strInst, strDemo, {}, { s: 'abcde', left: 1, right: 3 }, 0);
  assert.equal(strInst.primaryRow.cells[0].el.classList.contains('in-window'), false);
  assert.equal(strInst.primaryRow.cells[1].el.classList.contains('in-window'), true);
  assert.equal(strInst.primaryRow.cells[2].el.classList.contains('in-window'), true);
  assert.equal(strInst.primaryRow.cells[3].el.classList.contains('in-window'), true);
  assert.equal(strInst.primaryRow.cells[4].el.classList.contains('in-window'), false);
});

test('matrix renderer maps flat binary-search mid/left/right onto 2D cubes', () => {
  const lab = loadRenderers();
  const vizMatrix = lab.renderers.matrix;
  const inst = vizMatrix.build();
  const grid = [[1, 3, 5], [7, 9, 11]];
  const demo = { inputs: { matrix: grid, target: 9 } };
  const info = vizMatrix.render(inst, demo, {}, { matrix: grid, left: 3, right: 5, mid: 4 }, 0);
  assert.match(info.caption, /当前 \[1\]\[1\] = 9/);
  assert.equal(inst.cells[0].cube.classList.contains('excluded'), true);
  assert.equal(inst.cells[4].cube.classList.contains('current'), true);
});
