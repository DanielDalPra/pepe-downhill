import * as THREE from 'three';
import { sDeT, S0, S1 } from '../pista/eixo';

/** Um ponto da tabela: tempo da run e o que o jogo usa ali. Os valores multiplicam os materiais de base. */
export interface PontoLuz { t: number; /** cor da terra */ solo: number[]; /** parte do chão que pega sol por entre as copas; 1 = céu aberto */ sol: number; /** luz da sombra */ amb: number; /** folhas e capim */ verde: number[]; /** cor do ar ao longe */ fundo: number[]; perto: number; longe: number }
/** Ajustada comparando o jogo com os quadros da run, trecho a trecho. */
export const LUZ: PontoLuz[] = [
  { t: 10, solo: [1.1, 1.15, 1.1], sol: 1, amb: 1, verde: [1.28, 1.3, 0.9], fundo: [0.456, 0.591, 0.708], perto: 110, longe: 900 },
  { t: 17, solo: [1.1, 1.15, 1.1], sol: 1, amb: 1, verde: [1.28, 1.3, 0.9], fundo: [0.456, 0.591, 0.708], perto: 110, longe: 900 },
  { t: 21, solo: [1.3, 1.15, 1], sol: 1, amb: 1, verde: [1.6, 1.55, 1], fundo: [0.456, 0.591, 0.708], perto: 110, longe: 900 },
  { t: 25, solo: [1.3, 1.15, 1], sol: 1, amb: 0.95, verde: [1.4, 1.4, 1], fundo: [0.456, 0.591, 0.708], perto: 110, longe: 900 },
  { t: 26.8, solo: [1, 1, 0.9], sol: 0.8, amb: 0.6, verde: [0.6, 0.6, 0.6], fundo: [0.1, 0.13, 0.08], perto: 20, longe: 400 },
  { t: 27.7, solo: [1, 1.1, 1], sol: 1, amb: 0.9, verde: [1.6, 1.6, 2.2], fundo: [0.3, 0.38, 0.3], perto: 30, longe: 400 },
  { t: 29, solo: [1.05, 1.2, 1.1], sol: 1, amb: 1.05, verde: [1.9, 1.85, 2.4], fundo: [0.35, 0.44, 0.36], perto: 30, longe: 400 },
  { t: 34, solo: [1.05, 1.25, 1.1], sol: 1, amb: 1, verde: [1.8, 1.75, 2.2], fundo: [0.33, 0.4, 0.33], perto: 30, longe: 400 },
  { t: 39.5, solo: [1.1, 1.35, 1.2], sol: 1, amb: 1, verde: [2, 2, 2.5], fundo: [0.35, 0.45, 0.36], perto: 30, longe: 400 },
  { t: 41, solo: [1.15, 1.25, 1.05], sol: 1, amb: 0.9, verde: [1, 1, 1.2], fundo: [0.2, 0.25, 0.17], perto: 30, longe: 400 },
  { t: 42.2, solo: [1.1, 1.2, 1.05], sol: 1, amb: 0.75, verde: [0.8, 0.85, 1], fundo: [0.1, 0.14, 0.08], perto: 20, longe: 300 },
  { t: 44, solo: [1.18, 1.2, 0.94], sol: 1, amb: 1, verde: [1.9, 2, 2.8], fundo: [0.3, 0.42, 0.27], perto: 10, longe: 170 },
  { t: 46, solo: [1.23, 1.35, 1.17], sol: 1, amb: 1.1, verde: [2.3, 2.5, 2.9], fundo: [0.36, 0.48, 0.33], perto: 8, longe: 140 },
  { t: 47.5, solo: [0.9, 0.85, 0.7], sol: 0.8, amb: 0.6, verde: [0.9, 1, 1.5], fundo: [0.08, 0.11, 0.07], perto: 10, longe: 200 },
  { t: 48.7, solo: [1.34, 1.45, 1.25], sol: 1, amb: 1.05, verde: [1.8, 1.9, 2.4], fundo: [0.25, 0.34, 0.22], perto: 8, longe: 150 },
  { t: 52, solo: [1.12, 1.15, 1.05], sol: 0.6, amb: 0.9, verde: [1.2, 1.3, 2.4], fundo: [0.16, 0.23, 0.17], perto: 8, longe: 150 },
  { t: 55, solo: [1.12, 1.15, 1.09], sol: 0.6, amb: 1, verde: [1.8, 1.9, 2.5], fundo: [0.33, 0.45, 0.33], perto: 8, longe: 140 },
  { t: 61, solo: [1.12, 1.15, 1.09], sol: 0.55, amb: 1, verde: [1.6, 1.7, 2.3], fundo: [0.3, 0.42, 0.3], perto: 8, longe: 140 },
  { t: 67.5, solo: [1.18, 1.15, 1.17], sol: 0.55, amb: 0.95, verde: [2, 2.1, 2.9], fundo: [0.42, 0.54, 0.42], perto: 8, longe: 130 },
  { t: 70, solo: [1.18, 1.1, 1.13], sol: 0.5, amb: 0.8, verde: [1.4, 1.45, 3], fundo: [0.25, 0.3, 0.24], perto: 8, longe: 150 },
  { t: 74, solo: [1.18, 1.1, 1.13], sol: 0.5, amb: 0.85, verde: [1.8, 1.9, 2.7], fundo: [0.36, 0.46, 0.36], perto: 8, longe: 140 },
  { t: 79, solo: [1.29, 1.25, 1.09], sol: 1, amb: 0.95, verde: [2, 2.1, 2.6], fundo: [0.4, 0.52, 0.42], perto: 8, longe: 160 },
  { t: 82.5, solo: [1.15, 1.25, 1.15], sol: 1, amb: 1, verde: [1.7, 1.6, 2], fundo: [0.44, 0.57, 0.6], perto: 50, longe: 450 },
  { t: 86, solo: [1.3, 1.34, 1.23], sol: 1, amb: 1, verde: [1.5, 1.42, 1.05], fundo: [0.456, 0.591, 0.708], perto: 110, longe: 900 },
  { t: 98, solo: [1.35, 1.43, 1.32], sol: 1, amb: 1, verde: [1.5, 1.42, 1.05], fundo: [0.456, 0.591, 0.708], perto: 110, longe: 900 },
  { t: 104, solo: [1.05, 1.2, 1.2], sol: 1, amb: 1, verde: [1.4, 1.4, 1], fundo: [0.456, 0.591, 0.708], perto: 110, longe: 900 },
  { t: 110, solo: [1.1, 1.25, 1.2], sol: 1, amb: 1, verde: [1.28, 1.3, 0.9], fundo: [0.456, 0.591, 0.708], perto: 110, longe: 900 },
  { t: 121, solo: [1.2, 1.4, 1.2], sol: 1, amb: 1, verde: [1.5, 1.42, 1.05], fundo: [0.456, 0.591, 0.708], perto: 110, longe: 900 },
];
const mix = (a: number, b: number, f: number) => a + (b - a) * f, mix3 = (a: number[], b: number[], f: number) => a.map((v, i) => mix(v, b[i], f));
export function luzEm(t: number): PontoLuz {
  let i = 0; while (i < LUZ.length - 2 && LUZ[i + 1].t <= t) i++; const a = LUZ[i], b = LUZ[i + 1], f = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
  return { t, solo: mix3(a.solo, b.solo, f), sol: mix(a.sol, b.sol, f), amb: mix(a.amb, b.amb, f), verde: mix3(a.verde, b.verde, f), fundo: mix3(a.fundo, b.fundo, f), perto: mix(a.perto, b.perto, f), longe: Math.exp(mix(Math.log(a.longe), Math.log(b.longe), f)) };
}
/** Corte do ruído que deixa passar a parte pedida de sol (inverso da distribuição normal, média .5 e desvio .125). */
const corte = (p: number) => { if (p >= .985) return -1; const q = Math.min(.985, Math.max(.015, 1 - p)), c = q < .5, u = Math.sqrt(-2 * Math.log(c ? q : 1 - q)), z = u - (2.30753 + .27061 * u) / (1 + .99229 * u + .04481 * u * u); return .5 + .125 * (c ? -z : z); };
const LARG = 1024;
/** Tabela ao longo da pista para o sombreador do chão: terra em rgb, corte das manchas de sol em a. */
export function faixaDeLuz(antiga?: THREE.DataTexture) {
  const d = (antiga?.image.data as Uint16Array | undefined) ?? new Uint16Array(LARG * 4), H = THREE.DataUtils.toHalfFloat; let k = 0, i = 0; const T: number[] = []; for (const p of LUZ) T.push(sDeT(p.t));
  for (let u = 0; u < LARG; u++) { const s = S0 + (S1 - S0) * (u + .5) / LARG; while (i < LUZ.length - 2 && T[i + 1] <= s) i++; const f = Math.min(1, Math.max(0, (s - T[i]) / (T[i + 1] - T[i]))), a = LUZ[i], b = LUZ[i + 1]; for (let c = 0; c < 3; c++) d[k++] = H(mix(a.solo[c], b.solo[c], f)); d[k++] = H(corte(mix(a.sol, b.sol, f))); }
  const x = antiga ?? new THREE.DataTexture(d, LARG, 1, THREE.RGBAFormat, THREE.HalfFloatType); x.magFilter = x.minFilter = THREE.LinearFilter; x.needsUpdate = true; return x;
}
