// SI units. Isometric quadratic bending + StVK membrane; docs/flexible-model.md.
import { solve } from './model.js';
import { butterflyTopology, butterflyOutline, butterflyLowerTip, butterflyUpperTip, locateMarker } from './butterfly.js';
import { boxTopology } from './boxes.js';
import { pyramidTopology } from './pyramid.js';
import { eiffelTopology } from './eiffel.js';
import { birdTopology } from './bird.js';
import { houseTopology } from './house.js';
import { finsTopology } from './fins.js';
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
const flexibleModels=new Map();
const legacyOrientation=Symbol('legacy fold orientation');

// A model provides a topology function and its fixed rest-pose opening.
export function registerFlexibleModel(id, definition) {
  if(typeof id!=='string'||!/^[a-z][a-z0-9-]*$/.test(id)||flexibleModels.has(id)||['triangle','butterfly','boxes','pyramid','eiffel','fins','bird','house','linkage'].includes(id))
    throw Error('Invalid or duplicate flexible model');
  if(typeof definition?.topology!=='function'||!Number.isFinite(definition.restOpening))
    throw Error('A flexible model needs topology and a finite rest opening');
  flexibleModels.set(id,definition);
}

export function registeredFlexibleModels() { return [...flexibleModels.entries()]; }

export const hasCreaseCapability = mesh => mesh?.creaseEnabled!==false && Boolean(mesh?.creases?.some(hinge=>(hinge.stiffness_scale??1)>0));

export function buildMesh(config, angle, resolution = 4, geometryType = 'triangle') {
  if (!Number.isInteger(resolution) || resolution < 2 || resolution > 24) throw Error('Resolution must be an integer from 2 to 24');
  const model=flexibleModels.get(geometryType);
  if(model) return buildLatticeMesh(model.topology,config,angle,resolution,model.mounting??geometryType,geometryType,model.restOpening);
  if(geometryType==='boxes')return buildBoxMesh(config,angle,resolution);
  if(geometryType==='pyramid')return buildLatticeMesh(pyramidTopology,config,angle,resolution,'box_pyramid','pyramid');
  if(geometryType==='eiffel')return buildLatticeMesh(eiffelTopology,config,angle,resolution,'eiffel_lattice','eiffel');
  if(geometryType==='fins')return buildLatticeMesh(finsTopology,config,angle,resolution,'hollow_fins','fins');
  if(geometryType==='bird')return buildLatticeMesh(birdTopology,config,angle,resolution,'waterbomb_strip_bird','bird');
  // The house's paper (no smoke, strip or tab); the viewer draws the rigid
  // house with houseMesh, which includes them.
  if(geometryType==='house')return buildLatticeMesh(houseTopology,config,angle,resolution,'house_box','house');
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
  const {reference,areas,edges,membranes,bends}=elasticTerms(vertices,triangles);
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
export function registerCreases({reference,triangles,edges}, declarations, rest=undefined) {
  const seen=new Set();
  const validVertex=id=>Number.isInteger(id)&&id>=0&&3*id+2<reference.length;
  return declarations.map(({edge,rest_rad,id,seam,facePair,stiffness_scale,box,fold,[legacyOrientation]:legacy})=>{
    if(!Array.isArray(edge)||edge.length!==2) throw Error('Crease edge must contain two vertex indices');
    const [a,b]=edge;
    const key=[Math.min(a,b),Math.max(a,b)].join(',');
    if(!validVertex(a)||!validVertex(b)||a===b)
      throw Error('Invalid or duplicate crease edge '+key);
    if(rest_rad!==undefined&&!Number.isFinite(rest_rad)) throw Error('Invalid crease rest angle');
    if(stiffness_scale!==undefined&&(!Number.isFinite(stiffness_scale)||stiffness_scale<0))
      throw Error('Invalid crease stiffness scale');
    let faces=edges ? (edges.get(key)??[]).map(({ti})=>triangles[ti])
      : triangles.filter(({ids})=>ids.includes(a)&&ids.includes(b));
    let ordered;
    if(facePair!==undefined) {
      if(!Array.isArray(facePair)||facePair.length!==2||facePair.some(face=>face==null)||facePair[0]===facePair[1])
        throw Error('Invalid crease face pair at edge '+key);
      ordered=facePair.map(face=>faces.filter(candidate=>candidate.face===face));
      if(ordered.some(matches=>matches.length!==1))
        throw Error('Ambiguous crease face pair at edge '+key);
      faces=ordered.flat();
    }
    if(faces.length!==2||faces.some(({ids,panel})=>ids.length!==3||
      new Set(ids).size!==3||!ids.every(validVertex)||panel==null)||faces[0].panel===faces[1].panel)
      throw Error('Crease must join exactly two distinct panels at edge '+key);
    const [left,right]=ordered ? faces : [
      faces.find(({ids})=>ids[(ids.indexOf(b)+1)%3]===a),
      faces.find(({ids})=>ids[(ids.indexOf(a)+1)%3]===b),
    ];
    if(!left||!right||(!legacy&&(left.ids[(left.ids.indexOf(b)+1)%3]!==a||
        right.ids[(right.ids.indexOf(a)+1)%3]!==b))) throw Error('Inconsistent winding at crease edge '+key);
    const ids=[a,b,left.ids.find(i=>i!==a&&i!==b),right.ids.find(i=>i!==a&&i!==b)];
    const hinge=dihedral(...ids.map(i=>point(reference,i)));
    if(new Set(ids).size!==4||!hinge) throw Error('Degenerate crease edge '+key);
    const stencilKey=key+':'+[ids[2],ids[3]].sort((u,v)=>u-v).join(',');
    if(seen.has(stencilKey)) throw Error('Invalid or duplicate crease edge '+key);
    seen.add(stencilKey);
    if(rest_rad===undefined&&rest) {
      rest_rad=dihedral(...ids.map(i=>rest[i]))?.angle;
      if(!Number.isFinite(rest_rad)) throw Error('Degenerate crease rest pose at edge '+key);
    }
    return {ids,length_m:hinge.le,...(rest_rad===undefined?{}:{rest_rad}),
      ...(id===undefined?{}:{id}),...(seam===undefined?{}:{seam}),
      ...(box===undefined?{}:{box}),...(fold===undefined?{}:{fold}),
      ...(facePair===undefined?{}:{facePair}),...(stiffness_scale===undefined?{}:{stiffness_scale})};
  });
}

// Rest metrics come from the prescribed rigid configuration at this angle.
function buildBoxMesh(config, angle, resolution) {
  if(resolution%2!==0)throw Error('Box meshes need an even resolution');
  const topology=boxTopology(config,angle,resolution);
  const {reference,areas,edges,membranes,bends}=elasticTerms(topology.vertices,topology.triangles);
  // One spring per fold segment, on the back fold (tab|top), corner fold
  // (top|front) and floor fold (front|tab). Each rest angle is that segment's
  // dihedral in the rigid 90° box, where the strip is creased as designed.
  const rest=boxTopology(config,90,resolution).vertices;
  const declarations=topology.corner_edges.flatMap((corner,box)=>[
    ['back',topology.attachment_edges[2*box],[2,0]],['corner',corner,[0,1]],['floor',topology.attachment_edges[2*box+1],[1,2]],
  ].flatMap(([fold,line,panels])=>line.slice(1).map((b,t)=>{
    const a=line[t],adjacent=edges.get([Math.min(a,b),Math.max(a,b)].join(','));
    return {edge:[a,b],box,fold,[legacyOrientation]:true,facePair:panels.map(panel=>adjacent.find(f=>f.panel===panel)?.ti)};
  })));
  // Box strips have panel numbers shared by all boxes. Triangle indices
  // identify their incident material faces without welding separate boxes.
  const faces=topology.triangles.map((triangle,face)=>({...triangle,face}));
  const creases=registerCreases({reference,triangles:faces,edges},declarations,rest);
  return {openingAngle:angle,resolution,mounting:'parallel_fold',geometry_type:'boxes',reference,triangles:topology.triangles,membranes,bends,areas,creases,corner_probes:topology.corner_probes,
    pins:topology.pins,ridge:[],maps:[],markers:topology.markers,uv:[],attachment_edges:topology.attachment_edges,
    free_boundaries:[],corner_edges:topology.corner_edges,tab_edges:topology.tab_edges,outline_uv:[]};
}

// Lattice pop-ups (box pyramid, Eiffel Tower) share the 45° hinge folding map;
// the bird uses the same fold bookkeeping for its strip folds, X-square and tabs.
// Creases: every segment of every fold the topology lists. Each rest angle is
// that segment's dihedral in the rigid model at crease_rest_opening_deg (180°:
// the shape as designed and creased).
function buildLatticeMesh(topologyOf, config, angle, resolution, mounting, geometryType,
    restOpening=config.crease_rest_opening_deg) {
  const topology=topologyOf(config,angle,resolution);
  if(flexibleModels.has(geometryType)) validateFlexibleTopology(topology);
  const {reference,areas,edges,membranes,bends}=elasticTerms(topology.vertices,topology.triangles);
  const declarations=topology.physicalFolds??[];
  const legacyFolds=topology.folds??[];
  const needsRest=legacyFolds.length||declarations.some(hinge=>hinge.rest_rad===undefined);
  const rest=needsRest?topologyOf(config,restOpening,resolution).vertices:undefined;
  // Legacy lattice declarations order joined faces by panel. Retain that
  // signed convention when passing the explicit pair to the shared validator.
  const segments=legacyFolds.flatMap(({line,box,fold,faces})=>line.slice(1).map((b,t)=>{
    const a=line[t], adjacent=edges.get([Math.min(a,b),Math.max(a,b)].join(','))??[];
    const ordered=adjacent.filter(f=>faces.includes(topology.triangles[f.ti].face)).sort((u,v)=>u.panel-v.panel);
    if(ordered.length!==2) throw Error('Ambiguous crease face pair');
    return {edge:[a,b],[legacyOrientation]:true,facePair:ordered.map(f=>topology.triangles[f.ti].face),box,fold};
  }));
  // A cross-panel triangulation edge alone is not proof of a physical fold.
  // Only explicit edges or the model's tagged physical fold paths are consumed.
  const creases=registerCreases({reference,triangles:topology.triangles,edges},
    [...segments,...declarations],rest);
  return {openingAngle:angle,resolution,mounting,geometry_type:geometryType,reference,triangles:topology.triangles,membranes,bends,areas,creases,
    creaseEnabled:topology.creaseEnabled??geometryType!=='bird',corner_probes:topology.corner_probes,
    pins:topology.pins,ridge:[],maps:[],markers:topology.markers??[],uv:[],attachment_edges:topology.attachment_edges??[],
    free_boundaries:[],corner_edges:topology.corner_edges,tab_edges:topology.tab_edges,outline_uv:[]};
}

function validateFlexibleTopology({vertices,triangles,pins,attachment_edges=[]}) {
  if(!Array.isArray(vertices)||!vertices.length||vertices.some(v=>!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite)))
    throw Error('Flexible topology needs finite three-dimensional vertices');
  const index=id=>Number.isInteger(id)&&id>=0&&id<vertices.length;
  if(!Array.isArray(pins)||!pins.every(index)||new Set(pins).size!==pins.length)
    throw Error('Invalid pinned vertices');
  const pinned=new Set(pins);
  if(!Array.isArray(attachment_edges)||!attachment_edges.every(edge=>Array.isArray(edge)&&edge.every(id=>pinned.has(id))))
    throw Error('Attachment paths must reference pinned vertices');
  if(!Array.isArray(triangles)||!triangles.length) throw Error('Flexible topology needs triangles');
  const seen=new Set(), used=new Set();
  for(const {ids,panel} of triangles) {
    if(!Array.isArray(ids)||ids.length!==3||!ids.every(index)||new Set(ids).size!==3||panel==null)
      throw Error('Invalid flexible triangle');
    const key=[...ids].sort((a,b)=>a-b).join(',');
    if(seen.has(key)) throw Error('Duplicate flexible triangle');
    seen.add(key);
    ids.forEach(id=>used.add(id));
    const [a,b,c]=ids.map(id=>vertices[id]);
    if(!(norm(cross(sub(b,a),sub(c,a)))>0)) throw Error('Degenerate flexible triangle');
  }
  if(used.size!==vertices.length) throw Error('Unreferenced flexible vertex');
}

function elasticTerms(vertices, triangles) {
  const reference=vertices.flat(), areas=Array(vertices.length).fill(0), edges=new Map();
  const membranes=triangles.map(({ids,panel},ti)=>{
    const [a,b,c]=ids.map(i=>vertices[i]), e1=sub(b,a),e2=sub(c,a);
    const l=norm(e1),u=dot(e1,e2)/l,v=norm(cross(e1,e2))/l, area=l*v/2;
    ids.forEach(id=>areas[id]+=area/3);
    for(let k=0;k<3;k++) {
      const i=ids[k],j=ids[(k+1)%3], opp=ids[(k+2)%3], key=[Math.min(i,j),Math.max(i,j)].join(',');
      if(!edges.has(key)) edges.set(key,[]);
      edges.get(key).push({i,j,opp,panel,ti,area,sheet:triangles[ti].sheet});
    }
    return { ids, area, inv:[1/l,-u/(l*v),0,1/v] };
  });
  const bends=[];
  // Where three or four faces meet (glued joints), triangles that carry a
  // `sheet` tag bend with the other triangle of their own sheet, so a wall or
  // fin stays one sheet across a joint. Untagged meshes are unaffected.
  const pairs=[...edges.values()].flatMap(adjacent=>{
    if(adjacent.length===2)return [adjacent];
    if(adjacent.length<3||adjacent.some(f=>f.sheet===undefined))return [];
    const sheets=new Map();
    for(const f of adjacent){if(!sheets.has(f.sheet))sheets.set(f.sheet,[]);sheets.get(f.sheet).push(f);}
    return [...sheets.values()].filter(group=>group.length===2);
  });
  for(const adjacent of pairs) {
    if(adjacent[0].panel!==adjacent[1].panel) continue;
    const [t,s]=adjacent, i=t.i,j=t.j,k=t.opp,l=s.opp;
    const [a,b,c,d]=[i,j,k,l].map(id=>vertices[id]);
    const ci=cot(sub(b,a),sub(c,a)), cj=cot(sub(a,b),sub(c,b));
    const di=cot(sub(b,a),sub(d,a)), dj=cot(sub(a,b),sub(d,b));
    bends.push({ ids:[i,j,k,l], K:[cj+dj,ci+di,-ci-cj,-di-dj], factor:3/(t.area+s.area) });
  }
  return {reference,areas,edges,membranes,bends};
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

// Box corner-fold openings in radians, one per box: the angle at the mid-span
// corner vertex between its neighbours one row into the top and the front.
// It equals the book angle in the rigid linkage (results/crease-resistance/boxes-cr1).
// A four-vertex probe [a, b, c, d] is instead the unsigned dihedral along a→b
// between the faces through c and d (the bird's folds).
export function measureCornerOpenings(mesh, positions) {
  return mesh.corner_probes?.map(probe=>{
    if(probe.length===4) {
      const [a,b,c,d]=probe.map(id=>point(positions,id)), e=sub(b,a), l=dot(e,e);
      const u=sub(sub(c,a),e.map(v=>v*dot(sub(c,a),e)/l)), v=sub(sub(d,a),e.map(w=>w*dot(sub(d,a),e)/l));
      return Math.atan2(norm(cross(u,v)),dot(u,v));
    }
    const [p,c,q]=probe;
    const u=sub(point(positions,p),point(positions,c)),v=sub(point(positions,q),point(positions,c));
    return Math.atan2(norm(cross(u,v)),dot(u,v));
  }) ?? null;
}

// Measure the tip-adjacent O–C hinge with the same orientation as the spring.
export function measureTipDihedral(mesh, positions) {
  const tip=mesh.creases?.at(-1);
  return tip ? dihedral(...tip.ids.map(id=>point(positions,id)))?.angle ?? null : null;
}

export function measureCreases(mesh,positions) {
  return (mesh.creases??[]).map(hinge=>dihedral(...hinge.ids.map(id=>point(positions,id)))?.angle??null);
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
  for(const {ids,length_m:length,rest_rad=mesh.restDihedral,stiffness_scale=1} of mesh.creases) {
    if(stiffness_scale===0) continue;
    if(!Number.isFinite(rest_rad)) throw Error('Invalid crease reference');
    const h=dihedral(...ids.map(id=>point(x,id)));
    if(!h) return {energy:Infinity,gradient:null,hinges:[]};
    const difference=h.angle-rest_rad;
    const delta=Math.atan2(Math.sin(difference),Math.cos(difference));
    // Squared wrapped displacement has no unique derivative at ±π.
    if(Math.PI-Math.abs(delta)<=32*Number.EPSILON) return {energy:Infinity,gradient:null,hinges:[]};
    const stiffness=k*length*stiffness_scale, derivative=stiffness*delta;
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
  const k=hasCreaseCapability(mesh)?creaseStiffness(material):0;
  if(k!==0) {
    const crease=evaluateCrease(mesh,x,k);
    if(!Number.isFinite(crease.energy)) return {energy:Infinity,gradient:null};
    energy+=crease.energy;
    for(let j=0;j<gradient.length;j++) gradient[j]+=crease.gradient[j];
    if(!Number.isFinite(energy) || !gradient.every(Number.isFinite)) return {energy:Infinity,gradient:null};
  }
  return {energy,gradient};
}

// Preconditioner: a positive-definite approximation of the elastic Hessian at
// the pose x (the rigid pose to start with), as a sparse Cholesky factor.
// Paper presets make the membrane up to ~1e5 times stiffer than bending,
// which plain L-BFGS cannot resolve; with this matrix as its initial inverse
// Hessian the solver sees a well-scaled problem. Membrane terms are the
// Gauss-Newton part with the small-strain moduli of the chosen law, bending
// is exact (quadratic), creases use their Gauss-Newton term, and a tiny
// diagonal shift keeps zero-stiffness hinge motions invertible.
// `contacts` lists vertices held against a page, each with the page's inward
// normal; their normal motion is stiffened so steps slide them along it.
export function restPreconditioner(mesh,material,x=mesh.reference,contacts=[]) {
  const V=mesh.reference.length/3,pinned=new Set(mesh.pins);
  const blocks=new Map(),add=(i,j,k,l,v)=>{
    // Every caller visits both (i,j) and (j,i); keep the lower blocks.
    if(i<j||pinned.has(i)||pinned.has(j)) return;
    const key=i*V+j;let b=blocks.get(key);
    if(!b) {b=new Float64Array(9);blocks.set(key,b);}
    b[k*3+l]+=v;
  };
  const addOuter=(ids,g,scale)=>{
    for(let a=0;a<ids.length;a++) for(let b=0;b<ids.length;b++)
      for(let k=0;k<3;k++) for(let l=0;l<3;l++) add(ids[a],ids[b],k,l,scale*g[a*3+k]*g[b*3+l]);
  };
  const neoHookean=material.membrane_model==='neo_hookean',Y=material.stretching_modulus_N_m,nu=material.poisson_ratio;
  const mu=neoHookean?Y/3:Y/(2*(1+nu)),lambda=neoHookean?2*mu:Y*nu/(1-nu*nu);
  for(const {ids,area,inv:[a,b,c,d]} of mesh.membranes) {
    const [p,q,r]=ids.map(i=>point(x,i)),e1=sub(q,p),e2=sub(r,p);
    const f1=e1.map((v,k)=>v*a+e2[k]*c),f2=e1.map((v,k)=>v*b+e2[k]*d);
    const g11=[...f1.map(v=>-(a+c)*v),...f1.map(v=>a*v),...f1.map(v=>c*v)];
    const g22=[...f2.map(v=>-(b+d)*v),...f2.map(v=>b*v),...f2.map(v=>d*v)];
    const g12=[0,1,2].flatMap(k=>[-(a+c)*f2[k]-(b+d)*f1[k]]).concat([0,1,2].map(k=>a*f2[k]+b*f1[k]),[0,1,2].map(k=>c*f2[k]+d*f1[k])).map(v=>v/2);
    addOuter(ids,g11,2*mu*area);addOuter(ids,g22,2*mu*area);addOuter(ids,g12,4*mu*area);
    addOuter(ids,g11.map((v,i)=>v+g22[i]),lambda*area);
  }
  for(const {ids,K,factor} of mesh.bends) {
    const coefficient=material.bending_stiffness_N_m*factor;
    for(let i=0;i<4;i++) for(let j=0;j<4;j++) for(let k=0;k<3;k++) add(ids[i],ids[j],k,k,coefficient*K[i]*K[j]);
  }
  const kc=hasCreaseCapability(mesh)?creaseStiffness(material):0;
  if(kc>0) for(const {ids,length_m:length,stiffness_scale=1} of mesh.creases) {
    if(stiffness_scale===0) continue;
    const h=1e-6*length,g=[];
    for(const id of ids) for(let k=0;k<3;k++) {
      const plus=[...x],minus=[...x];plus[id*3+k]+=h;minus[id*3+k]-=h;
      const ap=dihedral(...ids.map(i=>point(plus,i))),am=dihedral(...ids.map(i=>point(minus,i)));
      g.push(ap&&am?Math.atan2(Math.sin(ap.angle-am.angle),Math.cos(ap.angle-am.angle))/(2*h):0);
    }
    addOuter(ids,g,kc*length*stiffness_scale);
  }
  // Reverse Cuthill-McKee order of the free vertices keeps the factor banded.
  const neighbours=Array.from({length:V},()=>[]);
  for(const key of blocks.keys()) {const i=Math.floor(key/V),j=key%V;if(i!==j){neighbours[i].push(j);neighbours[j].push(i);}}
  const free=[...Array(V).keys()].filter(i=>!pinned.has(i)),seen=new Uint8Array(V),order=[];
  for(const start of [...free].sort((u,v)=>neighbours[u].length-neighbours[v].length)) {
    if(seen[start]) continue;
    seen[start]=1;const queue=[start];
    for(let head=0;head<queue.length;head++) {
      const v=queue[head];order.push(v);
      for(const u of neighbours[v].filter(u=>!seen[u]).sort((s,w)=>neighbours[s].length-neighbours[w].length)) {seen[u]=1;queue.push(u);}
    }
  }
  order.reverse();
  const position=new Int32Array(V).fill(-1);order.forEach((v,i)=>position[v]=i);
  const n=3*order.length,first=new Int32Array(n),start=new Int32Array(n+1);
  order.forEach((v,i)=>{const lowest=Math.min(i,...neighbours[v].map(u=>position[u]));for(let k=0;k<3;k++) first[3*i+k]=3*lowest;});
  for(let r=0;r<n;r++) start[r+1]=start[r]+r-first[r]+1;
  const L=new Float64Array(start[n]),at=(r,c)=>start[r]+c-first[r];
  let largest=0;
  for(const [key,b] of blocks) {
    const i=Math.floor(key/V),j=key%V,pi=position[i],pj=position[j];
    for(let k=0;k<3;k++) for(let l=0;l<3;l++) {
      if(i===j&&l>k) continue;
      let r=3*pi+k,c=3*pj+l;
      if(c>r) [r,c]=[c,r];
      L[at(r,c)]+=b[k*3+l];
      if(r===c) largest=Math.max(largest,L[at(r,c)]);
    }
  }
  for(const {id,normal} of contacts) {
    const p=position[id];
    if(p<0) continue;
    for(let k=0;k<3;k++) for(let l=0;l<=k;l++) L[at(3*p+k,3*p+l)]+=largest*normal[k]*normal[l];
  }
  const shift=1e-10*largest;
  for(let r=0;r<n;r++) {
    for(let c=first[r];c<=r;c++) {
      let s=L[at(r,c)];
      const from=Math.max(first[r],first[c]);
      for(let k=from;k<c;k++) s-=L[at(r,k)]*L[at(c,k)];
      if(c<r) L[at(r,c)]=s/L[at(c,c)];
      else L[at(r,r)]=Math.sqrt(Math.max(s+shift,shift));
    }
  }
  return g=>{
    const y=new Float64Array(n);
    order.forEach((v,i)=>{for(let k=0;k<3;k++) y[3*i+k]=g[3*v+k];});
    for(let r=0;r<n;r++) {let s=y[r];for(let c=first[r];c<r;c++) s-=L[at(r,c)]*y[c];y[r]=s/L[at(r,r)];}
    for(let r=n-1;r>=0;r--) {y[r]/=L[at(r,r)];const value=y[r];for(let c=first[r];c<r;c++) y[c]-=L[at(r,c)]*value;}
    const out=Array(g.length).fill(0);
    order.forEach((v,i)=>{for(let k=0;k<3;k++) out[3*v+k]=y[3*i+k];});
    return out;
  };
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
  if(!['none','rest_hessian',undefined].includes(settings.preconditioner)) throw Error('Unknown preconditioner');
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
  // Initial inverse Hessian: the factored rest-pose stiffness, or the legacy
  // scaled identity when settings.preconditioner is 'none'.
  // The factor is rebuilt at the current pose when the line search had to
  // shorten the step, when the contact set changes, or once the iterate has
  // moved a tenth of a mean edge from where it was built: rotated stiff panels
  // must also slide in-plane, which only the current tangent knows.
  const preconditioned=(settings.preconditioner??(['triangle','butterfly'].includes(mesh.geometry_type)?'none':'rest_hessian'))!=='none';
  // Each page is tested on its own: a vertex on the spine touches both.
  const pages=cosine===0?[1]:[1,-1];
  const touching=(positions,g)=>{
    const contacts=[];
    for(let i=0;i<positions.length;i+=3) {
      if(pinned.has(i/3)) continue;
      for(const side of pages) {
        const normal=[-side*cosine,0,sine];
        const gap=sine*positions[i+2]-side*cosine*positions[i];
        if(gap<=1e-12&&dot(normal,g.slice(i,i+3))>0) contacts.push({id:i/3,side,normal});
      }
    }
    return contacts;
  };
  const contactKey=list=>list.map(c=>c.id*2+(c.side>0)).join();
  let contacts=preconditioned?touching(x,current.gradient):[];
  let precondition=preconditioned?restPreconditioner(mesh,material,x,contacts):null,linearization=x;
  // Hinge motions have almost no elastic stiffness, so a preconditioned step
  // along them can be far too long; cap each step's largest vertex move at a
  // quarter of the mean edge length (a trust region in all but name).
  const edgeLengths=mesh.membranes.flatMap(({ids})=>[0,1,2].map(k=>norm(sub(point(x,ids[k]),point(x,ids[(k+1)%3])))));
  const maxMove=0.25*edgeLengths.reduce((s,v)=>s+v,0)/edgeLengths.length;
  const capped=direction=>{
    if(!precondition) return direction;
    // Vertices held against a page move only along it; on the spine,
    // held by both pages, they move only along the spine.
    for(let c=0;c<contacts.length;c++) {
      const {id,normal}=contacts[c];
      if(contacts[c+1]?.id===id) {direction[3*id]=0;direction[3*id+2]=0;c++;continue;}
      const along=direction[3*id]*normal[0]+direction[3*id+2]*normal[2];
      direction[3*id]-=along*normal[0];direction[3*id+2]-=along*normal[2];
    }
    let largest=0;
    for(let i=0;i<direction.length;i+=3) largest=Math.max(largest,Math.hypot(direction[i],direction[i+1],direction[i+2]));
    return largest>maxMove?direction.map(v=>v*maxMove/largest):direction;
  };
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
    let direction;
    if(precondition) direction=precondition(q);
    else {const last=history.at(-1), scale=last?dot(last.s,last.y)/dot(last.y,last.y):1/material.stretching_modulus_N_m;direction=q.map(v=>v*scale);}
    for(let i=0;i<history.length;i++) {const h=history[i],b=h.rho*dot(h.y,direction);direction=direction.map((v,k)=>v+h.s[k]*(alphas[i]-b));}
    direction=capped(direction.map(v=>-v));
    let slope=dot(current.gradient,direction);
    const steepest=()=>precondition?capped(precondition(grad).map(v=>-v)):grad.map(v=>-v*gradientStep);
    if(slope>=0) {history.length=0;direction=steepest();slope=dot(current.gradient,direction);}
    // Last resort: the projected gradient itself, which always descends.
    if(slope>=0&&precondition) {direction=capped(grad.map(v=>-v*gradientStep));slope=dot(current.gradient,direction);}
    let next,trial,accepted=false,shortened=false;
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
          if(Number.isFinite(next.energy)&&next.energy<=current.energy+settings.armijo*descent) {accepted=true;shortened=step<0.5||attempt>0;break;}
          // Stiff sheets reach the round-off floor of the energy long before
          // the force tolerance, so Armijo can no longer rank steps. With the
          // preconditioner, also accept Hager and Zhang's approximate Wolfe
          // step: energy unchanged within round-off and the slope along the
          // step reduced (from slope to between -0.9 and +0.8 of its size).
          if(precondition&&!clipped&&Number.isFinite(next.energy)&&next.gradient&&
              next.energy<=current.energy+1e-10*Math.abs(current.energy)) {
            const after=dot(next.gradient,direction);
            if(after>=0.9*slope&&after<=-0.8*slope) {accepted=true;shortened=step<0.5||attempt>0;break;}
          }
        }
        step*=0.5;
      }
      if(!accepted) {
        history.length=0;
        direction=steepest();
        slope=dot(current.gradient,direction);
      }
    }
    // If the preconditioned search stalls (usually at the round-off floor of
    // the energy, near convergence), continue with the unpreconditioned method.
    if(!accepted&&precondition) {precondition=null;history.length=0;contacts=[];continue;}
    if(!accepted) {reason='line_search_failed';break;}
    const nextGrad=project(next.gradient,trial),s=sub(trial,x),y=sub(nextGrad,grad),sy=dot(s,y);
    if(sy>1e-20) {history.push({s,y,rho:1/sy});if(history.length>settings.lbfgs_history) history.shift();}
    x=trial;grad=nextGrad;current=next;
    if(precondition) {
      let moved=0;
      for(let i=0;i<x.length;i+=3) moved=Math.max(moved,Math.hypot(x[i]-linearization[i],x[i+1]-linearization[i+1],x[i+2]-linearization[i+2]));
      const touched=touching(x,current.gradient);
      if(shortened||moved>0.4*maxMove||contactKey(touched)!==contactKey(contacts)) {
        contacts=touched;precondition=restPreconditioner(mesh,material,x,contacts);linearization=x;
      }
    }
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
  const stiffness=hasCreaseCapability(mesh)?creaseStiffness(material):0;
  const creaseAngles=measureCreases(mesh,result.positions);
  const reportedCreases=(mesh.creases??[]).map(({ids,rest_rad=mesh.restDihedral,stiffness_scale=1,...hinge},i)=>({
    ...hinge,vertex_ids:ids,rest_rad,stiffness_scale,stiffness_N_rad2:stiffness*stiffness_scale,segment_stiffness_N_m_rad2:stiffness*stiffness_scale*hinge.length_m,
    measurement_status:result.converged ? (creaseAngles[i]===null?'undefined':'available') : 'unconverged',
    ...(result.converged&&creaseAngles[i]!==null?{signed_dihedral_rad:creaseAngles[i]}:{}),
  }));
  return {schema_version:1,creases:reportedCreases,mounting:mesh.mounting,wing_opening_angle_deg:flexibleModels.has(mesh.geometry_type)?null:mesh.mounting==='spine_root_support'?angle*config.support.wing_opening_ratio:['parallel_fold','box_pyramid','eiffel_lattice','hollow_fins','waterbomb_strip_bird','house_smoke_tab','house_box'].includes(mesh.mounting)?null:angle,geometry_type:mesh.geometry_type,model:material.membrane_model==='neo_hookean'?'quadratic_bending_neo_hookean':'quadratic_bending_stvk_ideal_hinges',units:'SI',configuration:config,book_angle_deg:angle,
    material:{...material,crease_stiffness_N_rad2:stiffness},gravity_m_s2:gravity,mesh_resolution:mesh.resolution,solver_settings:{...settings},
    convergence:{converged:result.converged,reason:result.reason,iterations:result.iterations,residual_N_m2:result.residual_N_m2},
    computation_time_ms:computationMs,diagnostics:diagnostics(mesh,result.positions),
    landmarks:Object.keys(reference).map(name=>({name,reference_m:reference[name],deformed_m:deformed[name],displacement_m:norm(sub(deformed[name],reference[name]))})),
    mesh:{reference_positions_m:mesh.reference,deformed_positions_m:result.positions,triangles:mesh.triangles,pinned_vertex_ids:mesh.pins,support_vertex_ids:mesh.mounting==='spine_root_support'?mesh.pins:[],corner_fold_vertex_ids:mesh.corner_edges??[],glue_tab_vertex_ids:mesh.tab_edges??[],ridge_vertex_ids:mesh.ridge,attachment_edges:mesh.attachment_edges,free_boundaries:mesh.free_boundaries,material_coordinates_uv:mesh.uv,outline_uv:mesh.outline_uv,marker_definitions:mesh.markers},
    limitations:['Illustrative uncalibrated parameters; numerical experiment only','Frictionless page-plane constraints. No self-collision or finite-thickness contact.',mesh.mounting==='house_box'?'Local equilibrium from the rigid house initialization; no global minimum guarantee. The smoke, its strip and the tab are not modelled; the roof halves are separate along the side hips':mesh.mounting==='house_smoke_tab'?'Rigid house, roof, chimney and backdrop; the smoke height is set by the tab push (configuration.tab_push_m). The smoke, strip and tab are omitted from the separate flexible house model':mesh.mounting==='waterbomb_strip_bird'?'Rigid fold schedule fitted to the reference photos (see docs/bird.md); flexible solving is not offered for the bird. Frame: bottom page fixed flat, top page at the book angle':mesh.mounting==='eiffel_lattice'?'Local equilibrium from the rigid Eiffel Tower initialization; no global minimum guarantee':mesh.mounting==='hollow_fins'?'Local equilibrium from the rigid hollow-fin V-fold initialization; no global minimum guarantee':mesh.mounting==='box_pyramid'?'Local equilibrium from the rigid box-pyramid initialization; no global minimum guarantee':mesh.mounting==='parallel_fold'?'Local equilibrium from the rigid parallel-fold initialization; no global minimum guarantee':mesh.mounting!=='raised_vfold'?'Local equilibrium from body-mounted initialization; no global minimum guarantee':'Local equilibrium from rigid raised-branch initialization; no global minimum guarantee']};
}
export function reportCSV(reports) {
  const columns=['book_angle_deg','landmark','reference_x_m','reference_y_m','reference_z_m','deformed_x_m','deformed_y_m','deformed_z_m','displacement_m',
    'attachment_length_m','ridge_length_m','crease_angle_deg','mass_per_area_kg_m2','bending_stiffness_N_m','stretching_modulus_N_m','poisson_ratio','mesh_resolution','converged','iterations','residual_N_m2','computation_time_ms','frame','model','gravity_x_m_s2','gravity_y_m_s2','gravity_z_m_s2','solver_settings_json','convergence_reason','illustrative_uncalibrated','geometry_type','outline_uv_json','mounting','wing_opening_angle_deg','support_settings_json','crease_stiffness_N_rad2','membrane_model','thickness_m','density_kg_m3','young_modulus_Pa','creases_json'];
  const escape=v=>`"${String(v??'').replaceAll('"','""')}"`;
  const rows=reports.flatMap(r=>(r.landmarks.length?r.landmarks:[{}]).map(p=>[r.book_angle_deg,p.name,...(p.reference_m??Array(3)),...(p.deformed_m??Array(3)),p.displacement_m,
    r.configuration.geometry?.attachment_length_m,r.configuration.geometry?.ridge_length_m,r.configuration.geometry?.crease_angle_deg,
    r.material.mass_per_area_kg_m2,r.material.bending_stiffness_N_m,r.material.stretching_modulus_N_m,r.material.poisson_ratio,r.mesh_resolution,
    r.convergence.converged,r.convergence.iterations,r.convergence.residual_N_m2,r.computation_time_ms,r.configuration.frame,r.model,...r.gravity_m_s2,JSON.stringify(r.solver_settings),r.convergence.reason,r.material.illustrative_uncalibrated,r.geometry_type,JSON.stringify(r.mesh.outline_uv),r.mounting,r.wing_opening_angle_deg,JSON.stringify(r.configuration.support??{}),r.material.crease_stiffness_N_rad2,r.material.membrane_model,r.material.thickness_m,r.material.density_kg_m3,r.material.young_modulus_Pa,JSON.stringify(r.creases??[])]));
  return [columns,...rows].map(row=>row.map(escape).join(',')).join('\n')+'\n';
}
