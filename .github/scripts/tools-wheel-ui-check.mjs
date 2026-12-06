import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';

const OUTPUT='tools-wheel-ui-artifacts';
await mkdir(OUTPUT,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader']});
const viewports=[[820,1180],[1440,900],[375,812],[390,844],[430,932]];

async function check(width,height) {
 const mobile=width<=600;
 const page=await browser.newPage({viewport:{width,height},
  deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const active=()=>page.locator('#about-tools').getAttribute('data-active-tool');
 try {
  await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded',timeout:45000});
  await page.locator('#about-tools .jw-about-tools__item').first().waitFor({state:'attached',timeout:40000});
  await page.evaluate(()=>{
   document.documentElement.style.scrollBehavior='auto';
   document.querySelector('.header a[href="#about"]')?.click();
  });
  await page.waitForTimeout(2300);
  // The opening Home/Projects animation owns its earlier landing. Navigate
  // inside About first, then seek Tools only after that choreography ends.
  for(let attempt=0;attempt<7;attempt++){
   await page.evaluate(()=>{
    const el=document.getElementById('about-tools');
    const top=window.scrollY+el.getBoundingClientRect().top;
    document.documentElement.style.scrollBehavior='auto';
    window.scrollTo({top,behavior:'instant'});
   });
   await page.waitForTimeout(490);
   const top=await page.locator('#about-tools').evaluate(el=>el.getBoundingClientRect().top);
   if(Math.abs(top)<Math.max(65,height*.11))break;
  }
  const measurement=()=>page.evaluate(()=>{
   const rect=sel=>{
    const r=document.querySelector(sel).getBoundingClientRect();
    return {x:r.x,y:r.y,width:r.width,height:r.height,
      cx:r.x+r.width/2,cy:r.y+r.height/2,left:r.left,
      right:r.right,top:r.top,bottom:r.bottom};
   };
   const pane=rect('#about-tools');
   const icon=rect('#about-tools .jw-about-tools__item.is-selected');
   const info=rect('#about-tools .jw-about-tools__detail');
   const title=rect('#about-tools .jw-about-tools__heading');
   const headAnchor=rect('#about-tools .jw-about-tools__head-anchor');
   const wheel=rect('#about-tools .jw-about-tools__wheel');
   const wheelEl=document.querySelector('#about-tools .jw-about-tools__wheel');
   const items=Array.from(wheelEl.querySelectorAll('button')).map(el=>{const r=el.getBoundingClientRect();const style=getComputedStyle(el);return {cx:r.x+r.width/2,cy:r.y+r.height/2,width:r.width,opacity:Number(style.opacity),hidden:el.getAttribute('aria-hidden')==='true'};});
   const selectedBaseWidth=parseFloat(getComputedStyle(wheelEl.querySelector('.is-selected')).width);
   return {pane,icon,info,title,wheel,headAnchor,items,selectedBaseWidth,overflow:getComputedStyle(wheelEl).overflow,scrollY,viewport:innerWidth,
    touchAction:getComputedStyle(document.querySelector('.jw-about-tools__item.is-selected')).touchAction,
    tool:document.getElementById('about-tools').dataset.activeTool};
  });
  const checkCrestPadding=m=>{
   // The visible mesh boundary is estimated from the approved phone capture.
   // Measure the actual transformed (magnified) icon rectangle, not its CSS base size.
   const estimatedHeadBottom=m.headAnchor.cy+Math.max(36,Math.min(50,width*.11));
   const above=m.icon.top-estimatedHeadBottom;
   const below=m.info.top-m.icon.bottom;
   if(Math.abs(m.icon.width/m.selectedBaseWidth-1.32)>.04)
    throw Error('Selected crest lost its 132% magnification: '+JSON.stringify(m));
   if(m.icon.top<m.wheel.top+4||m.icon.bottom>m.wheel.bottom-4)
    throw Error('Magnified crest is clipped: '+JSON.stringify(m));
   if(above<20||below<20||Math.abs(above-below)>32)
    throw Error('Magnified crest edge padding is not balanced: '+JSON.stringify({above,below,estimatedHeadBottom,...m}));
   if(m.info.top<m.wheel.bottom+10)
    throw Error('Information crowds the returning arc: '+JSON.stringify(m));
   return {above,below,crestHeight:m.icon.height};
  };
  const m=await measurement();
  if(await active()!=='illustrator')
   throw Error('Initial centered tool and description are missing');
  if(m.icon.top<m.pane.top-4||m.icon.bottom>m.pane.bottom+4||
     m.icon.top<0||m.icon.bottom>height)
   throw Error('Focused icon outside visible Tools viewport: '+JSON.stringify(m));
  if(mobile && m.info.top<m.wheel.bottom+10)
   throw Error('Mobile description overlaps wheel: '+JSON.stringify(m));
  if(m.touchAction!==(mobile?'pan-y':'none'))
   throw Error('Wheel icons no longer own their direct touch gestures: '+JSON.stringify(m));
  if(mobile){
   if(Math.abs(m.icon.cx-width/2)>28)
    throw Error('Mobile wheel is not centered beneath information: '+JSON.stringify(m));
   if(Math.abs(m.icon.cy-(m.wheel.top+36))>4)
    throw Error('Mobile selected icon is not at top of wheel: '+JSON.stringify(m));
   console.log('MAGNIFIED CREST PADDING',JSON.stringify({width,height,tool:m.tool,...checkCrestPadding(m)}));
   const visible=m.items.filter(item=>!item.hidden);
   const hidden=m.items.filter(item=>item.hidden);
   if(m.overflow!=='hidden'||Math.abs(m.wheel.width-width)>2||visible.length!==5||hidden.length!==4||hidden.some(item=>item.opacity>.01))
    throw Error('Returning arc must be clipped and hidden: '+JSON.stringify(m));
   const sorted=visible.sort((a,b)=>a.cx-b.cx);
   if(sorted[0].cx>width*.10||sorted[4].cx<width*.90||sorted[2].cy>=sorted[1].cy||sorted[2].cy>=sorted[3].cy||sorted[1].cy>=sorted[0].cy||sorted[3].cy>=sorted[4].cy||sorted.some(item=>item.cy<m.wheel.top||item.cy>m.wheel.bottom))
    throw Error('Mobile horizon is not a wide, rising arc: '+JSON.stringify(m));
   if(Math.abs(m.title.cx-width/2)>4)
    throw Error('Mobile heading is not centered: '+JSON.stringify(m));
   if(m.info.cx<width*.36||m.info.cx>width*.64)
    throw Error('Mobile detail text not centered: '+JSON.stringify(m));
  }else{
   if(m.icon.cx<width*.67)
    throw Error('Desktop/tablet icon wheel not entering from the right: '+JSON.stringify(m));
   if(m.info.right>m.icon.left-10)
    throw Error('Desktop/tool information overlaps right wheel: '+JSON.stringify(m));
  }
  await page.screenshot({path:`${OUTPUT}/wheel-${width}x${height}.png`,fullPage:false});

  if(!mobile){
   // Layout has already been measured in the real About viewport. Pin only
   // during the gesture test: Home's independently approved pinned journey
   // can override a synthetic multi-section window.scrollTo() jump later.
   // This does not modify the deployed application.
   await page.evaluate(()=>{
    const tools=document.getElementById('about-tools');
    tools.style.position='fixed';
    tools.style.top='0';
    tools.style.bottom='auto';
    tools.style.left='0';
    tools.style.right='0';
    tools.style.zIndex='99999';
    tools.style.height='100vh';
   });
   await page.waitForTimeout(160);
  }

  if(mobile){
   const selected=await page.locator('#about-tools .jw-about-tools__item.is-selected').boundingBox();
   const x=Math.round(selected.x+selected.width/2);
   const y=Math.round(selected.y+selected.height/2);
   await page.evaluate(({x,y})=>{
    window.__wheelTrace=[];
    window.__wheelHit=document.elementFromPoint(x,y)?.outerHTML.slice(0,260);
    const events=['pointerdown','pointermove','pointerup','pointercancel',
      'touchstart','touchmove','touchend','touchcancel'];
    for(const type of events)document.addEventListener(type,e=>{
      const t=e.changedTouches?.[0]||e;
      if(window.__wheelTrace.length<42)window.__wheelTrace.push({
       type,x:t.clientX,y:t.clientY,target:e.target.tagName,
       className:String(e.target.className||'').slice(0,100),
       pointerType:e.pointerType,defaultPrevented:e.defaultPrevented
      });
    },{capture:true,passive:true});
   },{x,y});
   const session=await page.context().newCDPSession(page);
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',
    touchPoints:[{x,y}]});
   for(let i=1;i<=8;i++){
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',
     touchPoints:[{x:x-Math.round(151*i/8),y}]});
    await page.waitForTimeout(35);
   }
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await page.waitForTimeout(570);
   if(await active()!=='procreate'){
    const trace=await page.evaluate(()=>({hit:window.__wheelHit,events:window.__wheelTrace}));
    throw Error('Horizontal touch swipe should turn wheel to Procreate; got '+
      await active()+' trace='+JSON.stringify(trace));
   }
  }else{
   const selected=await page.locator('#about-tools .jw-about-tools__item.is-selected').boundingBox();
   const x=Math.round(selected.x+selected.width/2),y=Math.round(selected.y+selected.height/2);
   await page.evaluate(({x,y})=>{
    window.__wheelMouseTrace=[];
    window.__wheelMouseHit=document.elementFromPoint(x,y)?.outerHTML.slice(0,230);
    for(const type of ['pointerdown','pointermove','pointerup','pointercancel',
       'mousedown','mousemove','mouseup','dragstart','dragend']){
      document.addEventListener(type,e=>{
       if(window.__wheelMouseTrace.length<44)window.__wheelMouseTrace.push({
        type,x:e.clientX,y:e.clientY,target:e.target.tagName,
        className:String(e.target.className||'').slice(0,100),
        pointerType:e.pointerType,defaultPrevented:e.defaultPrevented
       });
      },{capture:true});
    }
   },{x,y});
   await page.mouse.move(x,y);await page.mouse.down();
   await page.mouse.move(x,y-145,{steps:12});await page.mouse.up();
   await page.waitForTimeout(530);
   if(await active()!=='procreate'){
    const trace=await page.evaluate(()=>({hit:window.__wheelMouseHit,events:window.__wheelMouseTrace}));
    throw Error('Desktop vertical drag should rotate wheel to Procreate; got '+
     await active()+' trace='+JSON.stringify(trace));
   }
  }
  if(mobile){
   // Cross the first/last boundary in both directions with real touch.
   await page.locator('button[aria-label="Select Adobe Illustrator"]').evaluate(el=>el.click());
   await page.waitForTimeout(540);
   const swipe=async(delta)=>{
    const box=await page.locator('#about-tools .is-selected').boundingBox();
    const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
    const session=await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let i=1;i<=5;i++){
     await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+Math.round(delta*i/5),y}]});
     await page.waitForTimeout(35);
    }
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await session.detach();await page.waitForTimeout(570);
   };
   await swipe(76);
   if(await active()!=='photoshop')throw Error('Reverse wrap did not reach Photoshop');
   await swipe(-76);
   if(await active()!=='illustrator')throw Error('Forward wrap did not reach Illustrator');
   await swipe(-151);
   if(await active()!=='procreate')throw Error('Wheel did not continue after wrap');
  }
  const focused=await measurement();
  const name=await page.locator('.jw-about-tools__name').textContent();
  if(name!=='Procreate')throw Error('Active description did not follow the magnified icon');
  if(focused.icon.top<focused.pane.top-4||focused.icon.bottom>focused.pane.bottom+4)
   throw Error('Rotated icon left viewport: '+JSON.stringify(focused));
  if(mobile) console.log('MAGNIFIED CREST PADDING',JSON.stringify({width,height,tool:focused.tool,...checkCrestPadding(focused)}));
  await page.screenshot({path:`${OUTPUT}/selected-${width}x${height}.png`,fullPage:false});

  // Button activation and keyboard are also supported without a gesture.
  await page.locator('button[aria-label="Select Canva"]').evaluate(el=>el.click());
  await page.waitForTimeout(530);
  if(await active()!=='canva')throw Error('Click did not center Canva');
  await page.locator('button[aria-label="Select Canva"]').focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(330);
  if(await active()!=='figma')throw Error('Keyboard ArrowDown did not center Figma');

  // Off-wheel gestures must still scroll the page naturally.
  const freePoint={x:Math.round(width*.07),y:Math.round(mobile?Math.min(height-30,m.wheel.bottom+20):height*.52)};
  const blocked=await page.evaluate(({x,y})=>
    Boolean(document.elementFromPoint(x,y)?.closest('.jw-about-tools__item')),
    freePoint);
  if(blocked)throw Error('The test chose a wheel icon instead of free page space');
  await page.mouse.move(freePoint.x,freePoint.y);
  const before=await page.evaluate(()=>scrollY);
  await page.mouse.wheel(0,170);
  await page.waitForTimeout(500);
  const after=await page.evaluate(()=>scrollY);
  if(Math.abs(after-before)<25)
   throw Error('Tools wheel trapped normal document scrolling: '+JSON.stringify({before,after}));
  if(errors.length)throw Error('JavaScript errors: '+JSON.stringify(errors));

  console.log('TOOLS WHEEL PASS',JSON.stringify({width,height,initial:m,
   selectedAfterSwipe:focused.tool,afterKeyboard:await active(),
   pageMoved:after-before,errors}));
 }catch(error){
  console.error('TOOLS WHEEL FAIL '+width+'x'+height, error.message);
  await page.screenshot({path:`${OUTPUT}/failure-${width}x${height}.png`,fullPage:false}).catch(()=>{});
  throw error;
 }finally{await page.close();}
}
try {
 for(const [width,height] of viewports)await check(width,height);
}finally{await browser.close();}
