(()=>{
  const pier='cover-pier-seven',stars='cover-paper-stars',snow='cover-camellia';
  const covers=[pier,stars,snow,'old-lighthouse','tide-bookshop','key-art','harbor-pier'];
  const total=(rows,get)=>rows.reduce((sum,row)=>sum+get(row),0);
  const id=()=>crypto.randomUUID();
  const works=s=>s.volumes.flatMap(v=>v.works);
  const hasPublication=c=>included(c)&&c.publication?.playable===true;
  const published=p=>chapterProgress(p).published;
  const chapterTotal=p=>chapterProgress(p).total;
  const seriesFor=p=>librarySeries.find(s=>s.seriesId===p.seriesId);
  const volumeFor=p=>seriesFor(p)?.volumes.find(v=>v.volumeId===p.volumeId);
  const allBooks=()=>[...librarySeries.flatMap(works),...installedWorks];
  const initial=librarySeries[0],home=works(initial)[0];
  let series=initial,recentStart=0;
  const ago=days=>Date.now()-days*86400000;
  const activityTime=s=>Math.max(...works(s).map(p=>p.lastActivityAt||0));
  function activityLabel(s){const ts=activityTime(s);return ts?`最近活动 ${new Date(ts).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'})}`:''}
  const samples=['天刚亮','那封信','河岸','迟来的约定','向晚','归途'];
  function exampleWork(seriesId,volumeId,name,image,playable,fields={}){
    const chapters=samples.map((title,i)=>({name:title,status:playable.includes(i)?'已发布':'等待',playable:playable.includes(i),scenes:[title],art:'harbor-pier'}));
    return makeWork({workId:id(),seriesId,volumeId,name,image,chapters,eligible:false,...fields});
  }
  const shelfRows=['星河手记|纸星夜航|天文台的夏夜','雪国旧事|山茶落雪|冬日旅人','海上列车|夜行票|无人的站台','西山来客|山中来信|霜降','潮汐之间|远渡|月有回声','白夜邮局|遗失的邮票|北城旧址','云中城|云梯|风向标','玻璃海|静水|日光尽头','群岛春信|南岛|迟来的春天','灯火长街|一盏灯|暗巷','九月回声|开学日|操场的风','纸上人间|初见|合卷','旅人的歌|北风|无名的歌','晚风拾遗|黄昏|雨中花','秋山辞|枫落时|孤雁','海鸟与鲸|失落的海湾|向南飞','北方有信|初冬|雪夜来信','车站日记|检票口|最后一班车','小镇时光|早市|归人'];
  const more=shelfRows.map((row,i)=>{
    const [name,...titles]=row.split('|'),seriesId=id(),volumeId=id();
    const parts=titles.map((title,j)=>exampleWork(seriesId,volumeId,title,covers[(i+1+j*2)%covers.length],i<2?[0,2]:[0,1,2,3,4,5],{lastActivityAt:ago(i+1+j)}));
    return {seriesId,name,volumes:[makeVolume({volumeId,name:'初遇卷',works:parts})]};
  });
  librarySeries.push(...more);
  const [paper,summer]=works(more[0]),[camellia,winter]=works(more[1]);
  paper.eligible=true;paper.workflow.preparation={title:'准备目录',role:1,action:'整理原文',status:'queued'};
  summer.workflow.preparation={title:'检查模型',role:0,action:'缺少可用的绘图模型',status:'interrupted',route:'settings-models'};
  summer.eligible=false;summer.issue='绘图模型不可用';
  camellia.manualStop=true;camellia.resumeRefs=[{chapterId:camellia.chapters[4].chapterId,stepId:'writer',taskId:id(),executionId:id(),reason:'已停止',lastResult:'分场已完成',resumeRef:id()}];
  winter.manualStop=true;winter.workflow.preparation={title:'准备插图',role:1,action:'筛选原书插图',status:'interrupted'};
  productionQueue.push(paper,summer,camellia,winter);
  const lost=works(more[2])[0];lost.lost=true;
  home.lastActivityAt=ago(0);home.intro='一封没有寄件人的信，让摆渡人阿雾重新踏上了通往旧灯塔的路。';
  paper.intro='在没有星星的夜晚，她用一盏纸灯找回了旧日的航线。';
  const readPoint=chapter=>({chapterId:chapter.chapterId,sceneId:chapter.sceneData[0].sceneId,lineId:chapter.sceneData[0].lines.find(line=>!line.directive).lineId});
  paper.progress.mainline=readPoint(paper.chapters[2]);
  home.progress.mainline??=readPoint(home.chapters[1]);
  const originalReport={files:[{name:'雾港来信.epub',format:'EPUB',language:'简体中文',author:'林舟',chapterCount:home.chapters.length,illustrationCount:home.illustrations.length}],directory:'文稿 / 我的作品 / 雾港纪事'};
  for(const s of librarySeries)for(const p of works(s))p.projectRoot??=`文稿 / 我的作品 / ${s.name}`;
  function lastRead(p){return p.chapters.find(c=>hasPublication(c)&&c.chapterId===p.progress?.mainline?.chapterId)}
  const chapterName=(p,c)=>`第 ${p.chapters.filter(included).indexOf(c)+1} 章`;
  const resumeText=p=>{const c=p.chapters.find(c=>included(c)&&p.resumeRefs?.some(r=>r.chapterId===c.chapterId));return c?`停在${chapterName(p,c)} · ${c.name}`:'已停止'};
  const actualActivity=p=>p.workflow.activities.find(a=>a.status==='running'&&p.chapters.some(c=>included(c)&&c.chapterId===a.chapterId))||p.workflow.activities.find(a=>a.status==='running'&&!a.chapterId)||p.workflow.preparation;
  function taskText(p){
    const a=actualActivity(p),c=p.chapters.find(c=>c.chapterId===a?.chapterId);
    return a?`${c?chapterName(p,c)+' · ':''}${a===p.workflow.preparation?`${roles[a.role]} · ${a.title}`:a.action}`:'制作中';
  }
  const stamps=new Map(),removed=new Set();
  const historyKey=p=>p.installed?`${p.workId}:${p.version}`:p.workId;
  const recent=[home,paper,camellia,...works(initial).slice(1)];
  const chapterCount=s=>total(works(s),chapterTotal);
  const meter=(done,count)=>`<span class="a-meter"><i style="width:${count?100*done/count:0}%"></i></span>`;
  const progress=p=>{const {published,total}=chapterProgress(p);return meter(published,total)};
  const label=p=>!chapterTotal(p)||p.manualStop?'已停止':p===slotWork()?'制作中':p.issue||p.workflow.preparation?.status==='waiting_confirm'?'待确认':published(p)===chapterTotal(p)?'已完成':productionQueue.includes(p)?'排队中':'待确认';
  const badge=p=>p.installed?'':workStatus(label(p));
  const playableText=p=>`${published(p)} 章可游玩`;
  const parent=()=>state.empty?'library-empty':'library';
  const importParent=()=>trail.at(-1)?.id==='series'?{parent:'系列总览',back:'series'}:{parent:'书库',back:parent()};
  function openBook(p,target,chapter){
    if(multi&&route==='library')return toggleSelection(p);
    if(p.lost)return relocate(p);
    if(!target&&p.installed){if(!published(p))return expandBook(p);target='player'}
    if(target==='player'&&(!published(p)||chapter&&!hasPublication(chapter)))return;
    if(target==='settings-models'){activateWork(p);return openModelSetup(false)}
    if(!p.installed)series=seriesFor(p);
    const i=recent.indexOf(p);if(i>=0)recent.splice(i,1);recent.unshift(p);recentStart=0;p.lastActivityAt=Date.now();
    activateWork(p,chapter?.chapterId);state.playFrom=chapter?{chapterId:chapter.chapterId}:null;
    go(target||'studio');
  }
  function head(name,extra=''){return `<div class="spread"><h2>${h(name)}</h2>${extra}</div>`}
  const css=`<style>
    .a-page{gap:var(--space-6);padding:var(--space-1) var(--space-1) var(--space-5)}
    .a-page :is(.a-compact,.a-meta){gap:var(--space-1)}.a-meta{font-size:var(--text-13);color:var(--color-on-surface-variant)}
    .a-page .cover{--tw:72px;border-radius:var(--radius-inset)}
    .a-meter{display:block;background:var(--hairline-strong);height:4px;border-radius:var(--radius-full);overflow:hidden;flex:1}.a-meter i{display:block;height:100%;background:var(--color-primary);border-radius:inherit}
    .a-page .a-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-4)}
    .a-page .a-link{gap:var(--space-1);width:fit-content}.a-link:hover{color:var(--color-primary)}
    .a-page .a-check{color:var(--color-success)}.a-page .a-action{justify-content:end}
    .a-page .a-split{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:var(--space-6);align-items:start}
    .a-page .a-aside{position:sticky;top:var(--space-1);gap:var(--space-5)}.a-page .tabs{display:flex}.a-page .tabs button{flex:1}
    .a-page :is(.field,select){width:100%}.a-page textarea.field{height:80px;padding-block:var(--space-2);resize:vertical;line-height:1.65}
    .a-page .a-divider{border-top:1px solid var(--hairline);padding-top:var(--space-4)}.a-page .a-pad{gap:var(--space-5)}
    .a-page [draggable=true]{cursor:grab}.a-page [draggable=true].a-over{outline:2px solid var(--color-primary);outline-offset:-2px}
    .a-page .a-drop{border:1px dashed var(--hairline-strong);border-radius:var(--radius-card);background:var(--surface-sunken);padding:var(--space-6);display:grid;justify-items:center;align-content:center;text-align:center;gap:var(--space-3);min-height:200px}
    .a-page .a-drop:hover,.a-page .a-drop.a-over{background:var(--accent-wash);border-color:var(--color-primary)}
    .a-page .a-large{--tw:96px}.a-page .a-small{--tw:42px}.a-page .a-tiny{--tw:30px}
    .a-page .a-cast .face{--tw:52px;border-radius:50%}.a-page .a-cast{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--space-3)}
    .a-page summary{display:flex;align-items:center;gap:var(--space-2);min-height:36px;border-radius:var(--radius-tag)}.a-page details[open]>summary>svg:first-child{transform:rotate(90deg)}
    .a-page .a-wrap{flex-wrap:wrap}.a-page .a-break{overflow-wrap:anywhere}.a-page .a-file-symbol{border-radius:var(--radius-inset);background:var(--surface-sunken);display:grid;place-items:center;width:48px;height:56px;flex:none}
    .a-page .a-listing{border-top:1px solid var(--hairline);padding-top:var(--space-3)}.a-page .a-listing .row{min-height:40px}.a-page .a-light{background:var(--surface-sunken);padding:var(--space-3);border-radius:var(--radius-inset)}
    .a-page .a-inline{width:fit-content;gap:var(--space-1);color:var(--color-on-surface-variant);font-size:var(--text-13)}.a-page .a-inline:hover{color:var(--color-primary)}.a-page .a-stage-track{display:flex;gap:var(--space-3);flex-wrap:wrap}.a-page .a-stage-track strong{color:var(--color-primary)}
    @media(max-height:850px){.a-page{gap:var(--space-4);padding-bottom:var(--space-1)}.a-page .a-pad,.a-page .a-aside{gap:var(--space-3)}.a-page .a-split{gap:var(--space-4)}}
  </style>`;
  function page(title,body,options={}){return css+t1({title,body:`<div class="a-page stack">${body}</div>`,...options})}
  function recentRow(){
    if(!recent.length)return '<div class="a-latest" hidden></div>';
    const move=step=>{recentStart=(recentStart+step+recent.length)%recent.length;$('.a-recent').innerHTML=items()};
    function items(){return Array.from({length:Math.min(5,recent.length)},(_,i)=>{
      const p=recent[(recentStart+i)%recent.length],c=lastRead(p);return `<button class="card line" ${on(()=>openBook(p))}>${tile(p.image,'cover a-small')}<span class="stack a-compact grow"><b class="a-break">${h(p.name)}</b><span class="muted">${h(volumeFor(p)?.name||p.volumeName||'导入的作品')} · ${c?chapterName(p,c):'未读'}</span></span></button>`;
    }).join('')}
    return `<section class="stack a-latest">${head('最近打开',`<div class="line">${ib('上一部','chevron-left',()=>move(-1))}${ib('下一部','chevron-right',()=>move(1))}</div>`)}<div class="a-recent" ${on(e=>{if(e.deltaX||e.shiftKey){e.preventDefault();move(Math.sign(e.deltaX||e.deltaY))}},'wheel')}>${items()}</div></section>`;
  }
  let expanded=null,multi=false,selection=new Set(),libraryTab=0,folderView=null;
  function pickDirectory(done){
    if(window.novelive?.pickFolder)return window.novelive.pickFolder().then(path=>{if(path)done(path)});
    const input=document.createElement('input');input.type='file';input.webkitdirectory=true;
    input.onchange=()=>{const path=input.files[0]?.webkitRelativePath.split('/')[0];if(path)done(path)};input.click();
  }
  function relocate(p){pickDirectory(async directory=>{
    if(window.novelive)await window.novelive.call('library.relocate',{workId:p.workId,directory}).promise;
    p.projectRoot=directory;p.lost=false;render();toast('已重新定位');
  })}
  function refreshLibrary(){const top=$('.a-list').scrollTop,q=$('.search.open input')?.value;render();if(q){$('.search button').click();$('.search input').value=q;filterLibrary(q)}$('.a-list').scrollTop=top}
  function toggleSelection(p){if(selection.has(p))selection.delete(p);else selection.add(p);refreshLibrary()}
  function expandBook(p){expanded=expanded===p?null:p;refreshLibrary();$('.a-book .a-listing')?.scrollIntoView({block:'nearest'})}
  async function removeBooks(items,trash=false){
    const list=[...items];let failed=0;
    for(const p of list){
      if(window.novelive){
        try{
          if(p.installed)await window.novelive.host.installed.remove(p.workId,p.version);
          else{const outcome=await window.novelive.call('library.remove',{workId:p.workId,trash}).promise;if(outcome.trashError)failed++}
        }catch{failed++;continue}
      }
      if(p.installed){stamps.set(historyKey(p),p.progress);installedWorks.splice(installedWorks.indexOf(p),1)}
      else{const v=volumeFor(p);v.works.splice(v.works.indexOf(p),1);const j=productionQueue.indexOf(p);if(j>=0)productionQueue.splice(j,1);if(trash)removed.add(p)}
      const i=recent.indexOf(p);if(i>=0)recent.splice(i,1);
    }
    expanded=null;multi=false;selection.clear();recentStart=0;
    const remaining=allBooks();
    if(!remaining.length)go('library-empty');else{if(!remaining.includes(currentWork()))activateWork(remaining[0]);render()}
    toast(failed?`${failed} 项未能完成，请检查工程位置`:list[0].installed?'已卸载，保留存档和已读记录':trash?'已移入回收站':'已从书库移除，保留工程文件');
  }
  function libraryActions(p){
    const c=lastRead(p),read=new Set([...p.progress.read].map(key=>JSON.parse(key)[0]));if(c)read.add(c.chapterId);
    const folder=p.projectRoot||`文稿 / 我的作品 / ${seriesFor(p)?.name}`;
    return `<div class="stack a-listing">${p.intro?`<p>${h(p.intro)}</p>`:''}<div class="spread muted">${c?`最近阅读 · ${chapterName(p,c)} ${h(c.name)}`:'还没开始阅读'}<span>已读 ${p.chapters.filter(c=>hasPublication(c)&&read.has(c.chapterId)).length} / ${published(p)} 章</span></div>
      <div class="line a-wrap">${p.installed?btn('卸载','trash-2',()=>removeBooks([p]),'sm'):p.lost?'':btn('导出与分享','share-2',()=>openBook(p,'export'),'sm')+btn('在文件夹中显示','folder-open',()=>{if(window.novelive?.host.revealPath)return window.novelive.host.revealPath({root:folder,path:'.'});folderView=folderView===p?null:p;refreshLibrary()},'sm')}${p.installed?'':btn('移除工程',null,()=>removeBooks([p]),'sm ghost')+btn('移入回收站',null,()=>removeBooks([p],true),'sm ghost')}</div>
      ${folderView===p?`<div class="a-light line">${icon('folder-open')}<span class="a-break">${h(folder)}</span></div>`:''}
      ${p.lost?'':`<div class="a-outline scroll">${p.chapters.filter(included).map((c,i)=>`<button class="row" ${hasPublication(c)?on(()=>openBook(p,'player',c)):'disabled'}><span class="muted">第 ${i+1} 章</span><span class="grow">${h(c.name)}</span>${hasPublication(c)?icon('play'):status('未发布')}</button>`).join('')}</div>`}</div>`;
  }
  function libraryCard(p,i){
    const meta=p.installed?`v${p.version}`:`${volumeFor(p).name} · 第 ${i+1} 部`;
    const details=p.lost?'找不到工程文件夹':p.installed?playableText(p):p===slotWork()?taskText(p):p.manualStop?resumeText(p):p.issue||p.workflow.preflight[0]?.reason||p.workflow.preparation?.title||playableText(p);
    return `<article class="card a-book stack ${selection.has(p)?'selected':''}" data-title="${h(p.name)}"><div class="line"><button class="line grow" ${on(()=>openBook(p))}>${multi?icon(selection.has(p)?'circle-check':'circle'):''}${tile(p.image,'cover')}<span class="grow stack a-compact"><span class="spread">${status(meta)}${p.lost?'':badge(p)}</span><h3 class="a-break">${h(p.name)}</h3><span class="muted">${h(details)}</span><span class="line">${progress(p)}${status(`${published(p)} / ${chapterTotal(p)} 章`)}</span></span></button></div>
      ${multi?'':`<div class="spread a-book-actions"><button class="line a-inline" ${on(()=>expandBook(p))}>${icon(expanded===p?'chevron-up':'chevron-down',14)}${p.lost?'管理工程':'简介与目录'}</button>${p.lost?btn('重新定位','folder-open',()=>relocate(p),'ghost sm'):published(p)?btn('游玩','play',()=>openBook(p,'player'),'ghost sm'):''}</div>`}
      ${expanded===p&&!multi?libraryActions(p):''}</article>`;
  }
  function shelf(s){
    const parts=s?works(s):installedWorks;
    return parts.length?`<section class="stack a-shelf" data-series="${h(s?.name||'导入的作品')}">${s?`<button class="line a-link" ${on(()=>{series=s;go('series')})}><h2>${h(s.name)}</h2>${icon('chevron-right')}</button>`:''}<div class="a-books">${parts.map(libraryCard).join('')}</div></section>`:'';
  }
  function libraryTools(){
    const items=libraryTab?installedWorks:librarySeries.flatMap(works);
    return `<div class="line a-wrap">${tabs(['我的工程','导入的作品'],libraryTab,i=>{libraryTab=i;selection.clear();expanded=null;render()})}${multi?btn(`全选 · ${selection.size}`,null,()=>{selection=new Set(items.filter((_,i)=>!document.querySelectorAll('.a-book')[i].hidden));refreshLibrary()},'ghost sm')+btn(libraryTab?'批量卸载':'批量移除',null,selection.size?()=>removeBooks(selection):null,'sm')+(!libraryTab?btn('移入回收站','trash-2',selection.size?()=>removeBooks(selection,true):null,'sm'):''):''}<span class="grow"></span>${btn(multi?'退出多选':'多选',multi?'x':'list-checks',()=>{multi=!multi;selection.clear();refreshLibrary()},'ghost sm')}</div>`;
  }
  function filterLibrary(q){
    $('.a-latest').hidden=!!q;
    for(const section of document.querySelectorAll('.a-shelf')){
      for(const el of section.querySelectorAll('.a-book'))el.hidden=!(section.dataset.series+el.dataset.title).includes(q.trim());
      section.hidden=!section.querySelector('.a-book:not([hidden])');
    }
    $('.a-none').hidden=!!$('.a-shelf:not([hidden])');$('.a-list').scrollTop=0;fade($('.a-list'));
  }
  register('library','书库',()=>{
    return page('书库',`<style>
      .standard:has(.a-list)>.scroll{display:flex;overflow:hidden}.a-page:has(.a-list){display:flex;flex-direction:column;min-width:0;width:100%;padding-bottom:0;container-type:inline-size}
      .a-list{padding:var(--space-1) var(--space-1) var(--space-6);gap:var(--space-6)}.a-latest{padding-inline:var(--space-1)}
      .a-recent{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:var(--space-3)}.a-recent .card{padding:var(--space-3);gap:var(--space-3)}
      @container(max-width:1130px){.a-recent{grid-template-columns:repeat(4,minmax(0,1fr))}.a-recent>button:nth-child(n+5){display:none}.a-books>.a-book:last-child:nth-child(odd){grid-column:1/-1}}
      @container(max-width:880px){.a-recent{grid-template-columns:repeat(3,minmax(0,1fr))}.a-recent :nth-child(n+4){display:none}}
      .a-books .a-book:has(.a-listing){grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) 1.4fr;column-gap:var(--space-6)}.a-book .a-listing{grid-column:2;grid-row:1/3;padding-top:0;padding-left:var(--space-5);border:0;border-left:1px solid var(--hairline)}.a-book:has(.a-listing) .a-book-actions{align-self:start}.a-book:has(.a-listing) .a-outline{max-height:156px}.a-book:has(.a-listing)>.line{align-self:start}
      .a-books{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:var(--space-4);align-items:start}.a-book{padding:var(--space-4);gap:var(--space-2)}.a-book:hover{border-color:var(--hairline-strong)}.a-book .a-compact{gap:var(--space-px-6)}.a-book-actions{padding-left:84px;min-height:30px}.a-book-actions .btn{padding-right:var(--space-1)}.a-outline{max-height:200px}.a-page:has(.a-list){gap:var(--space-4)}
    </style>${recentRow()}${libraryTools()}<div class="a-list scroll stack">${unfinishedBanner()}${libraryTab?shelf(null):librarySeries.map(shelf).join('')}<p class="a-none muted" hidden>没有找到作品</p></div>`,{actions:search(allBooks().length,filterLibrary)+btn('导入作品包','package-open',()=>go('install'))+btn('新建作品','plus',()=>newWork(),'primary')});
  });

  const defaults=()=>window.creationDefaults();
  const fresh=()=>({mode:0,part:1,name:'',seriesName:'',directory:'文稿 / 我的作品',files:[],...defaults()});
  let draft,picker=null,building=null;
  function clearEmptyLibrary(){
    if(!state.empty)return;
    for(const entries of [librarySeries,installedWorks,productionQueue,crewItems,alerts,recent])entries.splice(0);
    multi=false;selection.clear();expanded=null;recentStart=0;state.empty=false;
  }
  function unfinishedBanner(){
    if(libraryTab)return '';
    const jobs=librarySeries.flatMap(works).filter(w=>w.importReport&&!w.importReport.confirmed);
    const unique=[...new Map(jobs.map(w=>[w.importReport.importId,w])).values()];
    const banner=(name,resume,discard)=>`<div class="line card">${icon('file-input')}<strong class="grow">${h(name)} · 导入未完成</strong>${btn('放弃导入',null,discard,'ghost sm')}${btn('继续核对','arrow-right',resume,'sm')}</div>`;
    return (draft?.files.length?banner(draft.name||draft.files[0].name,()=>go('import'),()=>{draft=null;render()}):'')+unique.map(p=>banner(p.name,()=>openBook(p,'review-outline'),()=>removeBooks(jobs.filter(j=>j.importReport===p.importReport)))).join('');
  }
  function newWork(s){draft=fresh();if(s)join(s);if(state.configured)go('import');else openModelSetup()}
  function join(s){draft.mode=1;draft.series=s;draft.part=works(s).length+1}
  function fileZone(load,body){
    const accept='.txt,.epub,.md,.markdown,.docx,.pdf';
    const read=files=>{if(!files.length)return;if([...files].some(f=>!accept.split(',').includes('.'+f.name.split('.').pop().toLowerCase())))return toast('请选择支持的原文格式');load([...files])};
    const click=()=>$('.a-file').click();
    return `<input hidden type="file" class="a-file" multiple accept="${accept}" ${on(e=>read(e.target.files),'change')}>${body?body(click):`<button class="a-drop" ${on(click)} ${on(e=>{e.preventDefault();e.currentTarget.classList.add('a-over')},'dragover')} ${on(e=>e.currentTarget.classList.remove('a-over'),'dragleave')} ${on(e=>{e.preventDefault();e.currentTarget.classList.remove('a-over');read(e.dataTransfer.files)},'drop')}>${icon('file-up',28)}<h3>拖入原文，或点击选择文件</h3><span class="muted">支持多选 TXT、EPUB、Markdown、DOCX 和 PDF</span></button>`}`;
  }
  function parseText(file,text){parseParagraphs(file,text.split(/\r?\n/).map(text=>({text})))}
  function parseParagraphs(file,rows){
    const chapters=[],images=[];let chapter,pending=[];
    const begin=name=>{chapter={chapterId:id(),name,sourceParagraphs:[]};chapters.push(chapter)};
    for(const row of rows){
      const text=row.text.trim();
      if(/^作者[:：]/.test(text)){file.author??=text.slice(3).trim();continue}
      const header=text.match(/^(?:第[零一二三四五六七八九十百千两\d]+章\s*|#{1,3}\s+)(.*)/);
      if(header)begin(header[1]||text);
      if(!chapter&&text)begin(file.title);
      if(row.images)pending.push(...row.images);
      if(!header&&text)chapter.sourceParagraphs.push(text);
      if(chapter?.sourceParagraphs.length&&pending.length){
        for(const img of pending)images.push({...img,chapterId:chapter.chapterId,paragraph:chapter.sourceParagraphs.length});
        pending=[];
      }
    }
    file.chapters=chapters.filter(c=>c.sourceParagraphs.length);file.images=images;
    if(!file.chapters.length){file.error='未找到可读取的正文';return}
    const first=file.chapters[0].sourceParagraphs.join('');
    file.language??=/[ぁ-ヿ]/.test(first)?'日语':/[가-힣]/.test(first)?'韩语':/[\u4e00-\u9fff]/.test(first)?'简体中文':/[a-z]/i.test(first)?'英语':'未识别语言';
  }
  function parseDocument(file,entries){
    const xml=new DOMParser(),documents=new Map(),images=new Map(),rows=[];
    for(const [name,body] of entries){
      if(body instanceof Blob)images.set(name,body);
      else if(body)documents.set(name,xml.parseFromString(body,'application/xml'));
    }
    file.illustrationCount=images.size;
    const tags=(doc,tag)=>Array.from(doc?.getElementsByTagNameNS('*',tag)||[]);
    const attribute=(el,key)=>Array.from(el.attributes).find(a=>a.localName===key)?.value;
    const path=(name,src)=>decodeURIComponent(new URL(src,'https://archive.invalid/'+name).pathname.slice(1));
    const linked=(name,src)=>{
      if(!src)return;
      const key=path(name,src),blob=images.get(key);
      if(blob)return {title:key.split('/').pop(),blob};
    };
    if(file.format==='DOCX'){
      const rels=tags(documents.get('word/_rels/document.xml.rels'),'Relationship');
      const targets=new Map(rels.map(rel=>[rel.getAttribute('Id'),rel.getAttribute('Target')]));
      for(const paragraph of tags(documents.get('word/document.xml'),'p')){
        const text=tags(paragraph,'t').map(t=>t.textContent).join('');
        const level=tags(paragraph,'pStyle').some(style=>/^(heading|标题)[1-3]$/i.test(attribute(style,'val')));
        const refs=[...tags(paragraph,'blip'),...tags(paragraph,'imagedata')].map(el=>attribute(el,'embed')||attribute(el,'id'));
        rows.push({text:level?'# '+text:text,images:refs.map(ref=>linked('word/document.xml',targets.get(ref))).filter(Boolean)});
      }
    }else{
      const opfName=[...documents.keys()].find(name=>name.endsWith('.opf')),opf=documents.get(opfName);
      file.author=tags(opf,'creator')[0]?.textContent;file.title=tags(opf,'title')[0]?.textContent||file.title;
      const lang=tags(opf,'language')[0]?.textContent?.toLowerCase();
      file.language=({'zh':'简体中文','zh-cn':'简体中文','zh-hans':'简体中文','zh-hant':'繁体中文','zh-tw':'繁体中文',en:'英语',ja:'日语',ko:'韩语'})[lang];
      const hrefs=new Map(tags(opf,'item').map(el=>[el.id,path(opfName,el.getAttribute('href'))]));
      const spine=tags(opf,'itemref').map(ref=>hrefs.get(ref.getAttribute('idref'))).filter(Boolean);
      for(const name of spine.length?spine:[...documents.keys()].filter(s=>/\.x?html?$/i.test(s))){
        const doc=documents.get(name);if(!doc)continue;
        const picture=el=>linked(name,attribute(el,'src')||attribute(el,'href'));
        for(const el of doc.querySelectorAll('h1,h2,h3,p,img,image')){
          if(el.parentElement?.closest('h1,h2,h3,p'))continue;
          if(['image','img'].includes(el.localName))rows.push({text:'',images:[picture(el)].filter(Boolean)});
          else rows.push({text:(el.localName.startsWith('h')?'# ':'')+el.textContent,images:[...el.querySelectorAll('img,image')].map(picture).filter(Boolean)});
        }
      }
    }
    parseParagraphs(file,rows);
  }
  async function inspectSource(raw){
    const format=raw.name.split('.').pop().toUpperCase(),f={name:raw.name,title:raw.name.replace(/\.[^.]+$/,''),format,chapters:[],illustrationCount:0};
    const bytes=await raw.arrayBuffer();
    if(format==='PDF'){
      const source=new TextDecoder('latin1').decode(bytes);
      const spans=[...source.matchAll(/\(([^()]*)\)\s*Tj/g)].map(m=>m[1]);
      if(!spans.length)f.error='未提取到文字，请换用可复制文字的 PDF';else parseText(f,spans.join('\n'));
    }else if(format==='EPUB'||format==='DOCX'){
      parseDocument(f,await documentEntries(bytes,format));
    }else{
      try{parseText(f,new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
      catch(error){if(!(error instanceof TypeError))throw error;f.candidates=['gb18030','big5','shift_jis'].map(encoding=>({encoding,text:new TextDecoder(encoding).decode(bytes)}))}
    }
    return f;
  }
  async function documentEntries(bytes,format){
    const view=new DataView(bytes),decoder=new TextDecoder(),u32=i=>view.getUint32(i,true),u16=i=>view.getUint16(i,true);
    let end=view.byteLength-22;while(end>=0&&u32(end)!==0x06054b50)end--;
    if(end<0)return [];
    const entries=[];let pos=u32(end+16);
    for(let i=0;i<u16(end+10);i++){
      const start=u32(pos+42),name=decoder.decode(bytes.slice(pos+46,pos+46+u16(pos+28)));
      const offset=start+30+u16(start+26)+u16(start+28),size=u32(pos+20),method=u16(pos+10);
      pos+=46+u16(pos+28)+u16(pos+30)+u16(pos+32);
      if(format==='DOCX'&&!['word/document.xml','word/_rels/document.xml.rels'].includes(name)&&!name.startsWith('word/media/'))continue;
      const image=name.match(/\.(png|jpe?g|webp|gif)$/i);
      if(!image&&!/\.(opf|x?html?|xml|rels)$/i.test(name))continue;
      const data=bytes.slice(offset,offset+size);
      const blob=new Blob([data]),stream=method===0?blob.stream():blob.stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const payload=new Response(stream);
      entries.push([name,image?await payload.blob():await payload.text()]);
    }
    return entries;
  }
  async function addSources(files){
    const target=draft;
    const results=await Promise.all(files.map(async f=>{try{return await inspectSource(f)}catch(error){if(!(error instanceof RangeError||error instanceof TypeError))throw error;return {name:f.name,error:'文档无法解析，请重新选择',chapters:[]}}}));
    if(draft!==target)return;
    draft.files.push(...results);draft.name||=results[0].title||'';if(route==='import')render();
  }
  function source(){
    return fileZone(addSources,draft.files.length?click=>`<div class="card stack a-source-files">
      ${draft.files.map((file,i)=>`<div class="stack" tabindex="0" ${drag(draft.files,file)}><div class="line">${grip()}<span class="a-file-symbol">${icon('file-text',22)}</span><div class="stack a-compact grow"><b class="a-break">${h(file.name)}</b>${file.error?`<span class="danger">${file.error}</span>`:`<span class="muted">${[file.format,file.language,file.author].filter(Boolean).map(h).join(' · ')}</span>`}</div>${ib('移除文件','x',()=>{draft.files.splice(i,1);if(!draft.files.length)draft.name='';render()})}</div>
      ${file.candidates?`<div class="stack"><b>选择能正确显示原文的编码</b>${file.candidates.map(({encoding,text})=>`<button class="row" ${on(()=>{file.encoding=encoding;parseText(file,text);delete file.candidates;render()})}><b>${encoding.toUpperCase()}</b><span class="a-break muted grow">${h(text.slice(0,40))}</span></button>`).join('')}</div>`:''}</div>`).join('')}
      <div class="spread"><details class="grow"><summary class="muted">${icon('chevron-right',14)}${draft.files.length} 卷 · ${total(draft.files,f=>f.chapters.length)} 章 · ${total(draft.files,f=>f.illustrationCount||0)} 张插图</summary>${draft.files.map(f=>`<p class="muted a-break">${h(f.title)} · ${h(f.chapters.map(c=>c.name).join('、'))}</p>`).join('')}</details>${btn('添加文件','plus',click,'sm')}</div></div>`:null);
  }
  function cast(s,compact=false){
    const castMap=new Map();
    for(const p of works(s))for(const c of p.chapters.filter(included))for(const sc of c.sceneData)for(const a of sc.actors){
      if(!castMap.has(a.characterId))castMap.set(a.characterId,new Set());castMap.get(a.characterId).add(p);
    }
    const shared=[...castMap].filter(([key,appearances])=>appearances.size>1&&characters.some(row=>row[1]===key));
    if(!shared.length)return '<p class="muted">还没有跨作品出场的角色</p>';
    return `<div class="a-cast">${shared.map(([key,appearances])=>{
      const i=characters.findIndex(row=>row[1]===key),[name,img,job]=characters[i];
      return `<button class="${compact?'stack':'line'}" ${on(()=>{if(picker){$('.a-picker').close();picker=null}state.character=i;openBook([...appearances][0],'bible')})}>${tile('face-'+img,'face')}<span class="stack a-compact"><b>${name}</b>${compact?'':`<span class="muted">${job}</span>`}${status(`出场 ${appearances.size} 部`)}</span></button>`;
    }).join('')}</div>`;
  }
  function pickerDetails(){
    const s=picker;
    return `<h2>${h(s.name)}</h2><span class="muted">${s.volumes.length} 卷 · ${works(s).length} 部作品 · 共 ${chapterCount(s)} 章</span><div class="a-strip">${works(s).map(p=>`<div class="stack a-compact">${tile(p.image,'cover')}<b>${h(p.name)}</b>${status(`${volumeFor(p).name} · ${chapterTotal(p)} 章`)}</div>`).join('')}</div><h3 class="a-divider">共用角色</h3>${cast(s,true)}`;
  }
  function chooseSeries(){
    const list=state.empty?[]:librarySeries.filter(s=>works(s).length);picker=draft.series||list[0];
    const dialog=$('.a-picker');
    const choose=(s,row)=>{picker=s;dialog.querySelector('.selected')?.classList.remove('selected');row?.classList.add('selected');$('.a-pick-detail').innerHTML=s?pickerDetails():'<p class="muted">没有找到系列</p>';dialog.querySelector('.primary').disabled=!s};
    const filter=q=>{const rows=[...dialog.querySelectorAll('.row')];rows.forEach((r,i)=>r.hidden=!list[i].name.includes(q.trim()));const first=rows.find(r=>!r.hidden);choose(list[rows.indexOf(first)],first);$('.a-pick-list').scrollTop=0;fade($('.a-pick-list'))};
    const close=()=>{picker=null;dialog.close()};
    dialog.onkeydown=e=>{if(e.key==='Escape')e.preventDefault()};
    const locate=()=>pickDirectory(path=>{const s=list.find(s=>works(s).some(p=>p.projectRoot===path));if(s){choose(s,dialog.querySelectorAll('.row')[list.indexOf(s)]);dialog.querySelector('.selected').scrollIntoView({block:'nearest'})}else toast('这个文件夹中没有可加入的系列')});
    dialog.innerHTML=`<header class="line"><h2 class="grow">加入已有系列</h2>${search(list.length,filter)}${ib('关闭','x',close)}</header><div class="a-pick-body"><div class="a-pick-list scroll">${list.map(s=>`<button class="row ${picker===s?'selected':''}" ${on(e=>choose(s,e.currentTarget))}>${tile(works(s)[0].image,'cover a-small')}<span class="stack grow a-compact"><b>${h(s.name)}</b><span class="muted">${works(s).length} 部 · ${chapterCount(s)} 章</span></span>${status(activityLabel(s))}</button>`).join('')}</div><div class="a-pick-detail scroll stack a-pad">${picker?pickerDetails():'<p class="muted">书库中暂无系列</p>'}</div></div><footer class="line a-action">${btn('选择已有工程','folder-open',locate,'ghost')}<span class="grow"></span>${btn('取消',null,close,'ghost')}${btn('确定','check',picker?()=>{join(picker);close();render();$('.a-part').focus()}:null,'primary')}</footer>`;
    dialog.showModal();measureScroll();dialog.querySelector('.selected')?.scrollIntoView({block:'nearest'});
  }
  const field=(key,label)=>`<input class="field" aria-label="${label}" value="${h(draft[key])}" placeholder="${label}" ${on(e=>draft[key]=e.target.value,'input')}>`;
  function ownership(){
    return `<div class="a-grid a-owner">${['独立作品','加入已有系列','新建系列'].map((s,i)=>`<button class="card stack ${draft.mode===i?'selected':''}" ${on(()=>{if(i===1)return chooseSeries();draft.mode=i;draft.part=1;render()})}><span class="spread">${icon(['book','library','book-plus'][i],20)}${draft.mode===i?icon('circle-check'):''}</span><b>${s}</b><span class="muted">${i===1&&draft.series?h(draft.series.name):['单独制作与游玩','沿用系列设定','从本作开始'][i]}</span></button>`).join('')}</div>${draft.mode?`<div class="line">${draft.mode===2?field('seriesName','系列名称'):`<b class="grow">${h(draft.series.name)} · 已有 ${works(draft.series).length} 部</b>`}<span class="line a-part-no">第 <input class="field a-part" aria-label="第几部" type="number" min="1" value="${draft.part}" ${on(e=>draft.part=e.target.valueAsNumber,'input')}> 部</span></div>`:''}`;
  }
  function settings(){
    const choices=(title,key,labels)=>{
      const choose=i=>{draft[key]=labels[i];render()};
      const builtIn=labels.slice(0,3),index=labels.indexOf(draft[key]);
      return `<div class="stack"><b>${title}</b><div class="stack">${tabs(builtIn.map(h),index,choose)}${labels.length>3?`<div class="stack a-compact">${labels.slice(3).map((name,i)=>`<button class="row ${index===i+3?'selected':''}" ${on(()=>choose(i+3))}><span class="grow a-break">${h(name)}</span>${index===i+3?icon('check'):''}</button>`).join('')}</div>`:''}</div></div>`;
    };
    const styles=[{id:null,name:'自由创作'},...window.styleLibraryEntries()];
    return `<div class="stack a-pad"><h2>作品设置</h2><section class="card stack a-pad">${choices('改编方向','adaptation',['忠实','均衡','精简'])}<label class="stack"><b>目标语言</b><select class="field" ${on(e=>draft.language=e.target.value,'change')}>${['简体中文','繁体中文','日语','英语','韩语','法语','德语','西班牙语'].map(l=>`<option ${l===draft.language?'selected':''}>${l}</option>`).join('')}</select></label>${choices('流程预设','workflowPreset',window.workflowPlans().map(plan=>plan.name))}<div class="stack"><b>画风</b><div class="a-styles scroll">${styles.map(({id,name,image},i)=>`<button class="stack" aria-pressed="${(draft.workStyleReference?.id??null)===id}" ${on(()=>{draft.workStyleReference=i?structuredClone(styles[i]):null;render()})}>${i?tile(image,'a-style'):`<span class="a-style a-free">${icon('wand-sparkles',25)}</span>`}<span>${h(name)}</span></button>`).join('')}</div></div></section><div class="line a-action">${btn('开始制作','play',startWork,'primary')}</div></div>`;
  }
  const stagesOfImport=['读取文件','解析原文','构建工程','复制素材'];
  function startWork(){
    if(!draft.files.length)return $('.a-file').click();
    if(draft.files.some(f=>f.error||f.candidates))return toast('请先处理原文识别问题');
    if(!draft.name.trim()||!draft.directory.trim())return toast('请填写作品名称和工程位置');
    if(draft.mode===2&&!draft.seriesName.trim())return toast('请填写系列名称');
    if(draft.mode&&(!Number.isInteger(draft.part)||draft.part<1))return $('.a-part').focus();
    if(draft.mode===1&&draft.part>works(draft.series).length+1)return toast('请选择已有部次或排在最后一部之后');
    const job=building={step:0};render();
    const advance=()=>{if(job!==building)return;if(route!=='import'){building=null;return}if(++job.step===stagesOfImport.length){building=null;commitImport();return}render();job.timer=setTimeout(advance,330)};
    job.timer=setTimeout(advance,330);
  }
  function cancelImport(){clearTimeout(building.timer);building=null;render()}
  function commitImport(){
    const {files,name,directory,mode,part,seriesName,...options}=draft;
    const settings=Object.fromEntries(Object.keys(defaults()).map(key=>[key,options[key]]));
    const s=mode===1?draft.series:{seriesId:id(),name:mode===2?seriesName:name,volumes:[]};
    const report={importId:id(),files:files.map(f=>({name:f.name,format:f.format,language:f.language,author:f.author,chapterCount:f.chapters.length,illustrationCount:f.illustrationCount})),directory,volumeIds:[],workIds:[]};
    const before=works(s)[part-1],target=before&&volumeFor(before),offset=target?.works.indexOf(before);
    const shared=offset>0?target:null;
    const palette=getComputedStyle(root);
    const cover='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320" color="${palette.getPropertyValue('--color-on-surface-variant')}"><rect width="240" height="320" fill="${palette.getPropertyValue('--color-surface-container')}"/><g transform="translate(84 124)">${icon('book-open',72)}</g></svg>`);
    const newVolumes=[];
    const added=files.map((file,i)=>{
      const volumeId=shared?.volumeId||id();if(!report.volumeIds.includes(volumeId))report.volumeIds.push(volumeId);
      const p=makeWork({name:i?file.title:name,image:cover,seriesId:s.seriesId,volumeId,projectRoot:directory,importReport:report,lastActivityAt:Date.now(),sourceLanguage:file.language,
        chapters:file.chapters.map(c=>({...c,scenes:[c.name],playable:false})),creationSettings:structuredClone(settings),workStyleReference:structuredClone(settings.workStyleReference)});
      p.illustrations=(file.images||[]).map(({title,blob,chapterId,paragraph})=>({illustrationId:id(),title,image:URL.createObjectURL(blob),chapterId,paragraph,originalChapterId:chapterId,originalParagraph:paragraph,paragraphId:`${chapterId}:p${paragraph}`,category:'other',keep:true,note:''}));
      report.workIds.push(p.workId);
      if(!shared)newVolumes.push(makeVolume({volumeId,name:file.title,works:[p]}));
      return p;
    });
    clearEmptyLibrary();if(mode!==1)librarySeries.unshift(s);
    if(shared)shared.works.splice(offset,0,...added);
    else s.volumes.splice(target?s.volumes.indexOf(target):s.volumes.length,0,...newVolumes);
    productionQueue.push(...added);series=s;recent.unshift(added[0]);recentStart=0;
    draft=null;libraryTab=0;advanceCreation(added[0],'import');
  }
  register('revisit-import','回看导入',()=>{
    const p=currentWork(),report=p.importReport||(p===home?originalReport:null);
    const files=report?.files.map(f=>`<div class="line card">${icon('file-text')}<span class="grow">${h(f.name)}</span>${status([f.format,f.language,f.author].filter(Boolean).join(' · '))}${status(`${f.chapterCount} 章 · ${f.illustrationCount} 张插图`)}</div>`).join('');
    const directory=chapterNav({volume:state.volume,chapters:p.chapters,current:-1,select:i=>{activateWork(p,p.chapters[i].chapterId);go('bible-source')}});
    const pictures=p.illustrations.filter(img=>img.image).map(img=>`<div class="stack">${tile(img.image,'a-source-image')}<span class="muted">${h(img.title)}</span></div>`).join('');
    const compact=`<style>@media(max-height:850px){.pane:has(.a-import-report) .a-import-report{gap:var(--space-3)}.panel:has(.a-import-report) .chapter-row{min-height:48px}.a-import-report .tile-grid .stack{gap:var(--space-1)}}</style>`;
    return compact+`<style>.a-import-report{gap:var(--space-5)}.a-import-report .a-source-image{--tw:112px;--th:84px}.a-import-report .tile-grid{--cell:112px}.a-import-report .kv{border-bottom:1px solid var(--hairline)}</style>`+t2({title:'回看导入',back:'studio',context:p.name,body:pane(directory,280)+pane(`<div class="reading stack a-import-report"><h2>原文与归属</h2>${files||''}<section>${kv('系列',h(seriesFor(p).name))}${kv('所属卷',h(volumeFor(p).name))}${kv('作品',h(p.name))}${report?kv('工程位置',h(report.directory)):''}${kv('当前目录',`${p.chapters.length} 章 · ${p.illustrations.length} 张插图`)}</section>${pictures?`<h3>原书插图</h3><div class="tile-grid">${pictures}</div>`:''}</div>`)});
  },{nav:'studio'});
  register('import','新建作品',()=>{
    draft??=fresh();
    if(building)return page('正在导入',`<div class="card stack a-pad"><h2>${h(draft.name)}</h2><div class="a-stage-track muted">${stagesOfImport.map((s,i)=>i===building.step?`<strong>${s}</strong>`:`<span>${s}</span>`).join('')}</div><div class="line">${meter(building.step+1,stagesOfImport.length)}${btn('取消导入','x',cancelImport)}</div></div>`);
    return page('新建作品',`<style>
    .a-page .a-create{grid-template-columns:minmax(0,1fr) 420px;gap:var(--space-7)}.a-create .a-drop{min-height:220px}.a-create .a-owner .card{padding:var(--space-4);gap:var(--space-2)}
    .a-create .a-owner .selected{border-color:var(--color-primary);background:var(--surface-sunken)}.a-create .a-part{width:76px}.a-part-no{flex:none}
    .a-create .a-styles{display:grid;grid-template-columns:repeat(3,120px);justify-content:space-between;row-gap:var(--space-4)}.a-styles button{text-align:center;gap:var(--space-2);font-size:var(--text-13)}
    .a-style{--tw:120px;--th:90px}.a-free{height:90px;display:grid;place-items:center;background:var(--surface-sunken);border-radius:var(--radius-inset)}.a-styles [aria-pressed=true] .a-style{outline:2px solid var(--color-primary);outline-offset:2px}.a-styles [aria-pressed=true]{font-weight:700}
    .a-picker{padding:0;margin:auto;width:840px;background:var(--surface-overlay);color:inherit;border:1px solid var(--hairline);border-radius:var(--radius-shell);box-shadow:var(--shadow-overlay)}.a-picker::backdrop{background:color-mix(in srgb,var(--color-on-surface) 19%,transparent)}
    .a-picker :is(header,footer){padding:var(--space-4) var(--space-5)}.a-pick-body{height:min(490px,62vh);display:grid;grid-template-columns:340px minmax(0,1fr);border-block:1px solid var(--hairline)}.a-pick-list{padding:var(--space-3);border-right:1px solid var(--hairline);background:var(--surface-sunken)}.a-pick-list .row{min-height:78px}.a-pick-detail{padding:var(--space-6)}.a-pick-detail .a-cast button{justify-items:center}.a-strip{display:grid;grid-template-columns:repeat(auto-fill,110px);gap:var(--space-4)}.a-strip .cover{--tw:90px;margin-bottom:var(--space-2)}
    @media(max-width:1439px){.a-page .a-create{gap:var(--space-4)}.a-create .a-owner{gap:var(--space-2)}.a-create .a-owner .card{padding:var(--space-3)}}
    .a-create>div:last-child>.card{padding-inline:var(--space-4)}
    @media(max-height:950px){
      .a-page .a-create>div:last-child>.card>.stack:not(:last-child){grid-template-columns:76px minmax(0,1fr);align-items:center}
      .a-create>div:last-child>.card .tabs button{padding-inline:var(--space-2)}
      .a-page .a-create>div:first-child{gap:var(--space-4)}.a-create .a-drop{min-height:190px}
      .a-page .a-create>div:first-child:has(.a-part){gap:var(--space-3)}
    }
    @media(max-height:850px){.a-create .a-drop{min-height:164px}.a-create .a-pad>.stack:not(.card),.a-create .card>.stack{gap:var(--space-2)}.a-create .a-styles{row-gap:var(--space-2)}.a-create .a-styles button{gap:var(--space-1)}.a-create .card{padding-block:var(--space-3)}}
    @media(max-height:850px){.a-page .a-create>div:first-child{gap:var(--space-3)}.a-create .a-drop{min-height:150px}.a-page .a-create textarea.field{height:58px}.a-create .cover{--tw:54px}.a-create .a-picker .a-strip .cover{--tw:90px}}
    .a-create .a-styles{padding:var(--space-1);max-height:266px}.a-create .a-source-files{padding:var(--space-4)}.a-picker .a-strip{grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:var(--space-2)}.a-picker .a-strip .cover{--tw:66px}.a-picker .a-strip .status{white-space:normal}.a-picker .a-strip b{font-size:var(--text-13)}.a-picker .a-pick-detail{gap:var(--space-3)}.a-picker .a-pick-list .status{font-size:var(--text-12)}
    @media(max-height:850px){.a-create .a-styles{max-height:246px}}
  </style><div class="a-split a-create"><div class="stack a-pad"><h2>原文</h2>${source()}${draft.files.length?`<label class="line"><b>作品名称</b><span class="grow">${field('name','作品名称')}</span></label>`:''}<div class="line"><b>工程位置</b><span class="grow">${field('directory','工程位置')}</span>${ib('选择工程文件夹','folder-open',()=>pickDirectory(directory=>{draft.directory=directory;render()}))}</div><h2>作品归属</h2>${ownership()}<label class="stack"><b>改编要求</b><textarea class="field" placeholder="选填，例如保留原作的第一人称叙述" ${on(e=>draft.requirements=e.target.value,'input')}>${h(draft.requirements)}</textarea></label></div>${settings()}</div><dialog class="a-picker"></dialog>`,importParent())
  },{nav:'library',escape:()=>{if(building)cancelImport();else if($('.a-picker').open){picker=null;$('.a-picker').close()}else $('.standard .back').click()}});

  let dragging;
  function drag(rows,p,apply){
    const move=to=>{const from=rows.indexOf(dragging);if(from===-1||from===to||to<0||to>=rows.length)return;rows.splice(from,1);rows.splice(to,0,dragging);dragging=null;apply?.(rows);render()};
    return `draggable="true" ${on(e=>{dragging=p;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',p.name)},'dragstart')} ${on(e=>{e.preventDefault();if(p!==dragging)e.currentTarget.classList.add('a-over')},'dragover')} ${on(e=>e.currentTarget.classList.remove('a-over'),'dragleave')} ${on(e=>{e.preventDefault();move(rows.indexOf(p))},'drop')} ondragend="document.querySelectorAll('.a-over').forEach(el=>el.classList.remove('a-over'))" ${on(e=>{if(!e.altKey||!e.key.startsWith('Arrow'))return;e.preventDefault();dragging=p;move(rows.indexOf(p)+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1));dragging=null},'keydown')}`;
  }
  const grip=()=>`<span class="muted" title="拖动排序，也可按住 Alt 和方向键调整">${icon('grip-vertical',18)}</span>`;
  const readyWork=p=>chapterTotal(p)>0&&!p.issue&&p.eligible&&!p.workflow.preflight.length;
  function toggleStop(p){
    setStopped(p,!p.manualStop);
    if(!p.manualStop){
      if(p.workflow.preparation?.status==='queued'&&chapterTotal(p))p.eligible=true;
      if(slotWork()===p&&productionQueue.some(w=>w!==p&&!w.manualStop&&readyWork(w))){productionQueue.splice(productionQueue.indexOf(p),1);productionQueue.push(p)}
    }
    render();
  }
  function prioritize(p,now){
    const active=slotWork();
    if(active&&now){
      setStopped(active,true);setStopped(active,false);
      for(const ref of active.resumeRefs)if(ref.reason==='手动停止')ref.reason='切换作品';
    }
    productionQueue.splice(productionQueue.indexOf(p),1);
    productionQueue.splice(now||!active?0:productionQueue.indexOf(active)+1,0,p);
    if(now&&p.workflow.preparation?.status==='queued')p.workflow.preparation.status='running';
    render();toast(now?'已切换制作，原作保留成果并回队':'已排到下一位');
  }
  function queueRow(p,i,waiting){
    const prep=p.workflow.preparation,paused=p.manualStop;
    const reason=paused?(prep?.title||resumeText(p)):p.issue||p.workflow.preflight[0]?.reason||(prep?.status==='waiting_confirm'?prep.action:null)||prep?.title||(readyWork(p)?'等待制作组空闲':'等待确认');
    const buttons=paused?btn(prep?'继续准备':'继续制作','play',()=>toggleStop(p),'sm'):readyWork(p)?btn('排到下一位',null,()=>prioritize(p,false),'sm ghost')+`<span title="中断当前任务，保留已提交成果，原作回队">${btn('立即切换',null,()=>prioritize(p,true),'sm')}</span>`:btn('去处理','chevron-right',()=>openBook(p,prep?.route),'sm');
    const apply=rows=>{let j=0;const set=new Set(rows);productionQueue.forEach((item,k)=>{if(set.has(item))productionQueue[k]=rows[j++]})};
    return `<article class="card a-job line" ${paused?'':drag(waiting,p,apply)}><button class="line grow" ${on(()=>openBook(p,prep?.route))}>${paused?'':grip()+status(String(i+1).padStart(2,'0'))}${tile(p.image,'cover a-small')}<span class="stack a-compact a-job-name"><h3>${h(p.name)}</h3><span class="muted ${p.issue?'danger':''}">${h(reason)}</span></span><span class="grow line">${progress(p)}${status(`${published(p)} / ${chapterTotal(p)} 章`)}</span></button>${badge(p)}<div class="line a-job-tools">${buttons}</div></article>`;
  }
  register('queue','制作队列',()=>{
    const active=state.empty?null:slotWork(),rows=state.empty?[]:productionQueue.filter(p=>p!==active&&chapterTotal(p)),paused=rows.filter(p=>p.manualStop),waiting=rows.filter(p=>!p.manualStop);
    const task=active&&actualActivity(active);
    return page('制作队列',`<style>
      .a-page .a-job{width:100%;gap:var(--space-5);padding:var(--space-3) var(--space-5)}.a-job>.status:last-of-type{width:88px;text-align:center}.a-job-name{width:24%}.a-page .a-running{width:100%;gap:var(--space-6);padding:var(--space-6)}.a-running .a-meter{height:6px}.a-running h2{font-size:var(--text-20)}.a-page .a-job-list{gap:var(--space-2)}
      @media(max-height:950px){.a-page:has(.a-running){gap:var(--space-4)}.a-page .a-job{padding-block:var(--space-2)}.a-job .cover{--tw:33px}.a-page .a-running{padding:var(--space-4)}.a-running .cover{--tw:75px}.a-running .stack{gap:var(--space-2)}}
      @media(max-height:850px){.a-job .cover{--tw:30px}.a-page .a-job{padding-block:var(--space-px-6)}.a-job .a-job-name{gap:0}.a-page .a-job-list{gap:var(--space-1)}.a-page .a-running{padding-block:var(--space-3)}}
      .a-job .a-job-tools{width:194px;justify-content:end;gap:var(--space-1)}.a-job .a-job-name{width:180px}.a-page .a-job>.status{width:56px}.a-page .a-job .grow{min-width:0}.a-job .a-job-tools .btn{padding-inline:var(--space-2)}
      @media(max-width:1399px){.a-page .a-job{gap:var(--space-3)}.a-job .a-job-name{width:145px}}
    </style>${!active?'<div class="card muted">制作组空闲</div>':`<div class="card a-running line"><button class="line grow" ${on(()=>openBook(active))}>${tile(active.image,'cover a-large')}<div class="stack grow a-pad">${head(active.name,badge(active))}<div class="line">${task?av(task.role,26):''}${h(taskText(active))}</div><div class="line">${progress(active)}${status(`已发布 ${published(active)} / ${chapterTotal(active)} 章`)}</div></div></button>${btn(active.workflow.preparation?'停止准备':'立即停止','circle-stop',()=>toggleStop(active),'sm')}</div>`}<section class="stack a-job-list">${head(`等待制作 · ${waiting.length}`,status('拖动调整顺序'))}${waiting.map((p,i)=>queueRow(p,i,waiting)).join('')}</section>${paused.length?`<section class="stack a-job-list">${head(`已停止 · ${paused.length}`)}${paused.map((p,i)=>queueRow(p,i)).join('')}</section>`:''}`);
  });
  let reorder=false;
  register('series','系列总览',()=>{
    const s=series,parts=works(s),ordered=s.volumes.flatMap(v=>v.works.length?[v]:[]);
    const moveVolumes=rows=>s.volumes.splice(0,s.volumes.length,...rows);
    return page(s.name,`<style>
      .a-page .a-series-head{gap:var(--space-5)}.a-series-head .a-stat{flex:1;padding-left:var(--space-5);border-left:1px solid var(--hairline)}.a-stat strong{font-size:var(--text-24);font-family:var(--font-display)}
      .a-page .a-part-card{padding:var(--space-4);width:100%;gap:var(--space-3);grid-template-columns:192px minmax(0,1fr);column-gap:var(--space-4);align-content:center;align-items:center}.a-part-card .tile{--tw:192px;--th:144px;grid-column:1;grid-row:1/4}.a-part-card .tile img{object-position:center 23%}.a-part-card h2{font-size:var(--text-18)}.a-page .a-people{padding:var(--space-5)}
      .a-page .a-part-card .spread:first-child{display:grid;gap:var(--space-1)}.a-part-card .spread:first-child .line{font-size:var(--text-13)}.a-people .a-cast{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
      @media(max-height:950px){.a-page .a-people{padding:var(--space-4)}.a-series-head .cover{--tw:54px}.a-page:has(.a-series-head){gap:var(--space-4)}.a-page .a-part-card{grid-template-columns:136px minmax(0,1fr);padding:var(--space-3);gap:var(--space-2);column-gap:var(--space-3)}.a-page .a-part-card .tile{--tw:136px;--th:102px}.a-part-card h2{font-size:var(--text-16)}}
      @media(max-height:850px){.a-page:has(.a-series-head){gap:var(--space-3)}.a-page .a-people{padding:var(--space-3)}.a-page .a-series-head .cover{--tw:45px}.a-page .a-part-card{padding-block:var(--space-2)}}
      @media(max-width:1399px){.a-page .a-part-card{grid-template-columns:112px minmax(0,1fr)}.a-page .a-part-card .tile{--tw:112px;--th:84px}.a-page .a-part-card .spread{gap:var(--space-1)}}
    </style><div class="line a-series-head">${tile(parts[0].image,'cover')}${[['作品',parts.length],['总章数',chapterCount(s)],['已发布',total(parts,published)],['待确认',total(parts,p=>pending(p.workId).length)]].map(([l,n])=>`<div class="stack a-stat a-compact"><span class="muted">${l}</span><strong>${n}</strong></div>`).join('')}</div><section class="stack">${head('阅读顺序',reorder?status('拖动同卷作品或整卷调整顺序'):'')}<div class="a-grid">${parts.map((p,i)=>{
      const v=volumeFor(p),single=v.works.length===1;
      return `<button class="card stack a-part-card" ${single?drag(ordered,v,moveVolumes):drag(v.works,p)} ${on(()=>{if(!reorder)openBook(p)})}><span class="spread"><span class="line">${reorder?grip():''}${h(v.name)} · 第 ${i+1} 部</span>${badge(p)}</span>${tile(p.image,'a-part-cover')}<span class="spread"><h2>${h(p.name)}</h2>${reorder?grip():icon('chevron-right')}</span><span class="line">${progress(p)}${status(`${published(p)} / ${chapterTotal(p)} 章`)}</span></button>`;
    }).join('')}</div></section><section class="stack"><h2>共用角色</h2><div class="card a-people">${cast(s)}</div></section>`,{parent:'书库',back:'library',actions:btn(reorder?'完成排序':'调整顺序',reorder?'check':'list-ordered',()=>{reorder=!reorder;render()})+btn('加入一部作品','plus',()=>newWork(s),'primary')});
  },{nav:'library'});

  const artworkBytes=new Map(Object.entries({'awu-standing':43858,'shenmo-standing':32030,'guchao-standing':43966,'dengpo-standing':58860,'face-awu':3574,'face-shenmo':2652,'face-dengpo':3874,'face-guchao':3388,'harbor-pier':57362,'key-art':65648,'old-lighthouse':34864,'tide-bookshop':59850,'awu-candidate-2':52928,'awu-candidate-3':38598,'face-awu-2':3464,'face-awu-3':2914,[pier]:65578,[stars]:90924,[snow]:149192}));
  const kinds=['立绘','表情','背景','剧情插图'];
  const bytes=n=>`${Number(n).toLocaleString('zh-CN')} 字节`;
  const statsFor=assets=>kinds.map(kind=>{const group=assets.filter(a=>a.kind===kind);return {kind,count:group.length,bytes:total(group,a=>a.bytes)}});
  const assets=stats=>`<div class="a-assets">${stats.map(s=>`<div class="stack a-compact"><span class="muted">${h(s.kind)}</span><h3>${s.count} 张</h3>${status(bytes(s.bytes))}</div>`).join('')}</div>`;
  function workManifest(p,includeSource){
    const adopted=new Map(),sourceEntries=[];
    const chapters=p.chapters.filter(included).map((c,i)=>{
      const playable=hasPublication(c),pub=c.publication;
      const assetRefs=new Set(),missingRefs=new Set(playable?pub.missingRefs:[]),staleRefs=new Set(playable?pub.staleRefs:[]),placeholderIds=new Set(playable?pub.placeholderIds:[]);
      if(playable){
        for(const ref of c.dependencies){
          const asset=p.assets.get(ref.assetId);
          if(!asset){if(ref.required)missingRefs.add(ref.assetId);continue}
          if(asset.stale||ref.stale)staleRefs.add(asset.assetId);
          if(asset.placeholder)placeholderIds.add(asset.assetId);
          assetRefs.add(asset.assetId);
          if(adopted.has(asset.assetId))continue;
          const expression=ref.expressionId||ref.characterId&&ref.assetId===`${ref.characterId}:face`;
          const kind=expression?'表情':asset.kind||(ref.locationId?'背景':ref.characterId?'立绘':'剧情插图');
          const bytes=asset.bytes??artworkBytes.get(asset.image);
          adopted.set(asset.assetId,{...asset,kind,bytes});
        }
        if(includeSource){
          const paragraphs=window.chapterParagraphs(c);
          if(paragraphs.length)sourceEntries.push({chapterId:c.chapterId,kind:'正文',paragraphIds:paragraphs.map(row=>row.paragraphId)});
          for(const img of p.illustrations)if(img.chapterId===c.chapterId&&img.paragraph>0&&img.paragraph<=paragraphs.length)sourceEntries.push({chapterId:c.chapterId,illustrationId:img.illustrationId,kind:'插图'});
        }
      }
      return {chapterId:c.chapterId,title:c.name,order:i+1,content:playable?'playable':'directory_only',publicationId:playable?pub.publicationId:null,chapterRevision:playable?pub.chapterRevision:null,sceneRefs:playable?c.sceneData.map(sc=>sc.sceneId):[],assetRefs:[...assetRefs],placeholderIds:[...placeholderIds],missingRefs:[...missingRefs],staleRefs:[...staleRefs]};
    });
    const adoptedAssets=[...adopted.values()];
    return {workId:p.workId,title:p.name,coverRef:p.image,version:p.version??p.revision,chapters,chapterCount:chapters.length,playableCount:chapters.filter(c=>c.content==='playable').length,adoptedAssets,sourceEntries,assetStats:statsFor(adoptedAssets)};
  }
  const packageCss=`<style>.a-page .a-assets{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--space-3)}.a-assets>div+div{border-left:1px solid var(--hairline);padding-left:var(--space-4)}.a-package .a-meter{max-width:300px}.a-package .a-long{overflow-wrap:anywhere}.a-page .a-options{gap:var(--space-5)}.a-page .a-options .tabs button{padding-inline:var(--space-2)}.a-page .a-package{gap:var(--space-4)}.a-page .a-player-sample{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--space-4)}.a-sample-rows{border-left:1px solid var(--hairline);padding-left:var(--space-4)}.a-page .a-package summary{padding-inline:var(--space-2)}.a-package .a-index{padding:var(--space-2) var(--space-5);background:var(--surface-sunken);border-radius:var(--radius-inset)}.a-package .a-index .spread{min-height:32px}.a-page input[type=checkbox]{accent-color:var(--color-primary);width:16px;height:16px}
    @media(max-height:950px){.a-page .a-package{gap:var(--space-3)}.a-package .card{padding:var(--space-4)}.a-page .a-package .a-pad{gap:var(--space-3)}}
    @media(max-height:850px){.a-package .card{padding:var(--space-3)}.a-package .cover{--tw:48px}.a-page .a-package summary{min-height:30px}.a-page .a-package .a-divider{padding-top:var(--space-2)}}
    .a-page .a-package .a-volume{font-size:var(--text-13)}.a-page .a-package .a-install-entry{padding-block:var(--space-3)}.a-install-entry+.a-install-entry{border-top:1px solid var(--hairline)}.a-install-entry .a-description{width:180px}.a-install-entry summary{min-height:26px!important}.a-page .a-install-entry .cover{--tw:48px}.a-install-entry .a-version{width:152px}.a-page .a-destination{display:flex;align-items:center;gap:var(--space-2)}.a-page .a-options{gap:var(--space-4)}.a-page .a-complete{color:var(--color-success)}
    @media(max-height:850px){.a-page .a-package .a-install-entry{padding-block:var(--space-2);gap:var(--space-1)}.a-page .a-options{gap:var(--space-3)}}
  </style>`;
  const shareApi=()=>window.novelive?.host?.share;
  const operations=new Map();
  function repaint(screen){if(route===screen)render()}
  async function runTransfer(screen,request,preview,complete){
    const operationId=id(),api=shareApi(),job={operationId,phase:'running',entriesDone:0,entriesTotal:0};
    operations.set(screen,job);repaint(screen);
    const off=api?.onProgress?.(event=>{if(event.operationId===operationId&&job.phase==='running'){Object.assign(job,event);repaint(screen)}});
    try{
      let result;
      if(api){
        const response=await api.call({...request,operationId});
        if(!response.ok){if(response.error.code==='cancelled'){job.phase='cancelled';return}throw new Error(response.error.message||'文件操作失败')}
        result=response.result;
      }else{
        const entries=preview.files;job.entriesTotal=entries.length;job.bytesTotal=total(entries,f=>f.bytes);job.bytesDone=0;
        for(const file of entries){await new Promise(resolve=>setTimeout(resolve,Math.max(35,1050/entries.length)));if(job.phase!=='running')return;job.entriesDone++;job.bytesDone+=file.bytes;repaint(screen)}
        result=preview.receipt;
      }
      if(job.phase!=='running')return;
      complete?.(result);job.phase='done';job.result=result;
    }catch(error){if(job.phase==='running'){job.phase='failed';job.error=error.message}}
    finally{off?.();repaint(screen)}
  }
  function transferUi(screen,retry){
    const job=operations.get(screen);if(!job)return '';
    if(job.phase==='failed')return `<div class="stack"><p class="danger">${h(job.error)}</p>${btn('重试','rotate-cw',retry)}</div>`;
    if(job.phase!=='running')return '';
    const cancel=()=>{job.phase='cancelled';shareApi()?.call({operation:'cancel',operationId:job.operationId});render();toast('已取消')};
    return `<div class="stack a-transfer" role="status"><strong>${screen==='install'?'正在导入':'正在导出'} · ${job.entriesDone} / ${job.entriesTotal} 个文件</strong><div class="line">${meter(job.entriesDone,job.entriesTotal)}</div>${job.bytesTotal?`<span class="muted">${bytes(job.bytesDone)} / ${bytes(job.bytesTotal)}</span>`:''}${btn('取消','x',cancel)}</div>`;
  }
  function destinationField(label,value,change){
    const choose=()=>pickDirectory(path=>{change(path);render()});
    return `<div class="stack"><b>${label}</b><div class="a-destination"><input class="field grow" aria-label="${label}" value="${h(value)}" ${on(e=>change(e.target.value),'input')}>${ib('选择'+label,'folder-open',choose)}</div></div>`;
  }
  const installedSamples=[['第七码头',pier,3,[0,2,4]],['回航之前','old-lighthouse',5,[0,2]],['雪线以南',snow,2,[]],['玻璃星河',stars,1,[1,3]]].map(([name,image,version,playable],i)=>{
    const p=exampleWork('north','winter',name,image,playable,{workId:`north-${i}`,version,installed:true,volumeName:'冬夜卷'});
    if(i!==0)installedWorks.push(makeWork({...structuredClone(p),version:[0,3,2,2][i]}));
    return p;
  });
  const relations={new:'新作品',update:'可更新',current:'当前版',older:'旧版'};
  let packages=[],packageIndex=0,installMode=0,installFolder='文稿 / 我的作品';
  function inspectExample(){
    const entries=installedSamples.map(p=>{
      const old=!state.empty&&installedWorks.find(w=>w.workId===p.workId),version=old?.version;
      const work=workManifest(p,false);work.volumeName=p.volumeName;work.volumeId=p.volumeId;work.seriesId=p.seriesId;
      return {work,installedVersion:version,relation:!old?'new':version===p.version?'current':version>p.version?'older':'update'};
    });
    packages=[{packagePath:'北岸故事.novelive',packageId:id(),works:entries,preview:true}];packageIndex=0;installMode=0;operations.delete('install');render();
  }
  async function inspectPackages(paths){
    if(!paths.length)return;
    const reports=[];
    for(const packagePath of paths){
      const result=await shareApi().call({operation:'inspectImport',packagePath});
      if(!result.ok){toast(result.error.message||'作品包无法读取');return}
      reports.push({...result.result,packagePath});
    }
    packages=reports;packageIndex=0;installMode=0;operations.delete('install');render();
  }
  async function choosePackage(){
    if(!shareApi())return toast('请在桌面端选择作品包，或打开示例包预览');
    await inspectPackages(await window.novelive.pickFiles('package'));
  }
  function packagePreview(entry){
    const {work:p,relation,installedVersion}=entry;
    const action=relation==='update'&&!installMode?`<label class="line"><input type="checkbox" ${entry.approved?'checked':''} ${on(e=>{entry.approved=e.target.checked;render()},'change')}>可更新</label>`:status(relations[relation]);
    return `<section class="a-install-entry stack"><div class="line">${tile(p.coverRef,'cover')}<div class="grow stack a-compact"><h3 class="a-break">${h(p.title)}</h3><span class="muted">${h(p.volumeName)} · ${p.playableCount} / ${p.chapterCount} 章可游玩</span></div><div class="stack a-compact a-version">${action}<span class="muted">${installedVersion?`本地 ${installedVersion} · `:''}包内版本 ${p.version}</span></div></div>
      <details><summary>${icon('chevron-right',14)}<span class="muted grow">目录与素材</span>${status(p.playableCount?'安装后游玩':'安装后查看目录')}</summary><div class="stack a-light">${p.assetStats?assets(p.assetStats):''}${p.chapters.map(c=>`<div class="spread">第 ${c.order} 章 · ${h(c.title)}${status(c.content==='playable'?'可游玩':'仅目录')}</div>`).join('')}</div></details></section>`;
  }
  function installPackage(pack){
    const asProject=installMode===1;
    const selected=pack.works.filter(e=>asProject||e.relation==='new'||e.relation==='update'&&e.approved);
    const approvedUpdates=selected.filter(e=>e.relation==='update').map(e=>({workId:e.work.workId,installedVersion:e.installedVersion,incomingVersion:e.work.version}));
    const request={operation:asProject?'importAsProject':'import',packagePath:pack.packagePath,packageId:pack.packageId,...asProject?{destination:installFolder}:{approvedUpdates}};
    const preview=pack.preview?{files:selected.flatMap(e=>[{bytes:artworkBytes.get(e.work.coverRef)||({[pier]:65578,[stars]:90924,[snow]:149192})[e.work.coverRef]},...e.work.adoptedAssets]),receipt:{installed:selected.map(e=>e.work)}}:null;
    runTransfer('install',request,preview,result=>{
      clearEmptyLibrary();const added=[];
      const s=asProject?{seriesId:id(),name:pack.packagePath.split(/[\\/]/).pop().replace(/\.novelive$/i,''),volumes:[]}:null;
      for(const {work:w} of selected){
        if(!asProject&&!result.installed.some(item=>item.workId===w.workId))continue;
        const previous=installedWorks.find(p=>p.workId===w.workId);
        let volume;
        if(s){volume=s.volumes.find(v=>v.sourceId===w.volumeId);if(!volume){volume=makeVolume({name:w.volumeName});volume.sourceId=w.volumeId;s.volumes.push(volume)}}
        const original=pack.preview?installedSamples.find(p=>p.workId===w.workId):null;
        const chapters=w.chapters.map(c=>{
          const source=original?.chapters.find(ch=>ch.chapterId===c.chapterId);
          const sceneData=source&&structuredClone(source.sceneData);
          if(asProject&&sceneData)for(const sc of sceneData){sc.sceneId=id();for(const line of sc.lines)line.lineId=id()}
          return {name:c.title,chapterId:asProject?id():c.chapterId,sourceChapterId:c.chapterId,sourcePublicationId:c.publicationId,sceneData,playable:c.content==='playable',publication:{published:c.content==='playable',playable:c.content==='playable',publicationId:asProject&&c.publicationId?id():c.publicationId,chapterRevision:c.chapterRevision,placeholderIds:c.placeholderIds||[],missingRefs:[]}};
        });
        const p=makeWork({name:w.title,image:w.coverRef,seriesId:s?.seriesId||w.seriesId,volumeId:volume?.volumeId||w.volumeId,volumeName:w.volumeName,chapters,workId:asProject?id():w.workId,version:w.version,installed:!asProject,installId:previous?.installId||id(),sourceWorkId:w.workId,projectRoot:asProject?installFolder:undefined});
        if(asProject)volume.works.push(p);else{
          if(previous){window.migrateInstallProgress(previous,p);installedWorks.splice(installedWorks.indexOf(previous),1);const i=recent.indexOf(previous);if(i>=0)recent.splice(i,1)}
          else if(stamps.has(historyKey(p)))p.progress=stamps.get(historyKey(p));
          installedWorks.push(p);
        }
        added.push(p);
      }
      if(s)librarySeries.unshift(s);if(!added.length)return;
      libraryTab=asProject?0:1;activateWork(added[0]);recent.unshift(...added);recentStart=0;
      packages.splice(packageIndex,1);packageIndex=0;operations.delete('install');
      if(route==='install'&&!packages.length)go('library');toast(asProject?'已另存为独立工程':`已安装 ${added.length} 部作品`);
    });
  }
  register('install','导入作品包',()=>{
    const pack=packages[packageIndex];
    const options={parent:'书库',back:parent()};
    if(!pack)return page('导入作品包',`<button class="a-drop" ${on(choosePackage)}>${icon('package-open',32)}<h2>选择作品包</h2><p class="muted">支持同时选择多个 .novelive 文件</p></button>${shareApi()?'':`<div class="line">${btn('预览示例包','book-open',inspectExample)}<span class="muted">查看新作、更新和版本对照</span></div>`}`,options);
    const count=pack.works.filter(e=>e.relation==='new'||e.approved).length;
    const selected=pack.works.filter(e=>e.relation==='new'||e.approved);
    const start=()=>installPackage(pack),transfer=transferUi('install',start);
    const aside=transfer||`${tabs(['安装到书库','另存独立工程'],installMode,i=>{installMode=i;render()})}${installMode?`${destinationField('工程位置',installFolder,v=>installFolder=v)}<p class="muted">以完整目录创建新工程，不会修改原工程或安装版。</p>`:`<div class="spread">将安装<b>${count} 部作品</b></div><div class="spread">可游玩<b>${total(selected,e=>e.work.playableCount)} 章</b></div><p class="muted">新作品自动加入书库。只更新已勾选的作品，保留存档。</p>`}${btn(installMode?'导入为工程':'安装作品包','download',count||installMode?start:null,'primary')}`;
    return page('导入作品包',packageCss+`<div class="a-split"><div class="a-package stack">${head('包内作品',transfer?'':btn('重新选择','folder-open',choosePackage,'sm'))}<div class="card">${packages.map((p,i)=>`<button class="row ${i===packageIndex?'selected':''}" ${transfer?'disabled':on(()=>{packageIndex=i;render()})}>${icon('package')}<b class="a-break grow">${h(p.packagePath.split(/[\\/]/).pop())}</b>${status(`${p.works.length} 部作品`)}</button>`).join('')}<fieldset style="margin:0;border:0;padding:0;min-width:0" ${transfer?'disabled':''}>${pack.works.map(packagePreview).join('')}</fieldset></div></div><aside class="card stack a-aside"><h2>导入方式</h2>${aside}</aside></div>`,options);
  },{nav:'library'});

  let range=0,includeSource=false,exportOrigin,manifest,exportRoot='文稿 / 导出',manifestFailure=null,exportRequest;
  function localManifest(p){
    const s=seriesFor(p);
    const selected=s.volumes.filter(v=>range===2||v.volumeId===p.volumeId).map(v=>({volumeId:v.volumeId,title:v.name,works:v.works.filter(w=>(range||w===p)&&chapterTotal(w)>0).map(w=>workManifest(w,includeSource))})).filter(v=>v.works.length);
    const warnings=[];
    for(const w of selected.flatMap(v=>v.works))for(const c of w.chapters)for(const [key,label] of [['placeholderIds','占位图'],['missingRefs','缺失素材'],['staleRefs','过期素材']])if(c[key].length)warnings.push({workId:w.workId,chapterId:c.chapterId,message:`${w.title} · 第 ${c.order} 章 · ${label} ${c[key].length} 张`});
    return {manifestId:id(),seriesId:s.seriesId,volumes:selected,warnings};
  }
  function refreshManifest(){
    const p=currentWork(),request=exportRequest=id();manifestFailure=null;operations.delete('export');
    if(!shareApi()){manifest=localManifest(p);return}
    manifest=null;
    const scope=range===2?{level:'series'}:range===1?{level:'volume',volumeId:p.volumeId}:{level:'work',volumeId:p.volumeId,workId:p.workId};
    shareApi().call({operation:'previewExport',scope,projectRoot:p.projectRoot,includeSource}).then(response=>{
      if(request!==exportRequest)return;
      if(response.ok)manifest=response.result;else manifestFailure=response.error.message||'无法预览导出内容';repaint('export');
    },error=>{if(request===exportRequest){manifestFailure=error.message;repaint('export')}});
  }
  function bundle(p){
    return `<div class="stack a-compact"><div class="line">${tile(p.coverRef,'cover a-small')}<div class="stack a-compact grow"><h3>${h(p.title)}</h3><span class="muted">${p.playableCount} 章可游玩 · 共 ${p.chapterCount} 章</span></div>${status(`版本 ${p.version}`)}</div>${['playable','directory_only'].map(content=>{
      const list=p.chapters.filter(c=>c.content===content);
      return list.length?`<details><summary>${icon('chevron-right',14)}<span class="grow">${content==='playable'?'含正文':'仅目录'}</span>${status(`${list.length} 章`)}</summary><div class="a-index">${list.map(c=>`<div class="spread"><span>第 ${c.order} 章　${h(c.title)}</span>${status(c.content==='playable'?'含正文':'未发布')}</div>`).join('')}</div></details>`:'';
    }).join('')}</div>`;
  }
  function sample(p){
    const rows=p.chapters.filter((c,i,all)=>i===0||c.content!==all[i-1].content||i===all.length-1);
    return `<div class="a-player-sample"><div class="line">${tile(p.coverRef,'cover')}<div class="stack grow a-compact"><h3>${h(p.title)}</h3><span class="muted">${p.playableCount} 章可游玩 · 共 ${p.chapterCount} 章</span><span class="line">${meter(p.playableCount,p.chapterCount)}</span></div></div><div class="a-sample-rows stack a-compact">${rows.map(c=>`<div class="spread"><span>第 ${c.order} 章 ${h(c.title)}</span>${status(c.content==='playable'?'可游玩':'未发布')}</div>`).join('')}</div></div>`;
  }
  register('export','导出与分享',()=>{
    const p=currentWork();
    const options=trail.at(-1)?.id==='library'?{parent:'书库',back:'library'}:{parent:'制作台',back:'studio'};
    if(p.installed)return page('导出与分享','<p>导入的作品只支持游玩。</p>',{parent:'书库',back:'library'});
    if(exportOrigin!==trail.at(-1)||!exportRequest){exportOrigin=trail.at(-1);range=0;includeSource=false;refreshManifest()}
    if(!manifest)return page('导出与分享',manifestFailure?`${h(manifestFailure)}${btn('重新检查','rotate-cw',()=>{refreshManifest();render()})}`:'正在检查导出内容…',options);
    const entries=manifest.volumes.flatMap(v=>v.works),playable=total(entries,e=>e.playableCount),count=total(entries,e=>e.chapterCount);
    const adopted=[...new Map(entries.flatMap(e=>e.adoptedAssets).map(a=>[JSON.stringify([a.assetId,a.image,a.revision]),a])).values()];
    const save=()=>{
      if(!count)return toast('所选范围内没有参与改编的章节');
      if(!exportRoot.trim())return toast('请选择导出位置');
      const name=[p.name,volumeFor(p).name,seriesFor(p).name][range];
      const destination=`${exportRoot}/${name}.novelive`;
      runTransfer('export',{operation:'export',manifestId:manifest.manifestId,destination},{files:adopted.length?adopted:[{bytes:0}],receipt:{works:entries}});
    };
    const job=operations.get('export');
    const transfer=transferUi('export',save);
    const sourceEntries=entries.flatMap(e=>e.sourceEntries);
    const warnings=manifest.warnings;
    const checks=warnings.length?warnings.map(w=>`<button class="row" ${on(()=>openBook(findWork(w.workId),'studio',findWork(w.workId).chapters.find(c=>c.chapterId===w.chapterId)))}>${icon('circle-alert')}${h(w.message)}${icon('chevron-right')}</button>`).join(''):`<div class="line">${icon('circle-check',20)}<b class="grow">导出检查通过</b><span class="muted">无占位、缺失或过期素材</span></div>`;
    const change=()=>{refreshManifest();render()};
    const result=job?.phase==='done'?`<div class="stack"><b class="a-complete">${shareApi()?'导出完成':'预览完成，未写入磁盘'}</b>${job.result.works.map(w=>`<span>${h(w.title)} · 版本 ${w.version}</span>`).join('')}${btn('重新导出','rotate-cw',change)}</div>`:'';
    const controls=transfer||result||`<div class="stack"><b>导出范围</b>${tabs(['本作','整卷','整个系列'],range,i=>{range=i;change()})}</div><label class="line"><input type="checkbox" ${includeSource?'checked':''} ${on(e=>{includeSource=e.target.checked;change()},'change')}>包含原文</label><p class="muted">${includeSource?'仅附已发布章节中可分享的原文和插图。':'只包含游玩所需的剧本和素材。'}</p>${destinationField('导出位置',exportRoot,path=>exportRoot=path)}<div class="spread a-divider">可游玩<span>${playable} / ${count} 章</span></div>${btn('导出作品包','download',save,'primary')}`;
    return page('导出与分享',packageCss+`<div class="a-split"><div class="stack a-package"><section class="card">${checks}</section><section class="card stack a-pad">${head('作品包内容',status(`${entries.length} 部作品 · ${count} 章`))}${manifest.volumes.map(v=>`<section class="stack"><b class="a-volume muted">${h(v.title)}</b>${v.works.map(bundle).join('')}</section>`).join('')}<div class="stack a-divider"><h3>画面素材</h3>${assets(statsFor(adopted))}</div>${includeSource?`<p class="muted">${sourceEntries.filter(e=>e.kind==='正文').length} 章原文 · ${sourceEntries.filter(e=>e.kind==='插图').length} 张原作插图</p>`:''}</section><section class="card stack a-pad"><h2>玩家看到的样子</h2>${entries.map(sample).join('')}</section></div><aside class="card stack a-aside a-options"><h2>导出选项</h2>${controls}</aside></div>`,options);
  },{nav:'studio'});
})();
