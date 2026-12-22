// v20: pestaña Info, recomendaciones en la Lista, diario, libro del viaje y cerrar el viaje.
// Móvil simulado de 390 px, sin Firebase (config null) y con Open-Meteo y el cambio de moneda simulados.
// Uso: node t20.js <app> <capturas>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [ROOT, OUT = 'caps20'] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const T = { html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json', png: 'image/png', webmanifest: 'application/manifest+json' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');
const clean = s => String(s || '').replace(/\s+/g, ' ').trim(); let bad = 0;
const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + String(x).slice(0, 400) : '')); if (!c) bad++; };
const J = f => path.join(__dirname, 'js', f), NET = [];
(async () => {
  const b = await chromium.launch(), errs = [];
  const FXN = {}; // consultas del cambio de cada navegador (claro y oscuro van a la vez)
  const mk = async dark => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light', acceptDownloads: true });
    await ctx.route('**/*', r => { const u = new URL(r.request().url());
      if (u.host === 'app.local') { if (u.pathname === '/config.js') return r.fulfill({ contentType: T.js, body: 'export const firebaseConfig = null;\nexport const codeUrl = "https://github.com/ejemplo/cuaderno";' });
        const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)); if (!fs.existsSync(f)) { errs.push('404 ' + u.pathname); return r.fulfill({ status: 404 }); }
        return r.fulfill({ body: fs.readFileSync(f), contentType: T[f.split('.').pop()] || 'application/octet-stream' }); }
      if (u.host.startsWith('tile')) return r.fulfill({ body: PNG, contentType: 'image/png' });
      if (u.host === 'open.er-api.com') { FXN[dark] = (FXN[dark] || 0) + 1; NET.push(['fx', u.href, r.request().headers().referer || '']); return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ result: 'success', base_code: 'EUR', time_last_update_unix: Math.floor(Date.now() / 1000) - 3600, rates: { EUR: 1, GBP: 0.85, USD: 1.08, JPY: 160 } }) }); }
      if (u.host === 'archive-api.open-meteo.com') { NET.push(['clima', u.href, r.request().headers().referer || '']);
        const a = new Date(u.searchParams.get('start_date')), z = new Date(u.searchParams.get('end_date')), n = Math.round((z - a) / 864e5) + 1;
        return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ daily: { time: Array.from({ length: n }, (_, i) => i), temperature_2m_max: Array.from({ length: n }, (_, i) => 8 + 2 * i), temperature_2m_min: Array.from({ length: n }, (_, i) => 2 + 2 * i), precipitation_sum: Array.from({ length: n }, (_, i) => i ? 4 : 0) } }) }); }
      return r.abort(); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"')); await p.goto('http://app.local/'); await p.waitForTimeout(1500); return { ctx, p }; };
  const imp = async (p, f) => { await p.click('nav button[data-v=viaje]'); await p.setInputFiles('#file', J(f)); await p.waitForTimeout(700); await p.click('[data-imp="new"]'); await p.waitForTimeout(3500); };
  const recs = p => p.$$eval('#v-lista .td', els => els.filter(e => e.querySelector('.rtag')).map(e => e.querySelector('.tdt span').textContent));
  const over = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s + ' *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).map(e => e.tagName + '.' + e.className).slice(0, 5), sel);

  await Promise.all([false, true].map(async dark => { const sfx = dark ? '-oscuro' : '';
    const { ctx, p } = await mk(dark);
    // ---------- Londres: importar → recomendaciones
    await imp(p, 'londres.json'); await p.waitForTimeout(3000);
    ok('aviso de recomendaciones añadidas' + sfx, /Añadidas 7 recomendaciones a la Lista/.test(await p.textContent('#toastT')), await p.textContent('#toastT'));
    await p.click('nav button[data-v=lista]'); await p.waitForTimeout(400);
    let rs = await recs(p); console.log(rs.join('\n'));
    ok('recomendaciones de Londres' + sfx, rs.length === 7 && ['Adaptador de enchufe tipo G para Reino Unido', 'libra esterlina', 'ETA de Reino Unido', 'Tarjeta Sanitaria Europea', 'roaming', 'Ropa de abrigo', 'Paraguas'].every(k => rs.some(x => x.includes(k))), rs.length);
    ok('las ideas repetidas desaparecen (adaptador, tarjeta sanitaria)' + sfx, !/Cargadores y adaptador|Tarjeta sanitaria europea/.test(await p.textContent('.sugs')), clean(await p.textContent('.sugs')));
    ok('explica qué son las recomendadas' + sfx, /Quita con × las que no te sirvan/.test(await p.textContent('#v-lista')));
    ok('nada se sale en la Lista' + sfx, !(await over(p, '#v-lista')).length, (await over(p, '#v-lista')).join(','));
    await p.screenshot({ path: OUT + '/1-lista-recomendaciones' + sfx + '.png' });
    // quitar la del adaptador
    await p.click('[data-tdrec="r-plug-G"]'); await p.waitForTimeout(400);
    rs = await recs(p); ok('× quita la recomendación' + sfx, rs.length === 6 && !rs.some(x => x.includes('Adaptador')) && /Recomendación quitada/.test(await p.textContent('#toastT')), rs.length + ' ' + await p.textContent('#toastT'));
    ok('se puede volver a poner' + sfx, /Has quitado 1 recomendación/.test(clean(await p.textContent('#v-lista'))));
    // quitar otra desde «Editar → Eliminar»
    await p.click('[data-tdedit="r-roam"]'); await p.click('#tdDel'); await p.waitForTimeout(400);
    ok('Eliminar en una recomendación también la quita para siempre' + sfx, /Has quitado 2 recomendaciones/.test(clean(await p.textContent('#v-lista'))));
    // tras recargar no vuelven
    await p.reload(); await p.waitForTimeout(4500); await p.click('nav button[data-v=lista]'); await p.waitForTimeout(400);
    rs = await recs(p); ok('al volver a abrir no vuelven las quitadas ni se duplican' + sfx, rs.length === 5 && !rs.some(x => /Adaptador|roaming/.test(x)), rs.join(' | '));
    if (!dark) { await p.click('#recBack'); await p.waitForTimeout(2500); rs = await recs(p); ok('«Volver a ponerlas» las recupera', rs.length === 7, rs.length); }

    // ---------- Info
    await p.click('nav button[data-v=info]'); await p.waitForTimeout(1500);
    const inf = clean(await p.textContent('#v-info')); console.log(inf.slice(0, 900));
    ok('Info: tarjeta de Reino Unido con sus ciudades' + sfx, /🇬🇧\s*Reino Unido/.test(inf) && /Londres, Edimburgo/.test(inf) && !/🇪🇸/.test(inf), inf.slice(0, 120));
    ok('Info: hora' + sfx, /1 h menos que en España · ahora allí son las \d\d:\d\d/.test(inf));
    ok('Info: moneda y cambio' + sfx, /Libra esterlina \(GBP\): 1 € = 0,85 £/.test(inf));
    ok('Info: enchufes' + sfx, /Tipo G · 230 V\. Hace falta adaptador tipo G/.test(inf));
    ok('Info: emergencias con enlace para llamar' + sfx, await p.locator('#v-info a[href="tel:999"]').count() === 1 && /\+44/.test(inf));
    ok('Info: conducción, idioma, tiempo, entrada, sanidad y móvil' + sfx, /Se conduce por la izquierda/.test(inf) && /Inglés/.test(inf) && /Hace un año, esos mismos días: máximas de unos 10° \(hasta 12°\) y mínimas de unos 4° \(hasta 2°\); llovió 2 de 3 días/.test(inf) && /ETA de Reino Unido/.test(inf) && /Tarjeta Sanitaria Europea/.test(inf) && /roaming puede salir caro/.test(inf));
    ok('Info: enlace a Exteriores' + sfx, await p.locator('#v-info a[href*="exteriores.gob.es"]').count() === 1);
    await p.fill('[data-fx="GBP"][data-fxs="l"]', '20'); await p.waitForTimeout(100);
    ok('conversor: 20 £ → euros' + sfx, await p.inputValue('[data-fx="GBP"][data-fxs="e"]') === '23,53', await p.inputValue('[data-fx="GBP"][data-fxs="e"]'));
    await p.fill('[data-fx="GBP"][data-fxs="e"]', '100'); await p.waitForTimeout(100);
    ok('conversor: 100 € → libras' + sfx, await p.inputValue('[data-fx="GBP"][data-fxs="l"]') === '85');
    ok('nada se sale en Info' + sfx, !(await over(p, '#v-info')).length, (await over(p, '#v-info')).join(','));
    await p.screenshot({ path: OUT + '/2-info' + sfx + '.png', fullPage: false });
    await p.evaluate(() => document.querySelector('#v-info').scrollTop = 99999); await p.waitForTimeout(200); await p.screenshot({ path: OUT + '/3-info-abajo' + sfx + '.png' });
    // datos importantes
    await p.click('#infEd'); await p.fill('#inf-seguro', 'Seguros Ejemplo · póliza 12345\nAsistencia: +34 900 000 000'); await p.fill('#inf-contacto', 'Mamá 600 000 000'); await p.click('#dlgF button[type=submit]'); await p.waitForTimeout(400);
    ok('datos importantes guardados, con teléfonos que se pueden tocar' + sfx, await p.locator('#v-info a[href="tel:+34900000000"]').count() === 1 && await p.locator('#v-info a[href="tel:600000000"]').count() === 1 && /póliza 12345/.test(await p.textContent('#v-info')));
    await p.reload(); await p.waitForTimeout(2000); await p.click('nav button[data-v=info]').catch(() => {}); await p.waitForTimeout(1200);
    ok('datos importantes y cambio siguen al recargar (sin pedir otra vez el cambio)' + sfx, /póliza 12345/.test(await p.textContent('#v-info')) && /0,85 £/.test(clean(await p.textContent('#v-info'))) && FXN[dark] === 1, FXN[dark] + ' ' + clean(await p.textContent('#v-info')).slice(0, 300));

    // ---------- diario
    await p.click('nav button[data-v=itinerario]'); await p.waitForTimeout(400); await p.click('.dcard >> nth=0'); await p.waitForTimeout(400);
    ok('el día tiene sección Diario' + sfx, /Diario\s*Escribir/.test(await p.textContent('#iti')));
    await p.click('[data-dyw]'); await p.fill('#dyT', 'Llegamos con lluvia.\nEl museo, increíble.'); await p.click('#dlgF button[type=submit]'); await p.waitForTimeout(400);
    ok('entrada del diario guardada con autora' + sfx, /Llegamos con lluvia\.\s*El museo, increíble\.\s*Ana/.test(await p.textContent('.dy')) && /Editar lo mío/.test(await p.textContent('#iti')));
    await p.locator('.dy').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/4-diario' + sfx + '.png' });
    await p.click('.chips button >> nth=0').catch(() => {}); await p.waitForTimeout(400);
    ok('el resumen marca el día con diario' + sfx, /· diario/.test(await p.textContent('.dcard >> nth=0')), clean(await p.textContent('.dcard >> nth=0')).slice(0, 120));

    // ---------- libro
    await p.click('nav button[data-v=viaje]'); await p.click('[data-dl="book"]'); await p.waitForTimeout(1200);
    const bk = clean(await p.textContent('#bookC'));
    ok('libro: portada, ruta y días con el diario' + sfx, await p.isVisible('#book') && /Escapada a Londres/.test(bk) && /Del miércoles 20 de enero al viernes 22 de enero de 2027/.test(bk) && /Ana y Luis/.test(bk) && await p.locator('#bookC svg.bkmap polyline').count() >= 2 && /Día 1/.test(bk) && /Llegamos con lluvia/.test(bk) && /Reino Unido/.test(bk), bk.slice(0, 300));
    await p.screenshot({ path: OUT + '/5-libro' + sfx + '.png' });
    if (!dark) {
      await p.emulateMedia({ media: 'print' }); const pr = await p.evaluate(() => ({ main: getComputedStyle(document.querySelector('main')).display, bar: getComputedStyle(document.querySelector('.bkbar')).display, book: getComputedStyle(document.querySelector('#book')).position }));
      ok('al imprimir solo sale el libro', pr.main === 'none' && pr.bar === 'none' && pr.book === 'static', JSON.stringify(pr));
      await p.pdf({ path: OUT + '/libro.pdf', format: 'A4' }); await p.emulateMedia({ media: 'screen' });
      const [d] = await Promise.all([p.waitForEvent('download'), p.click('#bkD')]); const f = path.join(OUT, d.suggestedFilename()); await d.saveAs(f); const h = fs.readFileSync(f, 'utf8');
      ok('libro descargado como .html autónomo', /libro del viaje\.html$/.test(f) && /<style>\.bk\{/.test(h) && /Llegamos con lluvia/.test(h) && !/<script/i.test(h), f);
      await p.keyboard.press('Escape'); ok('Escape cierra el libro', !(await p.isVisible('#book'))); }
    else await p.click('#bkX');

    // ---------- Nueva York (coche, 120 V, ESTA) y Sevilla
    if (!dark) {
      await imp(p, 'nuevayork.json'); await p.click('nav button[data-v=lista]'); await p.waitForTimeout(400); rs = await recs(p); console.log(rs.join('\n'));
      ok('recomendaciones de EE. UU.', ['tipo A', 'acepten 120 V', 'dólar estadounidense', 'ESTA', 'roaming', 'Permiso internacional de conducir'].every(k => rs.some(x => x.includes(k))) && !rs.some(x => /Seguro de viaje/.test(x)) && !rs.some(x => /Sanitaria/.test(x)), rs.length);
      await p.click('nav button[data-v=info]'); await p.waitForTimeout(1500); const iu = clean(await p.textContent('#v-info'));
      ok('Info de EE. UU.: 120 V, 911, varias zonas horarias no, derecha', /120 V/.test(iu) && /911/.test(iu) && /6 h menos que en España/.test(iu) && /Se conduce por la derecha/.test(iu) && /seguro de viaje/.test(iu), iu.slice(0, 500));
      await p.screenshot({ path: OUT + '/6-info-eeuu.png' });
      await imp(p, 'sevilla.json'); await p.click('nav button[data-v=lista]'); await p.waitForTimeout(400); rs = await recs(p);
      ok('viaje por España: solo la ropa', rs.length === 2 && rs.every(x => /abrigo|Paraguas/i.test(x)), rs.join(' | '));
      await p.click('nav button[data-v=info]'); await p.waitForTimeout(1200); const ie = clean(await p.textContent('#v-info'));
      ok('Info de un viaje por España', /Viaje por España/.test(ie) && /Hace un año/.test(ie), ie.slice(0, 300)); }

    // ---------- Lisboa (ya pasó): sin recomendaciones; fotos, libro con fotos y cerrar el viaje
    if (!dark) {
      await imp(p, 'lisboa.json'); await p.click('nav button[data-v=lista]'); await p.waitForTimeout(400);
      ok('un viaje que ya pasó no recibe recomendaciones', !(await recs(p)).length);
      await p.click('nav button[data-v=album]'); await p.selectOption('#upDay', '2026-11-02');
      await p.setInputFiles('[data-upday="sel"]', ['foto0.jpg', 'foto1.jpg', 'foto2.jpg'].map(f => path.join(__dirname, f))); await p.waitForTimeout(9000);
      ok('3 fotos en el álbum', await p.locator('.alb button').count() === 3);
      ok('el álbum propone cerrar el viaje', /¿Ya habéis vuelto\?/.test(await p.textContent('#v-album')));
      await p.screenshot({ path: OUT + '/7-album-cerrar.png' });
      await p.click('[data-book]'); await p.waitForTimeout(500); await p.waitForFunction(() => /Fotos listas/.test(document.querySelector('#bkS').textContent), null, { timeout: 20000 }).catch(() => {});
      const ims = await p.$$eval('#bookC img', a => a.map(i => i.src.length)); ok('libro con las fotos en buen tamaño', ims.length === 3 && ims.every(n => n > 30000), ims.join(','));
      await p.evaluate(() => document.querySelector('#book').scrollTop = 99999); await p.screenshot({ path: OUT + '/8-libro-fotos.png' }); await p.click('#bkX');
      await p.click('#closeGo'); await p.waitForTimeout(300);
      ok('cerrar: explica que el viaje se queda y el botón empieza desactivado', /se queda en la app tal cual/.test(await p.textContent('#dlgF')) && await p.isDisabled('#arGo') && !/aún no ha terminado/.test(await p.textContent('#dlgF')));
      const [d] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('#dlgF [data-dl="zip"]')]); const zf = path.join(OUT, d.suggestedFilename()); await d.saveAs(zf);
      ok('cerrar: zip con los originales', fs.statSync(zf).size > 300000, fs.statSync(zf).size);
      await p.screenshot({ path: OUT + '/9-cerrar.png' });
      await p.check('#arOk'); await p.click('#arGo'); await p.waitForTimeout(4000);
      ok('cerrar: aviso final', /Viaje cerrado: 3 fotos en tamaño recuerdo/.test(await p.textContent('#toastT')), await p.textContent('#toastT'));
      ok('álbum: viaje cerrado', /Viaje cerrado el /.test(await p.textContent('#v-album')) && !(await p.locator('#closeGo').count()));
      await p.click('.alb button >> nth=0'); await p.waitForTimeout(800); const src = await p.getAttribute('#lbs figure img', 'src');
      ok('foto en tamaño recuerdo (no la miniatura)', /tamaño recuerdo/.test(await p.textContent('#lbI')) && src.length > 30000, src.length);
      await p.click('#lbX'); await p.click('nav button[data-v=viaje]'); await p.waitForTimeout(300);
      ok('mis viajes: «Recuerdo»', /Lisboa en otoño.*Recuerdo/.test(clean(await p.textContent('#trips'))), clean(await p.textContent('#trips')).slice(0, 300));
      await p.click('nav button[data-v=itinerario]'); await p.click('.dcard >> nth=0'); await p.waitForTimeout(300);
      ok('el itinerario y el diario siguen ahí', /Castelo de São Jorge/.test(await p.textContent('#iti')) && /Diario/.test(await p.textContent('#iti')));
      ok('Acerca de: fuentes nuevas', await (async () => { await p.click('nav button[data-v=viaje]'); const a = clean(await p.textContent('#aboutCard')); return /PlugWise/.test(a) && /Open-Meteo/.test(a) && /Exchange Rate API/.test(a) && /country-coder/.test(a); })()); }
    await ctx.close(); }));
  // Lo que sale a internet: zona redondeada y sin el enlace del viaje
  ok('peticiones de clima con la zona redondeada', NET.filter(x => x[0] === 'clima').every(x => /latitude=-?\d+(\.\d)?&longitude=-?\d+(\.\d)?&/.test(x[1])), NET.filter(x => x[0] === 'clima').map(x => x[1].split('?')[1].slice(0, 60)).join(' | '));
  ok('sin el enlace del viaje en el Referer', NET.every(x => !x[2].includes('#') && !/\/#?\//.test(x[2].replace(/^https?:\/\/[^/]+\/?/, ''))), NET.map(x => x[2]).join(','));
  await b.close(); ok('sin errores de JavaScript', !errs.length, errs.join(' | ')); process.exit(bad ? 1 : 0); })();
