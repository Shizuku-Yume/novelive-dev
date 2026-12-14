(()=>{
  const choices=[['原样重试','rotate-cw','只按原要求重画这张，其余图不动。','same'],['改画面再画','pencil-line','先比较新旧方案，同意后按新方案画。','change'],['先用占位发布','image','用占位图继续检查发布条件，保留补图提醒。','placeholder'],['跳过这张','skip-forward','移除可省略的引用，不写占位。','skip']];
  let panel;
  const progress=(w,f)=>w.manualStop?'继续制作后执行':({running:'正在重画',checking:'正在监修',queued:'已排队',interrupted:'已中断',waiting:'等待挑选候选图'})[f.task.status];
  function outcome(w,f){
    const label={skip:'已跳过这张图',placeholder:'已使用占位图，待补图',retry:'已重画并采用',adopt:'已采用候选图',replace:'已换成你的图'}[f.result.mode];
    return [label,...f.result.affected.filter(r=>assetFlow.locationOf(w,r).chapter).map(({chapterId,publication:p})=>{
      const missing=p.missingRefs.map(id=>failures.find(x=>x.workId===f.workId&&x.assetId===id)?.kind||'必需素材');
      const state=missing.length?`仍缺${missing.join('、')}，新稿暂不能发布`:p.published?'已发布':'尚未发布';
      return `${assetFlow.locationOf(w,{chapterId}).short} · ${state}`;
    })].join('　');
  }
  function view(){
    const w=currentWork(),items=failures.filter(f=>f.workId===w.workId&&assetFlow.locationOf(w,f).chapter),active=items.filter(f=>['pending','running'].includes(f.status)&&assetFlow.eligible(w,f.assetId));
    const f=state.itemId?items.find(i=>i.itemId===state.itemId):active[0];
    const empty=message=>t2({title:'素材出错',back:'studio',body:pane(`<h2>${message}</h2>`)});
    if(!f)return empty(state.itemId?'这项处理已失效':'没有出错图片');
    if(state.failedAttemptId&&state.failedAttemptId!==f.failedAttemptId)return empty('这次尝试已结束，请查看最新结果');
    const {chapter,scene,title}=assetFlow.locationOf(w,f);
    if(!scene||!active.includes(f)&&!f.result)return empty('这项处理已结束');
    const ref={workId:f.workId,itemId:f.itemId,assetId:f.assetId,failedAttemptId:f.failedAttemptId,revision:f.revision,proposalId:f.proposalId};
    const busy=f.status==='running',done=f.status==='resolved';
    const mode=!busy&&!done&&panel?.item===f&&panel.attempt===f.failedAttemptId?panel.mode:null;
    const compare=mode==='change'&&f.proposal,picking=mode==='pick',uses=assetFlow.usage(w,f.assetId);
    const candidate=picking&&(f.candidates.find(c=>c.candidateId===panel.candidateId)||f.candidates[0]);
    function show(mode,candidateId){panel={item:f,attempt:f.failedAttemptId,mode,candidateId};render()}
    function resolve(action){
      const result=assetFlow.claim(ref,action,candidate?.candidateId);
      panel=null;render();
      if(result.status==='stale')toast('这张图或处理进度已更新，请重新查看');
      else if(action==='reject')toast('已保留原方案，仍需处理这张图');
      else if(f.status==='running')toast(progress(w,f));
      else if(f.result)toast(outcome(w,f));
    }
    function select(item){
      panel=null;activateWork(w,item.chapterId);
      state.itemId=item.itemId;state.failedAttemptId=item.failedAttemptId;
      state.scene=assetFlow.locationOf(w,item).chapter.sceneData.findIndex(s=>s.sceneId===item.sceneId);render();
    }
    const list=`<h3>出错图片 · ${active.length}</h3>${active.map(item=>`<button class="row ${item===f?'selected':''}" ${on(()=>select(item))}>${tile(item.image,'failure-mini')}<span><b>${assetFlow.locationOf(w,item).short}</b><div class="muted">${item.kind}${item.status==='running'?` · ${progress(w,item)}`:''}</div></span></button>`).join('')}`;
    const siblings=[];
    for(const actor of scene.actors){
      const img=w.assets.get(actor.assetId)?.image,name=characters.find(([,id])=>id===actor.characterId)?.[0];
      if(img&&name)siblings.push([img,name,'cast']);
    }
    for(const d of chapter.dependencies)if(d.sceneId===scene.sceneId&&d.assetId!==f.assetId&&d.locationId&&w.assets.has(d.assetId))siblings.push([w.assets.get(d.assetId).image,'背景','']);
    const preview=candidate?.image||(done&&w.assets.get(f.assetId)?.image)||f.image;
    const stripItems=picking?f.candidates.map((c,i)=>[c.image,`候选 ${i+1}`,candidate===c?'chosen':'']):[[preview,f.kind,done?'':'failed'],...siblings];
    const strip=`<section><h3>${picking?'挑选候选':'本场画面'}</h3><div class="line failure-strip">${stripItems.map(([img,label,cls],i)=>{
      const image=tile(img,`strip-image ${cls}`,label)+`<p class="muted ${cls==='failed'?'danger':''}">${h(label)}</p>`;
      return picking?`<button aria-pressed="${candidate===f.candidates[i]}" ${on(()=>show('pick',f.candidates[i].candidateId))}>${image}</button>`:`<div>${image}</div>`;
    }).join('')}</div></section>`;
    const chat=()=>openChat({role:f.role,context:title+' · '+f.kind,focus:{kind:'asset',id:f.assetId,chapterId:f.chapterId,sceneId:f.sceneId,assetId:f.assetId,objectRevision:w.assets.get(f.assetId)?.revision??0,contentRef:preview}});
    const reason=done?outcome(w,f):busy?`${progress(w,f)} · 上次失败的画面已保留`:`${f.reason}，已尝试 ${f.attemptCount} 次。`;
    const middle=`<div class="reading failure-body ${compare?'comparing':''}">${strip}<div class="line error-banner ${done||busy?'neutral':''}">${icon(done?'check':busy?'brush':'circle-alert',18)}<span>${h(reason)}</span></div>
      <div class="failed-preview"><img src="${h(art(preview))}" alt="${h(f.kind)}"></div>
      ${compare?`<div class="failure-plans"><div><b>原方案</b><p>${h(compare.previousVisual)}</p></div><div><b>新方案</b><p>${h(compare.proposedVisual)}</p></div></div>`:`<div class="spread muted"><span>${uses.summary} · 其余画面已保留</span>${btn('找画师改','message-circle',chat,'ghost sm')}</div>`}</div>`;
    const impact=`<div><b>使用位置 · ${uses.summary}</b>${uses.rows.map(row=>`<p class="muted">${h(row)}</p>`).join('')}</div>`;
    let heading='怎么处理',options,actions='';
    if(busy||done){
      heading=busy?progress(w,f):'处理结果';
      if(busy&&f.task.groupId)actions=btn('查看重画候选','image',()=>openItem(f.task));
      options=`<p>${h(reason)}</p>${impact}${active.some(x=>x!==f)?btn('查看下一张',null,()=>select(active.find(x=>x!==f)),'primary'):btn('返回制作台',null,()=>back('studio'))}`;
    }else if(compare){
      heading='只重画这张图';
      options=`${impact}<p class="muted">${h(compare.reason)}。同意后，画师会按新方案重画，不改其他图。</p>${btn('同意并重画','brush',()=>resolve('change'),'primary')}${btn('保留原方案',null,()=>resolve('reject'))}${btn('稍后决定',null,()=>show(null),'ghost')}`;
    }else if(picking){
      heading='采用候选图';const error=assetFlow.issue(w,f.assetId,candidate);
      options=`${impact}<p class="muted">${h(error||'采用后成为正式素材，依赖它的差分图和章节会继续制作。')}</p>${btn('采用这张','check',error?null:()=>resolve('adopt'),'primary')}${btn('返回处理选项',null,()=>show(null))}`;
    }else{
      if(f.candidates.length)actions=btn(`挑选候选 · ${f.candidates.length}`,'image',()=>show('pick'));
      options=choices.map(([label,name,detail,action])=>{
        const choose=action==='change'?()=>{if(assetFlow.propose(ref))show('change');else toast('画面方案已更新')}:()=>resolve(action);
        const required=action==='skip'&&uses.uses.some(r=>r.required)&&!w.assets.has(f.assetId);
        return `<div>${btn(label,name,choose,action==='same'?'primary':'')}<p class="muted">${required?`不写占位。缺少必需${f.kind}，新稿暂不能发布。`:detail}</p></div>`;
      }).join('');
    }
    return `<style>
      .failures{padding:var(--space-3)}.failures h3{padding:var(--space-3);margin-bottom:var(--space-2)}.failure-mini{--tw:64px;--th:36px;border-radius:var(--radius-tag)}.failures .row{padding-block:var(--space-3)}
      .failure-body{height:100%;display:flex;flex-direction:column;gap:var(--space-4)}.failure-body h3{margin-bottom:var(--space-4)}.failure-strip{display:flex;flex-wrap:wrap;padding:var(--space-1);flex:none}.strip-image{--tw:calc(64px * 16 / 9);--th:64px;border-radius:var(--radius-control)}.strip-image.cast{--tw:48px}.strip-image+p{margin-top:var(--space-1);text-align:center}.strip-image.failed,.strip-image.chosen{outline:2px solid var(--color-error);outline-offset:2px}.strip-image.chosen{outline-color:var(--color-primary)}
      .error-banner{padding:var(--space-4);background:var(--color-error-container);color:var(--color-on-error-container);border-radius:var(--radius-inset)}.error-banner.neutral{background:var(--surface-sunken);color:var(--color-on-surface)}
      .failed-preview{flex:none}.failed-preview img{display:block;object-fit:contain;width:auto;height:auto;max-width:100%;max-height:min(560px,calc(100vh - 360px));border-radius:var(--radius-card)}
      .comparing .failed-preview img{max-height:min(480px,calc(100vh - 490px))}.failure-plans{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-5)}.failure-plans p{margin-top:var(--space-2)}
      .resolutions{gap:var(--space-6)}.resolutions .btn{width:100%;height:40px}.resolutions p{margin-top:var(--space-2);line-height:1.75}
    </style>`+t2({title:compare?'改画面再画':'素材出错',context:title,back:'studio',actions,body:pane(list,240,'failures')+pane(middle,null,'error-main')+pane(`<h3>${heading}</h3>${options}`,260,'resolutions stack')});
  }
  register('asset-error','素材出错',view,{nav:'studio'});
})();
