# Paper notes

**A rigid box house on the 45° folding map.** A closed box stands with its
front corner on the spine and its front walls glued along the 45° lines; its
floor plan is a rhombus, square at 180°. A pyramid roof sits on it in two
separate halves, each hinged to the wall tops and folding with them. A
backdrop V-fold behind the house carries the garden. Everything folds flat,
and no part crosses another at any tested opening.

**The crease study models the paper only.** The smoke, its push strip and the
tab are left out (they hardly fold), and the roof halves stay separate along
the side hips: a joined pyramid roof cannot follow the deforming box and
would lock the house at 180°.

**Mathematical check.** The fold springs reuse the signed,
reference-length-weighted rotational spring, with per-segment rest angles from
the 180° pose. They passed central-difference checks on every free hinge
coordinate (largest error 8.3e-13 N), apply a restoring torque at every segment
and are exactly unloaded at 180°.

**Convergence is not a limitation here.** All 18 runs, at n = 2, 4 and 8, met
the standard force residual, unlike the hollow fins.

**Main effect: the springs open the house and roof toward the 180° shape.**
With k = 0.0003 N/rad², both house corners and both roof hips opened relative
to springs off in every run (36 of 36), the hips most (up to +0.95°) and the
free back corner least. The backdrop ridge closed slightly (−0.08° to
−0.22°), because its long glue hinges relax by tipping the halves inward, as
for the fins.

**The glue hinges hold the most spring energy** (front walls' and backdrop's
together about 45% at 60° and 73% at 120°), and the springs lower the total by under
2%: the rigid folding sets almost all of it.

**Gravity sag is small for the house** (at most 0.17 mm) and larger for the
tall, loosely joined backdrop (1.2–2.5 mm). The springs reduce the backdrop's
sag by 11% to 28% but move the back of the house by up to 0.6 mm as they open
its folds.

**Caveats.** The magnitudes are not mesh-converged (front corner at 60°:
+0.39°, +0.48°, +0.55° at n = 2, 4, 8); report the direction and pattern. The
backdrop paper is a simplified silhouette, the material is uncalibrated (shared
stiff preset, D = 0.0005 N·m), and the model has no contact.
