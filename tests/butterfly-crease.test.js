import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {dihedralArc,signedAngleDifference} from '../viewer/fold-controls.js';
import {buildMesh,defaultMaterial,defaultSolver,equilibrium,evaluate,evaluateCrease,measureTipDihedral,makeReport,reportCSV} from '../viewer/flexible.js';

const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
const config=read('../configs/butterfly.json');
const saved=read('../results/crease-resistance/butterfly-cr31/measurements.json');
const material={...defaultMaterial,...config.material_defaults};
const settings={...defaultSolver,...config.solver_settings};
const k=0.0003;
const degrees=radians=>radians*180/Math.PI;
const near=(actual,expected,tolerance)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} vs ${expected}`);

test('Butterfly crease uses only the oriented n=2 body seam and preserves mounting',()=>{
  const mesh=buildMesh(config,60,2,'butterfly');
  const rest=buildMesh(config,90,2,'butterfly');
  near(degrees(mesh.restDihedral),-121.5,1e-12);
  assert.equal(mesh.restDihedral,rest.restDihedral);
  near(evaluateCrease(rest,rest.reference,k).energy,0,1e-30);
  const pins=new Set(mesh.pins);
  assert.deepEqual(mesh.pins,mesh.uv.flatMap(([u],id)=>u<=0.1+1e-12?[id]:[]));
  near(mesh.creases.reduce((sum,h)=>sum+h.length_m,0),0.04352,1e-15);
  assert.equal(mesh.creases.length,2);
  for(const [i,{ids:[a,b,l,r]}] of mesh.creases.entries()) {
    assert.deepEqual([a,b],mesh.ridge.slice(i,i+2));
    for(const [panel,winding] of [[0,[b,a,l]],[1,[a,b,r]]]) {
      assert.ok(mesh.triangles.some(t=>t.panel===panel&&
        t.ids.some((_,j)=>winding.every((id,d)=>t.ids[(j+d)%3]===id))));
    }
    assert.ok(pins.has(a)&&pins.has(b)&&!pins.has(l)&&!pins.has(r));
  }
  for(const n of [4,8,12]) {
    const unsupported=buildMesh(config,90,n,'butterfly');
    assert.equal(unsupported.creases,undefined);
    assert.deepEqual(evaluate(unsupported,unsupported.reference,{...material,crease_stiffness_N_rad2:k}),
      evaluate(unsupported,unsupported.reference,material));
  }
});

test('Butterfly n=2 OFF and ON reproduce all saved converged cases',()=>{
  for(const angle of [60,90,120]) {
    const mesh=buildMesh(config,angle,2,'butterfly');
    const pins=new Set(mesh.pins);
    let off;
    for(const stiffness of [0,k]) {
      const expected=saved.records.find(r=>r.subdivisions_per_base_edge===2&&r.book_opening_deg===angle&&r.crease_stiffness_N_rad2===stiffness);
      const result=equilibrium(mesh,{...material,crease_stiffness_N_rad2:stiffness},{...settings,preconditioner:'none'}); // saved records: unpreconditioned solver
      assert.ok(result.converged);
      const report=makeReport(config,angle,mesh,{...material,crease_stiffness_N_rad2:stiffness},settings,result,0);
      assert.equal(JSON.parse(JSON.stringify(report)).material.crease_stiffness_N_rad2,stiffness);
      const [header,...rows]=reportCSV([report]).trimEnd().split('\n');
      const creaseColumn=header.split(',').indexOf('"crease_stiffness_N_rad2"');
      assert.ok(creaseColumn>=0);
      assert.equal(rows.length,report.landmarks.length);
      assert.ok(rows.every(row=>Array.from(row.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g),field=>field[1])[creaseColumn]===String(stiffness)));
      assert.equal(result.reason,expected.solver_status);
      assert.equal(result.iterations,expected.iterations);
      near(result.residual_N_m2,expected.force_residual_N_m2,1e-10);
      near(result.energy_J,expected.total_energy_J,1e-14);
      near(degrees(measureTipDihedral(mesh,result.positions)),expected.tip_dihedral_deg,1e-9);
      for(const id of pins)
        assert.deepEqual(result.positions.slice(3*id,3*id+3),mesh.reference.slice(3*id,3*id+3));
      if(!stiffness)off=result.positions;
      const offset=(reference,id)=>Math.hypot(...[0,1,2].map(d=>result.positions[3*id+d]-reference[3*id+d]));
      const free=mesh.areas.map((_,id)=>id).filter(id=>!pins.has(id));
      near(1000*Math.max(...free.map(id=>offset(mesh.reference,id))),expected.max_displacement_from_rigid_mm,1e-9);
      near(1000*Math.max(...free.map(id=>offset(off,id))),expected.max_displacement_from_off_mm,1e-9);
      const spring=evaluateCrease(mesh,result.positions,stiffness);
      near(spring.energy,expected.crease_energy_J,1e-14);
      assert.ok(spring.hinges.every(h=>h.torque_N_m*h.displacement_rad<=0));
    }
  }
});

test('enabled Butterfly passes central differences on the free hinge coordinates',t=>{
  const mesh=buildMesh(config,120,2,'butterfly');
  const x=mesh.reference.map((v,i)=>v+1e-5*Math.sin(i));
  const pins=new Set(mesh.pins), stiffness={...material,crease_stiffness_N_rad2:k};
  const free=[...new Set(mesh.creases.flatMap(h=>h.ids.filter(id=>!pins.has(id))))];
  for(const [label,objective,tolerance] of [
    ['spring',p=>evaluateCrease(mesh,p,k),1e-10],
    ['combined',p=>evaluate(mesh,p,stiffness),1e-8],
  ]) {
    const {gradient}=objective(x);
    let maxError=0;
    for(const id of free)for(let d=0;d<3;d++) {
      const i=3*id+d,h=1e-7,a=x.slice(),b=x.slice();
      a[i]+=h;b[i]-=h;
      maxError=Math.max(maxError,Math.abs((objective(a).energy-objective(b).energy)/(2*h)-gradient[i]));
    }
    assert.ok(maxError<tolerance);
    t.diagnostic(`${label} maximum error ${maxError} N`);
  }
});


test('comparison renders each angle independently and gates the difference',()=>{
  const source=readFileSync(new URL('../viewer/main.js',import.meta.url),'utf8');
  const start=source.indexOf('  function showComparison(');
  const end=source.indexOf('  function setBookAngle(',start);
  assert.ok(start>=0&&end>start);
  const comparisonValues=[{},{},{}], comparisonStatus={};
  const paths=[];
  const comparisonArcs=[0,1].map(i=>({setAttribute:(_name,path)=>{paths[i]=path;}}));
  // Box rows render only for the boxes geometry; the arcs feature box 3.
  const geometrySelector={value:'triangle'}, rows=[];
  const boxRows={replaceChildren:(...children)=>{rows.splice(0,rows.length,...children.map(c=>c.textContent));}};
  const document={createElement:()=>({})};
  const configs={boxes:{geometry:{boxes:[{},{},{}]}}};
  const featured=value=>Array.isArray(value)?value[2]:value;
  const rowLabel=b=>geometrySelector.value==='pyramid'?['Left cube','Right cube','Top cube','Back cube'][b]:`Box ${b+1}`;
  const render=runInNewContext(source.slice(start,end)+'showComparison',
    {comparisonValues,comparisonStatus,comparisonArcs,dihedralArc,signedAngleDifference,geometrySelector,boxRows,document,configs,featured,rowLabel});
  const off=-139.45*Math.PI/180,on=-139.34*Math.PI/180;
  const values=()=>comparisonValues.map(value=>value.textContent);
  render('Crease ON: Converged · Crease OFF: Solving',null,on);
  assert.deepEqual(values(),['—','-139.34°','—']);
  assert.deepEqual(paths,['',dihedralArc(on,135)]);
  render('Crease OFF: Unavailable · iteration_limit',null,on);
  assert.deepEqual(values(),['—','-139.34°','—']);
  render('OFF only',off);
  assert.deepEqual(values(),['-139.45°','—','—']);
  assert.deepEqual(paths,[dihedralArc(off,45),'']);
  render('Converged',off,on);
  assert.deepEqual(values(),['-139.45°','-139.34°','+0.11°']);
  render('Disabled',off,off,true);
  assert.deepEqual(values(),['-139.45°','Disabled','+0.00°']);
  assert.equal(paths[1],'');
  render('Pending');
  assert.deepEqual(values(),['—','—','—']);
  assert.deepEqual(paths,['','']);
  assert.equal(boxRows.hidden,true);
  geometrySelector.value='boxes';
  const deg=d=>d*Math.PI/180;
  render('Boxes',[89.09,84.62,83.37].map(deg),[89.16,85.31,84.33].map(deg));
  assert.deepEqual(values(),['83.37°','84.33°','+0.96°']);
  assert.deepEqual(paths,[dihedralArc(deg(83.37),45),dihedralArc(deg(84.33),135)]);
  assert.equal(boxRows.hidden,false);
  assert.deepEqual(rows,['Box 1 · OFF 89.09° · ON 89.16° · Δ +0.07°','Box 2 · OFF 84.62° · ON 85.31° · Δ +0.69°','Box 3 · OFF 83.37° · ON 84.33° · Δ +0.96°']);
  render('Boxes OFF only',[89.09,84.62,83.37].map(deg));
  assert.deepEqual(rows[2],'Box 3 · OFF 83.37° · ON — · Δ —');
  geometrySelector.value='pyramid';
  render('Pyramid',[59.98,59.98,59.86].map(deg),[60.04,60.04,60.14].map(deg));
  assert.deepEqual(values(),['59.86°','60.14°','+0.28°']);
  assert.deepEqual(rows,['Left cube · OFF 59.98° · ON 60.04° · Δ +0.06°','Right cube · OFF 59.98° · ON 60.04° · Δ +0.06°','Top cube · OFF 59.86° · ON 60.14° · Δ +0.28°']);
});
