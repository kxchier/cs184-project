// Sources and conversions are in docs/latex-experiment.md.
export function latexMaterial(thicknessMm) {
  if (!Number.isFinite(thicknessMm) || thicknessMm <= 0) {
    throw new Error('Latex thickness must be positive');
  }
  const thickness = thicknessMm / 1000;
  const density = 956;
  const youngModulus = 1.15e6;
  return {
    membrane_model: 'neo_hookean',
    thickness_m: thickness,
    density_kg_m3: density,
    young_modulus_Pa: youngModulus,
    mass_per_area_kg_m2: density * thickness,
    stretching_modulus_N_m: youngModulus * thickness,
    bending_stiffness_N_m: youngModulus * thickness ** 3 / 9,
    poisson_ratio: 0.5,
    illustrative_uncalibrated: true,
  };
}

export const materialPresets = {
  tissue: { mass_per_area_kg_m2: 0.0191, bending_stiffness_N_m: 7.1e-6, stretching_modulus_N_m: 5300 },
  printer: { mass_per_area_kg_m2: 0.08, bending_stiffness_N_m: 2.8e-4, stretching_modulus_N_m: 420000 },
  cardstock: { mass_per_area_kg_m2: 0.20, bending_stiffness_N_m: 5.95e-3, stretching_modulus_N_m: 994000 },
  'latex-thin': latexMaterial(0.15),
  'latex-medium': latexMaterial(0.30),
  'latex-thick': latexMaterial(0.60),
};
