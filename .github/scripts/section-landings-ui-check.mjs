import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {mobileToolLandingTarget} from '../../src/about/tools-soft-snap.js';

await mkdir('section-landing-artifacts',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader']});
const url='http://127.0.0.1:5173/';
const ids=['about','about-capabilities','about-tools','contact'];

async function checkViewport(width,height){
 const phone=width<=520;
 const page=await browser.newPage({
  viewport:{width,height},deviceScaleFactor:1,isMobile:phone,hasTouch:phone,
  reducedMotion:'no-preference',
 });
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.locator('#contact').waitFor({state:'attached',timeout:25000});
  await page.waitForTimeout(1000);
  // Enter About via the website's REAL navigation. Jumping directly
  // from Home into the pinned transition via window.scrollTo() can start
  // the approved gallery landing, which is a separate gesture contract.
  await page.evaluate(()=>{
   document.documentElement.style.scrollBehavior='auto';
   document.querySelector('.header a[href="#about"]').click();
  });
  await page.waitForTimeout(1900);
  const measure=id=>page.evaluate(id=>{
   const element=document.getElementById(id);
   const rect=element.getBoundingClientRect();
   return {id,top:rect.top,height:rect.height,viewport:innerHeight,
     scrollY:scrollY,documentTop:rect.top+scrollY};
  },id);
  const moveTo=async(id,offset)=>{
   const pos=await page.evaluate(({id,offset})=>{
    const rect=document.getElementById(id).getBoundingClientRect();
    const target=scrollY+rect.top-offset;
    window.scrollTo(0,target);
    return {id,offset,target};
   },{id,offset});
   await page.waitForTimeout(60);
   return pos;
  };
  const expected=id=>page.evaluate(id=>{
   const node=document.getElementById(id);
   const r=node.getBoundingClientRect();
   const mobile=innerWidth<=800;
   if(id!=='about-tools'||!mobile)return 0;
   return Math.min(92,Math.max(68,(innerHeight-r.height)/2));
  },id);
  const results=[];
  for(const direction of ['forward','reverse']){
   const order=direction==='forward'?ids:[...ids].reverse();
   for(const id of order){
    const distance=Math.max(700,Math.ceil(height*.90));
    // Travel well beyond the rearming threshold before the new gesture.
    await moveTo(id,direction==='forward'?distance:-distance);
    await page.waitForTimeout(320);
    await moveTo(id,direction==='forward'?200:-100);
    await page.waitForTimeout(1150);
    const at=await measure(id);
    const target=await expected(id);
    const tolerance=15;
    const error=Math.abs(at.top-target);
    results.push({direction,id,top:+at.top.toFixed(2),expected:target,
      error:+error.toFixed(2),scrollY:+at.scrollY.toFixed(2)});
    if(error>tolerance){
      const debug=await page.evaluate(()=>window.__jwNaturalSnapDebug||null);
      throw Error('SECTION LANDING '+width+'x'+height+' '+direction+' '+id+
        ': '+JSON.stringify({at,target,results,debug}));
    }
    // Once the visitor rests here, another deliberate gesture must pass
    // through instead of repeatedly pulling them back to this same edge.
    if(direction==='forward'){
     // A real trackpad/mouse-wheel gesture must always release a section
     // after settling. No scripted scroll jump, which bypasses input owners.
     await page.mouse.wheel(0,205);
     await page.waitForTimeout(850);
     const departed=await measure(id);
     if(departed.top>-105)
      throw Error('SECTION EXIT TRAPPED '+width+'x'+height+' '+id+
        ': '+JSON.stringify({departed,results}));
    }
   }
  }
  await page.screenshot({path:`section-landing-artifacts/landings-${width}x${height}.png`});
  console.log('NATURAL SECTION LANDINGS PASS',JSON.stringify({width,height,results,
   pageErrors:errors}));
  if(errors.length)console.warn('OTHER BROWSER ERRORS',JSON.stringify(errors));
 }catch(error){
  await page.screenshot({path:`section-landing-artifacts/failure-${width}x${height}.png`}).catch(()=>{});
  console.error('LANDING_DIAGNOSTIC',width,height,error.message);
  throw error;
 }finally{await page.close();}
}
try{
 for(const [width,height] of [[390,844],[820,1180],[1440,900]])
  await checkViewport(width,height);
}finally{await browser.close();}
