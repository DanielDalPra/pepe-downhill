/** Modelo e cores da bike. O jeito de pilotar é o mesmo em todas. */
export type Modelo = 'stinky' | 'slash' | 'stumpjumper-st' | 'stumpjumper-2011';
export interface Pintura { nome: string; modelo: Modelo; quadro: number; garfo: number; camisa: number; /** Segunda cor do quadro. */ segunda?: number; /** Hastes do garfo. */ haste?: number; /** Adesivos do aro. */ aro?: number; roupa?: Roupa }
export interface Roupa { manga?: number; faixa?: number; casco?: number; casco2?: number; detalhe?: number; lente?: number; calca?: number; tenis?: number; mochila?: boolean }
/** As bikes da turma, pelas fotos e pela descrição do Daniel. Sem logotipos das marcas. */
export const BIKES: { id: Modelo; de: string; pintura: Pintura }[] = [
  { id: 'stinky', de: 'Daniel', pintura: { nome: 'Kona Stinky 2005', modelo: 'stinky', quadro: 0xc3c7ca, garfo: 0xe8501a, camisa: 0x303339 } },
  { id: 'slash', de: 'Vini', pintura: { nome: 'Trek Slash 9.9', modelo: 'slash', quadro: 0xd4140f, garfo: 0x17181a, camisa: 0x303339 } },
  { id: 'stumpjumper-st', de: 'Eduardo', pintura: { nome: 'Stumpjumper ST 2020', modelo: 'stumpjumper-st', quadro: 0x1f6673, garfo: 0x17181a, camisa: 0x303339, haste: 0x2a2b2e } },
  { id: 'stumpjumper-2011', de: 'Romeu', pintura: { nome: 'Stumpjumper 2011', modelo: 'stumpjumper-2011', quadro: 0xb8121a, garfo: 0x17181a, camisa: 0x303339, aro: 0xc8202a } },
];
