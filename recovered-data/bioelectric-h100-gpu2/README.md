# Original bioelectric ageing GPU2 data recovered

The larger historical GPU run has been found: **768 network realizations, 197,376 cell conditions, 62,208 sheet-level records**. All 14 saved output files, including `raw.json`, `sheets.csv`, `cells.npz`, `local_maps.npz`, `vmem_rest_maps.npz`, contrasts, diagnostics, figures and run log, are preserved byte-for-byte. The measured shapes are 768 × 16 × 16 for each actual/shuffled/uniform resting voltage-map array and 768 × 256 for the cell-state fields. These are saved representative resting maps plus summary records, not complete voltage trajectories for every condition.

The [manifest](manifest.json) records every original member's size and SHA-256, plus 63 byte-exact Git objects. The data release asset, once successfully published, is [bioelectric-h100-gpu2-recovered.zip](https://github.com/InquilineKea/scienceclaw-hackathon-2026/releases/download/scienceclaw-recovered-run-data-20261231/bioelectric-h100-gpu2-recovered.zip). If the release asset is not yet available, clone or download this branch and run:

```sh
python3 recovered-data/bioelectric-h100-gpu2/restore.py /tmp/bioelectric-h100-gpu2-recovered.zip
```

Archive SHA-256: `a6667c16cec65171ce21d96f6beae9fb2419c4f2ee116a3462970e6a62c0749c`. No simulation was rerun. No original Mac directory names or credentials were published. The separate 312-network first-run arrays already existed in `oxidative-tensegrity/results/bioelectric/gpu/`. The previously reported synthetic transfer pilot remains a separate bounded surrogate; recovery now makes a source-grounded follow-up possible.
