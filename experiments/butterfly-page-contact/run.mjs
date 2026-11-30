import { readFileSync } from 'node:fs';
import { butterflyState, tolerances } from '../../viewer/butterfly-state.js';
import { classifyGeometry } from '../../geometry/geometry-validity.js';
import { inspectPages, solveContact } from './contact.mjs';

const config = JSON.parse(readFileSync(new URL('../../configs/baseline.json', import.meta.url)));
const rows = [];
for (const level of process.argv.includes('--refined') ? [0, 1] : [0]) {
  for (const angle of [90, 135, 150, 165, 180]) {
    const start = performance.now();
    const baseline = butterflyState(config, { angle, level, gravity: true, flexible: true });
    const baseline_ms = performance.now() - start;
    const { mesh, pages, material, gravity_m_s2 } = baseline;
    const solveStart = performance.now();
    const contact = solveContact(mesh, pages, material, gravity_m_s2);
    const contact_ms = performance.now() - solveStart;
    const checks = positions => {
      const geometry = classifyGeometry(mesh, positions, pages, tolerances);
      const nominal = geometry.sweeps.find(sweep => sweep.multiplier === 1);
      const key = hit => JSON.stringify([hit.category, hit.kind, hit.ids]);
      const stable = hit => geometry.sweeps.every(sweep => sweep.contacts.some(other => key(hit) === key(other)));
      const pageContacts = nominal.contacts.filter(hit => hit.category === 'panel_page');
      return {
        ...inspectPages(mesh, positions, pages, tolerances.distance_m),
        attachment_drift_m: geometry.attachment_drift_m,
        confirmed_page_witnesses: pageContacts.filter(stable),
        tolerance_dependent_page_witnesses: pageContacts.filter(hit => !stable(hit)),
        nominal_page_boundary_candidates: nominal.boundary_candidates,
      };
    };
    rows.push({ angle, level,
      baseline: { ...baseline.solver, runtime_ms: baseline_ms, ...checks(baseline.positions) },
      contact: { converged: contact.converged, reason: contact.reason, iterations: contact.iterations,
        residual_N_m2: contact.residual, physical_J: contact.physical_J, contact_J: contact.contact_J,
        runtime_ms: contact_ms, ...checks(contact.positions) } });
  }
}
console.log(JSON.stringify(rows, null, 2));
