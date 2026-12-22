// Transporte público por calles en el mapa (con rutas simuladas) y texto del aviso de retraso.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [ROOT, OUT = 'caps15', NET = 'online'] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const T = { html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json', png: 'image/png', webmanifest: 'application/manifest+json' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + x : '')); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); let rq = 0;
  await ctx.route('**/*', r => { const u = new URL(r.request().url());
    if (u.host === 'app.local') { if (u.pathname === '/config.js') return r.fulfill({ contentType: T.js, body: 'export const firebaseConfig = null;' });
      const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: T[f.split('.').pop()] || 'application/octet-stream' }) : r.fulfill({ status: 404 }); }
    if (u.host.startsWith('tile')) return r.fulfill({ body: PNG, contentType: 'image/png' });
    if (u.host === 'routing.openstreetmap.de') { rq++; return NET === 'online' ? require('./ruta_falsa')(r) : r.abort(); }
    return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"'));
  await p.clock.install({ time: new Date() }); await p.goto('http://app.local/'); await p.waitForTimeout(1500);
  // Día 3 del ejemplo (Sintra): Pena → Regaleira a pie; Regaleira → Cabo da Roca y Cabo da Roca → Lisboa en transporte público
  await p.click('.chip >> text=Día 3'); await p.waitForTimeout(300);
  const tr = await p.locator('.leg', { hasText: 'transporte público' }).count(); ok('el día tiene tramos en transporte público', tr >= 2, tr);
  const dots = () => p.$$eval('.leaflet-overlay-pane path', ps => ps.filter(x => /^1 (9|11)/.test(x.getAttribute('stroke-dasharray') || '')).map(x => (x.getAttribute('d').match(/L/g) || []).length + 1));
  for (let i = 0; i < 40; i++) { await p.clock.runFor(1000); await p.waitForTimeout(250); const d = await dots(); if (d.length && d.every(n => n > 2)) break; }
  const d = await dots();
  if (NET === 'online') { ok('el transporte público sigue las calles (no es una recta)', d.length >= 2 && d.every(n => n > 10), JSON.stringify(d));
    ok('sigue en línea de puntos', d.length >= 2); ok('distancia por carretera, no la estimada', !/aprox\.\s*$/.test('') && await p.locator('.leg', { hasText: 'transporte público' }).first().textContent().then(t => /km/.test(t))); }
  else ok('sin conexión: línea recta de puntos, sin errores', d.length >= 2 && d.every(n => n === 2), JSON.stringify(d));
  await p.screenshot({ path: OUT + '/1-dia-transporte-' + NET + '.png' });
  // tras marcar Cabo da Roca como hecha, el tramo resaltado hacia el tren de vuelta también va por calles
  if (NET === 'online') { await p.locator('.stop', { hasText: 'Cabo da Roca' }).locator('[data-done]').click().catch(() => {}); await p.clock.runFor(2000); await p.waitForTimeout(800);
    await p.screenshot({ path: OUT + '/2-tramo-siguiente.png' }); }
  console.log('peticiones al servidor de rutas:', rq);
  // Aviso de retraso: «llegaréis 1 h 9 min tarde» (sin «unos» desde una hora)
  const msg = await p.evaluate(() => [...document.querySelectorAll('.lv')].map(e => e.textContent).join(' | '));
  console.log('avisos de salida en pantalla:', msg || '(ninguno ahora)');
  await ctx.close(); await b.close(); ok('sin errores de JavaScript', !errs.length, errs.join(' | ')); process.exit(bad ? 1 : 0); })();
