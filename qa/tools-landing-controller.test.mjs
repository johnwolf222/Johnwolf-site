import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
const source=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const compile=new Function("window","document","performance","requestAnimationFrame","cancelAnimationFrame","clearTimeout",source('../src/about/tools-soft-snap.js').replace(/export /g,"")+source('../src/about/section-boundary-snap.js').replace(/^import .*;\n/m,"").replace(/export /g,"")+"\nreturn installSectionBoundarySnap;");
function fixture(width,height,panelHeight,initialTop,withCapabilities=false){
 let now=0,y=1000-initialTop,id=0;
 const timers=new Map(),frames=new Map(),listeners=new Map();
 const node={getBoundingClientRect:()=>({top:1000-y,bottom:1000-y+panelHeight,height:panelHeight})};
 const capabilities={getBoundingClientRect:()=>({top:1000-y-height,bottom:1000-y,height})};
 const root={style:{scrollBehavior:"smooth"},scrollHeight:4000};
 const doc={documentElement:root,getElementById:n=>n==="about-tools"?node:n==="about-capabilities"&&withCapabilities?capabilities:null,querySelector:()=>null};
 const emit=(n,e={})=>{for(const f of listeners.get(n)??[])f(e)};
 const win={innerWidth:width,innerHeight:height,get scrollY(){return y},matchMedia:()=>({matches:false}),setTimeout:(f,d)=>{timers.set(++id,{f,at:now+d});return id},addEventListener:(n,f)=>{if(!listeners.has(n))listeners.set(n,new Set());listeners.get(n).add(f)},removeEventListener:(n,f)=>listeners.get(n)?.delete(f),scrollTo:(x,z)=>{y=z;emit("scroll")}};
 const dispose=compile(win,doc,{now:()=>now},f=>{frames.set(++id,f);return id},i=>frames.delete(i),i=>timers.delete(i))();
 const advance=ms=>{for(let i=0;i<ms;i+=5){now+=5;for(const [k,v] of [...timers])if(v.at<=now){timers.delete(k);v.f()}const batch=[...frames];frames.clear();for(const [k,f] of batch)f(now)}};
 return {move:top=>win.scrollTo(0,1000-top),input:()=>emit("wheel"),advance,top:()=>1000-y,dispose};
}
const near=(x,y)=>assert.ok(Math.abs(x-y)<=1,`expected ${y}, got ${x}`);
test("desktop forward overshoot",()=>{const f=fixture(1440,900,900,200);f.move(-80);f.advance(1000);near(f.top(),0);f.dispose()});
test("desktop reverse overshoot",()=>{const f=fixture(1440,900,900,-400);f.move(80);f.advance(1000);near(f.top(),0);f.dispose()});
test("phone header clearance",()=>{const f=fixture(390,844,700,500);f.move(40);f.advance(1000);near(f.top(),72);f.dispose()});
test("aligned arrival releases next gesture",()=>{const f=fixture(1440,900,900,200);f.move(0);f.advance(1000);f.input();f.move(-80);f.advance(1000);near(f.top(),-80);f.dispose()});
test("interrupted landing can finish",()=>{const f=fixture(1440,900,900,500);f.move(200);f.advance(280);f.input();f.move(120);f.advance(1000);near(f.top(),0);f.dispose()});
test("far forward skip is not trapped",()=>{const f=fixture(1440,900,900,500);f.move(-500);f.advance(1000);near(f.top(),-500);f.dispose()});
test("rearm from Contact",()=>{const f=fixture(1440,900,900,200);f.move(0);f.advance(1000);f.input();f.move(-900);f.advance(1000);f.input();f.move(-100);f.advance(1000);near(f.top(),0);f.dispose()});

test("stale Capabilities tween cannot steal a subsequent Tools arrival",()=>{const f=fixture(1440,900,900,1000,true);f.move(860);f.advance(270);f.move(-80);f.advance(1400);near(f.top(),0);f.dispose()});
