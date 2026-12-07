// No React, Three.js, GSAP or application imports before this boundary.
const shell=document.getElementById('jwv-critical-shell');
const evidence=window.__jwvStartupEvidence={lcp:[],longTasks:[],marks:{},supported:PerformanceObserver.supportedEntryTypes||[]};
function mark(name){performance.mark(name);evidence.marks[name]=performance.now();}
function observe(type,store,convert){
 if(!evidence.supported.includes(type))return;
 try{new PerformanceObserver(list=>{
   for(const entry of list.getEntries())if(store.length<300)store.push(convert(entry));
 }).observe({type,buffered:true});}catch{}
}
observe('largest-contentful-paint',evidence.lcp,e=>({startTime:e.startTime,renderTime:e.renderTime,loadTime:e.loadTime,size:e.size,url:(e.url||'').startsWith('data:')?'embedded-data':e.url,tag:e.element?.tagName,id:e.element?.id,className:e.element?.getAttribute('class')}));
observe('longtask',evidence.longTasks,e=>({startTime:e.startTime,duration:e.duration}));
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const active=!!shell&&matchMedia('(max-width:700px)').matches&&(!location.hash||location.hash==='#home'||location.hash==='#top');
async function start(){
 if(active){
  const portrait=document.getElementById('jwv-shell-portrait');
  try{await Promise.race([portrait.decode(),new Promise(resolve=>setTimeout(resolve,1500))]);}catch{}
  await frame();await frame();
  mark('jwv-shell-paint-opportunity');
 }else shell?.remove();
 mark('jwv-app-import-start');
 try{await import('./main.jsx');mark('jwv-app-import-complete');}
 catch(error){mark('jwv-app-import-failed');console.error(error);throw error;}
}
if(active){
 const ready=()=>{
  const root=document.getElementById('root');
  if(!root?.querySelector('#home')||!document.querySelector('.jw-new-home__head-fallback'))return;
  observer.disconnect();
  mark('jwv-app-dom-ready');
  frame().then(frame).then(()=>{
   shell.remove();
   document.getElementById('jwv-shell-css')?.remove();
   mark('jwv-shell-handoff');
  });
 };
 const observer=new MutationObserver(ready);
 observer.observe(document.body,{childList:true,subtree:true});
}
start();
