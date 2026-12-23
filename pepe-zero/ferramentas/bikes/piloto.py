"""Modela o piloto (roupa, luva, tenis, capacete) e os ossos que dobram a malha. Uso: blender -b -P ferramentas/bikes/piloto.py [-- foto.png]
Pose de repouso: em pe, bracos abertos para baixo. X = direita, Y = frente, Z = cima."""
import sys, os; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from base import *
from mathutils import noise
limpa(); SAI = os.path.join(AQUI, '..', '..', 'public', 'arte', 'piloto')
c40, s40 = math.cos(math.radians(42)), math.sin(math.radians(42)); OMB, COT, PUL = V((.18, -.005, 1.43)), None, None
COT = OMB + V((c40, 0, -s40)) * .30; PUL = COT + V((c40, 0, -s40)) * .27; QUA, JOE, TOR = V((.095, 0, .94)), V((.098, .012, .52)), V((.1, 0, .10)); e_ = lambda v: V((-v.x, v.y, v.z))
OSSOS = {'quadril': ((0, 0, .96), (0, 0, 1.2), (0, 1, 0)), 'peito': ((0, 0, 1.2), (0, -.01, 1.5), (0, 1, 0)), 'cabeca': ((0, .012, 1.56), (0, .02, 1.76), (0, 1, 0))}
for n, f in (('E', e_), ('D', lambda v: v)):
    OSSOS['braco' + n] = (f(OMB), f(COT), (0, -1, 0)); OSSOS['ante' + n] = (f(COT), f(PUL), (0, -1, 0)); OSSOS['coxa' + n] = (f(QUA), f(JOE), (0, 1, 0)); OSSOS['canela' + n] = (f(JOE), f(TOR), (0, 1, 0)); OSSOS['pe' + n] = (f(TOR), f(TOR) + V((0, .16, -.05)), (0, 0, 1))
NOMES = list(OSSOS)
def pesa(quais, dureza=7):
    segs = [(NOMES.index(n), V(OSSOS[n][0]), V(OSSOS[n][1])) for n in quais]
    def f(p):
        r = []
        for i, a, b in segs:
            d = b - a; t = max(0, min(1, (p - a).dot(d) / d.length_squared)); r.append((i, 1 / (.012 + (p - a - d * t).length) ** dureza))
        r = sorted(r, key=lambda q: -q[1])[:4]; s = sum(q[1] for q in r); r = [(i, w / s) for i, w in r if w / s > .02]; s = sum(q[1] for q in r); return [(i, w / s) for i, w in r]
    return f
TRONCO = ['quadril', 'peito']; BR = [a + b for a in ('braco', 'ante') for b in 'ED']; PE = [a + b for a in ('coxa', 'canela') for b in 'ED']
def tecido(obs, voxel, tris, dobras, alisa=8):
    """Derrete, enruga a roupa e alivia. dobras(p) devolve quanto a pele se afasta naquele ponto."""
    o = junta(obs); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = alisa
    ap = lambda q: objeto(bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get()))); f = ap(o); f.data.shade_smooth(); N = [v.normal.copy() for v in f.data.vertices]
    for v, n in zip(f.data.vertices, N): v.co += n * dobras(v.co.copy())
    k = sum(len(p.vertices) - 2 for p in f.data.polygons); d = f.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / k); d.use_collapse_triangulate = True; g = ap(f); bpy.data.objects.remove(o); bpy.data.objects.remove(f); g.data.shade_smooth(); return g
def onda(p, f, q=0): return noise.noise(V((p.x * f[0] + q, p.y * f[1], p.z * f[2])))
def corta(o, co, no): bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def reparte(pc, o, regra, ang=180):
    """Cada face vai para o material que a regra escolher pelo centro dela. As normais continuam lisas entre os pedacos."""
    me = o.data; me.shade_smooth(); por = {}
    for f in me.polygons: por.setdefault(regra(f.center), []).append(f.index)
    for m, fs in por.items():
        if m is None: continue
        q = objeto(me.copy()); bm = bmesh.new(); bm.from_mesh(q.data); fica = set(fs); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in fica], context='FACES'); bm.to_mesh(q.data); bm.free(); pc.add(m, q, ang)
    bpy.data.objects.remove(o)
arco = lambda p, a, b: V(a).lerp(V(b), p)

# ===== calca =====
def perna(s): return varre([(s * .078, -.012, .99, .105, .085), (s * .094, -.008, .9, .1, .085), (s * .098, .004, .74, .083, .075), (s * .099, .012, .6, .069, .064), (s * .098, .02, .52, .068, .063), (s * .098, -.002, .42, .064, .059), (s * .099, -.014, .32, .062, .056), (s * .1, -.006, .2, .049, .047), (s * .1, 0, .135, .045, .044)], 46, 20)
def dobra_calca(p):
    j = math.exp(-((p.z - .5) / .085) ** 2); h = math.exp(-((p.z - .92) / .07) ** 2); t = math.exp(-((p.z - .17) / .06) ** 2); lado = 1 if p.x > 0 else 3.3
    return .0055 * j * math.sin(p.z * 118 + 1.5 * onda(p, (9, 9, 4), lado)) * (.5 + .5 * (p.y < 0)) + .006 * h * onda(p, (10, 16, 34), 7) + .006 * t * math.sin(p.z * 150 + 2 * onda(p, (12, 12, 5), lado)) + .0065 * onda(p, (8, 8, 5), lado) + .0035 * onda(p, (20, 20, 12), 5)
calca = Peca('pernas'); o = tecido([perna(-1), perna(1), varre([(0, -.01, 1.02, .085, .125), (0, -.012, .96, .1, .148), (0, -.01, .89, .095, .13)], 14, 24, 2.3)] + [esfera((s * .098, .036, .515), (.052, .042, .072), 16) for s in (-1, 1)], .0062, 9000, dobra_calca)
corta(o, (0, 0, .905), (0, 0, 1)); reparte(calca, o, lambda c: 'calca')
# ===== camisa: tronco (escondido em primeira pessoa) e mangas =====
def manga(s): f = e_ if s < 0 else (lambda v: v); a, b, c = f(OMB), f(COT), f(PUL); return varre([(*(a + V((-s * .07, 0, .012))), .075, .07), (*a, .077, .072), (*a.lerp(b, .5), .066, .062), (*b, .058, .055), (*b.lerp(c, .55), .05, .047), (*b.lerp(c, .97), .038, .036)], 40, 18)
def dobra_camisa(p):
    x = abs(p.x); lado = 1 if p.x > 0 else 3.3; ct = math.exp(-((x - COT.x) / .05) ** 2); ax = math.exp(-((x - .2) / .05) ** 2) * (p.z < 1.42); ba = math.exp(-((p.z - 1.06) / .1) ** 2) * (x < .2); pu = math.exp(-((x - PUL.x + .03) / .04) ** 2)
    return .006 * ct * math.sin(x * 150 + 2 * onda(p, (4, 12, 12), lado)) + .007 * ax * onda(p, (30, 9, 16), lado) + .009 * ba * math.sin(p.z * 74 + 3.4 * onda(p, (6, 9, 4), 4)) + .004 * pu * math.sin(x * 190) + .0075 * onda(p, (7, 9, 6), lado) + .0035 * onda(p, (18, 22, 16), 5)
t = varre([(0, -.012, .885, .134, .188), (0, -.01, .96, .131, .184), (0, -.002, 1.08, .117, .163), (0, .004, 1.22, .124, .17), (0, .002, 1.34, .128, .185), (0, -.006, 1.43, .102, .165), (0, -.012, 1.49, .068, .092), (0, -.008, 1.54, .056, .062)], 44, 28, 2.25)
o = tecido([t, manga(-1), manga(1)], .0066, 11500, dobra_camisa)
for s in (-1, 1):
    corta(o, (s * .205, 0, 1.4), (s, 0, .25))
    for q in (.36, .42, .455, .515): corta(o, (s * q, 0, 1.2), (s * c40, 0, -s40))
corta(o, (0, 0, 1.0), (0, 0, 1)); corta(o, (0, 0, 1.53), (0, 0, 1)); mangas = Peca('mangas'); camisa = Peca('camisa')
def ao_longo(c): return (abs(c.x) - .18) * c40 - (c.z - 1.43) * s40
def cor_manga(c):
    x = abs(c.x); base = 'branca' if c.x < 0 else 'manga'; a = (x * c40 - c.z * s40); r = [q * c40 - 1.2 * s40 for q in (.36, .42, .455, .515)]; return 'faixa' if r[0] < a < r[1] or r[2] < a < r[3] else base
fora = lambda c: (abs(c.x) - .205) + (c.z - 1.4) * .25 > 0
me = o.data; dup = objeto(me.copy()); reparte(mangas, dup, lambda c: cor_manga(c) if fora(c) else None); reparte(camisa, o, lambda c: None if fora(c) else 'gola' if c.z > 1.53 else 'camisa')
# ===== colete =====
co = Peca('colete'); placas = []
for s, z0, y0 in ((1, 1.3, .139), (-1, 1.3, -.135)):
    vs, fs = [], []; n, m = 22, 18
    for i in range(n + 1):
        for j in range(m + 1):
            u, v = i / n * 2 - 1, j / m * 2 - 1; la = .152 - .03 * max(0, v) ** 2 - .035 * max(0, -v) ** 3; x = u * la * (1 - .1 * v * v); z = z0 + v * .165 * (1 - .16 * u * u); y = y0 - s * (.046 * u * u + .03 * max(0, v) ** 2.2 + .006 * max(0, -v)); vs.append((x, y, z)); 
    for i in range(n):
        for j in range(m): a = i * (m + 1) + j; fs.append((a, a + 1, a + m + 2, a + m + 1))
    q = malha(vs, fs); d = q.modifiers.new('s', 'SOLIDIFY'); d.thickness = .028; d.offset = 0; r = objeto(bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get()))); bpy.data.objects.remove(q); placas.append(arruma(r))
al = [varre([(s * .088, .088, 1.42, .01, .03), (s * .1, .045, 1.505, .011, .03), (s * .102, -.02, 1.52, .011, .031), (s * .092, -.085, 1.44, .01, .03)], 20, 12, 3) for s in (-1, 1)]
co.add('colete', funde(placas + al, .0034, 5, 3600))
for z in (1.2, 1.255, 1.36): co.add('traco', varre([(-.118, .125, z, .0042, .003), (-.06, .148, z - .012, .0042, .003), (0, .1555, z - .016, .0042, .003), (.06, .148, z - .012, .0042, .003), (.118, .125, z, .0042, .003)], 18, 8, 3))
for z in (1.18, 1.24, 1.3, 1.36): co.add('traco', varre([(-.05, -.145, z, .008, .006), (0, -.15, z - .004, .008, .006), (.05, -.145, z, .008, .006)], 10, 8, 3))
for s in (-1, 1): co.add('correia', varre([(s * .118, .115, 1.2, .016, .004), (s * .178, .045, 1.19, .016, .004), (s * .181, -.04, 1.19, .016, .004), (s * .12, -.11, 1.2, .016, .004)], 20, 8, 4))
# ===== pescoco e capacete =====
pes = Peca('pescoco'); pes.add('gola', varre([(0, -.012, 1.47, .06, .062), (0, -.004, 1.55, .054, .054), (0, .008, 1.64, .056, .054)], 12, 18), 180)
cap = Peca('capacete'); C = V((0, .022, 1.7))
casco = funde([esfera(C + V((0, -.016, .012)), (.121, .148, .136), 40), varre([(-.108, -.02 + C.y, C.z - .06, .062, .02), (-.1, .07 + C.y, C.z - .083, .046, .019), (-.056, .137 + C.y, C.z - .095, .037, .018), (0, .163 + C.y, C.z - .097, .036, .019), (.056, .137 + C.y, C.z - .095, .037, .018), (.1, .07 + C.y, C.z - .083, .046, .019), (.108, -.02 + C.y, C.z - .06, .062, .02)], 44, 16, 2.8),
    varre([(0, -.14 + C.y, C.z + .075, .012, .03), (0, -.04 + C.y, C.z + .148, .012, .034), (0, .06 + C.y, C.z + .137, .01, .028)], 20, 12, 2.6)], .003, 6, 60000)
def fura(o, q):
    d = o.modifiers.new('b', 'BOOLEAN'); d.operation = 'DIFFERENCE'; d.solver = 'EXACT'; d.object = q; r = objeto(bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))); bpy.data.objects.remove(o); bpy.data.objects.remove(q); return r
casco = fura(casco, esfera(C + V((0, -.012, .002)), (.104, .13, .118), 32)); casco = fura(casco, caixa(C + V((0, 0, -.2)), (.17, .19, .2), .03))
casco = fura(casco, varre([(0, .06 + C.y, C.z + .018, .062, .108), (0, .25 + C.y, C.z + .012, .064, .108)], 4, 32, 3.2))
for s in (-1, 1): casco = fura(casco, caixa(C + V((s * .032, .165, -.097)), (.036, .06, .018), .004)); casco = fura(casco, varre([(s * .05, C.y + .02, C.z + .17, .03, .008), (s * .055, C.y + .06, C.z + .06, .03, .008)], 4, 12, 3))
casco = funde([casco], .0028, 2, 12000)
for a in ((0, .035, 1.735), (0, .035, 1.752), (0, .035, 1.775)): corta(casco, a, (0, .32, 1))
corta(casco, (0, 0, C.z - .062), (0, 0, 1)); lin = lambda c: (c.y - .035) * .32 + c.z
def cor_casco(c):
    d = c - C - V((0, -.012, .002)); dentro = (d.x / .108) ** 2 + (d.y / .134) ** 2 + (d.z / .122) ** 2 < 1.0
    if dentro: return 'forro'
    q = lin(c); return 'detalhe' if 1.735 < q < 1.752 or 1.775 < q and abs(c.x) < .2 and False else 'casco2' if 1.752 < q < 1.775 or c.z < C.z - .062 and c.y > .1 else 'casco'
reparte(cap, casco, cor_casco, 40)
vs, fs, n, m = [], [], 26, 14 # pala
for i in range(n + 1):
    for j in range(m + 1): u, v = i / n * 2 - 1, j / m; la = .108 - .03 * v - .012 * v ** 6; vs.append((u * la, C.y + .075 + .155 * v - .03 * u * u * (.4 + v), C.z + .118 + .034 * v - (.05 - .02 * v) * u * u + .006 * math.exp(-(u / .16) ** 2)))
for i in range(n):
    for j in range(m): a = i * (m + 1) + j; fs.append((a, a + m + 1, a + m + 2, a + 1))
q = malha(vs, fs); d = q.modifiers.new('s', 'SOLIDIFY'); d.thickness = .0045; r = arruma(objeto(bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get())))); bpy.data.objects.remove(q)
for x in (-.045, -.03, .03, .045): corta(r, (x, 0, 0), (1, 0, 0))
reparte(cap, r, lambda c: 'detalhe' if .03 < abs(c.x) < .045 else 'casco2', 40)
# oculos
def aro(e, k): return [(.093 * k * math.copysign(abs(math.cos(g)) ** .62, math.cos(g)), C.y + .117 + e - .042 * abs(math.cos(g)) ** 2.4, C.z + .012 + .047 * k * math.copysign(abs(math.sin(g)) ** .75, math.sin(g)) - (.012 * math.exp(-(math.cos(g) / .22) ** 2) * (-1 if math.sin(g) < 0 else 0))) for g in [2 * math.pi * j / 40 for j in range(41)]]
cap.add('oculos', varre([(*p, .0085, .0085) for p in aro(0, 1)], 80, 8, 3, False)); A = aro(.004, .97)[:-1]; vs = [(0, C.y + .131, C.z + .014)] + [(p[0] * k, C.y + .127 - (C.y + .127 - p[1]) * k ** 2.4 + .004 * (1 - k * k), C.z + .014 + (p[2] - C.z - .014) * k) for k in (.25, .5, .75, 1) for p in A]; M = 40
fs = [(0, 1 + k, 1 + (k + 1) % M) for k in range(M)] + [(1 + i * M + k, 1 + (i + 1) * M + k, 1 + (i + 1) * M + (k + 1) % M, 1 + i * M + (k + 1) % M) for i in range(3) for k in range(M)]; cap.add('lente', arruma(malha(vs, fs)), 180)
cap.add('forro', esfera(C + V((0, 0, -.01)), (.092, .108, .11), 20), 180)
cap.add('correia', varre([(-.1, C.y + .06, C.z + .012, .019, .0025), (-.1235, C.y - .005, C.z + .012, .019, .0025), (-.1165, C.y - .06, C.z + .014, .019, .0025), (-.07, C.y - .137, C.z + .02, .019, .0025), (0, C.y - .1655, C.z + .022, .019, .0025), (.07, C.y - .137, C.z + .02, .019, .0025), (.1165, C.y - .06, C.z + .014, .019, .0025), (.1235, C.y - .005, C.z + .012, .019, .0025), (.1, C.y + .06, C.z + .012, .019, .0025)], 50, 8, 5))
# ===== tenis (origem no tornozelo), mao direita (origem no meio da manopla), mochila, cabeca do pessoal sem capacete nao existe =====
te = Peca('tenis'); te.add('tenis', funde([varre([(0, -.062, -.03, .034, .033), (0, -.02, -.022, .046, .04), (0, .04, -.035, .038, .043), (0, .1, -.05, .028, .047), (0, .155, -.058, .02, .043), (0, .185, -.064, .012, .03)], 26, 18, 2.4), varre([(0, -.018, -.02, .044, .038), (0, -.012, .045, .047, .041)], 8, 18)], .003, 5, 1500))
te.add('sola', funde([varre([(0, -.074, -.079, .013, .031), (0, -.03, -.08, .014, .037), (0, .04, -.081, .0135, .042), (0, .11, -.081, .0135, .05), (0, .165, -.078, .012, .044), (0, .195, -.072, .008, .024)], 26, 16, 3.6)], .003, 2, 700)); [te.add('cadarco', varre([(-.026, .02 + i * .024, .012 - i * .013, .0032, .0032), (0, .023 + i * .024, .02 - i * .0145, .0032, .0032), (.026, .02 + i * .024, .012 - i * .013, .0032, .0032)], 8, 6)) for i in range(4)]
ma = Peca('mao'); r = .0165; dedos = []
for i, x in enumerate((-.034, -.0115, .0115, .032)): # indicador no freio, os outros fechados na manopla
    g = .0098 - .0006 * (i == 3); dedos.append(varre([(x, -.012, .031, g, g), (x - .002, .02, .032, g, g), (x - .004, .055, .02, g * .95, g * .95), (x - .004, .072, .004, g * .9, g * .9), (x - .003, .066, -.012, g * .8, g * .8)] if i == 0 else [(x, -.012, .031, g, g), (x, .014, .0275, g, g), (x, .0285, .008, g, g), (x, .024, -.015, g, g), (x, .006, -.027, g * .9, g * .9), (x, -.008, -.0255, g * .8, g * .8)], 22, 10))
palma = [varre([(-.001, -.004, .03, .013, .042), (0, -.035, .034, .016, .042), (.001, -.066, .038, .018, .033), (.002, -.098, .043, .021, .026), (.002, -.125, .047, .022, .026)], 20, 16, 2.5), varre([(-.03, -.045, .024, .015, .014), (-.047, -.018, .008, .0115, .0115), (-.047, .006, -.012, .0105, .0105), (-.04, .018, -.024, .009, .009)], 16, 10)]
ma.add('luva', funde(dedos + palma, .0021, 3, 3400)); ma.add('detalhe', funde([varre([(-.026, -.022, .0485, .0035, .008), (.026, -.022, .0485, .0035, .008)], 8, 10, 3)] + [esfera((x, -.006, .0415), (.0085, .011, .004), 10) for x in (-.034, -.0115, .0115, .032)], .0017, 2, 500)); ma.add('correia', varre([(.002, -.093, .0425, .0235, .0285), (.002, -.108, .0445, .024, .0285)], 3, 20, 2.4))
mo = Peca('mochila'); mo.add('mochila', funde([varre([(0, -.17, 1.05, .055, .105), (0, -.185, 1.15, .075, .125), (0, -.18, 1.3, .07, .125), (0, -.165, 1.43, .05, .105)], 24, 20, 3), varre([(0, -.25, 1.07, .02, .085), (0, -.262, 1.16, .025, .095), (0, -.245, 1.26, .018, .09)], 14, 16, 3)] + [varre([(s * .085, -.13, 1.47, .008, .026), (s * .098, -.02, 1.535, .008, .027), (s * .095, .075, 1.47, .008, .026), (s * .11, .125, 1.32, .007, .022), (s * .15, .06, 1.15, .006, .014), (s * .12, -.13, 1.08, .006, .014)], 34, 10, 3.4) for s in (-1, 1)], .0034, 4, 4200))
mo.add('traco', varre([(-.07, -.268, 1.27, .003, .003), (0, -.273, 1.272, .003, .003), (.07, -.268, 1.27, .003, .003)], 10, 6))

j = lambda v: [round(v[0], 5), round(v[2], 5), round(-v[1], 5)]
PESOS = {'pernas': pesa(['quadril'] + PE), 'mangas': pesa(['peito'] + BR), 'camisa': pesa(TRONCO + ['cabeca', 'bracoE', 'bracoD'], 5), 'colete': pesa(['peito', 'quadril'], 4), 'pescoco': pesa(['peito', 'cabeca'], 4), 'capacete': lambda p: [(2, 1.0)], 'mochila': pesa(['peito', 'quadril'], 5)}
modelos = {'piloto': ([calca, mangas, camisa, co, pes, cap, te, ma, mo], {'ossos': [[n, j(V(a)), j(V(b)), j(V(p))] for n, (a, b, p) in OSSOS.items()]})}
exporta(modelos, SAI, 'piloto', pesos=PESOS); exporta(modelos, os.path.join(SAI, 'leve'), 'piloto', leve=.35, pesos=PESOS)
ARQ = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if ARQ:
    COR = dict(calca=(.035, .037, .045), camisa=(.03, .032, .04), manga=(.03, .032, .04), branca=(.6, .58, .55), faixa=(.55, .02, .015), colete=(.02, .021, .024), traco=(.45, .43, .36), correia=(.012, .012, .013), gola=(.02, .02, .022), casco=(.02, .021, .025), casco2=(.55, .54, .5), detalhe=(.65, .06, .015), forro=(.008, .008, .008), oculos=(.02, .02, .02), lente=(.5, .12, .02), tenis=(.12, .06, .035), sola=(.035, .025, .018), cadarco=(.5, .48, .42), luva=(.015, .015, .018), mochila=(.03, .035, .05))
    ce = bpy.context.scene; W = bpy.data.worlds.new('w'); ce.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .68, 1); mats = {}
    for pc in modelos['piloto'][0]:
        for m, ob, _ in pc.itens:
            if m not in mats: k = mats[m] = bpy.data.materials.new(m); k.use_nodes = True; b_ = k.node_tree.nodes['Principled BSDF']; b_.inputs['Base Color'].default_value = (*COR.get(m, (.5, 0, .5)), 1); b_.inputs['Roughness'].default_value = .25 if m in ('casco', 'casco2', 'detalhe', 'lente') else .85
            ob.data.materials.clear(); ob.data.materials.append(mats[m]); ob.data.shade_smooth() if _ > 170 else None; ob.location = {'tenis': TOR, 'mao': (.75, .1, 1.0)}.get(pc.nome, (0, 0, 0)); ob.hide_render = pc.nome == 'mochila'
    sol_ = bpy.data.lights.new('s', 'SUN'); sol_.energy = 3; sol_.angle = .1; so = bpy.data.objects.new('s', sol_); so.rotation_euler = (.7, .3, .6); ce.collection.objects.link(so); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); ce.collection.objects.link(cam); ce.camera = cam
    ce.render.engine = 'CYCLES'; ce.cycles.samples = 48; ce.cycles.use_denoising = True; ce.view_settings.view_transform = 'Standard'; ce.render.resolution_x, ce.render.resolution_y = 700, 900
    try: pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; ce.cycles.device = 'GPU'
    except Exception as x: print('sem placa', x)
    for i, (p, a, l) in enumerate([((1.6, 3.4, 1.5), (.05, 0, .98), 60), ((-2.2, -3, 1.7), (0, 0, .98), 60), ((.45, .85, 1.78), (0, 0, 1.68), 70), ((.95, .5, 1.3), (.75, .07, 1.01), 80)]):
        cam.location = p; cam.rotation_euler = (V(a) - V(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = l; ce.render.filepath = f'{ARQ[0]}-{i}.png'; bpy.ops.render.render(write_still=True)
