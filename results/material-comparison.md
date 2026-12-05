# Material comparison

Run `npm run material-check`. The triangular mesh uses four subdivisions, gravity, and the same geometry in every run. See the [sheet property estimates](../docs/latex-experiment.md). The optional ridge spring is an exploratory comparison setting.

| Preset | Book | Ridge spring (N/rad²) | RMS deflection (mm) | Max edge strain (%) | Signed ridge angle | Residual (N/m²) | Converged |
|---|---:|---:|---:|---:|---:|---:|---|
| tissue | 60° | 0 | 0.057 | 0.000 | 120.95° | 4.37e-3 | yes |
| tissue | 60° | 0.001 | 0.900 | 0.034 | 101.68° | 2.83e-3 | yes |
| printer | 60° | 0 | 0.006 | 0.000 | 120.10° | 4.41e-3 | yes |
| cardstock | 60° | 0 | 0.001 | 0.000 | 120.01° | 4.07e-3 | yes |
| latex-thin | 60° | 0 | 3.532 | 0.491 | 167.12° | 4.46e-3 | yes |
| latex-medium | 60° | 0 | 2.226 | 0.209 | 148.24° | 4.31e-3 | yes |
| latex-medium | 60° | 0.001 | 1.201 | 0.061 | 97.09° | 4.88e-3 | yes |
| latex-thick | 60° | 0 | 0.533 | 0.026 | 128.30° | 4.96e-3 | yes |
| tissue | 90° | 0 | 0.096 | 0.001 | 91.57° | 3.83e-3 | yes |
| tissue | 90° | 0.001 | 0.046 | 0.000 | 90.52° | 4.93e-3 | yes |
| printer | 90° | 0 | 0.010 | 0.000 | 90.17° | 4.91e-3 | yes |
| cardstock | 90° | 0 | 0.001 | 0.000 | 90.02° | 3.30e-3 | yes |
| latex-thin | 90° | 0 | 4.484 | 0.691 | 145.24° | 4.79e-3 | yes |
| latex-medium | 90° | 0 | 3.267 | 0.412 | 126.47° | 4.46e-3 | yes |
| latex-medium | 90° | 0.001 | 1.765 | 0.158 | 99.79° | 4.34e-3 | yes |
| latex-thick | 90° | 0 | 0.958 | 0.073 | 103.72° | 4.22e-3 | yes |
| tissue | 120° | 0 | 0.137 | 0.002 | 62.19° | 4.57e-3 | yes |
| tissue | 120° | 0.001 | 0.989 | 0.036 | 76.64° | 3.65e-3 | yes |
| printer | 120° | 0 | 0.015 | 0.000 | 60.24° | 4.36e-3 | yes |
| cardstock | 120° | 0 | 0.002 | 0.000 | 60.03° | 4.12e-3 | yes |
| latex-thin | 120° | 0 | 5.797 | 0.941 | 115.79° | 4.94e-3 | yes |
| latex-medium | 120° | 0 | 4.633 | 0.684 | 99.63° | 3.72e-3 | yes |
| latex-medium | 120° | 0.001 | 4.441 | 0.652 | 94.47° | 4.06e-3 | yes |
| latex-thick | 120° | 0 | 1.639 | 0.176 | 79.22° | 4.24e-3 | yes |
| tissue | 150° | 0 | 0.183 | 0.003 | 32.77° | 4.46e-3 | yes |
| tissue | 150° | 0.001 | 1.535 | 0.071 | 51.84° | 4.98e-3 | yes |
| printer | 150° | 0 | 0.019 | 0.000 | 30.31° | 4.18e-3 | yes |
| cardstock | 150° | 0 | 0.002 | 0.000 | 30.04° | 4.25e-3 | yes |
| latex-thin | 150° | 0 | 10.198 | 1.511 | 43.10° | 4.69e-3 | yes |
| latex-medium | 150° | 0 | 9.143 | 1.357 | 42.91° | 4.65e-3 | yes |
| latex-medium | 150° | 0.001 | 6.909 | 0.900 | 61.75° | 4.78e-3 | yes |
| latex-thick | 150° | 0 | 4.352 | 0.489 | 49.03° | 4.37e-3 | yes |
