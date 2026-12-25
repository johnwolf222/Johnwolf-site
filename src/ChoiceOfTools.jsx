import React, {useEffect, useRef, useState} from 'react';
import {sequenceFocus, sequenceY} from './ScrollLabMotion.mjs';
import {wrapToolIndex, toolWheelPose, toolStepsFromDrag} from './about/tool-wheel-geometry.js';
import './ChoiceOfTools.css';

// Reference artwork and approved descriptions are kept in their original order.
// Claude and JavaScript marks remain local SVG assets, not network downloads.
export const CHOICE_OF_TOOLS = [
  { id: 'illustrator', name: 'Adobe Illustrator', src: '/tools/illustrator.webp',
    detail: 'Vector artwork, logos, icons, and complete brand identity systems.' },
  { id: 'claude', name: 'Claude', src: '/tools/claude.svg',
    detail: 'Thoughtful AI assistance for writing, researching, and developing ideas.' },
  { id: 'procreate', name: 'Procreate', src: '/tools/procreate.webp',
    detail: 'Hand-drawn illustration, sketching, and painting on the iPad.' },
  { id: 'canva', name: 'Canva', src: '/tools/canva.webp',
    detail: 'Quick visual concepts, social graphics, and presentation layouts.' },
  { id: 'figma', name: 'Figma', src: '/tools/figma.webp',
    detail: 'Interface design, interactive prototypes, and collaborative design systems.' },
  { id: 'github', name: 'GitHub', src: '/tools/github.webp',
    detail: 'Version control and collaboration throughout website development.' },
  { id: 'javascript', name: 'JavaScript', src: '/tools/javascript.svg',
    detail: 'Programming interactive websites, responsive features, and motion.' },
  { id: 'chatgpt', name: 'ChatGPT', src: '/tools/chatgpt.webp',
    detail: 'Creative research, brainstorming, writing, and problem solving.' },
  { id: 'photoshop', name: 'Adobe Photoshop', src: '/tools/photoshop.webp',
    detail: 'Image editing, retouching, compositing, and digital artwork.' },
];

export default function ChoiceOfTools() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 600px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 600px)');
    const sync = () => setMobile(query.matches);
    query.addEventListener('change', sync);
    sync();
    return () => query.removeEventListener('change', sync);
  }, []);
  const wheelRef = useRef(null);
  const buttonsRef = useRef([]);
  const dragRef = useRef(null);
  const suppressClickUntil = useRef(0);
  const activeTool = CHOICE_OF_TOOLS[selectedIndex];

  const stageRef = useRef(null);
  const [focus, setFocus] = useState(0);
  const [stageOpacity,setStageOpacity]=useState(1);
  // A short landscape viewport may have a 510px sticky stage. Its
  // actual rendered height determines the last stable tool position.
  const stickyTravel = node => Math.max(1,node.offsetHeight -
    (node.querySelector('.jw-tools-scroll-stage')?.offsetHeight || window.innerHeight));
  const seek = index => {
    const node=stageRef.current;
    if(!node)return;
    const start=window.scrollY+node.getBoundingClientRect().top;
    window.scrollTo({top:sequenceY(index,start,start+stickyTravel(node),CHOICE_OF_TOOLS.length),behavior:'smooth'});
  };
  useEffect(()=>{
    let frame=0;
    const update=()=>{
      frame=0;
      const node=stageRef.current;if(!node)return;
      const start=window.scrollY+node.getBoundingClientRect().top;
      const next=sequenceFocus(window.scrollY,start,start+stickyTravel(node),CHOICE_OF_TOOLS.length);
      const exit=start+stickyTravel(node);
      setStageOpacity(Math.max(0,1-Math.max(0,(window.scrollY-exit)/(window.innerHeight*.32))));
      setFocus(next);
      setSelectedIndex(Math.round(next));
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule,{passive:true});
    const observer=new ResizeObserver(schedule);if(stageRef.current)observer.observe(stageRef.current);
    update();
    return()=>{window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);observer.disconnect();cancelAnimationFrame(frame);};
  },[]);
  const onKeyDown=event=>{
    const delta=['ArrowUp','ArrowLeft'].includes(event.key)?-1:['ArrowDown','ArrowRight'].includes(event.key)?1:0;
    if(!delta&&!['Home','End'].includes(event.key))return;
    event.preventDefault();
    const next=event.key==='Home'?0:event.key==='End'?CHOICE_OF_TOOLS.length-1:Math.max(0,Math.min(CHOICE_OF_TOOLS.length-1,selectedIndex+delta));
    seek(next);buttonsRef.current[next]?.focus({preventScroll:true});
  };
  return (
    <section id="about-tools" ref={stageRef} className="jw-about-tools"
      aria-labelledby="jw-about-tools-heading" data-active-tool={activeTool.id}>
      <div className="jw-tools-scroll-stage" style={{opacity:stageOpacity}}>
      <div className="jw-about-tools__glow" aria-hidden="true"/>
      <h3 id="jw-about-tools-heading" className="jw-about-tools__heading">
        <span>MY </span><span>CHOICE OF TOOLS</span>
      </h3>
      <div className="jw-about-tools__head-anchor" aria-hidden="true"/>
      <div className="jw-about-tools__detail"
        role="status" aria-live="polite" aria-atomic="true">
        <h4 key={activeTool.id} className="jw-about-tools__name">
          {activeTool.name}
        </h4>
        <p key={activeTool.id + '-detail'} className="jw-about-tools__description">
          {activeTool.detail}
        </p>
        <p className="jw-about-tools__hint" aria-hidden="true">SCROLL TO EXPLORE</p>
      </div>
      <div className="jw-about-tools__wheel" ref={wheelRef}
        role="group" aria-label="Tools wheel: scroll vertically, select a tool, or use arrow keys">
        {CHOICE_OF_TOOLS.map((tool, index) => {
          const pose = toolWheelPose(index, focus, CHOICE_OF_TOOLS.length);
          return <button key={tool.id} type="button"
            ref={el => { buttonsRef.current[index] = el; }}
            className={'jw-about-tools__item' +
              (index === selectedIndex ? ' is-selected' : '')}
            style={{
              '--jw-side-x': pose.sideX, '--jw-side-y': pose.sideY,
              '--jw-bottom-x': pose.bottomX, '--jw-bottom-y': pose.bottomY,
              '--jw-mobile-x': pose.mobileX, '--jw-mobile-y': pose.mobileY,
              '--jw-arc-scale': mobile ? pose.mobileScale : pose.scale, '--jw-arc-opacity': mobile ? pose.mobileOpacity : pose.opacity,
              '--jw-arc-rotation': mobile ? '0deg' : pose.rotation,
              '--jw-arc-z': pose.z,
              pointerEvents: (mobile ? pose.mobileVisible : pose.visible) ? 'auto' : 'none',
            }}
            aria-label={'Select ' + tool.name}
            aria-pressed={index === selectedIndex}
            tabIndex={(mobile ? pose.mobileVisible : pose.visible) ? 0 : -1}
            aria-hidden={mobile ? !pose.mobileVisible : undefined}
            onKeyDown={onKeyDown}
            onClick={() => seek(index)}>
            <img className="jw-about-tools__logo" src={tool.src} alt=""
              loading="lazy" decoding="async" draggable={false}/>
          </button>;
        })}
      </div>
      </div>
    </section>
  );
}