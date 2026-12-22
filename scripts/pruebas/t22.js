// v22: PDF dentro de la app (PDF.js) y aviso «Deshacer» dentro de su recuadro
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const ROOT = process.argv[2], OUT = process.argv[3] || 'caps22'; fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + x : '')); if (!c) bad++; };
(async () => { const b = await chromium.launch(), errs = [];
  // PDF de prueba de 2 páginas, generado aquí
  { const pg = await b.newPage(); await pg.setContent('<div style="font:28px sans-serif;padding:40px"><h1>BILLETE DE PRUEBA</h1><p>Tren Lisboa – Sintra · Asiento 12A</p><div style="display:grid;grid-template-columns:repeat(8,30px);gap:0">' + Array.from({ length: 64 }, (_, i) => '<div style="width:30px;height:30px;background:' + ((i * 7) % 3 ? '#000' : '#fff') + '"></div>').join('') + '</div></div><div style="page-break-before:always;font:28px sans-serif;padding:40px">Página dos: condiciones</div>');
    fs.writeFileSync(path.join(__dirname, 'billete.pdf'), await pg.pdf({ format: 'A4' })); await pg.close(); }
  const mk = async (vp, cs = 'light') => { const ctx = await b.newContext({ viewport: vp, colorScheme: cs, deviceScaleFactor: 2 });
    await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.host !== 'app.local') return r.abort(); if (u.pathname === '/config.js') return r.fulfill({ contentType: 'application/javascript', body: 'export const firebaseConfig = null;' });
      const f = path.join(ROOT, u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname)); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }) : r.fulfill({ status: 404 }); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"')); await p.goto('http://app.local/'); await p.waitForTimeout(1500); return { ctx, p }; };
  let { ctx, p } = await mk({ width: 390, height: 844 });
  await p.locator('.chip[data-day]:not([data-day=""])').first().click(); await p.waitForTimeout(600);
  const stop = p.locator('.stop').first(); await stop.locator('[data-edit]').click(); await p.waitForTimeout(300);
  await p.setInputFiles('#fDocI', path.join(__dirname, 'billete.pdf'));
  await p.waitForFunction(() => document.querySelectorAll('#fDocs .dchip').length === 1, null, { timeout: 8000 }).catch(() => {});
  await p.click('#dlgF button[type=submit]'); await p.waitForTimeout(500);
  await stop.locator('.dchip').first().click();
  await p.waitForFunction(() => document.querySelector('#pdfv canvas')?.width > 0, null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(800);
  const v = await p.evaluate(() => { const c = document.querySelector('#pdfv .pg canvas'); let ink = 0; if (c && c.width) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4 * 97) if (d[i] < 100) ink++; }
    return { pages: document.querySelectorAll('#pdfv .pg').length, w: c?.width || 0, cssW: c?.getBoundingClientRect().width || 0, ink, iframe: !!document.querySelector('#dvB iframe'), acts: [...document.querySelectorAll('#dvA button, #dvA a')].map(x => x.textContent.trim()), note: document.querySelector('#dvA .small')?.textContent }; });
  ok('el PDF se ve dentro de la app (sin descargar)', v.pages === 2 && v.w > 0 && v.ink > 20 && !v.iframe, JSON.stringify(v));
  ok('nítido: dibujado a la resolución de la pantalla', v.w >= v.cssW * 1.9, v.w + ' px para ' + Math.round(v.cssW) + ' px');
  ok('botones: acercar/alejar, abrir en otra app o aparte, descargar', v.acts.includes('+') && v.acts.includes('−') && v.acts.some(x => /Abrir en otra app|Abrir aparte/.test(x)) && v.acts.includes('Descargar'), v.acts.join(' | '));
  ok('dice que está guardado en la app', /Guardado en la app/.test(v.note || ''), v.note);
  await p.screenshot({ path: OUT + '/1-pdf-en-la-app.png' });
  await p.click('[data-dvz="1"]'); await p.click('[data-dvz="1"]'); await p.waitForTimeout(1200);
  const z = await p.evaluate(() => { const box = document.querySelector('#pdfv'), pg = box.querySelector('.pg'), c = pg.querySelector('canvas'); return { pgW: pg.getBoundingClientRect().width, boxW: box.clientWidth, scroll: box.scrollWidth > box.clientWidth, cw: c.width, lbl: document.querySelector('#dvZl').textContent }; });
  ok('acercar agranda y vuelve a dibujar más nítido', z.pgW > z.boxW * 1.5 && z.scroll && z.cw > v.w * 1.5 && /200/.test(z.lbl), JSON.stringify(z));
  await p.screenshot({ path: OUT + '/2-pdf-ampliado.png' });
  await p.locator('#pdfv').evaluate(e => e.scrollTop = e.scrollHeight); await p.waitForTimeout(1200);
  const p2 = await p.evaluate(() => document.querySelectorAll('#pdfv .pg')[1].querySelector('canvas').width);
  ok('la segunda página se dibuja al llegar a ella', p2 > 0, p2);
  await p.click('#dvX'); await p.waitForTimeout(300);
  ok('al cerrar se libera el visor', await p.evaluate(() => !document.querySelector('#docv').open && !document.querySelector('#pdfv')));
  // reabrir rápido otro documento no deja restos
  await stop.locator('.dchip').first().click(); await p.waitForTimeout(150); await p.click('#dvX'); await stop.locator('.dchip').first().click();
  await p.waitForFunction(() => document.querySelector('#pdfv canvas')?.width > 0, null, { timeout: 15000 }).catch(() => {});
  ok('abrir, cerrar y volver a abrir funciona', await p.evaluate(() => document.querySelectorAll('#pdfv .pg').length === 2));
  await p.click('#dvX');
  // si PDF.js no carga: sigue habiendo una forma de abrirlo
  await ctx.route('**/lib/pdf.js', r => r.fulfill({ status: 404 }));
  await p.evaluate(() => {}); await ctx.close();
  ({ ctx, p } = await mk({ width: 390, height: 844 }));
  await ctx.route('**/lib/pdf.js', r => r.fulfill({ status: 404 }));
  await p.locator('.chip[data-day]:not([data-day=""])').first().click(); await p.waitForTimeout(600);
  { const s2 = p.locator('.stop').first(); await s2.locator('[data-edit]').click(); await p.waitForTimeout(300); await p.setInputFiles('#fDocI', path.join(__dirname, 'billete.pdf'));
    await p.waitForFunction(() => document.querySelectorAll('#fDocs .dchip').length === 1, null, { timeout: 8000 }).catch(() => {}); await p.click('#dlgF button[type=submit]'); await p.waitForTimeout(500);
    await s2.locator('.dchip').first().click(); await p.waitForTimeout(2000);
    const f = await p.evaluate(() => ({ iframe: !!document.querySelector('#dvB iframe'), btn: [...document.querySelectorAll('#dvB .btn, #dvA .btn')].map(x => x.textContent.trim()) }));
    ok('sin PDF.js, plan B (visor del navegador o abrir aparte)', f.iframe || f.btn.some(x => /Abrir/.test(x)), JSON.stringify(f)); }
  errs.splice(0, errs.length, ...errs.filter(e => !/404|Failed to fetch dynamically imported module|Failed to load resource/.test(e)));
  await ctx.close();
  // aviso «Deshacer»: el botón dentro del recuadro, en claro y oscuro, de 320 a 430 px
  for (const [w, cs] of [[320, 'dark'], [360, 'dark'], [390, 'light'], [430, 'dark'], [1280, 'light']]) {
    ({ ctx, p } = await mk({ width: w, height: 760 }, cs));
    await p.click('nav button[data-v=lista]'); await p.waitForTimeout(400);
    for (const txt of ['Quitado de la lista', 'Completado: Comprar el adaptador de enchufe tipo G para el viaje a Londres']) {
      await p.evaluate(t => { document.querySelector('#toastT').textContent = t; document.querySelector('#toast').hidden = false; document.querySelector('#toastB').hidden = false; }, txt);
      const r = await p.evaluate(() => { const t = document.querySelector('#toast').getBoundingClientRect(), bb = document.querySelector('#toastB').getBoundingClientRect(); return { t: [Math.round(t.left), Math.round(t.right)], b: [Math.round(bb.left), Math.round(bb.right)], vw: innerWidth }; });
      ok('«Deshacer» dentro del recuadro · ' + w + ' px ' + cs + (txt.length > 30 ? ' (texto largo)' : ''), r.b[0] >= r.t[0] && r.b[1] <= r.t[1] - 4 && r.t[0] >= 10 && r.t[1] <= r.vw - 10 && Math.abs((r.t[0] + r.t[1]) / 2 - r.vw / 2) < 2, JSON.stringify(r));
      if (w === 360) await p.screenshot({ path: OUT + '/3-deshacer-' + (txt.length > 30 ? 'largo' : 'corto') + '.png', clip: { x: 0, y: 520, width: w, height: 240 } }); }
    await ctx.close(); }
  // borrado real desde la lista: sale el aviso y «Deshacer» lo devuelve
  ({ ctx, p } = await mk({ width: 360, height: 760 }, 'dark'));
  await p.click('nav button[data-v=lista]'); await p.waitForTimeout(400);
  const n0 = await p.locator('.td').count(); const ed = p.locator('[data-tdedit]').first();
  await ed.click(); await p.waitForTimeout(300);
  if (await p.isVisible('#tdDel')) { await p.click('#tdDel'); await p.waitForTimeout(300);
    const vis = await p.isVisible('#toastB'); await p.screenshot({ path: OUT + '/4-deshacer-real.png', clip: { x: 0, y: 520, width: 360, height: 240 } });
    await p.click('#toastB'); await p.waitForTimeout(400); ok('borrar de la lista y «Deshacer» lo devuelve', vis && await p.locator('.td').count() === n0, n0); }
  else ok('formulario del elemento de la lista', false, 'no se abrió');
  await ctx.close(); await b.close();
  ok('sin errores de JavaScript', !errs.length, errs.join(' | ')); process.exit(bad ? 1 : 0); })();
