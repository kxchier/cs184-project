import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {buildMesh,equilibrium,evaluate,sampleMarkers,makeReport,reportCSV,defaultMaterial,defaultSolver} from '../viewer/flexible.js';
import {solve} from '../viewer/model.js';
import {butterflyOutline,triangulateOutline} from '../viewer/butterfly.js';
const config=JSON.parse(readFileSync(new URL('../configs/butterfly.json',import.meta.url)));
const settings={...defaultSolver,...config.solver_settings};
const material={...defaultMaterial,...config.material_defaults};
const dist=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));

test('butterfly triangulation covers the concave outline and forms one connected disk',()=>{
 const base=triangulateOutline();assert.equal(base.length,butterflyOutline.length-2);
 const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0))/2;
 assert.equal(base.reduce((s,t)=>s+area(t.map(i=>butterflyOutline[i])),0),area(butterflyOutline));
 for(const n of [2,4,8]) {
  const m=buildMesh(config,90,n,'butterfly'),edges=new Map(),adj=Array.from({length:m.areas.length},()=>[]);
  assert.equal(m.triangles.length,2*(butterflyOutline.length-2)*n*n);assert.ok(m.areas.every(a=>a>0));
  for(const {ids,panel}of m.triangles)for(let k=0;k<3;k++) {
   const a=ids[k],b=ids[(k+1)%3],key=[a,b].sort((x,y)=>x-y).join(',');
   if(!edges.has(key))edges.set(key,[]);edges.get(key).push(panel);adj[a].push(b);adj[b].push(a);
  }
  assert.ok([...edges.values()].every(e=>e.length<=2));
  assert.equal(m.areas.length-edges.size+m.triangles.length,1);
  const seen=new Set([0]),queue=[0];while(queue.length){for(const id of adj[queue.pop()])if(!seen.has(id)){seen.add(id);queue.push(id);}}
  assert.equal(seen.size,m.areas.length);
  assert.ok(m.pins.length<m.areas.length/3);
  assert.ok(m.pins.every(id=>m.uv[id][0]<=config.support.root_width_u+1e-12));
  assert.equal(m.attachment_edges.length,0);assert.equal(m.ridge.length,n+1);
  assert.ok(m.ridge.every(id=>m.pins.includes(id)));
  for(let j=0;j<n;j++) {
   const [a,b]=m.ridge.slice(j,j+2),key=[a,b].sort((x,y)=>x-y).join(',');
   assert.deepEqual(edges.get(key).sort(),[0,1]);
   assert.ok(!m.bends.some(t=>[t.ids[0],t.ids[1]].sort((x,y)=>x-y).join(',')===key));
  }
  for(const ids of m.attachment_edges)for(let i=0;i<n;i++)assert.equal(edges.get([ids[i],ids[i+1]].sort((a,b)=>a-b).join(',')).length,1);
 }
});

test('butterfly body stays on the spine, free tips lift above pages, and panel metrics stay fixed',()=>{
 const first=buildMesh(config,90,2,'butterfly');
 for(const angle of [0,30,60,90,120,150,180]) {
  const m=buildMesh(config,angle,2,'butterfly'),p=solve(config,angle).landmarks_m;
  for(const [j,id] of m.ridge.entries())assert.deepEqual(m.reference.slice(id*3,id*3+3),[0,config.support.spine_offset_m+config.geometry.ridge_length_m*j/2,0]);
  if(angle>0) {
    const tips=sampleMarkers(m,m.reference),half=angle*Math.PI/360;
    for(const [name,sign]of [['left_wing_tip',-1],['right_wing_tip',1]]) {
      const [x,y,z]=tips[name];assert.ok(z*Math.sin(half)-sign*x*Math.cos(half)>0.001);
    }
  }
  m.triangles.forEach(({ids},t)=>{for(let k=0;k<3;k++) {
   const a=ids[k],b=ids[(k+1)%3];
   assert.ok(Math.abs(dist(m.reference.slice(a*3,a*3+3),m.reference.slice(b*3,b*3+3))-dist(first.reference.slice(a*3,a*3+3),first.reference.slice(b*3,b*3+3)))<1e-14);
  }});
  const r=equilibrium(m,defaultMaterial,defaultSolver,[0,0,0]);assert.ok(r.converged);assert.equal(r.iterations,0);
  assert.equal(Object.keys(sampleMarkers(m,m.reference)).length,10);
 }
});

test('butterfly converges at several angles with only body support positions fixed',()=>{
 for(const angle of [60,90,120,150]) {
  const m=buildMesh(config,angle,config.mesh_resolution,'butterfly'),r=equilibrium(m,material,settings);
  assert.ok(r.converged,`${angle}: residual ${r.residual_N_m2}`);
  for(const id of m.pins)assert.deepEqual(r.positions.slice(id*3,id*3+3),m.reference.slice(id*3,id*3+3));
  const before=sampleMarkers(m,m.reference),after=sampleMarkers(m,r.positions);
  for(const name of ['left_wing_tip','right_wing_tip'])assert.ok(dist(before[name],after[name])>1e-6);
  assert.ok(evaluate(m,r.positions,material).energy<evaluate(m,m.reference,material).energy);
  const report=makeReport(config,angle,m,material,settings,r,0);
  assert.equal(report.geometry_type,'butterfly');assert.equal(report.mounting,'spine_root_support');
  assert.equal(report.wing_opening_angle_deg,angle*config.support.wing_opening_ratio);assert.equal(report.landmarks.length,10);
  assert.ok(report.mesh.attachment_edges.length===0&&report.mesh.ridge_vertex_ids.length===config.mesh_resolution+1);
  const csv=reportCSV([report]);assert.ok(csv.includes('butterfly')&&csv.includes('outline_uv_json'));
 }
});
