import { localRippleGeometry } from './ScrollLabMotion.mjs';
// The original Home letter wave and About ink-only story remain in place.
// This supplements those with the visible nearby UI artwork and text.
const targets = [
 '.jw-projects-stage__information h2','.jw-projects-stage__details h3',
 '.jw-projects-stage__details p','.jw-projects-stage__count',
 '.jw-projects-stage__card img','.jw-logo-spotlight-mark img',
 '.jw-logo-spotlight-caption','.jw-logo-application-card img','.jw-about-heading',
 '.jw-about-line','.jw-about-message > p','.jw-about-bilateral-word',
 '.jw-about-capabilities__phrase','.jw-about-capabilities__dot',
 '.jw-about-tools__heading','.jw-about-tools__name','.jw-about-tools__description',
 '.jw-about-tools__hint','.jw-about-tools__logo',
 '#contact .contact-copy .kicker','#contact .contact-copy h2',
 '#contact .contact-copy > p'
].join(',');
export function installLocalHeadRipple(){
 let animations=[];
 let sequence=0;
 const stop=()=>{for(const a of animations)a.cancel();animations=[];};
 const trigger=origin=>{
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
     !Number.isFinite(origin?.x)||!Number.isFinite(origin?.y))return;
  stop();
  const w=window.innerWidth,h=window.innerHeight;
  const radius=Math.min(920,Math.hypot(w,h)*.82);
  for(const node of document.querySelectorAll(targets)){
   if(typeof node.animate!=='function')continue;
   const r=node.getBoundingClientRect();
   if(!r.width||!r.height||r.bottom<=0||r.top>=h||r.right<=0||r.left>=w)continue;
   let visible=true;
   for(let el=node;el&&el!==document.body;el=el.parentElement){
    const s=getComputedStyle(el);
    if(s.visibility==='hidden'||s.display==='none'||Number(s.opacity)<.08){visible=false;break;}
   }
   if(!visible)continue;
   const p=localRippleGeometry(origin,{x:(r.left+r.right)/2,y:(r.top+r.bottom)/2},radius);
   if(p.strength<.06)continue;
   const power=(node.matches('img')?13:18)*p.strength;
   const frames=[0,.19,.43,.67,1].map((offset,i)=>{
    const wave=[0,1,-.31,.13,0][i];
    return {offset,translate:(p.ux*power*wave).toFixed(2)+'px '+(p.uy*power*wave).toFixed(2)+'px',
     scale:String(1+.034*p.strength*wave)};
   });
   // Individual translate/scale compose with the existing scroll-driven transform.
   // No overlay, filters, color change, layout mutation or interaction blocking.
   const animation=node.animate(frames,{duration:840,delay:p.delay,easing:'ease-in-out',fill:'none',composite:'add'});
   animations.push(animation);
  }
  // Non-persistent diagnostic of genuine, ray-tested head interactions.
  const head=document.querySelector(".jw-continuous-head");
  if(head){head.dataset.rippleCount=String(++sequence);head.dataset.rippleTargets=String(animations.length);}
 };
 return {trigger,stop};
}