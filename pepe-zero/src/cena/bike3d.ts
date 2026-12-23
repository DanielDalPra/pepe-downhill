import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Bike } from '../fisica/bike';

/**
 * Bike de downhill inteira, em medidas reais. Desenho próprio, sem marca.
 * Origem no chão, no meio do entre-eixos; -Z é a frente. As rodas usam o mesmo raio e entre-eixos da física.
 * Referência: a bike que aparece na run (guidão bronze, hastes douradas, para-lama preto, quadro claro).
 */
const R = .36, EIXO = .61, ANG = .471; // ângulo de direção: 63° do chão
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Mat = keyof ReturnType<typeof materiais>;
function materiais() {
  const m = (color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return { quadro: m(0xdfe3e4, .38, .1), preto: m(0x17181a, .55, .1), plastico: m(0x1d1e20, .8), bronze: m(0x9c8a68, .36, .55), ouro: m(0xb87a2c, .28, .6), metal: m(0xa9adb0, .32, .75), pneu: m(0x4a4038, .95), cravo: m(0x7d6652, 1), azul: m(0x1593b8, .35, .4), laranja: m(0xd8582a, .5), luva: m(0x16171a, .92), manga: m(0x23272e, .95), calca: m(0x2b2e33, .97), tenis: m(0x1b1b1c, .9), sola: m(0x8c7a62, .95) };
}
/** Junta as peças de um grupo por material, para custar poucas chamadas de desenho. */
class Molde {
  private g = new Map<Mat, THREE.BufferGeometry[]>();
  por(m: Mat, o: THREE.BufferGeometry, pos = V(0, 0, 0), q = new THREE.Quaternion(), esc = V(1, 1, 1)) { const n = o.index ? o.toNonIndexed() : o; n.deleteAttribute('uv'); n.applyMatrix4(new THREE.Matrix4().compose(pos, q, esc)); (this.g.get(m) ?? this.g.set(m, []).get(m)!).push(n); return this; }
  tubo(m: Mat, a: THREE.Vector3, b: THREE.Vector3, r: number, r2 = r, seg = 14) { const d = b.clone().sub(a); return this.por(m, new THREE.CylinderGeometry(r2, r, d.length(), seg), a.clone().lerp(b, .5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); }
  curva(m: Mat, p: THREE.Vector3[], r: number, seg = 24, lados = 8) { return this.por(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), seg, r, lados)); }
  bola(m: Mat, p: THREE.Vector3, x: number, y = x, z = x, q = new THREE.Quaternion()) { return this.por(m, new THREE.SphereGeometry(1, 14, 10), p, q, V(x, y, z)); }
  caixa(m: Mat, p: THREE.Vector3, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { return this.por(m, new THREE.BoxGeometry(x, y, z), p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz))); }
  /** Anel ou disco com o eixo em X. */
  anel(m: Mat, p: THREE.Vector3, r: number, t: number, ex = 1, seg = 48) { return this.por(m, new THREE.TorusGeometry(r, t, 10, seg).rotateY(Math.PI / 2), p, undefined, V(ex, 1, 1)); }
  disco(m: Mat, x: number, r: number, e: number, seg = 28) { return this.por(m, new THREE.CylinderGeometry(r, r, e, seg).rotateZ(Math.PI / 2), V(x, 0, 0)); }
  montar(mt: ReturnType<typeof materiais>) { const g = new THREE.Group(); for (const [k, l] of this.g) { const o = new THREE.Mesh(mergeGeometries(l), mt[k]); o.castShadow = o.receiveShadow = true; g.add(o); } return g; }
}
function roda(mt: ReturnType<typeof materiais>, tras: boolean) {
  const m = new Molde(), P = R - .034;
  m.anel('pneu', V(0, 0, 0), P, .03, 1.02, 72).anel('preto', V(0, 0, 0), P - .034, .013, 1.25, 56);
  // cravos: par central alternado, transição e lateral, como no pneu que aparece na run
  const cr = (a: number, x: number, w: number, c: number, alt: number, inc: number) => { const r = R - .006 - Math.abs(x) * Math.abs(x) * 13; m.por('cravo', new THREE.BoxGeometry(w, alt, c), V(x, Math.cos(a) * r, Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(a, 0, inc, 'XYZ'))); };
  for (let i = 0; i < 66; i++) { const a = i / 66 * Math.PI * 2; if (i % 2) for (const s of [-1, 1]) cr(a, s * .0085, .013, .017, .012, 0); else for (const s of [-1, 1]) cr(a, s * .019, .009, .015, .012, -s * .5); for (const s of [-1, 1]) cr(a + .02, s * .029, .008, .02, .013, -s * .95); }
  m.disco('preto', 0, .024, .1).disco('azul', -.045, .03, .008).disco('azul', .045, .03, .008);
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, l = i % 2 ? 1 : -1, d = a + (i % 4 < 2 ? .32 : -.32); m.tubo('metal', V(l * .04, Math.cos(d) * .026, Math.sin(d) * .026), V(l * .006, Math.cos(a) * (P - .04), Math.sin(a) * (P - .04)), .0011, .0011, 4); }
  // disco de freio com braços vazados
  m.anel('metal', V(-.056, 0, 0), .091, .0085, .14, 40); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; m.tubo('metal', V(-.056, Math.cos(a) * .022, Math.sin(a) * .022), V(-.056, Math.cos(a + .5) * .086, Math.sin(a + .5) * .086), .004, .004, 5); }
  if (tras) for (let i = 0; i < 7; i++) m.disco('metal', .034 + i * .0048, .054 - i * .0052, .0022, 22);
  return m.montar(mt);
}
const punho = (s: number) => V(s * .345, .028, .043);

export class Bike3D {
  raiz = new THREE.Group(); piloto = new THREE.Group();
  private mt = materiais(); private direcao = new THREE.Group(); private baixo = new THREE.Group(); private rFrente: THREE.Object3D; private rTras: THREE.Object3D; private balanca = new THREE.Group(); private mola = new THREE.Group(); private pedivela = new THREE.Group();
  private bracos: { mesh: THREE.Object3D; s: number; parte: number }[] = []; private pernas: { mesh: THREE.Object3D; s: number; parte: number }[] = []; private maos = new THREE.Group(); private tenis: THREE.Object3D[] = []; private manetes: THREE.Group[] = [];
  private ang = Math.PI / 2; private cavalete: THREE.Object3D;
  constructor() {
    const mt = this.mt, MC = V(0, .35, .17), TOPO = V(0, .98, -.244), dirY = V(0, Math.cos(ANG), Math.sin(ANG)), BASE = TOPO.clone().addScaledVector(dirY, -.125), PIVO = V(0, .43, .2), SELIM = V(0, .78, .33);
    // quadro
    const q = new Molde();
    q.tubo('quadro', BASE.clone().addScaledVector(dirY, -.004), TOPO, .031, .029, 20);
    q.curva('quadro', [TOPO.clone().addScaledVector(dirY, -.035), V(0, .885, -.09), V(0, .79, .08), V(0, .7, .235)], .024, 26, 14);
    q.curva('quadro', [BASE.clone().addScaledVector(dirY, .03), V(0, .75, -.2), V(0, .55, -.02), MC.clone().add(V(0, .02, -.03))], .034, 28, 16);
    q.tubo('quadro', MC, V(0, .7, .235), .022, .02).tubo('preto', V(0, .7, .235), SELIM, .0165).tubo('laranja', V(0, .693, .232), V(0, .715, .243), .024);
    q.bola('quadro', MC.clone().add(V(0, .035, 0)), .036, .055, .05); q.tubo('preto', V(-.045, .35, .17), V(.045, .35, .17), .025);
    q.caixa('preto', V(0, .52, -.045), .05, .012, .26, .86); // protetor do tubo inferior
    q.caixa('laranja', V(0, .8565, -.03), .02, .004, .13, .5).caixa('preto', V(0, .834, .014), .022, .004, .03, .5);
    // selim
    q.bola('preto', SELIM.clone().add(V(0, .03, .05)), .072, .022, .085).bola('preto', SELIM.clone().add(V(0, .034, -.06)), .026, .02, .11);
    this.raiz.add(q.montar(mt));
    // balança traseira: gira no pivô e leva a roda
    const b = new Molde(), E = V(0, R, EIXO).sub(PIVO); for (const s of [-1, 1]) { b.curva('quadro', [V(s * .035, 0, 0), V(s * .05, -.01, .12), V(s * .075, E.y * .9, E.z - .04), V(s * .075, E.y, E.z)], .0135, 18, 9); b.curva('quadro', [V(s * .03, .2, .02), V(s * .055, .14, .16), V(s * .075, E.y + .02, E.z - .01)], .0105, 18, 9); b.tubo('quadro', V(s * .035, 0, 0), V(s * .03, .2, .02), .012); b.tubo('preto', V(s * .066, E.y, E.z), V(s * .086, E.y, E.z), .02); }
    b.caixa('preto', V(-.075, E.y + .085, E.z - .05), .028, .075, .042, .5).caixa('plastico', V(0, .22, .1), .058, .006, .2, -.32);
    b.tubo('preto', V(.075, E.y - .02, E.z + .01), V(.082, E.y - .12, E.z - .03), .012).disco('metal', 0, .001, .001);
    this.balanca.position.copy(PIVO); this.balanca.add(b.montar(mt)); this.rTras = roda(mt, true); this.rTras.position.copy(E); this.balanca.add(this.rTras); this.raiz.add(this.balanca);
    // amortecedor de mola; o comprimento acompanha a balança
    const am = new Molde(); am.tubo('preto', V(0, 0, 0), V(0, 1, 0), .016); const esp: THREE.Vector3[] = []; for (let i = 0; i <= 84; i++) { const a = i / 84 * Math.PI * 2 * 7; esp.push(V(Math.cos(a) * .029, .12 + i / 84 * .7, Math.sin(a) * .029)); } am.por('laranja', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(esp), 168, .0052, 6)); this.mola.add(am.montar(mt)); this.raiz.add(this.mola);
    // pedivela, coroa e pedais
    const pv = new Molde(); pv.disco('preto', .052, .062, .004, 32); for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; pv.caixa('metal', V(.052, Math.cos(a) * .064, Math.sin(a) * .064), .003, .007, .006, a); } for (const s of [-1, 1]) { pv.tubo('preto', V(s * .068, 0, 0), V(s * .078, 0, s * .165), .015, .012); } this.pedivela.position.copy(MC); this.pedivela.add(pv.montar(mt)); this.raiz.add(this.pedivela);
    // direção: eixo local +Y é o eixo de direção
    const pivo = new THREE.Group(); pivo.position.copy(TOPO); pivo.rotation.x = ANG; pivo.add(this.direcao); this.raiz.add(pivo);
    const d = new Molde();
    d.tubo('preto', V(0, 0, 0), V(0, .012, 0), .03, .026).tubo('metal', V(0, .012, 0), V(0, .016, 0), .025);
    // mesa e tampa com parafusos
    d.tubo('preto', V(0, .014, 0), V(0, .058, 0), .021).tubo('metal', V(0, .058, 0), V(0, .062, 0), .017).caixa('preto', V(0, .036, -.024), .036, .032, .036);
    for (const s of [-1, 1]) { d.tubo('preto', V(s * .012, .036, -.046), V(s * .028, .036, -.046), .0245); for (const y of [.02, .053]) d.tubo('metal', V(s * .02, y, -.072), V(s * .02, y, -.062), .0035); }
    d.tubo('azul', V(-.05, .024, -.052), V(-.05, .024, -.03), .011);
    // guidão com curva para cima e para trás
    const G = (s: number) => [V(0, .036, -.046), V(s * .06, .036, -.046), V(s * .13, .05, -.036), V(s * .2, .058, -.018), V(s * .28, .0585, .002), V(s * .4, .06, .022)];
    for (const s of [-1, 1]) {
      d.curva('bronze', G(s), .0145, 34, 14); const e0 = V(s * .285, .0585, .003), e1 = V(s * .404, .06, .0225);
      d.tubo('plastico', e0, e1, .0168); for (let i = 0; i < 9; i++) { const p = e0.clone().lerp(e1, (i + .5) / 9); d.tubo('preto', p.clone().add(V(-.003, 0, 0)), p.clone().add(V(.003, 0, 0)), .0182); } d.tubo('azul', e0.clone().add(V(-s * .008, 0, 0)), e0, .0195).tubo('preto', e1, e1.clone().add(V(s * .005, 0, 0)), .0195);
      // cilindro do freio e abraçadeira
      d.tubo('preto', V(s * .235, .058, -.008), V(s * .25, .058, -.005), .0205).tubo('preto', V(s * .165, .054, -.052), V(s * .245, .055, -.04), .0115).tubo('metal', V(s * .16, .054, -.0527), V(s * .165, .054, -.052), .008).caixa('preto', V(s * .232, .062, -.028), .026, .012, .036);
      const mg = new THREE.Group(), mm = new Molde(); mm.curva('preto', [V(0, 0, 0), V(s * .03, -.004, -.024), V(s * .075, -.008, -.018), V(s * .13, -.01, -.008)], .0052, 18, 8).bola('preto', V(s * .132, -.01, -.0075), .008); mg.position.set(s * .238, .053, -.044); mg.add(mm.montar(mt)); this.manetes.push(mg); this.direcao.add(mg);
    }
    d.caixa('preto', V(.222, .036, -.012), .03, .02, .034).caixa('plastico', V(.21, .027, .014), .022, .006, .024, .3); // alavanca de marcha
    // cabos: saem do guidão, fazem a barriga à frente da mesa e entram no quadro ou descem no garfo
    d.curva('preto', [V(-.16, .054, -.053), V(-.09, .062, -.1), V(.0, .035, -.128), V(.052, -.05, -.105), V(.06, -.12, -.06)], .0027, 34, 6);
    d.curva('preto', [V(.16, .054, -.053), V(.08, .066, -.112), V(-.02, .04, -.138), V(-.072, -.06, -.11), V(-.084, -.2, -.075)], .0027, 34, 6);
    d.curva('preto', [V(.21, .036, -.028), V(.12, .05, -.098), V(.02, .026, -.12), V(-.04, -.05, -.085), V(-.035, -.11, -.03)], .0024, 34, 6);
    // coroa e hastes douradas
    const FZ = -.045; d.caixa('preto', V(0, -.142, FZ * .6), .1, .034, .052).tubo('preto', V(0, -.16, 0), V(0, -.12, 0), .03); for (const s of [-1, 1]) { d.tubo('preto', V(s * .065, -.165, FZ), V(s * .065, -.118, FZ), .0265).tubo(s < 0 ? 'azul' : 'ouro', V(s * .065, -.118, FZ), V(s * .065, -.11, FZ), .0165).tubo('ouro', V(s * .065, -.46, FZ), V(s * .065, -.165, FZ), .019, .019, 20); }
    this.direcao.add(d.montar(mt));
    // parte móvel: canelas, arco, para-lama e roda
    const Y0 = -.719, l = new Molde(); for (const s of [-1, 1]) { l.tubo('preto', V(s * .065, Y0 - .02, FZ), V(s * .065, -.375, FZ), .021, .0265, 18).tubo('plastico', V(s * .065, -.385, FZ), V(s * .065, -.372, FZ), .028).tubo('preto', V(s * .055, Y0, FZ), V(s * .084, Y0, FZ), .022); }
    l.curva('preto', [V(-.063, -.4, FZ - .012), V(-.045, -.352, FZ - .034), V(0, -.337, FZ - .04), V(.045, -.352, FZ - .034), V(.063, -.4, FZ - .012)], .0115, 24, 8).caixa('preto', V(-.075, Y0 + .1, FZ + .034), .028, .078, .036);
    // para-lama: casca curva sobre o pneu
    const pl = new THREE.CylinderGeometry(R + .028, R + .028, .1, 30, 1, true, 0, 1); { const a = pl.attributes.position, I: number[] = [...pl.index!.array]; const n = a.count / 2; for (let i = 0; i < a.count; i++) { const u = (i % n) / (n - 1), lado = i < n ? -1 : 1, ang = -.2 + u * .95, w = .034 + .03 * Math.sin(Math.min(1, u * 1.25) * Math.PI) + .008; a.setXYZ(i, lado * w, Math.cos(ang) * (R + .026), FZ * 0 + Math.sin(ang) * (R + .026)); } for (let i = 0, n0 = I.length; i < n0; i += 3) I.push(I[i], I[i + 2], I[i + 1]); pl.setIndex(I); const f = pl.toNonIndexed(); f.computeVertexNormals(); f.translate(0, Y0, FZ); l.por('plastico', f); }
    this.baixo.add(l.montar(mt)); this.rFrente = roda(mt, false); this.rFrente.position.set(0, Y0, FZ); this.baixo.add(this.rFrente); this.direcao.add(this.baixo);
    // luvas: palma sobre a manopla, dedos em volta dela e indicador no freio
    const mao = new Molde(); for (const s of [-1, 1]) { const p = punho(s).add(V(0, .032, -.028)); mao.bola('luva', p.clone().add(V(0, .016, .016)), .05, .021, .037, new THREE.Quaternion().setFromEuler(new THREE.Euler(.35, -s * .16, 0))).bola('luva', p.clone().add(V(s * .004, .006, .05)), .036, .023, .034);
      for (let i = 0; i < 4; i++) { const x = p.x - s * .034 + s * i * .0225, y = p.y, z = p.z; if (i === 0) mao.curva('luva', [V(x, y + .024, z + .002), V(x - s * .006, y + .022, z - .038), V(x - s * .008, y + .004, z - .066), V(x - s * .006, y - .012, z - .064)], .0092, 14, 9); else mao.curva('luva', [V(x, y + .025, z + .006), V(x, y + .02, z - .024), V(x, y - .004, z - .033), V(x, y - .022, z - .014)], .0098, 14, 9); mao.bola('manga', V(x, y + .03, z - .004), .0092, .006, .011); }
      mao.curva('luva', [V(p.x - s * .036, p.y + .012, p.z + .034), V(p.x - s * .054, p.y + .002, p.z + .016), V(p.x - s * .05, p.y - .018, p.z)], .0105, 12, 9).bola('laranja', p.clone().add(V(s * .004, .034, .034)), .016, .004, .011); }
    this.maos.add(mao.montar(mt)); this.direcao.add(this.maos);
    // braços e pernas: cilindros esticados entre as juntas a cada quadro
    const membro = (m: Mat, r0: number, r1: number) => { const k = new Molde(); k.tubo(m, V(0, 0, 0), V(0, 1, 0), r0, r1, 16); return k.montar(mt); };
    for (const s of [-1, 1]) { for (const [p, r0, r1] of [[0, .03, .043], [1, .046, .058]]) { const mesh = membro('manga', r0, r1); this.piloto.add(mesh); this.bracos.push({ mesh, s, parte: p }); } for (const [p, r0, r1] of [[0, .042, .062], [1, .068, .085]]) { const mesh = membro('calca', r0, r1); this.piloto.add(mesh); this.pernas.push({ mesh, s, parte: p }); } const j = new Molde().bola('calca', V(0, 0, 0), .066); const je = j.montar(mt); je.name = `joelho${s}`; this.piloto.add(je);
      const t = new Molde(); t.bola('tenis', V(0, .045, -.05), .047, .04, .13).bola('tenis', V(0, .075, .03), .04, .055, .062).caixa('sola', V(0, .014, -.02), .086, .02, .25); const tm = t.montar(mt); this.tenis.push(tm); this.piloto.add(tm); const pd = new Molde().caixa('preto', V(0, -.006, 0), .1, .016, .1).montar(mt); pd.name = `pedal${s}`; this.raiz.add(pd); }
    this.raiz.add(this.piloto);
    // cavalete da vitrine do menu
    const c = new Molde(); for (const s of [-1, 1]) c.tubo('preto', V(s * .1, R, EIXO), V(s * .17, .01, EIXO + .15), .009).tubo('preto', V(s * .1, R, EIXO), V(s * .17, .01, EIXO - .13), .009).tubo('preto', V(s * .17, .01, EIXO - .13), V(s * .17, .01, EIXO + .15), .009); this.cavalete = c.montar(mt); this.raiz.add(this.cavalete); this.vitrine(false);
  }
  /** No menu a bike fica parada no cavalete, sem piloto. */
  vitrine(v: boolean) { this.piloto.visible = this.maos.visible = !v; this.cavalete.visible = v; }
  /** Na queda o piloto larga a bike: braços, mãos e pernas saem de cena. */
  soltar(v: boolean) { this.piloto.visible = this.maos.visible = !v; }
  private esticar(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) { const d = b.clone().sub(a), n = d.length(); o.position.copy(a); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(n)); o.scale.set(1, n, 1); }
  /** Junta do meio de dois segmentos de comprimento l1 e l2, dobrada para o lado indicado. */
  private junta(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, lado: THREE.Vector3) { const d = b.clone().sub(a), n = Math.min(d.length(), (l1 + l2) * .999); d.normalize(); const x = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = lado.clone().addScaledVector(d, -lado.dot(d)).normalize(); return a.clone().addScaledVector(d, x).addScaledVector(p, h); }
  atualizar(b: Bike | null, dt: number, esterco = b?.guidao ?? 0, corpo = 0, cabeca?: THREE.Object3D) {
    cabeca?.updateMatrixWorld();
    const cf = b?.frente.comp ?? .04, ct = b?.tras.comp ?? .04;
    this.direcao.rotation.y = -esterco; this.baixo.position.y = cf / Math.cos(ANG); this.rFrente.rotation.x = -(b?.frente.giro ?? 0); this.rTras.rotation.x = -(b?.tras.giro ?? 0);
    const E = this.rTras.position; this.balanca.rotation.x = -Math.asin(Math.min(.6, ct / E.z)); for (const [i, m] of this.manetes.entries()) m.rotation.y = (i ? 1 : -1) * ((i ? b?.tras : b?.frente)?.pressao ?? 0) * .16;
    const A = V(0, .2, .02).applyAxisAngle(V(1, 0, 0), this.balanca.rotation.x).add(this.balanca.position); this.esticar(this.mola, V(0, .5, .03), A);
    // pedala no embalo certo; sem pedalar, volta para os pés nivelados
    const vr = b?.vel ?? 0; if (b && b.pedalando > 0 && !b.noAr && vr < 14) this.ang += dt * Math.min(11, 3 + vr * .8); else { const alvo = Math.round(this.ang / Math.PI) * Math.PI; this.ang += (alvo - this.ang) * Math.min(1, dt * 7); }
    this.pedivela.rotation.x = -this.ang; const mc = this.pedivela.position;
    this.raiz.updateMatrixWorld(); const inv = this.raiz.matrixWorld.clone().invert(), pt = V(0, 0, 0);
    for (const [i, s] of [-1, 1].entries()) {
      const pe = V(s * .078, 0, s * .165).applyAxisAngle(V(1, 0, 0), -this.ang).add(mc).add(V(s * .055, 0, 0)); this.raiz.getObjectByName(`pedal${s}`)!.position.copy(pe); this.tenis[i].position.copy(pe); this.tenis[i].rotation.y = -s * .1;
      const torn = pe.clone().add(V(0, .1, .04)), quadril = V(s * .1, .93, .42), joelho = this.junta(torn, quadril, .42, .42, V(s * .55, .1, -1)); this.piloto.getObjectByName(`joelho${s}`)!.position.copy(joelho);
      for (const p of this.pernas) if (p.s === s) this.esticar(p.mesh, p.parte ? joelho : torn, p.parte ? quadril : joelho);
      pt.copy(punho(s)).add(V(s * .006, .038, .036)); this.direcao.localToWorld(pt).applyMatrix4(inv); /* o ombro acompanha a cabeça: preso só na bike, ao deitar ele passava na frente da câmera */ const ombro = cabeca ? cabeca.localToWorld(V(s * .2, -.26, .16)).applyMatrix4(inv) : V(s * .2, 1.4, .34 + corpo * 1.3), cot = this.junta(pt, ombro, .27, .3, V(s, -.25, .3)); for (const p of this.bracos) if (p.s === s) this.esticar(p.mesh, p.parte ? cot : pt, p.parte ? ombro : cot);
    }
  }
}
