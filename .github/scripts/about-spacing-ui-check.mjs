import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';

await mkdir('about-spacing-artifacts',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader']});

async function verify(width,height){
 const phone=width<=800;
 const page=await browser.newPage({viewport:{width,height},
  deviceScaleFactor:1,isMobile:phone,hasTouch:phone,reducedMotion:'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded',timeout:45000});
  await page.locator('#about .jw-about-message').first().waitFor();
  await page.evaluate(()=>document.querySelector('.header a[href="#about"]').click());
  await page.waitForTimeout(2300);
  const read=()=>page.evaluate(()=>{
   const articles=[...document.querySelectorAll('#about .jw-about-message')];
   const rectangles=articles.map(a=>{
    const rect=a.getBoundingClientRect();
    const last=[...a.querySelectorAll(':scope > p')].at(-1)?.getBoundingClientRect();
    return {top:rect.top,bottom:rect.bottom,height:rect.height,
     reserve:last?rect.bottom-last.bottom:null,
     flow:a.classList.contains('jw-about-flow-active'),
     bilateral:a.classList.contains('jw-about-bilateral-active'),
     characters:a.querySelectorAll(':scope > p')?.length,
    };
   });
   const computed=getComputedStyle(document.querySelector('.jw-about-story-messages'));
   return {articles:rectangles,
    gaps:rectangles.slice(1).map((v,i)=>+(v.top-rectangles[i].bottom).toFixed(1)),
    gapCSS:computed.gap,position:computed.position,
    toolsTop:document.querySelector('#about-tools').getBoundingClientRect().top,
    contactTop:document.querySelector('#contact').getBoundingClientRect().top,
    headCanvas:!!document.querySelector('canvas'),
    paragraphs:articles.map(a=>a.querySelectorAll(':scope > p').length),
    viewport:innerWidth,scrollY,
   };
  });
  const initial=await read();
  if(initial.articles.length!==4||initial.paragraphs.join(',')!=='2,1,2,2')
   throw Error('Approved About chapters and copy structure changed: '+JSON.stringify(initial));
  if(phone){
   if(initial.position!=='relative')throw Error('Mobile story is not in document flow');
   if(initial.gaps.some(g=>g<19||g>43))
    throw Error('Mobile chapter gaps outside compact 24-36px rhythm: '+JSON.stringify(initial));
   // Each chapter used to reserve 220-290px *in addition to natural text*.
   // Even without a head intersection, reserve should now be much smaller.
   if(initial.articles.some(a=>a.reserve===null||a.reserve>150))
    throw Error('Empty paragraph reserve remains oversized: '+JSON.stringify(initial));
   const before=initial.articles.map(a=>a.height);
   let splitSeen=false;
   for(let i=0;i<4;i++){
    await page.evaluate(i=>{
     const a=document.querySelectorAll('#about .jw-about-message')[i];
     const r=a.getBoundingClientRect();
     const target=window.scrollY+r.top+r.height/2-window.innerHeight/2;
     const root=document.documentElement;
     const old=root.style.scrollBehavior;root.style.scrollBehavior='auto';
     window.scrollTo(0,target);root.style.scrollBehavior=old;
    },i);
    await page.waitForTimeout(330);
    const state=await read();
    splitSeen=splitSeen||state.articles.some(a=>a.bilateral);
    // Unrevealed chapters keep their original 26px rise-in transform
    // until they enter view. That temporary visual offset is not an
    // extra flex gap and must not be mistaken for permanent whitespace.
    const maxVisualGap=Math.max(64,parseFloat(state.gapCSS)+30);
    if(state.gaps.some(g=>g<18||g>maxVisualGap))
     throw Error('Head wrap causes text chapters to overlap or drift: '+JSON.stringify({i,state}));
    if(state.articles.some(a=>a.height<=0))
     throw Error('Head wrapping collapsed a paragraph: '+JSON.stringify({i,state}));
    if(i===1||i===3)
     await page.screenshot({path:`about-spacing-artifacts/chapter-${i+1}-${width}x${height}.png`,fullPage:false});
   }
   if(!splitSeen)throw Error('Head-aware text splitting no longer activates on the About chapters');
   console.log('MOBILE ABOUT SPACING PASS',JSON.stringify({width,height,initial,splitSeen,
     after:await read(),originalHeights:before}));
  }else{
   if(initial.position!=='absolute')throw Error('Desktop Three.js story positions have changed');
   if(!initial.headCanvas)throw Error('Persistent head canvas disappeared on desktop');
   console.log('DESKTOP ABOUT PRESERVED',JSON.stringify({width,height,position:initial.position}));
  }
  if(errors.length)throw Error('Page JavaScript errors: '+JSON.stringify(errors));
 }catch(err){
  await page.screenshot({path:`about-spacing-artifacts/failure-${width}x${height}.png`}).catch(()=>{});
  throw err;
 }finally{await page.close();}
}
try{
 for(const [width,height] of [[375,812],[390,844],[430,932],[820,1180],[1440,900]])
  await verify(width,height);
}finally{await browser.close();}
