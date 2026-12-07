// Use the same reading layout for touch tablets in both orientations.
export const TABLET_STORY_QUERY='(min-width: 701px) and (max-width: 1366px) and (any-pointer: coarse)';
export const isTabletStory=()=>typeof window!=='undefined'&&window.matchMedia(TABLET_STORY_QUERY).matches;
