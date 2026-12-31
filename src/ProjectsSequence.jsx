import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { gsap } from 'gsap';
import { sequenceFocus, sequenceY, galleryRange, createScrollSeekGate, gallerySettleTarget } from './ScrollLabMotion.mjs';
import { navigationClock } from './navigationClock.mjs';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './ProjectsSequence.css';
import LivePaperRenderer from './LivePaperRenderer.jsx';
import CaseStudyReader, {warmReader} from './ReaderGate.jsx';
import {caseStudyId, readCaseRoute, caseRouteUrl} from './caseStudyRoutes.mjs';
import { createHomePaperMotion } from './HomePaperMotion.js';
import { needsPaperFrame } from './about/paper-frame-visibility.js';
import { isTabletStory } from './about/tablet-layout.js';
import {
  aboutHandoffProgress, departingCardOffset, aboutHeadPose,
  aboutIntroPose, aboutHeadOpacity, aboutHeadingReveal,
  aboutToolsHeadBlend, aboutToolsHeadOffset, aboutLogoHeadOffset,
} from './AboutHandoffMotion.js';
import { BEFORE_ORBIT, spiralGalleryPose, galleryHeadPlacement, galleryCameraProgress, CAMERA_DESCENT, galleryRowOffset, GALLERY_FOCAL, TRAIN_START, TRAIN_END } from './SpiralGalleryMotion.js';
import {
  wrapGalleryFocus, wrappedGalleryDistance, nearestGalleryIndex,
  stepGalleryFocus, dragGalleryFocus, gallerySeamOpacity,
  galleryRestScrollY, shouldAutoLand, mayAutoLandFromHome,
  initialGalleryWheelState, galleryWheelGesture,
  initialGalleryVerticalState, galleryVerticalExitGesture,
  gallerySnapDuration, gallerySwipeDirection,
  homeGalleryTransitionDuration, HOME_AUTO_LAND_PHASE,
} from './GalleryLoopMotion.js';

const caseContent = { studies: __JW_STUDY_ROUTES__ };
gsap.registerPlugin(ScrollTrigger);

// Seven approved featured projects, in their established sequence.
export const PROJECTS = [
  { image: 9, name: 'Riches Cosmetics', description: 'Cosmetics branding and visual identity.' },
  { image: 7, name: 'Chick Muy Caliente', description: 'Branding and promotional design.' },
  { image: 5, id: 'trovay', name: 'Trovay', description: 'Boutique travel branding and digital experience for two.' },
  { image: 11, name: 'Brewty', description: 'Coffee branding and visual identity.' },
  { image: 2, name: 'NURUSH', description: 'Healthy food service branding.' },
  { image: 1, name: 'Inkzilla', description: 'Tattoo shop identity and visual design.' },
  { image: 10, id: 'chit-chat', name: 'Chit-Chat', description: 'Podcast concept and visual identity.' },
];
const CARD_COUNT = 21;
const CARD_IDS = Array.from({ length: CARD_COUNT }, (_, i) => i + 1);
// Left-to-right placement in the gallery as viewed from its first focus.
const ENTRY_ORDER = [4, 5, 6, 0, 1, 2, 3];
const cardSlots = CARD_IDS.map(id => {
  const spotlight = PROJECTS.findIndex(project => project.image === id);
  return {spotlight, rank: ENTRY_ORDER.indexOf(spotlight)};
});
const fileFor = id => id === 9 ? '/brands/riches-approved-vertical.png' : '/new-homepage/approved-cards/' +
  String(id).padStart(2, '0') + (id > 13 ? '.avif' : '.webp');
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const smooth = (n, a, b) => {
  const t = clamp((n - a) / Math.max(b - a, 0.00001));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
// Section 2 is ONE stationary gallery viewport, not seven scroll steps.
const docTop = node => window.scrollY + node.getBoundingClientRect().top;

/**
 * ONE reversible GSAP scroll choreography:
 * (1) Existing Home artworks rewind into the same GLB head.
 * (2) ALL 21 sheets circle clockwise and leave through the SAME bottom
 *     tangent, one after another, with constant arc-length separation.
 * (3) The camera descends while the entire procession travels LEFT.
 * (4) Only after ALL sheets clear the screen do seven featured artworks
 *     turn around offscreen and slide back in as the gallery row.
 * The remaining 14 stay opaque and continue offscreen, never fading out.
 * No visible selection, intermediate stop, or image replacement.
 *
 * The SAME 21 controllable sheets render on Home and Projects.
 * No MP4, crossfade, or substitution of artwork during the transition.
 */
export default function ProjectsSequence() {
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const cardRefs = useRef([]);
  const gpuPaperRef = useRef(null);
  const copyRef = useRef(null);
  const galleryControlsRef = useRef(null);
  const gestureRef = useRef(null);
  // Accumulate even subpixel trackpad deltas, and recognize each new
  // horizontal impulse independently of the previous momentum tail.
  const wheelGestureRef = useRef(initialGalleryWheelState());
  const verticalGestureRef = useRef(initialGalleryVerticalState());
  const activeRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [openedProject, updateOpenedProject] = useState(() =>
    readCaseRoute(window.location.href, caseContent.studies));
  const openedRef = useRef(openedProject);
  const reading = Boolean(openedProject);
  useEffect(() => {
    window.dispatchEvent(new Event('jw-reader-change'));
  }, [reading]);
  const setOpenedProject = React.useCallback(project => {
    const url = caseRouteUrl(window.location.href, project, caseContent.studies);
    if (url.href !== window.location.href)
      window.history[project ? 'pushState' : 'replaceState'](window.history.state, '', url);
    openedRef.current = project;
    updateOpenedProject(project);
  }, []);
  useEffect(() => {
    const syncRoute = () => {
      const project = readCaseRoute(window.location.href, caseContent.studies);
      const wasOpen = Boolean(openedRef.current);
      if (project) {
        const canonical = caseRouteUrl(window.location.href, project, caseContent.studies);
        if (canonical.href !== window.location.href)
          window.history.replaceState(window.history.state, '', canonical);
      }
      openedRef.current = project;
      updateOpenedProject(project);
      if (wasOpen && !project && window.location.hash === '#work')
        requestAnimationFrame(() => galleryControlsRef.current?.returnToGallery());
    };
    syncRoute();
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);
  const hoveredRef = useRef(-1);

  useEffect(() => {
    const home = document.querySelector('#home');
    const section = sectionRef.current;
    const stage = stageRef.current;
    const head = document.querySelector('.jw-continuous-head');
    const title = document.querySelector('.jw-new-home__rolling-title');
    const ink = document.querySelector('.jw-title-head-ink');
    const subtitle = document.querySelector('.jw-new-home__subtitle-clip');
    const indicators = document.querySelector('.jw-new-home__indicators');
    const bottom = document.querySelector('.jw-new-home__bottom-bar');
    const copy = copyRef.current;
    const aboutSection = document.querySelector('#about');
    const toolsPanel = aboutSection?.querySelector('#about-tools');
    const capabilitiesPanel = aboutSection?.querySelector('#about-capabilities');
    if (!home || !section || !stage || !head) return undefined;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let sectionTop = 0;
    let sectionHeight = 0;
    let aboutTop = Infinity;
    let aboutBottom = Infinity;
    let toolsTop = Infinity;
    let width = window.innerWidth;
    // The 100svh Home stage is stable while Safari's address bar changes
    // window.innerHeight. Share this height with the paper renderer/GLB.
    const stableStageHeight = () => window.innerWidth <= 700 || isTabletStory()
      ? home.offsetHeight : window.innerHeight;
    let height = stableStageHeight();
    let homeMotion = createHomePaperMotion(width, height);
    let active = -1;
    let showing = false;
    let disposed = false;
    let rotationPending=false,stableReadingAnchor=null,rotationInterrupted=false;
    const travel = { progress: 0 };
    // The live Home current has an actual clock. Scrolling freezes it, so
    // each sheet rewinds from its exact visible state along its own path.
    let homeClock = 3.45;
    let capturedClock = null;
    let lastAnimationFrame = 0;
    // The scroll choreography owns the landing. Once the gallery is ready,
    // one swipe/arrow press advances exactly ONE of the seven real sheets.
    // The index wraps forever, but movement stops after each smooth settle.
    let loopEnabled = false;
    let loopFocus = 0;
    // Keep the requested destination separate from the in-flight position.
    // Otherwise rapid successive swipes can round to the same card and
    // appear to be ignored while the previous settle tween is running.
    let loopTarget = 0;
    let loopDragging = false;
    let dragOrigin = 0;
    let dragTarget = 0;
    let loopTween = null;
    // Native touch scrolling and deliberate wheel/key input start one
    // finite scroll tween near Home, then land at the gallery's resting position.
    // The NEXT independent downward gesture enters Section 3 (About).
    let scrollTween = null;
    let gallerySettleTimer = 0;
    let gallerySettling = false;
    let galleryPointerDown = false;
    const clearGallerySettleTimer = () => {
      clearTimeout(gallerySettleTimer);
      gallerySettleTimer = 0;
    };
    let snapState = 'idle'; // idle | landing | settled | leaving
    let exitReadyAt = 0;
    // Keep a second distinct swipe made while the gallery is landing.
    let queuedGalleryDeparture = null;
    let previousScrollBehavior = null;
    let touchOrigin = null;
    // Preserve the original viewport-centered Home head at page entry.
    // Subsequent alignment uses only movement relative to this baseline,
    // not the artboard's absolute offset (which raised the resting head).
    // Capture one stable projected orbit pivot at Home. Never follow
    // animated face bounds or the pinned Home element while rewinding.
    let mobileOrbitPivot = null;

    function measure() {
      sectionTop = docTop(section);
      sectionHeight = section.getBoundingClientRect().height;
      const about = document.querySelector('#about');
      aboutTop = about ? docTop(about) : Infinity;
      aboutBottom = about ? aboutTop + about.getBoundingClientRect().height : Infinity;
      toolsTop = toolsPanel ? docTop(toolsPanel) : Infinity;
      const nextWidth = window.innerWidth;
      const nextHeight = stableStageHeight();
      if (width !== nextWidth || height !== nextHeight) {
        width = nextWidth;
        height = nextHeight;
        homeMotion = createHomePaperMotion(width, height);
      }
    }


    // Home uses one deterministic, reversible path per artwork. The ring,
    // release and airflow simulation is created once per viewport size;
    // scrolling seeks those SAME paths backward, without replacing cards.
    function homeAge(index, time) {
      return homeMotion.age(index, time);
    }
    function homePose(index, age) {
      return homeMotion.pose(index, age);
    }

    const range = () => galleryRange(sectionTop, sectionHeight, height);
    const scrollFocus = () => sequenceFocus(rotationPending && !rotationInterrupted && Number.isFinite(stableReadingAnchor?.sectionRelative) ? sectionTop+stableReadingAnchor.sectionRelative*sectionHeight : window.scrollY,...range(),PROJECTS.length);
    const scrollToIndex = (index, behavior='smooth') => {
      clearGallerySettleTimer();
      if (gallerySettling) cancelScrollTween();
      window.scrollTo({top:sequenceY(index,...range(),PROJECTS.length),behavior});
    };
    const galleryExitStart = () => range()[1];
    const canInteract = () =>
      travel.progress >= TRAIN_END - .0001 &&
      window.scrollY >= sectionTop - height * .25 &&
      window.scrollY < sectionTop + sectionHeight - height * .18;

    function targetForCard(spotlightIndex, galleryFocus) {
      if (spotlightIndex < 0) {
        return { x: -width * .6, y: height * .85, z: -550, scale: .16,
          ry: -65, opacity: 0 };
      }
      const distance = wrappedGalleryDistance(spotlightIndex, galleryFocus);
      const d = Math.abs(distance);
      const z = -d * 155;
      const projectedX = distance * (width <= 700 ? Math.min(width * .46, 205) : Math.min(width * .218, 290));
      return {
        x: projectedX * (GALLERY_FOCAL - z) / GALLERY_FOCAL,
        // Mobile reference: gallery lives below the head/details area,
        // with the neighboring real cards peeking in from both sides.
        y: (width <= 700 ? height * .22 :
          galleryRowOffset(width, height)) + d * height * .014,
        z,
        scale: 1 / (1 + d * .18),
        ry: -Math.sign(distance) * Math.min(65, d * 23),
        opacity: Math.pow(clamp((3.55 - d) / 3.3), .7) *
          (loopEnabled ? gallerySeamOpacity(distance) : 1),
      };
    }

    // This anchor is measured inside the actual GLB renderer from each
    // visible mesh's projected 3D bounds. Do not use the artboard, canvas
    // midpoint, or prerecorded occlusion silhouette as its position.
    function mobileHeadOrbitOffset() {
      if (width > 700) return { x: 0, y: 0 };
      const x = Number.parseFloat(
        head.style.getPropertyValue('--jw-visible-head-orbit-x'));
      const y = Number.parseFloat(
        head.style.getPropertyValue('--jw-visible-head-orbit-y'));
      if (!mobileOrbitPivot && Number.isFinite(x) && Number.isFinite(y))
        mobileOrbitPivot = { x, y };
      return mobileOrbitPivot || { x: 0, y: 0 };
    }

    // Desktop orbit uses the actual rendered head center, not the stale
    // silhouette. Read once per frame, then correct the paper projection.
    function desktopHeadOrbitOffset(phase) {
      if (width <= 700 || phase < BEFORE_ORBIT.start || phase > .89) return { x: 0, y: 0 };
      const surface = head.querySelector('.jw-new-home__head-canvas');
      if (!surface) return { x: 0, y: 0 };
      const rect = surface.getBoundingClientRect();
      const scale = Number.parseFloat(head.style.getPropertyValue('--jw-head-scale')) || 1;
      const localX = Number.parseFloat(head.style.getPropertyValue('--jw-visible-head-orbit-x')) || 0;
      const localY = Number.parseFloat(head.style.getPropertyValue('--jw-visible-head-orbit-y')) || 0;
      return {
        x: rect.left + rect.width * .5 + localX * scale - width * .5,
        y: rect.top + rect.height * .5 + localY * scale - height * .5,
      };
    }

    function positionCard(card, index, phase, galleryFocus, handoff, orbitOffset) {
      const {spotlight, rank} = cardSlots[index];

      // PHASE 1 · Reverse the ACTUAL moving Home cards into their shared
      // origin. A captured clock means no flicker or discontinuity at handoff.
      const initialAge = homeAge(index, capturedClock ?? homeClock);
      const rewind = smooth(phase, .012, .272);
      const flight = homePose(index, initialAge * (1 - rewind));

      // Each sheet follows a single seekable 3D trajectory. No pause at
      // the former spiral/sweep boundary and no extra landing tween.
      // Until the orbit begins, only start and settle are read. Avoid
      // computing 21 paths and gallery targets on every idle Home frame.
      const motion = phase < BEFORE_ORBIT.start ? BEFORE_ORBIT :
        spiralGalleryPose(phase, index, rank,
          width, height, targetForCard(spotlight, galleryFocus));
      const started = phase >= motion.start;
      // The existing seven gallery sheets travel RIGHT together during
      // Projects → About; the remaining Home papers stay offscreen left.
      const depart = departingCardOffset(handoff, rank, width, height);
      const finalZ = started ? motion.z : flight.z;
      // The homepage ring must already be centered on the projected head
      // BEFORE scrolling begins (phase 0). Keep that same origin through the
      // rewind and orbit; release it only once the sheets exit offscreen.
      // Depth correction keeps every sheet aligned to one screen-space pivot.
      const orbitBlend = width <= 700
        ? 1 - smooth(phase, .82, .89)
        : 0;
      const depthCorrection = (GALLERY_FOCAL - finalZ) / GALLERY_FOCAL;
      const desktopBlend = width > 700
        ? smooth(phase, .285, .295) * (1 - smooth(phase, .82, .89)) : 0;
      const cameraLift = height * CAMERA_DESCENT * galleryCameraProgress(phase);
      const finalX = (started ? motion.x : flight.x) + depart.x +
        orbitOffset.x * orbitBlend * depthCorrection +
        orbitOffset.x * desktopBlend * depthCorrection;
      const finalY = (started ? motion.y : flight.y) + depart.y +
        orbitOffset.y * orbitBlend * depthCorrection +
        (orbitOffset.y * depthCorrection + cameraLift) * desktopBlend;
      const finalScale = started ? motion.scale : flight.scale;
      const rotX = started ? motion.rx : flight.rx;
      const rotY = (started ? motion.ry : flight.ry) + depart.ry;
      const rotZ = started ? motion.rz : flight.rz;
      const opacity = (started ? motion.opacity : flight.opacity) * depart.opacity;
      const front = started && motion.front;

      // Skip the duplicate DOM rasterization work while our ONE GPU surface
      // is running. The original DOM images remain a ready fallback, and are
      // re-synchronized on the next frame if WebGL is lost or unsupported.
      if (!gpuPaperRef.current?.ready) {
        card.style.zIndex = String(phase === 0 ? 1 : (front ? 12 : 10));
        card.style.transform = 'perspective(1350px) translate3d(' +
          finalX.toFixed(2) + 'px,' + finalY.toFixed(2) + 'px,' +
          finalZ.toFixed(2) + 'px) rotateY(' +
          rotY.toFixed(2) + 'deg) rotateX(' + rotX.toFixed(2) +
          'deg) rotateZ(' + rotZ.toFixed(2) +
          'deg) scale(' + finalScale.toFixed(4) + ')';
        card.style.opacity = String(opacity);
        card.style.visibility = opacity < .008 ? 'hidden' : 'visible';
      }
      // One clock controls the GPU bend and the same 3D trajectory.
      // Sheets flatten only as they approach their final gallery slot.
      const time = (capturedClock ?? homeClock) -
        smooth(phase, .01, .272) * 2.4 +
        smooth(phase, .304, .806) * 4.8 +
        smooth(phase, .806, .992) * 1.6;
      const flutter = Math.sin(time * 2.7 + index * .73) * .28 +
        Math.sin(time * 4.4 + index * 1.14) * .13;
      // Flexible in flight; flat and still once a gallery slot is reached.
      const homeCurl = flight.curl;
      const transitionCurl = Math.max(.12, .46 + flutter * .38) *
        (1 - motion.settle);
      const curl = mix(homeCurl, transitionCurl,
        smooth(phase, .012, .085));
      gpuPaperRef.current?.setPose(index, {
        x: finalX, y: finalY, z: finalZ,
        rx: rotX, ry: rotY, rz: rotZ,
        scale: finalScale, opacity,
        front, curl,
        // The hole shader must follow this sheet's own age, not the global
        // Home clock. Blend back to the existing gallery clock only after
        // the ring wrap has faded during the approved scroll transition.
        time: mix(flight.time, time, smooth(phase, .012, .085)),
        flutter: mix(flight.flutter, .75, smooth(phase, .012, .085)) *
          (1 - motion.settle),
        wrap: flight.wrap * (1 - smooth(phase, .012, .085)),
      });
      // Browser regression metrics use the actual GPU source poses. Keep
      // diagnostic DOM writes out of the production animation hot path.
      if (import.meta.env.DEV) {
        card.dataset.motionX = finalX.toFixed(3);
        card.dataset.motionY = finalY.toFixed(3);
        card.dataset.motionZ = finalZ.toFixed(3);
        card.dataset.motionScale = finalScale.toFixed(5);
      }
      card.dataset.depth = String(finalZ);
      card.dataset.phase = handoff > .001 && rank >= 0 ? 'depart-right' :
        phase === 0 ? 'home-current' :
        phase < .272 ? 'rewind' :
          started ? motion.stage : 'behind-head';
    }

    let dragFramePending = false;
    let paperWasActive = false;
    function render() {
      if (disposed) return;
      dragFramePending = false;
      const p = reduced.matches ? (travel.progress < .5 ? 0 : 1) :
        travel.progress;
      // Reverse-scrolling into the original 21-sheet transition returns
      // control to ScrollTrigger; it never inherits a drifting gallery.
      if (travel.progress < TRAIN_END - .001 && loopEnabled) {
        loopTween?.kill();
        loopTween = null;
        loopEnabled = false;
        loopDragging = false;
        loopTarget = 0;
      }
      if (p > .0001 && capturedClock === null) {
        capturedClock = homeClock;
      } else if (p <= .0001 && capturedClock !== null) {
        // Scrolling all the way back resumes the original clock exactly
        // where the full rewind started, with no visual jump.
        homeClock = capturedClock;
        capturedClock = null;
      }
      const scrollY = window.scrollY;
      // On phones the original About paragraphs now flow around the real
      // projected 3D head. Reflow can change the story height AFTER the
      // gallery was measured. Read the live About/Tools geometry here,
      // without refreshing the pinned ScrollTrigger or shifting scrollY.
      if (aboutSection && scrollY >= aboutTop - height) {
        const bounds = aboutSection.getBoundingClientRect();
        aboutBottom = scrollY + bounds.bottom;
        toolsTop = toolsPanel ? docTop(toolsPanel) : Infinity;
      }
      const galleryFocus = scrollFocus();
      const galleryActive = scrollY >= sectionTop - height * .25;
      // Render the actual cards until they have swept past the RIGHT edge.
      const handoff = clamp((scrollY-galleryExitStart()) / Math.max(1,sectionTop+sectionHeight-galleryExitStart()));
      const stageOpacity = smooth(p, .09, .19) *
        (1 - smooth(handoff, .96, 1));
      const isShown = stageOpacity > .008 &&
        scrollY < sectionTop + sectionHeight - height * .01;
      const sceneOpacity = stageOpacity;
      const textFade = 1 - smooth(p, .035, .252);
      const subFade = 1 - smooth(p, .050, .250);
      const bottomFade = 1 - smooth(p, .018, .210);
      // Keep the SAME mounted Candidate F GLB, following the scroll down
      // into the About composition; fade only when Contact approaches.
      const headPlacement = aboutHeadPose(handoff,
        galleryHeadPlacement(p, height, width), width, height);
      // One mobile pose curve: centered through Home, upper-left in
      // Projects, then back to the exact same center through About.
      // The SAME progress also releases Home's pinned-artboard correction.
      // Do not add independent mobile position offsets to this curve.
      const mobileHomeToProjects = width <= 700
        ? smooth(p, .89, .99) : 0;
      const mobileProjectsToAbout = width <= 700
        ? smooth(handoff, .02, .72) : 0;
      const mobileProjectsWeight =
        mobileHomeToProjects * (1 - mobileProjectsToAbout);
      if (width <= 700) {
        headPlacement.x = -width * .285 * mobileProjectsWeight;
        headPlacement.shift = (-height * .21 + Math.min(28,Math.max(0,700-height)*.18)) * mobileProjectsWeight;
        headPlacement.scale = 1 - .23 * mobileProjectsWeight;
      }
      const logoHead=aboutLogoHeadOffset(scrollY,aboutTop,height,width);
      headPlacement.x+=logoHead.x; headPlacement.shift+=logoHead.y; headPlacement.scale*=logoHead.scale;
      const headOpacity = aboutHeadOpacity(scrollY, aboutBottom, height);
      // Reuse the same GLB: desktop keeps its left slot; phones follow
      // the live centered anchor beneath the Tools heading, reversibly.
      const toolsBlend = aboutToolsHeadBlend(scrollY, toolsTop, height);
      const toolHeadX = aboutToolsHeadOffset(toolsBlend, width);
      const mobileToolsAnchor = width <= 600 && toolsPanel
        ? toolsPanel.querySelector('.jw-about-tools__head-anchor') : null;
      if (mobileToolsAnchor && toolsBlend > 0) {
        const target = mobileToolsAnchor.getBoundingClientRect().top - Math.max(height * .5, 260);
        headPlacement.shift += (target - headPlacement.shift) * toolsBlend;
        headPlacement.scale += (.82 - headPlacement.scale) * toolsBlend;
      }
      const intro = reduced.matches
        ? { opacity: aboutIntroPose(handoff, height).opacity, lift: 0 }
        : aboutIntroPose(handoff, height);

      // Fade all Home lettering IN PLACE. Do not move any text off the page,
      // and do not modify the approved per-letter rolling GSAP timeline.
      if ((home.dataset.titleHidden === 'true') !== (textFade === 0)) {
        home.dataset.titleHidden = String(textFade === 0);
        home.dispatchEvent(new Event('jw-title-visibility'));
      }
      if (title) title.style.opacity = String(textFade);
      if (ink) ink.style.opacity = String(textFade);
      if (subtitle) subtitle.style.opacity = String(subFade);
      if (indicators) indicators.style.opacity = String(subFade);
      if (bottom) bottom.style.opacity = String(bottomFade);
      home.style.setProperty('--jw-home-blow', '0');

      // The original About title rises into place only as the departing
      // sheets clear the right edge. Native scroll keeps its document position;
      // opacity/settle are derived from the SAME motion clock, no separate
      // CSS animation or layout reflow.
      if (aboutSection) {
        // A STRICT paint gate: do not show the vertical sticky ABOUT label
        // until the actual About section is WELL past the viewport top AND
        // Projects has fully cleared. This avoids premature overlap even
        // while the two sections are pinning, snapping or reverse-scrolling.
        const headingClearance = Math.min(height * .12, 96);
        const passedProjects = scrollY >= sectionTop + sectionHeight &&
          !isShown && aboutHeadingReveal(scrollY, aboutTop, height) >= 1;
        const actualAboutPastHeader =
          aboutSection.getBoundingClientRect().top <= -headingClearance;
        // The vertical ABOUT title belongs to the story, not the tools.
        // Hide the INSTANT any part of the tool panel enters the viewport.
        // Reading the live rectangle also handles dynamic story height and
        // reverses correctly when scrolling upward toward the chapters.
        const toolsEnteredViewport = Boolean(toolsPanel &&
          toolsPanel.getBoundingClientRect().top < height);
        const capabilitiesEnteredViewport = Boolean(capabilitiesPanel &&
          capabilitiesPanel.getBoundingClientRect().top < height);
        aboutSection.dataset.headingVisible =
          passedProjects && actualAboutPastHeader && !toolsEnteredViewport &&
          !capabilitiesEnteredViewport && scrollY>=aboutTop+3.01*height ? 'true' : 'false';
        aboutSection.dataset.sectionLabel=scrollY>=aboutTop+3.01*height?'ABOUT':'';
        aboutSection.style.setProperty('--jw-about-intro-opacity',
          intro.opacity.toFixed(4));
        aboutSection.style.setProperty('--jw-about-intro-lift',
          intro.lift.toFixed(2) + 'px');
      }
      head.style.opacity = String(headOpacity);
      const priorVisibility = head.style.visibility;
      head.style.visibility = headOpacity < .005 ? 'hidden' : 'visible';
      if (priorVisibility !== head.style.visibility) window.dispatchEvent(new Event('jw-head-visibility'));
      // The fixed GLB artboard is already centered on the viewport.
      // Following the pinned Home DOM rectangle introduced a second,
      // direction-dependent position that shifted the head/ring on rewind.
      // Keep the correction at zero; only the single mobile pose curve
      // is permitted to move the GLB toward Projects and back to About.
      head.style.setProperty('--jw-home-align-x', '0px');
      head.style.setProperty('--jw-home-align-y', '0px');
      head.style.setProperty('--jw-head-x',
        (headPlacement.x + toolHeadX).toFixed(2) + 'px');
      head.style.setProperty('--jw-head-shift',
        headPlacement.shift.toFixed(2) + 'px');
      head.style.setProperty('--jw-head-scale',
        headPlacement.scale.toFixed(4));

      stage.style.opacity = String(isShown ? sceneOpacity : 0);
      stage.style.visibility = isShown ? 'visible' : 'hidden';
      stage.dataset.galleryInteractive = canInteract() && isShown
        ? 'true' : 'false';
      if (copy) copy.style.opacity = String(smooth(p, .922, .992) *
        (1 - smooth(handoff, .02, .38)));

      // The paper GPU scene belongs to Home and Projects, not the long
      // About/Tools/Contact reading journey. It previously repainted all
      // 21 textured 3D meshes on every Tools scroll event, competing with
      // the continuously animated 20MB head and slowing down iOS Safari.
      // Render the full transition, then ONE final exit frame to clear it;
      // reverse scrolling naturally resumes the exact same poses.
      const paperActive = needsPaperFrame(p, handoff, isShown, false);
      if (paperActive || paperWasActive) {
        const orbitOffset = width <= 700 ? mobileHeadOrbitOffset() : desktopHeadOrbitOffset(p);
        for (let i = 0; i < CARD_COUNT; i++) {
          if (cardRefs.current[i]) {
            positionCard(cardRefs.current[i], i, p, galleryFocus, handoff, orbitOffset);
          }
        }
        gpuPaperRef.current?.draw(p);
      }
      paperWasActive = paperActive;

      const nextActive = nearestGalleryIndex(galleryFocus);
      if (nextActive !== active) {
        active = nextActive;
        activeRef.current = nextActive;
        setActiveIndex(nextActive);
      }
      if (isShown !== showing) {
        if (isShown && !openedRef.current) warmReader();
        showing = isShown;
        setVisible(isShown);
      }
    }

    // ONE GSAP ScrollTrigger pins Home while the text disappears and the
    // 21 cards travel. Pin spacing lets Projects follow naturally after the
    // choreographed transition, without scrolling the Home artboard away.
    // The timeline remains paused; ScrollTrigger pins Home and directly
    // seeks that ONE choreography from the native scroll position. This
    // avoids asynchronous scrub tweens and missed reverse/anchor positions.
    // The scroll position itself is the only choreography clock.
    // A paused GSAP tween could retain its previous rendered value when
    // jumping across the pin boundary on reverse, leaving the GLB and
    // orbit cards in different phases.
    const shouldSeek = createScrollSeekGate();
    const seekTravel = (y, trigger, force = false) => {
      if (!shouldSeek(y, trigger.start, trigger.end, force)) return;
      travel.progress = clamp((y - trigger.start) /
        Math.max(trigger.end - trigger.start, 1));
      render();
    };
    const pinned = ScrollTrigger.create({
      id: 'jw-home-to-projects',
      trigger: home,
      start: 'top top',
      end: () => '+=' + Math.round(stableStageHeight() * 4.25),
      pin: true,
      pinSpacing: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: self => {
        seekTravel(window.scrollY, self);
      },
      onRefresh: self => {
        measure();
        seekTravel(window.scrollY, self, true);
      },
    });

    let lastNativePosition = NaN;
    let lastPinStart = NaN;
    let lastPinEnd = NaN;
    let syncFrame = 0;
    let viewportWidth = window.innerWidth, viewportHeight = window.innerHeight;
    let rotationDebug = new URLSearchParams(location.search).has('rotation-debug');
    const traceRotation = (phase, detail) => { if (rotationDebug) console.info('[tablet-rotation]', JSON.stringify({phase,...detail})); };
    let tabletViewport = isTabletStory();
    // Tablet rotation is owned by the semantic restore below. Do not let
    // GSAP's delayed global resize refresh restore a pre-rotation scroll Y.
    let manualTabletRefresh = true;
    const configureTabletRefresh = enabled => {
      ScrollTrigger.config({ autoRefreshEvents: enabled
        ? 'visibilitychange,DOMContentLoaded,load'
        : 'visibilitychange,DOMContentLoaded,load,resize' });
    };
    if (manualTabletRefresh) configureTabletRefresh(true);
    let rotationFrame = 0, rotationTimer = 0;
    // Never keep correcting a rotation after a visitor starts a new gesture.
    const interruptRotation = event => {
      if (rotationPending && (event.type !== 'keydown' ||
        ['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key))) rotationInterrupted = true;
    };
    const galleryAnchor = () => galleryRestScrollY(docTop(section), height);
    const restingInGallery = () =>
      travel.progress >= TRAIN_END - .0001 &&
      window.scrollY >= sectionTop - height * .10 &&
      window.scrollY < sectionTop + sectionHeight - height * .18;

    const restoreScrollBehavior = () => {
      if (previousScrollBehavior === null) return;
      document.documentElement.style.scrollBehavior = previousScrollBehavior;
      previousScrollBehavior = null;
    };
    const cancelScrollTween = () => {
      clearGallerySettleTimer();
      gallerySettling = false;
      scrollTween?.kill();
      scrollTween = null;
      delete document.documentElement.dataset.jwReturningHome;
      restoreScrollBehavior();
    };
    const animatePageTo = (target, duration, onDone, scrollEase = 'power3.inOut', returningHome = false) => {
      cancelScrollTween();
      const root = document.documentElement;
      previousScrollBehavior = root.style.scrollBehavior;
      if (returningHome) root.dataset.jwReturningHome = 'true';
      // The global stylesheet sets scroll-behavior:smooth. Override it
      // temporarily so each GSAP frame is an exact, reversible scroll seek.
      root.style.scrollBehavior = 'auto';
      if (reduced.matches) {
        window.scrollTo(0, target);
        cancelScrollTween();
        onDone();
        return;
      }
      scrollTween = navigationClock({
        from: window.scrollY, target, seconds: duration, ease: gsap.parseEase(scrollEase),
        seek: y => window.scrollTo(0, y),
        done: () => {
          scrollTween = null;
          cancelScrollTween();
          onDone();
        },
      });
    };
    const markGallerySettled = () => {
      snapState = 'settled';
      verticalGestureRef.current = initialGalleryVerticalState();
      // Fixed short landing grace. Never extend it for each trackpad
      // momentum packet: that previously trapped visitors in Section 2.
      exitReadyAt = performance.now() + 220;
      // Freeze the first project in its approved position. From here
      // only explicit left/right gestures change the active project.
      if (!loopEnabled) {
        loopFocus = 0;
        loopTarget = 0;
        loopEnabled = true;
      }
      render();
      const next = queuedGalleryDeparture;
      queuedGalleryDeparture = null;
      if (next === 'about') leaveForAbout();
      else if (next === 'home') leaveForHome();
    };
    const startLanding = () => {
      if (snapState === 'landing') return;
      if (snapState === 'settled' && restingInGallery()) return;
      snapState = 'landing';
      warmReader();
      verticalGestureRef.current = initialGalleryVerticalState();
      const viewports = Math.abs(galleryAnchor() - window.scrollY) /
        Math.max(1, height);
      // One scroll clock controls ALL approved head/cards/text poses.
      // The original ~1.5s phone landing was too brief to appreciate
      // 21 coordinated paper sheets. Travel time now scales with
      // remaining viewport distance (~4.2s for a complete phone trip),
      // with gentle acceleration/deceleration rather than a sharp whip.
      const duration = homeGalleryTransitionDuration(
        viewports, true);
      animatePageTo(galleryAnchor(), duration,
        markGallerySettled, 'sine.inOut');
    };
    const leaveForHome = () => {
      if (snapState !== 'settled') return;
      snapState = 'leaving';
      // Match the longer forward movie on rewind. Seeking the exact
      // same ScrollTrigger clock backwards keeps all 21 cards and the
      // head in the original phase and never introduces a second tween.
      const returnViewports = Math.abs(window.scrollY - pinned.start) /
        Math.max(1, height);
      const duration = homeGalleryTransitionDuration(
        returnViewports, true);
      animatePageTo(pinned.start, duration, () => {
        snapState = 'idle';
      }, 'sine.inOut');
    };
    const leaveForAbout = () => {
      if (snapState !== 'settled') return;
      const about = document.querySelector('#about');
      if (!about) return;
      snapState = 'leaving';
      // An intentional gallery exit now traverses the actual scroll-driven
      // 3D movement at a legible pace, instead of the old one-second whip.
      animatePageTo(docTop(about), 1.08, () => {
        snapState = 'idle';
      }, 'sine.inOut');
    };
    const rememberReadingAnchor = () => {
      if (rotationPending || viewportWidth !== window.innerWidth ||
          viewportHeight !== window.innerHeight) return;
      const y = window.scrollY, center = window.innerHeight * .5;
      if (snapState === 'settled' && restingInGallery()) {
        stableReadingAnchor = { gallery: true };
        return;
      }
      if (y <= pinned.end && aboutSection?.getBoundingClientRect().top > center) {
        stableReadingAnchor = { progress: clamp((y - pinned.start) / Math.max(1, pinned.end - pinned.start)) };
        return;
      }
      if(y<aboutTop && y>pinned.end){
        stableReadingAnchor={sectionRelative:(y-sectionTop)/Math.max(1,sectionHeight)};
        return;
      }
      if(y>=aboutTop && y<aboutTop+3.37*height){
        stableReadingAnchor={logoRelative:(y-aboutTop)/Math.max(1,height)};
        return;
      }
      if(toolsPanel && y>=toolsTop && y<toolsTop+toolsPanel.offsetHeight){
        stableReadingAnchor={node:toolsPanel,fraction:(y-toolsTop)/Math.max(1,toolsPanel.offsetHeight),edge:true};
        return;
      }
      const nodes = [section, aboutSection?.querySelector('.jw-about-statement'),
        ...Array.from(aboutSection?.querySelectorAll('.jw-about-message') || []),
        capabilitiesPanel, toolsPanel, document.querySelector('#contact')].filter(Boolean);
      let nearest = null, distance = Infinity;
      for (const node of nodes) {
        const rect = node.getBoundingClientRect();
        const d = Math.max(rect.top-center, center-rect.bottom, 0);
        if (d < distance && rect.height > 0) {
          nearest = { node, fraction: (center-rect.top)/rect.height }; distance=d;
        }
      }
      stableReadingAnchor = nearest;
    };
    const syncFromScroll = () => {
      if (disposed || rotationPending) return;
      const y = window.scrollY;
      if (y === lastNativePosition && pinned.start === lastPinStart &&
        pinned.end === lastPinEnd) return;
      rememberReadingAnchor();
      const previous = lastNativePosition;
      // Keep the actual pinned Home DOM in the same scroll state as the
      // 3D paper/head poses. Mobile Safari may deliver a scroll jump before
      // GSAP's deferred global update, leaving the Home section translated
      // by the entire pin distance while window.scrollY is already zero.
      pinned.update();
      lastNativePosition = y;
      lastPinStart = pinned.start;
      lastPinEnd = pinned.end;
      seekTravel(y, pinned);
      // Native scroll remains the motion clock and can pass freely through
      // the gallery. Only a completed desktop gesture settles to a focus.
      if (snapState !== 'leaving' && snapState !== 'landing') snapState='idle';
    };
    const wake = () => {
      if (!disposed && !syncFrame && !document.hidden && !openedRef.current)
        syncFrame = requestAnimationFrame(frameSync);
    };
    const frameSync = now => {
      syncFrame = 0;
      if (disposed || document.hidden || openedRef.current) { lastAnimationFrame = 0; return; }
      const dt = lastAnimationFrame ?
        Math.min(.25, Math.max(0, (now - lastAnimationFrame) / 1000)) : 0;
      lastAnimationFrame = now;
      if (viewportWidth !== window.innerWidth || (window.innerWidth>700 && viewportHeight!==window.innerHeight)) onResize();
      syncFromScroll();
      if (dragFramePending) render();
      // Gallery focus changes only during an intentional drag or a finite
      // GSAP settle. There is NO idle/autoplay gallery advancement.
      // Idle motion is live (and pause-able), even before scrolling begins.
      // The same 21 card elements are then controlled by ScrollTrigger.
      if (capturedClock === null && travel.progress < .0001 &&
          window.scrollY <= pinned.start + 1 && !document.hidden) {
        if (!reduced.matches) {
          homeClock += dt;
          render();
          wake();
          return;
        }
      }
      lastAnimationFrame = 0;
    };
    // Wait for the physical scroll/momentum to finish before centering a
    // project. Never intercept native motion or settle outside the runway.
    const queueGallerySettle = () => {
      clearGallerySettleTimer();
      if (width <= 700 || isTabletStory() || disposed || rotationPending ||
          galleryPointerDown || openedRef.current || scrollTween ||
          travel.progress < TRAIN_END - .0001) return;
      const [start, end] = range();
      if (gallerySettleTarget(window.scrollY,start,end,PROJECTS.length) === null) return;
      gallerySettleTimer = window.setTimeout(() => {
        gallerySettleTimer = 0;
        if (disposed || rotationPending || galleryPointerDown ||
            openedRef.current || scrollTween || width <= 700 || isTabletStory() ||
            travel.progress < TRAIN_END - .0001) return;
        const target = gallerySettleTarget(window.scrollY,...range(),PROJECTS.length);
        if (target === null) return;
        animatePageTo(target, .32, () => {}, 'power2.out');
        gallerySettling = Boolean(scrollTween);
      }, 200);
    };
    const interruptGallerySettle = event => {
      if (width <= 700 || isTabletStory()) return;
      if (event.type === 'keydown' &&
          !['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key)) return;
      clearGallerySettleTimer();
      if (gallerySettling) cancelScrollTween();
      if (event.type === 'pointerdown') galleryPointerDown = true;
      else queueGallerySettle();
    };
    const releaseGalleryPointer = () => {
      if (!galleryPointerDown) return;
      galleryPointerDown = false;
      queueGallerySettle();
    };
    const onScroll = () => {
      syncFromScroll();
      wake();
      queueGallerySettle();
    };
    const onResize = () => {
      // Safari emits resize when browser chrome hides, even when the
      // Home-sized mobile stage has NOT changed. Refreshing ScrollTrigger
      // on that event can recalculate pin positions and cancel the gallery
      // landing mid-flight. Real rotation/width changes still refresh.
      const nextTablet = isTabletStory();
      const widthChanged=window.innerWidth!==viewportWidth;
      const heightChanged=window.innerHeight!==viewportHeight;
      if(!widthChanged&&!heightChanged)return;
      // Phone browser chrome may change only visual viewport height; retain
      // the stable svh artboard when no real layout geometry has changed.
      if(!widthChanged && window.innerWidth<=700 && stableStageHeight()===height){
        viewportHeight=window.innerHeight;return;
      }
      {
        viewportWidth = window.innerWidth;
        viewportHeight = window.innerHeight;
        tabletViewport = nextTablet;
        if (!rotationPending) {
          rotationPending = true;
          rotationInterrupted = false;
          document.documentElement.dataset.tabletRotating = 'true';
          cancelScrollTween();
          touchOrigin = null;
          queuedGalleryDeparture = null;
          if (snapState === 'landing' || snapState === 'leaving') snapState = 'idle';
          mobileOrbitPivot = null;
          traceRotation('begin',{scrollY,anchor:stableReadingAnchor?.node?.dataset.story||stableReadingAnchor?.node?.id||null});
        }
        const anchor = stableReadingAnchor;
        // Maintain the visible scene at every resize event, rather than
        // waiting until the debounced ScrollTrigger refresh has finished.
        // This removes the temporary jump to an adjacent identity/project.
        measure();
        if(anchor && !rotationInterrupted){
          let provisional=window.scrollY;
          if(anchor.gallery) provisional=galleryAnchor();
          else if(Number.isFinite(anchor.sectionRelative)) provisional=sectionTop+anchor.sectionRelative*sectionHeight;
          else if(Number.isFinite(anchor.logoRelative)) provisional=aboutTop+anchor.logoRelative*height;
          else if(Number.isFinite(anchor.progress)) provisional=pinned.start+anchor.progress*4.25*height;
          else if(anchor.node?.isConnected) provisional=docTop(anchor.node)+anchor.fraction*anchor.node.getBoundingClientRect().height-(anchor.edge?0:window.innerHeight*.5);
          if(Number.isFinite(provisional)){
            window.scrollTo({top:Math.max(0,Math.min(provisional,document.documentElement.scrollHeight-window.innerHeight)),left:0,behavior:'instant'});
            seekTravel(window.scrollY,pinned,true);
          }
        }

        clearTimeout(rotationTimer);
        cancelAnimationFrame(rotationFrame);
        rotationTimer = window.setTimeout(() => {
          if (disposed) return;
          rotationFrame = requestAnimationFrame(() => {
            if (disposed) return;
            ScrollTrigger.clearScrollMemory();
            ScrollTrigger.refresh();
            measure();
            // A native viewport/ScrollTrigger restoration can still arrive
            // after the first scrollTo, particularly when a large tablet
            // reverses orientation. Keep the same semantic anchor until
            // the resized page settles; do not fight a new user gesture.
            const root = document.documentElement;
            const started = performance.now();
            let stableSince = started;
            let destination = window.scrollY;
            const target = () => {
              if (anchor?.gallery) return galleryAnchor();
              if (anchor && Number.isFinite(anchor.sectionRelative))
                return sectionTop+anchor.sectionRelative*sectionHeight;
              if (anchor && Number.isFinite(anchor.logoRelative))
                return aboutTop+anchor.logoRelative*height;
              if (anchor && Number.isFinite(anchor.progress))
                return pinned.start + anchor.progress * (pinned.end-pinned.start);
              if (anchor?.node?.isConnected)
                return docTop(anchor.node) + anchor.fraction * anchor.node.getBoundingClientRect().height - (anchor.edge?0:window.innerHeight*.5);
              return window.scrollY;
            };
            const finish = () => {
              pinned.update();
              lastNativePosition=window.scrollY; lastPinStart=pinned.start; lastPinEnd=pinned.end;
              seekTravel(window.scrollY,pinned,true);
              viewportWidth=window.innerWidth; viewportHeight=window.innerHeight;
              rotationPending=false; rotationFrame=0; rotationTimer=0;
              delete root.dataset.tabletRotating;
              aboutSection?.dispatchEvent(new Event('jw-tablet-rotation-restored'));
              traceRotation('restore',{destination,actual:window.scrollY,anchor:anchor?.node?.dataset.story||anchor?.node?.id||null});
              if (anchor?.gallery && !rotationInterrupted) markGallerySettled();
              rememberReadingAnchor();
            };
            const settle = now => {
              if (disposed) return;
              destination = Math.max(0, Math.min(target(), document.documentElement.scrollHeight-window.innerHeight));
              if (!rotationInterrupted && Math.abs(window.scrollY-destination)>2) {
                stableSince=now;
                window.scrollTo({top:destination,left:0,behavior:'instant'});
                pinned.update();
                seekTravel(window.scrollY,pinned,true);
              }
              if (rotationInterrupted || now-started>=700 ||
                  (now-started>=360 && now-stableSince>=160)) {
                finish();
              } else rotationFrame=requestAnimationFrame(settle);
            };
            settle(started);
          });
        }, 180);
        return;
      }
    };
    let verticalIntentDirection = 0;
    const deliberateVertical = (dx, dy, now) => {
      const direction = Math.sign(dy);
      if (direction !== verticalIntentDirection) verticalGestureRef.current = initialGalleryVerticalState();
      verticalIntentDirection = direction;
      const result = galleryVerticalExitGesture(verticalGestureRef.current, dx, Math.abs(dy), now);
      verticalGestureRef.current = result.state;
      return result.exit;
    };
    const onVerticalWheel = event => {
      // The portaled case-study reader owns its own scroll surface.
      // Never intercept its native mouse-wheel or trackpad gestures.
      if (document.querySelector('.jw-case-reader')) {
        verticalGestureRef.current = initialGalleryVerticalState();
        return;
      }
      if (snapState === 'landing' || snapState === 'leaving') {
        if (event.cancelable) event.preventDefault();
        verticalGestureRef.current = initialGalleryVerticalState();
        return;
      }
      if (event.ctrlKey || event.metaKey || rotationPending) return;
      const enteringHome = snapState === 'idle' && window.scrollY >= pinned.start - 2 && window.scrollY < pinned.end;
      if (!enteringHome && (snapState !== 'settled' || !restingInGallery())) {
        verticalGestureRef.current = initialGalleryVerticalState();
        return;
      }
      // Shift-wheel is horizontal gallery navigation, never a request to
      // move to About. Tiny vertical noise from a sideways trackpad swipe
      // must not eject the visitor from the locked gallery.
      if (event.shiftKey && Math.abs(event.deltaX) < .2) return;
      const unit = event.deltaMode === 1 ? 16 :
        event.deltaMode === 2 ? window.innerHeight : 1;
      const dx = event.deltaX * unit;
      const dy = event.deltaY * unit;
      if (Math.abs(dy) <= Math.abs(dx) * 1.25) {
        verticalGestureRef.current = initialGalleryVerticalState();
        return;
      }
      const now = performance.now();
      if (enteringHome) {
        if (dy <= 0) { verticalGestureRef.current = initialGalleryVerticalState(); return; }
        if (event.cancelable) event.preventDefault();
        if (deliberateVertical(dx, dy, now)) startLanding();
        return;
      }
      if (event.cancelable) event.preventDefault();
      if (dy < 0) {
        if (now >= exitReadyAt && deliberateVertical(dx, dy, now)) leaveForHome();
        return;
      }
      if (now < exitReadyAt) {
        // Brief fixed protection against the wheel gesture that landed
        // the gallery. Do NOT move exitReadyAt here: continuous trackpad
        // packets used to postpone the exit indefinitely.
        verticalGestureRef.current = initialGalleryVerticalState();
        return;
      }
      if (deliberateVertical(dx, dy, now)) leaveForAbout();
    };
    const onTouchStart = event => {
      if (document.querySelector('.jw-case-reader')) {
        touchOrigin = null;
        return;
      }
      // On tablets, use explicit touch intent as well as native scroll.
      // A pinned WebGL surface can consume native panning before it moves
      // enough to cross the Home threshold. Leave the approved phone path alone.
      if (event.touches.length !== 1 || rotationPending) { touchOrigin = null; return; }
      const enteringHome = width > 700 && snapState === 'idle' &&
        window.scrollY >= pinned.start - 2 && window.scrollY < pinned.end;
      // Capture a distinct second swipe even before the first landing ends.
      if (!enteringHome && snapState !== 'landing' &&
          (snapState !== 'settled' || !restingInGallery())) return;
      const point = event.touches[0];
      if (point) touchOrigin = {
        x: point.clientX, y: point.clientY, direction: null,
        beganLanding: snapState === 'landing', enteringHome,
      };
    };
    const onTouchMove = event => {
      // Preserve native iOS/Android inertial scrolling inside the reader.
      if (document.querySelector('.jw-case-reader')) {
        touchOrigin = null;
        return;
      }
      if (event.touches.length !== 1) { touchOrigin = null; return; }
      const point = event.touches[0];
      if (touchOrigin && point) {
        const dx = point.clientX - touchOrigin.x;
        const dy = point.clientY - touchOrigin.y;
        if (Math.abs(dy) > 12 &&
            Math.abs(dy) > Math.abs(dx) * 1.25) {
          if (touchOrigin.enteringHome) {
            // Keep the finger's gesture separate from the automatic scroll.
            // Do not run the animation against an active native touch pan.
            if (dy < -12 && event.cancelable && snapState === 'idle') {
              event.preventDefault();
              touchOrigin.direction = 'about';
            }
            return;
          }
          touchOrigin.direction = dy < 0 ? 'about' : 'home';
          if (event.cancelable) event.preventDefault();
        }
      }
      if (snapState === 'landing' || snapState === 'leaving') {
        if (event.cancelable) event.preventDefault();
        return;
      }
    };
    const onTouchEnd = event => {
      if (document.querySelector('.jw-case-reader')) {
        touchOrigin = null;
        return;
      }
      const origin = touchOrigin;
      touchOrigin = null;
      if (!origin) return;
      const point = event.changedTouches[0];
      const dy = point ? point.clientY - origin.y : 0;
      if (origin.enteringHome) {
        if (snapState === 'idle' && dy < -22 && Math.abs(dy) > Math.abs(point.clientX-origin.x)*1.25) startLanding();
        return;
      }
      if (!origin.direction) return;
      if (Math.abs(dy) < 22 ||
          (dy < 0 ? 'about' : 'home') !== origin.direction) return;
      if (origin.beganLanding && snapState === 'landing') {
        queuedGalleryDeparture = origin.direction;
        return;
      }
      if (snapState !== 'settled' ||
          performance.now() < exitReadyAt) return;
      if (origin.direction === 'about') leaveForAbout();
      else leaveForHome();
    };
    const onScrollKey = event => {
      // Keyboard scrolling belongs to the case-study index when it is open.
      if (document.querySelector('.jw-case-reader')) return;
      if (event.defaultPrevented || event.altKey || event.ctrlKey ||
          event.metaKey) return;
      if (!['ArrowDown', 'PageDown', 'ArrowUp', 'PageUp', ' '].includes(event.key)) return;
      if (snapState === 'landing' || snapState === 'leaving') {
        event.preventDefault();
        return;
      }
      if (event.target?.closest?.(
          'input, textarea, select, button, a, [contenteditable]')) return;
      if (snapState === 'idle' && !rotationPending && window.scrollY >= pinned.start - 2 && window.scrollY < pinned.end &&
          (event.key === 'ArrowDown' || event.key === 'PageDown' || (event.key === ' ' && !event.shiftKey))) {
        event.preventDefault(); startLanding(); return;
      }
      if (snapState !== 'settled' || !restingInGallery()) return;
      event.preventDefault();
      if (performance.now() >= exitReadyAt) {
        if (event.key === 'ArrowUp' || event.key === 'PageUp' ||
            (event.key === ' ' && event.shiftKey)) leaveForHome();
        else leaveForAbout();
      }
    };
    const cancelTween = () => {
      loopTween?.kill();
      loopTween = null;
    };
    const settleTo = (index, onDone) => {
      cancelTween();
      const destination = wrapGalleryFocus(index);
      loopTarget = destination;
      const delta = wrappedGalleryDistance(destination, loopFocus);
      if (reduced.matches || Math.abs(delta) < .0001) {
        loopFocus = destination;
        render();
        onDone?.();
        return;
      }
      const from = loopFocus;
      const tween = { progress: 0 };
      loopTween = gsap.to(tween, {
        progress: 1,
        // A carousel should respond at once and settle promptly. Never
        // stretch an interrupted or queued swipe into a long animation.
        duration: gallerySnapDuration(delta),
        ease: 'power2.out',
        onUpdate: () => {
          loopFocus = wrapGalleryFocus(from + delta * tween.progress);
          render();
        },
        onComplete: () => {
          loopFocus = destination;
          loopTween = null;
          render();
          onDone?.();
        },
      });
    };
    const onReduced = () => {
      if (reduced.matches && loopEnabled) {
        settleTo(nearestGalleryIndex(loopFocus));
      }
      ScrollTrigger.refresh();
      render();
    };
    const allowedCards = PROJECTS.map(project => project.image - 1);
    const pickGalleryCard = (clientX, clientY) => {
      if (!canInteract()) return -1;
      if (gpuPaperRef.current?.ready) {
        const imageIndex = gpuPaperRef.current.pickCard(
          clientX, clientY, allowedCards);
        return PROJECTS.findIndex(project => project.image - 1 === imageIndex);
      }
      // The same selection works for reduced motion / software WebGL.
      const matches = PROJECTS.map((project, index) => {
        const card = cardRefs.current[project.image - 1];
        if (!card || card.style.visibility === 'hidden') return null;
        const bounds = card.getBoundingClientRect();
        if (clientX < bounds.left || clientX > bounds.right ||
            clientY < bounds.top || clientY > bounds.bottom) return null;
        return { index, depth: Number(card.dataset.depth || -10000) };
      }).filter(Boolean).sort((a, b) => b.depth - a.depth);
      return matches[0]?.index ?? -1;
    };
    const hoverGalleryCard = index => {
      if (hoveredRef.current === index) return;
      const previous = hoveredRef.current;
      hoveredRef.current = index;
      if (previous >= 0) cardRefs.current[PROJECTS[previous].image - 1]
        ?.classList.remove('is-hovered');
      if (index >= 0) {
        const card = cardRefs.current[PROJECTS[index].image - 1];
        const image = card?.querySelector('img');
        // Match the actual fitted artwork, not the transparent letterbox in
        // the DOM fallback's fixed-size paper container.
        if (card && image?.naturalWidth && image?.naturalHeight) {
          const fit = Math.min(card.clientWidth / image.naturalWidth,
            card.clientHeight / image.naturalHeight);
          card.style.setProperty('--jw-hover-art-width',
            image.naturalWidth * fit + 'px');
          card.style.setProperty('--jw-hover-art-height',
            image.naturalHeight * fit + 'px');
        }
        card?.classList.add('is-hovered');
      }
      gpuPaperRef.current?.setHovered(
        index < 0 ? -1 : PROJECTS[index].image - 1);
      if (stageRef.current) stageRef.current.dataset.hoveredCard =
        index >= 0 ? 'true' : 'false';
    };
    galleryControlsRef.current = {
      canInteract,
      pick: pickGalleryCard,
      hover: hoverGalleryCard,
      selectAndOpen(index) {
        if (!canInteract() || index < 0 || index >= PROJECTS.length) return false;
        hoverGalleryCard(-1);
        animatePageTo(sequenceY(index,...range(),PROJECTS.length),.38,()=>setOpenedProject(PROJECTS[index]),'sine.inOut');
        return true;
      },
      returnToGallery() {
        measure(); cancelScrollTween();
        scrollToIndex(activeRef.current,'instant');
        pinned.update(); syncFromScroll(); render();
      },
      hold(){}, resume(){}, beginDrag(){}, drag(){}, release(){},
      start(direction) {
        if (!canInteract()) return false;
        scrollToIndex(Math.max(0,Math.min(PROJECTS.length-1,activeRef.current+direction)));
        return true;
      },
      select(index) { scrollToIndex(index); return true; },
    };
    let stopToolsIntent = null;
    const clearToolsIntent = () => stopToolsIntent?.();
    const keepToolsAligned = destination => {
      const root = document.documentElement;
      root.dataset.jwToolsNavigation = 'true';
      let landed = false;
      let lastTarget = NaN;
      let timeout = 0;
      const interrupt = event => {
        if (event.target?.closest?.('.contact-drawer-tab, #contact-project-drawer')) return;
        clearToolsIntent();
      };
      const align = () => {
        if (!landed) return;
        const top = docTop(destination);
        if (Math.abs(top - lastTarget) < 3 && Math.abs(window.scrollY - top) < 3) return;
        lastTarget = top;
        window.scrollTo({ top, behavior: 'instant' });
      };
      const observer = new ResizeObserver(align);
      if (aboutSection) observer.observe(aboutSection);
      observer.observe(destination);
      const inputs = ['pointerdown', 'wheel', 'touchstart', 'popstate'];
      const onKey = event => {
        if (['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ','Enter']
          .includes(event.key)) interrupt(event);
      };
      for (const input of inputs)
        window.addEventListener(input, interrupt, { passive: true, capture: true });
      window.addEventListener('keydown', onKey, true);
      stopToolsIntent = () => {
        stopToolsIntent = null;
        observer.disconnect();
        clearTimeout(timeout);
        delete root.dataset.jwToolsNavigation;
        if (!landed) {
          cancelScrollTween();
          snapState = 'idle';
        }
        for (const input of inputs)
          window.removeEventListener(input, interrupt, true);
        window.removeEventListener('keydown', onKey, true);
      };
      // About initially uses DOM fallback geometry. Its 3D mode can resize
      // the section after arrival. Watch briefly, never after new user input.
      timeout = window.setTimeout(clearToolsIntent, 12000);
      return () => { landed = true; if (stopToolsIntent) align(); };
    };
    const navigateToGallery = event => {
      const a = event.target.closest?.('a[href="#work"]');
      if (!a || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      clearToolsIntent();
      window.history.replaceState(null, '', '#work');
      scrollToIndex(0);
    };
    const navigatePastGallery = event => {
      // Explicit About/Contact links must not be intercepted by the
      // auto-landing trigger while they travel through the pinned Home.
      const a = event.target.closest?.('a[href="#top"], a[href="#about"], a[href="#about-tools"], a[href="#contact"]');
      if (!a || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const hash = a.getAttribute('href');
      const destination = document.querySelector(hash);
      if (!destination) return;
      event.preventDefault();
      // Native lazy loading handles scrolling. For long navigation jumps,
      // start the destination artwork before the landing animation.
      const selector = hash === '#about' ? '.jw-logo-slot img[loading="lazy"]'
        : hash === '#about-tools' ? '.jw-about-tools__logo[loading="lazy"]' : null;
      if (selector) destination.querySelectorAll(selector).forEach(image => { image.loading = 'eager'; });
      const wasFollowingLayout = ['#about-tools','#contact'].includes(window.location.hash);
      clearToolsIntent();
      if (hash === '#top') {
        if (window.location.hash !== hash) window.history.pushState(null, '', hash);
        queuedGalleryDeparture = null;
        touchOrigin = null;
        if (rotationPending) rotationInterrupted = true;
        window.dispatchEvent(new Event('jw-home-navigation'));
        snapState = 'leaving';
        const distance = window.scrollY / Math.max(1, height);
        const duration = distance < .01 ? 0 : homeGalleryTransitionDuration(distance, true);
        const alignHome = wasFollowingLayout ? keepToolsAligned(destination) : null;
        animatePageTo(0, duration, () => { alignHome?.(); snapState = 'idle'; }, 'sine.inOut', true);
        return;
      }
      window.history.replaceState(null, '', hash);
      const followsAboutLayout = hash === '#about-tools' || hash === '#contact';
      if (followsAboutLayout) window.dispatchEvent(new Event('jw-home-navigation'));
      const alignTools = followsAboutLayout ? keepToolsAligned(destination) : null;
      snapState = 'leaving';
      animatePageTo(docTop(destination), 1.2, () => {
        alignTools?.();
        snapState = 'idle';
      });
    };
    for (const event of ['pointerdown','touchstart','wheel','keydown'])
      window.addEventListener(event, interruptRotation, {passive:true,capture:true});
    window.addEventListener('scroll', onScroll, { passive: true });
    for (const event of ['wheel','pointerdown','keydown'])
      window.addEventListener(event, interruptGallerySettle, {passive:true,capture:true});
    for (const event of ['pointerup','pointercancel','blur'])
      window.addEventListener(event, releaseGalleryPointer, true);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    const onTouchCancel = () => { touchOrigin=null; };
    // Only native page gestures advance the gallery, including touch and keys.
    document.addEventListener('click', navigateToGallery);
    document.addEventListener('click', navigatePastGallery);
    reduced.addEventListener?.('change', onReduced);
    const observer = new ResizeObserver(() => {
      measure();
      render();
    });
    observer.observe(section);
    const aboutNode = document.querySelector('#about');
    // The original 3D story sizes its own chapter space after Three.js
    // initializes; refresh the shared head exit boundary when it does.
    if (aboutNode) observer.observe(aboutNode);

    // Create the pin before measuring the gallery's document coordinates.
    ScrollTrigger.refresh();
    measure();
    syncFromScroll();
    rememberReadingAnchor();
    window.addEventListener('jw-paper-fallback', render);
    window.addEventListener('jw-reader-change', wake);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('resize', wake);
    reduced.addEventListener?.('change', wake);
    wake();

    return () => {
      disposed = true;
      cancelScrollTween();
      cancelTween();
      queuedGalleryDeparture = null;
      wheelGestureRef.current = initialGalleryWheelState();
      verticalGestureRef.current = initialGalleryVerticalState();
      hoverGalleryCard(-1);
      galleryControlsRef.current = null;
      cancelAnimationFrame(syncFrame);
      window.removeEventListener('jw-paper-fallback', render);
      window.removeEventListener('jw-reader-change', wake);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('resize', wake);
      reduced.removeEventListener?.('change', wake);
      cancelAnimationFrame(rotationFrame);
      clearTimeout(rotationTimer);
      delete document.documentElement.dataset.tabletRotating;
      if (manualTabletRefresh) configureTabletRefresh(false);
      observer.disconnect();
      for (const event of ['pointerdown','touchstart','wheel','keydown'])
        window.removeEventListener(event, interruptRotation, true);
      window.removeEventListener('scroll', onScroll);
      for (const event of ['wheel','pointerdown','keydown'])
        window.removeEventListener(event, interruptGallerySettle, true);
      for (const event of ['pointerup','pointercancel','blur'])
        window.removeEventListener(event, releaseGalleryPointer, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      window.removeEventListener('wheel', onVerticalWheel, true);
      window.removeEventListener('wheel', onGalleryWheel, true);
      window.removeEventListener('touchstart', onTouchStart, true);
      window.removeEventListener('touchmove', onTouchMove, true);
      window.removeEventListener('touchend', onTouchEnd, true);
      window.removeEventListener('touchcancel', onTouchCancel, true);
      window.removeEventListener('keydown', onScrollKey);
      clearToolsIntent();
      document.removeEventListener('click', navigateToGallery);
      document.removeEventListener('click', navigatePastGallery);
      reduced.removeEventListener?.('change', onReduced);
      pinned.kill();
      for (const el of [title, ink, subtitle, indicators, bottom]) {
        if (el) el.style.opacity = '';
      }
      delete home.dataset.titleHidden;
      home.style.removeProperty('--jw-home-blow');
      if (aboutSection) {
        delete aboutSection.dataset.headingVisible;
        delete aboutSection.dataset.sectionLabel;
        aboutSection.style.removeProperty("--jw-logo-label-blend");
        aboutSection.style.removeProperty('--jw-about-intro-opacity');
        aboutSection.style.removeProperty('--jw-about-intro-lift');
      }
      head.style.removeProperty('--jw-head-x');
      head.style.removeProperty('--jw-head-shift');
      head.style.removeProperty('--jw-head-scale');
      head.style.opacity = '';
      head.style.visibility = '';
    };
  }, []);

  function goTo(index) {
    if (galleryControlsRef.current?.select(index)) return;
    const section = sectionRef.current;
    if (!section) return;
    window.scrollTo({
      top: galleryRestScrollY(docTop(section), window.innerHeight),
      behavior: 'smooth',
    });
  }
  function next() {
    if (galleryControlsRef.current?.start(1)) return;
    if (activeRef.current >= PROJECTS.length - 1) {
      document.querySelector('#about')?.scrollIntoView({ behavior: 'smooth' });
    } else goTo(activeRef.current + 1);
  }
  function previous() {
    if (galleryControlsRef.current?.start(-1)) return;
    if (activeRef.current <= 0) {
      document.querySelector('#home')?.scrollIntoView({ behavior: 'smooth' });
    } else goTo(activeRef.current - 1);
  }
  const onPointerDown = event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!galleryControlsRef.current?.canInteract()) return;
    const now = performance.now();
    gestureRef.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      lastX: event.clientX, lastAt: now, startedAt: now,
      velocityX: 0, horizontal: false,
    };
    gestureRef.current.tappedIndex =
      galleryControlsRef.current.pick(event.clientX, event.clientY);
    galleryControlsRef.current.hold();
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = event => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.id !== event.pointerId) {
      if (event.pointerType === 'mouse')
        galleryControlsRef.current?.hover(
          galleryControlsRef.current.pick(event.clientX, event.clientY));
      return;
    }
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    const now = performance.now();
    const dt = now - gesture.lastAt;
    if (dt > 0) {
      const instantaneous = (event.clientX - gesture.lastX) / dt;
      gesture.velocityX = .65 * instantaneous + .35 * gesture.velocityX;
    }
    gesture.lastX = event.clientX;
    gesture.lastAt = now;
    if (!gesture.horizontal) {
      // Vertical gestures must remain native page scrolling.
      if (Math.abs(dy) > 18 && Math.abs(dy) > Math.abs(dx) * 1.5) {
        gestureRef.current = null;
        galleryControlsRef.current?.resume();
        return;
      }
      if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy) * .9)
        return;
      gesture.horizontal = true;
      galleryControlsRef.current?.hover(-1);
      galleryControlsRef.current?.beginDrag();
      setDragging(true);
    }
    galleryControlsRef.current?.drag(dx);
  };
  const finishPointer = (event, cancelled = false) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    const now = performance.now();
    const totalVelocity = dx / Math.max(1, now - gesture.startedAt);
    const recentVelocity = now - gesture.lastAt < 85
      ? gesture.velocityX : 0;
    const velocity = Math.abs(recentVelocity) > Math.abs(totalVelocity)
      ? recentVelocity : totalVelocity;
    const direction = gallerySwipeDirection(dx, dy, velocity, cancelled);
    if (gesture.horizontal) {
      galleryControlsRef.current?.release(direction);
    } else if (direction) {
      // Flicks that finish before the next pointermove still count.
      galleryControlsRef.current?.beginDrag();
      galleryControlsRef.current?.release(direction);
    } else {
      galleryControlsRef.current?.resume();
      const target = galleryControlsRef.current?.pick(
        event.clientX, event.clientY) ?? -1;
      if (!cancelled && target >= 0 && target === gesture.tappedIndex)
        galleryControlsRef.current?.selectAndOpen(target);
    }
    gestureRef.current = null;
    setDragging(false);
  };
  const onGalleryWheel = event => {
    // The index and individual readers have their own native scrolling.
    if (document.querySelector('.jw-case-reader')) {
      wheelGestureRef.current = initialGalleryWheelState();
      return;
    }
    if (!galleryControlsRef.current?.canInteract()) {
      wheelGestureRef.current = initialGalleryWheelState();
      return;
    }
    // The browser may report pixels, lines or pages. Convert to pixels
    // before accumulating, so mice and trackpads have equal reliability.
    const unit = event.deltaMode === 1 ? 16 :
      event.deltaMode === 2 ? window.innerWidth : 1;
    const shifted = event.shiftKey && Math.abs(event.deltaX) < .2;
    const dx = (shifted ? event.deltaY : event.deltaX) * unit;
    const dy = (shifted ? 0 : event.deltaY) * unit;
    if (Math.abs(dx) < .2 || Math.abs(dx) < Math.abs(dy) * .95) return;
    // Horizontal wheel input belongs to the gallery; never let it nudge
    // the page or accidentally trigger the vertical About transition.
    if (event.cancelable) event.preventDefault();
    const result = galleryWheelGesture(wheelGestureRef.current,
      dx, dy, performance.now());
    wheelGestureRef.current = result.state;
    if (result.step) galleryControlsRef.current?.start(result.step);
  };
  const project = PROJECTS[activeIndex];
  const hasStudy = Boolean(caseStudyId(project, caseContent.studies));
  const closeCaseStudy = React.useCallback(() => {
    setOpenedProject(null);
    // Wait for the reader's body-scroll lock to be released, then restore
    // the exact Section 2 gallery anchor instead of falling into About.
    requestAnimationFrame(() =>
      galleryControlsRef.current?.returnToGallery());
  }, []);
  return (
    <>
    <section id="work" ref={sectionRef} className="jw-projects-journey" aria-labelledby="jw-projects-heading">
      <div ref={stageRef} className={'jw-projects-stage' + (visible ? ' is-visible' : '')}
        style={{ opacity: 0, visibility: 'hidden' }}>
        <div
          className={'jw-projects-stage__swipe-surface' +
            (dragging ? ' is-dragging' : '')}
          aria-label="Scroll vertically to change projects; select any visible card to bring it to the front and open its case study"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerLeave={() => galleryControlsRef.current?.hover(-1)}
          onPointerUp={event => finishPointer(event)}
          onPointerCancel={event => finishPointer(event, true)}
          onLostPointerCapture={event => finishPointer(event, true)}
        />

        <div className="jw-projects-stage__information" ref={copyRef}>
          <h2 id="jw-projects-heading">PROJECTS</h2>
          <div className="jw-projects-stage__details" aria-live="polite" aria-atomic="true">
            <h3>{project.name}</h3>
            <p>{project.description}</p>
            <div className="jw-projects-stage__case-actions">
              {hasStudy && <button className="jw-case-open-button" type="button" onClick={() => setOpenedProject(project)} aria-label={'Open case study for ' + project.name}><span>View case study</span><span className="jw-case-open-button__icon" aria-hidden="true">↗︎</span></button>}
              <button className="jw-case-open-button jw-case-open-all" type="button" onClick={() => setOpenedProject({name:'All case studies'})}>All case studies</button>
            </div>
          </div>
          <div className="jw-projects-stage__controls" aria-label="Featured projects">
            <button type="button" onClick={previous} aria-label="Previous project">←</button>
            <div className="jw-projects-stage__dots">
              {PROJECTS.map((item, index) =>
                <button key={item.image} type="button" onClick={() => goTo(index)}
                  className={activeIndex === index ? 'is-selected' : ''}
                  aria-label={'Show ' + item.name}
                  aria-current={activeIndex === index ? 'step' : undefined} />
              )}
            </div>
            <button type="button" onClick={next} aria-label="Next project">→</button>
            <span className="jw-projects-stage__count">{String(activeIndex + 1).padStart(2, '0')} / {String(PROJECTS.length).padStart(2, '0')}</span>
          </div>
        </div>
      </div>
    </section>
    {openedProject && <CaseStudyReader selectedProject={openedProject} onSelect={setOpenedProject} onClose={closeCaseStudy} />}
    <LivePaperRenderer ref={gpuPaperRef} cardRefs={cardRefs} />
    {CARD_IDS.map((id, index) => createPortal(
      <div className="jw-projects-stage__card" key={id}
        ref={node => { cardRefs.current[index] = node; }}
        data-artwork={id} data-phase="scatter"
        style={{ opacity: 0, visibility: 'hidden', zIndex: 10 }}>
        <img src={fileFor(id)} alt="" draggable="false" />
      </div>, document.body, 'project-sheet-' + id
    ))}
  </>
  );
}