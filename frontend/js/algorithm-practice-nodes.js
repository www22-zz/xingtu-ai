/* 所有节点都按身份操作。状态中只保存下标、边与工作区，回退不依赖 DOM。 */
(function(lab){
  'use strict';
  const {define,tiles,entry,label,math,chips,seq,esc}=lab.practiceKit;
  const end='∅';
  const ref=i=>i<0?end:'#'+i;
  const line=items=>'<div class="pn-line">'+items.join('')+'</div>';
  function node(v,key,tag='',note='',tone='',style=''){
    const name=[tag,v,note].filter(x=>x!=='').join(' · ');
    const tile=key===null?'<b>'+esc(v)+'</b>':
      '<button type="button" data-act="'+esc(key)+'" aria-label="'+esc(name)+'">'+esc(v)+'</button>';
    return '<div class="pn-node '+tone+'" style="'+style+'"><small>'+esc(tag)+'</small>'+
      tile+'<small>'+esc(note)+'</small></div>';
  }
  // 连接符随前一个节点换行，避免箭头单独悬在一行。
  const chain=(ids,card)=>ids.length?'<div class="pn-line pn-chain">'+ids.map(card).join('')+'</div>':math(end);
  const lane=(name,a,ids)=>label(name)+(ids.length?chain(ids,i=>node(a[i],null,ref(i))):math(end));
  const finished=(task,html)=>({title:'操作完成',task,html,done:true});
  function move(title,task,html,hint,answer,apply,why){
    const solution=String(answer);
    return {title,task,html,hint,solution,act:key=>{
      if(key!==solution) return typeof why==='function'?why(key):why||hint;
      apply(key);
    }};
  }
  const count=(title,task,html,hint,answer,apply)=>move(title,task,html+entry('输入整数'),hint,
    answer,k=>apply(Number(k)),k=>/^-?\d+$/.test(k)?'填入的 '+k+(Number(k)>answer?' 偏大。':Number(k)<answer?' 偏小。':' 请用标准整数写法。')+hint:'请输入一个整数。'+hint);
  function tags(i,marks){
    return marks.filter(([j])=>i===j).map(([,t])=>t).join('·');
  }
  function track(a,marks,tail=-1){
    const point=i=>{
      const note=tags(i,marks);
      return node(i===-1?end:a[i],i,i===-1?'空':ref(i),note,note?'now':'');
    };
    return chain([...seq(a.length),-1],i=>i===-1&&tail>=0?node('↩',null,'回到',ref(tail),'hit'):point(i));
  }

  // 同一物理位置只画一次；p、q 分开操作，一轮结束才读取交点。
  define([160],({headA:a,headB:b,skipA:i,skipB:j},s)=>{
    const A=seq(i).map(x=>'A'+x),B=seq(j).map(x=>'B'+x),C=seq(a.length-i).map(x=>'C'+x);
    const left=[...A,...C],right=[...B,...C];
    const paths=[[...left,end,...right,end],[...right,end,...left,end]];
    s.step??=0;
    const k=s.step%2,p=paths[0][Math.ceil(s.step/2)],q=paths[1][Math.floor(s.step/2)];
    const card=id=>{
      const v=id===end?end:id[0]==='A'?a[id.slice(1)]:id[0]==='B'?b[id.slice(1)]:a[i+Number(id.slice(1))];
      const tag=tags(id,[[p,'p'],[q,'q']]);
      return node(v,id,id,tag,tag?'now':'');
    };
    const board=label('A 独有段 → '+(C[0]||end))+chain(A,card)+label('B 独有段 → '+(C[0]||end))+chain(B,card)+
      (C.length?label('共用后缀')+chain(C,card):'')+line([card(end)])+math('p = '+p+'   q = '+q);
    if(!a.length||!b.length||(!k&&p===q)) return finished(p===q&&p!==end?'两个指针落在同一个对象 '+p+'。':'没有共用节点。',board);
    const who=k?'q':'p',current=k?q:p;
    return move('换链对齐长度','点圆圈移动 '+who+'，从 '+current+' 走一步。两指针各走一次再比较编号。',board,
      current===end?'从空指针换到另一条链的头部。':'沿当前链前进一步，末尾指向 ∅。编号相同才是同一个对象。',
      paths[k][Math.floor(s.step/2)+1],()=>s.step++);
  });

  define([141,142],({head:a,pos},s,id)=>{
    s.slow??=a.length?0:-1;s.fast??=s.slow;
    const next=i=>i<0?-1:i+1<a.length?i+1:pos;
    const marks=[[s.slow,'慢'],[s.fast,s.seek?'p':'快']];
    const board=track(a,marks,pos)+label('尾指针指向 '+ref(pos));
    if(s.met&&id===141) return finished('两指针在 '+ref(s.slow)+' 相遇，存在环。',board);
    if(s.seek&&s.slow===s.fast&&!s.second) return finished('等速相遇处 '+ref(s.slow)+' 是环入口。',board);
    if(s.met&&!s.seek) return move('重置查找指针','将 p 放回起点，慢指针留在相遇点。点选 p 的起点。',board,
      '从头部与相遇点同时出发，等速移动。',0,()=>{s.fast=0;s.seek=true;});
    if(!s.seek&&!s.second&&next(s.fast)<0) return finished('快指针到达链尾，链表无环。',board);
    const jumps=s.second&&!s.seek?2:1,from=s.second?s.fast:s.slow;
    const where=jumps===2?next(next(from)):next(from);
    return move(s.seek?'追踪入口':'执行快慢指针',
      '将'+(s.second?s.seek?' p ':'快指针':'慢指针')+'从 '+ref(from)+' 沿 next 移动 '+jumps+' 步，点选落点。',
      board,'沿箭头数步数，起点不算一步。'+(pos<0?'走出尾节点会到 ∅。':'↩ 表示回到 '+ref(pos)+'，请直接点落点所在的圆圈。'),
      where,key=>{
        if(s.second){s.fast=Number(key);s.met=s.fast===s.slow;}
        else s.slow=Number(key);
        s.second=!s.second;
      });
  });

  // next 表包含哨兵 D。改一条边后立即从 D 重新走链，断开的节点仍可通过地址操作。
  define([206,24,25,19],({head:a,n,k},s,id)=>{
    const len=a.length,D=len,ids=seq(len);
    const name=i=>i===D?'D':ref(i);
    s.next??=[...ids.map(i=>i+1<len?i+1:-1),len?0:-1];
    s.base??=0;s.offset??=0;
    const walk=[];
    for(let i=s.next[D];i!==-1&&!walk.includes(i);i=s.next[i]) walk.push(i);
    const board=()=>label('上方是编号 · 圆内是值 · 下方是 next 指向')+
      line([D,...ids,-1].map(i=>{
        const pointer=id===19&&!s.removed?tags(i,[[s.slow??D,'慢'],[s.fast??D,'快']]):'';
        return node(i===D?'D':i===-1?end:a[i],i,pointer?name(i)+' '+pointer:name(i),i<0?'':'→ '+name(s.next[i]),
          s.from===i?'now':s.changed===i||pointer?'hit':'');
      }))+
      (id===19&&!s.removed?math('慢 = '+name(s.slow??D)+'   快 = '+name(s.fast??D)):'')+
      lane('从虚拟头 D 出发的链',a,walk)+
      (s.offset?lane('暂存的反转片段 · 等待接回',a,ids.slice(s.base,s.base+s.offset).reverse()):'');
    if(!len) return finished('空链无需重连。',math('D → ∅'));
    function rewire(title,task,source,dest,why,update) {
      const picking=s.from===undefined;
      return move(title,task+' '+(picking?'在编号区选出要改写箭头的节点。':'在编号区点选 '+name(source)+'.next 的新目标。'),
        board()+math((picking?'?':name(source))+'.next ← ?')+
          (picking?'':label('已暂存原后继 '+name(s.next[source])+'，改箭头后仍能找到它。')),why,picking?source:dest,key=>{
          if(picking) s.from=Number(key);
          else {
            s.next[s.from]=Number(key);
            s.changed=s.from;delete s.from;update();
          }
        },key=>{
          if(picking&&Number(key)<0)return '∅ 表示空指针，本身没有可改写的箭头。';
          if(!picking&&Number(key)===source)return name(source)+' 会指回自己，沿链走就会原地打转。'+why;
          if(!picking&&Number(key)===D)return 'D 只负责记录表头，连回 D 会破坏单向链。';
          if(!picking&&Number(key)===s.next[source])return '这仍是 '+name(source)+' 的原后继，链的方向不会改变。'+why;
          return why;
        });
    }
    if(id===19){
      const r=len-n;
      if(s.removed) return finished('绕过 '+ref(r)+'，剩余 '+walk.length+' 个节点。',board());
      if(s.fast===undefined) return move('建立间距','从虚拟头 D 出发，点选快指针先走 '+n+' 条边后的落点。',board(),
        '沿箭头前进，从 D 到 #0 是第一步。',n-1,key=>{s.slow=D;s.fast=Number(key);});
      if(s.fast<len-1)return move('保持间距','在编号区点选慢指针向前一步的落点，快指针会跟着移动。',board(),
        '慢指针当前在 '+name(s.slow)+'，看它下方的箭头。走到快指针位于最后一个节点时停。',s.next[s.slow],key=>{
          s.slow=Number(key);s.fast=s.next[s.fast];
        });
      return rewire('绕过倒数第 '+n+' 个节点','快指针到达末尾，两指针相隔 '+n+' 条边。',s.slow,r+1<len?r+1:-1,
        '要删除一个节点，只改它前一个节点的箭头，让这条边越过待删节点。',()=>{s.removed=true;});
    }
    const size=id===24?2:id===25?k:len,b=s.base;
    if(b+size>len||size===1) return finished(size===1?'单节点组保持原方向。':b===len?'链已全部重连。':'末尾不足一组，保留原顺序。',board());
    const tail=b+size-1,after=tail+1<len?tail+1:-1,prev=b?b-size:D;
    if(id===25&&s.tail===undefined) return move('定位一组的末端','从 '+name(b)+' 起选出第 '+k+' 个节点。',board(),
      '组头算第一个，沿箭头数到第 '+k+' 个。组尾的 next 是下一组起点。',tail,key=>{s.tail=Number(key);});
    if(s.offset===size) return rewire('接回新头','让'+(prev===D?'虚拟头 D':'上一组的尾部')+'接住刚翻转的链。',prev,tail,
      '新头是本组原来的最后一个节点。'+(prev===D?'用 D.next 记录新头。':'上一组的原组头已转为组尾。'),
      ()=>{s.base+=size;s.offset=0;delete s.tail;});
    const cur=b+s.offset;
    return rewire(id===24?'交换相邻节点':'反转第 '+(s.offset+1)+' 条边',
      (id===206?'从原表头开始，按原顺序每次反转一条边。':'本组为 '+name(b)+' 至 '+name(tail)+'，从原组头开始按原顺序改箭头。'),cur,s.offset?cur-1:after,
      s.offset?'前一轮改写了 '+name(cur-1)+'。现在处理它原来的后继，让它指向已翻转部分的头。':
        id===206?'原表头会成为最后一个节点。末尾的箭头要指向空位。':'原组头将成为组尾。先让它接到这一组之后的节点，若没有则接到 ∅。',
      ()=>s.offset++);
  });

  define([234],({head:a},s)=>{
    const half=Math.floor(a.length/2),start=a.length-half;
    s.rev??=[];s.matches??=0;
    if(!half)return finished('少于两个节点，天然回文。',lane('原链',a,seq(a.length)));
    const source=seq(a.length).filter(i=>!s.rev.includes(i));
    const board=label('原链 · 摘取节点后剩余的部分')+
      chain(source,i=>node(a[i],i,ref(i),i<s.matches?'已配对':'',i<s.matches?'hit':''))+
      label('反转后半段 · 从头部插入')+chain(s.rev,i=>node(a[i],null,ref(i),i===s.rev[s.matches]&&s.rev.length===half?'比较':'',i===s.rev[s.matches]?'now':''));
    if(s.rev.length<half) return move('头插反转后半段','从后半段的第一个未处理节点起，逐一摘下并插到下方链头。',board,
      '前半段保留 '+start+' 个节点，奇数时中间节点也要保留。',start+s.rev.length,key=>s.rev.unshift(Number(key)));
    if(s.failed||s.matches===half) return finished(s.failed?'第 '+(s.matches+1)+' 对值不同，不能形成回文。':'所有镜像对都相等。',board+lane('恢复原链',a,seq(a.length)));
    const right=s.rev[s.matches];
    return move('对齐镜像位置','点选上方与 '+ref(right)+' 对应的镜像位置，比较两个值。',board,
      '从未配对的前半段头部向右，按位置匹配，即使值不同也要比较。',s.matches,key=>{
        if(a[right]!==a[Number(key)]) s.failed=true;
        else s.matches++;
      });
  });

  define([2],({l1,l2},s)=>{
    s.out??=[];s.carry??=0;
    const i=s.out.length,u=l1[i]||0,v=l2[i]||0,total=u+v+s.carry;
    const board=[l1,l2].map((a,j)=>label('加数 '+('AB'[j]))+
      chain(seq(a.length),k=>node(a[k],null,'#'+k,'',k===i?'now':''))).join('')+
      lane('结果链 · 低位在前',s.out,seq(i))+math('传入进位 '+s.carry);
    if(i>=Math.max(l1.length,l2.length)&&!s.carry) return finished('最高位进位已处理完。',board);
    if(s.digit===undefined) return count('写节点值','在结果链的 '+ref(i)+' 写入本轮总和的个位。缺少的位按 0 计算。',board,
      '将 '+u+'、'+v+' 和传入的 '+s.carry+' 相加，只保留个位。',total%10,x=>{s.digit=x;});
    return count('传递进位','新节点已填写 '+s.digit+'。向下一位送出多少？',board,
      '把 '+total+' 除以 10 后向下取整。',Math.floor(total/10),x=>{s.out.push(s.digit);delete s.digit;s.carry=x;});
  });

  // 单链先断开，多链从现成的有序段出发。每次摘取的是原节点，编号始终不变。
  define([21,23,148],({head,list1,list2,lists},s,id)=>{
    const inputs=id===148?[head]:id===21?[list1,list2]:lists;
    const a=inputs.flat();
    if(!s.runs){
      let offset=0;
      s.runs=inputs.map(arr=>arr.map(()=>offset++));
      s.parts=id===148?[seq(a.length)]:[];
      s.out=[];
    }
    const paint=ids=>chain(ids,i=>node(a[i],i,ref(i)));
    if(id===148&&s.parts.some(v=>v.length>1)){
      const ix=s.parts.findIndex(v=>v.length>1),part=s.parts[ix],n=Math.ceil(part.length/2);
      return move('在中点断链','在第 '+(ix+1)+' 段上选出左半段的尾节点，切断它的 next。奇数时左侧多一个。',
        label('所有子链 · 竖线表示已切断的地方')+
          math(s.parts.map(v=>v.map(ref).join('→')).join(' | '))+label('第 '+(ix+1)+' 段')+paint(part),
        '共 '+part.length+' 个节点，两半长度最多相差 1。',part[n-1],()=>{
          s.parts.splice(ix,1,part.slice(0,n),part.slice(n));s.runs=s.parts.slice();
        });
    }
    s.nextRuns??=[];
    // 按相邻有序段两两归并。奇数段落单时挪到下一层。
    s.runs=s.runs.filter(v=>v.length);
    if(s.runs.length<2){
      s.runs=s.nextRuns.concat(s.runs);s.nextRuns=[];
      if(s.runs.length<2) return finished('所有节点按非递减顺序接好。',lane('结果链',a,s.runs[0]||[]));
    }
    const [l,r]=s.runs;
    const takeLeft=!r.length||!!l.length&&a[l[0]]<=a[r[0]],pick=takeLeft?l:r;
    const board=label('左段')+paint(l)+label('右段')+paint(r)+
      lane('本轮已接入',a,s.out)+label('本层还剩 '+(s.runs.length-2)+' 段 · 已归并 '+s.nextRuns.length+' 段');
    return move('逐对归并','点选要接在输出尾部的原节点。等值先取左边，一侧为空时将余段整体接入。',board,
      '只有两段的头可摘取。比较头节点值，较小者优先。',pick[0],()=>{
        s.out.push(pick.shift());
        if(!l.length||!r.length) {
          s.nextRuns.push([...s.out,...l,...r]);
          s.out=[];s.runs.splice(0,2);
        }
      },key=>[l[0],r[0]].includes(Number(key))?
        a[l[0]]===a[r[0]]?'两个头都是 '+a[l[0]]+'，按约定同值时要保留左段在前。':
          '如果先取 '+a[key]+'，另一段头部的 '+a[pick[0]]+' 更小，结果就不再有序。':
        '不能越过前面的节点摘取中间节点，先比较两个最左端的值。');

  });

  define([138],({head},s)=>{
    s.random??=[];s.woven??=0;
    const ids=seq(head.length),i=s.random.length;
    const orig=j=>node(head[j][0],'A'+j,'A'+j,'↝ '+(head[j][1]===null?end:'A'+head[j][1]));
    const copy=j=>node(head[j][0],'B'+j,'B'+j,'↝ '+(s.random[j]??'?'),i===j?'now':'hit');
    const board=label('A 原节点 · B 新对象 · ↝ 表示 random')+
      chain([...ids.flatMap(j=>j<s.woven?[orig(j),copy(j)]:[orig(j)]),node(end,end,'空')],tile=>tile);
    if(s.woven<head.length) return move('交织副本','按原链顺序，点选要在其后插入新副本的节点。',board,
      '每个原节点只复制一次，沿 next 跳过已经插入的 B 节点。','A'+s.woven,()=>s.woven++);
    if(i<head.length) return move('为 B'+i+' 连接 random','点选随机指针的目标对象，空指针点 ∅。',board,
      '先沿 A'+i+' 的 random 找到原目标，再走一步 next 找到对应副本。空指针保持为空。',
      head[i][1]===null?end:'B'+head[i][1],key=>s.random.push(key),
      key=>key.startsWith('A')?'连到 A 会让两条链共享对象，违背深拷贝。':'目标对象要与原链的 random 一一对应。');
    return finished('按奇偶位置拆链，副本的所有随机指针都留在新链中。',label('恢复原链')+chain(ids,orig)+label('独立副本')+chain(ids,copy));
  });

  define([146],({capacity,ops},s)=>{
    s.cache??=[];s.reads??=[];s.i??=0;
    const [op,k,v]=ops[s.i]||[];
    const index=s.cache.findIndex(pair=>pair[0]===k);
    const editing=op==='get'?!s.queried:index<0&&s.cache.length<capacity;
    const view=label('最久未访问 → 最近使用 · '+s.cache.length+' / '+capacity)+
      line(s.cache.map(([key,x])=>node(x,editing?null:key,'键 '+key)))+label('已返回 '+JSON.stringify(s.reads));
    if(!op)return finished('读写已执行，加入和命中都会更新顺序。',view);
    const title='第 '+(s.i+1)+' 步 · '+op+'('+ops[s.i].slice(1).join(', ')+')';
    if(op==='get'&&!s.queried) return count(title,'写下查询返回值，未命中填 −1。',view,
      '先找到键 '+k+'，读出下方的值。缺失的键不会进入缓存。',index<0?-1:s.cache[index][1],x=>{
        s.reads.push(x);if(index<0)s.i++;else s.queried=true;
      });
    if(index<0&&s.cache.length===capacity) return move(title,'写入前先点击要淘汰的节点。',view,
      '左端是最久未使用的键。',s.cache[0][0],()=>s.cache.shift());
    const touch=value=>{
      if(index>=0)s.cache.splice(index,1);
      s.cache.push([k,value]);s.i++;s.queried=false;
    };
    if(index>=0) return move(title,'将本次访问的节点提到右端。点选它，写入操作还会更新值。',view,
      '按键定位，不要按节点值查找。',k,()=>touch(op==='put'?v:s.cache[index][1]));
    return count(title,'要插入键 '+k+'。填写插入后缓存中键的总数。',view,'新键占一个位置，已淘汰的键不再计数。',s.cache.length+1,()=>touch(v));
  });

  // 树的边用节点下标记录。按当前中序次序布局，换边后子树位置随之改变。
  function parse(a) {
    const t={};
    if(!a.length||a[0]==null) return t;
    const queue=[0];
    let k=1;
    for(const i of queue){
      const n=t[i]={v:a[i]};
      for(const side of ['l','r']){
        if(a[k]!=null){n[side]=k;queue.push(k);}
        k++;
      }
    }
    return t;
  }
  function tree(t,root=0,mark=()=>[],staticNodes=false){
    if(!t[root])return math('∅ 空树');
    const coords={},list=[];
    let depth=0;
    function place(i,d){
      if(i==null)return;
      place(t[i].l,d+1);
      coords[i]=[list.length,45+92*d];
      list.push(i);depth=Math.max(depth,d);
      place(t[i].r,d+1);
    }
    place(root,0);
    // 同层相邻节点在中序序列中至少相隔两个位置。只缩短边，节点保持可点击尺寸。
    const span=list.length-1;
    const x=i=>span?coords[i][0]*100/span+'%':'50%';
    let paths='',buttons='';
    for(const i of list){
      const y=coords[i][1],[note='',tone='']=mark(i);
      for(const j of [t[i].l,t[i].r]){
        if(j!=null) paths+='<line x1="'+x(i)+'" y1="'+y+'" x2="'+x(j)+'" y2="'+coords[j][1]+'"/>';
      }
      buttons+=node(t[i].v,staticNodes?null:i,ref(i),note,tone,'left:'+x(i)+';top:'+y+'px');
    }
    return '<div class="pn-viewport"><div class="pn-tree" tabindex="0" aria-label="二叉树，按节点编号操作">'+
      '<div class="pn-frame" style="--steps:'+span+';height:'+(depth+1)*92+'px"><div class="pn-layout">'+
      '<svg aria-hidden="true" width="100%" height="100%">'+paths+'</svg>'+buttons+'</div></div></div>'+
      (span>=9?'<small class="pn-pan pn-pan-'+span+'">↔ 左右滑动查看整棵树</small>':'')+'</div>';
  }
  const output=(t,ids)=>math(ids.map(i=>t[i].v).join(' → ')||'∅');
  function levels(t){
    const groups=[];
    let row=t[0]?[0]:[];
    while(row.length){
      groups.push(row);
      row=row.flatMap(i=>[t[i].l,t[i].r].filter(j=>j!=null));
    }
    return groups;
  }
  define([102,199],({root},s,id)=>{
    const t=parse(root),groups=levels(t);
    s.read??=[];
    s.queue??=t[0]?[0]:[];
    const rows=id===102?groups:groups.map(ids=>[ids.at(-1)]);
    const plan=rows.flat(),i=plan[s.read.length];
    const current=groups.findIndex(ids=>ids.includes(i));
    const view=tree(t,0,j=>s.read.includes(j)?['已取','hit']:groups[current]?.includes(j)?['本层']:[])+
      (id===199?label('从右侧看到的值')+output(t,s.read):
        label('队列 · 从左边取出，孩子从右边加入')+math(s.queue.map(ref).join(' → ')||'∅')+
        label('分层输出')+chips(rows.map(row=>row.filter(j=>s.read.includes(j)).map(j=>t[j].v).join(' · ')).filter(Boolean)));
    if(i===undefined)return finished(id===199?'每一层保留了最右节点。':'按队列顺序完成逐层访问。',view);
    return move('读取第 '+(current+1)+' 层',id===199?'从右侧平视本层，点击唯一能看到的节点。':'点树中的节点，让队首出队，并从左到右把它的孩子加入队尾。',
      view,id===199?'同层最右的非空节点才可见，缺少右孩子时也要考虑左子树。':'先处理较浅的一层。同层按父节点顺序，从左到右入队。',
      i,key=>{
        s.read.push(Number(key));
        if(id===102){s.queue.shift();s.queue.push(...[t[i].l,t[i].r].filter(j=>j!=null));}
      },key=>{
        if(s.read.includes(Number(key)))return ref(key)+' 已经取过了，每个节点只能读取一次。';
        if(!groups[current].includes(Number(key)))return ref(key)+' 不在第 '+(current+1)+' 层。先处理标有“本层”的节点。';
        return id===199?'从右边看，还有同层的节点挡在前面。':'编号 '+ref(key)+' 还没到队首，不能越过先入队的节点。';
      });
  });

  define([94,230],({root,k},s,id)=>{
    const t=parse(root);
    s.stack??=[];s.read??=[];
    if(!('curr' in s))s.curr=t[0]?0:null;
    const pushing=s.curr!=null,next=pushing?s.curr:s.stack.at(-1);
    const done=next===undefined||id===230&&s.read.length===k;
    const board=tree(t,0,i=>s.read.includes(i)?['第 '+(s.read.indexOf(i)+1)+' 项','hit']:s.stack.includes(i)?['在栈内']:[])+
      label('栈底 → 栈顶')+math(s.stack.map(ref).join(' → ')||'∅')+
      label('已访问'+(id===230?' · 目标第 '+k+' 小':''))+output(t,s.read);
    if(done)return finished(id===230?'第 '+k+' 小是 '+t[s.read.at(-1)].v+'。':'左、根、右的中序访问已完成。',board);
    const pushTask=!s.stack.length&&!s.read.length?'点根节点，先把它压入栈内。':
      s.stack.length&&t[s.stack.at(-1)].l===next?'沿栈顶的左边走一步，点选要压入栈的孩子。':'转向刚访问节点的右子树，点选这棵子树的根并压栈。';
    return move(pushing?'保存待访问节点':'弹栈访问',pushing?pushTask:'左侧已处理完。点树中栈顶对应的节点，把它移出栈并记入结果。',
      board,pushing?'从根开始向左深入。刚弹过栈则转向被访问节点的右子树。':'栈的右端最后入栈，先被访问。',next,
      key=>{
        const i=Number(key);
        if(pushing){s.stack.push(i);s.curr=t[i].l??null;}
        else {s.stack.pop();s.read.push(i);s.curr=t[i].r??null;}
      },key=>s.read.includes(Number(key))?ref(key)+' 已写入结果，不能重复访问。':
        pushing?'压栈是暂存位置，先沿左侧深入。弹出节点后才会转向它的右侧。':'弹栈要先取最后放进去的节点，检查栈的最右端。');
  });

  define([104,543,124],({root},s,id)=>{
    const t=parse(root),path=id===124;
    s.up??={};s.best??=path?-Infinity:0;
    const value=i=>Math.max(0,s.up[i]??0);
    const ready=i=>t[i]&&s.up[i]===undefined&&[t[i].l,t[i].r].every(j=>j==null||s.up[j]!==undefined);
    const board=tree(t,0,i=>i===s.at?['计算中','now']:s.up[i]!==undefined?['↑ '+s.up[i],'hit']:[],s.at!==undefined)+
      (id===104?'':math((path?'最大路径和':'最长边数')+' · '+(s.best===-Infinity?'—':s.best)));
    if(!t[0]||s.up[0]!==undefined)return finished('计算完成，'+(id===104?'根的深度是 '+(s.up[0]??0):'全局最优值为 '+s.best)+'。',board);
    if(s.at===undefined) return {
      title:'选择可回传的子树',task:'点任意还没算过、孩子都已算好的节点。没有孩子的叶子可以直接选。',html:board,
      hint:'空子树贡献为 0。可以从任意叶子开始，逐步向上合并。',solution:Object.keys(t).find(ready),
      act:key=>{
        if(!ready(key))return s.up[key]!==undefined?'这个节点已经回传过。':'至少一个非空孩子还没有回传，先算子树。';
        s.at=Number(key);
      }
    };
    const i=s.at,n=t[i],l=value(n.l),r=value(n.r),own=path?n.v:1;
    const inputs=board+math('左 '+l+'   右 '+r+'   '+(path?'节点值 '+own:'本层高度 1'));
    if(id!==104&&!s.combined)return count('合并两侧路径',path?'填写穿过该节点的最大路径和。':'填写穿过该节点的最长路径边数。',inputs,
      path?'负贡献当作 0。两侧可以通过这个节点接成一条路径。':'子树的节点高度就是从当前节点出发伸入该侧的边数，左右相加。',
      l+r+(path?own:0),x=>{s.best=Math.max(s.best,x);s.combined=true;});
    return count('向上回传',path?'填写能向父节点延伸的单支贡献，保留真实正负号。':'填写这棵子树的节点高度。',inputs,
      '向上最多延伸一侧，取较大的贡献加上'+(path?'当前节点的值。':'当前这一层。'),own+Math.max(l,r),
      x=>{s.up[i]=x;delete s.at;s.combined=false;});
  });

  define([226],({root},s)=>{
    s.t??=parse(root);s.flips??=[];
    const t=s.t;
    const pending=i=>t[i]&&(t[i].l!=null||t[i].r!=null)&&!s.flips.includes(Number(i));
    const board=tree(t,0,i=>s.flips.includes(i)?['已交换','hit']:[]);
    const solution=Object.keys(t).find(pending);
    if(solution===undefined)return finished('每个非叶节点的左右子树都已互换。',board);
    return {title:'交换左右子树',task:'点任意尚未翻转的父节点，把它的两个孩子连同子树一起交换。',html:board,
      hint:'即使只有一个孩子，也要与另一侧空指针交换。父节点和子节点的操作顺序可以不同。',solution,
      act:key=>{
        if(!pending(key))return s.flips.includes(Number(key))?'重复交换会恢复原方向。':'叶子的两个孩子都是空，不需要交换。';
        const n=t[key];[n.l,n.r]=[n.r,n.l];s.flips.push(Number(key));
      }};
  });

  define([101],({root},s)=>{
    const t=parse(root);
    s.pairs??=t[0]?[[t[0].l??-1,t[0].r??-1]]:[];
    s.checked??=[];
    const pair=s.pairs[0];
    const board=tree(t,0,i=>s.mismatch?.includes(i)?['不对称','now']:s.checked.includes(i)?['已配对','hit']:s.first===i?['已选','now']:[]);
    if(s.mismatch) return finished('镜像两端的值或空位不一致。',board+
      math(s.mismatch.map(i=>i<0?end:ref(i)+' = '+t[i].v).join('  ↔  ')));
    if(!pair) return finished('所有镜像位置都能配对。',board);
    const [l,r]=pair;
    if(l===-1&&r===-1){s.pairs.shift();return finished('根的两侧都为空。',board);}
    return move('交叉配对镜像节点',s.first===undefined?'看树下方的配对说明，先点左子树中的位置，缺少孩子点 ∅。':'选取右子树对应的镜像位置，缺少孩子请点 ∅。',
      board+line([node(end,-1,'空孩子','',s.first===-1?'now':'')])+label('按层配对 · '+(s.parents?.[0]||'根的左右孩子')),
      '对称时左孩子配右孩子，右孩子配左孩子。根据位置选取，值不同也要配对。',
      s.first===undefined?l:r,key=>{
        if(s.first===undefined){s.first=Number(key);return;}
        s.pairs.shift();s.parents??=[];s.parents.shift();delete s.first;
        if(t[l]?.v!==t[r]?.v){s.mismatch=[l,r];return;}
        s.checked.push(l,r);
        for(const [a,b,side] of [[t[l].l,t[r].r,'左 ↔ 右'],[t[l].r,t[r].l,'右 ↔ 左']]){
          if(a==null&&b==null)continue;
          s.pairs.push([a??-1,b??-1]);s.parents.push(ref(l)+' 与 '+ref(r)+' 的孩子 · '+side);
        }
      });
  });

  define([98],({root},s)=>{
    const t=parse(root);
    s.pending??=t[0]?[[0,-1,-2]]:[];
    s.valid??=[];
    const [i,lo,hi]=s.pending.at(-1)||[];
    const boundary=j=>j===-1?'−∞':j===-2?'+∞':t[j].v;
    const board=tree(t,0,j=>s.valid.includes(j)?['合法','hit']:i===j?[s.failed?'越界':'待查','now']:[]);
    if(s.failed)return finished('节点 '+ref(i)+' 违反祖先的严格范围，整棵树不合法。',board+
      math(t[i].v+' ∉ ('+boundary(lo)+', '+boundary(hi)+')'));
    if(!s.pending.length)return finished('所有节点都处于严格开区间内。',board);
    const lower=s.lower===undefined;
    return move('传递祖先约束','为 '+ref(i)+' 选取'+(lower?'下':'上')+'界。点选提供边界的祖先，若无限制则点相应的无穷。',
      board+line([node('−∞',-1,'无下界'),node('+∞',-2,'无上界')])+math((lower?'?':boundary(lo))+'  <  '+t[i].v+'  <  ?'),
      lower?'从当前节点往上，最近一次向右分支的父节点提供下界。':'最近一次向左分支的父节点提供上界，不能只看直接父节点。',
      lower?lo:hi,key=>{
        if(lower){s.lower=Number(key);return;}
        delete s.lower;
        if(lo>=0&&t[lo].v>=t[i].v||hi>=0&&t[hi].v<=t[i].v){s.failed=true;return;}
        s.pending.pop();s.valid.push(i);
        if(t[i].r!=null)s.pending.push([t[i].r,i,hi]);
        if(t[i].l!=null)s.pending.push([t[i].l,lo,i]);
      });
  });

  define([105,108],({preorder,inorder,nums},s,id)=>{
    const source=nums||inorder;
    s.t??={};s.pending??=source.length?[[0,source.length,null,null]]:[];
    const built=Object.keys(s.t).length;
    const view=tree(s.t,s.root,()=>['','hit'],true);
    if(!s.pending.length)return finished('所有区间均已建树。',view);
    const [l,r,parent,side]=s.pending.at(-1),rebuild=id===105;
    const next=rebuild?source.indexOf(preorder[built]):(l+r)>>1;
    const board=(rebuild?label('前序 · 依次取根')+tiles(preorder,()=>null,(_,i)=>i===built?'now':i<built?'hit':''):'')+
      label((rebuild?'中序':'有序数组')+' · 当前下标 '+l+' 至 '+(r-1)+' · 左闭右开区间 ['+l+', '+r+')')+
      tiles(source,(_,i)=>String(i),(_,i)=>s.t[i]?'hit':i<l||i>=r?'muted':'')+view;
    return move(rebuild?'按前序取根，按中序切分':'平分有序区间',
      '在'+(rebuild?'中序':'有序数组')+'的当前区间点选一个数'+(parent==null?'作为整棵树的根':'作为 '+s.t[parent].v+' 的'+(side==='l'?'左':'右')+'孩子')+'。',
      board,rebuild?'用下一项前序值在当前中序区间内定位。':'右端不包含在内。偶数长度取中间偏右的值。',next,key=>{
        const i=Number(key);s.pending.pop();
        s.t[i]={v:source[i]};
        if(parent==null)s.root=i;else s.t[parent][side]=i;
        if(i+1<r)s.pending.push([i+1,r,i,'r']);
        if(l<i)s.pending.push([l,i,i,'l']);
      },key=>Number(key)<l||Number(key)>=r?'该下标已经超出当前子树的区间。':
        rebuild?'前序中下一个尚未使用的值才是根。':'下标为左右边界之和除以 2 后向下取整。');
  });

  define([114],({root},s)=>{
    s.t??=parse(root);s.out??=[];
    const t=s.t,i=s.out.length?s.out.at(-1):0;
    const current=s.out.length?t[i]?.r:i,n=t[current];
    const board=lane('固定右链 · left 已清空',root,s.out)+
      (n?tree(t,current,j=>j===current?['当前','now']:j===s.tail?['已接右树','hit']:[]):'');
    if(!n)return finished('右链上的节点次序与原树前序一致。',board);
    if(n.l!=null&&s.tail===undefined){
      let tail=n.l;
      while(t[tail].r!=null)tail=t[tail].r;
      return move('保存原右子树',n.r!=null?'在左子树中找一处空的右指针。点击能接住原右子树的节点。':'原右树为空。沿左子树的右侧走到底，点出检查结束的位置。',
        board,'从当前节点的左孩子开始，沿 right 走到尽头。',tail,key=>{
          s.tail=Number(key);t[s.tail].r=n.r;delete n.r;
        });
    }
    return move('固定右链',n.l!=null?'点选要提升为当前节点右孩子的子树根。':'左侧已空。将当前节点摘下，点它加入固定右链。',
      board,n.l!=null?'原右树已安全接到左树末端，把整棵左树提升到右侧。':'按前序只固定最上面的节点。',n.l??current,key=>{
        if(n.l!=null){n.r=Number(key);delete n.l;delete s.tail;}
        s.out.push(current);
      });
  });

  define([236],({root,p,q},s)=>{
    const t=parse(root),parent={};
    for(const i of Object.keys(t))for(const c of [t[i].l,t[i].r])if(c!=null)parent[c]=Number(i);
    s.a??=[root.indexOf(p)];s.b??=[root.indexOf(q)];
    const x=s.a.at(-1),y=s.b.at(-1),first=parent[x]!==undefined;
    const board=tree(t,0,i=>[tags(i,[[x,'p'],[y,'q']]),s.a.includes(i)&&s.b.includes(i)?'now':
      s.a.includes(i)||s.b.includes(i)?'hit':''])+label('p 的祖先路径')+output(t,s.a)+label('q 的祖先路径')+output(t,s.b);
    if(!first&&s.a.includes(y))return finished('从 q 向上最先遇到的公共祖先是 '+t[y].v+'。',board);
    return move('沿父边回溯',first?'从 p 沿父边逐个标记祖先，一直到根。':'从 q 向上移动一步，寻找与标记路径的首次交点。',
      board,'点当前指针正上方与它有直接连线的父节点，不能跳过中间的祖先。',parent[first?x:y],
      key=>(first?s.a:s.b).push(Number(key)));
  });

  define([437],({root,targetSum},s)=>{
    const t=parse(root);
    s.pending??=t[0]?[[0,[]]]:[];s.total??=0;s.checked??=[];
    const [i,path]=s.pending.at(-1)||[null,[]];
    const board=tree(t,0,j=>j===i?['当前','now']:path.includes(j)?['祖先','hit']:s.checked.includes(j)?['已算']:[],true)+
      math('目标和 '+targetSum+' · 已找到 '+s.total+' 条');
    if(i===null)return finished('已遍历每个终点，切换分支时自动撤销旧路径。',board);
    const sums=[0];
    path.forEach(j=>sums.push(sums.at(-1)+t[j].v));
    const sum=sums.at(-1)+t[i].v,want=sum-targetSum;
    const scene=board+label('从空前缀到父节点的前缀和')+chips(sums)+math('当前前缀和 '+sum);
    if(s.key===undefined)return count('查找前缀','填写要在祖先路径中查找的前缀和。',scene,
      '当前前缀和减去旧前缀和应当等于目标值。',want,x=>{s.key=x;});
    return count('累计以当前节点结尾的路径','填写本次要新增的路径条数。',scene+math('查找 '+s.key),
      '数出旧前缀中 '+want+' 出现的次数。重复的前缀代表不同的起点。',sums.filter(x=>x===want).length,x=>{
        s.total+=x;s.checked.push(i);s.pending.pop();delete s.key;
        for(const j of [t[i].r,t[i].l])if(j!=null)s.pending.push([j,[...path,i]]);
      });
  });
  // 反馈只读提交前后的状态，节点编号与数值分开，便于跟踪重复值。
  const {guide}=lab.practiceKit;
  const address=i=>i==null||i<0?end:ref(i);
  const desc=(a,i)=>i==null||i<0?end:ref(i)+'（值 '+a[i]+'）';
  guide(160,'找两条链共用的第一个节点。字母和编号标记对象，圆内是值。',
    ({headA,headB},b,a,key)=>{
      const turn=b.step%2,who=turn?'q':'p',size=turn?headB.length:headA.length;
      const step=Math.floor(b.step/2);
      if(key===end)return who+' 到达 ∅，这一步也要计入路程。'+(turn?'比较同轮落点，两个都为空就没有交点。':'等 q 走完这一轮再比较。');
      if(step===size)return who+' 换到 '+key+'。两次走过的链长相加，抵消了 '+Math.abs(headA.length-headB.length)+' 个节点的长度差。';
      return who+' 到了 '+key+'。'+(turn?'两个指针都已走 '+(step+1)+' 步，只有编号相同才能停止。':'q 还没移动，暂时重合也不能停止。');
    },'两条等长链完全不相交，指针需要换头吗？','不需要。第一轮走完就会同时到达空指针。');

  function cycleReason({head,pos},b,a,key){
    const next=i=>i+1<head.length?i+1:pos;
    if(!b.seek&&a.seek)return '让 p 回到 #0，慢指针留在 '+ref(b.slow)+'。相遇时慢指针总步数是环长的整数倍，因此同步走能在入口对齐。';
    const i=Number(key);
    if(!b.second)return '慢指针从 '+ref(b.slow)+' 走到 '+desc(head,i)+'。另一根指针还没动，不能提前判断相遇。';
    if(b.seek)return 'p 走到 '+ref(i)+'，慢指针在 '+ref(a.slow)+'。'+(a.met?'两个位置首次同步重合，这就是入口。':'还没有重合，保持同速。');
    return '快指针走过 '+ref(b.fast)+' → '+ref(next(b.fast))+' → '+ref(i)+'。'+
      (a.met?'同一轮结束后位置重合，证明存在环。':i<0||next(i)<0?'已能走到链尾，排除环。':'比慢指针多走了一条边，继续检查。');
  }
  guide(141,'判断链表是否成环。慢指针走一步，快指针走两步。',cycleReason,
    '如果链中所有节点值都相同，还能判环吗？','可以。比较的是同一轮的节点编号，值相同不会干扰相遇判断。');
  guide(142,'定位尾部绕回的入口。先追赶相遇，再从头和相遇点同速走。',cycleReason,
    '如果尾节点指向自己，环长是多少？入口是谁？','环长是 1，尾节点就是入口。沿它的 next 走一步仍在原处。');

  function linkReason({head,n,k},b,a,key){
    const name=i=>i===head.length?'D':address(i);
    if(b.fast===undefined&&a.fast!==undefined)return '快指针到 '+ref(a.fast)+'，慢指针仍在 D。两者之间已有 '+n+' 条边。';
    if(a.fast!==b.fast)return '慢指针到 '+ref(a.slow)+'，快指针到 '+ref(a.fast)+'。同走一步，间距仍是 '+n+' 条边。'+
      (a.fast===head.length-1?'慢指针现在正好停在待删节点前面。':'');
    if(a.tail!==undefined&&b.tail===undefined)return name(b.base)+' 到 '+name(a.tail)+' 正好 '+k+' 个节点。先记下后继 '+name(b.next[a.tail])+'，翻转后还要接回它。';
    if(a.from!==undefined)return '选中 '+name(a.from)+' 作为箭头起点。先记住它原来指向的 '+name(b.next[a.from])+'，改边后仍能找到剩余链。';
    const change=name(b.from)+' 的后继从 '+name(b.next[b.from])+' 改成 '+name(Number(key))+'。';
    if(a.removed)return change+'沿新箭头就会跳过倒数第 '+n+' 个节点 '+name(b.next[b.from])+'。';
    if(a.base!==b.base)return change+'前驱现在能走到整个反转片段，新组头是 '+name(Number(key))+'。';
    return change+(b.offset?'新节点接到已翻转片段的头部，反向链增长到 '+a.offset+' 个节点。':'原来的头将变成尾，先把尾端的去向固定下来。');
  }
  guide(206,'反转链表的每条箭头。D 记录表头，∅ 表示到头了。',linkReason,
    '对一条无环链连续反转两次，节点身份和顺序会怎样？','每条边被反转两次，顺序复原，原来的节点对象也都保留。');
  guide(19,'删除倒数第 n 个节点。让两指针保持间距，再用前驱绕过它。',linkReason,
    '如果 n 为 1，需要把前驱的 next 改到哪里？','改为 ∅。要删的就是尾节点，后面没有其他节点。');
  guide(24,'把相邻的两个节点交换位置，只改连接，不交换数值。',linkReason,
    '先把第二个节点指回第一个，再改第一条边，有什么风险？','两个节点会暂时成环。没有额外保存后继时，还会丢失后面的链。');
  guide(25,'每 k 个节点翻转一次。先检查组长，再逐条改写箭头。',linkReason,
    '连续对同一条链做两次相同的 k 个一组翻转，会得到什么？','每组的节点集合和分界都没变，两次翻转互相抵消，短尾始终保留。');

  guide(234,'判断节点值正反读是否相同。反转后半段，让镜像位置对齐。',
    ({head},b,a,key)=>{
      const i=Number(key);
      if(a.rev.length>b.rev.length)return desc(head,i)+' 插在下方链头，后半段的 '+a.rev.length+' 个节点已按反向排列。';
      const j=b.rev[b.matches];
      return desc(head,i)+' 与 '+desc(head,j)+(a.failed?' 不同。只要一对不同就能否定回文。':' 相同。已验证 '+a.matches+' 对镜像位置。');
    },'长度为奇数时，正中间的节点需要参与配对吗？','不需要。它的镜像就是自己，无法产生不匹配。');
  guide(2,'把两条低位在前的数字链相加，分别填写当前位和进位。',
    ({l1,l2},b,a,key)=>{
      const i=b.out.length,u=l1[i]??0,v=l2[i]??0,sum=u+v+b.carry;
      return u+' + '+v+' + 进位 '+b.carry+' = '+sum+'。'+(b.digit===undefined?
        '这一格只存个位 '+key+'，十位要传给下一轮。':'写入 '+b.digit+' 后，向更高位传 '+key+'，结果链已有 '+a.out.length+' 项。');
    },'如果链表从最高位开始存数，直接从头相加会遇到什么问题？','高位还要等低位进位，可以先反转输入或借助栈从低位取数。');

  function mergeReason({head,list1,list2,lists},b,a,key){
    const i=Number(key);
    if(b.parts.length!==a.parts.length){
      const part=b.parts.find(v=>v.includes(i)),left=part.indexOf(i)+1;
      return '在 '+ref(i)+' 后断开，长度 '+part.length+' 拆成 '+left+' 和 '+(part.length-left)+'。两段都变短，最终能拆到单节点。';
    }
    const vals=head??(lists??[list1,list2]).flat();
    const [l,r]=b.runs,j=i===l[0]?r[0]:l[0];
    const why=vals[i]===vals[j]?'两头同为 '+vals[i]+'，先拿左段的 '+ref(i)+'，保留原先次序。':
      vals[i]+' < '+vals[j]+'，'+ref(i)+' 是两段剩余节点中最小的。';
    return why+(a.out.length?'输出段已有 '+a.out.length+' 个节点。':'一侧已经取空，剩余有序段直接接到后面。');
  }
  guide(21,'把两条升序链合成一条，逐个摘取表头接到结果尾部。',mergeReason,
    '两条链只剩同样大的数，先取哪条会影响排序正确性吗？','数值顺序不受影响。固定优先取左边，还能保留同值节点的来源顺序。');
  guide(148,'将乱序链切成单节点，再把相邻有序段一层层合并。',mergeReason,
    '8 个单节点两两合并成一条链，最少经过几层？','3 层。每层把有序段数量减半，从 8 到 4，再到 2，最后剩 1。');
  guide(23,'两两合并多条升序链，每轮把合并结果送到下一层。',mergeReason,
    '五条非空链完成第一轮两两合并，下一层有几段？','有 3 段。两对各合成一段，落单的一段原样进入下一层。');

  guide(138,'复制带随机指针的链。先把副本插在原节点后，再接随机边。',
    ({head},b,a,key)=>{
      if(a.woven>b.woven)return '在 '+key+' 后插入 B'+b.woven+'，两者都存 '+head[b.woven][0]+'。沿原节点的 next 就能找到它的副本。';
      const i=b.random.length,j=head[i][1];
      return j===null?'A'+i+' 的随机边为空，B'+i+' 也指向 ∅，不会凭空多出一条边。':
        'A'+i+' 的随机目标是 A'+j+'。它后面紧跟 '+key+'，因此 B'+i+' 指向 '+key+'，没有借用原对象。';
    },'原节点的 random 指向自己，副本的 random 应该指向谁？','指向副本自己。要保留自环的关系，又不能与原链共用节点。');
  guide(146,'维护最近使用顺序。左端最久未访问，右端刚刚使用过。',
    ({capacity,ops},b,a,key)=>{
      const [op,k,v]=ops[b.i];
      if(op==='get'&&!b.queried)return a.queried?'查到键 '+k+' 对应的值 '+key+'。成功读取也算一次使用，需要更新顺序。':
        '缓存中没有键 '+k+'，返回 −1，现有 '+a.cache.length+' 个键的顺序不变。';
      if(a.cache.length<b.cache.length)return '容量 '+capacity+' 已满，先移除最久未使用的键 '+key+'，腾出一个位置。';
      if(a.cache.length>b.cache.length)return '新键 '+k+' 写入值 '+v+'，排在最近端。现在占用 '+key+' / '+capacity+' 个位置。';
      return '键 '+k+' 已在最近端，'+(op==='put'?'更新值为 '+v+'，覆盖原键不占新位置。':'本次命中刷新了它的使用时间。');
    },'容量已满时，更新一个已有键的值需要淘汰其他键吗？','不需要。覆盖原键不会增加数量，只需更新值并把它移到最近端。');

  guide(102,'按层从左到右输出节点。先加入队列的节点先取出。',
    ({root},b,a,key)=>{
      const children=a.queue.slice(b.queue.length-1);
      return desc(root,key)+' 从队首取出。'+(children.length?children.map(ref).join('、')+' 加到队尾，排在已有节点之后。':'它没有孩子，无需往队尾添加节点。');
    },'若想逐层从右到左输出，怎样调整孩子入队次序？','每个父节点都先放右孩子再放左孩子，下一层便也会从右往左排列。');
  guide(199,'从右边看二叉树，每层记录没有被同层节点挡住的值。',
    ({root},b,a,key)=>{
      const row=levels(parse(root))[b.read.length];
      return '第 '+a.read.length+' 层有 '+row.length+' 个节点，'+desc(root,key)+' 位于最右侧。'+(row.length>1?'它挡住了另外 '+(row.length-1)+' 个节点。':'这一层只有它可见。');
    },'把树左右翻转后再取右视图，等于原树的哪种视图？','等于原树的左视图。翻转保留节点深度，同时反转每一层的左右顺序。');

  function stackReason({root,k},b,a,key){
    const item=desc(root,key);
    if(a.stack.length>b.stack.length)return '把 '+item+' 压入栈顶，先记住回来访问的位置。'+(a.curr==null?'左侧为空，下一步可以弹栈。':'它还有左孩子，需要继续向左。');
    const rank=a.read.length;
    return item+' 的左侧已处理完，弹栈后它是第 '+rank+' 个访问的节点。'+
      (rank===k?'已达到目标名次，右侧更大的数无需检查。':a.curr==null?'它没有右孩子。':'接着处理它的右子树。');
  }
  guide(94,'按左子树、根、右子树的顺序读值。用栈保存尚未访问的根。',stackReason,
    '一棵树只有左孩子，哪个节点最先从栈里弹出？','最深的叶子最后压栈，最先弹出。根节点最后才访问。');
  guide(230,'在搜索树中从小到大数到第 k 个。入栈暂存，弹栈才计数。',stackReason,
    '如果要找第 k 大，可以如何改变遍历顺序？','改成先右、再根、最后左。搜索树的右侧更大，弹栈顺序就会从大到小。');

  function upward(id){
    return ({root},b,a,key)=>{
      const i=b.at??Number(key),n=parse(root)[i];
      const left=b.up[n.l]??0,right=b.up[n.r]??0,L=Math.max(0,left),R=Math.max(0,right);
      if(b.at===undefined)return desc(root,i)+' 的左右孩子分别贡献 '+left+' 和 '+right+'。'+
        (left<0||right<0?'向下延伸可以舍弃负贡献。':'两个来源都已确定，可以向上计算。');
      if(a.combined){
        const formula=id===124?L+' + ('+n.v+') + '+R:L+' + '+R;
        return '穿过 '+ref(i)+' 的路径能连接两侧，'+formula+' = '+key+'。'+(a.best>b.best?'刷新全局记录。':'保留已有记录 '+a.best+'。');
      }
      return ref(i)+' 向上只能延长一支，'+(id===124?n.v:1)+' + max('+L+', '+R+') = '+key+'。'+
        (id===543?'向上返回节点高度，直径才按边数计。':id===124?'父节点可以决定是否采用这份贡献。':'当前层也算一层。');
    };
  }
  guide(104,'计算从根到最深叶子的层数。先算孩子，再逐层传回高度。',upward(104),
    '如果改成数根到最深叶子的边，非空树应怎样换算？','用层数减一。相邻两层之间才有一条边，单节点树有一层、零条边。');
  guide(543,'找任意两节点间的最长路径，直径数边，向上回传的高度数节点。',upward(543),
    '最长路径一定经过整棵树的根吗？','不一定。某棵子树内部两支很长时，连接那两支可能更远，所以每个节点都要更新记录。');
  guide(124,'找一条不分叉的非空路径，让节点和最大。向上只带一支。',upward(124),
    '如果节点全部是负数，最大路径和是 0 吗？','不是。路径必须包含节点，单独选择最大的那个负数最好。');

  guide(226,'把树变成镜像。点父节点，交换它的左右孩子及整棵子树。',
    ({root},b,a,key)=>{
      const n=b.t[key];
      return desc(root,key)+' 的左孩子从 '+address(n.l)+' 变为 '+address(n.r)+'，右孩子变为 '+address(n.l)+'。整支一起移动，内部连接没变。';
    },'同一棵树完整翻转两遍，哪些节点会换层？','没有节点换层。每条边只换左右方向，做两遍就回到原形。');
  guide(101,'检查左右子树是否互为镜像。先配对位置，再比较节点值。',
    ({root},b,a,key)=>{
      if(b.first===undefined)return '先固定左边的 '+desc(root,key)+'。按相反方向找镜像位置，空位也必须核对。';
      const pair=desc(root,b.first)+' 与 '+desc(root,key);
      return pair+(a.mismatch?' 不匹配，只需这一处反例就能否定对称。':' 位置和值都匹配，再检查它们的外侧和内侧孩子。');
    },'若每个节点的值都一样，树就一定对称吗？','不一定。某一侧多出一个孩子，对应镜像位置为空，结构就不对称。');
  guide(98,'检查搜索树的严格大小关系。每个节点都要满足祖先传来的范围。',
    ({root},b,a,key)=>{
      const [i,l,h]=b.pending.at(-1);
      if(b.lower===undefined)return Number(key)<0?ref(i)+' 没有来自右转的下界限制，左端记为 −∞。':
        ref(i)+' 是 '+desc(root,key)+' 右子树中的节点，必须严格大于 '+root[key]+'。';
      const range='('+(l<0?'−∞':root[l])+', '+(h<0?'+∞':root[h])+')';
      return desc(root,i)+(a.failed?' 不在 '+range+' 内，等于端点也不合法。':' 落在 '+range+' 内，可以据此限制孩子的范围。');
    },'把一个节点的值改成与祖先相等，这棵树还符合严格搜索树定义吗？','不符合。祖先任一侧的所有后代都必须严格小于或严格大于它。');

  function buildReason({inorder,nums},b,a,key){
    const i=Number(key),[l,r]=b.pending.at(-1),v=(inorder||nums)[i];
    return (inorder?'前序确定根值 '+v+'，在中序下标 '+i+' 切开。':'下标 '+i+' 对应中点值 '+v+'。')+
      '左侧剩 '+(i-l)+' 个，右侧剩 '+(r-i-1)+' 个。'+(inorder?'两边将分别建成子树。':'两边的规模相差不超过 1。');
  }
  guide(105,'用前序和中序还原树。前序告诉你先放谁，中序决定如何分开。',buildReason,
    '只给前序序列 [1, 2]，能判断 2 在左边还是右边吗？','不能。两种接法的前序相同，补充中序就能分辨。');
  guide(108,'把升序数组建成平衡搜索树。递归取中点，让两侧大小接近。',buildReason,
    '偶数长度时，改成始终取中间偏左的元素也能平衡吗？','也能。两个中点都能让两侧大小最多相差 1，本练习与参考解统一选偏右的中点。');
  guide(114,'沿前序把树拉成一条右链。移动左树前，先保住原来的右树。',
    ({root},b,a,key)=>{
      if(a.tail!==undefined){
        const current=b.out.length?b.t[b.out.at(-1)].r:0;
        return desc(root,key)+' 的右指针原本为空，现在接住 '+address(b.t[current].r)+'，提升左子树时不会覆盖其他节点。';
      }
      const i=a.out.at(-1);
      return desc(root,i)+' 已固定在第 '+a.out.length+' 位。'+(b.t[i].l!=null?'原左树移到右边，紧随当前节点。':'左侧为空，顺着右边就能继续前序访问。');
    },'拉直后如何快速确认没有丢节点，也没有排错顺序？','比较原树前序的节点编号和新右链的编号，要求完全相同，同时检查所有左指针都为空。');
  guide(236,'找离两个节点最近的公共祖先。沿父边上行，标出两条路径的交点。',
    ({root},b,a,key)=>{
      const first=a.a.length>b.a.length,source=first?b.a:b.b;
      const moved=ref(source.at(-1))+' 沿父边到达 '+desc(root,key)+'。';
      if(a.a.includes(a.b.at(-1))&&a.a.at(-1)===0)return moved+'从 q 向上首次遇到已标记的节点就是最近公共祖先。';
      return moved+(first?'已标出 p 路径上的 '+a.a.length+' 个节点，含 p 自身。':'还没遇到 p 的祖先，需要继续上行。');
    },'若 p 本来就是 q 的祖先，答案要选 p 的父节点吗？','不需要。节点也是自己的祖先，从 q 上行的第一个公共节点就是 p。');
  guide(437,'统计向下且和为目标值的路径。两个前缀和之差就是中间路径的和。',
    ({targetSum,root},b,a,key)=>{
      const [i,path]=b.pending.at(-1),sum=path.reduce((total,j)=>total+root[j],root[i]);
      if(b.key===undefined)return '到 '+ref(i)+' 的前缀和是 '+sum+'，减去目标 '+targetSum+' 得 '+key+'。找到这个旧前缀，就得到一条合法路径。';
      return '在 '+ref(i)+' 的祖先路径上，前缀和 '+b.key+' 出现 '+key+' 次。'+
        (a.total===b.total?'没有新路径，累计仍为 '+b.total+' 条。':'每个旧前缀对应一个起点，总条数从 '+b.total+' 增到 '+a.total+'。');
    },'连续三个值都是 0 的单链，目标也是 0，有几条非空向下路径？','有 6 条。分别以三个节点为终点，可以选择 1、2、3 个起点。');

})(window.XingtuAlgoLab);
