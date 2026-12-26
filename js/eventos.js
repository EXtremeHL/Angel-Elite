// Acontecimentos nas fendas: a arca que é uma emboscada, a sala do tesouro com guardas, o altar que amaldiçoa e o ladrão que foge com o saque.
// Cada um tem um lugar (o que põe na sala) e diz se a sala fica ou não com inimigos normais.
(() => {
  const g = G.game, K = g.kit, fx = G.fx, D2 = K.D2;
  const meio = (z, r) => z.map.center(r), chao = (x, y) => G.nearestFloor(g.z.map, x, y) || [x, y], some = e => { e.used = true; e.label = ''; };
  const EV = G.EVENTS = {
    // uma arca sozinha numa sala vazia
    emboscada: { name: 'Arca Selada', min: 1, vazia: true, por(z, r) {
      const [x, y] = meio(z, r); K.arca(z, x, y, 'Arca Selada', e => {
        if (e.luta) return K.note('Só abre quando acabares com eles', '#ffb08a'); e.luta = true; e.label = ''; G.emit('banner', { t: 'Emboscada', s: 'Aguenta duas vagas e a arca é tua' }); G.emit('sfx', 'horn'); fx.kick(.5); fx.ring(x, y, 9, 0xff3a1a, .8);
        const kinds = Object.keys(z.theme.mons).map(id => G.MONSTERS[id]).filter(k => !k.boom), vivos = [], fim = () => {
          e.label = 'Arca Aberta'; e.luta = false; e.livre = true; G.emit('banner', { t: 'Sobreviveste', s: 'A arca está aberta' }); G.emit('sfx', 'shrine'); fx.ring(x, y, 5, 0xffd24a, .8); fx.beam && (e.luz = fx.beam(x, y, 0xffd24a, 6)); };
        // corre nas vigias da fenda, e não num temporizador, para continuar se fores ao Santuário a meio
        let n = 0, lista = null, quando = 0; const prepara = () => { const q = 7 + Math.min(5, z.route.tier >> 2) + n * 2; lista = []; quando = g.time + 1; for (let i = 0; i < q; i++) { const a = i / q * 6.283 + G.rand(-.2, .2), d = G.rand(4.2, 6.5), f = chao(x + Math.sin(a) * d, y + Math.cos(a) * d); lista.push(f); fx.warn(f[0], f[1], .9, 1.2, 0xff5a3a); } };
        prepara(); z.vigias.push(() => {
          if (g.time < quando) return false;
          if (lista) { const k1 = G.weighted(kinds, k => z.theme.mons[k.id] * (k.xp > 1.9 ? .4 : 1)); lista.forEach((f, i) => { const raro = n && !i, m = g.spawn(i % 3 ? k1.id : G.pick(kinds).id, f[0], f[1], { awake: true, elite: raro ? 'raro' : null, affixes: raro ? Object.keys(G.ELITE_AFFIXES).sort(() => Math.random() - .5).slice(0, 1 + (z.route.tier > 6)) : null }); vivos.push(m); fx.burst(m.x, .4, m.z, 0x6a4a3a, 20, { up: 8 }); }); G.emit('sfx', 'boom'); lista = null; return false; }
          if (vivos.some(m => K.alive(m))) return false; if (n) { fim(); return true; } n = 1; prepara(); return false;
        });
      }, e => { for (let i = 0; i < 6; i++) K.loot(e, 4); K.gold(e, 10); K.orb(e); K.orb(e); if (Math.random() < .6) K.gem(e); K.drop({ kind: 'shard', n: 6 + z.route.tier, ...K.near(e) }); });
    } },
    // três arcas, só se abre uma: escolhes o tipo de saque
    tesouro: { name: 'Sala do Tesouro', min: 1, vazia: true, por(z, r) {
      const [x, y] = meio(z, r), tipos = [['Armas', ['arma', 'mao', 'arma', 'mao'], 0xff4a10], ['Armaduras', ['peito', 'elmo', 'luvas', 'botas', 'calcas', 'ombros'], 0x2a78ff], ['Joias', ['anel', 'amuleto', 'anel', 'amuleto'], 0xa82aff]], todas = [];
      const guardas = [], pack = { id: Math.random() }, fortes = Object.keys(z.theme.mons).filter(k => !G.MONSTERS[k].boom && !G.MONSTERS[k].fly), id = G.pick(fortes); for (let i = 0; i < 4; i++) { const a = i * 1.57 + .8, f = chao(x + Math.sin(a) * 4, y + Math.cos(a) * 3.4), m = g.spawn(i ? id : G.pick(fortes), f[0], f[1], { pack, elite: i ? 'campeao' : 'raro', affixes: ['blindado', 'veloz', 'vampiro', 'fundido'].sort(() => Math.random() - .5).slice(0, 1 + (z.route.tier > 8)) }); if (!i) m.name = 'Guarda do Tesouro'; guardas.push(m); }
      tipos.forEach(([n, slots, cor], i) => { const e = K.arca(z, x + (i - 1) * 3.6, y - 1.2, n, () => K.note('Os guardas têm a chave', '#ffb08a'), e => {
        for (const o of todas) if (o !== e) { some(o); fx.burst(o.x, .8, o.z, 0x8a8078, 26, { up: 3 }); o.mesh.visible = false; if (o.luz) fx.kill(o.luz); }
        for (let k = 0; k < 5; k++) K.drop({ kind: 'item', it: G.makeItem({ ilvl: K.ilvl(), cls: g.hero.cls, mf: K.mf() + 40, boost: 5, slot: G.pick(slots) }), ...K.near(e) }); K.gold(e, 8); });
        e.color = cor; e.mesh.add(G.groundGlow(cor, 4.4, .5)); todas.push(e); });
      z.vigias.push(() => { if (guardas.some(m => K.alive(m))) return false; for (const e of todas) { e.livre = true; fx.ring(e.x, e.z, 2.4, e.color, .6); e.luz = fx.beam && fx.beam(e.x, e.z, e.color, 5); } G.emit('banner', { t: 'Os guardas caíram', s: 'Escolhe uma das três arcas' }); G.emit('sfx', 'shrine'); return true; });
      for (let i = 0; i < 6; i++) { const f = K.lugar(r); if (f) K.urna(z, ...f); }
    } },
    // mais perigo e mais saque até ao fim da fenda
    maldicao: { name: 'Altar Amaldiçoado', min: 2, por(z, r) {
      const [x, y] = meio(z, r); K.obj(z, 'maldito', x, y, 'Altar Amaldiçoado: +30% de dano deles, +60% de raridade', ['altarmau', 0xc03aff, true], e => {
        if (e.used) return; some(e); e.mesh.material.color.set(0x555055); z.maldito = 60; z.mods.dmg = (z.mods.dmg || 0) + .3; for (const m of z.mons) if (K.alive(m)) m.dmg *= 1.3;
        fx.ring(x, y, 16, 0xc03aff, 1.1); fx.sphere(x, 1.8, y, 4, 0xa02aff, .7); fx.burst(x, 1.8, y, 0xd07aff, 90, { speed: 10, up: 8, time: 1.1 }); fx.light(x, 3, y, 0xc03aff, 240); fx.kick(.7); G.emit('sfx', 'horn'); G.emit('banner', { t: 'Fenda amaldiçoada', s: 'Eles batem mais forte e largam melhor' }); G.emit('maldito', z);
        for (let i = 0; i < 2; i++) K.loot(e, 3); K.orb(e);
      }, { r: .95, color: 0xc03aff });
    } },
    // foge mal te vê; quanto mais lhe bates mais ouro perde
    ladrao: { name: 'Ladrão de Cinza', min: 1, por(z, r) {
      const f = K.lugar(r) || meio(z, r), m = g.spawn('ladrao', f[0], f[1], {}); m.weight = 0; m.fuga = 24; m.color = '#ffd84a';
      m.aoCair = () => { G.emit('banner', { t: 'Apanhaste o ladrão', s: 'O saco rebentou' }); G.emit('sfx', 'legend'); fx.burst(m.x, 1, m.z, 0xffd24a, 120, { up: 12, speed: 7, time: 1.1 }); for (let i = 0; i < 5; i++) K.loot(m, 5); for (let i = 0; i < 4; i++) K.gold(m, 6); K.orb(m); K.orb(m); K.gem(m); K.drop({ kind: 'shard', n: 8 + z.route.tier * 2, ...K.near(m) }); };
      m.aoSofrer = () => { if ((m.pinga || 0) > g.time) return; m.pinga = g.time + .45; K.gold(m, 1); };
    } }
  };
  // Uma fenda tem sempre um acontecimento, muitas vezes dois, nunca o mesmo duas vezes.
  G.rollEvents = tier => { const L = Object.keys(EV).filter(k => EV[k].min <= tier).sort(() => Math.random() - .5); return tier === 1 ? [G.pick(['emboscada', 'ladrao'])] : L.slice(0, Math.random() < .5 ? 2 : 1); };

  // o ladrão: foge pelo caminho que mais o afasta de ti e ao fim de algum tempo abre um portal e some-se
  K.WILD.ladrao = (m, d, sp, dt) => {
    const p = g.p, z = g.z; if (!m.visto) { m.visto = true; g.text(m.x, 2.4, m.z, 'Ladrão!', '#ffd84a', 20, 1.2); G.emit('sfx', 'gold'); G.emit('ladrao', m); }
    if ((m.fuga -= dt) <= 0) { if (!m.atk) { fx.warn(m.x, m.z, 1.5, 1.6, 0x5ab0ff); K.strike(m, () => { fx.ring(m.x, m.z, 4, 0x5ab0ff, .6); fx.burst(m.x, 1.2, m.z, 0x8fd0ff, 60, { up: 8 }); K.note('O ladrão fugiu com o saque', '#ffb08a'); m.dead = m.gone = true; m.hp = 0; m.model.root.removeFromParent(); G.disposeModel(m.model); }, 1.7, 'cast', .97); } return true; }
    if (d > 16) { if (Math.random() < dt * 2) fx.burst(m.x, .8, m.z, 0xffd24a, 3, { up: 3 }); K.face(m); return true; } // longe, para e olha para trás
    const N = G.GRID, cx = Math.floor(m.x / G.CELL), cy = Math.floor(m.z / G.CELL), f = z.flow; m.vai = (m.vai || 0) - dt;
    if (!m.alvo || m.vai <= 0 || Math.hypot(m.alvo[0] - m.x, m.alvo[1] - m.z) < .7) {
      let b = null, bs = -1e9; for (let i = 0; i < 26; i++) { const a = i * 2.4 + Math.random(), q = G.rand(3, 8), x = m.x + Math.sin(a) * q, y = m.z + Math.cos(a) * q; if (!G.isFloor(z.map, x, y) || !G.wide(z.map, m.x, m.z, x, y, .5)) continue; const c = Math.floor(y / G.CELL) * N + Math.floor(x / G.CELL), pt = Math.atan2(p.x - m.x, p.z - m.z), af = Math.cos(a - pt), s = (f[c] < 0 ? 30 : f[c]) * 1.2 - (d < 7 && af > .4 ? 12 * af : 0) + Math.random() * 3; if (s > bs) { bs = s; b = [x, y]; } }
      m.alvo = b || [m.x * 2 - p.x, m.z * 2 - p.z]; m.vai = 1.1;
    }
    K.steer(m, m.alvo[0], m.alvo[1], sp, dt); if (Math.random() < dt * 8) fx.burst(m.x, .9, m.z, 0xffd24a, 1, { up: 3, speed: 1, size: .4 }); return true;
  };
})();
