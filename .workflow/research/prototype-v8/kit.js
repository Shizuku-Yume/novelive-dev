/* Classic scripts work on file://. Add a screens/*.js script before start() and call
   register(id,label,()=>html,{nav,full,escape,mount}). Use go(id), back(fallback),
   render() (local state changes), on(event=>..., 'click') inside HTML attributes.
   t1({title,parent,back,actions,body}), t2({title,context,back,tabs,actions,rail,body})
   take HTML fragments except title/context/parent. pane(html,width,classes) omits width
   for the main pane. btn(label,icon,fn,classes), ib(label,icon,fn), tabs(labels,i,fn),
   search(count,fn), tile(artName,type,alt,actions), kv(label,valueHTML), status(word).
   chapterNav({volume,volumeName,chapters,current,scene,select,filter,extra,actions,detail});
   openChat({role,context,focus}) takes structured object IDs. See sessions.js. */
'use strict';
const $ = selector=>document.querySelector(selector);
const h = value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const params = new URLSearchParams(location.search), root = document.documentElement;
const screens = new Map(), trail = [];
let route, timer, scope = 'page';
const handlers = {page:[],chat:[],notice:[],dev:[]};
function fragment(key,fn){
  const old=scope; scope=key; handlers[key]=[];
  try {return fn()} finally {scope=old}
}
function on(fn,type='click'){
  return `on${type}="event.stopPropagation();handlers.${scope}[${handlers[scope].push(fn)-1}](event)"`;
}
function icon(name,size=16){
  if(!icons[name]) throw Error(`缺少图标：${name}`);
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${icons[name]}</svg>`;
}
const btn=(label,name,fn,classes='')=>`<button class="btn ${classes}" ${fn?on(fn):'disabled'}>${name?icon(name):''}${h(label)}</button>`;
const ib=(label,name,fn)=>`<button class="ib" title="${h(label)}" aria-label="${h(label)}" ${fn?on(fn):'disabled'}>${icon(name)}</button>`;
const tabs=(labels,i,fn)=>`<div class="tabs" role="tablist">${labels.map((s,j)=>`<button role="tab" aria-selected="${i===j}" ${on(()=>fn(j))}>${s}</button>`).join('')}</div>`;
function bibleTabs(){
  const routes=['bible','bible-places','bible-gallery','bible-style','bible-world','bible-source','bible-pending'];
  return tabs(['角色','地点','插图','画风','世界与术语','原文','待确认'],routes.indexOf(route),i=>go(routes[i]));
}
const tile=(name,type,alt='',actions='')=>`<span class="tile ${type}"><img alt="${h(alt)}" src="${h(art(name))}">${actions?`<span class="tile-actions">${actions}</span>`:''}</span>`;
const av=(i,size=24)=>`<span class="avatar" style="--tw:${size}px"><img alt="${roles[i]}" src="../crew-personas/J/role${i}.webp"></span>`;
const kv=(label,value)=>`<div class="kv"><span>${h(label)}</span><div>${value}</div></div>`;
const status=(word,tone='')=>`<span class="status ${tone||(['待确认','需要处理','出错'].includes(word)?'alert':word==='已发布'?'done':'')}">${h(word)}</span>`;
function workStatus(word){
  if(!['制作中','排队中','已停止','待确认','已完成'].includes(word))throw Error('未知作品状态：'+word);
  return status(word,word==='已完成'?'done':'');
}
function brand(size=22){return `<div class="brand" style="--mark:${size}px">${['light','dark'].map(t=>`<img alt="" class="brand-mark-${t}" height="${size}" width="${size}" src="../../../packages/ui/src/shell/brand/novelive-mark${t==='light'?'':'-dark'}.svg">`).join('')}NOVELIVE</div>`}
function toast(text){clearTimeout(timer);$('#toast').textContent=text;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,2200)}
function search(count,fn){
  if(count<20)return '';
  function toggle(e){
    const box=e.currentTarget.closest('.search'), open=box.classList.toggle('open');
    for(const el of box.children)el.hidden=!el.hidden;
    const field=box.querySelector('input');
    if(open)field.focus();else{field.value='';fn('')}
  }
  return `<div class="search">${ib('搜索','search',toggle)}<span hidden>${icon('search')}</span><input hidden placeholder="搜索" aria-label="搜索" ${on(e=>fn(e.target.value),'input')}><button hidden class="ib" aria-label="关闭搜索" ${on(toggle)}>${icon('x')}</button></div>`;
}
const pane=(html,width,classes='')=>`<section class="pane ${width?'':'main-pane'} ${classes}" ${width?`style="--pane-width:${width}px"`:''}>${html}</section>`;
const t1=o=>`<div class="standard"><header>${o.parent?`<button class="back" ${on(()=>go(o.back))}>${icon('chevron-left',14)}${h(o.parent)}</button>`:''}<div class="line"><h1 class="grow">${h(o.title)}</h1>${o.actions||''}</div></header><div class="scroll">${o.body}</div></div>`;
const t2=o=>`<div class="workbench"><header class="compact-head">${o.back&&!route.startsWith('bible')?ib('返回','chevron-left',()=>back(o.back)):''}<h1>${h(o.title)}</h1>${o.context?`<span class="context muted cut">${h(o.context)}</span>`:''}<span class="grow"></span>${o.tabs||''}${o.actions||''}</header>${o.rail||''}<div class="panel">${o.body}</div></div>`;
function chapterNav({volume=state.volume,volumeName=volumes[volume]?.name,chapters=volumes[volume].chapters,current=state.chapter,scene=state.scene,select,filter=()=>true,extra=()=>'',actions=()=>'',detail=()=>'',statusFor=c=>c.status}={}){
  const rows=chapters.map((c,i)=>{
    if(!filter(c,i))return '';
    const tools=actions(c,i);
    return `<div class="chapter-entry"><div class="line hover-row">
      <button class="chapter-row ${i===current?'selected':''}" ${on(()=>select(i,0))}><span class="num">${String(i+1).padStart(2,'0')}</span><span class="grow cut">${h(c.name)}</span>${extra(c,i)}${status(c.referenceOnly?'仅参考':statusFor(c,i))}</button>
      ${tools?`<span class="row-actions">${tools}</span>`:''}</div>
      ${i===current?`${detail(c,i)}<div class="chapter-scenes">${c.scenes.map((s,j)=>`<button class="nav ${j===scene?'selected':''}" ${on(()=>select(i,j))}>${icon('clapperboard',14)}第 ${j+1} 场 · ${h(s)}</button>`).join('')}</div>`:''}</div>`;
  }).join('');
  return `<div class="chapter-nav"><h3>第 ${volume+1} 卷 · ${h(volumeName)}</h3>${rows||'<p class="muted">没有符合条件的章节</p>'}</div>`;
}
const shellCopy=[
  ['书库','画风库','用量','设置','当前作品','制作台','设定集','剧本','试玩','空闲','制作中','没有排队的作品','通知','亮色','暗色','跟随系统','最小化','最大化','关闭','制作队列','最近打开','卷','章'],
  ['書庫','畫風庫','用量','設定','目前作品','製作台','設定集','劇本','試玩','閒置','製作中','沒有排隊的作品','通知','亮色','暗色','跟隨系統','最小化','最大化','關閉','製作佇列','最近開啟','卷','章'],
  ['Library','Style library','Usage','Settings','Current work','Studio','Story bible','Script','Preview','Idle','In production','No titles in queue','Notifications','Light','Dark','System','Minimize','Maximize','Close','Production queue','Recent','Vol.','Ch.'],
  ['ライブラリ','画風ライブラリ','使用量','設定','現在の作品','制作室','設定集','脚本','試遊','待機中','制作中','待機中の作品なし','通知','ライト','ダーク','システム','最小化','最大化','閉じる','制作キュー','最近開いた作品','巻','章']
];
let mode=params.get('theme')||'light',idleOpen=false;
const system=matchMedia('(prefers-color-scheme: dark)');
function theme(next){mode=next;root.dataset.theme=mode==='system'?(system.matches?'dark':'light'):mode;document.querySelectorAll('.sidebar .tabs button').forEach((b,i)=>b.setAttribute('aria-selected',['light','dark','system'][i]===mode))}
system.onchange=()=>theme(mode);
function sidebar(){
  const t=shellCopy[state.locale], active=screens.get(route).nav||route;
  const nav=(id,label,name)=>`<button class="nav ${active===id?'selected':''}" ${on(()=>go(id))}>${icon(name,18)}${label}</button>`;
  const w=currentWork(),occupant=!state.empty&&slotWork();
  const members=w.workflow.activities.filter(a=>['running','interrupted','error','queued','waiting_confirm','checking'].includes(a.status));
  const idle=roles.map((_,role)=>({role,status:'idle'})).filter(a=>!members.some(b=>b.role===a.role));
  const member=a=>{
    const c=w.chapters.find(c=>c.chapterId===a.chapterId);
    const action=({idle:t[9],interrupted:'已中断',error:'出错',queued:'排队中'})[a.status]||a.action;
    const description=c?`第 ${w.chapters.indexOf(c)+1} 章 · ${a.status==='running'&&a.title?a.title:action}`:action;
    return `<button class="nav" ${on(()=>openActivity(a))}>${av(a.role)}${roles[a.role]}<span class="grow"></span>${status(description,a.status==='error'?'alert':'')}</button>`;
  };
  const bell=state.configured;
  const progress=!state.empty&&!w.installed&&chapterProgress(w);
  return `<aside class="sidebar"><div class="spread">${brand()}${bell?`<button class="ib ${!state.empty&&alerts.some(a=>!a.read)?'unread':''}" id="bell" aria-label="${t[12]}" title="${t[12]}" ${on(notifications)}>${icon('bell',18)}</button>`:''}</div>
    <nav>${nav(state.empty?'library-empty':'library',t[0],'library')}${nav('styles',t[1],'palette')}${nav('usage',t[2],'chart-column')}${nav('settings',t[3],'settings')}</nav>
    ${state.empty||w.installed?'':`<div class="section-label">${t[['library','styles','settings','usage'].includes(active)?20:4]}</div>
    <div><button class="nav work" ${on(()=>go('studio'))}>${tile(w.image,'cover')}<span class="grow"><b class="cut">${h(w.name)}</b><small>${h(volumes[state.volume].name)} · ${progress.published} / ${progress.total} ${t[22]}</small></span>${icon('chevron-right',14)}</button>
    ${nav('studio',t[5],'clapperboard')}</div>
    <div class="members scroll">${members.map(member).join('')}${idle.length?`<button class="nav" ${on(()=>{idleOpen=!idleOpen;render()})}>${icon(idleOpen?'chevron-up':'chevron-down',14)}${t[9]} · ${idle.length}</button>`:''}${idleOpen?idle.map(member).join(''):''}</div>
    <nav>${nav('bible',t[6],'book-open-text')}${nav('script',t[7],'notebook-pen')}${nav('player',t[8],'circle-play')}</nav>`}
    <button class="queue line card" title="${t[19]}" ${on(()=>go('queue'))}>${icon(occupant?'list-video':'moon',18)}<span class="grow"><b>${t[occupant?10:9]}</b><small class="cut">${occupant?h(occupant.name):t[11]}</small></span>${icon('chevron-right',14)}</button>
    ${tabs(['sun','moon','contrast'].map((n,i)=>`<span title="${t[13+i]}" aria-label="${t[13+i]}">${icon(n)}</span>`),['light','dark','system'].indexOf(mode),i=>theme(['light','dark','system'][i]))}</aside>`;
}
function register(id,label,view,options={}){screens.set(id,{label,view,...options})}
function openModelSetup(returnToImport=true){
  state.returnToImport=returnToImport;
  go('settings-models');
}
function go(id,{replace=false}={}){
  if(!screens.has(id))return toast('此页面不在本次预览中');
  if(!replace&&route!==id)trail.push({id:route,source:renderedSource,offsets:[...document.querySelectorAll('#root .scroll,#root .pane')].map(el=>el.scrollTop)});
  navigate(id);
}
function back(fallback='studio'){
  const prev=trail.pop(),source=prev?.source;
  if(source&&source.w!==currentWork()&&(source.w.installed?installedWorks.includes(source.w):findWork(source.w.workId)===source.w)){
    activateWork(source.w,source.chapterId);
    state.scene=Math.max(0,currentChapter()?.sceneData.findIndex(s=>s.sceneId===source.sceneId)??0);
  }
  navigate(prev?.id||fallback);
  if(prev)document.querySelectorAll('#root .scroll,#root .pane').forEach((el,i)=>el.scrollTop=prev.offsets[i]||0);
}
function navigate(id){
  if(route==='settings-models'&&id!==route)state.returnToImport=false;
  closeChat();$('#notifications').hidden=true;route=id;
  if(location.hash!=='#'+id)history.replaceState(null,'','#'+id);
  if(id==='library-empty')state.empty=true;
  if(['studio','library','asset-error','redraw-candidates','bible','player'].includes(id))state.empty=false;
  render();
}
function fade(el){
  el.style.setProperty('--fade-top',el.scrollTop>1?'16px':'0px');
  el.style.setProperty('--fade-bottom',el.scrollTop+el.clientHeight<el.scrollHeight-1?'16px':'0px');
}
const observer=new ResizeObserver(entries=>entries.forEach(e=>fade(e.target)));
function measureScroll(){observer.disconnect();document.querySelectorAll('.pane,.scroll').forEach(el=>observer.observe(el))}
let renderedSource;
function render(){
  const page=screens.get(route),t=shellCopy[state.locale];root.lang=['zh-CN','zh-TW','en','ja'][state.locale];
  $('#root').innerHTML=fragment('page',()=>{
    const html=page.view();
    const bar=`<div class="window-bar">${['minus','square','x'].map((n,i)=>`<button title="${t[16+i]}" aria-label="${t[16+i]}">${icon(n,12)}</button>`).join('')}</div>`;
    return page.full?`${['player','review-play'].includes(route)?'':bar}${html}`:`${bar}<div class="nl-frame-body">${sidebar()}<main>${html}</main></div>`;
  });
  const c=currentChapter();
  renderedSource={w:currentWork(),chapterId:c?.chapterId,sceneId:c?.sceneData[state.scene]?.sceneId};
  if($('#dev select'))$('#dev select').value=route;
  page.mount?.();measureScroll();
}
function start(){
  theme(mode);
  function preview(e){
    const id=e.target.value;e.target.blur();trail.length=0;
    const onboarding=['welcome','welcome-purpose','library-empty'].includes(id);
    if(!onboarding&&(state.empty||route.startsWith('welcome')||currentWork().installed)){
      state.configured=true;state.playOnly=false;activateWork(harborSeries.volumes[0].works[0]);
    }
    if(onboarding){state.configured=false;state.playOnly=false}
    navigate(id);
  }
  if(params.get('shot')!=='1')$('#dev').innerHTML=fragment('dev',()=>`<select class="field" aria-label="切换预览" ${on(preview,'change')}>${[...screens].map(([id,s])=>`<option value="${id}">${h(s.label)}</option>`).join('')}</select>${ib('切换主题','contrast',()=>theme(root.dataset.theme==='light'?'dark':'light'))}`);
  const load=()=>{
    const id=screens.has(location.hash.slice(1))?location.hash.slice(1):'welcome';
    if(!route&&['welcome','welcome-purpose','library-empty'].includes(id))state.configured=false;
    navigate(id);
  };
  window.addEventListener('hashchange',load);load();
}
document.addEventListener('scroll',e=>{if(e.target.matches?.('.scroll,.pane'))fade(e.target)},true);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#notifications,#bell'))$('#notifications').hidden=true});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(!$('#notifications').hidden){$('#notifications').hidden=true;e.stopImmediatePropagation();e.preventDefault()}
    else if(!$('#chat').hidden){closeChat();e.stopImmediatePropagation();e.preventDefault()}
    else if($('.stage'))return;
    else if($('.search.open'))$('.search.open button:last-child').click();
    else if(screens.get(route).escape)screens.get(route).escape();
    else if(trail.length)back();
    else $('.compact-head .ib[aria-label="返回"],.standard .back')?.click();
  }
  if(e.ctrlKey||e.metaKey){
    const key=e.key.toLowerCase();
    if(['f','k'].includes(key)){e.preventDefault();$('.search:not(.open) button')?.click();$('.search.open input')?.focus()}
    if(key==='j'){
      e.preventDefault();
      if(!$('#chat').hidden)closeChat();
      else if(canChat()){
        if($('.stage'))$('.pl-top [aria-label="问制作组"],.pl-top [aria-label="跟制片说"]')?.click();
        else openChat();
      }
    }
  }
},true);
