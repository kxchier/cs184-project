import {readFileSync,writeFileSync} from 'node:fs';
import {buildMesh,equilibrium,defaultMaterial,defaultSolver,makeReport,reportCSV} from '../viewer/flexible.js';
const config=JSON.parse(readFileSync(new URL('../configs/baseline.json',import.meta.url)));
const butterflyConfig=JSON.parse(readFileSync(new URL('../configs/butterfly.json',import.meta.url)));
const reports=[];
for(const type of ['triangle','butterfly'])for(const n of (type==='butterfly'?[2,4]:[4,8]))for(const angle of [60,90,120,150]) {
 const activeConfig=type==='butterfly'?butterflyConfig:config;
 const settings={...defaultSolver,...activeConfig.solver_settings};
 const material={...defaultMaterial,...activeConfig.material_defaults};
 const mesh=buildMesh(activeConfig,angle,n,type),start=performance.now(),r=equilibrium(mesh,material,settings);
 const report=makeReport(activeConfig,angle,mesh,material,settings,r,performance.now()-start);
 const pinsExact=mesh.pins.every(id=>r.positions.slice(3*id,3*id+3).every((v,k)=>v===mesh.reference[3*id+k]));
 const half=angle*Math.PI/360,size=Math.max(config.geometry.attachment_length_m,config.geometry.ridge_length_m);
 let crossings=0;
 for(const {ids,panel}of mesh.triangles) {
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
  if(inside)crossings++;
 }
 report.checks={pinned_positions_exact:pinsExact,triangles_crossing_own_page:crossings,full_self_intersection_check:false};
 reports.push(report);
 console.log(type,n,angle,r.converged,r.residual_N_m2);
}
const save=(file,content)=>writeFileSync(new URL(`../results/${file}`,import.meta.url),content);
save('butterfly.json',JSON.stringify(reports,null,2)+'\n');save('butterfly.csv',reportCSV(reports));
let md='# Butterfly geometry checks\n\nRun `npm run butterfly-check`. Uses each geometry’s illustrative material preset: D=0.00002 N·m for triangles and D=0.0005 N·m for the free-wing butterfly. These are different assemblies and materials. The butterfly preset uses narrow body supports, a wing/book angle ratio of 0.65, a shorter body crease and a 16000-iteration limit; the triangular baseline keeps 30° and 6000 iterations. Both use the same force tolerance. These are uncalibrated numerical tests.\n\n| Geometry | n | Angle | Vertices | Triangles | Converged | Residual (N/m²) | Max displacement (mm) | Fixed positions exact | Triangles crossing own page |\n|---|---|---|---|---|---|---|---|---|---|\n';
for(const r of reports)md+=`| ${r.geometry_type} | ${r.mesh_resolution} | ${r.book_angle_deg}° | ${r.mesh.reference_positions_m.length/3} | ${r.mesh.triangles.length} | ${r.convergence.converged?'yes':'NO: '+r.convergence.reason} | ${r.convergence.residual_N_m2.toExponential(2)} | ${(r.diagnostics.max_displacement_m*1000).toFixed(3)} | ${r.checks.pinned_positions_exact?'yes':'NO'} | ${r.checks.triangles_crossing_own_page} |\n`;
md+='\nThe butterfly has 26 base triangles per wing, each subdivided into n² triangles. Its preview defaults to n=2. Only the narrow body support and crease are fixed; former page-edge attachments are removed. The support sets a wing angle equal to 0.65 times the book angle. This models a mounting fixture, not elastic crease resistance. Interpret only converged rows as settled numerical shapes. Differences between the n=2 and n=4 rows still require mesh-refinement work; force convergence alone is not mesh convergence. This is an uncalibrated preview.\n\nThe page-crossing diagnostic checks triangles straddling their own page plane, with intersections inside the finite page rectangle (0.1 µm sign tolerance). It misses coplanar overlaps, other-page intersections, and a wing lying wholly below its page. Contact and full self-intersection handling remain unsupported. At 0° the wings coincide. No physical validation is claimed.\n';
save('butterfly.md',md);
