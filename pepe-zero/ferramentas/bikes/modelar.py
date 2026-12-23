"""Rodas, garfos, traseiras e pecas comuns das bikes; os quadros e a exportacao ficam em quadros.py.
Os pontos dos quadros foram medidos em fotos de perfil postas na escala do jogo (eixos das rodas em u = -.61 e .61); A() encaixa cada um na caixa de direcao e no movimento central do jogo."""
import sys, os, math; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from base import *
limpa()
SAI = os.path.join(AQUI, '..', '..', 'public', 'arte', 'bikes')
ANG, TOPO, MC, EIXO = .471, (.244, .98), (-.17, .35), -.61
DIR = (math.sin(ANG), -math.cos(ANG)); no_eixo = lambda d, f=0: (TOPO[0] + DIR[0] * d + f * math.cos(ANG), TOPO[1] + DIR[1] * d + f * math.sin(ANG)); BASE = no_eixo(.125)

def afim(bb, topo, base):
    """Leva os pontos da foto para o jogo, casando movimento central e as duas pontas da caixa de direcao."""
    m = Matrix(((*bb, 1), (*topo, 1), (*base, 1))).inverted(); a = m @ V((MC[0], TOPO[0], BASE[0])); b = m @ V((MC[1], TOPO[1], BASE[1])); return lambda u, y: (u * a.x + y * a.y + a.z, u * b.x + y * b.y + b.z)
def tr(A, L, x=0): return [(p[4] if len(p) > 4 else x, *A(p[0], p[1]), p[2], p[3]) for p in L]
def pino(p, u, y, r, x0, x1, mat='preto', cab='metal'):
    """Eixo de articulacao com cabeca de parafuso dos dois lados."""
    p.add(mat, tubo((x0, u, y), (x1, u, y), r, seg=20, bis=.0015))
    for x, s in ((x0, -1), (x1, 1)): p.add(cab, torno([(0, .0004), (r * .34, .0004), (r * .36, .003), (r * .62, .003), (r * .72, .002), (r * .74, -.001), (0, -.001)], (x, u, y), (s, 0, 0), 18))
def paraf(p, c, eixo, r=.0032, mat='metal'): p.add(mat, torno([(0, .0012), (r * .5, .0012), (r * .55, .003), (r * .9, .003), (r, .002), (r, -.002), (0, -.002)], c, eixo, 10))
def engr(c, r, n, x, esp, furo, dente=.0045):
    q = []
    for k in range(n):
        a = 2 * math.pi * k / n; d = 2 * math.pi / n
        q += [(c[0] + math.cos(a + d * f) * (r + h), c[1] + math.sin(a + d * f) * (r + h)) for f, h in ((-.28, -dente * .5), (-.12, dente * .5), (.12, dente * .5), (.28, -dente * .5))]
    return chapa([q] + ([circ(c, furo, 20)] if furo else []), x, esp, 0)
desl = lambda pc, o: [move(m, Matrix.Translation(-V((0, *o)))) for _, m, _ in pc.itens]

# ---------- rodas: origem no cubo
def roda(R, tras, cassete=None):
    p = Peca('roda'); P, rt = R - .036, .0308
    p.add('pneu', torno([(P + math.cos(a) * rt, math.sin(a) * rt) for a in [-2.35 + 4.7 * k / 15 for k in range(16)]], seg=72), 70)
    vs, fs = [], []
    def cravo(a, f, c, w, h, giro=0):
        rc = P + math.cos(f) * rt; n = V((math.sin(f), math.cos(f) * math.cos(a), math.cos(f) * math.sin(a))); t = V((0, -math.sin(a), math.cos(a))); l = n.cross(t); t, l = t * math.cos(giro) + l * math.sin(giro), l * math.cos(giro) - t * math.sin(giro); o = V((math.sin(f) * rt, rc * math.cos(a), rc * math.sin(a))); b = len(vs)
        for e, z in ((1, -.002), (.8, h)): vs.extend(o + n * z + t * (i * c * e / 2) + l * (j * w * e / 2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)))
        fs.extend(((b + 4, b + 5, b + 6, b + 7), *((b + k, b + (k + 1) % 4, b + 4 + (k + 1) % 4, b + 4 + k) for k in range(4))))
    N = round(R * 176)
    for i in range(N):
        a = 2 * math.pi * i / N; d = 2 * math.pi / N
        if i % 2: [cravo(a, s * .2, .019, .009, .0052) for s in (-1, 1)]
        else: [cravo(a, s * .33, .014, .0105, .005, s * .25) for s in (-1, 1)]
        if i % 2 == 0: [cravo(a + d * .5, s * .68, .013, .008, .0046, -s * .3) for s in (-1, 1)]
        for s in (-1, 1): cravo(a + d * .2, s * (1.06 if i % 2 else 1.0), .0185, .009, .0058)
    p.add('cravo', arruma(malha(vs, fs)), 20)
    A = P - .021 # aro com parede dupla
    p.add('preto', torno([(A + .003, -.0165), (A + .003, -.0135), (A - .004, -.012), (A - .006, 0), (A - .004, .012), (A + .003, .0135), (A + .003, .0165), (A - .006, .0162), (A - .02, .0115), (A - .0235, .006), (A - .0235, -.006), (A - .02, -.0115), (A - .006, -.0162)], seg=72, fecha=True), 40)
    for s in (-1, 1): # adesivos do aro
        for k in range(3):
            v2, f2 = [], []
            for i in range(15):
                a = k * 2.094 + .3 + 1.2 * i / 14
                for r, x in ((A - .0078, .0159), (A - .0185, .0125)): v2.append((s * x, r * math.cos(a), r * math.sin(a)))
            p.add('aro', arruma(malha(v2, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) if s < 0 else (2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(14)])))
    p.add('metal', tubo((.0, A + .004 - .03, 0), (0, A - .07, 0), .0028, .0022, 8)) # valvula
    esq, dir = -.034, .026 if tras else .034
    p.add('bronze', torno([(0, esq - .011), (.012, esq - .011), (.0215, esq - .009), (.0215, esq - .004), (.029, esq - .002), (.0295, esq + .001), (.017, esq + .008), (.0145, 0), (.017, dir - .008), (.0295, dir - .001), (.029, dir + .002), (.017, dir + .008), (.012, dir + .02), (0, dir + .02)], seg=28))
    for i in range(28):
        l = i % 2; a = 2 * math.pi * i / 28; d = a + (.95 if i % 4 < 2 else -.95); p.add('raio', tubo(((dir if l else esq), math.cos(d) * .0265, math.sin(d) * .0265), ((.003 if l else -.003), math.cos(a) * (A - .022), math.sin(a) * (A - .022)), .00105, seg=4)); p.add('metal', tubo(((.0035 if l else -.0035), math.cos(a) * (A - .034), math.sin(a) * (A - .034)), ((.003 if l else -.003), math.cos(a) * (A - .021), math.sin(a) * (A - .021)), .0019, seg=5))
    # disco: pista furada em onda, aranha escura
    X = -.056; rd = .1 if not tras else .092; onda = [((rd - .0012 * (1 - math.cos(12 * 2 * math.pi * k / 96))) * math.cos(2 * math.pi * k / 96), (rd - .0012 * (1 - math.cos(12 * 2 * math.pi * k / 96))) * math.sin(2 * math.pi * k / 96)) for k in range(96)]
    den = [((rd - .0165 + .0016 * math.cos(12 * 2 * math.pi * k / 72)) * math.cos(2 * math.pi * k / 72), (rd - .0165 + .0016 * math.cos(12 * 2 * math.pi * k / 72)) * math.sin(2 * math.pi * k / 72)) for k in range(72)]
    p.add('disco', chapa([onda, den] + [circ((r * math.cos(a), r * math.sin(a)), .0021, 6) for k in range(24) for a, r in [(2 * math.pi * k / 24, rd - (.006 if k % 2 else .0105))]], X, .0019, 0))
    for k in range(6): a = 2 * math.pi * k / 6; q = lambda r, g: (X, r * math.cos(a + g), r * math.sin(a + g)); p.add('preto', varre([(*q(.018, 0), .0065, .0014), (*q(.045, .22), .0042, .0013), (*q(rd - .013, .42), .0065, .0012)], 8, 8, 4))
    p.add('preto', torno([(0, -.0015), (.023, -.0015), (.0235, .0015), (0, .003)], (X, 0, 0), (-1, 0, 0), 24)); [paraf(p, (X - .002, .0165 * math.cos(k * 1.047), .0165 * math.sin(k * 1.047)), (-1, 0, 0), .0028) for k in range(6)]
    if tras:
        L = cassete
        for i, n in enumerate(L): p.add('preto' if len(L) > 9 and i > 7 else 'cassete', engr((0, 0), n * .00203, n, .0335 + i * .0036 * (11 / len(L)), .0018, max(.012, n * .00203 - .0125)))
        p.add('preto', torno([(0, .03), (.0155, .03), (.0155, .073), (.011, .075), (0, .075)], seg=20))
    return p

# ---------- pecas comuns
def pedivela(coroa=32, claro=False):
    p = Peca('pedivela'); r = coroa * .00203; braco = 'metal' if claro else 'bronze'
    p.add('preto', engr((0, 0), r, coroa, .052, .0032, r - .011)); q = []
    for k in range(4): a = k * math.pi / 2 + .5; p.add('preto', varre([(.055, 0, 0, .012, .004), (.054, math.cos(a) * r * .55, math.sin(a) * r * .55, .0062, .0032), (.052, math.cos(a) * (r - .007), math.sin(a) * (r - .007), .0075, .002)], 8, 10, 4)); paraf(p, (.054, math.cos(a) * (r - .009), math.sin(a) * (r - .009)), (1, 0, 0), .0042)
    p.add('preto', tubo((-.06, 0, 0), (.06, 0, 0), .0145, seg=24)); [p.add('preto', torno([(.0145, 0), (.0225, 0), (.0235, .0015), (.0235, .0085), (.0215, .01), (.0145, .01)], (s * .042, 0, 0), (s, 0, 0), 28)) for s in (-1, 1)]
    for s in (-1, 1):
        p.add(braco, varre([(s * .066, s * .012, 0, .0125, .008), (s * .067, 0, 0, .0185, .0095), (s * .069, -s * .03, 0, .0155, .0085), (s * .073, -s * .09, 0, .0118, .0072), (s * .077, -s * .145, 0, .0112, .007), (s * .078, -s * .165, 0, .0145, .0075), (s * .078, -s * .1775, 0, .0105, .0065)], 26, 18, 3.2), 50)
        p.add('preto', torno([(0, .001), (.0065, .001), (.007, .003), (.0115, .0035), (.0125, .0015), (.0125, -.002), (0, -.002)], (s * .0765, 0, 0), (s, 0, 0), 20)); p.add('metal', tubo((s * .083, -s * .165, 0), (s * .089, -s * .165, 0), .0062, seg=14))
    return p
def pedal():
    p = Peca('pedal'); cx = lambda x, u: (u, x); borda = [(-.05, -.034), (-.04, -.046), (.04, -.046), (.05, -.034), (.052, 0), (.05, .034), (.04, .046), (-.04, .046), (-.05, .034), (-.052, 0)]
    furos = [[(s * .012, -.036), (s * .012, .036), (s * .036, .036), (s * .04, .028), (s * .04, -.028), (s * .036, -.036)] for s in (-1, 1)]
    o = chapa([borda] + furos, 0, .015, .002, 2); move(o, Matrix(((0, 1, 0, 0), (0, 0, 1, 0), (1, 0, 0, -.004)) + ((0, 0, 0, 1),))); arruma(o); p.add('preto', o)
    p.add('preto', tubo((-.05, 0, -.004), (.05, 0, -.004), .0095, seg=14)); [p.add('metal', tubo((a, b, z), (a, b, z + d), .0017, seg=6)) for a in (-.041, .041) for b in (-.043, -.022, .022, .043) for z, d in ((.003, .005), (-.011, -.005))]; [p.add('metal', tubo((a, b, .003), (a, b, .008), .0017, seg=6)) for a in (0,) for b in (-.043, .043)]
    return p
def guidao():
    """No referencial da direcao: (x, frente, ao longo do eixo)."""
    p = Peca('guidao'); [p.add('bronze', varre([(0, .046, .036, .0159, .0159), (s * .035, .046, .036, .0159, .0159), (s * .062, .045, .0375, .0145, .0145), (s * .125, .037, .049, .0118, .0118), (s * .175, .026, .0565, .0112, .0112), (s * .25, .008, .0585, .0111, .0111), (s * .4, -.022, .06, .0111, .0111)], 40, 16)) for s in (-1, 1)]
    for s in (-1, 1):
        a, b = V((s * .285, -.0005, .0588)), V((s * .404, -.0225, .06)); e = b - a; n = 15; pr = [(0, 0), (.0155, 0)]
        for i in range(n): pr += [(.0158, e.length * (i + .1) / n), (.0171, e.length * (i + .25) / n), (.0171, e.length * (i + .75) / n), (.0158, e.length * (i + .9) / n)]
        p.add('plastico', torno(pr + [(.0155, e.length), (0, e.length)], a, e, 20), 25)
        for c, d in ((a, -1), (b, 1)): p.add('preto', torno([(0, -.001), (.0178, -.001), (.0186, 0), (.0186, .0065), (.0178, .0075), (0, .0075)], c, e * d, 24))
        paraf(p, a + V((-s * .004, .012, -.0145)), (0, .6, -1), .0028)
        # cilindro do freio: abracadeira, corpo, reservatorio e mangueira
        c = V((s * .232, .0125, .058)); p.add('preto', torno([(.0112, -.006), (.0165, -.006), (.0172, -.005), (.0172, .005), (.0165, .006), (.0112, .006)], c, (s, -.18, 0), 22)); p.add('preto', funde([varre([(s * .238, .036, .054, .0095, .0095), (s * .21, .044, .054, .011, .0105), (s * .175, .05, .054, .0095, .0095), (s * .155, .0525, .054, .007, .007)], 14, 14, 2.6), varre([(s * .232, .02, .056, .008, .008), (s * .23, .04, .054, .008, .009)], 6, 12), varre([(s * .222, .043, .062, .0075, .009), (s * .185, .05, .062, .007, .0085)], 8, 12, 3)], .0013, 3, 900)); p.add('metal', tubo((s * .157, .0525, .054), (s * .146, .0535, .054), .0045, .0036, 10))
        paraf(p, (s * .232, .005, .0755), (0, -.2, 1), .003)
    # alavanca de marcha embaixo, do lado direito
    p.add('preto', funde([caixa((.214, .014, .036), (.034, .034, .016), .005), tubo((.214, .008, .05), (.214, .012, .036), .007)], .0015, 3, 500)); p.add('plastico', varre([(.206, .0, .031, .0022, .006), (.2, -.016, .03, .002, .0075), (.196, -.028, .032, .002, .009)], 10, 10, 3)); p.add('metal', varre([(.224, .026, .031, .0018, .005), (.214, .038, .03, .0018, .006), (.202, .042, .03, .0018, .005)], 8, 8, 3))
    return p
def manete():
    p = Peca('manete'); p.add('preto', funde([varre([(0, 0, 0, .0062, .0055), (.012, .012, -.001, .006, .0055), (.032, .022, -.003, .0052, .005), (.075, .019, -.007, .0052, .0042), (.11, .0115, -.0095, .0055, .004), (.128, .0085, -.01, .006, .004), (.134, .011, -.01, .0045, .0035)], 30, 12, 2.6), esfera((0, 0, 0), .0075)], .0011, 2, 800)); p.add('metal', tubo((0, 0, -.0085), (0, 0, .0085), .003, seg=10)); return p

# ---------- traseira
def cambio(p, RA, grande):
    K = (EIXO, RA); g = K[0] - .004, K[1] - (.088 if grande else .072); b = (g[0] + .012, g[1] - (.1 if grande else .088)); X = .052
    p.add('metal', varre([(.079, K[0], K[1] - .004, .011, .003), (.08, K[0] - .006, K[1] - .026, .009, .003)], 6, 10, 4))
    p.add('preto', funde([tubo((.074, K[0] - .006, K[1] - .028), (.094, K[0] - .006, K[1] - .028), .0125, bis=.002), varre([(.087, K[0] - .006, K[1] - .03, .012, .008), (.086, K[0] + .004, K[1] - .055, .012, .0085), (.078, g[0] + .004, g[1] + .008, .013, .009)], 12, 14, 3), tubo((.06, *g), (.088, *g), .0165, bis=.003)], .0018, 4, 1100))
    p.add('metal', torno([(0, .001), (.009, .001), (.0115, 0), (.0115, -.002), (0, -.002)], (.0885, *g), (1, 0, 0), 20)); [p.add('preto', chapa([biela([(*g, .0125), (*b, .0125)]), biela([((g[0] * .68 + b[0] * .32), (g[1] * .68 + b[1] * .32), .0045), ((g[0] * .3 + b[0] * .7), (g[1] * .3 + b[1] * .7), .0045)], 4)], X + d, .002, .0005)) for d in (-.0065, .0065)]
    for c in (g, b): p.add('plastico', engr(c, .0195, 11, X, .0035, 0)); pino(p, *c, .0045, X - .0075, X + .0078, 'metal')
    # corrente: elo por elo, da coroa ao cassete e de volta pelas roldanas
    rc, rk = .065, (.057 if grande else .045); arco = lambda c, r, a, b, n: [(c[0] + r * math.cos(math.radians(a + (b - a) * i / n)), c[1] + r * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]
    Q = arco(MC, rc, -100, 92, 14) + arco(K, rk, 92, 285, 14) + arco(g, .0205, 55, -55, 5) + arco(b, .0205, 125, 262, 7); Q.append(Q[0]); vs, fs, i, resto, k = [], [], 0, 0, 0
    for a, c in zip(Q, Q[1:]):
        L = math.dist(a, c)
        while resto < L:
            f = resto / L; o = V((X, a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f)); t = V((0, c[0] - a[0], c[1] - a[1])).normalized(); n = V((0, -t.z, t.y)); w = .0036 if k % 2 else .0024; m = len(vs)
            for u, h in ((-.0085, .0024), (-.0055, .0043), (.0055, .0043), (.0085, .0024), (.0085, -.0024), (.0055, -.0043), (-.0055, -.0043), (-.0085, -.0024)): vs.extend((o + t * u + n * h + V((-w, 0, 0)), o + t * u + n * h + V((w, 0, 0))))
            fs.extend([tuple(m + 2 * j for j in range(8)), tuple(m + 2 * j + 1 for j in range(8))] + [(m + 2 * j, m + 2 * j + 1, m + 2 * ((j + 1) % 8) + 1, m + 2 * ((j + 1) % 8)) for j in range(8)]); resto += .0127; k += 1
        resto -= L
    p.add('corrente', arruma(malha(vs, fs)))
def pinca(p, c, giro, mangueira):
    """Pinca de freio abracando o disco em x = -.056."""
    q = Quaternion((1, 0, 0), giro).to_matrix(); f = lambda x, u, y: V(c) + q @ V((x, u, y))
    p.add('preto', funde([caixa(f(-.014, 0, 0), (.016, .058, .03), .006, q), caixa(f(.014, 0, 0), (.014, .052, .028), .006, q), caixa(f(0, 0, .016), (.036, .034, .01), .003, q), tubo(f(-.022, .008, 0), f(.0, .008, 0), .012), tubo(f(-.012, .034, -.002), f(-.002, .034, -.002), .0065), tubo(f(-.012, -.034, -.002), f(-.002, -.034, -.002), .0065)], .0016, 3, 1100)); p.add('metal', torno([(0, .001), (.0075, .001), (.0085, 0), (.0085, -.002), (0, -.002)], f(-.0225, .008, 0), (-1, 0, 0), 16)); [paraf(p, f(-.0125, s * .034, -.002), (-1, 0, 0), .004) for s in (-1, 1)]; p.add('preto', fio([f(-.014, -.024, .012)] + mangueira, .0025, 26))
def ponteira(s, RA, x=.079): return [tubo((s * (x - .008), EIXO, RA), (s * (x + .006), EIXO, RA), .0165, bis=.002)]
def traseira(nome, RA, pivo, alto, H, cs, ss, cor_cs, cor_ss, grande, voxel=.0023):
    """Braco de baixo (gira no quadro e leva a roda) e tirante (vai do ponto H ate o link). Volta as duas pecas."""
    p, q = Peca('balanca'), Peca('tirante'); L, T = [], []; horst = abs(H[0] - EIXO) > .03
    for s in (-1, 1):
        L.append(varre([(s * c[4], *c[:4]) for c in cs], 34, 16, 3)); T.append(varre([(s * c[4], *c[:4]) for c in ss], 34, 16, 2.6)); T.append(tubo((s * (alto[2] - .008), *alto[:2]), (s * (alto[2] + .008), *alto[:2]), .0135))
        (T if horst else L).append(tubo((s * .071, EIXO, RA), (s * .085, EIXO, RA), .0165, bis=.002)); e = .0135 if horst else .0125
        if horst: T.append(varre([(s * .078, EIXO, RA, .012, .006), (s * .077, H[0], H[1], .0115, .006)], 6, 12, 3)); L.append(tubo((s * .064, *H), (s * .0705, *H), e)); pino(p, *H, .0075, *sorted((s * .064, s * .085)))
        elif abs(H[1] - RA) > .01: L.append(varre([(s * .078, EIXO, RA, .013, .006), (s * .078, *H, .0125, .006)], 6, 12, 3)); T.append(tubo((s * .0665, *H), (s * .0735, *H), e)); pino(p, *H, .0075, *sorted((s * .066, s * .0855)))
        else: T.append(tubo((s * .0865, *H), (s * .092, *H), .0155, bis=.001))
    L.append(tubo((-.036, *pivo), (.036, *pivo), .0175)); L.append(varre([(-cs[1][4], cs[1][0], cs[1][1], .013, .012), (cs[1][4], cs[1][0], cs[1][1], .013, .012)], 8, 14))
    p.add(cor_cs, funde(L, voxel, 4, 5500)); q.add(cor_ss, funde(T, voxel, 4, 5500)); X = .0925 if not horst and abs(H[1] - RA) < .01 else .0865
    pino(p, *pivo, .0105, -.04, .04); [pino(q, alto[0], alto[1], .0085, s * alto[2] - .0095, s * alto[2] + .0095) for s in (-1, 1)]; p.add('preto', tubo((-X, EIXO, RA), (X, EIXO, RA), .0075, seg=14)); [p.add('preto', torno([(0, .001), (.004, .001), (.0045, .004), (.0095, .004), (.0115, .002), (.0115, -.003), (0, -.003)], (s * X, EIXO, RA), (s, 0, 0), 20)) for s in (-1, 1)]
    if nome != 'stinky': p.add('plastico', funde([varre([(c[4], c[0], c[1] + c[2] * .35, c[2] * .95, c[3] + .0022) for c in cs[1:-1]], 20, 14, 3)], .002, 3, 900)) # protetor da corrente
    cambio(p, RA, grande); m = lambda f: (EIXO + (alto[0] - EIXO) * f, RA + (alto[1] - RA) * f); pinca(q, (-.056, EIXO + .066, RA + .058), -.72, [(-.079, EIXO + .11, RA + .08), (-.074, m(.6)[0], m(.6)[1] + .016), (-.058, m(.95)[0], m(.95)[1] + .014)])
    desl(p, pivo); desl(q, H); return p, q

# ---------- garfos, no referencial da direcao (x, frente, eixo)
def garfo(R, dupla, cor_coroa='preto'):
    F, xs = .045, .07 if dupla else .066; Y0 = -.719 + (R - .36) / math.cos(ANG); d, l = Peca('direcao'), Peca('baixo'); rh = .02 if dupla else .0178; topo = -.375 if dupla else -.41; arco = Y0 + R + .016
    if dupla:
        for y, h in ((.006, .012), (-.148, .0165)): d.add(cor_coroa, funde([tubo((0, 0, y - h), (0, 0, y + h), .0255), varre([(-xs, F, y, h * .95, .015), (-.03, .028, y, h * .8, .017), (0, .012, y, h * .85, .02), (.03, .028, y, h * .8, .017), (xs, F, y, h * .95, .015)], 26, 14, 3.2)] + [tubo((s * xs, F, y - h), (s * xs, F, y + h), .0272) for s in (-1, 1)], .0021, 5, 3200)); [paraf(d, (s * (xs + .0275), F - .008, y + e), (s, 0, 0), .0036) for s in (-1, 1) for e in ((-.007, .007) if h > .013 else (0,))]
        for s in (-1, 1): d.add('haste', torno([(0, 0), (rh, 0), (rh, .49), (rh - .002, .492), (0, .492)], (s * xs, F, -.47), (0, 0, 1), 28)); d.add('preto', torno([(0, 0), (.0205, 0), (.0205, .004), (.017, .007), (0, .007)], (s * xs, F, .022), (0, 0, 1), 24)); d.add('azul' if s > 0 else 'laranja', torno([(0, 0), (.0115, 0), (.0112, .007), (.009, .0085), (0, .0085)], (s * xs, F, .029), (0, 0, 1), 18)); d.add('plastico', torno([(.0205, 0), (.0235, .0), (.0235, .016), (.0205, .016)], (s * xs, F, -.19), (0, 0, 1), 20, True))
    else:
        d.add(cor_coroa, funde([torno([(0, -.166), (.024, -.166), (.0265, -.16), (.0265, -.14), (.022, -.128), (0, -.128)], (0, 0, 0), (0, 0, 1), 28), varre([(-xs, F, -.158, .014, .02), (-.034, .03, -.15, .0145, .019), (0, .014, -.147, .0165, .02), (.034, .03, -.15, .0145, .019), (xs, F, -.158, .014, .02)], 28, 14, 2.8)] + [tubo((s * xs, F, -.186), (s * xs, F, -.137), .0238, .0245) for s in (-1, 1)], .0021, 6, 3400))
        for s in (-1, 1): d.add('haste', torno([(0, 0), (rh, 0), (rh, .3), (0, .3)], (s * xs, F, -.47), (0, 0, 1), 28)); d.add('azul' if s > 0 else 'preto', torno([(0, 0), (.0165, 0), (.0165, .004), (.0135, .0095), (0, .0095)], (s * xs, F, -.1375), (0, 0, 1), 22))
    a, b = (.0288, .0225) if dupla else (.0252, .019); L = []
    for s in (-1, 1): L += [varre([(s * xs, F, topo, a, a), (s * xs, F, topo - .05, a, a), (s * xs, F, topo - .09, a * .93, a * .93), (s * xs, F, (topo + Y0) / 2, (a + b) / 2, (a + b) / 2), (s * xs, F, Y0 + .05, b, b), (s * (xs + .001), F, Y0 + .012, b * 1.02, b * .9), (s * (xs + .002), F - .002, Y0 - .016, .015, .0125)], 40, 18), tubo((s * (xs - .013), F, Y0), (s * (xs + .015), F, Y0), .0165)]
    L.append(varre([(-xs, F + .012, topo - .035, .013, .018), (-xs * .93, F + .024, arco - .032, .0115, .0125), (-xs * .55, F + .031, arco - .002, .0115, .0125), (0, F + .034, arco + .009, .0125, .0145), (xs * .55, F + .031, arco - .002, .0115, .0125), (xs * .93, F + .024, arco - .032, .0115, .0125), (xs, F + .012, topo - .035, .013, .018)], 44, 14, 2.8)); L += [tubo((-xs + .0, F - .024, Y0 + y), (-xs + .012, F - .034, Y0 + y), .008) for y in (.052, .106)]
    l.add('garfo', funde(L, .0023, 6, 9500), 0)
    for s in (-1, 1): l.add('preto', torno([(rh + .0004, 0), (a * 1.015, 0), (a * 1.015, .005), (rh + .004, .0095), (rh + .0004, .0095)], (s * xs, F, topo - .002), (0, 0, 1), 28, True)); l.add('metal', tubo((s * (xs + .012), F, Y0), (s * (xs + .0185), F, Y0), .0095, seg=20, bis=.0015)); l.add('metal' if s < 0 else 'laranja', torno([(0, 0), (.0085, 0), (.0085, .004), (.0065, .009), (0, .009)], (s * (xs + .002), F - .002, Y0 - .0145), (0, 0, -1), 14))
    pinca(l, (-.056, F - .062, Y0 + .078), 1.5, [(-.09, F - .058, Y0 + .16), (-.096, F - .034, Y0 + .27), (-.092, F - .02, topo + .0)]); return d, l
def frente_quadro(p, cor='preto'):
    """Caixas do movimento de direcao."""
    p.add('preto', torno([(0, 0), (.0275, 0), (.0275, .004), (.021, .012), (0, .012)], (0, *no_eixo(-.001)), (0, -DIR[0], -DIR[1]), 28)); p.add('preto', torno([(0, 0), (.0325, 0), (.0325, .005), (.029, .009), (0, .009)], (0, *no_eixo(.128)), (0, *DIR), 28))
def mesa(d, dupla):
    """Mesa curta. Na dupla, presa direto na coroa de cima."""
    q = Quaternion((1, 0, 0), 0).to_matrix(); L = [varre([(-.0255, .046, .036, .0215, .0215), (.0255, .046, .036, .0215, .0215)], 6, 20, 2.6)]
    if dupla: L += [varre([(s * .019, .012, .02, .008, .008), (s * .019, .03, .03, .0095, .008), (s * .017, .046, .036, .013, .008)], 10, 12, 3) for s in (-1, 1)] + [caixa((0, .012, .021), (.052, .034, .008), .002)]; [paraf(d, (s * .019, .004, .026), (0, 0, 1), .0042) for s in (-1, 1)]
    else: L += [tubo((0, 0, .017), (0, 0, .057), .0192), varre([(0, 0, .037, .0165, .018), (0, .02, .037, .0125, .0155), (0, .046, .036, .0165, .021)], 12, 16, 3)]; d.add('preto', torno([(0, .011), (.0185, .011), (.0185, .0167), (0, .0167)], (0, 0, 0), (0, 0, 1), 26)); d.add('metal', torno([(0, .0572), (.0165, .0572), (.0175, .058), (.0165, .0615), (.006, .0615), (.0055, .0595), (0, .0595)], (0, 0, 0), (0, 0, 1), 24)); [paraf(d, (s * .011, -.0185, y), (0, -1, 0), .003) for s in (-1, 1) for y in (.026, .048)]
    d.add('preto', funde(L, .0017, 4, 2200)); d.add('bronze', varre([(-.0235, .0585, .036, .0185, .0095), (.0235, .0585, .036, .0185, .0095)], 4, 20, 3.4)); [paraf(d, (s * .0165, .0685, .036 + e * .0125), (0, 1, 0), .003) for s in (-1, 1) for e in (-1, 1)]
def cabos(d, dupla):
    fim = -.2 if dupla else -.3; d.add('preto', fio([(-.146, .0535, .054), (-.09, .098, .064), (-.01, .128, .03), (-.058, .118, -.08), (-.088, .085, -.2), (-.092, .065, fim - .1)], .0025, 40)); d.add('preto', fio([(.146, .0535, .054), (.09, .1, .062), (.01, .118, .026), (-.03, .09, -.05), (-.032, .03, -.092)], .0025, 36)); d.add('preto', fio([(.2, .026, .036), (.12, .078, .03), (.03, .1, -.0), (.03, .07, -.06), (.031, .02, -.095)], .0022, 34))
def placa(d):
    """Placa de prova, so na Kona. Presa no guidao e na coroa com abracadeiras."""
    vs, fs, N = [], [], 14
    for f in (0, .0022):
        for j in range(N + 1):
            for i in range(N + 1):
                a, b = 2 * i / N - 1, 2 * j / N - 1; k = 1 - .12 * (a * b) ** 2; vs.append((a * .088 * k * (1 - .1 * (b < 0) * b * b), .118 - .014 * a * a + f + .012 * b, -.05 + b * .084 * k))
    n = (N + 1) ** 2; q = lambda i, j: j * (N + 1) + i
    for j in range(N):
        for i in range(N): fs += [(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)), tuple(n + z for z in (q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)))]
    B = [q(i, 0) for i in range(N)] + [q(N, j) for j in range(N)] + [q(i, N) for i in range(N, 0, -1)] + [q(0, j) for j in range(N, 0, -1)]; fs += [(B[k], B[(k + 1) % len(B)], n + B[(k + 1) % len(B)], n + B[k]) for k in range(len(B))]
    d.add('placa', arruma(malha(vs, fs)), 40); [d.add('plastico', fio([(s * .055, .132, .012), (s * .055, .095, .02), (s * .057, .06, .055), (s * .057, .03, .038)], .0016, 12, 5)) for s in (-1, 1)]

# ---------- selim, canote e amortecedores
def selim(p, c, cano, dropper):
    s = V((0, c[0] - .012, c[1] + .055)); # alto o bastante para o pneu nao encostar com a suspensao no fundo
    t = V((0, *cano)); e = (s - t).normalized()
    p.add('preto', torno([(0, -.012), (.0205, -.012), (.0212, -.011), (.0212, .003), (.0195, .0045), (0, .0045)], t, e, 28)); p.add('preto', varre([(-.013, *(t - V((0, .023, 0)))[1:], .0065, .006), (.013, *(t - V((0, .023, 0)))[1:], .0065, .006)], 4, 12, 3)); paraf(p, t + V((.0135, -.023, 0)), (1, 0, 0), .0036)
    if dropper: m = t.lerp(s, .5); p.add('preto', tubo(t, m, .0155, seg=26)); p.add('preto', torno([(0, 0), (.018, 0), (.0185, .002), (.0185, .013), (.0165, .016), (0, .016)], m, e, 26)); p.add('bronze', tubo(m, s, .0127, seg=24))
    else: p.add('bronze', tubo(t, s, .0145, seg=26))
    p.add('preto', funde([tubo(s - e * .022, s + e * .002, .0165), varre([(-.026, s.y, s.z + .009, .008, .017), (.026, s.y, s.z + .009, .008, .017)], 8, 14, 3)], .0018, 4, 700)); [p.add('metal', fio([(k * .021, s.y + .135, s.z + .031), (k * .022, s.y + .1, s.z + .016), (k * .022, s.y + .04, s.z + .011), (k * .022, s.y - .045, s.z + .011), (k * .03, s.y - .085, s.z + .027), (k * .034, s.y - .1, s.z + .036)], .0035, 24, 8)) for k in (-1, 1)]
    P = catmull([(.158, .012, .031, .02), (.15, .0185, .036, .024), (.11, .021, .039, .026), (.05, .026, .0385, .024), (0, .038, .039, .024), (-.045, .058, .043, .024), (-.085, .07, .0485, .024), (-.115, .066, .0525, .021), (-.13, .045, .053, .016)], 40); vs, fs, M = [], [], 18
    for u, w, h, q in P:
        for k in range(M): g = 2 * math.pi * k / M; ca, sa = math.cos(g), math.sin(g); x = w * math.copysign(abs(ca) ** .7, ca); vs.append((x, s.y + u, s.z + h - q * abs(ca) ** 3.2 + (.0035 * abs(sa) if sa > 0 else -.019 * abs(sa)) - .0028 * math.exp(-(x / .011) ** 2) * (sa > 0)))
    for i in range(len(P) - 1): fs += [(i * M + k, i * M + (k + 1) % M, (i + 1) * M + (k + 1) % M, (i + 1) * M + k) for k in range(M)]
    fs += [tuple(range(M)), tuple((len(P) - 1) * M + k for k in range(M))]; p.add('selim', funde([arruma(malha(vs, fs))], .0024, 5, 2600))
def olhal(p, y, larg=.024): p.add('preto', torno([(.0055, -larg / 2), (.0125, -larg / 2), (.0135, -larg / 2 + .001), (.0135, larg / 2 - .001), (.0125, larg / 2), (.0055, larg / 2)], (0, 0, y), (1, 0, 0), 22, True)); pino(p, 0, y, .0062, -larg / 2 - .012, larg / 2 + .012)
def amortecedor(tipo, L):
    """fixo nasce no apoio do quadro e movel nasce no link; os dois apontam um para o outro e deslizam."""
    a, b = Peca('amort_fixo'), Peca('amort_movel'); eixo = (0, 0, 1); g = Peca('mola')
    if tipo == 'mola':
        olhal(a, 0); a.add('preto', torno([(0, .01), (.016, .01), (.0185, .02), (.0185, L * .5), (.0165, L * .52), (0, L * .52)], (0, 0, 0), eixo, 26)); a.add('metal', torno([(.0185, 0), (.034, 0), (.0345, .001), (.0345, .005), (.0185, .007)], (0, 0, L * .13), eixo, 28, True)); olhal(b, 0); b.add('metal', tubo((0, 0, .008), (0, 0, L * .62), .0062, seg=14)); b.add('preto', torno([(0, .012), (.03, .012), (.0335, .0135), (.0335, .018), (.012, .024), (0, .024)], (0, 0, 0), eixo, 26))
        y0, y1, T = L * .13 + .012, L - .025, 6.6; n = 120; pts = [(math.cos(2 * math.pi * T * i / n) * .0285, math.sin(2 * math.pi * T * i / n) * .0285, y0 + (y1 - y0) * min(1, max(0, (i / n - .06) / .88)), .0058, .0058) for i in range(n + 1)]; g.add('preto', varre(pts, 170, 8)); a.add('preto', funde([tubo((0, 0, L * .3), (0, .0, L * .36), .0215), varre([(0, .015, L * .33, .009, .009), (0, .042, L * .36, .009, .009)], 6, 12)], .002, 3, 500)); a.add('ouro', torno([(0, 0), (.0155, 0), (.0165, .002), (.0165, .068), (.0155, .07), (0, .07)], (0, .046, L * .27), eixo, 24)); a.add('laranja', torno([(0, 0), (.0168, 0), (.0168, .007), (0, .007)], (0, .046, L * .27 + .066), eixo, 22))
        return [a, b, g]
    yoke = L > .24; C = L - .075 if yoke else L; r = .0255 # as Stumpjumper usam um garfo entre o link e o amortecedor
    olhal(a, 0); a.add('preto', funde([torno([(0, .006), (.02, .012), (.0235, .02), (.0235, .034), (0, .04)], (0, 0, 0), eixo, 26), varre([(0, 0, .024, .012, .016), (0, -.012, .024, .01, .014)], 4, 12, 3)], .0018, 3, 900)); a.add('preto', torno([(0, .036), (r - .0015, .036), (r, .038), (r, C * .49), (r + .0012, C * .495), (r + .0012, C * .525), (r - .002, C * .54), (.0125, C * .545), (0, C * .545)], (0, 0, 0), eixo, 30)); [a.add('plastico', torno([(r, 0), (r + .0009, .0005), (r + .0009, .0035), (r, .004)], (0, 0, C * f), eixo, 28)) for f in (.27, .43)]; a.add('laranja' if tipo == 'reservatorio' else 'azul', torno([(0, 0), (.0072, 0), (.0072, .009), (.0055, .0105), (0, .0105)], (0, .019, .025), (0, 1, .2), 14)); a.add('metal', tubo((0, -.018, .026), (0, -.029, .029), .0035, seg=10))
    c = L - C; b.add('ouro' if tipo == 'reservatorio' else 'metal', tubo((0, 0, c + .008), (0, 0, c + C * .6), .0118, seg=22)); b.add('preto', torno([(0, 0), (.0145, 0), (.017, .003), (.017, .013), (.0125, .017), (0, .017)], (0, 0, c + .006), eixo, 24))
    if yoke: b.add('segunda', funde([varre([(s * .024, 0, -.004, .011, .005), (s * .023, 0, .03, .0095, .0055), (s * .012, 0, c - .012, .011, .008), (0, 0, c + .004, .013, .012)], 18, 14, 3) for s in (-1, 1)], .0018, 4, 1600)); pino(b, 0, 0, .0068, -.03, .03)
    else: olhal(b, 0)
    if tipo == 'reservatorio': b.add('preto', funde([torno([(0, .0), (.017, .0), (.017, .022), (0, .022)], (0, 0, .012), eixo, 24), varre([(0, -.012, .024, .01, .013), (0, -.046, .026, .011, .014)], 6, 12, 3)], .0018, 3, 700)); b.add('preto', torno([(0, 0), (.0165, 0), (.0178, .002), (.0178, .082), (.0165, .084), (0, .084)], (0, -.05, .008), eixo, 26)); b.add('laranja', torno([(.0178, 0), (.0183, .0004), (.0183, .03), (.0178, .0304)], (0, -.05, .042), eixo, 26)); b.add('azul', torno([(0, 0), (.0085, 0), (.008, .008), (0, .008)], (0, -.05, 0), (0, 0, -1), 16))
    return [a, b]
def biela3(p, L, alto, braco, x, esp, cor, r=(.0165, .0125, .0125), furo=True):
    """Link: chapas dos dois lados unindo pivo, balanca e amortecedor."""
    T = lambda q: (q[0] - L[0], q[1] - L[1]); a, b = T(alto), T(braco); c = lambda *w: (sum(v[0] for v in w) / 3, sum(v[1] for v in w) / 3); m = c((0, 0), a, b)
    for s in (-1, 1):
        o = funde([chapa([biela([(0, 0, r[0]), (*a, r[1])])], s * x, esp, .002), chapa([biela([(0, 0, r[0]), (*b, r[2])])], s * x, esp, .002), chapa([biela([(*a, r[1] * .8), (*b, r[2] * .8)])], s * x, esp, .002)], .0015, 3, 1500); p.add(cor, o)
        pino(p, 0, 0, .0105, s * x - esp * .8, s * x + esp * .8); pino(p, *b, .0075, s * x - esp * .75, s * x + esp * .75)
    p.add('preto', tubo((-x, 0, 0), (x, 0, 0), .009, seg=14))

