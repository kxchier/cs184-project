import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import {buildMesh,equilibrium,evaluate,evaluateCrease,measureCornerOpenings,sampleMarkers,makeReport,reportCSV,defaultMaterial,defaultSolver} from '../viewer/flexible.js';
import {validateEiffel,eiffelFrame,eiffelPoint,rhombusAngle,sections,bandRows,finColumns} from '../viewer/eiffel.js';
const config=JSON.parse(readFileSync(new URL('../configs/eiffel.json',import.meta.url)));
const g=config.geometry, s=g.base_m;
const material={...defaultMaterial,...config.material_defaults};
const settings={...defaultSolver,...config.solver_settings};
const k=3e-4;
const savedUrl=new URL('../results/crease-resistance/eiffel-cr1/measurements.json',import.meta.url);
const dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0);
const norm=a=>Math.hypot(...a);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dist=(a,b)=>norm(sub(a,b));
const close=(a,b,tol=1e-12)=>assert.ok(dist(a,b)<=tol,`${a} vs ${b}`);
const point=(x,i)=>x.slice(3*i,3*i+3);
const pageNormals=angle=>{const h=angle*Math.PI/360;return [[Math.cos(h),0,Math.sin(h)],[-Math.cos(h),0,Math.sin(h)]];};
const edgeKey=(a,b)=>a<b?`${a},${b}`:`${b},${a}`;
const edgeFaces=m=>{const e=new Map();for(const t of m.triangles)for(let i=0;i<3;i++){const key=edgeKey(t.ids[i],t.ids[(i+1)%3]);if(!e.has(key))e.set(key,[]);e.get(key).push(t);}return e;};
const sum=a=>a.reduce((x,y)=>x+y,0);

test('Eiffel configuration validates and rejects bad values',()=>{
 validateEiffel(config);
 assert.equal(config.default_opening_deg,180);assert.equal(config.crease_rest_opening_deg,180);
 const bad=geometry=>({...config,geometry:{...g,...geometry}});
 assert.throws(()=>validateEiffel(bad({base_m:0})),/base_m/);
 assert.throws(()=>validateEiffel(bad({foot_width:0.25})),/foot_width/);
 assert.throws(()=>validateEiffel(bad({level2_m:0.02})),/increase/);
 assert.throws(()=>validateEiffel(bad({platform_width:1.2})),/platform_width/);
 assert.throws(()=>validateEiffel({...config,crease_rest_opening_deg:0}),/crease_rest/);
 assert.throws(()=>validateEiffel({...config,frame:'other'}),/Unsupported/);
});

test('rigid tower: isometric folding, upright at 180°, flat at 0°, never behind a page',()=>{
 const m180=buildMesh(config,180,4,'eiffel'),edges=[...edgeFaces(m180).keys()].map(key=>key.split(',').map(Number));
 for(const angle of [0,15,30,60,90,120,150,180]) {
  const m=buildMesh(config,angle,4,'eiffel'),[nL,nR]=pageNormals(angle),y0=[0,g.spine_offset_m,0];
  for(const [a,b] of edges)
   assert.ok(Math.abs(dist(point(m.reference,a),point(m.reference,b))-dist(point(m180.reference,a),point(m180.reference,b)))<1e-15);
  for(let i=0;i<m.areas.length;i++) {
   const x=sub(point(m.reference,i),y0);
   assert.ok(dot(x,nL)>=-1e-15&&dot(x,nR)>=-1e-15,`${angle} vertex ${i}`);
   if(angle===0)assert.ok(Math.abs(x[0])<1e-15);
  }
  // Every opening probe is the rigid rhombus angle.
  assert.ok(measureCornerOpenings(m,m.reference).every(a=>Math.abs(a-rhombusAngle(angle))<1e-9));
 }
 // At 180° the axis is vertical, over the cell centre on the spine.
 const p=sampleMarkers(m180,m180.reference);
 close(p.tower_top,[0,g.spine_offset_m+s*Math.SQRT1_2,g.height_m]);
 close(p.level3_axis,[0,g.spine_offset_m+s*Math.SQRT1_2,g.level3_m]);
 for(const angle of [30,90,150]) {
  const m=buildMesh(config,angle,2,'eiffel'),q=sampleMarkers(m,m.reference);
  close(q.tower_top,eiffelPoint(config,angle,0.5,0.5,g.height_m));
  close(q.base_back_corner,eiffelPoint(config,angle,1,1,g.level1_m));
  const {dL,dR,r}=eiffelFrame(angle);
  assert.ok(Math.abs(dot(r,dL))<1e-15&&Math.abs(dot(r,dR))<1e-15);
 }
});

test('Eiffel mesh: folds, glued joints, slot, pins, area and conforming bands',()=>{
 for(const n of [2,4,8]) {
  const m=buildMesh(config,90,n,'eiffel'),rows=bandRows(config,n),edges=edgeFaces(m),pins=new Set(m.pins);
  const count=group=>m.creases.filter(c=>c.box===group).length;
  assert.equal(count('base'),4*(rows[0]+rows[1]));
  assert.equal(count('platform2'),4*rows[3]);
  assert.equal(count('platform3'),4*rows[5]);
  assert.equal(count('joint'),4*(rows[1]+rows[3]+rows[5]));
  assert.equal(count('foot'),4*n);
  assert.equal(m.creases.length,4*(rows[0]+rows[1]+rows[3]+rows[5])+4*(rows[1]+rows[3]+rows[5])+4*n);
  // Four feet on two hinge lines, plus tabs; the two front feet share O.
  assert.equal(m.pins.length,8*(n+1)-1);
  const [nL,nR]=pageNormals(90);
  m.attachment_edges.forEach((ids,i)=>ids.forEach(id=>
   assert.ok(Math.abs(dot(sub(point(m.reference,id),[0,g.spine_offset_m,0]),i<2?nL:nR))<1e-15)));
  // Edge multiplicities: the fin slot carries four faces, glued fin joints three.
  const hist=new Map();for(const f of edges.values())hist.set(f.length,(hist.get(f.length)??0)+1);
  assert.equal(hist.get(4),sum(rows.slice(1,6)));
  assert.equal(hist.get(3),4*(rows[1]+rows[3]+rows[5]));
  assert.ok([...hist.keys()].every(c=>c>=1&&c<=4));
  // No bending stencil joins the two faces of a fold. At a glued joint the
  // wall's two halves still bend as one sheet across the joint line, and each
  // fin bends as one sheet across the slot.
  const pairKey=ids=>`${edgeKey(ids[0],ids[1])}|${edgeKey(ids[2],ids[3])}`;
  const folds=new Set(m.creases.map(c=>pairKey(c.ids)));
  assert.ok(!m.bends.some(b=>folds.has(pairKey(b.ids))));
  const joints=m.creases.filter(c=>c.box==='joint');
  for(const c of joints)assert.equal(m.bends.filter(b=>edgeKey(b.ids[0],b.ids[1])===edgeKey(c.ids[0],c.ids[1])).length,1);
  const axis=[...edges.entries()].filter(([,f])=>f.length===4).map(([key])=>key);
  for(const key of axis)assert.equal(m.bends.filter(b=>edgeKey(b.ids[0],b.ids[1])===key).length,2);
  // No cracks: no vertex sits inside a free boundary edge (2:1 transitions conform).
  const boundary=[...edges.entries()].filter(([,f])=>f.length===1).map(([key])=>key.split(',').map(Number));
  for(let v=0;v<m.areas.length;v++) {
   const x=point(m.reference,v);
   for(const [a,b] of boundary) {
    if(a===v||b===v)continue;
    const pa=point(m.reference,a),pb=point(m.reference,b),e=sub(pb,pa),t=dot(sub(x,pa),e)/dot(e,e);
    if(t>1e-9&&t<1-1e-9)assert.ok(dist(x,pa.map((c,i)=>c+t*e[i]))>1e-9,`hanging vertex ${v}`);
   }
  }
  // Area: the arch is a polygon inscribed in its half-ellipse, so the mesh
  // area sits just above the exact area and approaches it as n grows.
  const bands=sections(g),finArea=(last)=>sum(bands.slice(1,last).map(([z0,z1,w0,w1])=>(w0+w1)/2*(z1-z0)))*s;
  const exact=4*s*(g.level1_m-Math.PI*g.arch_half_width*g.arch_top_m/2)+finArea(7)+finArea(6)
   +4*g.platform_width*s*g.platform_height_m+4*g.level3_width*s*g.level3_box_m+4*g.foot_width*s*g.glue_tab_m;
  const area=sum(m.areas);
  assert.ok(area>exact&&area<exact*(n===8?1.005:1.05),`${n}: ${area} vs ${exact}`);
  assert.ok(m.pins.every(id=>id<m.areas.length));
 }
 assert.deepEqual(finColumns(8),[8,8,8,8,4,2,1]);
 assert.throws(()=>buildMesh(config,90,3,'eiffel'),/even/);
});

test('sheet bending only applies to tagged meshes; the pyramid keeps its old rule',()=>{
 const pyramid=JSON.parse(readFileSync(new URL('../configs/pyramid.json',import.meta.url)));
 const m=buildMesh(pyramid,90,4,'pyramid'),edges=edgeFaces(m);
 const expected=[...edges.values()].filter(f=>f.length===2&&f[0].panel===f[1].panel).length;
 assert.equal(m.bends.length,expected);
});

test('flexible tower: zero gravity rests, gravity converges with sub-millimetre sag, exports carry tower data',()=>{
 const m=buildMesh(config,90,2,'eiffel');
 assert.ok(evaluate(m,m.reference,material,[0,0,0]).gradient.every(v=>Math.abs(v)<1e-10));
 const r=equilibrium(m,material,settings);
 assert.ok(r.converged,r.reason);
 for(const id of m.pins)assert.deepEqual(point(r.positions,id),point(m.reference,id));
 const before=sampleMarkers(m,m.reference),after=sampleMarkers(m,r.positions);
 for(const key of ['tower_top','level3_axis','platform2_back_corner','base_back_corner']) {
  assert.ok(after[key][2]<before[key][2],key);
  assert.ok(dist(after[key],before[key])<0.001,key);
 }
 const report=makeReport(config,90,m,material,settings,r,0);
 assert.equal(report.geometry_type,'eiffel');assert.equal(report.mounting,'eiffel_lattice');
 assert.equal(report.wing_opening_angle_deg,null);assert.equal(report.material.crease_stiffness_N_rad2,0);
 assert.equal(report.mesh.glue_tab_vertex_ids.length,4);
 assert.equal(report.landmarks.length,8);
 assert.equal(reportCSV([report]).trim().split('\n').length,9);
});

test('tower crease springs cover every fold, rest at 180° and restore toward it',()=>{
 for(const n of [2,4,8]) {
  const m=buildMesh(config,180,n,'eiffel'),pins=new Set(m.pins);
  assert.equal(evaluateCrease(m,m.reference,k).energy,0);
  assert.ok(m.creases.every(c=>Math.abs(Math.abs(c.rest_rad)-Math.PI/2)<1e-12));
  const length=prefix=>m.creases.filter(c=>c.fold.startsWith(prefix)).reduce((t,c)=>t+c.length_m,0);
  assert.ok(Math.abs(length('base_corner')-4*g.level1_m)<1e-15);
  assert.ok(Math.abs(length('platform2_corner')-4*g.platform_height_m)<1e-15);
  assert.ok(Math.abs(length('platform3_corner')-4*g.level3_box_m)<1e-15);
  assert.ok(Math.abs(length('foot')-4*g.foot_width*s)<1e-15);
  assert.ok(m.creases.filter(c=>c.fold.startsWith('foot')).every(c=>pins.has(c.ids[0])&&pins.has(c.ids[1])));
 }
 for(const angle of [60,90,120]) {
  const m=buildMesh(config,angle,4,'eiffel'),spring=evaluateCrease(m,m.reference,k);
  assert.ok(spring.energy>0);
  assert.ok(spring.hinges.every(h=>h.torque_N_m*h.displacement_rad<0));
  // Corners and fin joints all sit 90° − rhombus angle from rest.
  const expected=Math.PI/2-rhombusAngle(angle);
  assert.ok(spring.hinges.filter((_,i)=>m.creases[i].box!=='foot').every(h=>Math.abs(Math.abs(h.displacement_rad)-expected)<1e-9));
 }
});

test('tower crease gradient matches central differences on free hinge coordinates',()=>{
 const m=buildMesh(config,120,2,'eiffel'),pins=new Set(m.pins);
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

test('tower n=2 OFF and ON pairs reproduce the saved crease measurements',{skip:!existsSync(savedUrl)},()=>{
 const saved=JSON.parse(readFileSync(savedUrl));
 const names=['base','platform2','fin_crossing'];
 // Tolerances allow for floating-point differences between machines.
 for(const angle of [60,90,120]) {
  const m=buildMesh(config,angle,2,'eiffel');
  for(const stiffness of [0,k]) {
   const expected=saved.records.find(r=>r.subdivisions_per_edge===2&&r.book_opening_deg===angle&&r.crease_stiffness_N_rad2===stiffness);
   const mat={...material,crease_stiffness_N_rad2:stiffness},r=equilibrium(m,mat,{...settings,preconditioner:'none'}); // saved records: unpreconditioned solver
   assert.ok(r.converged);
   assert.ok(Math.abs(evaluateCrease(m,r.positions,stiffness).energy-expected.crease_energy_J)<1e-9);
   measureCornerOpenings(m,r.positions).forEach((a,c)=>
     assert.ok(Math.abs(a*180/Math.PI-expected[`${names[c]}_opening_deg`])<1e-3,`${angle} ${stiffness} ${names[c]}`));
  }
 }
});
