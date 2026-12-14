const roles = ['制片','资料员','编剧','审稿','导演','画师','美术监修'];
const state = {locale:0,configured:true,playOnly:false,returnToImport:false,empty:false,chapter:0,scene:0,volume:0};
Object.defineProperty(state,'stopped',{get:()=>activeWork.manualStop,set:value=>setStopped(activeWork,value)});
// Public prototype fixtures: providerModelSchema, modelAssignmentsSchema and roleModelDefaults.
const modelConfig = (()=>{
  const text=(name,label,contextWindow,maxOutputTokens,vision=false)=>({id:name,name,label,kind:'text',contextWindow,maxOutputTokens,vision});
  const image=(name,label,nativeMaxEdge)=>({id:name,name,label,kind:'image',family:'openai',quality:'high',nativeMaxEdge});
  const providers=[
    {id:'openai',name:'OpenAI',format:'openai-responses',baseUrl:'https://api.openai.com/v1',apiKey:'••••',models:[
      text('gpt-4.1-mini','GPT-4.1 mini',1047576,32768,true),
      text('gpt-4.1','GPT-4.1',1047576,32768,true),
      image('gpt-image-1','GPT Image 1',1536)
    ]},
    {id:'deepseek',name:'DeepSeek',format:'openai-completions',baseUrl:'https://api.deepseek.com',apiKey:'••••',models:[
      text('deepseek-chat','DeepSeek Chat',131072,8192),
      text('deepseek-v4.1-flash','DeepSeek V4.1 Flash',null,null)
    ]},
    {id:'anthropic',name:'Anthropic',format:'anthropic-messages',baseUrl:'https://api.anthropic.com',apiKey:'',models:[
      text('claude-sonnet-4-5','Claude Sonnet 4.5',200000,64000,true)
    ]},
    {id:'gateway',name:'本地网关',format:'openai-completions',baseUrl:'http://localhost:8317/v1',apiKey:'••••',models:[
      text('devin-swe-2','Devin SWE 2',null,null),
      text('devin-swe-2-1','Devin SWE 2.1',null,null),
      image('gpt-image-2.6-sunburst','GPT Image 2.6 Sunburst',2048)
    ]}
  ];
  const catalog=[
    text('gpt-4.1-nano','GPT-4.1 nano',1047576,32768,true),
    text('gpt-4o','GPT-4o',128000,16384,true),text('gpt-4o-mini','GPT-4o mini',128000,16384,true),
    text('o3','o3',200000,100000,true),text('o4-mini','o4-mini',200000,100000,true),
    image('gpt-image-1-mini','GPT Image 1 mini',1536)
  ];
  const assignments={
    fast:{providerId:'openai',modelId:'gpt-4.1-mini'},main:{providerId:'openai',modelId:'gpt-4.1'},
    writing:{providerId:'deepseek',modelId:'deepseek-chat'},visual:{providerId:'openai',modelId:'gpt-4.1'},
    image:{providerId:'openai',modelId:'gpt-image-1'}
  };
  const roleModels={producer:'main',archivist:'fast',writer:'writing',reviewer:'main',director:'main',painter:'main',painterVariant:'fast',art_supervisor:'visual'};
  return {providers,catalog,assignments,roleModels};
})();
const places = [['雾港码头','harbor-pier'],['旧灯塔','old-lighthouse'],['潮声书店','tide-bookshop']];
const characters = [
  ['阿雾','awu','雾港的摆渡人','谨慎敏锐，遇事先观察，不轻易谈起过去。','语速缓慢，常用短句。说起潮汐时格外笃定。','浅灰防水外套，袖口留着淡蓝色潮痕。','小雾','沈默','从小在雾港长大，熟悉每一条夜航的水道。','知道旧灯塔有一扇通向海面的暗门。',1],
  ['沈默','shenmo','潮声书店的店主','沉静克制，记得每一位借书的人。','斟酌后才开口，偶尔引用书里的句子。','深灰长外套，手里常夹一本旧书。','沈先生','阿雾','三年前离开雾港，直到今年初冬才回来。','保存着一封从未寄出的信。',2],
  ['灯婆','dengpo','旧灯塔的守灯人','待人严厉，对夜航的船格外上心。','略带海边口音，句尾常常压低。','深蓝工作服，旧披肩，手提一盏黄铜灯。','灯婆婆','顾潮','独自守着港口最后一座煤油灯塔。','每晚涨潮前都会给渡船点一盏灯。',3],
  ['顾潮','guchao','码头上的船工','随和，遇到险情反而很沉着。','语速快，爱用船上的行话。','旧蓝夹克，围着一条磨边围巾。','阿潮','阿雾','和阿雾一起长大，熟悉每班潮汐。','曾在风暴中独自把渡船带回码头。',1]
];
const harborSeries={seriesId:'harbor',name:'雾港纪事',volumes:[]};
librarySeries.push(harborSeries);
const seedVolumes=[
  ['灯塔卷','雾里的来客','潮声书店','旧灯塔的门','失约的船','灯塔守夜人','玻璃浮标','逆风来信','第七座码头','未熄的灯火','海图的背面','最后一班船','天亮以前'],
  ['潮声卷','潮汐表','旧船票','月影','水下的钟','北岸来的人','长桥','渔火','潮落时分'],
  ['候鸟卷','岛屿以北','灰雁','越冬','航线','追风的人','向南的信'],
  ['回声卷','无人应答','远处的笛声','回声','盐与雾','沉睡的礁石'],
  ['归航卷','靠岸','灯火相逢','写给故乡','归航']
];
const harborWorks=[['雾港来信','cover-pier-seven'],['潮声书店','tide-bookshop'],['灯塔以北','old-lighthouse'],['风里的回音','harbor-pier'],['归航日记','key-art']];
const harborScripts={
  '雾里的来客':[['渡船靠岸','雾中的灯','没有说完的话'],['awu','guchao'],'published'],
  '潮声书店':[['雨打书窗','藏在书里的信','潮声停了一瞬'],['shenmo','awu'],'published'],
  '旧灯塔的门':[['石阶尽头','铜钥匙','门后的风'],['dengpo','awu'],'published'],
  '失约的船':[['离港','迟到的信','夜班船'],['guchao','awu'],'direct'],
  '灯塔守夜人':[['灯塔下','登塔','风暴逼近'],['awu','dengpo'],'paint'],
  '玻璃浮标':[['打捞','港口入夜','灯火未熄'],['awu','guchao'],'inspect'],
  '潮汐表':[['翻开旧账','潮声','信箱'],['shenmo','awu'],'published'],
  '旧船票':[['剪票口','告别','候船室'],['awu','guchao'],'published']
};
function seedChapter(name,workId){
  const [scenes,cast,phase]=harborScripts[name]||[[name,'港口入夜','灯火未熄'],[],null];
  const chapterId=uid(),done={status:'done'},completed={script:done,review:done,direct:done,paint:done,inspect:done};
  const plans={published:completed,direct:{script:done,review:done,direct:{status:'running',action:'导演在写演出',lastResult:'场次已拆分'}},
    paint:{script:done,review:done,direct:done,paint:{status:'failed',action:'背景需要处理',lastResult:'灯塔光束方向不符'}},
    inspect:{script:done,review:done,direct:done,paint:done,inspect:{status:'failed',action:'插图需要处理',lastResult:'玻璃浮标缺失'}}};
  const steps=stepProjection(chapterId,plans[phase]);
  const sceneData=scenes.map(sn=>{
    const sc=sceneScript(name,sn),sceneId=uid();
    const actors=cast.map(characterId=>{
      const outfitId=characterId==='awu'&&name==='失约的船'?'casual':'standing';
      return {characterId,outfitId,assetId:`${characterId}:${outfitId}`,expressionId:`${characterId}:face`};
    });
    return {...sc,name:sn,sceneId,actors};
  });
  const dependencies=[];
  if(phase)for(const sc of sceneData){
    const input={sceneId:sc.sceneId,stepId:'paint',required:true,inputRef:'style:harbor'};
    const locationId=sc.art;
    dependencies.push({...input,assetId:locationId+(['风暴逼近','铜钥匙'].includes(sc.name)?':night':':base'),locationId});
    for(const actor of sc.actors){
      const dep={...input,characterId:actor.characterId,outfitId:actor.outfitId};
      if(workId==='harbor-work-0')dep.illustrationId=`portrait-${actor.characterId}`;
      dependencies.push({...dep,assetId:actor.assetId},{...dep,assetId:actor.expressionId,inputRef:actor.characterId==='guchao'?'manual:guchao':dep.inputRef});
    }
    if(sc.name==='渡船靠岸')dependencies.push({...input,assetId:'cg:arrival',illustrationId:'pier-arrival'});
    if(sc.name==='港口入夜')dependencies.push({...input,assetId:'cg:float',required:false});
  }
  return {chapterId,workId,name,scenes,sceneData,art:sceneData[0].art,dependencies,steps,playable:phase==='published',status:phase==='published'?'已发布':phase?'制作中':'等待'};
}
for(const [index,[name,...titles]] of seedVolumes.entries()){
  const [title,image]=harborWorks[index],volumeId=`harbor-volume-${index}`,workId=`harbor-work-${index}`;
  const chapters=titles.map(t=>seedChapter(t,workId));
  const w=makeWork({workId,seriesId:harborSeries.seriesId,volumeId,name:title,image,chapters,eligible:[0,2].includes(index),styleRef:'style:harbor'});
  const stagesAt=[6,3,1,0,0];
  w.workflow.stages=stageProjection(stagesAt[index],index===0);
  if(index===1)w.workflow.preparation={title:'确认画风',status:'waiting_confirm',role:5,action:'等你确认画风',route:'review-visual'};
  if(index===2)w.workflow.preparation={title:'整理目录',status:'queued',role:1,action:'等待制作槽',route:'review-outline'};
  if(index===3)w.workflow.preflight=[{role:5,reason:'图片模型未绑定，画师无法出图。',route:'settings-models'}];
  if(index===4){w.manualStop=true;w.workflow.preparation={title:'整理原文',status:'interrupted',role:1,action:'导入已停止',route:'revisit-import'}}
  if(index===0){
    w.illustrations=[['pier-arrival','渡船靠岸','key-art',0,3,'cg'],['tower-lamp','旧灯塔','old-lighthouse',2,5,'location'],['shop-window','书店的窗','tide-bookshop',1,8,'location'],['fog-pier','夜渡','harbor-pier',3,2,'style']].map(([illustrationId,title,image,i,paragraph,category])=>({illustrationId,title,image,chapterId:chapters[i].chapterId,paragraph,category,note:'',keep:true}));
    for(const [id,label,image,chapter,paragraph,keep] of [
      ['awu','阿雾的雨衣','awu-standing',0,2,true],['shenmo','书店主人','shenmo-standing',1,4,true],
      ['dengpo','守灯人','dengpo-standing',2,3,true],['guchao','船工顾潮','guchao-standing',0,7,true],
      ['rain','渡口速写','awu-candidate-2',3,5,true],['study','雨衣人物稿','awu-candidate-3',3,9,false]
    ])w.illustrations.push({illustrationId:`portrait-${id}`,title:label,image,chapterId:chapters[chapter].chapterId,paragraph,category:'character',note:keep?'':'与正文人物稿构图重复',keep});
    w.workflow.activities.push({role:0,action:'跟进制作',taskId:'producer-follow',sessionId:'producer-harbor',status:'running'});
    for(const c of chapters)for(const s of c.steps.filter(s=>['running','failed'].includes(s.status)))w.workflow.activities.push({...s,chapterId:c.chapterId,status:s.status==='failed'?'error':'running'});
  }
  for(const [key,image] of [...characters.flatMap(([,id])=>[[`${id}:standing`,`${id}-standing`],[`${id}:face`,`face-${id}`]]),...places.flatMap(([,id])=>[[`${id}:base`,id],[`${id}:night`,id]]),['awu:rain','awu-candidate-2'],['awu:casual','awu-candidate-3'],['awu:alert','face-awu-2'],['awu:surprise','face-awu-3'],['cg:arrival','key-art'],['cg:float','key-art']])w.assets.set(key,{assetId:key,image,revision:1});
  for(const [,id] of places)w.assets.set(`${id}:dusk`,{assetId:`${id}:dusk`,image:id==='tide-bookshop'?'harbor-pier':'key-art',revision:1});
  harborSeries.volumes.push(makeVolume({volumeId,name,works:[w]}));
}
productionQueue.push(...harborSeries.volumes.slice(0,3).flatMap(v=>v.works));
activateWork(productionQueue[0]);
for(const [itemId,title,status,role] of [['trial','已确认首章试玩','resolved',0],['repaint','取消重画申请','cancelled',5],['outline','目录提案已更新','superseded',1]]){
  deliverAlert({workId:currentWork().workId,itemId,type:'confirm',title,status,role,read:true,time:'昨天'});
}
deliverAlert({workId:currentWork().workId,itemId:'chapter-ready',chapterId:currentWork().chapters[2].chapterId,type:'chapterReady',title:'旧灯塔的门 · 可以试玩了',role:0,time:'1 小时前',read:true});
const art = name => /^(blob:|data:)/.test(name) ? name : `../prototype-v4-assets/${name}.webp`;
