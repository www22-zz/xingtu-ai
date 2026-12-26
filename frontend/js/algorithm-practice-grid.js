/* 棋盘、图和动态规划。每次动手只提交一个局部操作，允许多条合法路径。 */
(function(lab){
  'use strict';
  const {define,btn,tiles,entry,label,math,chips,seq,esc}=lab.practiceKit;
  const key=String;
  const coord=(k,n)=>'第 '+(Math.floor(k/n)+1)+' 行 '+(k%n+1)+' 列';
  const group=body=>'<div class="pg-tools">'+body+'</div>';
  const done=(title,task,html)=>({title,task,html,done:true});
  const step=(title,task,html,hint,solution,act)=>({title,task,html,hint,solution:key(solution),act});
  const grid=(cols,body)=>'<div class="pg-grid" style="--pg-cols:'+cols+'">'+body+'</div>';
  const cell=(value,action,tone,k,n)=>btn(value,action,tone).replace(/^(<\w+) /,'$1 aria-label="'+
    esc(coord(k,n)+'，'+value)+'" ');
  const field=(a,n,tone=()=>'',caption=v=>v)=>grid(n,a.map((v,i)=>cell(caption(v,i),key(i),tone(v,i),i,n)).join(''));
  const near=(i,j,n)=>Math.abs(Math.floor(i/n)-Math.floor(j/n))+Math.abs(i%n-j%n)===1;
  const valid=(a,k)=>Number.isInteger(k)&&k>=0&&k<a.length;
  function number(title,task,html,hint,answer,commit,prompt='填写数值',buttons=false) {
    const edit=entry(prompt,buttons).replace('<input ','<input inputmode="'+(answer<0?'text':'numeric')+'" ');
    return step(title,task,html+edit,hint,answer,v=>{
      if(!/^-?\d+$/.test(v))return '请填写一个整数。';
      if(Number(v)!==answer)return '数值还不对。'+hint;
      commit(Number(v));
    });
  }

  define([54],({matrix},s)=>{
    const a=matrix.flat(),n=matrix[0].length;
    s.path??=[];s.dir??=0;
    const p=s.path, last=p.at(-1);
    const html=field(a,n,(_,i)=>i===last?'now':p.includes(i)?'hit':'')+
      label('已取出的顺序')+math(p.map(i=>a[i]).join(' → ')||'∅');
    if(p.length===a.length)return done('螺旋遍历完成','每个格子恰好访问一次。',html);
    let k=0,d=s.dir;
    if(p.length) for(let turn=0;turn<4;turn++){
      k=last+[1,n,-1,-n][d];
      if(valid(a,k)&&!p.includes(k)&&near(last,k,n)&&(d%2===1||Math.floor(last/n)===Math.floor(k/n))) break;
      d=(d+1)%4;
    }
    const hint=p.length?'先试着继续向'+['右','下','左','上'][s.dir]+'走。遇到边界或绿色格子就顺时针转 90°。':'从最外圈的左上角开始，先试着向右走。';
    return step('沿矩阵取数',p.length?'从黄色格出发，点击顺时针路线的下一格。':'点左上角，把第一个数放入结果。',html,hint,k,v=>{
      const i=+v;
      if(p.includes(i))return '这个格子已被输出过，不能重复访问。';
      if(i!==k)return hint;
      p.push(i);s.dir=d;
    });
  });

  define([48],({matrix},s)=>{
    const n=matrix.length;
    s.a??=matrix.flat();s.used??=[];s.flip??=false;
    const a=s.a, mate=i=>s.flip?Math.floor(i/n)*n+n-1-i%n:(i%n)*n+Math.floor(i/n);
    const open=seq(a.length).filter(i=>i!==mate(i)&&!s.used.includes(i));
    const html=field(a,n,(_,i)=>s.hold===i?'now':s.used.includes(i)?'hit':mate(i)===i?'muted':'')+
      label('黄色为待交换位置 · 绿色为本轮已换 · 暗色位置不动');
    if(n===1&&!s.single)return number('单个像素','在原地旋转时，唯一元素要与几个元素交换？',html,'旋转中心保持不动。',0,()=>{s.single=true;});
    if(!open.length)return done('旋转完成','转置把行列互换，逐行反转再把列下标 j 变成 n − 1 − j。',html);
    const task=s.hold==null?(s.flip?'点选一行里的蓝色格子，找同一行左右镜像的位置。':'点击蓝色格子，再点它关于左上至右下对角线的对称格。'):
      '已选'+coord(s.hold,n)+'，点选另一格完成交换。';
    const hint=s.flip?'在同一行中，左右两端的列号之和应为 '+(n+1)+'。':'沿主对角线对折，两个格子的行号与列号互换。';
    return step(s.flip?'② 逐行左右翻转':'① 沿主对角线转置',task,html,hint,
      s.hold==null?open[0]:mate(s.hold),v=>{
        const i=+v;
        if(!open.includes(i))return s.used.includes(i)?'这一对已经换过，再换会恢复原状。':'对称轴上的位置无需交换。';
        if(s.hold==null){s.hold=i;return;}
        const j=s.hold;
        if(j===i)return '这是同一个位置。找另一个可以与它对调的格子。';
        if(mate(j)!==i)return '你选了'+coord(i,n)+'。'+hint;
        [a[i],a[j]]=[a[j],a[i]];s.used.push(i,j);s.hold=null;
        if(!s.flip&&open.length===2){s.flip=true;s.used=[];}
      });
  });

  define([73],({matrix},s)=>{
    const a=matrix.flat(),m=matrix.length,n=matrix[0].length;
    const zeros=seq(a.length).filter(i=>!a[i]);
    const axes=i=>['r'+Math.floor(i/n),'c'+i%n];
    const needed=[...new Set(zeros.flatMap(axes))];
    s.zeros??=[];s.axes??=[];
    const pending=zeros.filter(i=>!s.zeros.includes(i));
    const blank=i=>axes(i).some(t=>s.axes.includes(t));
    const bar=(axis,t)=>btn(t,axis,s.axes.includes(axis)?'hit':'');
    const html=grid(n+1,btn('↘',null)+seq(n).map(j=>bar('c'+j,'列'+(j+1))).join('')+
      seq(m).map(r=>bar('r'+r,'行'+(r+1))+seq(n).map(c=>{
        const i=r*n+c;
        return cell(blank(i)?0:a[i],key(i),s.zeros.includes(i)?'now':blank(i)?'hit':'',i,n);
      }).join('')).join(''))+label('黄色为原始零 · 绿色为清零结果');
    if(!zeros.length&&!s.checked)return number('扫描初始矩阵','需要标记多少行？',html,'只有最初含零的行才应清零。',0,()=>{s.checked=true;});
    if(pending.length)return step('记录原始零','先点出所有值为零的格子，顺序不限。',html,'先保留原始信息，暂不改变矩阵。',pending[0],v=>{
      if(!pending.includes(+v))return s.zeros.includes(+v)?'这个零已经记录过。':'请先找出原始的零，行列稍后一起处理。';
      s.zeros.push(+v);
    });
    const open=needed.filter(x=>!s.axes.includes(x));
    if(!open.length)return done('所有受影响的行列已清零','没有把新产生的零当成新的传播源。',html);
    return step('按标记清零','点击行首或列顶的编号，将对应的一整行或一整列置零。',html,
      '每个黄色格子对应一行和一列。',open[0],v=>{
        if(!/^[rc]/.test(v))return '请点击行或列的编号。';
        if(!open.includes(v))return s.axes.includes(v)?'刚才已清过这一行或列。':'这里最初没有零，不能让新写入的零继续扩散。';
        s.axes.push(v);
      });
  });

  define([74],({matrix,target},s)=>{
    const a=matrix.flat(),n=matrix[0].length;
    s.lo??=0;s.hi??=a.length-1;
    const active=i=>i>=s.lo&&i<=s.hi;
    const k=(s.lo+s.hi)>>1;
    const html=math('目标 '+target)+field(a,n,(_,i)=>i===s.found?'now':active(i)?'':'muted')+
      label(s.message||'暗色表示排除的区域');
    if(s.found!=null)return done('找到目标','命中'+coord(s.found,n)+'。',html);
    if(s.lo>s.hi)return done('搜索区间为空','剩余区域里没有目标值。',html);
    const hint='中点下标是 ('+s.lo+' + '+s.hi+') ÷ 2 向下取整。每行 '+n+' 格，行下标取整除，列下标取余数。';
    return step('把一维中点映射到矩阵',
      '按行从下标 0 排起。算出区间 ['+s.lo+', '+s.hi+'] 偏左的中点，点击对应的格子。',
      html,hint,k,v=>{
        const i=+v;
        if(i!==k)return !active(i)?'这一格已被排除。':'所点格子的下标是 '+i+'。'+hint;
        if(a[i]===target){s.found=i;s.message='相等，停止搜索。';return;}
        const small=a[i]<target;
        if(small)s.lo=i+1;else s.hi=i-1;
        s.message=a[i]+(small?' < ':' > ')+target+'，排除'+(small?'中点及左侧':'中点及右侧')+'。';
      });
  });

  define([240],({matrix,target},s)=>{
    const m=matrix.length,n=matrix[0].length;
    s.r??=0;s.c??=n-1;
    const {r,c}=s,x=matrix[r]?.[c];
    const html=math('目标 '+target)+grid(n+1,btn('↘',null)+
      seq(n).map(j=>btn('列'+(j+1),'c'+j,j>c?'muted':'')).join('')+
      matrix.map((row,i)=>btn('行'+(i+1),'r'+i,i<r?'muted':'')+row.map((a,j)=>{
        const k=i*n+j;
        return cell(a,key(k),i<r||j>c?'muted':i===r&&j===c?'now':'',k,n);
      }).join('')).join(''))+label('黄色为当前比较点 · 暗色已经排除');
    if(s.found!=null)return done('找到目标','命中'+coord(s.found,n)+'。',html);
    if(r===m||c<0)return done('候选区域为空','每次移除了不可能含有目标的一行或一列。',html);
    const hint='黄色格是剩余区域里本行的最大值、本列的最小值。根据它与目标的大小关系做排除。';
    return step('排除一整行或一整列','比较右上角 '+x+' 与目标 '+target+'。点行号或列号排除，若相等则点黄色格。',html,
      hint,x===target?r*n+c:x<target?'r'+r:'c'+c,v=>{
        if(x===target){
          if(+v!==r*n+c)return '当前比较值就等于目标。直接点击黄色格完成查找。';
          s.found=+v;return;
        }
        if(!/^[rc]/.test(v))return '现在要排除一整行或一整列，请点击边上的编号。';
        const i=+v.slice(1),row=v[0]==='r';
        if(row?i<r:i>c)return '这部分已被排除。';
        if(row?i!==r:i!==c)return '只有经过黄色比较点的行和列能直接判断。';
        if(row!==(x<target))return row?'左边可能还有更小的数，不能整行排除。':'下方可能还有更大的数，不能整列排除。';
        if(row)s.r++;else s.c--;
      });
  });

  define([200,994],({grid:g},s,id)=>{
    const a=g.flat(),n=g[0].length,island=id===200;
    s.mark??=a.map(v=>v===2?0:null);s.round??=0;
    const todo=seq(a.length).filter(i=>a[i]===1&&s.mark[i]==null);
    const frontier=todo.filter(i=>s.mark.some((v,j)=>v===s.round&&near(i,j,n)));
    const start=island&&!frontier.length;
    const options=start?todo:frontier;
    const html=field(a,n,(v,i)=>!v?'muted':s.mark[i]==null?'':s.mark[i]===s.round?'now':'hit',
      (v,i)=>!v?'·':s.mark[i]??(island?'陆':'鲜'))+
      math((island?'已标记岛屿 ':'已过分钟 ')+s.round+' · 待处理 '+todo.length)+
      label(island?'数字为岛屿编号，点为水。':'数字为腐烂时刻，0 表示初始腐烂源。');
    if(!island&&!options.length||island&&!todo.length) {
      const answer=island?s.round:todo.length?-1:s.round;
      if(!s.finish)return number('核对扫描结果',island?'填入岛屿总数。':'填入全部腐烂所需的分钟数，无法到达时填 −1。',html,
        island?'同一编号的格子只算一座岛。':todo.length?'传播已停止，但还有新鲜橘子。':'看各格标出的最晚腐烂时刻。',answer,()=>{s.finish=true;});
      return done(island?'岛屿标记完毕':'传播结束','结果为 '+answer+'。',html);
    }
    const task=island?(start?'任选一块标有“陆”的格子，作为新岛屿的起点。':'点击与任一黄色格共边的“陆”，把它归入岛屿 '+s.round+'。'):
      '点击与黄色格共边的“鲜”，标出第 '+(s.round+1)+' 分钟新增的腐烂橘子。';
    const hint=island?'先把同一座岛沿上下左右全部走完，斜角不连通。':'本分钟的新腐烂点下一分钟才有传播能力，先处理所有上一层的邻居。';
    return step(island?'给每座岛编号':'按分钟扩散',task,html,hint,options[0],v=>{
      const i=+v;
      if(!todo.includes(i))return !a[i]?'这里是空地或水。':'该格已经处理过。';
      if(!options.includes(i))return hint;
      if(start)s.round++;
      s.mark[i]=island?s.round:s.round+1;
      if(!island&&frontier.length===1)s.round++;
    });
  });

  define([207],({numCourses:n,prerequisites:edges},s)=>{
    s.order??=[];
    const left=seq(n).filter(i=>!s.order.includes(i));
    const deps=i=>edges.filter(([a,b])=>a===i&&left.includes(b)).map(v=>v[1]);
    const options=left.filter(i=>!deps(i).length);
    const html=tiles(seq(n),key,(i)=>left.includes(i)?'':'hit',i=>left.includes(i)?'入度 '+deps(i).length:'已修')+
      label('未解除的依赖 · 先修课 → 后续课')+chips(edges.filter(([,b])=>left.includes(b)).map(([a,b])=>b+' → '+a))+
      math('修课顺序 '+(s.order.join(' → ')||'∅'));
    if(!left.length||s.cycle)return done(left.length?'剩余课程存在环':'得到一种拓扑顺序',left.length?'没有入度为零的课，无法全部完成。':'每门课的所有前置条件都在它之前满足。',html);
    const cycle=btn('标出依赖死锁','cycle');
    return step('安排修课顺序','点课程号修完一门课。入度是还缺的先修课数，若没有可修课程则标记死锁。',html+cycle,
      '只看还未解除的边。没有入边的课程可以立即修读。',options[0]??'cycle',v=>{
        if(v==='cycle'){
          if(options.length)return '还有入度为零的课程，先修完它们再检查。';
          s.cycle=true;return;
        }
        const i=+v;
        if(!left.includes(i))return '这门课已经修过。';
        if(deps(i).length)return '先修课 '+deps(i).join('、')+' 仍未完成。';
        s.order.push(i);
      });
  });

  // 每条分支以路径下标来标识，已穷尽的子树不再进入。允许任意合法的 DFS 次序。
  define([46,78,17,39,22,79,131,51],(input,s,id,result)=>{
    const {nums,digits,candidates,target,n,word,board,s:text}=input;
    s.path??=[];s.closed??=[];s.found??=[];
    const p=s.path,d=p.length,prev=p.at(-1),code=path=>path.join(',');
    const found=s.found, goal=id===79?(result?1:0):Math.min(result.length,3);
    const closed=k=>s.closed.includes(code([...p,k]));
    let title,hint,trace,html,reason,options,leaf,record;
    const choices=a=>group(a.map((v,k)=>btn(v,key(k),closed(k)?'muted':'')).join(''));
    if(id===51){
      title='放置皇后';
      hint='每一行放一枚皇后，列号不能重复，行差的绝对值也不能等于列差。';
      const clashes=c=>p.filter((x,r)=>x%n===c||Math.abs(c-x%n)===d-r);
      options=seq(n).map(c=>d*n+c);
      reason=k=>{
        const c=k%n;
        if(Math.floor(k/n)!==d)return '当前要在第 '+(d+1)+' 行放皇后。';
        return clashes(c).map(pos=>'和'+coord(pos,n)+'的皇后'+(c===pos%n?'在同一列。':
          '处于同一条斜线，行差和列差都是 '+Math.abs(c-pos%n)+'。')).join('');
      };
      // 路径保存的是格号，列冲突按列号检查。
      html='<div class="pg-queens">'+field(seq(n*n),n,(_,k)=>p.includes(k)?'hit':Math.floor(k/n)!==d||closed(k)?'muted':'',
        (_,k)=>p.includes(k)?'♛':Math.floor(k/n)===d&&clashes(k%n).length?'×':'·')+'</div>'+label('× 表示会被攻击 · 路径记录每一行选中的列号');
      trace=p.map(v=>v%n+1).join(' → ');leaf=d===n;
    } else if(id===79){
      title='沿棋盘拼出单词';
      const a=board.flat(),w=board[0].length;
      options=seq(a.length);
      reason=k=>p.includes(k)?'同一条路径不可重复使用一个格子。':d&&!near(k,prev,w)?'只能沿上下左右走一格。':
        a[k]!==word[d]?'现在要找的是 '+word[d]+'。':'';
      hint='从任意匹配首字母的格子出发。退回上一层后可以再次使用撤掉的字母。';
      html=label('目标 '+word+' · 接下来找 '+(word[d]||'✓'))+field(a,w,(_,k)=>k===prev?'now':p.includes(k)?'hit':closed(k)?'muted':'',
        (v,k)=>v+(p.includes(k)?'·'+(p.indexOf(k)+1):''));
      trace=p.map(k=>a[k]).join('');leaf=d===word.length;
    } else if(id===131){
      title='切分回文子串';
      const start=(prev??-1)+1;
      options=seq(text.length);
      reason=k=>{
        if(k<start)return '这一部分已经切好了。';
        const part=text.slice(start,k+1);
        return part===[...part].reverse().join('')?'':'“'+part+'”左右不对称，不能单独切出。';
      };
      hint='从未切部分的第一个字符出发，点击一段回文的末字符。';
      html=tiles([...text],(_,i)=>key(i),(_,i)=>i<start?'hit':closed(i)?'muted':'',(_,i)=>i===start?'起':i);
      trace=p.map((k,i)=>text.slice(i?p[i-1]+1:0,k+1)).join(' | ');leaf=start===text.length;
    } else if(id===17){
      title='沿按键组合字母';
      if(!digits.length) {
        const empty=math('号码为空')+label('题目要求没有数字时返回空列表。');
        if(!s.checked)return number(title,'输入为空时，结果中有多少个字母组合？',empty,
          '空列表里没有元素，和包含一个空字符串的列表不同。',0,()=>{s.checked=true;});
        return done('没有可选按键','没有输入数字，因此也没有生成字母组合。',empty);
      }
      const keys=['','','abc','def','ghi','jkl','mno','pqrs','tuv','wxyz'];
      const chars='abcdefghijklmnopqrstuvwxyz';
      options=seq(chars.length);
      reason=k=>keys[digits[d]]?.includes(chars[k])?'':'数字 '+digits[d]+' 对应 '+keys[digits[d]]+'。';
      hint='每次只从下一个数字对应的按键中挑一个字母。';
      html=tiles([...digits],()=>null,(_,i)=>i===d?'now':i<d?'hit':'',v=>keys[v])+
        '<div class="pg-keypad">'+keys.slice(2).map((str,j)=>'<div class="'+(Number(digits[d])===j+2?'pg-current':'')+'">'+label(j+2)+group([...str].map(c=>{
          const k=chars.indexOf(c);return btn(c,key(k),closed(k)?'muted':'');
        }).join(''))+'</div>').join('')+'</div>';
      trace=p.map(i=>chars[i]).join('');leaf=d===digits.length&&d>0;
    } else if(id===22){
      title='构造有效括号';
      const l=p.filter(x=>x===0).length,r=d-l;
      options=[0,1];
      reason=k=>!k&&l>=n?'左括号已经用完。':k&&l===r?'没有尚未闭合的左括号。':'';
      hint='任何前缀的右括号数都不能超过左括号数。';
      html=math('未闭合 '+(l-r)+' · 剩余左 '+(n-l)+' · 剩余右 '+(n-r))+choices(['(',')']);
      trace=p.map(k=>k?')':'(').join('');leaf=d===2*n;
    } else {
      const a=id===39?candidates.slice().sort((x,y)=>x-y):nums;
      options=seq(a.length);
      const values=p.map(k=>a[k]),sum=values.reduce((v,x)=>v+x,0);
      title=id===39?'拼出目标和':id===46?'排出不同顺序':'构造不同子集';
      hint=id===39?'允许重复使用同一数字。按非递减顺序选取，和超过目标后剪枝。':
        id===46?'每个数都要用一次，不能重复。':'每个前缀都是一个子集，只向右选数避免重复。';
      reason=k=>id===46?p.includes(k)?'这个数字已经在排列里了。':'':id===78?
        k<=prev?'请向右选数，避免用不同顺序重复收集同一个子集。':'':
        k<prev?'不能回头选更小的数，否则相同组合可能出现多次。':sum+a[k]>target?'还差 '+(target-sum)+'，选 '+a[k]+' 会超出目标。':'';
      html=(id===39?math('当前和 '+sum+' · 剩余 '+(target-sum)):id===78&&!a.length?math('输入 []'):'')+
        tiles(a,(_,i)=>key(i),(_,i)=>closed(i)?'muted':p.includes(i)?'hit':'');
      trace=values.join(' → ');leaf=id===46?d===a.length:id===39?sum===target:false;
      record=id===78;
    }
    const win=(leaf||record)&&!found.includes(trace||'∅');
    const open=leaf?[]:options.filter(k=>!closed(k)&&!reason(k));
    const exhausted=!open.length&&!win;
    html+=math('路径  '+(trace||'∅'))+label('已收集 '+found.length+(goal?' / '+goal:'')+' 组 · 暗色分支已走完或暂不可用')+
      (found.length?chips(found):'');
    if(found.length&&found.length===goal)return done('已构造 '+found.length+' 组解',
      id===79?'路径中所有字母匹配，并且每个格子只用一次。':result.length>goal?'已练习不同分支，完整解集可在原理演示中查看。':'已收集全部合法结果。',html);
    if(!d&&exhausted) {
      if(!s.checked)return number(title,'搜索树已穷尽，填入找到的解数。',html,'没有完整路径时解数为零。',0,()=>{s.checked=true;});
      return done('没有完整解','所有可行的分支都已检查。',html);
    }
    const back='back',take='take';
    html+=group((win?btn('保存这条路径',take):'')+(d?btn('回溯一层',back):''));
    const task=win?(id===78&&!p.length?'空集也是子集。先保存空路径。':'当前路径已满足条件，点“保存这条路径”。'):exhausted?'当前路径已无新选择，点“回溯一层”退回上一个岔口。':
      id===131?'点击回文段的末字符。':id===51?'点第 '+(d+1)+' 行的一个安全位置。':id===79?(d?'点选能匹配下一个字母的相邻格子。':'点选与首字母匹配的起点。'):
      id===17?'点击数字 '+digits[d]+' 旁的一个字母。':id===46?'点击还没用过的数字，放入第 '+(d+1)+' 位。':
      id===78?(d?'点击下标大于 '+prev+' 的数，扩大当前子集。':'任选一个数字，构造非空子集。'):
      id===39?'点选一个不超过剩余目标的数字，可重复选，不能回头选更小的。':'点左括号开启一对，或用右括号闭合已有的一对。';
    return step(title,task,html,hint,win?take:exhausted?back:open[0],v=>{
      if(win){
        if(v!==take)return '先保存这条路径，再离开当前选择点。';
        found.push(trace||'∅');return;
      }
      if(v===back){
        if(!exhausted||!p.length)return '还有分支没有检查。要改变之前的选择，可以使用撤销。';
        s.closed.push(code(p));p.pop();return;
      }
      const k=+v;
      if(closed(k))return '这条分支已经全部搜索过。';
      if(leaf)return '这条完整路径已经保存，请回溯。';
      if(!open.includes(k))return reason(k)||hint;
      p.push(k);
    });
  });

  // 数表仅根据已提交的单元格计算下一格，输入错误不写入历史。
  define([62,64,72,1143,118],(input,s,id)=>{
    const metric=id===72||id===1143,edit=id===72,pascal=id===118;
    const x=metric?['∅',...(input.word1??input.text1)]:[], y=metric?['∅',...(input.word2??input.text2)]:[];
    const a=input.grid,m=metric?x.length:pascal?input.numRows:a?.length??input.m,n=metric?y.length:pascal?m:a?.[0].length??input.n;
    const title={62:'累加不同路径',64:'累积最小路径和',72:'填编辑距离表',1143:'填公共子序列表',118:'生成杨辉三角'}[id];
    s.dp??=seq(m).map(()=>seq(n).fill(null));
    const dp=s.dp;
    if(metric&&m>1&&n>1) {
      for(let i=0;i<m;i++) dp[i][0]=edit?i:0;
      for(let j=0;j<n;j++) dp[0][j]=edit?j:0;
    }
    const dependencies=(u,k)=>{
      if(pascal)return k&&k<u?[-n-1,-n]:[];
      if(metric){
        if(!u||!k)return [];
        if(x[u]===y[k])return [-n-1];
        return edit?[-n,-1,-n-1]:[-n,-1];
      }
      return [...(u?[-n]:[]),...(k?[-1]:[])];
    };
    const first=dp.findIndex((r,k)=>r.some((v,j)=>v===null&&(!pascal||j<=k)));
    const [i,j]=s.focus??[first,first<0?-1:dp[first].indexOf(null)];
    let hint,answer;
    const deps=dependencies(i,j);
    if(i>=0) {
      const up=dp[i-1]?.[j],left=dp[i][j-1],diag=dp[i-1]?.[j-1];
      if(pascal){
        if(j>0&&j<i){answer=up+diag;hint='把左上和右上方两个系数相加。';}
        else {answer=1;hint='三角形的首列和每行的末项固定为 1。';}
      } else if(metric) {
        if(!i||!j){answer=edit?i+j:0;hint=edit?'另一边为空，需要逐个插入或删除。':'空前缀和任意串的公共长度都为 0。';}
        else if(x[i]===y[j]){
          answer=diag+(edit?0:1);
          hint=edit?'末字符相同，复用左上代价。':'两个末字符相同，给左上长度加一。';
        } else {
          answer=edit?Math.min(up,left,diag)+1:Math.max(up,left);
          hint=edit?'可以删除、插入或替换，取绿色三格的最小值加一。':'忽略任意一侧的末字符，取上方和左侧较大的长度。';
        }
      } else {
        const sources=[up,left].filter(Number.isFinite);
        if(id===62){
          answer=sources.length?sources.reduce((a,b)=>a+b):1;
          hint=sources.length?'只能从上方和左侧到达，把已有的来源走法数相加。':'停在起点算一种走法。';
        } else {
          answer=(sources.length?Math.min(...sources):0)+a[i][j];
          hint=(sources.length?'取上方和左侧的较小路径和，':'起点没有前驱，')+'加上本格权重 '+a[i][j]+'。';
        }
      }
    }
    const head=(v,current)=>'<span class="pg-axis'+(current?' pg-axis-active':'')+'">'+esc(v)+'</span>';
    const rows=dp.map((r,u)=>{
      const cells=r.map((v,k)=>{
        if(pascal&&k>u)return '';
        const now=i===u&&j===k,tone=now?'now':i>=0&&deps.includes((u-i)*n+k-j)?'hit':v===null?'muted':'';
        const slot=v===null&&!now?'slot-'+(u*n+k):null;
        return cell(v??(a?'+'+a[u][k]:now?'?':'·'),slot,tone,u*n+k,n);
      }).join('');
      return pascal?'<div>'+cells+'</div>':(metric?head(x[u],u===i):'')+cells;
    }).join('');
    const html=(pascal?'<div class="pg-pascal" style="--pg-cols:'+n+'">'+rows+'</div>':
      grid(n+(metric?1:0),(metric?head('')+y.map((v,k)=>head(v,k===j)).join(''):'')+rows))+
      (i<0?'':label('填黄色格 · 可点虚线格切换 · 绿色是计算依据'+(a?' · + 号为本格权重':'')));
    if(i<0)return done('填写完成',pascal?'每一行只依赖上一行。':'右下角答案为 '+dp.at(-1).at(-1)+'。',html);
    const prompt=metric?'计算前缀 “'+x.slice(1,i+1).join('')+'” 与 “'+y.slice(1,j+1).join('')+'” 的'+(edit?'编辑距离。':'最长公共子序列长度。'):
      '填入第 '+(i+1)+' 行 '+(j+1)+' 列的'+(id===62?'走法数。':id===64?'最小路径和。':'系数。');
    const editCell=number(title,prompt,html,hint,answer,v=>{dp[i][j]=v;s.focus=null;},'填写数值',true);
    return {...editCell,act:v=>{
      if(!/^slot-\d+$/.test(v))return editCell.act(v);
      const pos=Number(v.slice(5)),u=Math.floor(pos/n),k=pos%n;
      if(dp[u]?.[k]!==null||pascal&&k>u)return '请选择待填格。';
      const missing=dependencies(u,k).map(delta=>pos+delta).filter(q=>dp[Math.floor(q/n)][q%n]===null);
      if(missing.length)return '要计算这个位置，先填好'+missing.map(q=>coord(q,n)).join('、')+'。';
      s.focus=[u,k];
    }};
  });

  define([70,198,279,322,32],(input,s,id)=>{
    const stairs=id===70,rob=id===198,par=id===32;
    const n=stairs||id===279?input.n:rob?input.nums.length:par?input.s.length:input.amount;
    s.dp??=[stairs?1:0];
    const dp=s.dp,i=dp.length;
    const title={70:'计算楼梯走法',198:'比较拿与不拿',279:'用平方数凑目标',322:'计算最少硬币数',32:'拼接有效括号段'}[id];
    const vals=rob?input.nums:par?[...input.s]:[];
    let prompt,hint,answer,deps=[];
    let detail=vals.length?tiles(vals,()=>null,(_,j)=>j===i-1?'now':''):'';
    if(i<=n){
      if(stairs){
        deps=i>1?[i-2,i-1]:[0];answer=deps.reduce((sum,k)=>sum+dp[k],0);
        prompt='写出走到第 '+i+' 阶的走法数。';hint='从绿色台阶再跨一次就到这里，把它们的走法数相加。地面记作第 0 阶，原地不动也算一种走法。';
      } else if(rob){
        deps=i>1?[i-2,i-1]:[0];
        answer=Math.max(dp[i-1],(dp[i-2]??0)+vals[i-1]);
        prompt='前 '+i+' 间房最多能拿到多少钱？';
        hint='不拿时保留 '+dp[i-1]+'，拿这间时用 '+(dp[i-2]??0)+' 加 '+vals[i-1]+'。两种取较大值。';
      } else if(par){
        const k=i-dp[i-1]-2;
        const pair=vals[i-1]===')'&&k>=0&&vals[k]==='(';
        answer=pair?dp[i-1]+2+dp[k]:0;
        deps=pair?[k,i-1]:[i-1];
        prompt='写出恰好在黄色字符处结束的最长有效段长度。';
        hint=vals[i-1]!=='('?(pair?'匹配下标 '+k+' 处的左括号。把中间长度、这一对的 2 和左边紧邻的有效长度拼起来。':
          '跳过前一个有效段后，前面没有左括号能配对。'):'以左括号结束的段不可能有效。';
      } else {
        const coins=id===279?seq(Math.floor(Math.sqrt(n))).map(i=>(i+1)**2):input.coins;
        detail=label(id===279?'备选平方数':'可用面额')+chips(coins);
        deps=coins.filter(c=>c<=i).map(c=>i-c);
        const base=deps.map(k=>dp[k]).filter(v=>v!==-1);
        answer=base.length?Math.min(...base)+1:-1;
        prompt='凑出 '+i+' 最少需要'+(id===279?'几个平方数？':'几枚硬币？凑不出填 −1。');
        hint=id===279?'试着减去一个不超过 '+i+' 的平方数。剩下的数里，找需要项数最少的，再加上刚才减去的这一项。':
          !base.length?'试着从 '+i+' 减去一种面额。若结果都小于 0 或那一格是 −1，就没有可行的最后一枚。':
          '每种面额都试着从 '+i+' 减掉一次。在绿色格子里跳过 −1，取最小的枚数，再加上刚才减掉的一枚。';
      }
    }
    // 填出最优值后反查一组具体解，所有同样短的构造都可用。
    if((id===279||id===322)&&i>n&&dp[n]>0){
      const square=id===279,unit=square?'项':'枚',choices=square?seq(Math.floor(Math.sqrt(n))).map(j=>(j+1)**2):input.coins;
      s.parts??=[];
      const left=n-s.parts.reduce((sum,v)=>sum+v,0);
      const chart=tiles(dp,()=>null,(_,k)=>k===left?'now':choices.includes(left-k)?'hit':'');
      const formula=s.parts.length?s.parts.join(' + ')+(left?' + □':'')+' = '+n:'□ = '+n;
      const board=math(formula)+label('上方是最少'+unit+'数，下方是目标值。黄色为剩余目标，绿色为减去一项后的候选。')+chart;
      if(!left)return done('构造出最优解','总和为 '+n+'，恰好用掉 '+dp[n]+' '+unit+'。',board);
      const optimal=x=>x<=left&&dp[left-x]===dp[left]-1;
      return step('用表还原一种解','还差 '+left+'，只能再用 '+dp[left]+' '+unit+'。点击一个'+(square?'平方数':'硬币面额')+'，让剩下的目标恰好少用一'+unit+'。',
        board+group(choices.map(x=>btn(x,x)).join('')),
        '从剩余目标减去选中的数，查表看余下的部分能否用 '+(dp[left]-1)+' '+unit+' 凑齐。',choices.find(optimal),v=>{
          const x=+v;
          if(x>left)return x+' 超过了剩余的 '+left+'。';
          if(dp[left-x]<0)return '还剩 '+(left-x)+'，表中的 −1 表示无法凑齐。';
          if(!optimal(x))return '拿走 '+x+' 后，凑出 '+(left-x)+' 还要 '+dp[left-x]+' '+unit+'，加上这次就超过最少数量了。';
          s.parts.push(x);
        });
    }
    const chart=tiles(seq(n+1).map(k=>dp[k]??'·'),()=>null,(_,k)=>k===i?'now':deps.includes(k)?'hit':'');
    const html=detail+label('下标表示'+(par?'读过的字符数':rob?'考虑的房屋数':stairs?'阶数':'目标值')+'，绿色标出可用的已知结果')+chart;
    if(i>n){
      if(!n&&!s.empty)return number('空前缀',par?'空串的最长有效长度是多少？':'凑零元需要几枚硬币？',html,'零长度或零金额不需要额外操作。',0,()=>{s.empty=true;});
      return done('递推完成',par?'各位置的最长有效长度取最大值为 '+Math.max(...dp)+'。':'最后一格为 '+dp[n]+'。',html);
    }
    return number(title,prompt,html,hint,answer,v=>{dp.push(v);});
  });

  define([300],({nums:a},s)=>{
    s.i??=0;s.tails??=[];
    const {i,tails}=s,x=a[i],first=tails.findIndex(t=>t>=x),k=first<0?tails.length:first;
    const html=tiles(a,()=>null,(_,j)=>j===i?'now':j<i?'hit':'')+
      label('各长度的最小结尾 · ＋ 表示新增长度')+tiles([...tails,'＋'],(_,j)=>key(j),()=>'',(_,j)=>j+1);
    if(i===a.length)return done('结尾表构造完成','长度为 '+tails.length+'。表中各项可能来自不同的子序列。',html);
    return step('维护最小结尾','点下排第一个不小于 '+x+' 的结尾，将它换成 '+x+'。若找不到就点 ＋。',html,
      '找第一个大于或等于新值的位置，相等只替换。',k,v=>{
        if(+v!==k)return +v<k?'该列已有更小结尾，应保留它。':'还有更靠左的结尾不小于新值，不能跳过。';
        tails[k]=x;s.i++;
      });
  });

  define([152],({nums:a},s)=>{
    s.hi??=[];s.lo??=[];
    const {hi,lo}=s,i=lo.length,high=i===hi.length;
    const line=(name,arr)=>label(name)+tiles(a.map((_,j)=>arr[j]??'·'),()=>null,(_,j)=>j===i&&arr.length===i&&(arr===hi)===high?'now':j===i-1?'hit':'');
    const html=tiles(a,()=>null,(_,j)=>j===i?'now':'')+line('结尾最大乘积',hi)+line('结尾最小乘积',lo);
    if(i===a.length)return done('两条极值路径完成','在各个结尾的最大乘积中取最大值 '+Math.max(...hi)+'。',html);
    const x=a[i],v=i?[x,hi[i-1]*x,lo[i-1]*x]:[x];
    const hint=i?'比较 '+x+'、'+hi[i-1]+' × '+x+'、'+lo[i-1]+' × '+x+'。遇到负数时大小顺序可能翻转。':'只有首项本身可以选。';
    return number('维护双重极值','填入以下标 '+i+' 结束的'+(high?'最大':'最小')+'乘积。',html,hint,
      high?Math.max(...v):Math.min(...v),value=>(high?hi:lo).push(value));
  });

  define([139],({s:text,wordDict:words},s)=>{
    s.from??=[0];s.to??=1;
    const k=s.to,sources=s.from.filter(j=>words.includes(text.slice(j,k)));
    const html=label('字典')+chips(words)+tiles([...text],()=>null,(_,i)=>i===k-1?'now':i>=k?'muted':'')+
      label('下标为切口，✓ 表示此前的前缀已可拆分')+
      tiles(seq(text.length+1).map(i=>i>=k?'·':s.from.includes(i)?'✓':'×'),(_,i)=>key(i),(_,i)=>i===k?'now':'');
    if(k>text.length)return done('前缀已处理完',s.from.includes(text.length)?'整个字符串可拆分。':'最后一个切口不可达。',html);
    return step('找到可用切口','在下排点一个 ✓，使它到黄色格之间拼成字典中的词。没有就标记不可拆。',html+btn('标记该前缀不可拆','skip'),
      '切口之前必须能拆分，切口和黄色位置之间的词也必须在字典中。',sources[0]??'skip',v=>{
        if(v==='skip'){
          if(sources.length)return '还能在字典中找到匹配后缀，检查打勾的切口。';
        } else {
          const j=+v;
          if(j>=k)return '最后一段至少要有一个字符。';
          if(!s.from.includes(j))return '切口前的部分无法拆开，更换一个已打勾的切口。';
          if(!sources.includes(j))return '字典中没有 “'+text.slice(j,k)+'”。';
          s.from.push(k);
        }
        s.to++;
      });
  });

  define([416],({nums:a},s)=>{
    const sum=a.reduce((l,r)=>l+r),target=sum/2;
    s.picked??=[];
    const p=s.picked,remaining=target-p.reduce((v,i)=>v+a[i],0);
    const free=seq(a.length).filter(i=>!p.includes(i));
    function reachable(indices){
      const can=new Set([0]);
      for(const i of indices){
        for(const v of [...can])if(v+a[i]<=remaining)can.add(v+a[i]);
      }
      return can;
    }
    const html=math('总和 '+sum+' · 目标 '+target)+tiles(a,(_,i)=>key(i),(_,i)=>p.includes(i)?'hit':'')+
      label('已选下标 '+(p.join('、')||'∅'))+math('还差 '+remaining);
    if(sum%2){
      if(s.odd)return done('奇数无法等分','两组整数和相同，总和一定为偶数。',html);
      return number('先检查总和','将总和除以 2，填入余数。',html,'只要有余数，就不可能分成两个相等的整数和。',1,()=>{s.odd=true;});
    }
    if(!remaining)return done('构造出一组划分','绿色元素和其余元素分别相加都是 '+target+'。',html);
    const can=reachable(free);
    if(!can.has(remaining)){
      // 无法装满时逐项更新可达和，学生决定最后一个可用前驱，不能复用本轮新写入的项。
      s.sums??=[0];s.i??=0;s.fresh??=[];
      const i=s.i,x=a[i],limit=target-x;
      const input=math('背包容量 '+target)+tiles(a,()=>null,(_,k)=>k===i?'now':k<i?'hit':'');
      const table=label('已可达的和 · 绿色表示上一轮新增')+
        '<div class="pg-sums">'+s.sums.map(v=>btn(v,null,s.fresh.includes(v)?'hit':'')).join('')+'</div>';
      if(i===a.length)return done('背包无法装满','不超过目标的最大可达和是 '+s.sums.at(-1)+'，没有达到 '+target+'。',input+table);
      const prev=s.sums.filter(v=>v<=limit),best=prev.length?prev.at(-1)+x:-1;
      const rule='新数为 '+x+'，从旧表中找不超过 '+limit+' 的最大值，再加上 '+x+'。不能拿刚写入的结果再加一次。';
      return number('逐项更新可达和','本轮必须用下标 '+i+' 的数，能凑到的最大合法和是多少？不能用它时填 −1。',
        input+table,rule,best,()=>{
          s.fresh=prev.map(v=>v+x).filter(v=>!s.sums.includes(v));
          s.sums=[...s.sums,...s.fresh].sort((u,v)=>u-v);
          s.i++;
        });
    }
    const ok=i=>free.includes(i)&&reachable(free.filter(k=>k!==i)).has(remaining-a[i]);
    const sources=free.filter(ok);
    return step('从背包表还原子集','点击要装入第一组的元素，确保剩余空位还能用未选元素填满。',html+
      label('剩余物品可组合出的和 · 最接近目标的 12 项')+chips([...can].sort((a,b)=>a-b).slice(-12)),
      '试着先拿较大的数。算出剩余空位，再检查其他未选数字能不能凑出它。',sources[0],v=>{
        const i=+v;
        if(p.includes(i))return '不能重复装入同一项。';
        if(a[i]>remaining)return '加入这一项会超过目标。';
        if(!ok(i))return '选完还差 '+(remaining-a[i])+'，余下数字无法凑出这个和。';
        p.push(i);
      });
  });

  define([5],({s:text},s)=>{
    const a=[...text],n=a.length;
    s.used??=[];s.best??='';
    const k=s.center,choosing=k==null;
    const open=seq(2*n-1).filter(x=>!s.used.includes(x));
    const expanded=choosing?'':text.slice(s.l+1,s.r);
    const html=label('字符是奇数中心，竖线是偶数中心。已检查的中心标绿。')+
      group(seq(2*n-1).map(i=>btn(i%2?'│':a[i/2],choosing?key(i):null,i===k?'now':s.used.includes(i)?'hit':'')).join(''))+
      (choosing?'':tiles(a,(_,i)=>key(i),(_,i)=>i>s.l&&i<s.r?'hit':i===s.l?'now':''))+
      math('当前最长 “'+s.best+'”');
    if(choosing&&!open.length)return done('所有中心都已检查','最长回文长度为 '+s.best.length+'。同长度的其他答案也有效。',html);
    if(choosing)return step('选择扩展中心','任选一个字符或两字符间的竖线，向两侧扩展。',html,
      '奇数中心先包含自己，偶数中心从空串开始。',open[0],v=>{
        const i=+v;
        if(!open.includes(i))return '这个中心已检查过，不必重复。';
        s.center=i;s.l=Math.ceil(i/2)-1;s.r=Math.floor(i/2)+1;
        if(!(i%2)&&!s.best)s.best=a[i/2];
      });
    const can=s.l>=0&&s.r<n&&a[s.l]===a[s.r];
    return step('向两边扩展','点击下排右侧相邻字符，检查能否与左侧配对。越界或不相等就收起本中心。',
      html+label('已匹配 “'+expanded+'” · 左下标 '+s.l+' · 右下标 '+s.r)+btn('收起本中心','stop'),
      '只比较下标 '+s.l+' 和 '+s.r+'，不能跨过不匹配的字符。',can?s.r:'stop',v=>{
        if(v==='stop'){
          if(can)return '两端字符相等，还能把这两个字符纳入回文。';
          s.used.push(k);s.center=null;return;
        }
        if(!can)return '边界已到或两侧字符不同，这个中心不能再扩展。';
        if(+v!==s.r)return '请在下排点当前回文右边紧邻的位置。';
        const part=text.slice(s.l,s.r+1);
        if(part.length>s.best.length)s.best=part;
        s.l--;s.r++;
      });
  });

  // 教学说明只读取学生刚完成的动作。复盘题用新的小例子检验能否迁移。
  const {guide}=lab.practiceKit;
  guide(54,'按顺时针从外向内读完整个矩阵，每格只读一次。',({matrix},b,a,v)=>{
    const k=+v,n=matrix[0].length,x=matrix.flat()[k];
    const move=!b.path.length?'从外圈左上角开始':(a.dir!==b.dir?'前方受阻，顺时针转向':'沿原方向向')+['右','下','左','上'][a.dir]+'走';
    return move+'，取出'+coord(k,n)+'的 '+x+'。还剩 '+(matrix.length*n-a.path.length)+' 格。';
  },'3 行 4 列的矩阵走完外圈，内圈还剩几格？','还剩 2 格。去掉上下两行和左右两列，内部大小是 1 × 2。');

  guide(48,'只交换原矩阵中的元素，完成顺时针旋转 90°。',({matrix},b,a,v)=>{
    if(a.single)return '只有一个格子，中心位置旋转后不变，所以交换 0 次。';
    const n=matrix.length,k=+v;
    if(b.hold==null)return '选中了'+coord(k,n)+'的 '+a.a[k]+'。'+(b.flip?'它的伙伴在同一行的镜像位置。':'把行号与列号互换，就能找到它关于主对角线的对称格。');
    return '把 '+b.a[b.hold]+' 和 '+b.a[k]+' 对调，'+(b.flip?'这对元素已到达旋转后的最终位置。':
      a.flip?'所有行列都已互换，接下来逐行翻转。':'这两个位置的行列关系已经交换，不要再换回去。');
  },'如果先转置再上下翻转，会得到什么？','得到逆时针旋转 90° 的图像。原来的左上角会移到左下角。');

  guide(73,'把最初含零的行和列全部清零，防止零继续扩散。',({matrix},b,a,v)=>{
    const n=matrix[0].length;
    if(a.checked)return '初始矩阵没有零，不触发任何行列清零。';
    if(a.zeros.length>b.zeros.length)return '记下'+coord(+v,n)+'的原始零，它同时影响这一整行和这一整列。扫描完再写，才不会误认新的零。';
    const r=v[0]==='r',idx=+v.slice(1);
    const source=a.zeros.find(k=>(r?Math.floor(k/n):k%n)===idx);
    return coord(source,n)+'最初是零，因此第 '+(idx+1)+(r?' 行':' 列')+'要清零。新写入的零不加入原始标记。';
  },'一个 3 × 3 矩阵只有两个零，它们在同一行、不同列。最终几个位置为零？','共 7 个位置。这一行占 3 个，两列各在其他行补 2 个。');

  guide(74,'把整张有序矩阵看成一排数，在中点二分查找目标。',({matrix,target},b,a,v)=>{
    const k=+v,n=matrix[0].length,x=matrix.flat()[k];
    return '下标 '+k+' = '+Math.floor(k/n)+' × '+n+' + '+k%n+'，对应'+coord(k,n)+'。'+
      (x===target?'值正好等于 '+target+'。':x<target?x+' 比目标小，排除下标 '+b.lo+' 到 '+k+'。':x+' 比目标大，排除下标 '+k+' 到 '+b.hi+'。');
  },'第一行是 [1, 5]，第二行是 [2, 6]，能直接展平做二分吗？','不能。5 后面是 2，展平后失去整体递增性，排除半边可能漏掉目标。');

  guide(240,'利用各行、各列都递增的性质，每次排除一整行或一整列。',({matrix,target},b,a)=>{
    const x=matrix[b.r][b.c];
    if(a.found!=null)return coord(a.found,matrix[0].length)+'的 '+x+' 与目标相等，可以停止。';
    return a.r>b.r?'本行剩余各项都不超过 '+x+'，小于目标 '+target+'，整行都能排除。':
      '本列剩余各项都不小于 '+x+'，大于目标 '+target+'，整列都能排除。';
  },'若改从左下角开始，遇到太小的数该往哪里走？','往右。左下角是当前列的最大值，它太小就说明这一列都太小。');

  guide(200,'把上下左右连通的陆地涂成同一编号，数出有多少座岛。',({grid},b,a,v)=>{
    if(a.finish)return '扫描结束，共启用 '+a.round+' 个编号，每个编号对应一片连通陆地。';
    const i=+v,n=grid[0].length;
    if(b.round!==a.round)return (b.round?'上一座岛已没有相邻陆地。':'')+'从'+coord(i,n)+'新开一座岛，编号为 '+a.round+'。';
    const j=b.mark.findIndex((x,k)=>x===b.round&&near(i,k,n));
    return coord(i,n)+'与'+coord(j,n)+'共边，沿用编号 '+a.round+'，岛屿总数不变。';
  },'两座独立小岛之间补上一格陆地，与两岛都共边，岛屿总数怎么变？','总数减少 1。新陆地把原来的两片连通区域连接成了一片。');

  guide(994,'模拟腐烂逐分钟向四邻传播，判断多久没有新鲜橘子。',({grid},b,a,v)=>{
    if(a.finish)return +v<0?'传播不再继续，但还有新鲜橘子，所以返回 −1。':a.round?'最后一批橘子在第 '+a.round+' 分钟腐烂，到此即可停止。':'起初就没有新鲜橘子，所以耗时为 0。';
    const n=grid[0].length,source=b.mark.findIndex((t,i)=>t===b.round&&near(i,+v,n));
    return coord(source,n)+'在时刻 '+b.round+' 已腐烂，所以相邻的这一格在 '+(b.round+1)+' 分钟腐烂。'+
      (b.round===a.round?'本轮还有其他邻居要处理。':'这一轮的邻居已经全部标记。');
  },'一行橘子是 [2, 1, 1, 1, 2]，多久全部腐烂？','2 分钟。两个方向同时向中间传播，最中间的橘子离最近的腐烂源有两步。');

  guide(207,'按先修关系安排课程，入度表示仍缺几门先修课。',({prerequisites,numCourses},b,a,v)=>{
    if(a.cycle)return '还有 '+(numCourses-a.order.length)+' 门课，每门都在等待别的课。沿依赖一直追溯必然绕回去，因此无法全部修完。';
    const next=prerequisites.filter(([,from])=>from===+v).map(([to])=>to);
    return '课程 '+v+' 的先修条件已全部满足。'+(next.length?'修完后，课程 '+next.join('、')+' 各少一个未完成的依赖。':'没有其他课程以它为前提，所以不改变其他入度。');
  },'两门入度为零的课交换修读顺序，会把无环图变成有环图吗？','不会。修课只移除已有的边，不会制造新的依赖。');

  const explainPath=(push,pop,save)=>(input,b,a,v)=>{
    if(a.checked)return '找到 0 组解。'+(input.digits===''?'没有数字时，约定返回空列表。':'每个可走的分支都已检查，剩余候选都不满足条件。');
    if(v==='take')return '收集第 '+a.found.length+' 组 “'+a.found.at(-1)+'”。'+save;
    if(v==='back')return '撤销'+pop(input,b.path.at(-1))+'，路径从 '+b.path.length+' 步退回 '+a.path.length+' 步。已探索过的分支无需重走。';
    return push(input,b,a,+v);
  };
  guide(46,'给所有数字排顺序。每个下标在一条路径里只能用一次。',
    explainPath(({nums},b,a,k)=>nums[k]+' 还未用过，把它放在第 '+a.path.length+' 位。还剩 '+(nums.length-a.path.length)+' 个数待排。',
      ({nums},k)=>'数字 '+nums[k],'每个数刚好使用一次，换顺序会得到另一个排列。'),
    '四个不同数字的排列固定了第一位，还剩多少种？','还剩 6 种。第二位有 3 种选择，第三位有 2 种，最后只剩 1 种。');

  guide(78,'选出所有不同的子集。顺序无关，空集也要保留。',
    explainPath(({nums},b,a,k)=>'加入下标 '+k+' 的 '+nums[k]+'。'+(b.path.length?'这比上一下标 '+b.path.at(-1)+' 大，同一组数不会重复出现。':'下一次只往右选，避免重复计算同一个集合。'),
      ({nums},k)=>'数字 '+nums[k],'任何长度的路径都是子集，不用等到所有数字都选完。'),
    '原集合有 8 个子集，再加一个新元素后会有多少个？','16 个。原来每个子集都对应不加新元素、加入新元素两种情况。');

  guide(17,'按号码顺序，每个数字挑一个对应字母，拼出不同组合。',
    explainPath(({digits},b,a,k)=>'第 '+a.path.length+' 个按键是 '+digits[b.path.length]+'，它包含字母 '+String.fromCharCode(97+k)+'。还剩 '+(digits.length-a.path.length)+' 位待选。',
      (_,k)=>'字母 '+String.fromCharCode(97+k),'每个数字都已对应一个字母，保存后可以退回换字母。'),
    '号码 79 能拼出多少种不同组合？','16 种。7 和 9 各对应 4 个字母，两个位置的选择彼此独立。');

  guide(39,'用可重复的正整数凑目标和，按从小到大的顺序避免重复。',
    explainPath(({candidates,target},b,a,k)=>{
      const nums=candidates.slice().sort((x,y)=>x-y);
      const left=target-b.path.reduce((sum,i)=>sum+nums[i],0);
      return '还差 '+left+'，取 '+nums[k]+' 后剩 '+(left-nums[k])+'。'+(left===nums[k]?'恰好凑齐。':'下一层可以重复选它，或选更大的数。');
    },({candidates},k)=>'数字 '+candidates.slice().sort((x,y)=>x-y)[k],'剩余目标已为零，再选任何正数都会超出。'),
    '若允许候选值 0，原来的递归有什么风险？','重复选择 0 时，剩余目标和起始下标都不变，搜索可能永远停不下来。');

  guide(22,'构造配对括号。任意时刻，右括号都不能多于左括号。',
    explainPath((_,b,a,k)=>{
      const count=b.path.reduce((v,x)=>v+(x?-1:1),0);
      return (k?'闭合一个已有的左括号':'新开一对括号')+'，未闭合数量从 '+count+' 变为 '+(count+(k?-1:1))+'，始终非负。';
    },(_,k)=>k?'右括号':'左括号','左右括号数量相等，且每个右括号都找到了之前的左括号。'),
    '“())(” 两种括号各两个，为什么仍然无效？','读到第三个字符时，已没有左括号能够配对。最后再加左括号也不能修复前面的错误。');

  guide(79,'在棋盘上沿上下左右拼出单词，同一路径不能重复走一格。',
    explainPath(({board,word},b,a,k)=>coord(k,board[0].length)+'的 '+word[b.path.length]+' 匹配第 '+a.path.length+' 个字符。'+
      (b.path.length?'这格与上一步相邻，且本次没有用过。':'从这里开始尝试这条路径。'),
      ({board},k)=>coord(k,board[0].length)+'的标记','目标单词已全部匹配，找到一条路径就能回答存在性问题。'),
    '若一个 2 × 2 的棋盘全是 A，可以拼出 AAAAA 吗？','不能。单词长度为 5，但棋盘只有 4 个位置，同一条路径不能重复用格。');

  guide(131,'把字符串切成若干段，每一段正读与反读都相同。',
    explainPath(({s},b,a,k)=>{
      const part=s.slice((b.path.at(-1)??-1)+1,k+1);
      return '切出 “'+part+'”，倒过来仍然相同。'+(k===s.length-1?'整个字符串都已分完。':'接下来只需继续切分 “'+s.slice(k+1)+'”。');
    },(_,k)=>'下标 '+k+' 后的切口','每一段都满足回文条件，而且没有剩余字符。'),
    '在 “aba” 里，“ab” 不是回文，可以停止尝试更长的首段吗？','不可以。再加入一个 a 时，“aba” 就是回文，所以仍需检查更远的切口。');

  guide(51,'每行放一个皇后，使所有皇后都不在同一列或斜线上。',
    explainPath(({n},b,a,k)=>coord(k,n)+'没有与前 '+b.path.length+' 行的皇后同列或同斜线。'+
      (a.path.length===n?'所有行均已安全放置。':'下一行要避开第 '+(k%n+1)+' 列和两侧斜线。'),
      ({n},k)=>coord(k,n)+'的皇后','棋盘上每行都有一枚皇后，任意两枚都不能互相攻击。'),
    '2 × 2 棋盘放得下两个互不攻击的皇后吗？','放不下。第一行任选一列后，下一行一格同列，另一格在斜线上。');


  // 表格允许学生改变填表顺序，解释实际写入的位置，不假定行优先。
  const tableWhy=explain=>(input,b,a,v)=>{
    if(v.startsWith('slot-')){
      const [r,c]=a.focus;
      return '已选中第 '+(r+1)+' 行 '+(c+1)+' 列。所需的来源格都已填好，可以先计算这里。';
    }
    const i=b.dp.findIndex((row,r)=>row.some((x,c)=>x!==a.dp[r][c]));
    const j=b.dp[i].findIndex((x,c)=>x!==a.dp[i][c]);
    return explain(input,i,j,a.dp[i][j],b.dp[i-1]?.[j],b.dp[i][j-1],b.dp[i-1]?.[j-1]);
  };
  guide(62,'从左上走到右下，只能向右或向下。每格记录到达它的走法数。',
    tableWhy((_,i,j,value,up,left)=>{
      if(!i&&!j)return '起点已经到达，不走任何一步也算 1 种走法。';
      if(!i||!j)return '在'+(!i?'最上面一行，只能从左边':'最左边一列，只能从上面')+'走来，所以仍是 '+value+' 种。';
      return '从上面来有 '+up+' 种，从左边来有 '+left+' 种。最后一步不同，不会重复，共 '+value+' 种。';
    }),'把 2 × 4 的棋盘转成 4 × 2，走法数会变吗？','不会。把每一步向下换成向右、向右换成向下，两块棋盘上的走法正好一一对应。');

  guide(64,'只向右或向下走，把每格的数加起来，找总和最小的路径。',
    tableWhy(({grid},i,j,value,up,left)=>{
      const w=grid[i][j];
      if(!i&&!j)return '起点权重 '+w+' 也要计入，所以第一格直接记 '+w+'。';
      const prev=!i?left:!j?up:Math.min(up,left);
      return (!i||!j?'边界只有一个来源。':'比较上方 '+up+' 和左侧 '+left+'，取更小的累计和。')+
        '加上本格权重，'+prev+' + '+w+' = '+value+'。';
    }),'3 × 4 棋盘上每格都增加 1，最小路径和会增加多少？','增加 6。所有路径都经过起点、2 次下移和 3 次右移，一共经过 6 格。');

  guide(118,'逐行生成杨辉三角，每格表示从上一层到这里的路径数。',
    tableWhy((_,i,j,x,u,l,d)=>!i?'顶端只有一个起点，路径数记 1。':
      !j||i===j?'第 '+(i+1)+' 行的边界只有一个方向能到达，沿外边走只有 1 种方法。':
      '左上方 '+d+' 条路径和右上方 '+u+' 条路径都能延伸到这里，合计 '+x+' 条。'),
    '从第 1 行的 [1] 算起，第 5 行所有数相加是多少？','总和是 16。上一行的每个数都贡献给下一行两个位置，行和每次翻倍。');

  guide(72,'把左侧单词变成上方单词，求最少插入、删除和替换次数。',
    tableWhy(({word1,word2},i,j,x,u,l,d)=>{
      if(!i||!j)return '有一边为空。'+(!i?'插入 '+j+' 个字符':'删除 '+i+' 个字符')+'就能完成转换。';
      const p=[...word1][i-1],q=[...word2][j-1];
      return p===q?'末尾都是 “'+p+'”，这两个字符可以直接保留，沿用左上角的 '+d+' 次。':
        '末尾 “'+p+'” 与 “'+q+'” 不同。算上这一步，删除要 '+(u+1)+' 次，插入要 '+(l+1)+' 次，替换要 '+(d+1)+' 次，最少 '+x+' 次。';
    }),'把 “ab” 变成 “ba” 可以只做一步吗？','不能。交换相邻字符不属于允许的操作，两次替换或一次删除加一次插入可以完成。');

  guide(1143,'字符可以跳过，但顺序不能变。找两个字符串最长的公共子序列。',
    tableWhy(({text1,text2},i,j,x,u,l,d)=>{
      if(!i||!j)return '至少有一段前缀为空，因此共同保留的字符数为 0。';
      const p=[...text1][i-1],q=[...text2][j-1];
      return p===q?'末尾都为 “'+p+'”，在两个更短前缀的结果上多匹配 1 个，'+d+' + 1 = '+x+'。':
        '跳过 “'+p+'” 可保留 '+u+' 个字符，跳过 “'+q+'” 可保留 '+l+' 个。两种方案只能取更长的 '+x+'。';
    }),'“abc” 和 “acb” 包含相同字母，公共子序列可以长达 3 吗？','不行。b 和 c 的顺序相反，不能同时保留。可以保留 ac 或 ab，最长为 2。');

  guide(70,'每次跨 1 阶或 2 阶，算出走到各级台阶有多少种方法。',(_,b,a)=>{
    const i=b.dp.length;
    if(i===1)return '只能从地面跨 1 阶，所以只有 1 种走法。';
    return '最后跨 1 阶有 '+b.dp[i-1]+' 种前面的走法，跨 2 阶有 '+b.dp[i-2]+' 种。到第 '+i+' 阶共 '+a.dp[i]+' 种。';
  },'如果不允许踩第 2 阶，走到第 3 阶有几种方法？','仅剩 1 种。先走到第 1 阶，再直接跨 2 阶到第 3 阶。');

  guide(198,'不能选择相邻房屋，找出可选金额总和的最大值。',({nums},b,a)=>{
    const i=b.dp.length,x=nums[i-1],skip=b.dp[i-1],prev=b.dp[i-2]??0;
    return '选第 '+i+' 间可拿 '+prev+' + '+x+' = '+(prev+x)+'，不选可保留 '+skip+'。前 '+i+' 间最多拿 '+a.dp[i]+'。';
  },'三间房金额为 [4, 7, 4]，优先拿金额最大的一间好吗？','不好。拿中间一间只能得到 7，拿两端可以得到 8，而且不相邻。');

  function explainPart(b,a,unit){
    const n=a.dp.length-1,left=n-a.parts.reduce((sum,x)=>sum+x,0),x=a.parts.at(-1);
    return (left+x)+' − '+x+' = '+left+'。查表可见需要的数量从 '+b.dp[left+x]+' 降到 '+a.dp[left]+'，所以这一'+unit+'可以放进最优解。';
  }
  guide(279,'每个平方数可重复用，求凑出目标整数最少需要几项，再拼出一种最短方案。',(_,b,a)=>{
    if(b.parts)return explainPart(b,a,'项');
    const i=b.dp.length,x=a.dp[i];
    if(a.parts)return '凑出 '+i+' 至少用 '+x+' 项。倒着查表，每拿走一个平方数，剩下的最少项数都应减少 1。';
    const last=seq(Math.floor(Math.sqrt(i))).map(k=>(k+1)**2).find(k=>b.dp[i-k]+1===x);
    return '最后加平方数 '+last+' 时，余下 '+(i-last)+' 只需 '+(x-1)+' 项。对比所有可用平方数，最少用 '+x+' 项。';
  },'凑 12 时每次都拿最大的平方数，能得到最少项吗？','不能。9 + 1 + 1 + 1 需要 4 项，而 4 + 4 + 4 只需要 3 项。');

  guide(322,'不限每种硬币的数量，求凑出指定金额最少需要几枚。',({coins},b,a)=>{
    if(b.parts)return explainPart(b,a,'枚');
    if(a.empty)return '目标是 0，不取硬币就能凑出，所以填 0。';
    const i=b.dp.length,x=a.dp[i];
    if(a.parts)return '凑出 '+i+' 至少用 '+x+' 枚。倒着查表，只有让所需枚数恰好减 1 的硬币才能组成最优解。';
    if(x<0)return '尝试面额 '+coins.join('、')+'，没有一种能让 '+i+' 减去它后得到可凑出的金额，记为 −1。';
    const c=coins.find(c=>b.dp[i-c]===x-1);
    return '用 '+(x-1)+' 枚凑出 '+(i-c)+'，再加一枚面额 '+c+' 的硬币。对比所有可行面额，凑 '+i+' 最少要 '+x+' 枚。';
  },'只有 3 元和 4 元硬币，怎样用最少枚数凑出 6 元？','两枚 3 元。先拿 4 元会剩 2 元，无法再凑齐。');

  guide(32,'每格只统计在当前位置结束的最长有效括号段，最后取最大值。',({s},b,a)=>{
    if(a.empty)return '空串没有括号可配对，因此有效长度为 0。';
    const i=b.dp.length,k=i-b.dp[i-1]-2;
    if(s[i-1]==='(')return '下标 '+(i-1)+' 的左括号还在等待闭合。这里没有完整的有效结尾，记为 0。';
    if(!a.dp[i])return '跳过前面长度 '+b.dp[i-1]+' 的有效段，'+(k<0?'已越过开头':'下标 '+k+' 也是右括号')+'，当前右括号无法配对。';
    return '下标 '+k+' 的左括号可配对。左侧相邻有效段 '+b.dp[k]+'、新的一对 2 和中间 '+b.dp[i-1]+' 合计 '+a.dp[i]+'。';
  },'“()()” 最后一个右括号刚组成一对，为什么能记录 4？','因为新的一对紧挨着前一段有效括号，两段可以直接拼接成一个连续的有效段。');

  guide(300,'找严格递增子序列的长度，逐列维护每种长度的最小结尾。',({nums},b,a,v)=>{
    const x=nums[b.i],k=+v;
    if(k===b.tails.length)return k?x+' 大于当前最长序列的最小结尾 '+b.tails[k-1]+'，可扩展到长度 '+(k+1)+'。':
      '首个数字 '+x+' 可以独立成段，所以它是长度 1 的第一个结尾。';
    return x===b.tails[k]?x+' 与第 '+(k+1)+' 列相等，严格递增不允许用相等元素增加长度。':
      '把长度 '+(k+1)+' 的结尾从 '+b.tails[k]+' 降到 '+a.tails[k]+'，以后能接上的数更多。';
  },'输入 [3, 5, 1] 得到结尾表 [1, 5]，它本身是原数组的子序列吗？','不是。1 出现在 5 后面，两列可以来自不同子序列，表长 2 才是要求的答案。');

  guide(152,'找连续子数组的最大乘积，每个结尾同时保留最大值和最小值。',({nums},b,a)=>{
    const i=b.lo.length,max=a.hi.length>b.hi.length,x=nums[i],name=max?'最大':'最小';
    if(!i)return '首项 '+x+' 是目前唯一的非空子数组，所以'+name+'乘积也是 '+x+'。';
    return '单独取 '+x+'，或延续上一轮得到 '+(x*b.hi[i-1])+'、'+(x*b.lo[i-1])+'。'+(x<0?'乘负数会交换大小顺序。':'')+
      '当前结尾的'+name+'值是 '+(max?a.hi[i]:a.lo[i])+'。';
  },'输入 [-2, 0, -3] 能选两端的负数得到乘积 6 吗？','不能。子数组必须连续，两端相连就必须包含中间的 0，所以最大乘积是 0。');

  guide(139,'用字典中的词拼出整个字符串，逐个检查前缀能否分词。',({s},b,a,v)=>{
    if(v==='skip')return '在已打勾的切口后，没有一个词能恰好拼到 “'+s.slice(0,b.to)+'” 末尾。更长的前缀还可以继续尝试。';
    return (+v?'前 '+v+' 个字符已能拆分':'起点之前是空串')+'，再接上词典中的 “'+s.slice(+v,b.to)+'”，前 '+b.to+' 个字符就都能拆分了。';
  },'词典只有 “ab”。前缀 “a” 不能分词，能否提前判定 “abab” 失败？','不能。更长前缀可以跨过这个切口，整个串能拆成 ab 和 ab。');

  guide(416,'每个下标只能用一次，试着凑出总和的一半，剩下的就自动等分。',({nums},b,a,v)=>{
    const total=nums.reduce((x,y)=>x+y,0),half=total/2;
    if(a.odd)return '总和 '+total+' 除以 2 余 1。两组整数的和不可能都为 '+half+'。';
    if(a.sums){
      const x=nums[b.i];
      if(+v===-1)return x+' 超出了容量 '+half+'，只能保留上一轮已有的和。';
      return '上一轮的 '+(+v-x)+' 加上 '+x+' 得到 '+v+'。只用上一轮的数值，避免重复使用下标 '+b.i+'。';
    }
    const sum=a.picked.reduce((v,i)=>v+nums[i],0);
    return '加入 '+nums[+v]+' 后，第一组总和是 '+sum+'。'+(half===sum?'剩余数字的和也等于 '+half+'，划分完成。':
      '还差 '+(half-sum)+'，可以用其他下标的数字补齐。');
  },'数组 [1, 2, 5] 的总和为偶数，为什么仍然无法等分？','每组需要 4。数字 5 已超过目标，剩下的 1 与 2 加起来也只有 3。');

  guide(5,'选一个字符或字符间隙作中心，两边同步扩展，找最长连续回文。',({s},b,a,v)=>{
    if(b.center==null)return +v%2?'从下标 '+(a.l)+' 和 '+a.r+' 之间起步。偶数长度回文没有单独的中心字符。':
      '下标 '+(+v/2)+' 的 “'+s[+v/2]+'” 自身已是回文，两侧要同时匹配才能延长。';
    if(v==='stop')return (b.l<0||b.r>=s.length?'一侧已经到达字符串边界':'两侧的 “'+s[b.l]+'” 和 “'+s[b.r]+'” 不同')+'，这个中心不能继续扩展。';
    return '两端都是 “'+s[b.l]+'”，中间部分已对称，可以一起纳入，形成 “'+s.slice(b.l,b.r+1)+'”。';
  },'“aba” 和 “aca” 同为最长回文时，一定要返回第一个吗？','若题目接受任一最长回文，两者都可以。按从左到右扫描且仅在更长时更新，就会保留第一个。');

})(window.XingtuAlgoLab);
