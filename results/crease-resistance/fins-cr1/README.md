# Fins CR1 · hollow fin crease response

This package holds 12 gravity-on runs of the nine hollow fins, with crease
springs off and on. It follows the
[Butterfly CR3.1](../butterfly-cr31/README.md),
[Boxes CR1](../boxes-cr1/README.md),
[Pyramid CR1](../pyramid-cr1/README.md) and
[Eiffel CR1](../eiffel-cr1/README.md) packages, with one difference: the
resolutions (see below).

- [Results](results.md): what the comparisons show
- [Audit](audit.md): the checks behind them
- [Paper notes](paper-notes.md): short statements for the write-up

[JSON](measurements.json) holds the full run configuration and the
full-precision measurements. [CSV](measurements.csv) holds the same 12 records,
with units in the column names.

## Matrix

| Factor | Values |
|---|---|
| Subdivisions per edge n | 2; 4 at a relaxed force tolerance (†) |
| Book opening | 60°, 90°, 120° |
| Crease stiffness k | 0 (OFF) and 0.0003 N/rad² (ON) |

Every run uses gravity on and the fins material preset:

- **Material:** mass 0.08 kg/m², bending stiffness D = 0.0005 N·m (the stiffer
  preset the butterfly, pyramid and tower use), stretching modulus 100 N/m,
  ν = 0.3
- **Solver:** default settings except the iteration limit, which
  `configs/fins.json` raises to 16000. n = 2 at 60° with springs on needs 6034.

The geometry is in `configs/fins.json`: nine hollow triangles in a fanned row,
with half-bases 0.080 → 0.040 m, glue angles 20° → 34°, ridge angles
125° → 92° and a 0.004 m outline band. See [the fin notes](../../../docs/fins.md).

**Resolutions.** The other packages run n = 2, 4 and 8, all to a force residual
of 0.005 N/m². Here only n = 2 reaches that standard.

- **n = 2:** all six runs meet 0.005 N/m².
- **n = 4 (†):** the solver stalls just above 0.005 N/m² (about 0.006 N/m²,
  where the line search fails). These runs use 0.01 N/m² and up to 40000
  iterations, and every record carries `meets_standard_tolerance: false`. Read
  them as a rough check on mesh dependence, not as converged to the standard
  of the other packages.
- **n = 8:** not run. A trial at 60° (springs off) still had a residual of
  4600 N/m² after 16000 iterations.

The cause is conditioning, not the geometry or floating-point precision (see the
[audit](audit.md)): each fin is a 4 mm paper band around a triangular hole,
meshed as a thin n × n grid, and the existing L-BFGS solver converges slowly on
it. Re-meshing the bands with well-shaped cells made convergence worse, and
measuring gravity from the rest pose left the residuals unchanged.

## Springs

Each fin has three folds:

- **ridge:** the fold along the altitude, joining the two halves (length =
  fin height)
- **two glue hinges:** where each half-base meets its page, with a glue tab
  pinned flat beyond it (length = half-base)

That makes 27 folds and 3n segments per fin (54 at n = 2, 108 at n = 4). Every
segment gets the existing reference-length-weighted rotational spring,
½ k L₀ Δφ², with its rest angle taken from the rigid 180° pose. Every spring is
loaded at the three tested openings. The glue hinges start furthest from rest,
because each page turns (180° − θ)/2 away from its 180° position while the fin
half barely tilts:

| Opening | Mean ridge offset from rest | Mean hinge offset from rest |
|---:|---:|---:|
| 60° | 29.8° | 58.0° |
| 90° | 17.7° | 45.5° |
| 120° | 8.2° | 31.7° |

(n = 2, springs off. The offsets are measured on the deformed shape, so they
include the small gravity response.)

## Reproduction

Run from the repository root with Node.js 18 or later (recorded with v22.20.0):

```sh
node results/crease-resistance/fins-cr1/reproduce.mjs 2 90
node results/crease-resistance/fins-cr1/reproduce.mjs
node results/crease-resistance/fins-cr1/reproduce.mjs --write
```

1. The first command runs one OFF/ON pair. Valid arguments are n = 2 or 4,
   followed by an opening of 60, 90 or 120.
2. The second runs all 12 configurations in sequence, in about 2.5 minutes of
   solver time on an idle machine. (One n = 4 run in these records shows
   4035 s of wall time for 24962 iterations. The same solve took 46 s
   separately, so the machine was busy or asleep. Wall times are observations,
   not benchmarks.)
3. The third also rewrites `measurements.json` and `measurements.csv`.

Each run prints one JSON line. The harness imports the production solver from
`viewer/`, with no in-memory patching.

**Provenance:** the JSON records the git blob hash of every `viewer/*.js` file
and of `configs/fins.json` (`source_files`), computed from the working tree.
These records were written before the fins source was committed, so
`source_uncommitted` is true. The hashes still identify the exact source used.

In the viewer, choose Hollow fins, select Flexible and press `]` three times to
reach k = 0.0003 N/rad². The comparison panel then shows each fin's ridge
opening live: fin 5 in the arcs and all nine fins in the rows. The viewer uses
n = 2 by default, which matches the standard-tolerance records.

`tests/fins.test.js` replays the three n = 2 pairs against the saved records,
with tolerances of 1e-3° for ridge openings and 1e-9 J for crease energy.
