# Bioelectric pattern transfer: first bounded synthetic pilot

**Archive recovery update (2026-12-31):** [Original saved GPU2 outputs and exact member checksums](https://github.com/InquilineKea/scienceclaw-hackathon-2026/tree/main/recovered-data/bioelectric-h100-gpu2) are now available. 768 networks, 62,208 summary records, actual/shuffled/uniform resting maps of shape 768 × 16 × 16. These are saved fields rather than full time histories for all conditions. The following report describes the earlier surrogate pilot and has not been recomputed.


**Outcome: no distinct learned cross-domain transfer advantage established.** Strong regularization makes a sensible source prior look advantageous; a near-unregularized target-only fit narrows that gain substantially. A prior derived from the exact source equations works essentially as well as the data-learned source prior. This is a new, dimensionless mechanistic surrogate, not a reconstruction of the historical H100 simulation, a new experimental biology dataset, or an inference about human senescence.

## 1. The actual H100 transfer blocker remains

The archived [November 1 H100 report](https://inquilinekea.github.io/scienceclaw-hackathon-2026/notebook/2026/11/01/collagen-stiffness-bioelectric-ageing-levin-lens-h100/index.html) reports 768 collagen network realizations, 197,376 cell conditions, 62,208 voltage sheets, gap junction laws (constant/prestress-opened/stress-closing), actual/shuffled/uniform stiffness fields, 10% or 25% flips and information metrics. It reports no data/code download link (only a significance figure and literature). The 19-archive [recovery catalog](https://inquilinekea.github.io/scienceclaw-hackathon-2026/recovered-data-catalog.json) contains organoid mechanics and calibration records but no identified bioelectric/voltage archive. GitHub code searches for bioelectric, voltage and Moran returned no hits; repository search identified no distinct raw bioelectric repo. Targeted cloud workspace and shared-directory filename searches did not locate the arrays; the original local machine was offline. Drive metadata search did not identify a matching raw dataset. These are bounded negative findings, not evidence the files never existed.

The historical H100 report says the output files were hash checked, but their exact array schema, per-network/seed IDs and original executable were not independently recovered here. Its aggregate results (none of 162 ageing comparisons reproduced all four keratinocyte features; 10,245/62,208 sheets retained a written pattern) cannot be reverse-engineered into thousands of independent training observations. **Real archived transfer remains blocked pending raw artifacts.** The proposed next analysis therefore remains the same.

## 2. A new explicit surrogate, not the archival model

This pilot takes only publicly described qualitative ingredients and specifies them independently. Nothing in the archive establishes this cubic equation or its numerical parameters. On a 12×12 periodic sheet with four nearest neighbors:

```
T_i = S_i/(1+S_i²)
dv_i/dt = a v_i - b v_i³ + h(T_i-0.28)
          + D Σ_j (v_j-v_i)
          + η l Σ_j [(T_i+T_j)/2] (v_j-v_i)
```

The sign convention is l=0 constant, +1 traction-opened, −1 traction-closed. Units are dimensionless. The restoring cubic gives bistability near zero bias; diffusion is symmetric. No voltage-to-matrix feedback, ATP budget, real channels, absolute voltage, cell identity, chemical kinetics or tissue mechanics. Source θ=[a,b,h,D,η]=[1.05,1,.18,.23,.13]; target θ=[.94,1.06,.25,.16,.15]. Edge coupling D+η l (T_i+T_j)/2 is positive for the specified parameters (T≤0.5). Truth uses RK4 with two .02 steps per .04 stored interval, forecast uses RK4 step .04; every trajectory runs 100 pre-hold steps and 100 post-flip steps. The known-target oracle is an integration check, not a competitive learner.

## 3. Independence and target budget

| Role | Whole sheets | Field IDs | Junction law | Pattern |
|---|---:|---|---|---|
| Source | 16 | 1000–1015 | constant/open alternating | vertical |
| Target calibration | 8 | 3000–3007 | closing only | horizontal |
| Target test | 16 | 5000–5015 | closing only | quadrant/diagonal alternating |

Source landscapes are smooth seeded trigonometric/random fields; target changes a spatial frequency as well as law and coefficient vector. Target evaluation starts at the known post-flip state. For each full calibration trajectory, a deterministic pseudorandom sampler observes 12 local stencil/time snapshots and a centered finite-difference derivative with added Gaussian noise SD .035. Source budget 48 observations per sheet (768 total); target budget m=1,2,4,8 independent sheets (12m observations). Both arms see precisely the same target observations, known law sign and traction features. **This is not inference of an unknown coupling law from voltage alone.** No test cells or snapshots are used for calibration. The target landscapes/patterns are new seeded cases, but still drawn from the same hand-designed family.

Fit the same five linear-in-parameter features by ridge to noisy local derivatives. Target-only penalty center zero; source-adapted penalty center the source-data estimate from 768 observations (λ=.001). Scales fixed at [1,1,.2,2,.7] (diagonal penalty λ×scale²). Compare source-only, known-equation source-parameter baseline, source-parameter prior adapted, constant-law baseline, frozen no-change state and exact-target numerical oracle. The first run used λ=.2 for adaptation. After observing a strong apparent gain I added λ=.001 equal-penalty sensitivity and a physically sensible source-parameter prior; these are **exploratory controls on the same test cases**, not a second untouched confirmatory test. The sample order, seeds, equations and other controls are deliberately unchanged. A new locked calibration-order/target-family replication is needed.

## 4. What the actual rollouts show

Mean of per-sheet RMSE over 100 forecast steps and 144 cells; all 16 forecasts completed at each setting. Smaller is better; no frame-level confidence intervals.

| Target sheets m | Observations | Target-only λ=.2 | Source-adapted λ=.2 | Target-only λ=.001 | Source-adapted λ=.001 | Known source θ prior λ=.2 |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 12 | 0.09599 | 0.03354 | 0.02014 | 0.02037 | 0.03352 |
| 2 | 24 | 0.07815 | 0.01310 | 0.01098 | 0.01031 | 0.01302 |
| 4 | 48 | 0.05579 | 0.01119 | 0.01261 | 0.01237 | 0.01110 |
| 8 | 96 | 0.04446 | 0.00658 | 0.00699 | 0.00671 | 0.00666 |

Frozen source-only RMSE 0.22926 versus persistence 0.18356; known source equation/θ without adaptation 0.22284. Constant-law omission 0.33782. Oracle mean RMSE 4.409e-9 and worst oracle sheet 4.996e-9 confirm numerical consistency within this synthetic model.

Under strong ridge, source prior wins 16/16 held sheets at every budget. But λ=.001 sensitivity yields m=1 mean transfer gain −0.000230 (6/16 wins), m=2 +.000672 (16/16), m=4 +.000233 (16/16) and m=8 +.000280 (16/16). These are small descriptive differences on the same family of test sheets. A weakly regularized target-only fit with one sheet already beats the strong-ridge source prior with one sheet. Moreover the known exact source-parameter prior adapted at λ=.2 is essentially tied with learned source prior (e.g. .00666 vs .00658 at m=8). Consequently the meaningful conclusion is **a physical prior can stabilize scarce target fitting; there is no distinct learned source-data advantage over a well-conditioned same-family target fit and physical prior in this test.** The λ=.2 headline alone would overstate transfer.

All truth states finite, 40 unique group seeds, no rollout divergence, all fitted vectors meet the simple positivity gate. Note only one fixed nested calibration order and one generated family were tested; no uncertainty interval over calibration tasks, and synthetic truth shares the feature library. To evaluate true feature/representation transfer, test unseen coupling functions, topology, unknown parameters, noise regimes, source families and independently chosen target calibration orders, using locked model selection on source validation or separate target validation.

## 5. Repair versus substrate tracking

Before a flip, a sheet is eligible only if its held state agrees in sign with the written pattern ≥90%. Each flip samples 25% of cells within both sign domains; score net restoration in sign agreement relative to immediate post-flip state and subtract unperturbed twin drift. The no-repair frozen state has exactly zero net restoration. Actual vs shuffled preserve identical stiffness marginals per seed; uniform uses the same mean. All 16 test sheets were eligible in each map condition.

| Map | Eligible/total | Mean net repair | Drift-adjusted | Positive sheets |
|---|---:|---:|---:|---:|
| actual | 16/16 | 2.52 pp | 2.52 pp | 15 |
| shuffled | 16/16 | 2.43 pp | 2.43 pp | 15 |
| uniform | 16/16 | 1.78 pp | 1.78 pp | 14 |

Actual−shuffled mean repair difference ≈0.087 percentage point. These modest sign-agreement changes are not regeneration or robust autonomy. The target numerical model contains no feedback from voltage to substrate; map control comparisons do not establish real biological mechanism. This directly preserves the historical lesson that clustered voltage and pattern retention are not sufficient evidence of adaptive repair.

## 6. Reproducibility and next decisive work

- `pilot.cjs`: regenerate deterministic simulation, model fitting, held-out rollout, repair controls and aggregate JSON with Node 18+ (`node pilot.cjs > results.json`).
- `results.json`: complete configuration, coefficients, metrics, per-sheet rollouts, repair controls, paired differences; no archived H100 arrays.
- `rollouts.csv` and `repair.csv`: tabular projections of actual newly executed numerical outputs.
- Raw historical H100 artifact acquisition: recover original executable/source and all voltage trajectories from the original machine/run archive. Verify source and data checksums, field/seed keys, law and pattern IDs, eligibility/failure flags, exact native units, time grids, actual/shuffled/uniform mapping and untouched target splits. Do not digitize plots into unlabeled training arrays. Only then compare a model trained on archival source trajectories against the same capacity target-only model at equal independent target budgets and true new physical/biological data.

No paid compute, no biological interventions, no private paths. Current results were executed as a bounded CPU-scale hosted JavaScript numerical experiment in this turn; no GPU jobs or historical raw-array substitutions. The original H100 findings remain unchanged.
