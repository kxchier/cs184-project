# Optional V-fold ridge resistance

Set `crease_stiffness_N_rad2` on the flexible solver's material object to
enable rotational springs on the welded O–C ridge. The parameter is stiffness
per reference length in J/(m·rad²), or N/rad². Missing or zero stiffness skips
the crease term.

In Triangle Flexible or Butterfly Flexible (`n=2` only for Butterfly), press `[` or `]`
to step through 0, 0.00003, 0.0001, 0.0003, and 0.001 N/rad².
Press `0` to reset. Use the arrow keys to fold by 5° or hold Shift for 1°.
The comparison reports signed tip-adjacent ridge angles for crease OFF and
ON and their difference (ON minus OFF). Here `n` denotes subdivisions per
mesh edge. Higher Butterfly resolutions do not support crease comparison,
and observed responses are specific to the tested mesh and mounting.

Each segment contributes ½ k L₀ Δφ² joules, where L₀ is its reference length
and Δφ is the shortest signed angular displacement from the rigid 90°-opening
dihedral of the same geometry. The rest angle stays fixed as the book opens.
The edge points from O to C, and the signed angle runs from the oriented
left-panel normal to the oriented right-panel normal about that edge.
The restoring torque is −k L₀ Δφ. Reference-length weighting makes the
total stiffness independent of subdivision for a uniform fold.

The solver adds the analytic position gradient before projecting out pinned
coordinates. Same-panel bending and the prescribed page attachments keep
their original definitions. A crease force can contribute to an attachment
reaction at a vertex incident to a ridge hinge. There is no spring along
either page attachment edge.

Collapsed or nonfinite hinges and configurations at the antipodal cut of
the wrapped angle are outside the differentiable objective. An invalid trial
has infinite energy and is rejected by the existing line search. An invalid
initial configuration raises an explicit error. The spring is illustrative.
The model has no physical calibration, crease plasticity, or contact response.

### Registering creases on other meshes

Use `registerCreases({reference, triangles}, declarations)` from
`viewer/flexible.js`, then assign the returned array to `mesh.creases`.
Each declaration takes an ordered `edge: [a, b]`, an optional `rest_rad`
in signed radians, and an optional `id` to label a seam. If `rest_rad`
is omitted, the spring uses `mesh.restDihedral`. Set this reference from
the intended rest pose and keep it fixed throughout the solve.

Each edge must join two oppositely wound triangles with distinct panel
IDs and four distinct vertices. The left face traverses the edge from
`b` to `a`, and the right face traverses it from `a` to `b`. The
registration validates the topology and reference geometry and derives
the four hinge indices and reference length in metres. Declare each
segment once. Keep within-panel bending off registered inter-panel
seams. Uniform subdivision preserves summed spring energy at a fixed
fold angle. It does not establish mesh-independent equilibrium.

The material's `crease_stiffness_N_rad2` controls all registered springs
independently of membrane law. Pins and page constraints still govern
which forces can move vertices. The hinges are elastic and illustrative.
The model does not represent permanent creasing or calibrated paper
response.

## Parallel-fold boxes

Box meshes apply the same spring to every segment of each box's back,
corner and floor folds. Each segment carries its own rest angle (`rest_rad`)
from the rigid 90° box, instead of the shared `restDihedral`. In Boxes
Flexible, the same `[`/`]`/`0` keys work at every resolution. The comparison
panel then shows corner-fold openings: box 3 in the arcs, and every box in the
rows below. See the
[box crease results](../results/crease-resistance/boxes-cr1/README.md) for the
gravity-on OFF/ON matrix at n = 2, 4 and 8.

## Box pyramid

Pyramid meshes apply the spring to every segment of the 16 tube folds and the
two page hinges, with per-segment `rest_rad` from the square 180° pose. Every
spring is loaded at 60°, 90° and 120°. The comparison panel shows each cube's
front-corner opening: the top cube in the arcs, all four in the rows. See the
[pyramid crease results](../results/crease-resistance/pyramid-cr1/README.md).

## Eiffel Tower

Tower meshes apply the spring to every segment of the base and platform box
corners, the fin glue joints and the four glued feet, with per-segment
`rest_rad` from the 180° pose. The slot where the fins cross has no spring.
The comparison panel shows the base corner, the second-platform corner and the
fin crossing (in the arcs). See the
[tower crease results](../results/crease-resistance/eiffel-cr1/README.md).

## Hollow fins

Fin meshes apply the spring to every segment of each fin's ridge and both glue
hinges, with per-segment `rest_rad` from the 180° pose. Every spring is loaded
at 60°, 90° and 120°. The comparison panel shows each fin's ridge opening at
mid-height: fin 5 (the tallest) in the arcs, all nine in the rows. The springs
close the ridges slightly, because the glue hinges carry most of the spring
energy. Only n = 2 meets the standard force tolerance; n = 4 is reported at a
relaxed 0.01 N/m² and flagged. See the
[fin crease results](../results/crease-resistance/fins-cr1/README.md).

## House

The house mesh is the paper of the house, roof, chimney and backdrop; the
smoke, its strip and the tab are not modelled, and the two roof halves are
separate along the side hips. Springs act on every segment of the wall and
chimney corners, eaves, front and back hips, the front walls' glue hinges, and
the backdrop's ridge and glue hinges, with per-segment `rest_rad` from the 180°
pose. The comparison panel shows the house's front-corner opening in the arcs
and five folds in the rows (both house corners, both roof hips, the backdrop
ridge). The springs open the house corners and the hips toward their 180°
rest and close the backdrop ridge slightly, as for the fins. All runs at
n = 2, 4 and 8 meet the standard force tolerance. See the
[house crease results](../results/crease-resistance/house-cr1/README.md).
