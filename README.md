# Cinza Eterna

RPG de ação em HD-2D para o browser. O saque funciona como em Diablo 3: os conjuntos e os lendários multiplicam habilidades específicas, e é o equipamento que decide com o que lutas. A configuração da personagem e as opções seguem Path of Exile 2: árvore de passivas, gemas de suporte, orbes, mapas com modificadores e filtro de saque.

## Jogar

Abre `index.html` no browser. Não precisa de instalação, servidor nem compilação. Os personagens ficam gravados nesse browser, com uma cópia de segurança em IndexedDB; em Opções dá para copiar um código e importá-lo noutro sítio.

| Ação | Tecla |
| --- | --- |
| Andar e atacar | Botão esquerdo (ou WASD, em Opções › Jogo) |
| Habilidades | Botão direito, 1, 2, 3, 4 |
| Frascos | Q, E |
| Rolar | Espaço |
| Atacar sem andar | Shift |
| Inventário, habilidades, passivas, ficha | I, G, P, C |
| Portal, minimapa, etiquetas, opções | T, Tab, Alt, O |

Todas as teclas se mudam em Opções › Controlos. Em ecrãs táteis aparecem um manípulo e botões. Ao pé de um portal, de uma arca ou da mercadora aparece também um botão **Usar**.

### Comando

Liga-o e carrega num botão qualquer: o jogo muda de modo sozinho e volta ao rato quando lhe mexes. Dá para jogar tudo sem rato.

| Ação | Xbox | PlayStation |
| --- | --- | --- |
| Andar, apontar | Manípulo esquerdo, direito | Igual |
| Habilidades 1 a 6 | RT, LT, RB, LB, X, Y | R2, L2, R1, L1, □, △ |
| Interagir e apanhar, rolar | A, B | ✕, ○ |
| Frascos, mapa, portal | Cruzeta ↑ e ↓, ←, → | Igual |
| Inventário, opções, habilidades | Vista, Menu, R3 | Create, Options, R3 |

Sem apontar, as habilidades vão para o inimigo mais próximo. Os botões, a zona morta, a vibração e os símbolos mudam-se em Opções › Comando.

## Modo história

Cinco capítulos de 2 a 3 minutos, na **Crónica da Brasa**, ao lado da fogueira do Santuário. Os inimigos acompanham o teu nível, por isso serve para começar ou para uma personagem já feita. Uma seta dourada aponta o caminho.

| Capítulo | O que fazes | Fica para sempre |
| --- | --- | --- |
| 1. A Chama Roubada | Acendes três fogueiras | +2 pontos de passivas |
| 2. Os Presos da Forja | Matas os carcereiros e soltas três ferreiros | +10% de dano |
| 3. A Noite Mais Longa | Defendes um lume durante 40 segundos | +8% de Vida, +5% às resistências |
| 4. O Bosque Faminto | Caças três arautos | +20% de cargas de frasco, +5% de velocidade |
| 5. A Última Brasa | Enfrentas dois ecos e Aurel | +2 pontos de passivas e o Coração da Última Brasa |

Cada capítulo dá também um item à escolha entre três, mais de meio nível de experiência e abre as fendas até ao teu nível. As recompensas são uma vez por personagem; repetir dá só o saque do guardião. Os textos e os números estão em `G.HISTORIA`, em `data.js`; os objetivos, em `historia.js`.

## Conjuntos e guardiões

- **Legado:** no nível 8 escolhes um dos dois conjuntos da tua classe. As peças chegam nos níveis 8, 11, 14, 16, 18 e 20, começando pelos lugares que te faltam, e crescem contigo até ao nível 20. Os níveis estão em `G.LEGACY`.
- **Bónus:** os de 2 e 4 peças já dão dano. O total com 6 é quase o mesmo de antes (o Véu do Inverno, por exemplo, multiplica por 7).
- **Vestir:** o inventário mostra quanto ganhas com as peças que tens e com o conjunto completo. Um botão veste-as todas e põe as habilidades na barra. No Santuário conta também com o baú.
- **Guardiões:** têm três fases, a 100%, 65% e 30% da Vida, e cada uma junta golpes novos. Quem causa dano para os matar em menos de 55 segundos perde parte do excesso (`wound`, em `game.js`), para a luta não acabar antes de começar. A barra amarela enche com o dano que causas, mais depressa enquanto preparam um golpe. Cheia, atordoa-os e sofrem 50% mais dano.

## Especializações

No nível 15 escolhes uma de duas por classe. Cada uma traz um poder próprio e três ramos de três nós. Os pontos chegam nos níveis 15, 20, 26, 32, 40 e 50 e dão para dois ramos completos. Trocar é grátis, no Santuário.

| Classe | Especialização | Poder |
| --- | --- | --- |
| Guerreiro | Baluarte | Cada bloqueio rebenta à tua volta |
| Guerreiro | Devastador | Cada morte dá Frenesi: mais dano e velocidade |
| Feiticeira | Cinzeira | Qualquer acerto pode incendiar, e o fogo passa a quem está perto |
| Feiticeira | Cronomante | Rolar abranda o tempo |
| Caçadora | Senhora dos Lobos | Um lobo-espírito luta contigo |
| Caçadora | Espectro | Rolar torna críticos todos os teus acertos durante 2 s |

## Builds guardadas

O manequim do Santuário guarda quatro builds: equipamento, barra, suportes, passivas, especialização e relíquias. Um botão troca tudo. Os itens guardados ficam marcados, não saem nas vendas em grupo e pedem confirmação antes de serem vendidos, largados ou destruídos.

## Acontecimentos nas fendas

Cada fenda tem um ou dois, marcados no minimapa:

- **Arca Selada:** uma emboscada. Aguenta duas vagas e a arca abre-se.
- **Sala do Tesouro:** mata os guardas e escolhe uma de três arcas (armas, armaduras ou joias).
- **Altar Amaldiçoado:** até ao fim da fenda, os inimigos batem 30% mais e o saque tem mais 60% de raridade.
- **Ladrão de Cinza:** foge com um saco de saque. Larga ouro a cada golpe e, se não o apanhares, abre um portal.

As dicas para quem começa aparecem uma vez por personagem e desligam-se em Opções › Interface.

## Inimigos e dificuldade

Cada tema tem dois inimigos só seus e um guardião próprio. O cartão da rota diz quem te espera no fim.

| Tema | Só aqui | Guardião |
| --- | --- | --- |
| Cripta Afundada | Coveiro (levanta esqueletos), Morcego de Cova | Matriarca de Cinza |
| Forja Morta | Diabrete, Golem de Escória (parte-se em dois) | Oriel, o Carrasco |
| Catedral de Gelo | Lobo da Geada, Guarda Gelado (o escudo só protege a frente) | O Rei Sem Inverno |
| Bosque Apodrecido | Javali Podre (atordoa-se contra as paredes), Raizeiro (as raízes prendem; rolar solta) | Cernos, Senhor da Galhada |

Os inimigos sobem três níveis por escalão até ao 27 e um a partir daí. Acabar uma fenda depressa salta escalões, desde que o teu nível acompanhe. As curvas são `monsterLevel`, `monsterLife`, `monsterDamage` e `bossLife`, em `data.js`; quem aparece em cada tema está em `THEMES`.

## Gráficos HD-2D

O jogo abre em HD-2D: bonecos em pixel art num cenário 3D com luz, brilho e desfoque ao longe. As regras, os mapas e os menus são os mesmos. Em Opções › Vídeo há **Gráficos** (HD-2D ou Clássicos), o tamanho dos bonecos e o desfoque. Sem WebGL 2, o jogo usa os clássicos.

Está tudo em `js/hd2d.js`. Os modelos 3D continuam a ser a fonte: cada boneco é desenhado em grande, reduzido a píxeis e guardado numa folha, e cada adereço uma vez por ângulo. O herói em movimento é redesenhado em todas as imagens, os inimigos 30 vezes por segundo e quem está parado 15; se o aparelho abrandar, baixa primeiro o ritmo dos inimigos. As cores, as luzes e as texturas de cada tema estão em `luzTema`.

## Banda sonora

Não há ficheiros de música: as pautas, os instrumentos e a reverberação são feitos por código em `js/musica.js`, e `js/audio.js` escolhe o que se ouve.

| Onde | O que toca |
| --- | --- |
| Menu | O tema da chama, lento, com violoncelo e harpa |
| Santuário | O mesmo tema, calmo, em valsa: harpa, cordas, flauta, alaúde e celesta, à vez. Sem percussão |
| Cripta | Coro, órgão e sinos |
| Forja | Metais graves, baixo e bigorna |
| Gelo | Vidro, celesta e voz |
| Bosque | Alaúde, flauta e tambor de mão, em seis por oito |
| Guardiões | Tema de combate no tom da fenda; cada fase da luta junta instrumentos |

Nas fendas a música tem camadas. A explorar ouve-se a melodia; quando há inimigos por perto entram cordas, tambores e metais, tantos mais quanto maior for a luta, e saem uns segundos depois do último inimigo. A música fica abafada com pouca vida ou com um painel aberto, e recua quando cai um lendário. Vencer um guardião tem o seu remate. O volume da música e o do ambiente (lume, vento, gotas, grilos) mudam-se em Opções → Som.

## Código

São scripts normais, carregados por ordem em `index.html`, que partilham o objeto `G`.

| Ficheiro | O que tem |
| --- | --- |
| `js/data.js` | Classes, habilidades, suportes, lendários, conjuntos, orbes, inimigos e curvas de dificuldade |
| `js/tree.js`, `js/items.js`, `js/stats.js` | Árvore, criação de itens e cálculo de atributos. Não usam o browser |
| `js/especial.js`, `js/builds.js` | Especializações e builds guardadas. Também não usam o browser |
| `js/eventos.js` | Acontecimentos nas fendas |
| `js/dicas.js` | Dicas para quem começa |
| `js/game.js` | Combate, inimigos, guardiões, fendas e saque |
| `js/world.js`, `js/fx.js` | Mapas e efeitos, tudo gerado por código |
| `js/sculpt.js` | Escultor: formas suaves, esqueleto, e o material que faz de metal, couro, tecido, pele ou osso |
| `js/feras.js` | Os oito inimigos próprios de cada tema e o guardião do Bosque |
| `js/objetos.js` | O que cai no chão (uma forma por lugar do corpo), projéteis, sentinelas, armadilhas, hidra e meteoro |
| `js/heroes.js`, `js/monsters.js` | As formas dos heróis (com o equipamento vestido), da mercadora, dos inimigos e dos guardiões |
| `js/surface.js` | Chão, muros, manchas, chamas e remoinho do portal: texturas com relevo feitas por código |
| `js/props.js` | Pilares, mobília, decoração de cada tema, arcas, altares, portal e banca |
| `js/models.js` | Peças simples, fábrica de bonecos e animação |
| `js/musica.js` | Banda sonora: instrumentos, pautas e camadas |
| `js/audio.js` | Efeitos, sons de ambiente e escolha da música |
| `js/ui.js`, `js/options.js`, `js/main.js` | Painéis, opções, câmara, controlos e gravação |
| `js/pad.js` | Comando: leitura dos botões e navegação nos menus |

Para acrescentar um lendário ou conjunto, junta-o a `LEGENDS` ou `SETS` em `data.js`. Um bónus de dano só precisa de `more: { habilidade: percentagem }`. Um efeito novo precisa de um `flag`, verificado em `game.js`.

## Testes

Antes de cada commit corre `node versoes.js`: põe em `index.html` a versão de cada ficheiro, para nenhum browser juntar ficheiros novos com antigos.

```
node tests/logic.test.js           # regras, itens, árvore e curva de dificuldade
node tests/sets.js                 # os seis conjuntos completos em combate
node tests/input.js                # rato, teclado, gravação e morte
node tests/conjuntos.js            # Legado e botão de vestir, com rato, comando e toque
node tests/guardioes.js            # cada golpe acerta em quem fica parado e deixa fugir quem reage
node tests/novidades.js            # especializações, builds, acontecimentos e dicas
node tests/historia.js             # os cinco capítulos do princípio ao fim, e no telemóvel
node tests/toque.js                # telemóvel, ao alto e de lado: usar tudo o que há no Santuário
node tests/piscar.js              # a resolução automática não apaga o ecrã
node tests/hd2d.js pc              # gráficos HD-2D nos quatro temas (também: deitado, alto, classico)
node tests/musica.js               # pautas, instrumentos e andamento
node tests/som.js                  # a música certa em cada sítio, com o jogo a correr
node tests/pad.js                  # um jogo inteiro só com o comando (simulado)
node tests/bot.js feiticeira 16 60 # um bot joga 16 fendas
```

Todos menos o primeiro precisam do Playwright com Chromium.

A biblioteca three.js (licença MIT) está em `vendor/`.
