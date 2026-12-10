import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const profiles=[
 {name:'phone',viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true},
 {name:'tablet-portrait',viewport:{width:820,height:1180},deviceScaleFactor:2,isMobile:true,hasTouch:true},
 {name:'tablet-landscape',viewport:{width:1180,height:820},deviceScaleFactor:2,isMobile:true,hasTouch:true},
 {name:'desktop',viewport:{width:1440,height:900},deviceScaleFactor:1}
];
const out='manual-gallery-artifacts';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
const dot=page=>page.locator('.jw-projects-stage__dots button').evaluateAll(nodes=>nodes.findIndex(n=>n.classList.contains('is-selected')));
const snapshot=page=>page.evaluate(()=>{
 const rect=el=>{if(!el)return null;const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom}};
 return {headCanvas:rect(document.querySelector('.jw-new-home__head-canvas')),indicator:rect(document.querySelector('.jw-projects-stage__controls')),cards:[...document.querySelectorAll('.jw-projects-stage__card')].filter(e=>e.style.visibility!=='hidden'&&Number(e.style.opacity)>.5).map(e=>({art:e.dataset.artwork,rect:rect(e)})),scrollY:window.scrollY};
});
try{
 for(const {name,...options} of profiles) for(const [version,url] of [['baseline','http://127.0.0.1:4173'],['candidate','http://127.0.0.1:4174']]){
  const context=await browser.newContext(options);
  const page=await context.newPage();
  const cdp=await context.newCDPSession(page);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await cdp.send('Performance.enable');
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForSelector('.jw-new-home__head-canvas.is-ready',{state:'attached',timeout:120000});
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('header a[href="#work"]').click();
  await page.waitForSelector('.jw-projects-stage[data-gallery-interactive="true"]',{timeout:120000});
  await page.waitForTimeout(1000);
  const geometry=await snapshot(page);
  await page.screenshot({path:out+'/'+name+'-'+version+'-gallery.png'});
  const gestures=[];
  for(const direction of [1,-1,1,-1]){
   const initial=await dot(page);assert.ok(initial>=0);
   const total=await page.locator('.jw-projects-stage__dots button').count();
   const expected=(initial+direction+total)%total;
   const width=options.viewport.width,height=options.viewport.height;
   const x=width*(direction>0?.68:.32),y=height*.58,delta=-direction*width*.36;
   const before=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
   await page.evaluate(()=>{window.__manualFrames=[];window.__manualActive=true;let previous=performance.now();const tick=t=>{if(!window.__manualActive)return;window.__manualFrames.push(t-previous);previous=t;requestAnimationFrame(tick)};requestAnimationFrame(tick)});
   const start=Date.now();
   if(options.hasTouch){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let i=1;i<=12;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+delta*i/12,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }else{
    await page.mouse.move(x,y);await page.mouse.down();
    await page.mouse.move(x+delta,y,{steps:12});await page.mouse.up();
   }
   await page.waitForFunction(expected=>document.querySelectorAll('.jw-projects-stage__dots button')[expected]?.classList.contains('is-selected'),expected,{timeout:15000});
   const selectionMs=Date.now()-start;
   await page.waitForTimeout(1000);
   const frames=await page.evaluate(()=>{window.__manualActive=false;return window.__manualFrames.sort((a,b)=>a-b)});
   const after=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
   assert.equal(await dot(page),expected,'one card per gesture');
   assert.ok(Math.abs((await page.evaluate(()=>scrollY))-geometry.scrollY)<3,'horizontal gesture must not shift vertical section');
   gestures.push({direction,selectionMs,p95Ms:frames[Math.floor(frames.length*.95)],samples:frames.length,TaskDuration:after.TaskDuration-before.TaskDuration,ScriptDuration:after.ScriptDuration-before.ScriptDuration});
  }
  await page.locator('header a[href="#about"]').click();
  await page.waitForTimeout(2200);
  await page.screenshot({path:out+'/'+name+'-'+version+'-about.png'});
  results.push({name,version,geometry,gestures,about:await snapshot(page),errors});
  writeFileSync(out+'/results.json',JSON.stringify(results,null,2));
  console.log('GESTURE_PROFILE',name,version,JSON.stringify(gestures));
  assert.deepEqual(errors,[]);
  await context.close();
 }
}finally{await browser.close()}
console.log('MANUAL_COMPARISON_COMPLETE',results.length,'software-rendered Chromium sessions; screenshots require visual inspection');
