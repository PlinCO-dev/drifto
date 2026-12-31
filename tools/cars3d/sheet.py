"""Reads a drawing sheet: cuts out the views, finds the outlines and turns them into millimetres.

Car space, in mm: X back from the nose, Y out to the car's right, Z up from the ground.
"""
import os
import cv2
import numpy as np
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
UP = 4  # the drawings are small: textures are taken from a smoothed 4x enlargement
WIDTH = .94  # the top views are drawn a little wider than the front and rear views allow; this splits the difference


def outline(im):
    """Everything that is not the white paper around the car (white paint is kept: the ink encloses it)."""
    h, w = im.shape[:2]
    paper = (im.min(2) > 226).astype('uint8')
    pad = np.pad(paper, 1, constant_values=1)
    lab, _ = nd.label(pad)
    m = lab[1:-1, 1:-1] != lab[0, 0]
    lab, n = nd.label(m)
    size = nd.sum(m, lab, range(1, n + 1))
    return lab == 1 + int(np.argmax(size))


def smooth(a, s):
    return nd.gaussian_filter1d(np.asarray(a, float), s, mode='nearest')


def spread(im, ok):
    """Fills everything outside ok with a soft average of the nearest paint, so stepped outlines leave no streaks."""
    out, done = im.astype(float), ok.copy()
    for s in (1.6, 4, 12, 60):
        w = cv2.GaussianBlur(ok.astype(float), (0, 0), s)
        c = cv2.GaussianBlur(im * ok[..., None].astype(float), (0, 0), s) / np.maximum(w, 1e-9)[..., None]
        new = ~done & (w > .06)
        out[new] = c[new]
        done |= new
    return np.clip(out, 0, 255).astype('uint8')


def ink(img, rounds=3, block=9, tensor=17, blend=.5):
    """Straightens stepped pixel lines: sharpens across each line and smooths along it (a coherence-enhancing shock filter)."""
    h, w = img.shape[:2]
    for _ in range(rounds):
        g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        e = cv2.cornerEigenValsAndVecs(cv2.GaussianBlur(g, (0, 0), 2), tensor, 3).reshape(h, w, 3, 2)
        x, y = e[:, :, 1, 0], e[:, :, 1, 1]
        f = np.float32(g)
        gvv = x * x * cv2.Sobel(f, cv2.CV_32F, 2, 0, ksize=block) + 2 * x * y * cv2.Sobel(f, cv2.CV_32F, 1, 1, ksize=block) + y * y * cv2.Sobel(f, cv2.CV_32F, 0, 2, ksize=block)
        lo, hi = cv2.erode(img, None), cv2.dilate(img, None)
        out = np.where((gvv < 0)[..., None], hi, lo)
        img = cv2.addWeighted(img, 1 - blend, out, blend, 0)
    return img


class Sheet:
    def __init__(self, cid, spec):
        self.s = spec
        im = cv2.imread(os.path.join(HERE, 'sheets', cid + '.jpg'))
        self.id, self.img = cid, im
        clean = cv2.bilateralFilter(im, 5, 22, 1.6)
        self.v = {}
        for name, (x, y, w, h) in zip(('front', 'side', 'rear', 'top'), spec['boxes']):
            p = 8
            x, y, w, h = x - p, y - p, w + 2 * p, h + 2 * p
            m = outline(im[y:y + h, x:x + w])
            self.v[name] = dict(x=x, y=y, mask=m, im=clean[y:y + h, x:x + w], raw=im[y:y + h, x:x + w])
        self.measure()

    def measure(self):
        s = self.s
        xf, xr, hy, tr, rr = s['wheel']
        S, m = self.v['side'], self.v['side']['mask']
        self.ground = hy + tr
        belt_y = s['belt'][0][1]
        rows = slice(int(belt_y + 14 - S['y']), int(hy + 15 - S['y']))  # below any wing, above the shadow
        cols = np.where(m[rows].any(0))[0]
        self.nose, self.tail = S['x'] + cols[0], S['x'] + cols[-1] + 1
        self.L = s['len']
        self.k = self.L / (self.tail - self.nose)
        T, t = self.v['top'], self.v['top']['mask']
        r = np.where(t.any(1))[0]
        self.t0, self.t1 = T['y'] + r[0], T['y'] + r[-1] + 1
        self.kt = self.L / (self.t1 - self.t0)
        self.kt *= WIDTH
        c = np.where(t[int(s['T'][1] - T['y']) + 40])[0]
        self.tc = T['x'] + (c[0] + c[-1] + 1) / 2
        self.wx = [self.t0, *s['T'], self.t1]  # top view rows ...
        self.wX = [0, *[self.X(v) for v in s['S']], self.L]  # ... and where the side view puts them

    X = lambda self, sx: (np.asarray(sx, float) - self.nose) * self.k
    Z = lambda self, sy: (self.ground - np.asarray(sy, float)) * self.k
    sx = lambda self, X: X / self.k + self.nose
    sy = lambda self, Z: self.ground - Z / self.k
    ty = lambda self, X: np.interp(X, self.wX, self.wx)
    tX = lambda self, y: np.interp(y, self.wx, self.wX)
    tx = lambda self, Y: Y / self.kt + self.tc

    def envelope(self):
        """Highest inked pixel in every column of the side view: x positions and heights in mm."""
        S = self.v['side']
        m = S['mask']
        xs = np.arange(self.nose, self.tail)
        top = np.array([np.argmax(m[:, int(x - S['x'])]) + S['y'] for x in xs], float)
        return xs, top

    def ends(self):
        """How far the nose and the tail sit back from their foremost point, by height."""
        S, m = self.v['side'], self.v['side']['mask']
        hy = self.s['wheel'][2]
        ys = np.arange(int(self.s['belt'][0][1]) + 6, int(hy + 16))
        a, b = [], []
        for y in ys:
            c = np.where(m[y - S['y']])[0] + S['x']
            a.append(c[0] - self.nose)
            b.append(self.tail - 1 - c[-1])
        return ys, np.array(a, float), np.array(b, float)

    def halfwidth(self):
        """Half the body's width in every row of the top view, mirrors and overhanging wings left out."""
        T, m = self.v['top'], self.v['top']['mask']
        ys = np.arange(self.t0, self.t1)
        w = np.array([(lambda c: (c[-1] - c[0] + 1) / 2)(np.where(m[y - T['y']])[0]) for y in ys], float)
        t = self.s['T']
        a, b = int(t[0] + 14 - self.t0), int(t[1] + 16 - self.t0)
        w[a:b] = np.interp(np.arange(a, b), [a, b], [w[a], w[b]])
        if self.s['wing']['kind'] == 'gt' and self.s['wing']['half'] > 70 or self.s['wing']['kind'] == 'gt':
            e = len(w) - 9
            a = e - 36
            q = np.linspace(0, 1, e - a)
            w[a:e] = np.minimum(w[a:e], w[a] + (w[e] - w[a]) * q + 9 * np.sin(q * np.pi))
        return ys, w

    def cleaned(self):
        """The views as paint: ink outlines, wings, mirrors and wheels painted over with what is next to them, enlarged."""
        s, out = self.s, {}
        xf, xr, hy, tr, rr = s['wheel']
        for name, V in self.v.items():
            m = V['mask'].copy()
            h, w = m.shape
            yy, xx = np.mgrid[:h, :w].astype(float)
            yy += V['y'] + .5
            xx += V['x'] + .5
            if name == 'side':
                m &= yy < hy + 17
                m = nd.binary_erosion(m, iterations=3)
                for x in (xf, xr):
                    m &= np.hypot(xx - x, yy - hy) > tr + 4.5
                    m &= ~((abs(xx - x) < tr + 4.5) & (yy > hy))
                a, b = s['wingx']
                if s['wing']['kind'] != 'lip':
                    d = np.interp(xx, *zip(*s['deck']))
                    m &= ~((xx > a - 1) & (yy < d + 3.5))
            elif name == 'top':
                m = nd.binary_erosion(m, iterations=3)
                a, b = s['T'][0] + 14, s['T'][1] + 16
                half = min(self.halfwidth()[1][int(a - self.t0)], self.halfwidth()[1][int(b - self.t0)])
                m &= ~((yy > a) & (yy < b) & (abs(xx - self.tc) > half - 3))
            else:
                m = nd.binary_erosion(m, iterations=3)
            im = V['im']
            hole = np.zeros(m.shape, bool)
            if name == 'side':
                mx, my, _ = s['mirror']
                hole = ((xx - mx) / 12) ** 2 + ((yy - my) / 9.5) ** 2 < 1
            if name == 'top' and s['wing']['kind'] != 'lip':
                wx0, wx1 = s['wingx']
                y0, y1 = self.ty(self.X(wx0)) + 4, self.ty(self.X(wx1)) - 2
                hole = (yy > y0) & (yy < y1)
            near = spread(im, m & ~hole)
            im = np.where((m | hole)[..., None], im, near)
            if name == 'side':
                im = im.copy()  # behind the mirror: carry on what is just to the right of it, row by row
                e = int(mx - V['x']) + 13
                rows = np.where(hole.any(1))[0]
                for r in rows:
                    im[r, hole[r]] = im[r, e:e + 3].mean(0)
                    c = np.where(hole[r])[0]
                    a = c[0]
                    im[r, a:a + 3] = (im[r, a - 1].astype(float) * .5 + im[r, a:a + 3] * .5)
            elif hole.any():
                # a boot under a wing: carry the rows just in front of the wing back to its rear edge
                r0 = int(y0 - V['y'])
                src = np.median(im[r0 - 5:r0 - 1], 0)
                im[hole] = np.broadcast_to(src, im.shape)[hole]
                im = im.astype('uint8')
            big = cv2.resize(im, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC)
            big = ink(cv2.bilateralFilter(big, 7, 30, 3))
            soft = cv2.GaussianBlur(big, (0, 0), 3)
            out[name] = cv2.addWeighted(big, 1.6, soft, -.6, 0)
        return out
