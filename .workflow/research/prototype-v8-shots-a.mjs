import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {captureScreens} from './prototype-v8/shots-lib.mjs';
const click=(page,name)=>page.getByRole('button',{name,exact:true}).click();
const hash=(page,id)=>assert.equal(new URL(page.url()).hash,'#'+id);
const source=(name='雨夜来信.txt',text='作者：林舟\n第一章 夜渡\n雨落在旧船上。\n第二章 灯影\n河岸亮起了灯。')=>({name,mimeType:'text/plain',buffer:Buffer.from(text)});
const load=async page=>{await page.locator('.a-file').setInputFiles(source());await page.locator('.a-source-files').waitFor()};
const picker=async page=>{await load(page);await page.locator('.a-owner button').nth(1).click()};
const example=page=>click(page,'预览示例包');
async function fits(page){assert.equal(await page.locator('.standard>.scroll').evaluate(el=>el.scrollHeight-el.clientHeight),0)}
async function drag(page,selector,heading='h2,h3'){
  const rows=page.locator(selector),first=await rows.first().locator(heading).first().innerText();
  await rows.first().dragTo(rows.nth(1));assert.equal(await rows.nth(1).locator(heading).first().innerText(),first);
}
async function checkSavedPlan(page){
  await page.evaluate(()=>go('settings'));
  await page.locator('.d-nav').getByText('制作流程',{exact:true}).click();
  const choose=name=>page.locator('main').getByText(name,{exact:true}).first().click();
  await choose('精修');await choose('另存为预设');await page.getByLabel('流程名称').fill('北岸审校');await choose('另存');await choose('保存');
  await choose('默认');await choose('保存');await page.evaluate(()=>go('library'));await click(page,'新建作品');
  await page.getByRole('button',{name:'北岸审校'}).click();await load(page);await click(page,'开始制作');await page.waitForURL('**#review-outline');
  assert.equal(await page.evaluate(()=>currentWork().creationSettings.workflowPreset),'北岸审校');
  await page.keyboard.press('Escape');hash(page,'studio');
}
async function checkDocument(page){
  const image=fileURLToPath(new URL('./prototype-v4-assets/key-art.webp',import.meta.url));
  const buffer=execFileSync('python3',['-c',`
import sys,zipfile
with zipfile.ZipFile(sys.stdout.buffer,'w',zipfile.ZIP_DEFLATED) as z:
 z.writestr('word/document.xml','<w:document xmlns:w="urn:word" xmlns:a="urn:picture" xmlns:r="urn:relationship"><w:body><w:p><w:t>第一章 岸</w:t></w:p><w:p><w:t>桥下有风。</w:t></w:p><w:p><w:t>第二章 归途</w:t></w:p><w:p><w:t>夜幕降临。</w:t></w:p><w:p><w:t>船已靠岸。</w:t><a:blip r:embed="picture"/></w:p></w:body></w:document>')
 z.writestr('word/_rels/document.xml.rels','<Relationships><Relationship Id="picture" Target="media/picture.webp"/></Relationships>')
 z.write(sys.argv[1],'word/media/picture.webp')`,image]);
  await page.evaluate(()=>go('library'));await click(page,'新建作品');
  await page.locator('.a-file').setInputFiles({name:'北岸.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer});
  await page.locator('.a-source-files').waitFor();await page.getByRole('tab',{name:'精修'}).click();await click(page,'开始制作');await page.waitForURL('**#review-outline');
  await click(page,'确认目录');await page.waitForURL('**#review-illustrations');
  assert.deepEqual(await page.evaluate(()=>{const w=currentWork(),[img]=w.illustrations;return [w.illustrations.length,img.chapterId===w.chapters[1].chapterId,img.paragraph,w.chapters[1].sourceParagraphs[img.paragraph-1]]}),[1,true,2,'船已靠岸。']);
}
async function checkScope(page){
  const bytes=await page.evaluate(async()=>{
    const w=currentWork(),c=w.chapters[0];c.referenceOnly=true;reconcileScope(w);
    const dep=w.chapters[1].dependencies.find(d=>d.assetId==='awu:standing'),asset=w.assets.get(dep.assetId);
    const canvas=document.createElement('canvas');canvas.width=24;canvas.height=32;
    const file=new File([await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))],'新立绘.png',{type:'image/png'});
    if(!assetFlow.replace(w,asset,URL.createObjectURL(file),file))throw Error('作品立绘未替换');
    w.assets.get(asset.assetId).stale=true;go('library');
    return file.size+32030+58860;
  });
  assert.match(await page.locator('.a-book').first().innerText(),/2 \/ 11 章/);
  await page.locator('.a-book .a-inline').first().click();assert.equal(await page.locator('.a-outline button').count(),11);assert.equal(await page.locator('.a-outline button:not(:disabled)').count(),2);
  await click(page,'导出与分享');assert.match(await page.locator('.a-package').innerText(),/过期素材 [1-9]/);
  const standing=await page.locator('.a-assets>div').first().innerText();assert.match(standing,/3 张/);assert.ok(standing.includes(bytes.toLocaleString('zh-CN')));
  await page.locator('summary').first().click();assert.doesNotMatch(await page.locator('details[open]').innerText(),/雾里的来客/);
}
await captureScreens([
  {name:'library',verify:async page=>{
    await page.locator('.a-shelf[data-series="星河手记"] .a-link').click();hash(page,'series');
    await click(page,'加入一部作品');hash(page,'import');await page.locator('.back:text-is("系列总览")').click();hash(page,'series');
    await page.locator('.back:text-is("书库")').click();hash(page,'library');
    await click(page,'下一部');assert.match(await page.locator('.a-recent button').first().innerText(),/纸星夜航[\s\S]*第 3 章/);
    await page.keyboard.press('Control+f');await page.getByRole('textbox',{name:'搜索'}).fill('雾港来信');assert.equal(await page.locator('.a-book:visible').count(),1);
    await page.keyboard.press('Escape');await page.locator('.a-book button').first().click();hash(page,'studio');
    await page.keyboard.press('Escape');await click(page,'新建作品');hash(page,'import');await page.keyboard.press('Escape');
    await page.evaluate(()=>{state.configured=false});await click(page,'新建作品');hash(page,'settings-models');await page.getByText('配好模型后回到新建作品',{exact:true}).waitFor();await page.keyboard.press('Escape');hash(page,'library');
    await click(page,'导入作品包');hash(page,'install');await page.locator('.back:text-is("书库")').click();hash(page,'library');
    await click(page,'多选');await page.locator('.a-book button').last().click();await click(page,'移入回收站');assert.equal(await page.getByRole('button',{name:'退出多选'}).count(),0);
    await page.getByRole('tab',{name:'导入的作品'}).click();assert.equal(await page.locator('.a-book').getByText('已安装').count(),0);await page.locator('.a-book .a-inline').first().click();assert.equal(await page.getByRole('button',{name:'导出与分享'}).count(),0);await click(page,'卸载');
  }},
  {name:'library-details',route:'library',setup:page=>page.locator('.a-book .a-inline').first().click(),verify:async page=>{
    assert.ok(await page.locator('.a-outline button:disabled').count());await click(page,'在文件夹中显示');await click(page,'导出与分享');hash(page,'export');await page.locator('.back:text-is("书库")').click();hash(page,'library');await page.locator('.a-outline button').nth(1).click();hash(page,'player');
  }},
  {name:'import',verify:async page=>{await fits(page);await page.locator('.a-owner button').last().click();await page.getByLabel('系列名称').fill('风雪长夜');await page.locator('.a-styles button').nth(1).click();await page.getByRole('tab',{name:'精修'}).click();assert.equal(await page.locator('.a-styles [aria-pressed=true]').innerText(),await page.evaluate(()=>window.styleLibraryEntries()[0].name));await page.getByLabel('目标语言').selectOption({label:'日语'})}},
  {name:'import-detected',route:'import',setup:load,verify:async page=>{
    await fits(page);assert.match(await page.locator('.a-source-files').innerText(),/林舟/);
    await page.locator('.a-file').setInputFiles(source('北岸.txt'));await page.getByText('北岸.txt',{exact:true}).waitFor();await drag(page,'.a-source-files [draggable]','b');await page.locator('.a-source-files .ib').first().click();
    await click(page,'开始制作');await click(page,'取消导入');await page.keyboard.press('Escape');await click(page,'继续核对');hash(page,'import');await page.keyboard.press('Escape');await click(page,'放弃导入');
  }},
  {name:'import-series',route:'import',setup:picker,verify:async page=>{
    await page.keyboard.press('Control+k');await page.getByRole('textbox',{name:'搜索'}).fill('星河');assert.equal(await page.locator('.a-picker .row:visible').count(),1);await page.keyboard.press('Escape');await page.locator('.a-picker .row').nth(1).click();await click(page,'确定');assert.equal(await page.getByLabel('第几部').inputValue(),'3');
    const prior=await page.evaluate(()=>librarySeries.find(s=>s.name==='星河手记').volumes[0].works.map(w=>w.workId));
    await page.getByLabel('第几部').fill('2');await page.getByRole('tab',{name:'精简'}).click();await page.getByRole('tab',{name:'精修'}).click();await click(page,'开始制作');await page.waitForURL('**#review-outline');
    const created=await page.evaluate(()=>currentWork().workId);
    assert.deepEqual(await page.evaluate(()=>[currentWork().name,currentWork().creationSettings.adaptation,currentWork().chapters.length]),['雨夜来信','精简',2]);
    await click(page,'确认目录');assert.deepEqual(await page.evaluate(()=>librarySeries.find(s=>s.name==='星河手记').volumes[0].works.map(w=>w.workId)),[prior[0],created,prior[1]]);
  }},
  {name:'import-encoding',route:'import',setup:async page=>{await page.locator('.a-file').setInputFiles(source('北岸.txt',[0xd6,0xd0,0xce,0xc4]));await page.getByText('选择能正确显示原文的编码').waitFor()},verify:async page=>{await page.locator('.a-source-files .row').first().click();await page.locator('.a-file').setInputFiles(source('扫描本.pdf','%PDF-1.4'));await page.getByText(/未提取到文字/).waitFor()}},
  {name:'revisit-import',fit:true,verify:async(page,{width,theme})=>{
    await page.evaluate(()=>{go('library-empty');state.configured=true;go('import')});await load(page);
    await page.getByRole('tab',{name:'精简'}).click();await page.getByRole('tab',{name:'精修'}).click();await page.getByLabel('目标语言').selectOption({label:'日语'});await page.locator('.a-styles button').nth(1).click();await click(page,'开始制作');await page.waitForURL('**#review-outline');
    const owner=await page.evaluate(()=>currentWork().workId);
    assert.deepEqual(await page.evaluate(()=>[currentWork().sourceLanguage,currentWork().styleRef??null,currentWork().image.startsWith('data:')]),['简体中文',null,true]);
    await click(page,'确认目录');await page.evaluate(()=>go('studio'));
    assert.deepEqual(await page.evaluate(()=>[currentWork().workId,currentWork().creationSettings.adaptation,currentWork().creationSettings.language,currentWork().creationSettings.workflowPreset,currentWork().workStyleReference.name,librarySeries.length,productionQueue.length]),[owner,'精简','日语','精修','港湾薄暮',1,1]);
    assert.equal(await page.evaluate(()=>[...crewItems,...alerts].some(item=>item.workId!==currentWork().workId)),false);
    if(width===1440&&theme==='light'){await checkDocument(page);await checkSavedPlan(page)}
  }},
  {name:'install',setup:example,verify:async page=>{
    await fits(page);assert.equal(await page.locator('.a-install-entry input').count(),1);assert.match(await page.locator('.a-install-entry').nth(2).innerText(),/安装后查看目录/);await page.locator('summary').first().click();await page.locator('.a-install-entry input').check();await click(page,'安装作品包');await click(page,'取消');await click(page,'安装作品包');await page.waitForURL('**#library');assert.match(await page.locator('.a-recent button').first().innerText(),/第七码头/);assert.equal(await page.evaluate(()=>installedWorks.find(w=>w.name==='回航之前').version),5);
  }},
  {name:'install-project',route:'install',setup:async page=>{await example(page);await page.getByRole('tab',{name:'另存独立工程'}).click()},verify:async page=>{
    await click(page,'导入为工程');await page.waitForURL('**#library');assert.equal(await page.evaluate(()=>currentWork().installed),false);
    await page.evaluate(()=>go('library-empty'));await click(page,'导入作品包');await page.locator('.back').click();hash(page,'library-empty');await click(page,'导入作品包');await example(page);await click(page,'安装作品包');await page.waitForURL('**#library');assert.deepEqual(await page.evaluate(()=>[librarySeries.length,crewItems.length,productionQueue.length,installedWorks.length]),[0,0,0,4]);
  }},
  {name:'queue',verify:async page=>{
    await fits(page);await drag(page,'.a-job[draggable]');await page.getByRole('button',{name:'排到下一位'}).last().click();await page.getByRole('button',{name:'立即切换'}).first().click();assert.match(await page.locator('.a-running').innerText(),/纸星夜航/);await click(page,'停止准备');assert.match(await page.locator('.a-running').innerText(),/雾港来信/);await page.getByRole('button',{name:'继续准备'}).first().click();await click(page,'继续制作');await page.locator('.a-running button').first().click();hash(page,'studio');
  }},
  {name:'series',verify:async page=>{for(const ratio of await page.locator('.a-part-cover').evaluateAll(els=>els.map(el=>el.offsetWidth/el.offsetHeight)))assert.ok(Math.abs(ratio-4/3)<.01);await click(page,'调整顺序');await drag(page,'.a-part-card');await click(page,'完成排序');await click(page,'加入一部作品');hash(page,'import');assert.equal(await page.getByLabel('第几部').inputValue(),'6')}},
  {name:'export',verify:async page=>{
    await fits(page);await page.locator('summary').first().click();assert.match(await page.locator('details[open]').innerText(),/雾里的来客/);await page.getByRole('tab',{name:'整卷'}).click();assert.match(await page.locator('.a-options').innerText(),/3 \/ 12/);await page.getByRole('tab',{name:'整个系列'}).click();assert.equal(await page.locator('.a-package .a-volume').count(),5);await page.getByLabel('包含原文').check();assert.match(await page.locator('.a-package').innerText(),/原作插图/);
    const top=await page.locator('.a-options').evaluate(el=>el.getBoundingClientRect().top);await page.locator('.standard>.scroll').evaluate(el=>el.scrollTop=300);assert.equal(await page.locator('.a-options').evaluate(el=>el.getBoundingClientRect().top),top);
    await click(page,'导出作品包');await click(page,'取消');await click(page,'导出作品包');await page.getByText('预览完成，未写入磁盘').waitFor();await page.locator('.back:text-is("制作台")').click();hash(page,'studio');
    await checkScope(page);
  }}
]);
