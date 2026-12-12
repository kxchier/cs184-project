# Paper notes

**A rigid, determinate linkage.** The four-cube pyramid is modelled as open
square tubes: two cubes on the spread, a back cube behind them and a top cube
on the back cube. Only the two lower cubes' outer front faces are hinged to the
pages, at 45° to the spine. Every tube fold then stays perpendicular to both
hinges, so each cross-section is a rhombus with angle acos((1 + cos θ)/2):
square at 180°, 60° at a 90° opening, and flat when the book closes. No part
passes behind a page at any opening.

**Mathematical check.** The fold springs reuse the signed,
reference-length-weighted rotational spring, with per-segment rest angles from
the square 180° pose. They passed central-difference checks on every free hinge
coordinate, with a largest crease error of 8.3e-13 N. They apply a restoring
torque at every segment and are exactly unloaded at 180°.

**Converged at every tested resolution.** All 18 OFF/ON runs met the
force-residual threshold at n = 2, 4 and 8, with no pin drift and no page
penetration.

**Main effect: the springs hold the stacked column square.** With
k = 0.0003 N/rad², the springs opened every tube toward its square rest, in
all 36 cube–run comparisons. The top cube responds most: +0.34° to +0.39° at
90° and +0.81° to +0.90° at 60°.

**Less displacement at every opening.** The springs reduced the largest
free-vertex displacement by 24–26% at 60°, 31–33% at 90° and 7–8% at 120°.
They cut the top cube's back-corner sag by 56–58% at 60° and 29–31% at 90°.
The one exception is the lower cubes at 60°: there the springs start 48.6° from
rest and push the tubes open, and the lower cubes' back corners moved 14%
further from rigid.

**The back cube is a load, not a support.** It cannot be glued to the pages,
because its bottom lifts off the spread below 180°. Adding it roughly doubled
the gravity sag of the top cube (0.21 to 0.40 mm at 90°, springs off), but made
the spring response more uniform across openings.

**Caveats.** The material is uncalibrated, and the pyramid uses the stiffer
Butterfly preset (D = 0.0005 N·m); with the box preset its two-hinge support
sags by centimetres at wide openings. The model has no contact, omits cube
tops, and treats glued joints as shared paper.
