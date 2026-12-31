"""Drawing sheet in, game-ready 3D car out.

    python3 tools/cars3d/build.py            every car
    python3 tools/cars3d/build.py s15 r34    just these

Needs Python 3.13 with: pip install bpy numpy scipy opencv-python-headless scikit-image PyMaxflow
Writes models/<id>.glb. See tools/cars3d/README.md for how it works and how to add a car.
"""
import json
import os
import sys
import cv2
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from specs import CARS
from sheet import Sheet, UP, ink, outline, spread
from shape import Body, H
import hero
import parts
import seams
import view

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'models')
CAMS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cameras')
TRIS = 9000  # triangles in the body shell
AT = 2048  # texture size
LIMIT = 50  # the build fails when more of the joins show, in % (black on white scores high even when it looks right) ...
OFF = .8  # ... or when the outline misses the three-quarter drawing by more than this on average, in pixels of the sheet
GAIN = .8  # ... or when ties and cut bring it down to no less than this share of a plain split
SW = 48  # colour swatches along the bottom of the texture

COL = dict(black='#22242a', carbon='#3a3c42', tyre='#24262b', tread='#1b1c20', rimdark='#3f3b38', barrel='#1c1d21', disc='#3c3f45', hub='#2b2c31',
           glass='#5d6a78', pipe='#8f9399', can='#4b4e54', hole='#0c0d10', trim='#26282e', seat='#c22029', dark='#14151a', screen='#6c7a88', caliper='#c3262a')


def bgr(h):
    return np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], float)


def sample(im, V, px, py):
    """Colour of an enlarged view at sheet pixel positions."""
    a = ((px - V['x'] + 0) * UP - .5).astype('float32')
    b = ((py - V['y'] + 0) * UP - .5).astype('float32')
    n, m = a.size, 4096  # OpenCV takes no side longer than 32767
    a, b = (np.pad(q.ravel(), (0, -n % m), mode='edge').reshape(-1, m) for q in (a, b))
    parts = [cv2.remap(im, a[i:i + 4096], b[i:i + 4096], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for i in range(0, len(a), 4096)]
    return np.concatenate(parts).reshape(-1, 3)[:n].reshape(*px.shape, 3).astype(float)


def ramp(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Painter:
    """Colour of any point on the body, taken from the drawing that shows it best."""
    def __init__(self, sh, body, cams):
        self.sh, self.b, self.cams = sh, body, cams
        self.im = sh.cleaned()
        self.org = dict(sh.v)
        self.calm = {n: cv2.GaussianBlur(v, (0, 0), 10) for n, v in self.im.items()}
        s = sh.s
        a = sh.X(s['lamps'][1])
        if s['wing']['kind'] == 'lip':  # a lip spoiler hides the boot only from its own front edge on
            a = max(a, sh.X(s['wingx'][0]))
        self.hidden = (a - 40, a + 60)
        self.lamp = float(sh.tX(s['lamps'][0]))
        self.bonnet = float(sh.tX(s['bonnet']))

    def project(self, n, P):
        """Sheet pixel of every point (m, 3) on drawing n, before the ties."""
        sh = self.sh
        if n == 'side':
            return np.stack([sh.sx(P[:, 0]), sh.sy(P[:, 2])], 1)
        if n in ('hero', 'twin'):
            return self.hero.pixel(P if n == 'hero' else P * [1, -1, 1])
        if n == 'top':
            return np.stack([sh.tx(P[:, 1]), sh.ty(P[:, 0])], 1)
        return np.stack(view.project(self.cams[n], P, n, sh.L), 1)

    def colours(self, P, im=None):
        """What each of the drawings shows at points P (m, 3): (m, views, 3)."""
        got = []
        for n in seams.VIEWS:
            p = self.project(n, P) + self.ties(n, P)
            got.append(sample((im or self.im)[n], self.org[n], p[:, 0], p[:, 1]))
        return np.stack(got, 1)

    def suits(self, P, N):
        """How well each drawing suits a spot, by which way the surface faces and what a drawing cannot see."""
        sh, s = self.sh, self.sh.s
        X, Y, Z = P.T
        c0, c3 = self.b.cabX[0], self.b.cabX[3]
        # what a wing hides from above is taken from the rear view, and the sloping nose from the front one
        under = ramp(X, *self.hidden)
        lamp = self.bonnet + (self.lamp - self.bonnet) * ramp(abs(Y), 37 * sh.kt, 41 * sh.kt)
        nose = np.maximum(ramp(X, lamp + 160, lamp), under)
        front = ramp(X, *((c0, c0 * .97) if self.bonnet > c0 * .7 else (c0 * .80, c0 * .45)))
        rear = np.maximum(ramp(X, sh.L - (sh.L - c3) * .95, sh.L - (sh.L - c3) * .45), under)
        w = np.stack([abs(N[:, 1]) ** 5,
                      np.maximum(N[:, 2], 0) ** 5 * (1 - .97 * nose),
                      1.25 * np.maximum(-N[:, 0] + .8 * N[:, 2] * nose, 0) ** 4 * front,
                      1.25 * np.maximum(N[:, 0] + .45 * N[:, 2] * nose, 0) ** 4 * rear], -1) + 1e-9
        return w / w.sum(-1, keepdims=True)

    def meet(self, V, F, hero, solids):
        """Brings in the three-quarter drawing: self.w5 says how well it shows each vertex, itself and mirrored."""
        self.hero = hero
        seen = hero.look(V, F, solids)
        x, y, _, _ = hero.box
        for n in ('hero', 'twin'):
            self.org[n], self.im[n] = dict(x=x, y=y), hero.paint
            self.calm[n] = cv2.GaussianBlur(hero.paint, (0, 0), 10)
        B = hero.bend(V)
        ray = hero.cam.eye - B
        ray /= np.linalg.norm(ray, axis=1, keepdims=True)
        N = hero.normals(V, self.b.normals(V, True))
        c = (N * ray).sum(1)
        far = V[:, 1] > 20
        twin = cKDTree(V).query(V * [1, -1, 1])[1]
        # seen too flat, a pixel smears over half the bonnet: the top drawing, already lined up by the shape, takes over there
        up = (N[:, 2] > .75) & (V[:, 0] < self.b.cabX[0])
        back = V[:, 0] > self.b.hubs[1]
        a = np.select([up, back, far], [.34, .46, .28], .22)
        seen = seen & ~((V[:, 0] > self.hidden[0]) & (N[:, 2] > .4))  # wings stand in front of the boot
        own = seen * ramp(c, a, a + .08)
        other = far * seen[twin] * (abs(N[:, 1]) > .45) * ramp(c[twin], a[twin], a[twin] + .08) * (1 - own)
        self.w5 = np.stack([own, other], 1)

    def locate(self, V):
        """Finder for the spot on the left flank that a sheet pixel shows."""
        N = self.b.normals(V, True)
        left = V[:, 1] < 0
        face = {'side': -N[:, 1], 'top': N[:, 2], 'front': -N[:, 0], 'rear': N[:, 0]}
        px = {n: self.project(n, V) for n in seams.VIEWS if n in face}

        def find(n, x, y):
            if n == 'hero':  # through the matched body: the nearest vertex behind that pixel
                u, v, z = self.hero.cam(self.hero.bend(V))
                d = np.hypot(u - x, v - y)
                c = np.where(d < d.min() + 1.5)[0]
                c = c[z[c] < z[c].min() + 60]
                w = 1 / (d[c] + .3) ** 2
                return (V[c] * w[:, None]).sum(0) / w.sum()
            d = np.hypot(px[n][:, 0] - x, px[n][:, 1] - y) + 1e3 * (~left | (face[n] < .02))
            # several layers of the body can lie behind one pixel: the drawing shows the nearest
            c = np.where(d < d.min() + 2.5)[0]
            see = {'side': -V[c, 1], 'top': V[c, 2], 'front': -V[c, 0], 'rear': V[c, 0]}[n]
            c = c[np.linalg.norm(V[c] - V[c[see.argmax()]], axis=1) < 70]
            i = c[np.argsort(d[c])[:6]]
            w = 1 / (d[i] + .3)
            return (V[i] * w[:, None]).sum(0) / w.sum()
        return find

    def points(self):
        """The matched details of specs.py and heroes.py in one list."""
        h = self.hero.h
        ties = [dict(t, hero=h['tie'][i]) if i in h['tie'] else t for i, t in enumerate(self.sh.s['ties'])]
        ties += [dict(side=(a, b), hero=tuple(p)) for a, b, *p in h['side']]
        return ties

    def plan(self, V, F):
        """Decides which drawing paints which part of the body. Returns the seam score."""
        self.ties = seams.Ties(self.points(), self.locate(V), self.project)
        E = seams.edges(F)
        col = self.colours(V)
        N = self.b.normals(V, True)
        want = np.c_[self.suits(V, N) * (1 - self.w5.max(1, keepdims=True)) ** 3, self.w5]
        want /= want.sum(1, keepdims=True)
        lab = seams.cut(V, E, want, col)
        # shade is compared on calm colours, so that a single ink line does not tint the paint around it
        shade = seams.level(V, E, lab, self.colours(V, self.calm))
        self.field = seams.Field(V, lab, shade, self.b.o, H, self.b.F.shape)
        self.lab = lab
        # joins inside the wheel wells and under the car do not count
        W = np.interp(V[:, 0], self.b.wX, self.b.w)
        well = np.any([(np.hypot(V[:, 0] - h, V[:, 2] - self.b.hz) < self.b.ra + 25) & (abs(V[:, 1]) < W - 20) for h in self.b.hubs], 0)
        seen = ~well & (V[:, 2] > 230)
        # the same number for a plain "whichever drawing faces it" split, to show what the ties and the cut are worth
        plain, none = want.argmax(1), np.zeros_like(shade)
        bent, self.ties = self.ties, seams.Ties([], None, None)
        was, _ = seams.score(V, E, plain, self.colours(V), none, seen)
        self.ties = bent
        now, spots = seams.score(V, E, lab, col, shade, seen)
        return dict(visible=now, plain=was, spots=spots, wrong=self.ties.wrong)

    def __call__(self, P):
        q = P.reshape(-1, 3)
        w, shade = self.field(q)
        c = ((self.colours(q) + shade) * w[..., None]).sum(1)
        c = np.clip(c, 0, 255).reshape(P.shape)
        X, Y, Z = P[..., 0], P[..., 1], P[..., 2]
        # wheel wells
        for hx in self.b.hubs:
            r = np.hypot(X - hx, Z - self.b.hz)
            W = np.interp(X, self.b.wX, self.b.w)
            c[(r < self.b.ra + 5) & (abs(Y) < W - 20)] = bgr(COL['dark'])
        return c


def atlas(sh, body, paint):
    """Lays the four sides of the body out on one square texture. Returns it with the chart transforms."""
    L, W, T = sh.L + 40, body.w.max() + 30, body.zroof + 30
    k = (AT - 8) / L  # one scale along the car, so nothing is stretched
    hs, ht, hf = int(T * k) + 1, int(2 * W * k) + 1, None
    left = AT - SW - hs - ht - 16
    kf = min(k, left / T, (AT / 2 - 8) / (2 * W))
    ch = {
        'side': (4, 4, k, 0, 2), 'top': (4, hs + 8, k, 0, 1),
        'front': (4, hs + ht + 12, kf, 1, 2), 'rear': (AT // 2 + 4, hs + ht + 12, kf, 1, 2)}
    tex = np.zeros((AT, AT, 3))
    look = {'side': (1, 1), 'top': (2, -1), 'front': (0, 1), 'rear': (0, -1)}
    org = np.array([-20, -W, 0.])
    top = np.array([sh.L + 20, W, T])
    where = {}
    for n, (x0, y0, q, a, b) in ch.items():
        nu, nv = int((top[a] - org[a]) * q), int((top[b] - org[b]) * q)
        A, B = np.meshgrid(org[a] + (np.arange(nu) + .5) / q, org[b] + (np.arange(nv) + .5) / q)
        ax, sg = look[n]
        d = body.depth(ax, sg)
        g = nd.map_coordinates(d, [(A - body.o[a]) / H, (B - body.o[b]) / H], order=1, mode='nearest')
        P = np.empty((nv, nu, 3))
        P[..., a], P[..., b], P[..., ax] = A, B, g
        c = paint(P)
        tex[y0:y0 + nv, x0:x0 + nu] = c
        where[n] = (x0, y0, q, a, b)
    return tex, where, org


def details(sh, look):
    """A second, small texture for what is bolted on: the three-quarter drawing as it is (mirrors, wing ends) and the drawn front wheel."""
    D = 1024
    out = np.zeros((D, D, 3), 'uint8')
    x, y, w, h = look.box
    im = sh.img[y:y + h, x:x + w]
    ok = cv2.erode(outline(im).astype('uint8'), np.ones((3, 3), 'uint8')) > 0
    im = np.where(ok[..., None], im, spread(im, ok)).astype('uint8')
    # the mirror's own paint runs a little past its outline, so no strip of door shows on the modelled one
    p = np.array(look.h['mirror']) - [x, y]
    m = cv2.fillPoly(np.zeros(im.shape[:2], 'uint8'), [p], 1)
    near = cv2.dilate(m, np.ones((3, 3), 'uint8'), iterations=9) > 0
    m = cv2.erode(m, np.ones((3, 3), 'uint8')) > 0
    im = np.where((near & ~m)[..., None], spread(im, m), im)
    big = ink(cv2.bilateralFilter(cv2.resize(im, None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC), 7, 30, 3))
    out[:2 * h, :2 * w] = cv2.resize(big, (2 * w, 2 * h), interpolation=cv2.INTER_AREA)
    xf, _, hy, _, rr = sh.s['wheel']
    r, n = rr * 1.12, D - 2 * h - 8
    M = np.float32([[n / 2 / r, 0, n / 2 - xf * n / 2 / r], [0, n / 2 / r, n / 2 - hy * n / 2 / r]])
    f = cv2.warpAffine(sh.img, M, (n, n), flags=cv2.INTER_CUBIC)
    out[D - n:, :n] = ink(cv2.bilateralFilter(f, 9, 30, 4), rounds=2)
    q = 2 / D
    return out, lambda u, v: ((u - x) * q, (v - y) * q), lambda a, b: ((n / 2 + a / sh.k * n / 2 / r) / D, (D - n / 2 - b / sh.k * n / 2 / r) / D)


def boxuv(P, Fn, where, org):
    """Chart and texture position for every corner of the given triangles."""
    ax = abs(Fn)
    uv = np.zeros((len(P), 3, 2))
    pick = np.where((ax[:, 1] >= ax[:, 0]) & (ax[:, 1] >= ax[:, 2]), 0, np.where(Fn[:, 2] >= ax[:, 0], 1, np.where(Fn[:, 0] < 0, 2, 3)))
    # a sliver on the bonnet may point backwards, but it never belongs to the tail (nor one on the boot to the nose)
    x, mid = P[..., 0].mean(1), org[0] + AT / 2 / where['side'][2]
    stray = ((pick == 3) & (x < mid - 600)) | ((pick == 2) & (x > mid + 600))
    pick[stray] = np.where(ax[stray, 1] > ax[stray, 2], 0, 1)
    for i, n in enumerate(('side', 'top', 'front', 'rear')):
        x0, y0, q, a, b = where[n]
        s = pick == i
        uv[s, :, 0] = (x0 + (P[s][..., a] - org[a]) * q) / AT
        uv[s, :, 1] = (y0 + (P[s][..., b] - org[b]) * q) / AT
    return uv


def build(cid):
    import bpy
    s = CARS[cid]
    sh = Sheet(cid, s)
    body = Body(sh)
    V, F = body.solid()
    V0, F0 = V, F
    # thin the shell out in Blender
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new('shell')
    me.from_pydata(V.tolist(), [], F.tolist())
    ob = bpy.data.objects.new('shell', me)
    bpy.context.collection.objects.link(ob)
    d = ob.modifiers.new('thin', 'DECIMATE')
    d.ratio = TRIS / len(F)
    d.use_symmetry, d.symmetry_axis = True, 'Y'
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    ev.calc_loop_triangles()
    V = np.array([v.co[:] for v in ev.vertices])
    F = np.array([t.vertices[:] for t in ev.loop_triangles])
    # nobody sees the floor from below: drop what faces straight down, except the outer rim
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    big = np.linalg.norm(fn, axis=1) > 2.  # slivers the thinning left behind
    _, one = np.unique(np.sort(F, 1), axis=0, return_index=True)
    big &= np.isin(np.arange(len(F)), one)
    F, fn = F[big], fn[big]
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-9)

    bodyw = lambda x: np.interp(x, body.wX, body.w)
    deckz = lambda x: float(np.interp(x, *body.belt))
    zs, na, nb = body.noff
    tailx = lambda z: sh.L - float(np.interp(z, zs, nb))
    mirror, kit = parts.mirrors(sh, bodyw), parts.pipes(sh, tailx)
    lip = parts.lips(sh, body) if s['lip'] else parts.Mesh()
    glass = None
    if s.get('open'):
        c, glass, frame, (foot, head) = parts.cockpit(sh, None)
        kit.join(c)
    wing = parts.wing(sh, deckz)
    cams, off = {}, {}
    for n in ('front', 'rear'):
        cams[n], off[n] = view.fit(sh, body, n)
    paint = Painter(sh, body, cams)

    # the shape gives way until it matches the three-quarter drawing, and everything bolted on goes along
    look = hero.Hero(sh, body, V0, F0.astype(np.int64), paint.locate(V0))
    R, rr = s['wheel'][3] * sh.k, s['wheel'][4] * sh.k
    tw = 245.
    wheel = parts.wheel(R, rr, tw)
    hubs = [(f'wheel_{e}{q}', p[0], (abs(p[1]) - tw / 2) * side, p[2], side) for p, e in zip(look.wheels(), 'fr') for q, side in (('l', -1), ('r', 1))]
    mir = np.array(mirror.v)
    m = np.array(look.h['mirror'], float)
    mir = look.place(look.bend(mir), (m.min(0) + m.max(0)) / 2, np.ptp(m, 0))
    kit.v, wv0 = look.bend(np.array(kit.v)).tolist(), look.bend(np.array(wing.v))
    if look.h['wing']:
        wv0 = look.place(wv0, look.h['wing'], near=wv0[:, 1] < wv0[:, 1].min() + 70)
    mirror.v, wing.v = mir.tolist(), wv0.tolist()
    if lip.v:
        lip.v = look.bend(np.array(lip.v)).tolist()
    if glass:
        # the frame leans on its foot: its upper corners go where the drawing has them, the rest follows in proportion
        a = look.bend(head)
        to = look.frame(a[[0, -1], 0].mean(), abs(a[[0, -1], 1]).mean(), a[[0, -1], 2].mean())
        z0, z1 = foot[:, 2].mean(), head[:, 2].max()

        def lean(m):
            v = np.array(m.v)
            t = np.clip((v[:, 2] - z0) / (z1 - z0), 0, 1.1)[:, None]
            b = look.bend(v)
            step = np.stack([np.full(len(v), to[0] - a[[0, -1], 0].mean()), b[:, 1] * (to[1] / abs(a[[0, -1], 1]).mean() - 1), np.full(len(v), to[2] - a[[0, -1], 2].mean())], 1)
            m.v = (b + t * step).tolist()
        lean(glass), lean(frame)
        kit.join(frame)
    paint.meet(V0, F0.astype(np.int64), look, [(mirror.v, mirror.f), (wing.v, wing.f)])
    seam = paint.plan(V0, F0)
    tex, where, org = atlas(sh, body, paint)
    px, py = s['paint']
    S = sh.v['side']
    col = {k: bgr(v) for k, v in COL.items()}
    col['paint'] = np.median(S['im'][int(py - S['y']) - 2:int(py - S['y']) + 3, int(px - S['x']) - 4:int(px - S['x']) + 5].reshape(-1, 3), 0)
    names = list(col)
    cell = AT // len(names)
    for i, k in enumerate(names):
        tex[AT - SW:, i * cell:(i + 1) * cell] = col[k]
    swatch = lambda k: ((names.index(k) + .5) * cell / AT, (AT - SW / 2) / AT)

    # --- hand it all to Blender ---
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tmp = os.path.join('/tmp', f'{cid}_atlas.png')
    cv2.imwrite(tmp, np.clip(tex, 0, 255).astype('uint8'))
    img = bpy.data.images.load(tmp)
    img.name = cid
    extra, onhero, onwheel = details(sh, look)
    cv2.imwrite(tmp.replace('atlas', 'details'), extra)
    img2 = bpy.data.images.load(tmp.replace('atlas', 'details'))
    img2.name = cid + '_details'

    def textured(name, image):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        p = nt.nodes['Principled BSDF']
        p.inputs['Roughness'].default_value = .5
        p.inputs['Metallic'].default_value = 0
        ti = nt.nodes.new('ShaderNodeTexImage')
        ti.image = image
        nt.links.new(ti.outputs['Color'], p.inputs['Base Color'])
        return m
    mat, mat2 = textured('car', img), textured('details', img2)
    root = bpy.data.objects.new(cid, None)
    bpy.context.collection.objects.link(root)
    mid = sh.L / 2
    G = lambda P: np.stack([-P[:, 1], P[:, 0] - mid, P[:, 2]], 1) / 1000  # to Blender: metres, nose towards -Y

    def put(name, v, f, uv, nrm=None, at=(0, 0, 0), turn=0, mesh=None, material=mat, second=None):
        if mesh is None:
            mesh = bpy.data.meshes.new(name)
            mesh.from_pydata(np.asarray(v).tolist(), [], np.asarray(f).tolist())
            lay = mesh.uv_layers.new(name='uv')
            u = np.asarray(uv, float).reshape(-1, 2).copy()
            u[:, 1] = 1 - u[:, 1]
            lay.data.foreach_set('uv', u.ravel())
            mesh.materials.append(material)
            if second is not None and np.any(second):  # triangles that use the details texture
                mesh.materials.append(mat2)
                mesh.polygons.foreach_set('material_index', np.asarray(second, 'int32'))
            mesh.update()
            if nrm is not None:
                mesh.normals_split_custom_set(np.asarray(nrm).reshape(-1, 3).tolist())
            else:
                mesh.set_sharp_from_angle(angle=np.radians(38))
        o = bpy.data.objects.new(name, mesh)
        o.location = at
        o.rotation_euler = (0, 0, turn)
        o.parent = root
        bpy.context.collection.objects.link(o)
        return mesh

    # shell: smooth normals from the solid itself, hard ones at real edges
    P = V[F]
    vn = body.normals(V)[F]
    flat = fn[:, None].repeat(3, 1)
    soft = np.where(((vn * flat).sum(-1) > .72)[..., None], vn, flat)
    c = P.mean(1)
    W = bodyw(c[:, 0])
    well = np.zeros(len(F), bool)
    for hx in body.hubs:
        r = np.hypot(c[:, 0] - hx, c[:, 2] - body.hz)
        rad = abs((c[:, 0] - hx) * fn[:, 0] + (c[:, 2] - body.hz) * fn[:, 2]) / np.maximum(r, 1)
        well |= (r < body.ra + 25) & ((rad > .6) | (abs(c[:, 1]) < W - 200)) & (c[:, 2] < body.hz + body.ra + 20)
    # which drawing a face is painted from follows the smooth surface, so the joins stay clean
    face = body.normals(c, True)
    face = np.where(((face * fn).sum(1) > .5)[:, None], face, fn)
    # the overhangs of the bumpers always belong to the front and rear drawings
    inner = abs(c[:, 1]) < W * .62
    face[(c[:, 0] < 260) & (c[:, 2] < 520) & inner] = (-1, 0, 0)
    face[(c[:, 0] > sh.L - 200) & (c[:, 2] < 640) & inner] = (1, 0, 0)
    uv = boxuv(P, face, where, org)
    under = (fn[:, 2] < -.6) & (c[:, 2] < 230)
    uv[well | under] = swatch('dark')
    if s.get('open'):
        tub = (abs(c[:, 1]) < 63.5 * sh.kt) & (c[:, 0] > body.cabX[0] + 250) & (c[:, 0] < body.cabX[3] - 10) & (c[:, 2] < np.interp(c[:, 0], *body.belt) - 45)
        uv[tub] = swatch('trim')
    turned = look.normals(P.reshape(-1, 3), soft.reshape(-1, 3))
    put('body', G(look.bend(V)), F, uv, G(turned + [mid, 0, 0]) * 1000)
    flatuv = lambda m: np.array([[swatch(c)] * 3 for c in m.c])
    ku = flatuv(kit)
    if s.get('open'):  # seats, console and tonneau carry the drawing's own shading
        K = np.array(kit.v)[np.array(kit.f)]
        kn = np.cross(K[:, 1] - K[:, 0], K[:, 2] - K[:, 0])
        kn /= np.maximum(np.linalg.norm(kn, axis=1, keepdims=True), 1e-9)
        up = (kn[:, 2] > .3) & np.array([c in ('seat', 'trim') for c in kit.c])
        ku[up] = boxuv(K[up], np.tile([0., 0, 1], (up.sum(), 1)), where, org)

    def drawn(m, ku, least):
        """Lets the triangles that the three-quarter drawing shows take their paint from it, on both sides of the car."""
        K = np.array(m.v)[np.array(m.f)]
        K = np.where((K[..., 1].max(1) > 1)[:, None, None] & (K.mean(1)[:, None, 1:2] > 0), K * [1, -1, 1], K)
        n = np.cross(K[:, 1] - K[:, 0], K[:, 2] - K[:, 0]) * np.where(np.array(m.v)[np.array(m.f)].mean(1)[:, 1:2] > 0, -1, 1)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        e = look.cam.eye - K.mean(1)
        on = ((n * e).sum(1) / np.linalg.norm(e, axis=1) > .25) & (abs(K[..., 1]).min(1) > least) & (np.ptp(K[..., 1], 1) < 300)
        u, v, _ = look.cam(K[on].reshape(-1, 3))
        ku[on] = np.stack(onhero(u + .5, v + .5), 1).reshape(-1, 3, 2)
        return ku, on
    ends = abs(np.array(wing.v)[:, 1]).max() - 90 if look.h['wing'] else 1e9
    mu, mo = drawn(mirror, flatuv(mirror), 0)
    n = len(kit.f)
    lu, lo = drawn(lip, flatuv(lip), -1) if lip.f else (np.zeros((0, 3, 2)), np.zeros(0, bool))
    kit.join(mirror).join(lip)
    put('trim', G(np.array(kit.v)), kit.f, np.concatenate([ku, mu, lu]), second=np.r_[np.zeros(n, bool), mo, lo])
    wu, wo = drawn(wing, flatuv(wing), ends)
    put('wing', G(np.array(wing.v)), wing.f, wu, second=wo)
    if glass:
        gm = bpy.data.materials.new('glass')
        gm.use_nodes = True
        q = gm.node_tree.nodes['Principled BSDF']
        q.inputs['Base Color'].default_value = (.10, .15, .2, 1)
        q.inputs['Alpha'].default_value = .38
        q.inputs['Roughness'].default_value = .1
        gm.surface_render_method = 'BLENDED'
        put('windscreen', G(np.array(glass.v)), glass.f, flatuv(glass), material=gm)
    wv = np.array(wheel.v)
    wm = None
    rim = np.array([c == 'face' for c in wheel.c])
    wheel.c = ['dark' if q else c for q, c in zip(rim, wheel.c)]
    ru = flatuv(wheel)
    q = wv[np.array(wheel.f)][rim]
    ru[rim] = np.stack(onwheel(q[..., 0], q[..., 2]), -1)
    for name, x, y, z, sd in hubs:
        at = G(np.array([[x, y, z]]))[0]
        wm = put(name, np.stack([-wv[:, 1], wv[:, 0], wv[:, 2]], 1) / 1000, wheel.f, ru, second=rim, at=at.tolist(), turn=0 if sd < 0 else np.pi, mesh=wm)
    os.makedirs(OUT, exist_ok=True)
    out = os.path.join(OUT, cid + '.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_image_quality=90, export_yup=True, export_apply=False, export_animations=False)
    tris = len(F) + len(kit.f) + len(wing.f) + 4 * len(wheel.f)
    info = dict(id=cid, name=s['name'], tris=tris, seam=seam, hero=dict(outline=look.log[-1], before=look.log[0], lift=look.lift, camera=[round(float(v), 4) for v in look.cam.q], aim=look.cam.aim.tolist(), box=look.box, mirror=look.h['mirror']), kb=round(os.path.getsize(out) / 1024), size=[round(v / 1000, 2) for v in (sh.L, 2 * body.w.max(), body.zroof)],
                wheels={n: [round(float(a), 3) for a in G(np.array([[x, y, z]]))[0]] for n, x, y, z, _ in hubs}, shift={k: round(v, 1) for k, v in off.items()})
    os.makedirs(CAMS, exist_ok=True)
    with open(os.path.join(CAMS, cid + '.json'), 'w') as f:  # for match.mjs
        json.dump(info['hero'], f)
    print(json.dumps({k: v for k, v in info.items() if k != 'wheels'}), flush=True)
    return info


if __name__ == '__main__':
    ids = sys.argv[1:] or list(CARS)
    bad = []
    for i in ids:
        info = build(i)
        q, off = info['seam'], info['hero']['outline']
        if off > OFF:
            bad.append(i)
            print(f"{i}: the outline is {off} pixels away from the three-quarter drawing (limit {OFF}). Compare them with match.mjs, then correct heroes.py", file=sys.stderr)
        if q['visible'] > LIMIT or q['visible'] > GAIN * q['plain'] or q['wrong']:
            bad.append(i)
            print(f"{i}: {q['visible']}% of the joins show (limit {LIMIT}%, {q['plain']}% for a plain split), worst near {q['spots']} mm (back, right, up). Suspicious ties: {q['wrong']}\n"
                  f"  Look at it with flat.py {i}, then add or correct TIES in specs.py", file=sys.stderr)
    sys.exit(1 if bad else 0)
