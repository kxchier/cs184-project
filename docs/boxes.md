# Parallel-fold boxes

Three parallel-fold "open boxes," based on [this image](https://tse4.mm.bing.net/th/id/OIP.5ETM04dRaBPg18qHnY1w9gHaFj?r=0&rs=1&pid=ImgDetMain&o=7&rm=3). Each box is a
separate paper strip glued on top of the book; the pages stay whole. A strip
has two faces:

- a **top**, folded from the back (left) page at height H
- a **front**, folded from the floor (right) page at depth D

The two faces meet at a free corner fold. Past each page fold, the strip
continues as a glue tab (`glue_tab_m`, 8 mm) that lies flat on its page.

| Box | Width w (m) | Height H (m) | Depth D (m) |
|-----|-------------|--------------|-------------|
| 1 · short | 0.030 | 0.025 | 0.030 |
| 2 · tall  | 0.020 | 0.060 | 0.028 |
| 3 · wide  | 0.040 | 0.040 | 0.060 |

Values and spacing along the spine are in `configs/boxes.json`.
Box 3 has the longest top (D = 0.060 m), so it reaches furthest over the
floor page.

## Frame and kinematics

The boxes use the same frame as the V-fold and butterfly
(`spine_y_symmetric_pages_z_up`). Both pages turn symmetrically about the spine
(the y axis) with the book angle θ:

    back (left)   = (−sin θ/2, 0, cos θ/2)
    floor (right) = ( sin θ/2, 0, cos θ/2)

Each box is an ideal parallelogram linkage O–A–P–B. The page segments O→A and
O→B are two of its sides:

    A = H·back    top's page fold
    B = D·floor   front's page fold
    P = A + B     corner fold

The top A→P stays parallel to the floor page, and the front B→P stays parallel
to the back page. The corner fold therefore opens to the book angle:

- **at 90°:** the boxes are rectangular.
- **closing toward 0°:** the boxes fold up and lie flat between the closed pages.
- **opening toward 180°:** the boxes lie flat on the open spread.

A parallel fold can only be a full box at 90°.

## Flexible model

Each face is an n×n quad grid (n must be even). Tops are panel 0, fronts are
panel 1 and glue tabs are panel 2, so no bending energy acts across any fold.
The faces share the corner-fold vertices, and each face shares its page-fold
vertices with its tab. The page folds and tabs are pinned, so all three folds
are ideal hinges. The rest metrics come from the rigid configuration at the
current angle, and the solver is the same bending + StVK + gravity model.
Setting `crease_stiffness_N_rad2` adds a rotational spring on every segment
of all three folds: back, corner and floor. Each spring's rest angle is its
dihedral in the rigid 90° box. See the [box crease
results](../results/crease-resistance/boxes-cr1/README.md).

In Boxes Flexible (any resolution), press `[` or `]` to step through the same
stiffness presets as the triangle, and `0` to reset. The comparison panel
shows box 3's corner-fold opening as OFF/ON arcs, plus OFF, ON and ON − OFF
for every box. The opening is measured at the mid-span corner vertex, one mesh
row into each face, as in the saved results. The rigid value is the book
angle, and the springs prefer 90°.

The viewer runs the solver in the browser. Its ON result can differ from the
saved Node.js records by a few thousandths of a degree, within the force
tolerance. For example, at n=4 and 90°, box 3 reads 84.325° in Chrome and
84.328° in the records.

With the default material and n=4, every solve converges. Maximum sag:

| Book angle | Max sag |
|------------|---------|
| 60° | 1.3 mm |
| 90° | 2.0 mm |
| 150° | 24.8 mm |

Near flat the linkage gives little support, and without contact handling the
faces can sag into the pages.

Landmarks: O (spine origin), and for each box n: Kn (corner-fold midpoint),
Tn (top centre) and Fn (front centre). JSON/CSV exports include the corner-fold
and glue-tab vertex ids. The fields specific to the triangle (attachment
length, ridge length, crease angle, wing angle) are blank or null.

## Checks and limits

`tests/boxes.test.js` checks:

- **pages:** symmetric, opening to the book angle
- **linkage:** face lengths, and a corner fold that opens to the book angle
  (square at 90°, flat at 0° and 180°)
- **mesh:** topology, shared corner folds, no bending across folds, and
  pinned tabs that lie flat on the pages
- **landmarks:** their positions
- **solver:** rest under zero gravity, sag under gravity and exports
- **crease springs:** coverage, rest angles, restoring torque, central
  differences and the saved n=2 crease measurements

There is no contact handling. At 0° the boxes coincide with the pages and are
hidden (display only). The box sides are open, as in the reference photograph.
Material values are illustrative and uncalibrated.
