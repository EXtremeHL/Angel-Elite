// Gera o chão que se pisa: salas, corredores, colisão, caminhos e as malhas de tudo isso.
(() => {
  const C = G.CELL = 2, N = G.GRID = 76;
  const canvasTex = (size, draw, repeat = true) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const noise = (x, s, n, a) => { for (let i = 0; i < n; i++) { const v = Math.random() * 255 | 0; x.fillStyle = `rgba(${v},${v},${v},${a})`; x.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3); } };
  let floorTex, wallTex;
  const textures = () => {
    if (floorTex) return;
    floorTex = canvasTex(512, (x, s) => { // lajes irregulares com juntas escuras e rachas
      x.fillStyle = '#4a4745'; x.fillRect(0, 0, s, s);
      const rows = 4, h = s / rows;
      // as larguras de cada fila somam 512 e a laje da borda repete-se do outro lado: assim não se vê a costura
      [[0, 128, 160, 96, 128], [70, 96, 128, 160, 128], [24, 160, 96, 128, 128], [96, 128, 128, 96, 160]].forEach(([px, ...ws], r) => ws.forEach((w, c) => { const v = 158 + (r * 53 + c * 37) % 44; for (const o of [px, px - s]) { x.fillStyle = `rgb(${v},${v - 3},${v - 8})`; x.fillRect(o + 3, r * h + 3, w - 6, h - 6); x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(o + 3, r * h + 3, w - 6, 3); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(o + 3, r * h + h - 7, w - 6, 4); } px += w; }));
      noise(x, s, 5000, .07); x.strokeStyle = 'rgba(20,15,12,.6)'; x.lineWidth = 1.6;
      for (let i = 0; i < 16; i++) { const p = [[G.rand(0, s), G.rand(0, s)]]; for (let k = 0; k < 5; k++) p.push([p[k][0] + G.rand(-26, 26), p[k][1] + G.rand(-26, 26)]); for (const ox of [0, s, -s]) for (const oy of [0, s, -s]) { x.beginPath(); for (const [a, b] of p) x.lineTo(a + ox, b + oy); x.stroke(); } }
    });
    wallTex = canvasTex(256, (x, s) => { x.fillStyle = '#3c3836'; x.fillRect(0, 0, s, s); for (let r = 0; r < 5; r++) for (let k = -1; k < 3; k++) { const v = 135 + (r * 31 + k * 47 & 63), bx = k * 100 + (r % 2) * 50; x.fillStyle = `rgb(${v},${v - 4},${v - 8})`; x.fillRect(bx + 3, r * 51 + 3, 94, 46); x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(bx + 3, r * 51 + 42, 94, 7); } noise(x, s, 2500, .08); });
    G.glowTex = canvasTex(64, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); }, false);
  };
  G.worldTextures = textures;

  // ------------------------------------------------------------ plano (sem gráficos)
  G.generateMap = hub => {
    const cells = new Uint8Array(N * N), rooms = [], at = (x, y) => cells[y * N + x];
    const carve = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x > 1 && y > 1 && x < N - 2 && y < N - 2) cells[y * N + x] = 1; };
    if (hub) { rooms.push({ x: 30, y: 31, w: 15, h: 12 }); carve(30, 31, 15, 12); carve(35, 28, 5, 3); }
    else {
      let tries = 0;
      while (rooms.length < 13 && tries++ < 900) {
        const w = G.randi(8, 14), h = G.randi(8, 13), x = G.randi(3, N - w - 4), y = G.randi(3, N - h - 4);
        if (rooms.some(r => x < r.x + r.w + 3 && r.x < x + w + 3 && y < r.y + r.h + 3 && r.y < y + h + 3)) continue;
        rooms.push({ x, y, w, h });
      }
      for (const r of rooms) { // cantos partidos, para as salas não serem todas caixas; os corredores abrem-se depois
        carve(r.x, r.y, r.w, r.h); if (Math.random() < .35) continue; const k = G.randi(1, 2);
        for (const [cx, cy, sx, sy] of [[r.x, r.y, 1, 1], [r.x + r.w - 1, r.y, -1, 1], [r.x, r.y + r.h - 1, 1, -1], [r.x + r.w - 1, r.y + r.h - 1, -1, -1]]) for (let i = 0; i < k; i++) for (let j = 0; j < k - i; j++) cells[(cy + j * sy) * N + cx + i * sx] = 0;
      }
      const mid = r => [r.x + (r.w >> 1), r.y + (r.h >> 1)], dist = (a, b) => { const p = mid(a), q = mid(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); };
      const hall = (a, b) => { let [x, y] = mid(a); const [tx, ty] = mid(b), first = Math.random() < .5; const goX = () => { while (x !== tx) { carve(x - 1, y - 1, 3, 3); x += Math.sign(tx - x); } }, goY = () => { while (y !== ty) { carve(x - 1, y - 1, 3, 3); y += Math.sign(ty - y); } }; if (first) { goX(); goY(); } else { goY(); goX(); } carve(x - 1, y - 1, 3, 3); };
      const inTree = [rooms[0]], rest = rooms.slice(1);
      while (rest.length) { let best = null; for (const a of inTree) for (const b of rest) { const d = dist(a, b); if (!best || d < best.d) best = { a, b, d }; } hall(best.a, best.b); inTree.push(best.b); rest.splice(rest.indexOf(best.b), 1); }
      for (let i = 0; i < 3; i++) hall(G.pick(rooms), G.pick(rooms));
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
  G.sight = (m, x0, z0, x1, z1) => { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .3); for (let i = 1; i < n; i++) if (!G.isFloor(m, G.lerp(x0, x1, i / n), G.lerp(z0, z1, i / n))) return false; return true; };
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

  // chama com três halos; quem a cria chama flick(t) para a fazer tremer
  G.flame = (root, x, z, s = 1) => { const L = [[0xff4a12, 2.6, 3], [0xff9a3a, 1.5, 2.1], [0xfff0c0, .7, 1.1]].map(([c, w, h], i) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .8 })); q.position.set(x, (.9 - i * .1) * s, z); root.add(q); return [q, w * s, h * s]; }); return t => L.forEach(([q, w, h], i) => { const k = 1 + Math.sin(t * (11 + i * 4) + i) * .09 + Math.sin(t * 23 + i) * .05; q.scale.set(w * (2 - k), h * k, 1); }); };
  // ------------------------------------------------------------ malhas
  G.buildWorld = (m, theme, hub) => {
    textures();
    const root = new THREE.Group(), torches = [], own = [], T = theme, cells = m.cells;
    const mat = (K, o) => { const x = new K(o); own.push(x); return x; };
    // chão numa só malha, com a cor a variar para não parecer papel de parede
    const pos = [], uv = [], col = [], base = new THREE.Color(T.floor), k = new THREE.Color();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (cells[y * N + x] || m.pillars.some(p => p[0] === x && p[1] === y)) {
      const X = x * C, Z = y * C; pos.push(X, 0, Z, X, 0, Z + C, X + C, 0, Z, X + C, 0, Z, X, 0, Z + C, X + C, 0, Z + C);
      for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { uv.push((x + a) / 3.4, (y + b) / 3.4); const v = 1.05 + Math.sin((x + a) * .7) * .12 + Math.cos((y + b) * .55 + x * .2) * .14; k.copy(base).multiplyScalar(v); col.push(k.r, k.g, k.b); }
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); fg.computeVertexNormals(); own.push(fg);
    const floor = new THREE.Mesh(fg, mat(THREE.MeshStandardMaterial, { map: floorTex, vertexColors: true, roughness: .78, metalness: .08 })); floor.receiveShadow = true; root.add(floor);
    // paredes: baixas quando estariam entre a câmara e o chão
    const walls = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (cells[y * N + x] || m.pillars.some(p => p[0] === x && p[1] === y)) continue;
      const f = (i, j) => x + i >= 0 && y + j >= 0 && x + i < N && y + j < N && cells[(y + j) * N + x + i];
      let near = false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (f(i, j)) near = true;
      if (!near) continue;
      const south = f(0, -1) || f(-1, -1) || f(1, -1), north = f(0, 1);
      const h = south ? .9 : 3.1 + ((x * 7 + y * 13) % 5) * .14; walls.push([x, y, h]);
      if (north && !south && (x * 5 + y * 3) % 7 === 0) torches.push({ x: (x + .5) * C, z: (y + 1) * C + .28, y: 2.1 });
    }
    const wg = new THREE.BoxGeometry(C, 1, C); own.push(wg); const wm = [mat(THREE.MeshStandardMaterial, { map: wallTex, color: T.wall, roughness: .9 }), mat(THREE.MeshStandardMaterial, { color: T.top, roughness: 1 })];
    wm[0].color.multiplyScalar(2.1);
    const wi = new THREE.InstancedMesh(wg, [wm[0], wm[0], wm[1], wm[1], wm[0], wm[0]], walls.length), M4 = new THREE.Matrix4();
    walls.forEach(([x, y, h], i) => wi.setMatrixAt(i, M4.makeScale(1, h, 1).setPosition((x + .5) * C, h / 2, (y + .5) * C))); wi.castShadow = wi.receiveShadow = true; wi.frustumCulled = false; root.add(wi);
    const vm = mat(THREE.MeshLambertMaterial, { vertexColors: true });
    const inst = (parts, list, shadow) => { if (!list.length) return; const g = G.merge(parts); own.push(g); const im = new THREE.InstancedMesh(g, vm, list.length); const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); list.forEach(([x, z, s = 1, r = 0, y = 0], i) => im.setMatrixAt(i, M4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, r), new THREE.Vector3(s, s, s)))); im.castShadow = !!shadow; im.receiveShadow = true; im.frustumCulled = false; root.add(im); };
    const stone = new THREE.Color(T.wall).multiplyScalar(1.5).getHex();
    inst([['box', [1.7, .5, 1.7], [0, .25, 0], stone], ['cyl', [.62, .7, 3, 8], [0, 1.9, 0], stone], ['box', [1.6, .4, 1.6], [0, 3.4, 0], stone]], m.pillars.map(p => [(p[0] + .5) * C, (p[1] + .5) * C]), true);
    inst([['box', [.12, .5, .12], [0, -.2, 0], 0x3a2a1c], ['cyl', [.2, .1, .26, 6], [0, .1, .04], 0x55585e]], torches.map(t => [t.x, t.z, 1, 0, t.y]));
    // adereços pequenos do tema, encostados às paredes
    const spots = []; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (cells[y * N + x] && (!cells[y * N + x - 1] || !cells[y * N + x + 1] || !cells[(y - 1) * N + x]) && Math.random() < (hub ? .16 : .13)) spots.push([(x + G.rand(.25, .75)) * C, (y + G.rand(.2, .6)) * C, G.rand(.7, 1.3), G.rand(0, 6)]);
    const PR = { osso: [['ball', [.2], [0, .16, 0], 0xcfc4a8], ['cyl', [.05, .05, .7, 5], [.3, .06, .1], 0xcfc4a8, [1.5, .4, 0]], ['cyl', [.05, .05, .6, 5], [-.2, .06, .26], 0xbdb196, [1.5, 1.6, 0]]], brasa: [['ball', [.3, 0], [0, .15, 0], 0x2a1a16], ['ball', [.2, 0], [.36, .1, .1], 0x3a1e14], ['ball', [.14, 0], [.1, .3, .1], 0xff6a20]], cristal: [['cone', [.18, 1.1, 5], [0, .5, 0], 0x9fdcff, [.1, 0, .12]], ['cone', [.13, .7, 5], [.24, .3, .06], 0x7fc0ee, [0, 0, -.5]], ['cone', [.12, .6, 5], [-.2, .26, .1], 0xbfeaff, [.2, 0, .5]]], cogumelo: [['cyl', [.07, .1, .5, 6], [0, .25, 0], 0xc8c0a0], ['half', [.34], [0, .46, 0], 0x9a4a5a], ['cyl', [.05, .07, .3, 6], [.32, .15, .1], 0xc8c0a0], ['half', [.2], [.32, .28, .1], 0xb06a4a]] };
    inst(PR[T.prop], spots);
    // chamas
    const fm = mat(THREE.SpriteMaterial, { map: G.glowTex, color: T.light, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), cm = mat(THREE.SpriteMaterial, { map: G.glowTex, color: 0xfff2c8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (const t of torches) { const s = new THREE.Sprite(fm); s.position.set(t.x, t.y + .42, t.z + .1); s.scale.set(1.5, 1.9, 1); const c = new THREE.Sprite(cm); c.position.copy(s.position); c.scale.set(.5, .8, 1); root.add(s, c); t.s = s; t.c = c; }
    return { root, torches, theme: T, dispose: () => { root.traverse(o => o.isInstancedMesh && o.dispose()); own.forEach(o => o.dispose()); } };
  };
})();
