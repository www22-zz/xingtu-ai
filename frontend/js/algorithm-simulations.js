/* 有界的前端教学推演。官方样例须与服务端验证结果一致，逐行模式始终使用原轨迹。 */
(function (lab) {
  'use strict';
  const { esc } = lab;
  const sims = lab.simulations = {};
  const define = (ids, fields, build) => ids.forEach(id => { sims[id] = { fields, build }; });
  const label = text => '<div class="ls-label">' + esc(text) + '</div>';
  const math = text => '<div class="ls-math">' + esc(text) + '</div>';
  const row = (values, active = -1, marked = [], tags = {}, choices = {}) =>
    '<div class="ls-row">' + values.map((v,i) =>
      '<div class="ls-slot ' + (i === active ? 'now' : marked.includes(i) ? 'hit' : '') + '"><small>' +
      esc(tags[i]) + '</small>' + (choices[i]===undefined?'<b>'+esc(v)+'</b>':pick(v,choices[i]))+
      '<span>' + i + '</span></div>').join('') + '</div>';
  const cells = (a, tone, text = v => v) => '<div class="ls-grid" style="--cols:' + a[0].length + '">' +
    a.map((r,i) => r.map((v,j) => '<span class="' + tone(v,i,j) + '">' + esc(text(v,i,j)) + '</span>').join('')).join('') + '</div>';
  const seq = n => Array.from({ length:n }, (_,i) => i);
  const check = (ok, why) => { if (!ok) throw new Error(why); };
  const integer = (x,lo,hi) => Number.isInteger(x) && x >= lo && x <= hi;
  function list(a, min = 1, max = 12, lo = -99, hi = 99) {
    check(Array.isArray(a) && integer(a.length,min,max) && a.every(x => integer(x,lo,hi)),
      '请填入 ' + min + ' 到 ' + max + ' 个整数，每个数在 ' + lo + ' 到 ' + hi + ' 之间。');
  }
  const pick = (text,answer) => '<button type="button" data-pick="'+esc(answer)+'">'+esc(text)+'</button>';
  const chips = (values,active=-1) => '<div class="ls-map">'+values.map((v,i)=>
    '<b class="'+(i===active?'hit':'')+'">'+esc(v)+'</b>').join('')+'</div>';
  const range = (l,r) => seq(r-l+1).map(i=>l+i);
  // 选项按画板的空间顺序布局，与右侧随机排列的选项共享作答记录。
  function decide(add,title,why,board,prompt,a,b,first,reason) {
    add(title,why,board+'<div class="ls-decide">'+pick(a,a)+pick(b,b)+'</div>',
      [prompt,first?a:b,first?b:a,reason]);
  }
  lab.lessonKit={define,check,list,integer,seq,esc,row,label,math,cells,pick,chips,range,decide};
  const nums = {nums:'数组'};
  const target = {nums:'数组',target:'目标值'};
  define([1], target, ({nums:a,target:t}, add) => {
    list(a,2); check(integer(t,-198,198),'目标值应为 −198 到 198 的整数。');
    const seen = new Map();
    function board(i, j = -1) {
      const pairs = [...seen].map(([v,k]) => '<b class="' + (k === j ? 'hit' : '') + '">' + v + ' → ' + k + '</b>').join('');
      return row(a,i,[j],{[i]:'当前',[j]:'配对'}) + math(j < 0 ? t + ' − ' + a[i] + ' = ?' : a[j] + ' + ' + a[i] + ' = ' + t) +
        label('哈希表  ·  数值 → 下标') + '<div class="ls-map">' + (pairs || '<span>空表</span>') + '</div>';
    }
    for (const [i,x] of a.entries()) {
      const y = t-x;
      const hit = seen.has(y);
      add('查找 ' + x + ' 的搭档', '目标和是 ' + t + '。只在左边已经看过的数里查找。', board(i),
        ['表里能找到补数 ' + y + ' 吗？', hit?'能，配对成功':'不能，记录当前数', hit?'不能，继续查找':'能，配对成功',
          t + ' − ' + x + ' = ' + y + (hit?'，表里记录了它的下标 ' + seen.get(y) + '。':'，表中还没有这个键。')]);
      if (hit) {
        const j = seen.get(y);
        add('找到两个不同的下标', '从表里取出 ' + y + ' 的下标 ' + j + '，再配上当前下标 ' + i + '。', board(i,j));
        return [j,i];
      }
      seen.set(x,i);
      add('写入哈希表', '记录 ' + x + ' 的位置 ' + i + '，后面的数就能与它配对。',board(i));
    }
    return [];
  });

  define([11,42], {height:'每根柱子的高度'}, ({height:h},add,id) => {
    list(h,id===11?2:1,16,0,20);
    const rain = id===42, max = Math.max(1,...h), water = h.map(()=>0);
    let l=0, r=h.length-1, left=0, right=0, ans=0;
    function board(done=false) {
      const bars = h.map((v,i) => {
        const tag = done?'':i===l?'L':i===r?'R':'';
        return '<div class="ls-bar ' + (tag?'edge':'') + '"><small>'+tag+'</small><div><b style="height:'+100*v/max+'%"></b>' +
          (water[i]?'<i style="bottom:'+100*v/max+'%;height:'+100*water[i]/max+'%">+'+water[i]+'</i>':'') +
          '</div><strong>'+v+'</strong></div>';
      }).join('');
      const fill = !rain && !done ? '<div class="ls-fill" style="left:'+100*(l+.5)/h.length+'%;width:'+100*(r-l)/h.length+'%;height:'+100*Math.min(h[l],h[r])/max+'%"></div>':'';
      return '<div class="ls-bars">'+fill+bars+'</div>' + label('柱下数字为高度 · 蓝色为水') +
        math(rain?'左侧最高 '+left+'　累计水量 '+ans+'　右侧最高 '+right:'最大面积 '+ans);
    }
    while(l<r) {
      const isLeft=h[l]<h[r], i=isLeft?l:r, side=isLeft?'左':'右';
      const why=h[l]===h[r]?'两端等高，任选一端都可行。参考解在相等时处理右端。':
        side+'边更低。'+(rain?'另一端足够高，这侧可以按走过的最高墙结算。':'保留短板只会缩小宽度，面积无法增加。');
      const q=['按参考解，接下来处理哪一端？',side+'端',isLeft?'右端':'左端',why];
      if(rain) {
        add('比较两端高度', '左端高 '+h[l]+'，右端高 '+h[r]+'。先找出可以确定水量的一端。',board(),q);
        if(isLeft) left=Math.max(left,h[i]); else right=Math.max(right,h[i]);
        const level=isLeft?left:right;
        water[i]=level-h[i]; ans+=water[i];
        add('结算'+side+'侧第 '+(i+1)+' 根柱子',why+' 水位 '+level+' − 柱高 '+h[i]+' = '+water[i]+'。',board());
      } else {
        const area=(r-l)*Math.min(h[l],h[r]);
        ans=Math.max(ans,area);
        add('测量容器', '宽 '+(r-l)+' × 短板高度 '+Math.min(h[l],h[r])+' = '+area+'。',board(),q);
      }
      if(isLeft) l++; else r--;
    }
    if (rain) add('左右指针相遇', '最后留下的是峰顶，无法再积水。蓝色部分就是各处已经结算的水量。',board(true));
    return ans;
  });

  define([206], {head:'节点值（按原链表顺序）'}, ({head:a},add) => {
    list(a,0,9);
    // 固定节点身份，切断处右边仍是独立的未处理链。
    function chain(i, reversed) {
      const cut = reversed?i+1:i;
      return '<div class="ls-chain">' + (cut?'<em>∅ ←</em>':'') + a.map((x,k)=>{
        const tags = [k===i-1?'prev':'', k===i?'curr':'', k===i+1?'nxt':''].filter(Boolean);
        const arrow=k===a.length-1?(cut===a.length?'':'→ ∅'):k===cut-1?'':k<cut?'←':'→';
        return '<div class="ls-slot '+(k===i?'now':k<cut?'hit':'')+'"><small>'+tags.join(' ')+'</small><b>'+x+'</b><span>#'+k+'</span></div><em>'+arrow+'</em>';
      }).join('') + '</div>' + label('# 表示固定节点编号 · ∅ 为空指针') +
        math('prev = '+(i?'#'+(i-1):'∅')+'　curr = '+(i<a.length?'#'+i:'∅')+'　nxt = '+(i+1<a.length?'#'+(i+1):'∅'));
    }
    if(!a.length) add('空链表', '没有节点可翻转，直接返回空指针。',math('head = ∅'));
    a.forEach((x,i)=>{
      const dest = i?'#'+(i-1):'∅';
      add('保存后继', '先让 nxt 记住原来的后继，再改写节点 #'+i+' 的箭头。',chain(i,false),
        ['把 #'+i+' 的 next 接到哪里？','接到 '+dest,'接到 #'+i,'prev 指向已反转部分的头。接到自己会形成自环。']);
      add('反转一条边','现在 #'+i+' 指向 '+dest+'。再让 prev 接管当前节点，curr 前往保存的后继。',chain(i,true));
    });
    if(a.length) add('交回新表头','curr 已为空。沿 prev 指向的节点向左读，节点没有被复制。',chain(a.length,false));
    return a.slice().reverse();
  });

  define([35],target,({nums:a,target:t},add)=>{
    list(a); check(a.every((v,k)=>!k||v>a[k-1])&&integer(t,-100,100),'数组需严格递增，目标值为 −100 到 100 的整数。');
    let l=0,r=a.length;
    while(l<r) {
      const mid=Math.floor((l+r)/2), less=a[mid]<t;
      const next=less?'左界变为 '+(mid+1):'右界变为 '+mid;
      const reason=a[mid]+(less?' < ':' ≥ ')+t+(less?'，中点及左侧都太小。':'，中点仍可能是插入位置。');
      add('检查左闭右开区间 ['+l+', '+r+')','中点下标 '+mid+'，目标值 '+t+'。绿色表示其余待查位置。',
        row(a,mid,seq(r-l).map(i=>i+l),{[mid]:'中点'})+math(a[mid]+'  ?  '+t),
        ['下一轮怎样收缩？',next,less?'右界变为 '+mid:'左界变为 '+(mid+1),reason]);
      if(less) l=mid+1; else r=mid;
    }
    const out=a.slice(); if(a[l]!==t) out.splice(l,0,t);
    add('区间收缩为空',a[l]===t?'目标已经在这里。':'在这里插入，数组仍保持递增。',row(out,l,[],{[l]:'位置'}));
    return l;
  });

  define([3,20],{s:'字符串'},({s},add,id)=>{
    check(typeof s==='string' && [...s].length<=18,'最多输入 18 个字符。');
    const a=[...s], stack=[], last=new Map(), pairs={')':'(',']':'[','}':'{'};
    let l=0,best=0;
    if(id===20) check(/^[()\[\]{}]+$/.test(s),'请仅输入非空的英文括号序列。');
    if(!a.length) add('空字符串','没有字符可加入窗口，长度为零。',math('∅'));
    for(const [i,x] of a.entries()) {
      if(id===20) {
        const close=!!pairs[x], ok=!close||stack.at(-1)===pairs[x];
        const op=!close?'压栈':ok?'弹出栈顶':'停止匹配';
        const reason=!close?'左括号等待未来匹配。':ok?'栈顶与当前右括号匹配。':'没有对应的栈顶左括号，序列无效。';
        add('读取 '+x,'栈顶放在最右端。',row(a,i)+math('栈底  '+stack.join('  ')+'  ← 栈顶'),
          ['该如何操作？',op,close?'压栈':'弹出栈顶',reason]);
        if(!ok) { add('匹配失败',reason,row(a,i)); return false; }
        if(close) stack.pop(); else stack.push(x);
      } else {
        const prev=last.get(x), move=prev>=l;
        if(move) l=prev+1;
        best=Math.max(best,i-l+1);last.set(x,i);
        add(move?'跳过重复字符':'扩展窗口',move?'上一次的 '+x+' 在下标 '+prev+'，左界移至 '+l+'。':'窗口内尚未出现 '+x+'，左界保持不变。',
          row(a,i,seq(i-l).map(k=>k+l),{[i]:'右端'})+math('当前长度 '+(i-l+1)+'　最长 '+best));
      }
    }
    if(id===3) return best;
    add('检查栈是否为空',stack.length?'还有未配对的左括号。':'所有括号都已配对。',math('栈  ['+stack.join(' ')+']'));
    return !stack.length;
  });

  define([283,53,198], nums, ({nums:a},add,id)=>{
    list(a,1,12,id===198?0:-99);
    const b=a.slice();
    let j=0, best=id===53?a[0]:0, prev=0;
    a.forEach((x,i)=>{
      if(id===283) {
        const k=j;
        if(x!==0) { [b[i],b[j]]=[b[j],b[i]]; j++; }
        add(x===0?'跳过零':'写入下标 '+k,x===0?'待写位置不动，等下一个非零数。':'把 '+x+' 放在前缀末尾，已写入的非零数保持原顺序。',row(b,i,seq(j))+math('下一个待写位置 '+j));
      } else if(id===53) {
        const cur=Math.max(x,x+prev);
        best=Math.max(best,cur);
        add(prev<0?'重新开一段':'累加当前值','比较单独选 '+x+' 与接上前段的 '+(prev+x)+'。',row(a,i)+math('以此结尾 '+cur+'　历史最大 '+best)); prev=cur;
      } else {
        const take=prev+x, skip=best;
        best=Math.max(take,skip);prev=skip;
        add('考虑第 '+(i+1)+' 间','选这间就跳过上一间，否则沿用之前的最优值。',row(a,i,i>1?[i-2]:[])+math('选 '+take+'　不选 '+skip+'　最优 '+best));
      }
    });
    return id===283?b:best;
  });
  define([70],{n:'楼梯阶数'},({n},add)=>{
    check(integer(n,1,12),'阶数须为 1 到 12 的整数。');
    const dp=[1];
    for(let i=1;i<=n;i++){
      dp[i]=i===1?1:dp[i-1]+dp[i-2];
      const bars=seq(n).map(k=>'<div class="'+(k+1===i?'now':k<i-1&&k>=i-3?'hit':'')+'" style="height:'+(32+68*(k+1)/n)+'%"><b>'+ (dp[k+1]??'·')+'</b><small>'+(k+1)+'</small></div>').join('');
      add('走到第 '+i+' 阶', i===1?'只能从地面走一步。':i===2?'可以一步跨两阶，也可以分两次走。这里用 1 表示停在地面的空走法。':'最后一步来自前一阶或前两阶。参考解只需保留这两个数。',
        '<div class="ls-stairs">'+bars+'</div>'+label('上方为走法数 · 下方为阶数')+math(i===1?'1 种走法':dp[i-2]+' + '+dp[i-1]+' = '+dp[i]));
    }
    return dp[n];
  });

  define([322],{coins:'硬币面额',amount:'目标金额'},({coins,amount},add)=>change(coins,amount,add));
  define([279],{n:'目标数'},({n},add)=>{
    check(integer(n,1,24),'目标数须为 1 到 24 的整数。');
    return change(seq(Math.floor(Math.sqrt(n))).map(i=>(i+1)**2),n,add);
  });
  function change(coins,n,add) {
    list(coins,1,6,1,99);check(integer(n,0,24),'目标金额须为 0 到 24 的整数。');
    const dp=[0], view=(i,deps)=>row(seq(n+1).map(j=>j>i?'·':dp[j]===Infinity?'∞':dp[j]),i,deps);
    add('从 0 开始','下标是目标值，格内是最少项数。点表示待算，∞ 表示无法凑出。',view(0,[])+math('可选值　'+coins.join(' / ')));
    for(let i=1;i<=n;i++){
      const deps=coins.filter(c=>c<=i).map(c=>i-c);
      dp[i]=Math.min(...deps.map(j=>dp[j]+1));
      const candidates=deps.map(j=>'dp['+j+'] + 1 = '+(Number.isFinite(dp[j])?dp[j]+1:'∞'));
      add('凑出 '+i,Number.isFinite(dp[i])?'最后选 '+(i-deps.find(j=>dp[j]+1===dp[i]))+' 可以达到最少的 '+dp[i]+' 项。绿色标出可查的前驱。':'所有前驱都不可达，保留 ∞。',
        view(i,deps)+math(candidates.join('　')||'没有不超过目标的可选值'));
    }
    return Number.isFinite(dp[n])?dp[n]:-1;
  }

  function gridOf(grid,hi) {
    check(Array.isArray(grid)&&integer(grid.length,1,8),'请输入 1 到 8 行网格。');
    return grid.map(r=>{
      list(r,1,10,0,hi);
      check(r.length===grid[0].length,'每行的列数应相同。');
      return r.slice();
    });
  }
  const gridField={grid:'网格（每一行为一个数组）'};
  define([200,994],gridField,({grid},add,id)=>{
    const island=id===200, g=gridOf(grid,island?1:2);
    const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
    const view=(front=[])=>cells(g,(v,i,j)=>front.some(([x,y])=>x===i&&y===j)?'now':!v?'sea':v===1?'land':'hit',
      v=>!v?'·':island?(v===1?'陆':v-1):v===1?'鲜':'腐');
    let count=0;
    const find=v=>g.flatMap((r,i)=>r.flatMap((x,j)=>x===v?[[i,j]]:[]));
    if(island) {
      add('从左上开始扫描','点代表水，陆代表未访问的陆地。每发现一座岛，用同一个编号标出它的所有格子。',view());
      function visit(i,j) {
        if(g[i]?.[j]!==1) return;
        g[i][j]=count+1;
        add('标记第 '+count+' 座岛','走到第 '+(i+1)+' 行、第 '+(j+1)+' 列。标记后沿下、上、右、左搜索，遇到水或已访问格就返回。',view([[i,j]])+math('已发现 '+count+' 座岛'));
        dirs.forEach(([di,dj])=>visit(i+di,j+dj));
      }
      for(const [i,j] of find(1)) if(g[i][j]===1){count++;visit(i,j);}
      add('扫描完成','相同编号的格子连成一座岛。',view());
      return count;
    }
    let front=find(2);
    add('同时放入所有腐烂源','点是空格。每分钟，黄色格子把腐烂传播给相邻的新鲜橘子。',view(front));
    while(front.length) {
      const next=[];
      for(const [i,j] of front) for(const [di,dj] of dirs) {
        if(g[i+di]?.[j+dj]===1){g[i+di][j+dj]=2;next.push([i+di,j+dj]);}
      }
      if(!next.length) break;
      front=next;count++;
      add('第 '+count+' 分钟','新增 '+front.length+' 个腐烂橘子。它们下一分钟才能继续传播。',view(front)+math('剩余新鲜 '+find(1).length));
    }
    const left=find(1).length;
    add('没有新的传播源',left?'仍有新鲜橘子无法到达，所以返回 −1。':'已经没有新鲜橘子。',view());
    return left?-1:count;
  });

  define([62],{m:'行数',n:'列数'},({m,n},add)=>{
    check(integer(m,1,8)&&integer(n,1,10),'请输入 1 到 8 行、1 到 10 列。');
    return paths(seq(m).map(()=>seq(n).fill(0)),add,false);
  });
  define([64],gridField,({grid},add)=>paths(gridOf(grid,99),add,true));
  function paths(g,add,weighted){
    const dp=g.map(r=>r.map(()=>null));
    g.forEach((r,i)=>r.forEach((v,j)=>{
      const deps=[dp[i-1]?.[j],dp[i][j-1]].filter(Number.isFinite);
      dp[i][j]=weighted?v+(deps.length?Math.min(...deps):0):deps.length?deps.reduce((a,b)=>a+b):1;
      add('第 '+(i+1)+' 行 · 第 '+(j+1)+' 列',!deps.length?'从左上角出发。':weighted?'取可达前驱的最小代价，再加本格权重 '+v+'。':'把所有可达来源的路径数相加。',
        cells(dp,(_,x,y)=>x===i&&y===j?'now':(x===i-1&&y===j||x===i&&y===j-1)?'hit':'', (z,x,y)=>z??(weighted?'+'+g[x][y]:'·'))+
        math((deps.length?(weighted?'min('+deps.join(', ')+') + '+v:deps.join(' + '))+' = ':'')+dp[i][j]));
    }));
    return dp.at(-1).at(-1);
  }

  define([46,78],nums,({nums:a},add,id)=>{
    const perm=id===46;
    list(a,perm?1:0,perm?4:5);check(new Set(a).size===a.length,'请输入互不重复的数。');
    const path=[], result=[];
    function board(k=-1) {
      return row(a,k,seq(a.length).filter(i=>path.includes(a[i])))+label('当前路径')+
        math(path.length?path.join(' → '):'∅')+label('已收集 '+result.length+' 个 · 最近三个')+math(result.slice(-3).map(v=>'['+v.join(', ')+']').join('　')||'—');
    }
    function visit(start) {
      if(!perm||path.length===a.length) {
        result.push(path.slice());
        add('收集一个'+(perm?'排列':'子集'),perm?'每个数都用了一次，复制这条路径。':'每个前缀都是合法子集，包括空路径。',board());
      }
      for(let i=start;i<a.length;i++){
        if(perm&&path.includes(a[i])) continue;
        path.push(a[i]);
        add('选择 '+a[i],perm?'绿色是已选的数。下层只能从未使用的数中选择。':'下一次只选它右边的数，避免重复。',board(i));
        visit(perm?0:i+1);
        path.pop();
        add('撤销 '+a[i],'上一条分支已经走完。回到父节点，尝试下一个候选。',board(i));
      }
    }
    visit(0);return result;
  });

  define([51],{n:'棋盘边长'},({n},add)=>{
    check(integer(n,1,5),'棋盘边长须为 1 到 5。');
    const cols=[], result=[];
    const safe=(i,j)=>cols.every((c,r)=>c!==j&&Math.abs(c-j)!==Math.abs(i-r));
    const board=()=>cells(seq(n).map(()=>seq(n)),(_,i,j)=>cols[i]===j?'hit':i===cols.length&&safe(i,j)?'now':'',
      (_,i,j)=>cols[i]===j?'♛':i>=cols.length&&!safe(i,j)?'×':'·')+math('已找到 '+result.length+' 种方案');
    function place(){
      const i=cols.length;
      if(i===n){
        result.push(cols.map(j=>'.'.repeat(j)+'Q'+'.'.repeat(n-j-1)));
        add('记录棋局','所有皇后都互不攻击。记录后回退，继续找其他方案。',board());return;
      }
      const choices=seq(n).filter(j=>safe(i,j));
      add('检查第 '+(i+1)+' 行',choices.length?'黄色是可选列，× 表示受到攻击。按列从左向右尝试。':'整行都被攻击，撤销上一枚皇后。',board());
      for(const j of choices) {
        cols.push(j);place();cols.pop();
        add('撤销第 '+(j+1)+' 列的皇后','释放占用的列和斜线。已经搜索过的分支不用再走。',board());
      }
    }
    place();return result;
  });

  define([146],{capacity:'容量',ops:'操作序列（每项为 ["get",键] 或 ["put",键,值]）'},({capacity,ops},add)=>{
    check(integer(capacity,1,8)&&Array.isArray(ops)&&integer(ops.length,1,20),'请设置 1 到 8 的容量和 1 到 20 个操作。');
    const map=new Map(), result=[];
    const board=()=>label('最久未使用　→　最近使用')+'<div class="ls-map">'+
      ([...map].map(([k,v])=>'<b>'+k+' → '+v+'</b>').join('')||'空缓存')+'</div>'+math('已用 '+map.size+' / '+capacity);
    for(const op of ops) {
      check(Array.isArray(op)&&(op[0]==='get'&&op.length===2||op[0]==='put'&&op.length===3)&&op.slice(1).every(x=>integer(x,0,999)),'检查 get 和 put 的参数，键和值须为 0 到 999 的整数。');
      const [method,k,v]=op, read=method==='get', hit=map.has(k), old=map.get(k), first=map.keys().next().value;
      const evict=!read&&!hit&&map.size===capacity;
      const title=method+'('+op.slice(1).join(', ')+')';
      if(evict&&map.size>1) add('准备 '+title,'容量已满。先看上一次访问如何改变顺序。',board(),
        ['哪个键要离开缓存？','键 '+first,'键 '+[...map.keys()].at(-1),'左端的键 '+first+' 最久没有被访问。']);
      map.delete(k);
      if(!read||hit) map.set(k,read?old:v);
      if(evict) map.delete(first);
      if(read) result.push(hit?old:-1);
      add(title,read?(hit?'返回 '+old+'，键 '+k+' 移至最近端。':'没有命中，返回 −1，顺序不变。'):(evict?'淘汰键 '+first+'。':'')+'把键 '+k+' 写到最近端。',board());
    }
    return result;
  });

  // 将滚动数组展开为前缀表，让覆盖前的左上、上、左三种依赖同时可见。
  function prefixes(a,b,add,id) {
    check(typeof a==='string' && typeof b==='string' && [...a].length<=10 && [...b].length<=10,'两段文字各不超过 10 个字符。');
    const edit=id===72, x=['∅',...a], y=['∅',...b];
    const dp=x.map((_,i)=>y.map((_,j)=>i&&j?null:edit?i+j:0));
    function board(i,j) {
      const eq=i&&j&&x[i]===y[j];
      const table=[['',...y],...dp.map((r,k)=>[x[k],...r])];
      return '<div class="ls-prefix">'+cells(table,(_,r,c)=>{
        if(!r||!c) return (r===i+1||c===j+1)?'axis focused':'axis';
        if(!i||!j) return r===1||c===1?'hit':'';
        if(r===i+1&&c===j+1) return 'now';
        if(r===i&&c===j&&(eq||edit)) return 'hit';
        return !eq&&(r===i&&c===j+1||r===i+1&&c===j)?'hit':'';
      },v=>v??'·')+'</div>'+label('∅ 表示空前缀 · 绿色为依据 · 黄色为当前格');
    }
    add('写入空前缀',edit?'空串变到长度 k 要插入 k 次，反过来要删除 k 次。':'任意一边为空时，公共子序列长度是 0。',board(0,0));
    for(let i=1;i<x.length;i++) for(let j=1;j<y.length;j++) {
      const diag=dp[i-1][j-1], top=dp[i-1][j], left=dp[i][j-1], eq=x[i]===y[j];
      const why=eq?(edit?'末尾字符相同，沿用左上角，不增加代价。':'字符匹配，给左上角的公共长度加一。'):
        edit?'末尾不同。比较替换、删除和插入的前驱代价，最少的一项再加一。':'末尾不同。分别忽略其中一个末尾字符，保留更长的公共子序列。';
      dp[i][j]=eq?diag+(edit?0:1):edit?Math.min(diag,top,left)+1:Math.max(top,left);
      const formula=eq?diag+(edit?'':' + 1'):edit?'min('+[diag,top,left].join(', ')+') + 1':'max('+[top,left].join(', ')+')';
      const title='比较「'+x[i]+'」和「'+y[j]+'」';
      if((i===1&&j===1)||(eq&&i>1&&j>1&&i===j)) {
        const v=dp[i][j];
        dp[i][j]=null;
        add(title,'关注绿色前驱。推演展开了完整表格，代码只存一行。',board(i,j),
          ['黄色格应填多少？',String(v),String(v? v-1:1),why+' '+formula+' = '+v]);
        dp[i][j]=v;
      }
      add(title,why,board(i,j)+math(formula+' = '+dp[i][j]));
    }
    return dp.at(-1).at(-1);
  }
  define([72],{word1:'原字符串',word2:'目标字符串'},({word1,word2},add,id)=>prefixes(word1,word2,add,id));
  define([1143],{text1:'第一个字符串',text2:'第二个字符串'},({text1,text2},add,id)=>prefixes(text1,text2,add,id));

  define([121],{prices:'每天的价格'},({prices:a},add)=>{
    list(a,1,14,0,99);
    let low=0,best=0,buy=0,sell=0;
    for(const [i,v] of a.entries()){
      const newLow=v<a[low];
      if(newLow) low=i;
      if(v-a[low]>best) {best=v-a[low];buy=low;sell=i;}
      const tags=best?{[buy]:'买入',[sell]:'卖出'}:{[low]:'低点'};
      add('第 '+(i+1)+' 天',newLow?'出现更低的价格，更新未来的买入候选。':i===0?'先记住第一天的价格。':'今天卖出可赚 '+v+' − '+a[low]+' = '+(v-a[low])+'。负收益可以放弃。',
        row(a,i,best?[buy,sell]:[low],tags)+math('最低价 '+a[low]+'　最高收益 '+best));
    }
    return best;
  });

  define([739],{temperatures:'每日温度'},({temperatures:a},add)=>{
    list(a,1,14,30,100);
    const stack=[], waits=a.map(()=>0);
    function board(i,j) {
      return row(a,i,j===undefined?stack:[j],{[i]:'今天'})+math('等待栈（下标）　['+stack.join(', ')+']')+
        label('还要等几天')+row(waits,j);
    }
    for(const [i,v] of a.entries()){
      while(stack.length&&a[stack.at(-1)]<v) {
        const j=stack.pop();
        waits[j]=i-j;
        add('弹出下标 '+j, v+' 比 '+a[j]+' 高，第一次升温要等 '+i+' − '+j+' = '+(i-j)+' 天。',board(i,j));
      }
      stack.push(i);
      add('把今天压栈','栈里只留下还没遇到更高温度的日期。栈顶在右侧。',board(i));
    }
    add('结束扫描','留在栈里的日期没有等到升温，结果仍为 0。',board(-1));
    return waits;
  });

  define([207],{numCourses:'课程数',prerequisites:'先修关系（每项为 [课程,先修课]）'},({numCourses:n,prerequisites:edges},add)=>{
    check(integer(n,1,10)&&Array.isArray(edges)&&edges.length<=20,'课程数须为 1 到 10，最多 20 条关系。');
    const degree=seq(n).fill(0), done=[];
    for(const pair of edges){
      list(pair,2,2,0,n-1);
      degree[pair[0]]++;
    }
    const queue=seq(n).filter(i=>!degree[i]);
    function view(active=-1) {
      const links=edges.map(([to,from])=>'<b class="'+(done.includes(from)?'hit':'')+'">'+from+' → '+to+'</b>').join('');
      return label('先修课 → 后续课 · 绿色关系已解除')+'<div class="ls-map">'+(links||'没有先修关系')+'</div>'+
        label('下标为课程号 · 格内为剩余入度')+row(degree,active,done)+math('可选队列　['+queue.join(', ')+']');
    }
    add('统计入度','每一条指向课程的边，都代表一个尚未完成的先修要求。',view());
    while(queue.length){
      const node=queue.shift();
      done.push(node);
      for(const [to,from] of edges) if(from===node&&--degree[to]===0) queue.push(to);
      add('修完课程 '+node,'删去从课程 '+node+' 出发的边。剩余入度变为 0 的课程可以加入队列。',view(node));
    }
    const ok=done.length===n;
    add('队列已空','已修 '+done.length+' 门，共 '+n+' 门。',view(),
      ['所有课程都能学完吗？',ok?'能':'不能',ok?'不能':'能',ok?'每门课都成功出队，可以完成。':'仍有课程依赖成环，找不到下一门可选课。']);
    return ok;
  });

  define([239],{nums:'数组',k:'窗口长度'},({nums:a,k},add)=>{
    list(a); check(integer(k,1,a.length),'窗口长度不能小于 1 或超过数组长度。');
    const q=[], result=[];
    for(const [i,x] of a.entries()) {
      const dropped=[];
      while(q.length&&a[q.at(-1)]<=x) dropped.push(q.pop());
      q.push(i);
      const expired=q[0]<=i-k?q.shift():null;
      if(i>=k-1) result.push(a[q[0]]);
      const explain=(dropped.length?'下标 '+dropped.join('、')+' 的值不大于 '+x+'，从队尾移除。':'')+
        (expired!==null?'下标 '+expired+' 已移出窗口。':'');
      add('窗口右端移至 '+i,explain+(i>=k-1?'队首对应最大值 '+a[q[0]]+'。':'窗口还没填满。'),
        row(a,q[0],seq(Math.min(i+1,k)).map(t=>i-t),{[q[0]]:'最大'})+
        math('候选下标　'+q.join(' → '))+math('输出　['+result.join(', ')+']'));
    }
    return result;
  });

  const matrixField={matrix:'矩阵（每一行为一个数组）'};
  define([54,48,73],matrixField,({matrix},add,id)=>{
    const g=gridOf(matrix,999), m=g.length, n=g[0].length;
    const plain=()=>cells(g,()=>'');
    if(id===48) {
      check(m===n,'旋转图像需要方阵。');
      add('分两步旋转','先沿主对角线转置，再反转每一行。',plain());
      for(let i=0;i<m;i++) for(let j=i+1;j<n;j++) {
        [g[i][j],g[j][i]]=[g[j][i],g[i][j]];
        add('交换对称位置','交换坐标 ('+i+', '+j+') 和 ('+j+', '+i+')，每一对只换一次。',
          cells(g,(_,r,c)=>r===i&&c===j||r===j&&c===i?'now':r===c?'hit':''));
      }
      g.forEach((r,i)=>{
        r.reverse();
        add('反转第 '+(i+1)+' 行','左右对调后，这一行到达旋转后的最终位置。',cells(g,(_,k)=>k===i?'now':k<i?'hit':''));
      });
      return g;
    }
    if(id===73) {
      const firstRow=g[0].includes(0),firstCol=g.some(r=>r[0]===0);
      add('保存边界信息','首行'+(firstRow?'':'不')+'含零，首列'+(firstCol?'':'不')+'含零。',cells(g,v=>v===0?'now':''));
      for(let i=1;i<m;i++) for(let j=1;j<n;j++) if(g[i][j]===0) {
        g[i][0]=g[0][j]=0;
        add('用边界记录零的位置','在第 '+(i+1)+' 行和第 '+(j+1)+' 列的起点写入标记。',cells(g,(_,r,c)=>r===i&&c===j?'now':r===i&&!c||c===j&&!r?'hit':''));
      }
      for(let i=1;i<m;i++)for(let j=1;j<n;j++) if(!g[i][0]||!g[0][j])g[i][j]=0;
      add('处理内部区域','根据行首和列首的标记清零，暂时保留边界。',cells(g,v=>!v?'hit':''));
      if(firstRow)g[0].fill(0);
      if(firstCol)g.forEach(r=>{r[0]=0;});
      add('最后恢复边界','依据最初保存的两个判断，处理首行和首列。',cells(g,v=>!v?'hit':''));
      return g;
    }
    let top=0,bottom=m-1,left=0,right=n-1;
    const seen=new Set(),result=[];
    function edge(indices,side) {
      if(!indices.length)return;
      const active=indices.map(([i,j])=>i*n+j);
      indices.forEach(([i,j])=>{result.push(g[i][j]);seen.add(i*n+j);});
      add('沿'+side+'移动','收起刚刚读取的一条边，下一次只访问尚未读取的位置。',
        cells(g,(_,i,j)=>active.includes(i*n+j)?'now':seen.has(i*n+j)?'hit':'')+math(result.join(' → ')));
    }
    while(top<=bottom&&left<=right){
      edge(seq(right-left+1).map(i=>[top,left+i]),'上边向右');top++;
      edge(seq(bottom-top+1).map(i=>[top+i,right]),'右边向下');right--;
      if(top<=bottom){edge(seq(right-left+1).map(i=>[bottom,right-i]),'下边向左');bottom--;}
      if(left<=right){edge(seq(bottom-top+1).map(i=>[bottom-i,left]),'左边向上');left++;}
    }
    return result;
  });

  define([74,240],{...matrixField,target:'要查找的整数'},({matrix,target:t},add,id)=>{
    const g=gridOf(matrix,999), m=g.length, n=g[0].length;
    check(integer(t,-999,999),'目标须为 −999 到 999 的整数。');
    check(g.every((row,r)=>row.every((v,c)=>(!c||row[c-1]<=v)&&(!r||(id===74?g[r-1][n-1]<row[0]:g[r-1][c]<=v)))),
      id===74?'每行应递增，下一行开头必须大于上一行末尾。':'每行和每列都应按从小到大排列。');
    let lo=0,hi=m*n-1,r=0,c=n-1;
    while(id===74?lo<=hi:r<m&&c>=0){
      const mid=Math.floor((lo+hi)/2);
      if(id===74){r=Math.floor(mid/n);c=mid%n;}
      const v=g[r][c],smaller=v<t;
      const board=cells(g,(_,i,j)=>i===r&&j===c?'now':(id===74?i*n+j>=lo&&i*n+j<=hi:i>=r&&j<=c)?'hit':'sea')+math('当前 '+v+'　目标 '+t);
      const title=id===74?'一维中点 '+mid+' → ('+r+', '+c+')':'检查右上角 ('+r+', '+c+')';
      if(v===t){add(title,'当前值等于目标，查找成功。',board);return true;}
      const choices=id===74?['向右查找','向左查找']:['排除当前行','排除当前列'];
      const why=id===74?'平铺后整体递增，保留可能包含目标的一半。':smaller?'本行剩下的值都太小。':'本列下方的值也都太大。';
      add(title,'绿色区域仍待检查，黄色是本轮比较的位置。',board,['接下来怎么缩小范围？',choices[smaller?0:1],choices[smaller?1:0],why]);
      if(id===74){if(smaller)lo=mid+1;else hi=mid-1;}
      else if(smaller)r++;else c--;
    }
    add('候选区域为空','目标不在矩阵内。',cells(g,()=>'sea'));
    return false;
  });

  lab.simulationInput = demo => {
    const a=demo.inputs;
    if(demo.number===146) return {capacity:a.constructor.kwargs.capacity,ops:a.operations.map(o=>[o.method,...o.args])};
    if([155,208,295].includes(demo.number)) return {ops:a.operations.map(o=>[o.method,...o.args])};
    if(demo.number===160) return {skipA:a.headA.length,skipB:a.headB.length,...a};
    if(demo.number===200) return {grid:a.grid.map(r=>r.map(Number))};
    return Object.fromEntries(Object.keys(sims[demo.number].fields).map(k=>[k,a[k]]));
  };
  lab.simulate = (id,input) => {
    const frames=[];
    const result=sims[id].build(input,(title,why,html,quiz)=>frames.push({title,why,html,quiz}),id);
    return {frames,result};
  };
})(window.XingtuAlgoLab);
