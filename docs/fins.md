# Hollow fins

A row of hollow triangular fins standing across the spine, based on
[this image](https://i0.wp.com/www.popositionpress.com/wp-content/uploads/2024/09/1-2-square-rgb-1181px.jpg?resize=1000%2C1000&ssl=1).
Each fin is a triangle cut as an outline (a band of paper around a triangular
hole) and folded in half along its altitude. Its two half-bases are glued to
the pages in a V across the spine, so each fin is a V-fold. The fin heights
rise and fall in an arch, and the row fans out as in the reference: the first
fins lean hard back along the spine with narrow V's and long half-bases that
reach far across the pages, and the fins straighten, open wider and shorten
their bases toward the end of the row. The fins stand up when the book lies
flat (180°) and fold flat between the pages as it closes.

This is a simplified reading of the reference. The angles were judged by eye
from the photograph, not measured, and change linearly along the row, as do the
half-bases. All fins share the same outline band.

Values are in `configs/fins.json`:

| Quantity | Key | Value |
|---|---|---|
| Half-base b (glue line length), per fin | `fins[].half_base_m` | 0.080 m → 0.040 m along the row |
| Default half-base for fins that leave it out | `half_base_m` | 0.030 m |
| Glue angle φ (glue line to spine), per fin | `fins[].glue_angle_deg` | 20° → 34° along the row |
| Ridge angle γ (paper angle between half-base and ridge), per fin | `fins[].ridge_angle_deg` | 125° → 92° along the row |
| Defaults for fins that leave out φ or γ | `glue_angle_deg`, `ridge_angle_deg` | 30°, 90° |
| Outline band width | `band_m` | 0.004 m |
| Glue tab width | `glue_tab_m` | 0.006 m |
| Fins: spine position and height | `fins[].y_m`, `fins[].height_m` | 9 fins, 0.012 m apart from y = 0.012 m, 0.050–0.100 m tall |
| Default opening | `default_opening_deg` | 180° |
| Crease rest opening | `crease_rest_opening_deg` | 180° |

## Frame and kinematics

The fins use the same frame as the other models
(`spine_y_symmetric_pages_z_up`): the spine is the y axis and the pages turn
symmetrically about it with the book angle θ. Let h = θ/2.

Each fin is rooted at the spine point O = (0, `y_m`, 0). Its half-bases leave O
toward +y at φ to the spine:

    uL = (−sin φ sin h, cos φ, sin φ cos h)     (left page)
    uR = ( sin φ sin h, cos φ, sin φ cos h)     (right page)

The ridge r = (0, cos ψ, sin ψ) must make the paper angle γ with both glue
lines, r · uL = r · uR = cos γ. With c = cos φ, s = sin φ cos h and
n = √(c² + s²), the raised solution is

    ψ = atan2(s, c) + acos(cos γ / n)

It exists for every θ when φ < γ < 180° − φ. Each fin uses its own φ and γ.
A point of the flat pattern at
distance λ along the ridge and μ along a half-base maps to O + λ·r + μ·uL (or
uR). Each half is rigid, so folding is an isometry.

At 180° the ridge leans back from vertical (toward −y) by asin(−cos γ / cos φ);
for γ = 90° it stands vertical and the halves open to exactly 2φ. At 0° the
ridge lies flat at φ + γ from the spine and the halves close to 0°. With the
configured row:

| Fin | b | φ | γ | Lean at 180° | Opening between halves at 180° |
|---|---|---|---|---|---|
| 1 | 0.080 m | 20° | 125° | 37.6° | 49.4° |
| 5 (tallest) | 0.060 m | 27° | 108.5° | 20.9° | 57.2° |
| 9 | 0.040 m | 34° | 92° | 2.4° | 68.0° |

The half-base changes only the size of each half, not its angles, so it does not
change the lean or the opening. The widths are close to the limit of the
viewer's pages: at 0.090 m → 0.045 m the last fins' glue lines run past the far
end of the pages.

Since λ, μ ≥ 0, no point goes behind either page. Fins with equal angles
would be translated copies whose halves stay in parallel planes and nest like
chevrons, so they could never cross. Fins with differing angles carry no such
guarantee. For this row the tests check every pair of fins at every 5° from 5°
to 180° and find no crossings. A wider glue angle right behind a narrow one
can cross, and the test includes such a pair as a control.

## Mesh

Each half-fin is three bands: base (along the glue line), slant and ridge. Each
band is an n×n grid between an outer edge of the triangle and the matching edge
of the hole, which is the triangle shrunk about its incentre by the band width.
The bands meet along the corner diagonals and bend as one sheet there. The two
halves share the ridge vertices. Left halves are panel 0 and right halves
panel 1, so no bending acts across a ridge. A glue tab lies flat on the page
outside each V, and the hinge and tab vertices are pinned.

Folds (crease springs in the flexible model): each fin's ridge (mountain) and
both glue hinges. Rest angles come from the rigid shape at 180°.

The default mesh resolution is n = 2 (504 triangles for nine fins). The crease
comparison shows each fin's ridge opening at mid-height. The arcs show the
tallest middle fin, 5.

## Landmarks

`spine_origin` and `fin1_apex` … `fin9_apex` (labels A1–A9), the top of each ridge.
At 180° the apexes trace the arch, leaning back along the spine by the amounts above.

## Tests

`tests/fins.test.js` checks the glue lines lie in the pages and the ridge
keeps the paper angle γ for every fin. It checks the row fans out (lean and
reach across the pages fall and opening grows along the row), that the fins stay inside the book and
fold flat, and that they fit on the viewer's pages when closed. It checks no two fins
cross at any 5° step, with a crossing pair as a control. It also checks mesh counts,
welds, pins, isometric folding, rigid markers and ridge openings, flexible
convergence under gravity, exports and the crease springs.

## Limitations

The fins have zero thickness. At 0° they coincide with the pages and with each
other; the tabs of neighbouring fins overlap flat on the pages. There is no
contact handling, so the flexible model would not stop one fin from sagging
into another.

## Crease resistance

The [fin crease results](../results/crease-resistance/fins-cr1/README.md)
hold the gravity-on OFF/ON matrix at 60°, 90° and 120°. The flexible solver
converges to the standard force tolerance only at n = 2 on these thin hollow
bands. n = 4 needs a relaxed 0.01 N/m² and up to 40000 iterations, and n = 8
does not converge (see the package's audit). `configs/fins.json` raises the
iteration limit to 16000 for n = 2. In the viewer, choose n = 2 for the
flexible model; at higher resolutions it reports UNCONVERGED.
