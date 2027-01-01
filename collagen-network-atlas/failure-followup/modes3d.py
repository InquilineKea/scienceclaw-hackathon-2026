"""Lowest mechanical mode, loose nodes and bulk stiffness of the 64 archived 3D graphs. NumPy only.
usage: python3 modes3d.py DATA_FOLDER OUT.json      (DATA_FOLDER holds graph-geometry-*.json and graph-spectrum-3d-summary.json)
Same model as graph-spectrum-3d.py: axial springs k = 1/(L * total length), total mass 1, outer 30% of nodes held."""
import glob, json, math, os, sys
from multiprocessing import Pool
import numpy as np
D, OUT = sys.argv[1], sys.argv[2]
SUM = {r['id']: r for r in json.load(open(os.path.join(D, 'graph-spectrum-3d-summary.json')))['rows']}


def held(X):
    f = (X - X.min(0)) / np.ptp(X, axis=0); return np.argsort(np.min(np.minimum(f, 1 - f), axis=1), kind='stable')[:math.ceil(.30 * len(X))]


def one(g):
    X, e = np.array(g['coords'], float), np.array(g['edges'], int); N = len(X); d = X[e[:, 1]] - X[e[:, 0]]; L = np.linalg.norm(d, axis=1); n = d / L[:, None]; k = 1 / (L * L.sum())
    free = np.setdiff1d(np.arange(N), held(X)); pos = -np.ones(N, int); pos[free] = np.arange(len(free)); K = np.zeros((3 * len(free),) * 2); B = np.einsum('e,ei,ej->eij', k, n, n)
    for a, b, s in ((0, 0, 1), (1, 1, 1), (0, 1, -1), (1, 0, -1)):
        i, j = pos[e[:, a]], pos[e[:, b]]; m = (i >= 0) & (j >= 0)
        for p in range(3):
            for q in range(3): np.add.at(K, (3 * i[m] + p, 3 * j[m] + q), s * B[m, p, q])
    lam, V = np.linalg.eigh(K); w1 = math.sqrt(lam[0] * N); part = (V[:, 0].reshape(-1, 3) ** 2).sum(1); top = np.argsort(part)[::-1]
    def pin(nodes):
        keep = ~np.isin(np.repeat(np.arange(len(free)), 3), nodes); return math.sqrt(np.linalg.eigvalsh(K[np.ix_(keep, keep)])[0] * N) / w1
    rng = np.random.default_rng(0); rel = []
    for a in range(3):                                           # pull 1% along x, y, z and let the free nodes relax
        ext = d[:, a] * n[:, a]; f = np.zeros((N, 3)); np.add.at(f, e[:, 0], (k * ext)[:, None] * n); np.add.at(f, e[:, 1], -(k * ext)[:, None] * n); f = f[free].ravel()
        rel.append((k * ext ** 2).sum() - ((V.T @ f) ** 2 / lam).sum())
    deg = np.bincount(e.ravel(), minlength=N); s = SUM[g['id']]; m = part > 5e-4
    return dict(id=g['id'], omega1=round(w1, 5), archived=round(s['omegaMin'], 5), top5=round(float(part[top[:5]].sum()), 4), pin5=round(pin(top[:5]), 4), pinRandom=round(pin(rng.choice(len(free), 5, False)), 4),
                free=len(free), topDegree=int(deg[free[top[0]]]), minDegree=int(deg.min()), stiffness=round(float(np.mean(rel)), 6), lambda2=s['lambda2'],
                motion=[[int(free[i]), round(float(part[i]), 4)] for i in top if m[i]])


if __name__ == '__main__':
    G = [g for f in sorted(glob.glob(os.path.join(D, 'graph-geometry-*.json'))) for g in json.load(open(f))]
    with Pool(4) as p: R = p.map(one, G, chunksize=1)
    rk = lambda v: np.argsort(np.argsort(v)).astype(float); rho = lambda a, b: float(np.corrcoef(rk(a), rk(b))[0, 1])
    cell = np.array([r['id'].split('_')[0] + '_'.join(r['id'].split('_')[2:]) for r in R]); l, s = np.array([r['lambda2'] for r in R]), np.array([r['stiffness'] for r in R]); cells = np.unique(cell)
    a, b = np.zeros(64), np.zeros(64)
    for c in cells: h = cell == c; a[h], b[h] = rk(l[h]) - 3.5, rk(s[h]) - 3.5
    obs = (a * b).sum(); within = float(obs / math.sqrt((a * a).sum() * (b * b).sum())); rng = np.random.default_rng(0); hit = 0
    for _ in range(20000):
        q = b.copy()
        for c in cells: h = np.where(cell == c)[0]; q[h] = b[rng.permutation(h)]
        hit += abs((a * q).sum()) >= abs(obs) - 1e-9
    boot, pool = [], []
    for _ in range(4000):                                         # resample networks inside each type and size
        n = 0; i = np.concatenate([rng.choice(np.where(cell == c)[0], 8) for c in cells]); pool.append(rho(l[i] + 1e-12 * rng.random(64), s[i] + 1e-12 * rng.random(64)))
        x, y = np.zeros(64), np.zeros(64)
        for c in cells:
            h = cell[i] == c; u = rk(l[i][h] + 1e-12 * rng.random(8)); v = rk(s[i][h] + 1e-12 * rng.random(8)); x[h], y[h] = u - 3.5, v - 3.5
        boot.append((x * y).sum() / math.sqrt((x * x).sum() * (y * y).sum()))
    by = {r['id']: r for r in R}; pairs = [(r, by[r['id'].replace('cluster0', 'cluster1')]) for r in R if 'cluster0' in r['id']]
    med = lambda k: round(float(np.median([r[k] for r in R])), 3)
    S = dict(pooled=round(rho(l, s), 3), pooledCI=[round(float(z), 2) for z in np.percentile(pool, [2.5, 97.5])], within=round(within, 3), withinCI=[round(float(z), 2) for z in np.percentile(boot, [2.5, 97.5])], withinP=round((hit + 1) / 20001, 5),
             perType={str(c): round(rho(l[cell == c], s[cell == c]), 2) for c in cells}, medianTop5=med('top5'), medianPin5=med('pin5'), medianPinRandom=med('pinRandom'), minDegreeTop=sum(r['topDegree'] == r['minDegree'] for r in R),
             maxOmegaError=max(abs(r['omega1'] / r['archived'] - 1) for r in R), pairsSofter=sum(c['stiffness'] < u['stiffness'] for u, c in pairs), pairStiffnessRatio=round(float(np.median([c['stiffness'] / u['stiffness'] for u, c in pairs])), 3), pairOmegaRatio=round(float(np.median([c['omega1'] / u['omega1'] for u, c in pairs])), 3),
             pairLambdaRatio=round(float(np.median([c['lambda2'] / u['lambda2'] for u, c in pairs])), 3), pairsLambdaHigher=sum(c['lambda2'] > u['lambda2'] for u, c in pairs))
    json.dump(dict(summary=S, graphs=R), open(OUT, 'w'), separators=(',', ':')); print(json.dumps(S, indent=1))
