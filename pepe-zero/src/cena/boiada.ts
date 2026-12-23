import * as THREE from 'three';
import type { Quadro } from '../jogo/fita';
import { ponto } from '../pista/eixo';
import { suave, type Terreno } from '../pista/terreno';
import type { Acervo } from './acervo';
import { Bike3D } from './bike3d';
import { Boi, type PoseBoi } from './boi';
import type { Particulas } from './particulas';
/** Aconteceu de verdade na pista: dois bois brigando no meio do caminho, e o Maurício resolve com uma bandeja de café. */
export const ONDE = 94;
const PRETO = { nome: 'Maurício', modelo: 'stumpjumper-st' as const, quadro: 0xb9bdc2, segunda: 0x17181a, garfo: 0x17181a, camisa: 0x141416, roupa: { manga: 0xa8785a, faixa: 0x4a3a36, casco: 0xe9e8e4, casco2: 0x2c62b8, detalhe: 0xe8641e, lente: 0x2a3140, calca: 0x1c1d21, tenis: 0x202124, mochila: true } };
const LIBERA = 13.6, mix = (a: number, b: number, f: number) => a + (b - a) * f, ang = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
export class Boiada {
  grupo = new THREE.Group(); private bois: Boi[]; private mau: Bike3D; private bandeja = new THREE.Group(); private vapor: THREE.Points; private p = ponto(ONDE); private quem: { -readonly [K in keyof Quadro]: Quadro[K] }; private giro = 0; private antes = 0; private po = 0;
  /** Segundos desde que o Maurício foi chamado; negativo enquanto só há briga. */ tc = -1; /** 1: ele para do lado de lá dos bois. */ lado = -1;
  constructor(private t: Terreno, boi: Acervo, bikes: Acervo, gente: Acervo) {
    this.bois = [new Boi(t, boi, 0xb8946a, 0x4d3626), new Boi(t, boi, 0x6e4428, 0x1d120c)]; this.mau = new Bike3D(bikes, gente, true); this.mau.pintar(PRETO); this.mau.verDeFora(true); this.grupo.add(...this.bois.map(b => b.grupo), this.mau.raiz);
    const inox = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: .22, metalness: .9, side: THREE.DoubleSide }), louca = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: .2 }), cafe = new THREE.MeshStandardMaterial({ color: 0x140a05, roughness: .08 }), gira = (L: number[][], m: THREE.Material, n = 28) => { const o = new THREE.Mesh(new THREE.LatheGeometry(L.map(q => new THREE.Vector2(q[0], q[1])), n), m); o.castShadow = true; return o; };
    const b = gira([[0, 0], [.17, 0], [.182, .006], [.196, .022], [.2, .021]], inox, 40); b.scale.x = 1.25; this.bandeja.add(b);
    for (const [x, z] of [[-.11, .05], [.02, -.07], [.13, .05]]) { const c = new THREE.Group(); c.add(gira([[0, .004], [.052, .006], [.06, .014]], louca), gira([[.012, .008], [.024, .012], [.034, .034], [.038, .062], [.035, .062], [.031, .036], [.01, .016]], louca)); const l = new THREE.Mesh(new THREE.CircleGeometry(.0345, 20).rotateX(-Math.PI / 2), cafe); l.position.y = .054; const a = new THREE.Mesh(new THREE.TorusGeometry(.014, .0035, 6, 14), louca); a.position.set(.046, .038, 0); a.castShadow = true; c.add(l, a); c.position.set(x, .004, z); this.bandeja.add(c); }
    const n = 54, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), F = new Float32Array(n); for (let i = 0; i < n; i++) { const [x, z] = [[-.11, .05], [.02, -.07], [.13, .05]][i % 3]; P.set([x, .07, z], i * 3); F[i] = i / n + (i % 3) * .11; } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('f', new THREE.BufferAttribute(F, 1));
    this.vapor = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, alt: { value: 720 } }, vertexShader: 'attribute float f;uniform float t;uniform float alt;varying float a;void main(){float k=fract(f+t*.42);vec3 p=position+vec3(sin(k*7.+f*40.+t)*.03*k,k*.42,cos(k*6.+f*31.+t*1.3)*.03*k);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=alt*projectionMatrix[1][1]*(.025+.085*k)/max(-v.z,.1);a=smoothstep(0.,.12,k)*(1.-k);}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;float k=a*smoothstep(1.,.0,r)*.34;if(k<.01)discard;gl_FragColor=vec4(vec3(.95),k);}' })); this.vapor.frustumCulled = false; this.vapor.renderOrder = 4; this.bandeja.add(this.vapor); this.grupo.add(this.bandeja);
    const r = () => ({ contato: true, comp: .05, antes: 0, carga: 0, media: 400, chao: 0, giro: 0, pressao: 0, bloqueio: 0, bruto: false }); this.quem = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, lean: 0, guidao: 0, whip: 0, vx: 0, vy: 0, vz: 0, wy: 0, noAr: 0, impacto: 0, derrapa: 0, pedalando: 0, along: 0, frente: r(), tras: r(), proj: { s: 0, l: 0, d: 0, i: 0 }, queda: '', vel: 0 }; this.esconder();
  }
  esconder() { this.grupo.visible = false; this.t.soltos = []; this.tc = -1; this.lado = -1; }
  mostrar() { this.grupo.visible = true; this.tc = -1; this.lado = -1; }
  get ativa() { return this.grupo.visible; } get livre() { return this.tc >= LIBERA; }
  get centro() { return this.p; }
  private lugar(l: number, f: number): [number, number] { const c = Math.cos(this.p.h), s = Math.sin(this.p.h); return [this.p.x + c * l + s * f, this.p.z + s * l - c * f]; }
  /** Onde o Maurício está na linha que cruza a pista, para cada instante. */
  private anda(c: number) { const chega = 14 - 13.45 * suave(0, 3.6, c) ** .8; return c < 8.3 ? chega : .55 - 1.1 * Math.max(0, c - 8.3) ** 1.6; }
  /** t é o relógio da tela, dt o tempo que passou (0 em pausa). */
  atualizar(t: number, dt: number, altura: number, po?: Particulas) {
    if (!this.ativa) return; const c = this.tc, f = 2.3 * this.lado, sg = -this.lado, h = this.p.h; if (Math.abs(c - this.antes) > .5) this.mau.raiz.visible = c >= 0; this.antes = c;
    // Maurício cruza da direita para a esquerda e segura a bandeja do lado dos bois
    const l = this.anda(Math.max(0, c)), v = Math.max(0, (l - this.anda(Math.max(0, c) + .05)) / .05), [mx, mz] = this.lugar(l, f), rumo = h - Math.PI / 2, yf = this.t.malha(...this.lugar(l - .61, f)), yt = this.t.malha(...this.lugar(l + .61, f)), my = (yf + yt) / 2 + .01, arf = Math.atan2(yf - yt, 1.22), mao = sg > 0 ? 1 : 0; this.mau.raiz.visible = c >= 0 && l > -15; this.giro += v * dt / .36;
    const q = this.quem; q.x = mx; q.z = mz; q.y = my; q.yaw = rumo; q.pitch = arf; q.vel = v; q.frente.giro = q.tras.giro = this.giro; q.guidao = v < 1 ? Math.sin(t * 1.9) * .12 : 0; q.lean = 0; q.pedalando = v > .5 && c > 8.3 ? 1 : 0; q.along = c > 2 && c < 3.6 ? -2 : 0;
    const palma = new THREE.Vector3(sg * .6, 1.16 + Math.sin(t * 2.1) * .008, -.3); this.mau.solta(mao ? 0 : 1); this.mau.segura(mao as 0 | 1, palma); this.mau.raiz.position.set(mx, my, mz); this.mau.raiz.rotation.set(arf, -rumo, Math.sin(t * 1.4) * .02 * +(v < 1), 'YXZ'); if (this.mau.raiz.visible) this.mau.atualizar(q, dt, q.guidao);
    this.mau.raiz.updateMatrixWorld(); this.bandeja.visible = this.mau.raiz.visible; this.bandeja.position.copy(this.mau.raiz.localToWorld(palma.add(new THREE.Vector3(0, .042, 0)))); this.bandeja.rotation.y = -rumo; const u = (this.vapor.material as THREE.ShaderMaterial).uniforms; u.t.value = t % 100; u.alt.value = altura;
    // bois: brigam, param, cheiram o café e vão atrás dele
    const para = suave(3.2, 4.1, c), cheira = suave(4.1, 5.5, c), bt = this.lugar(.55, f + sg * .6), soltos = [];
    for (const [i, b] of this.bois.entries()) {
      const s = i ? 1 : -1, r0 = h - s * Math.PI / 2 /* o da esquerda olha para a direita */, sai = i ? 10.4 : 8.7, vai = Math.max(0, c - sai), aprox = cheira * (i ? .12 : .72), recua = .28 * para * (1 - cheira); let l0 = s * (1.52 + recua) - s * aprox, f0 = (f + sg * .6) * .16 * cheira * +(i === 0), vira = 0, passo = aprox - recua, anda = suave(3.4, 3.7, c) * (1 - suave(5.2, 5.6, c)) * .8, dr = 0;
      const volta = i ? 0 : suave(8.7, 10.7, c), reto = i ? 1 - suave(10.4, 11.4, c) : 1 - volta; const ce = this.lugar(l0, f0), paraCafe = Math.atan2(bt[0] - ce[0], -(bt[1] - ce[1])), dif = ang(paraCafe - r0); dr = Math.sign(dif) * Math.min(.62, Math.abs(dif)) * cheira * reto; let rb = r0 + dr; if (!i) rb += Math.sign(dif) * Math.PI * volta;
      const and = Math.max(0, vai - (i ? 0 : 1.6)) * 1.5; l0 -= and; f0 += (f * .8 - f0) * suave(0, 4, and); passo += and + (i ? 0 : volta * 1.6); if (vai > 0) anda = Math.min(1, vai * 2); l0 = Math.max(l0, i ? -9.5 : -13); if (l0 <= (i ? -9.5 : -13) + .01) { anda = 0; passo = 0; }
      vira = Math.max(-.75, Math.min(.75, ang(paraCafe - rb))) * cheira * (1 - suave(8.4, 9.4, c)); const [x, z] = this.lugar(l0, f0), briga = 1 - para, pasta = anda ? 0 : suave(LIBERA + 5, LIBERA + 7, c), lambe = cheira * (1 - suave(8, 8.8, c));
      const po2: PoseBoi = { x, z, rumo: rb, passo, anda, pesc: mix(.12, .62, briga) + .12 * lambe + pasta * .95, cab: mix(.05, .62, briga) + lambe * (.12 + .06 * Math.sin(t * 3 + i * 2)) + pasta * .4, vira, briga, t: t + i * 3.3 }; if (briga > .5) po2.t = t + (i ? Math.PI / 2.3 : 0); /* um empurra enquanto o outro cede */ b.pose(po2);
      for (const d of [-.75, -.1, .55, 1.15]) soltos.push({ x: x + Math.sin(rb) * d, z: z - Math.cos(rb) * d, r: d > 1 ? .2 : .36 });
      if (po && dt > 0 && briga > .5) { this.po += dt * 16; for (; this.po > 1; this.po--) { const k = b.cascos[Math.floor(Math.random() * 4)]; po.nuvem(k.x, k.y, k.z, 1, 1.5); } }
    }
    this.t.soltos = soltos;
  }
}
