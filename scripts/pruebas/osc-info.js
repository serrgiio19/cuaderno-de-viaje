#!/usr/bin/env node
/* Prueba el service worker como se comporta en Vercel: abre la app, la recarga varias veces
   (la 2ª apertura es la que usa la caché) y la abre sin conexión.
   Vercel redirige /index.html a /. Si la app guarda una respuesta redirigida y la usa para abrir la página,
   el navegador da error. Por eso este servidor de prueba hace la misma redirección.
   Uso: node probar_sin_conexion.js <carpeta-de-la-app>        (código 1 si alguna apertura falla) */
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const ROOT = process.argv[2];
if (!ROOT || !fs.existsSync(path.join(ROOT, 'sw.js'))) { console.error('Uso: node probar_sin_conexion.js <carpeta con sw.js>'); process.exit(2); }
const TYPES = { html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, s) => { const u = new URL(q.url, 'http://x');
  if (u.pathname === '/index.html') { s.writeHead(308, { Location: '/' }); return s.end(); } // como Vercel
  if (u.pathname === '/config.js') { s.writeHead(200, { 'Content-Type': TYPES.js }); return s.end('export const firebaseConfig = null;'); } // nunca su Firebase
  const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
srv.listen(0, '127.0.0.1', async () => {
  const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage(); let fails = 0;
  const title = () => p.textContent('#tName', { timeout: 2500 }).catch(() => null);
  await p.goto(url);
  // la app solo registra el service worker en https; aquí (http local) se registra a mano
  await p.evaluate(() => navigator.serviceWorker.register('sw.js')); await p.waitForTimeout(4000);
  console.log('Caché:', await p.evaluate(async () => (await caches.keys()).join(', ') || '(vacía: el service worker no se instaló)'));
  for (let i = 2; i <= 4; i++) { let ok = true; try { await p.reload({ timeout: 15000 }); } catch { ok = false; } await p.waitForTimeout(1500);
    const t = await title(); if (!ok || !t) fails++; console.log(i + 'ª apertura:', ok && t ? 'OK · ' + t : 'ERROR (la página no abre)'); }
  await ctx.setOffline(true); let ok = true; try { await p.reload({ timeout: 15000 }); } catch { ok = false; } await p.waitForTimeout(1500);
  const t = await title(); if (!ok || !t) fails++; console.log('Sin conexión:', ok && t ? 'OK · ' + t : 'ERROR (no abre sin conexión)');
  await p.click("nav button[data-v=info]"); await p.waitForTimeout(2500); const inf = (await p.textContent("#v-info")).replace(/\s+/g, " "); console.log("Info sin conexión:", inf.slice(0, 260)); if (!/Portugal/.test(inf) || !/Enchufes/.test(inf)) fails++;
  await b.close(); srv.close();
  console.log(fails ? '\nFALLA: ' + fails + ' aperturas con error' : '\nOK: abre bien en cada apertura y sin conexión'); process.exit(fails ? 1 : 0); });
