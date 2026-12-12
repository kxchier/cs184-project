# Paper notes

**A row of rigid V-folds.** Nine hollow triangles stand across the spine, each
folded in half along its altitude with its half-bases glued to the pages in a
V. Each half turns rigidly about its glue line; the ridge direction follows
from keeping the paper angle between half-base and ridge. Per-fin glue angles
(20° → 34°), ridge angles (125° → 92°) and half-bases (0.080 → 0.040 m) fan the
row out as in the reference. No fin passes behind a page, and no two fins cross,
at any tested opening.

**Mathematical check.** The fold springs reuse the signed,
reference-length-weighted rotational spring, with per-segment rest angles from
the 180° pose. They passed central-difference checks on every free hinge
coordinate (largest crease error 2.5e-11 N), apply a restoring torque at every
segment and are exactly unloaded at 180°.

**Convergence is the main limitation.** At n = 2 all six OFF/ON runs met the
standard force residual. At n = 4 the solver stalls just above it, so those runs
use a relaxed 0.01 N/m² and are flagged; n = 8 does not converge. The thin,
hollow bands are badly conditioned for the existing L-BFGS solver.

**Main effect: the springs close the fins slightly.** With k = 0.0003 N/rad²,
every ridge closed relative to springs off, in all 54 fin–run comparisons
(−0.1° to −3.1°). The glue hinges start 32°–58° from rest, against 8°–30°
for the ridges, and hold 85%–96% of the spring energy. They relax by rotating
each half about its glue line, which narrows the V. The leaning fins 1–3
respond most.

**The springs reduce sag at every fin.** Apex sag fell in all 54 comparisons,
by 9% to 80%: most at the short end fins, least at the tallest. Gravity sag is
small either way (at most 0.20 mm).

**Caveats.** The response magnitudes for the leaning fins are not
mesh-converged (fin 2: −3.05° at n = 2, −1.80° at n = 4, 60°); report the
direction and the fin-to-fin pattern. The material is uncalibrated (shared
stiff preset, D = 0.0005 N·m), and the model has no contact.
