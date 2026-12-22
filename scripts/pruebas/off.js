const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const ROOT = process.argv[2];
const T = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/config.js') { r.writeHead(200, { 'content-type': T['.js'] }); return r.end('export const firebaseConfig = null;'); }
  if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0);
(async () => { const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), errs = []; const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"')); await p.goto('http://localhost:' + srv.address().port + '/'); await p.evaluate(() => navigator.serviceWorker.register('sw.js')); await p.waitForTimeout(5000); console.log('SW:', await p.evaluate(async () => (await caches.keys()).join(','))); await p.reload(); await p.waitForTimeout(1500);
  await p.locator('.chip[data-day]:not([data-day=""])').first().click(); await p.waitForTimeout(500);
  const s = p.locator('.stop').first(); await s.locator('[data-edit]').click(); await p.setInputFiles('#fDocI', path.join(__dirname, 'billete.pdf'));
  await p.waitForFunction(() => document.querySelectorAll('#fDocs .dchip').length === 1); await p.click('#dlgF button[type=submit]'); await p.waitForTimeout(500);
  await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(2000);
  await p.locator('.chip[data-day]:not([data-day=""])').first().click(); await p.waitForTimeout(500);
  await p.locator('.stop').first().locator('.dchip').first().click();
  const okk = await p.waitForFunction(() => document.querySelector('#pdfv canvas')?.width > 0, null, { timeout: 15000 }).then(() => true).catch(() => false);
  console.log((okk ? 'OK ' : 'MAL') + ' sin conexión: el PDF se ve dentro de la app'); console.log((errs.length ? 'MAL errores: ' + errs.join(' | ') : 'OK  sin errores de JavaScript'));
  await b.close(); srv.close(); process.exit(okk && !errs.length ? 0 : 1); })();
