/* 区间缩小与覆盖范围。绿色标出候选，黄色标出本次比较。 */
(function(lab){
  'use strict';
  const {define,check,list,integer,seq,row,label,math,chips,range,decide,esc}=lab.lessonKit;
  const targetFields={nums:'数组',target:'目标值'};
  const validateTarget=x=>check(integer(x,-9999,9999),'请输入 −9999 到 9999 之间的目标整数。');
  const sorted=a=>a.every((v,i)=>!i||a[i-1]<=v);
  function rotated(a) {
    list(a,1,16,-999,999);
    const drops=a.filter((v,i)=>v>a[(i+1)%a.length]).length;
    check(drops<=1&&new Set(a).size===a.length,'请填写无重复的升序数组，允许把一段前缀整体移到末尾。');
  }
  function bounds(a,l,m,r) {
    const tags=a.map((_,i)=>[i===l?'L':'',i===m?'M':'',i===r?'R':''].filter(Boolean).join('·'));
    return row(a,m,range(l,r),tags);
  }
  define([33],targetFields,({nums:a,target:t},add)=>{
    rotated(a);validateTarget(t);
    let l=0,r=a.length-1;
    while(l<=r){
      const m=(l+r)>>1,board=bounds(a,l,m,r)+math('目标 '+t+' · 中点 '+a[m]);
      if(a[m]===t){
        decide(add,'中点命中','数组中的值互不重复。',board,'此时返回什么？','下标 '+m,'继续二分',true,'目标和中点值相等，可以直接返回下标。');
        return m;
      }
      const leftSorted=a[l]<=a[m];
      const keepLeft=leftSorted?a[l]<=t&&t<a[m]:!(a[m]<t&&t<=a[r]);
      const interval=leftSorted?'['+a[l]+', '+a[m]+')':'('+a[m]+', '+a[r]+']';
      decide(add,'先识别有序的一侧','跨过旋转点的一段可能无序，另一段一定有序。',board+label((leftSorted?'左':'右')+'半有序 · 值域 '+interval),
        '排除中点后往哪一侧找？','← 左半','右半 →',keepLeft,
        t+(keepLeft===leftSorted?' 落在 ':' 不在 ')+interval+'，保留'+(keepLeft?'左':'右')+'半。');
      if(keepLeft) r=m-1;else l=m+1;
    }
    add('候选区间已空','左边界超过了右边界，返回 −1。',row(a)+math('L = '+l+'  >  R = '+r));
    return -1;
  });

  define([153],{nums:'旋转后的数组'},({nums:a},add)=>{
    rotated(a);
    let l=0,r=a.length-1;
    while(l<r){
      const m=(l+r)>>1,right=a[m]>a[r];
      decide(add,'用右端定位断点','比较中点和右端，判断最小值可能在哪个区间。',bounds(a,l,m,r)+math('M = '+a[m]+'    R = '+a[r]),
        '哪一段可能含有最小值？','[L, M]','[M + 1, R]',!right,right?
          '中点比右端大，下降发生在它之后，排除中点。':'从中点到右端递增，中点本身也可能是最小值。');
      if(right) l=m+1;else r=m;
    }
    add('左右重合','最终位置 '+l+' 存放的是最小值。',row(a,l,[],{[l]:'最小'})+math('min = '+a[l]));
    return a[l];
  });

  define([34],targetFields,({nums:a,target:t},add)=>{
    list(a,0,16,-999,999);validateTarget(t);
    check(sorted(a),'请输入非递减数组，可以有重复值。');
    if(!a.length) {
      decide(add,'检查空数组','左右边界一开始都在下标 0。',math('[0, 0)'),
        '当前区间内还能取中点吗？','取下标 0','直接返回 [-1, -1]',false,'右端不在区间内，不能读取空数组的第一个元素。');
      return [-1,-1];
    }
    function bound(upper){
      const rule=upper?' > ':' ≥ ';
      let l=0,r=a.length;
      while(l<r){
        const m=(l+r)>>1,pass=upper?a[m]>t:a[m]>=t;
        const why=pass?'满足条件，首个合格位置可能更靠左，把右界设为中点。':'不满足条件，中点和它左边的值都可以排除。';
        const board=row(a,m,range(l,r-1),{[l]:'L',[m]:m===l?'L·M':'M'})+math('['+l+', '+r+')   '+a[m]+rule+t+' ?');
        if(l===0&&r===a.length||a[m]===t)
          decide(add,'找第一个'+rule+t+' 的位置','右端点不在待查区间内。',board,
            '如何更新半开区间？','R = '+m,'L = '+(m+1),pass,why);
        else add('继续缩小范围',why,board);
        if(pass) r=m;else l=m+1;
      }
      add(upper?'得到右侧开边界':'得到左边界','第一个'+rule+t+' 的插入点是 '+l+'。',row(a,l)+math((upper?'upper':'lower')+' = '+l));
      return l;
    }
    const first=bound(false);
    if(a[first]!==t){
      add('目标不存在','左边界越界或该处的值不等于目标。',row(a,first)+math('[−1, −1]'));return [-1,-1];
    }
    const last=bound(true)-1;
    add('闭区间需要退一格','第一个严格大于目标的位置减一，就是最后一个目标值。',row(a,-1,range(first,last))+math('['+first+', '+last+']'));
    return [first,last];
  });

  define([4],{nums1:'升序数组 A',nums2:'升序数组 B'},({nums1,nums2},add)=>{
    for(const a of [nums1,nums2]) list(a,0,12,-999,999);
    const swapped=nums1.length>nums2.length,[a,b]=swapped?[nums2,nums1]:[nums1,nums2];
    check(b.length&&sorted(a)&&sorted(b),'两个数组均需非递减，且至少有一个元素。');
    const size=a.length+b.length,half=Math.ceil(size/2);
    const num=x=>Number.isFinite(x)?String(x):x<0?'−∞':'+∞';
    const cut=(v,i,name)=>'<div class="ls-cut"><strong>'+name+'</strong><div>'+v.slice(0,i).join('  ')+
      '</div><div>'+v.slice(i).join('  ')+'</div></div>';
    let l=0,r=a.length;
    while(l<=r){
      const i=(l+r)>>1,j=half-i;
      const x=a[i-1]??-Infinity,y=a[i]??Infinity,u=b[j-1]??-Infinity,v=b[j]??Infinity;
      const board=label('左侧共 '+i+' + '+j+' = '+half+' 项 · 空侧用无穷表示')+
        cut(a,i,swapped?'B':'A')+cut(b,j,swapped?'A':'B')+
        math(num(x)+' ≤ '+num(v)+'   且   '+num(u)+' ≤ '+num(y)+' ?');
      if(x<=v&&u<=y){
        const left=Math.max(x,u),right=Math.min(y,v),odd=size%2;
        decide(add,'交叉比较通过','两个左端最大值都没有超过对方右侧的最小值。',board,
          '共有 '+size+' 项，中位数怎么取？','左侧最大值','左右边界平均值',odd,
          odd?'左侧多一项，它的最大值正好居中。':'两侧等长，取 '+left+' 和 '+right+' 的平均数。');
        const result=odd?left:(left+right)/2;
        add('读取中位数','分割保证了左侧所有元素都不大于右侧。',board+math((odd?left:'('+left+' + '+right+') ÷ 2')+' = '+result));
        return result;
      }
      const tooMany=x>v;
      decide(add,'移动较短数组的分割线','上面一行每少取一个，下面一行就要多取一个。',board,
        '上面的切口该往哪边移动？','← 少取','多取 →',tooMany,
        tooMany?x+' > '+v+'，上行左侧放多了。':u+' > '+y+'，下行左侧放多了。');
      if(tooMany) r=i-1;else l=i+1;
    }
  });

  // 每个箭头都从可达位置出发，45 额外标记同一跳数覆盖的层。
  define([55,45],{nums:'各位置的最大跳长'},({nums:a},add,id)=>{
    list(a,1,16,0,99);
    const goal=a.length-1,levels=id===45;
    let end=0,far=0,jumps=0;
    const arcs=[];
    const board=i=>{
      const tags=a.map((_,j)=>[i===j?'i':'',levels&&end===j?'层末':'',far===j?'远':''].filter(Boolean).join('·'));
      const w=a.length*44;
      const paths=arcs.map(([from,to],k)=>{
        const x=from*44+22,y=to*44+22;
        return '<path d="M'+x+' 65 Q'+(x+y)/2+' '+Math.max(-40,40-(y-x)*.46)+' '+y+' 65 l -7 -6 m 7 6 l 2 -9" fill="none" stroke="'+(k===arcs.length-1?'#ffdc82':'#5096c4')+'" stroke-width="2"/>';
      }).join('');
      return '<svg class="ls-jumps" aria-hidden="true" viewBox="0 0 '+w+' 104">'+paths+a.map((v,j)=>
        '<rect x="'+(j*44+3)+'" y="68" width="38" height="32" rx="6" fill="'+(i===j?'#ffdc82':j<=far?'#175453':'#233857')+'"/>'+
        '<text x="'+(j*44+22)+'" y="90" fill="'+(i===j?'#14203a':'white')+'" text-anchor="middle">'+v+'</text>').join('')+'</svg>'+
        chips(tags.flatMap((t,j)=>t?[t+' = '+j]:[]))+math((levels?'已跳 '+jumps+' 次 · ':'')+'可达 [0, '+far+'] · 终点 '+goal);
    };
    for(let i=0;i<goal;i++){
      if(i>far) break;
      const reach=Math.min(goal,i+a[i]),next=Math.max(far,reach);
      if(!levels) {
        const why=reach>far?'从这里能把可达范围延伸到 '+reach+'。':'原来的覆盖范围已经包含这个落点。';
        if(i<2||i===far)
          decide(add,'从下标 '+i+' 试跳','本次落点不超过 '+i+' + '+a[i]+'，超过终点按终点算。',board(i),
            '如何更新可达上界？','保持 '+far,'向右扩展',reach<=far,why);
      }
      if(next>far) arcs.push([i,next]);
      far=next;
      if(levels){
        if(i===end||i===1)
          decide(add,'扫描第 '+jumps+' 跳能覆盖的位置','先汇总这一层的最远落点，抵达层末再增加跳数。',board(i),
            '扫描到 '+i+'，现在要增加跳数吗？','进入下一层','继续扫描',i===end,
            i===end?'本层已遍历完，新一层可达 '+far+'。':'本层还有其他起跳点可比较。');
        if(i===end){
          check(far>i,'跳跃游戏 II 要求终点可达。当前最远只能到下标 '+far+'。');
          end=far;jumps++;
          add('更新第 '+jumps+' 跳的边界','这一步可以到达下标 '+end+'，下一轮在新范围内寻找更远落点。',board(i));
          if(end===goal) break;
        } else add('记录当前层的最远落点','本轮还没扫描到边界，暂不增加跳数。',board(i));
      } else {
        add('更新最远落点','取原覆盖范围和本次落点的较大值。',board(i));
        if(far===goal) break;
      }
    }
    add(far===goal?'终点已覆盖':'遇到无法跨过的缺口',far===goal?
      levels?'最少需要 '+jumps+' 跳。':'从起点可以到达最后一格。':'所有可达点都无法越过下标 '+far+'。',board(goal===far?goal:far));
    return levels?jumps:far===goal;
  });

  define([763],{s:'待划分的字符串'},({s},add)=>{
    check(typeof s==='string'&&integer([...s].length,1,32),'请输入 1 至 32 个字符。');
    const a=[...s],last=new Map(),parts=[];
    a.forEach((ch,i)=>last.set(ch,i));
    let l=0,end=0;
    const slices=()=>'<div class="ls-slices">'+parts.map(v=>'<b>'+esc(v.join(''))+' · '+v.length+'</b>').join('')+'</div>';
    for(const [i,c] of a.entries()){
      end=Math.max(end,last.get(c));
      const view=row(a,i,range(l,end),{[end]:'边界'})+math(c+' 最后出现于 '+last.get(c)+' · 当前段至少到 '+end)+slices();
      const why=i===end?'这一段的所有字符都不会在后面出现，现在就能切开。':'还要覆盖到下标 '+end+'，现在切会拆散相同字符。';
      if(!i||i===end) decide(add,'追踪 '+c+' 的末次出现','扫描时只向右延伸当前段的必要边界。',view,'能在下标 '+i+' 后切开吗？','切开','继续延伸',i===end,why);
      else add('扫描下标 '+i,why,view);
      if(i===end){parts.push(a.slice(l,i+1));l=i+1;}
    }
    add('得到 '+parts.length+' 个独立片段','在每个最早可切的位置分段，因此段数最多。',slices()+math(parts.map(v=>v.length).join(' + ')+' = '+a.length));
    return parts.map(v=>v.length);
  });
})(window.XingtuAlgoLab);
