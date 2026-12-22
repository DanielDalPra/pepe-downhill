/**
 * Dados editáveis da pista. Nada aqui depende do render nem da física.
 * t  = segundo da run de João Hodecker (JASC 2025). É só a etiqueta que liga cada peça ao vídeo;
 *      a posição em metros vem do eixo medido (dados/eixo.json).
 * l  = metros à DIREITA do piloto (negativo = esquerda).
 * Alturas e larguras são estimativas visuais. Margens de erro em docs/RELATORIO.md.
 */
/** Correção medida comparando capturas com a run: as peças foram anotadas quando ainda estavam ~0,2 s à frente da câmera. */
export const ajusteT = .2;
export type Curva = [number, number][];

export const largura: Curva = [[9.4,3],[11,3],[13,2.2],[18,2.3],[20,2.8],[24,2.7],[26.3,2.4],[26.8,1.9],[27.4,2.2],[29,2.3],[30.5,1.7],[32,1.8],[34,2.3],[35.2,2.8],[36.5,1.5],[38.5,2.4],[39.5,1.9],[40.3,2.2],[42,2.6],[43.2,1.8],[44.2,1.9],[45,1.7],[46,1.9],[47.5,2.3],[49,2.3],[51.5,2.2],[53,1.7],[56,2.2],[59,1.8],[62,2.2],[65,1.9],[67.5,2.4],[69.5,2.1],[73,2.3],[74.6,1.8],[76.8,1.5],[79,1.5],[81,2],[83,2.5],[86,2.4],[89,2.3],[91,2.2],[93,2.1],[96,2.2],[98.5,2.4],[101,2.2],[103,2.5],[105.5,2.2],[108.7,2.9],[111,2.6],[113,2.8],[116,2.3],[119.5,1.8],[120.6,2.6],[122,4.5]];

/** Declive longitudinal (0,10 = desce 10%). Hipótese: o vídeo não dá a gravidade absoluta. */
export const declive: Curva = [[9.4,.06],[25,.06],[27,.07],[34,.08],[38,.10],[42,.08],[47,.08],[51,.12],[66,.13],[70,.10],[74,.12],[80,.14],[86,.12],[92,.14],[98,.12],[104,.12],[110,.13],[118,.13],[119.8,.12],[120.2,.32],[120.9,.30],[121.3,.03],[122,.02]];

/** Caimento lateral do terreno. Positivo = cai para a ESQUERDA do piloto. */
export const lateral: Curva = [[9.4,.02],[24,.04],[27,.10],[29,.2],[37,.2],[41,.1],[46,.08],[50,.02],[53,-.16],[60,-.2],[65,-.14],[67,.1],[68.5,.34],[70.5,.2],[73,0],[75,-.24],[83.5,-.26],[85.5,0],[87,.36],[90,.3],[92,0],[94,.3],[97.5,.3],[99,0],[100.5,-.3],[102.5,-.28],[103.7,0],[105,.3],[108,.28],[109.3,0],[110.5,-.28],[112.5,-.26],[113.5,0],[115,.26],[119,.22],[120.5,.05],[122,0]];

/** Cor/umidade do piso: 0 = terra vermelha seca, 1 = terra escura com folhas da mata. */
export const mata: Curva = [[9.4,0],[26,0],[27,.75],[29,.35],[33,.6],[37,.5],[40,.15],[41.5,.1],[43,.7],[48,.85],[66,1],[74,.95],[79,.55],[81.5,.45],[83,.1],[122,0]];

export type Obstaculo =
  | { tipo:'mesa'; nome:string; t:number; h:number; subida:number; topo:number; descida:number; larg:number; tapete?:'bege'|'cinza' }
  | { tipo:'rolo'; nome:string; t:number; h:number; comp:number; larg:number; tapete?:'bege'|'cinza' }
  | { tipo:'duplo'; nome:string; t:number; h:number; subida:number; vao:number; fundo:number; descida:number; hRec:number; larg:number; l?:number; tabuas?:boolean }
  | { tipo:'apoio'; nome:string; t0:number; t1:number; lado:1|-1; h:number; larg:number; lona?:boolean }
  | { tipo:'degrau'; nome:string; t:number; h:number }
  | { tipo:'monte'; nome:string; t:number; l:number; h:number; r:number };

/** Variantes que dependem da resposta de Daniel. Ver docs/RELATORIO.md. */
export interface Variantes { quartaMesa:boolean; duplo1Aberto:boolean }
export const variantesPadrao: Variantes = { quartaMesa:false, duplo1Aberto:false };

export function obstaculos(v: Variantes): Obstaculo[] {
  return [
    { tipo:'rolo', nome:'Lombada de terra depois do gate', t:11.2, h:.6, comp:5.5, larg:3.4 },
    { tipo:'mesa', nome:'Mesa 1', t:12.35, h:1.15, subida:3.4, topo:1.8, descida:4.2, larg:1.35, tapete:'bege' },
    { tipo:'mesa', nome:'Mesa 2', t:14.15, h:1.05, subida:3.1, topo:2, descida:4.2, larg:1.65, tapete:'bege' },
    { tipo:'mesa', nome:'Mesa 3', t:16.05, h:1.1, subida:3.1, topo:2, descida:4.4, larg:1.65, tapete:'bege' },
    v.quartaMesa
      ? { tipo:'mesa', nome:'Quarta rampa com tapete', t:17.9, h:1, subida:3.8, topo:2, descida:4.2, larg:1.8, tapete:'bege' }
      : { tipo:'rolo', nome:'Bump baixo (quarta peça com tapete)', t:17.95, h:.45, comp:7, larg:1.9, tapete:'bege' },
    { tipo:'rolo', nome:'Ondulação na sombra', t:19.45, h:.35, comp:7, larg:2.8 },
    { tipo:'rolo', nome:'Morro de terra sem tapete', t:22.9, h:.8, comp:6.4, larg:2.4 },
    { tipo:'rolo', nome:'Última ondulação do campo', t:24.7, h:.35, comp:6, larg:2.8 },
    { tipo:'apoio', nome:'Curva 1', t0:26.9, t1:28.1, lado:-1, h:1.2, larg:2 },
    { tipo:'duplo', nome:'Duplo 1', t:29.2, h:.75, subida:3.2, vao:4.4, fundo:.55, descida:4, hRec:.5, larg:1.7, tabuas:!v.duplo1Aberto },
    { tipo:'rolo', nome:'Bump leve A', t:31.3, h:.22, comp:5, larg:2.4 },
    { tipo:'rolo', nome:'Bump leve B', t:33.9, h:.3, comp:5, larg:2.6 },
    { tipo:'apoio', nome:'Apoio suave à direita', t0:34.3, t1:35.7, lado:-1, h:.55, larg:1.4 },
    { tipo:'rolo', nome:'Bump leve C', t:37.7, h:.25, comp:5, larg:2.4 },
    { tipo:'apoio', nome:'Apoio antes da mesa isolada', t0:38.2, t1:39.3, lado:-1, h:.6, larg:1.5 },
    { tipo:'mesa', nome:'Mesa isolada', t:41.2, h:1.1, subida:7, topo:2.6, descida:5.5, larg:3 },
    { tipo:'apoio', nome:'Curva 2', t0:43.1, t1:44.3, lado:1, h:.45, larg:1.6 },
    { tipo:'duplo', nome:'Duplo 2', t:46.0, h:.85, subida:3, vao:3.6, fundo:.35, descida:3.6, hRec:.75, larg:1.7, l:1 },
    { tipo:'apoio', nome:'Curva 3', t0:47.4, t1:49.2, lado:1, h:1.4, larg:2.2, lona:true },
    { tipo:'apoio', nome:'Slalom: apoio à esquerda', t0:51.2, t1:52.6, lado:-1, h:1, larg:1.8 },
    { tipo:'rolo', nome:'Lombo do slalom', t:54.9, h:.25, comp:4, larg:2.4 },
    { tipo:'degrau', nome:'Degrau do rock garden 1', t:56.5, h:.3 },
    { tipo:'degrau', nome:'Degrau de pedras', t:58.4, h:.25 },
    { tipo:'degrau', nome:'Raízes e laje', t:62.2, h:.4 },
    { tipo:'degrau', nome:'Laje antes da curva', t:65.7, h:.3 },
    { tipo:'apoio', nome:'Curva 4', t0:66.3, t1:69.2, lado:-1, h:1.5, larg:2.3, lona:true },
    { tipo:'apoio', nome:'Curva 5 (esquerda, na mata)', t0:71.9, t1:74.1, lado:1, h:1.5, larg:2.2, lona:true },
    { tipo:'degrau', nome:'Degrau de pedras do corredor', t:77.05, h:.35 },
    { tipo:'degrau', nome:'Degrau da pedra com musgo', t:79.05, h:.35 },
    { tipo:'rolo', nome:'Lombo da saída da mata', t:80.6, h:.2, comp:4, larg:2 },
    { tipo:'apoio', nome:'Apoio da saída da mata', t0:81.7, t1:82.8, lado:1, h:.7, larg:1.4, lona:true },
    { tipo:'apoio', nome:'Descampado 1 (direita)', t0:84.6, t1:86.8, lado:-1, h:1.6, larg:2.3, lona:true },
    { tipo:'apoio', nome:'Descampado 2 (esquerda)', t0:90.4, t1:91.7, lado:1, h:.45, larg:1.4 },
    { tipo:'apoio', nome:'Descampado 3 (direita)', t0:92, t1:93.8, lado:-1, h:1.3, larg:2, lona:true },
    { tipo:'apoio', nome:'Descampado 4 (esquerda)', t0:97.5, t1:99.3, lado:1, h:1.4, larg:2.2, lona:true },
    { tipo:'rolo', nome:'Crista da travessia', t:100.7, h:.35, comp:5, larg:2.6 },
    { tipo:'monte', nome:'Terra solta à esquerda', t:101.6, l:-2.7, h:.7, r:2 },
    { tipo:'apoio', nome:'Descampado 5 (direita)', t0:102.4, t1:104.2, lado:-1, h:1.6, larg:2.4, lona:true },
    { tipo:'mesa', nome:'Rampa com manta cinza e troncos', t:106.1, h:.55, subida:3.2, topo:.9, descida:3.4, larg:2.4, tapete:'cinza' },
    { tipo:'monte', nome:'Miolo da curva grande', t:108.4, l:-4.9, h:1.2, r:2.5 },
    { tipo:'apoio', nome:'Descampado 6 (esquerda, a maior)', t0:107.5, t1:109.9, lado:1, h:2, larg:2.8, lona:true },
    { tipo:'rolo', nome:'Crista antes da última curva', t:110.9, h:.3, comp:5, larg:2.6 },
    { tipo:'apoio', nome:'Descampado 7 (direita)', t0:112.2, t1:114.3, lado:-1, h:1.8, larg:2.6, lona:true },
  ];
}

export interface Marco { k:'tronco'|'touceira'|'pedra'|'laje'|'raiz'|'placa'|'poste'|'arbusto'|'toco'; t:number; l:number; r?:number; h?:number; incl?:number; cor?:'claro'|'escuro'|'vermelho'; musgo?:number; n?:number }
/** Marcos reconhecíveis, posicionados um a um a partir dos quadros. */
export const marcos: Marco[] = [
  // portal da mata: tronco com placa à esquerda, touceira à direita
  {k:'tronco',t:26.75,l:-1.55,r:.2,cor:'claro',incl:-.08},{k:'placa',t:26.75,l:-1.55},{k:'touceira',t:26.8,l:1.95,r:.17,cor:'claro',n:5},{k:'tronco',t:26.95,l:1.45,r:.19,cor:'claro',incl:-.12},{k:'tronco',t:26.65,l:-2.3,r:.08,incl:-.45,cor:'claro'},
  {k:'tronco',t:30.6,l:-5,r:.2,incl:-.2,cor:'escuro'},{k:'arbusto',t:30.4,l:-4.4,r:1.1},{k:'tronco',t:31.6,l:9,r:.3,cor:'claro'},
  {k:'tronco',t:33.75,l:3.3,r:.24,cor:'claro',incl:.05},{k:'tronco',t:33.95,l:2.2,r:.1,cor:'escuro',incl:.1},{k:'tronco',t:34.3,l:3.7,r:.14,cor:'escuro'},
  {k:'touceira',t:38.7,l:2.9,r:.16,cor:'escuro',n:4},{k:'tronco',t:38.1,l:4.6,r:.38,cor:'claro'},
  {k:'arbusto',t:41.25,l:3.4,r:.9},{k:'tronco',t:43.4,l:3,r:.34,cor:'claro',incl:.04},{k:'tronco',t:42.9,l:-3.6,r:.16,cor:'escuro'},
  {k:'pedra',t:43.0,l:-2.1,r:.4,h:.4,musgo:1},{k:'pedra',t:43.75,l:-1.75,r:.38,h:.42,musgo:1},
  // tronco em V antes do duplo 2
  {k:'tronco',t:45.15,l:1.95,r:.23,cor:'claro',incl:-.05},{k:'tronco',t:45.2,l:2.35,r:.25,cor:'claro',incl:.2},{k:'raiz',t:45.15,l:1.2,r:.05,h:1.6},
  {k:'tronco',t:47.35,l:2.9,r:.08,cor:'claro'},{k:'tronco',t:47.0,l:3.8,r:.14,cor:'claro'},{k:'tronco',t:46.3,l:-2.3,r:.06,cor:'escuro'},
  {k:'tronco',t:51.1,l:2.7,r:.1,cor:'claro',incl:.1},{k:'tronco',t:51.5,l:3.4,r:.13,cor:'escuro'},{k:'tronco',t:51.3,l:4.2,r:.14,cor:'escuro'},
  // rock garden 1
  {k:'tronco',t:56.35,l:2,r:.17,cor:'escuro',incl:.12},{k:'laje',t:56.45,l:.1,r:.55,h:.12},{k:'pedra',t:56.0,l:-1.1,r:.34,h:.3,musgo:.8},{k:'pedra',t:56.15,l:-.8,r:.26,h:.2,musgo:.3},{k:'pedra',t:55.5,l:-1.2,r:.42,h:.36,musgo:.9},
  {k:'pedra',t:56.7,l:-1.0,r:.3,h:.24,musgo:.4},{k:'pedra',t:56.8,l:-.75,r:.27,h:.2},{k:'pedra',t:56.75,l:-1.35,r:.34,h:.28,musgo:.6},{k:'pedra',t:56.85,l:1.15,r:.3,h:.25,musgo:.8},{k:'laje',t:57.12,l:-.05,r:.75,h:.11},{k:'laje',t:57.4,l:.45,r:.42,h:.1},{k:'pedra',t:57.3,l:-.9,r:.2,h:.14},{k:'laje',t:57.6,l:.75,r:.5,h:.14},{k:'pedra',t:57.85,l:.95,r:.26,h:.2},
  {k:'pedra',t:58.45,l:.7,r:.3,h:.2},{k:'pedra',t:58.5,l:.25,r:.22,h:.14},{k:'pedra',t:58.55,l:-.5,r:.24,h:.13},{k:'laje',t:58.85,l:-.35,r:.4,h:.12},
  {k:'tronco',t:58.95,l:1.75,r:.2,cor:'escuro',incl:.5},{k:'tronco',t:59.05,l:2.2,r:.14,cor:'escuro',incl:.65},{k:'tronco',t:59.95,l:1.9,r:.24,cor:'escuro'},{k:'pedra',t:59.35,l:-.95,r:.24,h:.18},
  {k:'raiz',t:62.0,l:-1,r:.08,h:1.9},{k:'raiz',t:62.15,l:-.7,r:.07,h:2.2},{k:'raiz',t:62.35,l:.1,r:.05,h:1.8},{k:'laje',t:62.25,l:.75,r:.55,h:.13},{k:'laje',t:62.65,l:-.55,r:.42,h:.12},{k:'pedra',t:62.1,l:1.35,r:.4,h:.45,musgo:.6},{k:'pedra',t:61.95,l:1.45,r:.35,h:.4,musgo:.5},
  {k:'tronco',t:63.6,l:1.75,r:.19,cor:'escuro'},{k:'tronco',t:64.55,l:1.6,r:.07,cor:'escuro'},{k:'pedra',t:64.85,l:-.75,r:.38,h:.26,musgo:1},{k:'pedra',t:64.75,l:1.3,r:.25,h:.25,musgo:.9},{k:'laje',t:65.7,l:-.1,r:.65,h:.13},{k:'pedra',t:65.95,l:1.05,r:.32,h:.22},{k:'pedra',t:66.75,l:1.7,r:.4,h:.34,musgo:.7},
  // curva 4 até o corredor
  {k:'tronco',t:70.05,l:-1.8,r:.13,cor:'escuro'},{k:'tronco',t:70.85,l:-1.75,r:.11,cor:'escuro',incl:-.06},{k:'tronco',t:71.4,l:-1.9,r:.13,cor:'escuro'},{k:'tronco',t:71.45,l:-2.3,r:.11,cor:'escuro'},{k:'tronco',t:71.7,l:1.75,r:.2,cor:'escuro'},{k:'tronco',t:72.5,l:3.9,r:.1,cor:'escuro'},
  {k:'pedra',t:72.4,l:-.75,r:.48,h:.2,musgo:1},
  {k:'pedra',t:74.5,l:1.05,r:.26,h:.24},{k:'pedra',t:74.55,l:.98,r:.24,h:.26},{k:'pedra',t:74.62,l:1.05,r:.26,h:.27},{k:'pedra',t:74.68,l:1.25,r:.22,h:.25},{k:'pedra',t:74.75,l:1.05,r:.24,h:.22},{k:'pedra',t:74.78,l:1.35,r:.3,h:.25},
  {k:'tronco',t:75.3,l:-1.55,r:.15,cor:'escuro',incl:-.12},{k:'tronco',t:75.5,l:-1.6,r:.14,cor:'escuro',incl:-.05},{k:'tronco',t:75.55,l:-1.95,r:.12,cor:'escuro'},{k:'tronco',t:75.55,l:1.65,r:.1,cor:'escuro'},{k:'pedra',t:75.6,l:1.25,r:.33,h:.36},{k:'pedra',t:75.5,l:1.35,r:.25,h:.28},
  {k:'tronco',t:76.5,l:-1.45,r:.2,cor:'escuro'},{k:'toco',t:76.45,l:-1.6,r:.4,h:.7},{k:'tronco',t:76.6,l:2.1,r:.06,cor:'escuro'},{k:'tronco',t:77.0,l:1.35,r:.27,cor:'vermelho'},{k:'tronco',t:77.35,l:-1.7,r:.12,cor:'escuro',incl:-.1},{k:'tronco',t:77.6,l:-1.7,r:.05,cor:'escuro'},
  // rock garden 2
  {k:'pedra',t:77.05,l:-.35,r:.27,h:.15},{k:'laje',t:77.1,l:.25,r:.42,h:.13},{k:'pedra',t:77.15,l:-.05,r:.22,h:.12},{k:'pedra',t:77.3,l:.75,r:.25,h:.16},{k:'laje',t:77.55,l:.3,r:.4,h:.1},{k:'pedra',t:77.7,l:-1.15,r:.45,h:.38},{k:'laje',t:77.8,l:.7,r:.5,h:.14},{k:'pedra',t:78.25,l:-1.4,r:.45,h:.4},{k:'pedra',t:78.3,l:1.25,r:.42,h:.36},
  {k:'pedra',t:79.2,l:-1.25,r:.62,h:.6,musgo:1},{k:'pedra',t:79.1,l:-.45,r:.25,h:.15},{k:'pedra',t:79.15,l:.55,r:.32,h:.2},{k:'tronco',t:79.25,l:1.75,r:.2,cor:'escuro',incl:.05},{k:'tronco',t:79.27,l:1.95,r:.15,cor:'escuro',incl:.3},{k:'pedra',t:79.55,l:-1.2,r:.36,h:.3,musgo:1},{k:'tronco',t:80.05,l:1.6,r:.22,cor:'vermelho'},
  {k:'pedra',t:80.7,l:1.45,r:.35,h:.25},{k:'poste',t:81.9,l:-2},{k:'poste',t:81.95,l:2},
  {k:'pedra',t:82.35,l:-.7,r:.32,h:.2},{k:'pedra',t:82.5,l:-.35,r:.3,h:.16},{k:'pedra',t:83.15,l:-1.8,r:.4,h:.4},
  {k:'pedra',t:83.5,l:1.85,r:.24,h:.24},{k:'pedra',t:83.95,l:2,r:.3,h:.32},{k:'pedra',t:84.35,l:2,r:.28,h:.3},{k:'pedra',t:84.7,l:2,r:.26,h:.25},{k:'pedra',t:85.05,l:2.3,r:.5,h:.6},
  {k:'pedra',t:91.05,l:1.6,r:.55,h:.35},{k:'pedra',t:91.15,l:-.55,r:.27,h:.16},{k:'pedra',t:91.1,l:-1.25,r:.33,h:.26},{k:'pedra',t:91.35,l:-1.3,r:.36,h:.3},{k:'laje',t:91.3,l:.2,r:.4,h:.09},{k:'pedra',t:91.95,l:1.7,r:.34,h:.26},{k:'arbusto',t:93.0,l:2.3,r:.9},
  {k:'pedra',t:95.2,l:-1.9,r:.42,h:.45},{k:'pedra',t:99.35,l:2.3,r:.3,h:.28},{k:'pedra',t:98.8,l:-2.3,r:.32,h:.25},{k:'tronco',t:104.2,l:-6.5,r:.24,cor:'escuro'},{k:'pedra',t:105.4,l:-1.7,r:.3,h:.3},
  {k:'toco',t:105.9,l:-1.55,r:.16,h:.35},{k:'toco',t:106.15,l:-1.5,r:.15,h:.35},{k:'toco',t:106.0,l:1.5,r:.15,h:.35},{k:'toco',t:106.25,l:1.45,r:.15,h:.35},
  {k:'poste',t:120.05,l:-1.9},{k:'poste',t:120.25,l:2},{k:'poste',t:119.7,l:4.5},{k:'poste',t:119.8,l:-4.6},
];

export interface Muro { t0:number; t1:number; l:number; r:number; musgo:number; camadas:number }
export const muros: Muro[] = [
  {t0:26.8,t1:27.3,l:-1.35,r:.24,musgo:.6,camadas:3},{t0:26.85,t1:27.3,l:1.35,r:.24,musgo:.8,camadas:3},
  {t0:28.1,t1:29.0,l:-1.75,r:.2,musgo:.4,camadas:2},{t0:29.75,t1:32.0,l:-1.75,r:.19,musgo:.3,camadas:2},
  {t0:33.9,t1:35.0,l:-1.9,r:.2,musgo:.8,camadas:2},{t0:35.9,t1:38.0,l:-1.75,r:.2,musgo:.9,camadas:2},
  {t0:49.5,t1:50.6,l:1.55,r:.18,musgo:.8,camadas:1},{t0:52.15,t1:52.85,l:1.1,r:.22,musgo:1,camadas:2},
];

/** Trechos de vegetação por lado: densidade de árvores (por 100 m²), distância mínima ao eixo. */
export interface Zona { t0:number; t1:number; esq:number; dir:number; sub:number; min:number; relva:'campo'|'mata'|'encosta' }
export const zonas: Zona[] = [
  {t0:0,t1:26.2,esq:0,dir:0,sub:0,min:12,relva:'campo'},
  {t0:26.2,t1:28.6,esq:9,dir:5,sub:1,min:3.6,relva:'mata'},
  {t0:28.6,t1:37.5,esq:8,dir:.7,sub:.5,min:4.2,relva:'campo'},
  {t0:37.5,t1:41.4,esq:7,dir:.5,sub:.5,min:4.6,relva:'campo'},
  {t0:41.4,t1:50,esq:7,dir:7,sub:1,min:3.2,relva:'mata'},
  {t0:50,t1:67,esq:11,dir:11,sub:.5,min:3,relva:'mata'},
  {t0:67,t1:78,esq:12,dir:12,sub:.5,min:2.9,relva:'mata'},
  {t0:78,t1:82,esq:5,dir:4,sub:1,min:3.2,relva:'mata'},
  {t0:82,t1:123,esq:.35,dir:.35,sub:.35,min:6,relva:'encosta'},
];
/** Grandes árvores isoladas que ancoram a paisagem. */
export const arvoresGrandes: {t:number;l:number;e:number}[] = [
  {t:18.2,l:-10,e:1.3},{t:19.4,l:-9,e:1.2},{t:17.0,l:-17,e:1.4},{t:23.2,l:-10.5,e:1.15},{t:24.0,l:-13,e:1.2},{t:25.7,l:8.5,e:1.2},{t:26,l:13,e:1.3},{t:25.9,l:19,e:1.3},{t:26.1,l:26,e:1.2},{t:26.1,l:34,e:1.3},{t:26,l:-12,e:1.1},
  {t:36,l:14,e:1.2},{t:32,l:19,e:1.1},{t:83.8,l:7,e:1},{t:84.6,l:11,e:1.1},{t:85.4,l:-9,e:.8},{t:100.5,l:15,e:1.1},{t:101.5,l:12,e:1.2},{t:103,l:-10,e:1.1},{t:109,l:9,e:1.2},{t:110,l:13,e:1.2},{t:113,l:-13,e:1.2},
];
export const cercas: {t0:number;t1:number;l0:number;l1:number}[] = [{t0:20.5,t1:26.6,l0:-14,l1:-4.5},{t0:116.5,t1:119.8,l0:16,l1:4.5}];

/** Dezoito setores de Daniel, como índice. */
export const setores: {n:number;nome:string;t:number}[] = [
  {n:1,nome:'Gate',t:9.4},{n:2,nome:'Mesa 1',t:11.6},{n:3,nome:'Mesa 2',t:13.3},{n:4,nome:'Mesa 3',t:15.2},{n:5,nome:'Bump baixo',t:17.2},{n:6,nome:'Curva 1 • entrada da mata',t:25.6},{n:7,nome:'Duplo 1',t:28.4},{n:8,nome:'Curvas e bumps leves',t:30.6},{n:9,nome:'Mesa isolada',t:39.8},{n:10,nome:'Curva 2',t:42.6},{n:11,nome:'Duplo 2',t:45.2},{n:12,nome:'Curva 3',t:47.0},{n:13,nome:'Slalom',t:49.8},{n:14,nome:'Rock garden 1',t:55.2},{n:15,nome:'Curva 4',t:65.9},{n:16,nome:'Corredor estreito',t:70.0},{n:17,nome:'Rock garden 2',t:76.6},{n:18,nome:'Descampado',t:82.8},
];
export const parciais = [26.4, 49.4, 66, 81.6, 104.4];
export const tChegada = 121.2;
export const gate = { altura:2, plataforma:6, largura:4.4, rampa:4.7, largRampa:2.6 };
/** Sol medido pelas sombras do piloto: elas apontam para ~117° à direita do rumo da largada. */
export const sol = { azSombra:117, elevacao:40 };
export const alturaCamera = 1.62;
