import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';

const base='http://127.0.0.1:5173/';
const output='case-study-ui-artifacts';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader']});

async function inspect(width,height){
 const mobile=width<=520;
 const page=await browser.newPage({
  viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,
  reducedMotion:'reduce',
 });
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 try{
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:40000});
  await page.locator('.jw-case-open-all').waitFor({state:'attached',timeout:40000});
  await page.evaluate(()=>document.querySelector('.jw-case-open-all')?.click());
  await page.locator('.jw-case-reader').waitFor({timeout:10000});
  const top=await page.evaluate(()=>{
   const names=['.jw-case-library-toggle','.jw-case-details-toggle','.jw-case-exit'];
   const rects=names.map(name=>{
    const r=document.querySelector(name).getBoundingClientRect();
    return {name,left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};
   });
   const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*
     Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
   return {rects,overlaps:[overlap(rects[0],rects[1]),overlap(rects[1],rects[2])],
    viewport:innerWidth};
  });
  if(top.rects.some(x=>x.left<-1||x.right>width+1||x.top<-1))
   throw Error('Floating top control outside viewport: '+JSON.stringify(top));
  if(top.overlaps.some(v=>v>4))throw Error('Floating top controls overlap: '+JSON.stringify(top));

  await page.locator('.jw-case-tile').filter({hasText:'NURUSH'}).first()
   .evaluate(el=>el.click());
  await page.locator('.jw-case-scroll').waitFor({timeout:10000});
  await page.waitForTimeout(550);
  const initial=await page.locator('.jw-case-bottom-nav > span').textContent();
  if(initial?.trim()!=='NURUSH')throw Error('NURUSH did not open: '+initial);
  const count=await page.locator('.jw-case-media-caption').count();
  if(count<6)throw Error('Original NURUSH image descriptions missing: '+count);
  if((await page.locator('.jw-case-closing p').count())<6)
   throw Error('NURUSH closing reflections missing from repeated cycles');
  await page.screenshot({path:`${output}/story-${width}x${height}.png`,fullPage:false});

  // Vertical reading stays native; the selected case study must not change.
  await page.locator('.jw-case-scroll').evaluate(el=>{el.scrollTop+=370});
  await page.waitForTimeout(200);
  if((await page.locator('.jw-case-bottom-nav > span').textContent())?.trim()!=='NURUSH')
   throw Error('Vertical scroll accidentally changed the story');

  await page.locator('button[aria-label="Next case study"]').click();
  const next=await page.locator('.jw-case-bottom-nav > span').textContent();
  if(next?.trim()!=='Suggested Solutions')
   throw Error('Next case-study arrow failed: '+next);
  await page.waitForTimeout(100);

  if(mobile){
   const session=await page.context().newCDPSession(page);
   const x0=Math.round(width*.78),x1=Math.round(width*.22),y=Math.round(height*.55);
   await page.evaluate(({x0,y})=>{
    window.__caseTouchTrace=[];
    const box=document.querySelector('.jw-case-sheet');
    for(const type of ['touchstart','touchmove','touchend','touchcancel','pointerdown','pointermove','pointerup','pointercancel']){
     box.addEventListener(type,event=>{
      const point=event.changedTouches?.[0]||event;
      if(window.__caseTouchTrace.length<28)window.__caseTouchTrace.push({
       type,target:event.target.tagName,
       className:String(event.target.className||'').slice(0,80),
       x:point.clientX,y:point.clientY,passive:!event.cancelable,
      });
     },{capture:true,passive:true});
    }
    window.__caseTouchTarget=document.elementFromPoint(x0,y)?.outerHTML.slice(0,140);
   },{x0,y});
   const touch=(x)=>({x,y});
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch(x0)]});
   for(let i=1;i<=6;i++){
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',
     touchPoints:[touch(Math.round(x0+(x1-x0)*i/6))]});
    await page.waitForTimeout(22);
   }
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await page.waitForTimeout(420);
   const swiped=await page.locator('.jw-case-bottom-nav > span').textContent();
   if(swiped?.trim()!=='Chick Muy Caliente'){
    const diagnostic=await page.evaluate(()=>({trace:window.__caseTouchTrace,target:window.__caseTouchTarget,handler:document.querySelector('.jw-case-sheet')?.dataset?.swipeDebug}));
    throw Error('Horizontal swipe failed to advance study: '+swiped+
      ' diagnostic='+JSON.stringify(diagnostic));
   }
  }else{
   // Desktop visitors can drag the paper horizontally without losing
   // existing vertical click-and-drag reading.
   const x0=Math.round(width*.73),x1=Math.round(width*.27),y=Math.round(height*.57);
   await page.evaluate(({x0,y})=>{
    window.__caseMouseTrace=[];
    const sheet=document.querySelector('.jw-case-sheet');
    window.__caseMouseTarget=document.elementFromPoint(x0,y)?.outerHTML.slice(0,160);
    for(const type of ['pointerdown','pointermove','pointerup','pointercancel','mousedown','mouseup']){
     const record=event=>{
      if(window.__caseMouseTrace.length<30)window.__caseMouseTrace.push({
       type,target:event.target.tagName,
       className:String(event.target.className||'').slice(0,80),
       x:event.clientX,y:event.clientY,pointerType:event.pointerType,
      });
     };
     sheet.addEventListener(type,record,{capture:true});
     window.addEventListener(type,record,{capture:true});
    }
   },{x0,y});
   await page.mouse.move(x0,y);
   await page.mouse.down();
   await page.mouse.move(x1,y,{steps:8});
   await page.mouse.up();
   await page.waitForTimeout(190);
   const dragged=await page.locator('.jw-case-bottom-nav > span').textContent();
   if(dragged?.trim()!=='Chick Muy Caliente'){
    const diagnostic=await page.evaluate(()=>({trace:window.__caseMouseTrace,
     target:window.__caseMouseTarget}));
    throw Error('Desktop horizontal drag failed to advance story: '+dragged+
     ' diagnostic='+JSON.stringify(diagnostic));
   }
  }
  const footer=await page.evaluate(()=>{
   const nav=document.querySelector('.jw-case-bottom-nav').getBoundingClientRect();
   const p=document.querySelector('.jw-case-progress').getBoundingClientRect();
   return {nav:{left:nav.left,right:nav.right,bottom:nav.bottom},
    progress:{left:p.left,right:p.right},viewport:innerWidth};
  });
  if(footer.nav.left<0||footer.nav.right>width+1||
     footer.progress.right>footer.nav.left+4)
   throw Error('Bottom controls are crowded: '+JSON.stringify(footer));

  console.log('CASE READER VISUAL PASS',JSON.stringify({width,height,top,footer,
   initial,next,mediaCaptions:count,swipe:mobile?'passed':'desktop arrows verified'}));
  if(errors.length)throw Error('Browser errors: '+errors.join('; '));
 }catch(error){
  await page.screenshot({path:`${output}/failure-${width}x${height}.png`}).catch(()=>{});
  throw error;
 }finally{await page.close();}
}
try{
 for(const [w,h] of [[320,700],[390,844],[820,1180],[1440,900]])
  await inspect(w,h);
}finally{await browser.close();}
