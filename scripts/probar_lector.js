// Prueba rápida del lector de Excel, sin navegador: node probar_lector.js <carpeta-app>/app.js archivo.xlsx [...]
// Muestra fecha | hora | título | ciudad | dirección | tipo de cada parada y las cosas de la Lista (☐ fase | texto | para | hecha). Con JSON=1 lo da en JSON.
// Ejecuta el lector de Excel de app.js (sin navegador) sobre archivos y muestra lo que lee.
const fs = require('fs'), vm = require('vm'), path = require('path');
const [, , appPath, ...files] = process.argv;
const src = fs.readFileSync(appPath, 'utf8');
const end = src.indexOf('/* ---------- sample ---------- */');
const txtOf = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } };
const code = src.slice(0, end).replace(/^import .*$/mg, '') + '\n;globalThis.__p = { parseBook, normStop, parseDate };';
const XLSX = require(path.resolve(path.dirname(appPath), 'lib/xlsx.full.min.js'));
const ctx = { CFG: { firebaseConfig: null }, XLSX, crypto: require('crypto').webcrypto, matchMedia: () => ({ matches: false }), console, Date, Intl, TextDecoder, Uint8Array };
vm.createContext(ctx); vm.runInContext(code, ctx);
const out = {};
for (const f of files) {
  const ext = f.split('.').pop().toLowerCase();
  const wb = ['csv', 'tsv'].includes(ext) ? XLSX.read(txtOf(fs.readFileSync(f)), { type: 'string', raw: true }) : XLSX.read(fs.readFileSync(f), { type: 'array' });
  const r = ctx.__p.parseBook(wb);
  out[path.basename(f)] = { meta: r.meta, rel: r.rel, warn: r.warn, ...(r.lost ? { lost: r.lost, odd: r.odd, rows: r.rows, sheets: r.sheets } : {}), todos: r.todos.map(t => [t.ph, t.text, t.who, t.done]), stops: r.stops.map(s => [s.date, s.time + (s.end ? '-' + s.end : ''), s.title, s.city, s.address, s.type, s.lat, s.lon, s.notes, s.ref].map(x => x ?? '')) };
}
if (process.env.JSON) console.log(JSON.stringify(out));
else for (const [k, v] of Object.entries(out)) { console.log('== ' + k, JSON.stringify(v.meta), v.rel ? 'REL' : '', v.warn.join(' | ')); for (const s of v.stops) console.log('  ' + s.slice(0, 6).join(' | ') + (s[8] ? '  ¶ ' + String(s[8]).replace(/\n/g, ' / ').slice(0, 70) : '')); for (const t of v.todos) console.log('  ☐ ' + t.join(' | ')); for (const x of [...(v.lost || []).map(x => 'sin leer: ' + x), ...(v.odd || [])]) console.log('  ⚠ ' + x); }
