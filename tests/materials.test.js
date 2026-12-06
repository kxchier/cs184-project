import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildMesh, evaluate } from '../viewer/flexible.js';
import { latexMaterial } from '../viewer/materials.js';

const config = JSON.parse(readFileSync(new URL('../configs/baseline.json', import.meta.url)));

test('doubling latex thickness doubles mass and membrane stiffness and octuples bending stiffness', () => {
  const thin = latexMaterial(0.15);
  const thick = latexMaterial(0.30);
  assert.equal(thick.mass_per_area_kg_m2, 2 * thin.mass_per_area_kg_m2);
  assert.equal(thick.stretching_modulus_N_m, 2 * thin.stretching_modulus_N_m);
  assert.equal(thick.bending_stiffness_N_m, 8 * thin.bending_stiffness_N_m);
});

test('latex membrane has a stress-free reference and the expected finite-strain gradient', () => {
  const mesh = buildMesh(config, 90, 2);
  const material = { ...latexMaterial(0.30), bending_stiffness_N_m: 0 };
  const gravity = [0, 0, 0];
  const rest = evaluate(mesh, mesh.reference, material, gravity);
  assert.ok(Math.abs(rest.energy) < 1e-12);
  assert.ok(Math.max(...rest.gradient.map(Math.abs)) < 1e-10);

  const x = mesh.reference.map((value, index) => value * [1.4, 0.8, 1.1][index % 3]);
  const analytic = evaluate(mesh, x, material, gravity);
  assert.ok(analytic.energy > 0);
  for (let i = 0; i < x.length; i++) {
    const h = 1e-7;
    const plus = [...x], minus = [...x];
    plus[i] += h;
    minus[i] -= h;
    const derivative = (evaluate(mesh, plus, material, gravity).energy - evaluate(mesh, minus, material, gravity).energy) / (2 * h);
    assert.ok(Math.abs(derivative - analytic.gradient[i]) < 1e-6);
  }
  assert.equal(evaluate(mesh, x.map(() => 0), material, gravity).energy, Infinity);
});
