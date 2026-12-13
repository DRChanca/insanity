// Prueba de integración local. Requiere playwright-core y Chrome.
// No se envían puntuaciones al ranking mundial.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from './ranking-dev-server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
const { server, port } = await startServer({ host: '127.0.0.1', port: 0, seed: 8 });
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true,
    reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference',
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  const origin = 'http://127.0.0.1:' + port;
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  page.setDefaultTimeout(15000);
  const phase = name => page.waitForFunction(n => window.insanity?.world.phase === n, name);
  try {
    await page.goto(origin + '/?debug');
    await page.waitForFunction(() => window.insanity?.gate);
    await page.touchscreen.tap(180, 370);
    await phase('title');
    await page.waitForFunction(() => insanity.A.ctx?.state === 'running' && insanity.app.t > 1.4);
    await page.touchscreen.tap(180, 644);
    await phase('walk');
    await page.evaluate(async () => {
      window.attack = await import('/src/bestial.js');
      window.ecstasy = await import('/src/ecstasy.js');
      window.rooms = await import('/src/rooms.js');
      insanity.debug.play();
      insanity.debug.god();
    });
    await phase('red');
    await page.evaluate(() => { insanity.debug.exits(); attack.fill(); });
    await page.waitForFunction(() => attack.active(), null, { timeout: 1500 });
    await page.waitForFunction(() => !attack.active());
    await page.evaluate(() => ecstasy.charge(999));
    await page.waitForFunction(() => ecstasy.S.active);
    const life = await page.evaluate(() => insanity.world.player.life);
    await page.waitForFunction(() => !ecstasy.S.active);
    assert.equal(await page.evaluate(() => insanity.world.player.life), life);
    assert.ok(await page.evaluate(() => ecstasy.S.kills > 0));
    await phase('red');
    for (const id of ['congreso', 'calle', 'oficinas', 'calle', 'banco', 'calle', 'plato']) {
      await page.waitForFunction(() => !rooms.transitioning() && !attack.active() && !ecstasy.S.active);
      assert.deepEqual(await page.evaluate(k => insanity.rooms.check(k), id), []);
      assert.ok(await page.evaluate(k => insanity.debug.room(k), id));
      await page.waitForFunction(k => !rooms.transitioning() && rooms.current().id === k, id);
    }
    await page.evaluate(() => insanity.debug.die());
    await phase('result');
    await page.waitForFunction(() => insanity.app.result?.rooms?.rooms.length === 5);
    assert.deepEqual(errors, []);
    console.log('OK · audio, paseo, ataque automático, Modo Demonio, cuatro salas y resultado');
  } finally {
    if (errors.length) console.error(errors.slice(0, 5));
  }
} finally {
  await browser.close();
  server.close();
}
