import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildMesh,evaluate} from '../viewer/flexible.js';
const path=new URL('../results/soft-150-investigation.json',import.meta.url);
const data=JSON.parse(readFileSync(path));
// Count triangles crossing their own page plane inside the viewer's finite page.
// This is a post-processing diagnostic, not collision response or a full contact test.
for(const r of data.records) {
 const mesh=buildMesh(data.config,150,r.n),half=150*Math.PI/360;
 for(const id of mesh.pins) assert.deepEqual(r.positions.slice(id*3,id*3+3),mesh.reference.slice(id*3,id*3+3));
 const check=evaluate(mesh,r.positions,r.material),pinned=new Set(mesh.pins);
 const residual=Math.max(...mesh.areas.map((a,i)=>pinned.has(i)?0:Math.hypot(...check.gradient.slice(3*i,3*i+3))/a));
 assert.ok(Math.abs(residual-r.residual_N_m2)<1e-10);
 assert.equal(r.converged,residual<=r.settings.residual_tolerance_N_m2);
 assert.ok(Math.abs(check.energy-r.energies.total_J)<1e-15);
 assert.ok(Math.abs(r.energies.total_J-r.energies.gravity_J-r.energies.bending_J-r.energies.stretching_J)<1e-15);
 const size=Math.max(data.config.geometry.attachment_length_m,data.config.geometry.ridge_length_m);
 let crossing=0;
 for(const {ids,panel} of mesh.triangles) {
  const sign=panel===0?-1:1,p=ids.map(id=>r.positions.slice(id*3,id*3+3));
  const d=p.map(v=>v[2]*Math.sin(half)-sign*v[0]*Math.cos(half));
  if(Math.min(...d)>=-1e-7||Math.max(...d)<=1e-7)continue;
  let inside=false;
  for(let i=0;i<3;i++) {
   const j=(i+1)%3;if(d[i]*d[j]>=0)continue;
   const t=d[i]/(d[i]-d[j]),q=p[i].map((v,k)=>v+t*(p[j][k]-v));
   const radial=sign*q[0]*Math.sin(half)+q[2]*Math.cos(half);
   if(radial>1e-7&&radial<1.3*size-1e-7&&q[1]>-.35*size&&q[1]<1.45*size)inside=true;
  }
  if(inside)crossing++;
 }
 r.triangles_crossing_own_page=crossing;
}
writeFileSync(path,JSON.stringify(data,null,2)+'\n');
let md='# Investigating the soft 150° result\n\nRun `npm run investigate`. This keeps the existing material model and viewer unchanged. Full settings, positions, energies and diagnostics are in [the JSON](soft-150-investigation.json).\n\n';
md+='We repeated the original case (D = 0.000002 N·m, mass per area = 0.08 kg/m²) at six resolutions, using both the original force tolerance (0.005 N/m²) and a 100× tighter one (0.00005 N/m²). Tight runs allow 30,000 iterations, except n=24, capped at 4,000 to bound computation time. That case is reported as unconverged at the tighter tolerance. All other material settings stay the same.\n\n';
md+='## Mesh and stopping tolerance\n\n| n | RMS displacement, default (mm) | RMS displacement, tight (mm) | Tight residual (N/m²) | Tight converged | Ridge height, tight (mm) | Triangles crossing own page, tight |\n|---|---|---|---|---|---|---|\n';
for(const n of [4,6,8,12,16,24]) {
 const a=data.records.find(r=>r.n===n&&r.label==='default'),b=data.records.find(r=>r.n===n&&r.label==='tight');
 md+=`| ${n} | ${(a.rms_displacement_m*1000).toFixed(4)} | ${(b.rms_displacement_m*1000).toFixed(4)} | ${b.residual_N_m2.toExponential(2)} | ${b.converged?'yes':'NO ('+b.reason+')'} | ${(b.markers.ridge_tip[2]*1000).toFixed(4)} | ${b.triangles_crossing_own_page} |\n`;
}
md+='\n## Different starting shapes\n\nFor cross-starts, we interpolate the other mesh’s settled positions onto the target mesh and restore the exact page attachments. The original rest areas, lengths, and bending operators stay unchanged. Perturbations add deterministic displacements of up to 0.1 mm per free coordinate.\n\n| n | Start | RMS displacement (mm) | Total energy (µJ) | Ridge height (mm) | Converged |\n|---|---|---|---|---|---|\n';
for(const r of data.records.filter(r=>r.label!=='default'&&(r.n===4||r.n===8))) md+=`| ${r.n} | ${r.label} | ${(r.rms_displacement_m*1000).toFixed(3)} | ${(r.energies.total_J*1e6).toFixed(3)} | ${(r.markers.ridge_tip[2]*1000).toFixed(3)} | ${r.converged?'yes':'NO'} |\n`;
md+='\n## What this tells us\n\nThe original 68% jump is largely a change in which local equilibrium the solver reaches. On the same n=4 mesh, starting from the n=8 shape gives RMS displacement 12.84 mm instead of 7.49 mm, and lowers total energy from 34.05 to 9.82 µJ. So the coarse mesh can represent the flatter state too; its original start gets stuck in a higher-energy stationary shape. Small 0.1 mm perturbations still return to the original solutions, so this is not just random numerical noise. These checks do not prove a global minimum or establish stability under every perturbation.\n\nFor the flatter solutions, increasing resolution from n=8 to n=24 changes RMS displacement from 12.585 to 12.511 mm (about 0.6%). Tightening the force tolerance has a much smaller effect than the original 68% jump. The n=24 tight run remains above its stricter target, so it is not evidence of convergence to that tolerance.\n\nThe flatter states also cross the supporting pages. The solver has no contact term, so it accepts these shapes. Even good mesh agreement cannot make them reliable predictions of a physical pop-up. The useful finding is that initialization and missing contact matter here, not that real paper necessarily collapses into this shape.\n';
md+='\nThe page diagnostic counts triangles with vertices on both sides of their own page plane whose crossing lies within the finite page rectangle used by the viewer. It ignores near-zero distances within 0.1 µm. This is stronger evidence than merely finding a vertex below a page, but it is not a complete test of contact or self-intersections. Minimum triangle area ratios and edge strains are also saved; an area check alone cannot rule out inverted or intersecting triangles.\n';
writeFileSync(new URL('../results/soft-150-investigation.md',import.meta.url),md);
console.log(md);
