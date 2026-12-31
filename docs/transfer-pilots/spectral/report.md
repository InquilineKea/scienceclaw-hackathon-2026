# Adaptive spectral transfer pilot: location matters more than naive reuse

**December 31, 2026 — executed computational pilot, not validated material design.** Uses the prior 60-DOF Euler–Bernoulli beam lattice model. No paid accelerator run or measured material data. Prior solver Git blob: 1ad0debe99c3d5d66979db37d736215ce95a610e; repository base: d5eaa0b1a1ced7251bbdf380724ec1073094c3b1.

## Answer

- **Conditional zero-shot gain:** for fresh state-B lattice cases at rank 16, the reflected row-local source POD prior yielded 63.7% median-of-case-median error, versus 95.8% target low eigenvectors and 73.5% stronger target analytic local comparator. Paired median gain against low-mode baseline 32.1 percentage points (9/9 cases), against analytic local physics 10.2 points (6/9). This is a conditional source representation advantage, not useful absolute accuracy.
- **Important failure:** rank-16 source-local median-of-case-P90 error 118.7%, versus 88.3% analytic local modes. Completely held-out hybrid family: analytic local median 60.2% versus source local 85.3% (0/3 wins). No robust family transfer or tail improvement.
- **Rank 30:** naive global source POD was very poor (98.0% versus 44.3% target low modes). Reflected two-region local source POD with four calibration snapshots gave 49.6% versus 85.2% for equally ranked target-only low-mode adaptation (+28.4 pp median paired, 9/9); but the no-adaptation target low modes still gave 44.3% and analytic local modes 40.8%. Only 3/9 passed frozen-low-mode paired comparison at m=4. The source prior can rescue a bad adaptation procedure, but we did not demonstrate practical sample efficiency against strong physics controls.
- **Sparsity ceiling:** target physical eigenvalue-group k90 medians are 7–10 across the 18 cases; dominant group counts 30–40. A query-adaptive modal oracle captures rank-30 response with 8.3% median error on state B, while static rank-30 bases are far worse. Modal sparsity and transferable fixed-basis compression are different.

## Frozen split and mechanics

The model is the existing grounded linear beam lattice, 20 nodes (4×4 backbone and 4 satellites), x/y/rotation at each node. All geometries retain the same logical topology. Independent jitter seeds differ by only 0.04 coordinate units. Stiffness laws include uniform, seam, alternating, satellite and hybrid. All state-B targets are matched to 15% relative mass-normalized stiffness perturbation from A; dimensionless stiffness, mass and damping inherited from source. Positive grounding stiffness prevents rigid-body singularity.

Source: seeds 17/29/41, uniform/seam/alternating/satellite only, state A only, nodes x=0,1 and cardinal angles, 13 equally spaced frequencies in [0.35,3.50]. 2,496 complex source responses. Target: fresh seeds 53/67/79 × seam/satellite/hybrid × A/B gives 18 cases; hybrid held out as a family. Calibration uses x=2 ports, 16 predeclared complex snapshots; budgets 0,2,4,8,16. Test uses only x=3 ports at angles 30°/60° and 12 interleaved frequencies (96 per case, 1,728 distinct held test responses). Source and target geometry/state/ports separated. Test right-port locations are known inputs; their full responses never fit. No random split of correlated frequencies.

Every reduction uses **the exact target K** in projected Galerkin operator. This is a reduced representation experiment, not an unknown constitutive law or black-box output predictor. Mass-normalized q: A(ω)=K−ω²I+i0.12ωI, ΦᵀAΦ z=Φᵀf, û=Φz.

Complex responses normalized by joint real/imag norm before constructing real snapshot covariance. Target POD uses only m calibration phasors, including real and imaginary components; its directions come first before prior fill to rank. At m=0 contributes nothing. At m=16 for rank30, or m=8 for rank16, target snapshots occupy whole rank and all priors become identical. This identity check also shows why forced feature replacement can degrade baseline. Median and p90 use floor((n−1)p), first within each case, then lower order statistic across cases. Cases share three fresh independent jitter seeds; no confidence interval over correlated queries.

## Comparators and resource accounting

| Method | What it uses | Number of rank-r dictionaries |
|---|---|---:|
| Target physics | Target K lowest eigenvectors; target POD directions first for m>0 | 1 |
| Fixed source eigen | Canonical uniform state A eigenvectors weighted by source response contribution; target POD first | 1 |
| Source global POD | Covariance over all source phasors; target POD first | 1 |
| Reflected source POD | Exact logical x-reflection of source coordinates; ux and rotation signs reversed | 1 |
| Reflected source local POD | Separate upper/lower half source dictionaries selected by known port row | 2 |
| Target snapshots only | m complex responses only; rank ≤2m; not capacity matched until actual rank r | 1 |
| Analytic local physics | Full target eigendecomposition, no target response labels. Two region-specific eigenmode subsets ranked by analytic modal force response weight at cardinal angles and source-frequency grid, using known right-port locations. Held angles/interleaved frequencies unused. | 2 |
| Query-adaptive oracle | Full target eigenpairs and f,ω; top r target modes per query by analytic energy; not portable frozen basis | Varies per query |

Reflected local method uses twice the static basis storage of one global basis. Analytic local physics uses the same two dictionaries and full target eigensystem. No timing speedup or total memory advantage claimed; oracle uses full target eigenpairs. Report rank cost and adaptation label budget, not amortized cost. Reflection is a known geometry prior, so improvement cannot be attributed only to data-driven learning.

## Learning curves (all target cases; errors as percentages)

### State A, rank 16

| Target snapshots | Target-only + low modes | Fixed source eigen | Global source POD | Reflected global POD | Reflected local POD | Paired gain vs adapted target-only | Win cases |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 95.2% | 94.8% | 100.0% | 87.6% | 71.2% | 22.6 pp | 9/9 |
| 2 | 96.5% | 96.2% | 99.3% | 91.8% | 93.0% | 3.7 pp | 9/9 |
| 4 | 95.5% | 96.5% | 99.5% | 97.4% | 89.9% | 5.3 pp | 6/9 |
| 8 | 95.8% | 95.8% | 95.8% | 95.8% | 95.8% | 0.0 pp | 0/9 |
| 16 | 92.0% | 92.0% | 92.0% | 92.0% | 92.0% | 0.0 pp | 0/9 |

### State B, rank 16

| Target snapshots | Target-only + low modes | Fixed source eigen | Global source POD | Reflected global POD | Reflected local POD | Paired gain vs adapted target-only | Win cases |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 95.8% | 91.6% | 99.8% | 90.1% | 63.7% | 32.1 pp | 9/9 |
| 2 | 94.9% | 95.5% | 99.6% | 94.9% | 86.2% | 7.9 pp | 9/9 |
| 4 | 95.2% | 96.7% | 99.1% | 99.3% | 85.2% | 10.0 pp | 6/9 |
| 8 | 96.9% | 96.9% | 96.9% | 96.9% | 96.9% | 0.0 pp | 0/9 |
| 16 | 94.6% | 94.6% | 94.6% | 94.6% | 94.6% | 0.0 pp | 0/9 |

### State A, rank 30

| Target snapshots | Target-only + low modes | Fixed source eigen | Global source POD | Reflected global POD | Reflected local POD | Paired gain vs adapted target-only | Win cases |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 48.5% | 89.1% | 99.4% | 62.0% | 58.5% | -9.4 pp | 0/9 |
| 2 | 66.4% | 83.5% | 99.0% | 66.4% | 53.8% | 2.9 pp | 6/9 |
| 4 | 79.5% | 89.6% | 99.2% | 73.0% | 54.4% | 19.7 pp | 6/9 |
| 8 | 80.8% | 78.6% | 90.7% | 64.0% | 50.3% | 17.2 pp | 9/9 |
| 16 | 80.3% | 80.3% | 80.3% | 80.3% | 80.3% | 0.0 pp | 0/9 |

### State B, rank 30

| Target snapshots | Target-only + low modes | Fixed source eigen | Global source POD | Reflected global POD | Reflected local POD | Paired gain vs adapted target-only | Win cases |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 44.3% | 86.6% | 98.0% | 60.4% | 43.8% | -13.7 pp | 3/9 |
| 2 | 78.3% | 85.0% | 97.9% | 62.2% | 46.9% | 18.8 pp | 6/9 |
| 4 | 85.2% | 84.5% | 97.7% | 71.3% | 49.6% | 28.4 pp | 9/9 |
| 8 | 81.8% | 80.6% | 94.9% | 62.2% | 51.2% | 23.6 pp | 9/9 |
| 16 | 79.2% | 79.2% | 79.2% | 79.2% | 79.2% | 0.0 pp | 0/9 |


### Stronger no-label controls and tails (state B, m=0)

| Held family | Rank | Target low modes median | Analytic local median | Source reflected local median | Source local P90 | Analytic local P90 | Paired source gain vs analytic | Oracle median |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| all | 16 | 95.8% | 73.5% | 63.7% | 118.7% | 88.3% | 10.2 pp (6/9) | 19.4% |
| all | 30 | 44.3% | 40.8% | 43.8% | 75.6% | 65.3% | 0.4 pp (5/9) | 8.3% |
| hybrid_only | 16 | 97.3% | 60.2% | 85.3% | 132.0% | 85.2% | -26.0 pp (0/3) | 18.1% |
| hybrid_only | 30 | 44.3% | 34.4% | 60.6% | 93.0% | 60.4% | -26.3 pp (0/3) | 8.1% |

Orthogonal projection floor is retained separately. On state B, rank16 reflected-local source m=0 median floor 46.7%, actual Galerkin error 63.7%; rank30 floor 30.0%, actual 43.8%. Projection floor is not solved field. Prior may capture information but fail when dynamics are solved in projected operator.

## Verification and limitations

- Maximum direct full harmonic residual: 1.085e-11
- Maximum reduced-basis orthogonality error: 1.332e-15
- Max matched state-B stiffness delta error: 2.220e-16
- Minimum target K eigenvalue 0.100000
- Full-rank projected response max relative error: 5.103e-14
- Projection-floor violation by actual errors only roundoff: 1.654e-14

100,224 method-response records; full raw records regenerated with --full. 18 correlated geometry-kind-state cases with only 3 fresh seed blocks on same logical topology. No measured material transfer, topology-size generalization, time-domain switching actuators, or experimental uncertainty estimate. Method set and split specified before evaluating initial pilot; not independently preregistered. Strong baseline added after initial results, explicitly marked additional comparator. Errors >100% possible for poor reduced dynamic solve, not clipped. No good representation just because adaptive k90 is small.

## Next useful experiment

Preserve port-local physical selection and examine low-rank corrections **without forcing all target POD directions to replace prior vectors**. Fix weights from source validation, reserve modes addressing a frequency band, compare lazy/group-specific switch rule against analytic local modes, minimize worst-case frequency error and track storage. Then hold an entirely different topology/size with port-coordinate mapping instead of same 60-DOF aligned geometry. Only when error, tail and cost acceptable should larger HPC runs be considered.

## Reproduction

Run node transfer-pilots/spectral/pilot.cjs > result.json from repository root. It embeds existing solver primitives, no dependencies. Use --full to additionally retain every individual response comparison (large JSON). Compact actual results in results.json.
