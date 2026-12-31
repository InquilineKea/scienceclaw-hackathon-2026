# Molecular → coarse-grained structural transfer: executed CPU pilot

**Result:** a fixed pooled source prior improved structural marginal prediction relative to estimating the same harmonic law from one or two short target windows. However, frozen source-only prediction was **better** than either adapted estimate globally. Thus the archive supplies a useful structural prior and an informative negative result for the chosen adaptation rule; it does not establish practical adaptation beyond the best baseline.

## Actual archive and evaluation units

[Original 4-bead calibration notebook](https://inquilinekea.github.io/scienceclaw-hackathon-2026/notebook/collagen-atomistic-lammps-calibration-pilot/index.html) · [Original ZIP](https://snt5382-research-downloads.stochasticcockatoo.chatgpt.site/collagen_lammps_calibration.zip). SHA-256 `625f1ce665c9cdf1e041c1cdd264e7d6ca046baab8ff720d282beae8072cc2f5`. All 113 members listed in the original hash manifest verified. The in-memory analysis used the 12 actual projected atomistic arrays, each containing 101 successive frames (0–20 ps), 4 equal-Cα-centroid beads. Four hydroxylation contexts, three replicas apiece. The original study mapped residues 2–4, 5–7, 8–10, 11–13. No synthetic target labels, new MD, paid GPU or hydrated crosslink coefficients were used.

## Split and comparator

For each target hydroxylation condition and held-out target replica, withhold the entire condition from source, and additionally remove the matching replica index from other conditions. Six source windows remain (three other conditions × two replicas). Neither held-out target trajectory nor any of its frames enters fitting. m=1 uses each eligible target adaptation replica in turn and averages within the held-out test replica; m=2 uses both. m=0 target-only is undefined. The 12 held-out replica windows are weighted equally. Fold permutations reuse the same data, not independent trials.

All methods fit the original physical marginal family `p(q) ∝ J(q) exp[-K(q − q0)²/(kB T)]`, with `J=r²` for three lengths and `J=sin(theta)` for two angles, at 310 K, using 640-node quadrature and bounded least-squares moment matching. The analytic distribution is scored against held-out atomistic coordinates. Source-only pools equally over six source windows. Target-only pools m target windows. Source-adapted combines source and target moments as **one fixed aggregate source pseudo-replica** with m target windows. The weight is not tuned on target test data. This is moment-based empirical-prior adaptation, not neural transfer. It uses the same estimator and physical model family for all three.

## Numerical results

Mean normalized marginal W1 in units of source within-window RMS SD (lower is better). Each coordinate is divided by its fold's source-only scale, common to all methods. W1 approximates the continuous predicted quantiles versus empirical target quantiles at midpoint probabilities. Independent marginal scores are averaged over five coordinates and then over held-out whole windows. 

| Target adaptation windows m | Source-only | Target-only | Source-adapted | Gain vs target-only | Improved held-out windows |
|---:|---:|---:|---:|---:|---:|
| 0 | 0.5559 | — | — | — | — |
| 1 | 0.5559 | 0.7508 | 0.5986 | 20.28% | 11/12 |
| 2 | 0.5559 | 0.6654 | 0.5955 | 10.50% | 11/12 |

| Held-out condition | Source-only | m=1 target-only | m=1 adapted | m=2 target-only | m=2 adapted |
|---|---:|---:|---:|---:|---:|
| HYP_none | 0.4957 | 0.7956 | 0.6012 | 0.6859 | 0.5985 |
| HYP_partial_distributed | 0.5741 | 0.7557 | 0.6181 | 0.6947 | 0.6236 |
| HYP_partial_clustered | 0.4801 | 0.5620 | 0.4710 | 0.4901 | 0.4512 |
| HYP_native | 0.6737 | 0.8900 | 0.7041 | 0.7908 | 0.7087 |

At both m=1 and m=2, the source-informed result improves averaged W1 in all four hydroxylation domains and 11/12 held-out windows. But adaptation worsens global source-only performance: 0.5559→0.5986 (m=1), 0.5955 (m=2). The frozen source-only is particularly strong on lengths; target adaptation nevertheless improves angle W1 (0.02439 rad frozen, 0.02187 at m=1 and 0.02068 at m=2). Compared with target-only, angle and bond marginal errors both improve, but width-only normalized errors increase slightly (0.1926→0.2026 at m=1; 0.2103→0.2113 at m=2). Most of the overall W1 benefit is improved location, not improved width. Mean bond W1: 0.12257→0.09339 Å (m=1), 0.11002→0.09564 Å (m=2). Angle W1: 0.02522→0.02187 rad (m=1), 0.02184→0.02068 rad (m=2). This is a useful signal for the next test of selective coordinate-specific priors, not confirmation that those priors already work.

Mean scaled W1 on first/last target half windows, respectively:
- m=1 target-only 0.7838 / 0.8699; adapted 0.6536 / 0.7690.
- m=2 target-only 0.7188 / 0.8090; adapted 0.6612 / 0.7655.
- source-only 0.6089 / 0.7309.

All fitted coordinate checks had solver success and moment residual norm ≤0.25 (the stated pilot criterion). Boundary fits remain: at m=1 target-only 6/120 and source-adapted 11/120; at m=2 target-only 4/60 and adapted 7/60. Source-only unique fits 6/60 at boundary. These constrained fits do not validate the harmonic law. Source-only duplicate evaluations across adaptation options are not new fits or evidence.

## Decision and next experiment

The pooled archive is useful as a conservative structural prior relative to scarce target data. Do **not** claim a useful adaptation procedure overall: zero-shot transfer already beats it. Data are four related short peptide contexts, not independent conformer starts or unseen physical specimens; only 20 ps of reference sampling per window, and the original diagnostics reported 39/60 substantial within-window drift events. No inferential confidence interval is appropriate. Coupled coordinate covariance and independent mechanics were not tested; the 4% extension forces in the original ZIP were CG model outputs, not independent atomistic labels. The next decisive test is independent starting conformers and longer trajectories, then a matched target-budget comparison of a coordinate-sensitive source prior against pooled source-only and target-only fits. No hydrated crosslink law may enter the network while its separate gates remain failed.

## Reproduce

`python -m pip install numpy scipy` in an appropriate isolated Python environment if dependencies are absent. `python run.py --compact > results.json`; `python run.py --csv > fold_results.csv`. Full coordinate parameter and score receipts are printed by `python run.py`. Existing exact archive can be supplied via `--archive file.zip`; SHA-256 is enforced. Run scores can vary slightly with numerical library version. The archived source is downloaded into memory only.
