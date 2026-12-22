// Som todo sintetizado: não há ficheiros de áudio. Arranca no primeiro toque ou tecla.
(() => {
  let ac, master, sfx, mus, noiseBuf, last = {}; const A = G.audio = {};
  A.start = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; } const K = globalThis.AudioContext || globalThis.webkitAudioContext; if (!K) return; ac = new K();
    master = ac.createGain(); const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination); sfx = ac.createGain(); mus = ac.createGain(); sfx.connect(master);
    const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const rv = ac.createConvolver(), wet = ac.createGain(); rv.buffer = ir; wet.gain.value = .28; sfx.connect(rv); mus.connect(rv); mus.connect(master); rv.connect(wet); wet.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const n = noiseBuf.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1; A.levels(); music();
  };
  A.levels = mute => { if (!ac) return; const o = G.opt; master.gain.setTargetAtTime(mute && o.fundo ? 0 : o.geral, ac.currentTime, .05); sfx.gain.value = o.efeitos; mus.gain.value = o.musica * .55; };
  const env = (g, t, a, v, d) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  const tone = (f0, f1, d, v = .2, type = 'sine', at = 0, out = sfx, a = .005) => { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); env(g, t, a, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + a + .05); };
  const noise = (f0, f1, d, v = .2, q = 1, type = 'bandpass', at = 0) => { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); env(g, t, .004, v, d); s.connect(b); b.connect(g); g.connect(sfx); s.start(t, Math.random()); s.stop(t + d + .1); };
  const r = (a, b) => G.rand(a, b), bell = (f, at, v = .1, d = 1.6, out) => { tone(f, f, d, v, 'sine', at, out); tone(f * 2.76, f * 2.76, d * .5, v * .35, 'sine', at, out); };
  const S = {
    cast_melee: () => { noise(900, 300, .16, .3, .8); tone(150, 60, .12, .25); }, cast_bow: () => { noise(2600, 900, .08, .16, 2); tone(420, 180, .09, .12, 'triangle'); },
    cast_fogo: () => { noise(500, 1500, .3, .24, .7); tone(110, 60, .25, .2, 'sawtooth'); }, cast_gelo: () => { for (let i = 0; i < 4; i++) tone(r(1400, 3200), r(900, 1300), .25, .05, 'triangle', i * .03); noise(5000, 2500, .25, .1, 3); }, cast_raio: () => { noise(3500, 600, .14, .22, 1.2); tone(r(700, 1100), 90, .12, .12, 'square'); }, cast_util: () => { tone(300, 900, .25, .12, 'triangle'); noise(800, 3000, .25, .12, 1); },
    boom: () => { tone(120, 32, .5, .5); noise(900, 80, .5, .4, .5, 'lowpass'); }, die: () => { noise(r(500, 800), 120, .22, .22, .8); tone(r(120, 190), 50, .2, .14, 'sawtooth'); }, boss: () => { tone(90, 24, 1.6, .5, 'sawtooth'); noise(700, 50, 1.6, .5, .4, 'lowpass'); },
    hurt: () => { tone(190, 90, .13, .22, 'square'); noise(700, 200, .1, .2); }, block: () => { tone(900, 700, .1, .12, 'square'); noise(3000, 2000, .1, .15, 4); }, death: () => { [220, 175, 147, 110].forEach((f, i) => tone(f, f * .97, 1.2, .14, 'sawtooth', i * .28)); },
    roll: () => noise(400, 1400, .22, .16, .8), flask: () => { for (let i = 0; i < 4; i++) tone(300 + i * 90, 420 + i * 120, .08, .12, 'sine', i * .06); }, gold: () => { bell(r(2000, 2600), 0, .035, .2); bell(r(2600, 3200), .05, .03, .2); }, pick: () => { noise(600, 250, .08, .2); tone(260, 200, .07, .1, 'triangle'); },
    drop: () => { tone(500, 260, .08, .08, 'triangle'); }, orbdrop: () => bell(1250, 0, .06, .6), orb: () => { bell(880, 0, .07, .5); bell(1320, .07, .06, .6); }, urn: () => { noise(3000, 900, .16, .2, 1.5); },
    legend: () => { [294, 440, 587, 880].forEach((f, i) => bell(f, i * .09, .14, 2.2)); tone(73, 73, 1.8, .3, 'triangle'); }, set: () => { [330, 494, 659, 988].forEach((f, i) => bell(f, i * .09, .14, 2.2)); tone(82, 82, 1.8, .3, 'triangle'); },
    level: () => { [294, 370, 440, 587, 740].forEach((f, i) => tone(f, f, .9, .12, 'triangle', i * .08)); noise(400, 5000, .8, .1, .6); }, horn: () => { [73, 110, 147].forEach(f => tone(f, f * .98, 2.2, .17, 'sawtooth', 0, sfx, .2)); }, shrine: () => { [440, 554, 659].forEach((f, i) => bell(f, i * .06, .1, 1.4)); }, chest: () => { noise(300, 120, .3, .25); bell(660, .15, .08, .8); },
    hover: () => tone(620, 560, .025, .03, 'triangle'), ui: () => tone(420, 360, .04, .06, 'triangle'), open: () => noise(500, 900, .1, .1, 1), equip: () => { noise(1800, 700, .12, .18, 2); tone(220, 160, .1, .14, 'triangle'); }, craft: () => { bell(r(900, 1300), 0, .1, .7); noise(3000, 6000, .3, .07, 2); }, bad: () => tone(140, 110, .16, .14, 'square'), alloc: () => { bell(523, 0, .09, .8); bell(784, .06, .07, .9); }
  };
  const GAP = { die: .05, boom: .06, hurt: .12, cast_melee: .07, cast_fogo: .07, cast_gelo: .08, cast_raio: .06, cast_bow: .05, gold: .05, block: .1, drop: .05 };
  A.play = n => { if (!ac || ac.state !== 'running' || !S[n]) return; const t = ac.currentTime; if (last[n] && t - last[n] < (GAP[n] || .02)) return; last[n] = t; S[n](); };
  // Música: um bordão em ré menor, sinos esparsos, e um tambor que só entra quando há luta.
  A.tension = 0; const SC = [147, 165, 175, 220, 233, 294, 349, 440];
  function music() {
    let step = 0; const tick = () => {
      if (ac.state === 'running' && G.opt.musica > 0) {
        const T = A.tension; if (step % 16 === 0) { const f = [73.4, 73.4, 58.3, 65.4][(step / 16) % 4]; tone(f, f, 7.5, .22, 'triangle', 0, mus, 1.6); tone(f * 1.5, f * 1.498, 7, .07, 'sawtooth', 0, mus, 2.4); tone(f * 2.005, f * 2, 7, .06, 'triangle', 0, mus, 2); }
        if (Math.random() < .16 + T * .1) { const f = G.pick(SC); bell(f * (Math.random() < .3 ? 2 : 1), r(0, .1), .045, 3, mus); } if (T > .2 && step % 4 === 0) tone(70, 38, .4, .34 * T, 'sine', 0, mus); if (T > .5 && step % 4 === 3) tone(95, 50, .22, .2 * T, 'sine', 0, mus); if (T > .8 && step % 2 === 1) tone(160, 110, .08, .07 * T, 'square', 0, mus);
      } step++; setTimeout(tick, 440 - A.tension * 110);
    }; tick();
  }
  G.on('sfx', A.play);
})();
