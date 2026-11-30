import {readFileSync,writeFileSync} from 'node:fs';
import {buildMesh,equilibrium,evaluate,diagnostics,sampleMarkers,defaultMaterial,defaultSolver} from '../viewer/flexible.js';
const config=JSON.parse(readFileSync(new URL('../configs/baseline.json',import.meta.url)));
const material={...defaultMaterial,bending_stiffness_N_m:2e-6};
const tight={...defaultSolver,residual_tolerance_N_m2:0.00005,max_iterations:30000};
const records=[];
function run(n,settings,label,initial) {
  const mesh=buildMesh(config,150,n),start=performance.now();
  // Only the initial vector changes. Areas, rest metrics and bending operators stay fixed.
  const result=equilibrium(initial?{...mesh,reference:initial}:mesh,material,settings);
  const x=result.positions,markers=sampleMarkers(mesh,x),energies={};
  energies.total_J=evaluate(mesh,x,material).energy;
  energies.gravity_J=evaluate(mesh,x,{...material,bending_stiffness_N_m:0,stretching_modulus_N_m:0}).energy;
  energies.bending_J=evaluate(mesh,x,{...material,stretching_modulus_N_m:0},[0,0,0]).energy;
  energies.stretching_J=evaluate(mesh,x,{...material,bending_stiffness_N_m:0},[0,0,0]).energy;
  const half=150*Math.PI/360;
  let below=0,minPageDistance=0,minAreaRatio=Infinity;
  for(let side=0;side<2;side++) for(const id of new Set(mesh.triangles.filter(t=>t.panel===side).flatMap(t=>t.ids))) {
    const [px,py,pz]=x.slice(id*3,id*3+3),sign=side===0?-1:1;
    const distance=pz*Math.sin(half)-sign*px*Math.cos(half);
    const radial=sign*px*Math.sin(half)+pz*Math.cos(half);
    if(radial>=0&&radial<=0.13&&py>=-0.035&&py<=0.145) {if(distance < -1e-7)below++;minPageDistance=Math.min(minPageDistance,distance);}
  }
  for(let t=0;t<mesh.triangles.length;t++) {
    const [a,b,c]=mesh.triangles[t].ids.map(id=>x.slice(id*3,id*3+3));
    const u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);
    const area=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;
    minAreaRatio=Math.min(minAreaRatio,area/mesh.membranes[t].area);
  }
  const record={label,n,angle_deg:150,material,settings,iterations:result.iterations,converged:result.converged,residual_N_m2:result.residual_N_m2,reason:result.reason,time_ms:performance.now()-start,...diagnostics(mesh,x),energies,markers,below_own_page_vertex_samples:below,min_own_page_distance_m:minPageDistance,min_triangle_area_ratio:minAreaRatio,positions:x};
  records.push(record);writeFileSync(new URL('../results/soft-150-investigation.json',import.meta.url),JSON.stringify({config,node:process.version,records},null,2)+'\n');console.log(JSON.stringify({...record,positions:undefined,material:undefined,settings:undefined,markers:{ridge_tip:markers.ridge_tip}}));
  return {mesh,result};
}
for(const n of [4,6,8,12,16,24]) {run(n,defaultSolver,'default');run(n,n===24?{...tight,max_iterations:4000}:tight,'tight');}
// Warm-start the coarse mesh with a barycentric sample of the fine equilibrium.
function transfer(source,x,target) {
  function sample(side,u,v) {
    const n=source.resolution,map=source.maps[side];let i=Math.min(Math.floor(u*n),n-1),j=Math.min(Math.floor(v*n),n-1);
    if(i+j>=n){if(i>0)i--;else j--;}
    const a=u*n-i,b=v*n-j;
    const ids=a+b<=1+1e-12?[map.get(`${i},${j}`),map.get(`${i+1},${j}`),map.get(`${i},${j+1}`)]:[map.get(`${i+1},${j}`),map.get(`${i+1},${j+1}`),map.get(`${i},${j+1}`)];
    const weights=a+b<=1+1e-12?[1-a-b,a,b]:[1-b,a+b-1,1-a];
    return [0,1,2].map(k=>ids.reduce((s,id,t)=>s+weights[t]*x[id*3+k],0));
  }
  const initial=[...target.reference];
  target.maps.forEach((map,side)=>{for(const [key,id]of map){const [i,j]=key.split(',').map(Number);initial.splice(id*3,3,...sample(side,i/target.resolution,j/target.resolution));}});
  target.pins.forEach(id=>initial.splice(id*3,3,...target.reference.slice(id*3,id*3+3)));
  return initial;
}
const four=records.find(r=>r.n===4&&r.label==='tight'),eight=records.find(r=>r.n===8&&r.label==='tight');
run(4,tight,'from_n8',transfer(buildMesh(config,150,8),eight.positions,buildMesh(config,150,4)));
run(8,tight,'from_n4',transfer(buildMesh(config,150,4),four.positions,buildMesh(config,150,8)));
// Small deterministic disturbances test whether the rigid start picks one special solution.
for(const n of [4,8])for(const sign of [-1,1]) {
  const mesh=buildMesh(config,150,n),pins=new Set(mesh.pins);
  const initial=mesh.reference.map((v,k)=>pins.has(Math.floor(k/3))?v:v+sign*0.0001*Math.sin(k*1.37));
  run(n,tight,`perturb_${sign}`,initial);
}
writeFileSync(new URL('../results/soft-150-investigation.json',import.meta.url),JSON.stringify({config,node:process.version,records},null,2)+'\n');
