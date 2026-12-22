// v25, service worker: una actualización que se corta a medias no mezcla dos versiones, la siguiente entra entera,
// y las teselas del mapa se guardan sin que cada una cuente como varios MB.
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const ROOT = process.argv[2]; let mal = 0;
const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + x : '')); if (!c) mal++; };
const T = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let ver = 'uno', corta = false; const N = /cdv-shell-v(\d+)/.exec(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'))[1];
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  if (corta && u === '/lib/pdf.worker.js') { r.writeHead(503); return r.end(); }
  let b = fs.readFileSync(f); if (u === '/config.js') b = 'export const firebaseConfig = null;'; if (u === '/app.js') b += '\nwindow.__app = "' + ver + '";'; if (u === '/store.js') b += '\nwindow.__store = "' + ver + '";'; if (u === '/sw.js' && ver === 'dos') b = String(b).replace('cdv-shell-v' + N, 'cdv-shell-v' + (+N + 1));
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(b); });
srv.listen(0, '127.0.0.1', async () => { const url = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch(), ctx = await b.newContext(), PNG = fs.readFileSync(path.join(ROOT, 'icons/favicon-48.png')); let cors = true;
  await ctx.route(/^https:/, r => /tile\.openstreetmap/.test(r.request().url()) && (cors || !r.request().headers().origin) ? r.fulfill({ contentType: 'image/png', body: PNG, headers: { 'access-control-allow-origin': '*' } }) : r.abort());
  const p = await ctx.newPage(), abre = async () => { await p.goto(url); await p.waitForTimeout(700); await p.evaluate(() => navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {})); await p.waitForTimeout(3500); return p.evaluate(() => [window.__app, window.__store].join('+')); };
  await abre(); ok('primera versión', await abre() === 'uno+uno');
  ver = 'dos'; corta = true; await abre(); const m = await abre(); ok('si la actualización se corta, se sigue con la versión anterior entera', m === 'uno+uno', m);
  corta = false; await abre(); const d = await abre(); ok('cuando se completa, entra la nueva entera', d === 'dos+dos', d);
  const tes = z => p.evaluate(async z => { const u = 'https://tile.openstreetmap.org/' + z + '/1/1.png', w = await new Promise(r => { const i = new Image(); i.onload = () => r(i.width); i.onerror = () => r(0); i.src = u; }); await new Promise(r => setTimeout(r, 300)); return w + ' ' + (await (await caches.open('cdv-tiles-v1')).match(u, { ignoreVary: true }))?.type; }, z);
  const t1 = await tes(3); ok('las teselas del mapa se ven y se guardan con su tamaño real', t1 === '48 cors', t1); cors = false; const t2 = await tes(4); ok('y se ven igual si el servidor de mapas no diera ese permiso', /^48 /.test(t2), t2);
  await b.close(); srv.close(); process.exit(mal ? 1 : 0); });
