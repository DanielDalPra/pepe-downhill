import bruto from '../../dados/eixo.json';
import { declive, type Curva } from './dados';
export const PASSO = .5;
const P = bruto.pontos as number[][];
/** Interpola uma curva [t, valor]. */
export function em(c: readonly (readonly number[])[], x: number, col = 1, key = 0): number {
  if (x <= c[0][key]) return c[0][col];
  let a = 0, b = c.length - 1;
  if (x >= c[b][key]) return c[b][col];
  while (b - a > 1) { const m = (a + b) >> 1; if (c[m][key] <= x) a = m; else b = m; }
  const f = (x - c[a][key]) / (c[b][key] - c[a][key] || 1);
  return c[a][col] + (c[b][col] - c[a][col]) * f;
}
export const sDeT = (t: number) => t < P[0][0] ? (t - P[0][0]) * 5 : em(P, t, 1, 0);
export const tDeS = (s: number) => em(P, s, 0, 1);
export const velVideo = (t: number) => em(P, t, 4, 0);
export const desvioCamera = (t: number) => em(P, t, 3, 0);

export const arfagemCamera = (t: number) => t < 11 ? -40 : em(P, t, 5, 0);
export const S0 = -14, S1 = P[P.length - 1][1] + 22;
export const N = Math.floor((S1 - S0) / PASSO) + 1;
/** Amostras do eixo. X = direita do rumo inicial, Z = -frente. Sem espelhamento. */
export const X = new Float64Array(N), Z = new Float64Array(N), Y = new Float64Array(N), RUMO = new Float64Array(N), TT = new Float64Array(N);
{
  const sm = new Float64Array(N);
  for (let i = 0; i < N; i++) { const s = S0 + i * PASSO; RUMO[i] = em(P, s, 2, 1) * Math.PI / 180; TT[i] = tDeS(s); }
  for (let i = 0; i < N; i++) { let a = 0, w = 0; for (let j = -4; j <= 4; j++) { const k = Math.min(N - 1, Math.max(0, i + j)), g = Math.exp(-j * j / 6); a += RUMO[k] * g; w += g; } sm[i] = a / w; }
  RUMO.set(sm);
  for (let i = 1; i < N; i++) {
    const h = (RUMO[i] + RUMO[i - 1]) / 2, s = S0 + i * PASSO;
    X[i] = X[i - 1] + Math.sin(h) * PASSO; Z[i] = Z[i - 1] - Math.cos(h) * PASSO;
    Y[i] = Y[i - 1] - (s < 0 ? .04 : em(declive as Curva, TT[i])) * PASSO;
  }
  const y0 = Y[Math.round(-S0 / PASSO)]; for (let i = 0; i < N; i++) Y[i] -= y0;
}
export interface Ponto { x: number; y: number; z: number; h: number; t: number }
export function ponto(s: number, l = 0): Ponto {
  const u = Math.min(N - 1.001, Math.max(0, (s - S0) / PASSO)), i = Math.floor(u), f = u - i, m = (a: Float64Array) => a[i] + (a[i + 1] - a[i]) * f;
  const h = m(RUMO);
  return { x: m(X) + Math.cos(h) * l, z: m(Z) + Math.sin(h) * l, y: m(Y), h, t: m(TT) };
}
/** Inclinação média do eixo em radianos, positiva descendo. */
export const declividade = (s: number) => Math.atan((ponto(s - 2).y - ponto(s + 2).y) / 4);
const CEL = 8, grade = new Map<number, number[]>();
const chave = (a: number, b: number) => (a + 500) * 4096 + b + 500;
for (let i = 0; i < N; i++) { const k = chave(Math.floor(X[i] / CEL), Math.floor(Z[i] / CEL)); (grade.get(k) ?? grade.set(k, []).get(k)!).push(i); }
export interface Proj { s: number; l: number; d: number; i: number }
/** Ponto do eixo mais próximo (até ~20 m). dica limita a busca a uma vizinhança contínua. */
let ux = NaN, uz = NaN, ur: Proj | null = null;
/** Sem dica, repete a última resposta quando o ponto é o mesmo: a montagem pergunta várias vezes por vértice. */
export function projetar(x: number, z: number, dica?: number): Proj | null { if (dica !== undefined) return busca(x, z, dica); if (x !== ux || z !== uz) { ur = busca(x, z); ux = x; uz = z; } return ur && { ...ur }; }
function busca(x: number, z: number, dica?: number): Proj | null {
  let bi = -1, bd = 1e9;
  if (dica !== undefined) {
    const c = Math.round((dica - S0) / PASSO);
    for (let i = Math.max(0, c - 40); i <= Math.min(N - 1, c + 40); i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  } else {
    const a = Math.floor(x / CEL), b = Math.floor(z / CEL);
    for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) { const g = grade.get(chave(a + u, b + v)); if (g) for (const i of g) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } }
  }
  if (bi < 0) return null;
  const h = RUMO[bi], dx = x - X[bi], dz = z - Z[bi];
  const ao = dx * Math.sin(h) - dz * Math.cos(h), l = dx * Math.cos(h) + dz * Math.sin(h);
  return { s: S0 + bi * PASSO + Math.max(-PASSO, Math.min(PASSO, ao)), l, d: Math.sqrt(bd), i: bi };
}
