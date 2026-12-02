# V-fold pop-ups

A CS184/284A prototype for comparing rigid V-fold panels with flexible paper
under gravity. Both use ideal hinges. The material values are examples, not
measurements from real paper.

## Run

Requires Node.js 18+, npm, Python 3.9+, and a WebGL-enabled browser.
From the repository root:

```sh
npm ci
npm start
```

Open [localhost:8000](http://127.0.0.1:8000); stop with Ctrl+C.
Drag to orbit, scroll to zoom. Choose triangular or butterfly geometry, set an exact angle, select rigid/flexible, and
optionally show the rigid overlay. Expand material settings to change mass per
area, bending stiffness, stretching modulus, mesh resolution or gravity.
The status reports convergence or failure; JSON/CSV export the current result.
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

The [butterfly geometry notes](docs/butterfly.md) define the outline and folds.
Run `npm run butterfly-check` for [angle and mesh checks](results/butterfly.md).
The butterfly has a body support along the book spine and free, raised wings.
Its default n=2 mesh keeps the preview manageable; n=4 is also available.
Support angles are prescribed, not a calibrated model of mounting tabs.
Selecting butterfly loads a stiffer, uncalibrated paper preset (D=0.0005 N·m);
all material values remain editable.
