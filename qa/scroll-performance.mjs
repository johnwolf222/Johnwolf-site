import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [baseline='http://127.0.0.1:4173',candidate='http://127.0.0.1:4174']=process.argv.slice(2);
const profiles=[
 {name:'phone',viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true},
 {name:'tablet',viewport:{width:820,height:1180},deviceScaleFactor:2,isMobile:true,hasTouch:true},
 {name:'desktop',viewport:{width:1440,height:900},deviceScaleFactor:1},
];
const metrics=['LayoutCount','RecalcStyleCount','LayoutDuration','RecalcStyleDuration','ScriptDuration','TaskDuration'];
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
mkdirSync('scroll-performance-artifacts',{recursive:true});
try {
 for(const {name,...options} of profiles){
  for(const [version,url] of [['baseline',baseline],['candidate',candidate]]){
   const context=await browser.newContext(options);
   const page=await context.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const cdp=await context.newCDPSession(page);
   await cdp.send('Performance.enable');
   await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
   await page.waitForSelector('.jw-new-home__head-canvas.is-ready',{timeout:120000,state:'attached'});
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(900);
   const geometry=await page.evaluate(()=>({
    logos:document.querySelectorAll('.jw-about-logo-counterflow img:not([alt=""])').length,
    head:document.querySelectorAll('.jw-new-home__head-canvas').length,
    sections:['home','work','about','about-capabilities','about-tools','contact'].map(id=>{
     const el=document.getElementById(id);return [id,el?.getBoundingClientRect().height||0];
    })
   }));
   assert.equal(geometry.logos,12);assert.equal(geometry.head,1);
   const regions=[];
   for(const id of ['home','work','about','about-capabilities','about-tools','contact']){
    await page.evaluate(id=>{const el=document.getElementById(id);if(!el)throw Error(id);window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top,behavior:'instant'});},id);
    await page.waitForTimeout(700);
    const before=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
    const frames=await page.evaluate(async()=>{
     const intervals=[];let prev=0;
     const start=window.scrollY,span=window.innerHeight*.55;
     for(let i=0;i<=60;i++){
      await new Promise(resolve=>requestAnimationFrame(t=>{
       if(prev)intervals.push(t-prev);prev=t;
       const step=i<=30?i/30:(60-i)/30;
       window.scrollTo({top:start+span*step,behavior:'instant'});resolve();
      }));
     }
     intervals.sort((a,b)=>a-b);
     return {samples:intervals.length,medianMs:intervals[Math.floor(intervals.length*.5)],p95Ms:intervals[Math.floor(intervals.length*.95)],over33ms:intervals.filter(x=>x>33.4).length,over50ms:intervals.filter(x=>x>50).length,maxMs:intervals.at(-1),start,end:window.scrollY};
    });
    const after=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
    const result={id,...frames,...Object.fromEntries(metrics.map(k=>[k,Number((after[k]-before[k]).toFixed(4))]))};
    regions.push(result);console.log('PROFILE',name,version,JSON.stringify(result));
   }
   results.push({name,version,geometry,regions,errors});
   writeFileSync('scroll-performance-artifacts/results.json',JSON.stringify(results,null,2));
   assert.deepEqual(errors,[]);
   await context.close();
  }
 }
}finally{await browser.close();}
for(const profile of profiles){
 const b=results.find(x=>x.name===profile.name&&x.version==='baseline');
 const c=results.find(x=>x.name===profile.name&&x.version==='candidate');
 assert.deepEqual(c.geometry,b.geometry,'geometry must remain unchanged for '+profile.name);
}
console.log('COMPARISON_COMPLETE',results.length,'browser sessions; software-rendered lab data, not physical-device FPS');
