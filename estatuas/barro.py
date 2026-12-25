"""Taller de escultura: volúmenes suaves que se funden entre sí (campos de distancia), como modelar con barro.
Cada figura es una lista de piezas; se convierte en malla, se simplifica y se guarda con el sombreado de los huecos."""
import numpy as np, base64, json, math
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates, gaussian_filter
import fast_simplification as fs
PI = math.pi
def rot(rx=0, ry=0, rz=0):
    c, s = math.cos, math.sin
    X = np.array([[1, 0, 0], [0, c(rx), -s(rx)], [0, s(rx), c(rx)]]); Y = np.array([[c(ry), 0, s(ry)], [0, 1, 0], [-s(ry), 0, c(ry)]]); Z = np.array([[c(rz), -s(rz), 0], [s(rz), c(rz), 0], [0, 0, 1]])
    return Y @ X @ Z
class Barro:
    def __init__(s): s.q = []; s.T = [(np.eye(3), np.zeros(3), 1.)]
    # marco local: posición, giro y escala
    def __call__(s, p=(0, 0, 0), r=(0, 0, 0), e=1.): R, t, k = s.T[-1]; s.T.append((R @ rot(*r), t + k * R @ np.array(p, float), k * e)); return s
    def __enter__(s): return s
    def __exit__(s, *a): s.T.pop()
    def add(s, f, c, rad, k=.05, op='+', col=0, tx=None): R, t, e = s.T[-1]; s.q.append((f, t + e * R @ np.array(c, float), rad * e, k * e, op, R, t, e, col, tx))
    def cap(s, a, b, ra, rb=None, k=.05, op='+', col=0, tx=None):
        a, b = np.array(a, float), np.array(b, float); rb = ra if rb is None else rb; d = b - a; L = d @ d + 1e-9
        def f(p): h = np.clip((p - a) @ d / L, 0, 1); return np.linalg.norm(p - a - h[..., None] * d, axis=-1) - (ra + (rb - ra) * h)
        s.add(f, (a + b) / 2, math.sqrt(L) / 2 + max(ra, rb), k, op, col, tx)
    def via(s, pts, rs, k=.05, op='+', col=0, tx=None):
        for i in range(len(pts) - 1): s.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], k, op, col, tx)
    def ell(s, c, r, g=(0, 0, 0), k=.05, op='+', col=0, tx=None):
        c, r, M = np.array(c, float), np.array(r, float), rot(*g)
        def f(p): q = (p - c) @ M; a = np.linalg.norm(q / r, axis=-1); b = np.linalg.norm(q / (r * r), axis=-1); return a * (a - 1) / np.maximum(b, 1e-6)
        s.add(f, c, max(r), k, op, col, tx)
    def box(s, c, h, g=(0, 0, 0), b=.02, k=.03, op='+', col=0, tx=None):
        c, h, M = np.array(c, float), np.array(h, float) - b, rot(*g)
        def f(p): q = np.abs((p - c) @ M) - h; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - b
        s.add(f, c, float(np.linalg.norm(h)) + b, k, op, col, tx)
    def cil(s, c, r, h, g=(0, 0, 0), b=.02, k=.03, op='+', col=0, tx=None): # eje y; r puede ser (abajo, arriba)
        c, M = np.array(c, float), rot(*g); r0, r1 = r if isinstance(r, tuple) else (r, r)
        def f(p): q = (p - c) @ M; R = r0 + (r1 - r0) * np.clip(q[..., 1] / h * .5 + .5, 0, 1); u = np.hypot(q[..., 0], q[..., 2]) - R + b; v = np.abs(q[..., 1]) - h + b; return np.hypot(np.maximum(u, 0), np.maximum(v, 0)) + np.minimum(np.maximum(u, v), 0) - b
        s.add(f, c, math.hypot(max(r0, r1), h), k, op, col, tx)
    def aro(s, c, R, r, g=(0, 0, 0), k=.03, op='+', col=0): # aro en el plano xz local
        c, M = np.array(c, float), rot(*g)
        def f(p): q = (p - c) @ M; return np.hypot(np.hypot(q[..., 0], q[..., 2]) - R, q[..., 1]) - r
        s.add(f, c, R + r, k, op, col)
    def campo(s, res):
        lo = np.min([c - r for _, c, r, k, op, *_ in s.q if op == '+'], 0) - res * 4; hi = np.max([c + r for _, c, r, k, op, *_ in s.q if op == '+'], 0) + res * 4
        n = np.ceil((hi - lo) / res).astype(int) + 1; D = np.full(n, .5, np.float32); C = np.zeros(n, np.uint8); ax = [lo[i] + res * np.arange(n[i]) for i in range(3)]
        for f, c, r, k, op, R, t, e, col, tx in s.q:
            m = r + k * 1.7 + res * 3 + (.12 * e if tx else 0); i0 = np.maximum(((c - m - lo) / res).astype(int), 0); i1 = np.minimum(((c + m - lo) / res).astype(int) + 2, n)
            if (i1 <= i0).any(): continue
            sl = tuple(slice(a, b) for a, b in zip(i0, i1)); P = np.stack(np.meshgrid(*[ax[i][sl[i]] for i in range(3)], indexing='ij'), -1); L = (P - t) @ R / e
            d = f(L); d = (d + tx(L) if tx else d) * e; A = D[sl]
            if op == '+':
                if col: C[sl][d < A] = col
                else: C[sl][d < A - k * .2] = 0
            else: d = -d
            h = np.maximum(k - np.abs(A - d), 0) / max(k, 1e-6); D[sl] = np.minimum(A, d) - h * h * k / 4 if op == '+' else np.maximum(A, d) + h * h * k / 4
        s.lo, s.res = lo, res; return D, C
    def poda(s, v, f, m):
        q, g = v.astype(np.float32), f.astype(np.int32)
        for a in (5, 7, 8, 9):
            if len(g) > m * 1.03: q, g = fs.simplify(q, g, target_count=m, agg=a)
        return q, g
    def malla(s, res, caras, lejos=1200, suelo=None):
        D, C = s.campo(res)
        if suelo is not None: j = int((suelo - s.lo[1]) / res); D[:, :max(j, 0)] = np.maximum(D[:, :max(j, 0)], .01)
        v, f, *_ = marching_cubes(D, 0); f = f[:, ::-1] if True else f; G = np.stack(np.gradient(gaussian_filter(D, .7)), -1); S = gaussian_filter(D, .5)
        def fin(q):
            n = np.stack([map_coordinates(G[..., i], q.T, order=1) for i in range(3)], -1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; ao = np.zeros(len(q))
            for w, h in ((.5, 2.5), (.32, 6), (.18, 13)): ao += w * np.clip(map_coordinates(S, (q + n * h).T, order=1, mode='nearest') / (h * res), 0, 1)
            return n, np.clip(.25 + .8 * ao, 0, 1), C[tuple(np.clip(np.round(q - n * .8).astype(int), 0, np.array(D.shape) - 1).T)]
        out = {}
        for nom, m in (('cerca', caras), ('lejos', lejos)):
            q, g = (v.astype(np.float32), f.astype(np.int32)) if len(f) <= m else s.poda(v, f, m); g = g[(g[:, 0] != g[:, 1]) & (g[:, 1] != g[:, 2]) & (g[:, 0] != g[:, 2])]
            n, ao, c = fin(q); p = q * res + s.lo; t = np.cross(p[g[:, 1]] - p[g[:, 0]], p[g[:, 2]] - p[g[:, 0]])
            if (t * n[g[:, 0]]).sum() < 0: g = g[:, ::-1]
            if hasattr(s, 'post'): p = p * s.post; n = n / s.post; n /= np.linalg.norm(n, axis=1, keepdims=True)
            out[nom] = (p, n, ao, c, g)
        return out
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
def guarda(M): # posiciones en 16 bits, normales en 8, sombra y material por vértice
    o = {}
    for k, (p, n, ao, c, g) in M.items():
        lo, hi = p.min(0), p.max(0); assert len(p) < 65536
        o[k] = dict(lo=[round(float(x), 4) for x in lo], d=[round(float(x), 4) for x in hi - lo], p=b64(np.round((p - lo) / (hi - lo) * 65535).astype('<u2')), n=b64(np.round(n * 127).astype(np.int8)), a=b64((ao * 255).astype(np.uint8)), m=b64(c.astype(np.uint8)), i=b64(g.astype('<u2')), t=len(g))
    return o
COL = np.array([[222, 214, 200], [120, 112, 100], [205, 165, 80], [236, 226, 214], [150, 60, 50]]) / 255
def foto(M, az, el=.12, alto=520, nom='cerca'): # vista previa por pintado de triángulos con profundidad
    p, n, ao, c, g = M[nom]; R = rot(el, 0, 0) @ rot(0, -az, 0); q, m = p @ R.T, n @ R.T; lo, hi = q.min(0), q.max(0); e = (alto - 20) / (hi[1] - lo[1]); w = int((hi[0] - lo[0]) * e) + 20; I = np.full((alto, w, 3), .55); Z = np.full((alto, w), -1e9)
    T = q[g]; A = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) * e * e; k = np.ceil(A * 1.6 + 3).astype(int); i = np.repeat(np.arange(len(g)), k); r = np.random.rand(len(i), 2); s = np.sqrt(r[:, 0]); W = np.stack([1 - s, s * (1 - r[:, 1]), s * r[:, 1]], 1)[..., None]
    Q = (T[i] * W).sum(1); N = (m[g[i]] * W).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; a = (ao[g[i]] * W[..., 0]).sum(1); l = np.clip(N @ np.array([-.5, .65, .57]), 0, 1); sh = ((.38 + .2 * N[:, 1]) * a + .75 * l)[:, None] * COL[c[g[i, 0]] % len(COL)]
    x = ((Q[:, 0] - lo[0]) * e + 10).astype(int).clip(0, w - 1); y = (alto - 10 - (Q[:, 1] - lo[1]) * e).astype(int).clip(0, alto - 1); o = np.argsort(Q[:, 2]); I[y[o], x[o]] = sh[o]; return (np.clip(I, 0, 1) ** .8 * 255).astype(np.uint8)
def hoja(M, ruta, vistas=((0, .1), (.7, .15), (PI / 2, .1), (PI, .1)), alto=520):
    from PIL import Image
    Image.fromarray(np.concatenate([foto(M, a, e, alto) for a, e in vistas], 1)).save(ruta)
