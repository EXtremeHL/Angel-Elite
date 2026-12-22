# Cinza Eterna

RPG de ação em 3D para o browser. O saque funciona como em Diablo 3: os conjuntos e os lendários multiplicam habilidades específicas, e é o equipamento que decide com o que lutas. A configuração da personagem e as opções seguem Path of Exile 2: árvore de passivas, gemas de suporte, orbes, mapas com modificadores e filtro de saque.

É independente do *Ashbound*, o jogo em Godot na raiz do repositório.

## Jogar

Abre `index.html` no browser. Não precisa de instalação, servidor nem compilação. Os personagens ficam gravados nesse browser; em Opções dá para copiar um código e importá-lo noutro sítio.

| Ação | Tecla |
| --- | --- |
| Andar e atacar | Botão esquerdo (ou WASD, em Opções › Jogo) |
| Habilidades | Botão direito, 1, 2, 3, 4 |
| Frascos | Q, E |
| Rolar | Espaço |
| Atacar sem andar | Shift |
| Inventário, habilidades, passivas, ficha | I, G, P, C |
| Portal, minimapa, etiquetas, opções | T, Tab, Alt, O |

Todas as teclas se mudam em Opções › Controlos. Em ecrãs táteis aparecem um manípulo e botões; também aceita comando.

## Código

São scripts normais, carregados por ordem em `index.html`, que partilham o objeto `G`.

| Ficheiro | O que tem |
| --- | --- |
| `js/data.js` | Classes, habilidades, suportes, lendários, conjuntos, orbes, inimigos e curvas de dificuldade |
| `js/tree.js`, `js/items.js`, `js/stats.js` | Árvore, criação de itens e cálculo de atributos. Não usam o browser |
| `js/game.js` | Combate, inimigos, guardiões, fendas e saque |
| `js/world.js`, `js/models.js`, `js/fx.js` | Mapas, modelos e efeitos, tudo gerado por código |
| `js/ui.js`, `js/options.js`, `js/main.js` | Painéis, opções, câmara, controlos e gravação |

Para acrescentar um lendário ou conjunto, junta-o a `LEGENDS` ou `SETS` em `data.js`. Um bónus de dano só precisa de `more: { habilidade: percentagem }`. Um efeito novo precisa de um `flag`, verificado em `game.js`.

## Testes

```
node tests/logic.test.js           # regras, itens, árvore e curva de dificuldade
node tests/sets.js                 # os seis conjuntos completos em combate
node tests/input.js                # rato, teclado, gravação e morte
node tests/bot.js feiticeira 16 60 # um bot joga 16 fendas
```

Os três últimos precisam do Playwright com Chromium.

A biblioteca three.js (licença MIT) está em `vendor/`.
