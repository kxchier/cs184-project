// Flapping bird pop-up, SI units. See docs/bird.md.
//
// Frame spine_y_bottom_page_fixed_z_up. Unlike the other models, the pages are
// not symmetric: the bottom page lies fixed and flat in z = 0 on the +x side,
// and the top page turns about the spine (+y through the origin). At book angle
// θ the top page points along (cos θ, 0, sin θ): it lies on the bottom page at
// 0° and flat on the −x side at 180°. Gravity (0, 0, −9.81) m/s² is then the
// book lying on a table.
//
// Mechanism (after references/bird). One strip runs perpendicular to the
// spine. In the xz cross-section its folds are the points
//   A  top-page fold, a from the spine on the top page (the ½ in tab is glued
//      beyond it, away from the spine)
//   F2 body segment | X-square
//   M  centre of the X-square, where its diagonals cross
//   F3 X-square | link
//   C  bottom-page fold, c from the spine (the ¾ in tab is glued beyond it)
// The X-square is a waterbomb: its two side triangles L (toward the body) and
// R (toward the link) turn about M, and its top and bottom triangles tuck in
// between them along the diagonals, folding along their midlines. A wing is
// glued to each tuck half next to R. Closed, the strip lies flat, folded back
// on itself at the square, with the wings tucked inside.
//
// Given θ the strip still has two free motions, which paper stiffness and page
// contact settle on the real card: how far the link has tipped over from
// vertical (δ) and how far the X-square has folded at M (φ, 180° flat). The
// model takes both from fold_schedule, a table of [θ, δ, φ] in degrees,
// interpolated linearly. experiments/bird-schedule.mjs generates the table: it
// follows the wing sweep measured in references/bird/open 1–3 while keeping
// every part off both pages and under the bird. a and c (where the strip is
// glued) follow from the 180° shape (body fold open_body_height_m up, square
// flat, link vertical) and from folding flat when closed.
import { triangulateOutline } from './butterfly.js';
const D = Math.PI / 180;

export function validateBird(config) {
  if (config.schema_version !== 1 || config.model !== 'rigid_waterbomb_strip_bird' ||
      config.units !== 'SI' || config.frame !== 'spine_y_bottom_page_fixed_z_up') {
    throw new Error('Unsupported bird configuration');
  }
  const g = config.geometry;
  for (const key of ['strip_width_m', 'top_tab_m', 'body_m', 'link_m', 'bottom_tab_m', 'open_body_height_m', 'tail_half_width_m', 'joint_half_width_m']) {
    if (!Number.isFinite(g?.[key]) || g[key] <= 0) throw new Error(`Invalid ${key}`);
  }
  if (!Number.isFinite(g.centre_y_m)) throw new Error('Invalid centre_y_m');
  const s = g.strip_width_m / 2;
  if (!(g.open_body_height_m > g.link_m && g.open_body_height_m < g.link_m + g.strip_width_m && g.open_body_height_m < g.body_m)) {
    throw new Error('open_body_height_m must lie between link_m and link_m + strip_width_m, below body_m');
  }
  if (!(g.tail_half_width_m > s && g.joint_half_width_m > s)) throw new Error('The bird must cover the strip at the tail and at the body fold');
  for (const key of ['back_outline', 'head_outline', 'wing_outline']) {
    if (!Array.isArray(g[key]) || !g[key].length || !g[key].every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) throw new Error(`Invalid ${key}`);
  }
  if (!g.back_outline.every(([u, y]) => u > 0 && u < g.body_m && y > s)) throw new Error('back_outline must lie over the body segment, outside the strip');
  if (!g.head_outline.every(([u, y]) => u > g.body_m && y >= 0) || g.head_outline.at(-1)[1] !== 0 || !g.head_outline.slice(0, -1).every(([, y]) => y > 0)) {
    throw new Error('head_outline must lie beyond the body fold and end on the centre line');
  }
  // Each wing stays inside its tuck half's sector (between the midline and the
  // diagonal), beyond the strip edge, so it never crosses the square.
  if (!g.wing_outline.every(([x, y]) => x >= 0 && x <= y && y > s)) throw new Error('wing_outline must lie in 0 ≤ x ≤ y beyond the strip edge');
  if (!Number.isInteger(g.wing_tip_index) || g.wing_tip_index < 0 || g.wing_tip_index >= g.wing_outline.length) throw new Error('Invalid wing_tip_index');
  if (!(birdLayout(g).a > 0)) throw new Error('The strip cannot open as designed');
  const k = config.fold_schedule;
  if (!Array.isArray(k) || k.length < 2 || !k.every(r => Array.isArray(r) && r.length === 3 && r.every(Number.isFinite))) throw new Error('Invalid fold_schedule');
  if (k[0][0] !== 0 || k.at(-1)[0] !== 180 || !k.every((r, i) => i === 0 || r[0] > k[i - 1][0])) throw new Error('fold_schedule must run from 0° to 180° in increasing θ');
  if (!k.every(([, d, f]) => d >= 0 && d <= 90 && f >= 0 && f <= 180)) throw new Error('fold_schedule angles out of range');
  if (k[0][1] !== 90 || k[0][2] !== 0 || k.at(-1)[1] !== 0 || k.at(-1)[2] !== 180) throw new Error('fold_schedule must fold flat at 0° and open as designed at 180°');
  const rest = config.crease_rest_opening_deg;
  if (!Number.isFinite(rest) || rest <= 0 || rest > 180) throw new Error('Invalid crease_rest_opening_deg');
}

// Fold positions on the pages, from the designed 180° shape and the closed one.
// At 180°: F2 is open_body_height_m up, the flat square slopes down from F2 to
// F3, and the link stands vertical on C. Closed: A, F2 and M run outward from
// the spine, the square folds back at M, and F3 lies over C + link_m, so
// c = a + body_m − link_m.
export function birdLayout(g) {
  const s = g.strip_width_m / 2, b = g.body_m, q = g.link_m, h = g.open_body_height_m;
  const slope = Math.asin((h - q) / (2 * s));
  const span = Math.sqrt(b * b - h * h) + 2 * s * Math.cos(slope);
  const a = (span - (b - q)) / 2;
  return { a, c: a + b - q, s };
}

// δ and φ (radians) at book angle θ, interpolated from fold_schedule.
export function birdSchedule(config, angle) {
  const k = config.fold_schedule;
  let i = 1; while (i < k.length - 1 && k[i][0] < angle) i++;
  const [t0, d0, f0] = k[i - 1], [t1, d1, f1] = k[i], w = (angle - t0) / (t1 - t0);
  return { delta: (d0 + w * (d1 - d0)) * D, phi: (f0 + w * (f1 - f0)) * D };
}

// Cross-section points (x, z) at book angle θ and the square's 3D directions.
export const birdPose = (config, angle) => {
  if (!Number.isFinite(angle) || angle < 0 || angle > 180) throw new Error('Opening angle must be within [0, 180] degrees');
  const { delta, phi } = birdSchedule(config, angle);
  return birdPoseFrom(config, angle, delta, phi);
};

// The pose for given δ and φ. The link stands on C, tipped by δ away from the
// spine; F2 is body_m from A and 2s·sin(φ/2) from F3, on the far side of F3→A
// from the page; M lies s from F2 and F3 on the outer side of the chord F2→F3
// (the square folds as a mountain at M, so the tucks go in between L and R).
export function birdPoseFrom(config, angle, delta, phi) {
  const g = config.geometry, { a, c, s } = birdLayout(g), b = g.body_m, q = g.link_m, t = angle * D;
  const A = [a * Math.cos(t), a * Math.sin(t)], C = [c, 0], F3 = [c + q * Math.sin(delta), q * Math.cos(delta)];
  const l = 2 * s * Math.sin(phi / 2), d = Math.hypot(A[0] - F3[0], A[1] - F3[1]), u = [(A[0] - F3[0]) / d, (A[1] - F3[1]) / d];
  const along = (l * l - b * b + d * d) / (2 * d), h2 = l * l - along * along;
  if (h2 < -1e-12 * s * s) throw new Error('The strip cannot reach its folds at this opening');
  const h = Math.sqrt(Math.max(0, h2)), F2 = [F3[0] + along * u[0] + h * u[1], F3[1] + along * u[1] - h * u[0]];
  const chord = l > 1e-12 ? [(F3[0] - F2[0]) / l, (F3[1] - F2[1]) / l] : [0, -1];
  const rise = s * Math.cos(phi / 2);
  const M = [F2[0] + chord[0] * l / 2 - chord[1] * rise, F2[1] + chord[1] * l / 2 + chord[0] * rise];
  const unit = (p, r) => [(p[0] - r[0]) / Math.hypot(p[0] - r[0], p[1] - r[1]), (p[1] - r[1]) / Math.hypot(p[0] - r[0], p[1] - r[1])];
  const vL = unit(F2, M), vR = unit(F3, M), cp = vL[0] * vR[0] + vL[1] * vR[1];
  // Tuck midline direction m (from M to the midpoint of the top edge): 45° from
  // both upper diagonals (vL + ŷ)/√2 and (vR + ŷ)/√2, off the flat branch.
  const m = [2 * (vL[0] + vR[0]) / (3 + cp), (1 - cp) / (3 + cp), 2 * (vL[1] + vR[1]) / (3 + cp)];
  return { a, c, s, delta, phi, A, F2, M, F3, C, top: [Math.cos(t), Math.sin(t)],
    body: unit(F2, A), link: unit(C, F3), vL, vR, m };
}

// A point of the far wing (wing coordinates x, y from the square's centre) in
// the xz-plane and across the strip, for a pose. The near wing mirrors it.
export function birdWingPoint(p, [x, y]) {
  return [p.M[0] + x * p.vR[0] + (y - x) * p.m[0], x + (y - x) * p.m[1], p.M[1] + x * p.vR[1] + (y - x) * p.m[2]];
}

// Rigid quantities the mesh probes measure (radians, unsigned dihedrals):
// the top-page fold, the upper tuck midline and the hinge carrying the far
// wing (between R and its tuck half).
export function birdAngles(config, angle) {
  const p = birdPose(config, angle), dot = (x, y) => x.reduce((t, v, i) => t + v * y[i], 0);
  const acos = v => Math.acos(Math.max(-1, Math.min(1, v)));
  const vL = [p.vL[0], 0, p.vL[1]], vR = [p.vR[0], 0, p.vR[1]], y = [0, 1, 0];
  const e1 = vL.map((v, i) => v + y[i] - p.m[i]), e2 = vR.map((v, i) => v + y[i] - p.m[i]);
  return {
    top_fold: acos(dot(p.body, p.top)),
    tuck: acos(dot(e1, e2)),
    wing_hinge: acos(1 - 2 * p.m[1]),
  };
}

// Split every polygon edge into equal pieces no longer than h, so ear clipping
// does not fan long edges into slivers. A line shared by two pieces has the
// same length in both, so it gets the same points.
const densify = (poly, h) => poly.flatMap((a, i) => {
  const b = poly[(i + 1) % poly.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / h - 1e-9));
  return Array.from({ length: k }, (_, j) => [a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
});
export const BIRD_EDGE_M = 0.007;
const area2 = pts => pts.reduce((sum, p, i) => { const q = pts[(i + 1) % pts.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
const key = (layer, [u, y]) => `${layer}:${Math.round(u * 1e10)},${Math.round(y * 1e10)}`;

// Flat pattern in strip coordinates (u, y). The bird and the wings are glued
// layers: they share vertices with the strip only along the lines where they
// leave it (the body fold for the head, the tuck's top edge for each wing).
export function birdPattern(g) {
  const s = g.strip_width_m / 2, b = g.body_m, uM = b + s, u1 = b + 2 * s, u2 = u1 + g.link_m;
  const mirror = pts => pts.map(([u, y]) => [u, -y]);
  const ht = g.tail_half_width_m, hj = g.joint_half_width_m, head = g.head_outline;
  const wingFar = [[uM, s], [uM + s, s], ...g.wing_outline.map(([x, y]) => [uM + x, y])];
  return { s, b, uM, u1, u2, u3: u2 + g.bottom_tab_m, pieces: [
    { face: 'tab:top', panel: 2, poly: [[-g.top_tab_m, -s], [0, -s], [0, s], [-g.top_tab_m, s]], pinned: true },
    { face: 'body', panel: 0, sheet: 'body',
      poly: [[0, ht], [0, s], [0, -s], [0, -ht], ...mirror(g.back_outline), [b, -hj], [b, -s], [b, s], [b, hj], ...[...g.back_outline].reverse()] },
    { face: 'head', panel: 0, sheet: 'body', layer: 'head', shared: ([u, y]) => Math.abs(u - b) < 1e-12 && Math.abs(y) <= hj + 1e-12,
      poly: [[b, hj], [b, s], [b, -s], [b, -hj], ...mirror(head.slice(0, -1)), head.at(-1), ...head.slice(0, -1).reverse()] },
    { face: 'L', panel: 1, poly: [[b, -s], [uM, 0], [b, s]] },
    { face: 'R', panel: 1, poly: [[u1, -s], [u1, s], [uM, 0]] },
    { face: 'tuck:TL', panel: 0, poly: [[b, s], [uM, 0], [uM, s]] },
    { face: 'tuck:TR', panel: 3, sheet: 'wing:far', poly: [[uM, s], [uM, 0], [u1, s]] },
    { face: 'tuck:BL', panel: 0, poly: [[b, -s], [uM, -s], [uM, 0]] },
    { face: 'tuck:BR', panel: 4, sheet: 'wing:near', poly: [[uM, -s], [u1, -s], [uM, 0]] },
    { face: 'link', panel: 0, poly: [[u1, -s], [u2, -s], [u2, s], [u1, s]] },
    { face: 'tab:bottom', panel: 2, poly: [[u2, -s], [u2 + g.bottom_tab_m, -s], [u2 + g.bottom_tab_m, s], [u2, s]], pinned: true },
    { face: 'wing:far', panel: 3, sheet: 'wing:far', layer: 'wing:far', poly: wingFar,
      shared: ([u, y]) => Math.abs(y - s) < 1e-12 && u >= uM - 1e-12 && u <= uM + s + 1e-12 },
    { face: 'wing:near', panel: 4, sheet: 'wing:near', layer: 'wing:near', poly: mirror(wingFar),
      shared: ([u, y]) => Math.abs(y + s) < 1e-12 && u >= uM - 1e-12 && u <= uM + s + 1e-12 },
  ] };
}

// Mesh topology. Each piece is a polygon in strip coordinates, placed in 3D by
// an isometry. Its edges are split into pieces of at most BIRD_EDGE_M, then ear
// clipping with Delaunay flips gives base triangles, each subdivided into n²
// triangles. Strip vertices are keyed by their flat position, so pieces share
// them along every fold.
// Panels: body, head, left tuck halves and link 0; L and R 1; tabs 2; the far
// wing and its tuck half 3; the near wing and its tuck half 4.
export function birdTopology(config, angle, n) {
  if (!Number.isInteger(n) || n < 2) throw Error('Bird meshes need a resolution of at least 2');
  const g = config.geometry, p = birdPose(config, angle), y0 = g.centre_y_m;
  const pat = birdPattern(g), { s, b, uM, u1, u2 } = pat;
  const xz = (o, d, k) => [o[0] + k * d[0], o[1] + k * d[1]];
  const at3 = ([x, z], y) => [x, y0 + y, z];
  const M3 = [p.M[0], 0, p.M[1]], L3 = [p.vL[0], 0, p.vL[1]], R3 = [p.vR[0], 0, p.vR[1]];
  // Tuck halves: α along the diagonal (v ± ŷ), β along the midline m (mirrored
  // in y for the bottom triangle).
  const tuck = (v, side) => (alpha, beta) => {
    const m = side > 0 ? p.m : [p.m[0], -p.m[1], p.m[2]];
    return [0, 1, 2].map(i => M3[i] + alpha * (v[i] + (i === 1 ? side : 0)) + beta * m[i]).map((v2, i) => i === 1 ? v2 + y0 : v2);
  };
  const place = {
    'tab:top': ([u, y]) => at3(xz([0, 0], p.top, p.a - u), y),
    body: ([u, y]) => at3(xz(p.A, p.body, u), y),
    head: ([u, y]) => at3(xz(p.A, p.body, u), y),
    L: ([u, y]) => at3(xz(p.M, p.vL, uM - u), y),
    R: ([u, y]) => at3(xz(p.M, p.vR, u - uM), y),
    'tuck:TL': ([u, y]) => tuck(L3, 1)(uM - u, y + u - uM),
    'tuck:TR': ([u, y]) => tuck(R3, 1)(u - uM, y - u + uM),
    'tuck:BL': ([u, y]) => tuck(L3, -1)(uM - u, -y + u - uM),
    'tuck:BR': ([u, y]) => tuck(R3, -1)(u - uM, -y - u + uM),
    link: ([u, y]) => at3(xz(p.F3, p.link, u - u1), y),
    'tab:bottom': ([u, y]) => at3([p.c + u - u2, 0], y),
  };
  place['wing:far'] = place['tuck:TR'];
  place['wing:near'] = place['tuck:BR'];

  const vertices = [], flat = [], layers = [], triangles = [], lookup = new Map(), pins = new Set();
  const id = (piece, pt) => {
    const layer = piece.layer && !piece.shared(pt) ? piece.layer : 'strip', k = key(layer, pt);
    if (!lookup.has(k)) { lookup.set(k, vertices.length); vertices.push(place[piece.face](pt)); flat.push(pt); layers.push(layer); }
    const v = lookup.get(k);
    if (piece.pinned) pins.add(v);
    return v;
  };
  const wingIds = { 'wing:far': new Map(), 'wing:near': new Map() };
  for (const piece of pat.pieces) {
    const dense = densify(piece.poly, BIRD_EDGE_M), poly = area2(dense) > 0 ? dense : [...dense].reverse();
    for (const [a, c, e] of triangulateOutline(poly).map(face => face.map(i => poly[i]))) {
      const at = (i, j) => {
        const local = [0, 1].map(k => (a[k] * (n - i - j) + c[k] * i + e[k] * j) / n), v = id(piece, local);
        if (wingIds[piece.face]) wingIds[piece.face].set(v, local);
        return v;
      };
      const push = ids => triangles.push({ ids, panel: piece.panel, face: piece.face, sheet: piece.sheet ?? piece.face });
      for (let j = 0; j < n; j++) for (let i = 0; i < n - j; i++) {
        push([at(i, j), at(i + 1, j), at(i, j + 1)]);
        if (i + j < n - 1) push([at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
      }
    }
  }
  // Strip vertices on the segment P→Q, in order.
  const line = (P, Q) => {
    const e = [Q[0] - P[0], Q[1] - P[1]], ll = e[0] * e[0] + e[1] * e[1];
    return flat.map((pt, v) => {
      if (layers[v] !== 'strip') return null;
      const t = ((pt[0] - P[0]) * e[0] + (pt[1] - P[1]) * e[1]) / ll;
      const off = Math.hypot(pt[0] - P[0] - t * e[0], pt[1] - P[1] - t * e[1]);
      return t > -1e-9 && t < 1 + 1e-9 && off < 1e-12 ? [t, v] : null;
    }).filter(Boolean).sort((x, y) => x[0] - y[0]).map(([, v]) => v);
  };
  const lines = {
    top_fold: line([0, -s], [0, s]), body_fold: line([b, -s], [b, s]),
    diag_TL: line([b, s], [uM, 0]), diag_BL: line([b, -s], [uM, 0]),
    diag_TR: line([uM, 0], [u1, s]), diag_BR: line([uM, 0], [u1, -s]),
    tuck_T: line([uM, 0], [uM, s]), tuck_B: line([uM, 0], [uM, -s]),
    link_fold: line([u1, -s], [u1, s]), bottom_fold: line([u2, -s], [u2, s]),
  };
  [...lines.top_fold, ...lines.bottom_fold].forEach(v => pins.add(v));
  const folds = [
    ['top_fold', 'page', ['body', 'tab:top']], ['body_fold', 'strip', ['body', 'L']],
    ['diag_TL', 'diagonal', ['L', 'tuck:TL']], ['diag_BL', 'diagonal', ['L', 'tuck:BL']],
    ['diag_TR', 'diagonal', ['R', 'tuck:TR']], ['diag_BR', 'diagonal', ['R', 'tuck:BR']],
    ['tuck_T', 'tuck', ['tuck:TL', 'tuck:TR']], ['tuck_B', 'tuck', ['tuck:BL', 'tuck:BR']],
    ['link_fold', 'strip', ['R', 'link']], ['bottom_fold', 'page', ['link', 'tab:bottom']],
  ].map(([fold, box, faces]) => ({ line: lines[fold], box, fold, faces }));
  // Probes [a, b, c, d]: unsigned dihedral along a→b between the faces through c and d.
  const opposite = (a, c, face) => triangles.find(t => t.face === face && t.ids.includes(a) && t.ids.includes(c)).ids.find(v => v !== a && v !== c);
  const probe = (ids, f1, f2) => { const k = (ids.length - 1) >> 1, a = ids[k], c = ids[k + 1]; return [a, c, opposite(a, c, f1), opposite(a, c, f2)]; };
  const corner_probes = [probe(lines.top_fold, 'body', 'tab:top'), probe(lines.tuck_T, 'tuck:TL', 'tuck:TR'), probe(lines.diag_TR, 'R', 'tuck:TR')];
  const tipOf = face => {
    const [x, y] = g.wing_outline[g.wing_tip_index], target = [uM + x, face === 'wing:far' ? y : -y];
    return [...wingIds[face]].find(([, pt]) => Math.hypot(pt[0] - target[0], pt[1] - target[1]) < 1e-12)?.[0];
  };
  const markers = [
    { name: 'spine_origin', ids: [], weights: [] },
    { name: 'bird_head', ids: [lookup.get(key('head', g.head_outline.at(-1)))], weights: [1] },
    { name: 'tail_fold', ids: [lines.top_fold[lines.top_fold.length >> 1]], weights: [1] },
    { name: 'body_fold', ids: [lines.body_fold[lines.body_fold.length >> 1]], weights: [1] },
    { name: 'square_centre', ids: [lines.tuck_T[0]], weights: [1] },
    { name: 'far_wing_tip', ids: [tipOf('wing:far')], weights: [1] },
    { name: 'near_wing_tip', ids: [tipOf('wing:near')], weights: [1] },
  ];
  if (markers.some(mk => mk.ids.some(v => v === undefined))) throw Error('Bird marker is not a mesh vertex');
  return { vertices, triangles, flat, layers, pins: [...pins], markers, attachment_edges: [lines.top_fold, lines.bottom_fold],
    corner_edges: ['body_fold', 'diag_TL', 'diag_BL', 'diag_TR', 'diag_BR', 'tuck_T', 'tuck_B', 'link_fold'].map(k => lines[k]), tab_edges: [], corner_probes, folds, pose: p };
}
