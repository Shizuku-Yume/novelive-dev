import assert from 'node:assert/strict';
import {captureScreens} from './prototype-v8/shots-lib.mjs';

const player=name=>({
  name,route:name==='review-play'?name:'player',
  async setup(page,context){
    const stage=page.locator('.stage');
    assert(await stage.locator('.pl-name').isVisible(),'opening line should show its speaker');
    context.before=await stage.boundingBox();
    if(name==='player-chat')await page.getByRole('button',{name:'问制作组',exact:true}).click();
  },
  async verify(page,{route,width,height,before}){
    const stage=page.locator('.stage');
      if(route==='player'){
        if(name==='player')await page.getByRole('button',{name:'问制作组',exact:true}).click();
        assert.deepEqual(await stage.boundingBox(),before);
        assert.deepEqual(before,{x:0,y:0,width,height});
        const material=await page.locator('#chat').evaluate(el=>getComputedStyle(el).backgroundColor);
        const left=(await page.locator('#chat').boundingBox()).x;
        for(const selector of ['.pl-tools','.pl-top','.pl-dialog']){
          const hud=await stage.locator(selector).boundingBox();
          if(selector==='.pl-dialog')assert(hud.x+hud.width<=left-24);
          else assert.equal(hud.x+hud.width,left-24);
        }
        assert.deepEqual(await stage.locator('.pl-bg').boundingBox(),before);
        const panel=page.locator('#chat');
        assert((await panel.locator('.composer').boundingBox()).height<=100);
        await panel.getByLabel('展开输入框').click();
        for(let i=0;i<2;i++){
          const box=await panel.boundingBox(),input=await panel.locator('.composer').boundingBox();
          assert(input.height<=box.height/2+1&&input.height>=box.height*.44&&input.y+input.height<=box.y+box.height,'composer must grow inside panel');
          if(!i)await panel.getByLabel('最大化').click();
        }
        assert.equal(await panel.evaluate(el=>getComputedStyle(el).backgroundColor),material);
        const line=await stage.locator('.pl-say').innerText();
        await panel.locator('textarea').fill('把这句台词改短一点');
        await panel.getByLabel('发送',{exact:true}).click();
        assert.equal(await stage.locator('.pl-say').innerText(),line);
        assert(await panel.getByRole('button',{name:'停止',exact:true}).isVisible());
        assert(await page.evaluate(()=>{
          const c=currentChapter(),scenes=structuredClone(c.sceneData);
          scenes[state.scene].lines[0].t='今晚雾大，别往灯塔走。';
          return publishScript(c,scenes);
        }));
        await page.getByText('已更新',{exact:true}).waitFor();
        assert.notEqual(await stage.locator('.pl-say').innerText(),line);
        assert.equal(await panel.locator('.chat-frame p').innerText(),await stage.locator('.pl-say').innerText());
        await page.keyboard.press('Escape');assert(await panel.isHidden());
      }
  }
});
async function verifyTiles(page){
  const ratios=await page.evaluate(()=>[...document.querySelectorAll('.tile.look,.tile.portrait,.tile.expression,.compare-image,.strip-image,.failed-preview img')].filter(el=>el.clientWidth).map(el=>{
    const r=el.getBoundingClientRect();
    const expected=el.matches('img')?el.naturalWidth/el.naturalHeight:el.closest('.portrait,.look,.cast')?3/4:el.closest('.expression')?1:16/9;
    return [r.width,r.height*expected];
  }));
  for(const [actual,expected] of ratios)assert(Math.abs(actual-expected)<1,`tile aspect ${actual} vs ${expected}`);
}
await captureScreens([
  {name:'welcome',verify:async page=>{
    assert.equal(await page.locator('.wl-steps .d').count(),2);
    for(const [i,language] of ['zh-CN','zh-TW','en','ja'].entries()){
      await page.locator('.wl-pick').nth(i).click();
      assert.equal(await page.locator('html').getAttribute('lang'),language);
    }
    await page.locator('.wl-foot .primary').click();
    assert.equal(await page.locator('.wl-steps .d').count(),2);
    await page.locator('.wl-pick').last().click();
    assert.equal(await page.locator('.sidebar .nav.selected').innerText(),'ライブラリ');
  }},
  {name:'welcome-purpose',verify:async page=>{
    await page.locator('.wl-pick').first().click();
    assert.equal(await page.evaluate(()=>location.hash),'#library-empty');
    assert.equal(await page.locator('.first-library .primary').innerText(),'前往模型设置');
  }},
  {name:'library-empty',verify:async page=>{
    assert.equal(await page.locator('.first-crew .avatar').count(),7);
    assert.equal(await page.locator('.first-library .primary').innerText(),'前往模型设置');
  }},
  {name:'library-empty-play',route:'welcome-purpose',setup:page=>page.locator('.wl-pick').last().click(),verify:async page=>{
    assert.equal(await page.locator('.first-library .primary').innerText(),'导入作品包');
    await page.locator('.first-library .primary').click();assert.equal(await page.evaluate(()=>location.hash),'#install');
  }},
  {name:'library-empty-configured',route:'library-empty',setup:page=>page.evaluate(()=>{state.configured=true;render()}),verify:async page=>{
    await page.getByRole('button',{name:'新建作品'}).click();assert.equal(await page.evaluate(()=>location.hash),'#import');
  }},
  'studio',
  {name:'studio-chain',route:'studio',setup:page=>page.locator('.chapter-row').nth(3).click(),verify:async page=>{
    await page.getByText('优先制作',{exact:true}).click();await page.getByText('取消优先',{exact:true}).click();
    await page.getByText('重做本章',{exact:true}).click();await page.getByText('同意重做',{exact:true}).click();
    assert.equal(await page.evaluate(()=>[...receipts.values()].at(-1).status),'approved');
    await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>route),'studio');
  }},
  {name:'studio-preflight',route:'studio',setup:page=>page.locator('.volume').nth(3).click(),verify:async page=>{
    assert.equal(await page.getByText('立即停止',{exact:true}).count(),0);
    await page.getByText('检查配置',{exact:true}).click();
    assert.equal(await page.evaluate(()=>location.hash),'#settings-models');
  }},
  {name:'studio-stopped',route:'studio',setup:page=>page.getByText('立即停止',{exact:true}).click(),verify:async page=>{
    assert(await page.evaluate(()=>currentWork().manualStop&&currentWork().resumeRefs.length&&slotWork()!==currentWork()));
  }},
  {name:'sessions',route:'studio',setup:async page=>{await page.keyboard.press('Control+j');await page.getByLabel('切换会话').click()}},
  {name:'proposal',route:'studio',setup:async page=>{await page.locator('.chapter-row').nth(3).click();await page.getByText('重做本章',{exact:true}).click()}},
  {name:'notifications',route:'studio',setup:page=>page.locator('#bell').click(),verify:async page=>{
    const pop=await page.locator('#notifications').boundingBox(),side=await page.locator('.sidebar').boundingBox();
    assert.equal(pop.x,side.x+side.width+8);assert.equal(pop.y,(await page.locator('#bell').boundingBox()).y);
    assert(await page.locator('.notice-group').count()>0);
    await page.locator('.notice-group .row').filter({hasText:'图出错'}).first().click();assert.equal(await page.evaluate(()=>location.hash),'#asset-error');
    await page.keyboard.press('Escape');
    await page.locator('.flow-rail').getByText('目录',{exact:true}).click();
    await page.locator('.gb-outline .chapter-row').nth(2).click();
    await page.getByText('不参与改编',{exact:true}).click();
    await page.getByText('应用修改',{exact:true}).click();
    assert.match(await page.locator('.sidebar .work').innerText(),/2 \/ 11/);
    await page.locator('#bell').click();
    await page.locator('#notifications details').first().locator('summary').click();
    await page.locator('#notifications .row').filter({hasText:'旧灯塔的门'}).click();
    assert.equal(await page.evaluate(()=>location.hash),'#studio');
    assert.match(await page.locator('#toast').innerText(),/不在可玩目录/);
  }},
  ...['bible','asset-error','redraw-candidates'].map(name=>({name,verify:verifyTiles})),
  ...[['bible-profile','档案'],['bible-appearances','出场'],['bible-relations','关系'],['bible-references','资料']].map(([name,tab])=>({name,route:'bible',setup:page=>page.locator('.detail-tabs').getByRole('tab',{name:tab,exact:true}).click()})),
  {name:'bible-cutoff',route:'bible',setup:async page=>{
    await page.getByLabel('调整浏览范围').click();await page.locator('.people .row').first().click();
  },verify:async page=>{
    await page.locator('.people .nav').first().click();await page.locator('.detail-tabs').getByText('档案',{exact:true}).click();
    assert.equal(await page.locator('.detail-body .conflict').count(),0);
    await page.locator('.people [data-name="灯婆"]').click();assert.equal(await page.locator('.bio').count(),0);
  }},
  {name:'asset-choice',route:'asset-error',setup:page=>page.getByText('挑选候选 · 2',{exact:true}).click(),verify:async page=>{
    await page.getByText('采用这张',{exact:true}).click();assert(await page.evaluate(()=>failures[0].status==='resolved'&&!currentWork().chapters.find(c=>c.chapterId===failures[0].chapterId).publication.missingRefs.length));
  }},
  {name:'asset-retry',route:'asset-error',setup:page=>page.getByText('原样重试',{exact:true}).click(),verify:async page=>{
    assert.equal(await page.evaluate(()=>failures[0].status),'running');
    await page.evaluate(()=>{const f=failures[0];dispatchEvent(new CustomEvent('workflow.assetChanged',{detail:{workId:f.workId,itemId:f.itemId,attemptId:f.attemptId,assetId:f.assetId,status:'failed',reason:'重画未通过'}}))});
    assert.equal(await page.evaluate(()=>failures[0].status),'pending');
  }},
  {name:'redraw-options',route:'redraw-candidates',setup:page=>page.locator('.compare-usage').first().click()},
  ...[['player-chapters','章节选择'],['player-options','游玩设置'],['player-saves','存读档']].map(([name,tool])=>({name,route:'player',setup:async page=>{
    if(tool==='存读档')await page.getByLabel('快速存档',{exact:true}).click();
    await page.getByLabel(tool,{exact:true}).click();
    if(tool==='存读档'){await page.getByText('新存档',{exact:true}).click();await page.locator('#toast').waitFor({state:'hidden'})}
  }})),
  {name:'player-chat-max',route:'player',setup:async page=>{
    await page.getByRole('button',{name:'问制作组',exact:true}).click();await page.locator('#chat').getByLabel('最大化').click();
    const image=await page.locator('.chat-frame .tile').boundingBox();assert.equal(image.width,240);assert.equal(image.height,135);
  }},
  ...['player','player-chat','review-play'].map(player)
]);
