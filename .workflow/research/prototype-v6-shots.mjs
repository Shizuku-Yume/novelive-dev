import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const file = new URL('./agent-crew-prototype-v6.html', import.meta.url);
const folder = fileURLToPath(new URL('../evidence/agent-crew/direction-2026-12-12/shots-v6/', import.meta.url));
await mkdir(folder, { recursive: true });
const browser = await chromium.launch();
const errors = [];
const only = process.argv.slice(2);
let count = 0;
try {
  const page = await browser.newPage({deviceScaleFactor:1, reducedMotion:'reduce'});
  page.on('pageerror', e => errors.push(String(e.stack)));
  page.on('requestfailed', req => errors.push(req.url() + ': ' + req.failure()?.errorText));
  await page.goto(`${file}?shot=1#library`);
  const routes = await page.locator('#routeSelect option').evaluateAll(nodes => nodes.map(node => node.value));
  assert(routes.length > 0, errors.join('\n') || 'No screen list');
  for (const width of [1400, 1100]) {
    await page.setViewportSize({width, height:width===1400?900:800});
    for (const route of routes) {
      if (only.length && !only.includes(route)) continue;
      if (width===1100 && !['studio','session-writer','session-producer','script','script-with-conflict','review-outline','bible'].includes(route)) continue;
      for (const theme of ['light','dark']) {
        const name = `${route}${width===1100?'-1100':''}-${theme}`;
        await page.goto(`${file}?shot=1&theme=${theme}#${route}`);
        const checks = await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all([...document.images].filter(im=>im.hasAttribute('src')).map(im=>im.decode()));
          await new Promise(requestAnimationFrame);
          const main = document.querySelector('#main');
          const stage = document.querySelector('[data-stage], .story-stage');
          const clipped = [...document.querySelectorAll('.pagehead,.compact,.row,.boardRow,.hub-bench,.tabs,.phead,.composer,.pref-pop,.page,.hub-detail,.hub-side')]
            .filter(el=>el.clientWidth && el.scrollWidth > el.clientWidth + 2)
            .map(el=>[el.className,el.scrollWidth-el.clientWidth]);
          const visible=selector=>[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length);
          const css=(el,key)=>getComputedStyle(el)[key];
          const bad=(selector,predicate)=>visible(selector).filter(el=>!predicate(el)).map(el=>el.className||el.tagName);
          const craft={
            shell:bad('#side',el=>el.offsetWidth===248&&css(el,'borderRadius')==='20px'&&el.getBoundingClientRect().left===12),
            titlebar:bad('#bar',el=>el.offsetHeight===36),
            headings:bad('h1,h2,h3',el=>css(el,'fontWeight')==='700'),
            titles:bad('.pagehead h1,.compact h1',el=>css(el,'fontSize')===(el.closest('.compact')?'20px':'32px')),
            cards:bad('.card',el=>css(el,'borderRadius')==='16px'&&css(el,'boxShadow')!=='none'&&css(el,'borderTopWidth')==='1px'),
            rows:bad('.boardRow,.review .row,.queue-row',el=>el.offsetHeight>=52),
            avatars:bad('.av',el=>[20,24,28,32,64].includes(el.offsetWidth)&&el.offsetHeight===el.offsetWidth),
            buttons:bad('.btn',el=>el.querySelector('svg')),
            inputs:bad('.composer textarea',el=>el.offsetHeight>=36&&css(el,'borderTopWidth')==='1px'),
            selectors:bad('select',el=>el.matches('.select,.compactSelect')&&el.nextElementSibling?.matches('.chevron')),
            playPicker:bad('.sty-ctl select',el=>{
              const box=el.getBoundingClientRect(),arrow=el.nextElementSibling.getBoundingClientRect();
              return box.width>=200&&box.width<=281&&Math.abs(box.right-arrow.right-9)<=1&&el.scrollWidth<=el.clientWidth+1;
            }),
            form:bad('.fieldrow input:not([hidden]),.fieldrow select,.pref .row>.input,.pref .row>.selectShell select',el=>el.offsetHeight===42&&el.offsetWidth===264),
            textareas:bad('.pref-area,textarea.textarea',el=>css(el,'resize')==='none'&&el.offsetHeight>=96),
            reuse:bad('.seg.r',el=>parseFloat(css(el,'opacity'))>=.7&&el.title.includes('沿用')),
            crew:bad('.role[aria-current=true]',el=>css(el,'backgroundColor')==='rgba(0, 0, 0, 0)'&&css(el,'boxShadow')!=='none'),
            activeLine:bad('.sty-lines',el=>el.clientWidth===document.querySelector('.sty-banner').clientWidth),
            bubbles:bad('.bubble',el=>css(el,'justifySelf')==='end'),
            stageBars:bad('.seg.p',el=>css(el,'backgroundColor')!==css(el.closest('.card'),'backgroundColor')),
            narrow:bad('.withPanel #panel',el=>innerWidth>=1280||css(el,'position')==='absolute'),
          };
          const issues=Object.entries(craft).filter(([,v])=>v.length);
          return {route:document.body.dataset.route, theme:document.documentElement.dataset.theme,
            content:main.innerText.trim().length, width:main.scrollWidth-main.clientWidth, issues,
            primary:document.querySelectorAll('.btn.primary').length,
            icons:[...document.querySelectorAll('svg')].every(svg=>svg.getAttribute('stroke-width')==='1.8'),
            fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family),
            sizes:[...new Set([...document.querySelectorAll('body *')].filter(el=>el.offsetWidth && [...el.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim())).map(el=>parseFloat(getComputedStyle(el).fontSize)))],
            stage:stage && [stage.offsetWidth,stage.offsetHeight,stage.querySelector('img')?.naturalWidth], clipped};
        });
        if (errors.length) throw Error(name + '\n' + errors.join('\n'));
        const failures = [];
        if (checks.issues.length) failures.push(`craft: ${JSON.stringify(checks.issues)}`);
        if (checks.route!==route || checks.theme!==theme || !checks.content) failures.push('route/content');
        if (checks.width>1 || checks.clipped.length) failures.push(`overflow: ${checks.width} ${JSON.stringify(checks.clipped)}`);
        if (checks.primary>1) failures.push('multiple primary buttons');
        if (!checks.icons) failures.push('non-Lucide strokes');
        if (!checks.fonts.some(f=>f.includes('Noto Sans SC'))) failures.push('Chinese font');
        if (checks.sizes.some(n=>![10,11,12,13,14,16,18,20,22,24,28,32,36].includes(n))) failures.push('font sizes: '+checks.sizes.join(','));
        if (['review-play','play','play-panel','player-package'].includes(route)) {
          if (!checks.stage || !checks.stage[0] || !checks.stage[2]) failures.push('empty stage');
          else if (route!=='player-package' && Math.abs(checks.stage[0]*9/16-checks.stage[1])>1) failures.push('stage ratio');
        }
        if (failures.length) { console.error(name,failures.join('; ')); process.exitCode=1; }
        await page.screenshot({path:`${folder}${name}.png`,animations:'disabled'});
        count++;
      }
    }
  }
  if (!only.length || only.includes('paths')) {
    await page.setViewportSize({width:1400,height:900});
    await walkthrough(page);
    assert.deepEqual(errors,[]);
  }
} finally {
  await browser.close();
}
console.log(`${count} PNG · ${folder}`);

async function walkthrough(page) {
  page.setDefaultTimeout(3000);
  let serial=0;
  const open=async route=>{
    await page.evaluate(()=>Promise.all([...document.images].filter(im=>im.hasAttribute('src')).map(im=>im.decode())));
    await page.goto(`${file}?shot=1&path=${++serial}#${route}`);await page.locator(`body[data-route="${route}"]`).waitFor();
  };
  const click=label=>page.getByRole('button',{name:label,exact:true}).first().click({timeout:2500});
  const snapshot=()=>page.evaluate(()=>({id:w.id,n:w.chapter,route,slot:data.slot,queued:data.queue,status:workStatus(w),
    interrupted:Object.values(w.sessions).filter(s=>s.interrupted).map(s=>s.id),
    running:w.jobs.filter(j=>j.state==='running').map(j=>[j.role,j.anchor]),
    issues:pending().map(p=>[p.kind,p.id,p.version]),changes:w.changes}));
  const step=label=>console.log(label);
  await open('review-outline');
  const initial=await snapshot();
  await page.getByLabel('第 1 章标题',{exact:true}).fill('海雾来信');
  assert.notEqual(await page.evaluate(()=>w.order[0].title),'海雾来信');
  await click('带意见修改');await page.locator('#say').fill('请保留章首的原文题记。');await click('发送');
  const returned=await snapshot();
  assert.equal(returned.changes[0].id,initial.issues[0][1]);assert.equal(returned.changes[0].version,1);
  assert.equal(returned.changes[0].note,'请保留章首的原文题记。');assert.equal(returned.changes[0].object,'灯塔卷 · 目录');
  assert.equal(returned.issues.length,0);assert.equal(returned.slot,'fog');
  await click('书库');
  await page.waitForFunction(()=>w.issues.some(p=>p.kind==='review-outline'&&p.version===2),null,{timeout:6200});
  assert.deepEqual((await snapshot()).issues,[['review-outline',initial.issues[0][1],2]]);
  assert.equal(await page.evaluate(()=>pending()[0].origin),'创作者');
  await page.locator('.nav').filter({hasText:'制作台'}).click();await click('去审阅');
  assert.equal(await page.getByLabel('第 1 章标题',{exact:true}).inputValue(),'海雾来信');
  await click('确认目录');assert.equal(await page.evaluate(()=>w.order[0].title),'海雾来信');
  const accepted=await snapshot();assert.equal(accepted.status,'制作中');assert.deepEqual(accepted.running,[[1,'volume']]);
  step('目录：草稿隔离 → 退回第 1 版 → 离页收到第 2 版 → 确认后自动筛选插图');
  await open('review-play');await page.locator('#say').fill('确认');await click('发送');
  const trial=await snapshot();assert.deepEqual(trial.running,[[2,'chapter:2']]);assert.equal(trial.issues.length,0);
  await click('立即停止');const stopped=await snapshot();assert.equal(stopped.status,'已停止');assert.equal(stopped.slot,null);
  assert.equal(stopped.interrupted.length,1);assert.deepEqual(await page.evaluate(()=>chapter(2).stages),[...'ipppp']);
  await click('继续制作');const back=await snapshot();assert.deepEqual(back.interrupted,[]);assert.deepEqual(back.running,trial.running);
  await open('studio-interrupted');await click('继续这次对话');const single=await snapshot();assert.equal(single.status,'已停止');assert.equal(single.interrupted.length,1);
  await open('studio-interrupted');await click('继续制作');const queued=await snapshot();assert.equal(queued.status,'排队中');assert.equal(queued.interrupted.length,2);
  await page.evaluate(()=>{const busy=byId(data.slot);completeJob(busy,busy.jobs.find(j=>j.state==='running'));render()});
  const rejoined=await snapshot();assert.equal(rejoined.status,'制作中');assert.equal(rejoined.interrupted.length,1);
  assert.equal(await page.evaluate(()=>w.sessions['4:chapter:4'].interrupted),false);
  step('口头批准试玩 → 第 2 章编剧开工 → 硬停 → 重新占槽才清该工作中断；专项与单聊独立恢复');
  await open('script');const edited='等这场雾散了，我们再走。';
  await page.locator('.sty-line.dirty .sty-text').fill(edited);
  await page.locator('.currentWork').click();await click('远潮 · 风暴卷');
  assert.equal((await snapshot()).id,'fog');await click('保存并离开');
  assert.equal((await snapshot()).id,'waves');
  assert.equal(await page.evaluate(text=>JSON.stringify(w).includes(text),edited),false);
  assert.deepEqual(await page.evaluate(()=>{
    const a=byId('fog'),doc=a.scripts[4];return [doc.rev,doc.scenes[2].lines[3].text,doc.draft.ops.length,pending(a).find(i=>i.kind==='script').n];
  }),[5,edited,0,4]);
  await open('script');await page.getByLabel('选择场次').selectOption('1:0');await click('保留草稿离开');
  assert.equal((await snapshot()).n,1);assert.equal(await page.evaluate(()=>storyDirty().length),0);
  await page.getByLabel('选择场次').selectOption('4:2');assert.ok(await page.evaluate(()=>storyDirty().length));
  step('剧本：跨作保存落回雾港夜色，不写入远潮；跨章保留草稿，回到原章仍可编辑');
  await open('studio-waiting');await click('立即停止');await click('去审阅');await click('确认目录');
  assert.equal((await snapshot()).status,'已停止');assert.deepEqual((await snapshot()).running,[]);
  await open('session-producer');await click('恢复此版');
  assert.equal(await page.evaluate(()=>w.portrait),'awu-candidate-2');
  assert.ok((await snapshot()).issues.some(([k])=>k==='portrait'));
  await open('chapter-error');await click('用占位图继续');await click('试玩本章');
  assert.equal((await snapshot()).n,5);assert.equal((await snapshot()).route,'play');
  assert.ok((await snapshot()).issues.some(([k])=>k==='placeholder'));
  await open('export');await page.getByRole('switch',{name:'包含原文'}).click();await page.getByRole('tab',{name:'系列'}).click();
  assert.equal(await page.evaluate(()=>manifest().length),6);
  await click('导出作品包');
  assert.equal(await page.evaluate(()=>data.exported.manifest.flatMap(x=>x.playable).length),265);
  await open('queue');const order=await page.evaluate(()=>data.works.map(x=>x.id));
  const queuedWorks=await page.evaluate(()=>data.queue.slice());
  const promote=page.locator('.queue-row').filter({hasText:'入夜以后'});await promote.hover();await promote.getByRole('button',{name:'排到下一位'}).click();
  assert.equal((await snapshot()).queued[0],'dusk');await click('撤销调序');assert.deepEqual((await snapshot()).queued,queuedWorks);
  const next=page.locator('.queue-row').filter({hasText:'纸上星河'});await next.hover();await next.getByRole('button',{name:'立即切换'}).click();
  assert.deepEqual(await page.evaluate(()=>data.works.map(x=>x.id)),order);assert.equal((await snapshot()).slot,'stars');
  assert.equal(await page.getByRole('button',{name:'撤销调序'}).count(),0);
  assert.equal(await page.evaluate(()=>w.jobs.find(j=>j.kind==='chapter').interrupted),true);
  await promote.getByText('入夜以后').click();await click('立即停止');assert.equal((await snapshot()).interrupted.length,0);
  assert.equal(await page.evaluate(()=>chapter(2).stages[0]),'p');
  step('停止中批准不重启；恢复不吞候选；占位章可玩；撤销只改队位；撤出排队不算中断');

  await open('studio-cost');await page.locator('#say').fill('第三张');await click('发送');
  assert.equal(await page.evaluate(()=>w.jobs.filter(j=>j.kind==='batch').length),0);
  await click('确认重画');assert.equal(await page.evaluate(()=>w.jobs.filter(j=>j.kind==='batch').length),12);
  assert.equal(await page.evaluate(()=>w.jobs.some(j=>j.kind==='batch'&&j.chapters.includes(4))),false);
  await open('review-characters');const firstProposal=await page.evaluate(()=>draft().target.proposalId);
  await page.locator('#say').fill('保留旧雨衣');await page.getByRole('tab',{name:/沈默/}).click();await click('带意见重画');
  assert.equal(await page.evaluate(()=>draft().target.proposalId),firstProposal);assert.equal(await page.evaluate(()=>draft().returning),false);
  await click('发送');await page.getByRole('tab',{name:/阿雾/}).click();await click('采用造型');
  assert.notEqual(await page.evaluate(()=>pending()[0].proposalId),firstProposal);
  await page.getByRole('tab',{name:/阿雾/}).click();assert.equal(await page.getByRole('button',{name:'采用造型'}).count(),0);
  step('第三张不批准整批；批量只派 12 个指定目标；人物独立决定且旧稿不串人、不重复提交');

  await open('chapter-error');const countBefore=(await snapshot()).issues.length;
  await click('更多处理');await click('查看改画面方案');assert.equal((await snapshot()).issues.length,countBefore);
  await page.evaluate(()=>window.originalDecision=selectedReview());await page.locator('.steps .back').click();await click('处理画面');await click('重试这张图');
  assert.equal(await page.evaluate(()=>!!decide(w,window.originalDecision)),false);
  assert.equal(await page.evaluate(()=>w.jobs.filter(j=>j.kind==='image').length),1);
  await open('script-with-conflict');await click('让当前批先跑完');
  const batch=await page.evaluate(()=>{
    for(let i=0;i<3;i++)completeJob(w,w.jobs.find(j=>j.kind==='chapter'&&j.state==='running'));
    return [w.scripts[4].rev,...w.jobs.filter(j=>j.n===4).map(j=>j.rev),chapter(4).performedRevision,chapterScenes(4)[2].lines[3].text];
  });
  assert.deepEqual(batch,[5,4,4,4,4,'那我就陪你，再等一班潮。']);
  await open('script');await page.locator('.currentWork').click();await click('重画前三章');await click('继续编辑');
  assert.equal(await page.evaluate(()=>pending().some(p=>p.kind==='studio-cost')),false);
  step('同一次失败只能提交单图或改画面之一；旧稿贯穿演出、出图、监修与发布；取消离开不建提案');

  await open('review-outline');const second=page.locator('.review .row').nth(1);await second.hover();await second.getByTitle('上移').click();await click('确认目录');
  await page.evaluate(()=>{w.plan='全自动';w.fidelityReview=false;while(w.mode==='prep')completeJob(w,w.jobs.find(j=>j.state==='running'));chapterAt(w.order[0].id,'play')});
  await click('与制片讨论当前句');assert.match(await page.evaluate(()=>draft().focus),/^第 1 章/);
  assert.equal(await page.evaluate(()=>w.chapter),2);assert.equal(await page.evaluate(()=>chapter(2).stages[1]),'s');
  await open('studio-long');const list=page.locator('#main');await list.evaluate(el=>el.scrollTop=900);
  const row=page.locator('.boardRow').nth(16);await row.scrollIntoViewIfNeeded();const top=await list.evaluate(el=>el.scrollTop);await row.click();
  await page.locator('.brow button').click();assert.ok(Math.abs(await list.evaluate(el=>el.scrollTop)-top)<2);
  await open('welcome');await page.locator('#lang').selectOption('日本語');await click('继续');await click('创作 · 配置模型');
  assert.equal(await page.evaluate(()=>settings.uiLang),'日本語');
  step('调序后句定位和已跳过的审稿正确；长篇回到原锚点；引导语言写入设置');

  await open('studio');
  assert.deepEqual(await page.evaluate(()=>{
    w.batching='整卷写完再出图';chapter(9).priority=1;completeJob(w,w.jobs.find(j=>j.state==='running'));
    return [w.current,w.jobs.at(-1).n,chapter(9).stages[0]];
  }),[9,9,'a']);
  await open('script');await click('保存');
  assert.deepEqual(await page.evaluate(()=>{
    const doc=scriptDoc(4),l=doc.scenes[2].lines[2];
    const before=l.pause;storySetField(doc,l,'pause',1);storySetField(doc,l,'pause',3);storySave();storyRestore(doc.history.length-1);
    return [before,doc.scenes[2].lines[2].pause,doc.history.at(-1).who];
  }),[0,0,'你']);
  await open('session-producer');await click('撤销');assert.ok((await snapshot()).issues.some(([k])=>k==='word'));
  await click('重做');assert.equal((await snapshot()).issues.some(([k])=>k==='word'),false);
  step('整卷先写尊重章优先；同一字段连续编辑可撤销；称呼撤销重做重算事项');

  await open('bible');
  assert.equal(await page.evaluate(()=>{
    hubRedrawExpr(0,'微笑');const j=w.jobs.at(-1);hubAdopt(0,'awu-candidate-3');completeJob(w,j);
    return hubExprs(w,0).find(e=>e.name==='微笑').stale;
  }),true);
  await open('bible-locations');
  assert.equal(await page.evaluate(()=>{
    hubRegenLoc(0);const j=w.jobs.at(-1);applyStyle('old-lighthouse','灯塔暮光',2);completeJob(w,j);
    return hubStyleStale(w,'loc0');
  }),true);
  await open('play');await click('选取画面或专业成员');await click('阿雾 · 立绘 · 找画师');
  assert.equal(await page.evaluate(()=>draft().fields.assetKey),'c0');
  assert.equal(await page.evaluate(()=>draft().fields.asset===w.picks[0]&&draft().fields.version===assetRevision(w,'c0')),true);
  step('重绘中更换立绘或画风不冒充新版；舞台立绘定位指向实际图及版本');

  await open('import');await page.locator('#format').selectOption('TXT');
  assert.ok(await page.locator('#encodingPreview').isVisible());
  await open('studio-model-capability');assert.equal(await page.evaluate(()=>effectiveBinding(6,w).canSee),false);
  await click('本作跳过监修步骤');assert.equal(await page.evaluate(()=>w.skipArt),true);
  await open('studio-model-loop');await page.locator('#prefLoopNote').fill('让顾潮先开口。');await click('带提示重试');
  assert.ok(await page.evaluate(()=>w.log['2:chapter:4'].at(-1).system.includes('让顾潮先开口')));
  await page.waitForFunction(()=>!w.issues.some(p=>p.kind==='studio-model-loop'));
  await open('usage');await page.getByText('山茶落雪',{exact:true}).last().click();
  assert.equal((await page.locator('#main').innerText()).includes('$0.00'),false);
  step('TXT 编码候选、监修能力与跳过、带意见重试和无计价统计通过');

  await open('chapter-error');
  const expectedUpload=await page.evaluate(bytes=>{
    const x=w,p=pending().find(p=>p.kind==='chapter-error');
    const source=new File([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],'chapter.webp',{type:'image/webp'});
    const input=document.querySelector('[id^=replaceCG]');
    const transfer=new DataTransfer();transfer.items.add(source);input.files=transfer.files;input.dispatchEvent(new Event('change'));
    switchWork(byId('tea'));return {key:p.assetKey,id:x.id};
  },(await readFile(new URL('./prototype-v4-assets/harbor-pier.webp',import.meta.url))).toString('base64'));
  await page.waitForFunction(({id})=>!byId(id).issues.some(p=>p.kind==='chapter-error'),expectedUpload);
  assert.deepEqual(await page.evaluate(({id,key})=>[w.id,hubCurrent(byId(id),key).startsWith('data:image/'),w.published],expectedUpload),['tea',true,0]);
  step('文件读取途中换作品：旧作接收图片，当前作品无写入');

  await open('studio-cost');await click('确认重画');
  const targets=await page.evaluate(()=>{
    const batch=w.jobs.filter(j=>j.kind==='batch');
    const cg=batch.find(j=>j.assetKey.startsWith('cg'));
    for(const j of batch)completeJob(w,j);
    const p=pending().find(p=>p.kind==='studio-cost');const t=p.targets.find(t=>t.id===cg.targetId);t.adopt=true;
    const old=assetRevision(w,t.assetKey);approve(p);
    const n=t.chapters[0],scene=chapterAssets(n).find(a=>a.assetKey===t.assetKey).scene;
    return [assetRevision(w,t.assetKey)>old,stageArtInfo({ch:n,sc:scene},chapterScenes(n)[scene],null).key===t.next];
  });
  assert.deepEqual(targets,[true,true]);
  await open('play');await click('下一句');
  assert.ok(await page.evaluate(()=>{
    const line=w.position.line,doc=scriptDoc(1);go('script');storyMove(doc,0,storyFind(line,doc),-1);storySave();go('play',{n:1,scene:0});return storyPos('pl').l.id===line;
  }));
  step('批量采用写入正式 CG 版本并反映到舞台；修改句序后续玩仍在原句');

  await open('member');await click('规则与模型');await page.locator('#prompt select').first().selectOption('本章');
  await page.locator('#rule').fill('只在码头出现灯光。');await click('保存本作设置');
  assert.deepEqual(await page.evaluate(()=>{
    const original=prefRuleText(5);chapterAt(1);const next=prefRuleText(5);chapterAt(4);return [original,next===original,prefRuleText(5)];
  }),['只在码头出现灯光。',false,'只在码头出现灯光。']);
  await open('studio-model-capability');await click('更换监修模型');
  await page.locator('#prompt select').nth(1).selectOption('画影 Air');await click('保存本作设置');
  assert.ok(await page.evaluate(()=>effectiveBinding(6).canSee));await click('按新配置重试');
  assert.ok(await page.evaluate(()=>w.jobs.some(j=>j.kind==='retry'&&j.role===6&&j.state==='running')));
  await open('studio');assert.equal(await page.evaluate(()=>{
    const before=w.jobs.length;settings.main='';const missing=preflight({});return !!missing&&w.jobs.length===before;
  }),true);
  step('本章规则跨章隔离；更换实际生效的监修模型后可重试；导入前检查必要模型');

  await open('export');await click('导出作品包');await click('查看作品包');
  assert.deepEqual(await page.evaluate(()=>[packages[0].total,installedCount(packages[0]),packages[0].placeholderCount]),[40,5,1]);
  await click('安装并游玩');await click('目录');
  assert.equal(await page.locator('.sty-hl').count(),40);assert.equal(await page.locator('.sty-hl').filter({hasText:'未收录'}).count(),35);
  await page.locator('.sty-hl').nth(4).getByText('跳转').click();
  assert.equal(await page.evaluate(()=>storyPkgLines(5)[0].text),await page.evaluate(()=>data.exported.manifest[0].playable[4].scenes[0].lines[0].text));
  assert.ok(await page.evaluate(()=>storyPkgLines(5).some((_,i)=>pkgArt(pkgInstalled(),5,i)?.ph)));
  await open('studio-waiting');await page.locator('.currentWork').click();await click('导出与分享');await click('导出作品包');await click('查看作品包');
  assert.deepEqual(await page.evaluate(()=>[packages[0].total,installedCount(packages[0])]),[40,0]);
  await click('安装并查看目录');assert.equal(await page.locator('#main .row').count(),40);await click('另存为工程');
  assert.deepEqual(await page.evaluate(()=>[w.order.length,w.published,w.mode]),[40,0,'prep']);
  await open('install-multiple');await page.getByRole('switch',{name:'更新第七码头'}).click();await click('安装所选');
  assert.deepEqual(await page.evaluate(()=>['pier','summer','snow','sea'].map(id=>data.installed.find(x=>x.id===id)?.version)),['2.0','1.0','1.2','2.0']);
  step('清单贯穿安装和游玩：40 章目录、5 章正文、1 个占位；零可玩可查目录和另存；取消某一更新不影响其他作品');

  await open('review-characters');const castRef=await page.evaluate(()=>draft().target);
  await click('带意见重画');await page.locator('#say').fill('旧雨衣的领子再低一点。');
  await page.getByRole('tab',{name:/沈默/}).click();await click('发送');
  assert.deepEqual(await page.evaluate(()=>[w.changes.at(-1).proposalId,w.jobs.at(-1).anchor]),[castRef.proposalId,'character:0']);
  assert.deepEqual(await page.evaluate(()=>{
    completeJob(w,w.jobs.at(-1));const p=pending()[0];return [p.origin,p.children[0].version,p.children[1].version];
  }),['创作者',2,1]);
  await open('work-settings');await page.locator('.row').filter({hasText:'分辨率'}).locator('select').selectOption('4K');
  await click('修改作品名');await page.locator('#workName').fill('雾中的港口');await click('保存名称');
  assert.deepEqual(await page.evaluate(()=>[w.title,w.seriesTitle,w.volume,w.resolution,workDraft().resolution]),['雾中的港口','雾港夜色','灯塔卷','2K','4K']);
  await click('保存');assert.equal(await page.evaluate(()=>w.resolution),'4K');
  step('跨人物退回仍只修订原人物，保留创作者来源；改名不提交作品设置草稿');
}
