/* AI analysis UI: account-scoped server reports; model text is always escaped. */
(function(root){
  'use strict';
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const categoryNames={all:'全部题库',course:'课程题库',hot100:'力扣算法 Hot100',exam408:'408 考研题库'};
  const kindNames={weakness:'优先巩固',progress:'正在进步',pattern:'练习观察',coverage:'尚待探索'};
  const active=job=>job&&['queued','running','cancelling'].includes(job.status);
  const date=value=>new Date(value).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
  const range=filters=>`${filters.days?'最近 '+filters.days+' 天':'全部历史'} · ${categoryNames[filters.category]||'已归档题库'}`;
  const errors={AI_UNAVAILABLE:'AI 暂不可用，请检查服务设置后再试。',AUTH_REQUIRED:'请重新登录原账号后查看分析。',LOGIN_REQUIRED:'登录已过期，请重新登录。',
    ANALYSIS_BUSY:'已有分析或追问正在进行，请等待完成。',ANALYSIS_NO_RECORDS:'这个范围还没有练习记录。先完成几道题，或扩大分析范围。',
    ANALYSIS_INVALID_RESPONSE:'AI 返回的报告不完整，本次没有保存报告。',ANALYSIS_INVALID_REFERENCE:'AI 引用了范围以外的题目，本次没有保存报告。',
    AI_TRUNCATED:'AI 回复未完整生成，本次没有保存报告。',JOB_TIMEOUT:'AI 服务未在规定时间内完成，请核对调用结果。',AI_RUN_TIMEOUT:'本次分析超过运行时限，请核对调用结果。',AI_COST_BUDGET_EXCEEDED:'本次分析超出已设置的调用预算。',AI_PRICING_REQUIRED:'服务尚未配置预算所需的模型价格。'};

  function create({client,store,navigate,accountId='local'}={}){
    let node=null,timer=null,reports=[],report=null,job=null,available=true,loading=false,submitting=false,submittingKind=null,pendingFilters=null,pendingCreatedAt=null,message='',draft='',selection={days:7,category:'all',includeNotes:true},activeTab='report',planUI=null,frameworkUI=null;
    let generation=0,pending=null;
    function sourceHTML(snapshot){
      const sources=snapshot.activitySources;if(!sources?.evidence?.length&&!snapshot.scheduleWindow)return '';
      const c=sources.counts;
      return `<section class="panel"><h3>多来源事实</h3><p>学习对话 ${c.conversations} 份 / 用户提问 ${c.userQuestions} 条；课程完成确认 ${c.courseConfirmations} 次 / 撤销 ${c.courseUndone} 次；计划操作 ${c.planOperations} 次。关联操作分列，不相加为学习次数。</p><p>小测原始作答 ${c.quizAttempts} 次：客观判分 ${c.objective} 次（正确 ${c.objectiveCorrect} 次），AI 参考评阅 ${c.aiReference} 次，人工修正 ${c.humanCorrection} 次，待评阅/未确定 ${c.ungraded} 次，争议 ${c.disputed} 次。复核不增加作答次数。</p>${snapshot.scheduleWindow?`<p>周期补报范围 ${escape(date(snapshot.scheduleWindow.from))} — ${escape(date(snapshot.scheduleWindow.through))}；快照包含此前累计背景。</p>`:''}<details><summary>核对本次依据${sources.truncated?'（有明确截取）':''}</summary>${sources.evidence.map(row=>`<article><strong>${escape(row.title)}</strong><small>${escape(row.type)} · ${escape(row.at?date(row.at):row.id)}</small>${row.url?`<a href="${escape(row.url)}">打开同一作答</a>`:''}${row.excerpts?row.excerpts.map(m=>`<p>${escape(m.text)}</p>`).join(''):''}${row.answerExcerpt?`<p>原答案：${escape(row.answerExcerpt)}</p>`:''}${row.evaluation?.result?.feedback?`<p>评阅：${escape(row.evaluation.result.feedback)}</p>`:''}<p>${escape(row.courseId||row.planId||row.sessionId||'')} ${escape(row.episodeId||row.action||'')}</p></article>`).join('')}</details></section>`;
    }
    const pendingKey='xingtu-analysis-submission:'+accountId;
    try{pending=JSON.parse(sessionStorage.getItem(pendingKey)||'null');}catch{}
    function remember(value){pending=value;try{if(value)sessionStorage.setItem(pendingKey,JSON.stringify(value));else sessionStorage.removeItem(pendingKey);}catch{}}
    const errorText=error=>errors[error.code||error.message]||'连接暂时中断。恢复连接后可重新加载，已提交的任务会继续保留。';
    const button=(text,action,attributes='',primary=false)=>`<button type="button" class="button button-small ${primary?'button-blue':'button-outline'}" data-analysis-action="${action}" ${attributes}>${text}</button>`;
    const busy=()=>loading||submitting||active(job);
    const isAnalyzingReport=()=>Boolean((submitting&&submittingKind==='report')||(active(job)&&job.type!=='practice-analysis-chat'));
    function courseLink(q){
      if(!q.courseId||!q.nodeId)return '<a class="button button-small button-outline" href="#space/review">查看错题本</a>';
      const course=encodeURIComponent(q.courseId);
      const href=`book.html?courseId=${course}&view=practice#space/learn/${course}/practice/${encodeURIComponent(q.nodeId)}/${encodeURIComponent(q.id)}`;
      return `<a class="button button-small button-outline" href="${escape(href)}">回到原题 · ${escape(q.title)}</a>`;
    }
    function questionButtons(ids,snapshot){
      return `<div class="analysis-question-links">${ids.map(id=>{
        const q=snapshot.questions.find(item=>item.id===id);
        if(q?.category==='course')return courseLink(q);
        return q?button(escape(q.title),'practice',`data-id="${escape(id)}"`):'';
      }).join('')}</div>`;
    }
    function reportHTML(){
      if(!report)return `<section class="analysis-empty p-8 text-center bg-surface-container-lowest/80 rounded-2xl border border-outline-variant/30 flex flex-col items-center gap-3"><div class="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><span class="material-symbols-outlined text-[24px]">insights</span></div><span class="text-xs font-semibold text-primary uppercase tracking-wider">学习诊断</span><h2 class="text-xl font-bold text-on-surface">先看看哪些题值得再练</h2><p class="text-xs text-on-surface-variant max-w-md">已有作答记录？选择右侧的时间和题库，开始分析。完成报告后，可以直接回到课程错题。</p><a class="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-all" href="#space/learn/bank">去课程题库练习 →</a></section>`;
      const {analysis:a,snapshot:s}=report,stats=s.stats;
      const accuracy=stats.attempts?Math.round(stats.correct/stats.attempts*100)+'%':'暂无作答';
      const coveragePercent=stats.bankQuestions>0?Math.min(100, stats.practicedQuestions/stats.bankQuestions*100):0;
      const courseMistakes=s.questions.filter(q=>q.category==='course'&&q.attempts>0&&q.lastAnswer?.result==='wrong');

      return `<article class="analysis-report flex flex-col gap-6" data-report="${escape(report.id)}" tabindex="0" aria-label="AI 学情报告">
        <!-- 1. Report Meta Badge & Header (Stitch Screen 6) -->
        <div class="bg-surface-container-lowest/90 backdrop-blur-xl rounded-2xl p-6 lg:p-7 border border-outline-variant/30 shadow-sm flex flex-col gap-5 relative overflow-hidden">
          <div class="absolute -top-24 -right-24 w-80 h-80 bg-primary/10 rounded-full blur-3xl pointer-events-none"></div>
          
          <div class="flex flex-wrap items-center justify-between gap-3 relative z-10">
            <div class="flex flex-wrap items-center gap-2">
              <div class="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container text-xs text-on-surface-variant">
                <span class="material-symbols-outlined text-[15px] text-primary">calendar_today</span>
                <span>${escape(range(report.filters))}</span>
              </div>
              <div class="flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-xs font-medium">
                <span class="material-symbols-outlined text-[15px]">schedule</span>
                <span>记录截至 ${escape(date(report.cutoff))}</span>
              </div>
            </div>
            <div class="flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-xs font-semibold">
              <span class="material-symbols-outlined text-[14px]">psychology</span>
              <span>AI 学情报告</span>
            </div>
          </div>

          <div class="flex flex-col gap-2 relative z-10">
            <div class="flex items-start gap-3">
              <span class="material-symbols-outlined text-tertiary text-[28px] mt-0.5 shrink-0">insights</span>
              <h2 class="font-headline-lg text-xl sm:text-2xl text-on-surface font-bold leading-snug">
                ${escape(a.title)}
              </h2>
            </div>
            <p class="text-xs text-on-surface-variant pl-10">
              ${stats.practicedQuestions===1?'本期只练习了 1 道题，暂不足以判断长期薄弱点。':'本报告依据所选时间范围内的学习记录生成。'}
            </p>
          </div>

          <!-- 2. Four Mini Metric Cards (Stitch Screen 6) -->
          <div class="grid grid-cols-2 md:grid-cols-4 gap-3 relative z-10 pt-1">
            <!-- Metric 1: 客观题作答 -->
            <div class="bg-surface-container-low rounded-xl p-3.5 flex flex-col justify-between border border-outline-variant/20">
              <div class="flex items-center justify-between">
                <span class="text-xs text-on-surface-variant font-medium">客观题作答</span>
                <span class="w-2 h-2 rounded-full ${stats.attempts>0?'bg-secondary':'bg-error animate-ping'}"></span>
              </div>
              <div class="my-2 flex items-baseline gap-1">
                <span class="text-2xl font-bold text-on-surface tracking-tight">${stats.attempts}</span>
                <span class="text-xs text-on-surface-variant">次</span>
              </div>
              <span class="text-[11px] ${stats.attempts>0?'text-secondary':'text-error'} font-medium">
                ${stats.attempts>0?'已记录样本':'样本偏低，建议练习'}
              </span>
            </div>

            <!-- Metric 2: 客观题正确率 -->
            <div class="bg-surface-container-low rounded-xl p-3.5 flex flex-col justify-between border border-outline-variant/20">
              <div class="flex items-center justify-between">
                <span class="text-xs text-on-surface-variant font-medium">客观题正确率</span>
                <span class="material-symbols-outlined text-outline text-[18px]">show_chart</span>
              </div>
              <div class="my-2">
                <span class="text-2xl font-bold text-primary tracking-tight">${accuracy}</span>
              </div>
              <span class="text-[11px] text-on-surface-variant">
                ${stats.attempts?'根据答卷计算':'等待新增答卷计算'}
              </span>
            </div>

            <!-- Metric 3: 练习覆盖率 -->
            <div class="bg-surface-container-low rounded-xl p-3.5 flex flex-col justify-between border border-outline-variant/20">
              <div class="flex items-center justify-between">
                <span class="text-xs text-on-surface-variant font-medium">练习覆盖率</span>
                <span class="font-code-sm text-xs text-primary font-bold">${coveragePercent>0&&coveragePercent<1?'&lt;1':Math.floor(coveragePercent)}%</span>
              </div>
              <div class="my-2 flex items-center justify-between">
                <div class="flex items-baseline gap-1">
                  <span class="text-2xl font-bold text-on-surface tracking-tight">${stats.practicedQuestions}</span>
                  <span class="text-xs text-on-surface-variant">题</span>
                </div>
                <svg class="w-7 h-7 text-primary -rotate-90" viewBox="0 0 36 36">
                  <circle class="text-surface-container-high" cx="18" cy="18" fill="none" r="14" stroke="currentColor" stroke-width="3"></circle>
                  <circle class="text-primary" cx="18" cy="18" fill="none" r="14" stroke="currentColor" stroke-dasharray="87.96" stroke-dashoffset="${87.96 * (1 - coveragePercent / 100)}" stroke-linecap="round" stroke-width="3.5"></circle>
                </svg>
              </div>
              <span class="text-[11px] text-on-surface-variant">题库共 ${stats.bankQuestions} 题</span>
            </div>

            <!-- Metric 4: 深度自评操作 -->
            <div class="bg-surface-container-low rounded-xl p-3.5 flex flex-col justify-between border border-outline-variant/20">
              <div class="flex items-center justify-between">
                <span class="text-xs text-on-surface-variant font-medium">深度自评记录</span>
                <span class="material-symbols-outlined text-secondary text-[18px]">rate_review</span>
              </div>
              <div class="my-2 flex items-baseline gap-1">
                <span class="text-2xl font-bold text-secondary tracking-tight">${stats.selfAssessments}</span>
                <span class="text-xs text-on-surface-variant">次操作</span>
              </div>
              <span class="text-[11px] text-secondary font-medium">${stats.selfAssessments?'已记录自评':'暂无自评'}</span>
            </div>
          </div>

          ${courseMistakes.length?`<section class="text-sm">
            <h3 class="font-semibold">本期课程错题 · ${courseMistakes.length} 道</h3>
            <div class="analysis-question-links">${courseMistakes.slice(0,3).map(courseLink).join('')}</div>
            ${courseMistakes.length>3?'<a class="text-xs text-primary" href="#space/review">打开错题本 →</a>':''}
          </section>`:''}

          <!-- 3. AI Natural Language Diagnostic Narrative (Stitch Screen 6) -->
          <div class="bg-surface-container-low/70 p-5 rounded-xl border border-outline-variant/20 flex flex-col gap-3">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-tertiary text-[20px]">auto_stories</span>
                <h3 class="font-headline-md text-sm text-on-surface font-bold">本期诊断</h3>
              </div>
              <span class="text-xs text-outline">模型分析完成</span>
            </div>
            <p class="text-sm text-on-surface leading-relaxed">${escape(a.summary)}</p>
          </div>

          <!-- Findings -->
          ${a.findings.length ? `
            <div class="flex flex-col gap-3">
              <span class="text-xs font-semibold text-outline tracking-wider uppercase">认知关键发现</span>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                ${a.findings.map(f=>`
                  <div class="p-4 rounded-xl bg-surface-container-low border border-outline-variant/20 flex flex-col gap-2">
                    <span class="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold text-[11px] w-fit">${kindNames[f.kind]||'诊断发现'}</span>
                    <h4 class="text-sm font-bold text-on-surface">${escape(f.title)}</h4>
                    <p class="text-xs text-on-surface-variant leading-relaxed">${escape(f.detail)}</p>
                    ${questionButtons(f.questionIds,s)}
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <!-- 4. Next Action Path (Stitch Screen 6) -->
          ${a.recommendations.length ? `
            <div class="flex flex-col gap-3">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-primary text-[20px]">route</span>
                <h3 class="text-sm text-on-surface font-bold">智能推荐的下一步行动路径</h3>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                ${a.recommendations.map((item,i)=>`
                  <div class="p-4 rounded-xl bg-surface-container-low border border-outline-variant/20 flex flex-col justify-between gap-3">
                    <div class="flex flex-col gap-1.5">
                      <span class="text-[11px] font-bold text-primary font-code-sm">STEP 0${i+1}</span>
                      <h4 class="text-sm font-bold text-on-surface">${escape(item.title)}</h4>
                      <p class="text-xs text-on-surface-variant leading-relaxed">${escape(item.reason)}</p>
                    </div>
                    ${questionButtons(item.questionIds,s)}
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <details class="text-xs text-on-surface-variant border-t border-outline-variant/20 pt-3">
            <summary class="cursor-pointer font-medium hover:text-primary">本次分析的依据与限制</summary>
            <p class="mt-2">所选范围内答对 ${stats.correct} 次，共作答 ${stats.attempts} 次。当前错题 ${stats.currentWrong} 道，自评已掌握 ${stats.selfReportedMastered} 道。</p>
            <ul class="list-disc pl-4 mt-1">${[...a.limitations,...s.limitations].map(line=>`<li>${escape(line)}</li>`).join('')}</ul>
          </details>

          ${sourceHTML(s)}

          <!-- Interactive Chat with Analysis -->
          <section class="border-t border-outline-variant/20 pt-4 flex flex-col gap-3">
            <h3 class="text-sm font-bold text-on-surface flex items-center gap-2">
              <span class="material-symbols-outlined text-[18px] text-primary">forum</span>
              继续问问这份分析报告
            </h3>
            <div class="flex flex-col gap-2 max-h-60 overflow-y-auto">
              ${report.conversation.map(row=>`
                <div class="p-3 rounded-xl text-xs ${row.role==='user'?'bg-primary-fixed/50 text-on-surface ml-8':'bg-surface-container-low text-on-surface mr-8'}">
                  <strong>${row.role==='user'?'你':'AI'}</strong>: ${escape(row.content)}
                </div>
              `).join('')}
            </div>
            <form data-analysis-chat class="flex gap-2">
              <input type="text" id="analysisQuestion" name="question" maxlength="1000" placeholder="例如：为什么建议我先巩固这个知识点？" ${busy()?'disabled':''} class="flex-1 px-3 py-2 rounded-xl bg-surface-container-low text-xs border border-outline-variant/30 outline-none focus:border-primary" value="${escape(draft)}">
              <button class="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container disabled:opacity-50" ${busy()||!available?'disabled':''}>发送</button>
            </form>
          </section>
        </div>
      </article>`;
    }

    function render(){
      if(!node?.isConnected)return;
      const working=busy();
      const heading = '<header class="diagnosis-heading"><h1>AI 学情分析</h1></header>';
      if(activeTab==='plan'){
        if(node.querySelector('#planSubmodule'))return;
        node.innerHTML = '<div id="planSubmodule"></div>';
        if(!planUI && window.XingtuPlan) planUI = window.XingtuPlan.create({toast:window.toast, navigate});
        planUI?.mount(node.querySelector('#planSubmodule'));
        return;
      }
      if(activeTab==='framework'){
        node.innerHTML = '<div id="frameworkSubmodule"></div>';
        if(!frameworkUI && window.XingtuFramework) frameworkUI = window.XingtuFramework.create({toast:window.toast, navigate});
        frameworkUI?.mount(node.querySelector('#frameworkSubmodule'));
        return;
      }
      const previous=node.querySelector('.analysis-report');
      const savedY=previous?.dataset.report===report?.id?previous?.scrollTop:0;
      const savedArchiveY=node.querySelector('.diagnosis-archive-list')?.scrollTop;
      node.innerHTML = heading + `<div class="diagnosis-layout">
        <main class="diagnosis-output">
          <div class="analysis-status text-xs text-on-surface-variant" role="status" aria-live="polite">${loading?'正在读取分析记录…':active(job)?escape(job.progress?.label||'任务已提交，AI 正在准备分析；离开页面后仍会继续。') :''}</div>
          ${message?`<div class="p-3 rounded-xl bg-error-container/40 text-error text-xs" role="alert">${escape(message)}</div>`:''}
          ${pending&&!active(job)?`<div class="p-3 rounded-xl bg-secondary-fixed/50 text-xs flex items-center justify-between"><span>上一次提交尚未收到明确回执。</span>${button('核对原任务','recover',submitting?'disabled':'')}</div>`:''}
          ${reportHTML()}
        </main>
        <aside class="diagnosis-options">
          <section class="bg-surface-container-lowest/85 backdrop-blur-xl rounded-2xl p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-3">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-primary text-[18px]">tune</span>
                <span class="text-sm font-bold text-on-surface">分析范围</span>
              </div>
              <span class="text-[10px] px-2 py-0.5 rounded-full bg-surface-container text-outline">自定义</span>
            </div>
            <label class="flex flex-col gap-1 text-xs text-on-surface-variant">
              <span>时间跨度</span>
              <select data-analysis-filter="days" ${working?'disabled':''} class="px-3 py-2 rounded-xl bg-surface-container-low text-xs border border-outline-variant/30 outline-none text-on-surface">
                ${[[7,'最近 7 天'],[30,'最近 30 天'],[0,'全部历史']].map(([v,t])=>`<option value="${v}" ${selection.days===v?'selected':''}>${t}</option>`).join('')}
              </select>
            </label>
            <label class="flex flex-col gap-1 text-xs text-on-surface-variant">
              <span>题库与知识范围</span>
              <select data-analysis-filter="category" ${working?'disabled':''} class="px-3 py-2 rounded-xl bg-surface-container-low text-xs border border-outline-variant/30 outline-none text-on-surface">
                ${Object.entries(categoryNames).map(([v,t])=>`<option value="${v}" ${selection.category===v?'selected':''}>${t}</option>`).join('')}
              </select>
            </label>
            <label class="flex items-center gap-2 text-xs text-on-surface p-2 rounded-lg bg-surface-container-low/70 cursor-pointer">
              <input type="checkbox" data-analysis-filter="includeNotes" ${selection.includeNotes?'checked':''} ${working?'disabled':''} class="rounded text-primary">
              <span>结合题目随手记与草稿批注</span>
            </label>
            <button type="button" class="w-full py-2.5 rounded-xl bg-primary text-on-primary font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm hover:bg-primary-container disabled:opacity-50 transition-all" data-analysis-action="generate" ${working||!available?'disabled':''}>
              <span class="material-symbols-outlined text-[16px]">bolt</span>
              <span>${submitting&&submittingKind==='report'?'正在提交…':isAnalyzingReport()?'正在分析中…':submitting||active(job)?'正在处理…':'生成分析报告'}</span>
            </button>
            ${!available?'<p class="text-[11px] text-error">AI 服务尚未配置；配置完成后重新加载即可开始。</p>':''}
          </section>

          <section class="bg-surface-container-lowest/85 backdrop-blur-xl rounded-2xl p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-3">
            <div class="flex items-center justify-between">
              <span class="text-sm font-bold text-on-surface">历史诊断归档</span>
              <button type="button" class="text-xs text-primary hover:underline" data-analysis-action="reload" ${loading?'disabled':''}>刷新</button>
            </div>
            <div class="diagnosis-archive-list flex flex-col gap-2">
              ${isAnalyzingReport()?`
                <div class="diagnosis-archive-pending p-3 rounded-xl text-left border flex flex-col gap-1.5" role="status" aria-live="polite" data-analysis-pending-item>
                  <div class="flex items-center justify-between gap-2">
                    <strong class="text-xs font-semibold text-on-surface truncate">新学情诊断报告</strong>
                    <span class="diagnosis-pending-badge inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0">
                      <span class="diagnosis-pending-dot" aria-hidden="true"></span>
                      <span>正在分析中</span>
                    </span>
                  </div>
                  <div class="flex items-center justify-between text-[10px] text-on-surface-variant gap-2">
                    <span>${escape(range(job?.progress?.filters||pendingFilters||selection))}</span>
                    <span class="font-code-sm">${escape(date(job?.createdAt||pendingCreatedAt||new Date().toISOString()))}</span>
                  </div>
                </div>
              `:''}
              ${reports.length?reports.map(item=>`
                <button type="button" class="p-3 rounded-xl text-left transition-all border border-outline-variant/20 flex flex-col gap-1 ${item.id===report?.id?'bg-primary-fixed/40 border-primary':'bg-surface-container-low hover:bg-surface-container'}" data-analysis-action="history" data-id="${escape(item.id)}">
                  <strong class="text-xs font-semibold text-on-surface truncate max-w-full">${escape(item.title)}</strong>
                  <div class="flex items-center justify-between text-[10px] text-on-surface-variant">
                    <span>${escape(range(item.filters))}</span>
                    <span class="font-code-sm">${escape(date(item.createdAt))}</span>
                  </div>
                </button>
              `).join(''):(isAnalyzingReport()?'':'<p class="text-xs text-outline">生成后自动保存，随时回来查看。</p>')}
            </div>
          </section>
        </aside>

      </div>`;
      const output=node.querySelector('.analysis-report');
      if(output&&savedY)output.scrollTop=savedY;
      if(savedArchiveY)node.querySelector('.diagnosis-archive-list').scrollTop=savedArchiveY;
    }

    async function openReport(id){
      const version=generation;
      const result=await client.analysisReport(id);
      if(version!==generation)return;
      report=result.report;
      const {days,category,includeNotes}=report.filters;
      selection={days,category:categoryNames[category]?category:'all',includeNotes};
      draft='';render();
    }
    function schedule(){clearTimeout(timer);if(node?.isConnected&&active(job))timer=setTimeout(poll,1500);}
    async function poll(){
      if(!node?.isConnected||!active(job))return;
      const version=generation;
      try{
        const result=await client.analysisJob(job.id);
        if(version!==generation)return;
        job=result.job;
        if(job.status==='succeeded'){
          pendingFilters=null;pendingCreatedAt=null;
          await openReport(job.result.reportId);
          const list=await client.analysisList();if(version!==generation)return;reports=list.reports;message='';
        }else if(!active(job)){pendingFilters=null;pendingCreatedAt=null;message=errorText({code:job.error})+(job.status==='unknown'?' 本次调用结果不明，系统不会自动重试；如需再次分析，请核对后手动开始。':'');}
        render();
      }catch(error){if(version===generation){message=errorText(error);render();}}
      finally{if(version===generation)schedule();}
    }
    async function load(){
      const version=generation;loading=true;message='';render();
      try{
        const result=await client.analysisList();if(version!==generation)return;
        reports=result.reports;available=result.available;
        job=result.jobs.find(active)||result.jobs[0]||null;
        if(reports.length)await openReport(reports.some(item=>item.id===report?.id)?report.id:reports[0].id);
        if(job?.status==='unknown')message=errorText({code:job.error})+' 本次调用结果不明，系统不会自动重试。';
      }catch(error){if(version===generation)message=errorText(error);}
      finally{if(version===generation){loading=false;render();schedule();}}
    }
    async function submit(recover=false,chat=false){
      if(busy()||!available)return;
      if(pending&&!recover){message='请先核对上一次提交的任务，再开始新的分析。';render();return;}
      if(chat&&!draft.trim())return;
      const proposed=chat?{chat:true,reportId:report.id,message:draft.trim(),idempotencyKey:crypto.randomUUID()}:{
        ...selection,includeConversations:false,includeCourses:false,includeQuizzes:false,includePlans:false,
        idempotencyKey:crypto.randomUUID()
      };
      const isChat=Boolean(recover?pending?.chat:chat);
      const version=generation;submitting=true;submittingKind=isChat?'chat':'report';
      if(!isChat){pendingFilters={...(recover&&pending?pending:selection)};pendingCreatedAt=new Date().toISOString();}
      message='';render();
      let request=pending;
      try{
        if(!recover){
          await store.ready;await store.flush(client);
          const state=await client.refreshState();store.applyServer(state);
          if(version!==generation)return;
          request=proposed;
          if(chat&&!request.message)return;
          remember(request);
        }
        if(!request)return;
        const result=request.chat?await client.askAnalysis(request.reportId,request):await client.createAnalysis(request);
        remember(null);
        if(version!==generation)return;
        job=result.job;
        if(request.chat)draft='';
        if(job.status==='succeeded'){
          await openReport(job.result.reportId);
          const list=await client.analysisList();if(version===generation)reports=list.reports;
        }
        else if(!active(job))message=errorText({code:job.error})+' 本次任务已结束，不会自动再次调用。';
      }catch(error){
        // A structured rejection means no uncertain submission remains. Transport failures retain its key.
        if(error.code&&error.code!=='PRACTICE_RESPONSE_INVALID')remember(null);
        if(version===generation)message=errorText(error);
      }finally{if(version===generation){submitting=false;submittingKind=null;if(!active(job)){pendingFilters=null;pendingCreatedAt=null;}render();schedule();}}
    }
    function goPractice(id){
      const q=report?.snapshot.questions.find(item=>item.id===id);if(!q)return;
      const category=q.category==='exam408'?'exam408':q.category==='hot100'&&!/^(g-|ds-)/.test(q.id)?'hot100':'legacy';
      const f=store.state.filters[category];for(const key of Object.keys(f))f[key]='';
      f.status=store.state.statuses[id]?.status||'pending';
      store.state.ui.category=category;
      store.state.ui.positions[category]={selected:id,scroll:0,completed:false};store.persist();
      navigate('#space/practice/'+category);
    }
    return {
      unmount(){planUI?.unmount?.();frameworkUI?.unmount?.();generation++;clearTimeout(timer);node=null;loading=false;submitting=false;submittingKind=null;},
      mount(target){
        activeTab=location.hash.split('/')[2]==='plans'?'plan':'report';
        node=target;render();
        node.onchange=event=>{const key=event.target.dataset.analysisFilter;if(!key)return;selection[key]=key==='days'?Number(event.target.value):key.startsWith('include')?event.target.checked:event.target.value;render();};
        node.oninput=event=>{if(event.target.id==='analysisQuestion')draft=event.target.value;};
        node.onsubmit=event=>{if(!event.target.matches('[data-analysis-chat]'))return;event.preventDefault();event.stopPropagation();submit(false,true);};
        node.onclick=event=>{const tab=event.target.closest('[data-tab-switch]');if(tab){event.preventDefault();activeTab=tab.dataset.tabSwitch;planUI?.unmount?.();frameworkUI?.unmount?.();render();return;}const el=event.target.closest('[data-analysis-action]');if(!el)return;event.preventDefault();event.stopPropagation();
          const action=el.dataset.analysisAction;
          if(action==='generate')submit();else if(action==='recover')submit(true);else if(action==='reload')load();
          else if(action==='practice')goPractice(el.dataset.id);
          else if(action==='history')openReport(el.dataset.id).catch(error=>{message=errorText(error);render();});
        };
        load();
      }
    };
  }
  root.XingtuAnalysis={create};
})(typeof globalThis!=='undefined'?globalThis:this);
