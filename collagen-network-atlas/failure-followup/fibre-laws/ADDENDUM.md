# Addendum: strength, not work

Written after scoring eight laws at 100 nodes, before any 196 or 400-node run under a new law had started.

**What I noticed.** Splitting work into its parts, the same three features (q2, q4, delta) predict peak load much better than work, R² .75 to .88 in all seven laws looked at, including "real", where the work prediction fails its mark (.27). Failure strain goes the other way (.29 to .50). Loose layouts are weaker but stretch further, and in work the two partly cancel. That was found by looking, so it needs its own test.

**Claim to test.** delta predicts log peak load for an unseen architecture under every fibre law.

**Data.** (1) the planned 196 and 400-node runs under all laws; (2) sixty architectures never used before (61 to 120, arch.js), 196 nodes, 3 networks each, 6 angles, laws base, real, burla, bundle.

**Mark, per law:** leave-one-architecture-out R² at least 0.60, at least 0.15 above orientation alone with the 95% interval of the difference above zero, and the base-law fit frozen plus one constant at least 0.60. For (2) also: fitted on architectures 1 to 60, applied to 61 to 120.

Rows, exclusions, ridge and bootstrap as in PROTOCOL.md. Orientation-only and stiffness scores for peak load had not been looked at when this was written. The work result keeps its own mark and verdict.
