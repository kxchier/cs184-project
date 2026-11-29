# Paperweight primary-source literature verification

## Scope and method

This note compares four directly relevant publications with the implementation and evidence at Paperweight checkpoint `2e448c1ff6145eb8ee103b74c9d4d9ed865ae7ba`. Publication details come from publisher or institutional records and the original papers. Technical comparisons use the linked full texts and the sections identified below. The search was limited to the four project leads and does not establish publication priority. No simulations were rerun. [Project evidence guide](../../docs/final-research-evidence.md)

## Source verification

| Original publication and authors in byline order | Verified publication details | Primary material inspected |
|---|---|---|
| *A Geometric Study of V-style Pop-ups: Theories and Algorithms*, Xian-Ying Li, Tao Ju, Yan Gu, Shi-Min Hu | *ACM Transactions on Graphics*, 2011, 30(4), article 98, 10 pages. DOI `10.1145/1964921.1964993`. | Original published PDF, including its ACM citation block, via Cardiff University's repository. The ACM landing page returned an access error. The original PDF supplies author order and article metadata. [Original paper](https://orca.cardiff.ac.uk/id/eprint/45698/1/a98-li.pdf) · [DOI](https://doi.org/10.1145/1964921.1964993) |
| *An interactive design system for pop-up cards with a physical simulation*, Satoshi Iizuka, Yuki Endo, Jun Mitani, Yoshihiro Kanamori, Yukio Fukui | *The Visual Computer*, 2011, 27(6–8), pp. 605–612. DOI `10.1007/s00371-011-0564-0`. | Published full text from the author's university site, plus the Springer article and combined issue. Use the publisher's combined issue designation. [Original paper](https://iizuka.cs.tsukuba.ac.jp/projects/popup/data/fulltext.pdf) · [Publisher record](https://doi.org/10.1007/s00371-011-0564-0) · [Issue](https://link.springer.com/journal/371/volumes-and-issues/27-6) |
| *Physically-based Book Simulation with Freeform Developable Surfaces*, Thomas Wolf, Victor Cornillère, Olga Sorkine-Hornung | *Computer Graphics Forum*, 2021, 40(2), pp. 449–460, Eurographics 2021. DOI `10.1111/cgf.142646`. | Published paper hosted by ETH Zurich and the publisher and Eurographics records. [Original paper](https://igl.ethz.ch/projects/book-simulation/book-simulation-eurographics-2021-wolf-et-al-compressed.pdf) · [Publisher record](https://doi.org/10.1111/cgf.142646) · [Eurographics record](https://diglib.eg.org/items/84e3c28a-171b-4141-be99-e3044469a805) |
| *A Quadratic Bending Model for Inextensible Surfaces*, Miklós Bergou, Max Wardetzky, David Harmon, Denis Zorin, Eitan Grinspun | *Symposium on Geometry Processing*, 2006, pp. 227–230, The Eurographics Association. DOI `10.2312/SGP/SGP06/227-230`. | Original proceedings paper, Eurographics metadata, and the authors' project bibliography. [Original paper](https://cims.nyu.edu/gcl/papers/bergou2006qbm.pdf) · [Eurographics record](https://doi.org/10.2312/SGP/SGP06/227-230) · [Author bibliography](https://www.cs.columbia.edu/cg/quadratic/) |

## Technical comparison

**Rigid design and geometric validity.** Li et al. derive sufficient conditions for flat folding, kinematic stability, intersection avoidance, and enclosure for their V-style structures. Their design and construction tools use those results, including a conservative collision-tile test for Cartesian scaffolds. Their stability condition concerns how the rigid structure is driven through a fold. It gives no equilibrium force residual for a deformable panel under gravity. The Paperweight rigid starting configuration is related in subject. There is no established derivation from, or implementation of, Li et al.'s construction algorithm in this project. Their physical examples illustrate construction. Paperweight's sampled poses provide evidence about static numerical configurations rather than a guarantee for an entire folding path. [Li et al., Secs. 3.2–3.5 and 4.1–4.3, Fig. 1](https://orca.cardiff.ac.uk/id/eprint/45698/1/a98-li.pdf)

**Deformable pop-up simulation and collision warnings.** Iizuka et al. demonstrate interactive design using V-fold and parallel-fold primitives. They compute opening and closing with a damped, time-stepped mass–spring model, attached edges, and hinge springs for selected elements. Their error check detects edges penetrating other primitives' polygons and checks whether vertices protrude from the closed card. The interface warns the user, who can change the design. This is direct precedent for simulation and geometric failure reporting in pop-ups. The paper shows fabricated designs and a small informal user study. That evidence addresses design utility. It does not provide a force-residual, mesh-refinement, and finite-page cross-check of the type used here. [Iizuka et al., Secs. 3–5, especially 4.1–4.2](https://iizuka.cs.tsukuba.ac.jp/projects/popup/data/fulltext.pdf)

**Dynamic book simulation and collision response.** Wolf et al. combine a 3D developable active page with reduced page-block geometry. They demonstrate time-dependent page manipulation with gravity, bending potentials, and binding and developability constraints. Their collision routine uses projected page-block profiles and thickness offsets and corrects active-page positions after simulation steps. Their stated limitations exclude self-collisions and friction. Their comparison with a physical book is qualitative. This supplies direct precedent for gravity, bending, collision detection and response, and interactive book dynamics. The task concerns turning a book page. Paperweight studies fixed-angle equilibrium of an attached pop-up and checks crossings after solving. [Wolf et al., Secs. 3.1–3.5 and 6, Figs. 16 and 18](https://igl.ethz.ch/projects/book-simulation/book-simulation-eurographics-2021-wolf-et-al-compressed.pdf)

**Discrete bending.** Bergou et al. formulate an isometric bending model whose discrete energy is quadratic in vertex positions, with a constant Hessian assembled from local interior-edge stencils. They show cloth simulation examples and report computational benefits. Paperweight credits this model for its rest-geometry cotangent bending term within each wing. It combines that term with a St. Venant–Kirchhoff membrane and area-lumped gravity, so Paperweight's full energy is nonlinear and allows stretch. The bending reference supports the adopted term. It supplies no pop-up-specific contact or material calibration result. [Bergou et al., Secs. 1–3](https://cims.nyu.edu/gcl/papers/bergou2006qbm.pdf) · [Paperweight model notes](../../docs/flexible-model.md)

## What Paperweight contributes

The implementation uses established kinematic placement, membrane and bending energies, gravity, fixed page attachments, and an L-BFGS static solve. Triangle-plane intersection and clipping are established geometric operations. The project-specific work is the controlled material, angle, and mesh comparison, the case-linked contact analysis, and corroboration with a separate page-local calculation. The butterfly mesh and viewer demonstrate the solver on a different outline with a limited set of static pilot configurations. [Model and solver](../../docs/flexible-model.md) · [Butterfly pilots](../../docs/butterfly.md)

**Strongest defensible claim.** In the tested triangular V-fold grid, meeting a force-residual criterion and closely matching sampled landmarks across fine meshes can coexist with corroborated finite-page crossings. All 64 cases met the solver criterion. Eleven had confirmed transverse page crossings, including eight with additional disputed candidates. The 48 adjacent refinement comparisons and 32 matched stiffness contrasts put those outcomes in parameter context. In the heavy, soft 120° case, `n=12` and `n=16` differed by approximately 0.014912 mm at the most displaced of five matched free landmarks, and both crossed a finite page. [Refinement report](../../results/angle-convergence.md) · [Corroboration report](../../results/admissibility-grid.md) · [Fine-mesh table](../tables/fine-mesh-120.tex)

**Adversarial reading.** An unconstrained solver allowing intersection is expected. The contribution is measuring which sampled configurations cross and showing how small the sampled mesh difference can be when both configurations cross. Iizuka already reports intersections as design failures, and Li treats intersection avoidance explicitly. The inspected papers provide strong precedents for those observations. No inspected section supplies the same three-way comparison on Paperweight's grid, which supports a specific course-project contribution and leaves broader priority unresolved. Agreement on exact confirmed face pairs and checking witnesses on the panel triangle and the finite page face strengthens the positive findings. Both implementations share page geometry, face triangulation, tolerance assumptions, and intended-contact exemptions. The shared page-diagonal limitation means agreement cannot certify complete collision freedom. [Admissibility methods](../../results/admissibility-grid.md) · [Shared limitation](../../docs/final-research-evidence.md#claim-to-evidence-matrix)

## Positioning and remaining gaps

Use Li to motivate geometric validity in rigid designs, Iizuka for physically simulated pop-ups with warnings, and Wolf for dynamic book-page contact response. Cite Bergou where the bending energy is introduced. Then explain Paperweight's experimental controls, residual threshold, correspondence of the five landmarks, and how confirmed crossings and disputed candidates enter separate counts. Distinguish the original baseline from project additions using the committed attribution record. [Project attribution](../../docs/final-research-evidence.md#prior-work-and-attribution)

Exclude first-pop-up, first-collision-detection, general convergence, exhaustive-oracle, measured-material accuracy, and continuous-unfolding claims. The (11/64) count belongs to the triangular study. The butterfly is a separate demonstration with two mesh levels and no measured-paper validation. The 120° coarse change has no established cause. No direct solver benchmark against the three pop-up and book systems was performed. If the final paper adds formal citations for St. Venant–Kirchhoff, L-BFGS, or a specific clipping formulation, verify those primary records separately. The reviewed publications establish the comparisons above, while a broader priority search remains outside this milestone.

## Verified BibTeX

```bibtex
@article{li2011vstyle,
  author = {Li, Xian-Ying and Ju, Tao and Gu, Yan and Hu, Shi-Min},
  title = {A Geometric Study of {V}-style Pop-ups: Theories and Algorithms},
  journal = {ACM Transactions on Graphics},
  year = {2011},
  volume = {30},
  number = {4},
  articleno = {98},
  numpages = {10},
  doi = {10.1145/1964921.1964993},
  url = {https://doi.org/10.1145/1964921.1964993}
}

@article{iizuka2011popup,
  author = {Iizuka, Satoshi and Endo, Yuki and Mitani, Jun and Kanamori, Yoshihiro and Fukui, Yukio},
  title = {An interactive design system for pop-up cards with a physical simulation},
  journal = {The Visual Computer},
  year = {2011},
  volume = {27},
  number = {6--8},
  pages = {605--612},
  doi = {10.1007/s00371-011-0564-0},
  url = {https://doi.org/10.1007/s00371-011-0564-0}
}

@article{wolf2021book,
  author = {Wolf, Thomas and Cornillère, Victor and Sorkine-Hornung, Olga},
  title = {Physically-based Book Simulation with Freeform Developable Surfaces},
  journal = {Computer Graphics Forum},
  year = {2021},
  volume = {40},
  number = {2},
  pages = {449--460},
  doi = {10.1111/cgf.142646},
  url = {https://doi.org/10.1111/cgf.142646}
}

@inproceedings{bergou2006quadratic,
  author = {Bergou, Miklós and Wardetzky, Max and Harmon, David and Zorin, Denis and Grinspun, Eitan},
  title = {A Quadratic Bending Model for Inextensible Surfaces},
  booktitle = {Symposium on Geometry Processing},
  year = {2006},
  pages = {227--230},
  publisher = {The Eurographics Association},
  doi = {10.2312/SGP/SGP06/227-230},
  url = {https://doi.org/10.2312/SGP/SGP06/227-230}
}
```
