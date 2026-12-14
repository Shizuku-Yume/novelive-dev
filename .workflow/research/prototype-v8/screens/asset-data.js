const failures=[],candidateGroups=[];
const assetFlow=(()=>{
  function eligible(w,assetId){
    if(w.installed)return false;
    let referenced=false;
    for(const c of w.chapters)if(c.dependencies.some(d=>d.assetId===assetId)){
      if(included(c))return true;
      referenced=true;
    }
    return !referenced&&w.assets.has(assetId)&&w.chapters.some(included);
  }
  function refs(w,assetId){
    const scenes=new Map();
    for(const c of w.chapters)if(included(c))for(const d of c.dependencies){
      const {chapterId}=c;
      if(d.assetId!==assetId)continue;
      const key=JSON.stringify([chapterId,d.sceneId]);
      scenes.set(key,{chapterId,sceneId:d.sceneId,required:!!(d.required||scenes.get(key)?.required)});
    }
    return [...scenes.values()];
  }
  const chapterIds=uses=>[...new Set(uses.map(r=>r.chapterId))];
  function locationOf(w,{chapterId,sceneId}){
    const chapter=w.chapters.find(c=>c.chapterId===chapterId&&included(c)),scene=chapter?.sceneData.find(s=>s.sceneId===sceneId);
    if(!chapter)return {short:'原章节已移除',title:'原章节已移除'};
    const n=w.chapters.indexOf(chapter)+1,s=chapter.sceneData.indexOf(scene)+1;
    return {chapter,scene,short:`第 ${n} 章${s?` · 第 ${s} 场`:''}`,title:`第 ${n} 章 · ${chapter.name}${s?`　 第 ${s} 场 · ${scene.name}`:''}`};
  }
  function usage(w,id){
    const uses=refs(w,id),ids=chapterIds(uses);
    return {uses,summary:`${ids.length} 章 · ${uses.length} 场`,rows:uses.map(r=>locationOf(w,r).title)};
  }
  function dependency(w,id){
    for(const c of w.chapters)if(included(c)){
      const d=c.dependencies.find(d=>d.assetId===id);if(d)return d;
    }
  }
  function style(w,id){return w.styleRef??dependency(w,id)?.inputRef}
  function baseline(w,id){
    const a=w.assets.get(id);
    return {revision:a?.revision??0,baseRef:a?.image,styleRef:style(w,id)};
  }
  function issue(w,id,choice){
    if(!eligible(w,id))return '这张图已不在改编范围内';
    if(!choice)return '候选已移除';
    if(choice.error)return choice.error;
    if(choice.candidateId&&!choice.image)return '候选图无法读取';
    const current=baseline(w,id);
    if(choice.revision!==current.revision||choice.baseRef!==current.baseRef)return '当前图已更换，请重新出图';
    if(choice.styleRef!==current.styleRef)return '画风已更换，请重新出图';
    return '';
  }
  function candidates(base,images){
    return images.map(c=>({...base,candidateId:uid(),...(typeof c==='string'?{image:c}:c)}));
  }
  function add(item){
    (item.groupId?candidateGroups:failures).push(item);crewItems.push(item);return item;
  }
  const w=currentWork();
  function failure(index,sceneIndex,assetId,kind,images,attemptCount,reason,previousVisual,plan){
    w.assets.delete(assetId);
    const c=w.chapters[index],scene=c.sceneData[sceneIndex],uses=refs(w,assetId),input=baseline(w,assetId);
    const f=add({workId:w.workId,itemId:`failure:${assetId}`,assetId,chapterId:c.chapterId,sceneId:scene.sceneId,role:5,
      title:`第 ${index+1} 章 · 1 张图出错`,detail:`${scene.name} · ${kind}`,time:index===4?'刚刚':'8 分钟前',image:images[0],kind,
      route:'asset-error',status:'pending',revision:1,failedAttemptId:`${assetId}:attempt:${attemptCount}`,attemptCount,
      reason,previousVisual,plan,refs:uses,input,candidates:candidates(input,images)});
    const step=c.steps.find(s=>s.status==='failed');
    f.stepId=step.stepId;step.itemIds=[f.itemId];
    f.origin={chapterId:f.chapterId,sceneId:f.sceneId};
    Object.assign(w.workflow.activities.find(a=>a.taskId===step.taskId),{itemId:f.itemId,assetId});
    deliverAlert({...f,type:'attention'});
    for(const ref of f.refs){
      const p=locationOf(w,ref).chapter.publication;
      if(ref.required&&!p.missingRefs.includes(assetId))p.missingRefs.push(assetId);
    }
  }
  function projectFailure(work,item){
    const c=work.chapters.find(c=>c.chapterId===item.origin.chapterId&&included(c));
    const step=c?.steps.find(s=>s.stepId===item.stepId);
    if(!step)return;
    const activity=work.workflow.activities.find(a=>a.taskId===step.taskId);
    const next=item.status==='pending'?'failed':item.status==='running'?item.task.status:
      c.publication.missingRefs.length?'waiting':item.result?.mode==='skip'?'skipped':'done';
    step.status=next;
    if(next==='failed')step.lastResult=item.reason;
    if(activity)activity.status=next==='failed'?'error':'done';
  }
  failure(4,2,'old-lighthouse:night','背景',['old-lighthouse','harbor-pier'],2,'灯塔的光束方向和这一场的风向不符','灯塔光束扫向远海，照亮海面。','把光束转向港内，让海面上的反光与风向一致。');
  failure(5,1,'cg:float','剧情插图',['key-art','harbor-pier'],3,'画面缺少阿雾手里的玻璃浮标','阿雾站在码头，手里捧着玻璃浮标。','改用近景，突出双手捧着的玻璃浮标。');
  function part(assetId,label,aspect,current,images,keep=false){
    w.assets.set(assetId,{assetId,image:current,revision:1});
    const input=baseline(w,assetId),options=candidates(input,images);
    return {assetId,label,aspect,current:input.baseRef,refs:refs(w,assetId),...input,candidates:options,pick:keep?null:options[0].candidateId,status:'pending'};
  }
  function groupFor(work,parts,groupId){
    const uses=parts.flatMap(p=>p.refs),anchor=uses[0];
    return add({workId:work.workId,itemId:`candidates:${groupId}`,groupId,chapterId:anchor?.chapterId,sceneId:anchor?.sceneId,role:6,
      title:'挑选重画候选',detail:`${parts.length} 张图待挑选`,time:'刚刚',image:parts[0].candidates[0]?.image||parts[0].current,
      route:'redraw-candidates',status:'pending',revision:1,parts,refs:uses});
  }
  const initial=groupFor(w,[
    part('awu:standing','阿雾 · 渡船雨衣','portrait','awu-standing',['awu-candidate-2','awu-candidate-3']),
    part('awu:face','阿雾 · 回望','expression','face-awu',['face-awu-3','face-awu-2'],true),
    part('harbor-pier:night','雾港码头 · 入夜','scene','harbor-pier',['key-art','old-lighthouse']),
    part('awu:casual','阿雾 · 岸上便装','portrait','awu-candidate-2',['awu-candidate-3','awu-standing'])
  ],'harbor-redraw');
  initial.time='26 分钟前';
  deliverAlert({...initial,type:'confirm'});

  function enqueue(work,item,target,action){
    const task={workId:work.workId,role:5,action,chapterId:target.refs[0]?.chapterId,status:'queued',taskId:uid(),sessionId:uid(),assetId:target.assetId,
      itemId:item.itemId,attemptId:uid(),inputRef:baseline(work,target.assetId)};
    work.workflow.activities.push(task);work.eligible=true;
    if(!productionQueue.includes(work))productionQueue.push(work);
    return task;
  }
  function publication(work,assetId,mode){
    const affected=[];
    for(const c of work.chapters){
      if(!included(c))continue;
      const deps=c.dependencies.filter(d=>d.assetId===assetId);
      if(!deps.length)continue;
      const p=c.publication;
      if(mode==='skip')c.dependencies=c.dependencies.filter(d=>d.assetId!==assetId||d.required);
      const missing=mode==='skip'&&deps.some(d=>d.required)&&!work.assets.has(assetId);
      p.missingRefs=p.missingRefs.filter(id=>id!==assetId);
      if(missing)p.missingRefs.push(assetId);
      p.placeholderIds=p.placeholderIds.filter(id=>id!==assetId);
      if(mode==='placeholder')p.placeholderIds.push(assetId);
      affected.push({chapterId:c.chapterId,publication:p});
    }
    return affected;
  }
  function assetKind(target,dep){
    if(target.kind)return target.kind;
    if(dep?.locationId||target.type==='landscape')return '背景';
    if(target.aspect==='expression'||dep?.characterId&&target.assetId===`${dep.characterId}:face`)return '表情';
    if(dep?.characterId||target.aspect==='portrait')return '立绘';
    return '剧情插图';
  }
  function install(work,target,image,mode,source,file){
    const {assetId}=target,prior=work.assets.get(assetId),revision=(prior?.revision??0)+1;
    const dep=dependency(work,assetId),styleRef=source?.styleRef??style(work,assetId);
    const kind=prior?.kind??assetKind(target,dep);
    work.assets.set(assetId,{...prior,assetId,image,revision,kind,bytes:file?.size??source?.bytes,baseRef:source?.baseRef,styleRef,placeholder:mode==='placeholder',stale:false});
    const affected=publication(work,assetId,mode);
    for(const c of work.chapters)if(included(c))for(const d of c.dependencies){
      if(d.assetId===assetId){
        d.stale=false;
        if(styleRef&&!d.inputRef?.startsWith('manual:'))d.inputRef=styleRef;
      }
      if(d.baseAssetId===assetId)d.stale=true;
    }
    const detail={workId:work.workId,assetId,activeRef:image,revision,chapterIds:affected.map(a=>a.chapterId)};
    window.dispatchEvent(new CustomEvent('asset.changed',{detail}));
    return affected;
  }
  function continueDerived(work,f){
    const derived=new Set();
    for(const c of work.chapters)if(included(c))for(const d of c.dependencies){
      if(d.baseAssetId===f.assetId&&!work.assets.has(d.assetId))derived.add(d.assetId);
    }
    for(const assetId of derived)enqueue(work,f,{assetId,refs:refs(work,assetId)},'绘制差分图');
    if(derived.size)return;
    for(const id of chapterIds(f.refs)){
      const c=work.chapters.find(c=>c.chapterId===id&&included(c));
      if(c&&!c.publication.missingRefs.length&&!c.publication.published)enqueue(work,f,{assetId:f.assetId,refs:[{chapterId:id}]},'检查章节发布条件');
    }
  }
  function currentFailure(ref){
    const item=itemByRef(ref),work=findWork(ref.workId);
    return work&&item?.status==='pending'&&item.failedAttemptId===ref.failedAttemptId&&item.revision===ref.revision&&item.assetId===ref.assetId&&eligible(work,item.assetId)?item:null;
  }
  function propose(ref){
    const f=currentFailure(ref);if(!f||!f.plan)return;
    if(!f.proposal){
      f.proposalId=uid();f.revision++;
      f.proposal={proposalId:f.proposalId,assetId:f.assetId,failedAttemptId:f.failedAttemptId,planRevision:f.revision,previousVisual:f.previousVisual,
        proposedVisual:f.plan,reason:f.reason,contentRef:f.image};
    }
    return f.proposal;
  }
  function claim(ref,mode,candidateId){
    const f=currentFailure(ref),work=findWork(ref.workId);
    if(!f||!work||!['change','reject','same','skip','placeholder','adopt'].includes(mode))return {status:'stale'};
    const current=baseline(work,f.assetId);
    if(mode!=='reject'&&(f.input.revision!==current.revision||f.input.baseRef!==current.baseRef))return {status:'stale'};
    const candidate=f.candidates.find(c=>c.candidateId===candidateId);
    if(mode==='adopt'&&issue(work,f.assetId,candidate))return {status:'stale'};
    const proposal=f.proposal;
    if(['change','reject'].includes(mode)&&(!proposal||proposal.proposalId!==ref.proposalId))return {status:'stale'};
    function apply(){
      delete f.proposal;delete f.proposalId;f.revision++;
      const result={status:'executed',writes:[],executionIds:[]};
      if(mode==='reject')return result;
      f.claim={mode,failedAttemptId:f.failedAttemptId,candidateId};
      if(mode==='same'||mode==='change'){
        f.status='running';
        const task=enqueue(work,f,f,mode==='same'?'原样重试':'按新方案重画');
        task.visual=mode==='change'?proposal.proposedVisual:f.previousVisual;
        f.task=task;f.attemptId=task.attemptId;f.taskId=task.taskId;
        projectFailure(work,f);
        return {...result,status:'approved',executionIds:[task.taskId],attemptId:task.attemptId};
      }
      f.status='resolved';
      const affected=mode==='skip'?publication(work,f.assetId,mode):install(work,f,mode==='placeholder'?'harbor-pier':candidate.image,mode,candidate);
      f.result={mode,affected};result.writes.push(f.assetId);
      projectFailure(work,f);continueDerived(work,f);return result;
    }
    if(mode!=='change'&&mode!=='reject')return apply();
    const {assetId,failedAttemptId,planRevision}=proposal;
    return decisionReceipt(ref,{decision:mode==='change'?'approve':'reject',selection:{assetId,failedAttemptId,planRevision}},apply);
  }
  function failureFor(work,assetId){
    return failures.find(f=>f.workId===work.workId&&f.assetId===assetId&&['pending','running'].includes(f.status));
  }
  function canClaim(f,img){
    return f.status==='pending'&&f.failedAttemptId===img.failedAttemptId&&f.itemId===img.itemId&&f.revision===img.itemRevision;
  }
  function take(f,mode){
    f.claim={mode,failedAttemptId:f.failedAttemptId};f.revision++;
    delete f.proposal;delete f.proposalId;
  }
  function replace(work,img,image,file){
    const {assetId}=img,f=failureFor(work,assetId);
    if(!eligible(work,assetId))return false;
    if((work.assets.get(assetId)?.revision??0)!==img.revision||(f?!canClaim(f,img):img.failedAttemptId))return false;
    if(f){take(f,'replace');f.status='resolved'}
    const affected=install(work,img,image,'replace',null,file);
    if(f){f.result={mode:'replace',affected};projectFailure(work,f);continueDerived(work,f)}
    return true;
  }
  function schedule(work,group,p){
    const task=enqueue(work,group,p,`重画${p.label}`);
    if(p.failure){
      const f=p.failure;
      take(f,'redraw');f.status='running';f.task=task;f.taskId=task.taskId;f.attemptId=task.attemptId;
    }
    Object.assign(task,{groupId:group.groupId,reason:group.reason,ref:group.ref,count:group.count,candidateId:group.candidateId});
    Object.assign(p,{task,attemptId:task.attemptId,status:'running',error:null});
  }
  function startGroup({workId,images,reason,ref,count=1,candidateId}){
    const work=findWork(workId);if(!work||work.installed||!images.length)return;
    const parts=[...new Map(images.map(i=>[i.assetId,i])).values()].filter(i=>eligible(work,i.assetId)).map(i=>({assetId:i.assetId,label:i.name,aspect:i.aspect,type:i.type,current:i.img,
      refs:refs(work,i.assetId),...baseline(work,i.assetId),candidates:[],pick:null}));
    if(!parts.length)return;
    const group=groupFor(work,parts,uid());
    Object.assign(group,{status:'running',reason,ref,count,candidateId,title:'重画中',detail:`${parts.length} 张图`});
    for(const p of parts){
      const img=images.find(i=>i.assetId===p.assetId);
      const f=failureFor(work,p.assetId);
      if((img.revision!=null&&img.revision!==p.revision)||(f?!canClaim(f,img):img.failedAttemptId)){
        p.status='failed';p.error='当前图或处理进度已更新';continue;
      }
      p.failure=f;
      schedule(work,group,p);
    }
    updateGroup(group);return group;
  }
  function reconcile(work){
    for(const f of failures){
      if(f.workId!==work.workId||f.result)continue;
      const uses=refs(work,f.assetId);
      if(!uses.length){
        if(f.excluded)continue;
        if(f.task)f.task.status='cancelled';
        f.status='superseded';f.excluded=true;f.refs=[];f.revision++;
        delete f.proposal;delete f.proposalId;
        continue;
      }
      const anchor=uses.find(r=>r.chapterId===f.origin.chapterId&&r.sceneId===f.origin.sceneId)??uses[0];
      const {chapter,scene}=locationOf(work,anchor);
      f.refs=uses;
      if(f.chapterId!==anchor.chapterId||f.sceneId!==anchor.sceneId)f.revision++;
      f.chapterId=anchor.chapterId;f.sceneId=anchor.sceneId;
      f.title=`第 ${work.chapters.indexOf(chapter)+1} 章 · 1 张图出错`;f.detail=`${scene.name} · ${f.kind}`;
      if(f.excluded){
        delete f.excluded;delete f.task;delete f.attemptId;delete f.taskId;
        f.status='pending';f.failedAttemptId=uid();f.revision++;
        projectFailure(work,f);deliverAlert({...f,type:'attention'});
      }else if(f.status==='running')f.task.chapterId=f.chapterId;
    }
    for(const group of candidateGroups){
      if(group.workId!==work.workId||!['pending','running'].includes(group.status))continue;
      let changed=false;
      for(const p of group.parts){
        if(p.result)continue;
        const uses=refs(work,p.assetId);
        if(!uses.length&&(p.refs.length||!eligible(work,p.assetId))){
          if(p.task)p.task.status='cancelled';
          p.status='superseded';p.result={assetId:p.assetId,excluded:true};p.refs=[];changed=true;
          continue;
        }
        if(p.task)p.task.chapterId=uses[0]?.chapterId;
        p.refs=uses;
      }
      if(changed)updateGroup(group);
      else anchorGroup(group,group.parts.filter(p=>!p.result));
    }
  }
  function anchorGroup(group,left){
    group.refs=left.flatMap(p=>p.refs);
    group.chapterId=group.refs[0]?.chapterId;group.sceneId=group.refs[0]?.sceneId;
    const first=left[0];
    if(first)group.image=first.candidates[0]?.image||first.current;
  }
  function updateGroup(group){
    const left=group.parts.filter(p=>!p.result),busy=left.filter(p=>p.status==='running').length;
    anchorGroup(group,left);
    group.revision++;
    group.status=!left.length?'resolved':busy===left.length?'running':'pending';
    group.title=busy===left.length&&busy?'重画中':'挑选重画候选';
    group.detail=`${left.length} 张图待处理${busy?` · ${busy} 张重画中`:''}`;
  }
  function stopGroup(ref){
    const group=itemByRef(ref);
    if(!group||group.groupId!==ref.groupId||group.revision!==ref.revision)return;
    for(const p of group.parts)if(p.status==='running'){
      p.task.status='cancelled';p.status='cancelled';p.error='已停止重画';
      if(p.failure){p.failure.status='pending';p.failure.revision++}
    }
    updateGroup(group);
  }
  function retryPart(ref,assetId){
    const group=itemByRef(ref),work=findWork(ref.workId);
    if(!group||group.groupId!==ref.groupId||group.revision!==ref.revision)return;
    const p=group.parts.find(p=>p.assetId===assetId);
    if(!p||p.result||p.status==='running'||!eligible(work,assetId))return;
    const input=baseline(work,assetId);
    const f=failureFor(work,assetId);
    if(f&&(f!==p.failure||f.status==='running'&&f.task!==p.task)){p.error='这张图已另行处理';return}
    Object.assign(p,input);p.current=p.baseRef??p.current;
    p.failure=f;
    schedule(work,group,p);updateGroup(group);
  }
  function commit(ref,selection){
    const work=findWork(ref.workId);
    return decisionReceipt(ref,{decision:'approve',selection},group=>{
      const writes=[],results=[];
      for(const p of group.parts){
        if(!eligible(work,p.assetId))continue;
        if(p.result||p.status==='running')continue;
        const choice=selection.find(s=>s.assetId===p.assetId);if(!choice)continue;
        const candidate=p.candidates.find(c=>c.candidateId===choice.candidateId);
        p.error=choice.keep?'':issue(work,p.assetId,candidate);
        if(p.error){results.push({assetId:p.assetId,error:p.error});continue}
        const f=p.failure;
        if(f&&(f.task!==p.task||f.status!=='running')&&!choice.keep){p.error='这张图已另行处理';results.push({assetId:p.assetId,error:p.error});continue}
        p.result={assetId:p.assetId,candidateId:choice.candidateId,kept:choice.keep};
        if(!choice.keep){
          if(f)f.status='resolved';
          const affected=install(work,p,candidate.image,'adopt',candidate);writes.push(p.assetId);
          if(f){f.result={mode:'adopt',affected};projectFailure(work,f);continueDerived(work,f)}
        }else if(f&&f.status==='running'&&f.task===p.task){
          f.status='pending';f.revision++;
        }
        p.status='resolved';p.candidates=[];results.push(p.result);
      }
      updateGroup(group);
      return {status:group.status==='resolved'?'executed':'partial',writes,results,executionIds:[]};
    });
  }
  window.addEventListener('workflow.assetChanged',({detail:d})=>{
    const item=itemByRef(d),work=findWork(d.workId);
    if(!item||!work||work.manualStop||!eligible(work,d.assetId))return;
    const p=item.parts?.find(p=>p.assetId===d.assetId)??item;
    if(p.assetId!==d.assetId||p.status!=='running'||p.attemptId!==d.attemptId||!p.task||d.taskId&&p.task.taskId!==d.taskId)return;
    if(p.task.itemId!==item.itemId||p.task.status==='cancelled'||p.failure&&(p.failure.status!=='running'||p.failure.task!==p.task))return;
    const task=p.task;
    if(['queued','running','checking'].includes(d.status))task.status=d.status;
    else if(['failed','succeeded','executed','completed','resolved','cancelled','adopted'].includes(d.status)){
      const image=d.activeRef??d.image??d.outputRef;
      const failed=['failed','cancelled'].includes(d.status);
      const outputs=d.candidates??(image?[image]:[]);
      if(!failed&&!outputs.length)return;
      task.status=d.status;
      if(item.parts){
        p.status=failed?'failed':'pending';p.error=failed?d.reason||'重画未完成':null;
        if(p.failure){
          const f=p.failure;
          if(failed){
            f.status='pending';f.failedAttemptId=d.attemptId;f.attemptCount++;f.revision++;f.reason=p.error;
            if(work===currentWork()&&state.itemId===f.itemId)state.failedAttemptId=f.failedAttemptId;
          }
          else task.status='waiting';
        }
        if(!failed){p.candidates=candidates(task.inputRef,outputs);p.pick=p.candidates[0].candidateId}
        else p.pick=null;
        updateGroup(item);
      }else{
        item.revision++;item.attemptCount++;item.previousVisual=task.visual;
        const stale=issue(work,p.assetId,task.inputRef);
        if(failed||stale||!image){
          item.status='pending';item.failedAttemptId=d.attemptId;item.input=baseline(work,p.assetId);
          item.reason=d.reason||stale||(failed?'本次重画未完成':'新候选需要你挑选');
          if(outputs.length)item.candidates=candidates(task.inputRef,outputs);
          if(item.workId===currentWork().workId&&state.itemId===item.itemId)state.failedAttemptId=item.failedAttemptId;
        }else{
          item.status='resolved';item.result={mode:'retry',affected:install(work,p,image,'retry',task.inputRef)};
          continueDerived(work,p);
        }
        if(item.receipt?.executionIds.includes(task.taskId)){
          item.receipt.status=item.status==='resolved'?'executed':'partial';
          if(item.status==='resolved')item.receipt.writes.push(p.assetId);
          window.dispatchEvent(new CustomEvent('crew.decisionChanged',{detail:item.receipt}));
        }
      }
    }else return;
    if(!item.parts){
      projectFailure(work,item);
      if(item.status==='pending'){
        for(const notice of alerts)if(notice.workId===item.workId&&notice.itemId===item.itemId&&notice.failedAttemptId!==item.failedAttemptId)notice.status='superseded';
        deliverAlert({...item,type:'attention',time:'刚刚'});
      }
    }else if(item.status==='pending'&&!alerts.some(a=>a.workId===item.workId&&a.groupId===item.groupId))deliverAlert({...item,type:'confirm'});
    if(work===currentWork()&&!$('.stage')&&['studio','asset-error','redraw-candidates','bible-pending','redraw'].includes(route))render();
  });
  return {refs,eligible,reconcile,usage,locationOf,issue,propose,claim,replace,startGroup,stopGroup,retryPart,commit};
})();
