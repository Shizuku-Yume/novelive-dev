// K3 / K5 / K7: project documents own chapter identities, not the view's numeric cursor.
function sceneScript(chapterName,name){
  const stories={
    '渡船靠岸':['harbor-pier',['阿雾','你也在找灯塔？今晚雾太大，没人敢往里走。'],[0,'雾是从傍晚涨上来的，先没过防波堤，再一寸一寸舔上码头的木桩。'],['旅人','请问……灯塔还亮着吗？'],['阿雾','亮着。只是今晚的雾太厚，光出不来，人也进不去。'],['旅人','可我在船上的时候，分明看见了一整座塔。'],['阿雾','你看见的是昨天的塔。从今天起，它只照认得回来路的人。'],[0,'她说完便往雾里走。灯影晃了一下，像有人在塔顶应了一声。']],
    '雾中的灯':['old-lighthouse',['顾潮','再往前走，就是暗礁了。'],[0,'引航灯在岸边闪了两下。'],['阿雾','先把绳子系好。'],['顾潮','你听，又响了。']],
    '雨打书窗':['tide-bookshop',['沈默','潮声书店只在退潮时开门。'],['阿雾','我想找一封没有寄出去的信。'],[0,'雨点落在纸上，洇开一小块蓝墨水。']],
    '石阶尽头':['old-lighthouse',['灯婆','再上一级，你就能看见整座港口。'],['阿雾','以前那道门呢？'],[0,'灯婆把旧钥匙搁在门墩上。']],
    '风暴逼近':['old-lighthouse',['灯婆','风不对，快把灯转回港内。'],['阿雾','我去码头。']]
  };
  const [art,...script]=stories[name]||['harbor-pier',[0,`${name}。海风吹到这里时，已经带着淡淡的咸味。`],['旅人','那盏灯，是给谁留的？'],[0,'没有人回答。岸边只剩下一行浅浅的脚印。']];
  return {art,lines:script.map(([w,t])=>({w,t}))};
}
const librarySeries=[],installedWorks=[],productionQueue=[],crewItems=[],alerts=[];
const progressStore=new Map();
const uid=()=>crypto.randomUUID();
const workKey=w=>JSON.stringify(w.installed?['installed',w.installId,w.workId,w.version]:['project',w.workId]);
const included=c=>!c.referenceOnly;
function chapterProgress(w){
  let total=0,published=0;
  for(const c of w.chapters)if(included(c)){
    total++;
    if(c.publication.playable)published++;
  }
  return {published,total};
}
function reconcileScope(w){
  assetFlow.reconcile(w);
  const scope=new Set(w.chapters.filter(included).map(c=>c.chapterId));
  const outside=x=>x.chapterId&&!scope.has(x.chapterId);
  for(const item of pending(w.workId))if(outside(item))item.status='superseded';
  for(const a of alerts)if(a.workId===w.workId&&outside(a)&&a.status==='pending')a.status='superseded';
  w.resumeRefs=w.resumeRefs.filter(r=>!outside(r));
  w.workflow.activities=w.workflow.activities.filter(a=>!outside(a)||a.status==='running'&&w.chapters.some(c=>c.steps.some(s=>s.executionId===a.executionId&&s.disposition==='finish_old')));
  if(!scope.size)w.eligible=false;
  if(w.importReport&&w.importReport.confirmed&&w.workflow.preparation?.stage==='play'&&outside(w.workflow.preparation))advanceCreation(w,'characters',false);
}
const stepCatalog=[['script','剧本',2],['review','审稿',3],['direct','演出',4],['paint','出图',5],['inspect','监修',6]];
const stages=[['导入','revisit-import'],['目录','revisit-outline'],['插图','revisit-illustrations'],['画风','revisit-visual'],['主要角色','revisit-characters'],['首章','player'],['连续制作','studio']];
function stageProjection(current,hasImages){
  return stages.flatMap(([title,route],index)=>index===2&&!hasImages?[]:[{title,route,status:index===current?'running':index<current?'done':'pending'}]);
}
function stepProjection(chapterId,states={}){
  return stepCatalog.map(([stepId,title,role])=>{
    const entry=states[stepId]||{},taskId=`${chapterId}:${stepId}`;
    return {stepId,title,role,status:'pending',taskId,sessionId:`${taskId}:session`,executionId:entry.status&&entry.status!=='pending'?`${taskId}:run`:null,...entry};
  });
}
function hydrateChapter(c,w){
  c.workId=w.workId;c.volumeId=w.volumeId;c.chapterId??=uid();c.revision??=1;
  c.referenceOnly??=false;c.name??=c.title;c.art??=w.image;
  c.scenes??=c.sceneData?.map(s=>s.name)||[c.name];
  c.sceneData??=c.scenes.map(name=>({name,art:c.art}));
  for(const sc of c.sceneData){
    sc.sceneId??=uid();sc.art??=c.art;sc.actors??=[];
    sc.lines??=[{w:0,t:sc.name+'。'}];
    for(const l of sc.lines)l.lineId??=uid();
  }
  const playable=c.playable??c.published??(c.status==='已发布');
  c.publication??={publicationId:playable?`${c.chapterId}:release`:null,chapterRevision:c.revision,published:playable,playable,placeholderIds:[],missingRefs:[]};
  c.status??=c.publication.published?'已发布':'等待';c.dependencies??=[];c.steps??=stepProjection(c.chapterId);
  return c;
}
function makeWork(input){
  const w={workId:uid(),installed:false,image:'cover-pier-seven',chapters:[],revision:1,illustrations:[],assets:new Map(),manualStop:false,eligible:false,resumeRefs:[],characterReferences:{},...input};
  if(w.installed){w.installId??=uid();w.version??=1;w.eligible=false}
  w.workflow={stages:[],activities:[],preparation:null,preflight:[],...w.workflow};
  w.chapters.forEach(c=>hydrateChapter(c,w));
  const key=workKey(w);
  if(!progressStore.has(key))progressStore.set(key,{mainline:null,read:new Set(),saves:[],legacy:[],log:[],quick:null,...w.progress});
  w.progress=progressStore.get(key);
  return w;
}
function makeVolume({volumeId=uid(),name,works=[]}){
  return {volumeId,name,works,get chapters(){return this.works.flatMap(w=>w.chapters)}};
}
let activeWork,work,volumes;
const currentWork=()=>activeWork;
const findWork=workId=>librarySeries.flatMap(s=>s.volumes).flatMap(v=>v.works).find(w=>w.workId===workId)||productionQueue.find(w=>w.workId===workId);
function activateWork(w,chapterId){
  state.empty=false;
  const series=!w.installed&&librarySeries.find(s=>s.seriesId===w.seriesId&&s.volumes.some(v=>v.works.includes(w)));
  volumes=series?series.volumes:[makeVolume({volumeId:w.volumeId,name:w.volumeName||w.name,works:[w]})];
  activeWork=w;work=w.name;state.workId=w.workId;
  state.volume=volumes.findIndex(v=>v.works.includes(w));
  const target=w.chapters.find(c=>c.chapterId===chapterId)||w.chapters[0];
  state.chapter=Math.max(0,volumes[state.volume].chapters.indexOf(target));state.scene=0;
  state.styleRef=w.styleRef??null;state.workStyleReference=w.workStyleReference??null;
  state.characterReferences=w.characterReferences;state.bibleCutoff=w.bibleCutoff??={volumeId:w.volumeId,chapterId:null};
  delete state.playFrom;delete state.itemId;delete state.failedAttemptId;delete state.groupId;
}
const slotWork=()=>productionQueue.find(w=>!w.installed&&!w.manualStop&&w.eligible&&!w.workflow.preflight.length);
function setStopped(w,stopped){
  if(w.installed||w.manualStop===stopped)return;
  w.manualStop=stopped;
  const prep=w.workflow.preparation;
  if(prep?.status==='running'&&stopped)prep.status='interrupted';
  if(prep?.status==='interrupted'&&!stopped)prep.status='queued';
  for(const c of w.chapters)for(const step of c.steps){
    if(stopped&&step.status==='running'){
      const {taskId,executionId,sessionId,stepId,lastResult}=step;
      step.status='interrupted';w.resumeRefs.push({chapterId:c.chapterId,taskId,executionId,sessionId,stepId,lastResult,reason:'手动停止',resumeRef:step.resumeRef||taskId});
    }
    if(!stopped&&step.status==='interrupted'&&w.resumeRefs.some(r=>r.executionId===step.executionId))step.status='queued';
  }
  for(const a of w.workflow.activities){
    if(stopped&&a.status==='running')a.status='interrupted';
    if(!stopped&&a.status==='interrupted')a.status='queued';
  }
  if(!stopped&&w.resumeRefs.length)w.eligible=true;
  if(!stopped&&prep?.after)advanceCreation(w,prep.after,false);
}
const pending=(workId=activeWork.workId)=>crewItems.filter(i=>i.workId===workId&&i.status==='pending');
const itemByRef=ref=>crewItems.find(i=>i.workId===ref.workId&&i.itemId===ref.itemId);
function openItem(ref){
  const item=itemByRef(ref);if(!item)return;
  const w=findWork(item.workId);if(!w)return;
  activateWork(w,item.chapterId);
  const c=w.chapters.find(c=>c.chapterId===item.chapterId);
  state.scene=Math.max(0,c?.sceneData.findIndex(s=>s.sceneId===item.sceneId)??0);
  Object.assign(state,{itemId:item.itemId,groupId:item.groupId,failedAttemptId:item.failedAttemptId});
  go(item.route);
}
const receipts=new Map();
function decisionReceipt(ref,request,apply){
  const {workId,itemId,revision,proposalId}=ref;
  const key=JSON.stringify([workId,itemId,proposalId??ref.groupId??ref.failedAttemptId,request.expectedRevision??revision]);
  if(receipts.has(key))return receipts.get(key);
  const item=itemByRef(ref);
  if(!item||item.status!=='pending'||item.revision!==(request.expectedRevision??revision)||item.failedAttemptId!==ref.failedAttemptId||item.groupId!==ref.groupId)return {status:'stale',writes:[],executionIds:[]};
  const result=apply(item);
  const receipt={decisionId:uid(),workId,itemId,proposalId,acceptedSelection:request.selection,decision:request.decision,reason:request.reason,remainingItemIds:pending(workId).map(i=>i.itemId),queue:productionQueue.map(w=>w.workId),resultRoute:item.route,...result};
  receipts.set(key,receipt);item.receipt=receipt;
  window.dispatchEvent(new CustomEvent('crew.decisionChanged',{detail:receipt}));return receipt;
}
function deliverAlert({workId,itemId,type,role,title,route,chapterId,time='刚刚',read=false,status='pending',...rest}){
  const alert={alertId:uid(),workId,itemId,type,role,title,route,chapterId,time,read,status,...rest};alerts.unshift(alert);return alert;
}
window.addEventListener('crew.alert',e=>deliverAlert(e.detail));
window.addEventListener('crew.itemsChanged',e=>{
  const {workId,items=[]}=e.detail;
  for(const patch of items){
    const item=itemByRef({workId,itemId:patch.itemId});
    if(item)Object.assign(item,patch);else crewItems.push({...patch,workId});
  }
});
