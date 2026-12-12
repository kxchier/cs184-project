// Eiffel Tower pop-up, SI units. See docs/eiffel.md.
// Same frame and folding map as the box pyramid (viewer/pyramid.js):
//     X(p, q, z) = O + s·(p·dL + q·dR) + z·r
// dL and dR are the 45° hinge directions in the left and right pages, and r is
// perpendicular to both. The map is an isometry on every plane of constant p
// (spanned by dR and r) and constant q (spanned by dL and r). So any flat
// cut-out lying in such a plane, including arches and tapered outlines, folds
// rigidly at every book angle. The tower stands in the cell p, q ∈ [0, 1] with
// its front corner at O on the spine. Every point keeps p, q, z ≥ 0, so nothing
// passes behind either page; at 0° the tower lies flat between the pages.
//
// Pieces, all vertical at 180°:
//   base tube   walls p = 0, 1 and q = 0, 1 from the ground to the first
//               platform, with an arch cut between four corner legs
//   fins        two crossing planes p = ½ and q = ½ (an X in plan, as in a
//               slotted card), carrying the tapered tower silhouette from the
//               top of the arch to the third level
//   platforms   open boxes around the fins at the second and third levels
//   spire       fin p alone continues from the third level to the tip
// Fins are glued to the base walls and platform walls along their vertical
// centre lines. The fins cross along the tower axis; the slot lets them turn
// freely, but each fin stays one flat sheet. The platform boxes lock the
// crossing angle where they sit.
import { pyramidFrame } from './pyramid.js';

export { pyramidFrame as eiffelFrame, rhombusAngle } from './pyramid.js';

const KEYS = ['base_m', 'glue_tab_m', 'foot_width', 'arch_half_width', 'arch_top_m', 'level1_m', 'level2_m',
  'platform_width', 'platform_height_m', 'level3_m', 'level3_width', 'level3_box_m', 'height_m', 'top_width'];

export function validateEiffel(config) {
  if (config.schema_version !== 1 || config.model !== 'rigid_eiffel_lattice' ||
      config.units !== 'SI' || config.frame !== 'spine_y_symmetric_pages_z_up') {
    throw new Error('Unsupported Eiffel Tower configuration');
  }
  const g = config.geometry;
  for (const key of KEYS) if (!Number.isFinite(g?.[key]) || g[key] <= 0) throw new Error(`Invalid ${key}`);
  if (!Number.isFinite(g.spine_offset_m)) throw new Error('Invalid spine_offset_m');
  if (Math.abs(g.foot_width + g.arch_half_width - 0.5) > 1e-12) {
    throw new Error('foot_width + arch_half_width must be 0.5 (the arch spans the wall between the legs)');
  }
  for (const key of ['platform_width', 'level3_width', 'top_width']) if (!(g[key] < 1)) throw new Error(`Invalid ${key}`);
  const z = sections(g).map(s => s[0]).concat(g.height_m);
  if (z.some((v, i) => i && !(v > z[i - 1]))) throw new Error('Tower levels must increase upward');
  const rest = config.crease_rest_opening_deg;
  if (!Number.isFinite(rest) || rest <= 0 || rest > 180) throw new Error('Invalid crease_rest_opening_deg');
}

// Height bands [z0, z1, fin width at z0, fin width at z1], fin widths in units of s:
// 0 legs and arch · 1 first-platform skirt · 2 taper · 3 second platform ·
// 4 taper · 5 third platform · 6 spire (fin p only).
export function sections(g) {
  const top2 = g.level2_m + g.platform_height_m, base3 = g.level3_m - g.level3_box_m;
  return [
    [0, g.arch_top_m, 0, 0],
    [g.arch_top_m, g.level1_m, 1, 1],
    [g.level1_m, g.level2_m, 1, g.platform_width],
    [g.level2_m, top2, g.platform_width, g.platform_width],
    [top2, base3, g.platform_width, g.level3_width],
    [base3, g.level3_m, g.level3_width, g.level3_width],
    [g.level3_m, g.height_m, g.level3_width, g.top_width],
  ];
}

export function eiffelPoint(config, angle, p, q, z) {
  const { base_m: s, spine_offset_m: y0 } = config.geometry;
  const { dL, dR, r } = pyramidFrame(angle);
  return [0, 1, 2].map(k => s * (p * dL[k] + q * dR[k]) + z * r[k] + (k === 1 ? y0 : 0));
}

// Half-fin columns per band: n up to the second platform, then n/2, n/4 and
// n/8 (at least one) up the narrowing tower, so the upper elements stay near
// square instead of becoming slivers that stall the solver. Each step halves,
// so bands meet through 2:1 transition rows. Band 0 has no fins.
export const finColumns = n => [n, n, n, n, Math.max(1, n >> 1), Math.max(1, n >> 2), Math.max(1, n >> 3)];

// Rows per band: about s/(2n) apart, at least one.
export function bandRows(config, n) {
  return sections(config.geometry).map(([z0, z1]) => Math.max(1, Math.round((z1 - z0) / (config.geometry.base_m / (2 * n)))));
}

export function eiffelTopology(config, angle, n) {
  if (!Number.isInteger(n) || n < 2 || n % 2) throw Error('Eiffel meshes need an even resolution');
  const g = config.geometry, frame = pyramidFrame(angle), bands = sections(g), rows = bandRows(config, n), cols = finColumns(n);
  const vertices = [], triangles = [], lookup = new Map(), pins = new Set();
  // Vertices are keyed by lattice point, so coincident points are shared: glued joints.
  const key = (p, q, z) => [p, q, z / g.base_m].map(v => Math.round(v * 1e9)).join(',');
  const id = (p, q, z) => {
    const k = key(p, q, z);
    if (!lookup.has(k)) { lookup.set(k, vertices.length); vertices.push(eiffelPoint(config, angle, p, q, z)); }
    return lookup.get(k);
  };
  const find = (p, q, z) => { const v = lookup.get(key(p, q, z)); if (v === undefined) throw Error(`No vertex at ${p},${q},${z}`); return v; };
  const zRows = b => { const [z0, z1] = bands[b]; return Array.from({ length: rows[b] + 1 }, (_, j) => z0 + (z1 - z0) * j / rows[b]); };
  // A strip in the plane `axis` = c: columns at coordinate u(z, i / nu) along
  // the wall, rows at the band's z levels. face(i) tags each column of cells.
  // If the band below has twice as many columns (below = 2·nu), the first row
  // is a 2:1 transition: each cell takes three triangles over two cells below.
  const strip = (axis, c, band, nu, u, sheet, face, panel, below = nu) => {
    const zs = zRows(band), at = (i, j, count = nu) => {
      const w = u(zs[j], i / count);
      return axis === 'q' ? id(w, c, zs[j]) : id(c, w, zs[j]);
    };
    const tri = (ids, f) => triangles.push({ ids, panel, sheet, face: f });
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nu; i++) {
      const f = face(i);
      if (j === 0 && below === 2 * nu) {
        const [b0, b1, b2] = [2 * i, 2 * i + 1, 2 * i + 2].map(k => at(k, 0, below));
        tri([b0, b1, at(i, 1)], f); tri([b1, at(i + 1, 1), at(i, 1)], f); tri([b1, b2, at(i + 1, 1)], f);
        continue;
      }
      tri([at(i, j), at(i + 1, j), at(i + 1, j + 1)], f);
      tri([at(i, j), at(i + 1, j + 1), at(i, j + 1)], f);
    }
  };
  // Constant-q walls are panel 0 and constant-p walls panel 1, so no bending
  // acts across a fold between them.
  const panelOf = axis => axis === 'q' ? 0 : 1;
  const half = (i, nu) => i < nu / 2 ? 'lo' : 'hi';
  const column = (p, q, bandList) => {
    const ids = [];
    for (const b of bandList) zRows(b).forEach((z, j) => { if (!(j === 0 && ids.length)) ids.push(find(p, q, z)); });
    return ids;
  };
  const folds = [], corner_edges = [];
  const addFold = (line, fold, faces, group) => { folds.push({ line, fold, faces, box: group }); corner_edges.push(line); };

  // Base tube: legs below the arch top, full walls up to the first platform.
  // Every square of walls is tagged qa (front-left), pb, qb, pa (front-right).
  const { foot_width: foot, arch_half_width: wa, arch_top_m: za } = g;
  for (const [axis, c, tag] of [['q', 0, 'qa'], ['p', 1, 'pb'], ['q', 1, 'qb'], ['p', 0, 'pa']]) {
    const sheet = `base:${tag}`, panel = panelOf(axis);
    const inner = z => 0.5 - wa * Math.sqrt(Math.max(0, 1 - (z / za) ** 2));
    strip(axis, c, 0, n, (z, t) => inner(z) * t, sheet, () => `${sheet}:lo`, panel);
    strip(axis, c, 0, n, (z, t) => 1 - inner(z) * (1 - t), sheet, () => `${sheet}:hi`, panel);
    strip(axis, c, 1, 2 * n, (z, t) => t, sheet, i => `${sheet}:${half(i, 2 * n)}`, panel);
  }
  // Fins: four half-fins from the axis outward. Fin q stops at the third
  // level; fin p continues alone as the spire.
  for (const axis of ['p', 'q']) {
    const sheet = `fin:${axis}`, panel = panelOf(axis);
    for (const [side, sign] of [['lo', -1], ['hi', 1]]) {
      for (let b = 1; b < (axis === 'p' ? bands.length : bands.length - 1); b++) {
        const [z0, z1, w0, w1] = bands[b], width = z => w0 + (w1 - w0) * (z - z0) / (z1 - z0);
        strip(axis, 0.5, b, cols[b], (z, t) => 0.5 + sign * width(z) / 2 * t, sheet, () => `${sheet}:${side}`, panel, b > 1 ? cols[b - 1] : cols[b]);
      }
    }
  }
  // Base tube corners (front O, left, back, right), ground to first platform.
  [[0, 0, ['base:qa:lo', 'base:pa:lo']], [1, 0, ['base:qa:hi', 'base:pb:lo']],
   [1, 1, ['base:pb:hi', 'base:qb:hi']], [0, 1, ['base:qb:lo', 'base:pa:hi']]]
    .forEach(([p, q, faces], k) => addFold(column(p, q, [0, 1]), `base_corner${k}`, faces, 'base'));
  // Glued fin joints: each fin edge folds onto a glue tab on a wall's centre line.
  const joints = (a, band, wall, name) => [[0.5, a, 'fin:p:lo', `${wall}:qa:lo`], [1 - a, 0.5, 'fin:q:hi', `${wall}:pb:lo`],
    [0.5, 1 - a, 'fin:p:hi', `${wall}:qb:lo`], [a, 0.5, 'fin:q:lo', `${wall}:pa:lo`]]
    .forEach(([p, q, fin, face], k) => addFold(column(p, q, [band]), `${name}_joint${k}`, [fin, face], 'joint'));
  // Platform boxes around the fins: walls split at their centre lines.
  const box = (width, band, nu, name) => {
    const a = 0.5 - width / 2;
    for (const [axis, c, tag] of [['q', a, 'qa'], ['p', 1 - a, 'pb'], ['q', 1 - a, 'qb'], ['p', a, 'pa']]) {
      const sheet = `${name}:${tag}`;
      strip(axis, c, band, nu, (z, t) => a + (1 - 2 * a) * t, sheet, i => `${sheet}:${half(i, nu)}`, panelOf(axis));
    }
    [[a, a, ['qa:lo', 'pa:lo']], [1 - a, a, ['qa:hi', 'pb:lo']], [1 - a, 1 - a, ['pb:hi', 'qb:hi']], [a, 1 - a, ['qb:lo', 'pa:hi']]]
      .forEach(([p, q, faces], k) => addFold(column(p, q, [band]), `${name}_corner${k}`, faces.map(f => `${name}:${f}`), name));
    joints(a, band, name, name);
    return a;
  };
  const a2 = box(g.platform_width, 3, n, 'platform2');
  const a3 = box(g.level3_width, 5, 2 * Math.max(1, n >> 2), 'platform3');
  joints(0, 1, 'base', 'base');
  // The slot where the fins cross: drawn, but frictionless (no spring).
  const axis_line = column(0.5, 0.5, [1, 2, 3, 4, 5]);
  corner_edges.push(axis_line);

  // Feet glued to the pages: the bottom edges of the front walls' legs. All
  // glue lies on the two 45° hinge lines; the back legs lift off as it closes.
  const attachment_edges = [], tab_edges = [];
  for (const [axis, dir, wall] of [['q', frame.tL, 'base:qa'], ['p', frame.tR, 'base:pa']]) {
    for (const [lo, hi, side] of [[0, foot, 'lo'], [1 - foot, 1, 'hi']]) {
      const hinge = Array.from({ length: n + 1 }, (_, t) => {
        const u = lo + (hi - lo) * t / n;
        return axis === 'q' ? find(u, 0, 0) : find(0, u, 0);
      });
      const outer = hinge.map(h => { vertices.push(vertices[h].map((v, k) => v + dir[k] * g.glue_tab_m)); return vertices.length - 1; });
      const face = `tab:${axis}:${side}`;
      for (let t = 0; t < n; t++) {
        triangles.push({ ids: [outer[t], outer[t + 1], hinge[t + 1]], panel: 2, sheet: face, face });
        triangles.push({ ids: [outer[t], hinge[t + 1], hinge[t]], panel: 2, sheet: face, face });
      }
      [...hinge, ...outer].forEach(v => pins.add(v));
      attachment_edges.push(hinge); tab_edges.push(outer);
      folds.push({ line: hinge, fold: `foot_${axis}_${side}`, faces: [`${wall}:${side}`, face], box: 'foot' });
    }
  }

  // Openings: the base tube's front corner and the second-platform box's front
  // corner (rhombus angles), and the front quadrant between the crossing fins.
  const mid = b => zRows(b)[Math.floor(rows[b] / 2)];
  const zBase = mid(1), zBox = mid(3), zFin = mid(4), [f0, f1, w0, w1] = bands[4];
  const finStep = (w0 + (w1 - w0) * (zFin - f0) / (f1 - f0)) / 2 / cols[4], boxStep = (1 - 2 * a2) / n;
  const corner_probes = [
    [find(1 / (2 * n), 0, zBase), find(0, 0, zBase), find(0, 1 / (2 * n), zBase)],
    [find(a2 + boxStep, a2, zBox), find(a2, a2, zBox), find(a2, a2 + boxStep, zBox)],
    [find(0.5, 0.5 - finStep, zFin), find(0.5, 0.5, zFin), find(0.5 - finStep, 0.5, zFin)],
  ];
  const marker = (name, p, q, z) => ({ name, ids: [find(p, q, z)], weights: [1] });
  const markers = [
    { name: 'spine_origin', ids: [], weights: [] },
    marker('tower_top', 0.5, 0.5, g.height_m),
    marker('level3_axis', 0.5, 0.5, g.level3_m),
    marker('platform3_back_corner', 1 - a3, 1 - a3, g.level3_m),
    marker('platform2_front_corner', a2, a2, zBox),
    marker('platform2_back_corner', 1 - a2, 1 - a2, zBox),
    marker('base_front_corner', 0, 0, g.level1_m),
    marker('base_back_corner', 1, 1, g.level1_m),
  ];
  return { vertices, triangles, pins: [...pins], markers, attachment_edges, corner_edges, tab_edges, corner_probes, folds, axis_line };
}
