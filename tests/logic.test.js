// node tests/logic.test.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
for (const f of ['data', 'tree', 'especial', 'items', 'builds', 'stats']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../js/' + f + '.js'), 'utf8'), { filename: f });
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
test('conjunto: 2, 4 e 6 peças multiplicam a habilidade certa e só essa', () => {
  const h = G.newHero('x', 'feiticeira'); h.level = 30; const at = n => { wear(h, 'cometa', n); return G.compute(h); }, near = (a, b) => assert(Math.abs(a - b) < .001, `${a} em vez de ${b}`);
  assert(!at(1).skillMore.meteoro); near(at(2).skillMore.meteoro, 1.6); near(at(4).skillMore.meteoro, 3.2); near(at(5).skillMore.meteoro, 3.2); near(at(6).skillMore.meteoro, 6.08);
  const S = G.compute(h); assert(!S.skillMore.bolafogo); assert(S.flags.has('com2') && S.flags.has('com4') && S.flags.has('com6'));
  const d = G.demands(S, h); assert.equal(d[0].skill, 'meteoro'); assert(!d[0].onBar);
  for (const st of Object.values(G.SETS)) for (const b of st.bonus) if (st.id !== 'predador') assert(Object.keys(b.more).length, `${st.id} ${b.n} sem dano`);
});
test('plano do conjunto: junta o melhor de cada lugar, põe as habilidades na barra e não mexe no herói', () => {
  const h = G.newHero('x', 'feiticeira'); h.level = 20; h.bar = ['dardo', 'bolafogo', 'nova', 'cadeia', 'teleporte', 'orbe']; for (const e of G.EQUIP) h.equip[e] = G.makeItem({ ilvl: 20, cls: h.cls, slot: G.slotOf(e), rarity: 'raro' });
  const pc = (slot, ilvl) => G.makeItem({ ilvl, cls: h.cls, rarity: 'conjunto', set: 'cometa', slot }), was = JSON.stringify(h.equip); assert.equal(G.setPlan(h, 'cometa'), null); assert.equal(G.setPlan(h, 'vendaval'), null);
  h.bag[0] = pc('elmo', 10); h.bag[1] = pc('elmo', 20); h.bag[2] = pc('botas', 20); h.bag[3] = pc('luvas', 20); h.stash[5] = pc('peito', 20);
  let p = G.setPlan(h, 'cometa'); assert.equal(p.n, 3); assert.equal(p.best.elmo.ref, 'b:1'); assert(p.bar.includes('meteoro') && p.bar.includes('dardo')); assert.equal(new Set(p.bar).size, 6); assert(p.full.dps > p.now.dps * 1.5); assert(!p.worn);
  p = G.setPlan(h, 'cometa', true); assert.equal(p.n, 4); assert.equal(p.best.peito.ref, 's:5'); assert.equal(JSON.stringify(h.equip), was); assert(!h.bar.includes('meteoro'));
  h.level = 5; assert(!G.setPlan(h, 'cometa').bar.includes('meteoro'), 'não põe na barra o que ainda não tens');
});
test('Legado: seis peças, a última no nível 20, e guardiões com Vida que só sobe', () => {
  assert.equal(G.LEGACY.length, 6); assert.equal(G.LEGACY[5], 20); for (const st of Object.values(G.SETS)) assert.deepEqual([...G.LEGACY_ORDER].sort(), Object.keys(st.pieces).sort());
  for (let t = 1; t < 60; t++) assert(G.bossLife(t + 1) >= G.bossLife(t)); for (const b of G.BOSSES) assert.equal(b.moves.length, G.BOSS_PHASES.length + 1);
});
test('ficha: habilidades com recarga somam-se em vez de contar só a melhor', () => {
  const h = G.newHero('x', 'guerreiro'); h.level = 30; h.bar = ['golpe', 'salto', null, null, null, null]; const a = G.compute(h).dps; h.bar[2] = 'terramoto'; assert(G.compute(h).dps > a * 1.05); h.bar = ['golpe', null, null, null, null, null]; const S = G.compute(h); assert(Math.abs(S.dps - S.info.golpe.dps) < .01);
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
test('conjunto completo vale pelo menos quatro vezes seis raros (mediana de 25 sorteios)', () => {
  for (const [set, sk] of [['vendaval', 'redemoinho'], ['montanha', 'terramoto'], ['cometa', 'meteoro'], ['inverno', 'orbe'], ['predador', 'multitiro'], ['profana', 'multitiro']]) for (const lvl of [20, 40, 60]) {
    const cls = G.SETS[set].cls, R = Array.from({ length: 25 }, () => { const h = G.newHero('x', cls); h.level = lvl; h.bar[0] = sk; if (set === 'predador') h.bar[1] = 'sentinela'; for (const e of G.EQUIP) h.equip[e] = G.makeItem({ ilvl: lvl, cls, slot: G.slotOf(e), rarity: 'raro' }); const a = G.compute(h).info[sk].dps; Object.keys(G.SETS[set].pieces).forEach(s => h.equip[s] = G.makeItem({ ilvl: lvl, cls, rarity: 'conjunto', set, slot: s })); return G.compute(h).info[sk].dps / a; }).sort((a, b) => a - b);
    assert(R[12] > 4, `${set} nv ${lvl}: ${R[12].toFixed(1)}×`);
  }
});
test('temas: cada um tem dois inimigos só seus e um guardião diferente', () => {
  for (const t of G.THEMES) { assert(Object.keys(t.mons).filter(k => { assert(G.MONSTERS[k], k); return G.THEMES.every(o => o === t || !o.mons[k]); }).length >= 2, t.id); assert(G.bossOf(t.id), t.id); }
  assert.equal(new Set(G.THEMES.map(t => t.boss)).size, G.THEMES.length);
});
test('especializações: duas por classe, pontos por nível, ramos por ordem e efeito na ficha', () => {
  const flags = new Set(); for (const c in G.CLASSES) { assert.equal(G.specsOf(c).length, 2, c); for (const s of G.specsOf(c)) { assert(s.icon && s.power); flags.add(s.flag); assert.equal(s.br.length, 3); for (const b of s.br) { assert.equal(b.length, 4); assert(b[3].flag && b[3].desc && !flags.has(b[3].flag)); flags.add(b[3].flag); for (const n of b.slice(1, 3)) for (const k in n.stats) assert(G.STAT_TEXT[k], k); } } }
  const jogo = fs.readFileSync(path.join(__dirname, '../js/game.js'), 'utf8'); for (const f of flags) assert(jogo.includes(`'${f}'`), `o jogo não usa ${f}`);
  const h = G.newHero('x', 'guerreiro'); h.level = 14; h.spec = { id: 'baluarte', b: [0, 0, 0] }; assert(!G.specOf(h) && !G.compute(h).flags.has('bal')); h.level = 15; assert(G.compute(h).flags.has('bal')); assert.equal(G.specPoints(h), 1); const v = G.compute(h).block;
  assert(G.specTake(h, 0)); assert.equal(G.compute(h).block, v + 5); assert(!G.specTake(h, 0)); assert(G.specGive(h, 0)); assert(!G.specGive(h, 0)); h.level = 60; let n = 0; while (G.specTake(h, n % 3)) n++; assert.equal(n, 6); h.spec.b = [3, 3, 0]; assert(G.compute(h).flags.has('bal1') && G.compute(h).flags.has('bal2') && !G.compute(h).flags.has('bal3'));
  assert.deepEqual(G.fixSpec({ id: 'baluarte', b: [9, 9, 9] }, h).b, [3, 3, 0]); assert.equal(G.fixSpec({ id: 'lobos', b: [1] }, h).id, null); assert.equal(G.fixSpec(undefined, h).id, null); assert.equal(G.fixSpec({ id: 'baluarte' }, { ...h, level: 9 }).id, null);
});
test('builds guardadas: trocam tudo, não perdem nem duplicam itens e aguentam o que se vendeu', () => {
  const h = G.newHero('x', 'feiticeira'); h.level = 40; h.spec = { id: 'cinzeira', b: [3, 2, 0] }; const todos = () => [...Object.values(h.equip), ...h.bag, ...h.stash].filter(Boolean).map(i => i.uid).sort(), S = r => { for (const e of G.EQUIP) h.equip[e] = G.makeItem({ ilvl: 40, cls: h.cls, slot: G.slotOf(e), rarity: r }); };
  S('raro'); h.bar = ['dardo', 'bolafogo', 'nova', null, null, null]; h.skills.bolafogo.sup = ['brutal']; h.passives = G.pathTo(h, G.TREE.find(n => n.id.startsWith('feiticeira') && n.type === 'notable').id); const A = h.builds[0] = G.makeBuild(h, 'A'), dA = G.compute(h).dps, eqA = { ...h.equip };
  G.EQUIP.forEach((e, i) => { (i % 2 ? h.bag : h.stash)[i] = h.equip[e]; }); h.equip = {}; S('raro'); delete h.equip.mao; h.bar = ['dardo', 'cadeia', null, null, null, null]; h.skills.bolafogo.sup = []; h.skills.cadeia.sup = [null, 'brutal']; h.passives = []; h.spec = { id: 'cronomante', b: [1, 0, 3] }; const B = h.builds[1] = G.makeBuild(h, 'B'), dB = G.compute(h).dps, ids = todos();
  assert(G.buildWorn(h, B) && !G.buildWorn(h, A)); assert.equal(G.viewBuild(h, A).S.dps, dA); assert(G.buildWorn(h, B), 'ver não pode mexer');
  assert(G.wearBuild(h, A).ok); assert(G.buildWorn(h, A)); assert.equal(G.compute(h).dps, dA); assert.deepEqual(todos(), ids); for (const e of G.EQUIP) assert.equal(h.equip[e], eqA[e]); assert.equal(h.spec.id, 'cinzeira'); assert(h.passives.length);
  assert(G.wearBuild(h, B).ok); assert.equal(G.compute(h).dps, dB); assert(!h.equip.mao); assert.deepEqual(todos(), ids); h.passives.push('zzz'); assert.equal(B.passives.length, 0, 'a build não partilha listas com o herói'); h.passives.pop();
  const w = [...h.bag, ...h.stash].find(i => i && i.uid === A.equip.arma.uid), k = h.bag.indexOf(w); if (k >= 0) h.bag[k] = null; else h.stash[h.stash.indexOf(w)] = null; const arma = h.equip.arma, r = G.wearBuild(h, A); assert(r.ok); assert.deepEqual(r.missing, [A.equip.arma.n]); assert.equal(h.equip.arma, arma, 'na falta de um item fica o que lá estava'); assert(G.buildItems(h).has(arma.uid));
  // tudo cheio: não veste nem estraga nada
  h.equip = {}; h.bag.fill(null); h.stash.fill(null); S('raro'); const C = { ...G.makeBuild(h, 'C'), equip: {} }; for (const L of [h.bag, h.stash]) for (let i = 0; i < L.length; i++) L[i] = G.makeItem({ ilvl: 1, cls: h.cls, slot: 'botas', rarity: 'normal' }); const antes = JSON.stringify(h); assert(!G.wearBuild(h, C).ok); assert.equal(JSON.stringify(h), antes);
  assert.equal(G.fixBuild({ equip: { arma: { uid: 3 } }, bar: ['golpe', 'dardo', 'dardo'], passives: ['nada'], sup: { golpe: ['x'], dardo: ['x', 'brutal'] }, relicOn: { arma: 'x' } }, h).bar.filter(Boolean).length, 1); assert.equal(G.fixBuild({}, h), null); assert.equal(G.fixBuild('x', h), null);
});
test('curva: uma build de conjunto mata, uma sem conjunto sofre', () => {
  for (const [cls, set, sk] of [['guerreiro', 'vendaval', 'redemoinho'], ['guerreiro', 'montanha', 'terramoto'], ['feiticeira', 'cometa', 'meteoro'], ['feiticeira', 'inverno', 'orbe'], ['cacadora', 'predador', 'multitiro'], ['cacadora', 'profana', 'multitiro']])
    for (const lvl of [1, 10, 20, 30, 45, 60]) {
      const h = G.newHero('x', cls); h.level = lvl; h.bar[0] = sk; if (set === 'predador') h.bar[1] = 'sentinela'; const r = lvl < 10 ? 'magico' : 'raro';
      for (const e of G.EQUIP) h.equip[e] = G.makeItem({ ilvl: lvl, cls, slot: G.slotOf(e), rarity: r });
      h.skills[sk].lvl = Math.min(20, 1 + Math.floor(lvl / 3)); h.skills[sk].sup = ['brutal', 'letal', 'ifogo'].slice(0, 1 + lvl / 12 | 0); h.skills[sk].sockets = 5;
      const raw = G.compute(h).info[sk], life = G.monsterLife(lvl); let six = '';
      if (lvl >= 20) { Object.keys(G.SETS[set].pieces).forEach(s => h.equip[s] = G.makeItem({ ilvl: lvl, cls, rarity: 'conjunto', set, slot: s })); six = (life / G.compute(h).info[sk].dps).toFixed(2); }
      assert(lvl > 30 || life / raw.dps < 6, 'raro demora demais'); 
      const S = G.compute(h); console.log(`     ${set.padEnd(9)} nv ${String(lvl).padStart(2)}  segundos por inimigo: raro ${(life / raw.dps).toFixed(2)}  conjunto ${six || '-'}  vida ${S.life}+${S.es} golpes ${((S.life + S.es) / (G.monsterDamage(lvl) * (1 - S.mitig))).toFixed(0)}`);
    }
});

test('index.html tem a versão certa de cada ficheiro', () => { require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../versoes.js'), '--ver']); });
