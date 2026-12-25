import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rollingGlyphs } from '../src/rollingTitleGlyphs.js';
import { galleryHeadPlacement, galleryCameraProgress, CAMERA_DESCENT, spiralGalleryPose } from '../src/SpiralGalleryMotion.js';
import { sectionBoundaryDelta, rearmSectionBoundary, naturalSectionLandingDelta, naturalSectionTargets, rearmNaturalLanding } from '../src/about/section-boundary-snap.js';
import { sharedGlowReveal } from '../src/visual-continuity-motion.js';
import { isMobileHeadTap, centeredToolScrollLeft } from '../src/about/mobile-interactions.js';
import { mobileStoryExclusion } from '../src/about/mobile-story-flow.js';
import {centeredHeadWordParts, headWordEdgeDistance, headPartingSlots} from '../src/about/head-word-split.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const css = read('../src/NewHomepage.css');
const title = read('../src/RollingTitle.jsx');
const subtitle = read('../src/EmergingSubtitle.jsx');
const homepage = read('../src/NewHomepage.jsx');
const head = read('../src/HomepageHead.jsx');

test('mobile typography gets its anchor from the actual projected 3D head', () => {
  assert.match(head, /const publishHeadAnchor = \(\) =>/);
  assert.match(head, /pivot\.getWorldPosition\(new THREE\.Vector3\(\)\)/);
  assert.match(head, /headHalfHeight = dimensions\.y \* scale \* 0\.5/);
  assert.match(head, /onAnchorRef\.current\(\{/);
  assert.match(homepage, /const receiveHeadAnchor = point =>/);
  assert.match(homepage, /point\.topY - rect\.top/);
  assert.match(homepage, /point\.bottomY - rect\.top/);
  assert.match(head, /const projectedBottom = bottom\.project\(camera\)/);
  assert.match(homepage, /onAnchor=\{receiveHeadAnchor\}/);
  assert.match(homepage, /style=\{mobileHeadAnchorStyle\}/);
});

test('mobile title and its white silhouette are re-centered together behind head', () => {
  assert.match(css, /@media \(max-width: 700px\)/);
  assert.match(css, /\.jw-new-home__rolling-title \.jw-roll-scene,/);
  assert.match(css, /\.jw-title-head-ink \.jw-roll-scene/);
  assert.match(css, /translate\(var\(--jw-head-local-x, 50%\), var\(--jw-head-local-y, 50%\)\)/);
  assert.match(css, /scale\(\.90\)/);
  assert.match(css, /translate\(calc\(0% - var\(--jw-title-center, 50%\)\), -50%\)/);
  assert.match(title, /const TITLE_INK_CENTERS = rollingGlyphs\.map/);
  assert.match(title, /'--jw-title-center': TITLE_INK_CENTERS\[sceneIndex\]/);
  assert.match(title, /className="jw-title-head-ink__artboard" style=\{anchorStyle\}/);
});

test('every animated title fits within a centered phone artboard with side margins', () => {
  assert.equal(rollingGlyphs.length, 7);
  for (const glyphs of rollingGlyphs) {
    const minX = Math.min(...glyphs.map(g => g.x));
    const maxX = Math.max(...glyphs.map(g => g.x + g.w));
    const centeredLeft = 0.5 - .90 * (maxX - minX) / (2 * 1440);
    const centeredRight = 0.5 + .90 * (maxX - minX) / (2 * 1440);
    assert.ok(centeredLeft > .035 && centeredRight < .965,
      'each enlarged title must remain inside its own phone artboard');
  }
});

test('the original purple dot and subtitle remain one centered SVG above head', () => {
  assert.match(subtitle, /const SUBTITLE_INK_MIDPOINT = \[/);
  assert.match(subtitle, /'--jw-subtitle-mobile-center'/);
  assert.match(css, /width: 280vw;\s*height: 157\.5vw;/);
  assert.match(css, /left: calc\(var\(--jw-head-local-x, 50%\) - var\(--jw-subtitle-mobile-center\)\)/);
  assert.match(css, /top: calc\(var\(--jw-head-local-top, 35%\) - 20px - 58\.33vw\)/);
  assert.match(subtitle, /src={`\/new-homepage\/subtitle-\$\{slug\}\.svg`}/);
  assert.match(subtitle, /sink: \(\) => animateTo/);
  assert.match(subtitle, /rise: \(\) => animateTo/);
});

test('phone-only indicators follow the rendered bottom edge of the 3D head', () => {
  assert.match(css, /--jw-head-local-bottom, 100%/);
  assert.match(homepage, /'--jw-head-local-bottom'/);
  assert.match(css, /\.jw-new-home__indicators \{\s*top: calc\(var\(--jw-head-local-bottom/);
});

test('mobile head remains at its original height during the outward paper orbit', () => {
  const height = 844;
  const phase = .78;
  const ringShift = -height * CAMERA_DESCENT * galleryCameraProgress(phase);
  const mobile = galleryHeadPlacement(phase, height, 390);
  const desktop = galleryHeadPlacement(phase, height, 1280);
  assert.equal(mobile.shift, 0,
    'mobile head must not descend to the misplaced paper mask');
  assert.ok(Math.abs(desktop.shift - ringShift) > 1,
    'desktop should retain its earlier approved settle');
  assert.equal(galleryHeadPlacement(0, height, 390).shift, 0);
  assert.ok(Math.abs(galleryHeadPlacement(0, height, 1280).shift) < 1e-8);
  for (const p of [0, .12, .40, .78, .89, .99, 1]) {
    assert.deepEqual(galleryHeadPlacement(p, height, 390),
      { shift: 0, scale: 1 }, 'mobile head must not move on Home');
  }
  const mobileCard = spiralGalleryPose(.65, 0, -1, 390, height,
    { x: 0, y: 0, z: 0, scale: 1, ry: 0, opacity: 1 });
  const desktopCard = spiralGalleryPose(.65, 0, -1, 1280, height,
    { x: 0, y: 0, z: 0, scale: 1, ry: 0, opacity: 1 });
  assert.ok(Number.isFinite(mobileCard.y) && Number.isFinite(desktopCard.y));
  const sequence = read('../src/ProjectsSequence.jsx');
  assert.match(sequence, /galleryHeadPlacement\(p, height, width\)/);
});

test('all seven original scenes and their paper/head animation systems remain intact', () => {
  assert.equal((homepage.match(/slug: '/g) || []).length, 7);
  assert.match(homepage, /<RollingTitle/);
  assert.match(homepage, /<EmergingSubtitle/);
  assert.match(homepage, /jw-continuous-head/);
  assert.match(homepage, /Shared cards render once outside Home and Work/);
});

test('homepage replaces arrow buttons with an accessible animated swipe-up cue', () => {
  assert.doesNotMatch(homepage, /jw-new-home__buttons|Previous discipline|Next discipline/);
  assert.doesNotMatch(css, /jw-new-home__buttons/);
  assert.match(homepage, /className="jw-new-home__swipe-cue" href="#work"/);
  assert.match(homepage, /aria-label="Swipe up or tap to explore selected work"/);
  assert.match(css, /\.jw-new-home__swipe-cue \{[\s\S]*?left: 50%;[\s\S]*?bottom: 0;/);
  assert.match(css, /@keyframes jw-swipe-cue-rise/);
  assert.match(css, /\.jw-new-home__swipe-cue-chevrons::before/);
  assert.match(css, /animation: none;/);
  assert.match(homepage, /onPointerUp=\{pointerEnd\}/);
  assert.match(homepage, /requestAdvance\(i, 'direct'\)/);
});

test('natural section boundaries preserve the existing direction-specific geometry', () => {
  assert.equal(sectionBoundaryDelta(200,800),200);
  assert.equal(sectionBoundaryDelta(-200,800,false,-1),-200);
  assert.equal(sectionBoundaryDelta(-200,800,false,1),null);
  assert.equal(sectionBoundaryDelta(-200,800),null);
  assert.equal(sectionBoundaryDelta(200,800,false,-1),null);
  assert.equal(sectionBoundaryDelta(0,800),null);
  assert.equal(sectionBoundaryDelta(700,800),null);
  assert.equal(sectionBoundaryDelta(-500,800),null);
  assert.equal(sectionBoundaryDelta(200,800,true),null);
  assert.equal(rearmSectionBoundary(700,800),true);
  assert.equal(rearmSectionBoundary(-650,800),true);
  assert.equal(rearmSectionBoundary(-100,800),false);
  assert.deepEqual(naturalSectionTargets(),['about','about-capabilities','about-tools','contact']);
  const source=read('../src/about/section-boundary-snap.js');
  const app=read('../src/main.jsx');
  assert.match(app,/installSectionBoundarySnap\(\)/);
  assert.doesNotMatch(source,/ScrollTrigger|preventDefault|pin:/);
  assert.match(source,/window\.addEventListener\('touchstart',onTouchStart,\{passive:true\}\)/);
  assert.match(source,/window\.removeEventListener\('touchend',onTouchEnd\)/);
  assert.match(source,/scrollDirection=Math\.sign\(y-lastScrollY\)/);
  assert.match(source,/consumed\.has\(node\),scrollDirection/);
  assert.match(source,/top < 0 && direction >= 0/);
});
test('a first gesture on every device starts the complete 21-card transition, reverse is preserved', () => {
  const seq = read('../src/ProjectsSequence.jsx');
  assert.match(seq, /HOME_AUTO_LAND_PHASE, 1\.001\)/);
  assert.match(seq, /const duration = homeGalleryTransitionDuration\(/);
  assert.match(seq, /markGallerySettled, 'sine\.inOut'/);
  assert.match(seq, /const returnViewports = Math\.abs\(window\.scrollY - pinned\.start\)/);
  assert.match(seq, /queuedGalleryDeparture = origin\.direction/);
  assert.match(seq, /next === 'about'\) leaveForAbout\(\)/);
  assert.match(seq, /next === 'home'\) leaveForHome\(\)/);
  assert.match(seq, /animatePageTo\(pinned\.start, duration,/);
  assert.match(seq, /returnViewports, true/);
  assert.match(seq, /pinSpacing: true/);
});

test('mobile About chapters use content-driven flow rather than fixed viewport positions', () => {
  const css = read('../src/AboutExperience.css');
  const about = read('../src/AboutExperience.jsx');
  const head = read('../src/HomepageHead.jsx');
  const mobile = css.split('@media (max-width: 800px) {').at(-1);
  assert.match(mobile, /\.jw-about-story-messages \{[\s\S]*?position: relative;/);
  assert.match(mobile, /display: flex;\s*flex-direction: column;/);
  assert.match(mobile, /gap: clamp\(24px, 3\.4svh, 36px\)/);
  assert.match(mobile, /padding: max\(0px, calc\(100svh - 110px\)\) clamp\(46px, 12vw, 62px\) 0;/);
  assert.match(mobile, /\.jw-about-message\[data-story\] \{ top: auto !important; \}/);
  assert.doesNotMatch(mobile, /\.jw-about-message\[data-story="[1-4]"\] \{ top:/);
  assert.match(about, /lastChapter\.getBoundingClientRect\(\)\.bottom - top/);
  assert.match(about, /section\.style\.minHeight =/);
  assert.equal((about.match(/<article[^>]*data-story="/g) || []).length, 4);
  // The mobile layout does not instantiate a second portrait/3D story.
  assert.match(head, /window\.innerWidth > 800[\s\S]*?installFloatingStory/);
  assert.doesNotMatch(about, /<HomepageHead|head-interactive\.glb/);
});

test('mobile Tools wheel selects a centered icon with touch and keyboard access', () => {
 const source=read('../src/ChoiceOfTools.jsx');
 assert.match(source,/const \[selectedIndex, setSelectedIndex\] = useState\(0\)/);
 assert.match(source,/toolWheelPose\(index, selectedIndex, CHOICE_OF_TOOLS\.length\)/);
 assert.match(source,/onPointerDown=\{onPointerDown\} onPointerMove=\{onPointerMove\}/);
 assert.match(source,/onPointerUp=\{onPointerUp\} onPointerCancel=\{onPointerCancel\}/);
 assert.match(source,/pointerType|toolStepsFromDrag/);
 assert.match(source,/onKeyDown=\{onKeyDown\}/);
 assert.match(source,/aria-pressed=\{index === selectedIndex\}/);
 assert.match(source,/setSelectedIndex\(index\)/);
 assert.doesNotMatch(source,/centeredToolScrollLeft|row\.scrollTo\(/,
  'old horizontal strip no longer controls tool selection');
});

test('mobile head reacts to a deliberate tap and follows touch without blocking scrolling', () => {
  assert.equal(isMobileHeadTap(100, 100, 110, 104), true);
  assert.equal(isMobileHeadTap(100, 100, 100, 116), true);
  assert.equal(isMobileHeadTap(100, 100, 100, 117), false);
  assert.equal(isMobileHeadTap(100, 100, 100, 250), false);
  assert.equal(isMobileHeadTap(NaN, 100, 100, 100), false);
  const source = read('../src/HomepageHead.jsx');
  assert.match(source, /let headTouch = null;/);
  assert.match(source, /headTouch\.id !== event\.pointerId/);
  assert.match(source, /window\.innerWidth > 800 \|\| !aboutIsVisible\(\)/);
  assert.match(source, /isMobileHeadTap\(initial\.x, initial\.y,/);
  assert.match(source, /reactToHeadContact\(initial\.contact\)/);
  assert.match(source, /window\.addEventListener\('pointerup', onPointerUp\)/);
  assert.match(source, /window\.addEventListener\('pointercancel', onPointerUp\)/);
  assert.match(source, /window\.removeEventListener\('pointercancel', onPointerUp\)/);
  const touchHandlers = source.slice(
    source.indexOf('const onPointerMove = event =>'),
    source.indexOf('const stop = () =>'));
  assert.doesNotMatch(touchHandlers, /event\.preventDefault\(\)/,
    'touch movement must not hijack vertical page scrolling');
});

test('mobile About story reveals each chapter and a tapped word highlights independently', () => {
  const page = read('../src/AboutExperience.jsx');
  const css = read('../src/AboutExperience.css');
  const ink = read('../src/WordHighlight.css');
  assert.match(page, /const chapterVisibility = new IntersectionObserver/);
  assert.match(page, /entry\.target\.classList\.add\('is-in-view'\)/);
  assert.match(page, /chapterVisibility\.unobserve\(entry\.target\)/);
  assert.match(page, /section\.classList\.add\('jw-about-mobile-reveal-ready'\)/);
  assert.match(page, /window\.addEventListener\('scroll', clearTouchedWord, \{ passive: true \}\)/);
  assert.match(page, /section\.addEventListener\('pointerdown', onWordTouch, \{ passive: true \}\)/);
  assert.match(page, /chapterVisibility\.disconnect\(\)/);
  assert.match(css, /\.jw-about-mobile-reveal-ready \.jw-about-message\.is-in-view/);
  assert.match(css, /\.jw-about-mobile-reveal-ready \.jw-about-message \{\s*opacity: 1 !important/);
  assert.match(ink, /\.jw-hover-word\.is-touched/);
  assert.match(css, /data-tools-in-view="true"\] \.jw-about-color-switch/);
  assert.doesNotMatch(page, /<canvas|<HomepageHead/);
});

test('mobile tool wheel emerges from bottom with enlarged icon at top center',async()=>{
 const {wrapToolIndex,relativeToolOffset,toolWheelPose,toolStepsFromDrag} =
  await import('../src/about/tool-wheel-geometry.js');
 assert.equal(wrapToolIndex(-1,9),8);
 assert.equal(wrapToolIndex(9,9),0);
 assert.equal(relativeToolOffset(8,0,9),-1);
 assert.equal(relativeToolOffset(1,0,9),1);
 assert.equal(toolWheelPose(0,0,9).sideX,'0.000%');
 assert.equal(toolWheelPose(0,0,9).sideY,'50.000%');
 assert.equal(toolWheelPose(0,0,9).bottomX,'50.000%');
 assert.equal(toolWheelPose(0,0,9).bottomY,'0.000%');
 assert.ok(toolWheelPose(0,0,9).scale>toolWheelPose(1,0,9).scale);
 assert.equal(toolWheelPose(4,0,9).visible,false);
 assert.equal(toolStepsFromDrag(138),2);
 assert.equal(toolStepsFromDrag(-130),-2);
 assert.equal(toolStepsFromDrag(10),0);
 const css=read('../src/ChoiceOfTools.css');
 assert.match(css,/right: max\(-520px, -40vw\);/,
  'desktop wheel approaches from the right');
 assert.match(css,/@media \(max-width: 600px\)/);
 assert.match(css,/\.jw-about-tools__wheel \{\s*width: 100%;\s*left: 50%;\s*right: auto;[\s\S]*?top: min\(calc\(63\.5% - 72px\), calc\(100% - clamp\(12px, 2\.5svh, 24px\) - 107px - clamp\(112px, 31vw, 168px\)\)\);/,
  'the clipped horizon spans the phone between head and details');
 assert.match(css,/left: var\(--jw-mobile-x\);\s*top: calc\(36px \+ var\(--jw-mobile-y\)\);/);
 assert.match(css,/touch-action: pan-y;/);
 assert.equal(toolWheelPose(0,0,9).mobileX,'50.000%');
 assert.equal(toolWheelPose(0,0,9).mobileY,'0.000vw');
  assert.match(css,/overflow: hidden;/);
  for(let active=0;active<9;active++){
    const poses=Array.from({length:9},(_,i)=>toolWheelPose(i,active,9));
    assert.equal(poses.filter(p=>p.mobileVisible).length,5);
    assert.ok(poses.filter(p=>!p.mobileVisible).every(p=>p.mobileOpacity===0));
    const crest=poses[active];
    const next=poses[(active+1)%9];
    const outer=poses[(active+2)%9];
    assert.ok(parseFloat(crest.mobileY)<parseFloat(next.mobileY));
    assert.ok(parseFloat(next.mobileY)<parseFloat(outer.mobileY));
    assert.ok(crest.mobileScale>next.mobileScale);
    assert.ok(parseFloat(outer.mobileX)>90);
    assert.ok(parseFloat(poses[(active+7)%9].mobileX)<10);
  }
 for(let i=0;i<9;i++){
   assert.deepEqual(toolWheelPose(i,0,9),toolWheelPose(i,9,9));
   assert.deepEqual(toolWheelPose(i,8,9),toolWheelPose(i,-1,9));
 }
 assert.match(css,/touch-action: none;/,
  'only direct touch on wheel icons claims vertical rotation');
 assert.match(css,/pointer-events: none;/,
  'the wheel background cannot trap normal page scrolling');
});

test('capability rows preserve reversible scroll motion while avoiding offscreen repaints', () => {
  const source = read('../src/AboutCapabilities.jsx');
  assert.match(source, /const segmentWidths = \[\]/);
  assert.match(source, /if \(rect\.bottom <= 0 \|\| rect\.top >= window\.innerHeight\) return/);
  assert.match(source, /new ResizeObserver\(measureSegments\)/);
  assert.match(source, /segmentWidths\[index\]/);
  assert.match(source, /requestAnimationFrame\(positionRows\)/);
  assert.match(source, /window\.addEventListener\('scroll', schedule, \{ passive: true \}\)/);
});

test('the persistent 3D head follows finger coordinates from any section without hijacking touch scroll', () => {
  const source = read('../src/HomepageHead.jsx');
  assert.match(source, /let activeTouchId = null;/);
  assert.match(source, /const followScreenPoint = \(clientX, clientY\) =>/);
  assert.match(source, /const onTouchStart = event =>/);
  assert.match(source, /const onTouchMove = event =>/);
  assert.match(source, /candidate\.identifier === activeTouchId/);
  assert.match(source, /followScreenPoint\(touch\.clientX, touch\.clientY\)/);
  assert.match(source, /window\.addEventListener\('touchmove', onTouchMove, \{ passive: true \}\)/);
  assert.match(source, /window\.addEventListener\('touchstart', onTouchStart, \{ passive: true \}\)/);
  assert.match(source, /window\.removeEventListener\('touchmove', onTouchMove\)/);
  assert.match(source, /activeTouchId = null;/);
  const touchScope = source.slice(source.indexOf('const followScreenPoint'),
    source.indexOf('const getContact'));
  assert.doesNotMatch(touchScope, /preventDefault|stopPropagation|setPointerCapture/);
  assert.match(source, /event\.target\.closest\?\.\(/,
    'head tap reaction still excludes buttons and story words');
  assert.match(source, /isMobileHeadTap\(initial\.x, initial\.y,/);
});



test('mobile About preserves original paragraphs while rendering two measured nonoverlapping line runs',()=>{
 const css=read('../src/AboutExperience.css');
 const source=read('../src/about/bilateral-story-flow.js');
 const entry=read('../src/about/mobile-story-flow.js');
 const about=read('../src/AboutExperience.jsx');
 assert.match(css,/\.jw-about-message\.jw-about-bilateral-active > p \{/);
 assert.match(css,/\.jw-about-bilateral-layer \{/);
 assert.match(css,/\.jw-about-message \.jw-hover-word\.jw-about-bilateral-word \{/);
 assert.match(css,/overflow-wrap: normal;/);
 assert.match(css,/word-break: normal;/);
 assert.match(source,/export function layoutBilateralStory/);
 assert.match(source,/return \{placements,rows,height:Math\.ceil\(y\),bilateralRows,splitWords\}/);
 assert.match(source,/layer\.setAttribute\('aria-hidden','true'\)/);
 assert.match(source,/article\.appendChild\(layer\)/);
 assert.match(source,/article\.classList\.add\('jw-about-bilateral-active'\)/);
 assert.match(entry,/export \{installMobileStoryFlow\} from '\.\/bilateral-story-flow\.js'/);
 assert.match(about,/installMobileStoryFlow\(section\)/);
});
test('an ellipse follows the same projected head in either text direction', () => {
  const article = { left: 24, right: 366, top: 200, bottom: 650 };
  const head = { left: 150, right: 238, top: 320, bottom: 530 };
  for (const side of ['left','right']) {
    const shape = mobileStoryExclusion(article,head,side);
    assert.equal(shape.side,side);
    assert.ok(shape.width > 0 && shape.width <= 342);
    const anchor = side==='right' ? article.right-shape.width : article.left;
    assert.equal(anchor+shape.cx,194);
    assert.equal(shape.cy,225);
    assert.ok(shape.rx > 44 && shape.ry > 105);
  }
  assert.equal(mobileStoryExclusion(article,
    {left:401,right:500,top:320,bottom:530},'left'),null);
  assert.equal(mobileStoryExclusion(article,null,'left'),null);
});

test('head tap optical shader preserves dark About ink rather than painting white fog', () => {
  const source = read('../src/about/optical-ripple.js');
  const about = read('../src/AboutExperience.jsx');
  const css = read('../src/AboutExperience.css');
  // A white offscreen WebGL source is NOT an opaque replacement image.
  assert.match(source, /float glassAlpha = max\(textCoverage \* \.96, lightAlpha\)/);
  assert.match(source, /float alpha = disc \* \(1\.0 - headCoverage\) \* glassAlpha;/);
  assert.doesNotMatch(source, /float alpha = disc \* \(1\.0 - headCoverage\) \* \(0\.98/);
  assert.match(source, /float lightAlpha = min\(\.58, opticalLight \* \.32\)/);
  assert.match(source, /float headCoverage = texture2D\(uHeadMask, vUv\)\.a/);
  assert.match(source, /const keepMobileHeadline = window\.innerWidth <= 800/);
  assert.match(source, /uniform float uMobileDOM;/);
  assert.match(source, /if \(uMobileDOM > 0\.5\) \{/);
  assert.match(source, /min\(refractedBase, vec3\(\.30\)\)/);
  assert.match(source, /glassAlpha = max\(refractedInk \* \.76, lightAlpha \* \.72\)/);
  assert.match(source, /uniforms\.uMobileDOM\.value = window\.innerWidth <= 800 \? 1 : 0/);
  assert.match(source, /if \(!rendered\)\s+for \(const line of headlineLines\) line\.style\.visibility = ''/);
  assert.match(source, /if \(!keepMobileHeadline\)\s+for\(const line of headlineLines\)line\.style\.visibility='hidden'/);
  assert.match(source, /if \(!keepMobileHeadline\) renderer\.render\(headlineScene,overlayCamera\)/);
  // The original wave remains; its separate mobile DOM copy is not wiped
  // by an unrelated headline animationend or a conflicting transform.
  assert.match(about, /--jw-about-wave-delay/);
  assert.match(about, /\.jw-about-message \.jw-hover-word'/);
  assert.match(about, /impactCleanup = window\.setTimeout\(clearImpact, 1550\)/);
  assert.match(css, /@keyframes jw-about-mobile-ink-impact/);
  assert.match(css, /translate: 4px -4px/);
  assert.match(css, /\.jw-about-message \.jw-hover-word \{[\s\S]*?transform: none;/);
  assert.match(css, /0%, 100% \{ filter: none; translate: 0 0; scale: 1; \}/);
});



test('bilateral geometry updates use one head projection and do not reposition original text',()=>{
 const source=read('../src/about/bilateral-story-flow.js');
 const about=read('../src/AboutExperience.jsx');
 assert.match(source,/const laid=layoutBilateralStory\(e\.paragraphs/);
 assert.match(source,/section\.addEventListener\('jw-about-head-envelope',onHead\)/);
 assert.match(source,/window\.addEventListener\('scroll',schedule,\{passive:true\}\)/);
 assert.match(source,/e\.article\.style\.minHeight=required\+'px'/);
 assert.match(source,/window\.innerWidth<=800/);
 assert.match(source,/e\.layer\.remove\(\)/);
 assert.doesNotMatch(source,/preventDefault|word\.style\.transform/);
 assert.match(about,/disposeMobileStory\(\)/);
});
test('all post-Projects sections share one cancellable native scroll owner',()=>{
  const toolsSnap=read('../src/about/tools-soft-snap.js');
  const boundaries=read('../src/about/section-boundary-snap.js');
  const about=read('../src/AboutExperience.jsx');
  assert.doesNotMatch(about,/installToolsSoftSnap\(/,
    'Tools must not run a second competing scroll aligner');
  assert.match(boundaries,/mobileToolLandingTarget\(rect\.height,viewport\)/,
    'mobile Tools retains its navigation-header clearance');
  assert.match(boundaries,/mobileToolLandingTarget\(rect\.height,viewport\) \?\? 0 : 0/,
    'desktop Tools retains its approved full-screen alignment');
  assert.match(boundaries,/naturalSectionLandingDelta\(offset,viewport,/,
    'Tools and the other sections use the same landing policy');
  assert.doesNotMatch(boundaries,/mobileToolLandingDelta\(|toolSnapDelta\(/);
  assert.deepEqual(naturalSectionTargets(),
    ['about','about-capabilities','about-tools','contact']);
  assert.match(boundaries,/window\.addEventListener\('scroll',onScroll,\{passive:true\}\)/);
  assert.match(boundaries,/window\.addEventListener\('scrollend',onScrollEnd,\{passive:true\}\)/);
  assert.match(boundaries,/window\.addEventListener\('wheel',userInput,\{passive:true,capture:true\}\)/);
  assert.match(boundaries,/document\.querySelector\('\.jw-case-reader'\)/,
    'the open case-study reader never triggers page-level landings');
  assert.doesNotMatch(boundaries,/preventDefault\s*\(/);
  assert.doesNotMatch(toolsSnap,/preventDefault\s*\(/);
});

test('paper GPU redraws stop in About and Tools but preserve Home/Projects and reversibility', async () => {
  const { needsPaperFrame } = await import('../src/about/paper-frame-visibility.js');
  assert.equal(needsPaperFrame(0, 0, false, false), true, 'Home ring plays');
  assert.equal(needsPaperFrame(.7, 0, true, true), true, 'Home train runs');
  assert.equal(needsPaperFrame(1, .5, true, true), true, 'gallery papers depart');
  assert.equal(needsPaperFrame(1, 1, false, true), true, 'clear departure once');
  assert.equal(needsPaperFrame(1, 1, false, false), false, 'Tools does not redraw papers');
  assert.equal(needsPaperFrame(1, 1, false, false), false, 'Contact does not redraw papers');
  assert.equal(needsPaperFrame(1, .8, false, false), true, 'reverse entrance redraws');
  assert.equal(needsPaperFrame(.5, 1, false, false), true, 'reverse Home redraws');
  const sequence = read('../src/ProjectsSequence.jsx');
  assert.match(sequence, /const paperActive = needsPaperFrame\(p, handoff, isShown, false\)/);
  assert.match(sequence, /if \(paperActive \|\| paperWasActive\)/);
  assert.match(sequence, /paperWasActive = paperActive/);
  assert.match(sequence, /gpuPaperRef\.current\?\.draw\(p\)/);
  const head = read('../src/HomepageHead.jsx');
  assert.match(head, /lastStoryChapter\.getBoundingClientRect\(\)\.bottom > -80/);
  assert.match(head, /const motion = controller\.advance\(dt\)/);
  assert.match(head, /if \(!headOnscreen \|\| readerOpen\) return;[\s\S]+controller\.advance\(dt\)/);
});

test('Upgrade 3 centers mobile About copy between matching safe gutters, away from vertical ABOUT', () => {
  const css = read('../src/AboutExperience.css');
  const mobile = css.split('@media (max-width: 800px) {').at(-1);
  assert.match(css, /#root \.about\.jw-about-experience > \.jw-about-heading/);
  assert.match(mobile, /\.jw-about-story-messages \{[\s\S]*?padding: max\(0px, calc\(100svh - 110px\)\) clamp\(46px, 12vw, 62px\) 0;/);
  assert.match(mobile, /\.jw-about-message, \.jw-about-message\.story-left, \.jw-about-message\.story-right \{[\s\S]*?width: 100%;[\s\S]*?margin-inline: auto;/);
  for (const width of [320, 375, 390, 430, 700, 800]) {
    const gutter = Math.max(46, Math.min(width * .12, 62));
    assert.ok(gutter >= 46, 'the text must clear the sticky vertical ABOUT letters');
    assert.ok(width - 2 * gutter >= 220, 'readable mobile paragraph width remains');
    assert.equal((width - 2 * gutter) / 2 + gutter, width / 2,
      'left and right insets must remain equal');
  }
  // Keep the approved 3D-head text flow and all original story blocks.
  const about = read('../src/AboutExperience.jsx');
  assert.equal((about.match(/<article[^>]*data-story="/g) || []).length, 4);
  assert.match(about, /installMobileStoryFlow\(section\)/);
  assert.match(mobile, /\.jw-about-bilateral-layer \{/);
});

test('one moving glow is visible throughout the post-Home site without section seams', () => {
  assert.equal(sharedGlowReveal(1000,800),0,'the homepage remains white');
  assert.equal(sharedGlowReveal(720,800),0,'before Work enters, no glow');
  assert.equal(sharedGlowReveal(120,800),1,'Work has full purple glow');
  assert.equal(sharedGlowReveal(-350,800),1,'About and Contact share the glow');
  assert.equal(sharedGlowReveal(NaN,800),0);
  assert.equal(sharedGlowReveal(0,0),0);
  let last=0;
  for(let top=720;top>=120;top-=30){
    const now=sharedGlowReveal(top,800);
    assert.ok(now>=last && now<=1,'glow appears smoothly, not in steps');
    last=now;
  }
  const component=read('../src/VisualContinuity.jsx');
  const css=read('../src/visual-continuity.css');
  const about=read('../src/AboutExperience.css');
  assert.match(component,/targetVisibility=sharedGlowReveal\(workTop,height\)/);
  assert.match(component,/\['#work',64,59\]/);
  assert.match(component,/\['#about',37,47\]/);
  assert.match(component,/\['#contact',64,55\]/);
  assert.match(component,/\['footer',48,46\]/);
  assert.equal((component.match(/className="site-light-field"/g)||[]).length,1);
  assert.match(css,/\.site-light-field \{[\s\S]*?position:fixed/);
  assert.match(css,/#root main \{ position:relative;z-index:1;background:transparent; \}/);
  assert.match(css,/#root footer \{[\s\S]*?background:transparent;/);
  assert.match(css,/#root \.contact-section \{ background:transparent; \}/);
  assert.match(about,/background: transparent;/);
  assert.doesNotMatch(about,/background-attachment: fixed/);
  assert.doesNotMatch(css,/filter:blur\(26px\)/);
  assert.match(component,/mq\.matches\?0:time\/1000/);
});

test('split fragments preserve every original letter, punctuation and word order', () => {
  for (const token of ['fortunate','experienced.','intangible','imaginations,',
    'function','beautiful','“subjective.”','Photoshop,','development,']) {
    const halves=centeredHeadWordParts(token);
    assert.ok(halves);
    assert.equal(halves.join(''),token);
    assert.ok(halves[0].length && halves[1].length);
  }
  for (const token of ['a','to','head','life!','3D','I']) {
    assert.equal(centeredHeadWordParts(token),null);
  }
  assert.equal(centeredHeadWordParts(null),null);
  const render=read('../src/WordHighlight.jsx');
  const about=read('../src/AboutExperience.jsx');
  assert.match(render,/headSplit = false/);
  assert.match(render,/centeredHeadWordParts\(part\)/);
  assert.match(render,/jw-head-splittable/);
  assert.match(render,/jw-head-word-first/);
  assert.match(render,/jw-head-word-last/);
  assert.match(about,/<WordHighlight headSplit>Well, it's the creation/);
  assert.match(about,/<WordHighlight>Design is life!<\/WordHighlight>/,
    'the original Home/About intro is still intact');
});

test('word halves land on opposite sides of the projected head at the same line height',()=>{
  const article={left:46,right:344,top:200,bottom:640};
  const head={left:157,right:233,top:290,bottom:490};
  const center=headPartingSlots(article,head,390,34,43);
  assert.ok(center,'middle-height word has two safe outside positions');
  assert.ok(center.leftX+34 < head.left,
    'first half must be entirely to the LEFT of the silhouette');
  assert.ok(center.rightX > head.right,
    'second half must start to the RIGHT of the silhouette');
  assert.ok(center.rightX-center.leftX>90,
    'the travel must be across the head, not a tiny letter gap');
  assert.ok(center.leftX >= article.left);
  assert.ok(center.rightX+43 <= article.right);
  const shoulder=headPartingSlots(article,head,306,34,43);
  assert.ok(shoulder,'curved head shoulder remains available');
  assert.ok(shoulder.opening<center.opening,
    'word halves follow the actual narrowing head outline by height');
  assert.equal(headPartingSlots(article,head,390,100,130),null,
    'if both halves cannot fit, keep the original word intact');
  assert.equal(headPartingSlots(article,head,100,34,43),null);
  assert.equal(headPartingSlots(article,null,390,34,43),null);
});

test('measured two-sided rows allocate left and right words without overlap',async()=>{
 const {layoutBilateralStory}=await import('../src/about/bilateral-story-flow.js');
 const make=(w,a=0,b=0)=>({text:'word',width:w,
   firstWidth:a,lastWidth:b,spaceWidth:5});
 const head={left:110,right:190,top:-10,bottom:130};
 const result=layoutBilateralStory([[
   make(50),make(70,30,40),make(30),make(42),
   make(40),make(45),make(25)]],300,head,32,17,10);
 assert.ok(result.bilateralRows>0);
 assert.ok(result.splitWords>=1,'a crossing word divides across head');
 const all=result.placements;
 const from=new Map();
 for(const row of result.rows){
   const line=all.slice(row.start,row.end).sort((a,b)=>a.x-b.x);
   for(let i=1;i<line.length;i++){
     assert.ok(line[i-1].x+line[i-1].width<=line[i].x+.1,
       'all fragments and words must occupy nonoverlapping rectangles');
   }
   for(const place of line){
     assert.ok(place.x>=0&&place.x+place.width<=300+.1);
   }
 }
 const divided=all.filter(p=>p.part!=='whole');
 assert.ok(divided.length>=2);
 assert.equal(divided[0].token,divided[1].token);
 assert.ok(divided[0].x<divided[1].x);
});
test('bilateral text cannot hijack scrolling, alter desktop or leave clone layers behind',()=>{
 const source=read('../src/about/bilateral-story-flow.js');
 const about=read('../src/AboutExperience.jsx');
 assert.match(source,/window\.innerWidth<=800&&!reduced\.matches/);
 assert.match(source,/window\.addEventListener\('scroll',schedule,\{passive:true\}\)/);
 assert.match(source,/if\(raf\)cancelAnimationFrame\(raf\)/);
 assert.match(source,/layer\.setAttribute\('aria-hidden','true'\)/);
 assert.match(source,/e\.layer\.remove\(\)/);
 assert.doesNotMatch(source,/window\.scrollTo\(|preventDefault|ScrollTrigger\.refresh/);
 assert.match(about,/<WordHighlight headSplit>Photoshop, Illustrator, Procreate/);
});
test('two-sided copy preserves all words in order, restores full-width rows and never stacks over the head',async()=>{
 const {layoutBilateralStory}=await import('../src/about/bilateral-story-flow.js');
 const tokens=['Well,',"it's",'the','creation','of','the',"mind's",'eye,']
  .map((t,i)=>({text:t,width:20+t.length*5,firstWidth:17,
     lastWidth:25,spaceWidth:5}));
 const layout=layoutBilateralStory([tokens],300,
   {left:110,right:190,top:40,bottom:160},31,17,10);
 const first=layout.rows[0].lanes;
 assert.equal(first.length,1,'full-width lines precede the face');
 assert.ok(layout.rows.some(r=>r.lanes.length===2),
   'left/right line runs are visible simultaneously');
 const seen=new Set();
 for(const p of layout.placements)seen.add(p.token);
 assert.deepEqual([...seen].map(t=>t.text),tokens.map(t=>t.text),
   'source word order is preserved without duplication');
 const source=read('../src/about/bilateral-story-flow.js');
 const css=read('../src/AboutExperience.css');
 assert.match(source,/const lanes=lanesAt\(y\+lineHeight\/2\)/);
 assert.match(css,/\.jw-about-message \.jw-hover-word\.jw-about-bilateral-word \{/);
 assert.doesNotMatch(css,/\.jw-head-splittable\.is-head-splitting \{\s*position: relative;\s*display: block;/);
});

test('bilateral glyphs override original inline word styles without resurrecting white cards',()=>{
 const source=read('../src/about/bilateral-story-flow.js');
 const css=read('../src/AboutExperience.css');
 assert.match(source,/article\.classList\.add\('jw-about-flow-active'\)/);
 assert.match(source,/article\.classList\.remove\('jw-about-bilateral-active','jw-about-flow-active'\)/);
 assert.match(source,/e\.article\.classList\.remove\('jw-about-bilateral-active','jw-about-flow-active'\)/);
 const block=css.match(/#root \.about\.jw-about-experience \.jw-about-message \.jw-hover-word\.jw-about-bilateral-word \{([^}]+)\}/)?.[1];
 assert.ok(block,'measured ink must override the standard WordHighlight CSS');
 assert.match(block,/position: absolute;/);
 assert.match(block,/display: inline-block;/);
 assert.match(block,/transform: translate3d\(0,0,0\);/);
 assert.match(css,/\.jw-about-message\.jw-about-flow-active \{[\s\S]*?background: transparent;/);
});

test('newly split word fragments never animate across neighboring words',()=>{
 const code=read('../src/about/bilateral-story-flow.js');
 const css=read('../src/AboutExperience.css');
 assert.match(code,/const entering=node\.style\.opacity!=='1'/);
 assert.match(code,/Math\.abs\(x-previousX\)>26\?'0ms':'.18s'/);
 assert.match(code,/else node\.style\.transitionDuration='0ms'/);
 const visual=css.match(/#root \.about\.jw-about-experience \.jw-about-message \.jw-hover-word\.jw-about-bilateral-word \{([^}]+)\}/)?.[1];
 assert.ok(visual);
 assert.doesNotMatch(visual,/transition:[^;]*opacity/);
});

test('Tools mobile scene is shorter and all adjacent sections remain flush',()=>{
  const tools=read('../src/ChoiceOfTools.css');
  const capabilities=read('../src/AboutCapabilities.css');
  const about=read('../src/AboutExperience.css');
  assert.match(tools,/height: clamp\(510px, 83svh, 710px\);/);
  assert.match(capabilities,/bottom: clamp\(510px, 83svh, 710px\);/);
  assert.match(about,/bottom: calc\(clamp\(510px, 83svh, 710px\) \+ 100svh \+ 7px\);/);
  assert.match(tools,/top: clamp\(52px, 8\.5svh, 75px\);/);
  assert.match(tools,/\.jw-about-tools__detail \{\s*top: auto;\s*bottom: clamp/);
  assert.match(tools,/\.jw-about-tools__wheel \{\s*width: 100%;[\s\S]*?height: clamp\(112px, 31vw, 168px\);[\s\S]*?overflow: hidden;/);
  assert.match(tools,/height: 100svh;/,
    'the original desktop Tools height is unchanged');
});

test('iPhone Tools lands after momentum, lets visitors continue and reverses from Contact',async()=>{
  const {mobileToolLandingTarget,mobileToolLandingDelta}=
    await import('../src/about/tools-soft-snap.js');
  assert.equal(mobileToolLandingTarget(700,844),72);
  assert.equal(mobileToolLandingTarget(510,568),68);
  assert.equal(mobileToolLandingTarget(844,844),0);
  assert.equal(mobileToolLandingTarget(-1,844),null);
  assert.equal(mobileToolLandingDelta(210,700,844,false,1),138);
  assert.equal(mobileToolLandingDelta(40,700,844,false,1),-32);
  assert.equal(mobileToolLandingDelta(-80,700,844,false,-1),-152);
  assert.equal(mobileToolLandingDelta(-200,700,844,false,1),null);
  assert.equal(mobileToolLandingDelta(250,700,844,false,-1),null);
  assert.equal(mobileToolLandingDelta(210,700,844,true,1),null);
  assert.equal(mobileToolLandingDelta(500,700,844,false,1),null);
  const source=read('../src/about/tools-soft-snap.js');
  assert.match(source,/window\.addEventListener\('scrollend', mobile \? onScrollEnd : onScroll,/);
  assert.match(source,/window\.removeEventListener\('scrollend', mobile \? onScrollEnd : onScroll\)/);
  assert.match(source,/if\(mobile\)queue\(\);/);
  assert.match(source,/cancelAnimationFrame\(frame\)/);
  assert.doesNotMatch(source,/preventDefault\s*\(/);
  assert.deepEqual(naturalSectionTargets(),
    ['about','about-capabilities','about-tools','contact']);
});

test('rest-based section landings are gentle, reversible and release scrolling',()=>{
  assert.deepEqual(naturalSectionTargets(),
    ['about','about-capabilities','about-tools','contact']);
  for(const [width,height] of [[390,844],[430,932],[820,1180],[1440,900]]){
    assert.equal(naturalSectionLandingDelta(230,height,false,1),230,
      width+'x'+height+' approaching a section settles at its opening');
    assert.equal(naturalSectionLandingDelta(-100,height,false,1),-100,
      width+'x'+height+' modest downward overshoot gets corrected');
    assert.equal(naturalSectionLandingDelta(-90,height,false,-1),-90,
      width+'x'+height+' reverse scroll settles symmetrically');
    assert.equal(naturalSectionLandingDelta(80,height,false,-1),80,
      width+'x'+height+' brief reverse overshoot corrects');
    assert.equal(naturalSectionLandingDelta(230,height,true,1),null,
      'a completed section landing cannot hold the user hostage');
    assert.equal(naturalSectionLandingDelta(600,height,false,1),null,
      'distant sections must not pull the reader forward');
    assert.equal(naturalSectionLandingDelta(-500,height,false,1),null,
      'rapid scrolling far past a section never gets yanked backwards');
  }
  assert.equal(naturalSectionLandingDelta(0,844,false,1),null);
  assert.equal(naturalSectionLandingDelta(30,0),null);
  assert.equal(naturalSectionLandingDelta(NaN,844),null);
  const source=read('../src/about/section-boundary-snap.js');
  assert.match(source,/consumed\.add\(node\)/);
  assert.match(source,/if\(timer\)clearTimeout\(timer\)/);
  assert.match(source,/if\(frame\)cancelAnimationFrame\(frame\)/);
  assert.match(source,/if\(!frame\)queue\(\)/);
  assert.match(source,/window\.removeEventListener\('scrollend',onScrollEnd\)/);
  assert.match(source,/root\.style\.scrollBehavior='auto'/);
  assert.match(source,/restoreBehavior\(\)/);
});

test('Contact re-arms before the bottom of the document on every viewport',()=>{
  // A tall viewport can only scroll a few hundred pixels below Contact.
  for(const [viewport,available] of [[844,720],[1180,430],[900,280],[568,90]]){
    const distance=Math.max(36,Math.min(viewport*.42,available*.60));
    assert.equal(rearmNaturalLanding('contact',-distance-1,viewport,available),true,
      'Contact must be revisitable before the document ends');
    assert.equal(rearmNaturalLanding('contact',-Math.max(4,distance-30),viewport,available),false,
      'a short gesture while reading must not re-arm it');
    assert.equal(rearmNaturalLanding('about',-distance-1,viewport,available),
      rearmSectionBoundary(-distance-1,viewport),
      'normal About re-arm remains unchanged');
  }
  assert.equal(rearmNaturalLanding('contact',-30,0,400),false);
  assert.equal(rearmNaturalLanding('contact',NaN,844,400),false);
  assert.equal(rearmNaturalLanding('contact',800,844,400),true);
  const source=read('../src/about/section-boundary-snap.js');
  assert.match(source,/rearmNaturalLanding\(id,rect\.top-target,viewport,/);
  assert.match(source,/root\.scrollHeight-viewport-\(y\+rect\.top-target\)/);
});

test('mobile About chapters use a compact reserve without crowding the floating head',async()=>{
 const {mobileStoryReserve}=await import('../src/about/bilateral-story-flow.js');
 for(const [width,height] of [[320,700],[375,812],[390,844],[430,932],[800,1024]]){
  const natural=280;
  const original=natural+Math.max(220,Math.min(290,height*.32));
  const compact=mobileStoryReserve(natural,height);
  assert.ok(compact>=natural+80,
   width+'x'+height+' preserves space for live head-aware line wrapping');
  assert.ok(compact<=natural+116,
   width+'x'+height+' no longer reserves a large empty block per paragraph');
  assert.ok(original-compact>=100,
   width+'x'+height+' significantly reduces the old paragraph gaps');
 }
 assert.equal(mobileStoryReserve(300,844),410);
 assert.equal(mobileStoryReserve(-15,844),110);
 assert.equal(mobileStoryReserve(NaN,844),110);
 const aboutCSS=read('../src/AboutExperience.css');
 const mobile=aboutCSS.split('@media (max-width: 800px) {').at(-1);
 assert.match(mobile,/gap: clamp\(24px, 3\.4svh, 36px\)/,
  'mobile story articles get a shorter responsive gap');
 const storyFlow=read('../src/about/bilateral-story-flow.js');
 assert.match(storyFlow,/const reserve=mobileStoryReserve\(natural,innerHeight\);/);
 const measured=storyFlow.indexOf("const natural=Math.max(article.getBoundingClientRect().height,article.scrollHeight)");
 const flowClass=storyFlow.indexOf("article.classList.add('jw-about-flow-active')");
 assert.ok(flowClass>=0&&flowClass<measured,
  'measure true unpadded mobile text size before reserving head-wrap height');
 assert.match(storyFlow,/const required=Math\.ceil\(laid\.height\+18\);/,
  'expanded head-split text can still grow its chapter when genuinely necessary');
 assert.match(storyFlow,/if\(required>e\.lastHeight\)\{/);
 assert.match(aboutCSS,/\.jw-about-message\[data-story="4"\] \{ top: 375svh; \}/,
  'approved desktop 3D choreography offsets remain intact');
 assert.match(aboutCSS,/\.jw-about-story-messages \{\s*position: relative;/,
  'mobile story still follows native document flow');
});

test('navigation keeps its authored duration across slow frames and cancels stale landings',async()=>{
  const {navigationClock}=await import('../src/navigationClock.mjs');
  let t=0, next, landed=0;
  const positions=[];
  const options={from:0,target:100,seconds:4.2,now:()=>t,request:fn=>{next=fn;return 1;},
    cancel:()=>{},ease:x=>x*x,seek:y=>positions.push(y),done:()=>landed++};
  navigationClock(options);
  for(t of [1050,2100,3150,4250]) next();
  assert.deepEqual(positions,[6.25,25,56.25,100]);
  assert.equal(landed,1);
  const reverse=navigationClock({...options,from:100,target:0});
  t+=2100;next();assert.equal(positions.at(-1),75);
  reverse.kill();t+=3000;next();
  assert.equal(landed,1);assert.equal(positions.length,5);
});

test('ray tiles cover projected paper, rim and filter margins through a full cycle',async()=>{
  const {createRayCoverage,COLS,ROWS}=await import('../src/rayCoverage.mjs');
  const {createHomePaperMotion}=await import('../src/HomePaperMotion.js');
  const focal=1350, total=COLS*ROWS, indices=new Uint16Array(total*6);
  for(const [w,h] of [[390,844],[844,390],[820,1180],[1363,936],[1920,1080]]) {
    const motion=createHomePaperMotion(w,h), coverage=createRayCoverage();
    const short=Math.min(w,h), opening=Math.min(390,short*.55);
    const rimDepth=focal/.55+short*.33/.55*(.11/.312);
    const occupied=new Uint8Array(total);
    let work=0;
    for(let frame=0;frame<120;frame++){
      coverage.begin(w,h,1);
      const probes=[];
      for(let i=0;i<21;i++){
        const p=motion.pose(i,motion.age(i,frame/10));
        if(p.opacity<.006) continue;
        const size=(w>800?390:Math.min(w*.55,285))*p.scale;
        const depth=focal-p.z;
        const factor=Math.max(.05,Math.min(1.5,size/opening*rimDepth/depth));
        coverage.include(p,size,1,1,opening,factor,focal);
        // Test corners, rim offsets, and both ends of the longest possible
        // chromatic ray independently of the batching implementation.
        for(const sign of [-1,1]) for(const side of [-1,1]) {
          const reach=short*.059/2+1;
          for(const [radius,z] of [[size/2,depth-size*.45],[size/2,depth+size*.45],
             ...(p.wrap>.0001?[[opening*factor/2,focal/.55-opening*factor/2]]:[])]){
            const center=z===focal/.55-opening*factor/2?focal/.55:depth;
            const x=w/2+(p.x*center/depth+sign*radius)*focal/z+sign*reach;
            const y=h/2+(p.y*center/depth+side*radius)*focal/z+side*reach;
            if(x>=0&&y>=0&&x<w&&y<h)probes.push(Math.floor(y*ROWS/h)*COLS+Math.floor(x*COLS/w));
          }
        }
      }
      const batch=coverage.write(indices);
      occupied.fill(0);
      for(let k=0;k<batch.length;k+=6){
        const a=indices[k],d=indices[k+2],row=Math.floor(a/(COLS+1));
        assert.deepEqual([...indices.slice(k,k+6)],[a,a+COLS+1,d,a+COLS+1,d+COLS+1,d]);
        assert.ok(row<ROWS && d>a && d<=(row+1)*(COLS+1));
        occupied.fill(1,a-row,d-row);
      }
      assert.equal(occupied.reduce((a,b)=>a+b),batch.tiles);
      for(const tile of probes)assert.equal(occupied[tile],1);
      work+=batch.tiles;
    }
    assert.ok(work<120*total);
    console.log('Ray tile area',w,h,(100*work/(120*total)).toFixed(1)+'%');
    coverage.begin(w,h,1);
    assert.equal(coverage.write(indices).length,0);
    coverage.include({x:0,y:0,z:focal},200,1,1,opening,1,focal);
    assert.equal(coverage.write(indices).tiles,total);
  }
});

test('head timing catches up after dropped frames without lengthening the impact',async()=>{
 const {HeadController}=await import('../src/about/controller.js');
 const slow=new HeadController(()=>.5), normal=new HeadController(()=>.5);
 for(const head of [slow,normal]){head.movePointer(.25,-.5);head.hit(1);}
 const impact=slow.advance(.05);
 assert.equal(impact.state,'impact');
 const actual=slow.advance(1.55);
 let expected;
 for(let i=0;i<32;i++)expected=normal.update(.05);
 assert.equal(actual.state,'tracking');
 for(const field of ['yaw','pitch','roll','horizontal','vertical','scale'])
   assert.ok(Math.abs(actual[field]-expected[field])<1e-8,field);
 assert.ok(Math.abs(slow.time-1.6)<1e-8);
 assert.ok(slow.hit(-1));
 slow.advance(Infinity);
 assert.ok(Number.isFinite(slow.time));
});

test('rotated paper coverage retains bent vertices and chromatic trails across mobile viewports',async()=>{
 const {createRayCoverage,COLS,ROWS}=await import('../src/rayCoverage.mjs');
 const {createHomePaperMotion}=await import('../src/HomePaperMotion.js');
 const THREE=await import('three');
 const mesh=new THREE.Object3D(), focal=1350, rad=Math.PI/180;
 const indices=new Uint16Array(COLS*ROWS*6),occupied=new Uint8Array(COLS*ROWS);
 const sizes=[[390,844],[390,760],[390,664],[844,390],[844,342],[844,300],[820,1180],[1363,936],[1920,1080]];
 for(const [w,h] of sizes){
  const motion=createHomePaperMotion(w,h),old=createRayCoverage(),next=createRayCoverage();
  const short=Math.min(w,h),opening=Math.min(390,short*.55);
  const reach=short*.059/2+1;
  let before=0,after=0;
  for(let frame=0;frame<120;frame++){
   old.begin(w,h,1);next.begin(w,h,1);
   for(let i=0;i<21;i++){
    const p=motion.pose(i,motion.age(i,frame/10));
    if(p.opacity<.006) continue;
    const size=(w>800?390:Math.min(w*.55,285))*p.scale;
    const factor=Math.max(.05,Math.min(1.5,size/opening*(focal/.55+short*.33/.55*(.11/.312))/(focal-p.z)));
    const wf=1,hf=1;
    mesh.rotation.set(-p.rx*rad,p.ry*rad,-p.rz*rad,'YXZ');
    mesh.scale.set(size*wf,size*hf,size);mesh.updateMatrix();
    const m=mesh.matrix.elements;
    old.include(p,size,wf,hf,opening,factor,focal);
    next.include(p,size,wf,hf,opening,factor,focal,m);
    // Check individual sheets so another card cannot hide a missing tile.
    if(frame%10) continue;
    const single=createRayCoverage();single.begin(w,h,1);
    single.include(p,size,wf,hf,opening,factor,focal,m);
    const {length}=single.write(indices);
    occupied.fill(0);
    for(let k=0;k<length;k+=6){
     const a=indices[k],row=Math.floor(a/(COLS+1));
     occupied.fill(1,a-row,indices[k+2]-row);
    }
    const bend=Math.max(.0001,p.curl*2.12+p.wrap*2);
    for(let u=-14;u<=14;u++)for(let v=-14;v<=14;v++){
     const a=u/28,b=Math.sin(v/28*bend)/bend;
     const c=(1-Math.cos(v/28*bend))/bend*.72+p.flutter*.042*Math.sin(a*3.14159+p.time*8.1+i*1.61);
     const scale=focal/(focal-p.z-m[2]*a-m[6]*b-m[10]*c);
     const x=w/2+(p.x+m[0]*a+m[4]*b+m[8]*c)*scale;
     const y=h/2+(p.y-m[1]*a-m[5]*b-m[9]*c)*scale;
     for(let corner=0;corner<4;corner++){
      const px=x+((corner&1)?reach:-reach),py=y+((corner&2)?reach:-reach);
      if(px>=0&&py>=0&&px<w&&py<h)assert.equal(occupied[Math.floor(py*ROWS/h)*COLS+Math.floor(px*COLS/w)],1);
     }
    }
   }
   const a=old.write(indices),b=next.write(indices);
   assert.ok(b.tiles<=a.tiles);before+=a.tiles;after+=b.tiles;
  }
  assert.ok(after<before);
  console.log('Projected coverage',w,h,(100*after/(120*COLS*ROWS)).toFixed(1)+'%');
 }
});

test('ray padding contains the shader reach at every edge and rim radius',()=>{
  const shader=readFileSync(new URL('../src/LivePaperRenderer.jsx',import.meta.url),'utf8');
  for(const term of ['.33 * dpr','0.11 / 0.312','(holePosition + 1.0) / 0.60',
    'exp(-holeDist * holeDist)','- 0.80) / 0.20','holeWeight * 0.46',
    'edgeWeight * 0.058','reach * (t - 0.5)']) assert.ok(shader.includes(term),term);
  // Normalize lengths by the short side. For a given radial distance
  // the largest edge coordinate occurs on the short axis. Beyond .5,
  // edge weight is capped at one and the rim continues to decay.
  const throat=.33*.11/.312;
  for(let i=0;i<=50000;i++){
    const r=i/100000, d=((r-.33)/throat+1)/.60;
    const edge=Math.min(1,Math.max(0,(2*r-.80)/.20));
    const reach=throat*Math.exp(-d*d)*.46+.058*edge*edge*(3-2*edge);
    assert.ok(reach<.059);
  }
});

test('21 paper cards share static shapes but retain separate picking and hover', async () => {
  const THREE = await import('three');
  const { createPaperShapes } = await import('../src/paperShapes.mjs');
  const shapes = createPaperShapes();
  const cards = Array.from({ length: 21 }, (_, i) => {
    const card = shapes.createCard(new THREE.MeshBasicMaterial(), i);
    card.mesh.position.x = 2 * i;
    card.mesh.updateMatrixWorld(true);
    return card;
  });
  const meshes = cards.map(c => c.mesh);
  const resources = new Set(cards.flatMap(({mesh, outline}) =>
    [mesh.geometry, outline.geometry, outline.material]));
  assert.equal(resources.size, 3);
  assert.equal(new Set(meshes.map(m => m.material)).size, 21);
  assert.equal(meshes[0].geometry.attributes.position.count, 841);
  cards[7].outline.visible = true;
  assert.deepEqual(cards.filter(c => c.outline.visible), [cards[7]]);
  meshes[0].geometry.computeBoundingBox();
  const hits = [];
  for (let i = 0; i < cards.length; i++) {
    const ray = new THREE.Raycaster(new THREE.Vector3(2*i, .1, 3), new THREE.Vector3(0,0,-1));
    hits.length = 0;
    ray.intersectObjects(meshes, false, hits);
    assert.equal(hits[0].object.userData.galleryIndex, i);
    hits.length = 0;
    ray.ray.origin.y = .6;
    ray.intersectObjects(meshes, false, hits);
    assert.equal(hits.length, 0);
  }
  let disposed = 0;
  for (const resource of resources) resource.addEventListener('dispose', () => disposed++);
  shapes.dispose();
  assert.equal(disposed, 3);
  meshes.forEach(mesh => mesh.material.dispose());
});

test('gallery images are reused on cache hits and delayed loads, with safe fallback and cleanup',async()=>{
  const { galleryImage } = await import('../src/galleryImage.mjs');
  const path='/gallery/card.webp';
  const controller=new AbortController();
  const img=Object.assign(new EventTarget(), {
    complete:true, naturalWidth:300, naturalHeight:400, getAttribute:()=>path,
  });
  const read=()=>galleryImage(img,path,controller.signal);
  assert.equal(await read(),img);
  assert.equal(await galleryImage(null,path,controller.signal),null);
  assert.equal(await galleryImage(img,'/other.webp',controller.signal),null);
  img.naturalWidth=0;
  assert.equal(await read(),null);
  img.complete=false;
  const delayed=read();
  img.naturalWidth=300;
  img.dispatchEvent(new Event('load'));
  assert.equal(await delayed,img);
  const broken=read();
  img.dispatchEvent(new Event('error'));
  assert.equal(await broken,null);
  const pending=read();
  controller.abort();
  assert.equal(await pending,null);
  assert.equal(await read(),null);
});
