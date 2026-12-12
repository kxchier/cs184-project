# Paper notes

**Mathematical check.** The box fold springs reuse the signed,
reference-length-weighted rotational spring. Each segment has its own rest
angle, taken from the rigid 90° box. The springs passed central-difference
checks on every free hinge coordinate, with a largest crease error of
5.7e-13 N. They apply a restoring torque at every hinge, and they are exactly
unloaded at the 90° rest pose.

**Converged response at every tested resolution.** All 18 OFF/ON runs met the
force-residual threshold at n = 2, 4 and 8. The Butterfly converged only at
n=2, and at n=8 its springs were fully inside the pinned strip. Every box fold
keeps free hinge vertices at every resolution, so the spring always acts on
free coordinates.

**Main effect: less sag.** With k = 0.0003 N/rad², the springs reduced
top-centre sag for every box in all 27 box–run comparisons. The effect is
largest on box 3, the 0.060 m top: about 0.22 to 0.25 mm at 90° (9–13%) and
0.60 to 0.73 mm at 120° (21–22%). The 90° reduction is close to mesh-stable
across n = 4 and 8.

**Local fold angle.** At 60° and 90°, the springs moved every corner fold
toward its 90° rest. At 120° the page-fold springs lift the long tops, and the
corners of boxes 2 and 3 opened slightly further. The corner-angle change
depends on resolution, from +0.21° to +2.32° for box 3 at 60°. Report it only
as a fixed-resolution observation.

**Comparison with V-folds.** The box springs are loaded by the kinematics. In
the rigid linkage every fold opens to the book angle, so away from 90° the
springs carry a fixed 30° offset: about 1.1e-5 J at 60° and 120°. The V-fold
springs instead act only on one ridge. Compare OFF and ON within each
assembly. Across assemblies, report:

- total fold length: 0.27 m for the boxes
- stiffness k and paper bending stiffness D
- mass and support layout

**Limits.** The coefficients are illustrative and the 90° rest pose is assumed.
Convergence and the finite-page check do not validate a physical specimen, and
they do not establish contact-free folding between boxes or faces.
