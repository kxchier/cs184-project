# Fins CR1 results

All six n = 2 runs met the standard force residual (≤ 0.005 N/m²) in 4373 to
6034 iterations. The six n = 4 runs (†) met the relaxed 0.01 N/m² in 15348 to
24962 iterations; none met 0.005 N/m². No run reached its iteration limit.

Fins are numbered along the spine as in the viewer: fin 1 leans most and has the
longest, narrowest V; fin 9 stands nearly upright with the widest V; fin 5 is
the tallest. "Ridge opening" is the dihedral between a fin's two halves at
mid-height of the ridge.

## Ridge openings

| n | Opening | Iterations OFF / ON | Residual OFF / ON (N/m²) | Fin 5 rigid / OFF / ON (°) | ON − OFF, fins 1–9 (°) |
|---:|---:|---:|---:|---:|---|
| 2 | 60° | 5572 / 6034 | 0.00445 / 0.00483 | 27.698 / 27.819 / 27.588 | −1.24 −3.05 −1.74 −0.66 −0.23 −0.13 −0.11 −0.15 −0.23 |
| 2 | 90° | 4393 / 4876 | 0.00460 / 0.00374 | 39.573 / 39.734 / 39.275 | −1.08 −2.85 −1.85 −0.86 −0.46 −0.34 −0.28 −0.27 −0.29 |
| 2 | 120° | 4373 / 4628 | 0.00445 / 0.00448 | 48.987 / 49.167 / 48.636 | −0.83 −2.34 −1.66 −0.86 −0.53 −0.41 −0.35 −0.31 −0.28 |
| 4† | 60° | 15348 / 24962 | 0.00959 / 0.00993 | 27.698 / 27.843 / 27.594 | −1.80 −1.80 −1.13 −0.58 −0.25 −0.13 −0.10 −0.11 −0.13 |
| 4† | 90° | 15993 / 20152 | 0.00751 / 0.00971 | 39.573 / 39.767 / 39.279 | −1.57 −1.68 −1.20 −0.76 −0.49 −0.34 −0.26 −0.20 −0.17 |
| 4† | 120° | 17016 / 18436 | 0.00856 / 0.00922 | 48.987 / 49.204 / 48.644 | −1.21 −1.38 −1.07 −0.76 −0.56 −0.42 −0.31 −0.23 −0.16 |

† relaxed tolerance, 0.01 N/m²; see the [README](README.md).

**Gravity alone opens the ridges slightly.** With the springs off, every ridge
is wider than rigid: by +0.025° to +0.472° at n = 2 and +0.015° to +0.295° at
n = 4. The leaning fins 2 and 3 open most.

**The springs close every ridge.** Every ON − OFF change is negative, in all
54 fin–run comparisons (−0.10° to −3.05°). This is the opposite of the boxes
and pyramid, where the springs move each fold toward its rest. Here every ridge
ends further from its 180° rest. The reason is in the next section: the glue
hinges carry most of the spring energy, and they relax at the ridges' expense.

**The leaning end responds most.** Fins 1–3 change by 0.8° to 3.1°. Fins 5–9
change by 0.1° to 0.6°. Fin 2 moves most at n = 2 (−2.3° to −3.1°).

**Resolution.** The pattern is the same at n = 2 and n = 4, but the size is
not mesh-converged for the leaning fins. Fin 2's change is −3.05° at n = 2 and
−1.80° at n = 4 (60°). Fin 1's grows from −1.24° to −1.80°. For fins 4–9 the two
resolutions agree within 0.15°. With no n = 8 result and n = 4 at a relaxed
tolerance, report the direction and the fin-to-fin pattern, not the n = 2
magnitudes.

## Where the spring energy goes

| n | Opening | Ridge offset from rest OFF → ON (°) | Hinge offset from rest OFF → ON (°) | Ridge energy OFF → ON (J) | Hinge energy OFF → ON (J) |
|---:|---:|---:|---:|---:|---:|
| 2 | 60° | 29.75 → 30.59 | 58.03 → 57.59 | 2.803e-5 → 2.943e-5 | 1.628e-4 → 1.600e-4 |
| 2 | 90° | 17.70 → 18.63 | 45.49 → 45.01 | 9.933e-6 → 1.090e-5 | 1.000e-4 → 9.771e-5 |
| 2 | 120° | 8.15 → 8.99 | 31.72 → 31.29 | 2.107e-6 → 2.537e-6 | 4.868e-5 → 4.722e-5 |
| 4† | 60° | 29.77 → 30.44 | 58.02 → 57.66 | 2.807e-5 → 2.914e-5 | 1.627e-4 → 1.604e-4 |
| 4† | 90° | 17.73 → 18.47 | 45.48 → 45.08 | 9.959e-6 → 1.072e-5 | 9.998e-5 → 9.805e-5 |
| 4† | 120° | 8.18 → 8.86 | 31.71 → 31.35 | 2.120e-6 → 2.459e-6 | 4.863e-5 → 4.743e-5 |

Offsets are mean absolute angles from rest; energies are evaluated at
k = 0.0003 N/rad² for both runs, so the OFF column shows what the springs would
store in the springs-off shape.

The glue hinges start 32° to 58° from rest and hold 85% to 96% of the spring
energy. With the springs on, the paper rotates each half slightly about its
glue line, toward its 180° tilt relative to the page. That lowers the hinge
offset by 0.36° to 0.48° and closes the V. The ridge offset grows by 0.7° to
0.9°, but the ridges are short and less loaded, so the total spring energy still
falls (by 0.6% to 2.0%). The result is a balance between the two fold groups,
not an error in either.

## Apex sag

Sag is the displacement of each fin's apex (the top of its ridge) from the rigid
pose.

| n | Opening | Apex sag OFF, fins 1 / 5 / 9 (mm) | Apex sag ON, fins 1 / 5 / 9 (mm) | Sag reduction, fins 1–9 | Max displacement from rigid OFF / ON (mm) | Crease energy ON (J) |
|---:|---:|---:|---:|---|---:|---:|
| 2 | 60° | 0.0178 / 0.1347 / 0.0263 | 0.0054 / 0.1155 / 0.0102 | 70% 53% 26% 17% 14% 17% 22% 33% 61% | 0.1347 / 0.7292 | 1.894e-4 |
| 2 | 90° | 0.0183 / 0.1357 / 0.0259 | 0.0043 / 0.1103 / 0.0070 | 76% 55% 32% 22% 19% 22% 28% 43% 73% | 0.1357 / 0.6480 | 1.086e-4 |
| 2 | 120° | 0.0185 / 0.1319 / 0.0238 | 0.0052 / 0.1062 / 0.0069 | 72% 46% 31% 22% 19% 23% 30% 45% 71% | 0.1440 / 0.4939 | 4.976e-5 |
| 4† | 60° | 0.0319 / 0.1999 / 0.0264 | 0.0092 / 0.1826 / 0.0139 | 71% 33% 18% 11% 9% 10% 13% 22% 47% | 0.1999 / 0.4093 | 1.895e-4 |
| 4† | 90° | 0.0332 / 0.2020 / 0.0260 | 0.0067 / 0.1768 / 0.0106 | 80% 38% 23% 16% 12% 14% 19% 30% 59% | 0.2020 / 0.3622 | 1.088e-4 |
| 4† | 120° | 0.0340 / 0.1976 / 0.0239 | 0.0088 / 0.1701 / 0.0093 | 74% 36% 23% 17% 14% 16% 21% 32% 61% | 0.1976 / 0.2742 | 4.989e-5 |

**Gravity sag is small.** With the springs off, the tallest fin's apex moves
0.13 mm (n = 2) to 0.20 mm (n = 4). Sag follows height: fin 5 most, the short
end fins least. It barely changes with the opening, because the fins keep about
the same pose relative to gravity.

**The springs reduce sag at every fin in every run** (54 of 54, by 9% to 80%).
The short end fins gain most (fins 1 and 9: 47% to 80%); the tallest fins
least (fins 4–6: 9% to 23%). The n = 4 sag is larger and its reductions smaller,
another sign that these values are not mesh-converged.

**The largest motion with springs on is the V closing, not sag.** The maximum
free-vertex displacement rises from 0.13–0.20 mm to 0.27–0.73 mm. At n = 2, 60°
it is on fin 2's two slant bands, which move about 0.71 mm toward each other
(inward in x) and rise 0.11 mm: the halves swinging together as the ridge
closes.

## Energy

ON crease energy is 5.0e-5 J at 120°, 1.09e-4 J at 90° and 1.89e-4 J at 60°,
within 0.3% between n = 2 and n = 4. Every spring starts loaded, so this energy
is dominated by the rigid offset, not by the small gravity response.
