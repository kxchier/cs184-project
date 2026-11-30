# Butterfly crease-response results

All runs used Kate's body-supported Butterfly at 60°, 90°, and 120° book openings with gravity on. Each OFF/ON pair differs only in crease stiffness, from 0 to 0.0003 N/rad². See the [full configuration and measurements](measurements.json).

| Subdivisions | Opening | Both run statuses | Residual OFF / ON (N/m²) | Tip dihedral OFF / ON (°) | ON − OFF (°) | Maximum free-vertex difference (mm) |
|---:|---:|---|---:|---:|---:|---:|
| 2 | 60° | Converged | 0.0047292 / 0.0049802 | -139.45269 / -139.33816 | 0.11453 | 0.061371 |
| 2 | 90° | Converged | 0.0029759 / 0.0046018 | -119.24543 / -119.25955 | -0.01413 | 0.007488 |
| 2 | 120° | Converged | 0.0037181 / 0.0049802 | -99.11405 / -99.25581 | -0.14177 | 0.075592 |
| 4 | 60° | Iteration limit | 43.927 / 42.438 | -140.04473 / -139.92739 | 0.11734 | 0.074022 |
| 4 | 90° | Iteration limit | 63.664 / 216.39 | -120.09007 / -120.06184 | 0.02824 | 0.079109 |
| 4 | 120° | Iteration limit | 394.51 / 138.54 | -100.18631 / -100.25005 | -0.06374 | 0.128701 |
| 8 | 60° | Iteration limit | 511.60 / 511.60 | -141.00000 / -141.00000 | 0.00000 | 0.000000 |
| 8 | 90° | Iteration limit | 1022.6 / 1022.6 | -121.50000 / -121.50000 | 0.00000 | 0.000000 |
| 8 | 120° | Iteration limit | 1644.5 / 1644.5 | -102.00000 / -102.00000 | 0.00000 | 0.000000 |

At n=2, all six runs met the 0.005 N/m² force-residual threshold. Enabling the spring moved the measured tip-adjacent angle toward the fixed −121.5° rest dihedral in each pair. The maximum free-vertex differences ranged from 0.007488 to 0.075592 mm. These differences measure spatial motion between paired solutions, whereas the signed angles measure local rotation at the tip-adjacent hinge.

At n=4, all six runs reached the 16,000-iteration limit with residuals well above the threshold. Their entries show terminal iterates. At n=8 all six runs also reached the limit. OFF and ON had identical terminal vertex coordinates there. The pinned strip contains every hinge vertex at n=8, so the spring supplies no force in the free coordinates. Positive crease energy at 60° and 120° reflects deformation relative to the preferred angle at the prescribed seam. No converged n=8 equilibrium was obtained.

Every run had zero pin drift. Finite positions and strictly positive triangle areas were verified. The finite-page diagnostic detected zero penetration and zero transverse crossing pairs. It does not establish absence of wing-to-wing self-contact, coplanar contact, or physically valid motion across the full opening range.
