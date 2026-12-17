// One indexed draw for the union of tiles touched by light from the sheets.
// Coordinates are CSS pixels from the upper left (PlaneGeometry row order).
export const COLS = 48, ROWS = 32;
export function createRayCoverage() {
  const mask = new Uint8Array(COLS * ROWS);
  let width, height, pad;
  function begin(w,h,strength) {
    width=w; height=h;
    // Each tap is at most half the shader's combined near + edge reach.
    // Reserve extra pixels for linear filtering, rounding and AA.
    pad=4 + .5 * Math.min(w,h) * strength * (.33 * .11 / .312 * .46 + .058);
    mask.fill(0);
  }
  function mark(left,top,right,bottom) {
    if (![left,top,right,bottom].every(Number.isFinite)) {mask.fill(1);return;}
    const x0=Math.max(0,Math.floor((left-pad)*COLS/width));
    const x1=Math.min(COLS,Math.ceil((right+pad)*COLS/width));
    if (x0>=x1) return;
    const y0=Math.max(0,Math.floor((top-pad)*ROWS/height));
    const y1=Math.min(ROWS,Math.ceil((bottom+pad)*ROWS/height));
    for(let y=y0;y<y1;y++) mask.fill(1,y*COLS+x0,y*COLS+x1);
  }
  function include(pose,size,wFactor,hFactor,openingSize,openingScale,focal) {
    const depth=focal-pose.z;
    // Across the bent sheet, (sin(phi),1-cos(phi))/bend has length
    // <= |across|. Multiplying its z by .72 only shortens that arc.
    const radius = size*(Math.hypot(.5*wFactor,.5*Math.max(1,hFactor))+
      .042*Math.abs(pose.flutter ?? 1));
    if (!(depth>radius+1 && focal>0 && size>=0)) {mask.fill(1);return;}
    const x=pose.x*focal/depth, y=pose.y*focal/depth;
    let dx=radius*(focal+Math.abs(x))/(depth-radius);
    let dy=radius*(focal+Math.abs(y))/(depth-radius);
    if (pose.wrap>.0001) {
      // The rim arc is parametrized by length. Its center projects to the
      // ordinary center and its depth is at least focal/.55. With positive
      // depths the mixed projection stays between the two endpoint projections.
      const r=openingSize*openingScale*Math.hypot(wFactor,hFactor)*.5;
      const near=focal/.55-r;
      if (!(near>1 && r>=0)) {mask.fill(1);return;}
      dx=Math.max(dx,r*(focal+Math.abs(x))/near+focal/depth);
      dy=Math.max(dy,r*(focal+Math.abs(y))/near+focal/depth);
    }
    mark(width/2+x-dx,height/2+y-dy,width/2+x+dx,height/2+y+dy);
  }
  // Adjacent occupied tiles on the same row use just two triangles.
  function write(indices) {
    let n=0, count=0;
    for(let y=0;y<ROWS;y++){
      let col=0;
      while(col<COLS) {
        if (!mask[y*COLS+col]) {col++;continue;}
        const first=col;
        while(col<COLS && mask[y*COLS+col]) col++;
        const a=y*(COLS+1)+first,b=a+COLS+1,d=a+col-first,c=d+COLS+1;
        indices[n++]=a;indices[n++]=b;indices[n++]=d;
        indices[n++]=b;indices[n++]=c;indices[n++]=d;
        count+=col-first;
      }
    }
    return {length:n,tiles:count};
  }
  return {begin,include,write};
}
