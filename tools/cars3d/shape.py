"""Turns the outlines of a sheet into a solid body, as a signed distance field (mm, positive inside)."""
import cv2
import numpy as np
from scipy import ndimage as nd
from skimage import measure
from sheet import smooth

G = 4.  # mm per cell of the flat distance maps
H = 16.  # mm per cell of the solid


def smin(a, b, k):
    h = np.maximum(k - abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k / 4


def smax(a, b, k):
    return -smin(-a, -b, k)


class Flat:
    """Signed distance to a closed outline, looked up anywhere."""
    def __init__(self, pts, soft=1.5):
        p = np.asarray(pts, float)
        self.o = p.min(0) - 400
        n = np.ceil((p.max(0) + 400 - self.o) / G).astype(int)
        m = np.zeros((n[1], n[0]), 'uint8')
        cv2.fillPoly(m, [np.round((p - self.o) / G * 16).astype('int32')], 1, shift=4)
        d = (nd.distance_transform_edt(m) - nd.distance_transform_edt(1 - m)) * G
        self.d = nd.gaussian_filter(d, soft)

    def __call__(self, a, b):
        return nd.map_coordinates(self.d, [(b - self.o[1]) / G, (a - self.o[0]) / G], order=1, mode='nearest')


class Body:
    def __init__(self, sh):
        self.sh, s = sh, sh.s
        k = sh.k
        xs, top = sh.envelope()
        S0, S1, S2, S3 = s['S']
        a, b = s['wingx']
        d = [(x, y) for x, y in s['deck'] if x >= a]
        j = int(a - 2 - xs[0])
        d = np.array([(xs[j], top[j])] + d, float)
        hide = xs >= d[0, 0]
        top = np.where(hide, np.where(xs < d[-1, 0], np.interp(xs, d[:, 0], d[:, 1]), np.maximum(top, d[-1, 1])), top)
        belt = np.interp(xs, *np.array(s['belt'], float).T)
        cab = (xs > S0) & (xs < S3)
        low = np.where(cab, np.maximum(belt, top), top)
        low = smooth(low, 3)
        roof = smooth(top, 3)
        ys, na, nb = sh.ends()
        na, nb = smooth(na, 1.2), smooth(nb, 1.2)
        # side view of the lower body, as one closed outline; nose and tail follow the drawing row by row
        zt = lambda x: np.interp(x, xs, low)
        nose = [(sh.nose + n, y) for y, n in zip(ys, na) if y > zt(sh.nose + n + .5)]
        tail = [(sh.tail - n, y) for y, n in zip(ys, nb) if y > zt(sh.tail - n - .5)]
        hy = s['wheel'][2]
        yb = hy + 17
        line = [(x, y) for x, y in zip(xs + .5, low) if nose[0][0] < x < tail[0][0]]
        poly = line + tail + [(tail[-1][0] - 2, yb - 4), (s['wheel'][1] + 34, yb - 1), (s['wheel'][0] + 34, yb), (nose[-1][0] + 1, yb)] + nose[::-1]
        P = np.array(poly)
        self.side = Flat(np.c_[sh.X(P[:, 0]), sh.Z(P[:, 1])], 2)
        # top view of the lower body
        ty, hw = sh.halfwidth()
        hw = smooth(hw, 1.3) * sh.kt
        X = sh.tX(ty + .5)
        self.wX, self.w = X, hw
        plan = [(-1, 0)] + list(zip(X, hw)) + [(sh.L + 1, 0)] + list(zip(X, -hw))[::-1]
        self.plan = Flat(plan, 3)
        self.noff = (sh.Z(ys)[::-1], na[::-1] * k, nb[::-1] * k)
        # waist without the arches, used above the wheels
        core = hw.copy()
        for c in s['wheel'][:2]:
            c = sh.X(c)
            r = (s['wheel'][3] + 16) * k
            j = abs(X - c) < r
            e = np.where(j)[0]
            core[e] = np.minimum(core[e], np.interp(X[e], [X[e[0]], X[e[-1]]], [hw[e[0]], hw[e[-1]]]))
        self.core = smooth(core, 3)
        self.belt = (sh.X(xs), sh.Z(low))
        self.roofz = sh.Z(roof)
        # cabin: the roofline closed off below the belt
        i = (xs >= S0 - 1) & (xs <= S3 + 1)
        lo = sh.Z(max(belt)) - 250
        c = np.c_[sh.X(xs[i]), sh.Z(roof[i])]
        c = np.r_[c, [[c[-1, 0] + 60, lo], [c[0, 0] - 60, lo]]]
        self.cab = Flat(c, 2)
        self.cabX = [sh.X(v) for v in s['S']]
        self.zroof = self.roofz[i].max()
        self.ra = (s['wheel'][3] + 3) * k
        self.hubs = [sh.X(v) for v in s['wheel'][:2]]
        self.hz = s['wheel'][3] * k

    def lower(self, X, Y, Z):
        y = abs(Y)
        zs, na, nb = self.noff
        L = self.sh.L
        fn, ft = np.clip(1 - X / 700, 0, 1), np.clip(1 - (L - X) / 700, 0, 1)
        x = X - np.interp(Z, zs, na) * fn + np.interp(Z, zs, nb) * ft
        w = np.interp(X, self.wX, self.w)
        zb = np.interp(X, *self.belt)
        # arches stand out only as high as the wheels: above them the wing narrows to the waist
        up = np.clip((Z - (self.hz + self.ra)) / 160, 0, 1)
        inset = (w - np.interp(X, self.wX, self.core)) * up * up * (3 - 2 * up)
        inset = inset + np.clip((230 - Z) / 100, 0, 1) * 18 + np.clip((Z - self.hz * 1.5) / 400, 0, 1) ** 2 * 45
        q = np.clip(y / np.maximum(w, 1), 0, 1)
        drop = 34 * q ** 3
        return smin(self.plan(x, y) - inset, self.side(X, Z + drop), 120)

    def cabin(self, X, Y, Z):
        s, sh = self.sh.s, self.sh
        y = abs(Y)
        c0, c1, c2, c3 = self.cabX
        kt = sh.kt
        t = np.clip((X - c1) / (c2 - c1), 0, 1)
        bw, rw = (s['bw'][0] * (1 - t) + s['bw'][1] * t) * kt, (s['rw'][0] * (1 - t) + s['rw'][1] * t) * kt
        zb = np.interp(X, [c0, c3], [np.interp(c0, *self.belt), np.interp(c3, *self.belt)])
        h = np.clip((Z - zb) / (self.zroof - 60 - zb), -1, 1.3)
        half = bw + (rw - bw) * np.where(h > 0, abs(h) ** 1.15, h * .2)
        q = (y / (s['bw'][0] * kt)) ** 2
        mid = (c1 + c2) / 2
        x = X - np.where(X < mid, s['bow'][0] * sh.k * q * np.clip((mid - X) / (mid - c0), 0, 1), 0) \
            + np.where(X >= mid, s['bow'][1] * sh.k * q * np.clip((X - mid) / (c3 - mid), 0, 1), 0)
        return smin(self.cab(x, Z + 30 * (y / rw) ** 2), (half - y) * .85, 70)

    def field(self, X, Y, Z):
        d = self.lower(X, Y, Z)
        if not self.sh.s.get('open'):
            d = smax(d, self.cabin(X, Y, Z), 30)
        else:
            c0, c3 = self.cabX[0] + 260, self.cabX[3] - 20
            bw = 63 * self.sh.kt
            tub = np.minimum(smin(smin(X - c0, c3 - X, 120), bw - abs(Y), 160), Z - 330)
            d = np.minimum(d, -tub)
        w = np.interp(X, self.wX, self.w)
        for c in self.hubs:
            cyl = np.minimum(self.ra - np.hypot(X - c, Z - self.hz), abs(Y) - (w - 330))
            d = np.minimum(d, -cyl)
        return d

    def solid(self):
        L = self.sh.L
        W = self.w.max() + 48
        x = np.arange(-64, L + 64, H)
        n = int(np.ceil(W / H))
        y = np.arange(-n, n + 1) * H
        z = np.arange(48, self.zroof + 64, H)
        half = y[n:]
        F = np.empty((len(x), len(half), len(z)), 'float32')
        YY, ZZ = np.meshgrid(half, z, indexing='ij')
        for i, a in enumerate(x):
            F[i] = self.field(np.full(YY.shape, a), YY, ZZ)
        F = np.concatenate([F[:, :0:-1], F], 1)
        self.F, self.o = F, np.array([x[0], y[0], z[0]])
        v, f, _, _ = measure.marching_cubes(F, 0)
        self.N = nd.gaussian_filter(F, 1.6)
        self.broad = nd.gaussian_filter(F, 3.2)  # calmer: decides which drawing paints a spot, so the joins run straight
        return v * H + self.o, f[:, ::-1]

    def normals(self, P, broad=False):
        S = self.broad if broad else self.N
        c = ((P - self.o) / H).T
        e = np.eye(3) * .7
        g = np.stack([nd.map_coordinates(S, c + e[i][:, None], order=1, mode='nearest') - nd.map_coordinates(S, c - e[i][:, None], order=1, mode='nearest') for i in range(3)], 1)
        return -g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)

    def depth(self, axis, sign):
        """Where a straight look along an axis first meets the body: position on that axis per cell, NaN where it misses."""
        F = np.moveaxis(self.F, axis, 2)
        if sign < 0:
            F = F[..., ::-1]
        hit = F > 0
        i = hit.argmax(2)
        ok = hit.any(2) & (i > 0)
        i = np.maximum(i, 1)
        a = np.take_along_axis(F, i[..., None] - 1, 2)[..., 0]
        b = np.take_along_axis(F, i[..., None], 2)[..., 0]
        p = i - 1 + a / np.where(a - b == 0, 1, a - b)
        if sign < 0:
            p = F.shape[2] - 1 - p
        d = p * H + self.o[axis]
        near = nd.distance_transform_edt(~ok, return_indices=True)[1]
        return d[tuple(near)]
