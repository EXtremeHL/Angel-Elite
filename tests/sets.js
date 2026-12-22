// Cada conjunto completo, com todos os lendários da classe ligados, a lutar 40 segundos: node tests/sets.js
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack.split('\n').slice(0, 4).join('\n')));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForFunction(() => window.G && G.step); await p.waitForTimeout(300);
  console.log((await p.evaluate(() => {
    G.manual = true; const g = G.game, out = [], comp = G.compute; let dealt = {}; const hit = g.hit; g.god = true;
    for (const set of Object.values(G.SETS)) for (const legs of [false, true]) {
      const h = G.newHero('S', set.cls); h.level = 35; for (const e of G.EQUIP) h.equip[e] = G.makeItem({ ilvl: 40, cls: set.cls, slot: G.slotOf(e), rarity: 'raro' }); for (const s in set.pieces) h.equip[s] = G.makeItem({ ilvl: 40, cls: set.cls, set: set.id, slot: s, rarity: 'conjunto' });
      for (const k in h.skills) Object.assign(h.skills[k], { lvl: 10, sockets: 5, sup: Object.values(G.SUPPORTS).filter(s => G.supportFits(s, G.SKILLS[k])).map(s => s.id).sort(() => Math.random() - .5).slice(0, 5) });
      G.compute = (...a) => { const S = comp(...a); if (legs) for (const l of Object.values(G.LEGENDS)) if (!l.cls || l.cls === set.cls) S.flags.add(l.flag); return S; };
      const all = G.classSkills(set.cls).map(k => k.id), prio = [all[0], ...set.skills, ...all.slice(1).filter(k => !set.skills.includes(k))]; h.bar = prio.slice(0, 6); g.start(h); g.enterRift({ tier: 11, theme: 'gelo', mods: ['elites', 'densa'], bonus: 0 }); const z = g.z, n = g.in; n.auto = true; const k0 = h.kills; let maxP = 0;
      for (let i = 0; i < 1200; i++) { if (i === 600) { h.bar = [...prio.slice(0, 1), ...prio.slice(-5)]; g.refresh(); } const p = g.p; let m = null, bd = 1e9; for (const o of z.mons) if (o.hp > 0) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; m = o; } } if (!m) break; n.aimX = m.x; n.aimZ = m.z; const go = bd > (set.cls === 'guerreiro' ? 3 : 10) || !G.sight(z.map, p.x, p.z, m.x, m.z); if (go && i % 10 === 0) g.moveTo(m.x, m.z); n.held = go ? [0, 0, 0, 0, 0, 0] : [1, 1, 1, 1, 1, 1]; if (i % 40 > 34) n.held = [1, 0, 0, 0, 0, 0]; g.update(1 / 30); maxP = Math.max(maxP, z.projs.length + z.areas.length); if (![p.x, p.z, p.life, p.res].every(Number.isFinite)) throw Error('NaN em ' + set.id); if (z.mons.some(m => !Number.isFinite(m.hp))) throw Error('Vida inválida em ' + set.id); if (i % 30 === 0) for (const m of z.mons) if (m.awake) m.st.burn = { t: 3, d: 1 }; }
      out.push(`${set.id.padEnd(9)} ${legs ? 'com lendários' : 'só conjunto  '} ativos ${G.compute(h).sets[0].bonus.filter(b => b.on).length}/3  mortos ${h.kills - k0}  projéteis+zonas máx ${maxP}  guardião ${z.done ? 'caiu' : z.boss ? 'acordou' : 'não'}`); g.stop();
    }
    return out;
  })).join('\n')); console.log(errs.length ? 'ERROS:\n' + [...new Set(errs)].join('\n') : 'sem exceções'); await b.close(); process.exit(errs.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
