/* The hub and the Hot100 workbench read the same account-scoped bank and status store. */
(() => {
  'use strict';

  function home({bank = [], statusOf, loading, loadError, pending, online} = {}) {
    const hot = bank.filter(q => q.category === 'hot100' && (!q.bankSource || q.bankSource === 'algorithm'));
    const exams = bank.filter(q => q.bankSource === 'exam408');
    const available = !loading && !loadError && hot.length > 0 && typeof statusOf === 'function';
    const done = available ? hot.filter(q => statusOf(q.id) === 'mastered').length : null;
    const percent = available ? (100 * done / hot.length).toFixed(1) : null;
    const sync = pending ? '待同步' : online === false ? '本机记录' : '';
    const status = loading ? '正在同步题库…' : !available ? '暂时无法读取进度'
      : `${done} / ${hot.length} 题（${percent}%）${sync ? ' · ' + sync : ''}`;
    return `
      <section class="practice-hub" aria-label="计算机练习空间">
        <div class="ph-main">
          <div>
            <h1>专项练习与题库</h1>
            <p>按章节做课程练习，或从一道算法题开始。</p>
            <a href="#space/learn/bank">打开课程题库 →</a>
          </div>
          <div class="ph-hot">
            <h2>力扣 Hot100</h2>
            <div role="status" data-hot-progress>${status}</div>
            ${available ? `<progress aria-label="Hot100 已完成" value="${done}" max="${hot.length}"></progress>` : ''}
            <a href="#space/practice/hot100" class="ov-main-action">${done ? '继续算法练习' : '开始算法练习'} →</a>
          </div>
        </div>
        <div id="practicePaths">
          <a href="#space/practice/ai">
            <span class="material-symbols-outlined" aria-hidden="true">assignment</span>
            <h2>我的小测与作答</h2><p>查看个人小测、原答案和评阅记录。</p>
          </a>
          <a href="#space/practice/exam408">
            <span class="material-symbols-outlined" aria-hidden="true">school</span>
            <h2>408 考研题库</h2><p>${!loading && !loadError && exams.length ? exams.length + ' 道题 · ' : ''}按知识点练习改编题与原创模拟题。</p>
          </a>
          <a href="#space/review">
            <span class="material-symbols-outlined" aria-hidden="true">edit_note</span>
            <h2>错题本</h2><p>回看原作答和解析，重新练习错题。</p>
          </a>
        </div>
      </section>`;
  }

  const materials = () => `
  <section class="practice-materials-page flex flex-col gap-4 max-w-xl mx-auto p-6 bg-surface-container-lowest rounded-2xl shadow-sm border border-outline-variant/30">
    <a href="#space/practice" class="text-xs text-primary font-semibold flex items-center gap-1 hover:underline">
      <span class="material-symbols-outlined text-[16px]">arrow_back</span> 返回练习首页
    </a>
    <div class="flex flex-col gap-2">
      <div class="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
        <span class="material-symbols-outlined text-[20px]">folder</span>
      </div>
      <span class="text-[11px] font-bold text-outline tracking-wider uppercase">COURSE PRACTICE</span>
      <h1 class="text-lg font-bold text-on-surface">资料学习与知识点练习</h1>
      <p class="text-xs text-on-surface-variant">资料可信解析并完成必要确认后自动生成题目，从知识点图谱进入对应练习。</p><a class="button button-blue" href="#space/materials">进入课程资料学习</a>
    </div>
    <div class="flex gap-2 pt-2">
      <a class="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold" href="#space/practice/hot100">先练算法 Hot100</a>
      <a class="px-4 py-2 rounded-xl bg-surface-container text-on-surface text-xs font-semibold hover:bg-surface-container-high" href="#space/practice/exam408">或者开始 408 练习 →</a>
    </div>
  </section>
  `;

  window.XingtuPracticeHub = { home, materials };
})();
