"""The left flank rolled out flat, to see where the drawings disagree and where the joins run.

    python3 tools/cars3d/flat.py s15 [folder]

Top row: front half of the car, bottom row: rear half. Columns: what the top, side, front (or rear) and three-quarter
drawing say about the same surface, before the ties; then the finished paint; then who paints what (green side, blue top,
red front, purple rear, yellow three-quarter).
A detail that sits in different places in the first three columns needs a tie in specs.py.
"""
import os
import sys
import cv2
import numpy as np
from scipy import ndimage as nd
from build import H, Painter
from hero import Hero
from specs import CARS
from sheet import Sheet
from shape import Body
import seams
import view

STEP, LONG, DEEP = 4., 2000, 1300  # mm


def roll(body, X):
    """Points on the left flank: columns along the car, rows by the way down from the centre line."""
    S = np.arange(0, DEEP, STEP)
    G = np.zeros((len(S), len(X), 3))
    t = np.linspace(np.pi / 2, -.35, 500)
    r = np.arange(0, 1400, STEP)
    Y, Z = -(np.cos(t)[:, None] * r), 420 + np.sin(t)[:, None] * r
    for j, x in enumerate(X):
        v = nd.map_coordinates(body.F, [np.full(Y.shape, (x - body.o[0]) / H), (Y - body.o[1]) / H, (Z - body.o[2]) / H], order=1, cval=-1)
        k = len(r) - 1 - (v > 0)[:, ::-1].argmax(1)
        q = np.c_[np.full(500, x), Y[range(500), k], Z[range(500), k]]
        a = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, 1:], axis=0).T))]
        G[:, j] = np.stack([np.interp(S, a, q[:, i]) for i in range(3)], 1)
    return G


def main(cid, out='/tmp'):
    sh = Sheet(cid, CARS[cid])
    body = Body(sh)
    V, F = body.solid()
    F = F.astype(np.int64)
    p = Painter(sh, body, {n: view.fit(sh, body, n)[0] for n in ('front', 'rear')})
    p.meet(V, F, Hero(sh, body, V, F, p.locate(V)), [])  # without the mirrors and wing, which hide a little of the body
    print(cid, p.plan(V, F))
    tint = np.array([[90, 200, 90], [200, 120, 60], [60, 60, 220], [200, 60, 200], [40, 200, 230], [40, 200, 230]], float)
    rows = []
    for end, X in (('front', np.arange(0, LONG, STEP)), ('rear', np.arange(sh.L - LONG, sh.L, STEP))):
        G = roll(body, X)
        q = G.reshape(-1, 3)
        bent, p.ties = p.ties, seams.Ties([], None, None)
        raw = p.colours(q)
        p.ties = bent
        done = p(G)
        who = tint[p.field(q)[0].argmax(1)].reshape(G.shape)
        im = [raw[:, seams.VIEWS.index(n)].reshape(G.shape) for n in ('top', 'side', end, 'hero')]
        rows.append(np.concatenate(im + [done, done.mean(-1, keepdims=True) * .6 + who * .4], 1))
    f = os.path.join(out, f'{cid}_flat.png')
    cv2.imwrite(f, np.clip(np.concatenate(rows), 0, 255).astype('uint8'))
    print(f)


if __name__ == '__main__':
    main(*sys.argv[1:])
