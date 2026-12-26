(async() => {
  'use strict';
  try {
  await window.XingtuAccountReady;
  let storage;try{storage=window.localStorage;}catch{storage={getItem(){return null;},setItem(){throw new Error('STORAGE_UNAVAILABLE');}};}
  // Open/hydrate the IndexedDB workspace in parallel with the account/bootstrap
  // network call; platform initialization awaits this promise before touching
  // workspace keys.  Failures keep the previous localStorage path.
  window.XingtuWorkspaceReady=(async()=>{
    if(window.XingtuDataOwner && window.XingtuBrowserCache?.open){
      try{const browserCache=await window.XingtuBrowserCache.open({storage,owner:window.XingtuDataOwner,accountId:window.XingtuAccountId||''});if(browserCache){storage=browserCache;window.XingtuWorkspaceStorage=browserCache;}}catch(error){console.warn('browser cache unavailable',error);}
    }
    return storage;
  })();
  await window.XingtuPlatform?.initialize();
  await window.XingtuWorkspaceReady;
  window.XingtuWorkspaceReady=null;
  const L=window.XingtuLearning,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
  const icons=()=>window.XingtuIcons?.();
  const e=window.XingtuRich.escape;
  const icon=name=>`<span data-icon="${name}"></span>`;
  const httpURL=value=>{try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url.href:'';}catch{return '';}};
  const allowedSourceUrls=sources=>(sources||[]).flatMap(source=>{const urls=[];if(typeof source?.url==='string'&&/^https?:\/\//i.test(source.url))urls.push(source.url);if(typeof source?.location==='string'&&/^https?:\/\//i.test(source.location))urls.push(source.location);return urls;});
  function openHash(hash){if(typeof hash!=='string'||!/^#(?:space\/[A-Za-z0-9_\/-]+|home)$/.test(hash)||hash.includes('..'))return false;if(location.hash===hash)window.dispatchEvent(new HashChangeEvent('hashchange'));else location.hash=hash;return true;}
  const store=window.XingtuWorkspaceStore.createStore({storage,learning:L}),state=store.state;
  window.addEventListener('xingtu:quiz-attempt',event=>{
    const {messageId,questionId,attemptId}=event.detail;
    for(const message of [...state.messages,...state.sessions.flatMap(session=>session.messages)]){
      if(message.id===messageId&&message.artifacts?.quiz){message.artifacts.quiz.attemptIds||={};message.artifacts.quiz.attemptIds[questionId]=attemptId;}
    }
    persist();
  });
  let agentRuns;
  // Declare before attach(): a failed portable import may call toast() synchronously
  // during attach, and a later let declaration would hit the temporal dead zone.
  let toastTimer;
  window.XingtuPlatform?.attach({store,state,toast,render});
  const viewLearning=Object.create(L);
  for(const key of ['documents','sources','questions'])Object.defineProperty(viewLearning,key,{get:()=>state.courseId==='course-default'?L[key]:[]});
  const courseQuestions=()=>viewLearning.questions;
  const allSources=()=>[...viewLearning.sources,...state.documents.filter(d=>!d.superseded&&!d.archived).flatMap(d=>Array.isArray(d.chunks)?d.chunks:[])];
  function persist(){const saved=store.persist();$('#storageNotice')?.toggleAttribute('hidden',saved);if(!saved)toast(store.error);return saved;}
  function toast(text,options){
    if(window.XingtuFeedback?.toast)return window.XingtuFeedback.toast(text,options);
    $('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3500);
  }
  window.toast=toast;
  let lastGlobalErrorAt=0;
  function surfaceGlobalError(reason){
    const msg=String(reason?.message||reason||'');
    if(!msg||/ResizeObserver loop|AbortError|cancelled|canceled|The play\(\) request was interrupted/i.test(msg))return;
    const now=Date.now();
    if(now-lastGlobalErrorAt<4000)return;
    lastGlobalErrorAt=now;
    console.error('[星途全局异常拦截]',reason);
    try{toast('页面遇到一点小波动，已自动保持当前状态；如显示异常可点击刷新。');}catch{}
  }
  window.addEventListener('error',event=>{
    if(event?.target&&event.target!==window)return;
    surfaceGlobalError(event?.error||event?.message);
  });
  window.addEventListener('unhandledrejection',event=>{
    surfaceGlobalError(event?.reason);
  });
  window.addEventListener('xingtu:browser-cache-error',event=>{const notice=$('#storageNotice');if(notice){notice.hidden=false;const box=notice.querySelector('div,span');if(box)box.textContent='浏览器大容量缓存写入失败；修改已尝试写入本地降级副本，请尽快导出备份并释放浏览器存储空间。';}try{toast(event.detail?.message||'浏览器大容量缓存写入失败，请导出备份。');}catch{}});
  const sidebarHub=window.XingtuSidebarHub?.create({state,store,toast,platform:window.XingtuPlatform});
  window.XingtuAsk=ask;
  window.addEventListener('xingtu:course-completed',async event=>{
    try{await window.XingtuPlatform.spaceFetch('/api/learning/space/plan/sync-course',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event.detail)});}
    catch(error){toast('课程记录已保存，计划同步未完成：'+error.message);}
  });
  const activeChats=new Map();
  const queuedAsks=new Map();
  const forceSendNext=new Map();
  const askStartingSessions=new Set();
  let editingQueueId='';
  function getQueuedAsks(sessionId){
    const sid=String(sessionId||'');
    return queuedAsks.get(sid)||[];
  }
  function isSessionPending(sessionId){return activeChats.has(String(sessionId||''));}
  function syncPendingState(){state.pending=isSessionPending(state.sessionId);}
  const workspace=window.XingtuWorkspace.createWorkspace({state,L:viewLearning,store,e,icon,persist,toast,render,sourceById,allSources,libraryService:window.XingtuLibrary,isSessionPending,syncPendingState,getQueuedAsks,getEditingQueueId:()=>editingQueueId});
  const {titles,renders,documentRows,currentQuestions,messageHtml,renderQueueDockHtml}=workspace.enhance(window.XingtuViews.createViews({state,L:viewLearning,e,icon,sourceById}));
  titles.ask='AI 助手';titles.overview='工作台概览';titles.knowledge='个人资料库';titles.media='课堂录音与视频研读';renders.knowledge=()=>'';
  renders.overview=()=>window.XingtuOverview?window.XingtuOverview.render({state,store}):'';
  renders.practice=()=>'<div id="practiceModule"></div>';
  titles.review='错题本';renders.review=()=>'<div id="practiceModule"></div>';
  titles.materials='课程资料学习';renders.materials=()=>'<div id="materialLearning"></div>';
  titles.algorithms='算法学习';renders.algorithms=()=>'<div id="algorithmLearning"></div>';
  titles.exams='408考研学习';renders.exams=()=>'<div id="examLearning"></div>';
  const chatService=window.XingtuChat.createChatService();
  const chatHelpers=window.XingtuChat;
  const renderedRichState=new WeakMap();
  const chatScroll=window.XingtuChatScroll?.create({
    getContainer:()=>$('#chatThread'),
    itemSelector:'[data-message-id]',
    topOffset:12,
    onChange:()=>syncScrollButton()
  })||null;
  function syncScrollButton(){
    if(!chatScroll)return;
    const thread=$('#chatThread'),bottom=$('#chatScrollBottom');
    if(!thread){bottom?.remove();return;}
    const show=state.view==='ask'&&!$('#spacePage').hidden&&Boolean(state.messages.length)&&chatScroll.getState().canJumpToLatest;
    if(!show){bottom?.remove();return;}
    if(bottom&&thread.contains(bottom))return;
    const btn=document.createElement('button');btn.type='button';btn.id='chatScrollBottom';btn.className='chat-scroll-bottom';btn.setAttribute('aria-label','回到底部');btn.textContent='↓ 回到最新';
    btn.onclick=()=>{chatScroll.jumpToLatest();syncScrollButton();};
    thread.append(btn);
  }
  /* Confirm the scoped document version (catalog metadata only; full chunks
     are fetched only when versions changed).  A failure is already surfaced by
     the workspace controller; callers then let the backend use its current
     authorized course scope instead of sending a stale default document list. */
  async function syncBeforeAsk(){
    if(!window.XingtuPlatform?.available||typeof workspace.syncDocuments!=='function')return true;
    try{await workspace.syncDocuments();return true;}catch{return false;}
  }
  /* Default sends use the backend's authoritative course scope immediately;
     hydrate/verify the local document list in parallel.  The workspace
     controller surfaces failures and keeps the scope dirty for retry. */
  function syncInBackground(){
    if(!window.XingtuPlatform?.available||typeof workspace.syncDocuments!=='function')return;
    try{const task=workspace.syncDocuments({background:true,whenStale:true});if(task&&typeof task.catch==='function')task.catch(()=>{});}catch{}
  }
  /* Page-scoped answer stream for surfaces that render answers themselves (video
     courses). It never touches the global chat state or the route. */
  async function askInline(question,{courseId,history=[],previousSources=[],documentIds=null,scopeKind=null,libraryScope=null,onUpdate=()=>{},signal}={}){
    const clean=String(question||'').trim();
    if(!clean)throw new Error('EMPTY_QUESTION');
    const releasePreload=window.XingtuPlatform?.deferLearningPreload?.();
    try{
    if(libraryScope){
      if(!window.XingtuPlatform?.personalLibraryScope)throw Error('请重启本地服务以启用资料范围。');
      return await chatService.stream({courseId:state.courseId,question:clean,mode:'ask',
        scopeKind:libraryScope.mode==='auto'?'default':'explicit',libraryScope,
        sources:[],history,previousSources,webSearch:false,deepThink:false,page:location.hash,
        sourcePolicy:state.strictSources?'strict':'augmented'},{workflow:true,signal,onUpdate});
    }
    const explicitDocs=Array.isArray(documentIds)?documentIds.filter(id=>typeof id==='string'&&id):null;
    const needsSync=Boolean(explicitDocs?.length||state.selectedDocuments?.length||workspace.uploadPending);
    let synced=true,awaitedSync=false;
    if(needsSync){awaitedSync=true;synced=await syncBeforeAsk();}else syncInBackground();
    const scopedSources=explicitDocs?allSources().filter(s=>explicitDocs.includes(s.documentId)):allSources();
    const effectiveScope=scopeKind||(explicitDocs?'explicit':'default');
    const selectedModelId=window.XingtuModels?.getSelectedId?.()||'';
    const request={courseId:typeof courseId==='string'&&courseId?courseId:state.courseId,question:clean,mode:'ask',scopeKind:effectiveScope,sources:scopedSources,history:Array.isArray(history)?history:[],previousSources:Array.isArray(previousSources)?previousSources:[],learning:{questions:[],records:[]},webSearch:false,deepThink:false,page:location.hash,sourcePolicy:state.strictSources?'strict':'augmented',...(selectedModelId?{modelId:selectedModelId}:{})};
    const documents=state.documents.filter(document=>document.remote&&!document.superseded&&!document.archived).map(document=>document.id);
    if(explicitDocs){request.documentIds=[...explicitDocs];}
    else if(awaitedSync&&synced&&documents.length)request.documentIds=documents;
    return await chatService.stream(request,{workflow:true,signal,onUpdate});
    }finally{releasePreload?.();}
  }
  window.XingtuAskInline=askInline;
  window.XingtuOpenLibraryChat=(scope)=>{
    if(!window.XingtuPlatform?.personalLibraryScope){toast('请重启本地服务以启用资料范围。');return;}
    const session=store.newSession();
    session.libraryScope=scope;
    state.mode='ask';
    persist();
    openHash('#space/ask');
  };
  /* Companion (小星) chat: system-guide knowledge first, ordinary chat fallback.
     The backend decides the route; when the endpoint is missing or the reply is
     unusable we keep the old course-RAG/general stream so the pet never breaks. */
  async function askCompanion(question,{courseId,history=[],previousSources=[],onUpdate=()=>{},signal}={}){
    const clean=String(question||'').trim();
    if(!clean)throw new Error('EMPTY_QUESTION');
    const releasePreload=window.XingtuPlatform?.deferLearningPreload?.();
    try{
    const platform=window.XingtuPlatform;
    if(platform?.available){
      const payload={question:clean,history:Array.isArray(history)?history:[],courseId:typeof courseId==='string'&&courseId?courseId:state.courseId,page:location.hash};
      const normalizeReply=reply=>{
        if(!reply||typeof reply!=='object')return null;
        const mapped=typeof chatHelpers?.mapCompanionReply==='function'?chatHelpers.mapCompanionReply(reply):reply;
        const usable=typeof mapped?.answer==='string'&&(mapped.answer.trim()||mapped.status==='unavailable'||mapped.answerStatus==='unavailable'||mapped.status==='not_found');
        if(!usable)return null;
        return {...mapped,sources:Array.isArray(mapped.sources)?mapped.sources:[],links:Array.isArray(mapped.links)?mapped.links:[],online:Boolean(mapped.online),route:mapped.route||'general',status:mapped.status||'ok',...(mapped.answerStatus?{answerStatus:mapped.answerStatus}:{})};
      };
      const partialReply=()=>({answer:text,status:'partial',answerStatus:'partial',route:'general',online:false,sources:[],links:[],knowledgePoints:[]});
      const codedError=(code)=>{const value=new Error(code||'AI_UNAVAILABLE');value.code=code||'AI_UNAVAILABLE';value.permanent=true;return value;};
      const timeoutSignal=typeof AbortSignal?.timeout==='function'?AbortSignal.timeout(330000):null;
      const requestSignal=(timeoutSignal&&signal&&typeof AbortSignal?.any==='function')?AbortSignal.any([signal,timeoutSignal]):(signal||timeoutSignal||undefined);
      const timeoutError=()=>{if(timeoutSignal?.aborted&&!signal?.aborted)return codedError('AI_TIMEOUT');return null;};
      let text='',fallbackAllowed=true,responseReceived=false;
      if(typeof window.XingtuSSE?.readSSE==='function'){
        try{
          const response=await platform.spaceFetch('/api/learning/space/companion/stream',{method:'POST',headers:{'Content-Type':'application/json',Accept:'text/event-stream'},body:JSON.stringify(payload),signal:requestSignal});
          responseReceived=true;
          if(!response.ok){
            if(![404,405].includes(response.status)){
              const value=await response.json().catch(()=>null);
              throw codedError(value?.error||'AI_UNAVAILABLE');
            }
          }else if(response.headers.get('content-type')?.includes('text/event-stream')&&response.body){
            fallbackAllowed=false;
            let finalReply=null, streamError=null;
            for await(const data of window.XingtuSSE.readSSE(response.body,{signal:requestSignal})){
              let event; try{event=JSON.parse(data);}catch{continue;}
              if(event.type==='workflow'){
                if(event.resetAnswer===true){
                  text='';
                  if(typeof onUpdate==='function')onUpdate({answer:'',draft:false,progress:typeof event.label==='string'?event.label:''});
                }else if(typeof event.label==='string'&&event.label&&typeof onUpdate==='function'){
                  onUpdate({progress:event.label});
                }
              }else if(event.type==='content'&&typeof event.text==='string'){
                text+=event.text; if(text)onUpdate({answer:text});
              }else if(event.type==='done'&&event.reply){
                finalReply=event.reply;
              }else if(event.type==='error'){
                streamError=event.error||'AI_UNAVAILABLE';
                if(event.partial)break;
                throw codedError(streamError);
              }
            }
            if(finalReply){
              const answer=normalizeReply(finalReply);
              if(answer){if(answer.answer!==text&&typeof onUpdate==='function')onUpdate({answer:answer.answer});return answer;}
            }
            if(text.trim())return partialReply();
            if(streamError)throw codedError(streamError);
          }
        }catch(error){
          if(signal?.aborted)throw error;
          if(text.trim())return partialReply();
          const timedOut=timeoutError();if(timedOut)throw timedOut;
          if(error?.name==='AbortError'&&!responseReceived)throw error;
          if(error?.permanent||!fallbackAllowed)throw error;
        }
      }
      if(fallbackAllowed){
        try{
          const response=await platform.spaceFetch('/api/learning/space/companion/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:requestSignal});
          if(response.ok){
            const value=await response.json().catch(()=>null);
            if(value?.ok){
              const answer=normalizeReply(value.reply||value);
              if(answer){if(typeof onUpdate==='function')onUpdate({answer:answer.answer});return answer;}
            }
            throw codedError(value?.error||'AI_UNAVAILABLE');
          }
          if(![404,405].includes(response.status)){
            const value=await response.json().catch(()=>null);
            throw codedError(value?.error||'AI_UNAVAILABLE');
          }
        }catch(error){
          if(signal?.aborted)throw error;
          const timedOut=timeoutError();if(timedOut)throw timedOut;
          if(error?.name==='AbortError')throw error;
          if(error?.permanent)throw error;
          if(![404,405].includes(error?.status))throw codedError('AI_CONNECTION_FAILED');
        }
      }
    }
    return await askInline(clean,{courseId,history,previousSources,onUpdate,signal});
    }finally{releasePreload?.();}
  }
  window.XingtuAskCompanion=askCompanion;
  const experience=window.XingtuExperience?.create({state});
  let activeChat;
  const historyLayout=window.XingtuHistoryLayout?.create();
  const searchUI=window.XingtuPlatform?.available?window.XingtuSearchWorkspace?.create({state,store,toast}):null;
  const practiceClient=window.XingtuPracticeClient?.createPracticeClient({accountId:window.XingtuAccountId||'local',storage,getCourseId:()=>state.courseId,workspaceMode:true});
  practiceClient?.setToken(window.XingtuPlatform?.token);
  const practiceStore=window.XingtuPracticeStore?.createStore({storage,accountId:window.XingtuAccountId||'local'});
  const practiceUI=window.XingtuPracticeView?.createPracticeView({store:practiceStore,client:practiceClient,toast,navigate:hash=>{location.hash=hash;}});
  const analysisUI=window.XingtuAnalysis?.create({client:practiceClient,store:practiceStore,navigate:hash=>{location.hash=hash;},accountId:window.XingtuAccountId||'local'});
  titles.analysis='AI 学情分析';
  titles.courses='课程学习';
  titles.learn='课程学习';
  renders.learn=()=>'<div id="learnHub"></div>';
  titles.exam408='408考研学习';
  renders.exam408=()=>'<div id="exam408Center"></div>';
  const coursesUI=window.XingtuCourses?.create({state,store,toast,ask,render,navigate:hash=>{location.hash=hash;}});
  renders.courses=()=>coursesUI?coursesUI.render():'<div class="courses-empty">课程模块加载中…</div>';
  renders.analysis=()=>'<div id="analysisModule"></div>';
  // analysis link is in static HTML

  const workbench=window.XingtuPlatform?.available?window.XingtuWorkbench?.create({state,store,toast}):null;
  const libraryUI=window.XingtuPlatform?.available?window.XingtuLibraryWorkspace?.create({state,store,toast}):null;
  const knowledgeUI=window.XingtuKnowledgeBase?.create({state,store,toast,render});window.XingtuKnowledgeUI=knowledgeUI;
  const materialLink=document.querySelector('[data-view="library"]');if(materialLink){materialLink.href='#space/knowledge';materialLink.dataset.view='knowledge';}
  const mediaUI=window.XingtuPlatform?.available?window.XingtuMediaWorkspace?.create({state,store,toast}):null;
  let frameworkUI; titles.frameworks='知识框架历史';renders.frameworks=()=>'<div id="frameworkHistory"></div>';
  let planSnapshot=null,planSnapshotAt=0,planRequest=null;
  async function mountLearningShortcuts(){
    if(state.view!=='review'||!window.XingtuPlatform?.available)return;
    const view=state.view,node=document.createElement('aside');node.className='learning-shortcuts';
    node.innerHTML='<a href="#space/analysis/plans" data-open-my-plan>我的计划</a><a href="#space/learn">继续学习课程</a><a href="#space/review">复习错题</a>';
    $('#spaceContent').prepend(node);
    try{
      if(Date.now()-planSnapshotAt>5000){
        planRequest ||= window.XingtuPlatform.spaceFetch('/api/learning/space/plan/active').then(r=>r.json()).then(data=>{planSnapshot=data.plan;planSnapshotAt=Date.now();}).finally(()=>{planRequest=null;});
        await planRequest;
      }
      if(!node.isConnected||state.view!==view)return;
      const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
      const days=planSnapshot?.days||[];
      const tasks=days.flatMap(day=>(day.tasks||[]).filter(t=>day.date<=today&&t.kind==='review'&&!t.completed).map(t=>({...t,date:day.date})));
      node.insertAdjacentHTML('afterbegin',`<strong>到期与逾期的计划复习任务</strong><span>${planSnapshot?e(planSnapshot.title):'暂无执行计划'}</span>`);
      if(tasks.length){
        const list=document.createElement('div');list.className='shortcut-task-list';
        list.innerHTML=tasks.map(t=>`<label><input type="checkbox" data-shortcut-task="${e(t.id)}" ${t.completed?'checked':''}>${e(t.title)} <small>${e(t.minutes)}分钟${t.date<today?' · 已逾期':''}</small></label>`).join('');
        node.append(list);
        list.onchange=async event=>{const input=event.target.closest('[data-shortcut-task]');if(!input)return;input.disabled=true;try{const response=await window.XingtuPlatform.spaceFetch('/api/learning/space/plan/task/toggle',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({planId:planSnapshot.id,taskId:input.dataset.shortcutTask,completed:input.checked,expectedRevision:planSnapshot.revision,operationId:'shortcut-'+input.dataset.shortcutTask+'-'+planSnapshot.revision+'-'+input.checked})});const value=await response.json();planSnapshot=value.plan;planSnapshotAt=Date.now();toast('已同步到我的计划');}catch(error){input.checked=!input.checked;toast(error.message);}finally{input.disabled=false;}};
      }else{node.insertAdjacentHTML('beforeend',`<small>没有到期的计划复习任务</small>`);}
    }catch(error){if(node.isConnected)node.insertAdjacentHTML('beforeend',`<small>计划暂未读取：${e(error.message)}</small>`);}
  }
  let modeSwitcherReady=false,modeSwitcherArea=null,modeSwitcherTimer=null,modeSwitcherBound=false,modeSwitcherNavWidth=0;
  function applyModeIndicatorGeometry(nav,link){
    const x=link.offsetLeft,w=link.offsetWidth;
    nav.querySelectorAll('.gooey-blob,.workspace-primary-neu').forEach(el=>{
      el.style.width=`${w}px`;
      el.style.transform=`translate3d(${x}px,0,0)`;
    });
  }
  function bindModeSwitcherPress(nav){
    if(modeSwitcherBound||!nav)return;
    modeSwitcherBound=true;
    modeSwitcherNavWidth=nav.offsetWidth;
    const clearPress=()=>nav.classList.remove('is-pressing');
    nav.addEventListener('pointerdown',event=>{if(event.target.closest('a'))nav.classList.add('is-pressing');});
    ['pointerup','pointercancel','pointerleave'].forEach(evt=>nav.addEventListener(evt,clearPress));
    nav.addEventListener('blur',clearPress,true);
    window.addEventListener('resize',()=>syncModeSwitcher(true),{passive:true});
    document.fonts?.ready?.then(()=>syncModeSwitcher(true));
    if(typeof ResizeObserver==='function'){
      const ro=new ResizeObserver(()=>{
        const w=nav.offsetWidth;
        if(!w||nav.classList.contains('is-moving')||Math.abs(w-modeSwitcherNavWidth)<2)return;
        modeSwitcherNavWidth=w;
        syncModeSwitcher(true);
      });
      ro.observe(nav);
    }
  }
  function syncModeSwitcher(instant=false){
    const nav=document.querySelector('.workspace-primary');
    if(!nav)return;
    bindModeSwitcherPress(nav);
    const active=nav.querySelector('a[aria-current="page"]');
    if(!active||!active.offsetWidth)return;
    modeSwitcherNavWidth=nav.offsetWidth;
    const nextArea=active.dataset.area||null;
    const shouldSnap=instant||!modeSwitcherReady||nextArea===modeSwitcherArea;
    if(shouldSnap){
      nav.classList.add('is-instant');
      nav.classList.remove('is-moving');
      applyModeIndicatorGeometry(nav,active);
      void nav.offsetWidth;
      nav.classList.remove('is-instant');
    }else{
      nav.classList.remove('is-instant');
      nav.classList.remove('is-moving');
      void nav.offsetWidth;
      nav.classList.add('is-moving');
      applyModeIndicatorGeometry(nav,active);
      clearTimeout(modeSwitcherTimer);
      modeSwitcherTimer=setTimeout(()=>nav.classList.remove('is-moving'),600);
    }
    modeSwitcherArea=nextArea;
    modeSwitcherReady=true;
  }
  let renderHold=null;
  function render(){
    if(renderHold&&renderHold.view===state.view&&renderHold.sessionId===state.sessionId)return;
    renderHold=null;
    window.XingtuMaterialLearning?.unmount();window.XingtuLearnHub?.unmount();window.XingtuCourseCenter?.unmount();window.XingtuExam408?.unmount();analysisUI?.unmount();frameworkUI?.unmount?.();
    const inCenter=['exams','exam408','algorithms','materials','courses','learn','practice','review','analysis','knowledge','frameworks','media'].includes(state.view);
    const sidebarOverview=state.view==='overview';
    document.body.classList.toggle('learning-center',inCenter);
    document.querySelector('[data-ai-session-section]').hidden=!(state.view==='ask'||sidebarOverview);
    document.querySelector('.learning-center-nav').hidden=!inCenter;
    const navSection=document.querySelector('#stitchNavSection');if(navSection)navSection.hidden=!inCenter;
    const courseSection = $('#sidebarCourseTitle');
    const inCourses = state.view === 'learn';
    courseSection.classList.toggle('is-current-section', inCourses);
    courseSection.classList.remove('active');
    courseSection.removeAttribute('aria-current');
    const [, , coursePage, courseTab] = location.hash.split('/');
    const currentSubpage = coursePage === 'videos' ? 'videos'
      : coursePage === 'bank' || courseTab === 'practice' ? 'bank' : 'shelf';
    $$('[data-course-nav]').forEach(link => {
      if (inCourses && link.dataset.courseNav === currentSubpage) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-area]').forEach(a=>a.setAttribute('aria-current',(a.dataset.area==='center')===inCenter?'page':'false'));
    syncModeSwitcher(false);
    window.XingtuStudyCompanion?.sync();
    practiceUI?.beforeRender();
    chatScroll?.beforeRender({sessionId:state.sessionId});
    workspace.beforeRender();$('#spaceContent').innerHTML=renders[state.view]();$('#documentCount').textContent=window.XingtuWorkspaceAppearance.isOriginal()?state.documents.filter(d=>!d.superseded).length:Number.isInteger(state.documentCount)?state.documentCount:window.XingtuPlatform?.available?'…':state.documents.filter(d=>!d.superseded&&!d.archived).length;icons();if(state.view==='exams')window.XingtuExamWorkspace.mount($('#examLearning'),location.hash.split('/')[2]);if(state.view==='algorithms')window.XingtuAlgorithmDemo.mount($('#algorithmLearning'),location.hash.split('/')[2]);if(state.view==='materials')window.XingtuMaterialLearning.mount($('#materialLearning'),state.courseId);if(state.view==='learn')window.XingtuLearnHub?.mount($('#learnHub'),location.hash.split('/'));if(state.view==='exam408')window.XingtuExam408?.mount($('#exam408Center'),location.hash.split('/'));workspace.afterRender();workbench?.prepare();libraryUI?.mount();workbench?.mount();experience?.mount();mediaUI?.mount();historyLayout?.mount();knowledgeUI?.mount();if(!window.XingtuWorkspaceAppearance.isOriginal())knowledgeUI?.refreshCount();const practiceModule=$('#practiceModule');if(practiceModule){if(state.view==='practice'&&location.hash.split('/')[2]==='ai')window.XingtuStudyQuiz?.directory(practiceModule,location.hash.split('/')[3],location.hash.split('/')[4]);else if(state.view==='review')practiceUI?.mountReview(practiceModule,{area:location.hash.split('/')[2]});else practiceUI?.mountPractice(practiceModule,{page:location.hash.split('/')[2],questionId:decodeURIComponent(location.hash.split('/')[3]||''),category:({foundation:'basic',interview:'interview',legacy:'legacy',hot100:'hot100',exam408:'exam408'})[location.hash.split('/')[2]]});}
    if(['knowledge','courses','analysis','frameworks','practice'].includes(state.view)){
      const isMyPlans=state.view==='analysis'&&location.hash.split('/')[2]==='plans';
      let context=null;try{context=JSON.parse(sessionStorage.getItem((window.XingtuDataKey||((key)=>key))('xingtu-material-return'))||'null');}catch{}
      const hasMaterialContext=context&&/^#space\/materials\//.test(context.hash);
      if(hasMaterialContext||isMyPlans)$('#spaceContent').insertAdjacentHTML('afterbegin',`<nav class="material-return" aria-label="学习位置"><a href="${e(hasMaterialContext?context.hash:'#space/materials/plan')}">← ${hasMaterialContext?'返回资料与知识点':'返回个性化学习'}</a>${state.view==='knowledge'||isMyPlans?'':`<span>${e(context.name)}</span>`}<span>当前位置：${e(isMyPlans?'我的学习计划':titles[state.view])}</span></nav>`);
      if(state.view==='practice'&&(location.hash.split('/')[2]==='legacy'||(location.hash.split('/')[2]==='ai'&&hasMaterialContext))){
        const content=$('#spaceContent'),workflow=document.createElement('div'),panel=document.createElement('section'),navigation=document.createElement('div');
        workflow.id='materialLearning';panel.className='panel material-learning';panel.append(navigation);workflow.append(panel);
        content.querySelector('.material-return')?.remove();
        while(content.firstChild)panel.append(content.firstChild);
        content.append(workflow);window.XingtuMaterialLearning?.mountWorkflow(navigation);
      }
    }
    chatScroll?.afterRender({sessionId:state.sessionId});
    agentRuns?.refresh();
    if(state.view==='analysis')analysisUI?.mount($('#analysisModule'));
    if(state.view==='courses')coursesUI?.mount();
    if(state.view==='overview')window.XingtuOverview?.mountListeners($('#spaceContent'),{ask,state,navigate:hash=>{location.hash=hash;}});
    sidebarHub?.sync(state.view);
    document.body.classList.toggle('in-ask', state.view === 'ask');
    const stitchRecent=$('#stitchRecentSessions');
    if(stitchRecent&&state.sessions){
      if(typeof globalThis.XingtuWorkspaceSessionList==='function'){
        stitchRecent.innerHTML=globalThis.XingtuWorkspaceSessionList(state.view==='overview'?4:undefined);
      }
    }
    const searchBox=$('#stitchSessionSearchBox');
    if(searchBox){
      searchBox.hidden=!Boolean(state.sessionSearchOpen||state.sessionQuery);
    }
    if(state.view==='frameworks'){frameworkUI ||= window.XingtuFramework.create({toast,navigate:hash=>{location.hash=hash;}});frameworkUI.mount($('#frameworkHistory'),location.hash.split('/')[2]);}
    // Review navigation stays focused on the three learning areas.

    window.XingtuStudyChat?.recover(state,persist,render);
    window.XingtuStudyQuiz?.mount($('#chatThread'));window.XingtuStudyQuiz?.recover(state,persist,render);
    syncEngineStatus();
    syncScrollButton();
  }
  let initialRoute=true,baseEngineStatus='本地模式',baseEngineOnline=false;
  function syncEngineStatus(){
    const el=$('#engineStatus');
    if(!el)return;
    if(state.view!=='ask'||!state.messages.length){el.textContent=baseEngineStatus;el.classList.toggle('online',baseEngineOnline);return;}
    const lastAi=[...state.messages].reverse().find(m=>m&&m.role==='ai');
    if(!lastAi){el.textContent=baseEngineStatus;el.classList.toggle('online',baseEngineOnline);return;}
    if(['partial','unavailable','stale','cancelled'].includes(lastAi.answerStatus)||lastAi.engine==='回答未完成'){
      el.textContent='回答未完成';el.classList.toggle('online',false);return;
    }
    el.textContent=baseEngineStatus;el.classList.toggle('online',baseEngineOnline);
  }
  function route(){const parts=location.hash.replace(/^#/,'').split('/');
    // Legacy learning entry points now forward to the confirmed three-tab shell.
    if(parts[0]==='space'&&parts[1]==='plan'){try{history.replaceState(null,'','#space/analysis/plans');}catch{}parts[1]='analysis';parts[2]='plans';parts.length=3;}
    if(parts[0]==='space'&&parts[1]==='materials'&&parts[2]==='plan'){try{history.replaceState(null,'','#space/analysis/plans');}catch{}parts[1]='analysis';parts[2]='plans';parts.length=3;}
    if(parts[0]==='space'&&parts[1]==='materials'){try{history.replaceState(null,'','#space/learn');}catch{}parts[1]='learn';}
    if(parts[0]==='space'&&parts[1]==='courses'){try{history.replaceState(null,'','#space/learn/videos');}catch{}parts[1]='learn';parts[2]='videos';parts.length=3;}if(parts[0]==='space'&&parts[1]==='algorithms'){parts[1]='practice';parts[2]='hot100';if(location.hash!=='#space/practice/hot100'){try{history.replaceState(null,'','#space/practice/hot100');}catch{}}}
    if(parts[0]==='space'&&parts[1]==='library'&&parts[2]!=='manage'&&window.XingtuPlatform?.available)parts[1]='knowledge';const space=parts[0]==='space';$('#homePage').hidden=space;$('#spacePage').hidden=!space;document.body.classList.toggle('in-space',space);document.body.classList.toggle('in-ask',space&&state.view==='ask');if(space){state.view=titles[parts[1]]?parts[1]:'ask';syncEngineStatus();const activeView=state.view==='practice'?({hot100:'algorithms',exam408:'exams',legacy:'materials',foundation:'materials',interview:'materials',ai:'materials'})[parts[2]]||'materials':state.view==='courses'?'materials':state.view==='media'?'knowledge':state.view;$$('[data-view]').forEach(a=>{a.classList.toggle('active',a.dataset.view===activeView);a.dataset.view===activeView?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');});render();void window.XingtuPlatform?.preloadLearningPages?.();document.title=`${titles[state.view]} · 星途`;if(!initialRoute){scrollTo({top:0,behavior:'instant'});$('#spaceContent').focus({preventScroll:true});}}else{document.title='星途 — 让知识，真正连起来';if(['possibilities','evidence','rhythm','learning-path'].includes(parts[0]))requestAnimationFrame(()=>document.getElementById(parts[0]).scrollIntoView());else if(!initialRoute)scrollTo({top:0,behavior:'instant'});}initialRoute=false;}
  function sourceById(id){return [...viewLearning.sources,...state.documents.flatMap(d=>d.chunks||[])].find(s=>s.id===id)||state.messages.flatMap(m=>m.sources||[]).find(s=>s.id===id)||(id?.startsWith('web-')?{id,title:'全网搜索网页',location:'互联网搜索',isWeb:true}:null);}
  function openSource(source){
    if(!source)return;
    if(source.originLibraryId&&knowledgeUI?.openCitation)return knowledgeUI.openCitation(source);
    const quote=typeof source.quote==='string'&&source.quote?source.quote:(typeof source.excerpt==='string'?source.excerpt:(typeof source.content==='string'?source.content:''));
    if(quote&&quote!==source.quote)source={...source,quote};
    const url=httpURL(source.url||(typeof source.location==='string'&&/^https?:\/\//i.test(source.location)?source.location:''));
    if(source.isWeb||url){
      if(url){window.open(url,'_blank','noopener,noreferrer');return;}
    }
    return workspace.openSource(source);
  }
  function focusChatInput(){
    if(state.view!=='ask'||$('#spacePage')?.hidden)return;
    const input=$('#chatInput');
    if(!input||input.disabled)return;
    try{input.focus({preventScroll:true});input.setSelectionRange(input.value.length,input.value.length);}catch{}
  }
  function syncComposerQueueDom(focusEditId=''){
    const dock=$('#chatQueueDock');
    if(!dock||typeof renderQueueDockHtml!=='function')return;
    const list=getQueuedAsks(state.sessionId);
    const html=renderQueueDockHtml(list,editingQueueId);
    dock.innerHTML=html;
    dock.hidden=!html;
    const input=$('#chatInput');
    if(input){
      input.placeholder=isSessionPending(state.sessionId)?'继续输入以加入排队队列…':'输入你想问的问题，或选择一条旧回答继续追问…';
    }
    if(focusEditId){
      const editEl=dock.querySelector(`[data-queue-edit-input="${CSS.escape(String(focusEditId))}"]`);
      if(editEl){editEl.focus();editEl.setSelectionRange(editEl.value.length,editEl.value.length);}
    }
  }
  function removeQueuedItem(sid,itemId){
    const list=queuedAsks.get(sid);
    if(!Array.isArray(list)||!list.length)return null;
    const idx=list.findIndex(item=>String(item.id)===String(itemId));
    if(idx<0)return null;
    const [removed]=list.splice(idx,1);
    if(!list.length)queuedAsks.delete(sid);
    if(editingQueueId===String(itemId))editingQueueId='';
    return removed;
  }
  /* Per-session multi-item queue: busy sessions dock follow-ups above the composer
     with inline force-send, edit, and delete controls and zero disruptive toasts. */
  function ask(question){
    window.XingtuAsk=ask;
    const clean=String(question==null?'':question).trim()||(workspace.attachments.length?'请根据附件内容帮我解答。':'');
    if(!clean){toast('请先输入问题');if(state.view==='ask')$('#chatInput')?.focus();return false;}
    if(!workspace.canAsk())return false;
    const sid=String(state.sessionId||'');
    if(isSessionPending(sid)||askStartingSessions.has(sid)){
      const list=queuedAsks.get(sid)||[];
      if(list.length>=10)return true;
      list.push({id:crypto.randomUUID(),text:clean});
      queuedAsks.set(sid,list);
      state.draft='';
      persist();
      const input=$('#chatInput');
      if(input)input.value='';
      if(state.view!=='ask')location.hash='space/ask';
      else{syncComposerQueueDom();focusChatInput();}
      return true;
    }
    startAsk(clean,{fromQueue:false,sessionId:sid});
    return true;
  }
  function startAsk(clean,{fromQueue=false,sessionId=state.sessionId}={}){
    const sid=String(sessionId||state.sessionId||'');
    if(!fromQueue&&state.sessionId===sid){
      state.draft='';
      const input=$('#chatInput');if(input)input.value='';
    }else if(fromQueue&&state.sessionId===sid&&(state.draft||'').trim()===clean){
      state.draft='';
      const input=$('#chatInput');if(input)input.value='';
    }
    askStartingSessions.add(sid);
    const releasePreload=window.XingtuPlatform?.deferLearningPreload?.();
    void Promise.resolve(askNow(clean,sid)).finally(()=>{askStartingSessions.delete(sid);releasePreload?.();});
  }
  function settleQueuedAsk(sid,stopped=false,reason=''){
    const forced=forceSendNext.get(sid);
    if(forced){
      forceSendNext.delete(sid);
      setTimeout(()=>{if(!isSessionPending(sid)&&!askStartingSessions.has(sid))startAsk(forced,{fromQueue:true,sessionId:sid});},40);
      return;
    }
    const list=queuedAsks.get(sid);
    if(!Array.isArray(list)||!list.length)return;
    if(stopped){
      if(state.sessionId===sid)syncComposerQueueDom();
      return;
    }
    const next=list.shift();
    if(!list.length)queuedAsks.delete(sid);
    if(editingQueueId===String(next.id))editingQueueId='';
    if(state.sessionId===sid)syncComposerQueueDom();
    setTimeout(()=>{if(!isSessionPending(sid)&&!askStartingSessions.has(sid))startAsk(next.text,{fromQueue:true,sessionId:sid});},60);
  }
  /* Every UI entry that jumps to the ask surface goes through this helper so the
     question survives the route render and is never lost on a busy assistant. */
  function openAsk(question){
    const clean=String(question==null?'':question).trim();
    if(!clean){toast('请先输入问题');return false;}
    if(!workspace.canAsk())return false;
    state.draft=clean;persist();
    if(location.hash!=='#space/ask')location.hash='space/ask';
    let tries=0;
    const send=()=>{
      if(state.view==='ask'){ask(clean);return;}
      if(++tries<60)requestAnimationFrame(send);else ask(clean);
    };
    requestAnimationFrame(send);
    return true;
  }
  window.XingtuOpenAsk=openAsk;
  async function askNow(clean,requestedSessionId=state.sessionId){
    const controller=new AbortController();
    const targetSessionId=String(requestedSessionId||state.sessionId||'');
    const targetSession=state.sessions.find(s=>s.id===targetSessionId)||null;
    const targetMessages=targetSession?(Array.isArray(targetSession.messages)?targetSession.messages:(targetSession.messages=[])):state.messages;
    activeChats.set(targetSessionId,{controller,session:targetSession});
    syncPendingState();
    let ai=null,userMessage=null,batch=[],request=null,requestContext=null,synced=true,awaitedSync=false;
    try{
      requestContext={
        sessionId:state.sessionId,
        courseId:state.courseId,
        mode:state.mode,
        webSearch:Boolean(state.webSearch),
        deepThink:Boolean(state.deepThink),
        sourcePolicy:state.strictSources?'strict':'augmented',
        modelId:window.XingtuModels?.getSelectedId?.()||'',
        page:location.hash,
        selectedDocuments:[...(state.selectedDocuments||[])],
        libraryScope:targetSession?.libraryScope||null
      };
      let storedScope=null;
      try{const raw=localStorage.getItem((window.XingtuDataKey||((key)=>key))('xingtu-c-learning:'+requestContext.courseId+':scope:'+requestContext.sessionId));if(raw!==null&&raw!==undefined){const scope=JSON.parse(raw);if(Array.isArray(scope))storedScope=scope;}}catch{}
      const personalScope=requestContext.libraryScope&&requestContext.libraryScope.mode!=='auto'?requestContext.libraryScope:null;
      if(personalScope&&!window.XingtuPlatform?.personalLibraryScope){
        const error=new Error('请重启本地服务以启用资料范围。');error.code='PERSONAL_SCOPE_UNAVAILABLE';throw error;
      }
      const explicitScope=Boolean(personalScope)||requestContext.selectedDocuments.length>0||storedScope!==null;
      const hasAttachments=Boolean(workspace.attachments?.length||workspace.uploadPending);
      if(personalScope&&hasAttachments){
        const error=new Error('请先将要使用的附件上传到资料库，或移除待发送的附件。');
        error.code='PERSONAL_SCOPE_WITH_ATTACHMENTS';throw error;
      }
      const needsDocumentSync=!personalScope&&(explicitScope||hasAttachments);
      // History belongs to the snapshot session and must be read before the
      // await; verified unchanged below before any request/message mutation.
      const {history,previousSources,previousAnswerKind}=workspace.historyFor(clean);
      if(needsDocumentSync){awaitedSync=true;synced=await syncBeforeAsk();}else if(!personalScope)syncInBackground();
      controller.signal.throwIfAborted();
      if(state.sessionId!==requestContext.sessionId||state.courseId!==requestContext.courseId){
        const error=new Error('对话或课程已切换');error.name='AbortError';error.code='CONTEXT_CHANGED';throw error;
      }
      const sources=personalScope?[]:state.selectedDocuments.length?allSources().filter(s=>requestContext.selectedDocuments.includes(s.documentId)):allSources();
      const courseDocuments=state.documents.filter(d=>d.remote&&!d.superseded&&!d.archived).map(d=>d.id);
      const scopeKind=explicitScope?'explicit':(awaitedSync&&synced&&!courseDocuments.length?'none':'default');
      request={courseId:requestContext.courseId,question:clean,mode:personalScope?'ask':requestContext.mode,sources,history,previousSources,previousAnswerKind,learning:{questions:[],records:[]},webSearch:!personalScope&&requestContext.webSearch,deepThink:requestContext.deepThink,page:requestContext.page,sourcePolicy:requestContext.sourcePolicy,scopeKind,...(requestContext.modelId?{modelId:requestContext.modelId}:{})};
      if(personalScope)request.libraryScope=personalScope;
      else if(window.XingtuPlatform?.personalLibraryScope&&!explicitScope&&!hasAttachments&&!request.webSearch&&request.sourcePolicy==='augmented'&&request.mode==='ask')request.libraryScope={mode:'auto'};
      const includeDocuments=!personalScope&&(explicitScope||(awaitedSync&&synced));
      if(includeDocuments&&courseDocuments.length)request.documentIds=requestContext.selectedDocuments.length?[...requestContext.selectedDocuments]:courseDocuments;
      if(includeDocuments&&storedScope!==null)request.documentIds=storedScope;
    }catch(error){
      const cancelled=controller.signal.aborted||error?.name==='AbortError';
      const contextChanged=error?.code==='CONTEXT_CHANGED';
      if(activeChats.get(targetSessionId)?.controller===controller)activeChats.delete(targetSessionId);
      syncPendingState();
      if(!contextChanged&&state.sessionId===targetSessionId&&!state.draft)state.draft=clean;
      persist();
      if(['PERSONAL_SCOPE_WITH_ATTACHMENTS','PERSONAL_SCOPE_UNAVAILABLE'].includes(error?.code))toast(error.message);
      else if(contextChanged)toast('对话或课程已切换，本次问题未发送。');
      else if(cancelled)toast('已停止生成。');
      else toast('问题发送失败，请重试。');
      if(!contextChanged)settleQueuedAsk(targetSessionId,true,cancelled?'cancelled':'failed');
      if(state.view==='ask'&&state.sessionId===targetSessionId&&!$('#spacePage').hidden)render();
      return;
    }
    ai={id:crypto.randomUUID(),role:'ai',text:'',reasoning:'',sources:[],engine:'正在回答',title:clean,createdAt:new Date().toISOString()};
    if(state.sessionId===targetSessionId)state.followupIndex=null;
    userMessage={id:crypto.randomUUID(),role:'user',text:clean,createdAt:new Date().toISOString()};
    batch=workspace.takeAttachments(userMessage);
    targetMessages.push(userMessage,ai);
    if(state.sessionId===targetSessionId&&state.messages!==targetMessages)state.messages=targetMessages;
    if(targetSession&&targetSession.title==='新的对话'&&!targetSession.customTitle){targetSession.title=clean.slice(0,24);}
    syncPendingState();persist();
    if(state.sessionId===targetSessionId){
      if(state.view!=='ask')location.hash='space/ask';else render();
      if(state.view==='ask')renderHold={view:state.view,sessionId:requestContext.sessionId};
      chatScroll?.startAnswer(ai.id,requestContext.sessionId);
      focusChatInput();
    }
    const thinkStart=Date.now();
    let thinkingDuration=null,thinkingCollapsed=false,thinkingAutoScroll=true,lastThinkingContent='',paintRafId=null,paintDirty=false,thinkTickId=null;
    function stopThinkTick(){if(thinkTickId!==null){clearInterval(thinkTickId);thinkTickId=null;}}
    thinkTickId=setInterval(()=>{
      if(activeChats.get(targetSessionId)?.controller!==controller||ai.engine!=='正在回答'||ai.text){stopThinkTick();return;}
      requestPaint();
    },1000);
    function requestPaint(){
      if(state.sessionId!==targetSessionId)return;
      paintDirty=true;
      if(paintRafId!==null)return;
      paintRafId=requestAnimationFrame(()=>{
        paintRafId=null;
        if(!paintDirty||activeChats.get(targetSessionId)?.controller!==controller||state.sessionId!==targetSessionId)return;
        paintDirty=false;
        paintAi();
      });
    }
    /* Reconcile rendered Markdown blocks in place so streaming updates never
       wipe stable earlier paragraphs/code blocks or cause a full-box flash. */
    function reconcileRichContent(richEl,html,generating){
      const existingCursor=richEl.querySelector(':scope > .stream-cursor');
      if(existingCursor)existingCursor.remove();
      const tpl=document.createElement('template');
      tpl.innerHTML=html;
      const nextNodes=Array.from(tpl.content.childNodes);
      const curNodes=Array.from(richEl.childNodes);
      let i=0;
      const shared=Math.min(curNodes.length,nextNodes.length);
      for(;i<shared;i++){
        const cur=curNodes[i],nxt=nextNodes[i];
        if(cur.nodeType!==nxt.nodeType)break;
        if(cur.nodeType===1){
          if(cur.outerHTML!==nxt.outerHTML){richEl.replaceChild(nxt,cur);continue;}
        }else if(cur.nodeValue!==nxt.nodeValue){
          cur.nodeValue=nxt.nodeValue;
        }
      }
      for(let j=curNodes.length-1;j>=i;j--)curNodes[j].remove();
      for(let j=i;j<nextNodes.length;j++)richEl.appendChild(nextNodes[j]);
      if(generating){const cursor=document.createElement('span');cursor.className='stream-cursor';cursor.setAttribute('aria-hidden','true');richEl.append(cursor);}
    }
    function patchSuggestionsOnly(targetAi){
      if(state.view!=='ask'||$('#spacePage').hidden||typeof messageHtml!=='function')return false;
      const idx=state.messages.indexOf(targetAi);
      const thread=$('#chatThread');
      const existing=thread?Array.from(thread.querySelectorAll('.ai-message')).find(el=>el.dataset.messageId===String(targetAi.id)):null;
      if(idx<0||!existing||!thread)return false;
      const tpl=document.createElement('template');
      tpl.innerHTML=messageHtml(targetAi,idx);
      const nextBox=tpl.content.querySelector('.suggested-followup-box');
      if(!nextBox)return true;
      const currentBox=existing.querySelector('.suggested-followup-box');
      if(currentBox)currentBox.replaceWith(nextBox);
      else (existing.querySelector('.message-body')||existing).appendChild(nextBox);
      icons();
      return true;
    }
    /* Patch the finished assistant message IN PLACE so stable streamed Markdown
       and KaTeX formulas never flash or reflow on completion. */
    function patchCompletedAi(targetAi){
      if(state.view!=='ask'||$('#spacePage').hidden||typeof messageHtml!=='function')return false;
      const idx=state.messages.indexOf(targetAi);
      const thread=$('#chatThread');
      const existing=thread?Array.from(thread.querySelectorAll('.ai-message')).find(el=>el.dataset.messageId===String(targetAi.id)):null;
      if(idx<0||!existing||!thread)return false;
      const tpl=document.createElement('template');
      tpl.innerHTML=messageHtml(targetAi,idx);
      const replacement=tpl.content.firstElementChild;
      if(!replacement)return false;
      const curBody=existing.querySelector('.message-body');
      const nextBody=replacement.querySelector('.message-body');
      const curRich=curBody?.querySelector(':scope > .rich-content');
      const nextRich=nextBody?.querySelector(':scope > .rich-content');
      if(curBody&&nextBody&&curRich&&nextRich){
        const beforeRichTop=curRich.getBoundingClientRect().top;
        existing.className=replacement.className;
        if(replacement.hasAttribute('data-answer-status'))existing.setAttribute('data-answer-status',replacement.getAttribute('data-answer-status'));
        else existing.removeAttribute('data-answer-status');
        const curMeta=curBody.querySelector(':scope > .message-meta');
        const nextMeta=nextBody.querySelector(':scope > .message-meta');
        if(curMeta&&nextMeta)curMeta.replaceWith(nextMeta);
        // Sync thinking box in place (collapse smoothly without flicker).
        const curThink=curBody.querySelector(':scope > .thinking-box');
        const nextThink=nextBody.querySelector(':scope > .thinking-box');
        if(nextThink){
          if(curThink){
            const lbl=curThink.querySelector('.thinking-label'),nLbl=nextThink.querySelector('.thinking-label');
            if(lbl&&nLbl)lbl.textContent=nLbl.textContent;
            const cnt=curThink.querySelector('.thinking-content'),nCnt=nextThink.querySelector('.thinking-content');
            if(cnt&&nCnt&&cnt.textContent!==nCnt.textContent)cnt.textContent=nCnt.textContent;
            curThink.open=false;
          }else{
            const metaAfter=curBody.querySelector(':scope > .message-meta');
            if(metaAfter)metaAfter.after(nextThink);else curBody.prepend(nextThink);
          }
        }else if(curThink){
          curThink.remove();
        }
        // Sync tool trace block between thinking box and rich-content.
        curBody.querySelectorAll(':scope > .mcp-trace').forEach(el=>el.remove());
        const nextTrace=nextBody.querySelector(':scope > .mcp-trace');
        if(nextTrace)curRich.before(nextTrace);
        // Remove draft badge and cursor; keep .rich-content untouched if HTML matches.
        curBody.querySelector(':scope > .draft-badge')?.remove();
        curBody.querySelector(':scope > .stream-text')?.remove();
        curRich.querySelector(':scope > .stream-cursor')?.remove();
        curRich.hidden=false;
        const finalHtml=targetAi.text?window.XingtuRich.render(targetAi.text,{allowedUrls:allowedSourceUrls(targetAi.sources)}):'';
        const prevState=renderedRichState.get(curRich)||{};
        if(prevState.html!==finalHtml){
          reconcileRichContent(curRich,finalHtml,false);
        }
        renderedRichState.set(curRich,{key:(targetAi.text||'')+'\u00000',html:finalHtml});
        // Replace only trailing blocks after .rich-content (notices, citations, actions, suggestions).
        while(curRich.nextSibling)curRich.nextSibling.remove();
        let tail=nextRich.nextSibling;
        while(tail){
          const nextTail=tail.nextSibling;
          curBody.appendChild(tail);
          tail=nextTail;
        }
        // Compensate scrollTop for any height change above .rich-content (e.g., collapsing
        // or removing .thinking-box) so the text the user is reading never jumps/jolts.
        const afterRichTop=curRich.getBoundingClientRect().top;
        const topDelta=afterRichTop-beforeRichTop;
        if(Math.abs(topDelta)>0.5&&thread.scrollTop>0){
          thread.scrollTop=Math.max(0,thread.scrollTop+topDelta);
        }
      }else{
        existing.replaceWith(replacement);
      }
      thread.setAttribute('aria-busy',String(Boolean(state.pending)));
      const stopBtn=$('#chatForm .stop-button');
      if(stopBtn&&!state.pending)stopBtn.remove();
      const sendBtn=$('#chatForm .send-button');
      if(sendBtn&&!state.pending){
        sendBtn.setAttribute('aria-label','发送问题');
        sendBtn.removeAttribute('title');
      }
      if(!state.pending){
        $('#chatForm')?.querySelectorAll('button[disabled]').forEach(btn=>btn.removeAttribute('disabled'));
        const sidebarBtn=document.querySelector(`.session-item-btn[data-session="${CSS.escape(String(state.sessionId||''))}"]`);
        sidebarBtn?.querySelector('.animate-pulse')?.remove();
      }
      syncComposerQueueDom();
      const note=$('#chatForm .composer-note');
      if(note&&!state.pending){note.textContent='';note.hidden=true;}
      icons();
      return true;
    }
    /* Single paint path for the in-flight assistant message. Text is the
       authoritative state; this coalesces DOM writes to one paint per frame. */
    function paintAi(){
      if(state.view!=='ask'){chatScroll?.contentChanged();syncScrollButton();return;}
      const article=$$('#chatThread .ai-message').find(el=>el.dataset.messageId===String(ai.id));
      const body=article?.querySelector('.message-body');
      if(body){
        const generating=ai.engine==='正在回答';
        const streamedChars=ai.text?ai.text.length:0;
        const hasReasoning=Boolean(ai.reasoning&&ai.reasoning.trim());
        const thinkingText=ai.reasoning||ai.progress||'';
        // When deepThink is off (no reasoning), remove the temporary status box as soon as
        // answer prose starts streaming so completion never removes height above the text.
        const showThinking=Boolean(hasReasoning||(generating&&!streamedChars));
        let thinkingBox=body.querySelector('.thinking-box');
        const threadEl=$('#chatThread');
        const richAnchor=body.querySelector(':scope > .rich-content');
        const beforeRichTop=richAnchor&&streamedChars?richAnchor.getBoundingClientRect().top:null;
        if(showThinking){
          const liveElapsed=Math.max(0,Math.floor((Date.now()-thinkStart)/1000));
          const durationSec=Number.isFinite(ai.thinkingSeconds)?ai.thinkingSeconds:Number.isFinite(ai.timings?.totalMs)?Math.max(1,Math.round(ai.timings.totalMs/1000)):null;
          const label=generating?(streamedChars?'正在输出…':(liveElapsed>0?`思考中… ${liveElapsed} 秒`:'思考中…')):('已思考'+(durationSec?'（用时 '+durationSec+' 秒）':''));
          const content=thinkingText||'正在思考并核查课程依据…';
          if(!thinkingBox){
            const meta=body.querySelector('.message-meta');
            const boxEl=document.createElement('details');boxEl.className='thinking-box';boxEl.open=hasReasoning;
            boxEl.innerHTML='<summary class="thinking-summary"><span class="thinking-spark">✳</span><span class="thinking-label"></span><span class="thinking-arrow">▾</span></summary><div class="thinking-content"></div>';
            if(meta&&meta.nextSibling)meta.parentNode.insertBefore(boxEl,meta.nextSibling);else body.prepend(boxEl);
            thinkingBox=boxEl;
          }else if(hasReasoning&&!streamedChars&&!thinkingCollapsed&&!thinkingBox.dataset.autoOpened){
            thinkingBox.open=true;
            thinkingBox.dataset.autoOpened='1';
          }
          const lbl=thinkingBox.querySelector('.thinking-label');if(lbl)lbl.textContent=label;
          const cnt=thinkingBox.querySelector('.thinking-content');
          if(cnt){
            if(!cnt.dataset.followBound){
              cnt.dataset.followBound='1';
              cnt.addEventListener('scroll',()=>{
                thinkingAutoScroll=(cnt.scrollHeight-cnt.scrollTop-cnt.clientHeight)<=28;
              },{passive:true});
            }
            const thinkingChanged=cnt.textContent!==content;
            if(thinkingChanged)cnt.textContent=content;
            if(generating&&thinkingBox.open&&thinkingAutoScroll&&(thinkingChanged||content!==lastThinkingContent)){
              cnt.scrollTop=cnt.scrollHeight;
            }
            lastThinkingContent=content;
          }
          // Collapse smoothly once answer prose starts streaming (or finishes).
          if((!generating||(hasReasoning&&streamedChars))&&!thinkingCollapsed){thinkingBox.open=false;thinkingCollapsed=true;}
        }else if(thinkingBox){
          thinkingBox.remove();
        }
        if(beforeRichTop!==null&&richAnchor&&threadEl&&threadEl.scrollTop>0){
          const delta=richAnchor.getBoundingClientRect().top-beforeRichTop;
          if(Math.abs(delta)>0.5)threadEl.scrollTop=Math.max(0,threadEl.scrollTop+delta);
        }
        let richEl=body.querySelector('.rich-content');
        if(richEl){
          richEl.hidden=false;
          const paintKey=(ai.text||'')+'\u0000'+(generating?1:0);
          const previous=renderedRichState.get(richEl)||{};
          if(previous.key!==paintKey){
            const html=ai.text?window.XingtuRich.render(ai.text,{allowedUrls:allowedSourceUrls(ai.sources)}):'';
            if(previous.html!==html){
              reconcileRichContent(richEl,html,generating);
            }else if(generating&&!richEl.querySelector(':scope > .stream-cursor')){
              const cursor=document.createElement('span');cursor.className='stream-cursor';cursor.setAttribute('aria-hidden','true');richEl.append(cursor);
            }else if(!generating){
              richEl.querySelector(':scope > .stream-cursor')?.remove();
            }
            renderedRichState.set(richEl,{key:paintKey,html});
          }
        }
        let draftBadge=body.querySelector('.draft-badge');
        if(ai.draft){
          if(!draftBadge){draftBadge=document.createElement('span');draftBadge.className='draft-badge';draftBadge.setAttribute('role','status');draftBadge.textContent='正在组织答案…';if(richEl)richEl.before(draftBadge);else body.append(draftBadge);}
        }else if(draftBadge)draftBadge.remove();
        const streamP=body.querySelector('.stream-text');if(streamP)streamP.hidden=true;
      }
      chatScroll?.contentChanged();syncScrollButton();
    }
    try{
      const stream=batch.length?((input,options)=>workspace.imageChat(input,options,batch)):chatService.stream.bind(chatService);
      const explicitPersonalScope=request.libraryScope&&request.libraryScope.mode!=='auto';
      const planning=!explicitPersonalScope&&!batch.length&&window.XingtuPlatform?.available?await window.XingtuStudyChat?.handle({question:clean,history:request.history,sessionId:requestContext.sessionId,operationId:userMessage.id},{signal:controller.signal,onReference(reference){ai.artifacts={studyPlanning:reference};persist();}}):null;
      const quiz=!explicitPersonalScope&&!planning&&!batch.length&&window.XingtuPlatform?.available?await window.XingtuStudyQuiz?.tryChat({question:clean,sessionId:requestContext.sessionId,operationId:userMessage.id},{signal:controller.signal,onReference(reference){ai.artifacts={quiz:reference};persist();}}):null;
      const result=planning||quiz||await stream(request,{workflow:true,signal:controller.signal,onUpdate(update){
        if(!update||typeof update!=='object')return;
        if(typeof window.XingtuChat.applyStreamUpdate==='function')window.XingtuChat.applyStreamUpdate(ai,update);
        else{if(update.draft!==true&&typeof update.answer==='string')ai.text=update.answer;if(typeof update.draft==='boolean')ai.draft=update.draft;if(update.progress)ai.progress=update.progress;if(typeof update.reasoning==='string')ai.reasoning=update.reasoning;if(update.final===true)ai.organizing=false;}
        if(update.agent){ai.agent=update.agent;ai.toolCalls=window.XingtuMCPTrace.collect(ai.toolCalls,update.agent);}
        if(update.toolCalls)ai.toolCalls=update.toolCalls;
        if(update.runId)ai.runId=update.runId;
        if(update.agent||update.toolCalls)persist();
        if(ai.text&&!thinkingDuration){
          stopThinkTick();
          thinkingDuration=Math.max(1,Math.round((Date.now()-thinkStart)/1000));
          ai.thinkingSeconds=thinkingDuration;
        }
        requestPaint();
      }});
      controller.signal.throwIfAborted();
      stopThinkTick();
      if(result.transcript)userMessage.transcript=result.transcript;
      const finalAnswer=typeof result.answer==='string'?result.answer:'';
      const answerStatus=['answered','partial','unavailable','stale','cancelled'].includes(result.answerStatus)?result.answerStatus:'';
      const incompleteStatus=['partial','unavailable','stale','cancelled'].includes(answerStatus);
      const failedStatus=answerStatus==='unavailable'||answerStatus==='stale';
      const cancelledStatus=answerStatus==='cancelled';
      const guideEngine=['系统指南','系统指南未收录','学习数据'].includes(result.engine);
      const notices=Array.isArray(result.notices)?result.notices:[];
      const resultLinks=Array.isArray(result.links)?result.links:[];
      const inlineSuggestionsAllowed=!incompleteStatus&&!guideEngine&&!result.artifacts?.studyPlanning&&!result.artifacts?.quiz;
      const suggestionsAllowed=inlineSuggestionsAllowed&&result.skipSuggestions!==true&&result.online===true;
      const suggested=inlineSuggestionsAllowed&&Array.isArray(result.suggestedQuestions)?result.suggestedQuestions.filter(item=>typeof item==='string'&&item.trim()).slice(0,3):[];
      const elapsedMs=Math.max(100,Date.now()-thinkStart);
      const timings=result.timings&&typeof result.timings==='object'?{...result.timings,totalMs:Number.isFinite(result.timings.totalMs)?result.timings.totalMs:elapsedMs}:{totalMs:elapsedMs};
      Object.assign(ai,{text:finalAnswer,reasoning:result.reasoning||'',sources:Array.isArray(result.sources)?result.sources:[],engine:result.engine,failed:failedStatus,...(cancelledStatus?{cancelled:true}:{}),...(answerStatus?{answerStatus}:{}),notices,links:resultLinks,...(result.webStatus?{webStatus:result.webStatus}:{}),...(result.retrieval?{retrieval:result.retrieval}:{}),...(result.sourcePolicy?{sourcePolicy:result.sourcePolicy}:{}),...(result.scopeKind?{scopeKind:result.scopeKind}:{}),...(typeof result.deepThinkApplied==='boolean'?{deepThinkApplied:result.deepThinkApplied}:{}),...(result.skipSuggestions===true?{skipSuggestions:true}:{}),...(result.reason?{reason:result.reason}:{}),...(result.verification?{verification:result.verification}:{}),...(result.fallback?{fallback:result.fallback}:{}),timings,...(result.agent?{agent:result.agent}:{}),...(result.workflow?{workflow:result.workflow}:{}),...(result.artifacts?{artifacts:result.artifacts}:{}),...(result.semanticReview?{semanticReview:result.semanticReview}:{})});
      ai.draft=false;ai.organizing=false;
      if(suggested.length)ai.suggestedQuestions=suggested;
      if(result.agent)ai.toolCalls=window.XingtuMCPTrace.collect(ai.toolCalls,result.agent);
      if(result.toolCalls)ai.toolCalls=result.toolCalls;
      if(result.runId)ai.runId=result.runId;
      if(!ai.thinkingSeconds)ai.thinkingSeconds=Math.max(1,Math.round(elapsedMs/1000));
      if(state.sessionId===targetSessionId){
        $('#engineStatus').textContent=incompleteStatus?'回答未完成':result.engine==='应用信息'?'应用信息':result.online?'在线':result.workflow?'本地模式':'本地检索模式';
        $('#engineStatus').classList.toggle('online',result.online);
      }
      if(suggestionsAllowed&&!suggested.length&&result.online){
        const suggestionsPromise=window.XingtuChat.requestSuggestions?.({courseId:requestContext.courseId,question:clean,answer:finalAnswer,history:request.history});
        suggestionsPromise?.then(questions=>{
          if(!Array.isArray(questions)||!questions.length)return;
          ai.suggestedQuestions=questions;
          if(isSessionPending(targetSessionId))return;
          persist();
          if(state.view==='ask'&&state.sessionId===targetSessionId&&!$('#spacePage').hidden&&!patchSuggestionsOnly(ai))render();
        }).catch(()=>{});
      }
    }catch(error){
      const cancelled=controller.signal.aborted||error?.name==='AbortError';
      Object.assign(ai,{text:cancelled?'已停止生成。你可以修改问题或重新发送。':({IMAGE_MODEL_NOT_CONFIGURED:'图片服务未配置，请在更多中的服务设置查看。',ASR_NOT_CONFIGURED:'语音识别服务未配置，请在更多中的服务设置查看。',AI_UNAVAILABLE:'服务暂不可用，请在更多中的服务设置查看。'}[error?.code]||'这次回答未能完成，请检查服务设置后重试。'),reasoning:'',sources:[],engine:cancelled?'已停止':'回答未完成',cancelled,failed:!cancelled,answerStatus:cancelled?'cancelled':'unavailable',notices:Array.isArray(ai.notices)?ai.notices:[]});
      if(!state.draft&&!forceSendNext.has(targetSessionId))state.draft=clean;
    }finally{
      stopThinkTick();
      renderHold=null;
      if(paintRafId!==null){cancelAnimationFrame(paintRafId);paintRafId=null;}
      paintDirty=false;
      if(activeChats.get(targetSessionId)?.controller===controller)activeChats.delete(targetSessionId);
      delete ai.progress;
      delete ai.draft;delete ai.organizing;
      if(thinkingDuration&&!ai.thinkingSeconds)ai.thinkingSeconds=thinkingDuration;
      syncPendingState();syncEngineStatus();persist();
      const cancelled=controller.signal.aborted||Boolean(ai.cancelled);
      settleQueuedAsk(targetSessionId,cancelled,cancelled?'cancelled':'');
      if(state.view==='ask'&&state.sessionId===targetSessionId&&!$('#spacePage').hidden){
        if(!patchCompletedAi(ai))render();
        chatScroll?.finishAnswer(ai.id);
        syncScrollButton();
      }else if(state.sessionId!==targetSessionId){
        const sidebarBtn=document.querySelector(`.session-item-btn[data-session="${CSS.escape(targetSessionId)}"]`);
        sidebarBtn?.querySelector('.animate-pulse')?.remove();
        toast(ai.cancelled?'后台对话已停止生成。':ai.failed?'后台对话回答未完成。':'后台对话回答已完成，点击左侧切换查看。');
      }else{
        chatScroll?.finishAnswer(ai.id);
        toast(ai.cancelled?'已停止生成。':ai.answerStatus==='partial'?'回答未完成，已保留已生成的部分内容。':ai.failed?'回答未完成，请在资料问答中重试。':'回答已准备好，可在资料问答中查看。');
      }
    }
  }

  function upload(files){return libraryUI&&state.view==='knowledge'&&!workspace.versionUploadPending?libraryUI.uploadFiles(files):workspace.upload(files);}
  function searchResults(query){const q=query.trim().toLowerCase();const items=Object.entries(titles).map(([view,title])=>({title,type:'页面',view}));state.documents.forEach(d=>items.push({title:d.name,type:'资料',document:d.id}));
    coursesUI?.getAllCourses?.().forEach(course=>items.push({title:course.title,type:'课程',view:'courses',query:course.title}));state.messages.forEach(m=>{if(m.role==='ai'&&m.text)items.push({title:(m.title||m.text).slice(0,40),type:'回答',view:'ask',query:m.title||''});});const found=items.filter(item=>!q||item.title.toLowerCase().includes(q)).slice(0,12);$('#searchResults').innerHTML=found.length?found.map(item=>`<button type="button" class="search-result" ${item.document?`data-search-document="${e(item.document)}"`:`data-search-view="${item.view}"`} data-query="${e(item.query||'')}">${icon(item.type==='资料'?'file':item.type==='卡片'?'spark':'arrow')} ${e(item.title)}<span>${item.type}</span></button>`).join(''):'<div class="empty-state"><p>没有找到结果。试试文件名、知识点或页面名称。</p></div>';icons();}
  function showDocument(id){const doc=state.documents.find(d=>d.id===id);if(!doc)return;const source=doc.chunks?.[0]||viewLearning.sources.find(s=>s.documentId===id);openSource(source||{id:doc.id,documentId:doc.id,title:doc.name,location:doc.status,quote:'',sample:false});}
  agentRuns=window.XingtuAgentRuns?.create({state,persist,render,toast});
  function mount(){
    window.XingtuEntering?.hide();
    agentRuns?.mount();
    workspace.mount();
    try{route();}finally{window.XingtuFeedback?.finishBoot?.();}
    // Background, non-blocking: verify document revisions using the lightweight
    // knowledge catalog; full documents are fetched only when revisions changed.
    setTimeout(()=>{try{void workspace.syncDocuments?.({background:true});}catch{}},1500);
    // Shell precaching repeats many asset downloads; defer it until the first
    // route has had an opportunity to load and paint.
    if(location.protocol!=='file:'&&navigator.serviceWorker)setTimeout(()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}),5000);
    window.addEventListener('hashchange',route);
    window.XingtuStudyCompanion?.mount({ask:askCompanion,getCourseId:()=>state.courseId,getBusy:()=>state.pending,openSource,navigate:openHash});
    window.XingtuModels?.onChange?.(()=>{if(state.view==='ask'&&!state.pending&&!document.querySelector('#chatForm [data-model-picker]'))render();});
    window.XingtuModels?.refresh?.();
    if(location.protocol==='file:'){baseEngineStatus='本地模式';baseEngineOnline=false;$('#engineStatus').textContent=baseEngineStatus;}
    else fetch('/api/health',{signal:AbortSignal.timeout(5000)}).then(r=>r.json()).then(p=>{baseEngineOnline=p.engine==='deepseek';baseEngineStatus=baseEngineOnline?'已就绪':'本地模式';$('#engineStatus').textContent=baseEngineStatus;$('#engineStatus').classList.toggle('online',baseEngineOnline);
      if(p.uiBuild&&window.XINGTU_UI_BUILD&&p.uiBuild!==window.XINGTU_UI_BUILD){try{const key='xingtu-ui-build-reload';if(sessionStorage.getItem(key)!==p.uiBuild){sessionStorage.setItem(key,p.uiBuild);location.reload();}}catch{}}}).catch(()=>{baseEngineStatus='本地模式';baseEngineOnline=false;$('#engineStatus').textContent=baseEngineStatus;});
    $('#spaceContent').addEventListener('submit',event=>{event.preventDefault();if(workspace.handleSubmit(event))return;if(event.target.id==='chatForm')ask($('#chatInput').value);});
    $('#spaceContent').addEventListener('input',event=>{if(workspace.handleInput(event))return;if(event.target.id==='chatInput')state.draft=event.target.value;if(event.target.id==='librarySearch'){state.libraryQuery=event.target.value;$('#documentList').innerHTML=documentRows(state.libraryQuery);icons();}});
    $('#spaceContent').addEventListener('keydown',event=>{
      if(event.target.matches('[data-queue-edit-input]')){
        if(event.key==='Enter'&&!event.isComposing){
          event.preventDefault();
          const itemId=event.target.dataset.queueEditInput;
          const sid=String(state.sessionId||'');
          const list=queuedAsks.get(sid)||[];
          const nextText=event.target.value.trim();
          if(!nextText){removeQueuedItem(sid,itemId);}
          else{const item=list.find(entry=>String(entry.id)===String(itemId));if(item)item.text=nextText;}
          editingQueueId='';
          syncComposerQueueDom();
          focusChatInput();
        }else if(event.key==='Escape'){
          event.preventDefault();
          editingQueueId='';
          syncComposerQueueDom();
          focusChatInput();
        }
        return;
      }
      if(event.target.id==='chatInput'&&event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();event.target.form.requestSubmit();}
    });
    $('#spaceContent').addEventListener('change',event=>{if(workspace.handleChange(event))return;if(event.target.id==='fileInput')upload([...event.target.files]);});
    $('#spaceContent').addEventListener('dragover',event=>{if(event.target.closest('#uploadZone')){event.preventDefault();$('#uploadZone').classList.add('drag-over');}});
    $('#spaceContent').addEventListener('dragleave',event=>{if(event.target.closest('#uploadZone'))$('#uploadZone').classList.remove('drag-over');});
    $('#spaceContent').addEventListener('drop',event=>{if(event.target.closest('#uploadZone')){event.preventDefault();$('#uploadZone').classList.remove('drag-over');upload([...event.dataTransfer.files]);}});
    document.addEventListener('click',event=>{const b=event.target.closest('button, summary[data-toggle-archived]');if(!b)return;if(b.matches('summary'))event.preventDefault();if(workspace.handleClick(b))return;const d=b.dataset;
      if('modelPicker'in d){
        window.XingtuModels?.openPopover(b);
        return;
      }
      if('libraryChatScope'in d){
        const session=state.sessions.find(item=>item.id===state.sessionId);
        if(session)void window.XingtuLibraryChatScope?.open({scope:session.libraryScope,strictSources:Boolean(state.strictSources),startsNewChat:Boolean(state.messages.length),escape:e,onApply(scope,options){
          if(state.sessionId!==session.id)return;
          const nextStrict=options&&typeof options.strictSources==='boolean'?options.strictSources:Boolean(state.strictSources);
          state.strictSources=nextStrict;
          if(nextStrict&&state.webSearch)state.webSearch=false;
          const changed=JSON.stringify(session.libraryScope||{mode:'auto'})!==JSON.stringify(scope);
          const target=changed&&state.messages.length?store.newSession():session;
          if(changed){
            target.libraryScope=scope;
            state.selectedDocuments=[];
            try{localStorage.removeItem((window.XingtuDataKey||((key)=>key))('xingtu-c-learning:'+state.courseId+':scope:'+target.id));}catch{}
          }
          state.mode='ask';persist();render();
          $('[data-library-chat-scope]')?.focus();
        }});
        return;
      }
      if(d.queueSendNow){
        const sid=String(state.sessionId||'');
        const removed=removeQueuedItem(sid,d.queueSendNow);
        if(removed){
          if(isSessionPending(sid)||askStartingSessions.has(sid)){
            forceSendNext.set(sid,removed.text);
            syncComposerQueueDom();
            activeChats.get(sid)?.controller?.abort();
          }else{
            syncComposerQueueDom();
            startAsk(removed.text,{fromQueue:true,sessionId:sid});
          }
        }
        return;
      }
      if(d.queueEdit){
        editingQueueId=String(d.queueEdit);
        syncComposerQueueDom(editingQueueId);
        return;
      }
      if(d.queueSave){
        const sid=String(state.sessionId||'');
        const itemId=String(d.queueSave);
        const editEl=$(`[data-queue-edit-input="${CSS.escape(itemId)}"]`);
        const nextText=(editEl?.value||'').trim();
        if(!nextText){removeQueuedItem(sid,itemId);}
        else{const item=(queuedAsks.get(sid)||[]).find(entry=>String(entry.id)===itemId);if(item)item.text=nextText;}
        editingQueueId='';
        syncComposerQueueDom();
        focusChatInput();
        return;
      }
      if('queueCancelEdit'in d){
        editingQueueId='';
        syncComposerQueueDom();
        focusChatInput();
        return;
      }
      if(d.queueDelete){
        removeQueuedItem(String(state.sessionId||''),d.queueDelete);
        syncComposerQueueDom();
        focusChatInput();
        return;
      }
      if('closeDialog'in d)b.closest('dialog').close();if(d.citation)openSource(sourceById(d.citation));if(d.document)showDocument(d.document);if('upload'in d)$('#fileInput').click();if(d.prompt)ask(d.prompt);
      if('stopChat'in d)activeChats.get(String(state.sessionId||''))?.controller?.abort();
      if(d.openHash)openHash(d.openHash);
      if(d.mode){state.mode=d.mode;render();$('#chatInput').focus();}


      if(d.searchView){state.cardQuery=d.query||'';$('#searchDialog').close();if(location.hash===`#space/${d.searchView}`)render();else location.hash=`space/${d.searchView}`;}if(d.searchDocument){$('#searchDialog').close();showDocument(d.searchDocument);}
    });
    $$('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}}));
    function openSearch(){if($('#searchDialog').open)return;searchResults('');$('#searchInput').value='';$('#searchDialog').showModal();$('#searchInput').focus();}$('#searchTrigger').addEventListener('click',openSearch);$('#searchInput').addEventListener('input',event=>searchResults(event.target.value));
    document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openSearch();}});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  } catch (bootError) {
    window.XingtuEntering?.hide();
    window.XingtuFeedback?.finishBoot?.();
    console.error('[星途启动异常]', bootError);
  }
})();
