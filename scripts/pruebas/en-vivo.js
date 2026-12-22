// La web publicada, en dos móviles simulados y sin tocar Firebase (sus direcciones se bloquean; nunca se pulsa «Crear viaje»).
// Uso: node en-vivo.js <versión, p. ej. 25>     Lo normal es lanzarlo con ../comprobar_en_vivo.sh, que además compara los archivos.
const { chromium, devices } = require('playwright'); let bad = 0; const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + x : '')); if (!c) bad++; };
const V = String(process.argv[2] || '').replace(/^v/, ''); if (!/^\d+$/.test(V)) { console.error('Uso: node en-vivo.js <versión>'); process.exit(2); }
(async () => { const b = await chromium.launch();
  for (const dev of ['Pixel 7', 'iPhone 13']) { const ctx = await b.newContext({ ...devices[dev] }), errs = [];
    await ctx.route(/googleapis\.com|firebaseio|firebaseapp/, r => r.abort()); ctx.setDefaultTimeout(20000);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => localStorage.setItem('cdv.me', '"Prueba"'));
    await p.goto('https://midiariodeviaje.vercel.app/'); await p.waitForTimeout(3000);
    const sw = await p.evaluate(async () => { await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 15000))]); await new Promise(r => setTimeout(r, 3000)); return (await caches.keys()).join(','); });
    ok(dev + ': versión ' + V + ' instalada', sw.split(',').includes('cdv-shell-v' + V), sw);
    ok(dev + ': 5 pestañas', (await p.$$eval('nav button', a => a.map(x => x.textContent.trim()))).join(',') === 'Itinerario,Lista,Info,Álbum,Viaje');
    await p.locator('.chip[data-day]:not([data-day=""])').nth(1).click(); await p.waitForTimeout(800);
    const rows = await p.$$eval('#iti .base h3', a => a.map(x => x.textContent));
    ok(dev + ': el día 2 empieza y acaba en el hotel', rows.length === 2, rows.join(' / '));
    const tm = await p.$$eval('#iti .stop .tm', a => a.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    ok(dev + ': las horas de fin aparecen (inicio – fin o ~aproximada)', tm.some(x => /~\d\d:\d\d|\d\d:\d\d\s*–?\s*\d\d:\d\d/.test(x)), tm.join(' | '));
    await p.screenshot({ path: (process.env.OUT || '.') + '/en-vivo-' + dev.replace(' ', '') + '.png' });
    ok(dev + ': sin errores de JavaScript', !errs.length, errs.join(' | ')); await ctx.close(); }
  await b.close(); process.exit(bad ? 1 : 0); })();
