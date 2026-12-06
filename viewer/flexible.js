// SI units. Isometric quadratic bending + StVK membrane; docs/flexible-model.md.
import { solve } from './model.js';
import { butterflyTopology, butterflyOutline, butterflyLowerTip, butterflyUpperTip, locateMarker } from './butterfly.js';
export const defaultMaterial = { mass_per_area_kg_m2: 0.08, bending_stiffness_N_m: 0.00002,
  stretching_modulus_N_m: 100, poisson_ratio: 0.3, illustrative_uncalibrated: true };
export const defaultSolver = { max_iterations: 6000, residual_tolerance_N_m2: 0.005,
  lbfgs_history: 12, max_line_search: 40, armijo: 0.0001 };
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
const sub = (a,b) => a.map((v,i) => v-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm = a => Math.sqrt(dot(a,a));
const point = (x,i) => x.slice(3*i,3*i+3);
const mix = (a,b,c,u,v) => a.map((x,k) => x*(1-u-v)+b[k]*u+c[k]*v);
const cot = (a,b) => dot(a,b)/norm(cross(a,b));

export function supportsButterflyCrease(resolution,mounting) {
  return resolution===2&&mounting==='spine_root_support';
}

export function buildMesh(config, angle, resolution = 4, geometryType = 'triangle') {
  if (!Number.isInteger(resolution) || resolution < 2 || resolution > 24) throw Error('Resolution must be an integer from 2 to 24');
  const p = solve(config, angle).landmarks_m;
  if(!['triangle','butterfly'].includes(geometryType))throw Error('Unknown geometry type');
  const mounting=geometryType==='butterfly'?(config.mounting??'spine'):'raised_vfold';
  if(!['spine','raised_vfold','spine_root_support'].includes(mounting))throw Error('Unknown mounting');
  if(mounting==='spine_root_support') {
    const ratio=config.support?.wing_opening_ratio,width=config.support?.root_width_u;
    if(!Number.isFinite(ratio)||ratio<=0||ratio>=1||!Number.isFinite(width)||width<=0||width>=0.3)throw Error('Invalid body support settings');
    Object.assign(p,solve(config,angle*ratio).landmarks_m);
  }
  if(mounting!=='raised_vfold')p.ridge_tip=[0,config.geometry.ridge_length_m,0];
  let butterflyRestVertices;
  let vertices=[], triangles=[], pins=new Set(), ridge=new Map(), maps=[], uv=[], attachment_edges,free_boundaries;
  if(geometryType==='butterfly') {
    const topology=butterflyTopology(resolution);
    const spineOffset = config.support?.spine_offset_m ?? 0;
    if (!Number.isFinite(spineOffset)) throw Error('Invalid butterfly spine offset');
    const place=landmarks=>topology.vertices.map(({u, v, side}) => {
      const [x, y, z] = mix(landmarks.spine_origin, landmarks[side === 0 ? 'left_wing_tip' : 'right_wing_tip'], landmarks.ridge_tip, u, v);
      return [x, y + spineOffset, z];
    });
    vertices=place(p);
    if(supportsButterflyCrease(resolution,mounting)) {
      const rest=solve(config,90*config.support.wing_opening_ratio).landmarks_m;
      rest.ridge_tip=[0,config.geometry.ridge_length_m,0];
      butterflyRestVertices=place(rest);
    }
    uv=topology.vertices.map(({u,v})=>[u,v]);
    triangles=topology.triangles;maps=topology.maps;pins=new Set(topology.pins);
    ridge=new Map(topology.ridge.map((id,i)=>[i,id]));
    if(mounting==='spine')topology.ridge.forEach(id=>pins.add(id));
    if(mounting==='spine_root_support')topology.vertices.forEach(({u},id)=>{if(u<=config.support.root_width_u+1e-12)pins.add(id);});
    attachment_edges=topology.attachment_edges;free_boundaries=topology.free_boundaries;
  } else {
  for (let side=0; side<2; side++) {
    const map=new Map(); maps.push(map);
    const tip=p[side===0?'left_wing_tip':'right_wing_tip'];
    for (let j=0;j<=resolution;j++) for (let i=0;i<=resolution-j;i++) {
      let id;
      if (i===0 && ridge.has(j)) id=ridge.get(j);
      else { id=vertices.length; vertices.push(mix(p.spine_origin,tip,p.ridge_tip,i/resolution,j/resolution)); uv.push([i/resolution,j/resolution]); }
      if(i===0) ridge.set(j,id);
      if(j===0) pins.add(id);
      map.set(`${i},${j}`,id);
    }
    for(let j=0;j<resolution;j++) for(let i=0;i<resolution-j;i++) {
      const add=(ids)=>triangles.push({ids:side===0?ids:[...ids].reverse(),panel:side});
      add([map.get(`${i},${j}`),map.get(`${i+1},${j}`),map.get(`${i},${j+1}`)]);
      if(i+j<resolution-1) add([map.get(`${i+1},${j}`),map.get(`${i+1},${j+1}`),map.get(`${i},${j+1}`)]);
    }
  }
  attachment_edges=maps.map(map=>Array.from({length:resolution+1},(_,i)=>map.get(`${i},0`)));
  free_boundaries=maps.map(map=>Array.from({length:resolution+1},(_,i)=>map.get(`${i},${resolution-i}`)));
  }
  const reference=vertices.flat(), areas=Array(vertices.length).fill(0), edges=new Map();
  const membranes=triangles.map(({ids,panel},ti)=>{
    const [a,b,c]=ids.map(i=>vertices[i]), e1=sub(b,a),e2=sub(c,a);
    const l=norm(e1),u=dot(e1,e2)/l,v=norm(cross(e1,e2))/l, area=l*v/2;
    ids.forEach(id=>areas[id]+=area/3);
    for(let k=0;k<3;k++) {
      const i=ids[k],j=ids[(k+1)%3], opp=ids[(k+2)%3], key=[Math.min(i,j),Math.max(i,j)].join(',');
      if(!edges.has(key)) edges.set(key,[]);
      edges.get(key).push({i,j,opp,panel,ti,area});
    }
    return { ids, area, inv:[1/l,-u/(l*v),0,1/v] };
  });
  const bends=[];
  for(const adjacent of edges.values()) {
    if(adjacent.length!==2 || adjacent[0].panel!==adjacent[1].panel) continue;
    const [t,s]=adjacent, i=t.i,j=t.j,k=t.opp,l=s.opp;
    const [a,b,c,d]=[i,j,k,l].map(id=>vertices[id]);
    const ci=cot(sub(b,a),sub(c,a)), cj=cot(sub(a,b),sub(c,b));
    const di=cot(sub(b,a),sub(d,a)), dj=cot(sub(a,b),sub(d,b));
    bends.push({ ids:[i,j,k,l], K:[cj+dj,ci+di,-ci-cj,-di-dj], factor:3/(t.area+s.area) });
  }
  // Fixed material coordinates; the free-boundary midpoint is sampled by rest arc length.
  let midpoint=[0.5,0.5];
  if(geometryType==='butterfly') {
    const path=free_boundaries[0],lengths=path.slice(1).map((id,i)=>norm(sub(vertices[id],vertices[path[i]])));
    let remaining=lengths.reduce((a,b)=>a+b,0)/2;
    for(let i=0;i<lengths.length;i++) {
      if(remaining<=lengths[i]) {const t=remaining/lengths[i];midpoint=uv[path[i]].map((v,k)=>v*(1-t)+uv[path[i+1]][k]*t);break;}
      remaining-=lengths[i];
    }
  }
  const [tipU,tipV]=geometryType==='butterfly'?butterflyLowerTip:[1,0];
  const definitions=[
    {name:'spine_origin',panel:0,u:0,v:0}, {name:'left_wing_tip',panel:0,u:tipU,v:tipV},
    {name:'right_wing_tip',panel:1,u:tipU,v:tipV}, {name:'ridge_tip',panel:0,u:0,v:1},
    {name:'left_interior',panel:0,u:1/3,v:1/3}, {name:'right_interior',panel:1,u:1/3,v:1/3},
    {name:'left_free_midpoint',panel:0,u:midpoint[0],v:midpoint[1]}, {name:'right_free_midpoint',panel:1,u:midpoint[0],v:midpoint[1]},
  ];
  if(geometryType==='butterfly')definitions.push({name:'left_outer_tip',panel:0,u:butterflyUpperTip[0],v:butterflyUpperTip[1]},{name:'right_outer_tip',panel:1,u:butterflyUpperTip[0],v:butterflyUpperTip[1]});
  const markers=definitions.map(marker=>locateMarker(marker,uv,triangles));
  const ridgeIds=[...ridge.values()];
  let creaseReference={};
  if(geometryType==='triangle'||butterflyRestVertices) {
    const creases=registerCreases({reference,triangles},
      ridgeIds.slice(1).map((j,k)=>({edge:[ridgeIds[k],j]})));
    let restDihedral;
    if(butterflyRestVertices) {
      restDihedral=dihedral(...creases[0].ids.map(id=>butterflyRestVertices[id]))?.angle;
    } else {
      const rest=solve(config,90).landmarks_m;
      restDihedral=dihedral(rest.spine_origin,rest.ridge_tip,rest.left_wing_tip,rest.right_wing_tip)?.angle;
    }
    creaseReference={creases,restDihedral};
  }
  return {...creaseReference,openingAngle:angle,resolution,mounting,geometry_type:geometryType, reference, triangles, membranes,bends,areas,pins:[...pins],ridge:ridgeIds,maps,markers,uv,attachment_edges,free_boundaries,
    outline_uv:geometryType==='butterfly'?butterflyOutline.map(p=>p.map(v=>v/100)):[[0,0],[1,0],[0,1]]};
}

// The declared edge orders the hinge. Its left face traverses b to a.
export function registerCreases({reference,triangles}, declarations) {
  const seen=new Set();
  const validVertex=id=>Number.isInteger(id)&&id>=0&&3*id+2<reference.length;
  return declarations.map(({edge,rest_rad,id})=>{
    if(!Array.isArray(edge)||edge.length!==2) throw Error('Crease edge must contain two vertex indices');
    const [a,b]=edge;
    const key=[Math.min(a,b),Math.max(a,b)].join(',');
    if(!validVertex(a)||!validVertex(b)||a===b||seen.has(key))
      throw Error('Invalid or duplicate crease edge '+key);
    seen.add(key);
    if(rest_rad!==undefined&&!Number.isFinite(rest_rad)) throw Error('Invalid crease rest angle');
    const faces=triangles.filter(({ids})=>ids.includes(a)&&ids.includes(b));
    if(faces.length!==2||faces.some(({ids,panel})=>ids.length!==3||
      new Set(ids).size!==3||!ids.every(validVertex)||panel==null)||faces[0].panel===faces[1].panel)
      throw Error('Crease must join exactly two distinct panels at edge '+key);
    const left=faces.find(({ids})=>ids[(ids.indexOf(b)+1)%3]===a);
    const right=faces.find(({ids})=>ids[(ids.indexOf(a)+1)%3]===b);
    if(!left||!right) throw Error('Inconsistent winding at crease edge '+key);
    const ids=[a,b,left.ids.find(i=>i!==a&&i!==b),right.ids.find(i=>i!==a&&i!==b)];
    const hinge=dihedral(...ids.map(i=>point(reference,i)));
    if(new Set(ids).size!==4||!hinge) throw Error('Degenerate crease edge '+key);
    return {ids,length_m:hinge.le,...(rest_rad===undefined?{}:{rest_rad}),...(id===undefined?{}:{id})};
  });
}

// Left face traverses the ridge C to O, right face traverses it O to C.
function dihedral(a,b,c,d) {
  const e=sub(b,a), u=sub(c,a), v=sub(d,a);
  const l=cross(u,e), r=cross(e,v);
  const le=norm(e), ll=norm(l), lr=norm(r);
  // Reject hinges whose direction or face normal has collapsed at the
  // local edge scale. This is a relative floating-point guard, in SI units.
  const scale=Math.max(le,norm(u),norm(v));
  const tolerance=32*Number.EPSILON;
  if(!Number.isFinite(scale) || !Number.isFinite(ll) || !Number.isFinite(lr) ||
      !(le>tolerance*scale && ll>tolerance*le*norm(u) && lr>tolerance*le*norm(v))) return null;
  const edge=e.map(x=>x/le), left=l.map(x=>x/ll), right=r.map(x=>x/lr);
  const axis=cross(left,right), sin=dot(edge,axis), cos=dot(left,right);
  const angle=Math.atan2(sin,cos);
  return {angle,e,u,v,le,ll,lr,edge,left,right,axis,sin,cos};
}

// Measure the tip-adjacent O–C hinge with the same orientation as the spring.
export function measureTipDihedral(mesh, positions) {
  const tip=mesh.creases?.at(-1);
  return tip ? dihedral(...tip.ids.map(id=>point(positions,id)))?.angle ?? null : null;
}

function creaseStiffness(material) {
  const k=material.crease_stiffness_N_rad2===undefined?0:material.crease_stiffness_N_rad2;
  if(!Number.isFinite(k) || k<0) throw Error('Invalid crease_stiffness_N_rad2');
  return k;
}

export function evaluateCrease(mesh,x,k) {
  if(!Number.isFinite(k) || k<0) throw Error('Invalid crease_stiffness_N_rad2');
  const gradient=Array(x.length).fill(0), hinges=[];
  let energy=0;
  if(k===0) return {energy,gradient,hinges};
  if(!mesh.creases?.length) throw Error('Invalid crease reference');
  for(const {ids,length_m:length,rest_rad=mesh.restDihedral} of mesh.creases) {
    if(!Number.isFinite(rest_rad)) throw Error('Invalid crease reference');
    const h=dihedral(...ids.map(id=>point(x,id)));
    if(!h) return {energy:Infinity,gradient:null,hinges:[]};
    const difference=h.angle-rest_rad;
    const delta=Math.atan2(Math.sin(difference),Math.cos(difference));
    // Squared wrapped displacement has no unique derivative at ±π.
    if(Math.PI-Math.abs(delta)<=32*Number.EPSILON) return {energy:Infinity,gradient:null,hinges:[]};
    const stiffness=k*length, derivative=stiffness*delta;
    energy+=derivative*delta/2;
    hinges.push({angle_rad:h.angle, displacement_rad:delta, torque_N_m:-derivative});

    // Reverse differentiate atan2, the three normalizations, then the
    // two cross products. E, U and V below are adjoints of e, u and v.
    const {e,u,v,le,ll,lr,edge,left,right,axis,sin,cos}=h;
    const weight=derivative/(sin*sin+cos*cos);
    const normalizedAdjoint=(unit,length,adjoint)=>{
      const parallel=dot(unit,adjoint);
      return adjoint.map((value,j)=>(value-parallel*unit[j])*weight/length);
    };
    const edgeAdjoint=normalizedAdjoint(edge,le,axis.map(value=>cos*value));
    const leftAdjoint=normalizedAdjoint(left,ll,cross(right,edge).map((value,j)=>cos*value-sin*right[j]));
    const rightAdjoint=normalizedAdjoint(right,lr,cross(edge,left).map((value,j)=>cos*value-sin*left[j]));
    const fromLeft=cross(leftAdjoint,u), fromRight=cross(v,rightAdjoint);
    const E=edgeAdjoint.map((value,j)=>value+fromLeft[j]+fromRight[j]);
    const U=cross(e,leftAdjoint), V=cross(rightAdjoint,e);
    for(let j=0;j<3;j++) {
      gradient[3*ids[0]+j]-=E[j]+U[j]+V[j];
      gradient[3*ids[1]+j]+=E[j];
      gradient[3*ids[2]+j]+=U[j];
      gradient[3*ids[3]+j]+=V[j];
    }
  }
  if(!Number.isFinite(energy) || !gradient.every(Number.isFinite)) return {energy:Infinity,gradient:null,hinges:[]};
  return {energy,gradient,hinges};
}

export function evaluate(mesh,x,material,gravity=[0,0,-9.81]) {
  const gradient=Array(x.length).fill(0); let energy=0;
  const neoHookean = material.membrane_model === 'neo_hookean';
  const Y=material.stretching_modulus_N_m,nu=material.poisson_ratio;
  const mu=neoHookean ? Y/3 : Y/(2*(1+nu));
  const lambda=Y*nu/(1-nu*nu);
  for(const {ids,area,inv:[a,b,c,d]} of mesh.membranes) {
    const [p,q,r]=ids.map(i=>point(x,i)), e1=sub(q,p),e2=sub(r,p);
    const f1=e1.map((v,k)=>v*a+e2[k]*c),f2=e1.map((v,k)=>v*b+e2[k]*d);
    const c11 = dot(f1, f1), c22 = dot(f2, f2), c12 = dot(f1, f2);
    let s11, s22, s12;
    if (neoHookean) {
      // Incompressibility eliminates the thickness stretch: lambda_z² = 1/det(C).
      const detC = c11 * c22 - c12 * c12;
      if (!(detC > 1e-12) || !Number.isFinite(detC)) return { energy: Infinity, gradient };
      const inverseDet = 1 / detC;
      energy += area * mu / 2 * (c11 + c22 + inverseDet - 3);
      const inverseDetSquared = inverseDet ** 2;
      s11 = mu * (1 - c22 * inverseDetSquared);
      s22 = mu * (1 - c11 * inverseDetSquared);
      s12 = mu * c12 * inverseDetSquared;
    } else {
      const E11=(c11-1)/2,E22=(c22-1)/2,E12=c12/2,tr=E11+E22;
      energy+=area*(mu*(E11*E11+E22*E22+2*E12*E12)+lambda*tr*tr/2);
      s11=2*mu*E11+lambda*tr;s22=2*mu*E22+lambda*tr;s12=2*mu*E12;
    }
    for(let k=0;k<3;k++) {
      const p1=f1[k]*s11+f2[k]*s12,p2=f1[k]*s12+f2[k]*s22;
      const gq=area*(p1*a+p2*b),gr=area*(p1*c+p2*d);
      gradient[ids[1]*3+k]+=gq;gradient[ids[2]*3+k]+=gr;gradient[ids[0]*3+k]-=gq+gr;
    }
  }
  for(const {ids,K,factor} of mesh.bends) {
    const coefficient=material.bending_stiffness_N_m*factor;
    for(let k=0;k<3;k++) {
      const value=ids.reduce((s,id,i)=>s+K[i]*x[id*3+k],0);
      energy+=coefficient*value*value/2;
      ids.forEach((id,i)=>gradient[id*3+k]+=coefficient*K[i]*value);
    }
  }
  mesh.areas.forEach((area,i)=>{
    const mass=area*material.mass_per_area_kg_m2;
    for(let k=0;k<3;k++) {energy-=mass*gravity[k]*x[i*3+k];gradient[i*3+k]-=mass*gravity[k];}
  });
  const k=mesh.creases?.length?creaseStiffness(material):0;
  if(k!==0) {
    const crease=evaluateCrease(mesh,x,k);
    if(!Number.isFinite(crease.energy)) return {energy:Infinity,gradient:null};
    energy+=crease.energy;
    for(let j=0;j<gradient.length;j++) gradient[j]+=crease.gradient[j];
    if(!Number.isFinite(energy) || !gradient.every(Number.isFinite)) return {energy:Infinity,gradient:null};
  }
  return {energy,gradient};
}

function validateSettings(material,settings,gravity) {
  for(const key of ['mass_per_area_kg_m2','bending_stiffness_N_m','stretching_modulus_N_m'])
    if(!Number.isFinite(material[key]) || material[key]<0 || (key==='stretching_modulus_N_m' && material[key]===0)) throw Error(`Invalid ${key}`);
  const membrane = material.membrane_model ?? 'stvk';
  if (!['stvk', 'neo_hookean'].includes(membrane)) throw Error('Unknown membrane model');
  if (membrane === 'neo_hookean') {
    if (material.poisson_ratio !== 0.5) throw Error('Incompressible membrane requires ν = 0.5');
  } else if (!Number.isFinite(material.poisson_ratio) || material.poisson_ratio < 0 || material.poisson_ratio >= 0.5) {
    throw Error('Poisson ratio must be in [0,0.5)');
  }
  for(const key of ['max_iterations','lbfgs_history','max_line_search'])
    if(!Number.isInteger(settings[key])||settings[key]<1) throw Error(`Invalid ${key}`);
  if(!Number.isFinite(settings.residual_tolerance_N_m2)||settings.residual_tolerance_N_m2<=0||!Number.isFinite(settings.armijo)||settings.armijo<=0||settings.armijo>=1) throw Error('Invalid solver tolerance or Armijo setting');
  if(gravity.length!==3||!gravity.every(Number.isFinite)) throw Error('Invalid gravity vector');
}

// The intersection of the two interior page half-spaces is convex, so
// constraining every vertex also keeps each whole triangle above the pages.
function constrainToPages(x, z, sine, cosine) {
  const lateral = Math.abs(x);
  if (z>=0 && sine*z >= cosine*lateral) return [x,z];
  const alongPage = Math.max(0,sine*lateral+cosine*z);
  return [Math.sign(x)*sine*alongPage,cosine*alongPage];
}

export function* relax(mesh, material=defaultMaterial, settings=defaultSolver, gravity=[0,0,-9.81]) {
  validateSettings(material,settings,gravity);
  const pinned=new Set(mesh.pins), history=[]; let x=[...mesh.reference], current=evaluate(mesh,x,material,gravity);
  if(current.gradient===null) throw Error('Invalid initial crease configuration');
  const half=mesh.openingAngle*Math.PI/360;
  const sine=Math.sin(half),cosine=mesh.openingAngle===180?0:Math.cos(half);
  const gradientStep=1/material.stretching_modulus_N_m;
  const project=(g,positions)=>{
    const gradient=g.map((v,k)=>pinned.has(Math.floor(k/3))?0:v);
    for(let i=0;i<positions.length;i+=3) {
      if(pinned.has(i/3)) continue;
      const x=positions[i]-gradientStep*g[i],z=positions[i+2]-gradientStep*g[i+2];
      if(z>=0 && sine*z>=cosine*Math.abs(x)) continue;
      const [px,pz]=constrainToPages(x,z,sine,cosine);
      gradient[i]=(positions[i]-px)/gradientStep;
      gradient[i+2]=(positions[i+2]-pz)/gradientStep;
    }
    return gradient;
  };
  const residual=g=>Math.max(...mesh.areas.map((area,i)=>pinned.has(i)?0:Math.hypot(...g.slice(i*3,i*3+3))/area));
  let grad=project(current.gradient,x),iteration=0, reason='iteration_limit';
  for(;iteration<settings.max_iterations;iteration++) {
    const res=residual(grad);
    if(res<=settings.residual_tolerance_N_m2) {reason='force_residual';break;}
    let q=[...grad],alphas=[];
    for(let i=history.length-1;i>=0;i--) {const h=history[i],a=h.rho*dot(h.s,q);alphas[i]=a;q=q.map((v,k)=>v-a*h.y[k]);}
    const last=history.at(-1), scale=last?dot(last.s,last.y)/dot(last.y,last.y):1/material.stretching_modulus_N_m;
    let direction=q.map(v=>v*scale);
    for(let i=0;i<history.length;i++) {const h=history[i],b=h.rho*dot(h.y,direction);direction=direction.map((v,k)=>v+h.s[k]*(alphas[i]-b));}
    direction=direction.map(v=>-v);
    let slope=dot(current.gradient,direction);
    if(slope>=0) {history.length=0;direction=grad.map(v=>-v/material.stretching_modulus_N_m);slope=dot(current.gradient,direction);}
    let next,trial,accepted=false;
    for(let attempt=0;attempt<2&&!accepted;attempt++) {
      let step=1;
      for(let ls=0;ls<settings.max_line_search;ls++) {
        trial=x.map((v,k)=>v+step*direction[k]);
        let clipped=false;
        for(let i=0;i<trial.length;i+=3) {
          if(pinned.has(i/3)||(trial[i+2]>=0 && sine*trial[i+2]>=cosine*Math.abs(trial[i]))) continue;
          [trial[i],trial[i+2]]=constrainToPages(trial[i],trial[i+2],sine,cosine);
          clipped=true;
        }
        const descent=clipped?dot(current.gradient,sub(trial,x)):step*slope;
        if(descent<0) {
          next=evaluate(mesh,trial,material,gravity);
          if(Number.isFinite(next.energy)&&next.energy<=current.energy+settings.armijo*descent) {accepted=true;break;}
        }
        step*=0.5;
      }
      if(!accepted) {
        history.length=0;
        direction=grad.map(v=>-v*gradientStep);
        slope=dot(current.gradient,direction);
      }
    }
    if(!accepted) {reason='line_search_failed';break;}
    const nextGrad=project(next.gradient,trial),s=sub(trial,x),y=sub(nextGrad,grad),sy=dot(s,y);
    if(sy>1e-20) {history.push({s,y,rho:1/sy});if(history.length>settings.lbfgs_history) history.shift();}
    x=trial;grad=nextGrad;current=next;
    if(iteration%25===0) yield {iteration:iteration+1,residual_N_m2:residual(grad)};
  }
  const res=residual(grad);
  return { positions:x, iterations:iteration, residual_N_m2:res, converged:res<=settings.residual_tolerance_N_m2,
    reason:res<=settings.residual_tolerance_N_m2?'force_residual':reason, energy_J:current.energy };
}
export function equilibrium(mesh,material=defaultMaterial,settings=defaultSolver,gravity=[0,0,-9.81]) {
  const iterator=relax(mesh,material,settings,gravity);let step;do{step=iterator.next();}while(!step.done);return step.value;
}
export function sampleMarkers(mesh,x) {
  return Object.fromEntries(mesh.markers.map(({name,ids,weights})=>[name,[0,1,2].map(k=>ids.reduce((s,id,i)=>s+weights[i]*x[id*3+k],0))]));
}
export function diagnostics(mesh,x) {
  let maxStretch=0,sumStretch=0,count=0,areaSum=0,sumDisplacement=0,maxDisplacement=0;
  const edges=new Set();
  for(const {ids} of mesh.triangles) for(let k=0;k<3;k++) {
    const i=ids[k],j=ids[(k+1)%3],key=[Math.min(i,j),Math.max(i,j)].join(',');if(edges.has(key))continue;edges.add(key);
    const strain=norm(sub(point(x,i),point(x,j)))/norm(sub(point(mesh.reference,i),point(mesh.reference,j)))-1;
    maxStretch=Math.max(maxStretch,Math.abs(strain));sumStretch+=strain*strain;count++;
  }
  mesh.areas.forEach((a,i)=>{const d=norm(sub(point(x,i),point(mesh.reference,i)));sumDisplacement+=a*d*d;areaSum+=a;maxDisplacement=Math.max(maxDisplacement,d);});
  return { rms_displacement_m:Math.sqrt(sumDisplacement/areaSum), max_displacement_m:maxDisplacement,
    max_abs_edge_strain:maxStretch,rms_edge_strain:Math.sqrt(sumStretch/count) };
}
export function makeReport(config,angle,mesh,material,settings,result,computationMs,gravity=[0,0,-9.81]) {
  const reference=sampleMarkers(mesh,mesh.reference),deformed=sampleMarkers(mesh,result.positions);
  const stiffness=mesh.creases?.length?creaseStiffness(material):0;
  return {schema_version:1,mounting:mesh.mounting,wing_opening_angle_deg:mesh.mounting==='spine_root_support'?angle*config.support.wing_opening_ratio:angle,geometry_type:mesh.geometry_type,model:material.membrane_model==='neo_hookean'?'quadratic_bending_neo_hookean':'quadratic_bending_stvk_ideal_hinges',units:'SI',configuration:config,book_angle_deg:angle,
    material:{...material,crease_stiffness_N_rad2:stiffness},gravity_m_s2:gravity,mesh_resolution:mesh.resolution,solver_settings:{...settings},
    convergence:{converged:result.converged,reason:result.reason,iterations:result.iterations,residual_N_m2:result.residual_N_m2},
    computation_time_ms:computationMs,diagnostics:diagnostics(mesh,result.positions),
    landmarks:Object.keys(reference).map(name=>({name,reference_m:reference[name],deformed_m:deformed[name],displacement_m:norm(sub(deformed[name],reference[name]))})),
    mesh:{reference_positions_m:mesh.reference,deformed_positions_m:result.positions,triangles:mesh.triangles,pinned_vertex_ids:mesh.pins,support_vertex_ids:mesh.mounting==='spine_root_support'?mesh.pins:[],ridge_vertex_ids:mesh.ridge,attachment_edges:mesh.attachment_edges,free_boundaries:mesh.free_boundaries,material_coordinates_uv:mesh.uv,outline_uv:mesh.outline_uv,marker_definitions:mesh.markers},
    limitations:['Illustrative uncalibrated parameters; numerical experiment only','Frictionless page-plane constraints. No self-collision or finite-thickness contact.',mesh.mounting!=='raised_vfold'?'Local equilibrium from body-mounted initialization; no global minimum guarantee':'Local equilibrium from rigid raised-branch initialization; no global minimum guarantee']};
}
export function reportCSV(reports) {
  const columns=['book_angle_deg','landmark','reference_x_m','reference_y_m','reference_z_m','deformed_x_m','deformed_y_m','deformed_z_m','displacement_m',
    'attachment_length_m','ridge_length_m','crease_angle_deg','mass_per_area_kg_m2','bending_stiffness_N_m','stretching_modulus_N_m','poisson_ratio','mesh_resolution','converged','iterations','residual_N_m2','computation_time_ms','frame','model','gravity_x_m_s2','gravity_y_m_s2','gravity_z_m_s2','solver_settings_json','convergence_reason','illustrative_uncalibrated','geometry_type','outline_uv_json','mounting','wing_opening_angle_deg','support_settings_json','crease_stiffness_N_rad2','membrane_model','thickness_m','density_kg_m3','young_modulus_Pa'];
  const escape=v=>`"${String(v??'').replaceAll('"','""')}"`;
  const rows=reports.flatMap(r=>r.landmarks.map(p=>[r.book_angle_deg,p.name,...p.reference_m,...p.deformed_m,p.displacement_m,
    r.configuration.geometry.attachment_length_m,r.configuration.geometry.ridge_length_m,r.configuration.geometry.crease_angle_deg,
    r.material.mass_per_area_kg_m2,r.material.bending_stiffness_N_m,r.material.stretching_modulus_N_m,r.material.poisson_ratio,r.mesh_resolution,
    r.convergence.converged,r.convergence.iterations,r.convergence.residual_N_m2,r.computation_time_ms,r.configuration.frame,r.model,...r.gravity_m_s2,JSON.stringify(r.solver_settings),r.convergence.reason,r.material.illustrative_uncalibrated,r.geometry_type,JSON.stringify(r.mesh.outline_uv),r.mounting,r.wing_opening_angle_deg,JSON.stringify(r.configuration.support??{}),r.material.crease_stiffness_N_rad2,r.material.membrane_model,r.material.thickness_m,r.material.density_kg_m3,r.material.young_modulus_Pa]));
  return [columns,...rows].map(row=>row.map(escape).join(',')).join('\n')+'\n';
}
