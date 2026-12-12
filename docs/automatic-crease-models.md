# Registering a flexible pop-up model

Register the model with `registerFlexibleModel(id, definition)` before loading
the viewer entry point. Use a stable model ID, a display label, its configuration
(including `material_defaults` when needed), a fixed `restOpening` in degrees,
and a `topology(config, opening, resolution)` function. The viewer adds a
selector entry for registered models. Command-line callers can use the same
registration and call `buildMesh` with the model ID.

The topology function returns positions in metres, consistently wound
`{ids, panel}` triangles, and exact pinned vertex IDs. Keep vertex IDs and
topology stable across openings, including the rest pose. Optional
`attachment_edges` identify pinned attachment paths for reporting. Markers
can be provided as named weighted samples. The shared solver assumes the
standard symmetric book page frame and uses the existing material model
and frictionless page constraints.

Declare `physicalFolds` as an array of entries:

```js
{ edge: [from, to], id: 'base-fold-1', seam: 'base',
  rest_rad: 0, stiffness_scale: 1 }
```

Only `edge` is required. Consistent winding supplies the left face
(traverses `to → from`) and right face (traverses `from → to`). The two
incident faces must belong to distinct panels. Omit `rest_rad` to use the
signed dihedral measured with the same stencil at the fixed rest opening.
The default scale is 1. A zero scale disables that spring. The global
coefficient has units N/rad², so multiplying by reference length and
dimensionless scale yields N·m/rad² for a segment. Shared seam labels
can identify several segments.

For a documented junction with several incident faces, declare the specific
oriented pair as `facePair: [leftFace, rightFace]`, using each triangle's
`face` label. Each label must identify exactly one incident triangle.
Every other ambiguous or nonmanifold declaration fails. Mere adjacency,
a panel boundary, or an apparent fold angle never activates a spring.
Welded glue areas and triangulation diagonals must be left undeclared.
The existing Box and lattice adapters explicitly preserve their published
face orientations and rest poses.

Crease controls are available in Flexible mode when the mesh has an enabled
crease declaration. The common OFF/ON pipeline runs the existing solver
with two stiffness settings. JSON includes per-segment stiffness, orientation,
length, rest angle, and signed measured angle when available. CSV includes
the same records in the appended `creases_json` column. The viewer also
exports completed OFF and ON values and their wrapped signed difference.
A failed equilibrium does not publish a numerical crease comparison.

The original Butterfly is still restricted to its validated n=2 mounting
configuration. Bird remains rigid-only. Boy and Kite retains its separate
strip and linkage mechanics. House hinges apply to the flexible paper
panels; the smoke strip and pull tab remain part of the rigid mechanism.
