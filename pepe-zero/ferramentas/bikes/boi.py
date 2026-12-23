"""Modela o boi (zebu: cupim, barbela, chifre comprido) e os ossos dele. Uso: blender -b -P ferramentas/bikes/boi.py [-- foto]
Pose de repouso: em pe, olhando para a frente. X = direita, Y = frente, Z = cima."""
import sys, os; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from base import *
from mathutils import noise
limpa(); SAI = os.path.join(AQUI, '..', '..', 'public', 'arte', 'boi')
OSSOS = {'corpo': ((0, -.7, 1.1), (0, .5, 1.1), (0, 0, 1)), 'pescoco': ((0, .62, 1.22), (0, 1.14, 1.42), (0, 0, 1)), 'cabeca': ((0, 1.14, 1.42), (0, 1.62, 1.2), (0, 0, 1)), 'rabo1': ((0, -1.0, 1.28), (0, -1.12, .93), (0, -1, 0)), 'rabo2': ((0, -1.12, .93), (0, -1.1, .42), (0, -1, 0))}
for n, s in (('E', -1), ('D', 1)):
    x = s * .17; OSSOS['braco' + n] = ((x, .56, 1.08), (x, .565, .52), (0, 1, 0)); OSSOS['canelaF' + n] = ((x, .565, .52), (x, .57, .1), (0, 1, 0)); OSSOS['coxa' + n] = ((x, -.7, 1.08), (x, -.64, .8), (0, 1, 0)); OSSOS['jarrete' + n] = ((x, -.64, .8), (x, -.86, .52), (0, 1, 0)); OSSOS['canelaT' + n] = ((x, -.86, .52), (x, -.79, .1), (0, 1, 0))
NOMES = list(OSSOS)
def pesa(quais, dureza=6):
    segs = [(NOMES.index(n), V(OSSOS[n][0]), V(OSSOS[n][1])) for n in quais]
    def f(p):
        r = []
        for i, a, b in segs:
            n = NOMES[i]
            if n[-1] in 'ED' and (p.x > 0) != (n[-1] == 'D') and abs(p.x) > .02: continue
            d = b - a; t = max(0, min(1, (p - a).dot(d) / d.length_squared)); k = 1 / (.03 + (p - a - d * t).length * (.62 if n == 'corpo' else 1)) ** dureza; r.append((i, k))
        r = sorted(r, key=lambda q: -q[1])[:4]; s = sum(q[1] for q in r); r = [(i, w / s) for i, w in r if w / s > .03]; s = sum(q[1] for q in r); return [(i, w / s) for i, w in r]
    return f
def onda(p, f, q=0): return noise.noise(V((p.x * f[0] + q, p.y * f[1], p.z * f[2])))
def carne(obs, voxel, tris, forma, alisa):
    o = junta(obs); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = alisa
    ap = lambda q: objeto(bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get()))); f = ap(o); f.data.shade_smooth(); N = [v.normal.copy() for v in f.data.vertices]
    for v, n in zip(f.data.vertices, N): v.co += n * forma(v.co.copy())
    k = sum(len(p.vertices) - 2 for p in f.data.polygons); d = f.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / k); d.use_collapse_triangulate = True; g = ap(f); bpy.data.objects.remove(o); bpy.data.objects.remove(f); g.data.shade_smooth(); return g
corpo = [varre([(0, -1.03, 1.2, .1, .09), (0, -.96, 1.17, .2, .19), (0, -.8, 1.12, .29, .255), (0, -.5, 1.05, .365, .3), (0, -.12, .99, .42, .345), (0, .24, 1.01, .42, .32), (0, .52, 1.09, .37, .25), (0, .74, 1.12, .3, .2), (0, .86, 1.14, .2, .13)], 40, 32, 2.2),
    varre([(0, .58, 1.18, .3, .17), (0, .82, 1.27, .235, .135), (0, 1.02, 1.36, .185, .108), (0, 1.16, 1.42, .15, .098)], 20, 24), esfera((0, .4, 1.5), (.098, .22, .175), 24), esfera((0, .3, 1.42), (.12, .3, .12), 20),
    varre([(0, 1.14, 1.27, .05, .03), (0, 1.0, 1.1, .1, .024), (0, .84, .93, .13, .026), (0, .68, .79, .12, .034), (0, .5, .73, .08, .05), (0, .3, .7, .04, .05)], 28, 14),
    varre([(0, 1.08, 1.44, .12, .09), (0, 1.17, 1.445, .15, .118), (0, 1.29, 1.385, .152, .114), (0, 1.4, 1.32, .132, .09), (0, 1.52, 1.25, .106, .078), (0, 1.61, 1.2, .098, .086), (0, 1.665, 1.165, .07, .074)], 34, 24, 2.3), esfera((0, 1.12, 1.53), (.075, .06, .05), 14)]
for s in (-1, 1):
    corpo += [esfera((s * .1, 1.315, 1.425), (.026, .042, .034), 12), esfera((s * .17, .56, 1.12), (.1, .2, .25), 18), esfera((s * .2, -.72, 1.1), (.1, .22, .22), 18), esfera((s * .15, -.6, 1.33), (.075, .13, .06), 12), esfera((s * .09, -.95, 1.25), (.05, .07, .05), 10)]
    corpo.append(varre([(s * .165, .57, 1.1, .17, .09), (s * .175, .555, .86, .12, .078), (s * .172, .558, .66, .074, .06), (s * .17, .565, .525, .058, .053), (s * .17, .562, .43, .038, .036), (s * .17, .56, .24, .036, .033), (s * .17, .565, .14, .047, .045), (s * .17, .58, .075, .047, .048)], 40, 18))
    corpo.append(varre([(s * .165, -.74, 1.08, .24, .12), (s * .18, -.68, .88, .185, .1), (s * .175, -.74, .72, .11, .068), (s * .17, -.855, .57, .064, .048), (s * .17, -.866, .49, .055, .043), (s * .17, -.83, .32, .039, .036), (s * .17, -.8, .16, .047, .045), (s * .17, -.785, .08, .048, .048)], 44, 18))
def musculo(p):
    r = 0; lado = 1 if p.x > 0 else 4
    if -.45 < p.y < .42 and .8 < p.z < 1.3: r += .006 * math.sin(p.y * 58 + (p.z - 1) * 7) * math.exp(-((p.z - 1.03) / .16) ** 2) * math.exp(-((p.y - .02) / .3) ** 2) # costelas
    if .5 < p.y < 1.1 and p.z < 1.35: r += .008 * math.sin(p.y * 46 + p.z * 38 + 2 * onda(p, (4, 5, 5))) * math.exp(-(p.x / .06) ** 2 if abs(p.x) < .2 else -9) # pregas da barbela
    if .72 < p.y < 1.12 and p.z > 1.1: r += .005 * math.sin(p.y * 70 - p.z * 20) # pregas do pescoco
    return r + .011 * onda(p, (4.5, 4.5, 4.5), lado) + .004 * onda(p, (13, 13, 13), lado)
boi = Peca('pele'); boi.add('pelo', carne(corpo, .0125, 15000, musculo, 7), 180)
cab = Peca('cabeca') # tudo que so segue o osso da cabeca
for s in (-1, 1):
    cab.add('chifre', varre([(s * .07, 1.12, 1.51, .043, .043), (s * .2, 1.13, 1.54, .041, .041), (s * .36, 1.17, 1.6, .035, .035), (s * .49, 1.22, 1.73, .026, .026), (s * .535, 1.25, 1.88, .017, .017), (s * .52, 1.25, 2.02, .005, .005)], 40, 16), 180)
    o = varre([(s * .095, 1.12, 1.455, .024, .02), (s * .17, 1.1, 1.445, .058, .012), (s * .26, 1.085, 1.41, .068, .009), (s * .345, 1.08, 1.355, .04, .007), (s * .385, 1.08, 1.32, .008, .004)], 20, 14); cab.add('orelha', o, 180)
    cab.add('olho', esfera((s * .1165, 1.32, 1.425), (.0145, .024, .0205), 16), 180); cab.add('olho', esfera((s * .05, 1.708, 1.2), (.019, .017, .013), 12), 180)
    cab.add('cilio', varre([(s * .118, 1.29, 1.442, .005, .009), (s * .128, 1.32, 1.452, .006, .01), (s * .116, 1.352, 1.436, .005, .008)], 12, 8), 180)
cab.add('focinho', varre([(0, 1.585, 1.24, .05, .07), (0, 1.65, 1.205, .066, .084), (0, 1.7, 1.18, .052, .07), (0, 1.718, 1.168, .02, .036)], 14, 20, 2.4), 180)
cas = Peca('cascos')
for s in (-1, 1):
    for y in (.585, -.78):
        for k in (-1, 1): cas.add('casco', funde([varre([(s * .17 + k * .024, y - .005, .088, .043, .0235), (s * .17 + k * .027, y + .012, .045, .056, .0255), (s * .17 + k * .028, y + .025, .002, .066, .0265)], 10, 16, 2.6)], .006, 1, 160), 50)
ra = Peca('rabo'); ra.add('pelo', varre([(0, -.98, 1.29, .035, .035), (0, -1.07, 1.2, .026, .026), (0, -1.12, .95, .018, .018), (0, -1.115, .62, .013, .013)], 24, 10), 180); ra.add('vassoura', varre([(0, -1.115, .66, .014, .014), (0, -1.12, .55, .036, .036), (0, -1.11, .43, .04, .038), (0, -1.1, .3, .006, .006)], 18, 10), 180)
j = lambda v: [round(v[0], 5), round(v[2], 5), round(-v[1], 5)]; PERNAS = [a + b for a in ('braco', 'canelaF', 'coxa', 'jarrete', 'canelaT') for b in 'ED']
PESOS = {'pele': pesa(['corpo', 'pescoco', 'cabeca'] + PERNAS), 'cabeca': lambda p: [(2, 1.0)], 'cascos': lambda p: [(NOMES.index(('canelaF' if p.y > 0 else 'canelaT') + ('D' if p.x > 0 else 'E')), 1.0)], 'rabo': pesa(['corpo', 'rabo1', 'rabo2'], 5)}
modelos = {'boi': ([boi, cab, cas, ra], {'ossos': [[n, j(a), j(b), j(l)] for n, (a, b, l) in OSSOS.items()]})}
exporta(modelos, SAI, 'boi', pesos=PESOS)
ARQ = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if ARQ:
    COR = dict(pelo=(.42, .27, .15), chifre=(.35, .29, .21), orelha=(.36, .22, .13), olho=(.01, .008, .006), focinho=(.03, .022, .02), cilio=(.03, .02, .015), casco=(.04, .032, .027), vassoura=(.03, .02, .016))
    ce = bpy.context.scene; W = bpy.data.worlds.new('w'); ce.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .68, 1); mats = {}
    for pc in modelos['boi'][0]:
        for m, ob, a in pc.itens:
            if m not in mats: k = mats[m] = bpy.data.materials.new(m); k.use_nodes = True; b_ = k.node_tree.nodes['Principled BSDF']; b_.inputs['Base Color'].default_value = (*COR[m], 1); b_.inputs['Roughness'].default_value = .15 if m == 'olho' else .45 if m in ('chifre', 'focinho') else .8
            ob.data.materials.clear(); ob.data.materials.append(mats[m]); ob.data.shade_smooth()
    so = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); so.data.energy = 3; so.data.angle = .1; so.rotation_euler = (.7, .3, .6); ce.collection.objects.link(so); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); ce.collection.objects.link(cam); ce.camera = cam
    ce.render.engine = 'CYCLES'; ce.cycles.samples = 32; ce.cycles.use_denoising = True; ce.view_settings.view_transform = 'Standard'; ce.render.resolution_x, ce.render.resolution_y = 900, 700
    try: pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; ce.cycles.device = 'GPU'
    except Exception as x: print('sem placa', x)
    for i, (p, a, l) in enumerate([((4.6, 1.2, 1.5), (0, .2, 1.05), 45), ((2.2, 4.4, 1.7), (0, .2, 1.1), 50), ((1.0, 2.9, 1.65), (0, 1.3, 1.45), 60), ((-3.2, -3.6, 1.9), (0, .1, 1.05), 50)]):
        cam.location = p; cam.rotation_euler = (V(a) - V(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = l; ce.render.filepath = f'{ARQ[0]}-{i}.png'; bpy.ops.render.render(write_still=True)
