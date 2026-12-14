(()=>{
  const css=`<style>
    .vc{--section:var(--space-6);--label-width:76px;line-height:1.7}
    .vc h3,.vc h2{margin-bottom:var(--space-3)}.vc .spread h2,.vc .spread h3{margin:0}
    .vc .section{border-top:1px solid var(--hairline);padding-top:var(--section);margin-top:var(--section)}
    .vc .tags{display:flex;flex-wrap:wrap;gap:var(--space-2)}
    .vc .tag{display:inline-flex;align-items:center;gap:var(--space-2);padding:var(--space-1) var(--space-3);font-size:var(--text-13);border-radius:var(--radius-control);background:var(--color-surface-container);color:var(--color-on-surface-variant)}
    .vc button.tag:hover,.vc .link:hover{color:var(--color-primary);background:var(--accent-wash)}
    .vc .link{display:inline-flex;align-items:center;gap:var(--space-1);color:var(--color-on-surface-variant);font-size:var(--text-13);border-radius:var(--radius-tag)}
    .vc-list{padding:var(--space-3)}.vc-list h3{padding:var(--space-3);margin:0;font-size:var(--text-13);color:var(--color-on-surface-variant)}
    .vc-list .row{min-height:64px;gap:var(--space-3)}.vc .mini{--tw:64px;--th:36px;border-radius:var(--radius-tag)}
    .vc .tile-grid{--cell:240px;gap:var(--space-5)}.vc .tile+p,.vc .tile+div{margin-top:var(--space-2)}
    .vc button:hover>.tile,.vc button:hover .swatch{outline:2px solid var(--accent-border-30);outline-offset:2px}
    .vc button[aria-pressed=true]>.tile,.vc button[aria-pressed=mixed]>.tile{outline:2px solid var(--color-primary);outline-offset:2px}
    .vc .tick{position:absolute;right:var(--space-2);top:var(--space-2);border-radius:var(--radius-tag);width:22px;height:22px;display:grid;place-items:center;background:var(--color-primary);color:var(--color-on-primary);box-shadow:0 0 0 2px var(--surface-raised)}
    .vc .art-button{position:relative;display:block}.vc .portrait img,.vc .look img{object-position:top}
    .vc :is(.gallery,.scene,.mini,.zoom,.swatch,.redraw-tile) img,.vc .swatch{object-position:center 20%}
    .vc img[src$="dengpo-standing.webp"]:not(.portrait img){object-position:center 6%}
    .vc.style-ref{padding-inline:var(--space-4)}.vc .pending-image{margin-block:var(--space-5)}
    .vc .pending-image .zoom{--th:min(360px,38vh);margin:0}
    .vc .pending-list{gap:var(--space-3)}.vc .pending-list .row{padding-block:var(--space-4)}
    .vc .pending-list .row+.row{margin-top:var(--space-2)}
    .vc .pending-list .row .stack{gap:var(--space-1)}
    .vc .location{--tw:clamp(304px,27vw,448px);--th:min(360px,40vh,calc(var(--tw) * 9 / 16))}.vc .place-top{gap:var(--space-6)}
    .vc .place-top h2,.vc .lead{font-size:var(--text-24)}.vc .place-top .kv{--label-width:52px;min-height:36px;padding-block:var(--space-1)}
    .vc .crosslinks{display:none}.vc-aside .row,.vc-aside .nav{padding-inline:var(--space-1)}
    .vc .gallery-grid{column-gap:var(--space-4);row-gap:var(--space-6)}.vc .gallery-grid img[src*="face-"]{object-position:center 38%}
    @media(min-width:1400px) and (max-width:1599px){.vc.gallery-pane{padding-inline:var(--space-4)}}
    .vc .gallery-grid button{align-self:start}.vc .gallery-grid button[aria-pressed=true] b{color:var(--color-primary)}
    .vc .prose{line-height:1.95;overflow-wrap:anywhere}.vc .note{padding:var(--space-5) 0;border-bottom:1px solid var(--hairline)}
    .vc table{width:100%;border-collapse:collapse;text-align:left}.vc :is(th,td){padding:var(--space-4) var(--space-2);border-bottom:1px solid var(--hairline)}.vc th{font-size:var(--text-13);font-weight:500;color:var(--color-on-surface-variant)}.vc td:first-child{font-weight:500}
    .vc .samples{grid-template-columns:repeat(2,240px);gap:var(--space-4)}.vc .style-body{max-width:880px;margin:auto;padding-block:var(--space-2)}
    .vc .samples{margin-top:var(--space-5)}
    .vc .vc-editor{gap:var(--space-5)}.vc-editor>.tabs{justify-self:start}
    .vc .vc-analysis{display:grid;gap:var(--space-4);padding-block:var(--space-4);border-block:1px solid var(--hairline)}
    .vc .vc-analysis .line{gap:var(--space-2)}.vc .vc-analysis>.line{gap:var(--space-6)}
    .vc .vc-reference{display:flex;flex-wrap:wrap;align-items:start;gap:var(--space-6);--label-width:48px}
    .vc .vc-reference>div{flex:1;min-width:320px}.vc .vc-reference .tabs button{padding-inline:var(--space-2)}
    .vc .vc-reference .scene{--tw:clamp(240px,20vw,360px);--th:calc(var(--tw)*9/16)}
    .vc .library-edit .vc-reference .scene img{object-position:center 16%}
    .vc .redraw-grid .standing-crop img,.vc .batch-list img{object-position:center top}
    .vc .gallery-grid .portrait-crop img,.vc .gallery-portrait img{object-position:center top}
    .vc .library-edit .kv:has(textarea),.vc .library-edit .kv:last-child{align-items:start}
    .vc .library-edit{align-items:start}.vc .library-edit .card{--section:var(--space-4)}
    .vc .vc-editor .tile-grid .spread{margin-top:var(--space-2)}.vc .vc-editor .kv{min-height:36px}
    .vc .vc-editor .tile-grid .tabs button{padding-inline:var(--space-2)}
    .vc .vc-editor .tags{align-items:center}.vc .vc-editor .tile-grid{--cell:240px}
    .vc .redraw-summary input[type=number]{width:88px}
    .vc .crosslinks .line{flex-wrap:wrap}.vc .crosslinks .line:has(.link){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-2)}
    @media(max-width:1399px){.vc .vc-reference{gap:var(--space-3)}.vc .vc-reference .scene{--tw:240px}.vc .vc-reference>div{min-width:300px}.vc .vc-reference .tabs button{padding-inline:var(--space-1)}}
    @media(max-height:820px){.vc .vc-editor{gap:var(--space-3)}.vc .vc-analysis{gap:var(--space-2);padding-block:var(--space-3)}.vc .vc-editor .kv{padding-block:var(--space-1)}}
    .vc .editable:empty:before{content:'写下你想要的画风（可选）';color:var(--color-on-surface-variant);pointer-events:none}
    .vc .library-edit textarea.field[rows="2"]{min-height:calc(3.4em + 2 * var(--space-3) + 2px);height:auto;field-sizing:content;overflow-wrap:anywhere}
    .vc .editable{cursor:text;border-radius:var(--radius-tag);padding:var(--space-2);margin:calc(-1 * var(--space-2));white-space:pre-wrap}
    .vc .editable:hover,.vc .editable:focus{background:var(--surface-sunken);outline:1px solid var(--hairline)}
    .vc .zoom{--th:min(420px,45vh);--tw:calc(var(--th) * 16 / 9);width:min(100%,var(--tw));height:auto;aspect-ratio:16/9;margin-inline:auto}
    .vc .zoom img{position:absolute;inset:0}.vc .zoom-button{width:100%;cursor:zoom-out}.vc .samples button{cursor:zoom-in}
    .vc .styles-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(272px,1fr));gap:var(--space-5);padding:var(--space-1)}
    .vc .style-card{padding:0;overflow:hidden}.vc .swatch{display:block;width:100%;aspect-ratio:16/9;max-height:210px;object-fit:cover}.vc .style-card .stack{padding:var(--space-4)}
    .vc .library-edit{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:var(--space-6);padding:var(--space-1)}.vc .field{width:100%}.vc textarea.field{height:104px;resize:vertical;padding:var(--space-3)}
    .vc .pick-grid{--cell:180px;gap:var(--space-5)}.vc .pick-grid button{text-align:center}.vc .impact{margin-top:var(--section);background:var(--surface-sunken);box-shadow:none}
    .vc .redraw-grid{--cell:160px;gap:var(--space-6) var(--space-5);margin-top:var(--space-5)}.vc .redraw-tile{--tw:160px;--th:120px}.vc .redraw-tile img{object-position:center 22%}
    .vc .redraw-grid .spread{margin-top:var(--space-2)}.vc .redraw-detail{grid-column:1/-1;padding-block:var(--space-4);border-block:1px solid var(--hairline)}
    .vc .redraw-detail .tile-grid{--cell:160px;gap:var(--space-5)}.vc .redraw-detail .spread{margin:0 0 var(--space-4)}.vc .redraw-summary{--label-width:60px}.vc .redraw-summary .kv{align-items:start}
    .vc .redraw-grid .art-button{display:grid;gap:var(--space-2);width:160px;text-align:left}
    .vc .redraw-grid .art-button b{font-size:var(--text-13);white-space:nowrap}
    .vc .redraw-detail .tile-grid{align-items:end;grid-template-columns:repeat(auto-fill,160px)}
    .vc .redraw-grid button[aria-pressed=true]>.tile{outline:2px solid var(--color-primary);outline-offset:1px}.vc .redraw-grid button[aria-pressed=true]>.tile:after{box-shadow:none}
    .vc .redraw-grid button[aria-pressed=mixed]>.tile{outline:1px solid var(--accent-border-30);outline-offset:1px}
    .vc .library-edit .kv:has(textarea){align-items:start}.vc .library-edit textarea{display:block;line-height:1.7;min-height:128px}
    .vc .redraw-detail .standing .redraw-tile{--th:calc(160px * 4 / 3)}.vc .redraw-detail .standing img{object-position:top}
    .vc .redraw-detail .faces .redraw-tile{--th:160px}.vc .redraw-detail .landscape .redraw-tile{--th:90px}
    .vc .redraw-grid{grid-auto-flow:row dense}.vc .batch-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:var(--space-4) var(--space-6)}
    .vc .batch-list .row{min-width:0;padding:var(--space-2)}.vc .batch-list .mini{--tw:60px;--th:45px}
    .vc .batch-list .row:hover{background:var(--accent-wash)}.vc .batch-list .row:not(:hover,:focus-within) .ib{opacity:0}
    @media(min-width:1600px){.vc{--section:var(--space-7)}.vc .style-body,.vc .reading{padding-block:var(--space-5)}.vc .pick-grid{gap:var(--space-7)}.vc .samples{gap:var(--space-6)}.vc .prose{font-size:var(--text-16)}.vc .gallery-grid{justify-content:start;gap:var(--space-7)}.vc .gallery-grid button{padding-bottom:var(--space-3)}}
    @media(max-width:1599px){.vc{--section:var(--space-5)}.vc-aside{display:none}.vc .crosslinks{display:flex;gap:var(--space-5);align-items:center}.vc .crosslinks .nav,.vc .crosslinks .row{width:auto;min-height:40px;padding:var(--space-1);gap:var(--space-2)}.vc .crosslinks svg{display:none}.vc .crosslinks .nav{display:grid;gap:0;height:auto}.vc .crosslinks .line{flex:1;justify-content:space-around}}
    @media(max-width:1399px){.vc .gallery-grid{gap:var(--space-5) var(--space-3)}.vc .place-top{gap:var(--space-4)}.vc .library-edit{grid-template-columns:minmax(0,1fr) 328px}.vc .pick-grid{gap:var(--space-4)}}
    @media(max-height:820px){.vc{--section:var(--space-4)}.vc .style-body{padding:0}.vc .note{padding-block:var(--space-3)}.vc :is(td,th){padding-block:var(--space-3)}}
  </style>`;
  const refresh=fn=>()=>{fn();render()};
  const section=(title,body)=>`<section class="section">${title?`<h3>${title}</h3>`:''}${body}</section>`;
  const tag=text=>`<span class="tag">${h(text)}</span>`;
  const tags=list=>`<div class="tags">${list.map(tag).join('')}</div>`;
  const link=(text,fn)=>`<button class="link" ${on(fn)}>${h(text)}${icon('arrow-up-right',14)}</button>`;
  const tick=half=>`<span class="tick">${icon(half?'minus':'check',15)}</span>`;
  const col=(body,w,classes='')=>pane(body,w,'vc '+classes);
  const row=(body,selected,fn)=>`<button class="row ${selected?'selected':''}" ${on(fn)}>${body}${selected?icon('check',14):''}</button>`;
  const mini=(image,title,sub,classes='')=>`${tile(image,'mini')}<span class="grow"><b>${h(title)}</b><div class="muted ${classes}">${h(sub)}</div></span>`;
  // These projections belong only to the seeded works, not future members of their series.
  const harborFixtures=new Set(harborSeries.volumes.flatMap(v=>v.works));
  const inScope=(w,chapterId)=>w.chapters.some(c=>c.chapterId===chapterId&&included(c));
  const activeIllustrations=w=>window.sourceIllustrations().filter(r=>{
    const c=volumes[r.volume]?.chapters[r.chapter];
    return c?.workId===w.workId&&included(c)&&w.chapters.indexOf(c)<=visibleThrough();
  });
  const bible=(key,title,view)=>register('bible-'+key,'设定集 · '+title,()=>{
    const {body,context,focus}=view();
    return css+t2({title:'设定集',tabs:bibleTabs(),actions:btn('让制作组改','message-circle',()=>openChat({context:context||title,focus:focus||{kind:'bible',id:currentWork().workId}}),'primary'),body});
  },{nav:'bible'});
  function jump(chapterId,sceneId){
    const w=currentWork(),c=w.chapters.find(c=>c.chapterId===chapterId);
    activateWork(w,chapterId);state.scene=Math.max(0,c.sceneData.findIndex(s=>s.sceneId===sceneId));go('script');
  }
  const chapterIndex=id=>currentWork().chapters.findIndex(c=>c.chapterId===id);
  function visibleThrough(){
    const cutoff=state.bibleCutoff;
    return cutoff?.volumeId===currentWork().volumeId&&cutoff.chapterId?chapterIndex(cutoff.chapterId):currentWork().chapters.length-1;
  }
  const usageLink=r=>{
    const i=chapterIndex(r.chapterId),scene=currentWork().chapters[i]?.sceneData.find(s=>s.sceneId===r.sceneId);
    return scene?link(`第 ${i+1} 章 · ${scene.name}`,()=>jump(r.chapterId,r.sceneId)):'';
  };
  function friend(id,relation){
    const i=characters.findIndex(c=>c[1]===id);
    return `<button class="row" ${on(()=>{state.character=i;go('bible')})}>${tile('face-'+id,'face')}<span class="grow">${characters[i][0]}${relation?`<div class="muted">${h(relation)}</div>`:''}</span>${icon('chevron-right',14)}</button>`;
  }
  function upload(done){
    const input=document.createElement('input');input.type='file';input.accept='image/*';
    input.onchange=()=>{const file=input.files[0];if(file){done(URL.createObjectURL(file),file);render()}};input.click();
  }
  function picture(asset,type,preview){
    const w=currentWork();
    const change=()=>upload((image,file)=>{
      if(!assetFlow.replace(w,asset,image,file)){URL.revokeObjectURL(image);toast('图片已变更，请重新选择')}
    });
    return tile(asset.img,type,asset.name,(preview?ib('放大预览','expand',preview):'')+ib('换成我的图','image-up',change)+ib('重画这张','brush',()=>{state.redraw=asset.assetId;go('redraw')}));
  }
  const sites=[
    {id:'harbor-pier',description:'港口西岸的木栈桥。潮水漫过最底下的两级台阶，桥头的煤油灯映在湿木板上。',variants:[['night','入夜'],['dusk','薄暮']],references:['cover-pier-seven'],relations:{awu:'在这里接送渡船乘客',guchao:'在栈桥上系缆、卸货'}},
    {id:'old-lighthouse',description:'雾港北岬的石阶沿礁石向上，尽头是守灯人的小屋。石墙里藏着一扇面海的门。',variants:[['night','暴雨'],['dusk','远眺']],references:['old-lighthouse'],relations:{dengpo:'负责点灯和守夜',awu:'靠灯光辨认航线'}},
    {id:'tide-bookshop',description:'码头后街的旧书店，推门就能闻到潮湿的纸味。铜制台灯照着临窗长桌。',variants:[['night','雨夜'],['dusk','窗外']],references:['tide-bookshop'],relations:{shenmo:'经营这家旧书店',awu:'常来查阅航海日志'}}
  ];
  const locationViews=new WeakMap();
  bible('places','地点',()=>{
    const w=currentWork(),available=assets(),limit=visibleThrough();
    if(!locationViews.has(w))locationViews.set(w,{related:0});
    const view=locationViews.get(w),{related}=view;
    const locations=sites.map(site=>{
      const items=available.filter(a=>a.locationId===site.id);
      const uses=[...new Map(items.flatMap(a=>a.usages).map(r=>[r.sceneId,r])).values()].filter(r=>chapterIndex(r.chapterId)<=limit).sort((a,b)=>chapterIndex(a.chapterId)-chapterIndex(b.chapterId));
      return {...site,items,uses,name:places.find(p=>p[1]===site.id)[0]};
    }).filter(site=>site.uses.length);
    const loc=locations.find(s=>s.id===view.placeId)||locations[0];
    if(!loc)return {body:col('<h3>当前范围没有已出场地点</h3>')};
    const {name,items,uses}=loc,base=items.find(a=>a.assetId===loc.id+':base');
    const list=locations.map(s=>row(mini(s.items.find(a=>a.assetId===s.id+':base')?.img||s.items[0].img,s.name,`第 ${chapterIndex(s.uses[0].chapterId)+1} 章出场`,'cut'),loc.id===s.id,refresh(()=>{view.placeId=s.id;view.large=null}))).join('');
    const groups=['相关角色','出现位置'];
    const actors=new Set(uses.flatMap(r=>w.chapters[chapterIndex(r.chapterId)].sceneData.find(s=>s.sceneId===r.sceneId)?.actors.map(a=>a.characterId)||[]));
    const links=[Object.entries(loc.relations).filter(([id])=>actors.has(id)).map(([id,text])=>friend(id,text)).join('')||'<p class="muted">暂无关联人物</p>',uses.map(usageLink).join('')];
    const preview=img=>refresh(()=>{view.placeId=loc.id;view.large=img});
    const top=`<div class="line place-top">${base?picture(base,'location',preview(base.img)):''}<div class="grow"><h2>${name}</h2><p class="prose">${loc.description}</p></div></div>`;
    const grid=`<div class="tile-grid">${items.filter(a=>a!==base).map(a=>`<div>${picture(a,'scene',preview(a.img))}<p class="muted">${a.caption}</p></div>`).join('')}</div>`;
    const inline=`<div class="section crosslinks">${tabs(groups,related,i=>{view.related=i;render()})}<div class="line">${links[related]}</div></div>`;
    const references=(w.placeReferences??={})[loc.id]??=loc.references.slice();
    const refs=`<div class="tags">${references.map(img=>`<button ${on(preview(img))}>${tile(img,'mini','地点参考图')}</button>`).join('')}${btn('上传参考图','image-up',()=>upload(image=>references.push(image)),'sm')}</div>`;
    const large=view.placeId===loc.id&&view.large;
    const content=large?`<button class="zoom-button" title="收起预览" ${on(preview(null))}>${tile(large,'zoom',name)}</button>`:top+section('昼夜与天气',grid)+section('',kv('参考图',refs))+inline;
    return {context:'地点 · '+name,focus:{kind:'location',id:loc.id,assetId:base?.assetId,objectRevision:base?.revision},body:col('<h3>地点</h3>'+list,240,'vc-list')+col(`<div class="reading">${content}</div>`)+col(`<h3>${groups[0]}</h3>${links[0]}${section(groups[1],`<div class="stack">${links[1]}</div>`)}`,300,'vc-aside')};
  });
  const scenes=[['cg:arrival','渡口的来客','阿雾在栈桥尽头回头，远处的灯塔刚刚亮起。'],['cg:float','玻璃浮标','阿雾在灯光下仔细端详捧在手里的浮标。']];
  let illustration;
  bible('gallery','插图',()=>{
    const w=currentWork(),limit=visibleThrough();
    const originals=activeIllustrations(w);
    const drawings=assets().filter(a=>a.type==='cg'&&!a.failed&&a.refs.some(i=>i<=limit)).map(a=>({...a,id:a.assetId,title:a.name,art:a.img,chapter:a.refs[0]}));
    const current=[...drawings,...originals].find(r=>r.id===illustration)||drawings[0]||originals[0];
    if(!current)return {body:col('<h3>当前范围没有插图</h3>')};
    const group=(title,items)=>!items.length?'':`<h3>${title}</h3><div class="tile-grid gallery-grid">${items.map(r=>{
      function show(){const y=$('.gallery-pane').scrollTop;illustration=r.id;render();$('.gallery-pane').scrollTop=y}
      return `<button class="art-button" aria-pressed="${r===current}" ${on(show)}>${tile(r.art,r.category==='角色'?'gallery portrait-crop':'gallery',r.title)}<div class="spread"><b class="cut">${h(r.title)}</b>${status(`第 ${r.chapter+1} 章`)}</div>${r===current?tick():''}</button>`;
    }).join('')}</div>`;
    const source=current.open;
    const usage=source?[]:current.usages.filter(r=>chapterIndex(r.chapterId)<=limit);
    const uses=source?current.uses.map(h):usage.map(usageLink);
    const actors=[...new Set(usage.flatMap(r=>w.chapters[chapterIndex(r.chapterId)].sceneData.find(s=>s.sceneId===r.sceneId)?.actors.map(a=>a.characterId)||[]))];
    const description=source?current.note:current.description;
    const attribution=source?kv('原书出处',link(`第 ${current.chapter+1} 章 · ${current.paragraph} 段`,current.open))+kv('参考用途',h(current.category))+kv('筛选',current.keep?'已保留':'已排除'):kv('来源','画师绘制');
    const detail=`<h2>${h(current.title)}</h2>${source?tile(current.art,current.category==='角色'?'gallery gallery-portrait':'gallery',current.title):picture(current,'gallery')}<p class="prose" style="margin-top:var(--space-4)">${h(description)}</p>${section('',attribution)}${uses.length?section('使用场次',`<div class="stack">${uses.join('')}</div>`):''}${actors.length?section('相关角色',actors.map(id=>friend(id)).join('')):''}`;
    return {context:'插图 · '+current.title,focus:{kind:'illustration',id:current.id,assetId:current.assetId,objectRevision:current.revision},body:col(group('剧情插图',drawings)+(drawings.length&&originals.length?section('',group('原书插图',originals)):group('原书插图',originals)),null,'gallery-pane')+col(detail,300)};
  });
  const glossary=[
    ['Mist Harbor','雾港','wù gǎng','沿海小镇的地名',0,1,'地名'],['Mist','阿雾','ā wù','人名，保留昵称',0,2,'人名'],['Tide Bell','潮钟','cháo zhōng','涨潮前半小时敲响的钟',0,4,'器物'],['Seventh Pier','第七码头','dì qī mǎ tóu','旧港区的专名',0,6,'地名'],['Silent','沈默','shěn mò','人名，不译作沉默',1,1,'人名'],['Tide Books','潮声书店','cháo shēng shū diàn','店名，意译',1,2,'地名'],['Old Light','旧灯塔','jiù dēng tǎ','指北岬的灯塔',2,1,'地名'],['Lamp Keeper','灯婆','dēng pó','当地人对守灯人的称呼',2,3,'人名'],['Glass Float','玻璃浮标','bō li fú biāo','渔具，非航标',5,3,'器物']
  ].map(([original,written,pronunciation,note,chapter,paragraph,category])=>({original,written,pronunciation,note,chapter,paragraph,category}));
  let world=2;
  bible('world','世界与术语',()=>{
    const w=currentWork(),limit=visibleThrough(),fixture=harborFixtures.has(w);
    const source=w.sourceLanguage||(fixture?'英语':''),target=w.creationSettings?.language||(fixture?'简体中文':'');
    const sections=['世界观','术语',...(source&&target&&source!==target?['译名表']:[])];
    if(world>=sections.length)world=0;
    const cite=r=>link(`第 ${r.chapter+1} 章 · ${r.paragraph} 段`,()=>window.citeSource(state.volume,r.chapter,r.paragraph));
    const list=sections.map((n,i)=>`<button class="nav ${world===i?'selected':''}" ${on(refresh(()=>world=i))}>${icon(['globe','book-text','languages'][i])}${n}</button>`).join('');
    const visible=i=>i<=limit&&w.chapters[i]&&included(w.chapters[i]);
    const terms=fixture?glossary.filter(r=>visible(r.chapter)):[];
    const notes=[['分卷大纲','入冬后，北岬接连收到没有署名的信。摆渡人从第七码头出发，循着灯火寻找寄信的人。',0],['人物关系','阿雾和顾潮自小相识，在码头上相互照应。',0],['时间线','初冬，沈默回到雾港，重新打开潮声书店的大门。',1],['伏笔','那把沾满铜绿的钥匙能打开面朝大海的门。阿雾第一次走进灯塔时，就知道门闩藏在哪里。',2]];
    const content=!fixture?`<p class="muted">暂无${sections[world]}内容</p>`:world===2?`<table><thead><tr>${['原文','译名','读法','备注','出处'].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${terms.map(r=>`<tr>${[r.original,r.written,r.pronunciation,r.note].map(x=>`<td>${h(x)}</td>`).join('')}<td>${cite(r)}</td></tr>`).join('')}</tbody></table>`:world?terms.map(r=>`<div class="note"><div class="spread"><h3>${r.written}　${status(r.category)}</h3>${cite(r)}</div><p class="prose">${r.note}</p></div>`).join(''):notes.filter(([, ,chapter])=>visible(chapter)).map(([name,text])=>`<article class="note"><h3>${name}</h3><p class="prose">${text}</p></article>`).join('');
    return {context:'世界与术语 · '+sections[world],body:col('<h3>世界与术语</h3>'+list,240,'vc-list')+col(`<div class="reading"><div class="spread" style="margin-block:var(--space-3) var(--space-5)"><h2 class="lead">${sections[world]}</h2>${world===2?tag(source+' → '+target):''}</div>${content}</div>`)};
  });
  let selectedPending;
  bible('pending','待确认',()=>{
    const w=currentWork(),items=pending(w.workId).filter(n=>!n.chapterId||inScope(w,n.chapterId)||n.refs?.some(r=>inScope(w,r.chapterId)));
    const current=items.find(n=>n.itemId===selectedPending?.itemId&&n.workId===selectedPending.workId)||items[0];
    if(!current)return {body:col('<div class="reading"><h2>待确认</h2><p class="muted">所有事项都已处理</p></div>')};
    const cards=items.map(n=>row(`${av(n.role,32)}<span class="grow stack"><b>${h(n.title)}</b><span class="muted">${roles[n.role]} · ${n.time}</span></span>`,n===current,refresh(()=>selectedPending=n))).join('');
    const failed=current.failedAttemptId,parts=(current.parts||[]).filter(p=>!p.result&&assetFlow.eligible(w,p.assetId));
    const position=inScope(w,current.chapterId)?current:current.refs?.find(r=>inScope(w,r.chapterId));
    const chapter=w.chapters[chapterIndex(position?.chapterId)];
    const candidates=parts.flatMap(part=>part.candidates.map(c=>tile(c.image,part.aspect==='portrait'?'look':part.aspect,part.label))).join('');
    const detail=`<div class="reading"><div class="spread"><h2 class="lead">${h(current.detail)}</h2>${status(failed?'出错':'待确认')}</div>
      <div class="pending-image">${candidates?`<div class="tags">${candidates}</div>`:current.image?tile(current.image,'zoom',current.detail):''}</div>
      ${chapter?kv('所在章节',link(`第 ${chapterIndex(position.chapterId)+1} 章 · ${chapter.name}`,()=>jump(position.chapterId,position.sceneId))):''}${kv('提交人',`<span class="line">${av(current.role)}${roles[current.role]}${status(current.time)}</span>`)}
      ${section(failed?'出错原因':'需要你确认',`<div class="stack"><p class="prose">${h(current.reason||current.title)}</p><div>${btn(failed?'处理出错图片':current.groupId?'挑选重画候选':'查看事项','arrow-right',()=>openItem(current))}</div></div>`)}</div>`;
    return {context:'待确认 · '+current.title,focus:{kind:'item',id:current.itemId,assetId:current.assetId,objectRevision:current.revision},body:col(`<div class="pending-list"><h3>待确认 · ${items.length}</h3>${cards}</div>`,300,'vc-list')+col(detail)};
  });

  const samples=['key-art','harbor-pier','old-lighthouse','tide-bookshop'];
  const free={name:'雾港夜色',images:samples,description:'用薄涂的水彩画出海雾，让远处的轮廓慢慢淡进灰蓝色里。人物的线条要清楚，衣料保留铅笔的笔触。夜景只在窗边和灯塔留一点暖黄，湿漉漉的木板映着灯光，不要把整条街照亮。',negativePrompts:['高饱和霓虹','厚重黑描边','塑料质感','大面积纯黑']};
  const types=['立绘','场景','剧情插图'];
  const steps=['识别参考图','提炼画风描述','生成样张'];
  const blankStyle=()=>({id:uid(),name:'',description:'',generatedDescription:'',negativePrompts:[],references:[],trials:[],mode:'样张',completed:0,status:'draft'});
  const original=(image,assetType='立绘')=>({id:uid(),origin:'original',image,assetType,gender:'未指定',age:'未指定',color:'彩色'});
  const sample=(image,sampleSource,sampleStatus='pending')=>({id:uid(),origin:'sample',image,sampleSource,sampleStatus});
  const originals=o=>o.references.filter(r=>r.origin==='original');
  const sampleList=o=>o.references.filter(r=>r.origin==='sample');
  const approved=o=>sampleList(o).filter(r=>r.sampleStatus==='confirmed');
  const library=[
    ['港湾薄暮','cover-pier-seven','剧情插图','用水彩铺出湿润的灰蓝色海岸，逆光勾勒人物的衣褶。远处建筑隐入雾中，近景清晰。'],
    ['纸星微光','cover-paper-stars','剧情插图','绘本般深蓝的夜色衬出纸灯柔软的光晕，人物表情细腻，纸面留有细小颗粒。'],
    ['山茶初雪','cover-camellia','场景','大片雪白留出呼吸感，墨色晕开远山，只用朱红点染近景的花与伞。'],
    ['远海灯火','old-lighthouse','场景','用厚涂表现礁石与乌云，偏暖的光束从层叠的海雾里透出来。'],
    ['窗边旧事','tide-bookshop','场景','家具和书页保留真实纹理，窗外是阴天的漫射光，桌上是一盏暖黄旧灯。'],
    ['雨后青石','harbor-pier','场景','湿润的青灰色石板衬出散开的倒影。控制明暗反差，用细线画近处的雨丝。'],
    ['铅笔速写','face-awu','立绘','用松散的铅笔线描绘发梢与衣领，纸张留白，阴影以细密排线过渡。'],
    ['航海手记','dengpo-standing','立绘','以泛黄纸张为底，保留铅笔草稿和水彩叠色。边缘略有磨损，细节集中在人物面部。']
  ].map(([name,image,type,description],i)=>{
    const item={...blankStyle(),id:'palette-'+i,name,description,generatedDescription:description.split('。')[0]+'。',negativePrompts:['过强反光','夸张透视','过度锐化'],references:[original(image,type),original('awu-standing')]};
    if(i===7)return {...item,completed:2,status:'failed',failure:'生成样张时图像服务中断，已保留完成的分析。'};
    const images=[image,...samples.filter(x=>x!==image).slice(0,3)];
    item.references.push(...images.map(img=>sample(img,'分析生成','confirmed')));
    return {...item,status:'ready',completed:3};
  });
  function snapshot(o){
    const references=o.mode==='原图'?originals(o):approved(o);
    return {id:o.id,name:o.name,description:o.description||o.generatedDescription,negativePrompts:[...o.negativePrompts],images:references.map(r=>r.image),image:references[0].image};
  }
  window.styleLibraryEntries=()=>library.filter(o=>o.status==='ready').map(snapshot);
  function createFromWork({workId,styleRef,name}){
    const source=findWork(workId).formalStyle;
    if(source.styleRef!==styleRef)return;
    const entry={...blankStyle(),name,description:source.description,negativePrompts:[...source.negativePrompts],status:'ready',completed:3};
    entry.references=source.images.map(image=>sample(image,'作品定稿','confirmed'));
    library.unshift(entry);
  }
  const visualWorks=new WeakMap();
  const freeStyle=w=>harborFixtures.has(w)?free:{name:w.name,description:'',images:[],negativePrompts:[]};
  function setFormalStyle(w,selection,styleRef){
    w.formalStyle=selection?{...structuredClone(selection),styleRef}:null;
    w.styleRef=styleRef;
    if(w===currentWork())state.styleRef=styleRef;
  }
  window.adoptAutomaticStyle=w=>{
    const selection=w.workStyleReference;
    setFormalStyle(w,selection,selection?uid():null);
    visualWorks.delete(w);
  };
  function visualState(){
    const w=currentWork(),reference=w.workStyleReference??null;
    if(!visualWorks.has(w)){
      if(!w.formalStyle&&harborFixtures.has(w))setFormalStyle(w,free,w.styleRef);
      const draft=structuredClone(reference||w.formalStyle||freeStyle(w));
      visualWorks.set(w,{draft,saved:false,confirmed:false,zoom:-1,reference});
    }
    const v=visualWorks.get(w);
    if(v.reference!==reference){
      v.reference=reference;v.draft=structuredClone(reference||freeStyle(w));
      v.confirmed=false;v.impact=null;v.zoom=-1;
    }
    return v;
  }
  const source=o=>o.id?'画风库 · '+o.name:'自由创作';
  function styleBody(o,confirm){
    const v=visualState();
    const preview=!o.images.length?'':!o.images[v.zoom]?`<div class="tile-grid samples">${o.images.map((img,i)=>`<button title="放大样张" ${on(refresh(()=>v.zoom=i))}>${tile(img,'scene',`样张 ${i+1}`)}</button>`).join('')}</div>`:`<button class="zoom-button" title="收起样张" ${on(refresh(()=>v.zoom=-1))}>${tile(o.images[v.zoom],'zoom','放大的样张')}</button>`;
    function editDescription(e){
      o.description=e.currentTarget.innerText;
      if(!v.confirmed)return;
      v.confirmed=v.saved=false;
      $('.compact-head .primary').outerHTML=btn(route==='revisit-visual'?'查看影响':'确认画风','check',confirm,'primary');
      $('.compact-head .btn:not(.primary)')?.remove();
    }
    const description=confirm?`<p class="prose editable" role="textbox" aria-label="画风描述" contenteditable="plaintext-only" ${on(editDescription,'input')}>${h(o.description)}</p>`:`<p class="prose">${h(o.description)}</p>`;
    return `<div class="style-body"><div class="spread"><h2 class="lead">${h(o.name)}</h2>${tag(source(o))}</div>${preview}${section('画风描述',description)}${o.negativePrompts.length?section('不要的写法',tags(o.negativePrompts)):''}</div>`;
  }
  bible('style','画风',()=>{
    const v=visualState(),w=currentWork(),o=w.formalStyle;
    const refs=activeIllustrations(w).filter(r=>r.keep&&r.category==='画风');
    const extra=refs.map(r=>`<button ${on(r.open)}>${tile(r.art,'scene',r.title)}<p class="muted">${h(r.title)}</p></button>`).join('');
    const keyArt=harborFixtures.has(w)?tile('key-art','scene'):'<p class="muted">暂无主视觉</p>';
    const content=o?styleBody(o):'<div class="reading"><h2>暂无定稿画风</h2></div>';
    return {context:o?'画风 · '+o.name:'画风',focus:{kind:'style',id:w.workId,objectRevision:w.styleRef},body:col(`<h3>主视觉</h3>${keyArt}${extra?section('补充参考',extra):''}${o?section('',btn('回看画风','palette',()=>{v.zoom=-1;go('revisit-visual')})):''}`,280,'style-ref')+col(content)};
  });
  let editing,entry,focus,tab,trial;
  function editEntry(item){
    entry=item;editing=item?structuredClone(item):blankStyle();focus=originals(editing)[0];tab=focus?0:1;
    if(!item)tab=0;
    trial={type:'立绘',reference:null,description:''};
  }
  function openEntry(item){editEntry(item);go('style-detail')}
  register('styles','画风库',()=>css+t1({title:'画风库',actions:search(library.length,q=>document.querySelectorAll('.style-card').forEach(el=>el.hidden=!el.innerText.includes(q)))+btn('新建画风','plus',()=>openEntry(null),'primary'),body:`<div class="vc"><div class="styles-grid">${library.map(item=>`<button class="card style-card" ${on(()=>openEntry(item))}><img class="swatch" src="${art(item.references[0].image)}" alt="${h(item.name)}"><div class="stack"><div class="spread"><h3>${h(item.name)}</h3>${icon('chevron-right')}</div><div class="muted">${item.status==='ready'?`${originals(item).length} 张参考图 · ${approved(item).length} 张已确认样张`:status('分析出错','alert')}</div></div></button>`).join('')}</div></div>`}));
  const input=(label,value,change,area=false)=>kv(label,area?`<textarea class="field" aria-label="${label}" ${on(e=>change(e.target.value),'input')}>${h(value)}</textarea>`:`<input class="field" aria-label="${label}" value="${h(value)}" ${on(e=>change(e.target.value),'input')}>`);
  const choice=(label,values,object,key,change)=>kv(label,tabs(values,values.indexOf(object[key]),i=>{if(values[i]===object[key])return;object[key]=values[i];change?.();render()}));
  function runAnalysis(o){
    if(o.status==='running'){o.status='paused';clearTimeout(o.timer);render();return}
    if(!originals(o).length)return toast('请先上传参考图');
    o.status='running';delete o.failure;
    function advance(){
      if(o.status!=='running')return;
      o.completed++;
      if(o.completed===2)o.generatedDescription=originals(o).map(r=>`${r.assetType} · ${r.color}`).join('、');
      if(o.completed===3){
        o.status='review';o.references.push(...originals(o).map(r=>sample(r.image,'原图预览')));
        if(editing===o)tab=1;
      }else o.timer=setTimeout(advance,850);
      if(editing===o&&route==='style-detail')render();
    }
    o.timer=setTimeout(advance,850);render();
  }
  function analysisBar(o){
    const running=o.status==='running';
    const action=running?'停止分析':o.failure?'重试这一步':o.status==='paused'?'继续分析':'开始分析';
    return `<div class="vc-analysis"><div class="spread"><h3>画风分析预览 · ${o.completed} / ${steps.length}</h3>${o.completed<3?btn(action,running?'circle-stop':'play',()=>runAnalysis(o),'sm'):status('本地预览 · 未调用模型')}</div><div class="line muted">${steps.map((text,i)=>`<span class="line ${i===o.completed&&o.failure?'danger':''}">${icon(i<o.completed?'circle-check':i===o.completed&&o.failure?'circle-alert':i===o.completed&&running?'circle-dot':'circle',14)}${text}</span>`).join('')}</div>${o.failure?`<p class="danger">${h(o.failure)}</p>`:''}</div>`;
  }
  function referencesPane(o){
    function invalidate(){clearTimeout(o.timer);o.status='draft';o.completed=0;delete o.failure;o.generatedDescription='';o.references=originals(o)}
    const add=()=>upload(image=>{invalidate();focus=original(image);o.references.push(focus)});
    function remove(){invalidate();o.references.splice(o.references.indexOf(focus),1);if(trial.reference===focus.id)trial.reference=null;focus=o.references[0];render()}
    const thumbs=originals(o).map(r=>`<button aria-pressed="${focus===r}" ${on(refresh(()=>focus=r))}>${tile(r.image,'mini',r.assetType)}</button>`).join('');
    const set=(label,values,key)=>choice(label,values,focus,key,invalidate);
    return `<div class="spread"><div class="tags">${thumbs}</div>${btn('上传参考图','image-up',add,'sm')}</div>${focus?`<div class="vc-reference">${tile(focus.image,focus.assetType==='立绘'?'portrait':'scene','当前参考图',ib('移除参考图','trash-2',remove))}<div>${set('分类',types,'assetType')}${focus.assetType==='场景'?'':set('性别',['未指定','女','男'],'gender')+set('年龄',['未指定','儿童','少年','成年','老年'],'age')}${set('颜色',['彩色','黑白'],'color')}</div></div>`:'<p class="muted">上传原图后可逐张设置分类与颜色。</p>'}`;
  }
  function samplesPane(o){
    const entries=sampleList(o);
    if(!entries.length)return '<p class="muted">分析完成后，在这里逐张确认样张。</p>';
    return `<div class="tile-grid">${entries.map(r=>`<div>${tile(r.image,'scene')}<div class="spread"><span class="muted">${r.sampleSource}</span>${tabs(['确认','弃用'],['confirmed','discarded'].indexOf(r.sampleStatus),i=>{r.sampleStatus=['confirmed','discarded'][i];render()})}</div></div>`).join('')}</div>`;
  }
  function trialsPane(o){
    const suggestions=['手提煤油灯的摆渡人，穿着浅灰色雨衣。','夜雾从木栈桥下升起，岸边亮着一盏灯。','渡船靠岸，少女回头望向灯塔。'];
    const index=types.indexOf(trial.type);
    function suggest(){trial.description=suggestions[index];render()}
    function polish(){trial.description=(trial.description.trim()||suggestions[index])+'突出近景轮廓，远处的光源在薄雾里自然散开。';render()}
    function draw(){
      if(!trial.description.trim())return toast('请填写画面描述');
      const reference=originals(o).find(r=>r.id===trial.reference);
      const image=reference?.image||trial.reference||approved(o)[0]?.image||originals(o)[0]?.image;
      if(!image)return toast('请先上传参考图');
      o.trials.unshift({...trial,id:uid(),image});render();
    }
    const refs=originals(o).filter(r=>r.assetType!=='场景');
    const pick=refs.map(r=>`<button aria-pressed="${r.id===trial.reference}" ${on(refresh(()=>trial.reference=trial.reference===r.id?null:r.id))}>${tile(r.image,'mini','选用人物参考')}</button>`).join('');
    const add=()=>upload(image=>trial.reference=image);
    const history=o.trials.map(t=>`<div class="line">${tile(t.image,t.type==='立绘'?'look':'scene','试画参考')}<div class="grow"><b>试画预览 · 未调用模型</b><p>${h(t.description)}</p></div>${ib('删除试画','trash-2',refresh(()=>o.trials.splice(o.trials.indexOf(t),1)))}</div>`).join('');
    return choice('素材类型',types,trial,'type',()=>trial.reference=null)+(index===1?'':kv('人物参考',`<div class="tags">${pick}${trial.reference&&!refs.some(r=>r.id===trial.reference)?tile(trial.reference,'mini'):''}${btn('上传','image-up',add,'sm')}</div>`))+input(index===0?'人物描述':'画面描述',trial.description,v=>trial.description=v,true)+`<div class="line">${btn('帮我润色','wand-sparkles',polish,'ghost')}${btn('帮我想一张','sparkles',suggest,'ghost')}<span class="grow"></span>${btn('生成试画','brush',draw)}</div>${history?section('试画结果',history):''}`;
  }
  register('style-detail','画风库 · 条目',()=>{
    if(!editing)editEntry(library[0]);
    const o=editing;
    function save(){
      if(!o.name.trim())return toast('请填写画风名称');
      if(o.completed!==3){tab=0;render();return toast('请先完成三步分析')}
      if(!approved(o).length){tab=1;render();return toast('请至少确认一张样张')}
      if(!originals(o).length)o.mode='样张';
      o.status='ready';if(entry)Object.assign(entry,o);else library.unshift(o);back('styles');toast('已保存画风');
    }
    const nav=tabs(['参考图','样张','手动试画'],tab,i=>{tab=i;render()});
    const left=`<div class="stack vc-editor">${nav}${tab===2?'':analysisBar(o)}${[referencesPane,samplesPane,trialsPane][tab](o)}</div>`;
    const negatives=kv('不要的写法',`<textarea class="field" rows="2" aria-label="不要的写法" ${on(e=>o.negativePrompts=e.target.value.split(/[、，,\n]/).map(x=>x.trim()).filter(Boolean),'input')}>${h(o.negativePrompts.join('、'))}</textarea>`);
    const form=input('名称',o.name,v=>o.name=v)+(originals(o).length?choice('参考方式',['样张','原图'],o,'mode'):'')+input('画风描述',o.description,v=>o.description=v,true)+negatives+(o.generatedDescription?kv('分析描述',h(o.generatedDescription)):'');
    const remove=entry?section('',`<div class="spread"><span class="muted">已引用的作品不变</span>${btn('删除画风','trash-2',()=>{library.splice(library.indexOf(entry),1);back('styles')},'ghost')}</div>`):'';
    return css+t1({title:entry?'管理画风':'新建画风',parent:'画风库',back:'styles',actions:btn(entry?.status==='ready'?'保存修改':'确认入库','check',save,'primary'),body:`<div class="vc"><div class="library-edit">${left}<div class="card">${form}${remove}</div></div></div>`});
  },{nav:'styles'});

  function painter(context,focus){return ib('跟画师说','message-circle',()=>openChat({role:5,context,focus}))}
  function applyPanel(affected,apply,cancel){
    const rows=affected.map(a=>`<div class="spread">${h(a.name)}${status(chapterLabel(a.refs))}</div>`).join('');
    return `<div class="card impact stack"><h3>受影响的画面 · ${affected.length} 张</h3>${rows||'<p class="muted">没有引用这一依据的画面。</p>'}<div class="tags">${btn('保留现有画面',null,()=>apply(false))}${affected.length?btn('重画以上画面','brush',()=>apply(true),'primary'):''}${btn('取消',null,refresh(cancel),'ghost')}</div></div>`;
  }
  function previewImpact(predicate){
    const ids=new Set(currentWork().chapters.filter(included).flatMap(c=>c.dependencies.filter(predicate).map(d=>d.assetId)));
    return assets().filter(a=>ids.has(a.assetId)&&!a.failed);
  }
  function startRedraw(selected,{reason='',ref='',count=1,candidateId}={}){
    const workId=currentWork().workId;
    const images=selected.map(a=>({...a,refs:a.usages}));
    const request={workId,images,reason,ref,count,candidateId};
    const group=assetFlow.startGroup(request);
    if(!group){render();toast('重画范围已变更，请重新选择');return false}
    state.redrawBatch=request;openItem(group);return true;
  }
  function applyImpact(affected,redraw,reason){
    const w=currentWork();
    const ids=new Set(affected.filter(a=>assetFlow.eligible(w,a.assetId)).map(a=>a.assetId));
    for(const id of ids){const asset=w.assets.get(id);if(asset)asset.stale=true}
    for(const c of w.chapters)if(included(c)){
      for(const d of c.dependencies)if(ids.has(d.assetId))d.stale=true;
    }
    if(redraw)startRedraw(affected,{reason});else{render();toast('已采用新依据，现有画面不变')}
  }
  function visual(revisit){
    const w=currentWork(),v=visualState(),draft=v.draft;
    const options=[freeStyle(w),...window.styleLibraryEntries()];
    function choose(o){v.draft=structuredClone(o);v.zoom=-1;v.saved=v.confirmed=false;v.impact=null;render()}
    const list=options.map((o,i)=>`${i===1?'<h3>画风库</h3>':''}${row(i?mini(o.images[0],o.name,`${o.images.length} 张参考`):`<span class="line grow">${icon('sparkles')}自由创作</span>`,draft.id===o.id,()=>choose(o))}`).join('');
    function commit(redraw){
      const affected=v.impact,changed=styleChanged();v.impact=null;v.confirmed=true;v.zoom=-1;
      const formal=draft.id||draft.images.length||draft.description.trim()?draft:null;
      setFormalStyle(w,formal,formal?(changed||!w.styleRef?uid():w.styleRef):null);
      v.reference=state.workStyleReference=w.workStyleReference=draft.id?structuredClone(draft):null;
      if(!revisit&&w.importReport)return advanceCreation(w,'visual');
      if(!revisit&&w.workflow.preparation?.route===route)stepCreation(w,'visual');
      if(affected)applyImpact(affected,redraw,'采用新画风');else{render();toast('画风已确认')}
    }
    function confirm(){
      if(!draft.description.trim()&&draft.images.length&&!draft.id)return toast('请填写画风描述');
      if(!revisit)return commit(false);
      v.impact=styleChanged()&&w.styleRef?previewImpact(d=>d.inputRef===w.styleRef):[];render();
    }
    function styleChanged(){
      const formal=w.formalStyle;if(!formal)return true;
      const differs=key=>draft[key].length!==formal[key].length||draft[key].some((value,i)=>value!==formal[key][i]);
      return draft.description!==formal.description||differs('negativePrompts')||differs('images');
    }
    function save(){createFromWork({workId:w.workId,styleRef:w.styleRef,name:w.formalStyle.name});v.saved=true;render();toast('已存入画风库')}
    const next=creationItem(w);
    const goBack=revisit||(!next&&w.workflow.stages.some(s=>s.title==='连续制作'&&s.status==='running'));
    const proceed=()=>goBack?back('studio'):go(next?.route||'review-characters',{replace:true});
    const actions=painter('画风 · '+draft.name,{kind:'style',id:w.workId,objectRevision:w.styleRef})+(v.confirmed&&!draft.id&&!v.saved&&draft.images.length?btn('存入画风库','save',save):'')+(v.confirmed?btn(goBack?'返回制作台':next?.title||'审阅主要角色','chevron-right',proceed,'primary'):v.impact?'':btn(revisit?'查看影响':'确认画风','check',confirm,'primary'));
    const body=v.impact?`<div class="reading"><h2>${h(draft.name)}</h2><p class="prose">${h(draft.description)}</p>${applyPanel(v.impact,commit,()=>v.impact=null)}</div>`:styleBody(draft,confirm);
    return css+t2({title:revisit?'回看画风':'画风审阅',context:w.name,back:'studio',actions,body:col('<h3>画风来源</h3>'+list,280,'vc-list')+col(body)});
  }
  function makeParts(w){
    if(!harborFixtures.has(w))return [];
    function part(characterId,outfitId,name,description,variants){
      const candidates=variants.map(([image,label,summary,status='passed'])=>({candidateId:uid(),image,label,inspection:{status,summary}}));
      return {characterId,outfitId,name,description,candidates,assetId:`${characterId}:${outfitId}`,chosen:candidates[0],inspection:candidates[0].inspection,adopted:null};
    }
    return [
      part('awu','standing','渡船雨衣','浅灰色防水外套，高领挡风，袖口有淡蓝色潮痕。',[
        ['awu-standing','雨衣 · 正面','袖口与领口符合造型说明。'],['awu-candidate-2','雨衣 · 侧身','披肩边缘清晰，雨衣层次完整。'],['awu-candidate-3','雨衣 · 迎风','袖口颜色与参考不一致，需要重画。','failed']]),
      part('awu','casual','岸上便装','宽松的浅色短外套，蓝色内衬。',[
        ['awu-candidate-3','便装 · 回望','肩线和蓝色内衬符合参考。'],['awu-candidate-2','便装 · 正面','仍在核对衣领细节。','pending']]),
      part('shenmo','standing','书店长衣','深灰长外套，袖口收窄。',[
        ['shenmo-standing','长衣 · 正面','深色长衣和手中的旧书清晰可见。'],['cover-pier-seven','长衣 · 回望','背景未移除，不能作为正式立绘。','failed']])
    ].filter(p=>w.assets.has(p.assetId)&&w.chapters.some(c=>included(c)&&c.dependencies.some(d=>d.assetId===p.assetId)));
  }
  window.requiredOutfits=makeParts;
  function characterReview(revisit){
    const w=currentWork(),v=visualState();
    const parts=(w.workflow.requiredParts??=makeParts(w)).filter(p=>assetFlow.eligible(w,p.assetId));
    if(!parts.includes(v.part))v.part=parts[0];
    const part=v.part;
    if(!part)return css+t2({title:'主要角色审阅',context:w.name,back:'studio',body:col('<p class="muted">还没有需要确认的造型。</p>')});
    const {characterId,outfitId,chosen,assetId}=part;
    const person=characters.findIndex(c=>c[1]===characterId),[name,,job,,,appearance]=characters[person];
    const locked=!revisit&&!!part.adopted,remaining=parts.find(p=>!p.adopted);
    function choosePart(p){v.part=p;v.castImpact=null;render()}
    const list=parts.map(p=>row(`${tile('face-'+p.characterId,'face')}<span class="grow"><b>${characters.find(c=>c[1]===p.characterId)[0]}</b><div class="muted">${p.name} · ${revisit||p.adopted?'已采用':'待确认'}</div></span>`,part===p,()=>choosePart(p))).join('');
    const refs=w.characterReferences[characterId];
    const showRefs=`<div class="stack">${refs?.body||refs?.face?`<div class="line" style="gap:var(--space-1)">${refs.body?tile(refs.body,'look','全身参考'):''}${refs.face?tile(refs.face,'expression','脸部参考'):''}</div>`:''}${refs?.notes?`<p class="prose">${h(refs.notes)}</p>`:''}${btn('全身与脸部参考','image-plus',()=>{state.character=person;state.bibleTab='资料';go('bible')},'sm')}</div>`;
    const candidates=(locked?[part.adopted]:part.candidates).map(c=>`<button class="art-button" aria-pressed="${c===chosen}" ${on(refresh(()=>{part.chosen=c;part.inspection=c.inspection;v.castImpact=null}))}>${tile(c.image,'portrait',c.label)}<p>${c.label}</p>${c===chosen?tick():''}</button>`).join('');
    function redrawCandidate(){state.redraw=assetId;state.candidate={workId:w.workId,assetId,candidateId:chosen.candidateId,image:chosen.image,label:chosen.label};go('redraw')}
    function adopt(redraw){
      const affected=v.castImpact;v.castImpact=null;part.adopted=chosen;
      const asset=w.assets.get(assetId);
      if(asset.image!==chosen.image)assetFlow.replace(w,asset,chosen.image);
      if(revisit)return applyImpact(affected,redraw,'采用新造型 · '+part.name);
      const next=parts.find(p=>!p.adopted);v.part=next||part;
      if(!next&&w.importReport)return advanceCreation(w,'characters');
      if(!next&&w.workflow.preparation?.route===route)stepCreation(w,'characters');
      render();toast('已采用'+name+'的'+part.name);
    }
    function preview(){
      if(!revisit)return adopt(false);
      v.castImpact=chosen.image===w.assets.get(assetId).image?[]:previewImpact(d=>d.characterId===characterId&&d.outfitId===outfitId&&d.assetId!==assetId);render();
    }
    const canAdopt=['passed','skipped'].includes(part.inspection.status);
    const actions=painter(`${name} · ${part.name} · ${chosen.label}`,{kind:'character',id:characterId,assetId,objectRevision:w.assets.get(assetId).revision,candidateId:chosen.candidateId})+(locked?btn(remaining?'下一个造型':'返回制作台','chevron-right',()=>remaining?choosePart(remaining):back('studio'),'primary'):v.castImpact?'':btn(revisit?'查看影响':'采用造型','check',canAdopt?preview:null,'primary'));
    const inspection=`<div class="line"><span class="grow ${part.inspection.status==='failed'?'danger':''}">${h(part.inspection.summary)}</span>${btn(part.inspection.status==='failed'?'重出候选':'基于这张修改','brush',redrawCandidate,'sm')}</div>`;
    const body=`<div class="reading"><h2 class="lead">${name} · ${part.name}</h2>${kv('身份',job)}${kv('外貌',appearance)}${section(locked?'已采用的造型':'造型候选',`<div class="tile-grid pick-grid">${candidates}</div>`)}${v.castImpact?applyPanel(v.castImpact,adopt,()=>v.castImpact=null):section('',kv('造型说明',part.description)+kv('美术监修',inspection))}</div>`;
    return css+t2({title:revisit?'回看主要角色':'主要角色审阅',context:w.name,back:'studio',actions,body:col('<h3>主要角色</h3>'+list+section('参考资料',showRefs),240,'vc-list')+col(body)});
  }
  for(const revisit of [false,true]){
    const prefix=revisit?'revisit-':'review-',label=revisit?'回看 · ':'审阅 · ';
    register(prefix+'visual',label+'画风',()=>visual(revisit),{nav:'studio',escape:()=>{const v=visualState();if(v.zoom>=0||v.impact){v.zoom=-1;v.impact=null;render()}else back('studio')}});
    register(prefix+'characters',label+'主要角色',()=>characterReview(revisit),{nav:'studio'});
  }

  function assets(){
    const w=currentWork(),list=[],openFailures=pending(w.workId).filter(n=>n.failedAttemptId);
    if(!harborFixtures.has(w))return list;
    function add(assetId,name,type,fields){
      const asset=w.assets.get(assetId),failure=openFailures.find(f=>f.assetId===assetId);
      if((!asset&&!failure)||!assetFlow.eligible(w,assetId))return;
      const usages=assetFlow.refs(w,assetId);
      const refs=[...new Set(usages.map(r=>chapterIndex(r.chapterId)).filter(i=>i>=0))];
      const old=asset?.stale||w.chapters.some(c=>included(c)&&c.dependencies.some(d=>d.assetId===assetId&&d.stale));
      const aspect=type==='standing'?'portrait':type==='faces'?'expression':'scene';
      list.push({workId:w.workId,assetId,revision:asset?.revision??0,img:asset?.image||failure.image,type,aspect,refs,usages,old,failed:!!failure,itemId:failure?.itemId,itemRevision:failure?.revision,failedAttemptId:failure?.failedAttemptId,name,...fields});
    }
    characters.forEach(([name,characterId],character)=>{
      add(characterId+':standing',name+' · 立绘','standing',{character,characterId});
      add(characterId+':face',name+' · 平静','faces',{character,characterId});
    });
    for(const [key,caption,type] of [['rain','渡船雨衣','standing'],['casual','岸上便装','standing'],['alert','警觉','faces'],['surprise','惊讶','faces']])add('awu:'+key,'阿雾 · '+caption,type,{character:0,characterId:'awu'});
    places.forEach(([name,locationId],place)=>{
      add(locationId+':base',name+' · 基准图','landscape',{locationId,place});
      for(const [variantId,caption] of sites.find(s=>s.id===locationId).variants)add(`${locationId}:${variantId}`,name+' · '+caption,'landscape',{place,locationId,variantId,caption});
    });
    for(const [id,title,description] of scenes)add(id,title,'cg',{description});
    return list;
  }
  function chapterLabel(numbers){
    const ranges=[];
    for(const i of [...new Set(numbers)].sort((a,b)=>a-b)){
      const last=ranges.at(-1);if(last&&last[1]+1===i)last[1]=i;else ranges.push([i,i]);
    }
    return ranges.map(([a,b])=>a===b?`第 ${a+1} 章`:`第 ${a+1} 至 ${b+1} 章`).join('、');
  }
  let scope=0,filter=0,expanded=-1,anchor=-1,reason='',ref='',chosen=new Set(),targets=new Set(),workId,candidate,count=1;
  function redraw(){
    const w=currentWork(),chapters=w.chapters,all=assets();
    if(workId!==w.workId||state.redraw!=null||state.redrawChapter!=null){
      workId=w.workId;scope=state.redraw?3:0;filter=0;anchor=expanded=-1;reason=ref='';count=1;
      candidate=state.candidate?.workId===workId&&state.candidate.assetId===state.redraw?state.candidate:null;
      const index=inScope(w,state.redrawChapter)?chapterIndex(state.redrawChapter):-1;
      const prefill=all.filter(a=>scope?a.assetId===state.redraw:a.refs.includes(index));
      chosen=new Set(prefill.map(a=>a.assetId));targets=new Set(index<0?[]:[index]);
      delete state.redraw;delete state.redrawChapter;delete state.candidate;
    }
    const eligibleIds=new Set(all.map(a=>a.assetId));
    for(const id of chosen)if(!eligibleIds.has(id))chosen.delete(id);
    for(const i of targets)if(!chapters[i]||!included(chapters[i]))targets.delete(i);
    const selected=all.filter(a=>chosen.has(a.assetId)),refs=selected.flatMap(a=>a.refs);
    const direct=new Set(selected.flatMap(a=>a.refs.some(i=>targets.has(i))?a.refs.filter(i=>targets.has(i)):a.refs));
    const used=refs.filter(i=>!direct.has(i));
    const visible=all.filter(a=>!filter||(filter===1?a.old:a.failed));
    const groups=[];
    function group(label,sub,img,i,items){if(items.length)groups.push({label,sub,img,i,items})}
    if(scope===0)chapters.forEach((c,i)=>{if(included(c))group(`第 ${i+1} 章`,c.name,c.art,i,visible.filter(a=>a.refs.includes(i)))});
    if(scope===1)characters.forEach(([name,id],i)=>group(name,'','face-'+id,i,visible.filter(a=>a.character===i)));
    if(scope===2)places.forEach(([name,img],i)=>group(name,'',img,i,visible.filter(a=>a.place===i)));
    if(scope===3)visible.forEach((a,i)=>group(a.name,'',a.img,i,[a]));
    function update(fn){const top=$('.redraw-main').scrollTop;fn();render();$('.redraw-main').scrollTop=top}
    function select(items,value){for(const a of items)value?chosen.add(a.assetId):chosen.delete(a.assetId)}
    function choose(g,e){update(()=>{
      const range=!scope&&e.shiftKey&&anchor>=0;
      const adding=range||!g.items.every(a=>chosen.has(a.assetId));
      for(const group of range?groups.filter(x=>x.i>=Math.min(g.i,anchor)&&x.i<=Math.max(g.i,anchor)):[g]){
        select(group.items,adding);if(!scope)adding?targets.add(group.i):targets.delete(group.i);
      }
      anchor=g.i;
    })}
    function expandedRows(group){
      const rows={standing:[],faces:[],landscape:[]};
      for(const item of group.items){
        const key=item.type==='cg'?'landscape':item.type;
        rows[key].push(card(item.name,item.img,[item],()=>update(()=>{
          select([item],!chosen.has(item.assetId));if(!scope)targets.add(group.i);
        }),key));
      }
      return `<div class="tile-grid">${rows.standing.join('')}${rows.faces.join('')}${rows.landscape.join('')}</div>`;
    }
    function card(label,img,items,fn,type=''){
      const n=items.filter(a=>chosen.has(a.assetId)).length,half=n>0&&n<items.length;
      return `<button class="art-button ${type}" aria-pressed="${half?'mixed':!!n}" ${on(fn)}>${tile(img,'redraw-tile',label)}${n?tick(half):''}<b>${h(label)}</b></button>`;
    }
    const grid=groups.map(g=>{
      const count=g.items.filter(a=>chosen.has(a.assetId)).length;
      const title=g.sub?`${g.label} · ${g.sub}`:g.label;
      const more=scope===3?'':`<div class="spread"><span class="muted">${count}/${g.items.length} 张</span>${ib(expanded===g.i?'收起图片':'展开图片',expanded===g.i?'chevron-up':'chevron-down',()=>{update(()=>expanded=expanded===g.i?-1:g.i);$('.redraw-detail h3')?.scrollIntoView({block:'nearest'})})}</div>`;
      const detail=expanded===g.i?`<div class="redraw-detail"><div class="spread"><h3>${h(title)}</h3>${btn(count===g.items.length?'取消全选':'全选',null,e=>choose(g,e),'ghost sm')}</div>${expandedRows(g)}</div>`:'';
      return `<div>${card(title,g.img,g.items,e=>choose(g,e),scope===3&&g.items[0].type==='standing'?'standing-crop':'')}${more}</div>${detail}`;
    }).join('');
    const filterTabs=tabs(['全部','只看过期','只看出错'],filter,i=>{filter=i;anchor=expanded=-1;render()});
    const picked=expanded<0&&scope!==3&&selected.length?section('已选图片',`<div class="batch-list">${selected.map(a=>`<div class="row">${mini(a.img,a.name,chapterLabel(a.refs))}${ib('移出重画范围','x',()=>update(()=>chosen.delete(a.assetId)))}</div>`).join('')}</div>`):'';
    const main=`<div class="spread"><h2>${[h(volumes[state.volume].name),'角色造型与表情','地点与变体','全部图片'][scope]}</h2>${filterTabs}</div><div class="tile-grid redraw-grid">${grid||'<p class="muted">没有符合条件的图片</p>'}</div>${picked}`;
    const reasonTags=['画风不符','造型不一致','构图不合适','光影不自然'];
    const cast=[...new Set(selected.filter(a=>a.character!=null).map(a=>characters[a.character][0]))];
    const reasonForm=`<div class="stack"><div class="tags">${reasonTags.map(text=>`<button class="tag" ${on(()=>{reason=reason?reason+'，'+text:text;$('.redraw-summary textarea').value=reason})}>${text}</button>`).join('')}</div><textarea class="field" placeholder="告诉画师哪里需要调整…" ${on(e=>reason=e.target.value,'input')}>${h(reason)}</textarea>${ref?tile(ref,'scene','参考图',ib('移除参考图','x',()=>update(()=>{URL.revokeObjectURL(ref);ref=''}))):btn('添加参考图','image-plus',()=>upload(url=>ref=url))}</div>`;
    const countSummary=selected.length?kv('涉及章节',chapterLabel(direct))+(cast.length?kv('相关角色',cast.join('、')):'')+(used.length?kv('其他使用',chapterLabel(used)):'')+'<p class="muted">共用图片只画一次，采用前保留当前图。</p>':'<p class="muted">在左侧选择需要重画的图片。</p>';
    const base=candidate&&chosen.has(candidate.assetId)?candidate:null;
    const source=base?`<div class="line">${tile(base.image,'look')}<b>${h(base.label)}</b>${ib('不使用这张候选','x',()=>update(()=>candidate=null))}</div>`:'';
    const quantity=kv('每张候选',`<input type="number" min="1" step="1" class="field" value="${count}" aria-label="每张候选数量" ${on(e=>count=e.target.valueAsNumber,'input')}>`);
    const summary=`<div class="redraw-summary"><div class="spread"><h2>将重画 ${selected.length} 张</h2>${chosen.size?btn('清空',null,()=>update(()=>{chosen.clear();targets.clear()}),'ghost sm'):''}</div>${source}${countSummary}${quantity}${section('重画原因',reasonForm)}</div>`;
    function startBatch(){
      if(!Number.isInteger(count)||count<1)return toast('请填写正整数');
      if(!startRedraw(selected,{reason,ref,count,candidateId:base?.candidateId}))return;
      chosen.clear();targets.clear();reason=ref='';expanded=anchor=-1;candidate=null;count=1;
    }
    const hint='点击选择章节，按住 Shift 再点可连选。展开章节可单独挑图。';
    return css+t2({title:'重画',context:work,back:'studio',tabs:tabs(['按章节','按角色','按地点','单张'],scope,i=>{scope=i;anchor=expanded=-1;render()}),actions:(scope?'':ib(hint,'info',()=>toast(hint)))+btn('开始重画','brush',selected.length?startBatch:null,'primary'),body:col(main,null,'redraw-main')+col(summary,300)});
  }
  register('redraw','重画',redraw,{nav:'studio'});
})();
