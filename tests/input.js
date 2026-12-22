// Rato, teclado, trocar teclas, gravar e morrer, com eventos reais do browser: node tests/input.js
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack.split('\n').slice(0, 3).join('\n')));
  const url = 'file://' + path.resolve(__dirname, '../index.html'), ok = m => console.log('ok   ' + m), ev = (f, a) => p.evaluate(f, a), wait = ms => p.waitForTimeout(ms);
  const pos = () => ev(() => [G.game.p.x, G.game.p.z]), dist = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]);
  await p.addInitScript(() => { if (!localStorage['cinza-eterna.opcoes']) localStorage['cinza-eterna.opcoes'] = JSON.stringify({ qualidade: 0, res: .5, sombras: 0, luzes: 0, particulas: .4, detalhe: false }); });
  const load = async () => { await p.goto(url); await p.waitForSelector('#menu .side'); await wait(600); };
  await load();
  await p.click('[data-c=cacadora]'); await p.fill('#m-name', 'Teste'); await p.click('[data-m=create]'); await p.waitForFunction(() => G.game.p); await wait(500);
  let a = await pos(); await p.mouse.click(620, 330); await wait(1200); let c = await pos(); assert(dist(a, c) > .8, 'clicar não andou'); ok('clicar no chão anda');

  await ev(() => { G.noDyn = 1; G.setOpt('mover', 1); }); a = await pos(); await p.keyboard.down('KeyA'); await wait(900); await p.keyboard.up('KeyA'); c = await pos(); assert(c[0] < a[0] - .8, 'WASD não andou'); ok('WASD anda');
  await wait(200); a = await pos(); await p.keyboard.press('Space'); await wait(700); assert(dist(a, await pos()) > .8, 'não rolou'); ok('Espaço rola');

  await p.keyboard.press('KeyI'); await p.waitForSelector('.pn', { timeout: 2000 }); await p.keyboard.press('Escape'); await wait(150); assert.equal(await p.locator('.pn').count(), 0); ok('I abre o inventário e Escape fecha');
  await p.keyboard.press('KeyO'); await p.click('.tabs button:has-text("Controlos")'); await p.click('[data-a=key][data-k=inventario]'); await p.keyboard.press('KeyC'); await wait(100);
  assert.deepEqual(await ev(() => [G.opt.keys.inventario, G.opt.keys.personagem]), ['KeyC', 'KeyI']); await p.keyboard.press('Escape'); await wait(100); await p.keyboard.press('KeyC'); await wait(150); assert(await ev(() => !!G.ui.open.inventario)); await p.keyboard.press('Escape'); ok('trocar uma tecla funciona e troca com a que já a usava');

  await ev(() => { const g = G.game; G.setOpt('mover', 0); g.enterRift({ tier: 1, theme: 'cripta', mods: [], bonus: 0 }); g.god = true; const m = g.z.mons.find(m => !m.elite); g.p.x = m.x - 3; g.p.z = m.z; m.awake = true; window.k0 = g.hero.kills; }).catch(async e => { throw e; });
  await wait(300); const t0 = await ev(() => G.game.time); while (await ev(t => G.game.hero.kills === k0 && G.game.time - t < 12, t0)) { const s = await ev(() => { const g = G.game, m = g.z.mons.filter(m => m.hp > 0).sort((x, y) => Math.hypot(x.x - g.p.x, x.z - g.p.z) - Math.hypot(y.x - g.p.x, y.z - g.p.z))[0]; return G.toScreen(m.x, .8, m.z); }); await p.mouse.move(s[0], s[1]); await p.mouse.down(); await wait(350); await p.mouse.up(); }
  assert(await ev(() => G.game.hero.kills > k0), 'não matou nada: ' + await ev(() => JSON.stringify({ acoes: G.game.p.act, res: G.game.p.res, perto: G.game.z.mons.slice().sort((a, b) => Math.hypot(a.x - G.game.p.x, a.z - G.game.p.z) - Math.hypot(b.x - G.game.p.x, b.z - G.game.p.z)).slice(0, 3).map(m => [m.id, m.hp, m.max, Math.hypot(m.x - G.game.p.x, m.z - G.game.p.z)]) }))); ok('atacar com o rato mata');

  await ev(() => { const h = G.game.hero; h.bag[7] = G.makeItem({ ilvl: 5, cls: h.cls, legend: Object.keys(G.LEGENDS)[0] }); G.emit('save'); }); const before = await ev(() => JSON.stringify([G.game.hero.kills, G.game.hero.xp, G.game.hero.bag[7]]));
  await load(); assert.equal(await p.locator('[data-m=play]').count(), 1); await p.click('[data-m=play]'); await p.waitForFunction(() => G.game.p); assert.equal(await ev(() => JSON.stringify([G.game.hero.kills, G.game.hero.xp, G.game.hero.bag[7]])), before); assert.equal(await ev(() => G.opt.keys.inventario), 'KeyC'); ok('recarregar a página mantém o personagem e as teclas');
  const code = await ev(() => G.exportHero ? G.exportHero(G.game.hero) : ''); if (code) { assert.equal(await ev(c => G.importHero(c).name, code), 'Teste'); assert.equal(await ev(() => G.importHero('lixo')), null); ok('código de exportação'); }

  await ev(() => { const g = G.game; g.enterRift({ tier: 1, theme: 'cripta', mods: [], bonus: 0 }); g.p.inv = 0; for (let i = 0; i < 60 && g.p.life > 0; i++) g.hurt(1e9, 'fis', g.z.mons[0]); }); await p.waitForSelector('#death:not([hidden])', { timeout: 3000 }); await p.waitForSelector('#d-rev:not([disabled])', { timeout: 6000 }); await p.screenshot({ path: process.env.SHOT || '/dev/null', type: 'png' }).catch(() => {}); await p.click('#d-rev'); await wait(300); assert(await ev(() => G.game.p.life > 0 && document.querySelector('#death').hidden)); ok('morrer e levantar');
  console.log(errs.length ? 'ERROS:\n' + errs.join('\n') : 'sem exceções'); await b.close(); process.exit(errs.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
