# Butterfly geometry checks

Archived soft-material run (D=0.00002 N·m), before the stiffer butterfly preset and final upper-wing widening.
Its JSON/CSV snapshots record the actual settings. `npm run butterfly-check`
now generates the current preset, not this archived table.


Run `npm run butterfly-check`. Uses the default material values. The butterfly preset uses narrow body supports, a wing/book angle ratio of 0.65, a 55° geometry angle and a 16000-iteration limit; the triangular baseline keeps 30° and 6000 iterations. Both use the same force tolerance. These are uncalibrated numerical tests.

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
| butterfly | 2 | 60° | 99 | 128 | yes | 3.21e-3 | 97.395 | yes | 8 |
| butterfly | 2 | 90° | 99 | 128 | yes | 4.54e-3 | 96.656 | yes | 12 |
| butterfly | 2 | 120° | 99 | 128 | yes | 4.19e-3 | 94.508 | yes | 24 |
| butterfly | 2 | 150° | 99 | 128 | yes | 4.30e-3 | 91.341 | yes | 24 |
| butterfly | 4 | 60° | 325 | 512 | yes | 4.94e-3 | 57.435 | yes | 18 |
| butterfly | 4 | 90° | 325 | 512 | yes | 3.61e-3 | 62.913 | yes | 22 |
| butterfly | 4 | 120° | 325 | 512 | yes | 4.14e-3 | 64.924 | yes | 24 |
| butterfly | 4 | 150° | 325 | 512 | yes | 4.84e-3 | 64.927 | yes | 24 |

The butterfly has 16 base triangles per wing, each subdivided into n² triangles. Its preview defaults to n=2. Only the narrow body support and crease are fixed; former page-edge attachments are removed. The support sets a wing angle equal to 0.65 times the book angle. This models a mounting fixture, not elastic crease resistance. Interpret only converged rows as settled numerical shapes.

The page-crossing diagnostic checks triangles straddling their own page plane, with intersections inside the finite page rectangle (0.1 µm sign tolerance). It misses coplanar overlaps, other-page intersections, and a wing lying wholly below its page. Contact and full self-intersection handling remain unsupported. At 0° the wings coincide. No physical validation is claimed.
