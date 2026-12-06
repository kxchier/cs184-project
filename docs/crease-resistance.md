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
