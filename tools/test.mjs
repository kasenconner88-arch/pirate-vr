// End-to-end check in an emulated Meta Quest 3. Run: node tools/test.mjs [screenshot folder] [flat|save|vr|vr2|change]
// Without a part name, all parts run at the same time.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import assert from 'assert';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const parts = ['flat', 'save', 'vr', 'vr2', 'change'], part = process.argv[3];
if (!part) { const { spawn } = await import('child_process'); const r = await Promise.all(parts.map(n => new Promise(ok => spawn(process.execPath, [import.meta.filename, process.argv[2] || '', n], { stdio: 'inherit' }).on('exit', ok)))); process.exit(r.some(Boolean) ? 1 : 0); }
const root = path.resolve(import.meta.dirname, '..'), out = process.argv[2]; const types = { html: 'text/html', js: 'text/javascript', webp: 'image/webp', woff2: 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(root, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', types[f.split('.').pop()] || 'text/plain'); s.end(fs.readFileSync(f)); }).listen(0);
const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }); const errors = [];
const open = async (xr, vp = { width: 960, height: 540 }) => { const c = await b.newContext({ viewport: vp }); const p = await c.newPage(); p.setDefaultTimeout(50000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' || /THREE.*(error|warn)/i.test(m.text())) errors.push(m.text()); }); if (xr) { await p.addInitScript({ path: root + '/node_modules/iwer/build/iwer.min.js' }); await p.addInitScript(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = true; d.position.set(.4, 1.25, .3); d.quaternion.set(0, Math.sin(.35), 0, Math.cos(.35)); window.dev = d; }); } await p.goto(url); return p; };
const phase = (p, s) => p.waitForFunction(x => window.game?.stage?.phase === x, s), world = (p) => p.waitForFunction(() => window.game?.stage?.id), shot = async (p, n) => { if (out) await p.screenshot({ path: `${out}/${n}.png` }); }, ok = (m) => console.log('PASS', `[${part}]`, m), lit = (p) => p.waitForFunction(() => game.fade.k === 1 && game.fade.v < .01);
const enterVR = async () => { const p = await open(true, { width: 1000, height: 540 }); await phase(p, 'idle'); await p.waitForFunction(() => !document.getElementById('vr').disabled); await p.click('#vr'); await p.waitForFunction(() => game.renderer.xr.isPresenting); await p.waitForFunction(() => game.rig.rotation.y !== 0); return p; };
const screenPt = (p, i, t) => p.evaluate(([i, t]) => { const m = game.stage.panels[i].targets[t].mesh; const v = m.getWorldPosition(m.position.clone()).project(game.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [i, t]);
// aim an emulated controller at a target in world space (converted to tracking space)
const aim = (p, hand, i, t) => p.evaluate(([hand, i, t]) => { const c = dev.controllers[hand], m = game.stage.panels ? game.stage.panels[i].targets[t].mesh : game.stage.targets[0].mesh; const w = game.rig.worldToLocal(m.getWorldPosition(m.position.clone())); const h = dev.position; const o = m.position.clone().set(h.x + (hand === 'left' ? -.2 : .2), h.y - .3, h.z); c.position.set(o.x, o.y, o.z); const d = w.sub(o).normalize(); const q = m.quaternion.clone().setFromUnitVectors(o.clone().set(0, 0, -1), d); c.quaternion.set(q.x, q.y, q.z, q.w); }, [hand, i, t]);
const frames = async (p, n = 4) => { const f = await p.evaluate(() => game.renderer.info.render.frame); await p.waitForFunction(([f, n]) => game.renderer.info.render.frame >= f + n, [f, n]); };
const trigger = async (p, hand) => { await p.evaluate(h => dev.controllers[h].updateButtonValue('trigger', 1), hand); await frames(p); await p.evaluate(h => dev.controllers[h].updateButtonValue('trigger', 0), hand); await frames(p); };
try {
  let p, pt;
  if (part === 'flat') {
  p = await open(false); await phase(p, 'idle'); await p.waitForTimeout(400); await shot(p, '1-idle'); ok('new player sees the selection screen');
  pt = await screenPt(p, 1, 1); await p.mouse.move(...pt); await p.waitForTimeout(1500); await shot(p, '2-hover'); assert.equal(await p.evaluate(() => game.stage.hoverId), 'marines');
  pt = await screenPt(p, 1, 0); await p.mouse.click(...pt); assert.equal(await p.evaluate(() => game.factions.current), null); ok('clicking the artwork does not lock in a faction');
  pt = await screenPt(p, 1, 1); await p.mouse.click(...pt); await phase(p, 'chosen'); await p.waitForFunction(() => game.stage.clock > 1.4); await shot(p, '3-chosen'); await world(p); await lit(p); await shot(p, '4-marine-world'); ok('mouse selection fades into the marine port');
  await p.reload(); await world(p); assert.equal(await p.evaluate(() => game.stage.id), 'marines'); ok('faction survives a reload, selection is skipped'); await p.context().close();
  }
  if (part === 'save') {
  p = await open(false, { width: 390, height: 844 }); await p.evaluate(() => localStorage.setItem('pirate-vr.player.v1', '{oops')); await p.reload(); await phase(p, 'idle'); await shot(p, '5-phone'); ok('damaged save falls back to the selection screen'); await p.context().close();
  }
  if (part === 'vr') {
  p = await enterVR();
  const c = await p.evaluate(() => { const v = game.camera.getWorldPosition(game.camera.position.clone()), d = game.camera.getWorldDirection(v.clone()); return [v.x, v.z, d.x, d.z, game.stage.ui.position.y]; }); assert(Math.abs(c[0]) < .02 && Math.abs(c[1]) < .02 && Math.abs(c[2]) < .02 && c[3] < -.99 && Math.abs(c[4] - 1.05) < .02, c.join()); ok('screen centres on the player and matches a seated eye height');
  for (const [hand, i, id] of [['left', 1, 'marines'], ['right', 0, 'pirates']]) { await aim(p, 'left', i, 1); await aim(p, 'right', i, 1); await p.waitForFunction(x => game.stage.hoverId === x, id); ok(`both controllers hover ${id}`); }
  await p.waitForTimeout(1500); await shot(p, '6-quest-hover'); await trigger(p, 'right'); await phase(p, 'chosen'); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('pirate-vr.player.v1')).faction), 'pirates'); ok('controller trigger selects and saves pirates'); await world(p); await lit(p); await shot(p, '7-quest-pirate-world'); assert(await p.evaluate(() => { const b = new Uint8Array(4); game.renderer.readRenderTargetPixels(game.stage.skyMap.renderTarget, 2048, 1300, 1, 1, b); return b[0] + b[1] + b[2]; }) > 60); ok('port sky is painted during a VR session');
  const z = () => p.evaluate(() => game.camera.getWorldPosition(game.camera.position.clone()).z), z0 = await z(); await p.evaluate(() => dev.controllers.left.updateAxes('thumbstick', 0, -1)); await p.waitForTimeout(2500); await p.evaluate(() => dev.controllers.left.updateAxes('thumbstick', 0, 0)); assert(await z() < z0 - .1); ok('left stick walks');
  }
  if (part === 'change') {
  p = await open(true, { width: 1000, height: 540 }); await p.evaluate(() => localStorage.setItem('pirate-vr.player.v1', '{"faction":"pirates"}')); await p.reload(); await world(p); await p.waitForFunction(() => !document.getElementById('vr').disabled); await p.click('#vr'); await p.waitForFunction(() => game.rig.rotation.y !== 0); await lit(p);
  await aim(p, 'right', 0, 0); await frames(p); await trigger(p, 'right'); assert.equal(await p.evaluate(() => game.factions.current), 'pirates'); await trigger(p, 'right'); await phase(p, 'idle'); assert.equal(await p.evaluate(() => game.factions.current), null); ok('change faction needs two presses, then reopens the screen');
  }
  if (part === 'vr2') {
  p = await enterVR();
  await aim(p, 'left', 1, 1); await p.waitForTimeout(800); await trigger(p, 'left'); await phase(p, 'chosen'); await world(p); assert.equal(await p.evaluate(() => game.stage.id), 'marines'); ok('left controller selects marines');
  }
  assert.deepEqual(errors, []); ok('no console errors');
} catch (e) { console.log('FAIL', part, e.message, errors); process.exitCode = 1; } finally { await b.close(); srv.close(); }
