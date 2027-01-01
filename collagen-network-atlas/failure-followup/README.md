# Does a network's layout forecast how it breaks?

Code, protocols and deviations behind the follow-up sections of
[graph-spectrum-3d.html](https://inquilinekea.github.io/scienceclaw-hackathon-2026/graph-spectrum-3d.html).
AI-assisted simulation and analysis, 31 December 2026. Simulated, dimensionless networks only.

## Short answer

- Fibre angles plus rearrangement at rest (`delta`) score R² .56, .57 and .63 on sixty layouts left out of the fit, at 100, 196 and 400 nodes. Fibre angles alone score .11, .06 and .00.
- Fibre angles plus ordinary stiffness do as well: .62, .62 and .63.
- 16 of 18 other fibre laws pass the written mark on work. Fraying and the most lifelike mix fail. With very uneven fibre strengths the score is about zero.
- `delta` is stiffness with the fibre's own stiffness, the amount of fibre and the fibre angles divided out. When fibres differ only at rest, raw stiffness fails (-.28) and `delta` holds (.58), but that follows from how the test was built, and stiffness divided by the fibre's own resting stiffness scores .64.

## Recompute every score on the page (about a minute)

Needs Python 3 and NumPy. Unzip `docs/data/failure-followup-runs.zip` somewhere, then:

    python3 rescore.py RUNS_FOLDER scores.json
    python3 modes3d.py ../data loose-nodes.json
    python3 filters3d.py ../data filters.json

`rescore.py` was written separately from the scripts that first produced the scores, and agrees with them.
`modes3d.py` and `filters3d.py` cover the 64 archived 3D graphs.

## Rerun the simulations

    bash rerun.sh /tmp/scratch quick     # a few networks, seconds
    bash rerun.sh /tmp/scratch full      # the main runs, several hours on 4 cores

`quick` reproduced the stored work values to about one part in a million (Node 22, g++, Python 3, 4 cores).
`full` has not been run as one script; it collects the commands that were run one by one.

## Files

- `bigger-networks/`: one fibre law, 36 to 400 nodes. `gen.js` calls the project's own `../model.js`, `arch.js` makes the random layouts, `solve.cpp` is a C++ port of the project's solver.
- `fibre-laws/`: the same layouts under other laws. `solve_law.cpp` holds the laws, `solve_mix.cpp` adds the ingredient mixes.
- In each: `PROTOCOL.md` was written before scoring, `ADDENDUM.md` before the extra runs it covers, `DEVIATIONS.md` lists what changed. `FROZEN.txt` has file hashes and times, with folder names removed from the paths. The batch script hashed there is replaced by `rerun.sh`.

## Read before quoting

- At 400 nodes the seven families pass the written mark with a score of .12, because the mark was too lenient. Treat that as not established.
- The fair rivals (stiffness refitted on mixed fibres, stiffness per fibre stiffness, whole fibres scaled) were added last, after every other score had been seen.
- One simulator, flat networks, edges held, equal fibre areas, no sliding, no time dependence. No real gel has been tested.
