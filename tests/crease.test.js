import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {
  buildMesh, defaultMaterial, equilibrium, evaluate, evaluateCrease,
} from '../viewer/flexible.js';

const config = JSON.parse(readFileSync(new URL('../configs/baseline.json', import.meta.url)));
const k = 3e-4;
const material = {...defaultMaterial, crease_stiffness_N_rad2: k};

test('zero stiffness preserves energies, gradients, and complete equilibrium results', () => {
  const zero = {...material, crease_stiffness_N_rad2: 0};
  for (const angle of [60, 90, 120]) {
    const mesh = buildMesh(config, angle);
    // Legacy meshes need no crease metadata on the original path.
    const {creases, restDihedral, ...legacyMesh} = mesh;
    const x = mesh.reference.map((v, i) => v + 1e-4 * Math.sin(i));
    assert.deepEqual(evaluate(mesh, x, zero), evaluate(legacyMesh, x, defaultMaterial));
    assert.deepEqual(equilibrium(mesh, zero), equilibrium(legacyMesh));
  }
});

test('90-degree rest pose is stress free and torque restores either sign', () => {
  const rest = buildMesh(config, 90);
  const q = evaluateCrease(rest, rest.reference, k);
  assert.ok(q.energy < 1e-30);
  assert.ok(Math.max(...q.gradient.map(Math.abs)) < 1e-16);
  for (const [opening, sign] of [[60, 1], [120, -1]]) {
    const mesh = buildMesh(config, opening);
    const spring = evaluateCrease(mesh, mesh.reference, k);
    assert.equal(mesh.restDihedral, rest.restDihedral);
    for (const h of spring.hinges) {
      assert.ok(Math.abs(h.displacement_rad - sign * Math.PI / 6) < 1e-14);
      assert.equal(Math.sign(h.torque_N_m), -sign);
    }
    assert.equal(evaluateCrease(mesh, mesh.reference, 2*k).energy, 2*spring.energy);
  }
});

test('crease and combined analytic gradients match central differences', t => {
  const mesh = buildMesh(config, 120, 3);
  const x = mesh.reference.map((v, i) => v + 1e-4 * Math.sin(i * 1.7));
  for (const [name, objective, tolerance] of [
    ['crease', p => evaluateCrease(mesh, p, k), 1e-11],
    ['combined', p => evaluate(mesh, p, material), 1e-8],
  ]) {
    const {gradient} = objective(x);
    let maxError = 0, scale = 0;
    const h = 1e-7;
    for (let i = 0; i < x.length; i++) {
      const a = [...x], b = [...x];
      a[i] += h;
      b[i] -= h;
      const numeric = (objective(a).energy - objective(b).energy) / (2*h);
      maxError = Math.max(maxError, Math.abs(numeric - gradient[i]));
      scale = Math.max(scale, Math.abs(numeric), Math.abs(gradient[i]));
    }
    t.diagnostic(`${name}: maximum error ${maxError} N, scaled error ${maxError/scale}`);
    assert.ok(maxError < tolerance && maxError/scale < 1e-6);
  }
});

test('crease energy is invariant under rigid rotation and translation', () => {
  const mesh = buildMesh(config, 60);
  const x = mesh.reference.map((v, i) => v + 1e-4 * Math.sin(i));
  const moved = [];
  for (let i = 0; i < x.length; i += 3) moved.push(-x[i+1]+0.02, x[i]-0.03, x[i+2]+0.01);
  assert.ok(Math.abs(evaluateCrease(mesh, x, k).energy - evaluateCrease(mesh, moved, k).energy) < 1e-17);
});

test('springs follow only the oriented welded ridge and preserve stiffness under subdivision', () => {
  const target = k * config.geometry.ridge_length_m * (Math.PI/6)**2 / 2;
  for (const n of [2, 4, 8]) {
    const mesh = buildMesh(config, 60, n);
    assert.equal(mesh.creases.length, n);
    const incident = new Set();
    for (const [i, {ids: [a,b,c,d]}] of mesh.creases.entries()) {
      assert.deepEqual([a,b], mesh.ridge.slice(i,i+2));
      for (const [panel, order] of [[0,[b,a,c]], [1,[a,b,d]]]) {
        assert.ok(mesh.triangles.some(t => t.panel === panel &&
          t.ids.some((_, j) => order.every((id, z) => t.ids[(j+z)%3] === id))));
      }
      assert.ok(!mesh.bends.some(({ids}) => ids.slice(0,2).includes(a) && ids.slice(0,2).includes(b)));
      for (const id of [a,b,c,d]) incident.add(id);
    }
    const spring = evaluateCrease(mesh, mesh.reference, k);
    assert.ok(Math.abs(spring.energy - target) < 1e-17);
    for (const id of mesh.pins.filter(id => !incident.has(id)))
      assert.deepEqual(spring.gradient.slice(3*id,3*id+3), [0,0,0]);
  }
});

test('enabled equilibrium converges with exact fixed attachments', () => {
  const mesh = buildMesh(config, 120);
  const result = equilibrium(mesh, material);
  assert.ok(result.converged);
  assert.notDeepEqual(result.positions, equilibrium(mesh).positions);
  for (const id of mesh.pins)
    assert.deepEqual(result.positions.slice(3*id,3*id+3), mesh.reference.slice(3*id,3*id+3));
});

test('collapsed, nonfinite, and antipodal hinge poses are rejected explicitly', () => {
  const mesh = buildMesh(config, 90);
  const [a,b,c] = mesh.creases[0].ids;
  for (const [id, coordinates] of [
    [b, mesh.reference.slice(3*a,3*a+3)],
    [c, mesh.reference.slice(3*a,3*a+3)],
    [b, [NaN,0,0]],
  ]) {
    const x = [...mesh.reference];
    x.splice(3*id, 3, ...coordinates);
    assert.deepEqual(evaluate(mesh, x, material), {energy:Infinity, gradient:null});
    assert.throws(() => equilibrium({...mesh, reference:x}, material), /Invalid initial crease/);
  }
  assert.deepEqual(evaluateCrease({...mesh, restDihedral: mesh.restDihedral+Math.PI}, mesh.reference, k),
    {energy:Infinity, gradient:null, hinges:[]});
  for (const invalid of [-1, NaN, Infinity, null])
    assert.throws(() => evaluate(mesh, mesh.reference, {...material, crease_stiffness_N_rad2:invalid}), /Invalid crease_stiffness/);
});
