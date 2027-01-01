# Addendum, written after the 36 and 100 node scores were seen, before any of the runs below were scored

**Why:** on fresh 36 and 100 node networks the gain held, but swapping delta between seeds of the same family and angle cost almost nothing. So delta looks like a property of the architecture, and "seven families" is the real sample size. Two extra runs go at that directly. Neither changes the main verdict.

**1. Sixty new architectures.** arch.js replaces the seven named rules with random mixtures of the same kinds of rule (alignment at a random axis, tiles, hubs, trunk, diagonal preference). Same link count, size rules, solver and exclusions. 60 architectures x 5 seeds x 12 angles at 100 and 196 nodes.
- Test 1: fit on the seven-family networks of the same size, predict the sixty.
- Test 2: leave one architecture out among the sixty.
- Mark: error cut of at least 10%, 95% interval (architectures resampled, then graphs) above zero.

**2. Luck of the rupture thresholds.** Same geometry, five redraws of the fibre thresholds, 10 geometries per family, angles 0/45/90/135, at 36 and 196 nodes. Splits the within-family, same-angle scatter into threshold luck and geometry. Descriptive only.
