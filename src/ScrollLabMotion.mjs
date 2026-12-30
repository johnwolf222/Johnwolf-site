export const clamp01 = x => Math.max(0,Math.min(1,x));
export const sequenceFocus = (y,start,end,count) => clamp01((y-start)/Math.max(1,end-start))*Math.max(0,count-1);
export const sequenceY = (i,start,end,count) => start+(end-start)*clamp01(i/Math.max(1,count-1));
export const galleryRange = (top,extent,h) => [top+.1*h,Math.max(top+.1*h,top+extent-.62*h)];
// Signed, scroll-seekable choreography: incoming from below, departing
// upward behind the shared 3D head. No time-based animation or direction state.
const smooth = t => { t=clamp01(t); return t*t*(3-2*t); };
export function logoPose(focus,index){
  const d=focus-index;
  if(d>=1 || d<=-1) return {opacity:0,scale:.58,y:d>0?-116:24,filter:'none'};
  if(d>=0){
    const t=smooth((d-.12)/.88);
    return {opacity:1-smooth((d-.78)/.22),scale:1-.42*t,y:t===0?0:-116*t,filter:'none'};
  }
  const t=smooth((d+1)/.88);
  return {opacity:smooth((d+.82)/.70),scale:.82+.18*t,y:24*(1-t),filter:'none'};
}
// A distance-delayed outward displacement in screen pixels, tapering to
// zero at the edge of the local wave. The page background never animates.
export function localRippleGeometry(origin,center,radius){
  const dx=center.x-origin.x,dy=center.y-origin.y;
  const distance=Math.hypot(dx,dy);
  const unit=Math.max(1,distance);
  const strength=Math.pow(clamp01(1-distance/Math.max(1,radius)),.65);
  return {distance,delay:distance/920*1000,strength,ux:dx/unit,uy:dy/unit};
}

// Native vertical showcase runway; count is the final exit,
// not a new brand. Before the first stable pose, intro progress begins at -1.
export function logoShowcaseFocus(relative,count){
 return Math.max(-1,Math.min(count,(relative-.56)/2.23*count));
}
export function logoApplicationPose(focus,index,side){
 const d=focus-index;
 if(d>=1||d<=-1)return {x:side*86,opacity:0,scale:.92};
 const entering=d<0;
 const amount=entering?1-smooth((d+.82)/.66):smooth((d-.14)/.56);
 const opacity=entering?smooth((d+.80)/.45):1-smooth((d-.39)/.33);
 return {x:side*86*amount,opacity,scale:1-.08*amount};
}
// GSAP and the native scroll listener can report the same position in one
// frame. Render once for that position, while refresh/resize can repaint it.
export function createScrollSeekGate(){
 let previous=null;
 return (y,start,end,force=false)=>{
  const same=previous&&previous[0]===y&&previous[1]===start&&previous[2]===end;
  previous=[y,start,end];
  return force||!same;
 };
}

// Only the project runway may settle. Home and About remain native,
// scroll-seekable scenes; endpoints must not pull visitors back into Work.
export function gallerySettleTarget(y,start,end,count){
 if(!Number.isFinite(y)||end<=start||count<2||y<=start||y>=end)return null;
 const index=Math.round(sequenceFocus(y,start,end,count));
 const target=sequenceY(index,start,end,count);
 return Math.abs(target-y)<=1 ? null : target;
}
