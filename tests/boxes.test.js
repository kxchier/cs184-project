import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {buildMesh,equilibrium,evaluate,evaluateCrease,measureCornerOpenings,measureTipDihedral,sampleMarkers,makeReport,reportCSV,defaultMaterial,defaultSolver} from '../viewer/flexible.js';
import {validateBoxes,solveBoxes,pageDirections} from '../viewer/boxes.js';
const config=JSON.parse(readFileSync(new URL('../configs/boxes.json',import.meta.url)));
const boxes=config.geometry.boxes;
const dist=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
const close=(a,b,tol=1e-12)=>assert.ok(dist(a,b)<=tol,`${a} vs ${b}`);
const dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
const add=(...vs)=>vs.reduce((s,v)=>s.map((x,k)=>x+v[k]));
const scale=(v,c)=>v.map(x=>x*c);
const tab=config.geometry.glue_tab_m;
const saved=JSON.parse(readFileSync(new URL('../results/crease-resistance/boxes-cr1/measurements.json',import.meta.url)));
const k=3e-4;

test('box configuration has three boxes with distinct widths and heights',()=>{
 validateBoxes(config);
 assert.equal(boxes.length,3);
 assert.equal(new Set(boxes.map(b=>b.width_m)).size,3);
 assert.equal(new Set(boxes.map(b=>b.height_m)).size,3);
 assert.throws(()=>validateBoxes({...config,geometry:{...config.geometry,boxes:[boxes[1],boxes[0]]}}),/ordered/);
 assert.throws(()=>validateBoxes({...config,geometry:{...config.geometry,boxes:[{...boxes[0],height_m:0}]}}),/height_m/);
});

test('both pages follow the book angle and the boxes are rectangular only at 90°',()=>{
 for(const angle of [0,30,60,90,120,150,180]) {
  const [back,floor]=pageDirections(angle);
  // Mirror-symmetric pages, matching the V-fold and butterfly frame.
  close(back,[-floor[0],0,floor[2]]);
  assert.ok(Math.abs(Math.atan2(Math.abs(back[2]*floor[0]-back[0]*floor[2]),dot(back,floor))*180/Math.PI-angle)<1e-9);
  solveBoxes(config,angle).forEach(({back_attachment:A,floor_attachment:B,corner:P},i)=>{
   const {height_m:H,depth_m:D}=boxes[i];
   close(A,scale(back,H));close(B,scale(floor,D));
   assert.ok(Math.abs(dist(A,P)-D)<1e-12);assert.ok(Math.abs(dist(B,P)-H)<1e-12);
   // The corner fold opens to the book angle: square box at 90°.
   const u=A.map((v,k)=>v-P[k]),v=B.map((x,k)=>x-P[k]);
   const opening=Math.atan2(Math.abs(u[2]*v[0]-u[0]*v[2]),dot(u,v))*180/Math.PI;
   assert.ok(Math.abs(opening-angle)<1e-6);
   if(angle===180) assert.ok(Math.abs(P[2])<1e-12);
   if(angle===0) assert.ok(Math.abs(P[0])<1e-12);
  });
 }
});

test('box mesh pins page attachments, shares corner folds, and omits bending across folds',()=>{
 for(const n of [2,4,8]) {
  const m=buildMesh(config,90,n,'boxes'),edges=new Map();
  assert.equal(m.triangles.length,boxes.length*2*(2*n*n+2*n));
  assert.equal(m.areas.length,boxes.length*(2*(n+1)*(n+1)-(n+1)+2*(n+1)));
  assert.equal(m.pins.length,boxes.length*4*(n+1));
  // Tabs lie flat on their pages and are fully pinned.
  const [back,floor]=pageDirections(90);
  m.tab_edges.forEach((ids,k)=>{
   const page=k%2===0?back:floor,normal=[page[2],0,-page[0]];
   for(const id of ids){assert.ok(m.pins.includes(id));assert.ok(Math.abs(dot(m.reference.slice(3*id,3*id+3),normal))<1e-12);}
  });
  for(const {ids,panel}of m.triangles)for(let k=0;k<3;k++) {
   const key=[ids[k],ids[(k+1)%3]].sort((a,b)=>a-b).join(',');
   if(!edges.has(key))edges.set(key,[]);edges.get(key).push(panel);
  }
  for(const corner of m.corner_edges)for(let t=0;t<n;t++) {
   const key=[corner[t],corner[t+1]].sort((a,b)=>a-b).join(',');
   assert.deepEqual(edges.get(key).sort(),[0,1]);
   assert.ok(!m.bends.some(b=>[b.ids[0],b.ids[1]].sort((x,y)=>x-y).join(',')===key));
  }
  assert.ok(m.corner_edges.flat().every(id=>!m.pins.includes(id)));
  const total=m.areas.reduce((a,b)=>a+b,0),expected=boxes.reduce((s,b)=>s+b.width_m*(b.height_m+b.depth_m+2*tab),0);
  assert.ok(Math.abs(total-expected)<1e-12);
 }
 assert.throws(()=>buildMesh(config,90,3,'boxes'),/even/);
});

test('rigid box markers sit on the expected corners at 90°',()=>{
 const m=buildMesh(config,90,4,'boxes'),p=sampleMarkers(m,m.reference),[back,floor]=pageDirections(90);
 close(p.spine_origin,[0,0,0]);
 boxes.forEach((b,i)=>{
  const y=[0,b.y_start_m+b.width_m/2,0],H=b.height_m,D=b.depth_m;
  close(p[`box${i+1}_corner`],add(scale(back,H),scale(floor,D),y),1e-15);
  close(p[`box${i+1}_top_center`],add(scale(back,H),scale(floor,D/2),y),1e-15);
  close(p[`box${i+1}_front_center`],add(scale(back,H/2),scale(floor,D),y),1e-15);
 });
});

test('flexible boxes: zero gravity is at rest, gravity converges with small sag, exports carry box data',()=>{
 const m=buildMesh(config,90,4,'boxes');
 const g=evaluate(m,m.reference,defaultMaterial,[0,0,0]).gradient;
 assert.ok(g.every(v=>Math.abs(v)<1e-12));
 const r=equilibrium(m,defaultMaterial,defaultSolver);
 assert.ok(r.converged);
 const before=sampleMarkers(m,m.reference),after=sampleMarkers(m,r.positions);
 for(const id of m.pins)close(r.positions.slice(3*id,3*id+3),m.reference.slice(3*id,3*id+3),0);
 boxes.forEach((_,i)=>{
  const key=`box${i+1}_top_center`;
  assert.ok(after[key][2]<before[key][2]);
  assert.ok(dist(after[key],before[key])<0.003);
 });
 const report=makeReport(config,90,m,defaultMaterial,defaultSolver,r,0);
 assert.equal(report.geometry_type,'boxes');assert.equal(report.mounting,'parallel_fold');
 assert.equal(report.wing_opening_angle_deg,null);assert.equal(report.material.crease_stiffness_N_rad2,0);
 assert.equal(report.mesh.corner_fold_vertex_ids.length,3);assert.equal(report.mesh.glue_tab_vertex_ids.length,6);
 assert.equal(report.landmarks.length,1+3*boxes.length);
 assert.equal(reportCSV([report]).trim().split('\n').length,1+report.landmarks.length);
});

test('box crease springs cover every fold, rest at the 90° box and restore toward it',()=>{
 for(const n of [2,4,8]) {
  const m=buildMesh(config,90,n,'boxes'),pins=new Set(m.pins);
  assert.equal(m.creases.length,boxes.length*3*n);
  assert.equal(evaluateCrease(m,m.reference,k).energy,0);
  for(const box of boxes.keys()) {
   const width=boxes[box].width_m;
   for(const fold of ['back','corner','floor']) {
    const segments=m.creases.filter(c=>c.box===box&&c.fold===fold);
    assert.ok(Math.abs(segments.reduce((s,c)=>s+c.length_m,0)-width)<1e-15);
    assert.ok(segments.every(c=>Math.abs(Math.abs(c.rest_rad)-Math.PI/2)<1e-12));
    // Page folds have pinned edges; the corner fold is entirely free.
    assert.equal(segments.every(c=>pins.has(c.ids[0])&&pins.has(c.ids[1])),fold!=='corner');
   }
  }
  // No same-panel bending term spans a fold.
  const foldEdges=new Set(m.creases.map(c=>c.ids.slice(0,2).sort((a,b)=>a-b).join(',')));
  assert.ok(!m.bends.some(b=>foldEdges.has(b.ids.slice(0,2).sort((x,y)=>x-y).join(','))));
 }
 // Every fold opens to the book angle, so all springs sit 30° from rest at 60° and 120°.
 for(const angle of [60,120]) {
  const m=buildMesh(config,angle,4,'boxes'),spring=evaluateCrease(m,m.reference,k);
  const width=boxes.reduce((s,b)=>s+b.width_m,0);
  assert.ok(Math.abs(spring.energy-k*3*width*(Math.PI/6)**2/2)<1e-15);
  assert.ok(spring.hinges.every(h=>Math.abs(Math.abs(h.displacement_rad)-Math.PI/6)<1e-12&&h.torque_N_m*h.displacement_rad<0));
 }
});

test('box crease gradient matches central differences on free hinge coordinates',()=>{
 const m=buildMesh(config,120,2,'boxes'),pins=new Set(m.pins);
 const x=m.reference.map((v,i)=>v+1e-5*Math.sin(i));
 const mat={...defaultMaterial,crease_stiffness_N_rad2:k},spring=evaluateCrease(m,x,k),total=evaluate(m,x,mat);
 const ids=[...new Set(m.creases.flatMap(c=>c.ids.filter(id=>!pins.has(id))))];
 assert.ok(ids.length>0);
 for(const id of ids)for(let d=0;d<3;d++) {
  const i=3*id+d,h=1e-7,plus=x.slice(),less=x.slice();plus[i]+=h;less[i]-=h;
  assert.ok(Math.abs((evaluateCrease(m,plus,k).energy-evaluateCrease(m,less,k).energy)/(2*h)-spring.gradient[i])<1e-10);
  assert.ok(Math.abs((evaluate(m,plus,mat).energy-evaluate(m,less,mat).energy)/(2*h)-total.gradient[i])<1e-8);
 }
});

// Saved crease records were produced with the unpreconditioned solver.
const legacySolver={...defaultSolver,preconditioner:'none'};
test('box n=2 OFF and ON pairs reproduce the saved crease measurements',()=>{
 // Tolerances allow for floating-point differences between machines.
 for(const angle of [60,90,120]) {
  const m=buildMesh(config,angle,2,'boxes');
  for(const stiffness of [0,k]) {
   const expected=saved.records.find(r=>r.subdivisions_per_edge===2&&r.book_opening_deg===angle&&r.crease_stiffness_N_rad2===stiffness);
   const mat={...defaultMaterial,crease_stiffness_N_rad2:stiffness},r=equilibrium(m,mat,legacySolver);
   assert.ok(r.converged);
   assert.ok(Math.abs(evaluateCrease(m,r.positions,stiffness).energy-expected.crease_energy_J)<1e-9);
   m.corner_probes.forEach((ids,b)=>{
    const [p,c,q]=ids.map(id=>r.positions.slice(3*id,3*id+3)),u=p.map((v,i)=>v-c[i]),v=q.map((x,i)=>x-c[i]);
    const opening=Math.atan2(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]),dot(u,v))*180/Math.PI;
    assert.ok(Math.abs(opening-expected[`box${b+1}_corner_opening_deg`])<1e-3,`${angle} ${stiffness} box ${b+1}`);
   });
   const report=makeReport(config,angle,m,mat,defaultSolver,r,0);
   assert.equal(report.material.crease_stiffness_N_rad2,stiffness);
  }
 }
});

test('viewer corner-opening measure equals the book angle when rigid and matches saved records',()=>{
 for(const n of [2,4,8])for(const angle of [30,60,90,120,150]) {
  const m=buildMesh(config,angle,n,'boxes'),openings=measureCornerOpenings(m,m.reference);
  assert.equal(openings.length,boxes.length);
  assert.ok(openings.every(a=>Math.abs(a*180/Math.PI-angle)<1e-9));
 }
 const triangle=JSON.parse(readFileSync(new URL('../configs/baseline.json',import.meta.url)));
 const v=buildMesh(triangle,90,4);
 assert.equal(measureCornerOpenings(v,v.reference),null);
 assert.ok(Number.isFinite(measureTipDihedral(v,v.reference)));
 const m=buildMesh(config,90,2,'boxes'),r=equilibrium(m,defaultMaterial,legacySolver);
 const expected=saved.records.find(e=>e.subdivisions_per_edge===2&&e.book_opening_deg===90&&e.crease_stiffness_N_rad2===0);
 measureCornerOpenings(m,r.positions).forEach((a,b)=>assert.ok(Math.abs(a*180/Math.PI-expected[`box${b+1}_corner_opening_deg`])<1e-3));
});
