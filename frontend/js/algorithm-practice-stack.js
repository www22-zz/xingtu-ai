/* 画板只保留学生已经执行的操作。每次根据当前结构重新计算合法移动。 */
(function(lab){
  'use strict';
  const {define,btn,tiles,entry,label,math,chips,seq,range}=lab.practiceKit;
  const strip=(a,key=(v,i)=>String(i),tone=()=>'',tag=(v,i)=>i)=>tiles(a,key,tone,tag);
  const panel=(name,html)=>'<section>'+label(name)+html+'</section>';
  const bins=(...items)=>'<div class="ps-bins">'+items.join('')+'</div>';
  const deck=items=>'<div class="ps-deck">'+(items.join('')||label('空'))+'</div>';
  const exchange=(a,i,j)=>{[a[i],a[j]]=[a[j],a[i]];};
  const done=(html,task)=>({title:'操作完成',task,html,done:true});
  const move=(title,task,html,hint,solution,act)=>({title,task,html,hint,solution:String(solution),act});
  function place(title,task,html,hint,solution,apply,reason=hint) {
    return move(title,task,html,hint,solution,key=>{
      if(key!==String(solution))return reason;
      apply(key);
    });
  }
  function number(title,task,html,hint,value,apply){
    return move(title,task,html+entry('填入数值'),hint,value,key=>{
      if(!/^-?(?:\d+\.?\d*|\.\d+)$/.test(key))return '请填一个数字。'+hint;
      if(Number(key)!==value)return hint;
      apply(Number(key));
    });
  }

  // 半开区间把数组末尾的空位也画出来。闭区间收缩时允许边界越过彼此。
  define([35,34,33,153],({nums:a,target:t},s,id)=>{
    const n=a.length, open=id===35||id===34, minimum=id===153;
    s.l??=0;s.r??=open?n:n-1;
    const {l,r}=s, mid=(l+r)>>1, upper=s.first!==undefined;
    const title=minimum?'定位最小值':id===33?'查找 '+t:'找第一个 '+(upper?'> ':'≥ ')+t;
    const vacant=open?l===r:l>r;
    const board=()=>{
      const values=open?[...a,'∅']:a;
      const marked=i=>s.end&&upper?i>=s.first&&i<l:s.end&&id===35?i===l:i>=l&&i<=(open?r-1:r);
      return math(title+'  ·  ['+l+', '+r+(open?')':']'))+
        label('上方是数值，下方是下标。L 左界、R 右界'+(open?'（不含 R），∅ 表示末尾空位。':'（包含 R）。'))+
        strip(values,(_,i)=>String(i),(_,i)=>i===s.mid?'now':marked(i)?'hit':'muted',
          (_,i)=>[i===l?'L':'',i===r?'R':'',i===s.mid?'M':'',i].filter(v=>v!=='').join('·'))+
        (upper?label('已锁定左端点 '+s.first):'');
    };
    if(s.end)return done(board()+math(s.end),'边界决定了答案。');
    if(vacant) {
      if(id===33||!n)return number('检查空区间','没有待查元素，写出表示「未找到」的下标。',board(),
        '有效下标从 0 开始，查找失败时返回 −1。',-1,()=>{s.end=id===33?'未找到 · −1':'[−1, −1]';});
      if(upper)return place('还原最后一个目标','点击最后一个等于 '+t+' 的位置。',board(),
        '当前 L 是首个严格大于目标的位置，返回闭区间要退一步。',l-1,()=>{s.end='['+s.first+', '+(l-1)+']';});
      return place('落下边界',id===35?'点击目标的插入位置。':'点击左边界，检查这一格是否等于目标。',board(),'L 和 R 相遇的下标是第一个不小于目标的位置，若在末尾就选空位。',l,()=>{
        if(id===35)s.end='插入下标 '+l;
        else if(a[l]!==t)s.end='不存在 · [−1, −1]';
        else {s.first=l;s.l=0;s.r=n;}
      });
    }
    if(minimum&&l===r)return place('指针重合','点击剩下的最小元素。',board(),'最小值始终保留在闭区间内。',l,()=>{s.end='最小值 '+a[l];});
    if(s.mid===undefined)
      return place('标出中点','把 L 与 R 相加后除以 2，舍去小数。点击这个下标上的格子。',board(),
        '用边界下标 '+l+' 和 '+r+' 算中点，不要用格子里的数值。',mid,()=>{s.mid=mid;});
    const x=a[mid];
    if(id===33&&x===t)return number('命中目标','写出目标所在的原数组下标。',board(),'中点值与目标相等，读取它的下标。',mid,()=>{s.end='命中下标 '+mid;});
    let right,why;
    if(open) {
      right=upper?x<=t:x<t;
      why=right?'中点还没达到要求，排除中点和左侧。':'中点已满足条件，保留它作为可能的插入点，向左继续搜索。';
    } else if(minimum) {
      right=x>a[r];
      why=right?'中点大于右端，断点在中点右边。':'从中点到右端递增，中点自己也可能最小。';
    } else {
      const sortedLeft=a[l]<=x;
      right=sortedLeft?!(a[l]<=t&&t<x):x<t&&t<=a[r];
      why=(sortedLeft?'左半有序。':'右半有序。')+'目标若存在，只能在中点'+(right?'右':'左')+'侧。中点不等于目标，可以排除。';
    }
    const edge=right?'L':'R',dest=right?mid+1:mid-(id===33?1:0);
    const track=name=>{
      const marks=name==='L'?range(l+1,id===33?r+1:r):range(id===33?l-1:l,r-1);
      return panel('移动 '+name,deck(marks.map(i=>btn(i,name+i).replace('<button ','<button aria-label="把 '+name+' 移到下标 '+i+'" '))));
    };
    return place('移动区间边界','M 是刚比较的中点。只改一侧，在下方 L 或 R 区点击新下标。',board()+bins(track('L'),track('R')),why,edge+dest,()=>{
      if(right)s.l=dest;else s.r=dest;
      delete s.mid;
    });
  });

  define([4],({nums1,nums2},s)=>{
    const [a,b]=nums1.length<=nums2.length?[nums1,nums2]:[nums2,nums1], n=a.length+b.length, half=Math.ceil(n/2);
    s.l??=0;s.r??=a.length;
    const {i,j}=s;
    const rail=(v,k,key,name)=>label(name+(k===undefined?' · 选择左侧要取的元素个数':' · 左侧取 '+k+' 个，黄色格属于右侧'))+
      strip([...v,'∅'],(_,p)=>key+p,(_,p)=>p===k?'now':p<k?'hit':'',(_,p)=>p===k?'│ '+p:p);
    const html=math('左侧需要 '+half+' 个 · 上方切口范围 ['+s.l+', '+s.r+']')+
      rail(a,i,'a','较短数组')+rail(b,j,'b','较长数组');
    if(s.end!==undefined)return done(html+math('中位数 '+s.end),'左半所有数都不大于右半所有数。');
    if(i===undefined)return place('二分较短数组','找到上排切口范围的中点，向下取整。点对应刻度上方的格子，刀口落在格子左边。',html,
      '用切口范围两端相加、除以二并向下取整。','a'+((s.l+s.r)>>1),k=>{s.i=Number(k.slice(1));});
    const y=a[i]??Infinity,x=a[i-1]??-Infinity,u=b[half-i-1]??-Infinity,v=b[half-i]??Infinity;
    if(j===undefined)return place('配平数量','点击下排刻度，使两个切口左侧合计 '+half+' 个元素。',html,
      '上方已经取了 '+i+' 个，下方取剩余的个数。','b'+(half-i),()=>{s.j=half-i;});
    const fmt=z=>Number.isFinite(z)?z:z<0?'−∞':'+∞';
    const relation=(a,b)=>fmt(a)+(a<=b?' ≤ ':' > ')+fmt(b);
    const compare=label('上左与下右　·　下左与上右')+math(relation(x,v)+'    '+relation(u,y))+
      ([x,y,u,v].every(Number.isFinite)?'':label('空边用无穷表示。左侧为空取 −∞，右侧为空取 +∞。'));
    if(x>v||u>y) {
      const high=x>v,l=high?s.l:i+1,r=high?i-1:s.r;
      return place('修正交叉冲突','左侧有数大于另一排右侧的数。缩小上方切口范围，再点击新中点。',html+compare,
        high?'上方左侧太大，新右界取 '+r+'。':'下方左侧太大，新左界取 '+l+'。','a'+((l+r)>>1),()=>{s.l=l;s.r=r;s.i=(l+r)>>1;delete s.j;});
    }
    const left=Math.max(x,u),right=Math.min(y,v);
    return number('读取中间值','两侧已分开，算出中位数。',html+compare,
      n%2?'总数为奇数，左半多一项，取左侧最大值。':'取左侧最大值与右侧最小值的平均数。',n%2?left:(left+right)/2,val=>{s.end=val;});
  });

  define([287],({nums:a},s)=>{
    s.slow??=a[0];s.fast??=a[0];s.step??=0;s.path??=[];
    const slow=s.step===0, current=slow?s.slow:s.fast;
    const view=strip(a,(_,i)=>String(i),(_,i)=>i===current?'now':i===s.fast||i===s.slow?'hit':'',
      (_,i)=>i+(s.slow===i?' 慢':'')+(s.fast===i?' 快':''))+
      label('上方节点值是下一跳下标 · '+(s.sync?'找入口，每轮各走一步':'追赶，每轮慢指针走一步，快指针走两步'))+
      (s.path.length?'<div class="ps-trail">'+s.path.slice(-4).map(step=>'<b>'+step+'</b>').join('')+'</div>':math('两指针起点 '+a[0]));
    if(s.done){
      const sources=seq(a.length).filter(i=>a[i]===s.fast);
      return done(strip(a,()=>null,(_,i)=>sources.includes(i)?'hit':'',(_,i)=>i===s.fast?'入口 '+i:i)+
        math('下标 '+sources.join('、')+' → '+s.fast),'两指针在下标 '+s.fast+' 重合。绿色标出所有指向这个入口的值。');
    }
    if(s.meet)return place('相遇后重置','点击慢指针的新起点，快指针留在相遇处。',view,
      '从题目指定的 nums[0] 重新出发。',a[0],()=>{s.slow=a[0];s.meet=false;s.sync=true;s.done=s.fast===s.slow;});
    const name=slow?'慢':'快';
    return place(name+'指针走一步','读黄色格内的值，点击下标等于这个值的格子。',view,
      '当前指针在下标 '+current+'，读取这一格的值作为下一个下标。',a[current],key=>{
        const next=Number(key);
        s.path.push(name+' '+current+'→'+next);
        if(slow)s.slow=next;else s.fast=next;
        if(++s.step===(s.sync?2:3)){
          s.step=0;
          if(s.slow===s.fast) {
            if(s.sync)s.done=true;else s.meet=true;
          }
        }
      });
  });

  define([75],({nums},s)=>{
    s.a??=nums.slice();s.i??=0;s.l??=0;s.r??=nums.length-1;
    const {a,i,l,r}=s;
    const board='<div class="ps-strip">'+a.map((v,j)=>'<div><small class="ps-tag">'+
      [l===j?'L':'',j===i?'i':'',r===j?'R':''].filter(Boolean).join('·')+'</small><span data-shade="'+v+'">'+
      btn(v,String(j),i===j?'now':'')+'</span><small>'+j+'</small></div>').join('')+'</div>'+
      label('L 左侧为红 · L 到 i 之前为白 · R 右侧为蓝');
    if(i>r)return done(board,'待查区间为空，三色分区完成。');
    const v=a[i],to=v===0?l:v===2?r:i;
    return place('处理下标 '+i,'点击和 i 交换的位置。若当前位置无需交换，点击它本身。',board,
      ['红色换到 L，归位后推进 L 和 i。','白色应留在中段，直接推进 i。','蓝色换到 R。右边换回的元素还未检查，保留 i。'][v],to,()=>{
        exchange(a,i,to);
        if(v===0)s.l++;
        if(v===2)s.r--;else s.i++;
      });
  });

  define([31],({nums},s)=>{
    s.a??=nums.slice();
    const a=s.a,n=a.length;
    let pivot=n-2;
    while(pivot>=0&&a[pivot]>=a[pivot+1])pivot--;
    const board=strip(a,(_,i)=>String(i),(_,i)=>i===s.p||i===s.left?'now':i>=s.l&&i<=s.r?'hit':'');
    if(s.l!==undefined) {
      if(s.l>=s.r)return done(label('原排列')+strip(nums,()=>null)+label('下一排列 · 绿色标出变动的位置')+
        strip(a,()=>null,(v,i)=>nums[i]!==v?'hit':''),'后缀已经升序，得到下一排列。');
      const first=s.left===undefined;
      return place('反转 ['+s.l+', '+s.r+']',first?'点击待反转段的最左端。':'点击另一端完成对换。',board,
        '从两端向中心成对交换，已换好的部分不再动。',first?s.l:s.r,()=>{
          if(first)s.left=s.l;
          else {exchange(a,s.l++,s.r--);delete s.left;}
        });
    }
    if(s.p===undefined)return place('定位转折点','从右向左，点击第一个小于右邻的元素。找不到就点「整体回绕」。',board+btn('整体回绕','wrap'),
      '找最后一个上升对的左端。整个数组非递增时，整体反转。',pivot<0?'wrap':pivot,()=>{
        if(pivot<0){s.l=0;s.r=n-1;}else s.p=pivot;
      });
    let j=n-1;while(a[j]<=a[s.p])j--;
    return place('用更大值替换','点选后缀中从右往左首个比转折点大的数，交换两者。',board,
      '取最靠右的严格更大元素，才能在保持后缀非递增的同时让增幅最小。',j,()=>{
        exchange(a,s.p,j);s.l=s.p+1;s.r=n-1;delete s.p;
      });
  });

  define([169],({nums:a},s)=>{
    s.pool??=seq(a.length);s.pairs??=[];
    const first=s.first;
    const view=strip(a,(_,i)=>String(i),(_,i)=>i===first?'now':s.pool.includes(i)?'':'muted')+
      label('已抵消 · '+(s.pairs.join('　')||'无'))+math('还剩 '+s.pool.length+' 票');
    const one=s.pool[0],other=s.pool.find(i=>a[i]!==a[one]);
    if(s.done)return done(view+math('多数元素 '+a[one]),'每次移除两个不同的值，严格多数一定保留。');
    if(other===undefined)return number('读取剩余票','填入剩余票的共同值。',view,'灰色票已经抵消，忽略它们。',a[one],()=>{s.done=true;});
    return move('两两抵消',first===undefined?'任选一张未抵消的票。':'点击另一张值不同的票，抵消这一对。',view,
      '可自由选择抵消顺序。每次至多拿走一张多数票。',first===undefined?one:s.pool.find(i=>a[i]!==a[first]),key=>{
        const i=Number(key);
        if(!s.pool.includes(i))return '灰色票已经抵消，不能重复使用。';
        if(first===undefined)s.first=i;
        else if(a[first]===a[i])return '相同的两票不能互相抵消。';
        else {
          s.pairs.push(a[first]+' ↔ '+a[i]);
          s.pool=s.pool.filter(j=>j!==i&&j!==first);delete s.first;
        }
      });
  });

  define([136],({nums:a},s)=>{
    s.i??=0;s.value??=0;s.work??=0;
    const x=a[s.i];
    const bits=v=>(v&255).toString(2).padStart(8,'0');
    const byte=v=>'<div class="ps-dial">'+[...bits(v)].map(b=>'<b>'+b+'</b>').join('')+'</div>';
    const html=strip(a,()=>null,(_,i)=>i===s.i?'now':i<s.i?'hit':'')+label('累积值 '+s.value+' · 八位补码')+byte(s.value);
    if(x===undefined)return done(html,'成对相同的数异或后归零，只剩出现一次的数。');
    const result=s.value^x, change=(result^s.work)&255;
    const work=label('寄存器 · 绿色为本轮已经翻转的位')+'<div class="ps-dial">'+[...bits(s.work)].map((b,i)=>
      btn(b,String(i),bits(s.value)[i]!==b?'hit':'')).join('')+'</div>';
    return move('逐位异或','按列比较上面两排，相同写 0，不同写 1。点击最下排改位，完成后写回。',html+label('⊕ '+x)+byte(x)+work+btn('写回寄存器','put'),
      '当前数为 1 的位置要翻转累积位，为 0 的位置保持。顺序不限。',change?bits(change).indexOf('1'):'put',key=>{
        if(key==='put'){
          if(change)return '从左起第 '+(bits(change).indexOf('1')+1)+' 位仍不符合异或规则。相同为 0，不同为 1。';
          s.value=result;s.work=result;s.i++;
        } else {
          const i=Number(key);
          if(!seq(8).includes(i))return '请点击寄存器中的位。';
          s.work^=(128>>i);
        }
      });
  });

  function tower(items) {
    return '<div class="ps-tower">'+(items.length?items.slice().reverse().join(''):label('空栈'))+'</div>';
  }
  function opTitle(i,op){
    return math('第 '+(i+1)+' 步 · '+op[0]+'('+op.slice(1).join(', ')+')');
  }
  const replies=out=>label('查询记录 · '+(out.join(' → ')||'∅'));

  define([20],({s:text},s)=>{
    s.i??=0;s.stack??=[];s.pairs??=[];
    const need={')':'(',']':'[','}':'{'},x=text[s.i],top=s.stack.at(-1);
    const view=strip([...text],(_,j)=>'c'+j,(_,j)=>j===s.i?'now':j<s.i?'hit':'')+
      bins(panel('待配对 · 上方为栈顶',tower(s.stack.map(j=>btn(text[j]+' #'+j,'s'+j)))),
        panel('已匹配的下标',s.pairs.length?chips(s.pairs):label('暂无配对')));
    if(s.failed||!x&&!s.stack.length)return done(view,s.failed?'存在无法合法配对的括号。':'全部括号按嵌套顺序配对。');
    const bad=!x||need[x]&&need[x]!==text[top];
    const html=view+btn('标记无法配对','fail');
    const hint=bad?!x?'输入已结束，仍有左括号未配对。':'右括号需要 '+need[x]+'，但栈顶'+(top===undefined?'为空。':'为 '+text[top]+'。'):
      need[x]?'只消去栈顶的对应左括号。':'遇到左括号，点输入行中当前字符等待配对。';
    return place('匹配括号',x?'读黄色格。左括号点它入栈，右括号点栈顶配对。遇到冲突就标记。':'已读完整串。检查栈里是否还留有未配对的括号。',html,hint,
      bad?'fail':need[x]?'s'+top:'c'+s.i,()=>{
        if(bad){s.failed=true;return;}
        if(need[x])s.pairs.push(s.stack.pop()+' ↔ '+s.i);
        else s.stack.push(s.i);
        s.i++;
      });
  });

  define([155],({ops},s)=>{
    s.i??=0;s.main??=[];s.mins??=[];s.out??=[];
    const op=ops[s.i], [name,x]=op||[],push=name==='push',pop=name==='pop';
    const side=(title,key,a)=>panel(title,tower(a.map((v,i)=>btn(v,key+i)))+
      (push&&(key==='b')===(s.pending!==undefined)?btn('压入 '+x,key+'+'):''));
    const html=(op?opTitle(s.i,op):'')+bins(side('数据栈','a',s.main),side('最小值栈','b',s.mins))+replies(s.out);
    if(!op)return done(html,'两栈同步维护了所有历史最小值。');
    if(!push&&!pop){
      const top=name==='top',stack=top?s.main:s.mins;
      return place('读取栈顶','点击要返回的元素，保留栈内数据。',html,top?'top 读取数据栈顶。':'getMin 直接读辅助栈顶。',
        (top?'a':'b')+(stack.length-1),()=>{s.out.push(stack.at(-1));s.i++;});
    }
    const secondary=s.pending!==undefined,stack=secondary?s.mins:s.main;
    const html2=html+(secondary?label('数据栈已'+(push?'压入 ':'弹出 ')+s.pending)+btn('保留辅助栈','keep'):'');
    const min=s.mins.at(-1),sync=min===undefined||s.pending<=min;
    const key=(secondary?'b':'a')+(push?'+':stack.length-1);
    return place(secondary?'同步辅助栈':'更新数据栈',secondary?
      '对照右边最小值栈的栈顶，决定是否也要'+(push?'压入新值':'点击顶部弹出')+'。无需同步时点「保留辅助栈」。':
      push?'push 表示压栈。先把新值放入左边的数据栈。':'pop 表示弹栈。先点左边数据栈最上面的数。',html2,
      !secondary?'先操作数据栈，辅助栈暂不动。':sync?'小于或等于当前最小值的每一份都要同步进出。':'修改的数比当前最小值大，保留辅助栈。',secondary&&!sync?'keep':key,()=>{
        if(!secondary) {
          s.pending=push?x:s.main.pop();
          if(push)s.main.push(x);
        } else {
          if(sync){if(push)s.mins.push(x);else s.mins.pop();}
          delete s.pending;s.i++;
        }
      });
  });

  define([394],({s:text},s)=>{
    s.i??=0;s.stack??=[];s.cur??='';
    const x=text[s.i],depth=s.stack.length,top=s.stack.at(-1);
    const view=strip([...text],(_,j)=>'c'+j,(_,j)=>j===s.i?'now':j<s.i?'hit':'')+
      bins(panel('外层 · 前缀与倍数',tower(s.stack.map(([prefix,times],i)=>btn(JSON.stringify(prefix)+' × '+times,'p'+i)))),
        panel('当前片段',math(JSON.stringify(s.cur))));
    if(!x)return done(view,'所有外层都已恢复。');
    if(s.repeat){
      const [prefix,times]=top;
      const target=prefix+s.cur.repeat(times);
      return move('展开内层','写出前缀和重复后的当前片段，不用引号。倍数只作用于当前片段。',view+entry('填写拼接后的字符串'),
        '只把当前片段重复 '+times+' 次，前缀保留一份。',target,key=>{
          if(key!==target)return '前缀长度 '+prefix.length+'，内层长度 '+s.cur.length+'，展开后总长应是 '+target.length+'。检查前缀和重复范围。';
          s.stack.pop();s.cur=key;s.i++;delete s.repeat;
        });
    }
    if(x===']')return place('恢复上一层','遇到右方括号，点左边栈里最近保存的那一层。',view,'最近保存的外层在栈顶。','p'+(depth-1),()=>{s.repeat=true;});
    if(/\d/.test(x)) {
      const digits=text.slice(s.i).match(/^\d+/)[0];
      return number('保存外层','读出完整的重复次数，压入当前前缀和倍数。',view,'从当前数字读到左方括号前，连续数字组成一个数。',Number(digits),value=>{
        s.stack.push([s.cur,value]);s.cur='';s.i+=digits.length+1;
      });
    }
    const end=s.i+text.slice(s.i).match(/^[a-zA-Z]+/)[0].length;
    return place('收集字母','点击这段连续字母的最后一个位置，将这一段追加到当前片段。',view,
      '从黄色位置起，数字和方括号会结束字母段。','c'+(end-1),()=>{s.cur+=text.slice(s.i,end);s.i=end;});
  });

  define([739,84,239],(input,s,id)=>{
    const hot=id===739,hist=id===84,k=input.k;
    const a=hot?input.temperatures:hist?[...input.heights,0]:input.nums;
    s.i??=0;s.q??=[];s.out??=hot?a.map(()=>null):[];s.best??=0;
    const {i,q}=s,x=a[i],top=q.at(-1),head=q[0],start=id===239?Math.max(0,Math.min(i,a.length-1)-k+1):0;
    const finished=i===a.length, answering=s.popped!==undefined;
    const band=finished?s.winner:answering?{l:(top??-1)+1,r:i,h:a[s.popped]}:null;
    const bar=v=>Math.round(110*v/Math.max(...a,1));
    const outline=hist&&band?'<i style="left:'+100*band.l/a.length+'%;width:'+100*(band.r-band.l)/a.length+
      '%;height:'+bar(band.h)+'px"></i>':'';
    const plot=hist?'<div class="ps-scroll"><div class="ps-bars" style="--count:'+a.length+'">'+a.map((h,j)=>
      '<div style="--bar:'+bar(h)+'px">'+btn(h,answering?null:'a'+j,i===j?'now':q.includes(j)?'hit':'')+
      '<small>'+(j===a.length-1?'哨':j)+'</small></div>').join('')+outline+'</div></div>':
      strip(a,(_,j)=>answering?null:'a'+j,(_,j)=>i===j||s.popped===j?'now':hot?q.includes(j)?'hit':'':j>=start&&j<i?'hit':'');
    const output=hot?strip(s.out.map(v=>v??(finished?0:'·')),()=>null,(_,j)=>j===s.popped?'now':s.out[j]!=null?'hit':''):
      s.out.length?chips(s.out):label('窗口还未填满');
    const align=v=>hot?'<div class="ps-temps">'+v+'</div>':v;
    const html=align(plot)+label(hot||hist?'单调栈 · 右端为栈顶':'窗口宽 '+k+' · 左端为队首，右端为队尾')+
      deck(q.map(j=>btn('#'+j+' · '+a[j],answering?null:'q'+j)))+(hist?math('最大面积 '+s.best):
        label(hot?'等待天数 · 与原温度下标一一对应':'每个窗口的最大值')+align(output));
    if(i===a.length)return done(html,hot?'未遇到更暖日的位置保留 0。':hist?'零高哨兵让所有正高度都已结算。':'每个完整窗口写入一个队首值。');
    if(s.popped!==undefined){
      const j=s.popped, left=top??-1;
      const hint=hot?'等待天数是今天的下标减去被弹出那天的下标。':'高度为 '+a[j]+'，左侧界标 '+left+' 和右侧界标 '+i+' 都不计入宽度。';
      return number('结算下标 '+j,hot?'写入这一天需要等待的天数。':'算出该柱在本轮结算的矩形面积。',html+label('刚弹出 #'+j+' · '+a[j]),hint,
        hot?i-j:a[j]*(i-left-1),v=>{
          if(hot)s.out[j]=v;
          else if(v>s.best){s.best=v;s.winner=band;}
          delete s.popped;
        });
    }
    if(s.inserted) {
      const expired=head<start;
      const hint='队列中 # 后面是下标，右边是值。先检查队首下标有没有小于 '+start+'，再看它的值。';
      return move('检查窗口 ['+start+', '+i+']','队首过期就点它移除。若仍在窗口内，保留队首，在下方填窗口最大值。',
        html+entry('本窗口最大值',true),hint,expired?'q'+head:a[head],v=>{
          if(expired){
            if(v!=='q'+head)return '队首下标 '+head+' 小于窗口左端 '+start+'。先点掉它，否则可能读到旧窗口的最大值。';
            q.shift();return;
          }
          if(v.startsWith('q'))return '下标 '+head+' 还在窗口内。这个候选在下一轮可能仍有用，读取它的值即可。';
          if(v.startsWith('a'))return '新元素已经入队了。现在检查下方队首的下标和值。';
          if(+v!==a[head])return '候选值从左往右严格递减。填队首的值，注意区分数值和 # 后的下标。';
          s.out.push(a[head]);s.i++;delete s.inserted;
        });
    }
    const pop=q.length&&(hot?a[top]<x:hist?a[top]>x:a[top]<=x);
    const task=hot?'若今天比栈顶那天更暖，点下方栈顶结算，否则点黄色温度入栈。':
      hist?'若当前柱矮于栈顶，点下方栈顶结算面积，否则点黄色柱入栈。':
      '若队尾值不大于新值，点下方队尾移除它，否则点黄色格入队。';
    const why=!q.length?'结构为空，加入当前项。':hot?'只有今天比栈顶那天更暖时才弹栈。':hist?'弹出严格高于当前柱的栈顶，等高可以保留。':'不大于新值的队尾会更早过期，先把它移走。';
    return place('扫描下标 '+i,task,html,why,pop?'q'+top:'a'+i,()=>{
      if(pop){const j=q.pop();if(hot||hist)s.popped=j;}
      else {q.push(i);if(id===239&&i>=k-1)s.inserted=true;else s.i++;}
    });
  });

  define([208],({ops},s)=>{
    s.i??=0;s.path??='';s.words??=[];s.nodes??=[''];s.out??=[];
    const op=ops[s.i],[name,word]=op||[],insert=name==='insert';
    const typing=insert&&s.anchored&&s.path!==word;
    function branch(prefix) {
      const next=s.nodes.filter(w=>w.length===prefix.length+1&&w.startsWith(prefix));
      const text=(prefix.at(-1)||'根')+(s.words.includes(prefix)?' ✓':'');
      const tone=prefix===s.path?'now':s.path.startsWith(prefix)?'hit':'';
      const node=btn(text,typing||!op?null:'n'+prefix,tone).replace('<button ','<button aria-label="'+(prefix?'路径 '+lab.practiceKit.esc(prefix):'根节点')+'" ');
      return '<li>'+node+(next.length?'<ul>'+next.map(branch).join('')+'</ul>':'')+'</li>';
    }
    const html=(op?opTitle(s.i,op):'')+label('沿连线读取前缀 · ✓ 单词终点')+
      '<div class="ps-trie'+(s.nodes.length>6?' ps-vertical':'')+'"><ul>'+branch('')+'</ul></div>'+
      (op?label('当前位置 · '+(s.path||'根')):'')+replies(s.out);
    const advance=()=>{s.i++;s.path='';s.anchored=false;};
    if(!op)return done(html,'查找完整单词需要终止标记，前缀查找只看路径。');
    if(insert&&!s.anchored){
      const common=s.nodes.filter(prefix=>word.startsWith(prefix)).reduce((x,y)=>x.length>y.length?x:y);
      return move('找可复用的最长前缀','插入 '+word+'。从根往下读，点击已有路径能匹配到的最深节点。首字母就不同则点根。',
        html,'已有的开头可以共用。即使某个节点有 ✓，也能继续往下找。','n'+common,v=>{
          const prefix=v.slice(1);
          if(!word.startsWith(prefix))return '这条路径读出来是 '+prefix+'，与 '+word+' 的开头不同。';
          if(prefix!==common)return '还可以沿字母 '+word[prefix.length]+' 继续走，重复建边会浪费空间。';
          s.path=common;s.anchored=true;
        });
    }
    if(s.path===word){
      if(insert)return place('写入结束标记','点击完整单词对应的节点写入 ✓。',html,'只在本次插入的路径末端写入标志。','n'+word,()=>{
        if(!s.words.includes(word))s.words.push(word);advance();
      });
      const exists=name==='startsWith'||s.words.includes(word);
      return number('记录查询','存在写 1，不存在写 0。',html,name==='startsWith'?'路径完整，前缀存在。':'search 还要求节点有结束标记。',Number(exists),()=>{
        s.out.push(exists);advance();
      });
    }
    const c=word[s.path.length], next=s.path+c, known=s.nodes.includes(next);
    if(insert)return move('补全新分支','输入 '+word+' 尚未在树上的剩余字母，每个字母会生成一个新节点。',html+entry('只填尚缺的部分'),
      '已复用开头的 '+s.path.length+' 个字母，从第 '+(s.path.length+1)+' 个开始填写。',word.slice(s.path.length),key=>{
        if(s.path+key!==word)return '拼起来是 '+s.path+key+'，与 '+word+' 不同。已有的前缀不用重写。';
        for(const letter of key){s.path+=letter;s.nodes.push(s.path);}
      });
    return place('寻找子节点','从当前节点往下一层，点击匹配的子节点。找不到就报告路径中断。',html+btn('报告路径中断','missing'),
      known?'当前前缀后面要紧跟字母 '+c+'。':'没有对应分支，查询应提前结束。',known?'n'+next:'missing',()=>{
        if(known)s.path=next;
        else {s.out.push(false);advance();}
      });
  });

  // 学生任选基准，再逐项挑出小于基准的元素，交换到 store。
  define([215],({nums,k},s)=>{
    s.a??=nums.slice();s.l??=0;s.r??=nums.length-1;
    const {a,l,r}=s,target=a.length-k;
    const html=math('第 '+k+' 大 · 目标下标 '+target+' · 区间 ['+l+', '+r+']')+
      strip(a,(_,i)=>String(i),(_,i)=>i<l||i>r?'muted':i===s.p?'now':i<s.store?'hit':'',
        (_,i)=>i+(i===s.p?' 基准':i===s.store?' 写入':''));
    if(s.done)return done(html+math('结果 '+a[target]),'基准已落在目标下标。');
    if(s.p===undefined)return move('选择基准','在待查范围内任选一个数作为基准，将它换到右端。',html,
      '基准可自由选择，尝试选择接近中位数的元素。',(l+r)>>1,key=>{
        const p=Number(key);
        if(!Number.isInteger(p)||p<l||p>r)return '这个下标不在本轮范围内。';
        exchange(a,p,r);s.p=r;s.store=l;
      });
    const next=range(s.store,r-1).find(i=>a[i]<a[r]);
    const why=next===undefined?'从写入位置到基准前没有比 '+a[r]+' 更小的值了，点击黄色基准归位。':
      '绿色区域已处理。从下标 '+s.store+' 向右找首个严格小于 '+a[r]+' 的数，相等的数留在右侧。';
    return place('划分小于区','点选尚未处理区域里首个小于基准的值，换到写入位置。没有时点击基准归位。',html,why,next??r,()=>{
      if(next!==undefined) {exchange(a,s.store++,next);return;}
      exchange(a,s.store,r);
      if(s.store===target){s.done=true;s.p=target;return;}
      if(s.store<target)s.l=s.store+1;else s.r=s.store-1;
      delete s.p;delete s.store;
    });
  });

  // 按完整二叉树的位置摆放节点，最后一层不因缺少右孩子而移位。
  function heapView(a,key,format=String,active=-1) {
    if(!a.length)return label('空堆');
    const levels=Math.floor(Math.log2(a.length))+1;
    const width=2**(levels-1)*(key==='h'?88:55),height=levels*65;
    const points=a.map((_,i)=>{
      const depth=Math.floor(Math.log2(i+1)),slots=2**depth;
      return {x:100*(i+1.5-slots)/slots,y:depth*65+32};
    });
    const edges=points.map(({x,y},i)=>{
      if(!i)return '';
      const parent=points[(i-1)>>1];
      return '<line x1="'+parent.x+'%" y1="'+parent.y+'" x2="'+x+'%" y2="'+y+'"/>';
    }).join('');
    const nodes=points.map(({x,y},i)=>'<div style="left:'+x+'%;top:'+y+'px">'+
      btn(format(a[i]),key+i,i===active?'now':i===0?'hit':'')+'</div>').join('');
    return '<div class="ps-tree-wrap"><div class="ps-tree" style="width:'+width+'px;height:'+height+'px">'+
      '<svg aria-hidden="true">'+edges+'</svg>'+nodes+'</div></div>';
  }
  function smallerChild(a,i,less) {
    const left=2*i+1,right=left+1;
    if(left>=a.length)return;
    const child=right<a.length&&less(a[right],a[left])?right:left;
    return less(a[child],a[i])?child:undefined;
  }
  define([347],({nums,k},s)=>{
    const freq=new Map();
    for(const x of nums)freq.set(x,(freq.get(x)||0)+1);
    const keys=[...freq.keys()],less=(a,b)=>freq.get(a)===freq.get(b)?a<b:freq.get(a)<freq.get(b);
    s.i??=0;s.heap??=[];
    const h=s.heap,format=v=>v+' × '+freq.get(v);
    const html=label('按首次出现顺序入堆 · 数值 × 次数')+
      strip(keys.map(format),(_,i)=>'v'+i,(_,i)=>i<s.i?'muted':'')+
      label('小顶堆 · 当前 '+h.length+' / '+k+' · 每层从左到右填充')+heapView(h,'h',format,s.pos);
    const settle=()=>{
      const i=s.pos;
      if(s.rising&&i>0&&less(h[i],h[(i-1)>>1]))return (i-1)>>1;
      if(!s.rising)return smallerChild(h,i,less);
    };
    if(s.pos!==undefined){
      const to=settle();
      return place(s.rising?'上浮':'下沉','点击与黄色节点交换的节点，恢复最小堆。',html,
        (s.rising?'新节点比父节点小时，先与父节点交换。':'选择更小的子节点交换。')+'先比次数，同频时数值小的优先。','h'+to,()=>{
          exchange(h,s.pos,to);s.pos=to;
          if(settle()===undefined)delete s.pos;
        });
    }
    if(h.length>k)return place('移出最低频项','已超出容量，点击堆中应该淘汰的节点。',html,
      '最小堆根的频次最小。弹出后把最末节点补到根。','h0',()=>{
        h[0]=h.pop();s.pos=0;s.rising=false;
        if(settle()===undefined)delete s.pos;
      });
    if(s.i===keys.length)return done(html+math('保留 '+h.join('、')),'剩余节点恰好是频次最高的 k 项。');
    return place('添加频次记录','点上排首个尚未处理的格子入堆。每格左边是数值，右边是出现次数。',html,
      '按首次出现顺序处理，灰色表示已处理。','v'+s.i,()=>{
        s.pos=h.push(keys[s.i++])-1;s.rising=true;
        if(settle()===undefined)delete s.pos;
      });
  });

  // 双堆的手动步骤是放置、迁移堆顶和读取中位数。堆内的上浮下沉自动完成。
  function put(a,v,less){
    let i=a.push(v)-1;
    while(i>0&&less(a[i],a[(i-1)>>1])) {
      const p=(i-1)>>1;
      exchange(a,i,p);i=p;
    }
  }
  function take(a,less){
    const root=a[0],end=a.pop();
    if(a.length) {
      a[0]=end;
      let i=0,c;
      while((c=smallerChild(a,i,less))!==undefined){exchange(a,i,c);i=c;}
    }
    return root;
  }
  define([295],({ops},s)=>{
    s.i??=0;s.low??=[];s.high??=[];s.out??=[];
    const {low,high}=s,op=ops[s.i],less=(a,b)=>a<b,more=(a,b)=>a>b;
    const add=op?.[0]==='addNum',x=op?.[1];
    const side=(a,name,key)=>panel(name+' · '+a.length,heapView(a,key)+(add&&!s.pending?btn((key==='l'?'左堆放入 ':'右堆放入 ')+x,key):''));
    const html=(op?opTitle(s.i,op):'')+label('左堆顶是较小组的最大值，右堆顶是较大组的最小值。')+
      bins(side(low,'左侧大顶堆','l'),side(high,'右侧小顶堆','r'))+replies(s.out);
    if(!op)return done(html,'每次查询只需要读取堆顶。');
    if(!add) {
      const odd=low.length>high.length;
      return number('读取中位数','根据堆顶和两侧大小，写出中位数。',html,
        odd?'左边多出一个数，直接读取左堆顶。':'两边等长，取两堆顶的平均值。',odd?low[0]:(low[0]+high[0])/2,
        value=>{s.out.push(value);s.i++;});
    }
    if(s.pending){
      const left=low.length>high.length;
      return place('重平衡','点击要迁移到另一边的堆顶，恢复左边与右边等长或多一项。',html,
        left?'从左组拿走最大的数。':'从右组拿走最小的数。',left?'l0':'r0',()=>{
          if(left)put(high,take(low,more),less);
          else put(low,take(high,less),more);
          delete s.pending;s.i++;
        });
    }
    const fitsLeft=!high.length||x<=high[0], fitsRight=!low.length||x>=low[0];
    return move('放入新数','选择一个堆放入 '+x+'，让左边所有数都不大于右边。堆内会自动调整。',html,
      '若新数在两个堆顶之间，两边都可以接收。',fitsLeft?'l':'r',key=>{
        if(key!=='l'&&key!=='r')return '使用堆下方的放入按钮。';
        if(key==='l'&&!fitsLeft)return x+' 大于右堆最小值，放进左边会打乱分界。';
        if(key==='r'&&!fitsRight)return x+' 小于左堆最大值，放进右边会打乱分界。';
        if(key==='l')put(low,x,more);else put(high,x,less);
        if(low.length<high.length||low.length>high.length+1)s.pending=true;
        else s.i++;
      });
  });

  // 解释刚刚发生的状态变化，不预告下一步要点的位置。
  const {guide}=lab.practiceKit;
  function bisect(id) {
    return ({nums:a,target:t},b,s)=>{
      const lower=id===35||id===34;
      if(s.end) {
        if(!a.length)return '空数组没有下标，两个端点都记作 −1。';
        if(id===153)return '边界在下标 '+s.l+' 重合。每轮都保留最小值，因此答案是 '+a[s.l]+'。';
        if(id===33)return b.l>b.r?'L 已超过 R，候选为空，目标 '+t+' 不存在。':'下标 '+b.mid+' 的值正好是 '+t+'，无需再缩小范围。';
        if(id===35)return '下标 '+s.l+' 前有 '+s.l+' 个数严格小于 '+t+'。'+
          (s.l===a.length?'目标比所有数都大，只能接在末尾。':a[s.l]===t?'此处已是目标值。':'放在 '+a[s.l]+' 前仍然有序。');
        if(s.first!==undefined)return '从 '+s.first+' 到 '+(s.l-1)+' 都等于 '+t+'，右边界 '+s.l+' 刚好在这一段之外。';
        return '第一个不小于 '+t+' 的位置'+(s.l===a.length?'已在数组末尾之外。':'存放的是 '+a[s.l]+'，比目标大。')+'目标不存在。';
      }
      if(s.first!==undefined&&b.first===undefined)return '下标 '+s.first+' 是首个 '+t+'。重新二分时把等于目标的项也划到左侧，越过所有重复值。';
      if(s.mid!==undefined)return '取 ('+b.l+' + '+b.r+') ÷ 2 的整数部分 '+s.mid+'，读到 '+a[s.mid]+'。'+
        (lower?'右界本身不参与查找。':'两端都是候选。');
      const x=a[b.mid],leftMoved=s.l!==b.l;
      const change=leftMoved?'L 从 '+b.l+' 移到 '+s.l+'。':'R 从 '+b.r+' 移到 '+s.r+'。';
      if(lower) {
        const rel=x<t?' < ':x>t?' > ':' = ';
        return x+rel+t+'，'+(leftMoved?'中点及其左侧都不符合这次查找条件。':'中点符合条件，记录为右界，再找有没有更早的位置。')+change;
      }
      if(id===153)return x+(leftMoved?' > ':' < ')+a[b.r]+'，'+
        (leftMoved?'从中点到右端出现下降，最小值在中点右边。':'中点至右端递增，保留中点即可。')+change;
      const left=a[b.l]<=x;
      const segment=left?'['+a[b.l]+', '+x+')':'('+x+', '+a[b.r]+']';
      return (left?'左':'右')+'半有序，目标 '+t+(left!==leftMoved?' 在 ':' 不在 ')+segment+' 内。'+change;
    };
  }
  guide(35,'在升序数组中找插入位置，让左边都小于目标。',bisect(35),
    '目标大于全部元素时，为什么返回数组长度？','下标从 0 开始。长度 n 对应第 n 个元素之后的空位，插在这里才不打乱顺序。');
  guide(34,'用两次二分找出所有目标值占据的首尾下标。',bisect(34),
    '两次二分都完成后，怎样快速算出目标出现次数？','第一个大于目标的位置减去第一个不小于目标的位置，差值就是这一段的长度。');
  guide(33,'数组在一处旋转过。借助仍有序的半段找到目标下标。',bisect(33),
    '若允许重复值，左右端和中点都等于 2，能断定哪边有序吗？','不能。比如 2,3,2,2,2 和 2,2,2,3,2 的下降位置分居两侧。');
  guide(153,'找旋转数组的最小值，用中点与右端的大小定位下降处。',bisect(153),
    '若当前区间左端值小于右端值，能否提前结束？','能。元素互异，跨过旋转断点时左端一定更大。这里没有断点，左端就是最小值。');
  guide(4,'给两个有序数组各切一刀，不合并也能找出中位数。',({nums1,nums2},b,s)=>{
    const [a,c]=nums1.length<=nums2.length?[nums1,nums2]:[nums2,nums1];
    if(s.end!==undefined){
      const left=Math.max(a[s.i-1]??-Infinity,c[s.j-1]??-Infinity),right=Math.min(a[s.i]??Infinity,c[s.j]??Infinity);
      return (a.length+c.length)%2?'左侧比右侧多一项，其最大值 '+left+' 正好排在中间。':
        '两侧等长，左侧最大值 '+left+' 与右侧最小值 '+right+' 的平均数为 '+s.end+'。';
    }
    if(s.j!==undefined)return '共取 '+s.i+' + '+s.j+' = '+(s.i+s.j)+' 项。两排内部已经排好序，只需交叉比较两边界上的数。';
    if(b.j===undefined)return '上排取 '+s.i+' 项。切口按个数编号，0 表示全留在右边，'+a.length+' 表示全取。';
    return (s.i<b.i?a[b.i-1]+' > '+c[b.j]+'，上排左侧取多了。':c[b.j-1]+' > '+a[b.i]+'，上排左侧取少了。')+
      '范围收至 ['+s.l+', '+s.r+']，新切口为 '+s.i+'。';
  },'如果上排为空，两个切口怎么取？','上排只能取 0 个，左半部分全由下排提供。空侧不限制交叉比较。');

  guide(287,'把数值当作下一跳下标，沿环路找出重复数。',({nums:a},b,s)=>{
    if(s.done)return '两指针同到下标 '+s.slow+'。环外和环内都有节点指向这里，所以这个下标就是重复的值。';
    if(b.meet)return '慢指针回到 nums[0] = '+a[0]+'。从起点和相遇点到入口的距离相差整圈，同速前进会在那里重合。';
    const slow=b.step===0,from=slow?b.slow:b.fast;
    return (slow?'慢':'快')+'指针在下标 '+from+'，读取 '+a[from]+' 后跳到下标 '+a[from]+'。'+
      (s.meet?'整轮结束时相遇，说明已在环内，相遇点未必就是入口。':s.step?'这一轮还没走完，暂不判断相遇。':'这一轮两指针位置不同。');
  },'为什么从下标 0 出发不会回到 0？','数组值只可能是 1 到 n。没有一条边指向 0，起点一定在环外。');
  guide(75,'只扫描一次，把红、白、蓝分别放到左侧、中间和右侧。',(_,b,s)=>{
    const v=b.a[b.i];
    if(v===0)return '红色归到下标 '+b.l+'。'+(b.i===b.l?'两指针重合，无需换回元素。':'换回来的一定是白色。')+'L 和 i 可以一起前进。';
    if(v===1)return '下标 '+b.i+' 的白色紧邻已分类中段，把 i 移到 '+s.i+' 就扩展了白区。';
    return '蓝色归到下标 '+b.r+'。'+(b.i===b.r?'这是最后一格，分类结束。':'换回 '+s.a[b.i]+' 尚未检查，所以 i 仍在 '+s.i+'。');
  },'白区为空时读到红色，为什么可以和自己交换？','白区为空意味着 L 与 i 重合。红色已在新红区的末端，两根指针都能前进。');
  guide(31,'用同一批数排出刚好更大的序列，已最大时回到最小。',(_,b,s,key)=>{
    if(key==='wrap')return '从右往左找不到上升对，当前已是最大排列。反转全部 '+b.a.length+' 项即可回到最小排列。';
    if(s.p!==undefined)return b.a[s.p]+' < '+b.a[s.p+1]+'。它右侧已按非递增顺序排列，只重排右侧无法变大。';
    if(b.p!==undefined)return '把 '+b.a[b.p]+' 换成 '+b.a[key]+'，这是后缀里严格更大的最小值。保留左边前缀，增幅才最小。';
    if(s.left!==undefined)return '暂时选中下标 '+s.left+' 的 '+s.a[s.left]+'，它将换到后缀的对称位置。';
    return '交换 '+b.a[b.l]+' 和 '+b.a[b.r]+' 后，两端已经归位。'+(s.l<s.r?'只需继续处理内部。':'后缀已按非递减顺序排好。');
  },'对 1,3,2,2，为什么要取最右边的 2 与 1 交换？','这样后缀变为 3,2,1，仍然非递增，一次反转就能变成最小后缀。');
  guide(169,'每次抵消两张不同的票，找出占比超过一半的值。',({nums:a},b,s)=>{
    if(s.done)return '剩余 '+s.pool.length+' 票全是 '+a[s.pool[0]]+'。多数票不可能被抵消光，所以它就是答案。';
    if(s.first!==undefined)return '暂取下标 '+s.first+' 的票 '+a[s.first]+'。必须再找一张不同的票，才不会同时去掉两张多数票。';
    return '抵消 '+s.pairs.at(-1)+'，总票数从 '+b.pool.length+' 减到 '+s.pool.length+'。多数票最多损失一张，仍然过半。';
  },'如果题目不保证有严格多数，最后剩一个数就能返回吗？','不能。还要重新统计这个候选在原数组中的次数，确认严格超过总数的一半。');
  guide(136,'把每个数逐位异或，让出现两次的数互相抵消。',({nums:a},b,s,key)=>{
    const x=a[b.i];
    if(key==='put')return b.value+' ⊕ '+x+' = '+s.value+'。以后再遇到 '+x+'，同样的位会再次翻转，抵消本次影响。';
    const mask=128>>Number(key),lhs=Number(!!(b.value&mask)),rhs=Number(!!(x&mask)),now=Number(!!(s.work&mask));
    return '左起第 '+(Number(key)+1)+' 位，'+lhs+' ⊕ '+rhs+' = '+(lhs^rhs)+'。'+
      (now===(lhs^rhs)?'当前位符合规则。':'现在是 '+now+'，写回前还要再翻一次。');
  },'把输入顺序打乱会改变结果吗？','不会。每一位最终只取决于该位为 1 的数有奇数个还是偶数个。');

  guide(20,'按从内到外的顺序配对括号，检查整串是否有效。',({s:text},b,s)=>{
    const x=text[b.i],j=b.stack.at(-1);
    if(s.failed)return !x?'已经读完，仍有 '+s.stack.length+' 个未配对的左括号。':
      '下标 '+b.i+' 的 '+x+(j===undefined?' 前面没有可用的左括号。':' 与栈顶 '+text[j]+' 类型不同，跳过它会产生交叉。');
    if(s.stack.length>b.stack.length)return '下标 '+b.i+' 的 '+x+' 打开了新的一层，必须先关掉这一层，才能继续匹配外层。';
    return '下标 '+j+' 的 '+text[j]+' 与下标 '+b.i+' 的 '+x+' 配对。'+
      (s.stack.length?'栈顶重新露出外层 '+text[s.stack.at(-1)]+'。':'目前读过的括号已全部配对。');
  },'为什么 ([)] 的两种括号数量都相同，仍不合法？','读到 ) 时最内层 [ 还没关闭。若越过它去找 (，两对括号就会交叉。');
  guide(155,'维护两个栈，让栈顶和当前最小值都能直接读取。',({ops},b,s)=>{
    const [op]=ops[b.i], min=b.mins.at(-1);
    if(s.out.length>b.out.length)return (op==='top'?'数据栈':'最小值栈')+'顶是 '+s.out.at(-1)+'。读取没有删除任何值，数据栈仍有 '+s.main.length+' 项。';
    if(s.pending!==undefined)return '数据栈'+(op==='push'?'压入 ':'弹出 ')+s.pending+'。'+
      (min===undefined?'辅助栈还没有记录。':'比较这个值和操作前的最小值 '+min+'，判断最小值记录是否受影响。');
    if(b.mins.length===s.mins.length)return b.pending+' 大于最小值 '+min+'，保留原来的最小值记录。';
    if(op==='push')return (min===undefined?'第一项就是最小值。':b.pending===min?'相同最小值也要留一份，避免弹出时丢失。':'新值小于 '+min+'，旧记录仍要保留。')+'现在最小值为 '+s.mins.at(-1)+'。';
    return '移除了最小值 '+min+' 的一份记录，'+(s.mins.length?'露出的最小值是 '+s.mins.at(-1)+'。':'两个栈现在都为空。');
  },'依次压入 4、1、3，连续弹出两次后为什么还能立刻读到 4？','压入 1 时保留了下面的 4。弹出 3 不影响最小值栈，弹出 1 后直接露出 4。');
  guide(394,'用栈保存外层内容，从最内层开始展开重复的字符串。',({s:text},b,s)=>{
    if(b.repeat){
      const [prefix,times]=b.stack.at(-1);
      return '前缀只接一次。长度 '+prefix.length+' + '+b.cur.length+' × '+times+' = '+s.cur.length+'，得到外层可继续拼接的片段。';
    }
    if(s.repeat)return '下标 '+b.i+' 的 ] 关闭最内层。取最近保存的倍数 '+b.stack.at(-1)[1]+'，只作用于这层收集的字符。';
    if(s.stack.length>b.stack.length)return '把 '+b.cur.length+' 个前缀字符与倍数 '+s.stack.at(-1)[1]+' 一起保存，内层从空串开始，外层就不会被重复。';
    return '从下标 '+b.i+' 读到 '+(s.i-1)+'，普通字母 '+text.slice(b.i,s.i)+' 按原顺序追加，当前长度变成 '+s.cur.length+'。';
  },'2[a3[b]] 里的 b 一共出现几次？','内层生成 3 个 b，和 a 一起被外层重复两次，因此有 6 个 b。');
  guide(739,'为每一天找第一个更暖的日子，用下标差计算等待天数。',({temperatures:a},b,s)=>{
    if(b.popped!==undefined)return '从下标 '+b.popped+' 等到 '+b.i+'，相差 '+(b.i-b.popped)+' 天。今天还可能让更早的日期结束等待。';
    if(s.popped!==undefined)return '今天 '+a[b.i]+' 高于栈顶那天的 '+a[s.popped]+'。之前都没遇到更高温，今天是第一次。';
    return '下标 '+b.i+' 的 '+a[b.i]+' 入栈。'+
      (s.i===a.length?'输入已结束，栈内 '+s.q.length+' 天都没有更暖日，保留 0。':'它还没等到更暖日，保留下标才能计算等待时长。');
  },'70、68、71 三天中，最后一天能让几天结束等待？','两天。先结算 68，再结算 70，等待天数分别是 1 和 2。');
  guide(84,'找连续柱子能围出的最大矩形，按最矮柱确定高度。',({heights},b,s)=>{
    const a=[...heights,0];
    if(b.popped!==undefined){
      const h=a[b.popped],width=b.i-(b.q.at(-1)??-1)-1;
      return '宽 '+width+' × 高 '+h+' = '+width*h+'。'+(s.best>b.best?'超过原纪录 '+b.best+'，更新最大面积。':'未超过当前最大面积 '+b.best+'。');
    }
    if(s.popped!==undefined)return '当前高度 '+a[b.i]+' 小于 '+a[s.popped]+'，后者无法延伸到这里。弹出后再看新栈顶，确定左侧范围。';
    return b.i===heights.length?'末尾补入 0，让所有正高度都能完成结算。':'柱 '+b.i+' 高 '+a[b.i]+'，前面的栈顶不比它高，暂时保留这些柱子向右延伸的机会。';
  },'高度为 2、2、2 的三根柱子，为什么逐个弹出仍能得到面积 6？','相同高度依次入栈。末尾弹出时，最左边那根最后出栈，此时可以覆盖全部三列。');
  guide(239,'找每个定长窗口的最大值。队尾移除比新值小或相等的数，队首移除过期项。',({nums:a,k},b,s)=>{
    const front=b.q[0],tail=b.q.at(-1);
    if(b.inserted)return s.out.length>b.out.length?
      '下标 '+front+' 仍在窗口 ['+(b.i-k+1)+', '+b.i+']，队首值 '+a[front]+' 就是本窗最大值。':
      '窗口已经从下标 '+(b.i-k+1)+' 开始，队首 '+front+' 已经过期，再大也不能参与。';
    if(s.q.length<b.q.length)return '下标 '+tail+' 的 '+a[tail]+' 不大于新值 '+a[b.i]+'，还会更早离开窗口，可以从队尾移除。';
    return '把下标 '+b.i+' 放到队尾，候选值仍从大到小排列。'+(s.inserted?'读取前还需检查队首是否在本窗内。':'还差 '+(k-b.i-1)+' 项才满一个窗口。');
  },'队里为何保存下标，仅保存最大值够吗？','需要下标判断候选是否过期。最大值离开时，还需要知道剩余候选中谁最大。');
  guide(208,'让单词共用相同开头的路径，用终点标记区分完整单词。',({ops},b,s)=>{
    const [op,word]=ops[b.i];
    if(op==='insert'&&!b.anchored)return (s.path?'已有路径 '+s.path+' 可复用。':'还没有相同的开头，从根开始。')+'需要新建 '+(word.length-s.path.length)+' 个节点。';
    if(s.i===b.i)return s.nodes.length>b.nodes.length?'只为 '+word.slice(b.path.length)+' 新建了 '+(s.nodes.length-b.nodes.length)+' 个节点。路径已完整，还要标记单词终点。':
      '已有前缀 '+s.path+'，沿这条边继续走，无需重复创建节点。';
    if(op==='insert')return '在 '+word+' 末尾写入 ✓，这样即使它后面还有其他字母，也能单独识别这个词。';
    if(b.path!==word)return '前缀 '+(b.path||'根')+' 下缺少 '+word[b.path.length]+'，路径已经中断，所以查询失败。';
    return op==='startsWith'?'已沿树走完 '+word+'，查前缀不要求终点标记。':
      '完整路径 '+word+(s.out.at(-1)?' 有 ✓，对应一个已插入的单词。':' 没有 ✓，目前只能确认它是前缀。');
  },'先插入 cat，再插入 car，第二次需要新建几个节点？','只需新建 r。根到 c、a 的路径可以共用，t 和 r 各自记录一个单词终点。');
  guide(215,'用一个基准划分数组，只继续处理包含第 k 大的那一侧。',({nums,k},b,s,key)=>{
    const target=nums.length-k;
    if(b.p===undefined)return '选 '+b.a[key]+' 作基准，先移到右端 '+b.r+'。升序下标从 0 开始，第 '+k+' 大在 '+target+'。';
    if(Number(key)!==b.r)return b.a[key]+' 小于基准 '+b.a[b.p]+'，放到下标 '+b.store+'。左边已收集 '+(s.store-b.l)+' 个严格更小的数。';
    return '基准 '+b.a[b.p]+' 落在下标 '+b.store+'。'+(s.done?'恰好命中目标，其他元素无需排序。':'目标下标 '+target+' 在它'+(target<b.store?'左':'右')+'边，只需继续处理 ['+s.l+', '+s.r+']。');
  },'如果数组全是相同的数，每次把严格更小的放左边，会有什么影响？','每轮左侧都为空，基准只能排除一个位置，最坏需要二次方级别的比较。');
  guide(347,'维护最多 k 个高频候选，让出现次数最少的先出堆。',({nums,k},b,s,key)=>{
    const frequency=v=>nums.filter(x=>x===v).length;
    if(b.pos!==undefined){
      const x=b.heap[b.pos],y=b.heap[Number(key.slice(1))];
      return x+' 出现 '+frequency(x)+' 次，'+y+' 出现 '+frequency(y)+' 次。'+
        (frequency(x)===frequency(y)?'次数相同时按数值排序，':'按次数排序，')+'把 '+(b.rising?x:y)+' 换到更靠近堆顶的位置。';
    }
    if(s.heap.length<b.heap.length)return '堆顶 '+b.heap[0]+' 只出现 '+frequency(b.heap[0])+' 次，先淘汰它恢复容量 '+k+'。末项移到根后再检查顺序。';
    const v=s.heap.at(-1);
    return v+' 出现 '+frequency(v)+' 次。先补到堆底，保持每一层从左到右填满。'+(s.pos!==undefined?'新节点还要上浮。':'现在父节点的优先级都不低于孩子。');
  },'保留下来的 k 个数可以直接按堆的层序当成降序排名吗？','不能。堆只约束父子关系，兄弟之间没有先后保证，排名还要另行排序。');
  guide(295,'较小的一半放左堆，较大的一半放右堆，从堆顶读中位数。',({ops},b,s,key)=>{
    if(s.out.length>b.out.length)return b.low.length===b.high.length?
      '左右各 '+b.low.length+' 项，中间两数为 '+b.low[0]+' 和 '+b.high[0]+'，平均值是 '+s.out.at(-1)+'。':
      '左边多一项。它的最大值 '+b.low[0]+' 恰好落在中间。';
    if(b.pending)return '把 '+(key==='l0'?b.low[0]:b.high[0])+' 移到另一侧，只移动两组交界处的数就能保持大小顺序。现在左 '+s.low.length+'、右 '+s.high.length+'。';
    return '把 '+ops[b.i][1]+' 放入'+(key==='l'?'左':'右')+'堆后，左边所有数都不大于右边。'+
      (s.pending?'目前左 '+s.low.length+'、右 '+s.high.length+'，数量还要调整。':'两边数量也符合要求。');
  },'两个堆顶都为 5，新来一个 5 可以放在哪边？','任意一边都不破坏大小关系，随后根据数量移动堆顶即可。');
})(window.XingtuAlgoLab);
