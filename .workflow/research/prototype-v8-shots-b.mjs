import assert from 'node:assert/strict';
import {captureScreens,inspect} from './prototype-v8/shots-lib.mjs';

const button=(p,name)=>p.getByRole('button',{name,exact:true}).first();
const click=(p,name)=>button(p,name).click();
const route=(p,name)=>assert.equal(new URL(p.url()).hash,'#'+name);
const row=(p,i)=>p.locator('.gb-line').nth(i);
const text=(p,i)=>row(p,i).locator('.gb-text');
async function quote(p,locator){
  const selected=await locator.evaluate(el=>{
    const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);el.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));return el.textContent;
  });
  assert(await button(p,'问制作组').isVisible());await click(p,'引用到对话');
  assert((await p.locator('#chat textarea').inputValue()).includes(selected));await click(p,'关闭对话');
}
async function editor(p,{width}){
  assert.equal(await p.locator('.gb-side').isVisible(),width>=1600);
  assert.equal(await p.locator('.gb-nav .chapter-scenes button').count(),3);
  assert.equal(await p.locator('.gb-scene').count(),await p.getByRole('button',{name:'讨论这一场'}).count());
  await click(p,'讨论这一场');assert((await p.locator('#chat .context').innerText()).includes('渡船靠岸'));await click(p,'关闭对话');
  await click(p,'查看原文');route(p,'bible-source');assert(await p.locator('.gb-highlight').isVisible());await p.keyboard.press('Escape');route(p,'script');
  await row(p,0).locator('.gb-speaker').click();await p.locator('.gb-menu').getByText('沈默').click();assert.equal(await row(p,0).locator('.gb-speaker').innerText(),'沈默');
  await text(p,1).press('@');await p.locator('.gb-menu').getByText('顾潮').click();assert.equal(await row(p,1).locator('.gb-speaker').innerText(),'顾潮');
  await p.keyboard.press('Control+z');assert.equal(await row(p,1).locator('.gb-speaker').count(),0);
  await row(p,0).hover();await row(p,0).getByLabel('插入行').click();await p.locator('.gb-menu').getByText('动作').click();
  await click(p,'插入指令');assert.equal(await row(p,1).locator('[contenteditable]').count(),0);await p.keyboard.press('Control+z');
  await row(p,0).hover();await row(p,0).getByLabel('插入行').click();await p.locator('.gb-menu').getByText('旁白').click();await text(p,1).fill('轻轻提起马灯。');
  await text(p,1).press('Control+d');assert.equal(await text(p,2).innerText(),'轻轻提起马灯。');
  await text(p,1).click();await text(p,2).click({modifiers:['Shift']});assert.equal(await p.locator('.gb-picked').count(),2);
  await click(p,'删除');await p.keyboard.press('Control+z');assert.equal(await text(p,2).innerText(),'轻轻提起马灯。');
  await row(p,0).hover();await row(p,0).locator('.gb-grip').dragTo(row(p,1));assert.equal(await text(p,0).innerText(),'轻轻提起马灯。');
  await p.locator('.gb-nav .chapter-row').nth(1).click();await p.locator('.gb-nav .chapter-row').first().click();assert.equal(await text(p,0).innerText(),'轻轻提起马灯。');
  await quote(p,text(p,0));await p.locator('.gb-nav .chapter-row').first().hover();await click(p,'新增场次');await p.locator('.gb-cut button').first().click();await p.locator('.gb-from button').nth(1).click();await click(p,'创建场次');assert.equal(await p.locator('.gb-scene').count(),4);
  await click(p,'应用修改');route(p,'script-apply');assert.equal(await button(p,'先让当前工作跑完').count(),0);await click(p,'确认应用');route(p,'script');
  assert(await p.evaluate(()=>currentWork().chapters[0].scriptScenes.length===4&&currentWork().chapters[0].sceneData.length===3));
}
async function applySetup(p){
  await p.locator('.gb-nav .chapter-row').nth(3).click();
  await text(p,0).fill('退潮了，顾潮把船拖上沙滩，船底留下一道长长的白印。');
  await text(p,1).fill('今年的潮退得格外远。你看，那边是什么？');
  await text(p,2).press('Enter');await text(p,3).fill('是那封信吗？');
  await p.locator('.gb-nav .chapter-scenes button').nth(1).click();
  await p.locator('.gb-scene').nth(1).locator('.gb-text').first().fill('那封信迟了整整二十年，封口却还是干的。');
  await click(p,'应用修改');await click(p,'先让当前工作跑完');
}
async function reader(p,{width}){
  await p.keyboard.press('Control+f');assert(await p.locator('.search.open input').isVisible());
  assert.deepEqual(await inspect(p,'source-search',width),[]);
  await p.locator('.search input').fill('蓝墨水');await p.locator('.gb-tree .chapter-row').first().click();assert((await p.locator('.gb-highlight').innerText()).includes('蓝墨水'));
  const box=await p.locator('.gb-highlight').boundingBox();
  await p.mouse.move(box.x+2,box.y+15);await p.mouse.down();await p.mouse.move(box.x+222,box.y+15,{steps:5});await p.mouse.up();
  const excerpt=await p.evaluate(()=>getSelection().toString());assert(excerpt.includes('旅人'));
  await click(p,'问制作组');assert((await p.locator('#chat textarea').inputValue()).includes(excerpt));await click(p,'关闭对话');
  await quote(p,p.locator('.gb-highlight'));await p.keyboard.press('Control+k');await p.keyboard.press('Escape');assert.equal(await p.locator('.search.open').count(),0);
  await p.locator('.gb-tree summary').nth(1).click();await p.locator('.gb-tree details').nth(1).locator('button').first().click();assert((await p.locator('.gb-prose h2').innerText()).includes('潮汐表'));
}
async function rename(p){await click(p,'改名');await p.locator('.gb-name').fill('雾里来客');await p.locator('.gb-name').press('Enter')}
async function outline(p){
  await p.locator('.gb-outline .chapter-row').nth(1).click();await click(p,'卷设置');await click(p,'从本章拆卷');
  assert.equal(await p.locator('.gb-outline .chapter-nav').count(),6);
  await p.locator('.gb-outline .chapter-row').first().click();await click(p,'卷设置');await click(p,'合并下卷');
  await click(p,'卷设置');await p.getByLabel('卷名').fill('海风卷');await p.getByLabel('卷名').press('Tab');
  await click(p,'末章移至下卷');await click(p,'整理建议');await click(p,'恢复原始划分');
  assert.equal(await p.locator('.gb-outline .chapter-nav').count(),5);assert((await p.locator('.gb-outline h3').first().innerText()).includes('灯塔卷'));
  await click(p,'批量选择');await click(p,'选择其他卷');await p.locator('.gb-outline-body .card .row').last().click();await click(p,'不参与改编');
  await rename(p);assert((await p.locator('.gb-outline .selected').first().innerText()).includes('雾里来客'));
  await click(p,'拆分');await click(p,'从第 4 段拆分');assert.equal(await p.locator('.gb-outline .chapter-row').count(),36);
  await click(p,'上移');await click(p,'下移');await p.locator('.gb-outline .chapter-row').first().click();await click(p,'与下章合并');assert.equal(await p.locator('.gb-outline .chapter-row').count(),35);
  assert.equal(await p.locator('.gb-outline').getByRole('button',{name:'查看原文'}).count(),0);
  const entry=p.locator('.gb-outline .chapter-row').first(),handle=p.locator('.gb-outline .gb-grip').first();
  await p.mouse.move(10,10);assert.equal(await handle.evaluate(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true})),false);await entry.hover();assert(await handle.isVisible());
  await click(p,'查看原文');route(p,'bible-source');assert.equal(await button(p,'返回').count(),0);await p.keyboard.press('Escape');route(p,'review-outline');
  await click(p,'退回修改');await p.locator('.gb-note textarea').fill('请检查分章。');await click(p,'取消');await click(p,'确认目录');route(p,'review-illustrations');
  assert.equal(await p.evaluate(()=>volumes[0].chapters[0].name),'雾里来客');
  assert(await p.evaluate(()=>volumes.at(-1).chapters.every(c=>c.referenceOnly)));
}
async function gallery(p,{width}){
  assert.deepEqual(await inspect(p,'gallery-fit',width,true),[]);
  assert(await p.locator('.gb-thumb img').evaluateAll(images=>images.every(i=>i.height===135&&Math.abs(i.width-i.height*i.naturalWidth/i.naturalHeight)<1)));
  await p.locator('.gb-frame').first().hover();await click(p,'查看渡船靠岸');assert.equal(await p.locator('.gb-art-detail h3').innerText(),'渡船靠岸');
  assert((await p.locator('.gb-art-detail').innerText()).includes('剧情插图'));
  assert.deepEqual(await inspect(p,'gallery-preview',width),[]);
  if(width<1750)await click(p,'收起详情');
  assert(!(await p.locator('main').innerText()).includes('查看原文'));
  const first=p.locator('.gb-thumb').first();await first.click();assert.equal(await first.getAttribute('aria-pressed'),'false');
  assert(await first.locator('.gb-dropped').isVisible());assert.equal(await first.locator('img').evaluate(i=>getComputedStyle(i).opacity),'0.45');
  assert((await p.locator('.gb-illustrations>.line').innerText()).includes('排除 2 张'));await first.click();assert.equal(await first.getAttribute('aria-pressed'),'true');
  await click(p,'全选');assert.equal(await p.locator('.gb-dropped').count(),0);await click(p,'取消全选');assert.equal(await p.locator('.gb-dropped').count(),await p.locator('.gb-thumb').count());await click(p,'全选');
  const chooser=p.waitForEvent('filechooser');await click(p,'上传参考图');await (await chooser).setFiles(new URL('./prototype-v4-assets/face-awu.webp',import.meta.url).pathname);
  await p.locator('.gb-uploads').getByRole('tab',{name:'人物'}).click();
  if(width===1440){await click(p,'确认取舍');route(p,'review-visual');assert.equal(await p.evaluate(()=>currentWork().extraReferences[0].category),'character');return}
  await click(p,'退回修改');await p.locator('.gb-note textarea').fill('请核对人物稿。');await click(p,'提交意见');route(p,'studio');
  assert.equal(await p.evaluate(()=>currentWork().workflow.activities.at(-1).note),'请核对人物稿。');
  assert((await p.locator('#chat .mine').last().innerText()).includes('请核对人物稿。'));await p.keyboard.press('Escape');
  await p.locator('.flow-rail').getByText('插图').click();route(p,'revisit-illustrations');await first.click();assert((await p.locator('.gb-impact').innerText()).includes('涉及图片'));await click(p,'应用修改');route(p,'studio');
}
async function importedOutline(p){
  const importId=await p.evaluate(()=>{
    const volume=volumes[0],sibling=volume.works[0],seriesId=sibling.seriesId,volumeId=volume.volumeId;
    const w=makeWork({name:'码头笔记',seriesId,volumeId,sourceLanguage:'中文',creationSettings:{workflowPreset:workflowPlans()[0].name,language:'英语'},
      chapters:[{name:'初到',sourceParagraphs:['抵达北岸。','一只白鸟停在护栏上。','潮水退了。']}]});
    const id=w.chapters[0].chapterId;
    w.illustrations=[{illustrationId:uid(),title:'北岸白鸟',image:'harbor-pier',category:'location',note:'',keep:true,chapterId:id,originalChapterId:id,paragraph:2,originalParagraph:2,paragraphId:id+':p2'}];
    w.importReport={importId:uid(),volumeIds:[volumeId],workIds:[w.workId],files:[],confirmed:false};
    const suffix=makeWork({name:'卷末记',volumeId,seriesId,chapters:[{name:'结语',sourceParagraphs:['结束。']}]});
    volume.works.push(w,suffix);productionQueue.push(w);activateWork(w);advanceCreation(w,'import');
    return id;
  });
  route(p,'review-outline');assert.equal(await p.locator('.gb-outline .chapter-row').count(),1);
  await click(p,'拆分');await click(p,'从第 2 段拆分');await click(p,'卷设置');await click(p,'从本章拆卷');await click(p,'确认目录');
  route(p,'review-visual');
  await p.evaluate(()=>{
    const part=findWork(currentWork().importReport.workIds[1]);openItem(creationItem(part));
  });
  route(p,'review-illustrations');assert.equal(await p.locator('.gb-thumb').count(),1);
  assert.deepEqual(await p.evaluate(()=>{
    const w=currentWork(),a=w.illustrations[0],c=w.chapters[0];
    return [w.creationSettings.language,w.sourceLanguage,w.importReport.confirmed,w.importReport.workIds.length,
      volumes[0].works.map(w=>w.name),a.chapterId===c.chapterId,a.paragraph,a.originalParagraph,chapterParagraphs(c)[0].text];
  }),['英语','中文',true,2,['雾港来信','码头笔记','卷末记'],true,1,2,'一只白鸟停在护栏上。']);
  await click(p,'确认取舍');route(p,'review-visual');
  await p.evaluate(id=>citeSource(id,2),importId);
  assert.equal(await p.locator('.gb-highlight').innerText(),'一只白鸟停在护栏上。');
  assert.equal(await p.locator('.gb-prose figure').count(),1);
}
await captureScreens([
  {name:'script',verify:editor},
  {name:'script-apply',route:'script',setup:applySetup,fit:true,async verify(p){await click(p,'中止旧工作按新依据重来');await click(p,'确认应用');route(p,'script');assert((await text(p,0).innerText()).includes('退潮了'));assert(await button(p,'应用修改').isDisabled())}},
  {name:'bible-source',verify:reader},
  {name:'review-outline',verify:outline},
  {name:'revisit-outline',route:'studio',async setup(p){await p.locator('.flow-rail').getByText('目录').click();route(p,'revisit-outline');await rename(p)},async verify(p){assert((await p.locator('.gb-impact').innerText()).includes('不重写剧本'));await click(p,'不参与改编');assert((await p.locator('.gb-impact').innerText()).includes('已交付'));await click(p,'应用修改');assert(await p.evaluate(()=>currentWork().chapters[0].referenceOnly));route(p,'studio')}},
  {name:'review-illustrations',verify:gallery},
  {name:'script-inspector',route:'script',async setup(p){
    await text(p,0).click();await row(p,0).getByLabel('句子设置').click();await p.getByRole('tab',{name:'内心独白'}).click();
    await p.getByLabel('显示名').fill('摆渡人');await p.getByLabel('显示名').press('Tab');await click(p,'强调');
  },async verify(p){
    await p.evaluate(()=>{currentWork().customMarks={轻声:{css:'font-style: italic; position: fixed;',perChar:true}};render()});
    await click(p,'轻声');await click(p,'加粗');
    await p.getByLabel('读音').fill('雾');await click(p,'注音');await click(p,'变速 ×0.6');await click(p,'停顿 0.4 秒');
    await click(p,'选择表情');await click(p,'惊讶');await click(p,'插入指令');assert((await row(p,0).innerText()).includes('惊讶'));
    await text(p,1).click();await click(p,'预览');assert((await p.locator('.gb-dialog').innerText()).includes('摆渡人'));await click(p,'暂停');await click(p,'继续');await click(p,'停止预览');
    await click(p,'应用修改');await click(p,'确认应用');
    const published=await p.evaluate(()=>{
      const c=currentWork().chapters[0],sc=c.sceneData[0],l=sc.lines.find(x=>!x.directive);
      state.playFrom={chapterId:c.chapterId,sceneId:sc.sceneId,lineId:l.lineId};
      go('player');return [l.alias,l.type,l.marks?.map(m=>m.name),sc.lines[0].assetId];
    });
    assert.deepEqual(published,['摆渡人','内心独白',['em','轻声','b','ruby','speed','wait'],'awu:surprise']);
    assert.equal(await p.locator('.pl-name').innerText(),'摆渡人');
    assert.equal(await p.locator('.pl-say ruby rt').textContent(),'雾');
    assert(await p.locator('.pl-say .gb-b').count()>1);
    assert.deepEqual(await p.locator('.pl-say .gb-b').first().evaluate(el=>[el.style.fontStyle,el.style.position]),['italic','']);
  }},
  {name:'script-source',route:'script',async setup(p){await click(p,'原文对照')},async verify(p){
    await click(p,'末段归下场');assert((await p.locator('.gb-facing').innerText()).includes('1–9'));
    await click(p,'按原文改写');await click(p,'停止生成');await click(p,'重写本场');
    const edits=p.locator('.gb-review-pair');await edits.first().waitFor();const before=await edits.count();assert(before>1);await edits.last().click();await click(p,'采用勾选');assert.equal(await edits.count(),1);
  }},
  {name:'revisit-exclusion',route:'revisit-outline',async setup(p){await click(p,'不参与改编')},async verify(p){
    await p.locator('.gb-outline .chapter-row').nth(4).click();await click(p,'不参与改编');await click(p,'应用修改');
    assert.deepEqual(await p.evaluate(()=>{
      const w=currentWork(),ids=new Set(w.chapters.filter(c=>!included(c)).map(c=>c.chapterId));
      return [chapterProgress(w),w.chapters[0].referenceOnly,w.chapters[4].referenceOnly,pending().some(i=>ids.has(i.chapterId)),w.workflow.activities.some(a=>ids.has(a.chapterId))];
    }),[{published:2,total:10},true,true,false,false]);
  }},
  {name:'script-preview',route:'script',async setup(p){await text(p,2).click();await click(p,'预览');await click(p,'暂停')},async verify(p){
    assert((await p.locator('.gb-dialog').innerText()).includes('灯塔还亮着吗'));await click(p,'停止预览');
    const id=await p.evaluate(()=>currentWork().chapters[0].sceneData[0].lines[0].lineId);
    await text(p,0).fill('夜深了，别往雾里走。');await click(p,'应用修改');await click(p,'确认应用');
    assert.deepEqual(await p.evaluate(()=>{const l=currentWork().chapters[0].sceneData[0].lines[0];return [l.lineId,l.t]}),[id,'夜深了，别往雾里走。']);
  }},
  {name:'outline-bulk',route:'review-outline',async setup(p){await click(p,'批量选择');await click(p,'全选本卷')},async verify(p,{width,theme}){
    await click(p,'不参与改编');await click(p,'卷设置');await click(p,'整卷参与改编');
    await p.locator('.gb-outline .chapter-row').nth(1).click();await click(p,'卷设置');await click(p,'从本章拆卷');
    await click(p,'确认目录');route(p,'review-illustrations');
    assert(await p.evaluate(()=>volumes[1].works[0].chapters.every(c=>c.workId===volumes[1].works[0].workId&&c.volumeId===volumes[1].volumeId)));
    await p.evaluate(()=>window.citeSource(0,1,2));assert((await p.locator('.gb-prose h2').innerText()).includes('潮声书店'));assert.equal(await p.locator('.gb-highlight').getAttribute('data-para'),'2');
    if(width===1280&&theme==='light')await importedOutline(p);
  }}
]);
