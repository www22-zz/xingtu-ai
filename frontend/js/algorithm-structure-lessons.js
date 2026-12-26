/* 设计题在每次公开方法调用后保存结果。堆内按真实层序展示。 */
(function (lab) {
  'use strict';
  const {define, check, list, integer, seq, esc, row, label, math, pick, chips} = lab.lessonKit;
  const opsField = {ops:'操作序列 · 每项写成 ["方法名", 参数]，无参时省略参数'};
  const ranked = {nums:'数组', k:'k'};
  const buttons = (a,b) => '<div class="ls-decide">'+pick(a,a)+pick(b,b)+'</div>';
  const quiz = (prompt,a,b,first,reason) => [prompt,first?a:b,first?b:a,reason];
  function operations(ops, allowed, arg) {
    check(Array.isArray(ops) && integer(ops.length,1,20),'请输入 1 至 20 次操作。');
    ops.forEach(op => {
      check(Array.isArray(op) && allowed.includes(op[0]) && op.length===(arg.includes(op[0])?2:1),
        '请检查方法名与参数数量。可用操作有 '+allowed.join('、')+'。');
    });
  }
  const replies = out => label('查询返回 · '+(out.length?out.join(' → '):'尚无查询结果'));
  function tower(name,items) {
    return '<div class="ls-tower">'+label(name)+'<div>'+
      (items.length?items.slice().reverse().map(x=>'<b>'+esc(x)+'</b>').join(''):label('空'))+'</div></div>';
  }
  define([155], opsField, ({ops},add) => {
    operations(ops,['push','pop','getMin','top'],['push']);
    const main=[], mins=[], out=[];
    const view=()=>'<div class="ls-pair">'+tower('数据栈',main)+tower('最小值栈',mins)+'</div>'+replies(out);
    for (const [op,x] of ops) {
      check(op==='push'||main.length,'空栈不能执行 '+op+'，请先 push。');
      const title=op+'('+(x??'')+')';
      if (op==='push'||op==='pop') {
        const push=op==='push';
        if(push)check(integer(x,-999,999),'push 需要一个 −999 至 999 的整数。');
        const v=push?x:main.at(-1), m=mins.at(-1);
        const sync=push?(m===undefined||v<=m):v===m;
        const why=m===undefined?'第一个数也就是当前最小值。':v===m?
          '相同的最小值每出现一次就记录一次，弹出时也只去掉一份。':
          sync?'新值 '+v+' 小于 '+m+'，旧最小值压在它下方。':
            v+' 大于当前最小值 '+m+'，只改变数据栈。';
        const a=push?'两栈都压入':'两栈都弹出', b='只操作数据栈';
        add(title,'从上到下看两个栈，先判断这一步会影响哪一边。',view()+buttons(a,b),
          quiz('对 '+v+' 进行'+(push?'压栈':'出栈')+'，怎么操作？',a,b,sync,why));
        if (push) {main.push(v); if(sync)mins.push(v);}
        else {main.pop(); if(sync)mins.pop();}
        add(title+' · 更新后',why,view());
      } else {
        const top=op==='top';
        out.push((top?main:mins).at(-1));
        add(title+' → '+out.at(-1),'直接读取'+(top?'数据栈':'最小值栈')+'的栈顶，两个栈都保留原状。',view());
      }
    }
    return out;
  });

  // 二叉堆的比较器决定谁更靠近根。频率相同时按整数本身比较，与 Python 元组次序一致。
  function heap(before) {
    const data=[];
    const swap=(i,j)=>{[data[i],data[j]]=[data[j],data[i]];};
    function put(x) {
      let i=data.push(x)-1;
      while(i>0) {
        const p=(i-1)>>1;
        if(!before(data[i],data[p]))break;
        swap(i,p);i=p;
      }
    }
    function take() {
      const root=data[0], last=data.pop();
      if(data.length) {
        data[0]=last;
        let i=0;
        while(i*2+1<data.length) {
          let child=i*2+1;
          if(child+1<data.length && before(data[child+1],data[child]))child++;
          if(!before(data[child],data[i]))break;
          swap(child,i);i=child;
        }
      }
      return root;
    }
    return {data,put,take};
  }
  function diagram(nodes, width, height, name, radius) {
    const paths=nodes.map(n=>n.parent?'<path d="M'+n.parent.x+' '+n.parent.y+' L'+n.x+' '+n.y+'"/>':'').join('');
    const marks=nodes.map(n=>'<g class="'+n.tone+'" transform="translate('+n.x+' '+n.y+')">'+
      '<circle r="'+radius+'"/><text y="6">'+esc(n.value)+'</text>'+
      (n.end?'<text class="ls-return" x="17" y="-10">✓</text>':'')+'</g>').join('');
    return '<div class="ls-tree"><svg role="img" aria-label="'+esc(name)+'" viewBox="0 0 '+width+' '+height+
      '" width="'+width+'">'+paths+marks+'</svg></div>';
  }
  function heapView(name, data, format=String) {
    if(!data.length)return '<div>'+label(name)+math('∅')+'</div>';
    const levels=Math.floor(Math.log2(data.length))+1;
    const width=Math.max(140,2**(levels-1)*66), nodes=[];
    data.forEach((x,i)=>{
      const level=Math.floor(Math.log2(i+1)), count=2**level;
      nodes.push({x:width*(i+1.5-count)/count,y:34+level*66,value:format(x),
        parent:nodes[(i-1)>>1],tone:i===0?'now':''});
    });
    return '<div>'+label(name)+diagram(nodes,width,levels*66,name,28)+'</div>';
  }

  define([295],opsField,({ops},add)=>{
    operations(ops,['addNum','findMedian'],['addNum']);
    const left=heap((a,b)=>a>b), right=heap((a,b)=>a<b), out=[];
    const low=left.data, high=right.data;
    const view=()=>'<div class="ls-pair">'+heapView('较小组 · 大顶堆 × '+low.length,low)+
      heapView('较大组 · 小顶堆 × '+high.length,high)+'</div>'+replies(out);
    for(const [op,x] of ops) {
      if(op==='addNum') {
        check(integer(x,-99,99),'addNum 需要 −99 至 99 的整数。');
        left.put(x);
        add('先把 '+x+' 放到左堆','左堆根是较小组里最大的数。将它送到右堆，保证左边的数都不大于右边。',view());
        const cross=left.take();
        right.put(cross);
        const back=high.length>low.length, a='右堆顶移回左侧',b='保持现状';
        const why=back?'右堆多了一个数，移回最小值 '+high[0]+' 后，中间的数会在左堆顶。':
          '两堆各有 '+low.length+' 个数，中间两个值已经在两个堆顶。';
        add(cross+' 移到右堆','约定左堆与右堆一样大，或比右堆多一个。',view()+buttons(a,b),
          quiz('现在需要重新平衡吗？',a,b,back,why));
        if(back)left.put(right.take());
        add('两堆恢复平衡',why,view());
      } else {
        check(low.length,'请先 addNum 再查询中位数。');
        const odd=low.length>high.length, a='读左堆顶',b='取两堆顶平均值';
        const value=odd?low[0]:(low[0]+high[0])/2;
        const why=odd?'左边多出的 '+low[0]+' 正好居中。':'两个中间值的平均数是 ('+low[0]+' + '+high[0]+') / 2 = '+value+'。';
        add('查询中位数','观察两堆的大小和根节点。',view()+buttons(a,b),
          quiz('一共 '+(low.length+high.length)+' 个数，怎样读中位数？',a,b,odd,why));
        out.push(value);
        add('中位数为 '+value,why,view());
      }
    }
    return out;
  });

  define([347],ranked,({nums,k},add)=>{
    list(nums,1,20,-99,99);
    const counts=new Map();
    nums.forEach(v=>counts.set(v,(counts.get(v)||0)+1));
    check(integer(k,1,Math.min(7,counts.size)),'k 不能超过不同数字的个数，画板最多保留 7 个数。');
    const h=heap((a,b)=>a.f===b.f?a.v<b.v:a.f<b.f), items=h.data;
    const view=v=>chips([...counts].map(([x,f])=>x+' × '+f),[...counts.keys()].indexOf(v))+
      heapView('小顶堆 · 数值 × 次数 · 容量 '+k,items,p=>p.v+'×'+p.f);
    for(const [v,f] of counts) {
      h.put({v,f});
      const full=items.length>k, a='淘汰堆顶 '+items[0].v,b='全部保留';
      const why=full?'容量已超出，弹出频次最低的 '+items[0].v+'。同频时较小的数字先出堆。':
        '目前只有 '+items.length+' 个候选，容量为 '+k+'，还不用淘汰。';
      add(v+' 出现 '+f+' 次','先把频次和数值一起入堆。黄色节点最先被淘汰。',view(v)+buttons(a,b),
        quiz('加入 '+v+' 后如何维护容量？',a,b,full,why));
      if(full)h.take();
      add('保留 '+items.length+' 个候选',why,view());
    }
    add('按堆的层序读取结果','从根到叶逐层读取，题目允许任意顺序。',view()+math(items.map(p=>p.v).join(' → ')));
    return items.map(p=>p.v);
  });

  define([208],opsField,({ops},add)=>{
    operations(ops,['insert','search','startsWith'],['insert','search','startsWith']);
    const make=value=>({value,children:new Map(),end:false});
    const root=make('∅'), out=[];
    let count=1;
    function view(active,path) {
      const nodes=[];
      let leaves=0, depth=0;
      function place(n,d,parent) {
        const mark={value:n.value,parent,y:30+d*54,tone:n===active?'now':path.has(n)?'hit':'',end:n.end};
        nodes.push(mark);depth=Math.max(depth,d);
        const children=[...n.children.values()].map(c=>place(c,d+1,mark));
        mark.x=children.length?(children[0].x+children.at(-1).x)/2:36+leaves++*66;
        return mark;
      }
      place(root,0);
      return label('∅ 为树根 · ✓ 为单词终点 · 绿色为已走过的路径')+
        diagram(nodes,leaves*66+8,depth*54+58,'前缀树',19)+replies(out);
    }
    for(const [op,word] of ops) {
      check(typeof word==='string'&&/^[a-z]{1,10}$/.test(word),'每次操作请输入 1 至 10 个小写英文字母。');
      let node=root;
      const path=new Set([root]), title=op+'('+word+')';
      for(const [i,c] of [...word].entries()) {
        const exists=node.children.has(c);
        if(!exists && op==='insert') {
          check(++count<=24,'树上最多演示 24 个节点，请减少单词或使用更多相同前缀。');
          node.children.set(c,make(c));
        }
        if(!node.children.has(c)) {node=null;break;}
        node=node.children.get(c);path.add(node);
        add(title+' · '+word.slice(0,i+1),exists?'沿已有的 '+c+' 分支继续，多个词可共享这段前缀。':
          '当前节点还没有 '+c+' 分支，创建一个新节点。',view(node,path));
      }
      if(op==='insert') {
        const a='只标记末尾 '+word.at(-1), b='标记整条路径';
        const why='只在 '+word+' 的终点写入结束标记，并保留之前插入的其他单词的标记。';
        add(title+' · 完成插入','路径已经建好，还需要记录词在哪里结束。',view(node,path)+buttons(a,b),
          quiz('本次插入在哪些位置写入结束标记？',a,b,true,why));
        node.end=true;
        add('记录单词 '+word,why,view(node,path));
      } else {
        const prefix=op==='startsWith', found=!!node&&(prefix||node.end);
        const why=!node?'中途缺少分支，路径不完整。':prefix?'只查前缀，能走完全程就成立。':
          node.end?'路径完整且末尾有结束标记。':'路径完整，但末尾没有结束标记，不能算完整单词。';
        add(title,prefix?'这次只检查前缀。':'这次检查完整单词。',view(node,path)+buttons('true','false'),
          quiz('查询 '+word+' 的结果是什么？','true','false',found,why));
        out.push(found);
        add(title+' → '+found,why,view(node,path));
      }
    }
    return out;
  });

  define([394],{s:'编码串，例如 3[a2[c]]'},({s},add)=>{
    check(typeof s==='string' && /^[a-zA-Z0-9[\]]{1,30}$/.test(s),'请输入 1 至 30 个字母、数字或方括号。');
    const stack=[];
    let cur='', digits='';
    const view=i=>row([...s],i)+tower('暂存的外层 · 上方先弹出',stack.map(([pre,times])=>JSON.stringify(pre)+' × '+times))+
      math('当前片段 '+JSON.stringify(cur)+(digits?'　倍数 '+digits:''));
    for(const [i,c] of [...s].entries()) {
      if(/[0-9]/.test(c)) {
        digits+=c;
        check(integer(Number(digits),1,300),'重复次数应为 1 至 300，不能有前导零。');
        add('读入倍数 '+digits,'遇到连续数字时，把上一位的值乘十再加上这一位。',view(i));
      } else if(c==='[') {
        check(digits,'每个 [ 前都要写重复次数。');
        const a='保存前缀和倍数',b='只保存前缀';
        const why='等到 ] 时要用 '+digits+' 还原内部片段，再接到 '+JSON.stringify(cur)+' 后面。';
        add('进入第 '+(stack.length+1)+' 层','内层要从空片段重新开始。',view(i)+buttons(a,b),
          quiz('先把哪些信息压入栈中？',a,b,true,why));
        stack.push([cur,Number(digits)]);digits='';cur='';
        add('压入外层状态',why,view(i));
      } else {
        check(!digits,'数字后应紧接左方括号 [。');
        if(c===']') {
          check(stack.length&&cur,'请检查括号是否配对、内部是否非空。');
          const [pre,times]=stack.at(-1);
          check(pre.length+cur.length*times<=120,'展开后最多展示 120 个字符，请减小倍数。');
          const a='重复当前片段',b='连外层前缀一起重复';
          const why='倍数 '+times+' 只作用于这一对方括号内的 '+cur+'。';
          add('关闭第 '+stack.length+' 层','上方栈顶存着进入这一层之前的状态。',view(i)+buttons(a,b),
            quiz('右括号出现时，倍数作用在哪里？',a,b,true,why));
          stack.pop();cur=pre+cur.repeat(times);
          add('弹栈并拼接',why,view(i));
        } else {
          if(!stack.length && !i) {
            const a='接到当前片段',b='压入新的一层';
            add('读取普通字母 '+c,'先识别字符类型。',view(i)+buttons(a,b),
              quiz('读到 '+c+' 时怎么做？',a,b,true,'普通字母直接加入片段，只有左方括号才开启新层。'));
          }
          cur+=c;
          check(cur.length<=120,'展开后最多展示 120 个字符。');
          add('追加字母 '+c,'普通字母按原顺序追加到当前片段。',view(i));
        }
      }
    }
    check(!digits&&!stack.length,'检查末尾是否缺少括号。');
    return cur;
  });

  define([215],ranked,({nums,k},add)=>{
    list(nums,1,14);
    check(integer(k,1,nums.length),'k 应在 1 和数组长度之间。');
    const a=nums.slice(), target=a.length-k;
    const swap=(i,j)=>{[a[i],a[j]]=[a[j],a[i]];};
    let l=0,r=a.length-1;
    while(l<=r) {
      const p=(l+r)>>1;
      swap(p,r);
      const pivot=a[r];
      let store=l;
      const view=(scan=-1,placed=false)=>label('第 '+k+' 大 → 升序下标 '+target+' · 处理区间 ['+l+', '+r+']')+
        row(a,placed?store:scan,seq(store-l).map(i=>l+i),placed?{[store]:'基准'}:
          {[store]:'写入',[scan]:'扫描',[r]:'基准'})+
        math('小于 '+pivot+' 的区间长度 = '+(store-l));
      add('选取基准 '+pivot,'参考代码随机选基准。为方便重复推演，这里固定选区间中点，再把它交换到右端。',view());
      for(let i=l;i<r;i++) {
        const less=a[i]<pivot;
        const why=less?a[i]+' < '+pivot+'，将它换到下标 '+store+' 后，写入位置向右移动。':
          a[i]+' ≥ '+pivot+'，保持写入位置不变，只移动扫描位置。';
        const yes='放入左区', no='留在原位';
        const predict=i===l||i===r-1;
        add('比较 '+a[i]+' 与 '+pivot,'绿色区只收严格小于基准的值。',view(i)+(predict?buttons(yes,no):''),
          predict?quiz('下标 '+i+' 的数应该怎样处理？',yes,no,less,why):undefined);
        if(less)swap(i,store++);
      }
      swap(store,r);
      const done=store===target;
      const a1=done?'返回 '+pivot:'保留左侧', b1=done?'继续划分':'保留右侧';
      const why=done?'基准位置等于目标下标，答案已经确定。':
        '目标下标 '+target+(target<store?' 小于 ':' 大于 ')+store+'，另一侧无需排序。';
      add('基准归位到 '+store,'对比基准下标和目标下标。',view(-1,true)+buttons(a1,b1),
        quiz('下一步怎么做？',a1,b1,done||target<store,why));
      if(done){add('找到第 '+k+' 大',why,view(-1,true));return pivot;}
      if(store<target)l=store+1;else r=store-1;
    }
  });

  define([84],{heights:'柱高数组'},({heights},add)=>{
    list(heights,1,15,0,99);
    const a=[...heights,0], peak=Math.max(...a,1), stack=[];
    let best=0, winning=null;
    function view(i,rect) {
      const bars=a.map((h,j)=>'<div class="'+(i===j?'now':stack.includes(j)?'hit':'')+'">'+
        '<b style="height:'+h/peak*100+'%"><span>'+h+'</span></b><small>'+(j===heights.length?'哨':j)+'</small></div>').join('');
      const area=rect?'<i style="left:'+rect.start/a.length*100+'%;width:'+rect.width/a.length*100+
        '%;height:'+rect.h/peak*100+'%"></i>':'';
      return '<div class="ls-hist">'+bars+area+'</div>'+label('栈内下标（右端为栈顶） · '+(stack.join(' → ')||'空'))+math('最大面积 '+best);
    }
    for(const [i,h] of a.entries()) {
      const pop=stack.length>0&&a[stack.at(-1)]>h;
      const reason=pop?'栈顶高度 '+a[stack.at(-1)]+' 大于 '+h+'，不能延伸到当前列。':
        stack.length?'栈顶不高于当前柱，仍有机会向右延伸。':'空栈直接压入当前下标。';
      const q=i===0||pop||i===1;
      add(i===heights.length?'补一根零高哨兵':'扫描第 '+i+' 列','绿色柱还没确定右边界，黄色表示正在比较的位置。',
        view(i)+(q?buttons('弹出栈顶','压入当前下标'):''),
        q?quiz('当前柱高为 '+h+'，下一步如何操作？','弹出栈顶','压入当前下标',pop,reason):undefined);
      while(stack.length && a[stack.at(-1)]>h) {
        const j=stack.pop(), left=stack.at(-1)??-1;
        const rect={start:left+1,width:i-left-1,h:a[j]}, area=rect.h*rect.width;
        if(area>best){winning=rect;best=area;}
        add('弹出下标 '+j,'两端都不算进宽度。左边界用弹栈后的栈顶，空栈时取 −1。',view(i,rect)+
          math(rect.h+' × ('+i+' − ('+left+') − 1) = '+area));
      }
      stack.push(i);
    }
    add('所有正高度都已结算','描边区域标记最大矩形。相同高度的柱子中，更靠左的下标有机会覆盖更大宽度。',view(-1,winning));
    return best;
  });
})(window.XingtuAlgoLab);
