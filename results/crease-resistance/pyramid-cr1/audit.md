# Pyramid CR1 audit

## Topology, mounting, and mechanics

**Mesh.** Each tube wall is an n × n grid of quads. Walls along the left hinge
direction are panel 0 and walls along the right hinge direction are panel 1,
so same-panel bending never spans a tube fold. The glue tabs are panel 2.

Vertices are keyed by lattice point, so coincident points are shared (glued).
A wall shared by two cubes is meshed once:

- **Back cube.** The back cube sits beneath the top cube, behind the lower
  cubes. Its two front walls are the lower cubes' back-inner walls. Its top rim
  is the top cube's bottom rim, so their back walls join in the same panel and
  bend as one sheet. Mechanically this is the same as a top cube of double
  height, glued to the lower cubes.
- **Glued lower edge.** The left and right cubes' inner walls meet along the
  vertical edge above lattice point (1, 1). That edge carries four walls: two
  from each lower cube, two of which are also the back cube's front walls. In
  an earlier three-cube version without this joint, the structure had a floppy
  mode: the top cube moved 12 mm at 90° and 71 mm at 180°, even though every
  solve converged.
- **Back-cube corners.** Where the back cube meets each lower cube's back
  corner, three walls meet: the lower cube's outer back wall, the back cube's
  outer wall (coplanar with it) and the shared inner wall. Those coplanar walls
  join at an ideal hinge, with no bending across it.
- **Page hinges.** The bottom edges of the two outer front faces, with their
  glue tabs, are pinned to the pages.

There are 14 distinct walls: ten on the spread and four on the top cube.
Vertex counts are (10n − 2)(n + 1) + 4n² + 2(n + 1): 76, 264 and 976 at
n = 2, 4 and 8. Total area is 14sH + 2s·tab, checked to 1e-15 m².

**Springs.** Each cube has four tube folds of n segments; each page hinge has
n segments. That makes 18n springs: 36, 72 and 144. Each fold names the two
walls it joins, and each segment's stencil uses the two triangles of those
walls. So the four-wall edge carries three springs (left, right and back cube)
and each three-wall edge carries two. The spring stencil is
[a, b, left opposite, right opposite], using the existing signed `dihedral`
kernel. The tests check that no bending stencil spans a fold.

Tube-fold segments sum to H for each fold and hinge segments to s, checked to
1e-15 m.

**Rest angles.** Each segment's rest angle is its own dihedral in the rigid
180° pose, carried as `rest_rad` (as in the box model). Every rest magnitude is
exactly 90°. Crease energy at 180° is exactly zero. The mesh vertex ids do not
depend on the book angle, so the rest and solve stencils use the same vertices.

**Rigid linkage.** The rigid model is the affine map
X = O + s(p·dL + q·dR) + z·r, with dL, dR the hinge directions in the two
pages and r ⟂ dL, dR. The tests check:

- every edge length is the same at every opening (an isometry)
- dL, tL lie in the left page and dR, tR in the right page
- the rhombus angle equals the hinge angle acos(dL · dR)
- the cubes are square at 180° and flat at 0°
- no lattice point passes behind either page, at every tested opening
- tube-fold springs sit exactly 90° − rhombus angle from rest, with a restoring
  torque

**Pins:** both hinge edges and all glue-tab vertices. The back cube has no
pins: its bottom rim lies on the spread only at 180° and lifts off as the book
closes.

**Flexible model without springs.** With zero gravity, the rigid pose has zero
gradient to 1e-12. With gravity, every cube's back corner moves down by less
than 1 mm at 90°, n = 4 (the test bound).

## Matrix checks

Every one of the 18 runs passed every check in `reproduce.mjs`:

| Check | Result |
|---|---|
| Solver status | `force_residual` in all 18; 122–3338 iterations |
| Largest residual | 0.0049863 N/m² (limit 0.005) |
| Pin drift | exactly 0 |
| Smallest triangle area | 7.0e-6 m² (no inverted or collapsed triangle) |
| Finite-page penetration | 0 vertices, 0 m |
| Crease central differences (h = 1e-7) | largest error 8.3e-13 N; scaled 3.4e-9 |
| Combined objective central differences | largest error 4.5e-10 N |
| Torque sign | restoring at every spring segment |
| Zero stiffness | objective identical to the crease-free objective |
| Rest energy at 180° | exactly 0 |
| Free hinge vertices | 64, 163, 331 at n = 2, 4, 8 |

Every fold keeps free vertices at every resolution, so the springs always act
on free coordinates. Unlike the Butterfly at n=8, no spring sits entirely
inside a pinned strip.

## Tests

`tests/pyramid.test.js` has nine tests:

1. configuration validation and rejection of bad values
2. frame orthogonality, page membership and the rhombus angle
3. square cubes at 180°, flat at 0°, no page penetration
4. mesh counts, glued edges, panels, pins, tabs and isometric folding at
   n = 2, 4, 8
5. rigid markers and corner openings for all four cubes
6. zero-gravity rest, gravity convergence, sub-millimetre sag and exports
7. crease coverage, rest at 180° and restoring torque
8. crease and combined central differences
9. replay of the saved n=2 OFF/ON pairs

## Limitations

- **No cube tops.** In the photograph the cubes have tops. A rhombic shear
  cannot keep a rigid square top, so in a real card the lower tops bend or are
  left open. The model treats every cube as an open tube.
- **Uncalibrated material.** D = 0.0005 N·m is the Butterfly preset, chosen so
  the structure behaves like card. It is not fitted to measurements.
- **No contact.** The cubes do not collide with each other or the pages. The
  rigid linkage keeps them apart, and the matrix found no page penetration, but
  the solver does not enforce either.
- **Display at 0°.** At a closed book the rhombi are flat. The viewer hides the
  model there, as it does for the butterfly and boxes.
- **Browser versus Node.js.** Chrome iterates can differ slightly from Node.js
  (in the viewer at 90°, n = 4, springs off: top cube 59.79°, matching these
  records to 0.01°).
