# Relatório da reconstrução

22 de dezembro de 2026. Falta a validação de Daniel: tudo aqui vem dos vídeos e das correções que ele já tinha registrado.

## Resultado

O jogo vai do gate à estrada de terra, com 1.023 m de pista e 110 m de desnível no modelo. O comprimento tem erro de 15 a 20%. O desnível é hipótese.

![Largada](capturas/largada.jpg)
![Curva 1](capturas/curva-1.jpg)
![Rock garden 1](capturas/rock-garden-1.jpg)
![Maior apoio do descampado](capturas/maior-apoio.jpg)

As comparações lado a lado com a run têm quadros de terceiros e por isso não estão no repositório. Ficam no pacote local, em `midia/analise/comparacao-1.jpg` a `comparacao-3.jpg`, com 20 posições.

## Fontes

| Fonte | O que foi feito |
|---|---|
| Run de João Hodecker, 124 s | Arquivo aberto. Quadros vistos a cada 2 s no percurso todo e a 4 por segundo nos trechos críticos. Áudio transcrito por software: só uma saudação que cita a pista do JASC 2025 em Chapecó. |
| Trackwalk do Vini após chuva, 645 s | Arquivo aberto e quadros vistos em folhas de contato. A transcrição automática não achou fala útil. |
| Perseguição ao Romeu, 40 s | Arquivo aberto e quadros vistos. Cobre do Duplo 2 ao fim do descampado, com cenas do Duplo 1. |
| Obras finalizadas | Não inspecionado. O download local está incompleto. |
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

Daniel confirmou em 22/12/2026 que a peça dos 17,9 s é o bump baixo. No jogo o Duplo 1 tem tábuas, e o menu permite abri-lo.

## Chuva e época

O trackwalk mostra terra lavada, lonas nos apoios e fita de isolamento. Esses danos não entraram no modelo, que segue a run. Carros, motos e pessoas do dia do evento também ficaram fora.

## O que foi testado

Ryzen 7 5700X, RTX 4060, Windows 10, Chrome sem janela visível, 1600×900.

| Verificação | Resultado |
|---|---|
| Largada, pausa, R, T e inspeção por setor | passou |
| Voltar com T depois de parar num vão | deixa seguir em todos os saltos e degraus; antes desta correção a volta podia cair dentro do vão do Duplo 2 |
| Curva 1 com A e com D | gira para o lado certo |
| Segurar só W | sai da pista antes da curva 1 |
| Mesas e Duplo 1 com tábuas, devagar e rápido | o voo muda com a velocidade |
| Duplo 1 aberto e Duplo 2 | curtos a 25 km/h, vencidos a 40 km/h |
| Corredor estreito | passou sem queda |
| Descida completa por teclado, com freio assistido | três seguidas até a estrada, de 131 a 136 s, com 1 ou 2 quedas cada |
| Descida completa na simulação de física | 113 s sem queda; a run leva cerca de 112 s |
| Quadros por segundo | 144 em quatro trechos; 99% dos quadros em até 7,1 ms |

As teclas foram apertadas por um roteiro, não por uma pessoa. Os 144 quadros por segundo são o limite da tela desta máquina e valem só para ela. O som não foi avaliado de ouvido. Os registros estão em `testes/`.

## Pendências

1. Confirmar com Daniel se o Duplo 1 fica com tábuas ou aberto.
2. Uma medida real para corrigir a escala. O comprimento da pista num registro de GPS basta.
3. Baixar de novo o vídeo das obras e conferir a época.
4. Casar as pedras dos rock gardens uma a uma com o trackwalk.
