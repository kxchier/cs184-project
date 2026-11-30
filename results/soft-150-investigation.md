# Investigating the soft 150° result

Run `npm run investigate`. This keeps the existing material model and viewer unchanged. Full settings, positions, energies and diagnostics are in [the JSON](soft-150-investigation.json).

We repeated the original case (D = 0.000002 N·m, mass per area = 0.08 kg/m²) at six resolutions, using both the original force tolerance (0.005 N/m²) and a 100× tighter one (0.00005 N/m²). Tight runs allow 30,000 iterations, except n=24, capped at 4,000 to bound computation time. That case is reported as unconverged at the tighter tolerance. All other material settings stay the same.

## Mesh and stopping tolerance

| n | RMS displacement, default (mm) | RMS displacement, tight (mm) | Tight residual (N/m²) | Tight converged | Ridge height, tight (mm) | Triangles crossing own page, tight |
|---|---|---|---|---|---|---|
| 4 | 7.4893 | 7.4873 | 4.45e-5 | yes | 15.7861 | 4 |
| 6 | 12.6512 | 12.6512 | 4.66e-5 | yes | 0.4901 | 18 |
| 8 | 12.5847 | 12.5847 | 4.98e-5 | yes | 0.4667 | 26 |
| 12 | 12.5382 | 12.5382 | 4.15e-5 | yes | 0.4472 | 38 |
| 16 | 12.5223 | 12.5223 | 4.62e-5 | yes | 0.4401 | 50 |
| 24 | 12.5112 | 12.5112 | 3.44e-4 | NO (iteration_limit) | 0.4351 | 74 |

## Different starting shapes

For cross-starts, we interpolate the other mesh’s settled positions onto the target mesh and restore the exact page attachments. The original rest areas, lengths, and bending operators stay unchanged. Perturbations add deterministic displacements of up to 0.1 mm per free coordinate.

| n | Start | RMS displacement (mm) | Total energy (µJ) | Ridge height (mm) | Converged |
|---|---|---|---|---|---|
| 4 | tight | 7.487 | 34.049 | 15.786 | yes |
| 8 | tight | 12.585 | 9.774 | 0.467 | yes |
| 4 | from_n8 | 12.843 | 9.819 | 0.535 | yes |
| 8 | from_n4 | 12.585 | 9.774 | 0.467 | yes |
| 4 | perturb_-1 | 7.487 | 34.049 | 15.786 | yes |
| 4 | perturb_1 | 7.487 | 34.049 | 15.786 | yes |
| 8 | perturb_-1 | 12.585 | 9.774 | 0.467 | yes |
| 8 | perturb_1 | 12.585 | 9.774 | 0.467 | yes |

## What this tells us

The original 68% jump is largely a change in which local equilibrium the solver reaches. On the same n=4 mesh, starting from the n=8 shape gives RMS displacement 12.84 mm instead of 7.49 mm, and lowers total energy from 34.05 to 9.82 µJ. So the coarse mesh can represent the flatter state too; its original start gets stuck in a higher-energy stationary shape. Small 0.1 mm perturbations still return to the original solutions, so this is not just random numerical noise. These checks do not prove a global minimum or establish stability under every perturbation.

For the flatter solutions, increasing resolution from n=8 to n=24 changes RMS displacement from 12.585 to 12.511 mm (about 0.6%). Tightening the force tolerance has a much smaller effect than the original 68% jump. The n=24 tight run remains above its stricter target, so it is not evidence of convergence to that tolerance.

The flatter states also cross the supporting pages. The solver has no contact term, so it accepts these shapes. Even good mesh agreement cannot make them reliable predictions of a physical pop-up. The useful finding is that initialization and missing contact matter here, not that real paper necessarily collapses into this shape.

The page diagnostic counts triangles with vertices on both sides of their own page plane whose crossing lies within the finite page rectangle used by the viewer. It ignores near-zero distances within 0.1 µm. This is stronger evidence than merely finding a vertex below a page, but it is not a complete test of contact or self-intersections. Minimum triangle area ratios and edge strains are also saved; an area check alone cannot rule out inverted or intersecting triangles.
