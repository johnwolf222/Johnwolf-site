/**
 * Prepare the existing, approved story material without inventing copy.
 * NURUSH's closing beats remain intact. Where a study has no separate
 * closing, move its own final introductory sentence to the end.
 */
export function caseStudyStory(study) {
  const intro = String(study.intro || '').trim();
  const beats = (study.beats || []).filter(Boolean);
  if (beats.length > 2) {
    return { opening: intro, afterMedia: beats.slice(0, -1),
      closing: [beats[beats.length - 1]] };
  }
  if (beats.length) return { opening: intro, afterMedia: [], closing: beats };

  const endings = [...intro.matchAll(/[.!?](?:["'”’])?\s+(?=[A-Z])/g)];
  const last = endings[endings.length - 1];
  const cut = last ? last.index + last[0].length : -1;
  if (cut > 55 && intro.length - cut > 24) {
    return { opening: intro.slice(0, cut).trim(), afterMedia: [],
      closing: [intro.slice(cut).trim()] };
  }
  return { opening: intro, afterMedia: [], closing: [] };
}

/** Touch swipes change stories; vertical reading and slow drags stay native. */
export function caseStudySwipeDirection(start, end, elapsedMs) {
  if (!start || !end || !Number.isFinite(elapsedMs) ||
      elapsedMs < 0 || elapsedMs > 1000) return 0;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) ||
      Math.abs(dx) < Math.max(72, Math.abs(dy) * 1.5)) return 0;
  return dx < 0 ? 1 : -1;
}
