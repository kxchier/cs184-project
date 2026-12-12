import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import {buildMesh,equilibrium,evaluate,evaluateCrease,measureCornerOpenings,sampleMarkers,makeReport,reportCSV,defaultMaterial,defaultSolver} from '../viewer/flexible.js';
import {validateFins,finFrame,finPoint,finOpening,finAngles,finHalfBase,halfTriangle,finsTopology} from '../viewer/fins.js';
const config=JSON.parse(readFileSync(new URL('../configs/fins.json',import.meta.url)));
const g=config.geometry,D=Math.PI/180;
const material={...defaultMaterial,...config.material_defaults};
const settings={...defaultSolver,...config.solver_settings};
const dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dist=(a,b)=>norm(sub(a,b));
const close=(a,b,tol=1e-12)=>assert.ok(dist(a,b)<=tol,`${a} vs ${b}`);
const point=(x,i)=>x.slice(3*i,3*i+3);
const pageNormals=angle=>{const h=angle*Math.PI/360;return [[Math.cos(h),0,Math.sin(h)],[-Math.cos(h),0,Math.sin(h)]];};
const angles=[0,15,30,60,90,120,150,170,180];
const savedUrl=new URL('../results/crease-resistance/fins-cr1/measurements.json',import.meta.url);
const polygonArea=pts=>Math.abs(pts.reduce((t,p,i)=>{const q=pts[(i+1)%pts.length];return t+p[0]*q[1]-q[0]*p[1];},0))/2;

test('fins configuration validates and rejects bad values',()=>{
 validateFins(config);
 assert.equal(config.default_opening_deg,180);assert.equal(config.crease_rest_opening_deg,180);
 const bad=geometry=>({...config,geometry:{...g,...geometry}});
 assert.throws(()=>validateFins(bad({half_base_m:0})),/half_base_m/);
 assert.throws(()=>validateFins(bad({glue_angle_deg:90})),/glue_angle_deg/);
 assert.throws(()=>validateFins(bad({ridge_angle_deg:25})),/ridge_angle_deg/);
 assert.throws(()=>validateFins(bad({ridge_angle_deg:155})),/ridge_angle_deg/);
 assert.throws(()=>validateFins(bad({band_m:0.02})),/no hole/);
 assert.throws(()=>validateFins(bad({fins:[]})),/fins/);
 assert.throws(()=>validateFins(bad({fins:[{y_m:0.01,height_m:0.05},{y_m:0,height_m:0.05}]})),/ordered/);
 assert.throws(()=>validateFins(bad({fins:[{y_m:0,height_m:-1}]})),/height_m/);
 assert.throws(()=>validateFins(bad({fins:[{y_m:0,height_m:0.05,half_base_m:0}]})),/fins\[0\]\.half_base_m/);
 assert.throws(()=>validateFins(bad({fins:[{y_m:0,height_m:0.05,glue_angle_deg:0}]})),/fins\[0\]\.glue_angle_deg/);
 assert.throws(()=>validateFins(bad({fins:[{y_m:0,height_m:0.05,glue_angle_deg:40,ridge_angle_deg:145}]})),/fins\[0\]\.ridge_angle_deg/);
 // Fins without their own angles use the geometry's.
 assert.deepEqual(finAngles(g,{y_m:0,height_m:0.05}),{phi:g.glue_angle_deg*D,gamma:g.ridge_angle_deg*D});
 assert.equal(finHalfBase(g,{y_m:0,height_m:0.05}),g.half_base_m);
 assert.throws(()=>validateFins({...config,crease_rest_opening_deg:0}),/crease_rest/);
 assert.throws(()=>validateFins({...config,frame:'other'}),/Unsupported/);
 assert.throws(()=>finFrame(config,181),/Opening angle/);
});

test('glue lines lie in their pages and the ridge keeps the paper angle at O',()=>{
 for(const fin of [{},...g.fins,{glue_angle_deg:45,ridge_angle_deg:80}]) {
  const {phi,gamma}=finAngles(g,fin);
  for(const angle of angles) {
   const {uL,uR,r,tL,tR}=finFrame(config,angle,fin),[nL,nR]=pageNormals(angle);
   for(const v of [uL,uR,r,tL,tR])assert.ok(Math.abs(norm(v)-1)<1e-15);
   assert.ok(Math.abs(dot(uL,nL))<1e-15&&Math.abs(dot(tL,nL))<1e-15);
   assert.ok(Math.abs(dot(uR,nR))<1e-15&&Math.abs(dot(tR,nR))<1e-15);
   assert.ok(Math.abs(dot(tL,uL))<1e-15&&Math.abs(dot(tR,uR))<1e-15);
   // Glue lines leave the spine at φ; the paper angle between glue line and ridge is γ.
   assert.ok(Math.abs(uL[1]-Math.cos(phi))<1e-15);
   assert.ok(Math.abs(dot(r,uL)-Math.cos(gamma))<1e-14&&Math.abs(dot(r,uR)-Math.cos(gamma))<1e-14);
   assert.ok(r[0]===0&&r[2]>=0);
  }
  // Closed: ridge flat at φ + γ from the spine.
  close(finFrame(config,0,fin).r,[0,Math.cos(phi+gamma),Math.sin(phi+gamma)],1e-15);
  for(let a=0;a<180;a+=5)assert.ok(finOpening(config,a+5,fin)>finOpening(config,a,fin));
 }
 // Default γ = 90°: the ridge stands vertical at 180° and the halves open to 2φ.
 close(finFrame(config,180).r,[0,0,1],1e-15);
 assert.ok(Math.abs(finOpening(config,180)-2*g.glue_angle_deg*D)<1e-12);
 assert.ok(Math.abs(finOpening(config,0))<1e-7);
});

test('the row fans out as in the reference: leaning, narrow, far-reaching fins first, upright, wider, shorter-based fins last',()=>{
 const lean=g.fins.map(fin=>{const r=finFrame(config,180,fin).r;return Math.atan2(-r[1],r[2])/D;});
 const open=g.fins.map(fin=>finOpening(config,180,fin)/D);
 // Reach: how far each glued half-base runs across its page from the spine point.
 const reach=g.fins.map(fin=>{const m=buildMesh({...config,geometry:{...g,fins:[fin]}},180,2,'fins'),B=point(m.reference,m.attachment_edges[0].at(-1));return dist(B,[0,fin.y_m,0]);});
 for(let i=1;i<g.fins.length;i++){assert.ok(lean[i]<lean[i-1]);assert.ok(open[i]>open[i-1]);assert.ok(reach[i]<reach[i-1]);}
 g.fins.forEach((fin,i)=>assert.ok(Math.abs(reach[i]-finHalfBase(g,fin))<1e-15));
 assert.ok(reach[0]>=2*reach.at(-1)-1e-15);
 assert.ok(lean[0]>30&&lean.at(-1)>=0&&lean.at(-1)<5,`${lean}`);
 // At 180° every ridge leans back toward −y, by γ − 90° tilted by the glue angle.
 g.fins.forEach((fin,i)=>{const {phi,gamma}=finAngles(g,fin);assert.ok(Math.abs(Math.sin(lean[i]*D)+Math.cos(gamma)/Math.cos(phi))<1e-12);});
});

test('fins stay inside the book, fold flat when closed and fit on the viewer pages at every angle',()=>{
 for(const angle of angles) {
  const m=buildMesh(config,angle,2,'fins'),[nL,nR]=pageNormals(angle);
  for(let i=0;i<m.reference.length/3;i++) {
   const X=point(m.reference,i);
   assert.ok(dot(X,nL)>=-1e-15&&dot(X,nR)>=-1e-15,`${angle} ${i}`);
   if(angle===0)assert.ok(Math.abs(X[0])<1e-15);
   // Viewer pages: 0.13 m from the spine, y from −0.035 to 0.145 m.
   assert.ok(Math.hypot(X[0],X[2])<0.13&&X[1]>-0.035&&X[1]<0.145,`${angle}° ${X}`);
  }
 }
});

const segmentHits=(p,q,[a,b,c])=>{
 const n=cross(sub(b,a),sub(c,a)),dp=dot(sub(p,a),n),dq=dot(sub(q,a),n);
 if(dp*dq>=0)return false;
 const x=p.map((v,k)=>v+(q[k]-v)*dp/(dp-dq));
 return [[a,b],[b,c],[c,a]].every(([u,v])=>dot(cross(sub(v,u),sub(x,u)),n)>0);
};
// Pairs of fins whose paper crosses at a book angle (tabs excluded: they lie
// flat on the pages, stacked).
const crossings=(cfg,angle)=>{
 const m=buildMesh(cfg,angle,2,'fins'),P=i=>point(m.reference,i),paper=m.triangles.filter(t=>t.panel!==2),found=[];
 const N=cfg.geometry.fins.length;
 for(let f=0;f<N;f++)for(let h=f+1;h<N;h++) {
  const A=paper.filter(t=>t.box===f),B=paper.filter(t=>t.box===h);
  const hit=[[A,B],[B,A]].some(([S,T])=>S.some(s=>[0,1,2].some(k=>T.some(t=>segmentHits(P(s.ids[k]),P(s.ids[(k+1)%3]),t.ids.map(P))))));
  if(hit)found.push([f+1,h+1]);
 }
 return found;
};

test('fins never pass through one another while the book opens',()=>{
 for(let angle=5;angle<=180;angle+=5)assert.deepEqual(crossings(config,angle),[],`${angle}°`);
 // Control: a narrow fin right behind a wide, leaning one does cross.
 const clash={...config,geometry:{...g,fins:[{y_m:0,height_m:0.08,glue_angle_deg:15,ridge_angle_deg:90},{y_m:0.004,height_m:0.08,glue_angle_deg:50,ridge_angle_deg:125}]}};
 validateFins(clash);
 assert.deepEqual(crossings(clash,120),[[1,2]]);
});

test('fin mesh: counts, welded ridge, pins, isometric folding',()=>{
 for(const n of [2,4]) {
  const m=buildMesh(config,90,n,'fins'),N=g.fins.length;
  assert.equal(m.triangles.length,N*(12*n*n+4*n));
  assert.equal(m.pins.length,N*4*(n+1)-N);  // the two hinges share O
  assert.equal(m.creases.length,N*3*n);
  const paperArea=g.fins.reduce((t,fin)=>{const {outer,inner}=halfTriangle(g,fin);return t+2*(polygonArea(outer)-polygonArea(inner));},0);
  assert.ok(Math.abs(m.areas.reduce((a,b)=>a+b,0)-(paperArea+2*g.glue_tab_m*g.fins.reduce((t,fin)=>t+finHalfBase(g,fin),0)))<1e-15);
  const edges=new Map();
  for(const {ids,panel} of m.triangles)for(let i=0;i<3;i++) {
   const key=[ids[i],ids[(i+1)%3]].sort((a,b)=>a-b).join(',');
   if(!edges.has(key))edges.set(key,[]);edges.get(key).push(panel);
  }
  assert.ok([...edges.values()].every(e=>e.length<=2));
  // Ridge segments join a left half (panel 0) and a right half (panel 1).
  for(const ridge of m.corner_edges)for(let i=0;i<n;i++)
   assert.deepEqual(edges.get([ridge[i],ridge[i+1]].sort((a,b)=>a-b).join(',')).sort(),[0,1]);
  const folds=new Set(m.creases.map(c=>c.ids.slice(0,2).sort((a,b)=>a-b).join(',')));
  assert.ok(!m.bends.some(b=>folds.has(b.ids.slice(0,2).sort((x,y)=>x-y).join(','))));
  for(const angle of [0,60,120,180]) {
   const other=buildMesh(config,angle,n,'fins');
   for(const key of edges.keys()) {
    const [a,b]=key.split(',').map(Number);
    assert.ok(Math.abs(dist(point(other.reference,a),point(other.reference,b))-dist(point(m.reference,a),point(m.reference,b)))<1e-15);
   }
  }
  const [nL,nR]=pageNormals(90);
  m.attachment_edges.forEach((ids,k)=>[...ids,...m.tab_edges[k]].forEach(id=>{
   const fin=g.fins[k>>1];
   assert.ok(m.pins.includes(id));
   assert.ok(Math.abs(dot(sub(point(m.reference,id),[0,fin.y_m,0]),k%2?nR:nL))<1e-15);
  }));
 }
 assert.throws(()=>finsTopology(config,90,1),/resolution/);
});

test('rigid fin markers and ridge openings follow the V-fold',()=>{
 for(const angle of [30,90,150,180]) {
  const m=buildMesh(config,angle,2,'fins'),p=sampleMarkers(m,m.reference);
  close(p.spine_origin,[0,0,0]);
  g.fins.forEach((fin,i)=>{
   const {r}=finFrame(config,angle,fin);
   close(p[`fin${i+1}_apex`],[0,fin.y_m+fin.height_m*r[1],fin.height_m*r[2]],1e-15);
   close(finPoint(config,angle,fin,0,fin.height_m),p[`fin${i+1}_apex`],1e-15);
  });
  assert.ok(measureCornerOpenings(m,m.reference).every((a,i)=>Math.abs(a-finOpening(config,angle,g.fins[i]))<1e-9));
 }
 // A fin with the default γ = 90° stands straight above its spine point at 180°.
 const upright={...config,geometry:{...g,fins:[{y_m:0.05,height_m:0.08}]}},m=buildMesh(upright,180,2,'fins');
 close(sampleMarkers(m,m.reference).fin1_apex,[0,0.05,0.08],1e-15);
});

test('flexible fins: zero gravity rests, gravity converges with small sag, exports carry fin data',()=>{
 const m=buildMesh(config,90,2,'fins');
 // Rest is force-free up to round-off (~1e-12 N with D = 0.0005 N·m on these short band edges).
 assert.ok(evaluate(m,m.reference,material,[0,0,0]).gradient.every(v=>Math.abs(v)<1e-11));
 const r=equilibrium(m,material,settings);
 assert.ok(r.converged);
 for(const id of m.pins)assert.deepEqual(point(r.positions,id),point(m.reference,id));
 const before=sampleMarkers(m,m.reference),after=sampleMarkers(m,r.positions);
 g.fins.forEach((_,i)=>{
  const key=`fin${i+1}_apex`;
  assert.ok(after[key][2]<before[key][2]);
  assert.ok(dist(after[key],before[key])<0.002);
 });
 const report=makeReport(config,90,m,material,settings,r,0);
 assert.equal(report.geometry_type,'fins');assert.equal(report.mounting,'hollow_fins');
 assert.equal(report.wing_opening_angle_deg,null);
 assert.equal(report.landmarks.length,g.fins.length+1);
 assert.equal(reportCSV([report]).trim().split('\n').length,g.fins.length+2);
});

test('fin crease springs rest at 180° and restore toward it',()=>{
 const k=3e-4;
 const open=buildMesh(config,180,2,'fins');
 assert.equal(evaluateCrease(open,open.reference,k).energy,0);
 for(const angle of [60,120]) {
  const m=buildMesh(config,angle,2,'fins'),spring=evaluateCrease(m,m.reference,k);
  assert.ok(spring.energy>0);
  assert.ok(spring.hinges.every(h=>h.torque_N_m*h.displacement_rad<=0));
 }
});

test('fins n=2 OFF and ON pairs reproduce the saved crease measurements',{skip:!existsSync(savedUrl)},()=>{
 const saved=JSON.parse(readFileSync(savedUrl)),k=3e-4;
 // The saved records must describe this geometry.
 assert.deepEqual(saved.configuration.geometry,g);
 // Tolerances allow for floating-point differences between machines.
 for(const angle of [60,90,120]) {
  const m=buildMesh(config,angle,2,'fins');
  for(const stiffness of [0,k]) {
   const expected=saved.records.find(r=>r.subdivisions_per_edge===2&&r.book_opening_deg===angle&&r.crease_stiffness_N_rad2===stiffness);
   const mat={...material,crease_stiffness_N_rad2:stiffness},r=equilibrium(m,mat,{...settings,preconditioner:'none'}); // saved records: unpreconditioned solver
   assert.ok(r.converged);
   assert.ok(Math.abs(evaluateCrease(m,r.positions,stiffness).energy-expected.crease_energy_J)<1e-9);
   measureCornerOpenings(m,r.positions).forEach((a,f)=>
     assert.ok(Math.abs(a/D-expected[`fin${f+1}_ridge_opening_deg`])<1e-3,`${angle} ${stiffness} fin ${f+1}`));
  }
 }
});
