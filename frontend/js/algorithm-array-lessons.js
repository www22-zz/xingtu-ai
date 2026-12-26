/* 哈希、窗口与原地变换。画板用下标区分同值元素。 */
(function(lab) {
  'use strict';
  const {define,check,list,integer,seq,esc,row,label,math,chips,range,decide}=lab.lessonKit;
  const nums={nums:'数组'};
  const quote=s=>JSON.stringify(s);
  const swap=(a,i,j)=>{[a[i],a[j]]=[a[j],a[i]];};

  define([49],{strs:'单词数组（可含空串）'},({strs},add)=>{
    check(Array.isArray(strs)&&integer(strs.length,1,12)&&strs.every(s=>typeof s==='string'&&s.length<=12),
      '请填 1 到 12 个字符串，每个最多 12 个字符。');
    const groups=new Map();
    const buckets=key=>'<div class="ls-buckets">'+([...groups].map(([k,g])=>
      '<div class="'+(k===key?'hit':'')+'"><strong>'+esc(quote(k))+'</strong>'+chips(g.map(quote))+'</div>'
    ).join('')||'尚未分组')+'</div>';
    strs.forEach((s,i)=>{
      const key=[...s].sort().join(''), exists=groups.has(key);
      const sort=math(quote(s)+'  →  '+quote(key));
      if(i===0||i===1||i===Math.floor(strs.length/2))
        decide(add,'为第 '+(i+1)+' 个单词找位置','把字符排好序，再和左侧的键比较。',sort+buckets(),
          '相同字符和次数的单词应该放在哪里？','新建一组','放入已有组',!exists,
          '键 '+quote(key)+(exists?' 已存在，追加到该行，保留原单词。':' 还未出现，要建立新的一行。'));
      if(!exists) groups.set(key,[]);
      groups.get(key).push(s);
      add('归入 '+quote(key),'同一行中每个字符的出现次数完全相同。',sort+buckets(key));
    });
    return [...groups.values()];
  });

  define([128],nums,({nums:a},add)=>{
    list(a,0,16,-999,999);
    const seen=new Set(a), keys=[...seen];
    let best=[];
    // 连通段按数值排列仅供展示，扫描顺序仍用集合迭代顺序。
    const lines=keys.filter(x=>!seen.has(x-1)).map(x=>{
      const line=[x];
      while(seen.has(++x)) line.push(x);
      return line;
    });
    const view=(at,run)=>lines.map(line=>'<div class="ls-run">'+line.map(x=>
      '<b class="'+(at===x?'now':run.includes(x)?'hit':'')+'">'+x+'</b>').join('')+'</div>').join('')+
      math('最长连续段 · '+best.length);
    let asked=0;
    for(const x of keys) {
      const start=!seen.has(x-1);
      if(asked<2) {
        decide(add,'检查前驱 '+(x-1),'每条线段表示一组相邻整数，相同的值只保留一份。',view(x,[]),
          '从 '+x+' 开始向右计数吗？','从这里开始','跳过',start,
          start?'集合里没有 '+(x-1)+'，这里是起点。':'前一个整数也在集合里，这一段会从更小的数开始计数。');
        asked++;
      }
      if(!start) {
        add('跳过 '+x,'前驱 '+(x-1)+' 已存在，重复向右扫描会浪费时间。',view(x,[]));
        continue;
      }
      const run=[];
      for(let y=x;seen.has(y);y++){
        run.push(y);
        if(run.length>best.length) best=run.slice();
        add('向右找到 '+y,'从 '+x+' 开始已串起 '+run.length+' 个整数。接下来查找 '+(y+1)+'。',view(y,run));
      }
    }
    add('完成去重扫描',best.length?'最长的一段从 '+best[0]+' 延伸到 '+best.at(-1)+'。':'空集合的最长长度为 0。',view(null,best));
    return best.length;
  });

  define([15],nums,({nums},add)=>{
    list(nums,3,13,-999,999);
    const a=nums.slice().sort((a,b)=>a-b),out=[];
    const known=()=>label('已收集的三元组')+chips(out.length?out.map(quote):['∅']);
    let asked=0;
    for(let i=0;i<a.length-2;i++){
      if(i&&a[i]===a[i-1]) {
        add('跳过重复的锚点','上一个相同的值已经搜索过这些搭配。',row(a,i,[i-1])+known());continue;
      }
      if(a[i]>0){
        decide(add,'锚点已经大于零','右边的元素都不小于当前值。',row(a,i,range(i+1,a.length-1)),
          '还可能组成零和吗？','继续查找','提前结束',false,'三个正数相加一定大于零。');break;
      }
      let l=i+1,r=a.length-1;
      while(l<r) {
        const sum=a[i]+a[l]+a[r];
        const view=row(a,i,[l,r],{[i]:'固定',[l]:'L',[r]:'R'})+math([a[i],a[l],a[r]].join(' + ')+' = '+sum)+known();
        const why=sum===0?'记录这组解后，双端都跳过相同的值。':sum<0?'和偏小，左端右移才可能增大和。':'和偏大，右端左移才可能减小和。';
        if(asked<2||(!sum&&!out.length)){
          decide(add,'固定 '+a[i]+'，调整两端','有序数组中，移动一端只会让和向一个方向变化。',view,
            '怎样处理这对指针？',sum?'L 向右':'记录并去重',sum?'R 向左':'只移动 L',sum<=0,why);
          asked++;
        } else add('检查两端之和',why,view);
        if(sum<0) l++;
        else if(sum>0) r--;
        else {
          out.push([a[i],a[l],a[r]]);
          const x=a[l],y=a[r];
          while(l<r&&a[l]===x) l++;
          while(l<r&&a[r]===y) r--;
        }
      }
    }
    add('找到 '+out.length+' 组解','相同的锚点和端点组合只记录一次。',row(a)+known());
    return out;
  });

  define([560],{nums:'数组',k:'目标和'},({nums:a,k},add)=>{
    list(a,1,14,-999,999);check(integer(k,-9999,9999),'目标和应为 −9999 到 9999 的整数。');
    const positions=new Map([[0,[-1]]]);
    let prefix=0,total=0;
    const table=key=>label('前缀和 → 出现次数')+chips([...positions].map(([x,ids])=>x+' → '+ids.length),[...positions.keys()].indexOf(key));
    a.forEach((x,i)=>{
      prefix+=x;
      const need=prefix-k, starts=positions.get(need)||[];
      const board=row(a,i,[],{[i]:'终点'})+math('查找 '+prefix+' − ('+k+') = '+need)+table(need);
      const why='此前前缀和 '+need+' 出现了 '+starts.length+' 次。每次对应一个起点。';
      if(!i||(!total&&starts.length)||i===a.length-1)
        decide(add,'先查表，再登记','初始前缀和 0 出现过一次，表示从数组开头取。',board,
          '以下标 '+i+' 结尾能新增多少个区间？','新增 '+Math.max(0,starts.length-1)+' 个','新增 '+Math.max(1,starts.length)+' 个',!starts.length,why);
      total+=starts.length;
      const segments=starts.map(j=>'['+(j+1)+', '+i+']');
      if(!positions.has(prefix)) positions.set(prefix,[]);
      positions.get(prefix).push(i);
      add('累计 '+total+' 个区间',why+' 查完才登记，避免把空区间算进去。',
        row(a,i,starts.length?range(starts[0]+1,i):[])+label('本次命中的闭区间')+chips(segments.length?segments:['无'])+table(prefix));
    });
    return total;
  });

  define([56],{intervals:'闭区间数组 [[起点,终点],…]'},({intervals},add)=>{
    check(Array.isArray(intervals)&&integer(intervals.length,1,10)&&intervals.every(v=>
      Array.isArray(v)&&v.length===2&&v.every(x=>integer(x,-999,999))&&v[0]<=v[1]),'请填 1 到 10 个起点不大于终点的整数区间，端点在 ±999 内。');
    const sorted=intervals.slice().sort((a,b)=>a[0]-b[0]),out=[];
    const min=sorted[0][0],span=Math.max(1,Math.max(...sorted.map(x=>x[1]))-min);
    const plot=(data,active=-1)=>'<div class="ls-intervals">'+data.map(([l,r],i)=>
      '<div><span>['+l+', '+r+']</span><i><b class="'+(i===active?'now':'')+'" style="left:'+100*(l-min)/span+'%;width:'+100*(r-l)/span+'%"></b></i></div>').join('')+'</div>';
    sorted.forEach(([l,r],i)=>{
      const last=out.at(-1),overlap=!!last&&l<=last[1];
      const why=!last?'还没有区间，直接建立第一个。':overlap?l+' ≤ '+last[1]+'，保留较大的右端点 '+Math.max(last[1],r)+'。':l+' > '+last[1]+'，中间存在空隙。';
      if(i===1||i===2||sorted.length===1)
        decide(add,'比较边界','按起点排序后，只需与最后一个合并段比较。',label('待处理')+plot(sorted,i)+label('已合并')+plot(out),
          '黄色区间应如何放置？','并入末段','另起一段',overlap,why);
      if(overlap) last[1]=Math.max(last[1],r);else out.push([l,r]);
      add(overlap?'合并重叠区间':'加入独立区间',why,label('按起点排序')+plot(sorted,i)+label('合并结果')+plot(out));
    });
    return out;
  });

  define([189],{nums:'数组',k:'向右移动的步数'},({nums,k},add)=>{
    list(nums,1,15,-999,999);check(integer(k,0,1000000),'步数应为 0 到 1000000 的整数。');
    const a=nums.slice(),n=a.length,d=k%n;
    const view=(l,r)=>row(a,l,[r],{[l]:'左',[r]:'右'})+label('目标分界 · 前 '+d+' 项和后 '+(n-d)+' 项');
    if(n>1) {
      const choices=seq(n).map(i=>'下标 '+i),first=(n-d)%n;
      add('先消去整圈','每轮移动 '+n+' 步都会回到原位。请直接点击数组元素。',
        row(a,-1,[],{},choices)+math(k+' mod '+n+' = ?'),
        ['右移后，原来哪个位置的元素排在第一位？',choices[first],choices[(first+1)%n],
          '余数是 '+d+'。下标 '+first+' 右移 '+d+' 步，对 '+n+' 取余后为 0。']);
    } else add('只有一个位置','移动任意步数都回到原位。',row(a));
    function reverse(l,r,title) {
      const zone=range(l,r);
      add(title,l>=r?'这一段不足两项，保持原样。':'从两端向内交换，直到两指针相遇或交错。',row(a,-1,zone));
      while(l<r) {
        swap(a,l,r);
        add('交换下标 '+l+' 与 '+r,title+'，这两项在本轮已就位。',view(l,r));
        l++;r--;
      }
    }
    reverse(0,n-1,'① 反转整体');
    reverse(0,d-1,'② 恢复前段顺序');
    reverse(d,n-1,'③ 恢复后段顺序');
    add('完成右移','分界两边都恢复了原本的相对顺序。',row(a,-1,range(0,d-1)));
    return a;
  });

  define([238],nums,({nums:a},add)=>{
    list(a,2,14);
    const out=a.map(()=>1);
    const mul=(x,y)=>{
      check(Number.isSafeInteger(x*y),'中间乘积超出精确整数范围，请缩小输入。');return x*y||0;
    };
    let prefix=1,suffix=1;
    a.forEach((x,i)=>{
      out[i]=prefix;
      add('写入左积 '+prefix,'先写后乘，左积只包含当前下标之前的数。',
        row(a,i,range(0,i-1))+label('输出数组 · 从左向右 →')+row(out,i)+math(prefix+' × '+x+' = '+mul(prefix,x)));
      prefix=mul(prefix,x);
    });
    for(let i=a.length-1;i>=0;i--){
      const product=mul(out[i],suffix),view=row(a,i,range(i+1,a.length-1))+label('输出数组 · ← 从右向左')+row(out,i,range(i+1,a.length-1));
      if(i===a.length-2||i===0) {
        const alt=mul(product,a[i]);
        decide(add,'补上右积','绿色区域已经处理完。黄色格里仍存着左积。',view+math(out[i]+' × '+suffix+' = ?'),
          '该格最终写入多少？',String(alt!==product?alt:product+1),String(product),false,
          '左积 '+out[i]+' 乘右积 '+suffix+'，不包含当前项 '+a[i]+'。');
      }
      out[i]=product;
      add('下标 '+i+' 已完成','把当前数乘进右积，供下一格使用。',row(a,i)+math('右积 '+suffix+' × '+a[i])+row(out,-1,range(i,a.length-1)));
      suffix=mul(suffix,a[i]);
    }
    return out;
  });

  define([41],nums,({nums},add)=>{
    list(nums,1,15,-999,999);
    const a=nums.slice(),n=a.length;
    const view=i=>label('上方是目标值 · 下方是下标')+row(a,i,seq(n).filter(j=>a[j]===j+1),a.map((_,j)=>j+1));
    let asked=0;
    for(let i=0;i<n;i++){
      while(true){
        const x=a[i],j=x-1,inRange=j>=0&&j<n,move=inRange&&a[j]!==x;
        const why=!inRange?'只需安置 1 到 '+n+'，这个值超出范围。':move?
          x+' 应放在下标 '+j+'，交换后还要重新检查这里。':'目标格已有 '+x+'，再交换会陷入循环。';
        if(asked++<2) {
          if(move){
            const targets=seq(n).map(k=>'下标 '+k);
            add('给 '+x+' 找位置','值 x 对应下标 x − 1。下方标出下标，点击应该接收 '+x+' 的格子。',
              row(a,-1,[],{[i]:'当前'},targets),['把 '+x+' 交换到哪里？',targets[j],targets[i],why]);
          } else decide(add,'检查 '+x+' 的目标格','值 x 对应下标 x − 1。',view(i),'当前格怎么处理？',
            '与下标 '+j+' 交换','检查下一格',false,why);
        }
        if(!move){add('保留当前格',why,view(i));break;}
        swap(a,i,j);
        add(x+' 已归位',why,view(i));
      }
    }
    const gap=a.findIndex((v,i)=>v!==i+1);
    add('从左找第一个错位',gap<0?'所有数都归位了，下一个正数是 '+(n+1)+'。':'下标 '+gap+' 缺少 '+(gap+1)+'。',view(gap));
    return gap<0?n+1:gap+1;
  });

  // 差额 = 目标频次 − 窗口频次。覆盖容许负差额，异位词要求逐项为零。
  function windows({s,t,p},add,id){
    const fixed=id===438, pattern=fixed?p:t;
    check(typeof s==='string'&&typeof pattern==='string'&&[...s].length<=26&&integer([...pattern].length,1,12),
      '主串最多 26 个字符，目标串需要 1 到 12 个字符。');
    if(fixed) check(/^[a-z]*$/.test(s)&&/^[a-z]+$/.test(pattern),'异位词示例请使用小写英文字母。');
    const a=[...s],m=[...pattern].length,need=new Map(),hits=[];
    const change=(c,n)=>need.set(c,(need.get(c)||0)+n);
    for(const c of pattern) change(c,1);
    let l=0,best='',missing=m;
    const view=r=>{
      const counts=[...need].filter(([c,n])=>pattern.includes(c)||n);
      return row(a,r,range(l,r),{[l]:'L',[r]:r===l?'L,R':'R'})+
        label('目标 '+quote(pattern)+' · 正数为缺少，负数为多出')+
        chips(counts.map(([c,n])=>c+' '+(n>0?'+':'')+n),counts.findIndex(([c])=>c===a[r]))+
        math(fixed?'命中起点 '+quote(hits):'还缺 '+missing+' 个 · 最短 '+(best?quote(best):'—'));
    };
    let asked=0;
    for(const [r,c] of a.entries()){
      if((need.get(c)||0)>0) missing--;
      change(c,-1);
      if(fixed) {
        if(r>=m) change(a[l++],1);
        const hit=[...need.values()].every(n=>n===0);
        const why=hit?'所有差额为零，保存左端点 '+l+'。':'还有字符的差额不为零，不能记录。';
        if(r>=m-1&&asked++<2)
          decide(add,'核对长度为 '+m+' 的窗口','右端加入一个字符，超出固定长度就移除最左一个。',view(r),
            '这个窗口是异位词吗？','记录 '+l,'跳过',hit,why);
        if(hit) hits.push(l);
        add(hit?'命中下标 '+l:'右移窗口',why,view(r));
      } else {
        if(!r) decide(add,'加入 '+c,'观察仍为正数的差额。',view(r),'窗口覆盖目标了吗？','继续扩张','尝试收缩',!!missing,
          missing?'仍欠 '+missing+' 个字符。':'所有需求都已满足，尝试缩小窗口。');
        else add('右端纳入 '+c,missing?'还缺 '+missing+' 个字符，继续向右寻找。':'已覆盖目标，检查左端是否多余。',view(r));
        while(!missing){
          const candidate=a.slice(l,r+1).join('');
          if(!best||[...best].length>r-l+1) best=candidate;
          const safe=need.get(a[l])<0;
          const why=safe?'左端字符有富余，移出后仍然覆盖目标。':'左端字符刚好够用，移出后必须向右补齐。';
          if(asked++<2) decide(add,'试着缩短 '+quote(candidate),'更新最短记录后，再移除最左字符。',view(r),
            '移除 '+a[l]+' 后还覆盖目标吗？','仍然覆盖','缺少字符',safe,why);
          else add('左端移出 '+a[l],why,view(r));
          if(!safe) missing++;
          change(a[l++],1);
        }
      }
    }
    add(fixed?'完成固定窗口扫描':'比较全部可行窗口',fixed?'每个命中的窗口长度都等于目标串长度。':best?'留下覆盖所有需求的最短子串。':'没有覆盖全部目标字符的区间。',
      row(a,-1,fixed?hits:best?range([...s.slice(0,s.indexOf(best))].length,[...s.slice(0,s.indexOf(best))].length+[...best].length-1):[])+math(quote(fixed?hits:best)));
    return fixed?hits:best;
  }
  define([76],{s:'主串',t:'需要覆盖的字符'},windows);
  define([438],{s:'主串',p:'匹配的字符串'},windows);
})(window.XingtuAlgoLab);
