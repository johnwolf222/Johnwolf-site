import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {gsap} from 'gsap';
import {createPortal} from 'react-dom';
import content from './content/approved-case-studies.json';
import {wrapCaseStudyScrollTop} from './caseStudyScrollLoop.mjs';
import {caseStudyStory,caseStudySwipeDirection} from './caseStudyStory.mjs';
import './CaseStudyReader.css';
import {artworkSize,gridArtworkSize} from './caseArtwork.js';
import {caseStudyId} from './caseStudyRoutes.mjs';

const entries=content.studies;
const upcoming=content.upcoming||[];
const lookup=Object.fromEntries(entries.map(item=>[item.id,item]));

const esc=s=>s.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&');
function Ink({children,phrases=[]}){
 const text=String(children||'');
 const keys=phrases.filter(Boolean).sort((a,b)=>b.length-a.length);
 if(!keys.length)return text;
 const terms=new Set(keys.map(s=>s.toLowerCase()));
 const pattern=new RegExp('('+keys.map(esc).join('|')+')','gi');
 return text.split(pattern).map((chunk,i)=>terms.has(chunk.toLowerCase())?
   <mark className="jw-case-marker" key={i}>{chunk}</mark>:chunk);
}
function Comparison({section}){
 const [split,setSplit]=useState(50);
 return <figure className="jw-case-comparison">
  <div className="jw-case-comparison__head"><span>{section.title}</span><span>DRAG TO COMPARE</span></div>
  <div className="jw-case-comparison__stage" style={{'--jw-split':split+'%'}}>
   <img {...artworkSize(section.before)} src={section.before} alt={section.beforeLabel+' version'} loading="eager" draggable={false}/>
   <img className="jw-case-comparison__overlay" {...artworkSize(section.after)} src={section.after} alt={section.afterLabel+' version'} loading="eager" draggable={false}/>
   <div className="jw-case-comparison__line" aria-hidden="true"><span>↔</span></div>
   <input type="range" min="0" max="100" value={split} onChange={event=>setSplit(Number(event.target.value))}
     aria-label={'Compare '+section.title+' '+section.beforeLabel+' and '+section.afterLabel}/>
  </div>
  <figcaption><span>{section.beforeLabel}</span><span>{section.afterLabel}</span></figcaption>
 </figure>;
}
function LoopingFilm({section,cycle}){
 const ref=useRef(null);
 useEffect(()=>{
  const video=ref.current;
  if(!video)return;
  video.defaultMuted=true;
  video.muted=true;
  video.loop=true;
  video.playsInline=true;
  const root=video.closest('.jw-case-scroll');
  let visible=false;
  const update=()=>{
   if(!visible || document.hidden){video.pause();return;}
   if(video.paused)video.play().catch(()=>{ /* Native controls remain available. */ });
  };
  const prepare=()=>{
   if(!video.hasAttribute('src'))video.src=section.src;
  };
  let near,observer;
  if('IntersectionObserver' in window){
   near=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting)){prepare();near.disconnect();}
   },{root,rootMargin:'900px 0px'});
   near.observe(video);
   observer=new IntersectionObserver(entries=>{
    const entry=entries[entries.length-1];
    visible=entry.isIntersecting && entry.intersectionRatio>=.14;
    if(visible)prepare();
    update();
   },{root,threshold:[0,.14]});
   observer.observe(video);
  }else{prepare();visible=true;update();}
  document.addEventListener('visibilitychange',update);
  return()=>{
   near?.disconnect();observer?.disconnect();
   document.removeEventListener('visibilitychange',update);
   video.pause();
   if(video.hasAttribute('src')){video.removeAttribute('src');video.load();}
  };
 },[section.src,cycle]);
 return <figure className="jw-case-video">
  <video ref={ref} poster={section.poster||undefined} style={{aspectRatio:'16 / 9'}}
    autoPlay={false} muted loop playsInline controls preload="metadata"
    disablePictureInPicture aria-label={section.title}/>
  <figcaption>{section.title}</figcaption>
 </figure>;
}
function StoryMedia({section,cycle}){
 if(section.type==='image')return <figure className="jw-case-image"><img {...artworkSize(section.src)} src={section.src} alt={section.alt} loading="eager" decoding="async" draggable={false}/>{section.alt&&<figcaption className="jw-case-media-caption">{section.alt}</figcaption>}</figure>;
 if(section.type==='grid')return <div className={'jw-case-grid jw-case-grid--'+section.columns+(section.variant?' jw-case-grid--'+section.variant:'')} aria-label="Editorial art direction">
  {section.srcs.map((src,i)=><figure className="jw-case-grid__item" key={src}><img {...gridArtworkSize(src)} src={src} alt={section.alts?.[i]||'Brand identity artwork'} loading="eager" decoding="async" draggable={false}/>{section.alts?.[i]&&<figcaption className="jw-case-media-caption">{section.alts[i]}</figcaption>}</figure>)}
 </div>;
 if(section.type==='text')return <div className="jw-case-interlude"><p><Ink phrases={section.emphasis}>{section.body}</Ink></p></div>;
 // Only the central cycle is interactive. Size the two seam copies
 // exactly like the four approved widescreen films without extra players.
 if(section.type==='video' && cycle!==1)return <figure className="jw-case-video">
  <div style={{aspectRatio:'16 / 9',background:'#111'}}>
   {section.poster&&<img alt="" src={section.poster} loading="lazy" style={{display:'block',width:'100%',height:'100%',objectFit:'contain'}}/>}
  </div>
  <figcaption>{section.title}</figcaption>
 </figure>;
 if(section.type==='video')return <LoopingFilm section={section} cycle={cycle}/>;
 if(section.type==='compare')return <Comparison section={section}/>;
 return null;
}
function OneCycle({study,cycle}){
 const story=caseStudyStory(study);
 return <div className={'jw-case-cycle'+(study.closingArtwork?' jw-case-cycle--with-seam':'')} {...(cycle===1 ? {} : {'aria-hidden':true,inert:''})}>
  <div className="jw-case-narrative">
   <span className="jw-case-section-label">{study.eyebrow} · THE IDEA & THE EXECUTION</span>
   <h2 className="jw-case-study-heading">{study.name}</h2>
   <p><Ink phrases={study.highlights}>{story.opening}</Ink></p>
  </div>
  {study.cover&&!study.coverInGrid&&<figure className="jw-case-image"><img {...artworkSize(study.cover)} src={study.cover} alt={study.name+' original brand artwork'} loading="eager" decoding="async" draggable={false}/><figcaption className="jw-case-media-caption">{study.eyebrow}</figcaption></figure>}
  {study.sections.map((section,i)=><section className="jw-case-story-block" key={i}>
   <StoryMedia section={section} cycle={cycle}/>
   {story.afterMedia[i]&&<div className="jw-case-story-note"><p><Ink phrases={study.highlights}>{story.afterMedia[i]}</Ink></p></div>}
  </section>)}
  {story.closing.length>0&&<div className="jw-case-closing" aria-label="Closing reflection">
   <span className="jw-case-section-label">CLOSING REFLECTION</span>
   {story.closing.map((text,i)=><p key={i}><Ink phrases={study.highlights}>{text}</Ink></p>)}
  </div>}
  <div className="jw-case-end"><span>DESIGN BY JOHN WOLF</span><b>{study.name}</b></div>
  {study.closingArtwork&&<figure className="jw-case-image jw-case-seam-art"><img {...artworkSize(study.closingArtwork)} src={study.closingArtwork} alt={study.name+' closing brand portrait'} loading="eager" decoding="async" draggable={false}/></figure>}
 </div>;
}
export default function CaseStudyReader({selectedProject,onSelect,onClose}){
 const active=caseStudyId(selectedProject,entries);
 const setActive=next=>{
  const id=typeof next==='function'?next(active):next;
  if(id===active)return;
  onSelect(lookup[id]||{name:'All case studies'});
 };
 const scrollRef=useRef(null);
 const closeRef=useRef(null);
 const sheetRef=useRef(null);
 const dragRef=useRef(null);
 const swipeOriginRef=useRef(null);
 const loopReady=useRef(false);
 const progressRef=useRef(null);
 const [details,setDetails]=useState(false);
 const [pullReady,setPullReady]=useState(false);
 const focusReturn=useRef(null);
 const study=active?lookup[active]:null;
 useEffect(()=>{setDetails(false);},[active]);
 useLayoutEffect(()=>{
  const paper=sheetRef.current;
  if(!paper)return;
  if(window.matchMedia('(prefers-reduced-motion:reduce)').matches){setPullReady(true);return;}
  const origin=document.querySelector('.jw-projects-stage__details .jw-case-open-button')?.getBoundingClientRect();
  const r=origin||{left:innerWidth*.42,top:innerHeight*.40,width:innerWidth*.16,height:innerHeight*.22};
  const ctx=gsap.context(()=>{
   gsap.set(paper,{x:r.left,y:r.top,scaleX:Math.max(.04,r.width/innerWidth),scaleY:Math.max(.04,r.height/innerHeight),transformOrigin:'0 0',clipPath:'polygon(1% 4%,50% 0%,97% 5%,100% 96%,50% 100%,0% 95%)'});
   gsap.timeline({onComplete:()=>{gsap.set(paper,{clearProps:'transform,transformOrigin,clipPath'});setPullReady(true);}})
     .to(paper,{x:r.left*.28,y:r.top*.2,scaleX:.91,scaleY:.87,skewY:-2.5,clipPath:'polygon(3% 5%,26% 1%,51% 0%,76% 1%,94% 4%,100% 58%,96% 94%,72% 100%,43% 97%,0% 89%)',duration:.24,ease:'power2.inOut'})
     .to(paper,{x:0,y:0,scaleX:1,scaleY:1,skewY:0,clipPath:'polygon(0 0,100% 0,100% 100%,0 100%)',duration:.2,ease:'power2.out'});
  },paper);
  return()=>ctx.revert();
 },[]);
 useEffect(()=>{
  focusReturn.current=document.activeElement;
  const previous=document.body.style.overflow;
  document.body.style.overflow='hidden';
  closeRef.current?.focus();
  const onKey=event=>{
   if(event.key==='Escape'){event.preventDefault();onClose();}
   if(event.key==='Tab'){
    const items=[...document.querySelectorAll('.jw-case-reader button:not([disabled]),.jw-case-reader input:not([disabled]),.jw-case-reader a[href],.jw-case-reader [tabindex="0"],.jw-case-reader video[controls]')].filter(node=>!node.closest('[inert]')&&node.getClientRects().length);
    if(!items.length)return;
    const first=items[0],last=items[items.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
   }
  };
  window.addEventListener('keydown',onKey);
  return()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',onKey);focusReturn.current?.focus?.({preventScroll:true});};
 },[onClose]);
 useEffect(()=>{
  if(!study||!scrollRef.current)return;
  const root=scrollRef.current;
  if(document.activeElement===document.body)root.focus({preventScroll:true});
  loopReady.current=false;
  const id=requestAnimationFrame(()=>{root.scrollTop=root.firstElementChild?.offsetHeight||0;loopReady.current=true;});
  return()=>cancelAnimationFrame(id);
 },[active]);
 const cycleScroll=event=>{
  const root=event.currentTarget;
  // offsetHeight is independent of the reader's opening paper-pull transform.
  const h=root.firstElementChild?.offsetHeight||0;
  if(h<=80||!loopReady.current)return;
  // Fast iPhone momentum can skip multiple repeated cycles in one frame.
  // Modulo normalization always returns to the central, populated band.
  const wrapped=wrapCaseStudyScrollTop(root.scrollTop,h);
  if(Math.abs(wrapped-root.scrollTop)>0.5)root.scrollTop=wrapped;
  const progress=((wrapped%h)+h)%h/h;
  if(progressRef.current)progressRef.current.style.strokeDashoffset=String(87.965*(1-progress));
 };
 useEffect(()=>{
  if(!study||!scrollRef.current)return;
  const scroll=scrollRef.current;
  let frame=0,lastY=scroll.scrollTop,lastTime=performance.now(),stretch=0;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const artwork=Array.from(scroll.querySelectorAll('.jw-case-image img,.jw-case-grid img'));
  const render=time=>{
   frame=0;
   const dt=Math.max(1,Math.min(50,time-lastTime));
   const delta=Math.abs(scroll.scrollTop-lastY);
   const target=reduce?0:.06*(1-Math.exp(-delta/dt/2.3));
   stretch+=(target-stretch)*(target>stretch?.22:.14);
   const heights=Math.abs(stretch)>.0007?artwork.map(img=>img.height):null;
   artwork.forEach((img,index)=>{
    if(heights)img.style.transform='scaleY('+(1+Math.min(stretch,24/Math.max(120,heights[index])))+')';
    else img.style.removeProperty('transform');
   });
   lastY=scroll.scrollTop;lastTime=time;
   if(stretch>.0006)frame=requestAnimationFrame(render);
  };
  const schedule=()=>{if(!reduce&&!frame)frame=requestAnimationFrame(render)};
  scroll.addEventListener('scroll',schedule,{passive:true});
  const onDown=e=>{
   // Native touch/pencil gestures must never compete with scripted scrolling.
   // Keep the original click-and-drag reader interaction for desktop mice.
   if(e.pointerType!=='mouse'||e.button!==0)return;
   if(e.target.closest('button,a,input,textarea,video'))return;
   dragRef.current={id:e.pointerId,y:e.clientY,moved:false};
  };
  const onMove=e=>{
   const drag=dragRef.current;if(!drag||drag.id!==e.pointerId)return;
   const dy=e.clientY-drag.y;if(!drag.moved&&Math.abs(dy)<5)return;
   drag.moved=true;drag.y=e.clientY;
   scroll.scrollTop-=dy;
  };
  const onUp=()=>{dragRef.current=null};
  scroll.addEventListener('pointerdown',onDown);
  window.addEventListener('pointermove',onMove);
  window.addEventListener('pointerup',onUp);
  window.addEventListener('pointercancel',onUp);
  return()=>{
   scroll.removeEventListener('scroll',schedule);
   scroll.removeEventListener('pointerdown',onDown);
   window.removeEventListener('pointermove',onMove);
   window.removeEventListener('pointerup',onUp);
   window.removeEventListener('pointercancel',onUp);
   cancelAnimationFrame(frame);
  };
 },[active]);
 const change=delta=>{
  if(!study){setActive(entries[0].id);return;}
  const index=entries.findIndex(item=>item.id===study.id);
  setDetails(false);
  setActive(entries[(index+delta+entries.length)%entries.length].id);
 };
 // Browser-native listeners handle mobile gestures even when React synthetic
 // touch events are passive or interrupted by momentum scrolling. Never block
 // the browser's normal vertical pan or interactive comparison controls.
 useEffect(()=>{
  const sheet=sheetRef.current;
  if(!sheet||!study)return;
  let mouseStart=null;
  const blocked=event=>event.target.closest(
   'button,a,input,textarea,select,video,[role="slider"],.jw-case-comparison');
  const navigate=delta=>{
   if(!delta)return;
   setDetails(false);
   setActive(current=>{
    const index=entries.findIndex(item=>item.id===current);
    if(index<0)return current;
    return entries[(index+delta+entries.length)%entries.length].id;
   });
  };
  const onTouchStart=event=>{
   swipeOriginRef.current=null;
   if(event.touches.length!==1||blocked(event))return;
   const touch=event.touches[0];
   swipeOriginRef.current={x:touch.clientX,y:touch.clientY,time:Date.now()};
  };
  const onTouchEnd=event=>{
   const start=swipeOriginRef.current;
   swipeOriginRef.current=null;
   if(!start||event.changedTouches.length!==1)return;
   const touch=event.changedTouches[0];
   navigate(caseStudySwipeDirection(start,
    {x:touch.clientX,y:touch.clientY},Date.now()-start.time));
  };
  const onTouchCancel=()=>{swipeOriginRef.current=null};
  const onPointerDown=event=>{
   mouseStart=null;
   if(event.pointerType!=='mouse'||event.button!==0||blocked(event))return;
   mouseStart={x:event.clientX,y:event.clientY,time:Date.now()};
  };
  const onPointerUp=event=>{
   const start=mouseStart;
   mouseStart=null;
   if(!start||event.pointerType!=='mouse')return;
   navigate(caseStudySwipeDirection(start,
    {x:event.clientX,y:event.clientY},Date.now()-start.time));
  };
  const onPointerCancel=()=>{mouseStart=null};
  sheet.addEventListener('touchstart',onTouchStart,{passive:true});
  sheet.addEventListener('touchend',onTouchEnd,{passive:true});
  sheet.addEventListener('touchcancel',onTouchCancel,{passive:true});
  sheet.addEventListener('pointerdown',onPointerDown);
  window.addEventListener('pointerup',onPointerUp);
  window.addEventListener('pointercancel',onPointerCancel);
  return()=>{
   sheet.removeEventListener('touchstart',onTouchStart);
   sheet.removeEventListener('touchend',onTouchEnd);
   sheet.removeEventListener('touchcancel',onTouchCancel);
   sheet.removeEventListener('pointerdown',onPointerDown);
   window.removeEventListener('pointerup',onPointerUp);
   window.removeEventListener('pointercancel',onPointerCancel);
  };
 },[active]);
 return createPortal(<div className="jw-case-reader" role="dialog" aria-modal="true" aria-label={study?study.name+' case study':'John Wolf case studies'}>
  <div className="jw-case-sheet" ref={sheetRef}>

   <button type="button" className="jw-case-details-toggle" onClick={()=>setDetails(x=>!x)} aria-expanded={details}>{details?'Close details':'View details'}<span className="jw-case-details-icon" aria-hidden="true">{details?'−':'+'}</span></button>
   {details&&<aside className="jw-case-details"><h3>{study?.name||'Case studies'}</h3><p>{study?.intro||`Explore all ${entries.length} case studies by John Wolf.`}</p><p>{study?'Swipe left or right to switch studies. Scroll vertically to read; the story repeats continuously.':'Select a study to read its creative story and view the original artwork.'}</p></aside>}
   {!study?<div className="jw-case-library" aria-label="All case studies">
     <div className="jw-case-library__intro"><span>JOHN WOLF · CASE STUDIES</span><h2>All case studies</h2><p>Explore all {entries.length} case studies, each focused on the creative decisions and finished work.</p></div>
     <div className="jw-case-library__grid">{entries.map(item=><button type="button" className={'jw-case-tile'+(item.tileCover?' jw-case-tile--custom-cover':'')} key={item.id} onClick={()=>{setActive(item.id);setDetails(false);}} style={{'--jw-case-color':item.highlight}}>
       {(item.tileCover||item.cover)?<img src={item.tileCover||item.cover} alt="" loading="lazy"/>:<div className="jw-case-tile__type">{item.name}</div>}
       <span>{item.name}<b aria-hidden="true">↗︎</b></span>
     </button>)}{upcoming.map(item=><div className="jw-case-tile jw-case-tile--custom-cover jw-case-tile--upcoming" key={item.id} style={{'--jw-case-color':item.highlight}} aria-label={item.name+', case study coming soon'}>
        <img src={item.tileCover} alt={item.name+' cover artwork'} loading="lazy"/>
        <span>{item.name}<b>Coming soon</b></span>
      </div>)}</div>
    </div>:<div ref={scrollRef} className="jw-case-scroll" style={{'--jw-case-color':study.highlight}} onScroll={cycleScroll} onDragStart={event=>event.preventDefault()} key={study.id} tabIndex={0} aria-label={study.name+' case study, scroll vertically or swipe left or right to switch studies'}>
     {[0,1,2].map(cycle=><OneCycle key={cycle} study={study} cycle={cycle}/>)}
    </div>}
   {study&&<div className="jw-case-progress" aria-label="Reading progress"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="14" fill="none" stroke="currentColor" opacity=".25"/><circle ref={progressRef} cx="20" cy="20" r="14" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="87.965" strokeDashoffset="87.965" transform="rotate(-90 20 20)"/></svg></div>}
   <nav className="jw-case-bottom-nav" aria-label="Switch case study">
    {study?<><button type="button" onClick={()=>change(-1)} aria-label="Previous case study">←</button><span>{study.name}</span><button type="button" onClick={()=>change(1)} aria-label="Next case study">→</button></>:<span>JOHN WOLF · SELECTED WORK</span>}
   </nav>
   <button type="button" className="jw-case-library-toggle" onClick={()=>{setActive(null);setDetails(false);}}>All case studies</button>
   <button type="button" ref={closeRef} className="jw-case-exit" aria-label="Close case study" onClick={onClose}>×</button>
  </div>
 </div>,document.body);
}
