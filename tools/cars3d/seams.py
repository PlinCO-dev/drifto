"""Joins the drawings on the body without visible seams.

1. Ties: points that two or more drawings show (specs.py) pull the drawings into line before any paint is laid.
2. Cut: every spot belongs to one drawing. A graph cut runs the joins through places where both drawings look the same.
3. Level: what is left of the difference in shade is spread out over the surface on both sides of a join.
4. Score: the difference that remains along the joins, so a bad seam is caught by a number and not by eye.
"""
import maxflow
import numpy as np
from scipy import ndimage as nd
from scipy import sparse
from scipy.sparse.linalg import cg

VIEWS = ('side', 'top', 'front', 'rear', 'hero', 'twin')  # hero: the front three-quarter drawing; twin: the same, mirrored for the far side
VISIBLE = 32.  # a step in colour (0 to 255) that the eye catches
APART = 260.  # mm
REACH = 260.  # mm over which a tie bends a drawing


class Ties:
    """Bends each drawing a little, so that a detail seen in several of them lands on one spot of the car."""
    def __init__(self, ties, locate, project):
        # locate(view, x, y): the spot on the left flank a sheet pixel shows; project(view, P): the pixel for a spot
        self.at, self.w = {}, {}
        self.wrong = []  # ties whose points lie too far apart to be the same detail: most likely a typing slip
        rows = {v: [] for v in VIEWS}
        for t in ties:
            spots = np.array([locate(v, *p) for v, p in t.items()])
            # the front and rear drawings show lamps and badges face-on: they hardly give way, the others meet half-way
            # and the three-quarter drawing never does
            lead = np.array([1e4 if v == 'hero' else 8. if v in ('front', 'rear') else 1. for v in t])
            spot = lead @ spots / lead.sum()
            if np.linalg.norm(spots - spots.mean(0), axis=1).max() > APART:
                self.wrong.append(t)
            for v, p in t.items():
                if v == 'hero':
                    continue
                rows[v].append((spot, np.array(p) - project(v, spot[None])[0]))
        for v, r in rows.items():
            if r:
                Q, d = np.array([a for a, _ in r]), np.array([b for _, b in r])
                self.at[v] = Q
                # a broad average of the shifts first, then a small local correction: close ties cannot make it swing
                rest = d - self.broad(Q, Q, d)
                self.w[v] = d, np.linalg.solve(self.k(Q, Q, REACH / 2) + .15 * np.eye(len(Q)), rest)

    @staticmethod
    def k(P, Q, reach=REACH):
        return np.exp(-((P[:, None] - Q[None]) ** 2).sum(-1) / reach ** 2)

    def broad(self, P, Q, d):
        k = self.k(P, Q)
        return k @ d / (k.sum(1, keepdims=True) + .15)

    def __call__(self, view, P):
        """Shift in sheet pixels for points P (n, 3)."""
        d = np.zeros((len(P), 2))
        if view not in self.at:
            return d
        L = P * [1, -1, 1]
        L[:, 1] = -abs(P[:, 1])
        Q = self.at[view]
        near = ((L > Q.min(0) - 2.6 * REACH) & (L < Q.max(0) + 2.6 * REACH)).all(1)
        for i in np.array_split(np.where(near)[0], max(1, near.sum() // 200000)):
            d[i] = self.broad(L[i], Q, self.w[view][0]) + self.k(L[i], Q, REACH / 2) @ self.w[view][1]
        if view != 'side':
            d[P[:, 1] > 0, 0] *= -1
        return d


def edges(F):
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
    return np.unique(e, axis=0)


def cut(V, E, want, col, strength=16., rounds=4):
    """One drawing per vertex. want: how well each drawing suits a spot (n, 4); col: its colours there (n, 4, 3)."""
    n = len(V)
    # a poor view costs a little, so that a join may wander to where the drawings agree; a blind one is out of the question
    D = .6 * -np.log(want + 1e-5) + np.where(want < .004, 40., 0.)
    D -= D.min(1, keepdims=True)
    c = col / 255.
    lab = D.argmin(1)
    i, j = E.T
    k = want.shape[1]
    # what a join between drawings a and b costs at each vertex
    M = np.zeros((n, k, k), 'float32')
    for a in range(k):
        for b in range(a):
            m = np.linalg.norm(c[:, a] - c[:, b], axis=1)
            M[:, a, b] = M[:, b, a] = m
    cost = lambda a, b: np.where(a == b, 0, strength * (M[i, a, b] + M[j, a, b]) + .5)
    energy = lambda l: D[np.arange(n), l].sum() + cost(l[i], l[j]).sum()
    best = energy(lab)
    for _ in range(rounds):
        old = best
        for a in range(k):
            A = np.full(n, a)
            g = maxflow.Graph[float](n, len(E))
            g.add_nodes(n)
            e00, e01, e10 = cost(lab[i], lab[j]), cost(lab[i], A[j]), cost(A[i], lab[j])
            # x = 1 means: switch to a. e11 is 0; the rest goes the usual way into the graph
            t1, t0 = D[:, a].astype(float).copy(), D[np.arange(n), lab].astype(float).copy()
            np.add.at(t0, i, e00)
            np.add.at(t0, i, -e10)
            np.add.at(t0, j, e10)
            w = np.maximum(e01 + e10 - e00, 0)
            lo = np.minimum(t0, t1)
            g.add_grid_tedges(np.arange(n), t1 - lo, t0 - lo)
            g.add_edges(i, j, w, np.zeros(len(E)))
            g.maxflow()
            # source side keeps 0
            sw = g.get_grid_segments(np.arange(n))
            new = np.where(sw, a, lab)
            e = energy(new)
            if e < best - 1e-6:
                best, lab = e, new
        if best > old - 1e-3:
            break
    return lab


def level(V, E, lab, col, keep=.004, most=36.):
    """A smooth change of shade per vertex that closes the step at every join (after Waechter et al., Let There Be Color)."""
    n = len(V)
    i, j = E.T
    # across a join, both ends compare the two drawings on the same spot
    s = lab[i] != lab[j]
    gap = np.zeros((len(E), 3))
    a, b = i[s], j[s]
    gap[s] = ((col[a, lab[b]] - col[a, lab[a]]) + (col[b, lab[b]] - col[b, lab[a]])) / 2
    m, one = np.arange(len(E)), np.ones(len(E))
    A = sparse.csr_matrix((np.r_[one, -one], (np.r_[m, m], np.r_[i, j])), (len(E), n))
    # paint from the three-quarter drawing keeps its shade: the others come to meet it
    M = A.T @ A + sparse.diags(np.where(lab >= 4, 1., keep))
    out = np.stack([cg(M, A.T @ gap[:, q], rtol=1e-4, maxiter=2000)[0] for q in range(3)], 1)
    return np.clip(out, -most, most)


def score(V, E, lab, col, shade, seen):
    """How visible the joins are: share of their length (in %) with a step in colour above VISIBLE, and the worst spots (mm)."""
    i, j = E.T
    s = (lab[i] != lab[j]) & seen[i] & seen[j]
    a, b = i[s], j[s]
    here = lambda p, l, q: col[p, l] + shade[q]
    d = np.linalg.norm(here(a, lab[b], b) - here(a, lab[a], a) + here(b, lab[b], b) - here(b, lab[a], a), axis=1) / 2 / 3 ** .5
    l = np.linalg.norm(V[a] - V[b], axis=1)
    mid = (V[a] + V[b]) / 2
    spots = []
    for k in np.argsort(-d):
        if len(spots) == 3 or d[k] < VISIBLE:
            break
        if all(np.linalg.norm(mid[k] - q) > 300 for q in spots):
            spots.append(mid[k])
    return round(float(100 * l[d > VISIBLE].sum() / l.sum()), 1), [[int(v) for v in q] for q in spots]


class Field:
    """Spreads the vertices' choice of drawing and shade over the space around the body, to look up at any point."""
    def __init__(self, V, lab, shade, o, h, shape, soft=.75):
        g = np.round((V - o) / h).astype(int)
        g = np.clip(g, 0, np.array(shape) - 1)
        self.o, self.h = o, h
        self.w, self.s = [], []
        far = lambda q, s: nd.gaussian_filter(q, s, mode='constant', truncate=3)
        for k in range(len(VIEWS)):
            m = lab == k
            q = np.zeros(shape, 'float32')
            np.add.at(q, tuple(g[m].T), 1)
            self.w.append(far(q, soft) + 1e-4 * far(q, 2.5))
            d = far(q, 1.5) + 1e-9
            sh = []
            for c in range(3):
                q = np.zeros(shape, 'float32')
                np.add.at(q, tuple(g[m].T), shade[m, c])
                sh.append(far(q, 1.5) / d)
            self.s.append(sh)

    def __call__(self, P):
        c = ((P - self.o) / self.h).T
        look = lambda q: nd.map_coordinates(q, c, order=1, mode='nearest')
        w = np.stack([look(q) for q in self.w], -1) + 1e-12
        w = w ** 3
        w /= w.sum(-1, keepdims=True)
        return w, np.stack([np.stack([look(q) for q in s], -1) for s in self.s], 1)
