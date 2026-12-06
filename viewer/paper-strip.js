// A planar two-link approximation to a pin-ended paper strip. The centre
// spring represents distributed bending and is matched to Euler buckling.
export const stripWidthM = 0.006;
export const returnStiffnessNm = 0.00025;
const angleSamples = 48;
const refinementSteps = 36;

function stripAtSpan(span, length, axial, bending) {
  // For a given chord, the total centreline length lies between the
  // straight compressed chord and the unstretched length.
  let low = span, high = length;
  if (span < length && axial * (span - length) + 4 * bending / span < 0) {
    for (let i = 0; i < refinementSteps; i++) {
      const middle = (low + high) / 2;
      const bend = Math.acos(span / middle);
      const angleFactor = bend === 0 ? 1 : bend / Math.tan(bend);
      const derivative = axial * (middle - length) + 4 * bending * angleFactor / middle;
      if (derivative > 0) high = middle;
      else low = middle;
    }
  } else {
    high = span;
  }
  const stretched = (low + high) / 2;
  const bend = Math.acos(span / stretched);
  return {
    energy_J: 0.5 * axial * (stretched - length) ** 2 + 2 * bending * bend ** 2,
    bow_m: Math.sqrt(Math.max(0, (stretched - span) * (stretched + span))) / 2,
    chord_m: span,
    axial_strain: (stretched - length) / length,
  };
}

export function solvePaperStrip(maxAngle, sliderSpan, crank, length, paper) {
  const rigidity = paper.bending_stiffness_N_m * stripWidthM;
  const axial = paper.stretching_modulus_N_m * stripWidthM / length;
  const bending = Math.PI ** 2 * rigidity / (4 * length);
  const evaluate = angle => {
    const chord = Math.hypot(sliderSpan - crank * Math.cos(angle), crank * Math.sin(angle));
    const state = stripAtSpan(chord, length, axial, bending);
    return { ...state, angle, energy_J: state.energy_J + 0.5 * returnStiffnessNm * angle ** 2 };
  };

  const step = maxAngle / angleSamples;
  let best = evaluate(0), bestIndex = 0;
  for (let i = 1; i <= angleSamples; i++) {
    const trial = evaluate(step * i);
    if (trial.energy_J < best.energy_J) {
      best = trial;
      bestIndex = i;
    }
  }
  let low = Math.max(0, bestIndex - 1) * step, high = Math.min(angleSamples, bestIndex + 1) * step;
  for (let i = 0; i < refinementSteps && high > low; i++) {
    const a = (2 * low + high) / 3, b = (low + 2 * high) / 3;
    if (evaluate(a).energy_J < evaluate(b).energy_J) high = b;
    else low = a;
  }
  const refined = evaluate((low + high) / 2);
  const result = refined.energy_J < best.energy_J ? refined : best;
  return {
    ...result,
    width_m: stripWidthM,
    bending_rigidity_N_m2: rigidity,
    axial_stiffness_N_m: axial,
    return_stiffness_N_m_per_rad: returnStiffnessNm,
    euler_load_N: 4 * bending / length,
  };
}
