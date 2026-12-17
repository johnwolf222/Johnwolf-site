import React, { useLayoutEffect, useRef } from 'react';
import './AboutLogoCounterflow.css';

// Existing standalone artwork; each row owns six distinct logos.
const ROWS = [
  [['coffeeology','Coffeeology'],['crane-chow','Crane Chow'],
   ['elite-dominion','Elite Dominion'],['hasty-movers','Hasty Movers'],
   ['hoplock','HopLock'],['inkzilla','Inkzilla']],
  [['lander','Lander'],['motivx','MotivX'],['nurush','NURUSH'],
   ['union-church','The Union Church'],['victor-valor','Victor Valor'],
   ['vyra-studios','Vyra Studios']],
];
const mod = (value, period) => ((value % period) + period) % period;

export default function AboutLogoCounterflow() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const strip = ref.current;
    const section = strip?.closest('.jw-about-experience');
    const intro = section?.querySelector('.jw-about-statement');
    const stack = intro?.querySelector('.jw-about-type-stack');
    const story = section?.querySelector('.jw-about-story-messages');
    const first = story?.querySelector('[data-story="1"]');
    if (!strip || !section || !intro || !stack || !story || !first) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const tracks = [...strip.querySelectorAll('.jw-logo-track')];
    let frame = 0;
    let periods = [];
    const measurePeriods = () => {
      periods = tracks.map(track => track.firstElementChild?.getBoundingClientRect().width || 0);
    };
    const position = () => {
      // Both title and article already have approved positions. Use their
      // existing gap, ignoring the intro's scroll-derived translation.
      const titleEnd = intro.offsetTop + stack.getBoundingClientRect().bottom
        - intro.getBoundingClientRect().top;
      const storyStart = story.offsetTop + first.offsetTop;
      const available = Math.max(0, storyStart - titleEnd);
      const gap = Math.min(14, available * .08);
      const maxRow = Math.min(94, Math.max(48, window.innerWidth * .075));
      const row = Math.max(0, Math.min(maxRow, (available - gap * 3) / 2));
      strip.style.setProperty('--jw-logo-height', row + 'px');
      strip.style.setProperty('--jw-logo-gap', gap + 'px');
      strip.style.top = (titleEnd + Math.max(0, (available - row * 2 - gap) / 2)) + 'px';
      strip.style.visibility = row >= 12 ? 'visible' : 'hidden';
    };
    const render = () => {
      frame = 0;
      if (reduced.matches) {
        tracks.forEach(track => { track.style.transform = ''; });
        return;
      }
      const vh = Math.max(1, window.innerHeight);
      const rect = strip.getBoundingClientRect();
      // No transform writes far outside the viewport. The absolute scroll
      // phase is restored before entry in either direction.
      if (rect.bottom < -160 || rect.top > vh + 160) return;
      const distance = vh - rect.top;
      tracks.forEach((track, i) => {
        const period = periods[i];
        if (!period) return;
        const phase = mod(distance / (vh * .85) * period, period);
        const x = i === 0 ? phase - period : -phase;
        track.style.transform = 'translate3d(' + x + 'px,0,0)';
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(render); };
    const layout = () => { position(); measurePeriods(); schedule(); };
    const observer = new ResizeObserver(layout);
    [section, intro, stack, story, first].forEach(node => observer.observe(node));
    const periodObserver = new ResizeObserver(() => { measurePeriods(); schedule(); });
    tracks.forEach(track => periodObserver.observe(track.firstElementChild));
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', layout, {passive: true});
    section.addEventListener('jw-about-layout-change', layout);
    reduced.addEventListener('change', layout);
    document.fonts?.ready.then(() => { if (strip.isConnected) layout(); });
    layout();
    return () => {
      observer.disconnect();
      periodObserver.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', layout);
      section.removeEventListener('jw-about-layout-change', layout);
      reduced.removeEventListener('change', layout);
    };
  }, []);
  return (
    <div ref={ref} className="jw-about-logo-counterflow" role="group"
      aria-label="Selected brand identities designed by John Wolf">
      {ROWS.map((logos, index) => (
        <div className="jw-logo-row" key={index}>
          <div className="jw-logo-track">
            {[false, true].map(copy => (
              <div className="jw-logo-group" key={String(copy)}
                aria-hidden={copy ? true : undefined}>
                {logos.map(([id, name]) => (
                  <div className="jw-logo-slot" key={id}>
                    <img src={'/logos/' + id + '.webp'} alt={copy ? '' : name}
                      loading="lazy" draggable={false} decoding="async"/>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
