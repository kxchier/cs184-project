# House CR1 audit

## Topology, mounting, and mechanics

**Mesh.** `houseTopology` in `viewer/house.js` builds the paper as welded
grids:

- **Walls:** 2n × n cells each, s/(2n) along the wall and H/n up. Vertices are
  keyed on a lattice of s/(4n) across the house, so the wall grid and the
  chimney corners (at s/4) share vertices.
- **Chimney:** the outer sides are n/2 × n cells continuing the right walls
  (the same sheets); the two inner sides close the column. Their bottoms, at
  the eave height inside the roof, are free.
- **Roof faces:** each is two right-triangle grids with legs of n cells along
  the eave (s/(2n)) and n cells up the face, split at the face's midline. The
  eave vertices are the wall tops; the front and back hips are shared by the
  faces of each pair. The right faces leave out their notch cells around the
  chimney. The side hips are not shared: **the roof halves are separate.**
- **Backdrop:** a skyline of 17 mm × 12 mm cells per half
  (`backdrop.paper`), each cell split n/2 × n/2. The halves share the ridge
  column.
- **Glue tabs** (6 mm) under the front walls and the backdrop halves, flat on
  the pages on the front side of each glue line.

Even n only (the notch and probes need n/2). 218, 808 and 3104 triangles at
n = 2, 4, 8. Panels alternate across every fold (walls by direction, roof faces
opposite to the walls under them, backdrop halves 0 and 1, tabs 2), so
same-panel bending never spans a fold; the tests check this and that no edge
carries more than two triangles. The paper area equals walls, chimney, roof
(less the two notches), backdrop and tabs to 1e-14 m².

**Springs.** 26n segments (52, 104, 208): house corners 5n, chimney corners
3n, eaves 7n, hips 2n, front glue hinges 4n, backdrop ridge and glue hinges
5n. Each fold names the two faces it joins; the stencil is [a, b, left
opposite, right opposite], using the existing signed `dihedral` kernel.

**Rest angles.** Each segment's rest angle is its own dihedral in the rigid
180° pose. Crease energy at 180° is exactly zero. Vertex ids do not depend on
the book angle.

**Rigid model.** The mesh vertices come from the rigid house of the display
model: the rhombic box, the hips from the same V-fold construction, the
backdrop as a translate of the front corner. The tests check, for the mesh:

- every edge length is the same at every opening (an isometry)
- nothing passes behind a page, and everything stays on the viewer's pages, at
  every tested opening
- the backdrop paper never crosses the house paper, at every 5° from 5° to
  180°
- the corner probes equal the rhombus angle; the apexes and chimney top match
  the display model

**Pins:** both front glue hinges, both backdrop glue hinges and all tab
vertices.

**Flexible model without springs.** With zero gravity, the rigid pose has zero
gradient to 1e-12 N (measured 3e-15 to 5e-14 N). With gravity at 90°, n = 2,
the house markers move less than 2 mm and the backdrop tops less than 5 mm
(the test bounds; measured at most 0.17 mm and 2.5 mm).

## Matrix checks

Every one of the 18 runs passed every check in `reproduce.mjs`:

| Check | Result |
|---|---|
| Solver status | `force_residual` in all 18 |
| Residual | at most 0.004976 N/m² (limit 0.005); 742–9383 iterations |
| Pin drift | exactly 0 |
| Smallest triangle area | 6.4e-6 m² (no inverted or collapsed triangle) |
| Finite-page penetration | 0 vertices, 0 m |
| Crease central differences (h = 1e-7) | largest error 8.3e-13 N; scaled 1.9e-9 |
| Combined objective, Richardson-extrapolated central differences (h = 1e-7, 5e-8) | largest error 8.2e-12 N |
| Torque sign | restoring at every spring segment |
| Zero stiffness | objective identical to the crease-free objective |
| Rest energy at 180° | exactly 0 |
| Free hinge vertices | 68, 199 and 460 at n = 2, 4 and 8 |

## Tests

`tests/house.test.js` has 14 tests. Tests 1–9 cover the rigid display model
(see [the house notes](../../../docs/house.md)). The flexible model adds:

10. mesh counts per fold group, welds, no bending across folds, pins and the
    paper area, at n = 2, 4, 8
11. isometric folding, inside the book and on the pages, rhombus-angle corner
    probes, and markers matching the display model
12. no crossings between the backdrop and house paper
13. zero-gravity rest, gravity convergence and sag bounds, crease rest at 180°,
    restoring torque, zero stiffness
14. replay of the saved n = 2 OFF/ON pairs

## Limitations

- **Mesh dependence.** The response sizes change with n (front corner at 60°:
  +0.39°, +0.48°, +0.55° at n = 2, 4, 8) and the steps shrink slowly. The
  direction and pattern agree at every resolution; the magnitudes are not
  mesh-converged.
- **Separate roof halves.** The side hips are open by design. A real roof glued
  shut along them would lock the house at 180°.
- **Simplified backdrop paper.** The backdrop is a skyline of cells standing in
  for the printed silhouette, so its sag is indicative only.
- **Smoke, strip and tab not modelled**, nor the chimney's contact with the
  roof notch (they meet edge to face at 180°).
- **Uncalibrated material.** D = 0.0005 N·m is the shared stiff preset, not
  fitted to measurements.
- **No contact.** The rigid geometry keeps the parts apart and the matrix found
  no page penetration, but the solver does not enforce either.
- **Glue tabs overlap** near the spine (the two front walls' and the two
  backdrop halves'); they are pinned, so this affects only the drawing.
