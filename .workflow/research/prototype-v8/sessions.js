// K2: Focus is message context, never session identity. Mainline and dock share the same record.
const threads=new Map();
let activeSession,chatReturn,sessionPicker=false,chatPreview;
const canChat=()=>!state.empty&&!currentWork().installed&&!route.startsWith('welcome')&&route!=='styles'&&route!=='style-detail';
const currentChapter=()=>volumes[state.volume]?.chapters[state.chapter];
function focusFor(context,focus={}){
  const w=currentWork(),c=currentChapter(),sc=c?.sceneData[state.scene];
  const target=focus.id?focus:route==='bible'?{kind:'character',id:characters[state.character??0][1]}:
    route==='script'&&sc?{kind:'scene',id:sc.sceneId,sceneId:sc.sceneId,chapterId:c.chapterId}:
    {kind:'custom',id:w.workId};
  return {workId:w.workId,volumeId:w.volumeId,objectRevision:w.revision,contentRef:w.styleRef,label:context||target.label||w.name,...target};
}
function sessionAnchor(role,focus){
  if(role===0)return ['work',focus.workId];
  if(role===1)return ['paragraph','volume'].includes(focus.kind)?['volume',focus.volumeId]:['bible',focus.workId];
  if(role>=5){
    if(['character','location','cg','style'].includes(focus.kind))return [focus.kind,focus.id];
    if(focus.characterId)return ['character',focus.characterId];
    if(focus.locationId)return ['location',focus.locationId];
    if(focus.assetId){
      const dep=currentWork().chapters.flatMap(c=>c.dependencies).find(d=>d.assetId===focus.assetId);
      if(dep?.characterId)return ['character',dep.characterId];
      if(dep?.locationId)return ['location',dep.locationId];
      return ['cg',focus.assetId];
    }
  }
  const chapterId=focus.chapterId||currentChapter()?.chapterId;
  if(chapterId)return ['chapter',chapterId];
  return role>=5?['style',focus.workId]:null;
}
function sessionFor(role,focus,activity={}){
  const anchor=sessionAnchor(role,focus);if(!anchor)return;
  const [anchorKind,anchorId]=anchor,workId=focus.workId;
  const key=JSON.stringify([workId,role,anchorKind,anchorId]);
  if(!threads.has(key)){
    const chapter=currentWork().chapters.find(c=>c.chapterId===anchorId);
    const title=anchorKind==='work'?'制作主线':chapter?.name||focus.label;
    const source=currentWork().workflow.activities.find(a=>a.role===role&&(anchorKind==='work'||a.chapterId===anchorId));
    const sessionId=activity.sessionId||source?.sessionId||uid();
    threads.set(key,{workId,role,anchorKind,anchorId,sessionId,title,status:'idle',messages:[],draft:'',attachments:[],focus,updatedAt:Date.now()});
  }
  return threads.get(key);
}
function mainline(){return sessionFor(0,focusFor(work))}
function openActivity(a){
  const c=currentWork().chapters.find(c=>c.chapterId===a.chapterId);
  const context=c?`${c.name} · ${a.action||a.title}`:a.action||work;
  const focus=a.stage?{kind:'volume',id:currentWork().volumeId}:a.assetId?{kind:'asset',id:a.assetId,assetId:a.assetId,chapterId:a.chapterId}:c?{kind:'chapter',id:c.chapterId,chapterId:c.chapterId}:undefined;
  openChat({role:a.role,context,focus,activity:a});
}
function closeChat(){
  const panel=$('#chat');panel.hidden=true;panel.classList.remove('max');sessionPicker=false;chatPreview=null;
}
function updateChatFrame(){
  const preview=$('#chat.max .chat-frame');if(!preview)return;
  const {art:background,speaker,text}=screens.get(route).frame();
  preview.innerHTML=`${tile(background,'scene','当前画面')}<div class="stack grow"><b>${h(speaker||'旁白')}</b><p>${h(text)}</p></div>`;
}
function reopenChat(){if(chatReturn&&currentWork().workId===chatReturn.workId)openChat({session:chatReturn})}
function openChat({role=0,context,focus,activity,session}={}){
  if(!canChat())return;
  const target=focusFor(context,focus),s=session||sessionFor(role,target,activity);
  if(!s){toast('请先选择章节');return}
  if(!session&&!s.draft&&!s.attachments.length&&!s.focus?.citations?.length)s.focus=target;
  s.activity=activity||s.activity;
  activeSession=s;sessionPicker=false;chatPreview=null;
  $('#chat').hidden=false;$('#notifications').hidden=true;
  drawChat();
}
function setDraft(s,text){
  s.draft=text;
  const dock=$('.studio-dock input');if(s.role===0&&s.workId===state.workId&&dock)dock.value=text;
}
function attachImages(s,files){
  for(const file of files)if(file.type.startsWith('image/'))s.attachments.push({name:file.name,mimeType:file.type,url:URL.createObjectURL(file)});
  if(s===activeSession)drawChat();
}
function sendChat(s){
  const text=s.draft.trim();if(!text&&!s.attachments.length&&!s.focus?.citations?.length)return;
  const mention=roles.findIndex(name=>text.includes('@'+name));
  const receiver=mention<0?s:sessionFor(mention,s.focus||focusFor(work));
  if(!receiver){toast('请先选择章节');return}
  const entry={entryId:uid(),sessionId:receiver.sessionId,kind:'message',actor:'user',focus:structuredClone(s.focus),text,attachments:s.attachments,createdAt:Date.now()};
  receiver.messages.push(entry);receiver.updatedAt=entry.createdAt;
  const mode=receiver.status==='running'?'follow_up':'auto';
  if(mode==='auto')receiver.executionId=uid();
  receiver.status='running';receiver.tail=entry;
  if(receiver!==s&&!receiver.draft&&!receiver.attachments.length)receiver.focus=entry.focus;
  if(s.focus?.citations?.length)s.focus={...s.focus,citations:[]};
  setDraft(s,'');s.attachments=[];activeSession=receiver;
  drawChat();
  window.dispatchEvent(new CustomEvent('session.send',{detail:{workId:receiver.workId,sessionId:receiver.sessionId,executionId:receiver.executionId,mode,entry}}));
}
function interrupt(s){
  s.status='interrupted';s.interruptedExecutionId=s.executionId;delete s.executionId;
  window.dispatchEvent(new CustomEvent('session.abort',{detail:{workId:s.workId,sessionId:s.sessionId,executionId:s.interruptedExecutionId}}));drawChat();
}
function retrySession(s){
  s.status='running';s.executionId=uid();drawChat();
  window.dispatchEvent(new CustomEvent('session.retry',{detail:{workId:s.workId,sessionId:s.sessionId,executionId:s.executionId,tailEntryId:s.tail?.entryId,interruptedExecutionId:s.interruptedExecutionId}}));
}
window.addEventListener('session.delta',({detail:d})=>{
  const s=[...threads.values()].find(t=>t.workId===d.workId&&t.sessionId===d.sessionId);
  if(!s||s.status==='interrupted'||d.executionId&&d.executionId!==s.executionId)return;
  if(d.entry&&!s.messages.some(m=>m.entryId===d.entry.entryId))s.messages.push(d.entry);
  if(d.status)s.status=d.status;
  if(d.status==='error')s.interruptedExecutionId=s.executionId;
  if(s===activeSession&&!$('#chat').hidden)drawChat();
});
function receiptCard(ref){
  const item=itemByRef(ref);if(!item)return '';
  const labels={executed:'已执行',approved:'已受理',partial:'部分交付',stale:'提案已变更',rejected:'已拒绝'};
  const receipt=item.receipt;
  const result=receipt?`<p class="muted">${labels[receipt.status]||'处理中'} · ${receipt.writes.length} 项写入 · ${receipt.remainingItemIds.length} 项待确认</p>`:'';
  function resolve(decision){
    const w=currentWork(),c=w.chapters.find(c=>c.chapterId===item.chapterId);
    if(!c||c.revision!==ref.revision)return toast('本章已更新，请重新核对范围');
    const result=decisionReceipt(ref,{decision,selection:{chapterId:item.chapterId},reason:item.feedback},target=>{
      if(decision==='reject'){
        target.status='cancelled';return {status:'rejected',executionIds:[],writes:[]};
      }
      const task={taskId:uid(),executionId:uid(),chapterId:c.chapterId,role:2,status:'queued',action:'重做本章',sessionId:sessionFor(2,focusFor(c.name,{id:c.chapterId,kind:'chapter',chapterId:c.chapterId})).sessionId};
      target.status='running';w.workflow.activities.push(task);w.eligible=true;
      if(!productionQueue.includes(w))productionQueue.push(w);
      return {status:'approved',executionIds:[task.executionId],writes:[]};
    });
    if(result.status==='stale')return toast('这份提案已更新');
    render();drawChat();
  }
  const tools=item.kind==='rework'?`<textarea class="field" rows="2" placeholder="补充意见" ${on(e=>item.feedback=e.target.value,'input')}>${h(item.feedback)}</textarea><div class="line">${btn('同意重做','check',()=>resolve('approve'),'primary sm')}${btn('保留现有成果',null,()=>resolve('reject'),'sm')}</div>`:btn(item.groupId?'比较候选':'查看并处理','chevron-right',()=>openItem(item),'sm');
  return `<div class="card stack chat-decision"><b>${h(item.title)}</b><p>${h(item.detail)}</p>${result}${item.status==='pending'?tools:status(({resolved:'已处理',cancelled:'已取消',superseded:'已替代'})[item.status]||'处理中')}</div>`;
}
function attachmentList(items,removable){
  return !items?.length?'':`<div class="chat-attachments">${items.map((a,i)=>`<span><button ${on(()=>{chatPreview=a;drawChat()})}>${tile(a.url,'chat-thumb',a.name)}</button>${removable?ib('移除图片','x',()=>{URL.revokeObjectURL(a.url);items.splice(i,1);drawChat()}):''}</span>`).join('')}</div>`;
}
function messages(s){
  const history=s.messages.map(m=>{
    if(m.kind==='card')return receiptCard(m);
    if(m.kind==='tool')return `<p class="muted">${icon('check',14)} ${h(m.displaySummary)}</p>`;
    const author=m.actor==='user';
    return `<div class="${author?'mine':''}">${m.focus?.label?`<small>${h(m.focus.label)}</small>`:''}${h(m.text||m.displaySummary)}${attachmentList(m.attachments,false)}</div>`;
  }).join('');
  const activity=s.activity?`<div class="muted">${h(s.activity.action)}</div>`:'';
  const tail=s.status==='running'?`<div class="spread">${status('已发送 · 等待回复')}${btn('停止','circle-stop',()=>interrupt(s),'sm')}</div>`:
    ['interrupted','error'].includes(s.status)?`<div class="spread">${status(s.status==='error'?'出错':'已中断')}${btn('重试','rotate-ccw',()=>retrySession(s),'sm')}</div>`:'';
  return `${activity}${history||`<p>${s.role===0?'想改哪里？告诉我，我会和对应的成员一起处理。':'想怎么调整？'}</p>`}${tail}`;
}
function sessionList(){
  const w=currentWork();
  for(const a of w.workflow.activities){
    const c=w.chapters.find(c=>c.chapterId===a.chapterId);
    const f=focusFor(a.action||c?.name||work,a.stage?{kind:'volume',id:w.volumeId}:c?{kind:'chapter',id:c.chapterId,chapterId:c.chapterId}:{});
    const s=sessionFor(a.role,f,a);if(s)s.activity=a;
  }
  return [...threads.values()].filter(t=>t.workId===w.workId).sort((a,b)=>b.updatedAt-a.updatedAt).map(t=>`<button class="row ${t===activeSession?'selected':''}" ${on(()=>openChat({session:t}))}>${av(t.role)}<span class="grow"><b>${roles[t.role]}</b><br><span class="muted">${h(t.title)}</span></span>${status(({running:'等待回复',interrupted:'已中断',error:'出错',done:'已交付'})[t.status]||'')}</button>`).join('');
}
function drawChat(){
  const panel=$('#chat'),s=activeSession;
  const toggle=()=>{panel.classList.toggle('max');drawChat()};
  const max=panel.classList.contains('max');
  panel.innerHTML=fragment('chat',()=>{
    const header=`<header class="line">${av(s.role,32)}<h3 class="grow">${roles[s.role]}</h3>${ib('切换会话','list',()=>{sessionPicker=!sessionPicker;drawChat()})}${ib('这个成员的设置','settings',()=>{chatReturn=s;state.role=s.role;go('settings')})}${ib(max?'还原':'最大化',max?'minimize-2':'maximize-2',toggle)}${ib('关闭对话','x',closeChat)}</header>`;
    if(chatPreview)return header+`<button class="chat-preview" ${on(()=>{chatPreview=null;drawChat()})}><img alt="${h(chatPreview.name)}" src="${h(chatPreview.url)}"></button>`;
    if(sessionPicker)return header+`<div class="scroll grow">${sessionList()}</div>`;
    const chip=s.focus?`<div class="line context muted"><span class="grow cut" title="${h(s.focus.label)}">${h(s.focus.label.split('「')[0].replace(/ · $/,''))}</span>${ib('移除定位','x',()=>{s.focus=null;drawChat()})}</div>`:'';
    return header+`${screens.get(route).frame?'<div class="chat-frame line"></div>':''}<div class="messages scroll grow">${messages(s)}</div>
      <div class="composer card ${s.expanded?'expanded':''}">${chip}${attachmentList(s.attachments,true)}
      <input type="file" hidden multiple accept="image/*" ${on(e=>attachImages(s,e.target.files),'change')}>
      <div class="line compose-line">${ib('添加图片','image-plus',()=>$('#chat input[type=file]').click())}<textarea class="grow" rows="1" placeholder="和${roles[s.role]}说…" ${on(e=>setDraft(s,e.target.value),'input')} ${on(e=>{if(e.clipboardData.files.length){e.preventDefault();attachImages(s,e.clipboardData.files)}},'paste')} ${on(e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendChat(s)}},'keydown')}>${h(s.draft)}</textarea>
      ${ib(s.expanded?'收起输入框':'展开输入框',s.expanded?'minimize-2':'maximize-2',()=>{s.expanded=!s.expanded;drawChat()})}<button class="ib primary" aria-label="发送" ${on(()=>sendChat(s))}>${icon('arrow-up')}</button></div></div>`;
  });
  updateChatFrame();const stream=$('#chat .messages');if(stream)stream.scrollTop=stream.scrollHeight;
  $('#chat .composer textarea')?.focus();measureScroll();
}

// K8: delivery state is independent of the work item's claim and resolution.
function notifications(){
  const pop=$('#notifications'),bell=$('#bell');if(!pop.hidden){pop.hidden=true;return}
  const groups=Map.groupBy(state.empty?[]:alerts.filter(a=>findWork(a.workId)),a=>a.workId);
  const states={resolved:'已处理',cancelled:'已取消',superseded:'已替代',running:'处理中'};
  const statusOf=n=>['superseded','cancelled','resolved'].includes(n.status)?n.status:itemByRef(n)?.status||n.status;
  function visit(n){
    n.read=true;pop.hidden=true;
    const target=itemByRef(n);
    if(target?.status==='pending'&&statusOf(n)==='pending')return openItem(target);
    const w=findWork(n.workId);activateWork(w,n.chapterId);
    if(n.type==='chapterReady'){
      const chapter=w.chapters.find(c=>c.chapterId===n.chapterId);
      if(!chapter||!included(chapter)||!chapter.publication.playable){go('studio');toast('这章已不在可玩目录中');return}
      state.playFrom={chapterId:n.chapterId};go('player');
    }
    else go('studio');
  }
  const row=n=>`<button class="row" ${on(()=>visit(n))}>${av(n.role)}<span class="grow ${n.read?'muted':''}">${h(n.title)}${states[statusOf(n)]?` · ${states[statusOf(n)]}`:''}</span>${status(n.time)}</button>`;
  const group=([id,entries])=>{
    const w=findWork(id),active=entries.filter(n=>statusOf(n)==='pending'),history=entries.filter(n=>statusOf(n)!=='pending');
    const count=pending(id).length;
    return `<section class="notice-group"><div class="line">${tile(w.image,'cover')}<b class="grow">${h(w.name)}</b>${count?status(`${count} 项待确认`,'alert'):''}</div>${active.map(row).join('')}${history.length?`<details><summary class="muted">${icon('chevron-right',14)}已处理与变更 · ${history.length}</summary>${history.map(row).join('')}</details>`:''}</section>`;
  };
  pop.style.left=`${$('.sidebar').getBoundingClientRect().right+8}px`;pop.style.top=`${bell.getBoundingClientRect().top}px`;
  pop.innerHTML=fragment('notice',()=>`<div class="spread"><h2>通知</h2>${ib('关闭','x',()=>pop.hidden=true)}</div><div class="scroll">${[...groups].map(group).join('')||'<p class="muted">暂无通知</p>'}</div>${btn('全部标为已读','check-check',()=>{for(const entries of groups.values())for(const n of entries)n.read=true;bell.classList.remove('unread');pop.hidden=true},'ghost')}`);
  pop.hidden=false;measureScroll();
}
