# House CR1 · house crease response

This package holds 18 gravity-on runs of the house, with crease springs off and
on. It follows the [Butterfly CR3.1](../butterfly-cr31/README.md),
[Boxes CR1](../boxes-cr1/README.md), [Pyramid CR1](../pyramid-cr1/README.md),
[Eiffel CR1](../eiffel-cr1/README.md) and [Fins CR1](../fins-cr1/README.md)
packages.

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

Every run uses gravity on and the house material preset:

- **Material:** mass 0.08 kg/m², bending stiffness D = 0.0005 N·m (the stiffer
  preset the pyramid, tower and fins use), stretching modulus 100 N/m, ν = 0.3
- **Solver:** default settings except the iteration limit, which
  `configs/house.json` raises to 16000 (n = 8 needs up to 9383). Every run
  meets the standard force residual of 0.005 N/m².

## What is modelled

The paper of the house, roof, chimney and backdrop, as described in
[the house notes](../../../docs/house.md):

- the four walls of the box, with the chimney's outer sides continuing the two
  right walls and its two inner sides closing the column
- the four roof faces. **The two roof halves are separate**: the front pair is
  joined along the front hip and the back pair along the back hip, but the
  pairs are not joined along the side hips. A joined roof cannot follow the
  house as it folds (it would lock the house at 180°), so this is the only
  version a crease study makes sense for.
- the backdrop behind the house, a V-fold on the spine. Its paper is a skyline
  of 17 mm × 12 mm cells covering the printed trees and bushes and kept clear
  of the band the back walls sweep through as the book closes
  (`backdrop.paper` in the config).
- glue tabs, pinned flat on the pages, under the two front walls and the two
  backdrop halves

**Not modelled:** the smoke, its strip and the tab (they are hardly folded),
the prints, and contact. The flexible model needs the chimney to be a quarter
of the house side wide (15 mm), so its corners fall on the wall grid.

## Springs

| Fold group | Folds | Segments at n | Total length |
|---|---|---:|---:|
| House corners | front, left, right (up the chimney), back | 5n | 0.196 m |
| Chimney corners | the three inner column corners | 3n | 0.108 m |
| Eaves | wall top to roof face (the right faces stop at the chimney) | 7n | 0.210 m |
| Hips | front and back | 2n | 0.104 m |
| Glue hinges | under the two front walls | 4n | 0.120 m |
| Backdrop | ridge and two glue hinges | 5n | 0.160 m |

That makes 26n segments: 52, 104 and 208 at n = 2, 4 and 8. Every segment gets
the existing reference-length-weighted rotational spring, ½ k L₀ Δφ², with its
rest angle taken from the rigid 180° pose (house corners 90°, hips 120°,
backdrop ridge 90°). Every spring is loaded at the three tested openings.

## Reproduction

Run from the repository root with Node.js 18 or later (recorded with v22.20.0):

```sh
node results/crease-resistance/house-cr1/reproduce.mjs 2 90
node results/crease-resistance/house-cr1/reproduce.mjs
node results/crease-resistance/house-cr1/reproduce.mjs --write
```

1. The first command runs one OFF/ON pair. Valid arguments are n = 2, 4 or 8,
   followed by an opening of 60, 90 or 120.
2. The second runs all 18 configurations in sequence, in about 3 minutes of
   solver time (185 s recorded).
3. The third also rewrites `measurements.json` and `measurements.csv`.

Each run prints one JSON line. The harness imports the production solver from
`viewer/`, with no in-memory patching.

**Provenance:** the JSON records the git blob hash of every `viewer/*.js` file
and of `configs/house.json` (`source_files`), computed from the working tree.
These records were written before the house source was committed, so
`source_uncommitted` is true. The hashes still identify the exact source used.

In the viewer, choose House, select Flexible and press `]` three times to reach
k = 0.0003 N/rad². The comparison panel then shows the front-corner opening in
the arcs and all five probed folds in the rows. The viewer uses n = 2 by
default; the smoke tab is hidden in flexible mode.

`tests/house.test.js` replays the three n = 2 pairs against the saved records,
with tolerances of 1e-3° for the fold openings and 1e-9 J for crease energy.
