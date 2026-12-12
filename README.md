# V-fold pop-ups

A CS184/284A prototype for comparing rigid V-fold panels with flexible sheets
under gravity, with optional elastic crease resistance. The [material presets](docs/latex-experiment.md) use published
paper and latex data. Calibration and validation with our own samples are pending.

## Run

Requires Node.js 18+, npm, Python 3.9+, and a WebGL-enabled browser.
From the repository root:

```sh
npm ci
npm start
```

Open [localhost:8000](http://127.0.0.1:8000); stop with Ctrl+C.
Drag to orbit, scroll to zoom. Choose triangular, butterfly, parallel-fold box, box pyramid, Eiffel Tower, hollow fins, flapping bird or house geometry, set an exact angle, select rigid/flexible, and
optionally show the rigid overlay. Expand material settings to change mass per
area, bending stiffness, stretching modulus, mesh resolution or gravity.
The status reports convergence or failure; JSON/CSV export the current result.
Use the left and right arrow keys to fold by 5° or hold Shift for 1°.
For the house, the Smoke tab slider (or the up and down arrow keys) pushes the tab in.
For Triangle Flexible, Butterfly Flexible (`n=2` only for Butterfly), Boxes Flexible, Box pyramid Flexible, Eiffel Tower Flexible, Hollow fins Flexible or House Flexible,
use `[` and `]` to change crease stiffness and `0` to reset it. The comparison shows the
signed tip-adjacent ridge angles (corner-fold openings for Boxes, the pyramid and the tower; ridge openings for the fins; corner, hip and ridge openings for the house) with the
crease OFF and ON, plus ON minus OFF.
Here `n` is the number of subdivisions per mesh edge. Higher Butterfly
resolutions do not support the crease comparison.
See the [crease resistance notes](docs/crease-resistance.md) for presets and limitations.
Measurements and model notes are expandable. Styling uses local Velvelyne;
[font credits](viewer/fonts/README.md).

## Checks & experiments

```sh
npm test
npm run experiment
```

Tests compare the Python and JavaScript rigid models and check the flexible
solver, fixed attachments, shared ridge, zero gravity, stiffness changes,
mesh refinement, and exports. The batch runs 60°, 90°, 120°, 150°
with two stiffnesses and two resolutions; see [results table](results/milestone.md)
and generated JSON/CSV in `results/`. The soft 150° result changes a lot with mesh resolution.
These are numerical checks, not physical validation.
Run `npm run investigate` for the [soft 150° follow-up](results/soft-150-investigation.md):
finer meshes, tighter tolerances, different starts, and page-crossing checks.

## Rigid landmark exports

```sh
python3 -m vfold configs/baseline.json --angles 60 90 120 150 --output /tmp/rigid.json --csv /tmp/rigid.csv
```

Geometry: [baseline config](configs/baseline.json). All coordinates are metres,
+z is up. See [rigid conventions](docs/model.md), [flexible model & solver](docs/flexible-model.md)
and [research protocol](docs/research.md).

**Still to do:** measure material properties separately and test on new physical prototypes.
Flexible panels use frictionless contact against the page planes. Panel self-contact remains unchecked.
Crease plasticity and motion fitting are outside the model.

The [butterfly geometry notes](docs/butterfly.md) define the outline and folds.
Run `npm run butterfly-check` for [angle and mesh checks](results/butterfly.md).
The butterfly has a body support along the book spine and free, raised wings.
Its default n=2 mesh keeps the preview manageable; n=4 is also available.
Support angles are prescribed, not a calibrated model of mounting tabs.
The geometry defaults are printer paper for the triangle and the original
body-supported material configuration for the butterfly. Material values remain editable.

For the latex thickness sweep, choose a latex-like material in the viewer or
run `npm run material-check`. See the [setup and results](docs/latex-experiment.md).

Choose **Kite · slider and lever** to try a [layered pop-up linkage](docs/linkage.md)
driven by either the book opening or a manual pull tab.

The [parallel-fold box notes](docs/boxes.md) describe three boxes with different
widths and heights. Each box is a separate strip glued on top of the whole pages.
The boxes are rectangular at 90° and fold flat as the book closes or lies flat.

The [box pyramid notes](docs/pyramid.md) describe four stacked cubes hinged to the
pages at 45° to the spine. The cubes are square at 180° and fold into rhombi as
the book closes. Selecting it opens the book to 180° and loads the stiffer
D=0.0005 N·m preset.

The [Eiffel Tower notes](docs/eiffel.md) describe a tower of arched legs, crossing
tapered fins and platform boxes on the same 45° folding map. Its front feet are
glued along both hinge lines. It stands upright at 180° and folds flat between
the pages.

The [hollow fin notes](docs/fins.md) describe nine hollow triangles in a row
along the spine, each folded in half along its altitude and glued in a V across
the spine. Their heights rise and fall in an arch, and the row fans out from
leaning, narrow fins with long bases to upright, wider ones with short bases. They stand up at 180°
and fold flat as the book closes. Selecting it opens the book to 180° and loads
the stiffer D=0.0005 N·m preset.

The [flapping bird notes](docs/bird.md) describe a full-size bird on one strip
glued across both pages, after the photos in `references/bird`. An X-square
creased on its diagonals folds like a waterbomb: opening the book sweeps the
wings out toward the head, and closing it tucks them inside. The viewer keeps the bottom page flat and turns only
the top page. The bird is rigid-only; selecting it opens the book to 150°.

The [house notes](docs/house.md) describe a closed box house with a pyramid roof
and a chimney, standing with its front corner on the spine, after a reference
photo, with trees, bushes and a fence on a backdrop behind it. It is the only
model with a moving part: a tab at the right page's front edge pushes a hidden
strip that lifts the smoke straight up out of the chimney. It stands up at
180° and folds flat. Flexible mode solves its paper (house, roof, chimney and
backdrop) without the smoke and tab; selecting it opens the book to 180° and
loads the stiffer D=0.0005 N·m preset.
