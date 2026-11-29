# Results contribution

## Triangular V-fold study

We evaluated how opening angle, areal mass, bending stiffness, and mesh resolution affected static triangular V-fold deformation and whether the resulting surfaces crossed a finite book page. The factorial study comprised 64 configurations, with four opening angles (60°, 90°, 120°, and 150°), two areal masses, two bending stiffnesses, and four mesh resolutions. All 64 solves met the force-residual criterion of 0.005 N/m². We report the geometric outcome separately for each converged configuration. [Saved factorial records](../../results/angle-convergence.json)

### Finite-page crossing and candidate disagreement

Eleven configurations exhibited independently corroborated transverse crossings (Figure 1). The counts were 0/16 at 60°, 0/16 at 90°, 3/16 at 120°, and 8/16 at 150°. All confirmed cases used the softer bending stiffness, 2 × 10⁻⁶ N·m. At 120°, the crossings occurred at 0.16 kg/m² for 8, 12, and 16 subdivisions per panel edge. At 150°, both areal masses exhibited crossings at all four resolutions under the softer stiffness. These counts summarize the sampled parameter grid. In particular, zero detected crossings at 60° and 90° applies to the configurations tested at those angles.

The world-space and page-local checks agreed on the identities of the confirmed page-face pairs at all three tolerances. In eight configurations the methods disagreed on additional boundary candidates. Two were the heavy-soft 120° cases at 12 and 16 subdivisions, and six were the soft 150° cases at 8, 12, and 16 subdivisions for both masses. Each of the eight already had corroborated crossings. The disagreements therefore concern additional candidate pairs within those cases and contribute no additional configurations to the confirmed total of 11. [Admissibility report](../../results/admissibility-grid.md) · [Case and sweep records](../../results/admissibility-grid.json)

### Material sensitivity

Increasing bending stiffness reduced area-weighted RMS displacement from the same-angle rigid reference in all 32 comparisons matched by opening angle, areal mass, and mesh resolution. Of these, 21 comparisons had no detected geometric violation at either endpoint. The remaining 11 comparisons included an endpoint with a detected violation. Their displacement differences describe the unconstrained numerical solutions and should be interpreted with those endpoint classifications intact. Even among the 21 pairs, clearance applies to the tested geometry checks. The material values are illustrative, so the observed stiffness trend is evidence about the model under the selected inputs. [Deformation report](../../results/angle-convergence.md) · [Endpoint classifications](../../results/admissibility-grid.json)

### Sampled refinement agreement and geometric admissibility

Across 48 adjacent refinement comparisons, we measured distances between corresponding material landmarks in the deformed meshes. Nine comparisons included a detected-violation endpoint. In the heavy-soft 120° sequence (0.16 kg/m² and 2 × 10⁻⁶ N·m), the maximum distance across the five matched free landmarks dropped from 45.333 mm at 4→8 subdivisions to 1.571 mm at 8→12 and approximately 0.014912 mm at 12→16. The n = 12 and n = 16 solves had residuals of 0.0047341322 and 0.0049504394 N/m², respectively. Both exhibited corroborated transverse page crossings (Figure 2 and Table 1). The large initial change could reflect discretization sensitivity or a change in the local equilibrium reached. The saved comparison does not establish the cause. [Refinement records](../../results/angle-convergence.json) · [Contact report](../../results/geometry-validity.md) · [Corroboration records](../../results/admissibility-grid.json)

This fine pair demonstrates that a small force residual and close agreement at sampled points can coexist with confirmed finite-page crossing. The two checks share nominal page geometry, face triangulation, intended-contact exemptions, and tolerance assumptions. A slice lying on the shared page diagonal can remain a candidate for both faces. Agreement strengthens the evidence for the recorded crossings and leaves boundary ambiguity possible. Panel self-contact was outside the independent page check. Face-pair counts depend on tessellation and do not quantify penetration severity. The study supplies no whole-surface convergence guarantee, contact response, physical validation, or evidence about continuous unfolding.

## Separate butterfly pilots

The butterfly viewer demonstrates static deformation on a lobed mechanical mesh. Its eight pilot configurations combined openings of 60° and 90°, two mesh levels, and gravity off and on at one illustrative material setting. Gravity-off solves reproduced the rigid reference. With gravity on, the maximum distance between corresponding coarse and refined lobe positions was 5.338 mm at 60° and 7.940 mm at 90°, measured across four matched forewing and hindwing landmarks. The tested checks reported no geometric violation in these eight pilots. The butterfly differences characterize sensitivity over two mesh levels. The 11/64 crossing result applies to the triangular grid alone. [Butterfly pilot records and reproduction](../../docs/butterfly.md#eight-case-numerical-pilot)

## Integration notes

- **Figure 1, Finite-page classifications across the triangular grid.** Place at full width. Caption: “Each cell represents one static configuration. Crosses mark configurations with confirmed transverse page crossings in this grid. Asterisks mark additional disputed boundary candidates within those configurations.” [Approved grid](../../results/admissibility-grid.svg)
- **Figure 2, Finite-page contact in the heavy-soft 120° sequence.** Caption: “Oblique views at 4, 8, 12, and 16 subdivisions per panel edge. Filled markers show corroborated crossing witnesses and open rings show boundary candidates. At n = 4 the tested checks detected no violation.” [Publication figure](../figures/geometry-validity-120.svg)
- **Table 1, Fine-mesh residuals and crossing outcomes.** Use the existing caption with the five-landmark maximum. Place near Figure 2. Final ACM column fit remains to be checked in the assembled PDF. [LaTeX table](../tables/fine-mesh-120.tex)

Figure and table numbers are provisional. Confirm placement, numbering, and the extent of the butterfly subsection when the team assembles the paper. [Methods contribution](methods-contribution.md) · [Research evidence guide](../../docs/final-research-evidence.md)
