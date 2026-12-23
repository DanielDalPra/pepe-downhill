"""Ferramentas de modelagem das bikes. Eixos no Blender: X = lado direito, Y = frente (o -Z do jogo), Z = cima. Medidas em metros."""
import bpy, bmesh, math, json, struct, os
from mathutils import Vector as V, Matrix, Quaternion

def limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True)

class Peca:
    """Um grupo que se mexe junto no jogo. Guarda malhas por material."""
    def __init__(s, nome): s.nome, s.itens = nome, []
    def add(s, mat, ob, angulo=32):
        s.itens.append((mat, ob, angulo)); ob.name = f'{s.nome}.{mat}'; return ob

def objeto(me, nome='m'):
    o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); return o
def malha(vs, fs, nome='m'):
    me = bpy.data.meshes.new(nome); me.from_pydata([tuple(v) for v in vs], [], fs); me.validate(); return objeto(me)
def arruma(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def junta(obs):
    bm = bmesh.new()
    for o in obs: bm.from_mesh(o.data)
    me = bpy.data.meshes.new('j'); bm.to_mesh(me); bm.free()
    for o in obs: bpy.data.objects.remove(o)
    return objeto(me)
def espelha(o):
    """Copia do outro lado."""
    me = o.data.copy(); me.transform(Matrix.Scale(-1, 4, V((1, 0, 0)))); me.flip_normals(); return objeto(me)
def move(o, m): o.data.transform(m); return o

def catmull(P, n):
    """Curva pelos pontos (qualquer dimensao); devolve n amostras com espacamento parelho."""
    k = len(P[0]); Q = [[2 * a - b for a, b in zip(P[0], P[1])]] + [list(p) for p in P] + [[2 * a - b for a, b in zip(P[-1], P[-2])]]; F = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for j in range(24):
            t = j / 24; F.append([.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3) for m in range(k)])
    F.append(list(P[-1])); L = [0]
    for a, b in zip(F, F[1:]): L.append(L[-1] + math.dist(a[:3], b[:3]))
    R, i = [], 0
    for q in range(n):
        s = L[-1] * q / (n - 1)
        while i < len(L) - 2 and L[i + 1] < s: i += 1
        t = (s - L[i]) / max(1e-9, L[i + 1] - L[i]); R.append([a + (b - a) * t for a, b in zip(F[i], F[i + 1])])
    return R

def varre(P, n=24, seg=16, quina=2, tampa=True):
    """Tubo de secao variavel. P: (x, u, y, h, w): h = meia altura no plano da bike, w = meia largura. quina > 2 deixa a secao quadrada."""
    C = catmull(P, n) if len(P) > 2 else [[a + (b - a) * i / (n - 1) for a, b in zip(P[0], P[1])] for i in range(n)]
    p = [V(c[:3]) for c in C]; vs, fs, lado = [], [], None
    for i, c in enumerate(C):
        t = (p[min(i + 1, n - 1)] - p[max(i - 1, 0)]).normalized()
        a = V((1, 0, 0)) if lado is None else lado
        a = (a - t * a.dot(t))
        if a.length < .05: a = V((0, 1, 0)) - t * t.y
        a.normalize(); lado = a; b = t.cross(a)
        for k in range(seg):
            g = 2 * math.pi * k / seg; q = 2 / quina; ca, sa = math.cos(g), math.sin(g)
            vs.append(p[i] + a * (math.copysign(abs(ca) ** q, ca) * c[4]) + b * (math.copysign(abs(sa) ** q, sa) * c[3]))
    for i in range(n - 1):
        for k in range(seg): m = (k + 1) % seg; fs.append((i * seg + k, i * seg + m, (i + 1) * seg + m, (i + 1) * seg + k))
    if tampa: fs += [tuple(range(seg)), tuple((n - 1) * seg + k for k in range(seg))]
    return arruma(malha(vs, fs))
def fio(P, r, n=24, seg=6): return varre([(*p, r, r) for p in P], n, seg)
def tubo(a, b, r, r2=None, seg=20, bis=0):
    """Cilindro com chanfro nas pontas."""
    a, b = V(a), V(b); r2 = r if r2 is None else r2; L = (b - a).length
    return torno([(0, 0), (r - bis, 0), (r, bis), (r2, L - bis), (r2 - bis, L), (0, L)] if bis else [(0, 0), (r, 0), (r2, L), (0, L)], a, b - a, seg)
def torno(perfil, centro=(0, 0, 0), eixo=(1, 0, 0), seg=32, fecha=False):
    """Gira o perfil (raio, posicao no eixo) em volta do eixo."""
    e = V(eixo).normalized(); a = e.orthogonal().normalized(); b = e.cross(a); vs, fs, idx = [], [], []; c = V(centro)
    for r, x in perfil:
        if r < 1e-6: idx.append([len(vs)] * seg); vs.append(c + e * x)
        else: idx.append(list(range(len(vs), len(vs) + seg))); vs += [c + e * x + (a * math.cos(2 * math.pi * k / seg) + b * math.sin(2 * math.pi * k / seg)) * r for k in range(seg)]
    pares = list(zip(idx, idx[1:])) + ([(idx[-1], idx[0])] if fecha else [])
    for A, B in pares:
        for k in range(seg):
            m = (k + 1) % seg; f = [A[k], A[m], B[m], B[k]]; f = [q for j, q in enumerate(f) if q not in f[:j]]
            if len(f) > 2: fs.append(tuple(f))
    return arruma(malha(vs, fs))
def caixa(c, t, bis=.003, rot=None, seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.data.transform(Matrix.Diagonal((*t, 1)))
    if bis: chanfra(o, bis, seg)
    m = Matrix.Translation(c) @ (rot.to_4x4() if rot else Matrix()); o.data.transform(m); return o
def chanfra(o, l, seg=2):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bevel(bm, geom=list(bm.edges), offset=l, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True); bm.to_mesh(o.data); bm.free(); return o
def esfera(c, r, seg=14):
    r = r if isinstance(r, (tuple, list)) else (r, r, r); bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2 + 1, radius=1); o = bpy.context.object; o.data.transform(Matrix.Translation(c) @ Matrix.Diagonal((*r, 1))); return o
def chapa(contornos, x, esp, bis=.0012, res=1):
    """Chapa recortada no plano da bike: o primeiro contorno (u, y) e a borda, os outros sao furos. x = centro, esp = espessura."""
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = max(1e-5, esp / 2 - bis); cu.bevel_depth = bis; cu.bevel_resolution = res; cu.offset = -bis
    for C in contornos:
        s = cu.splines.new('POLY'); s.points.add(len(C) - 1); s.use_cyclic_u = True
        for p, c in zip(s.points, C): p.co = (c[0], c[1], 0, 1)
    o = bpy.data.objects.new('c', cu); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    me.transform(Matrix(((0, 0, 1, x), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); r = objeto(me); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bm.to_mesh(me); bm.free(); return arruma(r)
def circ(c, r, n=16, f=0): return [(c[0] + r * math.cos(f + 2 * math.pi * k / n), c[1] + r * math.sin(f + 2 * math.pi * k / n)) for k in range(n)]
def biela(pts, n=9):
    """Contorno que abraca circulos (u, y, r): a casca convexa deles."""
    P = sorted({(round(a, 6), round(b, 6)) for u, y, r in pts for a, b in circ((u, y), r, n * 4)}); H = []
    for seq in (P, P[::-1]):
        h = []
        for p in seq:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0: h.pop()
            h.append(p)
        H += h[:-1]
    return H
def funde(obs, voxel=.0024, alisa=6, tris=9000, forca=.5):
    """Derrete varias pecas em um corpo so, com os encontros arredondados, e guarda as normais da versao fina na versao leve."""
    o = junta(obs); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True
    if alisa: s = o.modifiers.new('s', 'SMOOTH'); s.factor = forca; s.iterations = alisa
    def aplica(ob): dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); return me
    fina = objeto(aplica(o)); fina.data.shade_smooth(); n = sum(len(p.vertices) - 2 for p in fina.data.polygons); leve = objeto(fina.data.copy())
    d = leve.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / n); d.use_collapse_triangulate = True; leve2 = objeto(aplica(leve)); leve2.data.shade_smooth()
    t = leve2.modifiers.new('t', 'DATA_TRANSFER'); t.object = fina; t.use_loop_data = True; t.data_types_loops = {'CUSTOM_NORMAL'}; t.loop_mapping = 'POLYINTERP_NEAREST'; f = objeto(aplica(leve2)); f['normais'] = 1
    for q in (o, fina, leve, leve2): bpy.data.objects.remove(q)
    return f

def alivia(o, r):
    """Copia com menos triangulos, para celular, fantasma e adversarios."""
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n < 90: return o.data
    q = objeto(o.data.copy()); d = q.modifiers.new('d', 'DECIMATE'); d.ratio = max(r, 60 / n); d.use_collapse_triangulate = True; me = bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(q); return me

def exporta(modelos, destino, nome='bikes', leve=0, pesos=None):
    """Um .bin por modelo e um .json dizendo onde esta cada pedaco. Posicao em 16 bits, normal em 8. pesos(ponto, peca) devolve [(osso, peso)] para o que dobra."""
    b = None; indice = {}; total = {}; os.makedirs(destino, exist_ok=True)
    def grava(P, N, I, W):
        lo = [min(p[k] for p in P) for k in range(3)]; hi = [max(p[k] for p in P) for k in range(3)]; ex = [max(1e-6, h - l) for l, h in zip(lo, hi)]; e = {'v': len(P), 'i': len(I), 'min': [round(q, 6) for q in lo], 'ext': [round(q, 6) for q in ex], 'p': len(b)}
        for p in P: b.extend(struct.pack('<3Hxx', *(min(65535, max(0, round((p[k] - lo[k]) / ex[k] * 65535))) for k in range(3))))
        e['n'] = len(b)
        for n in N: b.extend(struct.pack('<3bx', *(max(-127, min(127, round(c * 127))) for c in n)))
        if W:
            e['w'] = len(b)
            for w in W: w = (list(w) + [(0, 0)] * 4)[:4]; b.extend(struct.pack('<8B', *(q[0] for q in w), *(round(q[1] * 255) for q in w)))
        e['f'] = len(b); e['g'] = 2 if len(P) < 65536 else 4
        for i in I: b.extend(struct.pack('<H' if e['g'] == 2 else '<I', i))
        while len(b) % 4: b.append(0)
        return e
    for mod, (pecas, dados) in modelos.items():
        b = bytearray(); indice[mod] = {'dados': dados, 'pecas': {}}; total[mod] = 0
        for pc in pecas:
            por = {}
            for mat, o, ang in pc.itens:
                me = o.data
                if leve: me = alivia(o, leve)
                if leve or 'normais' not in o: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(max(ang, 42) if leve else ang) if ang < 170 else math.pi)
                me.calc_loop_triangles(); cn = me.corner_normals; P, N, I, W, visto = por.setdefault(mat, ([], [], [], [], {})); chave = o.name; co = [(v.co.x, v.co.z, -v.co.y) for v in me.vertices]
                for t in me.loop_triangles:
                    if t.area < 1e-11: continue
                    for l in t.loops:
                        n = cn[l].vector; vi = me.loops[l].vertex_index; k = (chave, vi, round(n.x * 24), round(n.y * 24), round(n.z * 24)); i = visto.get(k)
                        if i is None:
                            i = visto[k] = len(P); P.append(co[vi]); N.append((n.x, n.z, -n.y))
                            if pesos and pc.nome in pesos: W.append(pesos[pc.nome](me.vertices[vi].co))
                        I.append(i)
            indice[mod]['pecas'][pc.nome] = {m: grava(P, N, I, W) for m, (P, N, I, W, _) in por.items()}; total[mod] += sum(len(q[2]) for q in por.values()) // 3
        open(os.path.join(destino, mod + '.bin'), 'wb').write(b); total[mod] = (total[mod], len(b) // 1024)
    json.dump(indice, open(os.path.join(destino, nome + '.json'), 'w'), separators=(',', ':')); print('EXPORTADO', nome, 'leve' if leve else '', '(triangulos, KB)', total)
