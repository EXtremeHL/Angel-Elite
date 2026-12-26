// Cada golpe dos guardiões, um a um: acerta em quem fica parado e deixa escapar quem reage. node tests/guardioes.js
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = []; p.on('pageerror', e => errs.push(e.stack.split('\n').slice(0, 4).join('\n')));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForFunction(() => window.G && G.ui && G.step); await p.waitForTimeout(300);
  const out = await p.evaluate(() => {
    G.manual = true; const g = G.game, res = {}; g.start(G.newHero('Teste', 'guerreiro')); g.hero.level = 30; g.refresh();
    // uma sala vazia e grande: só o guardião e tu
    const arena = n => { const B = G.BOSSES[n - 1], tier = 3; g.enterRift({ tier, theme: G.THEMES.find(t => t.boss === B.id).id, mods: [], bonus: 0 }); const z = g.z, N = G.GRID; for (let y = 5; y < 30; y++) for (let x = 5; x < 30; x++) z.map.cells[y * N + x] = 1; z.mons.forEach(m => m.model.root.removeFromParent()); z.mons = []; z.objs = []; g.p.x = g.p.z = 35; g.p.inv = 0; const m = z.boss = g.spawn(B.id, 35, 30, { boss: { ...B, xp: 1 }, awake: true }); m.spec = 99; m.cd = 99; return m; };
    const run = (mv, d, dodge) => { const tier = 1 + G.BOSSES.findIndex(b => b.moves.flat().includes(mv)), m = arena(tier), S = g.S; m.x = 35; m.z = 35 - d; g.p.ang = Math.PI; let hits = 0, max = 0, last = g.p.life = S.life = 1e7; m.speed = 0; g.bossMove(m, mv);
      for (let i = 0; i < 150; i++) { m.spec = m.cd = 99; if (dodge) dodge(m, i / 30, g.p); g.update(1 / 30); if (g.p.life < last - 1) { hits++; max = Math.max(max, (last - g.p.life) / m.dmg); } last = g.p.life = 1e7; for (const o of g.z.mons) if (o.sum) o.cd = 9; }
      return { hits, max: +max.toFixed(2) }; };
    const go = (x, z) => (m, t, p) => { p.x = x; p.z = z; };
    const safe = { slam: go(43, 35), charge: go(40, 38), sweep: (m, t, p) => { if (t > .3) { p.x = m.x - Math.sin(m.ang) * 3; p.z = m.z - Math.cos(m.ang) * 3; } }, hook: go(41, 33), cross: (m, t, p) => { const a = .39; p.x = m.x + Math.sin(a) * 13; p.z = m.z + Math.cos(a) * 13; }, ring: (m, t, p) => { const r = t < 1.5 ? 2 : 6.5; p.x = m.x; p.z = m.z + r; }, prison: go(43, 35), blink: (m, t, p) => { if (t > .7) { p.x = m.x - Math.sin(m.ang) * 3; p.z = m.z - Math.cos(m.ang) * 3; } }, meteors: (m, t, p) => { if (t > .5) p.x = p.z = 48; }, roots: go(44, 32), stampede: (m, t, p) => { p.x = t < 1.3 ? 37.7 : 35; p.z = 35; }, storm: (m, t, p) => { p.x = 35 + Math.sin(t * 1.2) * 6; p.z = 38 - Math.cos(t * 1.2) * 6; } };
    for (const mv of g.moves) { if (mv === 'adds') { const m = arena(1); g.bossMove(m, 'adds'); for (let i = 0; i < 40; i++) { m.spec = 99; g.p.life = 1e7; g.update(1 / 30); } res.adds = g.z.mons.length - 1; continue; } const d = mv === 'ring' ? 6 : mv === 'beam' ? 1 : 3; let hit = { hits: 0, max: 0 }; for (let k = 0; k < (mv === 'beam' ? 12 : 3) && !hit.hits; k++) hit = run(mv, d); res[mv] = { parado: hit }; if (safe[mv]) res[mv].fuga = run(mv, d, safe[mv]); }
    // uma rajada enorme não salta fases; o escudo da mudança de fase segura-a
    const m = arena(3), I = { ...g.S.info.golpe, dmg: m.max * 5 }, ph = []; m.speed = 0; for (let i = 0; i < 200 && m.hp > 0; i++) { g.p.life = g.S.life = 1e7; g.hit(m, I); if (m.hp > 0) ph.push(+(m.hp / m.max).toFixed(2)); g.update(1 / 30); } res.fases = [...new Set(ph)]; res.rajada = ph.length / 30;
    // encher a barra de atordoamento interrompe o golpe a meio
    const q = arena(1); g.bossMove(q, 'cross'); const small = { ...g.S.info.golpe, dmg: q.max * .03, critD: 0 }; let n = 0; while (!(q.broken > 0) && n++ < 30) g.hit(q, small); res.atordoa = { n, atk: !!q.atk, broken: q.broken }; let hurt = 0, l0 = g.p.life = 1e7; g.p.x = q.x; g.p.z = q.z + 6; for (let i = 0; i < 80; i++) { g.update(1 / 30); if (g.p.life < l0 - 1) hurt++; l0 = g.p.life = 1e7; } res.atordoa.hurt = hurt;
    // a IA a sério, 60 s por fase: que golpes usa cada um em cada fase
    res.ia = G.BOSSES.map((B, k) => { const m = arena(k + 1), seen = [new Set(), new Set(), new Set()]; let rep = 0, prev = null, bm = g.bossMove; g.bossMove = (o, mv) => { seen[o.phase || 0].add(mv); if (mv === prev) rep++; prev = mv; bm(o, mv); }; for (let i = 0; i < 5400; i++) { if (i === 1800) m.hp = m.max * .6; if (i === 3600) m.hp = m.max * .2; if (m.spec > 5) m.spec = 1; if (m.cd > 5) m.cd = 1; g.p.life = 1e7; g.p.inv = 0; g.update(1 / 30); } g.bossMove = bm; return { id: B.id, rep, fases: seen.map(s => [...s]) }; });
    return res;
  });
  console.log(JSON.stringify(out, null, 1).replace(/\n\s{2,}/g, ' ')); for (const [k, v] of Object.entries(out)) if (v.parado) { assert(v.parado.hits > 0, k + ' nunca acerta'); if (v.fuga) assert.equal(v.fuga.hits, 0, k + ' não se evita'); }
  assert(out.adds === 4); assert(out.fases.includes(.65) && out.fases.includes(.3), 'saltou uma fase'); assert(out.rajada > 2.5); assert(!out.atordoa.atk && out.atordoa.n < 15 && !out.atordoa.hurt);
  for (const [i, x] of out.ia.entries()) { assert.equal(x.rep, 0, x.id + ' repete'); const all = [0, 1, 2].map(k => x.fases[k].length); assert(all[0] >= 3 && all[1] >= 4 && all[2] >= 5, x.id + ' ' + all); }
  console.log(errs.length ? 'ERROS:\n' + errs.join('\n') : 'sem exceções'); await b.close(); process.exit(errs.length ? 1 : 0);
})().catch(e => { console.error(e.stack.split('\n').slice(0, 6).join('\n')); process.exit(1); });
