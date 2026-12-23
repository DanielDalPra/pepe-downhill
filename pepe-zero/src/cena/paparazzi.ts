import * as THREE from 'three';
import type { Terreno } from '../pista/terreno';
import { ponto, projetar } from '../pista/eixo';
import { TAXA, type Fita, type Quadro } from '../jogo/fita';

export interface Tomada { t0: number; t1: number; x: number; y: number; z: number; /** De 0 a 1: em quanto da tomada nada tapa a bike. */ limpa: number }
const ALTURA = .75; // centro do piloto com a bike, acima do ponto de apoio

/** Com o celular em pé a tela é estreita: abre a lente para a bike inteira caber. */
const abre = (fov: number, aspecto: number) => 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(2, Math.max(1, 1.25 / aspecto))) * 180 / Math.PI;
/**
 * Fotógrafos parados na beira da pista, um para cada pedaço da run. Cada posição é escolhida entre várias: ganha a que vê a bike
 * por mais tempo, sem morro nem tronco na frente, chegando perto dela no melhor momento.
 */
export class Paparazzi {
  tomadas: Tomada[] = []; private atual = -1; private mira = new THREE.Vector3(); private zoom = 40; private mao = 0;
  constructor(private terreno: Terreno, private fita: Fita, /** Diz se um ponto está dentro da folhagem. */ private tapado: (x: number, y: number, z: number) => boolean = () => false) { this.escolher(); }
  private livre(cx: number, cy: number, cz: number, x: number, y: number, z: number) {
    const d = Math.hypot(x - cx, z - cz), n = Math.max(3, Math.ceil(d / .45)); for (let i = 1; i < n; i++) { const f = i / n, px = cx + (x - cx) * f, py = cy + (y - cy) * f, pz = cz + (z - cz) * f; if (this.tapado(px, py, pz) || (i % 2 && this.terreno.malha(px, pz) > py - .08)) return false; }
    for (let i = 0; i <= Math.ceil(d / 4); i++) { const f = Math.min(1, i * 4 / d); for (const o of this.terreno.troncosPerto(cx + (x - cx) * f, cz + (z - cz) * f)) { const u = Math.max(0, Math.min(1, ((o.x - cx) * (x - cx) + (o.z - cz) * (z - cz)) / (d * d))); if (Math.hypot(cx + (x - cx) * u - o.x, cz + (z - cz) * u - o.z) < o.r + .12) return false; } } return true;
  }
  private escolher() {
    const F = this.fita, fim = F.dura, cortes: number[] = []; for (let i = 0; i < F.n - 1; i++) if (F.corte(i)) cortes.push((i + 1) / TAXA); let t = 0, lado = 1, n = 0;
    while (t < fim - .05) {
      const limite = Math.min(fim, cortes.find(c => c > t + .01) ?? fim); let melhor: Tomada | null = null, nota = -1e9, dele = lado;
      for (const [k, adiante] of [1.3, 1.9, 2.6].entries()) { const ta = Math.min(limite, t + adiante), t1 = limite - (ta + .55) < 1 ? limite : ta + .55; if (k && ta >= limite) break; const [ax, , az] = F.posicao(ta), p = projetar(ax, az); if (!p) continue;
        // salto grande no meio da tomada vale mais visto de baixo
        let voo = 0; for (let i = Math.floor(t * TAXA); i <= Math.min(F.n - 1, t1 * TAXA); i++) voo = Math.max(voo, F.noAr(i));
        for (const s of [1, -1]) for (const beira of [.25, 1.1, 2.4]) for (const h of [.55, 1.15, 2, 3.2]) {
          const c = ponto(p.s, s * (this.terreno.larg(p.s) / 2 + beira)); if (this.terreno.troncosPerto(c.x, c.z).some(o => Math.hypot(o.x - c.x, o.z - c.z) < o.r + .45)) continue;
          const y = this.terreno.chao(c.x, c.z, projetar(c.x, c.z)) + h; if (this.tapado(c.x, y, c.z)) continue; const N = Math.max(6, Math.round((t1 - t) * 5)); let ve = 0, perto = 99; for (let i = 0; i <= N; i++) { const [x, yy, z] = F.posicao(t + (t1 - t) * i / N), d = Math.hypot(x - c.x, z - c.z, yy + .3 - y); perto = Math.min(perto, d); if (d < 34 && this.livre(c.x, y, c.z, x, yy + ALTURA - .2, z)) ve++; }
          const limpa = ve / (N + 1), v = limpa * 10 - (perto < 1.15 ? (1.15 - perto) * 12 : 0) - Math.max(0, perto - 3.4) * .5 + (s === lado ? .5 : 0) + (voo > .3 ? (h < 1 ? 1.2 : 0) : h < 1 && n % 3 === 0 ? .3 : 0) + (h === 1.15 ? .35 : h > 3 ? -.8 : 0) + (t1 - t) * .25; if (v > nota) { nota = v; dele = s; melhor = { t0: t, t1, x: c.x, y, z: c.z, limpa }; } } }
      if (!melhor) { t += .5; continue; } melhor.t0 = this.tomadas.length ? this.tomadas.at(-1)!.t1 : 0; this.tomadas.push(melhor); t = melhor.t1; lado = -dele; n++;
    }
    if (this.tomadas.length) this.tomadas.at(-1)!.t1 = fim;
  }
  /** Devolve true quando trocou de fotógrafo neste quadro. */
  filmar(c: THREE.PerspectiveCamera, b: Quadro, t: number, dt: number) {
    let i = this.tomadas.findIndex(q => t < q.t1); if (i < 0) i = this.tomadas.length - 1; const q = this.tomadas[i]; if (!q) return false; const trocou = i !== this.atual; this.atual = i; this.mao += dt;
    const alvo = new THREE.Vector3(b.x, b.y + ALTURA - .2, b.z), d = Math.hypot(alvo.x - q.x, alvo.y - q.y, alvo.z - q.z), z = THREE.MathUtils.clamp(2 * Math.atan(1.75 / d) * 57.3, 15, 74); // de longe o fotógrafo fecha o zoom; de perto, abre
    // quem filma na mão persegue a bike com um pequeno atraso e nunca fica imóvel
    if (trocou) { this.mira.copy(alvo); this.zoom = z; } else { this.mira.lerp(alvo, 1 - Math.exp(-dt * 15)); this.zoom += (z - this.zoom) * (1 - Math.exp(-dt * 5)); }
    const m = this.mao, k = this.zoom / 50; c.position.set(q.x + Math.sin(m * 1.3) * .012, q.y + Math.sin(m * 1.9 + 1) * .01, q.z + Math.sin(m * 1.1 + 2) * .012); c.fov = abre(this.zoom, c.aspect); c.updateProjectionMatrix(); c.up.set(0, 1, 0); c.lookAt(this.mira.x + Math.sin(m * 2.3) * .035 * k, this.mira.y + Math.sin(m * 2.9 + 1) * .03 * k, this.mira.z); c.rotateZ(Math.sin(m * .9) * .008); c.updateMatrixWorld(); return trocou;
  }
}

/** Terceira pessoa: atrás e um pouco acima, sem entrar no chão. */
export class Perseguicao {
  private rumo = 0; private p = new THREE.Vector3(); private pronto = false;
  constructor(private terreno: Terreno) {}
  soltar() { this.pronto = false; }
  filmar(c: THREE.PerspectiveCamera, b: Quadro, dt: number) {
    if (!this.pronto || Math.hypot(this.p.x - b.x, this.p.z - b.z) > 9) { this.rumo = b.yaw; this.pronto = false; } const e = Math.atan2(Math.sin(b.yaw - this.rumo), Math.cos(b.yaw - this.rumo)); this.rumo += e * (1 - Math.exp(-dt * 5));
    // encurta a distância quando há tronco ou barranco no caminho
    let d = 3.5; for (; d > 1.6; d -= .3) { const x = b.x - Math.sin(this.rumo) * d, z = b.z + Math.cos(this.rumo) * d; if (!this.terreno.troncosPerto(x, z).some(o => Math.hypot(o.x - x, o.z - z) < o.r + .3)) break; }
    const x = b.x - Math.sin(this.rumo) * d, z = b.z + Math.cos(this.rumo) * d, y = Math.max(b.y + 1.5, this.terreno.chao(x, z, projetar(x, z)) + .7), alvo = new THREE.Vector3(x, y, z); if (!this.pronto) { this.p.copy(alvo); this.pronto = true; } else { const k = 1 - Math.exp(-dt * 14); this.p.x += (x - this.p.x) * k; this.p.z += (z - this.p.z) * k; this.p.y += (y - this.p.y) * (1 - Math.exp(-dt * 7)); }
    c.position.copy(this.p); c.fov = abre(62, c.aspect); c.updateProjectionMatrix(); c.up.set(0, 1, 0); c.lookAt(b.x + Math.sin(b.yaw) * 1.2, b.y + .75, b.z - Math.cos(b.yaw) * 1.2); c.updateMatrixWorld();
  }
}
