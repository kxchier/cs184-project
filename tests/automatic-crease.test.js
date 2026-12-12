import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  buildMesh, defaultMaterial, defaultSolver, equilibrium, evaluateCrease, hasCreaseCapability,
  makeReport, measureCreases, registerFlexibleModel, reportCSV,
} from '../viewer/flexible.js';

const config={material_defaults:defaultMaterial};
const gravity=[0,0,0];
const stiffness=0.02;
const material={...defaultMaterial,crease_stiffness_N_rad2:stiffness};

function foldedPanels(count, angle, physicalFolds) {
  const vertices=[], triangles=[], pins=[];
  for(let i=0;i<count;i++) {
    const a=vertices.length;
    const offset=i*.08;
    const turn=(180-angle)*Math.PI/360;
    vertices.push([offset,0,.08],[offset+.05,0,.08],[offset,-.04,.08],
      [offset,.04*Math.cos(turn),.08+.04*Math.sin(turn)]);
    triangles.push({ids:[a+1,a,a+2],panel:0},{ids:[a,a+1,a+3],panel:1});
    pins.push(a,a+1,a+2);
  }
  return {vertices,triangles,pins,physicalFolds};
}

for(const count of [1,2]) {
  const id='fixture-'+count;
  registerFlexibleModel(id,{restOpening:180,config,label:id,topology:(_,angle)=>foldedPanels(count,angle,
    Array.from({length:count},(_,i)=>({edge:[4*i,4*i+1],id:'hinge-'+i,seam:'fold-'+i,stiffness_scale:i+1})))});
  test(`contract-only ${count}-hinge model solves and exports through the shared engine`,()=>{
    const mesh=buildMesh(config,120,2,id);
    assert.equal(hasCreaseCapability(mesh),true);
    assert.equal(mesh.creases.length,count);
    for(const hinge of mesh.creases) {
      assert.ok(Math.abs(hinge.length_m-.05)<1e-15);
      assert.equal(hinge.rest_rad,0);
    }
    const x=mesh.reference;
    const analytical=evaluateCrease(mesh,x,stiffness);
    x.forEach((_,i)=>{
      const plus=x.slice(),minus=x.slice(),h=1e-7;
      plus[i]+=h;minus[i]-=h;
      const derivative=(evaluateCrease(mesh,plus,stiffness).energy-evaluateCrease(mesh,minus,stiffness).energy)/(2*h);
      assert.ok(Math.abs(analytical.gradient[i]-derivative)<1e-10);
    });
    const off=equilibrium(mesh,defaultMaterial,defaultSolver,gravity);
    const on=equilibrium(mesh,material,defaultSolver,gravity);
    assert.equal(off.converged,true);
    assert.equal(on.converged,true);
    assert.deepEqual(off.positions,x);
    for(const pin of mesh.pins) assert.deepEqual(on.positions.slice(3*pin,3*pin+3),x.slice(3*pin,3*pin+3));
    measureCreases(mesh,on.positions).forEach((angle,i)=>assert.ok(Math.abs(angle)<Math.abs(measureCreases(mesh,off.positions)[i])));
    const report=makeReport(config,120,mesh,material,defaultSolver,on,0,gravity);
    assert.equal(JSON.parse(JSON.stringify(report)).creases.length,count);
    assert.match(reportCSV([report]), /"creases_json"/);
    assert.ok(reportCSV([report]).includes('hinge-0'));
    assert.equal(buildMesh(config,180,2,'fixture-1').geometry_type,'fixture-1');
    assert.equal(makeReport(config,120,mesh,material,defaultSolver,{...on,converged:false},0,gravity).creases[0].measurement_status,'unconverged');
  });
}

test('undeclared shared edge, duplicated fold, and ambiguous junction are handled explicitly',()=>{
  const cases=[
    ['unmarked',[],mesh=>assert.equal(hasCreaseCapability(mesh),false)],
    ['duplicate',[{edge:[0,1]},{edge:[1,0]}],build=>assert.throws(build,/duplicate/)],
    ['boundary',[{edge:[0,2]}],build=>assert.throws(build,/two distinct panels/)],
    ['junction',[{edge:[0,1]}],build=>assert.throws(build,/two distinct panels/)],
    ['reversed-pair',[{edge:[0,1],facePair:['front','back']}],build=>assert.throws(build,/winding/)],
  ];
  for(const [id,folds,check] of cases) {
    registerFlexibleModel(id,{restOpening:180,topology:(_,angle)=>{
      const mesh=foldedPanels(1,angle,folds);
      mesh.triangles[0].face='back';mesh.triangles[1].face='front';
      if(id==='junction') {
        mesh.vertices.push([0,-.06,.1]);
        mesh.triangles.push({ids:[1,0,4],panel:2});
      }
      return mesh;
    }});
    const build=()=>buildMesh(config,120,2,id);
    check(id==='unmarked'?build():build);
  }
});

test('zero-scale fold bypasses the wrapped-angle singularity',()=>{
  const id='disabled-fixture';
  registerFlexibleModel(id,{restOpening:180,topology:(_,angle)=>
    foldedPanels(1,angle,[{edge:[0,1],rest_rad:Math.PI,stiffness_scale:0}])});
  const mesh=buildMesh(config,180,2,id);
  assert.equal(hasCreaseCapability(mesh),false);
  const result=evaluateCrease(mesh,mesh.reference,stiffness);
  assert.equal(result.energy,0);
  assert.ok(result.gradient.every(value=>value===0));
});
