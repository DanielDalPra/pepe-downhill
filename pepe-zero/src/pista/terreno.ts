import { ajusteT, gate, largura, lateral, marcos, mata, muros, obstaculos, type Obstaculo } from './dados';
import { em, N, PASSO, ponto, projetar, RUMO, S0, S1, sDeT as sDoVideo, TT, X, Y, Z, type Proj } from './eixo';

/** Posição de uma peça anotada no tempo do vídeo. */
export const sDaPeca = (t: number) => sDoVideo(t + ajusteT);
export const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// Cortes vistos no trackwalk do Vini. Tempos convertidos para a run por marcos.
// Início, fim, lado (+ direita), altura estimada, distância do centro e largura da face.
const cortes = [
  [26.35, 27.85, 1, .55, .83, .82],
  [33.15, 34.6, 1, .39, .9, .84],
  [36.3, 37.8, 1, .44, .88, .83],
  [38.75, 41.45, 1, .92, 1.08, .87],
  [43.2, 46.5, -1, .66, .96, 1.22],
  [52.5, 55.25, -1, .82, .84, 1.18],
  [60.5, 63.3, -1, .55, .92, .98],
  [74.95, 77.3, -1, .75, .69, .96],
  [79.65, 82.2, -1, .78, .81, 1.32],
  [87.35, 91.35, -1, .61, 1.02, 1.42],
].map(([a,b,l,h,d,w]) => ({a:sDoVideo(a), b:sDoVideo(b), l,h,d,w}));
function corte(s:number, l:number) {
  for (const c of cortes) {
    if (s <= c.a || s >= c.b || l*c.l < .55 || l*c.l > 5) continue;
    const u = l*c.l - c.d + .17*ruido(s*.52, 4) + .07*ruido(s*2, l);
    const f = suave(c.a,c.a+3,s) * (1-suave(c.b-3,c.b,s));
    return c.h*f*suave(0,c.w,u)*(1-suave(c.w+.2,3.7,u))*(1+.18*ruido(s*.37,l));
  }
  return 0;
}
export function sorteio(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x: number, y: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function ruido(x: number, y: number) { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return mix(mix(hash(a, b), hash(a + 1, b), s), mix(hash(a, b + 1), hash(a + 1, b + 1), s), t) * 2 - 1; }

const L = new Float64Array(N), LAT = new Float64Array(N), GR = new Float64Array(N);
for (let i = 0; i < N; i++) { L[i] = em(largura, TT[i]); LAT[i] = em(lateral, TT[i]); GR[i] = i ? (Y[i - 1] - Y[i]) / PASSO : 0; }

type Peca = { o: Obstaculo; a: number; b: number; s: number; s1: number };
export interface Solido { x: number; z: number; y: number; rx: number; h: number; rot: number; alonga: number; laje: boolean; musgo: number; s: number }
export interface Tronco { x: number; z: number; r: number }
export interface Tabuado { s0: number; s1: number; l0: number; l1: number; y0: number; y1: number }

const CH = 16, ABERTO = sDaPeca(83), FIM = sDoVideo(121.2);
interface Bloco { cx: number; cz: number; n: number; a: Float32Array; fino: boolean }

export class Terreno {
  pecas: Peca[] = []; solidos: Solido[] = []; troncos: Tronco[] = []; tabuados: Tabuado[] = [];
  minX = 1e9; maxX = -1e9; minZ = 1e9; maxZ = -1e9;
  blocos = new Map<number, Bloco>();
  private nat!: Float32Array; private nw = 0; private nh = 0;
  private porBloco = new Map<number, Solido[]>(); private troncoBloco = new Map<number, Tronco[]>();
  constructor() {
    for (const o of obstaculos()) {
      if (o.tipo === 'apoio') { const a = sDaPeca(o.t0), b = sDaPeca(o.t1); this.pecas.push({ o, a, b, s: a, s1: b }); continue; }
      const s = sDaPeca(o.t); let a = s, b = s;
      if (o.tipo === 'mesa') { a -= o.subida; b += o.topo + o.descida; }
      if (o.tipo === 'duplo') { a -= o.subida; b += o.vao + o.descida; }
      if (o.tipo === 'rolo') { a -= o.comp / 2; b += o.comp / 2; }
      if (o.tipo === 'monte') { a -= o.r; b += o.r; }
      if (o.tipo === 'degrau') { a -= 3; b += 3; }
      this.pecas.push({ o, a, b, s, s1: s });
    }
    for (let i = 0; i < N; i++) { this.minX = Math.min(this.minX, X[i]); this.maxX = Math.max(this.maxX, X[i]); this.minZ = Math.min(this.minZ, Z[i]); this.maxZ = Math.max(this.maxZ, Z[i]); }
    const M = 112; const q = (v: number) => Math.floor(v / CH) * CH;
    this.minX = q(this.minX - M); this.minZ = q(this.minZ - M); this.maxX = q(this.maxX + M) + CH; this.maxZ = q(this.maxZ + M) + CH;
    this.natural(); this.montar(); this.sembrar();
  }
  /** Relevo de base: planos locais do eixo combinados por distância. As travessias do descampado fecham a encosta sozinhas. */
  private natural() {
    const D = 2; this.nw = (this.maxX - this.minX) / D + 3; this.nh = (this.maxZ - this.minZ) / D + 3; this.nat = new Float32Array(this.nw * this.nh);
    const pas = 6, f = 45, KX: number[] = [], KZ: number[] = [], KS: number[] = [], KC: number[] = [], KY: number[] = [], KG: number[] = [], KL: number[] = []; for (let k = 0; k < N; k += pas) { KX.push(X[k]); KZ.push(Z[k]); KS.push(Math.sin(RUMO[k])); KC.push(Math.cos(RUMO[k])); KY.push(Y[k]); KG.push(GR[k] * f); KL.push(LAT[k] * f); }
    const nk = KX.length;
    for (let j = 0; j < this.nh; j++) for (let i = 0; i < this.nw; i++) {
      const x = this.minX + (i - 1) * D, z = this.minZ + (j - 1) * D; let W = 0, H = 0, md = 1e9;
      for (let k = 0; k < nk; k++) {
        const dx = x - KX[k], dz = z - KZ[k], d2 = dx * dx + dz * dz; if (d2 < md) md = d2;
        const w = 1 / ((d2 + 6) * (d2 + 6)); const sh = KS[k], ch = KC[k];
        const ao = dx * sh - dz * ch, l = dx * ch + dz * sh;
        H += w * (KY[k] - KG[k] * Math.tanh(ao / f) + KL[k] * Math.tanh(l / f)); W += w;
      }
      const d = Math.sqrt(md), am = suave(4, 40, d);
      this.nat[j * this.nw + i] = H / W + am * (ruido(x / 23, z / 23) * 1.1 + ruido(x / 60 + 9, z / 60) * 2.5) + suave(2, 8, d) * ruido(x / 5, z / 5) * .12;
    }
  }
  alturaNatural(x: number, z: number) {
    const u = Math.min(this.nw - 2.01, Math.max(1, (x - this.minX) / 2 + 1)), v = Math.min(this.nh - 2.01, Math.max(1, (z - this.minZ) / 2 + 1));
    const i = Math.round(u), j = Math.round(v), a = u - i, b = v - j;
    const wx = [.5 * (.5 - a) ** 2, .75 - a * a, .5 * (.5 + a) ** 2], wz = [.5 * (.5 - b) ** 2, .75 - b * b, .5 * (.5 + b) ** 2]; let r = 0;
    for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) r += wx[p] * wz[q] * this.nat[(j + q - 1) * this.nw + i + p - 1];
    return r;
  }
  relevo(s: number, l: number): number {
    let y = corte(s,l);
    if (s > sDoVideo(19.4) && s < sDoVideo(21.65)) {
      const f = suave(sDoVideo(19.4), sDoVideo(19.9), s) * (1 - suave(sDoVideo(21.15), sDoVideo(21.65), s));
      const r = Math.abs(Math.abs(l) - 1.32 - .1 * ruido(s, l));
      y -= f * (l > 0 ? .19 : .105) * (1 - suave(.04,.43,r));
    } const al = Math.abs(l);
    // Canaleta antes da estrada. O centro continua livre entre os barrancos.
    if (s > sDoVideo(119) && s < sDoVideo(121.2)) {
      const f = suave(sDoVideo(119), sDoVideo(120), s) * (1 - suave(sDoVideo(120.55), sDoVideo(121.2), s));
      y += f * (l < 0 ? .9 : .48) * suave(.56, l < 0 ? 1.09 : 1.55, al + .13 * ruido(s, 3)) * (1 - suave(2, 4, al));
    }
    for (const p of this.pecas) {
      if (s < p.a - .01 || s > p.b + .01) continue; const o = p.o, d = s - p.s;
      switch (o.tipo) {
        case 'mesa': {
          const f = d < 0 ? Math.pow(Math.max(0, d + o.subida) / o.subida, 1.5) : d < o.topo ? 1 : 1 - suave(0, 1, (d - o.topo) / o.descida);
          // Ombros de terra arredondados e assimétricos. Preserva a linha de impulsão.
          const base = o.larg / 2, h = o.h * f;
          const lado = Math.max(0, al - base + .08 + .095 * ruido(s * 1.3, Math.sign(l)));
          y += Math.max(0, h - lado * suave(0, .27, lado) * (.93 + .16 * ruido(s * .62, l))); break; }
        case 'rolo': { const f = .5 + .5 * Math.cos(Math.PI * 2 * d / o.comp); y += o.h * f * (1 - suave(o.larg / 2, o.larg / 2 + 1.2, al)); break; }
        case 'duplo': {
          const ll = Math.abs(l - (o.l ?? 0)); let f: number;
          if (d < 0) f = o.h * Math.pow(Math.max(0, d + o.subida) / o.subida, 1.6);
          else if (d < o.vao) f = Math.max(mix(o.h, -o.fundo, suave(0, .55, d)), mix(-o.fundo, o.hRec, suave(o.vao - .7, o.vao, d)));
          else f = o.hRec * (1 - suave(0, 1, (d - o.vao) / o.descida));
          // o vão fica só no miolo: nas laterais um ombro de terra liga os dois montes, e quem contorna ou sai torto rola por cima em vez de bater num degrau
          if (d >= 0 && d < o.vao) f = mix(f, mix(o.h, o.hRec, d / o.vao), suave(o.larg / 2 - .4, o.larg / 2 - .05, ll));
          y += f * (1 - suave(o.larg / 2, o.larg / 2 + .7, ll)); break; }
        case 'apoio': {
          const rampa = Math.min(4, (p.b - p.a) / 2.5), f = suave(p.a, p.a + rampa, s) * (1 - suave(p.b - rampa, p.b, s)), e = l * o.lado, w2 = this.larg(s) / 2;
          const u = (e - (w2 - .9)) / o.larg; if (u > 0) y += o.h * f * (u < 1 ? Math.pow(u, 1.7) : 1 - suave(1.12, 2, u)); break; }
        case 'degrau': y += o.h * (1 - suave(-.35, .15, d)) * suave(-3, -.4, d) * (1 - suave(this.larg(s) / 2 + .3, this.larg(s) / 2 + 1.5, al)); break;
        case 'monte': { const r = Math.hypot(d, l - o.l) / o.r; if (r < 1) y += o.h * (1 - r * r) ** 2; break; }
      }
    }
    return y;
  }
  larg(s: number) { const u = Math.min(N - 1.001, Math.max(0, (s - S0) / PASSO)), i = Math.floor(u); return L[i] + (L[i + 1] - L[i]) * (u - i); }
  /** Altura analítica usada só para preencher a malha. */
  bruta(x: number, z: number): number {
    const nat = this.alturaNatural(x, z), p = projetar(x, z); if (!p || p.d > 14) return nat;
    const w = this.larg(p.s) / 2, al = Math.abs(p.l), c = ponto(p.s).y;
    const pontas = suave(S0, S0 + 6, p.s) * (1 - suave(S1 - 8, S1 - 1, p.s));
    const a = 1 - (1 - suave(w + .15, w + 2.1, Math.max(al, p.d))) * pontas;
    const micro = ruido(x * 1.7, z * 1.7) * .022 + ruido(x * .55, z * .55) * .03;
    return mix(c - .05 * (1 - suave(0, w, al)), nat, a) + this.relevo(p.s, p.l) + micro * suave(-1, 3, p.s);
  }
  private k(cx: number, cz: number) { return (cx + 200) * 1000 + cz + 200; }
  private montar() {
    const nx = Math.round((this.maxX - this.minX) / CH), nz = Math.round((this.maxZ - this.minZ) / CH);
    const nivel = (cx: number, cz: number) => { const x = this.minX + (cx + .5) * CH, z = this.minZ + (cz + .5) * CH; let d = 1e9; for (let i = 0; i < N; i += 2) { const q = Math.max(Math.abs(X[i] - x), Math.abs(Z[i] - z)); if (q < d) d = q; } return d < CH / 2 + 5.5 ? 64 : d < CH / 2 + 30 ? 16 : 4; };
    const niv = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) niv[j * nx + i] = nivel(i, j);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const n = niv[j * nx + i], a = new Float32Array((n + 1) * (n + 1)), q = CH / n, ox = this.minX + i * CH, oz = this.minZ + j * CH;
      for (let v = 0; v <= n; v++) for (let u = 0; u <= n; u++) a[v * (n + 1) + u] = n === 4 ? this.alturaNatural(ox + u * q, oz + v * q) : this.bruta(ox + u * q, oz + v * q);
      this.blocos.set(this.k(i, j), { cx: i, cz: j, n, a, fino: n === 64 });
    }
    // costura: bordas finas seguem a interpolação do vizinho mais grosso
    const costura = (b: Bloco, viz: Bloco | undefined, lado: number) => {
      if (!viz || viz.n >= b.n) return; const r = b.n / viz.n, n = b.n;
      const id = (k: number) => lado === 0 ? k * (n + 1) : lado === 1 ? k * (n + 1) + n : lado === 2 ? k : n * (n + 1) + k;
      const vid = (k: number) => { const m = viz.n; return lado === 0 ? k * (m + 1) + m : lado === 1 ? k * (m + 1) : lado === 2 ? m * (m + 1) + k : k; };
      for (let k = 0; k <= n; k++) { const g = Math.min(viz.n - 1, Math.floor(k / r)), f = k / r - g; b.a[id(k)] = mix(viz.a[vid(g)], viz.a[vid(g + 1)], f); }
    };
    // do mais grosso para o mais fino, para as quinas usarem valores finais
    for (const n of [16, 64]) for (const b of this.blocos.values()) if (b.n === n) { costura(b, this.blocos.get(this.k(b.cx - 1, b.cz)), 0); costura(b, this.blocos.get(this.k(b.cx + 1, b.cz)), 1); costura(b, this.blocos.get(this.k(b.cx, b.cz - 1)), 2); costura(b, this.blocos.get(this.k(b.cx, b.cz + 1)), 3); }
  }
  /** Altura da malha visível (mesmos triângulos do render). */
  malha(x: number, z: number): number {
    const u = Math.min(this.maxX - this.minX - .001, Math.max(0, x - this.minX)), v = Math.min(this.maxZ - this.minZ - .001, Math.max(0, z - this.minZ));
    const cx = Math.floor(u / CH), cz = Math.floor(v / CH), b = this.blocos.get(this.k(cx, cz))!, q = CH / b.n;
    const p = (u - cx * CH) / q, r = (v - cz * CH) / q, i = Math.min(b.n - 1, Math.floor(p)), j = Math.min(b.n - 1, Math.floor(r)), f = p - i, g = r - j, m = b.n + 1;
    const h00 = b.a[j * m + i], h10 = b.a[j * m + i + 1], h01 = b.a[(j + 1) * m + i], h11 = b.a[(j + 1) * m + i + 1];
    return f + g <= 1 ? h00 + (h10 - h00) * f + (h01 - h00) * g : h11 + (h01 - h11) * (1 - f) + (h10 - h11) * (1 - g);
  }
  private guardar(o: Solido) { this.solidos.push(o); const k = this.k(Math.floor(o.x / 4), Math.floor(o.z / 4)); (this.porBloco.get(k) ?? this.porBloco.set(k, []).get(k)!).push(o); }
  addTronco(t: Tronco) { this.troncos.push(t); const k = this.k(Math.floor(t.x / 4), Math.floor(t.z / 4)); (this.troncoBloco.get(k) ?? this.troncoBloco.set(k, []).get(k)!).push(t); }
  private pedra(s: number, l: number, rx: number, h: number, laje: boolean, musgo: number, rot: number, alonga: number, sobe = 0) { const p = ponto(s, l); this.guardar({ x: p.x, z: p.z, y: this.malha(p.x, p.z) + sobe, rx, h, rot, alonga, laje, musgo, s }); }
  private sembrar() {
    const R = sorteio(77);
    for (const m of marcos) { const s = sDaPeca(m.t); if (m.k === 'pedra' || m.k === 'laje') this.pedra(s, m.l, m.r!, m.h!, m.k === 'laje', m.musgo ?? 0, R() * 6.3, .75 + R() * .3); }
    for (const w of muros) { const a = sDaPeca(w.t0), b = sDaPeca(w.t1); for (let c = 0; c < w.camadas; c++) for (let s = a + c * .12; s < b; s += w.r * (1.55 + R() * .35)) this.pedra(s, w.l + (R() - .5) * .16 + Math.sign(w.l) * c * .13, w.r * (.85 + R() * .4), w.r * (1 + R() * .5), false, w.musgo * (.5 + R() * .7), R() * 6.3, .75 + R() * .3, c * w.r * .75); }
    // pedras miúdas que enchem os rock gardens; o vídeo mostra a densidade, não a posição de cada uma
    for (const [t0, t1, n] of [[55.6, 57.9, 60], [58.2, 59.4, 26], [61.4, 62.4, 14], [64.9, 65.9, 14], [76.9, 79.4, 64]]) for (let i = 0; i < n; i++) { const s = mix(sDaPeca(t0), sDaPeca(t1), R()), w = this.larg(s) / 2, u = R() + R() - 1, l = u * (w + .5), r = .07 + R() * .1 + Math.abs(u) * .06; this.pedra(s, l, r, r * (.45 + R() * .3), false, Math.abs(u) * R(), R() * 6.3, .7 + R() * .3); }
    // Lajes encaixadas na mata. Alturas estimadas, com passagem baixa pelo meio.
    for (const [t, filas] of [[56.25, 10], [58.35, 4], [77.04, 6]]) {
      for (let i = 0; i < filas; i++) {
        const s = sDaPeca(t) + i * .48;
        for (let j = -1; j <= 1; j++) {
          const l = j * .59 + .19 * Math.sin(i * 2) + .11 * (R() - .5);
          this.pedra(s + .14 * R(), l, .32 + R() * .12, .105 + .055 * Math.abs(j) + R() * .045, true, R() * .45, R() * 3, .74 + R() * .3);
        }
      }
    }
    for (const [t, l, r] of [[26.72, 1.02, .38], [26.8, 1.16, .37], [90.95, -1.02, .45], [91.04, -.88, .4], [91.12, -1.1, .53]])
      this.pedra(sDaPeca(t), l, r, r * .54, false, .27, R() * 3, .86);
    // Pedregulho com musgo ao lado do tronco grosso. Fica depois das outras: na lista de marcos ele mudava o sorteio e tirava as pedras antigas do lugar.
    this.pedra(sDaPeca(76.38), -1.35, .59, .76, false, 1, 1.1, .9);
    // tabuados: plataforma e rampa do gate. Superfícies de colisão = tábuas desenhadas.
    const g = gate, y0 = ponto(0).y + g.altura;
    this.tabuados.push({ s0: -g.plataforma, s1: 0, l0: -1.35, l1: -1.35 + g.largura, y0, y1: y0 });
    const fim = ponto(g.rampa); this.tabuados.push({ s0: 0, s1: g.rampa, l0: -g.largRampa / 2, l1: g.largRampa / 2, y0, y1: this.malha(fim.x, fim.z) + .03 });
  }
  alturaPedra(o: Solido, x: number, z: number): number {
    const c = Math.cos(o.rot), n = Math.sin(o.rot), dx = x - o.x, dz = z - o.z, a = (dx * c + dz * n) / o.rx, b = (-dx * n + dz * c) / (o.rx * o.alonga), r2 = a * a + b * b;
    if (r2 >= 1) return -1e9; return o.y + o.h * (o.laje ? Math.pow(1 - r2 * r2, .5) : Math.sqrt(1 - r2)) - .02;
  }
  /** Chão de colisão: malha, pedras e tábuas. */
  chao(x: number, z: number, p?: Proj | null): number {
    let y = this.malha(x, z); const a = Math.floor(x / 4), b = Math.floor(z / 4);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const g = this.porBloco.get(this.k(a + i, b + j)); if (g) for (const o of g) { const h = this.alturaPedra(o, x, z); if (h > y) y = h; } }
    if (p) for (const t of this.tabuados) if (p.s >= t.s0 && p.s <= t.s1 && p.l >= t.l0 && p.l <= t.l1) y = Math.max(y, mix(t.y0, t.y1, (p.s - t.s0) / (t.s1 - t.s0)));
    return y;
  }
  normal(x: number, z: number, p?: Proj | null): [number, number, number] {
    const e = .14; let gx: number, gz: number;
    const tb = p && this.tabuados.find(t => p.s >= t.s0 && p.s <= t.s1 && p.l >= t.l0 && p.l <= t.l1);
    if (tb) { const g = (tb.y1 - tb.y0) / (tb.s1 - tb.s0), h = ponto(p!.s).h; gx = g * Math.sin(h); gz = -g * Math.cos(h); }
    else { gx = (this.chao(x + e, z) - this.chao(x - e, z)) / (2 * e); gz = (this.chao(x, z + e) - this.chao(x, z - e)) / (2 * e); const m = Math.hypot(gx, gz); if (m > 1.3) { gx *= 1.3 / m; gz *= 1.3 / m; } }
    const k = 1 / Math.hypot(gx, 1, gz); return [-gx * k, k, -gz * k];
  }
  /** Obstáculos que andam, como boi. */ soltos: Tronco[] = [];
  troncosPerto(x: number, z: number) { const o: Tronco[] = this.soltos.filter(q => Math.abs(q.x - x) < 6 && Math.abs(q.z - z) < 6), a = Math.floor(x / 4), b = Math.floor(z / 4); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const g = this.troncoBloco.get(this.k(a + i, b + j)); if (g) o.push(...g); } return o; }
  /** 1 no leito de terra, 0 na relva. */
  terra(x: number, z: number): [number, number] {
    const p = projetar(x, z); if (!p || p.d > 9) return [0, 0]; const w = this.larg(p.s) / 2, n = ruido(x * 1.1, z * 1.1) * .28 + ruido(x * 3.1, z * 3.1) * .12;
    let t = 1 - suave(w - .1, w + .32, Math.max(Math.abs(p.l), p.d) + n);
    for (const q of this.pecas) { if (p.s < q.a - .3 || p.s > q.b + .3) continue; const o = q.o; if (o.tipo === 'apoio' && p.l * o.lado > 0) t = Math.max(t, (1 - suave(w + o.larg - .5, w + o.larg + .6, p.l * o.lado + n)) * suave(q.a, q.a + 2, p.s) * (1 - suave(q.b - 2, q.b, p.s))); if (o.tipo === 'mesa' || (o.tipo === 'rolo' && o.h > .5)) t = Math.max(t, 1 - suave(o.larg / 2 + o.h * .9, o.larg / 2 + o.h * 1.25 + .2, Math.abs(p.l) + n)); if (o.tipo === 'monte') t = Math.max(t, 1 - suave(o.r * .8, o.r, Math.hypot(p.s - q.s, p.l - o.l) + n)); if (o.tipo === 'duplo') t = Math.max(t, 1 - suave(o.larg / 2 + .3, o.larg / 2 + .9, Math.abs(p.l - (o.l ?? 0)) + n)); }
    // Só a face do corte expõe a terra. A parte alta continua coberta de capim.
    const altura = corte(p.s,p.l);
    if (altura > 0) t = Math.max(t, suave(.001,.062,altura) * (1-suave(1.39,1.98,Math.abs(p.l)+n*.52)));
    if (p.l<0 && p.s>sDoVideo(119) && p.s<sDoVideo(121.2)) {
      const f = suave(sDoVideo(119),sDoVideo(120),p.s)*(1-suave(sDoVideo(120.55),sDoVideo(121.2),p.s));
      t=Math.max(t,f*(1-suave(1.15,1.65,-p.l+n*.55)));
    }
    // nas curvas do descampado a grama entra pelo lado de dentro, como na filmagem
    for (const q of this.pecas) if (q.o.tipo === 'apoio' && q.a > ABERTO && p.s > q.a - 1 && p.s < q.b + 1 && p.l * q.o.lado < 0) { const k = suave(q.a - 1, q.a + 2, p.s) * (1 - suave(q.b - 2, q.b + 1, p.s)); t *= 1 - k * suave(w - .75, w - .35, -p.l * q.o.lado + n); }
    return [t * suave(-1.5, 2, p.s) * (1 - suave(FIM, FIM + 3, p.s)), em(mata, TT[p.i])];
  }
}
