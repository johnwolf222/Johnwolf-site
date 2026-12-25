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
