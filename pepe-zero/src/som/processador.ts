import { Motor, type EstadoSom, type Evento } from './motor';
declare const sampleRate: number; declare const registerProcessor: (n: string, c: unknown) => void;
declare class AudioWorkletProcessor { port: MessagePort; }
registerProcessor('pepe', class extends AudioWorkletProcessor {
  private m = new Motor(sampleRate, (Math.random() * 1e9) | 0);
  constructor() { super(); this.port.onmessage = (e: MessageEvent<{ estado?: Partial<EstadoSom>; evento?: Evento }>) => { if (e.data.estado) this.m.estado(e.data.estado); if (e.data.evento) this.m.evento(e.data.evento); }; }
  process(_: unknown, s: Float32Array[][]) { const [l, r] = s[0]; this.m.gerar(l, r ?? new Float32Array(l.length)); return true; }
});
