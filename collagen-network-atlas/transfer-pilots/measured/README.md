# Measured collagen response transfer pilot — retrospective, bounded

## Verdict

**Limited model-parameter transfer, with negative and baseline-dependent transfer.** A source-informed nonlinear shape prior reduces held-out high-strain error relative to the *same* target-only regularized model at 2–38 observed low-strain points per target curve; at one point it makes prediction worse for all three concentrations. The simple through-origin linear law remains competitive and wins at C0.6 and C1.2 for all tested budgets. The source-informed model wins against it at C2.4 for budgets 2–16 only. This is not an established independent-batch or ML transfer-learning success.

## Source, provenance and actual split

* Actual aggregate mean shear stress observations from Böhringer et al., Nature Physics 2024 ([DOI](https://doi.org/10.1038/s41567-024-02632-8), Extended Data Fig. 2).
* Archived `docs/measured-3d/report-data.json`, commit `d5eaa0b1a1ced7251bbdf380724ec1073094c3b1`, Git blob `23b60b1ab027f853826a281bfd12b9dcc31f858f`; 9 batch×concentration curves × 60 log-spaced strain points, measured mean stress and SEM. The archived curves are *sampled means*, not raw individual specimens. This is the archived 0.005–0.19 shear strain data, not the distinct later 0.005–0.295 calibration.
* Freeze before this new fit: protocol and executable committed to independent branch `transfer-pilot-measured` at `412a219c85ddf8ee6819de9fd69e460543b79b79`. C and its outcomes were historically examined; this is **retrospective**.
* A+B source = 6 complete curves, 360 observations; target batch C = 3 curves, 180 observations. Each curve has 38 points at γ ≤ .05 for adaptation and 22 fixed untouched higher-strain points for evaluation. Every budget uses the same test indices. Budget m counts *correlated strain readouts per curve*, not independent gel samples. Three concentrations are not three independent gel batches.
* Nested sample order fixed before results: first largest low-strain point, then smallest, then farthest unchosen index (ties lowest). No tuning using C higher-strain target labels. All three concentrations share the identical strain grid.
* Core script was executed in the hosted V8 runtime against the fetched archived observations; the supplied Node CLI independently checks Git blob SHA before running the identical core, saves full JSON. No rented GPU or paid compute.

## Representation and matched models

Fit log secant modulus using (t=(\gamma/.19)^2), (\sigma(\gamma)=\gamma\exp(a+bt+ct^2)). This is a small smooth empirical surrogate with positive stress; it is not a verified collagen constitutive law. For each matching concentration, independently fit A and B using all 60 source points, then average the coefficients. Objective is sum of squared log-secant residuals plus `λ[(b−b_prior)^2+(c−c_prior)^2]`, λ=.01, intercept unpenalized. Both target-only and source-shape adapted models have the same class, observed adaptation points and λ; target-only prior center is zero on b,c, source-adapted uses mean source b,c. Intercept is always learned from target readouts (m>0). The zero-budget source-only model uses average full source coefficients. Physics controls fit `σ=Gγ` using either raw-stress least squares or log secant modulus. The prior archived nonlinear prediction has a different class/source selection and is reference-only.

Metric: per-curve RMSE divided by observed **higher-strain** stress range, then equal-concentration macro mean. Secondary RMSE Pa, bias, endpoint %, log RMSE, and analytic monotonicity of the model across the whole 0.005–0.19 range: sign factor (1+2bt+4ct^2\ge0). Monotonicity is only a minimal physics sanity gate, not stability or material validation. No SEM weighting or iid CIs. All fitting and target indices, coefficients, predictions and per-curve metrics preserved.

## Results

Frozen source-only macro NRMSE **63.16%**; archived semi-affine reference **60.32%** (different model). Adaptation substantially improves over these zero-budget baselines, but the scientifically decisive comparison is the same-class target-only plus simple physics.

|Low-strain points per curve|Target-only NRMSE|Adapted NRMSE|Linear raw LS NRMSE|Linear log LS NRMSE|Gain (absolute pp)|Better than target-only|Better than raw linear|Monotonic adapted|Monotonic target-only|
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|1|15.86%|33.14%|15.86%|15.86%|-17.28|0/3|0/3|3/3|3/3|
|2|24.44%|16.38%|16.10%|28.17%|8.06|3/3|1/3|3/3|0/3|
|4|26.47%|14.35%|18.51%|33.61%|12.12|3/3|1/3|3/3|0/3|
|8|31.00%|20.74%|21.64%|33.70%|10.27|3/3|1/3|2/3|1/3|
|16|36.24%|24.46%|25.06%|35.28%|11.78|3/3|1/3|1/3|0/3|
|38|51.09%|40.98%|24.06%|33.66%|10.11|3/3|0/3|1/3|0/3|

The 4-point budget is shown as a descriptive example, *not selected as optimum for prospective use*:

|C concentration (mg/mL)|Target-only|Adapted|Raw linear|Relative gain vs target-only|
|---:|---:|---:|---:|---:|
|0.6|20.85%|11.43%|9.14%|45.18%|
|1.2|30.77%|21.88%|8.10%|28.90%|
|2.4|27.79%|9.73%|38.29%|64.97%|

At m=4, the adapted mean NRMSE falls from 26.47% to 14.35% (45.8% relative improvement vs target-only); mean vs raw linear 18.51% →14.35%. But only C2.4 beats linear; C0.6 and C1.2 degrade. 3/3 adapted curves are monotonic at m=4, while 0/3 target-only models are; this suggests an informative source regularizer, not robust physical validation. At m=1, negative transfer across all 3. At m=8,16,38 some adapted curves are nonmonotonic. More low-strain points do not monotonically improve extrapolation: the low-strain shape is weakly informative about the held-out regime.

## Sensitivity: macro absolute gain in NRMSE percentage points

Positive = source-adapted lowers error vs same-class target-only. λ sensitivity and whole-batch holdout rotation were frozen as secondary comparisons; no λ selection using target outcomes.

|Held batch|λ|m=1|2|4|8|16|38|
|---|---:|---:|---:|---:|---:|---:|---:|
|Batch C|0.0025|-18.46|10.16|12.37|7.75|10.80|10.71|
|Batch C|0.04|-13.75|-6.21|-4.88|-2.78|-0.58|10.97|
|Batch A|0.01|-1.39|5.11|4.87|3.58|2.87|1.16|
|Batch B|0.01|-7.50|4.21|4.66|3.86|3.32|2.36|

With λ=.0025 the C source prior improves the same-class comparator for m≥2, but raw linear wins all three concentrations for those budgets. With λ=.04 C mean gain is negative at 2–16 points, positive at 38. Held-batch A and B at λ=.01 do not beat raw linear at m≥2 (0/3 for all these budgets). So the apparent source benefit is sensitive to regularization and target batch and does not generally outperform simple physics.

## What knowledge survived?

The source shape prior provides some leverage over unconstrained low-strain extrapolation, particularly C2.4, and can prevent a nonmonotonic surrogate at certain budgets. The source modulus magnitude does not transfer without target adaptation; source-only error >60%. Low-strain points do not identify higher-strain shape, so the source prior can harm 1-point predictions or enforce inappropriate curvature. This isolates an informative but conditional prior rather than proving learned constitutive transfer. No claim of genuinely new target sample efficiency, general biological mechanism, or improved performance from a large neural model. Recipe-level independent preparation and specimen labels are missing.

## Next gate

Prespecify a fresh independent batch with full curves and replicate histories (same protocol and preparation metadata); choose λ and primary sample budget using training batches only, predefine monotonic physically admitted family and evaluate source-initialized vs target-only and raw linear at identical target-measurement budgets. Use group-level rather than pointwise uncertainty, collect genuinely independent gels before confidence intervals. A fresh batch may reverse the observed benefit.

## Reproduce

From repo root, `node transfer-pilots/measured/run.mjs` (Node.js standard library only). Protocol, core, and raw input SHA frozen in the branch. `results.json` contains every fit and sensitivity; `results.csv` has one row per model/budget/curve. No new measurements were made.
