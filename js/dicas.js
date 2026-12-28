// Dicas para quem começa: um cartão de cada vez, só quando faz falta, e some-se quando fizeres o que ele diz.
// Cada personagem lembra-se das que já viu. Desligam-se nas opções ou no próprio cartão.
(() => {
  const g = G.game, U = G.ui, el = document.querySelector('#dica'), pad = () => G.pad && G.pad.on, toque = () => document.body.classList.contains('touch'), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const k = (a, t) => toque() ? `<b>${t}</b>` : `<kbd>${U.keyHtml(a)}</kbd>`, andar = () => pad() ? 'o manípulo esquerdo' : toque() ? 'o dedo na metade esquerda do ecrã' : G.opt.mover === 1 ? ['cima', 'esq', 'baixo', 'dir'].map(a => `<kbd>${U.keyHtml(a)}</kbd>`).join('') : 'o botão esquerdo do rato', rift = () => g.z.kind === 'rift', perto = f => g.z.objs.find(o => !o.used && f(o) && D(o, g.p) < 9), sk = i => g.hero.bar[i] && G.SKILLS[g.hero.bar[i]].name;
  let rolou = false, bebeu = false; G.on('sfx', n => { if (n === 'roll') rolou = true; if (n === 'flask') bebeu = true; });
  // [id, só para principiantes, quando aparece, texto, quando está feito (sem isto, dura o tempo indicado)]
  const L = [
    ['vida', 1, () => rift() && g.p.life > 0 && g.p.life < g.S.life * .55 && g.p.flasks[0] >= 20, () => `Perdeste Vida. ${k('vida', 'O frasco vermelho')} bebe o frasco. Ele volta a encher com cada inimigo que matas.`, () => bebeu || g.p.life > g.S.life * .9],
    ['guardiao', 1, () => g.z.boss && g.z.boss.hp > 0, () => 'O guardião pinta de vermelho o chão onde vai bater. Sai de lá e bate-lhe a seguir: a barra amarela por baixo da Vida dele enche-se, e quando fica cheia ele pára.', 16],
    ['fim', 1, () => rift() && !g.z.hist && g.z.done, () => `Fenda fechada. Apanha o que caiu e entra no portal azul para voltares ao Santuário.`, () => !rift()],
    ['ladrao', 0, () => rift() && g.z.mons.some(m => m.id === 'ladrao' && m.awake && m.hp > 0), () => 'O Ladrão de Cinza foge com um saco de saque. Larga ouro a cada golpe; apanha-o antes que abra o portal.', () => !g.z.mons.some(m => m.id === 'ladrao' && m.hp > 0)],
    ['maldito', 0, () => rift() && perto(o => o.kind === 'maldito'), () => 'Um altar amaldiçoado. Se lhe tocares, os inimigos batem 30% mais até ao fim da fenda e o saque vem com mais 60% de raridade. Podes deixá-lo em paz.', 12],
    ['evento', 0, () => rift() && perto(o => o.kind === 'evento' && /^(Arca Selada|Armas|Armaduras|Joias)$/.test(o.label)), () => g.z.objs.some(o => o.kind === 'evento' && o.label === 'Arca Selada' && D(o, g.p) < 14) ? 'Uma arca selada numa sala vazia. Vale a pena, mas prepara-te antes de lhe tocares.' : 'Uma sala do tesouro. Mata os guardas e escolhe uma das três arcas; as outras duas desfazem-se.', 10],
    ['altar', 1, () => rift() && perto(o => o.kind === 'shrine'), () => `Os altares de cor dão-te um poder durante 30 segundos. ${k('interagir', 'Toca')} ${toque() ? 'no altar, ou no botão que aparece,' : 'ou um clique'} para o usar.`, () => ['poder', 'pressa', 'fonte', 'pedra'].some(b => g.p.buffs[b]), 14],
    ['atacar', 1, () => rift() && !g.z.done, () => `${k('h1', 'O botão grande')} usa ${sk(0)}, que enche ${g.S.C.res === 'Mana' ? 'a Mana' : 'a ' + g.S.C.res}. ${k('h2', 'O seguinte')} gasta-a em ${sk(1) || 'golpes fortes'}, que fere muito mais.`, () => g.hero.kills >= 6],
    ['rolar', 1, () => rift() && g.hero.kills >= 6, () => `${k('esquiva', 'Rolar')} rola, e enquanto rolas nada te acerta. Usa-o para saíres dos círculos vermelhos.`, () => rolou, 25],
    ['saque', 1, () => !(g.z.boss && !g.z.done) && g.hero.bag.some(i => i && i.fresh), () => `Apanhaste um item. ${k('inventario', 'Inventário')} abre a mochila: uma seta verde quer dizer que é melhor do que o que trazes.`, () => U.open.inventario, 30],
    ['passiva', 1, () => !(g.z.boss && !g.z.done) && G.passivePoints(g.hero) > 0 && g.hero.level > 1, () => `Subiste de nível e tens um ponto. ${k('passivas', 'Passivas')} abre a árvore, onde o gastas.`, () => U.open.passivas || !G.passivePoints(g.hero), 30],
    ['seta', 1, () => rift() && !!g.z.guia && !g.z.boss, () => 'Segue a seta dourada: ela leva-te ao próximo objetivo da história. O texto por baixo do mapa diz o que falta.', 11],
    ['encher', 1, () => rift() && !g.z.hist && !g.z.boss && !g.z.done && g.z.prog > g.z.need * .3, () => 'A barra por baixo do mapa enche com cada morte. Quando chegar ao fim, o guardião acorda.', 12],
    ['andar', 1, () => !rift() && g.hero.maxTier === 1 && !g.hero.hist.cap, () => `Anda com ${andar()} até à <b>Crónica da Brasa</b>, à esquerda da fogueira, ${toque() ? 'e carrega em <b>Usar</b>' : 'e abre-a'} para começar a história. O <b>Portal das Fendas</b>, ao fundo, é o combate livre.`, () => rift()],
    ['segunda', 1, () => !rift() && g.hero.maxTier > 1, () => 'Aqui podes gastar o que trouxeste: a Mercadora vende e aposta, o Relicário guarda poderes de lendários. No portal já tens um escalão mais difícil.', 20]
  ];
  let on = null, t = 0, wait = 2, html = ''; const visto = id => { g.hero.tips[id] = 1; };
  const show = h => { if (h === html) return; html = h; el.innerHTML = h ? `<p>${h}</p><div><button data-x="1">Percebi</button><button data-x="2">Sem dicas</button></div>` : ''; el.hidden = !h; document.body.classList.toggle('dica', !!h); };
  el.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b) return; if (on && g.hero) visto(on[0]); on = null; wait = 1; show(''); if (b.dataset.x === '2') { G.setOpt('dicas', false); U.toast('Dicas desligadas. Voltam a ligar-se nas opções, em Interface.'); } G.emit('sfx', 'ui'); b.blur(); });
  G.dicas = dt => {
    const h = g.hero; if (!h || !g.p || !g.z || !G.opt.dicas) { on = null; return show(''); }
    if (on) { t += dt; const [id, , quando, texto, feito, max] = on, limite = typeof feito === 'number' ? feito : max; if ((typeof feito === 'function' && t > 1.5 && feito()) || (limite && t > limite)) { visto(id); on = null; wait = .8; show(''); } else if (t > 1.5 && typeof feito === 'number' && !quando()) { on = null; show(''); } else { const urge = L.find(q => (q[0] === 'vida' || q[0] === 'guardiao') && q !== on && !h.tips[q[0]] && !(q[1] && h.tips.veterano) && q[2]()); if (urge && !['vida', 'guardiao'].includes(id)) { on = urge; t = 0; rolou = bebeu = false; } show(on[3]()); } return; }
    if ((wait -= dt) > 0) return; wait = .3; on = L.find(q => !h.tips[q[0]] && !(q[1] && h.tips.veterano) && q[2]()) || null; if (on) { t = 0; rolou = bebeu = false; show(on[3]()); }
  };
  G.on('quit', () => { on = null; show(''); }); G.dicasLista = L.map(q => q[0]);
})();
