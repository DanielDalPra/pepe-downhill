import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Quadro } from '../jogo/fita';
import type { Pintura } from './pintura';

/**
 * A bike do Daniel, feita pelas fotos dele: Kona Stinky 2005 de alumínio cru, garfo de mesa dupla com canelas laranja e hastes douradas, roda 27,5 na frente e 26 atrás. Sem logotipos.
 * Origem no chão, no meio do entre-eixos; -Z é a frente. O entre-eixos é o da física, que rola com o raio médio das duas rodas.
 */
const R = .36, RF = .371, RT = .349, EIXO = .61, ANG = .471; // ângulo de direção: 63° do chão
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Mat = keyof ReturnType<typeof materiais>;
function materiais() {
  const m = (color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return { quadro: m(0xc3c7ca, .36, .5), segunda: m(0x17181a, .4, .1), haste: m(0xb5832f, .26, .6), aro: m(0x17181a, .5, .1), preto: m(0x17181a, .55, .1), plastico: m(0x1d1e20, .8), bronze: m(0x1a1b1d, .42, .3), ouro: m(0xb5832f, .26, .6), garfo: m(0xe8501a, .38, .05), metal: m(0xa9adb0, .32, .75), pneu: m(0x4a4038, .95), cravo: m(0x7d6652, 1), azul: m(0x2a2b2e, .4, .3), laranja: m(0xd8582a, .5), luva: m(0x16171a, .92), manga: m(0x303339, .93), branca: m(0xd2d0cb, .9), vermelho: m(0xc8281e, .85), calca: m(0x33363c, .97), tenis: m(0x4a3726, .92), sola: m(0x2a211a, .95) };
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
function roda(mt: ReturnType<typeof materiais>, R: number, tras: boolean) {
  const m = new Molde(), P = R - .034;
  m.anel('pneu', V(0, 0, 0), P, .03, 1.02, 72).anel('preto', V(0, 0, 0), P - .034, .013, 1.25, 56);
  // cravos: par central alternado, transição e lateral, como no pneu que aparece na run
  const cr = (a: number, x: number, w: number, c: number, alt: number, inc: number) => { const r = R - .006 - Math.abs(x) * Math.abs(x) * 13; m.por('cravo', new THREE.BoxGeometry(w, alt, c), V(x, Math.cos(a) * r, Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(a, 0, inc, 'XYZ'))); };
  for (let i = 0; i < 66; i++) { const a = i / 66 * Math.PI * 2; if (i % 2) for (const s of [-1, 1]) cr(a, s * .0085, .013, .017, .012, 0); else for (const s of [-1, 1]) cr(a, s * .019, .009, .015, .012, -s * .5); for (const s of [-1, 1]) cr(a + .02, s * .029, .008, .02, .013, -s * .95); }
  for (const x of [-1, 1]) for (let k = 0; k < 3; k++) m.por('aro', new THREE.TorusGeometry(P - .036, .0075, 6, 16, 1.25).rotateZ(k * 2.094 + .3).rotateY(Math.PI / 2), V(x * .0135, 0, 0)); // adesivos do aro
  m.disco('preto', 0, .024, .1).disco('azul', -.045, .03, .008).disco('azul', .045, .03, .008);
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, l = i % 2 ? 1 : -1, d = a + (i % 4 < 2 ? .32 : -.32); m.tubo('metal', V(l * .04, Math.cos(d) * .026, Math.sin(d) * .026), V(l * .006, Math.cos(a) * (P - .04), Math.sin(a) * (P - .04)), .0011, .0011, 4); }
  // disco de freio com braços vazados
  m.anel('metal', V(-.056, 0, 0), .091, .0085, .14, 40); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; m.tubo('metal', V(-.056, Math.cos(a) * .022, Math.sin(a) * .022), V(-.056, Math.cos(a + .5) * .086, Math.sin(a + .5) * .086), .004, .004, 5); }
  if (tras) for (let i = 0; i < 7; i++) m.disco('metal', .034 + i * .0048, .054 - i * .0052, .0022, 22);
  return m.montar(mt);
}
/** Quatro rostos de anime originais, em fila, com a borda branca de adesivo recortado. */
function desenhaAdesivos() {
  const c = document.createElement('canvas'), L = 320; c.width = L * 4; c.height = L; const g = c.getContext('2d')!; g.lineJoin = g.lineCap = 'round';
  const tipos = [{ h: '#f48fb8', s: '#c95689', o: '#3c8fd6', p: 'marias' }, { h: '#6ec3ee', s: '#3786bd', o: '#8a55d0', p: 'curto' }, { h: '#f7d467', s: '#c99828', o: '#2fa36b', p: 'longo' }, { h: '#8d6bd1', s: '#5b3fa0', o: '#e0567a', p: 'coque' }];
  tipos.forEach((q, i) => {
    const X = i * L + L / 2, f = (cor: string, d: () => void) => { g.fillStyle = cor; g.beginPath(); d(); g.fill(); };
    const contorno = () => { g.beginPath(); g.ellipse(X, 142, 104, 106, 0, 0, 7); if (q.p === 'marias') for (const s of [-1, 1]) { g.moveTo(X + s * 92, 110); g.ellipse(X + s * 112, 172, 28, 84, -s * .22, 0, 7); } if (q.p === 'longo') { g.moveTo(X + 104, 160); g.ellipse(X, 206, 112, 100, 0, 0, 7); } if (q.p === 'coque') for (const s of [-1, 1]) { g.moveTo(X + s * 70, 50); g.ellipse(X + s * 74, 52, 38, 38, 0, 0, 7); } g.moveTo(X + 70, 270); g.ellipse(X, 276, 78, 40, 0, 0, 7); };
    contorno(); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 22; g.stroke(); g.fill(); contorno(); g.fillStyle = q.s; g.fill(); // cabelo de trás
    f('#f6f3ee', () => g.ellipse(X, 284, 66, 34, 0, 0, 7)); f(q.o, () => { g.moveTo(X - 30, 256); g.lineTo(X, 284); g.lineTo(X + 30, 256); g.lineTo(X + 24, 298); g.lineTo(X, 284); g.lineTo(X - 24, 298); }); f('#f7cdb4', () => g.rect(X - 15, 222, 30, 34));
    f('#ffe0cc', () => { g.moveTo(X - 78, 140); g.bezierCurveTo(X - 78, 214, X - 28, 240, X, 244); g.bezierCurveTo(X + 28, 240, X + 78, 214, X + 78, 140); g.bezierCurveTo(X + 74, 70, X - 74, 70, X - 78, 140); });
    for (const s of [-1, 1]) { const x = X + s * 38, pisca = i === 1 && s > 0; if (pisca) { g.strokeStyle = '#33232b'; g.lineWidth = 8; g.beginPath(); g.arc(x, 174, 19, 3.5, 5.9); g.stroke(); } else { f('#fff', () => g.ellipse(x, 168, 20, 27, 0, 0, 7)); f(q.o, () => g.ellipse(x, 171, 16, 24, 0, 0, 7)); f('#241a2c', () => g.ellipse(x, 171, 8, 14, 0, 0, 7)); f('#fff', () => { g.ellipse(x - 6, 159, 6, 8, 0, 0, 7); g.moveTo(x + 9, 184); g.ellipse(x + 6, 184, 3.5, 4, 0, 0, 7); }); g.strokeStyle = '#33232b'; g.lineWidth = 7; g.beginPath(); g.arc(x, 166, 23, 3.5, 5.95); g.stroke(); } f('#ff9d9d88', () => g.ellipse(X + s * 54, 204, 13, 7, 0, 0, 7)); }
    g.strokeStyle = '#a5483f'; g.lineWidth = 5; g.beginPath(); g.arc(X, 208, 11, .35, 2.8); g.stroke();
    f(q.h, () => { g.moveTo(X - 100, 168); g.bezierCurveTo(X - 118, 20, X + 118, 20, X + 100, 168); g.lineTo(X + 78, 128); g.lineTo(X + 58, 142); g.lineTo(X + 42, 112); g.lineTo(X + 12, 140); g.lineTo(X - 6, 108); g.lineTo(X - 38, 142); g.lineTo(X - 56, 116); g.lineTo(X - 78, 146); }); g.strokeStyle = '#ffffff77'; g.lineWidth = 9; g.beginPath(); g.arc(X, 142, 82, 4.0, 4.9); g.stroke();
    if (q.p === 'marias') for (const s of [-1, 1]) f(q.h, () => g.ellipse(X + s * 112, 176, 20, 72, -s * .22, 0, 7)); if (q.p === 'coque') for (const s of [-1, 1]) f(q.h, () => g.ellipse(X + s * 74, 52, 30, 30, 0, 0, 7)); if (q.p === 'marias' || q.p === 'longo') for (const s of [-1, 1]) f('#d8323c', () => { g.moveTo(X + s * 84, 92); g.lineTo(X + s * 112, 74); g.lineTo(X + s * 112, 108); });
  }); return c;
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
  return { tronco, cabeca, pescoco, ombros, camisa: mats.camisa, mats: Object.values(mats) };
}
const MC = V(0, .35, .17), TOPO = V(0, .98, -.244), dirY = V(0, Math.cos(ANG), Math.sin(ANG)), BASE = TOPO.clone().addScaledVector(dirY, -.125), PIVO = V(0, .368, .238), SELIM = V(0, .8, .325);
export class Bike3D {
  private c = corpo(); private link = new THREE.Group(); private alto = V(0, 0, 0); private fora = false;
  raiz = new THREE.Group(); piloto = new THREE.Group();
  private mt = materiais(); private direcao = new THREE.Group(); private baixo = new THREE.Group(); private rFrente: THREE.Object3D = new THREE.Group(); private rTras: THREE.Object3D = new THREE.Group(); private pecas: THREE.Object3D[] = []; private modelo = ''; private adesivo?: THREE.MeshStandardMaterial; private balanca = new THREE.Group(); private mola = new THREE.Group(); private pedivela = new THREE.Group();
  private bracos: { mesh: THREE.Object3D; s: number; parte: number }[] = []; private pernas: { mesh: THREE.Object3D; s: number; parte: number }[] = []; private maos = new THREE.Group(); private tenis: THREE.Object3D[] = []; private manetes: THREE.Group[] = [];
  private apoio = V(0, .425, .125); private braco = V(0, 0, -.115); private ang = Math.PI / 2; private cavalete: THREE.Object3D;
  constructor() {
    const mt = this.mt; this.raiz.add(this.balanca, this.mola, this.link); this.direcao.add(this.baixo);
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
    this.direcao.add(d.montar(mt));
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
    const c = new Molde(); for (const s of [-1, 1]) c.tubo('preto', V(s * .1, R, EIXO), V(s * .17, .01, EIXO + .15), .009).tubo('preto', V(s * .1, R, EIXO), V(s * .17, .01, EIXO - .13), .009).tubo('preto', V(s * .17, .01, EIXO - .13), V(s * .17, .01, EIXO + .15), .009); this.cavalete = c.montar(mt); this.raiz.add(this.cavalete); this.vitrine(false); this.vestir('stinky');
  }
  /** Troca quadro, amortecedor, garfo e rodas. Guidão, pedivela, selim e piloto ficam no mesmo lugar em todas, então a pilotagem não muda. */
  private vestir(nome: string) {
    if (nome === this.modelo) return; this.modelo = nome; for (const o of [...this.pecas, this.rFrente, this.rTras]) { o.removeFromParent(); o.traverse(m => { (m as THREE.Mesh).geometry?.dispose(); }); } this.pecas = []; this.adesivo?.map?.dispose(); this.adesivo?.dispose(); this.adesivo = undefined;
    if (nome === 'slash' || nome === 'stumpjumper-st' || nome === 'stumpjumper-2011') this.trilha(nome); else this.stinky();
    if (this.vulto) this.espectro();
  }
  /** Kona Stinky 2005, com garfo de mesa dupla. */
  private stinky() {
    const mt = this.mt, por = (pai: THREE.Object3D, m: Molde) => { const o = m.montar(mt); pai.add(o); this.pecas.push(o); }, LINK = V(0, .64, .2), d = new Molde();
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
    this.balanca.position.copy(PIVO); por(this.balanca, b); this.rTras = roda(mt, RT, true); this.rTras.position.copy(E); this.balanca.add(this.rTras);
    // amortecedor de mola; o comprimento acompanha a balança
    const am = new Molde(); am.tubo('metal', V(0, 0, 0), V(0, 1, 0), .009).tubo('preto', V(0, .55, 0), V(0, 1, 0), .02); const esp: THREE.Vector3[] = []; for (let i = 0; i <= 98; i++) { const a = i / 98 * Math.PI * 2 * 7; esp.push(V(Math.cos(a) * .031, .1 + i / 98 * .76, Math.sin(a) * .031)); } am.por('preto', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(esp), 168, .0062, 6)); por(this.mola, am); q.tubo('metal', V(.012, .6, .045), V(.012, .49, .07), .018).tubo('garfo', V(.012, .605, .044), V(.012, .59, .047), .0185); por(this.raiz, q);
    // link: gira na chapa do quadro, sobe com a balança atrás e aperta a mola na frente
    const lk = new Molde(); for (const s of [-1, 1]) { const x = s * .044; lk.tubo('preto', V(x, .012, -.115), V(x, .022, 0), .0075).tubo('preto', V(x, -.014, -.115), V(x, -.024, 0), .0075).tubo('preto', V(x, .022, 0), V(x, .013, .213), .0075).tubo('preto', V(x, -.024, 0), V(x, -.012, .213), .0075); for (const [y, z] of [[0, .06], [0, .13]]) lk.tubo('preto', V(x, y - .017, z), V(x, y + .017, z + .025), .005); for (const [z, r] of [[-.115, .017], [0, .026], [.213, .017]]) lk.tubo('preto', V(x - .006, 0, z), V(x + .006, 0, z), r).tubo('metal', V(x + s * .006, 0, z), V(x + s * .009, 0, z), r * .5); } lk.tubo('preto', V(-.044, 0, -.115), V(.044, 0, -.115), .008); this.link.position.copy(LINK); por(this.link, lk); this.apoio.set(0, .425, .125); this.braco.set(0, 0, -.115);
    // coroa e hastes douradas
    const FZ = -.045; for (const [y, h] of [[-.004, .026], [-.148, .034]]) { d.caixa('preto', V(0, y, FZ * .75), .125, h, .038).tubo('preto', V(0, y - h / 2, 0), V(0, y + h / 2, 0), .031); for (const s of [-1, 1]) d.tubo('preto', V(s * .07, y - h / 2 - .002, FZ), V(s * .07, y + h / 2 + .002, FZ), .0275); }
    for (const s of [-1, 1]) d.tubo('haste', V(s * .07, -.47, FZ), V(s * .07, .016, FZ), .02, .02, 20).tubo('preto', V(s * .07, .014, FZ), V(s * .07, .023, FZ), .0205).tubo('metal', V(s * .07, .023, FZ), V(s * .07, .03, FZ), .009);
    por(this.direcao, d);
    // parte móvel: canelas, arco, para-lama e roda
    const Y0 = -.719 + (RF - R) / Math.cos(ANG), l = new Molde(); for (const s of [-1, 1]) { l.tubo('garfo', V(s * .07, Y0 - .012, FZ), V(s * .07, -.375, FZ), .0235, .0275, 18).tubo('preto', V(s * .07, -.385, FZ), V(s * .07, -.37, FZ), .0285).caixa('garfo', V(s * .07, Y0 - .004, FZ + .008), .032, .07, .046).tubo('preto', V(s * .055, Y0, FZ), V(s * .091, Y0, FZ), .014); }
    l.curva('garfo', [V(-.068, -.43, FZ - .014), V(-.056, -.345, FZ - .034), V(0, -.312, FZ - .042), V(.056, -.345, FZ - .034), V(.068, -.43, FZ - .014)], .0155, 24, 10).curva('garfo', [V(-.068, -.4, FZ - .012), V(-.045, -.335, FZ - .034), V(0, -.318, FZ - .04), V(.045, -.335, FZ - .034), V(.068, -.4, FZ - .012)], .013, 24, 8).caixa('preto', V(-.078, Y0 + .1, FZ + .034), .028, .078, .036);
    for (const s of [-1, 1]) for (const y of [-.47, -.56, -.64]) l.tubo('preto', V(s * .07, y, FZ), V(s * .07, y + .022, FZ), .0262, .0272, 18);
    por(this.baixo, l); this.rFrente = roda(mt, RF, false); this.rFrente.position.set(0, Y0, FZ); this.baixo.add(this.rFrente);
  }
  /** As três de trilha: garfo de mesa simples, mesa curta e amortecedor a ar. */
  private trilha(nome: 'slash' | 'stumpjumper-st' | 'stumpjumper-2011') {
    const mt = this.mt, por = (pai: THREE.Object3D, m: Molde) => { const o = m.montar(mt); pai.add(o); this.pecas.push(o); }, velha = nome === 'stumpjumper-2011', slash = nome === 'slash', RA = velha ? .346 : .372, q = new Molde();
    const CANO = velha ? V(0, .7, .273) : slash ? V(0, .735, .285) : V(0, .665, .262), alto = TOPO.clone().addScaledVector(dirY, -.034), baixo = BASE.clone().addScaledVector(dirY, .022), sob: Mat = velha ? 'segunda' : 'quadro';
    // caixa de direção mais grossa embaixo
    q.tubo('quadro', BASE.clone().addScaledVector(dirY, -.004), TOPO, .034, .029, 22).tubo('preto', TOPO.clone().addScaledVector(dirY, -.006), TOPO.clone().addScaledVector(dirY, .005), .031).tubo('preto', BASE.clone().addScaledVector(dirY, -.012), BASE.clone().addScaledVector(dirY, -.004), .033);
    if (slash) {
      // tubo inferior reto e muito grosso, com proteção preta por baixo; superior largo que afina até o canote
      const pe = MC.clone().add(V(0, .036, -.03)); q.tubo('quadro', baixo, pe, .039, .045, 22).bola('quadro', pe, .046, .046, .05).tubo('segunda', baixo.clone().add(V(0, -.052, -.012)).lerp(pe, .32), pe.clone().add(V(0, -.018, -.012)), .034, .04, 18); q.bola('quadro', baixo, .04);
      q.curva('quadro', [alto.clone().add(V(0, -.004, .006)), V(0, .862, -.06), V(0, .765, .12), V(0, .722, .262)], .0295, 30, 16).bola('quadro', alto, .034, .034, .036).tubo('quadro', V(0, .705, .19), V(0, .655, .215), .02, .02);
      q.tubo('quadro', MC, V(0, .52, .222), .03, .024, 18).tubo('quadro', V(0, .52, .222), CANO, .024, .0215, 18);
    } else if (!velha) {
      // superior que desce em arco, inferior com a barriga perto da caixa e o braço que segura o amortecedor só de um lado
      q.curva('quadro', [alto, V(0, .865, -.09), V(0, .752, .08), V(0, .672, .232)], .0235, 30, 14).curva(sob, [baixo.clone().add(V(0, .006, 0)), V(0, .775, -.195), V(0, .55, -.0), MC.clone().add(V(0, .024, -.02))], .034, 34, 16).bola('quadro', baixo, .035);
      q.curva('quadro', [V(.026, .772, .045), V(.036, .7, .07), V(.034, .6, .1), V(.026, .455, .118)], .0145, 24, 12).tubo('quadro', MC, V(0, .5, .216), .026, .023, 16).tubo('quadro', V(0, .5, .216), CANO, .023, .021, 16);
    } else {
      // vermelho em cima, preto embaixo, com a curva do inferior bem marcada
      q.curva('quadro', [alto, V(0, .885, -.1), V(0, .79, .085), V(0, .706, .25)], .0225, 30, 14).curva('segunda', [baixo, V(0, .76, -.215), V(0, .56, -.05), V(0, .41, .075), MC], .033, 36, 16).tubo('segunda', MC, CANO, .0215, .02, 16).tubo('quadro', CANO.clone().add(V(0, -.05, -.018)), CANO, .0218, .0212, 16).tubo('quadro', V(0, .795, .06), V(0, .765, .13), .014, .014);
      q.tubo('quadro', baixo, V(0, .742, -.2), .035, .034, 18);
    }
    q.tubo(sob, V(-.046, .35, .17), V(.046, .35, .17), .031).tubo(sob, V(-.03, PIVO.y, PIVO.z), V(.03, PIVO.y, PIVO.z), .022).tubo(sob, MC, PIVO, .025);
    // canote com regulagem de altura e selim
    const eixo = SELIM.clone().sub(CANO).normalize(); q.tubo('preto', CANO.clone().addScaledVector(eixo, -.006), CANO.clone().addScaledVector(eixo, .012), .026).tubo('preto', CANO, CANO.clone().lerp(SELIM, .55), .0165).tubo('preto', CANO.clone().lerp(SELIM, .5), CANO.clone().lerp(SELIM, .6), .019).tubo('metal', CANO.clone().lerp(SELIM, .55), SELIM, .013); q.bola('preto', SELIM.clone().add(V(0, .03, .05)), .07, .019, .08).bola('preto', SELIM.clone().add(V(0, .034, -.06)), .024, .017, .115);
    // balança: braço de baixo e tirante de cima; o tirante termina no link
    const LINK = slash ? V(0, .622, .245) : velha ? V(0, .59, .236) : V(0, .572, .236), E = V(0, RA, EIXO).sub(PIVO), ALTO = (slash ? V(0, .632, .372) : V(0, .585, .352)).sub(PIVO), b = new Molde(); this.alto = ALTO;
    for (const s of [-1, 1]) { b.tubo('quadro', V(s * .036, 0, 0), V(s * .05, -.002, .1), slash ? .02 : .016, .016).tubo('quadro', V(s * .05, -.002, .1), V(s * .076, E.y, E.z - .02), .016, .0135).tubo('quadro', V(s * .054, ALTO.y, ALTO.z), V(s * .077, E.y + .02, E.z - .008), slash ? .015 : .0115, .011).caixa(slash ? 'quadro' : 'segunda', V(s * .078, E.y + .006, E.z - .008), .012, .05, .058, .5).tubo('preto', V(s * .068, E.y, E.z), V(s * .09, E.y, E.z), .013).tubo('preto', V(s * .03, ALTO.y, ALTO.z), V(s * .064, ALTO.y, ALTO.z), .0105); }
    b.caixa('preto', V(-.078, E.y + .085, E.z - .055), .028, .066, .038, .5); // pinça do freio
    if (!velha) { for (let k = 0; k < 8; k++) { const r = .098 - k * .0095; b.por(k % 2 ? 'preto' : 'metal', new THREE.TorusGeometry(r - .006, .0055, 5, 34).rotateY(Math.PI / 2), V(.036 + k * .0042, E.y, E.z)); } } // cassete grande de uma coroa só
    b.tubo('preto', V(.078, E.y - .02, E.z + .01), V(.086, E.y - .1, E.z + .005), .012).tubo('preto', V(.072, E.y - .1, E.z), V(.072, E.y - (velha ? .17 : .2), E.z - .05), .0085); for (const [y0, y1, z1] of [[.044, velha ? .04 : .07, 0], [-.066, velha ? -.165 : -.195, -.055]]) b.tubo('metal', V(.052, MC.y - PIVO.y + y0, MC.z - PIVO.z), V(.052, E.y + y1, E.z + z1), .0045, .0045, 6);
    this.balanca.position.copy(PIVO); por(this.balanca, b); this.rTras = roda(mt, RA, true); this.rTras.position.copy(E); this.balanca.add(this.rTras);
    // link e amortecedor: em pé na Slash, deitado por baixo do tubo superior nas Stumpjumper
    const lk = new Molde(), braco = slash ? V(0, .004, -.125) : V(0, .062, -.05), tras = ALTO.clone().add(PIVO).sub(LINK); this.braco.copy(braco); this.apoio.copy(slash ? V(0, .425, .132) : velha ? V(0, .806, -.012) : V(0, .772, .012));
    for (const s of [-1, 1]) { const x = s * (slash ? .036 : .034), cor: Mat = slash ? 'quadro' : 'segunda', P = (v: THREE.Vector3) => v.clone().setX(x); lk.tubo(cor, V(x, 0, 0), P(tras), .0125, .0105).tubo(cor, V(x, 0, 0), P(braco), .0125, .0105).tubo(cor, P(tras), P(braco), .008, .008).tubo('preto', V(x - .008, 0, 0), V(x + .008, 0, 0), .021).tubo('metal', V(x + s * .008, 0, 0), V(x + s * .011, 0, 0), .011); for (const v of [tras, braco]) lk.tubo('preto', P(v).add(V(-.007, 0, 0)), P(v).add(V(.007, 0, 0)), .014); }
    lk.tubo('preto', V(-.04, braco.y, braco.z), V(.04, braco.y, braco.z), .0075).tubo('preto', V(-.05, 0, 0), V(.05, 0, 0), .011); this.link.position.copy(LINK); por(this.link, lk);
    const am = new Molde(); am.tubo('preto', V(0, .4, 0), V(0, .95, 0), .0235, .0235, 20).tubo('preto', V(0, .92, 0), V(0, 1, 0), .013).tubo('ouro', V(0, .06, 0), V(0, .42, 0), .0115).tubo('preto', V(0, 0, 0), V(0, .1, 0), .016); if (slash) am.tubo('preto', V(.034, .42, -.012), V(.034, .8, -.012), .0135); por(this.mola, am);
    q.tubo('preto', this.apoio.clone().add(V(-.024, 0, 0)), this.apoio.clone().add(V(.024, 0, 0)), .014); if (!slash) q.tubo(velha ? 'quadro' : 'quadro', this.apoio.clone().add(V(0, .004, 0)), this.apoio.clone().add(V(0, .045, -.004)), .013); else q.caixa('quadro', V(0, .41, .118), .05, .04, .05, .3); por(this.raiz, q);
    // garfo: uma mesa só, embaixo da caixa de direção; as hastes entram nela
    const FZ = -.045, d = new Molde(); d.caixa('preto', V(0, -.15, FZ * .7), .112, .03, .042).tubo('preto', V(0, -.168, 0), V(0, -.134, 0), .032); for (const s of [-1, 1]) d.tubo('preto', V(s * .066, -.178, FZ), V(s * .066, -.132, FZ), .0245, .0265, 18).tubo('haste', V(s * .066, -.47, FZ), V(s * .066, -.15, FZ), .018, .018, 20).tubo('metal', V(s * .066, -.132, FZ), V(s * .066, -.126, FZ), .0125); por(this.direcao, d);
    const Y0 = -.719 + (RA - R) / Math.cos(ANG), l = new Molde(); for (const s of [-1, 1]) l.tubo('garfo', V(s * .066, Y0 - .012, FZ), V(s * .066, -.41, FZ), .0195, .0245, 18).tubo('preto', V(s * .066, -.416, FZ), V(s * .066, -.402, FZ), .0252).caixa('garfo', V(s * .068, Y0 - .002, FZ + .008), .028, .056, .038).tubo('preto', V(s * .055, Y0, FZ), V(s * .088, Y0, FZ), .012);
    const arco = Y0 + RA + .024; l.curva('garfo', [V(-.066, -.45, FZ - .012), V(-.054, arco - .035, FZ - .03), V(0, arco, FZ - .036), V(.054, arco - .035, FZ - .03), V(.066, -.45, FZ - .012)], .0125, 26, 10).caixa('preto', V(-.076, Y0 + .09, FZ + .032), .026, .07, .034); por(this.baixo, l); this.rFrente = roda(mt, RA, false); this.rFrente.position.set(0, Y0, FZ); this.baixo.add(this.rFrente);
    if (slash) this.colarAdesivos(baixo, MC.clone().add(V(0, .036, -.03)));
  }
  /** Adesivos de personagens de anime no tubo inferior, dos dois lados. Desenhados aqui, sem personagem de ninguém. */
  private colarAdesivos(a: THREE.Vector3, b: THREE.Vector3) {
    const mapa = new THREE.CanvasTexture(desenhaAdesivos()); mapa.colorSpace = THREE.SRGBColorSpace; mapa.anisotropy = 8; this.adesivo = new THREE.MeshStandardMaterial({ map: mapa, transparent: true, alphaTest: .3, roughness: .35, side: THREE.DoubleSide });
    const eixo = b.clone().sub(a), n = eixo.length(), p0 = a.clone().addScaledVector(eixo, .13), alt = n * .72; for (const s of [-1, 1]) { const N = 14, M = 10, v: number[] = [], uv: number[] = [], id: number[] = [], ex = eixo.clone().normalize(), cima = V(1, 0, 0).cross(ex).normalize(); if (cima.y < 0) cima.negate();
      for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const f = i / N, w = (j / M - .5) * 1.9, r = .0402 + .0062 * (.13 + f * .72), p = p0.clone().addScaledVector(ex, f * alt).addScaledVector(V(s, 0, 0), Math.cos(w) * r).addScaledVector(cima, Math.sin(w) * r); v.push(p.x, p.y, p.z); /* em pé e legível dos dois lados */ uv.push(s < 0 ? f : 1 - f, j / M); } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const k = i * (M + 1) + j; id.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); const o = new THREE.Mesh(g, this.adesivo); o.receiveShadow = true; this.raiz.add(o); this.pecas.push(o); }
  }
  /** Escolhe o modelo e as cores. */
  pintar(p: Pintura) { this.vestir(p.modelo); const cru = p.modelo === 'stinky' && p.quadro === 0xc3c7ca; this.mt.quadro.metalness = cru ? .5 : .12; this.mt.quadro.roughness = cru ? .36 : .3; this.mt.segunda.color.set(p.segunda ?? 0x17181a); this.mt.haste.color.set(p.haste ?? 0xb5832f); this.mt.aro.color.set(p.aro ?? 0x17181a); this.mt.quadro.color.set(p.quadro); this.mt.garfo.color.set(p.garfo); this.mt.manga.color.set(p.camisa); this.c.camisa.color.set(p.camisa); }
  private vulto = false;
  /** Vira o fantasma: translúcido, claro e sem sombra. */
  fantasma() { this.vulto = true; this.verDeFora(true); this.espectro(); }
  private espectro() { this.raiz.traverse(o => { o.castShadow = o.receiveShadow = false; o.renderOrder = 3; }); for (const m of this.todos()) { m.transparent = true; m.emissive.set(0x9fd4ff); m.emissiveIntensity = .28; } }
  private *todos() { yield* Object.values(this.mt); yield* this.c.mats; if (this.adesivo) yield this.adesivo; }
  /** 0 some, 1 é o fantasma no máximo. */
  opacidade(v: boolean, f: number) { this.raiz.visible = v && f > .03; if (this.raiz.visible && this.vulto) for (const m of this.todos()) m.opacity = .42 * f; }
  /** De fora o piloto aparece inteiro; em primeira pessoa o tronco e o capacete só fazem sombra. */
  verDeFora(v: boolean) { this.fora = v; for (const m of this.c.mats) { m.colorWrite = m.depthWrite = v; } }
  /** No menu a bike fica parada no cavalete, sem piloto. */
  vitrine(v: boolean) { this.piloto.visible = this.maos.visible = !v; this.cavalete.visible = v; }
  /** Na queda o piloto larga a bike: braços, mãos e pernas saem de cena. */
  soltar(v: boolean) { this.piloto.visible = this.maos.visible = !v; }
  private esticar(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) { const d = b.clone().sub(a), n = d.length(); o.position.copy(a); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(n)); o.scale.set(1, n, 1); }
  /** Junta do meio de dois segmentos de comprimento l1 e l2, dobrada para o lado indicado. */
  private junta(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, lado: THREE.Vector3) { const d = b.clone().sub(a), n = Math.min(d.length(), (l1 + l2) * .999); d.normalize(); const x = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = lado.clone().addScaledVector(d, -lado.dot(d)).normalize(); return a.clone().addScaledVector(d, x).addScaledVector(p, h); }
  atualizar(b: Quadro | null, dt: number, esterco = b?.guidao ?? 0, corpo = 0, cabeca?: THREE.Object3D) {
    cabeca?.updateMatrixWorld();
    const cf = b?.frente.comp ?? .04, ct = b?.tras.comp ?? .04;
    this.direcao.rotation.y = -esterco; this.baixo.position.y = cf / Math.cos(ANG); this.rFrente.rotation.x = -(b?.frente.giro ?? 0); this.rTras.rotation.x = -(b?.tras.giro ?? 0);
    const E = this.rTras.position; this.balanca.rotation.x = -Math.asin(Math.min(.6, ct / E.z)); for (const [i, m] of this.manetes.entries()) m.rotation.y = (i ? 1 : -1) * ((i ? b?.tras : b?.frente)?.pressao ?? 0) * .16;
    const A = this.alto.clone().applyAxisAngle(V(1, 0, 0), this.balanca.rotation.x).add(this.balanca.position).sub(this.link.position); this.link.rotation.x = -Math.atan2(A.y, A.z); this.esticar(this.mola, this.apoio, this.braco.clone().applyAxisAngle(V(1, 0, 0), this.link.rotation.x).add(this.link.position));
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
