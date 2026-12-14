// Group scripts: import {captureScreens} from './prototype-v8/shots-lib.mjs';
// await captureScreens(['route', {name:'shot',route:'route',setup:async page=>{},verify:async page=>{},fit:true}]);
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
export const file=new URL('./index.html',import.meta.url);
export const folder=fileURLToPath(new URL('../../evidence/agent-crew/direction-2026-12-12/shots-v8/',import.meta.url));
export const sizes=[[1280,800],[1440,900],[1920,1080]];
export async function ready(page){
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].map(i=>i.decode()));
    await new Promise(requestAnimationFrame);
  });
}
export async function inspect(page,name,width,fit=['asset-error','redraw-candidates','bible'].includes(name)){
  return page.evaluate(({fit,width})=>{
    const issues=[];
    const describe=el=>`${el.tagName}#${el.id}.${el.className} ${el.textContent.trim().slice(0,20)}`;
    if(!document.querySelector('#root').childElementCount)issues.push('empty root');
    for(const el of document.querySelectorAll('body,body *')){
      if(!el.getClientRects().length||el instanceof SVGElement)continue;
      const r=el.getBoundingClientRect();
      if(el.scrollWidth>el.clientWidth+1&&el.clientWidth&&!(el instanceof HTMLInputElement))issues.push(`horizontal overflow ${describe(el)} ${el.scrollWidth}/${el.clientWidth}`);
      if(r.x< -1||r.right>innerWidth+1)issues.push(`outside viewport ${describe(el)}`);
      const pane=el.parentElement.closest('.pane,.sidebar,.standard,.stage,#chat,#notifications');
      if(pane&&r.width>pane.clientWidth+1)issues.push(`wider than pane ${describe(el)}`);
      if(el.tagName==='IMG'){
        const max=getComputedStyle(el).maxHeight;
        if(max==='none'||!max.endsWith('px')||r.height>parseFloat(max)+1)issues.push(`image height ${describe(el)} ${r.height}/${max}`);
      }
    }
    if(fit&&width>=1280)for(const el of document.querySelectorAll('.pane'))if(el.scrollHeight>el.clientHeight+1)issues.push(`vertical overflow ${describe(el)} ${el.scrollHeight}/${el.clientHeight}`);
    return issues;
  },{fit,width});
}
export async function captureScreens(screens,selected=process.argv.slice(2)){
  await mkdir(folder,{recursive:true});
  const errors=[], browser=await chromium.launch();
  let captures=0;
  async function capture(width,height,theme){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'});
    page.setDefaultTimeout(3000);
    let label;
    page.on('pageerror',e=>errors.push(`${label}: ${e.stack||e.message}`));
    page.on('requestfailed',req=>{if(req.failure().errorText!=='net::ERR_ABORTED')errors.push(`${label}: ${req.url()}`)});
    for(const entry of screens){
      const {name,route=name,setup,verify,fit}=typeof entry==='string'?{name:entry}:entry;
      if(selected.length&&!selected.includes(name))continue;
      label=`${name}-${width}-${theme}`;
      try{
        await page.goto(`${file}?shot=1&theme=${theme}&capture=${name}#${route}`);
        await ready(page);
        assert.equal(await page.evaluate(()=>location.hash.slice(1)),route);
        const context={width,height,theme,name,route};
        await setup?.(page,context);
        await ready(page);
        errors.push(...(await inspect(page,name,width,fit)).map(issue=>`${label}: ${issue}`));
        await page.screenshot({path:`${folder}${label}.png`});captures++;
        await verify?.(page,context);
      }catch(e){errors.push(`${label}: ${e.message}`)}
    }
    await page.close();
  }
  try{for(const [w,h] of sizes)await Promise.all(['light','dark'].map(theme=>capture(w,h,theme)))}finally{await browser.close()}
  console.log(`${captures} captures`);
  if(errors.length){console.error([...new Set(errors)].join('\n'));process.exitCode=1}
}
