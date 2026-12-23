# Relatório da reconstrução

22 de dezembro de 2026. Falta a validação de Daniel: tudo aqui vem dos vídeos e das correções que ele já tinha registrado.

## Resultado

O jogo vai do gate à estrada de terra, com 1.023 m de pista e 110 m de desnível no modelo. O comprimento tem erro de 15 a 20%. O desnível é hipótese.

![Largada](capturas/largada.jpg)
![Curva 1](capturas/curva-1.jpg)
![Rock garden 1](capturas/rock-garden-1.jpg)
![Maior apoio do descampado](capturas/maior-apoio.jpg)
![Vista do piloto](capturas/bike.jpg)

As comparações lado a lado com a run têm quadros de terceiros e por isso não estão no repositório. Ficam no pacote local, em `midia/analise/comparacao-1.jpg` a `comparacao-3.jpg`, com 20 posições.

## Fontes

| Fonte | O que foi feito |
|---|---|
| Run de João Hodecker, 124 s | Arquivo aberto. Quadros vistos a cada 2 s no percurso todo e a 4 por segundo nos trechos críticos. Áudio transcrito por software: só uma saudação que cita a pista do JASC 2025 em Chapecó. |
| Trackwalk do Vini após chuva, 645 s | Arquivo aberto e quadros vistos em folhas de contato. A transcrição automática não achou fala útil. |
| Perseguição ao Romeu, 40 s | Arquivo aberto e quadros vistos. Cobre do Duplo 2 ao fim do descampado, com cenas do Duplo 1. |
| Obras finalizadas, 452 s | Arquivo aberto em nove pontos até 440 s, apesar da extensão de download interrompido. Serviu de referência para cor da terra, folhas no chão e mata. Não foi assistido inteiro. |
| Documentos históricos | Lidos. Valem as correções de Daniel; os 590 m não foram usados. |

Cada observação está em [evidencias.csv](evidencias.csv), com tempo, quadro, confiança e dúvida.

## Método

1. O traçado saiu de odometria visual da run, a 10 medidas por segundo.
2. A escala supõe a câmera a 1,62 m do chão. É a maior fonte de erro.
3. As sombras serviram de bússola para conferir o giro acumulado.
4. Saltos, apoios, pedras, troncos e muros foram posicionados um a um pelo tempo do vídeo e ajustados comparando capturas do jogo com os quadros reais.
5. A [planta](planta.svg) e o [perfil](perfil.svg) são gerados dos mesmos dados que o jogo usa.

## O que é hipótese

- **Declive e desnível.** O vídeo não mostra a gravidade. Usei 6% no campo e de 7% a 14% no resto.
- **Alturas dos saltos e apoios.** Estimadas pela proporção no quadro. Erro provável de 25%.
- **Duplo 2.** Na run o piloto contorna o monte, então vão e recepção vêm dos outros vídeos.
- **Pedra miúda e vegetação de fundo.** A densidade segue o vídeo, a posição de cada uma não.
- **Chegada.** O vídeo termina quando o piloto vira na estrada. A linha oficial não aparece.

## Diferenças em relação às anotações

| Ponto | Anotado | Medido na run |
|---|---|---|
| Curva 2 | cerca de 80° | cerca de 65° |
| Curva 4 | cerca de 90° | cerca de 135° |
| Curva entre 71 e 74 s | não consta nos 18 setores | esquerda forte, mais de 100°, com lona |
| Duplo 1 | duplo | vão coberto por tábuas na run, aberto na perseguição ao Romeu |
| Fim da jumpline | três mesas e bump baixo | três mesas, o bump baixo com tapete aos 17,9 s e, aos 22,9 s, um morro sem tapete |

Daniel confirmou em 22/12/2026 que a peça dos 17,9 s é o bump baixo. No mesmo dia ele escolheu o Duplo 1 sem tábuas, e o vão ficou aberto. As comparações locais do trecho de 29 s foram feitas antes disso e ainda mostram as tábuas.

## Bike

O modelo atual é a Kona Stinky 2005 do Daniel, feita pelas fotos dele: alumínio cru, link preto, mola em pé, garfo de mesa dupla com canelas laranja e hastes douradas, roda 27,5 na frente e 26 atrás, sem logotipos. Substitui a bike da run descrita abaixo. A física continua com o raio médio das duas rodas. O piloto tem corpo inteiro, vestido como nas fotos do Daniel; em primeira pessoa o tronco e o capacete só fazem sombra.

Daniel achou a primeira versão sem aderência e a segunda dura, com a bike rodando ao tocar no freio. O defeito foi reproduzido: numa freada longa em curva a 36 km/h, a segunda versão girava 94° a mais na metade dos pontos testados.

A referência de pegada foi o No Flat Ground, de Split82. O jogo foi jogado por teclado e medido pelo velocímetro. Nenhum código ou arte dele entrou aqui. Lá o freio entra aos poucos, desacelera cerca de 6 m/s², não gira a bike, e o corpo do piloto se move separado dela.

| Medida | Versão 1 | Versão 2 | Agora |
|---|---|---|---|
| 0 a 25 km/h | 4,3 s | 2,0 s | 2,0 s |
| Frear de 32 km/h até parar | 8,3 m | 4,3 m | 6,9 m |
| Toque de 0,15 s no freio a 25 km/h | não medido | não medido | cai para 23 km/h |

Na versão atual, em 78 freadas longas em curva ao longo da pista, metade girou até 10° a mais que a mesma curva sem freio, 90% até 16°, e a pior 29°. Os valores buscam resposta boa no teclado e não foram medidos numa bike real. O modelo 3D segue o que a run mostra: guidão bronze, hastes douradas, para-lama preto, cabos à frente da mesa e pneu com cravos. As partes que o vídeo não mostra, como balança e amortecedor, são desenho próprio.

## Chuva e época

O trackwalk mostra terra lavada, lonas nos apoios e fita de isolamento. Esses danos não entraram no modelo, que segue a run. Carros, motos e pessoas do dia do evento também ficaram fora.

## Bike: apoio, whip e tremida

- Nas curvas com apoio, a parede inclinada agora vira a bike para dentro mesmo sem esterçar: de 16° a 31° em 0,6 s nos 11 apoios com 1 m ou mais. No plano ela segue reto.
- Em salto grande, A ou D abrem o whip, até cerca de 40° no teste. Ele volta antes do pouso e não aparece em pulo pequeno.
- A tremida na arrancada vinha do balanço da pedalada, que saltava enquanto a cadência mudava, e da física sem suavização entre quadros. O maior salto lateral da câmera caiu de 78 mm para cerca de 1 mm por quadro.
- A suspensão usa até 18 dos 20 cm na primeira parte da pista, e o garfo e a traseira se mexem no modelo.
- O teste de freio mudou: dentro dos apoios a volta sem freio também gira, então lá passou a valer a derrapagem. Fora deles os limites são os mesmos.

## Freios separados e bike com peso

Daniel achou a pilotagem boa, mas arcade. O que mudou:

- S (ou botão esquerdo) é o freio da frente e espaço (ou botão direito) é o de trás. A seta para baixo usa os dois sem travar. As barras na tela mostram a pressão.
- A 32 km/h, os dois param em 6,3 m, só a frente em 7,1 m e só a traseira em 16,9 m, com a roda travada.
- Segurar a frente deitado derruba ("Perdeu a frente"). A traseira faz a bike atravessar sem cair.
- A bike deita antes de virar e leva cerca de 0,27 s para trocar de lado. O máximo é 38°; antes era 48°.
- Os pilotos simulados por teclado fazem 111 a 112 s; a run real tem 111,8 s. Antes faziam 102 a 104 s.
- Os recordes recomeçaram, porque os tempos antigos não são comparáveis.

Os valores buscam comportamento plausível e não foram medidos numa bike real.

## Curvas que escoram

Daniel apontou que as curvas inclinadas pareciam enfeite. A medição confirmou: sem tecla, a 8 e 10 m/s, a bike saía por cima da maioria das curvas grandes, apesar da parede de 40° a 50°.

- A primeira correção escorava demais: Daniel sentiu um ímã. Ela também puxava a bike para fora quando a tecla mandava sair da parede.
- Agora a parede só empurra para dentro, com a força que a inclinação dela dá, mais no alto e quando a bike vem apontada contra ela. A tecla para dentro solta a bike; a tecla para fora sobe e pode passar por cima.
- Quem vira a bike continua sendo a força do chão e do pneu, com o mesmo limite de aderência.
- As 10 curvas com parede de 1 m ou mais e giro acima de 45° são feitas sem tecla a 6 e 8 m/s. A 10 m/s, a Curva 1 e o Descampado 3 ainda jogam para fora.
- A 7 m/s a tecla tira a bike da parede para os dois lados nas 11 curvas com parede de 1 m ou mais.
- Limite conhecido: no Descampado 5, com a tecla cravada para dentro desde antes da curva, a bike corta por dentro, chega atravessada na parede e sai por cima. Antes desta mudança ela não saía. O teste registra esse caso à parte.
- As paredes baixas, como a do Descampado 2 (45 cm numa curva de uns 5 m de raio), seguram pouco: ali é preciso frear.

O ajuste seguiu a física de uma curva inclinada e a descrição de Daniel. O No Flat Ground não foi medido nesse ponto.

## RL, Duplo 2, lente e partículas

- **RL.** Segurar só o freio da frente, reto, levanta a traseira até uns 28°. O piloto alivia o manete no ponto de equilíbrio, então a bike não capota sozinha. Toque curto e os dois freios dosados não levantam. Numa descida forte sobe bem menos.
- **Duplo 2.** A linha da run passa 1 m ao lado do meio do salto. Quem seguia por ela decolava pela beirada e batia de frente no degrau da recepção. O vão agora fica só no miolo e as laterais têm um ombro de terra. São 54 passagens em pé, de 6 a 11 m/s e em nove linhas. O ombro é uma escolha nossa: na run só se vê o contorno.
- **Lente de GoPro.** Opção no menu, ligada por padrão, só nos gráficos completos: grande angular, exposição que se adapta à luz, clarão, sujeira na lente, obturador que abre na mata, leitura linha a linha do sensor, nitidez de câmera, grão e tremor do capacete.
- **Partículas.** Poeira e torrões na derrapagem, na freada, nas curvas e nos pousos; folhas na mata; grama ao sair da linha. Uma chamada de desenho, com o voo calculado na placa de vídeo.

## Largada, relógio e testes

- R em queda, pausa, corrida ou chegada começa limpo. Antes, na queda, o relógio andava até 1 s com a bike no gate. Cair ou usar T antes da linha também não conta mais.
- A opção Gráficos leves vale mais que `?leve` e `?alto`; os outros parâmetros do endereço ficam.
- Numa travada o relógio agora conta o tempo inteiro. Antes, uma de 300 ms contava 0,11 s e uma de 1 s contava 0,10 s. A física continua simulando no máximo 0,1 s por quadro. Pausa, perda de foco, aba escondida e espera no gate não contam; mais de 2 s sem quadro vira pausa.
- Nas curvas de 68, 73 e 109 s a bike não oscila sozinha: com comando constante o giro muda no máximo 21°/s em 50 ms e quase nunca inverte. As trocas de lado vinham das teclas do roteiro. A pilotagem ali não foi mexida.
- Pedra encostada na curva contava como parede de apoio e empurrava a bike. Agora só a terra conta. Ao lado da mureta da curva 1 o apoio falso caiu de 0,48 para 0,02.
- No pouso, a cabeça descia até 110 mm em um quadro só. Agora desce em uns 40 ms, até 37 mm por quadro.
- Os testes provam o pouso na recepção, medem o freio virando para dentro e para fora, registram as quedas por setor e saem com erro quando algo falha. Chegar ao fim e fazer volta limpa são resultados separados. No teclado a volta limpa é só registro, porque o roteiro varia com o ritmo da máquina; quem reprova por queda é a física.

## Gráficos

Terra, casca, madeira, pedras, galhos e plantas partem de material escaneado do Poly Haven, de domínio público (CC0): `red_laterite_soil_stones`, `red_mud_stones`, `sparse_grass`, `forest_leaves_03`, `jolcham_oak_bark_01`, `hinoki_planks`, `rock_moss_set_02`, `root_cluster_01`, `dry_branches_medium_01`, `tree_small_02`, `island_tree_02`, `fern_02`, `shrub_02`, `grass_medium_01`, `grass_medium_02` e `weed_plant_02`. As árvores foram montadas para este jogo com fotos dos galhos escaneados.

A cor da terra, da grama e do tapete foi ajustada medindo quadros da run entre 9 e 30 s. O barro rachado antes do Duplo 1, as laterais úmidas e a faixa gasta no centro também vêm dela. Nenhum quadro de vídeo entrou no repositório.

`ferramentas/preparar.mjs` e `ferramentas/texturas.py` geram `public/arte/` (6,6 MB) a partir dos originais, que ficam fora do Git.

Da curva 1 até a estrada, a comparação com a run trouxe: arbustos na beira e folhagem entre os troncos, chão de folha seca, terra mais marrom na mata, brita e torrões no descampado, capim mais variado e morros com mata e pasto.

O trabalho visual que o Codex fazia em paralelo entrou aqui: árvores, portal da mata, bordas da trilha, relevo do pano e duas texturas de chão (`compactada.webp` e `serrapilheira.webp`) geradas por IA na ferramenta de imagem dele.

A luz agora segue uma tabela por trecho (`src/cena/luz.ts`), ajustada comparando o jogo com os quadros da run: cor da terra, sol que passa pelas copas, claridade da sombra, tom do verde e ar ao fundo. Também mudaram as lonas dos apoios, o tapete cinza, a serra e a terra dos barrancos, que esticava em listras.

Diferenças que ainda se veem: as folhas são maiores e menos finas que as reais, a trilha é mais lisa, o descampado tem menos pedra solta e terra revirada, e a curva 1 e a mata aos 47 s têm frestas de céu onde a run mostra mata fechada. Carros e tendas do evento ficaram de fora.

O que pesava era a quantidade de desenhos: cerca de 1.100 por quadro. Árvores, pedras, folhas e brita agora são um desenho por tipo (`src/cena/banco.ts`), o chão usa blocos de 32 m com menos detalhe a mais de 72 m, e a sombra só redesenha o que alcança o trecho. São cerca de 270 desenhos, e o tempo de processador caiu de 9,5 para 4 a 5 ms. O modo leve também perdeu folhagem de fundo e relevo das folhas, e teve a luz corrigida.

## Noite de 22 para 23/12/2026

- **Bikes.** Refeitas no Blender a partir de fotos de referência, que não estão no repositório. A suspensão é um mecanismo de barras calculado: a roda sobe no arco certo e o amortecedor encurta junto. A placa ficou só na Kona. Não há logotipo de marca.
- **Piloto.** Um corpo só, com ossos, que agacha, pedala e inclina com a bike. Na queda ele solta a bike e cai por conta própria; a câmera sai do capacete e, no mato, filma da beira da pista.
- **Som.** Todo sintetizado no navegador, sem gravação de ninguém: pneu por tipo de chão, catraca no ritmo dos dentes, vento, pouso, galho, chuva, trovão e boi. O espectro foi comparado com o da run gravada (diferença máxima de 5,9 dB até 4 kHz). Medir não é ouvir: o julgamento de ouvido falta.
- **Chuva e lama.** As poças são um mapa só, usado por física, chão, respingo, lente e som. Freando, 7,7 m no seco viram 8,9 m na lama; uma descida fica cerca de 9% mais lenta. Os valores de aderência são hipótese, não medida.
- **Piazada.** Três pilotos de computador que só usam os comandos do jogador. Eles esperam quem fica para trás até o segundo 108 da run; dali em diante, cada um por si. Os jeitos de pilotar são invenção.
- **Boi.** Aconteceu na pista, segundo Daniel e um vídeo no Instagram. O lugar no jogo (metro 94, campo aberto) foi escolhido por ter espaço e visão, não por ser o ponto real.
- **Voltar com T.** Ficar preso várias vezes no mesmo ponto agora recua 8 m a mais a cada vez. Antes, quem chegava devagar no Duplo 1 com lama não saía mais dali.

| Conferência | Resultado |
|---|---|
| 30 descidas com três jeitos de pilotar, cinco opções de bike, seco e lama | todas chegaram ao fim. Medroso 175 a 204 s, mediano 130 a 141 s, pro 119 a 134 s |
| Quedas nessas descidas | medroso até 2, mediano até 1, pro 1 ou 2 por descida, sempre em árvore: ele anda a 98% do limite com freio de tecla, tudo ou nada |
| Quadros por segundo em 1600x900 | jumpline 141, mata 143, corredor 144, descampado 144; 99% dos quadros em até 7,1 ms |
| Chuva, fim de tarde e quatro bikes juntas | 140 em média, 99% em até 7,1 ms, um engasgo de 42 ms |

## O que foi testado

Ryzen 7 5700X, RTX 4060, Windows 10, Chrome sem janela visível, 1600×900.

| Verificação | Resultado |
|---|---|
| Largada, pausa, R, T e inspeção por setor | passou |
| Voltar com T depois de parar num vão | deixa seguir em todos os saltos e degraus; antes desta correção a volta podia cair dentro do vão do Duplo 2 |
| Curva 1 com A e com D | gira para o lado certo |
| Segurar só W | sai da pista antes da curva 1 |
| Mesas, devagar e rápido | o voo muda com a velocidade |
| Duplo 1 e Duplo 2 | curtos a 25 km/h, vencidos a 40 km/h |
| Corredor estreito | passou sem queda |
| Descida completa por teclado, no navegador | até a estrada em cerca de 110 s, sem queda nas duas últimas rodadas |
| Recepção dos saltos | a bike pousa na recepção e segue de pé em todos: mesas de 6 a 8 m/s, Duplo 1 de 10 a 11, Duplo 2 de 9 a 10, mesa isolada de 9 a 11, rampa cinza de 7 a 8 |
| Freio nas curvas, giro a mais fora de apoio (90% dos pontos) | toque: 4° para dentro, 5° para fora (limite 10°); freada longa: 13° para dentro, 14° para fora (limite 25°) |
| Descida completa na simulação de física | 109 s sem queda; pilotos de teclado em 111 a 112 s, sem queda; a run leva cerca de 112 s |
| Quadros por segundo; entre parênteses, 99% dos quadros em até (meta: 16,8 ms) | jumpline 144, mata 142, corredor 144, descampado 144 (7,1 ms nos quatro), já com lente e partículas. Houve um engasgo isolado de 28 ms na jumpline e um de 83 ms na mata |
| Custo do quadro contra a versão anterior, alternando as duas em 8 pontos | normal: 0,5 a 3,3 ms mais leve; gráficos leves: 1,3 a 6,8 ms mais leve |
| Quadros por segundo, gráficos leves, na mesma condição | 143 a 144 nos quatro (7,1 ms); um engasgo isolado de 83 ms na mata |

As teclas foram apertadas por um roteiro, não por uma pessoa. Os quadros por segundo valem só para esta máquina, cuja tela limita em 144. O som não foi avaliado de ouvido. Os registros estão em `testes/`.

## Pendências

- A 6 ou 7 m/s a bike cai no vão do Duplo 1 (e a 6 m/s no do Duplo 2) e para; é preciso usar T.
- Virando para fora numa curva com apoio, o pior ponto escorrega 41° com freio e 32° sem. É raro (90% dos pontos ficam em até 16°) e não foi corrigido.
- Na curva de 109 s ainda há um quadro com 37 mm de descida da cabeça.
1. Daniel testar a nova bike e dizer o que ainda falta.
2. Uma medida real para corrigir a escala. O comprimento da pista num registro de GPS basta.
3. Assistir ao vídeo das obras inteiro e conferir a época.
5. Daniel comparar o visual do gate até a curva 1 com a run. O resto da pista já usa o mesmo material, mas ainda não foi ajustado quadro a quadro.
4. Casar as pedras dos rock gardens uma a uma com o trackwalk.
