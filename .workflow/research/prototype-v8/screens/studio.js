(()=>{
  const views=new Map();
  const view=()=>{
    const id=currentWork().workId;
    if(!views.has(id))views.set(id,{filter:0,expanded:null});
    return views.get(id);
  };
  const stepNames={pending:'未开始',queued:'排队中',running:'进行中',failed:'出错',done:'已完成',interrupted:'已中断',skipped:'已跳过',waiting:'等待',reused:'已复用'};
  function choose(w){activateWork(w);render()}
  function redraw(c){delete state.redraw;state.redrawChapter=c?.chapterId;if(c)activateWork(currentWork(),c.chapterId);go('redraw')}
  function preview(c){activateWork(currentWork(),c.chapterId);state.playFrom={chapterId:c.chapterId};go('player')}
  function rail(w){
    const steps=w.workflow.stages.filter(s=>(s.title!=='插图'||w.illustrations.length)&&(!w.importReport||s.title!=='主要角色'||w.workflow.requiredParts?.length));
    if(!steps.length)return '';
    return `<div class="flow-rail">${steps.map(s=>{
      if(s.status==='done'&&(s.route!=='player'||w.chapters.find(included)?.publication.playable))return `<button ${on(()=>{if(s.route==='player')preview(w.chapters.find(included));else go(s.route)})}>${icon('circle-check',15)}${h(s.title)}</button>`;
      if(w.workflow.preflight.length)return `<span class="muted">${h(s.title)}</span>`;
      if(s.status==='running')return `<strong class="line">${icon(w.manualStop?'circle-stop':'circle-dot')} ${h(s.title)}</strong>`;
      return `<span class="muted">${h(s.title)}</span>`;
    }).join('<i></i>')}</div>`;
  }
  function volumeList(){
    return `<h3>分卷</h3>${volumes.map((v,i)=>{
      const chapters=v.chapters.filter(c=>!c.referenceOnly),count=chapters.filter(c=>c.publication.published).length;
      const needs=v.works.reduce((sum,w)=>sum+pending(w.workId).length,0);
      const active=i===state.volume;
      return `<button class="volume stack ${active?'selected':''}" ${on(()=>choose(v.works[0]))}><div class="spread"><b>第 ${i+1} 卷 · ${h(v.name)}</b>${needs?status(`${needs} 项待确认`,'alert'):''}</div><div class="line"><span class="track grow"><span style="width:${chapters.length?count/chapters.length*100:0}%"></span></span>${status(`${count} / ${chapters.length} 章`)}</div></button>${active&&v.works.length>1?v.works.map(w=>`<button class="nav ${w===currentWork()?'selected':''}" ${on(()=>choose(w))}>${h(w.name)}</button>`).join(''):''}`;
    }).join('')}`;
  }
  function refreshChain(){render();$('.studio-board .chapter-chain')?.scrollIntoView({block:'nearest'})}
  function retry(w,chapters){
    const failed=chapters.filter(c=>!c.referenceOnly).flatMap(c=>c.steps.filter(s=>s.status==='failed').map(step=>({c,step})));
    for(const {step,c} of failed){
      const assets=pending(w.workId).filter(i=>i.failedAttemptId&&step.itemIds?.includes(i.itemId));
      if(assets.length){
        for(const item of assets)assetFlow.claim({...item},'same');
        continue;
      }
      step.status='queued';step.executionId=uid();
      const activity=w.workflow.activities.find(a=>a.taskId===step.taskId);
      if(activity)Object.assign(activity,step);else w.workflow.activities.push({...step,chapterId:c.chapterId});
      w.eligible=true;
    }
    refreshChain();toast(w.manualStop?'继续制作后重试':'已提交重试');
  }
  function requestRework(w,c){
    const prior=pending(w.workId).find(i=>i.kind==='rework'&&i.chapterId===c.chapterId);
    if(prior)return openChat({session:mainline()});
    const item={workId:w.workId,itemId:uid(),proposalId:uid(),revision:c.revision,chapterId:c.chapterId,role:0,status:'pending',route:'studio',kind:'rework',title:`重做「${c.name}」`,detail:`重写 ${c.scenes.length} 场，重新检查 ${new Set(c.dependencies.map(d=>d.assetId)).size} 张图。新成果交付前保留当前画面。`};
    crewItems.push(item);
    const s=mainline();s.messages.push({kind:'tool',displaySummary:`已核对 ${c.scenes.length} 个场次的素材引用`},{kind:'card',workId:w.workId,itemId:item.itemId,revision:item.revision,proposalId:item.proposalId});
    openChat({role:0,context:item.title,focus:{kind:'chapter',id:c.chapterId,chapterId:c.chapterId,decisionRef:{workId:w.workId,itemId:item.itemId,proposalId:item.proposalId,resultRevision:item.revision}}});
  }
  function chain(w,c){
    const issue=c.steps.some(s=>s.status==='failed');
    return `<section class="chapter-chain stack"><div class="execution-steps">${c.steps.map(s=>`<button class="stack" ${s.executionId?on(()=>openActivity({...s,chapterId:c.chapterId})): 'disabled'}><span class="line">${av(s.role,20)}${h(s.title)}</span>${status(stepNames[s.status]||s.status,s.status==='failed'?'alert':'')}</button>`).join('')}</div>
      ${c.steps.filter(s=>['running','failed','interrupted'].includes(s.status)).map(s=>`<button class="line muted" ${on(()=>openActivity({...s,chapterId:c.chapterId}))}>${icon('message-circle',14)}${h(s.action)}${s.lastResult?' · '+h(s.lastResult):''}</button>`).join('')}
      <div class="line">${issue?btn('重试本章','rotate-ccw',()=>retry(w,[c]),'sm'):''}${btn('重做本章','refresh-cw',()=>requestRework(w,c),'sm')}${btn(c.priority?'取消优先':'优先制作','arrow-up',()=>{c.priority=!c.priority;refreshChain()},'sm')}${btn('重画本章','brush',()=>redraw(c),'ghost sm')}</div></section>`;
  }
  function board(w){
    const needs=pending(w.workId),ui=view(),actions=['已发布','制作中','需要处理','等待'];
    const flagged=c=>needs.some(n=>n.chapterId===c.chapterId||n.refs?.some(r=>r.chapterId===c.chapterId));
    const retryable=w.chapters.filter(c=>!c.referenceOnly&&c.steps.some(s=>s.status==='failed'));
    const activity=c=>{
      const task=w.workflow.activities.find(a=>a.chapterId===c.chapterId&&a.status==='running');
      return `${c.priority?status('优先'):''}${flagged(c)?status('需要处理'):''}<span class="line activity muted">${task?av(task.role)+h(task.action):''}</span>${c.art&&c.status!=='等待'?tile(c.art,'board-thumb'):'<span class="preview-space"></span>'}`;
    };
    const nav=chapterNav({chapters:w.chapters,current:w.chapters.findIndex(c=>c.chapterId===ui.expanded),
      select:(i,j)=>{const c=w.chapters[i];activateWork(w,c.chapterId);ui.expanded=c.chapterId;state.scene=j;refreshChain()},
      filter:c=>!c.referenceOnly&&(!ui.filter||(actions[ui.filter-1]==='需要处理'?flagged(c):c.status===actions[ui.filter-1])),extra:activity,detail:c=>chain(w,c),
      actions:c=>ib('重画本章','brush',()=>redraw(c))+ib(c.publication.playable?'试玩本章':'查看剧本',c.publication.playable?'play':'notebook-pen',()=>{if(c.publication.playable)preview(c);else{activateWork(w,c.chapterId);go('script')}})});
    const preparation=w.workflow.preparation?.kind==='creation'?null:w.workflow.preparation;
    const checks=w.workflow.preflight.map(issue=>`<div class="card spread"><div><h3 class="danger">制作前检查未通过</h3><p>${h(issue.reason)}</p></div>${btn('检查配置','settings',()=>go(issue.route),'primary')}</div>`).join('');
    const revision=w.workflow.activities.find(a=>a.stage&&a.note&&a.status==='queued');
    const notice=revision?`<div class="card spread"><div><h3>已退回资料员</h3><p>${h(revision.note)}</p></div>${btn('继续核对','chevron-right',()=>resumeReview(w,revision))}</div>`:w.importReport&&w.chapters.some(c=>included(c)&&c.publication.sourcePreview)?'<p class="muted">原文预览 · 使用导入的段落演示播放，未调用模型改编。</p>':'';
    const header=checks+notice;
    return `<div class="board-content">${header}${preparation?`<div class="card spread"><div><h3>${h(preparation.title)}</h3><p class="muted">${h(preparation.action)} · ${stepNames[preparation.status]||'待确认'}</p></div>${preparation.status==='waiting_confirm'?btn('去审阅','chevron-right',()=>go(preparation.route),'primary'):av(preparation.role,32)}</div>`:''}
    ${w.resumeRefs.length?`<div class="resume-line">${w.resumeRefs.map(r=>`<p>${h(w.chapters.find(c=>c.chapterId===r.chapterId)?.name||w.name)} · ${h(r.reason)}${r.lastResult?' · '+h(r.lastResult):''}</p>`).join('')}</div>`:''}
    ${needs.length?`<h2>需要你</h2><div class="need-grid">${needs.map(n=>`<button class="card stack" ${on(()=>n.kind==='rework'?openChat({session:mainline()}):openItem(n))}><div class="line">${av(n.role)}<b class="grow">${roles[n.role]}</b>${icon('chevron-right',14)}</div><div><strong class="${n.route==='asset-error'?'danger':''}">${h(n.title)}</strong><p class="muted">${h(n.detail)}</p></div></button>`).join('')}</div>`:''}
    <div class="spread board-title"><h2>章节看板</h2>${retryable.length>1?btn('批量重试','rotate-ccw',()=>retry(w,retryable),'ghost sm'):''}${tabs(['全部',...actions],ui.filter,i=>{ui.filter=i;render()})}</div>${nav}</div>`;
  }
  function dock(){
    const context=`${work} · ${volumes[state.volume].name}`,thread=mainline();
    const compose=()=>openChat({context});
    const send=()=>{compose();if(thread.draft.trim()&&canChat())sendChat(thread)};
    const update=e=>{if(!thread.draft&&!thread.attachments.length)thread.focus=focusFor(context);thread.draft=e.target.value};
    return `<footer class="studio-dock"><div class="line">${av(0,28)}<input class="grow" value="${h(thread.draft)}" placeholder="和制片说…" ${on(update,'input')} ${on(e=>{if(e.key==='Enter'&&!e.isComposing)send()},'keydown')}>${ib('打开制片对话','messages-square',compose)}<button class="ib primary" aria-label="发送给制片" ${on(send)}>${icon('arrow-up')}</button></div></footer>`;
  }
  register('studio','制作台',()=>{
    const w=currentWork(),stopped=w.manualStop;
    const canStop=!w.workflow.preflight.length&&(w.eligible||w.workflow.activities.some(a=>a.status==='running'));
    const runAction=stopped||canStop?btn(stopped?'继续制作':'立即停止',stopped?'play':'circle-stop',()=>{setStopped(w,!stopped);render()},stopped?'primary':''):'';
    return `<style>
    .flow-rail{display:flex;align-items:center;padding:var(--space-1) var(--space-3) var(--space-5);font-size:var(--text-13);gap:var(--space-3)}
    .flow-rail i{height:1px;background:var(--hairline-strong);flex:1}.flow-rail button{display:flex;gap:var(--space-2);align-items:center;color:var(--color-on-surface-variant)}.flow-rail button:hover{color:var(--color-primary)}
    .studio-volumes{padding:var(--space-4) var(--space-3)}.studio-volumes h3{padding:var(--space-2) var(--space-3) var(--space-4)}
    .volume{width:100%;padding:var(--space-4) var(--space-3);border-radius:var(--radius-inset);margin-bottom:var(--space-1)}.volume:hover{background:var(--accent-wash)}
    .volume .track{height:4px;border-radius:var(--radius-full);background:var(--hairline-strong)}.track span{display:block;height:100%;background:var(--color-primary);border-radius:inherit}
    .studio-board{padding:0;display:flex;flex-direction:column;overflow:hidden}.board-content{max-width:1120px;margin:auto;padding:var(--space-6)}
    .need-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-4);margin:var(--space-4) 0 var(--space-6)}
    .need-grid .card{padding:var(--space-4);gap:var(--space-4)}.need-grid .muted{margin-top:var(--space-1)}.need-grid .line{font-size:var(--text-13);color:var(--color-on-surface-variant)}
    .board-title{position:sticky;top:0;background:var(--surface-raised);z-index:1;padding:var(--space-2) 0}.board-title h2{flex:1}
    .studio-board .chapter-entry{border-top:1px solid var(--hairline)}.studio-board .chapter-entry>.line{gap:var(--space-1)}
    .studio-board .chapter-row{flex:1;min-height:64px}.studio-board .chapter-row>.status:last-child{width:52px;text-align:right}
    .activity{width:24%;min-width:132px;gap:var(--space-2)}.board-thumb{--tw:64px;--th:36px;border-radius:var(--radius-tag)}.preview-space{width:64px}
    .studio-board .chapter-nav h3{padding-left:0}.studio-board .chapter-scenes{max-width:820px}
    .chapter-chain,.resume-line{background:var(--surface-sunken);border-radius:var(--radius-inset);padding:var(--space-4);margin-bottom:var(--space-3);scroll-margin-top:60px}.execution-steps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:var(--space-3)}.execution-steps button{gap:var(--space-1)}.execution-steps .line{gap:var(--space-2)}
    .studio-dock{border-top:1px solid var(--hairline);padding:var(--space-4) var(--space-6)}.studio-dock>.line{max-width:820px;margin:auto;background:var(--surface-sunken);border:1px solid var(--hairline);border-radius:var(--radius-card);padding:var(--space-2) var(--space-3)}
    .studio-dock input{color:inherit;background:none;border:none;outline:none;box-shadow:none}
    @media(max-width:1399px){.board-content{padding:var(--space-5)}.need-grid{gap:var(--space-3)}.studio-board .chapter-row{gap:var(--space-2)}}
    </style>`+t2({title:'制作台',context:`${work} · ${volumes[state.volume].name}`,actions:btn('作品设置','settings',()=>go('work-settings'),'ghost')+btn('导出与分享','share-2',()=>go('export'),'ghost')+btn('重画','brush',()=>redraw())+runAction,rail:rail(w),body:pane(volumeList(),240,'studio-volumes')+pane(`<div class="scroll grow">${board(w)}</div>${dock()}`,null,'studio-board')});
  });
})();
