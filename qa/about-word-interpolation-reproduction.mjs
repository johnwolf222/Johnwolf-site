// Standalone diagnostic: node qa/about-word-interpolation-reproduction.mjs
// Production baseline e74eaf29f405317dce39296aa380e6e936f74e6a.
// Synthetic measured widths, not a claim of physical-device or glyph collision.
// Uses the real placement algorithm and mirrors the existing place() snap rule.
import assert from 'node:assert/strict';
import {layoutBilateralStory} from '../src/about/bilateral-story-flow.js';

const lineHeight=32, width=350;
const tokens=[43,22,61,30,70,17,49,24,52,36,64,21,57,45,29,68,25,40].map((width,id)=>({
 id,width,spaceWidth:5,firstWidth:Math.floor(width/2),lastWidth:Math.ceil(width/2)
}));
const head=y=>({left:125,right:225,top:y-40,bottom:y+40});
const old=layoutBilateralStory([tokens],width,head(66),lineHeight).placements;
const next=layoutBilateralStory([tokens],width,head(62),lineHeight).placements;
const key=p=>p.token.id+':'+p.part;
const previous=new Map(old.map(p=>[key(p),p]));
const snap=(p,o)=>!o||Math.abs(p.y-o.y)>lineHeight*.8||Math.abs(p.x-o.x)>26;
const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,lineHeight-Math.abs(a.y-b.y));
const display=(p,t)=>{
 const o=previous.get(key(p));
 return snap(p,o)?p:{...p,x:o.x+(p.x-o.x)*t,y:o.y+(p.y-o.y)*t};
};
const a=next.find(p=>key(p)==='15:whole');
const b=next.find(p=>key(p)==='16:whole');
assert.ok(a&&b);
assert.equal(overlap(a,b),0,'Final allocated boxes must be disjoint');
assert.equal(snap(a,previous.get(key(a))),true,'Newly visible whole word snaps');
assert.equal(snap(b,previous.get(key(b))),false,'Neighbor moves over 180ms');
const mixed=overlap(display(a,0),display(b,0));
assert.ok(mixed>Math.min(a.width,b.width)*lineHeight*.12,'Mixed policies allow intermediate collision');
assert.equal(overlap(display(a,1),display(b,1)),0);
assert.equal(overlap(a,b),0,'Atomic placement control has zero pair intersection');
console.log(JSON.stringify({case:'mixed-snap-and-interpolate',baseline:'e74eaf2',oldHeadCenter:66,newHeadCenter:62,wordA:key(a),wordB:key(b),targetIntersection:overlap(a,b),modeledIntermediateIntersection:mixed,atomicControlIntersection:overlap(a,b),scope:'synthetic geometry only'},null,2));
