# 200-seed rerun of the modular spectral fingerprint

The code behind the 200-seed numbers on `operator-substrate.html`. It repeats the
25.3% comparison in `nontrivial-transfer.html`, first on the original seeds and
then on new ones.

## Run it

Needs Node and Python 3 with NumPy. From this folder:

    node networks.cjs check > check.jsonl
    node networks.cjs fresh > fresh.jsonl
    python3 fingerprint.py check.jsonl
    python3 fingerprint.py fresh.jsonl per-pair-results.csv

It took about 5 seconds in total on 4 CPU cores, with Node 22.24, Python 3.13 and
NumPy 2.5.3. Other versions were not tried.

## What to expect

Both corrugation amplitudes together (the script also prints each one alone):

| Networks | Seeds | Median gain | 95% interval |
|---|---|---|---|
| Modular, original | 17, 29, 43 | 25.3% | 21.7 to 30.1 |
| Aligned, original | 17, 29, 43 | -6.7% | -45.5 to 0.3 |
| Modular, new | 1001 to 1200 | 21.3% | 19.6 to 23.1 |
| Aligned, new | 1001 to 1200 | -2.5% | -4.9 to -0.9 |
| Isotropic, new | 1001 to 1200 | 0.6% | -0.6 to 1.9 |

The gain is how much closer the flat network's same-angle spectrum comes to the
corrugated one than an angle-independent reference does (Wasserstein-1 distance
on log2 eigenvalue). Intervals resample whole seeds.

## Files

- `networks.cjs` builds the networks with `../model.js` and the corrugation
  formula in `../geometry-controls.mjs` (amplitudes 0, .065 and .13).
- `mechanics.py` computes the rest stiffness and the mode shares.
- `fingerprint.py` compares the spectra and prints the table.
- `per-pair-results.csv` holds the 1,200 new comparisons.

The network files (about 14 MB) are left out because `networks.cjs` rebuilds them.

## Limits

Every perimeter node is held, on 36-node networks at rest. The rewired networks
and the two-face supports were not rerun here.
