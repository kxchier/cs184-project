# Optional V-fold ridge resistance

Set `crease_stiffness_N_rad2` on the flexible solver's material object to
enable rotational springs on the welded O–C ridge. The parameter is stiffness
per reference length in J/(m·rad²), or N/rad². Missing or zero stiffness skips
the crease term. The viewer has no crease control.

Each segment contributes ½ k L₀ Δφ² joules, where L₀ is its reference length
and Δφ is the shortest signed angular displacement from the rigid 90°-opening
dihedral of the same geometry. The rest angle stays fixed as the book opens.
The edge points from O to C, and the signed angle runs from the oriented
left-panel normal to the oriented right-panel normal about that edge.
The restoring torque is −k L₀ Δφ. Reference-length weighting makes the
total stiffness independent of subdivision for a uniform fold.

The solver adds the analytic position gradient before projecting out pinned
coordinates. Same-panel bending and the prescribed page attachments keep
their original definitions. A crease force can contribute to an attachment
reaction at a vertex incident to a ridge hinge. There is no spring along
either page attachment edge.

Collapsed or nonfinite hinges and configurations at the antipodal cut of
the wrapped angle are outside the differentiable objective. An invalid trial
has infinite energy and is rejected by the existing line search. An invalid
initial configuration raises an explicit error. The spring is illustrative.
The model has no physical calibration, crease plasticity, or contact response.
