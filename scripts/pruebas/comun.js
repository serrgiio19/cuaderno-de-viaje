// Lo común a las pruebas nuevas: sirve la app en http(s)://app.local sin red, con config.js nulo o un Firestore falso (nunca el real).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const TYPES = { html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json', png: 'image/png', webmanifest: 'application/manifest+json' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');
module.exports = async function preparar(ROOT, OUT) {
  fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch(), errs = []; let mal = 0;
  const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + String(x).slice(0, 220) : '')); if (!c) mal++; };
  // Cada paso por separado: si uno se rompe, los demás se comprueban igual
  const paso = async (n, fn) => { try { await fn(); } catch (e) { ok(n, false, 'se cortó: ' + e.message.split('\n')[0]); } };
  // o: { cloud, seed: [[ruta, datos]], trips: [...], clock: Date, deny: ['diary'] (reglas sin publicar), red: (url, ruta) => true si la atiende, ancho, tema }
  const abrir = async (o = {}) => {
    const ctx = await b.newContext({ viewport: { width: o.ancho || 390, height: 844 }, deviceScaleFactor: o.dsf || 1, colorScheme: o.tema || 'light', acceptDownloads: true, serviceWorkers: 'block' });
    await ctx.route('**/*', async r => { const u = new URL(r.request().url()); if (o.red && await o.red(u, r)) return;
      if (u.host === 'app.local') { const body = (x, t) => r.fulfill({ contentType: TYPES[t], body: x });
        if (u.pathname === '/config.js') return body('export const firebaseConfig = ' + (o.cloud ? '{ projectId: "prueba" }' : 'null') + ';', 'js');
        if (o.cloud && /^\/lib\/firebase-(app|firestore)\.js$/.test(u.pathname)) return body(fs.readFileSync(path.join(__dirname, 'fake', path.basename(u.pathname))), 'js');
        const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
        return fs.existsSync(f) && fs.statSync(f).isFile() ? body(fs.readFileSync(f), f.split('.').pop()) : r.fulfill({ status: 404 }); }
      if (u.host === 'tile.openstreetmap.org') return r.fulfill({ contentType: 'image/png', body: PNG });
      return r.abort(); });
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); if (o.clock) await p.clock.setFixedTime(o.clock);
    await p.addInitScript(([seed, trips, deny]) => { if (deny) window.__deny = deny; if (!localStorage.getItem('cdv.me')) localStorage.setItem('cdv.me', '"Ana"'); if (seed) window.__seed = seed; if (trips && !localStorage.getItem('cdv.trips')) localStorage.setItem('cdv.trips', JSON.stringify(trips)); }, [o.seed, o.trips, o.deny]);
    await p.goto('https://app.local/' + (o.hash || ''), { waitUntil: 'commit' }); if (!o.sinEsperar) await p.waitForFunction(() => document.querySelector('#iti')?.children.length > 0 && !/Cargando/.test(document.querySelector('#tName').textContent)); await p.waitForTimeout(300);
    return { ctx, p, foto: n => p.screenshot({ path: path.join(OUT, n + '.png') }) }; };
  const fin = async () => { ok('sin errores de JavaScript', !errs.length, [...new Set(errs)].join(' | ')); await b.close(); process.exit(mal ? 1 : 0); };
  return { ok, paso, abrir, fin }; };
