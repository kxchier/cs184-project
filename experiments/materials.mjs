import { readFileSync, writeFileSync } from 'node:fs';
import { buildMesh, equilibrium, measureTipDihedral, makeReport, reportCSV, defaultMaterial, defaultSolver } from '../viewer/flexible.js';
import { materialPresets } from '../viewer/materials.js';

const config = JSON.parse(readFileSync(new URL('../configs/baseline.json', import.meta.url)));
const reports = [];
const table = [
  '# Material comparison',
  '',
  'Run `npm run material-check`. The triangular mesh uses four subdivisions, gravity, and the same geometry in every run. See the [sheet property estimates](../docs/latex-experiment.md). The optional ridge spring is an exploratory comparison setting.',
  '',
  '| Preset | Book | Ridge spring (N/rad²) | RMS deflection (mm) | Max edge strain (%) | Signed ridge angle | Residual (N/m²) | Converged |',
  '|---|---:|---:|---:|---:|---:|---:|---|',
];

for (const angle of [60, 90, 120, 150]) {
  const mesh = buildMesh(config, angle, 4);
  for (const [preset, properties] of Object.entries(materialPresets)) {
    // Repeat tissue and medium latex with an identical elastic spring for a controlled contrast.
    const stiffnesses = ['tissue', 'latex-medium'].includes(preset) ? [0, 0.001] : [0];
    for (const stiffness of stiffnesses) {
      const material = { ...defaultMaterial, ...properties, crease_stiffness_N_rad2: stiffness };
      const start = performance.now();
      const result = equilibrium(mesh, material);
      const report = makeReport(config, angle, mesh, material, defaultSolver, result, performance.now() - start);
      report.material_preset = preset;
      const dihedral = measureTipDihedral(mesh, result.positions);
      report.ridge_angle_deg = dihedral === null ? null : dihedral * 180 / Math.PI;
      reports.push(report);
      const d = report.diagnostics;
      table.push(`| ${preset} | ${angle}° | ${stiffness} | ${(1000 * d.rms_displacement_m).toFixed(3)} | ${(100 * d.max_abs_edge_strain).toFixed(3)} | ${report.ridge_angle_deg?.toFixed(2) ?? '—'}° | ${result.residual_N_m2.toExponential(2)} | ${result.converged ? 'yes' : result.reason} |`);
    }
  }
}
for (const [ext, content] of [['md', table.join('\n') + '\n'], ['json', JSON.stringify(reports, null, 2) + '\n'], ['csv', reportCSV(reports)]]) {
  writeFileSync(new URL(`../results/material-comparison.${ext}`, import.meta.url), content);
}
console.log(`${reports.filter(r => r.convergence.converged).length}/${reports.length} runs converged.`);
