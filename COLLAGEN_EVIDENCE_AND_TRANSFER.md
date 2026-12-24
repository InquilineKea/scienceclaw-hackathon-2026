# Collagen evidence and transfer: what the simulations establish

This ScienceClaw hackathon project was followed by AI-assisted simulation, numerical checks and empirical-data comparisons. The distinction is important: execution and internal numerical agreement support the implementation; prediction of independent measurements supports transfer to a real material. They are not equivalent.

## 1. A measured-field comparison worth following up

The [nonlinear 3D benchmark](collagen-nonlinear-heldout/REPORT.md) uses measured image-derived collagen displacement vectors, conditional on observed boundary motion. The following values were independently **recomputed from the eight archived octant RMSEs** in [results.json](collagen-nonlinear-heldout/results.json): equal-octant MSE is the mean of eight squared octant RMSEs. The underlying solver or image-correlation analysis was not rerun.

| Model | Equal-octant MSE (µm²) | RMSE (µm) | MSE change vs. harmonic | Octants improved |
|---|---:|---:|---:|---:|
| Harmonic interpolation | 1.128137 | 1.062138 | baseline | — |
| Matched finite-geometry control | 1.601789 | 1.265618 | +41.99% | 2/8 |
| Compression-softening ("buckling") surrogate | 0.772985 | 0.879195 | −31.48% | 8/8 |
| Irreversible lengthening ("sliding") surrogate | 1.711753 | 1.308340 | +51.73% | 2/8 |
| Combined surrogate (prospectively designated primary family) | 0.805691 | 0.897603 | −28.58% | 8/8 |

The compression-softening arm gives the lowest descriptive test error; the combined arm remains the predesignated primary comparison. Do not reselect the primary model on the test outcome. The guarded local-strain NRMSE is 0.604762 (harmonic), 0.530915 (compression softening), and 0.533428 (combined), derived from the same displacement estimates, not independent strain measurements.

**Transfer limit:** Pos008 was inspected during the earlier linear benchmark and reused when developing the nonlinear study. This is a conditional, adaptively reused comparison, not a fresh unseen specimen. The 4,355 eligible displacement vectors and eight octants are correlated observations rather than independent biological replicates. Boundary motion was supplied to every model; this is not prediction of cell traction from first principles. Homogeneous stiffness scaling is not identifiable from displacement-driven mechanics alone. The directional continuum is not a reconstructed collagen fiber graph. Better error does not establish actual microscopic buckling or sliding, let alone chemistry, aging or tissue safety.

[Original protocol](collagen-nonlinear-heldout/PROTOCOL-FROZEN.md) · [Numerical controls](collagen-nonlinear-heldout/numerical-controls.json) · [Measured images and experimental study](https://doi.org/10.1038/s41567-024-02632-8).

A numerical qualification nuance: the specified ≤2% work-balance test is **terminal**, not a guarantee at every increment. The combined primary trajectory's first-step relative discrepancy is 14.27%, falling to 0.729% at its final step. The step and angular refinements support the final-field comparison. They do not validate every intermediate increment; the finite Hessian screen is not proof of global stability.

## 2. Bulk rheology: empirical calibration, not accurate new-batch prediction

The earlier [rheology calibration](https://humanavianaisymbiosis.wordpress.com/2026/10/31/collagen-matrix-calibration-h100-rheology-results/) fit ten bovine type-I gel sweeps. Primary held-out complex-modulus normalized RMSE was 0.498 (Kelvin–Voigt), 0.536 (standard linear solid), and 0.528 (fractional Kelvin–Voigt). This is same-study cross-validation; concentration extrapolation and between-file variability are substantial. Frequency points are not independent specimens.

A distinct [batch-separated nonlinear-rheology test](collagen-measured-3d-validation/REPORT.md) gave stress NRMSE 0.686 versus 0.697 for the linear comparator at 1.2 mg/mL on batch C (approximately 1.7% relative error reduction, with −8.88 Pa mean bias). This is weak quantitative transfer, not a strong validation. Its spatial test was separate: selected linear elasticity lost to harmonic interpolation (1.174 vs 1.062 µm). Neither dataset is demonstrably paired with the other at the specimen level.

## 3. Mechanistic conditional results and genuine negative controls

- [Matched-stiffness network relaxation](https://humanavianaisymbiosis.wordpress.com/2026/10/31/matched-stiffness-collagen-network-relaxation-h100-results/): the 2D clustered-vs-uniform contrast survives some numerical checks and constitutive regimes, but small-strain modulus matching is a normalization, not complete matching of microscopic properties. Internal time units and stress scaling are not measured collagen time constants or pascals. A common scalar relaxation law produces identical normalized retention; therefore architecture alone does not necessarily yield different relaxation.
- [Finite attachment springs](https://humanavianaisymbiosis.wordpress.com/2026/10/31/organoid-finite-attachment-springs-shell-patch-followup/): weak attachment can conceal dispersed damage in the overall force readout. This has a transferable **measurement-design lesson**, not a universal biological threshold. Thin-layer shell removal differs from localized damage within the synthetic common-graph model, but thick-layer rankings can nearly tie. Four seeds do not establish population-level behavior.
- [Bovine-scaled 3D comparison](collagen-3d-bovine-calibration/README.md): 160 final cases recovered; zero of 80 refinement pairs satisfy the strict numerical tier, 58 are conditional when marginal curvature is retained, and only three qualify resolved-peak endpoints additionally. Treat strain-cap work as capped work, not fracture toughness. The geometry is synthetic; scaling to measured bulk response does not establish measured fiber topology.
- [Dityrosine transfer audit](collagen-3d-bovine-calibration/campaigns/CAMPAIGN2.md): 78/78 wet deformation states accepted and six references completed; **zero of three paired hydrated laws were admissible for transfer**. The energy/force-Hessian inconsistency and fit-window instability mean the hydrated constitutive bridge remains unvalidated. The modeled intramolecular peptide loop is not an experimentally established interfibril junction. Dry conditional scenarios do not rescue hydration, relaxation, or aging predictions.
- [Negative stiffness-memory check](https://humanavianaisymbiosis.wordpress.com/2026/10/31/collagen-setpoint-scar-negative-model-check/): the apparent setpoint in the tested reduced model followed the imposed upper bound, with positive residual remodeling drive there. This is not a defended interior equilibrium or proof of biological memory.

## 4. What carries beyond the simulations?

The **supported conceptual transfer** is that one bulk modulus does not determine all local strains, time responses, or failure behavior, and that boundary compliance can obscure material changes. These are physically plausible design principles; the literature already establishes important roles for [stress-dependent network stiffening](https://doi.org/10.1073/pnas.1504258112), [strain-dependent relaxation](https://doi.org/10.1073/pnas.1523906113), and [connectivity/plasticity in fracture](https://doi.org/10.1073/pnas.1920062117). This project explores particular controls and comparisons, not the first discovery of these general mechanisms.

The **not yet established transfer** is quantitative prediction of hydrated collagen chemistry, measured fiber topology, real-tissue toughness, mechanotransduction, aging, or species robustness. YAP and transcriptional scores are model surrogates rather than measured signaling.

## 5. The next genuinely discriminating benchmark

1. Obtain hydrated 3D fiber paths, junction adjacency, geometry and specimen identifiers, matched with independent bulk and local mechanics. Do not silently equate separate imaging and rheology datasets.
2. Freeze model family, boundary/force assumptions, constitutive parameters, preprocessing, and scoring before accessing a new specimen or batch. Test the compression-softening-only candidate, combined candidate, linear/affine and harmonic baselines on genuinely uninspected data.
3. Measure absolute force, displacement and strain independently where possible; compare both full rate-dependent stress curves and local fields at matched measurement resolution. Include uncertainty, repeat specimens and prevent treating spatial vectors as independent replication.
4. Advance molecular-to-network chemistry only after matched hydrated force/energy consistency, independent reference calculations, conformational uncertainty, and an energy-consistent fiber-scale map pass. Leave coefficients unset otherwise.

The strongest result at present is a **limited measured-field prediction improvement under supplied boundaries**; the strongest scientific value is identifying which mechanisms and measurement choices deserve a new controlled experiment. The portfolio should describe the work as a ScienceClaw-origin, AI-assisted computational research program with these limits, not validated tissue or anti-aging research.
