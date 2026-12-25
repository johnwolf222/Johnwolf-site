import React,{useEffect,useRef,useState} from 'react';
import {logoShowcaseFocus,logoPose,logoApplicationPose} from './ScrollLabMotion.mjs';
import applications from './LogoApplicationArt.json';
import './AboutLogoCounterflow.css';
const LOGOS=[
 ['coffeeology','Coffeeology'],['hasty-movers','Hasty Movers'],['inkzilla','Inkzilla'],
 ['lander','Lander'],['nurush','NURUSH'],['union-church','The Union Church'],['vyra-studios','Vyra Studios']
];
export default function AboutLogoCounterflow(){
 const ref=useRef(null); const [focus,setFocus]=useState(-1);
 useEffect(()=>{
  let frame=0;const update=()=>{frame=0;const el=ref.current;if(!el||document.documentElement.dataset.tabletRotating==="true")return;
   const section=el.closest('.jw-about-experience');
   const relative=-section.getBoundingClientRect().top/Math.max(1,window.innerHeight);
   setFocus(logoShowcaseFocus(relative,LOGOS.length));};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  const section=ref.current?.closest('.jw-about-experience');
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});section?.addEventListener('jw-tablet-rotation-restored',schedule);update();
  return()=>{window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);section?.removeEventListener('jw-tablet-rotation-restored',schedule);cancelAnimationFrame(frame);};
 },[]);
 const current=Math.max(0,Math.min(LOGOS.length-1,Math.round(focus)));
 const captionOpacity=Math.max(0,Math.min(1,(.21-Math.abs(focus-current))/.10));
 const active=focus>-.98&&focus<LOGOS.length;
 return <div className="jw-about-logo-counterflow jw-logo-spotlight" ref={ref} data-active-logo={active?LOGOS[current][0]:''} aria-label="Selected original brand identities and applications">
  <div className="jw-logo-spotlight-stage" aria-hidden={!active}>
   <div className="jw-logo-spotlight-mark">
    {LOGOS.map(([id,name],i)=>{const p=logoPose(focus,i);return <img key={id} src={'/logos/'+id+'.webp'} alt={i===current?name:''} aria-hidden={i!==current} loading="eager" draggable={false} style={{opacity:p.opacity,transform:'translate3d(0,'+p.y+'svh,0) scale('+p.scale+')'}}/>;})}
   </div>
   <div className="jw-logo-spotlight-caption" style={{opacity:captionOpacity}}>{LOGOS[current][1]}</div>
   <div className="jw-logo-application-cards">
    {LOGOS.flatMap(([id,name],i)=>(applications[id]||[]).map((art,j)=>{
     const side=j===0?-1:1; const solo=applications[id].length===1; const p=logoApplicationPose(focus,i,side);
     return <div key={id+'-'+j} className={'jw-logo-application-card '+(solo?'is-solo':side<0?'is-left':'is-right')} data-brand={id} data-side={side} aria-hidden={i!==current} style={{opacity:p.opacity,transform:'translate3d('+p.x+'vw,0,0) scale('+p.scale+')'}}>
       <img src={art.localUrl || art.url} alt={i===current?name+' brand application '+(j+1):''} loading="eager" decoding="async" draggable={false}/>
     </div>;
    }))}
   </div>
   {active && <a className="jw-logo-spotlight-contact" href="#contact">Let’s work together <span aria-hidden="true">↗</span></a>}
  </div>
 </div>;
}