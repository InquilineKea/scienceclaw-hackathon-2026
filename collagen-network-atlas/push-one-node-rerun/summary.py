"""Print the tables from per-network results. Shares are percent of all modes; intervals resample seeds.

Usage: python3 summary.py per-network-results.csv [added-links-results.csv]
"""
import csv
import sys

import numpy as np


def load(f):
    return [{k: (v if k in ('held', 'family') else float(v) if v else np.nan) for k, v in r.items()} for r in csv.DictReader(open(f))]


def ci(x):
    x = np.asarray(x)
    x = x[~np.isnan(x)]
    if len(x) < 10:
        return f'too few ({len(x)})'.rjust(20)
    b = np.random.default_rng(0).choice(x, (2000, len(x))).mean(1)
    return '%5.1f (%4.1f to %4.1f)' % (x.mean(), *np.percentile(b, [2.5, 97.5]))


R = load(sys.argv[1])
cols = ['push', 'random_load', 'stretch', 'push_loose_kept', 'push_fibre_weighted', 'push_all_free_nodes']
for held in ('perimeter', 'left and right', 'bottom and top'):
    print(f'\nHeld: {held}\n{"family":10}{"size":>5}{"stable":>7}  ' + ''.join(c.rjust(22) for c in cols) + '   pushes kept')
    for f in ('aligned', 'modular', 'isotropic'):
        for n in (6, 8, 10, 14):
            q = [r for r in R if (r['held'], r['family'], r['n']) == (held, f, n)]
            if not q:
                continue
            print(f'{f:10}{n:5}{sum(r["loose_modes"] == 0 for r in q):7}  '
                  + ''.join(ci([100 * r[c] / r['modes'] for r in q]).rjust(22) for c in cols)
                  + '%10.0f%%' % (100 * np.mean([r['pushes_kept'] for r in q])))
if len(sys.argv) > 2:
    L = load(sys.argv[2])
    print('\nAligned 14 x 14, links added between rows, perimeter held\n links stable' + 'push'.rjust(22) + 'push_loose_kept'.rjust(22) + 'stretch'.rjust(22))
    for m in sorted({r['links'] for r in L}):
        q = [r for r in L if r['links'] == m and r['held'] == 'perimeter']
        print('%6d%7d' % (m, sum(r['loose_modes'] == 0 for r in q))
              + ''.join(ci([100 * r[c] / r['modes'] for r in q]).rjust(22) for c in ('push', 'push_loose_kept', 'stretch')))
