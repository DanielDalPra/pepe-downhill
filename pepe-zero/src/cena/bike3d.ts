import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Quadro } from '../jogo/fita';
import type { Pintura } from './pintura';
import { Piloto } from './piloto';
import { Tombo } from './tombo';
import type { Terreno } from '../pista/terreno';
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
  return { quadro: m(0xc3c7ca, .36, .5), pintura: m(0xffffff, .3, .1), segunda: m(0x17181a, .4, .1), haste: m(0xb5832f, .24, .75), aro: m(0x17181a, .5, .1), preto: m(0x191a1c, .5, .15), plastico: m(0x1b1c1e, .82), bronze: m(0x222326, .38, .45), ouro: m(0xb5832f, .24, .75), garfo: m(0xe8501a, .34, .05), metal: m(0xaeb2b6, .3, .85), raio: m(0x8d9195, .35, .8), disco: m(0xb9bcbf, .28, .9), cassete: m(0x9b9ea1, .34, .85), corrente: m(0x7d7a74, .42, .8), selim: m(0x18191b, .62), placa: m(0x1d1e21, .55), adesivo: Object.assign(m(0xffffff, .3), { alphaTest: .5 }), pneu: m(0x2b2825, .94), cravo: m(0x3a332c, 1), azul: m(0x1f56b8, .35, .5), laranja: m(0xd8582a, .4, .2) };
}
const PESO: Record<string, number> = { pneu: 1.15, cravo: 1.1, aro: 1, raio: .7, disco: .15, haste: .25, adesivo: .6, corrente: .9, cassete: .8, selim: .5 };
/** Barro respingado por cima de qualquer peça: manchas que crescem com a descida, foscas e da cor da terra. */
function enlameia(m: THREE.MeshStandardMaterial, barro: { value: number }, peso: number) {
  m.onBeforeCompile = s => { s.uniforms.barro = barro; s.uniforms.pesoB = { value: peso }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float barro;uniform float pesoB;varying vec3 vB;float mB=0.;float hB(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float nB(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hB(i),hB(i+vec3(1,0,0)),f.x),mix(hB(i+vec3(0,1,0)),hB(i+vec3(1,1,0)),f.x),f.y),mix(mix(hB(i+vec3(0,0,1)),hB(i+vec3(1,0,1)),f.x),mix(hB(i+vec3(0,1,1)),hB(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if(barro>.01){float q=nB(vB*19.)*.42+nB(vB*61.)*.33+nB(vB*170.)*.25,k=mix(.98,.42,min(1.,barro*pesoB));mB=smoothstep(k,k+.1,q)*.93;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.058,.031)*(.6+.8*nB(vB*95.)),mB);}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.72,mB);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-mB;'); };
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
const punho = (s: number) => V(s * .345, .0595, .0115);

const MC = V(0, .35, .17), TOPO = V(0, .98, -.244);
/** Ponto (frente, altura) do Blender no espaço da bike. */
const Q = (p: number[]) => V(0, p[1], -p[0]);
export class Bike3D {
  private c: Piloto; private dd!: Dados; private L0 = .2; private r0 = 0;
  raiz = new THREE.Group(); piloto: THREE.Group;
  private mt = materiais(); private direcao = new THREE.Group(); private baixo = new THREE.Group(); private rFrente = new THREE.Group(); private rTras = new THREE.Group(); private pecas: THREE.Object3D[] = []; private modelo = ''; private pedida?: Pintura; private tela = document.createElement('canvas'); private balanca = new THREE.Group(); private tirante = new THREE.Group(); private link = new THREE.Group(); private amFixo = new THREE.Group(); private amMovel = new THREE.Group(); private mola = new THREE.Group(); private pedivela = new THREE.Group();
  private maos = new THREE.Group(); private manetes: THREE.Group[] = [];
  /** Barro grudado, de 0 a 1. */ private barro = { value: 0 };
  private ang = Math.PI / 2; private cavalete: THREE.Object3D;
  constructor(private acervo: Acervo, gente: Acervo, leve = false) {
    this.c = new Piloto(gente); this.piloto = this.c.grupo; for (const [k, m] of Object.entries(this.mt)) enlameia(m, this.barro, PESO[k] ?? .8); for (const m of this.c.mats()) enlameia(m, this.barro, m.roughness < .4 ? .55 : .8);
    const mt = this.mt, comum = acervo.pegar('comum')!; this.raiz.add(this.balanca, this.tirante, this.link, this.amFixo, this.amMovel, this.mola); this.balanca.add(this.rTras); this.direcao.add(this.baixo); this.baixo.add(this.rFrente); this.tela.width = this.tela.height = leve ? 1024 : 2048; const mapa = this.mt.pintura.map = new THREE.CanvasTexture(this.tela); mapa.colorSpace = THREE.SRGBColorSpace; mapa.anisotropy = 8;
    this.pedivela.position.copy(MC); this.pedivela.add(this.malhas(comum.pedivela)); this.raiz.add(this.pedivela);
    // direção: eixo local +Y é o eixo de direção
    const pivo = new THREE.Group(); pivo.position.copy(TOPO); pivo.rotation.x = ANG; pivo.add(this.direcao); this.raiz.add(pivo); this.direcao.add(this.malhas(comum.guidao));
    for (const s of [-1, 1]) { const mg = new THREE.Group(), m = this.malhas(comum.manete); if (s < 0) m.scale.x = -1; mg.position.set(s * .238, .053, -.044); mg.add(m); this.manetes.push(mg); this.direcao.add(mg); }
    for (const [i, s] of [-1, 1].entries()) { const m = this.c.mao[i]; m.position.copy(punho(s)); m.rotation.set(-.3, -s * .185, 0); this.maos.add(m); const pd = this.malhas(comum.pedal); pd.name = `pedal${s}`; this.raiz.add(pd); }
    this.direcao.add(this.maos); this.raiz.add(this.piloto); this.verDeFora(false);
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
    mt.segunda.color.set(seg); mt.haste.color.set(p.haste ?? 0xb5832f); mt.aro.color.set(p.aro ?? 0x17181a); mt.quadro.color.set(p.quadro); mt.garfo.color.set(p.garfo); this.c.vestir(p);
    // pintura do quadro, vista de lado
    const c = this.tela.getContext('2d')!, n = this.tela.width, cor = (h: number) => `#${h.toString(16).padStart(6, '0')}`, X = (u: number) => (u - TELA.u0) / TELA.lado * n, Y = (y: number) => n - (y - TELA.y0) / TELA.lado * n; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = cor(p.quadro); c.fillRect(0, 0, n, n); c.lineJoin = 'round';
    for (const [qual, pts] of this.dd.pintura ?? []) { c.fillStyle = cor(qual === 'quadro' ? p.quadro : seg); c.beginPath(); for (const [i, q] of pts.entries()) c[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1])); c.closePath(); c.fill(); }
    this.mt.pintura.map!.needsUpdate = true;
  }
  /** Barro acumulado até o metro s da descida. Na seca é só pó. */
  sujar(s: number, chuva: number) { this.barro.value = (chuva ? .95 : .3) * (1 - Math.exp(-Math.max(0, s) / (chuva ? 120 : 260))); }
  private vulto = false;
  /** Vira o fantasma: translúcido, claro e sem sombra. */
  fantasma() { this.vulto = true; this.verDeFora(true); this.espectro(); }
  private espectro() { this.raiz.traverse(o => { o.castShadow = o.receiveShadow = false; o.renderOrder = 3; }); for (const m of this.todos()) { m.transparent = true; m.emissive.set(0x9fd4ff); m.emissiveIntensity = .28; } }
  private *todos() { yield* Object.values(this.mt); yield* this.c.mats(); }
  /** 0 some, 1 é o fantasma no máximo. */
  opacidade(v: boolean, f: number) { this.raiz.visible = v && f > .03; if (this.raiz.visible && this.vulto) for (const m of this.todos()) m.opacity = .42 * f; }
  /** De fora o piloto aparece inteiro; em primeira pessoa o tronco e o capacete só fazem sombra. */
  verDeFora(v: boolean) { this.c.fora = v; this.c.porFora(v); }
  /** Uma mão larga o guidão e segura alguma coisa ao lado, com a palma para cima. */
  segura(i: 0 | 1, p: THREE.Vector3) { const m = this.c.mao[i]; this.raiz.add(m); m.position.copy(p); m.rotation.set(0, i ? -Math.PI / 2 : Math.PI / 2, 0); m.rotateZ(Math.PI); }
  solta(i: 0 | 1) { const m = this.c.mao[i], s = i ? 1 : -1; this.maos.add(m); m.position.copy(punho(s)); m.rotation.set(-.3, -s * .185, 0); }
  /** No menu a bike fica parada no cavalete, sem piloto. */
  vitrine(v: boolean) { this.piloto.visible = this.maos.visible = !v; this.cavalete.visible = v; }
  /** Na queda o piloto larga a bike e o corpo rola pelo chão por conta própria. */
  private corpo?: Tombo; private embalo = V(0, 0, 0); private vaiCair = false;
  soltar(v: boolean, t?: Terreno) { if (v === this.vaiCair) return; this.vaiCair = v; if (!v) { this.corpo = undefined; for (const i of [0, 1] as const) this.solta(i); return; } if (!t || !this.c.ultimas || !this.piloto.visible) return;
    this.raiz.updateMatrixWorld(); const e = this.embalo, n = Math.hypot(e.x, e.z), eixo = n > .5 ? V(-e.z / n, 0, e.x / n).negate() : V(1, 0, 0); this.corpo = new Tombo(t, this.c.ultimas, this.raiz.matrixWorld, e.clone().multiplyScalar(.85), eixo, Math.min(6, 1.5 + n * .5)); }
  /** Onde está o peito de quem caiu, no mundo. */
  get caido() { return this.corpo?.meio; }
  atualizar(b: Quadro | null, dt: number, esterco = b?.guidao ?? 0, corpo = 0, cabeca?: THREE.Object3D) {
    if (!this.dd) return;
    cabeca?.updateMatrixWorld();
    const cf = b?.frente.comp ?? .04, ct = b?.tras.comp ?? .04;
    this.direcao.rotation.y = -esterco; this.baixo.position.y = cf / Math.cos(ANG); this.rFrente.rotation.x = -(b?.frente.giro ?? 0); this.rTras.rotation.x = -(b?.tras.giro ?? 0);
    this.suspensao(ct); for (const [i, m] of this.manetes.entries()) m.rotation.y = (i ? 1 : -1) * ((i ? b?.tras : b?.frente)?.pressao ?? 0) * .16;
    // pedala no embalo certo; sem pedalar, volta para os pés nivelados
    const vr = b?.vel ?? 0; if (b && b.pedalando > 0 && !b.noAr && vr < 14) this.ang += dt * Math.min(11, 3 + vr * .8); else { const alvo = Math.round(this.ang / Math.PI) * Math.PI; this.ang += (alvo - this.ang) * Math.min(1, dt * 7); }
    this.pedivela.rotation.x = -this.ang; const mc = this.pedivela.position;
    this.raiz.updateMatrixWorld(); const inv = this.raiz.matrixWorld.clone().invert(), pes = [-1, 1].map(s => { const p = V(s * .133, 0, s * .165).applyAxisAngle(V(1, 0, 0), -this.ang).add(mc); this.raiz.getObjectByName(`pedal${s}`)!.position.copy(p); return p; });
    if (b && !this.vaiCair) this.embalo.set(b.vx, b.vy, b.vz);
    if (this.corpo) { this.corpo.passo(dt); const j = this.corpo.juntas(inv); this.c.desenhar(j); for (const i of [0, 1]) { const m = this.c.mao[i], d = j.pulso[i].clone().sub(j.cotovelo[i]).normalize(); if (m.parent !== this.raiz) this.raiz.add(m); m.position.copy(j.pulso[i]).addScaledVector(d, .1); m.quaternion.setFromUnitVectors(V(0, 0, -1), d); } return; }
    if (this.piloto.visible) this.c.pilotar(b, this.raiz, pes, [0, 1].map(i => this.c.mao[i].localToWorld(V(0, .044, .108)).applyMatrix4(inv)), this.ang, dt, cabeca, inv);
  }
}
