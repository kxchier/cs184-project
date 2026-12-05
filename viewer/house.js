// House with a chimney and a smoke tab, SI units. See docs/house.md.
// Same frame as the other models: spine along +y, pages symmetric about z.
//
// Every standing part is rigid paper and the whole card folds flat:
//
// - House. A closed box: four walls of side s and height H. The front corner O
//   sits on the spine and the two front walls are glued to the pages along the
//   45° lines dL and dR. Their common vertical r is perpendicular to both glue
//   lines at every angle (the V-fold of the hollow fins with a 90° paper
//   angle), so the walls are rectangles and the box is the rhombic prism
//   X = O + s(p·dL + q·dR) + z·r, square at 180° (as in the box pyramid).
// - Roof. A four-face pyramid roof. The two front faces are hinged to the
//   front wall tops and meet at a hip above the front corner: a V-fold whose
//   spine is the corner and whose pages are the two front walls. The back
//   faces do the same above the back corner. At 180° the four faces close into
//   the pyramid; at other angles the front and back pairs part slightly rather
//   than stretch.
// - Chimney. A square column on the right corner, its outer sides continuing
//   the right walls past the eaves. The roof faces are notched around it.
// - Smoke tab. A strip runs under the right page from a tab at the page's
//   front edge, turns once (a flat fold in the page plane), meets the
//   front-right wall's glue line at right angles under the chimney and runs
//   straight up the inside of that wall into the chimney. The smoke cloud rides
//   on its end. Each straight run lies on one rigid panel, and the run up the
//   wall crosses the glue fold at right angles, so the strip's length is the
//   same at every book angle: pushing the tab in by t lifts the cloud by
//   exactly t along the house's vertical, straight up at 180°.
// - Plants. The trees, bushes and fence behind the house are printed on a
//   wide V-fold on the spine (glue lines at 45°, ridge vertical at 180°): a
//   translate of the house's front corner, standing behind the back corner.
//   Lawn, path, shrubs and flowers are printed on the pages; door, windows and
//   potted plants on the walls.
import { triangulateOutline } from './butterfly.js';
const D = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (...v) => [0, 1, 2].map(k => v.reduce((s, x) => s + x[k], 0));
const scale = (a, s) => a.map(x => x * s);
const unit = a => scale(a, 1 / Math.hypot(...a));
const hex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

// General symmetric V-fold. Two rigid "pages" are half-planes sharing the
// spine line with unit direction e; aA and aB are unit in-page directions
// perpendicular to e. Glue lines leave the spine at φ from e in each page; the
// ridge makes the paper angle γ with both. `hint` picks the side when the
// pages are flat (aA = −aB). branch +1 is the raised solution (the book's
// V-folds), −1 the other (the roof hips, which lean back over the house).
export function vfold({ e, aA, aB, phi, gamma, hint, branch = 1 }) {
  const sum = add(aA, aB), flat = Math.hypot(...sum) <= 1e-12;
  const m = flat ? unit(hint) : unit(sum);
  const cosd = Math.max(-1, Math.min(1, dot(aA, m)));
  const c = Math.cos(phi), s = Math.sin(phi) * cosd, n = Math.hypot(c, s);
  const psi = Math.atan2(s, c) + branch * Math.acos(Math.max(-1, Math.min(1, Math.cos(gamma) / n)));
  const glue = a => add(scale(e, Math.cos(phi)), scale(a, Math.sin(phi)));
  return { gA: glue(aA), gB: glue(aB), r: add(scale(e, Math.cos(psi)), scale(m, Math.sin(psi))) };
}

// Book frame at opening θ: the house's glue directions dL, dR (45° lines), its
// vertical r, page directions away from the spine and page normals toward the
// book interior.
export function bookFrame(angle) {
  if (!Number.isFinite(angle) || angle < 0 || angle > 180) throw new Error('Opening angle must be within [0, 180] degrees');
  const h = angle * Math.PI / 360, sh = Math.sin(h), ch = Math.cos(h);
  const outL = [-sh, 0, ch], outR = [sh, 0, ch];
  const f = vfold({ e: [0, 1, 0], aA: outL, aB: outR, phi: 45 * D, gamma: 90 * D, hint: [0, 0, 1] });
  return { dL: f.gA, dR: f.gB, r: f.r, outL, outR, nL: [ch, 0, sh], nR: [-ch, 0, sh] };
}
// Point on a page from page coordinates (a out from the spine, y along it).
export const onPage = (f, side, a, y, lift = 0) => add(scale(side === 'left' ? f.outL : f.outR, a), [0, y, 0], scale(side === 'left' ? f.nL : f.nR, lift));

// Pieces are polygons or circles (approximated by 16-gons).
export function piecePoly(piece) {
  if (piece.poly) return piece.poly;
  const [cx, cy, r] = piece.circle;
  return Array.from({ length: 16 }, (_, k) => [cx + r * Math.cos(k * Math.PI / 8), cy + r * Math.sin(k * Math.PI / 8)]);
}
const validPiece = p => hex(p?.color) && ((Array.isArray(p.poly) && p.poly.length >= 3 && p.poly.every(q => q.length === 2 && q.every(Number.isFinite)))
  || (Array.isArray(p.circle) && p.circle.length === 3 && p.circle.every(Number.isFinite) && p.circle[2] > 0));

export function validateHouse(config) {
  if (config?.schema_version !== 1 || config.model !== 'rigid_house_smoke_tab' ||
      config.units !== 'SI' || config.frame !== 'spine_y_symmetric_pages_z_up') {
    throw new Error('Unsupported house configuration');
  }
  const g = config.geometry;
  const positive = (obj, keys, where) => keys.forEach(k => { if (!Number.isFinite(obj?.[k]) || obj[k] <= 0) throw new Error(`Invalid ${where}${k}`); });
  if (!Number.isFinite(g?.house?.y_m)) throw new Error('Invalid house.y_m');
  positive(g.house, ['side_m', 'wall_height_m', 'roof_height_m'], 'house.');
  positive(g.chimney, ['width_m', 'height_above_eave_m'], 'chimney.');
  positive(g.strip, ['tab_width_m', 'grip_m', 'turn_a_m'], 'strip.');
  const s = g.house.side_m, c = g.chimney.width_m;
  if (c >= s / 3) throw new Error('chimney.width_m must be less than a third of the house side');
  const cloud = g.smoke?.outline;
  if (!Array.isArray(cloud) || cloud.length < 3 || !cloud.every(p => p.length === 2 && p.every(Number.isFinite))) throw new Error('Invalid smoke.outline');
  const us = cloud.map(p => p[0]), vs = cloud.map(p => p[1]);
  if (Math.min(...us) <= -c / 2 || Math.max(...us) >= c / 2) throw new Error('smoke.outline must fit inside the chimney');
  if (Math.max(...vs) - Math.min(...vs) > g.house.wall_height_m + g.chimney.height_above_eave_m - 0.006) throw new Error('smoke.outline is too tall to hide in the house and chimney');
  // The strip's turn must lie beyond its glue-line crossing, on the page.
  const G = stripStart(g);
  if (!(g.strip.turn_a_m > G[0] && g.strip.turn_a_m + g.strip.tab_width_m / 2 < 0.13)) throw new Error('strip.turn_a_m must lie between the chimney and the page edge');
  if (!(G[1] - (g.strip.turn_a_m - G[0]) > -0.035)) throw new Error('strip turn falls off the page front edge');
  const b = g.backdrop;
  if (!Number.isFinite(b?.y_m)) throw new Error('Invalid backdrop.y_m');
  if (b.y_m <= g.house.y_m + s * Math.SQRT2) throw new Error('backdrop.y_m must lie behind the house');
  for (const side of ['left', 'right']) {
    if (!Array.isArray(b[side]) || !b[side].length || !b[side].every(validPiece)) throw new Error(`Invalid backdrop.${side}`);
    if (b[side].some(p => piecePoly(p).some(([u, v]) => !(u >= 0 && v >= 0)))) throw new Error(`backdrop.${side} pieces must lie in u ≥ 0, v ≥ 0`);
  }
  if (!Array.isArray(g.wall_decals) || !g.wall_decals.every(d => ['front_left', 'front_right', 'back_left', 'back_right'].includes(d.wall) && validPiece(d))) throw new Error('Invalid wall_decals');
  if (!Array.isArray(g.page_decals) || !g.page_decals.every(d => ['left', 'right'].includes(d.page) && validPiece(d))) throw new Error('Invalid page_decals');
  if (!g.colors || !['wall', 'wall_shade', 'roof', 'roof_shade', 'chimney', 'chimney_shade', 'smoke', 'tab', 'backdrop', 'paper'].every(k => hex(g.colors[k]))) throw new Error('Invalid colors');
  positive(g, ['glue_tab_m'], '');
  // Backdrop paper for the flexible model: a skyline of base cells per half,
  // sharing the ridge column.
  const paper = b.paper;
  positive(paper, ['cell_u_m', 'cell_v_m'], 'backdrop.paper.');
  for (const side of ['left', 'right']) {
    const cols = paper[`${side}_columns`];
    if (!Array.isArray(cols) || !cols.length || !cols.every(h => Number.isInteger(h) && h > 0)) throw new Error(`Invalid backdrop.paper.${side}_columns`);
  }
  if (paper.left_columns[0] !== paper.right_columns[0]) throw new Error('backdrop paper halves must share the ridge column height');
  const t = config.tab_push_m ?? 0;
  if (!Number.isFinite(t) || t < 0 || t > smokeTravel(g) + 1e-12) throw new Error('tab_push_m must lie between 0 and the smoke travel');
}

// Where the strip crosses the front-right glue line (page coordinates): under
// the middle of the chimney.
export function stripStart(g) {
  const along = g.house.side_m - g.chimney.width_m / 2;
  return [along * Math.SQRT1_2, g.house.y_m + along * Math.SQRT1_2];
}
// At rest (t = 0) the cloud's top sits 2 mm below the chimney top, hidden in
// the chimney and the house. Full travel lifts its bottom 1 mm clear.
export function smokeRest(g) {
  return g.house.wall_height_m + g.chimney.height_above_eave_m - 0.002 - Math.max(...g.smoke.outline.map(p => p[1]));
}
export function smokeTravel(g) {
  const vs = g.smoke.outline.map(p => p[1]);
  return Math.max(...vs) - Math.min(...vs) + 0.003;
}
// Lengths of the strip's runs at tab push t: page diagonal (glue line → turn),
// page straight (turn → front edge), wall (glue line → cloud) and the tab
// sticking out past the front edge.
export function stripRuns(g, t) {
  const G = stripStart(g), diag = (g.strip.turn_a_m - G[0]) * Math.SQRT2;
  const turnY = G[1] - (g.strip.turn_a_m - G[0]);
  return { diag, straight: turnY + 0.035, wall: smokeRest(g) + t, turnY, tab: g.strip.grip_m + smokeTravel(g) - t };
}

// Rigid pose of every part at book angle θ and tab push t.
export function housePose(config, angle) {
  const g = config.geometry, f = bookFrame(angle), t = config.tab_push_m ?? 0;
  const { side_m: s, wall_height_m: H, roof_height_m: h, y_m } = g.house, c = g.chimney.width_m;
  const O = [0, y_m, 0];
  const box = (p, q, z) => add(O, scale(f.dL, s * p), scale(f.dR, s * q), scale(f.r, z));
  // Hips: at 180° both run from their corner to the point roof_height_m above
  // the centre of the square, so their paper angle with each eave is β.
  const L = Math.hypot(s * Math.SQRT1_2, h), beta = Math.acos((s / 2) / L);
  const hip = (a, b) => vfold({ e: f.r, aA: a, aB: b, phi: 90 * D, gamma: beta, hint: unit(add(a, b)), branch: -1 }).r;
  const C = box(0, 0, H), K = box(1, 1, H);
  const hipF = hip(f.dL, f.dR), hipB = hip(scale(f.dR, -1), scale(f.dL, -1));
  const runs = stripRuns(g, t), G0 = stripStart(g);
  const G = onPage(f, 'right', G0[0], G0[1]);
  const turn = onPage(f, 'right', g.strip.turn_a_m, runs.turnY), edge = onPage(f, 'right', g.strip.turn_a_m, -0.035);
  return { f, O, box, C, K, hipF, hipB, L, beta, G, turn, edge, runs, travel: smokeTravel(g), t, s, H, c,
    apexF: add(C, scale(hipF, L)), apexB: add(K, scale(hipB, L)), smokeAnchor: add(G, scale(f.r, runs.wall)) };
}

// Ear clipping needs counter-clockwise polygons.
const ccw = poly => { let a = 0; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }); return a > 0 ? poly : [...poly].reverse(); };
// Unit normal of the plane spanned by a and b, pointing away from `inside`.
const outward = (a, b, inside) => { const n = unit(cross(a, b)); return dot(n, inside) > 0 ? scale(n, -1) : n; };

// Parts: coloured flat polygons and a map from flat (u, v) to 3D. `kind`
// groups them: standing paper, printed decals, the smoke and the tab.
// layers = false drops the display offsets between coplanar prints (the tests
// check the paper geometry that way).
export function houseParts(config, angle, layers = true) {
  const g = config.geometry, P = housePose(config, angle), { f, box, s, H, c } = P;
  const hc = g.chimney.height_above_eave_m, col = g.colors, parts = [];
  const push = (name, polys, map, kind = 'standing') => parts.push({ name, polys, map, kind });
  // Prints are drawn a hair in front of the paper they sit on, to keep
  // coplanar layers apart. The gap shrinks to zero as the book closes, so a
  // print never shows through a page its paper lies against.
  const gap = layers ? 0.0002 * Math.sin(angle * Math.PI / 360) : 0;
  const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  // Walls in flat coordinates (u along the wall, v up), with their outward
  // normals for the printed decals.
  const walls = {
    front_left: { map: ([u, v]) => box(u / s, 0, v), n: outward(f.dL, f.r, f.dR), color: col.wall },
    front_right: { map: ([u, v]) => box(0, u / s, v), n: outward(f.dR, f.r, f.dL), color: col.wall },
    back_left: { map: ([u, v]) => box(1, u / s, v), n: outward(f.dR, f.r, scale(f.dL, -1)), color: col.wall_shade },
    back_right: { map: ([u, v]) => box(u / s, 1, v), n: outward(f.dL, f.r, scale(f.dR, -1)), color: col.wall_shade },
  };
  for (const [name, w] of Object.entries(walls)) push(`wall_${name}`, [{ color: w.color, poly: rect(0, s, 0, H) }], w.map);
  // Chimney: four sides of the column over the plan square p ∈ [0, c/s],
  // q ∈ [1 − c/s, 1]. The outer two continue the right walls; the inner two
  // start at the eave height, inside the roof.
  push('chimney_front', [{ color: col.chimney, poly: rect(s - c, s, H, H + hc) }], walls.front_right.map);
  push('chimney_back', [{ color: col.chimney_shade, poly: rect(0, c, H, H + hc) }], walls.back_right.map);
  push('chimney_inner_left', [{ color: col.chimney_shade, poly: rect(s - c, s, H, H + hc) }], ([u, v]) => box(c / s, u / s, v));
  push('chimney_inner_front', [{ color: col.chimney_shade, poly: rect(0, c, H, H + hc) }], ([u, v]) => box(u / s, 1 - c / s, v));
  // Roof faces in flat coordinates: a along the eave from the corner, b across
  // the face toward its apex (the hip meets the eave at the paper angle β). The
  // right faces are notched around the chimney: at 180° the notch is exactly
  // the chimney's plan square.
  const rise = P.L * Math.sin(P.beta), slope = 2 * c / s * rise;
  const whole = [[0, 0], [s, 0], [s / 2, rise]], notched = [[0, 0], [s - c, 0], [s - c, slope], [s / 2, rise]];
  const face = (name, corner, eave, hipDir, poly, color) => {
    const across = scale(add(hipDir, scale(eave, -Math.cos(P.beta))), 1 / Math.sin(P.beta));
    push(name, [{ color, poly }], ([a, b]) => add(corner, scale(eave, a), scale(across, b)));
  };
  face('roof_front_left', P.C, f.dL, P.hipF, whole, col.roof);
  face('roof_front_right', P.C, f.dR, P.hipF, notched, col.roof);
  face('roof_back_left', P.K, scale(f.dR, -1), P.hipB, whole, col.roof_shade);
  face('roof_back_right', P.K, scale(f.dL, -1), P.hipB, notched, col.roof_shade);
  // Smoke: parallel to the front-right wall and centred on the strip; u along
  // the wall, v up from the strip's end. It sits 0.5 mm into the column along
  // dL (not along the wall normal, which would slide it sideways across the
  // column as the rhombus flattens).
  push('smoke', [{ color: col.smoke, poly: g.smoke.outline }],
    ([u, v]) => add(P.smokeAnchor, scale(f.dR, u), scale(f.r, v), scale(f.dL, 0.0005)), 'smoke');
  // Tab: the visible end of the strip, sticking out of the right page's front
  // edge; pushing it in by t shortens it by t.
  const w = g.strip.tab_width_m / 2;
  push('tab', [{ color: col.tab, poly: rect(-w, w, -P.runs.tab, 0) }],
    ([a, y]) => onPage(f, 'right', g.strip.turn_a_m + a, -0.035 + y, 0.0003), 'tab');
  // Backdrop: a V-fold on the spine behind the house, printed with the
  // greenery. Later pieces are drawn in front of earlier ones: earlier pieces
  // step back, away from the page the printed face folds onto.
  const back = [0, g.backdrop.y_m, 0];
  for (const [side, dir] of [['left', f.dL], ['right', f.dR]]) {
    const front = outward(dir, f.r, [0, 1, 0]), last = g.backdrop[side].length - 1;
    g.backdrop[side].forEach((piece, k) => push(`backdrop_${side}`, [{ color: piece.color, poly: piecePoly(piece) }],
      ([u, v]) => add(back, scale(dir, u), scale(f.r, v), scale(front, -gap * 0.3 * (last - k)))));
  }
  // Printed decals on the walls and pages.
  g.wall_decals.forEach(d => push(`decal_${d.wall}`, [{ color: d.color, poly: piecePoly(d) }],
    ([u, v]) => add(walls[d.wall].map([u, v]), scale(walls[d.wall].n, gap * (1 + (d.layer ?? 0)))), 'decal'));
  g.page_decals.forEach(d => push(`decal_page_${d.page}`, [{ color: d.color, poly: piecePoly(d) }],
    ([a, y]) => onPage(f, d.page, a, y, layers ? 0.0001 * (1 + (d.layer ?? 0)) : 0), 'decal'));
  return { parts, pose: P };
}

// Rendering mesh: unwelded coloured triangles, plus fold lines, the hidden
// strip and markers.
export function houseMesh(config, angle, layers = true) {
  validateHouse(config);
  const { parts, pose: P } = houseParts(config, angle, layers), { f, s, H, c } = P;
  const hc = config.geometry.chimney.height_above_eave_m;
  const vertices = [], triangles = [];
  parts.forEach(part => part.polys.forEach(({ color, poly }) => {
    const flat = ccw(poly);
    for (const ids of triangulateOutline(flat)) {
      const base = vertices.length;
      ids.forEach(k => vertices.push(part.map(flat[k])));
      triangles.push({ ids: [base, base + 1, base + 2], panel: 5, color, part: part.name, kind: part.kind });
    }
  }));
  const point = p => { vertices.push(p); return vertices.length - 1; };
  const line = (...pts) => pts.map(point);
  // Fold lines: front-wall and backdrop glue lines, wall corners (the chimney
  // corner up to its top), eaves and hips.
  const back = [0, config.geometry.backdrop.y_m, 0];
  const reach = side => Math.max(...config.geometry.backdrop[side].flatMap(p => piecePoly(p).map(q => q[0])));
  const attachment_edges = [line(P.O, P.box(1, 0, 0)), line(P.O, P.box(0, 1, 0)),
    line(back, add(back, scale(f.dL, reach('left')))), line(back, add(back, scale(f.dR, reach('right'))))];
  const corner_edges = [
    line(P.O, P.C), line(P.box(1, 0, 0), P.box(1, 0, H)), line(P.box(0, 1, 0), P.box(0, 1, H + hc)), line(P.box(1, 1, 0), P.K),
    line(P.C, P.box(1, 0, H), P.K, P.box(0, 1, H), P.C), line(P.C, P.apexF), line(P.K, P.apexB),
  ];
  // The hidden strip, drawn just above the page.
  const lift = p => add(p, scale(f.nR, 0.0004));
  const strip = line(lift(P.edge), lift(P.turn), lift(P.G), P.smokeAnchor);
  const cloud = config.geometry.smoke.outline;
  const cu = cloud.reduce((t, p) => t + p[0], 0) / cloud.length, cv = cloud.reduce((t, p) => t + p[1], 0) / cloud.length;
  const markers = [
    ['house_front_corner', P.O],
    ['roof_apex_front', P.apexF],
    ['chimney_top', P.box(c / (2 * s), 1 - c / (2 * s), H + hc)],
    ['smoke_centre', add(P.smokeAnchor, scale(f.dR, cu), scale(f.r, cv))],
    ['tab_end', onPage(f, 'right', config.geometry.strip.turn_a_m, -0.035 - P.runs.tab)],
  ].map(([name, p]) => ({ name, ids: [point(p)], weights: [1] }));
  const areas = Array(vertices.length).fill(0);
  for (const { ids } of triangles) {
    const [a, b, d] = ids.map(i => vertices[i]);
    const area = Math.hypot(...cross([0, 1, 2].map(k => b[k] - a[k]), [0, 1, 2].map(k => d[k] - a[k]))) / 2;
    ids.forEach(i => areas[i] += area / 3);
  }
  return { resolution: 1, mounting: 'house_smoke_tab', geometry_type: 'house', reference: vertices.flat(), triangles, areas,
    pins: [], ridge: [], uv: [], outline_uv: [], markers, attachment_edges, free_boundaries: [strip], corner_edges, tab_edges: [],
    corner_probes: null, pose: P };
}

// Flexible mesh for the solver: the paper of the house, roof, chimney and
// backdrop as welded n-grids, with glue tabs pinned to the pages. The smoke,
// its strip and the tab are not included, nor are the prints. The two roof
// halves are separate: the front and back pairs of faces are not joined along
// the side hips. The chimney must be a quarter of the house side wide so its
// corners fall on the wall grid. Even n only (the roof notch and the probes
// need n/2).
//
// Lattice: walls use p, q in units of s/(4n) (so the wall grid, s/(2n), and
// the chimney, s/4, both fall on it) and height rows 0..n up to the eaves, then
// n..2n up the chimney. Roof faces use (a, b): a along the eave in steps of
// s/(2n), b across the face toward the apex in n steps; the left half (a ≤ n)
// is bounded by the hip to the corner (b = a), the right half by the side hip
// (b = 2n − a), and the notch is the cells with a ≥ 3n/2.
export function houseTopology(config, angle, n) {
  if (!Number.isInteger(n) || n < 2 || n % 2) throw Error('House meshes need an even resolution');
  validateHouse(config);
  const g = config.geometry, { side_m: s, wall_height_m: H } = g.house, c = g.chimney.width_m, hc = g.chimney.height_above_eave_m;
  if (Math.abs(c - s / 4) > 1e-12) throw Error('The flexible house needs chimney.width_m = house.side_m / 4');
  const P = housePose({ ...config, tab_push_m: 0 }, angle), f = P.f, col = g.colors;
  const vertices = [], triangles = [], lookup = new Map(), pins = new Set(), folds = [];
  const vid = (key, make) => { if (!lookup.has(key)) { lookup.set(key, vertices.length); vertices.push(make()); } return lookup.get(key); };
  const U = 4 * n, zAt = k => k <= n ? k * H / n : H + (k - n) * hc / n;
  const wp = (A, B, k) => vid(`w${A},${B},${k}`, () => P.box(A / U, B / U, zAt(k)));
  let faces = 0;
  const quad = (a, b, cc, d, props) => { triangles.push({ ids: [a, b, cc], ...props }, { ids: [a, cc, d], ...props }); };
  // A wall sheet: `cells` grid steps of 2 units from `start` along `step`, rows k0..k1.
  const sheet = ([A0, B0], [dA, dB], cells, k0, k1, props) => {
    for (let t = 0; t < cells; t++) for (let k = k0; k < k1; k++) {
      const at = (tt, kk) => wp(A0 + 2 * dA * tt, B0 + 2 * dB * tt, kk);
      quad(at(t, k), at(t + 1, k), at(t + 1, k + 1), at(t, k + 1), props);
    }
  };
  const face = (part, panel, color) => ({ part, panel, color, face: faces++, box: 0 });
  const FL = face('wall_front_left', 0, col.wall), FR = face('wall_front_right', 1, col.wall);
  const BL = face('wall_back_left', 1, col.wall_shade), BR = face('wall_back_right', 0, col.wall_shade);
  sheet([0, 0], [1, 0], 2 * n, 0, n, FL);
  sheet([0, 0], [0, 1], 2 * n, 0, n, FR);
  sheet([U, 0], [0, 1], 2 * n, 0, n, BL);
  sheet([0, U], [1, 0], 2 * n, 0, n, BR);
  // Chimney: the outer sides continue the right walls (same sheets); the inner
  // sides close the column.
  sheet([0, 3 * n], [0, 1], n / 2, n, 2 * n, { ...FR, color: col.chimney });
  sheet([0, U], [1, 0], n / 2, n, 2 * n, { ...BR, color: col.chimney_shade });
  const IL = face('chimney_inner_left', 1, col.chimney_shade), IF = face('chimney_inner_front', 0, col.chimney_shade);
  sheet([n, 3 * n], [0, 1], n / 2, n, 2 * n, IL);
  sheet([0, 3 * n], [1, 0], n / 2, n, 2 * n, IF);
  const line = (pts) => pts;
  const range = (k0, k1, fn) => Array.from({ length: k1 - k0 + 1 }, (_, i) => fn(k0 + i));
  const corner_edges = [], attachment_edges = [], tab_edges = [];
  for (const [A, B, k1, a, b, name] of [[0, 0, n, FL, FR, 'front_corner'], [U, 0, n, FL, BL, 'left_corner'], [0, U, 2 * n, FR, BR, 'right_corner'], [U, U, n, BL, BR, 'back_corner'],
    [n, U, 2 * n, BR, IL, 'chimney_corner'], [n, 3 * n, 2 * n, IL, IF, 'chimney_corner'], [0, 3 * n, 2 * n, IF, FR, 'chimney_corner']]) {
    const k0 = name === 'chimney_corner' ? n : 0, pts = line(range(k0, k1, k => wp(A, B, k)));
    corner_edges.push(pts); folds.push({ line: pts, box: 0, fold: name, faces: [a.face, b.face] });
  }
  // Roof faces.
  const rise = P.L * Math.sin(P.beta);
  const roof = (part, panel, color, corner, eave, hipDir, eaveKey, hipKey, notched) => {
    const props = face(part, panel, color);
    const across = scale(add(hipDir, scale(eave, -Math.cos(P.beta))), 1 / Math.sin(P.beta));
    const at = (a, b) => b === 0 ? eaveKey(a) : a === b ? vid(`${hipKey}${a}`, () => add(corner, scale(eave, a * s / (2 * n)), scale(across, b * rise / n)))
      : vid(`${part}${a},${b}`, () => add(corner, scale(eave, a * s / (2 * n)), scale(across, b * rise / n)));
    for (let a = 0; a < 2 * n; a++) for (let b = 0; b < n; b++) {
      if (notched && a >= 3 * n / 2) continue;
      if (a < n) {
        if (b + 1 <= a) quad(at(a, b), at(a + 1, b), at(a + 1, b + 1), at(a, b + 1), props);
        else if (b === a) triangles.push({ ids: [at(a, b), at(a + 1, b), at(a + 1, b + 1)], ...props });
      } else {
        if (b + 1 <= 2 * n - a - 1) quad(at(a, b), at(a + 1, b), at(a + 1, b + 1), at(a, b + 1), props);
        else if (b === 2 * n - a - 1) triangles.push({ ids: [at(a, b), at(a + 1, b), at(a, b + 1)], ...props });
      }
    }
    return { props, at };
  };
  const RFL = roof('roof_front_left', 1, col.roof, P.C, f.dL, P.hipF, a => wp(2 * a, 0, n), 'hipF', false);
  const RFR = roof('roof_front_right', 0, col.roof, P.C, f.dR, P.hipF, a => wp(0, 2 * a, n), 'hipF', true);
  const RBL = roof('roof_back_left', 0, col.roof_shade, P.K, scale(f.dR, -1), P.hipB, a => wp(U, U - 2 * a, n), 'hipB', false);
  const RBR = roof('roof_back_right', 1, col.roof_shade, P.K, scale(f.dL, -1), P.hipB, a => wp(U - 2 * a, U, n), 'hipB', true);
  // Eaves (wall top to roof face) and hips (between the faces of a pair).
  for (const [wall, r, last] of [[FL, RFL, 2 * n], [FR, RFR, 3 * n / 2], [BL, RBL, 2 * n], [BR, RBR, 3 * n / 2]]) {
    const pts = range(0, last, a => r.at(a, 0));
    corner_edges.push(pts); folds.push({ line: pts, box: 0, fold: 'eave', faces: [wall.face, r.props.face] });
  }
  for (const [a, b] of [[RFL, RFR], [RBL, RBR]]) {
    const pts = range(0, n, k => a.at(k, k));
    corner_edges.push(pts); folds.push({ line: pts, box: 0, fold: 'hip', faces: [a.props.face, b.props.face] });
  }
  // Glue tabs: pinned flat on the pages beyond a glue line, on its front side.
  const tL = cross([...f.nL], f.dL), tR = cross(f.dR, f.nR), tab = g.glue_tab_m;
  const glue = (hinge, dir, owner, fold) => {
    const outer = hinge.map(h => { vertices.push(add(vertices[h], scale(dir, tab))); return vertices.length - 1; });
    const props = { ...face(`${owner.part}_tab`, 2, col.paper), part: `${owner.part}_tab` };
    for (let t = 0; t + 1 < hinge.length; t++) quad(outer[t], outer[t + 1], hinge[t + 1], hinge[t], props);
    [...hinge, ...outer].forEach(v => pins.add(v));
    attachment_edges.push(hinge); tab_edges.push(outer);
    folds.push({ line: hinge, box: 0, fold, faces: [owner.face, props.face] });
  };
  glue(range(0, 2 * n, a => wp(2 * a, 0, 0)), tL, FL, 'glue');
  glue(range(0, 2 * n, a => wp(0, 2 * a, 0)), tR, FR, 'glue');
  // Backdrop: each half is a skyline of base cells (paper columns), each base
  // cell split n/2 × n/2. The halves share the ridge (u = 0).
  const paper = g.backdrop.paper, sub = n / 2, du = paper.cell_u_m / sub, dv = paper.cell_v_m / sub, B0 = [0, g.backdrop.y_m, 0];
  const halves = {};
  for (const [side, dir, panel] of [['left', f.dL, 0], ['right', f.dR, 1]]) {
    const props = face(`backdrop_${side}`, panel, col.backdrop), cols = paper[`${side}_columns`];
    const at = (i, j) => vid(i === 0 ? `ridge${j}` : `bd${side}${i},${j}`, () => add(B0, scale(dir, i * du), scale(f.r, j * dv)));
    cols.forEach((h, cc) => { for (let i = cc * sub; i < (cc + 1) * sub; i++) for (let j = 0; j < h * sub; j++) quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), props); });
    halves[side] = { props, at, cols, dir };
  }
  const ridge = range(0, paper.left_columns[0] * sub, j => halves.left.at(0, j));
  corner_edges.push(ridge); folds.push({ line: ridge, box: 1, fold: 'backdrop_ridge', faces: [halves.left.props.face, halves.right.props.face] });
  glue(range(0, halves.left.cols.length * sub, i => halves.left.at(i, 0)), tL, halves.left.props, 'backdrop_glue');
  glue(range(0, halves.right.cols.length * sub, i => halves.right.at(i, 0)), tR, halves.right.props, 'backdrop_glue');
  // Markers and probes.
  const top = side => { const cols = halves[side].cols, h = Math.max(...cols), cc = cols.lastIndexOf(h); return halves[side].at((cc + 1) * sub, h * sub); };
  const markers = [
    ['house_front_corner', [wp(0, 0, 0)]], ['house_corner_top', [wp(0, 0, n)]], ['house_back_top', [wp(U, U, n)]],
    ['roof_apex_front', [RFL.at(n, n)]], ['roof_apex_back', [RBL.at(n, n)]],
    ['chimney_top', [wp(0, 3 * n, 2 * n), wp(0, U, 2 * n), wp(n, U, 2 * n), wp(n, 3 * n, 2 * n)]],
    ['backdrop_top_left', [top('left')]], ['backdrop_top_right', [top('right')]],
  ].map(([name, ids]) => ({ name, ids, weights: ids.map(() => 1 / ids.length) }));
  const h = n / 2;
  const corner_probes = [
    [wp(2, 0, h), wp(0, 0, h), wp(0, 2, h)],
    [wp(U, U - 2, h), wp(U, U, h), wp(U - 2, U, h)],
    [RFL.at(h, h), RFL.at(h + 1, h + 1), RFL.at(h + 1, h), RFR.at(h + 1, h)],
    [RBL.at(h, h), RBL.at(h + 1, h + 1), RBL.at(h + 1, h), RBR.at(h + 1, h)],
    [ridge[0], ridge.at(-1), halves.left.at(1, 1), halves.right.at(1, 1)],
  ];
  return { vertices, triangles, pins: [...pins], markers, attachment_edges, corner_edges, tab_edges, corner_probes, folds };
}
