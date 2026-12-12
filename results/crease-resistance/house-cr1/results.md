# House CR1 results

All 18 runs met the standard force residual (≤ 0.005 N/m²): 742 to 913
iterations at n = 2, 2165 to 2697 at n = 4 and 7126 to 9383 at n = 8. No run
reached its iteration limit.

Five folds are probed, each as the opening angle at mid-height (house corners)
or mid-length (hips, ridge):

- **front corner** and **back corner**: the angle between the two walls
  meeting there. Rigid, both equal the rhombus angle of the floor plan
  (90° at 180°).
- **front hip** and **back hip**: the dihedral between the two roof faces of a
  pair (120° at 180°).
- **backdrop ridge**: the dihedral between the backdrop's halves. The backdrop
  is a translate of the house's front corner, so rigid it equals the rhombus
  angle too (90° at 180°).

## Fold openings

| n | Opening | Iterations OFF / ON | Residual OFF / ON (N/m²) | Front corner rigid / OFF / ON (°) | ON − OFF: front corner, back corner, front hip, back hip, backdrop ridge (°) |
|---:|---:|---:|---:|---:|---|
| 2 | 60° | 913 / 788 | 0.00457 / 0.00437 | 41.410 / 41.542 / 41.933 | +0.39 +0.10 +0.77 +0.50 −0.22 |
| 2 | 90° | 742 / 798 | 0.00498 / 0.00496 | 60.000 / 60.142 / 60.384 | +0.24 +0.08 +0.53 +0.37 −0.19 |
| 2 | 120° | 765 / 762 | 0.00342 / 0.00398 | 75.522 / 75.610 / 75.722 | +0.11 +0.05 +0.29 +0.23 −0.15 |
| 4 | 60° | 2176 / 2280 | 0.00472 / 0.00446 | 41.410 / 41.555 / 42.037 | +0.48 +0.15 +0.89 +0.58 −0.15 |
| 4 | 90° | 2426 / 2697 | 0.00470 / 0.00393 | 60.000 / 60.158 / 60.458 | +0.30 +0.11 +0.60 +0.43 −0.13 |
| 4 | 120° | 2165 / 2350 | 0.00480 / 0.00488 | 75.522 / 75.623 / 75.764 | +0.14 +0.06 +0.33 +0.26 −0.11 |
| 8 | 60° | 8758 / 9383 | 0.00436 / 0.00399 | 41.410 / 41.562 / 42.111 | +0.55 +0.17 +0.95 +0.62 −0.10 |
| 8 | 90° | 7859 / 9343 | 0.00494 / 0.00467 | 60.000 / 60.167 / 60.510 | +0.34 +0.12 +0.64 +0.46 −0.10 |
| 8 | 120° | 7465 / 7126 | 0.00381 / 0.00412 | 75.522 / 75.630 / 75.793 | +0.16 +0.07 +0.35 +0.28 −0.08 |

**The springs open the house and its roof toward the 180° shape.** Both house
corners and both hips open in every run (36 of 36 comparisons), toward their
rest angles of 90° and 120°. The hips move most (front hip +0.29° to +0.95°),
then the front corner (+0.11° to +0.55°); the back corner moves least
(+0.05° to +0.17°). The effect grows as the book closes, where the springs
start further from rest.

**The backdrop ridge closes slightly** (−0.08° to −0.22°, in all 9 runs),
away from its 90° rest, as the fin ridges did in Fins CR1. Its glue hinges
are long (0.136 m against a 0.024 m ridge) and start far from rest. They relax
by tipping each half about its glue line, which narrows the V.

**The house is not symmetric front to back.** Only the front walls are glued;
the back corner hangs free. Gravity opens the front corner and closes the back
one slightly (see below), and the springs open the front corner two to four
times as much as the back.

**Resolution.** The direction of every change is the same at n = 2, 4 and 8,
but the size is not mesh-converged. The front corner's change at 60° is
+0.39°, +0.48° and +0.55° at n = 2, 4, 8; the front hip's +0.77°, +0.89° and
+0.95°; the backdrop ridge's −0.22°, −0.15° and −0.10°. The steps shrink
slowly with refinement. Read the n = 8 values as the best estimates and the
direction and pattern as the result.

## Gravity alone (springs off)

| n | Opening | OFF − rigid: front corner, back corner, front hip, back hip, backdrop ridge (°) |
|---:|---:|---|
| 2 | 60° | +0.13 −0.09 +0.20 +0.02 +0.30 |
| 2 | 90° | +0.14 −0.08 +0.22 +0.02 +0.37 |
| 2 | 120° | +0.09 −0.04 +0.12 −0.02 +0.36 |
| 8 | 60° | +0.15 −0.10 +0.22 −0.02 +0.12 |
| 8 | 90° | +0.17 −0.10 +0.25 −0.01 +0.15 |
| 8 | 120° | +0.11 −0.05 +0.15 −0.04 +0.14 |

Gravity opens the front corner and front hip slightly (at most 0.25°), closes
the back corner (at most 0.1°), barely moves the back hip, and opens the backdrop
ridge as its tall halves lean outward (+0.12° to +0.37°, strongly
mesh-dependent).

## Where the spring energy goes

n = 8; the shares and offsets agree within 1 percentage point and 0.1° at every
resolution.

| Opening | Share of spring energy: corners, chimney, eaves, hips, glue, backdrop | Mean offset from rest OFF: corners, chimney, eaves, hips, glue, backdrop (°) | Spring energy OFF → ON (J) |
|---:|---|---|---:|
| 60° | 18% 10% 7% 19% 21% 26% | 48.5 48.4 29.4 68.6 67.9 64.1 | 1.199e-4 → 1.176e-4 |
| 90° | 13% 7% 7% 15% 27% 32% | 29.9 29.8 20.8 44.4 54.9 50.0 | 6.226e-5 → 6.127e-5 |
| 120° | 7% 4% 5% 10% 34% 40% | 14.4 14.5 11.7 22.8 39.3 34.5 | 2.513e-5 → 2.482e-5 |

Energies are evaluated at k = 0.0003 N/rad² for both runs, so the OFF column
shows what the springs would store in the springs-off shape. Offsets are mean
absolute angles from rest.

**The glue hinges hold the most energy**: the front walls' and the
backdrop's (92% to 98% of the "backdrop" share is its glue hinges), together
about 45% at 60° and 73% at 120°. They start far from rest because each page turns
(180° − θ)/2 away from its 180° position. The house corners and hips start
furthest from rest in angle at 60°, but are shorter. The springs lower the
total spring energy by only 1.1% to 1.9%: almost all of it is set by the rigid
folding, which the paper cannot avoid.

## Sag and motion

Sag is the displacement of a marker from the rigid pose. Markers: the top of
the front corner, the top of the back corner, the two roof apexes, the chimney
top centre and the top outer corners of the backdrop's tallest columns.

| n | Opening | Sag OFF: corner top, back top, front apex, back apex, chimney (mm) | Sag OFF / ON: backdrop left, right (mm) | Max displacement from rigid OFF / ON (mm) | Max ON − OFF (mm) |
|---:|---:|---|---|---:|---:|
| 2 | 60° | 0.050 / 0.099 / 0.056 / 0.149 / 0.135 | 1.99 / 1.61, 1.30 / 0.93 | 2.02 / 1.67 | 0.50 |
| 2 | 90° | 0.047 / 0.106 / 0.054 / 0.169 / 0.137 | 2.48 / 2.14, 1.68 / 1.36 | 2.52 / 2.20 | 0.40 |
| 2 | 120° | 0.030 / 0.053 / 0.053 / 0.072 / 0.064 | 2.40 / 2.13, 1.66 / 1.40 | 2.44 / 2.18 | 0.28 |
| 8 | 60° | 0.052 / 0.097 / 0.058 / 0.146 / 0.135 | 1.82 / 1.50, 1.17 / 0.86 | 1.85 / 1.55 | 0.48 |
| 8 | 90° | 0.048 / 0.104 / 0.054 / 0.166 / 0.137 | 2.26 / 1.97, 1.53 / 1.25 | 2.30 / 2.03 | 0.39 |
| 8 | 120° | 0.030 / 0.057 / 0.053 / 0.073 / 0.063 | 2.19 / 1.96, 1.51 / 1.29 | 2.23 / 2.01 | 0.24 |

**The house barely sags** (at most 0.17 mm, at the back roof apex). **The
backdrop sags most**: its tree columns are 10 cm tall flaps joined to each
other only along a 24 mm ridge, and their tops move 1.2 to 2.5 mm. The largest
displacement in every run is at the backdrop.

**The springs reduce the backdrop's sag** by 11% to 28%, but **move the
house more**. With springs on, the back of the house is pushed toward its 180°
shape: at n = 8 the back roof apex moves 0.30 to 0.58 mm (0.19 to 0.32 mm of
it downward) and the back corner top 0.17 to 0.41 mm. That is the
corners and hips opening (the table above), not gravity.
