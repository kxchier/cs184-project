# House with a smoke tab

A house pop-up after
[this reference photo](https://i.etsystatic.com/8829168/r/il/076bf8/7533748661/il_1588xN.7533748661_581t.jpg):
a brown house with a green roof in a garden of trees, bushes, potted plants and
a fence. The model adds a chimney and is the only one in the viewer with a
moving part besides the book: a tab at the front edge of the right page that,
pushed in, lifts a cloud of smoke straight up out of the chimney. The house
stands up when the book lies flat (180°) and folds flat as it closes.

This is a simplified reading of the photo. Sizes and colours were chosen by
eye. The photo has no chimney or smoke; their placement and the tab
mechanism are design choices described below.

## Shape

**The house is a closed box standing on its corner.** The photo's house faces
the viewer with a gable end. A gable roof cannot fold rigidly on a box that
squashes into a rhombus as the book closes, so the house here stands with its
**front corner on the spine** (the user's choice). Its two front walls are glued
to the pages along the 45° lines through that corner, and the back walls close
the box. Every wall is a rigid rectangle at every angle; the floor plan is a
rhombus that is square at 180°.

**The roof is a four-face pyramid.** The two front faces are hinged to the
front wall tops and meet along a hip above the front corner; the back faces
do the same above the back corner. At 180° the four faces close exactly into a
pyramid. At other angles the front and back halves part along the side hips
rather than stretch (a pyramid over a deforming rhombus cannot keep all its
edges): the two apexes are 5.5 mm apart at 150°, 19 mm at 120° and 35 mm at
90°.

**The chimney** is a square column on the right corner. Its outer sides
continue the two right walls past the eaves; its inner sides start at the eave
height inside the roof. The two right roof faces are notched around it. At
180° the notch is exactly the column's plan square.

**The garden.** The tall conifer, the round tree, bushes and a fence are printed
on a wide **backdrop** behind the house: a V-fold on the spine whose glue lines
lie on the same 45° lines as the front walls, so it is a translate of the
house's front corner and stands upright at 180°. The lawn, path, shrubs, flowers
and a pink spiky plant are printed on the pages; door, windows and two potted
plants are printed on the walls.

## The smoke tab

A paper strip runs under the right page in a sleeve:

1. from the **tab**, which sticks out of the page's front edge,
2. straight back from the edge to a **turn** (a flat fold in the strip, in the
   page plane),
3. diagonally to the front-right wall's glue line, which it meets **at right
   angles** under the middle of the chimney, through a slot,
4. then straight **up the inside of the front-right wall** into the chimney
   column. The smoke cloud is glued to its end.

Each straight run lies on one rigid panel, and the run up the wall crosses the
wall's glue fold at right angles. Folding the book turns the wall about that
fold, which does not change the length of a strip crossing it at right angles,
so the strip's length is the same at every book angle. Pushing the tab in by
t therefore lifts the cloud by exactly t along the house's vertical: straight
up at 180°, and straight up the chimney at any opening.

At rest the cloud's top sits 2 mm below the chimney top, hidden in the
chimney and the house. The full travel (43 mm, the cloud's height plus 3 mm)
lifts its bottom 1 mm clear of the chimney top.

**Pull the tab before closing the book.** As the book closes, the house's
vertical tips toward the front edge. With the tab fully pushed, the raised
cloud starts to poke past the front edge below 73° and reaches 9.2 mm past it
when the book is closed. Pushes up to 29 mm fit at every angle. The viewer
warns when this happens.

## Values

Values are in `configs/house.json`. Wall, backdrop and page coordinates are
explained in its `description`.

| Quantity | Key | Value |
|---|---|---|
| House side s (wall length) | `house.side_m` | 0.060 m |
| Wall height H | `house.wall_height_m` | 0.040 m |
| Roof height above the eaves | `house.roof_height_m` | 0.030 m (hips 0.052 m, paper angle with the eaves 54.7°) |
| Front corner on the spine | `house.y_m` | y = 0.004 m |
| Chimney width and height above the eaves | `chimney.width_m`, `chimney.height_above_eave_m` | 0.015 m (a quarter of the side, which the flexible model needs), 0.036 m |
| Smoke cloud outline (u across, v up) | `smoke.outline` | 14 mm wide, 40 mm tall |
| Strip turn, distance out from the spine | `strip.turn_a_m` | 0.080 m |
| Tab width and grip beyond the travel | `strip.tab_width_m`, `strip.grip_m` | 0.012 m, 0.012 m |
| Backdrop glue point on the spine | `backdrop.y_m` | y = 0.095 m |
| Backdrop, wall and page prints | `backdrop.left`, `backdrop.right`, `wall_decals`, `page_decals` | polygons or circles, coloured |
| Tab push (input) | `tab_push_m` | 0 to 0.043 m; the viewer sets it |
| Default opening | `default_opening_deg` | 180° |

**Fitting the book.** As the book closes, everything of height z moves 0.71z
toward the front edge (the house's vertical lies at 45° in the closed book).
The front corner at y = 0.004 m keeps the roof hip and chimney on the page
when closed; the backdrop must stand behind the back corner (y = 0.089 m at
180°) and its print must reach no further than y = 0.145 m.

**The backdrop's swept band.** As the book closes, the back walls sweep
through part of the backdrop near the spine: up to 28 mm along it, starting
3 cm up at the spine and rising to 6.4 cm up at 28 mm. The bushes and fence
there stay below the band and the trees stand outside it; the tests check this
and include a tree crown inside the band as a control.

## Mechanism and rigid model

All of it is in `viewer/house.js`.

**House.** With the pages at ±θ/2 from vertical, the glue directions are
dL = (e + aL)/√2 and dR = (e + aR)/√2, with e the spine direction and aL, aR
the page directions away from the spine. The house's vertical r is the unit
vector perpendicular to both: a V-fold with a 90° paper angle, the same
construction as the hollow fins. The box is

X = O + s(p·dL + q·dR) + z·r,  0 ≤ p, q ≤ 1, 0 ≤ z ≤ H,

so each wall (p or q fixed at 0 or 1) is a rigid s × H rectangle.

**Roof.** Each hip comes from the same V-fold construction, with the house
corner (along r) as the spine, the two walls meeting there as the pages and
the wall tops as glue lines at 90°. The paper angle β between the hip and each
eave is fixed by the 180° pyramid: cos β = (s/2)/L, with L the hip length. The
second root of that construction is taken, so the hips lean back over the
house.

**Rendering.** Every part is a set of coloured flat polygons with an isometric
map from flat coordinates to 3D. The viewer draws them with per-triangle
colours. Coplanar prints are drawn a hair (at most
0.2 mm, scaled by sin(θ/2)) in front of the paper they sit on, to keep them
from flickering. The tests check the paper geometry without those offsets.

## Viewer

Choose **House · chimney smoke tab**. The book opens to 180°. The **Smoke tab**
slider pushes the tab in (or use ↑ / ↓; hold Shift for finer steps); the
status line reports the push and the smoke's lift, which are equal. The hidden
strip is drawn as a thin line seen through the page and the wall. Landmarks: HF, front corner;
RA, front roof apex; CT, chimney top centre; S, smoke centre; TB, tab end.

**Flexible mode** solves the house's paper under gravity: house, roof,
chimney and backdrop, drawn in their plain colours without the prints. The
smoke, its strip and the tab are left out (the strip slides, which the solver
does not model), so the Smoke tab controls are hidden. `[` and `]` set the
crease stiffness; the comparison panel shows the front-corner opening in the
arcs and both house corners, both roof hips and the backdrop ridge in the rows.

## Flexible model and crease resistance

`houseTopology` in `viewer/house.js` builds the paper as welded grids on the
rigid house: walls 2n × n cells, the chimney's sides, each roof face as two
triangle grids split at its midline (the right faces without their notch
cells), and the backdrop. Glue tabs under the front walls and the backdrop are
pinned to the pages. **The roof halves are separate**: each pair of faces is
joined along its front or back hip, but the pairs are not joined along the
side hips, since a joined pyramid roof cannot follow the deforming box (it
would lock the house at 180°). The backdrop's paper is a skyline of
17 mm × 12 mm cells covering the printed trees and bushes (`backdrop.paper`),
kept clear of the band the back walls sweep. Even n only.

The [House CR1 package](../results/crease-resistance/house-cr1/README.md) runs
the standard OFF/ON matrix (n = 2, 4, 8 × 60°, 90°, 120°); every run meets the
standard force tolerance. The springs open both house corners and both roof
hips toward their 180° shape and close the backdrop ridge slightly; the glue
hinges hold most of the spring energy. The house sags at most 0.17 mm under
gravity, the backdrop's tree columns 1.2 to 2.5 mm.

## Tests

`tests/house.test.js` checks:

1. configuration validation and rejection of bad values
2. the frame: glue lines in the pages at 45°, the vertical perpendicular to
   both, square at 180°
3. the roof: a closed pyramid at 180°, hips keeping their paper angle, halves
   parting elsewhere
4. every part is an isometric copy of its flat paper at every angle and tab
   position
5. the raised smoke's overshoot below 73° (9.2 mm closed) and the 29 mm push
   that fits at every angle
6. everything inside the book, on the pages, and flat at 0°
7. no crossings between the house, backdrop and smoke at every 5° and three
   tab positions, with a crossing control
8. the strip's constant length; the cloud lifted by exactly the push along the
   vertical (straight up at 180°), hidden at rest, clear at full travel, and
   always inside the chimney column
9. the display mesh, markers and report
10. the flexible mesh: counts per fold group, welds, no bending across folds,
    pins and paper area, at n = 2, 4, 8
11. flexible mesh folding isometrically, in the book, with rhombus-angle
    corner probes and markers matching the display model
12. no crossings between the backdrop and house paper
13. zero-gravity rest, gravity sag bounds, crease rest at 180° and restoring
    torque
14. replay of the saved House CR1 n = 2 pairs

## Limitations

- **Roof halves part away from 180°** (see Shape). Only the 180° roof is a
  closed pyramid.
- **Pull the tab before closing** (see The smoke tab).
- **Idealised strip.** The strip slides without friction or buckling, and
  its turn is an ideal flat fold in a sleeve. A real push strip this long
  would need a stiff card strip or a pull tab returning it.
- **Open chimney top.** From high above, the resting cloud can be seen down
  the chimney.
- **Prints have no thickness**, and the backdrop's and walls' printed layers
  are display offsets only.
- **Flexible model scope.** It leaves out the smoke, strip, tab and prints, and
  simplifies the backdrop's paper; its response sizes are not mesh-converged
  (see House CR1).
