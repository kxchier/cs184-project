# Eiffel CR1 audit

## Topology, mounting, and mechanics

**Mesh.** Each piece (base wall, fin half, platform wall, glue tab) is a
structured strip of quads, two triangles each. Vertices are keyed by lattice
point, so coincident points are shared (glued). Constant-q pieces are panel 0,
constant-p pieces panel 1 and tabs panel 2, so same-panel bending never spans a
fold between them.

- **Arch.** Each base wall's arch is a half-ellipse (half-width 0.2 s, height
  0.016 m) approximated by the leg strips' inner edges. The mesh area therefore
  sits just above the exact area and approaches it as n grows; the tests check
  it is within 0.5% at n = 8.
- **Columns.** The fins use n columns per half up to the second platform, then
  n/2, n/4 and n/8 (at least one). Bands meet through 2:1 transition rows. The
  tests check that no vertex lies inside a free boundary edge, so the
  transitions leave no cracks.
- **Joints.** Where three or four faces meet, a triangle tagged with a `sheet`
  bends with the other triangle of its own sheet:
  - at each glued fin joint (three faces), the wall's two halves bend as one
    sheet and the fin is hinged to them;
  - at the slot (four faces), each fin's two halves bend as one sheet and the
    fins are hinged to each other.

  This rule only applies to tagged meshes; the tests check that the pyramid's
  bending stencils are unchanged.

**Springs.** One spring per segment on each fold that is a crease in paper: the
base corners, both platform boxes' corners, the 12 fin glue joints and the 4
glued feet. That makes 36, 60 and 116 springs at n = 2, 4 and 8. Each fold
names its two faces, and each segment's stencil uses that pair's two
triangles. The slot has no spring. The stencil is
[a, b, left opposite, right opposite], using the existing signed `dihedral`
kernel.

The tests check fold lengths to 1e-15 m: base corners sum to four times the
first-platform height, platform corners to four times each box height, and
feet to four foot widths.

**Rest angles.** Each segment's rest angle is its own dihedral in the rigid
180° pose (`rest_rad`). Every rest magnitude is exactly 90°, and crease energy
at 180° is exactly zero. In the rigid linkage every corner and joint spring
sits exactly 90° minus the rhombus angle from rest, with a restoring torque;
the tests check both at 60°, 90° and 120°.

**Rigid linkage.** The tests check, at openings from 0° to 180°:

- every mesh edge keeps its length (an isometry)
- no vertex passes behind either page
- every vertex lies in the mid-plane x = 0 at 0°
- all three opening probes equal the rhombus angle
- the axis is vertical over the cell centre at 180°

The vertex extent was also checked outside the tests: at every tested angle the
tower stays within the drawn page outline, reaching 0.128 m up the 0.13 m page
when closed.

**Pins:** the four front-leg feet on the two 45° hinge lines and their tab
vertices: 8(n + 1) − 1, since the two front feet share O.

**Flexible model without springs.** With zero gravity, the rigid pose has zero
gradient to 1e-10. With gravity at 90°, n = 2, the solve converges and the tip,
third-level axis, second-platform and base back corners all move down by less
than 1 mm.

## Matrix checks

Every one of the 18 runs passed every check in `reproduce.mjs`:

| Check | Result |
|---|---|
| Solver status | `force_residual` in all 12 runs at n = 2, 4 (1996–6526 iterations); n=8: 4 `line_search_failed`, 2 `iteration_limit` |
| Largest residual | n ≤ 4: 0.0050 N/m² (limit 0.005); n=8: 0.016–0.059 N/m² |
| Pin drift | exactly 0 |
| Smallest triangle area | 1.1e-6 m² (no inverted or collapsed triangle) |
| Finite-page penetration | 0 vertices, 0 m |
| Crease central differences (h = 1e-7) | largest error 1.7e-11 N; scaled 4.8e-8 |
| Combined objective central differences | largest error 2.5e-9 N |
| Torque sign | restoring at every spring segment |
| Zero stiffness | objective identical to the crease-free objective |
| Rest energy at 180° | exactly 0 |
| Free hinge vertices | 72, 145, 293 at n = 2, 4, 8 |

**The n=8 runs did not converge.** At n = 8 the solver stops before the force
tolerance. At 60° and 90° the line search failed after 18,000 to 26,000
iterations; at 120° both runs reached the 30,000-iteration limit. Diagnostics
during development put the largest leftover forces on the slender upper fins
near the third level, where the fins are narrow and only the frictionless slot
joins them. The structure is tall (0.13 m) and the n=8 elements small, so the
problem is badly conditioned for L-BFGS.

Steps taken before accepting this:

1. Coarser fin columns up the tower (removing slivers up to 17:1).
2. A third-level platform box to lock the fin crossing.
3. A single-fin spire.
4. A longer L-BFGS history (40).

These made n = 2 and 4 converge but not n = 8. The force tolerance was not
loosened. The n=8 openings and displacements agree with n = 4 to within 0.08°
and 0.02 mm, but they remain unconverged records.

## Tests

`tests/eiffel.test.js` has eight tests:

1. configuration validation and rejection of bad values
2. isometric folding, upright at 180°, flat at 0°, no page penetration, probes
   and markers
3. fold counts, glued joints, the slot, pins, area bounds and crack-free
   transitions at n = 2, 4, 8
4. sheet bending applies only to tagged meshes (the pyramid is unchanged)
5. zero-gravity rest, gravity convergence, sub-millimetre sag and exports
6. crease coverage, fold lengths, rest at 180° and restoring torque
7. crease and combined central differences
8. replay of the saved n=2 OFF/ON pairs

## Limitations

- **Construction.** Vertical solid walls and straight tapers stand in for the
  real tower's splayed legs, open lattice and curved profile. The card in the
  photograph is not measured; this is a rigidly foldable construction in the
  same style.
- **Uncalibrated material.** D = 0.0005 N·m is the shared stiff preset, not
  fitted to measurements.
- **No contact or friction.** The slot is frictionless, and there is no contact
  between pieces or with the pages.
- **Wall times** are observations; one n=8 run took 22 minutes while other jobs
  shared the machine.
