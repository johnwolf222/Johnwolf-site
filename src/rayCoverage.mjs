// One indexed draw for the union of tiles touched by light from the sheets.
// Coordinates are CSS pixels from the upper left (PlaneGeometry row order).
export const COLS = 48, ROWS = 32;
export function createRayCoverage() {
  const mask = new Uint8Array(COLS * ROWS);
  let width, height, pad;
  function begin(w,h,strength) {
    width=w; height=h;
    // RAYS_FRAGMENT: the rim peaks at .05353 of the short side. Edge
    // rays start only at radius >= .40, where the decreasing Gaussian
    // contributes < .00005 in addition to the .058 edge maximum.
    // Each tap travels at most half the reach. Keep 4 CSS px for AA,
    // linear filtering and rounding, and round the bound up to .060.
    pad=4 + .5 * Math.min(w,h) * strength * .060;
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
  function include(pose,size,wFactor,hFactor,openingSize,openingScale,focal,matrix) {
    const depth=focal-pose.z;
    // Across the bent sheet, (sin(phi),1-cos(phi))/bend has length
    // <= |across|. Multiplying its z by .72 only shortens that arc.
    const radius = size*(Math.hypot(.5*wFactor,.5*Math.max(1,hFactor))+
      .042*Math.abs(pose.flutter ?? 1));
    if (!(depth>radius+1 && focal>0 && size>=0)) {mask.fill(1);return;}
    const x=pose.x*focal/depth, y=pose.y*focal/depth;
    let dx=radius*(focal+Math.abs(x))/(depth-radius);
    let dy=radius*(focal+Math.abs(y))/(depth-radius);
    let left=x-dx,right=x+dx,top=y-dy,bottom=y+dy;
    if (matrix) {
      // Bound the bent sheet in local space, then project its eight box
      // corners. The model matrix already includes size, aspect and rotation.
      // |sin(a)| <= |a| and 1-cos(a) <= a²/2, with |across| <= .5.
      const bend=Math.max(.0001,pose.curl*2.12+(pose.wrap??0)*2);
      const ripple=.042*Math.abs(pose.flutter??1);
      const high=.72*Math.min(.5,bend/8)+ripple;
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      for(let k=0;k<8;k++){
        const u=(k&1) ? .5 : -.5, v=(k&2) ? .5 : -.5, z=(k&4)?high:-ripple;
        const denom=depth-matrix[2]*u-matrix[6]*v-matrix[10]*z;
        if(!(denom>1)){mask.fill(1);return;}
        const sx=(pose.x+matrix[0]*u+matrix[4]*v+matrix[8]*z)*focal/denom;
        const sy=(pose.y-matrix[1]*u-matrix[5]*v-matrix[9]*z)*focal/denom;
        x0=Math.min(x0,sx); x1=Math.max(x1,sx);
        y0=Math.min(y0,sy); y1=Math.max(y1,sy);
      }
      left=Math.max(left,x0);right=Math.min(right,x1);
      top=Math.max(top,y0);bottom=Math.min(bottom,y1);
    }
    if (pose.wrap>.0001) {
      // The rim arc is parametrized by length. Its center projects to the
      // ordinary center and its depth is at least focal/.55. With positive
      // depths the mixed projection stays between the two endpoint projections.
      const r=openingSize*openingScale*Math.hypot(wFactor,hFactor)*.5;
      const near=focal/.55-r;
      if (!(near>1 && r>=0)) {mask.fill(1);return;}
      dx=r*(focal+Math.abs(x))/near+focal/depth;
      dy=r*(focal+Math.abs(y))/near+focal/depth;
      left=Math.min(left,x-dx);right=Math.max(right,x+dx);
      top=Math.min(top,y-dy);bottom=Math.max(bottom,y+dy);
    }
    mark(width/2+left,height/2+top,width/2+right,height/2+bottom);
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
