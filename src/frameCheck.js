// Sample presentation opportunities, not GPU completion. Ignore hidden time.
export function measure() {
  const root = document.documentElement;
  let samples = [], last, start;
  function reset() { samples = []; last = start = undefined; }
  function sample(now) {
    if (document.hidden) { reset(); return; }
    if (start === undefined) start = now;
    if (last !== undefined && now > last) samples.push(now - last);
    last = now;
    if (now - start >= 5000 && samples.length) {
      const elapsed = now - start;
      samples.sort((a,b)=>a-b);
      root.dataset.frameSample = JSON.stringify({
        frames: samples.length,
        elapsedMs: Math.round(elapsed),
        fps: Number((1000*samples.length/elapsed).toFixed(1)),
        p95Ms: Math.round(samples[Math.ceil(.95*samples.length)-1]),
        over50ms: samples.filter(ms=>ms>50).length
      });
      reset();
    }
    frame=requestAnimationFrame(sample);
  }
  document.addEventListener('visibilitychange',()=>{
    reset();
    if (!document.hidden) run();
  });
  let frame;
  function run() {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(sample);
  }
  if (!document.hidden) run();
}
