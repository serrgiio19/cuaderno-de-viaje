// Correcciones del repaso: libro con estilo sin pasar por Info, «atrás» cierra el libro, conversor no se borra al sincronizar, vista de ordenador
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const ROOT = process.argv[2]; let bad = 0;
const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + x : '')); if (!c) bad++; };
(async () => { const b = await chromium.launch(), errs = [];
  const mk = async vp => { const ctx = await b.newContext({ viewport: vp });
    await ctx.route('**/*', r => { const u = new URL(r.request().url());
      if (u.host === 'open.er-api.com') return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ result: 'success', time_last_update_unix: 1765400000, rates: { GBP: 0.85 } }) });
      if (u.host !== 'app.local') return r.abort(); if (u.pathname === '/config.js') return r.fulfill({ contentType: 'application/javascript', body: 'export const firebaseConfig = null;' });
      const f = path.join(ROOT, u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname)); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }) : r.fulfill({ status: 404 }); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"')); await p.goto('http://app.local/'); await p.waitForTimeout(1500); return { ctx, p }; };
  let { ctx, p } = await mk({ width: 390, height: 844 });
  await p.click('nav button[data-v=viaje]'); await p.click('[data-dl="book"]'); await p.waitForTimeout(2500);
  ok('el libro conserva su formato aunque no se haya abierto Info', await p.$eval('#bookC', e => !!e.querySelector('style')) && /Portugal/.test(await p.textContent('#bookC .bkc')));
  await p.goBack(); await p.waitForTimeout(400);
  ok('«atrás» cierra el libro y deja la app abierta', !(await p.isVisible('#book')) && p.url().startsWith('http://app.local/') && await p.isVisible('nav'), p.url());
  await p.click('[data-dl="book"]'); await p.waitForTimeout(500); await p.click('#bkX'); await p.waitForTimeout(400);
  ok('la × también cierra', !(await p.isVisible('#book')));
  // conversor: una lista nueva por otro lado no borra lo que se escribe
  await p.click('nav button[data-v=viaje]'); await p.setInputFiles('#file', path.join(__dirname, 'js/londres.json')); await p.waitForTimeout(700); await p.click('[data-imp="new"]'); await p.waitForTimeout(3500);
  await p.click('nav button[data-v=info]'); await p.waitForTimeout(1500); await p.fill('[data-fx="GBP"][data-fxs="l"]', '37');
  await p.evaluate(() => { document.querySelector('#v-info').dispatchEvent(new Event('x')); }); await p.evaluate(() => new Promise(r => requestAnimationFrame(r)));
  ok('lo escrito en el conversor se mantiene', await p.inputValue('[data-fx="GBP"][data-fxs="l"]') === '37');
  await ctx.close();
  ({ ctx, p } = await mk({ width: 1280, height: 800 }));
  await p.click('nav button[data-v=viaje]'); await p.setInputFiles('#file', path.join(__dirname, 'js/londres.json')); await p.waitForTimeout(700); await p.click('[data-imp="new"]'); await p.waitForTimeout(3500);
  await p.click('nav button[data-v=info]'); await p.waitForTimeout(1500); await p.screenshot({ path: 'caps20/ordenador-info.png' });
  await p.click('nav button[data-v=lista]'); await p.waitForTimeout(500); await p.screenshot({ path: 'caps20/ordenador-lista.png' });
  await ctx.close(); await b.close(); ok('sin errores de JavaScript', !errs.length, errs.join(' | ')); process.exit(bad ? 1 : 0); })();
