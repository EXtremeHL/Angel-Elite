// Adereços feitos de primitivas, fábrica de bonecos e animação. As formas dos bonecos estão em heroes.js e monsters.js.
(() => {
  const V = new THREE.Vector3(), E = new THREE.Euler(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sc = new THREE.Vector3();
  const prim = {
    box: a => new THREE.BoxGeometry(...a), cyl: a => new THREE.CylinderGeometry(a[0], a[1], a[2], a[3] || 7), cone: a => new THREE.ConeGeometry(a[0], a[1], a[2] || 7),
    ball: a => new THREE.IcosahedronGeometry(a[0], a[1] ?? 1), torus: a => new THREE.TorusGeometry(a[0], a[1], 5, a[2] || 12, a[3] || Math.PI * 2), oct: a => new THREE.OctahedronGeometry(a[0], 0), half: a => new THREE.SphereGeometry(a[0], 9, 5, 0, Math.PI * 2, 0, a[1] || Math.PI / 2)
  };
  // parte: [forma, dimensões, [x,y,z], cor, [rx,ry,rz]?, [sx,sy,sz]?]
  G.merge = parts => {
    const pos = [], col = [], c = new THREE.Color();
    for (const [f, dim, at, color, rot, scale] of parts) {
      let g = prim[f](dim); if (g.index) g = g.toNonIndexed();
      M.compose(V.set(...at), Q.setFromEuler(E.set(...(rot || [0, 0, 0]))), Sc.set(...(scale || [1, 1, 1]))); g.applyMatrix4(M);
      const p = g.attributes.position; c.set(color);
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); const k = .92 + ((Math.floor(i / 3) * 37) % 17) / 100; col.push(c.r * k, c.g * k, c.b * k); }
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.computeVertexNormals();
    return out;
  };
  // ------------------------------------------------------------ fábrica
  // Heróis: uma forma por combinação de equipamento, guardando só as últimas. Inimigos: uma por espécie.
  const old = new Map(), beasts = {};
  G.heroModel = (cls, look = {}) => {
    const L = look, glow = L.glow || 0x998866, fino = G.opt.detalhe !== false, key = cls + fino + JSON.stringify(L); let q = old.get(key); if (q) old.delete(key); else q = G.HEROES[cls](L, glow); old.set(key, q);
    while (old.size > 7) { const [k, v] = old.entries().next().value; old.delete(k); v.gone = true; if (!v.uses) v.g.dispose(); }
    q.uses = (q.uses || 0) + 1; return pose(Object.assign(G.rigUp(q, { shadow: true, rim: .8 }), { q, kind: cls }));
  };
  G.monsterModel = (id, shadow) => { const D = G.BEASTS[id], k = id + (G.opt.detalhe !== false), q = beasts[k] || (beasts[k] = D.make()); return pose(Object.assign(G.rigUp(q, { shadow, rim: D.rim ?? .45, ghost: D.ghost }), { kind: D.kind || 'hum', D })); };
  G.disposeModel = g => { g.mat.dispose(); g.mesh.skeleton.dispose(); if (g.q && --g.q.uses === 0 && g.q.gone) g.q.g.dispose(); };
  const pose = g => { for (const k of ['bracoL', 'bracoR']) g.b[k].rotation.order = 'YXZ'; g.T = Object.fromEntries(G.BONES.map(n => [n, [0, 0, 0]])); g.cape = [0, 0]; g.yaw = null; G.animate(g, { t: Math.random() * 9, act: -1 }, 9); return g; };

  // ------------------------------------------------------------ animação
  // x negativo leva braços e pernas para a frente; x positivo inclina o tronco para a frente. No braço direito, z negativo afasta-o do corpo.
  const L = G.lerp, c01 = v => Math.max(0, Math.min(1, v)), ez = v => { v = c01(v); return v * v * (3 - 2 * v); };
  G.animate = (g, o, dt) => { // o: {t, moving, act (0..1 ou -1), anim, speed}
    const T = g.T, K = g.kind, D = g.D || {}, t = o.t, sp = o.speed || 1, mv = g.mv = (g.mv || 0) + ((o.moving ? 1 : 0) - (g.mv || 0)) * Math.min(1, dt * 10), f = t * 9 * sp, s = Math.sin(f), c = Math.cos(f), br = Math.sin(t * 1.7 + (g.hipY * 9)), p = o.act, fly = !!D.fly; g.ativo = mv > .04 || p >= 0 || fly;
    const set = (n, x, y, z) => { const q = T[n]; q[0] = x; q[1] = y || 0; q[2] = z || 0; }, add = (n, x, y, z) => { const q = T[n]; q[0] += x; q[1] += y || 0; q[2] += z || 0; }; let hop = 0, wr = .1, wl = 0, wry = 0, roll = 0, fast = 0, capa = 0;
    for (const n in T) set(n, 0, 0, 0);
    // ---- parado
    const W = K === 'guerreiro', F = K === 'feiticeira', A = K === 'cacadora', st = D.stance ?? (W ? 1 : F ? .2 : .55), lean = D.lean || 0;
    set('coxaL', -.2 * st, 0, .12 * st + (D.wide || 0)); set('canelaL', .3 * st); set('peL', -.1 * st); set('coxaR', .14 * st, 0, -.15 * st - (D.wide || 0)); set('canelaR', .16 * st); set('peR', -.3 * st); set('anca', 0, -.16 * st, 0); hop -= .035 * st;
    set('espinha', .04 + lean * .5 + br * .012, .06 * st, 0); set('peito', .03 + lean * .5 + br * .018, .06 * st, 0); set('cabeca', -.02 - lean * .75 - br * .012, .05 * st, 0);
    if (W) { set('bracoR', -.12 + br * .02, 0, -.3); set('anteR', -.62); set('bracoL', -.2 + br * .02, .1, .28); set('anteL', -.72, 0, 0); wr = .22; }
    else if (F) { set('bracoR', -.42 + br * .02, .1, -.3); set('anteR', -.72); set('bracoL', -.22 + br * .03, -.1, .16); set('anteL', -1.05 + br * .04); wr = -.02; }
    else if (A) { set('bracoR', .05 + br * .02, 0, -.2); set('anteR', -.42); set('bracoL', -.18 + br * .02, 0, .22); set('anteL', -.5); wl = .5; }
    else { const h = D.arms ?? .35; set('bracoR', -h * .6 - lean + br * .03, 0, -.14 - (D.wide || 0) * .8); set('anteR', -h * 1.4 - .1); set('bracoL', -h * .5 - lean + br * .03, 0, .14 + (D.wide || 0) * .8); set('anteL', -h * 1.3 - .1); wr = D.wp ?? .1; wl = D.wl ?? 0; }
    // ---- a correr
    if (mv > .01 && !fly) {
      const k = mv, run = K === 'hum' || D.beast ? .8 : 1, X = G.hd && (K === 'hum' || W || F || A) ? 1 : 0, /* em pixel art o passo tem de ser mais largo para se ver */ q = (D.stride || 1) * (1 + X * .3), m = (n, x, y, z) => { const v = T[n]; v[0] = L(v[0], x, k); v[1] = L(v[1], y || 0, k); v[2] = L(v[2], z || 0, k); };
      m('coxaL', -.12 - s * .78 * run * q, 0, .03 + (D.wide || 0) * .5); m('canelaL', .22 + .95 * run * Math.max(0, c) * q + .15 * Math.max(0, -s)); m('peL', -.1 + .4 * Math.max(0, -s) * q - .25 * Math.max(0, s)); m('coxaR', -.12 + s * .78 * run * q, 0, -.03 - (D.wide || 0) * .5); m('canelaR', .22 + .95 * run * Math.max(0, -c) * q + .15 * Math.max(0, s)); m('peR', -.1 + .4 * Math.max(0, s) * q - .25 * Math.max(0, -s));
      m('anca', .05, -s * .16 * q, c * .03); m('espinha', .12 + lean * .5, s * .1 * q, 0); m('peito', .1 + lean * .5, s * .2 * q, -c * .03); m('cabeca', -.16 - lean * .75, -s * .12 * q, 0); hop = L(hop, -.05 - X * .03 + Math.abs(c) * (.075 + X * .075), k); if (X) { T.canelaL[0] += .35 * Math.max(0, c) * k; T.canelaR[0] += .35 * Math.max(0, -c) * k; T.anca[2] += c * .05 * k; T.cabeca[2] -= c * .04 * k; } capa = k;
      if (W) { m('bracoR', -.25 - s * (.32 + X * .3), 0, -.32); m('anteR', -.85); m('bracoL', -.35 + s * (.3 + X * .3), .1, .3); m('anteL', -.95); wr = L(wr, -.25, k); } else if (F) { m('bracoR', -.5 - s * (.2 + X * .2), 0, -.26); m('anteR', -.65); m('bracoL', -.2 + s * (.4 + X * .3), 0, .3); m('anteL', -1); wr = L(wr, .35, k); } else if (A) { m('bracoR', -.05 - s * .65, 0, -.16); m('anteR', -1.15); m('bracoL', -.25 + s * .35, 0, .3); m('anteL', -.75); wl = L(wl, .75, k); }
      else { const h = D.arms ?? .35; m('bracoR', -h * .6 - lean - s * .5, 0, -.16 - (D.wide || 0) * .8); m('anteR', -h * 1.4 - .35); m('bracoL', -h * .5 - lean + s * .5, 0, .16 + (D.wide || 0) * .8); m('anteL', -h * 1.3 - .35); }
    }
    if (fly) { hop = Math.sin(t * 2.4) * .1; add('espinha', mv * .18); add('bracoL', mv * .5 + Math.sin(t * 2) * .08); add('bracoR', mv * .5 + Math.cos(t * 2.1) * .08); capa = mv; }
    // ---- golpes
    if (p >= 0) {
      const u = ez(p / .4), h = ez((p - .38) * 5), e = ez((p - .68) / .32), sw = p < .4 ? u : 1 - ez((p - .45) / .55); fast = 1; const leg = k => { add('coxaL', -.42 * k); add('canelaL', .42 * k); add('coxaR', .38 * k); add('canelaR', .12 * k); hop -= .07 * k; };
      switch (o.anim) {
        case 'swing': { const y = L(-.62 * u, .72, h) * (1 - e); add('anca', 0, y * .35); set('espinha', .1 + .12 * h * (1 - e) + lean * .5, y * .5); set('peito', .08 + .12 * h * (1 - e) + lean * .5, y * .8, L(.12 * u, -.12, h) * (1 - e)); set('bracoR', L(L(-.4, -2.1, u), -.75, h) * (1 - e * .6), L(-.5 * u, .55, h), L(-.75 * u, -.1, h)); set('anteR', L(L(-.7, -1.5, u), -.12, h) - e * .5); wr = L(L(.1, -2.0, u), .42, h) * (1 - e); wry = L(-.5 * u, .5, h) * (1 - e); if (W) set('bracoL', -.55, .3, .4); else if (!D.fly && !F) { set('bracoL', L(-.5 * u, .35, h), 0, .4); set('anteL', -.7); } leg(h * (1 - e) * .8); break; }
        case 'slam': { const x = L(-.42 * u, .55, h) * (1 - e); set('espinha', x * .6 + lean * .5); set('peito', x * .7 + lean * .5); set('cabeca', -x * .5 - lean * .7); for (const [q, z] of [['R', -1], ['L', 1]]) { set('braco' + q, L(-2.85 * u, -.95, h) * (1 - e * .7) - lean * (1 - h), 0, z * L(.3 * u, -.1, h)); set('ante' + q, L(-.75 * u, -.22, h) - e * .4); } wr = L(-2.6 * u, .72, h) * (1 - e); wl = wr; add('coxaL', L(-.1, -.55, h) * u * (1 - e)); add('canelaL', .5 * h * (1 - e)); add('coxaR', .3 * h * (1 - e)); hop += (u * .05 - h * .16) * (1 - e); break; }
        case 'leap': set('bracoR', -2.7, 0, -.35); set('bracoL', -2.3, 0, .5); set('anteR', -.7); set('anteL', -.8); wr = L(-2.5, .4, ez((p - .7) * 4)); hop += Math.sin(p * Math.PI) * 3; set('espinha', .25); set('peito', .2); set('coxaL', -1.25); set('canelaL', 1.45); set('coxaR', -.35); set('canelaR', 1.25); capa = 1.2; break;
        case 'cast': add('anca', 0, .1 * sw); set('espinha', -.08 * u + .2 * h * (1 - e) + lean * .5, -.12 * sw); set('peito', -.1 * u + .22 * h * (1 - e) + lean * .5, -.2 * sw); set('bracoR', L(-.42, -1.9, sw), -.1, -.42 * sw - .1); set('anteR', L(-.7, -.42, sw)); set('bracoL', L(-.3, -1.55, sw), .2 * sw, .22); set('anteL', L(-1, L(-1.2, -.1, h), sw)); wr = L(0, .22, sw); wl = 0; leg(h * (1 - e) * .5); break;
        case 'shoot': { const k = p < .4 ? ez(p / .4) : 1 - h, y = -.95; set('anca', 0, -.35); set('espinha', .03, y * .35); set('peito', .02, y * .4); set('cabeca', 0, .85); set('bracoL', -1.5, .95, .05); set('anteL', -.06); set('bracoR', -1.45, .75 - k * .75, 0); set('anteR', -1.35 - k * .85); wl = 0; wr = 0; set('coxaL', -.35, 0, .1); set('canelaL', .25); set('coxaR', .3, 0, -.1); set('canelaR', .2); hop -= .05; break; }
        case 'shout': set('espinha', -.14 * sw + lean * .5); set('peito', -.2 * sw + lean * .5); set('cabeca', -.35 * sw - lean * .5); set('bracoR', -.55 * sw - lean, 0, -1.15 * sw - .1); set('bracoL', -.55 * sw - lean, 0, 1.15 * sw + .1); set('anteR', -.95 * sw); set('anteL', -.95 * sw); wr = -.9 * sw; leg(.35 * sw); break;
        case 'dash': set('anca', .3); set('espinha', .28); set('peito', .22); set('cabeca', -.55); set('bracoR', .55, 0, -.4); set('bracoL', W ? -1 : .6, 0, .35); set('anteR', -.5); set('anteL', W ? -1.1 : -.4); set('coxaL', -.95); set('canelaL', 1.0); set('coxaR', .75); set('canelaR', .5); hop -= .16; capa = 1.5; wr = .9; break;
        case 'spin': set('bracoR', -.25, 0, -1.3); set('bracoL', -.25, 0, 1.2); set('anteR', -.1); set('anteL', -.3); wr = 0; wry = -1.45; set('coxaL', -.25, 0, .3); set('canelaL', .45); set('coxaR', -.1, 0, -.3); set('canelaR', .45); hop -= .1; set('espinha', .1); capa = .9; break;
        case 'roll': roll = p * Math.PI * 2; set('espinha', .65); set('peito', .45); set('cabeca', .55); for (const [q, z] of [['L', 1], ['R', -1]]) { set('coxa' + q, -1.95); set('canela' + q, 2.05); set('braco' + q, -1.1, 0, .15 * z); set('ante' + q, -1.5); } hop = -.5 + Math.sin(p * Math.PI) * .18; wr = 1; wl = .2; capa = -.05; break;
      }
    }
    if (D.pose) { for (const n in T) set(n, 0, 0, 0); hop = D.pose(set, { t, k: mv, f, p, anim: o.anim, u: p < 0 ? 0 : ez(p / .4), h: p < 0 ? 0 : ez((p - .38) * 5), e: p < 0 ? 0 : ez((p - .68) / .32) }) || 0; wr = wl = 0; }
    // ---- as armas têm uma inclinação pretendida no mundo; o pulso compensa o resto do braço
    const sum = q => T.anca[0] + T.espinha[0] + T.peito[0] + T['braco' + q][0] + T['ante' + q][0]; set('armaR', wr - sum('R'), wry, 0); set('armaL', wl - sum('L'), 0, 0); if (F || D.staff) T.armaR[2] = -T.bracoR[2] * .9; if (A) T.armaL[2] = -T.bracoL[2] * .8;
    // ---- capa e cabelo ficam para trás: do andar e das voltas
    const ry = g.root.rotation.y; let w = g.yaw === null || dt > .5 ? 0 : ((ry - g.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; g.yaw = ry; w = Math.max(-1, Math.min(1, w / Math.max(dt, .008) * .09)); const cd = Math.min(1, dt * 7); g.cape[0] += (capa - g.cape[0]) * cd; g.cape[1] += (w - g.cape[1]) * cd; const cp = g.cape[0], cw = g.cape[1], fl = Math.sin(t * 7.5) * .07 * Math.max(0, cp) + br * .012, tr = -(T.anca[0] + T.espinha[0] + T.peito[0]) * .8;
    set('capa0', tr + .06 + cp * .5 + fl, 0, cw * .5 + s * (G.hd ? .1 : .03) * mv); set('capa1', .02 + cp * .2 + Math.sin(t * 7.5 - 1) * .1 * cp, 0, cw * .35 + (G.hd ? Math.sin(f - .9) * .12 * mv : 0)); set('capa2', cp * .12 + Math.sin(t * 7.5 - 2) * .14 * cp, 0, cw * .3 + (G.hd ? Math.sin(f - 1.8) * .14 * mv : 0)); set('cauda', .1 + cp * .75 + Math.abs(c) * .15 * mv, 0, cw * .6 + s * .12 * mv); if (D.tail) D.tail(set, t, mv);
    // ---- aproxima cada osso do alvo
    const k = dt > .5 ? 1 : 1 - Math.exp(-dt * 15), kf = dt > .5 ? 1 : fast ? 1 - Math.exp(-dt * 38) : k; for (const n in T) { const r = g.b[n].rotation, q = T[n], j = n === 'capa0' || n === 'capa1' || n === 'capa2' || n === 'cauda' ? 1 : kf; if (n === 'anca') continue; r.x += (q[0] - r.x) * j; r.y += (q[1] - r.y) * j; r.z += (q[2] - r.z) * j; }
    const a = g.b.anca; a.rotation.x = roll || L(a.rotation.x > Math.PI ? a.rotation.x - Math.PI * 2 : a.rotation.x, T.anca[0], kf); a.rotation.y += (T.anca[1] - a.rotation.y) * kf; a.rotation.z += (T.anca[2] - a.rotation.z) * kf; g.hy = (g.hy === undefined ? hop : g.hy + (hop - g.hy) * (o.anim === 'leap' || roll ? 1 : kf)); a.position.y = g.hipY + g.hy;
    if (o.anim === 'spin' && p >= 0) g.root.rotation.y = t * 22;
  };
})();
