"""Crea ../gente.json: personas modulares (cabezas, tops, pantalones, calzado y pelo) para people.js.
Uso: python3 -I crea.py CARPETA_ASSETS   (ver LEEME.md). Datos de origen: MakeHuman, CC0."""
import sys, os, json, subprocess, base64, io
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mh import *
from PIL import Image, ImageFilter
AQUI = os.path.dirname(os.path.abspath(__file__)); D = os.path.abspath(sys.argv[1]); M = MH(D); TX = D + '/textures/'
K = .45                                   # valor lineal medio de lo que se tiñe
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-9, None) ** (1 / 2.4) - .055)
norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
sst = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
bi = {b: i for i, b in enumerate(M.bones)}

# ---------- cuerpos ----------
def macro(s, edad='young', mus=.35, peso=0., alto=0.):
    T = {f'macrodetails/caucasian-{s}-{edad}': 1}
    for m, a in (('averagemuscle', 1 - mus), ('maxmuscle', mus)):
        for w, b in (('averageweight', 1 - abs(peso)), ('maxweight' if peso > 0 else 'minweight', abs(peso))):
            if a * b: T[f'macrodetails/universal-{s}-{edad}-{m}-{w}'] = a * b
    if alto: T[f'macrodetails/height/{s}-{edad}-averagemuscle-averageweight-maxheight'] = alto
    return T
HIJOS = {}
for b in M.meta['bones']: HIJOS.setdefault(b['parent'], []).append(b['name'])
def rama(b): return [b] + [x for h in HIJOS.get(b, []) for x in rama(h)]
CAB = [bi[b] for b in rama('head')]; WCAB = M.W[:, CAB].sum(1)
def rot(ax, a): ax = np.array(ax) / np.linalg.norm(ax); c, s = np.cos(a), np.sin(a); x, y, z = ax; return np.array([[c + x*x*(1-c), x*y*(1-c) - z*s, x*z*(1-c) + y*s], [y*x*(1-c) + z*s, c + y*y*(1-c), y*z*(1-c) - x*s], [z*x*(1-c) - y*s, z*y*(1-c) + x*s, c + z*z*(1-c)]])
def mano(P, L):
    J = lambda b, e='head': M.joint(P, b + L, e); f = norm(np.mean([J(f'finger{i}-3', 'tail') - J(f'finger{i}-1') for i in (2, 3, 4, 5)], 0)); k = norm(J('finger5-1') - J('finger2-1')); n = np.cross(f, k) * (-1 if L == '.L' else 1); n = norm(n - f * (n @ f)); return f, n, norm(np.cross(f, n))
def cierra(P):       # dedos relajados
    Q = P.copy()
    for L in ('.L', '.R'):
        _, _, ax = mano(P, L)
        for i in (2, 3, 4, 5):
            for s, a in ((3, .5), (2, .55), (1, .22)):
                o = M.joint(P, f'finger{i}-{s}{L}'); w = sum(M.W[:, bi[f'finger{i}-{t}{L}']] for t in range(s, 4))[:, None]; Q = Q * (1 - w) + ((Q - o) @ rot(ax, a).T + o) * w
        w = sum(M.W[:, bi[f'finger1-{t}{L}']] for t in (2, 3))[:, None]; o = M.joint(P, f'finger1-2{L}'); Q = Q * (1 - w) + ((Q - o) @ rot(ax, .3).T + o) * w
    return Q
CUERPO = {'h': M.body({**macro('male', mus=.45, alto=.12), 'torso/torso-scale-depth-decr': .0}), 'm': M.body(macro('female', mus=.3, alto=.35))}
def alisa(P):   # busto neutro bajo la ropa
    w = sst(M.W[:, [bi['breast.L'], bi['breast.R']]].sum(1), .05, .4)[:, None]; e = np.unique(np.sort(np.concatenate([M.F[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0); n = np.bincount(e.ravel(), minlength=len(P))[:, None]
    for _ in range(70): S = np.zeros_like(P); np.add.at(S, e[:, 0], P[e[:, 1]]); np.add.at(S, e[:, 1], P[e[:, 0]]); P = P * (1 - w * .5) + np.where(n > 0, S / np.maximum(n, 1), P) * w * .5
    return P
CUERPO['m'] = alisa(CUERPO['m'])
JT = ['pel', 'tor', 'hipL', 'hipR', 'kneeL', 'kneeR', 'footL', 'footR', 'shoL', 'shoR', 'elbL', 'elbR', 'wriL', 'wriR', 'head', 'finL', 'finR']; ji = {k: i for i, k in enumerate(JT)}
G = np.zeros((len(M.bones), 17))
for b, i in bi.items():
    L = 'R' if b.endswith('.R') else 'L'; n = b.split('.')[0]; g = lambda **k: [G.__setitem__((i, ji[a]), v) for a, v in k.items()]
    if i in CAB: g(head=1)
    elif n in ('root', 'pelvis', 'spine05'): g(pel=1)
    elif n == 'spine04': g(pel=.45, tor=.55)
    elif n.startswith('spine') or n in ('breast', 'clavicle'): g(tor=1)
    elif n == 'neck01': g(tor=.8, head=.2)
    elif n == 'neck02': g(tor=.5, head=.5)
    elif n == 'neck03': g(tor=.2, head=.8)
    elif n == 'shoulder01': g(tor=.7, **{'sho' + L: .3})
    elif n.startswith('upperarm'): g(**{'sho' + L: 1})
    elif n == 'lowerarm01': g(**{'elb' + L: 1})
    elif n == 'lowerarm02': g(**{'elb' + L: .55, 'wri' + L: .45})
    elif n == 'wrist' or n.startswith('metacarpal') or n.startswith('finger1'): g(**{'wri' + L: 1})
    elif n.startswith('finger'): g(**{'fin' + L: 1})
    elif n.startswith('upperleg'): g(**{'hip' + L: 1})
    elif n.startswith('lowerleg'): g(**{'knee' + L: 1})
    elif n == 'foot' or n.startswith('toe'): g(**{'foot' + L: 1})
    else: g(head=1)
def mira(a, b):      # giro minimo que lleva a -> b
    a, b = norm(a), norm(b); v = np.cross(a, b); s = np.linalg.norm(v); return np.eye(3) if s < 1e-8 else rot(v, np.arctan2(s, a @ b))
def esqueleto(P, suela):
    J = lambda b, e='head': M.joint(P, b, e); O, R = {}, {}; hL, hR = J('upperleg01.L'), J('upperleg01.R'); O['pel'] = (hL + hR) / 2; O['tor'] = J('spine04'); O['head'] = J('head')
    for k in ('pel', 'tor', 'head', 'footL', 'footR'): R[k] = np.eye(3)
    for s in 'LR':
        t = '.' + s; O['hip' + s], O['knee' + s], O['foot' + s] = J('upperleg01' + t), J('lowerleg01' + t), J('foot' + t); y = np.array([0, -1., 0])
        for a, b in (('hip', 'knee'), ('knee', 'foot')): R[a + s] = mira(y, O[b + s] - O[a + s])
        a, b, c = O['sho' + s], O['elb' + s], O['wri' + s] = J('upperarm01' + t), J('lowerarm01' + t), J('wrist' + t); d, e = norm(b - a), norm(c - b); z = norm(e - d * (e @ d)); z = norm(z * .7 + norm(np.array([0, 0, 1.]) - d * d[2]) * .3); z = norm(z - d * (z @ d)); R['sho' + s] = np.stack([np.cross(-d, z), -d, z], 1); R['elb' + s] = R['wri' + s] = mira(d, e) @ R['sho' + s]
        f, n, x = mano(P, t); O['fin' + s] = np.mean([J(f'finger{i}-1{t}') for i in (2, 3, 4, 5)], 0); R['fin' + s] = np.stack([x, -f, np.cross(x, -f)], 1)
    B = []; 
    for k in JT: q = R[k].T; B.append(np.concatenate([q, (-q @ O[k])[:, None] * .1], 1).ravel().round(5).tolist())
    rel = lambda a, b: ((O[b] - O[a]) * .1).round(4).tolist(); L = lambda a, b: round(float(np.linalg.norm(O[b] - O[a]) * .1), 4); F = {}
    for s in 'LR': r = R['wri' + s].T; F[s] = np.concatenate([r @ R['fin' + s], (r @ (O['fin' + s] - O['wri' + s]))[:, None] * .1], 1).ravel().round(5).tolist()
    return dict(bi=B, pel=round(float((O['pel'][1] - suela) * .1), 4), tor=rel('pel', 'tor'), hip=rel('pel', 'hipL'), muslo=L('hipL', 'kneeL'), pierna=L('kneeL', 'footL'), sho=rel('tor', 'shoL'), brazo=L('shoL', 'elbL'), ante=L('elbL', 'wriL'), head=rel('tor', 'head'), fin=F), O

# ---------- texturas ----------
def abre(n, m='RGB'): return np.asarray(Image.open(TX + n).convert(m)).astype(float) / 255
def recorta(a, u0, v0, u1, v1, w, h):
    H, W = a.shape[:2]; im = Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('u1')); return np.asarray(im.resize((w, h), Image.LANCZOS, box=(u0 * W, (1 - v1) * H, u1 * W, (1 - v0) * H))).astype(float) / 255
def raster(U, T, V, w, h):
    """interpola los atributos V de cada vertice sobre la textura (U en 0..1, v hacia arriba)"""
    o = np.zeros((h, w, V.shape[1])); m = np.zeros((h, w), bool); X = U[:, 0] * w - .5; Y = (1 - U[:, 1]) * h - .5
    for t in T:
        x, y = X[t], Y[t]; x0, x1 = max(int(np.floor(x.min())), 0), min(int(np.ceil(x.max())), w - 1); y0, y1 = max(int(np.floor(y.min())), 0), min(int(np.ceil(y.max())), h - 1)
        d = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
        if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); b = ((gx - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (gy - y[0])) / d; c = ((x[1] - x[0]) * (gy - y[0]) - (gx - x[0]) * (y[1] - y[0])) / d; a = 1 - b - c; k = (a > -.02) & (b > -.02) & (c > -.02)
        if k.any(): j = (gy[k], gx[k]); o[j] = a[k][:, None] * V[t[0]] + b[k][:, None] * V[t[1]] + c[k][:, None] * V[t[2]]; m[j] = True
    return o, m
def dilata(a, m, n=10):
    a = a.copy(); m = m.copy(); md = a[m].mean(0) if m.any() else a.mean((0, 1))
    for _ in range(n):
        s = np.zeros_like(a); c = np.zeros(m.shape)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            r = np.roll(m, (dy, dx), (0, 1)); s += np.roll(a, (dy, dx), (0, 1)) * r[:, :, None]; c += r
        k = ~m & (c > 0); a[k] = s[k] / c[k][:, None]; m |= k
    a[~m] = md; return a
rs = np.random.RandomState(7); RU = rs.rand(32, 32, 32)
def ruido(p):
    p = np.asarray(p); i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for c in range(8): o = [(c >> k) & 1 for k in range(3)]; r = r + RU[(i[..., 0] + o[0]) & 31, (i[..., 1] + o[1]) & 31, (i[..., 2] + o[2]) & 31] * np.prod([np.where(o[k], f[..., k], 1 - f[..., k]) for k in range(3)], 0)
    return r
def pliegues(P, k=1.):  # arrugas de tela: crestas diagonales deformadas
    q = P * np.array([.9, .55, .9]); w = np.stack([ruido(q * .8 + c) for c in (3, 11, 23)], -1) * 1.6; q = q + w; r = 0
    for f, a, d in ((.75, .5, (1, .9, .4)), (1.5, .3, (-.8, 1.1, .5)), (3.1, .2, (.7, 1., -.6))): x = ruido(q * np.array(d) * f + 5 * f); r = r + a * (1 - np.abs(2 * x - 1) * 1.7)
    return 1 + (r - .42) * .34 * k
def normales(P, T): n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, k], n) for k in range(3)]; return norm(N)
CELDAS = []  # (nombre, imagen RGBA)
def celda(n, rgb, a=1.): h, w = rgb.shape[:2]; CELDAS.append((n, np.concatenate([np.clip(rgb, 0, 1), np.broadcast_to(np.asarray(a, float).reshape(np.shape(a) + (1,) if np.ndim(a) == 2 else (1, 1, 1)), (h, w, 1))], 2)))
tinte = lambda a: .35 + .65 * a      # canal alfa de lo opaco: cuanto se tiñe

PIEZAS = []
def comp(T, n):
    p = np.arange(n)
    while 1:
        q = p.copy(); m = p[T].min(1); [np.minimum.at(q, T[:, k], m) for k in range(3)]; q = q[q]
        if (q == p).all(): return p[T[:, 0]]
        p = q
class Malla:
    """acumula trozos con (posicion, normal, pesos, uv de celda, nº de tinte)"""
    def __init__(s, n, sexo, mat, cerca, lejos, doble=0): s.d = dict(n=n, s=sexo, mat=mat, cerca=cerca, lejos=lejos, doble=doble); s.p, s.nn, s.w, s.u, s.t, s.i, s.o = [], [], [], [], [], [], 0; PIEZAS.append(s)
    def mas(s, P, N, W, T, TU, U, tinte, cel):
        k = np.stack([T.ravel(), TU.ravel()], 1); q, inv = np.unique(k, axis=0, return_inverse=True); s.p.append(P[q[:, 0]]); s.nn.append(N[q[:, 0]]); s.w.append(W[q[:, 0]]); s.u.append((cel, U[q[:, 1]])); s.t.append(np.broadcast_to(tinte, len(P))[q[:, 0]] if np.ndim(tinte) else np.full(len(q), tinte)); s.i.append(inv.reshape(-1, 3) + s.o); s.o += len(q)
SK, HA, TO, IN, LE, SH, TI, VE = 1, 2, 3, 4, 5, 6, 7, 8   # tintes
FT, FTU = tri(M.F), tri(M.FU)
def juegoW(W): W = W @ G; return W / np.maximum(W.sum(1, keepdims=True), 1e-6)
BW = juegoW(M.W); PY = {}
for s in CUERPO: CUERPO[s] = cierra(CUERPO[s])
CN = {s: normales(P, FT) for s, P in CUERPO.items()}
NK = M.W[:, [bi['neck01'], bi['neck02'], bi['neck03']]].sum(1) + WCAB; 
_isla = comp(FTU, len(M.U)); _u = M.U[FTU].min(1); CARA = np.isin(_isla, [k for k in np.unique(_isla) if NK[FT[_isla == k]].mean() > .6 and _u[_isla == k, 0].min() > .55]); print('cara', CARA.sum(), 'cuello min', NK[FT[CARA]].min(), 'u', M.U[FTU[CARA]].reshape(-1, 2).min(0), 'resto u max', M.U[FTU[~CARA]].reshape(-1, 2).max(0))   # triangulos de la isla de la cabeza
R0 = (1240 / 2048, 1 - 1740 / 2048, 1., 1 - 340 / 2048)                                             # recorte de la cabeza en la piel
def re(U, r): return (U - np.array(r[:2])) / (np.array(r[2:]) - np.array(r[:2]))
def deriva(U, T): return (max(U[T.ravel(), 0].min() - .004, 0), max(U[T.ravel(), 1].min() - .004, 0), min(U[T.ravel(), 0].max() + .004, 1), min(U[T.ravel(), 1].max() + .004, 1))

# ---------- cabezas ----------
CJ = {s: {k: M.joint(CUERPO[s], *k.split('|')) for k in ('head', 'neck01', 'neck02', 'oris01', 'oris05', 'jaw|tail', 'eye.L', 'upperarm01.L', 'lowerarm01.L', 'wrist.L')} for s in CUERPO}
CUELLO = {}
def proyecta(P, N, U, T, pk, mt, w, h, r, img, f=1., rad=.03):   # cejas y pestañas: de su plano a la piel
    q = M.fit(P, pk); a = abre(mt, 'RGBA'); a = recorta(a, 0, 0, 1, 1, 256, 256); pp, m = raster(q['U'], q['TU'], np.zeros((len(q['U']), 1)), 256, 256)
    V = np.zeros((len(q['U']), 3)); V[q['TU'].ravel()] = q['P'][q['T'].ravel()]; pp, m = raster(q['U'], q['TU'], V, 256, 256); m &= a[:, :, 3] > .08; S = pp[m]; al = a[m][:, 3]
    VV = np.zeros((len(U), 3)); VV[FTU[CARA].ravel()] = P[FT[CARA].ravel()]; hp, hm = raster(re(U, r), FTU[CARA], VV, w, h); lo, hi = S.min(0) - .15, S.max(0) + .15; k = hm & (hp > lo).all(2) & (hp < hi).all(2); C = hp[k]; acc = np.zeros(len(C))
    for i in range(0, len(C), 400): d = ((C[i:i + 400, None] - S[None]) ** 2).sum(2); g = np.exp(-d / (2 * .016 ** 2)); acc[i:i + 400] = (g * al).sum(1) / np.maximum(g.sum(1), 1e-6) * np.exp(-d.min(1) / (2 * rad ** 2))
    A = np.zeros((h, w)); A[k] = np.clip(acc * f, 0, 1); return A
def cabeza(n, s, piel, T, ceja, w=292, h=506, ojos='eyes_brown.png', mat=0, cerca=1000, lejos=230, barba=0, pinta=None, P=None):
    P0 = CUERPO[s]; P = P0.copy(); m = sst(WCAB, .35, .95)[:, None]
    for k, v in T.items(): Q = np.zeros_like(P); M.target(Q, k, v); P += Q * m
    P += (CJ[s]['eye.L'] - M.joint(P, 'eye.L')) * np.array([0, 1, 1]) * m; co = lambda q: q[np.unique(FT[CARA])][:, 1].max(); y0 = CJ[s]['eye.L'][1]; k = (co(P0) - y0) / (co(P) - y0); P[:, 1] = np.where((m[:, 0] > 0) & (P[:, 1] > y0), y0 + (P[:, 1] - y0) * k, P[:, 1])   # ojos y coronilla en su sitio: el pelo es comun
    N = normales(P, FT); N = norm(N * m + CN[s] * (1 - m))
    a = lin(recorta(abre(piel), *R0, w, h)); u = re(M.U, R0); pos, mk = raster(u, FTU[CARA], tab(P, FTU[CARA], FT[CARA]), w, h)
    w_ = pos[:, :, 4]; b = mk & (w_ < np.quantile(w_[mk], .10)); ref = np.median(a[b], 0); fr = mk & (w_ > .95) & (np.abs(pos[:, :, 0]) < .6) & (pos[:, :, 2] > .9) & (pos[:, :, 1] < CJ[s]['eye.L'][1] - .1); rf = np.median(a[fr], 0); rf = ref * .25 + rf * .75; g_ = sst(w_, .15, .9)[:, :, None]; a = a / (ref * (1 - g_) + rf * g_) * K; ti = np.ones((h, w))
    ce = proyecta(P, N, M.U, FT, 'eyebrows_' + ceja, 'eyebrows_' + ceja + '.png', w, h, R0, a, 1.15); pe = proyecta(P, N, M.U, FT, 'eyelashes_eyelashes01', 'eyelashes_eyelashes01.png', w, h, R0, a, .8, .012)
    osc = np.array([.030, .017, .011]) if n[1] != 'C' else np.array([.17, .15, .135]); a = a * (1 - pe[:, :, None] * .75) + np.array([.012, .008, .006]) * pe[:, :, None] * .75; a = a * (1 - ce[:, :, None] * .88) + osc * ce[:, :, None] * .88; ti = ti * 1.
    if pinta: a, ti, P = pinta(a, ti, pos, mk, P)
    if pinta: N = normales(P, FT); N = norm(N * m + CN[s] * (1 - m))
    a = dilata(np.concatenate([a, ti[:, :, None]], 2), mk); celda(n, srgb(a[:, :, :3]), tinte(a[:, :, 3]))
    z = Malla(n, s, mat, cerca, lejos); z.mas(P * .1, N, BW, FT[CARA], FTU[CARA], u, SK if mat == 2 else np.where(calva(P, s), HA, SK), n)
    e = M.fit(P, 'eyes_high-poly'); et = abre(ojos, 'RGBA'); y = Malla(n + '_ojo', s, mat, 90, 0); k = e['U'][e['TU']].mean(1); k = ~((k[:, 0] > .8) & (k[:, 1] < .25))
    if not any(q[0] == ojos[:-4] + str(mat) for q in CELDAS): celda(ojos[:-4] + str(mat), recorta(et[:, :, :3], 0, 0, 1, 1, 96, 96) * .92, tinte(0))
    EW = np.zeros((len(e['P']), 17)); EW[:, 14] = 1; y.mas(e['P'] * .1, normales(e['P'], e['T']), EW, e['T'][k], e['TU'][k], e['U'], 0, ojos[:-4] + str(mat)); return P
def tab(P, TU, T): V = np.zeros((len(M.U), 5)); V[TU.ravel()] = np.concatenate([P, NK[:, None], WCAB[:, None]], 1)[T.ravel()]; return V

def calva(P, s):
    c = P[np.unique(FT[CARA])]; o = CJ[s]['eye.L'][1]; e = c[:, 1].max() - o; A = np.degrees(np.abs(np.arctan2(P[:, 0], P[:, 2] - CJ[s]['eye.L'][2] + .9))); y = np.interp(A, [0, 30, 45, 60, 72, 84, 104, 116, 128, 180], [.74, .78, .66, .52, .40, .46, .46, .20, -.4, -.62]); return P[:, 1] > o + e * y

# ---------- ropa ----------
def ropa(z, s, f, cual, tintes, cel, src, w, h, gris=1, k=1., gam=1., nm=None, plano=0, fijo=None, P=None, infla=0, filtro=None, pinta=None):
    """una prenda: escoge sus trozos (cual), hornea su celda y la añade a la malla z. Devuelve el ajuste."""
    q = M.fit(CUERPO[s], f); c = comp(q['T'], len(q['P'])); p = q['P']; ids = [u for u in np.unique(c) if cual(p[np.unique(q['T'][c == u])], (c == u).sum())]; e = np.isin(c, ids); T, TU = q['T'][e], q['TU'][e]
    N = normales(p, q['T']); p = p + N * (infla * (1 - .5 * sst(np.abs(p[:, :1]), 1.0, 1.5)) if infla > .15 else infla)
    if filtro is not None:
        c_ = p[T].mean(1); u_ = comp(TU, len(q['U'])); tr = np.isin(u_, [k for k in np.unique(u_) if np.abs(c_[u_ == k, 0].mean()) < .8]); g = tr if isinstance(filtro, str) else filtro(c_)
        if filtro == 'pico': g = tr & ~((c_[:, 2] > 0) & (np.abs(c_[:, 0]) < (c_[:, 1] - 4.2) * .6))
        T, TU = T[g], TU[g]
    r = deriva(q['U'], TU); u = re(q['U'], r); V = np.zeros((len(u), 6)); V[TU.ravel()] = np.concatenate([p, N], 1)[T.ravel()]
    if not any(x[0] == cel for x in CELDAS):
        a = recorta(abre(src), *r, w, h); l = lin(a); pos, mk = raster(u, TU, V, w, h); ti = np.ones((h, w))
        if gris: g = l @ np.array([.3, .59, .11]); g = (g / np.median(g[mk])) ** gam; l = np.repeat(np.clip(g, .1, 1.35 if cel in ('zapato', 'deportiva') else 2.0)[:, :, None], 3, 2) * K
        if plano: l[:] = K
        if fijo: f0 = fijo(a, pos, mk); ti = 1 - f0; o = lin(a); l = l * ti[:, :, None] + o * f0[:, :, None]
        sh = pliegues(pos[:, :, :3], k)
        if nm: nn = recorta(abre(nm), *r, w, h) * 2 - 1; sh = sh * np.clip(1 + (nn[:, :, 1] * .75 + nn[:, :, 0] * .35), .45, 1.5)
        sh = sh * (.9 + .1 * pos[:, :, 4]) ; l = l * sh[:, :, None]
        if pinta: l, ti = pinta(l, ti, pos, mk)
        a = dilata(np.concatenate([l, ti[:, :, None]], 2), mk); celda(cel, srgb(a[:, :, :3]), tinte(a[:, :, 3]))
    W = juegoW(q['W']); tt = tintes(p, c0(c, q['T'], len(p))) if callable(tintes) else tintes; z.mas(p * .1, N, W, T, TU, u, tt, cel); return q
def c0(c, T, n): r = np.zeros(n, int); r[T.ravel()] = np.repeat(c, 3); return r
def piel(z, s, dele, sel, tinte=SK, infla=0, cel=None):
    d = np.zeros(len(M.P0), bool); d[dele] = 1; d &= NK < .12; k = ~CARA & ~d[FT].all(1) & sel(CUERPO[s][FT].mean(1))
    if k.sum(): P = CUERPO[s] + CN[s] * infla; z.mas(P * .1, CN[s], BW, FT[k], FTU[k], re(M.U, (0, 0, .78, 1)), tinte, cel or 'piel_' + s)
def pielcelda(s, f, w=400, h=512):
    a = lin(recorta(abre(f), 0, 0, .78, 1, w, h)); im = Image.fromarray((np.clip(srgb(a), 0, 1) * 255).astype('u1')); b = lin(np.asarray(im.filter(ImageFilter.GaussianBlur(16))) / 255.)
    m = np.zeros((h, w)); m[int(.2 * h):int(.84 * h), int(.08 * w):int(.80 * w)] = 1; m = np.asarray(Image.fromarray((m * 255).astype('u1')).filter(ImageFilter.GaussianBlur(9))) / 255.; ref = np.median(a[int(.1 * h):int(.18 * h), int(.33 * w):int(.61 * w)], (0, 1))   # tronco liso, sin detalle
    a = a * (1 - m[:, :, None]) + (b * .3 + ref * .7) * m[:, :, None]; celda('piel_' + s, srgb(a / ref * K), tinte(1))

SEX = {'h': 'male', 'm': 'female'}; arriba = lambda p, n: p[:, 1].mean() > (3 if p[:, 1].max() > 4 else 99); abajo = lambda p, n: p[:, 1].min() < -7
TODO = lambda p, n: True; tob = lambda c: (c[:, 1] < -7.15) & (c[:, 1] > -7.8)

# ---------- protagonista: pelo al rape, barba de tres dias, cuello alto negro y chaqueta de chandal azul ----------
def rostro(a, ti, pos, mk, P):
    def az(p): return np.degrees(np.abs(np.arctan2(p[..., 0], p[..., 2] - .42)))
    caraP = P[np.unique(FT[CARA])]; alto = caraP[:, 1].max(); ojo = CJ['h']['eye.L'][1]; e = alto - ojo; Y = lambda f: ojo + e * f                   # 0 = ojos, 1 = coronilla
    lin_pelo = lambda p: np.interp(az(p), [0, 14, 24, 33, 42, 50, 57, 64, 71, 78, 84, 92, 104, 114, 124, 180], [Y(.60), Y(.61), Y(.66), Y(.70), Y(.62), Y(.44), Y(.36), Y(.30), Y(-.05), Y(-.22), Y(.0), Y(.36), Y(.40), Y(.14), Y(-.5), Y(-.78)])
    h = lambda p, s: sst(p[..., 1] - lin_pelo(p), -s, s)
    oreja = lambda p: (np.abs(p[..., 0]) > .79) & (p[..., 1] < Y(.36)) & (p[..., 1] > Y(-.55)) & (p[..., 2] < .75) & (p[..., 2] > -.2)
    p = pos[:, :, :3]; rug = (ruido(p * 9) - .5) * .09 + (ruido(p * 26) - .5) * .06; H = sst(p[:, :, 1] - lin_pelo(p) + rug, -.035, .06) * (1 - oreja(p) * 1.)
    d = p - np.array([0, Y(.75), .1]); fib = ruido(np.stack([np.arctan2(p[..., 0], d[..., 2]) * 26, d[..., 1] * 7, d[..., 2] * 5], -1)) * .6 + ruido(p * np.array([34, 12, 12])) * .4; pelo = np.array([.023, .017, .013]) * (.45 + 1.25 * fib)[:, :, None]
    boca, bar = CJ['h']['oris01'], CJ['h']['jaw|tail']; A = az(p); lb = np.interp(A, [0, 14, 22, 32, 45, 60, 72, 80, 95, 120], [boca[1] + .36, boca[1] + .30, boca[1] + .12, boca[1] + .06, boca[1] + .16, boca[1] + .42, Y(-.12), Y(-.1), Y(-.5), Y(-.9)])
    B = sst(lb - p[:, :, 1] + (ruido(p * 7) - .5) * .16, -.05, .14) * sst(p[:, :, 1], CJ['h']['neck02'][1] + .15, CJ['h']['neck02'][1] + .45) * (1 - H); rojo = a[:, :, 0] / np.maximum(a[:, :, 1], .01); lab = sst(rojo, 1.32, 1.6) * (np.hypot(p[:, :, 0], (p[:, :, 1] - boca[1]) * 1.3) < .42); B = B * (1 - lab)
    gr = ruido(p * 48) * .55 + ruido(p * np.array([90, 60, 90])) * .45; bigote = np.exp(-(((p[:, :, 1] - boca[1] - .2) / .13) ** 2)) * (A < 20) + np.exp(-(((p[:, :, 1] - boca[1] + .42) / .3) ** 2)) * (A < 16)
    b = B * np.clip(.56 + .38 * sst(gr, .36, .66) + .10 * bigote, 0, .95); a = a * (1 - lab[:, :, None] * .35) + a.mean(2, keepdims=True) * np.array([1.12, .86, .8]) * lab[:, :, None] * .35
    a = a * (1 + (ruido(p * 13)[:, :, None] - .5) * .12); a = a * (1 - b[:, :, None] * .80) + np.array([.034, .022, .016]) * b[:, :, None] * .8
    a = a * (1 - H[:, :, None]) + pelo * H[:, :, None]; ti = ti * (1 - sst(H, .3, .7))
    corte = lambda p: CJ['h']['neck02'][1] + .32 + .30 * (.45 - p[..., 2]) ; c = sst(corte(p) - p[:, :, 1], -.012, .012); can = .016 * (.85 + .3 * np.sin(p[:, :, 1] * 60 + ruido(p * 3) * 3)) ; a = a * (1 - c[:, :, None]) + (np.array([1, 1, 1.08]) * can[:, :, None]) * c[:, :, None]; ti = ti * (1 - c)
    Q = P.copy(); n = normales(P, FT); f = h(P, .16) * (WCAB > .9) * (1 - oreja(P)); up = np.clip((P[:, 1] - Y(.5)) / (e * .5), 0, 1); Q += n * (f * (.075 + .07 * up))[:, None]; g = sst(corte(P) - P[:, 1], -.06, .06) * (NK > .02); Q += n * (g * .075)[:, None]; return a, ti, Q
OL, CR, NE = np.array([.066, .070, .036]), np.array([.62, .56, .40]), np.array([.013, .013, .015])
YP = 4.35    # altura del ribete del pecho
def chaqueta(l, ti, pos, mk):
    p, n = pos[:, :, :3], pos[:, :, 3:6]; J = CJ['h']; x = np.abs(p[:, :, 0]); q = np.stack([x, p[:, :, 1], p[:, :, 2]], -1); S, E, Wr = J['upperarm01.L'], J['lowerarm01.L'], J['wrist.L']; cue = np.array([.55, J['neck01'][1] + .1, -.1]); S2 = S + np.array([-.1, .55, -.05])
    sg = [(cue, S2), (S2, E + np.array([.25, .2, 0])), (E + np.array([.25, .2, 0]), Wr)]; best = np.full(x.shape, 1e9); lat = np.zeros(x.shape)
    for A, B in sg:
        d = norm(B - A); t = np.clip(((q - A) @ d), 0, np.linalg.norm(B - A)); r = q - A - t[..., None] * d; di = np.linalg.norm(r, axis=2); zz = norm(np.cross(d, np.array([.75, .66, 0.]))); k = di < best; best = np.where(k, di, best); lat = np.where(k, r @ zz, lat)
    fuera = (n[:, :, 1] * .7 + np.where(p[:, :, 0] > 0, n[:, :, 0], -n[:, :, 0]) * .7) > .1; brazo = (q - S) @ norm(E - S); esb = (x > S[0] + .12) & (brazo > .1) | (x > 2.75)
    luz = l / K; base = np.where((p[:, :, 1] > YP) | esb, 1., .34); col = np.zeros(p.shape); t2 = np.ones(x.shape)
    rib = np.clip((np.abs(np.abs(lat) - .125) < .055) * 1., 0, 1) * fuera * (best < 1.05); fil = (np.abs(np.abs(lat) - .125) < .085) * fuera * (best < 1.05); col = np.where(fil[:, :, None] > 0, NE, col); col = np.where(rib[:, :, None] > 0, CR, col); t2 = t2 * (1 - np.maximum(fil, rib))
    pi = (np.abs(p[:, :, 1] - YP - .05 * np.cos(x * 1.4)) < .038) & ~esb; col = np.where(pi[:, :, None], CR * .8, col); t2 = t2 * (1 - pi)
    fr = (p[:, :, 2] > .2) & (n[:, :, 2] > -.2) & ~esb; w1 = (p[:, :, 1] - YP) * .40; v1 = fr & (x < w1); bo = fr & (np.abs(x - w1) < .05) & (p[:, :, 1] > YP); w2 = (p[:, :, 1] - 5.35) * .42; v2 = fr & (x < w2)
    col = np.where(v1[:, :, None], OL * (.8 + .45 * np.clip(x / np.maximum(w1, .1), 0, 1))[:, :, None], col); col = np.where(bo[:, :, None], np.array([.13, .10, .055]), col); col = np.where(v2[:, :, None], NE, col); t2 = t2 * (1 - np.maximum(v1, bo))
    di = np.where((np.sin(p[:, :, 1] * 75) > 0)[:, :, None], np.array([.42, .40, .34]), np.array([.10, .10, .09])); zi = fr & (x < .035) & (p[:, :, 1] < 5.35); so = fr & (x < .10) & (p[:, :, 1] < YP); col = np.where((so | fr & (x < .1) & v1 & ~v2)[:, :, None], col * .55, col); col = np.where(zi[:, :, None], di, col); t2 = t2 * (1 - zi)
    for y0 in (YP - .08, 5.28): tr = fr & (x < .075) & (np.abs(p[:, :, 1] - y0) < .16); col = np.where(tr[:, :, None], np.array([.45, .43, .38]), col); t2 = t2 * (1 - tr)
    ci = (p[:, :, 1] < 1.62) & ~esb; pu = (q - E) @ norm(Wr - E) > np.linalg.norm(Wr - E) - .42; an = np.where(ci, np.arctan2(p[:, :, 0], p[:, :, 2]) * 60, p[:, :, 2] * 45 + p[:, :, 1] * 30); el = (ci | pu) & ~zi; col = np.where(el[:, :, None], NE * 1.3 * (1 + .55 * np.sin(an))[:, :, None], col); t2 = t2 * (1 - el)
    bols = fr & (np.abs((x - 1.35) - (2.6 - p[:, :, 1]) * .35) < .035) & (p[:, :, 1] > 1.75) & (p[:, :, 1] < 3.0); base = np.where(bols, base * .3, base)
    # lo azul de arriba se puede teñir (partida con amigos): se guarda dividido por el azul de serie
    return np.where(t2[:, :, None] > .5, K * luz * base[:, :, None], col * (.35 + .65 * luz)), (t2 > .5) * 1.
def cuello(z):   # cuello grande vuelto, por fuera color oliva
    J = CJ['h']; q = M.fit(CUERPO['h'], 'outfit_male_casualsuit02'); c = comp(q['T'], len(q['P'])); T = q['T'][np.isin(c, [k for k in np.unique(c) if q['P'][q['T'][c == k].ravel(), 1].max() > 4])]; P = q['P'] + normales(q['P'], q['T']) * .13
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, k = np.unique(e, axis=0, return_counts=True); bo = np.unique(u[k == 1]); bo = bo[P[bo, 1] > 5.8]; Cn = P[bo].mean(0); an = np.arctan2(P[bo, 0] - Cn[0], P[bo, 2] - Cn[2]); o = np.argsort(an); an, B = an[o], P[bo][o]   # borde del escote
    borde = lambda a: np.array([np.interp((a + np.pi) % (2 * np.pi) - np.pi, np.r_[an - 2 * np.pi, an, an + 2 * np.pi], np.r_[B[:, k], B[:, k], B[:, k]]) for k in range(3)])
    A_, B_, C_ = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    def alto(x, z):   # altura de la chaqueta bajo un punto
        d = (B_[:, 0] - A_[:, 0]) * (C_[:, 2] - A_[:, 2]) - (C_[:, 0] - A_[:, 0]) * (B_[:, 2] - A_[:, 2]); d = np.where(np.abs(d) < 1e-9, 1e-9, d); b = ((x - A_[:, 0]) * (C_[:, 2] - A_[:, 2]) - (C_[:, 0] - A_[:, 0]) * (z - A_[:, 2])) / d; c = ((B_[:, 0] - A_[:, 0]) * (z - A_[:, 2]) - (x - A_[:, 0]) * (B_[:, 2] - A_[:, 2])) / d; k = (b >= 0) & (c >= 0) & (b + c <= 1); return (A_[k, 1] * (1 - b - c)[k] + B_[k, 1] * b[k] + C_[k, 1] * c[k]).max() if k.any() else -9
    th = np.radians(np.linspace(27, 333, 45)); rows = []
    for i, a in enumerate(th):
        f = (1 + np.cos(a)) / 2; pu = sst(f, .72, .97); b0 = borde(a); d = np.array([np.sin(a), 0, np.cos(a)]); al = .70 - .14 * f; b0 = b0 - d * .02; pie = b0 - np.array([0, .16, 0]) + d * .02
        ab = .06 + .30 * pu; top = b0 + d * (.12 + ab) + np.array([0, al, 0]); med = b0 * .5 + top * .5 + d * .02; lar = .46 + .36 * pu; tip = top + d * lar; y = alto(tip[0], tip[2]) + .09; tip[1] = np.clip(y, top[1] - 1.15 - .25 * pu, top[1] - .30); m1 = top + d * .11 + np.array([0, -.05, 0]); m2 = top * .5 + tip * .5 + d * .10 + np.array([0, .04, 0]); y = alto(m2[0], m2[2]) + .11; m2[1] = max(m2[1], min(y, top[1] - .1)); rows.append([pie, med, top - d * .05, top + np.array([0, .035, 0]), m1, m2, tip])
    V = np.array(rows); n, m = V.shape[:2]; I = np.arange(n * m).reshape(n, m); T = []
    for i in range(n - 1):
        for j in range(m - 1): a, b, c, d = I[i, j], I[i + 1, j], I[i, j + 1], I[i + 1, j + 1]; T += [(a, b, c), (b, d, c)]
    T = np.array(T); V = V.reshape(-1, 3); U = np.stack(np.meshgrid(np.linspace(0, 1, m), np.linspace(0, 1, n)), -1).reshape(-1, 2); N = normales(V, T); N = N * np.sign(N[I[n // 2, m - 2]] @ np.array([0, 0, -1.])); 
    if (np.cross(V[T[0, 1]] - V[T[0, 0]], V[T[0, 2]] - V[T[0, 0]]) @ N[T[0, 0]]) < 0: T = T[:, ::-1]
    W = np.zeros((len(V), 17)); W[:, 1] = .9; W[:, 14] = .1; gx, gy = np.meshgrid(np.linspace(0, 1, 64), np.linspace(1, 0, 256)); c = OL * 1.12 * (.8 + .3 * ruido(np.stack([gx * 9, gy * 40, gx * 0], -1)) + .1 * np.sin(gy * 700))[:, :, None]; c = c * np.where(gx < .4, .62, 1)[:, :, None]; b = (gx > .955) | (gy < .012) | (gy > .988); c = np.where(b[:, :, None], c * .55, c); c = np.where((np.abs(gx - .925) < .008)[:, :, None], c * .6, c); celda('cuello', srgb(c), tinte(0)); z.mas(V * .1, N, W, T, T, U, 0, 'cuello')

HOMBRE_T = {'nose/nose-hump-incr': .25}
def crea():
    T = []; tarea = T.append
    g = lambda *a: {k: v for d in a for k, v in d.items()}; lados = lambda k, v: {f'{k.split("/")[0]}/{s}-{k.split("/")[1]}': v for s in 'lr'}
    menos = lambda A, B: g(A, {k: -v for k, v in B.items()}); joven = {s: {f'macrodetails/caucasian-{SEX[s]}-young': 1} for s in SEX}
    tarea(lambda: cabeza('hA', 'h', 'skin_young_caucasian_male2.jpg', g({'nose/nose-hump-incr': .3, 'chin/chin-width-incr': .2, 'eyebrows/eyebrows-trans-down': .3}), 'eyebrow009'))
    tarea(lambda: cabeza('hB', 'h', 'skin_middleage_caucasian_male.jpg', g({'head/head-round': .5, 'head/head-fat-incr': .45, 'nose/nose-volume-incr': .4, 'nose/nose-hump-decr': .3, 'chin/chin-prominent-decr': .2}), 'eyebrow012', ojos='eyes_green.png', pinta=barba))
    tarea(lambda: cabeza('hC', 'h', 'skin_old_caucasian_male.jpg', menos({'macrodetails/caucasian-male-old': .85, 'head/head-age-incr': .6, 'nose/nose-scale-vert-incr': .3}, {'macrodetails/caucasian-male-young': .85}), 'eyebrow010'))
    tarea(lambda: cabeza('hD', 'h', 'skin_young_african_male.jpg', menos({'macrodetails/african-male-young': 1}, joven['h']), 'eyebrow011'))
    tarea(lambda: cabeza('mA', 'm', 'skin_young_caucasian_female.jpg', {'nose/nose-volume-decr': .3, 'cheek/l-cheek-bones-incr': .3, 'cheek/r-cheek-bones-incr': .3}, 'eyebrow001'))
    tarea(lambda: cabeza('mC', 'm', 'skin_old_caucasian_female.jpg', menos({'macrodetails/caucasian-female-old': .8, 'head/head-age-incr': .5}, {'macrodetails/caucasian-female-young': .8}), 'eyebrow004'))
    tarea(lambda: cabeza('mD', 'm', 'skin_young_african_female.jpg', menos({'macrodetails/african-female-young': 1}, joven['m']), 'eyebrow002'))
    PR = g({'head/head-square': .30, 'head/head-rectangular': .35, 'chin/chin-width-incr': .35, 'chin/chin-bones-incr': .35, 'chin/chin-prominent-incr': .25, 'chin/chin-cleft-incr': .3, 'nose/nose-hump-incr': .55, 'nose/nose-scale-vert-incr': .35, 'nose/nose-scale-depth-incr': .2, 'nose/nose-width2-incr': .25, 'eyebrows/eyebrows-trans-down': .75, 'eyebrows/eyebrows-angle-down': .45, 'eyebrows/eyebrows-trans-forward': .5, 'mouth/mouth-upperlip-volume-decr': .5, 'mouth/mouth-lowerlip-volume-decr': .3, 'mouth/mouth-angles-down': .25, 'head/head-age-incr': .35, 'neck/neck-scale-horiz-incr': .4, 'forehead/forehead-temple-decr': .2}, lados('cheek/cheek-bones-incr', .5), lados('cheek/cheek-inner-decr', .4), lados('eyes/eye-scale-decr', .3), lados('eyes/eye-height2-decr', .35), lados('eyes/eye-bag-incr', .35))
    tarea(lambda: cabeza('hP', 'h', 'skin_middleage_caucasian_male.jpg', PR, 'eyebrow012', 640, 1109, mat=2, cerca=3600, lejos=300, pinta=rostro))
    for s in 'hm': tarea(lambda s=s: pielcelda(s, f'skin_young_caucasian_{SEX[s]}.jpg'))
    # tops
    E1 = 'outfit_male_elegantsuit01'
    brz = lambda c: (np.abs(c[:, 0]) > 1.45) & (c[:, 1] > 1.2); esc = lambda c: (c[:, 1] > 4.6) | brz(c); C2, C5, C3 = 'outfit_male_casualsuit02', 'outfit_male_casualsuit05', 'outfit_male_casualsuit03'
    def tops(s):
        f = 'outfit_male_casualsuit04' if s == 'h' else 'outfit_female_casualsuit01'; z = Malla('camiseta_' + s, s, 0, 950, 200); q = ropa(z, s, f, arriba, TO, 'camiseta_' + s, f + '_solid.jpg', 330, 330, plano=1, k=1.3, infla=.02); piel(z, s, q['dele'], esc)
        z = Malla('jersey_' + s, s, 0, 1000, 200); q = ropa(z, s, C2, arriba, TO, 'jersey', C2 + '_solid.jpg', 330, 330, plano=1, k=1.6, infla=.03); piel(z, s, q['dele'], esc)
        f = C3 if s == 'h' else 'outfit_female_elegantsuit01'; z = Malla('camisa_' + s, s, 0, 1050, 220); q = ropa(z, s, f, arriba, TO, 'camisa_' + s, f + '_dye.jpg', 330, 330, gam=.55, k=.7, nm=f + '_normal.jpg', infla=.07); piel(z, s, q['dele'], esc)
        z = Malla('cazadora_' + s, s, 0, 1500, 260); q = ropa(z, s, C5, lambda p, n: n in (468, 3200), TO, 'cazadora', C5 + '_dye.jpg', 360, 360, gam=.7, nm=C5 + '_normal.jpg', k=.7, infla=.03, filtro=None); q = ropa(z, s, C5, lambda p, n: n == 616, IN, 'cazadora_in', C5 + '_solid.jpg', 200, 200, plano=1, k=.5); piel(z, s, q['dele'], lambda c: esc(c))
        # chaleco reflectante: el tronco del jersey, por fuera y sin mangas
        z = Malla('chaleco_' + s, s, 0, 420, 120); ropa(z, s, C2, arriba, VE, 'chaleco', C2 + '_solid.jpg', 200, 200, plano=1, k=.6, infla=.24, filtro='tronco', pinta=reflectante)
        z = Malla('chalina_' + s, s, 0, 420, 120); ropa(z, s, C3 if s == 'h' else 'outfit_female_elegantsuit01', arriba, VE, 'chalina_' + s, (C3 if s == 'h' else 'outfit_female_elegantsuit01') + '_solid.jpg', 200, 200, plano=1, k=.6, infla=.22, filtro='pico')
    for s in 'hm': tarea(lambda s=s: tops(s))
    def otra1():
        z = Malla('traje_h', 'h', 0, 1700, 260); q = ropa(z, 'h', E1, lambda p, n: n > 9000, TO, 'traje_h', E1 + '.jpg', 400, 400, gam=.8, k=.6, fijo=lambda a, p, m: ((lin(a).max(2) > .10) & (p[:, :, 2] > -.6)) * 1.); piel(z, 'h', q['dele'], esc)
    tarea(otra1)
    def otra2():
        F2 = 'outfit_toigo_female_double-breasted_suit'; z = Malla('traje_m', 'm', 0, 1500, 260); q = ropa(z, 'm', F2, lambda p, n: p[:, 1].min() > -1 and n not in (120,), TO, 'traje_m', F2 + '.jpg', 330, 330, gam=.8, k=.8, nm=F2 + '_normal.jpg', fijo=lambda a, p, m: (lin(a).max(2) > .16) * 1.); piel(z, 'm', q['dele'], esc)
    tarea(otra2)
    def otra3():
        VC = 'outfit_wdg_mycenaean_tunic'; z = Malla('vestido_m', 'm', 0, 1100, 260); q = ropa(z, 'm', VC, TODO, TO, 'vestido_m', VC + '_solid.jpg', 330, 330, plano=1, k=1.2, infla=.02); print('bajo vestido', q['P'][:, 1].min()); piel(z, 'm', q['dele'], lambda c: (c[:, 1] > 2.5) & esc(c))
    tarea(otra3)
    # abajo
    def otra4():
        for s in 'hm':
            f = 'outfit_male_casualsuit06' if s == 'h' else 'outfit_female_casualsuit01'; z = Malla('vaqueros_' + s, s, 0, 620, 170); ropa(z, s, f, abajo, LE, 'vaqueros_' + s, f + '_dye.jpg', 380, 380, gam=.85, nm=f + '_normal.jpg', k=.5); piel(z, s, [], tob, SH, infla=-.03, cel='bota')
    tarea(otra4)
    def otra5():
        z = Malla('pantalon_h', 'h', 0, 620, 170); ropa(z, 'h', E1, lambda p, n: n == 2626, LE, 'pantalon_h', E1 + '_dye.jpg', 260, 260, gam=.3, k=1.4); piel(z, 'h', [], tob, SH, infla=-.03, cel='bota')
    tarea(otra5)
    def otra6():
        f = 'outfit_female_elegantsuit01'; z = Malla('falda_m', 'm', 0, 760, 190); q = ropa(z, 'm', f, lambda p, n: n == 728, LE, 'falda_m', f + '_solid.jpg', 220, 160, plano=1, k=.8)
        for n, y0, y1, a, b in (('piernas_m', -1.3, -7.4, 560, 170), ('muslos_m', -1.3, -4.7, 400, 130)): z = Malla(n, 'm', 0, a, b); piel(z, 'm', [], lambda c: (c[:, 1] < y0) & (c[:, 1] > y1), TI)
    tarea(otra6)
    # calzado
    def otra7():
        for s in 'hm':
            for n, f in (('zapato', 'shoes_shoes04'), ('deportiva', 'shoes_shoes05')): z = Malla(n + '_' + s, s, 0, 360, 90); ropa(z, s, f, lambda p, n: n > 1000, SH, n, 'outfit_' + f[6:] + '.jpg', 200, 200, gam=.55 if n == 'zapato' else .38, k=.3)
    tarea(otra7)
    def otra8():
        z = Malla('bota_m', 'm', 0, 520, 130); ropa(z, 'm', 'shoes_shoes04', lambda p, n: n > 1000, SH, 'zapato', 'outfit_shoes04.jpg', 200, 200, gam=.55, k=.3); piel(z, 'm', [], lambda c: (c[:, 1] < -4.1) & (c[:, 1] > -7.6), SH, infla=.10, cel='bota')
    tarea(otra8)
    def otra9():
        gx, gy = np.meshgrid(np.linspace(0, 1, 340), np.linspace(0, 1, 512)); celda('bota', srgb(np.repeat((K * (.7 + .6 * ruido(np.stack([gx * 30, gy * 9, gx], -1))))[:, :, None], 3, 2))[::4, ::4], tinte(1))
    tarea(otra9)
    # pelo
    def otra10():
        for n, s, f, w, c, e in (('corto1', 'h', 'short02', 230, 950, 150), ('corto2', 'h', 'short04', 230, 800, 150), ('corto3', 'h', 'culturalibre_hair_02', 200, 800, 160), ('rizado', 'h', 'afro01', 200, 900, 180), ('largo', 'm', 'long01', 256, 1300, 200), ('coleta', 'm', 'ponytail01', 230, 1300, 180), ('melena', 'm', 'toigo_blunt_bob', 230, 900, 180), ('rizado', 'm', 'afro01', 200, 900, 180)):
            q = M.fit(CUERPO[s], 'hair_' + f); a = abre('hair_' + f + '.png', 'RGBA'); r = deriva(q['U'], q['TU']); a = recorta(a, *r, w, w); l = lin(a[:, :, :3]) @ np.array([.3, .59, .11]); m = a[:, :, 3] > .5; l = (l / np.median(l[m])) ** .75; l = np.clip(l, .12, 2.3)
            if not any(x[0] == n for x in CELDAS): b = dilata(np.repeat(l[:, :, None] * K, 3, 2), m, 14); celda(n, srgb(b), a[:, :, 3])
            z = Malla(n + '_' + s, s, 1, c, e, 1); W = np.zeros((len(q['P']), 17)); wt = juegoW(q['W']); N = normales(q['P'], q['T']); o = q['P'] - np.array([0, CJ[s]['head'][1] + .5, .3]); N = np.where(((N * o).sum(1) < 0)[:, None], -N, N); N = norm(N + norm(o) * .9); z.mas((q['P'] + norm(o) * .045) * .1, N, wt, q['T'], q['TU'], re(q['U'], r), HA, n)
    tarea(otra10)
    # chaqueta del protagonista
    def otra11():
        z = Malla('chaqueta', 'h', 2, 2600, 300); q = ropa(z, 'h', C2, arriba, TO, 'chaqueta', C2 + '_solid.jpg', 1024, 1024, plano=1, k=2.3, infla=.13, pinta=chaqueta); cuello(z); piel(z, 'h', q['dele'], brz); celda('negro', srgb(np.full((32, 32, 3), NE)), tinte(0)); piel(z, 'h', [], lambda c: (c[:, 1] > 5.75) & (np.abs(c[:, 0]) < 1.1), 0, infla=.07, cel='negro')
    tarea(otra11)
    return T
def barba(a, ti, pos, mk, P):
    p = pos[:, :, :3]; b = CJ['h']['oris01']; A = np.degrees(np.abs(np.arctan2(p[..., 0], p[..., 2] - .42))); lb = np.interp(A, [0, 16, 26, 45, 70, 85, 100], [b[1] + .34, b[1] + .26, b[1] + .02, b[1] + .05, b[1] + .7, b[1] + .9, b[1] - .3]); r = a[:, :, 0] / np.maximum(a[:, :, 1], .01); B = sst(lb - p[:, :, 1] + (ruido(p * 7) - .5) * .12, -.03, .1) * sst(p[:, :, 1], b[1] - 1.15, b[1] - .85) * (1 - sst(r, 1.35, 1.6) * (np.hypot(p[:, :, 0], (p[:, :, 1] - b[1]) * 1.3) < .42)); f = ruido(p * np.array([40, 14, 40])); a = a * (1 - B[:, :, None] * .9) + (np.array([.022, .015, .011]) * (.5 + 1.4 * f)[:, :, None]) * B[:, :, None] * .9; return a, ti, P + normales(P, FT) * (sst(np.interp(np.degrees(np.abs(np.arctan2(P[:, 0], P[:, 2] - .42))), [0, 16, 26, 45, 70, 85, 100], [b[1] + .3, b[1] + .2, b[1] - .05, b[1], b[1] + .6, b[1] + .8, b[1] - .4]) - P[:, 1], 0, .2) * sst(P[:, 1], b[1] - 1.2, b[1] - .8) * (WCAB > .9) * .05)[:, None]
def reflectante(l, ti, pos, mk): y = pos[:, :, 1]; b = ((np.abs(y - 2.75) < .27) | (np.abs(y - 3.95) < .27)); s = np.array([.62, .64, .66]); return np.where(b[:, :, None], s, l), ti * (1 - b)

# ---------- salida ----------
def atlas(cs, W):
    cs = sorted(cs, key=lambda c: -c[1].shape[0]); x = y = hf = 0; R = {}; pon = []
    for n, im in cs:
        h, w = im.shape[:2]
        if x + w + 4 > W: x = 0; y += hf + 4; hf = 0
        pon.append((im, x + 2, y + 2)); R[n] = (x + 2, y + 2, w, h); x += w + 4; hf = max(hf, h)
    H = int(np.ceil((y + hf + 4) / 64) * 64); A = np.zeros((H, W, 4)); A[:, :, :3] = .5; A[:, :, 3] = .35
    for im, x, y in pon: h, w = im.shape[:2]; A[y - 2:y + h + 2, x - 2:x + w + 2] = np.pad(im, ((2, 2), (2, 2), (0, 0)), 'edge')
    return A, {k: (x / W, 1 - (y + h) / H, w / W, h / H) for k, (x, y, w, h) in R.items()}
TAREAS = crea()
def hace(i):
    import traceback, time; CELDAS.clear(); PIEZAS.clear(); t = time.time()
    try: TAREAS[i]()
    except Exception: print('FALLO', i, traceback.format_exc()[-700:])
    print(i, [z.d['n'] for z in PIEZAS], round(time.time() - t, 1), 's', flush=True); return CELDAS[:], PIEZAS[:]
if __name__ == '__main__':
    import multiprocessing as mp; M.target(M.P0.copy(), 'macrodetails/caucasian-male-young')
    with mp.get_context('fork').Pool(min(4, os.cpu_count())) as pool: res = pool.map(hace, range(len(TAREAS)), 1)
    for c, z in res: PIEZAS.extend(z); CELDAS.extend(q for q in c if not any(q[0] == k[0] for k in CELDAS))
    A = [atlas([c for c in CELDAS if c[0] in {k for z in PIEZAS if (z.d['mat'] == 2) == e for k, _ in z.u}], W) for e, W in ((False, 2048), (True, 1728))]; tmp = os.environ.get('TMPSAL', '/tmp'); esq = {}
    for s in SEX: su = min((p[:, 1].min() * 10 for z in PIEZAS if z.d['s'] == s and 'zapato' in z.d['n'] for p in z.p)); esq[s], _ = esqueleto(CUERPO[s], su)
    tex = []
    for i, (a, R) in enumerate(A):
        im = Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('u1'), 'RGBA'); print('atlas', i, im.size); b = io.BytesIO(); im.save(b, 'WEBP', quality=84, method=6, alpha_quality=90, exact=True); tex.append(base64.b64encode(b.getvalue()).decode()); im.save(f'{tmp}/atlas{i}.png'); print('  webp', len(b.getvalue()))
    out = []
    for z in PIEZAS:
        R = A[1 if z.d['mat'] == 2 else 0][1]; U = np.concatenate([u * np.array(R[c][2:]) + np.array(R[c][:2]) for c, u in z.u]); W = np.concatenate(z.w); o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True)
        out.append({**z.d, 'p': np.concatenate(z.p).round(5).ravel().tolist(), 'nn': np.concatenate(z.nn).round(3).ravel().tolist(), 'u': U.round(5).ravel().tolist(), 'j': o.ravel().tolist(), 'w': w.round(4).ravel().tolist(), 't': np.concatenate(z.t).astype(int).tolist(), 'i': np.concatenate(z.i).ravel().tolist()})
    json.dump(dict(esq=esq, tex=tex, piezas=out, K=K), open(tmp + '/gente_crudo.json', 'w')); print({z.d['n']: sum(len(i) for i in z.i) for z in PIEZAS}); print(json.dumps({k: {a: b for a, b in v.items() if a != 'bi'} for k, v in esq.items()}))
