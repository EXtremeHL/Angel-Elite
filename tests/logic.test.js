// node cinza-eterna/tests/logic.test.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
for (const f of ['data', 'tree', 'items', 'stats']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../js/' + f + '.js'), 'utf8'), { filename: f });
const test = (n, f) => { try { f(); console.log('ok  ', n); } catch (e) { console.log('FALHOU', n, '\n', e.stack); process.exitCode = 1; } };
const wear = (h, set, n) => Object.keys(G.SETS[set].pieces).slice(0, n).forEach(s => h.equip[s] = G.makeItem({ ilvl: 30, cls: h.cls, rarity: 'conjunto', set, slot: s }));

test('referências: lendários e conjuntos apontam para habilidades da própria classe', () => {
  for (const l of Object.values(G.LEGENDS)) if (l.skill) assert.equal(G.SKILLS[l.skill].cls, l.cls, l.id);
  for (const s of Object.values(G.SETS)) { for (const k of s.skills) assert.equal(G.SKILLS[k].cls, s.cls); assert.equal(Object.keys(s.pieces).length, 6); }
  for (const c in G.CLASSES) assert.equal(G.classSkills(c).length, 8);
});
test('todos os suportes servem em pelo menos uma habilidade de cada classe, ou são específicos', () => {
  for (const s of Object.values(G.SUPPORTS)) assert(Object.values(G.SKILLS).some(k => G.supportFits(s, k)), s.id);
});
test('árvore: ids únicos, tudo ligado, nada sobreposto', () => {
  assert.equal(new Set(G.TREE.map(n => n.id)).size, G.TREE.length);
  const seen = new Set([G.TREE[0].id]), q = [G.TREE[0].id];
  while (q.length) for (const l of G.TREE_BY_ID[q.shift()].links) if (!seen.has(l)) { seen.add(l); q.push(l); }
  assert.equal(seen.size, G.TREE.length);
  for (let i = 0; i < G.TREE.length; i++) for (let j = i + 1; j < G.TREE.length; j++) { const d = Math.hypot(G.TREE[i].x - G.TREE[j].x, G.TREE[i].y - G.TREE[j].y); assert(d > 24, `${G.TREE[i].id} ${G.TREE[j].id} ${d}`); }
  console.log('     nós:', G.TREE.length);
});
test('árvore: caminho, reembolso e desconexão', () => {
  const h = G.newHero('x', 'feiticeira'), key = G.TREE.find(n => n.type === 'key').id, p = G.pathTo(h, key);
  for (const id of p) { assert(G.canAllocate(h, id)); h.passives.push(id); }
  assert(h.passives.includes(key)); assert(!G.canRefund(h, p[0])); assert(G.canRefund(h, key));
});
test('itens: limites de propriedades em 20000 sorteios', () => {
  for (let i = 0; i < 20000; i++) {
    const cls = G.pick(Object.keys(G.CLASSES)), it = G.makeItem({ ilvl: G.randi(1, 80), cls, mf: 900 });
    const p = it.affixes.filter(a => G.AFFIXES[a.id].t === 'p').length;
    assert(p <= 3 && it.affixes.length - p <= 3); assert(it.affixes.every(a => a.v > 0 && G.affixText(a)));
    assert(!it.legend || !G.LEGENDS[it.legend].cls || G.LEGENDS[it.legend].cls === cls); assert(G.itemName(it));
    assert.equal(it.rarity === 'conjunto', !!it.set); assert.equal(it.rarity === 'lendario', !!it.legend);
  }
});
test('orbes: cada um só aceita o que deve, e corrompido não muda', () => {
  const mk = r => G.makeItem({ ilvl: 40, cls: 'guerreiro', slot: 'arma', rarity: r });
  let it = mk('normal'); assert(!G.craft('caos', it, 'guerreiro').ok); assert(G.craft('transmuta', it, 'guerreiro').ok); assert.equal(it.rarity, 'magico');
  assert(G.craft('amplia', it, 'guerreiro').ok); assert(!G.craft('amplia', it, 'guerreiro').ok); assert(G.craft('regio', it, 'guerreiro').ok); assert.equal(it.affixes.length, 3);
  while (G.craft('exaltado', it, 'guerreiro').ok); assert.equal(it.affixes.length, 6);
  assert(G.craft('caos', it, 'guerreiro').ok); assert.equal(it.affixes.length, 6);
  assert(G.craft('vaal', it, 'guerreiro').ok); assert(!G.craft('divino', it, 'guerreiro').ok);
});
test('reforjar: fica igual a um item desse nível com a mesma sorte', () => {
  for (let i = 0; i < 300; i++) { const it = G.makeItem({ ilvl: 10, cls: 'cacadora', rarity: 'lendario' }), n = it.affixes.length, d = it.dmg || it.def || 0; assert(G.reforge(it, 50)); assert.equal(it.ilvl, 50); assert.equal(it.affixes.length, n); assert(!d || (it.dmg || it.def) > d * 5); assert(!G.reforge(it, 50)); for (const a of it.affixes) { const r = G.affixRange(a, 50); assert(a.v >= r[0] - 1 && a.v <= r[1] + 1, a.id + ' ' + a.v + ' ' + r); } }
});
test('conjunto: 6 peças multiplicam a habilidade certa e só essa', () => {
  const h = G.newHero('x', 'feiticeira'); h.level = 30; wear(h, 'cometa', 5);
  assert.equal(G.compute(h).skillMore.meteoro || 1, 1); wear(h, 'cometa', 6);
  const S = G.compute(h); assert.equal(S.skillMore.meteoro, 6); assert(!S.skillMore.bolafogo);
  assert(S.flags.has('com2') && S.flags.has('com4') && S.flags.has('com6'));
  const d = G.demands(S, h); assert.equal(d[0].skill, 'meteoro'); assert(!d[0].onBar);
});
test('Grandeza Régia tira uma peça ao requisito', () => {
  const h = G.newHero('x', 'guerreiro'); h.level = 30; wear(h, 'vendaval', 5); h.equip.anel1 = G.makeItem({ ilvl: 30, cls: 'guerreiro', legend: 'regia' });
  assert(G.compute(h).flags.has('vend6'));
});
test('relicário: o poder conta sem o item vestido', () => {
  const h = G.newHero('x', 'guerreiro'); h.relicOn.arma = 'ciclone'; assert(G.compute(h).flags.has('ciclone')); assert.equal(G.compute(h).skillMore.redemoinho, 2.5);
});
test('suportes: só mexem na habilidade onde estão', () => {
  const h = G.newHero('x', 'cacadora'), a = G.compute(h); h.skills.tiro.sup = ['multi']; const b = G.compute(h);
  assert.equal(b.info.tiro.projs, 2); assert(b.info.tiro.dmg < a.info.tiro.dmg); assert.equal(b.info.multitiro.dmg, a.info.multitiro.dmg);
});
test('curva: uma build de conjunto mata, uma sem conjunto sofre', () => {
  for (const [cls, set, sk] of [['guerreiro', 'vendaval', 'redemoinho'], ['guerreiro', 'montanha', 'terramoto'], ['feiticeira', 'cometa', 'meteoro'], ['feiticeira', 'inverno', 'orbe'], ['cacadora', 'predador', 'multitiro'], ['cacadora', 'profana', 'multitiro']])
    for (const lvl of [1, 10, 20, 30, 45, 60]) {
      const h = G.newHero('x', cls); h.level = lvl; h.bar[0] = sk; if (set === 'predador') h.bar[1] = 'sentinela'; const r = lvl < 10 ? 'magico' : 'raro';
      for (const e of G.EQUIP) h.equip[e] = G.makeItem({ ilvl: lvl, cls, slot: G.slotOf(e), rarity: r });
      h.skills[sk].lvl = Math.min(20, 1 + Math.floor(lvl / 3)); h.skills[sk].sup = ['brutal', 'letal', 'ifogo'].slice(0, 1 + lvl / 12 | 0); h.skills[sk].sockets = 5;
      const raw = G.compute(h).info[sk], life = G.monsterLife(lvl); let six = '';
      if (lvl >= 20) { Object.keys(G.SETS[set].pieces).forEach(s => h.equip[s] = G.makeItem({ ilvl: lvl, cls, rarity: 'conjunto', set, slot: s })); six = (life / G.compute(h).info[sk].dps).toFixed(2); }
      assert(lvl > 30 || life / raw.dps < 6, 'raro demora demais'); assert(!six || +six < life / raw.dps / 2, set + ' completo não compensa');
      const S = G.compute(h); console.log(`     ${set.padEnd(9)} nv ${String(lvl).padStart(2)}  segundos por inimigo: raro ${(life / raw.dps).toFixed(2)}  conjunto ${six || '-'}  vida ${S.life}+${S.es} golpes ${((S.life + S.es) / (G.monsterDamage(lvl) * (1 - S.mitig))).toFixed(0)}`);
    }
});
