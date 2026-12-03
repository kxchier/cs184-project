# Paper notes

**A rigidly foldable tower.** The Eiffel Tower uses the same 45° folding map as
the box pyramid. That map is an isometry on every vertical plane of constant p
or q, so any flat cut-out in such a plane folds rigidly: arched base walls, two
crossing tapered fins and platform boxes. The tower stands upright at 180° and
folds flat between the pages as the book closes, never passing behind a page.
It is glued to the pages along more than one edge per page (four feet), but all
glue lies on the two 45° hinge lines.

**Mathematical check.** The fold springs reuse the signed,
reference-length-weighted rotational spring, with per-segment rest angles from
the 180° pose. They passed central-difference checks on every free hinge
coordinate (largest crease error 1.7e-11 N), apply a restoring torque at every
segment and are exactly unloaded at 180°.

**Convergence.** All 12 runs at n = 2 and 4 met the force tolerance. The six
n=8 runs stopped at 3 to 12 times the tolerance (line-search failure or the
iteration limit). Their openings and displacements agree with n = 4 to within
0.08° and 0.02 mm, but they are not converged results.

**The springs open every fold.** With k = 0.0003 N/rad², every fold opened
toward its square rest in all 27 comparisons. The fin crossing responds most
and is nearly mesh-stable: +1.07° to +1.11° at 60° and +0.63° to +0.66° at 90°.

**But they increase displacement.** Unlike the boxes and pyramid, the springs
moved the tower further from its rigid pose: the tip moved 34–38% further at
60°, 25–29% at 90° and 16–19% at 120°. With gravity off, the springs alone push
the tip forward and down, the same way gravity does, and the effects roughly
add. One reading is that restoring the square sections, with the front feet
held, leans the tower further forward.

**Caveats.** The material is uncalibrated (D = 0.0005 N·m), the slot is
frictionless, there is no contact, and the construction is a simplified
stand-in for the photographed card.
