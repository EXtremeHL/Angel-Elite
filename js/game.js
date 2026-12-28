// O jogo em si: zonas, jogador, inimigos, dano, saque. Não sabe nada de menus; avisa-os por eventos.
(() => {
  const subs = {}; G.on = (e, f) => (subs[e] = subs[e] || []).push(f); G.emit = (e, d) => (subs[e] || []).forEach(f => f(d));
  const fx = G.fx, D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), EC = G.ELEM_COLOR;
  const g = G.game = { hero: null, S: null, z: null, rift: null, hub: null, p: null, texts: [], time: 0, paused: false, in: { dx: 0, dz: 0, aimX: 0, aimZ: 0, hover: null, held: [0, 0, 0, 0, 0, 0], stand: false, auto: false } };
  let scene, timers = [];
  g.init = sc => { scene = sc; };
  const later = (t, f) => timers.push({ t, f, z: g.z });
  g.text = (x, y, z, s, color, size = 15, life = .8) => { if (g.texts.length > 90) g.texts.shift(); g.texts.push({ x: x + G.rand(-.4, .4), y, z, s, color, size, t: 0, life }); };
  const note = (s, c = '#e8d8b8') => { if (g.time - (note.last || -9) < .5 && note.s === s) return; note.last = g.time; note.s = s; g.text(g.p.x, 3, g.p.z, s, c, 15, 1); };

  // ------------------------------------------------------------ personagem
  // o que se vê no corpo: raridade ou conjunto de cada peça visível, e a cor do brilho da arma
  const look = h => { const o = {}, w = h.equip.arma; for (const s of ['elmo', 'ombros', 'peito', 'luvas', 'calcas', 'botas', 'arma', 'mao']) { const e = h.equip[s]; if (e) o[s] = e.set ? { set: e.set } : { rar: e.rarity }; } o.glow = w ? { normal: 0x6a665c, magico: 0x5a78ff, raro: 0xffd23a, lendario: 0xff7a1a, conjunto: 0x3aff5a }[w.rarity] : 0x555555; return o; };
  g.refresh = () => {
    const h = g.hero, old = g.S; g.S = G.compute(h); const p = g.p; if (!p) return;
    if (old) { p.life = Math.min(g.S.life, p.life * g.S.life / old.life); p.es = Math.min(p.es, g.S.es); p.res = Math.min(p.res, g.S.resMax); }
    const l = look(h), key = JSON.stringify(l); if (key !== p.look) { p.look = key; const rot = p.model ? p.model.root.rotation.y : 0; if (p.model) { p.model.root.removeFromParent(); G.disposeModel(p.model); } p.model = G.heroModel(h.cls, l); p.model.root.rotation.y = rot; scene.add(p.model.root); }
    G.emit('stats');
  };
  g.start = hero => {
    g.hero = hero; g.rift = null; g.hub = null; g.S = null;
    if (g.p) { noWolves(); if (g.p.model) { g.p.model.root.removeFromParent(); G.disposeModel(g.p.model); } }
    g.p = { x: 0, z: 0, r: .5, ang: 0, cds: {}, buffs: {}, elemT: {}, comCd: {}, flasks: [60, 60], path: [], goal: null, act: null, t: 0, sentries: [], traps: [], still: 9, fren: 0, wolves: [] };
    g.refresh(); const p = g.p; p.life = g.S.life; p.es = g.S.es; p.res = hero.cls === 'guerreiro' ? 0 : g.S.resMax;
    g.toHub();
  };
  g.stop = () => { if (g.p) noWolves(); if (g.z) scene.remove(g.z.root); for (const z of [g.hub, g.rift]) if (z) freeZone(z); if (g.p && g.p.model) { g.p.model.root.removeFromParent(); G.disposeModel(g.p.model); } g.hero = g.p = g.z = g.hub = g.rift = null; timers = []; g.texts = []; fx.clear(); };

  // ------------------------------------------------------------ zonas
  const newZone = (kind, map, theme) => ({ kind, map, theme, world: G.buildWorld(map, theme, kind === 'hub'), root: new THREE.Group(), mons: [], projs: [], areas: [], drops: [], objs: [], flow: new Int32Array(G.GRID ** 2).fill(-1), flowT: 0, seen: new Uint8Array(G.GRID ** 2), t: 0 });
  const freeZone = z => { z.world.dispose(); for (const n of [z.npc, z.iris]) if (n) G.disposeModel(n); z.mons.forEach(m => G.disposeModel(m.model)); z.root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) o.geometry.dispose(); }); };
  const leave = () => { // tira da cena a zona onde estás
    const o = g.z; if (!o) return; scene.remove(o.root); for (const q of o.projs) q.mesh && q.mesh.removeFromParent(); o.projs = []; for (const a of o.areas) a.mesh && a.mesh.removeFromParent(); o.areas = []; for (const d of o.drops) d.beam = null;
  };
  const swap = (z, x, y) => {
    if (g.z !== z) leave(); fx.clear(); timers = []; g.texts = [];
    g.z = z; if (!z.world.root.parent) z.root.add(z.world.root); scene.add(z.root); const p = g.p; p.x = x; p.z = y; p.path = []; p.goal = null; p.act = null; p.channel = null; p.sentries = []; p.traps = []; p.roll = null; p.inv = 1.5; for (const w of p.wolves) w.far = 1;
    for (const d of z.drops) dropBeam(d);
    G.emit('zone', z);
  };
  const obj = (z, kind, x, y, label, peca, use, o = {}) => { const m = G.propMesh(...peca); m.position.set(x, 0, y); m.rotation.y = o.rot || 0; const e = { kind, x, z: y, r: o.r || 1, label, mesh: m, use, ...o }; z.root.add(m); z.objs.push(e); return e; };
  // a tampa da arca roda nas dobradiças
  const tampa = (e, k = 1) => { const t = new THREE.Group(), l = G.propMesh('arca', 'tampa'); t.position.set(0, .62, -.43); l.position.set(0, -.62, .43); t.add(l); e.mesh.add(t); e.mesh.scale.setScalar(k); e.tampa = t; return e; };
  const portalAt = (z, x, y, label, color, use) => { const e = obj(z, 'portal', x, y, label, ['portal'], use, { r: 1.4 }); const d = G.vortex(1.36, color); d.position.y = 1.75; e.mesh.add(d); e.swirl = d; e.color = color; return e; };
  g.toHub = () => {
    if (!g.hub) {
      const map = G.generateMap(true), z = g.hub = newZone('hub', map, { ...G.THEMES[0], floor: 0x6a5c4c, wall: 0x54463a, amb: 0x8a7a70, light: 0xffa85a });
      const [cx, cz] = map.center(map.start);
      g.portal = portalAt(z, cx, cz - 9, 'Portal das Fendas', 0xff7a2a, () => G.emit('open', 'mapa'));
      tampa(obj(z, 'stash', cx - 8, cz - 6.6, 'Baú', ['arca', 'base'], () => G.emit('open', 'bau'), { r: 1.3 }), 1.3);
      const sh = obj(z, 'shop', cx + 8, cz - 6.2, 'Mercadora', ['banca'], () => G.emit('open', 'loja'), { r: 1.4 }); z.npc = G.heroModel('mercadora', {}); z.npc.root.position.set(cx + 8, 0, cz - 6.4); z.root.add(z.npc.root);
      obj(z, 'altar', cx + 8.5, cz + 4.6, 'Relicário', ['relicario'], () => G.emit('open', 'relicario'), { r: 1.2 });
      obj(z, 'manequim', cx - 8.6, cz + 4.4, 'Builds guardadas', ['manequim'], () => G.emit('open', 'builds'), { r: 1, rot: .7 });
      obj(z, 'fogo', cx, cz + .4, '', ['fogueira'], null, { r: 1 });
      obj(z, 'cronica', cx - 4.3, cz - .4, 'Crónica da Brasa', ['cronica'], () => G.emit('open', 'historia'), { r: 1, rot: .5 }); z.iris = G.heroModel('feiticeira', { peito: { rar: 'normal' }, calcas: { rar: 'normal' }, botas: { rar: 'normal' } }); z.iris.root.position.set(cx - 5.2, 0, cz - 1.3); z.iris.root.rotation.y = .6; z.root.add(z.iris.root);
      z.fire = [cx, cz + .4]; z.flick = G.flame(z.root, cx, cz + .4); z.seen.fill(1); z.spawn = [cx, cz + 4.5];
    }
    if (g.hero.hist.cap >= G.HISTORIA.length && !g.hub.grande) { const z = g.hub, [x, y] = z.fire, a = z.flick, b = G.flame(z.root, x, y - .1, 1.75); z.grande = true; z.flick = t => { a(t); b(t); }; } // a fogueira pegou
    if (g.z && g.z.kind === 'rift') { g.z.back = [g.p.x, g.p.z]; }
    const p = g.p; swap(g.hub, ...g.hub.spawn); p.ang = Math.PI; p.life = g.S.life; p.es = g.S.es; p.flasks = [g.flaskMax(), g.flaskMax()];
    if (g.rift && g.rift.done) { freeZone(g.rift); g.rift = null; }
    g.legacy(); G.emit('save');
  };
  g.flaskMax = () => 60;
  g.backToRift = () => { if (g.rift) swap(g.rift, ...g.rift.back); };
  g.enterRift = route => {
    if (g.rift) { freeZone(g.rift); g.rift = null; }
    const theme = G.THEMES.find(t => t.id === route.theme), C = route.hist && G.HISTORIA[route.hist - 1], map = G.generateMap(false, C ? { salas: C.vazio ? 4 : 6, borda: C.vazio ? 19 : 14 } : {}), z = newZone('rift', map, theme); g.rift = z;
    z.route = route; z.lvl = route.lvl || G.monsterLevel(route.tier); z.mods = {}; for (const id of route.mods) { const m = G.MAP_MODS.find(x => x.id === id); for (const k of ['life', 'dmg', 'speed', 'elites', 'density', 'res', 'heal', 'cost', 'dark', 'boss']) if (m[k]) z.mods[k] = m[k]; }
    z.prog = 0; let total = 0; const [sx, sz] = map.center(map.start); z.back = [sx, sz];
    const spawnAt = (r, k = 0) => { for (let i = 0; i < 40; i++) { const x = (r.x + G.rand(1, r.w - 1)) * G.CELL, y = (r.y + G.rand(1, r.h - 1)) * G.CELL; if ([-k, -k / 2, 0, k / 2, k].every(a => [-k, -k / 2, 0, k / 2, k].every(b => G.isFloor(map, x + a, y + b))) && !z.objs.some(o => Math.hypot(o.x - x, o.z - y) < 2.4)) return [x, y]; } return k ? null : map.center(r); };
    const kinds = Object.keys(theme.mons).map(id => G.MONSTERS[id]);
    leave(); g.z = z; // os monstros nascem na zona nova antes de a mostrarmos
    // os acontecimentos ficam com as salas mais espaçosas; algumas delas não levam inimigos normais
    z.vigias = []; const livres = map.rooms.filter(r => r !== map.start).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 7).sort(() => Math.random() - .5), dono = new Map((C ? [] : g.forceEvents || G.rollEvents(route.tier)).map((id, i) => [livres[i], id]).filter(q => q[0])); z.events = [...dono.values()];
    G.game.kit.lugar = r => spawnAt(r); if (C) g.hist.por(z, C);
    for (const r of map.rooms) {
      if (r === map.start) continue; const ev = dono.get(r) && G.EVENTS[dono.get(r)]; if (ev) { ev.por(z, r); if (ev.vazia) continue; } const packs = C && C.vazio ? 0 : Math.max(1, Math.round(r.w * r.h / (C ? 66 : 42) * (1 + (z.mods.density || 0))));
      for (let i = 0; i < packs; i++) {
        const K = G.weighted(kinds, k => theme.mons[k.id] * (route.tier === 1 && ['brutamontes', 'inchado', 'escoria', 'guarda', 'coveiro'].includes(k.id) ? .3 : 1)), [x, y] = spawnAt(r), elite = Math.random() < .16 * (1 + (z.mods.elites || 0)), pack = { id: Math.random() };
        const n = elite ? 4 : Math.max(1, Math.round(G.rand(3.4, 6) * (K.pack || 1)));
        const champs = elite && Math.random() < .5, aff = elite ? Object.keys(G.ELITE_AFFIXES).sort(() => Math.random() - .5).slice(0, G.clamp(1 + Math.floor(route.tier / 5) + (champs ? 0 : 1), 1, 4)) : null;
        for (let k = 0; k < n; k++) { const m = g.spawn(K.id, x + G.rand(-2.4, 2.4), y + G.rand(-2.4, 2.4), { pack, elite: elite && (champs ? 'campeao' : k === 0 ? 'raro' : null), affixes: elite && (champs || k === 0) ? aff : null }); total += m.weight; }
      }
      if (Math.random() < .24) { const q = spawnAt(r, 2.2); if (q) shrine(z, ...q); } // é maciço: precisa de folga à volta para não tapar passagens
       if (Math.random() < .2) chest(z, ...spawnAt(r));
      for (let i = G.randi(0, 3); i > 0; i--) urn(z, ...spawnAt(r));
    }
    z.need = C ? Infinity : total * .62; swap(z, sx, sz); g.p.ang = 0; g.p.life = g.S.life; g.p.es = g.S.es;
    G.emit('enter', z);
  };
  // arca que só abre depois de cumprires o que ela pede: enquanto não estiver livre, chama fechada()
  const arca = (z, x, y, label, fechada, abre) => tampa(obj(z, 'evento', x, y, label, ['arca', 'base'], e => { if (e.used) return; if (!e.livre) return fechada(e); e.used = true; e.label = ''; if (e.luz) fx.kill(e.luz); fx.burst(e.x, 1, e.z, 0xffd24a, 70, { up: 9 }); fx.light(e.x, 2, e.z, 0xffc04a, 160); G.emit('sfx', 'chest'); abre(e); }, { r: 1.1, color: 0xffd24a }), 1.2);
  const urn = (z, x, y) => obj(z, 'urn', x, y, '', ['urna'], null, { r: .5, rot: G.rand(0, 6) });
  const chest = (z, x, y) => tampa(obj(z, 'chest', x, y, 'Arca', ['arca', 'base'], e => { if (e.used) return; e.used = true; e.label = ''; fx.burst(e.x, 1, e.z, 0xffd24a, 40, { up: 7 }); G.emit('sfx', 'chest'); for (let i = 0; i < 3; i++) loot(e, 2.2); gold(e, 6); if (Math.random() < .6) orb(e); }, { r: 1 }));
  const SHR = { poder: ['Altar do Poder', 0xff4a2a, '+60% de dano'], pressa: ['Altar da Pressa', 0xffe04a, '+30% de velocidade'], fonte: ['Altar da Fonte', 0x4a9aff, 'habilidades sem custo'], pedra: ['Altar da Pedra', 0x9affc0, '-60% de dano sofrido'] };
  const shrine = (z, x, y) => { const k = G.pick(Object.keys(SHR)), [n, c, t] = SHR[k]; obj(z, 'shrine', x, y, n, ['altar', c, true], e => { if (e.used) return; e.used = true; e.label = ''; e.mesh.material.color.set(0x444444); g.p.buffs[k] = 30; fx.ring(x, y, 5, c, .7); fx.burst(x, 2, y, c, 40); note(n + ': ' + t, '#fff0c0'); G.emit('sfx', 'shrine'); }, { r: .9, color: c }); };

  // ------------------------------------------------------------ inimigos: nascer
  g.spawn = (id, x, y, o = {}) => {
    const z = g.z, K = o.boss || G.MONSTERS[id], M = z.mods || {}, L = z.lvl;
    if (!G.isFloor(z.map, x, y)) { const f = G.nearestFloor(z.map, x, y); if (f) [x, y] = f; }
    const boss = !!o.boss, em = boss ? G.bossLife(z.route.tier) * (G.CLASSES[g.hero.cls].guard || 1) * (M.boss ? 2 : 1) : o.elite === 'raro' ? 7 : o.elite === 'campeao' ? 4 : 1, sc = boss ? 1.55 : o.elite === 'raro' ? 1.35 : o.elite ? 1.18 : (o.size || 1) * G.rand(.92, 1.06);
    const has = a => o.affixes && o.affixes.includes(a);
    const m = { id, K, x, z: y, elite: o.elite, boss, affixes: o.affixes || [], pack: o.pack, cria: !!o.cria, r: (boss ? 1.1 : K.r) * sc, scale: sc, max: G.monsterLife(L) * (boss ? 1 : K.life) * (o.life || 1) * em * (1 + (M.life || 0)), dmg: G.monsterDamage(L) * (boss ? 1.7 : K.dmg) * (o.elite ? 1.35 : 1) * (1 + (M.dmg || 0)), speed: (boss ? 3.7 : K.speed) * (1 + (M.speed || 0)) * (has('veloz') ? 1.45 : 1) * G.rand(.94, 1.06), ang: G.rand(0, 6), t: G.rand(0, 9), cd: G.rand(0, 1), weight: boss || o.cria ? 0 : K.xp * (o.elite ? 3 : 1), awake: !!o.awake, st: {}, act: -1, spec: G.rand(2, 4), slow: 1 };
    m.hp = m.max; m.model = G.monsterModel(boss ? K.id : id, fx.monShadow); m.model.root.scale.setScalar(sc); m.model.root.position.set(x, 0, y);
    if (o.elite || boss) { const c = boss ? 0xff3a1a : o.elite === 'raro' ? 0xffc21a : 0x4a7aff, r = new THREE.Mesh(new THREE.RingGeometry(.9, 1.06, 28), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .8, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = .07; r.scale.setScalar(m.r / sc * 1.35); m.model.root.add(r); }
    if (o.elite) m.name = o.elite === 'raro' ? G.pick(['Morgrim', 'Ossária', 'Vashka', 'Dente-Podre', 'Ulthar', 'Cega-Luz', 'Bracken', 'Sem-Língua', 'Kharn', 'Velha Sede']) + ', ' + K.name : K.name + ' Campeão'; else m.name = K.name;
    z.root.add(m.model.root); z.mons.push(m); return m;
  };

  // ------------------------------------------------------------ dano ao inimigo
  const alive = m => m.hp > 0 && !m.dead;
  const PRED = ['multitiro', 'perfurante', 'chuva'];
  g.hit = (m, I, mul = 1, o = {}) => {
    if (!alive(m)) return; const S = g.S, p = g.p, B = p.buffs, el = I.elem; let d = I.dmg * mul * G.rand(.88, 1.12);
    if (B.grito) d *= S.flags.has('juramento') ? 1.75 : 1.25; if (B.poder) d *= 1.6;
    if (PRED.includes(I.id)) d *= 1 + G.sentryBonus(S.flags) * p.sentries.length;
    if (m.broken > 0) d *= 1.5;
    if (p.fren) d *= 1 + .04 * p.fren; if (S.flags.has('bal3') && p.life > S.life * .7) d *= 1.2; if (S.flags.has('cin2') && m.st.burn) d *= 1.15;
    if (S.flags.has('cro2') && (B.cro || m.st.chill || m.st.freeze)) d *= 1.2; if (S.flags.has('lob2') && m.mark > g.time) d *= 1.2; if (S.flags.has('dev3') && (m.elite || m.boss) && !(p.cds._fr > 0)) { p.cds._fr = 1; frenesi(); }
    if (S.flags.has('concilio') && ['fis', 'fogo', 'gelo', 'raio'][Math.floor(g.time / 4) % 4] === el) d *= 2.5;
    if (S.flags.has('gelida') && (m.st.chill || m.st.freeze)) d *= 1.6;
    if (m.st.shock) d *= 1.18; if (m.hp < m.max * .35) d *= 1 + I.execute / 100; if (m.elite || m.boss) d *= 1 + I.elite / 100; if (m.affixes.includes('blindado')) d *= .6; const esc = m.K.front && !(m.open > 0) && !m.st.stun && !m.st.freeze && angOff(p.x - m.x, p.z - m.z, m.ang) < 1.15; if (esc) d *= m.K.front;
    const crit = Math.random() * 100 < I.crit || !!B.veu && !S.flags.has('resoluta'); if (crit) d *= 1 + I.critD / 100;
    if (!(d > 0)) return; // nunca deixar um valor inválido chegar à Vida de um inimigo
    d = wound(m, d); if (m.aoSofrer) m.aoSofrer(); m.flash = .1; wake(m); if (!d) return; p.lastHit = m; p.lastHitT = g.time;
    G.emit('dmg', d); if (G.opt.dano) g.text(m.x, 2.2 * m.scale, m.z, G.fmt(d), esc ? '#8ab4d0' : crit ? '#ffd84a' : '#f2ece0', crit ? 21 : 14);
    if (esc && !o.quiet) { fx.burst(m.x + Math.sin(m.ang) * .7, 1.3, m.z + Math.cos(m.ang) * .7, 0xbfe6ff, 5, { speed: 5, size: .3, time: .25 }); if (Math.random() < .3) G.emit('sfx', 'block'); }
    if (!o.quiet) { fx.burst(m.x, 1.1, m.z, el === 'fis' ? 0xa01810 : EC[el], crit ? 9 : 4, { speed: 4, size: .38, time: .4 }); }
    if (p.life > 0) { const cap = S.life * .025; let heal = Math.min(cap, d * I.leech / 100) + S.acerto * (o.quiet ? .2 : 1); if (heal > 0) g.heal(heal, true); }
    if (I.burn || (el === 'fogo' && Math.random() < .2) || (S.flags.has('cin') && Math.random() < .25)) m.st.burn = { t: 3, d: Math.max(m.st.burn ? m.st.burn.d : 0, d * .22 * (1 + (S.a.queima || 0) / 100)) }; if (I.chill || o.chill) m.st.chill = 3; if (I.shock) m.st.shock = 4;
    if (o.freeze) { if (m.boss) m.st.chill = 3; else m.st.freeze = o.freeze * (m.elite ? .5 : 1); } if (o.stun && !m.boss) m.st.stun = o.stun * (m.elite ? .5 : 1);
    if ((o.stun || o.freeze) && !m.boss && m.dash) m.dash = null;
    if (o.push && !m.boss) { const a = Math.atan2(m.x - o.px, m.z - o.pz); m.kx = Math.sin(a) * o.push; m.kz = Math.cos(a) * o.push; }
    if (m.boss && !(m.broken > 0)) stagger(m, d / m.max * 100 * (m.atk ? 1.4 : 1) + (o.stun ? 5 * o.stun : 0) + (o.freeze ? 4 : 0));
    if (I.id === 'orbe' && S.flags.has('inv2') && p.cds.nova) p.cds.nova -= .3;
    if (el !== 'fis') { p.elemT[el] = 6; if (S.flags.has('com2') && I.id !== 'meteoro' && I.id[0] !== '_' && !(p.comCd[el] > 0)) { p.comCd[el] = 3; cast('meteoro', p, m, { free: true, noEcho: true }); } }
    if (m.hp <= 0) die(m, I);
  };
  // ---- especializações: o que elas lançam vale uma fração do teu dano por segundo, para acompanhar o equipamento
  const proprio = (id, k, elem = 'fis') => ({ id, elem, dmg: g.S.dps * k, crit: 0, critD: 0, elite: g.S.a.elite || 0, execute: 0, leech: 0 });
  const frenesi = () => { const p = g.p, F = g.S.flags; p.fren = Math.min(F.has('dev1') ? 20 : 10, p.fren + 1); p.buffs.fren = 5; };
  const riposta = () => { const p = g.p, F = g.S.flags; if (p.cds._bal > 0) return; p.cds._bal = .7; const r = 3.4 * (1 + (g.S.a.area || 0) / 100); g.gain(8); fx.ring(p.x, p.z, r, 0xffd88a, .35); fx.disc(p.x, p.z, r, 0xffc060, .3, .3); fx.burst(p.x, 1.1, p.z, 0xffe0a0, 26, { speed: 9, up: 4 }); fx.kick(.15); area(p.x, p.z, r, proprio('_bal', F.has('bal2') ? .48 : .3), 1, { push: 4 }); if (F.has('bal2')) g.heal(g.S.life * .03); };
  const renascer = () => { const p = g.p; p.cds._fen = 45; p.life = g.S.life * .5; p.inv = 1.8; fx.ring(p.x, p.z, 7, 0xff8a3a, .8); fx.sphere(p.x, 1, p.z, 6, 0xff7a2a, .5); fx.burst(p.x, 1, p.z, 0xffa04a, 120, { speed: 10, up: 12, time: 1.1 }); fx.light(p.x, 3, p.z, 0xff8a3a, 220); fx.kick(.8); G.emit('sfx', 'boom'); note('Renasceste das cinzas', '#ffb06a'); area(p.x, p.z, 6, proprio('_fen', 2, 'fogo'), 1, { push: 8 }); };
  const noWolves = () => { for (const w of g.p.wolves) { w.model.root.removeFromParent(); G.disposeModel(w.model); } g.p.wolves = []; };
  // O lobo-espírito: morde quem estiver perto de ti, volta quando não há ninguém e reaparece a teu lado se se perder.
  const wolves = dt => {
    const p = g.p, z = g.z, F = g.S.flags, n = p.life <= 0 || !F.has('lob') ? 0 : F.has('lob1') ? 2 : 1;
    while (p.wolves.length > n) { const w = p.wolves.pop(); fx.burst(w.x, .8, w.z, 0x9fe8c0, 24, { up: 5, g: -1 }); w.model.root.removeFromParent(); G.disposeModel(w.model); }
    while (p.wolves.length < n) { const w = { x: p.x, z: p.z, r: .4, ang: p.ang, t: G.rand(0, 9), cd: 0, far: 1, side: p.wolves.length ? -1 : 1, model: G.monsterModel('loboalma', false) }; w.model.root.scale.setScalar(.95); w.model.mat.emissive.setHex(0x1f7a55); w.model.mat.opacity = .88; scene.add(w.model.root); p.wolves.push(w); }
    for (const w of p.wolves) {
      w.t += dt; w.cd -= dt; const lado = p.ang + Math.PI + w.side * .9, hx = p.x + Math.sin(lado) * 1.9, hz = p.z + Math.cos(lado) * 1.9; let mv = false, act = -1;
      if (w.far || D2(w, p) > 17) { w.far = 0; const f = G.nearestFloor(z.map, hx, hz) || [p.x, p.z]; w.x = f[0]; w.z = f[1]; w.tg = null; fx.burst(w.x, .8, w.z, 0x9fe8c0, 20, { up: 5, g: -1 }); }
      if (w.tg && (!alive(w.tg) || D2(w.tg, p) > 14)) w.tg = null;
      if (!w.tg && (w.look = (w.look || 0) - dt) <= 0) { w.look = .25; let bd = 11; for (const m of z.mons) if (alive(m) && (m.awake || D2(m, p) < 7)) { const d = D2(m, w) + (p.wolves.some(o => o !== w && o.tg === m) ? 3 : 0) - (m === p.lastHit ? 3 : 0); if (d < bd && D2(m, p) < 12 && G.sight(z.map, w.x, w.z, m.x, m.z)) { bd = d; w.tg = m; } } }
      const T = w.tg, tx = T ? T.x : hx, tz = T ? T.z : hz, d = Math.hypot(tx - w.x, tz - w.z), stop = T ? T.r + 1 : .5;
      if (w.bite) { w.bite.t += dt; act = w.bite.t / .4; if (!w.bite.hit && act > .5) { w.bite.hit = 1; const m = w.bite.m; if (alive(m) && D2(m, w) < m.r + 2.2) { fx.slash(w.x, w.z, w.ang, 1.9, 1.6, 0x9fe8c0, .8); g.hit(m, proprio('_lobo', .22), 1, { quiet: true }); m.mark = g.time + 4; } } if (act >= 1) { w.bite = null; act = -1; } }
      else if (T && d < stop + .5) { w.ang = Math.atan2(T.x - w.x, T.z - w.z); if (w.cd <= 0) { w.cd = .9; w.bite = { t: 0, m: T }; } }
      if (d > stop && !w.bite) { const sp = Math.min(T ? 10.5 : Math.max(5, d * 3.2), 12), ox = w.x, oz = w.z; w.ang = Math.atan2(tx - w.x, tz - w.z); G.moveCircle(z.map, w, (tx - w.x) / d * Math.min(d, sp * dt), (tz - w.z) / d * Math.min(d, sp * dt)); mv = true; if (Math.hypot(w.x - ox, w.z - oz) < sp * dt * .2) { w.pr = (w.pr || 0) + dt; if (w.pr > .7) { w.pr = 0; w.tg = null; w.far = D2(w, p) > 4 ? 1 : 0; } } else w.pr = 0; }
      const R = w.model.root; R.position.set(w.x, 0, w.z); const da = ((w.ang - R.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; R.rotation.y += da * Math.min(1, dt * 12); G.animate(w.model, { t: w.t, moving: mv, act, anim: 'swing', speed: 1.7 }, dt);
      if (Math.random() < dt * 10) fx.burst(w.x, .8, w.z, 0x9fe8c0, 1, { speed: .5, up: 1.2, g: .5, size: .5, time: .7 });
    }
  };
  // Guardiões: o dano enche a barra de atordoamento, mais ainda a meio de um golpe deles. Cheia, param e sofrem mais.
  const STAG = 26, stagger = (m, v) => {
    m.stag = (m.stag || 0) + v; if (m.stag < STAG) return; m.stag = 0; m.broken = 3.4; m.atk = m.dash = null; m.tok = (m.tok || 0) + 1; m.spec = 1;
    fx.ring(m.x, m.z, 5, 0xffe08a, .6); fx.burst(m.x, 2, m.z, 0xffe08a, 60, { speed: 8, up: 8 }); fx.kick(.6); g.text(m.x, 4, m.z, 'Atordoado', '#ffe08a', 24, 1.4); G.emit('sfx', 'boom');
  };
  // Uma rajada não salta fases: o golpe para no limite, e enquanto o guardião muda de fase nada o fere.
  // Couraça: quem o mataria em menos de 55 s vê parte do excesso perder-se, para a luta ter tempo de acontecer. Abaixo desse ritmo conta tudo.
  const wound = (m, d) => {
    if (m.boss) { if (m.guard > 0) return 0; m.raj = (m.raj || 0) * Math.exp(((m.rajT || 0) - g.time) / 3) + d / m.max / 3; m.rajT = g.time; if (m.raj > 1 / 55) d *= (1 / 55 / m.raj) ** .7; const f = G.BOSS_PHASES[m.phase || 0]; if (f) d = Math.min(d, Math.max(0, m.hp - m.max * f + 1)); }
    m.hp -= d; return d;
  };
  g.stagPct = m => m.broken > 0 ? 1 : (m.stag || 0) / STAG;
  const wake = m => { if (m.awake) return; m.awake = true; for (const o of g.z.mons) if (o.pack && o.pack === m.pack) o.awake = true; };
  const die = (m, I) => {
    m.dead = true; m.hp = 0; m.dt = 0; const p = g.p, S = g.S, z = g.z, h = g.hero; h.kills++; G.emit('sfx', m.boss ? 'boss' : 'die');
    fx.burst(m.x, 1, m.z, m.K.ghost ? 0x9fd8ff : 0x9a1a10, m.elite ? 34 : 12, { speed: 6, up: 5 }); fx.scorch(m.x, m.z, m.r * 1.5);
    p.flasks = p.flasks.map(f => Math.min(g.flaskMax(), f + (m.boss ? 60 : m.elite ? 12 : 2.2) * (1 + (S.a.frasco || 0) / 100)));
    if (I && S.flags.has('braseiro') && m.st.burn) { fx.sphere(m.x, 1, m.z, 3, EC.fogo); later(.05, () => area(m.x, m.z, 3, { ...I, id: '_brasa', elem: 'fogo', leech: 0 }, .8, { quiet: true })); }
    if (S.flags.has('prof2') && p.cds.sombra > 0 && (p.profN = (p.profN || 0) + 1) >= 10) { p.profN = 0; p.cds.sombra = 0; }
    if (I && I.id === 'investida' && S.flags.has('ariete')) p.cds.investida = 0;
    if (S.flags.has('dev')) { frenesi(); if (S.flags.has('dev2') && p.fren >= 10) g.heal(S.life * .03, true); } if (S.flags.has('esp1') && p.buffs.veu) p.buffs.veu = Math.min(4, p.buffs.veu + .4);
    if (S.flags.has('cin') && m.st.burn) { const b = m.st.burn; for (const o of z.mons) if (alive(o) && o !== m && D2(o, m) < 4.5 && !(o.st.burn && o.st.burn.d >= b.d)) { o.st.burn = { t: 3, d: b.d }; fx.burst(G.lerp(m.x, o.x, .6), 1, G.lerp(m.z, o.z, .6), 0xff8a3a, 6, { up: 4 }); wake(o); } }
    if (m.K.boom && !m.boom) { m.boom = true; fx.warn(m.x, m.z, 3, .7); later(.7, () => { fx.sphere(m.x, .8, m.z, 3, 0x9adf3a, .4); fx.burst(m.x, 1, m.z, 0x9adf3a, 30, { up: 6 }); if (D2(m, p) < 3 + p.r) hurt(m.dmg * 1.2, 'fogo'); }); }
    if (m.K.split && !m.cria) later(.35, () => { for (const s of [-1, 1]) { const c = g.spawn(m.id, m.x + s * .8, m.z + .3, { cria: true, size: .62, life: .28, awake: true }); c.dmg *= .5; c.kx = s * 5; fx.burst(c.x, .6, c.z, 0xff6a1a, 16, { up: 6 }); } });
    if (S.flags.has('ultima') && p.cds._ult > 0) p.cds._ult = Math.max(.1, p.cds._ult - 1);
    if (m.cria) return g.gainXp(G.monsterXp(z.lvl) * .15); // o que foi invocado não dá saque nem enche a fenda
    const xp = G.monsterXp(z.lvl) * (m.boss ? 40 : m.K.xp * (m.elite === 'raro' ? 6 : m.elite ? 3 : 1)) * (1 + (z.route.bonus || 0) / 250); g.gainXp(xp);
    if (m.boss && !m.eco) return bossDown(m); if (m.aoCair) return m.aoCair();
    const w = m.elite ? 1 : .13 * m.K.xp;
    if (m.elite) { for (let i = 0; i < (m.elite === 'raro' ? 3 : 1); i++) loot(m, 3); if (Math.random() < .5) orb(m); if (Math.random() < .3) gem(m); gold(m, 3); if (Math.random() < .5) drop({ kind: 'shard', n: 2 + Math.floor(z.route.tier / 3), ...near(m) }); }
    else { if (Math.random() < w * 1.1) loot(m, 1); if (Math.random() < w * .45) orb(m); if (Math.random() < w * .17) gem(m); if (Math.random() < .28) gold(m, 1); }
    if (!z.boss) { z.prog += m.weight; if (z.prog >= z.need) callBoss(); }
  };
  const callBoss = (B = G.bossOf(g.z.route.theme), o = {}) => {
    const z = g.z, p = g.p; let at = G.nearestFloor(z.map, p.x + G.rand(-6, 6), p.z - 7) || [p.x, p.z]; z.boss = 1; G.emit('banner', { t: o.titulo || 'O guardião acordou', s: o.nome || B.name }); G.emit('sfx', 'horn'); fx.warn(at[0], at[1], 3.4, 1.8, 0xff5a1a);
    const q = g.time + 1.8; z.vigias.push(() => { if (g.time < q) return false; z.boss = g.spawn(B.id, at[0], at[1], { boss: { ...B, xp: 1 }, awake: true, life: o.life }); z.boss.name = o.nome || B.name; if (o.feito) o.feito(z.boss); fx.ring(at[0], at[1], 9, B.color, .8); fx.burst(at[0], 1, at[1], B.color, 120, { speed: 11, up: 9, time: 1 }); fx.kick(1); fx.light(at[0], 4, at[1], B.color, 260); return true; });
  };
  const bossDown = m => {
    const z = g.z, h = g.hero, t = z.route.tier; z.done = true; fx.kick(1.2); fx.burst(m.x, 2, m.z, 0xffc04a, 200, { speed: 13, up: 13, time: 1.4 }); fx.ring(m.x, m.z, 14, 0xffc04a, 1);
    for (const o of z.mons) if (o.sum && alive(o)) { o.hp = 0; o.dead = true; o.dt = 0; }
    if (z.hist) { for (let i = 0; i < 4; i++) loot(m, 5); gold(m, 10); orb(m); gem(m); drop({ kind: 'shard', n: 6 + t * 2, ...near(m) }); return g.hist.fim(z, m); }
    let up = z.t < 120 ? 3 : z.t < 300 ? 2 : 1; while (up > 1 && G.monsterLevel(t + up) > h.level * 1.25 + 4) up--; const first = t >= h.maxTier; if (first) h.maxTier = t + up; h.bestTimes[t] = Math.min(h.bestTimes[t] || 1e9, Math.round(z.t));
    for (let i = 0; i < 5; i++) loot(m, 6); gold(m, 12); orb(m); orb(m); drop({ kind: 'gem', id: 'gemaHab', n: 1, ...near(m) }); if (first || Math.random() < .5) drop({ kind: 'gem', id: 'gemaSup', n: 1, ...near(m) }); drop({ kind: 'shard', n: 8 + t * 2, ...near(m) });
    // cada guardião larga pelo menos um item que manda na build; no início, de uma habilidade que já possas usar
    for (let i = 0; i < 1 + (z.mods.boss ? 1 : 0) + (t > 2 && Math.random() < .5 ? 1 : 0); i++) { const early = Object.values(G.LEGENDS).filter(l => l.cls === h.cls && G.SKILLS[l.skill].lvl <= h.level + 1); drop({ kind: 'item', it: t <= 2 && early.length ? G.makeItem({ ilvl: ilvl(), cls: h.cls, legend: G.pick(early).id }) : G.makeItem({ ilvl: ilvl(), cls: h.cls, rarity: Math.random() < .68 && ilvl() >= 6 ? 'conjunto' : 'lendario' }), ...near(m) }); }
    const f = G.nearestFloor(z.map, m.x, m.z - 4) || [m.x, m.z]; later(1, () => { portalAt(z, f[0], f[1], 'Voltar ao Santuário', 0x4a9aff, () => g.toHub()); fx.ring(f[0], f[1], 4, 0x4a9aff); });
    G.emit('banner', { t: 'Fenda fechada', s: `${G.clock(z.t)}${first ? ` · desbloqueaste o escalão ${h.maxTier}` : ''}` }); G.emit('save');
  };
  G.clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  // ------------------------------------------------------------ saque
  const near = e => { const f = [e.x + G.rand(-2, 2), e.z + G.rand(-2, 2)]; return G.isFloor(g.z.map, f[0], f[1]) ? { x: f[0], z: f[1] } : { x: e.x, z: e.z }; };
  const ilvl = () => Math.min(G.MAX_ILVL, g.z.lvl);
  const mf = () => g.S.mf + (g.z.route ? g.z.route.bonus : 0) + (g.z.maldito || 0) + g.z.route.tier * 3;
  const loot = (e, boost) => drop({ kind: 'item', it: G.makeItem({ ilvl: ilvl(), cls: g.hero.cls, mf: mf(), boost }), ...near(e) });
  const gold = (e, k) => { for (let i = 0; i < Math.min(4, k); i++) drop({ kind: 'gold', n: Math.max(1, Math.round(G.rand(4, 9) * (1 + g.z.lvl * .5) * k / Math.min(4, k) * (1 + g.S.gold / 100))), ...near(e) }); };
  const orb = e => drop({ kind: 'orb', id: G.weighted(Object.keys(G.ORBS), k => G.ORBS[k].w), n: 1, ...near(e) });
  const gem = e => drop({ kind: 'gem', id: Math.random() < .62 ? 'gemaHab' : 'gemaSup', n: 1, ...near(e) });
  const drop = d => {
    d.color = d.kind === 'item' ? G.RARITY[d.it.rarity].color : d.kind === 'orb' ? G.ORBS[d.id].color : d.kind === 'gem' ? G.GEMS[d.id].color : d.kind === 'shard' ? '#e0303a' : '#f0c040'; d.label = d.kind === 'item' ? G.itemName(d.it) : d.kind === 'orb' ? G.ORBS[d.id].name : d.kind === 'gem' ? G.GEMS[d.id].name : d.kind === 'shard' ? `${d.n} Estilhaços` : `${d.n} de ouro`; d.t = 0;
    d.mesh = new THREE.Group(); const corpo = G.propMesh(G.dropId(d), d.kind === 'gold' ? null : d.color), forte = d.kind !== 'item' || G.RARITY[d.it.rarity].order > 1; corpo.scale.setScalar(d.kind === 'item' ? 1.25 : 1.15); if (d.kind !== 'item') corpo.castShadow = false; d.mesh.add(corpo); if (d.kind !== 'gold') d.mesh.add(G.groundGlow(d.color, d.kind === 'item' ? 2.6 : 1.7, forte ? .5 : .22)); d.mesh.position.set(d.x, 0, d.z); d.mesh.rotation.y = G.rand(0, 6); g.z.root.add(d.mesh); g.z.drops.push(d); dropBeam(d);
    if (d.beam) { fx.light(d.x, 2, d.z, d.color, 120); G.emit('sfx', d.it.rarity === 'conjunto' ? 'set' : 'legend'); } else if (d.kind !== 'gold') G.emit('sfx', d.kind === 'item' ? 'drop' : 'orbdrop'); return d;
  };
  g.drop = drop;
  G.ownedPieces = () => { const o = {}, h = g.hero; if (h) for (const it of [...Object.values(h.equip), ...h.bag, ...h.stash]) if (it && it.set) (o[it.set] = o[it.set] || new Set()).add(it.slot); return o; };
  const dropBeam = d => { if (d.kind === 'item' && ['lendario', 'conjunto'].includes(d.it.rarity)) d.beam = fx.beam(d.x, d.z, d.color); else if (d.kind === 'orb' && G.ORBS[d.id].w < 12) d.beam = null; };
  g.shown = d => d.kind !== 'item' || G.RARITY[d.it.rarity].order >= G.FILTERS[G.opt.filtro].min || g.showAll;
  const take = d => {
    const h = g.hero;
    if (d.kind === 'item') { const i = h.bag.indexOf(null); if (i < 0) { note('Inventário cheio', '#ff9a7a'); return false; } h.bag[i] = d.it; d.it.fresh = true; G.emit('loot', d.it); G.emit('sfx', 'pick'); }
    else if (d.kind === 'gold') { h.gold += d.n; if (g.S.flags.has('avarento')) g.heal(g.S.life * .03); G.emit('sfx', 'gold'); }
    else if (d.kind === 'orb') { h.orbs[d.id] = (h.orbs[d.id] || 0) + d.n; g.text(d.x, 1.6, d.z, d.label, d.color, 14, 1.2); G.emit('sfx', 'orb'); }
    else if (d.kind === 'gem') { h.gems[d.id] = (h.gems[d.id] || 0) + d.n; g.text(d.x, 1.6, d.z, d.label, d.color, 14, 1.4); G.emit('gem', d.id); G.emit('sfx', 'orb'); }
    else { h.shards += d.n; g.text(d.x, 1.6, d.z, `+${d.n} Estilhaços`, d.color, 14, 1.2); G.emit('sfx', 'orb'); }
    d.gone = true; d.mesh.removeFromParent(); if (d.beam) fx.kill(d.beam); G.emit('inv'); return true;
  };
  g.take = take;
  // Legado: entrega as peças devidas e faz crescer as que já deu até ao último nível do Legado
  g.legacy = () => {
    const h = g.hero, L = h.legacy; if (!L || !L.set) return; const top = G.LEGACY[G.LEGACY.length - 1], lvl = Math.min(h.level, top), due = G.LEGACY.filter(l => l <= h.level).length; let news = 0;
    for (const it of [...Object.values(h.equip), ...h.bag, ...h.stash]) if (it && it.gift && G.reforge(it, lvl)) news++;
    while (L.n < due) { const i = h.bag.indexOf(null); if (i < 0) { note('Inventário cheio: há uma peça do Legado à espera', '#ff9a7a'); break; } const it = G.makeItem({ ilvl: lvl, cls: h.cls, set: L.set, slot: G.LEGACY_ORDER.find(s => !(G.ownedPieces()[L.set] || new Set()).has(s)) || G.LEGACY_ORDER[L.n], rarity: 'conjunto' }); it.gift = it.fresh = true; h.bag[i] = it; L.n++; news++; G.emit('loot', it); G.emit('sfx', 'set'); }
    if (news) { g.refresh(); G.emit('inv'); G.emit('save'); }
  };
  g.legacyDue = () => { const h = g.hero; return !!h && h.legacy && !h.legacy.set && h.level >= G.LEGACY[0]; };
  g.gainXp = n => { const h = g.hero; if (h.level >= G.MAX_LEVEL) { h.xp = 0; return; } h.xp += n; while (h.level < G.MAX_LEVEL && h.xp >= G.xpFor(h.level)) { h.xp -= G.xpFor(h.level); h.level++; const p = g.p; g.refresh(); p.life = g.S.life; p.es = g.S.es; p.res = Math.max(p.res, g.S.resMax * .7); fx.beam && fx.ring(p.x, p.z, 7, 0xffd86a, .9); fx.burst(p.x, 1, p.z, 0xffd86a, 110, { up: 12, speed: 4, time: 1.2 }); fx.light(p.x, 4, p.z, 0xffd86a, 200); g.legacy(); G.emit('level', h.level); G.emit('sfx', 'level'); } };

  // ------------------------------------------------------------ formas de ataque
  const breakUrns = (x, y, r) => { for (const e of g.z.objs) if (e.kind === 'urn' && !e.used && Math.hypot(e.x - x, e.z - y) < r + .4) { e.used = true; e.mesh.visible = false; fx.burst(e.x, .5, e.z, 0xa06a40, 14, { up: 5 }); G.emit('sfx', 'urn'); if (Math.random() < .5) gold(e, 1); else if (Math.random() < .12) orb(e); } };
  const area = (x, y, r, I, mul, o = {}) => { let n = 0; for (const m of g.z.mons) if (alive(m) && Math.hypot(m.x - x, m.z - y) < r + m.r) { g.hit(m, I, mul, { px: x, pz: y, ...o }); n++; } breakUrns(x, y, r); return n; };
  const cone = (x, y, ang, r, arc, I, mul, o = {}) => { let n = 0; for (const m of g.z.mons) { if (!alive(m)) continue; const d = Math.hypot(m.x - x, m.z - y); if (d > r + m.r) continue; let a = Math.abs(((Math.atan2(m.x - x, m.z - y) - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (a < arc / 2 || d < m.r + .6) { g.hit(m, I, mul, { px: x, pz: y, ...o }); n++; } } breakUrns(x + Math.sin(ang) * r * .5, y + Math.cos(ang) * r * .5, r * .6); return n; };
  const halos = {}, projMesh = (kind, color) => { const m = new THREE.Mesh(G.shotGeo(kind, color), G.shotMat()); if (kind === 'bola' || kind === 'orbe') { const h = new THREE.Sprite(halos[color] || (halos[color] = new THREE.SpriteMaterial({ map: G.glowTex, color, blending: THREE.AdditiveBlending, transparent: true, opacity: .55, depthWrite: false }))); h.scale.setScalar(kind === 'orbe' ? 3.2 : 1.7); m.add(h); } return m; };
  const shoot = o => { const q = { r: .35, y: 1.15, t: 0, pierce: 0, chain: 0, hitSet: new Set(), trail: true, ...o }; q.vx = Math.sin(q.ang) * q.speed; q.vz = Math.cos(q.ang) * q.speed; q.life = q.range / q.speed; q.color = q.color ?? (q.I ? EC[q.I.elem] : 0xff8a4a); q.mesh = projMesh(q.kind || 'bola', q.color); if (q.size) q.mesh.scale.setScalar(q.size); q.mesh.position.set(q.x, q.y, q.z); q.mesh.rotation.y = q.ang; scene.add(q.mesh); g.z.projs.push(q); return q; };
  const fan = (n, gap, f) => { for (let i = 0; i < n; i++) f((i - (n - 1) / 2) * gap); };
  const ground = o => { const a = { t: 0, tick: .25, nt: 0, ...o }; if (!a.vis && a.color) a.vis = fx.zone(a.x, a.z, a.r, a.color, a.dur); g.z.areas.push(a); return a; };

  // ------------------------------------------------------------ habilidades
  // cast(id, origem, alvo): o que acontece no instante do golpe. Sentinelas e ecos passam por aqui também.
  const cast = g.cast = (id, from, to, o = {}) => {
    const S = g.S, I = S.info[id], K = I.K, F = S.flags, p = g.p, c = EC[I.elem], x = from.x, y = from.z, ang = Math.atan2(to.x - x, to.z - y), mul = o.mul || 1, R = I.radius; let ax = to.x, az = to.z;
    if (K.range) { const d = Math.hypot(ax - x, az - y); if (d > K.range) { ax = x + (ax - x) / d * K.range; az = y + (az - y) / d * K.range; } }
    const P = { x: x + Math.sin(ang) * .7, z: y + Math.cos(ang) * .7, speed: K.speed, range: K.range, I, mul, pierce: I.pierce, chain: I.chain };
    if (I.echo && !o.noEcho) later(.26, () => { if (g.p.life > 0) cast(id, from, to, { ...o, noEcho: true }); });
    if (!o.quiet) G.emit('sfx', 'cast_' + (K.mult ? I.elem === 'fis' ? K.anim === 'shoot' ? 'bow' : 'melee' : I.elem : 'util'));
    switch (id) {
      case 'golpe': { const all = F.has('perpetuo'), n = cone(x, y, ang, 3.3, all ? 6.3 : 2.1, I, mul, { push: 3 }); fx.slash(x, y, ang, 3.4, all ? 6.2 : 2.2, all ? 0xffb04a : 0xf0e0c8); if (n && !o.free) g.gain(K.gain + (n - 1) * 2); break; }
      case 'martelo': { const d = Math.min(2.6, Math.hypot(ax - x, az - y)), hx = x + Math.sin(ang) * d, hz = y + Math.cos(ang) * d; area(hx, hz, R, I, mul, { push: 5 }); fx.ring(hx, hz, R, 0xffc080); fx.scorch(hx, hz, R * .8); fx.burst(hx, .3, hz, 0xc09a70, 26, { up: 7, speed: 7 }); fx.kick(.35); if (F.has('colosso') && !o.noWave) later(.3, () => { area(hx, hz, R * 1.7, I, mul * .8, { stun: .6 }); fx.ring(hx, hz, R * 1.7, 0xff8a3a, .5); fx.kick(.5); fx.burst(hx, .3, hz, 0xff8a3a, 40, { up: 9, speed: 10 }); }); break; }
      case 'redemoinho': area(x, y, R, I, mul, { quiet: Math.random() < .5 }); fx.slash(x, y, g.time * 22, R, 4.6, F.has('vend6') ? 0x9adcff : 0xe8dcc8); if (F.has('ciclone')) for (const m of g.z.mons) if (alive(m) && !m.boss && D2(m, p) < 8 && D2(m, p) > 1.6) { const a = Math.atan2(p.x - m.x, p.z - m.z); G.moveCircle(g.z.map, m, Math.sin(a) * .7, Math.cos(a) * .7); } if (F.has('vend6') && !o.noT && Math.random() < .4) shoot({ ...P, x, z: y, ang: G.rand(0, 6.28), speed: 5, range: 9, kind: 'tornado', color: 0x9adcff, pierce: 99, chain: 0, mul: mul * .5, r: .9, trail: false, spin: true }); break;
      case 'salto': break; // resolve-se ao cair, em land()
      case 'fenda': fan((F.has('tremor') ? 3 : 1) + I.projs, .3, a => shoot({ ...P, ang: ang + a, kind: 'fenda', color: 0xd8a070, pierce: 99, r: 1.05, y: .8, crack: true })); fx.kick(.2); break;
      case 'terramoto': quake(x, y, mul); break;
      case 'investida': case 'sombra': break;
      case 'grito': p.buffs.grito = I.dur * (F.has('juramento') ? 2 : 1); if (F.has('juramento')) g.heal(S.life * .3); fx.ring(x, y, 9, 0xffb04a, .6); fx.burst(x, 1.6, y, 0xffb04a, 50, { speed: 9 }); for (const m of g.z.mons) if (alive(m) && D2(m, p) < 9) { wake(m); if (!m.boss) m.st.stun = .8; } g.gain(K.gain); break;
      case 'dardo': fan(1 + I.projs, .16, a => shoot({ ...P, ang: ang + a, pierce: F.has('centelha') ? 99 : I.pierce, gain: o.free ? 0 : K.gain, size: .8 })); break;
      case 'bolafogo': fan((F.has('contida') ? 3 : 1) + I.projs, .22, a => shoot({ ...P, ang: ang + a, boom: R, size: 1.3 })); break;
      case 'nova': area(x, y, R, I, mul, { freeze: 2 }); fx.ring(x, y, R, c, .5); fx.disc(x, y, R, c, .7, .35); fx.burst(x, .6, y, 0xcfefff, 70, { speed: R * 2.6, up: 3, g: -4 }); fx.light(x, 2, y, c, 130); if (F.has('inv4')) p.buffs.inv4 = 5; break;
      case 'cadeia': {
        const far = F.has('trovao'); let n = 5 + I.chain + I.projs + (far ? 5 : 0), cur = null, px = x, pz = y, py = 1.7; const used = new Set(), live = g.z.mons.filter(alive);
        let first = live.filter(m => D2(m, from) < K.range + m.r).sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z))[0];
        if (!first || Math.hypot(first.x - to.x, first.z - to.z) > 7) { fx.bolt(x, 1.7, y, ax, .3, az); break; }
        for (cur = first; cur && n-- > 0;) { fx.bolt(px, py, pz, cur.x, 1.1, cur.z); g.hit(cur, I, mul); used.add(cur); px = cur.x; pz = cur.z; py = 1.1; const prev = cur; let c2 = live.filter(m => alive(m) && m !== prev && !used.has(m) && Math.hypot(m.x - px, m.z - pz) < 7); if (!c2.length && far) c2 = live.filter(m => alive(m) && (m !== prev || m.boss || m.elite) && Math.hypot(m.x - px, m.z - pz) < 7); cur = c2.sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))[0]; }
        fx.light(px, 2, pz, c, 110); break; }
      case 'teleporte': { const f = G.isFloor(g.z.map, ax, az) ? [ax, az] : G.nearestFloor(g.z.map, ax, az, 4); if (!f) break; fx.burst(x, 1, y, c, 40); fx.ring(x, y, 2, c); p.x = f[0]; p.z = f[1]; p.path = []; p.inv = Math.max(p.inv, .3); fx.burst(p.x, 1, p.z, c, 40); fx.ring(p.x, p.z, 2.4, c); fx.light(p.x, 2, p.z, c, 90); if (F.has('vazio')) cast('nova', p, p, { free: true, noEcho: true }); break; }
      case 'orbe': fan(1 + I.projs, .4, a => shoot({ ...P, ang: ang + a, kind: 'orbe', color: 0x9fe0ff, pierce: 99, chain: 0, r: .1, orb: R, mul, spin: true })); break;
      case 'meteoro': { const n = F.has('cadente') && !o.small ? 3 : 1; for (let i = 0; i < n; i++) { const mx = i ? ax + G.rand(-3.6, 3.6) : ax, mz = i ? az + G.rand(-3.6, 3.6) : az; meteor(mx, mz, R * (i ? .75 : 1), I, mul * (i ? .6 : 1), K.delay + i * .18); } break; }
      case 'hidra': { const mx = F.has('cabecas') ? 3 : 1, hs = g.z.areas.filter(a => a.kind === 'hidra'); while (hs.length >= mx) hs.shift().t = 1e9; const m = G.propMesh('hidra'); m.position.set(ax, 0, az); scene.add(m); fx.ring(ax, az, 2, c); ground({ kind: 'hidra', x: ax, z: az, r: 1, dur: I.dur, tick: .7 / I.speed, I, mul, mesh: m }); break; }
      case 'tiro': fan(1 + I.projs, .12, a => shoot({ ...P, ang: ang + a, kind: 'flecha', color: 0xf0e4cc, gain: o.free ? 0 : K.gain })); break;
      case 'multitiro': fan(9 + I.projs * 2, .1, a => shoot({ ...P, ang: ang + a, kind: 'flecha', color: F.has('prof6') ? 0xb070ff : F.has('horizonte') ? 0xff9a4a : 0xf0e4cc, boom: F.has('horizonte') ? 1.7 : 0, boomMul: .5 })); break;
      case 'leque': area(x, y, R, I, mul, { chill: true }); fx.ring(x, y, R, 0xd8e0ea, .3); for (let i = 0; i < 14; i++) shoot({ x, z: y, ang: i * .449, speed: 26, range: R, dud: true, kind: 'flecha', color: 0xdfe6ee }); break;
      case 'perfurante': fan(1 + I.projs, .14, a => shoot({ ...P, ang: ang + a, kind: 'flecha', color: 0xc0a8ff, size: 1.8, pierce: 99, r: .7, back: F.has('vibora'), glow: true })); break;
      case 'armadilha': { const n = F.has('furtivo') ? 3 : 1; for (let i = 0; i < n; i++) { const tx = ax + (i ? G.rand(-2.6, 2.6) : 0), tz = az + (i ? G.rand(-2.6, 2.6) : 0); if (!G.isFloor(g.z.map, tx, tz)) continue; const m = G.propMesh('armadilha'); m.position.set(tx, 0, tz); scene.add(m); p.traps.push(ground({ kind: 'trap', x: tx, z: tz, r: R, dur: 40, tick: .1, I, mul, mesh: m, arm: n > 1 ? 0 : .5 })); } p.traps = p.traps.filter(t => t.t < t.dur); while (p.traps.length > (n > 1 ? 9 : 5)) p.traps.shift().t = 1e9; break; }
      case 'chuva': ground({ kind: 'chuva', x: ax, z: az, r: R, dur: I.dur, tick: .25, I, mul: mul * .25 / K.dur, color: 0x7fc8ff, follow: F.has('tempestade') }); break;
      case 'sentinela': { const mx = 2 + (F.has('pred2') ? 2 : 0); while (p.sentries.length >= mx) p.sentries.shift().t = 1e9; const m = G.propMesh('sentinela'); m.position.set(ax, 0, az); scene.add(m); fx.ring(ax, az, 1.6, 0x9adf6a); p.sentries.push(ground({ kind: 'sentinela', x: ax, z: az, r: 1, dur: F.has('pred2') ? 1e8 : I.dur, tick: .55 / I.speed, I, mul, mesh: m })); break; }
    }
    if (F.has('pred4') && PRED.includes(id) && !o.sentry) for (const s of p.sentries) cast(id, s, to, { sentry: true, free: true, quiet: true, mul: .6 });
  };
  const quake = (x, y, mul) => { const I = g.S.info.terramoto; g.p.quakes = (g.p.quakes || []).filter(q => q.t < q.dur); g.p.quakes.push(ground({ kind: 'quake', x, z: y, r: I.radius, dur: I.dur, tick: .4, I, mul: mul * .4 / I.K.dur, color: 0xff5a1a })); fx.kick(.5); fx.burst(x, .3, y, 0xff7a2a, 50, { speed: 8, up: 8 }); fx.light(x, 2, y, 0xff5a1a, 140); };
  const meteor = (x, z, r, I, mul, delay, foe) => {
    const m = new THREE.Group(), pedra = G.propMesh('rochedo'), rasto = new THREE.Mesh(G.shotGeo('rasto', 0xff6a1a), G.shotMat()); pedra.castShadow = false; rasto.lookAt(7, -17, 5); m.add(rasto, pedra); m.scale.setScalar(r * .28); if (!foe) fx.zone(x, z, r, 0xff7a2a, delay);
    fx.add(m, delay, q => { const k = 1 - q; m.position.set(x - k * 7, .5 + k * 17, z - k * 5); pedra.rotation.x = q * 9; pedra.rotation.z = q * 6; if (Math.random() < .7) fx.burst(m.position.x, m.position.y, m.position.z, 0xff7a2a, 2, { size: 1.1, speed: 1, up: 1, g: 0, time: .5 }); });
    later(delay, () => { fx.sphere(x, .6, z, r, 0xff8a3a, .4); fx.ring(x, z, r * 1.15, 0xffb04a, .45); fx.scorch(x, z, r); fx.burst(x, .6, z, 0xff7a2a, 46, { speed: 9, up: 9, size: .7, time: .8 }); fx.light(x, 3, z, 0xff7a2a, 190); fx.kick(.4); G.emit('sfx', 'boom'); if (foe) { if (Math.hypot(g.p.x - x, g.p.z - z) < r + .3) hurt(foe, 'fogo'); } else { area(x, z, r, I, mul); ground({ kind: 'burn', x, z, r: r * .8, dur: 2.4 * (I.dur || 1) || 2.4, tick: .4, I: { ...I, id: '_burn', dmg: I.dmg, leech: 0 }, mul: mul * .05, color: 0xff6a1f }); } });
  };

  // ------------------------------------------------------------ jogador
  g.gain = n => { g.p.res = Math.min(g.S.resMax, g.p.res + n); };
  g.heal = (n, quiet) => { const p = g.p; if (p.life <= 0) return; n *= 1 - ((g.z.mods && g.z.mods.heal) || 0); if (!quiet && p.life < g.S.life && n > 1) g.text(p.x, 2.8, p.z, '+' + G.fmt(n), '#7fe07a', 14); p.life = Math.min(g.S.life, p.life + n); };
  const hurt = g.hurt = (n, el, src, dot) => {
    const p = g.p, S = g.S, F = S.flags; if (p.life <= 0 || p.inv > 0 || g.god) return;
    if (!dot) { if (Math.random() < S.dodge) { g.text(p.x, 2.8, p.z, 'Esquiva', '#bfe8a0', 13); return; } if (Math.random() * 100 < (el === 'fis' ? S.block : F.has('bal1') ? S.block / 2 : 0)) { g.text(p.x, 2.8, p.z, 'Bloqueio', '#c8d0da', 13); G.emit('sfx', 'block'); if (F.has('bal')) riposta(); return; } }
    if (el === 'fis') n *= 1 - S.mitig * (p.buffs.grito ? 1.2 : 1); else n *= 1 - (Math.max(-60, S.res[el] - ((g.z.mods && g.z.mods.res) || 0))) / 100;
    if (p.buffs.grito) n *= .85; if (p.buffs.pedra) n *= .4; n *= S.taken;
    if (F.has('vend4') && p.channel === 'redemoinho') n *= .4; if (F.has('inv4') && p.buffs.inv4) n *= .5; if (F.has('prof4') && p.buffs.prof4) n *= .5; if (F.has('bal3') && p.life < S.life * .35) n *= .65; if (F.has('lob3') && p.wolves.length) n *= .8; if (F.has('esp3') && p.buffs.veu) n *= .6;
    if (F.has('com4')) n *= Math.pow(.82, ['fogo', 'gelo', 'raio'].filter(e => p.elemT[e] > 0).length);
    if (F.has('mont4') && (p.quakes || []).some(q => q.t < q.dur && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 2)) n *= .6;
    if (src && S.a.espinhos && el === 'fis') g.hit(src, { ...S.info[g.hero.bar[0]] || S.info[Object.keys(S.info)[0]], id: '_esp', dmg: n * S.a.espinhos / 100 * 6, leech: 0, elem: 'fis' }, 1, { quiet: true });
    p.still = 0; if (F.has('mente')) { const t = Math.min(p.res * S.life / 200, n * .35); n -= t; p.res -= t / S.life * 200; }
    if (p.es > 0) { const t = Math.min(p.es, n); p.es -= t; n -= t; }
    p.life -= n; p.hurtT = .25; if (n > S.life * .12) { fx.kick(.3); } if (!dot && n > 0) G.emit('sfx', 'hurt');
    if (p.life <= 0) { if (F.has('cin3') && !(p.cds._fen > 0)) return renascer(); if (F.has('vigilia') && !(p.cds._vig > 0)) { p.cds._vig = 60; p.life = S.life * .4; p.inv = 1.5; fx.ring(p.x, p.z, 6, 0xffe0a0, .6); note('A Vigília segurou-te', '#ffe0a0'); return; } p.life = 0; p.channel = null; p.act = null; p.path = []; g.hero.deaths++; const h = g.hero; h.xp = Math.max(0, h.xp - G.xpFor(h.level) * .08); fx.burst(p.x, 1, p.z, 0xa01810, 60, { up: 7 }); G.emit('sfx', 'death'); G.emit('dead'); G.emit('save'); }
  };
  g.revive = () => { const p = g.p; p.life = g.S.life; p.es = g.S.es; p.inv = 3; p.flasks = [Math.max(30, p.flasks[0]), Math.max(30, p.flasks[1])]; p.model.root.rotation.x = 0; fx.ring(p.x, p.z, 5, 0xffe0a0, .7); };
  g.flask = i => { const p = g.p; if (!p || p.life <= 0 || p.flasks[i] < 20 || p.buffs['fr' + i]) { if (p && p.flasks[i] < 20) note('Frasco sem cargas', '#c8b8a0'); return; } p.flasks[i] -= 20; p.buffs['fr' + i] = i ? 2 : 1.6; if (!i) g.heal(g.S.life * .2); G.emit('sfx', 'flask'); fx.burst(p.x, 1.4, p.z, i ? new THREE.Color(g.S.C.resColor).getHex() : 0xff3a3a, 24, { up: 5, speed: 2 }); };
  g.dodge = () => { const p = g.p, n = g.in; if (!p || p.life <= 0 || p.roll || p.cds._roll > 0 || (p.act && p.act.lock)) return; let dx = n.dx, dz = n.dz; if (!dx && !dz) { if (p.path.length && G.opt.mover !== 1) { dx = p.path[0][0] - p.x; dz = p.path[0][1] - p.z; } else { dx = n.aimX - p.x; dz = n.aimZ - p.z; } } const L = Math.hypot(dx, dz) || 1; p.roll = { t: 0, dur: .38, dx: dx / L, dz: dz / L }; p.inv = Math.max(p.inv || 0, .32); p.cds._roll = .75; p.rootT = 0; p.act = null; p.channel = null; p.ang = Math.atan2(dx, dz); p.path = []; G.emit('sfx', 'roll'); aoRolar(); };
  const aoRolar = () => {
    const p = g.p, F = g.S.flags; if (g.z.kind === 'hub') return;
    if (F.has('cro') && !(p.cds._cro > 0)) { p.cds._cro = 8; p.buffs.cro = F.has('cro3') ? 5 : 3; if (F.has('cro3')) g.gain(g.S.resMax * .3); fx.ring(p.x, p.z, 15, 0x8fd0ff, .9); fx.disc(p.x, p.z, 15, 0x4a90d0, .8, .22); G.emit('sfx', 'shrine'); }
    if (F.has('esp') && !(p.cds._esp > 0)) { p.cds._esp = 6; p.buffs.veu = 2; fx.burst(p.x, 1.1, p.z, 0xc09aff, 40, { up: 4, g: 0, time: .9 }); fx.ring(p.x, p.z, 2.6, 0xc09aff, .4); }
    if (F.has('esp2') && !(p.cds._ven > 0)) { p.cds._ven = 3; ground({ kind: 'veneno', x: p.x, z: p.z, r: 2.6, dur: 3.2, tick: .4, I: proprio('_ven', .12), mul: 1, color: 0x8ae04a }); }
  };
  g.moveTo = (x, y) => { const p = g.p; if (p.life <= 0) return; p.goal = null; p.path = G.wide(g.z.map, p.x, p.z, x, y) ? [[x, y]] : G.findPath(g.z.map, p.x, p.z, x, y); };
  g.goTo = (kind, ref) => { const p = g.p; if (p.life <= 0) return; g.moveTo(ref.x, ref.z); p.goal = { kind, ref }; };
  // o que está ao alcance da mão: objetos e saque, ou só saque
  g.reach = only => { const p = g.p, z = g.z; if (!p || p.life <= 0) return null; let best = null, bd = 4.5; if (!only) for (const o of z.objs) if (o.use && !o.used) { const d = D2(o, p) - o.r; if (d < bd) { bd = d; best = ['use', o]; } } for (const d of z.drops) if (!d.gone && g.shown(d)) { const k = D2(d, p); if (k < bd) { bd = k; best = ['pick', d]; } } return best; };
  g.interact = only => { const best = g.reach(only); if (best) g.goTo(...best); return !!best; };
  g.useCost = I => { let c = I.cost * (1 + ((g.z.mods && g.z.mods.cost) || 0)); return g.p.buffs.fonte ? 0 : c; };
  const pay = I => { const p = g.p, c = g.useCost(I); if (!c) return true; if (g.S.flags.has('sangue')) { const l = c / 100 * g.S.life * .35; if (p.life <= l) return false; p.life -= l; return true; } if (p.res < c) return false; p.res -= c; return true; };
  const tryUse = (slot, n) => {
    const h = g.hero, id = h.bar[slot], p = g.p; if (!id || p.act || p.roll) return false; if (g.z.kind === 'hub') { return false; }
    if (!G.skillUnlocked(h, id)) return false; const I = g.S.info[id], K = I.K;
    if (p.cds[id] > 0) return false; let tx = n.aimX, tz = n.aimZ, tg = n.hover && n.hover.hp > 0 ? n.hover : null;
    if (n.auto || (!tg && K.range <= 4 && !n.stand)) { const near = nearest(p.x, p.z, n.auto ? K.range > 4 || !K.range ? 16 : 12 : 0); if (n.auto && near) { tg = near; } else if (n.auto) { tx = p.x + Math.sin(p.ang) * 6; tz = p.z + Math.cos(p.ang) * 6; } }
    if (tg) { tx = tg.x; tz = tg.z; if (K.tags.includes('corpo') && K.range && K.range < 5 && !n.stand && !(n.dx || n.dz)) { if (D2(tg, p) > K.range + tg.r - .3) { if (!p.path.length || g.time - (p.chT || 0) > .2) { p.chT = g.time; g.moveTo(tg.x, tg.z); } p.chasing = .15; return true; } } }
    if (K.channel) { if (p.channel !== id) { if (p.res < g.useCost(I) * .5 && !g.S.flags.has('sangue')) { note('Falta ' + g.S.C.res); return false; } p.channel = id; p.chN = 0; } return true; }
    if (!pay(I)) { note(g.S.flags.has('sangue') ? 'Vida insuficiente' : 'Falta ' + g.S.C.res); return false; }
    const ang = Math.atan2(tx - p.x, tz - p.z); p.ang = ang; p.path = []; if (I.cd) p.cds[id] = I.cd; if (id === 'salto' || id === 'investida') g.gain(K.gain);
    p.act = { id, t: 0, dur: I.time * (p.buffs.pressa ? .8 : 1) / (1 + .015 * p.fren), fired: false, tx, tz, sx: p.x, sz: p.z, anim: K.anim };
    if (id === 'salto') { const d = Math.hypot(tx - p.x, tz - p.z), k = Math.min(1, K.range / (d || 1)); let ex = p.x + (tx - p.x) * k, ez = p.z + (tz - p.z) * k; if (!G.isFloor(g.z.map, ex, ez)) { const f = G.nearestFloor(g.z.map, ex, ez, 5); if (f) [ex, ez] = f; else { ex = p.x; ez = p.z; } } Object.assign(p.act, { lock: true, ex, ez, dur: .48 }); p.inv = Math.max(p.inv || 0, .5); G.emit('sfx', 'roll'); }
    if (id === 'investida' || id === 'sombra') { const d = Math.min(K.range, Math.max(4, Math.hypot(tx - p.x, tz - p.z))); Object.assign(p.act, { lock: true, dx: Math.sin(ang), dz: Math.cos(ang), v: d / .26, dur: .26, hits: new Set() }); p.inv = Math.max(p.inv || 0, id === 'sombra' ? .5 : .3); G.emit('sfx', 'roll'); if (id === 'sombra') { if (g.S.flags.has('prof2')) g.gain(50); if (g.S.flags.has('prof4')) p.buffs.prof4 = 4; } }
    return true;
  };
  const nearest = g.nearest = (x, y, r) => { let b = null, bd = r; for (const m of g.z.mons) if (alive(m)) { const d = Math.hypot(m.x - x, m.z - y) - m.r; if (d < bd && (d < 4 || G.sight(g.z.map, x, y, m.x, m.z))) { bd = d; b = m; } } return b; };

  // Coração da Última Brasa: onda de fogo de vez em quando, só com alguém para queimar
  const ultima = () => { const p = g.p; if (p.cds._ult > 0 || p.life <= 0 || !g.z.mons.some(m => alive(m) && m.awake && D2(m, p) < 6 + m.r)) return; p.cds._ult = 5; fx.ring(p.x, p.z, 6.5, 0xff8a3a, .5); fx.burst(p.x, .6, p.z, 0xffa04a, 40, { speed: 9, up: 4, time: .6 }); fx.light(p.x, 2, p.z, 0xff8a3a, 130); g.heal(g.S.life * .05, true); area(p.x, p.z, 6.5, proprio('_ult', 1.5, 'fogo'), 1, { quiet: true }); };
  const player = dt => {
    if (g.S.flags.has('ultima')) ultima();
    const p = g.p, S = g.S, n = g.in, z = g.z, F = S.flags; p.t += dt; p.moving = false; p.inv = Math.max(0, (p.inv || 0) - dt); p.hurtT = Math.max(0, (p.hurtT || 0) - dt); p.still += dt;
    for (const k in p.cds) if (p.cds[k] > 0) p.cds[k] -= dt * (p.buffs.cro && k[0] !== '_' && F.has('cro1') ? 2 : 1); for (const k in p.buffs) if ((p.buffs[k] -= dt) <= 0) delete p.buffs[k]; if (!p.buffs.fren) p.fren = 0; for (const k in p.elemT) p.elemT[k] -= dt; for (const k in p.comCd) p.comCd[k] -= dt;
    const M = p.model; if (p.life <= 0) { M.root.rotation.x = Math.max(-1.5, M.root.rotation.x - dt * 5); M.root.position.set(p.x, .15, p.z); return; }
    g.heal(S.regen * dt, true); if (p.buffs.fr0) g.heal(S.life * .22 * dt, true); if (p.buffs.fr1) g.gain(S.resMax * .4 * dt);
    if (S.resRegen > 0 || p.still > 4) p.res = G.clamp(p.res + S.resRegen * dt, 0, S.resMax); if (p.still > 3 && p.es < S.es) p.es = Math.min(S.es, p.es + S.es * .25 * dt);
    let sp = S.move * (p.buffs.pressa ? 1.3 : 1) * (p.chillT > 0 ? .7 : 1) * (p.rootT > 0 ? .06 : 1); p.chillT = Math.max(0, (p.chillT || 0) - dt); p.rootT = Math.max(0, (p.rootT || 0) - dt); p.chasing = Math.max(0, (p.chasing || 0) - dt);
    let anim = '', act = -1;
    if (p.roll) { p.roll.t += dt; G.moveCircle(z.map, p, p.roll.dx * 17 * dt, p.roll.dz * 17 * dt); act = p.roll.t / p.roll.dur; anim = 'roll'; if (act >= 1) p.roll = null; }
    else {
      if (p.channel && !n.held.some((v, i) => v && g.hero.bar[i] === p.channel)) p.channel = null;
      for (const i of [1, 2, 3, 4, 5, 0]) if (n.held[i] && !(p.channel && g.hero.bar[i] === p.channel)) if (tryUse(i, n) && !p.channel) break;
      if (p.channel) { const I = S.info[p.channel]; anim = 'spin'; act = .5; p.chN -= dt; if (p.chN <= 0) { p.chN += I.time / (1 + .015 * p.fren); const c = { ...I, cost: I.cost * I.K.time }; if (!pay(c)) { p.channel = null; note('Falta ' + S.C.res); } else cast(p.channel, p, { x: n.aimX, z: n.aimZ }, { noEcho: true, quiet: Math.random() < .6 }); } if (F.has('vend2')) sp *= 1.4; if (!n.dx && !n.dz) { let tx = n.aimX, tz = n.aimZ; if (n.auto) { const m = nearest(p.x, p.z, 14); if (m) { tx = m.x; tz = m.z; } else tx = p.x, tz = p.z; } const d = Math.hypot(tx - p.x, tz - p.z); if (d > .6) { G.moveCircle(z.map, p, (tx - p.x) / d * sp * .85 * dt, (tz - p.z) / d * sp * .85 * dt); } p.path = []; } }
      const A = p.act;
      if (A) {
        A.t += dt; act = Math.min(1, A.t / A.dur); anim = A.anim;
        if (A.id === 'salto') { p.x = G.lerp(A.sx, A.ex, act); p.z = G.lerp(A.sz, A.ez, act); }
        if (A.v) { G.moveCircle(z.map, p, A.dx * A.v * dt, A.dz * A.v * dt); fx.burst(p.x, .8, p.z, A.id === 'sombra' ? 0x8a5ad0 : 0xffa050, 4, { speed: 1, size: .8 }); if (A.id === 'investida') for (const m of z.mons) if (alive(m) && !A.hits.has(m) && D2(m, p) < m.r + 1.6) { A.hits.add(m); g.hit(m, S.info.investida, 1, { push: 8, px: p.x - A.dx, pz: p.z - A.dz, stun: .5 }); } }
        if (!A.fired && act >= .42 && !A.lock) { A.fired = true; cast(A.id, p, { x: A.tx, z: A.tz }); }
        if (act >= 1) { p.act = null; if (A.id === 'salto') { const I = S.info.salto; area(p.x, p.z, I.radius, I, 1, { stun: 1.2 }); fx.ring(p.x, p.z, I.radius, 0xffb070); fx.burst(p.x, .3, p.z, 0xc09a70, 46, { speed: 9, up: 8 }); fx.kick(.6); fx.scorch(p.x, p.z, I.radius); G.emit('sfx', 'boom'); if (F.has('mont2')) quake(p.x, p.z, 1); } if (A.id === 'sombra' && F.has('semeco')) cast('leque', p, p, { free: true }); }
      }
      if (!A || !A.lock) {
        if (n.dx || n.dz) { if (!A) { const L = Math.max(1, Math.hypot(n.dx, n.dz)); G.moveCircle(z.map, p, n.dx / L * sp * dt, n.dz / L * sp * dt); p.moving = true; if (!p.channel) p.ang = Math.atan2(n.dx, n.dz); p.path = []; if (p.goal) p.goal = null; } }
        else if (p.path.length && !A && !p.channel) { const [tx, tz] = p.path[0], d = Math.hypot(tx - p.x, tz - p.z), st = sp * dt; if (d <= st + .06) { p.x = G.isFloor(z.map, tx, tz) ? tx : p.x; p.z = G.isFloor(z.map, tx, tz) ? tz : p.z; p.path.shift(); } else { const ox = p.x, oz = p.z; G.moveCircle(z.map, p, (tx - p.x) / d * st, (tz - p.z) / d * st); p.ang = Math.atan2(tx - p.x, tz - p.z); if (Math.hypot(p.x - ox, p.z - oz) < st * .25) { p.stuck = (p.stuck || 0) + dt; if (p.stuck > .35) { p.path = []; p.stuck = 0; } } else p.stuck = 0; } p.moving = true; }
        if (p.goal) { const r = p.goal.ref, d = D2(r, p) - (r.r || 0); if (r.gone || r.used) p.goal = null; else if (d < 1.5) { const k = p.goal; p.goal = null; p.path = []; p.ang = Math.atan2(r.x - p.x, r.z - p.z); k.kind === 'pick' ? take(r) : r.use && r.use(r); if (g.p !== p || g.z !== z) return; } else if (!p.path.length) p.goal = null; }
      }
    }
    // objetos sólidos do santuário
    for (const o of z.objs) if (!o.used && o.kind !== 'urn' && o.kind !== 'chest' && o.kind !== 'evento') { const d = D2(o, p), m = o.r * .8 + p.r; if (d < m && d > .01 && !(p.act && p.act.lock)) { const nx = (p.x - o.x) / d, nz = (p.z - o.z) / d, s = p.moving ? sp * dt * (Math.sin(p.ang) * -nz + Math.cos(p.ang) * nx < 0 ? -1 : 1) : 0; G.moveCircle(z.map, p, nx * (m - d) - nz * s, nz * (m - d) + nx * s); } }
    M.root.position.set(p.x, 0, p.z); if (anim !== 'spin') { let da = ((p.ang - M.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; M.root.rotation.y += da * Math.min(1, dt * 18); }
    if (g.z.npc) G.animate(g.z.npc, { t: g.time, moving: false, act: -1 }, dt); if (g.z.iris) G.animate(g.z.iris, { t: g.time + 2, moving: false, act: -1 }, dt);
    M.root.visible = !(p.act && p.act.id === 'sombra'); G.animate(M, { t: p.t, moving: p.moving, act, anim, speed: sp / 6.6 }, dt);
    if (M.mat.emissive) { const v = p.buffs.veu ? .22 : 0, q = p.fren * .012; M.mat.emissive.setRGB(p.hurtT * 2 + v * .8 + q, v * .5, v * 1.5); } if (p.fren && Math.random() < dt * p.fren) fx.burst(p.x, 1.2, p.z, 0xff5a2a, 1, { up: 2.5, g: 1, speed: 1, size: .5 }); wolves(dt);
    // mapa descoberto e apanhar o que está perto
    const cx = Math.floor(p.x / G.CELL), cy = Math.floor(p.z / G.CELL); if (cx !== p.cx || cy !== p.cy) { p.cx = cx; p.cy = cy; if (z.kind === 'rift') for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) if (i * i + j * j < 66) { const X = cx + i, Y = cy + j; if (X >= 0 && Y >= 0 && X < G.GRID && Y < G.GRID) z.seen[Y * G.GRID + X] = 1; } G.flow(z.map, cx, cy, 26, z.flow); G.emit('cell'); }
    const auto = [9, 3, 2, 0][G.opt.autoItens]; for (const d of z.drops) if (!d.gone && d.t > .35) { const k = D2(d, p); if (d.kind !== 'item' ? k < 3.2 && (d.kind === 'gold' || d.kind === 'shard' || G.opt.autoOrbes) : k < 2.2 && G.RARITY[d.it.rarity].order >= auto && g.shown(d) && g.hero.bag.includes(null)) take(d); }
  };

  // ------------------------------------------------------------ inimigos: pensar
  const foeShot = (m, ang, o = {}) => shoot({ x: m.x + Math.sin(ang) * (m.r + .2), z: m.z + Math.cos(ang) * (m.r + .2), ang, speed: 11, range: 18, foe: m, dmg: m.dmg, el: 'fogo', kind: 'bola', color: 0xff6a2a, ...o });
  const steer = (m, tx, tz, sp, dt) => { let dx = tx - m.x, dz = tz - m.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; m.ang = Math.atan2(dx, dz); m.moving = true; G.moveCircle(g.z.map, m, dx * sp * dt, dz * sp * dt); };
  const follow = (m, sp, dt) => {
    const z = g.z, p = g.p; if ((m.losT = (m.losT || 0) - dt) <= 0) { m.losT = .25 + Math.random() * .15; m.los = G.sight(z.map, m.x, m.z, p.x, p.z); m.free = m.los && G.wide(z.map, m.x, m.z, p.x, p.z, Math.min(m.r, .8)); }
    if (m.free) return steer(m, p.x, p.z, sp, dt); const N = G.GRID, c = Math.floor(m.z / G.CELL) * N + Math.floor(m.x / G.CELL), f = z.flow; if (f[c] < 0) return; let b = c;
    for (const o of [1, -1, N, -N]) if (f[c + o] >= 0 && f[c + o] < f[b]) b = c + o; steer(m, (b % N + .5) * G.CELL, (Math.floor(b / N) + .5) * G.CELL, sp, dt);
  };
  const strike = (m, f, dur, anim = 'swing', at = .5) => { m.atk = { t: 0, dur, f, anim, at }; };
  const beam = (x, y, len, dmg, dur) => { const mesh = new THREE.Mesh(G.shotGeo('raio', 0xc04aff), G.shotMat()); mesh.scale.z = len; mesh.position.set(x, .8, y); scene.add(mesh); ground({ kind: 'beam', x, z: y, r: len, dur, tick: .2, dmg, mesh, foe: true, a: G.rand(0, 6) }); };
  const monsters = dt => {
    const z = g.z, p = g.p, dead = p.life <= 0, list = z.mons; let vis = 0;
    for (const m of list) {
      const d = D2(m, p), R = m.model.root; if (m.dead) { m.dt += dt; if (m.dt < .5) { R.rotation.x = -Math.min(1.5, m.dt * 5); } else R.position.y -= dt * 1.4; if (m.dt > 1.6) { m.gone = true; R.removeFromParent(); G.disposeModel(m.model); } continue; }
      R.visible = d < 30; if (d > 42 && !m.boss) continue; m.t += dt; m.moving = false;
      if (m.flash > 0) { m.flash -= dt; m.model.mat.emissive.setScalar(m.flash > 0 ? .55 : 0); if (m.flash <= 0) m.tint = null; }
      const st = m.st; for (const k of ['chill', 'freeze', 'stun', 'shock']) if (st[k] && (st[k] -= dt) <= 0) delete st[k];
      if (st.burn) { st.burn.t -= dt; m.bt = (m.bt || 0) - dt; if (m.bt <= 0) { m.bt = .5; const q = wound(m, st.burn.d * (g.S.flags.has('cin1') ? .8 : .5)); G.emit('dmg', q); fx.burst(m.x, 1.4, m.z, 0xff7a2a, 3, { up: 4, speed: 1.5 }); if (m.hp <= 0) { die(m, g.S.info[g.hero.bar[0]] || Object.values(g.S.info)[0]); continue; } } if (st.burn && st.burn.t <= 0) delete st.burn; }
      const tint = st.freeze ? 1 : st.chill ? 2 : 0; if (m.flash <= 0 || !m.flash) if (m.tint !== tint) { m.tint = tint; m.model.mat.emissive.setHex([0, 0x2a6a9a, 0x10304a][tint]); }
      if (m.kx || m.kz) { G.moveCircle(z.map, m, m.kx * dt * 2, m.kz * dt * 2); m.kx *= Math.exp(-dt * 9); m.kz *= Math.exp(-dt * 9); if (Math.abs(m.kx) + Math.abs(m.kz) < .1) m.kx = m.kz = 0; }
      let act = -1, anim = '';
      if (m.gone) continue; if (!m.awake) { if (d < 13 && !dead && (d < 6 || G.sight(z.map, m.x, m.z, p.x, p.z))) wake(m); }
      else if (!st.freeze && !st.stun && !dead) {
        const lento = p.buffs.cro > 0, sl = (st.chill ? .65 : 1) * (lento && !m.boss ? .5 : 1), sp = m.speed * sl * (lento && m.boss ? .6 : 1); m.sl = sl; fx.dono = m.boss ? null : m; m.cd -= dt * sl;
        if (m.boss) bossThink(m, d, sp, dt); else {
          if (m.affixes.length) { fx.dono = null; eliteThink(m, d, dt); fx.dono = m; }
          if (m.open > 0) m.open -= dt;
          if (m.atk || m.dash || (m.K.ia && WILD[m.K.ia](m, d, sp, dt))) { /* a meio de um golpe, ou já decidiu */ } else if (d < m.K.range + p.r + m.r * .4 && (!m.K.ranged || m.los !== false)) {
            m.ang = Math.atan2(p.x - m.x, p.z - m.z);
            if (m.K.ranged && m.los === undefined) m.los = G.sight(z.map, m.x, m.z, p.x, p.z); m.losT = (m.losT || 0) - dt; if (m.losT <= 0) { m.losT = .3; m.los = G.sight(z.map, m.x, m.z, p.x, p.z); }
            if (m.cd <= 0) {
              m.cd = m.K.atk * G.rand(.9, 1.2);
              if (m.K.boom) { m.boom = true; fx.warn(m.x, m.z, 3.2, .8); strike(m, () => { m.hp = 0; fx.sphere(m.x, .8, m.z, 3.2, 0x9adf3a, .4); fx.burst(m.x, 1, m.z, 0x9adf3a, 40, { up: 7 }); fx.kick(.3); if (D2(m, p) < 3.2 + p.r) hurt(m.dmg * 1.3, 'fogo'); die(m, null); }, .8, 'shout', 1); }
              else if (m.K.ranged) strike(m, () => foeShot(m, m.ang, m.K.ranged === 'fis' ? { el: 'fis', kind: 'osso', color: 0xe0d8c0, speed: 15 } : {}), .6, m.K.ranged === 'fis' ? 'shoot' : 'cast');
              else if (m.K.slam) { const a = m.ang, sx = m.x + Math.sin(a) * 2, sz = m.z + Math.cos(a) * 2; fx.warn(sx, sz, 2.4, .75); strike(m, () => { fx.ring(sx, sz, 2.4, 0xc09a70); fx.burst(sx, .3, sz, 0xc09a70, 18, { up: 6 }); fx.kick(.2); if (Math.hypot(p.x - sx, p.z - sz) < 2.4 + p.r) hurt(m.dmg, 'fis', m); }, .9, 'slam', .83); }
              else strike(m, () => { if (D2(m, p) < m.K.range + m.r + p.r + .5) { hurt(m.dmg, m.K.elem || 'fis', m); if (m.affixes.includes('vampiro') && alive(m)) m.hp = Math.min(m.max, m.hp + m.max * .015); if (m.affixes.includes('gelado')) p.chillT = 1.5; } }, .55 * (m.affixes.includes('veloz') ? .7 : 1));
            }
          } else if (m.K.ranged && m.los && d < m.K.range + 1) m.ang = Math.atan2(p.x - m.x, p.z - m.z); else follow(m, sp, dt);
        }
        if (m.dash && !m.boss) { act = 1 - m.dash.t / m.dash.dur; anim = m.dash.anim; lunge(m, dt * (lento ? .5 : 1)); }
        if (m.atk) { const A = m.atk; A.t += dt * (m.boss ? 1 : sl); act = A.t / A.dur; anim = A.anim; if (!A.done && act >= A.at) { A.done = true; A.f && A.f(); } if (A.t >= A.dur) m.atk = null; if (m.dead || m.gone) { fx.dono = null; continue; } }
        fx.dono = null;
        // empurrar-se uns aos outros, senão ficam todos no mesmo sítio
        for (let k = 0; k < 6; k++) { const o = list[Math.random() * list.length | 0]; push(m, o); } if (m.pack && m.pal) push(m, m.pal); if (d < m.r + p.r && !(p.act && p.act.lock) && !p.roll) { const q = (m.r + p.r - d) * .5; if (d > .01 && !m.boss) G.moveCircle(z.map, m, (m.x - p.x) / d * q, (m.z - p.z) / d * q); }
      }
      R.position.x = m.x; R.position.z = m.z; const da = ((m.ang - R.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; R.rotation.y += da * Math.min(1, dt * (m.K.front ? 5 : 10));
      if (R.visible) { vis++; if (!st.freeze) G.animate(m.model, { t: m.t, moving: m.moving, act, anim, speed: m.speed / 4 }, dt); }
    }
    if (list.some(m => m.gone)) z.mons = list.filter(m => !m.gone);
  };
  // Investida ou salto a direito. Quem carrega contra uma parede fica tonto.
  const lunge = (m, dt) => {
    const D = m.dash, p = g.p, ox = m.x, oz = m.z; D.t -= dt; m.moving = true; m.ang = D.ang; G.moveCircle(g.z.map, m, Math.sin(D.ang) * D.v * dt, Math.cos(D.ang) * D.v * dt); if (D.dust) fx.burst(m.x, .3, m.z, D.dust, 2, { up: 3, speed: 2 });
    if (!D.hit && D2(m, p) < m.r + p.r + .35 && (!D.air || D.t < D.dur * .35)) { D.hit = true; hurt(m.dmg * D.mul, m.K.elem || 'fis', m); }
    if (D.crash && Math.hypot(m.x - ox, m.z - oz) < D.v * dt * .3) { m.dash = null; m.st.stun = 1.6; fx.ring(m.x, m.z, 2, 0xffe08a, .4); fx.kick(.15); G.emit('sfx', 'boom'); if (D2(m, p) < 14) g.text(m.x, 2.2, m.z, 'Tonto', '#ffe08a', 15); return; } if (D.t <= 0) m.dash = null;
  };
  const away = (m, sp, dt) => { const p = g.p; steer(m, m.x * 2 - p.x, m.z * 2 - p.z, sp, dt); };
  const vejo = (m, dt) => { const p = g.p; if ((m.losT = (m.losT || 0) - dt) <= 0) { m.losT = .3; m.los = G.sight(g.z.map, m.x, m.z, p.x, p.z); } return m.los; };
  const face = m => { m.ang = Math.atan2(g.p.x - m.x, g.p.z - m.z); };
  // Cada um devolve true quando já tratou deste instante; senão segue o comportamento comum.
  const WILD = {
    // levanta até três esqueletos ao mesmo tempo e sete no total
    coveiro(m, d, sp, dt) {
      const p = g.p; if (!vejo(m, dt) || d > 13) return false; m.raise = (m.raise ?? .8) - dt; const own = g.z.mons.filter(o => o.dono === m && alive(o)).length;
      if (m.raise <= 0 && own < 3 && (m.feitos || 0) < 7) { m.raise = 3.6; m.feitos = (m.feitos || 0) + 1; face(m); const f = G.nearestFloor(g.z.map, m.x + G.rand(-3, 3), m.z + G.rand(-3, 3)) || [m.x, m.z]; fx.warn(f[0], f[1], .9, .9, 0x6aff8a); strike(m, () => { const s = g.spawn('esqueleto', f[0], f[1], { cria: true, awake: true, life: .5 }); s.dono = m; fx.burst(s.x, .3, s.z, 0x6aff8a, 24, { up: 7 }); fx.ring(s.x, s.z, 1.4, 0x6aff8a); G.emit('sfx', 'cast_gelo'); }, 1.1, 'cast', .82); return true; }
      if (d < 5.5) { away(m, sp, dt); face(m); return true; } if (m.cd <= 0) { m.cd = m.K.atk; face(m); strike(m, () => foeShot(m, m.ang, { el: 'gelo', color: 0x7aff9a, speed: 9, size: .8, dmg: m.dmg * .7 }), .7, 'cast'); } else face(m); return true;
    },
    // voa aos ziguezagues, morde e afasta-se
    morcego(m, d, sp, dt) {
      if (m.flee > 0) { m.flee -= dt; steer(m, m.x + Math.sin(m.fa) * 5, m.z + Math.cos(m.fa) * 5, sp, dt); return true; }
      if (d < 1.9 + g.p.r) { if (m.cd > 0) { m.flee = .3; m.fa = Math.atan2(m.x - g.p.x, m.z - g.p.z) + G.rand(-1, 1); return true; } face(m); m.cd = m.K.atk; strike(m, () => { if (D2(m, g.p) < 2.4) hurt(m.dmg, 'fis', m); m.flee = G.rand(.8, 1.5); m.fa = Math.atan2(m.x - g.p.x, m.z - g.p.z) + G.rand(-1.1, 1.1); }, .4); return true; }
      if (d < 9 && vejo(m, dt)) { const a = Math.atan2(g.p.x - m.x, g.p.z - m.z) + Math.sin(m.t * 4 + m.scale * 90) * .9; steer(m, m.x + Math.sin(a) * 3, m.z + Math.cos(a) * 3, sp, dt); return true; } return false;
    },
    // a bola cai onde estavas e deixa o chão a arder
    diabrete(m, d, sp, dt) {
      const p = g.p; if (!vejo(m, dt)) return false; if (m.back > 0) { m.back -= dt; away(m, sp, dt); return true; } if (d > m.K.range) return false; face(m); if (m.cd > 0) { if (d < 4) m.back = .7; return true; }
      m.cd = m.K.atk * G.rand(.9, 1.2); strike(m, () => { const k = p.moving ? .55 : 0, x = p.x + Math.sin(p.ang) * 3 * k, y = p.z + Math.cos(p.ang) * 3 * k; lob(m, x, y, 1.6, .85); }, .6, 'cast', .55); return true;
    },
    // roda à tua volta e salta
    lobo(m, d, sp, dt) {
      if (d > 7.5 || !vejo(m, dt)) return false; const p = g.p; if (m.leap === undefined) { m.leap = G.rand(.3, 1.6); m.side = Math.random() < .5 ? -1 : 1; } m.leap -= dt;
      if (m.leap <= 0 && d > 2.2) { m.leap = G.rand(2.2, 3.6); face(m); const a = m.ang; fx.warnLine(m.x, m.z, a, Math.min(7, d + 1.2), 1.1, .5); strike(m, () => { m.dash = { t: .42, dur: .42, ang: a, v: Math.min(7, d + 1) / .42, mul: 1.25, anim: 'leap', air: true }; }, .5, 'shout', .98); return true; }
      if (d < 2.6) return false; const q = Math.atan2(m.x - p.x, m.z - p.z) + m.side * .5, r = 4.4; steer(m, p.x + Math.sin(q) * r, p.z + Math.cos(q) * r, sp * .75, dt); return true;
    },
    // escudo em frente; a estocada deixa-o aberto por um momento
    guarda(m, d, sp, dt) {
      if (d > m.K.range + g.p.r + m.r * .5 || !vejo(m, dt)) return false; const w = Math.atan2(g.p.x - m.x, g.p.z - m.z), da = ((w - m.ang + PI3) % PI2) - Math.PI; m.ang += G.clamp(da, -2.6 * dt, 2.6 * dt); if (m.cd > 0 || Math.abs(da) > .35) return true;
      m.cd = m.K.atk; const a = m.ang, x = m.x, y = m.z; fx.warnLine(x, y, a, 4.6, 1.3, .65); strike(m, () => { m.open = 1.3; fx.slash(x, y, a, 4.6, .16, 0xbfe6ff, 1.2); if (inLine(g.p, x, y, a, 4.6, 1.3)) { hurt(m.dmg * 1.2, 'gelo', m); g.p.chillT = 1.2; } }, 1.05, 'swing', .62); return true;
    },
    javali(m, d, sp, dt) {
      m.run = (m.run ?? G.rand(0, 1.2)) - dt; if (m.run > 0 || d < 3.5 || d > 11 || !vejo(m, dt)) return false; m.run = G.rand(3, 4.5); face(m); const a = m.ang; fx.warnLine(m.x, m.z, a, 12, 1.7, .75); strike(m, () => { m.dash = { t: .72, dur: .72, ang: a, v: 17, mul: 1.5, anim: 'dash', crash: true, dust: 0x6a5a3a }; }, .75, 'shout', .98); return true;
    },
    // as raízes saem do chão onde estás; rebolar solta-te
    raizeiro(m, d, sp, dt) {
      const p = g.p; if (d > m.K.range || !vejo(m, dt)) return false; face(m); if (m.cd > 0) return true; m.cd = m.K.atk * G.rand(.9, 1.2); const x = p.x, y = p.z; fx.warn(x, y, 1.7, .95, 0x9adf4a);
      strike(m, () => { fx.spikes(x, y, 1.7, 0x4a3a24); fx.burst(x, .3, y, 0x7a6a3a, 22, { up: 7 }); G.emit('sfx', 'boom'); if (Math.hypot(p.x - x, p.z - y) < 1.7 + p.r && !(p.inv > 0)) { hurt(m.dmg, 'fis', m); p.rootT = 1.1; g.text(p.x, 2.8, p.z, 'Preso', '#b8f06a', 15); } }, 1.05, 'cast', .9); return true;
    }
  };
  const PI2 = Math.PI * 2, PI3 = Math.PI * 3;
  // projétil em arco: avisa onde cai, fere, e deixa lava
  const lob = (m, x, y, r, t) => { if (!G.isFloor(g.z.map, x, y)) { x = g.p.x; y = g.p.z; } const q = projMesh('bola', 0xff6a2a), sx = m.x, sz = m.z, dmg = m.dmg; q.scale.setScalar(1.1); fx.warn(x, y, r, t); fx.add(q, t, k => { q.position.set(G.lerp(sx, x, k), 1.2 * (1 - k) + Math.sin(k * Math.PI) * 4, G.lerp(sz, y, k)); q.rotation.y = Math.atan2(x - sx, y - sz); q.rotation.x = -Math.cos(k * Math.PI) * .9; if (Math.random() < .5) fx.burst(q.position.x, q.position.y, q.position.z, 0xff7a2a, 1, { speed: .5, g: 0, time: .35, size: .7 }); }); later(t, () => { fx.sphere(x, .4, y, r, 0xff7a2a, .3); fx.burst(x, .4, y, 0xff7a2a, 18, { up: 6 }); if (Math.hypot(g.p.x - x, g.p.z - y) < r + g.p.r) hurt(dmg, 'fogo'); ground({ foe: true, x, z: y, r: r * .8, dur: 2.6, tick: .4, dmg: dmg * .22, el: 'fogo', color: 0xff5a1a }); }); };
  const push = (m, o) => { if (!o || o === m || o.dead) return; const dx = m.x - o.x, dz = m.z - o.z, q = m.r + o.r, d2 = dx * dx + dz * dz; if (d2 < q * q && d2 > 1e-4) { const d = Math.sqrt(d2), k = (q - d) * .4; if (!m.boss) G.moveCircle(g.z.map, m, dx / d * k, dz / d * k); if (!o.boss) G.moveCircle(g.z.map, o, -dx / d * k, -dz / d * k); m.pal = o; } };
  const eliteThink = (m, d, dt) => {
    const p = g.p, a = m.affixes; if (a.includes('fundido')) { m.lava = (m.lava || 0) - dt; if (m.lava <= 0 && m.moving !== undefined) { m.lava = .55; ground({ foe: true, x: m.x, z: m.z, r: 1.1, dur: 3, tick: .4, dmg: m.dmg * .28, el: 'fogo', color: 0xff5a1a }); } }
    if ((m.spec -= dt) > 0 || d > 15) return; const o = a.filter(x => ['gelado', 'eletrico', 'vortice', 'arcano'].includes(x)); m.spec = G.rand(3.5, 5.5); if (!o.length) return;
    switch (G.pick(o)) {
      case 'gelado': for (let i = 0; i < 3; i++) { const x = p.x + G.rand(-4, 4), y = p.z + G.rand(-4, 4); fx.warn(x, y, 2.1, 1.5, 0x4ab8ff); later(1.5, () => { fx.sphere(x, .6, y, 2.1, 0x9fe0ff); fx.burst(x, .6, y, 0xbfeaff, 22); G.emit('sfx', 'cast_gelo'); if (Math.hypot(p.x - x, p.z - y) < 2.1 + p.r) { hurt(m.dmg * 1.2, 'gelo'); p.chillT = 2; } }); } break;
      case 'eletrico': for (let i = 0; i < 7; i++) foeShot(m, i * .9 + G.rand(0, .3), { speed: 6.5, el: 'raio', color: 0xb8a0ff, size: .7, range: 13, dmg: m.dmg * .7 }); break;
      case 'vortice': if (d > 3) { fx.ring(m.x, m.z, 9, 0x9a5aff, .5); const s = d - 2.4, a0 = Math.atan2(m.x - p.x, m.z - p.z); fx.add(new THREE.Object3D(), .3, (q, e) => { if (!p.inv && p.life > 0) G.moveCircle(g.z.map, p, Math.sin(a0) * Math.min(s, 8) * e / .3, Math.cos(a0) * Math.min(s, 8) * e / .3); }); p.path = []; } break;
      case 'arcano': beam(G.lerp(m.x, p.x, .5), G.lerp(m.z, p.z, .5), 7, m.dmg * .5, 5); break;
    }
  };
  // ------------------------------------------------------------ guardiões
  // Cada golpe avisa no chão antes de acertar. later() só dispara se o guardião não tiver sido atordoado entretanto.
  const angOff = (x, y, a) => Math.abs(((Math.atan2(x, y) - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const MOVES = {
    slam(m, c) { const p = g.p, x = p.x, y = p.z, far = D2(m, p) > 5; m.ang = Math.atan2(x - m.x, y - m.z); fx.warn(x, y, 4.2, 1.05); strike(m, () => { if (far) { const f = G.nearestFloor(g.z.map, x - Math.sin(m.ang) * 2, y - Math.cos(m.ang) * 2); if (f) { m.x = f[0]; m.z = f[1]; } } boom(x, y, 4.2, c); if (Math.hypot(p.x - x, p.z - y) < 4.2 + p.r) hurt(m.dmg * 2.2, 'fis', m); }, 1.25, 'slam', .84); },
    charge(m) { const p = g.p, a = m.ang = Math.atan2(p.x - m.x, p.z - m.z); fx.warnLine(m.x, m.z, a, 14, 2.6, .85); strike(m, () => { m.dash = { t: .52, x: Math.sin(a), z: Math.cos(a) }; }, .87, 'shout', .97); },
    // varre tudo à frente: o lugar seguro é nas costas
    sweep(m, c, r = 7, t = 1) { const p = g.p, a = m.ang = Math.atan2(p.x - m.x, p.z - m.z), arc = 3.7; fx.warnCone(m.x, m.z, a, r, arc, t); strike(m, () => { fx.slash(m.x, m.z, a, r, arc, c.col, 1.6); fx.kick(.5); G.emit('sfx', 'boom'); if (D2(m, p) < r + p.r && angOff(p.x - m.x, p.z - m.z, a) < arc / 2) hurt(m.dmg * 1.9, 'fis', m); }, t * 1.2, 'swing', .84); },
    // corrente que puxa, e logo a seguir um golpe à volta dele
    hook(m, c) { const p = g.p, a = m.ang = Math.atan2(p.x - m.x, p.z - m.z); fx.warnLine(m.x, m.z, a, 15, 1.7, .8); strike(m, () => {
      fx.slash(m.x, m.z, a, 15, .12, 0xd8c8a8, .5); if (!inLine(p, m.x, m.z, a, 15, 1.7) || p.inv > 0) return; hurt(m.dmg * .7, 'fis', m); const f = G.nearestFloor(g.z.map, m.x + Math.sin(a) * 2.4, m.z + Math.cos(a) * 2.4); if (f && p.life > 0) { p.x = f[0]; p.z = f[1]; p.path = []; }
      const x = m.x, y = m.z; fx.warn(x, y, 4.4, .95); c.later(.04, () => strike(m, null, 1.1, 'slam', .86)); c.later(.95, () => { boom(x, y, 4.4, c); if (Math.hypot(p.x - x, p.z - y) < 4.4 + p.r) hurt(m.dmg * 1.9, 'fis', m); }); }, .82, 'shoot', .97); },
    // quatro fendas em cruz, depois outras quatro rodadas
    cross(m, c) { const p = g.p, a0 = Math.atan2(p.x - m.x, p.z - m.z), x = m.x, y = m.z; m.ang = a0; const go = (a, t) => { for (let i = 0; i < 4; i++) fx.warnLine(x, y, a + i * Math.PI / 2, 15, 2.2, t); c.later(t, () => { let got = false; for (let i = 0; i < 4; i++) { const b = a + i * Math.PI / 2; for (let k = 1; k < 7; k++) fx.burst(x + Math.sin(b) * k * 2.3, .4, y + Math.cos(b) * k * 2.3, c.col, 9, { up: 8, speed: 3 }); got = got || inLine(p, x, y, b, 15, 2.2); } fx.kick(.5); G.emit('sfx', 'boom'); if (got) hurt(m.dmg * 1.7, c.el, m); }); }; go(a0, 1); c.later(.75, () => go(a0 + Math.PI / 4, 1)); strike(m, null, 1.9, 'slam', .5); },
    // primeiro arde tudo menos junto a ele, depois só junto a ele
    ring(m, c) { const p = g.p, x = m.x, y = m.z; fx.warnRing(x, y, 3.6, 12, 1.35); strike(m, () => { fx.ring(x, y, 12, c.col, .5); fx.kick(.4); G.emit('sfx', 'cast_' + c.el); const d = Math.hypot(p.x - x, p.z - y); if (d > 3.6 && d < 12.4) hurt(m.dmg * 1.8, c.el, m); fx.warn(x, y, 4.2, .9); c.later(.9, () => { boom(x, y, 4.2, c); if (Math.hypot(p.x - x, p.z - y) < 4.2 + p.r) hurt(m.dmg * 1.8, c.el, m); }); }, 2.3, 'shout', .587); },
    nova(m, c) { strike(m, () => { for (let w = 0; w < (c.ph > 1 ? 3 : 2); w++) c.later(w * .45, () => { for (let i = 0; i < 16; i++) foeShot(m, i * .3927 + w * .196, { el: c.el, color: c.col, speed: 8, size: 1.2, dmg: m.dmg * .8 }); fx.ring(m.x, m.z, 3, c.col); G.emit('sfx', 'cast_' + c.el); }); }, .9, 'shout', .6); },
    // braços de fogo a rodar: anda-se com eles
    spiral(m, c) { const a0 = G.rand(0, 6), s = Math.random() < .5 ? 1 : -1, n = c.ph > 1 ? 4 : 3; strike(m, null, 3.1, 'shout', .5); for (let i = 0; i < 20; i++) c.later(.5 + i * .12, () => { for (let k = 0; k < n; k++) foeShot(m, a0 + s * i * .17 + k * Math.PI * 2 / n, { el: c.el, color: c.col, speed: 8.5, size: 1.1, dmg: m.dmg * .7 }); if (i % 4 === 0) G.emit('sfx', 'cast_' + c.el); }); },
    meteors(m, c) { const p = g.p; strike(m, () => { for (let i = 0; i < (c.ph > 1 ? 10 : 7); i++) { const x = p.x + (i ? G.rand(-7, 7) : 0), y = p.z + (i ? G.rand(-7, 7) : 0), t = 1.1 + i * .16; fx.warn(x, y, 2.5, t); meteor(x, y, 2.5, null, 1, t, m.dmg * 1.4); } }, .8, 'shout', .4); },
    beam(m, c) { strike(m, () => { for (let i = 0; i < (c.ph > 1 ? 3 : 2); i++) beam(m.x + G.rand(-5, 5), m.z + G.rand(-5, 5), 9, m.dmg * .6, 6); }, .7, 'cast'); },
    adds(m, c) { strike(m, () => { for (let i = 0; i < 4; i++) { const s = g.spawn(G.pick(m.K.adds), m.x + G.rand(-4, 4), m.z + G.rand(-4, 4), { awake: true, cria: true }); s.sum = true; fx.burst(s.x, .5, s.z, c.col, 16); } }, .8, 'shout'); },
    // desaparece e volta nas tuas costas, já a armar o golpe
    blink(m, c) { const p = g.p, f = G.nearestFloor(g.z.map, p.x - Math.sin(p.ang) * 2.6, p.z - Math.cos(p.ang) * 2.6); if (!f) return MOVES.slam(m, c); fx.burst(m.x, 1.5, m.z, c.col, 50, { speed: 6 }); fx.warn(f[0], f[1], 1.6, .5, c.col); strike(m, () => { m.x = f[0]; m.z = f[1]; fx.burst(m.x, 1.5, m.z, c.col, 50, { speed: 6 }); fx.ring(m.x, m.z, 3, c.col); G.emit('sfx', 'cast_' + c.el); c.later(.06, () => MOVES.sweep(m, c, 5.5, .8)); }, .5, 'cast', .98); },
    // três filas de raízes a avançar em leque: o lugar seguro é entre elas
    roots(m, c) { const p = g.p, a0 = m.ang = Math.atan2(p.x - m.x, p.z - m.z), x = m.x, y = m.z; let got = false; strike(m, null, 1.6, 'slam', .5); for (const s of [-.62, 0, .62]) for (let i = 1; i <= 7; i++) { const u = x + Math.sin(a0 + s) * i * 2.1, v = y + Math.cos(a0 + s) * i * 2.1, t = .75 + i * .1; if (!G.isFloor(g.z.map, u, v)) continue; fx.warn(u, v, 1.25, t); c.later(t, () => { fx.spikes(u, v, 1.25, 0x4a3a24); fx.burst(u, .3, v, c.col, 8, { up: 6 }); if (!s && i % 3 === 1) { fx.kick(.25); G.emit('sfx', 'boom'); } if (!got && Math.hypot(p.x - u, p.z - v) < 1.25 + p.r * .7 && !(p.inv > 0)) { got = true; hurt(m.dmg * 1.6, 'fis', m); p.rootT = .7; } }); } },
    // a manada passa em faixas alternadas: põe-te numa vazia e volta quando a primeira passar
    stampede(m, c) { const p = g.p, a = m.ang = Math.atan2(p.x - m.x, p.z - m.z), W = 2.7, L = 26, cx = p.x - Math.sin(a) * 12, cz = p.z - Math.cos(a) * 12, faixa = (k, t) => { const u = cx + Math.cos(a) * k * W, v = cz - Math.sin(a) * k * W; fx.warnLine(u, v, a, L, W * .92, t); c.later(t, () => { fx.herd(u, v, a, L, c.col, .5); if (inLine(p, u, v, a, L, W * .9)) hurt(m.dmg * 1.7, c.el, m); }); }; strike(m, null, 2.5, 'shout', .5); for (const k of [-4, -2, 0, 2, 4]) faixa(k, 1.1); c.later(1.1, () => { fx.kick(.5); G.emit('sfx', 'boom'); for (const k of [-3, -1, 1, 3]) faixa(k, 1); c.later(1, () => { fx.kick(.5); G.emit('sfx', 'boom'); }); }); },
    // raios que te seguem: não pares
    storm(m, c) { const p = g.p, n = c.ph > 1 ? 9 : 7; strike(m, null, 1.2, 'shout', .5); for (let i = 0; i < n; i++) c.later(.2 + i * .4, () => { const x = p.x, y = p.z; fx.warn(x, y, 1.9, .75, c.col); c.later(.75, () => { fx.bolt(x + G.rand(-1, 1), 11, y - 2, x, .1, y, 0xd8ffb0); fx.bolt(x + G.rand(-1, 1), 11, y - 2, x, .1, y, c.col); fx.ring(x, y, 1.9, c.col, .3); fx.burst(x, .3, y, c.col, 16, { up: 7 }); fx.light(x, 3, y, c.col, 120); G.emit('sfx', 'cast_raio'); if (Math.hypot(p.x - x, p.z - y) < 1.9 + p.r * .7) hurt(m.dmg * 1.2, c.el, m); }); }); },
    // fecha-te num anel de gelo com duas saídas; o meio rebenta no fim
    prison(m, c) { const p = g.p, x = p.x, y = p.z, gap = G.randi(0, 9); strike(m, null, 1, 'cast', .5); for (let i = 0; i < 10; i++) { if (i === gap || i === (gap + 5) % 10) continue; const a = i * .6283, u = x + Math.sin(a) * 4, v = y + Math.cos(a) * 4; fx.warn(u, v, 1.35, .9); c.later(.9, () => { fx.burst(u, .6, v, c.col, 14, { up: 7 }); if (Math.hypot(p.x - u, p.z - v) < 1.35 + p.r) { hurt(m.dmg * 1.1, c.el, m); p.chillT = 1.5; } }); } fx.warn(x, y, 3, 1.8); c.later(1.8, () => { boom(x, y, 3, c); if (Math.hypot(p.x - x, p.z - y) < 3 + p.r) hurt(m.dmg * 2, c.el, m); }); }
  };
  const boom = (x, y, r, c) => { fx.ring(x, y, r, c.col); fx.burst(x, .4, y, c.col, 60, { speed: 10, up: 9 }); fx.kick(.8); fx.scorch(x, y, r); G.emit('sfx', 'boom'); };
  const inLine = (p, x, y, a, len, w) => { const dx = p.x - x, dz = p.z - y, al = dx * Math.sin(a) + dz * Math.cos(a); return al > -.5 && al < len && Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < w / 2 + p.r * .7; };
  g.moves = Object.keys(MOVES);
  g.bossMove = (m, mv) => { const tok = m.tok || 0; m.lastMv = mv; MOVES[mv](m, { ph: m.phase || 0, el: m.K.el, col: m.K.cor, later: (t, f) => later(t, () => { if (alive(m) && (m.tok || 0) === tok && g.p.life > 0) f(); }) }); };
  const bossThink = (m, d, sp, dt) => {
    const p = g.p, z = g.z, ph = G.BOSS_PHASES.filter(f => m.hp < m.max * f).length;
    if (m.guard > 0) m.guard -= dt;
    if (ph > (m.phase || 0)) { m.phase = ph; m.broken = m.stag = 0; m.guard = 1.2; m.tok = (m.tok || 0) + 1; m.dash = null; m.chain = false; m.spec = .5; m.fresh = G.pick(m.K.moves[ph]); fx.ring(m.x, m.z, 8, m.K.color, .8); fx.sphere(m.x, 1.4, m.z, 2.6, m.K.color, 1.1); fx.burst(m.x, 1.5, m.z, m.K.color, 90, { speed: 9, up: 9 }); fx.kick(.7); g.text(m.x, 4, m.z, ph > 1 ? 'Desespero' : 'Fúria', '#ff9a6a', 24, 1.4); G.emit('sfx', 'horn'); strike(m, null, 1.1, 'shout', .5); return; }
    if (m.broken > 0) { m.broken -= dt; m.ang += Math.sin(m.t * 9) * dt * .8; return; }
    m.spec -= dt;
    if (m.dash) { m.dash.t -= dt; G.moveCircle(z.map, m, m.dash.x * 26 * dt, m.dash.z * 26 * dt); fx.burst(m.x, .5, m.z, m.K.cor, 4, { speed: 3 }); if (!m.dash.hit && D2(m, p) < m.r + p.r + .4) { m.dash.hit = true; hurt(m.dmg * 1.5, 'fis', m); } if (m.dash && m.dash.t <= 0) m.dash = null; return; }
    if (m.atk) return;
    if (m.spec <= 0) { // nunca o mesmo golpe duas vezes seguidas; nas fases seguintes às vezes encadeia dois
      const pool = m.K.moves.slice(0, (m.phase || 0) + 1).flat().filter(v => v !== m.lastMv && !(v === 'adds' && z.mons.filter(o => o.sum && alive(o)).length > 3)), mv = m.fresh || G.pick(pool); m.fresh = null;
      m.chain = !m.chain && (m.phase || 0) > 0 && Math.random() < .3 + .15 * m.phase; m.spec = m.chain ? .5 : G.rand(1.9, 3) - .2 * (m.phase || 0); return g.bossMove(m, mv);
    }
    if (d < 2.6 + m.r) { m.ang = Math.atan2(p.x - m.x, p.z - m.z); if (m.cd <= 0) { m.cd = 1.5; const a = m.ang; strike(m, () => { fx.slash(m.x, m.z, a, 4.4, 2.2, 0xff8a5a, 1.4); if (D2(m, p) < 4.6 && angOff(p.x - m.x, p.z - m.z, a) < 1.2) hurt(m.dmg, 'fis', m); }, .85, 'swing', .5); } } else follow(m, sp * (1 + .15 * (m.phase || 0)), dt);
  };

  // ------------------------------------------------------------ projéteis e zonas
  const blast = (q, x, y) => { fx.sphere(x, .9, y, q.boom, q.color, .3); fx.burst(x, .8, y, q.color, 14, { speed: 7, up: 5, size: .6 }); if (q.boom > 2) { fx.light(x, 2, y, q.color, 90); fx.scorch(x, y, q.boom * .7); G.emit('sfx', 'boom'); } area(x, y, q.boom, q.I, q.mul * (q.boomMul || 1), { quiet: true }); };
  // Com poucos quadros por segundo uma flecha anda metro e meio de cada vez e passava por cima de quem está encostado: o caminho faz-se aos bocados.
  const projectiles = dt => { let v = 0; for (const q of g.z.projs) if (q.speed > v) v = q.speed; const n = G.clamp(Math.ceil(v * dt / .7), 1, 5); for (let i = 0; i < n; i++) voo(dt / n); };
  const voo = dt => {
    const z = g.z, p = g.p; for (const q of z.projs) {
      const qd = q.foe && p.buffs.cro ? dt * .5 : dt; q.t += qd; q.x += q.vx * qd; q.z += q.vz * qd; if (q.back && q.t > q.life * .55 && !q.turned) { q.turned = true; q.hitSet.clear(); } if (q.turned) { const a = Math.atan2(p.x - q.x, p.z - q.z); q.vx = Math.sin(a) * q.speed; q.vz = Math.cos(a) * q.speed; q.mesh.rotation.y = a; if (D2(q, p) < 1) q.t = 1e9; else q.t = Math.min(q.t, q.life * .9); }
      q.mesh.position.set(q.x, q.y, q.z); if (q.spin) q.mesh.rotation.y += dt * 9; else if (q.kind === 'bola' || !q.kind) q.mesh.rotation.z += dt * 11; if (q.trail && q.kind !== 'flecha' && q.kind !== 'osso' && Math.random() < dt * 40) fx.burst(q.x, q.y, q.z, q.color, 1, { speed: .6, up: .6, g: 0, size: .7, time: .35, spread: .1 }); if (q.glow && Math.random() < dt * 60) fx.burst(q.x, q.y, q.z, q.color, 2, { speed: .5, up: .5, g: 0, size: .6, time: .3 });
      if (q.crack && Math.random() < dt * 30) { fx.burst(q.x, .2, q.z, 0xc09a70, 4, { up: 5, speed: 3 }); }
      let end = q.t > q.life, wall = !G.isFloor(z.map, q.x, q.z);
      if (q.foe) { if (Math.hypot(q.x - p.x, q.z - p.z) < q.r + p.r && p.life > 0) { if (!(p.inv > 0) && !(p.buffs.veu && g.S.flags.has('esp3'))) { hurt(q.dmg, q.el, q.foe.dead ? null : null); fx.burst(q.x, 1, q.z, q.color, 8); end = true; } } }
      else if (q.orb) { q.on = (q.on || 0) - dt; if (q.on <= 0) { q.on = .13; const a = q.t * 7; for (const s of [0, 3.14]) shoot({ x: q.x, z: q.z, ang: a + s, speed: 17, range: 6, I: q.I, mul: q.mul, color: 0xbfeaff, size: .55, r: .4, chill: true, trail: false }); } if (end || wall) { fx.ring(q.x, q.z, q.orb, q.color); fx.burst(q.x, 1, q.z, 0xcfefff, 34, { speed: 9 }); area(q.x, q.z, q.orb, q.I, q.mul * 2.5, { chill: true }); G.emit('sfx', 'cast_gelo'); } }
      else if (!q.dud) {
        for (const m of z.mons) if (alive(m) && !q.hitSet.has(m) && Math.hypot(m.x - q.x, m.z - q.z) < m.r + q.r) {
          q.hitSet.add(m); if (q.gain) { g.gain(q.gain); q.gain = 0; } if (q.boom) { blast(q, q.x, q.z); if (q.boomMul) g.hit(m, q.I, q.mul); } else g.hit(m, q.I, q.mul, { px: q.x - q.vx, pz: q.z - q.vz, push: q.crack ? 4 : 0, chill: q.chill });
          if (q.chain > 0) { const nx = z.mons.filter(o => alive(o) && !q.hitSet.has(o) && D2(o, q) < 9).sort((a, b) => D2(a, q) - D2(b, q))[0]; if (nx) { q.chain--; const a = Math.atan2(nx.x - q.x, nx.z - q.z); q.vx = Math.sin(a) * q.speed; q.vz = Math.cos(a) * q.speed; q.mesh.rotation.y = a; q.t = Math.min(q.t, q.life * .5); break; } }
          if (q.pierce-- <= 0) { end = true; break; }
        }
        if (!end && !q.kind?.startsWith('f') && !q.crack) { /* bolas não partem urnas até rebentarem */ } else breakUrns(q.x, q.z, .3); if (wall && q.boom && !end) blast(q, q.x, q.z);
      }
      if (end || wall) { q.gone = true; q.mesh.removeFromParent(); }
    }
    if (z.projs.some(q => q.gone)) z.projs = z.projs.filter(q => !q.gone);
  };
  const areas = dt => {
    const z = g.z, p = g.p; for (const a of z.areas) {
      a.t += dt; a.nt -= dt; if (a.t >= a.dur) { a.gone = true; if (a.mesh) { a.mesh.removeFromParent(); } if (a.vis) fx.kill(a.vis); if (a.kind === 'sentinela') p.sentries = p.sentries.filter(s => s !== a); continue; }
      if (a.mesh && a.kind !== 'beam' && a.t < .6) { const k = Math.min(1, a.t * 4); a.mesh.scale.setScalar(k * (1 + .35 * Math.sin(k * Math.PI))); }
      if (a.kind === 'hidra') a.mesh.scale.y = Math.min(1, a.t * 4) * (1 + Math.sin(a.t * 3.2) * .05);
      if (a.kind === 'beam') { a.a += dt * .85; a.mesh.rotation.y = a.a; }
      if (a.follow) { const m = nearest(a.x, a.z, 12); if (m) { const d = Math.hypot(m.x - a.x, m.z - a.z); if (d > .3) { a.x += (m.x - a.x) / d * 5 * dt; a.z += (m.z - a.z) / d * 5 * dt; if (a.vis) a.vis.o.position.set(a.x, .07, a.z); } } }
      if (a.kind === 'chuva' && Math.random() < dt * 40) { const r = Math.sqrt(Math.random()) * a.r, t = Math.random() * 6.28, m = projMesh('flecha', 0xbfe6ff), x = a.x + Math.cos(t) * r, y = a.z + Math.sin(t) * r; m.rotation.x = Math.PI / 2; fx.add(m, .22, q => m.position.set(x, 9 * (1 - q), y)); }
      if (a.kind === 'quake' && Math.random() < dt * 26) { const r = Math.sqrt(Math.random()) * a.r, t = Math.random() * 6.28; fx.burst(a.x + Math.cos(t) * r, .2, a.z + Math.sin(t) * r, 0xff6a1f, 5, { up: 8, speed: 1, size: .7 }); }
      if (a.nt > 0) continue; a.nt += a.tick;
      if (a.kind === 'beam') { if (p.life > 0) { const dx = p.x - a.x, dz = p.z - a.z, al = dx * Math.sin(a.a) + dz * Math.cos(a.a), si = Math.abs(dx * Math.cos(a.a) - dz * Math.sin(a.a)); if (al > 0 && al < a.r && si < .65) hurt(a.dmg, 'raio', null, true); } }
      else if (a.foe) { if (Math.hypot(p.x - a.x, p.z - a.z) < a.r + .1) hurt(a.dmg, a.el, null, true); }
      else if (a.kind === 'sentinela' || a.kind === 'hidra') { const m = nearest(a.x, a.z, 15); if (m) { const an = Math.atan2(m.x - a.x, m.z - a.z); a.mesh.rotation.y = an; fan((a.kind === 'hidra' ? 1 : 1) + a.I.projs, .14, k => shoot({ x: a.x, z: a.z, y: 1.2, ang: an + k, speed: a.I.K.speed, range: 16, I: a.I, mul: a.mul, pierce: a.I.pierce, chain: a.I.chain, kind: a.kind === 'hidra' ? 'bola' : 'flecha', color: a.kind === 'hidra' ? 0xff7a2a : 0xd8f0b0, size: a.kind === 'hidra' ? .9 : 1 })); } else a.nt = .15; }
      else if (a.kind === 'trap') { if (a.t > a.arm && z.mons.some(m => alive(m) && Math.hypot(m.x - a.x, m.z - a.z) < 1.4 + m.r)) { a.t = 1e9; fx.sphere(a.x, .7, a.z, a.r, 0xff7a2a, .35); fx.ring(a.x, a.z, a.r, 0xffb04a); fx.burst(a.x, .5, a.z, 0xff7a2a, 36, { speed: 9, up: 8 }); fx.kick(.3); G.emit('sfx', 'boom'); area(a.x, a.z, a.r, a.I, a.mul); } }
      else if (a.I) area(a.x, a.z, a.r, a.I, a.mul, { quiet: true, chill: a.kind === 'chuva' || a.kind === 'veneno' });
    }
    if (z.areas.some(a => a.gone)) z.areas = z.areas.filter(a => !a.gone);
  };

  // o que os acontecimentos precisam de usar
  g.kit = { D2, alive, obj, arca, urna: urn, later, note, loot, gold, orb, gem, drop, near, ilvl, mf, hurt, strike, steer, face, WILD, callBoss, portalAt };

  g.update = dt => {
    if (!g.p || !g.z) return; g.time += dt; const z = g.z; if (z.kind === 'rift' && !z.done && g.p.life > 0) z.t += dt; g.hero.played += dt;
    const tm = timers; timers = []; for (const t of tm) if ((t.t -= dt) <= 0) { if (t.z === g.z) t.f(); } else timers.push(t);
    player(dt); if (!g.z || g.z !== z) return; if (z.mons.length) monsters(dt); if (z.vigias && z.vigias.length && (z.vt = (z.vt || 0) - dt) <= 0) { z.vt = .4; const L = z.vigias; z.vigias = []; const fica = L.filter(f => !f()); z.vigias = [...fica, ...z.vigias]; } projectiles(dt); areas(dt);
    for (const d of z.drops) { d.t += dt; if (d.t < .4) d.mesh.position.y = Math.sin(d.t / .4 * Math.PI) * 1.6; else { d.mesh.position.y = d.kind === 'orb' || d.kind === 'gem' || d.kind === 'shard' ? .15 + Math.sin(d.t * 3) * .1 : 0; if (d.kind !== 'gold' && d.kind !== 'item') d.mesh.rotation.y += dt * 2; } } if (z.drops.some(d => d.gone)) z.drops = z.drops.filter(d => !d.gone);
    for (const o of z.objs) { if (o.tampa && o.used && o.tampa.rotation.x > -1.9) o.tampa.rotation.x = Math.max(-1.9, o.tampa.rotation.x - dt * 6); if (o.swirl) { if (Math.random() < dt * 16) fx.burst(o.x + G.rand(-1, 1), G.rand(.5, 2.6), o.z, o.color, 1, { speed: .6, up: 1.5, g: 1, size: .5, time: .9 }); } if ((o.kind === 'shrine' || o.kind === 'maldito') && !o.used && Math.random() < dt * 8) fx.burst(o.x, 1.8, o.z, o.color, 1, { up: 2, g: 1, speed: .5 }); if (o.kind === 'altar') o.mesh.rotation.y += dt * .4; }
    if (z.flick) z.flick(g.time);
    if (z.fire && Math.random() < dt * 50) fx.burst(z.fire[0], .5, z.fire[1], G.pick([0xff7a2a, 0xffb04a]), 1, { up: 3, speed: .5, g: 1.5, size: 1.2, time: .8, spread: .4 });
    fx.update(dt); for (const t of g.texts) t.t += dt; g.texts = g.texts.filter(t => t.t < t.life);
  };
})();
