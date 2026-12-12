import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import {buildMesh,equilibrium,evaluate,evaluateCrease,measureCornerOpenings,makeReport,reportCSV,sampleMarkers,defaultMaterial,defaultSolver} from '../viewer/flexible.js';
import {validateHouse,bookFrame,housePose,houseParts,houseMesh,smokeRest,smokeTravel,stripRuns,piecePoly,houseTopology} from '../viewer/house.js';
const config=JSON.parse(readFileSync(new URL('../configs/house.json',import.meta.url)));
const g=config.geometry,travel=smokeTravel(g);
const dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dist=(a,b)=>norm(sub(a,b));
const close=(a,b,tol=1e-12)=>assert.ok(dist(a,b)<=tol,`${a} vs ${b}`);
const point=(x,i)=>x.slice(3*i,3*i+3);
const pushed=t=>({...config,tab_push_m:t});
const angles=[0,5,15,30,60,90,120,150,170,180];
const pushes=[0,travel/2,travel];

test('house configuration validates and rejects bad values',()=>{
 validateHouse(config);
 assert.equal(config.default_opening_deg,180);
 const bad=(key,value)=>({...config,geometry:{...g,[key]:{...g[key],...value}}});
 assert.throws(()=>validateHouse({...config,model:'other'}),/Unsupported/);
 assert.throws(()=>validateHouse(bad('house',{side_m:0})),/side_m/);
 assert.throws(()=>validateHouse(bad('chimney',{width_m:0.03})),/third/);
 assert.throws(()=>validateHouse(bad('smoke',{outline:[[-0.009,0],[0.004,0],[0,0.01]]})),/inside the chimney/);
 assert.throws(()=>validateHouse(bad('strip',{turn_a_m:0.02})),/turn_a_m/);
 assert.throws(()=>validateHouse(bad('backdrop',{y_m:0.05})),/behind the house/);
 assert.throws(()=>validateHouse(bad('backdrop',{left:[{color:'#00ff00',poly:[[-0.01,0],[0.01,0],[0,0.01]]}]})),/u ≥ 0/);
 assert.throws(()=>validateHouse(pushed(-0.001)),/tab_push_m/);
 assert.throws(()=>validateHouse(pushed(travel+0.001)),/tab_push_m/);
 validateHouse(pushed(travel));
});

test('house frame: 45° glue lines in the pages, a common vertical, square at 180°',()=>{
 for(const angle of angles) {
  const f=bookFrame(angle);
  for(const v of [f.dL,f.dR,f.r])assert.ok(Math.abs(norm(v)-1)<1e-12);
  // Glue lines lie in their pages, 45° from the spine.
  assert.ok(Math.abs(dot(f.dL,f.nL))<1e-12&&Math.abs(dot(f.dR,f.nR))<1e-12);
  assert.ok(Math.abs(f.dL[1]-Math.SQRT1_2)<1e-12&&Math.abs(f.dR[1]-Math.SQRT1_2)<1e-12);
  // The vertical is perpendicular to both, so every wall is a rectangle.
  assert.ok(Math.abs(dot(f.r,f.dL))<1e-12&&Math.abs(dot(f.r,f.dR))<1e-12);
 }
 const f=bookFrame(180);
 close(f.r,[0,0,1]);assert.ok(Math.abs(dot(f.dL,f.dR))<1e-12);
});

test('roof closes into the pyramid at 180° and its faces stay rigid',()=>{
 const P=housePose(config,180),{side_m:s,wall_height_m:H,roof_height_m:h,y_m}=g.house;
 const apex=[0,y_m+s*Math.SQRT1_2,H+h];
 close(P.apexF,apex);close(P.apexB,apex);
 for(const angle of angles) {
  const Q=housePose(config,angle);
  // Each hip keeps its paper angle with both eaves.
  for(const [hip,a,b] of [[Q.hipF,Q.f.dL,Q.f.dR],[Q.hipB,Q.f.dL,Q.f.dR]]) {
   assert.ok(Math.abs(Math.abs(dot(hip,a))-Math.cos(Q.beta))<1e-12,`${angle}°`);
   assert.ok(Math.abs(Math.abs(dot(hip,b))-Math.cos(Q.beta))<1e-12,`${angle}°`);
  }
 }
 // Away from 180° the front and back roof halves part (they do not stretch).
 assert.ok(dist(housePose(config,90).apexF,housePose(config,90).apexB)>0.005);
});

test('every part is an isometric copy of its flat paper at every angle',()=>{
 for(const angle of angles)for(const t of pushes) {
  for(const part of houseParts(pushed(t),angle,false).parts)for(const {poly} of part.polys) {
   poly.forEach((p,i)=>{const q=poly[(i+1)%poly.length],r=poly[(i+2)%poly.length];
    assert.ok(Math.abs(dist(part.map(p),part.map(q))-Math.hypot(q[0]-p[0],q[1]-p[1]))<1e-12,`${part.name} ${angle}°`);
    assert.ok(Math.abs(dist(part.map(p),part.map(r))-Math.hypot(r[0]-p[0],r[1]-p[1]))<1e-12,`${part.name} ${angle}°`);});
  }
 }
});

// With the tab fully in, the raised cloud overshoots the front edge below
// about 73° (by 9.2 mm when closed): pull the tab before closing the book.
// Pushes up to 29 mm fit at every angle.
const fits=(t,angle)=>t<=0.029||angle>=73;
test('smoke raised past 29 mm overshoots the front edge only below 73°',()=>{
 const front=(t,angle)=>{const smoke=houseParts(pushed(t),angle,false).parts.find(p=>p.name==='smoke');return Math.min(...g.smoke.outline.map(p=>smoke.map(p)[1]));};
 assert.ok(front(travel,73)>=-0.035&&front(travel,72)<-0.035);
 assert.ok(Math.abs(front(travel,0)+0.035+0.0092)<0.0001);
 assert.ok(front(0.029,0)>=-0.035);
});

test('house stays inside the book, on the pages, and folds flat',()=>{
 for(const angle of [...angles,45,75,105,135])for(const t of [...pushes,0.029])if(fits(t,angle)) {
  const {parts,pose}=houseParts(pushed(t),angle,false),f=pose.f;
  for(const part of parts)for(const {poly} of part.polys)for(const p of poly) {
   const X=part.map(p);
   if(part.kind==='tab') {
    // The tab lies on the right page (0.3 mm display lift) and sticks out of
    // its front edge.
    assert.ok(Math.abs(dot(X,f.nR)-0.0003)<1e-12&&X[1]<=-0.035+1e-12);continue;
   }
   assert.ok(dot(X,f.nL)>=-1e-12&&dot(X,f.nR)>=-1e-12,`${part.name} behind a page at ${angle}°`);
   // (A raised cloud may stand taller than the page is wide while the book
   // is open; it is retracted before closing.)
   assert.ok((t>0.029||Math.hypot(X[0],X[2])<=0.13)&&X[1]>=-0.035-1e-12&&X[1]<=0.145,`${part.name} off the pages at ${angle}° ${X}`);
   if(angle===0)assert.ok(Math.abs(X[0])<1e-12,`${part.name} not flat when closed`);
  }
 }
});

const segmentHits=(p,q,[a,b,c])=>{
 const n=cross(sub(b,a),sub(c,a)),dp=dot(sub(p,a),n),dq=dot(sub(q,a),n),e=1e-12*norm(n);
 if(dp*dq>=0||Math.abs(dp)<e||Math.abs(dq)<e)return false;
 const x=p.map((v,k)=>v+(q[k]-v)*dp/(dp-dq));
 return [[a,b],[b,c],[c,a]].every(([u,v])=>dot(cross(sub(v,u),sub(x,u)),n)>0);
};
// Pairs of groups whose paper crosses (house = walls, roof and chimney).
const group=name=>name.startsWith('backdrop_left')?'backdrop left':name.startsWith('backdrop_right')?'backdrop right':name==='smoke'?'smoke':/^(wall|roof|chimney)/.test(name)?'house':null;
const crossings=(cfg,angle)=>{
 const m=houseMesh(cfg,angle,false),P=i=>point(m.reference,i),tris=m.triangles.filter(t=>group(t.part)),found=new Set();
 for(const s of tris)for(const u of tris) {
  if(group(s.part)===group(u.part))continue;
  if([0,1,2].some(k=>segmentHits(P(s.ids[k]),P(s.ids[(k+1)%3]),u.ids.map(P))))found.add([group(s.part),group(u.part)].sort().join(' × '));
 }
 return [...found];
};

test('house, backdrop and smoke never pass through one another',()=>{
 for(const t of pushes)for(let angle=5;angle<=180;angle+=5)assert.deepEqual(crossings(pushed(t),angle),[],`${angle}°, tab ${t}`);
 // Control: a tree crown near the spine is swept by the back wall as the book closes.
 const clash={...config,geometry:{...g,backdrop:{...g.backdrop,right:[...g.backdrop.right,{color:'#4f9a3c',circle:[0.035,0.062,0.014]}]}}};
 assert.deepEqual(crossings(clash,60),['backdrop right × house']);
});

test('smoke tab: the strip keeps its length and lifts the smoke straight up the chimney',()=>{
 const {side_m:s,wall_height_m:H}=g.house,c=g.chimney.width_m,top=H+g.chimney.height_above_eave_m;
 const length=t=>{const r=stripRuns(g,t);return r.diag+r.straight+r.wall+r.tab;};
 for(const t of pushes)assert.ok(Math.abs(length(t)-length(0))<1e-15);
 const vs=g.smoke.outline.map(p=>p[1]);
 for(const angle of angles) {
  const rest=housePose(config,angle),f=rest.f;
  // The page runs: the turn and front-edge point lie in the right page; the
  // diagonal crosses the glue line at right angles, under the chimney.
  assert.ok(Math.abs(dot(sub(rest.turn,rest.G),f.dR))<1e-15);
  close(rest.G,rest.box(0,1-c/(2*s),0));
  assert.ok(Math.abs(dist(rest.turn,rest.G)-rest.runs.diag)<1e-15&&Math.abs(dist(rest.edge,rest.turn)-rest.runs.straight)<1e-15);
  for(const t of pushes) {
   const P=housePose(pushed(t),angle);
   // Pushing the tab in by t lifts the cloud by exactly t along the house's vertical.
   close(sub(P.smokeAnchor,rest.smokeAnchor),f.r.map(v=>v*t),1e-15);
  }
  // At rest the cloud is hidden in the house and chimney; fully pushed, its
  // bottom has cleared the chimney top.
  assert.ok(smokeRest(g)+Math.min(...vs)>=0&&smokeRest(g)+Math.max(...vs)<top);
  assert.ok(smokeRest(g)+travel+Math.min(...vs)>top);
 }
 // At 180° that is straight up.
 const a=housePose(config,180),b=housePose(pushed(travel),180);
 close(sub(b.smokeAnchor,a.smokeAnchor),[0,0,travel],1e-15);
 // The cloud stays inside the chimney column: rhombic coordinates p ∈ (0, c/s),
 // q ∈ (1 − c/s, 1).
 for(const angle of [5,30,90,150,180])for(const t of pushes) {
  const {parts,pose}=houseParts(pushed(t),angle,false),smoke=parts.find(p=>p.name==='smoke'),f=pose.f;
  const M=[f.dL,f.dR,f.r];
  for(const p of g.smoke.outline) {
   const X=sub(smoke.map(p),pose.O);
   // Solve X = s(p·dL + q·dR) + z·r.
   const det=dot(M[0],cross(M[1],M[2]));
   const pp=dot(X,cross(M[1],M[2]))/det/s,qq=dot(M[0],cross(X,M[2]))/det/s;
   assert.ok(pp>0&&pp<c/s&&qq>1-c/s&&qq<1,`${angle}° p=${pp} q=${qq}`);
  }
 }
});

test('rigid house display mesh, markers and report',()=>{
 const m=houseMesh(pushed(travel/2),180);
 assert.equal(m.geometry_type,'house');assert.equal(m.mounting,'house_smoke_tab');
 assert.ok(m.triangles.every(t=>t.panel===5&&/^#[0-9a-f]{6}$/i.test(t.color)));
 const p=sampleMarkers(m,m.reference);
 close(p.house_front_corner,[0,g.house.y_m,0]);
 const k=g.chimney.width_m/(2*g.house.side_m),top=g.house.wall_height_m+g.chimney.height_above_eave_m;
 close(p.chimney_top,housePose(config,180).box(k,1-k,top));assert.ok(Math.abs(p.chimney_top[2]-top)<1e-15);
 assert.ok(p.tab_end[1]<-0.035&&p.smoke_centre[2]>0);
 // The tab end moves in by exactly the push.
const full=houseMesh(pushed(travel),180),q=sampleMarkers(full,full.reference);
 assert.ok(Math.abs(q.tab_end[1]-p.tab_end[1]-travel/2)<1e-15);
 assert.ok(Math.abs(q.smoke_centre[2]-p.smoke_centre[2]-travel/2)<1e-15);
 // Mesh vertices are the parts' flat polygons, ear-clipped.
 const area=m.triangles.reduce((t,{ids})=>{const [a,b,c]=ids.map(i=>point(m.reference,i));return t+norm(cross(sub(b,a),sub(c,a)))/2;},0);
 const flat=houseParts(pushed(travel/2),180).parts.flatMap(part=>part.polys).reduce((t,{poly})=>t+Math.abs(poly.reduce((s,a,i)=>{const b=poly[(i+1)%poly.length];return s+a[0]*b[1]-b[0]*a[1];},0))/2,0);
 assert.ok(Math.abs(area-flat)<1e-12);
 const result={positions:m.reference,iterations:0,residual_N_m2:0,converged:true,reason:'prescribed_geometry'};
 const report=makeReport(pushed(travel/2),180,m,defaultMaterial,defaultSolver,result,0);
 assert.equal(report.wing_opening_angle_deg,null);assert.equal(report.configuration.tab_push_m,travel/2);
 assert.match(report.limitations[2],/tab push/);
 assert.ok(reportCSV([report]).includes('smoke_centre'));
 // Circles become 16-gons; polygons pass through.
 assert.equal(piecePoly({circle:[0.01,0.01,0.005]}).length,16);
});

// Flexible model: the paper of the house, roof, chimney and backdrop.
const material={...defaultMaterial,...config.material_defaults};
const settings={...defaultSolver,...config.solver_settings};
const D=Math.PI/180;
const edgeCount=m=>{const e=new Map();m.triangles.forEach(({ids})=>ids.forEach((a,k)=>{const b=ids[(k+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(',');e.set(key,(e.get(key)??0)+1);}));return e;};

test('flexible house mesh: counts, welds, folds, pins and paper area',()=>{
 const {side_m:s,wall_height_m:H}=g.house,c=g.chimney.width_m,hc=g.chimney.height_above_eave_m,tab=g.glue_tab_m,paper=g.backdrop.paper;
 const rise=housePose(config,180).L*Math.sin(housePose(config,180).beta);
 for(const n of [2,4,8]) {
  const m=buildMesh(config,90,n,'house');
  assert.equal(m.mounting,'house_box');
  assert.ok([...edgeCount(m).values()].every(v=>v<=2),'an edge carries more than two triangles');
  // Folds: 7 wall and chimney corners, 4 eaves, 2 hips, 2 wall glue hinges,
  // the backdrop ridge and its 2 glue hinges.
  const groups=m.creases.reduce((t,cr)=>({...t,[cr.fold]:(t[cr.fold]??0)+1}),{});
  assert.deepEqual(groups,{front_corner:n,left_corner:n,right_corner:2*n,back_corner:n,chimney_corner:3*n,eave:7*n,hip:2*n,glue:4*n,
   backdrop_ridge:paper.left_columns[0]*n/2,backdrop_glue:(paper.left_columns.length+paper.right_columns.length)*n/2});
  // Same-panel bending never spans a fold.
  const foldEdges=new Set(m.creases.map(cr=>[Math.min(cr.ids[0],cr.ids[1]),Math.max(cr.ids[0],cr.ids[1])].join(',')));
  assert.ok(m.bends.every(b=>!foldEdges.has([Math.min(b.ids[0],b.ids[1]),Math.max(b.ids[0],b.ids[1])].join(','))));
  // Paper area: walls, chimney, roof (two notched faces), backdrop and tabs.
  const backdrop=[...paper.left_columns,...paper.right_columns].reduce((t,h)=>t+h,0)*paper.cell_u_m*paper.cell_v_m;
  const tabs=tab*(2*s+(paper.left_columns.length+paper.right_columns.length)*paper.cell_u_m);
  const expected=4*s*H+4*c*hc+4*(s*rise/2)-2*(s*rise/16)+backdrop+tabs;
  const area=m.triangles.reduce((t,{ids})=>{const [a,b,cc]=ids.map(i=>point(m.reference,i));return t+norm(cross(sub(b,a),sub(cc,a)))/2;},0);
  assert.ok(Math.abs(area-expected)<1e-14,`${area} vs ${expected}`);
  // Pins are exactly the glue hinges and tabs.
  assert.deepEqual(new Set(m.pins),new Set([...m.attachment_edges.flat(),...m.tab_edges.flat()]));
 }
});

test('flexible house folds rigidly, stays in the book and matches the display geometry',()=>{
 const ref=houseTopology(config,180,4);
 for(const angle of [0,15,30,60,90,120,150,180]) {
  const t=houseTopology(config,angle,4),f=bookFrame(angle);
  assert.equal(t.vertices.length,ref.vertices.length);
  for(const {ids} of t.triangles)for(let k=0;k<3;k++) {
   const a=ids[k],b=ids[(k+1)%3];
   assert.ok(Math.abs(dist(t.vertices[a],t.vertices[b])-dist(ref.vertices[a],ref.vertices[b]))<1e-14,`${angle}°`);
  }
  for(const X of t.vertices) {
   assert.ok(dot(X,f.nL)>=-1e-12&&dot(X,f.nR)>=-1e-12,`behind a page at ${angle}°`);
   assert.ok(Math.hypot(X[0],X[2])<=0.13&&X[1]>=-0.035-1e-12&&X[1]<=0.145,`off the pages at ${angle}°`);
  }
  // Probes: house corners are the rhombus angle; hips and ridge as in the
  // rigid display model.
  const m=buildMesh(config,angle||1e-9,4,'house'),probes=measureCornerOpenings(m,m.reference);
  const P=housePose(config,angle),rhombus=Math.acos(Math.max(-1,Math.min(1,dot(f.dL,f.dR))));
  assert.ok(Math.abs(probes[0]-rhombus)<1e-9&&Math.abs(probes[1]-rhombus)<1e-9,`${angle}°`);
 }
 const p=sampleMarkers(buildMesh(config,180,4,'house'),buildMesh(config,180,4,'house').reference),P=housePose(config,180);
 close(p.roof_apex_front,P.apexF,1e-15);close(p.roof_apex_back,P.apexF,1e-15);
 close(p.chimney_top,P.box(g.chimney.width_m/(2*g.house.side_m),1-g.chimney.width_m/(2*g.house.side_m),g.house.wall_height_m+g.chimney.height_above_eave_m),1e-15);
});

const paperCrossings=angle=>{
 const m=buildMesh(config,angle,4,'house'),P=i=>point(m.reference,i),grp=t=>t.part.startsWith('backdrop')?t.part.replace('_tab',''):t.part.endsWith('_tab')?null:'house';
 const tris=m.triangles.filter(grp),found=new Set();
 for(const s of tris)for(const u of tris) {
  if(grp(s)===grp(u))continue;
  if([0,1,2].some(k=>segmentHits(P(s.ids[k]),P(s.ids[(k+1)%3]),u.ids.map(P))))found.add([grp(s),grp(u)].sort().join(' × '));
 }
 return [...found];
};
test('flexible house paper: backdrop and house never cross',()=>{
 for(let angle=5;angle<=180;angle+=5)assert.deepEqual(paperCrossings(angle),[],`${angle}°`);
});

test('flexible house: rest forces, gravity sag and crease springs',()=>{
 for(const n of [2,4]) {
  const m=buildMesh(config,90,n,'house'),pins=new Set(m.pins);
  const grad=evaluate(m,m.reference,material,[0,0,0]).gradient;
  const worst=Math.max(...m.areas.map((_,i)=>pins.has(i)?0:norm(point(grad,i))));
  assert.ok(worst<1e-12,`rest gradient ${worst}`);
 }
 const m=buildMesh(config,90,2,'house'),r=equilibrium(m,material,settings,[0,0,-9.81]);
 assert.ok(r.converged,r.reason);
 for(const name of ['roof_apex_front','roof_apex_back','chimney_top','backdrop_top_left','backdrop_top_right']) {
  const mk=m.markers.find(x=>x.name===name),d=dist(point(r.positions,mk.ids[0]),point(m.reference,mk.ids[0]));
  // The backdrop's tree columns are tall flaps joined only along a short
  // ridge, so they sag more than the house.
  assert.ok(d<(name.startsWith('backdrop')?0.005:0.002),`${name} sag ${d}`);
 }
 // Springs: unloaded at 180°, loaded and restoring elsewhere.
 const rest=buildMesh(config,180,2,'house');
 assert.equal(evaluateCrease(rest,rest.reference,3e-4).energy,0);
 const e=evaluateCrease(m,m.reference,3e-4);
 assert.ok(e.energy>0&&e.hinges.every(h=>h.torque_N_m*h.displacement_rad<=0));
 // Zero stiffness reproduces the crease-free objective.
 assert.deepEqual(evaluate(m,m.reference,{...material,crease_stiffness_N_rad2:0}),evaluate(m,m.reference,material));
});

const savedUrl=new URL('../results/crease-resistance/house-cr1/measurements.json',import.meta.url);
test('house n=2 OFF and ON pairs reproduce the saved crease measurements',{skip:!existsSync(savedUrl)},()=>{
 const saved=JSON.parse(readFileSync(savedUrl)),k=3e-4;
 // The saved records must describe this geometry.
 assert.deepEqual(saved.configuration.geometry,g);
 // Tolerances allow for floating-point differences between machines.
 for(const angle of [60,90,120]) {
  const m=buildMesh(config,angle,2,'house');
  for(const stiffness of [0,k]) {
   const expected=saved.records.find(r=>r.subdivisions_per_edge===2&&r.book_opening_deg===angle&&r.crease_stiffness_N_rad2===stiffness);
   const r=equilibrium(m,{...material,crease_stiffness_N_rad2:stiffness},{...settings,preconditioner:'none'}); // saved records: unpreconditioned solver
   assert.ok(r.converged);
   assert.ok(Math.abs(evaluateCrease(m,r.positions,stiffness).energy-expected.crease_energy_J)<1e-9);
   measureCornerOpenings(m,r.positions).forEach((a,p)=>
    assert.ok(Math.abs(a/D-expected[`${saved.configuration.probes[p]}_opening_deg`])<1e-3,`${angle} ${stiffness} ${saved.configuration.probes[p]}`));
  }
 }
});
