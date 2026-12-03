# Eiffel Tower

A laser-cut style Eiffel Tower standing on the centre fold of a 180° spread,
based on [this image](https://static.poprobincards.co.uk/image/eiffel-tower-3d-pop-up-card-2798-large.jpg).
The tower is upright when the book lies flat and folds down between the pages
as it closes.

The levels follow the real tower at about 1:2500 (324 m to 0.13 m; the 125 m
base becomes 0.05 m). Values are in `configs/eiffel.json`. Widths without units
are fractions of the base side s = `base_m`:

| Quantity | Key | Value |
|---|---|---|
| Base side s | `base_m` | 0.050 m |
| Front corner along the spine | `spine_offset_m` | 0.030 m |
| Glue tab width | `glue_tab_m` | 0.008 m |
| Foot width / arch half-width | `foot_width`, `arch_half_width` | 0.30, 0.20 (sum 0.5) |
| Arch top | `arch_top_m` | 0.016 m |
| First platform | `level1_m` | 0.023 m |
| Second platform: bottom, width, height | `level2_m`, `platform_width`, `platform_height_m` | 0.0465 m, 0.45, 0.012 m |
| Third platform: top, width, height | `level3_m`, `level3_width`, `level3_box_m` | 0.111 m, 0.12, 0.006 m |
| Tip: height, width | `height_m`, `top_width` | 0.130 m, 0.06 |

## Frame and kinematics

The tower uses the same frame and folding map as the
[box pyramid](pyramid.md). Let dL and dR be unit directions in the left and
right pages at 45° to the spine, and r the direction perpendicular to both:

    X(p, q, z) = O + s·(p·dL + q·dR) + z·r

This map is an isometry on every plane of constant p and every plane of
constant q. So any flat cut-out lying in one of those planes folds rigidly at
every book angle, whatever its outline: arches, tapers and windows all work.
The tower stands in the cell p, q ∈ [0, 1], with its front corner at
O = (0, `spine_offset_m`, 0) on the spine. Square cross-sections at 180° become
rhombi with angle acos((1 + cos θ)/2) as the book closes:

| Book opening | 180° | 120° | 90° | 60° | 0° |
|---|---:|---:|---:|---:|---:|
| Rhombus angle | 90° | 75.5° | 60° | 41.4° | 0° |

Every point keeps p, q, z ≥ 0, so nothing passes behind either page. At 0° the
whole tower lies flat in the mid-plane between the closed pages; its tip
reaches 0.128 m up the 0.13 m page, inside the page outline.

## Construction

All pieces are vertical at 180°:

- **Base tube.** Four walls (p = 0, 1 and q = 0, 1) from the ground to the
  first platform. Each wall has an elliptical arch cut between two legs, so the
  tube stands on four corner legs.
- **Crossing fins.** Two planes, p = ½ and q = ½, cross along the tower axis
  (an X in plan, like a slotted card). Each carries the tower silhouette from
  the top of the arch: full width through the first-platform skirt, tapering to
  the second platform, then tapering again to the third.
- **Platform boxes.** Open boxes around the fins at the second and third
  levels.
- **Spire.** Fin p alone continues from the third level to the tip.

**Joints.** Each fin edge is glued to a wall's centre line (on the base walls,
and on each platform box), where it folds onto a glue tab. The fins cross in a
frictionless slot: they turn freely about the axis, but each fin stays one flat
sheet. The two platform boxes lock the crossing angle where they sit; the
third-level box was added for that reason. Without it, the narrow upper X
twisted so easily that the solver could not settle.

**Glue to the pages.** Unlike the earlier models, the tower is glued along more
than one edge per page: the feet of all four front legs (two per page). They
still lie on just two lines, the 45° hinge lines through O. Glue anywhere else
on the pages would fight the folding, because the back of the tower lifts off
the pages as the book closes (it touches them only at 180°).

## Mesh

Each piece is a structured strip of quads, two triangles each, keyed by lattice
point so that glued joints share vertices.

- **Panels.** Constant-q pieces are panel 0, constant-p pieces panel 1, so no
  bending acts across a fold between them.
- **Sheets.** Where three or four faces meet (glued joints and the slot),
  triangles bend with the other triangle of their own sheet (`sheet` tag). This
  rule only applies to tagged meshes; the other models are unchanged.
- **Columns.** The fins use n columns per half up to the second platform, then
  n/2, n/4 and n/8 (at least one) as they narrow. Bands meet through 2:1
  transition rows. Equal columns made slivers up to about 17:1 near the tip,
  which stalled the solver.

## Viewer

Choose **Eiffel Tower · crossing fins**. The book opens to 180°, and leaving the
tower returns to 90°. Landmarks:

- **Top:** the tip
- **L3:** the third-level axis
- **P3:** a third-platform corner
- **P2F / P2B:** the second-platform front and back corners
- **BF / BB:** the base front and back corners at the first platform

**Flexible** uses the stiffer, uncalibrated D = 0.0005 N·m preset, as the
butterfly and pyramid do; with D = 0.00002 N·m the tip sags 3.5 mm at 60° and
31 mm at 180°. The tower config also sets a longer L-BFGS history (40) and an
iteration limit of 30,000; even so, the default n=4 solve takes several
seconds.

Crease springs sit on every base and platform corner, every fin glue joint and
the four glued feet, with rest angles from the 180° pose. The slot has no
spring. The comparison panel shows three openings: the base front corner, the
second-platform front corner and the fin crossing (in the arcs). See the
[tower crease results](../results/crease-resistance/eiffel-cr1/README.md).

## Tests

`npm test` runs `tests/eiffel.test.js`:

- validation
- isometric folding, upright at 180°, flat at 0°, nothing behind a page
- mesh counts, glued joints, the slot, pins, area bounds and crack-free band
  transitions
- the sheet-bending rule leaves untagged meshes unchanged
- the flexible solve and exports
- crease coverage, rest and restoring torque
- central differences
- the saved n=2 replay

## Limitations

- **Vertical walls.** The real tower's legs splay and its lattice is open; here
  the walls are vertical and solid, and the curved profile is approximated by
  straight tapers between the platforms.
- **Not the card's exact construction.** The photographed card's parts are not
  measured; this is a rigidly foldable construction in the same style.
- **No contact.** There is no contact handling, no slot friction, no crease
  plasticity and no physical calibration.
