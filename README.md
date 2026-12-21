# Downhill do Pepe

Maquete 3D do Downhill do Pepe, em Chapecó (SC), para validar o percurso com Daniel antes de trabalhar em gráficos e física de bicicleta.

**Estado atual: versão 3, em validação.** O modelo vai do gate ao descampado. A sequência vem das filmagens e das correções de Daniel; medidas, proporções e relevo são aproximados. Não é um levantamento topográfico.

## Abrir

[Maquete hospedada](https://pepe-estudo-pista-daniel.lelydalpra.chatgpt.site/) — o acesso do site é separado da visibilidade deste repositório e pode exigir login.

Para executar localmente, com Python 3:

```sh
python -m http.server 8765 --directory dist
```

Abra `http://localhost:8765`. Não há instalação de dependências nem etapa de build: o Three.js r170 está incluído em `dist/`.

## Revisar a pista

- **Jumpline** mostra o gate, três mesas e o bump baixo final.
- **Pista inteira** e **Vista de cima** mostram a sequência geral.
- Selecione um setor para focar e comparar com o tempo da filmagem.
- **Percorrer** move a câmera. Ainda não há bicicleta, colisões ou simulação física.
- Os ajustes de comprimento, largura e ângulo reposicionam os setores seguintes.
- As anotações ficam no navegador. **Exportar revisão** gera um JSON para compartilhar; a revisão não é enviada automaticamente a um servidor.

## Estrutura

```text
dist/                  site estático, pronto para servir
  app.js               setores, geometria, câmera e revisões
  index.html           interface
  style.css            estilos responsivos
  three.module.js      Three.js r170, distribuído sob MIT
  THREE-LICENSE.txt    licença da dependência
docs/                  referências, análise e decisões
CHANGELOG.md           mudanças entre versões
PRODUCT.md             escopo do produto
DESIGN.md              decisões da interface
.openai/hosting.json   configuração do site hospedado
```

## Referências e limites

Veja [referências dos vídeos](docs/referencias.md), [sequência atual](docs/percurso-atual.md) e [histórico de mudanças](CHANGELOG.md).

Os vídeos e áudios de terceiros não são redistribuídos aqui. Apenas seus links são registrados. Os volumes de pedras e os cilindros de árvores indicam os setores; não representam objetos levantados individualmente.

## Fluxo de trabalho

1. Conferir a alteração nas filmagens e registrar a evidência em `docs/`.
2. Alterar o modelo sem acrescentar geometria sem referência como se fosse medida real.
3. Rodar `node --check dist/app.js` e conferir visualmente os setores afetados.
4. Criar um commit descritivo e enviar ao GitHub.
5. Publicar o mesmo commit no site pelo fluxo de Sites e conferir a confirmação.

O GitHub guarda o histórico público. A hospedagem usa seu próprio repositório de publicação; um push ao GitHub, sozinho, não publica o site.

## Licenças

Three.js: [MIT](dist/THREE-LICENSE.txt). A licença do código original deste projeto ainda não foi definida; publicar o repositório não concede automaticamente uma licença de reutilização.
