/**
 * One interruptible settling controller for every post-Projects section.
 * Home/Projects still own their pinned, reversible 3D choreography.
 * These landings never prevent native scrolling or trap a reading viewport.
 */
import {mobileToolLandingDelta,toolSnapDelta} from './tools-soft-snap.js';
export function sectionBoundaryDelta(top, viewportHeight, consumed = false,
  direction = 0) {
  if (consumed || !Number.isFinite(top) ||
      !Number.isFinite(viewportHeight) || viewportHeight <= 0)
    return null;
  // Snap only in the actual scroll direction, never backwards over About.
  if ((top > 0 && direction < 0) ||
      (top < 0 && direction >= 0)) return null;
  const ahead = Math.min(viewportHeight * .49, 440);
  const behind = Math.min(viewportHeight * .42, 380);
  if (top > ahead || top < -behind || Math.abs(top) < 7) return null;
  return top;
}
export function rearmSectionBoundary(top, viewportHeight) {
  return Number.isFinite(top) && Number.isFinite(viewportHeight) &&
    viewportHeight > 0 &&
    (top > viewportHeight * .77 || top < -viewportHeight * .70);
}
/**
 * Settle a nearby section at its natural opening edge, not while the user is
 * still traveling through it. A little overshoot is recoverable; a large
 * flick never gets dragged back over the content.
 *
 * Existing sectionBoundaryDelta remains for the original direction-specific
 * boundary contract. This rest-only helper is used by the consolidated owner.
 */
export function naturalSectionLandingDelta(top, viewportHeight, consumed=false,
  direction=0) {
  if(consumed||!Number.isFinite(top)||!Number.isFinite(viewportHeight)||
     viewportHeight<=0||Math.abs(top)<7)return null;
  const ahead=Math.min(viewportHeight*.50,440);
  const behind=Math.min(viewportHeight*.24,210);
  if(top>ahead||top<-behind)return null;
  // Do not turn an intentional departure into a second landing.
  if(direction>0&&top<-Math.min(viewportHeight*.16,145))return null;
  if(direction<0&&top>Math.min(viewportHeight*.20,170))return null;
  return top;
}

/**
 * The last section cannot travel a full viewport past its own top: the
 * document ends shortly after Contact. Rearm according to the available
 * document distance, rather than a threshold users can never reach.
 */
export function rearmNaturalLanding(id,top,viewportHeight,availableAfterTop) {
  if(!Number.isFinite(top)||!Number.isFinite(viewportHeight)||
     viewportHeight<=0)return false;
  if(id!=='contact')return rearmSectionBoundary(top,viewportHeight);
  const remaining=Math.max(0,Number.isFinite(availableAfterTop)?availableAfterTop:0);
  const past=Math.max(36,Math.min(viewportHeight*.42,remaining*.60));
  return top>viewportHeight*.77||top<-past;
}

export function naturalSectionTargets() {
  return ['about','about-capabilities','about-tools','contact'];
}

export function installSectionBoundarySnap() {
  if(typeof window==='undefined')return()=>{};
  // The nested Capabilities and Tools panels have their own visible edges.
  // A single owner prevents them and Contact from competing for scrollY.
  const targets=naturalSectionTargets().map(id=>({
    id,node:document.getElementById(id),
  })).filter(target=>target.node);
  if(!targets.length)return()=>{};
  const root=document.documentElement;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const consumed=new Set();
  window.__jwNaturalSnapDebug={event:'installed',targets:targets.map(x=>x.id)};
  let touching=false,timer=0,frame=0,lastInput=0;
  let lastScrollY=window.scrollY,scrollDirection=0;
  let previousBehavior=null,disposed=false;

  function restoreBehavior(){
    if(previousBehavior===null)return;
    root.style.scrollBehavior=previousBehavior;
    previousBehavior=null;
  }
  function cancel(){
    window.__jwNaturalSnapDebug={...window.__jwNaturalSnapDebug,cancels:(window.__jwNaturalSnapDebug?.cancels||0)+1,atCancel:window.scrollY,frameAtCancel:frame};
    if(timer)clearTimeout(timer);
    timer=0;
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    restoreBehavior();
  }
  function userInput(){
    window.__jwNaturalSnapDebug={...window.__jwNaturalSnapDebug,lastInputAt:window.scrollY,inputAt:performance.now()};
    lastInput=performance.now();
    cancel();
  }
  function onTouchStart(){touching=true;userInput();}
  function onTouchEnd(){touching=false;lastInput=performance.now();queue();}
  function onKey(event){
    if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' ']
      .includes(event.key))userInput();
  }
  function queue(delay=215){
    if(disposed||reduced.matches)return;
    if(timer)clearTimeout(timer);
    timer=window.setTimeout(trySnap,delay);
  }
  function trySnap(){
    timer=0;
    window.__jwNaturalSnapDebug={...window.__jwNaturalSnapDebug,event:'trySnap',at:window.scrollY,elapsed:performance.now()-lastInput,touching,reduced:reduced.matches,frame};
    if(disposed||frame||touching||reduced.matches||
       document.querySelector('.jw-case-reader'))return;
    // Browser scrollend and the quiet timer both wait until native inertia
    // finishes; immediate wheel/touch input always cancels any prior tween.
    const elapsed=performance.now()-lastInput;
    if(elapsed<215){queue(215-elapsed+20);return;}
    const viewport=window.innerHeight;
    const mobile=window.innerWidth<=800;
    const candidates=targets.map(({node,id})=>{
      const rect=node.getBoundingClientRect();
      const delta=id==='about-tools'
        ? mobile
          ? mobileToolLandingDelta(rect.top,rect.height,viewport,
            consumed.has(node),scrollDirection)
          : toolSnapDelta(rect.top,viewport,
            consumed.has(node),scrollDirection)
        : naturalSectionLandingDelta(rect.top,viewport,
            consumed.has(node),scrollDirection);
      return {node,delta};
    }).filter(candidate=>candidate.delta!==null);
    window.__jwNaturalSnapDebug={...window.__jwNaturalSnapDebug,candidates:candidates.map(x=>({id:x.node.id,delta:x.delta})),targets:targets.map(({id,node})=>({id,top:node.getBoundingClientRect().top,consumed:consumed.has(node)})),direction:scrollDirection};
    candidates.sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta));
    if(!candidates.length)return;
    const {node,delta}=candidates[0];
    consumed.add(node);
    window.__jwNaturalSnapDebug={...window.__jwNaturalSnapDebug,event:'land',id:node.id,delta};
    const start=window.scrollY;
    const duration=Math.min(480,Math.max(235,Math.abs(delta)*1.07));
    const began=performance.now();
    previousBehavior=root.style.scrollBehavior;
    root.style.scrollBehavior='auto';
    const ease=t=>t*t*(3-2*t);
    let ticks=0;
    const tick=now=>{
      if(disposed)return;
      const t=Math.min(1,(now-began)/duration);
      const destination=start+delta*ease(t);
      window.scrollTo(0,destination);
      ticks++;
      window.__jwNaturalSnapDebug={...window.__jwNaturalSnapDebug,
        ticks,requested:destination,actual:window.scrollY,t,scrollBehavior:root.style.scrollBehavior};
      if(t<1)frame=requestAnimationFrame(tick);
      else{frame=0;restoreBehavior();}
    };
    frame=requestAnimationFrame(tick);
  }
  function onScroll(){
    const y=window.scrollY;
    if(Math.abs(y-lastScrollY)>.5&&!frame)
      scrollDirection=Math.sign(y-lastScrollY);
    lastScrollY=y;
    const viewport=window.innerHeight;
    for(const {node,id} of targets){
      const rect=node.getBoundingClientRect();
      const rearm=id==='about-tools'
        ? rect.top>viewport*.78||
          rect.top<-Math.min(viewport*.60,rect.height*.80)
        : rearmNaturalLanding(id,rect.top,viewport,
            Math.max(0,root.scrollHeight-viewport-(y+rect.top)));
      if(rearm)consumed.delete(node);
    }
    window.__jwNaturalSnapDebug={...window.__jwNaturalSnapDebug,event:'scroll',at:y,direction:scrollDirection};
    if(!frame)queue();
  }
  const onScrollEnd=()=>{if(!frame&&!touching)queue(90);};
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('scrollend',onScrollEnd,{passive:true});
  window.addEventListener('wheel',userInput,{passive:true,capture:true});
  window.addEventListener('touchstart',onTouchStart,{passive:true});
  window.addEventListener('touchend',onTouchEnd,{passive:true});
  window.addEventListener('touchcancel',onTouchEnd,{passive:true});
  window.addEventListener('pointerdown',userInput,{passive:true});
  window.addEventListener('keydown',onKey);
  return()=>{
    disposed=true;cancel();
    window.removeEventListener('scroll',onScroll);
    window.removeEventListener('scrollend',onScrollEnd);
    window.removeEventListener('wheel',userInput,true);
    window.removeEventListener('touchstart',onTouchStart);
    window.removeEventListener('touchend',onTouchEnd);
    window.removeEventListener('touchcancel',onTouchEnd);
    window.removeEventListener('pointerdown',userInput);
    window.removeEventListener('keydown',onKey);
  };
}
