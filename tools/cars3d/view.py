"""The cameras behind the front and rear drawings, worked out from the points matched in specs.py."""
import numpy as np
from scipy.optimize import least_squares


def raw(q, P, name, L):
    f, D, Hc, cu, cv = q
    x, y = (P[:, 0], P[:, 1]) if name == 'front' else (L - P[:, 0], -P[:, 1])
    depth = D + x
    return cu - f * y / depth, cv - f * (P[:, 2] - Hc) / depth


def project(cam, P, name, L):
    """Where each point of the car lies on the front or rear drawing, in sheet pixels."""
    u, v = raw(cam['q'], P, name, L)
    return u, np.interp(v, cam['got'], cam['want'], left=None, right=None) + np.minimum(v - cam['got'][0], 0) + np.maximum(v - cam['got'][-1], 0)


def fit(sh, body, name):
    """A camera through the matched points; what is left over (the drawings are not quite true to each other) goes into a gentle row-by-row shift."""
    s = sh.s
    S0, S1, S2, S3 = s['S']
    roof, a, b, *more = s['match'][name]
    xs, top = body.belt[0], body.roofz
    env = lambda X: np.interp(X, xs, top)
    pts = []
    if roof is not None:
        X = xs[np.argmax(top)]
        pts.append((X, top.max(), roof))
    p, q = (S1, S0) if name == 'front' else (S2, S3)
    if a is not None:
        pts.append((sh.X(p), env(sh.X(p)), a))
    pts.append((sh.X(q), env(sh.X(q)), b))
    pts += [(sh.X(x), sh.Z(y), v) for x, y, v in more]
    P = np.array([(x, 0, z) for x, z, _ in pts])
    want = np.array([v for *_, v in pts], float)
    c = np.where(sh.v[name]['mask'].any(0))[0]
    cu = sh.v[name]['x'] + (c[0] + c[-1] + 1) / 2
    span = c[-1] - c[0] + 1
    hub = body.hubs[0 if name == 'front' else 1]
    W = np.interp(hub, body.wX, body.w)
    edge = np.array([(hub, W, 300.)])

    def miss(q):
        f, D, Hc, cv = q * [1e4, 1e4, 1e3, 1e3]
        u, _ = raw((f, D, Hc, cu, cv), edge, name, sh.L)
        _, v = raw((f, D, Hc, cu, cv), P, name, sh.L)
        return np.r_[v - want, (abs(u - cu) - span / 2) * 1.5, (D - 15000) / 2500]
    r = least_squares(miss, [span * 15000 / (2 * W) / 1e4, 1.5, 2., want.mean() / 1e3 - .2])
    f, D, Hc, cv = r.x * [1e4, 1e4, 1e3, 1e3]
    cam = (f, D, Hc, cu, cv)
    _, v = raw(cam, P, name, sh.L)
    o = np.argsort(v)
    return dict(q=cam, got=v[o], want=want[o]), float(np.abs(v - want).max())
