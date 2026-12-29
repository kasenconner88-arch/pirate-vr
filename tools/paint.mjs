// Renders tools/art.js to assets/. Run: node tools/paint.mjs
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const root = path.resolve(import.meta.dirname, '..');
const srv = http.createServer((q, s) => { if (q.url === '/') { s.setHeader('content-type', 'text/html'); return s.end('<!doctype html>'); } s.setHeader('content-type', 'text/javascript'); s.end(fs.readFileSync(root + q.url)); }).listen(0);
const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto(`http://localhost:${srv.address().port}/`);
const out = await p.evaluate(async () => {
  const A = await import('/tools/art.js'); const res = {};
  const img = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('bad svg ' + s.slice(0, 200))); i.src = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })); });
  const cv = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 1536; return [c, c.getContext('2d')]; };
  const save = (n, c, q = .92) => { res[n] = c.toDataURL('image/webp', q).split(',')[1]; };
  let [c, g] = cv(); A.pirateSky(g); save('pirate-sky', c, .88);
  [c, g] = cv(); A.marineSky(g); g.drawImage(await img(A.fortress()), 0, 0); A.marineSea(g); save('marine-sky', c, .88);
  for (const [n, f] of [['pirate-ship', A.pirateShip], ['marine-ship', A.marineShip], ['pirate-hero', A.pirate], ['marine-hero', A.marine]]) { [c, g] = cv(); g.drawImage(await img(f()), 0, 0); save(n, c); }
  for (const [n, f] of [['emblem-pirates', A.skull], ['emblem-marines', A.anchor]]) { const s = A.svg(`<g transform="translate(256,256) scale(1.75)">${f()}</g>`, 512, 512); const k = document.createElement('canvas'); k.width = k.height = 512; k.getContext('2d').drawImage(await img(s), 0, 0); save(n, k); }
  // proof sheet
  const k = document.createElement('canvas'); k.width = 2048; k.height = 1536; const q = k.getContext('2d');
  for (const [i, f] of ['pirate', 'marine'].entries()) for (const l of ['sky', 'ship', 'hero']) { const im = new Image(); im.src = 'data:image/webp;base64,' + res[`${f}-${l}`]; await im.decode(); q.drawImage(im, i * 1024, 0); }
  res.proof = k.toDataURL('image/webp', .8).split(',')[1]; return res;
});
for (const [n, d] of Object.entries(out)) fs.writeFileSync(n === 'proof' ? (process.argv[2] || '/tmp/proof.webp') : `${root}/assets/${n}.webp`, Buffer.from(d, 'base64'));
await b.close(); srv.close();
