/* 可回放的局部递推：显示依赖状态、待填单元和本轮更新，尚未处理的状态用点标记。 */
(function (lab) {
  'use strict';
  const {define,check,list,integer,seq,esc,row,label,math,chips,range,decide}=lab.lessonKit;
  const array={nums:'数组'};
  const word={s:'字符串'};
  function line(values,now=-1,marks=[],base=0) {
    return '<div class="ls-rail">'+values.map((value,i)=>'<span class="'+
      (now===i?'now':marks.includes(i)?'hit':'')+'"><b>'+esc(value)+'</b><small>'+(i+base)+'</small></span>').join('')+'</div>';
  }

  define([118],{numRows:'行数（1 至 10）'},({numRows},add)=>{
    check(integer(numRows,1,10),'画板支持 1 至 10 行。');
    const triangle=[];
    function view(i,j) {
      return '<div class="ls-pascal">'+triangle.map((r,t)=>'<div>'+r.map((v,k)=>
        '<b class="'+(t===i&&k===j?'now':t===i-1&&(k===j-1||k===j)?'hit':'')+'">'+esc(v)+'</b>').join('')+'</div>').join('')+'</div>';
    }
    decide(add,'从顶点开始','每行左右两端的格子只有一个方向能通向上一行。',math('？'),
      '顶点和两条外边应填什么？','0','1',false,'第一个数定为 1，此后两端都继承上一行的 1。');
    for(let i=0;i<numRows;i++) {
      const r=seq(i+1).map(k=>k===0||k===i?1:'·');
      triangle.push(r);
      add('第 '+(i+1)+' 行 · 写入边界',i<2?'这一行只有边界格。':'从左向右计算中间格，每个格子都由上方两格决定。',view());
      for(let j=1;j<i;j++) {
        const a=triangle[i-1][j-1], b=triangle[i-1][j];
        const why='左上 '+a+' 加右上 '+b+' 得到 '+(a+b)+'。';
        if(j===Math.floor(i/2)) {
          decide(add,'补上第 '+(j+1)+' 格','看绿色的两个来源，预测黄色格。',view(i,j),
            '这里应该填几？',String(a+b-1),String(a+b),false,why);
        }
        r[j]=a+b;
        add('合并上方两项',why,view(i,j)+math(a+' + '+b+' = '+r[j]));
      }
    }
    return triangle;
  });

  define([139],{s:'待拆字符串',wordDict:'词典（字符串数组）'},({s,wordDict},add)=>{
    check(typeof s==='string'&&/^[a-zA-Z]{1,18}$/.test(s),'待拆字符串需要 1 至 18 个英文字母。');
    check(Array.isArray(wordDict)&&integer(wordDict.length,1,12)&&
      wordDict.every(w=>typeof w==='string'&&/^[a-zA-Z]{1,18}$/.test(w)),'词典需要 1 至 12 个非空英文单词，单词最长 18 个字母。');
    const words=new Set(wordDict), dp=Array(s.length+1).fill(false), cuts=[];
    dp[0]=true;
    function path(i) {
      const parts=[];
      while(i>0) {parts.unshift(s.slice(cuts[i],i));i=cuts[i];}
      return parts.join(' | ')||'∅';
    }
    function view(i,j,done) {
      const word=s.slice(j,i);
      return chips(wordDict,wordDict.indexOf(word))+
        line(['∅',...s],i,range(j+1,i))+
        label('下标为前缀长度 · ✓ 可拆 · × 不可拆')+
        line(dp.map((v,k)=>k>(done?i:i-1)?'·':v?'✓':'×'),i,[j])+
        math(path(j)+'　＋　'+word);
    }
    for(let i=1;i<=s.length;i++) {
      for(let j=0;j<i;j++) {
        if(!dp[j])continue;
        const piece=s.slice(j,i),ok=words.has(piece);
        const why='前 '+j+' 个字母可以拆分，'+piece+(ok?' 又在词典中，所以到 '+i+' 也可达。':' 不在词典里，这个切点不可用。');
        if(ok||i===1||i===s.length) {
          decide(add,'尝试在 '+j+' 处切开','只从已能拆分的前缀出发，检查新接的一段。',view(i,j,false),
            '能用 '+piece+' 到达位置 '+i+' 吗？','可以接上','不能接上',ok,why);
        }
        if(ok) {
          dp[i]=true;cuts[i]=j;
          add('到达前缀长度 '+i,why,view(i,j,true)+math(path(i)));
          break;
        }
      }
      if(!dp[i])add('长度 '+i+' 还不可达','所有可达切点都接不出这个前缀。保留之前的切点，继续尝试更长的词。',view(i,0,true));
    }
    return dp[s.length];
  });

  define([300],array,({nums},add)=>{
    list(nums,1,16,-999,999);
    const tails=[];
    const view=(i,mid=-1,lo=0,hi=0)=>line(nums,i)+label('每种长度的最小结尾 · 下标从长度 1 开始')+
      line([...tails,'＋'],mid,range(lo,hi-1),1);
    for(const [i,x] of nums.entries()) {
      let lo=0,hi=tails.length;
      while(lo<hi) {
        const mid=(lo+hi)>>1, small=tails[mid]<x;
        const why=small?tails[mid]+' 小于 '+x+'，长度 '+(mid+1)+' 的序列可以继续延长。':
          tails[mid]+' 不小于 '+x+'，这里或更左的位置就能替换。相等时也不能延长。';
        if(lo===0&&hi===tails.length) {
          decide(add,'二分定位 '+x,'查找第一个大于或等于新值的结尾。绿色表示其余待查范围。',view(i,mid,lo,hi),
            '对比 '+tails[mid]+' 和 '+x+'，如何缩小范围？','保留中点及左侧','去中点右侧',!small,why);
        } else add('继续二分',why,view(i,mid,lo,hi));
        if(small)lo=mid+1;else hi=mid;
      }
      const append=lo===tails.length,old=tails[lo];
      const why=append?'此前所有结尾都小于 '+x+'，最长长度增加 1。':
        '用 '+x+' 替换长度 '+(lo+1)+' 的结尾 '+old+'，最长长度不变。';
      if(i===0||i===nums.length-1)decide(add,'写入最小结尾','＋ 表示创建一个新长度。',view(i),
        '处理 '+x+' 会增加最长长度吗？','追加长度','替换结尾',append,why);
      tails[lo]=x;
      add('长度 '+(lo+1)+' 的结尾为 '+x,why,view(i,lo)+math('当前最长长度 '+tails.length));
    }
    add('读取结尾表的长度','各列可能来自不同的子序列，不能直接把这张表当作一条原序列中的递增子序列。',line(tails,-1,[],1));
    return tails.length;
  });

  define([152],array,({nums},add)=>{
    list(nums,1,14,-10,10);
    let high=nums[0], low=high, best=high;
    const view=i=>line(nums,i)+chips(['结尾最大 '+high,'结尾最小 '+low])+math('全局最大 '+best);
    decide(add,'用第一个元素初始化','只看第一个元素，此时只有一个非空子数组。',line(nums,0),
      '最大和最小乘积都应从什么开始？','首元素 '+high,'空积',true,'题目要求连续且非空，因此从首元素本身开始。');
    for(let i=1;i<nums.length;i++) {
      const x=nums[i], swap=x<0;
      const source=swap?low:high, other=swap?high:low;
      const why=swap?'乘以负数会反转大小，原来的最小值乘后成为较大候选。':
        x===0?'两条路径乘零都为 0，不必交换。':'乘正数保持大小关系，原来的最大值继续负责较大候选。';
      decide(add,'下一项为 '+x,'考虑把上一轮的两个极值同时乘以新数。',view(i),
        '乘法前要交换最大和最小值吗？','交换两条路径','保持原顺序',swap,why);
      high=Math.max(x,source*x); low=Math.min(x,other*x);
      best=Math.max(high,best);
      add('比较延长与重新开始','每条路径都可以放弃旧的乘积，从 '+x+' 开始一段新子数组。',view(i)+
        math('max('+x+', '+source+' × '+x+') = '+high+'\nmin('+x+', '+other+' × '+x+') = '+low));
    }
    return best;
  });

  define([416],array,({nums},add)=>{
    list(nums,1,16,1,100);
    const sum=nums.reduce((a,b)=>a+b,0), target=sum/2, even=sum%2===0;
    const why=even?'尝试只用一部分数凑出 '+target+'，剩余数也就恰好是 '+target+'。':'总和为奇数，两个整数和不可能相等。';
    decide(add,'先检查总和','两个相等的子集和相加，应当得到一个偶数。',line(nums)+math('总和 '+sum),
      '可以继续尝试等分吗？','继续填表','直接判否',even,why);
    if(!even){add('无法等分',why,line(nums)+math(sum+' ÷ 2 = '+target));return false;}
    const dp=Array(target+1).fill(false), paths=[[]];
    dp[0]=true;
    function view(i,fresh=[]) {
      const filled=seq(dp.length).filter(j=>dp[j]);
      return line(nums,i)+label('可达的和 · 绿色为本轮新增 · 目标 '+target)+
        '<div class="ls-sums">'+filled.map(v=>'<b class="'+(fresh.includes(v)?'hit':'')+'">'+v+'</b>').join('')+'</div>';
    }
    for(const [i,x] of nums.entries()) {
      const need=target-x, found=need>=0&&dp[need];
      const why=found?'旧表中已经能凑出 '+need+'，再加 '+x+' 即可。':
        need<0?'新数已经超过目标，所有数都是正数。':'旧表中凑不出 '+need+'，不能用这次的 '+x+' 拼出目标。';
      decide(add,'考虑第 '+(i+1)+' 个数 '+x,'每个数只能用一次，先看更新前的可达和。',view(i),
        '必须使用这一项，能恰好拼出 '+target+' 吗？','能凑出','不能凑出',!!found,why);
      const fresh=[];
      for(let j=target;j>=x;j--) {
        if(!dp[j]&&dp[j-x]) {
          dp[j]=true;fresh.push(j);
          paths[j]=[...paths[j-x],i];
        }
      }
      add('倒序填写可达和','从大到小更新，保证本轮新写入的和不会在本轮再次使用。',view(i,fresh)+
        math(fresh.length?'新增 '+fresh.length+' 项，例如 '+(fresh[0]-x)+' + '+x+' = '+fresh[0]:'没有新的可达和'));
    }
    if(dp[target]) {
      const left=paths[target], right=seq(nums.length).filter(i=>!left.includes(i));
      const expr=indices=>indices.map(i=>nums[i]).join(' + ');
      add('还原两组数字','按第一次到达目标时记录的来源下标回溯，绿色标记其中一组。',line(nums,-1,left)+
        math(expr(left)+' = '+expr(right)+' = '+target));
    } else add('目标不可达','所有数字都处理完了，可达的和里没有 '+target+'。',view(-1));
    return dp[target];
  });

  define([32],{s:'只包含 ( 和 ) 的字符串'},({s},add)=>{
    check(typeof s==='string'&&/^[()]{0,20}$/.test(s),'请填入不超过 20 个半角括号。');
    const dp=Array(s.length).fill(0);
    let best=0, end=-1;
    function view(i,j,done) {
      const start=done?i-dp[i]+1:j;
      return line([...s],i,range(Math.max(0,start),i-1))+label('以对应位置结尾的最长有效长度')+
        line(dp.map((v,k)=>k<i||done&&k===i?v:'·'),i,[j-1,i-1])+math('最长 '+best);
    }
    if(!s.length) {
      decide(add,'空字符串','没有括号可以配对。',math('∅'),'有效长度是多少？','0','2',true,'空串中没有有效括号。');
      return 0;
    }
    for(let i=0;i<s.length;i++) {
      if(s[i]==='(') {
        if(!i)decide(add,'从左括号开始','表中每格记录恰好在该处结束的长度。',view(i,i,false),
          '左括号能作为有效段的结尾吗？','能','不能',false,'有效括号一定以右括号结尾。');
        else add('跳过左括号','有效括号不能以左括号结束，该位置记录 0。',view(i,i,true));
        continue;
      }
      const inside=dp[i-1]||0,j=i-inside-1,found=j>=0&&s[j]==='(';
      const why=j<0?'已经越过开头，没有左括号配对。':found?'下标 '+j+' 处是左括号，可以把中间的有效段包起来。':
        '下标 '+j+' 处还是右括号，无法和当前括号配对。';
      decide(add,'查找配对位置','跳过左边紧邻的有效段，检查它前面的字符。',view(i,j,false)+
        math('候选下标 '+i+' − '+inside+' − 1 = '+j),
        '当前右括号能配对吗？','可以配对','没有匹配',found,why);
      const prior=dp[j-1]||0;
      if(found)dp[i]=inside+2+prior;
      if(dp[i]>best){best=dp[i];end=i;}
      add('填入 '+dp[i],found?'除了括号包住的部分，还能接上配对位置左边紧邻的有效段。':why,
        view(i,j,true)+(found?math(inside+' + 2 + '+prior+' = '+dp[i]):''));
    }
    add('取所有结尾的最大值',best?'绿色表示找到的一段最长有效括号。':'没有找到成对括号。',
      line([...s],-1,range(end-best+1,end))+math('最长 '+best));
    return best;
  });

  define([5],word,({s},add)=>{
    check(typeof s==='string'&&/^[a-zA-Z0-9]{1,18}$/.test(s),'请输入 1 至 18 个英文字母或数字。');
    let start=0,end=0;
    const best=()=>s.slice(start,end+1);
    const view=(l,r)=>line([...s],-1,range(l,r))+
      math('当前最长 '+best()+' · ['+start+', '+end+']');
    for(let i=0;i<s.length;i++) {
      for(const gap of [0,1]) {
        let l=i,r=i+gap;
        if(r>=s.length)continue;
        const title=gap?'偶数中心 '+i+' | '+(i+1):'奇数中心 '+i;
        while(l>=0 && r<s.length) {
          const match=s[l]===s[r], grow=match&&r-l>end-start;
          const why=match?'左右两端相同，内部已经对称，下一轮可继续向外扩展。':'左右字符不同，从这个中心继续扩大也不可能形成回文。';
          const compare=math('['+l+'] '+s[l]+'　↔　'+s[r]+' ['+r+']');
          if((gap&&l===i&&i===0)||(l<i&&(match||i===1))||s.length===1) {
            if(l===i-1||l===i||grow)decide(add,title,'比较绿色范围两端的字符。',view(l,r)+compare,
              '当前区间是回文吗？','是回文','停止扩展',match,why);
          }
          if(grow){start=l;end=r;}
          if(grow||!match||l===i&&gap===0)
            add(title+(grow?' · 刷新纪录':''),grow?'长度严格大于旧纪录，保存新区间。':
              match?'单个字符一定对称，相同长度保留先找到的回文。':why,view(l,r)+compare);
          if(!match)break;
          l--;r++;
        }
      }
    }
    add('所有中心都已检查','每个字符和相邻字符之间的空隙都可以作为中心。',view(start,end));
    return best();
  });
})(window.XingtuAlgoLab);
