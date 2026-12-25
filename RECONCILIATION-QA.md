# Scroll Lab / inquiry reconciliation — December 25
Base: 611fe5f6240857e5271653368743427402ef0a7e (feature/scroll-lab-v058-dec23).
The separate form candidate was based on older live branch 1c4667e.
Keep the Dec 23 native scroll, seven brand identities and twelve portrait
applications, original homepage subtitle assets, head choreography, and its
4.25-height opening runway. The shorter 3-height timing was independently
tested on the old timed-gesture baseline; do not assume that finding applies
to the native-scroll design.

Changes: integrate approved inquiry fields and dormant direct-send endpoint;
email draft remains the default. Deduplicate matching native and GSAP
scroll-seek renders (force on refresh and rotation). No changes to logo
artwork, order or motion formulas. No actual email dispatched.

Verified locally: 28 Scroll Lab and inquiry tests; Vite bundle; phone
390x844 and desktop 1440x900 reduced-motion Chromium form checks;
all seven logo focuses forward and reverse and 12 portrait cards in both
viewports, no horizontal overflow. Software fallback, not physical device
or full WebGL performance proof. Jitter improvement is not yet visually
qualified on real hardware.

The unchanged Dec 23 baseline already fails 15 legacy motion and 3 case
tests; the integrated code has the same failures after the two corrected
contact assertions. These are NOT waived: some assert retired interaction
rules; others need actual geometry/interaction retesting. Full production
build gate remains red. Do not merge, publish, or activate direct sending.

## Portrait and paper-layer follow-up
Recovered the exact original ten portfolio artwork files from the saved
design library, applied the previously recorded horizontal crop/vertical
anchor and exported 12 local 640×800 WebP portraits (about 1.1 MB total).
Original source names, crop coordinates and earlier URL provenance remain
in the manifest; no new designs or substitutions.

Real browser reproduction: a direct Home-to-About scroll jump had left
Home orbit cards painted over the Lander logo/artwork. The gallery overlay
was hidden but its separate portal sheets were still visible, because the
old last-frame flag represented the gallery overlay, not the paper system.
Track paper activity separately and clear the last frame even when jumping
directly from Home. Reverse scrolling restores the Home sheets.
Local reduced-motion software browser tests at 390×844 and 1440×900:
all 12 portraits loaded at 640×800; no visible legacy paper cards during
the seven logo stages in both directions; Home paper cards restored after
return. 29 focused Scroll Lab / inquiry checks pass; bundle succeeds.
Physical iPhone/real GPU jitter and the pre-existing full-suite failures
remain release gates. No production change.

## Release gate reconciliation
The earlier red-gate status above is superseded by this checkpoint.
The intentional native-scroll interaction replaces the retired automatic
gesture landing and snap assertions; test coverage now checks the new
navigation while retaining pure motion, geometry, case-study and shader
checks. Three additional shader assertions failed identically on the
pristine Dec 23 source: they now verify the existing center-relative rim
projection and algebraically equivalent squared-distance falloffs, not
outdated source strings. Shader implementation was not changed.
The production build now runs every test file: 187 passed, zero failed.
Vite production bundle completed. No paid service used.

Fixed premature About statement visibility during reduced-motion gallery
exit: the opacity follows the normal scroll handoff; only vertical motion
is bypassed. No new motion formula or visual design change. Gallery
accessibility instructions now describe native scrolling.

Chromium fallback checks on the final build: 390×844, 768×1024,
1440×900 and 1350×722; all 7 named project selections, reader open/close
and selected-project restoration, 9 tool destinations and keyboard
advance, no horizontal overflow or JS errors. About statement hidden on
the last gallery project; screenshots inspected on phone and desktop.
The existing 12 artwork images, 7 logo marks, original subtitle and
integrated form stay on the Dec 23 lineage. Earlier normal-motion
software-WebGL runs passed phone/desktop forward/reverse logo sequence,
image decode, reverse Home restoration and stale-paper suppression.

Repeat browser checks using locally installed Playwright and Chromium:
run the built site on port 4173, then run
`node scripts/qa/release-browser.cjs` and
`node scripts/qa/logo-browser.cjs`. Optional environment variables:
QA_URL, CHROMIUM_PATH, PLAYWRIGHT_MODULE and QA_OUTPUT (existing dir).
These are local QA commands, not requirements for the production build.
Real-device scroll feel, GPU frame pacing, and production release require
separate verification; no production deployment or direct email activation.

## Logo-to-contact invitation
Added a restrained “Let’s work together” anchor only during the logo
showcase; it uses the existing Contact navigation rather than creating a
new route or changing the animation. The 44px minimum target is keyboard
accessible, and disappears outside that sequence. 188 tests pass; build
succeeds. A real Chromium tap/keyboard activation at 390×844, 320×568,
768×1024, 1440×900 and 1350×722 reached #contact, with first, middle, and
last logo artwork unobstructed and zero overflow. Repeat with
`node scripts/qa/logo-contact.cjs`. No production deployment.

## Tools heading clearance
Reproduced under fixed 68px navigation: 390×664 heading overlaps by 12px;
320×568 by 16px; 844×390 by 20px, with the last landscape tool leaving
its sticky stage prematurely. Use shared navigation height plus 16px
minimum clearance, preserve the desktop title offset if larger, and
calculate tool scroll travel from the actual sticky stage height.
190 tests passed. Built successfully. Actual Chromium navigation to
Tools and first/middle/last tool scroll positions at 390×844, 390×664,
320×568, 768×1024, 1440×900, and 844×390 all passed: at least 15px
measured title clearance, right tool selected, no horizontal overflow.
Phone screenshots visually inspected. Repeat with
`node scripts/qa/tools-heading.cjs`. No changes to production.

## Logo invitation alignment
The Contact shortcut stays horizontally centered in the viewport, now
sharing the exact bottom centerline of the head color control. Both use
the same responsive safe-area offset and switch diameter; the 44px CTA
height is retained. This gives the logo/portrait art more space without
moving the artwork or color toggle. 191 tests and production build pass.
Five browser screen sizes (including 320×568) verified the row alignment
within one CSS pixel at first, middle and last logo, artwork clearance,
real tap/keyboard Contact landing and disappearance on exit. Phone
screenshots visually checked. Production remains untouched.

## Rounded project artwork
Match the logo portraits with subtle rounded project-card corners: 6px
desktop and 5px phone in the DOM fallback; UV-space aspect-correct alpha
rounding in the common 3D paper renderer. The shared purple outline
also follows a rounded path. No change to the paper mesh, flight,
gallery sequence, or original artwork. All 192 tests and production
bundle pass. Phone and desktop DOM browser checks pass; WebGL browser
check in progress at checkpoint. Production remains untouched.
