# Material design search transfer: actual H100 warm-start benchmark

**Evidence:** new dimensionless CPU simulation; no material synthesis, physical validation, new GPU rental or learned universal material law. This is optimizer *initialization reuse*, a limited form of cross-task knowledge transfer, not trained neural adaptation.

## Source and protocol

We downloaded the original public H100 workbook [source](https://humanavianaisymbiosis.wordpress.com/wp-content/uploads/2026/10/programmable-materials-h100-results.xlsx), 4,472,261 bytes, SHA-256 `cbc66cfe02ba5972c06ce6cb0abb7cfaab15459836b257d7fb5b6f7897521238`. The Candidates sheet has 20,480 rows from four methods and five seeds. Chose the lowest source score candidate in each method/seed group (20 champions), ranked solely by original score. Replayed all 20 on the exact original 16-site ring with 1200 Euler steps; maximum absolute difference over all 7 archived metrics 1.212e-13. No source row contains any of the new task labels.

The original model U = Σᵢ[kᵢ(xᵢ²−1)²/4 + J(xᵢ−xᵢ₊₁)²/2 − (α fᵢ+b)xᵢ], kᵢ = k(1+g cos(2θᵢ)), dx/dt = −∇U. Use exactly the archived 8 parameter bounds, pulse time, shape/reset loss and scalar score = error + .025 dose + .03 material proxy. Dose and proxy are not physical joules or manufacturing costs. Change only the stimulus wave/target mask (positive sign) and, for one task, topology. The architecture barrier field remains fixed in source coordinates. For the chorded task use ring plus opposite-node edges with all coupling weights 2/3, maintaining total coupling weight per node = 2J.

Four target conditions not in the source workbook: rotated contiguous phase π/4, two islands cos(2θ+π/10), three islands cos(3θ+π/7), same three islands with opposite chords. Five independent RNG seeds (101,202,303,404,505) reused for paired methods. The warm method evaluates 20 source-only champions + 12 common target LHS candidates; cold method evaluates 32 target LHS candidates (the first 12 are identical). Both then use exactly the same target-adaptive policy: 3 stages of 32 evaluations, top 8 score-ranked parents, 25% fresh random proposals, Gaussian mutation with standard deviation 12% of each bound span clipped to bounds. Controls: 128 LHS random and 64 material/architecture/process then 64 stimulus sequential, using the same original BASE. All 80 combinations receive **128 target screening simulations each (10,240 total)**. The 20,480 historical source evaluations are sunk, not counted as free if creating a new source corpus. No optimizer parameters were tuned from the new target scores. The 4 target conditions are separate deterministic tasks but only one original source family; 20 task-seed pairs do not represent 20 independently sampled materials.

## Results — matched target screening budget

| Task | Source warm | Target cold | Random LHS | Sequential | Score decrease vs cold | Paired wins |
|---|---:|---:|---:|---:|---:|---:|
| Rotated contiguous | 0.03434 | 0.05102 | 0.05867 | 0.05231 | 32.7% | 5/5 |
| Two islands (π/10) | 0.04616 | 0.06761 | 0.07894 | 0.06687 | 31.7% | 5/5 |
| Three islands | 0.03599 | 0.05587 | 0.06444 | 0.05433 | 35.6% | 5/5 |
| Three islands + opposite chords | 0.03744 | 0.06593 | 0.07078 | 0.05884 | 43.2% | 5/5 |

Warm-start won all 20 paired runs by the archived combined score. In each task the mean best score after **16 warm evaluations** was already below the cold mean best score after 128. This is evidence of target evaluation efficiency in these synthetic tasks, conditional on an already-paid archive; it does not imply a 8× overall compute reduction or general transfer to different material physics.

| Task | Method | Score | Error | Dose | Material proxy | Perturb passes |
|---|---|---:|---:|---:|---:|---:|
| Rotated contiguous | H100 source warm | 0.03434 | 0.00648 | 0.49140 | 0.51927 | 40/40 |
| Rotated contiguous | Target-only adaptive | 0.05102 | 0.00810 | 0.75375 | 0.80248 | 40/40 |
| Rotated contiguous | Random LHS | 0.05867 | 0.01132 | 0.79908 | 0.91250 | 40/40 |
| Rotated contiguous | Sequential | 0.05231 | 0.00444 | 0.70750 | 1.00593 | 40/40 |
| Two islands (π/10) | H100 source warm | 0.04616 | 0.00989 | 0.64934 | 0.66780 | 40/40 |
| Two islands (π/10) | Target-only adaptive | 0.06761 | 0.01615 | 0.94890 | 0.92465 | 40/40 |
| Two islands (π/10) | Random LHS | 0.07894 | 0.02290 | 1.07625 | 0.97105 | 40/40 |
| Two islands (π/10) | Sequential | 0.06687 | 0.01449 | 0.77159 | 1.10294 | 40/40 |
| Three islands | H100 source warm | 0.03599 | 0.00650 | 0.59849 | 0.48426 | 40/40 |
| Three islands | Target-only adaptive | 0.05587 | 0.00674 | 0.80271 | 0.96872 | 40/40 |
| Three islands | Random LHS | 0.06444 | 0.00561 | 0.97335 | 1.14992 | 40/40 |
| Three islands | Sequential | 0.05433 | 0.00744 | 0.55172 | 1.10336 | 40/40 |
| Three islands + opposite chords | H100 source warm | 0.03744 | 0.00878 | 0.48812 | 0.54866 | 40/40 |
| Three islands + opposite chords | Target-only adaptive | 0.06593 | 0.00299 | 1.35041 | 0.97274 | 40/40 |
| Three islands + opposite chords | Random LHS | 0.07078 | 0.00974 | 1.23170 | 1.00836 | 40/40 |
| Three islands + opposite chords | Sequential | 0.05884 | 0.00919 | 0.61408 | 1.14306 | 40/40 |

The combined score is not the sole scientific objective: target-cold on the chorded task has pure error 0.00299 vs warm 0.00878; the latter spends much less dose and material. Sequential on rotated contiguous and random on three-islands likewise have lower nominal error than warm. These are concrete tradeoffs, not a universal winner. All 640 postselection perturbation checks (±5% barrier/sensitivity/coupling/amplitude, ±.025 bias, eight per selected design) met error ≤.1, but the tolerance is loose and all methods pass, so not discriminatory. Max refinement error delta 7.989e-5 across 80 selected designs, below archived .01 check. Perturbed draws never used to select designs. The original best source design was evaluated on each target only as a separate diagnostic (four evaluations), not a screening budget advantage. Exact per-seed curves and Pareto-front bounds/counts in results.json and curves.csv; not claiming Pareto dominance or statistical significance.

## Numerical ambiguity audit — preserve initial run

The initially specified two-island phase π/8 lands on cos≈0 at four sampled sites, and positive vs negative sign depends on floating-point roundoff. The first full run was completed (10,240 evaluations, original output exceeded capture length), and the first-run ambiguous two-island task was re-executed deterministically from the same script/seeds with compact result output. The reproducible replay is `phase-pi8-audit.json` and `audit_phase_pi8.py`; other three tasks have unchanged inputs and their outputs are reproduced in results.json. The corrected π/10 phase avoids zero-crossings and is a post-first-run numerical correction, so **not a fresh preregistered task**. Do not treat it as independent confirmation. The original ambiguous result was warm score 0.06129 vs cold 0.07945, 5/5 warm wins; it is explicitly retained, not silently replaced. Main interpretation also holds in the three unambiguous original tasks (15/15 paired wins). The first full run and corrected rerun are separate compute records; don't count the overlapping trials as added independent replicates.

## Next decisive test

Hold genuinely different material-response law and task family out, not merely a modified wave or graph. Use a target with deformation-dependent coupling, time-varying control and an explicit energy/recovery constraint; compare frozen source-only, warm-start, equally informed physical heuristic, and target-only surrogate with equal evaluations across diverse task seeds. Sweep fixed prior mix (0/4/8/16/20 source champions) and include a mechanism-matched heuristic control (low dose and weak coupling), because this run cannot say whether source knowledge beyond that heuristic drives gain. Record negative transfer, calibration, exact target evaluation counts and source amortization. Do not prioritize another H100 until the source-domain dependence is resolved.

## Reproduce

Python 3 + numpy/openpyxl, no new package install in executed environment. `python design_transfer.py > results.json`; `python audit_phase_pi8.py > phase-pi8-audit.json`. Network used only to retrieve the already-published original workbook and verify hash. `index.html` renders numerical results and screening curves. No raw private files included.
