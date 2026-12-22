// Repaso completo de «Cuaderno de viaje»: recorre todas las pantallas y pulsa los botones principales.
// Uso: node t12.js <app> <capturas> [online|offline]   (nunca usa Firebase: config.js = null)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [ROOT, OUT = 'caps9', NET = 'online'] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const R = []; const ok = (n, c, i = '') => R.push([c ? 'OK ' : 'MAL', n, i]);

(async () => {
  const b = await chromium.launch(NET === 'online' ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ignoreHTTPSErrors: true, acceptDownloads: true });
  const errs = [], geo = [];
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.host === 'app.local') {
      if (u.pathname === '/config.js') return r.fulfill({ status: 200, contentType: TYPES.js, body: 'export const firebaseConfig = null;' });
      const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[f.split('.').pop()] || 'application/octet-stream' });
    }
    if (u.host.startsWith('tile')) return r.fulfill({ status: 200, body: PNG, contentType: 'image/png' });
    if (u.host === 'nominatim.openstreetmap.org') { geo.push(u.searchParams.get('q')); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ display_name: 'Elevador de Santa Justa, Lisboa', lat: '38.7121', lon: '-9.1394' }]) }); }
    if (u.host === 'routing.openstreetmap.de') return NET === 'online' ? r.continue() : r.abort();
    return r.abort();
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('Error JS: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|bad HTTP response code \(404\)/.test(m.text())) errs.push('Consola: ' + m.text().slice(0, 200)); });
  await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"'));
  const shot = async n => { await p.waitForTimeout(400); await p.screenshot({ path: path.join(OUT, n + '.png') }); };
  const step = async (n, fn) => { try { await fn(); } catch (e) { R.push(['MAL', 'Paso «' + n + '» falló', e.message.split('\n')[0]]); await p.keyboard.press('Escape').catch(() => {}); await p.keyboard.press('Escape').catch(() => {}); } };
  const dl = async (sel) => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click(sel)]); const f = path.join(OUT, d.suggestedFilename()); await d.saveAs(f); return f; };
  const toast = async () => clean(await p.textContent('#toast'));

  await p.goto('https://app.local/'); await p.waitForTimeout(2500);
  const id = await p.evaluate(() => (location.hash.match(/#\/(\w+)/) || [])[1]);
  await step('arranque', async () => { ok('arranca con el ejemplo', /Portugal/.test(await p.textContent('#tName')), clean(await p.textContent('#tSub'))); ok('abre en el día de hoy', /hoy/.test(await p.textContent('.dhead'))); });

  // ---------- resumen, navegación por días y enlaces
  await step('resumen', async () => {
    await p.click('.chip[data-day=""]'); await p.waitForTimeout(400);
    ok('resumen: 7 tarjetas de día', await p.locator('.dcard').count() === 7);
    ok('resumen: marcadores de todas las paradas', await p.locator('.mk').count() === 28, await p.locator('.mk').count());
    await shot('01-resumen');
    await p.click('.dcard >> nth=1'); await p.waitForTimeout(300);
    ok('tarjeta → día 2', /Día 2 de 7/.test(await p.textContent('.dhead h2')));
    await p.click('[data-dnav="1"]'); await p.waitForTimeout(300);
    ok('flecha → día 3', /Día 3 de 7/.test(await p.textContent('.dhead h2')));
    ok('la dirección guarda el día', /\/dia-3$/.test(await p.evaluate(() => location.hash)));
    await p.evaluate(i => location.hash = '#/' + i + '/dia-5', id); await p.waitForTimeout(500);
    ok('abrir #/viaje/dia-5 lleva al día 5', /Día 5 de 7/.test(await p.textContent('.dhead h2')));
    await p.evaluate(i => location.hash = '#/' + i + '/lista', id); await p.waitForTimeout(500);
    ok('abrir #/viaje/lista lleva a la Lista', await p.locator('#v-lista.on').count() === 1);
    await p.evaluate(i => location.hash = '#/' + i + '/gastos', id); await p.waitForTimeout(500);
    ok('un enlace antiguo a /gastos abre el itinerario', await p.locator('#v-itinerario.on').count() === 1);
    ok('ya no hay pestaña Gastos', await p.locator('nav button[data-v=gastos]').count() === 0 && await p.locator('#v-gastos').count() === 0);
    await p.click('nav button[data-v=itinerario]'); await p.click('.chip[data-day=""]'); await p.click('.dcard >> nth=0'); await p.waitForTimeout(400);
  });

  // ---------- trayectos y transporte público (día 1, Lisboa)
  await step('trayectos', async () => {
    await p.waitForTimeout(NET === 'online' ? 6000 : 800);
    const legs = await p.$$eval('.leg .lgb', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    console.log('Trayectos día 1:', legs);
    ok('día 1: hay trayectos', legs.length >= 3);
    const tp = legs.filter(x => /transporte público/.test(x));
    ok('más de 2 km sin coche → transporte público por defecto', tp.length >= 1, tp.join(' | '));
    await p.locator('.lgb').first().click(); await p.waitForTimeout(NET === 'online' ? 2500 : 400);
    const opts = await p.$$eval('.lgo button', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    console.log('Opciones del primer trayecto:', opts);
    ok('al tocar un trayecto se ven las 3 opciones con su tiempo', opts.length === 3 && opts.every(x => /\d/.test(x)), opts.join(' | '));
    const href = await p.getAttribute('.lgo a', 'href');
    ok('enlace a Google Maps con la ruta', /google\.com\/maps\/dir\/.*origin=.*destination=.*travelmode=/.test(href), href);
    await shot('02-trayecto-opciones');
    await p.click('.lgo button[data-mode="transporte"]'); await p.waitForTimeout(500);
    const t1 = clean(await p.locator('.lgb').first().textContent());
    ok('elegir «Transporte» lo guarda', /transporte público/.test(t1), t1);
    await p.locator('.lgb').first().click(); await p.waitForTimeout(200);
    ok('con transporte, el enlace pide horarios (travelmode=transit)', /travelmode=transit/.test(await p.getAttribute('.lgo a', 'href')));
    await p.locator('.lgb').first().click();
    ok('línea de puntos en el mapa para el transporte', await p.$$eval('.leaflet-overlay-pane path', e => e.some(x => x.getAttribute('stroke-dasharray') === '1 9')));
    await shot('03-dia1-transporte');
    // Día 4: con coche de alquiler los trayectos van en coche
    await p.click('[data-dnav="1"]'); await p.click('[data-dnav="1"]'); await p.click('[data-dnav="1"]'); await p.waitForTimeout(NET === 'online' ? 4000 : 500);
    const l4 = await p.$$eval('.leg', e => e.filter(x => !x.previousElementSibling?.classList.contains('base') && !x.nextElementSibling?.classList.contains('base')).map(x => x.querySelector('.lgb').textContent.replace(/\s+/g, ' ').trim()));
    console.log('Trayectos día 4:', l4);
    ok('día 4 (coche de alquiler): trayectos en coche', l4.length >= 2 && l4.every(x => /en coche/.test(x)));
    await p.click('[data-dnav="1"]'); await p.waitForTimeout(NET === 'online' ? 4000 : 500);
    const l5 = await p.$$eval('.leg', e => e.filter(x => !x.previousElementSibling?.classList.contains('base') && !x.nextElementSibling?.classList.contains('base')).map(x => x.querySelector('.lgb').textContent.replace(/\s+/g, ' ').trim()));
    console.log('Trayectos día 5:', l5);
    ok('día 5: tras devolver el coche ya no va en coche', !l5.some((x, i) => i > 0 && /en coche/.test(x)), l5.join(' | '));
  });

  // ---------- tic → siguiente tramo
  await step('tic', async () => {
    await p.click('.chip[data-day=""]'); await p.click('.dcard >> nth=1'); await p.waitForTimeout(400);
    const st = p.locator('.stop').first(); if (await st.locator('[data-done][aria-pressed=true]').count()) { await st.locator('[data-done]').click(); await p.waitForTimeout(300); }
    await st.locator('[data-done]').click(); await p.waitForTimeout(1200);
    const sel = await p.evaluate(() => document.querySelector('.stop.sel h3')?.textContent);
    const want = await p.evaluate(() => 0); // la siguiente pendiente: el ejemplo marca hechas las paradas ya pasadas
    ok('el tic resalta la siguiente parada pendiente', /Pena/.test(sel || ''), sel);
    ok('la tarjeta del mapa dice cuánto se tarda', /min/.test(await p.textContent('#mCard')), clean(await p.textContent('#mCard')));
  });

  // ---------- paradas: nueva, buscar, tocar en el mapa, editar, borrar y deshacer
  await step('paradas', async () => {
    await p.click('#addStop2'); await p.fill('#fT', 'Elevador de Santa Justa'); await p.fill('#fC', 'Lisboa'); await p.fill('#fH', '17:00');
    await p.click('#fFind'); await p.waitForTimeout(1500); await p.click('[data-geo="0"]');
    ok('buscar por nombre rellena las coordenadas', (await p.inputValue('#fLa')) === '38.7121');
    await p.click('#dlgF button[type=submit]'); await p.waitForTimeout(500);
    ok('la parada nueva aparece en el día', await p.locator('.stop', { hasText: 'Santa Justa' }).count() === 1);
    await p.locator('.stop', { hasText: 'Santa Justa' }).locator('[data-edit]').click(); await p.click('#fPick'); await p.waitForTimeout(400);
    ok('«Tocar en el mapa» muestra el aviso', !(await p.locator('#pick').isHidden()));
    const bx = await p.locator('#map').boundingBox(); await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.waitForTimeout(500);
    ok('tocar el mapa vuelve al formulario con la ubicación', await p.evaluate(() => document.querySelector('#dlg').open) && (await p.inputValue('#fLa')) !== '38.7121');
    await p.click('#fX');
    await p.locator('.stop', { hasText: 'Santa Justa' }).locator('[data-edit]').click(); await p.click('#fDel'); await p.waitForTimeout(300);
    ok('eliminar parada', await p.locator('.stop', { hasText: 'Santa Justa' }).count() === 0);
    await p.click('#toastB'); await p.waitForTimeout(300);
    ok('deshacer recupera la parada', await p.locator('.stop', { hasText: 'Santa Justa' }).count() === 1);
    // parada sin ubicación → «Ubicar en el mapa»
    await p.click('#addStop2'); await p.fill('#fT', 'Museu do Azulejo'); await p.click('#dlgF button[type=submit]'); await p.waitForTimeout(400);
    ok('aviso de paradas sin ubicación', await p.locator('#geoGo').count() === 1);
    await p.click('#geoGo'); await p.waitForTimeout(2500);
    ok('«Ubicar en el mapa» las sitúa', await p.locator('#geoGo').count() === 0, await toast());
  });

  // ---------- lista
  await step('lista', async () => {
    await p.click('nav button[data-v=lista]'); await p.waitForTimeout(400);
    const hd = clean(await p.textContent('#v-lista .albh'));
    ok('lista del ejemplo: 8 cosas, 5 hechas', await p.locator('.td').count() === 8 && /5 de 8 hechas/.test(hd), hd);
    ok('durante el viaje, el campo nuevo propone «Durante el viaje»', (await p.inputValue('#tdP')) === 'durante');
    await p.fill('#tdI', 'Adaptador de enchufe inglés'); await p.selectOption('#tdP', 'antes'); await p.press('#tdI', 'Enter'); await p.waitForTimeout(400);
    ok('añadir con Intro', await p.locator('.td', { hasText: 'Adaptador de enchufe inglés' }).count() === 1);
    ok('tras añadir, el campo queda vacío y listo para otra', (await p.inputValue('#tdI')) === '' && await p.evaluate(() => document.activeElement?.id) === 'tdI');
    ok('va a «Antes de salir»', await p.locator('.sec', { hasText: 'Antes de salir' }).locator('.td', { hasText: 'Adaptador' }).count() === 1);
    await p.locator('.td', { hasText: 'Adaptador' }).locator('[data-tdone]').click(); await p.waitForTimeout(800);
    const row = p.locator('#tdDone .td', { hasText: 'Adaptador' });
    ok('marcar como hecho: pasa a «Completado» (y quién)', await row.count() === 1 && await row.evaluate(e => e.classList.contains('dn')) && /hecho por Ana/.test(await row.textContent()));
    await p.click('#tdDone summary'); await row.locator('[data-tdone]').click(); await p.waitForTimeout(800);
    ok('desmarcar: vuelve a pendientes', !(await p.locator('.td', { hasText: 'Adaptador' }).evaluate(e => e.classList.contains('dn'))) && await p.locator('#tdDone .td', { hasText: 'Adaptador' }).count() === 0);
    await p.locator('.td', { hasText: 'Adaptador' }).locator('[data-tdedit]').click(); await p.waitForTimeout(200);
    await p.fill('#tdT', 'Adaptador de enchufe UK'); await p.selectOption('#tdU', 'Luis'); await p.selectOption('#tdW', 'durante');
    await p.click('#dlgF button[type=submit]'); await p.waitForTimeout(400);
    const r2 = p.locator('.td', { hasText: 'Adaptador de enchufe UK' });
    ok('editar: texto, para quién y cuándo', await r2.count() === 1 && /Para Luis/.test(await r2.textContent()) && await p.locator('.sec', { hasText: 'Durante el viaje' }).locator('.td', { hasText: 'UK' }).count() === 1);
    await r2.locator('[data-tdedit]').click(); await p.click('#tdDel'); await p.waitForTimeout(300);
    ok('eliminar de la lista', await p.locator('.td', { hasText: 'UK' }).count() === 0, await toast());
    await p.click('#toastB'); await p.waitForTimeout(300);
    ok('deshacer lo recupera', await p.locator('.td', { hasText: 'UK' }).count() === 1);
    const sg = p.locator('[data-tdsug]').first(), sgt = clean(await sg.textContent()).replace(/^\+ /, '');
    await sg.click(); await p.waitForTimeout(300);
    ok('añadir una idea con un toque', await p.locator('.td', { hasText: sgt }).count() === 1 && await p.locator('[data-tdsug]', { hasText: sgt }).count() === 0, sgt);
    ok('con el viaje empezado no se proponen ideas de «Antes de salir»', await p.locator('.sec', { hasText: 'Antes de salir' }).locator('[data-tdsug]').count() === 0);
    await shot('04-lista');
  });

  // ---------- viaje: ajustes, tipo de cambio, descargas
  await step('ajustes', async () => {
    await p.click('nav button[data-v=viaje]'); await p.waitForTimeout(400);
    ok('sin Firebase, explica que no puede compartir', /no está conectada a la nube/.test(await p.textContent('#shareCard')));
    ok('ajustes sin moneda ni presupuesto', await p.locator('#sCur,#sBud,[data-rate]').count() === 0);
    ok('sin Firebase no se muestra el espacio en la nube', await p.locator('#spaceCard').isHidden());
    await p.fill('#sPpl', 'Ana, Luis, Marta');
    await p.click('#setF button[type=submit]'); await p.waitForTimeout(400);
    await p.click('nav button[data-v=lista]'); await p.waitForTimeout(300);
    await p.locator('[data-tdedit]').first().click(); await p.waitForTimeout(200);
    const opts = await p.$$eval('#tdU option', e => e.map(x => x.textContent));
    ok('los viajeros de Ajustes salen en «Para»', ['Cualquiera', 'Ana', 'Luis', 'Marta'].every(x => opts.includes(x)), opts.join(', '));
    await p.click('#tdX');
  });
  let jsonF, xlsxF;
  await step('descargas', async () => {
    await p.click('nav button[data-v=viaje]'); await p.waitForTimeout(300);
    xlsxF = await dl('[data-dl="xlsx"]'); const ics = await dl('[data-dl="ics"]'); const html = await dl('[data-dl="html"]'); jsonF = await dl('[data-dl="json"]'); const tpl = await dl('[data-dl="tpl"]');
    const icsT = fs.readFileSync(ics, 'utf8'), htmlT = fs.readFileSync(html, 'utf8'), js = JSON.parse(fs.readFileSync(jsonF, 'utf8'));
    ok('Excel descargado', fs.statSync(xlsxF).size > 5000, path.basename(xlsxF));
    ok('calendario: un evento por parada con fecha', (icsT.match(/BEGIN:VEVENT/g) || []).length === js.stops.filter(s => s.date).length, (icsT.match(/BEGIN:VEVENT/g) || []).length);
    ok('copia HTML con itinerario y lista, sin gastos', /Día 1/.test(htmlT) && /Lista/.test(htmlT) && /☑/.test(htmlT) && !/Gastos/.test(htmlT));
    ok('copia JSON con paradas y lista, sin gastos', js.stops.length >= 29 && js.todos.length === 10 && !js.exps && !js.cur, js.stops.length + ' paradas, ' + js.todos.length + ' cosas');
    ok('plantilla Excel', fs.statSync(tpl).size > 5000);
  });
  // ---------- álbum
  await step('album', async () => {
    await p.click('nav button[data-v=album]'); await p.waitForTimeout(300);
    await p.selectOption('#upDay', { index: 2 });
    await p.setInputFiles('[data-upday="sel"]', [path.join(ROOT, 'icons/icon-192.png'), path.join(ROOT, 'icons/icon-192.png')]);
    await p.waitForTimeout(2500);
    ok('subir 2 fotos a un día', await p.locator('.alb button').count() === 2, await toast());
    await p.click('.alb button >> nth=0'); await p.waitForTimeout(500);
    ok('el visor de fotos se abre', await p.evaluate(() => document.querySelector('#lb').open));
    await p.fill('#lbC', 'Vista desde el castillo'); await p.press('#lbC', 'Tab'); await p.waitForTimeout(200);
    await p.selectOption('#lbDay', { index: 0 }); await p.waitForTimeout(300);
    await shot('05-visor-foto');
    await p.click('#lbDel'); await p.click('#lbDel'); await p.waitForTimeout(300);
    ok('borrar una foto', await p.locator('.alb button').count() === 1);
    const z = await dl('[data-dl="zip"]'); ok('descargar el álbum en zip', fs.statSync(z).size > 500);
    await p.click('nav button[data-v=itinerario]'); await p.click('.chip[data-day=""]'); await p.waitForTimeout(300);
    ok('las fotos salen en la tarjeta de su día', await p.locator('.dcard .thumbs img').count() >= 1);
  });
  // ---------- importar: JSON exportado y Excel exportado
  await step('importar', async () => {
    await p.click('nav button[data-v=viaje]'); await p.setInputFiles('#file', jsonF); await p.waitForTimeout(800);
    console.log('Vista previa JSON:', clean(await p.textContent('#prev')));
    ok('vista previa del JSON: paradas y lista', /29 paradas|30 paradas/.test(clean(await p.textContent('#prev'))) && /10 cosas para la Lista/.test(clean(await p.textContent('#prev'))));
    await p.click('[data-imp="new"]'); await p.waitForTimeout(1500);
    await p.click('nav button[data-v=lista]'); await p.waitForTimeout(300);
    ok('importar el JSON conserva la lista (hechas y «Para»)', await p.locator('.td').count() === 10 && await p.locator('.td.dn').count() === 5 && /Para Luis/.test(await p.textContent('#v-lista')));
    await p.click('nav button[data-v=viaje]'); await p.setInputFiles('#file', xlsxF); await p.waitForTimeout(1500);
    const pv = clean(await p.textContent('#prev')); console.log('Vista previa Excel:', pv);
    ok('el Excel exportado se vuelve a importar', /29 paradas|30 paradas/.test(pv) && /10 cosas para la Lista/.test(pv) && !/gastos/.test(pv), pv.slice(0, 160));
    await p.click('[data-imp="new"]'); await p.waitForTimeout(1500);
    await p.click('nav button[data-v=lista]'); await p.waitForTimeout(300);
    ok('el Excel conserva la lista', await p.locator('.td').count() === 10 && await p.locator('.td.dn').count() === 5 && /Para Luis/.test(await p.textContent('#v-lista')));
  });
  // ---------- mis viajes: abrir otro y borrar
  await step('mis viajes', async () => {
    await p.click('nav button[data-v=viaje]'); await p.waitForTimeout(300);
    const n = await p.locator('.trip').count(); ok('mis viajes: 3 viajes', n === 3, n);
    await p.click('[data-open] >> nth=0'); await p.waitForTimeout(800);
    await p.click('nav button[data-v=viaje]'); await p.waitForTimeout(300);
    await p.click('[data-del] >> nth=1'); await p.click('[data-del] >> nth=1'); await p.waitForTimeout(600);
    ok('borrar un viaje', await p.locator('.trip').count() === 2);
  });
  // ---------- escritorio y tema oscuro
  await step('pantallas', async () => {
    await p.click('nav button[data-v=itinerario]'); await p.waitForTimeout(300);
    await p.emulateMedia({ colorScheme: 'dark' }); await p.click('.chip[data-day=""]'); await p.click('.dcard >> nth=0'); await p.waitForTimeout(800);
    await p.locator('.lgb').first().click(); await p.waitForTimeout(600); await shot('06-oscuro-trayecto');
    await p.emulateMedia({ colorScheme: 'light' }); await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(600); await shot('07-escritorio');
    await p.click('nav button[data-v=lista]'); await p.waitForTimeout(400); await shot('08-escritorio-lista');
    const ov = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.scrollWidth > document.documentElement.clientWidth + 2 && getComputedStyle(e).overflowX === 'visible').length);
    ok('nada se sale de la pantalla en escritorio', ov === 0, ov);
    await p.setViewportSize({ width: 360, height: 740 }); await p.click('nav button[data-v=itinerario]'); await p.waitForTimeout(500);
    const w = await p.evaluate(() => document.documentElement.scrollWidth); ok('móvil pequeño (360 px): sin desbordes', w <= 360, w);
    await shot('09-movil-360');
  });

  for (const r of R) console.log(r[0], r[1], r[2] !== '' && r[2] != null ? '· ' + String(r[2]).slice(0, 160) : '');
  console.log('Búsquedas de lugares:', geo.length);
  if (errs.length) console.log('ERRORES:\n' + [...new Set(errs)].join('\n'));
  await b.close();
  process.exit(errs.length || R.some(r => r[0] === 'MAL') ? 1 : 0);
})();
