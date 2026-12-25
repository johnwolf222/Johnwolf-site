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
