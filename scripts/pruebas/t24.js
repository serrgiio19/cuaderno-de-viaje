// v24: cada día empieza y acaba en el alojamiento
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const ROOT = process.argv[2], OUT = process.argv[3] || 'caps24'; fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? 'OK  ' : 'MAL ') + n + (x !== '' ? ' · ' + x : '')); if (!c) bad++; };
(async () => { const b = await chromium.launch(), errs = [];
  const mk = async (vp, cs = 'light', clock) => { const ctx = await b.newContext({ viewport: vp, colorScheme: cs, deviceScaleFactor: 2 });
    await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.host !== 'app.local') return r.abort(); if (u.pathname === '/config.js') return r.fulfill({ contentType: 'application/javascript', body: 'export const firebaseConfig = null;' });
      const f = path.join(ROOT, u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname)); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }) : r.fulfill({ status: 404 }); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); if (clock) await p.clock.setFixedTime(clock);
    await p.addInitScript(() => localStorage.setItem('cdv.me', '"Ana"')); await p.goto('http://app.local/'); await p.waitForTimeout(1500); return { ctx, p }; };
  let { ctx, p } = await mk({ width: 390, height: 844 });
  const chips = p.locator('.chip[data-day]:not([data-day=""]):not([data-day="none"])'); const n = await chips.count(); const res = [];
  for (let i = 0; i < n; i++) { await chips.nth(i).click(); await p.waitForTimeout(400);
    const r = await p.evaluate(() => { const bs = [...document.querySelectorAll('#iti .base')], all = [...document.querySelectorAll('#iti .base, #iti .stop')];
      return { s: all[0]?.classList.contains('base') ? all[0].querySelector('h3').textContent : '', e: all[all.length - 1]?.classList.contains('base') ? all[all.length - 1].querySelector('h3').textContent : '', first: document.querySelector('#iti .stop h3')?.textContent, last: [...document.querySelectorAll('#iti .stop h3')].pop()?.textContent, hk: document.querySelectorAll('.mk b svg').length }; });
    res.push(r); console.log('   Día ' + (i + 1) + ': ' + (r.s ? '[' + r.s + '] → ' : '') + r.first + ' … ' + r.last + (r.e ? ' → [' + r.e + ']' : '') + ' · iconos hotel en el mapa: ' + r.hk);
    if (i === 1) await p.screenshot({ path: OUT + '/1-dia2.png', fullPage: true }); }
  ok('día 1 (llegáis en avión): no empieza en un hotel', !res[0].s);
  ok('día 2: empieza y acaba en Alfama', /Alfama/.test(res[1].s) && /Alfama/.test(res[1].e));
  ok('excursión a Sintra (día 3): sale y vuelve a Alfama', /Alfama/.test(res[2].s) && /Alfama/.test(res[2].e));
  const ci = res.findIndex(r => /Check-in hotel en Coimbra/i.test(r.last)); ok('el día del check-in en Coimbra sale de Alfama y acaba en el check-in', ci > 0 && /Alfama/.test(res[ci].s) && !res[ci].e, JSON.stringify(res[ci]));
  ok('al día siguiente sale de Coimbra', ci > 0 && /Coimbra/i.test(res[ci + 1].s));
  ok('último día: no vuelve a ningún hotel', !res[n - 1].e, JSON.stringify(res[n - 1]));
  ok('el mapa marca el alojamiento', res[1].hk >= 1);
  // cambiar cómo se vuelve al hotel
  await chips.nth(1).click(); await p.waitForTimeout(400);
  const lastLeg = p.locator('#iti .leg').last(); const m0 = await lastLeg.locator('.lx').textContent(); await lastLeg.locator('.lgb').click(); await p.waitForTimeout(300);
  const other = p.locator('[data-legset^="H~"][aria-pressed="false"]').first(); const ex = await other.count();
  if (ex) { await other.click(); await p.waitForTimeout(500); } const m1 = await p.locator('#iti .leg').last().locator('.lx').textContent();
  ok('se puede cambiar cómo volvéis al hotel', ex && m0 !== m1, m0.trim().slice(0, 30) + ' → ' + m1.trim().slice(0, 30));
  await ctx.close();
  // hoy a las 7:00: «Salid a las…» en la primera parada, desde el hotel
  const d = new Date(); d.setHours(7, 0, 0, 0);
  ({ ctx, p } = await mk({ width: 390, height: 844 }, 'dark', d));
  await p.locator('.chip.today').click().catch(() => {}); await p.waitForTimeout(600);
  const f0 = p.locator('#iti .stop').first(); if (await f0.evaluate(e => e.classList.contains('dn'))) { await f0.locator('[data-done]').click(); await p.waitForTimeout(1500); }
  const lv = await p.locator('#iti .stop').first().locator('.lv').textContent().catch(() => '');
  ok('hoy, la primera parada dice a qué hora salir del hotel', /Salid/.test(lv), lv);
  await p.screenshot({ path: OUT + '/2-hoy-oscuro.png' });
  await ctx.close(); await b.close();
  ok('sin errores de JavaScript', !errs.length, errs.join(' | ')); process.exit(bad ? 1 : 0); })();
