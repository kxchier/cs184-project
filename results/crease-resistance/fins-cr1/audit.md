# Fins CR1 audit

## Topology, mounting, and mechanics

**Mesh.** Each half-fin is three bands of the paper outline (base, slant,
ridge), each an n × n grid between an outer edge of the triangle and the
matching edge of the hole. The hole is the triangle shrunk about its incentre
by the band width. Bands meet along the corner diagonals and bend as one sheet
there. Left halves are panel 0 and right halves panel 1, so same-panel bending
never spans a ridge. Glue tabs are panel 2.

Vertices are keyed by fin and flat-pattern point, so the two halves share the
ridge vertices. Per fin there are 12n² + 4n triangles (504 for nine fins at
n = 2, 1872 at n = 4). The tests check that the total area equals the outline
bands plus the tabs, to 1e-15 m², and that no edge carries more than two
triangles.

**Springs.** Each fin has one ridge (n segments) and two glue hinges (n each):
3n springs per fin, 54 at n = 2 and 108 at n = 4. Each fold names the two faces
it joins, and the stencil is [a, b, left opposite, right opposite], using the
existing signed `dihedral` kernel. The tests check that no bending stencil
spans a fold.

**Rest angles.** Each segment's rest angle is its own dihedral in the rigid
180° pose, carried as `rest_rad`. Crease energy at 180° is exactly zero. Mesh
vertex ids do not depend on the book angle, so the rest and solve stencils use
the same vertices.

**Rigid V-fold.** Each fin half is O + λ·r + μ·u, with u its glue direction in
the page and r the ridge, solved from r·uL = r·uR = cos γ. The tests check:

- every edge length is the same at every opening (an isometry)
- the glue lines lie in their pages and the ridge keeps the paper angle γ, for
  every fin
- no point passes behind either page, and all fit on the viewer's pages, at
  every tested opening
- no two fins cross at any 5° step from 5° to 180° (all pairs, with a crossing
  pair as a control)
- the measured ridge opening equals the analytic dihedral between the halves

**Pins:** both glue hinges of every fin and all tab vertices.

**Flexible model without springs.** With zero gravity, the rigid pose has zero
gradient to 1e-11 N (round-off on the short band edges with D = 0.0005 N·m).
With gravity, every apex moves down by less than 2 mm at 90°, n = 2 (the test
bound; the measured sag is at most 0.14 mm).

## Matrix checks

Every one of the 12 runs passed every check in `reproduce.mjs`:

| Check | Result |
|---|---|
| Solver status | `force_residual` in all 12 |
| Residual, n = 2 | at most 0.0048270 N/m² (standard limit 0.005); 4373–6034 iterations |
| Residual, n = 4 † | at most 0.0099282 N/m² (relaxed limit 0.01); 15348–24962 iterations |
| Pin drift | exactly 0 |
| Smallest triangle area | 3.4e-6 m² (no inverted or collapsed triangle) |
| Finite-page penetration | 0 vertices, 0 m |
| Crease central differences (h = 1e-7) | largest error 2.5e-11 N; scaled 8.7e-9 |
| Combined objective, Richardson-extrapolated central differences (h = 1e-7, 5e-8) | largest error 3.6e-12 N |
| Torque sign | restoring at every spring segment |
| Zero stiffness | objective identical to the crease-free objective |
| Rest energy at 180° | exactly 0 |
| Free hinge vertices | 90 and 180 at n = 2 and 4 |

**Why Richardson extrapolation.** Plain central differences of the whole
objective (bending, stretching, gravity and springs) gave errors up to 1.9e-8 N
at n = 4, above the 1e-8 N limit the other packages use. The error fell 4× each
time the step halved (3.2e-7, 8.1e-8, 2.0e-8, 5.6e-9 N for h = 4e-7 … 5e-8)
until round-off took over. That is the O(h²) truncation error of the finite
difference on the short band edges, not a gradient error: the gradient itself
is up to 17 N, so it agrees to about 1e-9 relative. Extrapolating from h and
h/2 cancels the h² term. The crease-only check is unchanged.

## Convergence at finer resolutions

The other packages run n = 2, 4 and 8 to 0.005 N/m². The fins do not:

| Attempt (60°, springs off unless noted) | Result |
|---|---|
| n = 4, n × n grid, L-BFGS history 12, 40000 iterations | iteration limit, residual 7.9e-3 N/m² |
| n = 4, n × n grid, history 40 | line search failed at 6.2e-3 N/m² (15639 iterations) |
| n = 4, n × n grid, tolerance 0.01, 40000 iterations | converges (all six runs; 60° springs on needs 24962) |
| n = 4, bands re-meshed to cells ≤ 4:1 (smallest angle 3.4° instead of 1.6°) | iteration limit at 16000, residual 33 N/m² |
| same, quads split along the fixed diagonal | iteration limit at 16000, residual 13 N/m² |
| n = 4 re-meshed, gravity measured from the rest pose | residuals unchanged (33 N/m²) |
| n = 8 re-meshed, gravity from rest | iteration limit at 16000, residual 4600 N/m² |

What these attempts show:

- **Not floating-point precision.** At n = 4 the energy change at the
  tolerance is only about 37 × the round-off of the total energy, so precision
  was a plausible limit. But measuring gravity from the rest pose (which shrinks
  the total energy by orders of magnitude and leaves the gradient unchanged)
  gave identical residuals.
- **Not a broken mesh.** The re-meshed fins were force-free at rest (largest
  gradient 2.1e-12 N), with every vertex welded and no degenerate triangle.
- **Not mesh quality as such.** Well-shaped cells converged *worse* than the
  thin n × n grid. The large residuals sat at the outline's corners, where two
  bands meet.

The bands are thin, hollow and pinned only at the glue lines. That gives the
existing L-BFGS solver a badly conditioned problem it converges on slowly. The
package therefore keeps the viewer's n × n mesh and reports n = 2 at the
standard tolerance and n = 4 at 0.01 N/m², flagged in every record. Improving
this would mean changing the shared solver (for example with a
preconditioner), which could shift other packages' saved results. It was not
done here.

## Tests

`tests/fins.test.js` has ten tests:

1. configuration validation and rejection of bad values, including per-fin
   half-base and angles
2. glue lines in their pages and the ridge paper angle, per fin
3. the fanned row: lean and reach fall, opening grows along the row
4. inside the book, flat when closed and on the viewer pages at every angle
5. no crossings between any two fins, with a crossing control
6. mesh counts, welded ridge, pins, tabs and isometric folding at n = 2, 4
7. rigid markers and ridge openings
8. zero-gravity rest, gravity convergence, small sag and exports
9. crease rest at 180° and restoring torque
10. replay of the saved n = 2 OFF/ON pairs

## Limitations

- **Mesh dependence.** For the leaning fins 1–3 the spring response differs
  between n = 2 and n = 4 by up to 1.25° (fin 2 at 60°), and gravity sag grows
  with n. With no converged n = 8 result, the magnitudes are not
  mesh-converged; the direction and the fin-to-fin pattern agree at both
  resolutions.
- **Relaxed tolerance at n = 4.** Those runs stop at up to 0.0099 N/m², twice
  the standard limit.
- **Uncalibrated material.** D = 0.0005 N·m is the shared stiff preset, not
  fitted to measurements.
- **No contact.** Fins are not prevented from touching each other or the pages.
  The rigid geometry keeps them apart, and the matrix found no page
  penetration, but the solver does not enforce either.
- **Glue tabs overlap.** Neighbouring fins' tabs overlap flat on the pages;
  they are pinned, so this affects only the drawing.
- **Display at 0°.** Closed, the fins lie flat in the pages; the viewer hides
  them there, as for the other models.
