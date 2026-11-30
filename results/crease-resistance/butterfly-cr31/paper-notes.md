# Paper notes

**Mathematical check.** The signed rotational spring passed central finite-difference checks and applies restoring torque toward a fixed preferred angle. Reference-length weighting preserves total stiffness for a uniform fold as the seam is subdivided.

**Observed coarse response.** At n=2, adding an illustrative stiffness of 0.0003 N/rad² shifted the tip-adjacent dihedral by +0.11453°, −0.01413°, and −0.14177° at 60°, 90°, and 120° book openings, respectively. All three OFF/ON pairs met the original force-residual threshold. The largest corresponding free-vertex difference was 0.076 mm. Treat this as a fixed-resolution numerical result. Numerical uncertainty in the effect size and perceptual visibility were not quantified.

**Mounting dependence.** The welded seam stays prescribed. The coarse response comes from free vertices in the incident wing triangles. Under refinement those vertices enter the prescribed root strip, and the spring cannot exert force on free coordinates. The n=4 and n=8 terminal iterates support a convergence and constraint analysis. They cannot establish equilibrium-response convergence across meshes.

**Triangle comparison.** Triangle Flexible leaves the raised ridge free apart from its attachment at O. Kate's Butterfly pins the entire body seam and nearby wing vertices. Compare OFF and ON within each assembly. Across assemblies, report seam length, integrated stiffness, panel bending stiffness, mass, and support layout alongside any displacement or angle measurements. Equal stiffness per metre does not imply equal response.

**Limits.** These coefficients are illustrative. Solver convergence and the finite-page diagnostic do not validate a physical specimen or establish collision-free folding. A generalized Butterfly response requires a justified mounting model or a discretization that represents its active hinge consistently, followed by numerical and physical validation.
