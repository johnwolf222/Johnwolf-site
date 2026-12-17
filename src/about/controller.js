/** Original motion controller, isolated from Three.js for deterministic tests. */
export const SETTINGS={yawMax:.69,pitchMax:.66,follow:7.6,translateFollow:6.7,
 floatAmplitude:.025,floatSpeed:1.5,boredAfter:30,hitCooldown:1.04,impact:.16,
 returnEnd:.60,shakeStart:.64,recover:.99,blinkDuration:.16,blinkMin:3,blinkJitter:2};
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
// Normalize against the actual *onscreen head center*, which may move from
// top-center in Projects to left-center in the About tools viewport.
// Mapping relative to the browser's middle caused both lagging and asymmetry.
export function pointerRelativeToHead(clientX,clientY,centerX,centerY,viewportWidth,viewportHeight){
 const radiusX=Math.max(165,viewportWidth*.48);
 const radiusY=Math.max(145,viewportHeight*.45);
 return {x:clamp((clientX-centerX)/radiusX,-1,1),
  y:clamp((centerY-clientY)/radiusY,-1,1)};
}
export class HeadController{
 constructor(random=Math.random){
  this.random=random;this.time=0;this.lastActivity=0;this.pointer={x:0,y:0};
  this.yaw=0;this.pitch=0;this.roll=0;this.trackX=0;this.trackY=0;
   this.blinkAt=SETTINGS.blinkMin+SETTINGS.blinkJitter*random();
  this.blinkStart=-10;this.hitStart=-100;this.hitCount=0;this.sign=1;this.hitSide=0;
 }
 movePointer(x,y){this.pointer.x=clamp(x,-1,1);this.pointer.y=clamp(y,-1,1);this.interact()}
 interact(){this.lastActivity=this.time}
 hit(side=0){if(this.time-this.hitStart<SETTINGS.hitCooldown)return false;
  this.hitStart=this.time;this.hitCount++;
  // A hit on the viewer's left sends the head backward and toward the right.
  // Side is measured in screen coordinates, independent of model orientation.
  this.hitSide=side<0?-1:side>0?1:0;
  this.sign=this.hitSide||((this.hitCount%2)?-1:1);
  this.blinkStart=this.time;this.interact();return true}
 // Keep the existing 50 ms simulation limit without discarding the
 // remaining elapsed time on slow frames. Render only the final pose.
 advance(elapsed){
  let remaining=Number.isFinite(elapsed)?clamp(elapsed,0,5):0;
  while(remaining>.05){
   this.update(.05);
   remaining-=.05;
  }
  return this.update(remaining);
 }
 update(dt){
  dt=clamp(dt,0,.05);this.time+=dt;const s=SETTINGS;
  const bored=this.time-this.lastActivity>s.boredAfter;
  const sinceHit=this.time-this.hitStart;
  if(this.time>=this.blinkAt&&sinceHit>s.recover){
   this.blinkStart=this.time;this.blinkAt=this.time+s.blinkMin+s.blinkJitter*this.random()}
  const sinceBlink=this.time-this.blinkStart;
  let blink=sinceBlink>=0&&sinceBlink<s.blinkDuration?Math.sin(Math.PI*sinceBlink/s.blinkDuration):0;
  let lean=0,shake=0,impact=0,state=bored?'bored':'tracking';
  if(sinceHit>=0&&sinceHit<s.impact){
   state='impact';const p=sinceHit/s.impact;
   // Reach the text at the deepest point of the backward recoil.
   // A quick, ease-out flinch retreats immediately without snapping at the end.
    lean=1-Math.pow(1-p,3);impact=Math.sin(Math.PI*p)*this.sign;
   blink=Math.max(blink,Math.sin(Math.PI*clamp(p*1.15,0,1)));
  }else if(sinceHit>=s.impact&&sinceHit<s.returnEnd){
   state='return';const p=(sinceHit-s.impact)/(s.returnEnd-s.impact);
    // Give the forward recovery room to breathe after the quick recoil.
   lean=.5+.5*Math.cos(Math.PI*p);
  }else if(sinceHit>=s.returnEnd&&sinceHit<s.shakeStart){
   state='settle'; // regain full size and position before shaking
  }else if(sinceHit>=s.shakeStart&&sinceHit<s.recover){
   state='shake';
   const p=(sinceHit-s.shakeStart)/(s.recover-s.shakeStart);
   // Uneven, intentional shake-off instead of a repeating bobblehead sine.
   const keys=[[0,0],[.15,.43],[.33,-.49],[.53,.27],[.75,-.10],[1,0]];
   for(let i=1;i<keys.length;i++)if(p<=keys[i][0]){
    const [a,v]=keys[i-1],[b,w]=keys[i];
    shake=v+(w-v)*smooth((p-a)/(b-a));break;
   }
  }
  const tracking=state==='tracking';
  this.yaw=damp(this.yaw,tracking?this.pointer.x*s.yawMax*.96:0,s.follow,dt);
  // Downward gaze was over-rotating and physically lowering the head too
  // far. Soften only the negative-pointer-Y side. Looking up, following
  // sideways, blinking, and click recoil retain their approved ranges.
  const downward=this.pointer.y<0;
  const pitchTarget=tracking?-this.pointer.y*s.pitchMax*.92*
   (downward?.74:1):0;
  this.pitch=damp(this.pitch,pitchTarget,s.follow,dt);
  this.trackX=damp(this.trackX,tracking?this.pointer.x*.105:0,s.translateFollow,dt);
  const verticalTarget=tracking?this.pointer.y*(downward?.075:.10):0;
  this.trackY=damp(this.trackY,verticalTarget,s.translateFollow,dt);
  // A gentle secondary head tilt keeps the gaze from feeling rigidly
  // attached to the pointer; the main yaw and pitch remain accurate.
  const easyRoll=bored?-.09:(-this.pointer.x*.032+
    this.pointer.y*.012+Math.sin(this.time*.68)*.012);
  this.roll=damp(this.roll,easyRoll,4.6,dt);
  return {state,bored,contact:sinceHit>=s.impact&&sinceHit<s.returnEnd,blink:clamp(blink,0,1),lean,scale:1-lean*.085,
   vertical:this.trackY+Math.sin(this.time*s.floatSpeed)*s.floatAmplitude*(bored?.25:1)-lean*.055,
   horizontal:this.trackX+lean*(-this.sign)*.055,
   yaw:this.yaw+lean*this.sign*.16+impact*.022+shake*.075,
   pitch:this.pitch-lean*.31+shake*.018,
   roll:this.roll-lean*this.sign*.085+impact*.012+shake*.045,
   depth:-lean*.36};
 }
}