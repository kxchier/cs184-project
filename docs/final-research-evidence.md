# Paperweight final research evidence and release readiness

Evidence checkpoint: `md/angle-convergence` at `ec26c8b294d9051d3b5169b77ea3e8e19f76ff7f`. The standalone simulator is frozen. This document records evidence and release gates for the final submission.

## Research thesis

In the tested static triangular V-fold model, satisfying the force-residual criterion and closely matching material landmarks across two fine meshes can coexist with confirmed crossing of a finite book page. The strongest example is the heavy, soft configuration at 120°. Its two finest meshes show a maximum difference of approximately **0.014912 mm** across five matched free landmarks, and both have corroborated transverse crossings. The independent page calculation and the shared checker agree on the confirmed face pairs. The evidence supports reporting solver convergence, sampled mesh agreement, and geometric admissibility as three distinct outcomes.

An unconstrained energy minimizer can admit intersecting configurations. The contribution is the controlled empirical study of where the three checks agree or diverge, with case-level evidence and separately retained boundary uncertainty. The butterfly pilot demonstrates gravity-dependent deformation and mesh sensitivity on a separate mechanical outline.

## Claim-to-evidence matrix

Triangular case IDs use `angle-{angle}_n-{subdivisions}_mass-{kg/m²}_D-{N·m}`. Brace-delimited values below denote every combination listed. MD1 lacks this ID field, so its records are identified by the angle, resolution, and material tuple. Butterfly pilots use angle, mesh level, and gravity. “Safe” applies to the wording and scope in the row.

| Claim and publication decision | Exact records and supporting figures | Verification and limits |
|---|---|---|
| **Safe.** At 90°, doubling areal mass increased RMS displacement by 2.09–2.76×, and tenfold bending stiffness reduced it by 91.8–94.3% in the matched MD1 comparisons. | Eight tuples at (90°, n = 4 or 8, mass = 0.08 or 0.16 kg/m², D = 0.000002 or 0.00002 N·m). [MD1 JSON](../results/material-sensitivity.json) and [report table](../results/material-sensitivity.md). | F1 matched landmarks, diagnostics, and convergence fields to the eight overlapping MD2A cases. Treat them as one body of evidence. The displacement is relative to the rigid reference. |
| **Safe.** All 64 triangular cases met the 0.005 N/m² force-residual criterion. Higher stiffness reduced RMS displacement in all 32 matched stiffness contrasts. | `angle-{60,90,120,150}_n-{4,8,12,16}_mass-{0.08,0.16}_D-{0.000002,0.00002}` in [MD2A JSON](../results/angle-convergence.json) and [MD4 material contrasts](../results/admissibility-grid.json). [Deformation figure](../results/angle-convergence-deformation.svg). | Residuals were 0.002803–0.004998 N/m², and pins remained fixed. Only 21/32 stiffness contrasts had no detected violation at either endpoint. This is a controlled numerical response to illustrative material inputs. |
| **Safe.** Close landmark agreement and low residual can coexist with confirmed finite-page crossing. | `angle-120_n-12_mass-0.16_D-0.000002` and `angle-120_n-16_mass-0.16_D-0.000002`. The maximum is at `left_interior`. Residuals are 0.00473413 and 0.00495044 N/m². [MD2A comparison](../results/angle-convergence.json), [refinement plot](../results/angle-convergence-refinement.svg), and [MD3 contact view](../results/geometry-validity.svg). | F1 recomputed the matched-point comparison. Both page methods confirmed crossings in both endpoints. The value concerns five material landmarks. The coarse-to-fine sequence leaves the cause of the large initial shift unresolved. |
| **Safe.** Confirmed transverse crossings occurred in 11/64 triangular cases, with counts of 0/16, 0/16, 3/16, and 8/16 by ascending angle. | `angle-120_n-{8,12,16}_mass-0.16_D-0.000002` and `angle-150_n-{4,8,12,16}_mass-{0.08,0.16}_D-0.000002`. [MD4 JSON](../results/admissibility-grid.json), [angle-count table](../results/admissibility-grid.md), and [classification grid](../results/admissibility-grid.svg). | The implementations agreed on exact confirmed finite-page face IDs at 0.1×, 1×, and 10× the nominal 1e−8 m distance tolerance, and recorded witnesses passed checks. The denominator is the sampled triangular grid. Face-pair counts depend on tessellation. |
| **Safe.** Eight configurations had additional disputed boundary candidates. Their confirmed crossing classifications stayed the same. | `angle-120_n-{12,16}_mass-0.16_D-0.000002` and `angle-150_n-{8,12,16}_mass-{0.08,0.16}_D-0.000002`. Read each `verification[].unresolved_candidate_pairs` in [MD4 JSON](../results/admissibility-grid.json). The [grid](../results/admissibility-grid.svg) marks candidate disagreement separately. | All eight already had confirmed crossings. The disagreements concern additional face pairs, which contribute zero to the confirmed count. MD3 records the two 120° candidates as [23,1,1] at n = 12 and [316,0,1] at n = 16. |
| **Safe.** Gravity deformed the butterfly in the tested pilots, and the loaded wing landmarks were sensitive to mesh resolution. | Eight pilot tuples at 60° and 90°, levels 0 and 1, and gravity z = 0 or −9.81 m/s². [Butterfly pilot table and reproduction](butterfly.md#eight-case-numerical-pilot) and [viewer](../butterfly.html). | Gravity-off solves returned the rigid reference. The loaded coarse-to-refined maxima over the same four lobe landmarks were 5.338 mm at 60° (left forewing) and 7.940 mm at 90° (right forewing). The tests detected no geometric violation in these eight cases. The 11/64 result applies only to the triangular grid. |
| **Unsafe.** Physically calibrated paper, prediction error against prototypes, whole-surface convergence, contact response, continuous unfolding, exhaustive crossing detection, or algorithmic priority. | The [research plan](research.md) describes physical calibration and held-out evaluation as proposed work. The [solver](../viewer/flexible.js) and [diagnostics](../geometry/geometry-validity.js) support static, zero-thickness calculations with illustrative parameters. | A small force residual does not certify a global minimum. A sampled landmark comparison does not bound whole-surface error. No detected violation means only that the tested checks found none. |

MD4's separate page-local clipping implementation shares solved positions, page geometry, face triangulation, and feature-exemption and tolerance assumptions with the primary checker. The pre-paper audit reproduced a transverse slice exactly on the page diagonal that both methods retained as a candidate on both faces. This establishes a common boundary limitation. It leaves the recorded confirmed pairs intact. Independent corroboration applies to finite-page contact. Panel self-contact uses the primary checker.

## Prior work and attribution

| Reference | Comparison supported by available evidence |
|---|---|
| Li et al. (2011), V-style pop-up geometry | The supplied reference description identifies rigid V-style design as the comparison topic. Place it alongside the prescribed rigid reference. Verify the paper's exact geometry, guarantees, and citation details before making a comparative claim. |
| Iizuka et al. (2011), physical pop-up simulation | The supplied description identifies prior physical pop-up simulation. Its energy, contact treatment, and evidence are unverified here. Cite only after checking the primary text. |
| Wolf et al. (2021), physically based book simulation | The supplied description identifies physically based book simulation. Exact overlap in page geometry, contact scope, and validation is unverified here. Check the primary text before contrasting methods. |
| Bergou, Wardetzky, Harmon, Zorin, and Grinspun (2006) | The local model notes explicitly attribute the rest-geometry quadratic bending model to *A Quadratic Bending Model for Inextensible Surfaces*. The project combines it with a St. Venant–Kirchhoff membrane and gravity. Cite the established methods and describe how this implementation uses them. [Local attribution](flexible-model.md#bending-and-stretching) |

Primary texts for Li, Iizuka, and Wolf were unavailable in the inspected local evidence. The release claim should concern the empirical protocol and findings. The evidence supplies no basis for priority over these works. Credit Kate Chier's original rigid and flexible baseline (`14a1e95`) and Md Islam's documented experimental, diagnostic, and butterfly commits separately. Confirm final team attribution before publication.

## Results and figure inventory

| Evidence | Existing artifacts | Use and gap |
|---|---|---|
| MD1 `83c11cb` | [JSON](../results/material-sensitivity.json), [CSV](../results/material-sensitivity.csv), [report and table](../results/material-sensitivity.md) | Use as the fixed-angle setup and overlapping evidence for MD2A. No standalone MD1 figure is tracked. Timings depend on the environment. |
| MD2A `3ce8228` | [JSON](../results/angle-convergence.json), [CSV](../results/angle-convergence.csv), [report and tables](../results/angle-convergence.md), [deformation SVG](../results/angle-convergence-deformation.svg), [refinement SVG](../results/angle-convergence-refinement.svg) | Use to show parameter and mesh sensitivity. Neither SVG alone conveys geometric classifications. Pair it with MD4 labels or provide endpoint status in the caption. |
| MD3 `cddf67c` | [JSON](../results/geometry-validity.json), [report and table](../results/geometry-validity.md), [contact SVG](../results/geometry-validity.svg) | Use the 120° panel–page view to show representative witnesses and distinguish candidates. Pair counts are unsuitable as a severity measure. |
| MD4 `89712f9` | [JSON](../results/admissibility-grid.json), [report and tables](../results/admissibility-grid.md), [classification SVG](../results/admissibility-grid.svg) | Use the four-angle table and grid for case counts. A dedicated residual-versus-contact plot is absent. The existing fine-pair table and contact image can support the main claim without it. |
| F1 | The previous audit in this conversation reproduced all 64 MD4 case records, all 48 refinement comparisons, and all 64 material contrasts in memory. The MD4 Markdown and SVG matched byte for byte. | Cite the committed artifacts as evidence. F1 adds corroboration and no separate dataset or figure. R1 did not repeat the sweep. [Admissibility tests](../tests/admissibility-grid.test.js) |
| MD5B1 / MD5B2A / MD5B2 `387c913`, `821a6f6`, `ec26c8b` | [Pilot table and stdout reproduction](butterfly.md), [mesh](../viewer/butterfly-mesh.js), [shared checker](../geometry/geometry-validity.js), [viewer](../butterfly.html), and [viewer tests](../tests/butterfly-demo.test.js) | The earlier release audit verified native WebGL and 66 passing tests. A publication-ready same-camera gravity-off/on comparison and a verified final video are absent from the inspected artifacts. |

## Release integration checklist

| Component | Local evidence | Release decision or validation still needed |
|---|---|---|
| Contribution branch | `md/angle-convergence` and its local upstream ref both point to `ec26c8b`. MD1 through MD5B2 are committed. | Record the full release SHA and which entry point supports which claim. The frozen contribution branch is a candidate demo source. |
| Team main | Local `main` and cached `origin/main` both point to Kate Chier's `14a1e95`. | Confirm whether the accepted submission can reference separate artifacts or requires a single team release. Current GitHub state was not queried. |
| Material presets | Cached `origin/b-flute-cardboard` points to `8641515`. The commits are attributed in Git to Sofie Vargas. The line contains a B-flute preset, uniform-sheet conversion, and thickness rendering. | Confirm whether and where to demonstrate the presets and verify the preferred attribution spelling. The butterfly uses its own fixed illustrative settings. Preset or rendered thickness evidence gives no basis for thickness-aware contact claims. |
| Butterfly viewer | `butterfly.html` is a separate entry point on the contribution branch, with locally pinned Three.js. The baseline entry point is `index.html`. | Smoke-test the exact selected release in its intended environment. Check geometry, controls, clear/failure labels, and asset loading. Capture the final clip from that release. |
| Other teammate work and deployment | Additional teammate contributions, live deployment, and final recorded demo are not verified in the available local evidence. | Confirm ownership and artifact availability before listing them as completed. |

After release selection, verify the exact commit and dependency versions, run a lightweight smoke test of the selected entry points, and ensure the PDF, slides, video, and persistent webpage point to the same release and identify the appropriate model. Any change to team branches requires separate authorization.

## Final-submission checklist

**Official requirements: VERIFIED** from the separately completed course-page check supplied for this correction. **Deliverable completion, release integration, deployment, and teammate ownership: NOT VERIFIED.** [Official Fall 2026 project instructions](https://cs184.eecs.berkeley.edu/fa26/project/)

- [ ] Submit through Gradescope by **December 6, 2026, at 11:59 PM Pacific**. No late days.
- [ ] **CS284A:** Submit a graduate paper in ACM SIGGRAPH journal style, approximately 4–6 pages. Present a novel technical contribution and clearly distinguish starting code from original team contributions.
- [ ] **CS284A:** Include clickable links to the deliverables webpage, slides, and video in the submitted PDF.
- [ ] **CS184 webpage report:** Include a small output clip on the final webpage. This item belongs to the CS184 webpage-report instructions. The CS284A deliverables are the graduate paper and the clickable deliverable links described above.
- [ ] Final video runs 1–2 minutes, with every team member speaking.
- [ ] Present December 7–8, 2026. Allow five minutes including one minute of demo, plus three minutes for questions.
- [ ] Attend at least eight other groups' presentations.
- [ ] Complete individual peer review to receive a final project grade. The deadline will be announced on Ed.

## Risks and next milestone

| Priority | Action and completion condition |
|---|---|
| **P0 — Submission blockers** | Apply the verified Gradescope deadline and no-late-days rule to the release plan. Resolve the team release choice and confirm who owns each required artifact. Treat paper, video, slides, and webpage status as unverified until the actual artifacts are checked. The existing numerical thesis has no identified evidence blocker. |
| **P1 — Important quality improvements** | Confirm primary-source citations and teammate attribution. Tie numerical statements and figure captions to specific cases. Disclose the shared diagonal limitation and candidate disagreements. Keep the triangular grid, butterfly pilot, and material-presets contribution separately identified. |
| **P2 — Optional outside the frozen-code path** | A residual-versus-contact plot or same-camera butterfly comparison can improve presentation using existing evidence. Additional mesh levels, alternative initializations, contact algorithms, and material calibration are unnecessary for the scoped thesis. |

**Next single milestone after R1: Final release selection and submission deliverable verification.** With separate approval, record one team-approved release commit or explicitly approved set of artifacts, and verify each required deliverable against the course checklist with its confirmed owner. Completion means the team can identify exactly what it will submit, where it will submit it, and which demo implements each claim. This milestone requires no simulator implementation.
