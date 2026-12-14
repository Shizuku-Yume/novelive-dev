import assert from 'node:assert/strict';
import {captureScreens,inspect} from './prototype-v8/shots-lib.mjs';
const click=(p,label)=>p.locator('main').getByText(label,{exact:true}).first().click();
const nav=(p,name)=>p.locator('.d-nav').getByText(name,{exact:true}).click();
const check=async p=>assert.deepEqual(await inspect(p,'interaction',p.viewportSize().width,false),[]);
const sw=(p,name)=>p.getByRole('switch',{name,exact:true});
const tab=(p,name)=>p.locator('main').getByRole('tab',{name,exact:true});
const field=(p,label)=>p.locator(`[data-field="${label}"]`);
const verifySettings=async p=>{
  await p.keyboard.press('Control+k');await p.locator('.search input').fill('提示音');await p.locator('.d-hits button').click();
  assert.equal(await p.locator('.d-found').count(),1);await sw(p,'提示音').click();await nav(p,'游玩');await nav(p,'通用');
  assert.equal(await sw(p,'提示音').getAttribute('aria-checked'),'true');await click(p,'放弃更改');assert.equal(await sw(p,'提示音').getAttribute('aria-checked'),'false');
  await sw(p,'提示音').click();await click(p,'保存');assert(await p.locator('.d-save').isDisabled());
  await nav(p,'模型与供应商');await click(p,'测试连接');assert.equal(await p.locator('.d-tested').textContent(),'配置格式检查通过，未测试连接');
  await nav(p,'编剧预设');assert.equal(await p.evaluate(()=>location.hash),'#writer-preset');await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>location.hash),'#settings-models');
};
const verifyRole=async p=>{
  assert(!await p.locator('details').evaluate(el=>el.open));await p.locator('main summary').click();assert(await p.locator('main details p').isVisible());
  await p.getByLabel('追加要求').fill('保留语气。');await sw(p,'读取原文').click();await nav(p,'制作流程');assert.match(await p.locator('.d-issue').innerText(),/无法交付剧本/);await click(p,'开启工具');assert.equal(await p.locator('.d-issue').count(),0);
  await sw(p,'剧本').click();await nav(p,'编剧');assert.equal(await sw(p,'剧本').getAttribute('aria-checked'),'false');assert.equal(await p.getByLabel('追加要求').inputValue(),'保留语气。');
};
const verifyPlan=async p=>{
  const controls=await p.locator('.d-step:not(.muted)').evaluateAll(rows=>rows.map(row=>[...row.querySelectorAll('select,input,.tabs')].map(el=>{const r=el.getBoundingClientRect();return [r.height,r.top]})));
  assert.equal(controls.length,5);for(const row of controls)assert(row.every(([h,y])=>h===36&&Math.abs(y-row[0][1])<1));
  await p.getByLabel('审稿总轮数').fill('5');assert.equal(await p.getByLabel('返修次数').inputValue(),'4');assert.equal(await p.locator('.d-step').getByText('占位').count(),1);
  await click(p,'全自动');assert.equal(await sw(p,'首章').getAttribute('aria-checked'),'false');await click(p,'精修');assert.equal(await sw(p,'章末复核').getAttribute('aria-checked'),'true');
  await p.getByLabel('调整审稿顺序').press('ArrowDown');assert.match(await p.locator('.d-step').nth(2).innerText(),/演出/);
  await p.getByLabel('调整监修顺序').press('ArrowUp');assert.match(await p.locator('#toast').innerText(),/出图/);
  await click(p,'自定义检查');await p.getByLabel('检查要求').fill('检查称呼');await p.getByLabel('执行职务').selectOption({label:'资料员'});await check(p);
  await click(p,'另存为预设');await p.getByLabel('流程名称').fill('审校');await click(p,'另存');await click(p,'保存');assert(await p.locator('.d-save').isDisabled());
  await click(p,'默认');await sw(p,'目录').click();await click(p,'保存');
  const plans=await p.evaluate(()=>{
    const w={workId:'unopened',creationSettings:{workflowPreset:'全自动'}};
    return {names:workflowPlans().map(p=>p.name),active:creationDefaults().workflowPreset,global:workPlan({workId:'following'}),imported:workPlan(w),custom:workPlan({workId:'named',creationSettings:{workflowPreset:'审校'}})};
  });
  assert(plans.names.includes('审校'));assert.equal(plans.active,'自定义');assert.equal(plans.global.gate0,false);assert.equal(plans.imported.gate4,false);assert.equal(plans.custom.order.length,6);
};
const verifyWriter=async p=>{
  const result=p.locator('.d-result');assert.doesNotMatch(await result.innerText(),/替换前|替换后/);assert.match(await result.innerText(),/……/);await click(p,'备料');assert.doesNotMatch(await result.innerText(),/替换前|替换后/);assert.equal(await p.locator('.d-manager [role=switch]').count(),7);await sw(p,'相邻章节衔接').click();await click(p,'落笔');
  await p.locator('.d-block').first().locator('.d-grip').dragTo(p.locator('.d-block').nth(2));assert.equal(await p.locator('.d-block').nth(2).locator('b').textContent(),'改编原则');
  await p.getByLabel('提示内容').fill('用短句。');await click(p,'指定深度');await p.getByLabel('注入深度').fill('3');await p.getByLabel('温度滑杆').press('ArrowRight');await p.getByLabel('核采样',{exact:true}).fill('');await click(p,'正则');await click(p,'完整剧本');await p.getByLabel('匹配',{exact:true}).first().fill('[');await click(p,'试写');assert.match(await p.locator('.d-result').innerText(),/第 1 条.*有误/);await p.getByLabel('匹配',{exact:true}).first().fill('。{2,}');
  await click(p,'新建');await p.getByLabel('预设名称').fill('新文风');await click(p,'添加提示块');await check(p);
  const [file]=await Promise.all([p.waitForEvent('download'),click(p,'导出')]);await p.locator('.d-import').setInputFiles(await file.path());await p.locator('.d-presets .row').nth(5).waitFor();assert.equal(await p.locator('.d-name').inputValue(),'新文风');
  await click(p,'设为默认');await p.getByLabel('复制预设').click();await p.getByLabel('删除预设').click();assert.match(await p.locator('.d-presets').innerText(),/默认/);
  await click(p,'保存');assert(await p.locator('.d-save').isDisabled());
};
const verifyWork=async p=>{
  const r=field(p,'目标语言');assert.equal(await r.locator('select').count(),0);await r.getByText('本作自定').click();await r.locator('select').selectOption({label:'日语'});await click(p,'保存');await r.getByText(/跟随全局/).click();assert.equal(await r.locator('select').count(),0);await click(p,'放弃更改');assert.equal(await r.locator('select').inputValue(),'日语');
  assert(await r.evaluate(el=>{const [source,control]=el.querySelector('.d-source').children;return source.offsetTop===control.offsetTop&&source.offsetLeft<control.offsetLeft}));
  assert.equal(await p.evaluate(()=>currentWork().creationSettings.language),'日语');
  await nav(p,'编剧');await field(p,'读取原文').getByText('本作自定').click();await sw(p,'读取原文').click();await check(p);await nav(p,'制作流程');assert.match(await p.locator('.d-issue').innerText(),/无法交付剧本/);
  await click(p,'自定义检查');await p.getByLabel('检查要求').fill('核对称呼');await check(p);await field(p,'自定义检查').getByText(/跟随全局/).click();assert.equal(await p.getByLabel('检查要求').count(),0);
};
const verifyUsage=async p=>{
  assert.equal(await p.locator('.d-kpis button').count(),5);assert.equal(await p.locator('.d-chart').evaluate(el=>el.offsetHeight),300);assert.equal(await p.locator('.d-bar').first().locator('span').evaluateAll(els=>new Set(els.map(el=>getComputedStyle(el).backgroundColor)).size),6);
  await p.locator('.d-bar').first().locator('span').first().hover();assert.match(await p.locator('.d-readout').innerText(),/合计/);
  await tab(p,'近 7 天').click();await p.locator('.d-detail button').first().click();assert.equal(await tab(p,'章节').getAttribute('aria-selected'),'true');assert.equal(await p.locator('.d-bar').count(),7);
  await tab(p,'职务').click();await click(p,'全部作品');await tab(p,'模型').click();await p.locator('.d-kpis button').last().click();await tab(p,'近 30 天').click();await check(p);
  await tab(p,'自定义').click();await p.getByLabel('开始日期').fill('2026-11-23');await tab(p,'按月').click();assert.equal(await p.locator('.d-bar').count(),2);
  await p.getByLabel('筛选用量').click();await p.getByLabel('筛选作品').selectOption({label:'雾港来信'});await p.getByLabel('筛选模型').selectOption({label:'gpt-image-1'});await check(p);
};
const modalButton=(p,name)=>p.getByRole('dialog').getByRole('button',{name,exact:true});
const modelChoice=(p,slot,label)=>p.getByRole('combobox',{name:slot,exact:true}).selectOption({label});
const verifyProviders=async p=>{
  const card=p.locator('.d-provider-card').first();
  const address=card.getByLabel('接口地址');await address.fill('无效');await click(p,'测试连接');assert.match(await p.locator('.d-tested').textContent(),/无效/);
  await click(p,'还原');assert.equal(await address.inputValue(),'https://api.openai.com/v1');await card.getByLabel('供应商名称').fill('工作室');await click(p,'保存');assert.match(await p.locator('.d-provider-split nav').innerText(),/工作室/);
  await click(p,'手动添加模型');const d=p.getByRole('dialog');await d.getByLabel('模型 ID').fill('gpt-4o-mini');await d.getByLabel('上下文长度').fill('8192');await modalButton(p,'添加').click();
  const model=p.locator('.d-model-row').last();assert.match(await model.innerText(),/8192/);await click(p,'补全信息');assert.match(await model.innerText(),/12.8 万/);
  await model.getByLabel('编辑模型').click();await d.getByLabel('显示名').fill('GPT-4o mini');await modalButton(p,'保存').click();assert.match(await model.innerText(),/GPT-4o mini/);
  await model.getByText('测试').click();assert.match(await model.innerText(),/未测试连接/);await model.getByLabel('移除模型').click();assert.equal(await p.locator('.d-model-row').count(),3);
  await address.fill('https://nonexistent.invalid');await click(p,'测试连接');assert.match(await p.locator('.d-tested').last().innerText(),/未测试连接/);
  await click(p,'从接口获取');assert.match(await d.innerText(),/没有离线示例/);assert(await modalButton(p,'添加所选').isDisabled());await p.keyboard.press('Escape');
  await click(p,'DeepSeek');assert.match(await p.locator('.d-model-list').innerText(),/上下文未知 · 请在编辑中填写/);
  await click(p,'Anthropic');await click(p,'测试连接');assert.match(await p.locator('.d-tested').innerText(),/未填写 API Key/);
};
const verifyEmpty=async p=>{
  assert.equal(await p.locator('.d-notice span').first().textContent(),'配好模型后回到新建作品');
  await click(p,'添加供应商');const d=p.getByRole('dialog');await d.getByLabel('供应商名称').fill('本地网关');await d.getByLabel('接口地址').fill('http://localhost:8317/v1');await d.getByLabel('API Key').fill('仅作演示');await modalButton(p,'添加').click();
  assert.equal(await p.getByLabel('API Key').inputValue(),'••••');await click(p,'从接口获取');await d.getByText('gpt-4o',{exact:true}).click();await d.getByText('gpt-image-1-mini',{exact:true}).click();await modalButton(p,'添加所选').click();
  await tab(p,'角色模型').click();for(const slot of ['快速模型','主模型','写作模型','视觉模型','图片模型'])await modelChoice(p,slot,'本地网关 · '+(slot==='图片模型'?'GPT Image 1 mini':'GPT-4o'));
  await click(p,'保存');await click(p,'返回新建作品');assert.equal(await p.evaluate(()=>location.hash),'#import');
};
const openFetch=async p=>{
  await click(p,'从接口获取');const d=p.getByRole('dialog',{name:'示例目录（离线）'});await d.getByText('gpt-4.1-nano',{exact:true}).click();await d.getByText('gpt-4o',{exact:true}).click();await p.mouse.move(0,0);
};
const verifyFetch=async p=>{
  await p.getByLabel('搜索模型').fill('nano');assert.equal(await p.locator('.d-fetch .row').count(),1);await modalButton(p,'添加所选').click();assert.equal(await p.locator('.d-model-row').count(),5);
  await click(p,'从接口获取');await p.keyboard.press('Escape');assert.equal(await p.getByRole('dialog').count(),0);assert.equal(await p.evaluate(()=>location.hash),'#settings-models');
};
const verifySlots=async p=>{
  assert.match(await p.locator('.d-slot .danger').innerText(),/识图/);await modelChoice(p,'视觉模型','OpenAI · GPT-4.1');await modelChoice(p,'图片模型','DeepSeek · DeepSeek Chat');assert.match(await p.locator('.d-slot .danger').innerText(),/图片模型/);
  await modelChoice(p,'图片模型','OpenAI · GPT Image 1');await modelChoice(p,'快速模型','DeepSeek · DeepSeek Chat');await click(p,'保存');await p.locator('.d-slot').first().getByText('测试').click();assert.match(await p.locator('.d-tested').innerText(),/未测试连接/);
  await modelChoice(p,'视觉模型','未分配');await click(p,'保存');await nav(p,'美术监修');assert.match(await field(p,'模型绑定').innerText(),/回退到主模型/);
  await modelChoice(p,'模型绑定','快速模型');await click(p,'保存');assert.equal(await p.evaluate(()=>state.configured),false);assert.match(await field(p,'模型绑定').innerText(),/需要支持识图/);
  await modelChoice(p,'模型绑定','视觉模型');await click(p,'保存');assert.equal(await p.evaluate(()=>state.configured),true);
};
const verifyPainter=async p=>{
  await modelChoice(p,'差分快速模型','DeepSeek · DeepSeek Chat');await click(p,'保存');await nav(p,'编剧');await nav(p,'画师');assert.match(await field(p,'差分快速模型').innerText(),/deepseek-chat/);
  await modelChoice(p,'模型绑定','视觉模型');await click(p,'放弃更改');assert.match(await field(p,'模型绑定').innerText(),/gpt-4.1-mini/);
};
await captureScreens([
  {name:'settings',fit:true,verify:verifySettings},
  {name:'settings-advanced',route:'settings',setup:p=>nav(p,'制作高级'),fit:true,verify:async p=>{await p.getByLabel('文本并发').fill('8');await click(p,'两次');await click(p,'保存');await nav(p,'创作默认');await click(p,'精简');await click(p,'4K');await click(p,'保存');assert.equal(await p.evaluate(()=>creationDefaults().adaptation),'精简');assert.equal(await p.evaluate(()=>creationDefaults().outputResolution),'4K')}},
  {name:'settings-playback',route:'settings',setup:p=>nav(p,'游玩'),fit:true,verify:async p=>{
    await click(p,'浅色纸笺');await p.evaluate(()=>state.playerDefaults.fontSize=48);await click(p,'保存');assert.equal(await p.evaluate(()=>state.playerDefaults.dialogueStyle),'paper');
    await nav(p,'通用');await sw(p,'提示音').click();await click(p,'保存');await nav(p,'游玩');assert.equal(await field(p,'字号').locator('input').inputValue(),'48');assert.equal(await p.evaluate(()=>state.playerDefaults.fontSize),48);
  }},
  {name:'settings-about',route:'settings',setup:async p=>{await nav(p,'关于');await click(p,'查看')},fit:true},
  {name:'settings-providers',route:'settings-models',fit:true,verify:verifyProviders},
  {name:'settings-providers-empty',route:'library-empty',setup:p=>p.evaluate(()=>openModelSetup()),fit:true,verify:verifyEmpty},
  {name:'settings-providers-fetch',route:'settings-models',setup:openFetch,fit:true,verify:verifyFetch},
  {name:'settings-role-models',route:'settings-models',setup:async p=>{await tab(p,'角色模型').click();await modelChoice(p,'视觉模型','DeepSeek · DeepSeek Chat');await p.mouse.move(0,0)},fit:true,verify:verifySlots},
  {name:'settings-role-binding',route:'settings',setup:async p=>{await nav(p,'画师');await modelChoice(p,'模型绑定','OpenAI · GPT-4.1 mini');await p.mouse.move(0,0)},verify:verifyPainter},
  {name:'settings-role',route:'settings',setup:p=>nav(p,'编剧'),verify:verifyRole},
  {name:'settings-workflow',route:'settings',setup:p=>nav(p,'制作流程'),fit:true,verify:verifyPlan},
  {name:'writer-preset',fit:true,setup:async p=>{await click(p,'试写');await p.mouse.move(0,0)},verify:verifyWriter},
  {name:'writer-preset-regex',route:'writer-preset',fit:true,setup:async p=>{await click(p,'正则');await click(p,'试写');await p.mouse.move(0,0)},verify:async p=>{
    assert.match(await p.locator('.d-result p').first().innerText(),/。。/);assert.match(await p.locator('.d-result p').last().innerText(),/……/);
    assert(await p.locator('.d-rule input').evaluateAll(inputs=>inputs.every(input=>input.scrollWidth<=input.clientWidth)));
    await click(p,'添加规则');await p.getByLabel('匹配',{exact:true}).last().fill('渡船');await p.getByLabel('替换',{exact:true}).last().fill('客船');await click(p,'试写');assert.match(await p.locator('.d-result p').last().innerText(),/客船/);
    await p.getByLabel('标志',{exact:true}).first().fill('zz');await click(p,'试写');assert.match(await p.locator('.d-result').innerText(),/标志有误/);await p.getByLabel('标志',{exact:true}).first().fill('g');
    await p.locator('.d-import-rules').setInputFiles({name:'rules.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify([{scriptName:'格式',findRegex:'/船/gi',replaceString:'渡船'}]))});await p.getByLabel('调整格式顺序').press('ArrowUp');
    const reordered=p.locator('.d-rule').nth(3);assert.equal(await reordered.getByLabel('规则名称').inputValue(),'格式');assert.equal(await reordered.getByLabel('标志').inputValue(),'gi');
  }},
  {name:'work-settings',fit:true,verify:verifyWork},
  {name:'work-settings-appearance',route:'work-settings',setup:p=>nav(p,'作品外观'),verify:async p=>{
    const before=await p.evaluate(()=>[currentWork().styleRef,state.styleRef]);await p.locator('.d-style-refs .row').nth(1).click();
    await p.getByLabel('标记名',{exact:true}).fill('强调');await p.getByLabel('标记样式（CSS）').fill('font-weight:bold');await sw(p,'逐字').click();await p.getByLabel('添加标记').click();assert.equal(await sw(p,'强调逐字').getAttribute('aria-checked'),'true');await click(p,'保存');
    assert.deepEqual(await p.evaluate(()=>[currentWork().styleRef,state.styleRef]),before);assert(await p.evaluate(()=>currentWork().workStyleReference?.id&&currentWork().customMarks['强调'].perChar));
  }},
  {name:'work-settings-rules',route:'work-settings',setup:async p=>{await p.evaluate(()=>{state.ruleFromEdit={text:'旁白只写看得见的动作。',chapterId:currentWork().chapters[0].chapterId,source:'第 1 章 · 渡船靠岸'};render()})},verify:async p=>{await click(p,'保存为规则');await click(p,'保存');await click(p,'全作规则');await click(p,'添加规则');await p.getByLabel('规则内容').fill('统一使用原文称呼。');await click(p,'保存规则');await p.getByLabel('删除规则').click();await click(p,'章节规则');assert.match(await p.locator('.d-page').innerText(),/只写看得见的动作/)}},
  {name:'writer-preset-materials',route:'writer-preset',setup:p=>click(p,'备料'),fit:true},
  {name:'usage',verify:verifyUsage}
]);
