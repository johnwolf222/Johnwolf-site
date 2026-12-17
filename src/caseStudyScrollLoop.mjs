/**
 * Preserve a safe, continuous strip of the three repeated case-study cycles.
 * Native momentum can skip more than one copy in a single scroll event, so
 * one +/- height adjustment is not sufficient to stay away from blank edges.
 *
 * Every copy contains the same artwork in the same order. The canonical
 * scroll band is the middle copy [one cycle, two cycles), so the visible
 * interactive media stays in the single keyboard-accessible copy.
 */
export function wrapCaseStudyScrollTop(top, cycleHeight) {
  if (!Number.isFinite(top) || !Number.isFinite(cycleHeight) || cycleHeight <= 80)
    return top;
  const lower = cycleHeight;
  const upper = cycleHeight * 2;
  if (top >= lower && top < upper) return top;
  return lower + (((top - lower) % cycleHeight) + cycleHeight) % cycleHeight;
}
