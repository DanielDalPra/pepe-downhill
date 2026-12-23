import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Bike } from '../fisica/bike';

/**
 * A bike do Daniel, feita pelas fotos dele: Kona Stinky 2005 de alumínio cru, garfo de mesa dupla com canelas laranja e hastes douradas, roda 27,5 na frente e 26 atrás. Sem logotipos.
 * Origem no chão, no meio do entre-eixos; -Z é a frente. O entre-eixos é o da física, que rola com o raio médio das duas rodas.
 */
const R = .36, RF = .371, RT = .349, EIXO = .61, ANG = .471; // ângulo de direção: 63° do chão
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Mat = keyof ReturnType<typeof materiais>;
function materiais() {
  const m = (color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return { quadro: m(0xc3c7ca, .36, .5), preto: m(0x17181a, .55, .1), plastico: m(0x1d1e20, .8), bronze: m(0x1a1b1d, .42, .3), ouro: m(0xb5832f, .26, .6), garfo: m(0xe8501a, .38, .05), metal: m(0xa9adb0, .32, .75), pneu: m(0x4a4038, .95), cravo: m(0x7d6652, 1), azul: m(0x2a2b2e, .4, .3), laranja: m(0xd8582a, .5), luva: m(0x16171a, .92), manga: m(0x303339, .93), branca: m(0xd2d0cb, .9), vermelho: m(0xc8281e, .85), calca: m(0x33363c, .97), tenis: m(0x4a3726, .92), sola: m(0x2a211a, .95) };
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
  const R = tras ? RT : RF, m = new Molde(), P = R - .034;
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

/** Tronco, pescoço e capacete. Em primeira pessoa não aparecem, mas fazem a sombra do piloto no chão. */
function corpo() {
  const m = (color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), mats = { camisa: m(0x303339, .93), branca: m(0xd2d0cb, .9), faixa: m(0xc8281e, .85), colete: m(0x25272b, .5), traco: m(0xb9b6aa, .7), calca: m(0x33363c, .97), casco: m(0x141518, .28, .1), pala: m(0x17181b, .4) };
  const malha = (g: THREE.BufferGeometry, k: keyof typeof mats, pai: THREE.Object3D) => { const o = new THREE.Mesh(g, mats[k]); o.castShadow = true; pai.add(o); return o; };
  const tronco = new THREE.Group(), cabeca = new THREE.Group(), pescoco = new THREE.Group();
  // tronco de 1 m de altura unitária: do quadril (0) aos ombros (1)
  const perfil = (l: [number, number][]) => new THREE.LatheGeometry(new THREE.SplineCurve(l.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(26), 26);
  malha(perfil([[.001, -.15], [.075, -.13], [.112, -.05], [.12, .04], [.114, .13]]), 'calca', tronco).scale.set(1.28, 1, .86); malha(perfil([[.119, .05], [.117, .2], [.128, .45], [.15, .7], [.156, .88], [.142, 1], [.09, 1.09], [.04, 1.13]]), 'camisa', tronco).scale.set(1.24, 1, .76);
  malha(perfil([[.1225, .05], [.1205, .16], [.127, .36]]), 'faixa', tronco).scale.set(1.245, 1, .765);
  const col = new THREE.Group(); tronco.add(col); for (const f of [1, -1]) { const c = malha(new THREE.SphereGeometry(1, 28, 20), 'colete', col); c.scale.set(.135, .33, .05); c.position.set(0, .64, -f * .098); }
  for (const s of [-1, 1]) malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * .085, .86, -.1), V(s * .098, 1.03, -.05), V(s * .098, 1.04, .04), V(s * .085, .88, .105)]), 16, .022, 8), 'colete', col);
  for (const [r, e] of [[.032, .006], [.06, .004], [.088, .005]]) malha(new THREE.TorusGeometry(r, e, 6, 40).scale(1, 1 / .47, 1), 'traco', col).position.set(0, .64, -.1475 + r * r * .9); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, x = Math.cos(a) * .074, y = Math.sin(a) * .074; const d = malha(new THREE.BoxGeometry(.022, .012, .006), 'traco', col); d.position.set(x, .64 + y / .47, -.142); d.rotation.z = a; }
  malha(new THREE.CylinderGeometry(.052, .06, 1, 14).translate(0, .5, 0), 'calca', pescoco);
  // capacete fechado em uma peça: casco, queixeira para a frente e abertura dos óculos, pintados por vértice; -Z é a frente
  const g = new THREE.SphereGeometry(1, 112, 84), P = g.attributes.position, cor = new Float32Array(P.count * 3), S = THREE.MathUtils.smoothstep;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), frente = S(-z, .1, .85), baixo = S(-y, .12, .55), olho = S(-z, .28, .4) * (1 - S(Math.abs(y - .1 + x * x * .1), .24, .27)) * (1 - S(Math.abs(x), .84, .88));
    P.setXYZ(i, x * (.121 - .018 * baixo * frente), y * (y < 0 ? .15 : .138) + .012 * baixo * frente, z * (z < 0 ? .142 : .15) - .058 * baixo * frente * (1 - S(-y, .75, 1)) + .016 * olho);
    const borda = S(-z, .28, .4) * (1 - S(Math.abs(y - .1 + x * x * .1), .3, .32)) * (1 - S(Math.abs(x), .9, .94)), faixa = Math.abs(y - .62 + z * .45) < .1 && Math.abs(x) > .3, grade = baixo * frente > .5 && Math.abs(y + .5) < .07 && Math.abs(x) < .4, fita = z > -.4 && Math.abs(y - .08) < .1, q = olho > .5 ? [.05, .012, .008] : borda > .5 ? [.03, .03, .032] : fita ? [.03, .03, .033] : grade ? [.01, .01, .01] : faixa ? [.045, .046, .05] : [.022, .023, .027]; cor.set(q, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(cor, 3)); g.computeVertexNormals(); mats.casco.vertexColors = true; mats.casco.color.set(0xffffff); malha(g, 'casco', cabeca);
  const pl = new THREE.PlaneGeometry(2, 1, 20, 10), Q = pl.attributes.position; for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), v = Q.getY(i) + .5; Q.setXYZ(i, x * (.106 - .022 * v), .112 + .012 * v - (.05 - .022 * v) * x * x, -.05 - .15 * v + .035 * x * x * v); } pl.computeVertexNormals(); mats.pala.side = THREE.DoubleSide; malha(pl, 'pala', cabeca);
  const ombros = [-1, 1].map(l => malha(mergeGeometries([new THREE.CylinderGeometry(.069, .08, 1, 18, 1, true).translate(0, .5, 0), new THREE.SphereGeometry(1, 18, 14).scale(.08, .08 / .17, .08)])!, l < 0 ? 'branca' : 'camisa', cabeca)); for (const o of ombros) o.removeFromParent(); // mangas curtas por cima do braço
  return { tronco, cabeca, pescoco, ombros, mats: Object.values(mats) };
}
export class Bike3D {
  private c = corpo(); private link = new THREE.Group(); private alto = V(0, 0, 0); private fora = false;
  raiz = new THREE.Group(); piloto = new THREE.Group();
  private mt = materiais(); private direcao = new THREE.Group(); private baixo = new THREE.Group(); private rFrente: THREE.Object3D; private rTras: THREE.Object3D; private balanca = new THREE.Group(); private mola = new THREE.Group(); private pedivela = new THREE.Group();
  private bracos: { mesh: THREE.Object3D; s: number; parte: number }[] = []; private pernas: { mesh: THREE.Object3D; s: number; parte: number }[] = []; private maos = new THREE.Group(); private tenis: THREE.Object3D[] = []; private manetes: THREE.Group[] = [];
  private ang = Math.PI / 2; private cavalete: THREE.Object3D;
  constructor() {
    const mt = this.mt, MC = V(0, .35, .17), TOPO = V(0, .98, -.244), dirY = V(0, Math.cos(ANG), Math.sin(ANG)), BASE = TOPO.clone().addScaledVector(dirY, -.125), PIVO = V(0, .368, .238), SELIM = V(0, .8, .325), LINK = V(0, .64, .2);
    // quadro: tubo superior que desce reto e quebra antes do selim, tubo inferior grosso até o movimento central
    const q = new Molde(), QUEBRA = V(0, .688, .115), ST = V(0, .725, .272);
    q.tubo('quadro', BASE.clone().addScaledVector(dirY, -.004), TOPO, .034, .034, 20).tubo('preto', TOPO.clone().addScaledVector(dirY, -.006), TOPO.clone().addScaledVector(dirY, .004), .036);
    q.tubo('quadro', TOPO.clone().addScaledVector(dirY, -.04), QUEBRA, .027, .024, 18).bola('quadro', QUEBRA, .0245).tubo('quadro', QUEBRA, ST, .023, .02, 16);
    q.curva('quadro', [BASE.clone().addScaledVector(dirY, .03), V(0, .66, -.118), V(0, .475, .035), V(0, .39, .115), MC], .036, 34, 18);
    q.tubo('quadro', MC, ST, .021, .021, 16).tubo('quadro', ST, V(0, .752, .282), .021).tubo('preto', V(0, .738, .277), V(0, .756, .2835), .0265).tubo('preto', ST, SELIM, .0155);
    q.tubo('quadro', V(-.046, .35, .17), V(.046, .35, .17), .03).tubo('quadro', V(-.03, PIVO.y, PIVO.z), V(.03, PIVO.y, PIVO.z), .024).tubo('quadro', MC, PIVO, .026);
    for (const x of [-1, 1]) q.caixa('quadro', V(x * .016, .665, .19), .006, .075, .09, .3).caixa('quadro', V(x * .02, .425, .125), .006, .06, .05); // chapas do link e do amortecedor
    q.tubo('preto', V(-.05, LINK.y, LINK.z), V(.05, LINK.y, LINK.z), .013);
    for (const x of [-1, 1]) q.curva('preto', [V(x * .03, .9, -.2), V(x * .036, .72, -.08), V(x * .037, .5, .02), V(x * .034, .39, .12)], .0025, 20, 5); // cabos presos no tubo
    // selim
    q.bola('preto', SELIM.clone().add(V(0, .03, .05)), .072, .022, .085).bola('preto', SELIM.clone().add(V(0, .034, -.06)), .026, .02, .11);
    // balança traseira: gira no pivô e leva a roda
    const b = new Molde(), E = V(0, RT, EIXO).sub(PIVO), ALTO = V(0, .645, .415).sub(PIVO); this.alto = ALTO; for (const s of [-1, 1]) { b.tubo('quadro', V(s * .036, 0, 0), V(s * .05, -.004, .1), .019, .017).tubo('quadro', V(s * .05, -.004, .1), V(s * .076, E.y, E.z - .02), .0185, .0165); b.tubo('quadro', V(s * .056, ALTO.y, ALTO.z), V(s * .078, E.y + .02, E.z - .008), .0125, .0125); b.caixa('quadro', V(s * .078, E.y + .008, E.z - .006), .01, .062, .062, .5).tubo('preto', V(s * .066, E.y, E.z), V(s * .092, E.y, E.z), .016).tubo('preto', V(s * .03, ALTO.y, ALTO.z), V(s * .066, ALTO.y, ALTO.z), .012); }
    b.caixa('preto', V(-.078, E.y + .09, E.z - .05), .03, .075, .042, .5);
    // câmbio e corrente
    b.tubo('preto', V(.078, E.y - .02, E.z + .01), V(.084, E.y - .11, E.z - .01), .013).tubo('preto', V(.07, E.y - .11, E.z - .012), V(.07, E.y - .19, E.z - .05), .009); for (const [y0, y1, z1] of [[.044, .04, 0], [-.066, -.185, -.055]]) b.tubo('metal', V(.052, MC.y - PIVO.y + y0, MC.z - PIVO.z), V(.052, E.y + y1, E.z + z1), .0045, .0045, 6);
    this.balanca.position.copy(PIVO); this.balanca.add(b.montar(mt)); this.rTras = roda(mt, true); this.rTras.position.copy(E); this.balanca.add(this.rTras); this.raiz.add(this.balanca);
    // amortecedor de mola; o comprimento acompanha a balança
    const am = new Molde(); am.tubo('metal', V(0, 0, 0), V(0, 1, 0), .009).tubo('preto', V(0, .55, 0), V(0, 1, 0), .02); const esp: THREE.Vector3[] = []; for (let i = 0; i <= 98; i++) { const a = i / 98 * Math.PI * 2 * 7; esp.push(V(Math.cos(a) * .031, .1 + i / 98 * .76, Math.sin(a) * .031)); } am.por('preto', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(esp), 168, .0062, 6)); this.mola.add(am.montar(mt)); this.raiz.add(this.mola); q.tubo('metal', V(.012, .6, .045), V(.012, .49, .07), .018).tubo('garfo', V(.012, .605, .044), V(.012, .59, .047), .0185); this.raiz.add(q.montar(mt));
    // link: gira na chapa do quadro, sobe com a balança atrás e aperta a mola na frente
    const lk = new Molde(); for (const s of [-1, 1]) { const x = s * .044; lk.tubo('preto', V(x, .012, -.115), V(x, .022, 0), .0075).tubo('preto', V(x, -.014, -.115), V(x, -.024, 0), .0075).tubo('preto', V(x, .022, 0), V(x, .013, .213), .0075).tubo('preto', V(x, -.024, 0), V(x, -.012, .213), .0075); for (const [y, z] of [[0, .06], [0, .13]]) lk.tubo('preto', V(x, y - .017, z), V(x, y + .017, z + .025), .005); for (const [z, r] of [[-.115, .017], [0, .026], [.213, .017]]) lk.tubo('preto', V(x - .006, 0, z), V(x + .006, 0, z), r).tubo('metal', V(x + s * .006, 0, z), V(x + s * .009, 0, z), r * .5); } lk.tubo('preto', V(-.044, 0, -.115), V(.044, 0, -.115), .008); this.link.position.copy(LINK); this.link.add(lk.montar(mt)); this.raiz.add(this.link);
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
    d.caixa('preto', V(0, -.055, -.112), .17, .16, .004, -.12); // placa de prova, sem número
    // cabos: saem do guidão, fazem a barriga à frente da mesa e entram no quadro ou descem no garfo
    d.curva('preto', [V(-.16, .054, -.053), V(-.09, .062, -.1), V(.0, .035, -.128), V(.052, -.05, -.105), V(.06, -.12, -.06)], .0027, 34, 6);
    d.curva('preto', [V(.16, .054, -.053), V(.08, .066, -.112), V(-.02, .04, -.138), V(-.072, -.06, -.11), V(-.084, -.2, -.075)], .0027, 34, 6);
    d.curva('preto', [V(.21, .036, -.028), V(.12, .05, -.098), V(.02, .026, -.12), V(-.04, -.05, -.085), V(-.035, -.11, -.03)], .0024, 34, 6);
    // coroa e hastes douradas
    const FZ = -.045; for (const [y, h] of [[-.004, .026], [-.148, .034]]) { d.caixa('preto', V(0, y, FZ * .75), .125, h, .038).tubo('preto', V(0, y - h / 2, 0), V(0, y + h / 2, 0), .031); for (const s of [-1, 1]) d.tubo('preto', V(s * .07, y - h / 2 - .002, FZ), V(s * .07, y + h / 2 + .002, FZ), .0275); }
    for (const s of [-1, 1]) d.tubo('ouro', V(s * .07, -.47, FZ), V(s * .07, .016, FZ), .02, .02, 20).tubo('preto', V(s * .07, .014, FZ), V(s * .07, .023, FZ), .0205).tubo('metal', V(s * .07, .023, FZ), V(s * .07, .03, FZ), .009);
    this.direcao.add(d.montar(mt));
    // parte móvel: canelas, arco, para-lama e roda
    const Y0 = -.719 + (RF - R) / Math.cos(ANG), l = new Molde(); for (const s of [-1, 1]) { l.tubo('garfo', V(s * .07, Y0 - .012, FZ), V(s * .07, -.375, FZ), .0235, .0275, 18).tubo('preto', V(s * .07, -.385, FZ), V(s * .07, -.37, FZ), .0285).caixa('garfo', V(s * .07, Y0 - .004, FZ + .008), .032, .07, .046).tubo('preto', V(s * .055, Y0, FZ), V(s * .091, Y0, FZ), .014); }
    l.curva('garfo', [V(-.068, -.43, FZ - .014), V(-.056, -.345, FZ - .034), V(0, -.312, FZ - .042), V(.056, -.345, FZ - .034), V(.068, -.43, FZ - .014)], .0155, 24, 10).curva('garfo', [V(-.068, -.4, FZ - .012), V(-.045, -.335, FZ - .034), V(0, -.318, FZ - .04), V(.045, -.335, FZ - .034), V(.068, -.4, FZ - .012)], .013, 24, 8).caixa('preto', V(-.078, Y0 + .1, FZ + .034), .028, .078, .036);
    for (const s of [-1, 1]) for (const y of [-.47, -.56, -.64]) l.tubo('preto', V(s * .07, y, FZ), V(s * .07, y + .022, FZ), .0262, .0272, 18);
    this.baixo.add(l.montar(mt)); this.rFrente = roda(mt, false); this.rFrente.position.set(0, Y0, FZ); this.baixo.add(this.rFrente); this.direcao.add(this.baixo);
    // luvas: palma sobre a manopla, dedos em volta dela e indicador no freio
    const mao = new Molde(); for (const s of [-1, 1]) { const p = punho(s).add(V(0, .032, -.028)); mao.bola('luva', p.clone().add(V(0, .016, .016)), .05, .021, .037, new THREE.Quaternion().setFromEuler(new THREE.Euler(.35, -s * .16, 0))).bola('luva', p.clone().add(V(s * .004, .006, .05)), .036, .023, .034);
      for (let i = 0; i < 4; i++) { const x = p.x - s * .034 + s * i * .0225, y = p.y, z = p.z; if (i === 0) mao.curva('luva', [V(x, y + .024, z + .002), V(x - s * .006, y + .022, z - .038), V(x - s * .008, y + .004, z - .066), V(x - s * .006, y - .012, z - .064)], .0092, 14, 9); else mao.curva('luva', [V(x, y + .025, z + .006), V(x, y + .02, z - .024), V(x, y - .004, z - .033), V(x, y - .022, z - .014)], .0098, 14, 9); mao.bola('manga', V(x, y + .03, z - .004), .0092, .006, .011); }
      mao.curva('luva', [V(p.x - s * .036, p.y + .012, p.z + .034), V(p.x - s * .054, p.y + .002, p.z + .016), V(p.x - s * .05, p.y - .018, p.z)], .0105, 12, 9).bola('preto', p.clone().add(V(s * .004, .034, .034)), .016, .004, .011); }
    this.maos.add(mao.montar(mt)); this.direcao.add(this.maos);
    // braços e pernas: cilindros esticados entre as juntas a cada quadro
    const membro = (m: Mat, r0: number, r1: number, l: number, riscos: number[] = []) => { const k = new Molde(); for (const y of riscos) { const r = (q: number) => r0 + (r1 - r0) * q + .0012; k.tubo('vermelho', V(0, y, 0), V(0, y + .045, 0), r(y), r(y + .045), 18); } k.tubo(m, V(0, 0, 0), V(0, 1, 0), r0, r1, 16).bola(m, V(0, 1, 0), r1, r1 / l, r1).bola(m, V(0, 0, 0), r0, r0 / l, r0); /* pontas redondas, para as juntas fecharem */ return k.montar(mt); };
    for (const s of [-1, 1]) { for (const [p, r0, r1] of [[0, .03, .043], [1, .046, .064]]) { const mesh = membro(s < 0 ? 'branca' : 'manga', r0, r1, .285, p ? [] : s < 0 ? [.34] : [.3, .42, .72]); this.piloto.add(mesh); this.bracos.push({ mesh, s, parte: p }); } for (const [p, r0, r1] of [[0, .042, .062], [1, .068, .085]]) { const mesh = membro('calca', r0, r1, .42); this.piloto.add(mesh); this.pernas.push({ mesh, s, parte: p }); } const j = new Molde().bola('calca', V(0, 0, 0), .066); const je = j.montar(mt); je.name = `joelho${s}`; this.piloto.add(je);
      const t = new Molde(); t.bola('tenis', V(0, .045, -.05), .047, .04, .13).bola('tenis', V(0, .075, .03), .04, .055, .062).caixa('sola', V(0, .014, -.02), .086, .02, .25); const tm = t.montar(mt); this.tenis.push(tm); this.piloto.add(tm); const pd = new Molde().caixa('preto', V(0, -.006, 0), .1, .016, .1).montar(mt); pd.name = `pedal${s}`; this.raiz.add(pd); }
    this.piloto.add(this.c.tronco, this.c.cabeca, this.c.pescoco, ...this.c.ombros); this.raiz.add(this.piloto); this.verDeFora(false);
    // cavalete da vitrine do menu
    const c = new Molde(); for (const s of [-1, 1]) c.tubo('preto', V(s * .1, R, EIXO), V(s * .17, .01, EIXO + .15), .009).tubo('preto', V(s * .1, R, EIXO), V(s * .17, .01, EIXO - .13), .009).tubo('preto', V(s * .17, .01, EIXO - .13), V(s * .17, .01, EIXO + .15), .009); this.cavalete = c.montar(mt); this.raiz.add(this.cavalete); this.vitrine(false);
  }
  /** De fora o piloto aparece inteiro; em primeira pessoa o tronco e o capacete só fazem sombra. */
  verDeFora(v: boolean) { this.fora = v; for (const m of this.c.mats) { m.colorWrite = m.depthWrite = v; } }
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
    const A = this.alto.clone().applyAxisAngle(V(1, 0, 0), this.balanca.rotation.x).add(this.balanca.position).sub(this.link.position); this.link.rotation.x = -Math.atan2(A.y, A.z); this.esticar(this.mola, V(0, .425, .125), V(0, 0, -.115).applyAxisAngle(V(1, 0, 0), this.link.rotation.x).add(this.link.position));
    // pedala no embalo certo; sem pedalar, volta para os pés nivelados
    const vr = b?.vel ?? 0; if (b && b.pedalando > 0 && !b.noAr && vr < 14) this.ang += dt * Math.min(11, 3 + vr * .8); else { const alvo = Math.round(this.ang / Math.PI) * Math.PI; this.ang += (alvo - this.ang) * Math.min(1, dt * 7); }
    this.pedivela.rotation.x = -this.ang; const mc = this.pedivela.position;
    this.raiz.updateMatrixWorld(); const inv = this.raiz.matrixWorld.clone().invert(), pt = V(0, 0, 0), ombros = [V(0, 0, 0), V(0, 0, 0)], contra = (b?.whip ?? 0) * .3; /* no whip o corpo fica mais em pé que a bike */
    for (const [i, s] of [-1, 1].entries()) {
      const pe = V(s * .078, 0, s * .165).applyAxisAngle(V(1, 0, 0), -this.ang).add(mc).add(V(s * .055, 0, 0)); this.raiz.getObjectByName(`pedal${s}`)!.position.copy(pe); this.tenis[i].position.copy(pe); this.tenis[i].rotation.y = -s * .1;
      const torn = pe.clone().add(V(0, .1, .04)), quadril = V(s * .1, .95, .45), joelho = this.junta(torn, quadril, .42, .42, V(s * .55, .1, -1)); this.piloto.getObjectByName(`joelho${s}`)!.position.copy(joelho);
      for (const p of this.pernas) if (p.s === s) this.esticar(p.mesh, p.parte ? joelho : torn, p.parte ? quadril : joelho);
      pt.copy(punho(s)).add(V(s * .006, .038, .036)); this.direcao.localToWorld(pt).applyMatrix4(inv); /* o ombro acompanha a cabeça: preso só na bike, ao deitar ele passava na frente da câmera */ const ombro = cabeca && !this.fora ? cabeca.localToWorld(V(s * .2, -.26, .16)).applyMatrix4(inv) : V(s * .172, 1.29 + (b?.noAr ? .03 : 0), .13 + corpo * 1.3).applyAxisAngle(V(0, 0, 1), contra); ombros[i].copy(ombro); const cot = this.junta(pt, ombro, .27, .3, V(s, -.25, .3)); for (const p of this.bracos) if (p.s === s) this.esticar(p.mesh, p.parte ? cot : pt, p.parte ? ombro : cot); this.esticar(this.c.ombros[i], ombro, ombro.clone().lerp(cot, .6));
    }
    const { tronco, cabeca: cb, pescoco } = this.c, om = ombros[0].clone().add(ombros[1]).multiplyScalar(.5), qd = V(0, .95, .45), alt = om.distanceTo(qd); this.esticar(tronco, qd, om.clone()); tronco.scale.y = alt;
    if (cabeca && !this.fora) { cb.position.copy(cabeca.localToWorld(V(0, 0, .1)).applyMatrix4(inv)); cb.quaternion.setFromRotationMatrix(inv.clone().multiply(cabeca.matrixWorld)); } else { cb.position.copy(om).add(V(0, .19, -.12)); cb.rotation.set(-this.raiz.rotation.x * .8, (b?.whip ?? 0) * .8, contra * 1.2, 'YXZ'); }
    this.esticar(pescoco, om, cb.position);
  }
}
