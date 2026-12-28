// Gerar, nomear e transformar itens.
(() => {
  let uid = Date.now() % 1e9;
  G.newUid = () => ++uid;
  const RARE_A = ['Sina', 'Pranto', 'Fúria', 'Vigília', 'Promessa', 'Fome', 'Sombra', 'Jura', 'Ruína', 'Febre', 'Memória', 'Culpa', 'Guarda', 'Marca'];
  const RARE_B = ['da Cinza', 'do Corvo', 'do Afogado', 'da Última Hora', 'do Carrasco', 'da Neve Negra', 'do Exílio', 'da Víbora', 'do Penitente', 'do Trovão', 'da Raiz', 'sem Nome'];
  const isP = a => G.AFFIXES[a.id].t === 'p';
  G.affixText = a => a.text || G.AFFIXES[a.id].fmt(a.v, a);

  const valueOf = (def, tier, roll, ilvl) => {
    const f = G.TIERS.find(t => t.t === tier).f, base = G.lerp(def.min, def.max, roll) * f;
    const v = def.scale === 'pow' ? base * Math.pow(G.power(ilvl), .9) : base;
    return def.min < 3 && def.scale === 'pow' ? Math.max(.1, Math.round(v * 10) / 10) : Math.max(1, Math.round(v));
  };
  G.affixRange = (a, ilvl) => { const d = G.AFFIXES[a.id]; return [valueOf(d, a.tier, 0, ilvl), valueOf(d, a.tier, 1, ilvl)]; };

  const rollAffix = (item, cls, limit = 3) => {
    const p = item.affixes.filter(isP).length, s = item.affixes.length - p;
    const have = new Set(item.affixes.map(a => a.id));
    const pool = Object.values(G.AFFIXES).filter(d => (d.slots === '*' || d.slots.includes(item.slot)) && !have.has(d.id) && (d.t === 'p' ? p < limit : s < limit));
    if (!pool.length) return null;
    const d = G.weighted(pool, x => x.w), tiers = G.TIERS.filter(t => t.ilvl <= item.ilvl);
    const tier = G.weighted(tiers, t => 1 + (6 - t.t) * .6).t, roll = Math.random();
    const a = { id: d.id, tier, roll, v: valueOf(d, tier, roll, item.ilvl) };
    if (d.id === 'skill') a.skill = G.pick(G.classSkills(cls).filter(k => k.mult > 0)).id;
    item.affixes.push(a);
    return a;
  };
  const sortAffixes = it => it.affixes.sort((a, b) => isP(b) - isP(a));

  const baseName = (slot, cls, ilvl) => {
    if (slot === 'arma') return G.CLASSES[cls].weapon;
    if (slot === 'mao') return G.CLASSES[cls].off;
    return G.BASE_NAMES[slot][Math.min(2, Math.floor(ilvl / 20))];
  };

  G.rollRarity = (ilvl, mf = 0, boost = 1) => {
    const m = (1 + mf / 100) * boost;
    const w = { normal: 52, magico: 34, raro: 10.5 * m, lendario: ilvl >= 3 ? .85 * m : 0, conjunto: ilvl >= 6 ? 1.6 * m : 0 };
    return G.weighted(Object.keys(w), k => w[k]);
  };

  G.makeItem = ({ ilvl = 1, cls, slot, rarity, mf = 0, boost = 1, legend, set }) => {
    rarity = rarity || G.rollRarity(ilvl, mf, boost);
    if (legend) { rarity = 'lendario'; slot = G.LEGENDS[legend].slot; }
    if (rarity === 'conjunto' && slot && !G.SLOTS[slot].set) rarity = 'lendario';
    if (rarity === 'lendario' && !legend) {
      const pool = Object.values(G.LEGENDS).filter(l => !l.hist && (!l.cls || l.cls === cls) && (!slot || l.slot === slot));
      if (pool.length) { legend = G.weighted(pool, l => l.cls ? 2 : 1).id; slot = G.LEGENDS[legend].slot; } else rarity = G.SLOTS[slot].set && ilvl >= 6 ? 'conjunto' : 'raro';
    }
    if (rarity === 'conjunto') {
      // own(set) diz que lugares já tens: o saque puxa para o conjunto começado e para as peças em falta
      const own = G.ownedPieces ? G.ownedPieces() : {}, has = (s, k) => own[s] && own[s].has(k);
      set = set || G.weighted(Object.values(G.SETS).filter(s => s.cls === cls), s => { const n = own[s.id] ? own[s.id].size : 0; return n < 6 ? 1 + n : 1.5; }).id; // um conjunto já completo deixa de puxar, para o outro ter vez
      slot = slot || G.weighted(Object.keys(G.SETS[set].pieces), k => has(set, k) ? 1 : 3);
    }
    slot = slot || G.weighted(Object.keys(G.SLOTS), s => s === 'arma' ? 1.6 : s === 'anel' ? 1.4 : 1);
    const it = { uid: G.newUid(), slot, cls, rarity, ilvl, affixes: [], base: baseName(slot, cls, ilvl) };
    const strong = rarity === 'lendario' || rarity === 'conjunto' ? 1.15 : 1;
    if (slot === 'arma') it.dmg = Math.round(9 * G.power(ilvl) * strong * G.rand(.92, 1.08) * 10) / 10;
    if (G.SLOTS[slot].def) {
      it.defType = G.CLASSES[cls].defense;
      it.def = Math.round({ armor: 9, evasion: 10, es: 5.5 }[it.defType] * G.power(ilvl) * G.SLOTS[slot].def * strong * G.rand(.9, 1.1));
    }
    if (legend) { it.legend = legend; it.name = G.LEGENDS[legend].name; }
    if (set) { it.set = set; it.name = G.SETS[set].pieces[slot]; }
    const n = { normal: 0, magico: G.randi(1, 2), raro: G.randi(4, 6), lendario: 4, conjunto: 4 }[rarity];
    if (rarity === 'magico') { rollAffix(it, cls, 1); if (n > 1) rollAffix(it, cls, 1); } else for (let i = 0; i < n; i++) rollAffix(it, cls);
    // Os itens que mandam na build trazem sempre dano da habilidade que pedem.
    const want = legend ? G.LEGENDS[legend].skill : set ? G.SETS[set].skills[0] : null;
    if (want && G.SKILLS[want].mult > 0) for (const a of it.affixes) if (a.id === 'skill') a.skill = want;
    if (rarity === 'raro') it.name = G.pick(RARE_A) + ' ' + G.pick(RARE_B);
    sortAffixes(it);
    return it;
  };
  G.itemName = it => it.name || it.base + (it.rarity === 'magico' ? ' ' + (it.affixes[0] ? 'de ' + { p: 'Vigor', s: 'Astúcia' }[G.AFFIXES[it.affixes[0].id].t] : '') : '');
  G.sellValue = it => Math.round((3 + it.ilvl * 1.6) * [1, 2.5, 6, 25, 25][G.RARITY[it.rarity].order]);

  // Reforjar: o mesmo item, as mesmas propriedades e a mesma sorte, com a força de um nível superior.
  G.reforge = (it, ilvl) => {
    if (it.ilvl >= ilvl) return false; const k = G.power(ilvl) / G.power(it.ilvl);
    if (it.dmg) it.dmg = Math.round(it.dmg * k * 10) / 10; if (it.def) it.def = Math.round(it.def * k);
    for (const a of it.affixes) { const d = G.AFFIXES[a.id], bend = a.v / valueOf(d, a.tier, a.roll, it.ilvl); a.v = Math.max(.1, Math.round(valueOf(d, a.tier, a.roll, ilvl) * bend * 10) / 10); if (a.v >= 10) a.v = Math.round(a.v); }
    it.ilvl = ilvl; return true;
  };
  G.reforgeCost = (it, ilvl) => 4 + Math.ceil((ilvl - it.ilvl) * .5);

  // ------------------------------------------------------------ criação com orbes
  const bad = msg => ({ ok: false, msg }), good = msg => ({ ok: true, msg });
  G.craft = (orb, it, cls) => {
    if (it.corrupt) return bad('Este item está corrompido e já não muda.');
    const p = it.affixes.filter(isP).length, s = it.affixes.length - p;
    switch (orb) {
      case 'transmuta': if (it.rarity !== 'normal') return bad('Só funciona em itens normais.'); it.rarity = 'magico'; rollAffix(it, cls, 1); return good('O item é agora mágico.');
      case 'amplia': if (it.rarity !== 'magico') return bad('Só funciona em itens mágicos.'); if (!rollAffix(it, cls, 1)) return bad('Este item já tem duas propriedades.'); sortAffixes(it); return good('Propriedade nova.');
      case 'regio': if (it.rarity !== 'magico') return bad('Só funciona em itens mágicos.'); it.rarity = 'raro'; it.name = G.pick(RARE_A) + ' ' + G.pick(RARE_B); rollAffix(it, cls); sortAffixes(it); return good('O item é agora raro.');
      case 'alquimia': if (it.rarity !== 'normal') return bad('Só funciona em itens normais.'); it.rarity = 'raro'; it.name = G.pick(RARE_A) + ' ' + G.pick(RARE_B); for (let i = 0; i < 4; i++) rollAffix(it, cls); sortAffixes(it); return good('O item é agora raro.');
      case 'exaltado': if (it.rarity !== 'raro') return bad('Só funciona em itens raros.'); if (p + s >= 6 || !rollAffix(it, cls)) return bad('Não há espaço para mais propriedades.'); sortAffixes(it); return good('Propriedade nova.');
      case 'caos': {
        if (it.rarity !== 'raro') return bad('Só funciona em itens raros.');
        it.affixes.splice(G.randi(0, it.affixes.length - 1), 1); rollAffix(it, cls); sortAffixes(it); return good('Uma propriedade saiu, outra entrou.');
      }
      case 'divino':
        if (!it.affixes.length) return bad('Este item não tem valores para sortear.');
        for (const a of it.affixes) if (!a.text) { a.roll = Math.random(); a.v = valueOf(G.AFFIXES[a.id], a.tier, a.roll, it.ilvl); }
        return good('Valores sorteados de novo.');
      case 'vaal': {
        it.corrupt = true;
        const r = Math.random(), scale = f => { for (const a of it.affixes) a.v = Math.max(.1, Math.round(a.v * f * (a.v < 10 ? 10 : 1)) / (a.v < 10 ? 10 : 1)); };
        if (r < .3) { it.implicit = G.pick([{ stats: { more: 10 }, text: '10% mais dano' }, { stats: { rAll: 15 }, text: '+15% a todas as resistências' }, { stats: { cdr: 10 }, text: '10% de redução de recarga' }, { stats: { vidaPct: 14 }, text: '+14% de Vida máxima' }, { stats: { crit: 7 }, text: '+7% de probabilidade crítica' }]); return good('A corrupção deixou uma marca poderosa.'); }
        if (r < .55 && it.affixes.length) { scale(1.25); return good('Os valores cresceram 25%.'); }
        if (r < .75 && it.affixes.length) { scale(.7); return good('Os valores encolheram 30%.'); }
        return good('Corrompido. Nada mudou.');
      }
    }
    return bad('Este orbe não se usa em itens.');
  };
})();
