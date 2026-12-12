// Hollow triangle fins: a row of V-folds along the spine, SI units. See docs/fins.md.
// Same frame as the other models: spine along +y, pages symmetric about z.
//
// Each fin is a hollow triangle (an outline of paper bands) folded in half
// along its altitude, the ridge. Its two half-bases are glued to the pages
// along lines that leave the spine point O = (0, y, 0) at the glue angle φ to
// the spine, toward +y, so seen from above each fin is a V opening toward +y.
// The paper angle at O between a half-base and the ridge is γ (90°: an
// isosceles triangle with a right angle at the foot of its altitude).
//
// Each fin may set its own half_base_m, glue_angle_deg and ridge_angle_deg
// (defaults: the geometry's), so the row can fan out as in the reference.
//
// Kinematics. With h = θ/2 the unit glue directions are
//     uL = (−sin φ sin h, cos φ, sin φ cos h),  uR = (sin φ sin h, cos φ, sin φ cos h)
// and the ridge r = (0, cos ψ, sin ψ) satisfies r·uL = r·uR = cos γ. With
// c = cos φ, s = sin φ cos h, n = √(c² + s²):
//     ψ = atan2(s, c) + acos(cos γ / n)     (raised branch)
// It needs φ < γ < 180° − φ. At 180° (γ = 90°) the ridge stands vertical and
// the fin's halves form a dihedral of 2φ; at 0° ψ = φ + γ and the fin lies
// flat in the closed pages. A point λ·r + μ·uL with λ, μ ≥ 0 is never behind
// either page. Fins with equal angles are translates of one another and nest
// without crossing; with differing angles that is checked numerically
// (tests/fins.test.js), not guaranteed.
const D = Math.PI / 180;

export function validateFins(config) {
  if (config.schema_version !== 1 || config.model !== 'rigid_hollow_fins' ||
      config.units !== 'SI' || config.frame !== 'spine_y_symmetric_pages_z_up') {
    throw new Error('Unsupported fins configuration');
  }
  const g = config.geometry;
  for (const key of ['half_base_m', 'band_m', 'glue_tab_m']) {
    if (!Number.isFinite(g?.[key]) || g[key] <= 0) throw new Error(`Invalid ${key}`);
  }
  const checkAngles = ({ phi, gamma }, where) => {
    if (!Number.isFinite(phi) || phi <= 0 || phi >= 90) throw new Error(`${where}glue_angle_deg must be between 0 and 90 degrees`);
    if (!Number.isFinite(gamma) || gamma <= phi || gamma >= 180 - phi) throw new Error(`${where}ridge_angle_deg must lie strictly between glue_angle_deg and 180° − glue_angle_deg`);
  };
  checkAngles({ phi: g?.glue_angle_deg, gamma: g?.ridge_angle_deg }, '');
  if (!Array.isArray(g.fins) || !g.fins.length) throw new Error('Invalid fins');
  g.fins.forEach((fin, i) => {
    if (!Number.isFinite(fin?.y_m)) throw new Error(`Invalid fins[${i}].y_m`);
    if (fin.half_base_m !== undefined && !(Number.isFinite(fin.half_base_m) && fin.half_base_m > 0)) throw new Error(`Invalid fins[${i}].half_base_m`);
    const a = finAngles(g, fin);
    checkAngles({ phi: a.phi / D, gamma: a.gamma / D }, `fins[${i}].`);
    if (!Number.isFinite(fin.height_m) || fin.height_m <= 0) throw new Error(`Invalid fins[${i}].height_m`);
    if (i && fin.y_m <= g.fins[i - 1].y_m) throw new Error('fins must be ordered along the spine');
    // The band must leave a hole: it has to be narrower than the half-triangle's inradius.
    if (g.band_m >= halfTriangle(g, fin).inradius) throw new Error(`band_m leaves no hole in fins[${i}]`);
  });
  const rest = config.crease_rest_opening_deg;
  if (!Number.isFinite(rest) || rest <= 0 || rest > 180) throw new Error('Invalid crease_rest_opening_deg');
}

// A fin's glue angle φ and ridge angle γ in radians.
export function finAngles(g, fin = {}) {
  return { phi: (fin.glue_angle_deg ?? g.glue_angle_deg) * D, gamma: (fin.ridge_angle_deg ?? g.ridge_angle_deg) * D };
}

// A fin's half-base (glue line length) in metres.
export const finHalfBase = (g, fin = {}) => fin.half_base_m ?? g.half_base_m;

// Glue directions, ridge direction and tab directions of a fin at book angle θ.
export function finFrame(config, angle, fin = {}) {
  if (!Number.isFinite(angle) || angle < 0 || angle > 180) throw new Error('Opening angle must be within [0, 180] degrees');
  const { phi, gamma } = finAngles(config.geometry, fin);
  const half = angle * Math.PI / 360, sh = Math.sin(half), ch = Math.cos(half);
  const c = Math.cos(phi), s = Math.sin(phi) * ch, n = Math.hypot(c, s);
  const psi = Math.atan2(s, c) + Math.acos(Math.max(-1, Math.min(1, Math.cos(gamma) / n)));
  const uL = [-Math.sin(phi) * sh, c, Math.sin(phi) * ch], uR = [Math.sin(phi) * sh, c, Math.sin(phi) * ch];
  const r = [0, Math.cos(psi), Math.sin(psi)];
  // In-page directions perpendicular to each glue line, outside the V.
  const tL = [-c * sh, -Math.sin(phi), c * ch], tR = [c * sh, -Math.sin(phi), c * ch];
  return { uL, uR, r, tL, tR, psi, gamma };
}

// Flat pattern of one fin: ridge along +v from O, left half at u < 0. The
// half-base runs at γ from the ridge. Returns the outer corners of one half
// (O, base end B, apex A, with B on the left) and its inner (hole) corners.
export function halfTriangle(g, fin, side = -1) {
  const { gamma } = finAngles(g, fin), b = finHalfBase(g, fin);
  const O = [0, 0], B = [side * b * Math.sin(gamma), b * Math.cos(gamma)], A = [0, fin.height_m];
  const len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const a = len(B, A), o = len(A, O), bb = len(O, B), per = a + o + bb;
  // Incentre: corners weighted by opposite side lengths.
  const I = [0, 1].map(k => (a * O[k] + o * B[k] + bb * A[k]) / per);
  const area = Math.abs(B[0] * A[1] - B[1] * A[0]) / 2, inradius = 2 * area / per;
  const shrink = 1 - g.band_m / inradius;
  const inner = [O, B, A].map(p => [0, 1].map(k => I[k] + (p[k] - I[k]) * shrink));
  return { outer: [O, B, A], inner, inradius };
}

// 3D position of flat-pattern point (u, v) of a fin.
export function finPoint(config, angle, fin, u, v, frame = finFrame(config, angle, fin)) {
  const mu = Math.abs(u) / Math.sin(frame.gamma), lambda = v - mu * Math.cos(frame.gamma);
  const d = u < 0 ? frame.uL : frame.uR;
  return [0, 1, 2].map(k => lambda * frame.r[k] + mu * d[k] + (k === 1 ? fin.y_m : 0));
}

// Rigid dihedral between a fin's two halves (radians).
export function finOpening(config, angle, fin = {}) {
  const { uL, uR, r } = finFrame(config, angle, fin);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const perp = d => { const t = d.reduce((s, v, k) => s + v * r[k], 0); return d.map((v, k) => v - t * r[k]); };
  const [p, q] = [perp(uL), perp(uR)];
  return Math.atan2(Math.hypot(...cross(p, q)), p.reduce((s, v, k) => s + v * q[k], 0));
}

// Mesh topology. Each half-frame is three bands (base, ridge, slant), each an
// n×n grid between an outer edge and the matching inner edge; the bands meet
// along the corner diagonals. Left halves are panel 0, right halves panel 1,
// glue tabs panel 2. Vertices are keyed by fin and flat-pattern point, so the
// two halves share the ridge line. Folds: the ridge of every fin and both
// glue hinges.
export function finsTopology(config, angle, n) {
  if (!Number.isInteger(n) || n < 2) throw Error('Fin meshes need a resolution of at least 2');
  const g = config.geometry, frames = g.fins.map(fin => finFrame(config, angle, fin));
  const vertices = [], triangles = [], lookup = new Map(), pins = new Set();
  const id = (f, uv) => {
    const key = `${f}:${uv.map(x => Math.round(x * 1e10)).join(',')}`;
    if (!lookup.has(key)) { lookup.set(key, vertices.length); vertices.push(finPoint(config, angle, g.fins[f], uv[0], uv[1], frames[f])); }
    return lookup.get(key);
  };
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  let faceCount = 0;
  const attachment_edges = [], tab_edges = [], corner_edges = [], corner_probes = [], folds = [], markers = [];
  g.fins.forEach((fin, f) => {
    const faces = {};
    for (const [side, panel] of [[-1, 0], [1, 1]]) {
      const { outer, inner } = halfTriangle(g, fin, side);
      // Bands in order base (O→B), slant (B→A), ridge (A→O).
      ['base', 'slant', 'ridge'].forEach((band, e) => {
        const [P, Q, Pi, Qi] = [outer[e], outer[(e + 1) % 3], inner[e], inner[(e + 1) % 3]];
        const face = faceCount++;
        faces[`${band}${side}`] = face;
        const at = (i, k) => id(f, lerp(lerp(P, Q, i / n), lerp(Pi, Qi, i / n), k / n));
        for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
          const quad = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)];
          // Keep each half's triangles consistently oriented.
          const [a, b, c, d] = side < 0 ? quad : [quad[1], quad[0], quad[3], quad[2]];
          triangles.push({ ids: [a, b, c], panel, box: f, face }, { ids: [a, c, d], panel, box: f, face });
        }
      });
      // Glue hinge along the outer base edge, with a tab flat on the page outside the V.
      const [O, B] = outer, dir = side < 0 ? frames[f].tL : frames[f].tR;
      const hinge = Array.from({ length: n + 1 }, (_, i) => id(f, lerp(O, B, i / n)));
      const tab = hinge.map(h => { vertices.push(vertices[h].map((v, k) => v + dir[k] * g.glue_tab_m)); return vertices.length - 1; });
      const face = faceCount++;
      for (let i = 0; i < n; i++) {
        const [a, b, c, d] = side < 0 ? [hinge[i], hinge[i + 1], tab[i + 1], tab[i]] : [hinge[i + 1], hinge[i], tab[i], tab[i + 1]];
        triangles.push({ ids: [a, b, c], panel: 2, box: f, face }, { ids: [a, c, d], panel: 2, box: f, face });
      }
      [...hinge, ...tab].forEach(v => pins.add(v));
      attachment_edges.push(hinge); tab_edges.push(tab);
      folds.push({ line: hinge, box: f, fold: side < 0 ? 'hinge_left' : 'hinge_right', faces: [faces[`base${side}`], face] });
    }
    // The ridge: outer edge O→A, shared by both halves.
    const apex = [0, fin.height_m];
    const ridge = Array.from({ length: n + 1 }, (_, i) => id(f, [0, apex[1] * i / n]));
    corner_edges.push(ridge);
    folds.push({ line: ridge, box: f, fold: 'ridge', faces: [faces['ridge-1'], faces['ridge1']] });
    // Probe [a, b, c, d]: the dihedral along the ridge's middle segment between the halves.
    const k = n >> 1, a = ridge[k], b = ridge[k + 1];
    const opposite = face => triangles.find(t => t.face === face && t.ids.includes(a) && t.ids.includes(b)).ids.find(v => v !== a && v !== b);
    corner_probes.push([a, b, opposite(faces['ridge-1']), opposite(faces['ridge1'])]);
    markers.push({ name: `fin${f + 1}_apex`, ids: [ridge[n]], weights: [1] });
  });
  markers.unshift({ name: 'spine_origin', ids: [], weights: [] });
  return { vertices, triangles, pins: [...pins], markers, attachment_edges, corner_edges, tab_edges, corner_probes, folds };
}
