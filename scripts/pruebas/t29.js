// v29: el aspecto de cartel. Cada día lleva un paisaje según lo que se visita, el mapa se abre con su botón, y nada depende de Google para las letras
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const ROOT = process.argv[2], OUT = process.argv[3] || 'caps29'; fs.mkdirSync(OUT, { recursive: true });
let mal = 0; const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + x : '')); if (!c) mal++; };
const T = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const CSV = 'Fecha;Hora;Actividad;Ciudad\n03/05/2027;10:00;Templo griego;Pueblo Uno\n03/05/2027;12:00;Zona arqueológica;Pueblo Uno\n04/05/2027;10:00;Playa larga;Pueblo Dos\n05/05/2027;10:00;Playa corta;Pueblo Dos\n06/05/2027;10:00;Subida al volcán;Pueblo Tres\n07/05/2027;10:00;Castillo normando;<b>Raro</b>\n';
(async () => { const b = await chromium.launch(), errs = [], fuera = [];
  const mk = async (w, cs, hora) => { const ctx = await b.newContext({ viewport: { width: w, height: 780 }, colorScheme: cs });
    await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.host !== 'app.local') { fuera.push(u.host); return r.abort(); } if (u.pathname === '/config.js') return r.fulfill({ contentType: T['.js'], body: 'export const firebaseConfig = null;' });
      const f = path.join(ROOT, u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname)); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: T[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' }); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); if (hora) await p.clock.setFixedTime(hora);
    await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"')); await p.goto('http://app.local/'); await p.waitForSelector('#iti .stop, #iti .dcard'); await p.waitForTimeout(700); return { ctx, p }; };
  const esc = p => p.evaluate(() => /fondos\/([a-z]+)-(dia|noche)/.exec(document.querySelector('#post .po').style.getPropertyValue('--im'))?.slice(1).join(' '));
  const sale = (p, v) => p.evaluate(v => [...document.querySelectorAll('#v-' + v + ' *')].filter(e => !e.closest('.chips, .po, svg, .mapw, .vh') && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className || e.tagName).slice(0, 4).join(), v);

  const uno = async () => { const { ctx, p } = await mk(390, 'light');
    await p.click('nav button[data-v=viaje]'); await p.setInputFiles('#file', { name: 'prueba.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) }); await p.click('#prev .btn.pri'); await p.waitForTimeout(900);
    await p.click('nav button[data-v=itinerario]'); const ch = p.locator('.chip[data-day^="20"]'), es = []; for (let i = 0; i < 5; i++) { await ch.nth(i).click(); await p.waitForTimeout(250); es.push(await esc(p)); }
    ok('un templo lleva ruinas; una playa, costa; un volcán, montaña; un castillo, castillo', es[0] === 'ruinas dia' && es[1] === 'costa dia' && es[3] === 'montana dia' && es[4] === 'castillo dia', es.join(', '));
    ok('el nombre de la ciudad sale tal cual, sin colar código', await p.textContent('#post h1') === '<b>Raro</b>' && !await p.locator('#post h1 b').count());
    await ch.nth(2).click(); await p.waitForTimeout(250); ok('dos días de playa seguidos: el segundo, dado la vuelta', await p.locator('#post .poi.fl').count() === 1);
    // las otras pestañas: cada una con su paisaje, y los atajos de Viaje
    const cab = []; for (const v of ['lista', 'info', 'album', 'viaje']) { await p.click('nav button[data-v=' + v + ']'); await p.waitForTimeout(500); cab.push(await p.evaluate(v => { const e = document.querySelector('#v-' + v + ' .po'); return e.querySelector('h2').textContent + (/url/.test(getComputedStyle(e.querySelector('.poi')).backgroundImage) ? '+' : '-') + (e.querySelector('.sync span').textContent ? '+' : '-'); }, v)); }
    ok('Lista, Info, Álbum y Viaje: título, paisaje y si está guardado', cab.join() === 'Lista++,Info++,Álbum++,Viaje++', cab.join());
    const ir = []; for (const x of await p.$$eval('#irs [data-ir]', a => a.map(e => e.dataset.ir))) { await p.click('#irs [data-ir=' + x + ']'); await p.waitForTimeout(900); ir.push(await p.evaluate(x => { const e = document.getElementById(x), r = e.getBoundingClientRect(), b = document.querySelector('#irs').getBoundingClientRect().bottom, w = document.querySelector('#v-viaje'); return r.top >= b - 1 && (r.top < b + 60 || w.scrollTop + w.clientHeight >= w.scrollHeight - 2) && r.top < innerHeight - 80 && e.open !== false; }, x)); }
    ok('los botones de arriba en Viaje llevan a cada apartado', ir.length === 7 && ir.every(Boolean), ir.join());
    await ctx.close(); };

  const dos = async () => { const { ctx, p } = await mk(390, 'light');
    ok('las letras son de la app', await p.evaluate(() => document.fonts.ready.then(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')).sort().join())).then(x => /Josefin Sans/.test(x) && /Mulish/.test(x)));
    ok('el mapa no se ve hasta pedirlo', await p.evaluate(() => getComputedStyle(document.querySelector('.mapw')).visibility) === 'hidden');
    const y0 = await p.evaluate(() => { const l = document.querySelector('#v-iti .list, #iti').closest('.list') || document.querySelector('#iti').parentElement; l.scrollTop = 260; return l.scrollTop; }); await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelector('#post [data-map]').click()); await p.waitForTimeout(500); const ab = await p.evaluate(() => getComputedStyle(document.querySelector('.mapw')).visibility + ' ' + document.querySelectorAll('.mk').length); await p.screenshot({ path: OUT + '/1-mapa.png' });
    await p.click('#mBig'); await p.waitForTimeout(500); const y1 = await p.evaluate(() => (document.querySelector('#iti').closest('.list') || document.querySelector('#iti').parentElement).scrollTop);
    ok('«Mapa» lo abre a pantalla completa con sus paradas', /^visible [1-9]/.test(ab), ab); ok('«Volver al día» deja la lista donde estaba', y0 > 0 && Math.abs(y1 - y0) < 3 && await p.evaluate(() => getComputedStyle(document.querySelector('.mapw')).visibility) === 'hidden', y0 + ' → ' + y1);
    const n0 = await p.textContent('.pase h2'); await p.click('.pase [data-done]'); await p.waitForTimeout(600); const n1 = await p.textContent('.pase h2'); ok('«Hecho» en el billete pasa a la parada siguiente', n0 !== n1, n0 + ' → ' + n1);
    // de noche: mismo dibujo, versión de noche, al momento
    const d = await esc(p); await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(500); const n = await esc(p); ok('al pasar a modo oscuro, el paisaje es el de noche', n === d.replace('dia', 'noche'), d + ' → ' + n);
    await ctx.close(); };

  const tres = async cs => { const { ctx, p } = await mk(360, cs), so = []; for (const v of ['itinerario', 'lista', 'info', 'album', 'viaje']) { await p.click('nav button[data-v=' + v + ']'); await p.waitForTimeout(500); const x = await sale(p, v === 'itinerario' ? 'iti' : v); if (x) so.push(v + ': ' + x); }
    ok('nada se sale a 360 px, ' + cs, !so.length, so.join(' | '));
    // contraste de los botones y títulos en las cinco pestañas (texto sobre su propio fondo)
    const con = await p.evaluate(() => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), px = s => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; }, L = a => a.slice(0, 3).map(v => (v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
      return [...document.querySelectorAll('.btn, .chip, .chip2')].filter(e => !e.disabled).map(e => { const s = getComputedStyle(e), f = px(s.backgroundColor); if (f[3] < 250) return 0; const a = L(px(s.color)), b = L(f), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); return r < 4.5 ? (e.textContent.trim() || e.id) + ' ' + r.toFixed(1) : 0; }).filter(Boolean).slice(0, 5).join(', '); });
    ok('los botones se leen bien, ' + cs, !con, con); await ctx.close(); };

  await Promise.all([uno(), dos(), tres('light'), tres('dark')]);
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), fal = ['fondos', 'lib'].flatMap(d => fs.readdirSync(path.join(ROOT, d)).filter(f => /\.(webp|woff2)$/.test(f)).map(f => d + '/' + f)).filter(f => !sw.includes("'" + f + "'"));
  ok('paisajes y letras se guardan para usarlos sin conexión', !fal.length, fal.join());
  ok('no se pide nada a Google', !fuera.some(h => /google|gstatic/.test(h)), [...new Set(fuera)].join());
  ok('sin errores', !errs.length, errs.join(' | ')); await b.close(); process.exit(mal ? 1 : 0); })().catch(e => { console.log('MAL  ' + e.stack); process.exit(1); });
