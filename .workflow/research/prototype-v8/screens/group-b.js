(() => {
  const chapter = () => volumes[state.volume].chapters[state.chapter];
  const label = (v,i,c) => `${volumes[v].name} · 第 ${i+1} 章 · ${c.name}`;
  const speakersInWork=()=>[...new Set(currentWork().chapters.flatMap(c=>c.sceneData.flatMap(s=>[...s.actors.map(a=>actorName(a.characterId)),...s.lines.map(l=>l.w)])).filter(Boolean))];
  const face = who => characters.find(c=>c[0]===who)?.[1];
  const portrait = who => face(who)?tile('face-'+face(who),'face',who):`<span class="gb-guest">${icon('user-round')}</span>`;
  const original = volumes.map(v=>v.chapters.slice());
  const texts = new WeakMap(), drafts = new WeakMap();
  let serial=0;
  const opening = [
    '雾是从傍晚涨上来的。先没过防波堤，再一寸一寸舔上码头的木桩。等最后一班渡船靠岸，岸上只剩一盏马灯，悬在一截看不见尽头的缆绳上。',
    '跳板落下的时候，旅人手里的信封滑到了脚边。信封上没写名字，只有一座用蓝墨水画的小灯塔，塔尖被雨洇开，像一粒正在融化的星。',
    '有人俯下身，替他拾了起来。',
    '“你也在找灯塔？”那是个穿浅灰外套的姑娘。她把信递还给他，手指在信封背面停了一下。“今晚雾太大，没人敢往里走。”',
    '旅人认出她就是刚才掌舵的人。船上有人叫她阿雾。',
    '“请问……灯塔还亮着吗？”',
    '“亮着。只是今晚的雾太厚，光出不来，人也进不去。”她松开缆绳，侧耳听了一会儿水声。',
    '“可我在船上的时候，分明看见了一整座塔。”',
    '阿雾抬头看了他一眼。“你看见的是昨天的塔。从今天起，它只照认得回来路的人。”',
    '她说完便往雾里走。灯影晃了一下，像有人在塔顶应了一声。',
    '沿着那一点微光走了不知多久，旅人推开一扇窄门。灯塔里的灯比想象中暗。沈默坐在旋梯底下，膝上摊着一本翻旧的登记册。',
    '“四十年，登记册上没有一个外来的名字。你是第一个。”',
    '“那我该签在哪儿？”',
    '“不急。先告诉我，你来找什么。”',
    '旅人摸了摸口袋里的信封。“找一个答应过我、却再没寄到的地址。”',
    '沈默把登记册合上，给他让出半张长凳。“灯只照海，不照人心。但你既然上来了，就先坐下。”',
    '从狭窄的窗子望出去，雾在这里薄一些，能看见潮沟里的水还亮着。',
    '“书里写的那一段，就发生在这里。”阿雾不知什么时候也跟了上来。',
    '“和书里写的，不太一样了。”',
    '“书只写结果。过程得你自己走过一遍，才算数。”',
    '她往深处走去，声音被雾泡得发软，像隔了一层水。旅人跟上去，身后的路一寸一寸被雾重新合拢。'
  ];
  function source(c){
    if(!texts.has(c)){
      const paragraphs=c.sourceParagraphs?.length?c.sourceParagraphs:c===original[0][0]?opening:c.sceneData.flatMap(sc=>sc.lines.map(l=>l.w?`${l.w}说：“${l.t}”`:l.t));
      texts.set(c,paragraphs.map((text,i)=>({paragraphId:`${c.chapterId}:p${i+1}`,text,origin:c,index:i})));
    }
    return texts.get(c);
  }
  window.chapterParagraphs=source;
  const initialVolumes=volumes;
  const importedChapters=new Map(original.flat().map(c=>[c.chapterId,c]));
  const pictureRef=a=>originalParagraph(a.originalChapterId??a.chapterId,a.originalParagraph??a.paragraph);
  function originalParagraph(chapterId,n){
    const initial=importedChapters.get(chapterId)||volumes.flatMap(v=>v.chapters).find(c=>c.chapterId===chapterId);
    if(!initial)return;
    return (imported.get(initial)||source(initial))[n-1];
  }
  function projectImage(a){
    const ref=pictureRef(a),target=locate(ref);
    const uses=consumers(({c,dep})=>included(c)&&dep.illustrationId===a.illustrationId);
    return {...a,category:categoryNames[a.category],id:a.illustrationId,art:a.image,ref,volume:target.v,chapter:target.i,paragraph:target.n+1,
      uses:[...new Set(uses.map(position))],open:()=>jump(target.v,target.i,target.c,target.n)};
  }
  window.sourceIllustrations=()=>currentWork().illustrations.map(projectImage);
  function locate(ref){
    for(const [v,vol] of volumes.entries())for(const [i,c] of vol.chapters.entries()){
      if(!texts.has(c)&&c!==ref.origin)continue;
      const n=source(c).indexOf(ref);
      if(n>=0)return {v,i,c,n};
    }
  }
  const imported=new WeakMap();
  let reader,highlight;
  function jump(v,i,c,n,lists){reader={v,i,c,lists};highlight=n;go('bible-source')}
  window.citeSource=(v,i,p)=>{
    const ref=typeof v==='string'?originalParagraph(v,i):originalParagraph((volumes===initialVolumes?original[v]?.[i]:volumes[v]?.chapters[i])?.chapterId,p);
    const target=ref&&locate(ref);if(!target)return toast('此处没有对应的原文段落');jump(target.v,target.i,target.c,target.n);
  };
  const focusFor=(c,s,l,citations=[])=>({workId:c.workId,volumeId:c.volumeId,kind:l?'sentence':s?'scene':'chapter',id:l?.lineId||s?.sceneId||c.chapterId,chapterId:c.chapterId,sceneId:s?.sceneId,sentenceId:l?.lineId,objectRevision:c.revision,citations});
  function selectionTools(el,context){
    return `<div class="gb-selectable" ${on(e=>{
      const sel=getSelection(), text=sel.toString().trim();
      if(!text||!e.currentTarget.contains(sel.anchorNode)||!e.currentTarget.contains(sel.focusNode))return;
      const rect=sel.getRangeAt(0).getBoundingClientRect(),bar=$('.gb-tools');
      bar.hidden=false;
      bar.style.top=`${rect.top>64?rect.top-bar.offsetHeight-6:rect.bottom+6}px`;
      bar.style.left=`${Math.max(8,Math.min(innerWidth-bar.offsetWidth-8,rect.left+rect.width/2-bar.offsetWidth/2))}px`;
      const {where,focus}=context(sel.getRangeAt(0).startContainer.parentElement);
      bar.querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{
        bar.hidden=true;
        openChat({context:where,focus});
        const input=$('#chat textarea');
        const quote=`${where}：“${text}”`;
        input.value=[input.value,i?quote:`关于${quote}，`].filter(Boolean).join('\n');
        input.dispatchEvent(new Event('input'));input.focus();
      });
    },'mouseup')}>${el}</div>`;
  }
  const toolbar=()=>`<div class="gb-tools floating line" hidden><button class="btn ghost sm">${icon('message-circle')}问制作组</button><button class="btn ghost sm">${icon('quote')}引用到对话</button></div>`;
  document.addEventListener('pointerdown',e=>{if($('.gb-tools')&&!e.target.closest('.gb-tools'))$('.gb-tools').hidden=true});
  const artTile=a=>`<img class="gb-original" alt="${h(a.title)}" src="${h(art(a.image))}">`;
  function tree(q=''){
    return (reader.lists||volumes).map((v,k)=>{
      const chapters=reader.lists?.[k]||v.chapters;
      const rows=chapters.map((c,i)=>{
        const n=q?source(c).findIndex(p=>p.text.includes(q)):-1;
        if(q&&n<0&&!c.name.includes(q))return '';
        return `<button class="chapter-row ${reader.c===c?'selected':''}" ${on(()=>jump(k,i,c,n,reader.lists))}><span class="num">${String(i+1).padStart(2,'0')}</span><span class="cut grow">${h(c.name)}</span>${n>=0?status(`第 ${n+1} 段`):c.referenceOnly?status('仅参考'):''}</button>`;
      }).join('');
      return rows?`<details ${q||reader.v===k?'open':''}><summary class="nav">${icon('chevron-right',14)}第 ${k+1} 卷 · ${h(v.name)}<span class="grow"></span>${status(chapters.length+' 章')}</summary>${rows}</details>`:'';
    }).join('')||'<p class="muted">没有找到相关原文</p>';
  }
  function sourceReader(){
    if(highlight===undefined)reader={v:state.volume,i:state.chapter,c:chapter()};
    const {v,i,c,lists}=reader,volName=(lists||volumes)[v].name,context=`${volName} · 第 ${i+1} 章 · ${c.name}`;
    const pics=volumes.flatMap(vol=>vol.works.flatMap(w=>w.illustrations));
    const prose=source(c).map((p,j)=>{
      const inline=pics.filter(a=>pictureRef(a)===p);
      return `<p data-para="${j+1}" class="${highlight===j?'gb-highlight':''}">${h(p.text)}</p>${inline.map(pic=>`<figure>${artTile(pic)}<figcaption class="muted">${h(pic.title)}</figcaption></figure>`).join('')}`;
    }).join('');
    const citation=el=>{
      const n=Number(el.closest('[data-para]')?.dataset.para||1),p=source(c)[n-1];
      return {where:`${context} · 第 ${n} 段`,focus:focusFor(c,null,null,[{chapterId:p.origin.chapterId,paragraphId:p.paragraphId,paragraph:p.index+1,text:getSelection().toString()}])};
    };
    return t2({title:'设定集',tabs:bibleTabs(),actions:search(volumes.reduce((n,v)=>n+v.chapters.length,0),q=>$('.gb-tree').innerHTML=tree(q.trim()))+btn('让制作组改','message-circle',()=>openChat({context,focus:focusFor(c)}),'primary'),body:pane(tree(),280,'gb-tree')+pane(`<article class="gb-prose"><div class="muted">第 ${v+1} 卷 · ${h(volName)}${c.referenceOnly?' · 仅供参考':''}</div><h2>第 ${i+1} 章　${h(c.name)}</h2>${selectionTools(prose,citation)}</article>`,null,'gb-reader')})+toolbar();
  }
  register('bible-source','原文',sourceReader,{nav:'bible',mount(){
    $('.gb-tree .selected')?.scrollIntoView({block:'nearest'});
    $('.gb-highlight')?.scrollIntoView({block:'center'});highlight=undefined;
  }});

  function draggable(holder,items,move){
    let from;
    items.forEach((row,i)=>{
      const grip=row.querySelector('.gb-grip')||row;
      grip.draggable=true;
      grip.ondragstart=e=>{from=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',i)};
      row.ondragover=e=>{if(from!=null){e.preventDefault();row.classList.add('gb-target')}};
      row.ondragleave=()=>row.classList.remove('gb-target');
      row.ondrop=e=>{if(from==null)return;e.preventDefault();row.classList.remove('gb-target');if(from!==i)move(from,i)};
      grip.ondragend=()=>{from=null;holder.querySelectorAll('.gb-target').forEach(el=>el.classList.remove('gb-target'))};
    });
  }
  const grip='<span class="gb-grip ib" title="拖动排序">'+icon('grip-vertical')+'</span>';
  function moveTo(list,from,to){list.splice(to,0,...list.splice(from,1))}
  function refresh(focus){
    const old=[...document.querySelectorAll('main .pane')].map(el=>el.scrollTop);
    render();document.querySelectorAll('main .pane').forEach((el,i)=>el.scrollTop=old[i]);
    if(focus){const el=$(focus);el?.scrollIntoView({block:'nearest'});el?.focus({preventScroll:true})}
  }
  const stepNames={script:'剧本',review:'审稿',direct:'演出',paint:'绘图',inspect:'监修'};
  function consumers(match){
    const result=[];
    for(const vol of volumes)for(const w of vol.works)for(const c of w.chapters){
      const completed=c.steps.filter(s=>s.executionId&&!c.dependencies.some(dep=>dep.stepId===s.stepId));
      const reads=completed.map(s=>({stepId:s.stepId,inputRef:s.inputRef||{chapterId:c.chapterId,chapterRevision:c.revision}}));
      for(const dep of [...c.dependencies,...reads]){
        const step=c.steps.find(s=>s.stepId===dep.stepId);
        const entry={w,c,dep,step,scene:c.sceneData.find(s=>s.sceneId===dep.sceneId)};
        if(match(entry))result.push(entry);
      }
    }
    return result;
  }
  const position=({c,scene})=>`《${c.name}》${scene?' · '+scene.name:''}`;
  function previewImpact(match,successors=new Map()){
    const affected=consumers(match),used=affected.filter(x=>x.step&&!['skipped','pending'].includes(x.step.status));
    const active=new Map(),assets=new Map(),targets=new Map();
    for(const {w,c,dep,step,scene} of used){
      const item={workId:w.workId,chapterId:c.chapterId,sceneId:dep.sceneId,stepId:step.stepId,taskId:step.taskId,sessionId:step.sessionId,assetId:dep.assetId,inputRef:dep.inputRef,executionId:step.executionId,status:step.status};
      const key=[w.workId,c.chapterId,dep.sceneId,step.stepId,dep.assetId].join(':');
      const target=successors.get(c.chapterId)||[c];
      targets.set(key,{...item,successors:target.map(t=>t.chapterId),label:`${position({c,scene})} · ${stepNames[step.stepId]}${target.length>1||target[0].chapterId!==c.chapterId?' → '+target.map(t=>t.name).join('、'):''}`});
      if(step.status==='running'&&step.executionId)active.set(step.executionId,{...item,role:step.role,label:`${roles[step.role]} · ${c.name} · ${stepNames[step.stepId]}`});
      if(dep.assetId&&step.stepId==='paint'&&step.status!=='queued'&&target.some(t=>!t.referenceOnly))assets.set(w.workId+':'+dep.assetId,{w,dep,scene,c});
    }
    const tasks=[...active.values()],images=[...assets.values()];
    const sharedUses=images.map(({w,dep})=>[...new Set(consumers(x=>included(x.c)&&x.w===w&&x.dep.assetId===dep.assetId&&x.step?.executionId).map(position))]);
    const lines=[];
    for(const [statuses,label] of [[['done'],'已交付'],[['queued'],'已排队'],[['failed','interrupted'],'待处理']]){
      const labels=new Set([...targets.values()].filter(t=>statuses.includes(t.status)).map(t=>t.label));
      if(labels.size)lines.push([label,[...labels].join('、')]);
    }
    if(images.length)lines.push([`涉及图片 · ${images.length} 张`,[...new Set(sharedUses.flat())].join('、')]);
    return {targets:[...targets.values()],tasks,images,sharedUses,lines,running:tasks.map(t=>t.label).join('；')};
  }
  function impact(lines,plan,decision){
    const options=['中止旧工作按新依据重来','先让当前工作跑完'];
    return `<div class="gb-impact stack"><h3>影响范围</h3><section class="card stack">${[...lines,...plan.lines].map(([title,text])=>`<div><b>${h(title)}</b><p class="muted">${h(text)}</p></div>`).join('')}</section>${plan.running?`<h3>正在进行</h3>${plan.tasks.map(t=>`<div class="line">${av(t.role)}${h(t.label)}</div>`).join('')}${options.map((s,i)=>`<button class="row ${decision.choice===i?'selected':''}" ${on(()=>{decision.choice=i;refresh()})}>${icon(decision.choice===i?'circle-dot':'circle')}${s}</button>`).join('')}${decision.choice!==undefined?`<p class="muted">${decision.choice?'本次交付保留旧依据，不会覆盖新稿。':'只停止上面列出的工作，其他任务照常继续。'}</p>`:''}`:''}</div>`;
  }
  function settle(decision,plan){
    const inFlight=plan.running?(decision.choice===0?'restart_new':'finish_old'):null;
    state.appliedImpact={targets:plan.targets,affectedTasks:plan.tasks,sharedUses:plan.sharedUses,inFlight};
    if(inFlight)state.inFlightDecision=decision.choice===0?'按新依据重来':'先完成原工作';
    for(const task of plan.tasks){
      const c=volumes.flatMap(v=>v.chapters).find(ch=>ch.chapterId===task.chapterId),w=c&&findWork(c.workId);
      const step=c?.steps.find(s=>s.executionId===task.executionId);
      if(!step)continue;
      step.disposition=inFlight;
      if(inFlight==='restart_new'){
        step.status=c.referenceOnly?'skipped':'queued';step.executionId=null;
        w.workflow.activities=w.workflow.activities.filter(a=>a.executionId!==task.executionId);
      }
    }
    const owners=new Map(volumes.flatMap(v=>v.chapters.map(c=>[c.chapterId,c])));
    for(const target of plan.targets)for(const chapterId of target.successors){
      const c=owners.get(chapterId);
      if(c&&included(c)){
        c.pendingImpact??=new Map();
        c.pendingImpact.set([target.stepId,target.sceneId,target.assetId].join(':'),target);
      }
    }
    delete decision.choice;
  }
  const choiceRequired=(plan,d)=>plan.running&&d.choice===undefined;

  // A chapter owns its stash. Scene and line identities survive reordering.
  const draft=()=>{
    const c=chapter();
    if(!drafts.has(c)){
      let start=0;
      const scenes=(c.scriptScenes||c.sceneData).map((sc,i)=>{
        const begin=sc.start??(c===original[0][0]?[0,10,16][i]:start);
        start+=sc.lines.length;
        const lines=sc.lines.map(l=>({...structuredClone(l),id:l.lineId,type:l.type||(l.w?'台词':'旁白')}));
        return {...sc,id:sc.sceneId,start:begin,lines};
      });
      drafts.set(c,{scenes,baseline:structuredClone(scenes),undo:[],selected:[],anchor:null,rewrites:[],panel:''});
    }
    return drafts.get(c);
  };
  const scene=()=>draft().scenes[state.scene];
  const allLines=d=>d.scenes.flatMap(s=>s.lines);
  function record(line){
    const d=draft();d.undo.push(line?{id:line.id,text:line.t,marks:line.marks}:{scenes:structuredClone(d.scenes)});delete d.choice;
  }
  function change(fn,focus){record();fn();draft().selected=[];refresh(focus)}
  function undo(){
    const d=draft();if(!d.undo.length)return;
    const prev=d.undo.pop();
    if(prev.scenes)d.scenes=prev.scenes;else Object.assign(allLines(d).find(l=>l.id===prev.id),{t:prev.text,marks:prev.marks});
    delete d.choice;d.selected=[];state.scene=Math.min(state.scene,d.scenes.length-1);refresh();
  }
  const markLabels={em:'强调',b:'加粗',dim:'弱化',whisper:'小声',shout:'大喊',glitch:'扭曲',hl:'高亮',ruby:'注音',speed:'变速',wait:'停顿'};
  const markText=l=>(l.marks||[]).map(m=>`${Object.hasOwn(markLabels,m.name)?markLabels[m.name]:m.name}${m.argument??''}${m.name==='wait'?' 秒':''} · ${m.from===m.to?`第 ${m.to} 字后`:l.t.slice(m.from,m.to)}`).join('、');
  // Only text styling belongs to a mark. No layout, remote resources or global selectors.
  const markProperties=new Set(['color','background-color','font-weight','font-style','font-size','text-decoration','text-decoration-color','text-decoration-line','text-decoration-style','text-shadow','letter-spacing','opacity','text-emphasis','text-emphasis-color','text-emphasis-style']);
  function textStyle(css){
    const declarations=document.createElement('span').style;
    for(const entry of css.split(';')){
      const colon=entry.indexOf(':'),prop=entry.slice(0,colon).trim().toLowerCase();
      const value=entry.slice(colon+1).trim();
      if(markProperties.has(prop)&&!/(?:url|var|image-set)\s*\(/i.test(value))declarations.setProperty(prop,value);
    }
    return h(declarations.cssText);
  }
  function speech(l,w){
    const marks=(l.marks||[]).filter(m=>m.to>m.from);
    if(!marks.length)return h(l.t);
    const custom=w.customMarks||{},styles=new Map();
    const cuts=new Set([0,l.t.length]);
    for(const m of marks){
      cuts.add(m.from);cuts.add(m.to);
      if(Object.hasOwn(custom,m.name))styles.set(m.name,textStyle(custom[m.name].css));
    }
    const offsets=[...cuts].sort((a,b)=>a-b);
    const html=offsets.slice(1).map((end,i)=>{
      const start=offsets[i],active=marks.filter(m=>m.from<=start&&m.to>=end);
      const classes=active.filter(m=>Object.hasOwn(markLabels,m.name)).map(m=>'gb-'+m.name).join(' ');
      const style=active.map(m=>styles.get(m.name)).filter(Boolean).join(' ');
      const attrs=`${classes?` class="${classes}"`:''}${style?` style="${style}"`:''}`;
      const text=l.t.slice(start,end),wrap=t=>`<span${attrs}>${h(t)}</span>`;
      const value=active.some(m=>styles.has(m.name)&&custom[m.name].perChar)?Array.from(text,wrap).join(''):wrap(text);
      const ruby=active.find(m=>m.name==='ruby');
      return (ruby?.from===start?'<ruby>':'')+value+(ruby?.to===end?`<rt>${h(ruby.argument)}</rt></ruby>`:'');
    }).join('');
    return `<span class="gb-speech">${html}</span>`;
  }
  window.scriptSpeech=speech;
  const pretty=l=>l.directive?`演出　${l.label}`:`${l.w||l.type}${l.type==='内心独白'?'（独白）':''}${l.alias?' · '+l.alias:''}　${l.t}${l.marks?.length?'　'+markText(l):''}`;
  function changes(d){
    return d.scenes.map((s,j)=>{
      const old=d.baseline.find(a=>a.id===s.id),before=old?.lines||[];
      const rows=[];
      let stage=!old||old!==d.baseline[j]||s.start!==old.start||d.scenes[j+1]?.start!==d.baseline[j+1]?.start;
      if(stage)rows.push([old?`第 ${d.baseline.indexOf(old)+1} 场 · 第 ${old.start+1}–${d.baseline[d.baseline.indexOf(old)+1]?.start??source(chapter()).length} 段`:'',`第 ${j+1} 场 · ${spanText(s,j)}`]);
      const oldById=new Map(before.map(b=>[b.id,b])),ids=new Set(s.lines.map(l=>l.id));
      const sentences=before.filter(l=>!l.directive),after=s.lines.filter(l=>!l.directive);
      if(sentences.length!==after.length||sentences.some((l,i)=>l.lineId!==after[i].lineId||l.w!==after[i].w))stage=true;
      const prior=before.filter(b=>ids.has(b.id));let commonIndex=0;
      for(const [i,l] of s.lines.entries()){
        const b=oldById.get(l.id),moved=b&&prior[commonIndex++]!==b;
        if(b&&!moved&&b.type===l.type&&b.t===l.t&&b.alias===l.alias&&b.w===l.w&&b.label===l.label&&b.assetId===l.assetId&&
          (b.marks?.length||0)===(l.marks?.length||0)&&!b.marks?.some((m,k)=>{
            const n=l.marks[k];return m.name!==n.name||m.from!==n.from||m.to!==n.to||m.argument!==n.argument;
          }))continue;
        if(l.directive&&l.assetId&&!currentWork().assets.get(l.assetId)?.image)stage=true;
        rows.push([b?(moved?`第 ${before.indexOf(b)+1} 行 · `:'')+pretty(b):'',(moved?`第 ${i+1} 行 · `:'')+pretty(l)]);
      }
      for(const b of before)if(!ids.has(b.id))rows.push([pretty(b),'']);
      return {s,j,rows,stage};
    }).filter(a=>a.rows.length);
  }
  function applyView(){
    const d=draft(),c=chapter(),delta=changes(d),changed=new Map(delta.map(e=>[e.s.sceneId,e]));
    const plan=previewImpact(({c:owner,dep,step})=>{
      if(owner!==c||!delta.length)return false;
      const edits=dep.sceneId?[changed.get(dep.sceneId)].filter(Boolean):delta;
      return edits.some(e=>{
        if(step.status==='running')return true;
        if(!e.stage)return false;
        if(dep.stepId==='paint')return dep.illustrationId&&!dep.characterId;
        return ['review','direct','inspect'].includes(dep.stepId);
      });
    });
    const stage=delta.filter(a=>a.stage),reuse=delta.length-stage.length;
    const lines=[['正式剧本',`写入 ${delta.length} 场修改${reuse?`，其中 ${reuse} 场可沿用演出`:''}。`],
      [`重写演出 · ${stage.length} 场`,stage.length?stage.map(({s})=>s.name).join('、'):'保留原有演出，只重新编译文字。'],
      ['当前试玩',c.awaitingStage||stage.length||plan.running?'在新演出和检查完成前保留可玩内容。':'重新编译后更新可玩内容。']];
    function apply(){
      settle(d,plan);
      const published=!c.awaitingStage&&!stage.length&&!plan.running&&c.publication.playable&&publishScript(c,d.scenes);
      if(!published){c.chapterRevision=(c.chapterRevision??c.publication.chapterRevision)+1;c.awaitingStage=true}
      c.revision++;c.scriptScenes=structuredClone(d.scenes);
      d.baseline=structuredClone(d.scenes);d.undo=[];
      back('script');toast(plan.running?`已应用修改 · ${state.inFlightDecision}`:'已应用修改');
    }
    const diff=delta.map(({s,j,rows,stage})=>`<section><div class="spread"><h3>第 ${j+1} 场 · ${h(s.name)}</h3>${status(stage?'重写演出':'沿用演出')}</div>${rows.map(([before,after])=>`<div class="gb-pair">${before?`<p><span>原稿</span>${h(before)}</p>`:''}${after?`<p><span>${before?'修改':'新增'}</span>${h(after)}</p>`:status('删除此行','alert')}</div>`).join('')}</section>`).join('');
    return t2({title:'应用修改',context:label(state.volume,state.chapter,c),back:'script',actions:btn('确认应用','check',!delta.length||choiceRequired(plan,d)?null:apply,'primary'),body:pane(`<div class="reading gb-diff stack"><h2>逐行对照</h2>${diff||'<p class="muted">本章没有待应用的修改</p>'}</div>`)+pane(impact(lines,plan,d),340)});
  }
  register('script-apply','剧本 · 应用修改',applyView,{nav:'script'});
  const lineSelector=l=>`[data-line="${l.id}"] .gb-text`;
  function insert(s,i,type,duplicate=false){
    const prev=s.lines[i],id=`line-${++serial}`,speaking=['台词','内心独白'].includes(type);
    if(!duplicate&&['动作','表情变化'].includes(type)){
      draft().command={sceneId:s.sceneId,after:prev?.id,type,actor:s.actors[0]?.characterId||characters[0][1],action:type==='动作'?'show':'face',slot:'center'};
      refresh('.gb-command');return;
    }
    const l=duplicate?{...structuredClone(prev),id,lineId:id}:{id,lineId:id,type,w:speaking?prev?.w||speakersInWork()[0]:0,t:''};
    change(()=>s.lines.splice(i+1,0,l),lineSelector(l));
  }
  const actorName=id=>characters.find(c=>c[1]===id)?.[0]||'旅人';
  const actorOptions=()=>characters.filter(c=>currentWork().assets.has(c[1]+':standing'));
  const actionOptions=[['show','登场'],['hide','退场'],['move','移位'],['bg','切换背景'],['face','表情变化']];
  const slots=['left','center','right'],locations=['左侧','中央','右侧'];
  function commandEditor(s,cmd){
    const update=change=>{Object.assign(cmd,change);refresh('.gb-command')};
    const actors=actorOptions(),actor=cmd.actor,slot=cmd.slot;
    const expressions=[['平静','face'],['警惕','alert'],['惊讶','surprise']].flatMap(([name,key])=>{const a=currentWork().assets.get(`${actor}:${key}`);return a?[[name,a.image,key]]:[]});
    const expression=expressions[cmd.expression||0];
    const placesHere=places.filter(([,id])=>currentWork().assets.has(id+':night'));
    const place=placesHere[cmd.place||0];
    const asset=cmd.action==='bg'?`${place?.[1]}/night`:cmd.action==='face'?`${actor}/standing/${expression?.[2]}`:`${actor}/standing/face`;
    const args={show:{asset,slot,transition:'fade',duration:.2},hide:{target:actor,transition:'fade',duration:.2},face:{asset,duration:.2},move:{slot:cmd.from||'left',target:slot,easing:'ease-in-out',duration:.3},bg:{asset,transition:'fade',duration:.4}}[cmd.action];
    const title=actionOptions.find(a=>a[0]===cmd.action)[1];
    const what=cmd.action==='bg'?place?.[0]:cmd.action==='move'?locations[slots.indexOf(args.slot)]+' → '+locations[slots.indexOf(slot)]:`${actorName(actor)}${cmd.action==='show'?' · '+locations[slots.indexOf(slot)]:cmd.action==='face'?' · '+expression?.[0]:''}`;
    function save(){
      const id=cmd.edit||`line-${++serial}`;
      const assetId=cmd.action==='bg'?place[1]+':night':cmd.action==='face'?actor+':'+expression[2]:cmd.action==='show'?actor+':standing':undefined;
      const l={id,lineId:id,type:cmd.action==='face'?'表情变化':'动作',label:`${title} · ${what}`,directive:{type:'action',name:cmd.action,args},actor,assetId,image:currentWork().assets.get(assetId)?.image,settings:{...cmd}};
      change(()=>{s.lines.splice(cmd.edit?s.lines.findIndex(x=>x.id===cmd.edit):s.lines.findIndex(x=>x.id===cmd.after)+1,cmd.edit?1:0,l);draft().command=null;draft().current=s.lines.slice(s.lines.indexOf(l)+1).find(a=>!a.directive)?.id});
    }
    const opt=(values,current,key)=>tabs(values,current,i=>update({[key]:slots[i]}));
    return `<div class="card stack gb-command"><div class="spread"><b>演出指令</b>${ib('取消指令','x',()=>{draft().command=null;refresh()})}</div><div>${tabs(actionOptions.map(a=>a[1]),actionOptions.findIndex(a=>a[0]===cmd.action),i=>update({action:actionOptions[i][0]}))}</div>
      ${cmd.action==='bg'?`<div class="gb-choices">${placesHere.map(([name,image],i)=>`<button class="stack ${place===placesHere[i]?'selected':''}" ${on(()=>update({place:i}))}>${tile(image,'gb-small')}${name}</button>`).join('')}</div>`:cmd.action==='move'?kv('从',opt(locations,slots.indexOf(args.slot),'from')):`<div class="gb-choices">${actors.map(([name,id])=>`<button aria-label="${name}" class="line ${id===actor?'selected':''}" ${on(()=>update({actor:id,expression:0}))}>${portrait(name)}${name}</button>`).join('')}</div>`}
      ${['show','move'].includes(cmd.action)?kv('位置',opt(locations,slots.indexOf(slot),'slot')):''}
      ${cmd.action==='face'?`<div class="gb-choices">${expressions.map(([name,image],i)=>`<button class="line ${expression===expressions[i]?'selected':''}" ${on(()=>update({expression:i}))}>${tile(image,'face')}${name}</button>`).join('')}</div>`:''}
      <div class="spread"><span class="muted">${h(what)} · ${args.duration} 秒</span>${btn(cmd.edit?'更新指令':'插入指令','check',what&&(cmd.action==='face'?expression:actors.length||cmd.action==='bg')&&!(cmd.action==='move'&&args.slot===args.target)?save:null,'primary sm')}</div></div>`;
  }
  function layers(s,until){
    const actors=s.actors.map((a,i)=>({...a,slot:a.slot||slots[i===0?1:i===1?0:2]}));let bg=s.art,bgAssetId;
    for(const l of s.lines){
      if(l.directive){
        const {name,args}=l.directive,actor=actors.find(a=>a.characterId===l.actor);
        if(name==='bg'){bg=l.image;bgAssetId=l.assetId}
        if(name==='move'){const from=actors.find(a=>a.slot===args.slot);if(from)from.slot=args.target}
        if(name==='hide'&&actor)actors.splice(actors.indexOf(actor),1);
        if(name==='face'&&actor){actor.face=l.image;actor.faceAssetId=l.assetId}
        if(name==='show'){
          const prior=actors.find(a=>a.slot===args.slot);if(prior)actors.splice(actors.indexOf(prior),1);
          const next={characterId:l.actor,slot:args.slot,assetId:l.assetId,outfitId:'standing',expressionId:l.actor+':face'};
          if(actor&&actors.includes(actor))Object.assign(actor,next);else actors.push(next);
        }
      }
      if(l===until||until&&l.lineId===until.lineId)break;
    }
    return {actors,bg,bgAssetId};
  }
  window.scriptLayers=layers;
  function inspectLine(l,s){
    const d=draft(),range=d.range?.id===l.id?d.range:{from:0,to:l.t.length};
    const chosen=range.to>range.from?range:{from:0,to:l.t.length};
    function add(name,argument){
      if(name==='ruby'&&!argument)return;
      const mark={name,argument,...(name==='wait'?{from:range.to,to:range.to}:{from:chosen.from,to:chosen.to})};
      change(()=>{
        const keep=m=>name!=='ruby'||m.name!=='ruby'||m.from>=mark.to||m.to<=mark.from;
        l.marks=[...(l.marks||[]).filter(keep),mark];
      });
    }
    const setType=i=>change(()=>{l.type=['台词','内心独白','旁白'][i];l.w=i===2?0:l.w||speakersInWork()[0];if(!l.w)delete l.alias});
    function rule(){state.ruleFromEdit={text:l.t,chapterId:chapter().chapterId,source:`${chapter().name} · ${s.name}`};go('work-settings')}
    return `<section class="gb-inspector card stack"><div class="spread">${l.w||speakersInWork().length?tabs(['台词','内心独白','旁白'],['台词','内心独白','旁白'].indexOf(l.type),setType):'<b>旁白</b>'}${ib('关闭句子设置','x',()=>{d.edit=null;refresh()})}</div>
      ${l.w?`<div class="line"><label class="muted">显示名</label><input class="field grow" aria-label="显示名" value="${h(l.alias)}" placeholder="${h(l.w)}" ${on(e=>change(()=>l.alias=e.target.value.trim()),'change')}>${btn('选择表情','user-round',face(l.w)&&currentWork().assets.has(face(l.w)+':face')?()=>{d.command={sceneId:s.sceneId,after:s.lines[s.lines.indexOf(l)-1]?.id,actor:face(l.w),action:'face',slot:'center'};d.edit=null;refresh('.gb-command')}:null,'sm')}</div>`:''}
      <div class="gb-choices">${[...Object.entries(markLabels).slice(0,7),...Object.keys(currentWork().customMarks||{}).filter(name=>!Object.hasOwn(markLabels,name)).map(name=>[name,name])].map(([name,label])=>btn(label,null,l.t?()=>add(name):null,'sm')).join('')}</div>
      <div class="gb-choices"><input class="field gb-ruby" aria-label="读音" placeholder="读音">${btn('注音',null,()=>add('ruby',$('.gb-ruby').value.trim()),'sm')}${btn('变速 ×0.6',null,()=>add('speed',.6),'sm')}${btn('停顿 0.4 秒',null,()=>add('wait',.4),'sm')}${btn('保存为规则',null,l.t?rule:null,'ghost sm')}</div>
      ${(l.marks||[]).map((m,i)=>`<div class="spread"><span class="muted">${h(markText({...l,marks:[m]}))}</span>${ib('移除标记','x',()=>change(()=>l.marks.splice(i,1)))}</div>`).join('')}</section>`;
  }
  function inspectButton(l,s,j){
    return ib('句子设置','sliders-horizontal',()=>{
      activate(j);const d=draft();d.current=l.id;d.edit=d.edit===l.id?null:l.id;refresh('.gb-inspector');
    });
  }
  function menu(el,options,fn){
    const box=$('.gb-menu'),r=el.getBoundingClientRect();
    box.hidden=false;
    box.innerHTML=options.map((s,i)=>`<button class="nav" ${on(()=>{box.hidden=true;fn(s,i)})}>${h(s)}</button>`).join('');
    box.style.left=Math.min(innerWidth-box.offsetWidth-10,r.left)+'px';
    box.style.top=(r.bottom+box.offsetHeight>innerHeight-10?r.top-box.offsetHeight:r.bottom)+'px';
  }
  function speakers(el,lines){
    menu(el,[...speakersInWork(),'旁白'],who=>change(()=>{
      lines.filter(l=>!l.directive).forEach(l=>{delete l.alias;l.w=who==='旁白'?0:who;l.type=l.w?'台词':'旁白';l.f=face(who)?'face-'+face(who):''});
    },lineSelector(lines[0])));
  }
  document.addEventListener('pointerdown',e=>{if($('.gb-menu')&&!e.target.closest('.gb-menu,.gb-speaker'))$('.gb-menu').hidden=true});
  function shiftLines(selected,dir){
    const d=draft();
    change(()=>{
      for(const {lines} of d.scenes){
        const order=dir<0?lines.slice():lines.slice().reverse();
        for(const l of order){
          const i=lines.indexOf(l);
          if(selected.includes(l)&&lines[i+dir]&&!selected.includes(lines[i+dir]))moveTo(lines,i,i+dir);
        }
      }
    },lineSelector(selected[0]));
  }
  function bulk(){
    const d=draft(),selected=d.selected;
    return `<header class="compact-head gb-bulk"><h3>已选 ${selected.length} 行</h3><span class="grow"></span>${ib('上移','arrow-up',()=>shiftLines(selected,-1))}${ib('下移','arrow-down',()=>shiftLines(selected,1))}${btn('改说话人','users',e=>speakers(e.currentTarget,selected))}${btn('删除','trash-2',()=>change(()=>d.scenes.forEach(s=>s.lines=s.lines.filter(l=>!selected.includes(l)))))}${btn('问制作组','message-circle',()=>openChat({context:`${label(state.volume,state.chapter,chapter())} · ${selected.map(pretty).join(' / ')}`}))}${btn('取消',null,()=>{d.selected=[];refresh()},'ghost')}</header>`;
  }
  function selectLine(e,l){
    const d=draft();
    if(!e.shiftKey){d.anchor=l;return}
    e.preventDefault();const lines=allLines(d),a=lines.indexOf(d.anchor),b=lines.indexOf(l);
    if(a<0)d.anchor=l;
    d.selected=a<0?[l]:lines.slice(Math.min(a,b),Math.max(a,b)+1);refresh();
  }
  const insertTypes=()=>[...speakersInWork().length?['台词','内心独白']:[],'旁白',...actorOptions().length?['动作','表情变化']:[]];
  function line(l,i,s,j){
    const picker=e=>speakers(e.currentTarget,[l]);
    const keys=e=>{
      if(e.isComposing)return;
      if(e.key==='@'){e.preventDefault();speakers(e.currentTarget,[l])}
      if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();insert(s,i,l.type)}
      if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();shiftLines([l],e.key==='ArrowUp'?-1:1)}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'){e.preventDefault();insert(s,i,l.type,true)}
    };
    function edit(e){
      const text=e.currentTarget.innerText.replace(/\n$/,'');if(text===l.t)return;
      record(l);
      let start=0,end=0;
      while(start<Math.min(l.t.length,text.length)&&l.t[start]===text[start])start++;
      while(end<Math.min(l.t.length,text.length)-start&&l.t.at(-1-end)===text.at(-1-end))end++;
      const delta=text.length-l.t.length;
      l.marks=l.marks?.flatMap(m=>m.to<=start?[m]:m.from>=l.t.length-end?[{...m,from:m.from+delta,to:m.to+delta}]:[]);
      l.t=text;delete draft().range;
      const changed=changes(draft()).length;
      if(!$('.gb-stash')){draft().selected=[];refresh(lineSelector(l));return}
      $('.gb-stash').textContent=changed?'修改已暂存':'已同步';$('.gb-apply').disabled=!changed;
    }
    const d=draft();
    function focus(){activate(j);d.current=l.id}
    function remember(e){
      const sel=getSelection();if(!sel.rangeCount)return;
      const r=sel.getRangeAt(0);if(!e.currentTarget.contains(r.endContainer))return;
      const before=r.cloneRange();before.selectNodeContents(e.currentTarget);before.setEnd(r.startContainer,r.startOffset);
      d.range={id:l.id,from:before.toString().length,to:before.toString().length+r.toString().length};
    }
    const controls=`<span class="gb-handles line">${grip}${ib('插入行','plus',e=>menu(e.currentTarget,insertTypes(),t=>insert(s,i,t)))}</span>`;
    const head=`<div data-line="${h(l.id)}" class="gb-line ${d.selected.includes(l)?'gb-picked':''}" ${on(e=>selectLine(e,l),'mousedown')}>${controls}`;
    if(l.directive)return `${head}<span class="muted">演出</span><span class="gb-directive line"><button class="line" ${on(()=>{activate(j);d.command={...l.settings,edit:l.id};refresh('.gb-command')})}>${icon('clapperboard',14)}${h(l.label)}</button>${ib('删除指令','trash-2',()=>change(()=>s.lines.splice(i,1)))}</span></div>`;
    return `${head}${l.w?`<button class="gb-speaker cut" ${on(picker,'focus')} ${on(picker)}>${h(l.alias||l.w)}</button>`:'<span></span>'}
      <div role="textbox" contenteditable="plaintext-only" class="gb-text ${l.w?'':'gb-narration'} ${l.type==='内心独白'?'gb-inner':''}" aria-label="${l.w||l.type}" ${on(focus,'focus')} ${on(keys,'keydown')} ${on(edit,'input')} ${on(remember,'pointerup')} ${on(remember,'keyup')}>${h(l.t)}</div><span class="gb-handles">${inspectButton(l,s,j)}</span></div>${d.edit===l.id?inspectLine(l,s):''}`;
  }
  function activate(j){
    if(j===state.scene)return;
    state.scene=j;
    document.querySelectorAll('.gb-nav .chapter-scenes button').forEach((el,i)=>el.classList.toggle('selected',i===j));
    if($('.gb-side'))$('.gb-side').innerHTML=info(scene(),j);
    if($('.gb-facing'))$('.gb-facing').innerHTML=facing(scene(),j);
  }
  const spanText=(s,j)=>`第 ${s.start+1}–${draft().scenes[j+1]?.start??source(chapter()).length} 段`;
  function info(s,j,compact=false){
    const frame=layers(s,s.lines.find(l=>l.id===draft().current)),cast=[...new Set(frame.actors.map(a=>actorName(a.characterId)))];
    return `<div class="gb-info ${compact?'gb-brief line':'stack'}">${compact?'':'<h3>本场画面</h3>'}${tile(frame.bg,compact?'gb-small':'scene',s.name)}<div class="gb-cast grow"><h3>出场角色</h3>${cast.map(w=>`<span class="line">${frame.actors.find(a=>actorName(a.characterId)===w)?.face?tile(frame.actors.find(a=>actorName(a.characterId)===w).face,'face',w):portrait(w)}${h(w)}</span>`).join('')||status('无人出场')}</div><div class="gb-source">${btn('查看原文','book-open',()=>{activate(j);jump(state.volume,state.chapter,chapter(),s.start)},compact?'ghost sm':'')}<p class="muted">改编自${spanText(s,j)}</p></div></div>`;
  }
  function scriptScene(s,j){
    const where=`${label(state.volume,state.chapter,chapter())} · 第 ${j+1} 场 · ${s.name}`;
    const d=draft(),command=d.command?.sceneId===s.sceneId?commandEditor(s,d.command):'';
    const context=el=>({where,focus:focusFor(chapter(),s,s.lines.find(l=>l.id===el.closest('[data-line]')?.dataset.line))});
    const rewrite=btn('重写本场','sparkles',()=>{activate(j);startRewrite(s)},'ghost sm');
    return `<section class="gb-scene" data-scene="${j}"><div class="spread"><h2>第 ${j+1} 场 · ${h(s.name)}</h2><div class="line">${rewrite}${btn('讨论这一场','message-circle',()=>{activate(j);openChat({context:where,focus:focusFor(chapter(),s)})},'ghost sm')}</div></div>${info(s,j,true)}${command}${selectionTools(s.lines.map((l,i)=>line(l,i,s,j)).join(''),context)}${btn('插入行','plus',e=>menu(e.currentTarget,insertTypes(),t=>insert(s,s.lines.length-1,t)),'ghost sm')}</section>`;
  }
  function selectScene(i,j){
    draft().selected=[];const c=volumes[state.volume].chapters[i];activateWork(findWork(c.workId),c.chapterId);state.scene=j;render();
    $(`[data-scene="${j}"]`)?.scrollIntoView({block:'start'});
  }
  function splitScene(){
    const s=scene(),d=draft(),j=state.scene,rows=source(chapter()),end=d.scenes[j+1]?.start??rows.length;
    const cut=d.cut||{};
    function split(){
      record();const sceneId=`scene-${++serial}`;
      d.scenes.splice(j+1,0,{sceneId,id:sceneId,start:cut.start,lines:s.lines.splice(cut.line),actors:structuredClone(s.actors),art:s.art,name:`${s.name}（续）`});
      delete d.cut;state.scene++;back('script');$(`[data-scene="${state.scene}"]`).scrollIntoView();
    }
    function choose(key,value){cut[key]=value;d.cut=cut;refresh()}
    const sourceBody=rows.slice(s.start+1,end).map((p,i)=>`<button class="row ${cut.start===s.start+i+1?'selected':''}" ${on(()=>choose('start',s.start+i+1))}>${status(`第 ${s.start+i+2} 段`)}${h(p.text)}</button>`).join('');
    const scriptBody=s.lines.map((l,i)=>`<button class="row ${cut.line===i?'selected':''}" ${on(()=>choose('line',i))}>${status(`第 ${i+1} 行`)}${h(pretty(l))}</button>`).join('');
    return t2({title:'新增场次',back:'script',context:s.name,actions:btn('创建场次','check',cut.start&&cut.line!=null?split:null,'primary'),body:pane(`<div class="stack gb-cut"><h3>新场的原文起点</h3>${sourceBody}</div>`)+pane(`<div class="stack gb-from"><h3>新场的剧本起点</h3>${scriptBody}${btn('从空白剧本开始','plus',()=>choose('line',s.lines.length),cut.line===s.lines.length?'selected':'')}</div>`,420)});
  }
  function facing(s,j){
    const d=draft(),rows=source(chapter()),next=d.scenes[j+1],prev=d.scenes[j-1];
    const end=next?.start??rows.length;
    const boundary=(scene,start)=>change(()=>scene.start=start);
    return `<div class="stack"><div class="spread"><h3>原文对照</h3>${ib('关闭原文对照','x',()=>{d.panel='';refresh()})}</div><span class="muted">${h(s.name)} · ${spanText(s,j)}</span>
      ${btn('按原文改写','sparkles',()=>startRewrite(s,true))}
      ${prev?`<div class="spread">${btn('向前取一段','arrow-up',s.start>prev.start+1?()=>boundary(s,s.start-1):null,'sm')}${btn('首段归上场',null,end>s.start+1?()=>boundary(s,s.start+1):null,'sm')}</div>`:''}
      ${rows.slice(s.start,end).map((p,i)=>`<p><span class="muted">${s.start+i+1}　</span>${h(p.text)}</p>`).join('')}
      ${next?`<div class="spread">${btn('末段归下场',null,end>s.start+1?()=>boundary(next,end-1):null,'sm')}${btn('向后取一段','arrow-down',end+1<(d.scenes[j+2]?.start??rows.length)?()=>boundary(next,end+1):null,'sm')}</div>`:''}
      ${btn('查看原文','book-open',()=>jump(state.volume,state.chapter,chapter(),s.start),'ghost')}</div>`;
  }
  function startRewrite(s,fromSource=false){
    const d=draft(),c=chapter(),j=d.scenes.indexOf(s),until=d.scenes[j+1]?.start??source(c).length;
    d.panel='pending';
    if(d.job){refresh();return}
    const base=s.lines.filter(l=>!l.directive).map(l=>({...l}));
    const rows=source(c).slice(s.start,until);
    const job={name:s.name,sceneId:s.sceneId};d.job=job;
    job.timer=setTimeout(()=>{
      // Writer deliveries are keyed to the frozen line identities and original evidence.
      const rewrites=new Map([
        ['你也在找灯塔？今晚雾太大，没人敢往里走。','也去灯塔？这雾里，连船都不敢靠岸。'],
        ['请问……灯塔还亮着吗？','打扰一下……那盏灯，还亮着吗？'],
        ['亮着。只是今晚的雾太厚，光出不来，人也进不去。','亮着呢。可雾封了路，灯照不出来，我们也走不进去。'],
        ['那盏灯，是给谁留的？','那盏一直亮着的灯，在等谁？'],
        ['没有人回答。岸边只剩下一行浅浅的脚印。','回应他的只有潮声。浅浅的脚印一直延伸到岸边。']
      ]);
      const entries=base.flatMap((l,i)=>{
        const p=rows.find(p=>p.text.includes(l.t))||rows[i];
        const quote=p?.text.match(/“([^”]+)”/);
        const adapted=l.w?quote?.[1]:p?.text;
        const text=(fromSource?adapted:rewrites.get(l.t)||adapted)||l.t;
        if(text!==l.t)return [{lineId:l.lineId,old:l.t,text,selected:true,paragraphId:p?.paragraphId}];
        const offset=l.t.indexOf('……');
        if(offset<0||l.marks?.some(m=>m.name==='wait'))return [];
        return [{lineId:l.lineId,old:l.t,text:l.t,selected:true,marks:[...(l.marks||[]),{name:'wait',from:offset,to:offset,argument:.4}]}];
      });
      if(!fromSource&&!entries.some(e=>e.marks)){
        const l=base.find(l=>!l.marks?.length&&!entries.some(e=>e.lineId===l.lineId)&&l.t.length);
        if(l)entries.push({lineId:l.lineId,old:l.t,text:l.t,selected:true,marks:[{name:'speed',from:0,to:l.t.length,argument:.6}]});
      }
      d.job=null;d.rewrites.push({...job,entries,fromSource});
      if(route==='script'&&chapter()===c&&d.panel==='pending')refresh();
    },1200);
    refresh();
  }
  function pendingEditor(){
    const d=draft(),job=d.job,results=d.rewrites;
    const items=pending().filter(item=>item.route==='redraw-candidates');
    const stop=()=>{clearTimeout(job.timer);d.job=null;refresh();toast('已停止重写')};
    const result=results.map((r,k)=>{
      const s=d.scenes.find(sc=>sc.sceneId===r.sceneId);
      const target=e=>s?.lines.find(l=>l.lineId===e.lineId&&l.t===e.old);
      const enabled=r.entries.filter(e=>e.selected&&target(e));
      const dismiss=()=>{results.splice(k,1);refresh()};
      function accept(){
        record();for(const e of enabled)Object.assign(target(e),{t:e.text,marks:e.marks||[]});
        r.entries=r.entries.filter(e=>!enabled.includes(e));
        if(!r.entries.length)dismiss();else refresh();toast(`已暂存 ${enabled.length} 处改写`);
      }
      return `<section class="stack"><h3>${h(r.name)} · 本地示例 · ${r.fromSource?'按原文改写':'场次重写'}</h3>${r.entries.map(e=>`<button class="stack gb-review-pair" ${target(e)?on(()=>{e.selected=!e.selected;refresh()}):'disabled'}><span class="line muted">${icon(target(e)&&e.selected?'check-circle-2':'circle')}${target(e)?h(e.old):'原句已改动，请重新生成'}</span><span>${e.marks?'标记提案 · '+h(markText({t:e.text,marks:e.marks})):h(e.text)}</span></button>`).join('')||status('与当前剧本一致')}<div class="line">${btn('采用勾选','check',enabled.length?accept:null,'primary sm')}${btn('放弃本组',null,dismiss,'ghost sm')}</div></section>`;
    }).join('');
    return `<div class="stack"><div class="spread"><h3>待选结果</h3>${ib('关闭待选结果','x',()=>{d.panel='';refresh()})}</div>${job?`<div class="card stack">${av(2)}本地重写示例 · ${h(job.name)}${btn('停止生成','circle-stop',stop)}</div>`:''}${result}${items.map(item=>`<button class="row" ${on(()=>openItem(item))}>${item.image?tile(item.image,'face'):icon('images')}<span class="grow">${h(item.title)}</span>${icon('chevron-right')}</button>`).join('')}${!job&&!results.length&&!items.length?status('没有待选的重写或图片'):''}</div>`;
  }
  function preview(){
    const d=draft(),s=scene();
    const lines=s.lines.filter(l=>!l.directive);if(!lines.length)return toast('本场还没有可预览的文字');
    let i=Math.max(0,lines.findIndex(l=>l.id===d.current)),paused=false,timer;
    const box=$('.gb-preview');if(!box.hidden)return;box.hidden=false;box.scrollIntoView({block:'nearest'});
    const stop=()=>{clearTimeout(timer);box.hidden=true;box.innerHTML=''};
    function show(){
      clearTimeout(timer);if(!box.isConnected||box.hidden)return;
      const l=lines[i],frame=layers(s,l),marks=l.marks||[];
      const duration=marks.reduce((ms,m)=>ms+(m.name==='wait'?1000*m.argument:m.name==='speed'?(m.to-m.from)*65*(1/m.argument-1):0),1800+l.t.length*65);
      const actors=frame.actors.map(a=>{
        const image=a.face||currentWork().assets.get(a.expressionId)?.image||currentWork().assets.get(a.assetId)?.image;
        return image?`<span class="gb-actor gb-${a.slot} ${actorName(a.characterId)===l.w?'gb-speaking':''}">${tile(image,'face',actorName(a.characterId))}${h(actorName(a.characterId))}</span>`:'';
      }).join('');
      const speechHtml=speech(l,currentWork());
      box.innerHTML=`<div class="gb-stage" style="background-image:url('${h(art(frame.bg))}')">${actors}<div class="gb-dialog">${l.w?`<b>${h(l.alias||l.w)}</b>`:''}<p>${l.type==='内心独白'?'（'+speechHtml+'）':speechHtml}</p></div></div><div class="line"><b class="grow">草稿预览 · ${h(s.name)} · 第 ${i+1} 句</b>${btn(paused?'继续':'暂停',paused?'play':'pause',()=>{paused=!paused;show()},'sm')}${btn('停止预览','circle-stop',stop,'sm')}</div>`;
      if(!paused&&i<lines.length-1)timer=setTimeout(()=>{i++;show()},duration);
    }
    show();
  }
  register('script-scene','新增场次',splitScene,{nav:'script'});
  function script(){
    const c=chapter(),d=draft(),missing=!included(c)||!d.scenes.length||c.status==='等待';
    if(!scene())state.scene=0;
    if(state.scriptLineId){const j=d.scenes.findIndex(s=>s.lines.some(l=>l.lineId===state.scriptLineId));if(j>=0)state.scene=j}
    const chapters=currentWork().chapters.filter(a=>included(a)||a===c).map(a=>a===c?{...a,scenes:missing?[]:d.scenes.map(s=>s.name)}:a);
    const nav=chapterNav({chapters,current:chapters.findIndex(a=>a.chapterId===c.chapterId),statusFor:a=>a.referenceOnly?'仅参考':a.status,select:(i,j)=>selectScene(volumes[state.volume].chapters.findIndex(a=>a.chapterId===chapters[i].chapterId),j),actions:(_,i)=>chapters[i].chapterId===c.chapterId&&!missing?ib('新增场次','plus',(d.scenes[state.scene+1]?.start??source(c).length)-scene().start>1?()=>{delete d.cut;go('script-scene')}:null):''});
    const dirty=changes(d).length;
    const actions=missing?'':`<span class="gb-editor-tools line">${btn('预览','circle-play',preview,'ghost sm')}${btn('原文对照','columns-2',()=>{d.panel=d.panel==='source'?'':'source';refresh()},'ghost sm')}${btn('待选结果','list-checks',()=>{d.panel=d.panel==='pending'?'':'pending';refresh()},'ghost sm')}</span><span class="muted gb-stash">${dirty?'修改已暂存':'已同步'}</span>${ib('撤销编辑','undo-2',undo)}<button class="btn primary gb-apply" ${dirty?'':'disabled'} ${on(()=>go('script-apply'))}>${icon('check')}应用修改</button>`;
    const doc=missing?`<div class="reading stack"><h2>${c.referenceOnly?'本章不参与改编':'本章还没有剧本'}</h2><p class="muted">${c.referenceOnly?'原文保留为制作参考。':`编剧还未开始改编《${h(c.name)}》。`}</p><div>${btn('查看制作进度','clapperboard',()=>go('studio'))}</div></div>`:`<div class="reading"><div class="gb-preview stack" hidden></div>${d.scenes.map(scriptScene).join('')}</div>`;
    const inspector=missing?'':d.panel==='source'?facing(scene(),state.scene):d.panel==='pending'?pendingEditor():'';
    const html=t2({title:'剧本',context:label(state.volume,state.chapter,c),back:['player','studio','review-play'].includes(trail.at(-1)?.id)?'studio':null,actions,body:pane(nav,280,'gb-nav'+(inspector?' gb-fold':''))+pane(doc,null,'gb-doc')+(missing?'':inspector?pane(inspector,344,d.panel==='source'?'gb-facing':'gb-pending'):pane(info(scene(),state.scene),300,'gb-side'))});
    return (d.selected.length?html.replace(/<header.*?<\/header>/s,bulk()):html)+toolbar()+'<div class="gb-menu floating" hidden></div>';
  }
  register('script','剧本',script,{mount(){
    const nav=$('.gb-nav');
    nav.querySelector('.chapter-scenes .selected')?.scrollIntoView({block:'nearest'});
    $(`[data-scene="${state.scene}"]`)?.scrollIntoView({block:'start'});
    if(state.scriptLineId){
      const l=allLines(draft()).find(l=>l.lineId===state.scriptLineId);delete state.scriptLineId;
      if(l){const el=$(lineSelector(l));el?.scrollIntoView({block:'center'});el?.focus()}
    }
    draggable(nav,nav.querySelectorAll('.chapter-scenes .nav'),(a,b)=>change(()=>{
      const list=draft().scenes,starts=list.map(s=>s.start);moveTo(list,a,b);list.forEach((s,i)=>s.start=starts[i]);state.scene=b;
    }));
    document.querySelectorAll('.gb-scene').forEach((el,j)=>draggable(el,el.querySelectorAll('.gb-line'),(a,b)=>change(()=>moveTo(draft().scenes[j].lines,a,b))));
  },escape(){if(!$('.gb-menu').hidden)$('.gb-menu').hidden=true;else if($('.gb-preview:not([hidden])'))$('.gb-preview').hidden=true;else if(draft().panel){draft().panel='';refresh()}else if(draft().selected.length){draft().selected=[];refresh()}else if(trail.length)back()}});
  document.addEventListener('keydown',e=>{
    if(route==='script'&&$('#chat').hidden&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}
  },true);

  const outlines=new Map(),picksByRoute=new Map(),notes=new Map();
  const revision=()=>route.startsWith('revisit-');
  const reviewKey=()=>`${route}:${currentWork().workId}`;
  function outlineDraft(){
    if(!outlines.has(reviewKey())){
      const report=currentWork().importReport;
      const scoped=!revision()&&report&&!report.confirmed;
      const workIds=scoped?new Set(report.workIds):null;
      const scopedVolumes=scoped?volumes.filter(v=>report.volumeIds.includes(v.volumeId)):volumes;
      const scope=scopedVolumes.map(v=>makeVolume({volumeId:v.volumeId,name:v.name,
        works:workIds?v.works.filter(w=>workIds.has(w.workId)):v.works.slice()}));
      const lists=scope.map(v=>{
        const list=v.chapters.map(base=>{
          importedChapters.set(base.chapterId,base);
          const c={...base,base};texts.set(c,source(base));return c;
        });
        return Object.assign(list,{name:v.name,volumeId:v.volumeId});
      });
      const v=scope.findIndex(vol=>vol.volumeId===currentWork().volumeId);
      const i=scope[v].chapters.indexOf(chapter());
      outlines.set(reviewKey(),{scope,v,i,lists,mode:'',selected:new Set()});
    }
    return outlines.get(reviewKey());
  }
  function outlineChanges(d){
    const modified=[],affected=new Set(),successors=new Map();
    const owners=new Map(d.scope.flatMap(v=>v.chapters.flatMap(c=>source(c).map(p=>[p,c]))));
    const byVolume=new Map(d.scope.map(v=>[v.volumeId,v]));
    let prior;
    const all=d.scope.flatMap(vol=>vol.chapters);
    d.lists.forEach((list,v)=>{
      const old=byVolume.get(list.volumeId);
      if(!old)modified.push(`拆出第 ${v+1} 卷《${list.name}》`);
      else if(old.name!==list.name)modified.push(`卷名《${old.name}》改为《${list.name}》`);
      list.forEach((c,i)=>{
        const before=c.base,oldIndex=all.indexOf(before),oldRows=before&&source(before);
        const sources=new Set(source(c).map(p=>owners.get(p)));
        for(const origin of sources){
          if(!successors.has(origin.chapterId))successors.set(origin.chapterId,[]);
          successors.get(origin.chapterId).push(c);
        }
        if(before&&before.name!==c.name)modified.push(`《${before.name}》改为《${c.name}》`);
        if(before&&before.referenceOnly!==c.referenceOnly){
          modified.push(`《${c.name}》${c.referenceOnly?'仅作参考':'参与改编'}`);affected.add(before);
        }
        if(!before||source(c).length!==oldRows.length||source(c).some((p,j)=>p!==oldRows[j])){
          modified.push(`第 ${v+1} 卷 · 第 ${i+1} 章《${c.name}》重新划分，含 ${source(c).length} 段`);
          sources.forEach(origin=>affected.add(origin));
        }else if(before.volumeId!==list.volumeId||all[oldIndex-1]!==prior){
          modified.push(`《${c.name}》移至第 ${v+1} 卷 · 第 ${i+1} 章`);affected.add(before);
        }
        prior=before;
      });
    });
    const plan=previewImpact(({c})=>affected.has(c),successors);
    const lines=modified.length?[[`目录 · ${modified.length} 处调整`,modified.join('；')]]:[['目录未修改','调整章名、顺序或章节范围后，在这里查看影响。']];
    if(modified.length&&!affected.size)lines.push(['保留已有成果','只更新目录、标题和出处，不重写剧本或演出。']);
    else if(d.lists.some(list=>list.some(a=>a.referenceOnly!==a.base?.referenceOnly&&a.referenceOnly)))lines.push(['原文与已有成果','仅供参考的内容保留原文、停止后续改编。已发布画面不删除。']);
    return {modified,plan,lines,successors};
  }
  function saveOutline(d,delta){
    const prior=chapter(),owner=currentWork(),report=owner.importReport;
    const oldWorks=d.scope.flatMap(v=>v.works),used=new Set(),assignments=[];
    const volumeStart=volumes.findIndex(v=>v.volumeId===d.scope[0].volumeId);
    const available=new Map(oldWorks.map(w=>[w.workId,w]));
    const untouched=d.scope.map(v=>{
      const original=volumes.find(a=>a.volumeId===v.volumeId);
      const at=original.works.findIndex(w=>available.has(w.workId));
      return {original,before:original.works.slice(0,at),after:original.works.slice(at).filter(w=>!available.has(w.workId))};
    });
    const rebuilt=d.lists.map(list=>{
      const groups=[];
      for(const c of list){
        if(groups.at(-1)?.workId!==c.workId)groups.push({workId:c.workId,rows:[]});
        groups.at(-1).rows.push(c);
      }
      const works=groups.map(({workId,rows})=>{
        const base=available.get(workId);
        const w=used.has(base)?makeWork({
          name:rows[0].name,volumeId:list.volumeId,seriesId:base.seriesId,image:base.image,
          assets:new Map(base.assets),styleRef:base.styleRef,workStyleReference:structuredClone(base.workStyleReference),
          sourceLanguage:base.sourceLanguage,targetLanguage:base.targetLanguage,creationSettings:structuredClone(base.creationSettings),
          projectRoot:base.projectRoot,importReport:base.importReport,customMarks:structuredClone(base.customMarks),
          rules:structuredClone(base.rules),accent:base.accent,characterReferences:structuredClone(base.characterReferences),
          workflow:{stages:structuredClone(base.workflow.stages)}
        }):base;
        used.add(base);assignments.push({w,volumeId:list.volumeId,rows});return w;
      });
      return makeVolume({volumeId:list.volumeId,name:list.name,works});
    });
    // Paragraph objects keep import identity even after repeated splits and merges.
    const pictures=new Map();
    for(const w of oldWorks)for(const a of w.illustrations){
      const p=pictureRef(a);
      a.originalChapterId??=a.chapterId;a.originalParagraph??=a.paragraph;
      if(!pictures.has(p))pictures.set(p,[]);
      pictures.get(p).push(a);
    }
    const tasks=oldWorks.flatMap(w=>w.workflow.activities.filter(a=>a.chapterId));
    const assigned=new Set();
    for(const {w,volumeId,rows} of assignments){
      w.volumeId=volumeId;
      w.chapters=rows.map(c=>{
        const target=c.base||{chapterId:c.chapterId,art:c.art,status:'等待',scenes:[c.name]};
        if(c.base&&!imported.has(target))imported.set(target,source(target));
        Object.assign(target,{name:c.name,referenceOnly:c.referenceOnly});
        if(c.base&&delta.plan.targets.some(t=>t.chapterId===target.chapterId))target.revision++;
        const rows=source(c);
        target.sourceParagraphs=rows.map(p=>p.text);
        texts.set(target,rows);return hydrateChapter(target,w);
      });
      const ids=new Set(w.chapters.map(c=>c.chapterId));
      w.workflow.activities=[...w.workflow.activities.filter(a=>!a.chapterId),...tasks.filter(a=>ids.has(a.chapterId)&&(!w.chapters.find(c=>c.chapterId===a.chapterId).referenceOnly||d.choice===1&&delta.plan.tasks.some(t=>t.executionId===a.executionId)))];
      for(const item of [...crewItems,...alerts])if(ids.has(item.chapterId))item.workId=w.workId;
      w.illustrations=[];
      for(const c of w.chapters)source(c).forEach((p,n)=>{
        for(const a of pictures.get(p)||[]){
          Object.assign(a,{chapterId:c.chapterId,paragraph:n+1,paragraphId:p.paragraphId});
          w.illustrations.push(a);
        }
      });
      if(!oldWorks.includes(w)&&!productionQueue.includes(w))productionQueue.push(w);
      if(report&&!revision())w.importReport=report;
      assigned.add(w);
    }
    for(const w of oldWorks)if(!assigned.has(w)){
      const index=productionQueue.indexOf(w);if(index>=0)productionQueue.splice(index,1);
    }
    for(const {original,before,after} of untouched){
      if(!before.length&&!after.length)continue;
      const replacement=rebuilt.find(v=>v.volumeId===original.volumeId);
      if(replacement)replacement.works=[...before,...replacement.works,...after];
      else rebuilt.push(makeVolume({...original,works:[...before,...after]}));
    }
    volumes.splice(volumeStart,d.scope.length,...rebuilt);
    const next=assignments.find(({w})=>w.chapters.includes(prior))?.w||assignments[0].w;
    if(report&&!revision()){
      report.confirmed=true;
      report.volumeIds=[...new Set(assignments.map(row=>row.volumeId))];
      report.workIds=assignments.map(row=>row.w.workId);
    }
    settle(d,delta.plan);outlines.delete(reviewKey());notes.delete(reviewKey());
    for(const w of assigned)reconcileScope(w);
    activateWork(next,prior.chapterId);
    if(revision()){back('studio');toast('已更新目录')}
    else if(next.importReport)advanceCreation(next,'outline');
    else{navigate(next.illustrations.length?'review-illustrations':'review-visual');toast('已确认目录')}
  }
  function returnNote(){
    return `<section class="gb-note card stack"><h3>退回给资料员</h3><textarea rows="3" placeholder="说明需要调整的地方" ${on(e=>{notes.set(reviewKey(),e.target.value);$('.gb-return').disabled=!e.target.value.trim()},'input')}>${h(notes.get(reviewKey()))}</textarea><div class="line">${btn('取消',null,()=>{notes.delete(reviewKey());refresh()},'ghost')}<button class="btn primary gb-return" ${(notes.get(reviewKey())||'').trim()?'':'disabled'} ${on(()=>{const note=notes.get(reviewKey()).trim();notes.delete(reviewKey());returnForRevision(currentWork(),route,note)})}>提交意见</button></div></section>`;
  }
  const returnButton=()=>btn('退回修改','undo-2',()=>{notes.set(reviewKey(),notes.get(reviewKey())||'');refresh('.gb-note textarea')},'ghost');
  function outline(){
    const d=outlineDraft(),list=d.lists[d.v],c=list[d.i],rows=source(c),next=list[d.i+1],revisit=revision();
    const delta=outlineChanges(d),selected=d.selected;
    const select=(v,i)=>{
      if(d.batch){const a=d.lists[v][i];selected.has(a)?selected.delete(a):selected.add(a);refresh();return}
      d.v=v;d.i=i;d.mode='';refresh();$('.gb-detail').scrollTop=0;
    };
    function assign(group,value){group.forEach(a=>a.referenceOnly=value);selected.clear();d.batch=false;d.mode='';delete d.choice;refresh()}
    function volumeEdit(fn){fn();d.mode='';delete d.choice;refresh()}
    function moveEdge(dir){
      volumeEdit(()=>{
        const target=d.lists[d.v+dir];
        const a=dir<0?list.shift():list.pop();
        if(dir<0)target.push(a);else target.unshift(a);
        d.v+=dir;d.i=dir<0?target.length-1:0;
      });
    }
    function splitVolume(){volumeEdit(()=>{
      const tail=list.splice(d.i);
      d.lists.splice(d.v+1,0,Object.assign(tail,{volumeId:uid(),name:tail[0].name}));d.v++;d.i=0;
    })}
    function combine(){volumeEdit(()=>list.push(...d.lists.splice(d.v+1,1)[0]))}
    const toggle=mode=>{d.mode=d.mode===mode?'':mode;refresh()};
    const bulk=()=>{d.batch=!d.batch;selected.clear();d.mode='';refresh()};
    const whole=list.every(a=>a.referenceOnly);
    const volumeTools=`<div class="card stack gb-voltools"><div class="line"><label class="muted">卷名</label><input aria-label="卷名" class="field grow" value="${h(list.name)}" ${on(e=>{list.name=e.target.value.trim()||list.name;refresh()},'change')}>${btn(whole?'整卷参与改编':'整卷不参与改编',null,()=>assign(list,!whole),'sm')}</div><div class="gb-choices">${btn('首章移至上卷','arrow-up',d.v&&list.length>1?()=>moveEdge(-1):null,'sm')}${btn('末章移至下卷','arrow-down',d.v<d.lists.length-1&&list.length>1?()=>moveEdge(1):null,'sm')}${btn('从本章拆卷','columns-2',d.i?splitVolume:null,'sm')}${btn('合并下卷','book-copy',d.v<d.lists.length-1?combine:null,'sm')}</div></div>`;
    const batchTools=`<div class="card stack"><div class="spread"><h3>已选 ${selected.size} 章</h3>${btn('取消',null,bulk,'ghost sm')}</div><div class="gb-choices">${btn('全选本卷','check-check',()=>{list.forEach(a=>selected.add(a));refresh()},'sm')}${btn('选择其他卷',null,()=>toggle('volumes'),'sm')}${btn('参与改编',null,selected.size?()=>assign(selected,false):null,'sm')}${btn('不参与改编',null,selected.size?()=>assign(selected,true):null,'primary sm')}</div>${d.mode==='volumes'?d.lists.map(a=>`<button class="row" ${on(()=>{const all=a.every(row=>selected.has(row));a.forEach(row=>all?selected.delete(row):selected.add(row));refresh()})}>${icon(a.every(row=>selected.has(row))?'check-circle-2':'circle')}${h(a.name)}${status(a.length+' 章')}</button>`).join(''):''}<p class="muted">不参与改编的章节保留在原文中，只作制作参考。</p></div>`;
    const suggest=`<div class="card stack"><div class="line">${av(1)}<b>资料员 · 整理建议</b></div><p>${h(list.name)}共 ${list.length} 章。${list.length>1?`建议把《${h(list.at(-1).name)}》作为本卷收尾，保留前后章节的连续性。`:'本卷只含一章，可与相邻卷核对分界。'}</p><p class="muted">附录、人物表可只作参考，不参与改编。</p>${!revisit?btn('恢复原始划分','rotate-ccw',delta.modified.length?()=>{outlines.delete(reviewKey());render()}:null,'sm'):''}</div>`;
    function rename(e){
      const val=e.target.value.trim();if(val)c.name=val;d.mode='';refresh();
    }
    function split(at){
      const rest={...c,base:null,chapterId:uid(),sceneData:[],name:c.name+'（下）',status:'等待',scenes:[]};
      texts.set(rest,rows.slice(at));texts.set(c,rows.slice(0,at));
      list.splice(d.i+1,0,rest);select(d.v,d.i+1);
    }
    function merge(){texts.set(c,rows.concat(source(next)));list.splice(d.i+1,1);select(d.v,d.i)}
    const nav=d.lists.map((chapters,v)=>chapterNav({volume:v,volumeName:chapters.name,chapters,current:v===d.v?d.i:-1,scene:-1,select:(i,j)=>{select(v,i);if(d.batch)return;$(`.gb-extract [data-row="${chapters[i].sceneData[j]?.start||0}"]`)?.scrollIntoView({block:'nearest'})},
      statusFor:a=>a.referenceOnly?'仅参考':revisit?a.status:`${source(a).length} 段`,extra:a=>d.batch?icon(selected.has(a)?'check-circle-2':'circle'):'',actions:()=>d.batch?'':grip})).join('');
    const edit=d.mode==='name'?`<input class="field grow gb-name" aria-label="章名" value="${h(c.name)}" ${on(rename,'change')} ${on(e=>{if(e.key==='Enter')e.target.blur()},'keydown')}>`:`<h2 class="grow">${h(c.name)}</h2>${ib('改名','pencil',()=>{d.mode='name';refresh('.gb-name');$('.gb-name').select()})}`;
    const detail=`<div class="reading stack gb-outline-body"><div class="spread"><div class="muted">第 ${d.v+1} 卷 · 第 ${d.i+1} 章　${rows.length} 段</div><div class="line">${btn('整理建议','sparkles',()=>toggle('suggest'),'ghost sm')}${btn('卷设置','book',()=>toggle('volume'),'ghost sm')}</div></div>${d.batch?batchTools:d.mode==='volume'?volumeTools:d.mode==='suggest'?suggest:''}<div class="line">${edit}</div>
      ${d.batch?'':`<div class="line gb-actions">${btn(c.referenceOnly?'参与改编':'不参与改编',null,()=>assign([c],!c.referenceOnly),'sm')}${btn(d.mode==='split'?'取消拆分':'拆分','columns-2',rows.length>1?()=>{d.mode=d.mode==='split'?'':'split';refresh()}:null,'sm')}${btn('与下章合并','book-copy',next?merge:null,'sm')}<span class="grow"></span>${ib('上移','arrow-up',d.i?()=>{moveTo(list,d.i,d.i-1);select(d.v,d.i-1)}:null)}${ib('下移','arrow-down',next?()=>{moveTo(list,d.i,d.i+1);select(d.v,d.i+1)}:null)}</div>`}
      ${notes.has(reviewKey())?returnNote():''}${revisit?impact(delta.lines,delta.plan,d):''}
      <div class="gb-extract"><div class="spread"><h3>${d.mode==='split'?'选择下一章的起始段落':'原文对照'}</h3>${btn('查看原文','book-open',()=>jump(d.v,d.i,c,0,d.lists),'ghost sm')}</div>${rows.map((p,i)=>`<div data-row="${i}">${d.mode==='split'&&i?btn(`从第 ${i+1} 段拆分`,'plus',()=>split(i),'sm'):''}<p><span class="muted">${i+1}</span>${h(p.text)}</p></div>`).join('')}</div></div>`;
    const save=()=>saveOutline(d,delta);
    return t2({title:revisit?'回看目录':'审阅目录',back:'studio',context:`${work} · ${d.lists.length} 卷 · ${d.lists.flat().length} 章`,actions:btn('批量选择','list-checks',bulk,'ghost')+(revisit?btn('应用修改','check',!delta.modified.length||choiceRequired(delta.plan,d)?null:save,'primary'):returnButton()+btn('确认目录','check',save,'primary')),body:pane(nav,280,'gb-outline')+pane(detail,null,'gb-detail')});
  }
  for(const [id,title] of [['review-outline','审阅目录'],['revisit-outline','回看目录']])register(id,title,outline,{nav:'studio',mount(){
    const d=outlineDraft();
    document.querySelectorAll('.gb-outline .chapter-nav').forEach((nav,v)=>draggable(nav,nav.querySelectorAll('.chapter-entry'),(from,to)=>{
      moveTo(d.lists[v],from,to);d.v=v;d.i=to;d.mode='';refresh();
    }));
    $('.gb-outline .chapter-row.selected')?.scrollIntoView({block:'nearest'});
  }});

  const categoryNames={character:'角色',location:'地点',cg:'剧情插图',style:'画风',other:'其他'};
  function gallery(){
    const w=currentWork(),illustrations=window.sourceIllustrations();
    const key=reviewKey(),revisit=revision();
    if(!picksByRoute.has(key))picksByRoute.set(key,{choices:new Map(illustrations.map(a=>[a.id,a.keep])),uploads:[...(w.extraReferences||[])],preview:0});
    const d=picksByRoute.get(key),chosen=illustrations.map(a=>d.choices.get(a.id)??a.keep),{preview,inspecting}=d;
    const count=chosen.filter(Boolean).length,changed=illustrations.filter((a,i)=>chosen[i]!==a.keep);
    const dirty=changed.length||d.uploads.length!==(w.extraReferences||[]).length||d.uploads.some((a,i)=>w.extraReferences[i]!==a);
    function upload(){
      const input=document.createElement('input');input.type='file';input.accept='image/*';input.multiple=true;
      input.onchange=async()=>{
        for(const file of input.files){
          const img=new Image();img.src=URL.createObjectURL(file);
          try{await img.decode()}catch{URL.revokeObjectURL(img.src);toast('无法读取这张图片');continue}
          d.uploads.push({id:uid(),image:img.src,name:file.name,category:'other'});
        }
        if(reviewKey()===key)refresh('.gb-uploads');
      };input.click();
    }
    const extra=d.uploads.length?`<section class="stack gb-uploads"><h3>补充参考</h3>${d.uploads.map((a,i)=>`<div class="line">${tile(a.image,'gb-small',a.name)}<span class="grow cut">${h(a.name)}</span>${tabs(['人物','设定'],a.category==='character'?0:1,k=>{d.uploads[i]={...a,category:k?'other':'character'};refresh()})}${ib('移除参考图','x',()=>{if(!w.extraReferences?.some(old=>old.id===a.id))URL.revokeObjectURL(a.image);d.uploads.splice(i,1);refresh()})}</div>`).join('')}</section>`:'';
    const plan=previewImpact(({c,dep})=>included(c)&&changed.some(a=>a.id===dep.illustrationId));
    const cards=illustrations.map((a,i)=>{
      const toggle=()=>{d.preview=i;d.choices.set(a.id,!chosen[i]);delete d.choice;refresh()};
      return `<section class="gb-plate"><div class="gb-frame"><button class="gb-thumb ${i===preview?'gb-current':''}" aria-label="保留${h(a.title)}" aria-pressed="${chosen[i]}" title="${chosen[i]?'排除':'保留'}这张图" ${on(toggle)}><img alt="${h(a.title)}" src="${h(art(a.art))}">${chosen[i]?'':`<span class="gb-dropped">${icon('x',14)}</span>`}</button><span class="tile-actions">${ib('查看'+a.title,'expand',()=>{d.preview=i;d.inspecting=true;refresh()})}</span></div><b>${h(a.title)}</b>${status(`第 ${a.volume+1} 卷 · 第 ${a.chapter+1} 章`)}</section>`;
    }).join('');
    function save(){
      w.illustrations.forEach(a=>{a.suggested??=a.keep;a.keep=d.choices.get(a.illustrationId)??a.keep});
      for(const old of w.extraReferences||[])if(!d.uploads.some(a=>a.id===old.id))URL.revokeObjectURL(old.image);
      w.extraReferences=d.uploads;settle(d,plan);picksByRoute.delete(key);notes.delete(key);
      if(revisit){back('studio');toast('已更新插图取舍')}else if(w.importReport)advanceCreation(w,'illustrations');else{navigate('review-visual');toast(`已保留 ${count} 张插图`)}
    }
    const a=illustrations[preview];
    const details=a?pane(`<div class="stack"><div class="spread"><h3>${h(a.title)}</h3><span class="gb-close">${ib('收起详情','x',()=>{d.inspecting=false;refresh()})}</span></div><img alt="${h(a.title)}" src="${h(art(a.art))}"><div>${kv('原书出处',`第 ${a.volume+1} 卷 · 第 ${a.chapter+1} 章 · 第 ${a.paragraph} 段`)}${kv('用途',a.category)}${kv('资料员建议',(a.suggested??a.keep)?'保留':'排除')}${a.note?kv('说明',h(a.note)):''}${kv('当前选择',chosen[preview]?'保留':'排除')}${a.uses.length?kv('使用场次',h(a.uses.join('、'))):''}</div></div>`,320,'gb-art-detail'+(inspecting?' gb-expanded':'')):'';
    const pickAll=()=>{illustrations.forEach(a=>d.choices.set(a.id,count!==chosen.length));delete d.choice;refresh()};
    const summary=`<div class="line">${av(1,32)}<div class="grow"><b>资料员建议</b><p class="muted">建议保留 ${illustrations.filter(a=>a.suggested??a.keep).length} 张原图，作为制作参考。</p></div><b>保留 ${count} 张</b>${status(`排除 ${chosen.length-count} 张`)}${btn(count===chosen.length?'取消全选':'全选','check-check',pickAll,'ghost sm')}${btn('上传参考图','image-plus',upload,'sm')}</div>`;
    const previewImpactView=revisit&&dirty?impact([['参考变化',changed.length?changed.map(a=>a.title).join('、'):'补充参考图调整'],['已有成果',plan.targets.length?'核对已使用这些原图的成果，不改动无关画面。':'没有成果使用过这些参考图。']],plan,d):'';
    return t2({title:revisit?'回看插图':'筛选插图',context:`${work} · 原书插图 ${chosen.length} 张`,back:'studio',actions:(revisit?'':returnButton())+btn(revisit?'应用修改':'确认取舍','check',revisit&&(!dirty||choiceRequired(plan,d))?null:save,'primary'),body:pane(`<div class="gb-illustrations stack">${summary}${notes.has(key)?returnNote():''}${previewImpactView}<div class="tile-grid">${cards}</div>${extra}</div>`,null,'gb-gallery')+details});
  }
  register('review-illustrations','筛选插图',gallery,{nav:'studio'});
  register('revisit-illustrations','回看插图',gallery,{nav:'studio'});

  document.head.insertAdjacentHTML('beforeend',`<style>
    .gb-tools,.gb-menu{position:fixed;z-index:16;background:var(--surface-overlay);box-shadow:var(--shadow-overlay);padding:var(--space-1);border-radius:var(--radius-inset);gap:0}
    .gb-menu{min-width:148px}.gb-tools .btn+.btn{border-left:1px solid var(--hairline)}
    .gb-tree,.gb-nav,.gb-outline{padding:var(--space-3)}.gb-tree summary{font-size:var(--text-13);margin-block:var(--space-1)}.gb-tree details[open] summary svg{transform:rotate(90deg)}
    .gb-tree .chapter-row{min-height:44px;padding-left:var(--space-6)}
    .gb-prose{max-width:720px;margin:auto;padding-block:var(--space-5);user-select:text}
    .gb-reader{padding-inline:64px}.gb-prose h2{font-size:var(--text-24);margin:var(--space-2) 0 var(--space-6)}
    .gb-prose p{position:relative;line-height:2;font-size:var(--text-16);margin-block:var(--space-4);overflow-wrap:anywhere}
    .gb-prose p:before{content:attr(data-para);position:absolute;right:calc(100% + 24px);color:var(--color-outline);font-size:var(--text-13);line-height:32px}
    .gb-prose figure{display:grid;gap:var(--space-2);justify-items:center;margin-block:var(--space-6)}
    .gb-highlight,.gb-picked{background:var(--accent-wash);border-radius:var(--radius-tag);box-shadow:0 0 0 6px var(--accent-wash)}
    :is(.gb-nav,.gb-outline) .chapter-row{min-width:0}.gb-nav .chapter-scenes .nav{height:auto;min-height:40px}
    .gb-grip{cursor:grab}.gb-target{box-shadow:inset 0 -2px var(--color-primary)}
    .gb-doc{padding:var(--space-6) var(--space-7)}.gb-scene{padding-bottom:var(--space-6);scroll-margin-top:var(--space-5)}
    .gb-scene+.gb-scene{border-top:1px solid var(--hairline);padding-top:var(--space-6)}.gb-scene>.spread{margin-bottom:var(--space-4)}
    .gb-side{padding:var(--space-6) 29px}.gb-info{gap:var(--space-4)}.gb-info .gb-cast,.gb-source{border-top:1px solid var(--hairline);padding-top:var(--space-5);margin-top:var(--space-2)}
    .gb-cast .line{margin-block:var(--space-4)}.gb-guest{width:32px;height:32px;background:var(--color-surface-container);display:grid;place-items:center;border-radius:var(--radius-control)}
    .gb-source p{margin-top:var(--space-3)}.gb-brief{display:none}
    .gb-line{display:grid;grid-template-columns:52px 72px minmax(0,1fr);align-items:start;padding-block:var(--space-3);border-radius:var(--radius-control);line-height:28px}
    .gb-line:hover,.gb-line:focus-within{background:var(--accent-wash)}.gb-handles{opacity:0;gap:0}.gb-handles .ib{width:24px;height:28px}
    .gb-line:hover .gb-handles,.gb-line:focus-within .gb-handles{opacity:1}.gb-speaker{font-weight:700;height:28px}.gb-speaker:hover{color:var(--color-primary)}
    .gb-text{min-height:28px;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;font-size:var(--text-16);outline:0}.gb-text:empty:before{content:'输入内容';color:var(--color-outline)}
    .gb-narration{color:var(--color-on-surface-variant)}.gb-scene>.btn{margin:var(--space-2) 0 0 112px}
    .gb-diff{gap:var(--space-6);padding:var(--space-3)}.gb-diff section>.spread{margin-bottom:var(--space-3)}
    .gb-pair{padding-block:var(--space-4);border-top:1px solid var(--hairline);display:grid;gap:var(--space-2);overflow-wrap:anywhere}
    .gb-pair p{display:grid;grid-template-columns:56px minmax(0,1fr);line-height:1.9;font-size:var(--text-16)}.gb-pair p:first-child:not(:only-child),.gb-pair p span{color:var(--color-on-surface-variant)}.gb-pair p span{font-size:var(--text-13)}
    .gb-impact{gap:var(--space-3)}.gb-impact p{line-height:1.8;margin-top:var(--space-1)}.gb-impact h3:not(:first-child){margin-top:var(--space-3)}
    .gb-detail{padding:var(--space-6) var(--space-7)}.gb-outline-body{gap:var(--space-4)}.gb-outline-body h2{overflow-wrap:anywhere}.gb-actions{padding-bottom:var(--space-5);border-bottom:1px solid var(--hairline)}
    .gb-extract p{display:grid;grid-template-columns:32px minmax(0,1fr);font-size:var(--text-16);line-height:1.9;margin-block:var(--space-4);user-select:text}.gb-extract .muted{line-height:30px}
    .gb-note textarea{background:var(--surface-sunken);border:1px solid var(--hairline);border-radius:var(--radius-control);color:inherit;padding:var(--space-3);resize:vertical}
    .gb-gallery{padding:var(--space-6)}.gb-illustrations{max-width:1360px;margin:auto;gap:var(--space-6)}.gb-illustrations>.line{padding-bottom:var(--space-5);border-bottom:1px solid var(--hairline)}
    .gb-illustrations .tile-grid{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:var(--space-6) var(--space-4)}
    .gb-plate{display:flex;flex-direction:column;align-items:flex-start;gap:var(--space-1)}.gb-figure img{object-position:50% 2%}
    .gb-frame{position:relative;margin-bottom:var(--space-2)}.gb-thumb{position:relative;display:block;border-radius:var(--radius-inset)}
    .gb-thumb img{display:block;height:135px;max-height:135px;width:auto;max-width:none;border-radius:inherit}.gb-thumb[aria-pressed=false] img{opacity:.45}
    .gb-dropped{position:absolute;right:var(--space-2);top:var(--space-2);width:20px;height:20px;display:grid;place-items:center;border-radius:var(--radius-tag);background:var(--color-primary);color:var(--color-on-primary)}
    .gb-frame:is(:hover,:focus-within) .tile-actions{opacity:1;pointer-events:auto}.gb-thumb:hover,.gb-current{outline:2px solid var(--accent-border-30);outline-offset:2px}
    .gb-art-detail img{display:block;max-width:100%;max-height:min(420px,45vh);border-radius:var(--radius-inset);margin:auto}.gb-close{display:none}
    @media(max-width:1749px){.gb-art-detail:not(.gb-expanded){display:none}.gb-close{display:block}.gb-gallery:not(:has(+.gb-expanded)) .gb-current:not(:hover){outline:none}}
    @media(min-height:960px){.gb-diff{gap:var(--space-7)}.gb-pair{padding-block:var(--space-6);gap:var(--space-4)}.gb-impact,.gb-impact .card{gap:var(--space-5)}}
    @media(max-width:1599px){.gb-side{display:none}.gb-brief{display:flex;padding-bottom:var(--space-4);margin-bottom:var(--space-2);border-bottom:1px solid var(--hairline)}.gb-small{--tw:112px;--th:63px}
      .gb-brief .gb-cast{display:flex;align-items:center;flex-wrap:wrap;gap:var(--space-2);padding:0;margin:0;border:0}.gb-brief .line{margin:0;gap:var(--space-2)}.gb-brief h3{display:none}
      .gb-brief .gb-source{padding:0;margin:0;border:0;text-align:right}.gb-brief .gb-source p{margin:0}.gb-brief .gb-source .btn{padding:0}.gb-line{padding-block:var(--space-2)}
    }
    @media(max-width:1399px){.gb-doc,.gb-detail{padding:var(--space-5)}.gb-line{grid-template-columns:52px 62px minmax(0,1fr)}
      .compact-head:has(+.panel .gb-tree) .tabs button{padding-inline:var(--space-px-6)}.compact-head:has(+.panel .gb-tree){gap:var(--space-2)}}
    .gb-original{display:block;height:auto;width:auto;max-width:240px;max-height:180px;border-radius:var(--radius-inset)}
    .gb-editor-tools{gap:var(--space-1)}.gb-editor-tools .btn{padding-inline:var(--space-2)}
    .gb-doc .gb-line{grid-template-columns:52px 62px minmax(0,1fr) 32px}.gb-line>.gb-handles:last-child{height:28px}
    .gb-inner{font-style:italic}.gb-directive{color:var(--color-on-surface-variant);font-size:var(--text-13)}
    .gb-inspector,.gb-command,.gb-preview{padding:var(--space-4);margin-block:var(--space-3)}.gb-choices{display:flex;gap:var(--space-2);align-items:center;flex-wrap:wrap}.gb-choices button:not(.btn){padding:var(--space-2);border-radius:var(--radius-control)}
    .gb-small{--tw:112px;--th:63px}.gb-ruby{width:110px}.gb-facing p,.gb-review-pair{line-height:1.85}.gb-review-pair{padding:var(--space-3);border-radius:var(--radius-inset);background:var(--surface-raised);overflow-wrap:anywhere;width:100%}
    .gb-preview{position:sticky;top:0;z-index:3;background:var(--surface-overlay);box-shadow:var(--shadow-overlay);border-radius:var(--radius-card)}
    .gb-stage{isolation:isolate;position:relative;overflow:hidden;background-size:cover;background-position:center;border-radius:var(--radius-inset);height:min(40vh,360px);display:flex;align-items:end}
    .gb-actor{position:absolute;top:var(--space-4);display:flex;align-items:center;gap:var(--space-2);transform:translateX(-50%);padding:var(--space-1) var(--space-3) var(--space-1) var(--space-1);border-radius:var(--radius-control);background:color-mix(in srgb,var(--stage-frame) 70%,transparent);color:var(--stage-text);font-size:var(--text-13)}.gb-actor .face{border-radius:50%}.gb-speaking{box-shadow:0 0 0 1px var(--stage-text)}.gb-center{left:50%}.gb-left{left:15%}.gb-right{left:85%}
    .gb-dialog{width:100%;padding:var(--space-6);background:linear-gradient(transparent,var(--stage-frame));color:var(--stage-text);font-size:var(--text-16);line-height:1.9}.gb-dialog b{border-bottom:1px solid}.gb-speech .gb-b,.gb-shout{font-weight:700}.gb-hl{background:var(--accent-border-30)}.gb-em{font-style:italic}.gb-dim{opacity:.65}.gb-whisper{font-size:var(--text-13)}.gb-glitch{text-shadow:2px 1px var(--color-error)}
    .gb-impact .card{overflow-wrap:anywhere}.gb-detail .gb-actions{flex-wrap:wrap}.gb-pending .row{height:auto;line-height:1.6}.gb-facing,.gb-pending{font-size:var(--text-14)}
    @media(max-width:1599px){.gb-fold{display:none}.gb-doc .gb-info{flex-wrap:wrap}}
    @media(max-width:1399px){.gb-doc .gb-line{grid-template-columns:52px 58px minmax(0,1fr) 32px}.gb-doc .gb-info .gb-source{min-width:100px}.gb-brief .gb-cast .line{gap:var(--space-1)}}
  </style>`);
})();