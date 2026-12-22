// A árvore de passivas: três anéis ligados por raios, com constelações entre eles.
// É gerada, mas sempre igual, porque os ids das escolhas ficam gravados no personagem.
(() => {
  const STAT = G.STAT_TEXT = {
    str: v => `+${v} de Força`, dex: v => `+${v} de Destreza`, int: v => `+${v} de Inteligência`,
    vida: v => `+${v} de Vida`, vidaPct: v => `+${v}% de Vida máxima`, defPct: v => `+${v}% de armadura, evasão e escudo`,
    dano: v => `${v > 0 ? '+' : ''}${v}% de dano`, dFis: v => `+${v}% de dano Físico`, dFogo: v => `+${v}% de dano de Fogo`, dGelo: v => `+${v}% de dano de Gelo`, dRaio: v => `+${v}% de dano de Raio`,
    dCorpo: v => `+${v}% de dano corpo a corpo`, dArea: v => `+${v}% de dano em área`, dProj: v => `+${v}% de dano de projéteis`, dInv: v => `+${v}% de dano de invocações`,
    crit: v => `+${v}% de probabilidade crítica`, critD: v => `+${v}% de dano crítico`, vel: v => `+${v}% de velocidade de ataque e feitiço`, mov: v => `+${v}% de velocidade de movimento`,
    cdr: v => `${v}% de redução de recarga`, custo: v => `-${v}% de custo de recurso`, resRegen: v => `+${v} de recurso por segundo`, resMax: v => `+${v} de recurso máximo`,
    regenPct: v => `Regenera ${v}% da Vida por segundo`, leech: v => `${v}% do dano recuperado como Vida`, area: v => `+${v}% de raio de efeito`, elite: v => `+${v}% de dano a elites`,
    execute: v => `+${v}% de dano a inimigos abaixo de 35% de Vida`, rAll: v => `+${v}% a todas as resistências`, bloqueio: v => `+${v}% de probabilidade de bloquear`, dur: v => `+${v}% de duração`,
    frasco: v => `+${v}% de cargas de frasco`, espinhos: v => `Devolve ${v}% do dano corpo a corpo sofrido`, more: v => `${v}% mais dano`, queima: v => `+${v}% de dano de incêndio`
  };
  // [nome do notável, efeito de cada nó pequeno, efeito do notável]
  const SECT = {
    guerreiro: { ang: 150, attr: 'str', clusters: [
      ['Sangue Espesso', { vidaPct: 3 }, { vidaPct: 9, regenPct: .6 }], ['Pele de Ferro', { defPct: 7 }, { defPct: 22, bloqueio: 6 }], ['Braço do Ferreiro', { dFis: 6 }, { dFis: 18, area: 6 }],
      ['Raiva Funda', { resMax: 4 }, { resMax: 20, custo: 8 }], ['Peso Morto', { dArea: 6 }, { dArea: 18, area: 10 }], ['Punho Fechado', { dCorpo: 6 }, { dCorpo: 20, vel: 4 }],
      ['Sede Antiga', { dano: 4 }, { leech: .6, dano: 10 }], ['Couraça Viva', { rAll: 3 }, { rAll: 10, vidaPct: 5 }], ['Fim de Conversa', { execute: 6 }, { execute: 25, dano: 8 }], ['Roseira Brava', { vida: 14 }, { espinhos: 60, vidaPct: 8 }]],
      keys: [['Magia de Sangue', 'As habilidades gastam Vida em vez de recurso. +30% de Vida máxima.', 'sangue', { vidaPct: 30 }], ['Técnica Resoluta', 'Nunca causas dano crítico. 55% mais dano.', 'resoluta', { more: 55 }]] },
    feiticeira: { ang: -90, attr: 'int', clusters: [
      ['Pira Interior', { dFogo: 6 }, { dFogo: 18, queima: 40 }], ['Primeira Geada', { dGelo: 6 }, { dGelo: 18, dur: 10 }], ['Céu Carregado', { dRaio: 6 }, { dRaio: 18, vel: 5 }],
      ['Poço Sem Fundo', { resRegen: .8 }, { resRegen: 4, resMax: 20 }], ['Relógio Partido', { cdr: 2 }, { cdr: 9 }], ['Véu Tecido', { defPct: 7 }, { defPct: 24, vidaPct: 4 }],
      ['Mãos Abertas', { area: 3 }, { area: 12, dArea: 12 }], ['Companhia', { dInv: 8 }, { dInv: 30, dur: 20 }], ['Língua Rápida', { vel: 2 }, { vel: 8, custo: 6 }], ['Três Verdades', { rAll: 3 }, { rAll: 8, dano: 14 }]],
      keys: [['Mente sobre Matéria', '35% do dano sofrido sai da Mana (ou outro recurso) antes da Vida.', 'mente', {}], ['Avatar do Fogo', 'Todo o teu dano passa a Fogo. 40% mais dano.', 'avatar', { more: 40 }]] },
    cacadora: { ang: 30, attr: 'dex', clusters: [
      ['Olho Frio', { crit: 1 }, { crit: 4, critD: 12 }], ['Ponta Limada', { critD: 6 }, { critD: 28 }], ['Mão Leve', { vel: 2 }, { vel: 8, mov: 3 }],
      ['Vento de Costas', { mov: 1.5 }, { mov: 8, defPct: 10 }], ['Trajetória', { dProj: 6 }, { dProj: 20, vel: 4 }], ['Passo de Gato', { defPct: 7 }, { defPct: 24 }],
      ['Presa Grande', { elite: 5 }, { elite: 20, dano: 6 }], ['Vigília Muda', { dInv: 8 }, { dInv: 30, dur: 20 }], ['Fôlego', { resRegen: .7 }, { resRegen: 3, custo: 8 }], ['Cantil Fundo', { frasco: 8 }, { frasco: 35, vidaPct: 6 }]],
      keys: [['Acrobacia', '+28% de probabilidade de esquivar tudo. As tuas defesas caem para metade.', 'acrobacia', {}], ['Canhão de Vidro', '60% mais dano. Sofres 35% mais dano.', 'vidro', { more: 60 }]] }
  };
  const nodes = [], byId = {};
  const add = (id, r, deg, o) => {
    const a = deg * Math.PI / 180, n = { id, x: Math.cos(a) * r, y: Math.sin(a) * r, links: [], ...o };
    nodes.push(n); byId[id] = n; return n;
  };
  const link = (a, b) => { if (!a.links.includes(b.id)) { a.links.push(b.id); b.links.push(a.id); } };
  const norm = d => ((d % 360) + 360) % 360;
  const attrAt = deg => { let best, bd = 999; for (const k in SECT) { let d = Math.abs(norm(deg - SECT[k].ang + 180) - 180); if (d < bd) { bd = d; best = SECT[k].attr; } } return best; };
  const small = (stats, name) => ({ type: 'small', name: name || 'Passiva', stats });
  const attrNode = deg => { const k = attrAt(deg); return small({ [k]: 8 }, { str: 'Força', dex: 'Destreza', int: 'Inteligência' }[k]); };

  const rings = [[210, 20], [430, 10], [680, 10]];
  rings.forEach(([r, step], i) => {
    for (let d = 0; d < 360; d += step) add(`r${i}_${norm(d + 10)}`, r, d + 10, attrNode(d + 10));
    for (let d = 0; d < 360; d += step) link(byId[`r${i}_${norm(d + 10)}`], byId[`r${i}_${norm(d + 10 + step)}`]);
  });
  const ringNode = (i, deg) => byId[`r${i}_${norm(deg)}`];
  const spoke = (i, deg) => {
    const r0 = rings[i][0], r1 = rings[i + 1][0];
    const a = add(`s${i}a_${norm(deg)}`, r0 + (r1 - r0) / 3, deg, attrNode(deg)), b = add(`s${i}b_${norm(deg)}`, r0 + (r1 - r0) * 2 / 3, deg, attrNode(deg));
    link(ringNode(i, deg), a); link(a, b); link(b, ringNode(i + 1, deg));
  };
  const cluster = (id, r, deg, from, [name, sm, big]) => {
    const a = deg * Math.PI / 180, cx = Math.cos(a) * r, cy = Math.sin(a) * r, ring = [];
    for (let k = 0; k < 5; k++) { // k=0 fica virado para o anel de onde se entra
      const back = Math.atan2(from.y - cy, from.x - cx) + k * Math.PI * 2 / 5;
      const n = { id: `${id}_${k}`, x: cx + Math.cos(back) * 46, y: cy + Math.sin(back) * 46, links: [], ...small(sm, name) };
      nodes.push(n); byId[n.id] = n; ring.push(n);
    }
    ring.forEach((n, k) => link(n, ring[(k + 1) % 5]));
    const c = { id: `${id}_n`, x: cx, y: cy, links: [], type: 'notable', name, stats: big };
    nodes.push(c); byId[c.id] = c; link(c, ring[2]); link(c, ring[3]); link(from, ring[0]);
  };
  G.TREE_START = {};
  for (const cls in SECT) {
    const S = SECT[cls], A = S.ang;
    const st = add('start_' + cls, 80, A, { type: 'start', name: G.CLASSES[cls].name, stats: {} });
    G.TREE_START[cls] = st.id;
    const mid = add('in_' + cls, 145, A, attrNode(A)); link(st, mid); link(mid, ringNode(0, A));
    [-40, 0, 40].forEach(d => spoke(0, A + d)); [-20, 20, 60].forEach(d => spoke(1, A + d));
    let c = 0; const next = () => S.clusters[c++];
    [-20, 20, 60].forEach(d => cluster(`${cls}_${c}`, 322, A + d, ringNode(0, A + d), next()));
    [-40, 0, 40].forEach(d => cluster(`${cls}_${c}`, 556, A + d, ringNode(1, A + d), next()));
    [-40, -10, 20, 50].forEach(d => cluster(`${cls}_${c}`, 805, A + d, ringNode(2, A + d), next()));
    [-25, 35].forEach((d, i) => {
      const [name, desc, flag, stats] = S.keys[i], base = ringNode(2, A + (i ? 40 : -30));
      const deg = A + (i ? 35 : -25), p = add(`k${cls}${i}a`, 780, deg, attrNode(deg)), q = add(`k${cls}${i}b`, 870, deg, attrNode(deg));
      const k = add(`k${cls}${i}`, 965, deg, { type: 'key', name, desc, flag, stats });
      link(base, p); link(p, q); link(q, k);
    });
  }
  G.TREE = nodes; G.TREE_BY_ID = byId;
  G.statLines = stats => Object.entries(stats).map(([k, v]) => (STAT[k] || (x => `${k} ${x}`))(v));

  G.passivePoints = hero => hero.level - 1 + (hero.bonusPoints || 0) - hero.passives.length;
  G.canAllocate = (hero, id) => {
    if (hero.passives.includes(id) || byId[id].type === 'start') return false;
    return byId[id].links.some(l => l === G.TREE_START[hero.cls] || hero.passives.includes(l));
  };
  // Caminho mais curto desde o que já tens até ao nó, para se poder clicar longe.
  G.pathTo = (hero, id) => {
    const own = new Set([G.TREE_START[hero.cls], ...hero.passives]);
    if (own.has(id)) return [];
    const prev = { [id]: null }, q = [id];
    while (q.length) {
      const c = q.shift();
      for (const l of byId[c].links) {
        if (l in prev || (byId[l].type === 'start' && !own.has(l))) continue;
        prev[l] = c;
        if (own.has(l)) { const out = []; let x = c; while (x) { out.push(x); x = prev[x]; } return out; }
        q.push(l);
      }
    }
    return null;
  };
  // Só se pode tirar um nó se os restantes continuarem ligados ao início.
  G.canRefund = (hero, id) => {
    if (!hero.passives.includes(id)) return false;
    const left = new Set(hero.passives.filter(p => p !== id)), seen = new Set([G.TREE_START[hero.cls]]), q = [...seen];
    while (q.length) for (const l of byId[q.shift()].links) if (left.has(l) && !seen.has(l)) { seen.add(l); q.push(l); }
    return seen.size === left.size + 1;
  };
})();
