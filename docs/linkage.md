# Kite linkage

Choose **Kite · slider and lever** in the viewer. Open the book to move the
strip, or choose **Pull tab by hand** to pin the book flat and move the same
slider with the drive strip detached. Toggle **Show strips and joints** to
see the kite and its flyer without the linkage. **Trace the kite’s path** shows the centre’s path in
the book’s world frame as the opening angle changes.

## Motion

A 75 mm strip joins a pin on the left page to a slider on the right page.
A 42 mm pushrod joins the slider to a pin 23 mm from a fixed pivot. The kite
sits 50 mm from that pivot on the same lever. The slider moves toward the
spine as the pages open, so the pushrod turns the lever and raises the kite
relative to the right page. The slider travels 36 mm across the full sweep.
At 90° it has travelled 20.2 mm and turned the lever 68.0° relative to the page.

## Geometry

The two pages rotate symmetrically about the world y-axis. The linkage is in a
plane at y = 60 mm. Write θ for the full book angle, a = 18 mm for the left
page anchor radius, and L = 75 mm for the drive strip length. In right-page
coordinates, the anchor is at (a cos θ, a sin θ). The positive intersection
of its radius-L circle with the slider track puts the slider at

`q = a cos θ + sqrt(L² − a² sin² θ)`.

The rocker pivot is 28 mm from the spine. If d = q − 28 mm, r = 23 mm, and
s = 42 mm, the raised branch solves
`cos φ = (d² + r² − s²)/(2dr)` for lever angle φ. The closed position is a
collinear configuration. The model follows the raised branch as the book
opens. Manual mode prescribes q directly with the pages held at 180°.

This is rigid kinematics with ideal pins and a prismatic slider joint. The
preview draws strips in adjacent visual layers. The boy is mounted on a
folded triangular brace. A stiff folded strip extends the rocker axis to his
feet, where a page-mounted hinge holds the shared axis in place. The rocker
and brace turn together. The model treats the axle and brace as rigid and
omits the boy’s weight and tension in the kite string. Finite strip thickness,
collisions between parts, friction, bending, and how a physical assembly
chooses its opening branch are outside the model. The folded scene is
concealed in the viewer at 0°. Exports give the drive mode, dimensions,
slider travel, lever angle, and world positions in SI units.

For background on using slider and pivot joints in layered paper mechanisms,
see [Winder, Magleby, and Howell, 2009](https://doi.org/10.1115/1.3046128).

## Push strip experiment

Choose tissue, printer paper, cardstock, or 0.30 mm latex under **Push strip**. Both
actuation modes keep the same slider position when you change materials.
Only the 42 mm push strip is flexible. The lever has a separate return
spring with a rest angle of 0° and stiffness of 0.25 mN·m/rad. That spring
is an illustrative fixture load held fixed across the paper presets.

We approximate the strip with two equal straight segments, pinned at the
ends, and a rotational spring at the midpoint chosen to match Euler
buckling at onset. The midpoint spring represents distributed flexure.
The strip is 6 mm wide. From the [sheet estimates](latex-experiment.md), the
strip has bending rigidity EI ≈ Dw and axial stiffness kₐ = Y₂D w/L, where
D is sheet bending stiffness, Y₂D is the sheet stretching modulus, w is
strip width, and L is its relaxed length. This conversion treats the paper
as direction-independent.

For endpoint distance c and centreline length ℓ, each segment tilts by
β = acos(c/ℓ). The energy is

`U = ½ kₐ(ℓ − L)² + ½ K(2β)² + ½ kᵣ φ²`.

We set K = π²EI/(4L). For small β, the end shortening is Lβ²/2, so the
initial buckling load is 4K/L = π²EI/L². [Pin-ended Euler buckling](https://ocw.mit.edu/courses/2-002-mechanics-and-materials-ii-spring-2004/bc25a56b5a91ad29ca5c7419616686f7_lec2.pdf#page=12)
[Layered paper mechanisms and pseudo-rigid-body models](https://doi.org/10.1115/1.3046128)

The solver minimizes the energy over centreline length for each trial lever
angle, then samples 48 intervals between flat and the rigid-reference angle
and refines around the lowest sample. The strip bows toward the book
interior on a single planar branch. Tests check the link lengths,
fixed slider position across materials, and page clearance of the joint
and midpoint centreline. JSON and CSV include the strip properties, bow,
critical load, and midpoint position.

At 90° the presets give these simulated results at the same 20.2 mm slider
travel. Height is measured perpendicular to the right page.

| Push strip | Midpoint bow | Kite height | Lever rotation |
|---|---:|---:|---:|
| Tissue paper | 17.9 mm | 0.0 mm | 0.0° |
| Printer paper | 11.2 mm | 39.3 mm | 51.8° |
| Cardstock | 0.0 mm | 46.4 mm | 68.0° |
| Latex · 0.30 mm | 17.9 mm | 0.0 mm | 0.0° |

The latex option uses the same reduced beam model with the [latex sheet
estimates](latex-experiment.md#latex). Its simulated axial strain at 90°
is about 0.0035% in compression, so this comparison uses the small-strain
axial stiffness. The large bow is a change in shape. This strip model has
no finite-strain rubber law.

These values depend on the selected return spring. Large bends are qualitative
because the two-segment approximation matches buckling onset and simplifies
the post-buckling shape. Strip weight, tearing, plastic creasing, joint
friction, and contact between parts are outside this experiment. Physical
validation would compare lift and strip bow at matched slider positions.
