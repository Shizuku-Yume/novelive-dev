// A file:// preview can play the imported paragraphs, not generate an adaptation.
// Review items and the chapter directory share the work data used by the studio.
const creationGates = [
  ['outline', '核对目录', 1], ['illustrations', '筛选插图', 1],
  ['visual', '确认画风', 5], ['characters', '审阅主要角色', 5], ['play', '首章试玩', 0]
];
const creationItem = w => pending(w.workId).find(item => item.kind === 'creation');
function reviewStage(w, index, first) {
  const [stage, title, role] = creationGates[index];
  const item = {kind:'creation', stage, title, role, route:'review-'+stage, status:'pending',
    workId:w.workId, itemId:uid(), revision:w.revision, detail:w.name};
  if (stage === 'play') Object.assign(item, {chapterId:first.chapterId, publicationId:first.publication.publicationId, detail:first.name});
  crewItems.push(item);
  deliverAlert({...item, type:'confirm'});
  w.workflow.preparation = {...item, action:title, status:'waiting_confirm'};
  w.workflow.stages = stageProjection(index+1, w.illustrations.length);
  w.eligible = false;
  return item;
}
function previewReading(w, c) {
  if (c.publication.playable) return;
  const lines = chapterParagraphs(c).filter(p=>p.text.trim()).map(p=>({lineId:uid(), paragraphId:p.paragraphId, t:p.text, w:0}));
  if (!lines.length) return;
  c.scenes = [c.name];
  c.sceneData = [{name:c.name, sceneId:uid(), lines, actors:[], art:c.art || w.image}];
  c.status = '已发布';
  c.chapterRevision = c.revision;
  Object.assign(c.publication, {published:true, playable:true, publicationId:uid(), chapterRevision:c.chapterRevision, sourcePreview:true});
}
function stepCreation(w, completed) {
  const plan = workPlan(w);
  const first = w.chapters.find(included);
  const previous = creationItem(w);
  if (previous) previous.status = 'resolved';
  w.workflow.preparation = null;
  const start = creationGates.findIndex(([id])=>id===completed)+1;
  for (let i=start; i<creationGates.length; i++) {
    const stage = creationGates[i][0];
    if (stage!=='outline' && !first) break;
    if (stage==='illustrations' && !w.illustrations.length) continue;
    if (stage==='characters') {
      const parts = w.workflow.requiredParts ??= requiredOutfits(w);
      if (!parts.length) continue;
    }
    if (stage==='play') {
      if (w.manualStop) return suspendPreview(w, 'characters');
      if (w.importReport) previewReading(w, first);
      if (!first.publication.playable) break;
    }
    if (plan['gate'+i]) return reviewStage(w, i, first);
    if (stage==='outline') w.importReport.confirmed = true;
    if (stage==='visual') adoptAutomaticStyle(w);
  }
  if (!w.importReport) {
    w.workflow.stages = stageProjection(6, w.illustrations.length);
    w.eligible = !!first && !w.manualStop;
    if (w.eligible && !productionQueue.includes(w)) productionQueue.push(w);
    return;
  }
  if (w.manualStop && first) return suspendPreview(w, 'play');
  if (first) for (const c of w.chapters) if (included(c)) previewReading(w, c);
  w.eligible = false;
  w.workflow.stages = stageProjection(7, w.illustrations.length);
}
function suspendPreview(w, after) {
  w.workflow.preparation = {title:'已停止', action:'原文预览', role:0, status:'interrupted', after};
}
function advanceCreation(w, completed, show=true) {
  const report = w.importReport;
  const batch = completed==='outline' || (completed==='import' && !workPlan(w).gate0);
  const books = batch ? librarySeries.flatMap(s=>s.volumes).flatMap(v=>v.works).filter(p=>report.workIds.includes(p.workId)) : [w];
  for (const book of books) stepCreation(book, batch?'outline':completed);
  if (batch) report.confirmed = true;
  if (!show) return;
  const target = creationItem(w) || books.map(creationItem).find(Boolean);
  const owner = target ? findWork(target.workId) : w;
  activateWork(owner, target?.chapterId || owner.chapters.find(included)?.chapterId);
  if (completed==='import') {
    if (trail.at(-1)?.id==='library-empty') trail.at(-1).id='library';
    if (target) navigate('studio');
  }
  if (!target) return trail.at(-1)?.id==='studio' ? back('studio') : navigate('studio');
  state.itemId = target.itemId;
  if (target.chapterId) state.playFrom = {chapterId:target.chapterId};
  if (route==='studio') go(target.route); else navigate(target.route);
}
function refreshCreationPlan(w) {
  const item = creationItem(w);
  if (!item) return;
  const index = creationGates.findIndex(([key])=>key===item.stage);
  if (workPlan(w)['gate'+index]) return;
  item.status = 'superseded';
  advanceCreation(w, index ? creationGates[index-1][0] : 'import', false);
}
function returnForRevision(w, reviewRoute, note) {
  const stage = reviewRoute.slice('review-'.length);
  const focus = focusFor(stage==='outline'?'目录调整':'插图取舍', {kind:'volume',id:w.volumeId});
  const session = sessionFor(1,focus);
  const item = creationItem(w);
  if (item) {
    item.status='superseded';
    w.workflow.preparation = null;
  }
  const task = {taskId:uid(), sessionId:session.sessionId, executionId:uid(), role:1, action:focus.label, status:'queued', stage, note};
  w.workflow.activities.push(task);
  session.activity = task;
  session.messages.push({entryId:uid(), sessionId:session.sessionId, actor:'user', kind:'message', focus, text:note, createdAt:Date.now()});
  session.updatedAt = Date.now();
  w.eligible = true;
  if (!productionQueue.includes(w)) productionQueue.push(w);
  navigate('studio');
  openChat({session});
}
function resumeReview(w, revision) {
  revision.status = 'cancelled';
  if (!w.importReport) return go('review-'+revision.stage);
  const index = creationGates.findIndex(([key])=>key===revision.stage);
  openItem(reviewStage(w, index, w.chapters.find(included)));
}
