// Prueba de integración local. Requiere playwright-core y Chrome.
// No se envían puntuaciones al ranking mundial.
// Comprueba: audio y paseo, ataque automático, Modo Demonio (sin medidor visible, umbral oculto aleatorio),
// salidas sólo 'N'/'E' en todo el descenso, marea azul (dirección y derrota por tiempo), los 9 Círculos,
// Lucifer en 3 fases, victoria y resultado, sin errores de consola, red ni excepciones.
// SHOTS=dir guarda capturas de la marea azul.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from './ranking-dev-server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
const { server, port } = await startServer({ host: '127.0.0.1', port: 0, seed: 8 });
const IDS = ['calle', 'limbo', 'lujuria', 'gula', 'avaricia', 'ira', 'herejia', 'violencia', 'fraude', 'cocito'];
const SIDES = { calle: 'N', limbo: 'E', lujuria: 'N', gula: 'E', avaricia: 'N', ira: 'E', herejia: 'N', violencia: 'E', fraude: 'N' };
const shots = process.env.SHOTS;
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
  const boot = async (skip = false) => {
    await page.goto(origin + '/?debug');
    await page.waitForFunction(() => window.insanity?.gate);
    await page.touchscreen.tap(180, 370);
    await phase('title');
    await page.waitForFunction(() => insanity.A.ctx?.state === 'running' && insanity.app.t > 1.4);
    await page.touchscreen.tap(180, 644);
    await phase('walk');
    const started = await page.evaluate(() => performance.now() - insanity.world.walkT * 1000);
    await page.evaluate(async () => {
      window.attack = await import('/src/bestial.js');
      window.ecstasy = await import('/src/ecstasy.js');
      window.rooms = await import('/src/rooms.js');
      window.boss = await import('/src/boss.js');
      window.input = await import('/src/input.js');
      insanity.debug.god();
    });
    if (skip) {
      await page.touchscreen.tap(313, 30);
      await phase('snap');
      assert.ok(await page.evaluate(() => insanity.app.skipped));
    } else {
      // Primera partida sin atajos. Registrar cada señal en el primer cuadro en que se oye.
      await page.waitForFunction(() => {
        const { world, music: { state: m }, A } = insanity;
        const seen = window.walkAudio ??= {};
        if (m.beds.traffic) seen.traffic ??= world.walkT;
        if (m.nextCar > 3) seen.car ??= world.walkT;
        if (m.walkEv[4]) seen.bell ??= world.walkT;
        if (m.hb > 0) seen.heart ??= world.walkT;
        if (m.walkEv[6.3]) seen.radio ??= world.walkT;
        if (m.walkEv[8]) seen.horn ??= world.walkT;
        if (m.beds.traffic2) seen.double ??= world.walkT;
        if (m.noc?.rate < 0.94) seen.degraded = true;
        if (A.hush && m.mode === 'silence') seen.cut ??= world.walkT;
        return world.phase !== 'walk';
      });
      const intro = await page.evaluate(() => ({
        t: insanity.world.walkT, stress: insanity.world.stress, skipped: insanity.app.skipped,
        phase: insanity.world.phase, audio: insanity.music.state.mode, ...walkAudio,
      }));
      assert.equal(intro.t, 8.4);
      assert.equal(intro.stress, 1);
      assert.equal(intro.skipped, false);
      assert.equal(intro.phase, 'snap');
      assert.equal(intro.audio, 'red');  // El metal ya está programado para el final de la ruptura.
      assert.ok(intro.degraded);
      for (const [cue, time] of Object.entries({ traffic: 1.4, car: 2.1, bell: 2.8, heart: 4.2, radio: 4.41, horn: 5.6, double: 7, cut: 8.12 })) {
        assert.ok(intro[cue] >= time && intro[cue] < time + 0.08, cue + ': ' + JSON.stringify(intro));
      }
      const elapsed = await page.evaluate(t => (performance.now() - t) / 1000, started);
      console.log('WALK', intro, 'reloj real (s)', elapsed.toFixed(3));
    }
    await phase('red');
  };
  const settle = () => page.waitForFunction(() => !rooms.transitioning() && !attack.active() && !ecstasy.S.active);
  try {
    // ── Partida 1: descenso completo (invulnerable) ──
    await boot();

    // Joystick capturado, pausa con otro dedo y giro: no quedan movimientos latentes.
    await page.mouse.move(160, 560);
    await page.mouse.down();
    await page.mouse.move(230, 560);
    assert.ok(await page.evaluate(() => input.joy.active && input.joy.mag === 1));
    await page.touchscreen.tap(313, 30);
    await page.waitForFunction(() => insanity.app.paused && !input.joy.active && !input.enabled);
    await page.mouse.up();
    await page.touchscreen.tap(180, 644);
    await page.waitForFunction(() => !insanity.app.paused && input.enabled);
    await page.setViewportSize({ width: 740, height: 360 });
    await page.waitForFunction(() => insanity.view.landscape && insanity.app.paused);
    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForFunction(() => !insanity.view.landscape && insanity.app.paused);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !insanity.app.paused && insanity.A.ctx.state === 'running');

    // 1. Salidas: toda sala con salida usa sólo 'N' (at 195) o 'E' (at 420), alternas; Cocito sin salidas.
    const exits = await page.evaluate(ids => Object.fromEntries(ids.map(id => {
      const r = insanity.rooms.get(id);
      return [id, { boss: !!r.bossRoom, exits: r.exits.map(x => [x.side, x.at, rooms.resolveId(x.to)]), check: insanity.rooms.check(id) }];
    })), IDS);
    for (const [i, id] of IDS.entries()) {
      assert.deepEqual(exits[id].check, [], id + ': ' + exits[id].check.join('; '));
      if (id === 'cocito') { assert.ok(exits[id].boss); assert.deepEqual(exits[id].exits, []); continue; }
      assert.equal(exits[id].exits.length, 1, id);
      const [side, at, to] = exits[id].exits[0];
      assert.equal(side, SIDES[id], id + ' sale por ' + side);
      assert.equal(at, side === 'N' ? 195 : 420, id + ' at');
      assert.equal(to, IDS[i + 1], id + ' → ' + to);
    }

    // 2a. Marea azul 'N' en el Vestíbulo: de abajo (view.H) hacia arriba (view.T + UI.band).
    assert.equal(await page.evaluate(() => rooms.blueWave().active), false);
    await page.evaluate(() => insanity.debug.exits());
    const warn = await page.evaluate(() => rooms.blueWave());
    assert.ok(warn.active && warn.side === 'N' && warn.u === 0, 'marea en aviso: ' + JSON.stringify(warn));
    await page.waitForFunction(() => rooms.blueWave().u > 0, null, { timeout: 4000 });
    const n1 = await page.evaluate(() => insanity.debug.blueWave(0.25));
    const n2 = await page.evaluate(() => insanity.debug.blueWave(0.75));
    const geo = await page.evaluate(() => ({ H: insanity.view.H, T: insanity.view.T }));
    assert.equal(n1.side, 'N');
    assert.ok(n1.front < geo.H && n2.front < n1.front && n2.front > geo.T + 60, `N sube: ${n1.front} → ${n2.front}`);
    assert.ok(n2.urgent && !n1.urgent);
    assert.ok(n2.inBlue && !n1.inBlue);
    const burst = await page.evaluate(() => {
      const { world, debug } = insanity;
      debug.freeze();
      const juice = debug.juice;
      juice.reset();
      world.frenzy = true;
      for (let i = 0; i < 6; i++) juice.onKills(2, 184 + i, 352, 2000, 2, true);
      juice.step(0.25);
      juice.onKills(2, 190, 350, 2000, 2, true);
      return juice.S.popups.map(p => [p.text, p.sub]);
    });
    assert.deepEqual(burst, [['+12000', 'LANIENA ×12'], ['+2000', 'DVPLVM!']]);
    await page.waitForFunction(() => insanity.debug.juice.S.popups.every(p => p.layout));
    assert.ok(await page.evaluate(() => {
      const [a, b] = insanity.debug.juice.S.popups;
      return Math.abs(a.y + a.layout.dy - b.y - b.layout.dy) >= 60;
    }));
    if (shots) await page.screenshot({ path: shots + '/marea-N.png' });
    await page.evaluate(() => {
      insanity.world.frenzy = false;
      insanity.debug.juice.reset();
      insanity.debug.blueWave(0.1);
      insanity.debug.freeze(false);
    });

    // 3. Modo Demonio: sin medidor previo, umbral oculto aleatorio, charge(999) lo activa.
    const hudSrc = await page.evaluate(() => fetch('/src/hud.js').then(r => r.text()));
    assert.ok(!/demonMeter|VIENEN|DEMONIO/.test(hudSrc), 'el HUD aún dibuja la carga del Demonio');
    const targets = await page.evaluate(() => { const t = new Set(); for (let i = 0; i < 16; i++) { ecstasy.reset(); t.add(ecstasy.S.target); } return [...t]; });
    assert.ok(targets.length > 1 && targets.every(n => n >= 18 && n <= 36), 'umbral aleatorio: ' + targets);
    const at = await page.evaluate(() => ecstasy.S.avalancheAt);
    assert.ok(at >= 0.8 && at <= 0.92, 'avalancheAt ' + at);
    await page.evaluate(() => { attack.fill(); });
    await page.waitForFunction(() => attack.active(), null, { timeout: 1500 });
    await page.waitForFunction(() => !attack.active());
    await page.evaluate(() => ecstasy.charge(999));
    await page.waitForFunction(() => ecstasy.S.active);
    const life = await page.evaluate(() => insanity.world.player.life);
    const tideHeld = await page.evaluate(() => rooms.blueWave().u);
    await page.waitForFunction(() => !ecstasy.S.active);
    assert.equal(await page.evaluate(() => insanity.world.player.life), life);
    assert.ok(await page.evaluate(() => ecstasy.S.kills > 0));
    assert.ok(await page.evaluate(u => Math.abs(rooms.blueWave().u - u) < 0.03, tideHeld), 'la marea corre durante el Demonio');
    await phase('red');
    assert.deepEqual(await page.evaluate(() => ({
      oficinas: rooms.resolveId('oficinas'),
      plato: rooms.resolveId('plato'),
      banco: rooms.resolveId('banco'),
      congreso: rooms.resolveId('congreso'),
    })), { oficinas: 'limbo', plato: 'lujuria', banco: 'avaricia', congreso: 'fraude' });

    // 4. Descenso por los 9 Círculos; en el Limbo, marea 'E': de izquierda (0) a derecha (W).
    for (const id of IDS.slice(1)) {
      await settle();
      if (id === 'limbo' || id === 'lujuria') {
        // Atravesar las dos primeras puertas con el mando, rozando el extremo del umbral.
        const north = id === 'limbo';
        await page.evaluate(n => {
          const { player } = insanity.world, { field } = insanity.view;
          const gate = rooms.KIT.map(195, 420);
          player.x = n ? gate.x + 64 : field.x1;
          player.y = n ? field.y0 : gate.y + 64;
          insanity.debug.blueWave(0.96);
        }, north);
        await page.mouse.move(160, 560);
        await page.mouse.down();
        await page.mouse.move(north ? 160 : 220, north ? 500 : 560);
        await page.waitForFunction(() => rooms.transitioning(), null, { timeout: 3000 });
        await page.mouse.up();
      } else assert.ok(await page.evaluate(k => insanity.debug.room(k), id));
      await page.waitForFunction(k => !rooms.transitioning() && rooms.current().id === k, id);
      assert.equal(await page.evaluate(() => rooms.blueWave().active), false, id + ': la marea no se reinició al cruzar');
      if (id === 'limbo') {
        const e1 = await page.evaluate(() => insanity.debug.blueWave(0.25));
        const e2 = await page.evaluate(() => insanity.debug.blueWave(0.75));
        assert.equal(e1.side, 'E');
        assert.ok(e1.front > 0 && e2.front > e1.front && e2.front < 390, `E avanza: ${e1.front} → ${e2.front}`);
        if (shots) await page.screenshot({ path: shots + '/marea-E.png' });
        await page.evaluate(() => insanity.debug.blueWave(0));
      }
    }
    assert.equal(await page.evaluate(() => insanity.debug.blueWave(1).active), false, 'Cocito no tiene marea');
    await page.waitForFunction(() => boss.S.active && boss.S.alive);
    if (shots) await page.screenshot({ path: shots + '/cocito.png' });
    assert.equal(await page.evaluate(() => boss.S.phase), 1);
    await page.evaluate(() => insanity.debug.hurtBoss(1300));
    assert.equal(await page.evaluate(() => boss.S.phase), 2);
    await page.evaluate(() => insanity.debug.hurtBoss(1300));
    assert.equal(await page.evaluate(() => boss.S.phase), 3);
    await page.evaluate(() => insanity.debug.killBoss());
    await phase('victory');
    await phase('result');
    await page.waitForFunction(() => insanity.app.result?.victory === true && insanity.app.result?.circlesCleared === 9 && insanity.app.result?.rooms?.rooms.length === 10);
    if (shots) await page.screenshot({ path: shots + '/resultado.png' });

    // Nombre local en ?debug, validación, panel y pantalla pequeña. Ningún envío externo.
    const name = page.locator('.ranking-quick-input');
    await name.fill('AB');
    await page.locator('.ranking-quick-save').tap();
    assert.equal(await name.getAttribute('aria-invalid'), 'true');
    assert.ok(await page.locator('.ranking-quick-error').isVisible());
    // Simular el área visible con teclado más baja que el ancho de la pantalla.
    await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { value: 300, configurable: true });
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await page.waitForFunction(() => document.querySelector('#insanity-ranking').hasAttribute('data-keyboard'));
    const rect = await page.locator('.ranking-inline').boundingBox();
    assert.ok(rect && rect.y >= 0 && rect.y + rect.height <= 300);
    assert.ok(await page.evaluate(() => !insanity.view.landscape));
    await page.evaluate(() => {
      delete visualViewport.height;
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.waitForFunction(() => insanity.view.cssW === 320);
    if (shots) await page.screenshot({ path: shots + '/nomen.png' });
    await name.fill('Aurelius');
    await name.press('Enter');
    await page.locator('.ranking-who-edit').waitFor();
    assert.ok(await page.locator('.ranking-who-edit').evaluate(el => el.offsetHeight >= 44));
    await page.touchscreen.tap(80, 530);
    await page.locator('.ranking-sheet').waitFor();
    await page.locator('[data-period=week]').tap();
    await page.waitForFunction(() => document.querySelector('.ranking-sheet table').offsetHeight > 0);
    if (shots) await page.screenshot({ path: shots + '/ordo.png' });
    await page.keyboard.press('Escape');
    await page.locator('.ranking-sheet').waitFor({ state: 'hidden' });
    await page.setViewportSize({ width: 360, height: 740 });

    // ── Partida 2: la marea completa apaga la Insanity y derrota ──
    await boot(true);
    await page.evaluate(() => { insanity.debug.god(false); insanity.debug.blueWave(1); });
    await page.waitForFunction(() => ['fall', 'reveal', 'result'].includes(insanity.world.phase), null, { timeout: 3000 });
    assert.deepEqual(await page.evaluate(() => ({ src: insanity.app.src, madness: insanity.world.madness, ink: insanity.world.ink })), { src: 'lucidity_timeout', madness: 0, ink: 0 });
    await phase('reveal');
    await phase('result');
    assert.equal(await page.evaluate(() => insanity.app.result?.victory), false);
    if (shots) await page.screenshot({ path: shots + '/derrota-marea.png' });

    assert.deepEqual(errors, []);
    console.log('OK · 0 errores, audio, paseo de 8,4 s, pausa, giro, ranking, multibajas, ataque automático, Demonio aleatorio sin medidor, salidas N/E, marea azul, 9 Círculos, Lucifer, victoria y derrota por marea');
  } finally {
    if (errors.length) console.error(errors.slice(0, 5));
  }
} finally {
  await browser.close();
  server.close();
}
