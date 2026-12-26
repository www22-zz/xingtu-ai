/* 学生驱动的状态机。提示只读取当前局面，只有合法操作才能写入历史。 */
(function(lab){
  'use strict';
  const {esc,label,math,chips,seq,range}=lab.lessonKit;
  const lessons=new Map();
  const guides=new Map();
  function guide(id,goal,explain,question,answer){
    if(guides.has(id)) throw Error('重复的练习引导 '+id);
    guides.set(id,{goal,explain,question,answer});
  }
  const define=(ids,build)=>ids.forEach(id=>{
    if(lessons.has(id)) throw Error('重复的动手题 '+id);
    lessons.set(id,build);
  });
  const btn=(text,key,tone='')=>key==null
    ?'<span class="pr-piece '+tone+'">'+esc(text)+'</span>'
    :'<button type="button" class="pr-piece '+tone+'" data-act="'+esc(key)+'">'+esc(text)+'</button>';
  const tiles=(values,keyFn=(_,i)=>String(i),toneFn=()=>'',tagFn=(_,i)=>i)=>
    '<div class="pr-tiles">'+values.map((v,i)=>'<div>'+btn(v,keyFn(v,i),toneFn(v,i))+
      '<small>'+esc(tagFn(v,i))+'</small></div>').join('')+'</div>';
  const entry=(placeholder='填写数值',buttons=false)=>'<form class="pr-entry" data-entry'+(buttons?' data-with-actions':'')+'><input name="value" maxlength="128" autocomplete="off" aria-label="'+
    esc(placeholder)+'" placeholder="'+esc(placeholder)+'" required><button type="submit">提交</button></form>';
  lab.practiceKit={define,guide,btn,tiles,entry,label,math,chips,seq,range,esc};
  lab.practiceGuide=id=>guides.get(id);
  lab.hasPractice=id=>lessons.has(id);
  lab.createPractice=(id,input,result,initial={})=>{
    const build=lessons.get(id);
    const teaching=guides.get(id);
    const history=[];
    let state=structuredClone(initial), view=build(input,state,id,result), mistakes=0, retry=null;
    function act(key,description) {
      if(view.done) return;
      // 保留动作前的完整局面，即使动作中途检查失败，也不会留下半次交换。
      const before=structuredClone(state);
      const error=view.act(String(key));
      if(error){
        state=before;
        view=build(input,state,id,result);
        mistakes++;
        retry={choice:description??String(key),error};
        return error;
      }
      const title=view.title;
      view=build(input,state,id,result);
      const why=teaching?.explain(input,before,state,String(key),result);
      history.push({before,title,description:description??String(key),why,retry});
      retry=null;
    }
    function undo(){
      if(!history.length) return;
      const previous=history.pop();
      state=previous.before;
      retry=previous.retry;
      view=build(input,state,id,result);
    }
    function preview(){
      const copy=lab.createPractice(id,input,result,state);
      if(!copy.act(view.solution))return copy.history[0]?.why;
    }
    return {get view(){return view;},get mistakes(){return mistakes;},history,act,undo,preview};
  };

  lab.mountPractice=(panel,id,model,showLesson)=>{
    const teaching=guides.get(id);
    const create=state=>lab.createPractice(id,model.input,model.result,state);
    let game=create(), checkpoint=null;
    panel.innerHTML=
      '<div class="pr-shell"><section class="ls-stage"><div class="ls-heading">'+
        '<span class="pr-step"></span><h2></h2><button data-return hidden>返回原进度</button></div>'+
        '<div class="pr-context"></div><div class="pr-instruction" tabindex="-1" aria-live="polite"></div>'+
        '<div class="pr-board"></div><div class="pr-notice" role="status"></div>'+
        '<section class="pr-transfer" hidden></section>'+
        '<div class="pr-controls"><button data-undo>↶ 撤销</button><button data-start>重新练习</button>'+
        '<button data-hint>操作提示</button><button data-locate hidden>看一步示范</button></div></section>'+
      '<aside class="pr-log"><div class="pr-help"></div>'+
        '<h2>操作记录 <small data-total></small></h2><div data-log></div>'+
        '<button data-watch>查看原理演示 →</button></aside></div>';
    const $=s=>panel.querySelector(s);
    const board=$('.pr-board'),notice=$('.pr-notice'),hint=$('[data-hint]');
    const locate=$('[data-locate]'),transfer=$('.pr-transfer');
    function feedback(text,tone=''){
      notice.textContent=text;
      notice.className='pr-notice '+tone;
      if(tone==='hint'||tone==='error'){
        locate.hidden=!canShowMove();
        if(notice.getBoundingClientRect().bottom>innerHeight)notice.scrollIntoView({block:'nearest'});
      }
    }
    const canShowMove=()=>!game.view.done&&game.view.solution!=null;
    // 第二层提示只标出一种可行走法。学生仍然要自己操作，其他合法路径继续有效。
    locate.onclick=()=>{
      const key=String(game.view.solution);
      const reason=game.preview()||game.view.hint;
      const b=[...board.querySelectorAll('[data-act]:enabled')].find(el=>el.dataset.act===key);
      if(b){
        b.classList.add('pr-cue');
        feedback('试试虚线框中的「'+(b.getAttribute('aria-label')||b.textContent)+'」。'+reason,'hint');
        b.scrollIntoView({block:'nearest',inline:'nearest'});
      } else if(board.querySelector('input:enabled')){
        feedback('这一步可以填「'+key+'」。提交后，'+reason,'hint');
        board.querySelector('input').focus({preventScroll:true});
      } else feedback(game.view.hint,'hint');
      locate.hidden=true;
    };
    function record(item,i){
      const retry=item.retry?'<p class="pr-correction">上次尝试「'+esc(item.retry.choice)+'」<br>'+esc(item.retry.error)+'</p>':'';
      return '<li><details><summary>'+esc(item.title)+'<strong>'+esc(item.description)+'</strong></summary>'+
        retry+'<p>'+esc(item.why)+'</p><button data-rehearse="'+i+'">单练第 '+(i+1)+' 步</button></details></li>';
    }
    function review(h){
      if(!teaching)return;
      const i=h.findLastIndex(item=>item.retry);
      const mistake=i<0?'':'<div class="pr-return-to"><span>第 '+(i+1)+' 步曾经卡住</span>'+
        '<button data-rehearse="'+i+'">再试这一步</button></div>';
      transfer.innerHTML=mistake+'<h3>换个条件，想一想</h3><p>'+esc(teaching.question)+'</p>'+
        '<details><summary>对照推理</summary><p>'+esc(teaching.answer)+'</p></details>';
    }
    function render(message=''){
      const {view:v,history:h}=game;
      const done=!!v.done;
      const latest=h.at(-1);
      $('.pr-step').textContent=checkpoint?'单练 '+(checkpoint.index+1):done?'已完成':'操作 '+(h.length+1);
      $('[data-return]').hidden=!checkpoint;
      $('.ls-heading h2').textContent=v.title;
      const goal=teaching?.goal||'';
      $('.pr-context').innerHTML=latest?.why?'<b>上一步</b>'+esc(latest.why):'<b>目标</b>'+esc(goal);
      $('.pr-instruction').textContent=v.task;
      board.innerHTML=v.html;
      // 填值阶段的格子是参考数据。仅指定的混合步骤支持切换目标或另起一段。
      const form=board.querySelector('[data-entry]');
      if(form&&!form.hasAttribute('data-with-actions')){
        for(const b of board.querySelectorAll('[data-act]')) b.disabled=true;
      }
      for(const tile of board.querySelectorAll('.pr-tiles button:not([aria-label])')){
        const tag=tile.nextElementSibling?.textContent;
        if(tag) tile.setAttribute('aria-label',tile.textContent+'，位置 '+tag);
      }
      if(done) {
        for(const b of board.querySelectorAll('button,input')) b.disabled=true;
        const result=JSON.stringify(model.result);
        const output=result.length>110?'<details><summary>查看完整结果'+
          (Array.isArray(model.result)?'（'+model.result.length+' 项）':'')+'</summary>'+math(result)+'</details>':
          label('本次输入的算法结果')+math(result);
        board.insertAdjacentHTML('beforeend','<div class="pr-result">'+output+'</div>');
      }
      $('[data-undo]').hidden=!!checkpoint;
      $('[data-start]').hidden=!!checkpoint;
      $('[data-undo]').disabled=!h.length;
      $('[data-start]').disabled=!h.length&&!game.mistakes&&!done;
      hint.hidden=done||!v.hint;
      locate.hidden=true;
      transfer.hidden=!done;
      transfer.replaceChildren();
      if(done)review(h);
      $('[data-total]').textContent=h.length?'共 '+h.length+' 步':'';
      $('[data-log]').innerHTML=h.length?
        '<ol reversed start="'+h.length+'">'+h.map(record).reverse().join('')+'</ol>':
        '<p>'+(checkpoint?'只练这一小步，完成后自动返回原进度。':done?'当前输入无需额外操作。':'完成一步后，展开记录可以回看理由或单独重练。')+'</p>';
      $('[data-log]').scrollTop=0;
      $('.pr-help').innerHTML=done?'<h3>本轮复盘</h3><p>'+esc(lab.concepts[id][4])+'</p><p>完成 '+h.length+' 次操作，尝试出错 '+game.mistakes+' 次。</p>':
        latest?'<h3>本题目标</h3><p>'+esc(goal)+'</p>':'<h3>卡住了怎么办？</h3><p>先看「操作提示」找思路，还不确定时，再点「看一步示范」。两次提示都不会替你操作。</p>';
      feedback(message,done?'ok':'');
    }
    function returnToProgress(message){
      game=checkpoint.saved;
      checkpoint=null;
      render(message);
    }
    function rehearse(e){
      const b=e.target.closest('[data-rehearse]');
      if(!b||checkpoint)return;
      const index=Number(b.dataset.rehearse);
      checkpoint={index,saved:game};
      game=create(game.history[index].before);
      render('这次尝试不影响原进度。');
      $('.ls-heading').scrollIntoView({block:'nearest'});
    }
    $('[data-log]').onclick=rehearse;
    // 记录区独立滚动。展开靠下的一步时，让理由和重练入口跟着出现。
    $('[data-log]').addEventListener('toggle',e=>{
      const item=e.target,log=e.currentTarget;
      if(!item.open)return;
      const box=log.getBoundingClientRect(),row=item.getBoundingClientRect();
      if(row.bottom>box.bottom)log.scrollTop+=Math.min(row.top-box.top,row.bottom-box.bottom);
    },true);
    transfer.onclick=rehearse;
    $('[data-return]').onclick=()=>returnToProgress('已返回原进度。');
    function commit(key,description,keyboard=false){
      const error=game.act(key,description);
      if(error) {
        feedback('「'+description+'」还不合适。'+error,'error');
        $('[data-start]').disabled=false;
        board.querySelector('input')?.select();
        return;
      }
      if(checkpoint){
        const step=game.history.at(-1);
        returnToProgress('第 '+(checkpoint.index+1)+' 步重练成功。'+step.why);
        return;
      }
      render();
      const input=board.querySelector('input:enabled');
      if(input)input.focus({preventScroll:true});
      else if(keyboard){
        // 焦点落在任务说明上。自动聚焦首个按钮容易让人误以为它就是答案。
        $('.pr-instruction').focus({preventScroll:true});
      }
    }
    board.onclick=e=>{
      const b=e.target.closest('[data-act]');
      if(!b||b.disabled) return;
      commit(b.dataset.act,b.getAttribute('aria-label')||b.textContent,e.detail===0);
    };
    board.onsubmit=e=>{
      e.preventDefault();
      const value=e.target.elements.namedItem('value').value.trim();
      if(!value) return feedback('请先填写内容。','error');
      if(e.target.hasAttribute('data-with-actions')&&!/^-?\d+$/.test(value))return feedback('请填写整数，或直接在画板上操作。','error');
      const current=board.querySelector('.pg-grid .now,.pg-pascal .now');
      const coord=current?.getAttribute('aria-label')?.split('，')[0];
      const field=e.target.elements.namedItem('value');
      commit(value,coord?coord+' · '+value:value,document.activeElement===field);
    };
    $('[data-undo]').onclick=()=>{game.undo();render('已回到上一个局面。');};
    $('[data-start]').onclick=()=>{game=create();render();};
    hint.onclick=()=>feedback(game.view.hint,'hint');
    $('[data-watch]').onclick=showLesson;
    render();
  };
})(window.XingtuAlgoLab);
