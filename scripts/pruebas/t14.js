// Lista: importar tareas desde el Excel, tic verde y sección «Completado» (móvil simulado, sin red ni Firebase)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [ROOT, OUT = 'caps14'] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const T = { html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json', png: 'image/png', webmanifest: 'application/manifest+json' };
const clean = s => String(s || '').replace(/\s+/g, ' ').trim(); let bad = 0;
const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + x : '')); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const mk = async dark => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: dark ? 'dark' : 'light' });
    await ctx.route('**/*', r => { const u = new URL(r.request().url());
      if (u.host === 'app.local') { if (u.pathname === '/config.js') return r.fulfill({ contentType: T.js, body: 'export const firebaseConfig = null;' });
        const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)); if (!fs.existsSync(f)) { errs.push('404 ' + u.pathname); return r.fulfill({ status: 404 }); }
        return r.fulfill({ body: fs.readFileSync(f), contentType: T[f.split('.').pop()] || 'application/octet-stream' }); }
      if (u.host === 'nominatim.openstreetmap.org') return r.fulfill({ contentType: 'application/json', body: '[]' });
      return r.abort(); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
    await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"')); await p.goto('http://app.local/'); await p.waitForTimeout(1500); return { ctx, p }; };
  for (const dark of [false, true]) {
    const { ctx, p } = await mk(dark), sfx = dark ? '-oscuro' : '';
    await p.click('nav button[data-v=viaje]'); await p.setInputFiles('#file', path.join(__dirname, '../excels-prueba/j-listas-en-el-texto.xlsx')); await p.waitForTimeout(1200);
    const pv = clean(await p.textContent('#prev'));
    if (!dark) { ok('vista previa: tareas por fase', pv.includes('6 cosas para la Lista: 4 antes de salir y 2 durante el viaje (1 ya hecha)'), pv.slice(0, 260));
      await p.click('.pvd summary'); await p.locator('.pvd').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/1-vista-previa-lista.png' }); }
    await p.click('[data-imp="new"]'); await p.waitForTimeout(1200); await p.click('nav button[data-v=lista]'); await p.waitForTimeout(400);
    const secs = async () => p.$$eval('#v-lista > .wrap > .sec:not(details)', els => els.map(e => e.querySelectorAll('.td').length));
    ok('pendientes: 3 antes y 2 durante' + sfx, JSON.stringify(await secs()) === '[3,2]', JSON.stringify(await secs()));
    ok('«Completado» con 1, cerrado' + sfx, clean(await p.textContent('#tdDone summary')) === 'Completado1 cosa' && !(await p.$eval('#tdDone', e => e.open)), clean(await p.textContent('#tdDone summary')));
    // marcar «Pasaportes»
    const row = p.locator('.sec:not(details) .td', { hasText: 'Pasaportes' }); await row.locator('.tdc').click(); await p.waitForTimeout(120);
    ok('tic verde al tocar' + sfx, await row.evaluate(e => e.classList.contains('tick') && getComputedStyle(e.querySelector('.tdc')).backgroundColor !== 'rgba(0, 0, 0, 0)'));
    if (!dark) await p.screenshot({ path: OUT + '/2-tic.png' });
    await p.waitForTimeout(700);
    ok('pasa a Completado' + sfx, JSON.stringify(await secs()) === '[2,2]' && clean(await p.textContent('#tdDone summary')) === 'Completado2 cosas', JSON.stringify(await secs()));
    ok('aviso con Deshacer' + sfx, /Completado: Pasaportes/.test(await p.textContent('#toast')) && await p.isVisible('#toastB'));
    // marcar también una de «durante»
    await p.locator('.sec:not(details) .td', { hasText: 'Tarjeta Viva Viagem' }).locator('.tdc').click(); await p.waitForTimeout(800);
    await p.click('#tdDone summary'); await p.waitForTimeout(300);
    const grp = await p.$$eval('#tdDone .tdh', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    ok('Completado separado en antes y durante' + sfx, JSON.stringify(grp) === JSON.stringify(['Antes de salir2', 'Durante el viaje1']), JSON.stringify(grp));
    ok('lo hecho lleva quién lo hizo' + sfx, /hecho por Ana/.test(await p.textContent('#tdDone')));
    await p.locator('#tdDone').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/3-completado' + sfx + '.png' });
    // desmarcar desde Completado
    await p.locator('#tdDone .td', { hasText: 'Pasaportes' }).locator('.tdc').click(); await p.waitForTimeout(800);
    ok('vuelve a pendientes' + sfx, JSON.stringify(await secs()) === '[3,1]' && await p.$eval('#tdDone', e => e.open), JSON.stringify(await secs()));
    // deshacer
    await p.locator('.sec:not(details) .td', { hasText: 'Reservar coche' }).locator('.tdc').click(); await p.click('#toastB'); await p.waitForTimeout(800);
    ok('Deshacer lo deja pendiente' + sfx, JSON.stringify(await secs()) === '[3,1]', JSON.stringify(await secs()));
    const ov = await p.evaluate(() => [...document.querySelectorAll('#v-lista *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length); ok('nada se sale' + sfx, ov === 0, ov);
    // al recargar se mantiene
    await p.reload(); await p.waitForTimeout(1500); await p.click('nav button[data-v=lista]').catch(() => {}); await p.waitForTimeout(400);
    ok('se guarda al recargar' + sfx, clean(await p.textContent('#tdDone summary')) === 'Completado2 cosas', clean(await p.textContent('#tdDone summary').catch(() => '')));
    await ctx.close(); }
  await b.close(); ok('sin errores de JavaScript', !errs.length, errs.join(' | ')); process.exit(bad ? 1 : 0); })();
