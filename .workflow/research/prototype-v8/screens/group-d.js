const playerDefaults={textMillisecondsPerCharacter:70,autoPlaySpeedMultiplier:1,fontSize:22,dialogueOpacity:.85,dialogueStyle:'gradient',skipRead:true,fullscreen:false};
state.playerDefaults=playerDefaults;
window.playbackRanges={textMillisecondsPerCharacter:[0,150,1],autoPlaySpeedMultiplier:[.25,3,.05],fontSize:[14,48,1],dialogueOpacity:[0,1,.05]};
state.notifications={confirm:true,attention:true,chapterReady:true,workDone:true,sound:false};
(()=>{
  const languages=['简体中文','繁体中文','英语','日语','韩语','法语','德语','西班牙语'];
  const slots={fast:'快速模型',main:'主模型',writing:'写作模型',visual:'视觉模型',image:'图片模型'};
  const roleKeys=['producer','archivist','writer','reviewer','director','painter','art_supervisor'];
  const formats={'openai-completions':'OpenAI Chat Completions','openai-responses':'OpenAI Responses','anthropic-messages':'Anthropic Messages'};
  const quality={high:'高',medium:'中',low:'低'};
  const duties=['统筹制作，安排章节进度，协调各职务交付。','核对原文和目录，整理人物关系、术语与出处。','从原文提炼场次，用角色的语气写对白，保留关键情节。','核对剧本与原文，指出遗漏、矛盾和不自然的对白。','按剧本安排镜头、出场人物、动作和转场。','按画风和图清单绘制立绘、场景与剧情插图。','逐张对照画风与角色设定，检查形象和空间关系。'];
  const toolInfo={
    source_read:['读取原文','按章节和段落核对原作。'],source_read_notes:['读取批注','查看随原文保存的批注。'],source_search:['检索原文','按词句定位原作中的出处。'],
    source_edit_volumes:['调整分卷分章','整理目录、分卷和段落归属。'],source_screen_illustrations:['筛选原作插图','核对原书插图的位置和用途。'],
    bible_read:['读取设定','查看角色、地点和术语设定。'],bible_search:['检索设定','按名称或关键词查找条目。'],bible_write:['写入设定','将核实的事实写入设定集。'],bible_resolve_conflict:['裁决冲突','核对出处，处理不一致的记录。'],
    script_read_chapter:['读取章节剧本','查看当前章已交付的剧本。'],script_read_context:['相邻章节衔接','读取上一章结尾与下一章开头。'],edit_scene:['编辑场景','按创作者的意见修改指定场次。'],
    assets_read:['查询美术资产','核对可用素材和引用位置。'],art_direct:['提交舞台调度与资产规划','交付演出安排和图清单。'],art_paint:['绘制候选图','按画面要求生成候选。'],art_inspect:['美术视觉验收','对照参考图检查画面并提交结论。'],
    review_submit:['提交审校结论','说明本轮审校结果。'],review_return_to_writer:['退回编剧','把需要修改的段落和依据交给编剧。'],
    rules_list:['查看规则','读取适用的创作规则。'],rules_write:['维护规则','添加或调整创作规则。'],writer_config_read:['读取编剧配置','核对当前文风与输出约束。'],writer_config_write:['更新编剧配置','调整本作使用的编剧要求。'],
    workflow_read_plan:['读取流程','查看有效步骤和门禁。'],workflow_update_plan:['调整流程','调整步骤、门禁和职责分配。'],workflow_update_work_settings:['修改作品设置','更新本作的制作选项。'],workflow_control:['控制制作','停止或继续本作的制作。'],workflow_dispatch:['发起返工','按已确认的范围重新制作。'],
    crew_sync_report:['同步进展','向制片说明本次工作的进展。'],crew_propose_downstream:['提议下游重做','指出需要同步更新的后续成果。']
  };
  const toolSets=[
    'source_read source_read_notes source_search bible_read bible_search script_read_chapter script_read_context assets_read workflow_read_plan workflow_update_plan workflow_update_work_settings workflow_control workflow_dispatch rules_list rules_write writer_config_read writer_config_write crew_propose_downstream',
    'source_read source_read_notes source_search source_edit_volumes source_screen_illustrations bible_read bible_search bible_write bible_resolve_conflict rules_list rules_write crew_sync_report crew_propose_downstream',
    'source_read source_search bible_read bible_search script_read_chapter script_read_context edit_scene rules_list rules_write writer_config_read writer_config_write crew_sync_report crew_propose_downstream',
    'source_read source_search bible_read bible_search script_read_chapter script_read_context review_submit review_return_to_writer rules_list rules_write crew_sync_report',
    'script_read_chapter script_read_context bible_read bible_search assets_read art_direct rules_list rules_write crew_sync_report crew_propose_downstream',
    'assets_read art_paint bible_read rules_list rules_write crew_sync_report',
    'assets_read art_inspect bible_read rules_list rules_write crew_sync_report'
  ].map(names=>names.split(' '));
  const preparation=['source_read','source_search','bible_read','bible_search','script_read_chapter','script_read_context','rules_list'];
  const requiredTools=[['source_read'],['review_submit'],['art_direct'],['art_paint'],['art_inspect']];
  const toolKey=(i,name)=>roleKeys[i]+':'+name;
  const gates=['目录','插图','画风','主要角色','首章'], steps=['剧本','审稿','演出','出图','监修'], presets=['默认','全自动','精修'];
  const sources={custom:'自定义',style:'文风说明',constraints:'输出约束',notes:'备料笔记',bible:'设定集',source:'本章原文',context:'相邻章节'};
  const positions={system_start:'系统首段',before_body:'正文前',message_depth:'指定深度',end:'末尾'},speakers={system:'系统',user:'用户'};
  const presetNames=['均衡叙事','忠实原文','对白优先','留白与短句'];
  function newPreset(name,index=0){
    const style=['用简短的动作和对白推进场景。\n让沉默也有分量，避免解释人物已经说出的话。','尽量保留原文句式和语序，不删减人物的独白。','让人物用自己的语气说话，减少叙述性旁白。','用短句，给场景留出呼吸。'][index];
    const blocks=['custom','style','notes','bible','source','context','constraints'].map((source,i)=>({
      id:crypto.randomUUID(),name:i?sources[source]:'改编原则',enabled:true,role:i===4?'user':'system',source,
      position:['system_start','system_start','before_body','before_body','before_body','message_depth','end'][i],...(i===5?{depth:2}:{}),content:i?'':'保留原作的因果关系与叙述视角。'
    }));
    return {id:crypto.randomUUID(),name,blocks,writerSettings:{style,constraints:'按场次交付旁白与对白，明确每句的说话人。',sampling:{temperature:.75,topP:.9,maxOutputTokens:null},replacements:[
      {name:'规范省略号',find:'。{2,}',flags:'g',replace:'……',scope:'body',enabled:true},
      {name:'合并感叹号',find:'！{2,}',flags:'g',replace:'！',scope:'body',enabled:true},
      {name:'旁白称呼',find:'旁白：',flags:'g',replace:'叙述：',scope:'full_script',enabled:false}]}};
  }
  const policyNames={stop_and_wait:'停止等待处理',keep_valid:'保留合格成果继续',use_placeholder:'允许占位'};
  function builtInPlan(index){
    const plan={order:[0,1,2,3,4],rhythm:0,end:index===2,fidelityReview:true,styleReview:index===2};
    gates.forEach((_,i)=>plan['gate'+i]=index!==1);
    steps.forEach((_,i)=>plan['step'+i]={enabled:true,role:i+2,model:'跟随职务',maxRetries:[3,2,2,3,2][i],...(i<2?{maxReviewRounds:3}:{}),failurePolicy:'stop_and_wait',allowedFailurePolicies:[['stop_and_wait'],['stop_and_wait','keep_valid'],['stop_and_wait'],['stop_and_wait','keep_valid','use_placeholder'],['stop_and_wait','keep_valid']][i],auto:!(index===2&&[1,4].includes(i))});
    return plan;
  }
  const workflowPresets=presets.map((name,i)=>({name,values:builtInPlan(i)}));
  const writers=presetNames.map(newPreset);
  const initial={...Object.fromEntries(Object.entries(modelConfig.roleModels).map(([k,v])=>['role:'+k,v])),assignments:structuredClone(modelConfig.assignments),language:0,theme:0,close:0,notifications:{...state.notifications},playerDefaults:{...playerDefaults},directory:'文稿 / 视觉小说',adapt:'均衡',pace:'标准',target:languages[0],requirements:'保留原作的叙述视角和人物称呼。不要提前揭示灯塔的秘密。',outputResolution:'2K',plan:0,...builtInPlan(0),savedPlans:[],writers,writer:writers[0].id,textConcurrency:4,concurrency:2,retries:2,postProcess:'off',upscaleTier:'anime'};
  roles.forEach((_,i)=>{
    initial['prompt'+i]=i===2?'写对白时区分人物的语气，避免重复旁白。':'';
    initial['fast:'+roleKeys[i]]='regular';
    toolSets[i].forEach(name=>initial[toolKey(i,name)]=true);
  });
  const saved=[structuredClone(initial),{}],draft=saved.map(o=>structuredClone(o)),dirty=[false,false],sections=['通用','创作默认'];
  const workScopes=new Map();let workId,ruleForm,ruleScope=0,selectedPreset=initial.writer,planDiff='';
  const planFields=order=>['order','end','rhythm','fidelityReview','styleReview',...gates.map((_,i)=>'gate'+i),...order.map(i=>'step'+i)];
  const planValues=config=>Object.fromEntries(planFields(config.order).map(k=>[k,config[k]]));
  const namedPlans=config=>[...workflowPresets,...config.savedPlans];
  function planName(config){
    const selected=namedPlans(config)[config.plan];
    return selected&&planFields(config.order).every(k=>JSON.stringify(config[k])===JSON.stringify(selected.values[k]))?selected.name:'自定义';
  }
  window.workflowPlans=()=>{
    const c=saved[0],plans=namedPlans(c);
    if(planName(c)==='自定义')plans.push({name:'自定义',values:planValues(c)});
    return structuredClone(plans);
  };
  const creationValues=c=>({adaptation:c.adapt,language:c.target,workflowPreset:planName(c),requirements:c.requirements,outputResolution:c.outputResolution,stagingDensity:c.pace});
  window.creationDefaults=()=>({...creationValues(saved[0]),workStyleReference:null});
  function initialOverrides(w){
    const c=w.creationSettings;if(!c)return {};
    const global=saved[0],plans=namedPlans(global),selected=plans.findIndex(p=>p.name===c.workflowPreset);
    const own=Object.fromEntries(Object.entries({adapt:c.adaptation,target:c.language,requirements:c.requirements,outputResolution:c.outputResolution,pace:c.stagingDensity}).filter(([key,v])=>v!==undefined&&v!==global[key]));
    if(selected>=0&&c.workflowPreset!==planName(global))Object.assign(own,{plan:selected},structuredClone(plans[selected].values));
    return own;
  }
  function workOverrides(w){
    if(w.workId===workId)return saved[1];
    let scope=workScopes.get(w.workId);
    if(!scope){
      const own=initialOverrides(w);
      scope={saved:{...own,accent:w.accent??null,customMarks:structuredClone(w.customMarks||{}),rules:structuredClone(w.rules||[]),styleReference:structuredClone(w.workStyleReference??null)},dirty:false};
      workScopes.set(w.workId,scope);
    }
    return scope.saved;
  }
  const effectiveWork=w=>({...saved[0],...workOverrides(w)});
  window.workPlan=w=>structuredClone(planValues(effectiveWork(w)));
  function pendingPlanChanges(){
    const works=local?[currentWork()]:librarySeries.flatMap(s=>s.volumes.flatMap(v=>v.works));
    return works.filter(w=>!w.installed&&w.importReport).map(w=>({w,before:effectiveWork(w)}));
  }
  function publishSettings({w,before}){
    const after=effectiveWork(w);
    w.creationSettings={...w.creationSettings,...creationValues(after),workStyleReference:w.workStyleReference??null};
    if(w.importReport&&gates.some((_,i)=>before['gate'+i]!==after['gate'+i])&&pending(w.workId).some(item=>item.kind==='creation'))refreshCreationPlan(w);
  }
  function workScope(){
    const id=currentWork().workId;
    if(workId!==id){
      if(workId)workScopes.set(workId,{saved:saved[1],draft:draft[1],dirty:dirty[1]});
      const own=workOverrides(currentWork()),scope=workScopes.get(id);
      workScopes.delete(id);workId=id;ruleForm=null;ruleScope=0;
      saved[1]=own;draft[1]=scope.draft||structuredClone(own);dirty[1]=scope.dirty;
    }
    if(state.ruleFromEdit){const edit=state.ruleFromEdit;delete state.ruleFromEdit;sections[1]='作品规则';ruleScope=1;ruleForm={text:edit.text,source:edit.source,scopeChapterId:edit.chapterId,role:'all',enabled:true}}
  }
  let local=0,fromChat,block=1,phase=0,trial='',drag,editingCheck=-1,planTitle='',creatingPlan=false;
  const get=k=>draft[local][k]??saved[0][k], set=(k,v)=>draft[local][k]=v;
  function refresh(){
    const offsets=[...document.querySelectorAll('main .pane')].map(el=>el.scrollTop);render();
    document.querySelectorAll('main .pane').forEach((el,i)=>el.scrollTop=offsets[i]);
  }
  function mark(){dirty[local]=true;$('.d-discard').hidden=false;$('.d-save').disabled=false}
  function change(fn){fn();mark();refresh()}
  function syncPlayerDefaults(){
    const base=saved[0].playerDefaults,edited=draft[0].playerDefaults;
    for(const [key,value] of Object.entries(state.playerDefaults)){
      if(!draft[0].reset&&edited[key]===base[key])edited[key]=value;
      base[key]=value;
    }
  }
  function commit(discard){
    if(!local)syncPlayerDefaults();
    if(discard)draft[local]=structuredClone(saved[local]);
    else{
      const invalid=$('main input:invalid');if(invalid){invalid.reportValidity();return}
      const changes=local?[{w:currentWork(),before:effectiveWork(currentWork())}]:pendingPlanChanges();
      if(!local){
        const problem=get('writers').map(validatePreset).find(Boolean);if(problem)return toast(problem);
        Object.assign(state.notifications,get('notifications'));Object.assign(state.playerDefaults,get('playerDefaults'));
        for(const config of [draft[1],saved[1],...[...workScopes.values()].flatMap(s=>[s.draft,s.saved])])if(config?.writer&&!get('writers').some(p=>p.id===config.writer))delete config.writer;
        if(get('theme')!==saved[0].theme)theme(['light','dark','system'][get('theme')]);
        if(get('language')!==saved[0].language)state.locale=get('language');
        if(get('reset')){providers=[];connections.clear();delete draft[0].reset;state.configError=null}
        updateAvailability(draft[0]);
      }else{
        if(draft[1].savedPlans){
          const selected=draft[1].savedPlans[draft[1].plan-presets.length]?.name;
          for(const plan of draft[1].savedPlans){
            if(saved[0].savedPlans.some(s=>s.name===plan.name))continue;
            saved[0].savedPlans.push(structuredClone(plan));draft[0].savedPlans.push(structuredClone(plan));
          }
          if(selected)draft[1].plan=namedPlans(saved[0]).findIndex(p=>p.name===selected);
          delete draft[1].savedPlans;
        }
        const w=currentWork();
        if(JSON.stringify(saved[1].styleReference)!==JSON.stringify(draft[1].styleReference))w.workStyleReference=state.workStyleReference=structuredClone(draft[1].styleReference);
        w.customMarks=structuredClone(draft[1].customMarks);w.accent=draft[1].accent;w.rules=structuredClone(draft[1].rules);
      }
      saved[local]=structuredClone(draft[local]);
      changes.forEach(publishSettings);
    }
    if(!local&&!get('writers').some(p=>p.id===selectedPreset))selectedPreset=get('writer');
    planDiff='';ruleForm=null;
    dirty[local]=false;editingCheck=-1;trial='';block=1;creatingPlan=false;render();toast(discard?'已放弃草稿':local?'已保存本作设置':'已保存设置');
  }
  const saveButtons=()=>`<span class="d-discard" ${dirty[local]?'':'hidden'}>${btn('放弃更改',null,()=>commit(true),'ghost')}</span><button class="btn primary d-save" ${dirty[local]?'':'disabled'} ${on(()=>commit(false))}>${icon('check')}保存</button>`;
  const toggle=(label,value,fn)=>`<button class="d-switch" role="switch" aria-label="${h(label)}" aria-checked="${value}" ${on(()=>fn(!value))}></button>`;
  const select=(label,list,value,fn)=>`<select class="field" aria-label="${h(label)}" ${on(e=>fn(list[e.target.selectedIndex]),'change')}>${list.map(v=>`<option ${v===value?'selected':''}>${h(v)}</option>`).join('')}</select>`;
  function field(label,value,fn,type='text',extra=''){
    const attrs=`class="field" aria-label="${h(label)}" ${extra} ${on(e=>{fn(e.target.value);mark()},'input')}`;
    return type==='area'?`<textarea ${attrs}>${h(value)}</textarea>`:`<input ${attrs} type="${type}" value="${h(value)}">`;
  }
  function range(label,v,min,max,step,fn){return `<label class="d-range"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" ${on(e=>{fn(e.target.valueAsNumber);e.target.nextElementSibling.value=e.target.value;mark()},'input')}><output>${v}</output></label>`}
  const group=(title,content)=>`<section class="d-group"><h3>${title}</h3><div class="d-rows">${content}</div></section>`;
  const row=(label,control,desc='',name='')=>`<div class="d-row" data-field="${h(label)}"><div class="line grow">${name?icon(name,17):''}<div class="grow"><b>${h(label)}</b>${desc?`<p class="muted">${h(desc)}</p>`:''}</div></div>${control}</div>`;
  const describe=v=>typeof v==='boolean'?(v?'开启':'关闭'):String(v||'未填写');
  function option(k,label,control,desc='',format=describe,name=''){
    const update=v=>change(()=>set(k,v));
    if(!local)return row(label,control(get(k),update),desc,name);
    const custom=k in draft[1],value=k in saved[0]?format(saved[0][k]):'未添加';
    const source=tabs(['跟随全局','本作自定'],+custom,i=>{
      if(!!i===custom)return;
      change(()=>{
        if(i){set(k,structuredClone(saved[0][k]));return}
        if(k==='plan')for(const key of planKeys())delete draft[1][key];
        if(k==='order')for(const j of get(k))if(!('step'+j in saved[0]))delete draft[1]['step'+j];
        if(!(k in saved[0]))set('order',get('order').filter(j=>'step'+j!==k));
        delete draft[1][k];
      });
    });
    return row(label,`<div class="d-source">${source}${custom?control(get(k),update):`<span class="muted">${h(value)}</span>`}</div>`,desc,name);
  }
  const pick=(k,label,list,desc='',name='')=>option(k,label,(v,fn)=>list.length>5?select(label,list,v,fn):tabs(list,list.indexOf(v),i=>fn(list[i])),desc,describe,name);
  const segment=(k,label,list,desc='',name='')=>option(k,label,(v,fn)=>tabs(list,v,fn),desc,i=>list[i],name);
  const sw=(k,label,desc='',name='')=>option(k,label,(v,fn)=>toggle(label,v,fn),desc,describe,name);
  const text=(k,label,desc='',type='area',extra='')=>option(k,label,v=>field(label,v,s=>set(k,s),type,extra),desc);
  const basics=['通用','模型与供应商'],production=['制作流程','创作默认','编剧预设'],other=['游玩','关于'],workPages=['作品外观','作品规则'];
  const navIcons=['settings-2','server','list-checks','sliders-horizontal','feather','gamepad-2','info','gauge','palette','notebook-text'];
  function choose(name){
    if(!local&&name==='模型与供应商'){go('settings-models',{replace:true});return}
    if(name==='编剧预设'&&!local){go('writer-preset');return}
    if(route==='settings-models'){sections[0]=name;go('settings',{replace:true});return}
    sections[local]=name;render();
  }
  function navigation(){
    const groups=local?[['本作',workPages],['制作组',roles],['制作',production]]:[['',basics],['制作组',roles],['制作',[...production,'制作高级']],['其他',other]];
    const items=groups.map(([title,list])=>`${title?`<h3>${title}</h3>`:''}${list.map(name=>{
      const r=roles.indexOf(name);
      return `<button class="nav ${sections[local]===name?'selected':''}" ${on(()=>choose(name))}>${r>=0?av(r,24):icon(navIcons[[...basics,...production,...other,'制作高级',...workPages].indexOf(name)],17)}<span class="grow">${name}</span>${name==='编剧预设'&&!local?icon('chevron-right',14):''}</button>`;
    }).join('')}`).join('');
    return pane(`<div class="d-nav-list">${items}</div><div class="d-hits" hidden></div>`,240,'d-nav');
  }
  function settingsIndex(){
    const basicFields=[['通用','界面语言','主题','关闭窗口时','等待确认','需要处理','新章就绪','制作完成','提示音','作品文件夹','重置配置'],['模型与供应商','供应商名称','接入点格式','接口地址','API Key','角色模型',...Object.values(slots)]];
    return [...(local?[['作品外观','作品主色','自定义标记','画风参考'],['作品规则','全作规则','章节规则']]:basicFields),...roles.map((name,i)=>[name,'模型绑定','快速模型',...toolSets[i].map(t=>toolInfo[t][0]),'内置提示词','追加要求','流程职责',...(i===5?['差分快速模型']:[])]),['制作流程','流程预设','制作节奏',...gates,'章末复核','每章步骤','自定义检查'],['创作默认','改编方向','目标语言','演出密度','改编要求','输出分辨率','流程预设','忠实度检查','文风审稿'],['编剧预设','落笔','备料','采样','正则规则'],...(local?[]:[['制作高级','文本并发','同时出图数','生图失败重试数','后处理','放大档位'],['游玩','文字速度','自动播放倍率','已读跳过','字号','对话框不透明度'],['关于','检查更新','开源许可','第三方许可','源代码']])];
  }
  function filter(q){
    const hits=$('.d-hits');$('.d-nav-list').hidden=!!q;hits.hidden=!q;
    if(!q)return;
    const matches=settingsIndex().flatMap(([name,...fields])=>name.includes(q)?[[name,'']]:fields.filter(v=>v.includes(q)).map(v=>[name,v]));
    hits.innerHTML=matches.map(([name,label])=>`<button class="row" ${on(()=>{
      if(name==='编剧预设'&&!local)phase=label==='正则规则'?2:label==='备料'?1:0;
      if(name==='模型与供应商')modelTab=+(label==='角色模型'||Object.values(slots).includes(label));
      choose(name);
      const target=[...document.querySelectorAll('[data-field],main h3,main summary')].find(el=>(el.dataset.field||el.textContent.trim())===label);
      if(target){target.scrollIntoView({block:'center'});target.classList.add('d-found')}
    })}><span>${name}${label?`<div class="muted">${label}</div>`:''}</span></button>`).join('')||'<p class="muted">没有匹配的设置</p>';
  }
  function general(){
    const prefs=get('notifications');
    function reset(){
      draft[0]=structuredClone(initial);draft[0].assignments={};selectedPreset=initial.writer;change(()=>{draft[0].reset=true});
    }
    return `<div class="d-general">${group('界面',segment('language','界面语言',languages.slice(0,4),'','languages')+segment('theme','主题',['浅色','深色','跟随系统'],'','contrast')+segment('close','关闭窗口时',['每次询问','最小化到托盘','退出应用'],'','monitor'))}
      ${group('通知',`<div class="d-pref-grid">${[['confirm','等待确认','check'],['attention','需要处理','circle-alert'],['chapterReady','新章就绪','book-open'],['workDone','制作完成','circle-check'],['sound','提示音','volume-2']].map(([k,label,ic])=>row(label,toggle(label,prefs[k],v=>change(()=>prefs[k]=v)),'',ic)).join('')}</div>`)}
      ${group('存储与恢复',row('作品文件夹',btn('更改','folder-open',()=>$('.d-folder').click())+`<input hidden class="d-folder" type="file" webkitdirectory ${on(e=>{const file=e.target.files[0];if(file)change(()=>set('directory',file.webkitRelativePath.split('/')[0]))},'change')}>`,get('directory'),'folder')+row('重置配置',btn('重置配置','rotate-ccw',reset),get('reset')?'保存后恢复默认设置并移除供应商。':'配置无法读取时恢复默认值，不删除作品。','settings'))}</div>`;
  }
  function advanced(){
    const number=(key,label,min,max)=>row(label,field(label,get(key),v=>set(key,+v),'number',`min="${min}" ${max?`max="${max}"`:''} required`));
    const choice=(key,label,values,labels)=>row(label,tabs(labels,values.indexOf(get(key)),i=>change(()=>set(key,values[i]))));
    return group('并发与重试',number('textConcurrency','文本并发',1,64)+number('concurrency','同时出图数',1)+number('retries','生图失败重试数',0))+
      group('图片处理',choice('postProcess','后处理',['off','single','double'],['关闭','一次','两次'])+choice('upscaleTier','放大档位',['anime','fast','detail'],['动画','快速','细节']));
  }
  function playback(){
    const p=get('playerDefaults');
    const value=(key,label,unit)=>row(label,range(unit,p[key],...window.playbackRanges[key],v=>p[key]=v));
    const flag=(key,label)=>row(label,toggle(label,p[key],v=>change(()=>p[key]=v)));
    return group('播放',value('textMillisecondsPerCharacter','文字速度','毫秒 / 字')+value('autoPlaySpeedMultiplier','自动播放倍率','倍速')+flag('skipRead','已读跳过')+flag('fullscreen','全屏'))+
      group('对话框',value('fontSize','字号','像素')+value('dialogueOpacity','对话框不透明度','不透明度')+row('样式',tabs(['柔边通栏','浅色纸笺'],+(p.dialogueStyle==='paper'),v=>change(()=>p.dialogueStyle=v?'paper':'gradient'))));
  }
  function about(){
    const repo='https://github.com/Shizuku-Yume/Novelive';
    const link=(label,url)=>row(label,btn('打开','arrow-up-right',()=>window.open(url,'_blank','noopener')));
    return group('Novelive',row('版本','0.2.0')+row('检查更新',btn('检查更新','refresh-cw',()=>window.open(repo+'/releases/latest','_blank','noopener')))+row('界面语言',languages[state.locale]))+
      group('开源项目',link('开源许可','https://www.gnu.org/licenses/agpl-3.0.html')+row('第三方许可',btn('查看','book-open',()=>{licensesOpen=!licensesOpen;render()}))+(licensesOpen?link('Lucide','https://lucide.dev/license')+link('Noto Sans','https://openfontlicense.org/open-font-license-official-text/')+link('Electron','https://github.com/electron/electron/blob/main/LICENSE'):'')+link('源代码',repo));
  }
  let licensesOpen=false;
  // Provider changes are saved on their own card. Slot and production role bindings
  // use the settings draft; references always use both provider and model identity.
  let providers,activeId,modelTab=0;
  const connections=new Map();
  function initProviders(){
    if(providers)return;
    providers=state.configured?structuredClone(modelConfig.providers):[];
    if(!state.configured){saved[0].assignments={};draft[0].assignments={}}
  }
  const activeProvider=()=>providers.find(p=>p.id===activeId)||providers[0];
  const refFor=(p,m)=>({providerId:p.id,modelId:m.id});
  const matchesRef=(ref,p,m)=>ref?.providerId===p.id&&ref.modelId===m.id;
  const display=m=>m.label||m.name;
  function resolveRef(ref){
    const provider=providers.find(p=>p.id===ref?.providerId);
    return [provider,provider?.models.find(m=>m.id===ref.modelId)];
  }
  function bindingText(ref){
    if(typeof ref==='string')return slots[ref]||ref;
    const [p,m]=resolveRef(ref);return m?`${p.name} · ${display(m)}`:'未分配';
  }
  function connectionIssue(p){
    if(!URL.canParse(p.baseUrl)||!['http:','https:'].includes(new URL(p.baseUrl).protocol))return '接口地址无效';
    return !p.apiKey?'未填写 API Key':'';
  }
  function mismatch(ref,slot){
    const [p,m]=resolveRef(ref);if(!m)return '未分配模型';
    if(slot==='image'&&m.kind!=='image')return '图片槽位需要图片模型';
    if(slot==='visual'&&!m.vision)return '视觉槽位需要支持识图的文本模型';
    if(slot!=='image'&&m.kind!=='text')return '需要文本模型，不能使用图片模型';
    return connectionIssue(p)||(m.kind==='text'&&!m.contextWindow?'上下文未知 · 请在编辑中填写':'');
  }
  function updateAvailability(config=saved[0]){
    initProviders();
    state.configured=!mismatch(config.assignments.image,'image')&&[...roleKeys,'painterVariant'].every(key=>!effectiveBinding(config,key).issue);
  }
  function modelSelect(label,current,fn,mode='slot',accept=()=>true){
    const options=[];
    const item=(value,name,selected)=>`<option value="${options.push(value)-1}" ${selected?'selected':''}>${h(name)}</option>`;
    const start=mode==='role'||mode==='fast'?`${mode==='fast'?item('regular','沿用常规模型',current==='regular'):''}<optgroup label="模型槽位">${Object.keys(slots).filter(k=>k!=='image').map(k=>item(k,slots[k],current===k)).join('')}</optgroup>`:mode==='step'?item('跟随职务','跟随职务',current==='跟随职务'):item(null,'未分配',!current);
    const groups=providers.map(p=>{
      const children=p.models.filter(accept).map(m=>item(refFor(p,m),`${p.name} · ${display(m)}`,matchesRef(current,p,m))).join('');
      return children?`<optgroup label="${h(p.name)}">${children}</optgroup>`:'';
    }).join('');
    return `<select class="field d-model-select" aria-label="${h(label)}" ${on(e=>fn(options[e.target.selectedIndex]),'change')}>${start}${groups}</select>`;
  }
  function effectiveBinding(config,key,fast=false){
    const assignments=config.assignments,binding=config[(fast?'fast:':'role:')+key];
    if(fast&&binding==='regular')return effectiveBinding(config,key);
    const vision=key==='art_supervisor',isText=ref=>resolveRef(ref)[1]?.kind==='text';
    const direct=typeof binding==='object'&&isText(binding);
    const slot=typeof binding==='string'?binding:modelConfig.roleModels[key];
    let ref=direct?binding:assignments[slot],fallback=false;
    if(!direct&&isText(assignments.main)){
      if(vision)fallback=slot==='visual'&&(!isText(ref)||!resolveRef(ref)[1].vision)&&!!resolveRef(assignments.main)[1].vision;
      else fallback=['fast','writing'].includes(slot)&&!isText(ref);
      if(fallback)ref=assignments.main;
    }
    return {ref,fallback,issue:mismatch(ref,vision?'visual':'main')};
  }
  function roleBinding(key,label='模型绑定',fast=false){
    const {ref,fallback,issue}=effectiveBinding(local?{...saved[0],...draft[1]}:draft[0],key,fast);
    const [p,m]=resolveRef(ref),summary=issue||`${fallback?'回退到主模型 · ':''}${p.name} · ${m.name}`;
    return option((fast?'fast:':'role:')+key,label,(v,fn)=>modelSelect(label,v,fn,fast?'fast':'role',m=>m.kind==='text'),summary,v=>v==='regular'?'沿用常规模型':bindingText(v));
  }
  function slotsView(){
    const icons=['plug-zap','bot','feather','eye','image'];
    const values=get('assignments');
    return `<div class="d-slot-list">${!providers.some(p=>p.models.length)?`<div class="d-notice spread">先添加供应商和模型。${btn('前往供应商',null,()=>{modelTab=0;render()},'sm')}</div>`:''}
      <div class="d-rows">${Object.entries(slots).map(([key,label],i)=>{
        const ref=values[key],[p,m]=resolveRef(ref),issue=mismatch(ref,key);
        const users=[...roleKeys,'painterVariant'].flatMap((r,j)=>get('role:'+r)===key?[roles[j]||'画师差分']:[]);
        return `<div class="d-slot line" data-field="${label}"><span class="d-slot-icon">${icon(icons[i],19)}</span><div class="grow"><b>${label}</b><p class="muted">${key==='image'?'画师出图':users.join('、')||'未绑定职务'}</p>${issue?`<p class="danger">${icon('circle-alert',14)} ${issue}</p>`:`<p class="muted">${h(m.name)}</p>`}</div>
          ${modelSelect(label,ref,v=>change(()=>values[key]=v))}${btn('测试','plug',m?e=>testResult(e,issue):null,'ghost sm')}</div>`;
      }).join('')}</div></div>`;
  }
  function testResult(e,issue){
    const host=e.currentTarget.closest('.d-slot,.d-model-row,.d-connection-actions');
    host.querySelector('.d-tested')?.remove();
    const result=document.createElement('span');result.className='d-tested status '+(issue?'alert':'');result.role='status';
    result.textContent=issue?`${issue} · 未测试连接`:'配置格式检查通过，未测试连接';host.append(result);
  }
  const tokenText=n=>n>=10000?`${+(n/10000).toFixed(1)} 万`:String(n);
  const specs=m=>m.kind==='image'?`质量${quality[m.quality||'high']} · 长边上限 ${m.nativeMaxEdge||1536}`:m.contextWindow?`上下文 ${tokenText(m.contextWindow)} · ${m.maxOutputTokens?'最大输出 '+tokenText(m.maxOutputTokens):'默认输出'}`:'上下文未知 · 请在编辑中填写';
  const fieldLabel=(label,input,wide=false)=>`<label class="d-form-label ${wide?'d-wide':''}" data-field="${label}"><span>${label}</span>${input}</label>`;
  const enumSelect=(label,dict,value,fn)=>select(label,Object.values(dict),dict[value],v=>fn(Object.keys(dict).find(k=>dict[k]===v)));
  function providerForm(p,changed){
    const input=(key,label,extra='',wide=false)=>fieldLabel(label,`<input class="field" aria-label="${label}" value="${h(p[key])}" ${extra} ${on(e=>{p[key]=e.target.value;changed()},'input')}>`,wide);
    return `<div class="d-model-form">${input('name','供应商名称')}${fieldLabel('接入点格式',enumSelect('接入点格式',formats,p.format,v=>{p.format=v;changed()}))}${input('baseUrl','接口地址','placeholder="https://…/v1"',true)}${input('apiKey','API Key',`type="password" autocomplete="off" placeholder="填写 API Key" ${on(e=>e.target.select(),'focus')}`,true)}</div>`;
  }
  const masked=p=>({...p,name:p.name.trim(),baseUrl:p.baseUrl.trim(),apiKey:p.apiKey.trim()?'••••':''});
  function connectionCard(p){
    if(!connections.has(p.id))connections.set(p.id,{...p});
    const d=connections.get(p.id);
    const modified=()=>['name','baseUrl','apiKey','format'].some(k=>d[k]!==p[k]);
    function changed(){
      const edited=modified();
      document.querySelectorAll('.d-connection-actions button:not(:first-child)').forEach(el=>el.disabled=!edited);
      $('.d-connection-actions .d-tested')?.remove();
    }
    function save(){
      if(!d.name.trim())return toast('请填写供应商名称');
      Object.assign(p,masked(d),{models:p.models});connections.delete(p.id);updateAvailability();refresh();toast('已保存连接');
    }
    return `<section class="d-provider-card"><div class="spread"><h3>连接设置</h3>${ib('删除供应商','trash-2',()=>removeProviderModel(p))}</div>${providerForm(d,changed)}
      <div class="line d-connection-actions">${btn('测试连接','plug',e=>testResult(e,connectionIssue(d)),'ghost sm')}<span class="grow"></span><button class="btn ghost sm" ${modified()?'':'disabled'} ${on(()=>{connections.delete(p.id);refresh()})}>还原</button><button class="btn primary sm" ${modified()?'':'disabled'} ${on(save)}>${icon('check')}保存</button></div></section>`;
  }
  function removeProviderModel(p,m){
    const uses=value=>value?.providerId===p.id&&(!m||value.modelId===m.id);
    for(const config of [...saved,...draft,...[...workScopes.values()].flatMap(s=>[s.draft,s.saved]).filter(Boolean)]){
      for(const key of roleKeys)if(uses(config['fast:'+key]))config['fast:'+key]='regular';
      for(const key of Object.keys(slots))if(uses(config.assignments?.[key]))config.assignments[key]=null;
      for(const key of [...roleKeys,'painterVariant'])if(uses(config['role:'+key]))config['role:'+key]=modelConfig.roleModels[key];
      for(const plan of [config,...(config.savedPlans||[]).map(p=>p.values)])for(const i of plan.order||[])if(uses(plan['step'+i]?.model))plan['step'+i].model='跟随职务';
    }
    if(m)p.models.splice(p.models.indexOf(m),1);
    else{connections.delete(p.id);providers.splice(providers.indexOf(p),1)}
    updateAvailability();refresh();toast(m?'已移除模型':'已删除供应商');
  }
  const catalog=()=>[...modelConfig.providers.flatMap(p=>p.models),...modelConfig.catalog];
  function enrich(p){
    let count=0;const all=catalog();
    for(const model of p.models){
      const known=all.find(m=>m.name===model.name&&m.kind==='text'&&m.contextWindow);
      if(model.kind!=='text'||!known)continue;
      model.contextWindow=known.contextWindow;model.maxOutputTokens=known.maxOutputTokens;model.vision=!!known.vision;count++;
    }
    updateAvailability();refresh();toast(count?`已按离线示例目录补全 ${count} 个模型的信息`:'离线示例目录中没有匹配项');
  }
  function modelList(p){
    return `<section class="d-provider-card d-model-list"><div class="line"><h3 class="grow">模型列表 <span class="muted">${p.models.length}</span></h3>${p.models.some(m=>m.kind==='text')?btn('补全信息',null,()=>enrich(p),'ghost sm'):''}${btn('从接口获取','download',()=>fetchModels(p),'sm')}${btn('手动添加模型','plus',()=>editModel(p),'sm')}</div>
      ${p.models.map(m=>{
        const assigned=Object.keys(slots).filter(k=>matchesRef(get('assignments')[k],p,m));
        return `<div class="d-model-row line"><div class="grow"><div class="line"><b>${h(display(m))}</b><span class="d-pill">${m.kind==='image'?'图片':'文本'}</span>${m.vision?`<span class="d-pill">${icon('eye',12)} 识图</span>`:''}${assigned.map(k=>`<span class="d-pill">${slots[k]}</span>`).join('')}</div>
          <div class="line muted">${m.label&&m.label!==m.name?`<span>${h(m.name)}</span>`:''}<span class="${m.kind==='text'&&!m.contextWindow?'danger':''}">${specs(m)}</span></div></div>
          <div class="line d-model-actions">${btn('测试','plug',e=>testResult(e,mismatch(refFor(p,m),m.kind==='image'?'image':'main')),'sm ghost')}${ib('编辑模型','pencil-line',()=>editModel(p,m))}${ib('移除模型','trash-2',()=>removeProviderModel(p,m))}</div></div>`;
      }).join('')||'<p class="muted">该供应商下还没有添加模型</p>'}</section>`;
  }
  function providerView(){
    const p=activeProvider();
    if(!p)return `<div class="d-provider-empty stack"><span>${icon('server',26)}</span><h2>还没有添加供应商</h2><p class="muted">供应商提供模型服务，添加后再给各角色分配模型。</p>${btn('添加供应商','plus',addProvider,'primary')}</div>`;
    return `<div class="d-provider-split"><nav class="scroll" aria-label="供应商列表">${providers.map(item=>{
      const issue=connectionIssue(item);
      return `<button class="row ${p===item?'selected':''}" ${on(()=>{activeId=item.id;render()})}><div class="grow"><div class="line"><b class="grow cut">${h(item.name)}</b>${issue?`<span class="danger" aria-label="${issue}" title="${issue}">${icon(item.apiKey?'link':'key-round',14)}</span>`:''}<span class="muted">${item.models.length}</span></div><small>${formats[item.format]}</small></div></button>`;
    }).join('')}</nav><div class="d-provider-detail scroll">${connectionCard(p)}${modelList(p)}</div></div>`;
  }
  function modelSettings(){
    const banner=state.returnToImport?`<div class="d-notice line">${icon('info')}<span class="grow">配好模型后回到新建作品</span>${btn('返回新建作品','arrow-right',()=>{if(!state.configured){modelTab=1;render();toast('请先完成角色模型分配并保存');return}state.returnToImport=false;go('import',{replace:true})},'sm')}</div>`:'';
    const header=tabs([icon('server',15)+'供应商',icon('sliders-horizontal',15)+'角色模型'],modelTab,i=>{modelTab=i;render()});
    const actions=!modelTab&&providers.length?btn('添加供应商','plus',addProvider,'primary'):modelTab?saveButtons():'';
    return css+t2({title:'设置',context:'模型与供应商',tabs:header,actions:search(settingsIndex().flat().length,filter)+actions,rail:banner,body:navigation()+pane(modelTab?slotsView():providerView(),null,'d-model-area')});
  }
  function dialog(title,body,action,submit){
    const el=document.createElement('dialog');el.className='d-model-dialog';el.setAttribute('aria-label',title);
    const dismiss=()=>el.close();
    el.innerHTML=`<header class="spread"><h2>${title}</h2>${ib('关闭','x',dismiss)}</header><div class="d-dialog-body stack">${body}</div><p class="danger" role="alert"></p><footer class="line"><span class="grow muted"></span>${btn('取消',null,dismiss,'ghost')}${btn(action,null,()=>{
      const error=submit();if(error){el.querySelector('[role=alert]').textContent=error;return}dismiss();updateAvailability();refresh();
    },'primary')}</footer>`;
    el.addEventListener('close',()=>el.remove());$('main').append(el);el.showModal();return el;
  }
  window.addEventListener('keydown',e=>{
    const dialog=$('.d-model-dialog[open]');if(!dialog)return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dialog.close()}
    if((e.metaKey||e.ctrlKey)&&['k','f'].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation();dialog.querySelector('input[type=search]')?.focus()}
  },true);
  function addProvider(){
    const p={id:crypto.randomUUID(),name:'',baseUrl:'',apiKey:'',format:'openai-completions',models:[]};
    const el=dialog('添加供应商',providerForm(p,()=>el.querySelector('[role=alert]').textContent=''),'添加',()=>{
      if(!p.name.trim())return '请填写供应商名称';providers.push(masked(p));activeId=p.id;modelTab=0;
    });el.querySelector('input').focus();
  }
  function editModel(p,existing){
    const d={id:crypto.randomUUID(),name:'',label:'',kind:'text',vision:false,quality:'high',nativeMaxEdge:1536,family:'openai',...existing};
    const input=(label,key,min)=>fieldLabel(label,`<input class="field" type="${min?'number':'text'}" ${min?`min="${min}"`:''} value="${h(d[key])}" ${on(e=>d[key]=e.target.value,'input')}>`);
    const segment=(name,key,values,labels)=>fieldLabel(name,tabs(labels,values.indexOf(d[key]),i=>{d[key]=values[i];redraw()}),true);
    const form=()=>`<div class="d-model-form">${input('模型 ID','name')}${input('显示名','label')}${segment('模型类型','kind',['text','image'],['文本','图片'])}${d.kind==='text'?input('上下文长度','contextWindow',4096)+input('最大输出','maxOutputTokens',1)+row('支持识图',toggle('支持识图',d.vision,v=>{d.vision=v;redraw()})):segment('图片接口','family',['openai','seedream'],['OpenAI','Seedream'])+segment('质量','quality',Object.keys(quality),Object.values(quality))+segment('长边上限','nativeMaxEdge',[1536,2048,2560,2816,3840],[1536,2048,2560,2816,3840])}</div>`;
    const redraw=()=>el.querySelector('.d-dialog-body').innerHTML=form();
    const el=dialog(existing?'编辑模型':'手动添加模型',form(),existing?'保存':'添加',()=>{
      const name=d.name.trim();if(!name)return '请填写模型 ID';
      if(p.models.some(m=>m!==existing&&m.name===name))return '该模型已添加';
      const model={id:d.id,name,label:d.label.trim(),kind:d.kind};
      if(d.kind==='text'){
        const known=catalog().find(m=>m.kind==='text'&&m.name===name);
        const contextWindow=d.contextWindow?Number(d.contextWindow):known?.contextWindow;
        const maxOutputTokens=d.maxOutputTokens?Number(d.maxOutputTokens):null;
        if(!Number.isSafeInteger(contextWindow)||contextWindow<4096)return '请填写不小于 4096 的上下文长度';
        if(maxOutputTokens!=null&&(!Number.isSafeInteger(maxOutputTokens)||maxOutputTokens<1))return '最大输出必须是正整数';
        Object.assign(model,{vision:d.vision,contextWindow,maxOutputTokens});
      }else Object.assign(model,{quality:d.quality,nativeMaxEdge:d.nativeMaxEdge,family:d.family});
      if(existing)p.models[p.models.indexOf(existing)]=model;else p.models.push(model);
    });el.querySelector('input').focus();
  }
  function fetchModels(p){
    const connection=connections.get(p.id)||p;
    const endpoint=url=>url.trim().replace(/\/+$/,'');
    const known=modelConfig.providers.find(item=>endpoint(item.baseUrl)===endpoint(connection.baseUrl));
    const choices=new Map(),kinds=new Map();
    const remote=known?[...known.models,...(['openai','gateway'].includes(known.id)?modelConfig.catalog:[])]:[];
    const el=dialog('示例目录（离线）',`<div class="line d-fetch-search">${icon('search')}<input class="grow" type="search" aria-label="搜索模型" placeholder="搜索模型 ID 或显示名" ${on(()=>list(),'input')}></div><div class="scroll d-fetch"></div>`,'添加所选',()=>{
      for(const m of choices.values()){
        const kind=kinds.get(m.name)||m.kind;
        const base=kind===m.kind?m:{name:m.name,label:m.label,kind,...(kind==='image'?{quality:'high',nativeMaxEdge:1536}:{})};
        p.models.push({...base,id:crypto.randomUUID()});
      }
    });
    function list(){
      const q=el.querySelector('input').value.trim().toLowerCase(),box=el.querySelector('.d-fetch');
      box.innerHTML=remote.filter(m=>`${m.name} ${m.label||''}`.toLowerCase().includes(q)).map(m=>{
        const added=p.models.some(v=>v.name===m.name),checked=added||choices.has(m.name);
        return `<div class="line"><button class="row grow" aria-pressed="${checked}" ${added?'disabled':on(()=>{if(checked)choices.delete(m.name);else choices.set(m.name,m);list()})}><span class="d-check">${checked?icon('check',14):''}</span><span class="grow"><span>${h(m.name)}</span>${m.label&&m.label!==m.name?`<small>${h(m.label)}</small>`:''}</span></button>${added?status('已添加'):tabs(['文本','图片'],+((kinds.get(m.name)||m.kind)==='image'),i=>{kinds.set(m.name,i?'image':'text');list()})}</div>`;
      }).join('')||`<p class="muted">${known?'没有匹配的模型':'该接口没有离线示例，请手动添加模型。'}</p>`;
      el.querySelector('footer span').textContent=`${p.name} · 已选 ${choices.size} 个模型`;el.querySelector('footer .primary').disabled=!choices.size;
    }
    list();el.querySelector('input').focus();measureScroll();
  }
  function creative(){
    return group('改编',pick('adapt','改编方向',['忠实','均衡','精简'])+pick('target','目标语言',languages)+pick('pace','演出密度',['疏','标准','密'])+text('requirements','改编要求','写给制作组的创作约定。'))+
      group('制作',planSelector()+segment('rhythm','制作节奏',['逐章制作','整卷先写再画'])+pick('outputResolution','输出分辨率',['2K','4K']))+
      group('审稿',reviewSwitch('fidelityReview','忠实度检查')+reviewSwitch('styleReview','文风审稿'));
  }
  function reviewSwitch(k,label){
    return option(k,label,v=>toggle(label,v,on=>change(()=>{
      set(k,on);set('step1',{...get('step1'),enabled:get('styleReview')||get('fidelityReview')});
    })),get('step1').enabled?'':'审稿步骤已关闭');
  }
  let markForm={name:'',css:'',perChar:false};
  function appearance(){
    const d=draft[1],marks=d.customMarks;
    function add(){
      const name=markForm.name.trim(),css=markForm.css.trim();
      if(!name||!css)return toast('请填写标记名和样式');
      change(()=>{d.customMarks={...marks,[name]:{css,perChar:markForm.perChar}};markForm={name:'',css:'',perChar:false}});
    }
    const choices=[null,...window.styleLibraryEntries()];
    const refs=`<div class="d-style-refs">${choices.map(entry=>`<button class="row ${entry?.id===d.styleReference?.id?'selected':''}" ${on(()=>change(()=>d.styleReference=structuredClone(entry)))}>${entry?tile(entry.image,'d-style-thumb'):icon('sparkles')}<span class="grow">${h(entry?.name||'自由创作')}</span>${entry?.id===d.styleReference?.id?icon('check',14):''}</button>`).join('')}</div>`;
    return group('画风参考',refs)+group('视觉',row('作品主色',`<div class="line"><input aria-label="作品主色" type="color" value="${d.accent||'#516978'}" ${on(e=>change(()=>d.accent=e.target.value),'change')}>${btn('恢复为主视觉取色','rotate-ccw',d.accent?()=>change(()=>d.accent=null):null,'sm')}</div>`,d.accent||'来自主视觉'))+
      group('自定义标记',Object.entries(marks).map(([name,m])=>row(name,`<div class="line">逐字 ${toggle(name+'逐字',!!m.perChar,v=>change(()=>m.perChar=v))}${ib('删除标记','trash-2',()=>change(()=>delete marks[name]))}</div>`,m.css)).join('')+
        `<div class="d-mark line">${field('标记名',markForm.name,v=>markForm.name=v,'text','placeholder="标记名"')}${field('标记样式（CSS）',markForm.css,v=>markForm.css=v,'text','placeholder="标记样式（CSS）"')}逐字 ${toggle('逐字',markForm.perChar,v=>{markForm.perChar=v;refresh()})}${ib('添加标记','plus',add)}</div>`);
  }
  function rulesPage(){
    const chapters=currentWork().chapters,items=get('rules'),chapter=chapters.find(c=>c.chapterId===volumes[state.volume].chapters[state.chapter]?.chapterId)||chapters[0];
    const target=ruleForm?.scopeChapterId||chapter?.chapterId,scopeId=ruleScope?target:null;
    const labels=['全组',...roles],keys=['all',...roleKeys];
    function save(){
      if(!ruleForm.text.trim())return toast('请填写规则');
      change(()=>{const item={...ruleForm,workId,scopeChapterId:scopeId};if(item.ruleId)Object.assign(items.find(v=>v.ruleId===item.ruleId),item);else items.push({...item,ruleId:crypto.randomUUID()});ruleForm=null});
    }
    const form=ruleForm?`<section class="stack d-rule-form">${ruleForm.source?`<b>编辑结果 · ${h(ruleForm.source)}</b>`:''}${field('规则内容',ruleForm.text,v=>ruleForm.text=v,'area','placeholder="写下制作组需要遵守的规则"')}<div class="line">${select('适用职务',labels,labels[keys.indexOf(ruleForm.role)],v=>{ruleForm.role=keys[labels.indexOf(v)]})}<span class="grow"></span>${btn('取消',null,()=>{ruleForm=null;refresh()},'ghost sm')}${btn(ruleForm.source?'保存为规则':'保存规则','check',save,'sm')}</div></section>`:'';
    return `<div class="spread d-rule-head">${tabs(['全作规则','章节规则'],ruleScope,i=>{ruleScope=i;refresh()})}${btn('添加规则','plus',()=>{ruleForm={text:'',role:'all',enabled:true};refresh();$('main textarea').focus()},'sm')}</div>${form}${group(ruleScope?'本章 · '+h(chapters.find(c=>c.chapterId===scopeId)?.name):'全作规则',items.filter(item=>item.scopeChapterId===scopeId).map(item=>row(item.text,`<div class="line">${toggle('启用规则',item.enabled,v=>change(()=>item.enabled=v))}${ib('编辑规则','pencil',()=>{ruleForm={...item};refresh()})}${ib('删除规则','trash-2',()=>change(()=>items.splice(items.indexOf(item),1)))}</div>`,[labels[keys.indexOf(item.role)],item.source].filter(Boolean).join(' · '))).join('')||'<p class="muted">还没有规则</p>')}`;
  }
  function rolePage(i){
    const special=i===2?writerBinding():i===5?roleBinding('painterVariant','差分快速模型'):'';
    const assigned=get('order').filter(j=>get('step'+j).role===i);
    return group('模型',roleBinding(roleKeys[i])+roleBinding(roleKeys[i],'快速模型',true)+special)+
      group('工具',toolSets[i].map(id=>sw(toolKey(i,id),...toolInfo[id])).join(''))+problems(i)+
      group('提示词',`<details data-field="内置提示词"><summary class="line">${icon('chevron-right',14)}内置提示词<span class="muted">只读</span></summary><p class="muted">你是${roles[i]}。${duties[i]}只使用已核对的资料，遇到冲突时向制片说明。</p></details>`+text('prompt'+i,'追加要求'))+
      group('流程职责',assigned.map(stepOption).join('')||`<p class="muted">${duties[i]}</p>`)+btn('制作流程','list-checks',()=>choose('制作流程'),'ghost sm');
  }
  function problems(role){
    return get('order').map(i=>{
      const step=get('step'+i),r=step.role;
      if(!step.enabled||role!==undefined&&role!==r)return '';
      return (requiredTools[i]||[]).map(id=>{
        const key=toolKey(r,id);if(get(key))return '';
        return `<div class="line d-issue">${icon('circle-alert')}<span class="grow">${roles[r]}已关闭「${toolInfo[id][0]}」，无法交付${steps[i]}。</span>${btn('开启工具',null,()=>change(()=>set(key,true)),'sm')}</div>`;
      }).join('');
    }).join('');
  }
  function planSelector(){
    const names=[...presets,...get('savedPlans').map(p=>p.name)];
    const custom=planName(local?{...saved[0],...draft[1]}:draft[0])==='自定义';
    return option('plan','流程预设',v=>`<div class="d-choices">${tabs(presets,custom?-1:v,applyPlan)}${names.slice(3).map((name,i)=>btn(name,!custom&&v===i+3?'check':null,()=>applyPlan(i+3),'sm')).join('')}${custom?status('自定义'):''}</div>`,'',()=>planName(saved[0]));
  }
  const planKeys=()=>planFields(get('order'));
  function applyPlan(index){
    const plan=[...workflowPresets,...get('savedPlans')][index].values;
    const labels={order:'步骤顺序',rhythm:'制作节奏',end:'章末复核',fidelityReview:'忠实度检查',styleReview:'文风审稿'};
    const changed=Object.keys(plan).filter(k=>JSON.stringify(get(k))!==JSON.stringify(plan[k])).map(k=>labels[k]||(k.startsWith('gate')?gates[+k.slice(4)]+'确认':steps[+k.slice(4)]||'自定义检查'));
    planDiff=changed.length?'已调整：'+changed.join('、'):'';
    change(()=>{for(const k of planKeys())delete draft[local][k];Object.assign(draft[local],structuredClone(plan),{plan:index});editingCheck=-1});
  }
  function savePlan(){
    if(!planTitle.trim())return toast('请填写预设名称');
    planTitle=planTitle.trim();
    if(['自定义',...presets,...get('savedPlans').map(p=>p.name)].includes(planTitle))return toast('预设名称已存在');
    const keys=planKeys();
    const values=Object.fromEntries(keys.map(k=>[k,structuredClone(get(k))]));
    change(()=>{set('savedPlans',[...get('savedPlans'),{name:planTitle,values}]);set('plan',get('savedPlans').length+2);creatingPlan=false;planTitle=''});
  }
  function handle(i,label,move){
    return `<button class="d-grip" draggable="true" title="拖动排序，也可使用上下方向键" aria-label="调整${h(label)}顺序" ${on(e=>{drag=i;e.dataTransfer.setData('text/plain',String(i))},'dragstart')} ${on(e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();move(i,i+(e.key==='ArrowUp'?-1:1))}},'keydown')}>${icon('grip-vertical')}</button>`;
  }
  const drop=(index,move)=>`${on(e=>e.preventDefault(),'dragover')} ${on(e=>{e.preventDefault();if(drag!=null)move(drag,index);drag=null},'drop')}`;
  function moveStep(from,to){
    const order=[...get('order')];if(to<0||to>=order.length)return;
    order.splice(to,0,...order.splice(from,1));
    for(const [a,b] of [[0,1],[0,2],[2,3],[3,4]])if(order.indexOf(a)>order.indexOf(b))return toast(`${steps[b]}需要先完成${steps[a]}`);
    if(order[0]!==0)return toast('检查需要先有剧本');
    change(()=>set('order',order));
  }
  function stepLimit(i,s){
    if(i===1)return ['审稿总轮数','maxReviewRounds',1];
    if(i===0)return ['返修次数','maxReviewRounds',0];
    return [i===3?'出图重试':i===4?'验收重试':i===2?'演出重试':'检查重试','maxRetries',0];
  }
  function stepControls(i,step,update){
    const label=steps[i]||'自定义检查',patch=values=>update({...get('step'+i),...values});
    const [limit,key,min]=stepLimit(i,step),policies=step.allowedFailurePolicies;
    function setCount(v){
      if(v===''||!Number.isInteger(+v)||+v<min)return;
      if(i>1){step[key]=+v;return}
      const rounds=+v+(i===0?1:0);
      for(const j of [0,1]){set('step'+j,{...get('step'+j),maxReviewRounds:rounds});const input=$(`main input[aria-label="${j?'审稿总轮数':'返修次数'}"]`);if(input)input.value=rounds-(j===0?1:0)}
    }
    const policy=policies.length===1?`<span class="muted">${policyNames.stop_and_wait}</span>`:tabs(policies.map(k=>`<span title="${policyNames[k]}">${{stop_and_wait:'等待',keep_valid:'保留合格',use_placeholder:'占位'}[k]}</span>`),policies.indexOf(step.failurePolicy),j=>patch({failurePolicy:policies[j]}));
    return `<div class="d-step-tools">${toggle(label,step.enabled,v=>patch({enabled:v}))}${step.custom?select('执行职务',roles,roles[step.role],v=>patch({role:roles.indexOf(v)})):`<span>${roles[step.role]}</span>`}
      ${modelSelect(label+'模型',step.model,v=>patch({model:v}),'step',m=>i===3?m.kind==='image':m.kind==='text'&&(i!==4||m.vision))}
      <label class="line d-limit"><span>${limit}</span>${field(limit,step[key]-(i===0?1:0),setCount,'number',`min="${min}" required`)}</label>${policy}</div>`;
  }
  const stepLabels='<span>启用</span><span>职务</span><span>模型</span><span>轮数与重试</span><span>失败处理</span>';
  function stepOption(i){
    const name=steps[i]||'自定义检查';
    return option('step'+i,name,(s,update)=>`<div class="stack"><div class="d-step-tools muted">${stepLabels}</div>${stepControls(i,s,update)}<div class="line muted">自动接受${toggle(name+'自动接受',s.auto,v=>update({...s,auto:v}))}</div>${s.custom?field('检查要求',s.text,v=>s.text=v,'area','placeholder="写下要核对的内容"'):''}</div>`,'',s=>{const [limit,key]=stepLimit(i,s);return s.enabled?`${roles[s.role]} · ${bindingText(s.model)} · ${limit} ${s[key]-(i===0?1:0)} · ${policyNames[s.failurePolicy]}`:'关闭'});
  }
  let nextStep=steps.length;
  function addCheck(){
    const order=[...get('order')],i=nextStep++;
    change(()=>{set('step'+i,{enabled:true,role:3,model:'跟随职务',maxRetries:0,auto:false,failurePolicy:'stop_and_wait',allowedFailurePolicies:['stop_and_wait','keep_valid'],custom:true,text:''});order.splice(order.indexOf(1)+1,0,i);set('order',order);editingCheck=i});
    const fields=document.querySelectorAll('textarea[aria-label="检查要求"]');
    fields[[...order].filter(j=>j>=steps.length&&(!local||'step'+j in draft[1])).indexOf(i)]?.focus();
  }
  function workflow(){
    const planAction=creatingPlan?`<div class="line">${field('流程名称',planTitle,v=>planTitle=v,'text','placeholder="预设名称"')}${btn('另存',null,savePlan,'sm')}${ib('取消','x',()=>{creatingPlan=false;refresh()})}</div>`:btn('另存为预设','save',()=>{creatingPlan=true;refresh()},'ghost sm');
    const header=`<div class="d-rows d-flow-plan">${planSelector()}${segment('rhythm','制作节奏',['逐章制作','整卷先写再画'])}</div>`+
      (planDiff?`<p class="muted">${planDiff}</p>`:'');
    const gatePanel=local?group('等待确认',gates.map((name,i)=>sw('gate'+i,name)).join('')+sw('end','章末复核')):group('等待确认',`<div class="d-gates">${[...gates,'章末复核'].map((s,i)=>{const key=i===5?'end':'gate'+i;return `<div class="line" data-field="${s}">${s}${toggle(s,get(key),v=>change(()=>set(key,v)))}</div>`}).join('')}</div>`);
    const orderText=order=>order.map(i=>steps[i]||'自定义检查').join(' → ');
    const orderOption=local?option('order','步骤顺序',order=>`<div class="d-choices">${order.map((i,j)=>`<span class="line" ${drop(j,moveStep)}>${handle(j,steps[i]||'自定义检查',moveStep)}${steps[i]||'自定义检查'}</span>`).join('')}</div>`,'',orderText):'';
    const table=local?orderOption+get('order').map(stepOption).join(''):`<div class="d-step muted"><span>步骤</span><div class="d-step-tools">${stepLabels}</div></div>`+get('order').map((i,j)=>{
      const step=get('step'+i),label=steps[i]||'自定检查';
      return `<div class="d-step" ${drop(j,moveStep)}><div class="line">${handle(j,label,moveStep)}${step.custom?`<button ${on(()=>{editingCheck=editingCheck===i?-1:i;refresh()})}>${label}${icon('chevron-down',12)}</button>`:label}</div>${stepControls(i,step,v=>change(()=>set('step'+i,v)))}</div>${step.custom&&editingCheck===i?`<div class="d-check-input line">检查要求${field('检查要求',step.text,v=>step.text=v,'area','placeholder="写下要核对的内容"')}${ib('移除检查','trash-2',()=>change(()=>{set('order',get('order').filter(j=>i!==j));delete draft[local]['step'+i]}))}</div>`:''}`;
    }).join('');
    return header+gatePanel+`<section class="d-group"><div class="line"><h3 class="grow">每章步骤</h3>${planAction}${btn('自定义检查','plus',addCheck,'sm')}</div>${problems()}<div class="d-table">${table}</div></section>`;
  }
  function writerBinding(){
    const list=get('writers'),names=list.map(p=>p.name);
    return option('writer','编剧预设',(value,fn)=>`<div class="d-choices">${names.length<=5?tabs(names.map(h),list.findIndex(p=>p.id===value),i=>fn(list[i].id)):list.map(p=>btn(p.name,value===p.id?'check':null,()=>fn(p.id),'sm')).join('')}</div>`,'',id=>list.find(p=>p.id===id)?.name||'未分配');
  }
  function content(name){
    if(roles.includes(name))return rolePage(roles.indexOf(name));
    switch(name){
      case '通用':return general();case '制作流程':return workflow();case '创作默认':return creative();
      case '编剧预设':return group('写作',writerBinding()+roleBinding('writer')+text('prompt2','追加要求'));
      case '制作高级':return advanced();case '作品外观':return appearance();case '作品规则':return rulesPage();
      case '游玩':return playback();case '关于':return about();
    }
  }
  function settings(){
    local=+(route==='work-settings');
    if(!local)syncPlayerDefaults();
    if(local)workScope();
    initProviders();
    if(route==='settings-models'){sections[0]='模型与供应商';return modelSettings()}
    if(!local&&sections[0]==='模型与供应商')sections[0]='通用';
    if(!local&&state.role!=null){fromChat=state.role;sections[0]=roles[state.role];delete state.role}
    if(!local&&!dirty[0]){saved[0].theme=draft[0].theme=['light','dark','system'].indexOf(mode);saved[0].language=draft[0].language=state.locale}
    const name=sections[local],role=roles.indexOf(name),title=local?'作品设置':'设置';
    const index=settingsIndex();
    return css+t2({title,context:local?currentWork().name:'',back:local?'studio':fromChat!=null?'library':null,actions:search(index.flat().length,filter)+saveButtons(),body:navigation()+pane(`<div class="d-page ${local?'d-work':''} ${['创作默认','关于'].includes(name)?'d-compact':''}"><h2 class="line">${role>=0?av(role,32):''}${name}</h2>${content(name)}</div>`,null,'d-content')});
  }
  function mountSettings(){
    if(!local&&fromChat!=null){
      const button=$('.compact-head .ib');button.onclick=()=>{fromChat=null;back('library');reopenChat()};
    }
  }
  register('settings','设置',settings,{mount:mountSettings});register('work-settings','作品设置',settings,{nav:'studio'});
  register('settings-models','设置 · 模型与供应商',settings,{nav:'settings'});

  // The preset editor shares the global draft with the writer's role page.
  const writer=()=>get('writers').find(p=>p.id===selectedPreset);
  function choosePreset(i){selectedPreset=get('writers')[i].id;trial='';block=0;phase=0;render()}
  function createPreset(p){
    if(get('writers').some(w=>w.id===p.id))p.id=crypto.randomUUID();
    get('writers').push(p);mark();choosePreset(get('writers').length-1);$('.d-name').focus();$('.d-name').select();
  }
  function exportPreset(){
    const p=writer(),error=validatePreset(p);if(error)return toast(error);
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'}));a.download=p.name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  function validatePreset(p){
    const settings=p?.writerSettings;
    if(typeof p?.id!=='string'||!p.id||typeof p.name!=='string'||!p.name.trim()||!Array.isArray(p.blocks)||!Array.isArray(settings?.replacements)||typeof settings.style!=='string'||typeof settings.constraints!=='string'||settings.sampling!=null&&(typeof settings.sampling!=='object'||Array.isArray(settings.sampling)))return '请检查编剧预设名称和内容';
    const ids=new Set();
    for(const [i,b] of p.blocks.entries()){
      if(typeof b?.id!=='string'||!b.id||ids.has(b.id)||typeof b.name!=='string'||!b.name.trim()||typeof b.enabled!=='boolean'||typeof b.content!=='string'||!Object.hasOwn(sources,b.source)||!Object.hasOwn(positions,b.position)||!Object.hasOwn(speakers,b.role)||b.position==='system_start'&&b.role!=='system'||b.position==='message_depth'&&(!Number.isInteger(b.depth)||b.depth<0))return `第 ${i+1} 个提示块有误`;
      ids.add(b.id);
    }
    const {temperature,topP,maxOutputTokens}=settings.sampling||{};
    if(temperature!=null&&(!Number.isFinite(temperature)||temperature<0||temperature>2)||topP!=null&&(!Number.isFinite(topP)||topP<0||topP>1)||maxOutputTokens!=null&&(!Number.isSafeInteger(maxOutputTokens)||maxOutputTokens<1))return '采样参数超出范围';
    for(const [i,r] of settings.replacements.entries()){
      if(!r||typeof r.find!=='string'||!r.find||typeof r.replace!=='string'||r.flags!=null&&typeof r.flags!=='string'||r.name!=null&&typeof r.name!=='string'||r.enabled!=null&&typeof r.enabled!=='boolean'||!['body','full_script'].includes(r.scope??'body'))return `第 ${i+1} 条规则有误，请检查匹配与替换`;
      try{new RegExp(r.find,r.flags||'g')}catch{return `第 ${i+1} 条规则「${r.name||'未命名'}」的匹配表达式或标志有误`}
    }
  }
  async function importPreset(e){
    const file=e.target.files[0];if(!file)return;
    let p;try{p=JSON.parse(await file.text())}catch{toast('无法读取编剧预设');return}
    const error=validatePreset(p);if(error)return toast(error);
    p.writerSettings.sampling??={};for(const b of p.blocks)if(b.source!=='custom')b.content='';
    createPreset(p);
  }
  function presetList(){
    const list=get('writers'),p=writer();
    function remove(){
      change(()=>{list.splice(list.indexOf(p),1);selectedPreset=list[0].id;if(p.id===get('writer'))set('writer',selectedPreset);trial='';block=0});
    }
    function copy(){const clone=structuredClone(p);clone.name+=' 副本';clone.blocks.forEach(b=>b.id=crypto.randomUUID());createPreset(clone)}
    return `<div class="spread"><h3>预设</h3>${btn('新建','plus',()=>createPreset(newPreset('新预设')),'sm')}</div><div class="grow scroll">${list.map((item,i)=>`<button class="row ${item===p?'selected':''}" ${on(()=>choosePreset(i))}>${icon('notebook-text')}<span class="grow d-preset-name">${h(item.name)}</span>${item.id===get('writer')?status('默认'):''}</button>`).join('')}</div><div class="line">${btn('设为默认',null,p.id===get('writer')?null:()=>change(()=>set('writer',p.id)),'ghost sm')}${ib('复制预设','book-copy',copy)}${ib('删除预设','trash-2',list.length>1?remove:null)}</div><div class="line">${btn('导入','upload',()=>$('.d-import').click(),'ghost')}${btn('导出','download',exportPreset,'ghost')}<input class="d-import" type="file" hidden accept=".json" ${on(importPreset,'change')}></div>`;
  }
  function moveBlock(from,to){
    const list=writer().blocks;if(to<0||to>=list.length)return;
    change(()=>{list.splice(to,0,...list.splice(from,1));block=to});
  }
  function blockEditor(b,i){
    const update=patch=>change(()=>{
      Object.assign(b,patch);if(b.position!=='message_depth')delete b.depth;else b.depth??=0;
      if(b.position==='system_start')b.role='system';if(b.source!=='custom')b.content='';
    });
    const active=i===block,settings=writer().writerSettings;
    const content=!active?'':b.source==='custom'?field('提示内容',b.content,v=>b.content=v,'area'):['style','constraints'].includes(b.source)?field(sources[b.source],settings[b.source],v=>settings[b.source]=v,'area'):`<p class="muted">${h(sampleContext()[b.source])}</p>`;
    const pos=Object.keys(positions);
    return `<section class="d-block ${active?'d-active':''}" ${drop(i,moveBlock)}><div class="d-block-line">${handle(i,b.name,moveBlock)}${toggle(b.name,b.enabled,v=>update({enabled:v}))}<button class="d-open" aria-expanded="${active}" ${on(()=>{block=active?-1:i;refresh()})}><b>${h(b.name)}</b><span>${speakers[b.role]}</span><span>${b.position==='message_depth'?'深度 '+b.depth:positions[b.position]}</span>${icon(active?'chevron-up':'chevron-down',14)}</button></div>
      ${active?`<div class="stack d-expanded"><div class="line">${field('提示块名称',b.name,v=>{b.name=v;$('.d-active b').textContent=v})}${enumSelect('内容来源',sources,b.source,v=>update({source:v}))}${ib('删除提示块','trash-2',()=>change(()=>{writer().blocks.splice(i,1);block=-1}))}</div>
      ${content}<div class="line d-pos">${tabs(Object.values(speakers),+(b.role==='user'),v=>update({role:v?'user':'system',position:v&&b.position==='system_start'?'before_body':b.position}))}${tabs(Object.values(positions),pos.indexOf(b.position),v=>update({position:pos[v]}))}</div>${b.position==='message_depth'?row('距末尾消息数',field('注入深度',b.depth,v=>b.depth=+v,'number','min="0" required')):''}</div>`:''}</section>`;
  }
  async function importRules(e){
    const file=e.target.files[0];if(!file)return;
    let data;try{data=JSON.parse(await file.text())}catch{return toast('无法读取正则文件')}
    const list=Array.isArray(data)?data:data?.replacements||data?.regex_scripts||data?.extensions?.regex_scripts||data?.data?.extensions?.regex_scripts||[data];
    if(!Array.isArray(list))return toast('没有可导入的规则');
    const parsed=[];
    for(const r of list){
      if(!r||r.promptOnly&&!r.markdownOnly||r.placement?.length&&!r.placement.includes(2))continue;
      const raw=r.findRegex??r.find??r.pattern;if(typeof raw!=='string')continue;
      const literal=r.findRegex&&raw.match(/^\/(.*)\/([dgimsuvy]*)$/s),find=literal?literal[1]:raw,flags=r.flags||literal?.[2]||'g';
      const replace=typeof r.replaceString==='string'?r.replaceString.replaceAll('{{match}}',()=>'$&'):r.replace||'';
      if(!find||typeof replace!=='string')continue;
      try{new RegExp(find,flags)}catch{continue}
      parsed.push({name:r.scriptName||r.name||'导入规则',find,flags,replace,enabled:r.disabled==null?r.enabled!==false:!r.disabled,scope:r.scope==='full_script'?'full_script':'body'});
    }
    if(parsed.length)change(()=>writer().writerSettings.replacements.push(...parsed));
    toast(`已导入 ${parsed.length} 条，跳过 ${list.length-parsed.length} 条`);
  }
  function regexPanel(p){
    const list=p.writerSettings.replacements;
    const add=()=>{change(()=>list.push({name:'新规则',find:'',flags:'g',replace:'',scope:'body',enabled:true}));$('.d-rule:last-child input').focus()};
    const move=(from,to)=>{if(to>=0&&to<list.length)change(()=>list.splice(to,0,...list.splice(from,1)))};
    return `<section><div class="line d-block-head"><h3 class="grow">正则规则</h3>${btn('导入正则','upload',()=>$('.d-import-rules').click(),'ghost sm')}<input hidden class="d-import-rules" type="file" accept=".json" ${on(importRules,'change')}>${btn('添加规则','plus',add,'sm')}</div>
      ${list.map((r,i)=>`<div class="stack d-rule" ${drop(i,move)}><div class="line">${handle(i,r.name||'规则',move)}${toggle('启用规则',r.enabled!==false,v=>change(()=>r.enabled=v))}${field('规则名称',r.name,v=>r.name=v,'text','placeholder="规则名称"')}<span class="muted">标志</span>${field('标志',r.flags,v=>r.flags=v,'text','placeholder="g"')}${ib('删除规则','trash-2',()=>change(()=>list.splice(i,1)))}</div><div class="line">${field('匹配',r.find,v=>r.find=v,'text','placeholder="匹配"')}${icon('arrow-right',14)}${field('替换',r.replace,v=>r.replace=v,'text','placeholder="替换"')}${tabs(['正文','完整剧本'],+(r.scope==='full_script'),v=>change(()=>r.scope=v?'full_script':'body'))}</div></div>`).join('')}</section>`;
  }
  function manager(){
    const p=writer();
    const add=()=>{change(()=>{block=p.blocks.push({id:crypto.randomUUID(),name:'新提示块',content:'',source:'custom',role:'system',position:'before_body',enabled:true})-1});$('.d-expanded input').focus();$('.d-expanded input').select()};
    return `<div class="reading"><div class="spread d-manager-title"><input class="d-name grow" aria-label="预设名称" value="${h(p.name)}" ${on(e=>{p.name=e.target.value;$('.d-presets .selected .d-preset-name').textContent=p.name;mark()},'input')}>${tabs(['落笔','备料','正则'],phase,i=>{phase=i;refresh()})}</div>`+
      (phase===2?regexPanel(p):phase===1?`<h3>备料工具</h3><p class="muted">仅限只读查阅，正式落笔时关闭全部工具。</p>${preparation.map(id=>{const [label,desc]=toolInfo[id];return row(label,toggle(label,get(toolKey(2,id)),v=>change(()=>set(toolKey(2,id),v))),desc)}).join('')}`:
        `<div class="spread d-block-head"><h3>落笔提示块</h3>${btn('添加提示块','plus',add,'sm')}</div>${p.blocks.map(blockEditor).join('')}`)+'</div>';
  }
  let sampleText='渡船靠岸，旅人的信封滑到脚边。\n阿雾：你也在找灯塔？\n旅人：请问。。灯塔还亮着吗？';
  function sampleContext(){
    const chapter=volumes[state.volume].chapters[state.chapter-1];
    const cast=currentWork().importReport?[]:characters;
    return {source:sampleText,notes:get(toolKey(2,'source_read'))?sampleText.split('\n')[0]:'未读取原文',bible:cast.map(c=>c[0]+'：'+c[2]).join('；')||'没有可用设定',context:chapter?.sceneData.at(-1)?.lines.at(-1)?.t||'没有前章'};
  }
  function assemble(preset){
    const context=sampleContext(),{style,constraints,sampling}=preset.writerSettings;
    const messages=[{role:'system',content:duties[2]+get('prompt2')},{role:'user',content:sampleText}];
    const points=Array.from({length:messages.length+1},()=>[]);
    for(const b of preset.blocks){
      if(!b.enabled)continue;
      const content={...context,style,constraints,custom:b.content}[b.source];
      const index={system_start:0,before_body:1,message_depth:Math.max(0,messages.length-(b.depth||0)),end:messages.length}[b.position];
      points[index].push({role:b.role,content});
    }
    return {messages:points.flatMap((list,i)=>messages[i]?[...list,messages[i]]:list),tools:[],sampling};
  }
  // File preview transforms the supplied excerpt, never a keyword-selected canned reply.
  function previewExcerpt(preset){
    const request=assemble(preset),source=request.messages.findLast(m=>m.role==='user'&&m.content===sampleText).content;
    const beforeText=source.split('\n').filter(Boolean).map(line=>line.includes('：')?line:'旁白：'+line).join('\n');
    let afterText=beforeText;
    for(const rule of preset.writerSettings.replacements){
      if(rule.enabled===false)continue;
      const re=new RegExp(rule.find,rule.flags||'g');
      afterText=rule.scope==='full_script'?afterText.replace(re,rule.replace):afterText.split('\n').map(line=>{const i=line.indexOf('：')+1;return line.slice(0,i)+line.slice(i).replace(re,rule.replace)}).join('\n');
    }
    const diff=[],issues=[];afterText.split('\n').forEach((line,i)=>{if(line!==beforeText.split('\n')[i])diff.push(i);if(!/^.+：.+/.test(line))issues.push(`第 ${i+1} 行缺少说话人或正文`)});
    return {beforeText,afterText,diff,validation:{ok:!issues.length,issues}};
  }
  function tryWriting(){
    const preset=writer(),error=validatePreset(preset),binding=effectiveBinding(draft[0],'writer');
    const max=resolveRef(binding.ref)[1]?.maxOutputTokens;
    trial=error||binding.issue||(!sampleText.trim()?'请填写试写原文':max&&preset.writerSettings.sampling.maxOutputTokens>max?'最大输出超过写作模型的上限':'');
    if(!trial){
      const result=previewExcerpt(preset);
      trial=result.validation.ok?result:result.validation.issues.join('；');
    }
    refresh();$('.d-result').scrollIntoView({block:'nearest'});
  }
  function tuning(){
    const sampling=writer().writerSettings.sampling;
    const limit=resolveRef(effectiveBinding(draft[0],'writer').ref)[1]?.maxOutputTokens;
    const control=(key,label,min,max,step)=>`<div class="d-sampling line"><span>${label}</span>${max?`<input type="range" aria-label="${label}滑杆" min="${min}" max="${max}" step="${step}" value="${sampling[key]??min}" ${on(e=>{sampling[key]=e.target.valueAsNumber;e.target.nextElementSibling.value=e.target.value;mark()},'input')}>`:'<span class="grow"></span>'}<input type="number" class="field" aria-label="${label}" placeholder="默认" min="${min}" ${max?`max="${max}"`:''} step="${step}" value="${sampling[key]??''}" ${on(e=>{sampling[key]=e.target.value===''?null:e.target.valueAsNumber;if(max)e.target.previousElementSibling.value=sampling[key]??min;mark()},'input')}></div>`;
    return `<section class="stack"><h3>采样</h3>${control('temperature','温度',0,2,.01)}${control('topP','核采样',0,1,.01)}${control('maxOutputTokens','最大输出',1,limit,1)}</section>
      <section class="stack"><h3>试写原文</h3>${field('试写原文',sampleText,v=>sampleText=v,'area')}${btn('试写','feather',tryWriting)}${trial?`<div class="d-result"><div class="line">${av(2)}<b>编剧</b><span class="muted">原文片段预览 · 未调用模型</span></div>${typeof trial==='string'?`<p class="danger">${h(trial)}</p>`:`${phase===2?`<div class="muted">替换前</div><p>${h(trial.beforeText)}</p><div class="muted">替换后</div>`:''}<p>${h(trial.afterText)}</p>`}</div>`:'<p class="muted">按当前草稿预览，不改动正式剧本。</p>'}</section>`;
  }
  register('writer-preset','编剧预设',()=>{
    initProviders();
    local=0;return css+t2({title:'编剧预设',context:'设置',back:'settings',actions:saveButtons(),body:pane(presetList(),240,'d-presets')+pane(manager(),null,'d-manager')+pane(tuning(),320,'d-tuning')});
  },{nav:'settings'});

  const dimensions=['作品','章节','模型','职务'],metrics=['调用次数','输入词元','输出词元','缓存命中词元','生成图片'];
  // Each fixture is a request, including cross-chapter calls, retries with no
  // token report, and image batches. Never infer a model or image count by role.
  const projects=['雾港来信','雨季手记','群星入海','山间来客','昨日车站','无声的河'];
  const requestCases=[
    [0,null,'gpt-4.1',1201,176,0,0],[1,0,'gpt-4.1-mini',7931,621,3381,0],[2,1,'deepseek-chat',13563,3263,7123,0],
    [3,2,'gpt-4.1',8721,920,0,0],[4,2,'gpt-4.1-mini',5523,1192,521,0],[5,3,'gpt-4.1',720,313,0,0],
    [5,3,'gpt-image-1',0,0,0,2],[6,null,'gpt-4.1',4318,187,842,0],[2,4,'gpt-4o',3421,640,1600,0],
    [0,null,'deepseek-chat',null,null,null,0],[5,4,'gpt-image-1-mini',0,0,0,1],[2,5,'gpt-4o-mini',6372,814,152,0]
  ];
  const ledger=[],today=new Date(2026,11,14);
  const dateKey=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const daysAgo=i=>new Date(today.getFullYear(),today.getMonth(),today.getDate()-i);
  for(let day=0;day<60;day++)projects.forEach((name,w)=>{
    const count=Math.ceil((6-w)*[5,3,2,6,4,7,2][day%7]/2);
    for(let i=0;i<count;i++){
      const [role,chapter,model,inputTokens,outputTokens,cacheReadTokens,imageCount]=requestCases[(day*5+w*3+i)%requestCases.length];
      ledger.push({requestKey:`${day}-${w}-${i}`,workId:`project-${w}`,work:name,chapterId:chapter===null?null:`${w}-${chapter}`,chapter:chapter===null?'跨章':`第 ${chapter+1} 章`,createdAt:daysAgo(day),model,role:roles[role],inputTokens,outputTokens,cacheReadTokens,imageCount});
    }
  });
  let span=1,dimension=0,metric=0,drilled='',interval=0,filterModel='',filters=false,from=dateKey(daysAgo(29)),until=dateKey(today);
  const format=n=>n.toLocaleString('zh-CN'),color=i=>`var(--c${i%6+1})`;
  function usage(){
    const start=span===3?from:dateKey(daysAgo([6,13,29][span])),end=span===3?until:dateKey(today);
    const totals=metrics.map(()=>0),groups=new Map(),buckets=new Map();
    const bucket=d=>dateKey(d).slice(0,interval?7:10);
    const first=new Date(start+'T00:00:00'),last=new Date(end+'T00:00:00');
    for(const d=new Date(Math.max(+first,+daysAgo(59)));d<=last;d.setDate(d.getDate()+1))if(!buckets.has(bucket(d)))buckets.set(bucket(d),buckets.size);
    const dates=[...buckets.keys()],days=dates.length;
    for(const entry of ledger){
      if(entry.createdAt<first||entry.createdAt>last||drilled&&entry.work!==drilled||filterModel&&entry.model!==filterModel)continue;
      const name=[entry.work,drilled?entry.chapter:entry.work+' · '+entry.chapter,entry.model,entry.role][dimension];
      if(!groups.has(name))groups.set(name,{name,values:metrics.map(()=>0),daily:Array(days).fill(0)});
      const g=groups.get(name),values=[1,entry.inputTokens??0,entry.outputTokens??0,entry.cacheReadTokens??0,entry.imageCount];
      values.forEach((n,i)=>{totals[i]+=n;g.values[i]+=n});g.daily[buckets.get(bucket(entry.createdAt))]+=values[metric];
    }
    const rows=[...groups.values()].sort((a,b)=>b.values[metric]-a.values[metric]);
    const chart=rows.slice(0,6);
    if(rows.length>6)chart[5]={name:'其他',daily:chart[5].daily.map((_,i)=>rows.slice(5).reduce((sum,g)=>sum+g.daily[i],0))};
    const bars=Array.from({length:days},(_,i)=>chart.reduce((sum,g)=>sum+g.daily[i],0));
    const raw=Math.max(1,...bars)/4,unit=10**Math.floor(Math.log10(Math.max(1,raw))),tick=Math.ceil(raw/unit)*unit;
    const date=i=>interval?dates[i]:dates[i].slice(5).replace('-','/');
    const readout=(i,j)=>{const el=$('.d-readout');el.textContent=i==null?'':`${date(i)}　${chart[j].name} ${format(chart[j].daily[i])}　合计 ${format(bars[i])}`};
    const kpis=totals.map((n,i)=>`<button aria-pressed="${i===metric}" ${on(()=>{metric=i;render()})}><span class="muted">${metrics[i]}</span><strong>${format(n)}</strong></button>`).join('');
    const graph=`<div class="d-chart card"><div class="spread"><div class="line d-legend">${chart.map((g,j)=>`<span><i style="background:${color(j)}"></i>${g.name}</span>`).join('')}</div><div class="muted d-readout"></div></div>
      <div class="d-plot">${[0,1,2,3,4].map(t=>`<div class="d-gridline muted" style="bottom:${t*25}%"><span>${tick*t>=10000?tick*t/10000+' 万':format(tick*t)}</span></div>`).join('')}
      ${bars.map((n,i)=>`<div class="d-bar" ${on(()=>readout(),'mouseleave')}><div>${chart.map((g,j)=>`<span aria-label="${date(i)} ${g.name} ${format(g.daily[i])}" style="background:${color(j)};height:${100*g.daily[i]/(4*tick)}%" ${on(()=>readout(i,j),'mouseenter')}></span>`).join('')}</div></div>${i%Math.ceil(days/(interval?8:14))===0?`<small class="muted" style="left:${(i+.5)*100/days}%">${date(i)}</small>`:''}`).join('')}</div></div>`;
    const table=`<div class="d-detail"><div class="d-data-row muted"><span>${dimensions[dimension]}</span>${metrics.map(s=>`<span>${s}</span>`).join('')}</div>${rows.map((g,j)=>{
      const cells=`<span class="line"><i style="background:${color(Math.min(j,5))}"></i>${g.name}${!dimension?icon('chevron-right',14):''}</span>${g.values.map((n,i)=>`<span class="${i===metric?'d-bold':''}">${format(n)}</span>`).join('')}`;
      return dimension?`<div class="d-data-row">${cells}</div>`:`<button class="d-data-row" ${on(()=>{drilled=g.name;dimension=1;render()})}>${cells}</button>`;
    }).join('')}</div>`;
    const actions=tabs(['近 7 天','近 14 天','近 30 天','自定义'],span,i=>{span=i;render()})+ib('筛选用量','sliders-horizontal',()=>{filters=!filters;render()});
    const time=span===3?`<div class="line d-dates">${['开始日期','结束日期'].map((label,i)=>`<input type="date" class="field" aria-label="${label}" max="${dateKey(today)}" value="${i?until:from}" ${on(e=>{if(!e.target.value||!e.target.validity.valid)return;if(i)until=e.target.value;else from=e.target.value;render()},'change')}>`).join('')}${from>until?'<span class="danger">结束日期不能早于开始日期</span>':''}</div>`:'';
    const allModels=[...new Set(ledger.map(r=>r.model))];
    const filterPanel=filters?`<div class="line d-filters">作品${select('筛选作品',['全部作品',...projects],drilled||'全部作品',v=>{drilled=v==='全部作品'?'':v;render()})}模型${select('筛选模型',['全部模型',...allModels],filterModel||'全部模型',v=>{filterModel=v==='全部模型'?'':v;render()})}</div>`:'';
    const controls=`<div class="spread d-dimensions"><h2>${drilled?drilled+' · ':''}${metrics[metric]}</h2><span class="grow"></span>${filterModel?btn(filterModel,'x',()=>{filterModel='';render()},'ghost sm'):''}${drilled?btn('全部作品','x',()=>{drilled='';dimension=0;render()},'ghost sm'):''}${tabs(['按日','按月'],interval,i=>{interval=i;render()})}${tabs(dimensions,dimension,i=>{dimension=i;if(!i)drilled='';render()})}</div>`;
    return css+t1({title:'用量',actions,body:`<div class="d-usage">${time}${filterPanel}<div class="d-kpis">${kpis}</div>${controls}<div class="scroll grow">${rows.length?graph+table:'<p class="muted">所选范围没有请求记录</p>'}<p class="muted d-usage-note">未计入：无法读取用量记录的工程。跨章请求只计一次。</p></div></div>`});
  }
  register('usage','用量',usage);

  const css=`<style>
    .d-model-area{display:flex;flex-direction:column;padding:var(--space-5)}.d-provider-split{display:grid;grid-template-columns:clamp(180px,13vw,224px) minmax(0,760px);gap:var(--space-5);min-height:0;justify-content:center;flex:1}.d-provider-split nav .row{min-height:62px}.d-provider-split small,.d-fetch small{display:block;color:var(--color-on-surface-variant);font-size:var(--text-12);margin-top:var(--space-1)}.d-provider-detail{display:flex;flex-direction:column;gap:var(--space-4)}.d-provider-card{border:1px solid var(--hairline);border-radius:var(--radius-card);padding-inline:var(--space-5)}.d-provider-card>:first-child{min-height:54px;border-bottom:1px solid var(--hairline)}.d-model-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-3) var(--space-4);padding-block:var(--space-4)}.d-form-label{display:grid;gap:var(--space-1);font-size:var(--text-13);min-width:0}.d-form-label>span{color:var(--color-on-surface-variant)}.d-wide{grid-column:1/-1}.d-model-form .tabs{justify-self:start}.d-connection-actions{padding-block:var(--space-3);border-top:1px solid var(--hairline)}.d-model-row{padding-block:var(--space-4)}.d-model-row+.d-model-row,.d-slot+.d-slot{border-top:1px solid var(--hairline)}.d-model-row .grow>.line{gap:var(--space-2);flex-wrap:wrap;overflow-wrap:anywhere}.d-model-row .muted{font-size:var(--text-12);margin-top:var(--space-1)}.d-pill{font-size:var(--text-12);padding:var(--space-px-2) var(--space-2);border-radius:var(--radius-tag);background:var(--surface-sunken)}.d-model-actions{gap:0}.d-model-row,.d-slot,.d-connection-actions{flex-wrap:wrap}.d-tested{width:100%}.d-slot-list{width:min(100%,760px);margin-inline:auto}.d-slot{min-height:clamp(92px,11vh,124px);padding-block:var(--space-3)}.d-slot p{margin-top:var(--space-1);font-size:var(--text-13);overflow-wrap:anywhere}.d-slot-icon,.d-provider-empty>span{display:grid;place-items:center;width:38px;height:38px;border-radius:var(--radius-inset);background:var(--surface-sunken)}.d-slot select,.d-row>.d-model-select{width:clamp(228px,20vw,298px)}.d-model-select{max-width:100%}.d-provider-empty{margin:auto;justify-items:center;text-align:center}.d-provider-empty>span{width:56px;height:56px;margin-bottom:var(--space-2)}.d-provider-empty .btn{margin-top:var(--space-4)}.d-model-list>p{padding:var(--space-6);text-align:center}.d-notice{border-radius:var(--radius-inset);background:var(--surface-sunken);padding:var(--space-3) var(--space-4);margin-bottom:var(--space-4)}
    .d-model-dialog{width:560px;max-height:82vh;padding:var(--space-5);margin:auto;color:inherit;background:var(--surface-overlay);border:1px solid var(--glass-border);border-radius:var(--radius-shell);box-shadow:var(--shadow-overlay)}.d-model-dialog::backdrop{background:var(--scrim)}.d-model-dialog header{margin-bottom:var(--space-3)}.d-model-dialog footer{margin-top:var(--space-4)}.d-model-dialog [role=alert]:empty{display:none}.d-fetch{max-height:48vh}.d-fetch-search{border-radius:var(--radius-control);background:var(--surface-sunken);padding:var(--space-2) var(--space-3)}.d-fetch-search input{box-shadow:none;border:none;background:none;outline:none;color:inherit}.d-fetch .row{min-height:52px}.d-check{height:18px;width:18px;display:grid;place-items:center;border-radius:var(--radius-tag);border:1px solid var(--color-outline)}.d-fetch [aria-pressed=true] .d-check{background:var(--color-primary);color:var(--color-on-primary);border:none}.d-fetch [disabled]{opacity:.65}.d-fetch .status{padding-inline:var(--space-3)}
    @media(max-width:1399px){.d-model-area{padding:var(--space-3)}.d-provider-split{gap:var(--space-3)}.d-provider-card{padding-inline:var(--space-3)}.d-model-list>.line{gap:var(--space-1)}.d-model-form{gap:var(--space-2)}.d-model-form .field{font-size:var(--text-13);padding-inline:var(--space-2)}.d-model-row{padding-block:var(--space-3)}.d-provider-detail{gap:var(--space-3)}.d-model-row .grow>.line{gap:var(--space-1)}.d-model-actions .btn{padding-inline:var(--space-1)}.d-provider-split nav .row{padding-inline:var(--space-2)}}
    .d-nav,.d-presets{padding:var(--space-4) var(--space-3)}.d-nav h3{font-size:var(--text-13);color:var(--color-on-surface-variant);padding:var(--space-5) var(--space-3) var(--space-2)}.d-nav h3:first-child{padding-top:var(--space-2)}.d-nav .nav{height:clamp(38px,4.7vh,48px)}.d-nav .nav:not(:has(.avatar)){padding-left:var(--space-4)}
    .d-notice+.panel .d-nav .nav{height:clamp(33px,calc(4.7vh - 5px),48px)}.d-notice+.panel .d-nav h3{padding-top:var(--space-3)}
    .d-page{width:min(100%,760px);margin:auto;padding-block:var(--space-2) var(--space-5);--row-height:clamp(60px,7.5vh,82px)}.d-page>h2{font-size:var(--text-20)}.d-group{margin-top:clamp(20px,3vh,36px)}.d-group h3{margin-block:var(--space-1) var(--space-3)}
    .d-rows{border:1px solid var(--hairline);border-radius:var(--radius-card);padding-inline:var(--space-5)}.d-row{display:flex;align-items:center;justify-content:space-between;gap:var(--space-4);padding-block:var(--space-3);min-height:var(--row-height,64px)}.d-row+.d-row,.d-rows details+.d-row{border-top:1px solid var(--hairline)}.d-row b,.d-open b,.d-bold{font-weight:500}.d-row p{margin-top:var(--space-1);line-height:1.6}.d-row>.line>svg{color:var(--color-on-surface-variant)}.d-row>select{min-width:176px}.d-row>textarea,.d-row>input{width:54%}.d-rows details{padding-block:var(--space-4)}.d-rows details p{margin-top:var(--space-3)}.d-rows details[open] svg{transform:rotate(90deg)}.d-rows>p{padding-block:var(--space-4)}
    .d-page textarea,.d-manager textarea{height:90px;resize:vertical;padding:var(--space-3);line-height:1.7}.d-page textarea{height:76px}.d-switch{width:36px;height:21px;border-radius:var(--radius-full);padding:3px;background:var(--color-outline);flex:none}.d-switch:after{display:block;content:'';width:15px;height:15px;border-radius:50%;background:var(--surface-raised)}.d-switch[aria-checked=true]{background:var(--color-primary)}.d-switch[aria-checked=true]:after{margin-left:auto;background:var(--color-on-primary)}.d-switch:hover{outline:3px solid var(--accent-wash)}.d-found{background:var(--accent-wash)}
    .d-work .d-row{min-height:clamp(66px,8vh,90px)}.d-source{display:grid;grid-template-columns:max-content minmax(0,1fr);align-items:center;gap:var(--space-4);width:67%}.d-source>span{line-height:1.65;overflow-wrap:anywhere}.d-source>.tabs,.d-source>select{justify-self:start}.d-source>select{min-width:160px}.d-source textarea{width:100%}.d-source:has(.d-step-tools){width:86%}.d-source:has(.d-step-tools) .d-step-tools{grid-template-columns:38px 76px minmax(96px,1fr) 56px 94px;gap:var(--space-1)}.d-source .d-step-tools .tabs button{padding-inline:var(--space-1)}.d-source .d-choices>.tabs{flex-wrap:wrap}.d-choices,.d-gates{display:flex;flex-wrap:wrap;gap:var(--space-2)}.d-gates{padding-block:var(--space-5);justify-content:space-between}.d-gates .line,.d-step .line{gap:var(--space-2)}
    .d-issue{margin-block:var(--space-3);padding:var(--space-3);background:var(--color-error-container);color:var(--color-on-error-container);border-radius:var(--radius-inset)}.d-table{margin:var(--space-2) 0 var(--space-3)}.d-step{display:grid;grid-template-columns:minmax(100px,1fr) 78%;align-items:center;min-height:clamp(54px,6.3vh,66px);border-bottom:1px solid var(--hairline)}.d-step.muted{min-height:36px}.d-step-tools{display:grid;grid-template-columns:44px 88px 1fr 60px 112px;align-items:center;gap:var(--space-2);font-size:var(--text-13)}.d-step-tools>*{min-width:0}.d-step-tools .field,.d-step-tools .tabs{height:36px;font-size:var(--text-13)}.d-step-tools .field{padding-inline:var(--space-2)}.d-step-tools .tabs button{padding-inline:var(--space-2);flex:1}.d-check-input{padding-block:var(--space-3)}.d-check-input textarea{flex:1}.d-grip{cursor:grab;color:var(--color-outline)}.d-grip:hover{color:var(--color-on-surface)}
    .d-presets{display:flex;flex-direction:column;gap:var(--space-4)}.d-presets>.spread{padding:var(--space-1) var(--space-2)}.d-presets>.line{justify-content:space-between;border-top:1px solid var(--hairline);padding-top:var(--space-3)}.d-preset-name,.d-open b{overflow-wrap:anywhere}.d-manager-title{margin-bottom:var(--space-5)}.d-name{font-size:var(--text-20);font-weight:700;background:none;border:none;color:inherit;box-shadow:none;padding:0}.d-block-head{margin-bottom:var(--space-3)}.d-block{border-bottom:1px solid var(--hairline);padding-inline:var(--space-3)}.d-block-line,.d-open{display:flex;align-items:center;gap:var(--space-3)}.d-open{flex:1;min-width:0;display:grid;grid-template-columns:1fr 48px 68px 16px;min-height:clamp(48px,6.4vh,70px)}.d-open span,.d-open svg{color:var(--color-on-surface-variant);font-size:var(--text-13)}.d-active{border-radius:var(--radius-inset);background:var(--surface-sunken);border-color:transparent}.d-block:has(.d-open:hover){background:var(--accent-wash);border-radius:var(--radius-inset)}.d-expanded{padding:0 var(--space-2) var(--space-4) var(--space-2)}.d-expanded .line input,.d-rule input{flex:1;width:0}.d-manager textarea{height:clamp(90px,12vh,156px)}.d-manager h3+p{margin-top:var(--space-3);line-height:1.7}
    .d-tuning section+section{padding-top:var(--space-5);margin-top:var(--space-5);border-top:1px solid var(--hairline)}.d-range{display:grid;align-items:center;grid-template-columns:60px minmax(80px,1fr) 46px;gap:var(--space-2);min-height:32px;font-size:var(--text-13)}.d-range input{width:100%;padding:0;accent-color:var(--color-primary);cursor:pointer;box-shadow:none}.d-range output{text-align:right}.d-rule{padding-block:var(--space-4);border-bottom:1px solid var(--hairline)}.d-rule .tabs{flex:none}.d-result{line-height:1.75;overflow-wrap:anywhere}.d-result p{margin-top:var(--space-1);white-space:pre-wrap}.d-result>.muted{margin-top:var(--space-4)}.d-result p+.muted{border-top:1px solid var(--hairline);padding-top:var(--space-4)}
    .d-source{position:relative}.d-source:has(>.tabs+.tabs)::after{content:'';position:absolute;grid-column:2;left:calc(var(--space-4) / -2);height:24px;border-left:1px solid var(--hairline-strong)}
    @media(max-width:1399px){.d-rule{gap:var(--space-1)}.d-rule .field{padding-inline:var(--space-2)}.d-rule .tabs button{padding-inline:var(--space-1)}}
    .d-usage{height:100%;display:flex;flex-direction:column}.d-kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:var(--space-3)}.d-kpis button{border-radius:var(--radius-card);padding:var(--space-4) var(--space-5);border:1px solid var(--hairline);background:var(--surface-raised)}.d-kpis button:hover,.d-detail button:hover{background:var(--accent-wash)}.d-kpis button[aria-pressed=true]{border-color:var(--color-primary)}.d-kpis strong{display:block;font:700 var(--text-24)/1.4 var(--font-display);margin-top:var(--space-1)}.d-dimensions{margin-block:var(--space-5)}.d-chart{height:300px;display:flex;flex-direction:column;gap:var(--space-5)}.d-legend{gap:var(--space-5);font-size:var(--text-13)}.d-legend span{display:flex;align-items:center;gap:var(--space-2)}.d-usage i{display:inline-block;width:10px;height:10px;border-radius:var(--space-px-3)}.d-plot{position:relative;display:flex;flex:1;margin:var(--space-2) 0 var(--space-6) 64px}.d-gridline{position:absolute;left:0;right:0;border-bottom:1px solid var(--hairline)}.d-gridline span{position:absolute;right:calc(100% + 12px);top:0;transform:translateY(-50%);white-space:nowrap}.d-bar{position:relative;flex:1;display:flex;justify-content:center}.d-bar>div{display:flex;flex-direction:column-reverse;align-self:stretch;width:58%;max-width:68px}.d-bar span{display:block}.d-bar span:last-child{border-radius:var(--radius-tag) var(--radius-tag) 0 0}.d-bar small{position:absolute;top:calc(100% + 6px);white-space:nowrap}.d-plot:has(.d-bar span:hover) .d-bar:not(:hover){opacity:.42}.d-bar:hover span:not(:hover){opacity:.74}.d-detail{margin-top:var(--space-5)}.d-data-row{display:grid;grid-template-columns:1.8fr repeat(5,1fr);align-items:center;width:100%;height:clamp(46px,5.3vh,60px);padding-inline:var(--space-5);text-align:right;border-bottom:1px solid var(--hairline)}.d-data-row>:first-child{text-align:left}.d-data-row.muted{height:36px}
    @media(max-height:850px){.d-nav h3{padding-top:var(--space-3)}.d-group{margin-top:var(--space-4)}.d-page{padding-block:0;--row-height:56px}.d-row{padding-block:var(--space-2)}.d-work .d-row{min-height:60px}.d-page .d-group h3{margin-bottom:var(--space-2)}.d-usage .d-dimensions{margin-block:var(--space-4)}.d-tuning section+section{padding-top:var(--space-4);margin-top:var(--space-4)}}
    @media(max-width:1399px){.d-step-tools{grid-template-columns:40px 80px minmax(132px,1fr) 56px 102px}.d-manager{padding:var(--space-4)}.d-expanded{padding-inline:0}.d-block-line,.d-open{gap:var(--space-2)}.d-open{grid-template-columns:1fr 36px 60px 14px}.d-legend{gap:var(--space-3)}.d-kpis button{padding-inline:var(--space-4)}}
    .d-page:has(.d-flow-plan){padding-block:0}.d-flow-plan{margin-top:var(--space-4)}.d-page:has(.d-flow-plan) .d-table{margin-bottom:0}.d-page:has(.d-flow-plan) .d-group{margin-top:var(--space-4)}.d-plot>small{position:absolute;top:calc(100% + 6px);transform:translateX(-50%);white-space:nowrap}.d-chart>.spread{position:relative}.d-readout:not(:empty){position:absolute;right:0;background:var(--surface-raised);padding-left:var(--space-3)}
    @media(max-height:920px){.d-work{padding-bottom:0}.d-gates{padding-block:var(--space-4)}}
    @media(max-height:850px){.d-open{min-height:46px}.d-step{min-height:50px}.d-manager-title{margin-bottom:var(--space-3)}}
    .d-nav .nav{height:clamp(35px,4.35vh,46px)}.d-notice+.panel .d-nav .nav{height:clamp(31px,calc(4.35vh - 4px),44px)}.d-notice+.panel .d-nav{padding-block:var(--space-2)}
    .d-pref-grid{display:grid;grid-template-columns:1fr 1fr;column-gap:var(--space-6)}.d-pref-grid .d-row:nth-child(2){border:0}.d-general .d-row,.d-work .d-row{min-height:clamp(46px,6.3vh,68px);padding-block:var(--space-2)}.d-general .d-group,.d-work .d-group{margin-top:var(--space-4)}.d-general .d-group h3,.d-work .d-group h3{margin-bottom:var(--space-2)}.d-row>input[type=number]{width:110px}.d-row .grow{overflow-wrap:anywhere}.d-row>.d-range{width:52%}
    .d-mark,.d-rule-head,.d-rule-form,.d-style-refs{padding-block:var(--space-4)}.d-mark input:nth-child(2){flex:1}.d-rule-form textarea{width:100%}.d-style-refs{display:grid;grid-template-columns:repeat(auto-fill,minmax(186px,1fr));gap:var(--space-2)}.d-style-thumb{--tw:48px;--th:36px}.d-style-refs .row{font-size:var(--text-13)}
    .d-step{grid-template-columns:114px minmax(0,1fr)}.d-step-tools{grid-template-columns:40px 80px minmax(104px,1fr) 122px 164px;gap:var(--space-2)}.d-step-tools .tabs{justify-self:start}.d-step-tools .tabs button{padding-inline:var(--space-1)}.d-limit{gap:var(--space-1);font-size:var(--text-12)}.d-limit input{width:52px;margin-left:auto}.d-source:has(.d-step-tools) .d-step-tools{grid-template-columns:38px 76px minmax(100px,1fr) 110px}.d-source:has(.d-step-tools) .d-step-tools>:last-child{grid-column:3/-1}.d-step-tools .tabs span{font-size:var(--text-12)}
    .d-rule .line{gap:var(--space-2)}.d-rule input[aria-label="标志"]{flex:0 0 64px}.d-sampling input[type=range]{flex:1;min-width:0;accent-color:var(--color-primary)}.d-sampling span:first-child{width:56px}.d-sampling .field{width:80px;padding-inline:var(--space-2)}.d-tuning textarea{height:104px;padding:var(--space-2);resize:vertical;line-height:1.5}.d-pos{flex-wrap:wrap;gap:var(--space-2)}.d-pos .tabs button{padding-inline:var(--space-2)}.d-expanded p{line-height:1.7}.d-dates,.d-filters,.d-usage-note{margin-block:var(--space-3)}.d-legend{flex-wrap:wrap}.d-plot>small{font-size:var(--text-12)}
    @media(max-height:850px){.d-general .d-row,.d-work .d-row{min-height:46px;padding-block:var(--space-1)}.d-general .d-group,.d-work .d-group{margin-top:var(--space-3)}.d-general .d-group h3,.d-work .d-group h3{margin-bottom:var(--space-1)}.d-manager .d-expanded{gap:var(--space-2)}.d-tuning section+section{padding-top:var(--space-3);margin-top:var(--space-3)}.d-result{line-height:1.5}.d-result>.muted,.d-result p+.muted{margin-top:var(--space-2);padding-top:0}}
    @media(max-width:1399px){.d-pos .tabs button{padding-inline:var(--space-1)}.d-source:has(.d-step-tools){width:90%}.d-manager .d-expanded{padding-inline:0}.d-rule .line{gap:var(--space-1)}}
    .d-compact .d-group{margin-top:var(--space-3)}.d-compact .d-group h3{margin-bottom:var(--space-1)}.d-compact .d-row{padding-block:var(--space-1);min-height:clamp(46px,6.3vh,68px)}.d-limit span{white-space:nowrap}.d-limit input{width:48px}.d-source:has(.d-step-tools) .d-step-tools{grid-template-columns:38px 76px minmax(98px,1fr) 116px}.d-usage .d-readout{border-radius:var(--radius-tag)}
    @media(max-width:1399px){.d-step-tools{grid-template-columns:44px 76px minmax(98px,1fr) 118px 155px;gap:var(--space-px-6)}.d-tuning textarea{height:90px}.d-compact{padding-bottom:0}}
  </style>`;
})();