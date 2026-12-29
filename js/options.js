// Todas as opções: valores por omissão, o que cada uma faz e como se grava.
// A interface desenha-se a partir desta tabela, por isso acrescentar uma opção é acrescentar uma linha.
(() => {
  const KEY = 'cinza-eterna.opcoes';
  const pct = v => Math.round(v * 100) + '%', on = { type: 'on' };
  const sel = (...o) => ({ type: 'sel', o }), rng = (min, max, step, f = pct) => ({ type: 'range', min, max, step, f });
  G.OPTIONS = [
    { tab: 'Gráficos', rows: [
      ['qualidade', 'Predefinição', 'Muda várias opções de uma vez. Mexer noutra passa a Personalizado.', sel('Baixa', 'Média', 'Alta', 'Personalizado'), 2],
      ['res', 'Escala de resolução', 'Desenha o mundo com menos píxeis e amplia. É o que mais ajuda em máquinas lentas.', rng(.5, 1, .05), 1],
      ['dinamica', 'Resolução dinâmica', 'Baixa a resolução sozinha quando há muita coisa no ecrã e volta a subi-la depois.', on, true],
      ['graficos', 'Gráficos', 'HD-2D: bonecos em pixel art num cenário com luz, brilho e desfoque. Ao mudar, o jogo volta ao menu.', sel('HD-2D', 'Clássicos'), 0],
      ['bonecos', 'Bonecos em HD-2D', 'Cabeça e corpo maiores, para se verem melhor ao longe.', sel('Grandes', 'Mais pequenos'), 0],
      ['desfoque', 'Desfoque ao longe em HD-2D', 'O que está longe do herói fica menos nítido. Desligado, corre melhor.', on, true],
      ['sombras', 'Sombras', 'As dos inimigos são as mais pesadas.', sel('Desligadas', 'Só cenário e herói', 'Todas'), 2],
      ['detalhe', 'Detalhe das superfícies', 'Poros, trama, riscos e malha nos bonecos. Pesa na placa gráfica quando o ecrã está cheio.', on, true],
      ['luzes', 'Tochas com luz real', 'Quantas tochas iluminam o chão à volta delas.', sel('Nenhuma', 'Poucas', 'Muitas'), 2],
      ['particulas', 'Densidade de partículas', 'Faíscas, sangue e fogo.', rng(.2, 1.5, .1), 1],
      ['brilho', 'Brilho', 'Sobe-o se não vires as paredes ao fundo.', rng(.6, 1.8, .05), 1],
      ['limite', 'Limite de fotogramas', 'Poupa bateria e aquecimento.', sel('Sem limite', '60', '30'), 0],
      ['tremor', 'Tremor do ecrã', 'A força com que o ecrã abana nos impactos.', rng(0, 1.5, .1), .8],
      ['fps', 'Mostrar fotogramas por segundo', '', on, false] ] },
    { tab: 'Interface', rows: [
      ['escala', 'Tamanho da interface', '', rng(.7, 1.4, .05), 1],
      ['dano', 'Números de dano', 'Os críticos aparecem maiores e a amarelo.', on, true],
      ['barras', 'Barras de Vida dos inimigos', '', sel('Feridos e elites', 'Todos', 'Nenhuma'), 0],
      ['mapa', 'Mapa', 'A tecla do mapa alterna entre estes três.', sel('No canto', 'Por cima do ecrã', 'Escondido'), 0],
      ['opaco', 'Opacidade do mapa', '', rng(.2, 1, .05), .75],
      ['avancado', 'Detalhes avançados nos itens', 'Mostra o escalão de cada propriedade e os valores mínimo e máximo.', on, false],
      ['comparar', 'Comparar com o que está vestido', 'Mostra quanto ganhas ou perdes de dano e resistência.', on, true],
      ['avisos', 'Avisar habilidades pedidas pelo equipamento', 'Avisa quando um conjunto ou lendário pede uma habilidade que não tens na barra.', on, true],
      ['dicas', 'Dicas para quem começa', 'Explicam cada coisa na altura em que faz falta, uma vez por personagem.', on, true] ] },
    { tab: 'Som', rows: [
      ['geral', 'Volume geral', '', rng(0, 1, .05), .7], ['musica', 'Música', '', rng(0, 1, .05), .5], ['efeitos', 'Efeitos', '', rng(0, 1, .05), .8], ['ambiente', 'Ambiente', 'Lume, vento, gotas de água, grilos.', rng(0, 1, .05), .6],
      ...(typeof navigator !== 'undefined' && navigator.audioSession ? [['silencio', 'Tocar com o telemóvel em silêncio', 'O interruptor de silêncio do iPhone também cala o jogo. Liga isto para ouvir na mesma.', on, false]] : []),
      ['fundo', 'Silenciar quando a janela não está ativa', '', on, true] ] },
    { tab: 'Jogo', rows: [
      ['mover', 'Movimento', 'Com o rato, o botão esquerdo anda e ataca. Com WASD, ataca sempre na direção do cursor.', sel('Clicar para andar', 'WASD'), 0],
      ['filtro', 'Filtro de itens', 'O que o filtro esconde continua no chão. Mantém premida a tecla das etiquetas para veres tudo.', { type: 'sel', o: G.FILTERS.map(f => f.name) }, 0],
      ['etiquetas', 'Etiquetas dos itens', '', sel('Sempre visíveis', 'Só com a tecla premida'), 0],
      ['autoItens', 'Apanhar itens ao passar', 'Lendários aqui inclui conjuntos.', sel('Nunca', 'Só lendários', 'Raros e acima', 'Tudo o que o filtro mostra'), 0],
      ['autoOrbes', 'Apanhar orbes e gemas ao passar', '', on, true],
      ['zoom', 'Distância da câmara', 'Também muda com a roda do rato.', rng(.7, 1.35, .05), 1],
      ['pausa', 'Pausar ao perder o foco', '', on, true],
      ['pausaPaineis', 'Pausar com painéis abertos', 'No Path of Exile não pausa. Aqui escolhes tu.', on, true] ] },
    { tab: 'Controlos', keys: true },
    { tab: 'Comando', pad: true, rows: [
      ['ajudaMira', 'Ajuda à mira', 'O manípulo direito prende-se ao inimigo mais próximo dessa direção.', on, true],
      ['zonaMorta', 'Zona morta dos manípulos', 'Sobe-a se o herói andar sozinho.', rng(.05, .5, .05), .2],
      ['vibrar', 'Vibração', '', rng(0, 1, .1), .7],
      ['padIcones', 'Símbolos dos botões', '', sel('Automático', 'Xbox', 'PlayStation', 'Nintendo'), 0] ] }
  ];
  G.KEYS = [
    ['h1', 'Habilidade 1', 'Mouse0'], ['h2', 'Habilidade 2', 'Mouse2'], ['h3', 'Habilidade 3', 'Digit1'], ['h4', 'Habilidade 4', 'Digit2'], ['h5', 'Habilidade 5', 'Digit3'], ['h6', 'Habilidade 6', 'Digit4'],
    ['vida', 'Frasco de Vida', 'KeyQ'], ['recurso', 'Frasco de recurso', 'KeyE'], ['esquiva', 'Rolar', 'Space'], ['parar', 'Atacar sem andar', 'ShiftLeft'], ['interagir', 'Interagir e apanhar', 'KeyF'],
    ['cima', 'Andar para cima', 'KeyW'], ['baixo', 'Andar para baixo', 'KeyS'], ['esq', 'Andar para a esquerda', 'KeyA'], ['dir', 'Andar para a direita', 'KeyD'],
    ['inventario', 'Inventário', 'KeyI'], ['habilidades', 'Habilidades e gemas', 'KeyG'], ['passivas', 'Árvore de passivas', 'KeyP'], ['personagem', 'Personagem', 'KeyC'], ['portal', 'Portal para o Santuário', 'KeyT'], ['mapa', 'Mapa', 'Tab'], ['etiquetas', 'Mostrar etiquetas', 'AltLeft'], ['opcoes', 'Opções', 'KeyO']
  ];
  // números dos botões na disposição normal dos browsers: 0 a 3 são os da direita (baixo, direita, esquerda, cima)
  G.PADKEYS = [
    ['h1', 'Habilidade 1', 7], ['h2', 'Habilidade 2', 6], ['h3', 'Habilidade 3', 5], ['h4', 'Habilidade 4', 4], ['h5', 'Habilidade 5', 2], ['h6', 'Habilidade 6', 3],
    ['esquiva', 'Rolar', 1], ['interagir', 'Interagir e apanhar', 0], ['vida', 'Frasco de Vida', 12], ['recurso', 'Frasco de recurso', 13], ['mapa', 'Mapa', 14], ['portal', 'Portal para o Santuário', 15],
    ['inventario', 'Inventário', 8], ['opcoes', 'Opções', 9], ['etiquetas', 'Mostrar etiquetas', 10], ['habilidades', 'Habilidades e gemas', 11], ['passivas', 'Árvore de passivas', -1], ['personagem', 'Personagem', -1]
  ];
  const def = {}; for (const t of G.OPTIONS) for (const [id, , , , v] of t.rows || []) def[id] = v;
  G.opt = { ...def, keys: Object.fromEntries(G.KEYS.map(k => [k[0], k[2]])), pad: Object.fromEntries(G.PADKEYS.map(k => [k[0], k[2]])) };
  const touch = globalThis.matchMedia && matchMedia('(pointer: coarse)').matches;
  if (touch) Object.assign(G.opt, { autoItens: 2, sombras: 1, luzes: 1, res: .8, detalhe: false, qualidade: 3, pausaPaineis: true });
  G.optDefaults = JSON.parse(JSON.stringify(G.opt));
  G.loadOpt = t => { const s = JSON.parse(t || '{}'); Object.assign(G.opt, s, { keys: { ...G.opt.keys, ...(s.keys || {}) }, pad: { ...G.opt.pad, ...(s.pad || {}) } }); };
  try { const t = localStorage.getItem(KEY); G.optNew = t === null; G.loadOpt(t); } catch (e) { /* sem armazenamento, ficam as de omissão */ }
  G.saveOpt = () => { try { localStorage.setItem(KEY, JSON.stringify(G.opt)); } catch (e) { /* idem */ } };
  const PRESET = [{ res: .6, sombras: 0, luzes: 0, particulas: .4, detalhe: false }, { res: .8, sombras: 1, luzes: 1, particulas: .8, detalhe: true }, { res: 1, sombras: 2, luzes: 2, particulas: 1, detalhe: true }];
  G.setOpt = (id, v) => { G.opt[id] = v; if (id === 'qualidade' && PRESET[v]) Object.assign(G.opt, PRESET[v]); else if (['res', 'sombras', 'luzes', 'particulas', 'detalhe'].includes(id)) G.opt.qualidade = 3; G.saveOpt(); G.emit && G.emit('opt', id); };
  G.keyName = c => ({ Mouse0: 'Rato esq.', Mouse1: 'Rato meio', Mouse2: 'Rato dir.', Mouse3: 'Rato 4', Mouse4: 'Rato 5', Space: 'Espaço', ShiftLeft: 'Shift', ShiftRight: 'Shift dir.', AltLeft: 'Alt', AltRight: 'Alt dir.', ControlLeft: 'Ctrl', Tab: 'Tab', Escape: 'Esc', Enter: 'Enter', ArrowUp: 'Cima', ArrowDown: 'Baixo', ArrowLeft: 'Esquerda', ArrowRight: 'Direita', Backquote: '\\', CapsLock: 'Caps' }[c] || c.replace(/^Key|^Digit/, '').replace('Numpad', 'Num '));
})();
