/** Pure, device-independent positions for the Tools' rotating half-wheel.
 * Right-hand half-wheel uses the leftmost point as its focal position.
 * Bottom half-wheel uses the topmost point as its focal position.
 */
export function wrapToolIndex(index, length) {
  if (!Number.isInteger(index) || !Number.isInteger(length) || length < 1) return 0;
  return ((index % length) + length) % length;
}
export function relativeToolOffset(index, selected, count) {
  if (!Number.isInteger(index) || !Number.isFinite(selected) ||
      !Number.isInteger(count) || count < 1) return 0;
  const forward = ((index-selected)%count+count)%count;
  return forward > count / 2 ? forward - count : forward;
}
export function toolWheelPose(index, active, count) {
  const offset = relativeToolOffset(index, active, count);
  const angle = offset * 0.48;
  const depth = Math.abs(offset);
  // A large circular horizon (radius 69% of the phone width). Only the
  // five front positions are exposed; the remaining tools wrap behind the clip.
  const mobileAngle = offset * 0.36;
  return {
    offset,
    sideX: (50 * (1 - Math.cos(angle))).toFixed(3) + '%',
    sideY: (50 * (1 + Math.sin(angle))).toFixed(3) + '%',
    bottomX: (50 * (1 + Math.sin(angle))).toFixed(3) + '%',
    bottomY: (50 * (1 - Math.cos(angle))).toFixed(3) + '%',
    mobileX: (50 + 69 * Math.sin(mobileAngle)).toFixed(3) + '%',
    mobileY: (69 * (1 - Math.cos(mobileAngle))).toFixed(3) + 'vw',
    mobileVisible: depth <= 2.3,
    mobileOpacity: depth > 2 ? 0 : depth === 2 ? .78 : 1,
    mobileScale: depth <= 1 ? 1.32 - .39 * depth : depth <= 2 ? .93 - .19*(depth-1) : .74,
    scale: depth <= 1 ? 1.32 - .36*depth : depth <= 2 ? .96-.14*(depth-1) : .82-.11*Math.min(1,depth-2),
    rotation: (-offset * 12) + 'deg',
    opacity: depth > 3 ? 0 : depth === 3 ? .38 : depth === 2 ? .72 : 1,
    visible: depth <= 3,
    z: 10 - depth,
  };
}
/** Positive distance means swiping left on phones or upward on desktop toward the next tool. */
export function toolStepsFromDrag(distance, stepPixels = 62) {
  if (!Number.isFinite(distance) || !Number.isFinite(stepPixels) ||
      stepPixels <= 0) return 0;
  return Math.sign(distance) * Math.min(4, Math.floor(Math.abs(distance) / stepPixels));
}