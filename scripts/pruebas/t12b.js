// Hora de salir (con el reloj controlado) y funciones de la nube con un Firestore falso en memoria.
// Uso: node t12b.js <app> <capturas>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [ROOT, OUT = 'caps12b'] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const R = []; const ok = (n, c, i = '') => R.push([c ? 'OK ' : 'MAL', n, i]);
const FAKE = path.join(__dirname, 'fake');
const at = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); return d; };

async function ctxOf(b, cloud) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.host === 'app.local') {
      if (u.pathname === '/config.js') return r.fulfill({ status: 200, contentType: TYPES.js, body: 'export const firebaseConfig = ' + (cloud ? '{ projectId: "prueba" }' : 'null') + ';' });
      if (cloud && /^\/lib\/firebase-(app|firestore)\.js$/.test(u.pathname)) return r.fulfill({ status: 200, contentType: TYPES.js, body: fs.readFileSync(path.join(FAKE, path.basename(u.pathname))) });
      const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[f.split('.').pop()] || 'application/octet-stream' });
    }
    if (u.host.startsWith('tile')) return r.fulfill({ status: 200, body: PNG, contentType: 'image/png' });
    return r.abort();
  });
  return ctx;
}
(async () => {
  const b = await chromium.launch(); const errs = [];
  const watch = p => { p.on('pageerror', e => errs.push('Error JS: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|404/.test(m.text())) errs.push('Consola: ' + m.text().slice(0, 200)); }); };
  const step = async (n, fn) => { try { await fn(); } catch (e) { R.push(['MAL', 'Paso «' + n + '» falló', e.message.split('\n')[0]]); } };

  const tareas = []; // cuatro partes independientes, a la vez
  // ---------- hora de salir: ejemplo, día 3 (Sintra). 09:00 tren (hecho) → 10:30 Palácio da Pena, a pie
  tareas.push(step('hora de salir', async () => {
    const ctx = await ctxOf(b, false), p = await ctx.newPage(); watch(p);
    await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"'));
    await p.clock.setFixedTime(at(9, 40));
    await p.goto('https://app.local/'); await p.waitForTimeout(2500);
    const lv = async () => { const el = p.locator('.stop.nx .lv'); return (await el.count()) ? { c: await el.getAttribute('class'), t: clean(await el.textContent()) } : null; };
    let v = await lv(); console.log('09:40 →', v);
    // v29: lo que toca ahora es un billete («Siguiente», trayecto, «Salid a las», hora y sitio), ya no una frase con dos puntos
    ok('hoy, arriba: «Siguiente» con la hora de salir', /^Siguiente.*Salid a las \d\d:\d\d.*10:30.*Palácio da Pena/.test(clean(await p.textContent('#iti .note:has(.lv)'))), clean(await p.textContent('#iti')).slice(0, 160));
    ok('09:40: «Salid a las…» en la siguiente parada, con el trayecto', v && v.c === 'lv ' && /^Salid a las \d\d:\d\d · \d+ min a pie$/.test(v.t), JSON.stringify(v));
    const go = v && v.t.match(/(\d\d):(\d\d)/); const goM = go ? +go[1] * 60 + +go[2] : 0;
    await p.screenshot({ path: path.join(OUT, '1-salid-a-las.png') });
    // se actualiza sola, sin recargar
    await p.clock.setFixedTime(at(Math.floor((goM - 6) / 60), (goM - 6) % 60)); await p.waitForTimeout(31500);
    v = await lv(); console.log('6 min antes →', v);
    ok('6 min antes se pone en ámbar «Salid en 6 min», sin recargar', v && /warn/.test(v.c) && /^Salid en 6 min, a las/.test(v.t), JSON.stringify(v));
    await p.screenshot({ path: path.join(OUT, '2-salid-en.png') });
    await p.clock.setFixedTime(at(Math.floor((goM + 12) / 60), (goM + 12) % 60)); await p.waitForTimeout(31500);
    v = await lv(); console.log('12 min tarde →', v);
    ok('12 min tarde: en rojo, cuánto tarde llegaréis', v && /bad/.test(v.c) && /Teníais que salir a las .* llegaréis unos 12 min tarde/.test(v.t), JSON.stringify(v));
    await p.locator('.stop.nx').click(); await p.waitForTimeout(600);
    ok('la tarjeta del mapa también lo dice', /llegaréis unos 12 min tarde/.test(await p.textContent('#mCard')), clean(await p.textContent('#mCard')));
    await p.screenshot({ path: path.join(OUT, '3-tarde.png') });
    await p.click('.chip[data-day=""]'); await p.waitForTimeout(400);
    ok('en el resumen, el aviso «Siguiente» lleva la hora de salir', /Siguiente.*Teníais que salir a las \d\d:\d\d.*Llegaréis unos 12 min tarde.*Palácio da Pena/.test(clean(await p.textContent('#iti'))));
    await p.click('.dcard >> nth=1'); await p.waitForTimeout(300);
    ok('otro día: no hay hora de salir en sus paradas', await p.locator('.stop .lv').count() === 0);
    await p.emulateMedia({ colorScheme: 'dark' }); await p.click('.chip.today'); await p.waitForTimeout(500); await p.screenshot({ path: path.join(OUT, '4-tarde-oscuro.png') });
    await p.locator('.stop.nx').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(OUT, '4b-parada-oscuro.png') });
    await ctx.close();
  }));

  // ---------- nube (Firestore falso): espacio, archivar
  tareas.push(step('nube', async () => {
    const ctx = await ctxOf(b, true), p = await ctx.newPage(); watch(p);
    await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"'));
    await p.goto('https://app.local/'); await p.waitForTimeout(2500);
    await p.click('nav button[data-v=viaje]'); await p.click('#shareGo'); await p.waitForTimeout(2500);
    ok('compartir sube el ejemplo a la nube (con la lista)', await p.evaluate(() => [...window.__fakeDB.keys()].filter(k => k.includes('/todos/')).length) === 8);
    await p.click('nav button[data-v=album]'); await p.setInputFiles('[data-upday="sel"]', ['foto0.jpg', 'foto1.jpg', 'foto2.jpg'].map(f => path.join(__dirname, f))); await p.waitForTimeout(9000);
    ok('3 fotos subidas', await p.locator('.alb button').count() === 3, clean(await p.textContent('#upSt')));
    const fz = await p.evaluate(() => [...window.__fakeDB.entries()].filter(([k]) => k.includes('/photos/')).map(([, v]) => v.fz));
    ok('cada foto guarda el tamaño de su original', fz.length === 3 && fz.every(n => n > 100000 && n < 900000), fz.join(', '));
    await p.click('nav button[data-v=viaje]'); await p.waitForTimeout(3500);
    const sc = clean(await p.textContent('#spaceCard')); console.log('Espacio:', sc);
    ok('«Espacio en la nube» con el total y lo de este viaje', /Espacio en la nube/.test(sc) && /MB de 1 GB/.test(sc) && /«Portugal en 7 días»: \d+ MB · 3 fotos/.test(sc), sc.slice(0, 200));
    const bytes = await p.evaluate(() => [...window.__fakeDB.entries()].find(([k]) => /^trips\/\w+$/.test(k))[1].bytes);
    ok('el tamaño se apunta en la ficha del viaje (para los demás móviles)', bytes > 300000, bytes);
    ok('mis viajes muestra lo que ocupa', /Compartido · \d+ MB/.test(clean(await p.textContent('#trips'))));
    await p.screenshot({ path: path.join(OUT, '5-espacio.png'), fullPage: false });
    await p.locator('#spaceCard').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(OUT, '5b-espacio.png') });
    // archivar
    await p.click('#arch'); await p.waitForTimeout(300);
    ok('archivar: el botón final empieza desactivado', await p.isDisabled('#arGo'));
    ok('archivar: avisa de que el viaje no ha terminado', /aún no ha terminado/.test(await p.textContent('#dlgF')));
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('#dlgF [data-dl="zip"]')]);
    const zf = path.join(OUT, d.suggestedFilename()); await d.saveAs(zf);
    ok('archivar: descarga el zip desde el propio diálogo', fs.statSync(zf).size > 300000, fs.statSync(zf).size + ' bytes');
    ok('archivar: el aviso de la descarga sale en el diálogo', /Descargado/.test(await p.textContent('#arNote')));
    await p.screenshot({ path: path.join(OUT, '6-archivar.png') });
    await p.check('#arOk'); ok('al marcar «Ya tengo el zip» se activa', !(await p.isDisabled('#arGo')));
    await p.click('#arGo'); await p.waitForTimeout(1500);
    const st = await p.evaluate(() => ({ full: [...window.__fakeDB.entries()].filter(([k]) => k.includes('/full/p')).map(([, v]) => v.data.length), arch: [...window.__fakeDB.entries()].filter(([k, v]) => k.includes('/photos/') && v.arch === 2).length, closed: [...window.__fakeDB.entries()].find(([k]) => /^trips\/\w+$/.test(k))[1].closed }));
    ok('cerrar: las fotos pasan a tamaño recuerdo (más pequeñas) y el viaje queda cerrado', st.full.length === 3 && st.full.every((n, i) => n < fz[i] || n < 400000) && st.arch === 3 && /^\d{4}-/.test(st.closed || ''), JSON.stringify(st) + ' antes ' + fz.join(','));
    ok('aviso de lo liberado', /Viaje cerrado: 3 fotos en tamaño recuerdo, unos \d+ MB liberados/.test(clean(await p.textContent('#toastT'))), clean(await p.textContent('#toastT')));
    await p.waitForTimeout(3500);
    const sc2 = clean(await p.textContent('#spaceCard'));
    ok('tras cerrar: 3 en tamaño recuerdo y sin botón de cerrar', /3 en tamaño recuerdo/.test(sc2) && await p.locator('#arch').count() === 0, sc2.slice(0, 200));
    ok('mis viajes lo marca como recuerdo', /Recuerdo/.test(clean(await p.textContent('#trips'))));
    await p.click('nav button[data-v=album]'); await p.click('.alb button >> nth=0'); await p.waitForTimeout(600);
    await p.waitForTimeout(600); const lsrc = await p.getAttribute('#lbs figure img', 'src');
    ok('una foto cerrada se ve en tamaño recuerdo y lo explica', /tamaño recuerdo/.test(await p.textContent('#lbI')) && lsrc.startsWith('data:image/') && lsrc.length > 40000, lsrc.length);
    await p.click('#lbX');
    // la lista funciona en la nube
    await p.click('nav button[data-v=lista]'); await p.fill('#tdI', 'Imprimir la reserva del coche'); await p.press('#tdI', 'Enter'); await p.waitForTimeout(400);
    ok('la lista guarda en la nube', await p.evaluate(() => [...window.__fakeDB.values()].some(v => v.text === 'Imprimir la reserva del coche')));
    await ctx.close();
  }));

  // ---------- nube casi llena: otro viaje compartido que ya ocupa 1 GB
  tareas.push(step('casi llena', async () => {
    const ctx = await ctxOf(b, true), p = await ctx.newPage(); watch(p);
    await p.addInitScript(() => { localStorage.setItem('cdv.me', '"Ana"'); localStorage.setItem('cdv.trips', JSON.stringify([{ id: 'OtroViajeQueOcupaMucho01', where: 'cloud', name: 'Escocia', last: 1 }, { id: 'ViajeAbiertoAhoraMismo01', where: 'cloud', name: 'Galicia', last: 2 }]));
      window.__seed = [['trips/OtroViajeQueOcupaMucho01', { name: 'Escocia', people: [], bytes: 1.02e9 }], ['trips/ViajeAbiertoAhoraMismo01', { name: 'Galicia', people: [] }]]; });
    await p.goto('https://app.local/'); await p.waitForTimeout(2500);
    await p.click('nav button[data-v=viaje]'); await p.waitForTimeout(800);
    ok('la ficha del viaje dice lo que ocupa (calculado en otro móvil)', /Compartido · 973 MB/.test(clean(await p.textContent('#trips'))), clean(await p.textContent('#trips')));
    ok('nube casi llena: la barra en rojo', await p.locator('.spbar.bad').count() === 1, clean(await p.textContent('#spaceCard')).slice(0, 200));
    await p.locator('#spaceCard').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(OUT, '7-casi-llena.png') });
    await p.click('nav button[data-v=album]'); await p.waitForTimeout(400);
    const an = clean(await p.textContent('#v-album .note').catch(() => ''));
    ok('nube casi llena: aviso en el Álbum', /La nube está al 9\d %/.test(an), an);
    await p.screenshot({ path: path.join(OUT, '7b-album-aviso.png') });
    await ctx.close();
  }));

  // ---------- reglas de Firebase sin publicar: la lista avisa, el resto funciona
  tareas.push(step('reglas sin publicar', async () => {
    const ctx = await ctxOf(b, true), p = await ctx.newPage(); watch(p);
    await p.addInitScript(() => { localStorage.setItem('cdv.me', '"Ana"'); window.__deny = ['todos']; });
    await p.goto('https://app.local/'); await p.waitForTimeout(2500);
    await p.click('nav button[data-v=viaje]'); await p.click('#shareGo'); await p.waitForTimeout(2500);
    await p.click('nav button[data-v=itinerario]'); await p.waitForTimeout(500);
    ok('sin las reglas nuevas, el itinerario se ve igual', await p.locator('.stop').count() > 3);
    await p.click('nav button[data-v=lista]'); await p.waitForTimeout(400);
    ok('la lista explica que faltan las reglas', /aún no funciona en la nube/.test(await p.textContent('#v-lista')));
    ok('y no deja escribir (no parecería guardado)', await p.isDisabled('#tdI') && await p.locator('[data-tdsug]').count() === 0);
    await p.screenshot({ path: path.join(OUT, '8-sin-reglas.png') });
    await ctx.close();
  }));

  await Promise.all(tareas);
  for (const r of R) console.log(r[0], r[1], r[2] !== '' && r[2] != null ? '· ' + String(r[2]).slice(0, 200) : '');
  if (errs.length) console.log('ERRORES:\n' + [...new Set(errs)].join('\n'));
  await b.close();
  process.exit(errs.length || R.some(r => r[0] === 'MAL') ? 1 : 0);
})();
