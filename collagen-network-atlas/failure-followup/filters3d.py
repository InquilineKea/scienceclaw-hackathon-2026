"""Does a learned spectral filter transfer between the 64 archived 3D graphs? NumPy only.
usage: python3 filters3d.py DATA_FOLDER OUT.json
Task: turn the local out-of-balance forces under six affine strains into the network's relaxation. Score: share of the relaxation energy recovered.
Filter: a polynomial in the block-Jacobi preconditioned stiffness matrix (or, for comparison, in the graph's normalised adjacency), 8 or 16 coefficients.
Coefficients are fitted on four 512-node uniform unaligned graphs (seeds 11, 23, 37, 41), frozen, and scored on other seeds (53, 67, 79, 97)."""
import glob, json, os, sys
from multiprocessing import Pool
import numpy as np
from modes3d import held
KM = 17


def one(g):
    X, e = np.array(g['coords'], float), np.array(g['edges'], int); N = len(X); d = X[e[:, 1]] - X[e[:, 0]]; L = np.linalg.norm(d, axis=1); n = d / L[:, None]; k = 1 / (L * L.sum())
    free = np.setdiff1d(np.arange(N), held(X)); nf = len(free); pos = -np.ones(N, int); pos[free] = np.arange(nf); C = np.zeros((len(e), 3 * nf))
    for s, c in ((-1, 0), (1, 1)):
        j = pos[e[:, c]]; m = np.where(j >= 0)[0]
        for a in range(3): C[m, 3 * j[m] + a] = s * n[m, a]
    K = C.T @ (C * k[:, None]); ext = []
    for a, b in ((0, 0), (1, 1), (2, 2), (1, 2), (0, 2), (0, 1)):
        E = np.zeros((3, 3)); E[a, b] += .5; E[b, a] += .5; ext.append(((d @ E) * n).sum(1))
    ext = np.array(ext).T; F = -(C.T @ (k[:, None] * ext)); U = np.linalg.solve(K, F); whole = (F * U).sum(0)
    blk = np.linalg.inv(np.stack([K[3 * i:3 * i + 3, 3 * i:3 * i + 3] for i in range(nf)])); D = lambda Z: np.einsum('nij,njl->nil', blk, Z.reshape(nf, 3, -1)).reshape(3 * nf, -1)
    A = np.zeros((N, N)); A[e[:, 0], e[:, 1]] = A[e[:, 1], e[:, 0]] = 1; dg = A.sum(1); An = (A / np.sqrt(np.outer(dg, dg)))[np.ix_(free, free)]
    def cheb(op, b):
        P = [b, op(b)]
        for _ in range(KM - 2): P.append(2 * op(P[-1]) - P[-2])
        return np.array(P)
    out = dict(n=N, cl=bool(g['clustered']) if 'clustered' in g else 'cluster1' in g['id'], al='align1' in g['id'], seed=int(g['id'].split('_')[1][1:]))
    for nm, op in (('stiffness', lambda Z: Z - D(K @ Z)), ('graph', lambda Z: (An @ Z.reshape(nf, -1)).reshape(3 * nf, -1))):
        P = cheb(op, D(F)); G, b = [], []
        for l in range(6): p = P[:, :, l]; G.append(p @ (K @ p.T) / whole[l]); b.append(p @ F[:, l] / whole[l])
        out[nm] = (np.array(G), np.array(b))
    return out


def fit(rs, op, K):
    G = np.mean([r[op][0][:, :K, :K].mean(0) for r in rs], 0); b = np.mean([r[op][1][:, :K].mean(0) for r in rs], 0); return np.linalg.solve(G + 1e-9 * np.trace(G) / K * np.eye(K), b)
def share(rs, op, t): K = len(t); return float(np.mean([np.mean([2 * b[:K] @ t - t @ G[:K, :K] @ t for G, b in zip(*r[op])]) for r in rs]))
def textbook(K, lo):       # Chebyshev solver polynomial for 1/(1-x) on [-1, 1-lo]; one number to tune
    x = np.cos(np.pi * (np.arange(4000) + .5) / 4000); x = (x + 1) / 2 * (2 - lo) - 1; a, b = -1, 1 - lo; z = lambda y: (2 * y - a - b) / (b - a); T = np.polynomial.chebyshev.Chebyshev.basis(K)
    return np.polynomial.chebyshev.chebfit(x, (1 - T(z(x)) / T(z(1.0))) / (1 - x), K - 1)


if __name__ == '__main__':
    G = [g for f in sorted(glob.glob(os.path.join(sys.argv[1], 'graph-geometry-*.json'))) for g in json.load(open(f))]
    with Pool(4) as p: R = p.map(one, G, chunksize=1)
    A, B = (11, 23, 37, 41), (53, 67, 79, 97); S = lambda n, c, a, s: [r for r in R if (r['n'], r['cl'], r['al']) == (n, c, a) and r['seed'] in s]
    src = S(512, False, False, A); T = {'Same type, new networks': (512, False, False), 'Twice the nodes': (1024, False, False), 'Aligned fibres': (512, False, True), 'Clustered nodes': (512, True, False), 'Bigger, clustered and aligned': (1024, True, True)}; out = []
    for K in (4, 8, 16):
        t, tg = fit(src, 'stiffness', K), fit(src, 'graph', K); lo = max(np.geomspace(.001, .8, 25), key=lambda l: share(src, 'stiffness', textbook(K, l)))
        for nm, c in T.items():
            q = S(*c, B); out.append(dict(coefficients=K, target=nm, learned=round(share(q, 'stiffness', t), 4), textbook=round(share(q, 'stiffness', textbook(K, lo)), 4), graph=round(share(q, 'graph', tg), 4), graphRefit=round(share(q, 'graph', fit(q, 'graph', K)), 4)))
    keys = [(n, c, a) for n in (512, 1024) for c in (False, True) for a in (False, True)]; M = np.array([[np.mean([share(S(*b, s2), 'stiffness', fit(S(*a, s1), 'stiffness', 8)) for s1, s2 in ((A, B), (B, A))]) for b in keys] for a in keys])
    res = dict(rows=out, worstLossAcross64Pairings=round(float((np.diag(M)[None] - M).max()), 4)); json.dump(res, open(sys.argv[2], 'w'), separators=(',', ':')); print(json.dumps(res, indent=0))
