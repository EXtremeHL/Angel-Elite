// Builds guardadas: equipamento, barra, suportes, passivas, especialização e relíquias, tudo trocado de uma vez.
// Os itens não se copiam: a build lembra-se de quais são e vai buscá-los onde estiverem.
(() => {
  G.MAX_BUILDS = 4;
  const where = h => { const o = {}; for (const e in h.equip) if (h.equip[e]) o[h.equip[e].uid] = ['equip', e]; h.bag.forEach((it, i) => { if (it) o[it.uid] = ['bag', i]; }); h.stash.forEach((it, i) => { if (it) o[it.uid] = ['stash', i]; }); return o; };
  G.makeBuild = (h, name) => ({
    name, equip: Object.fromEntries(G.EQUIP.filter(e => h.equip[e]).map(e => [e, { uid: h.equip[e].uid, n: G.itemName(h.equip[e]) }])), bar: [...h.bar],
    sup: Object.fromEntries(Object.entries(h.skills).filter(([, k]) => k.sup.some(Boolean)).map(([id, k]) => [id, [...k.sup]])), passives: [...h.passives], spec: { id: h.spec.id, b: [...h.spec.b] }, relicOn: { ...h.relicOn }
  });
  // um nome que diga o que ela é: o conjunto, ou a habilidade que mais dano dá
  G.buildName = (h, S) => { const st = [...S.sets].sort((a, b) => b.n - a.n)[0]; return st && st.n >= 4 ? G.SETS[st.id].name : S.best ? G.SKILLS[S.best].name : G.CLASSES[h.cls].name; };
  G.fixBuild = (b, h) => {
    if (!b || typeof b !== 'object' || !b.equip) return null; const eq = {}; for (const e of G.EQUIP) if (b.equip[e] && b.equip[e].uid) eq[e] = { uid: b.equip[e].uid, n: String(b.equip[e].n || 'Item').slice(0, 60) };
    const mine = id => G.SKILLS[id] && G.SKILLS[id].cls === h.cls, seen = new Set(); const sup = {}; for (const id in b.sup || {}) if (mine(id) && Array.isArray(b.sup[id])) sup[id] = b.sup[id].slice(0, 5).map(s => G.SUPPORTS[s] ? s : null);
    return { name: String(b.name || 'Build').slice(0, 24), equip: eq, bar: Array.from({ length: 6 }, (_, i) => { const id = (b.bar || [])[i]; if (!mine(id) || seen.has(id)) return null; seen.add(id); return id; }), sup, passives: (Array.isArray(b.passives) ? b.passives : []).filter(id => G.TREE_BY_ID[id]).slice(0, h.level - 1 + (h.bonusPoints || 0)), spec: G.fixSpec(b.spec, h), relicOn: Object.fromEntries(Object.entries(b.relicOn || {}).filter(([k, l]) => l && G.LEGENDS[l] && h.relics.includes(l) && G.relicKind(l) === k)) };
  };
  // como ficavas se a vestisses agora, sem mexer em nada
  G.viewBuild = (h, b) => {
    const at = where(h), equip = {}, missing = []; const used = new Set(Object.values(b.equip).map(x => x.uid));
    for (const e of G.EQUIP) { const w = b.equip[e]; if (!w) continue; const p = at[w.uid]; if (p) equip[e] = h[p[0]][p[1]]; else { missing.push(w.n); if (h.equip[e] && !used.has(h.equip[e].uid)) equip[e] = h.equip[e]; } } // o que se perdeu fica com o que lá está
    const skills = {}; for (const id in h.skills) skills[id] = { ...h.skills[id], sup: [...(b.sup[id] || [])] };
    const as = { ...h, equip, skills, bar: [...b.bar], passives: [...b.passives], spec: { id: b.spec.id, b: [...b.spec.b] }, relicOn: { ...b.relicOn } };
    return { as, equip, missing, S: G.compute(as) };
  };
  G.buildWorn = (h, b) => { const now = G.makeBuild(h, ''), k = x => JSON.stringify([G.EQUIP.map(e => (x.equip[e] || {}).uid || 0), x.bar, Object.keys(x.sup).sort().map(i => [i, x.sup[i].filter(Boolean)]), [...x.passives].sort(), x.spec, Object.entries(x.relicOn).filter(q => q[1]).sort()]); return k(now) === k(b); };
  // veste-a. O que sai vai para o lugar do que entrou; o que sobrar, para a mochila e depois para o baú.
  G.wearBuild = (h, b) => {
    const v = G.viewBuild(h, b), stay = new Set(Object.values(v.equip).map(i => i.uid)), bag = h.bag.map(i => i && stay.has(i.uid) ? null : i), stash = h.stash.map(i => i && stay.has(i.uid) ? null : i);
    const out = Object.values(h.equip).filter(i => i && !stay.has(i.uid)), holes = []; h.bag.forEach((i, k) => { if (i && !bag[k]) holes.push([bag, k]); }); h.stash.forEach((i, k) => { if (i && !stash[k]) holes.push([stash, k]); });
    for (const it of out) { let q = holes.shift(); if (!q) { let k = bag.indexOf(null); if (k >= 0) q = [bag, k]; else if ((k = stash.indexOf(null)) >= 0) q = [stash, k]; else return { ok: false, missing: v.missing }; } q[0][q[1]] = it; }
    h.bag = bag; h.stash = stash; h.equip = v.equip; h.bar = v.as.bar; h.passives = v.as.passives; h.spec = v.as.spec; h.relicOn = v.as.relicOn; for (const id in h.skills) h.skills[id].sup = v.as.skills[id].sup;
    for (const it of Object.values(h.equip)) delete it.fresh; return { ok: true, missing: v.missing };
  };
  // itens de que alguma build precisa: não se vendem sem querer
  G.buildItems = h => { const o = new Map(); for (const b of h.builds || []) if (b) for (const e in b.equip) o.set(b.equip[e].uid, b.name); return o; };
})();
