import type { Terreno } from '../pista/terreno';
import { ponto, projetar, S1, type Proj } from '../pista/eixo';

/** Passo fixo. O render interpola entre dois passos. */
export const DT = 1 / 240;
const G = 9.81, M = 88, ENTRE = 1.22, MEIO = ENTRE / 2, RAIO = .36;
export const CURSO = .2;
const  MOLA = 9500, AMORT = 620, BATENTE = 90000, INERCIA = 15, INERCIA_YAW = 26;
/** Aceleração lateral que o piloto pede no limite. Fica abaixo do que o pneu segura em terra (ATRITO x g). */
export const LATERAL = 10.2;
const ATRITO = 1.18, ATRITO_MATO = .78, ATRITO_TABUA = 1.0, FORCA_PEDAL = 470, POTENCIA = 1100;
export interface Comando { pedal: number; direcao: number; freio: number }
export interface Roda { contato: boolean; comp: number; antes: number; carga: number; media: number; chao: number; giro: number }
export type Queda = '' | 'tronco' | 'aterrissagem' | 'tombo' | 'fora';
const roda = (): Roda => ({ contato: true, comp: 0, antes: 0, carga: 0, media: M * G / 2, chao: 0, giro: 0 });

export class Bike {
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; yaw = 0; wy = 0; pitch = 0; wp = 0; lean = 0; guidao = 0;
  frente = roda(); tras = roda(); proj: Proj = { s: 0, l: 0, d: 0, i: 0 };
  noAr = 0; ultimoVoo = 0; impacto = 0; queda: Queda = ''; seguroS = 0; voos: { s: number; t: number; dist: number }[] = [];
  derrapa = 0; pedalando = 0; freando = 0; private x0 = 0; private z0 = 0; private s0 = 0;
  constructor(public t: Terreno) { this.por(-4.3); }
  por(s: number, v = 0, l = 0) {
    const p = ponto(s, l); this.x = p.x; this.z = p.z; this.yaw = p.h; this.proj = projetar(p.x, p.z)!;
    const f = ponto(s + MEIO, l), r = ponto(s - MEIO, l), hf = this.t.chao(f.x, f.z, projetar(f.x, f.z)), hr = this.t.chao(r.x, r.z, projetar(r.x, r.z));
    this.pitch = Math.atan2(hf - hr, ENTRE); this.y = (hf + hr) / 2 + CURSO - .045; const c = Math.cos(this.pitch);
    this.vx = Math.sin(p.h) * v * c; this.vz = -Math.cos(p.h) * v * c; this.vy = Math.sin(this.pitch) * v;
    this.wy = this.wp = this.lean = this.guidao = this.noAr = this.impacto = this.derrapa = 0; this.queda = ''; this.frente = roda(); this.tras = roda(); this.seguroS = s; this.voos = [];
  }
  get vel() { return Math.hypot(this.vx, this.vy, this.vz); }
  /** y é a altura do centro das rodas no solo + curso. */
  passo(c: Comando) {
    if (this.queda) return;
    const v = Math.hypot(this.vx, this.vz), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    // o piloto só consegue pedir a direção que o corpo acompanha
    const maxD = Math.min(.62, Math.atan(ENTRE * LATERAL / Math.max(v * v, 4))), alvo = c.direcao * maxD;
    this.guidao += (alvo - this.guidao) * Math.min(1, DT * 20); this.pedalando = c.pedal; this.freando = c.freio;
    let fx = 0, fy = -M * G, fz = 0, tp = 0, ty = 0, contatos = 0, pico = 0, longo = 0; this.derrapa = 0;
    const ar = .28 * this.vel; fx -= ar * this.vx; fy -= ar * this.vy; fz -= ar * this.vz;
    for (const k of [1, -1] as const) {
      const w = k === 1 ? this.frente : this.tras, px = this.x + sy * cp * MEIO * k, pz = this.z - cy * cp * MEIO * k, py = this.y + sp * MEIO * k - CURSO;
      const pr = projetar(px, pz, this.proj.s + k * MEIO)!, h = this.t.chao(px, pz, pr); w.chao = h;
      const comp = h - py; const taxa = (comp - w.antes) / DT; w.antes = comp; w.comp = Math.max(0, Math.min(CURSO, comp));
      if (comp <= 0) { w.contato = false; w.carga = 0; w.giro += v * DT / RAIO; continue; }
      const n = this.t.normal(px, pz, pr);
      const vyw = this.vy + this.wp * cp * MEIO * k, vn = this.vx * n[0] + vyw * n[1] + this.vz * n[2];
      let N = MOLA * comp - AMORT * vn * (vn > 0 ? 1.7 : 1); void taxa; if (comp > CURSO) N += BATENTE * (comp - CURSO); N = Math.min(14000, Math.max(0, N));
      if (!w.contato && -vn > pico) pico = -vn; w.contato = true; contatos++; w.carga = N; w.media += (N - w.media) * DT * 12;
      // base tangente
      const a = this.yaw + (k === 1 ? this.guidao : 0); let ax = Math.sin(a), ay = 0, az = -Math.cos(a); const dn = ax * n[0] + az * n[2]; ax -= dn * n[0]; ay = -dn * n[1]; az -= dn * n[2]; const q = 1 / Math.hypot(ax, ay, az); ax *= q; ay *= q; az *= q;
      const rx = -(ay * n[2] - az * n[1]) * -1, ry = -(az * n[0] - ax * n[2]) * -1, rz = -(ax * n[1] - ay * n[0]) * -1; // direita = frente x normal
      const lx = cy * MEIO * k * 0, wvx = this.vx + this.wy * cy * MEIO * k + lx, wvz = this.vz + this.wy * sy * MEIO * k;
      const vl = wvx * rx + this.vy * ry + wvz * rz, vf = wvx * ax + this.vy * ay + wvz * az;
      const [ter] = this.piso(px, pz, pr), tab = pr.s < 4.7; const mu = tab ? ATRITO_TABUA : ATRITO_MATO + (ATRITO - ATRITO_MATO) * ter, rol = tab ? .012 : .05 - .03 * ter;
      // o pneu cravado não perde tudo a cada pedrinha: a aderência usa parte da carga média
      const lim = mu * Math.max(N, Math.min(M * G * .45, w.media * .65));
      let Fl = Math.max(-lim, Math.min(lim, -7000 * vl)), Ff = -Math.sign(vf) * Math.min(Math.abs(vf) * 900, rol * N);
      if (k === -1 && c.pedal > 0) Ff += c.pedal * Math.min(FORCA_PEDAL, POTENCIA / Math.max(1, vf)) * Math.max(0, Math.min(1, (15 - vf) / 3));
      const fr = c.freio * (k === 1 ? .82 : .7) * lim; Ff -= Math.sign(vf) * Math.min(fr, Math.abs(vf) * M * 60);
      // a curva tem prioridade: freio e pedal usam o que sobra, sem tirar a direção
      const sobra = Math.max(.35 * lim, Math.sqrt(Math.max(0, lim * lim - Fl * Fl))); Ff = Math.max(-sobra, Math.min(sobra, Ff)); const tot = Math.hypot(Fl, Ff); if (tot > lim) { Fl *= lim / tot; Ff *= lim / tot; }
      if (Math.abs(vl) > .25) this.derrapa = Math.max(this.derrapa, Math.min(1, Math.abs(vl) / 2)); longo += Ff;
      fx += N * n[0] + Fl * rx + Ff * ax; fy += N * n[1] + Fl * ry + Ff * ay; fz += N * n[2] + Fl * rz + Ff * az;
      // braço da mola: normal da rampa projetada no plano da bike
      const nf = n[0] * sy - n[2] * cy; tp += N * (n[1] * cp - nf * sp) * MEIO * k; ty += Fl * MEIO * k;
      w.giro += vf * DT / RAIO;
    }
    // piloto: no chão acompanha as rodas, no ar alinha devagar a bike à trajetória
    if (contatos) { tp -= this.wp * 150; tp += longo * .4; /* a frente afunda no freio e a traseira senta na pedalada */ const alvoP = Math.atan2(this.frente.chao - this.tras.chao, ENTRE * Math.max(.4, cp)); if (contatos === 1) tp += (alvoP - this.pitch) * 260; }
    else { const traj = Math.atan2(this.vy, Math.max(v, 1)); tp += (Math.max(-.6, Math.min(.5, traj)) - this.pitch) * 75 - this.wp * 34; ty -= this.wy * 14; ty += c.direcao * 16; }
    this.vx += fx / M * DT; this.vy += fy / M * DT; this.vz += fz / M * DT;
    this.wp += tp / INERCIA * DT; this.wy += (ty / INERCIA_YAW - this.wy * .6) * DT;
    this.x += this.vx * DT; this.y += this.vy * DT; this.z += this.vz * DT; this.yaw += this.wy * DT; this.pitch += this.wp * DT;
    // quase parado o piloto põe o pé no chão e gira a bike
    if (contatos && v < 1.5) this.yaw += c.direcao * 1.3 * (1 - v / 1.5) * DT;
    this.proj = projetar(this.x, this.z, this.proj.s)!;
    const al = Math.atan2(v * this.wy, G); this.lean += (Math.max(-.9, Math.min(.9, al)) - this.lean) * Math.min(1, DT * 9);
    if (!contatos) { if (!this.noAr) { this.x0 = this.x; this.z0 = this.z; this.s0 = this.proj.s; } this.noAr += DT; }
    else {
      if (this.noAr > .12) { this.ultimoVoo = this.noAr; this.voos.push({ s: this.s0, t: this.noAr, dist: Math.hypot(this.x - this.x0, this.z - this.z0) }); this.impacto = pico; if (pico > 8.4) this.queda = 'aterrissagem'; }
      this.noAr = 0;
      if (Math.abs(this.pitch) > 1.15) this.queda = 'tombo';
      if (contatos === 2 && Math.abs(this.proj.l) < this.t.larg(this.proj.s) / 2 && this.proj.s > this.seguroS + 6 && this.derrapa < .3 && this.plano(this.proj.s)) this.seguroS = this.proj.s;
    }
    if (v > .8) for (const q of this.t.troncosPerto(this.x, this.z)) { const dx = this.x - q.x, dz = this.z - q.z, d = Math.hypot(dx, dz), R = q.r + .24; if (d < R) { const nx = dx / d, nz = dz / d, vn = this.vx * nx + this.vz * nz; if (vn < -3.2) this.queda = 'tronco'; if (vn < 0) { this.vx -= vn * nx * 1.2; this.vz -= vn * nz * 1.2; } this.x = q.x + nx * R; this.z = q.z + nz * R; } }
    if (this.proj.d > 13 && this.proj.s < S1 - 3) this.queda = 'fora';
  }
  /** Ponto de volta nunca fica em cima de salto, dentro de vão ou colado na rampa. Antes de duplo sobra embalo para passar o vão. */
  private plano(s: number) { return !this.t.pecas.some(q => (q.o.tipo === 'duplo' || q.o.tipo === 'mesa' || q.o.tipo === 'degrau' || (q.o.tipo === 'rolo' && q.o.h > .5)) && s > q.a - (q.o.tipo === 'duplo' ? 16 : 2.5) && s < q.b + .5); }
  private piso(x: number, z: number, p: Proj): [number] { void x; void z; const w = this.t.larg(p.s) / 2, a = Math.abs(p.l); return [a < w + .3 ? 1 : a > w + 1.2 ? this.apoio(p) : Math.max(this.apoio(p), 1 - (a - w - .3) / .9)]; }
  private apoio(p: Proj) { for (const q of this.t.pecas) if (q.o.tipo === 'apoio' && p.s > q.a && p.s < q.b && p.l * q.o.lado > 0) return 1; return 0; }
}

/** Freio assistido: olha a curvatura à frente e segura a velocidade. Não esterça. */
export function freioAssistido(b: Bike): number {
  const v = b.vel; if (v < 4) return 0; let need = 0;
  for (let d = 2; d < 5 + v * 2.2; d += 1.5) { const a = ponto(b.proj.s + d - 2.5), c = ponto(b.proj.s + d + 2.5), k = Math.abs(c.h - a.h) / 5, lim = Math.sqrt(8.6 / Math.max(k, .012)); if (v > lim) need = Math.max(need, (v * v - lim * lim) / (2 * Math.max(1.2, d)) / 5.5); }
  return Math.min(1, need);
}
