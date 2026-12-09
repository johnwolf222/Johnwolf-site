/**
 * One interruptible settling controller for every post-Projects section.
 * Home/Projects still own their pinned, reversible 3D choreography.
 * These landings never prevent native scrolling or trap a reading viewport.
 */
import {mobileToolLandingDelta,mobileToolLandingTarget,toolSnapDelta} from './tools-soft-snap.js';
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
  let touching=false,timer=0,frame=0,lastInput=0;
  let lastScrollY=window.scrollY,scrollDirection=0;
  let previousBehavior=null,disposed=false;
  // Remember a genuine input crossing, even if momentum ends far past Tools.
  const toolsNode=targets.find(t=>t.id==='about-tools')?.node;
  let journey=false,crossed=false,previousToolsOffset=null;
  let wheelJourney=false;
  // Wheel/trackpad packets can arrive over several rendering frames. Use a
  // single quiet window for the entire approach, not one landing per packet.
  const wheelQuiet=420;
  function toolsOffset(){
    if(!toolsNode)return null;
    const r=toolsNode.getBoundingClientRect();
    const target=window.innerWidth<=800?mobileToolLandingTarget(r.height,window.innerHeight):0;
    return target===null?null:r.top-target;
  }
  function beginJourney(){
    if(reduced.matches||!toolsNode||document.querySelector('.jw-case-reader'))return;
    journey=true;previousToolsOffset=toolsOffset();
  }
  function endJourney(){journey=false;crossed=false;previousToolsOffset=null;wheelJourney=false;}

  function restoreBehavior(){
    if(previousBehavior===null)return;
    root.style.scrollBehavior=previousBehavior;
    previousBehavior=null;
  }
  function cancel(){
    if(timer)clearTimeout(timer);
    timer=0;
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    restoreBehavior();
  }
  function userInput(){
    lastInput=performance.now();
    cancel();
  }
  function onTouchStart(){touching=true;userInput();wheelJourney=false;beginJourney();}
  function onWheel(){
    const now=performance.now();
    userInput();
    if(!journey)beginJourney();
    wheelJourney=journey;
    // Even a wheel packet that produces no scroll must finish the approach.
    queue(Math.max(0,wheelQuiet-(performance.now()-now)));
  }
  function onTouchEnd(){touching=false;lastInput=performance.now();queue();}
  function onKey(event){
    if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' ']
      .includes(event.key)){endJourney();userInput();}
  }
  function queue(delay=wheelJourney?wheelQuiet:215){
    if(disposed||reduced.matches)return;
    if(timer)clearTimeout(timer);
    timer=window.setTimeout(trySnap,delay);
  }
  function trySnap(){
    timer=0;
    if(disposed||frame||touching)return;
    if(reduced.matches||document.querySelector('.jw-case-reader')){endJourney();return;}
    // Browser scrollend and the quiet timer both wait until native inertia
    // finishes; immediate wheel/touch input always cancels any prior tween.
    const elapsed=performance.now()-lastInput;
    const quiet=wheelJourney?wheelQuiet:215;
    if(elapsed<quiet){queue(quiet-elapsed+20);return;}
    const viewport=window.innerHeight;
    const mobile=window.innerWidth<=800;
    const candidates=targets.map(({node,id})=>{
      const rect=node.getBoundingClientRect();
      const isTools=id==='about-tools';
      // A naturally aligned Tools visit is already settled. Do not catch
      // the next deliberate departure as if it were a first arrival.
      const target=isTools?(mobile?mobileToolLandingTarget(rect.height,viewport):0):null;
      if(isTools&&target!==null&&Math.abs(rect.top-target)<7){
        consumed.add(node);if(crossed)endJourney();
      }
      const delta=isTools&&crossed&&target!==null
        ? rect.top-target
        : isTools
        ? mobile
          ? mobileToolLandingDelta(rect.top,rect.height,viewport,
            consumed.has(node),scrollDirection)
          : (toolSnapDelta(rect.top,viewport,
            consumed.has(node),scrollDirection) ??
            // A modest momentum overshoot is still an arrival. The original
            // direction-specific helper rejected every desktop overshoot.
            naturalSectionLandingDelta(rect.top,viewport,
              consumed.has(node),scrollDirection))
        : naturalSectionLandingDelta(rect.top,viewport,
            consumed.has(node),scrollDirection);
      return {node,id,delta,isTools,target};
    }).filter(candidate=>candidate.delta!==null);
    candidates.sort((a,b)=>(crossed?Number(b.isTools)-Number(a.isTools):0)||Math.abs(a.delta)-Math.abs(b.delta));
    if(!candidates.length){endJourney();return;}
    if(!crossed)endJourney();
    const {node,id,delta,isTools,target}=candidates[0];
    // An interrupted Tools tween is not a completed visit. Allow a later
    // nearby rest to finish the landing; keep other section policies intact.
    if(!isTools)consumed.add(node);
    const start=window.scrollY;
    let lastCommandedY=start;
    const duration=Math.min(480,Math.max(235,Math.abs(delta)*1.07));
    const began=performance.now();
    previousBehavior=root.style.scrollBehavior;
    root.style.scrollBehavior='auto';
    const ease=t=>t*t*(3-2*t);
    const tick=now=>{
      if(disposed)return;
      // A native or programmatic scroll may advance the viewport while a
      // Capabilities settle is still in flight (including delayed frames).
      // Never let that stale destination pull a Tools arrival back a page.
      if(id==='about-capabilities'&&Math.abs(window.scrollY-lastCommandedY)>24){
        const tools=targets.find(candidate=>candidate.id==='about-tools')?.node;
        const r=tools?.getBoundingClientRect();
        if(r&&r.top<viewport*.62&&r.bottom>viewport*.35){
          frame=0;restoreBehavior();
          scrollDirection=Math.sign(window.scrollY-lastCommandedY);
          lastScrollY=window.scrollY;
          consumed.delete(node);
          queue();return;
        }
      }
      const t=Math.min(1,(now-began)/duration);
      // Track the live Tools edge if About finishes measuring mid-tween.
      const liveDelta=isTools&&target!==null
        ? window.scrollY+node.getBoundingClientRect().top-target-start : delta;
      const destination=start+liveDelta*ease(t);
      window.scrollTo(0,destination);
      lastCommandedY=window.scrollY;
      if(t<1)frame=requestAnimationFrame(tick);
      else{
        if(isTools&&target!==null&&Math.abs(node.getBoundingClientRect().top-target)<7)consumed.add(node);
        if(isTools)endJourney();
        frame=0;restoreBehavior();
      }
    };
    frame=requestAnimationFrame(tick);
  }
  function onScroll(){
    const y=window.scrollY;
    if(journey&&!frame&&!reduced.matches&&!document.querySelector('.jw-case-reader')){
      const offset=toolsOffset();
      const movement=y-lastScrollY;
      if(!crossed&&!consumed.has(toolsNode)&&offset!==null&&previousToolsOffset!==null&&
         ((movement>.5&&previousToolsOffset>0&&offset<=0)||
          (movement<-.5&&previousToolsOffset<0&&offset>=0)))crossed=true;
      previousToolsOffset=offset;
    }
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
    if(!frame)queue();
  }
  const onScrollEnd=()=>{if(!frame&&!touching)queue(wheelJourney?wheelQuiet:90);};
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('scrollend',onScrollEnd,{passive:true});
  window.addEventListener('wheel',onWheel,{passive:true,capture:true});
  window.addEventListener('touchstart',onTouchStart,{passive:true});
  window.addEventListener('touchend',onTouchEnd,{passive:true});
  window.addEventListener('touchcancel',onTouchEnd,{passive:true});
  window.addEventListener('pointerdown',userInput,{passive:true});
  window.addEventListener('keydown',onKey);
  return()=>{
    disposed=true;cancel();
    window.removeEventListener('scroll',onScroll);
    window.removeEventListener('scrollend',onScrollEnd);
    window.removeEventListener('wheel',onWheel,true);
    window.removeEventListener('touchstart',onTouchStart);
    window.removeEventListener('touchend',onTouchEnd);
    window.removeEventListener('touchcancel',onTouchEnd);
    window.removeEventListener('pointerdown',userInput);
    window.removeEventListener('keydown',onKey);
  };
}
