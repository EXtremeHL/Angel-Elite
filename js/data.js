// Conteúdo do jogo: tudo o que é "dados" vive aqui e não toca no DOM nem no three.js,
// para que os testes em node o possam carregar diretamente.
var G = globalThis.G = globalThis.G || {};

// ---------------------------------------------------------------- utilidades
G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
G.lerp = (a, b, t) => a + (b - a) * t;
G.rand = (a, b) => a + Math.random() * (b - a);
G.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
G.pick = a => a[Math.floor(Math.random() * a.length)];
G.weighted = (list, w) => {
  let t = 0; for (const x of list) t += w(x);
  let r = Math.random() * t;
  for (const x of list) { r -= w(x); if (r <= 0) return x; }
  return list[list.length - 1];
};
G.rng = seed => () => { // mulberry32, para a árvore ser sempre a mesma
  seed |= 0; seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
G.fmt = n => {
  n = Math.round(n);
  if (n < 10000) return String(n);
  if (n < 1e6) return (n / 1e3).toFixed(n < 1e5 ? 1 : 0).replace('.', ',') + ' mil';
  if (n < 1e9) return (n / 1e6).toFixed(n < 1e8 ? 2 : 0).replace('.', ',') + ' M';
  return (n / 1e9).toFixed(2).replace('.', ',') + ' mM';
};

// ---------------------------------------------------------------- escala
G.MAX_LEVEL = 60;
G.power = l => (1 + 0.12 * l) * Math.pow(1.045, l);          // poder de base por nível
// Três níveis por escalão até ao 27; daí para a frente o herói já não sobe de nível e cada escalão só junta um.
G.monsterLevel = tier => tier < 28 ? 1 + (tier - 1) * 3 : tier + 52;
// A Vida cresce mais depressa que as armas: o que falta tem de vir da build.
G.monsterLife = l => 22 * G.power(l) * Math.pow(1.1, l) * (1 + Math.min(l - 1, 25) * .15);
G.monsterDamage = l => 4.6 * G.power(l) * (1 + Math.min(l - 1, 40) * .02);
G.MAX_ILVL = 80;                                             // a partir daqui só a build te leva mais fundo
G.xpFor = l => Math.round(60 * Math.pow(l, 1.55) * Math.pow(1.07, l));
G.monsterXp = l => 6.5 * Math.pow(l, 0.95) * Math.pow(1.05, l);

G.ELEMENTS = { fis: 'Físico', fogo: 'Fogo', gelo: 'Gelo', raio: 'Raio' };
G.ELEM_COLOR = { fis: 0xd8c8a8, fogo: 0xff6a1f, gelo: 0x6fd0ff, raio: 0xb59bff };

// ---------------------------------------------------------------- classes
G.CLASSES = {
  guerreiro: {
    name: 'Guerreiro', attr: 'str', attrName: 'Força', res: 'Fúria', resColor: '#d8641c', maxRes: 100, resRegen: -2,
    life: 105, desc: 'Entra no meio deles e gira. Ganha Fúria ao bater e gasta-a em golpes que partem o chão.',
    // guard: quantas vezes mais Vida têm os guardiões contra esta classe; as que atacam de longe nunca param de bater
    tint: 0x8a4a2e, defense: 'armor', weapon: 'Machado', off: 'Escudo',
    start: ['golpe', 'martelo', null, null, null, null]
  },
  feiticeira: {
    name: 'Feiticeira', attr: 'int', attrName: 'Inteligência', res: 'Mana', resColor: '#3a7fe0', maxRes: 100, resRegen: 9,
    life: 78, desc: 'Meteoros, orbes de gelo e relâmpagos. Frágil, mas ninguém limpa uma sala mais depressa.',
    guard: 2.2, tint: 0x3d4f9a, defense: 'es', weapon: 'Cajado', off: 'Orbe',
    start: ['dardo', 'bolafogo', null, null, null, null]
  },
  cacadora: {
    name: 'Caçadora', attr: 'dex', attrName: 'Destreza', res: 'Concentração', resColor: '#6fa32c', maxRes: 100, resRegen: 5,
    life: 100, desc: 'Arco, armadilhas e sentinelas. Mata de longe e já não está lá quando eles chegam.',
    tint: 0x3f5f3a, defense: 'evasion', guard: 2, weapon: 'Arco', off: 'Aljava',
    start: ['tiro', 'multitiro', null, null, null, null]
  }
};

// ---------------------------------------------------------------- habilidades
// mult = fração do dano da arma. tags decidem que gemas de suporte encaixam.
G.SKILLS = {
  // Guerreiro
  golpe:     { cls: 'guerreiro', name: 'Golpe Brutal', lvl: 1, elem: 'fis', mult: 1.6, gain: 12, time: .42, range: 3.4, tags: ['ataque', 'corpo'], anim: 'swing', desc: 'Corta em arco à tua frente. Gera Fúria por cada golpe que acerta.' },
  martelo:   { cls: 'guerreiro', name: 'Martelo Sísmico', lvl: 1, elem: 'fis', mult: 3.6, cost: 24, time: .55, range: 3.5, radius: 3.2, tags: ['ataque', 'corpo', 'area', 'eco'], anim: 'slam', desc: 'Um golpe de cima para baixo que esmaga tudo numa área.' },
  redemoinho:{ cls: 'guerreiro', name: 'Redemoinho', lvl: 2, elem: 'fis', mult: 1.05, cost: 14, time: .2, radius: 3, channel: true, tags: ['ataque', 'corpo', 'area', 'canal'], anim: 'spin', desc: 'Mantém premido para girar e andar ao mesmo tempo, cortando tudo em redor.' },
  salto:     { cls: 'guerreiro', name: 'Salto Devastador', lvl: 3, elem: 'fis', mult: 3.8, gain: 15, cd: 8, time: .5, range: 13, radius: 4, tags: ['ataque', 'area', 'movimento', 'recarga'], anim: 'leap', desc: 'Salta até ao cursor e atordoa quem estiver onde cais.' },
  fenda:     { cls: 'guerreiro', name: 'Fenda Sísmica', lvl: 5, elem: 'fis', mult: 3, cost: 20, time: .5, range: 15, speed: 20, tags: ['ataque', 'projetil', 'eco'], anim: 'slam', desc: 'Abre uma fenda no chão que avança e atravessa os inimigos.' },
  terramoto: { cls: 'guerreiro', name: 'Terramoto', lvl: 7, elem: 'fogo', mult: 14, cost: 25, cd: 7, time: .5, radius: 5, dur: 4, tags: ['ataque', 'area', 'duracao', 'recarga'], anim: 'slam', desc: 'O chão racha e arde durante 4 segundos.' },
  investida: { cls: 'guerreiro', name: 'Investida', lvl: 9, elem: 'fis', mult: 3.4, gain: 15, cd: 6, time: .35, range: 11, tags: ['ataque', 'corpo', 'movimento', 'recarga'], anim: 'dash', desc: 'Atravessa os inimigos numa carga, ferindo todos os que apanhas.' },
  grito:     { cls: 'guerreiro', name: 'Grito de Guerra', lvl: 11, elem: 'fis', mult: 0, gain: 30, cd: 18, time: .4, radius: 9, dur: 12, buff: true, tags: ['duracao', 'recarga'], anim: 'shout', desc: '+25% de dano e +50% de armadura durante 12 segundos.' },
  // Feiticeira
  dardo:     { cls: 'feiticeira', name: 'Dardo de Centelha', lvl: 1, elem: 'raio', mult: 1.5, gain: 6, time: .4, range: 16, speed: 24, tags: ['feitico', 'projetil'], anim: 'cast', desc: 'Um projétil rápido que devolve Mana ao acertar.' },
  bolafogo:  { cls: 'feiticeira', name: 'Bola de Fogo', lvl: 1, elem: 'fogo', mult: 2.9, cost: 18, time: .5, range: 16, speed: 17, radius: 2.6, tags: ['feitico', 'projetil', 'area', 'eco'], anim: 'cast', desc: 'Explode ao primeiro contacto.' },
  nova:      { cls: 'feiticeira', name: 'Nova Glacial', lvl: 2, elem: 'gelo', mult: 3, cost: 10, cd: 6, time: .4, radius: 6, tags: ['feitico', 'area', 'recarga', 'eco'], anim: 'shout', desc: 'Um anel de gelo que congela tudo à tua volta durante 2 segundos.' },
  cadeia:    { cls: 'feiticeira', name: 'Relâmpago em Cadeia', lvl: 3, elem: 'raio', mult: 2.5, cost: 16, time: .45, range: 14, tags: ['feitico', 'cadeia', 'eco'], anim: 'cast', desc: 'Salta de inimigo em inimigo, até 5 alvos.' },
  teleporte: { cls: 'feiticeira', name: 'Teleporte', lvl: 5, elem: 'raio', mult: 0, cd: 6, time: .15, range: 13, tags: ['feitico', 'movimento', 'recarga'], anim: 'cast', desc: 'Desapareces daqui e apareces ali.' },
  orbe:      { cls: 'feiticeira', name: 'Orbe Gélido', lvl: 7, elem: 'gelo', mult: 1.05, cost: 28, time: .5, range: 14, speed: 8, radius: 3.4, tags: ['feitico', 'projetil', 'area'], anim: 'cast', desc: 'Um orbe lento que cospe estilhaços pelo caminho e rebenta no fim.' },
  meteoro:   { cls: 'feiticeira', name: 'Meteoro', lvl: 9, elem: 'fogo', mult: 8.5, cost: 36, time: .55, range: 16, radius: 4, delay: .85, tags: ['feitico', 'area', 'duracao', 'eco'], anim: 'cast', desc: 'Cai do céu onde apontares e deixa o chão a arder.' },
  hidra:     { cls: 'feiticeira', name: 'Hidra', lvl: 11, elem: 'fogo', mult: 1.3, cost: 25, time: .5, range: 14, speed: 20, dur: 12, tags: ['feitico', 'projetil', 'invocacao', 'duracao'], anim: 'cast', desc: 'Invoca uma hidra que cospe fogo aos inimigos próximos durante 12 segundos.' },
  // Caçadora
  tiro:      { cls: 'cacadora', name: 'Tiro Rápido', lvl: 1, elem: 'fis', mult: 1.5, gain: 9, time: .36, range: 18, speed: 30, tags: ['ataque', 'projetil'], anim: 'shoot', desc: 'Uma flecha seca. Gera Concentração ao acertar.' },
  multitiro: { cls: 'cacadora', name: 'Multitiro', lvl: 1, elem: 'fis', mult: 1.35, cost: 26, time: .5, range: 17, speed: 26, tags: ['ataque', 'projetil', 'eco'], anim: 'shoot', desc: 'Nove flechas em leque.' },
  leque:     { cls: 'cacadora', name: 'Leque de Lâminas', lvl: 2, elem: 'fis', mult: 4.6, cd: 5, time: .35, radius: 4.8, tags: ['ataque', 'area', 'recarga', 'eco'], anim: 'shout', desc: 'Atira facas em todas as direções e abranda quem é atingido.' },
  sombra:    { cls: 'cacadora', name: 'Passo Sombrio', lvl: 3, elem: 'fis', mult: 0, cd: 5, time: .25, range: 9, tags: ['movimento', 'recarga'], anim: 'dash', desc: 'Desliza pela sombra. Nada te toca durante meio segundo.' },
  perfurante:{ cls: 'cacadora', name: 'Flecha Perfurante', lvl: 5, elem: 'raio', mult: 4.2, cost: 22, time: .5, range: 20, speed: 32, tags: ['ataque', 'projetil', 'eco'], anim: 'shoot', desc: 'Atravessa tudo o que estiver na linha.' },
  armadilha: { cls: 'cacadora', name: 'Armadilha de Brasas', lvl: 7, elem: 'fogo', mult: 6, cost: 16, time: .3, range: 12, radius: 3.2, tags: ['area', 'duracao'], anim: 'shout', desc: 'Fica no chão até alguém a pisar. Até 5 ao mesmo tempo.' },
  chuva:     { cls: 'cacadora', name: 'Chuva de Flechas', lvl: 9, elem: 'gelo', mult: 11, cost: 32, time: .5, range: 16, radius: 4.5, dur: 3, tags: ['ataque', 'area', 'duracao'], anim: 'shoot', desc: 'Flechas geladas caem numa zona durante 3 segundos.' },
  sentinela: { cls: 'cacadora', name: 'Sentinela', lvl: 11, elem: 'fis', mult: 1.2, cd: 6, time: .35, range: 10, speed: 26, dur: 25, tags: ['projetil', 'invocacao', 'duracao', 'recarga'], anim: 'shout', desc: 'Uma torre que dispara sozinha. Até 2 ao mesmo tempo.' }
};
for (const id in G.SKILLS) G.SKILLS[id].id = id;
G.classSkills = cls => Object.values(G.SKILLS).filter(s => s.cls === cls);
G.TAGS = { ataque: 'Ataque', corpo: 'Corpo a corpo', area: 'Área', canal: 'Canalizada', movimento: 'Movimento', recarga: 'Recarga', projetil: 'Projétil', duracao: 'Duração', feitico: 'Feitiço', cadeia: 'Cadeia', invocacao: 'Invocação', eco: 'Repetível' };

// ---------------------------------------------------------------- gemas de suporte
// needs: basta ter uma das tags. mods: aplicados só à habilidade onde a gema está.
G.SUPPORTS = {
  multi:  { name: 'Múltiplos Projéteis', needs: ['projetil'], color: 'g', mods: { projs: 2, more: -22 }, desc: '+2 projéteis, 22% menos dano.' },
  ricochete: { name: 'Ricochete', needs: ['projetil', 'cadeia'], color: 'g', mods: { chain: 2, more: -10 }, desc: 'Salta para mais 2 alvos, 10% menos dano.' },
  perfura:{ name: 'Perfuração', needs: ['projetil'], color: 'g', mods: { pierce: 3, more: 8 }, desc: 'Atravessa mais 3 alvos, 8% mais dano.' },
  expande:{ name: 'Expansão', needs: ['area'], color: 'b', mods: { area: 35, more: -8 }, desc: '+35% de raio, 8% menos dano.' },
  concentra: { name: 'Efeito Concentrado', needs: ['area'], color: 'b', mods: { area: -25, more: 38 }, desc: '38% mais dano, -25% de raio.' },
  eco:    { name: 'Eco', needs: ['eco'], color: 'b', mods: { echo: 1, more: -25, costPct: 30 }, desc: 'Repete-se sozinha uma vez. 25% menos dano, custa +30%.' },
  impeto: { name: 'Ímpeto', needs: ['ataque', 'feitico'], color: 'g', mods: { speed: 30, more: -5 }, desc: '+30% de velocidade, 5% menos dano.' },
  brutal: { name: 'Brutalidade', needs: ['ataque', 'feitico', 'area', 'projetil'], color: 'r', mods: { more: 40, costPct: 40 }, desc: '40% mais dano, custa +40%.' },
  ifogo:  { name: 'Infusão de Fogo', needs: ['ataque', 'feitico', 'area', 'projetil'], color: 'r', mods: { more: 15, burn: 1 }, desc: '15% mais dano e incendeia durante 3 segundos.' },
  igelo:  { name: 'Infusão de Gelo', needs: ['ataque', 'feitico', 'area', 'projetil'], color: 'b', mods: { more: 12, chill: 1 }, desc: '12% mais dano e abranda em 35%.' },
  iraio:  { name: 'Infusão de Raio', needs: ['ataque', 'feitico', 'area', 'projetil'], color: 'b', mods: { more: 8, shock: 1 }, desc: '8% mais dano. Eletrocuta: os atingidos sofrem 18% mais de tudo.' },
  sede:   { name: 'Sede de Sangue', needs: ['ataque', 'feitico', 'area', 'projetil'], color: 'r', mods: { leech: 1.2 }, desc: 'Recupera 1,2% do dano como Vida (com limite por golpe).' },
  executa:{ name: 'Execução', needs: ['ataque', 'feitico', 'area', 'projetil'], color: 'r', mods: { execute: 60 }, desc: '60% mais dano a inimigos abaixo de 35% de Vida.' },
  titas:  { name: 'Caça-Titãs', needs: ['ataque', 'feitico', 'area', 'projetil'], color: 'r', mods: { elite: 35 }, desc: '35% mais dano a elites e guardiões.' },
  letal:  { name: 'Precisão Letal', needs: ['ataque', 'feitico', 'area', 'projetil'], color: 'g', mods: { crit: 14, critD: 30 }, desc: '+14% de probabilidade e +30% de dano crítico.' },
  inspira:{ name: 'Inspiração', needs: ['ataque', 'feitico', 'area'], color: 'r', mods: { costPct: -35 }, desc: 'Custa 35% menos.' },
  recarrega: { name: 'Mente Célere', needs: ['recarga'], color: 'b', mods: { cdr: 30 }, desc: 'Recarrega 30% mais depressa.' },
  persiste: { name: 'Persistência', needs: ['duracao'], color: 'g', mods: { dur: 50 }, desc: '+50% de duração.' }
};
for (const id in G.SUPPORTS) G.SUPPORTS[id].id = id;
G.supportFits = (sup, skill) => sup.needs.some(t => skill.tags.includes(t)) && !(sup.id === 'inspira' && !skill.cost);
G.MAX_SOCKETS = 5;

// ---------------------------------------------------------------- equipamento
// Os seis primeiros são os lugares dos conjuntos; os outros são para os lendários.
G.SLOTS = {
  elmo: { name: 'Elmo', set: true, def: 1.0 }, ombros: { name: 'Ombros', set: true, def: .8 }, peito: { name: 'Peito', set: true, def: 1.6 },
  luvas: { name: 'Luvas', set: true, def: .7 }, calcas: { name: 'Calças', set: true, def: 1.2 }, botas: { name: 'Botas', set: true, def: .7 },
  cinto: { name: 'Cinto', def: .6 }, amuleto: { name: 'Amuleto' }, anel: { name: 'Anel' }, arma: { name: 'Arma' }, mao: { name: 'Mão secundária', def: 1.0 }
};
G.EQUIP = ['elmo', 'ombros', 'peito', 'luvas', 'calcas', 'botas', 'cinto', 'amuleto', 'anel1', 'anel2', 'arma', 'mao'];
G.slotOf = eq => eq.startsWith('anel') ? 'anel' : eq;
G.BASE_NAMES = {
  elmo: ['Capuz', 'Elmo', 'Coroa'], ombros: ['Ombreiras', 'Espaldeiras', 'Manto'], peito: ['Gibão', 'Cota', 'Couraça'], luvas: ['Luvas', 'Manoplas', 'Punhos'],
  calcas: ['Calças', 'Perneiras', 'Grevas'], botas: ['Botas', 'Sapatos', 'Sandálias'], cinto: ['Cinto', 'Faixa', 'Cinta'], amuleto: ['Amuleto', 'Talismã', 'Colar'], anel: ['Anel', 'Aro', 'Selo']
};
G.RARITY = {
  normal: { name: 'Normal', color: '#c9c3b8', hex: 0xc9c3b8, order: 0 }, magico: { name: 'Mágico', color: '#7f97ff', hex: 0x7f97ff, order: 1 },
  raro: { name: 'Raro', color: '#f3dc54', hex: 0xf3dc54, order: 2 }, lendario: { name: 'Lendário', color: '#ff8a2b', hex: 0xff8a2b, order: 3 },
  conjunto: { name: 'Conjunto', color: '#35d64a', hex: 0x35d64a, order: 4 }
};

// p = prefixo / s = sufixo. scale: 'pow' cresce com o nível do item, 'flat' cresce devagar.
G.AFFIXES = {
  attr:   { t: 'p', name: 'Atributo principal', min: 6, max: 10, scale: 'pow', slots: '*', w: 100, fmt: v => `+${v} de atributo principal` },
  vida:   { t: 'p', name: 'Vida', min: 9, max: 15, scale: 'pow', slots: ['elmo', 'ombros', 'peito', 'luvas', 'calcas', 'botas', 'cinto', 'amuleto', 'anel', 'mao'], w: 100, fmt: v => `+${v} de Vida` },
  vidaPct:{ t: 'p', name: 'Vida %', min: 4, max: 10, scale: 'flat', slots: ['peito', 'cinto', 'amuleto', 'ombros'], w: 45, fmt: v => `+${v}% de Vida máxima` },
  defPct: { t: 'p', name: 'Defesas', min: 12, max: 30, scale: 'flat', slots: ['elmo', 'ombros', 'peito', 'luvas', 'calcas', 'botas', 'mao'], w: 60, fmt: v => `+${v}% de defesas` },
  dano:   { t: 'p', name: 'Dano', min: 6, max: 14, scale: 'flat', slots: ['arma', 'mao', 'amuleto', 'anel', 'luvas'], w: 80, fmt: v => `+${v}% de dano` },
  armaPct:{ t: 'p', name: 'Dano da arma', min: 14, max: 32, scale: 'flat', slots: ['arma'], w: 120, fmt: v => `+${v}% de dano da arma` },
  dFogo:  { t: 'p', name: 'Dano de Fogo', min: 7, max: 16, scale: 'flat', slots: ['arma', 'amuleto', 'luvas', 'anel', 'mao'], w: 40, fmt: v => `+${v}% de dano de Fogo` },
  dGelo:  { t: 'p', name: 'Dano de Gelo', min: 7, max: 16, scale: 'flat', slots: ['arma', 'amuleto', 'luvas', 'anel', 'mao'], w: 40, fmt: v => `+${v}% de dano de Gelo` },
  dRaio:  { t: 'p', name: 'Dano de Raio', min: 7, max: 16, scale: 'flat', slots: ['arma', 'amuleto', 'luvas', 'anel', 'mao'], w: 40, fmt: v => `+${v}% de dano de Raio` },
  dFis:   { t: 'p', name: 'Dano Físico', min: 7, max: 16, scale: 'flat', slots: ['arma', 'amuleto', 'luvas', 'anel', 'mao'], w: 40, fmt: v => `+${v}% de dano Físico` },
  skill:  { t: 'p', name: 'Dano de habilidade', min: 8, max: 18, scale: 'flat', slots: ['elmo', 'ombros', 'peito', 'botas', 'cinto', 'mao', 'calcas'], w: 90, fmt: (v, a) => `+${v}% de dano de ${G.SKILLS[a.skill].name}` },
  crit:   { t: 's', name: 'Prob. crítica', min: 2, max: 6, scale: 'flat', slots: ['luvas', 'elmo', 'amuleto', 'anel', 'arma', 'mao'], w: 70, fmt: v => `+${v}% de probabilidade crítica` },
  critD:  { t: 's', name: 'Dano crítico', min: 12, max: 32, scale: 'flat', slots: ['luvas', 'amuleto', 'anel', 'arma'], w: 70, fmt: v => `+${v}% de dano crítico` },
  vel:    { t: 's', name: 'Velocidade', min: 3, max: 8, scale: 'flat', slots: ['luvas', 'arma', 'anel', 'amuleto', 'mao'], w: 60, fmt: v => `+${v}% de velocidade de ataque e feitiço` },
  mov:    { t: 's', name: 'Movimento', min: 6, max: 15, scale: 'flat', slots: ['botas'], w: 220, fmt: v => `+${v}% de velocidade de movimento` },
  cdr:    { t: 's', name: 'Recarga', min: 4, max: 9, scale: 'flat', slots: ['ombros', 'elmo', 'cinto', 'mao', 'anel', 'amuleto'], w: 55, fmt: v => `${v}% de redução de recarga` },
  custo:  { t: 's', name: 'Custo', min: 4, max: 9, scale: 'flat', slots: ['ombros', 'arma', 'anel', 'calcas'], w: 50, fmt: v => `-${v}% de custo de recurso` },
  rFogo:  { t: 's', name: 'Res. Fogo', min: 8, max: 20, scale: 'flat', slots: ['elmo', 'ombros', 'peito', 'luvas', 'calcas', 'botas', 'cinto', 'amuleto', 'anel', 'mao'], w: 60, fmt: v => `+${v}% de resistência a Fogo` },
  rGelo:  { t: 's', name: 'Res. Gelo', min: 8, max: 20, scale: 'flat', slots: ['elmo', 'ombros', 'peito', 'luvas', 'calcas', 'botas', 'cinto', 'amuleto', 'anel', 'mao'], w: 60, fmt: v => `+${v}% de resistência a Gelo` },
  rRaio:  { t: 's', name: 'Res. Raio', min: 8, max: 20, scale: 'flat', slots: ['elmo', 'ombros', 'peito', 'luvas', 'calcas', 'botas', 'cinto', 'amuleto', 'anel', 'mao'], w: 60, fmt: v => `+${v}% de resistência a Raio` },
  regen:  { t: 's', name: 'Regeneração', min: 1.2, max: 2.4, scale: 'pow', slots: ['peito', 'cinto', 'calcas', 'amuleto'], w: 45, fmt: v => `Regenera ${v} de Vida por segundo` },
  acerto: { t: 's', name: 'Vida por acerto', min: .6, max: 1.2, scale: 'pow', slots: ['arma', 'anel', 'luvas'], w: 45, fmt: v => `+${v} de Vida por acerto` },
  area:   { t: 's', name: 'Área', min: 5, max: 12, scale: 'flat', slots: ['ombros', 'mao', 'calcas'], w: 40, fmt: v => `+${v}% de raio de efeito` },
  elite:  { t: 's', name: 'Dano a elites', min: 6, max: 14, scale: 'flat', slots: ['mao', 'arma', 'ombros', 'cinto'], w: 40, fmt: v => `+${v}% de dano a elites` },
  achado: { t: 's', name: 'Raridade', min: 8, max: 20, scale: 'flat', slots: ['anel', 'amuleto', 'botas', 'elmo'], w: 35, fmt: v => `+${v}% de raridade dos itens` },
  ouro:   { t: 's', name: 'Ouro', min: 15, max: 40, scale: 'flat', slots: ['anel', 'cinto', 'botas'], w: 25, fmt: v => `+${v}% de ouro encontrado` }
};
for (const id in G.AFFIXES) G.AFFIXES[id].id = id;
// Escalões ao estilo PoE: T1 é o melhor e só aparece em itens de nível alto.
G.TIERS = [
  { t: 5, ilvl: 1, f: .55 }, { t: 4, ilvl: 8, f: .72 }, { t: 3, ilvl: 18, f: .88 }, { t: 2, ilvl: 32, f: 1.05 }, { t: 1, ilvl: 48, f: 1.25 }
];

// ---------------------------------------------------------------- poderes lendários
// skill: a habilidade que o item te obriga a usar. more: multiplicador. flag: muda o comportamento no combate.
G.LEGENDS = {
  // Guerreiro
  ciclone:   { name: 'Cutelo do Ciclone', cls: 'guerreiro', slot: 'arma', skill: 'redemoinho', more: 150, flag: 'ciclone', text: 'Redemoinho puxa os inimigos para ti e causa 150% mais dano.' },
  colosso:   { name: 'Sentença do Colosso', cls: 'guerreiro', slot: 'arma', skill: 'martelo', more: 150, flag: 'colosso', text: 'Martelo Sísmico causa 150% mais dano e liberta uma segunda onda, maior.' },
  juramento: { name: 'Muralha do Juramento', cls: 'guerreiro', slot: 'mao', skill: 'grito', flag: 'juramento', text: 'Grito de Guerra dura o dobro, cura 30% da Vida e dá +75% de dano em vez de +25%.' },
  tremor:    { name: 'Correntes do Tremor', cls: 'guerreiro', slot: 'cinto', skill: 'fenda', more: 110, flag: 'tremor', text: 'Fenda Sísmica abre três fendas em vez de uma e causa 110% mais dano.' },
  perpetuo:  { name: 'Anel do Golpe Perpétuo', cls: 'guerreiro', slot: 'anel', skill: 'golpe', more: 250, flag: 'perpetuo', text: 'Golpe Brutal causa 250% mais dano e acerta a toda a volta.' },
  ariete:    { name: 'Passos do Aríete', cls: 'guerreiro', slot: 'botas', skill: 'investida', more: 250, flag: 'ariete', text: 'Investida causa 250% mais dano. Cada morte durante a carga repõe a recarga.' },
  // Feiticeira
  cadente:   { name: 'Cajado da Estrela Cadente', cls: 'feiticeira', slot: 'arma', skill: 'meteoro', more: 60, flag: 'cadente', text: 'Meteoro cai acompanhado de mais dois e causa 60% mais dano.' },
  trovao:    { name: 'Varinha do Trovão Vivo', cls: 'feiticeira', slot: 'arma', skill: 'cadeia', more: 200, flag: 'trovao', text: 'Relâmpago em Cadeia salta mais 5 vezes, pode repetir alvos e causa 200% mais dano.' },
  cabecas:   { name: 'Orbe das Sete Cabeças', cls: 'feiticeira', slot: 'mao', skill: 'hidra', more: 200, flag: 'cabecas', text: 'Podes ter 3 Hidras ao mesmo tempo e causam 200% mais dano.' },
  contida:   { name: 'Brasa Contida', cls: 'feiticeira', slot: 'cinto', skill: 'bolafogo', more: 130, flag: 'contida', text: 'Bola de Fogo divide-se em três e causa 130% mais dano.' },
  vazio:     { name: 'Elo do Vazio', cls: 'feiticeira', slot: 'anel', skill: 'teleporte', flag: 'vazio', text: 'Teleporte recarrega em metade do tempo e lança Nova Glacial onde apareces.' },
  centelha:  { name: 'Passos da Centelha', cls: 'feiticeira', slot: 'botas', skill: 'dardo', more: 250, flag: 'centelha', text: 'Dardo de Centelha atravessa todos os inimigos e causa 250% mais dano.' },
  // Caçadora
  horizonte: { name: 'Arco do Horizonte', cls: 'cacadora', slot: 'arma', skill: 'multitiro', more: 90, flag: 'horizonte', text: 'As flechas de Multitiro explodem e causam 90% mais dano.' },
  vibora:    { name: 'Sussurro da Víbora', cls: 'cacadora', slot: 'arma', skill: 'perfurante', more: 170, flag: 'vibora', text: 'Flecha Perfurante volta para ti e causa 170% mais dano.' },
  tempestade:{ name: 'Aljava da Tempestade', cls: 'cacadora', slot: 'mao', skill: 'chuva', more: 180, flag: 'tempestade', text: 'Chuva de Flechas persegue os inimigos e causa 180% mais dano.' },
  laminas:   { name: 'Cinturão de Mil Lâminas', cls: 'cacadora', slot: 'cinto', skill: 'leque', more: 300, flag: 'laminas', text: 'Leque de Lâminas recarrega 3 segundos mais cedo e causa 300% mais dano.' },
  furtivo:   { name: 'Selo da Caça Furtiva', cls: 'cacadora', slot: 'anel', skill: 'armadilha', more: 180, flag: 'furtivo', text: 'Lanças três Armadilhas de cada vez, armadas de imediato, com 180% mais dano.' },
  semeco:    { name: 'Passos sem Eco', cls: 'cacadora', slot: 'botas', skill: 'sombra', flag: 'semeco', text: 'Passo Sombrio lança o Leque de Lâminas à chegada e recarrega em metade do tempo.' },
  // De qualquer classe
  braseiro:  { name: 'Coração em Brasa', slot: 'amuleto', flag: 'braseiro', stats: { dFogo: 40 }, text: '+40% de dano de Fogo. Os inimigos a arder explodem quando morrem.' },
  concilio:  { name: 'Concílio dos Elementos', slot: 'anel', flag: 'concilio', text: 'A cada 4 segundos um elemento roda: o dano desse elemento é 150% maior.' },
  regia:     { name: 'Anel da Grandeza Régia', slot: 'anel', flag: 'regia', text: 'Os conjuntos precisam de menos uma peça (mínimo de 2).' },
  sonhos:    { name: 'Legado dos Sonhos', slot: 'amuleto', flag: 'sonhos', text: 'Sem bónus de conjunto ativos, cada lendário equipado dá 35% mais dano.' },
  avarento:  { name: 'Aro do Avarento', slot: 'anel', flag: 'avarento', stats: { ouro: 100 }, text: '+100% de ouro. Apanhar ouro cura 3% da Vida.' },
  vigilia:   { name: 'Cinta da Vigília', slot: 'cinto', flag: 'vigilia', text: 'Quando um golpe te mataria, ficas com 40% da Vida. Uma vez a cada 60 segundos.' },
  // só se ganha no fim da história
  ultima:    { name: 'Coração da Última Brasa', slot: 'amuleto', flag: 'ultima', hist: true, stats: { dano: 15, vidaPct: 8 }, text: '+15% de dano e +8% de Vida. A cada 5 segundos, com inimigos por perto, uma onda de fogo sai de ti e cura-te 5% da Vida. Cada morte encurta a espera 1 segundo.' },
  gelida:    { name: 'Coroa do Inverno Breve', slot: 'elmo', flag: 'gelida', text: 'Causas 60% mais dano a inimigos congelados ou abrandados.' }
};
for (const id in G.LEGENDS) G.LEGENDS[id].id = id;

// ---------------------------------------------------------------- conjuntos
// bonus: lista por número de peças. skills: as habilidades que o conjunto exige na barra.
G.SETS = {
  vendaval: { name: 'Herança do Vendaval', cls: 'guerreiro', skills: ['redemoinho'], pieces: { elmo: 'Olhar do Vendaval', ombros: 'Asas do Vendaval', peito: 'Peito do Vendaval', luvas: 'Garras do Vendaval', calcas: 'Passada do Vendaval', botas: 'Rasto do Vendaval' },
    bonus: [
      { n: 2, text: 'Redemoinho causa 60% mais dano, custa metade e andas 40% mais depressa enquanto giras.', flag: 'vend2', more: { redemoinho: 60 }, costPct: { redemoinho: -50 } },
      { n: 4, text: 'Redemoinho causa 100% mais dano. Sofres 60% menos dano enquanto giras.', flag: 'vend4', more: { redemoinho: 100 } },
      { n: 6, text: 'Redemoinho causa 180% mais dano e larga tornados.', flag: 'vend6', more: { redemoinho: 180 } }] },
  montanha: { name: 'Ira da Montanha', cls: 'guerreiro', skills: ['salto', 'terramoto'], pieces: { elmo: 'Cume da Montanha', ombros: 'Peso da Montanha', peito: 'Coração da Montanha', luvas: 'Mãos da Montanha', calcas: 'Raízes da Montanha', botas: 'Base da Montanha' },
    bonus: [
      { n: 2, text: 'Salto e Terramoto causam 60% mais dano. O Salto abre um Terramoto onde cais.', flag: 'mont2', more: { salto: 60, terramoto: 60 } },
      { n: 4, text: 'Salto e Terramoto causam 100% mais dano e recarregam em metade do tempo. Sofres 40% menos dano perto de um Terramoto.', flag: 'mont4', more: { salto: 100, terramoto: 100 }, cdr: { salto: 50, terramoto: 50 } },
      { n: 6, text: 'Salto e Terramoto causam 220% mais dano.', flag: 'mont6', more: { salto: 220, terramoto: 220 } }] },
  cometa: { name: 'Regalia do Cometa', cls: 'feiticeira', skills: ['meteoro'], pieces: { elmo: 'Diadema do Cometa', ombros: 'Cauda do Cometa', peito: 'Manto do Cometa', luvas: 'Toque do Cometa', calcas: 'Órbita do Cometa', botas: 'Queda do Cometa' },
    bonus: [
      { n: 2, text: 'Meteoro causa 60% mais dano. Acertar com Fogo, Gelo ou Raio chama um Meteoro grátis, uma vez a cada 3 segundos por elemento.', flag: 'com2', more: { meteoro: 60 } },
      { n: 4, text: 'Meteoro causa 100% mais dano. Cada elemento usado nos últimos 6 segundos reduz o dano sofrido em 18%.', flag: 'com4', more: { meteoro: 100 } },
      { n: 6, text: 'Meteoro causa 90% mais dano e custa metade.', flag: 'com6', more: { meteoro: 90 }, costPct: { meteoro: -50 } }] },
  inverno: { name: 'Véu do Inverno', cls: 'feiticeira', skills: ['orbe', 'nova'], pieces: { elmo: 'Véu do Inverno', ombros: 'Neve do Inverno', peito: 'Abraço do Inverno', luvas: 'Dedos do Inverno', calcas: 'Silêncio do Inverno', botas: 'Trilho do Inverno' },
    bonus: [
      { n: 2, text: 'Orbe Gélido e Nova Glacial causam 60% mais dano. Cada acerto do Orbe adianta a Nova em 0,3 segundos.', flag: 'inv2', more: { orbe: 60, nova: 60 } },
      { n: 4, text: 'Orbe Gélido e Nova Glacial causam 100% mais dano. Sofres 50% menos dano durante 5 segundos depois de uma Nova.', flag: 'inv4', more: { orbe: 100, nova: 100 } },
      { n: 6, text: 'Orbe Gélido e Nova Glacial causam 90% mais dano. O Orbe custa metade.', flag: 'inv6', more: { orbe: 90, nova: 90 }, costPct: { orbe: -50 } }] },
  predador: { name: 'Encarnação do Predador', cls: 'cacadora', skills: ['sentinela', 'multitiro'], pieces: { elmo: 'Olhos do Predador', ombros: 'Dorso do Predador', peito: 'Costelas do Predador', luvas: 'Presas do Predador', calcas: 'Salto do Predador', botas: 'Garras do Predador' },
    bonus: [
      { n: 2, text: 'Podes ter mais 2 Sentinelas e elas duram para sempre. Cada uma ativa dá 15% mais dano a Multitiro, Flecha Perfurante e Chuva de Flechas.', flag: 'pred2', more: { sentinela: 60 } },
      { n: 4, text: 'As Sentinelas disparam essas três habilidades quando tu o fazes.', flag: 'pred4', more: { sentinela: 60 } },
      { n: 6, text: 'O bónus por Sentinela ativa sobe de 15% para 70%.', flag: 'pred6', more: { sentinela: 60 } }] },
  profana: { name: 'Essência Profana', cls: 'cacadora', skills: ['multitiro', 'sombra'], pieces: { elmo: 'Máscara Profana', ombros: 'Espinhos Profanos', peito: 'Couraça Profana', luvas: 'Garras Profanas', calcas: 'Pele Profana', botas: 'Marcha Profana' },
    bonus: [
      { n: 2, text: 'Multitiro causa 60% mais dano. Passo Sombrio devolve 50 de Concentração e recarrega ao matares 10 inimigos.', flag: 'prof2', more: { multitiro: 60 } },
      { n: 4, text: 'Multitiro causa 100% mais dano. Durante 4 segundos após Passo Sombrio, sofres 50% menos dano.', flag: 'prof4', more: { multitiro: 100 } },
      { n: 6, text: 'Multitiro causa 105% mais dano e custa metade.', flag: 'prof6', more: { multitiro: 105 }, costPct: { multitiro: -50 } }] }
};
for (const id in G.SETS) G.SETS[id].id = id;
// Legado: no primeiro destes níveis escolhes um conjunto; em cada um deles recebes uma peça. O último completa-o.
G.LEGACY = [8, 11, 14, 16, 18, 20];
// primeiro os lugares que ainda não tens desse conjunto, por esta ordem
G.LEGACY_ORDER = ['botas', 'luvas', 'calcas', 'elmo', 'ombros', 'peito'];

// ---------------------------------------------------------------- moedas de criação
G.ORBS = {
  transmuta: { name: 'Orbe de Transmutação', color: '#7f97ff', w: 100, desc: 'Torna um item normal em mágico.' },
  amplia:    { name: 'Orbe de Ampliação', color: '#9fd0ff', w: 80, desc: 'Junta uma propriedade a um item mágico com só uma.' },
  regio:     { name: 'Orbe Régio', color: '#ffe27a', w: 45, desc: 'Torna um item mágico em raro e junta uma propriedade.' },
  alquimia:  { name: 'Orbe de Alquimia', color: '#d9a441', w: 50, desc: 'Torna um item normal em raro com quatro propriedades.' },
  exaltado:  { name: 'Orbe Exaltado', color: '#f7f2d0', w: 28, desc: 'Junta uma propriedade a um item raro com espaço livre.' },
  caos:      { name: 'Orbe do Caos', color: '#e06a3a', w: 34, desc: 'Tira uma propriedade ao acaso de um item raro e põe outra.' },
  divino:    { name: 'Orbe Divino', color: '#fff6b0', w: 9, desc: 'Volta a sortear os valores de um item, lendários e conjuntos incluídos.' },
  vaal:      { name: 'Orbe Corrompido', color: '#c0182a', w: 10, desc: 'Corrompe o item para sempre. Pode melhorar muito, pode estragar, pode não fazer nada.' },
  artifice:  { name: 'Orbe do Artífice', color: '#7ee0c0', w: 16, desc: 'Abre mais um encaixe de suporte numa habilidade (até 5).' }
};
G.GEMS = {
  gemaHab: { name: 'Gema de Habilidade Bruta', color: '#ff7b6b', desc: 'Sobe um nível a uma habilidade à tua escolha.' },
  gemaSup: { name: 'Gema de Suporte Bruta', color: '#8affc1', desc: 'Lapida uma gema de suporte à tua escolha.' }
};
for (const id in G.ORBS) G.ORBS[id].id = id;

// ---------------------------------------------------------------- filtro de itens
G.FILTERS = [
  { name: 'Mostrar tudo', min: 0 }, { name: 'Suave: esconde normais', min: 1 }, { name: 'Rigoroso: raros e acima', min: 2 }, { name: 'Muito rigoroso: só lendários e conjuntos', min: 3 }
];

// ---------------------------------------------------------------- inimigos
G.MONSTERS = {
  esqueleto: { name: 'Esqueleto', life: 1, dmg: 1, speed: 3.6, r: .55, range: 1.7, atk: 1.2, xp: 1 },
  arqueiro:  { name: 'Arqueiro de Osso', life: .75, dmg: .85, speed: 3.2, r: .5, range: 11, atk: 1.9, xp: 1.1, ranged: 'fis' },
  carnical:  { name: 'Carniçal', life: .6, dmg: .7, speed: 6, r: .5, range: 1.5, atk: .9, xp: .8, pack: 1.6 },
  brutamontes:{ name: 'Brutamontes', life: 3.2, dmg: 2, speed: 2.5, r: .95, range: 2.6, atk: 1.8, xp: 2.6, slam: true, pack: .35 },
  xama:      { name: 'Xamã', life: .9, dmg: 1, speed: 2.9, r: .5, range: 10, atk: 2.2, xp: 1.6, ranged: 'fogo', pack: .4 },
  inchado:   { name: 'Inchado', life: 1.4, dmg: 2.4, speed: 3, r: .8, range: 1.8, atk: 1, xp: 1.3, boom: true, pack: .5 },
  espectro:  { name: 'Espectro', life: .8, dmg: .9, speed: 4.4, r: .5, range: 1.6, atk: 1.1, xp: 1.2, ghost: true, elem: 'gelo' },
  // os que só vivem num tema (o peso está em G.THEMES). ia: como se portam, em WILD no game.js
  coveiro:   { name: 'Coveiro', life: 1.5, dmg: .9, speed: 2.4, r: .55, range: 10, atk: 2.4, xp: 2, ia: 'coveiro', ranged: 'alma', pack: .2, nota: 'Levanta esqueletos enquanto estiver vivo' },
  morcego:   { name: 'Morcego de Cova', life: .42, dmg: .6, speed: 7, r: .45, range: 1.5, atk: .7, xp: .6, ia: 'morcego', fly: true, pack: 1.5, nota: 'Morde e foge' },
  diabrete:  { name: 'Diabrete', life: .65, dmg: 1, speed: 4.6, r: .45, range: 11, atk: 2.3, xp: 1.1, ia: 'diabrete', ranged: 'lava', nota: 'Atira lava para onde estás e recua' },
  escoria:   { name: 'Golem de Escória', life: 2.6, dmg: 1.8, speed: 2.4, r: .95, range: 2.6, atk: 2, xp: 2.2, slam: true, split: 2, pack: .35, nota: 'Parte-se em dois quando cai' },
  lobo:      { name: 'Lobo da Geada', life: .7, dmg: .95, speed: 6.6, r: .55, range: 1.6, atk: 1.1, xp: .9, ia: 'lobo', elem: 'gelo', pack: 1.3, nota: 'Cerca-te e salta' },
  guarda:    { name: 'Guarda Gelado', life: 1.9, dmg: 1.5, speed: 2.9, r: .65, range: 3.4, atk: 2.2, xp: 1.9, ia: 'guarda', front: .3, elem: 'gelo', pack: .5, nota: 'O escudo trava 70% do dano pela frente' },
  javali:    { name: 'Javali Podre', life: 1.6, dmg: 1.4, speed: 4, r: .75, range: 1.9, atk: 1.4, xp: 1.6, ia: 'javali', pack: .55, nota: 'Carrega a direito; se bater na parede fica tonto' },
  ladrao:    { name: 'Ladrão de Cinza', life: 6, dmg: 0, speed: 6.3, r: .5, range: 0, atk: 9, xp: 3, ia: 'ladrao', nota: 'Foge com o saque: apanha-o antes do portal' },
  raizeiro:  { name: 'Raizeiro', life: 2, dmg: 1.1, speed: 1.8, r: .75, range: 12, atk: 2.8, xp: 2, ia: 'raizeiro', ranged: 'raiz', pack: .35, nota: 'As raízes prendem-te: rebola para te soltares' }
};
for (const id in G.MONSTERS) G.MONSTERS[id].id = id;
G.ELITE_AFFIXES = {
  veloz: { name: 'Veloz' }, blindado: { name: 'Blindado' }, fundido: { name: 'Fundido' }, gelado: { name: 'Congelante' }, eletrico: { name: 'Elétrico' }, vortice: { name: 'Vórtice' }, vampiro: { name: 'Vampírico' }, arcano: { name: 'Arcano' }
};
// moves: os golpes de cada fase. A segunda começa a 65% da Vida, a terceira a 30%, e somam-se às anteriores.
G.BOSS_PHASES = [.65, .3];
// Quantas vezes a Vida de um inimigo normal. Só sobe quando já é provável teres conjunto.
G.bossLife = tier => 14 + G.clamp(tier - 1, 0, 16) * 1.5;
G.BOSSES = [
  { id: 'carrasco', name: 'Oriel, o Carrasco', color: 0x8a2018, moves: [['slam', 'charge', 'sweep'], ['hook', 'adds'], ['cross']], adds: ['carnical', 'diabrete'], el: 'fogo', cor: 0xff7a2a },
  { id: 'matriarca', name: 'Matriarca de Cinza', color: 0xc2561a, moves: [['nova', 'meteors', 'ring'], ['spiral', 'adds'], ['cross']], adds: ['esqueleto', 'morcego'], el: 'fogo', cor: 0xff7a2a },
  { id: 'rei', name: 'O Rei Sem Inverno', color: 0x4a86b8, moves: [['nova', 'slam', 'blink'], ['prison', 'beam'], ['ring']], adds: ['esqueleto', 'lobo'], el: 'gelo', cor: 0x7fd0ff },
  { id: 'cervo', name: 'Cernos, Senhor da Galhada', color: 0x5a9a3a, moves: [['roots', 'charge', 'sweep'], ['stampede', 'adds'], ['storm']], adds: ['carnical', 'javali'], el: 'raio', cor: 0xa8f05a }
];
G.bossOf = theme => G.BOSSES.find(b => b.id === G.THEMES.find(t => t.id === theme).boss);

// ---------------------------------------------------------------- história
// Cinco capítulos curtos. Cada um tem um objetivo próprio, um guardião e uma bênção que fica para sempre (stats ou pontos de passivas).
G.AUREL = { id: 'aurel', name: 'Aurel, a Cinza Eterna', color: 0xff8a3a, moves: [['slam', 'sweep', 'nova'], ['meteors', 'blink'], ['cross', 'ring']], adds: ['esqueleto'], el: 'fogo', cor: 0xff7a2a };
G.HISTORIA = [
  { nome: 'A Chama Roubada', theme: 'cripta', lvl: 1, tipo: 'fogueiras', alvo: 3, conta: 'Fogueiras', meta: 'Acende as três fogueiras da cripta', sinopse: 'A fogueira do Santuário é a última do mundo e está a morrer. Quatro guardiões roubaram-lhe pedaços. A Matriarca tem o primeiro.', bencao: 'Brasa da Memória', da: '+2 pontos de passivas', pontos: 2,
    inicio: [['iris', 'A Matriarca foge da luz. Acende as três fogueiras e ela tem de vir ter contigo.']], passo: [['iris', 'Uma. Ela já sabe que cá estás.'], ['iris', 'Falta uma. Ouves as patas no teto?']], guarda: ['Matriarca', 'Tão quente. Dá cá!'], fim: [['iris', 'O primeiro pedaço. Fica contigo e torna-te mais forte.'], ['cinza', 'Devias tê-la deixado apagar-se.']] },
  { nome: 'Os Presos da Forja', theme: 'forja', lvl: 4, tipo: 'presos', alvo: 3, conta: 'Ferreiros livres', meta: 'Mata os carcereiros e solta os três ferreiros', sinopse: 'Oriel fechou os últimos ferreiros nas próprias jaulas que eles fizeram. Quer que forjem correntes até não haver mais ferro.', bencao: 'Brasa da Forja', da: '+10% de dano', stats: { dano: 10 },
    inicio: [['iris', 'Há três ferreiros vivos aqui dentro. O carcereiro de cada um tem a chave.']], passo: [['ferreiro', 'Obrigado! Leva isto, foi o último que forjei.'], ['ferreiro', 'Ele recebe ordens de uma voz. Ouvimo-la à noite.']], guarda: ['Oriel', 'Ninguém sai sem cumprir a pena.'], fim: [['ferreiro', 'Vamos para o Santuário. Já não havia fogo assim há anos.'], ['cinza', 'Mais lenha para arder menos tempo.']] },
  { nome: 'A Noite Mais Longa', theme: 'gelo', lvl: 7, tipo: 'vigilia', alvo: 40, conta: 'Aguenta', meta: 'Acende o lume e defende-o durante 40 segundos', sinopse: 'O Rei Sem Inverno jurou proteger a brasa. Congelou-a para ela nunca acabar, e com ela congelou toda a gente.', bencao: 'Brasa da Vigília', da: '+8% de Vida e +5% a todas as resistências', stats: { vidaPct: 8, rAll: 5 },
    inicio: [['iris', 'Há um lume apagado no meio da catedral. Acende-o e não te afastes dele: eles vêm todos.']], passo: [], guarda: ['O Rei', 'Apaga isso. O que não arde não morre.'], fim: [['iris', 'Ele só tinha medo do fim. A voz não. A voz quer que acabe.']] },
  { nome: 'O Bosque Faminto', theme: 'bosque', lvl: 10, tipo: 'caca', alvo: 3, conta: 'Arautos', meta: 'Caça os três arautos de Cernos', sinopse: 'Cernos engoliu o quarto pedaço, e o bosque apodrece à volta dele. Só sai da toca se lhe matarem os arautos.', bencao: 'Brasa da Raiz', da: '+20% de cargas de frasco e +5% de velocidade', stats: { frasco: 20, mov: 5 },
    inicio: [['iris', 'Três arautos guardam a toca de Cernos. Segue a seta e caça-os.']], passo: [['iris', 'Um a menos. O chão tremeu.'], ['cinza', 'Volta para trás. Lá fora já não há ninguém para aquecer.']], guarda: ['Cernos', 'Tenho fome. Tenho tanta fome.'], fim: [['iris', 'Estão os quatro. E eu já sei de quem é a voz: Aurel, o primeiro que guardou esta fogueira.']] },
  { nome: 'A Última Brasa', theme: 'cripta', lvl: 13, tipo: 'piras', alvo: 3, conta: 'Piras', meta: 'Acende as três piras e enfrenta Aurel', sinopse: 'Aurel guardou o fogo mil anos à espera de quem o rendesse. Ninguém veio. Agora quer que tudo descanse, a começar pelo fogo.', bencao: 'A Última Brasa', da: '+2 pontos de passivas e o Coração da Última Brasa', pontos: 2, vazio: true,
    inicio: [['iris', 'Cada pira que acenderes acorda uma memória dele. A terceira acorda-o a ele.']], passo: [['cinza', 'A Matriarca pediu-me calor. Eu dei-lho.'], ['cinza', 'O Rei pediu-me tempo. Também lho dei.']], guarda: ['Aurel', 'Mil anos a soprar uma brasa. Deixa-a dormir.'], fim: [['Aurel', 'Está quente. Já me tinha esquecido.'], ['iris', 'A fogueira pegou. Agora é tua, e não a guardas sem companhia.']] }
];
G.tierDe = l => { let t = 1; while (G.monsterLevel(t + 1) <= l) t++; return t; };

// ---------------------------------------------------------------- fendas
G.THEMES = [
  { id: 'cripta', name: 'Cripta Afundada', floor: 0x5b5450, wall: 0x443c3a, top: 0x15110f, fog: 0x0c0a0c, light: 0xffa050, amb: 0x5a5470, prop: 'osso', boss: 'matriarca', mons: { esqueleto: 28, arqueiro: 16, carnical: 14, espectro: 8, inchado: 8, coveiro: 11, morcego: 19 } },
  { id: 'forja', name: 'Forja Morta', floor: 0x54403a, wall: 0x4a2c22, top: 0x160a07, fog: 0x120604, light: 0xff5a20, amb: 0x7a4438, prop: 'brasa', boss: 'carrasco', mons: { esqueleto: 14, brutamontes: 11, xama: 13, inchado: 9, carnical: 12, diabrete: 24, escoria: 15 } },
  { id: 'gelo', name: 'Catedral de Gelo', floor: 0x5c7080, wall: 0x3f5566, top: 0x0c141b, fog: 0x060c12, light: 0x7fd0ff, amb: 0x5a7a9c, prop: 'cristal', boss: 'rei', mons: { espectro: 22, esqueleto: 16, arqueiro: 14, brutamontes: 6, lobo: 26, guarda: 16 } },
  { id: 'bosque', name: 'Bosque Apodrecido', floor: 0x4c5236, wall: 0x37402a, top: 0x0b0f08, fog: 0x070a06, light: 0xb0e060, amb: 0x5c6a4c, prop: 'cogumelo', boss: 'cervo', mons: { carnical: 20, inchado: 13, xama: 12, arqueiro: 9, espectro: 6, brutamontes: 5, javali: 20, raizeiro: 14 } }
];
G.MAP_MODS = [
  { id: 'vida', text: 'Os inimigos têm +35% de Vida', life: .35, bonus: 22 }, { id: 'dano', text: 'Os inimigos causam +25% de dano', dmg: .25, bonus: 24 },
  { id: 'vel', text: 'Os inimigos são 20% mais rápidos', speed: .2, bonus: 20 }, { id: 'elites', text: 'Há mais 60% de grupos de elite', elites: .6, bonus: 18 },
  { id: 'densa', text: 'Há mais 35% de inimigos', density: .35, bonus: 14 }, { id: 'res', text: 'Tens -20% a todas as resistências', res: 20, bonus: 24 },
  { id: 'cura', text: 'Curas-te 40% menos', heal: .4, bonus: 22 }, { id: 'recurso', text: 'As habilidades custam +25%', cost: .25, bonus: 16 },
  { id: 'escuro', text: 'A tua luz alcança metade', dark: 1, bonus: 12 }, { id: 'guardiao', text: 'O guardião tem o dobro da Vida e larga mais um lendário', boss: 1, bonus: 20 }
];
G.rollRoutes = tier => {
  const n = [G.clamp(Math.floor(tier / 5), 0, 1), G.clamp(1 + Math.floor(tier / 4), 1, 3), G.clamp(2 + Math.floor(tier / 4), 2, 5)];
  const themes = [...G.THEMES].sort(() => Math.random() - .5);
  return n.map((c, i) => {
    const mods = [...G.MAP_MODS].sort(() => Math.random() - .5).slice(0, c).map(m => m.id);
    return { tier, theme: themes[i].id, mods, bonus: mods.reduce((s, id) => s + G.MAP_MODS.find(m => m.id === id).bonus, 0) };
  });
};
