import { Fita } from './fita';
import type { Pintura } from '../cena/pintura';

/** Muda quando a física muda: tempos de regras diferentes não se comparam. */
export const VERSAO = 'v6';
export type Modo = 'livre' | 'assistido' | 'livre-chuva' | 'assistido-chuva';
export interface Run { id: string; versao: string; modo: Modo; nome: string; total: number; parciais: number[]; quedas: number; data: number; bike: Pintura; fita: Float32Array | null }
export const LUGARES = 10;

/** As dez melhores descidas de cada modo (pista seca e pista molhada não se misturam), com a fita de cada uma. Ficam no navegador (IndexedDB); sem ele, só até fechar a página. */
export class Placar {
  private runs: Run[] = []; private db: IDBDatabase | null = null; /** As runs só vivem na memória. */ passageiro = false;
  async abrir() {
    try {
      this.db = await new Promise<IDBDatabase>((ok, erro) => { const p = indexedDB.open('pepe-zero', 1); p.onupgradeneeded = () => { p.result.createObjectStore('runs', { keyPath: 'id' }); }; p.onsuccess = () => ok(p.result); p.onerror = p.onblocked = () => erro(p.error); });
      const L = await new Promise<Run[]>((ok, erro) => { const p = this.db!.transaction('runs').objectStore('runs').getAll(); p.onsuccess = () => ok(p.result as Run[]); p.onerror = () => erro(p.error); });
      this.runs = L.filter(r => r.versao === VERSAO && r.total > 0).map(r => ({ ...r, fita: Fita.serve(r.fita) ? r.fita : null }));
    } catch { this.passageiro = true; }
  }
  private gravar(f: (o: IDBObjectStore) => void) { if (!this.db) return; try { const t = this.db.transaction('runs', 'readwrite'); t.onerror = t.onabort = () => { this.passageiro = true; }; f(t.objectStore('runs')); } catch { this.passageiro = true; } }
  lista(modo: Modo) { return this.runs.filter(r => r.modo === modo).sort((a, b) => a.total - b.total || a.data - b.data); }
  achar(id: string) { return this.runs.find(r => r.id === id); }
  /** Lugar no placar, a partir de 1, ou 0 se ficou fora dos dez. */
  guardar(r: Run): number {
    this.runs.push(r); const L = this.lista(r.modo), lugar = L.indexOf(r) + 1, saem = L.slice(LUGARES); this.runs = this.runs.filter(x => !saem.includes(x));
    this.gravar(o => { if (lugar <= LUGARES) o.put(r); for (const x of saem) if (x !== r) o.delete(x.id); }); return lugar <= LUGARES ? lugar : 0;
  }
  renomear(r: Run, nome: string) { r.nome = nome; if (this.runs.includes(r)) this.gravar(o => o.put(r)); }
  /** A melhor run com fita de quem está jogando; se esse nome ainda não tem nenhuma, a melhor do placar. */
  fantasma(modo: Modo, nome: string) { const L = this.lista(modo).filter(r => r.fita); return L.find(r => r.nome === nome) ?? L[0]; }
}
