import { suave, type Terreno } from '../pista/terreno';
import { ponto, projetar, S1, type Proj } from '../pista/eixo';
import { LAMA, POCA, pocaEm, TABUA_MOLHADA } from '../pista/molhado';

/** Passo fixo. O render interpola entre dois passos. */
export const DT = 1 / 240;
const G = 9.81, M = 88, ENTRE = 1.22, MEIO = ENTRE / 2, RAIO = .36;
export const CURSO = .2;
const  MOLA = 6200, PROGRESSO = 46000, AMORT = 540, BATENTE = 90000, INERCIA = 15, RIGIDEZ_LATERAL = 1500;
/** Aceleração lateral que o piloto pede no limite, no plano: uns 38 graus de inclinação. Fica abaixo do que o pneu segura em terra (ATRITO x g). */
export const LATERAL = 7.6;
const ATRITO = 1.0, ATRITO_MATO = .74, ATRITO_TABUA = .95, FORCA_PEDAL = 460, POTENCIA = 1100;
/** Força de cada freio com o manete no fundo, em newtons. Pneu travado segura só uma parte (DESLIZA) e quase nada de lado. */
const FREIO_DIANTEIRO = 860, FREIO_TRASEIRO = 430, DESLIZA = .8;
/** Altura do peso da bike com o piloto. É o braço que joga carga para a frente na freada e para trás na pedalada. */
const ALTURA = .9, ESTERCO_MAX = .62;
/** freio: os dois juntos, dosados pelo piloto, sem travar. dianteiro e traseiro: cada manete por conta do jogador. */
export interface Comando { pedal: number; direcao: number; freio: number; dianteiro?: number; traseiro?: number }
/** pressao: manete, de 0 a 1. bloqueio: quanto a roda parou de girar, de 0 a 1. bruto: aperto sem a dosagem do piloto. */
export interface Roda { contato: boolean; comp: number; antes: number; carga: number; media: number; chao: number; giro: number; pressao: number; bloqueio: number; bruto: boolean }
export type Queda = '' | 'tronco' | 'aterrissagem' | 'tombo' | 'fora' | 'frente';
const roda = (): Roda => ({ contato: true, comp: 0, antes: 0, carga: 0, media: M * G / 2, chao: 0, giro: 0, pressao: 0, bloqueio: 0, bruto: false }), entre = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export class Bike {
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; yaw = 0; wy = 0; pitch = 0; wp = 0; lean = 0; guidao = 0;
  /** Giro da bike por baixo do piloto num salto grande, em radianos. A trajetória não muda. */ whip = 0; /** Quanto o apoio da curva inclina para dentro, de -1 a 1. */ apoiado = 0; /** RL: quanto a traseira está levantada na freada, em radianos. */ empina = 0;
  frente = roda(); tras = roda(); proj: Proj = { s: 0, l: 0, d: 0, i: 0 };
  noAr = 0; ultimoVoo = 0; impacto = 0; queda: Queda = ''; seguroS = 0; voos: { s: number; t: number; dist: number }[] = [];
  derrapa = 0; pedalando = 0; freando = 0; along = 0; /** Inclinação que o piloto dá à bike, sem contar a parede do apoio. */ tomba = 0; private vt = 0; private mao = 0; /** Quanto o piloto levou o peso para trás, em metros. */ corpo = 0; private escapa = 0; private fase = 0; private x0 = 0; private z0 = 0; private s0 = 0;
  /** 1 com a pista enlameada. */ chuva = 0; /** Mapa das poças, quando chove. */ pocas: Float32Array | null = null; /** Água debaixo das rodas, de 0 a 1. */ agua = 0;
  constructor(public t: Terreno) { this.por(-4.3); }
  por(s: number, v = 0, l = 0) {
    const p = ponto(s, l); this.x = p.x; this.z = p.z; this.yaw = p.h; this.proj = projetar(p.x, p.z)!;
    const f = ponto(s + MEIO, l), r = ponto(s - MEIO, l), hf = this.t.chao(f.x, f.z, projetar(f.x, f.z)), hr = this.t.chao(r.x, r.z, projetar(r.x, r.z));
    this.pitch = Math.atan2(hf - hr, ENTRE); this.y = (hf + hr) / 2 + CURSO - .05; const c = Math.cos(this.pitch);
    this.vx = Math.sin(p.h) * v * c; this.vz = -Math.cos(p.h) * v * c; this.vy = Math.sin(this.pitch) * v;
    this.tomba = this.vt = this.mao = this.corpo = this.escapa = this.fase = this.ultimoVoo = this.pedalando = this.whip = this.apoiado = this.empina = this.wy = this.wp = this.lean = this.guidao = this.noAr = this.impacto = this.derrapa = this.freando = this.along = 0; this.queda = ''; this.frente = roda(); this.tras = roda(); this.seguroS = s; this.voos = [];
  }
  get vel() { return Math.hypot(this.vx, this.vy, this.vz); }
  /** y é a altura do centro das rodas no solo + curso. */
  passo(c: Comando) {
    if (this.queda) { this.escorrega(); return; }
    const v = Math.hypot(this.vx, this.vz), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const fr = this.frente, tr = this.tras, solo = !this.noAr, v2 = Math.max(v * v, 4);
    // A bike vira porque está inclinada: a tecla pede inclinação, o corpo leva um instante para tombar a bike, e só então ela entra na curva. Mais rápido, mais pesada.
    const teto = LATERAL * (1 - .15 * this.chuva) /* no barro o piloto deita menos */ + G * Math.abs(this.apoiado) * .8, pede = c.direcao * Math.min(teto, v * v * Math.tan(ESTERCO_MAX) / ENTRE), contra = pede * this.tomba < 0 && Math.abs(pede) > 1.5, w0 = solo ? (12 - Math.min(2.5, v * .3)) * (contra ? 1.2 : Math.abs(pede) < G * Math.abs(Math.tan(this.tomba)) ? 1.8 /* levantar a bike é mais rápido que deitar */ : 1) : 3;
    this.vt += (((solo ? Math.atan(pede / G) + Math.sign(this.tomba) * .3 * fr.bloqueio : 0) - this.tomba) * w0 * w0 - 1.5 * w0 * this.vt) * DT; this.tomba += this.vt * DT;
    // devagar quem manda é o guidão
    this.mao += (c.direcao - this.mao) * Math.min(1, DT * 14); const lento = 1 - entre((v - 2) / 2.5, 0, 1), dl = this.mao * Math.min(ESTERCO_MAX, Math.atan(ENTRE * teto / v2)), dt = entre(Math.atan(ENTRE * G * Math.tan(this.tomba) / v2), -ESTERCO_MAX, ESTERCO_MAX), esterco = dt + (dl - dt) * lento;
    /* para tombar para um lado, a mão empurra o guidão um pouco para o outro */ this.guidao = esterco - this.vt * .01 * (1 - lento); this.pedalando = c.pedal;
    this.aperta(fr, c.dianteiro ?? 0, c.freio); this.aperta(tr, c.traseiro ?? 0, c.freio); this.freando = (fr.pressao + tr.pressao) / 2;
    if (c.pedal) this.fase += DT * Math.min(11, 3 + v * .8);
    // ângulo entre para onde a bike aponta e para onde ela vai
    const lado = this.vx * cy + this.vz * sy - this.wy * MEIO /* a roda de trás segue a linha, quem abre é a frente */, frente = this.vx * sy - this.vz * cy, beta = v > 1 ? Math.atan2(lado, Math.abs(frente)) : 0;
    this.agua = 0; let fx = 0, fy = -M * G, fz = 0, tp = 0, contatos = 0, pico = 0, longo = 0, inclina = 0, peso = 0, rampa = 0; const lp = this.ladoApoio(this.proj); this.derrapa = 0; /* a força do pneu depende do ângulo: devagar, o mesmo escorregão é um ângulo maior e segura mais */ const agarra = entre(6 / Math.max(v, .1), 1, 3);
    const ar = .28 * this.vel; fx -= ar * this.vx; fy -= ar * this.vy; fz -= ar * this.vz;
    for (const k of [1, -1] as const) {
      const w = k === 1 ? this.frente : this.tras, px = this.x + sy * cp * MEIO * k, pz = this.z - cy * cp * MEIO * k, py = this.y + sp * MEIO * k - CURSO;
      const pr = projetar(px, pz, this.proj.s + k * MEIO)!, h = this.piso3(px, pz, pr); w.chao = h;
      const comp = h - py; const taxa = (comp - w.antes) / DT; w.antes = comp; w.comp = Math.max(0, Math.min(CURSO, comp));
      if (comp <= 0) { w.contato = false; w.carga = 0; /* no ar o freio para a roda, e ela chega ao chão travada */ w.bloqueio += ((w.bruto && w.pressao > .6 ? 1 : 0) - w.bloqueio) * DT * 8; w.giro += v * (1 - w.pressao) * DT / RAIO; continue; }
      const n = this.t.normal(px, pz, pr);
      const vyw = this.vy + this.wp * cp * MEIO * k, vn = this.vx * n[0] + vyw * n[1] + this.vz * n[2];
      let N = MOLA * comp + PROGRESSO * comp * comp - AMORT * vn * (vn > 0 ? 1.7 : 1); void taxa; if (comp > CURSO) N += BATENTE * (comp - CURSO); N = Math.min(14000, Math.max(0, N));
      if (!w.contato && -vn > pico) pico = -vn; w.contato = true; contatos++; w.carga = N; peso += N; w.media += (N - w.media) * DT * 12;
      // base tangente
      const a = this.yaw; let ax = Math.sin(a), ay = 0, az = -Math.cos(a); const dn = ax * n[0] + az * n[2]; ax -= dn * n[0]; ay = -dn * n[1]; az -= dn * n[2]; const q = 1 / Math.hypot(ax, ay, az); ax *= q; ay *= q; az *= q;
      const rx = -(ay * n[2] - az * n[1]) * -1, ry = -(az * n[0] - ax * n[2]) * -1, rz = -(ax * n[1] - ay * n[0]) * -1; // direita = frente x normal
      const vl = this.vx * rx + this.vy * ry + this.vz * rz - this.wy * MEIO, vf = this.vx * ax + this.vy * ay + this.vz * az;
      const [ter] = this.piso(px, pz, pr), tab = pr.s < 4.7; let mu = tab ? ATRITO_TABUA : ATRITO_MATO + (ATRITO - ATRITO_MATO) * ter, rol = tab ? .012 : .05 - .03 * ter; if (this.chuva) { const agua = this.pocas && !tab ? pocaEm(this.pocas, pr.s, pr.l) : 0; this.agua = Math.max(this.agua, agua); mu *= tab ? TABUA_MOLHADA : LAMA * (1 - (1 - POCA) * agua); if (!tab) rol += .012 + .055 * agua; }
      // o pneu cravado não perde tudo a cada pedrinha: a aderência usa parte da carga média
      const lim = mu * Math.max(N, Math.min(M * G * .45, w.media * .65));
      let Fl = Math.max(-lim, Math.min(lim, -RIGIDEZ_LATERAL * agarra * vl)), Ff = -Math.sign(vf) * Math.min(Math.abs(vf) * 900, rol * N);
      if (k === -1 && c.pedal > 0) Ff += c.pedal * entre((.75 - Math.abs(this.lean)) / .2, 0, 1) /* deitado o pedal bate no chão */ * (1 - w.bloqueio) * (1 + .22 * Math.cos(this.fase * 2)) * Math.min(FORCA_PEDAL, POTENCIA / Math.max(1, vf)) * Math.max(0, Math.min(1, (15 - vf) / 3));
      // Freio: a força do manete contra o que sobra de aderência depois da curva. Dosado, o piloto alivia antes de travar. No manete solto a roda trava, e só volta a girar quando a pressão cai.
      const livre = Math.sqrt(Math.max(0, lim * lim - Fl * Fl)); /* manete progressivo: o começo do curso pega pouco */ let fb = w.pressao ** 1.5 * (k === 1 ? FREIO_DIANTEIRO : FREIO_TRASEIRO); if (!w.bruto) { /* deitado o piloto alivia; na frente, mais ainda se a traseira ficou leve, senão ela escapa */ const deita = Math.min(1, Math.abs(this.tomba) / .35); fb *= 1 - .38 * deita; if (k === 1) fb *= 1 - deita * (1 - entre((tr.media / (M * G) - .1) / .2, .2, 1)); fb = Math.min(fb, .8 * Math.max(.3 * lim, livre)); }
      // RL: com a traseira no alto o piloto alivia o manete para segurar o ponto de equilíbrio
      if (k === 1 && w.bruto) { fb *= 1 - .42 * Math.min(1, Math.abs(this.tomba) / .3); if (!tr.contato) fb *= 1 - suave(.3, .62, this.empina); }
      const trava = w.bruto && v > 1 && fb > livre * (w.bloqueio > .5 ? .8 : 1) ? 1 : 0; w.bloqueio += (trava - w.bloqueio) * Math.min(1, DT * (trava ? 14 : 16));
      Ff -= Math.sign(vf) * Math.min(fb, Math.abs(vf) * M * 60);
      // a curva tem prioridade: freio e pedal usam o que sobra, sem tirar a direção
      const sobra = Math.max(.3 * lim, Math.sqrt(Math.max(0, lim * lim - Fl * Fl))); Ff = Math.max(-sobra, Math.min(sobra, Ff)); const tot = Math.hypot(Fl, Ff); if (tot > lim) { Fl *= lim / tot; Ff *= lim / tot; }
      if (w.bloqueio > .001) { const q = Math.max(.01, Math.hypot(vl, vf)), D = Math.min(DESLIZA * mu * N, q * M * 60); Fl += (-D * vl / q - Fl) * w.bloqueio; Ff += (-D * vf / q - Ff) * w.bloqueio; }
      if (Math.abs(vl) > .7) this.derrapa = Math.max(this.derrapa, Math.min(1, Math.abs(vl) / 2)); this.derrapa = Math.max(this.derrapa, w.bloqueio * Math.min(1, v / 4)); longo += Ff;
      fx += N * n[0] + Fl * rx + Ff * ax; fy += N * n[1] + Fl * ry + Ff * ay; fz += N * n[2] + Fl * rz + Ff * az;
      if (lp) inclina += this.parede(px, pz, cy, sy) / 2;
      // braço da mola: normal da rampa projetada no plano da bike
      const nf = n[0] * sy - n[2] * cy; if (k === 1) rampa = Math.atan2(-nf, n[1]); tp += N * (n[1] * cp - nf * sp) * MEIO * k;
      w.giro += vf * (1 - w.bloqueio) * DT / RAIO;
    }
    // piloto: no chão acompanha as rodas, no ar alinha devagar a bike à trajetória
    if (contatos) {
      // Freando, a carga vai para a frente e a traseira fica leve; o piloto compensa levando o corpo para trás, mais ainda na descida.
      const alvoP = Math.atan2(fr.chao - tr.chao, ENTRE * Math.max(.4, cp)); this.corpo += (entre(.03 + .13 * (fr.bruto && !tr.bruto && Math.abs(this.tomba) < .3 ? -.4 * fr.pressao : this.freando) - .11 * c.pedal + .3 * Math.max(0, -alvoP - .08), -.1, .24) - this.corpo) * Math.min(1, DT * 6);
      tp += longo * ALTURA + peso * this.corpo - this.wp * 150; this.empina = tr.contato || !fr.contato ? 0 : Math.max(0, alvoP - this.pitch); if (contatos === 1) tp += (alvoP - this.pitch) * 520 * (fr.contato && fr.pressao > .3 ? .35 : 1); if (!tr.contato && fr.bruto && fr.pressao > .5 && this.pitch - rampa < -.8) this.queda = 'tombo';
    }
    else { const traj = Math.atan2(this.vy, Math.max(v, 1)); tp += (Math.max(-.6, Math.min(.5, traj)) - this.pitch) * 75 - this.wp * 34; }
    // O piloto cuida do rumo: a direção pede um giro e o corpo realinha a bike quando ela sai de lado. Freio e pedrinha não torcem a bike.
    const solta = tr.contato ? tr.bloqueio * Math.min(1, v / 4) : 0, alinhar = Math.sign(beta) * Math.max(0, Math.abs(beta) - .03) * (contatos ? 5 * (1 - .85 * solta) : 2.5);
    // Roda de trás travada: a traseira abre para fora e a bike aponta para dentro; reto, só rebola um pouco. Roda da frente travada: o guidão perde efeito.
    const giro = contatos ? frente * Math.tan(esterco) / ENTRE * (1 - .85 * fr.bloqueio) + solta * (Math.tan(this.tomba) * 1.6 * Math.max(0, 1 - Math.abs(beta) / .6) + .14 * Math.sin(this.proj.s * 2.3)) /* no RL a tecla joga a traseira para o lado */ + c.direcao * 1.5 * suave(.12, .4, this.empina) : c.direcao * .3;
    // Curva com apoio: a parede escora. A bike encaixa nela e faz a curva junto; rápido ela sobe, devagar ela desce, e a tecla escolhe a altura da linha em vez de virar solta.
    // Isto só decide para onde a bike aponta: quem faz a curva é a força da parede e do pneu, com o limite de sempre. Fora dos apoios nada muda.
    const banco = contatos && lp && Math.sign(inclina) === -lp ? Math.max(-1, Math.min(1, inclina)) : 0; this.apoiado += (banco - this.apoiado) * Math.min(1, DT * (Math.abs(banco) < Math.abs(this.apoiado) ? 2.5 : 10));
    const embala = contatos ? this.escora(this.curva(this.proj), v, c.direcao, giro) * (1 - .6 * solta) * (1 - .7 * fr.bloqueio) * (1 - .8 * suave(.08, .3, Math.abs(beta))) /* pneu já escorregando não vira mais por força da parede */ : 0;
    this.wy += (giro + embala + alinhar - this.wy) * Math.min(1, DT * (contatos ? 18 : 2.2)); this.along += (longo / M - this.along) * Math.min(1, DT * 10);
    this.vx += fx / M * DT; this.vy += fy / M * DT; this.vz += fz / M * DT;
    this.wp += tp / INERCIA * DT;
    this.x += this.vx * DT; this.y += this.vy * DT; this.z += this.vz * DT; this.yaw += this.wy * DT; this.pitch += this.wp * DT;
    // quase parado o piloto põe o pé no chão e gira a bike
    if (contatos && v < 1.5) this.yaw += c.direcao * 1.3 * (1 - v / 1.5) * DT;
    this.proj = projetar(this.x, this.z, this.proj.s)!;
    this.lean = entre(Math.atan(Math.tan(this.tomba) + v * embala / G), -1, 1); this.voa(c, contatos, v);
    // roda da frente travada com a bike inclinada: dá um instante para soltar, depois é chão
    this.escapa = fr.contato && fr.bloqueio > .6 && Math.abs(this.tomba) > .3 && v > 2.5 ? this.escapa + DT : Math.max(0, this.escapa - DT * 2); if (this.escapa > .45) this.queda = 'frente';
    if (!contatos) { if (!this.noAr) { this.x0 = this.x; this.z0 = this.z; this.s0 = this.proj.s; } this.noAr += DT; }
    else {
      if (this.noAr > .12) { this.ultimoVoo = this.noAr; this.voos.push({ s: this.s0, t: this.noAr, dist: Math.hypot(this.x - this.x0, this.z - this.z0) }); this.impacto = pico; if (pico > 8.4) this.queda = 'aterrissagem'; }
      this.noAr = 0;
      if (Math.abs(this.pitch) > 1.3) this.queda = 'tombo';
      if (contatos === 2 && Math.abs(this.proj.l) < this.t.larg(this.proj.s) / 2 && this.proj.s > this.seguroS + 6 && this.derrapa < .3 && this.plano(this.proj.s)) this.seguroS = this.proj.s;
    }
    if (v > .8) for (const q of this.t.troncosPerto(this.x, this.z)) { const dx = this.x - q.x, dz = this.z - q.z, d = Math.hypot(dx, dz), R = q.r + .24; if (d < R) { const nx = dx / d, nz = dz / d, vn = this.vx * nx + this.vz * nz; if (vn < -3.2) this.queda = 'tronco'; if (vn < 0) { this.vx -= vn * nx * 1.2; this.vz -= vn * nz * 1.2; } this.x = q.x + nx * R; this.z = q.z + nz * R; } }
    if (this.proj.d > 13 && this.proj.s < S1 - 3) this.queda = 'fora';
  }
  /** Depois do tombo a bike deita e escorrega até parar. Na árvore ela para na hora. */
  private escorrega() {
    const v = Math.hypot(this.vx, this.vz), f = this.queda === 'tronco' || this.queda === 'fora' || v < .1 ? 0 : Math.max(0, 1 - 6.5 * DT / v); this.vx *= f; this.vz *= f; this.wy *= .985; this.derrapa = Math.min(1, v / 3) * f; this.pedalando = this.freando = this.apoiado = this.whip = this.along = 0;
    this.x += this.vx * DT; this.z += this.vz * DT; this.yaw += this.wy * DT; const p = projetar(this.x, this.z, this.proj.s); if (!p || p.d > 12 || this.t.troncosPerto(this.x, this.z).some(q => Math.hypot(this.x - q.x, this.z - q.z) < q.r + .3)) { this.x -= this.vx * DT; this.z -= this.vz * DT; this.vx = this.vz = 0; } else this.proj = p;
    const h = this.t.chao(this.x, this.z, this.proj) + CURSO - .04; this.vy = this.y > h + .01 ? this.vy - G * DT : 0; this.y = Math.max(h, this.y + this.vy * DT); this.wp = 0; this.pitch *= 1 - DT * 4;
    this.lean += ((Math.sign(this.lean) || 1) * 1.25 - this.lean) * Math.min(1, DT * 7);
  }
  /** O dedo leva um instante para apertar: um toque só tira um pouco de velocidade. */
  private aperta(w: Roda, manete: number, junto: number) {
    const alvo = Math.max(manete, junto); w.pressao += (alvo - w.pressao) * Math.min(1, DT * (alvo > w.pressao ? manete > junto ? 6 : 8 : 16)); w.bruto = manete > junto || (!junto && w.bruto && w.pressao > .02);
  }
  /** Quanto a parede muda o giro pedido pelo guidão, em rad/s. */
  private escora(lado: number, v: number, tecla: number, giro: number) {
    const p = this.proj, q = lado && this.t.pecas.find(q => q.o.tipo === 'apoio' && p.s > q.a && p.s < q.b && q.o.lado === lado); if (!q || q.o.tipo !== 'apoio') return 0;
    const w2 = this.t.larg(p.s) / 2, parede = Math.abs(this.apoiado), t = tecla * lado, ent = suave(q.a, q.a + 1, p.s) * (1 - suave(q.b - 1, q.b, p.s));
    // no pé da parede, com a tecla para dentro, a velocidade ainda empurra para fora: a bike acompanha a curva em vez de cortar por dentro
    const a = Math.max(suave(.08, .32, parede), t < 0 ? .85 * -t * ent * suave(-w2 * .8, -w2 * .1, p.l * lado) : 0) * suave(2, 4.5, v); if (!a) return 0;
    const ang = (x: number) => Math.atan2(Math.sin(x), Math.cos(x)), fora = Math.max(0, p.l * lado), k = Math.max(0, -lado * ang(ponto(p.s + 2.6).h - ponto(p.s - 1).h) / 3.6), raio = k / (1 + k * fora);
    // psi: quanto a bike aponta para fora da linha da curva. pede: inclinação que esta velocidade exige aqui.
    const psi = ang(this.yaw - ponto(p.s).h) * lado, pede = v * v * raio / G, u = (fora - w2 + .9) / q.o.larg;
    let alvo = entre((pede - parede - .2) * .22, -.09, .1) + (t > 0 ? .13 : .17) * t;
    // perto da borda o piloto segura a linha; rápido demais para a altura da parede, ela não segura
    alvo -= .3 * suave(.5, .95, u) * (1 - suave(1.7, 2.6, pede));
    const w = -lado * v * Math.cos(psi) * raio + lado * entre((alvo - psi) * 4.2, -2.6, 2.6), dentro = -lado * a * (w - giro);
    // A parede só empurra para dentro, e só com a força que a inclinação dela dá. Para fora ela não puxa: a tecla para dentro solta a bike, e a tecla para fora sobe e pode passar por cima.
    // No alto ela é mais em pé e escora mais.
    const forca = G * parede * 2 * (1 + .7 * suave(.45, .95, u)) * (1 + .6 * Math.max(0, -t)) / Math.max(v, 3) + .25 + 1.6 * suave(.1, .45, psi) * suave(.04, .2, parede) /* apontada contra a parede, ela vira a bike */;
    return -lado * entre(dentro * (1 - .45 * Math.max(0, t)), -.7 * (1 - Math.min(1, Math.max(0, -t) * 1.6)), forca);
  }
  /** Whip: só abre em voo longo, segue a tecla e volta sozinho antes de tocar o chão. */
  private voa(c: Comando, contatos: number, v: number) {
    let alvo = 0, r = 14; if (!contatos) { const h = Math.max(0, this.y - CURSO - this.t.chao(this.x, this.z, this.proj)), cai = (this.vy + Math.sqrt(this.vy * this.vy + 2 * G * h)) / G, voo = this.noAr + cai, grande = Math.max(0, Math.min(1, (voo - .4) / .25)) * Math.min(1, v / 6); r = cai < .26 ? 11 : 6.5; if (cai >= .26) alvo = c.direcao * .85 * grande; }
    this.whip += (alvo - this.whip) * Math.min(1, DT * r);
  }
  /** Inclinação lateral da terra sob a roda. Pedra encostada na curva não conta: a face dela não é parede de apoio. */
  private parede(x: number, z: number, cy: number, sy: number) { const e = .15, k = 1 / (2 * e); let gx = (this.t.malha(x + e, z) - this.t.malha(x - e, z)) * k, gz = (this.t.malha(x, z + e) - this.t.malha(x, z - e)) * k; const m = Math.hypot(gx, gz); if (m > 1.3) { gx *= 1.3 / m; gz *= 1.3 / m; } return -(gx * cy + gz * sy); }
  /** Lado da parede da curva em que a bike está, mesmo rodando no chão plano dela. */
  private curva(p: Proj): number { for (const q of this.t.pecas) if (q.o.tipo === 'apoio' && p.s > q.a && p.s < q.b) return q.o.lado; return 0; }
  private ladoApoio(p: Proj): number { for (const q of this.t.pecas) if (q.o.tipo === 'apoio' && p.s > q.a && p.s < q.b && p.l * q.o.lado > 0) return q.o.lado; return 0; }
  /** Ponto de volta nunca fica em cima de salto, dentro de vão ou colado na rampa. Antes de duplo sobra embalo para passar o vão. */
  plano(s: number) { return !this.t.pecas.some(q => (q.o.tipo === 'duplo' || q.o.tipo === 'mesa' || q.o.tipo === 'degrau' || (q.o.tipo === 'rolo' && q.o.h > .5)) && s > q.a - (q.o.tipo === 'duplo' ? 16 : 2.5) && s < q.b + .5); }
  /** O pneu tem tamanho: ele pisa em média, sem copiar cada pedrinha. */
  private piso3(x: number, z: number, p: Proj) { const e = .13, dx = Math.sin(this.yaw) * e, dz = -Math.cos(this.yaw) * e; return this.t.chao(x, z, p) * .5 + (this.t.chao(x + dx, z + dz, p) + this.t.chao(x - dx, z - dz, p)) * .25; }
  private piso(x: number, z: number, p: Proj): [number] { void x; void z; const w = this.t.larg(p.s) / 2, a = Math.abs(p.l); return [a < w + .3 ? 1 : a > w + 1.2 ? Math.abs(this.ladoApoio(p)) : Math.max(Math.abs(this.ladoApoio(p)), 1 - (a - w - .3) / .9)]; }
}

/** Freio assistido: olha a curvatura à frente e segura a velocidade. Não esterça. */
export function freioAssistido(b: Bike, folga = .85): number {
  const v = b.vel; if (v < 4) return 0; let need = 0;
  for (let d = 2; d < 5 + v * 2.2; d += 1.5) { const a = ponto(b.proj.s + d - 2.5), c = ponto(b.proj.s + d + 2.5), k = Math.abs(c.h - a.h) / 5, lim = Math.sqrt(LATERAL * (1 - .2 * b.chuva) * folga / Math.max(k, .012)); if (v > lim) need = Math.max(need, (v * v - lim * lim) / (2 * Math.max(1.2, d)) / 4.6); }
  return Math.min(1, need) ** .67; // desfaz a progressão do manete
}
