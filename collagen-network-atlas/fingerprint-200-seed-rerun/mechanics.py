"""Rest stiffness and mode shares for one network: fixed perimeter, uniform in-plane strain, 180 directions."""
import numpy as np

th = np.arange(180) * np.pi / 180
S = np.stack([np.cos(th)**2, np.sin(th)**2, np.sqrt(2) * np.sin(th) * np.cos(th)])


def build(net):
    """Hessian H, free coordinates F and the three unit-strain displacement fields U."""
    X = np.array(net['X'], float)
    n = len(X)
    H = np.zeros((n, n))

    def add(ix, v, k):
        v = np.array(v)
        H[np.ix_(ix, ix)] += k * np.outer(v, v)

    for e in net['edges']:
        i, j, L = e['i'], e['j'], e['L']
        dx = (X[2*j] - X[2*i]) / L
        dy = (X[2*j+1] - X[2*i+1]) / L
        add([2*i, 2*i+1, 2*j, 2*j+1], [-dx, -dy, dx, dy], .08 * e['A'] / L)
    for h in net['hinges']:
        i, j, k = h['i'], h['j'], h['k']
        ux, uy = X[2*i] - X[2*j], X[2*i+1] - X[2*j+1]
        vx, vy = X[2*k] - X[2*j], X[2*k+1] - X[2*j+1]
        u2 = ux*ux + uy*uy
        v2 = vx*vx + vy*vy
        a, b, c, e = uy/u2, -ux/u2, -vy/v2, vx/v2
        add([2*i, 2*i+1, 2*j, 2*j+1, 2*k, 2*k+1], [a, b, -a-c, -b-e, c, e], h['K'])
    F = [d for i in range(net['N']) if X[2*i] not in (0, 1) and X[2*i+1] not in (0, 1) for d in (2*i, 2*i+1)]
    P = X.reshape(-1, 2) - .5
    U = np.zeros((n, 3))
    U[0::2, 0] = P[:, 0]
    U[1::2, 1] = P[:, 1]
    U[0::2, 2] = P[:, 1] / np.sqrt(2)
    U[1::2, 2] = P[:, 0] / np.sqrt(2)
    return H, F, U


def group(lam, tol=1e-3):
    """Join neighbouring eigenvalues closer than 0.1%, as operator-dominance-audit.mjs does."""
    g = [[0]]
    for i in range(1, len(lam)):
        if abs(lam[i] - lam[i-1]) / max(abs(lam[i]), abs(lam[i-1])) > tol:
            g.append([i])
        else:
            g[-1].append(i)
    return g


def spectrum(net):
    """Mean log2 eigenvalue of each group, and each group's share of the relaxation per direction."""
    H, F, U = build(net)
    lam, V = np.linalg.eigh(H[np.ix_(F, F)])
    g = group(lam)
    e = ((V.T @ (H @ U)[F]) @ S)**2 / lam[:, None]
    e = np.array([e[i].sum(0) for i in g])
    return np.array([np.log2(lam[i]).mean() for i in g]), (e / e.sum(0)).T
