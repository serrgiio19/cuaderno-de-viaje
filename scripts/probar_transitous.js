// Horarios reales de Transitous en los tramos de transporte público (con el servidor real; el resto de la red, cortado).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [ROOT, OUT = 'caps18', DAY = 'Día 3', TZID = 'UTC'] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const T = { html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json', png: 'image/png', webmanifest: 'application/manifest+json' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + x : '')); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: TZID }); const tq = [];
  await ctx.route('**/*', r => { const u = new URL(r.request().url());
    if (u.host === 'app.local') { if (u.pathname === '/config.js') return r.fulfill({ contentType: T.js, body: 'export const firebaseConfig = null; export const codeUrl = "https://github.com/ejemplo/cuaderno-de-viaje";' });
      const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: T[f.split('.').pop()] || 'application/octet-stream' }) : r.fulfill({ status: 404 }); }
    if (u.host.startsWith('tile')) return r.fulfill({ body: PNG, contentType: 'image/png' });
    if (u.host === 'api.transitous.org') { tq.push(u.search + ' ref=' + (r.request().headers().referer || '')); return r.continue(); }
    if (u.host === 'routing.openstreetmap.de') return r.continue();
    return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"'));
  await p.goto('http://app.local/#viajeprueba'); await p.waitForTimeout(1500);
  await p.click('.chip >> text=' + DAY); await p.waitForTimeout(300);
  const legs = () => p.$$eval('.leg', e => e.map(x => x.querySelector('.lx')?.textContent || '').filter(x => /transporte público/.test(x)));
  for (let i = 0; i < 60; i++) { await p.waitForTimeout(1000); const l = await legs(); if (l.length && l.every(x => !/aprox/.test(x))) break; }
  const l = await legs(); console.log(l.join('\n'));
  ok('tramos de transporte con horario real (sin «aprox.» ni «≈»)', l.length >= 1 && l.every(x => !/aprox|≈/.test(x)), l.length);
  ok('dice a qué hora sale', l.some(x => /sale \d\d:\d\d|mejor a pie/.test(x)));
  await p.locator('.leg', { hasText: 'transporte público' }).first().locator('.lgb').click(); await p.waitForTimeout(500);
  const det = await p.locator('.tpx').first().textContent().catch(() => ''); console.log('detalle:', det);
  ok('al abrir el trayecto se ven las líneas y el enlace a Transitous', /Transitous/.test(det) && await p.locator('.tpx a[href="https://transitous.org/sources/"]').count() > 0);
  await p.screenshot({ path: OUT + '/1-' + DAY.replace(/\W/g, '') + '.png' });
  const d = await p.$$eval('.leaflet-overlay-pane path', ps => ps.filter(x => /^1 (9|11)/.test(x.getAttribute('stroke-dasharray') || '')).map(x => (x.getAttribute('d').match(/L/g) || []).length + 1));
  ok('en el mapa, por el recorrido real (línea de puntos)', d.length >= 1 && d.every(n => n > 5), JSON.stringify(d));
  console.log('peticiones a Transitous:', tq.length); tq.forEach(x => console.log('  ' + x));
  ok('la web solo manda su dominio (no el enlace del viaje)', tq.every(x => / ref=http:\/\/app\.local\/$/.test(x)));
  // vuelve a abrir: ya no pregunta (se guarda en el móvil)
  const n0 = tq.length; await p.reload(); await p.waitForTimeout(1500); await p.click('.chip >> text=' + DAY); await p.waitForTimeout(3000);
  ok('al volver a abrir no vuelve a preguntar', tq.length === n0, tq.length - n0);
  await p.click('#tab-viaje'); await p.waitForTimeout(500);
  const ab = await p.locator('#aboutCard').textContent(); ok('Acerca de la app: Transitous, OpenStreetMap y el código', /Transitous/.test(ab) && /OpenStreetMap/.test(ab) && /github\.com\/ejemplo/.test(ab), ab.slice(0, 80));
  await p.locator('#aboutCard').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/2-acerca.png' });
  await ctx.close(); await b.close(); ok('sin errores de JavaScript', !errs.length, errs.join(' | ')); process.exit(bad ? 1 : 0); })();
