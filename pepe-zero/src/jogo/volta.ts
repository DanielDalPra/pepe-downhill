import type { Bike } from '../fisica/bike';
/** Decide de onde o piloto recomeça. Quem para de novo no mesmo obstáculo recua 8 m a mais por vez, para chegar com mais embalo, e nunca volta em cima de um salto. */
export class Volta {
  private onde = -99; vezes = 0;
  limpar() { this.onde = -99; this.vezes = 0; }
  ponto(b: Bike) { this.vezes = Math.abs(b.proj.s - this.onde) < 14 ? Math.min(4, this.vezes + 1) : 0; this.onde = b.proj.s; let s = b.seguroS - 8 * this.vezes; while (s > -4.3 && !b.plano(s)) s -= .5; return Math.max(-4.3, s); }
}
