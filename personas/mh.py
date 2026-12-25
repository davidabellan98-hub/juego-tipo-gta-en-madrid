"""Lectura de los datos CC0 de MakeHuman (paquete npm ara3d-data) y ajuste de ropa al cuerpo."""
import gzip, struct, json, os, numpy as np
class MH:
    def __init__(s, d):
        s.d = d; m, a = s.pack('base.pack'); s.meta = m; s.P0 = a['positions'].reshape(-1, 3).astype(float)
        s.F = a['faceVerts'].reshape(-1, 4); s.FU = a['faceUVs'].reshape(-1, 4); s.U = a['uvs'].reshape(-1, 2)
        n = len(s.P0); B = [b['name'] for b in m['bones']]; s.bones = B; s.W = np.zeros((n, len(B)), np.float32)
        o = a['wOff']; r = np.repeat(np.arange(n), np.diff(o)); s.W[r, a['wBone']] = a['wVal']; s.reg = a['regions']; s._t = None
    def pack(s, f):
        b = gzip.open(os.path.join(s.d, f)).read(); assert b[:4] == b'MHP1'; n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); a = {}
        for q in h['arrays']: a[q['name']] = np.frombuffer(b, {'Uint32Array': '<u4', 'Uint16Array': '<u2', 'Uint8Array': 'u1', 'Float32Array': '<f4'}[q['type']], q['length'], 8 + n + q['offset'])
        return h['meta'], a
    def target(s, P, name, w=1):
        if s._t is None: s._t = s.pack('targets.pack')
        m, a = s._t; o, n, k = m['targets'][name]; q = slice(o, o + n); i = np.cumsum(a['idx'][q].astype(int)) & 65535
        for c, x in enumerate('xyz'): v = (a[x + 'lo'][q].astype(int) | a[x + 'hi'][q].astype(int) << 8); v = np.cumsum(v) & 65535; v = np.where(v > 32767, v - 65536, v); P[i, c] += v * k * w
    def body(s, T):
        P = s.P0.copy()
        for k, w in T.items(): s.target(P, k, w)
        return P
    def joint(s, P, b, e='head'): return P[s.meta['joints'][b + '____' + e]].mean(0)
    def fit(s, P, f, kind=None):
        m, a = s.pack('proxies/%s.pack' % f); R = a['refs'].reshape(-1, 3); w = a['weights'].reshape(-1, 3); of = a['offsets'].reshape(-1, 3).astype(float)
        sc = np.array([abs(P[q[0], c] - P[q[1], c]) / q[2] if q else 1 for c, q in enumerate(m.get('scale') or [None] * 3)])
        V = (P[R] * w[:, :, None]).sum(1) + of * sc; W = (s.W[R] * w[:, :, None]).sum(1); W = np.clip(W, 0, None); W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
        T, U, o = [], [], 0
        for n in a['faceSizes'].astype(int):
            q, u = a['faceVerts'][o:o + n], a['faceUVs'][o:o + n]; o += n
            for i in range(1, n - 1): T.append((q[0], q[i], q[i + 1])); U.append((u[0], u[i], u[i + 1]))
        return dict(P=V, W=W, T=np.array(T), TU=np.array(U), U=a['uvs'].reshape(-1, 2), dele=a.get('deleteVerts', np.array([], int)), meta=m)
def tri(F): return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
def expand(P, T, TU, U, W=None):
    """vertices unicos por (posicion, uv)"""
    k = np.stack([T.ravel(), TU.ravel()], 1); q, inv = np.unique(k, axis=0, return_inverse=True); return P[q[:, 0]], U[q[:, 1]], inv.reshape(-1, 3), q[:, 0]
