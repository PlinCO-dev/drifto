"""Drawing sheet in, game-ready 3D car out.

    python3 tools/cars3d/build.py            every car
    python3 tools/cars3d/build.py s15 r34    just these

Needs Python 3.13 with: pip install bpy numpy scipy opencv-python-headless scikit-image numba
Writes models/<id>.glb. See tools/cars3d/README.md for how it works and how to add a car.
"""
import json
import os
import sys
import cv2
import numpy as np
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from specs import CARS
from sheet import Sheet, UP
from shape import Body, H
import parts
import view

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'models')
TRIS = 9000  # triangles in the body shell
AT = 2048  # texture size
SW = 48  # colour swatches along the bottom of the texture

COL = dict(black='#22242a', carbon='#3a3c42', tyre='#24262b', tread='#1b1c20', rimdark='#3f3b38', barrel='#1c1d21', disc='#3c3f45', hub='#2b2c31',
           glass='#5d6a78', pipe='#8f9399', can='#4b4e54', hole='#0c0d10', trim='#26282e', seat='#c22029', dark='#14151a', screen='#6c7a88', caliper='#c3262a')


def bgr(h):
    return np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], float)


def sample(im, V, px, py):
    """Colour of an enlarged view at sheet pixel positions."""
    a = ((px - V['x'] + 0) * UP - .5).astype('float32')
    b = ((py - V['y'] + 0) * UP - .5).astype('float32')
    return cv2.remap(im, a, b, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(float)


def ramp(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Painter:
    """Colour of any point on the body, mixed from the four drawings by which way the surface faces."""
    def __init__(self, sh, body, cams):
        self.sh, self.b, self.cams = sh, body, cams
        self.im = sh.cleaned()
        s = sh.s
        a = sh.X(s['lamps'][1])
        self.hidden = (a - 40, a + 60)
        self.lamp = float(sh.tX(s['lamps'][0]))
        self.bonnet = float(sh.tX(s['bonnet']))

    def __call__(self, P, N):
        sh, s = self.sh, self.sh.s
        X, Y, Z = P[..., 0], P[..., 1], P[..., 2]
        c0, c3 = self.b.cabX[0], self.b.cabX[3]
        # what a wing hides from above is taken from the rear view, and the sloping nose from the front one
        under = ramp(X, *self.hidden)
        lamp = self.bonnet + (self.lamp - self.bonnet) * ramp(abs(Y), 37 * sh.kt, 41 * sh.kt)
        nose = np.maximum(ramp(X, lamp + 160, lamp), under)
        front = ramp(X, *((c0, c0 * .97) if self.bonnet > c0 * .7 else (c0 * .80, c0 * .45)))
        rear = np.maximum(ramp(X, sh.L - (sh.L - c3) * .95, sh.L - (sh.L - c3) * .45), under)
        w = np.stack([abs(N[..., 1]) ** 5,
                      np.maximum(N[..., 2], 0) ** 5 * (1 - .8 * nose),
                      1.25 * np.maximum(-N[..., 0] + .8 * N[..., 2] * nose, 0) ** 4 * front,
                      1.25 * np.maximum(N[..., 0] + .45 * N[..., 2] * nose, 0) ** 4 * rear], -1) + 1e-9
        w = w ** 2
        w /= w.sum(-1, keepdims=True)
        got = []
        got.append(sample(self.im['side'], sh.v['side'], sh.sx(X), sh.sy(Z)))
        got.append(sample(self.im['top'], sh.v['top'], sh.tx(Y), sh.ty(X)))
        for n in ('front', 'rear'):
            u, v = view.project(self.cams[n], P.reshape(-1, 3), n, sh.L)
            got.append(sample(self.im[n], sh.v[n], u.reshape(X.shape), v.reshape(X.shape)))
        c = sum(w[..., i:i + 1] * g for i, g in enumerate(got))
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
        N = body.normals(P.reshape(-1, 3), True).reshape(P.shape)
        c = paint(P, N)
        tex[y0:y0 + nv, x0:x0 + nu] = c
        where[n] = (x0, y0, q, a, b)
    return tex, where, org


def boxuv(P, Fn, where, org):
    """Chart and texture position for every corner of the given triangles."""
    ax = abs(Fn)
    uv = np.zeros((len(P), 3, 2))
    pick = np.where((ax[:, 1] >= ax[:, 0]) & (ax[:, 1] >= ax[:, 2]), 0, np.where(Fn[:, 2] >= ax[:, 0], 1, np.where(Fn[:, 0] < 0, 2, 3)))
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
    kit = parts.mirrors(sh, bodyw).join(parts.pipes(sh, tailx))
    if s['lip']:
        kit.join(parts.lips(sh, body))
    glass = None
    if s.get('open'):
        c, glass = parts.cockpit(sh, None)
        kit.join(c)
    wing = parts.wing(sh, deckz)
    R, rr = s['wheel'][3] * sh.k, s['wheel'][4] * sh.k
    tw = 245.
    rim, n, dbl = s['rim']
    wheel = parts.wheel(R, rr, tw, n, dbl, 'caliper' in s)
    hubs = [(name, X, (bodyw(X) - 16 - tw / 2) * side, R, side) for X, e in zip(body.hubs, 'fr') for name, side in ((f'wheel_{e}l', -1), (f'wheel_{e}r', 1))]

    cams, off = {}, {}
    for n in ('front', 'rear'):
        cams[n], off[n] = view.fit(sh, body, n)

    paint = Painter(sh, body, cams)
    tex, where, org = atlas(sh, body, paint)
    px, py = s['paint']
    S = sh.v['side']
    col = {k: bgr(v) for k, v in COL.items()}
    col['paint'] = np.median(S['im'][int(py - S['y']) - 2:int(py - S['y']) + 3, int(px - S['x']) - 4:int(px - S['x']) + 5].reshape(-1, 3), 0)
    col['rim'] = bgr(rim)
    col['rimdark'] = bgr(rim) * .55
    if 'caliper' in s:
        col['caliper'] = bgr(s['caliper'])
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
    mat = bpy.data.materials.new('car')
    mat.use_nodes = True
    nt = mat.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = .5
    p.inputs['Metallic'].default_value = 0
    ti = nt.nodes.new('ShaderNodeTexImage')
    ti.image = img
    nt.links.new(ti.outputs['Color'], p.inputs['Base Color'])
    root = bpy.data.objects.new(cid, None)
    bpy.context.collection.objects.link(root)
    mid = sh.L / 2
    G = lambda P: np.stack([-P[:, 1], P[:, 0] - mid, P[:, 2]], 1) / 1000  # to Blender: metres, nose towards -Y

    def put(name, v, f, uv, nrm=None, at=(0, 0, 0), turn=0, mesh=None, material=mat):
        if mesh is None:
            mesh = bpy.data.meshes.new(name)
            mesh.from_pydata(np.asarray(v).tolist(), [], np.asarray(f).tolist())
            lay = mesh.uv_layers.new(name='uv')
            u = np.asarray(uv, float).reshape(-1, 2).copy()
            u[:, 1] = 1 - u[:, 1]
            lay.data.foreach_set('uv', u.ravel())
            mesh.materials.append(material)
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
    put('body', G(V), F, uv, G(soft.reshape(-1, 3) + [mid, 0, 0]) * 1000)
    flatuv = lambda m: np.array([[swatch(c)] * 3 for c in m.c])
    ku = flatuv(kit)
    if s.get('open'):  # seats, console and tonneau carry the drawing's own shading
        K = np.array(kit.v)[np.array(kit.f)]
        kn = np.cross(K[:, 1] - K[:, 0], K[:, 2] - K[:, 0])
        kn /= np.maximum(np.linalg.norm(kn, axis=1, keepdims=True), 1e-9)
        up = (kn[:, 2] > .3) & np.array([c in ('seat', 'trim') for c in kit.c])
        ku[up] = boxuv(K[up], np.tile([0., 0, 1], (up.sum(), 1)), where, org)
    put('trim', G(np.array(kit.v)), kit.f, ku)
    put('wing', G(np.array(wing.v)), wing.f, flatuv(wing))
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
    for name, x, y, z, sd in hubs:
        at = G(np.array([[x, y, z]]))[0]
        wm = put(name, np.stack([-wv[:, 1], wv[:, 0], wv[:, 2]], 1) / 1000, wheel.f, flatuv(wheel), at=at.tolist(), turn=0 if sd < 0 else np.pi, mesh=wm)
    os.makedirs(OUT, exist_ok=True)
    out = os.path.join(OUT, cid + '.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_image_quality=90, export_yup=True, export_apply=False, export_animations=False)
    tris = len(F) + len(kit.f) + len(wing.f) + 4 * len(wheel.f)
    info = dict(id=cid, name=s['name'], tris=tris, kb=round(os.path.getsize(out) / 1024), size=[round(v / 1000, 2) for v in (sh.L, 2 * body.w.max(), body.zroof)],
                wheels={n: [round(float(a), 3) for a in G(np.array([[x, y, z]]))[0]] for n, x, y, z, _ in hubs}, shift={k: round(v, 1) for k, v in off.items()})
    print(json.dumps({k: v for k, v in info.items() if k != 'wheels'}), flush=True)
    return info


if __name__ == '__main__':
    ids = sys.argv[1:] or list(CARS)
    for i in ids:
        build(i)
