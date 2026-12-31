"""How many modes does it take to answer a push on one node, against stretching the whole sheet?

Usage: python3 push.py sizes.jsonl per-network-results.csv
Counts are the fewest modes, largest first, that carry 90% of the response energy.
"""
import csv
import json
import os
import sys
from multiprocessing import Pool

os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fingerprint-200-seed-rerun'))
from mechanics import S, build

LOOSE = 1e-9      # an eigenvalue below this share of the largest counts as a loose part
FIELDS = ['held', 'family', 'n', 'links', 'seed', 'modes', 'loose_modes', 'push', 'push_fibre_weighted',
          'push_all_free_nodes', 'random_load', 'stretch', 'push_loose_kept', 'pushes_kept']


def k90(e):
    """Fewest rows of e needed for 90% of each column's sum."""
    q = np.sort(e / e.sum(0), 0)[::-1]
    return (np.cumsum(q, 0) < .9).sum(0) + 1


def push_energy(V, lam, scale=None):
    """Energy of each mode for a unit push on each free node along 0, 45, 90 and 135 degrees."""
    r = np.sqrt(.5)
    x, y = V[0::2], V[1::2]
    if scale is not None:
        x, y = x / scale[0::2, None], y / scale[1::2, None]
    return [(v**2 / lam).T for v in (x, r * (x + y), y, r * (y - x))]


def one(line):
    d = json.loads(line)
    H, F, U = build(d)
    P = np.array(d['X']).reshape(-1, 2)
    inner = {i // 2 for i in F}
    fibre = np.zeros(d['N'])
    for e in d['edges']:
        fibre[[e['i'], e['j']]] += e['A'] * e['L'] / 2
    out = []
    for held in ('perimeter', 'left and right', 'bottom and top'):
        if held == 'perimeter':
            free = [i for i in range(d['N']) if i in inner]
        else:
            free = [i for i in range(d['N']) if P[i, int(held != 'left and right')] not in (0, 1)]
        ix = np.array([c for i in free for c in (2*i, 2*i+1)])
        K = H[np.ix_(ix, ix)]
        lam, V = np.linalg.eigh(K)
        loose = int((lam < LOOSE * lam[-1]).sum())
        is_inner = np.array([i in inner for i in free])
        row = dict(held=held, family=d['family'], n=d['n'], links=d['links'], seed=d['seed'], modes=len(lam), loose_modes=loose)
        if loose == 0:
            k = np.array([k90(e) for e in push_energy(V, lam)])
            row['push'] = np.median(k[:, is_inner])
            row['push_all_free_nodes'] = np.median(k)
            rng = np.random.default_rng(d['seed'])
            row['random_load'] = np.median(k90(rng.standard_normal((len(lam), 20))**2 / lam[:, None]))
            row['stretch'] = np.median(k90((V.T @ (H @ U)[ix] @ S)**2 / lam[:, None]))
            s = np.sqrt(np.repeat(fibre[free], 2))
            l2, V2 = np.linalg.eigh(K / np.outer(s, s))
            row['push_fibre_weighted'] = np.median(np.array([k90(e) for e in push_energy(V2, l2, s)])[:, is_inner])
        # Loose networks too: drop only the pushes that would move a loose part (their response is unbounded).
        ok = (V[:, :loose]**2).reshape(len(free), 2, loose).sum((1, 2)) < 1e-9
        keep = ok & is_inner
        row['pushes_kept'] = keep.sum() / is_inner.sum()
        if keep.any():
            row['push_loose_kept'] = np.median([k90(e[:, keep]) for e in push_energy(V[:, loose:], lam[loose:])])
        out.append(row)
    return out


if __name__ == '__main__':
    with open(sys.argv[1]) as h, Pool() as p:
        rows = [r for x in p.imap(one, h, chunksize=4) for r in x]
    with open(sys.argv[2], 'w', newline='') as h:
        w = csv.DictWriter(h, FIELDS, lineterminator='\n')
        w.writeheader()
        for r in rows:
            w.writerow({k: ('%.6g' % v if isinstance(v, float) else v) for k, v in r.items()})
