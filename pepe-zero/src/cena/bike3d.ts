import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Quadro } from '../jogo/fita';
import type { Pintura } from './pintura';
import { TELA, type Acervo, type Dados, type Pecas } from './acervo';

/**
 * Monta e mexe a bike e o piloto. As peças vêm do Blender (ferramentas/bikes), medidas em fotos de cada bike.
 * Origem no chão, no meio do entre-eixos; -Z é a frente. O entre-eixos é o da física, que rola com o raio médio das duas rodas.
 */
const R = .36, EIXO = .61, ANG = .471; // ângulo de direção: 63° do chão
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Mat = keyof ReturnType<typeof materiais>;
function materiais() {
  const m = (color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return { quadro: m(0xc3c7ca, .36, .5), pintura: m(0xffffff, .3, .1), segunda: m(0x17181a, .4, .1), haste: m(0xb5832f, .24, .75), aro: m(0x17181a, .5, .1), preto: m(0x191a1c, .5, .15), plastico: m(0x1b1c1e, .82), bronze: m(0x222326, .38, .45), ouro: m(0xb5832f, .24, .75), garfo: m(0xe8501a, .34, .05), metal: m(0xaeb2b6, .3, .85), raio: m(0x8d9195, .35, .8), disco: m(0xb9bcbf, .28, .9), cassete: m(0x9b9ea1, .34, .85), corrente: m(0x7d7a74, .42, .8), selim: m(0x18191b, .62), placa: m(0x1d1e21, .55), adesivo: Object.assign(m(0xffffff, .3), { alphaTest: .5 }), pneu: m(0x2b2825, .94), cravo: m(0x3a332c, 1), azul: m(0x1f56b8, .35, .5), laranja: m(0xd8582a, .4, .2), luva: m(0x16171a, .92), manga: m(0x303339, .93), branca: m(0xd2d0cb, .9), vermelho: m(0xc8281e, .85), calca: m(0x33363c, .97), tenis: m(0x4a3726, .92), sola: m(0x2a211a, .95) };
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
/** Recorta do quadro as faces de lado que ficam na faixa do adesivo e as afasta um fio. Assim ele não escorre para baixo do tubo. */
function decalque(g: THREE.BufferGeometry, [u0, y0, u1, y1]: number[]) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index!, p: number[] = [], n: number[] = [], uv: number[] = [], L = Math.hypot(u1 - u0, y1 - y0), ex = (u0 - u1) / L, ey = (y0 - y1) / L;
  for (let t = 0; t < I.count; t += 3) { const v = [0, 1, 2].map(k => { const i = I.getX(t + k), u = -P.getZ(i) - u1, y = P.getY(i) - y1; return { i, a: (u * ex + y * ey) / L, b: .5 - (u * -ey + y * ex) / L * 4 }; }); if (v.some(q => Math.abs(N.getX(q.i)) < .3 || q.a < -.05 || q.a > 1.05 || q.b < -.1 || q.b > 1.1)) continue;
    for (const q of v) { const nx = N.getX(q.i), ny = N.getY(q.i), nz = N.getZ(q.i), e = .0007; p.push(P.getX(q.i) + nx * e, P.getY(q.i) + ny * e, P.getZ(q.i) + nz * e); n.push(nx, ny, nz); uv.push(q.a, 1 - q.b); } }
  const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); d.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); d.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return d;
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
const MC = V(0, .35, .17), TOPO = V(0, .98, -.244);
/** Ponto (frente, altura) do Blender no espaço da bike. */
const Q = (p: number[]) => V(0, p[1], -p[0]);
export class Bike3D {
  private c = corpo(); private fora = false; private dd!: Dados; private L0 = .2; private r0 = 0;
  raiz = new THREE.Group(); piloto = new THREE.Group();
  private mt = materiais(); private direcao = new THREE.Group(); private baixo = new THREE.Group(); private rFrente = new THREE.Group(); private rTras = new THREE.Group(); private pecas: THREE.Object3D[] = []; private modelo = ''; private pedida?: Pintura; private tela = document.createElement('canvas'); private balanca = new THREE.Group(); private tirante = new THREE.Group(); private link = new THREE.Group(); private amFixo = new THREE.Group(); private amMovel = new THREE.Group(); private mola = new THREE.Group(); private pedivela = new THREE.Group();
  private bracos: { mesh: THREE.Object3D; s: number; parte: number }[] = []; private pernas: { mesh: THREE.Object3D; s: number; parte: number }[] = []; private maos = new THREE.Group(); private tenis: THREE.Object3D[] = []; private manetes: THREE.Group[] = [];
  private ang = Math.PI / 2; private cavalete: THREE.Object3D;
  constructor(private acervo: Acervo, leve = false) {
    const mt = this.mt, comum = acervo.pegar('comum')!; this.raiz.add(this.balanca, this.tirante, this.link, this.amFixo, this.amMovel, this.mola); this.balanca.add(this.rTras); this.direcao.add(this.baixo); this.baixo.add(this.rFrente); this.tela.width = this.tela.height = leve ? 1024 : 2048; const mapa = this.mt.pintura.map = new THREE.CanvasTexture(this.tela); mapa.colorSpace = THREE.SRGBColorSpace; mapa.anisotropy = 8;
    this.pedivela.position.copy(MC); this.pedivela.add(this.malhas(comum.pedivela)); this.raiz.add(this.pedivela);
    // direção: eixo local +Y é o eixo de direção
    const pivo = new THREE.Group(); pivo.position.copy(TOPO); pivo.rotation.x = ANG; pivo.add(this.direcao); this.raiz.add(pivo); this.direcao.add(this.malhas(comum.guidao));
    for (const s of [-1, 1]) { const mg = new THREE.Group(), m = this.malhas(comum.manete); if (s < 0) m.scale.x = -1; mg.position.set(s * .238, .053, -.044); mg.add(m); this.manetes.push(mg); this.direcao.add(mg); }
    // luvas: palma sobre a manopla, dedos em volta dela e indicador no freio
    const mao = new Molde(); for (const s of [-1, 1]) { const p = punho(s).add(V(0, .032, -.028)); mao.bola('luva', p.clone().add(V(0, .016, .016)), .05, .021, .037, new THREE.Quaternion().setFromEuler(new THREE.Euler(.35, -s * .16, 0))).bola('luva', p.clone().add(V(s * .004, .006, .05)), .036, .023, .034);
      for (let i = 0; i < 4; i++) { const x = p.x - s * .034 + s * i * .0225, y = p.y, z = p.z; if (i === 0) mao.curva('luva', [V(x, y + .024, z + .002), V(x - s * .006, y + .022, z - .038), V(x - s * .008, y + .004, z - .066), V(x - s * .006, y - .012, z - .064)], .0092, 14, 9); else mao.curva('luva', [V(x, y + .025, z + .006), V(x, y + .02, z - .024), V(x, y - .004, z - .033), V(x, y - .022, z - .014)], .0098, 14, 9); mao.bola('manga', V(x, y + .03, z - .004), .0092, .006, .011); }
      mao.curva('luva', [V(p.x - s * .036, p.y + .012, p.z + .034), V(p.x - s * .054, p.y + .002, p.z + .016), V(p.x - s * .05, p.y - .018, p.z)], .0105, 12, 9).bola('preto', p.clone().add(V(s * .004, .034, .034)), .016, .004, .011); }
    this.maos.add(mao.montar(mt)); this.direcao.add(this.maos);
    // braços e pernas: cilindros esticados entre as juntas a cada quadro
    const membro = (m: Mat, r0: number, r1: number, l: number, riscos: number[] = []) => { const k = new Molde(); for (const y of riscos) { const r = (q: number) => r0 + (r1 - r0) * q + .0012; k.tubo('vermelho', V(0, y, 0), V(0, y + .045, 0), r(y), r(y + .045), 18); } k.tubo(m, V(0, 0, 0), V(0, 1, 0), r0, r1, 16).bola(m, V(0, 1, 0), r1, r1 / l, r1).bola(m, V(0, 0, 0), r0, r0 / l, r0); /* pontas redondas, para as juntas fecharem */ return k.montar(mt); };
    for (const s of [-1, 1]) { for (const [p, r0, r1] of [[0, .03, .043], [1, .046, .064]]) { const mesh = membro(s < 0 ? 'branca' : 'manga', r0, r1, .285, p ? [] : s < 0 ? [.34] : [.3, .42, .72]); this.piloto.add(mesh); this.bracos.push({ mesh, s, parte: p }); } for (const [p, r0, r1] of [[0, .042, .062], [1, .068, .085]]) { const mesh = membro('calca', r0, r1, .42); this.piloto.add(mesh); this.pernas.push({ mesh, s, parte: p }); } const j = new Molde().bola('calca', V(0, 0, 0), .066); const je = j.montar(mt); je.name = `joelho${s}`; this.piloto.add(je);
      const t = new Molde(); t.bola('tenis', V(0, .045, -.05), .047, .04, .13).bola('tenis', V(0, .075, .03), .04, .055, .062).caixa('sola', V(0, .014, -.02), .086, .02, .25); const tm = t.montar(mt); this.tenis.push(tm); this.piloto.add(tm); const pd = this.malhas(comum.pedal); pd.name = `pedal${s}`; this.raiz.add(pd); }
    this.piloto.add(this.c.tronco, this.c.cabeca, this.c.pescoco, ...this.c.ombros); this.raiz.add(this.piloto); this.verDeFora(false);
    // cavalete da vitrine do menu
    const c = new Molde(); for (const s of [-1, 1]) c.tubo('preto', V(s * .1, R, EIXO), V(s * .17, .01, EIXO + .15), .009).tubo('preto', V(s * .1, R, EIXO), V(s * .17, .01, EIXO - .13), .009).tubo('preto', V(s * .17, .01, EIXO - .13), V(s * .17, .01, EIXO + .15), .009); this.cavalete = c.montar(mt); this.raiz.add(this.cavalete); this.vitrine(false);
  }
  /** Peças prontas, uma malha por material. As geometrias são do acervo e servem a todas as bikes na pista. */
  private malhas(p: Pecas[string]) { const g = new THREE.Group(); for (const [m, geo] of Object.entries(p)) { const o = new THREE.Mesh(geo, this.mt[geo.hasAttribute('uv') ? 'pintura' : m as Mat] ?? this.mt.preto); o.castShadow = o.receiveShadow = true; if (m === 'raio' || m === 'corrente') o.castShadow = false; g.add(o); } return g; }
  /** Troca quadro, suspensão, garfo e rodas. Guidão, pedivela e piloto ficam no mesmo lugar em todas, então a pilotagem não muda. */
  private vestir(nome: string, p: Pecas) {
    if (nome === this.modelo) return; this.modelo = nome; for (const o of this.pecas) o.removeFromParent(); this.pecas = []; const d = this.dd = this.acervo.dados(nome), por = (pai: THREE.Object3D, g?: Pecas[string]) => { if (!g) return; const o = this.malhas(g); pai.add(o); this.pecas.push(o); };
    por(this.raiz, p.quadro); por(this.balanca, p.balanca); por(this.tirante, p.tirante); por(this.link, p.link); por(this.amFixo, p.amort_fixo); por(this.amMovel, p.amort_movel); por(this.mola, p.mola); por(this.direcao, p.direcao); por(this.baixo, p.baixo);
    por(this.rFrente, this.acervo.pegar(d.RF > .36 ? 'roda29F' : 'roda26F')!.roda); por(this.rTras, this.acervo.pegar(d.RT > .36 ? 'roda29T' : 'roda26T')!.roda);
    this.balanca.position.copy(Q(d.pivo)); this.rTras.position.set(0, d.RT, EIXO).sub(this.balanca.position); this.link.position.copy(Q(d.link)); this.rFrente.position.set(0, -.719 + (d.RF - R) / Math.cos(ANG), -.045); this.amFixo.position.copy(Q(d.apoio)); this.mola.position.copy(this.amFixo.position); this.L0 = d.L; this.r0 = Math.hypot(d.alto[0] + d.link[0] - d.H[0], d.alto[1] + d.link[1] - d.H[1]);
    if (d.adesivo && p.quadro.quadro) { const g = decalque(p.quadro.quadro, d.adesivo), o = new THREE.Mesh(g, this.mt.adesivo); if (!this.mt.adesivo.map) { const m = this.mt.adesivo.map = new THREE.CanvasTexture(desenhaAdesivos()); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; this.mt.adesivo.needsUpdate = true; } o.receiveShadow = true; this.raiz.add(o); this.pecas.push(o); }
    if (this.vulto) this.espectro();
  }
  /** Quatro barras: o braço de baixo leva a roda, o tirante vai do ponto H ao link, e o link aperta o amortecedor. */
  private suspensao(comp: number) {
    const d = this.dd, [px, py] = d.pivo, ex = -EIXO - px, ey = d.RT - py, r = Math.hypot(ex, ey), th = Math.asin(Math.min(.999, (ey + comp) / r)) - Math.asin(ey / r), gira = (x: number, y: number, a: number) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    this.balanca.rotation.x = -th; const h = gira(d.H[0] - px, d.H[1] - py, -th); h[0] += px; h[1] += py;
    const [lx, ly] = d.link, q = Math.hypot(...d.alto), dx = h[0] - lx, dy = h[1] - ly, D = Math.hypot(dx, dy), x = (q * q - this.r0 * this.r0 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, q * q - x * x)); // o link fica sempre do lado de cima da linha entre ele e o ponto H
    const ax = (dx * x + dy * y) / D, ay = (dy * x - dx * y) / D, gl = Math.atan2(ay, ax) - Math.atan2(d.alto[1], d.alto[0]); this.link.rotation.x = gl; const at0 = Math.atan2(d.alto[1] + ly - d.H[1], d.alto[0] + lx - d.H[0]); this.tirante.position.copy(Q(h)); this.tirante.rotation.x = Math.atan2(ay + ly - h[1], ax + lx - h[0]) - at0;
    const b = gira(d.braco[0], d.braco[1], gl), bx = b[0] + lx, by = b[1] + ly, sx = bx - d.apoio[0], sy = by - d.apoio[1], a = -Math.atan2(sx, sy); this.amFixo.rotation.x = this.mola.rotation.x = a; this.mola.scale.y = Math.hypot(sx, sy) / this.L0; this.amMovel.position.copy(Q([bx, by])); this.amMovel.rotation.x = a + Math.PI;
  }
  /** Escolhe o modelo e as cores. Se o modelo ainda está descendo, a troca acontece quando ele chegar. */
  pintar(p: Pintura) {
    this.pedida = p; const m = this.acervo.pegar(p.modelo); if (!m) { this.acervo.trazer(p.modelo).then(() => { if (this.pedida === p) this.pintar(p); }, () => {}); return; }
    this.vestir(p.modelo, m); const cru = p.modelo === 'stinky' && p.quadro === 0xc3c7ca, mt = this.mt, seg = p.segunda ?? 0x17181a; for (const k of [mt.quadro, mt.pintura]) { k.metalness = cru ? .62 : .12; k.roughness = cru ? .34 : .26; }
    mt.segunda.color.set(seg); mt.haste.color.set(p.haste ?? 0xb5832f); mt.aro.color.set(p.aro ?? 0x17181a); mt.quadro.color.set(p.quadro); mt.garfo.color.set(p.garfo); mt.manga.color.set(p.camisa); this.c.camisa.color.set(p.camisa);
    // pintura do quadro, vista de lado
    const c = this.tela.getContext('2d')!, n = this.tela.width, cor = (h: number) => `#${h.toString(16).padStart(6, '0')}`, X = (u: number) => (u - TELA.u0) / TELA.lado * n, Y = (y: number) => n - (y - TELA.y0) / TELA.lado * n; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = cor(p.quadro); c.fillRect(0, 0, n, n); c.lineJoin = 'round';
    for (const [qual, pts] of this.dd.pintura ?? []) { c.fillStyle = cor(qual === 'quadro' ? p.quadro : seg); c.beginPath(); for (const [i, q] of pts.entries()) c[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1])); c.closePath(); c.fill(); }
    this.mt.pintura.map!.needsUpdate = true;
  }
  private vulto = false;
  /** Vira o fantasma: translúcido, claro e sem sombra. */
  fantasma() { this.vulto = true; this.verDeFora(true); this.espectro(); }
  private espectro() { this.raiz.traverse(o => { o.castShadow = o.receiveShadow = false; o.renderOrder = 3; }); for (const m of this.todos()) { m.transparent = true; m.emissive.set(0x9fd4ff); m.emissiveIntensity = .28; } }
  private *todos() { yield* Object.values(this.mt); yield* this.c.mats; }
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
    if (!this.dd) return;
    cabeca?.updateMatrixWorld();
    const cf = b?.frente.comp ?? .04, ct = b?.tras.comp ?? .04;
    this.direcao.rotation.y = -esterco; this.baixo.position.y = cf / Math.cos(ANG); this.rFrente.rotation.x = -(b?.frente.giro ?? 0); this.rTras.rotation.x = -(b?.tras.giro ?? 0);
    this.suspensao(ct); for (const [i, m] of this.manetes.entries()) m.rotation.y = (i ? 1 : -1) * ((i ? b?.tras : b?.frente)?.pressao ?? 0) * .16;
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
