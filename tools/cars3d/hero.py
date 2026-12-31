"""Makes the car match its front three-quarter drawing before anything else is derived from it.

1. Camera: where the artist stood, from the wheels, the lamps and the matched details.
2. Shape: one smooth change of shape, the same on both sides of the car, that puts the car's outline and details on the drawn ones.
3. Everything that drawing shows is then painted straight from it (build.py). The other drawings only fill in what it cannot see.
"""
import cv2
import numba
import numpy as np
from scipy import sparse
from scipy.optimize import least_squares
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree
from heroes import H, STD
from sheet import UP, ink, outline, spread

INK = 1.1  # pixels: the drawn outline lies outside the paint, and the game draws its own
STEP = 230.  # mm between the control points of the change of shape


@numba.njit(cache=True)
def raster(u, v, z, F, w, h):
    """Depth and triangle under every pixel."""
    Z, I = np.full((h, w), 1e18), np.full((h, w), -1)
    for t in range(len(F)):
        a, b, c = F[t]
        x0, y0, x1, y1, x2, y2 = u[a], v[a], u[b], v[b], u[c], v[c]
        d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9:
            continue
        for y in range(max(0, int(np.ceil(min(y0, y1, y2) - .5))), min(h - 1, int(np.floor(max(y0, y1, y2) - .5))) + 1):
            for x in range(max(0, int(np.ceil(min(x0, x1, x2) - .5))), min(w - 1, int(np.floor(max(x0, x1, x2) - .5))) + 1):
                X, Y = x + .5, y + .5
                m = ((X - x0) * (y2 - y0) - (x2 - x0) * (Y - y0)) / d
                n = ((x1 - x0) * (Y - y0) - (X - x0) * (y1 - y0)) / d
                if m < -1e-6 or n < -1e-6 or m + n > 1 + 1e-6:
                    continue
                q = 1 / ((1 - m - n) / z[a] + m / z[b] + n / z[c])
                if q < Z[y, x]:
                    Z[y, x], I[y, x] = q, t
    return Z, I


class Camera:
    """q: yaw from the nose towards the car's left, pitch, distance (mm), focal length and centre (sheet pixels)."""
    def __init__(self, q, aim):
        self.q, self.aim = np.array(q, float), np.array(aim, float)
        y, p, D = self.q[:3]
        d = np.array([-np.cos(y) * np.cos(p), -np.sin(y) * np.cos(p), np.sin(p)])
        self.right = np.array([np.sin(y), -np.cos(y), 0.])
        up = np.cross(d, self.right)
        self.up = up if up[2] > 0 else -up
        self.fwd, self.eye = -d, self.aim + d * D

    def __call__(self, P):
        q = P - self.eye
        z = q @ self.fwd
        return self.q[4] + self.q[3] * (q @ self.right) / z, self.q[5] - self.q[3] * (q @ self.up) / z, z

    def slope(self, P):
        """How the pixel moves with the point: (n, 2, 3)."""
        q = P - self.eye
        z = q @ self.fwd
        f = self.q[3]
        a = (self.right[None] - (q @ self.right / z)[:, None] * self.fwd) * (f / z)[:, None]
        b = -(self.up[None] - (q @ self.up / z)[:, None] * self.fwd) * (f / z)[:, None]
        return np.stack([a, b], 1)


def contour(V, F, cam, box, k=3):
    """Outline of the car as the camera sees it: pixels and the vertex behind each."""
    x, y, w, h = box
    u, v, z = cam(V)
    Z, I = raster((u - x) * k, (v - y) * k, z, F, w * k, h * k)
    c, _ = cv2.findContours((I >= 0).astype('uint8'), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(c, key=len)[:, 0]
    f = F[I[c[:, 1], c[:, 0]]]
    d = np.hypot(u[f] - (c[:, :1] / k + x), v[f] - (c[:, 1:] / k + y))
    return (c + .5) / k + [x, y], f[np.arange(len(f)), d.argmin(1)], I


def normals2(c, r=9):
    """Outward normal of a closed outline."""
    t = np.roll(c, -r, 0) - np.roll(c, r, 0)
    n = np.c_[t[:, 1], -t[:, 0]] / np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    area = np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1])
    return n if area > 0 else -n


class Bend:
    """Smooth displacement of car space. y is stored for the left side; the right side mirrors it."""
    def __init__(self, L, W, T):
        self.lo = np.array([-STEP, 0, 0.])
        self.n = np.ceil(np.array([L + 2 * STEP, W + 100, T + 200]) / STEP).astype(int) + 3
        self.c = np.zeros((self.n.prod(), 3))
        i = np.arange(self.n.prod()).reshape(self.n)
        R = []
        for ax in range(3):
            for a2 in range(ax, 3):
                if a2 == ax:
                    m = np.moveaxis(i, ax, 0)
                    R.append((np.stack([m[:-2], m[1:-1], m[2:]], -1).reshape(-1, 3), [1, -2, 1], 1.))
                else:
                    m = np.moveaxis(i, (ax, a2), (0, 1))
                    R.append((np.stack([m[1:, 1:], m[1:, :-1], m[:-1, 1:], m[:-1, :-1]], -1).reshape(-1, 4), [1, -1, -1, 1], 2 ** .5))
        S = [sparse.csr_matrix((np.tile(np.array(w, float) * k, len(q)), (np.repeat(np.arange(len(q)), len(w)), q.ravel())), (len(q), i.size)) for q, w, k in R]
        S = sparse.vstack(S)
        self.stiff = (S.T @ S).tocsr()

    def basis(self, P):
        q = np.c_[P[:, 0], abs(P[:, 1]), P[:, 2]]
        g = np.clip((q - self.lo) / STEP + 1, 1, self.n - 2.001)
        b = g.astype(int)
        f = g - b
        w = np.stack([(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f ** 2 + 4) / 6, (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6, f ** 3 / 6], -1)
        o = np.arange(4)
        ix = [np.clip(b[:, a, None] + o - 1, 0, self.n[a] - 1) for a in range(3)]
        idx = (ix[0][:, :, None, None] * self.n[1] + ix[1][:, None, :, None]) * self.n[2] + ix[2][:, None, None, :]
        val = w[:, 0, :, None, None] * w[:, 1, None, :, None] * w[:, 2, None, None, :]
        m = len(P)
        return sparse.csr_matrix((val.ravel(), (np.repeat(np.arange(m), 64), idx.ravel())), (m, self.n.prod()))

    def __call__(self, P):
        p = P.reshape(-1, 3)
        out = np.empty_like(p, float)
        for s in range(0, len(p), 200000):
            q = p[s:s + 200000]
            d = self.basis(q) @ self.c
            d[:, 1] *= np.sign(q[:, 1]) * np.minimum(abs(q[:, 1]) / 120, 1)  # c holds how far outwards
            out[s:s + 200000] = q + d
        return out.reshape(P.shape)

    def solve(self, P, J, r, w, smooth, small):
        """Adds the change that brings the pixels of points P (undeformed) closer by r (m, 2)."""
        B = self.basis(P)
        s = np.sign(P[:, 1]) * np.minimum(abs(P[:, 1]) / 120, 1)
        n = self.n.prod()
        A = []
        for k in range(2):
            A.append(sparse.hstack([sparse.diags(J[:, k, 0]) @ B, sparse.diags(J[:, k, 1] * s) @ B, sparse.diags(J[:, k, 2]) @ B]))
        A = sparse.vstack(A).tocsr()
        W = sparse.diags(np.r_[w, w])
        R = sparse.block_diag([self.stiff] * 3) * smooth + sparse.eye(3 * n) * small
        x0 = self.c.T.ravel()
        x = spsolve((A.T @ W @ A + R).tocsc(), A.T @ W @ np.r_[r[:, 0], r[:, 1]] - R @ x0)
        self.c = self.c + x.reshape(3, n).T


class Hero:
    def __init__(self, sh, body, V, F, find):
        """find: Painter.locate, the spot on the car a pixel of another drawing shows."""
        self.sh, self.h, self.find = sh, H[sh.id], find
        h, s = self.h, sh.s
        self.box = h.get('box', STD)
        x, y, w, t = self.box
        self.img = sh.img[y:y + t, x:x + w]
        R = s['wheel'][3] * sh.k
        bw = lambda X: np.interp(X, body.wX, body.w)
        self.hubs = np.array([(X, -(bw(X) - 16), R) for X in body.hubs])
        P, U, W = list(self.hubs), list(h['hub']), [3., 3.]
        for hub, f in zip(self.hubs, h['foot']):
            P.append(hub - [0, 0, R]), U.append((np.nan, f)), W.append(2.)
        for n, p in h['tie'].items():
            t = s['ties'][n]
            a = np.array([find(v, *q) for v, q in t.items()])
            l = np.array([8. if v in ('front', 'rear') else 1. for v in t])
            P.append(l @ a / l.sum()), U.append(p), W.append(1.5)
        for a, b, *p in h.get('top', ()):
            P.append(find('top', a, b)), U.append(p), W.append(.6)
        for a, b, *p in h['side']:
            P.append(find('side', a, b)), U.append(p), W.append(1.)
        low = sh.Z(s['wheel'][2] + 19)
        x1 = body.hubs[0] - body.ra - 25
        nose = V[V[:, 0] < body.hubs[0]]
        P += [(x1, -bw(x1), low), (nose[abs(nose[:, 2] - low) < 60][:, 0].min(), 0, low)]
        U += list(h['chin'])
        W += [1., 1.]
        self.P, self.U, self.W = np.array(P), np.array(U, float), np.array(W)
        self.edge = self.drawn()
        self.camera(V)
        # the middle line of the nose has to run through the badge
        nose = V[(abs(V[:, 1]) < 20) & (V[:, 0] < body.hubs[0]) & (body.normals(V, True)[:, 0] < -.3)]
        u, v, _ = self.cam(nose)
        self.P = np.r_[self.P, nose[[abs(v - h['badge'][1]).argmin()]]]
        self.U, self.W = np.r_[self.U, [h['badge']]], np.r_[self.W, 1.]
        self.bend = Bend(sh.L, body.w.max(), body.zroof)
        self.fit(V, F)

    def drawn(self):
        """The drawn outline along the rough lines in heroes.py."""
        x, y, w, t = self.box
        k = 4
        im = cv2.resize(self.img, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
        m = (im.min(2) < 200).astype('uint8')
        # the gap between the body and a wing is an outline too
        c, up = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        paper = lambda q: im[cv2.drawContours(np.zeros_like(m), [q], -1, 1, -1).astype(bool) & (m == 0)].min(1).mean() > 248  # and not white paint
        c = [q[:, 0] for q, o in zip(c, up[0]) if len(q) > 120 and (o[3] < 0 or paper(q))]
        n = np.concatenate([normals2(q.astype(float), 12) for q in c])
        c = (np.concatenate(c) + .5) / k + [x, y]
        keep = np.zeros(len(c), bool)
        for l in self.h['line']:
            l = np.array(l, float)
            d = np.r_[0, np.cumsum(np.hypot(*np.diff(l, axis=0).T))]
            q = np.arange(0, d[-1], 1.)
            l = np.c_[np.interp(q, d, l[:, 0]), np.interp(q, d, l[:, 1])]
            keep |= cKDTree(l).query(c)[0] < 5
        return c[keep] - INK * n[keep], n[keep]

    def camera(self, V):
        aim = (self.sh.L / 2, 0, 550.)
        S = np.array([1, 1, 1e4, 1e3, 1e3, 1e3])
        top = self.edge[0][:, 1].min()
        left = self.edge[0][:, 0].min()
        X = V[::9]
        ok = ~np.isnan(self.U)

        def miss(q, far):
            c = Camera(q * S, aim)
            u, v, _ = c(self.P)
            r = np.where(ok, np.c_[u, v] - np.nan_to_num(self.U), 0) * self.W[:, None]
            a, b, _ = c(X)
            r = far * np.tanh(r / far)  # no single detail may turn the camera
            return np.r_[r.ravel(), b.min() - top, a.min() - left, (q[2] - .95) * 6]
        x0, y0, w, t = self.box
        q = [.58, .13, .95, 1.05, (x0 + .56 * w) / 1e3, (y0 + .6 * t) / 1e3]
        for far in (200, 25, 12):
            r = least_squares(miss, q, x_scale=[.1, .1, .3, .3, .02, .02], args=(far,))
            q = r.x
        self.cam = Camera(r.x * S, aim)

    def miss(self, V, F):
        """Distance between the two outlines (pixels of the drawing), along the drawn one."""
        c, i, _ = contour(self.bend(V), F, self.cam, self.box)
        E, N = self.edge
        tr = cKDTree(c)
        near = tr.query(E, k=60)[1]
        d = c[near] - E[:, None]
        along = (d * N[:, None]).sum(-1)
        across = np.abs(d[..., 0] * N[:, None, 1] - d[..., 1] * N[:, None, 0])
        b = across.argmin(1)
        q = np.arange(len(E))
        return along[q, b], i[near[q, b]], across[q, b]

    def fit(self, V, F, rounds=9):
        on = []  # spots that may slide along their drawn line
        for spots, line, *both in self.h['lines']:
            l = np.array(line, float)
            d = np.r_[0, np.cumsum(np.hypot(*np.diff(l, axis=0).T))]
            q = np.linspace(0, d[-1], 300)
            on += [(self.find('top', *p), np.c_[np.interp(q, d, l[:, 0]), np.interp(q, d, l[:, 1])]) for p in spots]
            if both:
                on += [(p * [1, -1, 1], l) for p, l in on[-len(spots):] if p[1] < -50]
        m = len(on)
        self.P = np.r_[self.P, [p for p, _ in on]]
        self.U, self.W = np.r_[self.U, np.zeros((m, 2))], np.r_[self.W, np.full(m, 1.8)]

        def foot():
            u, v, _ = self.cam(self.bend(self.P[-m:]))
            self.U[-m:] = [l[np.hypot(l[:, 0] - a, l[:, 1] - b).argmin()] for a, b, (_, l) in zip(u, v, on)]
        foot()
        ok = ~np.isnan(self.U).any(1)
        u, v, _ = self.cam(self.P)
        self.off = np.c_[u, v] - self.U
        # details on which the drawings are far apart count for less
        self.W = self.W / (1 + (np.nan_to_num(np.linalg.norm(self.off, axis=1)) / 14) ** 2)
        self.log = []
        for n in range(rounds):
            soft = max(.5 ** n, .02)
            E, N = self.edge
            gap, i, off = self.miss(V, F)
            good = (off < 2.5) & (abs(gap) < 30)
            self.log.append(round(float(np.abs(gap[good]).mean()), 2))
            if n == rounds - 1:
                break
            foot()
            P = V[i[good]]
            J = self.cam.slope(self.bend(P))
            # an outline only says how far to go across it, not along it
            ng = N[good]
            Jn = np.einsum('nk,nkd->nd', ng, J)
            r = -gap[good]
            P2 = self.P[ok]
            J2 = self.cam.slope(self.bend(P2))
            u, v, _ = self.cam(self.bend(P2))
            r2 = self.U[ok] - np.c_[u, v]
            PP = np.r_[P, P2]
            JJ = np.r_[np.stack([Jn, 0 * Jn], 1), J2]
            RR = np.r_[np.c_[r, 0 * r], r2]
            WW = np.r_[np.full(len(P), 60. / len(P) * 4), self.W[ok] * 1.5 / (1 + (np.linalg.norm(r2, axis=1) / 8) ** 2 * (n > 2))]
            self.bend.solve(PP, JJ, RR, WW, .004 * soft, 2e-5)
        u, v, _ = self.cam(self.bend(self.P))
        self.left = np.c_[u, v] - self.U

    # --- what the drawing gives to the paint ---
    def pixel(self, P):
        u, v, _ = self.cam(self.bend(P))
        return np.stack([u, v], 1)

    def normals(self, P, N):
        """Directions of the surface after the change of shape."""
        e = 20.
        J = np.stack([(self.bend(P + d) - self.bend(P - d)) / 2 / e for d in np.eye(3) * e], -1)
        n = np.linalg.solve(np.swapaxes(J, 1, 2), N[..., None])[..., 0]
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

    def wheels(self):
        """Wheel centres (outer face, left side) that land on the drawn hubs with the tyres on the ground."""
        out = self.bend(self.hubs)
        self.lift = (out[:, 2] - self.hubs[:, 2]).round().tolist()
        out[:, 2] = self.hubs[:, 2]
        for i, p in enumerate(out):
            for _ in range(6):  # forwards or back only: that is what the drawing shows best
                u, _v, _z = self.cam(p[None])
                p[0] += (self.U[i, 0] - u[0]) / self.cam.slope(p[None])[0][0, 0]
        return out

    def frame(self, x, w, z):
        """An open windscreen's upper corner on the left (x, y, z), so that both corners land on the drawn ones. Starts from x, w, z."""
        want = np.array(self.h['header'], float)

        def miss(q):
            u, v, _ = self.cam(np.array([[q[0], -q[1], q[2]], [q[0], q[1], q[2]]]))
            return np.r_[(np.c_[u, v] - want).ravel(), (q - [x, w, z]) / 150]
        return least_squares(miss, [x, w, z]).x

    def place(self, v, want, size=None, near=None):
        """Moves a bolted-on part (points v, both sides) so that its near half, or the points picked by near, lands on the drawn spot."""
        v = np.array(v)
        pick = v[:, 1] < 0 if near is None else near
        sd = np.sign(v[:, 1]) if near is None else v[:, 1] / abs(v[pick, 1]).mean()
        for _ in range(5):
            u, w, _z = self.cam(v[pick])
            c = np.array([u.min() + u.max(), w.min() + w.max()]) / 2
            m = (v[pick].min(0) + v[pick].max(0)) / 2
            J = self.cam.slope(m[None])[0]
            d = np.linalg.pinv(J) @ (np.array(want) - c)
            v += np.stack([np.full(len(v), d[0]), -d[1] * sd, np.full(len(v), d[2])], 1)
            if size is not None:
                k = np.clip(np.sqrt((size[0] * size[1]) / ((u.max() - u.min()) * (w.max() - w.min()))), .7, 1.4)
                m = m + d
                M = np.stack([np.full(len(v), m[0]), abs(m[1]) * sd, np.full(len(v), m[2])], 1)
                v = M + (v - M) * k
        return v

    def look(self, V, F, solids):
        """Which vertices of the body the drawing shows, and its paint, enlarged. solids: [(points, triangles)] of the parts in front of it."""
        x, y, w, h = self.box
        k = 4
        B = self.bend(V)
        u, v, z = self.cam(B)
        Z, I = raster((u - x) * k, (v - y) * k, z, F, w * k, h * k)
        ok = I >= 0
        for P, T in solids:
            a, b, c = self.cam(np.asarray(P))
            Z2, _ = raster((a - x) * k, (b - y) * k, c, np.asarray(T, np.int64), w * k, h * k)
            ok &= Z2 > Z
        paper = cv2.resize(outline(self.img).astype('uint8'), (w * k, h * k), interpolation=cv2.INTER_NEAREST) > 0
        ok &= paper
        hide = np.zeros((h * k, w * k), 'uint8')
        cv2.fillPoly(hide, [np.int32((np.array(self.h['mirror'], float) + .5 - [x, y]) * k)], 1)
        cv2.polylines(hide, [np.int32((np.array(self.h['mirror'], float) + .5 - [x, y]) * k)], True, 1, 3 * k)
        t = np.linspace(0, 2 * np.pi, 90)
        for p in self.wheels():
            R = p[2] * 1.03
            a, b, _ = self.cam(p + np.c_[np.cos(t) * R, 0 * t, np.sin(t) * R])
            cv2.fillPoly(hide, [np.int32(np.c_[(a - x) * k, (b - y) * k])], 1)
        ok &= hide == 0
        ok = cv2.erode(ok.astype('uint8'), np.ones((3, 3), 'uint8'), iterations=2 * k) > 0
        a, b = np.clip(((u - x) * k).astype(int), 0, w * k - 1), np.clip(((v - y) * k).astype(int), 0, h * k - 1)
        seen = ok[b, a] & (z < Z[b, a] + 30)
        im = cv2.bilateralFilter(self.img, 5, 22, 1.6)
        good = ok[k // 2::k, k // 2::k]
        im = np.where(good[..., None], im, spread(im, good)).astype('uint8')
        big = cv2.resize(im, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC)
        big = ink(cv2.bilateralFilter(big, 7, 30, 3))
        self.paint = cv2.addWeighted(big, 1.6, cv2.GaussianBlur(big, (0, 0), 3), -.6, 0)
        self.ok = ok
        return seen
