import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {buildMesh,defaultMaterial,equilibrium,evaluate,evaluateCrease,registerCreases} from '../viewer/flexible.js';

const k=0.03;
const near=(a,b,tolerance=1e-11)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} vs ${b}`);
const reference=[0,0,1, 1,0,1, 2,0,1, 1,-1,1, 1,1,1];
const strip={
  reference,
  triangles:[[1,0,3],[0,1,4],[2,1,3],[1,2,4]].map((ids,i)=>({ids,panel:i%2})),
};
const single={reference,triangles:[{ids:[2,0,3],panel:0},{ids:[0,2,4],panel:1}]};
const folded=reference.slice();
folded[14]+=.25;
const gravity=[0,0,0];

function checkGradient(objective,x,tolerance) {
  const {gradient}=objective(x);
  x.forEach((_,i)=>{
    const h=1e-7, plus=x.slice(), minus=x.slice();
    plus[i]+=h; minus[i]-=h;
    near(gradient[i],(objective(plus).energy-objective(minus).energy)/(2*h),tolerance);
  });
}

test('explicit hinges preserve orientation, length weighting and shared-vertex gradients',()=>{
  const creases=registerCreases(strip,[{edge:[0,1],rest_rad:0,id:'seam'},{edge:[1,2],rest_rad:0}]);
  const mesh={...strip,creases};
  assert.deepEqual(creases[0],{ids:[0,1,3,4],length_m:1,rest_rad:0,id:'seam'});
  assert.deepEqual(registerCreases(strip,[{edge:[1,0]}])[0].ids,[1,0,4,3]);
  assert.equal(evaluateCrease(mesh,reference,k).energy,0);
  const result=evaluateCrease(mesh,folded,k);
  const angle=Math.atan(.25);
  near(result.hinges[0].angle_rad,angle);
  near(result.hinges[0].torque_N_m,-k*angle);
  near(result.energy,k*angle**2);
  const coarse={...single,creases:registerCreases(single,[{edge:[0,2],rest_rad:0}])};
  near(result.energy,evaluateCrease(coarse,folded,k).energy);
  const contributions=creases.map(crease=>evaluateCrease({...strip,creases:[crease]},folded,k));
  result.gradient.forEach((g,i)=>near(g,contributions[0].gradient[i]+contributions[1].gradient[i]));
  checkGradient(x=>evaluateCrease(mesh,x,k),folded,1e-9);
});

test('independent crease lines use their own rest angles and add to the existing objective',()=>{
  const shifted=reference.map((v,i)=>i%3===0?v+3:v);
  const mesh={
    openingAngle:180,reference:[...reference,...shifted],pins:[0,1,2,3,5,6,7,8],
    membranes:[],bends:[],areas:Array(10).fill(1),
    triangles:[...single.triangles,...single.triangles.map(t=>({ids:t.ids.map(id=>id+5),panel:t.panel+2}))],
  };
  mesh.creases=registerCreases(mesh,[{edge:[0,2],rest_rad:0.2},{edge:[5,7],rest_rad:-0.3}]);
  const off=evaluate(mesh,mesh.reference,defaultMaterial,gravity);
  assert.deepEqual(off,{energy:0,gradient:Array(30).fill(0)});
  const material={...defaultMaterial,crease_stiffness_N_rad2:k};
  const on=evaluate(mesh,mesh.reference,material,gravity);
  near(on.energy,k*(.2**2+.3**2));
  assert.deepEqual(on.gradient,evaluateCrease(mesh,mesh.reference,k).gradient.map(v=>0+v));
  assert.ok(on.gradient[14]*on.gradient[29]<0);
  const result=equilibrium(mesh,material,undefined,gravity);
  assert.ok(result.converged);
  assert.ok(result.energy_J<on.energy);
  for(const id of mesh.pins) assert.deepEqual(result.positions.slice(3*id,3*id+3),mesh.reference.slice(3*id,3*id+3));
});

test('invalid declarations fail explicitly',()=>{
  const edge={edge:[0,2],rest_rad:0};
  for(const declarations of [[edge,{edge:[2,0]}],[{edge:[0,0]}],[{edge:[0,10]}],[{edge:[0,3]}],[{}],[{edge:[0,2,3]}],[{...edge,rest_rad:NaN}]])
    assert.throws(()=>registerCreases(single,declarations));
  for(const triangles of [
    [...single.triangles,single.triangles[0]],
    [single.triangles[0],{ids:[2,0,4],panel:1}],
    [single.triangles[0],{ids:[0,2,4],panel:0}],
    [single.triangles[0],{ids:[0,2,3],panel:1}],
  ]) assert.throws(()=>registerCreases({...single,triangles},[edge]));
  const collapsed=reference.slice();
  collapsed[13]=0;
  assert.throws(()=>registerCreases({...single,reference:collapsed},[edge]),/Degenerate/);
});

test('either membrane law adds the same explicit hinge energy and gradient',()=>{
  const config=JSON.parse(readFileSync(new URL('../configs/baseline.json',import.meta.url)));
  const {geometry_type,...mesh}=buildMesh(config,60,2);
  const x=mesh.reference.map((v,i)=>v+1e-5*Math.sin(i));
  const spring=evaluateCrease(mesh,x,k);
  for(const membrane_model of ['stvk','neo_hookean']) {
    const baseline={...defaultMaterial,membrane_model,poisson_ratio:membrane_model==='stvk'?.3:.5};
    near(evaluate(mesh,x,baseline).energy,evaluate({...mesh,creases:[]},x,baseline).energy,0);
    const material={...baseline,crease_stiffness_N_rad2:k};
    const off=evaluate(mesh,x,baseline), on=evaluate(mesh,x,material);
    near(on.energy-off.energy,spring.energy);
    on.gradient.forEach((g,i)=>near(g-off.gradient[i],spring.gradient[i]));
    for(const coefficients of [baseline,material]) checkGradient(p=>evaluate(mesh,p,coefficients),x,2e-7);
  }
});
