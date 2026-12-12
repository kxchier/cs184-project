# Pyramid CR1 · box pyramid crease response

This package holds the 18 gravity-on runs of the four-cube box pyramid, with
crease springs off and on. It follows the
[Butterfly CR3.1](../butterfly-cr31/README.md) and
[Boxes CR1](../boxes-cr1/README.md) packages.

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

These are the same factors as the Butterfly and Boxes matrices. Every run uses
gravity on, the pyramid material preset and the default solver settings:

- **Material:** mass 0.08 kg/m², bending stiffness D = 0.0005 N·m (the stiffer
  Butterfly preset; see below), stretching modulus 100 N/m, ν = 0.3
- **Solver:** force residual ≤ 0.005 N/m², at most 6000 iterations

The geometry is in `configs/pyramid.json`: four 0.030 m cubes (side s, height
H), with the page hinges starting 0.015 m along the spine. See
[the pyramid notes](../../../docs/pyramid.md).

**Why the stiffer preset.** The pyramid hangs from just two hinge lines, and
its tube walls are thin open shells. With the box preset (D = 0.00002 N·m) the
flexible solves converge, but the top cube sags 2.6 mm at 60° and 26 mm at
180°. That is a soft structure, not a paper model. The viewer loads
D = 0.0005 N·m for the pyramid, the same uncalibrated value the butterfly uses.
All material values remain editable.

## Springs

Each cube is an open square tube with four vertical folds. The two lower
cubes' outer front faces also fold onto the pages at a hinge, so there are 18
folds in all:

- **tube folds:** 4 per cube, 16 in total, each of height H (the back cube's
  front walls are the lower cubes' back-inner walls, so some fold edges carry
  more than one spring; see the [audit](audit.md))
- **page hinges:** the bottom edges of the left cube's and right cube's outer
  front faces, each of length s

Every segment gets the existing reference-length-weighted rotational spring,
½ k L₀ Δφ². Each segment's rest angle is its dihedral in the rigid 180° pose,
where the cubes are square, as designed. In the rigid linkage every tube
cross-section is a rhombus with angle acos((1 + cos θ)/2):

| Opening | Rhombus angle | Tube-fold offset from rest |
|---:|---:|---:|
| 60° | 41.41° | 48.59° |
| 90° | 60.00° | 30.00° |
| 120° | 75.52° | 14.48° |

So every spring is loaded in all three tested openings, most at 60°.

## Reproduction

Run from the repository root with Node.js 18 or later (recorded with v22.20.0):

```sh
node results/crease-resistance/pyramid-cr1/reproduce.mjs 2 60
node results/crease-resistance/pyramid-cr1/reproduce.mjs
node results/crease-resistance/pyramid-cr1/reproduce.mjs --write
```

1. The first command runs one OFF/ON pair. Valid arguments are n = 2, 4 or 8,
   followed by an opening of 60, 90 or 120.
2. The second command runs all 18 configurations in sequence, in about 20 s of
   solver time.
3. The third command also rewrites `measurements.json` and `measurements.csv`.

Each run prints one JSON line. The harness imports the production solver from
`viewer/`, with no in-memory patching. Compare the numerical fields and
statuses separately from wall time.

**Provenance:** the JSON records the git blob hash of every `viewer/*.js` file
and of `configs/pyramid.json` (`source_files`), computed from the working tree.
Compare them with `git rev-parse <commit>:<path>`; they stay valid if commits
are squashed or rebased. These records were written before the pyramid source
was committed, so `source_uncommitted` is true. The hashes still identify the
exact source used.

In the viewer, choose Box pyramid, select Flexible and press `]` three times to
reach k = 0.0003 N/rad². The comparison panel then shows the same front-corner
openings live: the top cube in the arcs and all four cubes in the rows.
Browser results can differ from these Node.js records by a few thousandths of
a degree, within the force tolerance.

`tests/pyramid.test.js` replays the three n=2 pairs against the saved records,
with tolerances of 1e-3° for corner openings and 1e-9 J for crease energy.
