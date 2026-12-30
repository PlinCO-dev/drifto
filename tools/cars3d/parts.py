"""Everything bolted on: wheels, wings, mirrors, pipes, and the S2000's cabin. Same car space as shape.py (mm)."""
import numpy as np


class Mesh:
    def __init__(self):
        self.v, self.f, self.c = [], [], []  # points, triangles, colour name per triangle

    def add(self, v, f, col):
        v = np.asarray(v, float)
        n = len(self.v)
        self.v.extend(v.tolist())
        for t in f:
            for i in range(1, len(t) - 1):
                self.f.append((n + t[0], n + t[i], n + t[i + 1]))
                self.c.append(col)
        return self

    def mirror(self):
        """The same parts again on the other side of the car."""
        n = len(self.v)
        self.v += [[x, -y, z] for x, y, z in self.v]
        self.f += [(n + a, n + c, n + b) for a, b, c in self.f]
        self.c += self.c
        return self

    def join(self, o):
        n = len(self.v)
        self.v += o.v
        self.f += [tuple(n + i for i in t) for t in o.f]
        self.c += o.c
        return self


def signed(v, f):
    v = np.asarray(v, float)
    return sum(np.dot(v[t[0]], np.cross(v[t[i]], v[t[i + 1]])) for t in f for i in range(1, len(t) - 1))


def solid(m, v, f, col):
    v = np.asarray(v, float)
    if signed(v - v.mean(0), f) < 0:
        f = [t[::-1] for t in f]
    return m.add(v, f, col)


def prism(m, pts, y0, y1, col, axis=1, bevel=0):
    """A flat outline pushed out from y0 to y1."""
    n = len(pts)
    p = np.asarray(pts, float)
    c = p.mean(0)
    rings = [(y0, 0), (y1, 0)] if not bevel else [(y0, bevel), (y0 + bevel, 0), (y1 - bevel, 0), (y1, bevel)]
    v = []
    for y, b in rings:
        d = p - c
        q = c + d * np.maximum(1 - b / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1), .1)
        v += [np.insert(a, axis, y) for a in q]
    r = len(rings)
    f = [[k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i] for k in range(r - 1) for i in range(n)]
    f += [list(range(n))[::-1], list(range((r - 1) * n, r * n))]
    return solid(m, v, f, col)


def box(m, lo, hi, col, bevel=0):
    (x0, y0, z0), (x1, y1, z1) = lo, hi
    return prism(m, [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y0, y1, col, bevel=bevel)


def tube(m, path, r, col, n=8, squash=1):
    p = np.asarray(path, float)
    v, f = [], []
    for i, a in enumerate(p):
        t = p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]
        t /= np.linalg.norm(t)
        u = np.cross(t, [0, 0, 1.] if abs(t[2]) < .9 else [1., 0, 0])
        u /= np.linalg.norm(u)
        w = np.cross(t, u)
        for k in range(n):
            q = 2 * np.pi * k / n
            v.append(a + r * (np.cos(q) * u + np.sin(q) * w * squash))
    L = len(p)
    f = [[i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k] for i in range(L - 1) for k in range(n)]
    f += [list(range(n))[::-1], list(range((L - 1) * n, L * n))]
    return solid(m, v, f, col)


def lathe(m, prof, cols, n=28, axis=1, at=(0, 0, 0)):
    """Spin (radius, offset) points round an axis. cols: one colour per band. The outside is on the left of the profile's direction."""
    P = np.asarray(prof, float)
    L = len(P)
    a = 2 * np.pi * np.arange(n) / n
    v = []
    for r, y in P:
        for q in a:
            c = [r * np.cos(q), r * np.sin(q)]
            v.append(np.insert(c, axis, y) + np.asarray(at))
    b0 = len(m.v)
    f, cs = [], []
    for i in range(L - 1):
        j = (i + 1) % L
        for k in range(n):
            t = [i * n + k, i * n + (k + 1) % n, j * n + (k + 1) % n, j * n + k]
            f.append(t[::-1])
            cs.append(cols[i])
    m.v.extend(np.asarray(v).tolist())
    for t, c in zip(f, cs):
        for i in (1, 2):
            m.f.append((b0 + t[0], b0 + t[i], b0 + t[i + 1]))
            m.c.append(c)
    return m


def wheel(R, rr, width, spokes, double, caliper):
    """One wheel round its own centre, face towards -Y (the car's left). R tyre radius, rr rim radius."""
    m = Mesh()
    o = -width / 2  # outer face
    # section of the tyre and rim, from the hub barrel at the back, over the tread, to the rim lip in front
    prof = [(rr - 14, -o - 6), (rr + 4, -o), (R - 22, -o), (R - 4, -o - 14), (R, -o - 40), (R, o + 40), (R - 4, o + 14), (R - 22, o), (rr + 6, o - 2),
            (rr + 3, o + 2), (rr - 4, o - 1), (rr - 15, o + 3), (rr - 22, o + 30), (rr - 30, 30)]
    cols = ['tyre', 'tyre', 'tyre', 'tread', 'tread', 'tread', 'tyre', 'tyre', 'tyre', 'rim', 'rim', 'rimdark', 'barrel']
    lathe(m, prof[::-1], cols[::-1], n=36)
    n = 24
    # closed back, brake disc
    lathe(m, [(rr - 30, 30), (1, 30)][::-1], ['barrel'], n=n)
    lathe(m, [(rr * .74, o + 82), (rr * .74, o + 60), (rr * .3, o + 60)][::-1], ['disc', 'disc'], n=n)
    if caliper:
        a = np.linspace(-.6, .6, 6)
        ring = [((rr * .80) * np.cos(t), (rr * .80) * np.sin(t)) for t in a] + [((rr * .5) * np.cos(t), (rr * .5) * np.sin(t)) for t in a[::-1]]
        prism(m, ring, o + 44, o + 92, 'caliper')
    dish = 26
    k = spokes * (2 if double else 1)
    w0, w1 = (rr * .17, rr * .13) if spokes <= 6 and not double else (rr * .085, rr * .07)
    if spokes == 5:
        w0, w1 = rr * .15, rr * .15
    for i in range(k):
        t = 2 * np.pi * (i // 2 if double else i) / spokes + np.pi / 2
        if double:
            t += (.17 if i % 2 else -.17)
        c, s = np.cos(t), np.sin(t)
        r0, r1 = rr * .16, rr - 12
        v = []
        for r, w, y in ((r0, w0, o + dish), (rr * .62, (w0 + w1) / 2, o + 13), (r1, w1, o + 7)):
            for a, yy in ((-w, y + 9), (-w * .72, y), (w * .72, y), (w, y + 9), (w, y + 34), (-w, y + 34)):
                v.append((r * c - a * s, yy, r * s + a * c))
        f = [[j * 6 + q, j * 6 + (q + 1) % 6, (j + 1) * 6 + (q + 1) % 6, (j + 1) * 6 + q] for j in (0, 1) for q in (0, 1, 2)]
        f += [[j * 6 + q, j * 6 + (q + 1) % 6, (j + 1) * 6 + (q + 1) % 6, (j + 1) * 6 + q] for j in (0, 1) for q in (3, 5)]
        g = Mesh()
        solid(g, v, f, 'rim')
        cols = ['rim' if q in (1,) else 'rimdark' for j in (0, 1) for q in (0, 1, 2)] + ['rimdark'] * 4
        g.c = [c2 for c2 in cols for _ in (0, 1)]
        # open shells have no reliable volume: point every face away from the spoke's middle line
        V = np.array(g.v)
        for n_, tri in enumerate(g.f):
            p = V[list(tri)]
            nn = np.cross(p[1] - p[0], p[2] - p[0])
            mid = p.mean(0)
            rad = mid[0] * c + mid[2] * s
            axis = np.array([rad * c, np.mean([q[1] for q in V]), rad * s])
            if nn @ (mid - axis) < 0:
                g.f[n_] = tri[::-1]
        m.join(g)
    lathe(m, [(rr * .24, o + 40), (rr * .24, o + dish), (rr * .2, o + dish - 5), (rr * .11, o + dish - 5), (rr * .10, o + dish - 13), (1, o + dish - 15)], ['rimdark', 'rim', 'rim', 'hub', 'hub'], n=16)
    return m


def foil(m, x0, x1, z0, z1, half, col, tilt=0, n=1, bow=0):
    """A wing blade: a thin aerofoil right across the car. bow: how far the ends sweep forward."""
    c, t = x1 - x0, max(z1 - z0, 14)
    sec = [(0, .45), (.08, .78), (.3, 1), (.65, .9), (1, .62), (1, .42), (.6, .25), (.25, 0), (.06, .15)]
    ys = np.linspace(-half, half, 2 * n + 1) if bow else [-half, half]
    v, L = [], len(sec)
    for y in ys:
        for a, b in sec:
            v.append((x0 + a * c - bow * (y / half) ** 2, y, z0 + b * t + tilt * (a - .5) * c))
    f = [[i * L + k, i * L + (k + 1) % L, (i + 1) * L + (k + 1) % L, (i + 1) * L + k] for i in range(len(ys) - 1) for k in range(L)]
    f += [list(range(L))[::-1], list(range((len(ys) - 1) * L, len(ys) * L))]
    return solid(m, v, f, col)


def wing(sh, deckz):
    s, m = sh.s['wing'], Mesh()
    X, Z, kt = sh.X, sh.Z, sh.kt
    x0, x1, y0, y1 = s['blade']
    x0, x1, z0, z1 = X(x0), X(x1), Z(y1), Z(y0)
    half, col = s['half'] * kt, s['col']
    blade = s.get('bladecol', col)
    if s['kind'] == 'lip':
        q = Mesh()
        n = 9
        ys = np.linspace(-half, half, n)
        v = []
        for y in ys:
            u = (y / half) ** 2
            fx = x0 - 30 * u
            v += [(fx, y, deckz(fx) - 25), (fx + 20, y, deckz(fx + 20) + 12), (x1 - 40 * u, y, z1 - 14 * u), (x1 - 40 * u, y, z1 - 24 - 14 * u), ((x0 + x1) / 2, y, z0 - 40)]
        L = 5
        f = [[i * L + k, i * L + (k + 1) % L, (i + 1) * L + (k + 1) % L, (i + 1) * L + k] for i in range(n - 1) for k in range(L)] + [list(range(L))[::-1], list(range((n - 1) * L, n * L))]
        return solid(m, v, f, col)
    if s['kind'] == 'gt':
        foil(m, x0, x1, z0, z1, half, blade, tilt=.05, n=6, bow=0)
        a, b, c, d = s['plate']
        e = Mesh()
        prism(e, [(X(a), Z(d) + 12), (X(a) + 15, Z(d)), (X(b), Z(d) + 25), (X(b), Z(c)), (X(a), Z(c))], half - 6, half + 10, col, bevel=3)
        f0, f1, fy = s['foot']
        mid = lambda u: x0 + (x1 - x0) * u
        st = s['stand'] * kt
        top = z0 + (z1 - z0) * .45
        if s.get('solid'):
            prism(e, [(X(f0) - 6, Z(fy) - 45), (X(f1), Z(fy) - 45), (X(f1) - 8, top), (mid(.3), top)], st - 20, st + 20, col, bevel=6)
        else:
            tube(e, [(X(f0), st, deckz(X(f0)) - 30), (mid(.32), st, top)], 13, 'black', 6)
            tube(e, [(X((f0 + f1) / 2) + 10, st, deckz(X((f0 + f1) / 2)) - 30), (mid(.36), st, top)], 11, 'black', 6)
            tube(e, [(X(f1), st, deckz(X(f1)) - 30), (mid(.72), st, top)], 13, 'black', 6)
            box(e, (X(f0) - 25, st - 22, deckz(X(f0)) - 30), (X(f1) + 20, st + 22, deckz(X((f0 + f1) / 2)) + 14), 'black', 5)
        return m.join(e.mirror())
    foil(m, x0, x1, z0, z1, half, blade, n=6, bow=0)
    e = Mesh()
    pts = [(X(a), Z(b)) for a, b in s['side']]
    prism(e, pts, half - 28, half + 30, col, bevel=12)
    if s.get('post'):
        box(m, (x0 + 60, -14, deckz(x0 + 60) - 30), (x0 + 200, 14, (z0 + z1) / 2), col, 4)
    return m.join(e.mirror())


def mirrors(sh, bodyw):
    mx, my, col = sh.s['mirror']
    X, Z, k = sh.X(mx), sh.Z(my), sh.kt
    m, e = Mesh(), Mesh()
    inn, out = 75 * k, 93 * k
    # an egg-shaped shell, flat at the back where the glass sits
    n, L = 12, 5
    v = []
    for i in range(L):
        u = i / (L - 1)
        r = [.42, .82, 1, .98, .9][i]
        for j in range(n):
            q = 2 * np.pi * j / n
            y = (inn + out) / 2 + np.cos(q) * r * (out - inn) / 2
            z = Z + 6 + np.sign(np.sin(q)) * abs(np.sin(q)) ** .8 * r * 58
            v.append((X - 62 + u * 112 + (y - inn) * .16, y, z))
    f = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(L - 1) for j in range(n)] + [list(range(n))[::-1]]
    f += [list(range((L - 1) * n, L * n))]
    solid(e, v, f, col)
    e.c[-(n - 2):] = ['glass'] * (n - 2)
    tube(e, [(X - 10, bodyw(X) * .86, Z - 62), (X - 8, inn + 30, Z - 22)], 20, col, 6, .7)
    return m.join(e.mirror())


def lips(sh, body):
    """Black splitter round the nose and black skirts under the doors, following the outline of the body."""
    a, b = sh.s['lip']
    m = Mesh()
    X, w = body.wX, body.w
    zs, na, _ = body.noff
    x1 = body.hubs[0] - body.ra - 25
    ys = np.linspace(0, 1, 60)
    # the outline of the nose from the middle to the wheel, pushed outwards
    i = X < x1
    P = np.c_[np.r_[X[0], X[i], x1], np.r_[0, w[i], np.interp(x1, X, w)]]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    t = np.linspace(0, d[-1], 26)
    P = np.c_[np.interp(t, d, P[:, 0]), np.interp(t, d, P[:, 1])]
    T = np.gradient(P, axis=0)
    N = np.c_[-T[:, 1], T[:, 0]] / np.linalg.norm(T, axis=1, keepdims=True)
    N[0] = (-1, 0)
    lo, hi = sh.Z(sh.s['wheel'][2] + 21), sh.Z(sh.s['wheel'][2] + 16)
    # the drawn outline already reaches the tip of the lip in the middle, so it grows towards the corners
    out, inn = P + N * a * (.3 + .7 * t[:, None] / d[-1]), P - N * 90
    v = []
    for o, n in zip(out, inn):
        n = (n[0], max(n[1], 0))
        v += [(*o, lo + 6), (*o, hi - 8), (*(np.array(o) - np.array(o) * 0 + (np.array(n) - o) * .25), hi + 4), (*n, hi + 10), (*n, lo)]
    L, n = 5, len(P)
    f = [[i * L + k, i * L + (k + 1) % L, (i + 1) * L + (k + 1) % L, (i + 1) * L + k] for i in range(n - 1) for k in range(L)] + [list(range((n - 1) * L, n * L))]
    e = Mesh()
    solid(e, v, f, 'black')
    s0, s1 = body.hubs[0] + body.ra + 10, body.hubs[1] - body.ra - 10
    ws = min(np.interp(s0, X, w), np.interp(s1, X, w), np.interp((s0 + s1) / 2, X, w))
    prism(e, [(s0, ws - 120), (s1, ws - 120), (s1, ws + b), (s0, ws + b)], lo + 4, hi + 22, 'black', axis=2, bevel=5)
    return m.join(e.mirror())


def pipes(sh, tailx):
    m = Mesh()
    for y, sy in sh.s['pipes']:
        y, z, r = y * sh.kt, sh.Z(sy), 52
        x = tailx(z)
        lathe(m, [(r - 13, x - 70), (r - 9, x - 4), (r, x), (r, x - 16), (r - 1, x - 200)], ['hole', 'pipe', 'pipe', 'can'], n=16, axis=0, at=(0, y, z))
        lathe(m, [(1, x - 70), (r - 13, x - 70)], ['hole'], n=16, axis=0, at=(0, y, z))
    return m


def cockpit(sh, beltz):
    """The open S2000: windscreen, seats, hoops, dash and wheel, placed from the top view."""
    s, k = sh.s, sh.kt
    X, Z = sh.X, sh.Z
    m, g = Mesh(), Mesh()
    S0, S1 = s['S'][:2]
    # windscreen: the foot bows forward, the header sits at the top of the side view
    a = np.linspace(-1, 1, 11)
    foot = [(X(S0 + 3) + 330 * u * u, u * 67 * k, Z(566) + 2) for u in a]
    head = [(X(S1 + 4) + 90 * u * u, u * 57 * k, Z(533) - 20 * u * u) for u in a]
    n = len(a)
    for off in (0,):
        g.add(foot + head, [[i, i + 1, n + i + 1, n + i] for i in range(n - 1)], 'screen')
    tube(m, [foot[0]] + head + [foot[-1]], 27, 'black', 8)
    tube(m, foot, 20, 'black', 6)
    # dash, tonneau, console
    prism(m, [(X(S0) + 260, 640), (X(S0) + 620, 560), (X(S0) + 640, Z(572)), (X(S0) + 300, Z(567))], -60 * k, 60 * k, 'trim', bevel=20)
    r0 = sh.tX(1030)
    box(m, (r0 + 40, -58 * k, 420), (sh.tX(1066), 58 * k, Z(566)), 'trim', 30)
    prism(m, [(sh.tX(1022), Z(566)), (sh.tX(1040), Z(554)), (sh.tX(1060), Z(557)), (sh.tX(1072), Z(565))], -56 * k, 56 * k, 'black', bevel=25)
    box(m, (sh.tX(955), -8 * k, 330), (r0 + 60, 8 * k, 620), 'trim', 15)
    c = 32 * k
    e = Mesh()
    fx, bx = sh.tX(962), sh.tX(1004)
    box(e, (fx, c - 235, 340), (bx, c + 235, 480), 'seat', 45)
    for q in (-1, 1):
        box(e, (fx + 40, c + q * 215 - 45, 400), (bx - 40, c + q * 215 + 45, 545), 'seat', 25)
    lean = lambda g, i: [g.v.__setitem__(j, [g.v[j][0] + (g.v[j][2] - 430) * .32, g.v[j][1], g.v[j][2]]) for j in range(i, len(g.v))]
    i = len(e.v)
    zt = Z(541)
    prism(e, [(c - 215, 430), (c + 215, 430), (c + 225, 640), (c + 205, zt - 210), (c + 120, zt - 150), (c + 100, zt - 40), (c + 60, zt), (c - 60, zt), (c - 100, zt - 40), (c - 120, zt - 150), (c - 205, zt - 210), (c - 225, 640)],
          bx - 70, bx + 50, 'seat', axis=0, bevel=22)
    prism(e, [(c - 62, zt - 150), (c + 62, zt - 150), (c + 62, zt - 60), (c + 38, zt - 28), (c - 38, zt - 28), (c - 62, zt - 60)], bx - 78, bx - 60, 'trim', axis=0)
    for q in (-1, 1):
        prism(e, [(c + q * 225, 440), (c + q * 175, 440), (c + q * 180, zt - 230), (c + q * 222, zt - 235)], bx - 110, bx - 30, 'seat', axis=0, bevel=12)
    lean(e, i)
    hx = X(297)
    arc = [(hx, c + 175 * np.cos(q), Z(566) - 30 + (Z(541) - Z(566) + 30) * np.sin(q) ** .6) for q in np.linspace(0, np.pi, 11)]
    tube(e, arc, 38, 'trim', 8)
    m.join(e.mirror())
    # right-hand drive, as the top view shows
    wx, wz = sh.tX(948), Z(572)
    ring = [(wx + 60 * np.sin(q), c + 175 * np.cos(q), wz + 165 * np.sin(q)) for q in np.linspace(0, 2 * np.pi, 21)]
    tube(m, ring, 15, 'black', 6)
    tube(m, [(wx - 150, c, wz - 40), (wx, c, wz)], 40, 'black', 8)
    tube(m, [(wx, c - 170, wz), (wx, c + 170, wz)], 16, 'black', 6)
    return m, g
