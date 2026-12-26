/* 位运算、投票、分区、排列与隐式环。 */
(function(lab){
  'use strict';
  const {define,list,check,row,seq,label,math,range,decide,chips}=lab.lessonKit;
  const nums={nums:'数组'};
  const frequencies=a=>{
    const counts=new Map();
    for(const x of a) counts.set(x,1+(counts.get(x)||0));
    return [...counts.values()];
  };
  define([136],nums,({nums:a},add)=>{
    list(a,1,15,-128,127);
    const counts=frequencies(a);
    check(counts.filter(n=>n===1).length===1&&counts.every(n=>n<=2),'仅有一个数出现一次，其余数都应恰好出现两次。');
    const bits=(name,x,mask)=>'<div class="ls-bits"><span>'+name+' '+x+'</span>'+
      (x&255).toString(2).padStart(8,'0').split('').map((v,j)=>
        '<b class="'+(mask&(128>>j)?'hit':'')+'">'+v+'</b>').join('')+'</div>';
    let acc=0;
    for(const [i,x] of a.entries()){
      const prev=acc;
      acc^=x;
      const board=row(a,i,range(0,i-1))+label('8 位补码 · 绿色位会翻转')+bits('原值',prev,x)+bits('⊕',x,x);
      if(i===0||i===a.length-1){
        const bit=x&1;
        decide(add,'看最右边的一位','异或逐位计算，每一位互不影响。',board,
          '最低位执行异或后是多少？','0','1',!(acc&1),
          (prev&1)+' ⊕ '+bit+' = '+(acc&1)+'，相同为 0，不同为 1。');
      }
      add('异或得到 '+acc,'同一个数翻转同一批位两次，效果相互抵消。',board+bits('结果',acc,x));
    }
    return acc;
  });

  define([169],nums,({nums:a},add)=>{
    list(a,1,17,-999,999);
    check(frequencies(a).some(n=>n>a.length/2),'数组中需要有一个出现次数严格超过一半的值。');
    let candidate,count=0;
    const votes=()=>label('尚未抵消的票 · '+count)+chips(count?Array(count).fill(candidate):['空']);
    for(const [i,x] of a.entries()){
      const before=row(a,i)+votes();
      const match=x===candidate;
      if(!count){
        decide(add,'票数归零','前面的票已经两两抵消。',before,'读到 '+x+'，如何处理？','让 '+x+' 成为候选','忽略这一票',true,
          '从当前元素重新计票，候选为 '+x+'，票数为 1。');
        candidate=x;count=1;
      } else {
        if(i===1||i===a.length-1)
          decide(add,'候选为 '+candidate,'新来的票是 '+x+'。',before,'这张票怎样处理？','增加一票','抵消一票',match,
            match?'支持当前候选，计数加一。':'移除两个不同值，多数元素在剩余元素中仍然占多数。');
        count+=match?1:-1;
      }
      add('剩余 '+count+' 票','绿色标出已读的元素，票数是抵消后的净值。',row(a,-1,range(0,i))+votes());
    }
    add('多数元素为 '+candidate,'题目保证有严格多数。每次抵消最多拿走其中一票，因此最后的候选就是答案。',votes());
    return candidate;
  });

  define([75],{nums:'颜色数组（红 0、白 1、蓝 2）'},({nums},add)=>{
    list(nums,1,18,0,2);
    const a=nums.slice();
    let l=0,r=a.length-1,i=0;
    const board=()=>'<div class="ls-colors">'+a.map((v,j)=>
      '<div class="'+(i===j?'now':j<i||j>r?'hit':'')+'"><small>'+[j===l?'L':'',j===i?'i':'',j===r?'R':''].filter(Boolean).join('·')+
      '</small><b data-color="'+v+'">'+v+'</b><span>'+j+'</span></div>').join('')+'</div>'+
      label('左端红 · 中间白 · 虚线待查 · 右端蓝');
    const seen=new Set();
    while(i<=r){
      const x=a[i],why=['把红色换到左边界，左边界和扫描位置一同前进。','白色位于中段，只推进扫描位置。','把蓝色放到右边界。换回来的颜色还没检查，扫描位置要停留。'][x];
      if(!seen.has(x)){
        decide(add,'处理下标 '+i,'一轮只处理扫描位置的一种颜色。',board(),
          x===2?'与右端交换后，i 要前进吗？':'当前颜色要放在哪里？',
          x===2?'i 保持原位':'换到左边界',x===2?'i 前进':'留在中段',x!==1,why);
        seen.add(x);
      }
      if(x===0){[a[l],a[i]]=[a[i],a[l]];i++;l++;}
      else if(x===1) i++;
      else {[a[r],a[i]]=[a[i],a[r]];r--;}
      add(['扩展红区','扩展白区','扩展蓝区'][x],why,board());
    }
    return a;
  });

  define([31],nums,({nums},add)=>{
    list(nums,1,15,0,999);
    const a=nums.slice(),n=a.length;
    let i=n-2;
    for(;i>=0&&a[i]>=a[i+1];i--)
      add('从右找升序对',a[i]+' ≥ '+a[i+1]+'，这一段已是降序或相等，单独调整它无法变大。',row(a,i,range(i+1,n-1)));
    if(i>=0){
      let j=n-1;
      while(a[j]<=a[i]) j--;
      const choices=seq(n).map(k=>k>i?'下标 '+k:undefined);
      if(i<n-2) add('找到转折点 '+a[i],'后缀从左到右非递增。增大转折点，并让增量尽量小。',
        row(a,i,[],{[i]:'转折'},choices),
        ['点击从右数首个大于 '+a[i]+' 的后继。',choices[j],choices[j===i+1?j+1:j-1],
          '选下标 '+j+' 的 '+a[j]+'。从右找能保留后缀的非递增顺序，随后一次反转即可。']);
      else decide(add,'找到转折点 '+a[i],'后缀只有一项。',row(a,i,[j]),
        '交换这两项，排列会怎样变化？','变小','变大',false,a[i]+' < '+a[j]+'，更大的数会移到前面。');
      [a[i],a[j]]=[a[j],a[i]];
      add('交换转折点和后继','左侧前缀已经增大。后缀仍然非递增，可以通过反转把它变到最小。',row(a,i,[j]));
    }
    decide(add,'整理后缀',i<0?'整个数组已是最大排列，需要回绕。':'让剩下的部分尽可能小。',row(a,-1,range(i+1,n-1)),
      '哪个范围要恢复升序？','从下标 '+(i+1)+' 到末尾',i<0?'保持最大排列':'从下标 '+i+' 到末尾',true,
      i<0?'找不到转折点，要整体反转。':'保留刚换好的下标 '+i+'，只反转右边的部分。');
    for(let l=i+1,r=n-1;l<r;l++,r--){
      [a[l],a[r]]=[a[r],a[l]];
      add('反转后缀','两端向内交换。',row(a,l,[r],{[l]:'左',[r]:'右'}));
    }
    return a;
  });

  define([287],nums,({nums:a},add)=>{
    list(a,2,16,1,Array.isArray(a)?a.length-1:15);
    check(frequencies(a).filter(n=>n>1).length===1,'请确保只有一种数重复，所有值都在 1 到数组长度减一之间。');
    let slow=a[0],fast=a[0];
    const board=()=>row(a,slow,[fast],{[slow]:'慢',[fast]:slow===fast?'慢·快':'快'})+
      label('把下标看作节点，数组值是下一跳')+
      chips(a.map((v,i)=>i+' → '+v),slow)+math('慢在 '+slow+' · 快在 '+fast);
    let round=0;
    do {
      const next=a[a[fast]];
      if(!round++) decide(add,'在隐式链表里追赶','慢指针沿箭头走一步，快指针走两步。',board(),
        '快指针这轮会到哪个下标？',String(next),String(next===a[fast]?0:a[fast]),true,
        '从 '+fast+' 出发，依次经过 '+a[fast]+' 和 '+next+'。');
      slow=a[slow];fast=next;
      add(slow===fast?'在环内相遇':'继续追赶','环内相遇只能确定存在环，还要定位入口。',board());
    }while(slow!==fast);
    slow=a[0];
    decide(add,'重置慢指针','慢指针回到起点 nums[0]，快指针留在相遇点。',board(),
      '接下来两根指针怎样移动？','保持一快一慢','以相同速度前进',false,
      '两指针到环入口的距离相差整圈，同速前进，首次重合处就是入口。');
    while(slow!==fast){
      slow=a[slow];fast=a[fast];
      add('同步走一步','每根指针都只沿一条箭头移动。',board());
    }
    const from=seq(a.length).filter(i=>a[i]===slow);
    add('入口 '+slow+' 就是重复数','下标 '+from.join('、')+' 都指向 '+slow+'。',row(a,-1,from)+math(from.join('、')+' → '+slow));
    return slow;
  });
})(window.XingtuAlgoLab);
