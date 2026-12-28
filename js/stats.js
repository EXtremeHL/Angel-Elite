// Junta equipamento, passivas, suportes e conjuntos num só bloco de números.
(() => {
  G.newHero = (name, cls, hardcore) => {
    const h = {
      v: 1, name, cls, hardcore: !!hardcore, level: 1, xp: 0, gold: 60, shards: 0, maxTier: 1, kills: 0, deaths: 0, played: 0,
      equip: {}, bag: Array(50).fill(null), stash: Array(100).fill(null), passives: [], bonusPoints: 0,
      skills: {}, bar: [...G.CLASSES[cls].start], supports: ['brutal', 'impeto'],
      orbs: { transmuta: 3, amplia: 2, alquimia: 1 }, gems: { gemaHab: 0, gemaSup: 1 }, relics: [], relicOn: {}, bestTimes: {}, legacy: { set: null, n: 0 }, spec: { id: null, b: [0, 0, 0] }, builds: Array(G.MAX_BUILDS).fill(null), tips: {}, hist: { cap: 0, t: {}, esc: [] }
    };
    for (const s of G.classSkills(cls)) h.skills[s.id] = { lvl: 1, sockets: 2, sup: [] };
    h.equip.arma = G.makeItem({ ilvl: 1, cls, slot: 'arma', rarity: 'normal' });
    h.equip.peito = G.makeItem({ ilvl: 1, cls, slot: 'peito', rarity: 'normal' });
    return h;
  };
  G.skillUnlocked = (hero, id) => hero.level >= G.SKILLS[id].lvl;
  // Relicário: um poder de arma/mão, um de armadura, um de joia.
  G.relicKind = l => ['arma', 'mao'].includes(G.LEGENDS[l].slot) ? 'arma' : ['anel', 'amuleto'].includes(G.LEGENDS[l].slot) ? 'joia' : 'armadura';

  const ELEM_STAT = { fis: 'dFis', fogo: 'dFogo', gelo: 'dGelo', raio: 'dRaio' };

  G.compute = (hero, equip = hero.equip) => {
    const C = G.CLASSES[hero.cls], a = {}, flags = new Set(), S = { hero, C, a, flags, skillMore: {}, skillSrc: {}, costPct: {}, cdrSkill: {}, mores: 1 };
    const add = (k, v) => { if (k === 'more') S.mores *= 1 + v / 100; else a[k] = (a[k] || 0) + v; };
    const addAll = o => { for (const k in o) add(k, o[k]); };
    const src = (skill, more, from, kind) => { S.skillMore[skill] = (S.skillMore[skill] || 1) * (1 + (more || 0) / 100); (S.skillSrc[skill] = S.skillSrc[skill] || []).push({ more: more || 0, from, kind }); };
    const def = { armor: 0, evasion: 0, es: 0 }, setN = {}, skillInc = {}; let weapon = 4, legends = 0;
    const powers = new Set();
    for (const eq of G.EQUIP) {
      const it = equip[eq]; if (!it) continue;
      if (it.dmg) weapon = it.dmg * (1 + (it.affixes.find(x => x.id === 'armaPct')?.v || 0) / 100);
      if (it.def) def[it.defType] += it.def;
      for (const x of it.affixes) {
        if (x.id === 'skill') skillInc[x.skill] = (skillInc[x.skill] || 0) + x.v;
        else if (x.id === 'attr') add(C.attr, x.v);
        else if (x.id !== 'armaPct') add(x.id, x.v);
      }
      if (it.implicit) addAll(it.implicit.stats);
      if (it.legend) { legends++; powers.add(it.legend); }
      if (it.set) setN[it.set] = (setN[it.set] || 0) + 1;
    }
    for (const k in hero.relicOn) if (hero.relicOn[k]) powers.add(hero.relicOn[k]);
    for (const p of powers) {
      const L = G.LEGENDS[p]; if (L.cls && L.cls !== hero.cls) continue;
      flags.add(L.flag); if (L.stats) addAll(L.stats);
      if (L.skill) src(L.skill, L.more, L.name, 'lendario');
    }
    S.sets = []; let setActive = false;
    for (const id in setN) {
      const st = G.SETS[id], n = setN[id], row = { id, n, bonus: [] };
      for (const b of st.bonus) {
        const need = flags.has('regia') ? Math.max(2, b.n - 1) : b.n, on = n >= need;
        row.bonus.push({ ...b, need, on });
        if (!on) continue;
        setActive = true; flags.add(b.flag);
        for (const k in b.more || {}) src(k, b.more[k], st.name, 'conjunto');
        for (const k in b.costPct || {}) S.costPct[k] = (S.costPct[k] || 0) + b.costPct[k];
        for (const k in b.cdr || {}) S.cdrSkill[k] = b.cdr[k];
      }
      for (const k of st.skills) if (row.bonus.some(b => b.on) && !S.skillSrc[k]) src(k, 0, st.name, 'conjunto');
      S.sets.push(row);
    }
    if (flags.has('sonhos') && !setActive) S.mores *= Math.pow(1.35, legends);
    for (const c of G.HISTORIA.slice(0, hero.hist ? hero.hist.cap : 0)) if (c.stats) addAll(c.stats); // bênçãos da história
    for (const id of hero.passives) { const n = G.TREE_BY_ID[id]; if (!n) continue; addAll(n.stats); if (n.flag) flags.add(n.flag); }
    const sp = G.specOf(hero); if (sp) { flags.add(sp.flag); for (const n of G.specNodes(hero)) { addAll(n.stats); if (n.flag) flags.add(n.flag); } }

    const g = k => a[k] || 0;
    a.str = g('str') + 10 + (C.attr === 'str' ? hero.level * 3 : hero.level); a.dex = g('dex') + 10 + (C.attr === 'dex' ? hero.level * 3 : hero.level); a.int = g('int') + 10 + (C.attr === 'int' ? hero.level * 3 : hero.level);
    S.main = a[C.attr]; S.weapon = weapon;
    S.life = Math.round((C.life + hero.level * 11 + a.str * .5 + g('vida')) * (1 + g('vidaPct') / 100));
    const half = flags.has('acrobacia') ? .5 : 1, dp = (1 + g('defPct') / 100) * half;
    S.armor = Math.round((def.armor + a.str * .3) * dp); S.evasion = Math.round((def.evasion + a.dex * .5) * dp); S.es = Math.round(def.es * (1 + Math.min(.4, a.int * .001)) * dp);
    const ref = G.power(hero.level);
    S.mitig = Math.min(.8, S.armor / (S.armor + 95 * ref)); S.dodge = Math.min(.75, S.evasion / (S.evasion + 160 * ref) + (flags.has('acrobacia') ? .28 : 0));
    S.block = Math.min(60, g('bloqueio') + (hero.cls === 'guerreiro' && equip.mao ? 15 : 0));
    S.resPenalty = Math.min(45, Math.round(hero.level * .75));
    S.res = {}; for (const [k, s] of [['fogo', 'rFogo'], ['gelo', 'rGelo'], ['raio', 'rRaio']]) S.res[k] = Math.min(75, g(s) + g('rAll') - S.resPenalty);
    S.crit = flags.has('resoluta') ? 0 : Math.min(85, 5 + g('crit') + a.dex * .004); S.critD = 50 + g('critD');
    S.speed = 1 + g('vel') / 100; S.move = 6.6 * (1 + Math.min(60, g('mov')) / 100);
    S.cdr = Math.min(60, g('cdr')); S.resMax = C.maxRes + g('resMax'); S.resRegen = C.resRegen + g('resRegen');
    S.regen = g('regen') + S.life * (.004 + g('regenPct') / 100); S.leech = g('leech'); S.acerto = g('acerto');
    S.mf = g('achado'); S.gold = g('ouro');
    S.taken = flags.has('vidro') ? 1.35 : 1;
    S.info = {};
    for (const id in hero.skills) S.info[id] = skillInfo(S, id, skillInc[id] || 0);
    const avgRes = (S.res.fogo + S.res.gelo + S.res.raio) / 300;
    S.toughness = (S.life + S.es) / (1 - S.mitig * .7) / (1 - S.dodge * .8) / (1 - avgRes * .5) / S.taken;
    const bar = hero.bar.filter(k => k && G.SKILLS[k].mult);
    S.dps = Math.max(1, rotation(S, bar.map(k => S.info[k])));
    S.best = bar.sort((x, y) => S.info[y].dps - S.info[x].dps)[0];
    return S;
  };

  G.sentryBonus = F => F.has('pred6') ? .7 : F.has('pred2') ? .15 : 0;

  // Põe habilidades numa barra sem tirar as que o equipamento pede nem a que gera recurso.
  G.fitBar = (hero, skills, keep = []) => {
    const b = [...hero.bar], safe = new Set([...skills, ...keep]);
    for (const id of skills) {
      if (b.includes(id) || !G.skillUnlocked(hero, id)) continue; let n = b.indexOf(null);
      if (n < 0) for (let i = 5; i >= 0; i--) if (!safe.has(b[i]) && !(G.SKILLS[b[i]].gain && !G.SKILLS[b[i]].cd)) { n = i; break; }
      b[n < 0 ? 5 : n] = id;
    }
    return b;
  };
  // Uma nota só para comparar equipamentos: o dano pesa mais do que a resistência.
  G.score = S => Math.log(S.dps) + .6 * Math.log(S.toughness);
  // O que acontece se vestires todas as peças que tens de um conjunto, e se o completares.
  G.setPlan = (hero, id, stash) => { // stash: conta também com o baú
    const st = G.SETS[id], best = {}; if (!st || st.cls !== hero.cls) return null;
    const see = (it, ref) => { if (it && it.set === id && (!best[it.slot] || it.ilvl > best[it.slot].it.ilvl)) best[it.slot] = { it, ref }; };
    for (const e of G.EQUIP) see(hero.equip[e], 'e:' + e); hero.bag.forEach((it, i) => see(it, 'b:' + i)); if (stash) hero.stash.forEach((it, i) => see(it, 's:' + i));
    const n = Object.keys(best).length; if (!n) return null;
    const equip = { ...hero.equip }; for (const s in best) equip[s] = best[s].it;
    const keep = Object.keys(G.compute(hero, equip).skillSrc), bar = G.fitBar(hero, st.skills, keep), as = { ...hero, bar }, full = { ...equip };
    // as peças em falta contam só pelo bónus: ficam com os números do que lá está agora
    for (const s in st.pieces) if (!best[s]) full[s] = { affixes: [], slot: s, ...hero.equip[s], set: id, legend: null };
    return { id, n, best, bar, worn: Object.values(best).every(b => b.ref[0] === 'e'), now: G.compute(as, equip), full: G.compute(as, full) };
  };

  // Quantas vezes, em média, um uso acerta num grupo pequeno. Só serve para comparar números na ficha.
  const PRED = ['multitiro', 'perfurante', 'chuva'];
  const HITS = { multitiro: 3, orbe: 7, cadeia: 1.6, sentinela: 1.4, hidra: 1.2 };
  function skillInfo(S, id, inc) {
    const K = G.SKILLS[id], h = S.hero.skills[id], g = k => S.a[k] || 0, m = { more: 1, projs: 0, chain: 0, pierce: 0, area: 0, speed: 0, costPct: 0, cdr: 0, dur: 0, crit: 0, critD: 0, elite: 0, execute: 0, leech: 0, echo: 0 };
    const r = { id, K, tags: K.tags };
    h.sup.slice(0, h.sockets).forEach(s => {
      const sp = G.SUPPORTS[s]; if (!sp) return;
      for (const k in sp.mods) if (k === 'more') m.more *= 1 + sp.mods.more / 100; else if (k in m) m[k] += sp.mods[k]; else r[k] = true;
    });
    const has = t => K.tags.includes(t);
    r.elem = S.flags.has('avatar') ? 'fogo' : K.elem;
    let pct = g('dano') + g(ELEM_STAT[r.elem]) + inc + S.main * .5;
    if (has('corpo')) pct += g('dCorpo'); if (has('area')) pct += g('dArea'); if (has('projetil')) pct += g('dProj'); if (has('invocacao')) pct += g('dInv');
    r.gear = S.skillMore[id] || 1;
    r.dmg = S.weapon * K.mult * (1 + (h.lvl - 1) * .12) * (1 + pct / 100) * S.mores * m.more * r.gear;
    r.crit = S.flags.has('resoluta') ? 0 : Math.min(95, S.crit + m.crit); r.critD = S.critD + m.critD;
    r.elite = g('elite') + m.elite; r.execute = g('execute') + m.execute; r.leech = S.leech + m.leech;
    r.speed = S.speed * (1 + m.speed / 100); r.time = K.time / r.speed;
    r.area = 1 + (g('area') + m.area) / 100; r.radius = (K.radius || 0) * r.area; r.projs = m.projs; r.chain = m.chain; r.pierce = m.pierce; r.echo = m.echo;
    r.cost = Math.round((K.cost || 0) * Math.max(.15, 1 + (m.costPct + (S.costPct[id] || 0)) / 100) * (1 - Math.min(60, g('custo')) / 100) * 10) / 10;
    r.dur = (K.dur || 0) * (1 + (g('dur') + m.dur) / 100);
    let cd = (K.cd || 0) * (1 - S.cdr / 100) * (1 - (S.cdrSkill[id] || 0) / 100) * (1 - m.cdr / 100);
    if (id === 'leque' && S.flags.has('laminas')) cd = Math.max(.5, cd - 3);
    if ((id === 'teleporte' && S.flags.has('vazio')) || (id === 'sombra' && S.flags.has('semeco'))) cd /= 2;
    r.cd = Math.round(cd * 100) / 100;
    const per = r.dmg * (HITS[id] || 1) * (1 + r.crit / 100 * r.critD / 100) * (1 + r.projs * .3) * (1 + r.echo * .85);
    r.dps = per / Math.max(r.time, r.cd || 0);
    // Predador: o dano vem das Sentinelas em campo, por isso a ficha conta com elas se estiverem na barra.
    const sent = PRED.includes(id) && S.hero.bar.includes('sentinela') ? (S.flags.has('pred2') ? 4 : 2) : 0;
    r.gearShown = r.gear * (1 + G.sentryBonus(S.flags) * sent);
    r.dps *= r.gearShown / r.gear * (S.flags.has('pred4') ? 1 + .36 * sent : 1);
    r.per = r.dps * Math.max(r.time, r.cd || 0);
    return r;
  }

  // Dano por segundo da barra inteira: o que tem recarga sai sempre que está pronto, se render mais do que o
  // melhor gasto sem recarga, que enche o resto do tempo. Junta ainda o que os conjuntos lançam de graça.
  const rotation = (S, on) => {
    const spam = Math.max(0, ...on.filter(I => !I.cd).map(I => I.dps)), F = S.flags, has = id => on.some(I => I.id === id); let sum = 0, left = 1;
    for (const I of on.filter(I => I.cd && I.per / I.time > spam).sort((a, b) => b.per / b.time - a.per / a.time)) { const n = Math.min(left / I.time, 1 / Math.max(I.cd, I.time)); sum += n * I.per; left -= n * I.time; }
    if (F.has('mont2') && has('salto')) sum += S.info.terramoto.per / Math.max(1, S.info.salto.cd);
    if (F.has('com2')) sum += S.info.meteoro.per / 3 * new Set(on.filter(I => I.K.mult && I.id !== 'meteoro' && I.elem !== 'fis').map(I => I.elem)).size;
    return sum + left * spam;
  };

  // O que o equipamento pede e a barra não tem: é isto que a interface avisa.
  G.demands = (S, hero) => {
    const out = [];
    for (const id in S.skillSrc) out.push({ skill: id, onBar: hero.bar.includes(id), locked: !G.skillUnlocked(hero, id), mult: S.skillMore[id], src: S.skillSrc[id] });
    return out.sort((x, y) => y.mult - x.mult);
  };
})();
