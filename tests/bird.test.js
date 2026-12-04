import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {buildMesh,evaluateCrease,measureCornerOpenings,sampleMarkers,makeReport,reportCSV,defaultMaterial,defaultSolver} from '../viewer/flexible.js';
import {validateBird,birdLayout,birdPose,birdAngles,birdTopology,birdPattern,birdWingPoint} from '../viewer/bird.js';
const config=JSON.parse(readFileSync(new URL('../configs/bird.json',import.meta.url)));
const g=config.geometry,IN=0.0254,D=Math.PI/180;
const dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0);
const norm=a=>Math.hypot(...a);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dist=(a,b)=>norm(sub(a,b));
const point=(x,i)=>x.slice(3*i,3*i+3);
const sum=a=>a.reduce((x,y)=>x+y,0);
const edgeKey=(a,b)=>a<b?`${a},${b}`:`${b},${a}`;
const polygonArea=pts=>Math.abs(sum(pts.map((p,i)=>{const q=pts[(i+1)%pts.length];return p[0]*q[1]-q[0]*p[1];})))/2;
// Knots fall every 2.5°; most of these lie between knots.
const angles=[0,0.5,1,2,3.7,5,8.1,10,13.3,15,18.9,21.2,23.6,26.1,28.8,31.4,33.3,36,40,44.4,48.7,50,51.2,55,60,66.6,75,90,99.9,105,120,135,150,163.3,170,176.4,178.9,180];
// Inward normals of the two pages (bottom fixed in z = 0, top at the book angle).
const pageNormals=angle=>{const t=angle*D;return [[0,0,1],[Math.sin(t),0,-Math.cos(t)]];};

test('bird configuration matches the measured strip and rejects bad values',()=>{
 validateBird(config);
 // references/bird/strip measurements.png: 1/2 | 1 1/8 | 5/8 | 1/4 | 3/4 in, 5/8 in wide.
 assert.deepEqual([g.top_tab_m,g.body_m,g.strip_width_m,g.link_m,g.bottom_tab_m].map(v=>Math.round(v/IN*8)),[4,9,5,2,6]);
 assert.ok(Math.abs(g.top_tab_m+g.body_m+g.strip_width_m+g.link_m+g.bottom_tab_m-3.25*IN)<1e-12);
 assert.ok(Math.abs(g.open_body_height_m-0.5*IN)<1e-12);
 assert.equal(config.default_opening_deg,150);assert.equal(config.crease_rest_opening_deg,180);
 const bad=geometry=>({...config,geometry:{...g,...geometry}});
 assert.throws(()=>validateBird(bad({body_m:0})),/body_m/);
 assert.throws(()=>validateBird(bad({open_body_height_m:0.005})),/open_body_height_m/);
 assert.throws(()=>validateBird(bad({open_body_height_m:0.03})),/open_body_height_m/);
 assert.throws(()=>validateBird(bad({tail_half_width_m:0.005})),/cover the strip/);
 assert.throws(()=>validateBird(bad({wing_outline:[[0.012,0.01]]})),/wing_outline/);
 assert.throws(()=>validateBird(bad({head_outline:[[0.04,0.005]]})),/head_outline/);
 assert.throws(()=>validateBird(bad({back_outline:[[0.01,0.005]]})),/back_outline/);
 assert.throws(()=>validateBird(bad({wing_tip_index:99})),/wing_tip_index/);
 assert.throws(()=>validateBird({...config,crease_rest_opening_deg:0}),/crease_rest/);
 assert.throws(()=>validateBird({...config,fold_schedule:[[0,90,0]]}),/fold_schedule/);
 assert.throws(()=>validateBird({...config,fold_schedule:[[0,90,0],[90,10,200],[180,0,180]]}),/out of range/);
 assert.throws(()=>validateBird({...config,fold_schedule:[[0,90,0],[180,0,170]]}),/fold flat/);
 assert.throws(()=>validateBird({...config,frame:'spine_y_symmetric_pages_z_up'}),/Unsupported/);
 assert.throws(()=>birdPose(config,190),/Opening angle/);
});

test('designed 180° shape, flat closed shape and a continuous fold schedule',()=>{
 const {a,c,s}=birdLayout(g);
 // Folding flat puts F3 over C + link: c = a + body − link.
 assert.ok(Math.abs(c-(a+g.body_m-g.link_m))<1e-15);
 assert.ok(Math.abs(a-0.008961)<1e-6);
 const open=birdPose(config,180);
 assert.ok(Math.abs(open.F2[1]-g.open_body_height_m)<1e-15);      // body fold ½ in up
 assert.equal(open.phi,Math.PI);                                    // X-square flat
 assert.ok(Math.abs(open.F3[0]-c)<1e-15&&Math.abs(open.F3[1]-g.link_m)<1e-15); // link vertical
 const closed=birdPose(config,0);
 for(const key of ['A','F2','M','F3','C'])assert.ok(Math.abs(closed[key][1])<1e-15,key);
 assert.ok(Math.abs(closed.M[0]-(a+g.body_m+s))<1e-15&&Math.abs(closed.F3[0]-(a+g.body_m))<1e-15);
 assert.equal(closed.phi,0);
 // The square opens and the link stands up steadily as the book opens.
 for(let angle=0;angle<180;angle+=0.5) {
  const now=birdPose(config,angle),next=birdPose(config,angle+0.5);
  assert.ok(next.phi>now.phi&&next.delta<=now.delta,`${angle}`);
 }
 // Continuous: no vertex jumps more than 1.2 mm in a 0.25° step.
 let previous=birdTopology(config,0,2).vertices;
 for(let angle=0.25;angle<=180;angle+=0.25) {
  const now=birdTopology(config,angle,2).vertices;
  assert.ok(Math.max(...now.map((v,i)=>dist(v,previous[i])))<0.0012,`${angle}`);
  previous=now;
 }
});

test('wings sweep toward the head as the book opens, as in references/bird/open 1–3',()=>{
 const {s}=birdLayout(g),tip=g.wing_outline[g.wing_tip_index],root=[s/2,s];
 // Plan-view angle of the wing axis toward the tail, and the root's x.
 const view=angle=>{const p=birdPose(config,angle),r=birdWingPoint(p,root),t=birdWingPoint(p,tip);return {sweep:Math.atan2(r[0]-t[0],t[1]-r[1])/D,tip:t[0]};};
 const flat=view(180).sweep;
 const sweep=angle=>view(angle).sweep-flat;
 // Measured in the photos: about 20° at 100° open, 10° at 130°, 0° at 180°.
 assert.ok(Math.abs(sweep(100)-20)<2&&Math.abs(sweep(130)-10)<2&&sweep(180)===0);
 // The fitted law 90°·(1 − θ/180°)^1.8, within 0.5° while open and 7.5° closing.
 for(let angle=1;angle<=180;angle+=1)
  assert.ok(Math.abs(sweep(angle)-90*Math.pow(1-angle/180,1.8))<(angle>=50?0.5:7.5),`${angle}`);
 // Sweep falls as the book opens, and from 50° the wing tips move toward the
 // head, by 14 mm in all
 for(let angle=0;angle<180;angle+=2.5) {
  assert.ok(sweep(angle+2.5)<sweep(angle),`${angle}`);
  // (the last 2.5° gives back 14 µm as the body rises)
  if(angle>=50)assert.ok(view(angle+2.5).tip>view(angle).tip-2e-5,`tip ${angle}`);
 }
 assert.ok(view(180).tip-view(50).tip>0.014);
});

test('rigid bird: isometric, never behind a page, wings under the bird and on their own side',()=>{
 for(const angle of angles) {
  const t=birdTopology(config,angle,3),[nB,nT]=pageNormals(angle),p=t.pose;
  // Every piece is placed by an isometry of the flat pattern.
  for(const {ids} of t.triangles)for(let k=0;k<3;k++) {
   const a=ids[k],b=ids[(k+1)%3];
   assert.ok(Math.abs(dist(t.vertices[a],t.vertices[b])-Math.hypot(t.flat[a][0]-t.flat[b][0],t.flat[a][1]-t.flat[b][1]))<1e-15,`${angle} edge ${a}-${b}`);
  }
  t.vertices.forEach((x,i)=>{
   assert.ok(dot(x,nB)>=-1e-15&&dot(x,nT)>=-1e-15,`${angle} vertex ${i} behind a page`);
   if(angle===0)assert.ok(Math.abs(x[2])<1e-15);
  });
  // The bird lies in the body plane; the square, its tucks and the wings stay
  // on the page side of it, and each wing stays on its own side of the strip.
  const body=[-p.body[1],0,p.body[0]],A=[p.A[0],0,p.A[1]];
  const faces=new Map();for(const tr of t.triangles)for(const id of tr.ids)faces.set(id,tr.face);
  t.vertices.forEach((x,i)=>{
   const face=faces.get(i);
   if(/^(L|R|tuck|wing|link)/.test(face))assert.ok(dot(sub(x,A),body)<=1e-15,`${angle} ${face} vertex ${i} above the bird`);
   if(face==='wing:far')assert.ok(x[1]>=g.centre_y_m-1e-15);
   if(face==='wing:near')assert.ok(x[1]<=g.centre_y_m+1e-15);
  });
  // The three probes are the closed-form fold openings.
  const m=buildMesh(config,angle,3,'bird'),rigid=Object.values(birdAngles(config,angle));
  measureCornerOpenings(m,m.reference).forEach((a,i)=>assert.ok(Math.abs(a-rigid[i])<1e-6,`${angle} probe ${i}`));
 }
});

test('bird heights, closed layout and the fold at the wing hinge',()=>{
 // The front of the body segment is at least ½ in up from 20° to 180°.
 for(let angle=20;angle<=180;angle+=5)assert.ok(birdPose(config,angle).F2[1]>=g.open_body_height_m-1e-15,`${angle}`);
 const m180=buildMesh(config,180,2,'bird'),open=sampleMarkers(m180,m180.reference);
 assert.ok(Math.abs(open.body_fold[2]-g.open_body_height_m)<1e-15);
 assert.ok(open.bird_head[2]>0.025&&open.far_wing_tip[2]>0.005&&open.near_wing_tip[2]>0.005);
 // Mirror-symmetric wings about the strip's centre line.
 assert.ok(dist(open.far_wing_tip,[open.near_wing_tip[0],2*g.centre_y_m-open.near_wing_tip[1],open.near_wing_tip[2]])<1e-15);
 // Closed, each wing has turned 90° and lies flat along the strip, toward the
 // spine (as in references/bird/wings collapsed.png).
 const m0=buildMesh(config,0,2,'bird'),closed=sampleMarkers(m0,m0.reference),{a,s}=birdLayout(g),[x,y]=g.wing_outline[g.wing_tip_index];
 assert.ok(dist(closed.far_wing_tip,[a+g.body_m+s-y,g.centre_y_m+x,0])<1e-15);
 assert.ok(dist(closed.near_wing_tip,[a+g.body_m+s-y,g.centre_y_m-x,0])<1e-15);
 // Closed, the bird and the wings stay on the drawn page.
 const xs=m0.reference.filter((_,i)=>i%3===0),ys=m0.reference.filter((_,i)=>i%3===1);
 assert.ok(Math.min(...xs)>0&&Math.max(...xs)<0.13&&Math.min(...ys)>-0.035&&Math.max(...ys)<0.145);
 // Rigid fold angles: flat open, folded closed.
 assert.deepEqual(Object.values(birdAngles(config,180)).map(v=>Math.round(v/D)),[154,180,180]);
 assert.deepEqual(Object.values(birdAngles(config,0)).map(v=>Math.round(v/D)),[0,0,0]);
});

test('bird mesh: folds, glued layers, pins, exact area and triangle quality',()=>{
 const {s,uM}=birdPattern(g);
 for(const n of [2,4,8]) {
  const m=buildMesh(config,90,n,'bird'),edges=new Map();
  for(const tr of m.triangles)for(let i=0;i<3;i++){const k=edgeKey(tr.ids[i],tr.ids[(i+1)%3]);edges.set(k,(edges.get(k)??0)+1);}
  const length=fold=>sum(m.creases.filter(c=>c.fold===fold).map(c=>c.length_m));
  for(const fold of ['top_fold','body_fold','link_fold','bottom_fold'])assert.ok(Math.abs(length(fold)-2*s)<1e-15,fold);
  for(const fold of ['diag_TL','diag_BL','diag_TR','diag_BR'])assert.ok(Math.abs(length(fold)-s*Math.SQRT2)<1e-15,fold);
  for(const fold of ['tuck_T','tuck_B'])assert.ok(Math.abs(length(fold)-s)<1e-15,fold);
  assert.deepEqual([...new Set(m.creases.map(c=>c.box))].sort(),['diagonal','page','strip','tuck']);
  // The head leaves the body along the body fold, so only the strip-width part
  // of that fold carries three faces; nothing carries four.
  const hist=new Map();for(const count of edges.values())hist.set(count,(hist.get(count)??0)+1);
  assert.equal(hist.get(3),m.creases.filter(c=>c.fold==='body_fold').length);
  assert.ok(!hist.has(4));
  // Tabs and both page folds are pinned, and nothing else.
  const pinned=new Set(m.pins),tabIds=new Set(m.triangles.filter(t=>t.face.startsWith('tab')).flatMap(t=>t.ids));
  assert.deepEqual([...pinned].sort((x,y)=>x-y),[...tabIds].sort((x,y)=>x-y));
  // Exact area: the flat pattern's polygons.
  const pattern=birdPattern(g).pieces.reduce((t,piece)=>t+polygonArea(piece.poly),0);
  assert.ok(Math.abs(sum(m.areas)-pattern)<1e-15*m.areas.length);
  // Each wing shares only its root edge (the tuck's top edge) with the strip.
  const t=birdTopology(config,90,n),root=t.flat.map((pt,i)=>[pt,i]).filter(([pt,i])=>t.layers[i]==='strip'&&Math.abs(pt[1]-s)<1e-12&&pt[0]>=uM-1e-12&&pt[0]<=uM+s+1e-12).map(([,i])=>i);
  const farWing=new Set(t.triangles.filter(tr=>tr.face==='wing:far').flatMap(tr=>tr.ids)),tuckTR=new Set(t.triangles.filter(tr=>tr.face==='tuck:TR').flatMap(tr=>tr.ids));
  assert.deepEqual([...farWing].filter(v=>tuckTR.has(v)).sort((x,y)=>x-y),root.sort((x,y)=>x-y));
  for(const {ids} of m.triangles) {
   const [a,b,c]=ids.map(id=>point(m.reference,id)),angle=(p,q,r)=>Math.acos(dot(sub(q,p),sub(r,p))/dist(q,p)/dist(r,p));
   assert.ok(Math.min(angle(a,b,c),angle(b,c,a),angle(c,a,b))>10*D);
  }
 }
 assert.throws(()=>buildMesh(config,90,1,'bird'),/Resolution/);
});

test('bird creases rest at the designed 180° shape and the rigid export carries bird data',()=>{
 for(const n of [2,4]) {const m=buildMesh(config,180,n,'bird');assert.equal(evaluateCrease(m,m.reference,3e-4).energy,0);}
 const m=buildMesh(config,90,2,'bird');
 const report=makeReport(config,90,m,{...defaultMaterial,...config.material_defaults},defaultSolver,
   {positions:m.reference,iterations:0,residual_N_m2:0,converged:true,reason:'prescribed_geometry'},0);
 assert.equal(report.geometry_type,'bird');assert.equal(report.mounting,'waterbomb_strip_bird');
 assert.equal(report.configuration.frame,'spine_y_bottom_page_fixed_z_up');
 assert.equal(report.wing_opening_angle_deg,null);
 assert.equal(report.landmarks.length,7);
 assert.equal(reportCSV([report]).trim().split('\n').length,8);
});
