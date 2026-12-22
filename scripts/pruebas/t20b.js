// Diario con las reglas de Firebase sin publicar (Firestore falso que niega «diary») y con ellas publicadas
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], FAKE = path.join(__dirname, 'fake'); let bad = 0; const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + x : '')); if (!c) bad++; };
(async () => { const b = await chromium.launch(), errs = [];
  for (const deny of [true, false]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.host !== 'app.local') return r.abort();
      if (u.pathname === '/config.js') return r.fulfill({ contentType: 'application/javascript', body: 'export const firebaseConfig = { projectId: "prueba" };' });
      if (/^\/lib\/firebase-(app|firestore)\.js$/.test(u.pathname)) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(FAKE, path.basename(u.pathname))) });
      const f = path.join(ROOT, u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname)); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }) : r.fulfill({ status: 404 }); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(d => { localStorage.setItem('cdv.me', '"Ana"'); if (d) window.__deny = ['diary']; }, deny);
    await p.goto('https://app.local/'); await p.waitForTimeout(2000);
    await p.click('nav button[data-v=viaje]'); await p.click('#shareGo'); await p.waitForTimeout(2500);
    await p.click('nav button[data-v=itinerario]'); await p.waitForTimeout(400); if (await p.locator('.dcard').count()) await p.click('.dcard >> nth=0'); await p.waitForTimeout(500);
    const txt = (await p.textContent('#iti')).replace(/\s+/g, ' ');
    if (deny) ok('sin reglas: aviso y botón desactivado', /El diario aún no funciona en la nube/.test(txt) && await p.isDisabled('[data-dyw]'));
    else { await p.click('[data-dyw]'); await p.fill('#dyT', 'Hola desde la nube'); await p.click('#dlgF button[type=submit]'); await p.waitForTimeout(500);
      ok('con reglas: se guarda en «diary»', await p.evaluate(() => [...window.__fakeDB.entries()].some(([k, v]) => /\/diary\/d-\d{4}-\d\d-\d\d-\w+$/.test(k) && v.text === 'Hola desde la nube' && v.by === 'Ana'))); }
    await ctx.close(); }
  await b.close(); ok('sin errores de JavaScript', !errs.length, errs.join(' | ')); process.exit(bad ? 1 : 0); })();
