/**
 * One interruptible settling controller for every post-Projects section.
 * Home/Projects still own their pinned, reversible 3D choreography.
 * Tools owns only its arrival gesture; a new gesture restores native scrolling.
 */
import {mobileToolLandingTarget} from './tools-soft-snap.js';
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

// Detect a boundary crossed during one native gesture, even if its momentum
// carries the viewport beyond the normal near-edge settling window.
export function crossedSectionLanding(previous,current) {
  return Number.isFinite(previous)&&Number.isFinite(current)&&
    ((previous>0&&current<=0)||(previous<0&&current>=0));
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
  let pendingToolsArrival=false;
  let arrivalInput=null, touchOrigin=null, wheelAt=-Infinity, exitReadyAt=0;
  let lastWheelMagnitude=0, wheelDirection=0, wheelTotal=0;
  let toolsLanding=false;
  const blocked=()=>reduced.matches||document.querySelector('.jw-case-reader');
  const iconInput=event=>event.target?.closest?.('.jw-about-tools__item');
  // The same 12px vertical intent / 1.25 direction ratio and fixed 220ms
  // landing grace used by the established Projects arrival.
  const approaching=(offset,dy)=>Number.isFinite(offset)&&Math.abs(offset)>7&&
    Math.sign(offset)===Math.sign(dy)&&Math.abs(offset)<=window.innerHeight*.68;
  const toolsNode=targets.find(candidate=>candidate.id==='about-tools')?.node;
  function toolsOffset(){
    if(!toolsNode)return null;
    const r=toolsNode.getBoundingClientRect();
    const target=window.innerWidth<=800
      ? mobileToolLandingTarget(r.height,window.innerHeight) ?? 0 : 0;
    return r.top-target;
  }
  let previousToolsOffset=toolsOffset();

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
    toolsLanding=false;
    restoreBehavior();
  }
  function userInput(){
    lastInput=performance.now();
    cancel();
  }
  function onTouchStart(event){
    touching=true;
    userInput();
    arrivalInput=null;pendingToolsArrival=false;
    const p=event.touches?.length===1?event.touches[0]:null;
    touchOrigin=p&&!blocked()&&!(window.innerWidth>600&&iconInput(event))
      ? {x:p.clientX,y:p.clientY,offset:toolsOffset(),claimed:false}:null;
  }
  function onTouchMove(event){
    if(!touchOrigin||event.touches?.length!==1||blocked())return;
    const p=event.touches[0],dx=p.clientX-touchOrigin.x,dy=touchOrigin.y-p.clientY;
    if(!touchOrigin.claimed&&Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)*1.25){
      arrivalInput='native-touch';
      if(approaching(touchOrigin.offset,dy)&&Math.abs(touchOrigin.offset)>24)consumed.delete(toolsNode);
      if(approaching(touchOrigin.offset,dy)&&!consumed.has(toolsNode)&&event.cancelable){
        touchOrigin.claimed=true;arrivalInput='touch';pendingToolsArrival=true;
      }
    }
    if(touchOrigin.claimed&&event.cancelable)event.preventDefault();
  }
  function onTouchEnd(){
    touching=false;lastInput=performance.now();
    const claimed=touchOrigin?.claimed;touchOrigin=null;
    if(claimed||pendingToolsArrival){forceToolsLanding();return;}
    queue();
  }
  function onTouchCancel(){touching=false;touchOrigin=null;lastInput=performance.now();queue();}
  function onWheel(event){
    const now=performance.now(),gap=now-wheelAt;
    const unit=event.deltaMode===1?16:event.deltaMode===2?window.innerHeight:1;
    const dy=(event.deltaY||0)*unit,dx=(event.deltaX||0)*unit;
    if(blocked()||event.ctrlKey||event.metaKey||event.shiftKey||iconInput(event)||Math.abs(dy)<=Math.abs(dx)*1.25){
      if(!toolsLanding)userInput();return;
    }
    const magnitude=Math.abs(dy),dir=Math.sign(dy);
    const fresh=gap>150||dir!==wheelDirection||
      (gap>45&&magnitude>=8&&magnitude>lastWheelMagnitude*2.5);
    wheelTotal=fresh?magnitude:wheelTotal+magnitude;
    wheelAt=now;lastWheelMagnitude=magnitude;wheelDirection=dir;
    if(arrivalInput==='wheel'&&(toolsLanding||now<exitReadyAt||!fresh)){
      if(event.cancelable)event.preventDefault();return;
    }
    if(arrivalInput==='wheel'){arrivalInput=null;pendingToolsArrival=false;}
    const offset=toolsOffset();
    if(fresh&&approaching(offset,dy)&&Math.abs(offset)>24)consumed.delete(toolsNode);
    if(wheelTotal>=8&&!consumed.has(toolsNode)&&approaching(offset,dy)&&event.cancelable){
      event.preventDefault();arrivalInput='wheel';pendingToolsArrival=true;
      forceToolsLanding();return;
    }
    arrivalInput='native-wheel';userInput();
  }
  function forceToolsLanding(){
    if(blocked()||!toolsNode)return;
    cancel();pendingToolsArrival=true;trySnap(true);
  }
  function onKey(event){
    if(!['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key))return;
    arrivalInput=null;pendingToolsArrival=false;userInput();
    if(blocked()||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.target?.closest?.('input, textarea, select, button, a, [contenteditable]'))return;
    const dy=['ArrowUp','PageUp'].includes(event.key)||(event.key===' '&&event.shiftKey)?-1:1;
    if(event.key==='Home'||event.key==='End')return;
    const offset=toolsOffset();
    if(approaching(offset,dy)&&Math.abs(offset)>24)consumed.delete(toolsNode);
    if(approaching(offset,dy)&&!consumed.has(toolsNode)&&event.cancelable){
      event.preventDefault();forceToolsLanding();
    }
  }
  function queue(delay=215){
    if(disposed||reduced.matches)return;
    if(timer)clearTimeout(timer);
    timer=window.setTimeout(trySnap,delay);
  }
  function trySnap(force=false){
    timer=0;
    if(disposed||frame||touching||reduced.matches||
       document.querySelector('.jw-case-reader'))return;
    // Browser scrollend and the quiet timer both wait until native inertia
    // finishes; immediate wheel/touch input always cancels any prior tween.
    const elapsed=performance.now()-lastInput;
    if(!force&&elapsed<215){queue(215-elapsed+20);return;}
    const viewport=window.innerHeight;
    const mobile=window.innerWidth<=800;
    const candidates=targets.map(({node,id})=>{
      const rect=node.getBoundingClientRect();
      const isTools=id==='about-tools';
      // Only the alignment differs; use the same settling policy for every section.
      const target=isTools&&mobile
        ? mobileToolLandingTarget(rect.height,viewport) ?? 0 : 0;
      const offset=rect.top-target;
      if(isTools&&Math.abs(offset)<7&&!pendingToolsArrival)consumed.add(node);
      const delta=isTools&&pendingToolsArrival&&!consumed.has(node)
        ? offset : naturalSectionLandingDelta(offset,viewport,
          consumed.has(node),scrollDirection);
      return {node,id,delta,isTools,target};
    }).filter(candidate=>candidate.delta!==null);
    if(pendingToolsArrival&&toolsNode&&consumed.has(toolsNode)){
      pendingToolsArrival=false;
      return;
    }
    candidates.sort((a,b)=>
      (pendingToolsArrival?Number(b.isTools)-Number(a.isTools):0)||
      Math.abs(a.delta)-Math.abs(b.delta));
    if(!candidates.length){if(arrivalInput==='native-touch'||arrivalInput==='native-wheel')arrivalInput=null;return;}
    const {node,id,delta,isTools,target}=candidates[0];
    // An interrupted Tools tween is not a completed visit. Allow a later
    // nearby rest to finish the landing; keep other section policies intact.
    if(!isTools)consumed.add(node);
    toolsLanding=isTools;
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
        if(isTools&&target!==null&&Math.abs(node.getBoundingClientRect().top-target)<7){
          consumed.add(node);
          pendingToolsArrival=false;
          exitReadyAt=performance.now()+220;
          if(arrivalInput!=='wheel')arrivalInput=null;
        }
        toolsLanding=false;
        frame=0;restoreBehavior();
      }
    };
    frame=requestAnimationFrame(tick);
  }
  function onScroll(){
    const y=window.scrollY;
    if(Math.abs(y-lastScrollY)>.5&&!frame)
      scrollDirection=Math.sign(y-lastScrollY);
    const moved=Math.abs(y-lastScrollY)>.5;
    lastScrollY=y;
    const currentToolsOffset=toolsOffset();
    if(moved&&!frame&&!blocked()&&toolsNode&&!consumed.has(toolsNode)&&
       (arrivalInput==='native-touch'||arrivalInput==='native-wheel')&&
       crossedSectionLanding(previousToolsOffset,currentToolsOffset)){
      pendingToolsArrival=true;
      if(arrivalInput==='native-wheel')arrivalInput='wheel';
    }
    previousToolsOffset=currentToolsOffset;
    const viewport=window.innerHeight;
    for(const {node,id} of targets){
      const rect=node.getBoundingClientRect();
      const target=id==='about-tools'&&window.innerWidth<=800
        ? mobileToolLandingTarget(rect.height,viewport) ?? 0 : 0;
      const rearm=rearmNaturalLanding(id,rect.top-target,viewport,
        Math.max(0,root.scrollHeight-viewport-(y+rect.top-target)));
      if(rearm&&!(id==='about-tools'&&pendingToolsArrival))consumed.delete(node);
    }
    if(pendingToolsArrival&&!frame&&!touching&&arrivalInput!==null){forceToolsLanding();return;}
    if(!frame)queue();
  }
  const onScrollEnd=()=>{if(!frame&&!touching)queue(90);};
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('scrollend',onScrollEnd,{passive:true});
  window.addEventListener('wheel',onWheel,{passive:false,capture:true});
  window.addEventListener('touchstart',onTouchStart,{passive:true});
  window.addEventListener('touchmove',onTouchMove,{passive:false});
  window.addEventListener('touchend',onTouchEnd,{passive:true});
  window.addEventListener('touchcancel',onTouchCancel,{passive:true});
  window.addEventListener('pointerdown',userInput,{passive:true});
  window.addEventListener('keydown',onKey);
  return()=>{
    disposed=true;cancel();
    window.removeEventListener('scroll',onScroll);
    window.removeEventListener('scrollend',onScrollEnd);
    window.removeEventListener('wheel',onWheel,true);
    window.removeEventListener('touchstart',onTouchStart);
    window.removeEventListener('touchmove',onTouchMove);
    window.removeEventListener('touchend',onTouchEnd);
    window.removeEventListener('touchcancel',onTouchCancel);
    window.removeEventListener('pointerdown',userInput);
    window.removeEventListener('keydown',onKey);
  };
}
