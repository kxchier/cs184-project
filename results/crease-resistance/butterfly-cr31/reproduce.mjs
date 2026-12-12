import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=new URL('../../../',import.meta.url);
const commit='33b4e18cdc01c32348afcd85ba7c708436ff217c';
const pageCommit='e9aecb30d31a2c4ecda8075d3687141ad47fd5eb';
function committed(revision,file) {
 return execFileSync('git',['show',revision+':'+file],{cwd:fileURLToPath(root),encoding:'utf8'});
}
function importText(text) {
 return import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
}
const dependencies=Object.fromEntries(await Promise.all(['model','butterfly'].map(async name=>{
 const text=committed(commit,'viewer/'+name+'.js');
 return [name,'data:text/javascript;base64,'+Buffer.from(text).toString('base64')];
})));
const text=committed(commit,'viewer/flexible.js')
 .replace(/from '\.\/(model|butterfly)\.js'/g,(_,name)=>'from '+JSON.stringify(dependencies[name]));
const production=await importText(text);
// inspectPages is self-contained. The imported solver bindings are used only by
// the separate contact optimizer, which this harness never calls.
const pageSource=committed(pageCommit,'experiments/butterfly-page-contact/contact.mjs');
const pageImport="import { evaluate, defaultSolver } from '../../viewer/flexible.js';";
assert.equal(pageSource.split(pageImport).length,2);
const {inspectPages}=await importText(pageSource.replace(pageImport,''));
const gate="const k=mesh.geometry_type==='butterfly'?0:creaseStiffness(material);";
assert.equal(text.split(gate).length,2);
// Activate the existing spring for this experiment in memory only.
const enabled=await importText(text.replace(gate,'const k=creaseStiffness(material);'));
const c=JSON.parse(committed(commit,'configs/butterfly.json'));
const args=process.argv.slice(2).map(Number);
assert.ok(args.length===0 || (args.length===2 && [2,4,8].includes(args[0]) && [60,90,120].includes(args[1])),
 'Usage: node reproduce.mjs [2|4|8 60|90|120]');
const cases=args.length?[args]:[2,4,8].flatMap(n=>[60,90,120].map(angle=>[n,angle]));
for(const [n,angle] of cases) run(n,angle);

function run(n,angle) {
 const mat={...production.defaultMaterial,...c.material_defaults}, settings={...production.defaultSolver,...c.solver_settings,preconditioner:'none'}; // as recorded
 const k=3e-4, gravity=[0,0,-9.81];
 const vector=(x,i)=>x.slice(i*3,i*3+3);
 const minus=(a,b)=>a.map((x,i)=>x-b[i]);
 const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
 const norm=a=>Math.hypot(...a);
 const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
 function withCreases(m) {
  const creases=m.ridge.slice(1).map((b,i)=>{
   const a=m.ridge[i], incident=m.triangles.filter(t=>t.ids.includes(a)&&t.ids.includes(b));
   assert.equal(incident.length,2);
   const opp=[0,1].map(panel=>{
    const ids=incident.find(t=>t.panel===panel).ids;
    assert.equal(ids[(ids.indexOf(panel===0?b:a)+1)%3],panel===0?a:b);
    return ids.find(id=>id!==a&&id!==b);
   });
   assert.ok(!m.bends.some(({ids})=>ids.slice(0,2).includes(a)&&ids.slice(0,2).includes(b)));
   return {ids:[a,b,...opp],length_m:norm(minus(vector(m.reference,b),vector(m.reference,a)))};
  });
  return {...m,creases};
 }
 const rest=withCreases(production.buildMesh(c,90,n,'butterfly'));
 const restByEdge=rest.creases.map(crease=>production.measureTipDihedral({...rest,creases:[crease]},rest.reference));
 assert.ok(restByEdge.every(phi=>Number.isFinite(phi)&&Math.abs(diff(phi,restByEdge[0]))<1e-14));
 const m={...withCreases(production.buildMesh(c,angle,n,'butterfly')),restDihedral:restByEdge[0]};
 const pins=new Set(m.pins), freeHingeIds=new Set(m.creases.flatMap(({ids})=>ids.filter(id=>!pins.has(id))));
 assert.ok(Math.abs(m.creases.reduce((s,v)=>s+v.length_m,0)-c.geometry.ridge_length_m)<1e-15);
 const offMaterial={...mat,crease_stiffness_N_rad2:0}, onMaterial={...mat,crease_stiffness_N_rad2:k};
 const shellSize=.1, half=angle*Math.PI/360;
 const pages=[-1,1].map(sign=>[[0,-.35*shellSize,0],[sign*1.3*shellSize*Math.sin(half),-.35*shellSize,1.3*shellSize*Math.cos(half)],[sign*1.3*shellSize*Math.sin(half),1.45*shellSize,1.3*shellSize*Math.cos(half)],[0,1.45*shellSize,0]]);
 const projected=(g)=>Math.max(...[...freeHingeIds].map(id=>norm(vector(g,id))),0);
 function checkParity(x){
  assert.deepEqual(enabled.evaluate(m,x,offMaterial,gravity),production.evaluate(m,x,mat,gravity));
 }
 checkParity(m.reference);
 let baseline;
 for(const [stiffness,solver,material] of [[0,production,mat],[k,enabled,onMaterial]]) {
  const start=performance.now(),r=solver.equilibrium(m,material,settings,gravity),ms=performance.now()-start;
  const x=r.positions;
  if(!stiffness) baseline=x;
  checkParity(x);
  const probe=production.evaluateCrease(m,x,k),spring=production.evaluateCrease(m,x,stiffness);
  const recomputed=enabled.evaluate(m,x,material,gravity);
  assert.equal(recomputed.energy,r.energy_J);
  const maxDiff=(ref,ids)=>Math.max(...ids.map(i=>norm(minus(vector(x,i),vector(ref,i)))));
  const free=m.areas.map((_,i)=>i).filter(i=>!pins.has(i));
  const pinDrift=maxDiff(m.reference,m.pins);
  assert.equal(pinDrift,0);
  assert.ok(x.every(Number.isFinite)&&Number.isFinite(probe.energy));
  const minArea=Math.min(...m.triangles.map(({ids:[a,b,c]})=>norm(cross(minus(vector(x,b),vector(x,a)),minus(vector(x,c),vector(x,a))))/2));
  assert.ok(minArea>0);
  const page=inspectPages(m,x,pages);
  let fd=0, scale=0, combinedFD=0;
  for(const id of freeHingeIds)for(let d=0;d<3;d++){
   const i=id*3+d,h=1e-7,plus=x.slice(),minus=x.slice();plus[i]+=h;minus[i]-=h;
   const numerical=(production.evaluateCrease(m,plus,k).energy-production.evaluateCrease(m,minus,k).energy)/(2*h);
   fd=Math.max(fd,Math.abs(numerical-probe.gradient[i]));scale=Math.max(scale,Math.abs(numerical),Math.abs(probe.gradient[i]));
   const both=(enabled.evaluate(m,plus,material,gravity).energy-enabled.evaluate(m,minus,material,gravity).energy)/(2*h);
   combinedFD=Math.max(combinedFD,Math.abs(both-recomputed.gradient[i]));
  }
  assert.ok(fd<1e-10&&combinedFD<1e-8);
  if(n===8)assert.equal(projected(probe.gradient),0);
  assert.ok(spring.hinges.every(h=>h.torque_N_m*h.displacement_rad<=0));
  const tip=probe.hinges.at(-1),baselinePhi=production.measureTipDihedral(m,baseline);
  const values={subdivisions_per_base_edge:n,book_opening_deg:angle,crease_stiffness_N_rad2:stiffness,solver_status:r.reason,force_residual_N_m2:r.residual_N_m2,iterations:r.iterations,wall_time_s:ms/1000,
   crease_energy_J:spring.energy,total_energy_J:r.energy_J,tip_dihedral_deg:tip.angle_rad*180/Math.PI,tip_change_vs_off_deg:diff(tip.angle_rad,baselinePhi)*180/Math.PI,
   max_displacement_from_rigid_mm:1000*maxDiff(m.reference,free),max_displacement_from_off_mm:1000*maxDiff(baseline,free),max_pin_drift_m:pinDrift,max_free_crease_gradient_N:projected(spring.gradient),max_free_gradient_at_probe_stiffness_N:projected(probe.gradient),
   free_hinge_vertices:freeHingeIds.size,tip_restoring_torque_N_m:stiffness?tip.torque_N_m:0,min_triangle_area_m2:minArea,finite_page_crossing_pairs:page.crossings.length,finite_page_penetration_m:page.depth_m,
   max_crease_probe_fd_error_N:fd,scaled_crease_probe_fd_error:scale?fd/scale:0,max_combined_fd_error_N:combinedFD,rest_dihedral_deg:m.restDihedral*180/Math.PI};
  console.log(JSON.stringify(values));
 }
}
