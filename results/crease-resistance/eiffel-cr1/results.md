# Eiffel CR1 results

All 12 runs at n = 2 and 4 met the force-residual threshold (≤ 0.005 N/m²), in
1996 to 6526 iterations. None of the six n=8 runs did: they stopped at
residuals of 0.016 to 0.059 N/m² (status L in the tables). The n=8 values are
shown for comparison with n=4, not as converged results.

The three openings are:

- **base:** the base tube's front corner, at the first-platform skirt
- **platform:** the second-platform box's front corner
- **fin crossing:** the front quadrant between the two fins, below the third
  level

In the rigid linkage all three equal the rhombus angle.

## Openings

| n | Opening | Rigid rhombus (°) | Status OFF / ON | Residual OFF / ON (N/m²) | Fin crossing OFF / ON (°) | ON − OFF, base / platform / fin crossing (°) | Max free-vertex difference ON vs OFF (mm) |
|---:|---:|---:|---|---:|---:|---:|---:|
| 2 | 60° | 41.410 | C / C | 0.0048 / 0.0027 | 41.467 / 42.539 | +0.187 / +0.740 / +1.072 | 0.1692 |
| 2 | 90° | 60.000 | C / C | 0.0049 / 0.0045 | 60.046 / 60.677 | +0.090 / +0.436 / +0.631 | 0.1107 |
| 2 | 120° | 75.522 | C / C | 0.0043 / 0.0041 | 75.486 / 75.777 | +0.025 / +0.201 / +0.291 | 0.0444 |
| 4 | 60° | 41.410 | C / C | 0.0046 / 0.0050 | 41.508 / 42.594 | +0.297 / +0.821 / +1.086 | 0.1857 |
| 4 | 90° | 60.000 | C / C | 0.0043 / 0.0050 | 60.087 / 60.725 | +0.151 / +0.485 / +0.638 | 0.1391 |
| 4 | 120° | 75.522 | C / C | 0.0042 / 0.0046 | 75.502 / 75.794 | +0.051 / +0.222 / +0.292 | 0.0564 |
| 8 | 60° | 41.410 | L / L | 0.0329 / 0.0249 | 41.503 / 42.615 | +0.371 / +0.811 / +1.111 | 0.1747 |
| 8 | 90° | 60.000 | L / L | 0.0159 / 0.0591 | 60.083 / 60.741 | +0.197 / +0.483 / +0.658 | 0.1312 |
| 8 | 120° | 75.522 | L / L | 0.0396 / 0.0199 | 75.508 / 75.811 | +0.073 / +0.222 / +0.303 | 0.0550 |

C: met the force tolerance. L: stopped above it (line-search failure at 60° and
90°, iteration limit at 120°).

**Gravity alone opens the tubes slightly.** With the springs off, the base
corner is 0.08° to 0.20° wider than rigid. The platform and fin crossing stay
within 0.11° of rigid. This is the opposite of the pyramid, where gravity
closed the tubes.

**The springs open every fold toward its square rest.** Every ON − OFF change
is positive, in all 27 comparisons. The fin crossing moves most (+0.29° at
120° to +1.11° at 60°), then the platform box (+0.20° to +0.82°), then the
base corner (+0.03° to +0.37°). As in the other models, the change grows as the
springs start further from rest.

**Resolution.** The fin-crossing change is nearly mesh-stable: +1.072°,
+1.086°, +1.111° at 60° and +0.631°, +0.638°, +0.658° at 90°. The base-corner
change grows more with n (+0.187°, +0.297°, +0.371° at 60°). The n=8 openings
differ from n=4 by at most 0.08°, although the n=8 runs did not reach the force
tolerance.

## Displacement

Displacement is each marker's distance from the rigid pose.

| n | Opening | Tip OFF / ON (mm) | Third-level axis OFF / ON (mm) | Second-platform back corner OFF / ON (mm) | Base back corner OFF / ON (mm) | Max displacement OFF / ON (mm) | Crease energy ON (J) |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 2 | 60° | 0.4063 / 0.5446 | 0.3341 / 0.4510 | 0.1217 / 0.2322 | 0.0658 / 0.1795 | 0.4064 / 0.5519 | 4.038e-5 |
| 2 | 90° | 0.3956 / 0.4965 | 0.3259 / 0.4110 | 0.1184 / 0.2017 | 0.0528 / 0.1279 | 0.3957 / 0.5023 | 1.883e-5 |
| 2 | 120° | 0.2163 / 0.2503 | 0.1775 / 0.2050 | 0.0582 / 0.0842 | 0.0705 / 0.0511 | 0.2173 / 0.2525 | 6.709e-6 |
| 4 | 60° | 0.4606 / 0.6361 | 0.3804 / 0.5295 | 0.1636 / 0.3035 | 0.0935 / 0.2325 | 0.4608 / 0.6432 | 4.033e-5 |
| 4 | 90° | 0.4578 / 0.5886 | 0.3789 / 0.4898 | 0.1641 / 0.2703 | 0.0830 / 0.1794 | 0.4581 / 0.5944 | 1.880e-5 |
| 4 | 120° | 0.2568 / 0.3051 | 0.2115 / 0.2512 | 0.0770 / 0.1157 | 0.0577 / 0.0445 | 0.2577 / 0.3073 | 6.705e-6 |
| 8 | 60° | 0.4544 / 0.6188 | 0.3739 / 0.5137 | 0.1576 / 0.2907 | 0.0906 / 0.2214 | 0.4546 / 0.6260 | 4.033e-5 |
| 8 | 90° | 0.4503 / 0.5731 | 0.3711 / 0.4754 | 0.1571 / 0.2586 | 0.0804 / 0.1715 | 0.4505 / 0.5790 | 1.880e-5 |
| 8 | 120° | 0.2625 / 0.3091 | 0.2149 / 0.2534 | 0.0758 / 0.1144 | 0.0530 / 0.0442 | 0.2633 / 0.3114 | 6.702e-6 |

**With the springs off,** the tip moves about 0.46 mm at 60° and 90° and
0.26 mm at 120° (n = 4). The largest displacement is always at the tip.

**The springs increase displacement.** With k = 0.0003 N/rad², the tip moves
16% to 19% further at 120°, 25% to 29% further at 90° and 34% to 38% further
at 60° (over n = 2, 4 and 8). The second-platform and base back corners move
up to 1.9 and 2.7 times as far. The one exception is the base back corner at
120°, which moves 17% to 28% less.

**Why: the springs push the same way as gravity.** At n = 4 the tip moves
forward (toward the front of the spine) and down in all three cases:

| Opening | OFF (gravity only) | ON, gravity off | ON (gravity on) |
|---:|---|---|---|
| 60° | 0.46 mm | 0.18 mm | 0.64 mm |
| 90° | 0.46 mm | 0.13 mm | 0.59 mm |
| 120° | 0.26 mm | 0.05 mm | 0.31 mm |

The springs alone move the tip in nearly the same direction as gravity, and the
two effects roughly add. An interpretation, not a separate measurement: the
springs try to restore the square 180° cross-sections, which opens the rhombi.
With the front feet held on their hinge lines, that opening shows up as the
tower leaning further forward, the way it already tilts as the book closes.
Gravity on the forward-leaning tower opens the tubes too, which is why the OFF
openings are already slightly wider than rigid.

So the springs here do not resist sag. This differs from the boxes and
pyramid, where the springs reduced the largest displacement at most or all
openings.

## Energy

ON crease energy is 6.7e-6 J at 120°, 1.9e-5 J at 90° and 4.0e-5 J at 60°,
nearly independent of n. All springs start loaded, so this energy is dominated
by the rigid offset.
