(()=>{
  let expanded;
  const css=`<style>
    .compare-main{background:var(--surface-sunken)}.comparison-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(440px,100%),1fr));gap:var(--space-5)}
    .comparison{padding:var(--space-px-20);--ratio:3/4;min-width:0}.comparison.expression{--ratio:1}.comparison.scene{--ratio:16/9;order:1}
    .compare-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-4);margin-top:var(--space-4);justify-items:start;align-items:center;height:252px}
    .compare-pair button{text-align:center;color:var(--color-on-surface-variant);font-size:var(--text-13);width:min(100%,calc(220px * var(--ratio)))}.compare-pair [aria-pressed=true]{color:var(--color-primary);font-weight:500}
    .compare-image{position:relative;display:block;aspect-ratio:var(--ratio);border-radius:var(--radius-inset);margin-bottom:var(--space-3)}
    .compare-image img{display:block;width:100%;height:100%;max-height:220px;object-fit:cover;border-radius:inherit;object-position:top}
    .compare-image span{position:absolute;right:var(--space-2);top:var(--space-2);display:grid;place-items:center;width:24px;height:24px;color:var(--color-on-primary);background:var(--color-primary);border-radius:var(--radius-tag);box-shadow:0 0 0 2px var(--surface-raised)}
    .compare-pair [aria-pressed=true] .compare-image{outline:2px solid var(--color-primary);outline-offset:2px}.compare-pair [aria-pressed=false]:hover .compare-image{outline:2px solid var(--accent-border-30);outline-offset:2px}
    .comparison h3{min-width:0}.compare-usage{white-space:nowrap;font-size:var(--text-13)}.compare-usage:hover{color:var(--color-primary);text-decoration:underline}.comparison .spread{gap:var(--space-2)}
    .compare-all .compare-pair{grid-template-columns:repeat(auto-fill,minmax(min(100%,calc(220px * var(--ratio))),1fr));height:auto;gap:var(--space-6)}.compare-all .compare-pair button{align-self:start}.compare-all .compare-pair p{margin-top:var(--space-2)}
    .compare-note{margin-top:var(--space-5)}.compare-uses{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:var(--space-3);margin-top:var(--space-4)}
    @media(min-width:1720px){.comparison-grid .comparison.scene{grid-column:span 2}.comparison-grid .comparison.scene>*{max-width:800px}}
    @media(max-height:820px){.compare-main{padding:var(--space-4)}.comparison-grid{gap:var(--space-4)}.comparison{padding:var(--space-3) var(--space-4)}.compare-pair{margin-top:var(--space-3)}.compare-image{margin-bottom:var(--space-2)}}
  </style>`;
  function view(){
    const w=currentWork(),groups=candidateGroups.filter(g=>g.workId===w.workId);
    const group=state.itemId?groups.find(g=>g.itemId===state.itemId):groups.find(g=>['pending','running'].includes(g.status));
    if(!group||state.groupId&&state.groupId!==group.groupId||!['pending','running'].includes(group.status))return t2({title:'重画候选',back:'studio',body:pane('<h2>没有待选的候选图</h2>')});
    const {workId,itemId,groupId,revision}=group,ref={workId,itemId,groupId,revision};
    const parts=group.parts.filter(p=>!p.result&&assetFlow.eligible(w,p.assetId)),focus=parts.find(p=>p===expanded);
    if(!parts.length)return t2({title:'重画候选',back:'studio',body:pane('<h2>没有待选的候选图</h2>')});
    const running=parts.filter(p=>p.status==='running'),selected=parts.filter(p=>p.pick&&p.status==='pending');
    function show(p){expanded=p;render()}
    function retry(p){assetFlow.retryPart(ref,p.assetId);render()}
    function stop(){assetFlow.stopGroup(ref);render();toast('已停止未完成的重画，交付的候选图已保留')}
    function commit(discard){
      const selection=parts.filter(p=>p.status!=='running').map(p=>({assetId:p.assetId,candidateId:discard?null:p.pick,keep:discard||!p.pick}));
      const receipt=assetFlow.commit(ref,selection);
      if(receipt.status==='stale'){render();toast('这组候选已更新，请重新查看');return}
      const kept=receipt.results.filter(r=>r.kept).length;
      const summary=`已采用 ${receipt.writes.length} 张 · 保留当前图 ${kept} 张`;
      if(receipt.status==='partial'){
        expanded=undefined;render();toast(`${summary} · ${group.detail}`);
      }else{back('studio');toast(discard?'已保留全部当前图，结束这组候选':summary)}
    }
    function card(p){
      const all=focus===p,uses=assetFlow.usage(w,p.assetId),current=w.assets.get(p.assetId)?.image??p.current;
      const active=p.status==='pending'&&(p.candidates.find(c=>c.candidateId===p.pick)||p.candidates[0]);
      const stale=active&&assetFlow.issue(w,p.assetId,active);
      const error=p.error||stale;
      function option(candidate,index){
        const image=candidate?.image??current,id=candidate?.candidateId??null,chosen=(p.pick??null)===id;
        const label=!candidate?'保留当前图':all?`候选 ${index+1}`:'采用候选图';
        const problem=candidate&&assetFlow.issue(w,p.assetId,candidate);
        function choose(){p.pick=id;if(p.status==='pending')p.error=null;render()}
        return `<button aria-pressed="${chosen}" ${on(choose)}><span class="compare-image"><img alt="${h(p.label)} · ${label}" src="${h(art(image))}">${chosen?`<span>${icon('check',16)}</span>`:''}</span><span>${label}</span>${all&&problem?`<p class="danger">${h(problem)}</p>`:''}</button>`;
      }
      const busy=p.status==='running',progress=w.manualStop?'继续制作后执行':p.task?.status==='running'?'正在重画':p.task?.status==='checking'?'正在监修':'已排队';
      const outdated=w.assets.get(p.assetId)?.stale||w.chapters.some(c=>included(c)&&c.dependencies.some(d=>d.assetId===p.assetId&&d.stale));
      const detail=busy?progress:error||`${outdated?'当前图过期 · ':''}${p.candidates.length} 张候选`;
      const note=`<div class="stack"><b>${h(detail)}</b>${busy?'':btn('重新出图','rotate-cw',()=>retry(p))}</div>`;
      const choices=busy||!active?note:all?p.candidates.map(option).join(''):option(active);
      const heading=all?`<span class="muted">${uses.summary}</span>`:`<button class="muted compare-usage ${error?'danger':''}" ${on(()=>show(p))}>${h(error?'查看问题':detail)} · ${uses.summary} ${icon('chevron-right',14)}</button>`;
      const more=all?`${error&&active&&!busy?`<div class="line compare-note"><p class="danger">${h(error)}</p>${btn('重新出图','rotate-cw',()=>retry(p))}</div>`:''}<h3 class="compare-note">使用位置</h3><div class="compare-uses muted">${uses.rows.map(text=>`<p>${h(text)}</p>`).join('')||'尚未用于任何场次'}</div>`:'';
      return `<section class="card comparison ${p.aspect} ${all?'compare-all':''}"><div class="spread"><h3 class="cut" title="${h(p.label)}">${h(p.label)}</h3>${heading}</div><div class="compare-pair">${current?option(null):''}${choices}</div>${more}</section>`;
    }
    const actions=focus?btn('返回全部候选',null,()=>show(null),'primary'):running.length?btn('停止重画',null,stop):btn('全部保留当前图',null,()=>commit(true),'ghost')+btn(`应用选择 · 采用 ${selected.length} 张`,'check',()=>commit(false),'primary');
    const body=focus?card(focus):`<div class="comparison-grid">${parts.map(card).join('')}</div>`;
    return css+t2({title:'重画候选',back:'studio',context:`${w.name} · ${parts.length} 张图`,actions,body:pane(body,null,'compare-main')});
  }
  register('redraw-candidates','重画候选',view,{nav:'studio'});
})();
