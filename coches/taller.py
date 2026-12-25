"""Taller: ayudas de modelado para los coches (Blender como módulo de Python).

Coordenadas del juego: x = izquierda, y = arriba, z = hacia delante, en metros.
Blender: X = x, Y = -z, Z = y.
"""
import math
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

PI = math.pi
MATS = {}   # nombre -> material de Blender
OBJS = []   # [objeto, grupo] piezas terminadas del coche
REF = {}    # nombre de objeto -> superficie lisa de la que hereda las normales


def B(p):
    return Vector((p[0], -p[2], p[1]))


def Gm(v):
    return (v[0], v[2], -v[1])


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear(); OBJS.clear(); REF.clear()


def mat(name, color=(.8, .8, .8), rough=.4, metal=0., emit=0., alpha=1., coat=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Alpha'].default_value = alpha; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .03
    if emit:
        b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = emit
    MATS[name] = m
    return m


def new(name, verts, faces, material=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([B(v) for v in verts], [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if material:
        me.materials.append(MATS[material])
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o


def fixn(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o


def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); old = o.data; o.modifiers.clear(); o.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)
    return o


def drop(o):
    bpy.data.objects.remove(o, do_unlink=True)


def copy(o, name=None):
    c = o.copy(); c.data = o.data.copy(); c.name = name or o.name + 'c'; bpy.context.scene.collection.objects.link(c); return c


def join(name, objs):
    vs, fs, ms, mats, sm = [], [], [], [], []
    for o in objs:
        n = len(vs); mw = o.matrix_world; vs += [mw @ v.co for v in o.data.vertices]; idx = []
        for m in o.data.materials:
            if m not in mats:
                mats.append(m)
            idx.append(mats.index(m))
        for p in o.data.polygons:
            fs.append([n + i for i in p.vertices]); ms.append(idx[p.material_index] if idx else 0); sm.append(p.use_smooth)
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs)
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', ms); me.polygons.foreach_set('use_smooth', sm); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for q in objs:
        drop(q)
    return o


# ---------- superficies ----------
def cage(name, lines, material, level=4, crease=None, screase=None, cap=True, fit=6):
    """lines[k][i] = (x, y, z): k de arriba-centro a abajo-centro, i de morro a cola. La primera y la última línea van en x = 0."""
    K, N = len(lines), len(lines[0]); assert all(len(l) == N for l in lines), [len(l) for l in lines]
    R = 2 * K - 2; vs = []
    for i in range(N):
        vs += [lines[k][i] for k in range(K)] + [(-lines[k][i][0], lines[k][i][1], lines[k][i][2]) for k in range(K - 2, 0, -1)]
    fs = [[i * R + a, i * R + (a + 1) % R, (i + 1) * R + (a + 1) % R, (i + 1) * R + a] for i in range(N - 1) for a in range(R)]
    if cap:
        for i in (0, N - 1):
            ring = [i * R + a for a in range(R)]; a, b = 0, R - 1   # tira de cuadriláteros de lado a lado
            L = [ring[a] for a in range(K)]; Rr = [ring[0]] + [ring[R - a] for a in range(1, K - 1)] + [ring[K - 1]]
            half = K // 2
            for S in (L, Rr):
                for j in range(half - 1):
                    fs.append([S[j], S[j + 1], S[K - 2 - j], S[K - 1 - j]])
                if K % 2:
                    fs.append([S[half - 1], S[half], S[half + 1]])
    o = fixn(new(name, vs, fs, material))
    cr = o.data.attributes.new('crease_edge', 'FLOAT', 'EDGE'); ev = {tuple(sorted(e.vertices)): e.index for e in o.data.edges}

    def setc(a, b, w):
        i = ev.get(tuple(sorted((a, b))))
        if i is not None:
            cr.data[i].value = max(cr.data[i].value, w)
    mir = lambda k: [k] if k in (0, K - 1) else [k, R - k]
    for k, w in (crease or {}).items():
        for kk in mir(k):
            for i in range(N - 1):
                ww = w(i) if callable(w) else w
                setc(i * R + kk, (i + 1) * R + kk, ww)
    for i, w in (screase or {}).items():
        for a in range(R):
            k = a if a < K else R - a; ww = w(k) if callable(w) else w; setc((i % N) * R + a, (i % N) * R + (a + 1) % R, ww)
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 2; m.boundary_smooth = 'PRESERVE_CORNERS'
    want = np.array([v.co for v in o.data.vertices]); cur = want.copy()   # se corrige la jaula para que la superficie pase por los puntos dados
    for _ in range(fit):
        dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).data; got = np.array([e.vertices[i].co for i in range(len(want))]); cur += (want - got) * .8; o.data.vertices.foreach_set('co', cur.ravel()); o.data.update()
    m.levels = m.render_levels = level
    apply(o); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); return o


def bez(pts, n=8, closed=False):
    """Curva suave por los puntos; un punto con cuarto valor 'c' hace esquina. Funciona en 2D y 3D."""
    P = [np.array([v for v in p if not isinstance(v, str)], float) for p in pts]; C = [isinstance(p[-1], str) for p in pts]; N = len(P); out = []
    rng = range(N if closed else N - 1)
    for i in rng:
        a, b = P[i], P[(i + 1) % N]; p0 = P[i - 1] if (closed or i > 0) else a; p3 = P[(i + 2) % N] if (closed or i < N - 2) else b
        l = np.linalg.norm(b - a); ta = np.zeros_like(a) + (b - a) if C[i] or (not closed and i == 0) else (b - p0) / (np.linalg.norm(b - a) + np.linalg.norm(a - p0) + 1e-9) * l
        tb = (b - a) if C[(i + 1) % N] or (not closed and i == N - 2) else (p3 - a) / (np.linalg.norm(p3 - b) + np.linalg.norm(b - a) + 1e-9) * l
        m = 1 if C[i] and C[(i + 1) % N] else n
        for j in range(m):
            t = j / m; h = (2 * t**3 - 3 * t**2 + 1, t**3 - 2 * t**2 + t, -2 * t**3 + 3 * t**2, t**3 - t**2); out.append(tuple(h[0] * a + h[1] * ta + h[2] * b + h[3] * tb))
    if not closed:
        out.append(tuple(P[-1]))
    return out


def rnd(poly, r, n=4):
    """Redondea las esquinas de un polígono 2D."""
    out = []; N = len(poly)
    for i in range(N):
        p0, p, p1 = (np.array(poly[(i + d) % N], float) for d in (-1, 0, 1)); u, v = p0 - p, p1 - p; lu, lv = np.linalg.norm(u), np.linalg.norm(v); k = min(r, lu * .45, lv * .45); a, b = p + u / lu * k, p + v / lv * k
        for j in range(n + 1):
            t = j / n; out.append(tuple((1 - t)**2 * a + 2 * t * (1 - t) * p + t * t * b))
    return out


def lift(q, pr, d):
    """Punto 2D de una vista + profundidad -> 3D. 'side': (z, y); 'top': (x, z); 'front': (x, y)."""
    return {'side': (d, q[1], q[0]), 'top': (q[0], d, q[1]), 'front': (q[0], q[1], d)}[pr]


def prism(poly, pr, a, b, material=None, name='corte', sym=True, taper=1.):
    N = len(poly); c = np.mean(poly, axis=0); t2 = [tuple(c + (np.array(p) - c) * taper) for p in poly]
    vs = [lift(p, pr, a) for p in poly] + [lift(p, pr, b) for p in t2]; fs = [list(range(N)), [N + N - 1 - i for i in range(N)]] + [[i, (i + 1) % N, N + (i + 1) % N, N + i] for i in range(N)]
    o = fixn(new(name, vs, fs, material, False))
    return mirror(o) if sym else o


def mirror(o):
    c = copy(o)
    for v in c.data.vertices:
        v.co.x = -v.co.x
    c.data.flip_normals(); return join(o.name, [o, c])


def vol(o):
    bm = bmesh.new(); bm.from_mesh(o.data); v = bm.calc_volume(signed=True); e = sum(1 for x in bm.edges if not x.is_manifold); bm.free(); return v, e


def boolean(o, cutter, op='DIFFERENCE', keep=False, selfx=False):
    n = len(o.data.polygons); v0, e0 = vol(o); vc, ec = vol(cutter); orig = o.data.copy(); m = o.modifiers.new('b', 'BOOLEAN'); m.object = cutter; m.operation = op; m.solver = 'EXACT'; m.material_mode = 'TRANSFER'; m.use_self = selfx; apply(o)
    if not len(o.data.polygons):   # caras casi coincidentes: otra vez con el método lento y, si no, moviendo el cortador una décima
        assert not (selfx and cutter.get('movido')), f'corte vacío en {o.name} con {cutter.name} ({n} caras antes)'
        o.data = orig
        if selfx:
            cutter['movido'] = 1; cutter.data.transform(Matrix.Translation((.00013, .00017, .00011)))
        return boolean(o, cutter, op, keep, not selfx or bool(cutter.get('movido')) and selfx)
    if op == 'DIFFERENCE':
        v1, e1 = vol(o)
        if not v0 * .5 < v1 <= v0 * 1.001 or v0 - v1 > abs(vc) * 1.02 + 1e-6 or ec:
            if not selfx:   # el cortador se cruza consigo mismo: se repite con el método lento
                o.data = orig; return boolean(o, cutter, op, keep, True)
            print(f'OJO corte {cutter.name} en {o.name}: volumen {v0:.4f} -> {v1:.4f}; cortador {vc:.4f} con {ec} bordes abiertos; abiertos en la pieza {e0} -> {e1}')
        if abs(v1 - v0) < 1e-7:
            print(f'OJO corte {cutter.name} en {o.name}: no quita nada')
    if op == 'INTERSECT' and not selfx and vol(o)[0] > min(v0, abs(vc)) * .97:   # trozo sospechosamente entero: se comprueba con el método lento
        o.data = orig; return boolean(o, cutter, op, keep, True)
    if not keep:
        drop(cutter)
    return o


def take(o, cutter, name, material=None, keep=True):
    """Trozo de la pieza dentro del cortador (faro, luna, tapa); el original queda igual."""
    c = copy(o, name); REF[c.name] = REF.get(o.name); boolean(c, cutter, 'INTERSECT', keep)
    if material:
        c.data.materials.clear(); c.data.materials.append(MATS[material]); c.data.polygons.foreach_set('material_index', [0] * len(c.data.polygons))
    return c


def bvh(o):
    bm = bmesh.new(); bm.from_mesh(o.data); t = BVHTree.FromBMesh(bm); bm.free(); return t


DIR = {'side': ((3, 0, 0), (-1, 0, 0)), 'top': ((0, 3, 0), (0, -1, 0)), 'front': ((0, 0, 4), (0, 0, -1)), 'back': ((0, 0, -4), (0, 0, 1))}


def onto(tree, q, pr):
    """Proyecta un punto 2D de una vista sobre la superficie: punto y normal."""
    o, d = DIR[pr]; b = lift(q, 'front' if pr == 'back' else pr, 0); s = [b[i] + o[i] for i in range(3)]
    r = tree.ray_cast(B(s), B(d))
    if r[0] is None:
        r = tree.find_nearest(B([b[i] + o[i] * .3 for i in range(3)]))
    return r[0], r[1]


def dense(poly, step=.03, closed=False):
    P = [np.array(p, float) for p in poly]; out = []
    for i in range(len(P) if closed else len(P) - 1):
        a, b = P[i], P[(i + 1) % len(P)]; n = max(1, int(np.ceil(np.linalg.norm(b - a) / step)))
        out += [tuple(a + (b - a) * j / n) for j in range(n)]
    if not closed:
        out.append(tuple(P[-1]))
    return out


def ribbon(tree, poly, pr, w=.007, up=.01, dn=.012, closed=False, material=None, name='junta', step=.03, sym=True, wend=None):
    """Cinta de sección rectangular que sigue la superficie: para juntas (restando) o molduras (sumando)."""
    q = dense(poly, step, closed); pts = [onto(tree, p, pr) for p in q]; N = len(pts); vs = []
    for i in range(N):
        p, n = pts[i]; a = pts[(i - 1) % N][0] if closed or i else p; b = pts[(i + 1) % N][0] if closed or i < N - 1 else p; t = (b - a).normalized(); s = t.cross(n).normalized(); k = w / 2
        if wend is not None:
            f = i / (N - 1); k = (w + (wend - w) * f) / 2 if not callable(wend) else wend(f) / 2
        for v in (p + n * up + s * k, p + n * up - s * k, p - n * dn - s * k, p - n * dn + s * k):
            vs.append(Gm(v))
    fs = [[i * 4 + j, i * 4 + (j + 1) % 4, ((i + 1) % N) * 4 + (j + 1) % 4, ((i + 1) % N) * 4 + j] for i in range(N if closed else N - 1) for j in range(4)]
    if not closed:
        fs += [[0, 1, 2, 3], [(N - 1) * 4 + j for j in (3, 2, 1, 0)]]
    o = fixn(new(name, vs, fs, material, False)); return mirror(o) if sym else o


def patch(tree, poly, pr, up, material, name='lamina', step=.03, sym=True, thick=0.):
    """Lámina pegada a la superficie con el contorno dado."""
    bm = bmesh.new(); vs = [bm.verts.new((p[0], p[1], 0)) for p in dense(poly, step, True)]; es = [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    bmesh.ops.triangle_fill(bm, edges=es, use_beauty=True); lo = np.min(poly, axis=0); hi = np.max(poly, axis=0)
    for ax in (0, 1):
        n = int((hi[ax] - lo[ax]) / step)
        for j in range(1, n + 1):
            c = [0, 0, 0]; c[ax] = lo[ax] + (hi[ax] - lo[ax]) * j / (n + 1); d = [0, 0, 0]; d[ax] = 1
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=c, plane_no=d, dist=1e-5)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for v in bm.verts:
        p, n = onto(tree, (v.co.x, v.co.y), pr); v.co = p + n * up
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(MATS[material]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    fixn(o); s = sum(p.area * p.normal.dot(B(DIR['front' if pr == 'front' else pr][0]).normalized()) for p in me.polygons)
    if s < 0:
        me.flip_normals()
    if thick:
        m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = thick; m.offset = -1; apply(o)
    return mirror(o) if sym else o


# ---------- piezas sueltas ----------
def box(c, s, material, rot=(0, 0, 0), bev=0., sym=False, name='caja', seg=2):
    sx, sy, sz = (v / 2 for v in s); vs = [(x, y, z) for x in (-sx, sx) for y in (-sy, sy) for z in (-sz, sz)]; fs = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    o = fixn(new(name, vs, fs, material, bev > 0))
    if bev:
        m = o.modifiers.new('v', 'BEVEL'); m.width = bev; m.segments = seg; m.limit_method = 'NONE'; apply(o)
    return place(o, c, rot, sym)


def place(o, c, rot=(0, 0, 0), sym=False):
    """Giro (en ejes del juego: x cabeceo, y guiñada, z alabeo) y traslado."""
    M = Matrix.Rotation(rot[1], 4, 'Z') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(-rot[2], 4, 'Y'); M.translation = B(c); o.data.transform(M); return mirror(o) if sym else o


def lathe(prof, material, n=48, axis='x', name='torno', closed=False, a0=0., a1=2 * PI):
    """Revolución de un perfil [(eje, radio)] alrededor de un eje."""
    full = abs(a1 - a0 - 2 * PI) < 1e-6; m = n if full else n + 1; vs, fs = [], []; L = len(prof)
    for i in range(m):
        a = a0 + (a1 - a0) * i / n; c, s = math.cos(a), math.sin(a)
        for d, r in prof:
            vs.append({'x': (d, r * c, r * s), 'y': (r * c, d, r * s), 'z': (r * c, r * s, d)}[axis])
    for i in range(n):
        j = (i + 1) % m
        for k in range(L if closed else L - 1):
            k2 = (k + 1) % L; fs.append([i * L + k, i * L + k2, j * L + k2, j * L + k])
    o = new(name, vs, fs, material)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o


def tube(pts, r, material, n=8, closed=False, name='tubo', cap=True):
    """Tubo por una línea 3D; r puede ser función de 0..1."""
    P = [Vector(p) for p in pts]; N = len(P); vs, fs = [], []; up = Vector((0, 1, 0)); last = None
    for i in range(N):
        a = P[(i - 1) % N] if closed or i else P[i]; b = P[(i + 1) % N] if closed or i < N - 1 else P[i]; t = (b - a).normalized(); u = (last - t * last.dot(t)) if last else (up - t * up.dot(t))
        if u.length < 1e-4:
            u = Vector((1, 0, 0)) - t * t.x
        u.normalize(); last = u; w = t.cross(u); rr = r(i / max(1, N - 1)) if callable(r) else r
        for k in range(n):
            q = 2 * PI * k / n; vs.append(tuple(P[i] + u * math.cos(q) * rr + w * math.sin(q) * rr))
    for i in range(N if closed else N - 1):
        j = (i + 1) % N
        for k in range(n):
            fs.append([i * n + k, i * n + (k + 1) % n, j * n + (k + 1) % n, j * n + k])
    if cap and not closed:
        fs += [list(range(n)), [(N - 1) * n + k for k in range(n)]]
    return fixn(new(name, vs, fs, material))


def add(o, group='caja', ref=None):
    """Da por terminada una pieza y la mete en un grupo del coche."""
    if ref is not None:
        REF[o.name] = ref
    OBJS.append((o, group)); return o


def pch(xs, ys, x):
    """Interpolación cúbica monótona (sin rebotes)."""
    xs, ys = np.array(xs, float), np.array(ys, float); o = np.argsort(xs); xs, ys = xs[o], ys[o]
    if len(xs) == 1:
        return float(ys[0])
    h = np.diff(xs); d = np.diff(ys) / h; m = np.zeros(len(xs)); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(xs) - 1):
        if d[i - 1] * d[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    x = min(max(x, xs[0]), xs[-1]); i = min(int(np.searchsorted(xs, x, 'right')) - 1, len(h) - 1); t = (x - xs[i]) / h[i]
    return float((2 * t**3 - 3 * t**2 + 1) * ys[i] + (t**3 - 2 * t**2 + t) * h[i] * m[i] + (-2 * t**3 + 3 * t**2) * ys[i + 1] + (t**3 - t**2) * h[i] * m[i + 1])


def loft(S, L):
    """Líneas a lo largo del coche. L[k] = [(s, x, y[, z])]: nudos por estación nominal s; si no se da z, z = s."""
    out = []
    for kn in L:
        s = [q[0] for q in kn]; dz = [(q[3] - q[0]) if len(q) > 3 else 0 for q in kn]
        out.append([(pch(s, [q[1] for q in kn], v), pch(s, [q[2] for q in kn], v), v + pch(s, dz, v)) for v in S])
    return out


def skin(o, cutter, name, material=None, up=0., keep=False):
    """Solo la piel exterior de o dentro del cortador (lunas, tapas de faro, molduras)."""
    c = copy(o, name); mm = c.data.materials[0].name; boolean(c, cutter, 'INTERSECT', keep); bm = bmesh.new(); bm.from_mesh(c.data); ok = {i for i, m in enumerate(c.data.materials) if m and m.name == mm}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index not in ok], context='FACES'); bm.normal_update()
    if up:
        for v in bm.verts:
            v.co += v.normal * up
    bm.to_mesh(c.data); bm.free()
    if material:
        c.data.materials.clear(); c.data.materials.append(MATS[material]); c.data.polygons.foreach_set('material_index', [0] * len(c.data.polygons))
    assert len(c.data.polygons), name + ' vacía'
    return c


def filo(o, grados=24):
    """Aristas vivas donde el pliegue pasa de ese ángulo."""
    o.data.set_sharp_from_angle(angle=math.radians(grados)); return o


def shrink(o, d, name='dentro'):
    c = copy(o, name); n = [v.normal.copy() for v in c.data.vertices]
    for v, k in zip(c.data.vertices, n):
        v.co -= k * d
    return c


def swell(poly, d):
    """Ensancha (o encoge) un contorno 2D."""
    from shapely.geometry import Polygon
    return [tuple(p) for p in list(Polygon(poly).buffer(d, join_style=2).exterior.coords)[:-1]]


def hull(pts, material=None, name='cuña', sym=True, bev=0.):
    """Cuerpo convexo que envuelve los puntos."""
    bm = bmesh.new()
    for p in pts:
        bm.verts.new(B(p))
    r = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=list({v for v in r['geom_interior'] + r['geom_unused'] if isinstance(v, bmesh.types.BMVert)}), context='VERTS'); bmesh.ops.dissolve_limit(bm, angle_limit=.01, verts=bm.verts, edges=bm.edges)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if material:
        me.materials.append(MATS[material])
    if bev:
        m = o.modifiers.new('v', 'BEVEL'); m.width = bev; m.segments = 2; m.limit_method = 'ANGLE'; apply(o)
    return mirror(o) if sym else o


def pocket(o, lisa, poly, pr, a, b, depth, material='negro', name='hueco', sym=True):
    """Rebaje de fondo paralelo a la superficie. Devuelve la tapa (piel original dentro del contorno)."""
    c = prism(poly, pr, a, b, material, name, sym); cover = skin(lisa, c, name + '_tapa', None, keep=True); s = shrink(lisa, depth); s.data.materials.clear(); s.data.materials.append(MATS[material]); s.data.polygons.foreach_set('material_index', [0] * len(s.data.polygons))
    boolean(c, s); boolean(o, c); return cover


def mesh_grid(poly, pr, d, step, r, material='rejilla', skew=.5, sym=True):
    """Rejilla de rombos o hexágonos simplificada: barritas cruzadas recortadas al contorno."""
    lo = np.min(poly, axis=0); hi = np.max(poly, axis=0); P = []; w, h = hi - lo; n = int((w + h * skew * 2) / step) + 1
    from shapely.geometry import Polygon, LineString
    pg = Polygon(poly)
    for sg in (-1, 1):
        for i in range(-1, n + 1):
            x0 = lo[0] - h * skew + i * step; a, b = (x0, lo[1]), (x0 + h * skew * 2 * (1 if sg > 0 else 0) if sg > 0 else x0, hi[1])
            a, b = ((x0, lo[1]), (x0 + h * skew, hi[1])) if sg > 0 else ((x0 + h * skew, lo[1]), (x0, hi[1])); g = pg.intersection(LineString([a, b]))
            for q in getattr(g, 'geoms', [g]):
                c = list(q.coords) if not q.is_empty else []
                if len(c) == 2 and math.dist(*c) > step * .4:
                    P.append(tube([lift(c[0], pr, d(c[0]) if callable(d) else d), lift(c[1], pr, d(c[1]) if callable(d) else d)], r, material, 4, cap=False))
    o = join('rejilla', P); return mirror(o) if sym else o


def wire(tree, pts, pr, r, depth, material, n=6, sym=True, step=.02, back=False):
    """Tubo que recorre la superficie a cierta profundidad (tiras de LED, molduras)."""
    P = []
    for q in dense(pts, step):
        p, nn = onto(tree, q, pr); P.append(Gm(p - nn * depth))
    o = tube(P, r, material, n); return mirror(o) if sym else o


def ball(c, s, material, n=20, sym=False, rot=(0, 0, 0)):
    o = lathe([(-math.cos(PI * i / (n // 2)), max(0, math.sin(PI * i / (n // 2)))) for i in range(n // 2 + 1)], material, n); o.data.transform(Matrix.Diagonal((s[0], s[2], s[1], 1))); return place(o, c, rot, sym)


# ---------- mecánica ----------
def tyre(R, w, rim, material='goma'):
    """Neumático con hombro redondeado, dibujo y flanco marcado. Eje x, cara exterior en +x."""
    h = w / 2; p = [(-h * .78, rim), (-h * .97, rim + .012), (-h, (R + rim) / 2), (-h * .95, R - .022), (-h * .84, R - .006)]
    for g in (-.5, -.17, .17, .5):
        p += [(h * (g - .035), R), (h * (g - .025), R - .007), (h * (g + .025), R - .007), (h * (g + .035), R)]
    p += [(h * .84, R - .006), (h * .95, R - .022), (h, (R + rim) / 2), (h * 1.0, (R + rim) / 2 - .006), (h * .97, rim + .012), (h * .78, rim)]
    return lathe(p, material, 56)


def barrel(r, w, material, lip=.012):
    h = w / 2; return lathe([(-h * .8, r), (-h * .78, r - .012), (-h * .2, r - .035), (h * .5, r - .03), (h * .82, r - lip), (h * .84, r - lip), (h * .86, r - .002), (h * .8, r + .004)], material, 56)


def disc(r, x, material='disco', hub='gris'):
    o = [lathe([(x - .016, r * .52), (x - .016, r), (x + .016, r), (x + .016, r * .52)], material, 40, closed=True), lathe([(x - .02, 0), (x - .02, r * .5), (x + .024, r * .54), (x + .026, r * .3), (x + .026, 0)], hub, 24)]
    for i in range(30):
        a = 2 * PI * i / 30
        for q, rr in ((.66, .0045), (.8, .0045), (.93, .0045)):
            b = a + q * .5; o.append(lathe([(x + .0163, rr), (x + .0166, 0)], 'negro', 6)); o[-1].data.transform(Matrix.Translation(B((0, r * q * math.cos(b), r * q * math.sin(b)))))
    return join('disco', o)


def caliper(r, x, material, a=0., name='pinza', arc=.62):
    """Pinza de freno agarrada al disco, girada un ángulo a."""
    pr = [(x - .055, r * .68), (x - .055, r + .018), (x + .055, r + .018), (x + .055, r * .74), (x + .02, r * .7), (x + .02, r * 1.005), (x - .02, r * 1.005), (x - .02, r * .68)]
    o = lathe(pr, material, 14, closed=True, a0=a - arc, a1=a + arc); n = 14; L = len(pr); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.holes_fill(bm, edges=bm.edges, sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o


def spin(o, n, name=None):
    """Repite una pieza n veces alrededor del eje de la rueda (x)."""
    L = []
    for i in range(n):
        c = copy(o); c.data.transform(Matrix.Rotation(2 * PI * i / n, 4, 'X')); L.append(c)
    name = name or o.name; drop(o); return join(name, L)


def seat(c, mats, sh=0.):
    """Asiento de concha: base, respaldo con orejas, reposacabezas y costuras."""
    a, b, stitch = mats; P = []
    def slab(prof, w, t, m, wings=0., n=9):
        vs, fs = [], []; N = len(prof)
        for (y, z, wd, bow) in prof:
            for j in range(n):
                u = j / (n - 1) * 2 - 1; e = abs(u)**3; vs.append((u * wd * w, y + (wings * e if bow == 'b' else 0), z + (wings * e if bow == 'r' else 0)))
        for i in range(N - 1):
            for j in range(n - 1):
                fs.append([i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j])
        o = fixn(new('asiento', vs, fs, m)); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = t; s.offset = 0; v = o.modifiers.new('s', 'SUBSURF'); v.levels = 1; return apply(o)
    P.append(slab([(.17, .30, .9, 'b'), (.2, .22, 1, 'b'), (.165, .05, 1, 'b'), (.14, -.12, .96, 'b'), (.17, -.2, .85, 'b')], .25, .09, a, .07))
    P.append(slab([(.16, -.17, .85, 'r'), (.3, -.22, 1, 'r'), (.46, -.27, 1.04, 'r'), (.6, -.315, .98, 'r'), (.7, -.35, .7, 'r'), (.76, -.37, .46, 'r'), (.86, -.395, .44, 'r'), (.9, -.41, .36, 'r')], .25, .075, a, .1))
    P.append(slab([(.235, .24, .5, 'n'), (.2, .05, .52, 'n'), (.185, -.1, .5, 'n')], .25, .03, b)); P.append(slab([(.27, -.165, .5, 'n'), (.45, -.215, .55, 'n'), (.62, -.268, .5, 'n')], .25, .03, b))
    for s in (-1, 1):
        P.append(tube([(s * .15, .24, .24), (s * .155, .205, .05), (s * .15, .19, -.1)], .003, stitch, 5)); P.append(tube([(s * .15, .27, -.145), (s * .165, .45, -.195), (s * .15, .62, -.25)], .003, stitch, 5))
    P.append(box((0, .06, .04), (.4, .1, .46), 'plastico', bev=.02)); o = join('asiento', P); return place(o, c)


def steering(c, R, mats, tilt=-.42, flat=True, badge='amarillo'):
    """Volante achatado por abajo, con radios, centro, levas y mandos."""
    a, m = mats; pts = []
    for i in range(40):
        q = 2 * PI * i / 40; x, y = math.sin(q) * R, math.cos(q) * R
        if flat and y < -.72 * R:
            y = -.72 * R - .02 * (abs(math.cos(q)) - .72) * R
        pts.append((x, y, 0))
    P = [tube(pts, .0155, a, 8, True)]; P.append(lathe([(-.028, 0), (-.028, .05), (-.012, .062), (.02, .055), (.03, 0)], a, 24, 'z')); P.append(lathe([(-.0285, .018), (-.031, .018), (-.032, 0)], badge, 20, 'z'))
    for s in (-1, 1):
        P.append(box((s * R * .6, 0, -.004), (R * .85, .034, .014), m, bev=.005)); P.append(box((s * R * .62, .03, .035), (.05, .11, .006), m, (0, 0, s * .25), .002)); P.append(box((s * .045, -R * .4, -.002), (.02, R * .72, .012), m, (0, 0, s * .22), .004))
        P.append(box((s * R * .52, .014, -.014), (.016, .012, .008), 'rojo_int', bev=.002))
    P.append(tube([(0, 0, .02), (0, -.02, .28)], .028, 'plastico', 10)); o = join('volante', P); return place(o, c, (tilt, 0, 0))


def text(s, size, c, material, rot=(0, 0, 0), depth=.003, font=None, stretch=1.):
    """Letras en relieve mirando hacia -z (la cola), centradas en c."""
    cu = bpy.data.curves.new('letras', 'FONT'); cu.body = s; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = depth; cu.resolution_u = 3
    if font:
        cu.font = bpy.data.fonts.load(font)
    o = bpy.data.objects.new('letras', cu); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); drop(o); q = bpy.data.objects.new('letras', me); bpy.context.scene.collection.objects.link(q)
    me.transform(Matrix.Rotation(PI, 4, 'Z') @ Matrix.Rotation(PI / 2, 4, 'X') @ Matrix.Diagonal((stretch, 1, 1, 1))); me.materials.clear(); me.materials.append(MATS[material]); return place(q, c, rot)


def clip(o, ax, at, sg):
    """Se queda con lo que hay a un lado de un plano (en ejes del juego)."""
    n = [0, 0, 0]; n[ax] = 1; c = [0, 0, 0]; c[ax] = at; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=B(c), plane_no=B(n), clear_outer=sg < 0, clear_inner=sg > 0); bm.to_mesh(o.data); bm.free(); return o


def halves(o, group, ref=None):
    """Reparte una pieza simétrica entre la puerta izquierda (x > 0) y la derecha."""
    c = copy(o, o.name + 'D'); clip(o, 0, 0, 1); clip(c, 0, 0, -1); add(o, group + 'I', ref); add(c, group + 'D', ref)


def plate(c, s, depth=-1):
    """Matrícula española."""
    o = box(c, (.36, .08, .006), 'blanco', bev=.002); add(o); add(box((c[0] - .165 * depth * -1 * -1, c[1], c[2] + .0005 * depth), (.03, .078, .007), 'azul')); add(text(s, .062, (c[0] - .012, c[1], c[2] + .0035 * depth), 'negro', (0, 0, 0) if depth < 0 else (0, PI, 0), .0008))


# ---------- exportación al juego ----------
CLASES = {'pintura': 'P', 'luna': 'V', 'cristal': 'C', 'faro': 'F', 'piloto': 'R'}   # el resto va junto ('S') con color, brillo y emisión por vértice


def ficha(m):
    b = m.node_tree.nodes['Principled BSDF'].inputs; c = b['Base Color'].default_value; e = b['Emission Strength'].default_value
    return (c[0], c[1], c[2], b['Roughness'].default_value, b['Metallic'].default_value, min(1., e))


class Lisa:
    """Superficie de referencia de la que se copian las normales (con sus aristas vivas)."""
    def __init__(self, o, grados):
        self.me = o.data; self.me.set_sharp_from_angle(angle=math.radians(grados)); self.t = BVHTree.FromPolygons([v.co for v in self.me.vertices], [list(p.vertices) for p in self.me.polygons]); self.n = [Vector(c.vector) for c in self.me.corner_normals]

    def en(self, p, nf):
        from mathutils.interpolate import poly_3d_calc
        h = self.t.find_nearest(p, .004)
        if h[0] is None:
            return None
        q = self.me.polygons[h[2]]; w = poly_3d_calc([self.me.vertices[i].co for i in q.vertices], h[0]); n = Vector((0, 0, 0))
        for k, li in zip(w, q.loop_indices):
            n += self.n[li] * k
        return n.normalized() if n.length > .1 and n.dot(nf) > .8 else None


def simplifica(o, grados):
    """Quita caras de las zonas casi planas; el sombreado sigue saliendo de la superficie original."""
    m = o.modifiers.new('d', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(grados); m.delimit = {'MATERIAL', 'SHARP'}; m.use_dissolve_boundaries = False; return apply(o)


def empaqueta(objs, lisas, piv=(0, 0, 0), grados=1.6):
    """objetos -> {clase: vértices y triángulos sin repetir}"""
    out = {}
    for o in objs:
        ref = lisas.get(REF[o.name].name) if o.name in REF and REF[o.name] else None
        if ref:
            simplifica(o, grados)
        me = o.data; me.set_sharp_from_angle(angle=math.radians(38)) if len(me.polygons) > 1 else None; me.calc_loop_triangles(); cn = me.corner_normals; vs = me.vertices; ms = [(CLASES.get(m.name.split('.')[0], 'S'), ficha(m)) for m in me.materials]; cache = {}
        for t in me.loop_triangles:
            if t.area < 1e-9:
                continue
            cl, fi = ms[t.material_index]; d = out.setdefault(cl, {'k': {}, 'v': [], 'i': []}); idx = []; nf = t.normal
            for vi, li in zip(t.vertices, t.loops):
                n = None
                if ref:
                    key = (vi, round(nf.x, 1), round(nf.y, 1), round(nf.z, 1)); n = cache.get(key, 0)
                    if n == 0:
                        n = cache[key] = ref.en(vs[vi].co, nf)
                n = Gm(n or cn[li].vector); p = Gm(vs[vi].co); r = tuple(round((p[j] - piv[j]) * 8000) for j in range(3)) + tuple(round(max(-1, min(1, n[j])) * 32767) for j in range(3)) + (tuple(round(c * 255) for c in fi) if cl == 'S' else ())
                k = d['k'].get(r)
                if k is None:
                    k = d['k'][r] = len(d['v']); d['v'].append(r)
                idx.append(k)
            if len(set(idx)) == 3:
                d['i'].append(idx)
    return out


def codifica(g):
    import base64
    b = lambda a: base64.b64encode(a.tobytes()).decode(); r = {}
    for cl, d in g.items():
        v = np.array(d['v'], int); i = np.array(d['i'], np.uint32 if len(v) > 65535 else np.uint16); r[cl] = {'n': len(v), 't': len(i), 'p': b(v[:, :3].astype('<i2')), 'm': b(v[:, 3:6].astype('<i2')), 'i': b(i), 'g': 4 if len(v) > 65535 else 2}
        if cl == 'S':
            r[cl]['c'] = b(v[:, 6:12].astype(np.uint8))
    return r


def lejos(lisa, objs):
    """Versión de lejos: la carrocería con pocas caras, teñida con lo que se ve encima de cada una."""
    vs, fs, ms, mats = [], [], [], []
    for o in objs:
        n = len(vs); vs += [v.co.copy() for v in o.data.vertices]
        for p in o.data.polygons:
            m = o.data.materials[p.material_index]; fs.append([n + i for i in p.vertices]); mats.append(m)
    t = BVHTree.FromPolygons(vs, fs); return t, mats


def exporta(coche, ejes, piv, lejano, grados=1.6, vivo=38):
    """Escribe el coche en un trozo de coches.json: grupos, pivotes y versión de lejos."""
    import json
    grupos = {}
    for o, g in OBJS:
        grupos.setdefault(g, []).append(o)
    nombres = {REF[o.name].name: REF[o.name] for o, _ in OBJS if o.name in REF and REF[o.name]}; t, mats = lejos(None, [o for o, g in OBJS if g in ('caja', 'puertaI', 'puertaD')])
    far = lejano(); S = {'k': {}, 'v': [], 'i': []}; far.data.calc_loop_triangles(); cn = far.data.corner_normals
    for tr in far.data.loop_triangles:
        c = sum((far.data.vertices[i].co for i in tr.vertices), Vector()) / 3; h = t.ray_cast(c + tr.normal * .12, -tr.normal, .3); m = mats[h[2]] if h[0] is not None else MATS['negro']; nm = m.name.split('.')[0]; f = ficha(m); f = {'luna': (.02, .025, .03, .1, 0, 0), 'cristal': (.75, .77, .8, .2, 0, 0), 'faro': (1, 1, .95, .3, 0, 1)}.get(nm, f)
        if nm == 'pintura':
            f = (1, 1, 1, .3, 0, 0)   # blanco: lo tiñe el color del coche
        idx = []
        for vi, li in zip(tr.vertices, tr.loops):
            p, n = Gm(far.data.vertices[vi].co), Gm(cn[li].vector); r = tuple(round(x * 8000) for x in p) + tuple(round(max(-1, min(1, x)) * 32767) for x in n) + tuple(round(x * 255) for x in f) + (1 if nm == 'pintura' else 0,); k = S['k'].get(r)
            if k is None:
                k = S['k'][r] = len(S['v']); S['v'].append(r)
            idx.append(k)
        S['i'].append((idx, nm == 'pintura'))
    L = {}
    for es, cl in ((True, 'P'), (False, 'S')):
        ii = [i for i, e in S['i'] if e == es]; us = sorted({k for i in ii for k in i}); re = {k: j for j, k in enumerate(us)}; L[cl] = {'v': [S['v'][k][:12] for k in us], 'i': [[re[k] for k in i] for i in ii]}
    lisas = {n: Lisa(o, vivo) for n, o in nombres.items()}; out = {'nombre': coche, 'ejes': ejes, 'pivotes': piv, 'grupos': {'lejos': codifica(L)}}
    for g, objs in grupos.items():
        out['grupos'][g] = codifica(empaqueta(objs, lisas, piv.get(g, (0, 0, 0)), grados))
    json.dump(out, open(f'/tmp/{coche}.json', 'w'), separators=(',', ':')); print('triángulos', {g: sum(c['t'] for c in d.values()) for g, d in out['grupos'].items()}, 'KB', round(len(json.dumps(out)) / 1024))


def taller_main(coche, build, exp, args):
    """python coche.py construye | python coche.py fotos vista1,vista2 [ancho] | python coche.py exporta"""
    tmp = f'/tmp/{coche}.blend'
    if args[0] == 'fotos':
        bpy.ops.wm.open_mainfile(filepath=tmp); w = int(args[2]) if len(args) > 2 else 800; bpy.context.scene.cycles.samples = 8 if w < 1000 else 24; shots(f'/tmp/{coche}', args[1].split(','), (w, w // 2)); return
    if args[0] == 'exporta':
        build(False); exp(); return
    build(); studio(); print('triángulos', {g: sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o, k in OBJS if k == g) for g in sorted({k for _, k in OBJS})}); bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=False)


def ensena(zf, zr, rf, rr, xs, x=None):
    """Coloca ruedas y pinzas en su sitio para las fotos de control."""
    for o, g in list(OBJS):
        if g[:5] in ('rueda', 'pinza'):
            t = g[5:] == 'Tras'; z, r, xx = (zr, rr, xs[1]) if t else (zf, rf, xs[0]); c = copy(o); c.data.transform(Matrix.Translation(B((xx, r, z)))); c2 = copy(o)
            for v in c2.data.vertices:
                v.co.x = -v.co.x
            c2.data.flip_normals(); c2.data.transform(Matrix.Translation(B((-xx, r, z)))); o.hide_render = True


# ---------- escena y fotos de control ----------
def studio(dusk=False):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = False; s.cycles.max_bounces = 6; s.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); cr = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sx.inputs[0]); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; mr.inputs[2].default_value = 1; nt.links.new(sx.outputs[2], mr.inputs[0]); nt.links.new(mr.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], bg.inputs[0])
    E = cr.color_ramp.elements; E[0].color = (.12, .11, .1, 1); E[0].position = .0; E[1].color = (.45, .62, .95, 1); E[1].position = 1
    for p, c in ((.49, (.16, .15, .14, 1)), (.505, (.55, .5, .45, 1)), (.56, (.95, .93, .9, 1)), (.7, (.7, .8, 1, 1))):
        e = E.new(p); e.color = c
    bg.inputs[1].default_value = .15 if dusk else .9
    L = bpy.data.lights.new('sol', 'SUN'); L.energy = .4 if dusk else 3; L.angle = .02; lo = bpy.data.objects.new('sol', L); lo.rotation_euler = (.7, .35, .6); s.collection.objects.link(lo)
    me = bpy.data.meshes.new('suelo'); me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [[0, 1, 2, 3]]); f = bpy.data.objects.new('suelo', me); s.collection.objects.link(f); m = bpy.data.materials.new('suelo'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.23, .23, .24, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .8; me.materials.append(m)


def shot(path, eye, at=(0, .5, 0), lens=50, size=(960, 540), ortho=0):
    s = bpy.context.scene; c = bpy.data.objects.get('cam')
    if not c:
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(c); s.camera = c
    c.location = B(eye); d = B(at) - B(eye); c.rotation_euler = (d.to_track_quat('-Z', 'Y') if abs(d.x) + abs(d.y) > .01 else Matrix.Rotation(PI / 2, 3, 'Z').to_quaternion()).to_euler(); c.data.lens = lens; c.data.type = 'ORTHO' if ortho else 'PERSP'
    if ortho:
        c.data.ortho_scale = ortho
    s.render.resolution_x, s.render.resolution_y = size; s.render.filepath = path; s.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)


VIEWS = {'lado': ((9, .75, 0), (0, .55, 0), 0, 5.0), 'frente': ((0, .75, 9), (0, .55, 0), 0, 2.9), 'cola': ((0, .75, -9), (0, .55, 0), 0, 2.9), 'planta': ((0, 9, 0), (0, 0, 0), 0, 5.0),
         'tresd': ((3.4, 1.5, 4.6), (0, .45, .1), 52, 0), 'tresa': ((3.3, 1.7, -4.7), (0, .5, -.1), 52, 0), 'alto': ((2.6, 3.4, -3.6), (0, .6, -.4), 50, 0), 'morro': ((1.2, .8, 4.0), (.25, .5, 1.6), 50, 0), 'zaga': ((-1.1, .9, -3.9), (-.2, .55, -1.6), 50, 0), 'dentro': ((2.0, 1.35, .9), (0, .7, .1), 40, 0)}


def shots(out, names, size=(960, 540)):
    for n in names:
        if n == 'planta':
            bpy.context.scene.world.color = (0, 0, 0)
        e, a, l, o = VIEWS[n]; shot(f'{out}_{n}.png', e, a, l or 50, size, o)
