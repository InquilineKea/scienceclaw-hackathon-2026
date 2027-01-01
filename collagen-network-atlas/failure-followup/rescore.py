"""Recompute every failure-prediction number shown on graph-spectrum-3d.html from the raw runs.

usage: python3 rescore.py RUNS_FOLDER OUT.json     (RUNS_FOLDER = the unzipped failure-followup-runs.zip)
Needs Python 3 and NumPy. Written separately from the scripts that produced the runs, as a second opinion.

Every score is R2 on the log of the outcome, for networks whose whole layout (or family) was left out of the fit.
The model is a ridge regression (strength 1 on standardised inputs, free intercept). Nothing is tuned.
Intervals resample layouts, then networks inside each layout.
"""
import csv, json, os, sys
from multiprocessing import Pool
import numpy as np

B = sys.argv[1] if len(sys.argv) > 1 else '.'
DRAWS = 2000
LAWS = ['base', 'early', 'late', 'broad', 'energy', 'bundle', 'plastic', 'oneatatime', 'linear', 'threephase', 'wlc',
        'nobuckle', 'hooke', 'bend10', 'bend01', 'weld', 'ropes', 'real', 'burla']
OWN_REST_STATE = {'hooke', 'bend10', 'bend01', 'weld', 'burla'}      # laws that change stiffness at rest
SETS = {'orient': ['q2', 'q4'], 'rearr': ['q2', 'q4', 'd'], 'stiff': ['q2', 'q4', 'K'], 'K': ['K'], 'd': ['d']}


def rows(path):
    with open(os.path.join(B, path), newline='') as f:
        return list(csv.DictReader(f))


def load(run, feat, toe=False, ropes=False, drop_family=None):
    rest = {(r['id'], float(r['angle'])): r for r in rows(feat)}
    keep, total = [], 0
    for r in rows(run):
        f = rest.get((r['id'], float(r['angle'])))
        if f is None: continue
        total += 1
        if r['valid'] == '1' and r['stiffnessValid'] == '1' and r['censored'] == '0' and r['family'] != drop_family:
            keep.append((r, f))
    run_ = lambda k: np.array([float(r[k]) for r, _ in keep])
    rest_ = lambda k: np.array([float(f[k]) for _, f in keep])
    t = dict(fam=np.array([r['family'] for r, _ in keep]), id=np.array([r['id'] for r, _ in keep]), ang=run_('angle'),
             q2=rest_('q2'), q4=rest_('q4'), d=rest_('delta'), K=np.log(rest_('relaxed')), w=np.log(run_('work') + 1e-12),
             s=np.log(run_('strength')))
    t['t'] = t['w'] - t['s']                      # log of work / peak load: how far it stretches while carrying load
    t['Kfibre'] = t['K'].copy()                   # stiffness per unit of the fibre's own resting stiffness
    if toe: t['K'] = t['K'] + np.log(run_('toeFactor'))
    if ropes: t['K'] = np.log(run_('stiffness')); t['d'] = 1 - run_('stiffness') / (.0048 * t['q4'])
    t['total'] = total
    return t


def fit(X, y, Z):
    m, s = X.mean(0), X.std(0, ddof=1); s = np.where(s == 0, 1, s)
    A = np.c_[np.ones(len(X)), (X - m) / s]; P = np.eye(A.shape[1]); P[0, 0] = 0
    return np.c_[np.ones(len(Z)), (Z - m) / s] @ np.linalg.solve(A.T @ A + P, A.T @ y)


def heldout(src, dst, cols, y, const=False):
    """Predict each layout in dst from src without that layout. const: one shared offset, learned on the other layouts."""
    X = np.stack([src[c] for c in cols], 1); Z = np.stack([dst[c] for c in cols], 1); p = np.empty(len(Z))
    for f in np.unique(dst['fam']):
        a, h = src['fam'] != f, dst['fam'] == f; q = fit(X[a], src[y][a], Z)
        p[h] = q[h] + ((dst[y][~h] - q[~h]).mean() if const else 0)
    return p


r2 = lambda p, y: float(1 - ((p - y) ** 2).sum() / ((y - y.mean()) ** 2).sum())
rmse = lambda p, y: float(np.sqrt(((p - y) ** 2).mean()))


def intervals(t, y, preds, pairs=()):
    """95% intervals: R2 of each prediction, R2 differences for pairs, and the error cut of pred 1 over pred 0."""
    v = t[y]; E = np.stack([np.ones(len(v)), v, v * v] + [(p - v) ** 2 for p in preds], 1)
    fams = np.unique(t['fam']); G = []
    for f in fams:
        h = t['fam'] == f; ids = t['id'][h]; G.append(np.stack([E[h][ids == i].sum(0) for i in np.unique(ids)]))
    rng = np.random.default_rng(0); D = []
    for _ in range(DRAWS):
        D.append(sum(G[k][rng.integers(0, len(G[k]), len(G[k]))].sum(0) for k in rng.integers(0, len(G), len(G))))
    D = np.array(D); tss = D[:, 2] - D[:, 1] ** 2 / D[:, 0]; R = 1 - D[:, 3:] / tss[:, None]
    q = lambda a: [round(float(z), 3) for z in np.percentile(a, [2.5, 97.5])]
    out = dict(r2=[q(R[:, k]) for k in range(len(preds))], diff=[q(R[:, a] - R[:, b]) for a, b in pairs])
    if len(preds) > 1: out['cut'] = q(1 - np.sqrt(D[:, 4] / D[:, 3]))
    return out


def improved(t, y, p0, p1):
    f = np.unique(t['fam']); return [int(sum(((p1 - t[y])[t['fam'] == k] ** 2).sum() < ((p0 - t[y])[t['fam'] == k] ** 2).sum() for k in f)), len(f)]


def size_row(t, y='w'):
    p = {k: heldout(t, t, v, y) for k, v in SETS.items()}; ci = intervals(t, y, [p['orient'], p['rearr'], p['stiff']], [(1, 0), (1, 2)])
    return dict(rows=len(t[y]), networks=len(np.unique(t['id'])), **{k: round(r2(v, t[y]), 3) for k, v in p.items()},
                ci_orient=ci['r2'][0], ci_rearr=ci['r2'][1], ci_stiff=ci['r2'][2], ci_gain=ci['diff'][0], ci_vs_stiff=ci['diff'][1],
                cut=round(1 - rmse(p['rearr'], t[y]) / rmse(p['orient'], t[y]), 3), ci_cut=ci['cut'], better=improved(t, y, p['orient'], p['rearr']))


def J_sizes(n):
    t = load(f'bigger-networks/main_n{n}.csv', f'bigger-networks/main_n{n}.feat.csv'); u = load(f'bigger-networks/main_n{n}.csv', f'bigger-networks/main_n{n}.feat.csv', drop_family='aligned')
    return dict(nodes=n * n, all=size_row(t), without_aligned=size_row(u), uncounted=t['total'] - len(t['w']))


def J_arch(n):
    t = load(f'bigger-networks/arch_n{n}.csv', f'bigger-networks/arch_n{n}.feat.csv'); o = dict(nodes=n * n, **size_row(t))
    p = {k: heldout(t, t, SETS[k], 'w') for k in ('orient', 'rearr', 'stiff')}; fams = np.unique(t['fam'])
    o['points'] = [[int(f[4:]), round(float(t['w'][t['fam'] == f].mean()), 3)] + [round(float(p[k][t['fam'] == f].mean()), 3) for k in ('orient', 'rearr', 'stiff')] for f in sorted(fams, key=lambda f: int(f[4:]))]
    rng = np.random.default_rng(0); sw = []
    cell = np.unique(np.char.add(np.char.add(t['fam'].astype(str), '|'), t['ang'].astype(str)), return_inverse=True)[1]
    for _ in range(20):
        u = dict(t); u['d'] = t['d'].copy()
        for c in range(cell.max() + 1):
            i = np.where(cell == c)[0]; u['d'][i] = t['d'][rng.permutation(i)]
        sw.append(r2(heldout(u, u, SETS['rearr'], 'w'), t['w']))
    o['swapped_between_sisters'] = round(float(np.median(sw)), 3)
    s = load(f'bigger-networks/main_n{n}.csv', f'bigger-networks/main_n{n}.feat.csv')
    o['from_seven_families'] = {k: round(r2(fit(np.stack([s[c] for c in SETS[k]], 1), s['w'], np.stack([t[c] for c in SETS[k]], 1)), t['w']), 3) for k in ('orient', 'rearr', 'stiff')}
    return o


def law_table(l, n):
    return load(f'fibre-laws/{l}_n{n}.csv', f"fibre-laws/feat_{l if l in OWN_REST_STATE else 'base'}_n{n}.csv", toe=l == 'toevar', ropes=l == 'ropes')


def J_law(a):
    l, n = a; t = law_table(l, n); b = law_table('base', n); o = dict(law=l, nodes=n * n, rows=len(t['w']), networks=len(np.unique(t['id'])), layouts=len(np.unique(t['fam'])), uncounted=t['total'] - len(t['w']))
    for y, nm in (('w', 'work'), ('s', 'peak'), ('t', 'stretch')):
        p = {k: heldout(t, t, v, y) for k, v in SETS.items()}; old = heldout(b, t, SETS['rearr'], y, True)
        ci = intervals(t, y, [p['orient'], p['rearr'], p['K'], old], [(1, 0), (1, 2)])
        o[nm] = dict(**{k: round(r2(v, t[y]), 3) for k, v in p.items()}, old=round(r2(old, t[y]), 3), ci=ci['r2'][1], ci_K=ci['r2'][2], ci_old=ci['r2'][3], ci_gain=ci['diff'][0], ci_vs_K=ci['diff'][1],
                     slope=round(float(np.polyfit(t['d'], t[y], 1)[0]), 3))
    o['pass_work'] = bool(o['work']['rearr'] >= .30 and o['work']['rearr'] - o['work']['orient'] >= .15 and o['work']['ci_gain'][0] > 0 and o['work']['old'] >= .30)
    o['pass_peak'] = bool(o['peak']['rearr'] >= .60 and o['peak']['rearr'] - o['peak']['orient'] >= .15 and o['peak']['ci_gain'][0] > 0 and o['peak']['old'] >= .60)
    f = np.unique(t['fam'])
    o['points'] = [[int(k[4:])] + [round(float(t[c][t['fam'] == k].mean()), 3) for c in 'dstw'] for k in sorted(f, key=lambda k: int(k[4:]))]
    return o


def J_unused(l):
    feat = 'fibre-laws/newfeat_burla.csv' if l == 'burla' else 'fibre-laws/newfeat_base.csv'; t = load(f'fibre-laws/new_{l}.csv', feat); s = law_table(l, 14); o = dict(law=l, rows=len(t['w']), networks=len(np.unique(t['id'])))
    for y, nm in (('w', 'work'), ('s', 'peak'), ('t', 'stretch')):
        p = heldout(t, t, SETS['rearr'], y); k = heldout(t, t, ['K'], y); g = fit(np.stack([s[c] for c in SETS['rearr']], 1), s[y], np.stack([t[c] for c in SETS['rearr']], 1))
        o[nm] = dict(rearr=round(r2(p, t[y]), 3), K=round(r2(k, t[y]), 3), ci=intervals(t, y, [p])['r2'][0], from_first_sixty=round(r2(g, t[y]), 3))
    return o


def J_fibres(n):
    """What if the fibres themselves differ from network to network? Two opposite ways, and both at once.
    'rest': each network draws its own fibre stiffness below 4% strain (x1/4 to x4). Simulated.
    'whole': the whole force curve of every fibre in a network is multiplied by one number. No simulation needed: work, peak load and stiffness all scale by it exactly."""
    b, v = law_table('base', n), law_table('toevar', n); O = {}
    key = {(i, a): k for k, (i, a) in enumerate(zip(b['id'], b['ang']))}; ij = np.array([(k, key[(i, a)]) for k, (i, a) in enumerate(zip(v['id'], v['ang'])) if (i, a) in key])
    O['by_construction'] = {nm: dict(corr=round(float(np.corrcoef(v[y][ij[:, 0]], b[y][ij[:, 1]])[0, 1]), 3), median_change=round(float(np.median(abs(np.exp(v[y][ij[:, 0]] - b[y][ij[:, 1]]) - 1))), 3)) for y, nm in (('w', 'work'), ('s', 'peak'))}
    M = dict(orient=(['q2', 'q4'], 0), rearr_old=(SETS['rearr'], 1), rearr_refit=(SETS['rearr'], 0), stiff_old=(SETS['stiff'], 1), stiff_refit=(SETS['stiff'], 0), stiff_per_fibre_old=(['q2', 'q4', 'Kfibre'], 1), stiff_per_fibre_refit=(['q2', 'q4', 'Kfibre'], 0), rearr_and_stiff_refit=(['q2', 'q4', 'd', 'K'], 0))
    def one(t, y): return {k: heldout(b if old else t, t, c, y, bool(old)) for k, (c, old) in M.items()}
    for nm, t in (('same', b), ('rest', v)):
        for y, yn in (('w', 'work'), ('s', 'peak')):
            p = one(t, y); ks = list(p); ci = intervals(t, y, [p[k] for k in ks], [(ks.index('rearr_refit'), ks.index('stiff_per_fibre_refit')), (ks.index('rearr_refit'), ks.index('stiff_refit'))])
            O[f'{nm}_{yn}'] = dict(r2={k: round(r2(p[k], t[y]), 3) for k in ks}, ci=dict(zip(ks, ci['r2'])), rearr_minus_per_fibre=ci['diff'][0], rearr_minus_raw_refit=ci['diff'][1])
    for nm, t in (('whole', b), ('both', v)):
        acc = {}
        for s in range(20):                       # twenty random draws of the multiplier, same spread as 'rest'
            rng = np.random.default_rng(s); ids, inv = np.unique(t['id'], return_inverse=True); m = np.log(4) * rng.uniform(-1, 1, len(ids))[inv]; u = dict(t)
            for c in 'wsK': u[c] = t[c] + m
            u['Kfibre'] = t['Kfibre'] + 0        # still divided by the fibre's stiffness, so the multiplier drops out
            for y, yn in (('w', 'work'), ('s', 'peak')):
                for k, p in one(u, y).items(): acc.setdefault(yn, {}).setdefault(k, []).append(r2(p, u[y]))
        for yn, q in acc.items(): O[f'{nm}_{yn}'] = dict(r2={k: round(float(np.mean(z)), 3) for k, z in q.items()}, draws={k: [round(float(min(z)), 3), round(float(max(z)), 3)] for k, z in q.items()})
    # raw transfer, no constant, to two laws whose fibres are 12.5 times stiffer at rest
    for l in ('hooke', 'burla'):
        t = law_table(l, n); u = dict(t); u['K'] = t['K'] - np.log(12.5)
        O[f'to_{l}_no_constant'] = {y_n: dict(rearr=round(r2(heldout(b, t, SETS['rearr'], y), t[y]), 3), stiff=round(r2(heldout(b, t, SETS['stiff'], y), t[y]), 3), stiff_per_fibre=round(r2(heldout(b, u, SETS['stiff'], y), t[y]), 3)) for y, y_n in (('w', 'work'), ('s', 'peak'))}
    O['nodes'] = n * n; return O


def J_3d(_):
    t = load('bigger-networks/d3_m6.csv', 'bigger-networks/d3_m6.feat.csv'); return dict(nodes=216, **size_row(t), uncounted=t['total'] - len(t['w']))


def run(j): return j[0].__name__[2:], j[0](j[1])


if __name__ == '__main__':
    jobs = [(J_sizes, n) for n in (6, 10, 14, 20)] + [(J_arch, n) for n in (10, 14, 20)] + [(J_law, (l, n)) for l in LAWS for n in (10, 14)] + [(J_law, ('mix_S', n)) for n in (10, 14)]
    jobs += [(J_law, (l, 20)) for l in ('base', 'real', 'burla')] + [(J_unused, l) for l in ('base', 'real', 'burla', 'bundle', 'mix_S')] + [(J_fibres, n) for n in (10, 14)] + [(J_3d, 0)]
    out = {}
    with Pool(os.cpu_count()) as p:
        for k, v in p.imap(run, jobs, chunksize=1): out.setdefault(k, []).append(v)
    json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'))
    for k in ('sizes', 'arch'):
        for r in out[k]:
            q = r.get('all', r); print(k, r['nodes'], 'nodes: orientation', q['orient'], '| + rearrangement', q['rearr'], '| + stiffness', q['stiff'])
    for r in out['law']: print(r['law'], r['nodes'], 'work', r['work']['rearr'], 'old fit', r['work']['old'], 'pass' if r['pass_work'] else 'FAIL', '| peak load', r['peak']['rearr'], 'stiffness alone', r['peak']['K'], 'pass' if r['pass_peak'] else 'FAIL')
