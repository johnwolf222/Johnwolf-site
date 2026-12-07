import React, {useEffect, useRef, useState} from 'react';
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
  const sectionRef = useRef(null);
  const [artworkRequested, setArtworkRequested] = useState(false);
  // Keep these nine later-section images off the initial Home network path.
  // Prewarm the entire wheel before it becomes visible, including icons
  // that are currently rotated out of view. The fixed button geometry stays.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver !== 'function') {
      setArtworkRequested(true);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setArtworkRequested(true);
        observer.disconnect();
      }
    }, {rootMargin: '1200px 0px'});
    observer.observe(section);
    return () => observer.disconnect();
  }, []);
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

  const rotate = delta => setSelectedIndex(current =>
    wrapToolIndex(current + delta, CHOICE_OF_TOOLS.length));

  // Wheel and trackpad scrolling rotates only when actually over an icon.
  // Elsewhere, the page keeps its approved natural scrolling and snap.
  useEffect(() => {
    const wheel = wheelRef.current;
    if (!wheel) return undefined;
    let accumulated = 0;
    let latest = 0;
    const onWheel = event => {
      if (!event.target.closest('.jw-about-tools__item')) return;
      event.preventDefault();
      const now = performance.now();
      if (now - latest > 320) accumulated = 0;
      latest = now;
      accumulated += event.deltaY;
      const steps = Math.trunc(accumulated / 65);
      if (steps) {
        rotate(Math.max(-3, Math.min(3, steps)));
        accumulated -= steps * 65;
      }
    };
    wheel.addEventListener('wheel', onWheel, {passive: false});
    return () => wheel.removeEventListener('wheel', onWheel);
  }, []);

  const onPointerDown = event => {
    if ((!mobile && !event.target.closest('.jw-about-tools__item')) ||
        (event.pointerType === 'mouse' && event.button !== 0) || !event.isPrimary) return;
    dragRef.current = {id: event.pointerId, x: event.clientX, y: event.clientY,
      horizontal: mobile, index: selectedIndex, moving: false};
  };
  const onPointerMove = event => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const traveled = drag.horizontal ? drag.x - event.clientX : drag.y - event.clientY;
    const cross = drag.horizontal ? drag.y - event.clientY : drag.x - event.clientX;
    if (!drag.moving && (Math.abs(traveled) < 12 || Math.abs(traveled) <= Math.abs(cross))) return;
    if (!drag.moving) {
      drag.moving = true;
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
    }
    const steps = toolStepsFromDrag(traveled);
    setSelectedIndex(wrapToolIndex(drag.index + steps, CHOICE_OF_TOOLS.length));
  };
  const onPointerUp = event => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    const distance = drag.horizontal ? drag.x - event.clientX : drag.y - event.clientY;
    const cross = drag.horizontal ? drag.y - event.clientY : drag.x - event.clientX;
    if (drag.moving || (Math.abs(distance) > 12 && Math.abs(distance) > Math.abs(cross))) {
      const steps = toolStepsFromDrag(distance) ||
        (Math.abs(distance) >= 28 ? Math.sign(distance) : 0);
      setSelectedIndex(wrapToolIndex(drag.index + steps, CHOICE_OF_TOOLS.length));
      suppressClickUntil.current = performance.now() + 350;
    }
    if (event.currentTarget.hasPointerCapture?.(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const onPointerCancel = () => { dragRef.current = null; };
  const onKeyDown = event => {
    const delta = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 :
      event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : 0;
    if (!delta && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 :
      event.key === 'End' ? CHOICE_OF_TOOLS.length - 1 :
      wrapToolIndex(selectedIndex + delta, CHOICE_OF_TOOLS.length);
    setSelectedIndex(next);
    buttonsRef.current[next]?.focus();
  };

  return (
    <section ref={sectionRef} id="about-tools" className="jw-about-tools"
      aria-labelledby="jw-about-tools-heading" data-active-tool={activeTool.id}
      onFocusCapture={() => setArtworkRequested(true)}>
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
        <p className="jw-about-tools__hint" aria-hidden="true">{mobile ? 'SWIPE LEFT OR RIGHT TO ROTATE' : 'SWIPE UP OR DOWN TO ROTATE'}</p>
      </div>
      <div className="jw-about-tools__wheel" ref={wheelRef}
        role="group" aria-label={mobile ? 'Tools wheel: swipe left or right, tap an icon, or use arrow keys' : 'Tools wheel: swipe vertically, click an icon, or use arrow keys'}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove}
        onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}>
        {CHOICE_OF_TOOLS.map((tool, index) => {
          const pose = toolWheelPose(index, selectedIndex, CHOICE_OF_TOOLS.length);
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
            onFocus={event => {
              if (event.currentTarget.matches(':focus-visible'))
                setSelectedIndex(index);
            }}
            onClick={() => {
              if (performance.now() < suppressClickUntil.current) return;
              setSelectedIndex(index);
            }}>
            <img className="jw-about-tools__logo" src={artworkRequested ? tool.src : undefined} alt=""
              loading="eager" decoding="async" draggable={false}/>
          </button>;
        })}
      </div>
    </section>
  );
}
