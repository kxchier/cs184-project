# Butterfly geometry checks

Run `npm run butterfly-check`. Uses each geometry’s illustrative material preset: D=0.00002 N·m for triangles and D=0.0005 N·m for the free-wing butterfly. These are different assemblies and materials. The butterfly preset uses narrow body supports, a wing/book angle ratio of 0.65, a shorter body crease and a 16000-iteration limit; the triangular baseline keeps 30° and 6000 iterations. Both use the same force tolerance. These are uncalibrated numerical tests.

| Geometry | n | Angle | Vertices | Triangles | Converged | Residual (N/m²) | Max displacement (mm) | Fixed positions exact | Triangles crossing own page |
|---|---|---|---|---|---|---|---|---|---|
| triangle | 4 | 60° | 25 | 32 | yes | 4.90e-3 | 0.194 | yes | 0 |
| triangle | 4 | 90° | 25 | 32 | yes | 3.96e-3 | 0.336 | yes | 0 |
| triangle | 4 | 120° | 25 | 32 | yes | 2.80e-3 | 0.520 | yes | 0 |
| triangle | 4 | 150° | 25 | 32 | yes | 4.90e-3 | 0.815 | yes | 0 |
| triangle | 8 | 60° | 81 | 128 | yes | 4.69e-3 | 0.187 | yes | 0 |
| triangle | 8 | 90° | 81 | 128 | yes | 4.09e-3 | 0.324 | yes | 0 |
| triangle | 8 | 120° | 81 | 128 | yes | 4.89e-3 | 0.504 | yes | 0 |
| triangle | 8 | 150° | 81 | 128 | yes | 4.18e-3 | 0.795 | yes | 0 |
| butterfly | 2 | 60° | 159 | 208 | yes | 4.16e-3 | 2.192 | yes | 0 |
| butterfly | 2 | 90° | 159 | 208 | yes | 4.36e-3 | 3.189 | yes | 0 |
| butterfly | 2 | 120° | 159 | 208 | yes | 4.57e-3 | 4.078 | yes | 0 |
| butterfly | 2 | 150° | 159 | 208 | yes | 4.96e-3 | 4.831 | yes | 0 |
| butterfly | 4 | 60° | 525 | 832 | NO: iteration_limit | 6.95e+1 | 1.433 | yes | 0 |
| butterfly | 4 | 90° | 525 | 832 | NO: iteration_limit | 3.30e+1 | 2.179 | yes | 0 |
| butterfly | 4 | 120° | 525 | 832 | NO: iteration_limit | 1.26e+2 | 2.706 | yes | 0 |
| butterfly | 4 | 150° | 525 | 832 | NO: iteration_limit | 6.16e+2 | 3.278 | yes | 0 |

The butterfly has 26 base triangles per wing, each subdivided into n² triangles. Its preview defaults to n=2. Only the narrow body support and crease are fixed; former page-edge attachments are removed. The support sets a wing angle equal to 0.65 times the book angle. This models a mounting fixture, not elastic crease resistance. Interpret only converged rows as settled numerical shapes. Differences between the n=2 and n=4 rows still require mesh-refinement work; force convergence alone is not mesh convergence. This is an uncalibrated preview.

The page-crossing diagnostic checks triangles straddling their own page plane, with intersections inside the finite page rectangle (0.1 µm sign tolerance). It misses coplanar overlaps, other-page intersections, and a wing lying wholly below its page. Contact and full self-intersection handling remain unsupported. At 0° the wings coincide. No physical validation is claimed.
