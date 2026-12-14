import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const file = new URL('./agent-crew-prototype-v7.html', import.meta.url);
const folder = fileURLToPath(new URL('../evidence/agent-crew/direction-2026-12-12/shots-v7/', import.meta.url));
await mkdir(folder, { recursive:true });
const browser = await chromium.launch();
const errors=[], only=process.argv.slice(2);
const wide={width:1400,height:900}, narrow={width:1100,height:800};
let count=0,serial=0;
async function newPage(){
 const page=await browser.newPage({deviceScaleFactor:1,reducedMotion:'reduce',viewport:wide});
 page.setDefaultTimeout(3200);
 page.on('pageerror',e=>errors.push(page.url()+' '+e.stack));
 page.on('requestfailed',req=>{if(req.failure()?.errorText!=='net::ERR_ABORTED')errors.push(req.url()+': '+req.failure()?.errorText)});
 return page;
}
const open=(page,route,theme='light')=>page.goto(`${file}?shot=1&theme=${theme}&case=${++serial}#${route}`);
const button=(page,name)=>page.getByRole('button',{name,exact:true}).first();
const click=(page,name)=>button(page,name).click();
const tab=(page,name)=>page.getByRole('tab',{name,exact:true}).click();
async function selectText(page,selector){
 const el=page.locator(selector).first();await el.scrollIntoViewIfNeeded();
 const box=await el.boundingBox();
 await page.mouse.move(box.x+3,box.y+10);await page.mouse.down();await page.mouse.move(box.x+Math.min(245,box.width-3),box.y+10,{steps:8});await page.mouse.up();
 await page.locator('#quoteTools').waitFor();
}
async function welcomeTo(page,step){
 await click(page,'继续');if(step==='purpose')return;
 await page.locator(`[data-test=purpose-${step==='play'?'play':'create'}]`).click();
 if(step==='play'||step==='model')return;
 await page.locator('[data-test=model-key]').fill('原型演示');await click(page,'测试连通');
 await page.locator('[data-test=model-ok]').waitFor();await click(page,'完成 · 开始新作');
}
const variants={
 'play-end':['play',async p=>{const count=await p.evaluate(()=>chapterScenes(w.chapter).flatMap(s=>s.lines).length);for(let i=0;i<count;i++)await click(p,'下一句')}],
 'script-editing':['script',p=>p.locator('.st-text').nth(1).click()],
 'redraw-partial':['redraw',async p=>{await p.locator('.artCover .choice').first().click();await p.locator('.artDetail .artTile').first().click()}],
 'work-order-unlocked':['work-settings',async p=>{await p.locator('.ps-nav').getByRole('button',{name:'制作流程',exact:true}).click();await p.getByLabel('步骤顺序 · 继承方式').selectOption('work')}],
 'settings-writer-regex':['settings',async p=>{await click(p,'编剧预设');await p.locator('.ps-rule').first().evaluate(el=>el.scrollIntoView({block:'center'}))}],
 'settings-invalid-tool':['settings',async p=>{await click(p,'审稿');await p.getByRole('switch',{name:'提交审稿意见',exact:true}).click()}],
 'script-conflict':['script-with-conflict',p=>click(p,'应用修改')],
 'script-running':['script-apply',p=>p.locator('[value=finish]').check()],
 'studio-complete':['studio',async p=>{await p.evaluate(()=>switchWork(byId('volume1')))}],
 'revisit-split':['revisit-outline',p=>click(p,'拆分本章')],
 'revisit-look-impact':['revisit-characters',async p=>{await p.locator('.choice').nth(1).click();await p.locator('[name=choice][value=redraw]').check()}],
 'revisit-style-impact':['revisit-visual',p=>p.locator('.choice').first().click()],
 'play-layers':['play',async p=>{await click(p,'下一句');await click(p,'选择图层')}],
 'redraw-detail':['redraw',p=>p.locator('.artCover .choice').first().click()],
 'trial-stopped':['studio-prep',async p=>{await p.evaluate(()=>seed('review-play'));await click(p,'返回制作台');await click(p,'立即停止');await click(p,'去审阅')}],
 'bible-translation':['bible-glossary',p=>p.getByText('译名表',{exact:true}).evaluate(el=>el.scrollIntoView({block:'start'}))],
 'bible-selection':['bible',p=>selectText(p,'.bv-stack .quoteable p')],
 'welcome-model-roles':['welcome',async p=>{await welcomeTo(p,'model');await p.locator('.lib-role').last().scrollIntoViewIfNeeded()}],
 'settings-custom-check':['settings',async p=>{await click(p,'制作流程');await p.getByPlaceholder('例如，核对本章角色称谓').fill('核对人物称呼与原文是否一致。');await click(p,'插在此步之后');await p.locator('.ps-step').first().scrollIntoViewIfNeeded()}],
 'settings-role-duties':['settings',async p=>{await p.locator('.ps-nav').getByRole('button',{name:'编剧',exact:true}).click();await p.getByText('流程职责',{exact:true}).scrollIntoViewIfNeeded()}],
 'series-cast':['series',p=>p.locator('.col-page').evaluate(el=>el.parentElement.scrollTop=el.scrollHeight)],
 'queue-paused':['queue',p=>p.locator('.col-page').evaluate(el=>el.parentElement.scrollTop=el.scrollHeight)],
 'style-new':['style-library',p=>click(p,'新建画风')],
 'play-selection':['play',p=>selectText(p,'.st-say')],
 'usage-drilldown':['usage',p=>p.locator('.ps-usage tbody tr').first().click()],
 'work-rules':['work-settings',p=>p.getByText('从首章修改学到的').evaluate(el=>el.scrollIntoView({block:'center'}))],
 'series-order':['series',p=>click(p,'调整顺序')],
 'export-series':['export',p=>tab(p,'系列')],
 'export-player':['export',p=>p.getByText('玩家看到的样子',{exact:true}).scrollIntoViewIfNeeded()],
 'export-checks':['export',p=>p.getByText('检查结果',{exact:true}).scrollIntoViewIfNeeded()],
 'welcome-purpose':['welcome',p=>welcomeTo(p,'purpose')],
 'welcome-model':['welcome',p=>welcomeTo(p,'model')],
 'welcome-guided':['welcome',p=>welcomeTo(p,'guided')],
 'welcome-install':['welcome',p=>welcomeTo(p,'play')],
 'welcome-player':['welcome',async p=>{await welcomeTo(p,'play');await click(p,'安装并游玩');await click(p,'退出播放')}],
 'library-installed':['library',p=>tab(p,'导入的作品')],
 'import-result':['import',async p=>{await p.locator('[data-test=demo-source]').click();await p.locator('[data-test=series-card-0]').click()}],
 'import-options':['import',async p=>{await p.locator('[data-test=demo-source]').click();await p.locator('[data-test=opt-ref] button').nth(1).click()}],
 'settings-search':['settings',p=>p.getByPlaceholder('搜索设置').fill('画师')],
 'settings-writer-test':['settings',async p=>{await click(p,'编剧预设');await click(p,'试写并校验')}],
 'settings-flow-gates':['settings',async p=>{await click(p,'制作流程');await p.getByText('开始前需要确认').scrollIntoViewIfNeeded()}],
 'bible-detail':['bible',p=>p.getByText('角色设定',{exact:true}).scrollIntoViewIfNeeded()],
 'bible-panel':['bible',p=>click(p,'让制作组改')],
 'source-selection':['bible-references',p=>selectText(p,'.bv-reader .quoteable')],
 'source-citation':['bible',p=>p.locator('.citation').first().click()],
 'script-panel':['script',p=>click(p,'讨论这一场')],
 'studio-panel':['studio',p=>p.locator('#dock input').click()],
 'redraw-range':['redraw',async p=>{await p.getByLabel('结束章节').selectOption('1');await click(p,'选中范围');await click(p,'统一画风')}],
 'redraw-character':['redraw',p=>tab(p,'按角色')],
 'redraw-location':['redraw',p=>tab(p,'按地点')],
 'redraw-single':['redraw',p=>tab(p,'单张')],
 'asset-missing':['asset-error',p=>p.locator('.errorList button').last().click()],
 'revisit-impact':['revisit-outline',async p=>{await click(p,'拆分本章');await click(p,'在此拆分')}],
 'usage-chapter':['usage',p=>tab(p,'按章节')],
 'usage-model':['usage',p=>tab(p,'按模型')],
 'usage-role':['usage',p=>tab(p,'按职务')],
 'script-selection':['script',p=>selectText(p,'.st-text')],
 'script-bulk':['script',async p=>{await p.locator('.st-text').nth(1).click();await p.locator('.st-text').nth(3).click({modifiers:['Shift']})}],
 'script-insert':['script',async p=>{await p.locator('.st-line').nth(1).hover();await p.getByRole('button',{name:'在下方插入一行'}).nth(1).click()}],
 'chat-mention':['session-producer',p=>p.locator('#say').pressSequentially('@')],
 'work-switch':['studio',p=>p.locator('.currentWork').click()],
 'trial-panel':['review-play',p=>click(p,'跟制片说')],
 'play-backlog':['play',async p=>{for(let i=0;i<6;i++)await click(p,'下一句');await click(p,'回看记录')}],
 'play-saves':['play',async p=>{await click(p,'存读档');await click(p,'新存档')}],
 'play-chapters':['play',p=>click(p,'章节选择')],
 'play-settings':['play',p=>click(p,'游玩设置')],
 'play-menu':['play',p=>click(p,'播放菜单')],
 'play-question':['play',p=>p.locator('.st-say').click({button:'right'})],
};
for(const [key,name] of Object.entries({models:'模型与供应商',role0:'制片',role1:'资料员',role2:'编剧',role3:'审稿',role4:'导演',role5:'画师',role6:'美术监修',flow:'制作流程',defaults:'创作默认',writer:'编剧预设',play:'游玩',about:'关于'})){
 variants['settings-'+key]=['settings',p=>p.locator('.ps-nav').getByRole('button',{name,exact:true}).click()];
 if(['role2','flow','writer'].includes(key))variants['work-settings-'+key]=['work-settings',p=>p.locator('.ps-nav').getByRole('button',{name,exact:true}).click()];
}
const compact=new Set(['studio','studio-panel','script','script-panel','bible','bible-panel','settings','settings-flow','settings-role2','work-settings','play-panel','review-outline','work-settings-writer','work-settings-flow','redraw-detail','play-end','script-apply','revisit-outline','asset-error','redraw','review-redraw','export','series','queue','notifications','usage','play-saves','play-settings']);
async function inspectPage(page,theme){
 const checks=await page.evaluate(async()=>{
  await document.fonts.ready;
  await Promise.all([...document.images].filter(im=>im.hasAttribute('src')).map(im=>im.decode()));
  await new Promise(requestAnimationFrame);
  const main=document.querySelector('#main');
  const visible=s=>[...document.querySelectorAll(s)].filter(el=>el.getClientRects().length);
  const css=(el,key)=>getComputedStyle(el)[key];
  const bad=(selector,predicate)=>visible(selector).filter(el=>!predicate(el)).map(el=>el.className||el.tagName);
  const craft={
   shell:bad('#side',el=>el.offsetWidth===248&&css(el,'borderRadius')==='20px'&&el.getBoundingClientRect().left===12),
   titlebar:bad('#bar',el=>el.offsetHeight===36),
   headings:bad('h1,h2,h3',el=>css(el,'fontWeight')==='700'),
   cards:bad('.card',el=>css(el,'borderRadius')==='16px'&&css(el,'boxShadow')!=='none'&&css(el,'borderTopWidth')==='1px'),
   rows:bad('.boardRow,.review .row',el=>el.offsetHeight>=52),
   readableCards:bad('.col-xw,.col-xplay',el=>el.offsetHeight>=72),
   avatars:bad('.av',el=>[20,24,28,32,64].includes(el.offsetWidth)&&el.offsetHeight===el.offsetWidth),
   buttons:bad('.btn',el=>el.querySelector('svg')),
   inputs:bad('.composer textarea',el=>el.offsetHeight>=36&&css(el,'borderTopWidth')==='1px'),
   selectors:bad('select',el=>el.matches('.select,.compactSelect')&&el.nextElementSibling?.matches('.chevron')),
   follows:bad('.ps-follow select',el=>el.scrollWidth<=el.clientWidth+1&&el.nextElementSibling.getBoundingClientRect().right<=el.getBoundingClientRect().right),
   recent:bad('.lib-rrows .meta',el=>el.clientHeight<=21),
   previewTiles:bad('.artDetail .artTile>.pic',el=>Math.abs(el.offsetWidth*3/4-el.offsetHeight)<1.5),
   icons:bad('svg',el=>el.getAttribute('stroke-width')==='1.8'),
   fonts:bad('body *',el=>![...el.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim())||[10,11,12,13,14,16,18,20,22,24,28,32,36].includes(parseFloat(css(el,'fontSize')))),
   clipped:bad('#main,.page,.pane,.pagehead,.secondary,.compact,.row,.boardRow,.tabs,.phead,.composer,.split,.st-toolbar,.st-head,.bv-head',el=>el.scrollWidth<=el.clientWidth+2||css(el,'overflowX')==='auto'&&el.matches('.st-scenes,.bv-rows')),
   scrollbars:bad('.pane',el=>css(el,'scrollbarWidth')==='none'),
   frame:bad('#main',el=>css(el,'overflowY')==='hidden'),
   navigation:bad('#side .nav[aria-current=true]',el=>visible('#side .nav[aria-current=true]').length===1),
   secondary:bad('.page>.secondary',el=>el.querySelector('.back')&&Math.abs(el.getBoundingClientRect().top-76)<1),
   welcome:bad('.lib-wlFoot',el=>el.getBoundingClientRect().top>=document.querySelector('.lib-wlBody').getBoundingClientRect().bottom-1),
   glass:bad('.st-player:has([data-stage]) .st-sheet',el=>css(el,'backdropFilter').includes('blur')),
   stage:bad('[data-stage]',el=>el.offsetWidth>0&&el.offsetHeight>0&&el.querySelector('img')?.naturalWidth),
   panel:bad('.withPanel #panel',el=>innerWidth>=1280||css(el,'position')==='absolute'),
  };
  return {issues:Object.entries(craft).filter(([,v])=>v.length),route:document.body.dataset.route,theme:document.documentElement.dataset.theme,
   content:main.innerText.trim().length,primary:visible('.btn.primary').length,fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family)};
 });
 assert.equal(checks.theme,theme);assert(checks.content);assert(checks.fonts.some(f=>f.includes('Noto Sans SC')));
 assert(checks.primary<=1,`主按钮 ${checks.primary} 个`);assert.deepEqual(checks.issues,[]);
}
async function capture(page,{key,size,theme}){
 const name=`${key}${size===narrow?'-1100':''}-${theme}`;
 try{
  const [route,setup]=variants[key]||[key];
  await page.setViewportSize(size);await page.mouse.move(2,2);await open(page,route,theme);if(setup)await setup(page);
  await page.locator('body[data-route]').waitFor();
  if(!setup)assert.equal(await page.locator('body').getAttribute('data-route'),route);
  await inspectPage(page,theme);
 }catch(e){errors.push(`${name}: ${e.message}`)}
 await page.screenshot({path:`${folder}${name}.png`,animations:'disabled'});count++;
}
try{
 const page=await newPage();await open(page,'library');
 const routes=await page.locator('#routeSelect option').evaluateAll(nodes=>nodes.map(n=>n.value));
 assert(routes.length,errors.join('\n')||'未读到路由');
 const tasks=[];
 for(const key of [...routes,...Object.keys(variants)]){
  if(only.length&&!only.includes(key))continue;
  for(const size of compact.has(key)?[wide,narrow]:[wide])for(const theme of ['light','dark'])tasks.push({key,size,theme});
 }
 async function worker(p){while(tasks.length)await capture(p,tasks.shift())}
 if(tasks.length)await Promise.all([worker(page),worker(await newPage()),worker(await newPage())]);
 if(!only.length||only.includes('paths'))await walkthrough(page);
 if(!only.length||only.includes('review'))await verification(await newPage());
 if(!only.length||only.includes('wheel'))await wheels(page);
}finally{await browser.close();if(errors.length){console.error(errors.join('\n'));process.exitCode=1}}
console.log(`${count} PNG · ${folder}`);

async function wheels(page){
 // Deliberately short window: both indexes and content must have a real scroll range.
 const cases=[
  ['library','.pagehead',['[data-test=lib-recent]','[data-test=lib-all]'],630],
  ['bible-references','.bv-head',['.bv-rows','.bv-reader'],670],
  ['bible','.bv-head',['.bv-rows','.bv-content'],355],
  ['script','.st-head',['.st-scenes','.st-document'],390],
  ['settings','.pagehead',['.ps-nav','.ps-body'],540],
 ];
 for(const [route,header,panes,height] of cases){
  await page.setViewportSize({width:1400,height});await open(page,route);
  if(route==='settings')await page.locator('.ps-nav').getByRole('button',{name:'制作流程'}).click();
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(im=>im.decode()))});
  const state=()=>page.evaluate(({header,panes})=>({
   top:panes.map(selector=>document.querySelector(selector).scrollTop),
   header:document.querySelector(header).getBoundingClientRect().top,
   side:document.querySelector('#side').getBoundingClientRect().top,
   shell:document.documentElement.scrollTop,main:document.querySelector('#main').scrollTop,
  }),{header,panes});
  for(const [index,selector] of panes.entries()){
   const pane=page.locator(selector).first(),box=await pane.boundingBox();
   const delta=await pane.evaluate(el=>el.scrollTop>0?-127:127);
   const before=await state();
   await page.mouse.move(box.x+box.width*.55,box.y+box.height*.48);await page.mouse.wheel(0,delta);
   await page.waitForFunction(({selector,top})=>document.querySelector(selector).scrollTop!==top,{selector,top:before.top[index]});
   const after=await state();assert.notEqual(before.top[index],after.top[index]);
   const expected=structuredClone(before);expected.top[index]=after.top[index];assert.deepEqual(after,expected);
   console.log(`${route} · ${selector} ${before.top} → ${after.top}，页头 ${before.header} → ${after.header}，侧栏 ${after.side}`);
  }
 }
}
async function walkthrough(page){
 await page.setViewportSize(wide);
 const hit=name=>click(page,name),start=route=>open(page,route),here=route=>page.locator(`body[data-route="${route}"]`).waitFor();
 await start('welcome');await welcomeTo(page,'guided');await here('import');
 await page.locator('[data-test=demo-source]').click();await page.locator('[data-test=detect-card]').waitFor();
 await page.locator('[data-test=opt-ref] button').nth(1).click();await hit('开始制作');await here('studio-prep');
 assert.equal(await page.evaluate(()=>w.referenceName),'冷雾与暖灯');assert.equal(await page.locator('.guide').count(),1);
 console.log('欢迎 → 用途 → 配置和连通测试 → 新建作品 → 识别 · 选择画风 → 制作台');
 await start('review-play');await hit('继续制作');await here('studio');
 await hit('目录');await here('revisit-outline');
 await page.getByLabel('第 1 章标题',{exact:true}).fill('雾港来信');
 assert.match(await page.locator('#impactCopy').innerText(),/不改动剧本和画面/);
 await hit('应用修改');await here('studio');await page.locator('.boardRow').first().getByText('雾港来信',{exact:true}).waitFor();await page.waitForFunction(()=>document.querySelector('.boardRow')?.innerText.includes('雾港来信'));assert.match(await page.locator('.boardRow').first().innerText(),/雾港来信/);
 await hit('目录');await hit('拆分本章');await hit('在此拆分');assert.match(await page.locator('#impactCopy').innerText(),/将重做 2 章/);
 await page.keyboard.press('Escape');await here('studio');assert.equal(await page.locator('.boardRow').count(),40);
 console.log('首章试玩 → 连续制作 → 回看目录改名 → 查看拆分影响 → 返回');
 await start('studio');await hit('重画');await page.getByLabel('结束章节').selectOption('1');await hit('选中范围');await hit('统一画风');
 const count=Number((await page.locator('.impact h2').innerText()).match(/\d+/)[0]);assert(count>0);
 await hit('开始重画');await here('studio');
 const tasks=await page.evaluate(()=>w.jobs.filter(j=>j.kind==='batch').map(j=>[j.assetKey,j.reason]));
 assert.equal(new Set(tasks.map(t=>t[0])).size,count);assert(tasks.every(t=>t[1]==='统一画风'));
 console.log(`重画范围 → 第 1–2 章，去重后 ${count} 张，原因已传给画师`);
 await start('studio-error');await page.clock.install();await hit('处理画面');await here('asset-error');await hit('改画面再画');await here('review-redraw');
 await page.getByLabel('新方案').fill('把镜头移至雾中的远景');await hit('按新方案重画');await here('studio');
 assert.equal(await page.evaluate(()=>w.jobs.filter(j=>j.kind==='image'&&j.label.includes('雾中的远景')).length),1);
 await page.clock.runFor(8100);assert(await page.evaluate(()=>!w.issues.some(p=>p.kind==='chapter-error')));
 assert(await page.evaluate(()=>chapter(5).published));console.log('素材出错 → 改画面再画 → 单图交付并发布');
 await start('script');const line=i=>page.locator('.st-line').nth(i);
 await line(1).hover();await line(1).getByRole('button',{name:'在下方插入一行'}).click();await hit('台词');
 await line(2).hover();await line(2).getByLabel('说话人').selectOption({label:'阿雾'});
 const text='雾散以前，别忘了那盏灯。';await line(2).locator('.st-text').fill(text);await page.keyboard.press('Alt+ArrowUp');
 assert.equal(await line(1).locator('.st-text').innerText(),text);await hit('应用修改');await here('script-apply');
 assert.match(await page.locator('.st-impact').innerText(),/演出/);await page.locator('input[value=rebuild]').check();await hit('确认应用');await here('script');
 assert.deepEqual(await page.evaluate(()=>{const l=formalScenes(w.chapter)[w.scene].lines[1];return [l.text,storySpeaker(l)]}),[text,'阿雾']);
 console.log('剧本 → 插入阿雾台词 → 上移 → 核对影响 → 应用');
 await start('bible');await page.locator('.citation').first().click();await here('bible-references');
 await selectText(page,'.bv-target .quoteable');await hit('问制作组');
 const quote=await page.evaluate(()=>draft().quotes[0]);assert(quote.text.length);assert.match(quote.source,/灯塔卷 · 第 \d+ 章.*第 \d+ 段/);
 await page.locator('#say').fill('这句话出自哪里？');await hit('发送');assert.match(await page.locator('.timeline').innerText(),/转给资料员/);
 await page.locator('#say').fill('@编剧 保留这里的停顿。');await hit('发送');assert.equal(await page.evaluate(()=>role),2);
 console.log('出处链接 → 高亮原文 → 拖选段落 → 发问 → 转交资料员 → 指定编剧');
 await start('welcome');await welcomeTo(page,'play');await here('install');
 assert.equal(await page.locator('#side .nav').count(),2);assert.equal(await page.getByLabel('通知',{exact:true}).count(),0);
 await hit('安装并游玩');await here('player-package');await hit('退出播放');await here('library');await hit('游玩');await here('player-package');
 assert.equal(await page.getByLabel('问制作组',{exact:true}).count(),0);await hit('下一句');await hit('存读档');await hit('新存档');await hit('读取');
 assert(await page.locator('.st-say').innerText());console.log('只游玩 → 安装作品包 → 书库游玩 → 存读档');
}

// 模型执行只走原型本地请求对象；不把浏览器测试接到外部供应商。
async function verification(page){
 const hit=name=>click(page,name),start=route=>open(page,route),at=r=>page.locator(`body[data-route="${r}"]`).waitFor();
 const step=async()=>page.evaluate(()=>{
  const j=w.jobs.find(t=>t.state==='running');if(!j)throw Error('当前没有可执行工作');
  completeJob(w,j);persist();render();return [j.kind,j.stage,j.phase];
 });
 const split=async(index=2)=>{await hit('目录');await hit('拆分本章');await page.getByLabel('拆分段落').selectOption(String(index));await hit('在此拆分');await hit('确认并排队')};
 const drain=async ids=>page.evaluate(ids=>{
  const executed=[];
  for(const j of w.jobs){
   if(j.kind!=='chapter'||j.state!=='running'||!ids.includes(j.n))continue;
   executed.push({n:j.n,stage:j.stage,rev:j.rev,targets:j.targets});completeJob(w,j);
  }
  render();return executed;
 },ids);
 const settleLayout=async()=>{
  const ids=await page.evaluate(()=>w.pendingLayout.ids);
  const executed=await drain(ids);
  assert(await page.evaluate(()=>!w.pendingLayout),JSON.stringify(executed));
  assert(await page.evaluate(ids=>ids.every(n=>sameRows(chapterScenes(n).flatMap(s=>s.sourceRange),sourceRows(chapter(n)))),ids));
 };
 await start('studio');const original=await page.evaluate(()=>[w.styleRev,w.jobs.length]);
 await hit('画风');assert(await button(page,'应用修改').isDisabled());await page.keyboard.press('Escape');
 await hit('目录');await page.getByLabel('第 1 章标题',{exact:true}).fill('灯火入港');await hit('应用修改');
 assert.deepEqual(await page.evaluate(()=>[w.styleRev,w.jobs.length]),original);
 await split();assert.deepEqual(await page.evaluate(()=>[data.slot,w.order.length,w.jobs.filter(j=>j.kind==='chapter'&&j.releaseId&&!j.done).length]),['fog',41,2]);
 await settleLayout();
 assert(await page.evaluate(()=>w.order.slice(0,2).every(c=>c.published&&!c.pendingRelease)));
 for(const option of ['keep','redraw']){
  await start('studio');await hit('主要角色');await page.locator('.choice').nth(1).click();
  await page.locator(`[name=choice][value=${option}]`).check();const expected=await page.evaluate(()=>revisitImpact(revisit).images.map(t=>t.assetKey));assert(expected.length);
  await hit(option==='keep'?'应用修改':'确认并排队');
  assert.deepEqual(await page.evaluate(()=>w.jobs.filter(j=>j.kind==='batch').map(j=>j.assetKey)),option==='keep'?[]:expected);
  if(option==='keep')assert.deepEqual(await page.evaluate(()=>{exportDraft={scope:'work',source:false};return [w.picks[0],publishedImage(w,1,'c0'),manifest()[0].faces[0].base]}),['awu-candidate-2','awu-standing','awu-standing']);
  assert.equal(await page.evaluate(()=>w.jobs.filter(j=>j.kind==='chapter'&&!j.done).length),1);
 }
 await start('queue');await page.evaluate(()=>{queueMove('tea',0);halt(w);reschedule(w)});assert.equal(await page.evaluate(()=>data.slot),'stars');
 await start('queue');assert.deepEqual(await page.evaluate(()=>{
  const b=byId('tea'),slot=data.slot;data.queue.push(b.id);decide(b,b.issues.find(t=>t.gate));reschedule(b,true);return [data.queue[0],data.slot===slot];
 }),['tea',true]);
 await start('asset-error');await hit('原样重试');assert(await page.evaluate(()=>data.queue.includes(w.id)&&pending().some(p=>p.kind==='chapter-error')));
 await page.evaluate(()=>{const busy=byId(data.slot);completeJob(busy,busy.jobs.find(j=>j.state==='running'))});
 assert.equal(await page.evaluate(()=>data.slot),'fog');await step();assert.equal(await page.evaluate(()=>w.issues.filter(p=>p.kind==='chapter-error').length),1);
 console.log('复查 1 · 空修改、改名、按段拆分与精确交付、共享造型两种授权、阻断让槽、单图独立重试');
 await start('review-play');await hit('去剧本修改');await hit('返回首章试玩');await hit('返回制作台');await at('studio-prep');
 await hit('立即停止');await hit('去审阅');assert(await button(page,'确认试玩').isVisible());await hit('确认试玩');assert(await page.evaluate(()=>w.stopped&&data.slot!==w.id));
 await start('review-play');await hit('去剧本修改');const oldLength=await page.locator('.st-line').count();
 await page.locator('.st-line').nth(1).hover();await page.getByRole('button',{name:'在下方插入一行'}).nth(1).click();await hit('台词');
 await page.locator('.st-text').nth(2).fill('雾里的灯还亮着。');await hit('应用修改');await hit('确认应用');await hit('返回首章试玩');
 const counts=()=>page.evaluate(()=>{exportDraft={scope:'work',source:false};return [formalScenes(1)[0].lines.length,chapterScenes(1)[0].lines.length,manifest()[0].playable[0].scenes[0].lines.length]});
 assert.deepEqual(await counts(),[oldLength+1,oldLength,oldLength]);
 await drain([1]);
 assert.deepEqual(await counts(),[oldLength+1,oldLength+1,oldLength+1]);assert(await page.evaluate(()=>!!w.learnedRule));
 for(const choice of ['rebuild','finish']){
  await start('script');await hit('应用修改');await page.locator(`[name=downstream][value=${choice}]`).check();await hit('确认应用');
  assert.equal(await page.evaluate(()=>w.jobs.find(j=>j.kind==='chapter').state),choice==='finish'?'running':'cancelled');
  if(choice==='finish')await step();
  assert(await page.evaluate(()=>chapter(4).pendingRelease&&!published(4)));
  const completed=await drain([4]);
  for(const stage of [2,3,4])assert(completed.some(j=>j.stage===stage&&j.rev===2),JSON.stringify(completed));
  if(choice==='finish')assert.deepEqual(completed.filter(j=>j.rev===1).map(j=>j.stage),[3,4]);
  assert(!completed.some(j=>j.targets?.some(id=>typeof id!=='string')));
  assert(await page.evaluate(()=>published(4)&&chapter(4).performedRevision===scriptDoc(4).rev));
 }
 console.log('复查 2 · 试玩不循环、停止中只确认、首章旧发布保留、编译后播放器与导出同步、在途两种选择');
 await start('review-play');await hit('继续制作');
 await page.evaluate(()=>openChat(2,'chapter:2'));await page.locator('#say').fill('保留潮声的比喻。');await hit('发送');
 const inputs=await page.evaluate(()=>{
  const notes=w.jobs.find(j=>j.phase==='notes');const preset=settings.writerPresets[settings.writerPreset];
  preset.temperature=.45;preset.topP=.84;preset.limit=1234;preset.rules=[{pattern:'灯',to:'灯火',enabled:true},{pattern:'灯火',to:'微光',enabled:true}];
  completeJob(w,notes);const writing=w.jobs.find(j=>j.phase==='write');
  const t=prefWrite(w,[{name:'灯',source:1,lines:[{kind:'旁白',text:'灯'}]}]);preset.rules[0].full=true;
  const invalid=prefWrite(w,[{name:'灯',source:1,lines:[{kind:'旁白',text:'灯'}]}]);preset.rules[0].full=false;
  return [notes.request.tools,writing.request,writing.notes,writing.sessionId===notes.sessionId,preset.system,t.output,invalid.error];
 });
 assert.deepEqual(inputs[0],['查原文','查设定集','查前文','查规则']);const req=inputs[1];assert.deepEqual(req.tools,[]);assert(req.system.startsWith(inputs[4]));assert(req.messages.some(m=>m.content.includes(inputs[2])));assert(inputs[3]);
 assert(req.messages.some(m=>m.content.includes('保留潮声的比喻')));
 assert.deepEqual([req.temperature,req.samplingParams.top_p,req.maxTokens],[.45,.84,1234]);assert.match(inputs[5],/场 · 灯.*\n旁白：微光/);assert.match(inputs[6],/场景标题|原文出处/);
 const resume=async()=>{
  await page.evaluate(()=>{localStorage.setItem(archiveKey,JSON.stringify(data))});
  await page.goto(`${file}?verify=${++serial}#studio`);await at('studio');
 };
 await resume();await hit('继续制作');assert.deepEqual(await page.evaluate(()=>w.jobs.filter(j=>!j.done).map(j=>j.phase)),['write']);
 await step();assert.equal(await page.evaluate(()=>w.jobs.filter(j=>j.phase==='notes').length),1);assert(await page.evaluate(()=>chapter(2).scriptReady));
 const trial=await page.evaluate(()=>{
  const preset=settings.writerPresets[settings.writerPreset],material='港口的风停了。\n阿雾：几点了？';
  const write=()=>prefWrite(w,null,material).raw;const a=write();preset.temperature=.93;const b=write();preset.system='只写对白，省略叙述。';const c=write();return [a!==material,a!==b,b!==c];
 });assert(trial.every(Boolean));
 console.log('复查 3 · 浏览器内备料只读、落笔无工具、预设首位、采样映射、正文与整稿正则校验、重启接续落笔');
 await start('settings');const pref=name=>page.locator('.ps-nav').getByRole('button',{name,exact:true}).click();
 await pref('审稿');await page.getByRole('switch',{name:'提交审稿意见',exact:true}).click();assert(await page.locator('.ps-problem').count());assert(await page.evaluate(()=>!preflight(w)));await hit('保存全局设置');assert(await page.evaluate(()=>!!preflight(w)));
 await page.locator('.nav').filter({hasText:'制作台'}).click();await hit('作品设置');await pref('审稿');
 const tool=page.getByLabel('提交审稿意见 · 继承方式');await tool.selectOption('work');await page.getByRole('switch',{name:'提交审稿意见',exact:true}).click();assert(await page.evaluate(()=>!!preflight(w)));
 await hit('保存本作设置');assert(await page.evaluate(()=>!preflight(w)&&!!preflight(byId('tea'))));
 await pref('制作流程');assert.equal(await page.locator('.ps-step [aria-label=上移]').count(),0);await page.getByLabel('步骤顺序 · 继承方式').selectOption('work');await page.getByPlaceholder('例如，核对本章角色称谓').fill('核对角色称谓');await hit('插在此步之后');await page.getByLabel('执行职务',{exact:true}).selectOption('1');await hit('保存本作设置');
 assert(await page.evaluate(()=>prefFlow(w).steps.some(s=>s.requirement==='核对角色称谓')&&!prefFlow(byId('tea')).steps.some(s=>s.requirement==='核对角色称谓')));
 const dispatchCheck=await page.evaluate(()=>{
  const custom=prefFlow(w).steps.find(s=>s.requirement==='核对角色称谓');
  chapter(5).scriptReady=true;runChapterStep(w,5,['script']);reschedule(w);const j=w.jobs.find(j=>j.stepKey===custom.key);completeJob(w,j);
  w.overrides['step.script.enabled']=false;startChapter(w,6);
  return [j.role,j.conclusion.requirement,j.conclusion.passed,chapter(6).scriptReady,published(6),w.issues.some(p=>p.kind==='plan-problem'&&p.n===6)];
 });assert.deepEqual(dispatchCheck,[1,'核对角色称谓',true,false,false,true]);
 const failed=await page.evaluate(()=>{
  const check=w.overrides.custom[0];check.requirement='每句必须含有叮咚';check.failure='暂停并通知我';
  chapter(7).scriptReady=true;runChapterStep(w,7,['script']);reschedule(w);const j=w.jobs.find(j=>j.n===7&&!j.done);completeJob(w,j);
  return [j.conclusion.passed,j.conclusion.reason.includes('叮咚'),w.issues.some(t=>t.kind==='plan-problem'&&t.n===7),published(7)];
 });assert.deepEqual(failed,[false,true,true,false]);
 await start('work-settings');await page.getByLabel('画面分辨率 · 继承方式').selectOption('work');await page.getByLabel('画面分辨率',{exact:true}).selectOption('4K');
 await page.evaluate(()=>go('work-style-library'));await hit('用于本作');const reference=await page.evaluate(()=>w.referenceName);await page.evaluate(()=>go('work-settings'));await hit('保存本作设置');
 assert.deepEqual(await page.evaluate(()=>[w.resolution,w.referenceName]),['4K',reference]);
 console.log('复查 4 · 关闭必需工具、全局继承、保存本作覆盖、自定义检查职务与交付、缺失剧本不得发布');
 await start('studio-cost');await page.locator('.artCompare .choice').first().click();await page.locator('.artCompare .choice').nth(1).click();
 const expected=await page.evaluate(()=>{const t=selectedReview().targets[0];commitAsset(w,t.assetKey,'awu-candidate-3');return t.name});
 await hit('采用所选');assert(await page.evaluate(()=>w.receipt.includes('已采用 1 张')));assert(await page.evaluate(name=>w.issues.some(p=>p.targets?.some(t=>t.name===name)),expected));
 assert(await page.evaluate(()=>w.log['0:main'].some(m=>m.outcomes?.some(t=>t.status==='已采用')&&m.outcomes.some(t=>t.status==='未采用'&&t.reason))));
 await start('studio');await page.evaluate(()=>{commitAsset(w,'c0','awu-candidate-2');commitAsset(w,'c0','awu-candidate-3')});await resume();
 await page.evaluate(()=>openChat(5,'character:0'));const differences=await page.evaluate(()=>w.log['5:character:0'].filter(m=>m.diff).map(m=>[m.diff.before,m.diff.after]));
 assert.deepEqual(differences,[['awu-standing','awu-candidate-2'],['awu-candidate-2','awu-candidate-3']]);assert.doesNotMatch(await page.locator('.timeline').innerText(),/撤销|恢复此版|版本记录/);
 console.log('复查 5 · 部分采用、冲突候选保留、连续替换后重启，动作对比固定且没有恢复入口');
 await start('bible');await hit('让制作组改');await page.locator('#say').fill('@画师 保持她的发型。');await hit('发送');assert.deepEqual(await page.evaluate(()=>[role,anchor]),[5,'character:0']);
 await hit('关闭会话');await page.locator('.citation').first().click();await selectText(page,'.bv-target .quoteable');await hit('问制作组');await hit('发送');
 await page.locator('.nav').filter({hasText:'制作台'}).click();await split();
 await settleLayout();
 await page.evaluate(()=>openChat(0,'main'));await page.locator('.timeline blockquote .citation').first().click();assert.equal(await page.locator('.bv-target .quoteable').getAttribute('data-para'),'2');
 await page.locator('.nav').filter({hasText:'设定集'}).click();await page.locator('.citation').first().click();assert.equal(await page.locator('.bv-target .quoteable').getAttribute('data-para'),'2');
 const sourceCheck=await page.evaluate(()=>{const ref=originalRef(1,11),at=resolveSource(ref);return [at.para,at.n===w.order[1].id,sourceRows(w.order[1])[at.para-1].origin]});assert.deepEqual(sourceCheck,[9,true,1]);
 await page.locator('.nav').filter({hasText:'制作台'}).click();await hit('目录');await hit('合并下一章');await hit('确认并排队');
 await settleLayout();
 assert.equal(await page.evaluate(()=>w.order.length),40);
 await hit('目录');await hit('查看原文依据');assert.equal(await page.locator('.bv-target .quoteable').getAttribute('data-origin'),'1');
 await page.evaluate(()=>go('script',{n:1,scene:0}));await page.locator('.st-document .citation').first().click();assert.equal(await page.locator('.bv-target .quoteable').getAttribute('data-origin'),'1');
 await start('bible-glossary');const term=await page.evaluate(()=>w.lamp);await hit('请资料员按本名记录');assert.equal(await page.evaluate(()=>w.lamp),term);
 await page.evaluate(()=>completeJob(w,w.jobs.find(j=>j.kind==='term')));assert.equal(await page.evaluate(()=>w.lamp),'守灯人的本名。');
 await start('studio');const mergedScene=await page.evaluate(()=>{const scene=chapterScenes(2)[0];return [scene.id,cgFor(w,2,0,scene).img]});
 await hit('目录');await hit('合并下一章');await hit('确认并排队');await settleLayout();
 assert.deepEqual(await page.evaluate(id=>{const scenes=chapterScenes(1),i=scenes.findIndex(s=>s.id===id);return [cgFor(w,1,i,scenes[i]).img,scenes[i].source[0]]},mergedScene[0]),[mergedScene[1],21]);
 await start('studio');await page.evaluate(()=>{const scene=chapterScenes(1)[1],key=JSON.stringify([1,scene.id,scene.lines[0].id]);w.playSaves={one:{key}};w.playRead=[key];w.position={key,chapter:1}});
 await split(3);await drain([1]);assert(await page.evaluate(()=>w.pendingLayout&&w.playSaves.one&&!w.playArchives?.length));await settleLayout();
 assert(await page.evaluate(()=>{exportDraft={scope:'work',source:false};return w.playSaves.one.chapter===w.order[1].id&&w.playRead[0]===w.playSaves.one.key&&!w.playArchives.length&&Object.keys(manifest()[0].playerSuccessors).length>0}));
 await start('play');await page.keyboard.press('Escape');await page.locator('.st-sheet[aria-label="播放菜单"]').waitFor();await page.keyboard.press('Escape');assert.equal(await page.locator('.st-sheet').count(),0);
 await hit('下一句');await hit('选择图层');await page.locator('.st-layer').last().getByRole('button',{name:'请画师修改'}).click();
 await page.locator('#say').fill('@美术监修 请检查这个造型。');await hit('发送');
 assert(await page.evaluate(()=>{const entry=w.log[sid()].at(-1);return role===6&&anchor.startsWith('character:')&&entry.fields.contentRef===publishedContentRef(w,entry.fields.n,entry.fields.assetKey)}));
 await start('studio');assert(await page.evaluate(()=>createSpecial(0,'测试讨论').anchor==='main'));
 await page.evaluate(()=>go('script',{n:6}));await at('chapter');assert.equal(await page.evaluate(()=>w.chapter),6);
 await page.evaluate(()=>{w=byId('tea');w.seriesNamed=true;w.seriesTitle='山茶纪事';go('revisit-import')});assert.match(await page.locator('#main').innerText(),/山茶纪事/);
 await start('export');const migrated=await page.evaluate(()=>{
  const a={...manifest()[0],id:'migration',version:'1'},b=structuredClone(a);b.version='2';
  const c=a.playable[1],s=c.scenes[0],first=s.lines[0],deleted=s.lines[1];
  const key=l=>JSON.stringify([c.chapter,s.id,l.id]),read=[key(first),key(deleted)];
  pkgWrite('saves',{one:{key:read[0]},two:{key:read[1]}},a);pkgWrite('read',read,a);pkgWrite('pos',{key:read[1],next:JSON.stringify([c.chapter,s.id,s.lines[2]?.id]),chapter:c.chapter},a);
  b.directory.unshift({chapter:500,title:'新序章',published:false});b.playable[1].scenes[0].lines.splice(1,1);migratePlayer(a,b);
  const progress=storyPlayer.progress(b);return [progress.read.length,progress.pos.key===read[0],progress.archives.length,Object.keys(progress.saves)];
 });assert.deepEqual(migrated,[1,true,1,['one']]);
 console.log('复查 6 · 角色直达、仅引用发送、拆章后原段跳转、安装版插章和删句后的已读迁移与存档归档');
}

