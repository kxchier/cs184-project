# Box pyramid

A "tumbling blocks" pyramid of cubes, based on
[this image](https://www.wanderingstamper.com/wp-content/uploads/2026/01/Sample1b-3.jpg).
Two cubes stand on the open spread, one on each page, touching at the spine.
A back cube stands behind them, and the top cube sits on the back cube, so the
back column is two cubes high. The cubes are square when the book lies
flat (180°) and fold flat between the pages as it closes.

The difference between the reference image and this implementation is that the reference glues
the entire faces of the left and right cubes onto the book pages, leaving the sides of the cubes open.
By contrast, this implementation reverses the orientation of the open sides so that the tops of the 
cubes are open instead; this is to align with the standard of only gluing one edge of each side of the pop-up to the 
book pages, as with the v-fold and the butterfly. The pyramid still rests flat on the book 
when the book is fully opened, as intended.

Values are in `configs/pyramid.json`:

| Quantity | Key | Value |
|---|---|---|
| Cube side s | `side_m` | 0.030 m |
| Cube height H | `height_m` | 0.030 m |
| Hinge start along the spine | `spine_offset_m` | 0.015 m |
| Glue tab width | `glue_tab_m` | 0.008 m |
| Default opening | `default_opening_deg` | 180° |
| Crease rest opening | `crease_rest_opening_deg` | 180° |

## Frame and kinematics

The pyramid uses the same frame as the other models
(`spine_y_symmetric_pages_z_up`): the spine is the y axis and the pages turn
symmetrically about it with the book angle θ. Let h = θ/2.

Each lower cube's outer front face is glued to its page along a hinge at 45° to
the spine, running back from the spine point O = (0, `spine_offset_m`, 0):

    dL = (−sin h, 1, cos h) / √2     (left page)
    dR = ( sin h, 1, cos h) / √2     (right page)

Every tube fold stays parallel to

    r = (0, −cos h, 1) / √(1 + cos² h)

which is perpendicular to both hinges, so every face stays a rectangle. With
the hinges fixed, the rigid model is the affine map

    X(p, q, z) = O + s·(p·dL + q·dR) + z·r

with lattice cells, in units of s:

| Cube | p | q | z |
|---|---|---|---|
| 1 · left | [1, 2] | [0, 1] | [0, H] |
| 2 · right | [0, 1] | [1, 2] | [0, H] |
| 3 · top | [1, 2] | [1, 2] | [H, 2H] |
| 4 · back | [1, 2] | [1, 2] | [0, H] |

Each tube cross-section is a rhombus with angle acos(dL · dR) =
acos((1 + cos θ)/2):

| Book opening | 180° | 120° | 90° | 60° | 0° |
|---|---:|---:|---:|---:|---:|
| Rhombus angle | 90° | 75.5° | 60° | 41.4° | 0° |

Every point keeps p, q, z ≥ 0, so nothing passes behind either page. At 180°
r is vertical and the cubes are upright and square, as in the photograph.

## Construction

- **Open tubes.** Each cube is four walls with vertical folds. Cube tops are
  omitted: a rhombic shear cannot keep a rigid square top, so a real card
  either bends or omits them.
- **Shared walls.** The back cube's two front walls are the lower cubes'
  back-inner walls, meshed once. Its top rim is glued to the top cube's bottom
  rim, so the back column bends as one sheet: the same as a top cube of double
  height.
- **Glued lower edge.** The two lower cubes are glued along the vertical edge
  where they meet, above lattice point (1, 1). Without it, the structure flops
  by centimetres in the flexible model.
- **Free back cube.** The back cube's bottom lies on the spread only at 180°.
  As the book closes it lifts off, so it cannot be glued to the pages; it
  hangs from the lower cubes and carries the top cube.
- **Page hinges.** Only the two outer front faces are hinged to the pages. Each
  has a glue tab that lies flat on its page, and both are pinned.

## Viewer

Choose **Box pyramid · tumbling blocks**. The book opens to 180°, and leaving
the pyramid returns to 90°. Landmarks: Fn and Bn are cube n's front and back
corner folds at mid-height (1 left, 2 right, 3 top, 4 back).

**Flexible** uses a stiffer, uncalibrated preset, D = 0.0005 N·m (the butterfly
value). The two-hinge support is soft with the box preset: the top cube sags
2.6 mm at 60° and 26 mm at 180° with D = 0.00002 N·m. All material values
remain editable.

Crease springs sit on every tube fold and both page hinges, with rest angles
from the square 180° pose. The `[`/`]`/`0` keys work at every resolution. The
comparison panel shows each cube's front-corner opening: the top cube in the
arcs and all four in the rows. See the
[pyramid crease results](../results/crease-resistance/pyramid-cr1/README.md).

## Tests

`npm test` runs `tests/pyramid.test.js`: validation, the frame, the rigid
linkage, mesh topology, markers, the flexible solve, crease coverage, central
differences and the saved n=2 replay.

## Limitations

No contact between cubes or with the pages (the rigid linkage keeps them
apart, but the flexible solver does not enforce it), no crease plasticity, and
no physical calibration. The cube proportions are read from the photograph, not
measured.
