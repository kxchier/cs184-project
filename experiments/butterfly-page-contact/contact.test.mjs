import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { butterflyState } from '../../viewer/butterfly-state.js';
import { defaultSolver, evaluate } from '../../viewer/flexible.js';
import { inspectPages, makePenalty, solveContact } from './contact.mjs';

const flat = [[[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]];
const triangle = { triangles: [{ ids: [0, 1, 2] }], membranes: [{ area: 0.04 }] };

test('penalty acts only on the inward face of a finite page', () => {
  const penalty = makePenalty(triangle, flat);
  const points = [0.2, 0.2, 0.1, 0.4, 0.2, 0.1, 0.2, 0.4, 0.1];
  assert.equal(penalty(points).energy, 0);
  assert.ok(penalty(points).gradient.every(v => v === 0));
  const under = points.map((v, i) => i % 3 === 2 ? -v : v);
  const loaded = penalty(under);
  assert.ok(loaded.energy > 0);
  assert.ok(loaded.gradient.filter((_, i) => i % 3 === 2).every(v => v < 0));
  assert.equal(penalty(under.map((v, i) => i % 3 === 0 ? v + 1 : v)).energy, 0);
});

test('analytic gradient matches finite differences in the interior and boundary fade', () => {
  const penalty = makePenalty(triangle, flat);
  for (const x of [0.2, 0.0005, 0, -0.0001]) {
    const points = [x, 0.0006, -0.002, x, 0.2, -0.003, x, 0.4, -0.001];
    const { energy, gradient } = penalty(points);
    assert.ok(Number.isFinite(energy) && gradient.every(Number.isFinite));
    const h = 1e-8;
    for (let i = 0; i < points.length; i++) {
      const a = [...points], b = [...points];
      a[i] -= h;
      b[i] += h;
      const fd = (penalty(b).energy - penalty(a).energy) / (2 * h);
      assert.ok(Math.abs(fd - gradient[i]) < 0.01 + 1e-5 * Math.abs(fd));
    }
  }
});

test('finite-face clipping finds an interior crossing even when every vertex projects outside', () => {
  const crossing = [-1, 0.5, -0.3, 2, 0.5, 0.3, 0.5, 2, 0];
  const result = inspectPages(triangle, crossing, flat);
  assert.ok(Math.abs(result.depth_m - 0.1) < 1e-14);
  assert.equal(result.crossings.length, 1);
  assert.ok(result.crossings[0].witnesses_m.length >= 2);
  for (const [x, y, z] of result.crossings[0].witnesses_m) {
    assert.ok(Math.abs(x - 0.5) < 1e-14 && y >= 0 && y <= 1 && z === 0);
  }
});

test('penalized equilibrium keeps pins fixed and independently meets the total residual criterion', () => {
  const config = JSON.parse(readFileSync(new URL('../../configs/baseline.json', import.meta.url)));
  const baseline = butterflyState(config, { angle: 150, level: 0, gravity: true, flexible: true });
  const { mesh, pages, material, gravity_m_s2: gravity } = baseline;
  const result = solveContact(mesh, pages, material, gravity);
  const physical = evaluate(mesh, result.positions, material, gravity);
  const penalty = makePenalty(mesh, pages)(result.positions);
  const residual = Math.max(...mesh.areas.map((area, i) => {
    if (mesh.pins.includes(i)) {
      assert.deepEqual(result.positions.slice(3 * i, 3 * i + 3), mesh.reference.slice(3 * i, 3 * i + 3));
      return 0;
    }
    return Math.hypot(...[0, 1, 2].map(k => physical.gradient[3 * i + k] + penalty.gradient[3 * i + k])) / area;
  }));
  assert.equal(residual, result.residual);
  assert.ok(result.converged && residual <= defaultSolver.residual_tolerance_N_m2);
  const after = inspectPages(mesh, result.positions, pages);
  assert.ok(after.depth_m < inspectPages(mesh, baseline.positions, pages).depth_m / 100);
  assert.ok(after.crossings.length > 0, 'a converged penalty solve can still cross a page');
});
