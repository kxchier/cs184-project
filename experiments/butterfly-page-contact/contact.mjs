// Offline prototype. SI units; book spine is +y. Each page has a radial
// coordinate u, a spine coordinate y, and an inward signed distance d.
import { evaluate, defaultSolver } from '../../viewer/flexible.js';

function pageFrames(pages) {
  return pages.map(([origin, outer, end]) => {
    const length = Math.hypot(outer[0] - origin[0], outer[2] - origin[2]);
    const ux = (outer[0] - origin[0]) / length;
    const uz = (outer[2] - origin[2]) / length;
    return { length, ux, uz, nx: -Math.sign(ux) * uz, nz: Math.abs(ux), lo: origin[1], hi: end[1] };
  });
}

function ramp(distance, width) {
  if (distance <= 0) return [0, 0];
  if (distance >= width) return [1, 0];
  const t = distance / width;
  return [t * t * (3 - 2 * t), 6 * t * (1 - t) / width];
}

export function makePenalty(mesh, pages, { stiffness = 2e6, fade = 0.001, subdivisions = 5 } = {}) {
  const frames = pageFrames(pages);
  const samples = [];
  for (const [face, { ids }] of mesh.triangles.entries()) {
    const sampleCount = (subdivisions + 1) * (subdivisions + 2) / 2;
    const weight = stiffness * mesh.membranes[face].area / sampleCount;
    for (let i = 0; i <= subdivisions; i++) {
      for (let j = 0; j <= subdivisions - i; j++) {
        samples.push({ offsets: ids.map(id => id * 3), bary: [i, j, subdivisions - i - j].map(k => k / subdivisions), weight });
      }
    }
  }
  return function penalty(positions) {
    let energy = 0;
    const gradient = Array(positions.length).fill(0);
    for (const { offsets, bary, weight } of samples) {
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 3; k++) {
        const i = offsets[k], b = bary[k];
        x += b * positions[i]; y += b * positions[i + 1]; z += b * positions[i + 2];
      }
      for (const { length, ux, uz, nx, nz, lo, hi } of frames) {
        const d = nx * x + nz * z;
        if (d >= 0) continue;
        const u = ux * x + uz * z;
        if (u <= 0 || u >= length || y <= lo || y >= hi) continue;
        const [a, da] = ramp(u, fade), [b, db] = ramp(length - u, fade);
        const [c, dc] = ramp(y - lo, fade), [e, de] = ramp(hi - y, fade);
        const gapEnergy = weight * d * d / 2;
        const activation = a * b * c * e;
        energy += activation * gapEnergy;
        const normal = activation * weight * d;
        const radial = (da * b - a * db) * c * e * gapEnergy;
        const spine = a * b * (dc * e - c * de) * gapEnergy;
        for (let k = 0; k < 3; k++) {
          const i = offsets[k], f = bary[k];
          gradient[i] += f * (normal * nx + radial * ux);
          gradient[i + 1] += f * spine;
          gradient[i + 2] += f * (normal * nz + radial * uz);
        }
      }
    }
    return { energy, gradient };
  };
}

function clip(polygon, axis, bound, sign) {
  const result = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i], b = polygon[(i + 1) % polygon.length];
    const da = sign * (a[axis] - bound), db = sign * (b[axis] - bound);
    if (da >= 0) result.push(a);
    if ((da < 0) !== (db < 0)) {
      const t = da / (da - db);
      result.push(a.map((v, k) => v + t * (b[k] - v)));
    }
  }
  return result;
}

// An affine gap attains its minimum at a vertex of the clipped polygon.
// The resulting witnesses include edge/page intersections between samples.
export function inspectPages(mesh, positions, pages, tolerance = 1e-8) {
  let depth_m = 0;
  const crossings = [];
  for (const [page, f] of pageFrames(pages).entries()) {
    for (const [face, { ids }] of mesh.triangles.entries()) {
      let polygon = ids.map(id => {
        const [x, y, z] = positions.slice(3 * id, 3 * id + 3);
        return [f.ux * x + f.uz * z, y, f.nx * x + f.nz * z];
      });
      for (const [axis, limit, sign] of [[0, 0, 1], [0, f.length, -1], [1, f.lo, 1], [1, f.hi, -1]]) {
        polygon = clip(polygon, axis, limit, sign);
      }
      if (!polygon.length) continue;
      const gaps = polygon.map(point => point[2]);
      depth_m = Math.max(depth_m, -Math.min(...gaps));
      if (Math.min(...gaps) < -tolerance && Math.max(...gaps) > tolerance) {
        const witnesses = [];
        for (let i = 0; i < polygon.length; i++) {
          const a = polygon[i], b = polygon[(i + 1) % polygon.length];
          if ((a[2] < 0) === (b[2] < 0)) continue;
          const t = a[2] / (a[2] - b[2]);
          const u = a[0] + t * (b[0] - a[0]), y = a[1] + t * (b[1] - a[1]);
          witnesses.push([f.ux * u, y, f.uz * u]);
        }
        crossings.push({ face, page, witnesses_m: witnesses });
      }
    }
  }
  return { depth_m, crossings };
}

const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const axpy = (a, scale, b) => a.map((v, i) => v + scale * b[i]);

// Isolated L-BFGS using the production stopping scale and line-search settings.
export function solveContact(mesh, pages, material, gravity, options = {}) {
  const penalty = makePenalty(mesh, pages, options);
  const pinned = new Set(mesh.pins);
  const objective = positions => {
    const physical = evaluate(mesh, positions, material, gravity);
    const contact = penalty(positions);
    const gradient = physical.gradient.map((v, i) => pinned.has(Math.floor(i / 3)) ? 0 : v + contact.gradient[i]);
    const residual = Math.max(...mesh.areas.map((area, i) => Math.hypot(...gradient.slice(3 * i, 3 * i + 3)) / area));
    return { energy: physical.energy + contact.energy, physical_J: physical.energy, contact_J: contact.energy, gradient, residual };
  };
  let positions = [...mesh.reference], current = objective(positions), iterations = 0;
  let reason = 'iteration_limit';
  const history = [];
  for (; iterations < defaultSolver.max_iterations && current.residual > defaultSolver.residual_tolerance_N_m2; iterations++) {
    let q = current.gradient;
    const alpha = [];
    for (let i = history.length - 1; i >= 0; i--) {
      const { s, y, sy } = history[i];
      alpha[i] = dot(s, q) / sy;
      q = axpy(q, -alpha[i], y);
    }
    const last = history.at(-1);
    const scale = last ? last.sy / dot(last.y, last.y) : 1 / material.stretching_modulus_N_m;
    let direction = q.map(v => scale * v);
    for (const [i, { s, y, sy }] of history.entries()) direction = axpy(direction, alpha[i] - dot(y, direction) / sy, s);
    direction = direction.map(v => -v);
    let slope = dot(current.gradient, direction);
    if (!(slope < 0)) {
      history.length = 0;
      direction = current.gradient.map(v => -v / material.stretching_modulus_N_m);
      slope = dot(current.gradient, direction);
    }
    let accepted = false;
    for (let line = 0; line < defaultSolver.max_line_search; line++) {
      const step = 2 ** -line;
      const trial = axpy(positions, step, direction), next = objective(trial);
      if (!Number.isFinite(next.residual) || !(next.energy <= current.energy + defaultSolver.armijo * step * slope)) continue;
      const s = axpy(trial, -1, positions), y = axpy(next.gradient, -1, current.gradient), sy = dot(s, y);
      if (sy > 1e-20) {
        history.push({ s, y, sy });
        if (history.length > defaultSolver.lbfgs_history) history.shift();
      }
      positions = trial;
      current = next;
      accepted = true;
      break;
    }
    if (!accepted) { reason = 'line_search_failed'; break; }
  }
  const converged = Number.isFinite(current.residual) && current.residual <= defaultSolver.residual_tolerance_N_m2;
  return { positions, iterations, converged, reason: converged ? 'force_residual' : reason, ...current };
}
