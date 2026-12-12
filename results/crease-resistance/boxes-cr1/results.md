# Box crease-response results

Each OFF/ON pair differs only in crease stiffness: 0 versus 0.0003 N/rad². See
the [full configuration and measurements](measurements.json).

The corner opening is the angle at the mid-span corner vertex, measured
between its neighbours one mesh row into the top and the front. For the rigid
box it equals the book angle, and the springs prefer 90°.

| n | Opening | Both statuses | Residual OFF / ON (N/m²) | Box 3 corner opening OFF / ON (°) | ON − OFF corner, boxes 1 / 2 / 3 (°) | Max free-vertex difference ON vs OFF (mm) |
|---:|---:|---|---:|---:|---:|---:|
| 2 | 60° | Converged | 0.0046167 / 0.0034194 | 56.251 / 56.462 | +0.019 / +0.055 / +0.211 | 0.1491 |
| 2 | 90° | Converged | 0.0049235 / 0.0042373 | 84.589 / 85.122 | +0.037 / +0.379 / +0.534 | 0.2185 |
| 2 | 120° | Converged | 0.0046402 / 0.0048789 | 113.040 / 114.306 | +0.048 / +0.980 / +1.266 | 0.8189 |
| 4 | 60° | Converged | 0.0042954 / 0.0049382 | 55.406 / 56.897 | +0.659 / +1.098 / +1.491 | 0.2791 |
| 4 | 90° | Converged | 0.0047346 / 0.0048769 | 83.372 / 84.328 | +0.072 / +0.692 / +0.956 | 0.2471 |
| 4 | 120° | Converged | 0.0045380 / 0.0047746 | 111.481 / 112.250 | -0.517 / +0.562 / +0.769 | 0.7151 |
| 8 | 60° | Converged | 0.0039202 / 0.0046078 | 55.219 / 57.542 | +1.107 / +1.780 / +2.323 | 0.2739 |
| 8 | 90° | Converged | 0.0048351 / 0.0048362 | 83.102 / 84.251 | +0.088 / +0.839 / +1.149 | 0.2503 |
| 8 | 120° | Converged | 0.0047706 / 0.0048731 | 111.137 / 111.438 | -0.930 / +0.153 / +0.301 | 0.7317 |

Top-centre sag is the displacement of each box's top-centre marker from the
rigid configuration.

| n | Opening | Box 1 top sag OFF / ON (mm) | Box 2 top sag OFF / ON (mm) | Box 3 top sag OFF / ON (mm) | Max sag OFF / ON (mm) | Crease energy ON (J) |
|---:|---:|---:|---:|---:|---:|---:|
| 2 | 60° | 0.0854 / 0.0834 | 0.1167 / 0.1058 | 1.5732 / 1.5152 | 1.5774 / 1.6025 | 1.101e-5 |
| 2 | 90° | 0.1228 / 0.1173 | 0.1891 / 0.1548 | 2.3875 / 2.1705 | 2.4000 / 2.1815 | 1.087e-7 |
| 2 | 120° | 0.1562 / 0.1382 | 0.3257 / 0.2188 | 3.4602 / 2.7312 | 3.4947 / 2.7813 | 1.138e-5 |
| 4 | 60° | 0.0768 / 0.0753 | 0.1026 / 0.0914 | 1.3519 / 1.2712 | 1.3548 / 1.3513 | 1.061e-5 |
| 4 | 90° | 0.1105 / 0.1033 | 0.1645 / 0.1254 | 2.0292 / 1.7841 | 2.0365 / 1.7903 | 1.464e-7 |
| 4 | 120° | 0.1406 / 0.1217 | 0.2742 / 0.1767 | 2.8527 / 2.2292 | 2.8800 / 2.2707 | 1.104e-5 |
| 8 | 60° | 0.0744 / 0.0735 | 0.0987 / 0.0888 | 1.2979 / 1.2155 | 1.3006 / 1.2917 | 1.034e-5 |
| 8 | 90° | 0.1070 / 0.0998 | 0.1580 / 0.1183 | 1.9448 / 1.6968 | 1.9531 / 1.7033 | 1.526e-7 |
| 8 | 120° | 0.1366 / 0.1170 | 0.2617 / 0.1657 | 2.7198 / 2.1157 | 2.7452 / 2.1529 | 1.080e-5 |

## Convergence

All 18 runs met the 0.005 N/m² force-residual threshold, using 365 to 2325
iterations. This differs from the Butterfly, where only n=2 converged. Every
box fold keeps free vertices at every resolution:

- **corner fold:** entirely free
- **page folds:** the opposite vertices in the faces are free

There were 27, 63 and 123 free hinge vertices at n = 2, 4 and 8. So the
springs act on free coordinates at every tested mesh.

## Gravity alone (OFF)

Gravity closes every corner fold below the book angle. The longest top sags
most:

- **box 3 (0.060 m top):** 3.7° to 8.9° closed
- **box 1 (0.030 m top):** 0.5° to 1.2° closed

Box 3's top-centre sag ranges from 1.30 to 3.46 mm, growing with the opening.

## Springs on (ON)

**Top-centre sag:** the springs reduced top-centre sag for every box in all
27 box–run comparisons. The reduction is largest for box 3 at 120°: 0.60 to
0.73 mm, about 22%. At 90°, box 3's sag fell by 0.22, 0.25 and 0.25 mm at
n = 2, 4 and 8.

This is the mesh-stable result. The sag values themselves converge under
refinement: at 90°, box 3 sags 2.39, 2.03 and 1.94 mm OFF.

**Overall maximum sag:** the springs also lowered the overall maximum free-vertex
displacement in 8 of 9 pairs. The exception is n=2 at 60°, where it rose from
1.577 to 1.603 mm. The vertex with the largest displacement is not the
top-centre marker there.

**Corner opening:** at 60° and 90°, ON moved every box's corner opening toward
the 90° rest. At 120° the corner response is mixed:

- **box 1 at n = 4 and 8:** closed toward 90°, by 0.52° and 0.93°
- **boxes 2 and 3:** opened further, away from the 90° corner rest

At 120° the page-fold springs, which lift the sagging faces back toward their
designed angle, outweigh the corner spring for the longer tops. The corner
measure also includes face bending one row from the fold.

**The corner-angle change is not mesh-converged.** For box 3 it grows with n
at 60° (+0.21°, +1.49°, +2.32°) and shrinks at 120° (+1.27°, +0.77°, +0.30°).
The probe sits one row (D/n) from the fold, so it measures a different local
chord at each resolution. Treat the corner angles as fixed-resolution
observations. Use the top-centre sag for comparisons across meshes.

## Energy

The ON crease energy is about 1.1e-5 J at 60° and 120°. That matches the
prescribed 30° displacement of every spring: ½ · k · 3 · 0.09 m · (π/6)² =
1.11e-5 J. At 90° the energy is only about 1e-7 J, because the springs there
resist only gravity sag.

## Checks

Every run had:

- zero pin drift
- finite positions and strictly positive triangle areas
- zero finite-page penetration

This does not rule out box-to-box or face-to-face contact, and it does not
establish physically valid motion across the full opening range.
