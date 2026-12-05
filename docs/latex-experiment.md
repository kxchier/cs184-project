# Material presets

In the viewer, open **Material & solver settings** to choose paper or latex.
The estimates below use published samples. We have yet to measure our own
sheets. The triangle defaults to printer paper. The butterfly uses its original
body-supported material configuration as its geometry default.

## Paper

| Preset | Mass per area (g/m²) | Stretching modulus (N/m) | Bending stiffness (N·m) |
|---|---:|---:|---:|
| Tissue | 19.1 | 5,300 | 7.1 × 10⁻⁶ |
| Printer paper | 80 | 420,000 | 2.8 × 10⁻⁴ |
| Cardstock | 200 | 994,000 | 5.95 × 10⁻³ |

The paper model uses one stiffness in all directions. Where sources report
values along and across the grain, we use their arithmetic mean. For tissue
and printer paper, we estimate stretching stiffness as Et and bending
stiffness as Et³/[12(1 − ν²)], with a model assumption of ν = 0.3.

- **Tissue.** Sample A weighed 19.1 g/m², was 121 µm thick, and had reported
  directional moduli of 13.21 and 74.29 MPa. [Vieira et al., Tables 1 and 7](https://doi.org/10.1016/j.dib.2020.106434)
- **Printer paper.** The 80 g/m² mass comes from a commercial spec. The elastic
  estimates use a different, nominally 65 g/m² copy paper with 85 µm thickness
  and directional moduli of 3.16 and 6.82 GPa. [Mondi](https://www.mymondi.net/en/ufp/brand/color-copy-original/) · [Yokoyama et al., Tables 1 and 3](https://doi.org/10.1299/jsmeatem.2007.6._OS14-1-3-)
- **Cardstock.** Stretching uses the mean of 698 and 1,290 kN/m for a 200 g/m²
  linerboard. Bending uses the mean of 3.7 and 8.2 mN·m for a different
  200 g/m² board, Invercote G. [Kouko et al., Tables 4 and 5](https://acris.aalto.fi/ws/portalfiles/portal/119653472/1_s2.0_S2589152923001989_main.pdf) · [Holmen data sheet](https://www.holmen.com/en/board-and-paper/products/paperboard/invercote/invercote-g/)

## Latex

A tested natural latex sheet gave a density of 956 kg/m³ and a fitted modulus
of 1.15 MPa. We use those values at 0.15, 0.30, and 0.60 mm. The weights and
stiffnesses follow from ρt, Et, and Et³/9, respectively. The last expression
uses ν = 0.5 in the thin-plate formula. [Niemczura, Table 4.1](https://citeseerx.ist.psu.edu/document?doi=e5e23c808de7d9ebc03fe82ae5c4191ad4c4c1b6&repid=rep1&type=pdf#page=68) · [Thin-plate rigidity](https://ocw.mit.edu/courses/2-080j-structural-mechanics-fall-2013/de27f1d8f647ff995771d4b8d48d34bc_MIT2_080JF13_Recitation5.pdf)

The latex membrane uses an [incompressible plane-stress neo-Hookean law](https://www.sd.ruhr-uni-bochum.de/downloads/publications/Sauer13_CMAMEp.pdf).
With surface deformation gradient F and C=FᵀF, incompressibility gives
thickness stretch 1/sqrt(det C). The energy per reference area is
(Et/6)(tr C + 1/det C − 3). Trials with collapsed triangles are rejected.
Thickness affects weight and stiffness in the solver. The render still shows a
surface, and the contact constraint uses page planes. Selecting latex resets
the ridge spring to zero. Editing the material fields keeps the membrane law
and drops the nominal thickness from the export.

## Numerical comparison

Run `npm run material-check` for the [comparison table](../results/material-comparison.md)
and JSON/CSV exports. The batch holds the triangular geometry, four subdivisions,
and gravity fixed. It compares three papers and three latex thicknesses at
60°, 90°, 120°, and 150°. Tissue and 0.30 mm latex are also repeated with the same
0.001 N/rad² ridge spring to show how each responds to an imposed elastic crease.

All 32 runs met the force tolerance. At 90° with the spring off, the three latex
thicknesses moved 4.48, 3.27, and 0.96 mm RMS from the rigid shape. Tissue moved
0.096 mm and cardstock 0.001 mm in the same setup. The thickness series changes
weight and stiffness together. These runs use one mesh resolution.

The optional ridge spring is a separate experiment setting with a fixed rest
angle. Its stiffness is shared across the two materials in the spring comparison.
Permanent creasing, hysteresis, and tearing are outside the model.
