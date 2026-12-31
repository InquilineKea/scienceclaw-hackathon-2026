"""Does the flat network's same-angle spectrum predict the corrugated one better than an angle-blind reference?

Usage: python3 fingerprint.py check.jsonl
       python3 fingerprint.py fresh.jsonl per-pair-results.csv
Gain = 1 - W1(same angle) / W1(median source CDF), averaged over 180 directions within each pair.
Intervals resample whole seeds (400 draws, fixed random seed).
"""
import csv
import json
import sys
from multiprocessing import Pool

import numpy as np

from mechanics import spectrum


def cdf(x, p, grid):
    return np.concatenate([np.zeros((len(p), 1)), np.cumsum(p, 1)], 1)[:, np.searchsorted(x, grid, 'right')]


def pair(a):
    (xs, ps), (xt, pt) = spectrum(a[0]), spectrum(a[1])
    z = np.unique(np.concatenate([xs, xt]))
    d = np.diff(z)
    Fs, Ft = cdf(xs, ps, z[:-1]), cdf(xt, pt, z[:-1])
    same = (abs(Fs - Ft) @ d).mean()
    stat = (abs(np.median(Fs, 0) - Ft) @ d).mean()
    return a[1]['family'], a[1]['seed'], a[1]['amp'], same, stat, 1 - same / stat


if __name__ == '__main__':
    nets = [json.loads(line) for line in open(sys.argv[1]).read().split('\n')]
    D = {(d['family'], d['seed'], d['amp']): d for d in nets}
    with Pool() as p:
        r = p.map(pair, [(D[f, s, 0], d) for (f, s, a), d in D.items() if a], chunksize=20)
    rng = np.random.default_rng(0)
    for f in ('modular', 'aligned', 'isotropic'):
        for amps in ((.065, .13), (.065,), (.13,)):
            q = [x for x in r if x[0] == f and x[2] in amps]
            if not q:
                continue
            g = np.array([x[5] for x in q])
            sd = np.array([x[1] for x in q])
            us = np.unique(sd)
            b = [np.median(np.concatenate([g[sd == s] for s in rng.choice(us, len(us))])) for _ in range(400)]
            lo, hi = 100 * np.percentile(b, [2.5, 97.5])
            print(f"{f:9} corrugation {'+'.join(map(str, amps)):10} pairs {len(q):3}  median gain {100*np.median(g):6.1f}%"
                  f"  95% interval {lo:6.1f} to {hi:5.1f}  wins {100*(g > 0).mean():3.0f}%")
    if len(sys.argv) > 2:
        with open(sys.argv[2], 'w', newline='') as h:
            w = csv.writer(h, lineterminator='\n')
            w.writerow(['family', 'seed', 'corrugation', 'w1_same_angle', 'w1_source_median', 'gain'])
            w.writerows([f, s, a] + ['%.6f' % v for v in rest] for f, s, a, *rest in r)
