/* 用图形控件改草稿，仍由表单统一校验、生成快照和重置进度。 */
(function(lab){
  'use strict';
  const {integer}=lab.lessonKit;
  const tools={
    155:{push:1,pop:0,getMin:0,top:0},
    295:{addNum:1,findMedian:0},
    208:{insert:1,search:1,startsWith:1},
    146:{put:2,get:1}
  };
  function button(parent,title,action) {
    const b=lab.make('button','',title);
    b.type='button';
    b.onclick=action;
    parent.append(b);
    return b;
  }
  function operations(id,area,field,ops) {
    const methods=tools[id],word=id===208;
    const bar=lab.make('div','ls-draft'),queue=lab.make('div','ls-draft ls-queue');
    area.append(lab.make('small','','选择方法添加操作，点已添加的操作可以删除。最多 20 步。'),bar,queue);
    const values=(id===146?['键','值']:[word?'小写单词':'整数']).map(placeholder=>{
      const el=lab.make('input');
      el.type=word?'text':'number';
      el.placeholder=placeholder;
      el.setAttribute('aria-label',placeholder);
      el.autocomplete='off';
      bar.append(el);
      return el;
    });
    const error=lab.make('small','ls-draft-error');
    error.setAttribute('role','status');
    function paint(changed=true){
      if(changed) field.value=JSON.stringify(ops);
      error.textContent='';
      queue.replaceChildren();
      ops.forEach(([name,...args],i)=>{
        const call=name+'('+args.join(', ')+')';
        const item=button(queue,call+' ×',()=>{ops.splice(i,1);paint();});
        item.setAttribute('aria-label','删除第 '+(i+1)+' 步 '+call);
      });
    }
    for(const [method,n] of Object.entries(methods)) {
      const control=button(bar,'＋ '+method,()=>{
        if(ops.length>=20) {error.textContent='已达 20 步，请先删除一项。';return;}
        const args=values.slice(0,n).map(el=>el.value.trim());
        const lo=id===146?0:id===295?-99:-999, hi=id===295?99:999;
        if(args.some(x=>word?!/^[a-z]{1,10}$/.test(x):!x||!integer(Number(x),lo,hi))) {
          error.textContent=word?'请输入 1 至 10 个小写英文字母。':'请填写 '+n+' 个 '+lo+' 到 '+hi+' 的整数。';
          return;
        }
        ops.push([method,...(word?args:args.map(Number))]);
        paint();
      });
      control.dataset.method=method;
    }
    button(bar,'清空操作',()=>{ops.length=0;paint();});
    bar.append(error);
    paint(false);
  }
  function letters(area,field,grid) {
    if(!integer(grid.length,1,6)||!grid.every(r=>Array.isArray(r)&&r.length===grid[0].length&&
      integer(r.length,1,6)&&r.every(c=>typeof c==='string'&&/^[A-Za-z]$/.test(c))))return;
    const board=lab.make('div','ls-grid ls-letter-edit');
    board.style.setProperty('--cols',grid[0].length);
    grid.forEach((r,i)=>r.forEach((c,j)=>{
      const input=lab.make('input');
      input.maxLength=1;input.value=c;
      input.setAttribute('aria-label','第 '+(i+1)+' 行第 '+(j+1)+' 列');
      input.onfocus=()=>input.select();
      input.oninput=()=>{r[j]=input.value;field.value=JSON.stringify(grid);};
      board.append(input);
    }));
    area.append(lab.make('small','','点击单元格修改字母。调整行列数可直接编辑上方矩阵。'),board);
  }
  function slots(id,area,field,items,editor) {
    if(!integer(items.length,1,id===75?18:12)||!items.every(v=>id===75?integer(v,0,2):integer(v,-99,99)))return;
    const bar=lab.make('div','ls-draft ls-tiles');
    area.append(lab.make('small','',id===75?'点击色块轮换红、白、蓝。':'选择尾指针要连的节点。# 表示下标。'),bar);
    if(id===75) {
      items.forEach((v,i)=>{
        const update=()=>{
          tile.textContent=items[i];
          tile.dataset.color=items[i];
          tile.setAttribute('aria-label','下标 '+i+'，'+['红','白','蓝'][items[i]]+'色');
        };
        const tile=button(bar,'',()=>{
          items[i]=(items[i]+1)%3;
          field.value=JSON.stringify(items);update();
        });
        update();
      });
    } else {
      const pos=editor.elements.namedItem('pos');
      [...items,null].forEach((x,i)=>{
        const target=x===null?-1:i;
        const tile=button(bar,x===null?'无环':'#'+i+' · '+x,()=>{
          pos.value=String(target);
          for(const b of bar.children) b.setAttribute('aria-pressed',String(b===tile));
        });
        tile.setAttribute('aria-pressed',String(String(target)===pos.value));
      });
    }
  }
  lab.draftControls=function(id,editor,area){
    const field=editor.elements.namedItem(tools[id]?'ops':id===79?'board':id===75?'nums':'head');
    if(!field) return;
    let a;
    try {a=JSON.parse(field.value);} catch {return;}
    if(!Array.isArray(a))return;
    if(tools[id]&&a.every(op=>Array.isArray(op)&&op.every(v=>typeof v==='string'||typeof v==='number')))
      operations(id,area,field,a);
    if(id===79) letters(area,field,a);
    if([75,141,142].includes(id)) slots(id,area,field,a,editor);
  };
})(window.XingtuAlgoLab);
