# Pepe Zero

Jogo de downhill em primeira pessoa no Downhill do Pepe, em Chapecó (SC), reconstruído do zero a partir da run de João Hodecker. É independente da maquete histórica que está em `../dist`.

## Rodar

Precisa de Node 20.19 ou mais novo. Dentro desta pasta:

```sh
npm install
npm run dev
```

Abra http://127.0.0.1:5190. Depois da primeira vez, basta `npm run dev`.

## Controles

| Tecla | Ação |
|---|---|
| W | pedalar |
| A, D | esterçar |
| S ou botão esquerdo do mouse | freio dianteiro; segurando reto, RL |
| Espaço ou botão direito do mouse | freio traseiro |
| Seta para baixo | os dois freios, dosados |
| R | recomeçar do gate |
| T | voltar ao último ponto seguro |
| Esc | pausar; no replay, voltar ao menu |
| C | no replay, trocar a câmera |
| Espaço, setas para os lados | no replay, pausar e pular 4 s |

O menu tem freio assistido, câmera estabilizada, lente de GoPro e som. Os recordes ficam no navegador, separados por modo.

**Placar:** as dez melhores descidas completas de cada modo ficam no navegador, com a gravação da run. Treino a partir de um setor não entra. Ninguém vê o placar de outro aparelho.

**Replay:** começa sozinho na chegada e também abre pelo placar. Tem três câmeras: paparazzi, atrás e capacete.

**Fantasma:** a sua melhor run desce junto, transparente, com a diferença de tempo na tela. Ele vem do nome escrito em Piloto.

**Bikes:** Kona Stinky 2005, Trek Slash 9.9, Stumpjumper ST 2020, Stumpjumper 2011 ou uma com as suas cores. Só a aparência muda; a pilotagem é igual. Para acrescentar, veja `src/cena/pintura.ts` e `trilha()` em `src/cena/bike3d.ts`.

**Pista de hoje:** seca ou com chuva e lama, ao meio-dia ou no fim da tarde. Molhada, a bike agarra menos, as poças seguram e o placar é outro.

**Piazada:** marque "Descer com a piazada" e os donos das outras três bikes largam junto, cada um com seu jeito. A colocação aparece embaixo do tempo. Não há batida entre bikes.

**Estilo:** voo, whip, duplo limpo, RL e derrapada dão pontos; em sequência, multiplicam. Os pontos não mudam o placar, que é só tempo.

**Boi na pista:** depois da primeira descida completa, uma em cada doze tem dois bois brigando no meio do caminho. Freie e espere o Maurício chegar com o café. Essa descida não vale placar. Para ver na hora, abra com `?boi`.

**No celular:** aparecem botões na tela. A bike pedala sozinha enquanto nenhum freio está apertado, e o jogo abre com gráficos leves. Para ver os botões no computador, abra com `?toque`.

**Inspeção por setor:** abra "Inspecionar setor por setor" no menu. Setas ou A/D andam pela pista, W/S mudam a altura, V vê de cima e B começa a descer dali. A legenda mostra o segundo correspondente na run.

## Mudar a pista

- `src/pista/dados.ts`: saltos, apoios, pedras, troncos, muros, larguras e declive, todos marcados pelo tempo do vídeo.
- `dados/eixo.json`: traçado medido na run.
- `npm run planta` redesenha `docs/planta.svg` e `docs/perfil.svg`.

## Gráficos

O jogo baixa a nitidez sozinho se a placa de vídeo não acompanhar. Para computador fraco, marque **Gráficos leves** no menu. A arte já vem pronta em `public/arte/`; os originais são do Poly Haven (CC0) e estão listados no relatório.

## Site

- `npm run site` monta tudo em `dist-site/`: a página na raiz e o jogo em `jogar/`. O mapa e a lista de trechos saem dos dados da pista.
- `npm run ver-site` abre o resultado em http://127.0.0.1:5193.
- Fotos e vídeos ficam fora do repositório, em `../../site-midia` (ou na pasta indicada em `SITE_MIDIA`).
- Para o link ter imagem no WhatsApp, monte com o endereço final: `SITE_URL=https://endereco npm run site`.
- `node ferramentas/ver-site.mjs capturas pagina` confere a página em quatro larguras; `toque`, `trechos0`, `trechos1` e `trechos2` conferem o jogo no celular simulado.
- `jogar/?setor=7` larga em treino, pouco antes do setor 7.

## Testes

- `npm run teste`: física, colisão, sentido das curvas e descida completa, sem navegador.
- `npx tsx testes/replay.ts capturas`: gravação da run, placar, fantasma e câmeras do replay. Com `fita` no fim, roda só a parte sem navegador.
- `npm run jogar -- capturas basico`: joga pelo teclado no Chrome. Partes: `estado`, `opcoes`, `relogio`, `basico`, `saltos`, `descida` e `quadros`. Sai com código 1 se algo falhar. Precisa do `npm run dev` ligado. Se o Chrome estiver em outro lugar, informe o caminho na variável `CHROME`.

- `npm run teste-som` e `npm run teste-lama`: medidas do som e da pista molhada, sem navegador.
- `node ferramentas/jogar-estilos.mjs capturas medroso` (ou `mediano`, `pro`): dez descidas completas, todas as bikes, seco e lama, com a piazada.
- `node ferramentas/jogar-boi.mjs capturas`: o evento do boi do começo ao replay e os quadros por segundo no pior caso.

As bikes, o piloto e o boi são modelados por script no Blender 4.5: `blender -b -P ferramentas/bikes/modelar.py`, `piloto.py` e `boi.py` gravam em `public/arte/`.

Os scripts Python em `ferramentas/` refazem a medição do vídeo e pedem `numpy`, `opencv-python-headless` e a run em MP4, que não está no repositório.

## Documentos

- [Relatório](docs/RELATORIO.md): fontes, método, hipóteses e pendências
- [Evidências](docs/evidencias.csv): o que aparece em cada momento dos vídeos
- [Planta](docs/planta.svg) e [perfil](docs/perfil.svg)

## O Cláudio

No placar da pista seca mora um adversário: o Cláudio, 1:32,36. A volta saiu de `ferramentas/treinar.ts`, que testa milhares de linhas metro a metro com as teclas do jogador e a mesma física, sem sair da pista. Ela foi refeita no jogo apertando tecla por tecla e deu o mesmo tempo. Marque "Correr contra o Cláudio" para ele entrar como fantasma. Se a física mudar (`VERSAO` em `src/jogo/placar.ts`), ele some do menu até alguém treinar outra volta. Prova: `node ferramentas/ver-rival.mjs pasta`.
