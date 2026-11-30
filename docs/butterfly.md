# Raised butterfly wings

The butterfly is supported along the book spine, with free wings above the
pages. It uses the same bending, stretching and gravity model as before.
The original triangular V-fold is unchanged.

## What holds the wings up

Only the central crease and a narrow strip beside it are fixed. There are no
page-edge attachments on the butterfly. The rest of each wing, including its
outer boundary and lower tip, can move in the flexible solve.

The preset uses a simple body-support fixture instead of simulating mounting
tabs. The body lies on O–C along the spine. The support strip is u ≤ 0.10,
about 6.6 mm wide per wing with the current dimensions. Its positions set the
wing angle using:

    wing opening angle = 0.65 × book opening angle

At a flat 180° book opening, the wings therefore open to 117°, staying raised
above the pages. This is a prescribed mounting condition, not an elastic crease
law or a prediction of how real tabs would behave. The narrow strip fixes the
root orientation; the free parts still bend under gravity. There is no bending
energy across the central crease.

`configs/butterfly.json` records the support width, angle ratio, geometry
crease angle, default mesh resolution and solver settings. The triangle keeps
its original page attachments, raised ridge, and 30° geometry angle. These are
different assemblies, not an identical-geometry material comparison.

## Outline and mesh

The outline has broad upper wings, rounded lower lobes and a notch between them.
Its 28 boundary points are listed in `viewer/butterfly.js` and included in
exports. They use the basis:

    x = (1−u−v)O + uL/R + vC

Here L/R in the basis set the length scale and wing plane; they are no longer
glued page points. The outline can extend outside the original triangle.
The lower and upper tip markers follow the points defined with the outline.
IL/IR remain at (1/3,1/3). FL/FR are halfway along each complete free boundary
in rest arc length.

Ear clipping and interior edge flips give 26 base triangles per wing. Each is
subdivided into n² triangles, sharing vertex IDs across interior edges and the
body crease. The default n=2 preview has 159 vertices and 208 triangles; n=4 has
525 vertices and 832 triangles. The default mesh converges at 60°, 90°, 120°
and 150°. The finer mesh can reach the solver’s iteration limit.

The solver allows 16000 iterations at the same 0.005 N/m² force tolerance.
The butterfly preset uses D=0.0005 N·m, versus 0.00002 N·m for the triangular
baseline, with the same mass per area and stretching modulus. This stiffer,
uncalibrated preset keeps the larger free wings raised. Selecting a geometry
loads its material defaults; all values remain editable. The old soft setting
lets the wings sag through the pages despite force convergence. Its runs are
saved in `results/butterfly-soft-body-support.json`. No value was fitted to
the reference photograph. JSON/CSV record the mounting,
support settings, book and wing angles, reference/deformed markers, mesh and
convergence. The original Python CLI still exports the triangular rigid baseline.

## Checks and limits

Run `npm test` and `npm run butterfly-check`. The tests check connected topology,
a body crease fixed to the spine, free tips lifted above the pages, unchanged
rest lengths across angles, zero gravity, fixed support positions, and exports.
See [results](../results/butterfly.md) for the angle and resolution checks.

There is still no contact response or full self-intersection check. Flexible
wings can sag through pages at soft settings. At 0° the ideal wings coincide.
This is a simplified mounting model, not a reconstruction of the photographed
craft butterfly or a validation against real paper.

The viewer gives the pages a 1 mm outward backing for depth occlusion. Labels
and the rigid overlay respect page visibility. At 0° (within 0.001°), the
butterfly graphics are hidden inside the closed book, while measurements and
exports remain available. This display rule does not add contact forces or
validate a deformed closed shape. The mirrored outline follows the reference sketch, with rounded forewing tips,
a narrow notch and full lower lobes. The butterfly is compressed by 20% along the spine to leave more room
on the page. Its body crease is 43.5 mm long.
