import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildMesh, equilibrium, evaluate, restPreconditioner, defaultMaterial, defaultSolver } from '../viewer/flexible.js';
import { materialPresets } from '../viewer/materials.js';

const load = name => JSON.parse(readFileSync(new URL(`../configs/${name}.json`, import.meta.url)));

test('rest preconditioner inverts the exact Hessian of a crease-free triangle at rest', () => {
  const config = load('baseline'), mesh = buildMesh(config, 90, 4);
  const material = { ...defaultMaterial, ...materialPresets.tissue };
  const solve = restPreconditioner(mesh, material), x = mesh.reference, pinned = new Set(mesh.pins);
  const v = x.map((_, i) => pinned.has(Math.floor(i / 3)) ? 0 : Math.sin(1.7 * i));
  const h = 1e-7, gradient = s => evaluate(mesh, x.map((a, i) => a + s * h * v[i]), material, [0, 0, 0]).gradient;
  const plus = gradient(1), minus = gradient(-1);
  const back = solve(plus.map((a, i) => pinned.has(Math.floor(i / 3)) ? 0 : (a - minus[i]) / (2 * h)));
  assert.ok(Math.max(...back.map((a, i) => Math.abs(a - v[i]))) < 1e-4 * Math.max(...v.map(Math.abs)));
});

test('rest-Hessian preconditioning converges with paper and latex presets at 90°', () => {
  for (const [type, file, presets] of [
    ['boxes', 'boxes', ['tissue', 'printer', 'cardstock', 'latex-medium']],
    ['house', 'house', ['tissue', 'printer', 'cardstock', 'latex-medium']],
    ['butterfly', 'butterfly', ['printer']],
  ]) {
    const config = load(file), mesh = buildMesh(config, 90, config.mesh_resolution ?? 2, type);
    for (const preset of presets) {
      const material = { ...defaultMaterial, ...config.material_defaults, ...materialPresets[preset] };
      const result = equilibrium(mesh, material, { ...defaultSolver, ...config.solver_settings, preconditioner: 'rest_hessian' });
      assert.ok(result.converged, `${type} ${preset}: ${result.reason} ${result.residual_N_m2}`);
    }
  }
});

test('unknown preconditioner names are rejected', () => {
  const mesh = buildMesh(load('baseline'), 90, 2);
  assert.throws(() => equilibrium(mesh, defaultMaterial, { ...defaultSolver, preconditioner: 'jacobi' }), /preconditioner/);
});
