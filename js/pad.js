// Comando: lê os botões, traduz para ações no jogo e navega nos menus sem rato.
// O main.js chama poll() em cada fotograma e apply() quando o jogo está a correr.
(() => {
  const $ = s => document.querySelector(s), g = G.game, U = G.ui, O = G.opt, P = G.pad = { on: false, blocked: false };
  const NAMES = [
    ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Vista', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→', 'Xbox'],
    ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→', 'PS'],
    ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3', '↑', '↓', '←', '→', 'Home']];
  const COLORS = [['#7ed957', '#ff6b5e', '#6ab4ff', '#ffd84a'], ['#8fb4ff', '#ff8080', '#f0a0d8', '#6fe0c0'], ['#ebe1cf', '#ebe1cf', '#ebe1cf', '#ebe1cf']];
  let kind = 0, pad = null, b = [], was = [], hits = [], swallow = new Set(), L = [0, 0], R = [0, 0];
  const style = () => O.padIcones ? O.padIcones - 1 : kind;
  P.name = i => i < 0 || i === undefined ? '—' : NAMES[style()][i] || 'Botão ' + (i + 1);
  P.color = i => COLORS[style()][i] || '#ebe1cf';
  P.glyph = i => i < 0 || i === undefined ? '' : `<i class="pg ${i < 4 ? 'rd' : ''}" style="--g:${P.color(i)}">${P.name(i)}</i>`;
  P.key = a => P.glyph(O.pad[a]);

  // ------------------------------------------------------------ que comando e em que estado
  let later = 0; const refresh = () => { U.bar(); U.redraw(); U.draw('opcoes'); };
  const setOn = (v, wait) => { if (P.on === v) return; P.on = v; if (v && document.body.classList.contains('touch')) G.setTouch(false); document.body.classList.toggle('pad', v); if (!v) { unmark(); U.hideTip(); } clearTimeout(later); if (wait) later = setTimeout(refresh, wait); else refresh(); bar(); };
  P.off = () => setOn(false);
  addEventListener('pointerdown', e => { if (e.isTrusted) setOn(false, 400); }, true); // redesenhar já faria o clique perder o botão em que tocou
  addEventListener('keydown', e => { if (e.isTrusted) setOn(false); }, true);
  let drift = 0; addEventListener('pointermove', e => { if (!P.on || !e.isTrusted) return; drift += Math.abs(e.movementX) + Math.abs(e.movementY); if (drift > 24) setOn(false); }, true); // um toque na mesa não chega para sair do modo de comando
  addEventListener('gamepadconnected', e => U.toast(`Comando ligado. ${/steam|xbox|dual|playstation|pro controller/i.test(e.gamepad.id) || e.gamepad.mapping === 'standard' ? '' : 'Se os botões estiverem trocados, muda-os em Opções, Comando.'}`));
  addEventListener('gamepaddisconnected', () => { if (!P.on) return; b = []; was = []; L = [0, 0]; R = [0, 0]; if (g.p && g.p.life > 0 && !U.anyOpen()) U.toggle('opcoes', true); U.toast('O comando desligou-se.', true); setOn(false); });
  const stick = (x, y) => { const l = Math.hypot(x || 0, y || 0), z = O.zonaMorta; if (l < z) return [0, 0]; const k = Math.min(1, (l - z) / (1 - z) * 1.12) / l; return [x * k, y * k]; };
  const find = () => {
    let list; try { list = navigator.getGamepads ? [...navigator.getGamepads()].filter(p => p && p.connected !== false) : []; P.blocked = !navigator.getGamepads; } catch (e) { P.blocked = true; return null; } // a página que nos aloja pode proibir comandos
    return list.find(p => p.buttons.some(x => x.pressed)) || list.find(p => pad && p.index === pad.index) || list.find(p => p.mapping === 'standard') || list[0] || null;
  };
  P.connected = () => !!pad;
  P.rumble = (strong, weak, ms) => { const a = pad && pad.vibrationActuator; if (!P.on || !O.vibrar || !a || !a.playEffect) return; try { const r = a.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong * O.vibrar), weakMagnitude: Math.min(1, weak * O.vibrar) }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* há comandos sem motores */ } };
  const RUM = { hurt: [.7, .3, 140], legend: [.3, .8, 420], set: [.3, .8, 420], roll: [0, .25, 60], bad: [.2, 0, 60] }; G.on('sfx', n => RUM[n] && P.rumble(...RUM[n])); G.on('dead', () => P.rumble(1, 1, 700));

  P.poll = now => {
    const p = find(); hits = []; if (!p) { pad = null; b = was = []; L = R = [0, 0]; return; }
    if (!pad || pad.index !== p.index) was = []; pad = p; kind = /playstation|dualshock|dualsense|054c|wireless controller/i.test(p.id) && !/xbox/i.test(p.id) ? 1 : /nintendo|switch|joy-con|057e|pro controller/i.test(p.id) ? 2 : 0;
    b = p.buttons.map(x => x.pressed || x.value > .4); b.forEach((v, i) => { if (v && !was[i]) hits.push(i); if (!v) swallow.delete(i); }); was = b; L = stick(p.axes[0], p.axes[1]); R = stick(p.axes[2], p.axes[3]);
    const act = hits.length || Math.hypot(...L) > .5 || Math.hypot(...R) > .5, lay = layer();
    if (act && !P.on) { drift = 0; setOn(true); if (!document.hasFocus()) window.focus(); if (lay) { hits.forEach(i => swallow.add(i)); hits = []; } }
    if (!P.on) return; if (hits.length) { drift = 0; G.audio.start(); }
    if (U.padListen) { if (hits.length) { const i = hits[0]; swallow.add(i); U.padBind(i); hits = []; } return; }
    if (lay) { nav(lay, now); b.forEach((v, i) => v && swallow.add(i)); bar(); } else { if (cur) { unmark(); saved = {}; } id = ''; bar(); }
  };
  const down = a => { const i = O.pad[a]; return i >= 0 && !!b[i] && !swallow.has(i); };
  P.holding = a => P.on && !U.anyOpen() && down(a);

  // ------------------------------------------------------------ em jogo
  let pick = 0;
  P.apply = (n, now) => {
    if (!P.on) return; n.pad = true; if (layer()) return; if (L[0] || L[1]) { n.dx = L[0]; n.dz = L[1]; }
    if (Math.hypot(...R) > .3) { n.aim = R.map(v => v / Math.hypot(...R)); }
    for (let i = 0; i < 6; i++) if (down('h' + (i + 1))) n.held[i] = 1;
    for (const a in G.acts) if (hits.includes(O.pad[a]) && down(a)) { if (a === 'interagir') pick = now + 350; G.acts[a](); if (!g.p || layer()) return; }
    if (down('interagir') && now > pick && !g.p.goal) { pick = now + 120; g.interact(true); }
  };
  // com o manípulo direito, prende-se ao inimigo mais perto dessa direção
  P.aimed = n => { if (!O.ajudaMira) return null; let best = null, bs = .9; const p = g.p; for (const m of g.z.mons) { if (m.hp <= 0) continue; const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > 16) continue; const c = (dx * n.aim[0] + dz * n.aim[1]) / d, s = c - d * .004; if (c > .9 && s > bs - .06 && (!best || s > bs) && G.sight(g.z.map, p.x, p.z, m.x, m.z)) { bs = s; best = m; } } return best; };

  // ------------------------------------------------------------ nos menus
  let cur = null, key = '', at = null, id = '', saved = {}, rep = null, wait = false;
  const layer = () => { const d = $('#death'); if (!d.hidden) return { id: 'morte', root: d }; if (!$('#tip').hidden && $('#tip').classList.contains('pin')) return { id: 'dica', root: $('#tip') }; if (U.anyOpen()) return { id: 'p:' + Object.keys(U.open).join(), root: $('#panels') }; const m = $('#menu'); return m.hidden ? null : { id: 'menu', root: m }; };
  const all = lay => [...lay.root.querySelectorAll('button,input,select')].filter(e => !e.disabled && !e.classList.contains('cl') && e.offsetParent !== null);
  const keyOf = e => (e.closest('.pn') ? e.closest('.pn').dataset.n : '') + '|' + e.id + '|' + ['i', 'o', 'g', 'a', 'k', 'n', 's', 'p', 'r', 'o2', 'm', 'c', 't'].map(k => e.dataset[k] || '').join('|');
  const mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  const unmark = () => { if (cur) cur.classList.remove('pf'); cur = null; };
  const mark = (e, quiet) => {
    if (!e) return; const same = e === cur; if (cur && !same) cur.classList.remove('pf'); cur = e; e.classList.add('pf'); key = saved[id] = keyOf(e); if (document.activeElement && document.activeElement !== e && document.activeElement !== document.body) document.activeElement.blur();
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); at = mid(e.getBoundingClientRect()); if (!same && !quiet) G.emit('sfx', 'hover'); if (e.closest('#panels')) e.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
  };
  const first = lay => {
    const r = lay.root, q = s => [...r.querySelectorAll(s)].find(e => !e.disabled && e.offsetParent !== null), n = Object.keys(U.open).find(k => k !== 'inventario') || 'inventario';
    if (lay.id === 'menu') return q('.ch') || q('.cl1.s') || q('.btn'); if (lay.id === 'morte') return q('.btn.main'); if (lay.id[0] !== 'p') return q('.btn'); // na morte espera-se por Levantar, para um A apressado não sair da fenda
   
    return ({ inventario: () => q('[data-a=especial]') || q('[data-a=legacy]') || q('.grid .it.new') || q('.doll .it'), habilidades: () => q('[data-a=need]') || q('.sk1.s'), mapa: () => q('[data-a=back]') || q('.rt'), especial: () => q('.nd.can') || q('[data-a=spec]') || q('.nd:not(:disabled)'), historia: () => q('[data-a=hesc]') || q('[data-a=back]') || q('.cap.ja .btn') || q('[data-a=hgo]'), builds: () => q('[data-a=bwear]') || q('[data-a=bsave]'), opcoes: () => q('.op button,.op select,.op input') }[n] || (() => q(`.pn[data-n=${n}] .bd button`)))() || all(lay)[0];
  };
  // vizinho mais próximo na direção pedida; dentro do mesmo painel sempre que houver um
  const step = (lay, dx, dy) => {
    const box = e => (e.closest('.setb') || e).getBoundingClientRect(); // num conjunto a linha toda conta como o botão dela
    const a = box(cur), [ax, ay] = mid(a), pn = cur.closest('.pn'), L = all(lay).filter(e => e !== cur); let best = null, bs = 1e9;
    for (const e of L) {
      const r = box(e), far = e.closest('.pn') !== pn; if (far) { if (dy) continue; const v = e.closest('.bd'), w = v && v.getBoundingClientRect(); if (w && (r.bottom < w.top || r.top > w.bottom)) continue; }
      const al = dx ? (dx > 0 ? r.left - a.right : a.left - r.right) : dy > 0 ? r.top - a.bottom : a.top - r.bottom; if (al < -Math.min(dx ? a.width : a.height, dx ? r.width : r.height) * .5) continue; const [x, y] = mid(r); if ((x - ax) * dx + (y - ay) * dy < 2) continue;
      const gap = dx ? Math.max(0, r.top - a.bottom + 4, a.top - r.bottom + 4) : Math.max(0, r.left - a.right + 4, a.left - r.right + 4), off = dx ? Math.abs(y - ay) : Math.abs(x - ax); if (dx && gap > 0 && !far && r.height < 200) continue;
      const s = Math.max(0, al) + gap * 2 + off * .3 + (far ? 1e4 : 0); if (s < bs) { bs = s; best = e; }
    }
    if (best) mark(best); else if (dy) { const bd = cur.closest('.bd,.side'); if (bd) bd.scrollTop += dy * 160; }
  };
  const value = d => { // barras e listas mudam para os lados
    if (cur.tagName === 'SELECT') { const n = cur.options.length; cur.selectedIndex = (cur.selectedIndex + d + n) % n; } else { const s = +cur.step * Math.max(1, Math.round((cur.max - cur.min) / cur.step / 20)); cur.value = +cur.value + d * s; }
    G.emit('sfx', 'ui'); cur.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const MAIN = () => ['inventario', 'habilidades', 'passivas', ...(g.hero.level >= G.SPEC_LEVELS[0] ? ['especial'] : []), 'personagem'];
  const shoulder = (lay, d) => {
    const o = U.open, click = s => { const e = document.querySelector(s); if (e && !e.disabled) e.click(); }; if (o.opcoes) { const t = [...o.opcoes.querySelectorAll('.tabs button')], i = t.findIndex(e => e.classList.contains('s')); t[(i + d + t.length) % t.length].click(); mark(first(lay), true); return; }
    if (o.mapa) return click(`[data-a="t${d > 0 ? '+' : '-'}"]`);
    const k = Object.keys(o); if (k.length > 1 && !k.includes('passivas') && cur) { const e = all(lay).filter(e => e.closest('.pn') !== cur.closest('.pn')), vis = e.filter(x => x.closest('.bd') && x.getBoundingClientRect().top >= x.closest('.bd').getBoundingClientRect().top), v = vis.find(x => x.classList.contains('it')) || vis[0]; return mark(v || e[0]); }
    const M = MAIN(), i = M.findIndex(n => o[n]); if (i >= 0) { U.closeAll(); U.toggle(M[(i + d + M.length) % M.length], true); }
  };
  const back = lay => {
    if (lay.id === 'dica') return U.hideTip(true); if (lay.id === 'menu') { const e = $('#menu [data-m=list]'); if (e) e.click(); return; } if (lay.id === 'morte') return;
    if (U.armed) { U.armed = null; U.draw('inventario'); return; } G.emit('sfx', 'ui'); U.closeAll();
  };
  const dir = now => { // a primeira vez é logo, depois repete enquanto se segura
    let x = 0, y = 0; if (b[14]) x = -1; else if (b[15]) x = 1; else if (b[12]) y = -1; else if (b[13]) y = 1; else if (Math.hypot(...L) > .55) { if (Math.abs(L[0]) > Math.abs(L[1])) x = Math.sign(L[0]); else y = Math.sign(L[1]); }
    if (!x && !y) { rep = null; wait = false; return null; } if (wait) return null; const k = x + ',' + y; if (!rep || rep.k !== k) { rep = { k, t: now + 340 }; return [x, y]; } if (now < rep.t) return null; rep.t = now + 95; return [x, y];
  };
  const nav = (lay, now) => {
    const hit = i => hits.includes(i) && !swallow.has(i);
    if (id !== lay.id) { if (cur) cur.classList.remove('pf'); cur = null; const old = saved[lay.id]; id = lay.id; wait = true; if (lay.id !== 'p:passivas') { const e = old && all(lay).find(e => keyOf(e) === old); mark(e || first(lay), true); } else U.tree.focus(); }
    if ((hit(9) || hit(8)) && lay.id[0] === 'p') return U.closeAll();
    if (hit(1)) return back(lay); if (hit(4)) return shoulder(lay, -1); if (hit(5)) return shoulder(lay, 1);
    if (lay.id === 'p:passivas') { const d = dir(now), T = U.tree; if (d) T.move(...d); if (R[0] || R[1]) T.pan(-R[0] * 14, -R[1] * 14); if (b[7]) T.zoom(1.025); if (b[6]) T.zoom(1 / 1.025); if (hit(0)) T.act(); if (hit(3)) T.reset(); return; }
    if (cur && !cur.isConnected || cur && cur.disabled || !cur) { const L = all(lay); let e = L.find(e => keyOf(e) === key); if (!e && at && L.length && id !== 'morte') { e = L.map(e => { const m = mid(e.getBoundingClientRect()); return [Math.hypot(m[0] - at[0], m[1] - at[1]), e]; }).sort((a, b) => a[0] - b[0])[0][1]; } if (cur) cur.classList.remove('pf'); cur = null; mark(e || first(lay), true); if (!cur) return; }
    const sc = Math.abs(R[1]) > .15 && (lay.id === 'dica' ? lay.root : cur.closest('.bd,.side')); if (sc) sc.scrollTop += R[1] * 16;
    const d = dir(now); if (d) { if (d[0] && (cur.type === 'range' || cur.tagName === 'SELECT')) value(d[0]); else step(lay, ...d); }
    if (hit(2) && cur.dataset.i) return void cur.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    if (hit(0)) { if (cur.tagName === 'SELECT') value(1); else if (cur.type === 'text' || cur.type === 'search') { const e = cur; e.focus(); } else if (cur.type !== 'range') cur.click(); }
  };

  // ------------------------------------------------------------ legenda no fundo do ecrã
  let last = '';
  const bar = () => {
    const el = $('#padbar'), lay = P.on && layer(), G1 = (i, t, j) => `<span>${P.glyph(i)}${P.glyph(j)}${t}</span>`; let h = '';
    if (lay) { const o = U.open; h = lay.id === 'p:passivas' ? G1(0, 'Gastar ou devolver') + G1(6, 'Afastar, aproximar', 7) + G1(3, 'Repor tudo') : G1(0, U.armed ? 'Usar no item' : 'Escolher') + (o.inventario && lay.id !== 'dica' ? G1(2, o.loja ? 'Vender' : o.bau ? 'Mover' : o.relicario ? 'Extrair ou equipar' : 'Equipar') : ''); if (lay.id !== 'morte' && !(lay.id === 'menu' && !$('#menu [data-m=list]'))) h += G1(1, lay.id === 'dica' || U.armed ? 'Cancelar' : lay.id === 'menu' ? 'Voltar' : 'Fechar'); if (lay.id[0] === 'p') h += G1(4, o.opcoes ? 'Separador' : o.mapa ? 'Escalão' : 'Outro painel', 5); }
    if (h !== last) { last = h; el.innerHTML = h; el.hidden = !h; document.body.classList.toggle('padui', !!h); }
  };
  P.bar = bar;
})();
