/* 原理模式按算法动作和关键状态推进，调试模式保留原始行号和所有快照。 */
(function (lab) {
  'use strict';
  const {esc, fmt, stateOf, simulations, simulate, simulationInput, concepts} = lab;
  const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
  const short = x => x===null?'空':x===''?'空字符串':fmt(x,38);
  const show = x => JSON.stringify(x,null,0);
  const names = {
    best:'最优值', ans:'当前答案', result:'结果集', path:'选择路径', left:'左边界', right:'右边界',
    stack:'栈', queue:'队列', heap:'堆', dp:'子问题的解', root:'当前子树', node:'当前节点',
    slow:'慢指针', fast:'快指针', curr:'当前节点', seen:'已见记录', indegree:'剩余入度',
    merged:'已合并区间', groups:'分组', tails:'各长度最小结尾', res:'结果集', count:'计数',
    carry:'进位', min_price:'历史最低价', farthest:'最远可达位置', missing:'仍缺的字符数',
    cur_end:'本轮边界', min_len:'最短长度', cur_max:'最大乘积',cur_min:'最小乘积',
    store:'下一次交换位置',pivot:'随机基准下标',candidate:'候选数',min_stack:'最小值栈',
    jumps:'跳跃次数',pal:'回文区间',first_row_zero:'首行含零', first_col_zero:'首列含零',
    mid:'中点',total:'当前和',low:'较小的一半（取负）',high:'较大的一半',
    remaining:'剩余目标', level:'当前层', operation:'当前操作'
  };
  const describe = (key,demo) => {
    if (['tree','linked-list','backtracking'].includes(demo.viz)&&['left','right'].includes(key)) return key;
    return names[key] ? names[key]+' · '+key : key;
  };

  // 相邻快照只在本题的观察量改变时产生教学帧。保持原始索引，支持跳到准确的代码行。
  function traceFrames(demo,concept) {
    const keys=concept[0].split(' ');
    const frames=[];
    const actions = {
      tree:'沿树追踪', 'linked-list':'跟踪指针', matrix:'检查矩阵', array:'扫描数组',
      dp:'递推状态', graph:'处理依赖', design:'执行操作', backtracking:'探索分支',
      string:'检查字符', 'stack-queue':'更新结构', grid:'访问网格'
    };
    let previous={};
    demo.steps.forEach((step,raw)=>{
      const state=step.state;
      const changed=keys.filter(k=>Object.hasOwn(state,k)&&!same(previous[k],state[k]));
      if(raw && !changed.length && raw!==demo.steps.length-1) return;
      const focus=changed[0]||keys.find(k=>Object.hasOwn(state,k));
      const before=previous[focus], after=state[focus];
      const active=keys.filter(k=>Object.hasOwn(state,k));
      const last=raw===demo.steps.length-1;
      let why=demo.meta.coreIdea;
      let title=raw?(actions[demo.viz]||'观察变化'):'读入示例';
      if(focus&&changed.length) {
        const name=describe(focus,demo);
        title=(before===undefined?'记录':'更新')+' '+name;
        why=name+(before===undefined?' 的初始值为 '+short(after):' 从 '+short(before)+' 变为 '+short(after))+'。';
        if(Array.isArray(before)&&Array.isArray(after)){
          const i=after.findIndex((v,k)=>!same(v,before[k]));
          if(after.length!==before.length) {
            const grew=after.length>before.length;
            why=name+(grew?' 新增 ':' 减少 ')+Math.abs(after.length-before.length)+' 项，当前共 '+after.length+' 项。';
            if (focus==='path') {
              title=grew?'沿新分支深入':'撤销选择';
              why=grew?'把 '+short(after.at(-1))+' 加入路径，继续检查这一分支。':'移除 '+short(before.at(-1))+'，回到上一个选择点。';
            }
          } else if(i>=0) why=name+' 的下标 '+i+' 从 '+short(before[i])+' 变为 '+short(after[i])+'。';
        }
        if(demo.viz==='design') {title=state.operation;why='这次操作的返回值为 '+short(state.returned)+'。';}
        if(frames.length && !last && demo.number!==215 && demo.viz!=='design' && before!==undefined && short(before)!==short(after)
          && short(before).length<=20 && short(after).length<=20 && !frames.at(-1).quiz && (frames.length<=3||frames.length%5===0)) {
          const prev=frames.at(-1);
          prev.predict=demo.code[step.line-1].trim();
          prev.quiz=['执行到第 '+step.line+' 行，'+name+' 的值是多少？',short(after),short(before),why+' '+concept[4]];
        }
      }
      if(last) {title='完成计算';why=concept[4];}
      frames.push({raw,title,why,active});
      previous=state;
    });
    return frames;
  }

  function traceView(container,demo,frame) {
    const step=demo.steps[frame.raw];
    const state=stateOf(demo,step);
    const renderer=lab.renderers[demo.viz];
    const canvas=container.querySelector('.ls-canvas');
    const vars=container.querySelector('.ls-vars');
    const keys=frame.active.length?frame.active:Object.keys(step.state).slice(0,3);
    for (const key of keys) {
      const el=lab.make('div','ls-watch');
      el.append(lab.make('small','',describe(key,demo)),lab.valueView(state[key]));
      vars.append(el);
    }
    if(!renderer) {canvas.hidden=true;return;}
    const inst=renderer.build(demo,state);
    const displayDemo=demo.viz==='design'&&!frame.end?{...demo,result:undefined}:demo;
    const info=renderer.render(inst,displayDemo,step,state,frame.raw)||{};
    if(info.unavailable||info.fallback) {
      canvas.hidden=true;
      if(!vars.children.length) vars.append(lab.make('p','',demo.sample.input));
      return;
    }
    const scene=lab.make('div','stage-scene');
    scene.style.cssText='--tilt:0deg;--spin:0deg;width:'+inst.width+'px;height:'+inst.height+'px';
    scene.append(inst.root);
    canvas.append(scene);
    const fit=()=>scene.style.setProperty('--zoom',Math.min(1.1,(canvas.clientWidth-18)/inst.width,(canvas.clientHeight-14)/inst.height));
    fit();
    return fit;
  }

  function build(demo,custom) {
    const id=demo.number, concept=concepts[id];
    let frames, result=demo.result, input, dedicated=false;
    if(simulations[id]) {
      input=custom||simulationInput(demo);
      // 新的官方样例可能超过教学画板的输入上限，仍可使用真实轨迹。
      try {
        const plan=simulate(id,input);
        if(custom||same(plan.result,result)) {
          frames=plan.frames;result=plan.result;dedicated=true;
        }
      } catch(error) {
        if(custom) throw error;
      }
    }
    if(!dedicated) frames=traceFrames(demo,concept);
    const intro={...frames[0],title:'先想一步',why:'',quiz:concept.slice(1),predict:null};
    // 首屏保留输入图，但不提前显示一次操作的结果或答案。
    if(!dedicated || (demo.viz!=='tree' && ![1,11,42,206,35,200,994,279,51,207,79,17,22,39,131].includes(id))) {
      delete intro.raw;
      intro.html=initialView(demo,input);
    }
    const end={...frames.at(-1),title:'复盘思路',why:concept[4],quiz:null,end:true};
    return {frames:[intro,...frames,end],result,dedicated,input};
  }

  function initialView(demo,input) {
    const values=input||demo.inputs;
    if(demo.viz==='matrix' && values.matrix?.[0]?.length) {
      const table=values.matrix;
      return '<div class="ls-grid" style="--cols:'+table[0].length+'">'+
        table.flat().map(v=>'<span>'+esc(v)+'</span>').join('')+'</div>';
    }
    const entries=Object.entries(values).filter(([k])=>k!=='documentedOutput');
    if(demo.viz==='design') return '<div class="ls-math">'+esc(demo.title)+'</div><div class="ls-label">'+(values.ops||values.operations).length+' 次操作</div>';
    return entries.map(([name,v])=>{
      const a=typeof v==='string'?[...v]:v;
      const simple=Array.isArray(a)&&a.length>0&&a.length<=26&&a.every(x=>typeof x==='number'||typeof x==='string'||x===null);
      return '<div class="ls-label">'+esc(name)+'</div>'+(simple?'<div class="ls-row">'+a.map((x,i)=>'<div class="ls-slot"><b>'+esc(x??'∅')+'</b><span>'+i+'</span></div>').join('')+'</div>':'<div class="ls-math">'+esc(short(v))+'</div>');
    }).join('');
  }

  lab.buildLesson=build;
  lab.mountLesson=function(root,demo,api) {
    const $=s=>root.querySelector(s);
    const panel=$('[data-lesson]');
    const practice=$('[data-practice]'), hands=$('[data-mode="practice"]');
    const instructions=$('.ls-layout');
    const toggle=$('[data-mode="learn"]'), debug=$('[data-mode="debug"]');
    const sample=$('[data-sample]'), board=$('[data-board]'), coach=$('[data-coach]');
    const slider=$('[data-seek]'), play=$('[data-run]'), editor=$('[data-edit]');
    const spec=simulations[demo.number];
    const answers=new Map();
    let model, index=0, fit, timer=null;
    let mode=api.mode||'practice';
    const frame=()=>model.frames[index];
    const last=()=>model.frames.length-1;
    const pending=()=>$('[data-pause]').checked&&!!frame()?.quiz&&!answers.get(index)?.solved;
    const stop=()=>{
      clearInterval(timer);timer=null;
      play.textContent=model&&pending()?'去作答':model&&index===last()?'重练':'播放';
      play.setAttribute('aria-pressed','false');
    };
    const observer=new ResizeObserver(()=>fit?.());
    observer.observe(board);
    const dispose=()=>{stop();observer.disconnect();};
    const offsets=()=>model.frames.flatMap((f,i)=>f.quiz?[i]:[]);
    function review() {
      const steps=offsets();
      const missed=steps.filter(i=>!answers.get(i)?.firstTry);
      const retry=missed.map(i=>'<button data-revisit="'+i+'">第 '+(i+1)+' 步 · '+
        (answers.get(i)?.revealed?'看过解析':answers.has(i)?'再练一次':'未作答')+'</button>').join('');
      const cost=demo.meta.complexity;
      const complexity=cost?.space&&cost?.time?'<p>参考解时间 '+esc(cost.time)+'，空间 '+esc(cost.space)+'</p>':'';
      return complexity+'<p class="ls-review">首次答对 '+(steps.length-missed.length)+' / '+steps.length+' 道</p>'+
        (retry?'<div class="ls-redo">'+retry+'</div>':'')+'<button data-again>重新练习</button>';
    }
    function feedback(f,onBoard) {
      const answer=answers.get(index);
      const pos=f.correctIndex;
      const body='<p class="ls-kicker">预测与验证</p><h2>'+esc(f.quiz[0])+'</h2>'+
        (f.predict?'<code class="ls-predict">'+esc(f.predict)+'</code>':'');
      const options=[0,1].map(n=>{
        const chosen=answer?.choice===n;
        const status=answer?.solved&&n===pos?'correct':chosen?'wrong':'';
        return '<button type="button" data-choice="'+n+'" class="'+status+'" '+(answer?.solved?'disabled':'')+'><b>'+('AB'[n])+'</b>'+esc(f.quiz[n===pos?1:2])+'</button>';
      }).join('');
      const controls=onBoard?(answer?.solved?'':'<p class="ls-direction">点击画板上带金色边框的选项作答。</p>'):
        '<div class="ls-options">'+options+'</div>';
      return body+controls+
        (answer?.solved?'<p class="ls-feedback"><strong>'+(answer.choice===pos?'判断正确':'参考思路')+'</strong>'+esc(f.quiz[3])+'</p>':
          (answer&&!answer.review?'<p class="ls-feedback retry">再想想。'+esc(f.quiz[3])+'</p>':'')+
          '<button type="button" class="ls-link" data-reveal>查看解析</button>');
    }
    function drawCoach() {
      const f=frame();
      const solved=answers.get(index)?.solved;
      const picks=board.querySelectorAll('[data-pick]');
      for(const b of picks) {
        if(index===0||!f.quiz) {
          b.replaceWith(lab.make('span','ls-static',b.textContent));
          continue;
        }
        const right=b.dataset.pick===f.quiz[1];
        if(b.textContent!==b.dataset.pick) b.setAttribute('aria-label',b.textContent+' · '+b.dataset.pick);
        b.disabled=!!solved;
        b.classList.toggle('ls-right',!!solved&&right);
        b.classList.toggle('ls-wrong',!solved&&answers.get(index)?.picked===b.dataset.pick);
      }
      if(picks.length&&index&&f.quiz) {
        let tip=board.querySelector('.ls-pick-tip');
        if(!tip) {
          tip=lab.make('div','ls-pick-tip');
          tip.setAttribute('role','status');
          board.prepend(tip);
        }
        tip.textContent=solved?f.quiz[3]:answers.get(index)?.choice!==undefined?'再想想。'+f.quiz[3]:f.quiz[0];
      }
      const summary=f.end?'<p class="ls-kicker">推演结果</p><div class="ls-output">'+esc(show(model.result))+'</div>':'';
      const quiz=f.quiz?feedback(f,index>0&&picks.length>0):'';
      coach.innerHTML=summary+(f.why?'<div class="ls-explain"><h2>'+esc(f.title)+'</h2><p>'+esc(f.why)+'</p></div>':'')+quiz+
        (f.end?review():
        solved?'<button class="ls-continue" data-continue>继续推演 →</button>':'')+
        (!f.quiz&&!f.end?'<div class="ls-principle"><small>解题依据</small><p>'+esc(concepts[demo.number][4])+'</p></div>':'');
    }
    function draw() {
      const f=frame();
      fit=null;
      board.innerHTML=f.html??'<div class="ls-canvas"></div><div class="ls-vars"></div>';
      if(f.raw!==undefined) fit=traceView(board,demo,f);
      $('[data-step-title]').textContent=f.title;
      $('[data-step-count]').textContent=(index+1)+' / '+model.frames.length;
      $('[data-prev-key]').disabled=index===0;
      $('[data-next-key]').disabled=index===last();
      $('[data-key]').textContent=f.raw!==undefined?'对应代码第 '+demo.steps[f.raw].line+' 行':'';
      slider.max=last();slider.value=index;
      slider.style.setProperty('--progress',100*index/last()+'%');
      slider.setAttribute('aria-valuetext','第 '+(index+1)+' 步，'+f.title);
      const jump=$('[data-jump]');
      jump.value=index;
      drawCoach();
      $('[data-run-hint]').textContent=pending()?'作答后继续，或点下一步跳过':'← → 切换步骤';
      if(!timer||index===last()||pending()) stop();
    }
    function go(i,manual=true) {
      if(manual) stop();
      index=lab.clampNum(Number(i),0,last());draw();
    }
    function reset() {answers.clear();go(0);}
    function run() {
      if(timer) {stop();return;}
      if(index===last()){reset();return;}
      if(pending()) {
        $('[data-pick], [data-choice]')?.focus();
        $('[data-run-hint]').textContent='请先作答，或关闭判断题暂停';
        return;
      }
      play.textContent='暂停';play.setAttribute('aria-pressed','true');
      timer=setInterval(()=>go(index+1,false),Number($('[data-tempo]').value));
    }
    function switchMode(next) {
      stop();api.stop();
      mode=next==='practice'&&hands.hidden?'learn':next;
      root.classList.toggle('is-learning',mode!=='debug');
      panel.hidden=mode==='debug';
      practice.hidden=mode!=='practice';
      instructions.hidden=mode!=='learn';
      for(const b of [hands,toggle,debug]) b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
      editor.querySelector('[type=submit]').textContent=mode==='practice'?'开始练习':'开始推演';
      if(mode==='learn') draw();
      if(mode==='debug') api.debug(frame().raw);
    }

    function configure(next) {
      const nextModel=build(demo,next);
      const custom=next;
      model=nextModel;
      // 每个问题的选项顺序在本次推演中固定，回退和重试不会改变位置。
      for(const f of model.frames) if(f.quiz) f.correctIndex=Math.random()<.5?0:1;
      $('[data-jump]').innerHTML=model.frames.map((v,i)=>'<option value="'+i+'">'+(i+1)+' · '+esc(v.title)+(v.quiz?' ？':'')+'</option>').join('');
      editor.hidden=true;
      debug.disabled=!!custom;
      debug.title=custom?'恢复原题示例后可以查看参考代码轨迹':'';
      $('[data-restore]').hidden=!custom;
      $('[data-custom]').hidden=!spec;
      $('[data-source]').textContent=custom?'自定义推演 · 恢复原题可逐行调试':model.dedicated?'原题示例 · 推演结果已核对':'原题示例 · 取自执行轨迹';
      $('[data-example-input]').textContent=custom?show(custom):demo.sample.input;
      sample.hidden=!!custom;
      reset();
      hands.hidden=!model.dedicated||!lab.hasPractice(demo.number);
      if(!hands.hidden) lab.mountPractice(practice,demo.number,model,()=>switchMode('learn'));
      switchMode(mode);
    }
    // 编辑区操作的是草稿，提交前保留原进度和答题记录。
    function preview() {
      const area=editor.querySelector('[data-preview]');
      area.replaceChildren();
      const id=demo.number;
      if(![11,42,84,200,994].includes(id)) return lab.draftControls(id,editor,area);
      const field=editor.querySelector('input');
      let value;
      try {
        value=JSON.parse(field.value);
        if(!Array.isArray(value)) return;
      } catch {return;}
      if(id===11||id===42||id===84) {
        if(!value.length||value.length>16||!value.every(v=>Number.isInteger(v)&&v>=0&&v<=20)) return;
        area.append(lab.make('small','','拖动柱顶调整高度，也可用方向键微调。'));
        const bars=lab.make('div','ls-sliders');
        value.forEach((h,i)=>{
          const wrap=lab.make('label'),out=lab.make('span','',h);
          const control=document.createElement('input');
          control.type='range';control.min=0;control.max=20;control.value=h;
          control.setAttribute('aria-label','柱子 '+(i+1)+' 的高度');
          control.oninput=()=>{
            value[i]=Number(control.value);out.textContent=control.value;
            field.value=show(value);
          };
          wrap.append(control,out);bars.append(wrap);
        });
        area.append(bars);
        return;
      }
      const labels=id===200?['水','陆']:['空','鲜','腐'];
      if(!value.length||value.length>8||!value.every(r=>Array.isArray(r)&&r.length===value[0].length&&r.length>0&&r.length<=10&&r.every(v=>Number.isInteger(v)&&labels[v]))) return;
      area.append(lab.make('small','','点击格子切换 '+labels.join(' → ')+'，然后开始推演。'));
      const grid=lab.make('div','ls-grid ls-input-grid');
      grid.style.setProperty('--cols',value[0].length);
      value.forEach((r,i)=>r.forEach((v,j)=>{
        const b=lab.make('button');
        b.type='button';
        const update=()=>{
          b.dataset.value=r[j];b.textContent=labels[r[j]];
          b.setAttribute('aria-label','第 '+(i+1)+' 行第 '+(j+1)+' 列，'+b.textContent);
        };
        b.onclick=()=>{r[j]=(r[j]+1)%labels.length;update();field.value=show(value);};
        update();grid.append(b);
      }));
      area.append(grid);
    }
    editor.querySelector('fieldset').oninput=preview;
    function edit() {
      stop();
      editor.hidden=!editor.hidden;
      if(editor.hidden) return;
      editor.querySelector('fieldset').innerHTML=Object.entries(spec.fields).map(([key,name])=>{
        const v=model.input[key];
        return '<label>'+esc(name)+'<input autocomplete="off" maxlength="800" name="'+key+'" value="'+esc(typeof v==='string'?v:show(v))+'"></label>';
      }).join('');
      editor.querySelector('p').textContent='';
      preview();
      editor.querySelector('input').focus();
    }
    editor.onsubmit=e=>{
      e.preventDefault();
      try {
        const input={};
        for(const [k,v] of new FormData(editor)) input[k]=typeof model.input[k]==='string'?v:JSON.parse(v);
        configure(input);
        $('[data-custom]').focus();
      } catch(err) {editor.querySelector('p').textContent=err instanceof SyntaxError?'请按示例格式填写，数组用英文逗号和方括号。':err.message;}
    };
    $('[data-cancel]').onclick=()=>{editor.hidden=true;};
    $('[data-custom]').onclick=edit;
    $('[data-restore]').onclick=()=>configure(null);
    board.onclick=e=>{
      const b=e.target.closest('[data-pick]');
      const f=frame();
      if(!b||!f.quiz||answers.get(index)?.solved) return;
      const choice=b.dataset.pick===f.quiz[1]?f.correctIndex:1-f.correctIndex;
      answerCurrent(choice,false,b.dataset.pick);
    };
    coach.onclick=e=>{
      const b=e.target.closest('button');
      if(!b) return;
      if(b.hasAttribute('data-again')) return reset();
      if(b.hasAttribute('data-revisit')) {
        const i=Number(b.dataset.revisit);
        answers.set(i,{solved:false,firstTry:false,review:true});
        go(i);
        $('[data-pick], [data-choice]')?.focus();
        return;
      }
      if(b.hasAttribute('data-continue')) return go(index+1);
      answerCurrent(Number(b.dataset.choice),b.hasAttribute('data-reveal'));
    };
    function answerCurrent(choice,revealed,picked) {
      const solved=revealed||choice===frame().correctIndex;
      const firstTry=solved&&!revealed&&!answers.has(index);
      answers.set(index,{choice,solved,revealed,firstTry,picked});
      stop();
      $('[data-run-hint]').textContent=solved?'← → 切换步骤':'可重试或查看解析';
      drawCoach();
      coach.querySelector(solved?'[data-continue]':'[data-choice="'+choice+'"]')?.focus({preventScroll:true});
    }
    $('[data-next-key]').onclick=()=>go(index+1);
    $('[data-prev-key]').onclick=()=>go(index-1);
    $('[data-restart]').onclick=reset;
    $('[data-jump]').onchange=e=>go(e.target.value);
    $('[data-pause]').onchange=()=>{stop();draw();};
    $('[data-tempo]').onchange=()=>{if(timer){stop();run();}};
    slider.oninput=()=>go(slider.value);
    play.onclick=run;
    hands.onclick=()=>switchMode('practice');
    toggle.onclick=()=>switchMode('learn');
    debug.onclick=()=>switchMode('debug');
    const keys={ArrowRight:()=>go(index+1),ArrowLeft:()=>go(index-1),' ':run,Home:reset,End:()=>go(last())};
    root.classList.add('is-learning');
    toggle.setAttribute('aria-pressed','true');
    debug.setAttribute('aria-pressed','false');
    configure(null);
    return {stop,dispose,active:()=>mode!=='debug',key:k=>{if(mode==='learn')keys[k]?.();},currentMode:()=>mode};
  };
})(window.XingtuAlgoLab);
