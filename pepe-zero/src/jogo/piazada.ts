import type * as THREE from 'three';
import { Bike, DT } from '../fisica/bike';
import type { Terreno } from '../pista/terreno';
import { sDeT } from '../pista/eixo';
import type { Acervo } from '../cena/acervo';
import { Bike3D } from '../cena/bike3d';
import { BIKES, type Modelo } from '../cena/pintura';
import { Computador, ESTILOS, type Estilo } from './computador';
import { Fita, Gravador, type Quadro } from './fita';
import { Volta } from './volta';
/** Um jeito para cada um: linha, coragem e gosto por whip. */
const JEITO: Record<Modelo, Estilo> = {
  stinky: { ...ESTILOS.pro, nome: 'Daniel', reacao: 22, coragem: .9, linha: .05, estilo: .9 },
  slash: { ...ESTILOS.pro, nome: 'Vini', reacao: 19, coragem: .93, linha: .3, estilo: .5 },
  'stumpjumper-st': { ...ESTILOS.pro, nome: 'Eduardo', reacao: 24, zona: .3, coragem: .8, linha: -.3, estilo: 0 },
  'stumpjumper-2011': { ...ESTILOS.pro, nome: 'Romeu', reacao: 28, zona: .36, coragem: .87, linha: .1, estilo: 1 },
};
const ROUPA: Record<Modelo, { camisa: number; roupa: object }> = {
  stinky: { camisa: 0x303339, roupa: {} }, slash: { camisa: 0x8d1512, roupa: { manga: 0x191a1d, faixa: 0xe9e6de, casco: 0xe6e4df, casco2: 0xb3201a, detalhe: 0x17181c, lente: 0x222831, calca: 0x1b1c20 } },
  'stumpjumper-st': { camisa: 0x1d4f5a, roupa: { manga: 0x1d4f5a, faixa: 0xd9d4c6, casco: 0x2c3a3e, casco2: 0x4fa3a8, detalhe: 0xe5c14a, lente: 0x4a3a1a, calca: 0x3a3c40 } }, 'stumpjumper-2011': { camisa: 0xc9c4b6, roupa: { manga: 0xc9c4b6, faixa: 0x17181c, casco: 0x9c1a18, casco2: 0x17181c, detalhe: 0xe9e6de, lente: 0x1c1f26, calca: 0x24262b } },
};
/** Lugar de cada um no gate, à frente do jogador, e a espera para sair. */
const GRADE = [[.6, 0, 0], [-1.2, -.75, .12], [-1.2, .75, .3]] as const;
/** Quantos metros à frente do jogador cada um costuma andar. */
const LUGAR = [7, -5, 1.5];
interface Amigo { nome: string; b: Bike; c: Computador; m: Bike3D; g: Gravador; v: Volta; sai: number; caiu: number; preso: number; linha: number; coragem: number; fim: number; fita?: Fita; acaba: number }
export class Piazada {
  gente: Amigo[] = []; ativa = false; private t = 0;
  constructor(private terreno: Terreno, private acervo: Acervo, private corpo: Acervo, private cena: THREE.Object3D, private pocas: Float32Array) {}
  async preparar(minha: string) {
    const ids = BIKES.filter(b => b.id !== minha).slice(0, 3); await Promise.all(ids.map(b => this.acervo.trazer(b.id)));
    ids.forEach((d, i) => { let a = this.gente[i]; if (!a) { const m = new Bike3D(this.acervo, this.corpo, true); m.verDeFora(true); m.vitrine(false); m.raiz.visible = false; this.cena.add(m.raiz); a = this.gente[i] = { nome: '', b: new Bike(this.terreno), c: new Computador(ESTILOS.pro), m, g: new Gravador(), v: new Volta(), sai: 0, caiu: 0, preso: 0, linha: 0, coragem: 0, fim: 0, acaba: 0 }; a.b.pocas = this.pocas; } const e = { ...JEITO[d.id] }; a.nome = e.nome; a.c = new Computador(e, 3 + i * 5); a.linha = e.linha; a.coragem = e.coragem; a.m.pintar({ ...d.pintura, ...ROUPA[d.id] }); });
  }
  esconder() { this.ativa = false; for (const a of this.gente) a.m.raiz.visible = false; }
  largar(chuva: number) { this.ativa = this.gente.length > 0; this.t = 0; this.gente.forEach((a, i) => { const [s, l, d] = GRADE[i]; a.b.chuva = chuva; a.b.por(s, 0, l); a.sai = d; a.caiu = a.preso = a.fim = 0; a.v.limpar(); a.g.comecar(); a.fita = undefined; a.m.soltar(false); a.m.raiz.visible = true; }); }
  /** Um passo da física de cada um. eu é a bike do jogador; crono anda só depois da largada. */
  passo(eu: Bike, saiu: boolean, crono: number) {
    if (!this.ativa) return; if (saiu) this.t += DT;
    for (const a of this.gente) {
      const b = a.b, gap = b.proj.s - eu.proj.s, e = a.c.e; if (a.caiu > 0) { if ((a.caiu -= DT) <= 0) { b.por(a.v.ponto(b), 5); a.m.soltar(false); } else b.passo({ pedal: 0, direcao: 0, freio: 0 }); if (saiu && !a.fim) a.g.anotar(crono, b); continue; }
      // cada um gosta de um lugar na fila e espera a turma ali; no fim da pista ninguém espera mais e é cada um por si
      const sobra = gap - LUGAR[this.gente.indexOf(a)], solto = eu.proj.s > sDeT(108); e.coragem = a.coragem * (solto ? 1 : sobra > 5 ? .85 : sobra < -14 ? 1.05 : 1); e.teto = solto || sobra < 3 ? 99 : sobra > 16 ? Math.max(4.5, eu.vel * .8) : Math.max(6, eu.vel + .3);
      // sem encostar: quem está atrás escolhe o lado livre e alivia se não couber
      let l = a.linha, freio = 0; for (const o of [eu, ...this.gente.filter(q => q !== a).map(q => q.b)]) { const d = o.proj.s - b.proj.s; if (d > -.6 && d < 4.5 && Math.abs(o.proj.l - b.proj.l) < 1 && !o.noAr) { l = o.proj.l > 0 ? o.proj.l - 1.05 : o.proj.l + 1.05; if (d < 2.6 && d > .3 && Math.abs(o.proj.l - b.proj.l) < .7 && b.vel > o.vel - .3) freio = .55; } }
      const m = this.terreno.larg(b.proj.s) / 2 - .35; e.linha += (Math.max(-m, Math.min(m, l)) - e.linha) * DT * 2.2;
      const c = a.c.comando(b); if (this.t <= a.sai) { c.pedal = 0; c.freio = 1; c.direcao = 0; } if (freio) { c.freio = Math.max(c.freio, freio); c.pedal = 0; } if (a.fim) { c.pedal = 0; c.freio = .7; }
      if (saiu || b.vel > .05 || this.t > 0) b.passo(c); if (saiu && !a.fim) a.g.anotar(crono, b);
      a.preso = b.vel < .5 && this.t > a.sai + 1 && !a.fim ? a.preso + DT : 0; if (a.preso > 1.4) { a.preso = 0; b.por(a.v.ponto(b), 5); } if (b.queda) a.caiu = 1.8; if (!a.fim && b.proj.s > sDeT(121.2)) a.fim = crono;
    }
  }
  /** Quem encosta na câmera some por um instante, para não tapar a vista. */
  livra(c: THREE.Vector3) { if (this.ativa) for (const a of this.gente) { const r = a.m.raiz; if (r.visible && Math.hypot(r.position.x - c.x, r.position.z - c.z) < .95) r.visible = false; } }
  /** Colocação do jogador, a partir de 1. */
  lugar(eu: Bike) { return 1 + this.gente.filter(a => a.fim || a.b.proj.s > eu.proj.s).length; }
  desenhar(dt: number, posar: (m: Bike3D, q: Quadro) => void, chuva: number) { if (this.ativa) for (const a of this.gente) this.um(a, a.b, dt, posar, chuva); }
  private um(a: Amigo, q: Quadro, dt: number, posar: (m: Bike3D, q: Quadro) => void, chuva: number) { a.m.raiz.visible = true; a.m.sujar(q.proj.s, chuva); a.m.soltar(!!q.queda, this.terreno); posar(a.m, q); a.m.atualizar(q, dt, q.guidao * 1.25); }
  /** Fecha as fitas da turma para o replay da descida que acabou. */
  fechar(total: number) { for (const a of this.gente) { const d = a.g.fechar(total); a.fita = d ? new Fita(d) : undefined; a.acaba = d ? a.fita!.dura : 0; } }
  replay(t: number, dt: number, posar: (m: Bike3D, q: Quadro) => void, chuva: number) { for (const a of this.gente) if (a.fita && t <= a.acaba) this.um(a, a.fita.em(t), dt, posar, chuva); else a.m.raiz.visible = false; }
}
