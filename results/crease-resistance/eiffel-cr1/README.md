# Eiffel CR1 · Eiffel Tower crease response

This package holds the 18 gravity-on runs of the Eiffel Tower pop-up, with
crease springs off and on. It follows the
[Butterfly CR3.1](../butterfly-cr31/README.md),
[Boxes CR1](../boxes-cr1/README.md) and
[Pyramid CR1](../pyramid-cr1/README.md) packages.

- [Results](results.md): what the comparisons show
- [Audit](audit.md): the checks behind them
- [Paper notes](paper-notes.md): short statements for the write-up

[JSON](measurements.json) holds the full run configuration and the
full-precision measurements. [CSV](measurements.csv) holds the same 18 records,
with units in the column names.

## Matrix

| Factor | Values |
|---|---|
| Subdivisions per edge n | 2, 4, 8 |
| Book opening | 60°, 90°, 120° |
| Crease stiffness k | 0 (OFF) and 0.0003 N/rad² (ON) |

These are the same factors as the earlier matrices. Every run uses gravity on,
the tower's material preset and its solver settings:

- **Material:** mass 0.08 kg/m², bending stiffness D = 0.0005 N·m (the stiffer
  preset the butterfly and pyramid also use), stretching modulus 100 N/m,
  ν = 0.3
- **Solver:** force residual ≤ 0.005 N/m², L-BFGS history 40, at most 30,000
  iterations. The tower config raises the history and limit from the defaults
  (12 and 6000), because the tall, slender tower converges slowly.

The geometry is in `configs/eiffel.json`; see
[the tower notes](../../../docs/eiffel.md).

**Convergence.** All 12 runs at n = 2 and 4 met the force tolerance. None of the
six n=8 runs did: four stopped when the line search failed and two reached the
iteration limit, with final residuals of 0.016 to 0.059 N/m² (3 to 12 times the
tolerance). Their records are kept, marked with their status, and the results
report them separately.

## Springs

The tower has these folds, each with one spring per segment (½ k L₀ Δφ²):

- **base tube corners:** 4, from the ground to the first platform
- **platform box corners:** 4 on the second-level box and 4 on the third
- **fin glue joints:** 12, where a fin edge folds onto a glue tab on a wall's
  centre line (4 on the base walls, 4 on each platform box)
- **glued feet:** 4, where the front legs fold onto their page tabs

The slot where the two fins cross has **no spring**: it is modelled as
frictionless. Each segment's rest angle is its dihedral in the rigid 180° pose.
In the rigid linkage every corner and joint sits 90° minus the rhombus angle
from rest: 48.6° at 60°, 30° at 90° and 14.5° at 120°.

## Reproduction

Run from the repository root with Node.js 18 or later (recorded with v22.20.0):

```sh
node results/crease-resistance/eiffel-cr1/reproduce.mjs 2 60
node results/crease-resistance/eiffel-cr1/reproduce.mjs
node results/crease-resistance/eiffel-cr1/reproduce.mjs --write
```

1. The first command runs one OFF/ON pair. Valid arguments are n = 2, 4 or 8,
   followed by an opening of 60, 90 or 120.
2. The second command runs all 18 configurations in sequence. The n = 2 and 4
   runs take about 35 s in total. Each n=8 run takes 1 to 3 minutes on its own
   (one recorded run took 22 minutes while other jobs shared the machine).
3. The third command also rewrites `measurements.json` and `measurements.csv`.

Each run prints one JSON line. The harness imports the production solver from
`viewer/`, with no in-memory patching. Compare the numerical fields and
statuses separately from wall time.

**Provenance:** the JSON records the git blob hash of every `viewer/*.js` file
and of `configs/eiffel.json` (`source_files`), computed from the working tree.
Compare them with `git rev-parse <commit>:<path>`; they stay valid if commits
are squashed or rebased. These records were written before the tower source was
committed, so `source_uncommitted` is true.

In the viewer, choose Eiffel Tower, select Flexible and press `]` three times
to reach k = 0.0003 N/rad². The comparison panel then shows the same three
openings live: the fin crossing in the arcs, and all three in the rows. Each
browser solve takes several seconds at n = 4.

`tests/eiffel.test.js` replays the three n=2 pairs against the saved records,
with tolerances of 1e-3° for openings and 1e-9 J for crease energy.
