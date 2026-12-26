/* 用选择、剪枝、撤销和收集完整解来推进画板。搜索规模按实际探索的分支限制。 */
(function(lab){
  'use strict';
  const {define,check,list,integer,seq,row,label,math,pick,chips,decide}=lab.lessonKit;

  function limitFrames(add) {
    let count=0;
    return (...args)=>{
      check(++count<=480,'搜索分支过多，请缩短输入或减小目标，让推演保持在 480 步以内。');
      add(...args);
    };
  }

  function collected(answers,separator='') {
    const recent=answers.slice(-4).map(v=>Array.isArray(v)?v.join(separator):v);
    return label('已收集 '+answers.length+' 组'+(answers.length>4?' · 最近 4 组':''))+
      (recent.length?chips(recent,recent.length-1):'');
  }

  define([79],{board:'字母矩阵，如 [["A","B"],["C","D"]]',word:'要搜索的单词'},({board,word},add)=>{
    check(Array.isArray(board)&&integer(board.length,1,6)&&Array.isArray(board[0])&&integer(board[0].length,1,6)&&
      board.every(r=>Array.isArray(r)&&r.length===board[0].length&&r.every(c=>typeof c==='string'&&/^[a-zA-Z]$/.test(c))),
      '棋盘需为 1 至 6 行、1 至 6 列的矩形，每格是一个英文字母。');
    check(typeof word==='string'&&/^[a-zA-Z]{1,15}$/.test(word),'请输入 1 至 15 个英文字母，区分大小写。');
    add=limitFrames(add);
    const m=board.length,n=board[0].length,path=[];
    const positions=seq(m*n);
    const letter=k=>board[Math.floor(k/n)][k%n];
    const name=k=>'第 '+(Math.floor(k/n)+1)+' 行 '+(k%n+1)+' 列 · '+letter(k);
    const neighbors=k=>[k+n,k-n,k%n+1<n?k+1:-1,k%n?k-1:-1].filter(x=>x>=0&&x<m*n);
    function scene(options=[],active=-1) {
      const tiles=positions.map(k=>{
        if(options.includes(k)) return pick(letter(k),name(k));
        const i=path.indexOf(k),tone=k===active?'now':i>=0?'hit':'';
        return '<span class="'+tone+'">'+letter(k)+(i>=0?'<small>'+(i+1)+'</small>':'')+'</span>';
      });
      return label('已匹配 '+path.length+' / '+word.length+' · 下一格 '+(word[path.length]??'✓'))+
        math((word.slice(0,path.length)||'∅')+' │ '+word.slice(path.length))+
        '<div class="ls-grid ls-word-search" style="--cols:'+n+'">'+tiles.join('')+'</div>'+
        label('角标记录本条路径的访问顺序 · 仅可上下左右移动');
    }
    add('从首字母开始','扫描每个可能的起点。沿当前路径使用过的格子暂时不能再走。',scene());
    let asked=false,askedReuse=false;
    function visit(k) {
      path.push(k);
      add('走入'+name(k),'标记当前格。'+(path.length===word.length?'最后一个字符已匹配。':'接下来尝试下、上、右、左四个方向。'),scene([],k));
      if(path.length===word.length) return true;
      const next=word[path.length], adj=neighbors(k);
      const valid=adj.filter(x=>!path.includes(x)&&letter(x)===next);
      const wrong=adj.find(x=>!valid.includes(x)&&!path.includes(x))??adj.find(x=>!valid.includes(x));
      if(!asked&&valid.length&&wrong!==undefined) {
        const correct=valid[0], reusable=!path.includes(wrong);
        add('点选下一格','只比较棋盘上两个可点击的位置。当前停在'+name(k)+'，接下来要找 '+next+'。',scene([correct,wrong],k),
          ['两个候选中哪一格可以走？',name(correct),name(wrong),'需要与末格相邻、字母匹配且没有访问过。'+
            (reusable?name(wrong)+' 的字母不符。':name(wrong)+' 已在路径中。')]);
        asked=true;
      }
      const reused=adj.find(x=>path.includes(x)&&letter(x)===next);
      if(!askedReuse&&reused!==undefined) {
        decide(add,'相同字母能用吗','黄色格的字母与下一位相符，注意它的访问角标。',scene([],reused),
          '能否再次走入'+name(reused)+'？','再次使用','跳过该格',false,'同一条路径不能重复使用格子。只有撤销对应那一步后，这一格才能继续尝试。');
        askedReuse=true;
      }
      for(const x of valid) if(visit(x)) return true;
      path.pop();
      add('退回上一个选择点','从'+name(k)+' 出发不能拼出剩余字符。撤销标记，其他路径可以再次经过它。',scene([],path.at(-1)));
      return false;
    }
    const starts=positions.filter(k=>letter(k)===word[0]);
    const found=starts.some(visit);
    if(!asked&&!askedReuse) {
      decide(add,'检查搜索终点','只有完整匹配才能返回成功。',scene(),'是否已走出完整的单词？','完整匹配','匹配失败',found,
        found?'路径中每个位置都与单词对应。':starts.length?'试遍了所有起点，均无法走到末尾。':'棋盘上没有首字母。');
    }
    add(found?'保留成功路径':'没有可行路径',found?'数字角标连成完整单词。画板保留这条路线，返回时还原棋盘。':'所有分支都已检查，棋盘上没有保留任何标记。',scene());
    return found;
  });

  define([131],{s:'待分割的字符串'},({s},add)=>{
    check(typeof s==='string'&&/^[a-zA-Z]{1,10}$/.test(s),'请输入 1 至 10 个英文字母。');
    add=limitFrames(add);
    const n=s.length, pal=seq(n).map(()=>Array(n).fill(false)), path=[],answers=[];
    function table(l,r) {
      const head='<i>起 / 止</i>'+seq(n).map(i=>'<i>'+s[i]+'<sub>'+i+'</sub></i>').join('');
      return '<div class="ls-pal-table" style="--size:'+n+'">'+head+pal.map((line,i)=>
        '<i>'+s[i]+'<sub>'+i+'</sub></i>'+line.map((v,j)=>{
          const tone=i===l&&j===r?'now':j<i?'empty':v?'yes':'';
          return '<b class="'+tone+'">'+(j<i?'':v?'✓':'·')+'</b>';
        }).join('')).join('')+'</div>';
    }
    const cuts=(l,r)=>label('已切分段 │ 待处理后缀')+math((path.join(' │ ')||'∅')+' ║ '+s.slice(l))+
      (r===undefined?'':label('候选 ['+l+', '+r+'] · '+s.slice(l,r+1)));
    add('先判断哪些区间是回文','从短区间开始，若首尾相同且中间也是回文，这段才可单独切出。',row([...s]));
    for(let l=n-1;l>=0;l--) {
      for(let r=l;r<n;r++) pal[l][r]=s[l]===s[r]&&(r-l<2||pal[l+1][r-1]);
    }
    add('读回文表','行是起点，列是终点。勾表示可以切出该段，主对角线上的单个字符一定可切。',table());
    const asked=new Set();
    function dfs(l) {
      if(l===n) {
        answers.push(path.slice());
        add('记录一份完整切法','字符已用尽，复制当前分段。接下来撤销最后一次切割。',cuts(l)+collected(answers,' │ '));
        return;
      }
      for(let r=l;r<n;r++) {
        const ok=pal[l][r], token=s.slice(l,r+1);
        const scene=cuts(l,r)+table(l,r);
        const explanation=ok?'首尾匹配，且内部为空、单字或回文，可以从下标 '+(r+1)+' 处理后缀。':
          s[l]!==s[r]?'首尾字符不同，不允许把这段单独切出。':'虽然首尾相同，但内部区间并非回文。';
        if((n===1||r>l)&&!asked.has(ok)) {
          decide(add,'判断切口','黄色格对应候选的起止位置。',scene,'能否切出 “'+token+'” 这一段？','切出这段','跳过这段',ok,explanation);
          asked.add(ok);
        }
        if(!ok) {
          add('跳过 '+token,explanation,scene);
          continue;
        }
        path.push(token);
        add('切出 '+token,explanation,cuts(r+1)+table(l,r));
        dfs(r+1);
        path.pop();
        add('撤销切口','退回起点 '+l+'，继续尝试更长的片段。',cuts(l)+collected(answers,' │ '));
      }
    }
    dfs(0);
    add('切口枚举完毕','结果只保留用完所有字符的路径。',table()+collected(answers,' │ '));
    return answers;
  });

  define([17],{digits:'电话号码（2 至 9，可留空）'},({digits},add)=>{
    check(typeof digits==='string'&&/^[2-9]{0,4}$/.test(digits),'请输入最多 4 个 2 至 9 的数字。');
    const keys=['','','abc','def','ghi','jkl','mno','pqrs','tuv','wxyz'], answers=[],path=[];
    function scene(i) {
      const dial='<div class="ls-keypad">'+seq(9).map(k=>'<b class="'+(k+1===Number(digits[i])?'now':'')+'">'+
        (k+1)+'<small>'+(keys[k+1]||'–')+'</small></b>').join('')+'</div>';
      const slots=seq(digits.length).map(j=>path[j]??'·');
      return dial+(digits?row(slots,i,seq(path.length),digits):label('未输入号码'))+collected(answers);
    }
    add('一个数字占一个位置','每层只从当前数字对应的字母中选一个，选满后记录字符串。',scene(0));
    if(!digits) {
      decide(add,'处理空号码','空输入在递归前单独处理。',scene(0),'空号码返回什么？','空列表','一个空字符串',true,'没有按下任何数字键，题目约定返回空列表。');
      add('不进入搜索','没有可选的按键。',scene(0));
      return answers;
    }
    function dfs(i) {
      const letters=keys[digits[i]], prefix=path.join('');
      if(i===0) {
        const exact=seq(digits.length).reduce((c,k)=>c*keys[digits[k]].length,1);
        decide(add,'估计搜索树的叶子数','每个位置的选择彼此独立。观察按键上的字母数量。',scene(i),
          '这个号码会生成几种组合？',String(exact),String(exact+digits.length),true,
          [...digits].map(d=>keys[d].length).join(' × ')+' = '+exact+'，每个选择都能与后续所有选择搭配。');
      }
      for(const letter of letters) {
        path.push(letter);
        if(path.length===digits.length) {
          answers.push(path.join(''));
          add('收集 '+path.join(''),'每个按键已选一个字母。保存组合后撤销末位，再试同一按键的下一个字母。',scene(i));
        } else {
          add('前缀扩展为 '+path.join(''),'保存当前字母，切换到数字 '+digits[i+1]+' 的分支。',scene(i+1));
          dfs(i+1);
        }
        path.pop();
        if(i===0&&letter===letters[0]) {
          const a=prefix+letters[1], b=prefix+letter+letters[1];
          decide(add,'换到下一条分支','当前按键的第一个字母已经遍历完，注意每个位置只能保留一个字母。',scene(i),
            '下一个分支从哪个前缀开始？',b,a,false,'先移除 '+letter+'，再在同一个位置放入 '+letters[1]+'。');
        }
      }
    }
    dfs(0);
    add('所有分支已收集','退回空路径后，所有完整组合仍保留在结果集中。',scene(-1));
    return answers;
  });

  define([22],{n:'括号对数'},({n},add)=>{
    check(integer(n,1,5),'请输入 1 至 5 对括号。');
    const answers=[], path=[], heights=[0], asked=new Set();
    function scene(l,r) {
      const w=40*n+32,h=26*n+48;
      const x=i=>16+i*20,y=v=>h-26-v*26;
      const ticks=seq(n+1).map(v=>'<line x1="16" x2="'+(w-16)+'" y1="'+y(v)+'" y2="'+y(v)+'"/>'+
        '<text x="5" y="'+(y(v)+4)+'">'+v+'</text>').join('');
      const points=heights.map((v,i)=>x(i)+','+y(v)).join(' ');
      const marks=heights.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="3"/>'+
        (i?'<text x="'+x(i)+'" y="'+(h-6)+'">'+path[i-1]+'</text>':'')).join('');
      const graph='<svg class="ls-balance" role="img" aria-label="括号高度 '+heights.join('、')+'" viewBox="0 0 '+w+' '+h+
        '" style="width:'+w*2+'px">'+ticks+'<polyline points="'+points+'"/>'+marks+'</svg>';
      return label('左括号 '+l+' / '+n+'　右括号 '+r+' / '+n+'　未闭合 '+(l-r))+
        graph+math(path.join('')+'·'.repeat(n*2-path.length))+collected(answers);
    }
    add('把未闭合的数量画成高度','加左括号上升一格，加右括号下降一格。有效路径从零出发，全程不低于零，最后回到零。',scene(0,0));
    function dfs(l,r) {
      if(r===n) {
        answers.push(path.join(''));
        add('完整且平衡','两种括号都已用满，高度回到零，保留这条路径。',scene(l,r));
        return;
      }
      if((l===r||l===n)&&!asked.has(l===r)) {
        const up=l===r;
        decide(add,'选择下一步','查看剩余的左括号和当前高度，排除不合法的方向。',scene(l,r),
          '当前只能追加哪种括号？','加 ( 上升','加 ) 下降',up,
          up?'没有未配对的左括号，再加右括号会降到零以下。':'左括号已全部用完，只能关闭未配对的左括号。');
        asked.add(up);
      }
      function extend(c,a,b) {
        path.push(c);
        heights.push(a-b);
        if(b!==n) add(c==='('?'追加左括号':'追加右括号',
          c==='('?'左括号还有可用名额，高度增加 1。':'已有尚未配对的左括号，高度减少 1。',scene(a,b));
        dfs(a,b);
        path.pop();
        heights.pop();
        if(l<n&&r<l&&c==='(') add('回退到分叉点','上升分支已经遍历完。恢复原来的高度，接下来尝试下降。',scene(l,r));
      }
      if(l<n) extend('(',l+1,r);
      if(r<l) extend(')',l,r+1);
    }
    dfs(0,0);
    add('完成所有合法路径','每条完整折线对应一种有效的括号组合。',scene(0,0));
    return answers;
  });

  define([39],{candidates:'互不重复的正整数',target:'目标和'},({candidates,target},add)=>{
    list(candidates,1,10,1,99);
    check(new Set(candidates).size===candidates.length,'候选数不能重复。');
    check(integer(target,1,40),'目标和应为 1 至 40 的整数。');
    add=limitFrames(add);
    const a=candidates.slice().sort((x,y)=>x-y), answers=[],path=[],asked=new Set();
    function scene(start,remaining,i=-1) {
      const segments=path.map(v=>'<b style="flex:'+v+'">'+v+'</b>').join('');
      const open=remaining?'<span style="flex:'+remaining+'">'+remaining+'</span>':'';
      return label('目标 '+target+' · 已凑 '+(target-remaining)+' · 剩余 '+remaining)+
        '<div class="ls-sum-bar">'+segments+open+'</div>'+
        label('绿色为可枚举下标，黄色为当前候选')+
        row(a,i,seq(a.length-start).map(k=>start+k),{[start]:'起点'})+collected(answers,' + ');
    }
    add('先排序，再从小到大尝试','每层从上次选择的下标开始，允许重复选当前数，同时避免出现同一组合的不同排列。',scene(0,target));
    function dfs(start,remaining) {
      if(remaining===0) {
        answers.push(path.slice());
        add('恰好填满目标','复制这一组选择，返回上层尝试其他候选。',scene(start,0));
        return;
      }
      for(let i=start;i<a.length;i++) {
        const v=a[i], fits=v<=remaining;
        if(!asked.has(fits)) {
          decide(add,'判断能否继续选 '+v,'剩余空间是 '+remaining+'。候选数已按升序排列。',scene(start,remaining,i),
            '应当如何处理当前候选？','选入 '+v,'停止当前层',fits,
            fits?'选择后还剩 '+(remaining-v)+'，下一层仍可从下标 '+i+' 开始。':'当前候选已超出余量，后面所有数只会更大，因此可以停止本层。');
          asked.add(fits);
        }
        if(!fits) {
          add('剪掉这一层剩余候选',v+' > '+remaining+'，当前及之后的候选都无法再加入。',scene(start,remaining,i));
          break;
        }
        path.push(v);
        add('选入 '+v,remaining+' − '+v+' = '+(remaining-v)+'。保留下标 '+i+'，允许重复使用。',scene(i,remaining-v,i));
        dfs(i,remaining-v);
        path.pop();
        add('撤销 '+v,'恢复余量 '+remaining+'，从下一个候选继续。',scene(i+1,remaining));
      }
    }
    dfs(0,target);
    add('搜索完成',answers.length?'只保留剩余目标恰好为零的选择。':'所有分支都无法恰好凑成目标。',scene(a.length,target));
    return answers;
  });
})(window.XingtuAlgoLab);
