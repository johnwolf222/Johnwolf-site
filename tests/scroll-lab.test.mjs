import test from 'node:test';import assert from 'node:assert/strict';import { sequenceFocus,sequenceY,galleryRange,logoPose,localRippleGeometry,logoShowcaseFocus,logoApplicationPose } from '../src/ScrollLabMotion.mjs';import {toolWheelPose} from '../src/about/tool-wheel-geometry.js';
for(const h of [390,700,844,1080]) test('seven gallery positions and reverse at '+h,()=>{const [start,end]=galleryRange(1100,4.02*h,h);for(let i=0;i<7;i++){const y=sequenceY(i,start,end,7);assert.ok(Math.abs(sequenceFocus(y,start,end,7)-i)<1e-9);}const ys=Array.from({length:101},(_,i)=>start+(end-start)*i/100); const a=ys.map(y=>sequenceFocus(y,start,end,7));const b=ys.reverse().map(y=>sequenceFocus(y,start,end,7)).reverse();assert.deepEqual(a,b);assert.equal(sequenceFocus(start-1,start,end,7),0);assert.equal(sequenceFocus(end+1,start,end,7),6);});
test('all seven selected logos present one dominant mark, repeatable in reverse',()=>{for(let i=0;i<7;i++){assert.equal(logoPose(i,i).opacity,1);assert.ok(Array.from({length:7},(_,j)=>j!==i?logoPose(i,j).opacity===0:true).every(Boolean))};const f=2.35;assert.deepEqual(logoPose(f,2),logoPose(f,2));});
test('nine tools scroll through finite wheel poses including fractional offsets',()=>{for(let i=0;i<9;i++){assert.equal(sequenceFocus(sequenceY(i,0,900,9),0,900,9),i);for(let j=0;j<9;j++){const p=toolWheelPose(j,i+.25,9);assert.ok(Number.isFinite(p.offset)&&Number.isFinite(p.scale));assert.ok(p.scale>0);}assert.equal(toolWheelPose(i,i,9).scale,1.32);}});


test('outgoing marks fly upward beyond the viewport and reverse exactly',()=>{
 for(let i=0;i<6;i++){
  const f=Array.from({length:101},(_,k)=>i+k/100);
  const a=f.map(x=>logoPose(x,i)),b=[...f].reverse().map(x=>logoPose(x,i)).reverse();
  assert.deepEqual(a,b);
  assert.equal(a[0].y,0);assert.equal(a[100].y,-116);
  assert.ok(a.every((p,k)=>k===0||p.y<=a[k-1].y+1e-8));
  assert.ok(logoPose(i+.5,i).y<-30&&logoPose(i+.5,i).opacity>.99);
  assert.ok(logoPose(i+.5,i+1).y>0&&logoPose(i+.5,i+1).opacity>0);
 }
});
test('local ripple propagates away from head, attenuating by distance',()=>{
 const o={x:100,y:100};
 const near=localRippleGeometry(o,{x:200,y:100},500);
 const far=localRippleGeometry(o,{x:400,y:100},500);
 const above=localRippleGeometry(o,{x:100,y:50},500);
 assert.equal(near.ux,1);assert.equal(above.uy,-1);
 assert.ok(near.delay<far.delay&&near.strength>far.strength);
 assert.equal(localRippleGeometry(o,{x:700,y:100},500).strength,0);
});

import {readFileSync} from 'node:fs';
test('shared head renders ink and actual model without optical overlay',()=>{
 const head=readFileSync(new URL('../src/HomepageHead.jsx',import.meta.url),'utf8');
 const local=readFileSync(new URL('../src/LocalHeadRipple.js',import.meta.url),'utf8');
 assert.doesNotMatch(head,/installOpticalRipple|opticalRipple/);
 assert.match(head,/renderer\.render\(scene, camera\)/);
 assert.match(head,/floatingStory\?\.triggerImpact/);
 assert.match(local,/jw-about-line/);
 assert.match(local,/jw-about-bilateral-word/);
 assert.doesNotMatch(local,/backgroundColor|filter:|boxShadow/);
});


import {aboutLogoHeadOffset,aboutLogoPhase} from '../src/AboutHandoffMotion.js';
test('head travels left through showcase and returns before About story',()=>{
 for(const [w,h] of [[390,844],[768,1024],[1440,900]]){
  const a=2000;assert.ok(aboutLogoHeadOffset(a,a,h,w).x===0);
  assert.ok(aboutLogoHeadOffset(a+.56*h,a,h,w).x<-.30*w);
  assert.ok(aboutLogoHeadOffset(a+3.40*h,a,h,w).x===0);
  const ys=Array.from({length:181},(_,i)=>a+h*i/32);
  assert.deepEqual(ys.map(y=>aboutLogoHeadOffset(y,a,h,w)),[...ys].reverse().map(y=>aboutLogoHeadOffset(y,a,h,w)).reverse());
 }
});
test('7 identities and final exit use the same deterministic runway',()=>{
 assert.equal(logoShowcaseFocus(.56,7),0);
 assert.ok(Math.abs(logoShowcaseFocus(2.79,7)-7)<1e-9);
 for(let i=0;i<7;i++){const f=i;assert.equal(logoPose(f,i).opacity,1);
  for(const side of [-1,1]){
   const steady=logoApplicationPose(f,i,side);assert.equal(steady.opacity,1);assert.ok(steady.x===0);
   assert.ok(Math.sign(logoApplicationPose(f+.6,i,side).x)===side);
   assert.ok(Math.sign(logoApplicationPose(f-.6,i,side).x)===side);
   const ticks=Array.from({length:31},(_,j)=>i-1+j/15);
   assert.deepEqual(ticks.map(x=>logoApplicationPose(x,i,side)),[...ticks].reverse().map(x=>logoApplicationPose(x,i,side)).reverse());
  }
 }
});
test('every existing logo has one or two portrait cards and the side label is absent',()=>{
 const catalog=JSON.parse(readFileSync(new URL('../src/LogoApplicationArt.json',import.meta.url),'utf8'));
 assert.equal(Object.keys(catalog).length,12);
 assert.equal(Object.values(catalog).flat().length,22);
 assert.ok(Object.values(catalog).every(a=>a.length>=1&&a.length<=2&&a.every(x=>x.url.includes('media.base44.com'))));
 assert.doesNotMatch(readFileSync(new URL('../src/AboutExperience.jsx',import.meta.url),'utf8'),/LOGO DEVELOPMENTS/);
});

test('mobile showcase clips lateral compositing without disabling vertical scrolling',()=>{
 const logoCSS=readFileSync(new URL('../src/AboutLogoCounterflow.css',import.meta.url),'utf8');
 const aboutCSS=readFileSync(new URL('../src/AboutExperience.css',import.meta.url),'utf8');
 const rootCSS=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');
 assert.match(logoCSS,/overflow-x:clip;overflow-y:visible/);
 assert.match(aboutCSS,/touch-action:pan-y pinch-zoom/);
 assert.match(rootCSS,/html,body,#root\{max-inline-size:100%;overflow-x:clip;overflow-y:visible;\}/);
 assert.match(logoCSS,/inset-inline:0;margin-inline:auto;transform:none/);
});

test('left head lane reduces silhouette size and lifts it above portrait-card transit',()=>{
 for(const [w,h] of [[320,568],[390,844],[667,375],[768,1024],[1363,936]]){
  const p=aboutLogoHeadOffset(2*h,0,h,w);
  assert.ok(p.x<-.30*w&&p.y<-.09*h&&p.scale<=.72);
  const rest=aboutLogoHeadOffset(3.51*h,0,h,w);
  assert.ok(rest.x===0&&rest.y===0&&rest.scale===1);
 }
});

test('curated identities preserve original order with twelve application cards',()=>{
 const component=readFileSync(new URL('../src/AboutLogoCounterflow.jsx',import.meta.url),'utf8');
 const list=[...component.matchAll(/\['([^']+)','[^']+'\]/g)].map(m=>m[1]);
 assert.deepEqual(list,['coffeeology','hasty-movers','inkzilla','lander','nurush','union-church','vyra-studios']);
 const catalog=JSON.parse(readFileSync(new URL('../src/LogoApplicationArt.json',import.meta.url),'utf8'));
 assert.equal(list.flatMap(id=>catalog[id]).length,12);
 assert.ok(Math.abs(2.23/7-3.82/12)<.001);
});

test('tablet and desktop use larger responsive portrait-card sizes distinct from the phone',()=>{
 const css=readFileSync(new URL('../src/AboutLogoCounterflow.css',import.meta.url),'utf8');
 assert.match(css,/--showcase-card-width:min\(20vw,25svh,320px\)/);
 assert.match(css,/--showcase-card-width:min\(25vw,25svh,240px\)/);
 const card=(w,h)=>w<=700?Math.min(.34*w,.24*h,155):w<=1024?Math.min(.25*w,.25*h,240):Math.min(.20*w,.25*h,320);
 assert.ok(card(820,920)>card(390,844));
 assert.ok(card(1363,936)>card(820,920));
 for(const [w,h] of [[320,568],[390,844],[768,1024],[820,920],[1180,820],[1363,936],[1920,1080]]){
  const width=card(w,h);assert.ok(2*width+48<w);
  assert.ok(.48*h+width*1.25<h);
 }
});
test('About story cannot paint during the logo sequence after a viewport resize',()=>{
 const story=readFileSync(new URL('../src/about/floating-story.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/AboutExperience.css',import.meta.url),'utf8');
 assert.match(story,/nextTop=window\.innerHeight\*4\.01/);
 assert.match(story,/storyCanPaint=window\.scrollY>=aboutStart\+3\.01\*window\.innerHeight/);
 assert.match(story,/mesh\.visible=storyCanPaint&&/);
 assert.match(css,/not\(\[data-section-label="ABOUT"\]\) .jw-about-story-messages/);
});

import {galleryRowOffset} from '../src/SpiralGalleryMotion.js';
test('wide project artwork sits lower but preserves the bottom controls reserve',()=>{
 for(const [w,h] of [[768,1024],[820,894],[1180,820],[1363,894],[1920,1080]]){
  const pw=w<=700?Math.min(w*.55,285):Math.min(Math.max(210,w*.26),370,h*.40);
  const fallback=w<=700?Math.min(h*.43,390):Math.min(h*.46,425);
  const size=Math.max(pw,fallback);
  const former=Math.min(h*.235,h*.5-pw*.5-110,h*.5-size*.5-Math.max(125,Math.min(h*.15,160)));
  const y=galleryRowOffset(w,h);
  assert.ok(y>=former);
  assert.ok(h*.5+y+size*.5<=h-105+.001);
 }
});
import {galleryHeadPlacement} from '../src/SpiralGalleryMotion.js';
test('wide desktop separates the lowered artwork lane from the moving head',()=>{
 for(const [w,h] of [[1180,820],[1363,894],[1440,700],[1920,1080],[2560,1440]]){
  const width=Math.min(w*.26,370,h*.40);
  const pos=galleryHeadPlacement(1,h,w), prior=galleryHeadPlacement(1,h,820);
  const top=h*.5+galleryRowOffset(w,h)-width*.5;
  assert.ok(pos.shift<prior.shift && pos.scale<prior.scale);
  assert.ok(top>(h*.5+pos.shift)+Math.min(h*.21,198)*.52);
  assert.ok(h*.5+galleryRowOffset(w,h)+width*.5<=h-105+.001);
  assert.equal(galleryHeadPlacement(0,h,w).scale,1);
 }
});
test('desktop resize tracks semantic position and uses fluid gallery dimensions',()=>{
 const seq=readFileSync(new URL('../src/ProjectsSequence.jsx',import.meta.url),'utf8');
 assert.match(seq,/sectionRelative:\(y-sectionTop\)/);
 assert.match(seq,/logoRelative:\(y-aboutTop\)/);
 assert.match(seq,/aboutTop\+anchor.logoRelative\*height/);
 assert.match(seq,/sectionTop\+anchor.sectionRelative\*sectionHeight/);
 const css=readFileSync(new URL('../src/ProjectsSequence.css',import.meta.url),'utf8');
 assert.match(css,/min\(max\(210px,26vw\),370px,40svh\)/);
 for(let w=710;w<1900;w++){
  const a=galleryHeadPlacement(1,820,w),b=galleryHeadPlacement(1,820,w+1);
  assert.ok(Math.abs(a.shift-b.shift)<.5 && Math.abs(a.scale-b.scale)<.002);
  assert.ok(Math.abs(galleryRowOffset(w,820)-galleryRowOffset(w+1,820))<1);
 }
});
test('project title matches approved NURUSH brand spelling',()=>{
 const seq=readFileSync(new URL('../src/ProjectsSequence.jsx',import.meta.url),'utf8');
 assert.match(seq,/name: 'NURUSH'/);
 assert.doesNotMatch(seq,/name: 'Nurusa'/);
});
import {createScrollSeekGate} from '../src/ScrollLabMotion.mjs';
test('native and GSAP callbacks never render the same scroll position twice; reversal and refresh still paint',()=>{
 const gate=createScrollSeekGate();
 assert.ok(gate(100,0,1000));assert.equal(gate(100,0,1000),false);
 assert.ok(gate(200,0,1000));assert.equal(gate(200,0,1000),false);
 assert.ok(gate(100,0,1000));assert.ok(gate(100,0,1200));
 assert.equal(gate(100,0,1200),false);assert.ok(gate(100,0,1200,true));
 const seq=readFileSync(new URL('../src/ProjectsSequence.jsx',import.meta.url),'utf8');
 assert.match(seq,/if \(!shouldSeek\(y, trigger.start, trigger.end, force\)\) return/);
 assert.match(seq,/seekTravel\(y, pinned\)/);
 assert.match(seq,/seekTravel\(window.scrollY, self, true\)/);
});

test('seven-brand application portraits resolve locally and preserve their source crops', async () => {
  const {readFile,stat}=await import('node:fs/promises');
  const manifest=JSON.parse(await readFile(new URL('../src/LogoApplicationArt.json',import.meta.url),'utf8'));
  const ids=['coffeeology','hasty-movers','inkzilla','lander','nurush','union-church','vyra-studios'];
  let count=0;
  for(const id of ids) for(const [i,art] of manifest[id].entries()){
    assert.equal(art.localUrl,'/logo-applications/'+id+'-'+(i+1)+'.webp');
    assert.ok(art.source&&art.crop.length===3&&art.url.startsWith('https://'));
    assert.ok((await stat(new URL('../public'+art.localUrl,import.meta.url))).size>1000);
    count++;
  }
  assert.equal(count,12);
});

test('reduced-motion preserves the About intro paint gate and native gallery wording',()=>{
 const src=readFileSync(new URL('../src/ProjectsSequence.jsx',import.meta.url),'utf8');
 assert.match(src,/opacity: aboutIntroPose\(handoff, height\).opacity, lift: 0/);
 assert.match(src,/aria-label="Scroll vertically to change projects/);
 assert.doesNotMatch(src,/aria-label="Swipe left or right to change projects/);
});

test('logo introduction has a touch-friendly contact shortcut only while active',()=>{
 const jsx=readFileSync(new URL('../src/AboutLogoCounterflow.jsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/AboutLogoCounterflow.css',import.meta.url),'utf8');
 assert.match(jsx,/\{active && <a className="jw-logo-spotlight-contact" href="#contact">/);
 assert.match(css,/\.jw-logo-spotlight-contact\{[\s\S]*?position:fixed;[\s\S]*?bottom:calc\(var\(--jw-bottom-control-offset\) \+ \(var\(--jw-bottom-control-size\) - 44px\)\/2\);[\s\S]*?min-height:44px;[\s\S]*?pointer-events:auto;/);
 assert.match(css,/\.jw-logo-spotlight-contact:focus-visible\{outline:/);
});

test('tools heading clearance follows the same fixed navigation height on every viewport',()=>{
 const css=readFileSync(new URL('../src/ChoiceOfTools.css',import.meta.url),'utf8');
 const global=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');
 assert.match(global,/--jw-navigation-height:68px/);
 assert.match(global,/\.header\{height:var\(--jw-navigation-height\)/);
 assert.match(css,/top: max\(calc\(var\(--jw-navigation-height, 68px\) \+ 16px\), clamp/);
 assert.match(css,/@media \(max-width: 600px\) \{\s*#root \.about\.jw-about-experience \.jw-about-tools__heading \{\s*top: calc\(var\(--jw-navigation-height, 68px\) \+ 16px\)/);
});

test('tool selection stops at the actual sticky stage boundary on short viewports',()=>{
 const jsx=readFileSync(new URL('../src/ChoiceOfTools.jsx',import.meta.url),'utf8');
 assert.match(jsx,/node\.querySelector\('\.jw-tools-scroll-stage'\)\?\.offsetHeight/);
 assert.match(jsx,/sequenceY\(index,start,start\+stickyTravel\(node\)/);
 assert.match(jsx,/sequenceFocus\(window\.scrollY,start,start\+stickyTravel\(node\)/);
 assert.match(jsx,/const exit=start\+stickyTravel\(node\)/);
});

test('logo contact and color selection share the same viewport bottom centerline',()=>{
 const css=readFileSync(new URL('../src/AboutExperience.css',import.meta.url),'utf8');
 assert.match(css,/--jw-bottom-control-offset: clamp\(22px, 4vh, 40px\)/);
 assert.match(css,/--jw-bottom-control-size: 34px/);
 assert.match(css,/--jw-bottom-control-offset: max\(18px, env\(safe-area-inset-bottom\)\)/);
 assert.match(css,/--jw-bottom-control-size: 44px/);
 assert.match(css,/bottom: var\(--jw-bottom-control-offset\)/);
});

test('project artwork rounds actual fitted images and the 3D sheets without changing their geometry', async()=>{
 const css=readFileSync(new URL('../src/ProjectsSequence.css',import.meta.url),'utf8');
 const gpu=readFileSync(new URL('../src/LivePaperRenderer.jsx',import.meta.url),'utf8');
 assert.match(css,/\.jw-projects-stage__card img\s*\{[^}]*max-width: 100%;[^}]*max-height: 100%;[^}]*border-radius: 6px;/);
 assert.match(css,/\.jw-projects-stage__card img,[\s\S]*?border-radius: 5px;/);
 assert.match(gpu,/alpha \*= cornerAlpha;/);
 assert.match(gpu,/uCardAspect\.value\.set\(item\.widthFactor, item\.heightFactor\)/);
 const {createPaperShapes}=await import('../src/paperShapes.mjs');
 const shapes=createPaperShapes(), {outline}=shapes.createCard(null,0);
 const pts=outline.geometry.attributes.position;
 assert.ok(pts.count>4);
 for(let i=0;i<pts.count;i++)assert.ok(Math.abs(pts.getX(i))<.501 || Math.abs(pts.getY(i))<.501);
 shapes.dispose();
});

import {gallerySettleTarget} from '../src/ScrollLabMotion.mjs';
test('desktop project settle centers the nearest artwork from either scroll direction',()=>{
 for(const h of [700,936,1080]){
  const [start,end]=galleryRange(4200,4.02*h,h);
  for(let i=0;i<6;i++){
   for(const fraction of [.1,.24,.49,.51,.76,.9]){
    const y=sequenceY(i+fraction,start,end,7);
    assert.equal(gallerySettleTarget(y,start,end,7),sequenceY(Math.round(i+fraction),start,end,7));
   }
  }
  for(let i=0;i<7;i++)assert.equal(gallerySettleTarget(sequenceY(i,start,end,7),start,end,7),null);
  for(const y of [start-100,start,end,end+100])assert.equal(gallerySettleTarget(y,start,end,7),null);
 }
});
