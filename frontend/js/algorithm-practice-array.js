/* 数组与字符串的动手练习。允许等价的走法，使用局部不变量判断每次操作。 */
(function(lab){
  'use strict';
  const {define,btn,tiles,entry,label,math,chips,seq,range}=lab.practiceKit;
  const panel=(title,task,html,hint,solution,act)=>({title,task,html,hint,solution:solution==null?null:String(solution),act});
  const finish=(title,task,html)=>({title,task,html,done:true});
  const row=html=>'<div class="pr-row">'+html+'</div>';
  const fixed=()=>null;
  const show=JSON.stringify;
  const swap=(a,i,j)=>{[a[i],a[j]]=[a[j],a[i]];};
  const filled=(values,i)=>tiles(values,fixed,(_,k)=>k===i?'now':k<i?'hit':'');
  const numbers=(a,key)=>a.map((x,i)=>key(x,i)).join('');

  define([1],({nums:a,target:t},s)=>{
    s.i??=0;s.seen??=new Map();
    const {i,seen}=s,x=a[i],need=t-x;
    const board=tiles(a,fixed,(_,k)=>k===i?'now':k===s.match?'hit':k<i?'muted':'')+
      math(x==null?'目标 '+t:x+' + '+(s.checked?need:'□')+' = '+t)+
      label('哈希表 · 值 → 最近一次出现的下标')+
      row([...seen].map(([v,k])=>btn(v+' → '+k,s.checked?'use'+k:null,k===s.match?'hit':'')).join('')||label('空表'));
    if(s.match!=null) return finish('配对成功','不同位置上的 '+a[s.match]+' 和 '+x+' 恰好凑成 '+t+'。',board);
    if(i===a.length) return finish('扫描完毕','所有元素都按先查后存的顺序处理，没有配对。',board);
    if(!s.checked) return panel('找出缺的那个数','填一个数，让当前值 '+x+' 加上它正好等于 '+t+'。',board+entry('方框里填几？'),
      '用目标 '+t+' 减去当前值 '+x+'。缺的这个数叫作补数。',need,k=>{
        if(+k!==need)return x+' + '+k+' 没有得到 '+t+'。用目标值减去当前值。';
        s.checked=true;
      });
    const match=seen.get(need);
    return panel('查表或写入','在箭头左边找 '+need+'，找到就点那一项。找不到就点「写入」。',
      board+math('查找 '+need)+btn('写入 '+x+' → '+i,'store'),
      '先查旧记录，可以避免拿同一个位置配对两次。',match==null?'store':'use'+match,k=>{
        if(k==='store'){
          if(match!=null)return '表里已经有补数 '+need+'，请点选表中对应的键。';
          seen.set(x,i);s.i++;s.checked=false;
        } else if(k==='use'+match) s.match=match;
        else return '要匹配表项左边的值，右边是位置。';
      });
  });

  define([49],({strs},s)=>{
    s.groups??=[];s.left??=seq(strs.length);
    const key=k=>[...strs[k]].sort().join('');
    const {groups,left,selected}=s;
    const pool=tiles(left.map(i=>show(strs[i])),(_,i)=>selected==null?left[i]:null,(_,i)=>left[i]===selected?'now':'',(_,i)=>left[i]);
    const bins=groups.map((g,j)=>row(btn('组 '+show(key(g[0])),selected==null?null:'bin'+j)+chips(g.map(i=>show(strs[i]))))).join('');
    if(!left.length)return finish('分组完成','同组单词的字符和各自出现次数都相同。组内顺序可以不同。',bins);
    if(selected==null)return panel('选一个待归类单词','任选一个单词，稍后把它放入对应分组。',pool+bins,
      '先找能共用一组的单词。',left[0],k=>{
        if(!left.includes(+k))return '先从未分组的单词中选择。';
        s.selected=+k;
      });
    const target=groups.findIndex(g=>key(g[0])===key(selected));
    return panel('按字母排序后找组','把选中单词的字母排好序，点相同的组名。没有就建新组。',pool+bins+btn('＋ 建立新组','new'),
      '将字符排序后，键应为 '+show(key(selected))+'。',target<0?'new':'bin'+target,k=>{
        if(k==='new'){
          if(target>=0)return '字符排序后与已有键相同，不应拆成两组。';
          groups.push([selected]);
        } else if(k==='bin'+target)groups[target].push(selected);
        else return '比较两个单词中每种字符的次数，重复字母也要算。';
        left.splice(left.indexOf(selected),1);s.selected=null;
      });
  });

  define([128],({nums},s)=>{
    const values=[...new Set(nums)],all=new Set(values);
    s.used??=[];s.run??=[];s.best??=[];
    const {used,run}=s;
    const board=tiles(values,(x,i)=>used.includes(x)?null:i,
      x=>run.includes(x)?'now':used.includes(x)?'hit':'')+label('当前连续段')+
      math(run.join(' → ')||'∅')+label('最长 '+s.best.length+' · '+s.best.join(' → '));
    if(values.length===used.length)return finish('每个值都已归入一段','从没有前驱的数开始，所有段互不重叠。',board);
    const next=run.at(-1)+1;
    return panel(run.length?'向右延伸':'寻找连续段的起点',run.length?'点击下一个相邻整数。':'任选一个数，要求比它小 1 的数不在画板上。',
      board,'只有 x − 1 不存在，x 才是起点。',values.findIndex(x=>!used.includes(x)&&(run.length?x===next:!all.has(x-1))),k=>{
        const v=values[k];
        if(!run.length&&all.has(v-1))return (v-1)+' 也在集合里，应从更小的起点出发。';
        if(run.length&&v!==next)return '上一项是 '+run.at(-1)+'，相邻整数必须恰好大 1。';
        run.push(v);used.push(v);
        if(run.length>s.best.length)s.best=run.slice();
        if(!all.has(v+1))s.run=[];
      });
  });

  define([283],({nums},s)=>{
    s.a??=nums.slice();s.j??=0;
    const {a,j}=s,i=a.findIndex((x,k)=>k>=j&&x!==0);
    const board=tiles(a,(_,k)=>k<j?null:k,(_,k)=>k<j?'hit':k===j&&i>=0?'now':'',(_,k)=>k===j&&i>=0?'写入 '+k:k);
    if(i<0)return finish('非零前缀已排好','余下的位置全部为零，非零元素的相对次序保持不变。',board);
    return panel('把非零数往前搬','从「写入」格开始往右找，点第一个非零数。已经就位也要点一下。',board,
      '从写入位置向右扫描，第一个非零数才能保持稳定顺序。',i,k=>{
        if(+k!==i)return !a[k]?'零应该留给后面的空位。':'跳过前面的非零数会改变原来的相对顺序。';
        swap(a,i,j);s.j++;
      });
  });

  function columns(a,water,tone,tag,interactive=true,span=null) {
    const max=Math.max(1,...a);
    const fill=span?'<div class="pr-water" style="left:'+100*(span[0]+.5)/a.length+'%;width:'+100*(span[1]-span[0])/a.length+
      '%;height:'+100*Math.min(a[span[0]],a[span[1]])/max+'%"></div>':'';
    return '<div class="pr-columns">'+fill+numbers(a,(v,i)=>
      '<button type="button" '+(interactive?'data-act="'+i+'"':'disabled')+' aria-label="下标 '+i+'，值 '+v+'" class="'+tone(i)+'">'+
      '<b style="height:'+v/max*100+'%"></b>'+
      (water[i]?'<i style="height:'+water[i]/max*100+'%;bottom:'+v/max*100+'%"></i>':'')+
      '<strong style="bottom:'+v/max*100+'%">'+v+'</strong><small>'+tag(i)+'</small></button>')+'</div>';
  }
  define([11,42],({height:a},s,id)=>{
    s.l??=0;s.r??=a.length-1;s.water??=a.map(()=>0);s.score??=0;s.lm??=0;s.rm??=0;
    const {l,r,water,score,lm,rm}=s,rain=id===42;
    const active=l<r, [left,right]=!active&&!rain?s.best:[l,r];
    const board=columns(a,water,i=>i===left||i===right?'now':i<left||i>right?'hit':'',
      i=>i===left&&i===right?'峰':i===left?'L'+i:i===right?'R'+i:i,
      active&&(rain?s.pivot==null:!!s.measured),rain?null:[left,right])+
      math(rain?'左墙 '+lm+'　已接 '+score+'　右墙 '+rm:(active?'当前宽度 ':'最佳宽度 ')+(right-left)+'　最大面积 '+score);
    if(l>=r)return finish('两端相遇',rain?'每一列的水量都由较矮的有效边界限制。':'每次排除短板后，都没有漏掉更大的容器。',board);
    if(!rain&&!s.measured){
      const area=(r-l)*Math.min(a[l],a[r]);
      return panel('测量当前容器','填入 L 和 R 围成的面积。宽度是两下标的差，水面最高到短板顶。',board+entry('面积'),
        '宽度是下标差，高度由较短的一边限制。',area,k=>{
          if(+k!==area)return '距离为 '+(r-l)+'，水位不能超过 '+Math.min(a[l],a[r])+'。';
          if(!s.best||area>score)s.best=[l,r];
          s.score=Math.max(score,area);s.measured=true;
        });
    }
    if(s.pivot==null)return panel('移动边界',rain?'点 L 或 R 中可以先结算水量的一端。':'点 L 或 R，舍弃那块再也围不出更大面积的板。',board,
      '处理较短的柱子。两端一样高时可以任选一端。',a[l]<a[r]?l:r,k=>{
        const i=+k;
        if(i!==l&&i!==r)return '只能从当前 L、R 两端向内扫描。';
        if(a[i]>Math.min(a[l],a[r]))return rain?'较高一端后面还可能遇到更高的对岸。':'留下短板又减小宽度，面积不可能变大。';
        if(rain)s.pivot=i;
        else {if(i===l)s.l++;else s.r--;s.measured=false;}
      });
    const i=s.pivot,wall=Math.max(i===l?lm:rm,a[i]),amount=wall-a[i];
    return panel('给第 '+(i+1)+' 根柱子加水','填'+(i===l?'左端 L':'右端 R')+' 这一列的水量。水面减去柱高 '+a[i]+'，不积水就填 0。',board+entry('新增水量'),
      '本侧最高墙与当前高度取较大值，再减去柱高。',amount,k=>{
        if(+k!==amount)return '这一列的水面高 '+wall+'，柱子本身占了 '+a[i]+'。';
        water[i]=amount;s.score+=amount;s.pivot=null;
        if(i===l){s.lm=wall;s.l++;}else{s.rm=wall;s.r--;}
      });
  });

  define([15],({nums},s)=>{
    const a=nums.slice().sort((a,b)=>a-b);
    s.i??=0;s.l??=1;s.r??=a.length-1;s.found??=[];
    const {i,l,r,found}=s;
    const board=tiles(a,(_,j)=>j>i?j:null,(_,j)=>j===i?'now':j===l||j===r?'hit':'',
      (_,j)=>j===i?'固定':j===l?'L':j===r?'R':j)+label('已收集 '+found.length+' 组')+chips(found.map(show));
    if(i>=a.length-2||a[i]>0)return finish('搜索结束','固定值已用完，或剩下的数都大于零。',board);
    const sum=a[i]+a[l]+a[r];
    return panel('固定 '+a[i]+'，收窄区间','和为 0 就收集。否则让 L 右移一格或 R 左移一格，点移动后的位置。',board+
      math(a[i]+' + '+a[l]+' + '+a[r]+' = '+sum)+btn('收集并跳过重复值','take'),
      '和偏小就把 L 右移一格，偏大就把 R 左移一格。',sum===0?'take':sum<0?l+1:r-1,k=>{
        if(k==='take'){
          if(sum)return '这一组的和为 '+sum+'，还不能收集。';
          found.push([a[i],a[l],a[r]]);
          while(s.l<s.r&&a[s.l]===a[l])s.l++;
          while(s.l<s.r&&a[s.r]===a[r])s.r--;
        } else if(sum<0&&+k===l+1)s.l++;
        else if(sum>0&&+k===r-1)s.r--;
        else return !sum?'这组已经命中，先保存。':sum<0?'和太小，换一个更靠右的左端点。':'和太大，换一个更靠左的右端点。';
        if(s.l>=s.r){
          do{s.i++;}while(s.i<a.length&&a[s.i]===a[i]);
          s.l=s.i+1;s.r=a.length-1;
        }
      });
  });
  // 点右侧相邻格纳入新字符，点最左格移除。三种问题的收缩条件不同。
  define([3,76,438],({s:text,t,p},s,id)=>{
    const a=[...text],pattern=[...(p??t??'')],fixed=id===438,unique=id===3;
    s.l??=0;s.r??=0;s.best??='';s.hits??=[];
    const {l,r,best,hits}=s,part=a.slice(l,r);
    const count=(arr,c)=>arr.filter(x=>x===c).length;
    const letters=[...new Set(unique?part:pattern)];
    const delta=letters.map(c=>unique?count(part,c):count(pattern,c)-count(part,c));
    const duplicate=unique&&new Set(part).size<part.length;
    const covered=!unique&&delta.every(x=>x<=0);
    const match=fixed&&part.length===pattern.length&&covered;
    const save=match&&hits.at(-1)!==l;
    const shrink=unique?duplicate:fixed?part.length===pattern.length&&r<a.length:covered;
    const board=tiles(a,(_,i)=>i,(_,i)=>i>=l&&i<r?'hit':i===r?'now':'',
      (_,i)=>i===l&&l<r?'L '+i:i===r?'入 '+i:i)+
      label(unique?'窗口内的字符次数':'目标 '+show(p??t)+' · 还缺的次数，负值表示多余')+
      chips(letters.map((c,i)=>show(c)+' × '+delta[i]))+
      math(fixed?'命中起点 '+show(hits):'当前窗口 '+show(part.join(''))+'　'+(unique?'最长':'最短')+' '+(best?show(best):'—'));
    if(!save&&!shrink&&r===a.length)return finish('已扫描到末尾',fixed?'所有等长窗口都核对过了。':unique?'每当出现重复就移出左端，记录最长的合法窗口。':'全部可行窗口都已尽量缩短。',board);
    const rule=unique?'只有出现重复时才收缩。':fixed?'窗口装满后，匹配就记录起点。继续滑动前先移除最左字符。':'覆盖时尽量收缩，缺任何一个字符就继续扩张。';
    return panel(fixed?'滑动固定窗口':unique?'维护无重复窗口':'寻找最短覆盖',
      (l<r?'点 L 移出首字。':'')+(r<a.length?'点「入」读下一个字符。':'')+(fixed?'长度为 '+pattern.length+' 且次数都匹配时，先记录起点。':''),
      board+(fixed?btn('记录下标 '+l,'save'):''),rule,save?'save':shrink?l:r,k=>{
        if(k==='save'){
          if(!save)return hits.at(-1)===l?'这个起点已经记过了。':'必须长度相等且每个字符的差额都为零。';
          hits.push(l);return;
        }
        if(save)return '差额都为零，移动前先记录这次命中。';
        if(+k!==(shrink?l:r))return rule+(shrink?' 现在需要移出窗口左端。':' 现在还需要读取右边的字符。');
        if(shrink)s.l++;else s.r++;
        const w=a.slice(s.l,s.r);
        if(unique&&new Set(w).size===w.length&&w.length>[...best].length)s.best=w.join('');
        if(id===76&&(!best||w.length<[...best].length)&&letters.every(c=>count(w,c)>=count(pattern,c)))s.best=w.join('');
      });
  });

  define([560],({nums:a,k},s)=>{
    s.prefix??=[0];s.total??=0;s.taken??=[];
    const {prefix,taken}=s,i=prefix.length-1;
    const sum=prefix[i]+a[i],need=sum-k;
    const matches=seq(prefix.length).filter(j=>prefix[j]===need&&!taken.includes(j));
    const board=filled(a,i)+label('历史前缀和 · 每格的值是下标之前所有数的和')+
      tiles(prefix,(_,j)=>s.checked?j:null,(_,j)=>taken.includes(j)?'hit':'')+math('目标 '+k+' · 已有 '+s.total+' 个区间');
    if(i===a.length)return finish('所有右端点都已结算','相同的前缀和可以贡献多个不同的起点。',board);
    if(!s.checked)return panel('倒推要减去的和','从开头累加到当前格得到 '+sum+'。要留下 '+k+'，得减去多少？',
      board+math(sum+' − □ = '+k)+entry('要查找的值'),'当前前缀和减去历史前缀和等于目标。',need,v=>{
        if(+v!==need)return sum+' − '+v+' 不等于 '+k+'。';
        s.checked=true;
      });
    return panel('标出全部起点','在下排点出所有值为 '+need+' 的格子。点完或没找到，就登记当前的和。',
      board+btn('登记前缀和 '+sum,'push'),'每个值为 '+need+' 的格子都贡献一次。',matches[0]??'push',v=>{
        if(v==='push'){
          if(matches.length)return '还剩 '+matches.length+' 个起点。相同前缀和也可能来自不同位置。';
          prefix.push(sum);s.checked=false;s.taken=[];
        }else{
          if(taken.includes(+v))return '这个起点已经计数过。';
          if(!matches.includes(+v))return '从这里开始的和为 '+(sum-prefix[v])+'。';
          taken.push(+v);s.total++;
        }
      });
  });

  define([53],({nums:a},s)=>{
    s.ends??=[];
    const i=s.ends.length,prev=s.ends.at(-1);
    const board=filled(a,i)+label('以每个位置结尾的最大和')+
      tiles(a.map((_,j)=>s.ends[j]??'·'),fixed,(_,j)=>j===i?'now':'')+
      math('全局最大 '+(i?Math.max(...s.ends):'—'));
    if(i===a.length)return finish('局部最优已全部写入','每个子数组都有最后一格。比较下排的所有结果，就能找到全局最大和。',board);
    const value=a[i]+Math.max(0,prev??0);
    return panel('算到下标 '+i+' 为止','写出必须以黄色格结尾的最大连续子数组和。',
      board+entry('当前结尾最大和'),i?'比较从这里开始和接上左侧最优段两种做法。':'第一格只有它自身。',value,v=>{
        if(+v!==value)return i?'两个候选是 '+a[i]+' 和 '+prev+' + '+a[i]+'，这里不能沿用不含当前格的全局最大值。':'子数组不能为空，第一格只能填它本身。';
        s.ends.push(+v);
      });
  });

  define([56],({intervals},s)=>{
    s.left??=intervals.map(v=>v.slice());s.out??=[];
    const {left,out}=s,last=out.at(-1),min=Math.min(...intervals.map(x=>x[0])),max=Math.max(...intervals.map(x=>x[1]));
    const draw=(rows,input)=>'<div class="ls-intervals">'+rows.map(([l,r],j)=>
      '<div>'+btn(show([l,r]),input&&s.j==null?j:null,input&&s.j===j?'now':'')+
      '<i><b style="left:'+100*(l-min)/(max-min||1)+'%;width:'+100*(r-l)/(max-min||1)+'%"></b></i></div>').join('')+'</div>';
    const board=draw(left,true)+label('合并结果')+draw(out,false);
    if(!left.length)return finish('合并完成','每段之间都留有间隙，相接的端点已经合并。',board);
    if(s.j==null){
      const first=Math.min(...left.map(x=>x[0]));
      return panel('按起点取区间','选出剩余区间中起点最小的一段。',board,'起点相同可以任选。',left.findIndex(x=>x[0]===first),v=>{
        if(left[v][0]!==first)return '还有起点更小的一段。按起点排序才能只检查末段。';
        s.j=+v;
      });
    }
    const [l,r]=left[s.j],overlap=last&&l<=last[1],end=overlap?Math.max(last[1],r):r;
    return panel('更新合并结果',last?'拿选中段和结果的最后一段比较。重叠就填合并后的右端点，否则点「另起一段」。':'结果还是空的，点「另起一段」放入第一段。',board+entry('合并后的右端点',true)+btn('另起一段','new'),
      '闭区间端点相接也算重叠。',overlap?end:'new',v=>{
        if(v==='new'){
          if(overlap)return l+' 没有越过末段右端点 '+last[1]+'，仍有重叠。';
          out.push([l,r]);
        }else{
          if(!overlap||+v!==end)return !overlap?'没有相交的末段，请另起一段。':'右端点应取两段右端点中更大的一个。';
          last[1]=+v;
        }
        left.splice(s.j,1);s.j=null;
      });
  });

  define([189],({nums,k},s)=>{
    s.a??=nums.slice();s.stage??=0;s.used??=[];
    const n=nums.length,d=k%n,phases=[[0,n-1,'反转整体'],[0,d-1,'恢复前段顺序'],[d,n-1,'恢复后段顺序']];
    const pending=()=>{const [l,r]=phases[s.stage];return range(l,r).filter(i=>i!==l+r-i&&!s.used.includes(i));};
    while(s.stage<3&&!pending().length){s.stage++;s.used=[];}
    if(s.stage===3)return finish('右移完成','整体反转让两段换位，再分别恢复段内顺序。',tiles(s.a,fixed));
    const [l,r,title]=phases[s.stage],live=pending();
    const board=math('右移 '+k+' 步 · 实际移动 '+d+' 步 · 处理 ['+l+', '+r+']')+
      tiles(s.a,(_,i)=>live.includes(i)?i:null,(_,i)=>s.from===i?'now':s.used.includes(i)?'hit':!live.includes(i)?'muted':'');
    return panel(title,s.from==null?'在下标 '+l+' 到 '+r+' 之间任选一个能交换的格子。中间不动的格子已跳过。':'点选与黄色格关于本段中心对称的位置。',board,
      '两个对称下标之和应为 '+(l+r)+'。',s.from==null?live[0]:l+r-s.from,v=>{
        if(s.from==null){s.from=+v;return;}
        if(+v+s.from!==l+r)return '它们到本段两端的距离不相等。';
        swap(s.a,s.from,+v);s.used.push(s.from,+v);s.from=null;
      });
  });

  define([238],({nums:a},s)=>{
    s.steps??=0;s.out??=a.map(()=>null);s.product??=1;
    const j=s.steps,n=a.length,right=j>=n,i=right?2*n-1-j:j;
    const board=tiles(a,fixed,(_,k)=>k===i?'now':(right?k>i:k<i)?'hit':'')+label('输出数组')+
      tiles(s.out.map(x=>x??'·'),fixed,(_,k)=>k===i?'now':'');
    if(j===2*n)return finish('两遍扫描完成','每个位置都只乘了自己的左侧与右侧。',board);
    const value=right?s.out[i]*s.product:s.product;
    return panel(right?'从右向左补齐':'从左向右写入',right?'把已有左积乘上右侧所有数，填入结果。':'填入当前项左边所有数字的乘积。',
      board+entry('下标 '+i+' 的值'),'不包含黄色项。空区间的乘积为 1。',value,v=>{
        if(+v!==value)return right?'左积是 '+s.out[i]+'，右积是 '+s.product+'，将它们相乘。':'只乘绿色部分，当前值要留到下一步。';
        s.out[i]=+v;s.steps++;s.product=s.steps===n?1:s.product*a[i];
      });
  });

  define([41],({nums},s)=>{
    s.a??=nums.slice();
    const a=s.a,n=a.length,movable=(_,i)=>a[i]>0&&a[i]<=n&&a[a[i]-1]!==a[i];
    const i=a.findIndex(movable),gap=a.findIndex((x,j)=>x!==j+1);
    const board=tiles(a,(_,j)=>i<0?null:j,(x,j)=>s.from===j?'now':x===j+1?'hit':'',(_,j)=>'目标 '+(j+1));
    if(s.done)return finish('缺口已确定','第一个不符合位置约定的正数就是答案。',board);
    if(i<0)return panel('读出最小缺失值','没有可以换位的元素了。输入最小的缺失正数。',board+entry('缺失值'),
      '全部归位时答案是数组长度加一。',gap<0?n+1:gap+1,v=>{
        if(+v!==(gap<0?n+1:gap+1))return '从最左边检查目标值，不能跳过第一个缺口。';
        s.done=true;
      });
    return panel('把值放到对应位置',s.from==null?'选一个 1 到 '+n+' 的数。它的目标格必须还没放好这个数。':'点击目标值为 '+a[s.from]+' 的格子完成交换。',board,
      '只处理 1 到 '+n+'，目标格已有同值时跳过。',s.from==null?i:a[s.from]-1,v=>{
        if(s.from==null){
          if(!movable(null,+v))return a[v]<1||a[v]>n?'这个数超出了可安置范围。':'目标位置已有这个值，交换没有进展。';
          s.from=+v;
        }else{
          if(+v!==a[s.from]-1)return '值 x 应该放入下标 x − 1。';
          swap(a,+v,s.from);s.from=null;
        }
      });
  });

  define([121],({prices:a},s,id,result)=>{
    s.i??=0;s.best??=0;
    const {i,best}=s;
    const board=columns(a,[],j=>i===j?'now':s.buy===j||s.sell===j?'hit':'',j=>j)+
      math('最大利润 '+best+(best?' · 买入日 '+s.buy+' → 卖出日 '+s.sell:''));
    if(i===a.length)return finish('完成所有交易日的比较','每次都只从已经出现的价格中找买入日。',board);
    const min=Math.min(...a.slice(0,i+1)),gain=a[i]-min;
    return panel('更新历史最低价','假设在下标 '+i+' 卖出，点击到今天为止最低的买入价。当天买卖按零利润处理。',board,
      '只比较前 '+(i+1)+' 天，不能用未来的价格买入。',a.indexOf(min),v=>{
        if(+v>i)return '先买后卖，不能回到过去卖出。';
        if(a[v]!==min)return '截至这天还有更低的价格。你选择的收益是 '+(a[i]-a[v])+'。';
        if(gain>best){s.buy=+v;s.sell=i;s.best=gain;}
        s.i++;
      });
  });

  define([55,45],({nums:a},s,id,result)=>{
    s.path??=[0];
    const {path}=s,i=path.at(-1),last=a.length-1,end=Math.min(last,i+a[i]);
    const board=tiles(a,(_,j)=>j,(_,j)=>i===j?'now':path.includes(j)?'hit':'')+
      math('下标路径 '+path.join(' → ')+'　共 '+(path.length-1)+' 跳');
    if(id===55){
      s.far??=0;s.j??=0;
      const j=s.j,far=s.far;
      const frontier=tiles(a,(_,j)=>j,(_,k)=>j===k&&j<=far&&far<last?'now':k<=far?'hit':'',
        (_,k)=>k===far?'边界 '+k:k)+math('目前可达 [0, '+far+'] · 终点 '+last);
      if(s.blocked)return finish('已证明无法到达','每个可达位置都无法跳过下标 '+far+'。',frontier);
      if(far>=last)return finish('终点已经可达','从起点到边界之间的每个位置都能到达，边界已覆盖终点。',frontier);
      const reach=Math.min(last,Math.max(far,j+a[j]));
      return panel('检查可达边界',j>far?'下标 '+j+' 已越过边界。还有能从起点到达的格子没检查吗？':
        '从下标 '+j+' 最多跳 '+a[j]+' 格。点更新后的最远可达格。若不能扩大，就点原边界。',
        frontier+btn('标为不可达','stop'),'比较已有边界和本次能到的最远格。只有所有可达格都检查完才可判定走不通。',j>far?'stop':reach,k=>{
          if(k==='stop'){
            if(j<=far)return '还有可达位置没检查。';
            s.blocked=true;return;
          }
          if(j>far)return '所有可达位置都已检查，下标 '+j+' 已经跳不到了。';
          if(+k!==reach)return '比较已有边界 '+far+' 与 '+j+' + '+a[j]+'，保留更远的一个。超过终点就点末格。';
          s.far=+k;s.j++;
        });
    }
    if(i===last&&path.length-1===result)return finish('用最少的跳数到达终点','共 '+result+' 跳。每跳都要比较能落在哪些格，以及从那里还能跳多远。',board);
    const reach=j=>j+a[j];
    const choices=range(i+1,end);
    const next=end===last?last:choices.reduce((best,j)=>reach(j)>reach(best)?j:best,choices[0]);
    const stuck=i===last||i===end;
    return panel('规划一条跳跃路径',stuck?(i===last?'到达了，但可以只跳 '+result+' 次。':'落在 0 上，无法再向前。')+'撤销后换一个落点。':
      '从下标 '+i+' 最多跳 '+a[i]+' 格，点下一跳的落点。目标是用最少的跳数到达末格。',
      board,stuck?'撤销到上个岔口，寻找能让下一轮跳得更远的位置。':'比较各落点的下标与跳长之和。能直接到终点时直接跳过去。',stuck?null:next,v=>{
        if(stuck)return '撤销后换一个落点，或者重做整条路径。';
        if(+v<=i||+v>end)return '从 '+i+' 只能落在 ['+(i+1)+', '+end+']。';
        path.push(+v);
      });
  });

  define([763],({s:text},s)=>{
    const a=[...text];s.cuts??=[];
    const start=s.cuts.at(-1)??0;
    s.edge??=start;s.scan??=start;
    const {edge,scan}=s;
    const board=tiles(a,(_,i)=>i<start?null:i,(_,i)=>i<start?'hit':i===scan?'now':i<=edge?'hit':'',
      (_,i)=>i===edge?'边界 '+i:i===scan?'检查 '+i:i)+
      chips(s.cuts.map((end,i)=>a.slice(s.cuts[i-1]??0,end).join('')+' · '+(end-(s.cuts[i-1]??0))));
    if(start===a.length)return finish('得到最多的独立片段','没有字符跨越你画出的任何一条分界线。',board);
    const c=a[scan],last=a.lastIndexOf(c),next=Math.max(edge,last);
    return panel('更新第 '+(s.cuts.length+1)+' 段的右边界',
      '看下标 '+scan+' 的 '+show(c)+'。这一段要包住它的所有出现位置，点击更新后的右边界。若不用扩展就点原边界。',
      board+math('本段 ['+start+', '+edge+'] · 正在检查 '+scan),
      '比较原边界和 '+show(c)+' 最后出现的下标，取较远的一个。检查到边界时就可以切开。',next,k=>{
        if(+k<edge)return '已经确定要包含下标 '+edge+'，不能把边界往回缩。';
        if(+k<last)return show(c)+' 在下标 '+last+' 还会出现，切得太早。';
        if(+k>next)return '当前只需要覆盖到 '+next+'。再往后可能会少切一段。';
        s.edge=next;s.scan++;
        // 在本段已经出现过的字符，它的最远位置已计入，无需反复确认。
        while(s.scan<=s.edge&&a.indexOf(a[s.scan])<s.scan)s.scan++;
        if(s.scan>s.edge){
          s.cuts.push(s.scan);
          s.edge=s.scan;
        }
      });
  });

  // 解释使用操作前后的真实局面，重练时即使选了另一条合法路径也能对上。
  const {guide}=lab.practiceKit;
  guide(1,'找两个不同位置的数凑出目标。用表记住左边见过的值和位置。',({nums,target},b,a,k)=>{
    const x=nums[b.i],need=target-x;
    if(!b.checked)return target+' − ('+x+') = '+need+'，所以只需要在旧记录里找 '+need+'。';
    return k==='store'?'左边还没出现 '+need+'。现在才存入 '+x+'，就不会把同一格用两次。':
      '下标 '+a.match+' 和 '+b.i+' 不同，'+need+' + '+x+' = '+target+'，可以停止。';
  },'目标是 6，数组 [3, 3] 和 [3] 都有解吗？','只有前者有解。第二个 3 能查到第一个 3。只有一格时，查表时表还是空的。');
  guide(49,'把字母相同、每种字母次数也相同的单词放进同一组。',({strs},b,a,k)=>{
    const word=strs[b.selected??+k],key=[...word].sort().join('');
    return b.selected==null?show(word)+' 排序后是 '+show(key)+'。排序消除了位置差异，保留了重复次数。':
      show(key)+(k==='new'?' 第一次出现，建立新组。':' 已有对应的组，直接加入即可。');
  },'把每个词的字母去重再排序，能区分 aab 和 abb 吗？','不能。两者去重后都是 ab。保留重复字母才能看出 a 和 b 的数量不同。');
  guide(128,'从每段最小的数出发，每次找大 1 的数，比较各段长度。',({nums},b,a,k)=>{
    const x=[...new Set(nums)][k];
    return (b.run.length?x+' 比上一个数大 1，接成第 '+(b.run.length+1)+' 项。':(x-1)+' 不在集合里，所以 '+x+' 可以开头。')+
      (!a.run.length?'找不到 '+(x+1)+'，本段结束，最长为 '+a.best.length+'。':'');
  },'输入 [4, 2, 3, 2]，为什么长度不是 4？','连续性按数值判断。两个 2 占同一项，去重后从 2 开始只走到 3、4。');
  guide(283,'把零移到末尾，保持非零数原来的先后顺序。',(_,b,a,k)=>
    (b.j===+k?b.a[k]+' 已在正确位置，无需交换。':b.a[k]+' 换到下标 '+b.j+'，零移到下标 '+k+'。')+'前 '+a.j+' 格已按原顺序放好。',
    '在 [0, 1, 2] 中直接交换首尾，零也在最后，为什么不行？','得到 [2, 1, 0]，原来排在前面的 1 被越过了。每次只能搬最靠前的非零数。');
  guide(11,'找容水面积最大的两块板。先算面积，再舍弃不可能改进答案的一端。',({height:h},b,a,k)=>{
    const w=b.r-b.l,m=Math.min(h[b.l],h[b.r]);
    return b.measured?'舍弃高度 '+h[k]+' 的板。若保留它，水位最多为 '+m+'，宽度又会小于 '+w+'，面积无法增大。':
      '宽 '+w+' × 短板高 '+m+' = '+w*m+'，'+(a.score>b.score?'刷新了最大面积。':'没有超过最大面积 '+a.score+'。');
  },'两块板一样高时，为什么能任选一端舍弃？','保留其中任一端都会把水位限制在原高度以内，缩短宽度无法更优，所以两端都可以安全排除。');
  guide(42,'从两端向内算每一列的积水，累加水量。注意分清柱高和这一侧见过的最高墙。',({height:h},b,a,k)=>{
    if(b.pivot==null)return '这端高 '+h[k]+'，不高于对岸 '+h[+k===b.l?b.r:b.l]+'。此前遇到的本侧高墙也有足够高的对岸，可以先算这一列。';
    const i=b.pivot,w=i===b.l?a.lm:a.rm;
    return '本侧最高墙 '+w+' − 柱高 '+h[i]+' = '+k+'。'+(+k?'累计积水 '+a.score+'。':'柱子到达水面，这一列不积水。');
  },'高度 [3, 0, 1, 3] 中间两列为什么存水不同？','水面都在高度 3。第一列低地能装 3，第二列的柱子占了 1，只能装 2。');
  guide(15,'数组已排序。固定一个数，移动左右两端，让三数和等于 0，且每组只收一次。',({nums},b,a,k)=>{
    const v=nums.slice().sort((x,y)=>x-y),sum=v[b.i]+v[b.l]+v[b.r];
    return (k==='take'?'收下 '+show(a.found.at(-1))+'，跳过相同值以免重复。':sum<0?'和为 '+sum+'，右端再往左只会更小或不变，所以移走左端。':'和为 '+sum+'，左端再往右只会更大或不变，所以移走右端。')+
      (b.i!==a.i?'两端相遇，这个固定值已查完。':'');
  },'输入 [0, 0, 0, 0]，能收集多少组？','只有一组 [0, 0, 0]。不同下标可以组成相同数值组合，题目按数值去重。');
  const windowChange=(s,b,a)=>a.l>b.l?'移出 '+show([...s][b.l]):'读入 '+show([...s][b.r]);
  guide(3,'让窗口里每个字符最多出现一次，记下符合条件的最长长度。',({s},b,a)=>{
    const w=[...s].slice(a.l,a.r),repeat=w.find((c,i)=>w.indexOf(c)!==i);
    return windowChange(s,b,a)+' 后，'+(repeat!=null?show(repeat)+' 仍有重复，要从左边逐个移出。':'窗口无重复，长度 '+w.length+'，目前最长 '+[...a.best].length+'。');
  },'读到 abba 的第二个 b，移走 a 就够了吗？','不够。剩下 bb 仍有重复，还要移出第一个 b。直到窗口合法才能比较长度。');
  guide(76,'窗口要包含目标每个字符所需的次数。缺字就扩大，够了就尝试缩短。',({s,t},b,a)=>{
    const w=[...s].slice(a.l,a.r),lack=[...t].find(c=>w.filter(x=>x===c).length<[...t].filter(x=>x===c).length);
    return windowChange(s,b,a)+' 后，'+(lack==null?'所有字符都够了。当前长 '+w.length+'，最短 '+[...a.best].length+'，可以尝试收缩。':'还缺 '+show(lack)+'，再缩也补不齐。');
  },'目标改成 AAB，窗口 AB 算覆盖吗？','不算。窗口只有一个 A，还缺一个 A。检查每种字符的次数才能判断是否覆盖。');
  guide(438,'保持与目标一样的长度。每种字符的数量都相同时，记下窗口起点。',({s,p},b,a,k)=>{
    if(k==='save')return '窗口的字母次数完全匹配，记下左端 '+b.l+'。接下来仍可检查重叠窗口。';
    const w=[...s].slice(a.l,a.r),d=[...p].length-w.length;
    return windowChange(s,b,a)+' 后，'+(d?'还差 '+d+' 格才与目标等长。':w.sort().join('')===[...p].sort().join('')?'所有差额为 0，命中了一个异位词。':'长度已够，但字符次数不同，这个起点不匹配。');
  },'在 abab 里找 ab 的异位词，找到第一个 ab 后可以直接跳两格吗？','会漏掉下标 1 的 ba。窗口每次移动一格，才能找到 0、1、2 三个起点。');

  guide(560,'固定右端，用当前总和减去前面一段的和。每种减法对应一个连续区间。',({nums,k},b,a,v)=>{
    const i=b.prefix.length-1,sum=b.prefix[i]+nums[i];
    return !b.checked?sum+' − ('+v+') = '+k+'。每找到一个这样的旧和，就多一个起点。':
      v==='push'?'先查完再存入 '+sum+'，避免把当前和减去自己，误算空区间。':
      '从下标 '+v+' 到 '+i+' 的和为 '+sum+' − ('+b.prefix[v]+') = '+k+'，已找到 '+a.total+' 个区间。';
  },'数组 [0, 0]，目标是 0，为什么共有三个区间？','第一格单独算一次。到第二格时，之前已有两个和为 0 的起点，可以取第二格或两格一起。');
  guide(53,'先求必须以每一格结尾的最大和，再从这些和里选最大的。',({nums},b,a,k)=>{
    const i=b.ends.length,last=b.ends.at(-1);
    return (i===0?'第一段不能为空，只能选 '+nums[i]+'。':last>0?'左段贡献 '+last+'，接上 '+nums[i]+' 得 '+k+'。':'左段贡献 '+last+'，接上不会更好，从 '+nums[i]+' 重新开始即可。')+'到目前为止最大和是 '+Math.max(...a.ends)+'。';
  },'数组全是负数，能直接返回 0 吗？','不能，至少要选一格。每次从当前格重新开始，最终最大和就是最接近 0 的那个负数。');
  guide(56,'按左端点从小到大处理。每次只和合并结果的最后一段做比较。',(_,b,a,k)=>{
    if(b.j==null)return '取出 '+show(b.left[k])+'。后面各段的起点不会更早，已分开的前几段不会再被接上。';
    const [l,r]=b.left[b.j],last=b.out.at(-1);
    return !last?'第一段直接作为比较的基准。':k==='new'?l+' 大于上一段终点 '+last[1]+'，中间有空隙，需要新一段。':
      l+' 没越过 '+last[1]+'，两段相交。终点取 '+last[1]+' 和 '+r+' 中较大的 '+k+'。';
  },'把 [2, 3] 合到 [1, 6] 时，右端点要改成 3 吗？','不用。小段已完全包含在大段内。保留较远的终点 6 才不会丢掉覆盖范围。');
  guide(189,'先把整个数组反转，让尾段移到前面，再分别反转两段恢复内部顺序。',({nums,k},b,a,v)=>{
    const n=nums.length,d=k%n,[l,r]=[[0,n-1],[0,d-1],[d,n-1]][b.stage];
    return b.from==null?'下标 '+v+' 离左端 '+l+' 有 '+(+v-l)+' 格。配对位置要离右端 '+r+' 同样远。':
      '交换 '+b.a[b.from]+' 和 '+b.a[v]+'。'+(b.stage===0?'整体反转会让最后 '+d+' 项来到最前面。':'两项恢复了段内次序，不会回到另一段。');
  },'长度 5 的数组向右移 7 步，前段应该有几项？','绕一圈 5 步后回到原位，所以相当于右移 2 步，原来的最后两项成为前段。');
  guide(238,'把每格左边和右边的数分开乘，再合起来，正好跳过自己。',({nums},b,a,k)=>{
    const n=nums.length,i=b.steps<n?b.steps:2*n-1-b.steps;
    return b.steps<n?(i?'左侧已有 '+i+' 项，乘积是 '+k+'。':'左边为空，先写乘法的起点 1。')+'下标 '+i+' 的数不乘进本格。':
      '左边的积 '+b.out[i]+' × 右边的积 '+b.product+' = '+k+'，两边都没有用到当前值 '+nums[i]+'。';
  },'数组 [2, 0, 3] 有一个零，为什么仍能算出 [0, 6, 0]？','左右相乘无需做除法。只有中间那格排除了零，得到 2 × 3，其余格都乘到了零。');
  guide(41,'让 1 到数组长度之间的数占据自己的目标格。排完后从左往右找缺口。',(_,b,a,k)=>{
    if(a.done)return +k>b.a.length?'所有目标格都对，下一项 '+k+' 就是缺失值。':'前 '+(+k-1)+' 格都匹配，目标 '+k+' 的位置却是 '+b.a[+k-1]+'。';
    return b.from==null?b.a[k]+' 在有效范围内，而且目标格里还没有它。':'下标 '+k+' 现在放好了 '+a.a[k]+'，换出来的 '+a.a[b.from]+' 还可以继续检查。';
  },'遇到 [1, 1]，为什么第二个 1 不用再和第一个交换？','目标格已经是 1，再交换数组不会改变，甚至会无限循环。检查第二格就能看出缺少 2。');
  guide(121,'逐日假设今天卖出。找截至今天的最低价，比较每次可能赚到的差价。',({prices},b,a,k)=>
    '卖价 '+prices[b.i]+' − 最低价 '+prices[k]+' = '+(prices[b.i]-prices[k])+'。'+(a.best>b.best?'利润新高为 '+a.best+'。':'没有更高收益，保留 '+a.best+'。'),
    '价格 [5, 3, 1] 的最高价和最低价相差 4，能赚 4 吗？','不能。最低价在最后，无法先买后卖。允许不交易，所以最大利润为 0。');
  guide(55,'判断能否到达末格。边界之内的格子都可达，依次检查它们能把边界推到哪里。',({nums},b,a,k)=>
    k==='stop'?'下标 '+b.far+' 以内的起跳点都已检查，没有一个能跨过边界。':
      b.j+' + '+nums[b.j]+' = '+(b.j+nums[b.j])+'。'+(a.far>b.far?'可达范围从 [0, '+b.far+'] 扩展到 [0, '+a.far+']。':'没超过原边界 '+b.far+'，已能到的格子仍然可达。'),
    '看到 0 就表示失败吗？比较 [2, 0, 1] 和 [1, 0, 1]。','第一组能从下标 0 直接越过零。第二组只能到下标 1，那里的零让边界无法再扩大。');
  guide(45,'从起点跳到末格，尽量少跳。比较各落点下一次能到多远。',({nums},b,a,k,result)=>{
    const i=b.path.at(-1),end=nums.length-1;
    if(+k===end)return a.path.length-1===result?'这一跳已到终点，共 '+result+' 跳，无法再少。':'抵达终点，但比最短路径多了 '+(a.path.length-1-result)+' 跳，可以回退。';
    const best=Math.min(end,Math.max(...range(i+1,Math.min(end,i+nums[i])).map(j=>j+nums[j])));
    return '落在 '+k+'，下一跳最远可到 '+Math.min(end,+k+nums[k])+'。'+(+k+nums[k]<best?'别的落点能到 '+best+'，可以撤销比较。':'已达到这一轮能覆盖的最远位置。');
  },'在 [2, 3, 1, 1, 4] 中，第一跳直接跳两格更快吗？','落在下标 2 后只能再走一格。先落在下标 1，就能直接跳到 4，全程只用两跳。');
  guide(763,'切出尽量多的片段。同一字符必须留在同一段。只检查首次出现的字母，边界内全部查完就自动切开。',({s},b,a,k)=>{
    const word=[...s],c=word[b.scan],last=word.lastIndexOf(c);
    return show(c)+' 最后出现在 '+last+'，'+(+k>b.edge?'右边界从 '+b.edge+' 扩展到 '+k+'。':'原边界 '+b.edge+' 已经够远。')+
      (a.cuts.length>b.cuts.length?'段内所有字母都查完了，切出长度 '+(+k+1-(b.cuts.at(-1)??0))+'。':'还要检查这段里的其他字母。');
  },'在 abacb 中，看到第二个 a 就能切吗？','还不能。中间的 b 在末尾会再次出现，边界要延长到最后一个 b，整串只能分成一段。');
})(window.XingtuAlgoLab);
