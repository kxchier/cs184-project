// Hollow fins crease response: gravity-on OFF/ON pairs at 60°, 90°, 120° ×
// k = 0, 0.0003 N/rad², after the Butterfly CR3.1, Boxes CR1, Pyramid CR1 and
// Eiffel CR1 matrices. Uses the fins' own material preset and solver settings
// from configs/fins.json (16000 iterations: n = 2 at 60° with springs on needs
// more than the default 6000).
//
// Resolutions differ from the other packages. n = 2 meets the standard force
// tolerance (0.005 N/m²). At n = 4 the solver stalls just above it on the
// thin hollow bands, so n = 4 runs use 0.01 N/m² and up to 40000 iterations
// (60° with springs on needs about 25000), and are flagged
// (meets_standard_tolerance: false). n = 8 does not converge and is not run.
// See README.md.
// Usage: node reproduce.mjs [n angle] [--write]
// Prints one JSON line per run. With --write (full matrix only) it also
// rewrites measurements.json and measurements.csv next to this script.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {buildMesh,defaultMaterial,defaultSolver,equilibrium,evaluate,evaluateCrease,measureCornerOpenings} from '../../../viewer/flexible.js';
import {pageDirections} from '../../../viewer/boxes.js';
import {finOpening} from '../../../viewer/fins.js';

const rootUrl=new URL('../../../',import.meta.url), root=fileURLToPath(rootUrl), here=new URL('./',import.meta.url);
const config=JSON.parse(readFileSync(new URL('configs/fins.json',rootUrl)));
const fins=config.geometry.fins;
const resolutions=[2,4], openings=[60,90,120], k=3e-4, gravity=[0,0,-9.81];
const material={...defaultMaterial,...config.material_defaults}, settings={...defaultSolver,...config.solver_settings,preconditioner:'none'}; // as recorded
const standardTolerance=settings.residual_tolerance_N_m2;
// Relaxed tolerance and larger iteration budget per resolution (see the header).
const toleranceFor=n=>n===2?standardTolerance:0.01;
const iterationsFor=n=>n===2?settings.max_iterations:40000;
const flags=process.argv.slice(2).filter(a=>a.startsWith('--')), args=process.argv.slice(2).filter(a=>!a.startsWith('--')).map(Number);
assert.ok(args.length===0||(args.length===2&&resolutions.includes(args[0])&&openings.includes(args[1])),'Usage: node reproduce.mjs [2|4 60|90|120] [--write]');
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
  const [left,right]=pageDirections(angle);
  const pages=[[left,[left[2],0,-left[0]]],[right,[-right[2],0,right[0]]]];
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
  const mesh=buildMesh(config,angle,n,'fins'), pins=new Set(mesh.pins);
  const free=mesh.areas.map((_,i)=>i).filter(i=>!pins.has(i));
  const freeHinge=[...new Set(mesh.creases.flatMap(c=>c.ids.filter(id=>!pins.has(id))))];
  const restMesh=buildMesh(config,config.crease_rest_opening_deg,n,'fins');
  assert.equal(evaluateCrease(restMesh,restMesh.reference,k).energy,0);
  // Zero stiffness must reproduce the crease-free objective exactly.
  assert.deepEqual(evaluate(mesh,mesh.reference,{...material,crease_stiffness_N_rad2:0},gravity),evaluate(mesh,mesh.reference,material,gravity));
  const rigid=fins.map(fin=>degrees(finOpening(config,angle,fin)));
  let off;
  for(const stiffness of [0,k]) {
    const mat={...material,crease_stiffness_N_rad2:stiffness};
    const runSettings={...settings,residual_tolerance_N_m2:toleranceFor(n),max_iterations:iterationsFor(n)};
    const start=performance.now(),r=equilibrium(mesh,mat,runSettings,gravity),ms=performance.now()-start,x=r.positions;
    if(!stiffness)off=x;
    const spring=evaluateCrease(mesh,x,stiffness), probe=evaluateCrease(mesh,x,k), total=evaluate(mesh,x,mat,gravity);
    assert.equal(total.energy,r.energy_J);
    assert.ok(r.converged,`not converged: ${r.reason} after ${r.iterations} iterations`);
    const maxDiff=(ref,ids)=>Math.max(0,...ids.map(i=>norm(minus(vector(x,i),vector(ref,i)))));
    const pinDrift=maxDiff(mesh.reference,mesh.pins);
    assert.equal(pinDrift,0);assert.ok(x.every(Number.isFinite));
    const minArea=Math.min(...mesh.triangles.map(({ids:[a,b,c]})=>norm(cross(minus(vector(x,b),vector(x,a)),minus(vector(x,c),vector(x,a))))/2));
    assert.ok(minArea>0);
    // Central differences on every free hinge coordinate, at the probe stiffness.
    // The combined objective uses Richardson extrapolation of steps h and h/2:
    // on the short band edges plain central differences carry an O(h²) error of
    // ~2e-8 N at n = 4, which shrinks 4× per halving of h (see audit.md).
    let fd=0,scale=0,combined=0;const h=1e-7;
    const probeMat={...material,crease_stiffness_N_rad2:k},probeTotal=evaluate(mesh,x,probeMat,gravity);
    const central=(i,step)=>{const plus=x.slice(),less=x.slice();plus[i]+=step;less[i]-=step;
      return (evaluate(mesh,plus,probeMat,gravity).energy-evaluate(mesh,less,probeMat,gravity).energy)/(2*step);};
    for(const id of freeHinge)for(let d=0;d<3;d++) {
      const i=3*id+d,plus=x.slice(),less=x.slice();plus[i]+=h;less[i]-=h;
      const numeric=(evaluateCrease(mesh,plus,k).energy-evaluateCrease(mesh,less,k).energy)/(2*h);
      fd=Math.max(fd,Math.abs(numeric-probe.gradient[i]));scale=Math.max(scale,Math.abs(numeric),Math.abs(probe.gradient[i]));
      const both=(4*central(i,h/2)-central(i,h))/3;
      combined=Math.max(combined,Math.abs(both-probeTotal.gradient[i]));
    }
    assert.ok(fd<1e-10&&combined<1e-8,`finite differences ${fd} ${combined}`);
    assert.ok(spring.hinges.every(t=>t.torque_N_m*t.displacement_rad<=0));
    const free_gradient=stiffness?Math.max(0,...freeHinge.map(id=>norm(vector(spring.gradient,id)))):0;
    const page=pagePenetration(mesh,x,angle);
    const record={subdivisions_per_edge:n,book_opening_deg:angle,crease_stiffness_N_rad2:stiffness,solver_status:r.reason,
      residual_tolerance_N_m2:runSettings.residual_tolerance_N_m2,max_iterations:runSettings.max_iterations,meets_standard_tolerance:r.residual_N_m2<=standardTolerance,
      force_residual_N_m2:r.residual_N_m2,iterations:r.iterations,wall_time_s:ms/1000,crease_energy_J:spring.energy,total_energy_J:r.energy_J,
      probe_crease_energy_J:probe.energy};
    // Spring energy and starting offset by fold group (probe stiffness, so OFF runs report them too).
    for(const [group,test] of [['ridge',c=>c.fold==='ridge'],['hinge',c=>c.fold!=='ridge']]) {
      const ids=mesh.creases.map((c,i)=>test(c)?i:-1).filter(i=>i>=0);
      record[`${group}_crease_energy_J`]=ids.reduce((t,i)=>t+0.5*k*mesh.creases[i].length_m*probe.hinges[i].displacement_rad**2,0);
      record[`${group}_mean_abs_offset_deg`]=degrees(ids.reduce((t,i)=>t+Math.abs(probe.hinges[i].displacement_rad),0)/ids.length);
    }
    // Ridge opening: the dihedral between each fin's halves at mid-height.
    const on=measureCornerOpenings(mesh,x).map(degrees),offAngles=measureCornerOpenings(mesh,off).map(degrees);
    on.forEach((value,f)=>{
      record[`fin${f+1}_rigid_ridge_opening_deg`]=rigid[f];
      record[`fin${f+1}_ridge_opening_deg`]=value;
      record[`fin${f+1}_ridge_change_vs_off_deg`]=value-offAngles[f];
      record[`fin${f+1}_ridge_change_vs_rigid_deg`]=value-rigid[f];
    });
    // Apex sag: displacement of each ridge top from the rigid pose, and its vertical part.
    mesh.markers.filter(m=>m.name.endsWith('_apex')).forEach(m=>{
      const d=minus(vector(x,m.ids[0]),vector(mesh.reference,m.ids[0]));
      record[`${m.name}_sag_mm`]=1000*norm(d);
      record[`${m.name}_drop_mm`]=-1000*d[2];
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
  const paths=[...readdirSync(new URL('viewer/',rootUrl)).filter(f=>f.endsWith('.js')).sort().map(f=>`viewer/${f}`),'configs/fins.json'];
  const source_files=Object.fromEntries(paths.map(p=>[p,git('hash-object',p)]));
  const untracked=git('ls-files','--others','--exclude-standard','--',...paths);
  const out={experiment:'fins-CR1',schema_version:1,
    provenance:{source_files,source_uncommitted:Boolean(git('status','--porcelain','--',...paths))||Boolean(untracked),node:process.version,
      runtime_note:'Runs were sequential. Wall times are observations, not benchmark comparisons.'},
    configuration:{resolutions,book_openings_deg:openings,crease_stiffnesses_N_rad2:[0,k],material,gravity_m_s2:gravity,settings,
      residual_tolerance_by_resolution_N_m2:Object.fromEntries(resolutions.map(n=>[n,toleranceFor(n)])),
      max_iterations_by_resolution:Object.fromEntries(resolutions.map(n=>[n,iterationsFor(n)])),
      resolution_note:'n = 4 uses a relaxed force tolerance (0.01 N/m²) because the solver stalls just above 0.005 N/m² there; n = 8 does not converge and was not run.',
      geometry:config.geometry,rest_book_opening_deg:config.crease_rest_opening_deg,
      folds:[`1 ridge per fin (${fins.length})`,`2 glue hinges per fin (${2*fins.length})`]},
    records};
  writeFileSync(new URL('measurements.json',here),JSON.stringify(out,null,2)+'\n');
  const columns=Object.keys(records[0]);
  const csv=[columns.join(','),...records.map(r=>columns.map(c=>String(r[c])).join(','))].join('\n')+'\n';
  writeFileSync(new URL('measurements.csv',here),csv);
}
