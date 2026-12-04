// Flapping bird crease response: gravity-on OFF/ON pairs, mirroring the
// Butterfly CR3.1, Boxes CR1, Pyramid CR1 and Eiffel CR1 matrices (n = 2, 4, 8
// × 60°, 90°, 120° × k = 0, 0.0003 N/rad²). Uses the bird's own material preset
// and solver settings from configs/bird.json (including its opt-in diagonal
// preconditioner). Frame: bottom page fixed flat, top page at the book angle. Runs that stop before the force
// tolerance are recorded with their status, not discarded.
// Usage: node reproduce.mjs [n angle] [--write]
// Prints one JSON line per run. With --write (full matrix only) it also
// rewrites measurements.json and measurements.csv next to this script.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {buildMesh,defaultMaterial,defaultSolver,equilibrium,evaluate,evaluateCrease,measureCornerOpenings} from '../../../viewer/flexible.js';
import {birdAngles} from '../../../viewer/bird.js';

const rootUrl=new URL('../../../',import.meta.url), root=fileURLToPath(rootUrl), here=new URL('./',import.meta.url);
const config=JSON.parse(readFileSync(new URL('configs/bird.json',rootUrl)));
const resolutions=[2,4,8], openings=[60,90,120], k=3e-4, gravity=[0,0,-9.81];
const material={...defaultMaterial,...config.material_defaults}, settings={...defaultSolver,...config.solver_settings};
const flags=process.argv.slice(2).filter(a=>a.startsWith('--')), args=process.argv.slice(2).filter(a=>!a.startsWith('--')).map(Number);
assert.ok(args.length===0||(args.length===2&&resolutions.includes(args[0])&&openings.includes(args[1])),'Usage: node reproduce.mjs [2|4|8 60|90|120] [--write]');
const write=flags.includes('--write');
assert.ok(!write||args.length===0,'--write needs the full matrix');

const vector=(x,i)=>x.slice(3*i,3*i+3);
const minus=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const norm=a=>Math.hypot(...a);
const degrees=r=>r*180/Math.PI;

// Finite-page check: depth of free vertices behind either page plane, counting
// only points whose projection lies on the drawn page rectangle.
function pagePenetration(mesh,x,angle) {
  const size=0.1,length=1.3*size,yMin=-0.35*size,yMax=1.45*size;
  // Bottom page fixed in z = 0; top page along (cos θ, 0, sin θ).
  const t=angle*Math.PI/180;
  const pages=[[[1,0,0],[0,0,1]],[[Math.cos(t),0,Math.sin(t)],[Math.sin(t),0,-Math.cos(t)]]];
  const pins=new Set(mesh.pins);let depth=0,count=0;
  mesh.areas.forEach((_,i)=>{
    if(pins.has(i))return;
    const p=vector(x,i);
    for(const [along,inward] of pages) {
      const r=dot(p,along),d=dot(p,inward);
      if(r>=0&&r<=length&&p[1]>=yMin&&p[1]<=yMax&&d<-1e-9){depth=Math.max(depth,-d);count++;}
    }
  });
  return {depth,count};
}

const records=[];
const cases=args.length?[args]:resolutions.flatMap(n=>openings.map(angle=>[n,angle]));
for(const [n,angle] of cases) {
  const mesh=buildMesh(config,angle,n,'bird'), pins=new Set(mesh.pins);
  const free=mesh.areas.map((_,i)=>i).filter(i=>!pins.has(i));
  const freeHinge=[...new Set(mesh.creases.flatMap(c=>c.ids.filter(id=>!pins.has(id))))];
  const restMesh=buildMesh(config,config.crease_rest_opening_deg,n,'bird');
  assert.equal(evaluateCrease(restMesh,restMesh.reference,k).energy,0);
  // Zero stiffness must reproduce the crease-free objective exactly.
  assert.deepEqual(evaluate(mesh,mesh.reference,{...material,crease_stiffness_N_rad2:0},gravity),evaluate(mesh,mesh.reference,material,gravity));
  const rigid=Object.values(birdAngles(config,angle)).map(degrees);
  let off;
  for(const stiffness of [0,k]) {
    const mat={...material,crease_stiffness_N_rad2:stiffness};
    const start=performance.now(),r=equilibrium(mesh,mat,settings,gravity),ms=performance.now()-start,x=r.positions;
    if(!stiffness)off=x;
    const spring=evaluateCrease(mesh,x,stiffness), probe=evaluateCrease(mesh,x,k), total=evaluate(mesh,x,mat,gravity);
    assert.equal(total.energy,r.energy_J);
    const maxDiff=(ref,ids)=>Math.max(0,...ids.map(i=>norm(minus(vector(x,i),vector(ref,i)))));
    const pinDrift=maxDiff(mesh.reference,mesh.pins);
    assert.equal(pinDrift,0);assert.ok(x.every(Number.isFinite));
    const minArea=Math.min(...mesh.triangles.map(({ids:[a,b,c]})=>norm(cross(minus(vector(x,b),vector(x,a)),minus(vector(x,c),vector(x,a))))/2));
    assert.ok(minArea>0);
    // Central differences on every free hinge coordinate, at the probe stiffness.
    let fd=0,scale=0,combined=0;const h=1e-7;
    const probeMat={...material,crease_stiffness_N_rad2:k},probeTotal=evaluate(mesh,x,probeMat,gravity);
    for(const id of freeHinge)for(let d=0;d<3;d++) {
      const i=3*id+d,plus=x.slice(),less=x.slice();plus[i]+=h;less[i]-=h;
      const numeric=(evaluateCrease(mesh,plus,k).energy-evaluateCrease(mesh,less,k).energy)/(2*h);
      fd=Math.max(fd,Math.abs(numeric-probe.gradient[i]));scale=Math.max(scale,Math.abs(numeric),Math.abs(probe.gradient[i]));
      const both=(evaluate(mesh,plus,probeMat,gravity).energy-evaluate(mesh,less,probeMat,gravity).energy)/(2*h);
      combined=Math.max(combined,Math.abs(both-probeTotal.gradient[i]));
    }
    assert.ok(fd<1e-10&&combined<1e-8,`finite differences ${fd} ${combined}`);
    assert.ok(spring.hinges.every(t=>t.torque_N_m*t.displacement_rad<=0));
    const free_gradient=stiffness?Math.max(0,...freeHinge.map(id=>norm(vector(spring.gradient,id)))):0;
    const page=pagePenetration(mesh,x,angle);
    const record={subdivisions_per_edge:n,book_opening_deg:angle,crease_stiffness_N_rad2:stiffness,solver_status:r.reason,
      force_residual_N_m2:r.residual_N_m2,iterations:r.iterations,wall_time_s:ms/1000,crease_energy_J:spring.energy,total_energy_J:r.energy_J,
      probe_crease_energy_J:probe.energy};
    const on=measureCornerOpenings(mesh,x).map(degrees),offAngles=measureCornerOpenings(mesh,off).map(degrees);
    // Probes at the shoulder: body fold, top-page wing joint, wing fold.
    on.forEach((value,c)=>{
      const name=['body_fold','wing_joint','wing_fold'][c];
      record[`${name}_rigid_deg`]=rigid[c];
      record[`${name}_opening_deg`]=value;
      record[`${name}_change_vs_off_deg`]=value-offAngles[c];
      record[`${name}_change_vs_rigid_deg`]=value-rigid[c];
    });
    mesh.markers.filter(m=>m.ids.length).forEach(m=>{
      record[`${m.name}_sag_mm`]=1000*norm(minus(vector(x,m.ids[0]),vector(mesh.reference,m.ids[0])));
    });
    Object.assign(record,{max_displacement_from_rigid_mm:1000*maxDiff(mesh.reference,free),max_displacement_from_off_mm:1000*maxDiff(off,free),
      max_pin_drift_m:pinDrift,min_triangle_area_m2:minArea,free_hinge_vertices:freeHinge.length,crease_segments:mesh.creases.length,
      max_free_crease_gradient_N:free_gradient,finite_page_penetration_m:page.depth,finite_page_penetrating_vertices:page.count,
      max_crease_probe_fd_error_N:fd,scaled_crease_probe_fd_error:scale?fd/scale:0,max_combined_fd_error_N:combined});
    console.log(JSON.stringify(record));
    records.push(record);
  }
}

if(write) {
  const git=(...a)=>{try{return execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim();}catch{return null;}};
  // Git blob hashes of the exact source files used, computed from the working
  // tree. Compare with `git rev-parse <commit>:<path>`; they stay valid across
  // squashes and rebases and do not depend on the source being committed.
  const paths=[...readdirSync(new URL('viewer/',rootUrl)).filter(f=>f.endsWith('.js')).sort().map(f=>`viewer/${f}`),'configs/bird.json'];
  const source_files=Object.fromEntries(paths.map(p=>[p,git('hash-object',p)]));
  const out={experiment:'bird-CR1',schema_version:1,
    provenance:{source_files,source_uncommitted:Boolean(git('status','--porcelain','--',...paths)),node:process.version,
      runtime_note:'Runs were sequential. Wall times are observations, not benchmark comparisons.'},
    configuration:{resolutions,book_openings_deg:openings,crease_stiffnesses_N_rad2:[0,k],material,gravity_m_s2:gravity,settings,
      geometry:config.geometry,rest_book_opening_deg:config.crease_rest_opening_deg,
      frame:config.frame,
      folds:['body fold (O to the head)','wing fold (shoulder to the wing fold tip)','2 wing glue joints on the body halves','2 body glue lines on the pages'],
      unsprung:[]},
    records};
  writeFileSync(new URL('measurements.json',here),JSON.stringify(out,null,2)+'\n');
  const columns=Object.keys(records[0]);
  const csv=[columns.join(','),...records.map(r=>columns.map(c=>String(r[c])).join(','))].join('\n')+'\n';
  writeFileSync(new URL('measurements.csv',here),csv);
}
