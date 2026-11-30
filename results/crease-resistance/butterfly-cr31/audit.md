# CR3.2 scientific audit

## Topology, mounting, and mechanics

The O–C seam follows the welded ridge in tail-to-tip order. Each of its n segments has one incident triangle on each wing. Left faces traverse the edge C to O, and right faces traverse it O to C. The 43.52 mm seam length was checked by summing reference edge lengths. The committed same-panel bending assembly excludes these cross-wing edges.

The hinge kernel uses the signed angle from the left to right face normal about O→C. The fixed reference dihedral is measured from the prescribed Butterfly at 90° book opening and is −121.5° at every resolution. Each spring uses half of k times its reference length times the squared wrapped angular displacement. Its restoring moment is minus k times the reference length times that displacement. Each enabled segment passed the restoring-sign check.

The prescribed root strip pins vertices with u ≤ 0.10, including the seam endpoints and subdivisions. The incident opposite vertices lie at u = 0.59/n. This leaves four free hinge vertices at n=2 and eight at n=4. At n=8 all four vertices of every stencil lie in the pinned strip, so the projected crease gradient vanishes. The outer wing still has free coordinates. No mounting constraints were changed.

## Numerical checks

The solver uses the committed force-residual threshold of 0.005 N/m² and Butterfly cap of 16,000 iterations. The original OFF runs use the production solver. The independent CR3.1 comparison against Kate's commit found exact mesh and initial-objective parity on all nine inputs and reran full OFF parity on all three n=2 cases. The in-memory extension's zero-stiffness objective matches production at the checked initial and terminal states.

At free hinge coordinates the largest central-difference errors in the preserved matrix were 1.66e-14 N for the crease probe and 1.28e-9 N for the combined objective. The step was 1e-7 m. The crease probe applies k = 0.0003 N/rad² to both terminal states for gradient checking. The actual OFF crease energy and gradient remain zero. No gradient check on free hinge coordinates is applicable at n=8.

All 18 runs have zero pin drift, finite coordinates, and positive triangle areas. Both finite page rectangles were checked with a 1e-8 m crossing tolerance. This check does not measure wing self-contact or certify physical validity.

## CR3.2 replay

The packaged script was rerun independently for n=2 at 60°, 90°, and 120°.
All six outputs exactly matched the saved numerical and status fields apart
from wall time. The 12 n=4 and n=8 records were preserved from CR3.1 and were
outside the CR3.2 replay. The convergence counts and the results table use
the complete preserved matrix. No figure was produced.

## Separate read-only review

PASS. The reviewer checked CSV and JSON agreement, complete factorial coverage,
status thresholds, pin and geometry fields, signed differences, torque signs,
the pinned n=8 result, the diagnostic Git blob, and consistency with the
results table and paper notes. No P0 or P1 findings.

Scientific rigor score **94/100**. Deductions are 3 points for the unreplayed
fine-resolution cases, 2 for unquantified equilibrium error and physical
validation, and 1 for the additional local Git object needed to reproduce
the geometry diagnostics. These are scope and reproducibility limitations.
