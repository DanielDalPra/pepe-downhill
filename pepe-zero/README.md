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
| Esc | pausar |

O menu tem freio assistido, câmera estabilizada, lente de GoPro e som. Os recordes ficam no navegador, separados por modo.

**Inspeção por setor:** abra "Inspecionar setor por setor" no menu. Setas ou A/D andam pela pista, W/S mudam a altura, V vê de cima e B começa a descer dali. A legenda mostra o segundo correspondente na run.

## Mudar a pista

- `src/pista/dados.ts`: saltos, apoios, pedras, troncos, muros, larguras e declive, todos marcados pelo tempo do vídeo.
- `dados/eixo.json`: traçado medido na run.
- `npm run planta` redesenha `docs/planta.svg` e `docs/perfil.svg`.

## Gráficos

O jogo baixa a nitidez sozinho se a placa de vídeo não acompanhar. Para computador fraco, marque **Gráficos leves** no menu. A arte já vem pronta em `public/arte/`; os originais são do Poly Haven (CC0) e estão listados no relatório.

## Testes

- `npm run teste`: física, colisão, sentido das curvas e descida completa, sem navegador.
- `npm run jogar -- capturas basico`: joga pelo teclado no Chrome. Partes: `estado`, `opcoes`, `relogio`, `basico`, `saltos`, `descida` e `quadros`. Sai com código 1 se algo falhar. Precisa do `npm run dev` ligado. Se o Chrome estiver em outro lugar, informe o caminho na variável `CHROME`.

Os scripts Python em `ferramentas/` refazem a medição do vídeo e pedem `numpy`, `opencv-python-headless` e a run em MP4, que não está no repositório.

## Documentos

- [Relatório](docs/RELATORIO.md): fontes, método, hipóteses e pendências
- [Evidências](docs/evidencias.csv): o que aparece em cada momento dos vídeos
- [Planta](docs/planta.svg) e [perfil](docs/perfil.svg)
