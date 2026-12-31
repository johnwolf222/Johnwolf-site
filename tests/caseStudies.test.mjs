import {caseStudyId,readCaseRoute,caseRouteUrl} from '../src/caseStudyRoutes.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';

const root=resolve(import.meta.dirname,'..');
const read=path=>readFileSync(resolve(root,path),'utf8');
const data=JSON.parse(read('src/content/approved-case-studies.json'));
const expected=['chick-muy-caliente','riches','bring-love-back','inkzilla','brewty','chit-chat','nurush'];
const byId=Object.fromEntries(data.studies.map(s=>[s.id,s]));
const reader=read('src/CaseStudyReader.jsx');
const gallery=read('src/ProjectsSequence.jsx');
const stylesheet=read('src/ProjectsSequence.css');
const viewerStyles=read('src/CaseStudyReader.css');
test('the original eight approved studies remain intact; Trovay and Hasty extend the library',()=>{
 assert.deepEqual(data.studies.slice(0,7).map(s=>s.id),expected);
 assert.equal(data.studies.length,10);
 assert.equal(data.studies[9].id,'hasty-movers');
 assert.equal(data.studies[8].id,'trovay');
 assert.equal(data.studies[7].id,'suggested-solutions');
 data.studies.forEach(s=>{assert.ok(s.intro.includes('I '),s.id+' first person');assert.ok(s.highlight.startsWith('#'),s.id+' marker color');});
});
test('no source images in the live reader point at missing repository assets',()=>{
 for(const study of data.studies){
  const paths=[study.cover,study.tileCover,...study.sections.flatMap(s=>[s.src,s.before,s.after,...(s.srcs||[])])].filter(Boolean);
  for(const path of paths) assert.ok(existsSync(resolve(root,'public'+path)),study.id+' missing '+path);
 }
});
test('brand-specific approved layouts and effects remain captured',()=>{
 assert.equal(byId['chit-chat'].highlight.toUpperCase(),'#F7B00B');
 assert.equal(byId.nurush.highlight.toUpperCase(),'#126311');
 assert.equal(byId.nurush.tileCover,'/brands/nurush/stories-cover.webp');
 assert.equal(byId.nurush.cover,'/brands/nurush/nurush-produce-wordmark-dec31.jpg');
 assert.ok(byId.nurush.sections.some(s=>s.src==='/brands/nurush/nurush-wordmark-study-dec31.png'));
 assert.equal(byId['inkzilla'].highlight.toUpperCase(),'#DC342E');
 assert.equal(byId['chick-muy-caliente'].highlight.toUpperCase(),'#F0BB28');
 assert.equal(byId.riches.sections.filter(s=>s.type==='image').length,6);
 assert.ok(byId['bring-love-back'].sections.some(s=>s.type==='compare'));
 assert.ok(byId['bring-love-back'].sections.some(s=>s.type==='video'));
 assert.equal(byId.brewty.sections[0].type,'image');
 assert.equal(byId.brewty.sections[0].src,'/brands/brewty/combined-artwork.webp');
 assert.equal(byId.brewty.sections.length,3);
 assert.equal(byId.brewty.sections.filter(s=>s.type==='video').length,2);
 assert.ok(byId.brewty.sections.find(s=>s.src==='/brands/brewty/brand-film.mp4')?.title.includes('5-second'));
 assert.ok(byId.brewty.sections.find(s=>s.src==='/brands/brewty/steam-pattern-film.mp4')?.title.includes('24.98-second'));
 assert.ok(read('scripts/restore-brewty-media.mjs').includes("name:'steam-pattern-film.mp4',parts:28,bytes:12705523"));
 assert.ok(read('scripts/restore-brewty-media.mjs').includes("name:'brand-film.mp4',parts:7,bytes:2780133"));
 assert.ok(!byId.brewty.sections.some(s=>s.type==='grid'));
 assert.ok(!byId.brewty.sections.some(s=>s.src==='/brands/brewty/colored-character.webp'));
 assert.ok(byId.brewty.layoutToPreserve.includes('combined Brewty.png'));
 assert.equal(byId.brewty.coverInGrid,false);
 assert.ok(byId.inkzilla.layoutToPreserve.includes('comparison'));
 assert.ok(byId['chit-chat'].layoutToPreserve.includes('clock-it'));
});
test('reader has navigation, looping media, comparison and marker rules',()=>{
 for(const token of ['role="dialog"','aria-modal="true"','setActive','onScroll={cycleScroll}','type="range"','playsInline','autoPlay','muted','loop'])
  assert.ok(reader.includes(token),token);
 assert.ok(viewerStyles.includes('jw-case-marker'));
 assert.ok(viewerStyles.includes('jw-case-grid--3'));
 assert.ok(viewerStyles.includes('jw-case-grid--brewty'));
 assert.ok(reader.includes('IntersectionObserver'));
 assert.ok(reader.includes('video.defaultMuted=true'));
 assert.ok(reader.includes('video.loop=true'));
});
test('NURUSH opens from both its case-study cover and the approved NURUSH featured card',()=>{
 assert.equal(byId.nurush.name,'NURUSH');
 assert.equal(caseStudyId({name:'Nurusa'},data.studies),'nurush');
 assert.ok(reader.includes('onClick={()=>{setActive(item.id);setDetails(false);}}'));
 assert.ok(reader.includes('const lookup=Object.fromEntries(entries.map(item=>[item.id,item]))'));
 assert.ok(gallery.includes("name: 'NURUSH'"));
});
test('existing 21-card choreography remains; gallery case study actions clickable',()=>{
 assert.ok(gallery.includes('const CARD_COUNT = 21'));
 assert.ok(gallery.includes('LivePaperRenderer'));
 assert.ok(gallery.includes('HomePaperMotion'));
 assert.ok(gallery.includes('CaseStudyReader'));
 assert.ok(gallery.includes('All case studies'));
 assert.ok(gallery.includes('onClick={() => setOpenedProject(project)}'));
 assert.match(stylesheet,/\.jw-projects-stage__details\s*\{\s*pointer-events:\s*auto;/,
   'project details remain clickable regardless of CSS formatting');
});

test('all visible gallery sheets can be outlined and selected before the reader opens',()=>{
 const renderer=read('src/LivePaperRenderer.jsx');
 assert.ok(renderer.includes('new THREE.Raycaster()'), 'GPU card picking');
 const shapes=read('src/paperShapes.mjs');
 assert.ok(renderer.includes('shapes.createCard(material, index)'));
 assert.ok(shapes.includes('mesh.add(outline)'));
 assert.ok(shapes.includes('new THREE.LineLoop('), 'perspective-correct purple outline');
 assert.ok(shapes.includes('color: 0x8750f1'), 'signature purple');
 assert.ok(gallery.includes('selectAndOpen(index) {'), 'side sheets are actionable');
 assert.ok(gallery.includes('animatePageTo(sequenceY(index,...range(),PROJECTS.length),.38,()=>setOpenedProject(PROJECTS[index])'),
   'selected side sheet settles in front before opening');
 assert.ok(gallery.includes('galleryControlsRef.current.pick(event.clientX, event.clientY)'),
   'a click must hit an actual card, not only the center rectangle');
 assert.ok(!gallery.includes('const withinCard ='), 'old center-only hit target removed');
 assert.ok(stylesheet.includes('data-hovered-card'), 'pointer changes over any card');
 assert.ok(stylesheet.includes('--jw-hover-art-width'), 'fallback outline fits image dimensions');
 assert.ok(gallery.includes('image.naturalWidth * fit'), 'fallback uses the actual artwork aspect ratio');
});
test('every case-study close restores section two and the gallery button reads All case studies',()=>{
 assert.ok(gallery.includes('const closeCaseStudy = React.useCallback('));
 assert.ok(gallery.includes('onClose={closeCaseStudy}'));
 assert.ok(gallery.includes('returnToGallery() {'));
 assert.ok(gallery.includes("scrollToIndex(activeRef.current,'instant')"));
 assert.ok(gallery.includes('pinned.update(); syncFromScroll(); render();'));
 assert.ok(gallery.includes('>All case studies</button>'));
 assert.ok(!gallery.includes('Explore all seven'));
 assert.ok(!gallery.includes('>Explore all ↗</button>'));
 assert.ok(gallery.includes("{name:'All case studies'}"));
});

test('Projects case-study actions sit beneath the body copy and use individual glass buttons',()=>{
 const row=stylesheet.match(/@media \(max-width: 700px\) \{\s*\.jw-projects-stage__case-actions \{([^}]+)\}/)?.[1];
 assert.ok(row,'mobile case-study actions stay inside the copy column');
 assert.match(row,/position: static;/);
 assert.match(row,/background: transparent;/);
 assert.match(row,/box-shadow: none;/);
 assert.doesNotMatch(row,/top: 39%|left: 0|justify-content: space-between/);
 assert.match(gallery,/<p>\{project\.description\}<\/p>\s*<div className="jw-projects-stage__case-actions">/,
   'buttons must flow immediately after the project description');
 const actionStyles=stylesheet.slice(
   stylesheet.indexOf('/* Anchor the two case-study actions directly below'),
   stylesheet.indexOf('/* The active pointer target is whichever')
 );
 assert.match(actionStyles,/\.jw-projects-stage__case-actions \{\s*position: static;/,
   'buttons are not positioned by a hard-coded viewport offset');
 assert.doesNotMatch(actionStyles,/position: absolute;|top: clamp\(305px|top: 39%/);
 assert.match(actionStyles,/\.jw-projects-stage__case-actions \.jw-case-open-button \{[\s\S]*?min-height: 44px/);
 assert.match(actionStyles,/background: rgba\(255, 255, 255, \.62\)/);
 assert.match(actionStyles,/backdrop-filter: blur\(16px\) saturate\(130%\)/);
 assert.match(actionStyles,/color: #171717;/);
 assert.match(actionStyles,/\.jw-projects-stage__case-actions \.jw-case-open-all \{[\s\S]*?background: rgba\(255, 255, 255, \.62\)/);
 assert.doesNotMatch(actionStyles,/linear-gradient\(135deg, #9453ee|color: #fff;/);
 assert.match(actionStyles,/\.jw-projects-stage__case-actions \.jw-case-open-button:focus-visible/);
 assert.match(actionStyles,/\.jw-projects-stage__case-actions \.jw-case-open-button:active/);
 assert.match(gallery,/jw-case-open-button__icon" aria-hidden="true">↗︎/);
 assert.ok(gallery.includes('onClick={() => setOpenedProject(project)}'));
 assert.ok(gallery.includes("onClick={() => setOpenedProject({name:'All case studies'})}"));
});

test('case-study viewer uses minimalist black floating controls with purple interaction only',()=>{
 assert.doesNotMatch(reader, /<aside className="jw-case-meta"/,
  'the top-left metadata block is gone, as approved');
 assert.match(reader, /className="jw-case-details-icon" aria-hidden="true"/,
  'details keep their own plus/minus affordance');
 assert.match(reader, /className="jw-case-library-toggle"/);
 assert.match(reader, /className="jw-case-bottom-nav"/);
 assert.match(reader, /className="jw-case-progress"/);
 assert.match(reader, /className="jw-case-exit"/);
 assert.match(viewerStyles, /\.jw-case-sheet\{[^}]*background:#fff;/,
  'the case-study sheet keeps a clean white background');
 const controls=viewerStyles.slice(
  viewerStyles.indexOf('/* The top-left case-study metadata sidebar has been removed. */'),
  viewerStyles.indexOf('/* Brewty: preserve all three original panels')
 );
 assert.ok(controls, 'the floating control styles exist');
 assert.doesNotMatch(controls, /rgba\(153,0,255|color:#fff/,
  'old purple-filled buttons and white icons must be removed');
 for(const name of ['jw-case-details-toggle','jw-case-library-toggle','jw-case-bottom-nav','jw-case-progress,.jw-case-exit']){
  assert.ok(controls.includes('.'+name), 'missing control '+name);
 }
 assert.match(controls, /\.jw-case-library-toggle::after\{/);
 assert.match(controls, /transform:scaleX\(0\)/,
  'purple underline stays hidden until interaction');
 assert.match(controls, /\.jw-case-library-toggle:hover::after\{transform:scaleX\(1\)\}/);
 assert.match(controls, /@media\(max-width:720px\)\{/,
  'small screen control layout remains supported');
});

test('each floating case-study button has its own white glass capsule, without a shared pill',()=>{
 const controls=viewerStyles.slice(
  viewerStyles.indexOf('/* The top-left case-study metadata sidebar has been removed. */'),
  viewerStyles.indexOf('/* Brewty: preserve all three original panels')
 );
 assert.match(controls,/\/\* Individual, translucent glass capsules; never a shared toolbar\. \*\//);
 assert.match(controls,/\.jw-case-details-toggle,\.jw-case-library-toggle,\.jw-case-bottom-nav button,\.jw-case-exit\{/);
 assert.match(controls,/background:rgba\(255,255,255,\.62\)/);
 assert.match(controls,/border-radius:999px/);
 assert.match(controls,/backdrop-filter:blur\(16px\) saturate\(130%\)/);
 assert.match(controls,/\.jw-case-bottom-nav\{background:transparent;border:0;box-shadow:none;backdrop-filter:none\}/);
 assert.match(controls,/\.jw-case-bottom-nav button,\.jw-case-exit\{border-radius:50%\}/);
 assert.match(controls,/border-color:rgba\(135,80,241,\.42\)/);
 assert.match(controls,/@media\(max-width:440px\)/);
 assert.doesNotMatch(reader,/<aside className="jw-case-meta"/);
});

test('original user-supplied case-study covers are byte-exact and shown without crop', async()=>{
 const {createHash}=await import('node:crypto');
 const covers=[
  ['chick-muy-caliente','/brands/chick-muy-caliente/case-study-cover-2026.png',1376,768,
   '7e4c4a200b3a9f0e000d04996aaced77e5a6d4b58d51851c42cd626f81b95b9a']
 ];
 for(const [id,path,width,height,sha256] of covers){
  const study=byId[id];
  assert.equal(study.cover,path,'the story uses the approved replacement image');
  assert.equal(study.tileCover,path,'the case-study index uses the same replacement');
  const full=resolve(root,'public'+path);
  assert.ok(existsSync(full),'supplied cover asset must exist: '+path);
  const png=readFileSync(full);
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a','PNG format preserved');
  assert.equal(png.readUInt32BE(16),width,'source width must be unchanged');
  assert.equal(png.readUInt32BE(20),height,'source height must be unchanged');
  assert.equal(createHash('sha256').update(png).digest('hex'),sha256,
   'source artwork must be preserved byte-for-byte');
 }
 assert.ok(reader.includes('item.tileCover||item.cover'),
   'index must prefer the new tile cover');
 assert.match(viewerStyles,/\.jw-case-tile--custom-cover img\{object-fit:contain;/,
   'show the full cover, no cropped edges');
 assert.ok(gallery.includes("id === 9 ? '/brands/riches-approved-vertical.png'"),
   'approved Riches gallery card stays unchanged');
});

test('new Brewty and Inkzilla case-study covers are byte-exact and visible in index and reader',async()=>{
 const {createHash}=await import('node:crypto');
 const replacements=[
  ['brewty','/brands/brewty/case-study-cover-2026.png',1376,768,'12f66c27fe5a519c40ff117e4b11225d2347f234b564c8d2c2a5afec9e077e9b'],
  ['inkzilla','/brands/inkzilla/case-study-cover-2026.png',1920,1080,'d7c5e2a770003c9adecd029d857fccc8fa0d8fd3ebcf74dd72ffc3975a501a30']
 ];
 for(const [id,path,width,height,hash] of replacements){
  const study=byId[id],file=resolve(root,'public'+path);
  assert.equal(study.cover,path,id+' individual reader cover');
  assert.equal(study.tileCover,path,id+' case-study index tile');
  assert.ok(existsSync(file),'uploaded replacement must exist');
  const bytes=readFileSync(file);
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16),width);
  assert.equal(bytes.readUInt32BE(20),height);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,
    'the complete original user image must be preserved');
 }
 assert.equal(byId.brewty.coverInGrid,false,'Brewty new cover must be visible inside case study');
 assert.equal(byId.brewty.sections.length,3,'approved Brewty artwork and two videos preserved');
 const ink = byId.inkzilla.sections;
 assert.deepEqual(ink.map(s=>s.type),['image','text','image','compare','video']);
 assert.deepEqual(ink.filter(s=>s.type==='image').map(s=>s.src),[
  '/brands/inkzilla/tattooed-hands.webp','/brands/inkzilla/neon-sign.webp'
 ],'the tattoo session already appears on the cover');
 assert.equal(ink.at(-1).poster,'/brands/inkzilla/tattoo-session.webp');
 assert.ok(read('package.json').includes('restore-case-study-covers.mjs'));
 assert.ok(reader.includes('item.tileCover||item.cover'),'the index prefers the replacement cover');
 assert.match(viewerStyles,/\.jw-case-tile--custom-cover img\{object-fit:contain;/,
  'show full wide covers without crop');
});

test('mobile and desktop index cards fit original artwork without padded image frames',()=>{
 assert.match(viewerStyles,/\.jw-case-tile img\{display:block;width:100%;height:auto;aspect-ratio:auto;object-fit:contain\}/,
   'artwork is displayed at intrinsic aspect ratio, without forced image height');
 assert.doesNotMatch(viewerStyles,/\.jw-case-tile img,\.jw-case-tile__type\{height:/,
   'the fallback label tile must not impose its fixed height on real photographs');
 assert.match(viewerStyles,/\.jw-case-library__grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:25px;align-items:start\}/,
   'both columns stay aligned but shorter card boxes are never stretched');
 assert.match(viewerStyles,/\.jw-case-library__grid \.jw-case-tile\{align-self:start;height:auto\}/);
 assert.match(viewerStyles,/\.jw-case-library__grid \.jw-case-tile img\{height:auto;max-height:none;aspect-ratio:auto;object-fit:contain\}/);
 assert.match(viewerStyles,/\.jw-case-tile--custom-cover img\{object-fit:contain;background:transparent\}/,
   'new brand covers never inherit gray letterbox backgrounds');
 assert.match(viewerStyles,/\.jw-case-library__grid \.jw-case-tile > span\{min-height:0\}/,
   'project titles are not forced into oversized caption panels');
 assert.match(viewerStyles,/@media\(max-width:720px\)\{\s*\.jw-case-library__grid \.jw-case-tile > span\{padding:10px 12px 12px;font-size:clamp\(13px,3\.8vw,16px\);line-height:1\.22\}/,
   'phone titles fit directly beneath each natural-height cover');
 assert.match(reader,/<span>\{item.name\}<b aria-hidden="true">↗︎<\/b><\/span>/,
   'project arrows render as text, not blue emoji square icons');
 assert.match(viewerStyles,/\.jw-case-library__grid \.jw-case-tile:hover b\{color:#8750f1\}/,
   'signature purple remains the hover accent');
 assert.ok(reader.includes('onClick={()=>{setActive(item.id);setDetails(false);}}'),
   'the index cards still open the original individual readers');
});

test('bottom-center labels in both reader and All case studies index have clear individual glass pills',()=>{
 assert.match(reader,/className="jw-case-bottom-nav" aria-label="Switch case study"/);
 assert.match(reader,/\{study\.name\}<\/span>/,'active study name still appears in the center');
 assert.match(reader,/<span>JOHN WOLF · SELECTED WORK<\/span>/,
  'the all-cases index still shows the selected-work caption');
 const label=viewerStyles.slice(
  viewerStyles.indexOf('/* Individual glass backing for the centered study title AND index label.'),
  viewerStyles.indexOf('.jw-case-details-toggle,.jw-case-library-toggle,.jw-case-bottom-nav button,.jw-case-exit{')
 );
 assert.match(label,/\.jw-case-bottom-nav > span\{/,'only central text labels get the glass backing');
 assert.match(label,/background:rgba\(255,255,255,\.62\)/);
 assert.match(label,/border-radius:999px/);
 assert.match(label,/backdrop-filter:blur\(16px\) saturate\(130%\)/);
 assert.match(label,/min-height:44px/);
 assert.match(viewerStyles,/@media\(max-width:720px\)\{\s*\.jw-case-bottom-nav > span\{/);
 assert.match(viewerStyles,/@media\(max-width:440px\)\{\s*\.jw-case-bottom-nav > span\{/);
 assert.match(viewerStyles,/\.jw-case-bottom-nav\{background:transparent;border:0;box-shadow:none;backdrop-filter:none\}/,
  'arrows and text must not share a single glass bar');
});

test('All case studies supports unrestricted native wheel, trackpad, touch and keyboard scrolling',()=>{
 const gestureHandlers=[
  'const onVerticalWheel = event => {',
  'const onTouchStart = event => {',
  'const onTouchMove = event => {',
  'const onTouchEnd = event => {',
  'const onScrollKey = event => {',
  'const onGalleryWheel = event => {'
 ];
 for(const handler of gestureHandlers){
  const start=gallery.indexOf(handler);
  assert.ok(start>=0,handler+' exists');
  const beforeInterception=gallery.slice(start,start+390);
  assert.match(beforeInterception,/document\.querySelector\('\.jw-case-reader'\)/,
   handler+' must yield to the open case-study reader before preventing default gestures');
 }
 assert.match(viewerStyles,/\.jw-case-library\{[\s\S]*?overflow-y:auto;[\s\S]*?overscroll-behavior-y:contain;[\s\S]*?-webkit-overflow-scrolling:touch;[\s\S]*?touch-action:pan-y;/,
  'all-cases index scrolls with native touch momentum and mouse wheel, without page chaining');
 assert.ok(reader.includes('!study?<div className="jw-case-library"'),
  'this behavior belongs specifically to All case studies');
 assert.ok(reader.includes("className=\"jw-case-scroll\""),
  'individual case-study scrolling remains a separate, unchanged surface');
 assert.ok(reader.includes('onClick={()=>{setActive(item.id);setDetails(false);}}'),
  'index cards remain selectable');
});

test('individual case studies restore native iPhone touch momentum without disabling desktop drag',()=>{
 const readerRule=viewerStyles.match(/\.jw-case-scroll\{position:absolute;inset:0;[^\n]+\}/)?.[0];
 assert.ok(readerRule,'the final, positioned individual reader scrolling rule exists');
 assert.match(readerRule,/overflow-y:auto/,'the individual reader remains vertically scrollable');
 assert.match(readerRule,/touch-action:pan-y/,'native vertical touch gestures are allowed');
 assert.match(readerRule,/-webkit-overflow-scrolling:touch/,'iOS momentum scrolling stays enabled');
 assert.doesNotMatch(readerRule,/touch-action:none/,'no later override should lock mobile swipes');
 assert.match(viewerStyles,/@media \(pointer:coarse\)\{\.jw-case-scroll,\.jw-case-scroll:active\{cursor:auto\}\}/,
  'touch users should not see a drag cursor');
 assert.match(reader,/const onDown=e=>\{[\s\S]*?if\(e\.pointerType!=='mouse'\|\|e\.button!==0\)return;/,
  'manual scroll drags must be restricted to desktop mice');
 assert.match(reader,/scroll\.scrollTop-=dy;/,'mouse drag interaction remains supported');
 assert.match(reader,/onScroll=\{cycleScroll\}/,'the approved repeating scroll behavior remains');
 assert.match(viewerStyles,/\.jw-case-library\{[\s\S]*?overflow-y:auto;[\s\S]*?touch-action:pan-y;/,
  'the All case studies index also retains native scrolling');
});

test('rapid flicks remain inside the populated repeated case-study cycles',async()=>{
 const {wrapCaseStudyScrollTop}=await import('../src/caseStudyScrollLoop.mjs');
 const height=5800;
 const low=height;
 const high=height*2;
 // Trackpad and iPhone flings can skip several screenfuls in one event.
 const samples=[0,1,low-1,low,height,height*1.49,high,high+1,
  height*2.1,height*2.95,height*4,height*12.7,-height*2.4];
 for(const top of samples){
  const corrected=wrapCaseStudyScrollTop(top,height);
  assert.ok(corrected>=low&&corrected<high,
    'blank-edge scroll '+top+' should land inside the fully populated repeated content');
  assert.ok(Math.abs((corrected-top)/height-Math.round((corrected-top)/height))<1e-9,
    'wrap must preserve the same content position within its cycle');
 }
 for(const top of [low,low+2,height,high-2]){
  assert.equal(wrapCaseStudyScrollTop(top,height),top,
    'normal scrolling must not be interrupted by unnecessary jumps');
 }
 assert.equal(wrapCaseStudyScrollTop(900,0),900);
 assert.equal(wrapCaseStudyScrollTop(900,80),900);
 assert.equal(wrapCaseStudyScrollTop(900,NaN),900);
 assert.match(reader,/import \{wrapCaseStudyScrollTop\} from '\.\/caseStudyScrollLoop\.mjs'/);
 assert.match(reader,/const h=root\.firstElementChild\?\.offsetHeight\|\|0;/,
  'scroll height must not be distorted by the paper-pull animation');
 assert.doesNotMatch(reader,/root\.scrollTop\+=h|root\.scrollTop-=h/,
  'a single-cycle adjustment is unsafe for large momentum jumps');
 assert.match(reader,/const wrapped=wrapCaseStudyScrollTop\(root\.scrollTop,h\)/);
 assert.match(reader,/Math\.abs\(wrapped-root\.scrollTop\)>0\.5/,
  'normal scroll events remain untouched');
});

test('reader artwork preloads for high-speed scrolling while the gallery index stays lazy',()=>{
 assert.match(reader,/if\(section\.type==='image'\)[^\n]+loading="eager"/);
 assert.match(reader,/section\.srcs\.map\([^\n]+loading="eager"/);
 assert.match(reader,/src=\{study\.cover\}[^\n]+loading="eager"/);
 assert.match(reader,/src=\{section\.before\}[^\n]+loading="eager"/);
 assert.match(reader,/src=\{section\.after\}[^\n]+loading="eager"/);
 assert.match(reader,/src=\{item\.tileCover\|\|item\.cover\} alt="" loading="lazy"/,
  'All case studies gallery still loads its many previews on demand');
 assert.match(viewerStyles,/touch-action:pan-y;[^\n]*-webkit-overflow-scrolling:touch/,
  'native momentum is still enabled in individual readers');
 assert.match(reader,/if\(e\.pointerType!=='mouse'\|\|e\.button!==0\)return/,
  'finger gestures must not be converted into scripted drag');
});

test('all ten stories follow the NURUSH editorial rhythm using approved information only',async()=>{
 const {caseStudyStory}=await import('../src/caseStudyStory.mjs');
 for(const study of data.studies){
  const story=caseStudyStory(study);
  assert.ok(story.opening.length>50,study.id+' begins with the approved creative brief');
  assert.ok(story.closing.length>=1,study.id+' has a closing reflection');
  const originalBeats=study.beats||[];
  if(originalBeats.length){
   assert.deepEqual([...story.afterMedia,...story.closing],originalBeats,
    study.id+' retains every supplied narrative beat, in order, exactly once');
   assert.equal(story.opening,study.intro,
    study.id+' preserves the entire original first-person introduction');
  }else{
   assert.equal([story.opening,...story.closing].join(' '),study.intro,
    study.id+' rearranges the original words without adding any new copy');
  }
 }
 assert.deepEqual(caseStudyStory(byId.nurush).closing,byId.nurush.beats,
  'NURUSH remains the approved story reference with its original closing');
 assert.match(reader,/const story=caseStudyStory\(study\)/);
 assert.match(reader,/className="jw-case-narrative"/);
 assert.match(reader,/className="jw-case-story-block"/);
 assert.match(reader,/className="jw-case-closing" aria-label="Closing reflection"/);
 assert.match(reader,/story\.afterMedia\[i\]/,
  'existing notes accompany corresponding approved artwork');
 assert.match(reader,/className="jw-case-media-caption"[^\n]+section\.alt/,
  'approved image descriptions appear immediately beneath single images');
 assert.match(reader,/className="jw-case-grid__item"/,
  'each gallery artwork receives its own description');
 assert.match(reader,/section\.alts\[i\]/,
  'grid captions use only existing approved alt text');
 assert.match(viewerStyles,/\.jw-case-grid__item img\{[^}]*object-fit:contain\}/,
  'editorial art stays full-frame and uncropped');
 assert.match(reader,/src=\{study\.cover\}/,
  'approved existing cover assets and coverInGrid rules remain');
});

test('horizontal touch swipes switch studies without hijacking vertical iPhone scrolling',async()=>{
 const {caseStudySwipeDirection:swipe}=await import('../src/caseStudyStory.mjs');
 const start={x:170,y:230};
 assert.equal(swipe(start,{x:50,y:234},270),1,'left gesture opens next case study');
 assert.equal(swipe(start,{x:275,y:210},180),-1,'right gesture opens previous case study');
 assert.equal(swipe(start,{x:60,y:225},2509),1,
  'deliberate slow horizontal swipes still work when the browser is busy');
 for(const [end,elapsed] of [
  [{x:168,y:70},200],
  [{x:230,y:80},200],
  [{x:221,y:232},200],
  [{x:70,y:240},-10],
 ]){
  assert.equal(swipe(start,end,elapsed),0,'vertical/short/slow gestures must not change story');
 }
 assert.equal(swipe(null,{x:100,y:100},200),0);
 assert.equal(swipe(start,{x:Infinity,y:220},50),0);
 assert.match(reader,/sheet\.addEventListener\('touchstart',onTouchStart,\{passive:true\}\)/);
 assert.match(reader,/sheet\.addEventListener\('touchend',onTouchEnd,\{passive:true\}\)/);
 assert.match(reader,/sheet\.addEventListener\('touchcancel',onTouchCancel,\{passive:true\}\)/);
 assert.match(reader,/sheet\.addEventListener\('pointerdown',onPointerDown\)/,
  'desktop horizontal mouse dragging is available');
 assert.match(reader,/window\.addEventListener\('pointerup',onPointerUp\)/);
 assert.match(reader,/onDragStart=\{event=>event\.preventDefault\(\)\}/,
  'browser-native image dragging cannot cancel horizontal mouse gestures');
 assert.match(reader,/loading="eager" decoding="async" draggable=\{false\}/,
  'approved reader artwork cannot initiate native HTML drag');
 assert.match(viewerStyles,/\.jw-case-scroll img\{-webkit-user-drag:none;/,
  'non-draggable reader imagery preserves desktop horizontal navigation');
 assert.match(reader,/event\.touches\.length!==1/,'two-finger gestures are not claimed');
 assert.match(reader,/event\.target\.closest\(\s*'button,a,input,textarea,select,video,\[role="slider"\],\.jw-case-comparison'\)/,
  'comparison sliders, video controls and floating buttons retain their own gestures');
 assert.match(reader,/navigate\(caseStudySwipeDirection\(start,/,
  'touch navigation is triggered only after checking swipe direction');
 assert.match(reader,/setActive\(current=>\{/,
  'navigation uses latest active study for rapid successive swipes');
 assert.match(viewerStyles,/touch-action:pan-y;[^\n]*-webkit-overflow-scrolling:touch/,
  'the reader preserves native vertical touch panning and iOS momentum');
 assert.match(reader,/if\(e\.pointerType!=='mouse'\|\|e\.button!==0\)return/,
  'desktop mouse dragging remains separate from touch swipes');
 assert.match(reader,/aria-label="Previous case study"/);
 assert.match(reader,/aria-label="Next case study"/);
});

test('case-study glass controls move to accessible, nonoverlapping touch areas',()=>{
 const placement=viewerStyles.slice(viewerStyles.indexOf('/* Position only:'));
 assert.ok(placement.startsWith('/* Position only:'));
 assert.match(placement,/\.jw-case-library-toggle\{[\s\S]*?left:var\(--jw-case-ui-edge\);[\s\S]*?transform:none;/,
  'All case studies is reachable at the top left');
 assert.match(placement,/\.jw-case-details-toggle\{[\s\S]*?right:50%;[\s\S]*?transform:translateX\(50%\);/,
  'details occupy the top center rather than overlapping the close control');
 assert.match(placement,/\.jw-case-exit\{[\s\S]*?right:var\(--jw-case-ui-edge\);[\s\S]*?bottom:auto;/,
  'close moves to the conventional top-right position');
 assert.match(placement,/\.jw-case-bottom-nav\{[\s\S]*?env\(safe-area-inset-bottom\)/,
  'previous/next controls remain within the reachable lower safe area');
 assert.match(placement,/@media\(max-width:720px\)/,
  'phone controls have independent safe-area positioning');
 assert.match(viewerStyles,/\.jw-case-details-toggle,\.jw-case-library-toggle,\.jw-case-bottom-nav button,\.jw-case-exit\{\s*background:rgba\(255,255,255,\.62\);/,
  'original independent glass pill styling remains untouched');
 assert.match(viewerStyles,/\.jw-case-bottom-nav\{background:transparent;border:0;box-shadow:none;backdrop-filter:none\}/,
  'there is no new shared control toolbar');
 assert.match(viewerStyles,/\.jw-case-bottom-nav button,\.jw-case-exit\{border-radius:50%\}/,
  'round arrows and close button preserve their appearance');
});

test('every published study has a unique canonical URL that survives a reload',()=>{
 const base='https://johnwolfvision.com/?utm_source=portfolio#work';
 const hashes=new Set();
 for(const study of data.studies){
  const url=caseRouteUrl(base,study,data.studies);
  assert.equal(url.hash,'#work/'+study.id);
  assert.equal(url.searchParams.get('utm_source'),'portfolio');
  assert.equal(readCaseRoute(url.href,data.studies)?.id,study.id);
  assert.equal(caseStudyId({name:study.name},data.studies),study.id);
  hashes.add(url.hash);
 }
 assert.equal(hashes.size,10);
});
test('legacy Riches link, library, close and invalid paths have safe outcomes',()=>{
 const old='https://johnwolfvision.com/?case-study=riches&utm_source=dm';
 const project=readCaseRoute(old,data.studies);
 assert.equal(project.id,'riches');
 const canonical=caseRouteUrl(old,project,data.studies);
 assert.equal(canonical.hash,'#work/riches');
 assert.equal(canonical.searchParams.has('case-study'),false);
 assert.equal(canonical.searchParams.get('utm_source'),'dm');
 const library=caseRouteUrl(canonical.href,{name:'All case studies'},data.studies);
 assert.equal(library.hash,'#work/all');
 assert.equal(readCaseRoute(library.href,data.studies).name,'All case studies');
 assert.equal(caseRouteUrl(library.href,null,data.studies).hash,'#work');
 assert.equal(readCaseRoute('https://johnwolfvision.com/#work/not-real',data.studies),null);
 assert.equal(readCaseRoute('https://johnwolfvision.com/#about',data.studies),null);
 assert.equal(caseRouteUrl(old,{name:'Nurusa'},data.studies).hash,'#work/nurush');
});
test('gallery and reader share URL selection, browser history listeners and close cleanup',()=>{
 assert.match(gallery,/readCaseRoute\(window.location.href, caseContent.studies\)/);
 assert.match(gallery,/onSelect=\{setOpenedProject\}/);
 assert.match(gallery,/window.history\[project \? 'pushState' : 'replaceState'\]/);
 for(const event of ['popstate','hashchange']){
  assert.ok(gallery.includes("window.addEventListener('"+event+"', syncRoute)"));
  assert.ok(gallery.includes("window.removeEventListener('"+event+"', syncRoute)"));
 }
 assert.match(reader,/const active=caseStudyId\(selectedProject,entries\)/);
 assert.match(reader,/onSelect\(lookup\[id\]/);
});

test('Home can skip pre-orbit trajectories without changing any consumed motion values',async()=>{
 const {BEFORE_ORBIT,spiralGalleryPose}=await import('../src/SpiralGalleryMotion.js');
 for(const [w,h] of [[390,844],[820,1180],[1440,900]]){
  for(let i=0;i<21;i++)for(const phase of [0,.012,.085,.272,.284999]){
   const pose=spiralGalleryPose(phase,i,i<7?i:-1,w,h,{opacity:1});
   assert.ok(phase<pose.start);
   assert.equal(pose.start,BEFORE_ORBIT.start);
   assert.equal(pose.settle,BEFORE_ORBIT.settle);
  }
 }
});
test('all published reader artworks reserve intrinsic space before decoding',async()=>{
 const {artworkSize,gridArtworkSize}=await import('../src/caseArtwork.js');
 for(const study of data.studies){
  const paths=study.sections.flatMap(s=>s.type==='image'?[s.src]:s.type==='compare'?[s.before,s.after]:s.srcs||[]);
  if(study.cover&&!study.coverInGrid)paths.push(study.cover);
  for(const src of paths){
   const size=artworkSize(src);
   assert.ok(size?.width>0 && size?.height>0,src);
   assert.equal(gridArtworkSize(src).style.aspectRatio,'auto '+size.width+' / '+size.height);
  }
 }
});

test('the Chit-Chat podcast card links directly to its approved study',()=>{
 const card=gallery.match(/image: 10, id: '([^']+)', name: '([^']+)'/);
 assert.ok(card);
 const project={id:card[1],name:card[2]};
 assert.equal(project.name,byId['chit-chat'].name);
 assert.equal(project.id,'chit-chat');
 const url=caseRouteUrl('https://johnwolfvision.com/#work',project,data.studies);
 assert.equal(url.hash,'#work/chit-chat');
 assert.equal(readCaseRoute(url.href,data.studies).id,project.id);
});

test('Riches replaces its entire visible artwork sequence with seven byte-exact supplied originals',async()=>{
 const {createHash}=await import('node:crypto');
 const {artworkSize}=await import('../src/caseArtwork.js');
 const expected=[
  [
    "/brands/riches/riches-portrait-dec30.jpg",
    "97e2c1cf72dcebe2e89b3f98f594686c65ce102566ef0672c301a6e5a162146e"
  ],
  [
    "/brands/riches/riches-mood-board-dec30.jpg",
    "dccbbd1b85cf500fc9c71396a506b023ce95b63be0e9193bc7e101f396f46fb1"
  ],
  [
    "/brands/riches/riches-palette-dec30.png",
    "5f693ba49b5c3bfc859dafcbe6f8ba051e3143361de500f6852d5e7445182be3"
  ],
  [
    "/brands/riches/riches-wordmark-dec30.jpg",
    "0dc09f8f7f7c1d259ff16c9c6cd9f978283862e8adf7adfcf84638d4dfe85a79"
  ],
  [
    "/brands/riches/riches-packaging-dec30.jpg",
    "8ec0043504fa6415eb62b2684c0307e6fac4a0c07968db946b16e3a4dcfb1d61"
  ],
  [
    "/brands/riches/riches-packaging-detail-dec30.jpg",
    "2487b613d59cd9c148289ccb6767624148e65e4971a52c6104f01b2d8f25520d"
  ],
  [
    "/brands/riches/riches-products-dec30.jpg",
    "4d5d1c8413fe31046fbeca2d3e718d0c1fa383ad175f875ac47b30ee4f06d845"
  ]
];
 const study=byId.riches;
 assert.equal(study.tileCover,expected[0][0]);
 assert.deepEqual([study.cover,...study.sections.filter(s=>s.type==='image').map(s=>s.src)],expected.map(a=>a[0]));
 for(const [path,hash] of expected){
  assert.equal(createHash('sha256').update(readFileSync(resolve(root,'public'+path))).digest('hex'),hash);
  assert.ok(artworkSize(path)?.width>0);
 }
 assert.equal(study.sections.filter(s=>s.type==='text').length,1);
});

test('every study fills the credits-to-opening seam while preserving the exact Riches portrait',async()=>{
 const {createHash}=await import('node:crypto');
 const {artworkSize}=await import('../src/caseArtwork.js');
 const path='/brands/riches/riches-closing-portrait-dec31.png';
 assert.equal(byId.riches.closingArtwork,path);
 assert.deepEqual(artworkSize(path),{width:1920,height:1080});
 assert.equal(createHash('sha256').update(readFileSync(resolve(root,'public'+path))).digest('hex'),'019520839fb69ed505b6e8124338b4202701623c1b1babae71911cb7afd2306a');
 const nurushClosing='/brands/nurush/nurush-closing-white-logo-dec31.jpg';
 assert.equal(byId.nurush.closingArtwork,nurushClosing);
 assert.deepEqual(artworkSize(nurushClosing),{width:1440,height:810});
 assert.equal(createHash('sha256').update(readFileSync(resolve(root,'public'+nurushClosing))).digest('hex'),'34f76c3f067d459fd43363bbbd2f6750c6a9330dd81544c6bc6ab46b3bf2a78e');
 assert.ok(![byId.nurush.cover,...byId.nurush.sections.map(s=>s.src)].includes(nurushClosing));
 for(const study of data.studies){
  assert.ok(study.closingArtwork,study.id+' must fill the reading-cycle seam');
  assert.ok(artworkSize(study.closingArtwork)?.width,study.id+' must use dimensioned artwork');
  assert.ok(readFileSync(resolve(root,'public'+study.closingArtwork)).length>0);
 }
 const css=readFileSync(resolve(root,'src/CaseStudyReader.css'),'utf8');
 assert.match(css,/.jw-case-cycle--with-seam{padding-bottom:0}/);
 assert.match(css,/.jw-case-cycle--with-seam .jw-case-end{padding-bottom:24px}/);
 const reader=readFileSync(resolve(root,'src/CaseStudyReader.jsx'),'utf8');
 assert.match(reader,/jw-case-end[^\n]+\n\s+\{study\.closingArtwork&&<figure className="jw-case-image jw-case-seam-art"/);
});

test('NURUSH case-study artwork matches the five supplied originals in editorial order', async()=>{
 const {createHash}=await import('node:crypto');
 const {artworkSize}=await import('../src/caseArtwork.js');
 const expected=[
  [
    "/brands/nurush/nurush-produce-wordmark-dec31.jpg",
    "24f91e0c9f0990ca33fd2351ece1e22607e7abed67b450a158f3ed02bc00d4e4",
    1739,
    1024
  ],
  [
    "/brands/nurush/nurush-wordmark-study-dec31.png",
    "01ea3ec1874714acd489463fdb75b7f72da689a7c8e8ef2d0d3a71d1402cbf6d",
    1376,
    768
  ],
  [
    "/brands/nurush/nurush-market-palette-dec31.png",
    "365a7b54552e266357f10e951464dc5f77c5be24969c943d2e44a39004e44508",
    1376,
    768
  ],
  [
    "/brands/nurush/nurush-grocery-bag-dec31.png",
    "6bbb44a5f9c124f57f902217f8e417bc3181c90fbf31ffdf54825bc540acacd5",
    1376,
    768
  ],
  [
    "/brands/nurush/nurush-primary-logo-dec31.png",
    "69e3bd9ac894c27f60d99a10309eacd707602c5e8b65adc364250accefd03134",
    2048,
    768
  ]
];
 const study=byId.nurush;
 assert.deepEqual([study.cover,...study.sections.filter(s=>s.type==='image').map(s=>s.src)],expected.map(x=>x[0]));
 for(const [path,hash,width,height] of expected){
  assert.equal(createHash('sha256').update(readFileSync(resolve(root,'public'+path))).digest('hex'),hash);
  assert.deepEqual(artworkSize(path),{width,height});
 }
 assert.equal(study.tileCover,'/brands/nurush/stories-cover.webp');
});


test('Trovay replaces Better Mate in the same featured artwork slot and opens its own case study',async()=>{
 const match=gallery.match(/image: 5, id: '([^']+)', name: '([^']+)'/);
 assert.ok(match);
 assert.equal(match[1],'trovay');
 assert.equal(match[2],'Trovay');
 assert.ok(!gallery.includes('Better Mate'));
 assert.deepEqual([...gallery.matchAll(/\{ image: (\d+),/g)].slice(0,7).map(m=>Number(m[1])),[9,7,5,11,2,1,10]);
 assert.ok(gallery.includes('const ENTRY_ORDER = [4, 5, 6, 0, 1, 2, 3]'));
 const study=byId.trovay;
 const url=caseRouteUrl('https://johnwolfvision.com/#work',{id:match[1],name:match[2]},data.studies);
 assert.equal(url.hash,'#work/trovay');
 assert.equal(readCaseRoute(url.href,data.studies).id,'trovay');
 assert.notEqual(study.closingArtwork,study.cover);
 assert.ok(!study.sections.some(s=>s.src===study.closingArtwork));
 assert.equal(new Set([study.cover,...study.sections.map(s=>s.src),study.closingArtwork]).size,5);
 assert.equal(study.tileCover,'/brands/trovay/coastline-dec31.png');
 assert.deepEqual([study.cover,...study.sections.map(s=>s.src),study.closingArtwork],['coastline-dec31.png','airport-travelers-dec31.png','palette-dec31.png','booking-dec31.png','lisbon-ad-dec31.png'].map(name=>'/brands/trovay/'+name));
 const {artworkSize}=await import('../src/caseArtwork.js');
 for(const path of [study.cover,...study.sections.map(s=>s.src),study.closingArtwork]){
  assert.ok(existsSync(resolve(root,'public'+path)));
  assert.ok(artworkSize(path)?.width>0);
 }
});

 test('Hasty Movers adds six distinct originals without replacing a featured project',async()=>{
 const study=byId['hasty-movers'];
 const paths=[study.cover,...study.sections.map(s=>s.src),study.closingArtwork];
 assert.deepEqual(paths,["/brands/hasty-movers/identity-dec31.png", "/brands/hasty-movers/customer-boxes-dec31.png", "/brands/hasty-movers/fleet-wrap-dec31.png", "/brands/hasty-movers/packing-tape-dec31.png", "/brands/hasty-movers/packing-scene-dec31.png", "/brands/hasty-movers/booking-app-dec31.png"]);
 const {artworkSize}=await import('../src/caseArtwork.js');
 const {createHash}=await import('node:crypto');
 const hashes=["a2b527632b4f4fd12f8bb0ad2845d294b3844dba0f89c3e2525a7215b1c57f9e", "756a043896637f6c6171bdae4327015fae567776da2feb37e427b76f93958349", "f175dd2bf02e1e789496b771ef4e0eb2a15e0cc60480c8e649d326f7574970f6", "7cd17e52a798dce4a0086bc19b86dcf56e16dbc888f96a637e585bd5bbd8e42a", "55c5c3f635f3a6b838bc3077270a35b2499ed20bb6214f200a067d55753fa3b0", "8f03c883a020cc455603104f076e0b015edc90e6af87781c588fa72826ade23a"];
 for(const [i,path] of paths.entries()){assert.deepEqual(artworkSize(path),{width:1376,height:768});assert.equal(createHash('sha256').update(readFileSync(resolve(root,'public'+path))).digest('hex'),hashes[i]);}
 assert.equal(new Set(paths).size,6);
 assert.equal(readCaseRoute('https://johnwolfvision.com/#work/hasty-movers',data.studies).id,'hasty-movers');
 assert.ok(!gallery.includes("id: 'hasty-movers'"));
});
