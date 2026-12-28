// Gera o chão que se pisa: salas, corredores, colisão, caminhos e as malhas de tudo isso.
(() => {
  const C = G.CELL = 2, N = G.GRID = 76;
  const canvasTex = (size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const textures = () => { if (G.glowTex) return; G.glowTex = canvasTex(64, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); }); };
  G.worldTextures = textures;

  // ------------------------------------------------------------ plano (sem gráficos)
  G.generateMap = (hub, o = {}) => { // o.salas e o.borda: mapas mais pequenos para a história
    const quer = o.salas || 13, B = o.borda || 3, cells = new Uint8Array(N * N), rooms = [], at = (x, y) => cells[y * N + x];
    const carve = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x > 1 && y > 1 && x < N - 2 && y < N - 2) cells[y * N + x] = 1; };
    if (hub) { rooms.push({ x: 30, y: 31, w: 15, h: 12 }); carve(30, 31, 15, 12); carve(35, 28, 5, 3); }
    else {
      let tries = 0;
      while (rooms.length < quer && tries++ < 900) {
        const w = G.randi(8, 14), h = G.randi(8, 13), x = G.randi(B, N - w - B - 1), y = G.randi(B, N - h - B - 1);
        if (rooms.some(r => x < r.x + r.w + 3 && r.x < x + w + 3 && y < r.y + r.h + 3 && r.y < y + h + 3)) continue;
        rooms.push({ x, y, w, h });
      }
      if (o.salas && rooms.length < o.salas) return G.generateMap(false, o); // não couberam: tenta outra vez
      for (const r of rooms) { // cantos partidos, para as salas não serem todas caixas; os corredores abrem-se depois
        carve(r.x, r.y, r.w, r.h); if (Math.random() < .35) continue; const k = G.randi(1, 2);
        for (const [cx, cy, sx, sy] of [[r.x, r.y, 1, 1], [r.x + r.w - 1, r.y, -1, 1], [r.x, r.y + r.h - 1, 1, -1], [r.x + r.w - 1, r.y + r.h - 1, -1, -1]]) for (let i = 0; i < k; i++) for (let j = 0; j < k - i; j++) cells[(cy + j * sy) * N + cx + i * sx] = 0;
      }
      const mid = r => [r.x + (r.w >> 1), r.y + (r.h >> 1)], dist = (a, b) => { const p = mid(a), q = mid(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); };
      const hall = (a, b) => { let [x, y] = mid(a); const [tx, ty] = mid(b), first = Math.random() < .5; const goX = () => { while (x !== tx) { carve(x - 1, y - 1, 3, 3); x += Math.sign(tx - x); } }, goY = () => { while (y !== ty) { carve(x - 1, y - 1, 3, 3); y += Math.sign(ty - y); } }; if (first) { goX(); goY(); } else { goY(); goX(); } carve(x - 1, y - 1, 3, 3); };
      const inTree = [rooms[0]], rest = rooms.slice(1);
      while (rest.length) { let best = null; for (const a of inTree) for (const b of rest) { const d = dist(a, b); if (!best || d < best.d) best = { a, b, d }; } hall(best.a, best.b); inTree.push(best.b); rest.splice(rest.indexOf(best.b), 1); }
      for (let i = 0; i < (o.salas ? 1 : 3); i++) hall(G.pick(rooms), G.pick(rooms));
    }
    // pilares: só no interior das salas, e nunca a tapar o centro
    const pillars = [];
    if (!hub) for (const r of rooms) if (r.w >= 10 && r.h >= 9 && Math.random() < .7) for (const [px, py] of [[r.x + 2, r.y + 2], [r.x + r.w - 3, r.y + 2], [r.x + 2, r.y + r.h - 3], [r.x + r.w - 3, r.y + r.h - 3]]) { cells[py * N + px] = 0; pillars.push([px, py]); }
    const m = { cells, rooms, pillars, at, N };
    // entrada e sala mais distante
    if (!hub) {
      let start = rooms.reduce((a, b) => a.x + a.y < b.x + b.y ? a : b);
      if (Math.random() < .5) start = rooms.reduce((a, b) => a.x - a.y > b.x - b.y ? a : b);
      m.start = start; const f = G.flow(m, start.x + (start.w >> 1), start.y + (start.h >> 1), 1e9);
      for (const r of rooms) r.depth = f[(r.y + (r.h >> 1)) * N + r.x + (r.w >> 1)];
      m.reach = f; m.end = rooms.reduce((a, b) => a.depth > b.depth ? a : b);
    } else m.start = rooms[0];
    m.center = r => [(r.x + r.w / 2) * C, (r.y + r.h / 2) * C];
    return m;
  };
  // distâncias em largura desde uma célula; serve aos monstros e ao clique para andar
  const qx = new Int32Array(N * N);
  G.flow = (m, sx, sy, max, out) => {
    const f = out || new Int32Array(N * N); f.fill(-1);
    if (sx < 0 || sy < 0 || sx >= N || sy >= N || !m.cells[sy * N + sx]) return f;
    let a = 0, b = 0; qx[b++] = sy * N + sx; f[sy * N + sx] = 0;
    while (a < b) { const c = qx[a++], d = f[c]; if (d >= max) continue; for (const o of [1, -1, N, -N]) { const n = c + o; if (m.cells[n] && f[n] < 0) { f[n] = d + 1; qx[b++] = n; } } }
    return f;
  };
  G.isFloor = (m, x, z) => { const cx = Math.floor(x / C), cy = Math.floor(z / C); return cx >= 0 && cy >= 0 && cx < N && cy < N && m.cells[cy * N + cx] === 1; };
  // linha de vista exata: percorre todas as casas que a linha toca, senão escapam as lascas de canto onde os tiros batem
  G.sight = (m, x0, z0, x1, z1) => {
    let cx = Math.floor(x0 / C), cy = Math.floor(z0 / C); const ex = Math.floor(x1 / C), ey = Math.floor(z1 / C), dx = x1 - x0, dz = z1 - z0, sx = Math.sign(dx), sz = Math.sign(dz), ax = dx ? C / Math.abs(dx) : 1e9, az = dz ? C / Math.abs(dz) : 1e9; let tx = dx ? ((dx > 0 ? cx + 1 : cx) * C - x0) / dx : 1e9, tz = dz ? ((dz > 0 ? cy + 1 : cy) * C - z0) / dz : 1e9;
    for (let n = Math.abs(ex - cx) + Math.abs(ey - cy); n > 0; n--) { if (tx < tz) { cx += sx; tx += ax; } else { cy += sz; tz += az; } if (cx < 0 || cy < 0 || cx >= N || cy >= N || m.cells[cy * N + cx] !== 1) return cx === ex && cy === ey; } return true;
  };
  // círculo contra a grelha, um eixo de cada vez: dá o deslizar nas paredes
  G.moveCircle = (m, e, dx, dz) => {
    const ok = (x, z) => { const r = Math.min(e.r, .8); return G.isFloor(m, x - r, z - r) && G.isFloor(m, x + r, z - r) && G.isFloor(m, x - r, z + r) && G.isFloor(m, x + r, z + r); };
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .5)); let moved = false;
    for (let i = 0; i < n; i++) { if (ok(e.x + dx / n, e.z)) { e.x += dx / n; moved = true; } if (ok(e.x, e.z + dz / n)) { e.z += dz / n; moved = true; } }
    if (!ok(e.x, e.z)) { const f = G.nearestFloor(m, e.x, e.z); if (f) { e.x += (f[0] - e.x) * .3; e.z += (f[1] - e.z) * .3; } }
    return moved;
  };
  G.nearestFloor = (m, x, z, depth = 12) => {
    const cx = Math.floor(x / C), cy = Math.floor(z / C); let best = null, bd = 1e9;
    for (let r = 0; r <= depth; r++) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const X = cx + i, Y = cy + j; if (X < 0 || Y < 0 || X >= N || Y >= N || !m.cells[Y * N + X]) continue; const wx = (X + .5) * C, wz = (Y + .5) * C, d = Math.hypot(wx - x, wz - z); if (d < bd) { bd = d; best = [wx, wz]; } } if (best && r > 0) return best; }
    return best;
  };
  // linha de vista com a largura de um corpo: só assim se pode andar a direito sem prender num canto
  G.wide = (m, a, b, c, d, r = .62) => { const L = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / L * r * 1.3, nz = (c - a) / L * r * 1.3; return G.sight(m, a, b, c, d) && G.sight(m, a + nx, b + nz, c + nx, d + nz) && G.sight(m, a - nx, b - nz, c - nx, d - nz); };
  // caminho por células entre dois pontos, com os cantos cortados quando há linha de vista
  G.findPath = (m, x0, z0, x1, z1) => {
    if (!G.isFloor(m, x1, z1)) { const f = G.nearestFloor(m, x1, z1, 5); if (!f) return []; [x1, z1] = f; }
    const f = G.flow(m, Math.floor(x1 / C), Math.floor(z1 / C), 200); let c = Math.floor(z0 / C) * N + Math.floor(x0 / C); if (f[c] < 0) return [[x1, z1]];
    const pts = []; while (f[c] > 0) { for (const o of [1, -1, N, -N]) if (f[c + o] === f[c] - 1) { c += o; break; } pts.push([(c % N + .5) * C, (Math.floor(c / N) + .5) * C]); }
    pts.push([x1, z1]); const out = []; let ax = x0, az = z0, i = 0;
    const wide = (a, b, c, d) => G.wide(m, a, b, c, d);
    while (i < pts.length) { let j = i; while (j + 1 < pts.length && wide(ax, az, pts[j + 1][0], pts[j + 1][1])) j++; out.push(pts[j]); [ax, az] = pts[j]; i = j + 1; }
    return out;
  };

  // ------------------------------------------------------------ malhas
  // o que cada tema põe onde: pilares, paredes, cantos, encostado às paredes, espalhado e desenhado no chão ([nome, peso, cor])
  const DEC = {
    cripta: { pil: [['coluna', 6], ['estatua', 2], ['sarcofago', 1.5]], par: [['nicho', 3], ['estandarte', 2, 0x5c1216], ['correntes', 2]], canto: ['caveiras', 'barris', 'braseiro', 'lapide'], enc: ['ossada', 'velas', 'entulho', 'estante', 'lapide', 'caveiras', 'livros'], solto: ['seixos', 'ossada'], chao: [['rachas', .6, 1.6], ['sangue', .5, 1.2], ['sangue2', .4, 1.4], ['terra', .8, 1.7], ['grelha', .3, .9]], centro: ['mandala', 0xffffff, 3.6], tocha: 'arandela' },
    forja: { pil: [['fornalha', 4], ['coluna', 4]], par: [['grade', 3], ['tubos', 3], ['correntes', 2], ['estandarte', 1, 0x6e2410]], canto: ['braseiro', 'carvao', 'barris', 'bigorna'], enc: ['carvao', 'engrenagem', 'lingotes', 'entulho', 'bigorna'], solto: ['seixos'], chao: [['fuligem', 1.2, 2], ['rachas', .5, 1.6], ['grelha', .7, .9]], centro: ['mandala', 0xffffff, 3.4], tocha: 'arandela' },
    gelo: { pil: [['coluna', 4], ['monolito', 4], ['estatua', 2]], par: [['vitral', 4], ['estandarte', 2, 0x1c3866]], canto: ['congelado', 'cristais', 'neve'], enc: ['cristais', 'neve', 'neve', 'entulho'], solto: ['seixos'], chao: [['neve', 1, 1.9]], centro: ['estrela', 0x9adcff, 3.6, 1], tocha: 'gema', cap: ['sincelos', .6] },
    bosque: { pil: [['arvore', 6], ['colunaPartida', 3]], par: [['raizes', 5], ['nicho', 1]], canto: ['cogumelos', 'cepo', 'feto'], enc: ['cogumelos', 'feto', 'feto', 'erva', 'lapide', 'entulho'], solto: ['erva', 'erva', 'seixos'], chao: [['folhas', 1.4, 1.5], ['terra', 1, 2], ['poca', .3, 1.2]], centro: null, tocha: 'lampiao', cap: ['musgo', .65] },
    hub: { pil: [['coluna', 1]], par: [['estandarte', 3, 0x5c1216], ['estandarte', 2, 0x1c2c50], ['nicho', 1]], canto: ['barris', 'braseiro'], enc: ['livros', 'estante', 'barris', 'velas', 'saco'], solto: ['seixos'], chao: [['terra', 1, 1.8], ['rachas', .4, 1.4]], centro: null, tocha: 'arandela' }
  };
  const FUNDO = { estante: .3, neve: .55, entulho: .45, lapide: .4, carvao: .5, bigorna: .5, engrenagem: .45, cepo: .5 }, VIRADO = { estante: 1, lapide: 1, engrenagem: 1, bigorna: 1 }, SOMBRA = new Set(['coluna', 'colunaPartida', 'estatua', 'sarcofago', 'fornalha', 'monolito', 'arvore', 'barril', 'caixote', 'estante', 'braseiro', 'congelado', 'cepo', 'bigorna', 'lapide', 'cristais', 'cogumelos', 'engrenagem', 'saco']), COM_COR = new Set(['coluna', 'colunaPartida', 'estatua', 'sarcofago', 'fornalha', 'entulho', 'seixos', 'lapide', 'nicho', 'vitral', 'congelado']);
  G.sceneMats = new Set();
  const ALTO = 3.25, BAIXO = .875, BL = 19;
  G.buildWorld = (m, theme, hub) => {
    textures();
    const root = new THREE.Group(), torches = [], own = [], T = theme, cells = m.cells, D = hub ? DEC.hub : DEC[T.id], pedra = G.stoneOf(hub ? 'hub' : T.id), keep = x => { own.push(x); return x; }, reg = x => { keep(x); G.sceneMats.add(x); return x; };
    const isP = new Uint8Array(N * N); for (const [x, y] of m.pillars) isP[y * N + x] = 1;
    const f = (x, y) => x >= 0 && y >= 0 && x < N && y < N ? cells[y * N + x] || isP[y * N + x] : 0; // chão, contando o que está por baixo dos pilares
    const cor = (h, k) => new THREE.Color(h).multiplyScalar(k), pick = L => { let t = 0; for (const a of L) t += a[1]; t *= Math.random(); for (const a of L) if ((t -= a[1]) <= 0) return a; return L[0]; };
    // alturas dos muros: baixos quando estariam entre a câmara e o chão
    const alt = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (f(x, y)) continue; let near = false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (f(x + i, y + j)) near = true; if (near) alt[y * N + x] = f(x, y - 1) || f(x - 1, y - 1) || f(x + 1, y - 1) ? BAIXO : ALTO; }
    const H = (x, y) => x >= 0 && y >= 0 && x < N && y < N ? alt[y * N + x] : 0;
    // malhas aos quarteirões, só com as faces que se veem
    const cha = new Map(), mur = new Map(), bloc = (map, x, y) => { const k = (y / BL | 0) * 8 + (x / BL | 0); let b = map.get(k); if (!b) map.set(k, b = { p: [], n: [], c: [], i: [] }); return b; };
    const grid = (b, nu, nv, n, at, shade) => { const o = b.p.length / 3; for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const q = at(u, v), k = shade(u, v); b.p.push(...q); b.n.push(...n); b.c.push(k, k, k); } for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = o + v * (nu + 1) + u; b.i.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } };
    const ocl = (X, Y) => { let s = 0; for (const [a, b] of [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]]) { const x = Math.floor(X + a), y = Math.floor(Y + b); s += !f(x, y) ? 1 : isP[y * N + x] ? .7 : 0; } return 1 - s * .17; };
    const faces = [], altura = [0, .5, 1.5, ALTO];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (f(x, y)) { grid(bloc(cha, x, y), 2, 2, [0, 1, 0], (u, v) => [(x + u / 2) * C, 0, (y + v / 2) * C], (u, v) => ocl(x + u / 2, y + v / 2) * (1 + Math.sin((x + u / 2) * .7) * .09 + Math.cos((y + v / 2) * .55 + x * .2) * .1)); continue; }
      const h = H(x, y); if (!h) continue; const b = bloc(mur, x, y);
      grid(b, 1, 1, [0, 1, 0], (u, v) => [(x + u) * C, h, (y + v) * C], (u, v) => { const X = x + u, Y = y + v; return f(X - 1, Y - 1) || f(X, Y - 1) || f(X - 1, Y) || f(X, Y) ? .4 : .03; });
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const chao = f(x + dx, y + dy), hn = chao ? 0 : H(x + dx, y + dy); if (hn >= h) continue; const vz = !chao && !hn, tx = dy, ty = -dx, cx = x + .5 + dx * .5, cy = y + .5 + dy * .5, L = !!f(x + dx - tx, y + dy - ty), Rr = !!f(x + dx + tx, y + dy + ty), ys = h === BAIXO ? [0, .4, BAIXO] : altura.map(v => Math.max(v, hn));
        grid(b, 2, ys.length - 1, [dx, 0, dy], (u, v) => [(cx + tx * (u / 2 - .5)) * C, ys[ys.length - 1 - v], (cy + ty * (u / 2 - .5)) * C], (u, v) => { const Y = ys[ys.length - 1 - v]; if (vz) return .05 + .06 * Y / h; return (.5 + .5 * G.sm(0, 1.2, Y)) * (u === 0 && !L || u === 2 && !Rr ? .6 : 1); });
        if (chao) faces.push({ x, y, dx, dy, h, fx: cx * C, fz: cy * C, r: Math.atan2(dx, dy), tx, ty, reto: !f(x - tx, y - ty) && !f(x + tx, y + ty) && L && Rr }); }
    }
    const build = (map, mat, sombra) => { for (const b of map.values()) { const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); const o = new THREE.Mesh(g, mat); o.castShadow = sombra; o.receiveShadow = true; if (!sombra) o.renderOrder = .5; root.add(o); } };
    let mw; const muros = () => { const mf = reg(G.surfaceMat(T.id, 'chao', cor(T.floor, 2.5 * (T.id === 'gelo' ? .55 : 1)))); mw = reg(G.surfaceMat(T.id, 'parede', cor(T.wall, 4.6 * (T.id === 'gelo' ? .62 : 1)))); mw.shadowSide = THREE.DoubleSide; build(cha, mf, false); build(mur, mw, true); };
    // repetidos: guardam-se todas as posições e só se desenham os que estão à volta do herói
    const lotes = new Map(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S3 = new THREE.Vector3();
    const poe = (id, x, z, s = 1, r = 0, y = 0, c, muro, parede) => { const k = id + (c ?? ''); let l = lotes.get(k); if (!l) lotes.set(k, l = { id, c: c ?? (COM_COR.has(id) ? pedra : undefined), muro, parede, m: [] }); l.m.push([x, z, M4.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, r), S3.set(s, s, s)).toArray(), s, r, y]); };
    const chamas = [], man = [], luz = [], R = G.rand;
    // muros: beirados, rodapés, pilastras, tochas e o que se pendura
    const usada = new Set();
    for (const w of faces) {
      const alto = w.h === ALTO, vis = w.dy >= 0; poe('beirado' + G.randi(0, 2), w.fx, w.fz, 1, w.r, w.h, undefined, true); if (vis) poe('rodape', w.fx, w.fz, 1, w.r, 0, undefined, true);
      if (f(w.x + w.tx, w.y + w.ty)) poe('canto', w.fx + w.tx, w.fz + w.ty, 1, 0, w.h, undefined, true);
      if (!alto || !vis) continue; if (D.cap && Math.random() < D.cap[1]) poe(D.cap[0], w.fx, w.fz, 1, w.r, w.h, undefined, false, true);
      const k = w.dy ? w.x : w.y;
      if (w.dy === 1 && (w.x * 5 + w.y * 3) % 7 === 0) { torches.push({ x: w.fx, z: w.fz + .3, y: 2.1 }); poe(D.tocha, w.fx, w.fz, 1, 0, 0, undefined, false, true); usada.add(w.y * N + w.x); if (D.tocha === 'arandela') chamas.push([w.fx, 1.97, w.fz + .32, .85]); }
      else if (w.reto && k % 4 === 0) poe('pilastra', w.fx, w.fz, 1, w.r, 0, undefined, true);
      else if (w.reto && Math.random() < (w.dy ? .42 : .2)) { const [id, , c] = pick(D.par); poe(id, w.fx, w.fz, 1, w.r, 0, c, false, true); usada.add(w.y * N + w.x); }
    }
    // pilares: cada sala tem o seu conjunto
    let tipo; m.pillars.forEach(([x, y], i) => { if (i % 4 === 0) tipo = pick(D.pil)[0]; const id = tipo === 'coluna' && T.id !== 'forja' && Math.random() < .25 ? 'colunaPartida' : tipo, X = (x + .5) * C, Z = (y + .5) * C, livre = id === 'monolito' || id === 'arvore' || id === 'colunaPartida'; poe(id, X, Z, id === 'sarcofago' ? .84 : livre ? R(.9, 1.05) : 1, livre ? R(0, 6.28) : id === 'coluna' ? G.randi(0, 3) * Math.PI / 2 : 0); if (id === 'fornalha') { luz.push([X, .95, Z + 1.05, 2.6]); man.push(['fuligem', X, Z + 1.4, 1.7]); } });
    // cantos, encostos e chão
    const [hx, hz] = m.center(m.start), tapado = (x, z) => hub && [[-8, -6.6, 2.6], [8, -6, 3.4], [0, -9, 4.4], [8.5, 4.6, 2], [-8.6, 4.4, 2]].some(([a, b, r]) => Math.hypot(x - hx - a, z - hz - b) < r);
    const barris = (x, z, sx, sz) => { poe('barril', x, z, R(.95, 1.1), R(0, 6)); if (Math.random() < .7) poe('caixote', x + sx * .85, z + sz * .1, R(.85, 1), R(-.2, .2)); if (Math.random() < .5) poe('saco', x + sx * .1, z + sz * .72, 1, R(0, 6)); };
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (cells[y * N + x]) {
      const no = !f(x, y - 1), oe = !f(x - 1, y), es = !f(x + 1, y), X = x * C, Z = y * C, c = Math.random();
      if (tapado(X + 1, Z + 1)) continue;
      if (no && (oe || es)) { if (c < .62) { const id = G.pick(D.canto), sx = oe ? 1 : -1, px = X + (oe ? .55 : C - .55), pz = Z + .55; if (id === 'barris') barris(px, pz, sx, 1); else poe(id, px, pz, R(.9, 1.1), VIRADO[id] ? R(-.2, .2) : R(0, 6.28)); if (id === 'braseiro') { chamas.push([px, 1.0, pz, 1.1]); torches.push({ x: px, z: pz + .3, y: 1.6, b: 1 }); } } continue; }
      if (no || oe || es) { if (c < (hub ? .26 : .2)) { const id = G.pick(D.enc), d = FUNDO[id] || .36, k = R(.4, 1.6), r = no ? 0 : oe ? Math.PI / 2 : -Math.PI / 2, px = no ? X + (id === 'estante' ? 1 : k) : oe ? X + d : X + C - d, pz = no ? Z + d : Z + (id === 'estante' ? 1 : k); if (no && usada.has((y - 1) * N + x) && id === 'estante') continue; if (id === 'barris') barris(px, pz, no ? 1 : 0, no ? 0 : 1); else poe(id, px, pz, id === 'estante' ? 1 : R(.8, 1.15), VIRADO[id] ? r + (id === 'estante' ? 0 : R(-.3, .3)) : R(0, 6.28)); } }
      else if (c < (T.id === 'bosque' ? .16 : .035)) poe(G.pick(D.solto), X + R(0, C), Z + R(0, C), R(.7, 1.2), R(0, 6.28));
      if (Math.random() < .1) { const [id, , s] = pick(D.chao); if (id !== 'grelha' || !(no || oe || es)) man.push([id, id === 'grelha' ? X + 1 : X + R(0, C), id === 'grelha' ? Z + 1 : Z + R(0, C), s * (id === 'grelha' ? 1 : R(.7, 1.2)), id === 'grelha' ? 0 : R(0, 6.28)]); }
    }
    if (hub) { man.push(['fuligem', hx, hz + .4, 2.6], ['tapete', hx + 8, hz - 3.4, 1.9, 0], ['tapete', hx - 8, hz - 4.4, 1.6, 0], ['mandala', hx, hz + .4, 4.4]); luz.push([hx, .1, hz - 9, 0]); }
    else if (D.centro) for (const r of m.rooms) if (Math.random() < .5) { const [x, z] = m.center(r); (D.centro[3] ? luz : man).push(D.centro[3] ? ['estrela', x, z, D.centro[2], 0, D.centro[1]] : [D.centro[0], x, z, D.centro[2], R(0, 6), D.centro[1]]); }
    const des = luz.filter(l => l[0] === 'estrela'); if (G.hd) return G.hd.mundo({ m, T, hub, cha, mur, lotes, chamas, man, luz, des, torches }); muros(); if (hub) des.push(['runas', hx, hz - 6.9, 1.7, 0, 0xc4501a]); if (man.length) root.add(G.decals(man)); if (des.length) { const d = G.decals(des.map(l => [...l.slice(0, 5), l[5] === 0x9adcff ? 0x2a5a78 : l[5]]), true); root.add(d); }
    // malhas dos lotes
    const mp = reg(G.bodyMat({ prop: true, rim: .25 })), lote = [];
    for (const l of lotes.values()) { const im = keep(new THREE.InstancedMesh(G.propGeo(l.id, l.c, l.muro), l.muro ? mw : mp, l.m.length)); im.castShadow = l.muro ? /beirado|pilastra/.test(l.id) : SOMBRA.has(l.id); im.receiveShadow = true; im.frustumCulled = false; l.m.forEach((a, i) => im.instanceMatrix.array.set(a[2], i * 16)); root.add(im); lote.push([im, l.m]); }
    const perto = (x, z, k = 1) => { const a = 27 * k, n = 34 * k, s = 13 * k; for (const [im, L] of lote) { let c = 0; const A = im.instanceMatrix.array; for (const q of L) { const dz = q[1] - z; if (Math.abs(q[0] - x) < a && dz > -n && dz < s) A.set(q[2], 16 * c++); } im.count = c; im.visible = c > 0; im.instanceMatrix.needsUpdate = true; } };
    // lume e halos
    if (chamas.length) { const fl = G.flames(chamas, T.light); keep(fl.geometry); keep(fl.material); keep(fl); root.add(fl); }
    const fm = keep(new THREE.SpriteMaterial({ map: G.glowTex, color: T.light, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: D.tocha === 'arandela' ? .34 : .5 }));
    for (const t of torches) { const s = new THREE.Sprite(fm); s.position.set(t.x, t.b ? 1.5 : 2.25, t.z + .1); s.scale.set(3.4, 3.4, 1); root.add(s); t.s = s; }
    for (const l of luz) if (l.length === 4 && l[3]) { const s = new THREE.Sprite(fm); s.position.set(l[0], l[1], l[2]); s.scale.set(l[3], l[3], 1); root.add(s); }
    return { root, torches, theme: T, perto, dispose: () => { root.traverse(o => { if (o.isMesh && o.material && o.material.map === G.decalTex()) { o.geometry.dispose(); o.material.dispose(); } }); own.forEach(o => { G.sceneMats.delete(o); o.dispose(); }); } };
  };
})();
