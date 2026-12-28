// Modo história: cinco capítulos curtos com um objetivo, um guardião e uma recompensa que fica. Os textos e as bênçãos estão em G.HISTORIA.
// Usa a mesma zona das fendas; o que muda é o que há nas salas, quando acorda o guardião e o que se ganha no fim.
(() => {
  const g = G.game, K = g.kit, fx = G.fx, N = G.HISTORIA.length;
  const chao = (z, x, y) => G.nearestFloor(z.map, x, y) || [x, y], diz = L => { L = L.filter(f => f[1]); if (L.length) G.emit('falas', L.map(([quem, txt]) => ({ quem, txt }))); };
  const lume = (z, e, s = 1) => { const a = z.flick, b = G.flame(z.root, e.x, e.z, s); z.flick = t => { if (a) a(t); b(t); }; e.mesh.add(G.groundGlow(0xff8a3a, 11, .5)); fx.ring(e.x, e.z, 7, 0xff9a3a, .7); fx.burst(e.x, .8, e.z, 0xffa04a, 70, { up: 10, speed: 5 }); fx.light(e.x, 2.5, e.z, 0xff8a3a, 200); G.emit('sfx', 'shrine'); };
  // inimigos que saem do chão à volta de um ponto, com aviso. Corre nas vigias da zona, para aguentar uma ida ao Santuário a meio
  const onda = (z, x, y, n) => {
    const kinds = Object.keys(z.theme.mons).filter(id => !G.MONSTERS[id].boom && !(z.lvl < 6 && G.MONSTERS[id].xp > 1.8)), id = G.weighted(kinds, k => z.theme.mons[k]), L = [], q = g.time + 1;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + G.rand(-.2, .2), d = G.rand(4.5, 7), f = chao(z, x + Math.sin(a) * d, y + Math.cos(a) * d); L.push(f); fx.warn(f[0], f[1], .9, 1.2, 0xff5a3a); }
    z.vigias.push(() => { if (g.time < q) return false; L.forEach((f, i) => { const m = g.spawn(i % 3 ? id : G.pick(kinds), f[0], f[1], { awake: true }); fx.burst(m.x, .4, m.z, 0x6a4a3a, 16, { up: 7 }); }); G.emit('sfx', 'boom'); return true; });
  };
  const daqui = (s, f) => { const q = g.time + s; g.z.vigias.push(() => { if (g.time < q) return false; f(); return true; }); };
  const guardiao = (z, C) => { const fim = C.tipo === 'piras'; diz([C.guarda]); K.callBoss(fim ? G.AUREL : undefined, { life: fim ? 1 : .9, titulo: fim ? 'Aurel acordou' : null, feito: m => { if (!fim) return; m.model.mat.emissive.setHex(0x5a1c04); m.model.mat.color.setHex(0xffb48a); z.vigias.push(() => { if (!K.alive(m)) return true; fx.burst(m.x, 1.4, m.z, 0xff7a2a, 5, { up: 5, speed: 1.5, time: .9 }); return false; }); } }); };
  // mais um feito: fala, e se era o último acorda o guardião
  const mais = (z, C) => { const H = z.hist; H.feito++; if (H.feito < H.alvo) diz([C.passo[H.feito - 1] || []]); else daqui(1.6, () => guardiao(z, C)); };
  const salas = (z, n) => { const L = z.map.rooms.filter(r => r !== z.map.start).sort((a, b) => a.depth - b.depth), o = []; for (let i = 0; i < n; i++) o.push(L[Math.round((i + 1) * L.length / n) - 1]); return [...new Set(o)]; };

  const TIPO = {
    fogueiras(z, C) { return salas(z, 3).map(r => { const [x, y] = z.map.center(r); return K.obj(z, 'fogueira', x, y, 'Acender', ['fogueira'], e => { if (e.used) return; e.used = true; e.label = ''; lume(z, e); g.heal(g.S.life * .2, true); if (z.hist.feito < 2) onda(z, x, y, 5); mais(z, C); }, { r: 1.1 }); }); },
    presos(z, C) {
      return salas(z, 3).map((r, i) => {
        const [x, y] = z.map.center(r), pack = { id: Math.random() }, ids = Object.keys(z.theme.mons).filter(k => !G.MONSTERS[k].boom), guarda = ['brutamontes', 'esqueleto', 'escoria'][i], L = [];
        for (let k = 0; k < 4; k++) { const a = k * 1.57 + .8, f = chao(z, x + Math.sin(a) * 3.6, y + Math.cos(a) * 3.2), m = g.spawn(k ? G.pick(['esqueleto', 'carnical', 'diabrete']) : guarda, f[0], f[1], { pack, elite: k ? null : 'raro', affixes: k ? null : ['blindado', 'veloz', 'fundido'].slice(i, i + 1), life: k ? 1 : .75 }); if (!k) { m.name = 'Carcereiro'; L.push(m); } }
        const e = K.obj(z, 'jaula', x, y, 'Ferreiro preso', ['jaula'], () => { if (e.used) return; if (L.some(K.alive)) return K.note('O carcereiro tem a chave', '#ffb08a'); e.used = true; e.label = ''; e.mesh.visible = false; fx.burst(x, 1.1, y, 0x8a8078, 40, { up: 6, speed: 6 }); fx.ring(x, y, 4, 0x8fd0ff, .7); fx.sphere(x, 1, y, 1.6, 0x8fd0ff, .8); fx.light(x, 2, y, 0x8fd0ff, 160); G.emit('sfx', 'chest'); g.heal(g.S.life * .3, true); for (let k = 0; k < 2; k++) K.loot(e, 4); K.gold(e, 5); mais(z, C); }, { r: 1.2 });
        e.mesh.add(G.propMesh('jaula', 'preso')); return e;
      });
    },
    vigilia(z, C) {
      const r = salas(z, 1)[0], [x, y] = z.map.center(r), H = z.hist; let ult = 0, prox = 0, n = 0;
      return [K.obj(z, 'fogueira', x, y, 'Acender o lume', ['fogueira'], e => {
        if (e.used) return; e.used = true; e.label = ''; lume(z, e, 1.25); H.corre = true; const roda = new THREE.Mesh(new THREE.RingGeometry(12.8, 13, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffa04a, transparent: true, opacity: .4, depthWrite: false })); roda.position.set(x, .06, y); z.root.add(roda); ult = z.t; prox = C.alvo - 1; G.emit('banner', { t: 'Defende o lume', s: `Fica perto dele ${C.alvo} segundos` }); G.emit('sfx', 'horn');
        z.vigias.push(() => {
          const dt = z.t - ult, longe = Math.hypot(g.p.x - x, g.p.z - y) > 13; ult = z.t; if (longe) { K.note('Volta para o lume', '#ffb08a'); return false; }
          H.feito = Math.min(C.alvo, H.feito + dt); const falta = C.alvo - H.feito;
          if (falta <= 0) { H.corre = false; roda.removeFromParent(); roda.geometry.dispose(); roda.material.dispose(); G.emit('banner', { t: 'O lume pegou', s: 'O calor varre a sala' }); fx.sphere(x, 1, y, 12, 0xff9a3a, .8); fx.ring(x, y, 24, 0xffb04a, 1.1); fx.kick(.8); G.emit('sfx', 'boom'); for (const m of [...z.mons]) if (K.alive(m) && m.awake && Math.hypot(m.x - x, m.z - y) < 26) g.hit(m, { id: '_lume', elem: 'fogo', dmg: m.max * 9, crit: 0, critD: 0, elite: 0, execute: 0, leech: 0 }, 1, { quiet: true }); daqui(1.8, () => guardiao(z, C)); return true; }
          if (falta < prox && falta > 4) { prox = falta - 6.5; if (z.mons.filter(m => K.alive(m) && m.awake).length < 15) onda(z, x, y, 4 + Math.min(3, n++)); }
          return false;
        });
      }, { r: 1.1 })];
    },
    caca(z, C) {
      const A = [['javali', 'Presa-Velha', ['veloz']], ['carnical', 'O Faminto', ['vampiro']], ['raizeiro', 'Raiz-Mãe', ['blindado']]];
      return salas(z, 3).map((r, i) => { const [id, nome, affixes] = A[i], [x, y] = z.map.center(r), pack = { id: Math.random() }; let chefe; for (let k = 0; k < 4; k++) { const f = chao(z, x + (k ? Math.sin(k * 2.1) * 2.8 : 0), y + (k ? Math.cos(k * 2.1) * 2.8 : 0)), m = g.spawn(k ? (i === 2 ? 'carnical' : id) : id, f[0], f[1], { pack, elite: k ? null : 'raro', affixes: k ? null : affixes }); if (!k) { chefe = m; m.name = nome; m.color = '#ffc94a'; m.aoCair = () => { for (let j = 0; j < 3; j++) K.loot(m, 3); K.gold(m, 4); K.orb(m); fx.ring(m.x, m.z, 6, 0xa8f05a, .8); mais(z, C); }; } } return chefe; });
    },
    // cada pira acorda um eco de um guardião; a última acorda Aurel
    piras(z, C) {
      const ecos = [['matriarca', 'Eco da Matriarca'], ['rei', 'Eco do Rei']]; let luta = false;
      return salas(z, 3).map(r => { const [x, y] = z.map.center(r); return K.obj(z, 'fogueira', x, y, 'Acender a pira', ['fogueira'], e => {
        if (e.used) return; if (luta) return K.note('Primeiro acaba com o eco', '#ffb08a'); e.used = true; e.label = ''; lume(z, e, 1.15); g.heal(g.S.life * .35, true); const n = z.hist.feito, E = ecos[n]; if (!E) return mais(z, C);
        luta = true; K.callBoss(G.BOSSES.find(b => b.id === E[0]), { life: .3, titulo: 'Uma memória acorda', nome: E[1], feito: m => { m.eco = true; m.model.mat.transparent = true; m.model.mat.opacity = .72; m.model.mat.emissive.setHex(0x2a1408); m.aoCair = () => { luta = false; z.boss = null; fx.ring(m.x, m.z, 9, 0xffb04a, .9); fx.burst(m.x, 1.5, m.z, 0x9a9088, 110, { speed: 8, up: 8, time: 1.1 }); for (const o of z.mons) if (o.sum && K.alive(o)) { o.hp = 0; o.dead = true; o.dt = 0; } for (let j = 0; j < 2; j++) K.loot(m, 4); K.gold(m, 5); mais(z, C); }; } });
      }, { r: 1.1 }); });
    }
  };

  // o que ainda falta fazer mais perto de ti, e para que lado é o caminho
  const guia = z => {
    const p = g.p, H = z.hist; if (z.boss && !z.done || H.corre) return null; const L = (z.done ? H.saida : H.alvos).filter(o => o.hp === undefined ? !o.used : K.alive(o)); if (!L.length) return null;
    const f = z.flow, c = o => { const v = f[Math.floor(o.z / G.CELL) * G.GRID + Math.floor(o.x / G.CELL)]; return v >= 0 ? v * G.CELL : 200 + Math.hypot(o.x - p.x, o.z - p.z); }, o = L.reduce((a, b) => c(b) < c(a) ? b : a); if (Math.hypot(o.x - p.x, o.z - p.z) < 5) return null;
    const w = G.findPath(z.map, p.x, p.z, o.x, o.z).find(q => Math.hypot(q[0] - p.x, q[1] - p.z) > 1.5) || [o.x, o.z], d = Math.hypot(w[0] - p.x, w[1] - p.z) || 1; return { x: o.x, z: o.z, dx: (w[0] - p.x) / d, dz: (w[1] - p.z) / d };
  };

  const tem = (h, l) => h.relics.includes(l) || [...Object.values(h.equip), ...h.bag, ...h.stash].some(i => i && i.legend === l) || h.hist.esc.some(e => e.certo && e.certo.legend === l);
  // três propostas diferentes que esta personagem já possa usar
  const propostas = h => {
    const il = Math.min(G.MAX_ILVL, h.level), L = Object.values(G.LEGENDS).filter(l => l.cls === h.cls && G.SKILLS[l.skill].lvl <= h.level + 1).sort((a, b) => tem(h, a.id) - tem(h, b.id) || Math.random() - .5), o = L.slice(0, 3).map(l => G.makeItem({ ilvl: il, cls: h.cls, legend: l.id }));
    if (il >= 6) o[2] = G.makeItem({ ilvl: il, cls: h.cls, rarity: 'conjunto' }); while (o.length < 3) o.push(G.makeItem({ ilvl: il, cls: h.cls, rarity: 'raro' })); return o;
  };

  g.hist = {
    por(z, C) { const H = z.hist = { n: z.route.hist, C, feito: 0, alvo: C.alvo, saida: [] }; H.alvos = TIPO[C.tipo](z, C); H.alvo = C.tipo === 'vigilia' ? C.alvo : H.alvos.length; z.vigias.push(() => { z.guia = guia(z); return false; }); },
    // o que o mapa diz do objetivo
    estado(z) { const H = z.hist; return z.done ? 'Concluído' : z.boss ? (z.boss.eco ? 'Eco' : 'Guardião') : H.C.tipo === 'vigilia' ? (H.feito || H.corre ? `Aguenta ${Math.ceil(H.alvo - H.feito)} s` : 'Encontra o lume') : `${H.C.conta} ${H.feito}/${H.alvo}`; },
    pode: n => n >= 1 && n <= N && n <= g.hero.hist.cap + 1,
    entra(n) {
      if (!g.hist.pode(n)) return false; const h = g.hero, C = G.HISTORIA[n - 1], lvl = Math.max(h.level, Math.min(C.lvl, h.level + 2)); // acompanha-te, para servir a qualquer nível
      g.enterRift({ hist: n, lvl, tier: G.tierDe(lvl), theme: C.theme, mods: [], bonus: 10 }); diz(C.inicio); return true;
    },
    fim(z, m) {
      const h = g.hero, H = h.hist, n = z.hist.n, C = z.hist.C, nova = H.cap < n, s = Math.round(z.t); H.t[n] = Math.min(H.t[n] || 1e9, s); h.maxTier = Math.max(h.maxTier, z.route.tier);
      if (nova) { H.cap = n; if (C.pontos) h.bonusPoints = (h.bonusPoints || 0) + C.pontos; H.esc.push({ n, itens: propostas(h) }); g.gainXp(Math.round(G.xpFor(h.level) * .6)); g.refresh(); }
      if (n === N && !tem(h, 'ultima')) { const certo = G.makeItem({ ilvl: Math.min(G.MAX_ILVL, h.level), cls: h.cls, legend: 'ultima' }); if (nova) H.esc[H.esc.length - 1].certo = certo; else K.drop({ kind: 'item', it: certo, ...K.near(m) }); }
      G.emit('banner', { t: 'Capítulo concluído', s: nova ? `${C.bencao}: ${C.da}` : G.clock(z.t) }); diz(C.fim); G.emit('save'); G.emit('hist', n);
      daqui(1, () => {
        const [x, y] = [m.x, m.z], lug = (a, b) => chao(z, x + a, y + b), nv = n < N; let q;
        if (H.esc.length) { q = lug(0, 3); const a = K.arca(z, q[0], q[1], 'Arca da Brasa', () => {}, e => { e.used = false; e.label = 'Arca da Brasa'; G.emit('open', 'historia'); }); a.livre = true; a.luz = fx.beam(q[0], q[1], 0xffb04a, 5); z.hist.arca = a; z.hist.saida.push(a); }
        q = lug(nv ? 3.4 : 0, -4); z.hist.saida.push(K.portalAt(z, q[0], q[1], 'Voltar ao Santuário', 0x4a9aff, () => g.toHub())); fx.ring(q[0], q[1], 4, 0x4a9aff);
        if (nv) { q = lug(-3.4, -4); K.portalAt(z, q[0], q[1], `Capítulo ${n + 1}: ${G.HISTORIA[n].nome}`, 0xff7a2a, () => G.emit('capitulo', n + 1)); fx.ring(q[0], q[1], 4, 0xff7a2a); }
      });
    },
    // fica com o item i da recompensa mais antiga; o que não couber na mochila vai para o baú
    escolhe(i) {
      const h = g.hero, E = h.hist.esc[0]; if (!E || !E.itens[i]) return false; const L = [E.itens[i], E.certo].filter(Boolean), livres = h.bag.filter(x => !x).length + h.stash.filter(x => !x).length; if (livres < L.length) return false;
      for (const it of L) { let k = h.bag.indexOf(null); if (k >= 0) h.bag[k] = it; else { k = h.stash.indexOf(null); h.stash[k] = it; } it.fresh = true; G.emit('loot', it); }
      h.hist.esc.shift(); const a = g.z.hist && g.z.hist.arca; if (a && !h.hist.esc.length) { a.used = true; a.label = ''; if (a.luz) fx.kill(a.luz); } G.emit('sfx', 'legend'); G.emit('inv'); G.emit('save'); return true;
    }
  };
})();
