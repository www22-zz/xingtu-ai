/* 二叉树教学使用层序输入的原始下标区分同值节点。缺失孩子不占后续父节点的位置。 */
(function (lab) {
  'use strict';
  const {define,check,list,integer,seq,row,label,math,pick,chips}=lab.lessonKit;
  const ids=[94,98,101,102,104,124,199,226,230,543];
  for(const id of ids) {
    const fields={root:'层序节点（用 null 表示空孩子）'};
    if(id===230) fields.k='第几小';
    lab.simulations[id]={fields,build:treeLesson};
  }

  function parse(values) {
    if(!Array.isArray(values)||values.length>23||values.some(v=>v!==null&&(!Number.isInteger(v)||Math.abs(v)>999))) {
      throw new Error('请填写至多 23 个节点或空位，节点值须为 −999 到 999 的整数。');
    }
    const nodes=[];
    function read(i,depth) {
      if(values[i]==null) return null;
      const node={id:i,value:values[i],depth,left:null,right:null};
      nodes.push(node);
      return node;
    }
    const root=read(0,0);
    let i=1;
    for(let k=0;k<nodes.length&&i<values.length;k++) {
      const parent=nodes[k];
      parent.left=read(i++,parent.depth+1);
      parent.right=read(i++,parent.depth+1);
    }
    if(values.slice(i).some(v=>v!==null)) throw new Error('有节点缺少父节点，请检查空位。');
    if(nodes.length>13||nodes.some(n=>n.depth>5)) throw new Error('画板最多展示 13 个非空节点和 6 层。');
    return {root,nodes};
  }

  // 重新按当前指针排版，建树、翻转和展开时不依赖输入数组里的旧位置。
  function treeBoard(root,finished=new Set(),notes=new Map()) {
    function position(node,cursor,depth,nodes) {
      if(!node) return cursor;
      nodes.push(node);
      const i=position(node.left,cursor,depth+1,nodes);
      node.x=40+61*i;
      node.y=32+92*depth;
      return position(node.right,i+1,depth+1,nodes);
    }
    return function draw(active=[],caption='') {
      if(!root) return '<div class="ls-math">∅ 空树</div>';
      const nodes=[];
      position(root,0,0,nodes);
      const width=80+61*(nodes.length-1);
      const height=58+Math.max(...nodes.map(n=>n.y));
      let lines='',points='';
      for(const n of nodes) {
        for(const child of [n.left,n.right]) {
          if(child) lines+='<path d="M'+n.x+' '+n.y+' L'+child.x+' '+child.y+'"/>';
        }
        const tone=active.includes(n)?'now':finished.has(n)?'hit':'';
        points+='<g class="'+tone+'" transform="translate('+n.x+' '+n.y+')"><circle r="25"/><text y="6">'+n.value+'</text>'+
          (notes.has(n)?'<text class="ls-return" y="44">'+lab.esc(notes.get(n))+'</text>':'')+'</g>';
      }
      return '<div class="ls-tree"><svg role="img" aria-label="二叉树，黄色表示当前访问，绿色表示已处理" viewBox="0 0 '+width+' '+height+'" style="width:'+width+'px">'+lines+points+'</svg></div>'+
        '<div class="ls-label">左孩子在左下 · 右孩子在右下 · 绿色已处理</div>'+
        (caption?'<div class="ls-math">'+lab.esc(caption)+'</div>':'');
    };
  }

  function levelOrder(root) {
    const result=[],q=[root];
    while(q.length) {
      const n=q.shift();
      result.push(n?.value??null);
      if(n) q.push(n.left,n.right);
    }
    while(result.length&&result.at(-1)===null) result.pop();
    return result;
  }

  function treeLesson({root:values,k},add,id) {
    const {root,nodes}=parse(values);
    const finished=new Set(), notes=new Map(), result=[];
    const draw=treeBoard(root,finished,notes);
    add('从根节点开始',root?'沿连线观察左右子树。空孩子没有连线。':'空树没有可访问的节点。',draw(root?[root]:[]));
    if(id===102||id===199) {
      let layer=root?[root]:[],level=0;
      while(layer.length) {
        level++;
        const list=layer.map(n=>n.value), next=layer.flatMap(n=>[n.left,n.right].filter(Boolean));
        add('处理第 '+level+' 层','当前队列有 '+list.length+' 个节点。处理这批节点时，把孩子放到下一层。',draw(layer,'本层  '+list.join(' → ')),
          level===1?['下一层会有几个节点？',String(next.length),String(next.length+1),'只数非空孩子，每个孩子只入队一次。']:null);
        layer.forEach(n=>finished.add(n));
        result.push(id===102?list:list.at(-1));
        add(id===102?'整层入列':'保留最右侧',id===102?'把本层的值作为一个整体加入结果。':'队列从左到右，最后的 '+list.at(-1)+' 是这一层右边能看到的节点。',
          draw(id===102?layer:[layer.at(-1)],JSON.stringify(result)));
        layer=next;
      }
      return result;
    }
    if(id===94||id===230) {
      if(id===230) {
        const sorted=nodes.slice().sort((a,b)=>a.x-b.x);
        if(!Number.isInteger(k)||k<1||k>nodes.length||sorted.some((n,i)=>i&&n.value<=sorted[i-1].value))
          throw new Error('需要严格有序的二叉搜索树，k 应在 1 到节点数之间。');
      }
      const stack=[];
      let current=root;
      while(current||stack.length) {
        while(current) {
          stack.push(current);
          add('压栈 '+current.value,'先保存回来的位置，继续进入左子树。',draw([current],'栈底　'+stack.map(n=>n.value).join(' → ')+'　栈顶'));
          current=current.left;
        }
        current=stack.pop();finished.add(current);result.push(current.value);
        add('访问 '+current.value,'左子树已经处理完。当前值是中序序列中的第 '+result.length+' 项。',draw([current],'已访问　'+result.join(' → ')));
        if(id===230&&result.length===k) return current.value;
        current=current.right;
      }
      return result;
    }
    if(id===98) {
      function valid(n,lo,hi) {
        if(!n) return true;
        const ok=lo<n.value&&n.value<hi;
        const bounds='('+(lo===-Infinity?'−∞':lo)+', '+(hi===Infinity?'+∞':hi)+')';
        add('检查 '+n.value,'从祖先传下来的允许范围是 '+bounds+'，不含两个端点。',draw([n],n.value+' ∈ '+bounds+' ?'),
          ['当前节点符合范围吗？',ok?'符合':'不符合',ok?'不符合':'符合',ok?'向左收紧上界，向右收紧下界。':'违反祖先给出的约束，整棵树不合法。']);
        finished.add(n);
        return ok&&valid(n.left,lo,n.value)&&valid(n.right,n.value,hi);
      }
      return valid(root,-Infinity,Infinity);
    }
    if(id===101) {
      function mirror(a,b) {
        if(!a&&!b) return true;
        const match=a?.value===b?.value;
        add('检查镜像位置',match?'两个值相同，接着交叉比较左右孩子。':'值或位置不匹配，整棵树不对称。',draw([a,b],(a?.value??'∅')+' ↔ '+(b?.value??'∅')));
        if(!match) return false;
        finished.add(a);finished.add(b);
        return mirror(a.left,b.right)&&mirror(a.right,b.left);
      }
      return !root||mirror(root.left,root.right);
    }
    if(id===226) {
      function reverse(n) {
        if(!n) return;
        reverse(n.left);reverse(n.right);
        if(n.left||n.right) {
          add('准备交换 '+n.value+' 的孩子','两个子树内部已经翻转，现在交换它们在父节点下的位置。',draw([n]));
          [n.left,n.right]=[n.right,n.left];
          add('完成交换','节点值保持不变，左右连接已经调换。',draw([n]));
        }
        finished.add(n);
      }
      reverse(root);
      return levelOrder(root);
    }
    if(id===124&&!root) throw new Error('最大路径和至少需要一个节点。');
    let best=id===124?-Infinity:0;
    function visit(n) {
      if(!n) return 0;
      add('进入节点 '+n.value,'先递归求左右子树，空孩子返回 0。',draw([n]));
      const a=Math.max(0,visit(n.left)), b=Math.max(0,visit(n.right));
      const own=id===124?n.value:1;
      const up=own+Math.max(a,b);
      best=Math.max(best,a+b+(id===124?n.value:0));
      notes.set(n,'↑ '+up);
      const why=id===104?'把两个高度中较大的加一，得到以当前节点为根的深度。':
        id===543?'经过当前节点的路径长 '+(a+b)+' 条边。全局最长为 '+best+' 条边，向上只返回单侧高度。':
        '两侧负贡献按零计。经过这里的路径和为 '+(n.value+a+b)+'，历史最大为 '+best+'。向上只能延伸一支。';
      add('向父节点返回 '+up,why,draw([n],own+' + max('+a+', '+b+') = '+up));
      finished.add(n);
      return up;
    }
    const depth=visit(root);
    return id===104?depth:best;
  }

  const treeFields={root:'层序节点（用 null 表示空孩子）'};
  const actions=(a,b)=>'<div class="ls-decide">'+pick(a,a)+pick(b,b)+'</div>';

  define([236],{...treeFields,p:'节点 p 的值',q:'节点 q 的值'},({root:values,p,q},add)=>{
    const {root,nodes}=parse(values);
    const byValue=new Map(nodes.map(n=>[n.value,n]));
    check(nodes.length===byValue.size && byValue.has(p) && byValue.has(q) && p!==q,
      '节点值需互不相同，p 和 q 应是树中两个不同的值。');
    const notes=new Map([[byValue.get(p),'p'],[byValue.get(q),'q']]);
    const done=new Set(), draw=treeBoard(root,done,notes);
    add('寻找最近的交汇点','每棵子树向上返回一个节点或空值。观察两个目标的信号在哪里汇合。',draw([], 'p = '+p+'　q = '+q));
    let stopped=false,merged=false;
    function visit(n) {
      if(!n) return null;
      if(n.value===p||n.value===q) {
        const current='返回 '+n.value, go='继续找孩子';
        if(!stopped) {
          add('命中目标 '+n.value,'当前节点也可以是自己的祖先。想一想，若另一个目标就在它下方会怎样？',
            draw([n])+actions(go,current),
            ['这一支应该如何处理？',current,go,'另一个目标若在下方，当前目标就是最近公共祖先。若在别处，上层仍能收到当前信号。']);
          stopped=true;
        }
        done.add(n);
        notes.set(n,'↑ '+n.value);
        add('将目标传回上层','命中目标后直接返回，跳过它下方的分支。',draw());
        return n;
      }
      add('下探节点 '+n.value,'先收集左边的返回值，再收集右边的返回值。',draw([n]));
      const left=visit(n.left), right=visit(n.right);
      const answer=left&&right?n:left||right;
      const report='左 ↑ '+(left?.value??'∅')+'　右 ↑ '+(right?.value??'∅');
      const why=left&&right?'两个目标分居两侧，在这里第一次汇合。':answer?'只有一边传回了节点，原样向上传递。':'两个孩子都没有找到目标，这一支返回空值。';
      if(answer&&!merged) {
        const branch='返回 '+(left||right).value, here='返回 '+n.value;
        add('合并左右返回值','检查两侧的信号，决定要传回哪一个节点。',draw([n],report)+actions(here,branch),
          ['节点 '+n.value+' 应向父层传回什么？',left&&right?here:branch,left&&right?branch:here,why]);
        merged=true;
      }
      notes.set(n,'↑ '+(answer?.value??'∅'));
      done.add(n);
      add('回传 '+(answer?.value??'∅'),why,draw([],report));
      return answer;
    }
    const result=visit(root);
    add('定位最近公共祖先','从根调用返回的节点同时覆盖 p 和 q，黄色标出它的位置。',draw([result]));
    return result.value;
  });

  // 两种构造都递归切分左闭右开区间。105 从前序取值，108 直接取中点。
  define([105],{preorder:'前序遍历',inorder:'中序遍历'},construct);
  define([108],{nums:'严格递增数组'},construct);
  function construct({preorder,inorder,nums},add,id) {
    const rebuild=id===105, order=rebuild?inorder:nums;
    list(order,0,13,-999,999);
    const pos=new Map(order.map((v,i)=>[v,i]));
    if(rebuild) {
      list(preorder,order.length,order.length,-999,999);
      check(pos.size===order.length && new Set(preorder).size===order.length && preorder.every(v=>pos.has(v)),
        '前序和中序需包含相同的节点，且节点值不能重复。');
    } else check(order.every((v,i)=>!i||v>order[i-1]),'请输入严格递增且无重复的整数数组。');
    const initial=(rebuild?label('前序 · 根 → 左 → 右')+row(preorder):'')+
      label(rebuild?'中序 · 左 → 根 → 右':'有序区间 [0, '+order.length+')')+row(order);
    add(rebuild?'用前序找根，用中序分区':'按中点分配左右子树',
      rebuild?'前序的第一个值是整棵树的根。它在中序中的位置决定两棵子树各有多大。':'选取区间中点，偶数长度取中间偏右的节点。',initial);
    const tree={}, placed=new Set();
    let askedEven=false;
    function build(parent,side,start,l,r,depth) {
      if(l>=r) return;
      check(depth<=5,'建成的树超过 6 层，请缩短遍历序列。');
      const m=rebuild?pos.get(preorder[start]):Math.floor((l+r)/2);
      check(m>=l&&m<r,'遍历序列不一致，前序的根不在当前中序区间中。');
      const focus=seq(r-l).map(i=>i+l);
      const zone='['+l+', '+r+')', left=m-l, right=r-m-1;
      const before=(rebuild?label('前序 · 从下标 '+start+' 取根')+row(preorder,start,seq(r-l).map(i=>i+start)):'')+
        label((rebuild?'中序区间 ':'有序区间 ')+zone)+row(order,-1,focus);
      if(rebuild && depth===0) {
        const a=left+' 个', b=(left===0?1:left-1)+' 个';
        add('定位左子树的规模','在中序区间中找到前序首项 '+preorder[start]+'。',before+actions(b,a),
          ['左子树有几个节点？',a,b,'根在中序下标 '+m+'，它前面的 '+left+' 个值都属于左子树。']);
      } else if(!rebuild && (depth===0||(!askedEven&&(r-l)%2===0))) {
        const a='下标 '+m, b='下标 '+(m===l?m+1:m-1);
        if((r-l)%2===0) askedEven=true;
        const choices=order.map((_,i)=>i>=l&&i<r?'下标 '+i:undefined);
        const choose=r-l>1?label('有序区间 '+zone)+row(order,-1,[],{},choices):before+actions(a,b);
        add('计算中点','右端点 '+r+' 不属于区间。参考解将两个边界相加后向下整除。',choose,
          ['在 '+zone+' 中选哪个下标为根？',a,b,'⌊('+l+' + '+r+') / 2⌋ = '+m+'，两侧各剩 '+left+'、'+right+' 个节点。']);
      }
      const n={value:order[m],left:null,right:null};
      parent[side]=n;
      const attach=depth?'接到 '+parent.value+' 的'+(side==='left'?'左侧':'右侧'):'作为根节点';
      const split=label(zone+' · 左 '+left+' 个，右 '+right+' 个')+row(order,m,focus,{[m]:'根'});
      const why=rebuild?'前序下标 '+start+' 对应中序下标 '+m+'。'+(right?'右子树在前序跳过根与左侧 '+left+' 个节点，从下标 '+(start+1+left)+' 开始。':'右区间为空。'):
        '中点下标为 '+m+'，左边的数都更小，右边的数都更大。接下来递归处理两个区间。';
      add(n.value+' '+attach,why,split+treeBoard(tree.root,placed)([n]));
      placed.add(n);
      build(n,'left',start+1,l,m,depth+1);
      build(n,'right',start+1+left,m+1,r,depth+1);
    }
    build(tree,'root',0,0,order.length,0);
    add('检查构造结果','按层从左到右读取节点，缺失孩子用 null 补位，省略末尾空位。',treeBoard(tree.root,placed)());
    return levelOrder(tree.root);
  }

  define([114],treeFields,({root:values},add)=>{
    const {root}=parse(values);
    const chain=[];
    const fixed=()=>label('已固定的右链 · 所有左指针均为空')+math(chain.join(' → ')||'∅');
    let cur=root,asked=false;
    add('原地改写左右指针','从根开始，每次固定一个节点，沿新的右指针前进。',treeBoard(root)());
    if(!root) {
      add('检查空树','没有根节点可以处理。',treeBoard(root)()+actions('返回空链','添加头节点'),
        ['怎样原地展开空树？','返回空链','添加头节点','循环仅在当前节点非空时运行。空树没有节点需要连接。']);
      add('空链无需改写','没有节点，也没有指针需要更新。',fixed());
    }
    while(cur) {
      const draw=treeBoard(cur);
      if(cur.left) {
        let tail=cur.left;
        while(tail.right) {
          add('沿左子树的右边缘走','要保存原右子树，先找一处空的右指针。黄色节点还有右孩子，继续走。',fixed()+draw([tail]));
          tail=tail.right;
        }
        const notes=new Map([[tail,'尾'],[cur.left,tail===cur.left?'左 / 尾':'左']]);
        if(cur.right) notes.set(cur.right,'右');
        const scene=fixed()+treeBoard(cur,new Set(),notes)([cur,tail]);
        const from='原右树接到尾部', skip='覆盖左孩子';
        if(!asked) {
          const a=cur.right?from:'提升左树到右侧', b=cur.right?skip:'直接丢弃左树';
          add('为原右子树留位置','左子树最右侧的节点 '+tail.value+' 有空的右指针。先考虑前序中两棵子树的先后顺序。',scene+actions(b,a),
            ['在清空左指针之前，怎样保持前序？',a,b,'左子树整体在右子树之前。先把原右树（可能为空）挂到左树最右节点，再把左树搬到右侧。']);
          asked=true;
        }
        if(cur.right) add('保存原右子树','先接好这条边，随后改写当前节点的右指针就不会丢失子树。',
          scene+math('尾 '+tail.value+'.right ← '+cur.right.value));
        tail.right=cur.right;
        cur.right=cur.left;
        cur.left=null;
        add('提升左树，清空左指针','当前节点的右孩子已换成原左孩子。剩余子树会继续按同样方式展开。',fixed()+draw([cur,cur.right]));
      } else if(!asked && !cur.right) {
        const a='结束',b='回到根';
        add('到达末端','当前节点的左右指针都为空。',fixed()+draw([cur])+actions(a,b),
          ['固定此节点后如何继续？',a,b,'遍历沿右链单向前进，后继为空即结束。']);
      }
      chain.push(cur.value);
      cur=cur.right;
      add('固定节点 '+chain.at(-1),'左指针已为空。'+(cur?'下方显示尚未固定的部分。':'右链到此结束。'),
        fixed()+(cur?treeBoard(cur)([cur]):math('末尾 → ∅')));
    }
    return levelOrder(root);
  });

  define([437],{...treeFields,targetSum:'目标路径和'},({root:values,targetSum},add)=>{
    const {root}=parse(values);
    check(integer(targetSum,-9999,9999),'目标路径和需为 −9999 到 9999 的整数。');
    const counts=new Map([[0,1]]), path=[], notes=new Map(), finished=new Set();
    const draw=treeBoard(root,finished,notes);
    let total=0,askedMatch=false;
    const table=key=>{
      const entries=[...counts];
      return label('祖先前缀和 × 出现次数 · 已累计 '+total+' 条路径')+
        chips(entries.map(([s,c])=>s+' × '+c),entries.findIndex(([s])=>s===key));
    };
    add('在根之前放入前缀 0','从根出发的路径也能用前缀差计算，所以空前缀先记一次。',
      draw([], '目标和 = '+targetSum)+table());
    function visit(n,sum) {
      if(!n) return;
      sum+=n.value;
      const key=sum-targetSum, hit=counts.get(key)||0;
      path.push(n);
      notes.set(n,'Σ '+sum);
      const equation=sum+' − ('+targetSum+') = '+key;
      const before=draw([n],equation)+table(key);
      if(n===root||(!askedMatch&&hit)) {
        const a=hit+' 条', b=(hit?hit-1:1)+' 条';
        if(hit) askedMatch=true;
        add('查找旧前缀 '+key,'只能向下走，当前节点还没有入表。数一数路径上有几处前缀和等于 '+key+'。',before+actions(b,a),
          ['以 '+n.value+' 结尾的目标路径有几条？',a,b,'当前前缀为 '+sum+'，减去 '+key+' 得到目标和。这个旧前缀出现 '+hit+' 次，起点也就有 '+hit+' 种。']);
      }
      total+=hit;
      counts.set(sum,(counts.get(sum)||0)+1);
      const matches=[];
      let suffix=0;
      for(let i=path.length-1;i>=0;i--) {
        suffix+=path[i].value;
        if(suffix===targetSum) matches.push(path.slice(i).map(x=>x.value).join(' → '));
      }
      add('累计 '+hit+' 条，再登记 '+sum,'先查后加，避免目标为零时把空路径也算进去。现在允许孩子使用当前前缀。',
        draw([n],matches.length?matches.join('\n'):equation)+table(sum));
      visit(n.left,sum);visit(n.right,sum);
      path.pop();
      notes.delete(n);
      finished.add(n);
      if(counts.get(sum)===1) counts.delete(sum);
      else counts.set(sum,counts.get(sum)-1);
      add('回溯，移除一次 '+sum,'离开 '+n.value+' 后，它不再是路径上的祖先，其他分支不能使用这里的前缀。',draw()+table(sum));
    }
    visit(root,0);
    return total;
  });
})(window.XingtuAlgoLab);
