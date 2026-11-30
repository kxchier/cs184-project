# CR3.1 Butterfly crease response

This package preserves the 18 gravity-on runs of the body-supported Butterfly. [Results](results.md), [audit](audit.md), and [paper notes](paper-notes.md) explain what the comparisons establish.

[JSON](measurements.json) stores the full run configuration and original full-precision measurements. [CSV](measurements.csv) contains the same 18 numerical records with units in the column names. The original temporary harness was available. It wrote no standalone data file. The saved records come directly from the original JSON lines emitted to tool stdout.

## Reproduction

Run from the crease worktree with Node.js (tested with v24.22.3) and Git. The harness reads committed objects `33b4e18cdc01c32348afcd85ba7c708436ff217c` and `e9aecb30d31a2c4ecda8075d3687141ad47fd5eb` from the local object database. It writes JSON Lines to stdout and creates no files. The second commit supplies only the read-only finite-page diagnostic. A clone containing only the crease branch may lack this second object. Both objects must be present locally for reproduction.

```sh
node results/crease-resistance/butterfly-cr31/reproduce.mjs 2 60
node results/crease-resistance/butterfly-cr31/reproduce.mjs
```

The first command runs one OFF/ON pair. Valid pair arguments are subdivisions 2, 4, or 8 followed by opening 60, 90, or 120 degrees. The second command runs all 18 configurations sequentially and can take several minutes. Wall time will vary. The original records were obtained with concurrent pairs. Compare numerical fields and status separately from wall time. In rows with no free hinge vertices, the finite-difference error fields are zero placeholders because there are no free hinge coordinates to perturb.

To activate the existing spring in this research run, the harness substitutes one dispatch line in an in-memory copy of the committed solver. Mesh construction, support constraints, original OFF solver path, energy and gradient kernels, and optimizer settings come from the committed source.
