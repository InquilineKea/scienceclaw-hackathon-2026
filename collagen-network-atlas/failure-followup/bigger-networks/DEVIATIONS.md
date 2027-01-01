# Changes from the frozen protocol

1. **The pass mark was too lenient at 400 nodes.** It measures the error cut against the orientation-only baseline. That baseline collapses at 196 and 400 nodes (R² -1.98, -12.6) because a line fitted on six families, five of which have nearly the same orientation, is extrapolated wildly to the aligned one. So 400 nodes passes the written mark while the prediction itself is poor. The mark is reported as written, and the 400-node result is described as not established, using the aligned-removed check that the protocol already listed.
2. Added after the 400-node score was seen: the sixty new architectures at 400 nodes too (3 graphs each), same marks as ADDENDUM.md.
3. The 1,024-node stretch run was dropped. With seven families the 400-node interval is already too wide to be useful, so a bigger size would not settle anything.
4. Trimmed for time, before scoring: variants B and C at n = 20 use 10 seeds instead of 20, and the stop-rule check at n = 20 uses 8.
5. The stop-rule check at 400 nodes was not run. Variant B and C results at 400 nodes come from 10 seeds.
