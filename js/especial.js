// Especializações: duas por classe. Cada uma traz um poder próprio e três ramos de três nós, que se abrem por ordem.
// O herói guarda { id, b: [n, n, n] }: quantos nós tem em cada ramo.
(() => {
  // um ponto em cada um destes níveis; seis pontos dão para dois ramos completos dos três
  G.SPEC_LEVELS = [15, 20, 26, 32, 40, 50];
  const n = (name, stats) => ({ name, stats }), f = (name, flag, desc) => ({ name, flag, desc, stats: {} });
  G.SPECS = {
    baluarte: { cls: 'guerreiro', name: 'Baluarte', color: '#d8b46a', flag: 'bal', desc: 'Aguenta no meio deles e faz do escudo uma arma.', power: 'Cada bloqueio rebenta à tua volta por 30% do teu dano por segundo e dá 8 de Fúria.',
      icon: 'M8 8l16-4 16 4v15c0 11-7 17-16 22C15 40 8 34 8 23zm16 3L14 14v9c0 7 4 11 10 15 6-4 10-8 10-15v-9z', br: [
        ['Muralha', n('Guarda Alta', { bloqueio: 5 }), n('Aço Dobrado', { bloqueio: 7, defPct: 18 }), f('Pedra Viva', 'bal1', 'Também bloqueias Fogo, Gelo e Raio, com metade da probabilidade.')],
        ['Represália', n('Rebordo Afiado', { espinhos: 12 }), n('Onda de Choque', { dArea: 18, area: 8 }), f('Eco do Escudo', 'bal2', 'O rebentar do bloqueio fere mais 60% e cura-te 3% da Vida.')],
        ['Bastião', n('Fôlego Fundo', { vidaPct: 6 }), n('Sangue Quente', { vidaPct: 8, regenPct: .6 }), f('Última Linha', 'bal3', 'Acima de 70% da Vida causas mais 20% de dano. Abaixo de 35% sofres menos 35%.')]] },
    devastador: { cls: 'guerreiro', name: 'Devastador', color: '#f0603a', flag: 'dev', desc: 'Quanto mais mata, mais depressa mata.', power: 'Cada morte dá um Frenesi: +4% de dano e +1,5% de velocidade durante 5 s. Junta até 10.',
      icon: 'M24 3l6 12 13-5-5 13 8 7-12 3 1 12-11-7-11 7 1-12-12-3 8-7-5-13 13 5z', br: [
        ['Carnificina', n('Gosto a Sangue', { dFis: 12 }), n('Golpe Fundo', { crit: 4, critD: 25 }), f('Sem Limite', 'dev1', 'O Frenesi junta até 20.')],
        ['Sede', n('Mordida', { leech: .4 }), n('Pele Grossa', { vidaPct: 8, defPct: 12 }), f('Banquete', 'dev2', 'Com 10 ou mais Frenesis, cada morte cura 3% da Vida.')],
        ['Caçador de Reis', n('Mão Pesada', { dCorpo: 12 }), n('Executor', { execute: 25 }), f('Teimosia', 'dev3', 'Bater em elites e guardiões também dá Frenesi, um por segundo.')]] },
    cinzeira: { cls: 'feiticeira', name: 'Cinzeira', color: '#ff8a3a', flag: 'cin', desc: 'Põe tudo a arder e deixa o fogo fazer o resto.', power: 'Um em cada quatro acertos, de qualquer elemento, incendeia. Quem morre a arder passa o fogo a quem está perto.',
      icon: 'M26 3c2 10 14 14 14 26a16 16 0 01-32 0c0-9 6-13 8-20 4 3 5 7 5 10 4-3 6-9 5-16zM24 26c-4 4-6 7-6 10a6 6 0 0012 0c0-3-2-6-6-10z', br: [
        ['Incêndio', n('Acendalha', { dFogo: 12 }), n('Lume Alto', { queima: 50 }), f('Fornalha', 'cin1', 'Os incêndios ferem mais 60%.')],
        ['Terra Queimada', n('Cinza Quente', { dArea: 10 }), n('Labareda', { dArea: 14, area: 8 }), f('Carne em Brasa', 'cin2', 'Inimigos a arder sofrem mais 15% de dano teu.')],
        ['Fénix', n('Brasa Lenta', { resRegen: 2 }), n('Poço de Cinza', { resMax: 25, custo: 8 }), f('Renascer', 'cin3', 'Um golpe mortal deixa-te com metade da Vida e rebenta em fogo. Uma vez a cada 45 s.')]] },
    cronomante: { cls: 'feiticeira', name: 'Cronomante', color: '#8fd0ff', flag: 'cro', desc: 'Rouba tempo aos outros e gasta-o ela.', power: 'Rolar abranda o tempo durante 3 s: inimigos e projéteis andam a metade. Os guardiões só andam mais devagar. Recarga de 8 s.',
      icon: 'M10 4h28v6c0 6-6 10-9 14 3 4 9 8 9 14v6H10v-6c0-6 6-10 9-14-3-4-9-8-9-14zm6 4c0 5 5 8 8 12 3-4 8-7 8-12zm8 20c-3 3-7 6-8 12h16c-1-6-5-9-8-12z', br: [
        ['Pressa', n('Mãos Leves', { vel: 5 }), n('Relógio Certo', { cdr: 10 }), f('Tempo Roubado', 'cro1', 'Enquanto o tempo está lento, as tuas recargas correm ao dobro.')],
        ['Geada', n('Toque Frio', { dGelo: 12 }), n('Fractura', { crit: 4, critD: 25 }), f('Presa Fácil', 'cro2', 'Inimigos lentos, com frio ou gelados sofrem mais 20% de dano teu.')],
        ['Fluxo', n('Nascente', { resRegen: 2 }), n('Passo Fora do Tempo', { mov: 8, defPct: 15 }), f('Instante Longo', 'cro3', 'O tempo fica lento 5 s e devolve-te 30% da Mana.')]] },
    lobos: { cls: 'cacadora', name: 'Senhora dos Lobos', color: '#9fe8c0', flag: 'lob', desc: 'Nunca caça sozinha.', power: 'Um lobo-espírito luta contigo. Não morre, e cada mordida causa 22% do teu dano por segundo.',
      icon: 'M6 4l12 9h12L42 4l-3 18-6 9-4 13h-10l-4-13-6-9zm10 16l2 5 5-1zm16 0l-7 4 5 1zM20 34l4 4 4-4z', br: [
        ['Matilha', n('Uivo', { dInv: 14 }), n('Caça Conjunta', { dano: 12, vel: 4 }), f('Segundo Lobo', 'lob1', 'São dois lobos.')],
        ['Faro', n('Rasto Fresco', { dProj: 10 }), n('Ponto Fraco', { crit: 4, critD: 25 }), f('Marca da Presa', 'lob2', 'Quem foi mordido há menos de 4 s sofre mais 20% de dano teu.')],
        ['Laço', n('Pelo Espesso', { vidaPct: 6 }), n('Sangue Partilhado', { leech: .5, defPct: 14 }), f('Guarda-costas', 'lob3', 'O lobo leva por ti 20% do dano que sofres.')]] },
    espectral: { cls: 'cacadora', name: 'Espectro', color: '#c09aff', flag: 'esp', desc: 'Aparece, mata e já lá não está.', power: 'Rolar põe-te o Véu: durante 2 s todos os teus acertos são críticos. Recarga de 6 s.',
      icon: 'M24 3c10 0 16 7 16 17v24l-6-5-5 5-5-5-5 5-5-5-6 5V20C8 10 14 3 24 3zM17 17a4 5 0 100 10 4 5 0 000-10zm14 0a4 5 0 100 10 4 5 0 000-10z', br: [
        ['Lâmina', n('Fio Invisível', { critD: 25 }), n('Olho Clínico', { crit: 5, critD: 20 }), f('Véu Faminto', 'esp1', 'Matar durante o Véu prolonga-o 0,4 s.')],
        ['Névoa', n('Pé Ligeiro', { mov: 5 }), n('Fumo', { mov: 6, defPct: 18 }), f('Rasto de Veneno', 'esp2', 'Rolar deixa uma nuvem que envenena e atrasa quem a atravessa. Recarga de 3 s.')],
        ['Além', n('Sangue Frio', { cdr: 5 }), n('Foco', { dano: 14 }), f('Meio Morta', 'esp3', 'Durante o Véu os projéteis passam por ti e sofres menos 40% de dano.')]] }
  };
  for (const id in G.SPECS) G.SPECS[id].id = id;
  G.specsOf = cls => Object.values(G.SPECS).filter(s => s.cls === cls);
  G.specOf = h => { const s = h.spec && G.SPECS[h.spec.id]; return s && s.cls === h.cls && h.level >= G.SPEC_LEVELS[0] ? s : null; };
  const spent = h => h.spec ? h.spec.b.reduce((a, b) => a + b, 0) : 0;
  G.specPoints = h => G.SPEC_LEVELS.filter(l => l <= h.level).length - spent(h);
  G.specDue = h => h.level >= G.SPEC_LEVELS[0] && !G.specOf(h);
  // aceita qualquer coisa vinda de um ficheiro antigo ou de um código colado e devolve algo válido
  G.fixSpec = (sp, h) => {
    const s = sp && G.SPECS[sp.id]; if (!s || s.cls !== h.cls || h.level < G.SPEC_LEVELS[0]) return { id: null, b: [0, 0, 0] };
    let left = G.SPEC_LEVELS.filter(l => l <= h.level).length; return { id: s.id, b: [0, 1, 2].map(i => { const v = G.clamp((sp.b || [])[i] | 0, 0, Math.min(3, left)); left -= v; return v; }) };
  };
  G.specNodes = h => { const s = G.specOf(h); return s ? s.br.flatMap((b, i) => b.slice(1, 1 + h.spec.b[i])) : []; };
  G.specTake = (h, i) => { if (!G.specOf(h) || G.specPoints(h) < 1 || h.spec.b[i] >= 3) return false; h.spec.b[i]++; return true; };
  G.specGive = (h, i) => { if (!G.specOf(h) || h.spec.b[i] < 1) return false; h.spec.b[i]--; return true; };
})();
