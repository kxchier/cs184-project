import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import {buildMesh,equilibrium,evaluate,evaluateCrease,measureCornerOpenings,sampleMarkers,makeReport,reportCSV,defaultMaterial,defaultSolver} from '../viewer/flexible.js';
import {validatePyramid,pyramidFrame,pyramidPoint,rhombusAngle,cubes} from '../viewer/pyramid.js';
const config=JSON.parse(readFileSync(new URL('../configs/pyramid.json',import.meta.url)));
const g=config.geometry, s=g.side_m, H=g.height_m, tab=g.glue_tab_m;
const material={...defaultMaterial,...config.material_defaults};
const settings={...defaultSolver,...config.solver_settings};
const k=3e-4;
const savedUrl=new URL('../results/crease-resistance/pyramid-cr1/measurements.json',import.meta.url);
const dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dist=(a,b)=>norm(sub(a,b));
const close=(a,b,tol=1e-12)=>assert.ok(dist(a,b)<=tol,`${a} vs ${b}`);
const point=(x,i)=>x.slice(3*i,3*i+3);
const pageNormals=angle=>{const h=angle*Math.PI/360;return [[Math.cos(h),0,Math.sin(h)],[-Math.cos(h),0,Math.sin(h)]];};
const angles=[0,15,30,60,90,120,150,180];

test('pyramid configuration validates and rejects bad values',()=>{
 validatePyramid(config);
 assert.equal(config.default_opening_deg,180);assert.equal(config.crease_rest_opening_deg,180);
 assert.throws(()=>validatePyramid({...config,geometry:{...g,side_m:0}}),/side_m/);
 assert.throws(()=>validatePyramid({...config,crease_rest_opening_deg:0}),/crease_rest/);
 assert.throws(()=>validatePyramid({...config,frame:'other'}),/Unsupported/);
});

test('hinges lie in their pages and every fold stays perpendicular to both',()=>{
 for(const angle of angles) {
  const {dL,dR,r,tL,tR}=pyramidFrame(angle),[nL,nR]=pageNormals(angle);
  for(const v of [dL,dR,r,tL,tR])assert.ok(Math.abs(norm(v)-1)<1e-15);
  assert.ok(Math.abs(dot(dL,nL))<1e-15&&Math.abs(dot(tL,nL))<1e-15);
  assert.ok(Math.abs(dot(dR,nR))<1e-15&&Math.abs(dot(tR,nR))<1e-15);
  assert.ok(Math.abs(dot(r,dL))<1e-15&&Math.abs(dot(r,dR))<1e-15);
  assert.ok(Math.abs(dot(tL,dL))<1e-15&&Math.abs(dot(tR,dR))<1e-15);
  // Hinges sit at 45° to the spine; the rhombus angle is the hinge angle.
  assert.ok(Math.abs(dL[1]-Math.SQRT1_2)<1e-15);
  assert.ok(Math.abs(Math.acos(Math.min(1,dot(dL,dR)))-rhombusAngle(angle))<1e-7);
 }
 close(pyramidFrame(180).r,[0,0,1]);
 assert.ok(Math.abs(rhombusAngle(180)-Math.PI/2)<1e-15&&rhombusAngle(0)===0);
});

test('cubes are square at 180°, flat at 0°, and never pass behind a page',()=>{
 for(const angle of angles) {
  const [nL,nR]=pageNormals(angle),y0=[0,g.spine_offset_m,0];
  for(let p=0;p<=2;p+=0.5)for(let q=0;q<=2;q+=0.5)for(const z of [0,H,2*H]) {
   const X=sub(pyramidPoint(config,angle,p,q,z),y0);
   assert.ok(dot(X,nL)>=-1e-15&&dot(X,nR)>=-1e-15,`${angle} ${p} ${q} ${z}`);
   if(angle===0)assert.ok(Math.abs(X[0])<1e-15);
  }
 }
 const at=(p,q,z)=>pyramidPoint(config,180,p,q,z);
 // At 180° the three cells are axis-aligned squares rotated 45°, stacked as in the photo.
 assert.ok(Math.abs(dist(at(1,0,0),at(2,0,0))-s)<1e-15&&Math.abs(dist(at(1,0,0),at(1,1,0))-s)<1e-15);
 assert.ok(Math.abs(dot(sub(at(2,0,0),at(1,0,0)),sub(at(1,1,0),at(1,0,0))))<1e-18);
 close(at(1,1,H),[0,g.spine_offset_m+s*Math.SQRT2,H]);
 assert.ok(Math.abs(at(1,1,0)[0])<1e-15&&Math.abs(at(2,2,0)[0])<1e-15);
 assert.deepEqual(cubes.map(c=>c.name),['left','right','top','back']);
});

test('pyramid mesh: counts, welds, pins and isometric faces',()=>{
 for(const n of [2,4,8]) {
  const m=buildMesh(config,90,n,'pyramid'),edges=new Map();
  // 14 distinct walls: ten on the spread (the back cube's front walls are the
  // lower cubes' back-inner walls) and four on the top cube; two tabs.
  assert.equal(m.triangles.length,14*2*n*n+2*2*n);
  // The spread's wall outline has 10n − 2 lattice points, each a column of
  // n + 1; the top cube adds 4n columns of n; tabs add 2(n + 1).
  assert.equal(m.areas.length,(10*n-2)*(n+1)+4*n*n+2*(n+1));
  assert.equal(m.pins.length,4*(n+1));
  const area=m.areas.reduce((a,b)=>a+b,0);
  assert.ok(Math.abs(area-(14*s*H+2*s*tab))<1e-15);
  for(const {ids,panel} of m.triangles)for(let i=0;i<3;i++) {
   const key=[ids[i],ids[(i+1)%3]].sort((a,b)=>a-b).join(',');
   if(!edges.has(key))edges.set(key,[]);edges.get(key).push(panel);
  }
  assert.ok([...edges.values()].every(e=>e.length>=1&&e.length<=4));
  // Glued columns: the cross where three cubes meet carries four walls; the
  // two where the back cube meets a lower cube's back corner carry three.
  assert.equal([...edges.values()].filter(e=>e.length===4).length,n);
  assert.equal([...edges.values()].filter(e=>e.length===3).length,2*n);
  // No bending stencil spans a tube fold or page hinge.
  const folds=new Set(m.creases.map(c=>c.ids.slice(0,2).sort((a,b)=>a-b).join(',')));
  assert.ok(!m.bends.some(b=>folds.has(b.ids.slice(0,2).sort((x,y)=>x-y).join(','))));
  // Rigid folding is an isometry: every edge keeps its length at every angle.
  for(const angle of [0,60,120,180]) {
   const other=buildMesh(config,angle,n,'pyramid');
   for(const key of edges.keys()) {
    const [a,b]=key.split(',').map(Number);
    assert.ok(Math.abs(dist(point(other.reference,a),point(other.reference,b))-dist(point(m.reference,a),point(m.reference,b)))<1e-15);
   }
  }
  // Pins: both hinge edges and tabs lie in their pages.
  const [nL,nR]=pageNormals(90);
  m.attachment_edges.forEach((ids,side)=>[...ids,...m.tab_edges[side]].forEach(id=>{
   assert.ok(m.pins.includes(id));
   assert.ok(Math.abs(dot(sub(point(m.reference,id),[0,g.spine_offset_m,0]),side?nR:nL))<1e-15);
  }));
 }
 assert.throws(()=>buildMesh(config,90,3,'pyramid'),/even/);
});

test('rigid pyramid markers and corner openings follow the prism linkage',()=>{
 for(const angle of [30,60,90,120,150,180])for(const n of [2,4]) {
  const m=buildMesh(config,angle,n,'pyramid'),p=sampleMarkers(m,m.reference);
  close(p.spine_origin,[0,0,0]);
  for(const [c,[P,Q],z0] of [[1,[1,0],0],[2,[0,1],0],[3,[1,1],H],[4,[1,1],0]]) {
   close(p[`cube${c}_front_corner`],pyramidPoint(config,angle,P,Q,z0+H/2),1e-15);
   close(p[`cube${c}_back_corner`],pyramidPoint(config,angle,P+1,Q+1,z0+H/2),1e-15);
  }
  assert.ok(measureCornerOpenings(m,m.reference).every(a=>Math.abs(a-rhombusAngle(angle))<1e-9));
 }
});

test('flexible pyramid: zero gravity rests, gravity converges with sub-millimetre sag, exports carry pyramid data',()=>{
 const m=buildMesh(config,90,4,'pyramid');
 assert.ok(evaluate(m,m.reference,material,[0,0,0]).gradient.every(v=>Math.abs(v)<1e-12));
 const r=equilibrium(m,material,settings);
 assert.ok(r.converged);
 for(const id of m.pins)assert.deepEqual(point(r.positions,id),point(m.reference,id));
 const before=sampleMarkers(m,m.reference),after=sampleMarkers(m,r.positions);
 for(const c of [1,2,3,4]) {
  const key=`cube${c}_back_corner`;
  assert.ok(after[key][2]<before[key][2]);
  assert.ok(dist(after[key],before[key])<0.001);
 }
 const report=makeReport(config,90,m,material,settings,r,0);
 assert.equal(report.geometry_type,'pyramid');assert.equal(report.mounting,'box_pyramid');
 assert.equal(report.wing_opening_angle_deg,null);assert.equal(report.material.crease_stiffness_N_rad2,0);
 assert.equal(report.mesh.corner_fold_vertex_ids.length,16);assert.equal(report.mesh.glue_tab_vertex_ids.length,2);
 assert.equal(report.landmarks.length,9);
 assert.equal(reportCSV([report]).trim().split('\n').length,10);
});

test('pyramid crease springs cover every fold, rest at the 180° cubes and restore toward them',()=>{
 for(const n of [2,4,8]) {
  const m=buildMesh(config,180,n,'pyramid'),pins=new Set(m.pins);
  assert.equal(m.creases.length,18*n);
  assert.equal(evaluateCrease(m,m.reference,k).energy,0);
  assert.ok(m.creases.every(c=>Math.abs(Math.abs(c.rest_rad)-Math.PI/2)<1e-12));
  for(let box=0;box<4;box++)for(let corner=0;corner<4;corner++) {
   const segments=m.creases.filter(c=>c.box===box&&c.fold===`corner${corner}`);
   assert.equal(segments.length,n);
   assert.ok(Math.abs(segments.reduce((t,c)=>t+c.length_m,0)-H)<1e-15);
  }
  for(const box of [0,1]) {
   const hinge=m.creases.filter(c=>c.box===box&&c.fold==='hinge');
   assert.ok(Math.abs(hinge.reduce((t,c)=>t+c.length_m,0)-s)<1e-15);
   assert.ok(hinge.every(c=>pins.has(c.ids[0])&&pins.has(c.ids[1])));
  }
 }
 // Away from 180° every spring is loaded, with a restoring torque.
 for(const angle of [60,90,120]) {
  const m=buildMesh(config,angle,4,'pyramid'),spring=evaluateCrease(m,m.reference,k);
  assert.ok(spring.energy>0);
  assert.ok(spring.hinges.every(h=>h.torque_N_m*h.displacement_rad<0));
  // Tube folds all open to the rigid rhombus angle (or its supplement).
  const tube=spring.hinges.filter((_,i)=>m.creases[i].fold!=='hinge');
  const expected=Math.PI/2-rhombusAngle(angle);
  assert.ok(tube.every(h=>Math.abs(Math.abs(h.displacement_rad)-expected)<1e-9));
 }
});

test('pyramid crease gradient matches central differences on free hinge coordinates',()=>{
 const m=buildMesh(config,120,2,'pyramid'),pins=new Set(m.pins);
 const x=m.reference.map((v,i)=>v+1e-5*Math.sin(i));
 const mat={...material,crease_stiffness_N_rad2:k},spring=evaluateCrease(m,x,k),total=evaluate(m,x,mat);
 const ids=[...new Set(m.creases.flatMap(c=>c.ids.filter(id=>!pins.has(id))))];
 assert.ok(ids.length>0);
 for(const id of ids)for(let d=0;d<3;d++) {
  const i=3*id+d,h=1e-7,plus=x.slice(),less=x.slice();plus[i]+=h;less[i]-=h;
  assert.ok(Math.abs((evaluateCrease(m,plus,k).energy-evaluateCrease(m,less,k).energy)/(2*h)-spring.gradient[i])<1e-10);
  assert.ok(Math.abs((evaluate(m,plus,mat).energy-evaluate(m,less,mat).energy)/(2*h)-total.gradient[i])<1e-8);
 }
});

test('pyramid n=2 OFF and ON pairs reproduce the saved crease measurements',{skip:!existsSync(savedUrl)},()=>{
 const saved=JSON.parse(readFileSync(savedUrl));
 // Tolerances allow for floating-point differences between machines.
 for(const angle of [60,90,120]) {
  const m=buildMesh(config,angle,2,'pyramid');
  for(const stiffness of [0,k]) {
   const expected=saved.records.find(r=>r.subdivisions_per_edge===2&&r.book_opening_deg===angle&&r.crease_stiffness_N_rad2===stiffness);
   const mat={...material,crease_stiffness_N_rad2:stiffness},r=equilibrium(m,mat,{...settings,preconditioner:'none'}); // saved records: unpreconditioned solver
   assert.ok(r.converged);
   assert.ok(Math.abs(evaluateCrease(m,r.positions,stiffness).energy-expected.crease_energy_J)<1e-9);
   measureCornerOpenings(m,r.positions).forEach((a,c)=>
     assert.ok(Math.abs(a*180/Math.PI-expected[`cube${c+1}_front_corner_opening_deg`])<1e-3,`${angle} ${stiffness} cube ${c+1}`));
  }
 }
});
