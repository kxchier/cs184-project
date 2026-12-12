// Generates fold_schedule for configs/bird.json. See docs/bird.md.
//
// The bird's strip has two free motions at each opening: the link's tip δ and
// the X-square's fold φ. On the real card they are set by paper stiffness and
// page contact; here they are fitted to the wing sweep in the reference photos.
// The sweep is the wing's turn toward the tail, seen from above, relative to
// fully open. Measured perpendicular to the bird's body in references/bird:
//   open 1 (book about 100°): about 20° · open 2 (about 130°): about 10°
//   open 3 (about 180°): about 0°
// fitted by sweep(θ) = 90°·(1 − θ/180°)^1.8 (closed, the wings lie along the
// strip: 90°).
//
// From 180° down to 0° in 0.5° steps, each step picks the (δ, φ) near the last
// one that best matches the sweep, subject to every part staying at least
// MARGIN·sin(min(θ, 60°)) off both pages and under the bird's plane. At 0° the
// strip folds flat (δ = 90°, φ = 0°).
// Usage: node experiments/bird-schedule.mjs [--write]
// Prints the table; --write stores it in configs/bird.json.
import {readFileSync,writeFileSync} from 'node:fs';
import {birdPoseFrom,birdWingPoint,birdLayout} from '../viewer/bird.js';

const url=new URL('../configs/bird.json',import.meta.url),config=JSON.parse(readFileSync(url));
const g=config.geometry,D=Math.PI/180,{s}=birdLayout(g),MARGIN=3e-4,STEP=0.5,KNOT=2.5,SMOOTH=0.3;
const target=angle=>90*Math.pow(1-angle/180,1.8);
const tip=g.wing_outline[g.wing_tip_index],root=[s/2,s];
const beak=g.head_outline.at(-1)[0];

// Plan-view angle of the wing axis (root-edge midpoint to tip), toward the tail.
const sweepOf=p=>{const r=birdWingPoint(p,root),t=birdWingPoint(p,tip);return Math.atan2(r[0]-t[0],t[1]-r[1])/D;};
const flat=sweepOf(birdPoseFrom(config,180,0,Math.PI));

// Smallest distance of the strip folds, the beak and the wing outline from
// either page, and of the square and wings from the bird's plane.
function clearance(p,angle) {
  const t=angle*D,top=[Math.sin(t),-Math.cos(t)],page=([x,z])=>Math.min(z,x*top[0]+z*top[1]);
  const wing=[...g.wing_outline,root].map(pt=>{const w=birdWingPoint(p,pt);return [w[0],w[2]];});
  const head=[p.A[0]+beak*p.body[0],p.A[1]+beak*p.body[1]],normal=[-p.body[1],p.body[0]];
  const tuck=[p.M[0]+s*p.m[0],p.M[1]+s*p.m[2]];
  const under=pt=>-((pt[0]-p.A[0])*normal[0]+(pt[1]-p.A[1])*normal[1]);
  return Math.min(...[p.F2,p.F3,p.M,head,tuck,...wing].map(page),...[p.M,p.F3,tuck,...wing].map(under));
}

let state={delta:0,phi:Math.PI,F2:birdPoseFrom(config,180,0,Math.PI).F2};
const rows=[[180,0,180]];let worst=0;
for(let angle=180-STEP;angle>-1e-9;angle-=STEP) {
  angle=Math.max(0,Math.round(angle*1e6)/1e6);
  let best=null,{delta,phi}=state;
  for(const r of [0.02,0.005,0.001,0.0002,0.00004]) {
    for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++) {
      const dl=Math.min(Math.PI/2,Math.max(0,delta+i*r)),ph=Math.min(Math.PI,Math.max(0,phi+j*r));
      let p;try{p=birdPoseFrom(config,angle,dl,ph);}catch{continue;}
      if(Math.hypot(p.F2[0]-state.F2[0],p.F2[1]-state.F2[1])>0.002)continue;
      const margin=MARGIN*Math.sin(Math.min(angle,60)*D),gap=clearance(p,angle);
      const e=(angle>0?(sweepOf(p)-flat-target(angle))**2:0)+SMOOTH*(((dl-state.delta)/D)**2+((ph-state.phi)/D)**2)
        +1e12*Math.max(0,margin-gap)**2+(angle===0?1e6*((Math.PI/2-dl)**2+ph**2):0);
      if(!best||e<best.e)best={e,delta:dl,phi:ph,F2:p.F2,p,gap,sweep:sweepOf(p)-flat};
    }
    if(best)({delta,phi}=best);
  }
  if(!best)throw Error(`No pose at ${angle}°`);
  state=best;
  if(angle>0)worst=Math.max(worst,Math.abs(best.sweep-target(angle)));
  if(Math.abs(angle/KNOT-Math.round(angle/KNOT))<1e-9)rows.push([angle,+(best.delta/D).toFixed(4),+(best.phi/D).toFixed(4)]);
  if(angle%10===0)console.log(`${angle}°  δ ${(best.delta/D).toFixed(2)}°  φ ${(best.phi/D).toFixed(2)}°  sweep ${best.sweep.toFixed(2)}° (target ${target(angle).toFixed(2)}°)  clearance ${(best.gap*1000).toFixed(3)} mm`);
}
rows.reverse();
rows[0]=[0,90,0];
console.log(`largest sweep error ${worst.toFixed(2)}°, ${rows.length} knots`);
if(process.argv.includes('--write')) {
  config.fold_schedule=rows;
  // Arrays of numbers go on one line, as in the hand-written config.
  const text=JSON.stringify(config,null,2).replace(/\[[\s\d.,eE+-]+\]/g,m=>`[${m.slice(1,-1).split(',').map(v=>v.trim()).join(', ')}]`);
  writeFileSync(url,text+'\n');
}
