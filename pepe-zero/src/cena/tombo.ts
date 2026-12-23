import * as THREE from 'three';
import type { Terreno } from '../pista/terreno';
import type { Juntas } from './piloto';
const N = ['bacia', 'peito', 'pescoco', 'cabeca', 'ombroE', 'ombroD', 'cotoveloE', 'cotoveloD', 'pulsoE', 'pulsoD', 'quadrilE', 'quadrilD', 'joelhoE', 'joelhoD', 'tornozeloE', 'tornozeloD'] as const;
/** Raio de cada junta: até onde ela chega perto do chão. */
const R = [.13, .14, .1, .15, .09, .09, .06, .06, .05, .05, .12, .12, .07, .07, .07, .07];
const RIGIDAS = [[0, 1], [1, 2], [2, 3], [1, 4], [1, 5], [2, 4], [2, 5], [4, 5], [0, 10], [0, 11], [10, 11], [1, 10], [1, 11], [4, 6], [6, 8], [5, 7], [7, 9], [10, 12], [12, 14], [11, 13], [13, 15], [4, 10], [5, 11], [4, 11], [5, 10], [3, 1]];
/** Juntas que dobram mas não fecham: só empurram quando ficam perto demais. */
const LIMITES: [number, number, number][] = [[4, 8, .24], [5, 9, .24], [10, 14, .42], [11, 15, .42], [12, 13, .16], [8, 0, .2], [9, 0, .2], [14, 15, .14], [3, 4, .22], [3, 5, .22], [12, 1, .3], [13, 1, .3]];
/** O corpo solto depois da queda: dezesseis pontos presos por ossos, com chão, tronco e atrito. */
export class Tombo {
  private p: THREE.Vector3[]; private q: THREE.Vector3[]; private c: number[]; private resto = 0;
  constructor(private t: Terreno, j: Juntas, raiz: THREE.Matrix4, v: THREE.Vector3, eixo: THREE.Vector3, giro: number) {
    const L = [j.bacia, j.peito, j.pescoco, j.pescoco.clone().add(new THREE.Vector3(0, .16, -.02).applyQuaternion(j.cabeca)), ...j.ombro, ...j.cotovelo, ...j.pulso, ...j.quadril, ...j.joelho, ...j.tornozelo]; this.p = L.map(o => o.clone().applyMatrix4(raiz)); this.c = RIGIDAS.map(([a, b]) => this.p[a].distanceTo(this.p[b]));
    const m = this.p[1], w = eixo.clone().multiplyScalar(giro); this.q = this.p.map((o, i) => { const u = v.clone().add(w.clone().cross(o.clone().sub(m))); u.y += .6; u.x += Math.sin(i * 7.1) * .35; u.z += Math.cos(i * 5.3) * .35; return o.clone().addScaledVector(u, -1 / 120); });
  }
  get meio() { return this.p[1]; }
  passo(dt: number) { this.resto = Math.min(.1, this.resto + dt); while (this.resto >= 1 / 120) { this.resto -= 1 / 120; this.um(); } }
  private um() {
    const h = 1 / 120, d = new THREE.Vector3(); for (let i = 0; i < N.length; i++) { const p = this.p[i], q = this.q[i]; d.copy(p).sub(q).multiplyScalar(.9985); if (d.length() > .2) d.setLength(.2); q.copy(p); p.add(d); p.y -= 9.81 * h * h; }
    for (let k = 0; k < 7; k++) {
      RIGIDAS.forEach(([a, b], i) => { d.copy(this.p[b]).sub(this.p[a]); const l = d.length() || 1e-6; d.multiplyScalar((l - this.c[i]) / l * .5); this.p[a].add(d); this.p[b].sub(d); });
      for (const [a, b, m] of LIMITES) { d.copy(this.p[b]).sub(this.p[a]); const l = d.length() || 1e-6; if (l < m) { d.multiplyScalar((l - m) / l * .5); this.p[a].add(d); this.p[b].sub(d); } }
      for (let i = 0; i < N.length; i++) { const p = this.p[i], y = this.t.malha(p.x, p.z) + R[i]; if (p.y < y) { const q = this.q[i]; p.y = y; if (k === 6) { q.x += (p.x - q.x) * .16; q.z += (p.z - q.z) * .16; q.y = p.y + Math.min(0, q.y - p.y) * -.18; } } }
    }
    for (const o of this.t.troncosPerto(this.p[1].x, this.p[1].z)) for (let i = 0; i < N.length; i++) { const p = this.p[i], x = p.x - o.x, z = p.z - o.z, l = Math.hypot(x, z) || 1e-6, r = o.r + R[i] * .8; if (l < r) { p.x = o.x + x / l * r; p.z = o.z + z / l * r; } }
  }
  /** As juntas no espaço da bike, para desenhar. */
  juntas(inv: THREE.Matrix4): Juntas {
    const L = this.p.map(o => o.clone().applyMatrix4(inv)), [bacia, peito, pescoco, topo, oE, oD, cE, cD, pE, pD, qE, qD, jE, jD, tE, tD] = L, y = topo.clone().sub(pescoco).normalize(), lado = oD.clone().sub(oE), z = lado.clone().cross(y).normalize(), x = y.clone().cross(z).normalize();
    return { bacia, peito, pescoco, ombro: [oE, oD], cotovelo: [cE, cD], pulso: [pE, pD], quadril: [qE, qD], joelho: [jE, jD], tornozelo: [tE, tD], cabeca: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), frente: z.clone().negate(), pe: [.3, .3] };
  }
}
