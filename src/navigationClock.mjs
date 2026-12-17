// Keep the authored ease and duration even when a renderer misses frames.
// GSAP's global ticker smooths long stalls, which can extend a page landing.
export function navigationClock({from, target, seconds, ease, seek, done,
  now = () => performance.now(), request = requestAnimationFrame, cancel = cancelAnimationFrame}) {
  const start = now();
  const duration = seconds * 1000;
  let frame, active = true;
  function tick() {
    if (!active) return;
    const t = duration > 0 ? Math.max(0, (now() - start) / duration) : 1;
    if (t >= 1) {
      active = false;
      seek(target);
      done();
      return;
    }
    seek(from + (target - from) * ease(t));
    if (active) frame = request(tick);
  }
  frame = request(tick);
  return {kill() { active = false; cancel(frame); }};
}
