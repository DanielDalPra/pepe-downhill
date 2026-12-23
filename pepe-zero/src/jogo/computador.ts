import { DT, freioAssistido, LATERAL, type Bike, type Comando } from '../fisica/bike';
import { ponto } from '../pista/eixo';
/** Jeito de pilotar. As teclas são as mesmas do jogador: esquerda, direita, pedal e freios, com tempo de reação. */
export interface Estilo { nome: string; /** Passos de 1/240 s entre uma decisão e outra. */ reacao: number; /** Erro que ele tolera antes de corrigir. */ zona: number; /** Quanto olha à frente, em segundos. */ olha: number; /** Parte do limite de curva que ele usa: .85 é o freio assistido. */ coragem: number; /** Velocidade em que para de pedalar e segura, m/s. */ teto: number; /** Linha preferida, metros à direita do centro. */ linha: number; /** Gosto por whip, de 0 a 1. */ estilo: number }
export const ESTILOS: Record<'medroso' | 'mediano' | 'pro', Estilo> = {
  medroso: { nome: 'Medroso', reacao: 48, zona: .45, olha: .5, coragem: .4, teto: 6.2, linha: 0, estilo: 0 },
  mediano: { nome: 'Mediano', reacao: 34, zona: .32, olha: .46, coragem: .68, teto: 9.5, linha: 0, estilo: .3 },
  pro: { nome: 'Pro', reacao: 17, zona: .25, olha: .38, coragem: .98, teto: 99, linha: 0, estilo: .8 },
};
export class Computador {
  private n = 0; private alvo = 0; private d = 0; private freio = 0; private pedal = 1; private sorte = 1;
  constructor(public e: Estilo, semente = 1) { this.n = semente; this.sorte = semente % 2 ? 1 : -1; }
  comando(b: Bike): Comando {
    const e = this.e; if (this.n++ % e.reacao === 0) {
      const D = 2.2 + b.vel * e.olha, p = ponto(b.proj.s + D, e.linha), al = Math.atan2(p.x - b.x, -(p.z - b.z)) - b.yaw, x = Math.atan2(2 * 1.22 * Math.sin(Math.atan2(Math.sin(al), Math.cos(al))), D) / Math.min(.62, Math.atan(1.22 * LATERAL / Math.max(b.vel ** 2, 4)));
      this.alvo = Math.abs(x) > e.zona ? Math.sign(x) : 0; this.freio = Math.max(freioAssistido(b, e.coragem), b.vel > e.teto ? Math.min(.8, (b.vel - e.teto) * .5) : 0); this.pedal = b.vel < e.teto - .5 && this.freio < .1 ? 1 : 0;
      // no ar a tecla abre o whip; a trajetória não muda e a bike volta sozinha
      if (b.noAr > .12 && e.estilo) this.alvo = e.estilo > .25 ? this.sorte : 0; if (!b.noAr && b.ultimoVoo && Math.floor(b.proj.s / 60) % 2) this.sorte = -this.sorte;
    }
    this.d += (this.alvo - this.d) * Math.min(1, DT * 20); return { pedal: this.pedal, direcao: this.d, freio: this.freio };
  }
}
