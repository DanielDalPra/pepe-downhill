import type { Bike } from '../fisica/bike';

/** Amostras por segundo de prova. Entre duas o estado é interpolado. */
export const TAXA = 30;
const MAXIMO = TAXA * 600;
const SOLTO = ['x', 'y', 'z', 'yaw', 'pitch', 'lean', 'guidao', 'whip', 'vx', 'vy', 'vz', 'wy', 'noAr', 'impacto', 'derrapa', 'pedalando', 'along'] as const, RODA = ['comp', 'giro', 'pressao', 'bloqueio', 'contato'] as const;
const LARGURA = SOLTO.length + RODA.length * 2 + 3, J = SOLTO.length, FIM = J + RODA.length * 2;

/** O que uma run gravada devolve em cada instante: os campos da bike que a cena, o som e as partículas leem. */
export type Quadro = Pick<Bike, typeof SOLTO[number] | 'frente' | 'tras' | 'proj' | 'queda' | 'vel'>;

/** Grava a run pelo relógio da prova, e não pelos quadros da tela: numa travada a fita continua do tamanho do tempo. */
export class Gravador {
  private d = new Float32Array(TAXA * 130 * LARGURA); private n = 0;
  comecar() { this.n = 0; }
  /** Chame a cada passo; só escreve quando o relógio pede uma amostra nova. */
  anotar(t: number, b: Bike) {
    while (this.n <= t * TAXA && this.n < MAXIMO) {
      const o = this.n++ * LARGURA; if (o + LARGURA > this.d.length) { const m = new Float32Array(this.d.length * 2); m.set(this.d); this.d = m; }
      SOLTO.forEach((k, i) => { this.d[o + i] = b[k]; }); RODA.forEach((k, i) => { this.d[o + J + i] = +b.frente[k]; this.d[o + J + RODA.length + i] = +b.tras[k]; }); this.d[o + FIM] = b.proj.s; this.d[o + FIM + 1] = b.proj.l; this.d[o + FIM + 2] = b.queda ? 1 : 0;
    }
  }
  /** Fecha a run. Mais de dez minutos não cabe na fita, e a run fica sem replay. */
  fechar(total: number): Float32Array | null { return this.n < 2 || this.n >= MAXIMO || total <= 0 ? null : this.d.slice(0, this.n * LARGURA); }
}

export class Fita {
  readonly n: number; readonly dura: number; private q: Quadro; private pista = 0;
  constructor(private d: Float32Array) {
    this.n = Math.floor(d.length / LARGURA); this.dura = (this.n - 1) / TAXA; const roda = () => ({ contato: true, comp: 0, antes: 0, carga: 0, media: 0, chao: 0, giro: 0, pressao: 0, bloqueio: 0, bruto: false });
    this.q = { frente: roda(), tras: roda(), proj: { s: 0, l: 0, d: 0, i: 0 }, queda: '', get vel() { const b = this as unknown as Quadro; return Math.hypot(b.vx, b.vy, b.vz); } } as unknown as Quadro;
  }
  static serve(d: unknown): d is Float32Array { return d instanceof Float32Array && d.length >= LARGURA * 2 && d.length % LARGURA === 0; }
  private v(i: number, c: number) { return this.d[i * LARGURA + c]; }
  metro(i: number) { return this.v(i, FIM); }
  /** Entre estas duas amostras a bike foi recolocada na pista (queda ou T): não há movimento para interpolar. */
  corte(i: number) { return i + 1 < this.n && Math.hypot(this.v(i + 1, 0) - this.v(i, 0), this.v(i + 1, 2) - this.v(i, 2)) > 1.6; }
  posicao(t: number): [number, number, number] { const i = Math.max(0, Math.min(this.n - 1, Math.round(t * TAXA))); return [this.v(i, 0), this.v(i, 1), this.v(i, 2)]; }
  noAr(i: number) { return this.v(i, SOLTO.indexOf('noAr')); }
  /** O mesmo objeto é reaproveitado a cada chamada. */
  em(t: number): Quadro {
    const x = Math.max(0, Math.min(this.n - 1, t * TAXA)), i = Math.min(this.n - 2, Math.floor(x)), f = this.corte(i) ? (x - i < 1 ? 0 : 1) : x - i, q = this.q as unknown as Record<string, number>, m = (c: number) => { const a = this.v(i, c); return a + (this.v(i + 1, c) - a) * f; }, perto = f < .5 ? i : i + 1;
    SOLTO.forEach((k, c) => { q[k] = m(c); }); const g = this.v(i, 3); q.yaw = g + Math.atan2(Math.sin(this.v(i + 1, 3) - g), Math.cos(this.v(i + 1, 3) - g)) * f;
    for (const [w, o] of [[this.q.frente, J], [this.q.tras, J + RODA.length]] as const) { w.comp = m(o); w.giro = m(o + 1); w.pressao = m(o + 2); w.bloqueio = m(o + 3); w.contato = this.v(perto, o + 4) > .5; }
    this.q.noAr = this.v(perto, SOLTO.indexOf('noAr')); this.q.proj.s = m(FIM); this.q.proj.l = m(FIM + 1); this.q.queda = this.v(perto, FIM + 2) > .5 ? 'tombo' : ''; return this.q;
  }
  /** Tempo em que esta run passou pela primeira vez no metro s. Chame com s crescente dentro de uma descida; rebobinar() volta ao começo. */
  passou(s: number) { while (this.pista < this.n - 1 && this.metro(this.pista + 1) < s) this.pista++; const i = this.pista; if (i >= this.n - 1) return this.dura; const a = this.metro(i), b = this.metro(i + 1); return (i + (b > a ? Math.max(0, Math.min(1, (s - a) / (b - a))) : 0)) / TAXA; }
  rebobinar() { this.pista = 0; }
}
