import assert from 'node:assert/strict';
import {captureScreens} from './prototype-v8/shots-lib.mjs';
const click=(p,text)=>p.getByText(text,{exact:true}).first().click();
const route=async(p,id)=>assert.equal(await p.evaluate(()=>location.hash),'#'+id);
const chat=async(p,context)=>{
  await click(p,'让制作组改');assert.match(await p.locator('#chat .context').innerText(),context);await p.keyboard.press('Escape');
};
const expand=async p=>{
  const cards=p.locator('.redraw-grid > div > button');await cards.first().click();await cards.nth(2).click({modifiers:['Shift']});
  assert.equal(await p.locator('.redraw-grid [aria-pressed=true]').count()>=3,true);
  await p.getByLabel('展开图片').first().click();await p.locator('.redraw-detail button.art-button').first().click();
  assert.equal(await cards.first().getAttribute('aria-pressed'),'mixed');await click(p,'光影不自然');
};
async function checkCaptions(p){
  const issues=await p.locator('.redraw-grid .art-button').evaluateAll(buttons=>buttons.flatMap(b=>{
    const tile=b.querySelector('.tile').getBoundingClientRect(),caption=b.querySelector('b').getBoundingClientRect();
    const ratio=b.closest('.standing')?3/4:b.closest('.faces')?1:b.closest('.landscape')?16/9:4/3;
    return Math.abs(tile.width/tile.height-ratio)>.01||Math.abs(caption.top-tile.bottom-8)>.1?[b.textContent]:[];
  }));
  assert.deepEqual(issues,[]);
}
async function importedStyle(p,automatic){
  await p.evaluate(()=>{state.configured=true;go('import')});
  await p.locator('.a-file').setInputFiles({name:'风筝手记.txt',mimeType:'text/plain',buffer:Buffer.from('第一章 纸鸢\n草地上空飘着一只风筝。\n第二章 归途\n她收起了线轴。')});
  await p.locator('.a-source-files').waitFor();
  await p.getByLabel('目标语言').selectOption({label:'英语'});
  await p.getByRole('tab',{name:automatic?'全自动':'默认',exact:true}).click();
  await p.locator('.a-styles').getByText(automatic?'港湾薄暮':'自由创作',{exact:true}).click();
  await click(p,'开始制作');
  if(automatic){
    await p.waitForURL('**#studio');
    const formal=await p.evaluate(()=>{
      const w=currentWork(),chosen=w.workStyleReference,copy=w.formalStyle;
      return [copy.name,copy.styleRef===w.styleRef,copy.images!==chosen.images,copy.negativePrompts!==chosen.negativePrompts,copy.id!==w.styleRef];
    });
    assert.deepEqual(formal,['港湾薄暮',true,true,true,true]);return;
  }
  await p.waitForURL('**#review-outline');await click(p,'确认目录');await route(p,'review-visual');
  assert.equal(await p.locator('.style-body img').count(),0);
  assert.equal(await p.locator('.editable').innerText(),'');
  await click(p,'确认画风');await route(p,'review-play');
  assert.ok(await p.evaluate(()=>{const w=currentWork();return !w.styleRef&&!w.formalStyle&&w.workflow.requiredParts.length===0&&creationItem(w)?.stage==='play'}));
  for(const id of ['bible-world','bible-style','bible-places','bible-gallery','review-characters','redraw']){
    await p.evaluate(id=>go(id),id);
    const text=await p.locator('main').innerText();assert.doesNotMatch(text,/阿雾|雾港|潮声书店|旧灯塔/);
    if(id==='bible-world')assert.match(text,/简体中文 → 英语/);
    assert.equal(await p.locator('main .pane img').count(),0);
  }
}
async function excludedScope(p){
  await p.evaluate(()=>{const w=currentWork();w.chapters[0].referenceOnly=w.chapters[4].referenceOnly=true;reconcileScope(w);state.redrawChapter=w.chapters[0].chapterId;go('redraw')});
  const cards=p.locator('.redraw-grid');assert.doesNotMatch(await cards.innerText(),/雾里的来客|灯塔守夜人/);
  assert.ok(await p.getByText('开始重画',{exact:true}).isDisabled());
  await click(p,'单张');assert.doesNotMatch(await cards.innerText(),/渡口的来客|旧灯塔 · 暴雨/);
  await click(p,'阿雾 · 立绘');assert.doesNotMatch(await p.locator('.redraw-summary').innerText(),/第 [15] (章|至)/);
  await click(p,'开始重画');assert.ok(await p.evaluate(()=>{
    const w=currentWork(),parts=itemByRef(state).parts;
    return parts.length===1&&parts[0].assetId==='awu:standing'&&parts[0].refs.length>0&&parts[0].refs.every(r=>w.chapters.some(c=>c.chapterId===r.chapterId&&included(c)));
  }));
}
await captureScreens([
  {name:'bible-places',fit:true,verify:async p=>{
    await p.locator('.vc-list .row').nth(1).click();await chat(p,/旧灯塔/);if(p.viewportSize().width<1600)await p.getByRole('tab',{name:'出现位置'}).click();
    await p.locator('.location').hover();await p.locator('.location [title="放大预览"]').click();await p.locator('.zoom-button').click();
    await p.locator('.location').hover();await p.locator('.location [title="重画这张"]').click();await route(p,'redraw');assert.equal(await p.locator('.redraw-grid [aria-pressed=true]').count(),1);
  }},
  {name:'bible-gallery',verify:async p=>{
    const last=p.locator('.gallery-grid button').last(),title=await last.locator('b').innerText();await last.click();assert.equal(await p.locator('.vc h2').innerText(),title);await chat(p,/插图/);await p.locator('.vc .link').first().click();await route(p,'bible-source');
  }},
  {name:'bible-style',fit:true,verify:async p=>{assert.equal(await p.locator('.samples button').count(),4);assert.equal(await p.locator('.style-body .kv').count(),0);await chat(p,/画风/);await click(p,'回看画风');await route(p,'revisit-visual')}},
  {name:'bible-world',fit:true,verify:async p=>{
    await click(p,'世界观');assert.equal(await p.locator('.note').count(),4);await click(p,'术语');assert.ok(await p.locator('.note').count());await click(p,'译名表');await p.locator('td button').first().click();await route(p,'bible-source');
  }},
  {name:'bible-pending',fit:true,verify:async p=>{await p.locator('.pending-list button').filter({hasText:'第 6 章'}).click();await chat(p,/第 6 章/);await click(p,'处理出错图片');await route(p,'asset-error');assert.ok(await p.evaluate(()=>state.failedAttemptId))}},
  {name:'styles',verify:async p=>{await p.locator('.style-card').first().click();await route(p,'style-detail');await p.getByLabel('名称',{exact:true}).fill('新画风');await click(p,'保存修改');await click(p,'新画风');await click(p,'删除画风');assert.equal(await p.getByText('新画风').count(),0)}},
  {name:'style-detail',verify:async p=>{
    const field=p.getByLabel('不要的写法');assert.ok(await field.evaluate(el=>el.value.endsWith('过度锐化')&&el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1));
    await click(p,'黑白');await click(p,'开始分析');await click(p,'停止分析');await click(p,'继续分析');await click(p,'停止分析');await click(p,'保存修改');await route(p,'style-detail');
    await p.keyboard.press('Escape');await route(p,'styles');
  }},
  {name:'style-analysis',route:'styles',setup:async p=>{await click(p,'航海手记')},verify:async p=>{
    await click(p,'重试这一步');await p.locator('.vc-editor .tile-grid').waitFor();await click(p,'确认入库');await route(p,'style-detail');
    await click(p,'确认');await p.locator('.vc-editor .tile-grid>div').nth(1).getByText('弃用').click();await click(p,'确认入库');await route(p,'styles');
    assert.equal(await p.evaluate(()=>window.styleLibraryEntries().find(o=>o.name==='航海手记').images.length),1);
  }},
  {name:'style-samples',route:'style-detail',setup:p=>click(p,'样张'),verify:async p=>{
    await click(p,'弃用');await p.getByLabel('不要的写法').fill('强光、重影');await click(p,'保存修改');assert.deepEqual(await p.evaluate(()=>window.styleLibraryEntries()[0].negativePrompts),['强光','重影']);
  }},
  {name:'style-trial',route:'style-detail',setup:async p=>{
    await click(p,'手动试画');await p.locator('.vc-editor .tags button').first().click();await click(p,'帮我想一张');await click(p,'帮我润色');await click(p,'生成试画');
  },verify:async p=>{await p.getByLabel('删除试画').click();assert.equal(await p.getByText('试画结果').count(),0)}},
  {name:'review-visual',fit:true,verify:async p=>{
    await p.getByLabel('跟画师说').click();assert.match(await p.locator('#chat header').innerText(),/画师/);await p.keyboard.press('Escape');
    await p.locator('.samples button').first().click();await p.locator('.zoom-button').click();await click(p,'港湾薄暮');assert.match(await p.locator('.style-body').innerText(),/画风库 · 港湾薄暮/);await click(p,'自由创作');
    await p.locator('.editable').fill('远处是淡淡的雾。');await click(p,'确认画风');await click(p,'存入画风库');await click(p,'画风库');assert.equal(await p.locator('.style-card').first().locator('h3').innerText(),'雾港夜色');
    const saved=await p.evaluate(()=>window.styleLibraryEntries()[0]);assert.equal(saved.description,'远处是淡淡的雾。');assert.equal(saved.images.length,4);assert.ok(saved.negativePrompts.includes('高饱和霓虹'));
    await p.evaluate(()=>go('import'));await p.locator('.a-styles').getByText('雾港夜色').click();assert.equal(await p.locator('.a-styles [aria-pressed=true]').innerText(),'雾港夜色');
    await p.evaluate(()=>go('work-settings'));await click(p,'作品外观');await p.locator('.d-style-refs').getByText('雾港夜色').click();assert.equal(await p.locator('.d-style-refs .selected').innerText(),'雾港夜色');
    if(p.viewportSize().width===1280)await importedStyle(p,await p.evaluate(()=>root.dataset.theme==='dark'));
  }},
  {name:'review-characters',fit:true,setup:async p=>{
    await click(p,'全身与脸部参考');await route(p,'bible');
    for(const [label,image] of [['上传全身参考','awu-standing'],['上传脸部参考','face-awu']]){
      const chooser=p.waitForEvent('filechooser');await p.getByTitle(label).click();
      await (await chooser).setFiles(new URL(`./prototype-v4-assets/${image}.webp`,import.meta.url).pathname);
    }
    await p.locator('.ref-notes').fill('保留短发和雨衣袖口的淡蓝色潮痕。');await p.keyboard.press('Escape');await route(p,'review-characters');
  },verify:async p=>{
    assert.equal(await p.locator('.vc-list img[alt="全身参考"],.vc-list img[alt="脸部参考"]').count(),2);
    await click(p,'雨衣 · 迎风');assert.ok(await p.getByText('采用造型').isDisabled());await click(p,'雨衣 · 侧身');await click(p,'采用造型');assert.match(await p.locator('.lead').innerText(),/岸上便装/);await click(p,'采用造型');assert.match(await p.locator('.lead').innerText(),/沈默/);await p.locator('.vc-list .row').first().click();assert.equal(await p.locator('.pick-grid button').count(),1);
    await click(p,'全身与脸部参考');await route(p,'bible');assert.equal(await p.evaluate(()=>state.character),0);
    await p.evaluate(()=>go('studio'));await p.locator('.volume').filter({hasText:'潮声卷'}).click();
    await click(p,'去审阅');await click(p,'确认画风');await click(p,'审阅主要角色');
    await click(p,'采用造型');await click(p,'采用造型');await click(p,'返回制作台');await route(p,'studio');
    assert.doesNotMatch(await p.locator('main').innerText(),/等你确认画风/);
    await p.locator('.need-grid button').filter({hasText:'首章试玩'}).click();await route(p,'review-play');
    await click(p,'确认本章');await route(p,'studio');assert.equal(await p.locator('.need-grid').count(),0);
  }},
  {name:'revisit-visual',fit:true,verify:async p=>{
    const before=await p.evaluate(()=>currentWork().styleRef);
    await p.evaluate(()=>go('work-settings'));await click(p,'作品外观');await p.locator('.d-style-refs').getByText('港湾薄暮').click();await p.locator('.d-save').click();
    assert.equal(await p.evaluate(()=>currentWork().styleRef),before);await p.keyboard.press('Escape');await route(p,'revisit-visual');
    assert.match(await p.locator('.style-body').innerText(),/画风库 · 港湾薄暮/);
    await click(p,'查看影响');const impact=await p.locator('.impact').innerText();assert.match(impact,/阿雾 · 立绘/);assert.doesNotMatch(impact,/顾潮 · 平静/);
    await click(p,'保留现有画面');assert.notEqual(await p.evaluate(()=>currentWork().styleRef),before);
    await click(p,'返回制作台');await route(p,'studio');await p.evaluate(()=>go('export'));assert.match(await p.locator('main').innerText(),/过期素材 [1-9]/);
  }},
  {name:'revisit-characters',fit:true,verify:async p=>{await click(p,'雨衣 · 侧身');await click(p,'查看影响');await click(p,'重画以上画面');assert.deepEqual(await p.evaluate(()=>state.redrawBatch.images.map(a=>a.assetId)),['awu:face']);await route(p,'redraw-candidates')}},
  {name:'redraw-candidate-source',route:'review-characters',setup:async p=>{await click(p,'雨衣 · 迎风');await click(p,'重出候选');await p.getByLabel('每张候选数量').fill('3')},verify:async p=>{
    await click(p,'开始重画');await route(p,'redraw-candidates');assert.ok(await p.evaluate(()=>state.redrawBatch.candidateId&&state.redrawBatch.count===3));
    await click(p,'停止重画');assert.notEqual(await p.evaluate(()=>itemByRef(state).status),'running');
  }},
  {name:'redraw',setup:async p=>{await p.locator('.redraw-grid .art-button').first().click();await p.locator('.redraw-grid .art-button').nth(3).click({modifiers:['Shift']});await click(p,'画风不符')},verify:async p=>{
    await checkCaptions(p);
    const first=p.locator('.redraw-grid .art-button').first();await first.click();assert.equal(await first.getAttribute('aria-pressed'),'false');await first.click();assert.equal(await first.getAttribute('aria-pressed'),'true');
    for(const tab of ['按角色','按地点','单张']){await click(p,tab);assert.ok(await p.locator('.redraw-grid button').count())}
    await click(p,'只看出错');assert.equal(await p.locator('.redraw-grid .art-button').count(),2);await click(p,'开始重画');await route(p,'redraw-candidates');
    const result=await p.evaluate(()=>({selected:state.redrawBatch.images.map(a=>a.assetId),actual:itemByRef(state).parts.map(a=>a.assetId)}));
    assert.ok(result.selected.length>1);assert.deepEqual(result.actual.sort(),result.selected.sort());
  }},
  {name:'redraw-expanded',route:'redraw',setup:expand,verify:async p=>{await checkCaptions(p);assert.equal(await p.locator('.redraw-summary textarea').inputValue(),'光影不自然');await excludedScope(p)}}
]);
