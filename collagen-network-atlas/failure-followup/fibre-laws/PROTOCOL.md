# Protocol: does the failure prediction survive a different fibre law?

Written and hashed before any new-law outcome was scored. Later changes go in DEVIATIONS.md.

**Seen so far:** everything in the parent folder (one fibre law). For the new laws, only solver checks on 20 of the 300 networks at 100 nodes, three angles: agreement between two codes, stop reasons, censor counts, and raw work for 12 runs of one law while chasing a bug in the checking script. No prediction score, and no look at work against delta.

## What stays the same
The sixty random architectures, the very same networks (positions, links, areas) and the same random draw per fibre for its threshold, so each law is a paired comparison. Same loading, stop rule, load steps and exclusions.

## The laws
Base law: soft toe (stiffness 0.08) to 4% strain, then stretching with cubic stiffening, buckles softly in compression, one bending hinge per node, snaps at 24% strain ± 18%.

**A. Stiffness at rest untouched. delta is identical, only the failure changes. The clean test.**
| Law | What changes | Why |
|---|---|---|
| early | snaps at 12% | Burla 2020 used 10% and 20% to bracket single-fibril tests |
| late | snaps at 40% | stress test toward Shen 2010 (80 ± 44% in hydrated fibrils) |
| broad | threshold spread ± 60% | Svensson 2013 rat tail 17 ± 4%, Shen 2010 spread about half the mean |
| energy | snaps at a stored energy per fibre, so long fibres go first | stress test. Note: a force or energy-density threshold is the same rule as a strain threshold here, because areas are equal and force rises with strain |
| bundle | four sub-fibrils lost one by one at 70, 90, 110, 130% of the threshold | fibres are bundles; gradual softening instead of a snap |
| plastic | rest length jumps 8% once past 10% strain, then snaps as before | Burla 2020, sequential lengthening, onset about 1.10 |
| one at a time | only the most overstrained fibre breaks, then everything relaxes | Burla 2020 event rule |
| linear | no cubic stiffening after the toe | simplest recruited fibre |
| three-phase | stiff to 7%, plateau to 15%, stiffer to failure | Svensson 2013 human patellar fibrils (3.5 then 4.3 GPa, failure near 20%); plateau slope of 0.3 is mine, the paper gives none |
| wlc | worm-like-chain stiffening, no kink | the standard entropic form, used here as a shape and not as a claim about fibres this thick |
| no buckling | compression keeps the toe stiffness | stress test, the opposite of Notbohm 2015 microbuckling |

**B. Stiffness at rest changes, so delta changes too.**
| Law | What changes |
|---|---|
| hooke | plain spring in tension and compression, no toe (Burla 2020 basic model) |
| bend10, bend01 | bending ten times stiffer, ten times weaker |
| weld | every junction angle resists bending, not one per node |
| ropes | compression ten times softer than tension from the start (Notbohm 2015 direction). Rest response is one-sided, so delta is measured from the first 0.2% pull |

**C. Everything at once.** real = three-phase + bundle + plastic + threshold spread ± 40%. burla = hooke, weak bending, snap at 20%, no spread, one at a time.

That is 18 laws. **D. Tie-breaker, not counted:** toevar = each network draws its own toe stiffness (x 1/4 to x 4, bending scaled with it), stretched stiffness fixed. delta is unchanged and stiffness is not. The mirror case, a whole-law modulus differing between networks, needs no run: work and stiffness both scale by it exactly and delta does not move.

## Scores
Ridge, lambda = 1, log work, as before. Leave one architecture out of sixty; intervals resample architectures, then networks.
- **Refit:** fitted inside the new law. q2+q4+delta against q2+q4.
- **Frozen:** fitted on the base law only, on the other 59 architectures, then applied to the held-out architecture under the new law. Reported raw, and after one constant per law, estimated from the other 59.
- **Unseen law:** fitted on the other 17 laws and 59 architectures, applied to the held-out law and architecture.
- **Rivals everywhere:** constant, q2+q4, stiffness only, delta only, q2+q4+log stiffness.

## Pass mark. It needs real skill this time
A law is **survived** if, at both 100 and 196 nodes:
1. refit R² is at least 0.30, and
2. refit R² beats orientation alone by at least 0.15, with the 95% interval of that difference above zero, and
3. the frozen base-law fit, after one constant, reaches R² of at least 0.30.

0.30 is about half the base-law skill (0.56, 0.57). **Yes** = 15 or more of 18 survived. **Partly** = 9 to 14. **No** = fewer. A law with over 2% unconverged runs or over 20% censored is flagged.

Sizes: 100 nodes, 5 networks per architecture, 12 angles. 196 nodes, 3 networks, 6 angles. 400 nodes, 3 networks, 6 angles, for real, burla, hooke and the worst law found.

After scoring, whichever law does worst is pushed further to find where the prediction breaks. That part is exploratory.

Checks done on the solver: with the base law it reproduces the earlier runs exactly; force equals the slope of energy for every elastic form; five laws (hooke, wlc, real, energy, ropes) match a separately written JavaScript version to 3e-6 on 12 runs each.

Sources, found through PubMed: Svensson 2013 doi.org/10.1016/j.bpj.2013.04.033, Burla 2020 doi.org/10.1073/pnas.1920062117, Shen 2010 doi.org/10.1016/j.bpj.2010.07.021 (abstract only), Notbohm 2015 doi.org/10.1098/rsif.2015.0320 (abstract only).
