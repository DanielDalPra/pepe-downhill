import * as THREE from 'three';
import motorUrl from '../som/processador.ts?worker&url';
import { CALADO, Motor, type EstadoSom, type Evento } from '../som/motor';
import type { Quadro } from './fita';
import { suave, type Terreno } from '../pista/terreno';
import { em, tDeS } from '../pista/eixo';
import { mata } from '../pista/dados';
import type { Modelo } from '../cena/pintura';
/** Dentes da catraca de cada cubo: a velha estala grosso, a de carbono chia fino. */
const DENTES: Record<Modelo, number> = { stinky: 24, slash: 54, 'stumpjumper-st': 36, 'stumpjumper-2011': 28 };
/** Trechos com pedra no chão, em segundos do vídeo (os mesmos do terreno). */
const PEDRAS = [[55.4, 59.6], [61.2, 62.6], [64.7, 66.1], [76.7, 79.6]];
export interface Escuta { fora: boolean; cam: THREE.Camera; ritmo?: number; modelo: Modelo; chuva?: number; /** Água debaixo das rodas. */ agua?: number }

/** Lê o movimento da bike (ao vivo ou da fita) e manda para o motor de som, que roda fora da tela em uma thread de áudio. */
export class Som {
  private c?: AudioContext; private porta?: (m: { estado?: Partial<EstadoSom>; evento?: Evento }) => void; private _mudo = false; private ar = 0; private cF = 0; private cT = 0; private tF = 0; private tT = 0; private x = 0; private z = 0; private perto = new Map<object, number>(); private v = new THREE.Vector3(); private ultimo: Partial<EstadoSom> = {}; private naFila: Evento[] = []; private galho = 0; private molhou = 0;
  constructor(private t: Terreno) {}
  get mudo() { return this._mudo; } set mudo(v: boolean) { this._mudo = v; this.manda({}); }
  iniciar() {
    if (this.c) { if (this.c.state !== 'running') void this.c.resume(); return; }
    try { const c = this.c = new AudioContext({ latencyHint: 'interactive' }), pronto = (p: typeof this.porta) => { this.porta = p; p!({ estado: { ...CALADO, ...this.ultimo } }); for (const e of this.naFila.splice(0)) p!({ evento: e }); };
      const reserva = () => { const m = new Motor(c.sampleRate), n = c.createScriptProcessor(1024, 0, 2); n.onaudioprocess = e => m.gerar(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1)); n.connect(c.destination); pronto(q => { if (q.estado) m.estado(q.estado); if (q.evento) m.evento(q.evento); }); };
      if (c.audioWorklet) c.audioWorklet.addModule(motorUrl).then(() => { const n = new AudioWorkletNode(c, 'pepe', { numberOfInputs: 0, outputChannelCount: [2] }); n.connect(c.destination); pronto(q => n.port.postMessage(q)); }).catch(reserva); else reserva();
    } catch { /* sem áudio, segue o jogo */ }
  }
  get ligado() { return !!this.porta; }
  private manda(e: Partial<EstadoSom>) { Object.assign(this.ultimo, e); const s = { ...this.ultimo }; if (this._mudo) s.volume = s.musica = s.ambiente = 0; this.porta?.({ estado: s }); }
  evento(e: Evento) { if (this._mudo) return; if (this.porta) this.porta({ evento: e }); else if (this.c && this.naFila.length < 4) this.naFila.push(e); }
  silenciar() { this.manda({ ...CALADO, musica: this.ultimo.musica ?? 0 }); this.ar = 0; }
  /** Menu: só o riff e o vento longe. */
  musica(v: number) { this.manda({ ...CALADO, musica: v }); }
  /** Um quadro de movimento. passo é o tempo de prova que correu; com zero (pausa do replay) fica só o ambiente. */
  quadro(b: Quadro, passo: number, o: Escuta) {
    if (!this.c) return; const T = tDeS(b.proj.s), l = Math.abs(b.proj.l), w = this.t.larg(b.proj.s) / 2, noMadeira = this.t.tabuados.some(t => b.proj.s >= t.s0 - .4 && b.proj.s <= t.s1 + .4 && b.proj.l >= t.l0 && b.proj.l <= t.l1), chuva = o.chuva ?? 0, m = em(mata, T), ritmo = o.ritmo ?? 1;
    const pulou = Math.hypot(b.x - this.x, b.z - this.z) > 3; this.x = b.x; this.z = b.z; if (pulou) { this.ar = b.noAr; this.cF = b.frente.comp; this.cT = b.tras.comp; this.perto.clear(); }
    if (passo > 0) { const k = 1 - Math.exp(-passo / .014); this.tF += ((b.frente.comp - this.cF) / passo - this.tF) * k; this.tT += ((b.tras.comp - this.cT) / passo - this.tT) * k; this.cF = b.frente.comp; this.cT = b.tras.comp;
      if (this.ar > .15 && !b.noAr) this.evento({ tipo: 'pouso', forca: Math.min(1.15, .22 + b.impacto * .13) }); if (!this.ar && b.noAr && b.vy > .8) this.evento({ tipo: 'salto', forca: Math.min(1, .3 + b.vy * .16) }); this.ar = b.noAr; const ag = b.noAr ? 0 : o.agua ?? 0; if (ag > .35 && this.molhou <= .35 && b.vel > 2) this.evento({ tipo: 'agua', forca: Math.min(1, .25 + b.vel * .08) }); this.molhou = ag;
      // troncos que passam rente à cabeça e galho que raspa
      if (!o.fora && b.vel > 4) for (const q of this.t.troncosPerto(b.x, b.z)) { const dx = q.x - b.x, dz = q.z - b.z, fr = dx * Math.sin(b.yaw) - dz * Math.cos(b.yaw), la = dx * Math.cos(b.yaw) + dz * Math.sin(b.yaw), an = this.perto.get(q) ?? fr; this.perto.set(q, fr); if (an > 1 && fr <= 1 && Math.abs(la) < 2.6) this.evento({ tipo: 'passa', forca: Math.min(1, b.vel / 11) * (1.25 - Math.abs(la) * .36), lado: Math.sign(la) * .8 }); }
      if (this.perto.size > 200) this.perto.clear(); this.galho -= passo; if (l > w + .35 && b.vel > 3 && this.galho < 0 && m > .3) { this.galho = .16 + Math.random() * .5; this.evento({ tipo: 'galho', forca: .3 + Math.random() * .5, lado: Math.sign(b.proj.l) * .7 }); } }
    const vivo = passo > 0 ? 1 : 0; let dist = 0, lado = 0; if (o.fora) { this.v.set(b.x, b.y, b.z); dist = this.v.distanceTo(o.cam.position); this.v.applyMatrix4(o.cam.matrixWorldInverse); lado = Math.max(-1, Math.min(1, this.v.x / Math.max(1, Math.hypot(this.v.x, this.v.z)))); }
    this.manda({ vel: b.vel * vivo, frente: +b.frente.contato * vivo, tras: +b.tras.contato * vivo, taxaF: this.tF * vivo, taxaT: this.tT * vivo, fundo: +(Math.max(b.frente.comp, b.tras.comp) > .19), derrapa: b.derrapa * vivo, trava: Math.max(0, b.tras.bloqueio), freioF: b.frente.pressao, freioT: b.tras.pressao, pedal: b.pedalando > 0 ? 1 : 0, ar: b.noAr ? 1 : 0, lean: b.lean, madeira: +noMadeira, mato: noMadeira ? 0 : suave(w - .1, w + .5, l), pedra: PEDRAS.some(([a, c]) => T > a && T < c) ? 1 : 0, lama: chuva * (1 - +noMadeira), mata: m, chuva, fora: +o.fora, dist, lado, dentes: DENTES[o.modelo], ritmo, volume: 1, ambiente: 1, musica: 0 });
  }
}
