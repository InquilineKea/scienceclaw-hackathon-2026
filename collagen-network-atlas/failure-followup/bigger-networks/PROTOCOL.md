# Protocol: does the nonaffine fraction still predict failure work in bigger, fresh networks?

Written before any fresh outcome was scored. Frozen; later changes go in DEVIATIONS.md, never here.

## What had been seen when this was written
- The site's 252 runs (seeds 17, 29, 43). Reproduced with the original code: work matches to 9e-7 relative, held-family R² .328 and .570 reproduce exactly.
- One timing pilot, seed 900, seven families, n = 10, 14, 20, angles 0/45/90. I saw run time, stop reason, stop strain and damage at stop. I did not look at work or at the nonaffine fraction. Seed 900 is not used again.
- From that pilot: large networks nearly always stop on the half-peak rule, not the 20% volume rule, and the aligned family at 90 degrees is always censored.

## Hypothesis
delta = (K_Born - K_relaxed)/K_Born, computed at rest, improves prediction of log(work + 1e-12) for a network family the model never saw, beyond the orientation moments q2 and q4.

**Primary comparison (the only one that decides):** ridge, lambda = 1 on training-standardised slopes, free intercept, features q2+q4 against q2+q4+delta, leave one family out within one size. Same code path as the site's spectral_audit.py. Nothing is tuned.

## Networks
- Families: the site's seven, made by the site's own build(), unmodified (model.js SHA-256 f0a5034f...).
- Sizes: n x n nodes, n = 6, 10, 14, 20, so 36, 100, 196, 400 nodes. Stretch, not decisive: n = 32 (1,024 nodes).
- Seeds: 1001 to 1040 at every size, 40 graphs per family, 280 per size. Twelve angles, 0 to 165 by 15.

## What has to change with size, and why
Calling build() with only a larger n makes a different material, not a bigger sample. So these are set through the generator's existing parameters to keep the local microstructure the same when lengths are measured in node spacings, a = 1/(n-1):
| Choice | Rule | Reason |
|---|---|---|
| lengthBias | (n-1)/5 | the score adds a fixed 0.16 random term; without this, links at n = 20 would be mostly random and several spacings long |
| edges | 2n(n-1) + 0.88(n-1)², equals 82 at n = 6 | same share of grid sides and diagonals, so interior coordination is held. Holding overall mean degree instead would push the interior toward the rigidity threshold. That alternative is variant B |
| diameter | 0.025 x 5/(n-1) | keeps the bending to stretching ratio. Fixed diameter would stiffen bending as n² |
| fibre volume phi, crimp, rupture strain and its scatter | unchanged | strain and volume fraction are intensive |
| 20% volume rule, half-peak rule, strain cap .85, 240 steps | unchanged | intensive too. Bigger samples will trigger half-peak earlier in damage; tested below |
| force tolerance | 2e-9 x 5/(n-1) | fibre area and force fall as 1/n |
| boundary | whole perimeter prescribed | perimeter share falls 56%, 36%, 27%, 19% (12% at 1,024). That is part of what "bigger" means here |

**Families at larger n:** the site's definitions are kept as written. Aligned, isotropic and loops are local rules and scale cleanly. Modular (four quadrants), bottleneck (one link across the midline) and hierarchical (a trunk 30% of the height) are whole-specimen architectures, so their defects become a smaller share. Heterogeneous has two hubs at any size, so it drifts toward isotropic. Variant A tiles these motifs every six nodes instead.

## Solver
C++ port of relax/energy/damage/simulate, same algorithm step for step. On the site's 252 runs it matches the original JavaScript: work within 6e-7 relative, no censoring mismatch. It will also be compared with the original JavaScript on some larger networks.

## Exclusions
As on the site: drop rows that are censored, invalid (unconverged) or have an invalid stiffness probe. Counts reported by family. If invalid rows exceed 2% at a size, that is flagged as a failure of the run, not hidden.

## Pass mark, per size
All three:
1. held-family log RMSE falls by at least 10% (half the site's 20%);
2. the 95% interval of that cut excludes zero, resampling families, then graphs inside families (10,000 draws, out-of-fold errors fixed);
3. at least 5 of 7 families improve.

**Yes** = passes at 36 fresh and at 100, 196 and 400. **Partly** = passes at 36 fresh and at some but not all larger sizes. **No** = passes at none of the larger sizes. If 36 fresh fails, the site result is called selection luck whatever the larger sizes do.

## Was it a lucky pick?
All nine of the site's feature sets are rescored on the fresh 36-node data. Also 2,000 site-sized draws (three seeds per family from the 40) give the spread of R² and gain that a three-seed study would see, and how often q2+q4+delta comes first of nine.

## Secondary
- Train on 36, predict each larger size: all families, and with the target family also held out. Trained on fresh 36, and separately on the site's own 247 rows. Raw, and after one constant offset is removed per size, so "the relation transfers" and "the level transfers" are separate claims.
- Baselines: training mean, q2+q4, relaxed stiffness, Born stiffness, density/length descriptors (interior degree, link-length spread, longest link).
- Controls on delta: permuted over angles within a graph; replaced by the graph mean; swapped between seeds of the same family at the same angle. The last asks whether delta knows anything about the particular network or only about its family and angle.
- Is delta a stand-in for boundary share, mean degree or link-length spread? Boundary share and link count are constant within a size by design, so there they cannot be. Add interior degree and length spread to the baseline and see whether delta still helps.
- Stop rule: work to peak, 30% and 70% drop, no 20% rule. Censored rows kept at their cap. Aligned family removed.
- Numerics: half the load step, ten times tighter force.
- Variant A tiled motifs (n = 12, 18). Variant B constant mean degree 4.56 (n = 10, 20). Variant C build() with only n and edges changed (n = 20). Twenty seeds each, 2001 to 2020.
- 3D: small, exploratory, no pass mark.

Rows are never treated as independent. Seven families is the real sample size for "an unseen family", and more seeds cannot fix that.
