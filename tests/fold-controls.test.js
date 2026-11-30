import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {foldKeyAngle,signedAngleDifference,dihedralArc} from '../viewer/fold-controls.js';
import {buildMesh,defaultMaterial,equilibrium,evaluateCrease,measureTipDihedral} from '../viewer/flexible.js';

test('fold shortcut respects both step sizes, fractional angles and boundaries',()=>{
  assert.equal(foldKeyAngle(90,'ArrowLeft',false),85);
  assert.equal(foldKeyAngle(90,'ArrowRight',false),95);
  assert.equal(foldKeyAngle(90.5,'ArrowLeft',true),89.5);
  assert.equal(foldKeyAngle(90.5,'ArrowRight',true),91.5);
  assert.equal(foldKeyAngle(1,'ArrowLeft',false),0);
  assert.equal(foldKeyAngle(179,'ArrowRight',false),180);
  assert.equal(foldKeyAngle(90,']',false),null);
});

test('signed differences and arc direction agree across angle wrapping',()=>{
  const deg=Math.PI/180;
  assert.ok(Math.abs(signedAngleDifference(-179*deg,179*deg)-2*deg)<1e-15);
  assert.ok(Math.abs(signedAngleDifference(179*deg,-179*deg)+2*deg)<1e-15);
  assert.equal(signedAngleDifference(0,0),0);
  assert.match(dihedralArc(Math.PI/2,45),/A16 16 0 0 1 45 48$/);
  assert.match(dihedralArc(-Math.PI/2,45),/A16 16 0 0 0 45 16$/);
  assert.equal(dihedralArc(null,45),'');
});

test('comparison measures the actual converged tip hinge at both resolutions',t=>{
  const config=JSON.parse(readFileSync(new URL('../configs/baseline.json',import.meta.url)));
  const stiffness=3e-4;
  for(const resolution of [4,8])for(const angle of [60,90,120]){
    const mesh=buildMesh(config,angle,resolution);
    const off=equilibrium(mesh), on=equilibrium(mesh,{...defaultMaterial,crease_stiffness_N_rad2:stiffness});
    assert.ok(off.converged&&on.converged);
    const a=measureTipDihedral(mesh,off.positions), b=measureTipDihedral(mesh,on.positions);
    assert.equal(a,evaluateCrease(mesh,off.positions,stiffness).hinges.at(-1).angle_rad);
    assert.equal(b,evaluateCrease(mesh,on.positions,stiffness).hinges.at(-1).angle_rad);
    assert.ok(Math.abs(b-mesh.restDihedral)<Math.abs(a-mesh.restDihedral));
    assert.equal(measureTipDihedral(mesh,mesh.reference.map(()=>0)),null);
    t.diagnostic([resolution,angle,a,b,signedAngleDifference(b,a)].map((v,i)=>i<2?v:(v*180/Math.PI).toFixed(4)).join(' '));
  }
});
