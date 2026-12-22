// Ferramentas para esculpir bonecos por código: formas suaves, pele presa a um esqueleto e um material
// único que sabe ser metal, couro, tecido, pele ou osso. Cada boneco acaba numa só malha.
(() => {
  const TAU = Math.PI * 2, V = new THREE.Vector3(), E = new THREE.Euler(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sc = new THREE.Vector3(), C = new THREE.Color();
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ n >>> 13, 1103515245); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const noise = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), L = G.lerp; return L(L(L(h3(X, Y, Z), h3(X + 1, Y, Z), u), L(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), L(L(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), L(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1; };

  // ------------------------------------------------------------ material
  // por vértice: [rugosidade, metal, tipo de detalhe, brilho próprio]
  const MT = { liso: [.6, 0, 0, 0], pano: [.92, 0, 1, 0], couro: [.62, 0, 2, 0], metal: [.36, .95, 3, 0], ferro: [.55, .8, 3, 0], ouro: [.28, 1, 3, 0], pele: [.58, 0, 4, 0], bicho: [.6, 0, 2, 0], osso: [.66, 0, 5, 0], malha: [.42, .85, 6, 0], pelo: [.95, 0, 7, 0], gema: [.08, .1, 0, .55], luz: [.4, 0, 0, 1], olho: [.12, 0, 0, 0], madeira: [.75, 0, 7, 0], gelo: [.12, .15, 0, .18], pedra: [.86, 0, 8, 0], lisa: [.55, 0, 8, 0], folha: [.85, 0, 7, 0], brasa: [.9, 0, 5, 1] };
  let det; const detail = () => { // R manchas, G grão fino, B riscos, A trama; repete sem costura
    if (det) return det; const N = 256, d = new Uint8Array(N * N * 4), oct = (x, y, p, s) => { const X = Math.floor(x), Y = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), g = (i, j) => h3((i + p) % p, (j + p) % p, s); return G.lerp(G.lerp(g(X, Y), g(X + 1, Y), u), G.lerp(g(X, Y + 1), g(X + 1, Y + 1), u), v); };
    const scr = new Float32Array(N * N); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { let x = rnd() * N, y = rnd() * N; const a = rnd() * TAU, l = 20 + rnd() * 90, v = .3 + rnd() * .7; for (let k = 0; k < l; k++) { x += Math.cos(a); y += Math.sin(a); const q = ((y | 0) % N + N) % N * N + ((x | 0) % N + N) % N; scr[q] = Math.max(scr[q], v * Math.sin(k / l * Math.PI)); } }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; d[i * 4] = 255 * (oct(x / 64, y / 64, 4, 1) * .5 + oct(x / 32, y / 32, 8, 2) * .27 + oct(x / 16, y / 16, 16, 3) * .15 + oct(x / 8, y / 8, 32, 4) * .08); d[i * 4 + 1] = 255 * (oct(x / 8, y / 8, 32, 5) * .5 + oct(x / 4, y / 4, 64, 6) * .5); d[i * 4 + 2] = 255 * scr[i]; const u = x / 8, v = y / 8, over = (Math.floor(u) + Math.floor(v)) % 2; d[i * 4 + 3] = 255 * (over ? Math.abs(Math.sin(u * Math.PI)) : Math.abs(Math.sin(v * Math.PI))); }
    det = new THREE.DataTexture(d, N, N); det.wrapS = det.wrapT = THREE.RepeatWrapping; det.magFilter = THREE.LinearFilter; det.minFilter = THREE.LinearMipmapLinearFilter; det.generateMipmaps = true; det.needsUpdate = true; return det;
  };
  G.detailTex = detail;
  let gra; const slopes = () => { if (gra) return gra; const s = detail().image, N = s.width, S = s.data, d = new Uint8Array(N * N * 4), at = (x, y, k) => S[(((y + N) % N) * N + (x + N) % N) * 4 + k]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; [[1, 0], [3, 2]].forEach(([k, o]) => { d[i + o] = G.clamp(128 + (at(x + 1, y, k) - at(x - 1, y, k)) * .9, 0, 255); d[i + o + 1] = G.clamp(128 + (at(x, y + 1, k) - at(x, y - 1, k)) * .9, 0, 255); }); } gra = new THREE.DataTexture(d, N, N); gra.wrapS = gra.wrapT = THREE.RepeatWrapping; gra.magFilter = THREE.LinearFilter; gra.minFilter = THREE.LinearMipmapLinearFilter; gra.generateMipmaps = true; gra.needsUpdate = true; return gra; };
  G.bodyMat = ({ rim = .5, ghost, prop } = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide, envMap: G.envMap || null, envMapIntensity: 1 }), fino = !(G.opt && G.opt.detalhe === false);
    if (ghost) { m.transparent = true; m.opacity = .8; } m.detail = on => { if (!!m.defines.FINO === on) return; if (on) m.defines.FINO = 1; else delete m.defines.FINO; m.needsUpdate = true; }; if (fino) m.defines.FINO = 1; if (ghost) m.defines.FANTASMA = 1; if (prop) { m.defines.PROP = 1; m.envMapIntensity = .8; }
    m.onBeforeCompile = s => {
      s.uniforms.uDet = { value: detail() }; s.uniforms.uGra = { value: slopes() }; s.uniforms.uRim = { value: rim }; if (prop) s.uniforms.uHero = G.envU.hero;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM;varying vec4 vM;varying vec3 vBP;varying vec3 vBN;varying vec3 vTX;varying vec3 vTY;').replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>\n#ifdef USE_SKINNING\nmat3 bm=normalMatrix*mat3(skinMatrix);vTX=bm[0];vTY=bm[1];\n#else\nmat3 bm=normalMatrix;\n#ifdef USE_INSTANCING\nbm=bm*mat3(instanceMatrix);\n#endif\nvTX=bm[0];vTY=bm[1];\n#endif`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM;vBP=position;vBN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#ifdef PROP\n' + (prop ? G.SEE.head : '') + '\n#endif\nvarying vec4 vM;varying vec3 vBP;varying vec3 vBN;varying vec3 vTX;varying vec3 vTY;uniform sampler2D uDet;uniform sampler2D uGra;uniform float uRim;float elo(vec2 u){u.x+=.5*mod(floor(u.y),2.);return smoothstep(.2,.02,abs(length(fract(u)-.5)-.36));}')
        .replace('#include <color_fragment>', `${prop ? G.SEE.body : ''}
          #include <color_fragment>
          float bR=0.; vec3 gO=vec3(0.); diffuseColor.rgb*=1.-.8*min(vM.w,1.);
          #ifndef FINO
          if(vM.z>7.5)diffuseColor.rgb*=.74;
          #endif
          #ifdef FINO
          { int k=int(vM.z+.5); vec3 w=abs(vBN); int ax=w.x>w.y&&w.x>w.z?0:w.y>w.z?1:2; // um só plano de projeção: três custavam o triplo
            vec3 px=dFdx(vBP),py=dFdy(vBP); vec2 uv=ax==0?vBP.zy:ax==1?vBP.xz:vBP.xy; float lod=.5*log2(max(dot(px,px),dot(py,py)))+7.6; // nível calculado à mão: não deixa costuras onde o plano muda e é bem mais leve
            #define TRI(s) textureLod(uDet,uv*s,lod+log2(float(s)))
            #define DEC(s,q) { vec2 d=textureLod(uGra,uv*s,lod+log2(float(s))).q-.502; gO+=ax==0?vec3(0.,d.y,d.x):ax==1?vec3(d.x,0.,d.y):vec3(d,0.); }
            vec4 a=TRI(1.7); float g=a.r-.5;
            if(k==1){ DEC(4.3,ba) DEC(1.3,rg) gO*=.55; diffuseColor.rgb*=.72+a.r*.56; bR=g*.1; }
            else if(k==2){ vec4 b=TRI(2.6); DEC(2.6,rg) gO*=1.1; diffuseColor.rgb*=.58+a.r*.66+b.g*.2; bR=(b.g-.5)*.3+g*.35; }
            else if(k==3){ vec4 b=TRI(1.1); DEC(.9,rg) gO*=.3; diffuseColor.rgb*=.66+a.r*.62+b.b*.22; bR=g*.5+b.b*.16; }
            else if(k==4){ vec4 b=TRI(3.); DEC(3.,rg) gO*=.28; diffuseColor.rgb*=.93+g*.2; diffuseColor.r*=1.+g*.12; bR=(b.g-.5)*.16; }
            else if(k==5){ vec4 b=TRI(2.); DEC(2.,rg) gO*=.9; diffuseColor.rgb*=.6+a.r*.62+b.g*.18-b.b*.3; }
            else if(k==6){ vec2 u=(abs(vBN.x)>.65?vBP.zy:vBP.xy)*30.; float fa=clamp(fwidth(u.y)*1.8-.25,0.,1.),r0=elo(u); vec2 dd=vec2(elo(u+vec2(.08,0.))-r0,elo(u+vec2(0.,.08))-r0)*(1.-fa)*.8; gO=abs(vBN.x)>.65?vec3(0.,dd.y,dd.x):vec3(dd,0.); diffuseColor.rgb*=.3+mix(r0,.5,fa)*.95; }
            else if(k==8){ vec4 b=TRI(1.2),c=TRI(.31); DEC(1.2,rg) gO*=1.5; diffuseColor.rgb*=(.5+a.r*.55+b.g*.35)*(1.-b.b*.35)*(.6+c.r*.8); bR=(b.g-.5)*.25; }
            else if(k==7){ vec2 u=vec2((vBP.x+vBP.z)*5.,vBP.y*.7); vec4 b=texture2D(uDet,u); float d=texture2D(uGra,u).r-.502; gO=vec3(d,0.,d)*1.3; diffuseColor.rgb*=.5+b.g*.85+g*.3; }
          }
          #endif`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vM.x+bR,.06,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y;')
        .replace('#include <normal_fragment_maps>', `
          #ifdef FINO
          { vec3 X=normalize(vTX),Y=normalize(vTY),Z=normalize(cross(vTX,vTY)); vec3 gv=(X*gO.x+Y*gO.y+Z*gO.z)*clamp(1.6-length(vViewPosition)*.02,.4,1.); normal=normalize(normal-(gv-dot(gv,normal)*normal)); }
          #endif`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor*(.25+vColor)*vM.w*1.5*diffuse;')
        .replace('#include <opaque_fragment>', `float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);outgoingLight+=(diffuseColor.rgb*.8+.05)*fr*uRim;
          #ifdef FANTASMA
          diffuseColor.a*=clamp(.35+fr*1.3+vM.w,0.,1.); outgoingLight+=diffuseColor.rgb*fr*1.6;
          #endif
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => prop ? 'adereco' : 'corpo'; return m;
  };
  // o que o metal reflete: uma sala escura com fogo de um lado e luar do outro
  G.makeEnv = ren => {
    const s = new THREE.Scene(), B = (c, k, x, y, z, w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); o.position.set(x, y, z); s.add(o); };
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.MeshBasicMaterial({ color: 0x24202a, side: THREE.BackSide }))); B(0x3a2c20, 1, 0, -8, 0, 30, 1, 30); B(0xffb070, 7, 9, 2, 6, 3, 7, 6); B(0x9ab8ff, 5, -10, 4, 2, 2, 8, 8); B(0xfff0dc, 9, 0, 11, 4, 9, 1, 5); B(0x8090c0, 2.5, 0, 3, -12, 14, 5, 1);
    const g = new THREE.PMREMGenerator(ren), t = g.fromScene(s, .035).texture; g.dispose(); s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); return t;
  };

  // ------------------------------------------------------------ esqueleto
  const PAR = { espinha: 'anca', peito: 'espinha', pescoco: 'peito', cabeca: 'pescoco', bracoL: 'peito', anteL: 'bracoL', maoL: 'anteL', armaL: 'maoL', bracoR: 'peito', anteR: 'bracoR', maoR: 'anteR', armaR: 'maoR', coxaL: 'anca', canelaL: 'coxaL', peL: 'canelaL', coxaR: 'anca', canelaR: 'coxaR', peR: 'canelaR', capa0: 'peito', capa1: 'capa0', capa2: 'capa1', cauda: 'cabeca' }, ORDER = ['anca', ...Object.keys(PAR)], IX = Object.fromEntries(ORDER.map((n, i) => [n, i]));
  // r: alturas das juntas; sh e th são [x, y] do ombro e da anca. Os braços pendem a direito e olha-se para +z.
  const joints = r => { const J = { anca: [0, r.hip, 0], espinha: [0, r.spine, 0], peito: [0, r.chest, 0], pescoco: [0, r.neck, r.nz || 0], cabeca: [0, r.head, r.hz || r.nz || 0], capa0: [0, r.sh[1] + .02, -(r.cz || .16)], capa1: [0, r.sh[1] - .5, -(r.cz || .16) - .06], capa2: [0, r.sh[1] - .98, -(r.cz || .16) - .12], cauda: [0, r.head + .12, (r.hz || r.nz || 0) - .16] }; for (const [s, k] of [['L', 1], ['R', -1]]) { J['braco' + s] = [r.sh[0] * k, r.sh[1], r.sz || 0]; J['ante' + s] = [r.sh[0] * k, r.el, r.sz || 0]; J['mao' + s] = [r.sh[0] * k, r.wr, r.sz || 0]; J['arma' + s] = [r.sh[0] * k, r.wr - .07, (r.sz || 0) + .02]; J['coxa' + s] = [r.th[0] * k, r.th[1], 0]; J['canela' + s] = [r.th[0] * k, r.kn, 0]; J['pe' + s] = [r.th[0] * k, r.an, 0]; } for (const n in r.J || {}) { const [x, y, z] = r.J[n]; if (/L$/.test(n)) { J[n] = [x, y, z]; J[n.slice(0, -1) + 'R'] = [-x, y, z]; } else J[n] = [x, y, z]; } return J; }; // r.J: juntas fora do sítio, para bichos de quatro patas e asas
  const chain = (list, soft) => (x, y) => { // lista de [osso, y onde começa], de cima para baixo
    let i = 0; while (i < list.length - 1 && y < list[i + 1][1]) i++; const o = [], up = i > 0 ? sm(list[i][1] - soft, list[i][1] + soft, y) : 0, dn = i < list.length - 1 ? 1 - sm(list[i + 1][1] - soft, list[i + 1][1] + soft, y) : 0; o.push([list[i][0], 1 - up - dn]); if (up) o.push([list[i - 1][0], up]); if (dn) o.push([list[i + 1][0], dn]); return o;
  };
  const skins = r => ({
    tronco: chain([['pescoco', 9], ['peito', r.neck], ['espinha', r.chest], ['anca', r.spine]], .07), gola: chain([['cabeca', 9], ['pescoco', r.head], ['peito', r.neck]], .05),
    bracoL: chain([['bracoL', 9], ['anteL', r.el], ['maoL', r.wr]], .055), bracoR: chain([['bracoR', 9], ['anteR', r.el], ['maoR', r.wr]], .055),
    pernaL: chain([['coxaL', 9], ['canelaL', r.kn], ['peL', r.an]], .06), pernaR: chain([['coxaR', 9], ['canelaR', r.kn], ['peR', r.an]], .06),
    capa: chain([['peito', 9], ['capa0', r.sh[1] + .02], ['capa1', r.sh[1] - .5], ['capa2', r.sh[1] - .98]], .16),
    // saias seguem as duas pernas, cada lado mais a sua, e soltam-se da anca à medida que descem
    saia: (x, y) => { const k = sm(r.hip + .02, r.hip - .4, y) * .86, l = sm(-.2, .2, x), b = sm(r.kn + .02, r.an, y) * .45; return [['anca', 1 - k], ['coxaL', k * l * (1 - b)], ['coxaR', k * (1 - l) * (1 - b)], [l > .5 ? 'canelaL' : 'canelaR', k * b]].filter(q => q[1] > .001); }
  });

  // ------------------------------------------------------------ escultor
  G.Sculpt = class {
    constructor(rig) { this.r = rig; const fino = !(G.opt && G.opt.detalhe === false); this.q = rig.q || (rig.tom ? (fino ? .66 : .5) : fino ? .74 : .55); // malha mais leve nos inimigos e em máquinas fracas
      this.J = joints(rig); this.S = skins(rig); this.p = []; this.n = []; this.c = []; this.m = []; this.si = []; this.sw = []; this.i = []; this.flips = false; }
    // junta uma forma. o: c cor ou função, m material, b osso ou nome de pele, at/rot/s, dois (repete no outro lado), duro (arestas vivas)
    add(P, I, o, N) {
      const { c = 0x888888, m = 'liso', b = 'anca', at, rot, s, dois, duro, var: vr = .06 } = o; let pos = P.slice(), nor = N && N.slice(), idx = I;
      if (at || rot || s) { M.compose(V.set(...(at || [0, 0, 0])), Q.setFromEuler(E.set(...(rot || [0, 0, 0]))), Sc.set(...(typeof s === 'number' ? [s, s, s] : s || [1, 1, 1]))); for (let i = 0; i < pos.length; i += 3) { V.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(M); pos[i] = V.x; pos[i + 1] = V.y; pos[i + 2] = V.z; } nor = null; if (M.determinant() < 0) idx = flip(idx); }
      const pre = o.warp && typeof c === 'function' ? pos.slice() : null; if (o.warp) for (let i = 0; i < pos.length; i += 3) { const q = o.warp(pos[i], pos[i + 1], pos[i + 2]); pos[i] = q[0]; pos[i + 1] = q[1]; pos[i + 2] = q[2]; }
      if (duro) { const q = []; for (const k of idx) q.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); pos = q; idx = q.length ? Array.from({ length: q.length / 3 }, (_, i) => i) : []; nor = null; }
      nor = nor || normals(pos, idx); const mt = MT[m], sk = typeof b === 'function' ? b : this.S[b] || (() => [[b, 1]]), base = this.p.length / 3, seed = (this.sd = (this.sd || 0) + 1);
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i], y = pos[i + 1], z = pos[i + 2]; this.p.push(x, y, z); this.n.push(nor[i], nor[i + 1], nor[i + 2]); C.set(typeof c === 'function' ? pre && !duro ? c(pre[i], pre[i + 1], pre[i + 2]) : c(x, y, z) : c); const k = (1 + noise(x * 5 + seed, y * 5, z * 5) * vr * 2) * (this.r.tom && (m === 'pele' || m === 'osso') ? this.r.tom : this.r.tom && m === 'bicho' ? .8 : 1); this.c.push(C.r * k, C.g * k, C.b * k); this.m.push(mt[0], mt[1], mt[2], o.luz ?? mt[3]);
        const w = sk(x, y, z), si = [0, 0, 0, 0], sw = [0, 0, 0, 0]; let t = 0; w.slice(0, 4).forEach(([n, v], j) => { si[j] = IX[n]; sw[j] = v; t += v; }); this.si.push(...si); this.sw.push(...sw.map(v => v / t));
      }
      for (const k of idx) this.i.push(base + k);
      if (dois) { const q = pos.slice(); for (let i = 0; i < q.length; i += 3) q[i] *= -1; const sw = n => n.replace(/L$/, '#').replace(/R$/, 'L').replace(/#$/, 'R'); this.add(q, flip(idx), { c: typeof c === 'function' ? (x, y, z) => c(-x, y, z) : c, m, luz: o.luz, var: vr, b: typeof b === 'function' ? (x, y, z) => b(-x, y, z).map(([n, v]) => [sw(n), v]) : sw(b) }); }
      return this;
    }
    // anéis empilhados em y: [y, rx, rz, x, z, n]. n é o expoente (2 = elipse, 4 = quase caixa). f(ângulo, altura 0..1) mexe no raio.
    loft(R, o = {}) {
      let { seg = 14, sub = 3 } = o; seg = Math.max(6, Math.round(seg * this.q)); sub = Math.max(1, Math.round(sub * this.q)); const { f, arc, th, cap = !o.th, bands = [] } = o, K = []; const at = (j, k) => (R[G.clamp(j, 0, R.length - 1)][k] ?? (k === 5 ? 2 : 0));
      for (let j = 0; j < R.length - 1; j++) for (let q = 0; q < sub; q++) { const t = q / sub; K.push([0, 1, 2, 3, 4, 5].map(k => cat(at(j - 1, k), at(j, k), at(j + 1, k), at(j + 2, k), t))); } K.push([0, 1, 2, 3, 4, 5].map(k => at(R.length - 1, k))); for (const y of bands) { const j = K.findIndex((q, i) => i && (q[0] - y) * (K[i - 1][0] - y) <= 0); if (j > 0) { const a = K[j - 1], b = K[j], d = b[0] - a[0], m = e => a.map((v, k) => v + (b[k] - v) * G.clamp((y + e * Math.sign(d) - a[0]) / d, .001, .999)); K.splice(j, 0, m(-.0015), m(.0015)); } }
      const full = !arc, n = full ? seg : seg + 1, a0 = full ? 0 : arc[0], a1 = full ? TAU : arc[1], P = [], I = [], H = K.length;
      const shell = (off) => { for (let j = 0; j < H; j++) for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / seg, [y, rx, rz, x, z, e] = K[j], g = f ? f(a, j / (H - 1), y) : 1, s = Math.sin(a), c = Math.cos(a), q = 2 / e; P.push(x + Math.sign(s) * Math.abs(s) ** q * (rx * g + off), y, z + Math.sign(c) * Math.abs(c) ** q * (rz * g + off)); } };
      const up = K[H - 1][0] > K[0][0], quad = (a, b, c, d) => up ? I.push(a, b, c, b, d, c) : I.push(a, c, b, b, c, d); shell(0);
      for (let j = 0; j < H - 1; j++) for (let i = 0; i < (full ? seg : n - 1); i++) { const k = (i + 1) % n; quad(j * n + i, j * n + k, (j + 1) * n + i, (j + 1) * n + k); }
      if (full && cap) for (const [j, s] of [[0, 1], [H - 1, 0]]) { const b = P.length / 3; P.push(K[j][3], K[j][0], K[j][4]); for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; (s === (up ? 1 : 0)) ? I.push(b, j * n + k, j * n + i) : I.push(b, j * n + i, j * n + k); } }
      if (th) { const b = P.length / 3; shell(-th); for (let j = 0; j < H - 1; j++) for (let i = 0; i < (full ? seg : n - 1); i++) { const k = (i + 1) % n; quad(b + j * n + k, b + j * n + i, b + (j + 1) * n + k, b + (j + 1) * n + i); } const rim = L => { const e = P.length / 3; for (const q of L) for (const w of [q, q + b]) P.push(P[w * 3], P[w * 3 + 1], P[w * 3 + 2]); for (let q = 0; q < L.length - 1; q++) I.push(e + q * 2, e + q * 2 + 1, e + q * 2 + 2, e + q * 2 + 1, e + q * 2 + 3, e + q * 2 + 2); }; const row = j => Array.from({ length: full ? n + 1 : n }, (_, i) => j * n + i % n); rim(row(0).reverse()); rim(row(H - 1)); if (!full) { rim(Array.from({ length: H }, (_, j) => j * n)); rim(Array.from({ length: H }, (_, j) => (H - 1 - j) * n + n - 1)); } }
      return this.add(P, I, o);
    }
    // tubo por um caminho [[x,y,z,raio,achatar?]...]: chifres, cabelo, correias, cabos
    tube(R, o = {}) {
      let { seg = 7, sub = 4 } = o; seg = Math.max(4, Math.round(seg * this.q)); sub = Math.max(1, Math.round(sub * this.q)); const { up = [0, 0, 1], cap = true } = o, K = [], at = (j, k) => (R[G.clamp(j, 0, R.length - 1)][k] ?? (k === 4 ? 1 : 0));
      for (let j = 0; j < R.length - 1; j++) for (let q = 0; q < sub; q++) K.push([0, 1, 2, 3, 4].map(k => cat(at(j - 1, k), at(j, k), at(j + 1, k), at(j + 2, k), q / sub))); K.push([0, 1, 2, 3, 4].map(k => at(R.length - 1, k)));
      const P = [], I = [], T = new THREE.Vector3(), U = new THREE.Vector3(...up), S = new THREE.Vector3(), H = K.length;
      K.forEach((k, j) => { const a = K[Math.max(0, j - 1)], b = K[Math.min(H - 1, j + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.crossVectors(U, T); if (S.lengthSq() < 1e-4) S.set(1, 0, 0).cross(T); S.normalize(); U.crossVectors(T, S).normalize(); for (let i = 0; i < seg; i++) { const t = i / seg * TAU, x = Math.cos(t) * k[3], y = Math.sin(t) * k[3] * k[4]; P.push(k[0] + S.x * x + U.x * y, k[1] + S.y * x + U.y * y, k[2] + S.z * x + U.z * y); } });
      for (let j = 0; j < H - 1; j++) for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; I.push(j * seg + i, j * seg + k, (j + 1) * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i); }
      if (cap) for (const j of [0, H - 1]) { const b = P.length / 3; P.push(K[j][0], K[j][1], K[j][2]); for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; j ? I.push(b, j * seg + i, j * seg + k) : I.push(b, k, i); } }
      return this.add(P, I, o);
    }
    // bola deformável. bumps: [x, y, z, alcance, força] em coordenadas da esfera unitária
    ball(r, o = {}) {
      let { seg = 14 } = o; seg = Math.max(5, Math.round(seg * this.q)); const { bumps = [], f } = o, h = Math.max(5, Math.round(seg * .7)), P = [], I = [], R = typeof r === 'number' ? [r, r, r] : r;
      for (let j = 0; j <= h; j++) for (let i = 0; i < seg; i++) { const v = j / h * Math.PI, a = i / seg * TAU, x = Math.sin(v) * Math.sin(a), y = -Math.cos(v), z = Math.sin(v) * Math.cos(a); let k = 1; for (const [bx, by, bz, br, bs] of bumps) { const d = ((x - bx) ** 2 + (y - by) ** 2 + (z - bz) ** 2) / (br * br); k += bs * Math.exp(-d * 2.2); } if (f) k *= f(x, y, z); P.push(x * k * R[0], y * k * R[1], z * k * R[2]); }
      for (let j = 0; j < h; j++) for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; if (j) I.push(j * seg + i, j * seg + k, (j + 1) * seg + i); if (j < h - 1) I.push(j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i); }
      return this.add(P, I, o);
    }
    // lâmina ou placa: contorno no plano xy com gume vivo e miolo mais grosso
    blade(out, o = {}) {
      const { t = .03, inn = .7, mid, edge = .004 } = o, n = out.length, cx = mid ? mid[0] : out.reduce((a, p) => a + p[0], 0) / n, cy = mid ? mid[1] : out.reduce((a, p) => a + p[1], 0) / n, P = [], I = [], k = typeof inn === 'number' ? [inn, inn] : inn; let area = 0; out.forEach((p, i) => { const q = out[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }); const L = area < 0 ? [...out].reverse() : out;
      for (const s of [1, -1]) { for (const p of L) P.push(p[0], p[1], edge * s); for (const p of L) P.push(cx + (p[0] - cx) * k[0], cy + (p[1] - cy) * k[1], t * s); }
      const tri = THREE.ShapeUtils.triangulateShape(L.map(p => new THREE.Vector2(cx + (p[0] - cx) * k[0], cy + (p[1] - cy) * k[1])), []);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(i, j, n + i, j, n + j, n + i); const b = 2 * n; I.push(b + j, b + i, b + n + i, b + j, b + n + i, b + n + j); I.push(b + i, b + j, i, b + j, j, i); } for (const [a, b, c] of tri) { I.push(n + a, n + b, n + c, 3 * n + c, 3 * n + b, 3 * n + a); }
      return this.add(P, I, { duro: true, ...o });
    }
    // bloco de pedra com as arestas partidas; jit entorta-o
    bloco(w, h, d, o = {}) {
      const { ch = .04, jit = 0 } = o, H = [w / 2, h / 2, d / 2], P = [], I = [], id = {}, sd = (this.sd || 0) * 7.3, J = (x, y, z, k) => jit ? noise(x * 3 + sd + k * 9, y * 3 + sd, z * 3 - k * 5) * jit : 0, face = (...v) => { let nx = 0, ny = 0, nz = 0; for (const q of v) { nx += P[q * 3]; ny += P[q * 3 + 1]; nz += P[q * 3 + 2]; } const [a, b, c] = v.map(q => q * 3), ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], s = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz > 0; for (let i = 1; i < v.length - 1; i++) s ? I.push(v[0], v[i], v[i + 1]) : I.push(v[0], v[i + 1], v[i]); };
      const S = [-1, 1], key = (a, x, y, z) => a + ',' + x + ',' + y + ',' + z; for (const x of S) for (const y of S) for (const z of S) for (let a = 0; a < 3; a++) { id[key(a, x, y, z)] = P.length / 3; const s = [x, y, z], p = s.map((v, k) => v * (H[k] - (k === a ? 0 : ch))); P.push(p[0] + J(x, y, z, 0), p[1] + J(x, y, z, 1), p[2] + J(x, y, z, 2)); }
      for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3, v = (f, s, t, u) => { const q = [0, 0, 0]; q[a] = s; q[b] = t; q[c] = u; return id[key(f, ...q)]; }; for (const s of S) face(v(a, s, -1, -1), v(a, s, 1, -1), v(a, s, 1, 1), v(a, s, -1, 1)); for (const t of S) for (const u of S) face(v(b, -1, t, u), v(b, 1, t, u), v(c, 1, t, u), v(c, -1, t, u)); }
      for (const x of S) for (const y of S) for (const z of S) face(id[key(0, x, y, z)], id[key(1, x, y, z)], id[key(2, x, y, z)]); return this.add(P, I, { duro: true, m: 'pedra', ...o });
    }
    geo(g, o = {}) { if (!g.index) { const n = g.attributes.position.count; g.setIndex(Array.from({ length: n }, (_, i) => i)); } const p = [...g.attributes.position.array], i = [...g.index.array], n = [...g.attributes.normal.array]; g.dispose(); return this.add(p, i, o, n); }
    cyl(r0, r1, h, o = {}) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, o.seg || 10, 1), o); }
    ring(r, w, o = {}) { return this.geo(new THREE.TorusGeometry(r, w, o.v || 6, o.seg || 20, o.arc || TAU), o); }
    box(x, y, z, o = {}) { return this.geo(new THREE.BoxGeometry(x, y, z), o); }
    gem(r, o = {}) { return this.geo(new THREE.OctahedronGeometry(1, 0), { duro: true, m: 'gema', ...o, s: typeof r === 'number' ? [r, r * 1.4, r] : r }); }

    // sombra de contacto: conta quanta matéria há à frente de cada vértice e escurece as pregas
    build() {
      const n = this.p.length / 3, P = this.p, N = this.n, k = 14, occ = new Set(), key = (x, y, z) => ((Math.round(x * k) + 512) << 20) | ((Math.round(y * k) + 512) << 10) | (Math.round(z * k) + 512);
      for (let t = 0; t < this.i.length; t += 3) { const [a, b, c] = [this.i[t] * 3, this.i[t + 1] * 3, this.i[t + 2] * 3]; occ.add(key((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)); occ.add(key((P[a] + P[b]) / 2, (P[a + 1] + P[b + 1]) / 2, (P[a + 2] + P[b + 2]) / 2)); }
      const T = [[0, 0], [.7, 0], [-.7, 0], [0, .7], [0, -.7]];
      for (let v = 0; v < n; v++) { const i = v * 3, nx = N[i], ny = N[i + 1], nz = N[i + 2]; let tx = Math.abs(ny) < .9 ? nz : 0, ty = Math.abs(ny) < .9 ? 0 : -nz, tz = Math.abs(ny) < .9 ? -nx : ny; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx; let o = 0; for (const [a, b] of T) for (const d of [.13, .22, .34]) if (occ.has(key(P[i] + (nx + tx * a + bx * b) * d, P[i + 1] + (ny + ty * a + by * b) * d, P[i + 2] + (nz + tz * a + bz * b) * d))) { o += .4 - d; break; } const lit = this.m[v * 4 + 3]; let q = 1 - Math.min(.62, o * .5) * (1 - Math.min(1, lit)); q *= .72 + .28 * sm(-.7, .4, ny) ; this.c[i] *= q; this.c[i + 1] *= q; this.c[i + 2] *= q; }
      const g = new THREE.BufferGeometry(), F = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); F('position', P, 3); F('normal', N, 3); F('color', this.c, 3); F('aM', this.m, 4); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.si, 4)); F('skinWeight', this.sw, 4); g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.5; return { g, J: this.J, r: this.r };
    }
  };
  // adereço: esculpe-se como um boneco, mas sai sem ossos, pronto a repetir às dezenas
  const PRIG = { hip: 1, spine: 1, chest: 1, neck: 1, head: 1, sh: [0, 1], el: 1, wr: 1, th: [0, 1], kn: 1, an: 0 };
  G.sculptProp = fn => { const S = new G.Sculpt({ ...PRIG, q: G.opt.detalhe === false ? .5 : .7 }); fn(S); const { g } = S.build(); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); return g; };
  const flip = I => { const o = []; for (let i = 0; i < I.length; i += 3) o.push(I[i], I[i + 2], I[i + 1]); return o; };
  const cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  // normais suaves; vértices no mesmo sítio (costuras, polos) partilham a normal
  const normals = (P, I) => {
    const N = new Array(P.length).fill(0); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N;
  };
  Object.assign(G, { sm, noise3: noise, BONES: ORDER, boneParent: PAR });

  // monta o boneco: ossos novos, geometria partilhada
  G.rigUp = ({ g, J, r }, { shadow, rim, ghost, own } = {}) => {
    const b = {}, list = ORDER.map(n => { const o = new THREE.Bone(); b[n] = o; return o; }), root = new THREE.Group(); root.updateMatrixWorld = function (f) { if (this.visible) THREE.Group.prototype.updateMatrixWorld.call(this, f); }; ORDER.forEach(n => { const p = PAR[n], a = J[n], q = p ? J[p] : [0, 0, 0]; b[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); (p ? b[p] : root).add(b[n]); }); root.updateMatrixWorld(true);
    const mat = G.bodyMat({ rim, ghost }), mesh = new THREE.SkinnedMesh(g, mat); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4()); mesh.castShadow = !!shadow; mesh.boundingSphere = g.boundingSphere.clone(); root.add(mesh); return { root, b, mat, mesh, hip: b.anca, hipY: r.hip, r, own };
  };
})();
