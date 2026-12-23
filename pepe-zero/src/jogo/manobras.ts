import type { Bike } from '../fisica/bike';
export interface Manobra { nome: string; pontos: number }
/** Olha a bike a cada passo e dá nome e pontos ao que ela fez: voo, whip, duplo limpo, RL e derrapada. Cair zera a manobra em curso, não o que já foi feito. */
export class Manobras {
  total = 0; melhor: Manobra | null = null; private ar = 0; private whip = 0; private s0 = 0; private rl = 0; private der = 0; private x = 0; private z = 0; private vale = 0; private seq = 0;
  limpar() { this.total = this.ar = this.whip = this.rl = this.der = this.vale = this.seq = 0; this.melhor = null; }
  /** Devolve a manobra que acabou de ser completada. */
  passo(b: Bike, dt: number): Manobra | null {
    let m: Manobra | null = null; if (b.queda) { this.ar = this.whip = this.rl = this.der = this.vale = this.seq = 0; return null; }
    if (this.vale > 0 && (this.vale -= dt) <= 0) this.seq = 0;
    if (b.noAr) { if (!this.ar) { this.s0 = b.proj.s; this.x = b.x; this.z = b.z; this.whip = 0; } this.ar = b.noAr; if (Math.abs(b.whip) > Math.abs(this.whip)) this.whip = b.whip; this.rl = 0; }
    else if (this.ar) {
      const t = this.ar, d = Math.hypot(b.x - this.x, b.z - this.z), g = Math.abs(this.whip) * 57.3, duplo = b.t.pecas.some(q => q.o.tipo === 'duplo' && this.s0 < q.s + .8 && this.s0 > q.a - 2 && b.proj.s > q.s + q.o.vao); this.ar = 0;
      if (t > .42 || duplo) { const p = Math.round((d * 12 + (g > 12 ? g * 7 : 0) + (duplo ? 120 : 0)) / 10) * 10, nome = g > 40 ? 'Whipão' : g > 16 ? 'Whip' : duplo ? 'Duplo limpo' : t > .75 ? 'Voou alto' : 'No ar'; if (g > 16 || duplo || t > .6) m = { nome: duplo && g > 16 ? `${nome} no duplo` : nome, pontos: p }; }
    }
    if (b.empina > .22) this.rl += dt; else { if (this.rl > .45 && b.vel > 1.5) m = { nome: 'RL', pontos: Math.round(this.rl * 26) * 10 }; this.rl = 0; }
    if (b.derrapa > .55 && !b.noAr && b.vel > 4) this.der += dt; else if (!b.noAr) { if (this.der > .7 && !m) m = { nome: 'De lado', pontos: Math.round(this.der * 14) * 10 }; this.der = 0; }
    if (m) { this.seq++; this.vale = 5; if (this.seq > 1) m = { nome: `${m.nome} x${this.seq}`, pontos: m.pontos * Math.min(4, this.seq) }; this.total += m.pontos; if (!this.melhor || m.pontos > this.melhor.pontos) this.melhor = m; }
    return m;
  }
}
