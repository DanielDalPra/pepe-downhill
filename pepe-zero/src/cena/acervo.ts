import * as THREE from 'three';
/** Matriz de um osso posto entre dois pontos, com o eixo Z virado para o lado indicado. */
export function osso(m: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, lado: THREE.Vector3, esc = 1) { const y = b.clone().sub(a).normalize(), z = lado.clone().addScaledVector(y, -lado.dot(y)); if (z.lengthSq() < 1e-6) z.set(+(Math.abs(y.x) < .9), 0, +(Math.abs(y.x) >= .9)).addScaledVector(y, -(Math.abs(y.x) < .9 ? y.x : y.z)); z.normalize(); const x = y.clone().cross(z); return m.makeBasis(x, y.multiplyScalar(esc), z).setPosition(a); }
/** Peças das bikes modeladas no Blender (ferramentas/bikes). Cada modelo vem em um arquivo e só desce quando alguém o usa. */
export interface Dados { pivo: [number, number]; link: [number, number]; H: [number, number]; alto: [number, number]; braco: [number, number]; apoio: [number, number]; L: number; RF: number; RT: number; adesivo?: number[]; pintura?: ['quadro' | 'segunda', [number, number][]][] }
interface Trecho { v: number; i: number; min: number[]; ext: number[]; p: number; n: number; f: number; g: 2 | 4; w?: number }
type Indice = Record<string, { dados: Dados & { ossos?: Osso[] }; pecas: Record<string, Record<string, Trecho>> }>;
/** Nome, começo, fim e lado para onde dobra, na pose de repouso. */
export type Osso = [string, number[], number[], number[]];
export type Pecas = Record<string, Record<string, THREE.BufferGeometry>>;
export const COMUNS = ['comum', 'roda29F', 'roda29T', 'roda26F', 'roda26T'];
/** Área do quadro coberta pela pintura, vista de lado: frente (-z) e altura. */
export const TELA = { u0: -.42, y0: .26, lado: .84 };
export class Acervo {
  private pronto = new Map<string, Pecas>(); private vindo = new Map<string, Promise<void>>(); private indice!: Indice;
  constructor(private base: string, private nome = 'bikes', private comuns = COMUNS) {}
  async abrir(nomes: string[]) { this.indice = await fetch(`${this.base}${this.nome}.json`).then(r => r.json()); await Promise.all([...this.comuns, ...nomes].map(n => this.trazer(n))); }
  dados(n: string) { return this.indice[n].dados; }
  pegar(n: string) { return this.pronto.get(n); }
  trazer(n: string) { let p = this.vindo.get(n); if (!p) { p = this.baixar(n).catch(e => { this.vindo.delete(n); throw e; }); this.vindo.set(n, p); } return p; }
  private async baixar(n: string) {
    const r = await fetch(`${this.base}${n}.bin`); if (!r.ok) throw new Error(`não veio ${n}`); const b = await r.arrayBuffer(), saida: Pecas = {};
    for (const [peca, mats] of Object.entries(this.indice[n].pecas)) { saida[peca] = {}; for (const [m, t] of Object.entries(mats)) {
      const q = new Uint16Array(b, t.p, t.v * 4), s = new Int8Array(b, t.n, t.v * 4), P = new Float32Array(t.v * 3), N = new Float32Array(t.v * 3); for (let i = 0; i < t.v; i++) for (let k = 0; k < 3; k++) { P[i * 3 + k] = t.min[k] + q[i * 4 + k] / 65535 * t.ext[k]; N[i * 3 + k] = s[i * 4 + k] / 127; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(t.g === 2 ? new Uint16Array(b, t.f, t.i) : new Uint32Array(b, t.f, t.i), 1));
      if (t.w !== undefined) { const w = new Uint8Array(b, t.w, t.v * 8), J = new Uint8Array(t.v * 4), W = new Uint8Array(t.v * 4); for (let i = 0; i < t.v; i++) for (let k = 0; k < 4; k++) { J[i * 4 + k] = w[i * 8 + k]; W[i * 4 + k] = w[i * 8 + 4 + k]; } g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); }
      if (peca === 'quadro' && m === 'quadro') { const U = new Float32Array(t.v * 2); for (let i = 0; i < t.v; i++) { U[i * 2] = (-P[i * 3 + 2] - TELA.u0) / TELA.lado; U[i * 2 + 1] = (P[i * 3 + 1] - TELA.y0) / TELA.lado; } g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); }
      saida[peca][m] = g; } }
    this.pronto.set(n, saida);
  }
}
