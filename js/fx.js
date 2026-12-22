// Efeitos: partículas, anéis, avisos no chão, raios e feixes. Tudo morre sozinho.
(() => {
  const MAX = 2600; let pts, pos, col, siz, vel, life, max, grav, head = 0, live = [];
  const F = G.fx = { density: 1, shake: 0, lights: [] };
  F.init = scene => {
    F.scene = scene; pos = new Float32Array(MAX * 3); col = new Float32Array(MAX * 4); siz = new Float32Array(MAX); vel = new Float32Array(MAX * 3); life = new Float32Array(MAX); max = new Float32Array(MAX).fill(1); grav = new Float32Array(MAX);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('pc', new THREE.BufferAttribute(col, 4)); g.setAttribute('ps', new THREE.BufferAttribute(siz, 1));
    pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: G.glowTex }, k: { value: 600 } },
      vertexShader: 'attribute vec4 pc;attribute float ps;varying vec4 c;uniform float k;void main(){c=pc;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=ps*k/-m.z;}',
      fragmentShader: 'uniform sampler2D map;varying vec4 c;void main(){if(c.a<=0.)discard;gl_FragColor=vec4(c.rgb,c.a*texture2D(map,gl_PointCoord).a);}' }));
    pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts); F.points = pts;
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffffff, 0, 14, 1.6); scene.add(l); F.lights.push(l); }
  };
  const tc = new THREE.Color();
  F.burst = (x, y, z, color, n, o = {}) => {
    n = Math.ceil(n * F.density); tc.set(color); const { speed = 5, up = 3, size = .5, time = .6, g = -9, spread = .2 } = o;
    for (let i = 0; i < n; i++) {
      const k = head = (head + 1) % MAX, a = Math.random() * 6.283, s = Math.random() * speed;
      pos[k * 3] = x + G.rand(-spread, spread); pos[k * 3 + 1] = y + G.rand(-spread, spread) * .5; pos[k * 3 + 2] = z + G.rand(-spread, spread);
      vel[k * 3] = Math.cos(a) * s + (o.vx || 0); vel[k * 3 + 1] = Math.random() * up; vel[k * 3 + 2] = Math.sin(a) * s + (o.vz || 0);
      const v = G.rand(.6, 1); col[k * 4] = tc.r * v; col[k * 4 + 1] = tc.g * v; col[k * 4 + 2] = tc.b * v; siz[k] = size * G.rand(.5, 1.2); life[k] = max[k] = time * G.rand(.5, 1.1); grav[k] = g;
    }
  };
  F.add = (o, time, step, own) => { F.scene.add(o); live.push({ o, t: 0, time, step, own }); return live[live.length - 1]; };
  const kill = e => { F.scene.remove(e.o); e.own && e.own.forEach(d => d.dispose()); e.dead = true; };
  F.kill = e => { if (e && !e.dead) { kill(e); live = live.filter(x => x !== e); } };
  const flat = (geo, color, opacity, add = true) => { const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }), o = new THREE.Mesh(geo, m); o.rotation.x = -Math.PI / 2; o.renderOrder = 3; return [o, m]; };
  const ringG = new THREE.RingGeometry(.82, 1, 40), discG = new THREE.CircleGeometry(1, 40), thinG = new THREE.RingGeometry(.95, 1, 48);
  F.ring = (x, z, r, color, time = .4) => { const [o, m] = flat(ringG, color, .9); o.position.set(x, .12, z); F.add(o, time, p => { const k = 1 - Math.pow(1 - p, 3); o.scale.setScalar(Math.max(.01, r * k)); m.opacity = .9 * (1 - p); }, [m]); };
  F.disc = (x, z, r, color, time = .5, op = .5) => { const [o, m] = flat(discG, color, op); o.position.set(x, .06, z); o.scale.setScalar(r); F.add(o, time, p => { m.opacity = op * (1 - p); }, [m]); };
  F.scorch = (x, z, r) => { const [o, m] = flat(discG, 0x050302, .5, false); o.position.set(x, .03 + Math.random() * .015, z); o.scale.setScalar(r); o.renderOrder = 1; F.add(o, 7, p => { m.opacity = .5 * (1 - p); }, [m]); };
  // aviso de ataque inimigo: enche até ao momento do impacto
  F.warn = (x, z, r, time, color = 0xff2a14) => { const g = new THREE.Group(), [a, ma] = flat(discG, color, .28, false), [b, mb] = flat(thinG, color, .9); g.add(a, b); b.scale.setScalar(r); g.position.set(x, .08, z); return F.add(g, time, p => { a.scale.setScalar(Math.max(.01, r * p)); ma.opacity = .2 + p * .22; }, [ma, mb]); };
  // sector à frente (arc em radianos) e coroa com o centro seguro
  F.warnCone = (x, z, ang, r, arc, time) => shape(new THREE.CircleGeometry(1, 36, -Math.PI / 2 - arc / 2, arc), x, z, ang, r, time);
  F.warnRing = (x, z, r0, r1, time) => shape(new THREE.RingGeometry(r0 / r1, 1, 48), x, z, 0, r1, time);
  const shape = (geo, x, z, ang, r, time) => { const [o, m] = flat(geo, 0xff2a14, .2, false), h = new THREE.Group(); h.add(o); h.position.set(x, .08, z); h.rotation.y = ang; h.scale.setScalar(r); return F.add(h, time, p => { m.opacity = .16 + p * .34; }, [m, geo]); };
  F.warnLine = (x, z, ang, len, w, time) => { const pg = new THREE.PlaneGeometry(w, len); pg.translate(0, -len / 2, 0); const [o, m] = flat(pg, 0xff2a14, .3, false); const h = new THREE.Group(); h.add(o); h.position.set(x, .08, z); h.rotation.y = ang; return F.add(h, time, p => { m.opacity = .15 + p * .3; }, [m, pg]); };
  // zona no chão que dura: um disco e um aro que pulsam
  F.zone = (x, z, r, color, time) => { const g = new THREE.Group(), [a, ma] = flat(discG, color, .2), [b, mb] = flat(thinG, color, .7); a.scale.setScalar(r); b.scale.setScalar(r); g.add(a, b); g.position.set(x, .07, z); return F.add(g, time, (p, dt, t) => { const f = Math.min(1, (1 - p) * 6, p * 20 + .2); ma.opacity = (.17 + Math.sin(t * 9) * .05) * f; mb.opacity = .6 * f; }, [ma, mb]); };
  F.slash = (x, z, ang, r, arc, color, y = 1.1) => { const geo = new THREE.RingGeometry(r * .45, r, 22, 1, -arc / 2 - Math.PI / 2, arc), [o, m] = flat(geo, color, .75); const h = new THREE.Group(); h.add(o); h.position.set(x, y, z); h.rotation.y = ang; F.add(h, .2, p => { m.opacity = .75 * (1 - p); h.scale.setScalar(.8 + p * .3); }, [m, geo]); };
  F.beam = (x, z, color, h = 11, w = .22) => { const g = new THREE.Group(), geo = new THREE.CylinderGeometry(w, w, h, 8, 1, true), m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), o = new THREE.Mesh(geo, m); o.position.y = h / 2; const [d, dm] = flat(discG, color, .35); d.scale.setScalar(.9); d.position.y = .06; g.add(o, d); g.position.set(x, 0, z); return F.add(g, 1e9, (p, dt, t) => { m.opacity = .45 + Math.sin(t * 4) * .14; o.scale.x = o.scale.z = 1 + Math.sin(t * 7) * .15; }, [geo, m, dm]); };
  F.bolt = (x0, y0, z0, x1, y1, z1, color = 0xc0a8ff) => {
    const n = 8, v = [], d = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / d, nz = (x1 - x0) / d; let p = [];
    for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? G.rand(-.5, .5) : 0; p.push([G.lerp(x0, x1, t) + nx * j, G.lerp(y0, y1, t) + (i && i < n ? G.rand(-.3, .3) : 0), G.lerp(z0, z1, t) + nz * j]); }
    for (let i = 0; i < n; i++) { const a = p[i], b = p[i + 1], w = .09; v.push(a[0] - nx * w, a[1] + w, a[2] - nz * w, a[0] + nx * w, a[1] - w, a[2] + nz * w, b[0] - nx * w, b[1] + w, b[2] - nz * w, b[0] - nx * w, b[1] + w, b[2] - nz * w, a[0] + nx * w, a[1] - w, a[2] + nz * w, b[0] + nx * w, b[1] - w, b[2] + nz * w); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const m = new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), o = new THREE.Mesh(g, m); o.frustumCulled = false; F.add(o, .22, q => { m.opacity = 1 - q; }, [g, m]);
  };
  F.sphere = (x, y, z, r, color, time = .3) => { const g = new THREE.IcosahedronGeometry(1, 2), m = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), o = new THREE.Mesh(g, m); o.position.set(x, y, z); F.add(o, time, p => { o.scale.setScalar(Math.max(.01, r * (.4 + .6 * Math.sqrt(p)))); m.opacity = .55 * (1 - p); }, [g, m]); };
  let li = 0; F.light = (x, y, z, color, power = 60) => { const l = F.lights[li = (li + 1) % F.lights.length]; l.position.set(x, y, z); l.color.set(color); l.intensity = power; };
  F.kick = v => { F.shake = Math.min(1.2, Math.max(F.shake, v)); };
  F.update = dt => {
    for (let i = 0; i < MAX; i++) { if (life[i] <= 0) { if (col[i * 4 + 3]) col[i * 4 + 3] = 0; continue; } life[i] -= dt; vel[i * 3 + 1] += grav[i] * dt; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] = Math.max(.05, pos[i * 3 + 1] + vel[i * 3 + 1] * dt); pos[i * 3 + 2] += vel[i * 3 + 2] * dt; col[i * 4 + 3] = Math.max(0, life[i] / max[i]); }
    const at = pts.geometry.attributes; at.position.needsUpdate = at.pc.needsUpdate = at.ps.needsUpdate = true;
    const keep = []; for (const e of live) { if (e.dead) continue; e.t += dt; if (e.t >= e.time) { kill(e); continue; } e.step && e.step(e.t / e.time, dt, e.t); keep.push(e); } live = keep;
    for (const l of F.lights) l.intensity *= Math.exp(-dt * 7); F.shake *= Math.exp(-dt * 7);
  };
  F.clear = () => { for (const e of live) if (!e.dead) kill(e); live = []; if (life) life.fill(0); };
})();
