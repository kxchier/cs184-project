// Box pyramid ("tumbling blocks") pop-up, SI units. See docs/pyramid.md.
// Same frame as the other models: spine along +y, pages symmetric about z.
//
// Four equal open square tubes on a 180° spread. Two sit on the spread, one
// per page, touching at the spine. The back cube sits behind them, and the top
// cube stands on it. Only the two outer front faces are glued: each is hinged
// to its page along a line at 45° to the spine, running back from the spine
// point O.
//
// Kinematics. Let dL, dR be the unit hinge directions in the left and right
// pages. Every tube fold stays parallel to r(θ) ⟂ dL, dR, so each face (one
// side along dL or dR, the other along r) stays a rectangle. With the hinge
// edges fixed, the only solution on the folding branch is affine:
//     X(p, q, z) = O + s·(p·dL + q·dR) + z·r
// with lattice cells (p, q) in units of the side s:
//     cube 1 (left page)   p ∈ [1,2], q ∈ [0,1], z ∈ [0, H]
//     cube 2 (right page)  p ∈ [0,1], q ∈ [1,2], z ∈ [0, H]
//     cube 3 (top)         p ∈ [1,2], q ∈ [1,2], z ∈ [H, 2H]
//     cube 4 (back)        p ∈ [1,2], q ∈ [1,2], z ∈ [0, H]
// The cells are square at 180° and flatten to rhombi of angle
// acos((1 + cos θ)/2) as the book closes. Every point keeps p, q, z ≥ 0, so
// nothing passes behind either page.
const SQ = Math.SQRT1_2;

export function validatePyramid(config) {
  if (config.schema_version !== 1 || config.model !== 'rigid_box_pyramid' ||
      config.units !== 'SI' || config.frame !== 'spine_y_symmetric_pages_z_up') {
    throw new Error('Unsupported box pyramid configuration');
  }
  const g = config.geometry;
  for (const key of ['side_m', 'height_m', 'glue_tab_m']) {
    if (!Number.isFinite(g?.[key]) || g[key] <= 0) throw new Error(`Invalid ${key}`);
  }
  if (!Number.isFinite(g.spine_offset_m)) throw new Error('Invalid spine_offset_m');
  const rest = config.crease_rest_opening_deg;
  if (!Number.isFinite(rest) || rest <= 0 || rest > 180) throw new Error('Invalid crease_rest_opening_deg');
}

// Hinge directions, common fold direction and tab directions at book angle θ.
export function pyramidFrame(angle) {
  if (!Number.isFinite(angle) || angle < 0 || angle > 180) throw new Error('Opening angle must be within [0, 180] degrees');
  const half = angle * Math.PI / 360, sh = Math.sin(half), ch = Math.cos(half);
  const dL = [-sh * SQ, SQ, ch * SQ], dR = [sh * SQ, SQ, ch * SQ];
  const n = Math.hypot(ch, 1), r = [0, -ch / n, 1 / n];
  // In-page directions perpendicular to each hinge, away from its cube.
  const tL = [-sh * SQ, -SQ, ch * SQ], tR = [sh * SQ, -SQ, ch * SQ];
  return { dL, dR, r, tL, tR };
}

// Rigid rhombus angle of every tube cross-section (radians).
export const rhombusAngle = angle => Math.acos((1 + Math.cos(angle * Math.PI / 180)) / 2);

export const cubes = [
  { name: 'left', cell: [1, 0], level: 0 },
  { name: 'right', cell: [0, 1], level: 0 },
  { name: 'top', cell: [1, 1], level: 1 },
  { name: 'back', cell: [1, 1], level: 0 },
];

export function pyramidPoint(config, angle, p, q, z) {
  const { side_m: s, spine_offset_m: y0 } = config.geometry;
  const { dL, dR, r } = pyramidFrame(angle);
  return [0, 1, 2].map(k => s * (p * dL[k] + q * dR[k]) + z * r[k] + (k === 1 ? y0 : 0));
}

// Mesh topology. Each tube wall is an n×n grid of quads. Walls along dL
// (constant q) are panel 0 and walls along dR (constant p) panel 1, so no
// bending acts across a tube fold. Vertices are keyed by lattice point, so
// coincident points are shared: glued joints. A wall shared by two cubes
// (each lower cube's back-inner wall is also a front wall of the back cube) is
// meshed once. Where the back cube meets the top cube, their walls join in
// the same panel and bend as one sheet. Each fold names the two walls it joins.
export function pyramidTopology(config, angle, n) {
  if (!Number.isInteger(n) || n < 2 || n % 2) throw Error('Pyramid meshes need an even resolution');
  const { height_m: H, glue_tab_m: tab } = config.geometry;
  const frame = pyramidFrame(angle);
  const vertices = [], triangles = [], lookup = new Map(), pins = new Set();
  // Integer lattice: P, Q in units of s/n, Z in units of H/n (0..2n).
  const id = (P, Q, Z) => {
    const key = `${P},${Q},${Z}`;
    if (!lookup.has(key)) { lookup.set(key, vertices.length); vertices.push(pyramidPoint(config, angle, P / n, Q / n, Z * H / n)); }
    return lookup.get(key);
  };
  // The four walls of each cube, counterclockwise from its front corner
  // (seen from above at 180°): [start lattice point, step].
  const square = [[[n, n], [1, 0]], [[2 * n, n], [0, 1]], [[2 * n, 2 * n], [-1, 0]], [[n, 2 * n], [0, -1]]];
  const cubeWalls = [
    [[[n, 0], [1, 0]], [[2 * n, 0], [0, 1]], [[2 * n, n], [-1, 0]], [[n, n], [0, -1]]], // left
    [[[0, n], [0, 1]], [[0, 2 * n], [1, 0]], [[n, 2 * n], [0, -1]], [[n, n], [-1, 0]]], // right
    square, // top
    square, // back
  ];
  const wallKey = ([P0, Q0], [dP, dQ], z0) =>
    [[P0, Q0], [P0 + n * dP, Q0 + n * dQ]].map(e => e.join(',')).sort().join('|') + `@${z0}`;
  const wallIndex = new Map();
  let faceCount = 0;
  const wall = (start, step, z0, box) => {
    const key = wallKey(start, step, z0);
    if (wallIndex.has(key)) return wallIndex.get(key);
    const [[P0, Q0], [dP, dQ]] = [start, step], face = faceCount++, panel = dQ === 0 ? 0 : 1;
    wallIndex.set(key, face);
    const at = (t, k) => id(P0 + dP * t, Q0 + dQ * t, z0 + k);
    for (let t = 0; t < n; t++) for (let k = 0; k < n; k++) {
      triangles.push({ ids: [at(t, k), at(t + 1, k), at(t + 1, k + 1)], panel, box, face });
      triangles.push({ ids: [at(t, k), at(t + 1, k + 1), at(t, k + 1)], panel, box, face });
    }
    return face;
  };
  const corner_edges = [], corner_probes = [], markers = [], folds = [];
  cubes.forEach(({ level }, c) => {
    const z0 = level * n, list = cubeWalls[c];
    const faces = list.map(([start, step]) => wall(start, step, z0, c));
    list.forEach(([[P0, Q0]], k) => {
      // Vertical fold at this wall's start corner, between it and the previous wall.
      const line = Array.from({ length: n + 1 }, (_, j) => id(P0, Q0, z0 + j));
      corner_edges.push(line);
      folds.push({ line, box: c, fold: `corner${k}`, faces: [faces[(k + 3) % 4], faces[k]] });
    });
    const [P0, Q0] = list[0][0], mid = z0 + n / 2;
    corner_probes.push([id(P0 + 1, Q0, mid), id(P0, Q0, mid), id(P0, Q0 + 1, mid)]);
    markers.push(
      { name: `cube${c + 1}_front_corner`, ids: [id(P0, Q0, mid)], weights: [1] },
      { name: `cube${c + 1}_back_corner`, ids: [id(P0 + n, Q0 + n, mid)], weights: [1] },
    );
  });
  // Page hinges: bottom edges of the two outer front faces, with glue tabs.
  const attachment_edges = [], tab_edges = [];
  for (const [c, start, step, dir] of [[0, [n, 0], [1, 0], frame.tL], [1, [0, n], [0, 1], frame.tR]]) {
    const hinge = Array.from({ length: n + 1 }, (_, t) => id(start[0] + step[0] * t, start[1] + step[1] * t, 0));
    const outer = hinge.map(h => { vertices.push(vertices[h].map((v, k) => v + dir[k] * tab)); return vertices.length - 1; });
    const face = faceCount++;
    for (let t = 0; t < n; t++) {
      triangles.push({ ids: [outer[t], outer[t + 1], hinge[t + 1]], panel: 2, box: c, face });
      triangles.push({ ids: [outer[t], hinge[t + 1], hinge[t]], panel: 2, box: c, face });
    }
    [...hinge, ...outer].forEach(v => pins.add(v));
    attachment_edges.push(hinge); tab_edges.push(outer);
    folds.push({ line: hinge, box: c, fold: 'hinge', faces: [wallIndex.get(wallKey(start, step, 0)), face] });
  }
  markers.unshift({ name: 'spine_origin', ids: [], weights: [] });
  return { vertices, triangles, pins: [...pins], markers, attachment_edges, corner_edges, tab_edges, corner_probes, folds };
}
