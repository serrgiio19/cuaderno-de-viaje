#!/usr/bin/env node
/* Prueba de humo de «Cuaderno de viaje» en un móvil simulado (390×844) con Playwright.
   Uso: node probar_app.js <carpeta-de-la-app> [archivo-a-importar.xlsx|csv|json] [carpeta-de-capturas]

   - Sirve la carpeta sin servidor real (http://app.local) y sustituye config.js por
     firebaseConfig=null: la prueba NUNCA escribe en el Firebase del usuario.
   - Las teselas del mapa y Nominatim se simulan (sin red).
   - Recorre: viaje de ejemplo → Resumen → un día → Lista → Álbum → Viaje.
     Si se le pasa un archivo, lo importa, crea el viaje y muestra lo que la app ha leído.
   - Guarda una captura por pantalla y termina con código 1 si hubo errores de JavaScript. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [ROOT, FILE, OUT = 'capturas'] = process.argv.slice(2);
if (!ROOT || !fs.existsSync(path.join(ROOT, 'index.html'))) { console.error('Uso: node probar_app.js <carpeta con index.html> [archivo] [capturas]'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = [], missing = new Set(), blocked = new Set();
  p.on('pageerror', e => errs.push('Error JS: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource: net::ERR_FAILED/.test(m.text())) errs.push('Consola: ' + m.text().slice(0, 200)); });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.host === 'app.local') {
      if (u.pathname === '/config.js') return r.fulfill({ status: 200, contentType: TYPES.js, body: 'export const firebaseConfig = null;' });
      const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { missing.add(u.pathname); return r.fulfill({ status: 404, body: '' }); }
      return r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[f.split('.').pop()] || 'application/octet-stream' });
    }
    if (u.host.endsWith('openstreetmap.org') && u.host.startsWith('tile')) return r.fulfill({ status: 200, body: PNG, contentType: 'image/png' });
    if (u.host === 'nominatim.openstreetmap.org') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ display_name: u.searchParams.get('q'), lat: '40.4168', lon: '-3.7038' }]) });
    blocked.add(u.host); return r.abort(); // sin red en la prueba
  });
  await p.addInitScript(() => localStorage.setItem('cdv.me', '"Prueba"'));
  const shot = async n => { await p.waitForTimeout(450); await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log('  captura:', path.join(OUT, n + '.png')); };
  const step = async (name, fn) => { try { await fn(); } catch (e) { errs.push('Paso «' + name + '» falló: ' + e.message.split('\n')[0]); } };

  await p.goto('http://app.local/index.html'); await p.waitForTimeout(2000);
  console.log('Cabecera:', clean(await p.textContent('#tName').catch(() => '')), '|', clean(await p.textContent('#tSub').catch(() => '')));
  if (/Cargando/i.test(await p.textContent('body'))) errs.push('La app se quedó en «Cargando…» (¿falta algún archivo?)');

  if (FILE) await step('importar', async () => {
    await p.click('nav button[data-v=viaje]'); await p.setInputFiles('#file', FILE); await p.waitForTimeout(1800);
    console.log('Vista previa:', clean(await p.textContent('#prev')));
    await p.click('[data-imp="new"]'); await p.waitForTimeout(1800);
    console.log('Viaje importado:', clean(await p.textContent('#tName')), '|', clean(await p.textContent('#tSub')));
  });
  await step('resumen', async () => {
    await p.click('nav button[data-v=itinerario]'); await p.click('.chip[data-day=""]');
    console.log('Resumen:', await p.locator('.dcard').count(), 'días,', await p.locator('.leaflet-marker-icon').count(), 'marcadores en el mapa');
    await shot('1-resumen'); });
  await step('dia', async () => {
    await p.click('.dcard >> nth=0'); await p.waitForTimeout(400);
    console.log('Día 1:', clean(await p.textContent('.dhead h2')), '·', await p.locator('.stop').count(), 'paradas,', await p.locator('.leaflet-marker-icon').count(), 'marcadores');
    await shot('2-dia'); });
  await step('lista', async () => {
    await p.click('nav button[data-v=lista]'); await p.waitForTimeout(300);
    console.log('Lista:', clean(await p.textContent('#v-lista .albh').catch(() => '(vacía)')), '·', await p.locator('.td').count(), 'cosas');
    await shot('3-lista'); });
  await step('album', async () => { await p.click('nav button[data-v=album]'); await shot('4-album'); });
  await step('viaje', async () => { await p.click('nav button[data-v=viaje]'); await shot('5-viaje'); });
  await step('tema-oscuro', async () => { await p.emulateMedia({ colorScheme: 'dark' }); await p.click('nav button[data-v=itinerario]'); await shot('6-oscuro'); });

  if (blocked.size) console.log('\n(Peticiones externas bloqueadas en la prueba: ' + [...blocked].join(', ') + ')');
  if (missing.size) errs.push('Archivos que la app pidió y no existen: ' + [...missing].join(', '));
  await b.close();
  if (errs.length) { console.log('\nPROBLEMAS (' + errs.length + '):'); errs.forEach(e => console.log(' - ' + e)); process.exit(1); }
  console.log('\nOK: sin errores de JavaScript ni archivos que falten.');
})();
