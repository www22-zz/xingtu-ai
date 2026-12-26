/* Session-local selector for the personal-library RAG scope. */
(function(root){
'use strict';

async function read(path,query,signal){
  const response=await fetch('/api/platform/knowledge/'+path+'?'+query,{
    signal,headers:{'X-Xueya-Token':root.XueyaPlatform.token}
  });
  const result=await response.json();
  if(!response.ok||!result.ok)throw new Error('无法读取资料，请刷新后重试。');
  return result;
}

async function open({scope,strictSources=false,onApply,startsNewChat=false,escape:e}){
  if(document.querySelector('#libraryChatScope'))return;
  const opener=document.activeElement;
  const controller=new AbortController();
  const hasRemoteScope=Boolean(root.XueyaPlatform?.personalLibraryScope&&root.XueyaPlatform?.token);
  const initialMode=hasRemoteScope&&(scope?.mode==='libraries'||scope?.mode==='files')?scope.mode:'auto';
  const dialog=document.createElement('dialog');
  dialog.id='libraryChatScope';
  dialog.className='editor-dialog library-chat-scope';
  dialog.setAttribute('aria-labelledby','libraryChatScopeTitle');
  dialog.innerHTML=`<form class="library-chat-scope-form">
    <header class="lcs-header">
      <div>
        <h2 id="libraryChatScopeTitle">资料范围</h2>
        <p class="lcs-subtitle">不限定时默认自动检索，也可指定资料库或文件范围</p>
      </div>
      <button type="button" class="lcs-close" data-close-scope aria-label="关闭">×</button>
    </header>
    ${hasRemoteScope?`<div class="lcs-segment" role="radiogroup" aria-label="检索范围">
      <label class="lcs-seg-item"><input type="radio" name="mode" value="auto" ${initialMode==='auto'?'checked':''}><span>自动</span></label>
      <label class="lcs-seg-item"><input type="radio" name="mode" value="libraries" ${initialMode==='libraries'?'checked':''}><span>指定资料库</span></label>
      <label class="lcs-seg-item"><input type="radio" name="mode" value="files" ${initialMode==='files'?'checked':''}><span>指定文件</span></label>
    </div>`:`<input type="hidden" name="mode" value="auto">`}
    <div class="library-chat-scope-choices" aria-label="可选资料">${hasRemoteScope?'':'<p class="lcs-hint-box">本地模式下自动使用当前课程已选资料范围。</p>'}</div>
    <label class="lcs-strict-row">
      <input type="checkbox" class="lcs-strict-input" name="strictSources" data-scope-strict ${strictSources?'checked':''}>
      <span class="lcs-strict-switch" aria-hidden="true"></span>
      <span class="lcs-strict-copy">
        <strong>仅在资料内提问 <em class="lcs-opt-tag">可选</em></strong>
        <small>不选为自动模式；勾选后仅依据所选资料与系统指南作答，不补充外部知识</small>
      </span>
    </label>
    <p class="library-chat-scope-status" role="status"></p>
    <footer class="lcs-footer">
      <small class="lcs-footer-note">${startsNewChat&&hasRemoteScope?'变更资料库或文件范围将开启新对话':''}</small>
      <div class="lcs-footer-actions">
        <button type="button" class="lcs-btn-cancel" data-close-scope>取消</button>
        <button type="submit" class="lcs-btn-confirm">确定</button>
      </div>
    </footer>
  </form>`;
  document.body.append(dialog);
  const form=dialog.querySelector('form'),strictBox=form.elements.strictSources;
  const getMode=()=>{
    if(!hasRemoteScope)return 'auto';
    const checked=form.querySelector('input[name="mode"]:checked');
    return checked?checked.value:'auto';
  };
  const choices=dialog.querySelector('.library-chat-scope-choices');
  const status=dialog.querySelector('.library-chat-scope-status');
  const selectedLibraries=new Set(scope?.libraryIds||[]);
  const selectedFiles=new Map((scope?.files||[]).map(file=>[JSON.stringify([file.libraryId,file.documentId]),file]));
  let bases=[];
  let loadFailed=false;
  let renderId=0;
  const fileCache=new Map();

  async function filesInto(detail,base,revision){
    const list=detail.querySelector('.library-chat-scope-files');
    list.innerHTML='<p class="lcs-loading">正在读取文件…</p>';
    try{
      if(!fileCache.has(base.id))fileCache.set(base.id,read('catalog',new URLSearchParams({courseId:base.courseId||base.id}),controller.signal));
      const result=await fileCache.get(base.id);
      if(revision!==renderId||!list.isConnected)return;
      const documents=(result.documents||[]).filter(doc=>!doc.archived&&doc.sourceCount>0&&doc.reviewReady!==false&&!doc.review?.pendingPages?.length&&doc.originalAvailable!==false);
      list.innerHTML=documents.length?documents.map(doc=>{
        const key=JSON.stringify([base.id,doc.id]);
        return `<label class="lcs-check-row"><input type="checkbox" data-file="${e(key)}" ${selectedFiles.has(key)?'checked':''}><span class="lcs-row-name">${e(doc.name)}</span></label>`;
      }).join(''):'<p class="lcs-empty">暂无可问答文件</p>';
    }catch{
      fileCache.delete(base.id);
      if(list.isConnected)list.innerHTML='<p class="lcs-empty">无法读取文件，收起后可重试</p>';
      delete detail.dataset.loaded;
    }
  }

  function draw(){
    const revision=++renderId;
    status.textContent='';
    const currentMode=getMode();
    if(currentMode==='auto'){
      choices.innerHTML='<p class="lcs-hint-box">自动模式：AI 会按问题自动决定是否检索课程资料，并正常结合通用知识解答。</p>';
      return;
    }
    if(!bases.length){
      choices.innerHTML=`<p class="lcs-hint-box">${loadFailed?'无法加载资料库，请稍后重试。':'还没有可选的个人资料库。'}</p>`;
      return;
    }
    if(currentMode==='libraries'){
      choices.innerHTML=`<div class="lcs-list">${bases.map(base=>`<label class="lcs-check-row"><input type="checkbox" data-library="${e(base.id)}" ${selectedLibraries.has(base.id)?'checked':''}><span class="lcs-row-name">${e(base.name)}</span><span class="lcs-count-badge">${Number(base.documentCount)||0} 份</span></label>`).join('')}</div>`;
      return;
    }
    choices.innerHTML=`<div class="lcs-list">${bases.map(base=>`<details class="lcs-group" data-base="${e(base.id)}"><summary class="lcs-group-summary"><span class="lcs-row-name">${e(base.name)}</span><span class="lcs-count-badge">${Number(base.documentCount)||0} 份</span></summary><div class="library-chat-scope-files"></div></details>`).join('')}</div>`;
    for(const detail of choices.querySelectorAll('details')){
      const base=bases.find(item=>item.id===detail.dataset.base);
      detail.addEventListener('toggle',()=>{
        if(!detail.open||detail.dataset.loaded)return;
        detail.dataset.loaded='true';
        void filesInto(detail,base,revision);
      });
      if([...selectedFiles.values()].some(file=>file.libraryId===base.id))detail.open=true;
    }
  }

  form.addEventListener('change',event=>{
    const input=event.target;
    if(input.name==='mode'){draw();return;}
    if(input.dataset.library){
      if(input.checked)selectedLibraries.add(input.dataset.library);
      else selectedLibraries.delete(input.dataset.library);
    }
    if(input.dataset.file){
      if(input.checked){
        const [libraryId,documentId]=JSON.parse(input.dataset.file);
        selectedFiles.set(input.dataset.file,{libraryId,documentId});
      }else selectedFiles.delete(input.dataset.file);
    }
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const nextStrict=Boolean(strictBox?.checked);
    if(!hasRemoteScope){
      dialog.close();
      onApply(scope||{mode:'auto'},{strictSources:nextStrict});
      return;
    }
    const currentMode=getMode();
    const allowed=new Set(bases.map(base=>base.id));
    const libraryIds=[...selectedLibraries].filter(id=>allowed.has(id));
    const files=[...selectedFiles.values()].filter(file=>allowed.has(file.libraryId));
    if(currentMode==='libraries'&&(!libraryIds.length||libraryIds.length>12)){
      status.textContent='请至少选择 1 个资料库（最多 12 个）。';return;
    }
    if(currentMode==='files'&&(!files.length||files.length>100||new Set(files.map(file=>file.libraryId)).size>12)){
      status.textContent='请至少选择 1 份文件（最多 100 份，来自 12 个以内资料库）。';return;
    }
    const next=currentMode==='libraries'?{mode:'libraries',libraryIds}:currentMode==='files'?{mode:'files',files}:{mode:'auto'};
    dialog.close();
    onApply(next,{strictSources:nextStrict});
  });
  for(const btn of dialog.querySelectorAll('[data-close-scope]'))btn.onclick=()=>dialog.close();
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{controller.abort();dialog.remove();opener?.focus({preventScroll:true});},{once:true});
  dialog.showModal();
  if(!hasRemoteScope)return;
  status.textContent='正在读取资料库…';
  try{
    const result=await read('bases','independent=1',controller.signal);
    bases=result.bases||[];
  }catch{loadFailed=true;}
  if(!controller.signal.aborted)draw();
}

root.XueyaLibraryChatScope={open};
})(window);
