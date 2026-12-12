# Boxes CR1 audit

## Topology, mounting, and mechanics

Each box has one spring per fold segment, on three folds. Each fold has n
segments, so a box has 3n springs and all three boxes have 9n: 18, 36 and 72
at n = 2, 4 and 8.

Segments follow the mesh edges along the fold. Each segment has one incident
triangle on each side, in the face panels for that fold:

| Fold | Panels |
|---|---|
| back | glue tab (2) \| top (0) |
| corner | top (0) \| front (1) |
| floor | front (1) \| glue tab (2) |

The spring stencil is [a, b, left opposite, right opposite], using the
existing signed `dihedral` kernel. Same-panel bending excludes every fold
edge; the tests check that no bending stencil spans a fold.

Segment lengths sum to each box's width; the tests check this to 1e-15 m.

**Rest angles:** each segment's rest angle is its own dihedral in the rigid
90° box. The mesh vertex ids do not depend on the book angle, so the rest
stencil and the solve stencil use the same vertices. Every rest angle has a
magnitude of exactly 90°:

- back and floor folds: −90°
- corner folds: +90°

The rigid parallelogram linkage opens every fold to the book angle. The tests
check this, and also check that at 60° and 120° every spring sits exactly 30°
from rest, with a restoring torque.

This needed a small solver change. Box creases carry their own `rest_rad`.
The triangle and butterfly keep their shared `restDihedral`, and their tests
pass unchanged.

**Pins:** the page-fold edges and all glue-tab vertices are pinned, as before.

- **Back and floor folds:** both edge vertices and the tab-side opposite
  vertex are pinned. The face-side opposite vertex is free.
- **Corner folds:** all four stencil vertices are free.

No mounting constraint was changed for this experiment.

## Numerical checks

The solver used the default threshold (0.005 N/m²) and iteration cap (6000).
All 18 runs stopped on the force residual. The largest final residual was
0.0049382 N/m².

**Zero-stiffness parity:** at k = 0 the full objective (energy and gradient)
exactly equals the crease-free objective. Each run checks this at the initial
state.

**Central differences:** each run checked every free hinge coordinate, with a
step of 1e-7 m and a probe stiffness of k = 0.0003 N/rad². The probe is applied
to both OFF and ON terminal states.

| Probe | Largest error | Scaled |
|---|---|---|
| crease energy | 5.7e-13 N | 1.6e-8 |
| combined objective | 7.0e-10 N | — |

The recomputed total energy at each terminal state exactly equals the
solver's reported energy.

**Torque signs:** every ON hinge has a restoring torque, torque · Δφ ≤ 0.

**Geometry:** all 18 runs have:

- zero pin drift
- finite coordinates
- triangle areas of at least 4.4e-6 m²
- zero penetration of free vertices behind either finite page rectangle (1e-9 m
  tolerance)

The page check does not measure box self-contact or contact between boxes.

## Replay

`tests/boxes.test.js` replays the three n=2 OFF/ON pairs. It compares
convergence, crease energy (1e-9 J) and all three corner openings (1e-3°)
against `measurements.json`. It passes on the recording machine.

The full matrix was run once, in sequence, by the packaged script. No figures
were produced.

## Limitations

1. **Corner opening is not mesh-converged.** The probe distance (D/n)
   changes with resolution. The top-centre sag reduction is close to
   mesh-stable at 90°: 0.22, 0.25 and 0.25 mm for box 3.
2. **Uncalibrated values.** The stiffness k and paper bending stiffness D are
   illustrative.
3. **Fixed rest pose.** The 90° rest is a modelling choice, not a measured
   crease set.
4. **Uncommitted source.** The records come from uncommitted source; see the
   provenance note in the README.
