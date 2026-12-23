import * as THREE from 'three';
import type { Quadro } from '../jogo/fita';
import type { Pintura } from './pintura';
import type { Acervo, Osso, Pecas } from './acervo';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
const roupa = () => { const m = (color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }); return { calca: m(0x33363c, .97), camisa: m(0x303339, .93), manga: m(0x303339, .93), branca: m(0xd2d0cb, .9), faixa: m(0xc8281e, .85), colete: m(0x202226, .6), traco: m(0xb9b6aa, .7), correia: m(0x1a1b1d, .8), gola: m(0x1f2023, .95), casco: m(0x17181c, .22, .1), casco2: m(0xc9c7bf, .25), detalhe: m(0xd8481a, .3), forro: m(0x0c0c0d, 1), oculos: m(0x18191b, .5), lente: m(0xc8501a, .08, .55), tenis: m(0x4a3726, .92), sola: m(0x2a211a, .95), cadarco: m(0xb8b2a4, .9), luva: m(0x17181b, .92), mochila: m(0x23262e, .9) }; };
type Roupa = keyof ReturnType<typeof roupa>;
/** Juntas do corpo no espaço da bike. E = esquerda (-x), D = direita. */
export interface Juntas { bacia: THREE.Vector3; peito: THREE.Vector3; ombro: THREE.Vector3[]; cotovelo: THREE.Vector3[]; pulso: THREE.Vector3[]; quadril: THREE.Vector3[]; joelho: THREE.Vector3[]; tornozelo: THREE.Vector3[]; pescoco: THREE.Vector3; cabeca: THREE.Quaternion; frente: THREE.Vector3; pe: number[] }
/** Junta do meio de dois segmentos, dobrada para o lado indicado. */
export function dobra(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, lado: THREE.Vector3) { const d = b.clone().sub(a), n = Math.min(d.length(), (l1 + l2) * .999); d.normalize(); const x = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = lado.clone().addScaledVector(d, -lado.dot(d)).normalize(); return a.clone().addScaledVector(d, x).addScaledVector(p, h); }
/** Mola amortecida de um eixo. */
class Mola { x = 0; v = 0; constructor(private w: number, private z: number) {} ir(alvo: number, dt: number) { for (let q = dt; q > 0; q -= .006) { const h = Math.min(q, .006); this.v += ((alvo - this.x) * this.w * this.w - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } por(x: number) { this.x = x; this.v = 0; } }
const lim = THREE.MathUtils.clamp, suave = THREE.MathUtils.smoothstep;
const ESPINHA = .24, PEITO = .23, BRACO = .3, ANTE = .27, COXA = .42, CANELA = .42;

/** O corpo: malhas do Blender dobradas por ossos soltos, cada um posto direto entre duas juntas. */
export class Piloto {
  grupo = new THREE.Group(); mt = roupa(); mao = [new THREE.Group(), new THREE.Group()]; private pes = [new THREE.Group(), new THREE.Group()]; private mochila: THREE.Object3D[] = [];
  private ossos: { b: THREE.Bone; l: number }[] = []; private dentro: THREE.Mesh[] = []; private esq: THREE.Skeleton;
  private mx = new Mola(8, .55); private mz = new Mola(7, .7); private giro = new Mola(9, .7); private olho = new Mola(8, .8); private roll = new Mola(7, .6); private corpoY = NaN; private corpoV = 0; private raizY = 0; private ar = 0; private T = Math.random() * 9; private pedala = 0;
  constructor(ac: Acervo) {
    const p = ac.pegar('piloto')!, O = (ac.dados('piloto') as unknown as { ossos: Osso[] }).ossos, inv: THREE.Matrix4[] = [], v = (a: number[]) => V(a[0], a[1], a[2]);
    for (const [, a, b, l] of O) { const o = new THREE.Bone(); o.matrixAutoUpdate = false; this.grupo.add(o); this.ossos.push({ b: o, l: v(a).distanceTo(v(b)) }); this.base(o.matrix, v(a), v(b), v(l)); inv.push(o.matrix.clone().invert()); } this.esq = new THREE.Skeleton(this.ossos.map(o => o.b), inv);
    const pele = (g: Pecas[string], some: boolean) => Object.entries(g).map(([m, geo]) => { const o = new THREE.SkinnedMesh(geo, this.mt[m as Roupa] ?? this.mt.camisa); o.castShadow = true; o.receiveShadow = !some; o.frustumCulled = false; o.bind(this.esq, new THREE.Matrix4()); this.grupo.add(o); if (some) this.dentro.push(o); return o; });
    pele(p.pernas, false); pele(p.mangas, false); for (const k of ['camisa', 'colete', 'pescoco', 'capacete']) pele(p[k], true); this.mochila = pele(p.mochila, true); for (const m of this.mochila) m.visible = false;
    const duro = (g: Pecas[string], pai: THREE.Object3D, s: number) => { for (const [m, geo] of Object.entries(g)) { const o = new THREE.Mesh(geo, this.mt[m as Roupa] ?? this.mt.luva); o.castShadow = o.receiveShadow = true; if (s < 0) o.scale.x = -1; pai.add(o); } };
    for (const [i, s] of [-1, 1].entries()) { duro(p.tenis, this.pes[i], s); this.grupo.add(this.pes[i]); duro(p.mao, this.mao[i], s); }
  }
  vestir(p: Pintura) { const c = (m: Roupa, h?: number) => { if (h !== undefined) this.mt[m].color.set(h); }, r = p.roupa ?? {}; c('camisa', p.camisa); c('manga', p.camisa); c('branca', r.manga ?? 0xd2d0cb); c('faixa', r.faixa ?? 0xc8281e); c('casco', r.casco ?? 0x17181c); c('casco2', r.casco2 ?? 0xc9c7bf); c('detalhe', r.detalhe ?? 0xd8481a); c('lente', r.lente ?? 0xc8501a); c('calca', r.calca ?? 0x33363c); c('tenis', r.tenis ?? 0x4a3726); for (const m of this.mochila) m.visible = !!r.mochila; }
  /** Em primeira pessoa o tronco e a cabeça só fazem sombra. */
  porFora(v: boolean) { for (const o of this.dentro) { const m = o.material as THREE.Material; m.colorWrite = m.depthWrite = v; } }
  *mats() { yield* Object.values(this.mt); }
  private base(m: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, lado: THREE.Vector3, esc = 1) { const y = b.clone().sub(a).normalize(), z = lado.clone().addScaledVector(y, -lado.dot(y)); if (z.lengthSq() < 1e-6) z.copy(Math.abs(y.x) < .9 ? X : Z).addScaledVector(y, -(Math.abs(y.x) < .9 ? y.x : y.z)); z.normalize(); const x = y.clone().cross(z); m.makeBasis(x, y.multiplyScalar(esc), z).setPosition(a); return m; }
  /** Põe a malha nas juntas. Serve para quem pilota, para quem cai e para quem está em pé. */
  desenhar(j: Juntas) {
    const O = this.ossos, meio = j.bacia, topo = j.peito, cima = j.ombro[0].clone().add(j.ombro[1]).multiplyScalar(.5), larg = j.ombro[1].clone().sub(j.ombro[0]), fp = larg.clone().cross(cima.clone().sub(topo)).negate(); if (fp.lengthSq() < 1e-8) fp.copy(j.frente);
    const bacia = j.quadril[1].clone().sub(j.quadril[0]), fb = bacia.clone().cross(topo.clone().sub(meio)).negate(); if (fb.lengthSq() < 1e-8) fb.copy(j.frente);
    this.base(O[0].b.matrix, meio, topo, fb); this.base(O[1].b.matrix, topo, cima, fp); const up = Y.clone().applyQuaternion(j.cabeca), fr = V(0, 0, -1).applyQuaternion(j.cabeca); this.base(O[2].b.matrix, j.pescoco, j.pescoco.clone().add(up), fr);
    for (const i of [0, 1]) { // rest pose: cotovelo dobra para trás, joelho para a frente
      const lc = j.cotovelo[i].clone().sub(j.ombro[i].clone().lerp(j.pulso[i], .52)), lj = j.joelho[i].clone().sub(j.quadril[i].clone().lerp(j.tornozelo[i], .5)); if (lc.lengthSq() < 1e-5) lc.copy(j.frente).negate(); if (lj.lengthSq() < 1e-5) lj.copy(j.frente);
      this.base(O[3 + i * 5].b.matrix, j.ombro[i], j.cotovelo[i], lc, j.ombro[i].distanceTo(j.cotovelo[i]) / BRACO); this.base(O[4 + i * 5].b.matrix, j.cotovelo[i], j.pulso[i], lc, j.cotovelo[i].distanceTo(j.pulso[i]) / ANTE); this.base(O[5 + i * 5].b.matrix, j.quadril[i], j.joelho[i], lj, j.quadril[i].distanceTo(j.joelho[i]) / COXA); this.base(O[6 + i * 5].b.matrix, j.joelho[i], j.tornozelo[i], lj, j.joelho[i].distanceTo(j.tornozelo[i]) / CANELA); this.base(O[7 + i * 5].b.matrix, j.tornozelo[i], j.tornozelo[i].clone().add(V(0, -.05, -.16)), Y);
      this.pes[i].position.copy(j.tornozelo[i]); this.pes[i].rotation.set(j.pe[i], i ? -.1 : .1, 0); }
    for (const o of O) o.b.matrixWorldNeedsUpdate = true;
  }
  /** Esquece o embalo: recomeço, corte de câmera ou bike que pulou de lugar. */
  soltar() { this.corpoY = NaN; }
  /**
   * Pose de quem pilota. O corpo é uma massa presa à bike só pelas mãos e pelos pés: a bike sobe e desce embaixo dele,
   * deita mais que ele, e ele encolhe na subida do salto e estica as pernas antes de pousar.
   */
  pilotar(b: Quadro | null, raiz: THREE.Object3D, pedais: THREE.Vector3[], pulso: THREE.Vector3[], ang: number, dt: number, camera?: THREE.Object3D, inv?: THREE.Matrix4) {
    const q = b, vel = q?.vel ?? 0, lean = q?.lean ?? 0, whip = q?.whip ?? 0, arf = q?.pitch ?? 0, gui = q?.guidao ?? 0, noAr = !!q?.noAr, vy = q?.vy ?? 0; this.T += dt; this.ar = noAr ? this.ar + dt : 0;
    // altura do corpo no mundo, com mola própria
    const y = raiz.position.y, voo = suave(this.ar, .08, .3), alvo = -.03 - suave(vel, 5, 13) * .045 + (noAr ? voo * (vy > -1 ? -.13 : lim((-vy - 1) * .06, 0, .17) - .1) : 0) - (q && q.along < -1 ? .035 : 0);
    if (!(Math.abs(this.corpoY - y) < .9)) { this.corpoY = y + alvo; this.corpoV = vy; } const vb = dt > 0 ? (y - this.raizY) / dt : 0; this.raizY = y;
    if (dt > 0) for (let r = dt; r > 0; r -= .005) { const h = Math.min(r, .005), w = noAr ? 9 : 10.5; this.corpoV += ((y + alvo - this.corpoY) * w * w - 2 * .52 * w * (this.corpoV - lim(vb, -16, 16))) * h; this.corpoY += this.corpoV * h; }
    let dy = this.corpoY - y; if (dy < -.34 || dy > .1) { dy = lim(dy, -.34, .1); this.corpoY = y + dy; this.corpoV = vb; }
    // para trás na freada e na ladeira, para a frente pedalando; para fora da curva, com atraso
    const esf = q && q.pedalando > 0 && !noAr && vel < 13 ? 1 : 0; this.pedala += (esf - this.pedala) * (1 - Math.exp(-dt * 5)); const P = this.pedala, sobe = Math.sin(ang);
    const z = this.mz.ir(lim(-(q?.along ?? 0) * .028, -.07, .15) - arf * .34 + voo * .05 - P * .05, dt), fora = this.mx.ir(lean * .42 + whip * .42, dt), torce = this.giro.ir(gui * .55 + lean * .3 + whip * .5, dt), olha = this.olho.ir(gui * 1.1 + lean * .55 - whip * .5, dt), nivel = this.roll.ir(lean * .78 + whip * .6, dt), sopro = Math.sin(this.T * 2.1) * .004, tremor = Math.min(1, vel / 9) * (noAr ? 0 : 1) * .004;
    const pend = (v: THREE.Vector3) => { v.y -= .45; v.applyAxisAngle(Z, fora); v.y += .45; return v; };
    const bacia = pend(V(P * sobe * .035 + Math.sin(this.T * 17) * tremor, .985 + dy + sopro * .5 + P * (.03 + Math.cos(ang * 2) * .014), .43 + z)); if (bacia.y < .82) bacia.z += (.82 - bacia.y) * .8; // agachado a bacia passa atrás do selim
    const mira = pend(V(-P * sobe * .02 + Math.sin(this.T * 13 + 1) * tremor, 1.33 + dy * .62 + sopro + voo * .02, .1 + z * .45 - P * .03)); let dir = mira.clone().sub(bacia).normalize();
    const costas = X, d1 = dir.clone().applyAxisAngle(costas, .24 + lim(-dy, 0, .3) * .5), peito = bacia.clone().addScaledVector(d1, ESPINHA), d2 = bacia.clone().addScaledVector(dir, ESPINHA + PEITO - .008).sub(peito).normalize(), eixo = X.clone().applyAxisAngle(Y, -torce).applyAxisAngle(Z, fora - P * sobe * .05); eixo.addScaledVector(d2, -eixo.dot(d2)).normalize(); const topo = peito.clone().addScaledVector(d2, PEITO);
    for (let k = 0; k < 3; k++) for (const [i, s] of [-1, 1].entries()) { const o = topo.clone().addScaledVector(eixo, s * .18), d = pulso[i].clone().sub(o), falta = d.length() - .545; if (falta > 0) topo.addScaledVector(d.normalize(), falta); } // o ombro nunca fica mais longe que o braço
    const eb = X.clone().applyAxisAngle(Y, torce * -.35).applyAxisAngle(Z, fora * .9 + P * sobe * .09), quadril = [-1, 1].map(s => bacia.clone().addScaledVector(eb, s * .095).addScaledVector(d1, -.02)); let ombro = [-1, 1].map(s => topo.clone().addScaledVector(eixo, s * .18));
    const pe = [-1, 1].map(s => .1 + lim(-(q?.along ?? 0) * .03, 0, .22) + P * Math.sin(ang + (s > 0 ? 0 : Math.PI)) * .22 - voo * .25), tornozelo = pedais.map((p, i) => p.clone().add(V(0, .106, .062).applyAxisAngle(X, pe[i])));
    const dentro = camera && inv && !this.fora; if (dentro) { ombro = [-1, 1].map(s => camera!.localToWorld(V(s * .2, -.26, .16)).applyMatrix4(inv!)); }
    const cotovelo = [-1, 1].map((s, i) => dobra(ombro[i], pulso[i], BRACO, ANTE, dentro ? V(s, -.25, .3) : V(s, .22 + lim(s * -lean, -.3, .5) * .7 + lim(-dy, 0, .3), .3 - P * .15))), joelho = [-1, 1].map((s, i) => { const l = quadril[i].distanceTo(tornozelo[i]); if (l > .835) quadril[i].lerp(tornozelo[i], 1 - .835 / l); return dobra(quadril[i], tornozelo[i], COXA, CANELA, V(s * (.42 - P * .3 + Math.max(0, s * lean) * .9 + lim(-dy, 0, .3) * .8), .12, -1)); });
    const pescoco = topo.clone().addScaledVector(d2, .1).add(V(0, .025, -.025)); let cab: THREE.Quaternion;
    if (dentro) { cab = new THREE.Quaternion().setFromRotationMatrix(inv!.clone().multiply(camera!.matrixWorld)); pescoco.copy(camera!.localToWorld(V(0, -.14, .1)).applyMatrix4(inv!)); } else cab = new THREE.Quaternion().setFromEuler(new THREE.Euler(-arf * .75 - .12 + Math.sin(this.T * 11) * tremor * 2 - dy * .25, -lim(olha, -1, 1), nivel, 'YXZ'));
    this.desenhar({ bacia, peito, ombro, cotovelo, pulso, quadril, joelho, tornozelo, pescoco, cabeca: cab, frente: V(0, 0, -1), pe });
  }
  fora = false;
}
