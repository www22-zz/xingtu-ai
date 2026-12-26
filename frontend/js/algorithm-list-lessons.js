/* 链表画板。节点对象代表身份，重排时只移动引用，重复的值仍可逐个追踪。 */
(function (lab) {
  'use strict';
  const {define,check,list,integer,esc,label,math,pick,decide:ask} = lab.lessonKit;
  const nodes = (a,prefix='#') => a.map((val,i) => ({id:prefix+i,val}));
  const values = a => a.map(n => n.val);
  const ref = n => n?.id ?? '∅';
  const headField = {head:'链表（按 next 顺序填入节点值）'};
  const dummy = {id:'哨兵',val:'D'};

  // 在节点上直接作答时，使用稳定的节点编号区分相同的值。
  function chain(name,a,{tags=[],hit=[],choices=[],end='∅'}={}) {
    let html = '<div class="ll-lane"><span>'+esc(name)+'</span>';
    for (const n of a) {
      const tag = tags.filter(([node]) => n===node).map(([,title]) => title).join('·');
      const content = choices.includes(n) ? pick(String(n.val),n.id) : '<b>'+esc(n.val)+'</b>';
      html += '<div class="ll-unit"><div class="ll-node '+(tag?'now':hit.includes(n)?'hit':'')+'">'+
        '<small>'+esc(tag)+'</small>'+content+'<span>'+esc(n.id)+'</span></div><i>→</i></div>';
    }
    return html+'<span>'+esc(end)+'</span></div>';
  }
  function stop(add,title,why,html) {
    ask(add,title,why,html,'还有节点需要处理吗？','继续处理','直接返回',false,why);
  }

  define([160],{headA:'链 A',headB:'链 B',skipA:'A 的独有节点数（不相交填 A 长度）',skipB:'B 的独有节点数（不相交填 B 长度）'},
    ({headA:a,headB:b,skipA:i=a.length,skipB:j=b.length},add) => {
      list(a,0); list(b,0);
      check(integer(i,0,a.length) && integer(j,0,b.length) && a.length-i===b.length-j &&
        a.slice(i).every((v,k) => v===b[j+k]),'去掉各自独有的前缀后，公共部分的长度和节点值必须完全相同。');
      const x=nodes(a.slice(0,i),'A'), y=nodes(b.slice(0,j),'B'), shared=nodes(a.slice(i),'C');
      const A=x.concat(shared), B=y.concat(shared);
      let p=A[0], q=B[0];
      function view() {
        const tags=[[p,'p'],[q,'q']], end=ref(shared[0]);
        return chain('A 起点',x,{tags,end})+chain('B 起点',y,{tags,end})+
          (shared.length?chain('共用后缀',shared,{tags,hit:shared}):label('两条链各自结束，没有共用节点'))+
          math('p 在 '+ref(p)+'   ·   q 在 '+ref(q));
      }
      if (!A.length || !B.length) {
        stop(add,'一条链为空','没有可共享的节点。',view());
        return null;
      }
      // 先走完本链，再跨过一次空指针，换到对方的头节点。
      const pathP=[...A,undefined,...B], pathQ=[...B,undefined,...A];
      let step=0, compared=false;
      while (p!==q) {
        const switching=!p||!q, equalValues=p && q && p.val===q.val;
        if (switching) {
          ask(add,'到达链尾','∅ 也占一步。让两个指针都走过两段独有的前缀。',view(),
            (!p?'p':'q')+' 下一步换到哪里？','A 起点','B 起点',!q,
            'p 走完 A 再走 B，q 走完 B 再走 A。这样就抵消了长度差。');
        } else if (!compared && (equalValues || step===0)) {
          ask(add,'比较节点身份','编号相同才表示同一个对象。观察 p 和 q 下方的编号。',view(),
            '这两个节点已经相交了吗？','是同一节点','继续走',false,
            ref(p)+' 与 '+ref(q)+' 是两个对象，即使值相等也不能返回。');
          compared=!!equalValues;
        } else add('两指针各走一步','比较地址，避免把相同的值误认成相交。',view());
        ++step; p=pathP[step]; q=pathQ[step];
      }
      if (!step) ask(add,'检查两个头节点','从编号判断是否为同一对象。',view(),
        '已经相交了吗？','是同一节点','继续走',true,'两个头指针现在都指向 '+p.id+'。');
      add(p?'进入公共后缀':'同时到达空指针',p?'两条路径首次指向 '+p.id+'，返回该节点。':'换链后仍未相交，返回 null。',view());
      return p?.val ?? null;
    });

  define([234],headField,({head},add) => {
    list(head,0);
    const a=nodes(head);
    if (a.length<2) {
      stop(add,'无需两两比较','空链或单节点链本身就是回文。',chain('原链',a));
      return true;
    }
    let s=0, f=0;
    const pointers=()=>chain('找中点',a,{tags:[[a[s],'慢'],[a[f],'快']]});
    while (f+2<a.length) {
      add('慢走一步，快走两步','只在快指针还能走两步时移动，确保慢指针停在前半段末尾。',pointers());
      ++s; f+=2;
    }
    ask(add,'确定反转起点','奇数长度时，中间的节点可以跳过。',pointers(),
      '后半段应该从哪里开始反转？',a[s].id,a[s+1].id,false,'慢指针是前半段的尾节点，后半段从它的 next 开始。');
    const left=a.slice(0,s+1), right=a.slice(s+1), reversed=[];
    while (right.length) {
      const n=right.shift();
      reversed.unshift(n);
      add('逐个翻转后半段','保存后继，把 '+n.id+' 接到已反转部分的最前面。',
        chain('未处理',right)+chain('反转后',reversed,{tags:[[n,'新头']]}));
    }
    let ok=true;
    for (const [i,n] of reversed.entries()) {
      ok=left[i].val===n.val;
      ask(add,'从两端向中间比较','只比较值，两个节点的编号可以不同。',
        chain('前半段',left,{tags:[[left[i],'左']],hit:left.slice(0,i)})+
        chain('反转后',reversed,{tags:[[n,'右']],hit:reversed.slice(0,i)}),
        '这对节点能通过检查吗？','相等，继续','不等，停止',ok,
        left[i].val+(ok?' = ':' ≠ ')+n.val+(ok?'，这一对满足回文条件。':'，已找到反例。'));
      if (!ok) break;
    }
    const restored=left.concat(reversed.reverse());
    add('恢复后半段并接回','无论比较结果如何，再反转一次后半段，让输入链表保持原状。',chain('已恢复',restored,{hit:reversed})+math(ok?'是回文':'不是回文'));
    return ok;
  });

  // 尾节点的弧线与入口在同一坐标系内，支持单节点自环。
  function orbit(head,pos,tags) {
    const x=i=>35+i*70, last=x(head.length-1);
    const axis=head.map((v,i)=>{
      const tag=tags.filter(([k])=>k===i).map(([,title])=>title).join('·');
      return '<g transform="translate('+x(i)+',55)" class="'+(tag?'now':'')+'">'+
        '<circle r="21"/><text y="6">'+v+'</text><text y="-32">'+esc(tag)+'</text><text y="39">#'+i+'</text>'+
        (i+1<head.length?'<path d="M22 0 H46"/>':'')+'</g>';
    }).join('');
    const arc=pos<0?'':'<path class="ll-return" d="M'+(last+18)+' 69 q26 0 26 22 V112 Q'+(last+44)+' 128 '+(last+28)+' 128 H'+x(pos)+' V101"/>';
    return '<div class="ll-orbit"><svg role="img" aria-label="链尾'+(pos<0?'为空':'回到节点 '+pos)+'" viewBox="0 0 '+(last+60)+' 146" width="'+(last+60)+'">'+
      '<defs><marker id="ll-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><polygon points="0,0 5,2.5 0,5" fill="#9ac8ff"/></marker></defs>'+
      axis+arc+'</svg></div>'+math(tags.map(([i,t])=>t+' = '+(i<0?'∅':'#'+i)).join('    '));
  }
  define([141,142],{head:'链表',pos:'尾部连接的下标（无环填 -1）'},({head,pos},add,id) => {
    list(head,0); check(integer(pos,-1,head.length-1),'连接下标须在链表内，无环请填 -1。');
    let slow=head.length?0:-1, fast=slow;
    const next=i=>i<0?-1:i+1<head.length?i+1:pos;
    const view=()=>head.length?orbit(head,pos,[[slow,'慢'],[fast,'快']]):chain('空链',[]);
    for (let round=1;next(fast)>=0;round++) {
      const s=next(slow), f=next(next(fast));
      if (round===1 || s===f || f<0) {
        ask(add,'预测第 '+round+' 轮','按箭头移动。起步时同在头节点，还不能据此判断有环。',view(),
          '慢走一步、快走两步后会相遇吗？','会相遇','不会',s===f,
          '慢指针到 #'+s+'，快指针到 '+(f<0?'∅':'#'+f)+'。只有同时落在同一节点才相遇。');
      } else add('继续追赶','每一轮快指针比慢指针多走一个节点。',view());
      slow=s; fast=f;
      if (slow!==fast) continue;
      if (id===141) {
        add('追上了','快慢指针移动后重合，证实链表存在环。',view());
        return true;
      }
      ask(add,'相遇点不一定是入口','设入口前有 a 步、环长为 L。第一次相遇时，慢指针累计走过的步数是 L 的倍数。',view(),
        '如何消去多走的整圈？','头部与相遇点同速前进','保持一快一慢',true,'从相遇点再走 a 步就到入口；从头走 a 步也恰好到达这里。');
      let p=0;
      const second=()=>orbit(head,pos,[[p,'p'],[slow,'慢']]);
      while (p!==slow) {
        add('两边各走一步','p 从头出发，慢指针从相遇点出发。沿着箭头同步向前。',second());
        p=next(p); slow=next(slow);
      }
      add('锁定入口 #'+p,'两个等速指针第一次重合的位置就是入口。返回下标，节点值可以重复。',second());
      return p;
    }
    ask(add,'快指针无法再走两步','检查快指针本身和它的后继是否为空。',view(),
      '能否排除环的存在？','能，返回无环','不能，重置指针',true,
      '快指针或它的后继为空，说明沿 next 可以走到尽头。');
    return id===141?false:null;
  });

  define([2],{l1:'加数 A（低位在前）',l2:'加数 B（低位在前）'},({l1,l2},add)=>{
    list(l1,1,12,0,9); list(l2,1,12,0,9);
    const a=nodes(l1,'A'), b=nodes(l2,'B'), out=[];
    let carry=0;
    for (let i=0;i<a.length || i<b.length || carry;i++) {
      const u=l1[i]??0, v=l2[i]??0, sum=u+v+carry, digit=sum%10;
      const board=chain('加数 A',a,{tags:[[a[i],'当前']],hit:a.slice(0,i)})+
        chain('加数 B',b,{tags:[[b[i],'当前']],hit:b.slice(0,i)})+
        math(u+' + '+v+' + 进位 '+carry+' = '+sum)+chain('结果',out);
      const output=x=>'写 '+x%10+'，进 '+Math.floor(x/10);
      const write=output(sum);
      const wrong=carry?output(sum-1):output(sum<10?sum+10:sum-10);
      ask(add,'计算第 '+(i+1)+' 位','缺少的位按 0 计算。结果也从低位开始连接。',board,
        '新节点的值和下一位的进位分别是多少？',sum<10?write:wrong,sum<10?wrong:write,sum<10,
        (carry?'上一位送来的 1 也要参与本次相加。':'')+'总和 '+sum+' 除以 10，余数是节点值，商是进位。');
      carry=Math.floor(sum/10); out.push({id:'#'+i,val:digit});
    }
    add('进位已用完','两条链都已读完，最后的进位也已写入。',chain('低位在前',out,{hit:out})+math('十进制和 = '+values(out).reverse().join('')));
    return values(out);
  });

  define([19],{head:'链表',n:'要删除倒数第几个节点'},({head,n},add)=>{
    list(head); check(integer(n,1,head.length),'n 必须在 1 到链表长度之间。');
    const a=[dummy,...nodes(head)];
    let s=0,f=0;
    const view=(choices=[])=>chain('从哨兵开始',a,{tags:[[a[s],'慢'],[a[f],'快']],choices});
    while (f<n) {
      add('快指针先走 '+n+' 步','已走 '+f+' 步。哨兵 D 保证即使要删除头节点，也能拿到它的前驱。',view());
      ++f;
    }
    while (f<a.length-1) {
      add('保持间距 '+n,'同步右移，直到快指针到达最后一个节点。',view());
      ++s; ++f;
    }
    const prev=a[s], remove=a[s+1], after=a[s+2];
    add('点选要绕过的节点','快指针停在链尾，与慢指针之间相隔 '+n+' 条边。',view([prev,remove]),
      ['现在应删除哪个节点？',remove.id,prev.id,'慢指针落在目标的前驱。要改写它的 next，绕过其后那个节点。']);
    a.splice(s+1,1);
    add('将前驱直接连到后继','从哨兵的 next 读出新链表。',math(prev.id+'.next → '+ref(after))+chain('重连',a,{hit:[prev,after]}));
    return values(a.slice(1));
  });

  // 21、148 和 23 在不同分解策略下共用同一个稳定的二路归并。
  function ordered(a,source) {
    list(a,0);
    check(a.every((x,i) => !i || a[i-1]<=x),'每一条输入链都应从小到大排列。');
    return nodes(a,source);
  }
  function merge(left,right,add,scope,practiceAll=false) {
    const out=[];
    let i=0, j=0;
    while (i<left.length && j<right.length) {
      const a=left[i], b=right[j], first=a.val<=b.val;
      const quiz=practiceAll || !out.length, choices=quiz?[a,b]:[];
      const view=label(scope)+chain('左链',left.slice(i),{choices,tags:[[a,'左头']]})+
        chain('右链',right.slice(j),{choices,tags:[[b,'右头']]})+chain('已接入',out,{hit:out});
      const why=a.val===b.val?'两边都是 '+a.val+'，按 ≤ 的规则先取左边，保持相同值的原顺序。':
        a.val+(first?' < ':' > ')+b.val+'，较小者可以安全接到尾部。';
      add(quiz?'点选下一个接入的节点':'继续归并',quiz?'只比较两条链的头节点。相等时沿用代码里的 ≤ 规则。':why,view,
        quiz?['尾指针接到哪个节点？',first?a.id:b.id,first?b.id:a.id,why]:undefined);
      out.push(first?left[i++]:right[j++]);
    }
    const rest=left.slice(i).concat(right.slice(j));
    if (!out.length) {
      const reason=rest.length?'只有一条非空链，它本身已经有序。':'两个头指针都为空。';
      ask(add,'检查归并边界',scope,label(scope)+chain('左链',left)+chain('右链',right),
        '此时还需要逐个比较吗？','比较两个头节点','直接接上剩余部分',false,reason);
    }
    const joined=out.concat(rest);
    add('得到有序链','一侧为空时，另一侧的余段保持有序，整段接上即可。',label(scope)+chain('合并',joined,{hit:rest}));
    return joined;
  }
  define([21],{list1:'左链（非递减）',list2:'右链（非递减）'},({list1,list2},add) =>
    values(merge(ordered(list1,'A'),ordered(list2,'B'),add,'两条有序链 · 字母表示来源',true)));

  define([148],headField,({head},add)=>{
    list(head,0);
    function sort(a,depth) {
      if (a.length<2) {
        const show=chain('子链',a);
        if (!depth) stop(add,'无需继续拆分','少于两个节点，已经有序。',show);
        else add('递归到底','单节点天然有序，返回上一层参与归并。',show);
        return a;
      }
      let s=0,f=1;
      const scope='第 '+(depth+1)+' 层 · '+a[0].id+' 至 '+a.at(-1).id;
      const split=choices=>label(scope)+chain('待拆分',a,{tags:[[a[s],'慢'],[a[f],'快']],choices});
      while (f+1<a.length) {
        add('找接近中点的切口','快指针从第二个节点出发。快走两步，慢走一步。',split());
        ++s; f+=2;
      }
      add('点选左半段最后一个节点','快指针已经走完或只剩一步。应让左右两段都比原链短。',split([a[s],a[s+1]]),
        ['在哪个节点后断开？',a[s].id,a[s+1].id,'切断慢指针的 next，后继作为右链的开头，奇数长度时左侧多一个。']);
      const left=sort(a.slice(0,s+1),depth+1), right=sort(a.slice(s+1),depth+1);
      return merge(left,right,add,scope+' · 回到这一层');
    }
    return values(sort(nodes(head),0));
  });
  define([23],{lists:'多条有序链（二维数组）'},({lists},add)=>{
    check(Array.isArray(lists) && lists.length<=8,'请填入最多 8 条链组成的二维数组。');
    const inputs=lists.map((a,i)=>ordered(a,String.fromCharCode(65+i)));
    check(inputs.flat().length<=24,'用于演示的节点总数不能超过 24。');
    if (inputs.length<2) {
      stop(add,'无需归并','零条或一条链无需做两两合并。',chain('结果',inputs[0]||[]));
      return values(inputs[0]||[]);
    }
    function divide(lo,hi) {
      if (lo===hi) return inputs[lo];
      const m=Math.floor((lo+hi)/2);
      const scope='合并第 '+(lo+1)+' 到 '+(hi+1)+' 条链';
      const view=inputs.slice(lo,hi+1).map((a,k)=>chain('第 '+(lo+k+1)+' 条',a)).join('');
      if (hi-lo>=2) {
        const leftSize=m-lo+1;
        ask(add,'分治 · '+scope,'按链表条数拆分，左右两组各自递归。中点向下取整，归左组。',view,
          '左组分到多少条链？',String(leftSize-1),String(leftSize),false,
          '共 '+(hi-lo+1)+' 条，左组取前 '+leftSize+' 条。拆分依据是链的条数，与各链长度无关。');
      } else add('只剩两条链','两个子问题都只含一条有序链，可以直接归并。',view);
      return merge(divide(lo,m),divide(m+1,hi),add,scope);
    }
    return values(divide(0,inputs.length-1));
  });

  define([25],{head:'链表',k:'每组节点数 k'},({head,k},add)=>{
    list(head);
    check(integer(k,1,head.length),'k 必须在 1 到链表长度之间。');
    const a=nodes(head), done=[];
    for (let i=0;i<a.length;i+=k) {
      const group=a.slice(i,i+k), after=a[i+k], before=done.at(-1)||dummy;
      const beforeView=choices=>chain('完整链',[dummy,...done,...a.slice(i)],
        {hit:group,tags:[[before,'前驱'],[group.at(-1),'探针']],choices});
      if (group.length<k || k===1) {
        ask(add,'检查这一组够不够长','从 '+before.id+' 向后最多走 '+k+' 步，保留上一个分组的尾指针。',
          beforeView(),'能凑齐 '+k+' 个节点吗？','够','不够',group.length===k,
          '这一组有 '+group.length+' 个节点，'+(group.length===k?'翻转单节点方向不变。':'不足 k 个，不能翻转。'));
      } else {
        const first=group[0], last=group.at(-1);
        add('点选翻转后的组尾','已找到完整的 '+k+' 个节点。考虑谁会直接指向组后的 '+ref(after)+'。',
          beforeView([first,last]),['哪一个节点将成为新的组尾？',first.id,last.id,
            '从组头开始翻转，第一条改写的边就是 '+first.id+'.next → '+ref(after)+'。']);
      }
      if (group.length<k) {
        done.push(...group);
        break;
      }
      const reversed=[];
      for (const [j,n] of group.entries()) {
        const prev=reversed[0]||after;
        reversed.unshift(n);
        add('翻转第 '+(j+1)+' 条边','先保存 '+n.id+' 的原后继。首个节点直接接向组后，后续节点接向刚翻转的部分。',
          chain('本组余下',group.slice(j+1),{end:ref(after)})+chain('已翻转',reversed,{tags:[[n,'新头']],end:ref(after)})+
          math(n.id+'.next → '+ref(prev)));
      }
      done.push(...reversed);
      add('把新组头接回前驱','原来的组头成为组尾，从那里开始检查下一组。',
        chain('重连',[dummy,...done,...a.slice(i+k)],{tags:[[before,'前驱'],[group[0],'组尾']],hit:group})+
        math(before.id+'.next → '+reversed[0].id));
    }
    add('各组连接完成','每个完整分组独立翻转，节点的值没有改写。',chain('结果',done));
    return values(done);
  });
  define([24],headField,({head},add)=>{
    list(head,0);
    const a=[dummy,...nodes(head)];
    if (head.length<2) stop(add,'凑不成一对','没有第二个节点可交换，返回原链。',chain('原链',a));
    for (let i=1;i+1<a.length;i+=2) {
      const prev=a[i-1], first=a[i], second=a[i+1], rest=a[i+2];
      const view=chain('交换前',a,{tags:[[prev,'前驱'],[first,'a'],[second,'b']]});
      ask(add,'先让 a 接住后半段','要把 a → b 改成 b → a，同时保住这对节点后面的链。',view,
        'a.next 应先指向哪里？',second.id,ref(rest),false,
        '接到 b 原来的后继 '+ref(rest)+'，再让 b 指回 a，就不会产生二元环。');
      add('让 b 指回 a','此时前驱仍指向 a，接下来只要把前驱指向 b。',math('a.next → '+ref(rest)+'    b.next → '+first.id)+
        chain('从前驱看',a.slice(0,i+1).concat(a.slice(i+2)),{tags:[[prev,'前驱'],[first,'a']]})+
        chain('从 b 看',[second],{tags:[[second,'b']],end:first.id}));
      [a[i],a[i+1]]=[second,first];
      add('接好新头并移动前驱','此时 a 是这对节点的尾部。下一轮以它作为前驱。',
        chain('交换后',a,{tags:[[first,'前驱']],hit:[second]})+math(prev.id+'.next → '+second.id));
    }
    add('停止交换',head.length%2?'最后只剩一个节点，保留在原处。':'已没有完整的节点对。',chain('结果',a.slice(1)));
    return values(a.slice(1));
  });

  define([138],{head:'节点数组 [[值, random 下标或 null], …]'},({head},add)=>{
    check(Array.isArray(head) && head.length<=10 && head.every(pair=>
      Array.isArray(pair) && pair.length===2 && integer(pair[0],-999,999) &&
      (pair[1]===null || integer(pair[1],0,head.length-1))),
      '请输入最多 10 个 [整数值, random 下标或 null]，值在 -999 到 999 之间，下标从 0 开始。');
    const original=nodes(head.map(([v])=>v),'A'), copies=nodes(values(original),'B');
    if (!head.length) {
      stop(add,'链表为空','没有需要复制的节点。',chain('原链',[]));
      return [];
    }
    const weave=count=>original.flatMap((a,i)=>i<count?[a,copies[i]]:[a]);
    for (const [i,n] of original.entries()) {
      const copy=copies[i];
      add('第一遍 · 在原节点后插入副本','A 表示原节点，B 表示全新对象。让原节点的 next 暂时充当查找副本的索引。',
        chain('交织链',weave(i+1),{tags:[[n,'原'],[copy,'副']],hit:copies})+
        math(n.id+'.next → '+copy.id+' → '+ref(original[i+1])));
    }
    const mixed=weave(head.length);
    for (const [i,[,j]] of head.entries()) {
      const copy=copies[i], from=original[i], target=original[j], other=copies[j];
      const view=chain('交织链',mixed,{tags:[[copy,'待连']],hit:copies,choices:target?[target,other]:[]})+
        math(from.id+'.random → '+ref(target)+'    '+copy.id+'.random → ?');
      const title='第二遍 · 连接随机指针', why='沿原节点的 random 查找目标，再沿目标的 next 找到对应的副本。';
      const prompt=copy.id+'.random 应该指向哪里？';
      if (target) add(title,why,view,[prompt,other.id,target.id,
        target.id+' 的后继是 '+other.id+'。指向原对象会导致两条链共享节点。']);
      else ask(add,title,why,view,prompt,'∅',copy.id,true,'原指针为空时，副本也必须保留这个空指针。');
      copy.random=other;
    }
    for (let i=0;i<head.length;i++) {
      add('第三遍 · 拆出 '+copies[i].id,'恢复原节点的 next，同时把副本指向下一个副本。random 保持不变。',
        chain('已还原',original.slice(0,i+1),{end:ref(original[i+1])})+
        chain('已分离',copies.slice(0,i+1),{end:ref(copies[i+1]),hit:copies})+
        (i+1<head.length?chain('待分离',mixed.slice(2*i+2)):'')+
        math(copies[i].id+'.random → '+ref(copies[i].random)));
    }
    add('检查深拷贝','两条链的节点值与随机指针关系相同，副本中的每个非空指针都留在 B 链内。',
      chain('原链',original)+chain('副本',copies,{hit:copies})+label('副本的 random 指向')+
      math(copies.map(n=>n.id+' ↝ '+ref(n.random)).join('   ')));
    return copies.map(n=>[n.val,n.random?copies.indexOf(n.random):null]);
  });
})(window.XingtuAlgoLab);
