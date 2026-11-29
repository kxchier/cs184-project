# Methods and experimental setup contribution

## Methods

**Reference geometry and constraints.** The model uses a symmetric triangular V-fold with the spine along \(y\) and \(z\) up. The full book opening \(\theta\) runs from \(0^\circ\) (closed) to \(180^\circ\) (flat). Let \(\alpha=\pi\theta/360\) be the half-angle in radians, \(\beta=30^\circ\) the angle between a panel's attachment and ridge directions in the reference, and \(a=0.08\,\mathrm{m}\), \(h=0.10\,\mathrm{m}\) the attachment and ridge lengths. At each prescribed \(\theta\), the two panel triangles share the spine origin \(O\) and ridge tip \(R\). The attachment tips \(T_\pm\) and ridge tip are
\[
T_\pm=(\pm a\sin\beta\sin\alpha,\ a\cos\beta,\ a\sin\beta\cos\alpha),
\qquad
R=\left(0,\ h\frac{1-k^2}{1+k^2},\ h\frac{2k}{1+k^2}\right),
\qquad k=\tan\beta\cos\alpha.
\]
An edge subdivision count \(n\) gives \(n^2\) triangles per panel on the barycentric lattice \(u=i/n,\ v=j/n,\ i+j\le n\). Reference points are \((1-u-v)O+uT_\pm+vR\). Both attachment chains (\(v=0\)) are fixed at their angle-specific reference positions. The ridge (\(u=0\)) shares vertex indices between panels and can move away from the pinned origin. Bending stencils lie within each panel, with an ideal hinge at the ridge.

**Energy.** We minimize \(E=E_{\mathrm m}+E_{\mathrm b}+E_{\mathrm g}\) over the free vertex positions \(x_i\), measured in metres. For each triangle \(t\), let \(A_t\) denote its reference area, \(D_m\) its rest edge matrix in local planar coordinates, and \(D_s\) the current three-dimensional edge matrix. With \(F_t=D_sD_m^{-1}\) and \(G_t=(F_t^\top F_t-I)/2\), the St. Venant–Kirchhoff membrane term is
\[
E_{\mathrm m}=\sum_t A_t\left[\mu\,\operatorname{tr}(G_t^2)+
\frac{\lambda}{2}\bigl(\operatorname{tr}G_t\bigr)^2\right],
\qquad
\mu=\frac{Y_{2D}}{2(1+\nu)},\quad \lambda=\frac{Y_{2D}\nu}{1-\nu^2}.
\]
The stretching modulus \(Y_{2D}\) is in \(\mathrm{N/m}\), and Poisson ratio \(\nu\) is dimensionless. The quadratic bending term follows the rest-geometry stencil attributed to \cite{bergou2006quadratic}. For an interior edge \(e=(i,j)\) shared by triangles \(t=(i,j,k)\) and \(s=(i,j,l)\), let \(c_i,c_j\) and \(d_i,d_j\) be the reference angle cotangents at its endpoints in \(t\) and \(s\), respectively. For \(K_e=(c_j+d_j,c_i+d_i,-c_i-c_j,-d_i-d_j)\),
\[
E_{\mathrm b}=\frac{D}{2}\sum_e \frac{3}{A_t+A_s}
  \left\|\sum_{r=1}^4 (K_e)_r x_{e,r}\right\|_2^2,\qquad
E_{\mathrm g}=-\sum_i m_i\,\mathbf g\cdot x_i,\qquad
m_i=\rho_A A_i,\quad A_i=\frac13\sum_{t\ni i} A_t .
\]
Here \(D\) is in \(\mathrm{N\,m}\), \(\rho_A\) in \(\mathrm{kg/m^2}\), and \(\mathbf g\) in \(\mathrm{m/s^2}\). Energies are in joules. Material settings are illustrative, isotropic, and uncalibrated.

**Equilibrium solve.** Each solve starts from the raised rigid reference at the selected angle. L-BFGS uses analytic gradients with pinned components set to zero and retains up to 12 curvature pairs. A direction with nonnegative gradient dot product resets the history and falls back to scaled steepest descent. Armijo backtracking starts at unit step, halves the step, and allows at most 40 trials with coefficient \(10^{-4}\). The solve meets its force criterion when
\[
r=\max_{i\ \mathrm{free}}\frac{\|\nabla_{x_i} E\|_2}{A_i}
    \le 0.005\,\mathrm{N/m^2}.
\]
The implementation reports termination at the iteration cap of 6,000 or failed line search when the criterion remains unmet. Experiment runners also gate nonfinite output. This is a static first-order stopping criterion. It supplies no global-minimum, mesh-convergence, or contact guarantee.

## Experimental setup

The **triangular** factorial varies opening angle (60°, 90°, 120°, 150°), areal mass (0.08, 0.16 kg/m²), bending stiffness (\(2\times10^{-6},2\times10^{-5}\) N·m), and edge subdivisions (\(n=4,8,12,16\)). This yields 64 independently initialized solves with \(Y_{2D}=100\) N/m, \(\nu=0.3\), and \(\mathbf g=(0,0,-9.81)\) m/s². Stiffness contrasts hold angle, mass, and mesh fixed, giving 32 comparisons. We report the higher-minus-lower stiffness change in RMS deformation and retain the geometry status of both endpoints. The area-weighted RMS displacement is \(\sqrt{\sum_i A_i\|x_i-x_i^0\|_2^2/\sum_i A_i}\), where \(x_i^0\) is the same-angle rigid reference and the sum includes pinned vertices. The solver residual is recorded separately.

For each angle–mass–stiffness setting, compare \(4\to8,\ 8\to12,\ 12\to16\), giving 48 adjacent refinement comparisons. The five free landmarks are the ridge tip, both panel centroids, and both free-edge midpoints. Their respective \((u,v)\) coordinates are \((0,1)\), \((1/3,1/3)\), and \((1/2,1/2)\) in the appropriate panel. Evaluate them by barycentric interpolation on each solved mesh. For each matched landmark \(j\), the intermesh distance is \(d_j=1000\|p_j^{\rm coarse}-p_j^{\rm fine}\|_2\) in mm. Report \(\max_j d_j\) and \(\sqrt{\sum_j d_j^2/5}\), with the three pinned landmarks reported separately. These samples do not bound whole-surface error.

## Geometric verification

The solver uses zero-thickness surfaces. Diagnostics use two nominal rectangular pages sharing the spine, each 0.13 m across and spanning \(y=-0.035\) to \(0.145\) m in the baseline. Their transverse directions are \((\pm\sin\alpha,0,\cos\alpha)\). Each rectangle is split into two faces. MD3 re-solves eight \(120^\circ\), \(0.16\) kg/m² cases (two stiffnesses and four meshes) and checks their landmark agreement against MD2A within \(10^{-8}\) m. Its world-space checker slices a panel triangle against a page plane, clips to the finite face, and requires positive-length support beyond the roundoff inset and permitted feature neighborhood for confirmation of transverse contact. The checker also handles coplanar overlap and checks within- and between-panel contacts. Shared vertices or edges, including the welded ridge, and pinned reference features on the finite page are exempt only within the applicable feature neighborhood.

MD4 re-solves the full factorial, requiring exact agreement with saved MD2A energy, landmarks, diagnostics, and convergence metadata before geometric interpretation. A separate implementation projects each triangle into orthogonal page-local coordinates and clips plane slices or coplanar polygons to the finite face. It compares panel-triangle/page/page-face IDs, checks witnesses against both incident triangles, and distinguishes transverse crossing, tangential edge contact, and coplanar overlap. Both implementations use the nominal \(10^{-8}\) m distance tolerance at \(0.1\times,1\times,10\times\), with a \(4\times\) per-sweep tolerance neighborhood around permitted features. The inset is 64 machine epsilons times the maximum absolute reference or page coordinate. Attachment drift above \(10^{-11}\) m and area ratios at or below \(10^{-6}\) trigger invalidity checks.

Near-boundary candidates remain separate from confirmed crossings. Changes in confirmed records across tolerances can make the primary classification ambiguous. MD4 treats confirmed-pair disagreement, unstable corroborated contact categories, or witness-check failures as unresolved. Separate candidate disagreements can coexist with a confirmed crossing. The methods share the nominal page geometry, diagonal split, and tolerance assumptions. A slice on the page diagonal can remain a candidate for both faces. Independent corroboration applies to page contacts, while panel self-contact uses the primary checker. Face-pair counts depend on tessellation. The model has no contact response or thickness and supplies no physical validation.

## Separate butterfly pilot

The butterfly uses an actual lobed mechanical outline with pinned attachment chains and a welded ridge. Its coarse mesh has 14 vertices and 12 triangles. One midpoint refinement yields 39 vertices and 48 triangles. The eight pilots combine 60° and 90°, both mesh levels, and gravity off/on at \(\rho_A=0.08\) kg/m² and \(D=2\times10^{-5}\) N·m, with the same stretching parameters. The standalone viewer renders the fixed-angle solutions and labels diagnostic findings separately from the solver result. Four named forewing and hindwing landmarks support the pilot displacement comparisons. Two levels at one material setting provide a sensitivity check with limited scope. The butterfly is outside the 64-case triangular factorial.

## Integration notes

| Claim or placement | Source for integration |
|---|---|
| Reference geometry, energy, force criterion, and displacement metric | [Rigid placement](../../viewer/model.js), [mesh and solver](../../viewer/flexible.js), [model notes](../../docs/flexible-model.md), [verified citation keys](../references/verified-literature.md). |
| Factorial, landmark correspondence, and refinement | [MD2A runner](../../experiments/angle-convergence.mjs), [saved records](../../results/angle-convergence.json), [report](../../results/angle-convergence.md). |
| Put the grid in Results at full width. Place the fine-pair table near the contact figure. | [Primary checker](../../geometry/geometry-validity.js), [MD3 runner and report](../../experiments/geometry-validity.mjs), [MD3 evidence](../../results/geometry-validity.md), [MD4 runner and report](../../experiments/admissibility-grid.mjs), [MD4 evidence](../../results/admissibility-grid.md), [grid](../../results/admissibility-grid.svg), [contact figure](../figures/geometry-validity-120.svg), [fine-pair table](../tables/fine-mesh-120.tex). |
| Keep butterfly evidence in a separate pilot or demonstration subsection. | [Butterfly documentation](../../docs/butterfly.md) and [viewer entry point](../../butterfly.html). |

The baseline's model notes describe a viewer without intersection diagnostics. The later MD studies and standalone butterfly viewer add post-solve checks. In the paper, scope that baseline statement to the baseline viewer and solver. The team still needs to confirm final release scope and whether preset-branch work appears separately. Use the recorded starting-code attribution. [Release and attribution notes](../../docs/final-research-evidence.md)
