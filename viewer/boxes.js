// Parallel-fold box pop-ups, SI units. See docs/boxes.md.
// Same frame as the V-fold and butterfly: spine along +y, pages symmetric
// about the z axis. At book angle θ the back (left) page points along
// (−sin θ/2, 0, cos θ/2) and the floor (right) page along (sin θ/2, 0, cos θ/2).
// Each box is a separate paper strip glued on top of the whole pages.
export function validateBoxes(config) {
  if (config.schema_version !== 1 || config.model !== 'rigid_parallel_fold' ||
      config.units !== 'SI' || config.frame !== 'spine_y_symmetric_pages_z_up') {
    throw new Error('Unsupported parallel-fold box configuration');
  }
  const boxes = config.geometry?.boxes;
  if (!Array.isArray(boxes) || boxes.length === 0) throw new Error('Box configuration needs at least one box');
  if (!Number.isFinite(config.geometry.glue_tab_m) || config.geometry.glue_tab_m <= 0) throw new Error('Invalid glue_tab_m');
  let end = -Infinity;
  for (const box of boxes) {
    for (const key of ['width_m', 'height_m', 'depth_m']) {
      if (!Number.isFinite(box[key]) || box[key] <= 0) throw new Error(`Invalid box ${key}`);
    }
    if (!Number.isFinite(box.y_start_m) || box.y_start_m < end) throw new Error('Boxes must be ordered along the spine without overlap');
    end = box.y_start_m + box.width_m;
  }
}

// Unit directions of the back (left) and floor (right) pages, away from the spine.
export function pageDirections(angle) {
  const half = angle * Math.PI / 360;
  return [[-Math.sin(half), 0, Math.cos(half)], [Math.sin(half), 0, Math.cos(half)]];
}

// Ideal parallelogram linkage O–A–P–B. The page segments O→A and O→B form two
// sides; the strip's top A→P stays parallel to the floor page and its front
// B→P stays parallel to the back page. The fold at P opens to the book angle,
// so the box is rectangular at 90° and flat at 0° and 180°.
export function solveBoxes(config, angle) {
  validateBoxes(config);
  if (!Number.isFinite(angle) || angle < 0 || angle > 180) throw new Error('Opening angle must be within [0, 180] degrees');
  const [back, floor] = pageDirections(angle);
  return config.geometry.boxes.map(({ height_m: H, depth_m: D }) => {
    const A = back.map(v => v * H), B = floor.map(v => v * D);
    return { back_attachment: A, floor_attachment: B, corner: A.map((v, k) => v + B[k]), back, floor };
  });
}

// Each box has a top face (panel 0) and a front face (panel 1), each an n×n
// grid of quads that share the corner-fold vertices. Each face continues past
// its page fold into a glue tab (panel 2) that lies flat on the page and is
// fully pinned. Different panels get no bending energy, so all folds are ideal hinges.
export function boxTopology(config, angle, n) {
  const vertices = [], triangles = [], pins = new Set(), markers = [];
  const attachment_edges = [], corner_edges = [], tab_edges = [], corner_probes = [];
  const tab = config.geometry.glue_tab_m;
  solveBoxes(config, angle).forEach(({ back_attachment: A, floor_attachment: B, corner: P, back, floor }, index) => {
    const { y_start_m: y0, width_m: w } = config.geometry.boxes[index];
    const corner = [];
    const add = (ids, panel) => triangles.push({ ids, panel, box: index });
    const quads = (at, rows, panel) => {
      for (let s = 0; s < rows; s++) for (let t = 0; t < n; t++) {
        add([at(s, t), at(s + 1, t), at(s + 1, t + 1)], panel);
        add([at(s, t), at(s + 1, t + 1), at(s, t + 1)], panel);
      }
    };
    const face = (start, page, panel) => {
      // s runs from the page fold (s=0) to the corner fold (s=n); t runs along the spine.
      const grid = [];
      for (let s = 0; s <= n; s++) for (let t = 0; t <= n; t++) {
        let id;
        if (s === n && corner[t] !== undefined) id = corner[t];
        else {
          id = vertices.length;
          const position = start.map((v, k) => v + (P[k] - v) * s / n);
          position[1] = y0 + w * t / n;
          vertices.push(position);
          if (s === n) corner[t] = id;
        }
        if (s === 0) pins.add(id);
        grid.push(id);
      }
      const at = (s, t) => grid[s * (n + 1) + t];
      quads(at, n, panel);
      // Glue tab: one row of quads from the page fold outward along the page.
      const outer = Array.from({ length: n + 1 }, (_, t) => {
        const id = vertices.length;
        const position = start.map((v, k) => v + page[k] * tab);
        position[1] = y0 + w * t / n;
        vertices.push(position);
        pins.add(id);
        return id;
      });
      quads((s, t) => s === 0 ? outer[t] : at(0, t), 1, 2);
      tab_edges.push(outer);
      return at;
    };
    const top = face(A, back, 0), front = face(B, floor, 1);
    const edge = at => Array.from({ length: n + 1 }, (_, t) => at(0, t));
    attachment_edges.push(edge(top), edge(front));
    corner_edges.push(corner.slice());
    const label = index + 1, h = n / 2;
    // Mid-span corner vertex and its neighbours one row into each face; the
    // angle between them is the corner-fold opening (book angle when rigid).
    corner_probes.push([top(n - 1, h), corner[h], front(n - 1, h)]);
    markers.push(
      { name: `box${label}_corner`, ids: [corner[h]], weights: [1] },
      { name: `box${label}_top_center`, ids: [top(h, h)], weights: [1] },
      { name: `box${label}_front_center`, ids: [front(h, h)], weights: [1] },
    );
  });
  markers.unshift({ name: 'spine_origin', ids: [], weights: [] });
  return { vertices, triangles, pins: [...pins], markers, attachment_edges, corner_edges, tab_edges, corner_probes };
}
