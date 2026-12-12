# Pyramid CR1 results

All 18 runs met the force-residual threshold (≤ 0.005 N/m²) in 122 to 3338
iterations. No run reached the iteration limit.

The cubes are numbered as in the viewer: 1 is the left cube, 2 the right cube,
3 the top cube and 4 the back cube beneath it. "Front corner" is each tube's
fold nearest the viewer, at mid-height; its opening is the rhombus angle of
that tube. Cube 4's front corner is the glued edge where the two lower cubes
meet.

## Corner openings

| n | Opening | Rigid rhombus (°) | Both statuses | Residual OFF / ON (N/m²) | Top cube opening OFF / ON (°) | ON − OFF, left / right / top / back (°) | Max free-vertex difference ON vs OFF (mm) |
|---:|---:|---:|---|---:|---:|---:|---:|
| 2 | 60° | 41.410 | Converged | 0.0046167 / 0.0043340 | 41.250 / 42.063 | +0.099 / +0.100 / +0.813 / +0.627 | 0.2542 |
| 2 | 90° | 60.000 | Converged | 0.0045695 / 0.0047430 | 59.775 / 60.116 | +0.047 / +0.047 / +0.341 / +0.235 | 0.1499 |
| 2 | 120° | 75.522 | Converged | 0.0044761 / 0.0048006 | 75.179 / 75.311 | +0.012 / +0.012 / +0.132 / +0.088 | 0.0612 |
| 4 | 60° | 41.410 | Converged | 0.0048767 / 0.0037661 | 41.253 / 42.116 | +0.139 / +0.139 / +0.863 / +0.712 | 0.2554 |
| 4 | 90° | 60.000 | Converged | 0.0049600 / 0.0049238 | 59.787 / 60.157 | +0.070 / +0.070 / +0.369 / +0.285 | 0.1476 |
| 4 | 120° | 75.522 | Converged | 0.0046379 / 0.0045978 | 75.201 / 75.347 | +0.022 / +0.022 / +0.146 / +0.113 | 0.0585 |
| 8 | 60° | 41.410 | Converged | 0.0047215 / 0.0049863 | 41.253 / 42.149 | +0.172 / +0.172 / +0.896 / +0.769 | 0.2551 |
| 8 | 90° | 60.000 | Converged | 0.0049124 / 0.0044877 | 59.791 / 60.180 | +0.089 / +0.089 / +0.389 / +0.320 | 0.1463 |
| 8 | 120° | 75.522 | Converged | 0.0045586 / 0.0049850 | 75.207 / 75.363 | +0.032 / +0.031 / +0.156 / +0.131 | 0.0581 |

**Gravity alone closes the tubes slightly.** With the springs off, the top
cube's rhombus is 0.16° to 0.34° narrower than the rigid angle. The other
cubes stay within 0.12° of rigid. The top cube is furthest from the page
hinges, so it deforms most.

**The springs open every tube toward its square rest.** Every ON − OFF change
is positive, in all 36 cube–run comparisons. The top cube moves most (+0.13°
at 120° up to +0.90° at 60°), then the back cube (+0.09° to +0.77°). The lower
cubes move +0.01° to +0.17°. The change grows as the springs start further from
rest, so it is largest at 60°, where they start 48.6° away.

With the springs on, the top cube ends wider than the rigid rhombus at 60° and
90° (by up to 0.74° and 0.18°) and narrower at 120° (by 0.16° to 0.21°). The
springs act against gravity and the shells' bending, so this is a balance of
torques, not an error in the linkage.

**Resolution.** The top-cube change converges with n: +0.813°, +0.863°,
+0.896° at 60° and +0.341°, +0.369°, +0.389° at 90°. Successive differences
shrink, but the n=8 values are not yet fully mesh-converged. Report the n = 4
and 8 values together.

## Back-corner sag

Sag is the displacement of each cube's back corner, at mid-height, from the
rigid pose.

| n | Opening | Left sag OFF / ON (mm) | Right sag OFF / ON (mm) | Top sag OFF / ON (mm) | Back sag OFF / ON (mm) | Max displacement OFF / ON (mm) | Crease energy ON (J) |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 2 | 60° | 0.1358 / 0.1558 | 0.1366 / 0.1556 | 0.2356 / 0.0997 | 0.2173 / 0.1043 | 0.2531 / 0.1913 | 6.367e-5 |
| 2 | 90° | 0.2075 / 0.1667 | 0.2084 / 0.1673 | 0.3901 / 0.2703 | 0.3423 / 0.2547 | 0.4284 / 0.2889 | 2.784e-5 |
| 2 | 120° | 0.3294 / 0.3138 | 0.3304 / 0.3148 | 0.6545 / 0.6050 | 0.5465 / 0.5129 | 0.7329 / 0.6745 | 8.827e-6 |
| 4 | 60° | 0.1416 / 0.1616 | 0.1422 / 0.1616 | 0.2444 / 0.1061 | 0.2260 / 0.1128 | 0.2624 / 0.1956 | 6.355e-5 |
| 4 | 90° | 0.2124 / 0.1730 | 0.2131 / 0.1736 | 0.3962 / 0.2789 | 0.3489 / 0.2634 | 0.4345 / 0.2977 | 2.780e-5 |
| 4 | 120° | 0.3366 / 0.3224 | 0.3373 / 0.3233 | 0.6623 / 0.6153 | 0.5549 / 0.5234 | 0.7405 / 0.6850 | 8.814e-6 |
| 8 | 60° | 0.1425 / 0.1628 | 0.1431 / 0.1627 | 0.2457 / 0.1076 | 0.2274 / 0.1147 | 0.2637 / 0.1962 | 6.347e-5 |
| 8 | 90° | 0.2131 / 0.1742 | 0.2137 / 0.1748 | 0.3966 / 0.2805 | 0.3495 / 0.2651 | 0.4349 / 0.2994 | 2.776e-5 |
| 8 | 120° | 0.3379 / 0.3239 | 0.3385 / 0.3247 | 0.6632 / 0.6166 | 0.5561 / 0.5248 | 0.7413 / 0.6862 | 8.805e-6 |

The OFF sag values are mesh-stable: they change by less than 0.02 mm from
n = 2 to 8. Sag grows as the book opens, because the structure leans further
out over the pages.

Sag reduction with the springs on (1 − ON / OFF), over n = 2, 4 and 8:

| Opening | Left / right cube | Top cube | Back cube | Largest free-vertex displacement |
|---:|---:|---:|---:|---:|
| 60° | −13.7% to −14.7% | 56.2% to 57.7% | 49.6% to 52.0% | 24.4% to 25.6% |
| 90° | 18.2% to 19.7% | 29.3% to 30.7% | 24.2% to 25.6% | 31.1% to 32.6% |
| 120° | 4.1% to 4.7% | 7.0% to 7.6% | 5.6% to 6.2% | 7.4% to 8.0% |

**The springs reduce the largest displacement at every opening:** by about a
quarter at 60°, a third at 90° and 7–8% at 120°.

**The stacked column gains most.** At 60° the springs cut the top cube's sag
by more than half (0.24 to 0.11 mm) and the back cube's by about half. At 90°
the reductions are about 30% and 25%.

**At 60°, the lower cubes move more.** Their back corners move 14% further
from rigid with the springs on (0.14 to 0.16 mm). The springs start 48.6° from
rest and push the tubes open against the closing book; the lower cubes, which
carry the column, take up that motion. The sag measure counts displacement in
any direction, so it does not separate this from gravity sag.

**At 120°**, the springs start only 14.5° from rest, so their torque is small
next to gravity, and every reduction is under 8%.

## Effect of the back cube

The back cube adds paper weight but cannot be glued to the pages: its bottom
lies on the spread only at 180° and lifts off as the book closes. It hangs from
the lower cubes' back walls and carries the top cube. Compared with the
three-cube version (same preset, n = 4, 90°, springs off), the top cube's
back-corner sag rose from 0.21 mm to 0.40 mm, and the lower cubes' from
0.12 mm to 0.21 mm. In return, the springs work better: the largest
displacement now falls at every opening, including 60°, where it rose in the
three-cube version.

## Energy

ON crease energy is 8.8e-6 J at 120°, 2.8e-5 J at 90° and 6.4e-5 J at 60°,
nearly independent of n. All springs start loaded, so this energy is dominated
by the rigid offset, not by the small gravity response.
