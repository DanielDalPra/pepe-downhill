# Monta as quatro bikes prontas em uma cena, salva o .blend e desenha as fotos de conferencia. Roda dentro de quadros.py.
import bpy
CORES = {'quadro': (.6, .6, .6), 'segunda': (.012, .012, .014), 'haste': (.42, .2, .04), 'garfo': (.012, .012, .014), 'preto': (.012, .012, .014), 'plastico': (.02, .02, .022), 'bronze': (.02, .02, .023), 'ouro': (.42, .2, .04), 'metal': (.45, .46, .48), 'raio': (.3, .3, .32), 'disco': (.5, .5, .52), 'cassete': (.45, .45, .46), 'corrente': (.35, .33, .3), 'pneu': (.018, .017, .016), 'cravo': (.028, .025, .023), 'azul': (.02, .1, .5), 'laranja': (.7, .08, .02), 'selim': (.014, .014, .016), 'aro': (.012, .012, .014), 'placa': (.02, .02, .022)}
METAL = {'haste', 'ouro', 'metal', 'raio', 'disco', 'cassete', 'corrente', 'bronze'}
TINTA = {'stinky': {'quadro': (.56, .57, .58), 'garfo': (.8, .1, .01), 'laranja': (.8, .1, .01)}, 'slash': {'quadro': (.65, .008, .006)}, 'stumpjumper-st': {'quadro': (.012, .13, .165), 'haste': (.02, .02, .022)}, 'stumpjumper-2011': {'quadro': (.55, .008, .012), 'aro': (.55, .01, .015)}}
def material(m, mod):
    n = f'{mod}.{m}'; k = bpy.data.materials.get(n)
    if not k:
        k = bpy.data.materials.new(n); k.use_nodes = True; b = k.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*TINTA[mod].get(m, CORES[m]), 1); b.inputs['Metallic'].default_value = 1 if m in METAL or (mod, m) == ('stinky', 'quadro') else 0; b.inputs['Roughness'].default_value = .9 if m in ('pneu', 'cravo') else .28 if m in ('quadro', 'garfo', 'haste', 'ouro') else .42
        if m in ('quadro', 'garfo', 'segunda') and mod != 'stinky': b.inputs['Coat Weight'].default_value = .6
    return k
for _, (pecas, _) in modelos.items():
    for pc in pecas:
        for _, o, _ in pc.itens: o.hide_render = True; o.hide_set(True)
giro = Matrix.Translation((0, *TOPO)) @ Matrix.Rotation(ANG, 4, 'X'); C = {pc.nome: pc for pc in modelos['comum'][0]}
for j, mod in enumerate(['stinky', 'slash', 'stumpjumper-st', 'stumpjumper-2011']):
    pecas, dd = modelos[mod]; P = {pc.nome: pc for pc in pecas}; col = bpy.data.collections.new(mod); bpy.context.scene.collection.children.link(col); X = Matrix.Translation((j * 3, 0, 0)); tm = lambda q: Matrix.Translation((0, *q)); br = [dd['link'][k] + dd['braco'][k] for k in (0, 1)]; ap = dd['apoio']; gi = math.atan2(br[0] - ap[0], br[1] - ap[1])
    def bota(pc, m):
        for mat, o, _ in pc.itens: c = o.copy(); c.data = o.data.copy(); col.objects.link(c); c.hide_render = False; c.hide_set(False); c.matrix_world = X @ m; c.data.materials.clear(); c.data.materials.append(material(mat, mod))
    grande = dd['RF'] > .36; Y0 = -.719 + (dd['RF'] - .36) / math.cos(ANG)
    for n, m in (('quadro', Matrix()), ('balanca', tm(dd['pivo'])), ('tirante', tm(dd['H'])), ('link', tm(dd['link'])), ('amort_fixo', tm(ap) @ Matrix.Rotation(-gi, 4, 'X')), ('mola', tm(ap) @ Matrix.Rotation(-gi, 4, 'X')), ('amort_movel', tm(br) @ Matrix.Rotation(math.pi - gi, 4, 'X')), ('direcao', giro), ('baixo', giro)):
        if n in P: bota(P[n], m)
    bota(modelos['roda29F' if grande else 'roda26F'][0][0], giro @ tm((.045, Y0))); bota(modelos['roda29T' if dd['RT'] > .36 else 'roda26T'][0][0], tm((EIXO, dd['RT']))); bota(C['pedivela'], tm(MC)); bota(C['guidao'], giro); bota(C['manete'], giro @ Matrix.Translation((.238, .044, .053))); bota(C['manete'], giro @ Matrix.Translation((-.238, .044, .053)) @ Matrix.Scale(-1, 4, V((1, 0, 0)))); [bota(C['pedal'], Matrix.Translation((s * .133, MC[0] - s * .165, MC[1]))) for s in (-1, 1)]
sc = bpy.context.scene; bpy.ops.mesh.primitive_plane_add(size=60); ch = bpy.context.object; k = bpy.data.materials.new('chao'); k.use_nodes = True; k.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.42, .42, .43, 1); ch.data.materials.append(k)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .85, .95, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
def luz(p, e, t): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = t; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = p; o.rotation_euler = (V((4.5, 0, .5)) - V(p)).to_track_quat('-Z', 'Y').to_euler(); return o
luz((8, -4, 6), 900, 3); luz((1, 5, 5), 500, 4); luz((12, 6, 3), 300, 2)
bpy.ops.wm.save_as_mainfile(filepath=ARQ[0], compress=True)
if len(ARQ) > 1:
    sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.refresh_devices(); [setattr(d, 'use', d.type != 'CPU') for d in pr.devices]; sc.cycles.device = 'GPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 1500, 900; sc.view_settings.view_transform = 'AgX'
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; quais = ARQ[2].split(',') if len(ARQ) > 2 else ['lado', 'tres']
    for j, mod in enumerate(['stinky', 'slash', 'stumpjumper-st', 'stumpjumper-2011']):
        for v, p, a, f in (('lado', (6, 0, .56), (0, 0, .56), 105), ('tres', (1.9, 2.1, 1.25), (0, .02, .52), 50), ('meio', (1.6, .1, .75), (0, -.12, .55), 70), ('atras', (-1.5, -1.6, 1.1), (0, -.1, .5), 50)):
            if v not in quais: continue
            for n in TINTA: bpy.data.collections[n].hide_render = n != mod
            cam.data.type = 'ORTHO' if v == 'lado' else 'PERSP'; cam.data.ortho_scale = 2.1
            cam.location = V(p) + V((j * 3, 0, 0)); cam.rotation_euler = (V(a) - V(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = f; sc.render.filepath = f'{ARQ[1]}/{mod}-{v}.png'; bpy.ops.render.render(write_still=True)
