// Importa cada Excel de prueba en la app (móvil simulado, sin red ni Firebase) y comprueba lo que entiende.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [ROOT, OUT = 'caps13'] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const T = { html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json', png: 'image/png', webmanifest: 'application/manifest+json' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');
const clean = s => String(s || '').replace(/\s+/g, ' ').trim(); let bad = 0;
const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + x : '')); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const mk = async (dark) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: dark ? 'dark' : 'light' });
    await ctx.route('**/*', r => { const u = new URL(r.request().url());
      if (u.host === 'app.local') { if (u.pathname === '/config.js') return r.fulfill({ contentType: T.js, body: 'export const firebaseConfig = null;' });
        const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)); if (!fs.existsSync(f)) { errs.push('404 ' + u.pathname); return r.fulfill({ status: 404 }); }
        return r.fulfill({ body: fs.readFileSync(f), contentType: T[f.split('.').pop()] || 'application/octet-stream' }); }
      if (u.host.startsWith('tile')) return r.fulfill({ body: PNG, contentType: 'image/png' });
      if (u.host === 'nominatim.openstreetmap.org') return r.fulfill({ contentType: 'application/json', body: '[{"display_name":"x","lat":"40.4","lon":"-3.7"}]' });
      return r.abort(); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
    await p.addInitScript(() => localStorage.setItem('cdv.me', '"Prueba"')); await p.goto('http://app.local/'); await p.waitForTimeout(1500); return { ctx, p }; };
  let { ctx, p } = await mk(false);
  const XL = path.join(__dirname, '../excels-prueba'), imp = async f => { await p.click('nav button[data-v=viaje]'); await p.setInputFiles('#file', path.join(XL, f)); await p.waitForTimeout(1200); return clean(await p.textContent('#prev')); };
  const exp = { 'a-bloques-por-dia.xlsx': [8, 4, 'Escapada a Roma'], 'b-hoja-por-dia.xlsx': [6, 3, 'no trae fechas'], 'c-cuadricula.xlsx': [12, 3, 'Japón en primavera'], 'd-franjas.xlsx': [7, 3, 'no trae fechas'],
    'e-una-columna.xlsx': [7, 4, 'Viaje a Praga'], 'f-sin-cabecera.xlsx': [5, 2, ''], 'g-columnas-raras.xlsx': [3, 2, ''], 'h-texto.csv': [3, 2, ''], 'i-semanas.xlsx': [5, 5, 'no trae fechas'] };
  for (const [f, [n, d, txt]] of Object.entries(exp)) { const t = await imp(f);
    ok(f + ': ' + n + ' paradas en ' + d + ' días', t.includes(n + ' paradas del itinerario en ' + d + ' días'), t.slice(0, 120)); if (txt) ok(f + ': «' + txt + '»', t.includes(txt)); }
  // Cambiar el primer día y crear el viaje
  await imp('b-hoja-por-dia.xlsx'); await p.click('.pvd summary'); await p.screenshot({ path: OUT + '/1-vista-previa.png', fullPage: false });
  await p.fill('#impStart', '2027-05-01'); await p.dispatchEvent('#impStart', 'change'); await p.waitForTimeout(300);
  let t = clean(await p.textContent('#prev'));
  ok('al cambiar el primer día se mueven todos', t.includes('del 1 may al 3 may de 2027'), t.slice(0, 140)); ok('el desplegable sigue abierto', await p.$eval('.pvd', e => e.open));
  ok('día a día', /Día 2 · Dom 2 may · Sintra/.test(t), (t.match(/Día 2[^·]*·[^·]*·[^·]*/) || [''])[0]);
  await p.locator('.pvd').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/2-vista-previa-dias.png' });
  await p.click('[data-imp="new"]'); await p.waitForTimeout(1500);
  ok('viaje creado con 3 días', await p.locator('.chip[data-day^="2027-05-0"]').count() === 3, await p.locator('.chip[data-day^="2027"]').count());
  // Los Excel reales no van con las pruebas (son privados): se leen de $DATOS/esperado.json, si está, con lo que tiene que salir de cada uno
  const DD = process.env.DATOS || '/home/user/datos', ES = path.join(DD, 'esperado.json');
  for (const x of fs.existsSync(ES) ? JSON.parse(fs.readFileSync(ES)) : []) { await p.click('nav button[data-v=viaje]'); await p.setInputFiles('#file', path.join(DD, x.archivo)); await p.waitForTimeout(1500); t = clean(await p.textContent('#prev'));
    ok('Excel real: sale igual que siempre', t.includes(x.paradas + ' paradas del itinerario en ' + x.dias + ' días') && (await p.innerHTML('#prev')).includes('value="' + x.inicio + '"')); }
  await ctx.close();
  ({ ctx, p } = await mk(true)); await imp('c-cuadricula.xlsx'); await p.click('.pvd summary'); await p.locator('.pvd').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/3-cuadricula-oscuro.png' });
  const ov = await p.evaluate(() => [...document.querySelectorAll('#prev *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length); ok('nada se sale de la pantalla', ov === 0, ov);
  await ctx.close(); await b.close();
  ok('sin errores de JavaScript', !errs.length, errs.join(' | ')); process.exit(bad ? 1 : 0); })();
