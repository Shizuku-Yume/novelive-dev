(()=>{
  let section=0,leftTab=0,rangeVol=-1;
  const fallbackArt={'awu:standing':'awu-standing','awu:face':'face-awu','awu:rain':'awu-candidate-2','awu:casual':'awu-candidate-3','awu:alert':'face-awu-2','awu:surprise':'face-awu-3'};
  // Bind authored fixture positions once. Display order may change after outline review.
  const sourceChapterIds=currentWork().chapters.map(c=>c.chapterId);
  const profiles={
    awu:{original:'Mist',status:'已确认',tags:['女','成年'],aliases:['小雾','摆渡人'],
      anchors:['袖口洗不掉的淡蓝色潮痕','领口别着的旧船哨','总是半干的深色短发'],
      colors:[['发色','深棕近黑'],['瞳色','雾灰'],['服装','浅灰 × 潮蓝']],
      knows:[{c:0,fact:'从小在雾港长大，熟悉每一条夜航的水道。'},{c:2,fact:'知道旧灯塔有一扇通向海面的暗门。'},{c:5,fact:'认出沈默带回的，是三年前没有寄出的信。'}],
      changes:[{c:3,field:'身份',value:'答应灯婆，在守灯人缺席时替她值夜。'},{c:6,field:'造型',value:'改披灯婆留下的深蓝披肩。'}],
      voice:{note:'语速缓慢，常用短句。说起潮汐时格外笃定。',samples:[{c:0,p:2,quote:'「潮水不等人，要走就现在。」'},{c:2,p:7,quote:'「灯还亮着，港就还在。」'},{c:5,p:4,quote:'「信我收到过。只是那时候，不能拆。」'}]},
      evidence:[{c:0,p:1},{c:0,p:8},{c:2,p:4},{c:3,p:9}],
      conflicts:[{field:'外貌',current:'浅灰防水外套，袖口留着淡蓝色潮痕。',incoming:'深灰斗篷，兜帽压得很低。',c:3,p:6}],
      costumes:[{id:'awu:standing',label:'渡船雨衣',c:0},{id:'awu:casual',label:'岸上便装',c:3}],
      faces:[{id:'awu:face',label:'平静'},{id:'awu:alert',label:'警觉'},{id:'awu:surprise',label:'惊讶'}]},
    shenmo:{original:'Silent',status:'已确认',tags:['男','成年'],aliases:['沈先生','店主'],
      anchors:['指间常夹着的旧书','磨白的深灰长外套','左手无名指上的旧银戒'],
      colors:[['发色','黑'],['瞳色','深褐'],['服装','深灰']],
      knows:[{c:1,fact:'三年前离开雾港，直到今年初冬才回来。'},{c:4,fact:'保存着一封从未寄出的信。'}],
      changes:[{c:4,field:'住处',value:'从码头仓库搬回潮声书店的阁楼。'}],
      voice:{note:'斟酌后才开口，偶尔引用书里的句子。',samples:[{c:1,p:5,quote:'「书不在了，记得的人就少了。」'},{c:4,p:2,quote:'「有些信寄不出去，才算写完了。」'}]},
      evidence:[{c:1,p:3},{c:4,p:5}],
      conflicts:[{field:'身份',current:'潮声书店的店主',incoming:'灯塔的档案看管人',c:4,p:3}],
      costumes:[{id:'shenmo:standing',label:'书店长衣',c:1}],
      faces:[{id:'shenmo:face',label:'平静'}]},
    dengpo:{status:'已确认',tags:['女','老年'],aliases:['灯婆婆'],
      anchors:['从不离手的黄铜灯','洗得发白的深蓝披肩'],
      colors:[['发色','花白'],['瞳色','浅褐'],['服装','深蓝']],
      knows:[{c:2,fact:'独自守着港口最后一座煤油灯塔。'},{c:2,fact:'每晚涨潮前都会给渡船点一盏灯。'}],
      changes:[{c:5,field:'守灯',value:'第一次把第一班灯交给阿雾。'}],
      voice:{note:'略带海边口音，句尾常常压低。',samples:[{c:2,p:6,quote:'「灯不能熄。熄了，船就找不到家了。」'}]},
      evidence:[{c:2,p:2}],conflicts:[],
      costumes:[{id:'dengpo:standing',label:'守灯服',c:2}],
      faces:[{id:'dengpo:face',label:'严厉'}]},
    guchao:{status:'候选',tags:['男','成年'],aliases:['阿潮'],
      anchors:['磨出毛边的旧围巾','褪色的蓝夹克'],
      colors:[['发色','黑'],['瞳色','深棕'],['服装','旧蓝']],
      knows:[{c:0,fact:'和阿雾一起长大，熟悉每班潮汐。'},{c:3,fact:'曾在风暴中独自把渡船带回码头。'}],
      changes:[],
      voice:{note:'语速快，爱用船上的行话。',samples:[{c:0,p:6,quote:'「风向变了，先收缆。」'}]},
      evidence:[{c:0,p:5}],conflicts:[],
      costumes:[{id:'guchao:standing',label:'码头工装',c:0}],
      faces:[{id:'guchao:face',label:'随和'}]}
  };
  const relations=[
    {from:'awu',to:'guchao',description:'一起长大的伙伴，顾潮记得阿雾的每一条夜航路线。'},
    {from:'awu',to:'dengpo',description:'灯婆看着阿雾长大，涨潮前总为她的渡船留一盏灯。'},
    {from:'awu',to:'shenmo',description:'沈默离开雾港前，常坐阿雾的末班渡船。'},
    {from:'shenmo',to:'dengpo',description:'外出的三年里，灯婆替他收着没有署名的信。'},
    {from:'dengpo',to:'awu',description:'她把阿雾当半个女儿，夜里总会多留一盏灯。'},
    {from:'guchao',to:'dengpo',description:'每月替灯婆把煤油和信捎上北岬。'}
  ];
  const work=currentWork;
  const castIds=new Set(characters.map(c=>c[1]));
  function hasCast(){
    const w=work();
    return w.chapters.some(c=>c.sceneData?.some(s=>s.actors?.some(a=>castIds.has(a.characterId))))
      ||[...w.assets.keys()].some(k=>castIds.has(k.split(':')[0]))
      ||Object.keys(w.characterReferences??{}).some(k=>castIds.has(k));
  }
  const workChapters=()=>work().chapters;
  const chId=i=>sourceChapterIds[i];
  const firstSeen=id=>workChapters().findIndex(c=>c.sceneData.some(s=>s.actors.some(a=>a.characterId===id)));
  function candidateFor(id){
    const assetId=`${id}:standing`;
    return pending().find(item=>item.groupId&&item.parts.some(p=>p.assetId===assetId&&!p.result&&p.candidates.length));
  }
  // Global reading order across the active series' volumes.
  const orderMap=()=>{const m=new Map();volumes.forEach((v,vi)=>(v.chapters??[]).forEach((c,ci)=>{if(c.chapterId!=null&&!m.has(c.chapterId))m.set(c.chapterId,{v:vi,i:ci,pos:m.size,c})}));return m};
  function cutoff(){
    const saved=state.bibleCutoff;
    if(saved?.chapterId){
      const hit=orderMap().get(saved.chapterId);
      if(hit){
        if(volumes[hit.v]?.volumeId!==saved.volumeId)saved.volumeId=volumes[hit.v]?.volumeId;
        return {chapterId:saved.chapterId,pos:hit.pos,manual:true};
      }
      saved.chapterId=null;
    }
    const w=work(),last=w?.chapters?.at(-1);
    const pos=last?orderMap().get(last.chapterId)?.pos:undefined;
    return {chapterId:last?.chapterId,pos:pos??Infinity,manual:false};
  }
  function visible(chapterId){const pos=orderMap().get(chapterId)?.pos;return pos!==undefined&&pos<=cutoff().pos}
  const within=i=>visible(chId(i));
  const speaker=id=>characters.findIndex(c=>c[1]===id);
  function choose(i){state.character=i;render()}
  function assetImage(assetId,def){
    return work().assets.get(assetId)?.image||def;
  }
  function picture(assetId,img,type,label){
    function replace(){
      const owner=work(),asset=owner.assets.get(assetId),revision=asset?.revision??0,kind=type==='expression'?'表情':'立绘';
      const input=document.createElement('input');input.type='file';input.accept='image/*';
      input.onchange=()=>{
        const file=input.files[0];
        if(!file)return;
        const url=URL.createObjectURL(file);
        if(!assetFlow.replace(owner,{assetId,revision,kind},url,file)){URL.revokeObjectURL(url);toast('图片已更新，请重新选择');return}
        if(asset?.image.startsWith('blob:'))URL.revokeObjectURL(asset.image);
        if(work()===owner){render();toast('已换图')}
      };input.click();
    }
    return tile(assetImage(assetId,img),type,label,ib('换成我的图','image-up',replace)+ib('重画这张','brush',()=>{delete state.redrawChapter;state.redraw=assetId;go('redraw')}));
  }
  function chapterLabel(i){return `第 ${i+1} 章`}
  const evidenceLabel=i=>chapterLabel(orderMap().get(chId(i)).i);
  function cite(i,p){return `<button class="bclink" ${on(()=>window.citeSource(chId(i),p))}>${evidenceLabel(i)} · 第 ${p} 段${icon('arrow-up-right',12)}</button>`}
  const statusChip=p=>status(p.status||'已确认',p.status==='候选'?'':'done');
  function list(){
    const cut=cutoff();
    const head=leftTab?`<button class="back" ${on(()=>{leftTab=0;rangeVol=-1;render()})}>${icon('chevron-left',14)}角色列表</button>`:`<div class="line"><span class="grow" style="display:grid;gap:0"><b class="cut">截至 · ${cutChapter(cut)}</b><span class="muted cut">${cutVolume(cut)}</span></span>${ib('调整浏览范围','sliders-horizontal',()=>{leftTab=1;rangeVol=-1;render()})}</div>`;
    if(leftTab)return `<div class="people">${head}${rangePane()}</div>`;
    return `<div class="people">${head}${characters.map(([name,id],i)=>{
      const first=firstSeen(id),out=first<0||!visible(workChapters()[first].chapterId);
      return `${i===0||i===2?`<h3>${i?'其他角色':'主要角色'}</h3>`:''}<button class="row ${i===current()?'selected':''}" data-name="${name}" ${on(()=>choose(i))}>${tile(assetImage(`${id}:face`,'face-'+id),'face')}<span class="grow"><b>${name}</b><div class="muted cut">${out?'尚未出场':`第 ${first+1} 章出场`}</div></span>${i===current()?icon('check',14):''}</button>`;
    }).join('')}</div>`;
  }
  function current(){return Math.min(Math.max(state.character??0,0),characters.length-1)}
  function cutChapter(cut){
    if(cut.pos===Infinity)return '最新';
    const hit=[...orderMap()].find(([,v])=>v.pos===cut.pos);
    return hit?chapterLabel(hit[1].i):'最新';
  }
  function cutVolume(cut){
    if(cut.pos===Infinity)return volumes[state.volume]?.name||'';
    const hit=[...orderMap()].find(([,v])=>v.pos===cut.pos);
    return hit?(volumes[hit[1].v]?.name||''):'';
  }
  function rangePane(){
    const cut=cutoff(),map=orderMap();
    const reset=cut.manual?btn('跟随最新章节','rotate-ccw',()=>{Object.assign(state.bibleCutoff,{volumeId:work().volumeId,chapterId:null});render()},'ghost sm'):'';
    if(rangeVol<0||rangeVol>=volumes.length){
      const vols=volumes.map((v,vi)=>`<button class="row" ${on(()=>{rangeVol=vi;render()})}><span class="grow"><b>${h(v.name)}</b><div class="muted">${(v.chapters??[]).length} 章</div></span>${icon('chevron-right',14)}</button>`).join('');
      return `<div class="range-head"><h3>浏览范围</h3><p class="muted">选择一卷，再选截至章节。只显示截至所选章节的设定，避免提前揭示。</p>${reset}</div>${vols}`;
    }
    const v=volumes[rangeVol],chapters=v.chapters??[];
    const rows=chapters.map((c,ci)=>{
      const sel=map.get(c.chapterId)?.pos===cut.pos;
      return `<button class="nav ${sel?'selected':''}" ${on(()=>{const owner=findWork(c.workId);activateWork(owner,c.chapterId);Object.assign(state.bibleCutoff,{volumeId:v.volumeId,chapterId:c.chapterId});leftTab=0;rangeVol=-1;render()})}><span class="muted">第 ${ci+1} 章</span><span class="grow cut">${h(c.name)}</span>${sel?icon('check',14):''}</button>`;
    }).join('');
    return `<div class="range-head"><button class="back" ${on(()=>{rangeVol=-1;render()})}>${icon('chevron-left',14)}全部卷</button><h3>${h(v.name)}</h3><p class="muted">只显示截至所选章节的设定。</p>${reset}</div>${rows||'<p class="muted">此卷没有章节</p>'}`;
  }
  function details(){
    const i=current(),[name,id,job,traits,voice,appearance,nick,friend]=characters[i];
    const p=profiles[id]||{};
    const wide=innerWidth>=1600;
    const tabsList=['造型与表情','档案','出场','关系','资料'];
    if(state.bibleTab!=null){const wanted=tabsList.indexOf(state.bibleTab);section=wanted<0?0:wanted;delete state.bibleTab}
    if(section>=tabsList.length)section=0;
    const first=firstSeen(id)+1,beforeFirst=!first||!visible(workChapters()[first-1].chapterId),candidate=candidateFor(id);
    if(beforeFirst&&section!==4)return `<div class="reading profile"><h2>${h(name)}</h2><p class="muted">截至所选章节尚未出场</p>${btn('上传参考资料','image-up',()=>{section=4;render()},'ghost')}</div>`;
    const conflicts=(p.conflicts||[]).filter(f=>within(f.c));
    const showConflicts=()=>{section=tabsList.indexOf('档案');render();const cards=document.querySelectorAll('.detail-body .conflict');cards[0]?.scrollIntoView({block:'center'});cards.forEach(c=>c.classList.add('flash'))};
    const meta=[statusChip(p),`<span class="chip">${chapterLabel(first-1)}首次出场</span>`,...(p.tags||[]).map(t=>`<span class="chip">${t}</span>`),beforeFirst?`<span class="chip warn">截至范围内尚未出场</span>`:'',conflicts.length?`<button class="chip warn" ${on(showConflicts)}>${icon('circle-alert',12)}${conflicts.length} 处冲突</button>`:''].join('');
    const speakerIdx=characters.findIndex(c=>c[0]===friend);
    const speakerChapter=workChapters()[firstSeen(characters[speakerIdx]?.[1])];
    const address=speakerChapter&&visible(speakerChapter.chapterId)?`<button class="bclink" ${on(()=>choose(speakerIdx))}>${h(friend)}</button><span class="muted">称其为「${h(nick)}」</span>`:'';
    const body=[()=>wardrobe(p),()=>archive(p,i,{original:p.original,address,nick,friend}),()=>appearances(id),()=>relatedList(id),()=>referencesTab(id)][section]();
    if(beforeFirst)return `<div class="reading profile"><h2>${h(name)}</h2>${body}</div>`;
    return `<div class="reading profile">
      <div class="line bio">${picture(`${id}:standing`,fallbackArt[`${id}:standing`]||`${id}-standing`,'portrait','立绘')}
        <div class="grow"><h2>${h(name)}</h2><div class="meta">${meta}</div>
        ${kv('身份',h(job))}${kv('性格',h(traits))}${kv('说话方式',h(voice))}${kv('外貌',h(appearance))}</div></div>
      <div class="detail-tabs">${tabs(tabsList,section,j=>{section=j;render()})}${!wide&&candidate&&section===0?`<button class="bclink" ${on(()=>openItem(candidate))}>新造型候选${icon('chevron-right',12)}</button>`:''}</div>
      <div class="detail-body">${body||''}</div></div>`;
  }
  function wardrobe(p){
    const shownCostumes=(p.costumes||[]).filter(o=>o.c==null||within(o.c));
    const shownFaces=p.faces||[];
    const tileBlock=(o,kind)=>`<div>${picture(o.id,fallbackArt[o.id]||o.id.replace(':','-'),kind,o.label)}<p class="muted">${h(o.label)}</p></div>`;
    return `<h3>造型</h3><div class="tile-grid">${shownCostumes.map(o=>tileBlock(o,'look')).join('')||'<p class="muted">截至范围内还没有造型记录</p>'}</div>
      <h3>表情</h3><div class="tile-grid">${shownFaces.map(o=>tileBlock(o,'expression')).join('')}</div>`;
  }
  function archive(p,i,extra){
    const id=characters[i][1];
    const rows=[];
    if(extra.original)rows.push(kv('原文名字',h(extra.original)));
    if(p.aliases?.length)rows.push(kv('别名',`<div class="chips">${p.aliases.map(a=>`<span class="chip">${h(a)}</span>`).join('')}</div>`));
    if(extra.address)rows.push(kv('称呼',extra.address));
    if(p.anchors?.length)rows.push(kv('锚点特征',`<div class="chips">${p.anchors.map(a=>`<span class="chip">${h(a)}</span>`).join('')}</div>`));
    if(p.colors?.length)rows.push(kv('关键颜色',`<div class="chips">${p.colors.map(([k,v])=>`<span class="chip"><i>${h(k)}</i>${h(v)}</span>`).join('')}</div>`));
    const conflicts=(p.conflicts||[]).filter(f=>within(f.c));
    if(conflicts.length)rows.push(`<h3>冲突</h3>${conflicts.map(f=>conflictCard(id,f)).join('')}`);
    const knows=(p.knows||[]).filter(k=>within(k.c));
    if(knows.length)rows.push(`<h3>已知事实</h3>${knows.map(k=>`<div class="fact"><span class="muted cut">${evidenceLabel(k.c)}</span><p>${h(k.fact)}</p></div>`).join('')}`);
    const changes=(p.changes||[]).filter(k=>within(k.c));
    if(changes.length)rows.push(`<h3>剧情变化</h3>${changes.map(k=>`<div class="fact"><span class="muted cut">${evidenceLabel(k.c)}</span><p><b>${h(k.field)}</b> · ${h(k.value)}</p></div>`).join('')}`);
    if(p.voice){
      const samples=p.voice.samples.filter(s=>within(s.c));
      if(p.voice.note||samples.length)rows.push(`<h3>声音</h3>${p.voice.note?`<p class="voice-note">${h(p.voice.note)}</p>`:''}${samples.map(s=>`<blockquote class="voice"><p>${h(s.quote)}</p>${cite(s.c,s.p)}</blockquote>`).join('')}`);
    }
    const ev=(p.evidence||[]).filter(e=>within(e.c));
    if(ev.length)rows.push(`<h3>出处</h3><div class="chips">${ev.map(e=>cite(e.c,e.p)).join('')}</div>`);
    return rows.join('')||'<p class="muted">截至所选章节，还没有更多档案。</p>';
  }
  function conflictCard(id,f){
    const ask=()=>openChat({role:1,context:`设定冲突 · ${characters[current()][0]} · ${f.field}`,focus:{kind:'character',id}});
    return `<div class="conflict card"><div class="spread"><b>${h(f.field)}</b>${status('冲突','alert')}</div>
      <div class="fact"><span class="muted">现有</span><p>${h(f.current)}</p></div>
      <div class="fact"><span class="muted">新提案</span><p>${h(f.incoming)}</p></div>
      <div class="spread">${cite(f.c,f.p)}${btn('交给资料员','message-circle',ask,'sm')}</div></div>`;
  }
  function occurrenceGroups(id){
    const groups=[];
    workChapters().forEach((ch,ci)=>{
      if(!visible(ch.chapterId))return;
      const rows=[];
      (ch.sceneData??[]).forEach((s,si)=>{
        const actors=(s.actors??[]).filter(a=>a.characterId===id);
        if(!actors.length)return;
        const jump=()=>{activateWork(work(),ch.chapterId);state.scene=si;go('script')};
        const looks=[...new Set(actors.map(a=>a.assetId).filter(Boolean))].map(a=>profiles[id]?.costumes?.find(o=>o.id===a)?.label).filter(Boolean);
        rows.push({scene:si,name:s.name,looks,jump});
      });
      if(rows.length)groups.push({ci,name:ch.name,rows});
    });
    return groups;
  }
  function appearances(id){
    const groups=occurrenceGroups(id);
    return groups.map(g=>`<h3>${chapterLabel(g.ci)} · ${h(g.name)}</h3>${g.rows.map(r=>`<button class="nav" ${on(r.jump)}><span class="muted cut">第 ${r.scene+1} 场</span><span class="grow cut">${h(r.name)}</span>${r.looks.length?`<span class="muted cut">${h(r.looks.join('、'))}</span>`:''}${icon('chevron-right',14)}</button>`).join('')}`).join('')||'<p class="muted">截至范围内没有出场记录</p>';
  }
  function occurrenceSummary(id,cap=5){
    const flat=occurrenceGroups(id).flatMap(g=>g.rows.map(r=>({...r,ci:g.ci,chapter:g.name})));
    const rows=flat.slice(0,cap).map(r=>`<button class="nav" ${on(r.jump)}><span class="muted cut">${r.ci+1}-${r.scene+1}</span><span class="grow cut">${h(r.chapter)} · ${h(r.name)}</span>${icon('chevron-right',14)}</button>`).join('');
    const more=flat.length>cap?`<button class="bclink" ${on(()=>{state.bibleTab='出场';render()})}>全部 ${flat.length} 处${icon('chevron-right',12)}</button>`:'';
    return rows+more||'<p class="muted">截至范围内没有出场记录</p>';
  }
  function relatedList(id){
    const rows=relations.filter(r=>r.from===id).map(r=>{
      const j=speaker(r.to);
      const chapter=workChapters()[firstSeen(r.to)];
      if(j<0||!chapter||!visible(chapter.chapterId))return '';
      return `<button class="row" ${on(()=>choose(j))}>${tile('face-'+characters[j][1],'face')}<span class="grow"><b>${characters[j][0]}</b><div class="muted">${h(r.description)}</div></span>${icon('chevron-right',14)}</button>`;
    }).join('');
    return `<h3>相关角色</h3>${rows||'<p class="muted">没有登记的关系</p>'}`;
  }
  function refs(id){
    const all=state.characterReferences??={};
    return all[id]??={body:'',face:'',notes:''};
  }
  function referencesTab(id){
    const r=refs(id);
    function pickRef(kind){
      const input=document.createElement('input');input.type='file';input.accept='image/*';
      input.onchange=()=>{if(!input.files[0])return;if(r[kind])URL.revokeObjectURL(r[kind]);r[kind]=URL.createObjectURL(input.files[0]);render()};input.click();
    }
    const refTile=(kind,label,type)=>`<div><button class="ref-tile" title="上传${label}" ${on(()=>pickRef(kind))}>${r[kind]?tile(r[kind],type,label):`<span class="tile ${type} ref-empty">${icon('image-up',20)}</span>`}</button><p class="muted">${label}${r[kind]?' · 已上传':''}</p></div>`;
    return `<p class="muted ref-hint">参考图只供本作制作使用，不作为正式立绘。</p>
      <div class="ref-grid">${refTile('body','全身参考','portrait')}${refTile('face','脸部参考','expression')}<div class="ref-note"><h3>补充说明</h3><textarea class="field ref-notes" placeholder="写给制作组看的补充说明，比如想要保留的气质、不能改的细节…" ${on(e=>{r.notes=e.target.value},'input')}>${h(r.notes)}</textarea></div></div>`;
  }
  function pool(){
    const all=state.characterReferences??={};
    return all._pool??={images:[],notes:''};
  }
  function pickPool(){
    const input=document.createElement('input');input.type='file';input.accept='image/*';input.multiple=true;
    input.onchange=()=>{if(!input.files.length)return;for(const f of input.files)pool().images.push(URL.createObjectURL(f));render()};input.click();
  }
  function emptyCast(){
    const p=pool();
    const items=p.images.map(img=>`<div>${tile(img,'look','角色参考资料')}</div>`).join('');
    return `<div class="reading profile empty-cast"><h2>还没有角色档案</h2>
      <p class="muted">本作还没有登记角色，角色会在目录与主要角色审阅确认后出现在这里。可以先上传参考资料，供制作组确定造型时对照。</p>
      <h3>参考资料</h3><div class="tile-grid ref-pool">${items}<div><button class="ref-tile" title="上传参考资料" ${on(pickPool)}><span class="tile look ref-empty">${icon('image-up',20)}</span></button><p class="muted">上传参考资料</p></div></div>
      <h3>补充说明</h3><textarea class="field ref-notes" placeholder="写给制作组看的补充说明，比如想要保留的气质、不能改的细节…" ${on(e=>{p.notes=e.target.value},'input')}>${h(p.notes)}</textarea></div>`;
  }

  function related(){
    const [,id]=characters[current()];
    const rel=relatedList(id).replace('<h3>相关角色</h3>','');
    const chapter=workChapters()[firstSeen(id)];
    if(!chapter||!visible(chapter.chapterId))return '';
    const group=candidateFor(id),part=group?.parts.find(p=>p.assetId===`${id}:standing`);
    const candidate=group?`<section><h3>新造型候选</h3><button class="stack" ${on(()=>openItem(group))}>${tile(part.candidates[0].image,'look')}<span class="muted">${part.candidates.length} 张候选 ${icon('chevron-right',14)}</span></button></section>`:'';
    return `${candidate}<section><h3>相关角色</h3>${rel}</section><section><h3>出现位置</h3>${occurrenceSummary(id)}</section>`;
  }
  register('bible','设定集 · 角色',()=>{
    if(state.character==null)state.character=0;
    return `<style>
    .character-list.pane{padding:0}.people{padding:var(--space-3)}.people h3{padding:var(--space-4) var(--space-3) var(--space-2);font-size:var(--text-13);color:var(--color-on-surface-variant)}.people .row{min-height:60px}
    .people>.line{padding:var(--space-2) var(--space-3)}.range-head{padding:var(--space-3)}.range-head p{line-height:1.7;margin-block:var(--space-2) var(--space-3)}
    .profile{--profile-gap:var(--space-6);--label-width:76px}.profile .bio{gap:var(--space-6);align-items:flex-start}.bio h2{font-size:var(--text-24);margin-bottom:var(--space-2)}
    .meta{display:flex;flex-wrap:wrap;gap:var(--space-2);align-items:center;margin-bottom:var(--space-3)}.meta .chip.warn:hover{background:color-mix(in srgb,var(--color-error) 18%,transparent)}
    .chip{display:inline-flex;align-items:center;gap:var(--space-1);padding:2px var(--space-3);border-radius:var(--radius-control);background:var(--color-surface-container);font-size:var(--text-12);color:var(--color-on-surface-variant);white-space:nowrap}
    .chip.warn{background:color-mix(in srgb,var(--color-error) 10%,transparent);color:var(--color-error)}
    .chip i{font-style:normal;color:var(--color-on-surface-variant);margin-right:var(--space-1)}
    .chips{display:flex;flex-wrap:wrap;gap:var(--space-2)}
    .detail-tabs{display:flex;align-items:center;gap:var(--space-3);margin-top:var(--profile-gap);padding-top:var(--space-3);border-top:1px solid var(--hairline)}
    .detail-body{padding-top:var(--space-4)}
    .profile .tile-grid{display:flex;flex-wrap:wrap;gap:var(--space-3)}.profile .tile-grid p{margin-top:var(--space-2);text-align:center}
    .profile .look img,.profile .portrait img{object-position:top}
    .detail-body h3{margin:var(--space-5) 0 var(--space-3)}.detail-body h3:first-child{margin-top:0}
    .fact{display:flex;gap:var(--space-3);align-items:baseline;padding-block:var(--space-1);line-height:1.7}.fact>.muted{width:64px;flex:none}.fact p{flex:1;min-width:0}
    .bclink{display:inline-flex;align-items:center;gap:var(--space-1);font-size:var(--text-13);color:var(--color-on-surface-variant);border-radius:var(--radius-tag);white-space:nowrap}
    .bclink:hover{color:var(--color-primary);background:var(--accent-wash)}
    .voice{margin:var(--space-2) 0;padding-left:var(--space-3);border-left:2px solid var(--hairline)}
    .voice p{line-height:1.75;margin-bottom:var(--space-1)}.voice-note{line-height:1.75;margin-bottom:var(--space-3)}
    .conflict{padding:var(--space-4);margin-top:var(--space-2)}
    .conflict .fact{padding-block:var(--space-2)}.conflict .spread:last-child{margin-top:var(--space-2);align-items:center}
    .conflict.flash{outline:2px solid var(--color-error);outline-offset:2px;animation:conflict-flash .9s ease-out}
    @keyframes conflict-flash{0%{background:color-mix(in srgb,var(--color-error) 16%,transparent)}100%{background:transparent}}
    .ref-grid{display:grid;grid-template-columns:180px 120px minmax(0,1fr);gap:var(--space-4);align-items:start}.ref-grid>div{text-align:center}
    .ref-grid>.ref-note{grid-column:3;align-self:stretch;display:flex;flex-direction:column;gap:var(--space-3);text-align:left}
    .ref-note h3{margin:0}.ref-note .ref-notes{flex:1}
    .ref-tile{display:block}.ref-empty{display:grid;place-items:center;color:var(--color-on-surface-variant);border:1px dashed var(--hairline)}
    .ref-hint{margin-bottom:var(--space-3)}.ref-notes{width:100%;min-height:96px;resize:vertical;padding:var(--space-3);line-height:1.7}
    .empty-cast h2{font-size:var(--text-24);margin-bottom:var(--space-2)}.empty-cast h3{margin:var(--space-5) 0 var(--space-3)}.empty-cast .ref-pool{margin-bottom:var(--space-5)}
    .related section+section{padding-top:var(--space-5);margin-top:var(--space-5);border-top:1px solid var(--hairline)}
    .related .row,.related .nav{padding-inline:var(--space-1)}.related .row{min-height:52px}.related .bclink{margin-top:var(--space-2)}
    .detail-body .nav,.related .nav{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:var(--space-2);height:auto;min-height:44px;align-items:center}
    .profile-pane{padding:var(--space-6)}.people .back{margin:var(--space-2) var(--space-3)}
    @media(max-width:1599px){
      .profile-pane{padding:var(--space-4) var(--space-5)}.profile{--profile-gap:var(--space-4)}.related.pane{display:none}
    }
    @media(max-height:820px){.profile{--profile-gap:var(--space-3)}.profile-pane{padding-block:var(--space-2)}.profile .kv{min-height:34px;padding-block:var(--space-1)}.profile .tile-grid p{margin-top:0}.detail-body{padding-top:var(--space-2)}.detail-body h3{margin-block:var(--space-2)}.bio h2{margin-bottom:var(--space-1)}.meta{margin-bottom:var(--space-2)}}
  </style>`+t2({title:'设定集',tabs:bibleTabs(),actions:search(hasCast()?characters.length:0,q=>document.querySelectorAll('.people .row').forEach(row=>row.hidden=!row.dataset.name.includes(q)))+btn('让制作组改','message-circle',()=>openChat(hasCast()?{role:1,context:'角色 · '+characters[current()][0],focus:{kind:'character',id:characters[current()][1]}}:{role:1,context:'角色',focus:{kind:'bible',id:work().workId}}),'primary'),body:hasCast()?pane(list(),240,'character-list')+pane(details(),null,'profile-pane')+pane(related(),300,'related'):pane(emptyCast(),null,'profile-pane')});
  });
})();
