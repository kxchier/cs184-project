import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import { buildMesh, defaultMaterial, evaluate } from '../viewer/flexible.js';
import { latexMaterial, materialPresets } from '../viewer/materials.js';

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

test('geometry entry restores Butterfly defaults and preserves explicit presets', () => {
    const source = readFileSync(new URL('../viewer/main.js', import.meta.url), 'utf8');
    const start = source.indexOf("  const presetSelector = document.querySelector('#material-preset');");
    const end = source.indexOf("  document.querySelector('#reference-overlay').addEventListener", start);
    assert.ok(start >= 0 && end > start);
    const butterflyConfig = JSON.parse(readFileSync(new URL('../configs/butterfly.json', import.meta.url)));
    const fields = new Map();
    const element = id => {
        if (!fields.has(id)) fields.set(id, {
            value: '',
            querySelector: () => element('flexible-option'),
            handlers: new Map(),
            addEventListener(type, handler) { this.handlers.set(type, handler); },
            emit(type) { this.handlers.get(type)(); },
        });
        return fields.get(id);
    };
    const preset = element('material-preset');
    const geometry = element('geometry-type');
    const resolution = element('resolution');
    preset.value = 'geometry';
    geometry.value = 'triangle';
    const updates = [];
    let readMaterial;
    runInNewContext(source.slice(start, end) + '\napplyMaterialPreset(config);\nexpose(() => materialPreset);', {
        document: { querySelector: selector => element(selector.slice(1)), getElementById: element },
        materialPresets, defaultMaterial, config, butterflyConfig,
        configs: { triangle: config, butterfly: butterflyConfig }, modelMode: element('model-mode'),
        geometrySelector: geometry, resolutionSelector: resolution,
        creasePreset: { triangle: 0, butterfly: 0 }, exact: { value: '90' },
        update: angle => updates.push(angle), resetCamera() {},
        expose: getter => { readMaterial = getter; },
    });
    const values = () => ['mass', 'bending', 'stretching'].map(id => Number(element(id).value));
    const select = value => { preset.value = value; preset.emit('change'); };
    const enter = value => { geometry.value = value; geometry.emit('change'); };
    assert.deepEqual(values(), [0.08, 0.00028, 420000]);
    enter('butterfly');
    assert.equal(resolution.value, 2);
    assert.deepEqual(values(), [0.08, 0.0005, 100]);
    select('cardstock');
    enter('triangle');
    enter('butterfly');
    assert.equal(preset.value, 'cardstock');
    assert.equal(readMaterial(), materialPresets.cardstock);
    select('latex-medium');
    assert.equal(readMaterial().membrane_model, 'neo_hookean');
    select('geometry');
    assert.deepEqual(values(), [0.08, 0.0005, 100]);
    assert.equal(readMaterial().poisson_ratio, 0.3);
    assert.equal(readMaterial().membrane_model ?? 'stvk', 'stvk');
    element('mass').value = '0.09';
    element('mass').emit('input');
    element('mass').emit('change');
    assert.equal(preset.value, 'custom');
    assert.deepEqual(values(), [0.09, 0.0005, 100]);
    enter('triangle');
    assert.deepEqual(values(), [0.08, 0.00028, 420000]);
    enter('butterfly');
    assert.deepEqual(values(), [0.08, 0.0005, 100]);
    assert.deepEqual(updates, Array(9).fill(90));
});
