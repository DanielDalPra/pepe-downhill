import { BIKES, type Pintura } from '../cena/pintura';
import { Fita } from './fita';
import type { Run } from './placar';
/** O Cláudio: a volta mais rápida que a busca de ferramentas/treinar.ts achou, com a mesma bike, a mesma física e as mesmas teclas do jogador, sem sair da pista. Só vale para a versão da física em que foi feita. */
const PINTURA: Pintura = { ...BIKES[0].pintura, nome: 'Kona do Cláudio', quadro: 0xd97757, garfo: 0x17181a, camisa: 0xd97757 };
export const CLAUDIO: Run = { id: 'claudio', versao: 'v6', modo: 'livre', nome: 'Cláudio', total: 92.3583, parciais: [15.937, 34.742, 47.546, 60.317, 79.125], quedas: 0, data: 0, bike: PINTURA, fita: null };
let vindo: Promise<Run | null> | null = null;
/** Busca a fita uma vez só. Sem rede devolve null e pode tentar de novo. */
export const chamaClaudio = (pasta: string) => vindo ??= fetch(`${pasta}rival/claudio.bin`).then(async r => { const d = new Float32Array(await r.arrayBuffer()); if (!r.ok || !Fita.serve(d)) throw new Error('fita'); CLAUDIO.fita = d; return CLAUDIO; }).catch(() => { vindo = null; return null; });
