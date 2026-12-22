// Bonecos e adereços feitos de primitivas. Cada parte móvel é uma só malha com cor por vértice,
// para que um ecrã cheio de esqueletos custe poucas chamadas de desenho.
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
  const cache = {};
  const geo = (key, f) => cache[key] || (cache[key] = f());

  // Todos olham para +z. body gira na anca (y=0 da parte), braços nos ombros, pernas na anca.
  const DEF = {
    guerreiro: t => ({ hip: 1.0, sh: [.62, .78], legX: .24,
      body: [['box', [.86, .8, .52], [0, .42, 0], t.main], ['box', [.92, .3, .58], [0, .74, 0], t.trim], ['cyl', [.46, .56, .42, 8], [0, -.08, 0], 0x3a2618], ['box', [.95, .14, .6], [0, .1, 0], 0x6b4a22], ['box', [.2, .18, .08], [0, .1, .31], 0xd0a54a],
        ['ball', [.4], [-.6, .84, 0], t.trim, 0, [1.1, .8, 1.1]], ['ball', [.4], [.6, .84, 0], t.trim, 0, [1.1, .8, 1.1]], ['cone', [.09, .34, 5], [-.76, 1.12, 0], 0xd8cdb4, [0, 0, .5]], ['cone', [.09, .34, 5], [.76, 1.12, 0], 0xd8cdb4, [0, 0, -.5]],
        ['ball', [.27], [0, 1.2, .04], 0xc08a64], ['half', [.32], [0, 1.24, 0], 0x7d7f86], ['box', [.07, .3, .07], [0, 1.2, .3], 0x7d7f86], ['cone', [.09, .5, 6], [-.36, 1.45, 0], 0xe6dcc2, [0, 0, .75]], ['cone', [.09, .5, 6], [.36, 1.45, 0], 0xe6dcc2, [0, 0, -.75]],
        ['cone', [.2, .42, 6], [0, .98, .22], 0x6b2f16, [Math.PI, 0, 0]], ['box', [.8, 1.05, .08], [0, .22, -.36], t.cloth, [.12, 0, 0]]],
      arm: [['cyl', [.15, .13, .5], [0, -.22, 0], 0xc08a64], ['cyl', [.17, .15, .3], [0, -.52, .02], 0x5a4030], ['ball', [.14], [0, -.7, .04], 0xb07a56]],
      leg: [['cyl', [.19, .15, .5], [0, -.25, 0], 0x4a382a], ['cyl', [.18, .2, .42], [0, -.7, 0], 0x2e2119], ['box', [.26, .16, .44], [0, -.92, .08], 0x2a1d15]],
      weapon: [['cyl', [.045, .05, 1.9], [0, -.72, .55], 0x5b3d22, [Math.PI / 2, 0, 0]], ['box', [.1, .3, .28], [0, -.72, 1.32], 0x4c4e55], ['cyl', [.5, .5, .06, 9], [0, -.5, 1.34], 0xaeb4bd, [0, 0, Math.PI / 2], [1, 1, .8]], ['cone', [.1, .34, 5], [0, -.72, 1.66], 0xaeb4bd, [Math.PI / 2, 0, 0]]],
      glow: ['cyl', [.52, .52, .02, 9], [0, -.5, 1.34], 0xffffff, [0, 0, Math.PI / 2], [1, 1, .82]],
      off: [['cyl', [.55, .5, .1, 8], [-.16, -.5, .1], t.trim, [0, 0, Math.PI / 2]], ['ball', [.16], [-.26, -.5, .1], 0xd0a54a], ['torus', [.5, .05, 8], [-.18, -.5, .1], 0x777a80, [0, Math.PI / 2, 0]]] }),
    feiticeira: t => ({ hip: .95, sh: [.4, .68], legX: .14,
      body: [['cone', [.66, 1.35, 9], [0, -.26, 0], t.main], ['cyl', [.3, .36, .5, 8], [0, .48, 0], t.trim], ['torus', [.36, .05, 10], [0, .22, 0], 0xd0a54a, [Math.PI / 2, 0, 0]], ['box', [.18, .95, .06], [0, -.22, .46], t.trim, [-.42, 0, 0]],
        ['ball', [.23], [0, .98, .05], 0xe8c4a4], ['half', [.34, 2], [0, .98, -.06], t.cloth], ['cone', [.3, .5, 8], [0, 1.24, -.16], t.cloth, [-.6, 0, 0]], ['box', [.12, .5, .08], [-.2, .74, .16], 0x3a2430], ['box', [.12, .5, .08], [.2, .74, .16], 0x3a2430],
        ['ball', [.2], [-.38, .7, 0], t.trim], ['ball', [.2], [.38, .7, 0], t.trim], ['box', [.62, 1.3, .06], [0, .02, -.4], t.cloth, [.2, 0, 0]]],
      arm: [['cyl', [.1, .17, .52], [0, -.24, 0], t.main], ['cyl', [.17, .2, .08], [0, -.48, 0], t.trim], ['ball', [.1], [0, -.56, .02], 0xe8c4a4]],
      leg: [['cyl', [.1, .1, .8], [0, -.5, 0], 0x2a2030], ['box', [.18, .12, .34], [0, -.9, .06], 0x2a2030]],
      weapon: [['cyl', [.04, .05, 2.3], [0, -.4, .08], 0x4b3322], ['torus', [.2, .045, 9, 4.6], [0, .9, .08], 0xc79a3e, [0, 0, -.7]]],
      glow: ['oct', [.15], [0, .92, .08], 0xffffff], off: [['ball', [.19], [0, -.52, .26], 0x7fd0ff]] }),
    cacadora: t => ({ hip: 1.0, sh: [.4, .72], legX: .17,
      body: [['box', [.56, .66, .36], [0, .42, 0], t.main], ['box', [.62, .14, .42], [0, .1, 0], 0x4a3018], ['box', [.12, .8, .06], [0, .4, .2], 0x6b4a22, [0, 0, .7]], ['cyl', [.3, .42, .3, 7], [0, -.08, 0], t.trim],
        ['ball', [.21], [0, .98, .05], 0xd8ae8a], ['half', [.31, 2], [0, .99, -.03], t.cloth], ['cone', [.28, .46, 7], [0, 1.2, -.16], t.cloth, [-.8, 0, 0]], ['box', [.3, .12, .06], [0, .9, .22], t.trim],
        ['ball', [.18], [-.36, .74, 0], t.trim], ['ball', [.18], [.36, .74, 0], t.trim], ['box', [.6, 1.25, .06], [0, .1, -.32], t.cloth, [.16, 0, 0]],
        ['cyl', [.13, .1, .8], [.16, .56, -.34], 0x5b3a1c, [0, 0, -.45]], ['cone', [.05, .2, 4], [.36, 1.02, -.34], 0xe8e0cc, [0, 0, -.45]], ['cone', [.05, .2, 4], [.28, 1.06, -.38], 0xc04a2a, [0, 0, -.45]]],
      arm: [['cyl', [.1, .1, .46], [0, -.22, 0], t.main], ['cyl', [.12, .11, .26], [0, -.46, 0], 0x4a3018], ['ball', [.09], [0, -.62, .02], 0xd8ae8a]],
      leg: [['cyl', [.15, .12, .5], [0, -.25, 0], 0x3a3026], ['cyl', [.14, .13, .44], [0, -.68, 0], 0x4a3018], ['box', [.2, .13, .38], [0, -.93, .07], 0x3a2614]],
      weapon: [], glow: ['box', [.02, .02, .02], [0, -.6, .1], 0xffffff],
      off: [['torus', [.78, .045, 10, 2.5], [0, -.6, -.5], 0x8a5a2a, [0, Math.PI / 2, 1.9 - Math.PI]], ['cyl', [.012, .012, 1.46, 4], [0, -.6, -.26], 0xe8e4d8]], offGlow: ['torus', [.8, .02, 10, 2.3], [0, -.6, -.5], 0xffffff, [0, Math.PI / 2, 2 - Math.PI]] })
  };
  const bone = 0xd9cfb6;
  const skel = (extra = []) => [['cyl', [.05, .07, .7], [0, .3, 0], bone], ['box', [.5, .07, .3], [0, .3, 0], bone], ['box', [.56, .07, .34], [0, .44, 0], bone], ['box', [.6, .07, .34], [0, .58, 0], bone], ['box', [.36, .16, .26], [0, -.02, 0], 0xb8ab8c], ['ball', [.24], [0, .96, .04], bone], ['box', [.24, .12, .22], [0, .77, .1], bone], ['box', [.08, .09, .04], [-.09, .98, .25], 0x160c0a], ['box', [.08, .09, .04], [.09, .98, .25], 0x160c0a], ...extra];
  const boneArm = [['cyl', [.06, .05, .4], [0, -.2, 0], bone], ['cyl', [.05, .05, .4], [0, -.55, .03], bone]], boneLeg = [['cyl', [.07, .06, .45], [0, -.24, 0], bone], ['cyl', [.06, .05, .45], [0, -.68, 0], bone], ['box', [.14, .08, .3], [0, -.91, .07], bone]];
  const eyes = (y, z, x = .09, s = .05) => [['ball', [s, 0], [-x, y, z], 0xffffff], ['ball', [s, 0], [x, y, z], 0xffffff]];
  const MON = {
    esqueleto: { hip: .95, sh: [.38, .62], legX: .15, eye: 0xff5a2a, body: skel([['ball', [.17], [-.38, .66, 0], 0x5a4632], ['half', [.27], [0, 1.02, .02], 0x5c5148]]), arm: boneArm, leg: boneLeg, weapon: [['box', [.07, .06, 1.1], [0, -.74, .6], 0x8d8a80], ['box', [.3, .08, .07], [0, -.74, .1], 0x5a4632]], glow: eyes(.98, .27) },
    arqueiro: { hip: .95, sh: [.36, .62], legX: .15, eye: 0xffb02a, body: skel([['half', [.3, 2], [0, .98, -.02], 0x4a2f22], ['box', [.52, .9, .05], [0, .16, -.24], 0x4a2f22, [.15, 0, 0]]]), arm: boneArm, leg: boneLeg, weapon: [], off: [['torus', [.6, .04, 9, 2.4], [0, -.7, -.3], 0x6b4a2a, [0, Math.PI / 2, 1.95 - Math.PI]]], glow: eyes(.98, .27) },
    carnical: { hip: .7, sh: [.34, .4], legX: .2, eye: 0xd8ff4a, lean: .75, body: [['box', [.56, .8, .42], [0, .3, 0], 0x6b4a44], ['ball', [.3], [0, .5, -.1], 0x5a3a38], ['ball', [.22], [0, .78, .22], 0x7a5850], ['box', [.22, .1, .26], [0, .68, .34], 0x4a2a28], ['cone', [.05, .2, 4], [-.14, .4, -.34], bone, [-1.2, 0, 0]], ['cone', [.05, .2, 4], [0, .56, -.36], bone, [-1.2, 0, 0]], ['cone', [.05, .2, 4], [.14, .4, -.34], bone, [-1.2, 0, 0]]], arm: [['cyl', [.1, .07, .55], [0, -.26, 0], 0x6b4a44], ['cyl', [.07, .06, .4], [0, -.66, .08], 0x5a3a38], ['cone', [.04, .26, 4], [-.05, -.94, .12], bone, [Math.PI, 0, 0]], ['cone', [.04, .26, 4], [.05, -.94, .12], bone, [Math.PI, 0, 0]]], leg: [['cyl', [.13, .08, .4], [0, -.2, 0], 0x5a3a38], ['cyl', [.07, .06, .36], [0, -.52, -.04], 0x6b4a44]], glow: eyes(.84, .4, .08, .045) },
    brutamontes: { hip: 1.15, sh: [.95, .95], legX: .4, eye: 0xff3a1a, body: [['ball', [.88], [0, .4, .1], 0x7a5a48, 0, [1.05, .95, .95]], ['ball', [.62], [0, 1.0, 0], 0x6a4a3c, 0, [1.5, .8, 1]], ['ball', [.3], [0, 1.4, .32], 0x8a6a56], ['box', [.34, .14, .2], [0, 1.26, .52], 0x3a2420], ['box', [1.9, .22, 1.5], [0, -.16, .06], 0x3a2a1c], ['ball', [.4], [-.95, 1.14, 0], 0x55585e], ['cone', [.14, .5, 5], [-1.12, 1.48, 0], 0x8d9096, [0, 0, .4]], ['cone', [.1, .3, 5], [-.16, 1.2, .62], bone], ['cone', [.1, .3, 5], [.16, 1.2, .62], bone]], arm: [['cyl', [.26, .22, .7], [0, -.32, 0], 0x7a5a48], ['cyl', [.3, .24, .6], [0, -.88, .06], 0x6a4a3c], ['ball', [.26], [0, -1.2, .08], 0x7a5a48]], leg: [['cyl', [.32, .26, .6], [0, -.3, 0], 0x5a4034], ['cyl', [.26, .3, .5], [0, -.8, 0], 0x4a342a], ['box', [.44, .18, .6], [0, -1.05, .1], 0x3a2820]], weapon: [['cyl', [.26, .1, 1.7, 7], [0, -1.2, .85], 0x4c3420, [Math.PI / 2, 0, 0]], ['cone', [.08, .3, 4], [.26, -1.2, 1.4], 0x9a9da2, [0, 0, -1.57]], ['cone', [.08, .3, 4], [-.26, -1.2, 1.5], 0x9a9da2, [0, 0, 1.57]], ['cone', [.08, .3, 4], [0, -.94, 1.45], 0x9a9da2]], glow: eyes(1.46, .58, .1, .05) },
    xama: { hip: .95, sh: [.4, .62], legX: .12, eye: 0xff7a1a, body: [['cone', [.62, 1.3, 7], [0, -.25, 0], 0x5a2a20], ['cyl', [.28, .36, .5, 7], [0, .44, 0], 0x7a3a24], ['ball', [.25], [0, .94, .05], bone], ['box', [.2, .12, .2], [0, .76, .14], bone], ['cone', [.08, .6, 5], [-.26, 1.24, 0], 0x4a3424, [0, 0, .6]], ['cone', [.08, .6, 5], [.26, 1.24, 0], 0x4a3424, [0, 0, -.6]], ['torus', [.32, .06, 9], [0, .68, 0], 0xc9b48a, [Math.PI / 2, 0, 0]]], arm: [['cyl', [.09, .15, .5], [0, -.24, 0], 0x5a2a20], ['ball', [.09], [0, -.54, 0], bone]], leg: [['cyl', [.08, .08, .8], [0, -.5, 0], 0x2a1a16]], weapon: [['cyl', [.04, .05, 1.9], [0, -.36, .06], 0x4a3424], ['ball', [.17], [0, .68, .06], bone]], glow: [...eyes(.96, .27), ['ball', [.1, 0], [0, .86, .06], 0xffffff]] },
    inchado: { hip: .75, sh: [.72, .62], legX: .28, eye: 0xb8ff3a, body: [['ball', [.78], [0, .42, 0], 0x7d7a4a, 0, [1.05, 1, 1]], ['ball', [.24], [0, 1.2, .22], 0x8a8658], ['ball', [.24], [-.42, .72, .42], 0xa8b04a], ['ball', [.2], [.46, .4, .52], 0xa8b04a], ['ball', [.18], [.1, .82, .58], 0xb8c04a], ['ball', [.22], [.4, .8, -.4], 0xa8b04a]], arm: [['cyl', [.13, .1, .6], [0, -.3, 0], 0x7d7a4a], ['ball', [.12], [0, -.66, 0], 0x6a6840]], leg: [['cyl', [.19, .15, .6], [0, -.36, 0], 0x5e5c38], ['box', [.26, .12, .36], [0, -.68, .06], 0x4e4c2e]], glow: [...eyes(1.24, .42, .08, .045), ['ball', [.1, 0], [-.44, .74, .62], 0xffffff], ['ball', [.08, 0], [.48, .42, .7], 0xffffff]] },
    espectro: { hip: 1.05, sh: [.42, .6], legX: 0, eye: 0x9fe8ff, ghost: true, body: [['cone', [.5, 1.7, 7], [0, -.2, 0], 0x7fa8c0, [Math.PI, 0, 0]], ['ball', [.38], [0, .56, 0], 0x8fb8d0, 0, [1.15, .8, .8]], ['half', [.34, 2.1], [0, .98, 0], 0x5a7e98], ['cone', [.26, .5, 6], [0, 1.24, -.12], 0x5a7e98, [-.5, 0, 0]], ['ball', [.2], [0, .96, .1], 0x101820]], arm: [['cyl', [.07, .13, .7], [0, -.3, .06], 0x7fa8c0], ['cone', [.05, .34, 4], [0, -.76, .1], 0xc8e8f8, [Math.PI, 0, 0]]], leg: [], glow: eyes(.98, .3, .08, .05) },
    carrasco: { hip: 1.2, sh: [.95, .95], legX: .36, eye: 0xff2a10, body: [['box', [1.4, 1.2, .8], [0, .5, 0], 0x7a5040], ['box', [1.5, .3, .9], [0, .02, 0], 0x2a1a14], ['box', [.9, 1, .1], [0, -.45, .42], 0x6a1410], ['cone', [.42, .95, 6], [0, 1.6, 0], 0x7a1a14], ['box', [.5, .1, .1], [0, 1.44, .3], 0x120606], ['ball', [.46], [-.92, 1.1, 0], 0x55585e], ['ball', [.46], [.92, 1.1, 0], 0x55585e], ['cone', [.12, .5, 5], [-1.1, 1.5, 0], 0x9a9da2, [0, 0, .4]], ['cone', [.12, .5, 5], [1.1, 1.5, 0], 0x9a9da2, [0, 0, -.4]], ['torus', [.6, .07, 10], [0, .5, .2], 0x44474c, [.3, 0, .8]]], arm: [['cyl', [.25, .22, .7], [0, -.32, 0], 0x7a5040], ['cyl', [.28, .22, .6], [0, -.86, .06], 0x33363b]], leg: [['cyl', [.3, .25, .6], [0, -.3, 0], 0x2e211b], ['cyl', [.26, .3, .56], [0, -.84, 0], 0x33363b], ['box', [.42, .18, .6], [0, -1.1, .1], 0x22252a]], weapon: [['cyl', [.07, .07, 2.8], [0, -1.1, .9], 0x3a2818, [Math.PI / 2, 0, 0]], ['cyl', [.85, .85, .08, 9], [0, -.75, 1.9], 0xa8adb5, [0, 0, Math.PI / 2], [1, 1, .8]]], glow: [...eyes(1.45, .36, .12, .06), ['cyl', [.87, .87, .02, 9], [0, -.75, 1.9], 0xffffff, [0, 0, Math.PI / 2], [1, 1, .82]]] },
    matriarca: { hip: 1.4, sh: [.7, .9], legX: 0, eye: 0xff8a1a, body: [['cone', [1.25, 2.4, 9], [0, -.3, 0], 0x3a2420], ['cone', [.95, 1.7, 9], [0, .02, 0], 0x6a2c18], ['cyl', [.42, .55, .7, 8], [0, .75, 0], 0x4a2018], ['ball', [.34], [0, 1.46, .06], 0xb09a86], ['torus', [.55, .06, 12], [0, 1.6, -.14], 0xd08a2a], ['cone', [.09, .8, 5], [0, 2.2, -.14], 0xd08a2a], ['cone', [.09, .7, 5], [-.5, 2, -.14], 0xd08a2a, [0, 0, .6]], ['cone', [.09, .7, 5], [.5, 2, -.14], 0xd08a2a, [0, 0, -.6]], ['ball', [.3], [-.66, 1, 0], 0x6a2c18], ['ball', [.3], [.66, 1, 0], 0x6a2c18]], arm: [['cyl', [.13, .3, .9], [0, -.42, .04], 0x4a2018], ['cone', [.09, .5, 4], [0, -1.05, .08], 0x1c1210, [Math.PI, 0, 0]]], leg: [], weapon: [], glow: [...eyes(1.5, .36, .12, .06), ['oct', [.16], [0, .95, .5], 0xffffff], ['torus', [1.0, .035, 14], [0, -.75, 0], 0xffffff, [Math.PI / 2, 0, 0]]] },
    rei: { hip: 1.3, sh: [.85, 1.0], legX: .32, eye: 0x8fe8ff, body: [['box', [1.2, 1.2, .7], [0, .5, 0], 0x5a7890], ['box', [1.3, .24, .8], [0, 0, 0], 0x2a3c4c], ['ball', [.3], [0, 1.45, .06], 0xc8d8e0], ['cone', [.2, .6, 5], [0, 1.16, .22], 0xe8f4fa, [Math.PI, 0, 0]], ['cyl', [.36, .32, .2, 8], [0, 1.66, 0], 0x9ab8c8], ...[0, 1, 2, 3, 4, 5].map(i => ['cone', [.07, .5, 4], [Math.cos(i * 1.047) * .32, 1.96, Math.sin(i * 1.047) * .32], 0xbfeaff]), ['oct', [.5], [-.88, 1.16, 0], 0x8fc8e8, 0, [.9, 1.3, .9]], ['oct', [.5], [.88, 1.16, 0], 0x8fc8e8, 0, [.9, 1.3, .9]], ['box', [1.5, 2.3, .1], [0, -.1, -.55], 0x24384a, [.18, 0, 0]]], arm: [['cyl', [.2, .18, .7], [0, -.32, 0], 0x5a7890], ['cyl', [.24, .18, .6], [0, -.86, .06], 0x8fc8e8]], leg: [['cyl', [.26, .22, .65], [0, -.32, 0], 0x2a3c4c], ['cyl', [.22, .26, .6], [0, -.92, 0], 0x5a7890], ['box', [.36, .16, .54], [0, -1.2, .1], 0x2a3c4c]], weapon: [['box', [.16, .1, 2.3], [0, -1.1, 1.3], 0x9adcf8], ['box', [.8, .14, .14], [0, -1.1, .2], 0x3a5468]], glow: [...eyes(1.5, .34, .11, .055), ['box', [.06, .13, 2.2], [0, -1.1, 1.32], 0xffffff]] }
  };

  const build = (key, D, { std, accent, shadow }) => {
    const root = new THREE.Group(), g = { root }, Mat = std ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
    const mat = new Mat(std ? { vertexColors: true, roughness: .62, metalness: .22 } : { vertexColors: true });
    if (D.ghost) { mat.transparent = true; mat.opacity = .72; }
    const glowMat = new THREE.MeshBasicMaterial({ color: accent || D.eye || 0xffffff });
    const mesh = (k, parts, m = mat) => { const o = new THREE.Mesh(geo(key + k, () => G.merge(parts)), m); o.castShadow = shadow && m === mat; return o; };
    const hip = new THREE.Group(); hip.position.y = D.hip; root.add(hip);
    const body = mesh('b', D.body); hip.add(body); body.rotation.x = D.lean || 0;
    const mk = (s) => { const p = new THREE.Group(); p.position.set(D.sh[0] * s, D.sh[1], 0); if (D.arm.length) p.add(mesh('a', D.arm)); body.add(p); return p; };
    g.armL = mk(1); g.armR = mk(-1);
    if (D.weapon && D.weapon.length) g.armR.add(mesh('w', D.weapon));
    if (D.off) g.armL.add(mesh('o', D.off));
    if (D.leg.length) for (const [n, s] of [['legL', 1], ['legR', -1]]) { const p = new THREE.Group(); p.position.set(D.legX * s, D.hip, 0); p.add(mesh('l', D.leg)); root.add(p); g[n] = p; }
    if (D.glow) { const isEye = !!D.eye, gl = mesh('g', isEye ? D.glow : [D.glow], glowMat); (isEye ? body : g.armR).add(gl); }
    if (D.offGlow) g.armL.add(mesh('og', [D.offGlow], glowMat));
    return Object.assign(g, { hip, body, mat, glowMat, lean: D.lean || 0, hipY: D.hip, ghost: !D.leg.length });
  };
  G.heroModel = (cls, look = {}) => {
    const t = { main: look.main ?? G.CLASSES[cls].tint, trim: look.trim ?? 0x8f8a80, cloth: look.cloth ?? { guerreiro: 0x6e1f18, feiticeira: 0x27305f, cacadora: 0x2c3a26 }[cls] };
    return build('h' + cls + t.main + '_' + t.trim + '_' + t.cloth, DEF[cls](t), { std: true, accent: look.glow || 0x998866, shadow: true });
  };
  G.monsterModel = (id, shadow) => build('m' + id, MON[id], { shadow });

  // Animação por cima das partes: andar, bater, girar, morrer.
  G.animate = (g, o, dt) => { // o: {t, moving, act (0..1 ou -1), anim, speed}
    const w = o.moving ? Math.sin(o.t * 9 * (o.speed || 1)) : 0, k = Math.min(1, dt * 16), to = (obj, ax, v) => { obj.rotation[ax] += (v - obj.rotation[ax]) * k; };
    if (g.legL) { to(g.legL, 'x', w * .75); to(g.legR, 'x', -w * .75); }
    let ax = -w * .5, bx = w * .5, bz = 0, by = 0, lean = g.lean + (o.moving ? .1 : 0), hop = g.ghost ? Math.sin(o.t * 2.4) * .12 : Math.abs(w) * .06, zR = 0, zL = 0;
    if (o.act >= 0) {
      const p = o.act, sw = p < .4 ? p / .4 : 1 - (p - .4) / .6;
      switch (o.anim) {
        case 'swing': ax = -1.5; by = p < .4 ? G.lerp(0, 1, p / .4) : G.lerp(1, -1.1, Math.min(1, (p - .4) * 4)); break;
        case 'slam': ax = p < .45 ? -2.9 * p / .45 : G.lerp(-2.9, -.4, Math.min(1, (p - .45) * 6)); bx = ax; lean += p < .45 ? -.25 : .4; break;
        case 'leap': ax = -2.8; bx = -2.6; hop += Math.sin(p * Math.PI) * 3; lean += .3; break;
        case 'cast': ax = -1.9 * sw; bx = -1.4 * sw; lean += .12 * sw; break;
        case 'shoot': bx = -1.55; ax = -1.5 + (p < .4 ? p * 1.2 : 0); by = -.5; break;
        case 'shout': ax = -.6; bx = -.6; zR = -1.3 * sw; zL = 1.3 * sw; lean -= .2 * sw; break;
        case 'dash': lean += .7; ax = .9; bx = .9; break;
        case 'spin': ax = -1.5; bx = -1.5; break;
        case 'roll': lean += p * Math.PI * 2; ax = -1.6; bx = -1.6; hop -= .45; break;
      }
    }
    const fast = o.act >= 0 ? Math.min(1, dt * 30) : k;
    g.armR.rotation.x += (ax - g.armR.rotation.x) * fast; g.armL.rotation.x += (bx - g.armL.rotation.x) * fast; to(g.armR, 'z', zR); to(g.armL, 'z', zL);
    g.body.rotation.x = o.anim === 'roll' && o.act >= 0 ? lean : g.body.rotation.x + (lean - g.body.rotation.x) * fast; g.body.rotation.y += (by - g.body.rotation.y) * fast; g.hip.position.y = g.hipY + hop;
    if (o.anim === 'spin' && o.act >= 0) g.root.rotation.y = o.t * 22;
  };
  G.disposeModel = g => { g.mat.dispose(); g.glowMat.dispose(); };
})();
