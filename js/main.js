// Liga tudo: desenho, câmara, comandos, camada de texto, gravação e o ciclo principal.
(() => {
  const $ = s => document.querySelector(s), g = G.game, U = G.ui, fx = G.fx, O = G.opt, gl = $('#gl'), ov = $('#ov'), X = ov.getContext('2d');
  // ------------------------------------------------------------ gravação
  const KEY = 'cinza-eterna.personagens'; G.heroes = [];
  const fix = h => { // personagens antigos ou importados: completa o que faltar
    if (!h || !G.CLASSES[h.cls] || !h.equip) return null; const n = G.newHero(String(h.name || 'Sem nome').slice(0, 16), h.cls, h.hardcore), o = { ...n, ...h, name: n.name, skills: { ...n.skills, ...h.skills } };
    o.level = G.clamp(o.level | 0, 1, G.MAX_LEVEL); o.passives = (o.passives || []).filter(id => G.TREE_BY_ID[id]); o.bar = Array.from({ length: 6 }, (_, i) => G.SKILLS[o.bar[i]] && G.SKILLS[o.bar[i]].cls === h.cls ? o.bar[i] : null); return o;
  };
  try { G.heroes = (JSON.parse(localStorage.getItem(KEY) || '[]')).map(fix).filter(Boolean); } catch (e) { G.heroes = []; }
  let warned = false; const save = () => { try { localStorage.setItem(KEY, JSON.stringify(G.heroes)); } catch (e) { if (!warned) { warned = true; U.toast('Este browser não deixa gravar. Usa Copiar código do personagem nas opções.', true); } } };
  G.on('save', save); G.deleteHero = h => { G.heroes = G.heroes.filter(x => x !== h); save(); };
  G.exportHero = h => btoa(unescape(encodeURIComponent(JSON.stringify(h)))); G.importHero = c => { try { return fix(JSON.parse(decodeURIComponent(escape(atob(c.trim()))))); } catch (e) { return null; } };
  setInterval(() => { if (g.hero) save(); }, 15000);

  // ------------------------------------------------------------ cena
  let ren; try { ren = new THREE.WebGLRenderer({ canvas: gl, antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('#menu').innerHTML = '<div class="side"><h1>Cinza Eterna</h1><p class="sub">Este browser não consegue abrir gráficos 3D (WebGL). Ativa a aceleração gráfica nas definições dele, ou experimenta outro.</p></div>'; return; }
  ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; G.envMap = G.makeEnv(ren);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .5, 120); scene.fog = new THREE.Fog(0, 26, 52); scene.background = new THREE.Color(0);
  const hemi = new THREE.HemisphereLight(0x8a80a0, 0x20161a, 1), sun = new THREE.DirectionalLight(0xbfc8ff, 1.1), lamp = new THREE.PointLight(0xffc890, 90, 22, 1.5); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0008; sun.shadow.normalBias = .03; { const c = sun.shadow.camera; c.left = c.bottom = -24; c.right = c.top = 24; c.near = 1; c.far = 80; } scene.add(hemi, sun, sun.target, lamp);
  let torches = [], camp = null; G.worldTextures(); fx.init(scene); g.init(scene);
  const setTorches = () => { const n = [0, 3, 6][O.luzes]; while (torches.length > n) torches.pop().removeFromParent(); while (torches.length < n) { const l = new THREE.PointLight(0xffa050, 0, 15, 1.5); torches.push(l); scene.add(l); } };
  let W = 1, H = 1, dyn = 1; const size = () => { W = innerWidth; H = innerHeight; const d = Math.min(2, devicePixelRatio || 1); ren.setPixelRatio(d * O.res * dyn); ren.setSize(W, H, false); ov.width = W * d; ov.height = H * d; X.setTransform(d, 0, 0, d, 0, 0); cam.aspect = W / H; cam.fov = W < H ? 54 : 40; cam.updateProjectionMatrix(); fx.points.material.uniforms.k.value = H * O.res * dyn * d * .9; };
  const apply = id => { document.documentElement.style.setProperty('--ui', O.escala); fx.density = O.particulas; fx.monShadow = O.sombras === 2; sun.castShadow = O.sombras > 0; ren.toneMappingExposure = 1.15 * O.brilho; $('#map').style.opacity = O.opaco; $('#map').style.visibility = O.mapa === 0 ? '' : 'hidden'; setTorches(); if (!id || ['res', 'dinamica', 'qualidade', '*'].includes(id)) { dyn = 1; size(); } if (g.z) for (const m of g.z.mons) m.model.root.traverse(o => { if (o.isMesh && o.material === m.model.mat) o.castShadow = fx.monShadow; }); const mods = [...(g.z ? g.z.mons : []), ...(g.p ? [g.p] : [])].map(m => m.model); if (camp) mods.push(...Object.values(camp.who)); for (const m of mods) m && m.mat.detail(O.detalhe); for (const m of G.sceneMats) m.detail(O.detalhe); if (g.hero && (!id || id === 'avisos' || id === '*')) U.bar(); G.audio.levels(); };
  G.on('opt', apply); addEventListener('resize', size);
  let zoneFog = 0; const mood = z => { const T = z.theme, dark = z.mods && z.mods.dark; zoneFog = T.fog; scene.fog.color.set(T.fog); scene.background.set(T.fog); hemi.color.set(T.amb); hemi.groundColor.set(T.fog); hemi.intensity = dark ? .5 : z.kind === 'hub' ? 2.4 : 1.7; sun.intensity = dark ? .3 : z.kind === 'hub' ? 1.6 : 1.15; lamp.intensity = dark ? 34 : 95; lamp.distance = dark ? 13 : 24; lamp.color.set(z.kind === 'hub' ? 0xffb070 : T.id === 'gelo' ? 0xcfe4ff : 0xffcf9a); for (const l of torches) l.color.set(T.light); mapDirty = true; };
  G.on('zone', mood);

  // ------------------------------------------------------------ menu: três figuras à volta da fogueira
  const menuScene = () => {
    if (camp) return; const map = G.generateMap(true), th = { ...G.THEMES[0], floor: 0x5a4a40, wall: 0x4a3c36, light: 0xff8a3a }; const world = G.buildWorld(map, th, true), root = new THREE.Group(); root.add(world.root); const [cx, cz] = map.center(map.start), fire = G.propMesh('fogueira'); fire.position.set(cx, 0, cz); root.add(fire);
    const vest = rar => Object.fromEntries(['elmo', 'ombros', 'peito', 'luvas', 'calcas', 'botas', 'arma', 'mao'].map(s => [s, { rar }])), L = { guerreiro: [-3, -.4, .5, { ...vest('raro'), glow: 0xff7a1a }], feiticeira: [-.95, -2.1, .1, { ...vest('raro'), glow: 0x7fb0ff }], cacadora: [2.2, -.7, -.45, { ...vest('raro'), glow: 0x9aff6a }] }, who = {}; for (const c in L) { const m = G.heroModel(c, L[c][3]); m.root.position.set(cx + L[c][0], 0, cz + L[c][1]); m.root.rotation.y = L[c][2]; root.add(m.root); who[c] = m; }
    const flick = G.flame(root, cx, cz); scene.add(root); camp = { flick, root, world, who, cx, cz, t: 0 }; mood({ kind: 'hub', theme: th });
  };
  const dropCamp = () => { if (!camp) return; scene.remove(camp.root); camp.world.dispose(); Object.values(camp.who).forEach(G.disposeModel); camp = null; };
  const menuFrame = dt => {
    menuScene(); const c = camp; c.t += dt; G.envU.time.value = c.t; G.envU.hero.value.y = -999; c.flick(c.t); const sel = U.pick(), narrow = W < H, off = narrow ? 0 : -Math.min(.56, 400 / W) * W / H * 3.15; cam.position.set(c.cx + off + Math.sin(c.t * .15) * .4, 2.6, c.cz + (narrow ? 10 : 7.6)); cam.lookAt(c.cx + off, narrow ? -.4 : 1.25, c.cz - 1);
    for (const k in c.who) { const m = c.who[k], on = k === sel && $('.cls'); G.animate(m, { t: c.t + (k === 'feiticeira' ? 1 : 0), moving: false, act: on ? .33 + Math.sin(c.t * 2) * .03 : -1, anim: { guerreiro: 'swing', feiticeira: 'cast', cacadora: 'shoot' }[k] }, dt); }
    if (Math.random() < dt * 24) fx.burst(c.cx, .5, c.cz, G.pick([0xff7a2a, 0xffb04a, 0xff5a1a]), 1, { up: 3.4, speed: .5, g: 1.6, size: 1.3, time: .9, spread: .45 }); lamp.position.set(c.cx, 1.8, c.cz + .3); lamp.intensity = 52 + Math.sin(c.t * 11) * 5 + Math.sin(c.t * 7.3) * 4; const p = c.who[sel].root.position; torches[0] && (torches[0].position.set(p.x, 3.5, p.z + 2.2), torches[0].intensity = $('.cls') ? 22 : 0); for (let i = 1; i < torches.length; i++) torches[i].intensity = 0; aimSun(c.cx, c.cz); fx.update(dt);
  };
  const aimSun = (x, z) => { sun.position.set(x - 9, 24, z + 10); sun.target.position.set(x, 0, z); };
  G.on('play', h => { G.audio.start(); U.fade(() => { dropCamp(); fx.clear(); g.start(h); U.enterGame(); camX = g.p.x; camZ = g.p.z; }); });
  G.on('quit', () => { save(); g.stop(); U.menu(); X.clearRect(0, 0, W, H); });

  // ------------------------------------------------------------ câmara e projeção
  let camX = 0, camZ = 0, visto = null, vx = 0, vz = 0, vk = 0; const v3 = new THREE.Vector3(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), nd = new THREE.Vector2();
  const toScreen = G.toScreen = (x, y, z) => { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };
  const camera = dt => { const p = g.p, k = 1 - Math.exp(-dt * 9); camX += (p.x - camX) * k; camZ += (p.z - camZ) * k; const z = O.zoom, s = fx.shake * O.tremor * .35; cam.position.set(camX + G.rand(-s, s), 21 * z + G.rand(-s, s), camZ + 15.5 * z); cam.lookAt(camX, .6, camZ - .4); scene.fog.near = 24 * z; scene.fog.far = 50 * z; lamp.position.set(p.x, 4.2, p.z + .8); G.envU.hero.value.set(p.x, 1, p.z); G.envU.time.value = g.time; if (g.z && (g.z !== visto || Math.hypot(p.x - vx, p.z - vz) > 1.5 || vk !== z)) { visto = g.z; vx = p.x; vz = p.z; vk = z; g.z.world.perto(p.x, p.z, Math.max(1, z)); } aimSun(p.x, p.z);
    if (torches.length && g.z) { if (!(++tick % 12)) near = g.z.world.torches.map(t => [t, Math.hypot(t.x - p.x, t.z - p.z)]).sort((a, b) => a[1] - b[1]).slice(0, torches.length).map(a => a[0]); torches.forEach((l, i) => { const t = near[i]; if (g.z.fire && i === 0) { l.position.set(g.z.fire[0], 1.6, g.z.fire[1]); l.intensity = 62 + Math.sin(g.time * 12) * 6; return; } if (!t) { l.intensity = 0; return; } l.position.set(t.x, t.y + .5, t.z + .7); l.intensity = 38 + Math.sin(g.time * 11 + i * 3) * 4 + Math.sin(g.time * 17 + i) * 3; }); }
    for (const t of g.z.world.torches) if (Math.abs(t.x - p.x) < 26 && Math.abs(t.z - p.z) < 24) { const k = 1 + Math.sin(g.time * 13 + t.x) * .12; t.s.scale.setScalar(3.4 * k); } };
  let tick = 0, near = [];

  // ------------------------------------------------------------ comandos
  const M = { x: innerWidth / 2, y: innerHeight / 2, in: false }, down = new Set(), tap = new Set(), K = () => O.keys, held = a => down.has(K()[a]) || tap.has(K()[a]); let moving = false, tapMove = false, lockT = null, touchMode = matchMedia('(pointer: coarse)').matches, rects = [];
  const setTouch = on => { touchMode = on; document.body.classList.toggle('touch', on); $('#touch').hidden = !on; if (on && !$('#vit')) $('#tl').insertAdjacentHTML('beforeend', '<div id="vit"><div class="bar"><i id="v1"></i></div><div class="bar"><i id="v2"></i></div></div>'); if (g.hero) { document.documentElement.style.setProperty('--rc', g.S.C.resColor); U.bar(); } }; G.setTouch = setTouch; setTouch(touchMode); G.on('stats', () => document.documentElement.style.setProperty('--rc', g.S.C.resColor));
  const ACTS = { esquiva: () => g.dodge(), vida: () => g.flask(0), recurso: () => g.flask(1), interagir: () => g.interact() || (g.z.kind === 'hub' && 0), portal: () => portal(), mapa: () => { G.setOpt('mapa', (O.mapa + 1) % 3); } }; for (const n of ['inventario', 'habilidades', 'passivas', 'personagem', 'opcoes']) ACTS[n] = () => U.toggle(n); G.acts = ACTS;
  const portal = () => { if (!g.p || g.p.life <= 0 || g.z.kind === 'hub') return; if (g.z.mons.some(m => m.awake && m.hp > 0 && Math.hypot(m.x - g.p.x, m.z - g.p.z) < 14)) return U.toast('Há inimigos demasiado perto para abrir um portal.', true); U.fade(() => { g.toHub(); camX = g.p.x; camZ = g.p.z; }); }; G.on('portal', portal);
  const lost = () => O.pausa && !document.hasFocus() && !G.noPause, paused = () => g.p && ((O.pausaPaineis && U.anyOpen()) || U.open.opcoes || lost() || document.hidden);
  const press = (code, e) => {
    if (U.bind(code)) return true; if (code === 'Escape') { if (U.armed) { U.armed = null; U.draw('inventario'); return true; } if (!$('.pn') && g.hero && g.p.life > 0) U.toggle('opcoes', true); else U.closeAll(); return true; } if (!g.p || g.p.life <= 0) return false;
    for (const a in ACTS) if (K()[a] === code) { const panel = ['inventario', 'habilidades', 'passivas', 'personagem', 'opcoes'].includes(a); if (panel) { ACTS[a](); return true; } if (paused()) return a === 'mapa' || a === 'esquiva'; ACTS[a](); return true; } return Object.values(K()).includes(code);
  };
  const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range';
  addEventListener('keydown', e => { G.audio.start(); if (typing(e)) { if (e.code === 'Escape') e.target.blur(); return; } if (e.repeat) { if (down.has(e.code) && g.p) e.preventDefault(); return; } if (e.ctrlKey || e.metaKey) return; if (/^BUTTON$/.test(e.target.tagName) && ['Enter', 'Space'].includes(e.code) && !g.p) return; down.add(e.code); tap.add(e.code); if (press(e.code, e)) e.preventDefault(); });
  addEventListener('keyup', e => { down.delete(e.code); if (e.code.startsWith('Alt')) e.preventDefault(); }); addEventListener('blur', () => { down.clear(); moving = false; G.audio.levels(true); }); addEventListener('focus', () => G.audio.levels()); addEventListener('contextmenu', e => { if (!typing(e)) e.preventDefault(); });
  const groundAt = (x, y) => { nd.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(nd, cam); return ray.ray.intersectPlane(plane, v3) ? [v3.x, v3.z] : null; };
  const labelAt = (x, y) => { for (let i = rects.length - 1; i >= 0; i--) { const r = rects[i]; if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.ref; } };
  const monAt = (x, y) => { let b = null, bd = 46; for (const m of g.z.mons) { if (m.hp <= 0 || !m.model.root.visible) continue; const [sx, sy] = toScreen(m.x, 1.1 * m.scale, m.z), d = Math.hypot(sx - x, (sy - y) * .75) - m.r * 14; if (d < bd) { bd = d; b = m; } } return b; };
  const objAt = (x, y) => { for (const o of g.z.objs) if (o.use && !o.used) { const [sx, sy] = toScreen(o.x, 1, o.z); if (Math.hypot(sx - x, (sy - y) * .8) < 48) return o; } };
  gl.addEventListener('pointerdown', e => {
    G.audio.start(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); if (e.pointerType === 'touch') { if (!touchMode) setTouch(true); touchDown(e); return; } if (touchMode && e.pointerType === 'mouse') setTouch(false); M.x = e.clientX; M.y = e.clientY; const code = 'Mouse' + e.button; down.add(code); if (U.bind(code)) { down.delete(code); return; } tap.add(code); if (!g.p || paused() || g.p.life <= 0) return; U.hideTip(true);
    if (press(code, e) && code !== K().h1) return; if (code !== K().h1) return; const L = labelAt(M.x, M.y), o = !L && objAt(M.x, M.y), m = monAt(M.x, M.y); lockT = null;
    if (L && !held('parar')) { down.delete(code); tap.delete(code); return g.goTo(L.kind === 'item' || L.kind === 'gold' || L.it || L.n ? 'pick' : 'use', L); } if (o && !(m && Math.hypot(m.x - o.x, m.z - o.z) > 2)) { down.delete(code); tap.delete(code); return g.goTo('use', o); }
    if (g.z.kind === 'hub' || (O.mover === 0 && !m && !held('parar'))) moving = tapMove = true; else lockT = m;
  });
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; M.x = e.clientX; M.y = e.clientY; M.in = e.target === gl; }); addEventListener('pointerup', e => { if (e.pointerType === 'touch') return; down.delete('Mouse' + e.button); if (e.button === 0) { moving = false; lockT = null; } });
  addEventListener('pointerdown', e => { if (e.target !== gl && e.pointerType !== 'touch' && U.listening && !e.target.closest('.kb')) { U.bind('Mouse' + e.button); e.preventDefault(); } if (!e.target.closest('#tip,.it')) U.hideTip(true); G.audio.start(); }, true);
  gl.addEventListener('wheel', e => { e.preventDefault(); if (g.p) G.setOpt('zoom', G.clamp(O.zoom + Math.sign(e.deltaY) * .05, .7, 1.35)); }, { passive: false });
  // toque: metade esquerda é manípulo, os botões tratam do resto
  const stick = $('#stick'), nub = stick.firstChild, S0 = { id: null, dx: 0, dz: 0 }, pads = {};
  const touchDown = e => { if (!g.p) return; const L = labelAt(e.clientX, e.clientY), o = !L && objAt(e.clientX, e.clientY); if (L || o) { const r = L || o; return g.goTo(r.it || r.n ? 'pick' : 'use', r); } if (e.clientX < W * .55 && S0.id === null) { S0.id = e.pointerId; const k = O.escala; stick.style.left = e.clientX / k - 64 + 'px'; stick.style.top = e.clientY / k - 64 + 'px'; stick.style.bottom = 'auto'; S0.x = e.clientX; S0.y = e.clientY; gl.setPointerCapture(e.pointerId); } };
  gl.addEventListener('pointermove', e => { if (e.pointerId !== S0.id) return; let dx = (e.clientX - S0.x) / 48, dy = (e.clientY - S0.y) / 48; const L = Math.hypot(dx, dy); if (L > 1) { dx /= L; dy /= L; } S0.dx = L < .2 ? 0 : dx; S0.dz = L < .2 ? 0 : dy; nub.style.transform = `translate(${dx * 38}px,${dy * 38}px)`; });
  const stickUp = e => { if (e.pointerId === S0.id) { S0.id = null; S0.dx = S0.dz = 0; nub.style.transform = ''; stick.style.left = stick.style.top = stick.style.bottom = ''; } }; gl.addEventListener('pointerup', stickUp); gl.addEventListener('pointercancel', stickUp);
  const hud = $('#hud'); hud.addEventListener('pointerdown', e => { const s = e.target.closest('[data-s],[data-f],[data-d]'); if (!s || !g.p || g.p.life <= 0) return; e.preventDefault(); if (paused()) return; if (s.dataset.f) return g.flask(+s.dataset.f); if (s.dataset.d) return g.dodge(); const i = +s.dataset.s; if (!g.hero.bar[i]) return U.toggle('habilidades', true); pads[e.pointerId] = i; try { s.setPointerCapture(e.pointerId); } catch (x) { /* rato já largado */ } });
  const padUp = e => { delete pads[e.pointerId]; }; addEventListener('pointerup', padUp); addEventListener('pointercancel', padUp);
  // tap e tapMove guardam o que foi carregado e largado entre dois fotogramas, para um clique curto não se perder
  const input = () => {
    const mv = moving || tapMove;
    const n = g.in, p = g.p; n.dx = n.dz = 0; n.pad = false; n.aim = null; n.stand = held('parar'); n.held = [0, 0, 0, 0, 0, 0];
    if (O.mover === 1 || !touchMode) { const kx = (held('dir') ? 1 : 0) - (held('esq') ? 1 : 0), kz = (held('baixo') ? 1 : 0) - (held('cima') ? 1 : 0); if (O.mover === 1) { n.dx = kx; n.dz = kz; } }
    if (S0.dx || S0.dz) { n.dx = S0.dx; n.dz = S0.dz; } for (let i = 0; i < 6; i++) if (held('h' + (i + 1)) && !(i === 0 && mv)) n.held[i] = 1; for (const k in pads) n.held[pads[k]] = 1; G.pad.apply(n, performance.now()); if (!g.p || g.p !== p) return; n.auto = touchMode || (n.pad && !n.aim);
    if (n.aim) { n.aimX = p.x + n.aim[0] * 9; n.aimZ = p.z + n.aim[1] * 9; n.hover = G.pad.aimed(n); } else if (touchMode || n.pad) { n.hover = null; n.aimX = p.x + Math.sin(p.ang) * 7; n.aimZ = p.z + Math.cos(p.ang) * 7; } else { const q = groundAt(M.x, M.y); if (q) { n.aimX = q[0]; n.aimZ = q[1]; } n.hover = lockT && lockT.hp > 0 ? lockT : monAt(M.x, M.y); if (lockT && lockT.hp <= 0) { lockT = null; } }
    if (mv && !n.stand) { if (Math.hypot(n.aimX - p.x, n.aimZ - p.z) > .5 && !p.goal && (tapMove || g.time - (input.t || 0) > .09)) { input.t = g.time; g.moveTo(n.aimX, n.aimZ); } } else if (mv) n.held[0] = 1;
    tap.clear(); tapMove = false;
  };

  // ------------------------------------------------------------ camada de texto: etiquetas, barras, números
  const F = "'Alegreya Sans','Segoe UI',sans-serif"; const text = (s, x, y, c, w = 700, sz = 15) => { X.font = `${w} ${sz}px ${F}`; X.lineWidth = 3.5; X.strokeStyle = '#000c'; X.strokeText(s, x, y); X.fillStyle = c; X.fillText(s, x, y); };
  const prompt = (x, y) => { const i = O.pad.interagir; X.beginPath(); X.arc(x, y, 12, 0, 7); X.fillStyle = '#0c0a0d'; X.fill(); X.lineWidth = 2; X.strokeStyle = G.pad.color(i); X.stroke(); X.font = `800 14px ${F}`; X.fillStyle = G.pad.color(i); X.fillText(G.pad.name(i), x, y + 1); };
  const overlay = () => {
    X.clearRect(0, 0, W, H); rects = []; const z = g.z, p = g.p; X.textAlign = 'center'; X.textBaseline = 'middle'; X.lineJoin = 'round'; g.showAll = held('etiquetas') || G.pad.holding('etiquetas'); const R0 = G.pad.on && g.reach(), near = R0 && R0[1];
    if (O.barras < 2) for (const m of z.mons) { if (m.hp <= 0 || !m.model.root.visible || m.boss) continue; if (O.barras === 0 && !(m.hp < m.max || m.elite || m === g.in.hover)) continue; if (!m.awake && m.hp === m.max && m !== g.in.hover) continue; const [x, y] = toScreen(m.x, 2.7 * m.scale * (m.K.slam ? 1.15 : 1), m.z), w = m.elite ? 58 : 38, h = m.elite ? 6 : 4; X.fillStyle = '#000b'; X.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); X.fillStyle = m.elite === 'raro' ? '#e8c020' : m.elite ? '#4a7aff' : '#c8301e'; X.fillRect(x - w / 2, y, w * m.hp / m.max, h); if (m.elite === 'raro') text(m.name, x, y - 11, '#f3dc54', 700, 14); }
    for (const o of z.objs) if (o.use && o.label && !o.used && Math.hypot(o.x - p.x, o.z - p.z) < 22) { const [x, y] = toScreen(o.x, o.kind === 'portal' ? 3.6 : 2.7, o.z); text(o.label, x, y, '#ffe0b0', 700, 17); if (o === near) prompt(x, y - 26); X.font = `700 17px ${F}`; const w = X.measureText(o.label).width; rects.push({ x: x - w / 2 - 6, y: y - 14, w: w + 12, h: 28, ref: o }); }
    if (O.etiquetas === 0 || g.showAll || touchMode) { const list = z.drops.filter(d => d.t > .35 && g.shown(d) && Math.hypot(d.x - p.x, d.z - p.z) < 20 && (d.kind !== 'gold' || g.showAll)).map(d => [d, ...toScreen(d.x, .3, d.z)]).sort((a, b) => b[2] - a[2]).slice(0, 70); X.font = `700 15px ${F}`; const placed = []; for (const [d, x, y0] of list) { X.font = `700 15px ${F}`; const big = d.beam || (d.kind === 'item' && ['lendario', 'conjunto'].includes(d.it.rarity)), w = X.measureText(d.label).width + 16, h = 22; let y = y0 - 16, tries = 0; while (tries++ < 24 && placed.some(r => x - w / 2 < r.x + r.w && x + w / 2 > r.x && y - h / 2 < r.y + r.h && y + h / 2 > r.y)) y -= h + 1; const r = { x: x - w / 2, y: y - h / 2, w, h, ref: d }; placed.push(r); rects.push(r); const hot = M.x >= r.x && M.x <= r.x + w && M.y >= r.y && M.y <= r.y + h && !touchMode && !G.pad.on || d === near; if (d === near) prompt(r.x - 15, y); X.fillStyle = hot ? '#4a3a34f0' : big ? '#1c0f08e8' : '#0b090ccc'; X.fillRect(r.x, r.y, w, h); if (big || hot) { X.strokeStyle = d.color; X.lineWidth = 1.5; X.strokeRect(r.x, r.y, w, h); } X.fillStyle = d.color; X.fillText(d.label, x, y + 1); } }
    if (lost() && !U.anyOpen()) text('Em pausa: clica no jogo', W / 2, H * .4, '#ffe0b0', 700, 24);
    for (const t of g.texts) { const k = t.t / t.life, [x, y] = toScreen(t.x, t.y + k * 1.5, t.z); X.globalAlpha = k > .6 ? (1 - k) / .4 : 1; text(t.s, x, y, t.color, 800, t.size * (t.size > 18 && k < .15 ? 1.5 - k * 3.3 : 1)); X.globalAlpha = 1; }
    if (O.mapa === 1 && z.kind === 'rift') minimap(X, W / 2, H / 2, Math.min(W, H) * .42, 7, true);
    if (O.fps) { X.textAlign = 'left'; text(`${Math.round(fps)} fps · ${ren.info.render.calls} chamadas · ${Math.round(O.res * dyn * 100)}%`, 14, H - 12, '#b8e0a0', 700, 14); X.textAlign = 'center'; }
    gl.style.cursor = g.in.hover ? 'crosshair' : 'default';
  };
  let mapDirty = true; const base = document.createElement('canvas'); base.width = base.height = G.GRID; const bx = base.getContext('2d'); G.on('cell', () => { mapDirty = true; });
  const minimap = (x, cx, cy, R, sc, over) => {
    const z = g.z, p = g.p, N = G.GRID; if (mapDirty) { mapDirty = false; const im = bx.createImageData(N, N), d = im.data; for (let i = 0; i < N * N; i++) { if (!z.seen[i]) continue; const c = z.map.cells[i], e = !c && (z.map.cells[i - 1] || z.map.cells[i + 1] || z.map.cells[i - N] || z.map.cells[i + N]); if (c) d.set([150, 128, 108, 105], i * 4); else if (e) d.set([225, 196, 158, 235], i * 4); } bx.putImageData(im, 0, 0); }
    x.save(); x.translate(cx, cy); if (over) x.globalAlpha = O.opaco * .7; else { x.beginPath(); x.rect(-R, -R, R * 2, R * 2); x.clip(); } const px = p.x / G.CELL, pz = p.z / G.CELL; x.imageSmoothingEnabled = false; x.drawImage(base, -px * sc, -pz * sc, N * sc, N * sc); const dot = (o, c, r) => { x.fillStyle = c; x.beginPath(); x.arc((o.x / G.CELL - px) * sc, (o.z / G.CELL - pz) * sc, r, 0, 7); x.fill(); }, seen = o => z.seen[Math.floor(o.z / G.CELL) * N + Math.floor(o.x / G.CELL)];
    for (const o of z.objs) if (o.use && !o.used && seen(o)) dot(o, o.kind === 'portal' ? '#5ab0ff' : o.kind === 'shrine' ? '#c8ff8a' : '#ffd060', 3.6); for (const m of z.mons) if (m.hp > 0 && (m.boss || (seen(m) && Math.hypot(m.x - p.x, m.z - p.z) < 26))) dot(m, m.boss ? '#ff3a1a' : m.elite ? '#ffd23a' : '#d0402e', m.boss ? 5.5 : m.elite ? 3.6 : 2); for (const d of z.drops) if (d.beam) dot(d, d.color, 3.6);
    x.rotate(-p.ang + Math.PI); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -6); x.lineTo(4.4, 5); x.lineTo(0, 2.6); x.lineTo(-4.4, 5); x.fill(); x.restore();
  };

  // ------------------------------------------------------------ ciclo
  let last = performance.now(), fps = 60, slowT = 0, acc = 0, mapT = 0;
  const step = now => { // exposto para os testes poderem avançar o tempo sem esperar por ele
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (dt <= 0) return;
    G.pad.poll(performance.now()); if (!g.p) { menuFrame(dt); ren.render(scene, cam); return; }
    if (!paused()) { input(); g.update(dt); if (!g.p) return; const near = g.z.mons.filter(m => m.awake && m.hp > 0).length; G.audio.tension += ((g.z.boss && !g.z.done ? 1 : Math.min(.85, near / 10)) - G.audio.tension) * dt; } else { moving = tapMove = false; tap.clear(); lockT = null; g.in.held.fill(0); }
    camera(dt); ren.render(scene, cam); overlay(); U.frame(dt); if (O.mapa === 0 && (mapT -= dt) <= 0) { mapT = .06; const c = $('#map').getContext('2d'); c.clearRect(0, 0, 190, 190); minimap(c, 95, 95, 95, 5); }
    fps += (1 / dt - fps) * .06; if (O.dinamica && !G.noDyn && (slowT += dt) > 1) { slowT = 0; const old = dyn; if (fps < 42 && dyn > .55) dyn -= .1; else if (fps > 57 && dyn < 1) dyn += .05; dyn = G.clamp(dyn, .5, 1); if (old !== dyn) size(); }
  };
  const loop = now => { requestAnimationFrame(loop); if (G.manual) return; const min = [0, 1000 / 61, 1000 / 31][O.limite]; if (min && now - acc < min) return; acc = now; step(now); };
  G.step = ms => step(last + ms); G.dbg = { cam, scene, ren, toScreen, get dyn() { return dyn; } };
  size(); apply(); U.menu(); requestAnimationFrame(loop); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (g.hero) U.bar(); });
})();
