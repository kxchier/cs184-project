# Boxes CR1 · parallel-fold box crease response

This package holds the 18 gravity-on runs of the three parallel-fold boxes,
with crease springs off and on. It follows the
[Butterfly CR3.1 package](../butterfly-cr31/README.md).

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

These are the same factors as the Butterfly matrix. Every run uses gravity on,
the default box material and the default solver settings:

- **Material:** mass 0.08 kg/m², bending stiffness D = 0.00002 N·m,
  stretching modulus 100 N/m, ν = 0.3
- **Solver:** force residual ≤ 0.005 N/m², at most 6000 iterations

Box geometry is in `configs/boxes.json`. Box 3 is the 0.040 m × 0.040 m box
with the long 0.060 m top.

## Springs

Each box has three folds:

- **back fold:** glue tab | top
- **corner fold:** top | front
- **floor fold:** front | glue tab

Every segment of every fold gets the existing reference-length-weighted
rotational spring, ½ k L₀ Δφ². Each segment's rest angle is its dihedral in
the rigid 90° box, where the strip is creased as designed. In the rigid
linkage every fold opens to the book angle. So at 60° and 120° every spring
starts 30° from rest; at 90° the springs start unloaded.

## Reproduction

Run from the repository root with Node.js 18 or later (recorded with v22.20.0):

```sh
node results/crease-resistance/boxes-cr1/reproduce.mjs 2 60
node results/crease-resistance/boxes-cr1/reproduce.mjs
node results/crease-resistance/boxes-cr1/reproduce.mjs --write
```

1. The first command runs one OFF/ON pair. Valid arguments are n = 2, 4 or 8,
   followed by an opening of 60, 90 or 120.
2. The second command runs all 18 configurations in sequence, in about 20 s.
3. The third command also rewrites `measurements.json` and `measurements.csv`.

Each run prints one JSON line. The harness imports the production solver from
`viewer/`, with no in-memory patching. Compare the numerical fields and
statuses separately from wall time.

**Provenance:** the saved records were produced from committed source. The
JSON records the git content hashes of `viewer/` and `configs/boxes.json`
(`source_tree`) instead of a commit hash, so they stay valid if commits are
squashed or rebased. To check that a commit has the same source, compare its
`git rev-parse <commit>:viewer` and `git rev-parse <commit>:configs/boxes.json`
with the recorded values. `source_uncommitted` is false only when those paths
had no local changes at recording time.

In the viewer, choose Boxes, select Flexible and press `]` three times to
reach k = 0.0003 N/rad². The comparison panel then shows the same corner-fold
openings live. Browser results can differ from these Node.js records by a few
thousandths of a degree, within the force tolerance.

`tests/boxes.test.js` replays the three n=2 pairs against the saved records.
It uses tolerances of 1e-3° for corner openings and 1e-9 J for crease energy,
not exact iteration counts, so it tolerates floating-point differences between
machines.
