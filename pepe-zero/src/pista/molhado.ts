import { declividade, ponto, S0, S1 } from './eixo';
import { ruido, suave, type Terreno } from './terreno';

/** Células do mapa: ao longo da pista e de um lado ao outro. */
export const NS = 2048, NL = 24, FAIXA = 4.8;
/** Aderência com chuva, como parte da aderência seca. Barro segura menos que terra batida, tábua molhada é sabão. */
export const LAMA = .77, TABUA_MOLHADA = .66, POCA = .78;
/** Mapa das poças, de 0 a 1. A água fica onde o chão é baixo e quase plano; a física, a imagem, as partículas e o som leem o mesmo mapa. */
export function pocas(t: Terreno): Float32Array {
  const m = new Float32Array(NS * NL), ds = (S1 - S0) / NS;
  for (let i = 0; i < NS; i++) {
    const s = S0 + (i + .5) * ds; if (s < 6 || s > S1 - 6) continue;
    const seco = t.pecas.some(q => (q.o.tipo === 'duplo' || q.o.tipo === 'mesa' || q.o.tipo === 'degrau' || (q.o.tipo === 'rolo' && q.o.h > .35)) && s > q.a - 1.5 && s < q.b + 1.2) || t.tabuados.some(q => s > q.s0 - .6 && s < q.s1 + .6); if (seco) continue;
    const plano = 1 - suave(.1, .3, Math.abs(declividade(s))), meio = t.larg(s) / 2;
    for (let j = 0; j < NL; j++) {
      const l = ((j + .5) / NL - .5) * FAIXA; if (Math.abs(l) > meio + .1) continue;
      const alt = (a: number, b: number) => { const p = ponto(a, b); return t.malha(p.x, p.z); }, h = alt(s, l), fundo = (alt(s - 1.6, l) + alt(s + 1.6, l)) / 2 - h + ((alt(s, l - .55) + alt(s, l + .55)) / 2 - h) * .8;
      const v = suave(-.02, .07, fundo) * .5 + plano * .32 + ruido(s / 3.1 + 70, l / 1.1) * .3 + ruido(s / 1.1, l / .6 + 40) * .12 - .1; m[i * NL + j] = suave(.28, .62, v) * suave(meio + .1, meio - .25, Math.abs(l));
    }
  }
  return m;
}
/** Leitura entre as células, igual à que a placa de vídeo faz na textura. */
export function pocaEm(m: Float32Array, s: number, l: number) {
  const u = (s - S0) / (S1 - S0) * NS - .5, v = (l / FAIXA + .5) * NL - .5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || i >= NS - 1 || j < 0 || j >= NL - 1) return 0; const a = u - i, b = v - j, o = i * NL + j;
  return (m[o] * (1 - b) + m[o + 1] * b) * (1 - a) + (m[o + NL] * (1 - b) + m[o + NL + 1] * b) * a;
}
