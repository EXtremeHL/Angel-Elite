// Um bot que joga fendas a sério num browser: node tests/bot.js <classe> [fendas] [minutos-limite]
// Serve para apanhar exceções e medir o equilíbrio; não desenha, só simula.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const [cls = 'guerreiro', rifts = 6, sec = 50] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack.split('\n').slice(0, 4).join('\n')));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForFunction(() => window.G && G.ui && G.step); await p.waitForTimeout(400);
  const out = await p.evaluate(([cls, rifts, sec]) => {
    G.manual = true; const g = G.game, log = [], end = performance.now() + sec * 1000; G.opt.autoItens = 3; g.start(G.newHero('Bot', cls)); const h = g.hero; let dealt = 0, busy = 0; G.on('dmg', d => { dealt += d; });
    const keep = {}; const tune = () => {
      const val = () => { const S = G.compute(h); return Math.log(S.dps) + Math.log(S.toughness) * .6; };
      const slotFor = it => it.slot === 'anel' ? ['anel1', 'anel2'] : [it.slot];
      h.bag.forEach((it, i) => { if (!it) return; if (it.set) { const k = (keep[it.set] = keep[it.set] || {}); if (!k[it.slot] || k[it.slot].ilvl < it.ilvl) k[it.slot] = it; } let best = null, bv = val(); for (const s of slotFor(it)) { const o = h.equip[s]; h.equip[s] = it; const sk = it.legend && G.LEGENDS[it.legend].skill, bar = [...h.bar]; if (sk && G.skillUnlocked(h, sk) && !h.bar.includes(sk)) h.bar[5] = sk; const v = val(); h.bar = bar; if (v > bv + .01) { bv = v; best = s; } if (o) h.equip[s] = o; else delete h.equip[s]; } if (best) h.equip[best] = it; h.gold += best ? 0 : G.sellValue(it); h.bag[i] = null; });
      const il = Math.min(G.MAX_ILVL, G.monsterLevel(Math.max(1, h.maxTier - 1))); for (const st in keep) if (Object.keys(keep[st]).length >= 5) for (const it of Object.values(keep[st])) if (it.ilvl < il - 5 && h.shards >= G.reforgeCost(it, il)) { h.shards -= G.reforgeCost(it, il); G.reforge(it, il); } for (const st in keep) if (Object.keys(keep[st]).length >= (G.compute(h).flags.has('regia') ? 5 : 6)) { const old = { ...h.equip }, bar = [...h.bar], v0 = val(); Object.assign(h.equip, keep[st]); G.SETS[st].skills.forEach((k, i) => { if (G.skillUnlocked(h, k)) h.bar[5 - i] = k; }); if (val() < v0) { h.equip = old; h.bar = bar; } }
      const S = G.compute(h), un = G.classSkills(cls).filter(k => G.skillUnlocked(h, k.id)); // barra: gerador, melhor gasto, resto por dano
      const gen = un[0].id, rest = un.slice(1).sort((a, b) => S.info[b.id].dps * (S.skillSrc[b.id] ? 2 : 1) - S.info[a.id].dps * (S.skillSrc[a.id] ? 2 : 1)).map(k => k.id); h.bar = [gen, ...rest].slice(0, 6); while (h.bar.length < 6) h.bar.push(null);
      const main = rest[0] || gen; while (h.gems.gemaHab > 0 && h.skills[main].lvl < 20) { h.gems.gemaHab--; h.skills[main].lvl++; } while (h.orbs.artifice > 0 && h.skills[main].sockets < 5) { h.orbs.artifice--; h.skills[main].sockets++; }
      const fit = ['brutal', 'letal', 'concentra', 'titas', 'ifogo', 'eco', 'impeto', 'iraio', 'multi', 'sede'].filter(s => G.supportFits(G.SUPPORTS[s], G.SKILLS[main])); for (const s of fit) if (!h.supports.includes(s) && h.gems.gemaSup > 0) { h.gems.gemaSup--; h.supports.push(s); } h.skills[main].sup = fit.filter(s => h.supports.includes(s)).slice(0, h.skills[main].sockets);
      const goals = G.TREE.filter(n => n.type === 'notable' && n.id.startsWith(cls)); while (G.passivePoints(h) > 0) { let bp = null; for (const n of goals) { const q = G.pathTo(h, n.id); if (q && q.length && (!bp || q.length < bp.length)) bp = q; } if (!bp) break; h.passives.push(...bp.slice(0, G.passivePoints(h))); }
      g.refresh(); return main;
    };
    let main = tune();
    for (let r = 0; r < rifts && performance.now() < end; r++) {
      const tier = h.maxTier, route = G.rollRoutes(tier)[tier < 3 ? 0 : 1]; g.enterRift(route); const z = g.z, d0 = h.deaths; let bossAt = 0, lastProg = 0, lastT = 0; dealt = busy = 0; const act = {};
      const n = g.in; n.auto = true; let i = 0;
      while (!z.done && z.t < 900 && performance.now() < end) {
        const p = g.p; if (p.life <= 0) { g.revive(); }
        let m = null, bd = 1e9; if (i % 6 === 0 || !z._m || z._m.hp <= 0) { for (const o of z.mons) if (o.hp > 0) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; m = o; } } z._m = m; } m = z._m; if (z.boss && !bossAt) bossAt = z.t;
        n.held = [0, 0, 0, 0, 0, 0]; n.dx = n.dz = 0; if (m) { const d = Math.hypot(m.x - p.x, m.z - p.z), melee = cls === 'guerreiro', want = melee ? 2.4 : 11, los = d < 20 && G.sight(z.map, p.x, p.z, m.x, m.z); n.aimX = m.x; n.aimZ = m.z; if (d > want + m.r || !los) { if (!p.path.length || i % 20 === 0) g.moveTo(m.x, m.z); } else { p.path = []; if (!melee && d < 5 && i % 50 < 18) { n.dx = p.x - m.x; n.dz = p.z - m.z; } } const near = melee ? 10 : 14; if (los && d < near) for (let k = 5; k >= 0; k--) if (h.bar[k]) n.held[k] = 1; if (los && d < near && h.bar[1] && p.res < g.useCost(g.S.info[h.bar[1]])) n.held = [1, 0, 0, 0, 0, 0]; }
        if (p.life < g.S.life * .45) g.flask(0); if (p.res < 20) g.flask(1); if (z.boss && z.boss.atk && !z.boss.atk.done && z.boss.atk.t > .35 && Math.hypot(z.boss.x - p.x, z.boss.z - p.z) < 14 && Math.random() < .25) { const a = Math.atan2(p.x - z.boss.x, p.z - z.boss.z) + 1.3; n.dx = Math.sin(a); n.dz = Math.cos(a); g.dodge(); } if (m && Math.hypot(m.x - p.x, m.z - p.z) < 14) busy++; if (p.act) act[p.act.id] = (act[p.act.id] || 0) + 1; if (z.prog !== lastProg || z.boss) { lastProg = z.prog; lastT = z.t; } if (z.t - lastT > 240) { log.push('PRESO ' + JSON.stringify({ p: [p.x, p.z, p.life, p.res], path: p.path, act, m: m && [m.id, m.x, m.z, m.hp, m.max, m.awake, !!m.dead], piso: m && G.isFloor(z.map, m.x, m.z), held: n.held, bar: h.bar, perto: z.objs.filter(o => Math.hypot(o.x - p.x, o.z - p.z) < 4).map(o => [o.kind, o.used, o.x, o.z]), grelha: [-3, -2, -1, 0, 1, 2, 3].map(j => [-3, -2, -1, 0, 1, 2, 3].map(k => z.map.cells[(Math.floor(p.z / 2) + j) * G.GRID + Math.floor(p.x / 2) + k]).join('')), flow: m && G.findPath(z.map, p.x, p.z, m.x, m.z).length, goal: !!p.goal })); break; } if (i % 97 === 0 && m && Math.hypot(m.x - p.x, m.z - p.z) < 4) g.dodge(); g.update(1 / 30); i++;
      }
      for (let k = 0; k < 90; k++) { n.held.fill(0); const dr = z.drops.find(d => !d.gone); if (dr) { g.p.x = dr.x; g.p.z = dr.z; } g.update(1 / 30); }
      const S = g.S; log.push(`E${String(tier).padStart(2)} mob${G.monsterLevel(tier)} heroi${h.level} ${z.done ? G.clock(z.t) : 'NÃO ACABOU ' + G.clock(z.t)} guardião ${G.clock(z.t - bossAt)} mortes ${h.deaths - d0} vida ${S.life}+${S.es} dps ficha ${G.fmt(S.dps)} real ${G.fmt(dealt / Math.max(1, busy / 30))} (${main}) lend ${G.EQUIP.filter(e => h.equip[e] && h.equip[e].legend).length} conj ${S.sets.map(s => s.n + s.id).join('/')} guardadas ${Object.entries(keep).map(([k, v]) => Object.keys(v).length + k).join('/')} orbes ${Object.values(h.orbs).reduce((a, b) => a + b, 0)}`);
      if (!z.done) break; g.toHub(); main = tune();
    }
    return log;
  }, [cls, +rifts, +sec]);
  console.log(cls + '\n' + out.join('\n')); console.log(errs.length ? 'ERROS:\n' + [...new Set(errs)].join('\n') : 'sem exceções'); await b.close(); process.exit(errs.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
