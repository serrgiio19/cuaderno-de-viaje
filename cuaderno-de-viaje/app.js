import * as CFG from './config.js';
const { firebaseConfig } = CFG, codeUrl = typeof CFG.codeUrl === 'string' && /^https:\/\//.test(CFG.codeUrl) ? CFG.codeUrl : '';
import { localStore, cloudStore } from './store.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (n = 10) => { const a = crypto.getRandomValues(new Uint8Array(n)), c = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...a].map(x => c[x % c.length]).join(''); };
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const pd = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffD = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const today = () => ymd(new Date());
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const tmin = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
const DW = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], MO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MOL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DWL = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const shortD = s => { const d = pd(s); return d.getDate() + ' ' + MO[d.getMonth()]; };
const longD = s => { const d = pd(s); return DWL[d.getDay()] + ' ' + d.getDate() + ' de ' + MOL[d.getMonth()]; };
const chipD = s => { const d = pd(s); return DW[d.getDay()][0].toUpperCase() + DW[d.getDay()].slice(1) + ' ' + d.getDate(); };
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const TYPES = { vuelo: 'Vuelo', tren: 'Tren', bus: 'Bus', coche: 'Coche', hotel: 'Alojamiento', comida: 'Comida', visita: 'Visita', otro: 'Otro' };
const DAYC = ['#2340d8', '#e0582a', '#0d9b72', '#9a3fd1', '#c98a00', '#0a8dc0', '#d1336b', '#5f7d00', '#7a4a2a', '#3f5bb0'];
const num = v => { if (typeof v === 'number') return isFinite(v) ? v : null; const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
const fname = s => String(s || 'viaje').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _-]/g, '').replace(/\s+/g, ' ').trim() || 'viaje';

/* ---------- inference & parsers ---------- */
// Palabras sueltas (sin acentos y con espacios), para no confundir «bar» con «Barcelona» o «AVE» con «avenida».
const words = s => ' ' + String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ') + ' ';
const guessType = s => { s = words(s);
  if (/vuelo|avion|flight|aeropuerto|airport|ryanair|vueling|easyjet|embarque/.test(s)) return 'vuelo';
  if (/\btren(es)?\b|\btrains?\b|renfe|\bave\b|ouigo|iryo|estacion|\bmetro\b|\btube\b|railway/.test(s)) return 'tren';
  if (/\bbus(es)?\b|autobus|ferry|\bbarco|tranvia|\btram\b|\bcoach\b/.test(s)) return 'bus';
  if (/\bcoche|alquiler de coche|rent ?a ?car|gasolina|parking|aparcamiento/.test(s)) return 'coche';
  if (/hotel|hostal|airbnb|alojamiento|apartamento|check ?in|camping|albergue|pension|hostel/.test(s)) return 'hotel';
  if (/comida|\bcenas?\b|almuerzo|desayuno|restaurante|tapas|\bbar(es)?\b|\bcafe|mercado|\bfood|lunch|dinner|brunch|\bpub\b/.test(s)) return 'comida';
  return 'visita'; };
const serial = n => { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(n * 864e5)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
const okD = (y, m, d) => { const t = new Date(y, m - 1, d); return t.getMonth() === m - 1 && t.getDate() === d ? ymd(t) : ''; };
// Minúsculas y sin acentos, con la misma longitud que el original (para poder cortar el texto original por la misma posición)
const low = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const WDX = { lunes: 1, lun: 1, monday: 1, mon: 1, martes: 2, mar: 2, tuesday: 2, tue: 2, miercoles: 3, mie: 3, mier: 3, wednesday: 3, wed: 3, jueves: 4, jue: 4, thursday: 4, thu: 4,
  viernes: 5, vie: 5, friday: 5, fri: 5, sabado: 6, sab: 6, saturday: 6, sat: 6, domingo: 0, dom: 0, sunday: 0, sun: 0 };
const MOI = { ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12 };
const MONW = new Set([...Object.keys(MOI), 'sept', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'setiembre', 'octubre', 'noviembre', 'diciembre',
  'january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december']);
// Año de una fecha que no lo trae: el del resto del archivo; si no hay, este año, salvo que ya haya pasado hace más de dos meses
// (entonces el que viene). Un viaje del 28 dic al 3 ene pasa de año.
function yOf(mo, d, ctx) {
  let y = ctx.yearSet ? ctx.year : new Date().getFullYear(); const s = okD(y, mo, d);
  if (s && (ctx.last ? s < addD(ctx.last, -180) : !ctx.yearSet && s < addD(today(), -60))) y++;
  return y; }
// Una fecha con día y mes: 2026-12-15, 15/12, 15/12/26, 15.12.2026, 15-12-2026, «15 de diciembre», «15 dic 2026», «15-dic-26»,
// «December 15, 2026». Con ctx.us, el mes va delante (12/15/2026). «Mar 16» es martes 16, o el 16 de marzo si el archivo está en inglés (ctx.en).
// Con `at`, solo si empieza justo ahí.
const DRE = /(\d{4})-(\d{1,2})-(\d{1,2})|(?<!\d)(\d{1,2})([\/.\-])(\d{1,2})(?:\5(\d{4}|\d{2}))?(?!\d|:\d)|(?<!\d)(\d{1,2})(?:st|nd|rd|th)?(?:\s*(?:de\s+|of\s+)?|-)([a-z]{3,})\.?(?:(?:,?\s*(?:de\s+|del\s+)?|-)(\d{4})|-(\d{2})(?!\d))?|(?<![a-z])([a-z]{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?![\d:.\/])(?:,?\s+(\d{4}))?/;
function absDate(t, ctx, at) {
  const re = new RegExp(DRE.source, at == null ? 'g' : 'y'); if (at != null) re.lastIndex = at;
  let m;
  while ((m = re.exec(t))) {
    let y = null, mo, d;
    if (m[1]) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if (m[4]) { d = +m[4]; mo = +m[6]; if (m[7]) y = +m[7]; else if (m[5] === '-') mo = 0; if (mo && m[5] !== '.' && (ctx.us ? d <= 12 : mo > 12 && d <= 12 && y != null)) [d, mo] = [mo, d]; }
    else if (m[8]) { d = +m[8]; mo = MONW.has(m[9]) ? MOI[m[9].slice(0, 3)] : 0; if (m[10] || m[11]) y = +(m[10] || m[11]); }
    else { d = +m[13]; mo = MONW.has(m[12]) && m[12] !== 'set' && (m[12] !== 'mar' || ctx.en) ? MOI[m[12].slice(0, 3)] : 0; if (m[14]) y = +m[14]; }
    if (mo >= 1 && mo <= 12) {
      if (y != null && y < 100) y += 2000;
      if (y == null) y = yOf(mo, d, ctx); else { ctx.year = y; ctx.yearSet = 1; }
      const s = okD(y, mo, d); if (s) return { d: s, end: m.index + m[0].length }; }
    if (at != null) return null; re.lastIndex = m.index + 1; }
  return null; }
// «Día 15» con una columna de día de la semana («Martes») = el día 15 del mes en que el 15 cae en martes.
function domDate(ctx, n) { let { y, m, n0 } = ctx.dom; if (n < n0) { m++; if (m > 12) { m = 1; y++; } } return okD(y, m, n); }
// «Lunes 15» sin mes: el próximo día 15 que cae en lunes (cerca del día anterior del itinerario, si lo hay).
function domFind(wd, n, ctx) {
  const t = new Date(), from = ctx.last ? addD(ctx.last, -3) : addD(today(), -45);
  for (let k = -2; k < 40; k++) { const d = new Date(t.getFullYear(), t.getMonth() + k, n); if (d.getDate() === n && d.getDay() === wd && ymd(d) >= from) return ymd(d); }
  return ''; }
// «Martes» a secas: el martes siguiente al día anterior del itinerario (o, en el primero, desde el día de inicio).
function wdNext(wd, ctx) { const b = ctx.last ? addD(ctx.last, 1) : ctx.start; if (!ctx.last) ctx.rel = 1; for (let i = 0; i < 7; i++) { const d = addD(b, i); if (pd(d).getDay() === wd) return d; } return ''; }
// ¿Es una etiqueta de día? «Día 3», «Day 2 – Oporto», «Jornada 4: Sintra», «Lunes 15», «Martes, 16 de diciembre», «15/12 · Madrid», «Miércoles».
// Devuelve { d: 'YYYY-MM-DD', rest: lo que sigue («Oporto»), k: 'abs' | 'dom' | 'rel' | 'wd' } o null.
function dayLabel(v, ctx) {
  if (v instanceof Date) return { d: ymd(v), rest: '', k: 'abs' };
  if (typeof v === 'number') return v > 20000 && v < 80000 ? { d: serial(v), rest: '', k: 'abs' } : null;
  const raw = String(v ?? '').trim(); if (!raw || raw.length > 120) return null;
  const t = low(raw); let i = 0, m, n = null, wd = null, dom = null, abs = null, word = false;
  const eat = re => { re.lastIndex = i; const x = re.exec(t); if (x) i += x[0].length; return x; };
  if (eat(/(?:dias?|day|jornada)(?![a-z])\s*|d(?=\d)/y)) word = true;
  for (let k = 0; k < 4; k++) {
    const i0 = i; eat(/[\s,()\-–—:|·.]*/y); const ss = i;
    if (!abs && (abs = absDate(t, ctx, i))) { i = abs.end; continue; }
    if (wd == null && !abs && (m = eat(/([a-z]+)\.?(?![a-z])/y))) { if (WDX[m[1]] != null) { wd = WDX[m[1]]; continue; } i = ss; }
    if (!abs && (m = eat(/(\d{1,3})(?!\d|:\d)/y))) { if (word && n == null) { n = +m[1]; continue; } if (wd != null && dom == null && +m[1] <= 31) { dom = +m[1]; continue; } i = ss; }
    i = i0; break; }
  if (!abs && n == null && wd == null) return null;
  // «Domingo de Ramos», «Mar Menor»: un día de la semana a secas solo vale solo o seguido de «:», «-», «(»…
  if (!abs && n == null && dom == null && /^\s*[a-z0-9]/.test(t.slice(i))) return null;
  const rest = raw.slice(i).replace(/^[\s,()\-–—:|·.>→]+|[\s,()\-–—:|·.]+$/g, '');
  let d, k;
  if (abs) { d = abs.d; k = 'abs'; }
  else if (dom != null) { d = domFind(wd, dom, ctx); k = 'dom'; }
  else if (n != null) { if (ctx.dom) d = domDate(ctx, n); else if (ctx.base) d = addD(ctx.base, n - 1); else { d = addD(ctx.start, n - 1); ctx.rel = 1; } k = 'rel'; }
  else { d = wdNext(wd, ctx); k = 'wd'; }
  if (d && n != null && k !== 'rel' && !ctx.dom) ctx.base = addD(d, 1 - n);
  return d ? { d, rest, k } : null; }
const WDN = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
function findDom(rows, dateCol, used) {
  const body = rows.filter(r => r.some(c => c !== '')), wdOf = v => WDN.indexOf(norm(v));
  const wc = (rows[0] || []).map((_, j) => j).find(j => !used.includes(j) && body.filter(r => wdOf(r[j]) >= 0).length >= Math.max(1, body.length * .6));
  if (wc == null) return null;
  const r0 = body.find(r => wdOf(r[wc]) >= 0 && /^(?:d[ií]a|day|d)?\s*\d{1,2}$/i.test(String(r[dateCol]).trim()));
  if (!r0) return null;
  const n = +/(\d{1,2})/.exec(String(r0[dateCol]))[1], wd = wdOf(r0[wc]), t = new Date();
  for (let k = -1; k < 30; k++) { const d = new Date(t.getFullYear(), t.getMonth() + k, n); if (d.getDate() === n && d.getDay() === wd) return { y: d.getFullYear(), m: d.getMonth() + 1, n0: n }; }
  return null; }
function parseDate(v, ctx) {
  if (v == null || v === '') return '';
  if (v instanceof Date) return ymd(v);
  if (typeof v === 'number') { if (v > 20000 && v < 80000) return serial(v); if (ctx.dom && v >= 1 && v <= 31) return domDate(ctx, Math.floor(v)); if (v >= 1 && v < 400) { ctx.rel = 1; return addD(ctx.start, Math.floor(v) - 1); } return ''; }
  // «Del 16 al 18 de marzo», «16-18/03»: el primer día
  const s = String(v).trim().replace(/(?<![\d\/.])(\d{1,2})\s*(?:-|–|al?|y)\s*\d{1,2}(?=\s*(?:de\s+)?[a-z]{3,}|\/\d)/i, (x, a, i, all) => MONW.has((/^\s*(?:de\s+)?([a-z]+)/.exec(low(all).slice(i + x.length)) || [])[1]) || all[i + x.length] === '/' ? a : x); let m;
  if (m = /^(\d{1,3})$/.exec(s)) { if (ctx.dom) return domDate(ctx, +m[1]); ctx.rel = 1; return addD(ctx.start, +m[1] - 1); }
  const L = dayLabel(s, ctx); if (L) return L.d;
  // Una fecha en medio del texto («Llegada 15/12»)
  const t = low(s), a = absDate(t, ctx); if (a) return a.d;
  if (m = /(?<!\d)(\d{1,2})-(\d{1,2})(?!\d)/.exec(t)) return okD(yOf(+m[2], +m[1], ctx), +m[2], +m[1]);
  return ''; }
// «3:30 PM», «8 p. m.», «3 - 5 pm», «5 de la tarde» → 24 horas, en cualquier texto
const h24 = (h, mi, pm) => pad(pm ? (h < 12 ? h + 12 : h) : h === 12 ? 0 : h) + ':' + (mi || '00');
const t24 = v => typeof v !== 'string' || !/\d/.test(v) || !/[ap]\.?\s?m|de la (?:tarde|noche)/i.test(v) ? v :
  v.replace(/(?<![\d:.\/])(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?(\s*(?:-|–|a|to)\s*)(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s*([ap])(?:\.\s?m\.?|m)(?![a-z])/gi, (x, h, mi, s, k, mk, p) => { const pm = /p/i.test(p); return h24(+h, mi, pm && (+h % 12) <= (+k % 12)) + s + h24(+k, mk, pm); })
    .replace(/(?<![\d:.\/])(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s*([ap])(?:\.\s?m\.?|m)(?![a-z])/gi, (x, h, mi, p) => h24(+h, mi, /p/i.test(p)))
    .replace(/(?<![\d:.\/])(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s*h?\s+de la (tarde|noche)/gi, (x, h, mi, p) => h24(+h, mi, /tarde/i.test(p) || +h >= 6 && +h < 12));
// La hora de una celda con fecha y hora juntas («15/03/2027 10:30», o la fecha de Excel con hora)
const timeIn = v => typeof v === 'number' ? (v > 20000 && v % 1 > 1e-5 ? parseTime(v % 1) : '') : (m => m ? pad(+m[1]) + ':' + m[2] : '')(/(?:^|[\s,T])(2[0-3]|[01]?\d)[:h]([0-5]\d)(?!\d)/.exec(String(v ?? '')));
// ¿Es una fecha y no una hora? (la columna «Salida» de una hoja de hoteles)
const dateish = v => typeof v === 'number' ? v > 20000 && v % 1 < 1e-5 : /^\s*(?:\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2})\s*$/.test(String(v ?? ''));
function parseTime(v) {
  if (v == null || v === '' || dateish(v)) return '';
  const jn = typeof v === 'number' && Number.isInteger(v) || typeof v === 'string' && /^\s*\d{3,4}\s*$/.test(v) ? +v : 0; // «1030», «900»
  if (jn >= 100) return jn < 2400 && jn % 100 < 60 ? pad(Math.floor(jn / 100)) + ':' + pad(jn % 100) : '';
  if (typeof v === 'number' && v >= 1 && v < 24 && v % 1 && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6) { const x = Math.round(v * 100); return x % 100 < 60 ? pad(Math.floor(x / 100)) + ':' + pad(x % 100) : ''; } // «9,30» escrito como número
  if (typeof v === 'number') { const f = v % 1; if (f === 0 && v >= 0 && v < 24) return pad(v) + ':00'; const mm = Math.round(f * 1440); return pad(Math.floor(mm / 60) % 24) + ':' + pad(mm % 60); }
  const w = norm(v);
  if (!/\d/.test(w)) { if (/madrugada/.test(w)) return '07:00'; if (/desayuno|breakfast/.test(w)) return '08:30'; if (/manana|morning/.test(w)) return '09:00'; if (/mediodia|almuerzo|noon/.test(w)) return '13:00';
    if (/^(comida|lunch)$/.test(w)) return '14:00'; if (/tarde|afternoon/.test(w)) return '16:00'; if (/noche|night|evening|cena|dinner/.test(w)) return '20:00'; return ''; }
  const m = /(\d{1,2})\s*(?:[:.h]\s*(\d{2}))?/.exec(String(v));
  if (!m) return ''; const h = +m[1], mi = +(m[2] || 0); return h < 24 && mi < 60 ? pad(h) + ':' + pad(mi) : ''; }
// La hora final de una franja («10:00 - 12:30», «de 10 a 12.30 h» → «12:30»)
const rngEnd = v => { const m = typeof v === 'string' && /(?:2[0-3]|[01]?\d)(?:[:.h][0-5]\d)?\s*h?\s*(?:-|–|a)\s*(2[0-3]|[01]?\d)(?:[:.h]([0-5]\d))?(?!\d)/.exec(v); return m ? pad(+m[1]) + ':' + (m[2] || '00') : ''; };
// Una celda que es solo una hora o una franja: «10:00», «9.30 h», «10:00 - 12:00», «Mañana», «Por la tarde», o una hora de Excel
const TIMEISH = v => typeof v === 'number' ? v > 0 && v < 1 :
  /^\s*(?:2[0-3]|[01]?\d)(?:[:.h][0-5]\d|h)\s*(?:h|hs|horas?)?\s*(?:(?:-|–|a)\s*(?:2[0-3]|[01]?\d)(?:[:.h][0-5]\d|h)?\s*h?)?\s*$/i.test(String(v ?? '')) ||
  /^\s*(?:por la |a la |de )?(?:madrugada|manana|mediodia|tarde|noche|morning|afternoon|evening|night|desayuno|almuerzo|comida|cena|breakfast|lunch|dinner)\s*$/.test(low(v));
function parseCoords(v) {
  const s = String(v ?? ''); const m = /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(s) || /(-?\d{1,2}\.\d+)\s*[,; ]\s*(-?\d{1,3}\.\d+)/.exec(s);
  if (!m) return null; const la = +m[1], lo = +m[2]; return Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : null; }
function normStop(o, ctx) {
  let title = String(o.title ?? '').trim(); if (!title) return null;
  let notes = String(o.notes ?? '').trim(), time = parseTime(o.time) || timeIn(o.dt), m, tt = '', end = parseTime(o.end) || rngEnd(o.time);
  // «10:00 Museo», «10.30 - 12:00: Museo», «Tarde: paseo»: la hora sale del texto y se quita del título
  if (m = /^(?:(2[0-3]|[01]?\d)[:.h]([0-5]\d)|(2[0-3]|1\d|0?[6-9])h(?=\s))\s*(?:h|hs)?(?:\s*(?:-|–|a)\s*(?:2[0-3]|[01]?\d)(?:[:.h][0-5]\d)?\s*h?)?(?:\s*(?:en adelante|aprox\.?|aproximadamente))?\s*[-–—:|·.,)]?\s*(?=\S)/i.exec(title)) { tt = m[1] ? pad(+m[1]) + ':' + m[2] : pad(+m[3]) + ':00'; if (!end || !/\d/.test(String(o.time))) end = rngEnd(m[0]) || end; title = title.slice(m[0].length).trim(); }
  else if (m = /^(?:por la\s+)?(madrugada|mañana|manana|mediodía|mediodia|tarde|noche)\s*[:\-–—]\s*(?=\S)/i.exec(title)) { if (!time) time = parseTime(m[1]); title = title.slice(m[0].length).trim(); }
  const hm = !tt && /\b(2[0-3]|[01]?\d)[:.]([0-5]\d)\b/.exec(title); if (hm) tt = pad(+hm[1]) + ':' + hm[2];
  if (tt && (!time || !/\d/.test(String(o.time)))) time = tt;
  if (title.length > 80) {
    notes = title + (notes ? '\n' + notes : '');
    title = title.split(/(?<=[.!?])\s|\n/)[0].replace(/[.:]$/, '');
    if (title.length > 70) title = title.slice(0, 68).replace(/[\s,;]+\S*$/, '') + '…'; }
  let lat = num(o.lat), lon = num(o.lon);
  if ((lat == null || lon == null) && o.coords) { const c = parseCoords(o.coords); if (c) [lat, lon] = c; }
  if (lat != null && (Math.abs(lat) > 90 || lon == null || Math.abs(lon) > 180)) lat = lon = null;
  const tp = o.type ? (Object.keys(TYPES).find(k => norm(o.type).startsWith(k) || norm(TYPES[k]) === norm(o.type)) || guessType(o.type + ' ' + title)) : guessType(title);
  if (!time || end === time) end = '';
  return { id: 's' + uid(), date: parseDate(o.date, ctx), time, ...(end ? { end } : {}), title, city: String(o.city ?? '').trim(), address: String(o.address ?? '').trim(), type: tp, lat: lat ?? null, lon: lon ?? null, notes, ref: String(o.ref ?? '').trim(), done: !!o.done }; }
const FIELDS = [
  ['end', ['horafin', 'horadefin', 'horafinal', 'fin', 'hasta', 'final', 'termina', 'horallegada', 'horadellegada', 'llegada', 'end', 'endtime', 'until', 'finish']],
  ['lat', ['lat', 'latitud', 'latitude']], ['lon', ['lon', 'lng', 'long', 'longitud', 'longitude']],
  ['coords', ['coordenadas', 'coords', 'gps', 'mapa', 'enlace', 'url', 'link', 'googlemaps', 'ubicaciongps']],
  ['date', ['fecha', 'dia', 'date', 'day', 'jornada', 'cuando']], ['time', ['hora', 'time', 'horario', 'inicio', 'hour', 'salida', 'momento', 'franja', 'momentodeldia']],
  ['for', ['paraquien', 'paraquienes', 'participantes', 'reparto', 'repartoentre', 'compartidocon', 'forwhom', 'sharedby', 'splitbetween']],
  ['payer', ['pagadopor', 'pagador', 'quienpaga', 'quienpago', 'paidby', 'payer', 'persona', 'quien']],
  ['status', ['estado', 'status', 'pagado', 'pagada', 'paid', 'pagadosino']],
  ['amount', ['importe', 'precio', 'coste', 'costo', 'cost', 'amount', 'total', 'cantidad', 'valor', 'euros', 'eur', 'price', 'presupuesto']],
  ['cur', ['moneda', 'divisa', 'currency']], ['cat', ['categoria', 'category', 'partida']], ['type', ['tipo', 'type']],
  ['city', ['ciudad', 'localidad', 'city', 'destino', 'poblacion', 'pueblo', 'zona', 'town', 'region']],
  ['address', ['direccion', 'address', 'calle', 'ubicacion', 'location', 'sitio', 'donde']],
  ['ref', ['reserva', 'localizador', 'confirmacion', 'referencia', 'booking', 'codigo']],
  ['notes', ['notas', 'nota', 'comentarios', 'comentario', 'notes', 'observaciones', 'detalles', 'info']],
  ['title', ['actividad', 'lugar', 'parada', 'titulo', 'plan', 'evento', 'activity', 'place', 'descripcion', 'nombre', 'concepto', 'gasto', 'que', 'visita', 'name', 'title', 'item', 'articulo', 'description', 'event', 'hacer', 'hacemos', 'tarea',
    'itinerario', 'programa', 'quehacer', 'quever']]];
function mapHeaders(row) {
  const h = row.map(norm), map = {}, used = new Set();
  for (const pass of [0, 1]) for (const [f, al] of FIELDS) { if (f in map) continue;
    const i = h.findIndex((x, j) => !used.has(j) && x && !(f === 'address' && /nota/.test(x)) && (pass ? al.some(a => a.length >= 4 && x.includes(a)) : al.includes(x)));
    if (i >= 0) { map[f] = i; used.add(i); } }
  if (map.title == null) { const i = h.findIndex((x, j) => x && !used.has(j) && !TIMEISH(row[j])); if (i >= 0 && Object.keys(map).length) map.title = i; }
  return map; }
// El texto que sigue a un día («Día 2 – Oporto») se usa como ciudad de ese día si parece un sitio y no una frase.
const placeOf = s => { s = String(s ?? '').replace(/^[\s,()\-–—:|·.>→]+|[\s,()\-–—:|·.]+$/g, ''); const w = low(s);
  return s && s.length <= 30 && !/\d/.test(s) && s.split(/\s+/).length <= 3 && !/[→>\/+&]|\s[-–—]\s|\sy\s|\se\s/.test(w) &&
    !/^(llegada|salida|vuelta|regreso|excursion|visita|dia|libre|viaje|traslado|ruta|playa|vuelo|tren|bus|paseo|compras|descanso|ida|tour|free|arrival|departure|manana|tarde|noche)/.test(w) ? s : ''; };
// Una celda con varias líneas que empiezan por hora («09:00 Desayuno⏎10:30 Museo») son varias paradas;
// las líneas sin hora van a las notas de la anterior.
// Sin horas, con «many» (cuadrículas y celdas de un día o una franja), cada línea que parece una actividad es una parada;
// las que son un detalle («Reserva: …», «20 €», una frase larga) van a las notas de la anterior.
const BUL = /^\s*(?:[-–•*·▪►]|\d{1,2}[.)])\s+/;
const detail = x => x.length > 60 || /^[a-zà-ÿ(+]|[€$@]|https?:|:\s|[.;]$|\d{3,}/.test(x) || /^(?:reserva|entradas? |precio|tel|tlf|c[oó]digo|localizador|nota|ref\b|cerrado|abierto|horario|gratis|incluid|comprar|llevar|duraci[oó]n)/i.test(x);
function cellStops(v, many) {
  if (many) { const raw = String(v ?? '').split(/\r?\n/).map(x => x.trim()).filter(Boolean), bul = raw.filter(x => BUL.test(x)).length >= 2;
    if (raw.length > 1 && !raw.some(x => /^(?:2[0-3]|[01]?\d)[:.h][0-5]\d/.test(x) || /^(?:por la\s+)?(?:mañana|manana|mediod[ií]a|tarde|noche)\s*[:\-–—]/i.test(x))) { const out = [];
      for (const x of raw) { const y = x.replace(BUL, ''); const pt = norm(out[out.length - 1]?.title); // «Shibuya⏎Cruce de Shibuya»: la segunda explica la primera
        if (!out.length || (bul ? BUL.test(x) : !detail(x) && !(pt.length > 3 && norm(y).includes(pt)))) out.push({ title: y, notes: '' }); else out[out.length - 1].notes += (out[out.length - 1].notes ? '\n' : '') + y; }
      return out; } }
  const ls = String(v ?? '').split(/\r?\n/).map(x => x.trim()).filter(Boolean), tl = x => /^(?:2[0-3]|[01]?\d)[:.h][0-5]\d/.test(x) || /^(?:por la\s+)?(?:mañana|manana|mediodía|mediodia|tarde|noche)\s*[:\-–—]/i.test(x);
  if (ls.length < 2 || ls.filter(tl).length < 2) return ls.length ? [{ title: ls[0], notes: ls.slice(1).join('\n') }] : [];
  const out = [];
  for (const x of ls) { if (tl(x) || !out.length) out.push({ title: x, notes: '' }); else out[out.length - 1].notes += (out[out.length - 1].notes ? '\n' : '') + x; }
  return out; }
const cellTxt = v => v instanceof Date ? shortD(ymd(v)) : typeof v === 'number' ? (v > 20000 && v < 80000 ? shortD(serial(v)) : v > 0 && v < 1 ? parseTime(v) : String(v)) : String(v ?? '').trim();
const filled = r => r.map((c, j) => [c, j]).filter(([c]) => c !== '' && c != null && String(c).trim() !== '');
const TOTAL = r => r.some(c => typeof c === 'string' && /^(?:(?:sub|gran )?total(?:es)?|suma(?: total)?|(?:gastos? |total |coste |precio )?por persona|(?:importe|gastos?|coste|precio|presupuesto) total(?:es)?|(?:sub)?total (?:de |del |gast|general|viaje|por |import|a pagar|pagado|persona|eur|€).*)$/.test(low(c).replace(/[\s:=.]+$/, '').trim()));
// ¿Una fila con dos o más días («Día 1 | Día 2», «Lunes 15 | Martes 16»)? Son las columnas de una cuadrícula.
function dayRow(r, ctx) {
  const c = { ...ctx }, got = [], cs = filled(r);
  for (const [v, j] of cs) { const L = dayLabel(v, c); if (L) { got.push({ j, d: L.d, k: L.k === 'dom' ? 'abs' : L.k }); c.last = L.d; } }
  if (got.length < 2 || got.length < cs.length - 1 || got.some(g => g.k !== got[0].k) || got.some((g, i) => i && g.d <= got[i - 1].d)) return null;
  if (c.rel) ctx.rel = 1; ctx.last = got[got.length - 1].d; if (c.yearSet) { ctx.year = c.year; ctx.yearSet = 1; }
  return got; }
// Sin cabecera: se deduce qué es cada columna por lo que contiene.
function guessCols(rows, ctx) {
  const W = Math.max(0, ...rows.map(r => r.length)), st = [];
  for (let j = 0; j < W; j++) { const x = { j, n: 0, dt: 0, tm: 0, co: 0, tx: 0, len: 0, u: new Set() };
    for (const r of rows) { const v = r[j]; if (v === '' || v == null) continue; x.n++; x.u.add(String(v));
      if (TIMEISH(v)) x.tm++;
      else if (v instanceof Date || typeof v === 'number' && v > 20000 && v < 80000 || typeof v === 'string' && (dayLabel(v, { ...ctx }) || absDate(low(v), { ...ctx }))) x.dt++;
      else if (typeof v === 'string' && parseCoords(v)) x.co++;
      else if (typeof v === 'string' && /[a-zà-ÿ]/i.test(v)) { x.tx++; x.len += v.length; } }
    x.u = x.u.size; st.push(x); }
  const map = {}, used = () => Object.values(map);
  const pick = (f, ok) => { const c = st.filter(x => x.n && !used().includes(x.j) && ok(x)).sort((a, b) => b.u - a.u || a.j - b.j)[0]; if (c) map[f] = c.j; };
  pick('date', x => x.dt >= x.n * .5); pick('time', x => x.tm >= x.n * .5); pick('coords', x => x.co >= x.n * .5);
  pick('title', x => x.tx >= x.n * .5); if (map.title == null) return null;
  pick('city', x => x.tx >= x.n * .5 && x.n >= 3 && x.u <= x.n * .5 && x.len / x.tx <= 25);
  pick('notes', x => x.tx >= x.n * .5);
  return map; }
// «pick»: { nombre de la hoja: true | false } cuando el usuario elige en la vista previa. Si no, las ocultas y las descartadas no se leen.
const OLDSH = /descartad|borrador|no usar|no vale|^(?:antiguo|viejo|old)$|(?:plan|version|copia|itinerario|ruta) (?:antigu|viej)|\((?:antigu[oa]|viej[oa]|old)\)|discarded|\bdraft\b/;
function parseBook(wb, pick = {}) {
  const out = { meta: {}, stops: [], todos: [], warn: [], rel: false, sheets: [], lost: [], odd: [], rows: 0 };
  const d04 = wb.Workbook?.WBProps?.date1904 ? 1462 : 0, fix = c => typeof c === 'number' && d04 && c > 20000 ? c + d04 : t24(c); // Excel antiguos de Mac cuentan los días desde 1904
  const all = wb.SheetNames.map((n, i) => ({ n, hid: !!wb.Workbook?.Sheets?.[i]?.Hidden, ws: wb.Sheets[n], rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }).map(r => Array.from(r, fix)) })).filter((s, i, a) => s.rows.some(r => r.some(c => c !== '')) && !(a.length > 1 && norm(s.n) === 'instrucciones'));
  const def = s => !s.hid && !OLDSH.test(low(s.n)), any = all.some(def), on = s => pick[s.n] ?? (def(s) || !any);
  for (const s of all) out.sheets.push(s.info = { n: s.n, on: on(s), hid: s.hid, k: '', c: 0 });
  const sheets = all.filter(on);
  // ¿Fechas con el mes delante (3/25/2027)? ¿En inglés («Mar 16» = 16 de marzo)? Se decide mirando todo el archivo
  let us = 0, eu = 0, en = 0, es = 0, amb = '';
  for (const s of sheets) for (const r of s.rows) for (const c of r) if (typeof c === 'string' && c) { const m = /^\s*(\d{1,2})[\/\-](\d{1,2})(?:[\/\-]\d{2,4})?(?!\d)/.exec(c); if (m && c.length < 25) { if (+m[1] > 12 && +m[2] <= 12) eu++; else if (+m[2] > 12 && +m[2] <= 31 && +m[1] <= 12 && +m[1]) us++; else if (!amb && m[1] !== m[2]) amb = c.trim(); }
    const w = words(c); if (/ (date|time|activity|day|january|february|march|april|june|july|august|october|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|apr|aug|dec|mon|tue|wed|thu|fri) /.test(w)) en++; if (/ (fecha|hora|actividad|dia|lunes|martes|miercoles|jueves|viernes|sabado|domingo|enero|abril|agosto|diciembre|lun|mie|jue|vie|sab|dom|abr|ago|dic|de|del|la|el) /.test(w)) es++; }
  for (const s of sheets) { const nn = norm(s.n);
    const kv = s.rows.length && s.rows.every(r => r.filter(c => c !== '').length <= 2);
    if (kv && (/^(viaje|info|datos|config|resumen|trip)/.test(nn) || s.rows.some(r => /^(nombre|moneda|presupuesto|viajeros)/.test(norm(r[0]))))) {
      for (const r of s.rows) { const k = norm(r[0]), v = r[1]; if (v === '' || v == null) continue;
        if (/^(viajeros|personas|people|travelers)/.test(k)) out.meta.people = String(v).split(/[,;/]| y /).map(x => x.trim()).filter(Boolean);
        else if (/^(nombre|viaje|titulo|name)/.test(k)) out.meta.name = String(v);
        else if (/^(inicio|fechainicio|fechadeinicio|salida|start|desde)/.test(k)) out.meta.start = v; }
      s.meta = 1; s.info.k = 'datos'; } }
  const dc = { start: today(), year: new Date().getFullYear(), us: us > 0 && !eu, en: en > es };
  if (dc.en && !us && !eu && amb) out.odd.push('Leo las fechas como día/mes: «' + amb + '» es el día ' + parseInt(amb));
  if (out.meta.start) { const d = parseDate(out.meta.start, dc); if (d) dc.start = d; }
  for (const s of sheets) { if (s.meta) continue;
    const nn = norm(s.n);
    if (/^(lista|tareas|pendiente|porhacer|checklist|equipaje|maleta|todo|preparativos|quellevar|cosasquellevar|antes|durante|documentacion|packing|recordatorios?)/.test(nn) || listHead(s.n)) { const t0 = out.todos.length; readList(s.rows, out, s.n); s.info.k = 'lista'; s.info.c = out.todos.length - t0; continue; }
    const n0 = out.stops.length, ctx = { ...dc, last: '', rel: 0 };
    const r = readSheet(s, out, ctx, dc, pick[s.n]); s.info.c = out.stops.length - n0; s.st = out.stops.slice(n0);
    if (r === 'exp') { s.info.k = 'gastos'; s.info.on = false; out.warn.push('Hoja «' + s.n + '»: es de gastos y no se importa (esta app ya no lleva gastos).'); }
    else if (r === 'none') { if (s.rows.some(x => x.some(c => c !== ''))) out.warn.push('Hoja «' + s.n + '»: no encontré columnas reconocibles.'); }
    if (out.stops.length > n0 && ctx.rel) out.rel = true; }
  // Una hoja por ciudad («Roma», «Florencia»), sin columna de ciudad: el nombre de la hoja es la ciudad
  const it = sheets.filter(s => s.st?.length), nc = s => !dayLabel(s.n, { ...dc }) && !/^(itinerari|plan|hoja|sheet|viaje|ruta|agenda|programa|horario|semana|vuelo|hotel|alojamiento|transporte|actividad|visita|restaurante|comida|reserva|resumen|mapa|opcion|version|ideas?|parte|grupo|familia)/.test(norm(s.n)) ? placeOf(s.n) : '';
  const cs = it.filter(s => s.st.every(x => !x.city) && nc(s)); if (it.length > 1 && cs.length === it.length) { for (const s of cs) for (const x of s.st) x.city = nc(s); out.warn.push('Uso el nombre de cada hoja como ciudad: ' + cs.map(nc).join(', ')); }
  // La misma tarea dos veces (en la hoja Lista y en el itinerario): una sola
  const seenT = new Set(); out.todos = out.todos.filter(x => { const k = x.ph + '|' + norm(x.text); if (seenT.has(k)) return false; seenT.add(k); return true; });
  // Horas de madrugada: casi siempre son de la tarde («3:30» por «15:30»)
  for (const x of out.stops) if (x.time >= '01:00' && x.time < '06:00' && !['vuelo', 'tren', 'bus', 'hotel'].includes(x.type)) out.odd.push('«' + x.title + '» queda a las ' + x.time + ', de madrugada');
  return out; }
// Una hoja de itinerario, en cualquiera de estas formas:
//  · tabla con cabecera (Fecha, Hora, Actividad…), con o sin títulos de día entre medias («Día 2 – Oporto»);
//  · tabla sin cabecera (se deduce cada columna por su contenido) o una sola columna de texto;
//  · una hoja por día (la hoja se llama «Día 1», «Lunes 15», «15-12»…);
//  · cuadrícula con un día por columna (y la hora o la franja en la primera columna);
//  · un día por fila con columnas de franja («Mañana», «Tarde», «Noche»).
function readSheet(s, out, ctx, dc, force) {
  const rows = s.rows, ws = s.ws, push = o => { const st = normStop(o, ctx); if (st) { out.stops.push(st); if (sec) sec.n++; return st; } };
  const sl = dayLabel(s.n, ctx); let cur = sl ? sl.d : '', sec = sl ? { d: sl.d, rest: sl.rest, city: placeOf(sl.rest), n: 0 } : null; ctx.last = cur;
  // Un día sin ninguna parada debajo («Día 5: día libre en la playa») se queda con su título como parada
  const endSec = () => { if (sec && !sec.n && sec.rest) push({ title: sec.rest, date: sec.d, city: sec.city }); };
  const startSec = (L, extra) => { endSec(); sec = { d: L.d, rest: L.rest || cellTxt(extra), city: placeOf(L.rest) || placeOf(extra), n: 0 }; cur = L.d; ctx.last = cur; };
  // ¿Dónde empieza? La primera fila que sea una cabecera (Fecha, Hora, Actividad…) o una fila de días (cuadrícula).
  let hi = -1, map = {}, gi = -1;
  for (let i = 0; i < Math.min(15, rows.length); i++) {
    if (dayRow(rows[i], { ...ctx })) { gi = i; break; }
    const m = mapHeaders(rows[i]), sl = rows[i].filter(h => typeof h === 'string' && !/\d/.test(h) && TIMEISH(h)).length;
    if (Object.keys(m).length >= 2 && (m.title != null || m.amount != null) || sl >= 2 && (m.date != null || m.city != null)) { hi = i; map = m; break; } }
  // Con mucho texto de presentación, la cabecera puede estar más abajo: solo vale si es clara (fecha u hora, y tres columnas conocidas)
  if (hi < 0 && gi < 0) for (let i = 15; i < Math.min(60, rows.length); i++) { const h = rows[i].map(norm), n = FIELDS.filter(([, al]) => h.some(x => al.includes(x))).map(x => x[0]); if (n.length >= 3 && n.includes('title') && (n.includes('date') || n.includes('time'))) { hi = i; map = mapHeaders(rows[i]); break; } }
  if (gi >= 0) { readGrid(rows, ws, gi, ctx, push, out); return 'ok'; }
  let slots = [], extras = [], hk = '', dayCol = -1, tdCol = -1, hoCol = -1, moCol = -1, lm = null; let dayCity = {}; const hot = [], solo = [], sinH = [], r0 = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).s.r : 0;
  if (hi >= 0) {
    const H = rows[hi], body = rows.slice(hi + 1);
    // Las hojas de gastos se saltan: la app ya no lleva gastos (eso va en otra app)
    // Una tabla con precio pero con «Actividad», «Lugar», «Plan»… es un itinerario; con «Concepto» o quién paga, son gastos.
    const act = map.title != null && /^(actividad|lugar|parada|plan|visita|itinerario|programa|quehacer|quever|activity|place|evento|event)/.test(norm(H[map.title])) && map.payer == null && map.for == null, nm = norm(s.n), pl = /itin|plan|ruta|agenda|dia/.test(nm);
    if (!force && (/gasto|presupuesto|coste|expense|budget|cost|cuenta/.test(nm) ? !(act && (map.time != null || pl)) : map.amount != null && map.time == null && map.lat == null && map.coords == null && map.city == null && map.address == null && !pl && !(act && map.date != null))) return 'exp';
    // Columnas de franja: «Mañana | Tarde | Noche» (un día por fila)
    slots = H.map((h, j) => [j, typeof h === 'string' && !/\d/.test(h) && TIMEISH(h) ? parseTime(h) : '']).filter(x => x[1] && !Object.entries(map).some(([f, c]) => c === x[0] && f !== 'title' && f !== 'time'));
    if (slots.length >= 2) { for (const f of ['title', 'time']) if (slots.some(x => x[0] === map[f])) delete map[f];
      // con franjas, la columna «Lugar» o «Plan» de cada fila es el sitio del día (o una nota si es una frase)
      if (map.title != null && map.city == null) { dayCol = map.title; delete map.title; } }
    else slots = [];
    // La hora o la fecha sin nombre reconocible: por el contenido de la columna
    // «Momento» y «Hora» en dos columnas (el Excel que prepara la app): manda la hora y, si está vacía, el momento
    { const N = H.map(norm), m = N.indexOf('momento'), h = N.indexOf('hora'); if (m >= 0 && h >= 0) { moCol = m; map.time = h; } }
    const free = j => j !== moCol && !Object.values(map).includes(j) && !slots.some(x => x[0] === j) && j !== dayCol, share = (j, ok) => { const v = body.map(r => r[j]).filter(c => c !== '' && c != null); return v.length && v.filter(ok).length >= v.length * .6; };
    for (const f of ['time', 'end']) if (map[f] != null && share(map[f], dateish)) delete map[f]; // «Salida» con fechas (hoteles)
    if (map.time == null) { const j = H.findIndex((_, j) => free(j) && share(j, TIMEISH)); if (j >= 0) map.time = j; }
    if (map.date == null) { const j = H.findIndex((_, j) => free(j) && share(j, v => typeof v !== 'number' || v > 20000) && share(j, v => !!dayLabel(v, { ...ctx }))); if (j >= 0) map.date = j; }
    if (map.address == null) { const j = H.findIndex((h, j) => free(j) && /^(lugar|lugares|sitio|sitios|place|location|ubicacion|donde)$/.test(norm(h))); if (j >= 0) map.address = j; }
    if (map.title == null && !slots.length) return 'none';
    if (map.date != null) { const dom = findDom(body, map.date, Object.values(map)); if (dom) { ctx.dom = dom; if (!out.meta.start) dc.start = okD(dom.y, dom.m, dom.n0) || dc.start; } }
    // Lo que no es de ninguna columna conocida va a las notas («Transporte: metro»), salvo lo de gastos, números de fila y días de la semana
    extras = H.map((h, j) => [j, cellTxt(h)]).filter(([j, h]) => h && free(j) && !['amount', 'payer', 'for', 'status', 'cur', 'cat'].some(f => map[f] === j) && !/^(n|no|num|numero|nro|id|orden|)$/.test(norm(h)) && !/^(pago|pagado|pagada|pagador|quienpag|saldo|deuda|debe|importe|precio|coste|costo|total|dinero|euros?|eur)|€|\$/.test(norm(h) + (/[€$]/.test(h) ? '€' : '')) &&
      !body.every(r => r[j] === '' || WDX[low(r[j]).trim()] != null));
    // Columna «Pendiente» / «Por hacer»: lo que pone va a la lista (antes de salir)
    tdCol = H.findIndex((h, j) => free(j) && /^(pendiente|porhacer|tareas?|todo|quefalta|falta|recordar|noolvidar)/.test(norm(h)));
    if (tdCol >= 0) extras = extras.filter(([j]) => j !== tdCol);
    // Columna «Alojamiento» u «Hotel»: cada vez que cambia, una parada de alojamiento ese día (así la app sabe dónde dormís)
    hoCol = map.title == null && !slots.length ? -1 : H.findIndex((h, j) => free(j) && /^(alojamiento|hotel|dondedormi|dormimos|dormir|pernocta|accommodation|lodging)/.test(norm(h)));
    if (hoCol >= 0) extras = extras.filter(([j]) => j !== hoCol);
    hk = H.map(norm).join('|'); }
  else { map = guessCols(rows, ctx); if (!map) return 'none';
    extras = (rows[0] || []).map((_, j) => [j, '']).filter(([j]) => !Object.values(map).includes(j) && rows.some(r => typeof r[j] === 'string' && /[a-z]/i.test(r[j]) && !TIMEISH(r[j]))); }
  let seen = false;
  rows.forEach((r, i) => {
    if (i === hi) return; const cs = filled(r); if (!cs.length) { lm = null; return; }
    if (hk && r.map(norm).join('|') === hk) return; // cabecera repetida en cada bloque
    if (TOTAL(r)) return;
    if (map.amount != null && i > hi) { const cell = ws[XLSX.utils.encode_cell({ r: (ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).s.r : 0) + i, c: (ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).s.c : 0) + map.amount })]; if (cell?.f && /sum|suma|subtotal|:/i.test(cell.f)) return; }
    const [v0, j0] = cs[0];
    // Listas metidas en el itinerario: «Antes de salir:», «Qué llevar», «Durante el viaje»… y lo que va debajo,
    // hasta una fila vacía, un día o una hora. «Pendiente: comprar entradas» suelto también va a la lista.
    if (cs.length <= 2 && listHead(v0) && (cs.length === 1 || listHead(cs[1][0]))) { if (cs.length === 2) { readList([r, ...rows.slice(i + 1, rows.findIndex((x, k) => k > i && !filled(x).length) >>> 0)], out, ''); lm = 'skip'; } else lm = listHead(v0); return; }
    if (lm) { if (lm === 'skip') return; if (!dayLabel(v0, { ...ctx }) && !TIMEISH(v0) && !/^\s*\d{1,2}[:.h]\d{2}/.test(String(v0))) { const x = todoOf(cs.map(c => c[0]), lm, out.meta.people); if (x) out.todos.push(x); return; } lm = null; }
    if (cs.length === 1 && typeof v0 === 'string') { const m = /^\s*(?:pendiente|por hacer|to ?do|tarea|recordar|recordatorio|no olvidar|no olvidarse de|ojo)\s*[:\-–]\s*(.{3,})$/i.exec(v0); if (m) { const x = todoOf([m[1]], 'antes', out.meta.people); if (x) out.todos.push(x); return; } }
    // Título de día: «Día 2 – Oporto», «Lunes 15/12», en una fila casi vacía
    if (cs.length <= 2 && (i < hi || j0 !== map.date || cs.length === 1) && !(i > hi && j0 === map.title && map.date != null) && !TIMEISH(v0) && !/^\s*\d{1,2}[:.h]\d{2}/.test(String(v0))) {
      const L = dayLabel(v0, ctx); if (L) { startSec(L, cs[1] ? cs[1][0] : ''); seen = true; return; } }
    // Encima de la cabecera, o antes del primer día en una hoja sin cabecera: el nombre del viaje
    if (i < hi || hi < 0 && !seen) {
      const nx = rows.slice(i + 1).find(x => filled(x).length), nl = nx && (dayLabel(filled(nx)[0][0], { ...ctx }) || listHead(filled(nx)[0][0]));
      if (cs.length === 1 && typeof v0 === 'string' && v0.trim().length <= 80 && (i < hi || nl) && !dayLabel(v0, { ...ctx }) && !listHead(v0) && !/^(itinerario|plan|planning|programa|agenda|calendario|horario|viaje|resumen)$/.test(norm(v0))) { if (!out.meta.name) out.meta.name = v0.trim(); return; }
      if (i < hi) return; }
    seen = true;
    const o = {}; for (const f in map) o[f] = r[map[f]];
    const d = parseDate(o.date, ctx); if (d) { cur = d; ctx.last = d; }
    // En ese Excel, un hueco sin rellenar (solo fecha, momento y ciudad) no es una parada
    let hueco = false; if (moCol >= 0) { const v = k => cellTxt(o[k]), mo = cellTxt(r[moCol]), mk = low(mo); hueco = v('time') === '';
      if (!v('title')) { if (v('address')) o.title = v('address'); else { if (v('time') || v('notes') || v('ref')) { out.rows++; out.lost.push('«' + cs.map(c => c[1] === map.time && parseTime(c[0]) || (c[1] === map.date ? shortD(cur || today()) : cellTxt(c[0]))).join(' · ').slice(0, 90) + '», le falta la actividad (fila ' + (r0 + i + 1) + ')'); } return; } }
      if (hueco) o.time = TIMEISH(mo) ? mo : '';
      if (!v('type')) o.type = /^(comida|cena|desayuno|almuerzo)/.test(mk) ? 'comida' : /^(alojamiento|hotel)/.test(mk) ? 'hotel' : /^(ida|vuelta|traslado)/.test(mk) && guessType(v('title')) === 'visita' ? 'otro' : '';
      if (hueco && /^(ida|traslado)/.test(mk)) sinH.push([cur, v('title')]); }
    const n0 = out.stops.length, t0 = out.todos.length, tag = 'fila ' + (r0 + i + 1) + (out.sheets.filter(x => x.on).length > 1 ? ' de «' + s.n + '»' : ''), txt = cs.map(c => cellTxt(c[0])).join(' · ').slice(0, 90); out.rows++;
    if (!d && String(o.date ?? '').trim() && /\d/.test(String(o.date))) out.odd.push('No entiendo la fecha «' + cellTxt(o.date) + '» (' + tag + ')');
    if (typeof o.time === 'number' && o.time > 1 && o.time < 24 && o.time % 1 === .5) out.odd.push('La hora «' + String(o.time).replace('.', ',') + '» la leo como las ' + parseTime(o.time) + ' (' + tag + ')');
    if (o.time !== '' && o.time != null && /\d/.test(String(o.time)) && !parseTime(o.time)) out.odd.push('No entiendo la hora «' + cellTxt(o.time) + '» (' + tag + ')');
    const ex = extras.map(([j, h]) => r[j] === '' || r[j] == null ? '' : (h ? h + ': ' : '') + cellTxt(r[j])).concat(hoCol >= 0 && /^(por|pendiente|sin) ?/.test(low(r[hoCol])) ? cellTxt(rows[hi][hoCol]) + ': ' + cellTxt(r[hoCol]) : '').filter(Boolean).join('\n');
    const dv = dayCol >= 0 ? cellTxt(r[dayCol]) : '', dp = placeOf(dv);
    const ho = hoCol >= 0 ? cellTxt(r[hoCol]).split(/\r?\n/)[0].trim() : ''; const hx = hoCol >= 0 ? cellTxt(r[hoCol]) : '', noH = /^(no|ninguno|casa|en casa|avion|vuelo|tren|bus|barco|ferry|en ruta|pendiente|vuelta|fin)\b|^(sin|por) /.test(low(ho)); if (ho && cur && ho.length > 2 && !noH) hot.push({ d: cur, t: ho, n: hx.split(/\r?\n/).slice(1).join('\n').trim(), c: String(o.city || '') || dp || sec?.city || '' });
    const base = { ...o, dt: o.date, date: cur, city: (o.city !== '' && o.city != null ? o.city : '') || dp || (dayCity.d === cur ? dayCity.c : '') || sec?.city || '' };
    const one = (v, extra) => { cellStops(v, slots.length > 0 || hueco || o.time == null || o.time === '').forEach((c, k) => push({ ...base, ...extra, title: c.title, notes: [c.notes, ...(k ? [] : [o.notes, dv && !dp ? dv : '', ex])].map(x => String(x ?? '').trim()).filter(Boolean).join('\n') })); };
    if (slots.length) { if (map.title != null) one(o.title); for (const [j, tm] of slots) if (r[j] !== '' && r[j] != null) one(r[j], { time: tm }); }
    else one(o.title);
    // Fila sin actividad pero con sitio: el sitio es la parada si trae hora o si ese día no tiene ninguna otra
    if (out.stops.length === n0) { const p = cellTxt(o.address) || cellTxt(o.city); if (p && cellTxt(o.time)) push({ ...base, title: p }); else if (p && cur) { solo.push({ ...base, title: p }); if (cellTxt(o.city)) dayCity = { d: cur, c: cellTxt(o.city) }; } else if (cs.some(([c, j]) => j !== map.date && j !== hoCol && typeof c === 'string' && /[a-zà-ÿ]{3}/i.test(c))) out.lost.push('«' + txt + '» (' + tag + ')'); }
    if (tdCol >= 0) { const v = cellTxt(r[tdCol]); if (v.length > 3 && !/^(si|no|ok|hecho|nada|ninguno|-)$/.test(norm(v))) { const ti = String(o.title ?? '').split(/\r?\n/)[0].trim(), x = todoOf([low(v).includes(low(ti)) || !ti ? v : v + ' · ' + ti], 'antes', out.meta.people); if (x) out.todos.push(x); } } });
  endSec();
  for (const [d, t] of sinH) if (out.stops.some(y => y.date === d && y.time)) out.odd.push('«' + t + '» no tiene hora: saldrá al final del ' + shortD(d));
  for (const x of solo) if (!out.stops.some(y => y.date === x.date)) push(x);
  let ph = ''; for (const x of hot) { if (norm(x.t) === ph) continue; ph = norm(x.t); if (!out.stops.some(y => y.date === x.d && norm(y.title).includes(ph))) push({ title: x.t, date: x.d, city: x.c, type: 'hotel', notes: x.n }); }
  return 'ok'; }
// Cuadrícula: una columna por día (fila de cabecera con los días) y, a la izquierda, la hora o la franja de cada fila.
function readGrid(rows, ws, gi, ctx, push, out) {
  // Celdas combinadas a lo ancho («Hotel Shinjuku» en tres días): valen para cada día
  for (const m of ws['!merges'] || []) { const r0 = (ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).s : { r: 0, c: 0 }); if (m.s.r !== m.e.r) continue;
    const row = rows[m.s.r - r0.r]; if (!row) continue; for (let c = m.s.c + 1; c <= m.e.c; c++) row[c - r0.c] = row[m.s.c - r0.c]; }
  for (let i = 0; i < gi; i++) { const cs = filled(rows[i]); if (cs.length === 1 && typeof cs[0][0] === 'string' && !out.meta.name && cs[0][0].trim().length <= 80) out.meta.name = cs[0][0].trim(); }
  let cols = dayRow(rows[gi], ctx); const city = {};
  // Una tabla por día, una al lado de otra: debajo de cada día, sus columnas «Hora | Actividad»
  const sub = rows[gi + 1] && cols.map((g, k) => { const m = mapHeaders(rows[gi + 1].slice(g.j, cols[k + 1]?.j)); return m.time != null && m.title != null ? { ...g, m } : null; });
  if (sub && sub.every(Boolean)) { for (const r of rows.slice(gi + 2)) if (filled(r).length && !TOTAL(r)) { out.rows++; for (const g of sub) { const o = {}; for (const f in g.m) o[f] = r[g.j + g.m[f]]; if (o.title !== '' && o.title != null) push({ ...o, title: cellTxt(o.title), date: g.d }); } } return; }
  for (let i = gi + 1; i < rows.length; i++) { const r = rows[i], cs = filled(r); if (!cs.length || TOTAL(r)) continue;
    const dr = dayRow(r, { ...ctx, last: '' });
    if (dr) { if (dr.every(g => g.k === 'abs') && dr.length === cols.length && dr.every((g, k) => g.j === cols[k].j) && cols[0].k !== 'abs') cols = dr; else cols = dayRow(r, ctx); continue; }
    const c0 = Math.min(...cols.map(g => g.j)), lab = cs.find(([, j]) => j < c0 && !cols.some(g => g.j === j)), lv = lab ? lab[0] : '';
    const tm = lv !== '' && TIMEISH(lv) ? parseTime(lv) : '', isCity = /^(ciudad|destino|lugar|donde|zona|base|city)/.test(norm(lv));
    for (const g of cols) { const v = r[g.j]; if (v === '' || v == null) continue;
      if (isCity) { city[g.d] = cellTxt(v); continue; }
      for (const c of cellStops(v, !/\d/.test(String(lv)))) push({ title: c.title, notes: c.notes, date: g.d, time: tm, type: tm || lv === '' ? '' : cellTxt(lv) }); } }
  for (const s of out.stops) if (!s.city && city[s.date]) s.city = city[s.date]; }
// Títulos de lista: «Antes de salir», «Qué llevar», «Pendiente:», «Durante el viaje», «Después de salir»… → 'antes' | 'durante'
function listHead(v) {
  if (typeof v !== 'string') return null; const w = low(v).replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim(); if (!w || w.length > 45) return null;
  if (/^(durante( el viaje)?|en (el )?destino|en el viaje|alli|una vez alli|despues de (salir|llegar)|al llegar|en ruta|on the trip|during( the trip)?)$/.test(w)) return 'durante';
  if (/^(antes( de (salir|irnos|partir|viajar|ir|marchar)| del viaje)?|preparativos|preparacion|preparar el viaje|pendientes?|por hacer|cosas (que|por) hacer|tareas?( pendientes)?|to ?do|to do list|checklist|check list|lista( de (cosas|tareas|equipaje|la maleta|lo que llevar))?|equipaje|maleta|que (hay que )?llevar|cosas (que|para) llevar|para llevar|documentacion|documentos|reservas pendientes|recordatorios?|no olvidar|packing( list)?|before( the trip| leaving)?)$/.test(w)) return 'antes';
  return null; }
// Una tarea a partir de las celdas de una fila: el texto, quién (si es uno de los viajeros) y si está hecha («sí», «x», «☑»).
function todoOf(vals, ph, people = []) {
  let text = '', who = '', done = false; const more = [];
  for (const v of vals) { const s = cellTxt(v); if (!s) continue; const w = low(s).trim();
    if (/^(si|s|x|ok|hecho|hecha|listo|done|yes|true|[✓✔☑✅])$/.test(w)) { done = true; continue; }
    if (/^(no|pendiente|false|-)$/.test(w)) continue;
    if (!text) { text = s; continue; }
    if (!who && people.some(p => low(p).trim() === w)) { who = s; continue; }
    if (s.length <= 40) more.push(s); }
  // viñetas, números y casillas: «- », «• », «1. », «☐ », «[x] »
  const m = /^\s*(?:\[\s?[xX✓✔]?\s?\]|[-–•*·▪►✓✔☐☑✅]|\d{1,2}[.)])\s*/.exec(text); if (m) { if (/[xX✓✔☑✅]/.test(m[0])) done = true; text = text.slice(m[0].length); }
  text = text.trim(); text = text.charAt(0).toUpperCase() + text.slice(1); text = (text + (more.length ? ' (' + more.join(', ') + ')' : '')).slice(0, 120);
  return text ? { id: 't' + uid(), text, ph, who: who.slice(0, 40), done, by: '', at: Date.now() + Math.random() } : null; }
const phVal = (v, def) => { const w = low(cellTxt(v)); return listHead(cellTxt(v)) || (/durante|destino|alli|despues|during/.test(w) ? 'durante' : /antes|before|previo/.test(w) ? 'antes' : def); };
// Hoja «Lista» (o Equipaje, Preparativos, Antes de salir…): una tarea por fila. Columnas reconocidas (opcionales): Cuándo, Tarea, Para, Hecho.
// También vale sin cabecera, con subtítulos «Antes de salir» / «Durante el viaje», o con una columna por fase.
function readList(rows, out, name = '') {
  let ph = phVal(name, 'antes'); const people = out.meta.people || [], H = (rows[0] || []).map(norm), col = re => H.findIndex(h => re.test(h));
  const phc = (rows[0] || []).map((h, j) => [j, listHead(h)]).filter(x => x[1]);
  if (phc.length >= 2 && new Set(phc.map(x => x[1])).size === 2) {
    rows.slice(1).forEach(r => phc.forEach(([j, p]) => { const x = todoOf([r[j]], p, people); if (x) out.todos.push(x); })); return; }
  const tx = col(/^(tarea|cosa|que|item|pendiente|descripcion|nombre|lista|articulo|objeto|todo|porhacer)/), wh = col(/^(cuando|momento|fase)/), who = col(/^(para|quien|responsable|encargado)/), dn = col(/^(hecho|hecha|listo|ok|done|completado|estado)/);
  const head = tx >= 0 || wh >= 0 || who >= 0 || dn >= 0;
  rows.slice(head ? 1 : 0).forEach(r => {
    const cs = filled(r); if (!cs.length) return;
    if (cs.length <= 2 && listHead(cs[0][0]) && (cs.length === 1 || listHead(cs[1][0]))) { ph = listHead(cs[0][0]); return; } // subtítulo de fase
    const p = wh >= 0 && r[wh] !== '' ? phVal(r[wh], ph) : ph;
    const x = head ? todoOf([tx >= 0 ? r[tx] : cs.find(([v, j]) => j !== wh && j !== who && j !== dn)?.[0], ...(dn >= 0 ? [r[dn]] : [])], p, people) : todoOf(cs.map(c => c[0]), p, people);
    if (!x) return; if (who >= 0 && r[who] !== '') x.who = cellTxt(r[who]).slice(0, 40); out.todos.push(x); }); }

/* ---------- sample ---------- */
function sampleData() {
  const s = addD(today(), -2);
  const P = (d, time, title, city, type, lat, lon, notes = '', ref = '') => ({ id: 's' + uid(), date: addD(s, d), time, title, city, address: '', type, lat, lon, notes, ref, done: false });
  const stops = [
    P(0, '08:40', 'Vuelo Madrid → Lisboa', 'Lisboa', 'vuelo', 38.7742, -9.1342, 'Terminal 4 de Barajas, llegar 2 h antes', 'IB3104'),
    P(0, '11:00', 'Check-in Hotel Alfama', 'Lisboa', 'hotel', 38.7115, -9.1300, 'Dejar maletas si la habitación no está lista'),
    P(0, '13:30', 'Comida en Time Out Market', 'Lisboa', 'comida', 38.7069, -9.1459),
    P(0, '16:00', 'Castelo de São Jorge', 'Lisboa', 'visita', 38.7139, -9.1335, 'Atardecer desde las murallas'),
    P(0, '20:30', 'Cena con fado en Alfama', 'Lisboa', 'comida', 38.7110, -9.1290, 'Reserva a nombre de Ana'),
    P(1, '09:30', 'Torre de Belém', 'Lisboa', 'visita', 38.6916, -9.2160, 'Tranvía 15E desde Praça da Figueira'),
    P(1, '11:00', 'Mosteiro dos Jerónimos', 'Lisboa', 'visita', 38.6979, -9.2068),
    P(1, '12:30', 'Pastéis de Belém', 'Lisboa', 'comida', 38.6975, -9.2032),
    P(1, '18:00', 'Miradouro da Senhora do Monte', 'Lisboa', 'visita', 38.7193, -9.1328),
    P(2, '09:00', 'Tren Rossio → Sintra', 'Sintra', 'tren', 38.7985, -9.3860, 'Salen cada 20 min'),
    P(2, '10:30', 'Palácio da Pena', 'Sintra', 'visita', 38.7876, -9.3906, 'Entrada con hora a las 10:30', 'PENA-7731'),
    P(2, '11:15', 'Quinta da Regaleira', 'Sintra', 'visita', 38.7963, -9.3961),
    P(2, '16:30', 'Cabo da Roca', 'Sintra', 'visita', 38.7804, -9.4989, 'Bus 403 desde Sintra'),
    P(2, '19:30', 'Tren de vuelta a Lisboa', 'Lisboa', 'tren', 38.7142, -9.1410),
    P(3, '09:00', 'Recogida del coche de alquiler', 'Lisboa', 'coche', 38.7135, -9.1225, 'Llevar carné y tarjeta', 'RC-55102'),
    P(3, '10:45', 'Óbidos', 'Óbidos', 'visita', 39.3606, -9.1571),
    P(3, '14:00', 'Comida en Nazaré', 'Nazaré', 'comida', 39.6012, -9.0709),
    P(3, '18:30', 'Check-in hotel en Coimbra', 'Coimbra', 'hotel', 40.2090, -8.4290),
    P(4, '10:00', 'Universidade de Coimbra', 'Coimbra', 'visita', 40.2075, -8.4260, 'Biblioteca Joanina con hora'),
    P(4, '15:00', 'Devolución del coche en Oporto', 'Oporto', 'coche', 41.1488, -8.5856),
    P(4, '16:00', 'Check-in Hotel Ribeira', 'Oporto', 'hotel', 41.1408, -8.6130),
    P(4, '18:00', 'Paseo por la Ribeira', 'Oporto', 'visita', 41.1405, -8.6118),
    P(5, '10:00', 'Livraria Lello', 'Oporto', 'visita', 41.1469, -8.6149, 'Comprar la entrada online'),
    P(5, '12:00', 'Torre dos Clérigos', 'Oporto', 'visita', 41.1457, -8.6146),
    P(5, '16:00', 'Bodegas de Vila Nova de Gaia', 'Vila Nova de Gaia', 'visita', 41.1373, -8.6133),
    P(5, '20:30', 'Cena: francesinha', 'Oporto', 'comida', 41.1460, -8.6070),
    P(6, '11:00', 'Mercado do Bolhão', 'Oporto', 'comida', 41.1497, -8.6058),
    P(6, '17:45', 'Vuelo Oporto → Madrid', 'Oporto', 'vuelo', 41.2421, -8.6781, '', 'TP1022')];
  stops.forEach(x => { if (x.date < today() || x.date === today() && x.time < '10:00') x.done = true; });
  const td = [['Pasaportes o DNI', 'antes', 1], ['Descargar las tarjetas de embarque', 'antes', 1, 'Ana'], ['Seguro de viaje', 'antes', 1, 'Luis'], ['Cargadores y batería externa', 'antes', 1],
    ['Comprar la tarjeta de metro Viva Viagem', 'durante', 1, 'Luis'], ['Reservar mesa para la francesinha', 'durante', 0, 'Ana'], ['Entradas de la Livraria Lello', 'durante', 0], ['Llenar el depósito antes de devolver el coche', 'durante', 0, 'Luis']];
  const todos = td.map(([text, ph, done, who = ''], i) => ({ id: 't' + uid(), text, ph, who, done: !!done, by: 'Ana', at: Date.now() + i, ...(done ? { dby: who || 'Ana', dat: Date.now() + i } : {}) }));
  return { meta: { name: 'Portugal en 7 días', people: ['Ana', 'Luis'], sample: true, created: Date.now() }, stops, todos }; }

/* ---------- state ---------- */
const stores = { local: null, cloud: null };
let cloudErr = '';
const LSK = 'cdv.trips', LSME = 'cdv.me';
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let LIST = lsGet(LSK, []);
let ME = lsGet(LSME, '');
let T = null, unwatch = null;
const ui = { view: 'itinerario', day: null, sel: null, pick: null, big: false, imp: null, upDay: 'auto', leg: null };
// cur, budget y rates eran de los gastos: ya no se usan, pero se conservan al guardar para no borrar datos de viajes antiguos.
// bytes: lo que ocupa el viaje en la nube (aproximado; ver «espacio en la nube»).
// info: «Datos importantes» (pestaña Info); closed: fecha en que se cerró el viaje; recOff: recomendaciones que alguien quitó de la Lista.
const META = ['name', 'cur', 'budget', 'people', 'rates', 'created', 'sample', 'bytes', 'info', 'closed', 'recOff'];
const metaOf = t => { const m = {}; for (const k of META) m[k] = t[k] ?? null; return m; };
const ST = () => stores[T.where];
const P = (k, id) => 'trips/' + T.id + '/' + k + '/' + id;
const saveList = () => lsSet(LSK, LIST);
function listUp(id, o) { const i = LIST.findIndex(x => x.id === id); if (i >= 0) LIST[i] = { ...LIST[i], ...o }; else LIST.push({ id, ...o }); saveList(); }

function wErr(e) { console.warn(e); toast('No se pudo guardar el cambio' + (e?.code === 'permission-denied' ? ': sin permiso en la base de datos' : '')); }
// La lista vive en «todos», que necesita las reglas de Firebase de esta versión: si aún no se han publicado, se avisa de eso.
function tErr(e) { if (e?.code !== 'permission-denied') return wErr(e); console.warn(e); if (T) T.todoErr = e.code; toast('La lista aún no funciona en la nube: falta publicar las reglas nuevas en Firebase'); schedRender(); }
const errOf = k => k === 'todos' ? tErr : k === 'diary' ? dErr : wErr;
// Al guardar un formulario: lo que no has tocado (igual que al abrirlo) se queda como esté ahora, por si otro lo cambió mientras.
const same = (a, b) => JSON.stringify(a ?? '') === JSON.stringify(b ?? '');
function merge3(base, mine, now) {
  if (!now) return mine; const o = {};
  for (const k of new Set([...Object.keys(now), ...Object.keys(mine)])) { const v = same(mine[k], base[k]) ? now[k] : mine[k]; if (v !== undefined) o[k] = v; }
  const id = a => (a || []).map(d => d.id), b = id(base.docs), m = id(mine.docs), n = id(now.docs); // documentos: los de los dos
  const docs = [...(now.docs || []).filter(d => m.includes(d.id) || !b.includes(d.id)), ...(mine.docs || []).filter(d => !b.includes(d.id) && !n.includes(d.id))];
  if (docs.length) o.docs = docs; else delete o.docs; return o; }
function put(k, item) { const a = T[k], i = a.findIndex(x => x.id === item.id); if (i >= 0) a[i] = item; else a.push(item); ST().set(P(k, item.id), item).catch(errOf(k)); schedRender(); }
function drop(k, id) { T[k] = T[k].filter(x => x.id !== id); ST().del(P(k, id)).catch(errOf(k)); schedRender(); }
// En la nube solo se mandan los campos que han cambiado respecto a lo último recibido (T.srv): así, si otro móvil acaba de
// cambiar otra cosa de la ficha (viajeros, datos importantes…), no se pisa.
function saveMeta() { const m = metaOf(T), o = T.where === 'cloud' && T.srv, d = o ? Object.fromEntries(Object.entries(m).filter(([k, v]) => JSON.stringify(v) !== o[k])) : m;
  if (Object.keys(d).length) ST().set('trips/' + T.id, d).catch(wErr); listUp(T.id, { name: T.name }); schedRender(); }

// Lo que llega de la base de datos se comprueba antes de pintarlo: ids y fechas con el formato que genera la app
// (cualquiera con el enlace puede escribir en el viaje, así que no se confía en ellos dentro del HTML).
const okItem = x => x && typeof x.id === 'string' && /^[\w-]{1,80}$/.test(x.id);
const okDate = x => (x.date && !/^\d{4}-\d{2}-\d{2}$/.test(x.date) ? { ...x, date: '' } : x);
const clean = a => a.filter(okItem).map(okDate);
function openTrip(id, where) {
  unwatch?.(); unwatch = null;
  if (!stores[where]) { T = null; showMissing(where === 'cloud' ? 'nocloud' : 'missing'); return; }
  T = { id, where, name: (LIST.find(x => x.id === id)?.name) || 'Viaje', people: [], stops: [], todos: [], photos: [], diary: [], got: {}, fresh: {}, ready: false };
  ui.sel = null; ui.day = null; ui.dayPicked = false; ui.pendDay = 0;
  listUp(id, { where, last: Date.now() });
  const t = T;
  unwatch = stores[where].watchTrip(id, {
    meta(m, fromCache) {
      if (T !== t) return;
      if (!m) { if (!fromCache) { t.got.meta = 'missing'; schedRender(); } return; }
      for (const k of META) if (m[k] != null) t[k] = m[k];
      t.people = Array.isArray(t.people) ? t.people : [];
      t.recOff = Array.isArray(t.recOff) ? t.recOff.filter(k => typeof k === 'string') : [];
      t.got.meta = 1; if (typeof t.closed !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t.closed)) t.closed = null;
      t.srv = Object.fromEntries(Object.entries(metaOf(t)).map(([k, v]) => [k, JSON.stringify(v)]));
      listUp(id, { name: t.name, closed: t.closed || '' }); schedRender(); },
    stops(a, fc) { if (T === t) { t.stops = clean(a); t.got.stops = 1; t.fresh.stops = !fc; schedRender(); prefetchDocs(); } },
    todos(a) { if (T === t) { t.todos = clean(a); t.got.todos = 1; t.todoErr = ''; schedRender(); } },
    photos(a, fc) { if (T === t) { t.photos = clean(a); t.got.photos = 1; t.fresh.photos = !fc; schedRender(); } },
    diary(a) { if (T === t) { t.diary = clean(a); t.got.diary = 1; t.diaryErr = ''; schedRender(); } },
    status(s) { if (T === t) { t.sync = s; renderSync(); } },
    error(e, k) { if (T !== t) return; console.warn(e); if (k === 'todos') { t.todoErr = e?.code || 'error'; t.got.todos = 1; } else if (k === 'diary') { t.diaryErr = e?.code || 'error'; t.got.diary = 1; } else t.err = e?.code || 'error'; schedRender(); },
  });
  setHash();
}
async function createTrip(data, where) {
  const id = uid(22);
  where = where || (stores.cloud ? 'cloud' : 'local');
  const st = stores[where], meta = { ...{ name: 'Mi viaje', people: [], sample: false }, ...data.meta, created: Date.now() };
  const list = [['trips/' + id, metaOf(meta)], ...(data.stops || []).map(s => ['trips/' + id + '/stops/' + s.id, s]), ...(data.todos || []).map(x => ['trips/' + id + '/todos/' + x.id, x]), ...(data.photos || []).map(p => ['trips/' + id + '/photos/' + p.id, p]), ...(data.diary || []).map(x => ['trips/' + id + '/diary/' + x.id, x]), ...(data.full || []).map(([pid, d]) => ['trips/' + id + '/full/' + pid, d])];
  const res = await st.setMany(list); data.sent?.(res?.done);
  listUp(id, { where, name: meta.name, last: Date.now() });
  openTrip(id, where);
  return id;
}

/* ---------- derived ---------- */
const sortStops = a => a.slice().sort((x, y) => (x.date || '9').localeCompare(y.date || '9') || (tmin(x.time) ?? 9999) - (tmin(y.time) ?? 9999));
function range(t) { const ds = t.stops.map(x => x.date).filter(Boolean); ds.sort(); return ds.length ? [ds[0], ds[ds.length - 1]] : null; }
function tripDays(t) { const r = range(t), out = []; if (r) for (let d = r[0]; d <= r[1] && out.length < 90; d = addD(d, 1)) out.push(d); return out; }
const dayN = (t, d) => { const r = range(t); return r ? diffD(r[0], d) + 1 : 1; };
const dayC = (t, d) => !d ? '#7a809b' : DAYC[(dayN(t, d) - 1 + DAYC.length * 50) % DAYC.length];
const inTrip = (t, d) => { const r = range(t); return !!(r && d && d >= r[0] && d <= r[1]); };
// La parada que toca ahora. Una que ya ha empezado sigue siendo la actual («Ahora») hasta que termina: a su hora de fin o, si no la
// tiene, a la hora y media o al empezar la siguiente. Un cuarto de hora antes de tener que salir hacia la siguiente, pasa a esa.
const begun = s => !!s && s.date === today() && tmin(s.time) != null && nowMin() >= tmin(s.time);
function nextStop(t) {
  const td = today(), nm = nowMin(), st = sortStops(t.stops).filter(s => !s.done && s.date), hoy = st.filter(s => s.date === td);
  for (const [i, s] of hoy.entries()) { const a = tmin(s.time); if (a == null || nm < a) return s;
    const n = hoy.slice(i + 1).find(x => tmin(x.time) > a), e = endOf(s) ? tmin(s.end) + (tmin(s.end) < a ? 1440 : 0) : Math.min(a + 90, n ? tmin(n.time) : 1440);
    if (nm >= e) continue;
    const go = n && leaveTo(t, n, true)?.go; if (go != null && nm >= go - 15) continue;
    return s; }
  return st.find(s => s.date > td) || null; }
// Viajeros del viaje (Ajustes) más quien usa este móvil: para repartir las tareas de la lista.
const people = t => { const p = [...t.people]; if (ME && !p.includes(ME)) p.push(ME); return p; };
const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
const dayStops = (t, d) => sortStops(t.stops).filter(s => d === 'none' ? !s.date : s.date === d);
const sortPhotos = a => a.slice().sort((x, y) => (x.date || '9').localeCompare(y.date || '9') || (x.time || '').localeCompare(y.time || '') || (x.at || 0) - (y.at || 0));
const dayPhotos = (t, d) => sortPhotos(t.photos.filter(p => (p.date || '') === (d === 'none' ? '' : d)));
const imgSrc = s => typeof s === 'string' && s.startsWith('data:image/') ? s : '';
const cities = st => { const c = []; for (const s of st) if (s.city && c[c.length - 1] !== s.city) c.push(s.city); return c; };

/* ---------- header & sync ---------- */
function renderHead() {
  const t = T; $('#tName').textContent = t.name;
  const r = range(t), cs = [...new Set(sortStops(t.stops).map(s => s.city).filter(Boolean))];
  let sub = r ? shortD(r[0]) + (r[1] !== r[0] ? ' – ' + shortD(r[1]) : '') + ' · ' + (diffD(r[0], r[1]) + 1) + ' días' : 'Sin fechas todavía';
  if (cs.length) sub += ' · ' + (cs.length > 3 ? cs[0] + ' → … → ' + cs[cs.length - 1] : cs.join(' → '));
  $('#tSub').textContent = sub;
  let pr = '';
  if (r) { const td = today();
    if (td < r[0]) { const n = diffD(td, r[0]); pr = '<b>' + n + '</b><small>' + (n === 1 ? 'día para salir' : 'días para salir') + '</small>'; }
    else if (td <= r[1]) pr = '<b>Día ' + (diffD(r[0], td) + 1) + '</b><small>de ' + (diffD(r[0], r[1]) + 1) + '</small>';
    else pr = '<b>Fin</b><small>viaje terminado</small>'; }
  $('#tProg').innerHTML = pr; renderSync(); }
// Con cobertura mala el móvil cree que tiene conexión: si en 20 s la nube no contesta ni avanza nada, se dice (T.lost).
const nPh = n => n + (n === 1 ? ' foto' : ' fotos'), noNet = () => T?.where === 'cloud' && (!navigator.onLine || !!T.lost);
let syTm = 0;
function renderSync() {
  const el = $('#sync'); if (!T) { el.hidden = true; return; }
  el.hidden = false; const t = T, s = t.sync || { cache: true }, n = s.fotos || 0, was = noNet(); clearTimeout(syTm);
  let cls = '', txt = 'Sincronizado';
  if (t.where === 'local') { cls = 'p'; txt = t.sample ? 'Ejemplo, solo en este móvil' : 'Solo en este móvil'; }
  else {
    if (!s.pending && !s.cache) { t.syT = 0; t.lost = false; }
    else { if (!t.syT || n < t.syN) { t.syT = Date.now(); t.lost = false; } else if (Date.now() - t.syT >= 20000) t.lost = true;
      t.syN = n; if (!t.lost) syTm = setTimeout(renderSync, Math.max(500, t.syT + 20100 - Date.now())); }
    if (noNet()) { cls = 'o'; txt = n ? nPh(n) + ' esperando conexión' : !navigator.onLine ? 'Sin conexión · se guardará al volver' : s.pending ? 'Sin cobertura · se guardará al volver' : 'Sin cobertura · puede faltar lo último'; }
    else if (s.pending) { cls = 'p'; txt = n ? 'Subiendo ' + nPh(n) + '…' : 'Guardando…'; }
    else if (s.cache) { cls = 'p'; txt = 'Conectando…'; }
    if (noNet() !== was && ui.view === 'album') schedRender(); }
  el.className = 'sync ' + cls; el.lastElementChild.textContent = txt;
  for (const x of document.querySelectorAll('.sy2')) { x.className = 'sync sy2 ' + cls; x.lastElementChild.textContent = txt; } }
for (const ev of ['online', 'offline']) addEventListener(ev, () => { if (T) T.syT = 0; renderSync(); if (ui.view === 'album') schedRender(); });

/* ---------- map ---------- */
let map = null, mk = null, arw = null, segs = [], tiles = null, markers = {};
const dark = () => document.documentElement.dataset.theme === 'dark' || !document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches;
// Mapa base: OpenStreetMap estándar (gratis y sin clave). En modo oscuro se oscurece con un filtro.
function setTiles() {
  if (!map) return;
  if (!tiles) tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  map.getPanes().tilePane.classList.toggle('dk', dark()); }
function initMap() {
  if (!window.L) return;
  map = L.map('map', { zoomControl: true, worldCopyJump: true, zoomSnap: .5 }).setView([40, -4], 5);
  map.attributionControl.setPrefix(false);
  setTiles();
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);
  mk = L.layerGroup().addTo(map); arw = L.layerGroup().addTo(map);
  map.on('zoomend', drawDeco);
  map.on('click', e => { if (ui.pick) finishPick(e.latlng); });
  // Si el mapa estaba oculto (se abrió la app en otra pestaña), el encuadre pendiente se hace cuando ya tiene tamaño
  new ResizeObserver(() => { map.invalidateSize(); if (fitLater && map.getSize().x > 0) { const p = fitLater; fitLater = null; fitMap(p === true ? undefined : p); } }).observe($('#map'));
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { setTiles(); schedRender(); });
}
function drawMap(fit) {
  if (!map || !T) return; mk.clearLayers(); markers = {};
  const t = T, nx = nextStop(t), pts = [];
  segs = [];
  // tier: '' normal · 'f' tramo actual · 'p' ya hecho (apagado) · 'x' por hacer (más suave)
  const mark = (s, label, col, small, tier = '') => {
    const xs = tier === 'p' || tier === 'x', tm = !small && s.time && (!xs || s.id === ui.sel) ? '<i>' + esc(s.time) + '</i>' : '';
    const cls = 'mk' + (small ? ' sm' : xs ? ' xs' : '') + (tm ? ' lb' : '') + (s.done ? ' dn' : '') + (tier === 'p' ? ' fd' : tier === 'x' ? ' up' : tier === 'f' ? ' fo' : '') + (nx && s.id === nx.id ? ' nx' : '') + (s.id === ui.sel ? ' sel' : '');
    const sz = small ? 22 : xs ? 20 : 28;
    const m = L.marker([s.lat, s.lon], { icon: L.divIcon({ className: cls, html: '<b style="--c:' + col + '">' + label + '</b>' + tm, iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] }), title: (s.time ? spanT(s) + ' · ' : '') + s.title, zIndexOffset: s.id === ui.sel ? 1000 : tier === 'f' ? 500 : tier === 'p' ? -500 : 0 });
    m.on('click', () => { if (ui.pick || s.virt) return; if (!ui.day || ui.day !== (s.date || 'none')) { ui.day = s.date || 'none'; ui.sel = s.id; render(); drawMap(true); } else select(s.id, true); });
    m.addTo(mk); markers[s.id] = m; pts.push([s.lat, s.lon]); };
  let focusLeg = null;
  if (!ui.day) {
    let prev = null; const td = today(), on = inTrip(t, td);
    for (const d of tripDays(t)) { const st = dayStops(t, d).filter(s => s.lat != null), col = dayC(t, d), past = on && d < td;
      if (!st.length) continue;
      if (prev) L.polyline([[prev.lat, prev.lon], [st[0].lat, st[0].lon]], { color: '#8a90a8', weight: 2, opacity: .7, dashArray: '4 6', interactive: false }).addTo(mk);
      // en el resumen no se piden rutas: se usan las ya guardadas y, si no hay, la línea recta
      if (st.length > 1) { const ll = [[st[0].lat, st[0].lon]]; for (let i = 1; i < st.length; i++) { const g = legOf(st[i - 1], st[i], true)?.g; if (g) ll.push(...g); else ll.push([st[i].lat, st[i].lon]); }
        L.polyline(ll, { color: col, weight: past ? 3 : 4, opacity: past ? .35 : .9, interactive: false }).addTo(mk); }
      if (!past) for (let i = 1; i < st.length; i++) segs.push([st[i - 1], st[i], col, legOf(st[i - 1], st[i], true)?.g]);
      st.forEach(s => mark(s, dayN(t, d), col, true, past ? 'p' : '')); prev = st[st.length - 1]; }
    dayStops(t, 'none').filter(s => s.lat != null).forEach(s => mark(s, '?', dayC(t, ''), true));
  } else {
    const st = dayStops(t, ui.day), col = dayC(t, ui.day === 'none' ? '' : ui.day), loc0 = st.filter(s => s.lat != null), B = dayBase(t, ui.day, loc0), loc = [B.s, ...loc0, B.e].filter(Boolean);
    // Con un tramo «actual», ese se ve fuerte; lo ya hecho, apagado; lo que queda, más suave
    const F = focusIdx(t, loc), tier = (j, leg) => F < 0 ? '' : j === F || (!leg && j === F - 1) ? 'f' : j < F ? 'p' : 'x';
    const lines = [];
    for (let i = 1; i < loc.length; i++) { const a = loc[i - 1], b = loc[i], lg = legOf(a, b), g = lg?.g, fl = !g && b.type === 'vuelo', tp = lg?.mode === 'transporte', ti = tier(i, true);
      // en transporte público, línea de puntos por las calles (recta mientras no llega la ruta o sin conexión)
      const ll = g || [[a.lat, a.lon], [b.lat, b.lon]], dash = fl ? '6 8' : tp ? '1 9' : null;
      if (ti === 'f') { lines.push([ll, { color: '#fff', weight: 11, opacity: .9 }], [ll, { color: col, weight: 6.5, opacity: 1, dashArray: fl ? '8 8' : tp ? '1 11' : null }]); focusLeg = [a.id, b.id]; }
      else lines.unshift([ll, { color: col, weight: ti === 'p' ? 2.5 : ti === 'x' ? 3 : fl ? 2.5 : tp ? 5 : 4.5, opacity: ti === 'p' ? .3 : ti === 'x' ? .55 : .9, dashArray: dash }]);
      if (ti === '' || ti === 'f') segs.push([a, b, col, g]); }
    for (const [ll, o] of lines) L.polyline(ll, { lineCap: 'round', interactive: false, ...o }).addTo(mk);
    let j = B.s ? 1 : 0; st.forEach((s, i) => { if (s.lat != null) mark(s, i + 1, col, false, tier(j++)); });
    // el alojamiento, con su icono (una sola vez si se sale y se vuelve al mismo)
    const hk = '<svg><use href="#i-hotel"/></svg>'; if (B.s) mark(B.s, hk, '#5b6178', false, tier(0)); if (B.e && !(B.s && km(B.s, B.e) < .05)) mark(B.e, hk, '#5b6178', false, tier(loc.length - 1));
  }
  // Tramo hacia la siguiente parada (tras marcar una como hecha): resaltado encima del resto de la ruta
  const lg = ui.leg && ui.leg.map(id => t.stops.find(x => x.id === id));
  if (lg && lg[0]?.lat != null && lg[1]?.lat != null && !(focusLeg && focusLeg[0] === lg[0].id && focusLeg[1] === lg[1].id)) {
    const g = legOf(lg[0], lg[1])?.g, ll = g || lg.map(s => [s.lat, s.lon]), lc = dayC(t, lg[1].date || '');
    L.polyline(ll, { color: '#fff', weight: 11, opacity: .9, interactive: false }).addTo(mk);
    L.polyline(ll, { color: lc, weight: 6, opacity: 1, dashArray: !g && lg[1].type === 'vuelo' ? '8 8' : null, interactive: false }).addTo(mk);
    if (!segs.some(([a, b]) => a.id === lg[0].id && b.id === lg[1].id)) segs.push([lg[0], lg[1], lc, g]);
    // si el origen es de otro día (no tiene marcador en esta vista), un punto para ver de dónde sale el tramo
    if (!markers[lg[0].id]) L.circleMarker(ll[0], { radius: 7, color: '#fff', weight: 3, fillColor: dayC(t, lg[0].date || ''), fillOpacity: 1, interactive: false }).bindTooltip(esc(lg[0].title), { direction: 'top' }).addTo(mk); }
  if (fit) fitMap(pts);
  drawDeco(); drawCard(); }
// Tramo «actual» de un día: el que se resaltó al marcar el tic, el que lleva a la parada seleccionada o, hoy, el que lleva
// a la siguiente parada pendiente. Devuelve la posición de su parada de llegada entre las paradas ubicadas del día (-1 si no hay).
function focusIdx(t, loc) {
  const at = id => loc.findIndex(s => s.id === id);
  for (const id of [ui.leg?.[1], ui.sel, ui.day === today() ? nextStop(t)?.id : null]) { const k = id ? at(id) : -1; if (k >= 0) return k; }
  return -1; }
// Flechas en mitad de cada tramo para ver el sentido del recorrido (solo si el tramo se ve lo bastante largo).
function drawDeco() { drawArrows(); placeLabels(); }
// Coloca la hora a la derecha de cada parada; si choca con otra, a la izquierda; si tampoco cabe, la oculta (sigue en la lista).
function placeLabels() {
  const ms = Object.values(markers).map(m => ({ m, el: m.getElement(), p: map.latLngToLayerPoint(m.getLatLng()) })).filter(x => x.el);
  const boxes = ms.map(x => ({ o: x, x1: x.p.x - 14, x2: x.p.x + 14, y1: x.p.y - 14, y2: x.p.y + 14 }));
  const hit = (b, self) => boxes.some(c => c.o !== self && b.x1 < c.x2 && b.x2 > c.x1 && b.y1 < c.y2 && b.y2 > c.y1);
  for (const x of ms) { const i = x.el.querySelector('i'); x.el.classList.remove('lf', 'nl'); if (!i) continue;
    const w = i.offsetWidth || 52, y1 = x.p.y - 11, y2 = x.p.y + 11;
    const R = { o: x, x1: x.p.x + 14, x2: x.p.x + 6 + w, y1, y2 }, Lb = { o: x, x1: x.p.x - 6 - w, x2: x.p.x - 14, y1, y2 };
    if (!hit(R, x)) boxes.push(R); else if (!hit(Lb, x)) { x.el.classList.add('lf'); boxes.push(Lb); } else x.el.classList.add('nl'); } }
function drawArrows() {
  if (!arw) return; arw.clearLayers();
  for (const [a, b, col, g] of segs) {
    // la flecha va en la mitad del recorrido (por calles si lo hay) y apunta en su sentido
    const ps = (g || [[a.lat, a.lon], [b.lat, b.lon]]).map(x => map.latLngToLayerPoint(x)), ds = []; let tot = 0;
    for (let i = 1; i < ps.length; i++) { ds.push(ps[i - 1].distanceTo(ps[i])); tot += ds[i - 1]; }
    if (tot < 90) continue;
    let hf = tot / 2, i = 0; while (i < ds.length - 1 && hf > ds[i]) { hf -= ds[i]; i++; }
    const p = ps[i], q = ps[i + 1], ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI, mid = map.layerPointToLatLng(p.add(q.subtract(p).multiplyBy(ds[i] ? hf / ds[i] : 0)));
    L.marker(mid, { icon: L.divIcon({ className: 'arw', html: '<svg viewBox="0 0 16 16" width="20" height="20" style="transform:rotate(' + ang.toFixed(1) + 'deg)"><path d="M3 2.5 14 8 3 13.5 6 8z" fill="' + col + '" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>', iconSize: [20, 20], iconAnchor: [10, 10] }), interactive: false, keyboard: false }).addTo(arw); } }
let fitLater = null;
function fitMap(pts) {
  if (!map) return;
  if (!map.getSize().x || !$('#map').clientWidth) { fitLater = pts || true; return; }
  if (!pts) { pts = []; mk.eachLayer(l => l.getLatLng && pts.push(l.getLatLng())); }
  if (!pts.length) return;
  if (pts.length === 1) map.setView(pts[0], 14); else map.fitBounds(pts, { padding: [36, 36], maxZoom: 15 }); }
const gmaps = s => s.lat != null ? 'https://www.google.com/maps/dir/?api=1&destination=' + s.lat + ',' + s.lon : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([s.title, s.address, s.city].filter(Boolean).join(', '));
function drawCard() {
  const c = $('#mCard'), s = T?.stops.find(x => x.id === ui.sel);
  if (!s || ui.pick) { c.hidden = true; return; }
  const li = leaveInfo(T), lv = li && li.nx.id === s.id ? '<span class="lv ' + li.c + '">' + esc(lvText(li, true)) + '</span>' : '';
  c.hidden = false; c.innerHTML = '<div style="min-width:0"><b>' + esc((s.time ? spanT(s) + ' · ' : '') + s.title) + '</b><span class="small">' + esc([s.city, s.date ? shortD(s.date) : '', ...(ui.leg?.[1] === s.id ? [(L => L ? (L.mode === 'transporte' && !L.ok ? '≈ ' : '') + durT(L.s / 60) + ' ' + MODES[L.mode][0] : '')(legOf(T.stops.find(x => x.id === ui.leg[0]), s, true))] : [])].filter(Boolean).join(' · ')) + '</span>' + lv + '</div>' + (s.docs?.length ? '<button class="btn sm" data-doc="' + esc(s.id) + '|0" aria-label="Ver billetes y reservas"><svg><use href="#i-doc"/></svg>' + (s.docs.length > 1 ? s.docs.length : '') + '</button>' : '') + '<a class="btn sm pri" target="_blank" rel="noopener" href="' + esc(gmaps(s)) + '"><svg><use href="#i-nav"/></svg>Cómo llegar</a>'; }
function select(id, fromMap) {
  ui.leg = null; ui.sel = ui.sel === id && !fromMap ? null : id;
  const s = T.stops.find(x => x.id === id);
  document.querySelectorAll('.stop').forEach(el => el.classList.toggle('sel', el.dataset.id === ui.sel));
  drawMap(false);
  if (s && ui.sel && s.lat != null && !fromMap) map?.flyTo([s.lat, s.lon], Math.max(map.getZoom(), 15), { duration: reduced() ? 0 : .6 });
  if (fromMap) scrollToStop(id); }
// Desplaza solo la lista (no la página: scrollIntoView movería también el mapa)
function scrollToStop(id) {
  if (ui.big && innerWidth < 900) { lisVe = id; return; }
  const w = $('#listw'), el = w?.querySelector('.stop[data-id="' + id + '"]'); if (!el) return;
  const top = w.scrollTop + el.getBoundingClientRect().top - w.getBoundingClientRect().top - (w.clientHeight - el.offsetHeight) / 2;
  w.scrollTo({ top: Math.max(0, top), behavior: reduced() ? 'auto' : 'smooth' }); }
// Al marcar una parada como hecha, el mapa se acerca al tramo que va de ella a la siguiente parada pendiente
// (aunque esté en el día siguiente), la resalta en la lista y deja a mano su «Cómo llegar».
function showNextLeg(s, arriba) { // arriba: se ha marcado en el billete de arriba, que ya enseña lo siguiente: la lista no se mueve
  const all = sortStops(T.stops), i = all.findIndex(x => x.id === s.id);
  const nx = all.slice(i + 1).find(x => !x.done);
  if (!nx) { ui.leg = null; toast('¡Última parada completada!'); return; }
  const from = s.lat != null ? s : all.slice(0, i).reverse().find(x => x.lat != null);
  if (ui.day && nx.date && ui.day !== nx.date) ui.day = nx.date;
  ui.sel = nx.id; ui.leg = from ? [from.id, nx.id] : null;
  render(); drawMap(false);
  // después del repintado pendiente, para que no lo interrumpa
  if (!arriba) requestAnimationFrame(() => scrollToStop(nx.id));
  if (!map) return;
  if (nx.lat == null) { toast('Siguiente: «' + nx.title + '» (sin ubicación en el mapa)'); return; }
  const pts = legOf(from, nx)?.g || [from, nx].filter(x => x && x.lat != null).map(x => [x.lat, x.lon]), dur = reduced() ? 0 : .8;
  const pad = { paddingTopLeft: [44, 44], paddingBottomRight: [44, $('#mCard').hidden ? 44 : 96], maxZoom: 16 };
  if (pts.length === 1 || (pts.length === 2 && pts[0][0] === pts[1][0] && pts[0][1] === pts[1][1])) map.flyTo(pts[0], Math.max(map.getZoom(), 15), { duration: dur });
  else if (dur) map.flyToBounds(pts, { ...pad, duration: dur }); else map.fitBounds(pts, pad); }
function startPick(f) { ui.pick = f; $('#pick').hidden = false; $('#pickT').textContent = 'Toca el mapa para situar «' + (f.title || 'la parada') + '»'; $('#mCard').hidden = true; go('itinerario'); if (!ui.big && innerWidth < 900) toggleBig(true); }
function finishPick(ll) { const f = ui.pick; ui.pick = null; $('#pick').hidden = true; if (ll) { f.lat = Math.round(ll.lat * 1e5) / 1e5; f.lon = Math.round(ll.lng * 1e5) / 1e5; } if (ui.big && innerWidth < 900) toggleBig(false); stopForm(f.id, f); }
// En el móvil el mapa ocupa toda la pantalla y se abre con su botón; al cerrarlo, la lista sigue por donde iba.
let lisY = 0;
function toggleBig(v) { const b = v ?? !ui.big, w = $('#listw'); if (b === !!ui.big) return; if (b) lisY = w.scrollTop; ui.big = b; $('#v-iti').classList.toggle('mapa', b);
  if (!b) { w.scrollTop = lisY; if (lisVe) { const id = lisVe; lisVe = null; scrollToStop(id); } } else document.querySelector('.chip[aria-pressed=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); chipSt(); }
let lisVe = null; // parada elegida en el mapa: al volver a la lista, se va a ella
const chipSt = () => { const w = $('#listw'), p = $('#post'); $('#chips').classList.toggle('st', !ui.big && w.scrollTop > p.offsetHeight - 76); };
$('#listw').addEventListener('scroll', chipSt, { passive: true });
// Ver una parada en el mapa (o todo el día, sin «id»)
function verMapa(id) { const s = T.stops.find(x => x.id === id); toggleBig(true); if (!map) return; if (!s) return fitMap(); if (ui.sel !== id) { ui.sel = id; drawMap(false); } if (s.lat != null) map.setView([s.lat, s.lon], Math.max(map.getZoom(), 15)); }

/* ---------- trayectos entre paradas ---------- */
// Tiempo y ruta por calles entre paradas seguidas de un día, del servidor público de rutas de OpenStreetMap (sin clave).
// Se guardan en este móvil; sin conexión se usa una estimación a partir de la línea recta (marcada «aprox.»).
// Transporte público: horarios reales de Transitous (api.transitous.org, servicio de voluntarios para apps de código abierto;
// ver tpFetch). Mientras llegan, sin conexión o donde Transitous no tiene datos, una estimación con la ruta en coche
// (marcada «≈» y «aprox.»). En el mapa va en línea de puntos, por el recorrido real del bus, metro o tren.
const RK = 'cdv.routes', RT = lsGet(RK, {}), rtQ = [], rtBad = new Set(); let rtBusy = false, rtOff = false;
const km = (a, b) => { const r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const MODES = { pie: ['a pie', 'walk', 'A pie', 'walking'], transporte: ['en transporte público', 'bus', 'Transporte', 'transit'], coche: ['en coche', 'coche', 'Coche', 'driving'] };
// ¿Lleváis coche en ese momento? Tras una parada de tipo «coche» (recogida) sí; tras la siguiente (devolución) ya no.
// ¿Lleváis coche al salir de «a»? (se coge y se devuelve en paradas de tipo Coche). Al salir del alojamiento, lo que hubiera la víspera.
const carOn = a => { let n = 0; for (const s of sortStops(T.stops)) { if (a.virt && (s.date || '9') >= a.date) break; if (s.type === 'coche') n++; if (s.id === a.id) break; } return n % 2 === 1; };
const legMode = (a, b) => MODES[b.legMode] ? b.legMode : km(a, b) <= 2 ? 'pie' : carOn(a) ? 'coche' : 'transporte';
const gdir = (a, b, m) => 'https://www.google.com/maps/dir/?api=1&origin=' + a.lat + ',' + a.lon + '&destination=' + b.lat + ',' + b.lon + '&travelmode=' + MODES[m][3];
const rKey = (m, a, b) => m + '|' + a.lat + ',' + a.lon + '|' + b.lat + ',' + b.lon;
const durT = n => { n = Math.max(1, Math.round(n)); return n < 60 ? n + ' min' : Math.floor(n / 60) + ' h' + (n % 60 ? ' ' + n % 60 + ' min' : ''); };
const distT = m => m < 950 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : m < 20000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m / 1000) + ' km';
function legOf(a, b, noReq, force) {
  if (a?.lat == null || b?.lat == null) return null;
  const d = km(a, b); if (d < .03 || d > 250 || a.type === 'vuelo' && b.type === 'vuelo') return null;
  const mode = force || legMode(a, b);
  if (mode === 'transporte') { const q = tpQuery(a, b), r = RT[q.k];
    if (r && !r.none) return { a, b, mode, s: r.s, m: r.m, g: [[a.lat, a.lon], ...r.g, [b.lat, b.lon]], ok: true, tp: r };
    if ((!r || Date.now() - r.at > 864e5) && !noReq && !rtOff && !rtBad.has(q.k)) tpReq(q, a, b);
    // Estimación (sin horarios): ~5 min para ir a la parada y esperar, más el viaje a la velocidad del coche por la carretera real.
    // La ruta en coche solo se pide si Transitous no ha encontrado nada; sin ella, el tiempo en coche sale de la línea recta.
    const k = rKey('coche', a, b), rc = RT[k]; if (!rc && (r?.none || rtBad.has(q.k)) && !noReq && !rtOff && !rtBad.has(k)) routeReq(k, 'coche', a, b);
    const c = (rc ? rc.s : d * 1350 / (d < 15 ? 8.3 : 19.4)) / 60;
    return { a, b, mode, s: (5 + c) * 60, m: rc ? rc.m : d * 1300, g: rc ? [[a.lat, a.lon], ...rc.g, [b.lat, b.lon]] : null, ok: false }; }
  const k = rKey(mode, a, b), r = RT[k];
  if (r) return { a, b, mode, s: r.s, m: r.m, g: [[a.lat, a.lon], ...r.g, [b.lat, b.lon]], ok: true };
  if (!noReq && !rtOff && !rtBad.has(k)) routeReq(k, mode, a, b);
  const m = d * (mode === 'pie' ? 1.25 : 1.35) * 1000; // a pie, 4,5 km/h; en coche, 30 km/h en ciudad y 70 km/h fuera
  return { a, b, mode, s: mode === 'pie' ? m / 1.25 : m / (d < 15 ? 8.3 : 19.4), m, g: null, ok: false }; }
// Con muy mala cobertura una petición puede no contestar nunca: se corta para que la cola siga
const tOut = ms => { try { return AbortSignal.timeout(ms); } catch { return undefined; } };
function routeReq(k, mode, a, b) { if (!rtQ.some(x => x.k === k)) { rtQ.push({ k, mode, a: [a.lat, a.lon], b: [b.lat, b.lon] }); rtRun(); } }
async function rtRun() {
  if (rtBusy) return; rtBusy = true;
  while (rtQ.length) { const q = rtQ.shift(); if (RT[q.k] && !RT[q.k].none) continue;
    if (!navigator.onLine) { rtOff = true; rtQ.length = 0; break; }
    // Si Transitous falla, ese trayecto se queda con la estimación (no se corta la cola de las rutas)
    try { if (q.tp) { try { await tpFetch(q); } catch (e) { console.warn('horarios', e); rtBad.add(q.k); schedRender(); } await new Promise(ok => setTimeout(ok, 700)); continue; }
      const r = await fetch('https://routing.openstreetmap.de/routed-' + (q.mode === 'pie' ? 'foot' : 'car') + '/route/v1/driving/' + q.a[1] + ',' + q.a[0] + ';' + q.b[1] + ',' + q.b[0] + '?overview=simplified&geometries=geojson', { signal: tOut(20000) });
      if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(), x = j.routes?.[0];
      if (j.code !== 'Ok' || !x) rtBad.add(q.k);
      else { RT[q.k] = { s: Math.round(x.duration), m: Math.round(x.distance), g: x.geometry.coordinates.map(([lo, la]) => [Math.round(la * 1e5) / 1e5, Math.round(lo * 1e5) / 1e5]), at: Date.now() }; rtSave(); schedRender(); } }
    catch (e) { console.warn('ruta', e); rtOff = true; rtQ.length = 0; setTimeout(() => { rtOff = false; }, 120000); break; }
    await new Promise(ok => setTimeout(ok, 700)); }
  rtBusy = false; }
function rtSave() { const ks = Object.keys(RT); if (ks.length > 400) ks.sort((x, y) => RT[x].at - RT[y].at).slice(0, ks.length - 400).forEach(k => delete RT[k]); lsSet(RK, RT); }
addEventListener('online', () => { rtOff = false; schedRender(); });

/* Horarios reales del transporte público, de Transitous (https://transitous.org/api/). Condiciones: la app tiene que ser de
   código abierto y no comercial, enlazar sus fuentes (transitous.org/sources) en un sitio visible, gastar poco (cada trayecto se
   pide una vez y se guarda en este móvil) y, desde el navegador, la web manda su dirección (Referer, solo el dominio, nunca el
   enlace del viaje) y tiene un contacto (el enlace al código, en Viaje → Acerca de la app).
   Se pregunta por llegar a la hora de la parada de destino (menos el margen de un vuelo, tren o bus) o, si no tiene hora, por salir
   a la hora de la de origen. Las horas son las del lugar: su zona horaria se aprende de la primera respuesta (TZ) y, si no era la
   del móvil, se vuelve a preguntar una vez. Si el día del viaje ya pasó o aún no hay horarios publicados para él, se usa el mismo
   día de la semana de la próxima semana (marcado «horario de un martes normal»). */
const TZK = 'cdv.tz', TZ = lsGet(TZK, {}), tzK = p => Math.round(p[0]) + ',' + Math.round(p[1]);
const bufOf = b => b.type === 'vuelo' ? 120 : b.type === 'tren' || b.type === 'bus' ? 10 : 0;
function tzOff(tz, ms) { // minutos que esa zona va por delante de UTC en ese momento
  try { const o = {}; for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(ms)) o[x.type] = +x.value;
    return Math.round((Date.UTC(o.year, o.month - 1, o.day, o.hour % 24, o.minute) - ms) / 6e4); } catch { return null; } }
function tpQuery(a, b) {
  let d = b.date || a.date || '', t = 600, arr = false; const tb = tmin(b.time), ta = tmin(endOf(a) || a.time);
  if (b.date && tb != null) { t = tb - bufOf(b); arr = true; if (t < 0) { t += 1440; d = addD(d, -1); } }
  else if (ta != null && (!a.date || a.date === d)) t = ta;
  return { k: 'tp|' + a.lat + ',' + a.lon + '|' + b.lat + ',' + b.lon + '|' + d + '|' + hhmm(t) + (arr ? '<' : '>'), d, t: hhmm(t), arr }; }
function tpReq(q, a, b) { if (!rtQ.some(x => x.k === q.k)) { rtQ.push({ ...q, tp: true, a: [a.lat, a.lon], b: [b.lat, b.lon] }); rtRun(); } }
const unpoly = (str, p) => { const f = 10 ** p, o = []; let i = 0, la = 0, lo = 0;
  while (i < str.length) { for (let k = 0; k < 2; k++) { let r = 0, sh = 1, c; do { c = str.charCodeAt(i++) - 63; r += (c & 31) * sh; sh *= 32; } while (c >= 32); const v = r % 2 ? -(r + 1) / 2 : r / 2; if (k) lo += v; else la += v; } o.push([la / f, lo / f]); }
  return o; };
const TPM = { WALK: 'A pie', BUS: 'Bus', TROLLEYBUS: 'Bus', COACH: 'Autocar', TRAM: 'Tranvía', SUBWAY: 'Metro', FERRY: 'Barco', FUNICULAR: 'Funicular', AERIAL_LIFT: 'Teleférico', AREAL_LIFT: 'Teleférico', CABLE_CAR: 'Teleférico', AIRPLANE: 'Avión' };
const tpMode = m => TPM[m] || (/RAIL|SUBURBAN|METRO|LONG_DISTANCE/.test(m) ? 'Tren' : 'Transporte');
const WD = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
async function tpFetch(q) {
  const td = today(), days = q.d && q.d >= td ? [q.d] : [], wd = q.d ? pd(q.d).getDay() : null;
  for (let x = 1; x <= 7; x++) { const c = addD(td, x); if (wd == null || pd(c).getDay() === wd) { if (c !== q.d) days.push(c); break; } }
  const z = tzK(q.a);
  for (const day of days) {
    const ms0 = Date.parse(day + 'T' + q.t + ':00Z'); let off = TZ[z] ? tzOff(TZ[z], ms0) : -new Date(day + 'T' + q.t + ':00').getTimezoneOffset(), j = null;
    for (let pass = 0; pass < 2; pass++) {
      const r = await fetch('https://api.transitous.org/api/v6/plan?fromPlace=' + q.a.join(',') + '&toPlace=' + q.b.join(',') + '&time=' + new Date(ms0 - off * 6e4).toISOString().slice(0, 19) + 'Z&arriveBy=' + q.arr + '&language=es', { referrerPolicy: 'strict-origin', signal: tOut(20000) });
      if (!r.ok) throw new Error('HTTP ' + r.status); j = await r.json();
      const tz = (j.itineraries || []).flatMap(i => i.legs).map(l => l.from?.tz || l.to?.tz).find(Boolean), o2 = tz ? tzOff(tz, ms0) : null;
      if (tz && TZ[z] !== tz) { TZ[z] = tz; lsSet(TZK, TZ); }
      if (o2 == null || o2 === off || pass) break; off = o2; await new Promise(ok => setTimeout(ok, 700)); }
    const T0 = ms0 - off * 6e4, its = (j.itineraries || []).filter(i => i.legs?.length), P = x => Date.parse(x), pen = i => i.transfers * 3e5;
    let best = null;
    if (its.length) { const ok = q.arr ? its.filter(i => P(i.endTime) <= T0 + 6e4) : its, c = ok.length ? ok : its;
      best = c.reduce((x, y) => (q.arr ? P(y.startTime) - pen(y) > P(x.startTime) - pen(x) : P(y.endTime) + pen(y) < P(x.endTime) + pen(x)) ? y : x); }
    const dw = (j.direct || []).find(i => i.legs?.every(l => l.mode === 'WALK'));
    if (dw && (!best || dw.duration <= P(best.endTime) - P(best.startTime))) best = { ...dw, walk: true, transfers: 0 };
    if (!best) continue;
    // tramos: modo, línea, hacia dónde, minutos, hora de salida (del lugar) y color de la línea
    const tz = TZ[z], hm = ms => { const o = tz ? tzOff(tz, ms) : off; return hhmm(Math.floor((ms + o * 6e4) / 6e4) % 1440); };
    const st0 = best.walk ? null : P(best.startTime), dur = best.walk ? best.duration : (P(best.endTime) - st0) / 1e3;
    const goMs = best.walk ? (q.arr ? T0 - best.duration * 1e3 : T0) : st0;
    let g = [], m = 0;
    for (const l of best.legs) { const lg = l.legGeometry; if (!lg?.points) continue; for (const pt of unpoly(lg.points, lg.precision || 6)) { const L = g[g.length - 1];
        if (L) { const dd = km({ lat: L[0], lon: L[1] }, { lat: pt[0], lon: pt[1] }); if (dd < .02) continue; m += dd * 1000; } g.push([Math.round(pt[0] * 1e5) / 1e5, Math.round(pt[1] * 1e5) / 1e5]); } }
    RT[q.k] = { s: Math.round(dur), m: Math.round(m) || Math.round(km({ lat: q.a[0], lon: q.a[1] }, { lat: q.b[0], lon: q.b[1] }) * 1300), g, at: Date.now(), go: tmin(hm(goMs)), arrB: q.arr, walk: !!best.walk,
      tr: best.transfers || 0, rep: day !== q.d ? WD[pd(day).getDay()] : '', why: !q.d ? '' : q.d < td ? 'p' : 'f',
      st: best.legs.map(l => [l.mode, l.mode === 'WALK' ? '' : String(l.displayName || l.routeShortName || l.routeLongName || '').slice(0, 30), String(l.headsign || '').slice(0, 40), Math.max(1, Math.round(l.duration / 60)), l.mode === 'WALK' ? '' : hm(P(l.startTime)), /^[0-9a-f]{6}$/i.test(l.routeColor || '') ? l.routeColor : '']) };
    rtSave(); schedRender(); return; }
  RT[q.k] = { none: true, at: Date.now() }; rtSave(); schedRender(); }
// El trayecto paso a paso, debajo de las tres opciones («A pie 4 min · Metro Verde → Cais do Sodré, 9:06 · …»)
function tpSteps(L) { const r = L.tp; if (!r) return '';
  const it = r.walk ? ['<span class="tps">Andando es lo más rápido: ' + durT(r.s / 60) + '</span>'] : r.st.map(([md, n, h, mi, dep, col]) => md === 'WALK' ? '<span class="tps w">A pie ' + mi + ' min</span>' :
    '<span class="tps"><i' + (col ? ' style="--lc:#' + col + '"' : '') + '>' + esc(tpMode(md) + (n ? ' ' + n : '')) + '</i>' + (h ? ' → ' + esc(h) : '') + (dep ? ', ' + dep : '') + ' · ' + mi + ' min</span>');
  return '<div class="tpx">' + it.join('') + '<small>' + (r.rep ? 'Horario de un ' + r.rep + ' normal' + (r.why === 'p' ? ' (ese día ya pasó). ' : r.why === 'f' ? ' (aún no hay horarios publicados para ese día). ' : '. ') : '') + 'Horarios: <a target="_blank" rel="noopener" href="https://transitous.org/sources/">Transitous</a></small></div>'; }
const tpSum = L => { const r = L.tp; return !r ? distT(L.m) : r.walk ? 'mejor a pie' : (r.go != null ? 'sale ' + hhmm(r.go) : '') + (r.tr ? ' · ' + r.tr + (r.tr > 1 ? ' transbordos' : ' transbordo') : r.st.filter(x => x[0] !== 'WALK').length ? ' · directo' : ''); };
// ¿Da tiempo? Compara el trayecto (más el margen para coger un vuelo, tren o bus) con el tiempo entre las dos horas.
// No se avisa al salir de un vuelo, tren o bus: su hora es la de salida y no sabemos cuánto dura el viaje.
// Si la parada anterior tiene hora de fin («Termina»), se cuenta desde esa hora. Tras un vuelo, tren o bus no se avisa:
// su ubicación suele ser la estación de salida, así que el trayecto calculado desde ahí no vale.
function legWarn(L) {
  const { a, b } = L, ea = endOf(a), t0 = tmin(a.time), te = ea && tmin(ea) > t0 ? tmin(ea) : null; if (b.done || a.date !== b.date || TRANS.includes(a.type)) return null;
  const ta = te ?? t0, tb = tmin(b.time); if (ta == null || tb == null || tb <= t0) return null;
  const buf = bufOf(b), need = L.tp?.arrB && L.tp.go != null ? tb - L.tp.go : Math.round(L.s / 60) + buf, gap = tb - ta, left = gap - need;
  const bt = buf === 120 ? ' (contando 2 h de margen en el aeropuerto)' : buf ? ' (contando 10 min de margen)' : '';
  if (te != null) {
    if (left < 0) return { c: 'bad', t: 'No da tiempo: «' + a.title + '» termina a las ' + ea + ', el trayecto lleva ' + durT(need) + bt + ' y llegaríais ' + durT(-left) + ' tarde.' };
    if (left < 10) return { c: 'warn', t: 'Vais justos: al terminar «' + a.title + '» a las ' + ea + ' ' + (left > 0 ? 'solo sobran ' + durT(left) : 'no sobra ni un minuto') + bt + '.' };
    return null; }
  if (left < 0) return { c: 'bad', t: 'No da tiempo: el trayecto lleva ' + durT(need) + bt + ' y entre las dos horas hay ' + durT(gap) + '.' };
  if (left < 20) return { c: 'warn', t: 'Vais justos: ' + (left > 0 ? 'solo ' + durT(left) : 'ni un minuto') + ' en «' + a.title + '» antes de salir' + bt + '.' };
  return null; }
function legRow(L) {
  const w = legWarn(L), M = MODES[L.mode], id = esc(L.b.id), open = ui.legOpen === L.b.id, tr = L.mode === 'transporte' && !L.ok;
  let h = '<div class="leg' + (w ? ' ' + w.c : '') + '"><button class="lgb" data-legm="' + id + '" aria-expanded="' + open + '" aria-label="Trayecto hasta ' + esc(L.b.title) + ': ' + esc((tr ? 'unos ' : '') + durT(L.s / 60) + ' ' + M[0]) + '. Toca para elegir cómo ir">' +
    '<span class="li"><svg><use href="#i-' + M[1] + '"/></svg></span><span class="lx"><b>' + (tr ? '≈ ' : '') + esc(durT(L.s / 60)) + '</b> ' + M[0] + ' · ' + esc(L.tp ? tpSum(L) : distT(L.m)) + (L.ok ? '' : ' <em>aprox.</em>') +
    (w ? '<span class="lw">' + esc(w.t) + '</span>' : '') + '</span><span class="lsw" aria-hidden="true"><svg><use href="#i-r"/></svg></span></button>';
  if (open) h += '<div class="lgo">' + Object.keys(MODES).map(m => { const X = legOf(L.a, L.b, false, m);
      return '<button data-legset="' + id + '" data-mode="' + m + '" aria-pressed="' + (m === L.mode) + '"><svg><use href="#i-' + MODES[m][1] + '"/></svg><b>' + (X ? (m === 'transporte' && !X.ok ? '≈ ' : '') + esc(durT(X.s / 60)) : '—') + '</b><small>' + MODES[m][2] + (X && !X.ok ? ' · aprox.' : '') + '</small></button>'; }).join('') +
    '<a target="_blank" rel="noopener" href="' + esc(gdir(L.a, L.b, L.mode)) + '"><svg><use href="#i-nav"/></svg>' + (L.mode === 'transporte' ? 'Horarios y líneas en Google Maps' : 'Ver la ruta en Google Maps') + '</a>' + (L.mode === 'transporte' ? tpSteps(L) : '') + '</div>';
  return h + '</div>'; }
// Hora de salir hacia la siguiente parada de hoy: su hora menos el trayecto desde la parada anterior (y el margen
// para coger un vuelo, tren o bus). Solo con la app abierta: sin servidor no se pueden mandar avisos al móvil.
function leaveInfo(t) { const nx = nextStop(t); return !nx || nx.date !== today() || begun(nx) ? null : leaveTo(t, nx); }
function leaveTo(t, nx, noReq) {
  const td = nx.date; if (nx.lat == null || tmin(nx.time) == null) return null;
  const st = dayStops(t, td), loc = st.filter(s => s.lat != null), from = st.slice(0, st.findIndex(s => s.id === nx.id)).reverse().find(s => s.lat != null) || (loc[0] === nx ? dayBase(t, td, loc).s : null); if (!from) return null;
  if (TRANS.includes(from.type) && km(from, nx) > 20) return null; // un vuelo o tren se ubica en su salida: desde allí el trayecto no vale
  const L = legOf(from, nx, noReq); if (!L) return null;
  const buf = bufOf(nx), go = L.tp?.arrB && L.tp.go != null ? L.tp.go : tmin(nx.time) - Math.round(L.s / 60) - buf, left = go - nowMin();
  return { nx, from, L, buf, go, left, c: left < 0 ? 'bad' : left <= 15 ? 'warn' : '' }; }
const hhmm = m => { m = ((m % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
// Hora de fin de una parada: la escrita en «Termina» o, si no hay, una estimada (con «~»): la hora de salir hacia la
// siguiente parada del día (su hora menos el trayecto y el margen). Tras un vuelo, tren o bus, la hora de la siguiente.
const TRANS = ['vuelo', 'tren', 'bus'];
const endOf = s => /^\d{2}:\d{2}$/.test(s?.end || '') && s.time && s.end !== s.time ? s.end : '';
function endEst(s, n, L) {
  const a = tmin(s.time), b = n && n.date === s.date ? tmin(n.time) : null; if (a == null || b == null || endOf(s)) return '';
  const e = L && L.a === s && !TRANS.includes(s.type) ? (L.tp?.arrB && L.tp.go != null ? L.tp.go : b - Math.round(L.s / 60) - bufOf(n)) : b;
  return e > a ? hhmm(e) : ''; }
// «10:00–12:30» (o «10:00–~12:10» si es estimada; «+1» si acaba al día siguiente)
// Dónde dormís cada noche, aunque el Excel no lo diga: en el último alojamiento (tipo «Alojamiento») de un check-in.
// Esa noche no cuenta si hay un check-out, si es el último día (y no hay check-in ese día), si el día acaba con un tren o bus
// nocturno (su «Termina» es del día siguiente) o si la pasáis fuera: acabáis el día a más de 60 km (o en un tren) y también empezáis
// lejos el siguiente. Si después volvéis a la zona antes de cambiar de alojamiento, era una excursión: el hotel sigue siendo el mismo.
const OUTH = /check.?out|salida del (hotel|alojamiento|apartamento|hostal|airbnb)|dejar (el )?(hotel|alojamiento|apartamento|hostal|airbnb)/i;
const lugar = s => norm(String(s.title || '').replace(/check.?in|entrada|llegada|registro/ig, '')); // «Check-in Hotel Sol» → «hotelsol»
let nightsK = '', nightsV = {};
function nightsOf(t) {
  const ds = tripDays(t), k = t.id + '|' + t.stops.map(x => [x.date, x.time, x.end, x.type, x.lat, x.lon, x.title, x.city].join()).join(';'); if (k === nightsK) return nightsV;
  const N = {}, days = ds.map(d => dayStops(t, d)), far = (h, x) => !!x && km(h, x) > 60; let cur = null;
  // ¿Se vuelve a la zona de «h» desde el día «i», antes de llegar a otro alojamiento?
  const back = (h, i) => { for (const x of days.slice(i).flat()) { if (x.lat != null ? !far(h, x) : x.type === 'hotel' && OUTH.test(x.title)) return true; if (x.type === 'hotel' && !OUTH.test(x.title)) return false; } return false; };
  ds.forEach((d, i) => { const st = days[i]; let inn = false;
    for (const x of st) if (x.type === 'hotel') { if (OUTH.test(x.title)) cur = null; else if (x.lat != null) { cur = x; inn = true; }
      else if (cur && lugar(x) !== lugar(cur) && (/check.?in/i.test(x.title) || norm(x.city) && norm(cur.city) && norm(x.city) !== norm(cur.city))) cur = null; } // otro alojamiento, sin ubicar: ya no es el de antes
    if (!cur) return;
    const last = st[st.length - 1], loc = st.filter(x => x.lat != null), nx = days[i + 1]?.find(x => x.lat != null);
    if ((i === ds.length - 1 && !inn) || (last && TRANS.includes(last.type) && endOf(last) && tmin(last.end) < tmin(last.time))) { cur = null; return; }
    const out = far(cur, nx) && (far(cur, loc[loc.length - 1]) || TRANS.includes(last?.type)); // ni acabáis el día cerca ni empezáis cerca el siguiente
    if (!out) N[d] = cur;
    if (far(cur, nx) && !back(cur, i + 1)) cur = null; });
  nightsK = k; nightsV = N; return N; }
// Alojamientos sin ubicación: sin ella, los días no pueden salir de allí ni volver
const hotelNa = t => sortStops(t.stops).filter(s => s.type === 'hotel' && s.lat == null && s.date && !OUTH.test(s.title));
// Principio y final de un día en el alojamiento: «s», el de la noche anterior (de donde salís), y «e», el de esa noche
// (adonde volvéis). No se ponen si la primera o la última parada ya es ese sitio. Son paradas «de mentira» (virt).
function dayBase(t, d, loc) {
  if (!d || d === 'none' || !loc.length) return {};
  const N = nightsOf(t), a = N[addD(d, -1)], b = N[d], f = loc[0], l = loc[loc.length - 1];
  return { s: a && km(a, f) > .15 ? { ...a, id: 'H^' + d, time: '', end: '', date: d, done: false, virt: 1, legMode: undefined, docs: undefined } : null,
    e: b && km(l, b) > .15 ? { ...b, id: 'H~' + l.id, time: '', end: '', date: d, done: false, virt: 1, legMode: l.retMode, docs: undefined } : null }; }
const spanT = (s, est) => !s.time ? '' : endOf(s) ? s.time + '–' + s.end + (tmin(s.end) < tmin(s.time) ? ' (+1)' : '') : est ? s.time + '–~' + est : s.time;
function lvText(li, short) {
  const { L, buf, go, left, c } = li, how = (L.mode === 'transporte' && !L.ok ? '≈ ' : '') + durT(L.s / 60) + ' ' + MODES[L.mode][0] + (buf ? ' + ' + (buf === 120 ? '2 h' : '10 min') + ' de margen' : '');
  if (c === 'bad') return 'Teníais que salir a las ' + hhmm(go) + ': llegaréis ' + (-left < 60 ? 'unos ' : '') + durT(-left) + ' tarde' + (short ? '' : ' (' + how + ')');
  if (c === 'warn') return (left === 0 ? 'Salid ya' : 'Salid en ' + left + ' min, a las ' + hhmm(go)) + (short ? '' : ' · ' + how);
  return 'Salid a las ' + hhmm(go) + (short ? '' : ' · ' + how); }

/* ---------- paisaje de cada día ---------- */
// Cada día lleva uno de los paisajes de «fondos/», según lo que pone en sus paradas. Los dibujos son de la app: no se manda nada a nadie.
// [color del cielo, palabras que lo piden]. Si nada encaja: ciudad cuando hay algo que visitar o comer en una localidad, y campo si no.
const ESC = {
  ruinas: ['#6cc3cf', /templ[oe]|ruin|roman[oa]|anfiteatr|teatro (griego|antiguo)|acropolis|arqueolog|necropolis|pompe[iy]|piramid|foro /],
  castillo: ['#ffb98a', /castil|castel|castle|chateau|schloss|alcaza|fortale|fortress|\bforte?\b|murall|palaci|palazzo|\bpalace/],
  faro: ['#ffb98a', /\bfaro\b|\bcabo\b|lighthouse|acantilad|cliff|\bcape\b|\bcapo\b/],
  costa: ['#ffd35c', /playa|\bcalas?\b|praia|beach|spiaggia|\bplage|\bcosta|puerto|\bporto\b|\bisla|island|\bisola|barco|ferry|velero|catamaran|snorkel|buceo/],
  montana: ['#a9dfe0', /montan|\bmonte?s?\b|\bpicos?\b|sierra|senderis|trekking|hiking|teleferic|funivia|volcan|\betna\b|esqui|\bski\b|glaciar|\balpes|dolomit|pirineo|refugio/],
  lago: ['#a9dfe0', /\blagos?\b|\blake|laguna|embalse|fiordo|fjord|cascad|catarat/],
  rio: ['#f9b0a2', /\brios?\b|\briver|puente|\bponte\b|bridge|ribeir|ribera|\bcanal(es)?\b|gondol|crucero|muelle/],
  rascacielos: ['#f9b0a2', /rascacielos|skyline|new york|nueva york|manhattan|chicago|dubai|singap|hong kong|shanghai|toki?yo|tokio|benidorm|frankfurt|toronto|seul|empire state/],
  pueblo: ['#6cc3cf', /pueblo|aldea|village|\bborgo|casco (antiguo|historico)|barrio (viejo|antiguo)|medieval/],
  campo: ['#ffd35c', /bodega|vined|winery|enoturism|\bfinca|granja|toscana|provenza|campina|olivar|casa rural|agroturis/],
  ciudad: ['#ffd35c', /catedral|cathedral|duomo|iglesia|basilic|museo|museum|\bplazas?\b|piazza|square|mercado|market|centro|barrio|teatro|monasteri|mosteiro|convento/],
  vuelo: ['#6cc3cf'], tren: ['#ffb98a'], tropico: ['#a9dfe0'] };
const plano = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function puntos(st) { const p = {}; const mas = (k, n) => { p[k] = (p[k] || 0) + n; };
  for (const s of st) { if (s.type === 'vuelo') mas('vuelo', 2.5); else if (s.type === 'tren') mas('tren', 1.6);
    const tx = plano(s.title), w = s.type === 'visita' || s.type === 'otro' ? 2 : .7;
    if (!TRANS.includes(s.type)) { for (const k in ESC) if (ESC[k][1]?.test(tx)) mas(k === 'costa' && s.lat != null && Math.abs(s.lat) < 27 ? 'tropico' : k, w); if (s.city && (s.type === 'visita' || s.type === 'comida')) mas('ciudad', .3); }
    if (ESC.rascacielos[1].test(plano(s.city))) mas('rascacielos', .8); }
  return Object.entries(p).sort((a, b) => b[1] - a[1]).filter((x, i) => !i || x[1] >= .7).map(x => x[0]); }
let escK = '', escV = {};
// Un paisaje por día, sin repetir el de la víspera si hay otro que también encaja (y si no lo hay, dado la vuelta)
function paisajes(t) {
  const ds = tripDays(t), k = t.id + '|' + ds.length + '|' + t.stops.map(x => [x.date, x.time, x.type, x.title, x.city].join()).join(';'); if (k === escK) return escV;
  const v = {}, uso = {}; let ant = '';
  for (const d of [...ds, 'none']) { const o = puntos(dayStops(t, d)); let e = o[0] || 'campo'; if (e === ant && o[1]) e = o[1]; uso[e] = (uso[e] || 0) + 1; v[d] = { e, fl: uso[e] % 2 === 0 }; ant = e; }
  const tot = puntos(t.stops.filter(s => !['vuelo', 'tren'].includes(s.type))); v[''] = { e: tot[0] || 'campo', fl: false };
  escK = k; return escV = v; }
const escSt = x => '--s:' + (dark() ? '#1d1a4f' : ESC[x.e][0]) + ';--im:url(fondos/' + x.e + '-' + (dark() ? 'noche' : 'dia') + '.webp)';
const lista = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + (/^h?i(?!e)/.test(plano(a[a.length - 1])) ? ' e ' : ' y ') + a[a.length - 1];
// Cartel de arriba: el lugar del día (o el nombre del viaje, en el resumen) sobre su paisaje
function renderPost() {
  const t = T, d = ui.day, x = paisajes(t)[d || ''] || { e: 'campo' }, cs = d ? [...new Set(dayStops(t, d).map(s => s.city).filter(Boolean))] : [];
  const ti = !d ? t.name : cs.length > 3 ? cs[0] + ', ' + cs[1] + ' y ' + (cs.length - 2) + ' lugares más' : cs.length ? lista(cs) : d === 'none' ? 'Sin fecha' : dayStops(t, d).length ? t.name : 'Día libre';
  const h = '<div class="po" style="' + escSt(x) + '"><div class="poi' + (x.fl ? ' fl' : '') + '"></div><div class="pot"><div>' + (d ? '<b>' + esc(t.name) + '</b>' : '') + '<span class="sync sy2"><i></i><span></span></span></div>' +
    '<button class="pob" data-map="1"><svg aria-hidden="true"><use href="#i-route"/></svg>Mapa</button></div><h1 class="poh' + (ti.length > 40 ? ' s' : ti.length > 24 ? ' m' : '') + '">' + esc(ti) + '</h1>' +
    (d ? '' : '<p class="pos">' + esc($('#tSub').textContent.split(' · ').slice(0, 2).join(' · ')) + ($('#tProg').textContent ? '<br>' + esc([...$('#tProg').children].map(e => e.textContent).join(' ')) : '') + '</p>') + '</div>';
  const el = $('#post'); if (el._h !== h) { el._h = h; el.innerHTML = h; renderSync(); } }
// Cartel pequeño de las otras pestañas: siempre el mismo paisaje en cada una, para reconocerla de un vistazo
const CAB = { lista: 'campo', info: 'faro', album: 'costa', viaje: 'vuelo' };
const cab = (v, ti, sub) => '<div class="po mini albh e1" style="' + escSt({ e: CAB[v] }) + '"><div class="poi"></div><div class="pot"><div><b>' + esc(T.name) + '</b><span class="sync sy2"><i></i><span></span></span></div></div><h2 class="poh">' + ti + '</h2>' + (sub ? '<span class="small pos">' + sub + '</span>' : '') + '</div>';
// Franja de color según la hora de la parada: mañana, mediodía, tarde, puesta de sol y noche
const franja = s => { const m = tmin(s.time); return m == null ? null : m < 300 ? 6 : m < 600 ? 0 : m < 750 ? 1 : m < 900 ? 2 : m < 1050 ? 3 : m < 1200 ? 4 : m < 1320 ? 5 : 6; };

/* ---------- itinerary ---------- */
const ico = t => '<svg><use href="#i-' + (TYPES[t] ? t : 'otro') + '"/></svg>';
function renderChips() {
  const t = T, ds = tripDays(t), td = today(), hasNone = t.stops.some(s => !s.date);
  $('#chips').innerHTML = '<button class="chip" data-day="" aria-pressed="' + !ui.day + '">Resumen<small>' + ds.length + ' días</small></button>' +
    ds.map(d => '<button class="chip' + (d === td ? ' today' : '') + '" data-day="' + d + '" aria-pressed="' + (ui.day === d) + '" style="--c:' + dayC(t, d) + '">' + (d === td ? 'Hoy' : esc(chipD(d))) + '<small>Día ' + dayN(t, d) + '</small><span class="sw"></span></button>').join('') +
    (hasNone ? '<button class="chip" data-day="none" aria-pressed="' + (ui.day === 'none') + '">Sin fecha<small>' + dayStops(t, 'none').length + '</small></button>' : '') +
    '<button class="chip" id="addStop" aria-label="Añadir parada"><svg width="18" height="18" style="display:block;margin:2px auto 0"><use href="#i-plus"/></svg><small>Parada</small></button>';
  document.querySelector('.chip[aria-pressed=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }
// Billete de lo que toca ahora: a qué hora salir, a qué hora hay que estar, cómo se va y los botones más usados.
function pase(t, nx, li) {
  const now = begun(nx), hoy = nx.date === today(), L = li?.L, en = endOf(nx), f = li?.from, otra = f && f.city && nx.city && f.city !== nx.city;
  const dur = L ? (L.mode === 'transporte' && !L.ok ? '≈ ' : '') + durT(L.s / 60) : '', dis = L ? distT(L.m) : '', tx = L ? lvText(li, true) : '';
  const izq = otra ? f.city : dur, der = otra ? nx.city : L ? MODES[L.mode][0].replace('en transporte público', 'transporte') : '', largo = (izq + der).length > 17;
  return '<div class="note pase"><div class="pst"><div class="psh"><b>' + (now ? 'Ahora' : 'Siguiente') + '</b><span>' + esc(!hoy ? longD(nx.date) : otra ? dur + ' · ' + dis : L ? dis : nx.city || '') + '</span></div>' +
    (L ? '<div class="psr' + (largo ? ' l' : '') + '"><span>' + esc(izq) + '</span><i aria-hidden="true"><svg><use href="#i-' + MODES[L.mode][1] + '"/></svg></i><span>' + esc(der) + '</span></div>' : '') +
    '<div class="psg">' + (L ? '<span class="lv ' + li.c + '">' + esc(li.c === 'bad' ? 'Teníais que salir a las' : li.c === 'warn' ? tx.split(',')[0] + (li.left ? ',' : '') + ' a las' : 'Salid a las') + ' <big>' + hhmm(li.go) + '</big></span><span>Tenéis que estar a las <big>' + esc(nx.time) + '</big></span>' +
      (li.c === 'bad' ? '<span class="psl">' + esc(tx.split(': ')[1].replace(/^./, c => c.toUpperCase())) + '</span>' : '') :
      '<span>' + (now ? 'Empezaba a las' : 'Empieza a las') + ' <big>' + esc(nx.time || '—') + '</big></span>' + (en ? '<span>Termina a las <big>' + esc(en) + '</big></span>' : '')) + '</div></div>' +
    '<div class="psb"><div class="pss"><span>' + ico(nx.type) + '</span><div><h2>' + esc(nx.title) + '</h2>' + (nx.notes || nx.address || nx.city ? '<p>' + esc(nx.notes || nx.address || nx.city) + '</p>' : '') + '</div></div>' + (nx.docs?.length ? '<div class="dchips">' + docBtns(nx) + '</div>' : '') +
    '<div class="psa"><a class="btn tom" target="_blank" rel="noopener" href="' + esc(gmaps(nx)) + '"><svg aria-hidden="true"><use href="#i-nav"/></svg>Cómo llegar</a><button class="btn" data-done="' + esc(nx.id) + '"><svg aria-hidden="true"><use href="#i-check"/></svg>Hecho</button></div></div></div>'; }
function notes() {
  const t = T, td = today(); let h = '';
  if (t.sample) h += '<div class="note"><span><b>Viaje de ejemplo.</b> Crea o importa el tuyo en la pestaña Viaje.</span><button class="btn sm pri" data-go="viaje">Empezar</button></div>';
  const r = range(t), hn = r && td <= r[1] ? hotelNa(t) : [], h1 = hn.find(s => !ui.day || s.date === ui.day), na = t.stops.filter(s => s.lat == null).length;
  if (h1) h += '<div class="note"><span><b>«' + esc(h1.title) + '» no tiene ubicación.</b> Ponla para que los días salgan de vuestro alojamiento y vuelvan a él.</span><button class="btn sm" data-edit="' + esc(h1.id) + '">Ponerla</button></div>';
  if (na && !(h1 && na === hn.length)) h += '<div class="note"><span><b>' + na + (na === 1 ? ' parada sin ubicación.' : ' paradas sin ubicación.') + '</b> La app puede buscarlas por su nombre.</span><button class="btn sm" id="geoGo">Ubicar en el mapa</button></div>';
  const nx = nextStop(t), li = leaveInfo(t);
  // Durante el viaje, lo que toca ahora va siempre arriba del todo: es lo primero que se ve al abrir la app
  if (nx && r && td >= r[0]) h = pase(t, nx, li && li.nx === nx ? li : null) + h;
  const pend = (t.todos || []).filter(x => !x.done && x.ph !== 'durante').length;
  if (pend && (!r || td < r[0])) h += '<div class="note"><span><b>Antes de salir:</b> ' + pend + (pend === 1 ? ' cosa pendiente' : ' cosas pendientes') + ' en la lista.</span><button class="btn sm" data-go="lista">Ver la lista</button></div>';
  return '<div class="fte">' + h + '</div>'; }
function renderOverview() {
  const t = T, td = today(); let h = notes();
  const ds = tripDays(t);
  if (!t.stops.length) { $('#iti').innerHTML = h + '<div class="empty"><h2>Aún no hay itinerario</h2><p>Importa un Excel o añade la primera parada.</p><div class="row" style="justify-content:center"><button class="btn pri" data-go="viaje">Importar archivo</button><button class="btn" id="addStop2">Añadir parada</button></div></div>'; return; }
  const esce = paisajes(t); let nb = 0;
  for (const d of [...ds, ...(t.stops.some(s => !s.date) ? ['none'] : [])]) {
    const st = dayStops(t, d), ph = dayPhotos(t, d), cs = cities(st);
    const first = st.find(s => s.time)?.time, last = [...st].reverse().find(s => s.time)?.time;
    h += '<div class="bd b' + nb % 5 + ' e' + nb++ % 4 + '"><div class="dcard" data-day="' + d + '" tabindex="0" role="button" style="' + escSt(esce[d]) + '"><i' + (esce[d].fl ? ' class="fl"' : '') + '></i><div><h2>' + (d === 'none' ? 'Sin fecha' : 'Día ' + dayN(t, d) + ' <span>' + esc(longD(d)) + '</span>') + (d === td ? '<span class="tag t">Hoy</span>' : '') + '</h2>' +
      (st.length ? '<div class="rt">' + esc(cs.join(' → ') || '') + '</div><div class="small">' + st.length + (st.length === 1 ? ' parada' : ' paradas') + (first ? ' · ' + first + (last && last !== first ? '–' + last : '') : '') + (st.every(s => s.done) ? ' · hecho' : '') + (d !== 'none' && dayDiary(t, d).length ? ' · diario' : '') + '</div>' +
        '<ul>' + st.slice(0, 4).map(s => '<li><b>' + esc(s.time || '·') + '</b> <span>' + esc(s.title) + '</span></li>').join('') + (st.length > 4 ? '<li class="y">y ' + (st.length - 4) + ' más</li>' : '') + '</ul>' : '<div class="small">Día libre</div>') +
      (ph.length ? '<div class="thumbs">' + ph.slice(0, 4).map(p => '<img alt="" loading="lazy" src="' + esc(imgSrc(p.thumb)) + '">').join('') + (ph.length > 4 ? '<span>+' + (ph.length - 4) + '</span>' : '<span>' + ph.length + (ph.length === 1 ? ' foto' : ' fotos') + '</span>') + '</div>' : '') +
      '</div></div></div>'; }
  $('#iti').innerHTML = h; }
function renderDay() {
  const t = T, d = ui.day, td = today(), ds = tripDays(t), i = ds.indexOf(d), st = dayStops(t, d), nx = nextStop(t), col = dayC(t, d === 'none' ? '' : d);
  const ph = dayPhotos(t, d), loc = st.filter(s => s.lat != null), legs = {}, li = d === td ? leaveInfo(t) : null; let walk = 0;
  for (let k = 1; k < loc.length; k++) { const L = legOf(loc[k - 1], loc[k]); if (L) { legs[loc[k].id] = L; if (L.mode === 'pie') walk += L.m; } }
  const B = dayBase(t, d, loc), Ls = B.s && legOf(B.s, loc[0]), Le = B.e && legOf(loc[loc.length - 1], B.e);
  if (Ls) legs[loc[0].id] = Ls; for (const L of [Ls, Le]) if (L?.mode === 'pie') walk += L.m;
  const base = (x, out) => '<div class="base"><div class="dot hb" aria-hidden="true"><svg><use href="#i-hotel"/></svg></div><div><h3>' + esc(x.title.replace(/^check.?in\s*(en\s*)?/i, '').replace(/^./, c => c.toUpperCase())) + '</h3><p>' + (out ? 'Salís de aquí' : 'Volvéis a dormir aquí') + '</p></div></div>';
  let h = notes();
  // Franjas: cada una junta las paradas seguidas de la misma parte del día; la de la noche cierra siempre la lista
  let fr = -1, ne = 0; const abre = k => { if (k == null || k === fr) return ''; const x = (fr < 0 ? '' : '</div>') + '<div class="bd b' + k + ' e' + ne++ % 5 + '">'; fr = k; return x; };
  h += abre(st.map(franja).find(k => k != null) ?? 0) + '<div class="dhead"><h2>' + (d === 'none' ? 'Sin fecha' : esc(longD(d).replace(/^./, c => c.toUpperCase())) + '<small>Día ' + dayN(t, d) + ' de ' + ds.length + (d === td ? ', hoy' : '') + '</small>') + '</h2>' +
    (d === 'none' ? '' : '<button class="ib" data-dnav="-1" aria-label="Día anterior"' + (i <= 0 ? ' disabled' : '') + '><svg><use href="#i-l"/></svg></button><button class="ib" data-dnav="1" aria-label="Día siguiente"' + (i < 0 || i >= ds.length - 1 ? ' disabled' : '') + '><svg><use href="#i-r"/></svg></button>') + '</div>' +
    '<p class="dsum">' + esc([st.length ? st.length + (st.length === 1 ? ' parada' : ' paradas') : 'Día libre', walk >= 100 ? distT(walk) + ' a pie' : ''].filter(Boolean).join(', ')) + '</p>';
  if (B.s) h += base(B.s, true);
  st.forEach((s, j) => { const isN = nx && s.id === nx.id, en = endOf(s), es = endEst(s, st[j + 1], st[j + 1] && legs[st[j + 1].id]);
    h += abre(franja(s)); if (legs[s.id]) h += legRow(legs[s.id]);
    h += '<div class="stop' + (s.done ? ' dn' : '') + (isN ? ' nx' : '') + (s.id === ui.sel ? ' sel' : '') + '" data-id="' + s.id + '" tabindex="0">' +
      '<div class="tm">' + esc(s.time || '—') + (en ? '<small>' + esc(en) + (tmin(en) < tmin(s.time) ? ' +1' : '') + '</small>' : es ? '<small class="est" title="Hora aproximada de terminar: cuando toca ir a la siguiente parada">~' + esc(es) + '</small>' : '') +
        '</div><div class="ty" title="' + esc(TYPES[s.type] || '') + '">' + ico(s.type) + '<span class="dot' + (s.lat == null ? ' na" title="Sin ubicación en el mapa' : '') + '" style="--c:' + col + '">' + (s.lat == null ? '?' : j + 1) + '</span></div>' +
      '<div class="tk">' + (isN ? '<span class="nxl">' + (begun(s) ? 'Ahora' : 'Siguiente') + '</span>' : '') + '<h3>' + esc(s.title) + '</h3>' + (li && li.nx.id === s.id ? '<span class="lv ' + li.c + '"><svg><use href="#i-' + MODES[li.L.mode][1] + '"/></svg>' + esc(lvText(li)) + '</span>' : '') +
      (s.city || s.address || s.ref ? '<p>' + esc([s.city, s.address].filter(Boolean).join(' · ')) + (s.ref ? ' <span class="tag">' + esc(s.ref) + '</span>' : '') + '</p>' : '') + (s.notes ? '<p class="nt">' + esc(s.notes) + '</p>' : '') + (s.docs?.length ? '<div class="dchips">' + docBtns(s) + '</div>' : '') +
      '<div class="more"><a class="btn sm" target="_blank" rel="noopener" href="' + esc(gmaps(s)) + '"><svg aria-hidden="true"><use href="#i-nav"/></svg>Cómo llegar</a>' + (s.lat != null ? '<button class="btn sm" data-map="' + s.id + '"><svg aria-hidden="true"><use href="#i-route"/></svg>Mapa</button>' : '') + '</div></div>' +
      '<div class="acts"><button class="ib' + (s.done ? ' on' : '') + '" data-done="' + s.id + '" aria-label="' + (s.done ? 'Hecho. Toca para marcar como pendiente' : 'Marcar como hecho') + '" aria-pressed="' + !!s.done + '">' + (s.done ? '<span class="sello">Hecho</span>' : '<svg><use href="#i-check"/></svg>') + '</button><button class="ib" data-edit="' + s.id + '" aria-label="Editar parada"><svg><use href="#i-edit"/></svg></button></div></div>'; });
  h += abre(6); if (B.e) h += (Le ? legRow(Le) : '') + base(B.e, false);
  h += '<p class="small hbn">' + (B.s || B.e ? 'El día empieza y acaba en vuestro alojamiento (sale de los check-in del itinerario).' : '') + '</p>';
  h += '<div class="row"><button class="btn" id="addStop2"><svg><use href="#i-plus"/></svg>Añadir parada a este día</button></div>';
  h += '<div class="sec"><h2>Fotos del día<label class="btn sm up"><svg><use href="#i-up"/></svg>Añadir fotos a este día<input class="vh" type="file" accept="image/*" multiple data-upday="' + (d === 'none' ? '' : d) + '"></label></h2><p class="small" id="upSt" style="margin:-4px 0 8px"></p>' +
    (ph.length ? '<div class="alb">' + ph.map((p, j) => '<button data-ph="' + j + '" data-phday="' + d + '" aria-label="Ver foto ' + (j + 1) + '"><img loading="lazy" alt="' + esc(p.caption || 'Foto ' + (j + 1)) + '" src="' + esc(imgSrc(p.thumb)) + '"></button>').join('') + '</div>' : '<p class="small">Aún no hay fotos de este día. Las que subáis en el Álbum se colocan aquí solas si se hicieron este día.</p>') + '</div>';
  if (d !== 'none') h += diarySec(t, d);
  $('#iti').innerHTML = h + '</div>'; }
function renderIti() { renderPost(); renderChips(); if (ui.day) renderDay(); else renderOverview(); }

/* ---------- lista ---------- */
// Cosas por hacer y por llevar, compartidas: cada una en «todos/{id}» con { text, ph: 'antes' | 'durante', who, done, by, at, dby, dat }.
const TPH = { antes: 'Antes de salir', durante: 'Durante el viaje' };
const SUGS = { antes: ['Pasaportes o DNI', 'Seguro de viaje', 'Tarjeta sanitaria europea', 'Descargar billetes y reservas', 'Cargadores y adaptador de enchufe', 'Descargar mapas sin conexión', 'Medicinas'], durante: ['Tarjeta de transporte', 'Reservar mesa para cenar', 'Recuerdos para casa'] };
const phOf = x => x.ph === 'durante' ? 'durante' : 'antes';
// Idea que ya está en la lista con otras palabras (por ejemplo, una recomendación)
const SUGK = { 'Pasaportes o DNI': 'pasaport', 'Seguro de viaje': 'seguro', 'Tarjeta sanitaria europea': 'sanitaria', 'Cargadores y adaptador de enchufe': 'adaptador' };
const tdRow = x => '<div class="td' + (x.done ? ' dn' : '') + '"><button class="tdc" data-tdone="' + esc(x.id) + '" aria-pressed="' + !!x.done + '" aria-label="' + (x.done ? 'Marcar como pendiente: ' : 'Marcar como hecho: ') + esc(x.text) + '"><svg><use href="#i-check"/></svg></button>' +
  '<div class="tdt"><span>' + esc(x.text) + '</span>' + (x.rec || x.who || x.done && x.dby ? '<small>' + (x.rec ? '<i class="rtag">Recomendado</i> ' : '') + esc([x.who ? 'Para ' + x.who : '', x.done && x.dby ? 'hecho por ' + x.dby : ''].filter(Boolean).join(' · ')) + '</small>' : '') + '</div>' +
  '<div class="tda">' + (x.rec && !x.done ? '<button class="ib x" data-tdrec="' + esc(x.id) + '" aria-label="Quitar la recomendación «' + esc(x.text) + '»">×</button>' : '') + '<button class="ib" data-tdedit="' + esc(x.id) + '" aria-label="Editar «' + esc(x.text) + '»"><svg><use href="#i-edit"/></svg></button></div></div>';
function renderLista() {
  const t = T, v = $('#v-lista'), all = t.todos, dn = all.filter(x => x.done).length, r = range(t), started = !!(r && today() >= r[0]);
  const ph0 = ui.tdPh || (started ? 'durante' : 'antes');
  let h = '<div class="wrap bds">' + cab('lista', 'Lista', all.length ? dn + ' de ' + all.length + ' hechas' : 'Lo que hay que hacer o llevar');
  // Sin las reglas nuevas de Firebase no se puede leer ni guardar la lista: se explica y no se deja escribir
  const off = t.todoErr === 'permission-denied', dis = off ? ' disabled' : '';
  if (off) h += '<div class="fte" style="padding-bottom:0"><div class="note"><span><b style="color:var(--tom)">La lista aún no funciona en la nube.</b> Quien instaló la app tiene que publicar las reglas nuevas en Firebase (vienen con esta versión).</span></div></div>';
  h += '<form class="tdadd fte" id="tdF"><input class="inp" id="tdI" maxlength="120" placeholder="Añadir: pasaportes, reservar cena…" autocomplete="off" aria-label="Qué hay que hacer o llevar"' + dis + '>' +
    '<select class="inp" id="tdP" aria-label="Cuándo">' + Object.entries(TPH).map(([k, l]) => '<option value="' + k + '"' + (k === ph0 ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' +
    '<button class="btn pri" type="submit"' + dis + '><svg><use href="#i-plus"/></svg>Añadir</button></form>';
  // Ya de viaje y con lo de antes de salir hecho, va primero lo de «Durante el viaje»
  const ord = Object.entries(TPH); if (started && !all.some(x => phOf(x) === 'antes' && !x.done)) ord.reverse();
  for (const [k, l] of ord) {
    const xs = all.filter(x => phOf(x) === k), pend = xs.filter(x => !x.done).sort((a, b) => (a.at || 0) - (b.at || 0));
    h += '<div class="sec bd ' + (k === 'antes' ? 'b1 e1' : 'b3 e2') + '"><h2>' + l + '<span class="small">' + (pend.length ? pend.length + (pend.length === 1 ? ' pendiente' : ' pendientes') : xs.length ? 'todo hecho' : '') + '</span></h2>' +
      (pend.length ? '<div class="tds">' + pend.map(tdRow).join('') + '</div>' : '<p class="small" style="margin:0">' + (xs.length ? 'Todo hecho: lo tienes abajo, en «Completado».' : 'Nada todavía.') + '</p>');
    const sg = off || k === 'antes' && started ? [] : SUGS[k].filter(s => { const w = norm(s.split(' ')[0]); return !all.some(x => norm(x.text) === norm(s) || w.length >= 6 && norm(x.text).startsWith(w) || SUGK[s] && norm(x.text).includes(SUGK[s])); });
    if (sg.length) h += '<div class="sugs"><span class="small">Ideas:</span>' + sg.slice(0, 5).map(s => '<button class="chip2" data-tdsug="' + esc(k + '|' + s) + '">+ ' + esc(s) + '</button>').join('') + '</div>';
    if (k === 'antes' && xs.some(x => x.rec && !x.done)) h += '<p class="small" style="margin:8px 0 0">Las marcadas «Recomendado» las añade la app según el destino y el tiempo que suele hacer. Quita con × las que no te sirvan.</p>';
    h += '</div>'; }
  // Completado: lo hecho sale de su lista y se guarda aquí, también separado en antes de salir y durante el viaje
  if (dn) { h += '<details class="sec tddone bd b6 e3" id="tdDone"' + (ui.tdDoneOpen ? ' open' : '') + '><summary><svg class="ok"><use href="#i-check"/></svg><b>Completado</b><span class="small">' + dn + (dn === 1 ? ' cosa' : ' cosas') + '</span></summary>';
    for (const [k, l] of Object.entries(TPH)) { const xs = all.filter(x => x.done && phOf(x) === k).sort((a, b) => (b.dat || 0) - (a.dat || 0));
      if (xs.length) h += '<h3 class="tdh">' + l + '<span class="small">' + xs.length + '</span></h3><div class="tds">' + xs.map(tdRow).join('') + '</div>'; }
    h += '</details>'; }
  if (t.recOff?.length && !off) h += '<p class="small pie">Has quitado ' + t.recOff.length + (t.recOff.length === 1 ? ' recomendación' : ' recomendaciones') + '. <button class="btn sm" id="recBack">Volver a ponerlas</button></p>';
  // Si estás escribiendo, el formulario no se toca (se borraría el texto y se cerraría el teclado): solo se rehace lo demás
  const f = $('#tdF'), box = f && !off && (f.contains(document.activeElement) || $('#tdI').value) ? document.createElement('div') : null;
  if (box) { box.innerHTML = h + '</div>'; const kids = [...box.firstElementChild.childNodes], k = kids.findIndex(x => x.id === 'tdF');
    for (const x of [...f.parentNode.childNodes]) if (x !== f) x.remove(); f.before(...kids.slice(0, k)); f.after(...kids.slice(k + 1)); }
  else v.innerHTML = h + '</div>';
  renderSync(); $('#tdDone')?.addEventListener('toggle', e => { ui.tdDoneOpen = e.target.open; });
  if (ui.tdFocus) { ui.tdFocus = false; $('#tdI')?.focus(); } }
function addTodo(text, ph) { put('todos', { id: 't' + uid(), text: text.slice(0, 120), ph: ph === 'durante' ? 'durante' : 'antes', who: '', done: false, by: ME || '', at: Date.now() }); }
function todoForm(id) {
  const t = T, x = t.todos.find(y => y.id === id); if (!x) return; const pp = people(t), opts = [...pp, ...(x.who && !pp.includes(x.who) ? [x.who] : [])];
  dF.innerHTML = '<h2>Editar</h2><label class="f">Qué<input id="tdT" required maxlength="120" value="' + esc(x.text) + '"></label>' +
    '<div class="fr"><label class="f">Cuándo<select id="tdW">' + Object.entries(TPH).map(([k, l]) => '<option value="' + k + '"' + (phOf(x) === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
    '<label class="f">Para<select id="tdU"><option value="">Cualquiera</option>' + opts.map(p => '<option value="' + esc(p) + '"' + (x.who === p ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select></label></div>' +
    (pp.length < 2 ? '<p class="small">Para repartir las tareas, escribe los nombres de los viajeros en Viaje → Ajustes.</p>' : '') +
    '<div class="row" style="margin-top:16px"><button class="btn pri" type="submit">Guardar</button><button class="btn" type="button" id="tdX">Cancelar</button><button class="btn" type="button" id="tdDel" style="margin-left:auto;color:var(--tom)">Eliminar</button></div>';
  dF.onsubmit = e => { e.preventDefault(); const v = $('#tdT').value.trim(); if (!v) return; dlg.close(); put('todos', merge3(x, { ...x, text: v.slice(0, 120), ph: $('#tdW').value === phOf(x) ? x.ph : $('#tdW').value, who: $('#tdU').value }, t.todos.find(y => y.id === id))); };
  $('#tdX').onclick = () => dlg.close();
  $('#tdDel').onclick = () => { dlg.close(); if (x.rec) return recDrop(x); drop('todos', x.id); toast('Quitado de la lista', () => put('todos', x)); };
  dlg.showModal(); }

/* ---------- espacio en la nube ---------- */
// El plan gratuito de Firebase guarda hasta 1 GB entre todos los viajes, y la app no puede preguntárselo a Firebase.
// Así que lo calcula: cada viaje suma sus fotos (miniatura y original), billetes y datos, y lo apunta en su ficha («bytes»)
// para que los demás móviles lo sepan sin descargar nada. Es aproximado (Firebase añade algo por documento e índice).
const QUOTA = 1024 ** 3, FULL_EST = 550000, spAsked = new Set();
// En las mismas unidades que Firebase: 1 GB = 1024 MB
const mb = n => n >= QUOTA ? (n / QUOTA).toFixed(2).replace('.', ',') + ' GB' : Math.max(1, Math.round(n / 1048576)) + ' MB';
const pcOf = b => Math.round(b / QUOTA * 100);
function tripBytes(t) {
  let n = 2000 + JSON.stringify(t.stops).length + JSON.stringify(t.todos).length + 600 * (t.stops.length + t.todos.length);
  for (const p of t.photos) n += 3500 + (p.thumb?.length || 0) + (p.arch && p.arch !== 2 ? 0 : (num(p.fz) || FULL_EST) + 3500);
  for (const s of t.stops) for (const d of s.docs || []) n += Math.ceil((num(d.size) || 0) * 4 / 3) + 3500 * (d.n || 1);
  return Math.round(n); }
const cloudUse = () => { const cl = LIST.filter(x => x.where === 'cloud'), kn = cl.filter(x => x.bytes != null); return { n: kn.length, unk: cl.length - kn.length, b: kn.reduce((a, x) => a + x.bytes, 0) }; };
// Se recalcula con los datos ya recibidos del servidor (no con una copia parcial guardada en el móvil)
let spT = 0;
function spaceCheck() { clearTimeout(spT); spT = setTimeout(() => {
  const t = T; if (!t || t.where !== 'cloud' || t.got.meta !== 1 || !t.fresh.stops || !t.fresh.photos) return;
  const n = tripBytes(t); listUp(t.id, { bytes: n });
  if (Math.abs(n - (num(t.bytes) || 0)) > Math.max(5e5, n * .02)) { t.bytes = n; ST().set('trips/' + t.id, { bytes: n }).catch(() => {}); }
  if (ui.view === 'viaje') renderSpace(); }, 2500); }
function spaceNote() {
  const pc = pcOf(cloudUse().b); if (pc < 80) return '';
  return '<div class="note"><span><b style="color:var(--tom)">La nube está al ' + pc + ' %.</b> ' + (pc >= 95 ? 'Si se llena, dejarán de guardarse los cambios.' : 'Queda poco espacio.') + ' Cierra los viajes que ya terminaron.</span><button class="btn sm" data-go="viaje">Ver espacio</button></div>'; }
function renderSpace() {
  const el = $('#spaceCard'); if (!el || !T) return;
  if (!stores.cloud) { el.hidden = true; return; } el.hidden = false;
  for (const x of LIST) if (x.where === 'cloud' && x.bytes == null && x.id !== T.id && !spAsked.has(x.id)) { spAsked.add(x.id);
    stores.cloud.getMeta(x.id).then(m => { if (m && num(m.bytes) != null) { listUp(x.id, { bytes: num(m.bytes) }); if (ui.view === 'viaje') { renderSpace(); renderTrips(); } } }).catch(() => {}); }
  const t = T, u = cloudUse(), pc = pcOf(u.b), mine = LIST.find(x => x.id === t.id)?.bytes, ph = t.photos.filter(keepsOrig), na = t.photos.length - ph.length;
  let h = '<h2>Espacio en la nube</h2><div class="spbar' + (pc >= 95 ? ' bad' : pc >= 80 ? ' warn' : '') + '" role="img" aria-label="' + pc + ' % usado"><i style="width:' + Math.max(1, Math.min(100, u.b / QUOTA * 100)).toFixed(1) + '%"></i></div>' +
    '<p style="margin:0"><b>' + mb(u.b) + ' de 1 GB</b> · ' + pc + ' % (aprox.)</p>' +
    '<p class="small" style="margin:4px 0 0">Es el límite gratuito de Firebase para todos los viajes juntos' + (u.n ? ' (aquí se ' + (u.n === 1 ? 'cuenta el viaje compartido' : 'suman los ' + u.n + ' viajes compartidos') + ' de este móvil)' : '') + '. Si se llena, dejan de guardarse los cambios. Lo que más ocupa son las fotos.' + (u.unk ? ' ' + u.unk + (u.unk === 1 ? ' viaje aún no está calculado: ábrelo una vez.' : ' viajes aún no están calculados: ábrelos una vez.') : '') + '</p>';
  if (t.where !== 'cloud') h += '<p class="small">«' + esc(t.name) + '» está solo en este móvil: no ocupa espacio en la nube.</p>';
  else h += '<p style="margin:12px 0 0">«' + esc(t.name) + '»: <b>' + (mine != null ? mb(mine) : 'calculando…') + '</b> · ' + t.photos.length + (t.photos.length === 1 ? ' foto' : ' fotos') + (na ? ' (' + na + ' en tamaño recuerdo)' : '') + '</p>' +
    (ph.length ? '<div class="row"><button class="btn" id="arch">' + (t.closed ? 'Pasar las fotos nuevas a tamaño recuerdo…' : 'Cerrar el viaje…') + '</button><span class="small">libera unos ' + mb(ph.reduce((a, p) => a + (num(p.fz) || FULL_EST), 0) * .55) + '</span></div>' : '');
  el.innerHTML = h; }
/* ---------- album ---------- */
function albumGroups(t) {
  const g = new Map(), ds = tripDays(t);
  for (const d of ds) g.set(d, []);
  for (const p of sortPhotos(t.photos)) { const k = p.date || ''; if (!g.has(k)) g.set(k, []); g.get(k).push(p); }
  const keys = [...g.keys()].filter(k => g.get(k).length).sort((a, b) => { const ia = ds.indexOf(a), ib = ds.indexOf(b); if (!a) return 1; if (!b) return -1; if (ia >= 0 && ib >= 0) return ia - ib; if (ia >= 0) return -1; if (ib >= 0) return 1; return a.localeCompare(b); });
  return keys.map(k => [k, g.get(k)]); }
function dayOptions(t, sel, withAuto) {
  return (withAuto ? '<option value="auto"' + (sel === 'auto' ? ' selected' : '') + '>Según la fecha de la foto</option>' : '') +
    tripDays(t).map(d => '<option value="' + d + '"' + (sel === d ? ' selected' : '') + '>Día ' + dayN(t, d) + ' · ' + esc(longD(d)) + '</option>').join('') +
    (sel && sel !== 'auto' && !inTrip(t, sel) ? '<option value="' + esc(sel) + '" selected>' + esc(longD(sel)) + '</option>' : '') +
    (withAuto ? '' : '<option value=""' + (!sel ? ' selected' : '') + '>Sin día</option>'); }
function renderAlbum() {
  const t = T, v = $('#v-album'), gs = albumGroups(t), n = t.photos.length, who = new Set(t.photos.map(p => p.by).filter(Boolean));
  let h = '<div class="wrap bds">' + cab('album', 'Álbum', n + (n === 1 ? ' foto' : ' fotos') + (who.size ? ' de ' + who.size + (who.size === 1 ? ' persona' : ' personas') : '')) +
    '<div class="fte"><div class="row sub"><label class="small" for="upDay">Colocar en</label><select class="inp" id="upDay">' + dayOptions(t, ui.upDay, true) + '</select>' +
    '<label class="btn pri up"><svg><use href="#i-up"/></svg>Subir fotos<input class="vh" type="file" accept="image/*" multiple data-upday="sel"></label></div><p class="small" id="upSt"></p>';
  const rr = range(t), orig = t.photos.filter(keepsOrig).length;
  if (!t.sample && orig && rr && today() > rr[1]) h += '<div class="note"><span><b>' + (t.closed ? 'Hay ' + orig + (orig === 1 ? ' foto nueva' : ' fotos nuevas') + ' en tamaño original.' : '¿Ya habéis vuelto?') + '</b> ' + (t.closed ? 'Pásalas también a tamaño recuerdo para que ocupen menos.' : 'Cierra el viaje: descargas los originales y en la app las fotos se quedan en tamaño recuerdo, ocupando la mitad. Todo lo demás sigue igual.') + '</span><button class="btn sm" id="closeGo">' + (t.closed ? 'Reducir' : 'Cerrar el viaje') + '</button></div>';
  else if (t.closed) h += '<p class="small" style="margin:4px 0 0">Viaje cerrado el ' + esc(longD(t.closed)) + ': las fotos están en tamaño recuerdo.</p>';
  const nw = noNet() && t.sync?.fotos; if (nw) h += '<div class="note"><span><b>' + nPh(nw) + ' esperando conexión.</b> ' + (nw === 1 ? 'Está guardada en este móvil y se subirá sola' : 'Están guardadas en este móvil y se subirán solas') + ' cuando haya cobertura y tengas la app abierta.</span></div>';
  if (t.where === 'cloud') h += spaceNote();
  if (t.where === 'local' && !t.sample) h += '<div class="note"><span>Este viaje está solo en este móvil. <b>Compártelo</b> para que los demás vean y suban fotos.</span><button class="btn sm" data-go="viaje">Compartir</button></div>';
  h += '</div>'; if (!n) h += '<div class="bd b2 e1"><div class="empty"><h2>Aún no hay fotos</h2><p>Sube las primeras: cada foto se coloca en el día del viaje en que se hizo.</p></div></div>';
  h += '<div class="albd">' + gs.map(([d, ps], i) => '<div class="bd b' + i % 5 + ' e' + i % 4 + '"><h3>' + (!d ? 'Sin día' : inTrip(t, d) ? 'Día ' + dayN(t, d) : esc(shortD(d))) + '<span>' + (d ? esc(longD(d)) + ' · ' : '') + ps.length + '</span></h3><div class="alb">' +
    ps.map((p, j) => '<button data-ph="' + j + '" data-phday="' + (d || 'none') + '" aria-label="Ver foto"><img loading="lazy" decoding="async" alt="' + esc(p.caption || 'Foto') + '" src="' + esc(imgSrc(p.thumb)) + '"></button>').join('') + '</div></div>').join('') + '</div><div class="bd b6 e3"><div class="row"><button class="btn" data-book="1"><svg><use href="#i-book"/></svg>Libro del viaje</button>' + (n ? '<button class="btn" data-dl="zip"><svg><use href="#i-down"/></svg>Descargar todas</button>' : '') + '</div>';
  if (gs.some(([d]) => !d)) h += '<p class="small">Las fotos «Sin día» no tenían fecha (pasa con las que llegan por WhatsApp). Ábrelas para elegir su día.</p>';
  v.innerHTML = h + '</div></div>'; renderSync(); }
async function exifDate(f) {
  try { const b = new DataView(await f.slice(0, 196608).arrayBuffer()); if (b.getUint16(0) !== 0xFFD8) return {};
    let o = 2; while (o < b.byteLength - 4) { const mkr = b.getUint16(o), len = b.getUint16(o + 2);
      if (mkr === 0xFFE1 && b.getUint32(o + 4) === 0x45786966) { const t = o + 10, le = b.getUint16(t) === 0x4949, u16 = p => b.getUint16(p, le), u32 = p => b.getUint32(p, le);
        const ifd = (st, tag) => { const n = u16(st); for (let i = 0; i < n; i++) { const e = st + 2 + i * 12; if (u16(e) === tag) return e; } return -1; };
        const i0 = t + u32(t + 4), ex = ifd(i0, 0x8769); let d = ex >= 0 ? ifd(t + u32(ex + 8), 0x9003) : -1; if (d < 0) d = ifd(i0, 0x0132); if (d < 0) return {};
        const q = t + u32(d + 8); let s = ''; for (let i = 0; i < 16; i++) s += String.fromCharCode(b.getUint8(q + i));
        const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/.exec(s); return m ? { date: m[1] + '-' + m[2] + '-' + m[3], time: m[4] + ':' + m[5] } : {}; }
      if ((mkr & 0xFF00) !== 0xFF00) break; o += 2 + len; } } catch {}
  return {}; }
// La foto abierta ocupa mucha memoria (unos 50 MB cada una): se abre una vez, se usa y se suelta, para poder subir muchas seguidas
async function decode(f) {
  try { const im = await createImageBitmap(f, { imageOrientation: 'from-image' }); return { im, free: () => im.close?.() }; } catch {}
  const u = URL.createObjectURL(f), free = () => URL.revokeObjectURL(u);
  try { return { im: await new Promise((ok, ko) => { const x = new Image(); x.onload = () => ok(x); x.onerror = ko; x.src = u; }), free }; } catch (e) { free(); throw e; } }
async function shrink(f, max, q) { const D = f.im ? f : await decode(f); try { return await shrinkIm(D.im, max, q); } finally { if (D !== f) D.free(); } }
async function shrinkIm(im, max, q) {
  const W = im.width, H = im.height, k = Math.min(1, max / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); c.width = c.height = 0; if (!blob) throw new Error('img'); return { blob, w, h }; }
const toData = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); });
async function uploadPhotos(files, forced) {
  const t = T; if (!t) return;
  if (!ME) await askName();
  if (t.where === 'cloud' && pcOf(cloudUse().b) >= 95) toast('Casi no queda espacio en la nube: cierra algún viaje terminado (Viaje → Espacio en la nube)');
  files = [...files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name));
  let ok = 0, i = 0, noDay = 0, outside = 0; const st = () => $('#upSt');
  for (const f of files) { i++; if (st()) st().innerHTML = '<span class="spin"></span> Subiendo ' + i + ' de ' + files.length + '…';
    let D = null; try {
      const ex = await exifDate(f); D = await decode(f);
      let d = forced || '';
      if (!d) { d = ex.date || ''; if (!d) { const lm = ymd(new Date(f.lastModified || Date.now())); if (inTrip(t, lm)) d = lm; } }
      if (!d) noDay++; else if (!inTrip(t, d)) outside++;
      const th = await shrink(D, 360, .72), thumb = await toData(th.blob);
      let dim = 1600, q = .82, full = '', r;
      for (let k = 0; k < 6; k++) { r = await shrink(D, dim, q); full = await toData(r.blob); if (full.length < 900000) break; dim = Math.round(dim * .82); q = Math.max(.55, q - .06); }
      if (full.length >= 900000) throw new Error('big');
      const p = { id: 'p' + uid(), by: ME || '', date: d, time: ex.time || '', at: Date.now(), caption: '', w: r.w, h: r.h, fz: full.length, thumb };
      fullKeep(p.id, full);
      t.where && stores[t.where].set('trips/' + t.id + '/full/' + p.id, { data: full }).catch(wErr);
      if (T === t) put('photos', p); else stores[t.where].set('trips/' + t.id + '/photos/' + p.id, p).catch(wErr); // aunque hayas abierto otro viaje, la foto va al suyo
      ok++;
    } catch (e) { console.warn(e); toast('No se pudo subir «' + f.name + '»'); } finally { D?.free(); } }
  const msg = (ok ? (T === t && noNet() ? (ok === 1 ? '1 foto guardada: se subirá' : ok + ' fotos guardadas: se subirán') + ' al volver la conexión' : ok === 1 ? '1 foto subida' : ok + ' fotos subidas') : '') + (noDay ? ' · ' + noDay + ' sin fecha: ábrelas para elegir el día' : '') + (outside ? ' · ' + outside + ' de fuera de las fechas del viaje' : '');
  setTimeout(() => { if (st()) st().textContent = msg; if (msg) toast(msg.replace(/^ · /, '')); }, 60); }
const fullCache = new Map(); // las últimas 60 fotos grandes vistas (más llenarían la memoria del móvil)
function fullKeep(id, s) { fullCache.delete(id); fullCache.set(id, s); if (fullCache.size > 60) fullCache.delete(fullCache.keys().next().value); }
async function fullOf(p) {
  if (fullCache.has(p.id)) return fullCache.get(p.id);
  if (p.arch && p.arch !== 2) return imgSrc(p.thumb); // archivada en una versión antigua: solo queda la miniatura
  const d = await ST().getFull(T.id, p.id).catch(() => null); const s = imgSrc(d?.data) || imgSrc(p.thumb);
  if (d?.data) fullKeep(p.id, s); return s; }
// La foto original para el zip: '' si en la base de datos no está (nunca llegó a subirse); da error si no se ha podido descargar.
async function origOf(t, p) {
  if (fullCache.has(p.id)) return fullCache.get(p.id);
  const d = await Promise.race([stores[t.where].getFull(t.id, p.id), new Promise((_, ko) => setTimeout(() => ko(new Error('sin respuesta')), 25000))]);
  const s = imgSrc(d?.data); if (s) fullKeep(p.id, s); return s; }
const zipOk = new Map(); let onZip = null; // viaje → fotos que iban en el último zip completo; onZip avisa al diálogo «Cerrar el viaje»
let lbList = [], lbI = 0, lbT = 0;
function openLb(list, i) {
  lbList = list; lbI = i; const s = $('#lbs');
  s.innerHTML = lbList.map((p, j) => '<figure><img alt="' + esc(p.caption || 'Foto ' + (j + 1)) + '" src="' + esc(fullCache.get(p.id) || imgSrc(p.thumb)) + '" decoding="async"></figure>').join('');
  $('#lb').showModal(); s.scrollLeft = i * s.clientWidth; lbInfo(); }
function lbLoad() { for (const j of [lbI, lbI + 1, lbI - 1]) { const p = lbList[j]; if (!p) continue; fullOf(p).then(src => { const im = $('#lbs').children[j]?.firstChild; if (im && src && im.getAttribute('src') !== src) im.src = src; }); } }
function lbInfo() {
  const p = lbList[lbI]; if (!p) return; const t = T;
  $('#lbN').textContent = (lbI + 1) + ' de ' + lbList.length;
  $('#lbI').innerHTML = '<div><b>' + esc(p.by || 'Alguien') + '</b>' + (p.time ? ' · ' + esc(p.time) : '') + '</div>' +
    '<div class="row" style="margin-top:6px"><label for="lbDay">Día</label><select id="lbDay">' + dayOptions(t, p.date || '', false) + '</select></div>' +
    '<input id="lbC" maxlength="200" placeholder="Añade un pie de foto" value="' + esc(p.caption || '') + '">' +
    (p.arch === 2 ? '<p class="small" style="margin:0">Foto en tamaño recuerdo (el viaje se cerró): el original está en el zip que se descargó al cerrarlo.</p>' : p.arch ? '<p class="small" style="margin:0">Foto archivada: aquí se ve en tamaño pequeño; el original está en el zip que se descargó al archivar.</p>' : '') +
    '<div class="row"><button class="btn sm" id="lbD"><svg><use href="#i-down"/></svg>Descargar</button><button class="btn sm" id="lbDel">Borrar foto</button></div>';
  lbLoad(); }

/* ---------- billetes y reservas ---------- */
// Cada documento (PDF o foto) va troceado en «full/{id}_{n}» porque un documento de Firestore no puede pasar de 1 MB.
// En un viaje compartido, al abrirlo con conexión se guarda una copia en este móvil (Cache API) para abrirlo sin conexión.
const DCH = 900000, DOCC = 'cdv-docs-v1', docMem = new Map();
const kb = n => n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' KB' : (n / 1e6).toFixed(1).replace('.', ',') + ' MB';
const docKey = (tid, d) => location.pathname.replace(/[^/]*$/, '') + '__doc/' + tid + '/' + d.id;
const hasCaches = () => { try { return !!window.caches && isSecureContext; } catch { return false; } };
const b64Blob = s => { const i = s.indexOf(','), mt = /^data:([^;,]+)/.exec(s)?.[1] || 'application/octet-stream', bin = atob(s.slice(i + 1)), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); return new Blob([u], { type: mt }); };
async function docCacheGet(tid, d) { if (!hasCaches()) return null; try { const r = await (await caches.open(DOCC)).match(docKey(tid, d)); return r ? await r.blob() : null; } catch { return null; } }
async function docCachePut(tid, d, b) { if (!hasCaches()) return; try { await (await caches.open(DOCC)).put(docKey(tid, d), new Response(b, { headers: { 'content-type': d.type } })); } catch (e) { console.warn(e); } }
async function docCacheDrop(tid, d) { if (!hasCaches()) return; try { const c = await caches.open(DOCC); if (d) await c.delete(docKey(tid, d)); else for (const k of await c.keys()) if (k.url.includes('/__doc/' + tid + '/')) await c.delete(k); } catch {} }
async function docFetch(t, d) {
  const parts = []; for (let i = 0; i < (d.n || 1); i++) { const x = await stores[t.where].getFull(t.id, d.id + '_' + i); if (typeof x?.data !== 'string') throw new Error('falta'); parts.push(x.data); }
  const b = b64Blob(parts.join('')); if (t.where === 'cloud') await docCachePut(t.id, d, b); return b; }
async function docBlob(t, d) {
  const k = t.id + '/' + d.id; if (docMem.has(k)) return docMem.get(k);
  const b = (t.where === 'cloud' && await docCacheGet(t.id, d)) || await docFetch(t, d);
  if (docMem.size > 4) docMem.clear(); docMem.set(k, b); return b; }
async function docFromFile(f) {
  const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name), img = /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name);
  if (!pdf && !img) throw new Error('tipo');
  let data;
  if (pdf) { if (f.size > 6e6) throw new Error('grande'); data = (await toData(f)).replace(/^data:[^,]*,/, 'data:application/pdf;base64,'); }
  else { let r, dim = 2200, q = .86; for (let k = 0; k < 5; k++) { r = await shrink(f, dim, q); if (r.blob.size < 2.4e6) break; dim = Math.round(dim * .8); q = Math.max(.6, q - .08); } data = await toData(r.blob); }
  const d = { id: 'd' + uid(), name: f.name.replace(/\.[^.]+$/, '').trim().slice(0, 80) || 'Documento', type: pdf ? 'application/pdf' : 'image/jpeg', size: Math.round((data.length - data.indexOf(',') - 1) * .75), n: Math.ceil(data.length / DCH), by: ME || '', at: Date.now() };
  return { d, data }; }
function docSave(t, d, data) {
  for (let i = 0; i < d.n; i++) stores[t.where].set('trips/' + t.id + '/full/' + d.id + '_' + i, { data: data.slice(i * DCH, (i + 1) * DCH) }).catch(wErr);
  const b = b64Blob(data); docMem.set(t.id + '/' + d.id, b); if (t.where === 'cloud') docCachePut(t.id, d, b); }
function docsDrop(t, docs) {
  for (const d of docs || []) { for (let i = 0; i < (d.n || 1); i++) stores[t.where]?.del('trips/' + t.id + '/full/' + d.id + '_' + i).catch(() => {});
    docMem.delete(t.id + '/' + d.id); docCacheDrop(t.id, d); } }
// Descarga en segundo plano los documentos que aún no están en este móvil
let pfT = 0; const pfDone = new Set();
function prefetchDocs() { clearTimeout(pfT); pfT = setTimeout(async () => {
  const t = T; if (!t || t.where !== 'cloud' || !navigator.onLine || !hasCaches()) return;
  for (const s of t.stops) for (const d of s.docs || []) { const k = t.id + '/' + d.id; if (pfDone.has(k)) continue;
    if (T !== t || !navigator.onLine) return;
    try { if (!await docCacheGet(t.id, d)) await docFetch(t, d); pfDone.add(k); } catch (e) { console.warn('doc', d.name, e); } } }, 1500); }
addEventListener('online', () => prefetchDocs());
const docBtns = s => (s.docs || []).map((d, i) => '<button type="button" class="dchip" data-doc="' + esc(s.id) + '|' + i + '"><svg><use href="#i-doc"/></svg><span>' + esc(d.name) + '</span></button>').join('');
let dv = { list: [], i: 0, url: '' };
// Los PDF se ven dentro de la app con PDF.js (va en lib/, así que funciona también sin conexión).
// Si no se puede, se usa el visor del navegador o «Abrir en otra app» (el menú de compartir del móvil).
let pdfLib = null;
const pdfjs = () => pdfLib ||= import('./lib/pdf.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.js', import.meta.url).href; return m; }).catch(e => { pdfLib = null; throw e; });
const ZOOMS = [1, 1.5, 2, 3];
function pdfClean() { const v = dv.pv; dv.pv = null; if (!v) return; v.obs?.disconnect(); for (const t of v.tasks.values()) try { t.cancel(); } catch {} v.doc?.destroy?.().catch?.(() => {}); }
async function pdfShow(B, b, d) {
  const m = await pdfjs(), data = new Uint8Array(await b.arrayBuffer());
  const doc = await m.getDocument({ data, isEvalSupported: false, enableXfa: false }).promise;
  if (dv.list[dv.i] !== d || !$('#docv').open) { doc.destroy(); return false; }
  const n = Math.min(doc.numPages, 80), pages = [];
  for (let i = 1; i <= n; i++) pages.push(await doc.getPage(i));
  if (dv.list[dv.i] !== d || !$('#docv').open || dv.late === d) { doc.destroy(); return false; }
  pdfClean(); const v = dv.pv = { doc, pages, z: 0, tasks: new Map(), obs: null };
  B.innerHTML = '<div class="pdfv" id="pdfv">' + pages.map((p, i) => { const w = p.getViewport({ scale: 1 }); return '<div class="pg" data-pg="' + i + '" style="aspect-ratio:' + w.width.toFixed(1) + '/' + w.height.toFixed(1) + '"><canvas></canvas></div>'; }).join('') +
    (doc.numPages > n ? '<p class="dvm">Se muestran las ' + n + ' primeras páginas de ' + doc.numPages + '. Para ver el resto, «Abrir en otra app».</p>' : '') + '</div>';
  const box = $('#pdfv');
  v.obs = new IntersectionObserver(es => { for (const e of es) { const el = e.target; if (e.isIntersecting) pdfPage(v, el); else if (el.dataset.z) { v.tasks.get(el)?.cancel(); const c = el.firstChild; c.width = c.height = 0; delete el.dataset.z; } } }, { root: box, rootMargin: '600px 0px' });
  pdfZoom(0); box.querySelectorAll('.pg').forEach(el => v.obs.observe(el));
  return true; }
// Cada página se dibuja a la resolución de la pantalla (nítida para leer o escanear un código QR), solo mientras está a la vista
function pdfPage(v, el) {
  if (dv.pv !== v || +el.dataset.z === v.z) return;
  const p = v.pages[+el.dataset.pg], c = el.firstChild, w1 = p.getViewport({ scale: 1 }), cssW = el.getBoundingClientRect().width || 300;
  let sc = cssW * Math.min(3, devicePixelRatio || 1) / w1.width; const px = w1.width * w1.height * sc * sc; if (px > 16e6) sc *= Math.sqrt(16e6 / px);
  const vp = p.getViewport({ scale: sc }); v.tasks.get(el)?.cancel();
  const z = v.z, cv = document.createElement('canvas'); cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
  const t = p.render({ canvas: cv, viewport: vp }); v.tasks.set(el, t); el.dataset.z = z;
  t.promise.then(() => { if (dv.pv === v && v.tasks.get(el) === t) { el.replaceChildren(cv); v.tasks.delete(el); } })
    .catch(e => { if (e?.name !== 'RenderingCancelledException') { console.warn(e); delete el.dataset.z; } }); }
function pdfZoom(step) {
  const v = dv.pv, box = $('#pdfv'); if (!v || !box) return;
  const i = Math.max(0, Math.min(ZOOMS.length - 1, (v.zi || 0) + step)); v.zi = i; v.z = ZOOMS[i];
  const fy = box.scrollHeight ? (box.scrollTop + box.clientHeight / 2) / box.scrollHeight : 0, fx = box.scrollWidth ? (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth : 0;
  const base = Math.min(box.clientWidth - 24, 900);
  box.querySelectorAll('.pg').forEach(el => { el.style.width = Math.round(base * v.z) + 'px'; });
  if (step) { box.scrollTop = fy * box.scrollHeight - box.clientHeight / 2; box.scrollLeft = fx * box.scrollWidth - box.clientWidth / 2; }
  box.querySelectorAll('.pg').forEach(el => { const r = el.getBoundingClientRect(), br = box.getBoundingClientRect(); if (r.bottom > br.top - 600 && r.top < br.bottom + 600) pdfPage(v, el); });
  const zl = $('#dvZl'); if (zl) zl.textContent = Math.round(v.z * 100) + ' %';
  const a = $('[data-dvz="-1"]'), b2 = $('[data-dvz="1"]'); if (a) a.disabled = i === 0; if (b2) b2.disabled = i === ZOOMS.length - 1; }
async function openDoc(list, i) {
  const d = list[i], t = T, dl = $('#docv'); if (!d) return;
  dv.list = list; dv.i = i; if (!dl.open) dl.showModal();
  $('#dvN').textContent = d.name + (list.length > 1 ? ' · ' + (i + 1) + ' de ' + list.length : '');
  $('#dvP').hidden = $('#dvNx').hidden = list.length < 2;
  const B = $('#dvB'); pdfClean(); dv.late = null; B.innerHTML = '<p class="dvm"><span class="spin"></span> Abriendo…</p>'; $('#dvA').innerHTML = '';
  if (dv.url) { URL.revokeObjectURL(dv.url); dv.url = ''; }
  let b; try { b = await docBlob(t, d); } catch (e) { console.warn(e); if (dv.list[dv.i] === d) B.innerHTML = '<p class="dvm">' + (navigator.onLine ? 'No se pudo abrir el documento. Si se acaba de subir desde otro móvil, espera a que termine de sincronizar.' : 'Este documento aún no se ha guardado en este móvil. Abre el viaje una vez con conexión y después estará disponible sin ella.') + '</p>'; return; }
  if (dv.list[dv.i] !== d || !dl.open) return;
  dv.url = URL.createObjectURL(b); const pdf = d.type === 'application/pdf', u = esc(dv.url);
  // «Abrir en otra app» usa el menú de compartir del móvil: abre el PDF en su visor (Archivos, Drive, Libros…), también sin conexión
  dv.file = new File([b], fname(d.name) + (pdf ? '.pdf' : '.jpg'), { type: d.type }); let sh = false; try { sh = !!navigator.canShare?.({ files: [dv.file] }); } catch {}
  let inApp = !pdf;
  if (pdf) { try { inApp = await Promise.race([pdfShow(B, b, d), new Promise((_, no) => setTimeout(() => { dv.late = d; no(new Error('lento')); }, 15000))]); if (dv.list[dv.i] !== d || !dl.open) return; } catch (e) { console.warn('pdf', e); inApp = false; } }
  if (dv.list[dv.i] !== d || !dl.open) return;
  if (!pdf) B.innerHTML = '<div class="dvi"><img alt="' + esc(d.name) + '" src="' + u + '"></div>';
  else if (!inApp) { const pv = navigator.pdfViewerEnabled; B.innerHTML = pv ? '<iframe title="' + esc(d.name) + '" src="' + u + '"></iframe>' : '<div class="dvm"><svg class="dvic"><use href="#i-doc"/></svg><p><b>' + esc(d.name) + '.pdf</b><br>' + kb(d.size) + '</p>' +
      (sh ? '<button class="btn pri" data-dvs>Abrir en otra app</button>' : '<a class="btn pri" target="_blank" rel="noopener" href="' + u + '">Abrir PDF</a>') + '</div>'; }
  $('#dvA').innerHTML = (pdf && inApp ? '<span class="dvz"><button class="btn sm" data-dvz="-1" aria-label="Alejar">−</button><span id="dvZl">100 %</span><button class="btn sm" data-dvz="1" aria-label="Acercar">+</button></span>' : '') +
    (sh ? '<button class="btn sm" data-dvs>Abrir en otra app</button>' : pdf ? '<a class="btn sm" target="_blank" rel="noopener" href="' + u + '">Abrir aparte</a>' : '') +
    '<button class="btn sm" id="dvD"><svg><use href="#i-down"/></svg>Descargar</button><span class="small">' + esc(['Guardado en la app' + (t.where === 'cloud' ? ', también sin conexión' : ''), d.by ? 'subido por ' + d.by : '', kb(d.size)].filter(Boolean).join(' · ')) + '</span>';
  if (pdf && inApp) pdfZoom(0); }
async function dvShare() { try { await navigator.share({ files: [dv.file], title: dv.list[dv.i]?.name }); } catch (e) { if (e?.name !== 'AbortError') toast('No se pudo abrir con otra app; prueba «Descargar»'); } }

/* ---------- forms ---------- */
const dlg = $('#dlg'), dF = $('#dlgF');
let geoLast = 0;
async function geoSearch(q) {
  const w = 1100 - (Date.now() - geoLast); if (w > 0) await new Promise(r => setTimeout(r, w)); geoLast = Date.now();
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=es&q=' + encodeURIComponent(q), { signal: tOut(20000) });
  if (!r.ok) throw new Error('geo');
  return (await r.json()).map(x => ({ name: String(x.display_name || ''), lat: Math.round(+x.lat * 1e5) / 1e5, lon: Math.round(+x.lon * 1e5) / 1e5 })).filter(x => isFinite(x.lat) && isFinite(x.lon)); }
async function locateAll() {
  const t = T, todo = t.stops.filter(s => s.lat == null); if (!todo.length) { ui.locating = null; return; }
  const b = $('#geoGo'); let n = 0, i = 0; ui.locating = t.id;
  for (const s of todo) { if (T !== t) break; i++; if (b) { b.disabled = true; b.textContent = 'Buscando ' + i + ' de ' + todo.length + '…'; }
    try { let r = await geoSearch([s.title, s.address, s.city].filter(Boolean).join(', '));
      if (!r.length && s.address) r = await geoSearch([s.address, s.city].filter(Boolean).join(', '));
      if (!r.length && s.city) r = await geoSearch(s.city);
      const c = t.stops.find(x => x.id === s.id); // como esté ahora: puede haber cambiado mientras se buscaba
      if (r.length && T === t && c && c.lat == null) { put('stops', { ...c, lat: r[0].lat, lon: r[0].lon }); n++; } } catch { toast('Sin conexión con el buscador de mapas'); break; } }
  ui.locating = null; if (T !== t) return; toast(n + ' de ' + todo.length + ' paradas ubicadas' + (n < todo.length ? '; sitúa el resto tocando el mapa' : '')); drawMap(true); setTimeout(recMaybe, 4500); }
function stopForm(id, draft) {
  const t = T, s = draft || t.stops.find(x => x.id === id) || { id: null, date: ui.day && ui.day !== 'none' ? ui.day : tripDays(t).slice(-1)[0] || today(), time: '', title: '', city: '', address: '', type: 'visita', lat: null, lon: null, notes: '', ref: '' };
  dF.innerHTML = '<h2>' + (s.id ? 'Editar parada' : 'Nueva parada') + '</h2>' +
    '<label class="f">Qué<input id="fT" required value="' + esc(s.title) + '" placeholder="Museo, vuelo, hotel…"></label>' +
    '<div class="fr"><label class="f">Fecha<input id="fD" type="date" value="' + esc(s.date) + '"></label><label class="f">Tipo<select id="fY">' + Object.entries(TYPES).map(([k, v]) => '<option value="' + k + '"' + (s.type === k ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></label></div>' +
    '<div class="fr fr2"><label class="f">Empieza<input id="fH" type="time" value="' + esc(s.time) + '"></label><label class="f">Termina <small>(opcional)</small><input id="fE" type="time" value="' + esc(endOf(s) ? s.end : '') + '"></label></div>' +
    '<p class="small" style="margin:2px 0 0" id="fEh">En un vuelo, tren o bus, «Termina» es la hora de llegada. Si la dejas vacía, la app calcula una aproximada (~) con la parada siguiente.</p>' +
    '<div class="fr"><label class="f">Ciudad<input id="fC" value="' + esc(s.city) + '"></label><label class="f">Dirección<input id="fA" value="' + esc(s.address) + '"></label></div>' +
    '<label class="f">Ubicación</label><div class="row" style="margin-top:4px"><button class="btn sm" type="button" id="fFind">Buscar por nombre</button><button class="btn sm" type="button" id="fPick"><svg><use href="#i-otro"/></svg>Tocar en el mapa</button><span class="small" id="fLoc">' + (s.lat != null ? s.lat + ', ' + s.lon : 'Sin ubicar') + '</span></div><ul class="res" id="fRes" hidden></ul>' +
    '<div class="fr"><label class="f">Latitud<input id="fLa" type="number" step="any" inputmode="decimal" value="' + (s.lat ?? '') + '"></label><label class="f">Longitud<input id="fLo" type="number" step="any" inputmode="decimal" value="' + (s.lon ?? '') + '"></label></div>' +
    '<label class="f">Notas<textarea id="fN" rows="2">' + esc(s.notes) + '</textarea></label><label class="f">Reserva / localizador<input id="fR" value="' + esc(s.ref) + '"></label>' +
    '<span class="f">Billetes y reservas</span><div class="dchips" id="fDocs"></div><div class="row" style="margin-top:6px"><label class="btn sm up"><svg><use href="#i-doc"/></svg>Adjuntar PDF o foto<input class="vh" type="file" id="fDocI" accept="application/pdf,.pdf,image/*" multiple></label><span class="small" id="fDocS"></span></div>' +
    '<p class="small" style="margin:4px 0 0">Tarjetas de embarque, entradas, reservas… Las verán tus acompañantes y se abren también sin conexión.</p>' +
    '<div class="row" style="margin-top:16px"><button class="btn pri" type="submit">Guardar</button><button class="btn" type="button" id="fX">Cancelar</button>' + (s.id ? '<button class="btn" type="button" id="fDel" style="margin-left:auto;color:var(--tom)">Eliminar</button>' : '') + '</div>';
  // Documentos: se suben al elegirlos, pero solo quedan en la parada al pulsar Guardar (si se cancela, se borran)
  const base = s._base || s; let docs = [...(s.docs || [])], added = [...(s._added || [])], removed = [], keep = false, saved = false;
  const drawDocs = () => { $('#fDocs').innerHTML = docs.map((d, i) => '<span class="dchip"><button type="button" data-fdoc="' + i + '"><svg><use href="#i-doc"/></svg><span>' + esc(d.name) + '</span></button><button type="button" class="x" data-fdocx="' + i + '" aria-label="Quitar «' + esc(d.name) + '»">×</button></span>').join(''); };
  drawDocs();
  $('#fDocs').onclick = ev => { const o = ev.target.closest('[data-fdoc]'), x = ev.target.closest('[data-fdocx]');
    if (o) openDoc(docs, +o.dataset.fdoc);
    if (x) { const d = docs[+x.dataset.fdocx]; docs = docs.filter(y => y !== d); if (added.includes(d)) { added = added.filter(y => y !== d); docsDrop(t, [d]); } else removed.push(d); drawDocs(); } };
  $('#fDocI').onchange = async ev => { const fs = [...ev.target.files]; ev.target.value = ''; const st = $('#fDocS'); let i = 0;
    for (const f of fs) { i++; st.innerHTML = '<span class="spin"></span> Preparando ' + i + ' de ' + fs.length + '…';
      try { const { d, data } = await docFromFile(f); docSave(t, d, data); docs.push(d); added.push(d); drawDocs(); }
      catch (e) { console.warn(e); toast(e.message === 'grande' ? '«' + f.name + '» pesa más de 6 MB' : e.message === 'tipo' ? '«' + f.name + '» no es un PDF ni una foto' : 'No se pudo adjuntar «' + f.name + '»'); } }
    st.textContent = added.length ? 'Pulsa Guardar para dejarlo en la parada.' : ''; };
  dlg.addEventListener('close', () => { if (saved) docsDrop(t, removed); else if (!keep) docsDrop(t, added); }, { once: true });
  const read = () => ({ ...s, title: $('#fT').value.trim(), date: $('#fD').value, time: $('#fH').value, end: $('#fH').value && $('#fE').value !== $('#fH').value ? $('#fE').value : '', type: $('#fY').value, city: $('#fC').value.trim(), address: $('#fA').value.trim(), lat: num($('#fLa').value), lon: num($('#fLo').value), notes: $('#fN').value.trim(), ref: $('#fR').value.trim(), docs });
  dF.onsubmit = e => { e.preventDefault(); let v = read(); if (!v.title) return; if (v.lat == null || v.lon == null) v.lat = v.lon = null;
    if (!v.id) { v.id = 's' + uid(); v.done = false; }
    const v0 = v; delete v._added; delete v._base; if (!v.docs.length) delete v.docs;
    v = merge3(base, v0, t.stops.find(x => x.id === v0.id));
    saved = true; dlg.close(); put('stops', v); if (v.date && ui.day && ui.day !== v.date) ui.day = v.date; ui.sel = v.lat != null ? v.id : null; render(); drawMap(true); };
  $('#fX').onclick = () => dlg.close();
  $('#fPick').onclick = () => { const v = { ...read(), _added: added, _base: base }; keep = true; dlg.close(); startPick(v); };
  $('#fFind').onclick = async () => { const v = read(), q = [v.title, v.address, v.city].filter(Boolean).join(', '); if (!q) return; const ul = $('#fRes'); ul.hidden = false; ul.innerHTML = '<li class="small" style="padding:8px 12px"><span class="spin"></span> Buscando…</li>';
    try { let r = await geoSearch(q); if (!r.length && v.city) r = await geoSearch(v.city);
      ul.innerHTML = r.length ? r.map((x, i) => '<li><button type="button" data-geo="' + i + '">' + esc(x.name) + '</button></li>').join('') : '<li class="small" style="padding:8px 12px">Sin resultados. Prueba con otro nombre o tócalo en el mapa.</li>';
      ul.onclick = ev => { const b = ev.target.closest('[data-geo]'); if (!b) return; const x = r[+b.dataset.geo]; $('#fLa').value = x.lat; $('#fLo').value = x.lon; $('#fLoc').textContent = x.lat + ', ' + x.lon; ul.hidden = true; };
    } catch { ul.innerHTML = '<li class="small" style="padding:8px 12px">No hay conexión con el buscador de mapas.</li>'; } };
  if (s.id) $('#fDel').onclick = () => { const it = t.stops.find(x => x.id === s.id); let undo = false; dlg.close(); drop('stops', s.id); toast('Parada eliminada', () => { undo = true; put('stops', it); });
    setTimeout(() => { if (!undo) docsDrop(t, it?.docs); }, 6500); };
  dlg.showModal(); }
function askName() {
  return new Promise(ok => {
    dF.innerHTML = '<h2>¿Cómo te llamas?</h2><p class="small">Así los demás sabrán quién sube cada foto y quién hace cada cosa de la lista. Se guarda solo en este móvil.</p><label class="f">Tu nombre<input id="nm" required maxlength="40" value="' + esc(ME) + '" autocomplete="given-name"></label><div class="row" style="margin-top:16px"><button class="btn pri" type="submit">Continuar</button></div>';
    dF.onsubmit = e => { e.preventDefault(); const v = $('#nm').value.trim(); if (!v) return; ME = v; lsSet(LSME, v); dlg.close(); };
    dlg.addEventListener('close', () => ok(ME), { once: true });
    dlg.showModal(); }); }
let tT;
function toast(msg, undo) { const el = $('#toast'); $('#toastT').textContent = msg; const b = $('#toastB'); b.hidden = !undo; b.onclick = () => { undo(); el.hidden = true; }; el.hidden = false; clearTimeout(tT); tT = setTimeout(() => el.hidden = true, undo ? 6000 : 4000); }

/* ---------- import ---------- */
const libs = {};
const loadLib = src => libs[src] ??= new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete libs[src]; ko(new Error('lib')); }; document.head.appendChild(s); });
// Un CSV puede venir en UTF-8 o, si lo guarda Excel en español, en Windows-1252 (con el otro se pierden tildes y eñes)
function txtOf(b) { const u = new Uint8Array(b); if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder('utf-16le').decode(b); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } }
async function readFile(f) {
  const pv = $('#prev'); pv.innerHTML = '<div class="prev"><span class="spin"></span> Leyendo «' + esc(f.name) + '»…</div>';
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  try {
    let r;
    if (ext === 'json') { const j = JSON.parse(await f.text()); if (!j || !Array.isArray(j.stops)) throw new Error('JSON no reconocido');
      const dc = { start: today(), year: new Date().getFullYear() };
      r = { name: String(j.name || 'Viaje'), meta: { people: Array.isArray(j.people) ? j.people.map(String) : [], ...(j.info && typeof j.info === 'object' ? { info: Object.fromEntries(INF.map(([k]) => [k, String(j.info[k] ?? '').slice(0, 500)])) } : {}) }, warn: [],
        stops: j.stops.map(o => { const s = normStop(o, dc); if (s) for (const k of ['legMode', 'retMode']) if (MODES[o[k]]) s[k] = o[k]; return s; }).filter(Boolean),
        diary: (Array.isArray(j.diary) ? j.diary : []).filter(x => okItem(x) && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && typeof x.text === 'string' && x.text.trim()).map(x => ({ id: x.id, date: x.date, by: String(x.by || '').slice(0, 40), text: x.text.slice(0, 4000), at: num(x.at) || Date.now(), up: num(x.up) || Date.now() })),
        todos: (Array.isArray(j.todos) ? j.todos : []).filter(x => x && String(x.text ?? '').trim()).map((x, i) => ({ id: 't' + uid(), text: String(x.text).trim().slice(0, 120), ph: x.ph === 'durante' ? 'durante' : 'antes', who: String(x.who || '').slice(0, 40), done: !!x.done, by: String(x.by || ''), at: num(x.at) || Date.now() + i })) };
      if (Array.isArray(j.exps) && j.exps.length) r.warn.push('Los gastos de la copia no se importan (esta app ya no lleva gastos).'); }
    else { await loadLib('lib/xlsx.full.min.js');
      const wb = ['csv', 'tsv'].includes(ext) ? XLSX.read(txtOf(await f.arrayBuffer()), { type: 'string', raw: true }) : XLSX.read(await f.arrayBuffer(), { type: 'array' });
      r = parseBook(wb); r.wb = wb; r.file = f.name; r.name = r.meta.name || f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '); }
    if (!r.stops.length && !r.todos.length && !(r.sheets?.length > 1)) throw new Error('No encontré filas de itinerario. Revisa los nombres de columna o usa «Preparar mi Excel».');
    showPrev(r); }
  catch (e) { pv.innerHTML = '<div class="prev"><b>No se pudo importar.</b> ' + esc(e.message || 'Formato no válido') + '</div>'; } }
// Lo dudoso, a la vista antes de crear el viaje: filas que no se han leído, fechas y horas que no se entienden
function revisa(r) {
  const xs = [...(r.lost || []).map(x => 'No he leído ' + x), ...(r.odd || [])]; if (!xs.length) return '';
  const li = a => a.map(x => '<li>' + esc(x) + '</li>').join('');
  return '<div class="note pvw"><div><b>Revisa esto en tu archivo</b><ul>' + li(xs.slice(0, 5)) + '</ul>' + (xs.length > 5 ? '<details><summary>Ver ' + (xs.length - 5) + ' más</summary><ul>' + li(xs.slice(5, 60)) + '</ul></details>' : '') + '</div></div>'; }
// Con varias hojas, cuáles se importan. Las ocultas, las descartadas y las de gastos salen sin marcar
function hojas(r) {
  const xs = r.sheets || []; if (xs.length < 2 || xs.every(s => s.on) && xs.filter(s => !s.k).length < 2) return ''; // «Viaje», «Itinerario» y «Lista»: nada que elegir
  return '<fieldset class="pvh"><legend>Hojas del archivo</legend>' + xs.map((s, i) => '<label class="tog"><input type="checkbox" data-hoja="' + i + '"' + (s.on ? ' checked' : '') + '><span>' + esc(s.n) + '<small>' + esc([s.hid ? 'oculta' : '', s.k === 'gastos' ? 'parece de gastos' : s.k === 'datos' ? 'datos del viaje' : '', s.on && s.k !== 'datos' ? s.c + (s.k === 'lista' ? ' para la Lista' : s.c === 1 ? ' parada' : ' paradas') : ''].filter(Boolean).join(' · ')) + '</small></span></label>').join('') + '</fieldset>'; }
const moveDays = (r, k) => { for (const x of r.stops) if (x.date) x.date = addD(x.date, k); for (const x of r.diary || []) { const d = addD(x.date, k); x.id = x.id.replace(x.date, d); x.date = d; } };
function showPrev(r) {
  ui.imp = r; const pv = $('#prev');
  const ds = r.stops.map(x => x.date).filter(Boolean).sort(), noLoc = r.stops.filter(s => s.lat == null).length, nd = r.stops.filter(s => !s.date).length;
  // Lo que ha entendido, día a día, para comprobarlo antes de crear el viaje
  const days = [...new Set(ds)], byDay = days.map((d, i) => { const st = sortStops(r.stops.filter(s => s.date === d));
    return '<li><b>Día ' + (diffD(days[0], d) + 1) + ' · ' + esc(chipD(d)) + ' ' + esc(MO[pd(d).getMonth()]) + '</b>' + (st.find(s => s.city) ? ' · ' + esc(cities(st).join(' → ')) : '') + '<br><span>' + st.map(s => esc((s.time ? s.time + ' ' : '') + s.title)).join(' · ') + '</span></li>'; }).join('');
  pv.innerHTML = '<div class="prev"><b>«' + esc(r.name) + '»</b><ul><li>' + r.stops.length + (r.stops.length === 1 ? ' parada' : ' paradas') + ' del itinerario' + (ds.length ? ' en ' + days.length + (days.length === 1 ? ' día' : ' días') + ', del ' + esc(shortD(ds[0])) + ' al ' + esc(shortD(ds[ds.length - 1])) + ' de ' + pd(ds[ds.length - 1]).getFullYear() : '') + '</li>' +
    (r.lost?.length ? '<li>He leído ' + (r.rows - r.lost.length) + ' de ' + r.rows + ' filas</li>' : '') +
    (nd ? '<li>' + nd + (nd === 1 ? ' parada sin día: irá a «Sin fecha»' : ' paradas sin día: irán a «Sin fecha»') + '</li>' : '') +
    (r.todos.length ? '<li>' + r.todos.length + (r.todos.length === 1 ? ' cosa' : ' cosas') + ' para la Lista: ' + Object.entries(TPH).map(([k, l]) => [r.todos.filter(x => x.ph === k).length, l.toLowerCase()]).filter(x => x[0]).map(x => x[0] + ' ' + x[1]).join(' y ') +
      (r.todos.some(x => x.done) ? ' (' + r.todos.filter(x => x.done).length + (r.todos.filter(x => x.done).length === 1 ? ' ya hecha)' : ' ya hechas)') : '') + '</li>' : '') +
    (noLoc ? '<li>' + noLoc + (noLoc === 1 ? ' parada sin coordenadas: la app la buscará' : ' paradas sin coordenadas: la app las buscará') + ' por su nombre</li>' : '') +
    r.warn.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul>' + revisa(r) + hojas(r) +
    (ds.length ? '<label class="f pvst">' + (r.rel ? 'Tu archivo no trae fechas: ¿qué día empieza el viaje?' : 'Primer día del viaje (cámbialo y se mueven todos los días)') + '<input type="date" id="impStart" value="' + ds[0] + '"></label>' +
      '<details class="pvd"><summary>Ver qué hay cada día' + (r.todos.length ? ' y en la Lista' : '') + '</summary><ul>' + byDay +
      Object.entries(TPH).map(([k, l]) => { const xs = r.todos.filter(x => x.ph === k); return xs.length ? '<li><b>Lista · ' + l + '</b><br><span>' + xs.map(x => esc((x.done ? '✓ ' : '') + x.text + (x.who ? ' (' + x.who + ')' : ''))).join(' · ') + '</span></li>' : ''; }).join('') + '</ul></details>' : '') +
    '<div class="row"><button class="btn pri" data-imp="new"' + (r.stops.length || r.todos.length ? '' : ' disabled') + '>Crear viaje</button>' + (T && !T.sample ? '<button class="btn" data-imp="add">Añadir a «' + esc(T.name) + '»</button>' : '') + '<button class="btn" data-imp="x">Descartar</button></div></div>';
  const st = $('#impStart'); if (st) st.onchange = () => { const v = st.value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v === ds[0]) return;
    const k = diffD(ds[0], v), op = $('.pvd')?.open; moveDays(r, k); r.k = (r.k || 0) + k; showPrev(r); if (op) $('.pvd').open = true; };
  pv.querySelectorAll('[data-hoja]').forEach(c => { c.onchange = () => { const op = $('.pvd')?.open, pick = Object.fromEntries(r.sheets.map((s, i) => [s.n, i === +c.dataset.hoja ? c.checked : s.on])), n = parseBook(r.wb, pick);
    if (r.k) moveDays(n, r.k); n.sheets.forEach((s, i) => { s.k ||= r.sheets[i].k; }); showPrev(Object.assign(n, { wb: r.wb, k: r.k, file: r.file, name: n.meta.name || r.name })); if (op && $('.pvd')) $('.pvd').open = true; pv.querySelector('[data-hoja="' + c.dataset.hoja + '"]')?.focus(); }; }); }
async function applyImport(mode) {
  const r = ui.imp; if (!r) return; ui.imp = null; $('#prev').innerHTML = '';
  if (mode === 'add') { await ST().setMany([...r.stops.map(s => [P('stops', s.id), s]), ...r.todos.map(x => [P('todos', x.id), x])]); if (!T.people.length && r.meta.people) { T.people = r.meta.people; saveMeta(); } }
  else await createTrip({ meta: { name: r.name, people: r.meta.people || [], ...(r.meta.info ? { info: r.meta.info } : {}) }, stops: r.stops, todos: r.todos, diary: r.diary });
  ui.day = null; go('itinerario'); setTimeout(() => drawMap(true), 300);
  toast('Viaje importado: ' + r.stops.length + ' paradas' + (r.todos.length ? ' y ' + r.todos.length + ' cosas en la lista' : ''));
  if (r.stops.some(s => s.lat == null)) { ui.locating = T?.id; setTimeout(locateAll, 800); } }

/* ---------- share / trips / settings ---------- */
const tripLink = id => location.origin + location.pathname + '#/' + id;
async function moveToCloud() {
  if (!stores.cloud || T.where !== 'local') return;
  const t = T, b = $('#shareGo'); if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span> Subiendo el viaje…'; }
  const full = [];
  for (const p of t.photos) { const d = await stores.local.getFull(t.id, p.id).catch(() => null); if (d) full.push([p.id, d]); }
  for (const s of t.stops) for (const dc of s.docs || []) for (let i = 0; i < (dc.n || 1); i++) { const k = dc.id + '_' + i, d = await stores.local.getFull(t.id, k).catch(() => null); if (d) full.push([k, d]); }
  const old = t.id; let sent = null;
  const id = await createTrip({ meta: { ...metaOf(t), sample: false, bytes: null }, stops: t.stops, todos: t.todos, photos: t.photos, diary: t.diary, full, sent: d => { sent = d; } }, 'cloud');
  // La copia de este móvil no se borra hasta que la nube confirma que lo tiene todo. Si solo faltan la lista o el diario (reglas de
  // Firebase sin publicar), el viaje queda compartido y la copia se conserva; si falta algo más, se vuelve a la copia.
  sent?.then(async bad => { if (!bad.length) { await stores.local.deleteTrip(old).catch(() => {}); LIST = LIST.filter(x => x.id !== old); saveList(); if (ui.view === 'viaje') renderTrips(); return; }
    if (bad.every(k => k === 'todos' || k === 'diary')) return;
    const here = T?.id === id; if (here) { unwatch?.(); T = null; } LIST = LIST.filter(x => x.id !== id); saveList(); stores.cloud.deleteTrip(id).catch(() => {}); if (here) { openTrip(old, 'local'); go('viaje'); } toast('No se pudo subir el viaje a la nube. Sigue guardado en este móvil: inténtalo más tarde.'); });
  if (!ME) await askName();
  go('viaje'); toast('Viaje compartido. Envía el enlace a tus acompañantes.'); }
async function shareLink() {
  const url = tripLink(T.id);
  if (navigator.share) { try { await navigator.share({ title: T.name, text: 'Nuestro viaje «' + T.name + '»: itinerario, mapa, lista y fotos', url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Enlace copiado'); } catch { const i = $('#lnk'); i.select(); toast('Copia el enlace seleccionado'); } }
function renderShare() {
  const t = T; let h = '<h2>Compartir con tus acompañantes</h2>';
  if (!stores.cloud) h += '<p style="margin-top:0">Esta copia de la app aún no está conectada a la nube, así que los viajes se guardan solo en este dispositivo.</p><p class="small">Para compartir, quien instaló la app tiene que añadir su configuración de Firebase en <b>config.js</b> (ver README).' + (cloudErr ? ' Error: ' + esc(cloudErr) : '') + '</p>';
  else if (t.where === 'local') h += '<p style="margin-top:0">Sube «' + esc(t.name) + '» a la nube para compartirlo: con el enlace, tus acompañantes verán el itinerario y el mapa, marcarán la lista y subirán fotos al álbum. No necesitan cuenta.</p><button class="btn pri" id="shareGo">Compartir este viaje</button>';
  else h += '<p style="margin-top:0">Cualquiera con este enlace puede ver y editar el viaje, sin crear cuenta. Mándalo solo a tus acompañantes.</p><div class="link"><input id="lnk" readonly value="' + esc(tripLink(t.id)) + '" aria-label="Enlace del viaje"><button class="btn pri" id="shareBtn"><svg><use href="#i-share"/></svg>Enviar</button></div>' +
    '<ol class="steps"><li>Envía el enlace por WhatsApp o correo.</li><li>Al abrirlo, cada uno escribe su nombre y ya está dentro.</li><li>Que lo añadan a la pantalla de inicio para usarlo como una app.</li></ol>';
  $('#shareCard').innerHTML = h; }
function renderDl() {
  const t = T, n = t.photos.length;
  const it = [['book', 'Libro del viaje (PDF)', 'Itinerario, diario y fotos, para imprimir o guardar en PDF'], ['xlsx', 'Excel (.xlsx)', 'Itinerario y lista; se puede volver a importar'], ['ics', 'Calendario (.ics)', 'Cada parada como evento en tu agenda'], ['html', 'Copia sin conexión (.html)', 'Se abre en cualquier navegador, sin internet'], ['json', 'Copia de seguridad (.json)', 'Para pasar el viaje a otra copia de la app']];
  if (n) it.push(['zip', 'Fotos del álbum (.zip)', n + (n === 1 ? ' foto' : ' fotos') + ', ordenadas por día' + (t.photos.some(p => p.arch === 2) ? ' (en tamaño recuerdo: el viaje se cerró)' : t.photos.some(p => p.arch) ? ' (las archivadas, en tamaño pequeño)' : '')]);
  $('#dlCard').innerHTML = '<h2>Descargar el viaje</h2><p class="small" style="margin:0">Para tenerlo aunque no haya conexión, o pasárselo a quien no use la app.</p><div class="dls">' +
    it.map(([k, a, b]) => '<button class="dlb" data-dl="' + k + '"><svg><use href="#i-down"/></svg><span><b>' + a + '</b><small>' + b + '</small></span></button>').join('') + '</div><p class="small" id="dlNote"></p>'; }
function renderSettings() {
  const t = T;
  $('#setCard').innerHTML = '<h2>Ajustes</h2><form id="setF">' +
    '<label class="f">Nombre del viaje<input id="sName" value="' + esc(t.name) + '"></label>' +
    '<label class="f">Viajeros (separados por comas)<input id="sPpl" value="' + esc(t.people.join(', ')) + '" placeholder="Ana, Luis"></label>' +
    '<label class="f">Tu nombre (solo en este móvil)<input id="sMe" value="' + esc(ME) + '"></label>' +
    '<div class="row"><button class="btn pri" type="submit">Guardar ajustes</button></div></form>'; }
function renderAbout() { const el = $('#aboutCard'); if (!el) return;
  el.innerHTML = '<summary><h2>Acerca de la app</h2></summary><p class="small" style="margin-top:0">Mapa y búsqueda de lugares: © <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a>. Rutas a pie y en coche: <a target="_blank" rel="noopener" href="https://routing.openstreetmap.de/about.html">FOSSGIS (OSRM)</a>. Horarios del transporte público: <a target="_blank" rel="noopener" href="https://transitous.org/sources/">Transitous</a>, un servicio de voluntarios (se le puede ayudar con un <a target="_blank" rel="noopener" href="https://transitous.org/donate/">donativo</a>).</p>' +
    '<p class="small">Datos de los países (pestaña Info): fronteras de <a target="_blank" rel="noopener" href="https://github.com/rapideditor/country-coder">country-coder</a>; moneda, prefijo e idioma de <a target="_blank" rel="noopener" href="https://github.com/annexare/Countries">countries-list</a>; enchufes y voltaje: «Data provided and maintained by <a target="_blank" rel="noopener" href="https://plugwise.co">PlugWise</a>» (CC BY 4.0); emergencias de <a target="_blank" rel="noopener" href="https://github.com/fernando-195/emergency-and-helplines-api">emergency-and-helplines-api</a>, revisadas a mano; zonas horarias de la base de datos IANA. Cambio de moneda: <a target="_blank" rel="noopener" href="https://www.exchangerate-api.com">Rates By Exchange Rate API</a>. Tiempo: <a target="_blank" rel="noopener" href="https://open-meteo.com/">Weather data by Open-Meteo.com</a> (CC BY 4.0). Visor de PDF: <a target="_blank" rel="noopener" href="https://mozilla.github.io/pdf.js/">PDF.js</a> de Mozilla (Apache 2.0). Letras: Josefin Sans y Mulish (licencia OFL). Paisajes: dibujados para esta app.</p>' +
    (codeUrl ? '<p class="small">Código abierto de la app y contacto: <a target="_blank" rel="noopener" href="' + esc(codeUrl) + '">' + esc(codeUrl.replace(/^https:\/\//, '')) + '</a></p>' : ''); }
function renderTrips() {
  $('#trips').innerHTML = LIST.slice().sort((a, b) => (b.last || 0) - (a.last || 0)).map(x => '<div class="trip' + (T && x.id === T.id ? ' cur' : '') + '"><div><b>' + esc(x.name || 'Viaje') + '</b><p>' + (x.where === 'cloud' ? 'Compartido' + (x.bytes != null ? ' · ' + mb(x.bytes) : '') : 'Solo en este móvil') + (x.closed ? ' · Recuerdo' : '') + '</p></div>' +
    (T && x.id === T.id ? '<span class="tag">Abierto</span>' : '<button class="btn sm" data-open="' + esc(x.id) + '">Abrir</button>') +
    (x.where === 'cloud' ? '<button class="btn sm" data-forget="' + esc(x.id) + '">Quitar de aquí</button>' : '') + '<button class="btn sm" data-del="' + esc(x.id) + '">' + (x.where === 'cloud' ? 'Borrar para todos' : 'Borrar') + '</button></div>').join('') || '<p class="small">No hay viajes en este dispositivo.</p>'; }
let instEv = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEv = e; if (ui.view === 'viaje') renderInstall(); });
function renderInstall() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  let h = '<h2>Instalar en el móvil</h2>';
  if (standalone) h += '<p style="margin-top:0">Ya la estás usando como app. Funciona sin conexión con lo último que se cargó.</p>';
  else if (instEv) h += '<p style="margin-top:0">Añádela a tu pantalla de inicio para abrirla como una app, también sin conexión.</p><button class="btn pri" id="instGo">Instalar app</button>';
  else if (ios) h += '<p style="margin-top:0">En Safari, pulsa el botón <b>Compartir</b> (el cuadrado con la flecha) y elige <b>Añadir a pantalla de inicio</b>.</p>';
  else h += '<p style="margin-top:0">En el menú del navegador (⋮), elige <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b>.</p>';
  $('#instCard').innerHTML = h; }
function showMissing(kind) {
  $('#tName').textContent = 'Cuaderno de viaje'; $('#tSub').textContent = ''; $('#tProg').innerHTML = ''; $('#sync').hidden = true;
  go('viaje', false);
  $('#shareCard').innerHTML = kind === 'nocloud' ? '<h2>No se puede abrir este viaje</h2><p>Esta copia de la app no está conectada a la nube. Pide el enlace a quien organiza el viaje.</p>' : '<h2>Viaje no encontrado</h2><p>El enlace no corresponde a ningún viaje, o se ha borrado.</p>';
  $('#dlCard').innerHTML = '<h2>¿Empezar uno?</h2><div class="row"><button class="btn pri" id="newTrip2">Viaje nuevo</button><button class="btn" id="sampleTrip2">Ver el ejemplo</button></div>';
  $('#setCard').innerHTML = ''; renderTrips(); renderInstall(); }

/* ---------- export ---------- */
function bookOf(t) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Nombre', t.name], ['Viajeros', (t.people || []).join(', ')]]), 'Viaje');
  const it = XLSX.utils.aoa_to_sheet([['Fecha', 'Hora', 'Hasta', 'Actividad', 'Ciudad', 'Dirección', 'Tipo', 'Latitud', 'Longitud', 'Notas', 'Reserva'], ...sortStops(t.stops).map(s => [s.date, s.time, endOf(s), s.title, s.city, s.address, s.type, s.lat ?? '', s.lon ?? '', s.notes, s.ref])]);
  it['!cols'] = [{ wch: 11 }, { wch: 6 }, { wch: 6 }, { wch: 34 }, { wch: 14 }, { wch: 20 }, { wch: 8 }, { wch: 9 }, { wch: 9 }, { wch: 30 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, it, 'Itinerario');
  const td = t.todos || [];
  if (td.length) { const g = XLSX.utils.aoa_to_sheet([['Cuándo', 'Tarea', 'Para', 'Hecho'], ...td.slice().sort((a, b) => phOf(a).localeCompare(phOf(b)) || (a.at || 0) - (b.at || 0)).map(x => [TPH[phOf(x)], x.text, x.who || '', x.done ? 'sí' : ''])]);
    g['!cols'] = [{ wch: 16 }, { wch: 40 }, { wch: 12 }, { wch: 7 }]; XLSX.utils.book_append_sheet(wb, g, 'Lista'); }
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }); }
/* ---------- preparar mi Excel ---------- */
// Un Excel a medida: todos los días con su fecha y su ciudad, la ida, la vuelta y huecos por rellenar. Al importarlo, los huecos vacíos no cuentan.
const TMODE = { vuelo: ['Avión', 'Vuelo'], tren: ['Tren', 'Tren'], bus: ['Autobús', 'Bus'], coche: ['Coche', 'Coche'], otro: ['Otro', 'Viaje'] };
// o: { from, start, end, mode, cities: [{ name, n (noches) }] } (la última ciudad se queda con las noches que sobran) → [{ d, day, mo, t, c, top }]
function tplRows(o) {
  const N = diffD(o.start, o.end), out = [], at = []; let k = 0; for (const c of o.cities) { at.push(k); k += c.n; }
  const verb = TMODE[o.mode][1], last = o.cities.length - 1;
  for (let i = 0; i <= N; i++) { let j = 0; while (j < last && at[j + 1] <= i) j++;
    const here = o.cities[j].name, move = j > 0 && at[j] === i, d = addD(o.start, i); let top = true;
    const add = (mo, t = '', c = here) => { out.push({ d, day: i, mo, t, c, top }); top = false; };
    if (!i) add('Ida', verb + ' ' + o.from + ' → ' + here);
    add('Mañana', '', move ? o.cities[j - 1].name : here); if (move) add('Traslado'); add('Comida'); add('Tarde');
    if (i === N) add('Vuelta', verb + ' ' + here + ' → ' + o.from);
    else { add('Cena'); if (!i || move) add('Alojamiento'); } }
  return out; }
// SheetJS no escribe colores, listas ni filas fijas, así que este libro se escribe a mano: hojas → [{ name, cols, rows: [[celda]] , fix, dv }]
// celda: texto, número o { v, s } (s: estilo de cellXfs). dv: [rango, 'opción,opción']
async function writeBook(sheets) {
  const x = s => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), HD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/', M = 'xmlns="' + NS + 'spreadsheetml/2006/main"';
  const ss = new Map(); let uses = 0; const si = t => { uses++; if (!ss.has(t)) ss.set(t, ss.size); return ss.get(t); }, z = new JSZip();
  sheets.forEach((h, k) => z.file('xl/worksheets/sheet' + (k + 1) + '.xml', HD + '<worksheet ' + M + '><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView' + (k ? '' : ' tabSelected="1"') + ' workbookViewId="0">' + (h.fix ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' : '') + '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>' +
    h.cols.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols><sheetData>' + h.rows.map((r, i) => '<row r="' + (i + 1) + '">' + r.map((c, j) => { const { v = '', s = 0 } = c && typeof c === 'object' ? c : { v: c }, a = ' r="' + String.fromCharCode(65 + j) + (i + 1) + '" s="' + s + '"';
      return v === '' ? '<c' + a + '/>' : typeof v === 'number' ? '<c' + a + '><v>' + v + '</v></c>' : '<c' + a + ' t="s"><v>' + si(v) + '</v></c>'; }).join('') + '</row>').join('') + '</sheetData>' +
    (h.dv ? '<dataValidations count="' + h.dv.length + '">' + h.dv.map(([q, l]) => '<dataValidation type="list" allowBlank="1" sqref="' + q + '"><formula1>"' + x(l) + '"</formula1></dataValidation>').join('') + '</dataValidations>' : '') + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>'));
  z.file('xl/sharedStrings.xml', HD + '<sst ' + M + ' count="' + uses + '" uniqueCount="' + ss.size + '">' + [...ss.keys()].map(t => '<si><t xml:space="preserve">' + x(t) + '</t></si>').join('') + '</sst>');
  // Estilos: 0 normal, 1 cabecera, 2–17 días (franja de color × primera fila del día × fecha, momento, texto, hora), 18 título, 19 texto con saltos
  const xf = (f, fi, b, n, al = '') => '<xf numFmtId="' + n + '" fontId="' + f + '" fillId="' + fi + '" borderId="' + b + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"' + al + '/></xf>';
  const day = []; for (const b of [0, 1]) for (const t of [0, 1]) day.push(xf(t ? 1 : 3, b ? 3 : 0, t ? 2 : 1, 164, ' horizontal="left"'), xf(3, b ? 3 : 0, t ? 2 : 1, 0), xf(0, b ? 3 : 0, t ? 2 : 1, 0, ' wrapText="1"'), xf(0, b ? 3 : 0, t ? 2 : 1, 20, ' horizontal="center"'));
  const font = (sz, c, bold) => '<font>' + (bold ? '<b/>' : '') + '<sz val="' + sz + '"/><color rgb="FF' + c + '"/><name val="Calibri"/><family val="2"/></font>', fill = c => '<fill><patternFill patternType="solid"><fgColor rgb="FF' + c + '"/><bgColor indexed="64"/></patternFill></fill>', line = (t, w, c) => '<' + t + ' style="' + w + '"><color rgb="FF' + c + '"/></' + t + '>';
  z.file('xl/styles.xml', HD + '<styleSheet ' + M + '><numFmts count="1"><numFmt numFmtId="164" formatCode="[$-C0A]ddd dd/mm/yyyy"/></numFmts><fonts count="5">' + font(11, '0E1430') + font(11, '0E1430', 1) + font(11, 'FFFFFF', 1) + font(11, '596181') + font(16, '2340D8', 1) + '</fonts>' +
    '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + fill('2340D8') + fill('EEF1FD') + '</fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/>' + line('bottom', 'hair', 'C5CBE0') + '<diagonal/></border><border><left/><right/>' + line('top', 'medium', '2340D8') + line('bottom', 'hair', 'C5CBE0') + '<diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="20">' + xf(0, 0, 0, 0) + xf(2, 2, 0, 0) + day.join('') + xf(4, 0, 0, 0) + xf(0, 0, 0, 0, ' wrapText="1"') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
  z.file('xl/workbook.xml', HD + '<workbook ' + M + ' xmlns:r="' + NS + 'officeDocument/2006/relationships"><sheets>' + sheets.map((h, i) => '<sheet name="' + x(h.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>');
  const R = NS + 'officeDocument/2006/relationships/', rel = a => HD + '<Relationships xmlns="' + NS + 'package/2006/relationships">' + a.map(([t, f], i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + R + t + '" Target="' + f + '"/>').join('') + '</Relationships>', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  z.file('xl/_rels/workbook.xml.rels', rel([...sheets.map((_, i) => ['worksheet', 'worksheets/sheet' + (i + 1) + '.xml']), ['styles', 'styles.xml'], ['sharedStrings', 'sharedStrings.xml']])); z.file('_rels/.rels', rel([['officeDocument', 'xl/workbook.xml']]));
  z.file('[Content_Types].xml', HD + '<Types xmlns="' + NS + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + [['workbook', 'sheet.main'], ...sheets.map((_, i) => ['worksheets/sheet' + (i + 1), 'worksheet']), ['styles', 'styles'], ['sharedStrings', 'sharedStrings']].map(([f, t]) => '<Override PartName="/xl/' + f + '.xml" ContentType="' + CT + t + '+xml"/>').join('') + '</Types>');
  return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }); }
function tplBook(o) {
  const day = tplRows(o), h = a => a.map(v => ({ v, s: 1 })), ser = d => Math.round((Date.UTC(...d.split('-').map((n, i) => +n - (i === 1))) - Date.UTC(1899, 11, 30)) / 864e5);
  return writeBook([
    { name: 'Itinerario', fix: 1, cols: [16, 13, 8, 8, 36, 17, 28, 34, 16], rows: [h(['Fecha', 'Momento', 'Hora', 'Hasta', 'Actividad', 'Ciudad', 'Dirección', 'Notas', 'Reserva']), ...day.map(r => { const s = 2 + (r.day % 2) * 8 + (r.top ? 4 : 0);
      return [{ v: ser(r.d), s }, { v: r.mo, s: s + 1 }, { s: s + 3 }, { s: s + 3 }, { v: r.t, s: s + 2 }, { v: r.c, s: s + 2 }, { s: s + 2 }, { s: s + 2 }, { s: s + 2 }]; })], dv: [['B2:B' + (day.length + 200), 'Ida,Mañana,Comida,Tarde,Cena,Alojamiento,Traslado,Vuelta']] },
    { name: 'Lista', fix: 1, cols: [18, 44, 16, 9], rows: [h(['Cuándo', 'Tarea', 'Para', 'Hecho']), ...Array(12).fill('Antes de salir'), ...Array(6).fill('Durante el viaje')].map((r, i) => i ? [{ v: r, s: 3 }, { s: 4 }, { s: 4 }, { s: 4 }] : r), dv: [['A2:A200', 'Antes de salir,Durante el viaje'], ['D2:D200', 'sí']] },
    { name: 'Viaje', cols: [16, 50], rows: [[{ v: 'Nombre', s: 3 }, { v: andList([...new Set(o.cities.map(c => c.name))]), s: 4 }], [{ v: 'Viajeros', s: 3 }, { s: 4 }]] },
    { name: 'Instrucciones', cols: [90], rows: [{ v: 'Cómo rellenar este Excel', s: 18 }, ...['1. En la hoja «Itinerario», escribe en «Actividad» lo que vais a hacer. Lo que dejes vacío no se importa.', '2. Pon la hora si la sabes (10:30). Si no, la app usa el momento: mañana, comida, tarde o cena.', '3. La ida, la vuelta y los traslados necesitan su hora para salir en su sitio.',
      '4. En «Alojamiento» pon el nombre del hotel, solo el día que llegáis.', '5. ¿Varias cosas en un mismo momento? Copia la fila entera y pégala debajo, o escribe cada cosa en una línea de la celda.', '6. «Dirección», «Notas» y «Reserva» son opcionales. La dirección ayuda a situar bien el sitio en el mapa.',
      '7. En «Lista», lo que hay que hacer o llevar. En «Viaje», los nombres de los viajeros separados por comas.', '8. Al terminar, abre la app: Viaje → Importar itinerario. Verás qué ha entendido antes de crear el viaje.'].map(v => ({ v, s: 19 }))].map(c => [c]) }]); }
function tplForm() {
  const c = [{ name: '', n: 1 }], C = () => $('#tpC'), val = k => $('#' + k).value.trim();
  dF.innerHTML = '<h2>Preparar mi Excel</h2><p class="small" style="margin:4px 0 0">Te descargas un Excel con todos los días ya puestos. Lo rellenas y lo importas aquí.</p>' +
    '<div class="fr"><label class="f">Salís de<input id="tpA" required autocomplete="off" placeholder="Madrid"></label><label class="f">Cómo vais<select id="tpM">' + Object.entries(TMODE).map(([k, v]) => '<option value="' + k + '">' + v[0] + '</option>').join('') + '</select></label></div>' +
    '<div class="fr fr2"><label class="f">Primer día<input id="tpI" type="date" required></label><label class="f">Último día<input id="tpF" type="date" required></label></div>' +
    '<div id="tpC"></div><div class="row" style="margin-top:8px"><button class="btn sm" type="button" id="tpAdd"><svg><use href="#i-plus"/></svg>Añadir otra ciudad</button></div>' +
    '<p class="small" id="tpN" role="status" style="margin:10px 0 0;min-height:1.4em"></p><div class="row" style="margin-top:8px"><button class="btn pri" type="submit" id="tpGo"><svg><use href="#i-down"/></svg>Descargar mi Excel</button><button class="btn" type="button" id="tpX">Cancelar</button></div>';
  const nn = k => k + (k === 1 ? ' noche' : ' noches'), N = () => { const a = val('tpI'), b = val('tpF'); return a && b ? diffD(a, b) : null; };
  // Lo que falla, o '' si está bien. La última ciudad se queda con las noches que sobran
  const bad = () => { const n = N(), used = c.slice(0, -1).reduce((s, x) => s + x.n, 0); if (n == null) return '';
    return n < 0 ? 'El último día es anterior al primero.' : n >= 90 ? 'El viaje puede durar 90 días como mucho.' : c.length > 1 && c.slice(0, -1).some(x => !(x.n >= 1)) ? 'Pon cuántas noches pasáis en cada ciudad.' : c.length > 1 && n - used < 1 ? 'No caben tantas noches: el viaje tiene ' + nn(n) + '.' : ''; };
  const note = () => { const n = N(), used = c.slice(0, -1).reduce((s, x) => s + (x.n || 0), 0), b = bad(), el = $('#tpN'); el.textContent = b || (n == null ? '' : (n + 1) + (n ? ' días, ' + nn(n) : ' día')); el.style.color = b ? 'var(--tom)' : '';
    const r = $('#tpR'); if (r) r.textContent = n == null || b ? 'El resto' : nn(n - used); return b; };
  const paint = foc => { C().innerHTML = c.map((x, i) => '<div class="tpc' + (c.length > 1 ? ' m' : '') + '"><label class="f">' + (c.length > 1 ? 'Ciudad ' + (i + 1) : 'A dónde vais') + '<input data-c="' + i + '" required autocomplete="off" value="' + esc(x.name) + '" placeholder="' + (i ? 'Florencia' : 'Roma') + '"></label>' +
      (c.length < 2 ? '' : (i < c.length - 1 ? '<label class="f">Noches<input data-n="' + i + '" type="number" min="1" max="89" inputmode="numeric" required value="' + (x.n || '') + '"></label>' : '<span class="f">Noches<b id="tpR"></b></span>') + '<button class="ib" type="button" data-q="' + i + '" aria-label="Quitar la ciudad ' + (i + 1) + '">×</button>') + '</div>').join('');
    C().querySelectorAll('[data-c]').forEach(e => { e.oninput = () => { c[e.dataset.c].name = e.value; }; }); C().querySelectorAll('[data-n]').forEach(e => { e.oninput = () => { c[e.dataset.n].n = Math.floor(+e.value) || 0; note(); }; });
    C().querySelectorAll('[data-q]').forEach(e => { e.onclick = () => { c.splice(+e.dataset.q, 1); paint(0); }; }); $('#tpAdd').hidden = c.length >= 15; note(); if (foc != null) C().querySelector('[data-c="' + foc + '"]')?.focus(); };
  $('#tpI').onchange = () => { $('#tpF').min = val('tpI'); note(); }; $('#tpF').onchange = note; $('#tpX').onclick = () => dlg.close(); $('#tpAdd').onclick = () => { c.push({ name: '', n: 1 }); paint(c.length - 1); };
  dF.onsubmit = async e => { e.preventDefault(); if (note()) return; if (!val('tpA') || c.some(x => !x.name.trim())) { $('#tpN').textContent = 'Falta el nombre de alguna ciudad.'; $('#tpN').style.color = 'var(--tom)'; return; }
    const o = { from: val('tpA'), start: val('tpI'), end: val('tpF'), mode: $('#tpM').value, cities: c.map(x => ({ name: x.name.trim(), n: x.n })) }, b = $('#tpGo'); b.disabled = true;
    try { await loadLib('lib/jszip.min.js'); saveFile('Itinerario ' + fname(o.cities.map(x => x.name).join(' ')).slice(0, 60) + '.xlsx', await tplBook(o), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); dlg.close(); toast('Excel descargado. Rellénalo e impórtalo aquí.'); }
    catch (e) { console.warn(e); b.disabled = false; $('#tpN').textContent = 'No se pudo preparar. Revisa la conexión e inténtalo otra vez.'; } };
  paint(); dlg.showModal(); }
function icsOf(t) {
  const e = x => String(x || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, m => '\\' + m);
  const dt = (d, tm) => d.replace(/-/g, '') + (tm ? 'T' + tm.replace(':', '') + '00' : '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const st = sortStops(t.stops).filter(s => s.date), Lx = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cuaderno de viaje//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + e(t.name)];
  st.forEach((s, i) => { const a = tmin(s.time); let end = '';
    if (a != null) { const n = st[i + 1], b = n && n.date === s.date ? tmin(n.time) : null, e = endOf(s) ? tmin(s.end) : null; let m = e != null ? (e > a ? e : e + 1440) : b != null && b > a ? Math.min(Math.max(b, a + 30), a + 180) : a + 60;
      end = m < 1440 ? dt(s.date, pad(Math.floor(m / 60)) + ':' + pad(m % 60)) : e != null ? dt(addD(s.date, 1), hhmm(m)) : dt(s.date, '23:59'); }
    Lx.push('BEGIN:VEVENT', 'UID:' + s.id + '-' + t.id + '@cuaderno-viaje', 'DTSTAMP:' + stamp, a != null ? 'DTSTART:' + dt(s.date, s.time) : 'DTSTART;VALUE=DATE:' + dt(s.date), a != null ? 'DTEND:' + end : 'DTEND;VALUE=DATE:' + dt(addD(s.date, 1)), 'SUMMARY:' + e(s.title));
    if (s.city || s.address) Lx.push('LOCATION:' + e([s.address, s.city].filter(Boolean).join(', ')));
    const ds = [s.notes, s.ref ? 'Reserva: ' + s.ref : '', 'Mapa: ' + gmaps(s)].filter(Boolean).join('\n'); Lx.push('DESCRIPTION:' + e(ds));
    if (s.lat != null) Lx.push('GEO:' + s.lat + ';' + s.lon);
    Lx.push('END:VEVENT'); });
  Lx.push('END:VCALENDAR'); return Lx.join('\r\n') + '\r\n'; }
function htmlOf(t) {
  const r = range(t), td = (t.todos || []).slice().sort((a, b) => (a.at || 0) - (b.at || 0));
  return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(t.name) + '</title><style>' +
    'body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:16px;color:#0e1430;background:#fff}h1{color:#1b1746;margin:0;font-size:32px;line-height:1.1}h2{border-bottom:3px solid;padding-bottom:2px;margin:28px 0 4px;font-size:20px}' +
    '.s{display:grid;grid-template-columns:3.4em 1fr;gap:10px;padding:8px 0;border-bottom:1px solid #e2e6f1}.t{font-weight:700;font-variant-numeric:tabular-nums}.m{color:#596181;font-size:14px}a{color:#1b1746}' +
    'table{width:100%;border-collapse:collapse;font-size:14px}td,th{text-align:left;padding:6px 4px;border-bottom:1px solid #e2e6f1;vertical-align:top}.n{text-align:right;white-space:nowrap}</style></head><body>' +
    '<h1>' + esc(t.name) + '</h1><p class="m">' + (r ? esc(longD(r[0]) + ' – ' + longD(r[1])) : '') + ' · copia guardada el ' + esc(longD(today())) + '</p>' +
    [...tripDays(t), ...(t.stops.some(s => !s.date) ? ['none'] : [])].map(d => { const st = dayStops(t, d); return '<h2 style="border-color:' + dayC(t, d === 'none' ? '' : d) + '">' + (d === 'none' ? 'Sin fecha' : 'Día ' + dayN(t, d) + ' · ' + esc(longD(d))) + '</h2>' + (st.length ? st.map((s, k) => '<div class="s"><div class="t">' + esc(spanT(s, endEst(s, st[k + 1])) || '—') + '</div><div><b>' + esc(s.title) + '</b><div class="m">' + esc([TYPES[s.type], s.city, s.address].filter(Boolean).join(' · ')) + (s.ref ? ' · Reserva ' + esc(s.ref) : '') + '</div>' + (s.notes ? '<div>' + esc(s.notes) + '</div>' : '') + '<div class="m"><a href="' + esc(gmaps(s)) + '">Abrir en el mapa</a></div></div></div>').join('') : '<p class="m">Día libre</p>'); }).join('') +
    (td.length ? '<h2 style="border-color:#0e1430">Lista</h2>' + Object.entries(TPH).map(([k, l]) => { const xs = td.filter(x => phOf(x) === k); return xs.length ? '<h3>' + l + '</h3>' + xs.map(x => '<div>' + (x.done ? '☑' : '☐') + ' ' + esc(x.text) + (x.who ? ' <span class="m">· para ' + esc(x.who) + '</span>' : '') + '</div>').join('') : ''; }).join('') : '') + '</body></html>'; }
function saveFile(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000); }
const dataToBlob = async s => (await fetch(s)).blob();
async function download(kind) {
  const t = T, base = fname(t?.name);
  const say = v => { const el = (dlg.open && $('#arNote')) || (ui.view === 'viaje' && $('#dlNote')); if (el) el.textContent = v; else toast(v); };
  try {
    if (kind === 'book') return openBook();
    if (kind === 'xlsx') { await loadLib('lib/xlsx.full.min.js');
      saveFile(base + '.xlsx', new Uint8Array(bookOf(t)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); }
    else if (kind === 'ics') saveFile(base + '.ics', icsOf(t), 'text/calendar');
    else if (kind === 'html') saveFile(base + ' (sin conexion).html', htmlOf(t), 'text/html');
    else if (kind === 'json') saveFile(base + '.json', JSON.stringify({ name: t.name, people: t.people, created: t.created, info: t.info || undefined, stops: t.stops, todos: t.todos, diary: t.diary }, null, 1), 'application/json');
    else if (kind === 'zip') { const ph = sortPhotos(t.photos); if (!ph.length) return say('El álbum está vacío');
      await loadLib('lib/jszip.min.js'); const z = new JSZip(), miss = [], small = []; let fails = 0;
      for (let i = 0; i < ph.length; i++) { say('Preparando foto ' + (i + 1) + ' de ' + ph.length + '…'); const p = ph[i];
        const folder = !p.date ? 'Sin dia' : inTrip(t, p.date) ? 'Dia ' + pad(dayN(t, p.date)) + ' - ' + p.date : p.date;
        // Si un original no se puede descargar, va la miniatura con «(en pequeño)» en el nombre, y se avisa. Tras cuatro fallos seguidos no se insiste.
        const old = p.arch && p.arch !== 2; let s = '';
        if (!old) try { if (fails > 3) throw new Error('sin conexión'); s = await origOf(t, p); fails = 0; if (!s) small.push(p.id); } catch (e) { console.warn(e); fails++; miss.push(p.id); }
        const src = s || imgSrc(p.thumb); if (src) z.file(folder + '/' + pad(i + 1) + (p.by ? ' - ' + fname(p.by) : '') + (s || old ? '' : ' (en pequeño)') + '.jpg', await dataToBlob(src)); }
      say('Comprimiendo…'); saveFile(base + ' - fotos.zip', await z.generateAsync({ type: 'blob' }));
      if (!miss.length) zipOk.set(t.id, new Set(ph.map(p => p.id)));
      say(miss.length ? (miss.length === 1 ? 'Falta 1 original' : 'Faltan ' + miss.length + ' originales') + ' de ' + ph.length + ': no se ' + (miss.length === 1 ? 'pudo descargar y va' : 'pudieron descargar y van') + ' en pequeño. Repítelo con mejor conexión.' :
        'Descargado' + (small.length ? '. ' + nPh(small.length) + ' solo en pequeño: el original no llegó a subirse' : ', con todas las fotos'));
      onZip?.(miss.length); return; }
    else if (kind === 'photo') { const p = lbList[lbI]; saveFile(base + ' - ' + (p.date || 'foto') + ' ' + (lbI + 1) + '.jpg', await dataToBlob(await fullOf(p))); }
    say('Descargado'); }
  catch (e) { console.warn(e); say(e?.message === 'lib' ? 'No se pudo cargar lo necesario; revisa la conexión.' : 'No se pudo descargar.'); } }

/* ---------- países: pestaña Info y recomendaciones de la Lista ---------- */
// El país de cada parada sale de sus coordenadas con country-coder (las fronteras van dentro de la app: funciona sin conexión)
// y sus datos, de paises.js (moneda, enchufes, voltaje, prefijo, idiomas, emergencias y zonas horarias; ver README → Datos de terceros).
// Por internet, guardados en el móvil: el cambio de moneda (ExchangeRate-API, como mucho cada 12 h) y el tiempo que hizo esas
// mismas fechas hace un año (Open-Meteo), que orienta sobre la ropa. Solo se manda la zona redondeada (unos 10 km), nunca el viaje.
let GEO = null, geoP = null;
const geoLoad = () => GEO ? Promise.resolve(GEO) : (geoP ??= Promise.all([loadLib('lib/country-coder.js'), import('./paises.js')])
  .then(([, m]) => { if (!window.countryCoder) throw new Error('lib'); return (GEO = { cc: window.countryCoder, ...m }); }).catch(e => { geoP = null; throw e; }));
const HOME = 'ES';
const dName = (type, code) => { try { return new Intl.DisplayNames(['es'], { type }).of(code) || code; } catch { return code; } };
const cName = cc => dName('region', cc);
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const ll = s => [+s.lon, +s.lat];
// Países del viaje, en el orden en que se visitan: { cc, st (paradas), from, to (fechas), car (se va en coche) }
function countriesOf(t) {
  if (!GEO) return []; const m = new Map();
  for (const s of sortStops(t.stops)) { if (s.lat == null) continue; let cc = null; try { cc = GEO.cc.iso1A2Code(ll(s)); } catch {} if (!cc) continue;
    let g = m.get(cc); if (!g) m.set(cc, g = { cc, st: [], from: '', to: '', car: false });
    g.st.push(s); if (s.date) { if (!g.from || s.date < g.from) g.from = s.date; if (s.date > g.to) g.to = s.date; }
    if (s.type === 'coche' || s.legMode === 'coche') g.car = true; }
  return [...m.values()]; }
const abroad = gs => gs.filter(g => g.cc !== HOME);
// Los que se enseñan: los de fuera; si todo el viaje es por España, España (solo con el tiempo)
const shownC = gs => abroad(gs).length ? abroad(gs) : gs;
const ctr = st => [st.reduce((a, s) => a + +s.lat, 0) / st.length, st.reduce((a, s) => a + +s.lon, 0) / st.length];
// Zona horaria de una parada: la de la ciudad de referencia más cercana de su país
function zoneOf(cc, s) { let b = null, bd = 1e9;
  for (const [tz, la, lo] of GEO.PAIS[cc]?.[6] || []) { const d = (la - s.lat) ** 2 + ((lo - s.lon) * Math.cos(s.lat * Math.PI / 180)) ** 2; if (d < bd) { bd = d; b = tz; } }
  return b; }
const hmT = m => m % 60 ? (m >= 60 ? Math.floor(m / 60) + ' h ' : '') + (m % 60) + ' min' : m / 60 + ' h';
function hourInfo(g) {
  const zs = [...new Set(g.st.map(s => zoneOf(g.cc, s)).filter(Boolean))]; if (!zs.length) return '';
  const when = g.from ? Date.parse(g.from + 'T12:00:00Z') : Date.now(), md = tzOff('Europe/Madrid', when);
  const ps = [...new Map(zs.map(z => { const d = tzOff(z, when) - md; return [d, { z, d }]; })).values()];
  const txt = d => d === 0 ? 'la misma hora que en España' : hmT(Math.abs(d)) + (d > 0 ? ' más' : ' menos') + ' que en España';
  if (ps.length > 1) return ps.map(p => p.z.split('/').pop().replace(/_/g, ' ') + ': ' + txt(p.d)).join(' · ');
  let now = ''; try { now = new Intl.DateTimeFormat('es', { timeZone: ps[0].z, hour: '2-digit', minute: '2-digit' }).format(Date.now()); } catch {}
  return cap(txt(ps[0].d)) + (ps[0].d && now ? ' · ahora allí son las ' + now : ''); }

// Enchufes: las clavijas españolas son C (planas, de cargador) y F (Schuko, con toma de tierra), que también entran en E.
const PLUGS = { A: 'dos patas planas', B: 'dos planas y una redonda', C: 'dos redondas finas', D: 'tres redondas gruesas', E: 'dos redondas, con toma de tierra', F: 'Schuko, como en España', G: 'tres patas rectangulares', H: 'tres patas en V', I: 'dos planas en V', J: 'tres redondas, suizo', K: 'tres redondas, danés', L: 'tres redondas en línea', M: 'tres redondas grandes', N: 'tres redondas, brasileño' };
// Adaptador que hace falta (letras), o '' si los enchufes españoles entran
function plugNeed(pl) { if (!pl || /[EF]/.test(pl)) return ''; let a = pl.replace('C', ''); if (!a) return ''; if (/A/.test(a)) a = a.replace('B', ''); return a; }
function plugInfo(pl, v) {
  if (!pl) return v ? v + ' V' : '';
  const need = plugNeed(pl), t = 'Tipo ' + pl.split('').join(', ') + (v ? ' · ' + v + ' V' : '') + '. ';
  let s = need ? (pl.includes('C') ? 'Los cargadores planos de dos patas suelen entrar; para el resto, adaptador tipo ' + need.split('').join(' o ') + ' (' + PLUGS[need[0]] + ').' : 'Hace falta adaptador tipo ' + need.split('').join(' o ') + ' (' + PLUGS[need[0]] + ').') : 'Los enchufes de España sirven: no hace falta adaptador.';
  if (v && v < 200) s += ' Ojo: la corriente es de ' + v + ' V. Los cargadores de móvil y portátil suelen aceptarla (pone «100-240 V» en la etiqueta); un secador o una plancha de España, no.';
  return t + s; }
const curOf = cc => GEO.PAIS[cc]?.[0] || '';
const money = (v, c) => { try { return new Intl.NumberFormat('es', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', maximumFractionDigits: v >= 1000 ? 0 : 2 }).format(v); } catch { return (Math.round(v * 100) / 100) + ' ' + c; } };
const n2 = v => (Math.round(v * 100) / 100).toLocaleString('es', { maximumFractionDigits: 2 });

// Cambio de moneda desde el euro (ExchangeRate-API, acceso abierto: pide no consultar más de una vez cada hora)
const FXK = 'cdv.fx'; let FX = lsGet(FXK, null), fxP = null, fxBad = 0;
function fxGet() {
  if (FX && Date.now() - FX.at < 432e5 || fxP || !navigator.onLine || Date.now() - fxBad < 3e5) return;
  fxP = fetch('https://open.er-api.com/v6/latest/EUR', { referrerPolicy: 'strict-origin', signal: tOut(20000) }).then(r => r.json())
    .then(j => { if (j?.result !== 'success' || !j.rates) throw new Error('fx'); FX = { at: Date.now(), t: (+j.time_last_update_unix || 0) * 1000, rates: j.rates }; lsSet(FXK, FX); if (ui.view === 'info') schedRender(); })
    .catch(e => { console.warn('cambio', e); fxBad = Date.now(); }).finally(() => { fxP = null; }); }
function curInfo(c) {
  if (!c) return '';
  const nm = cap(dName('currency', c)) + ' (' + c + ')';
  if (c === 'EUR') return esc(nm) + '. Como en España.';
  const r = FX?.rates?.[c];
  if (!r) return esc(nm) + '<br><span class="small">' + (navigator.onLine ? 'Buscando el cambio…' : 'El cambio saldrá cuando haya conexión.') + '</span>';
  return esc(nm) + ': <b>1 € = ' + esc(money(r, c)) + '</b> · ' + esc(money(1, c)) + ' = ' + esc(money(1 / r, 'EUR')) +
    '<div class="fxc"><input class="inp" inputmode="decimal" data-fx="' + c + '" data-fxs="l" value="' + esc(n2(r >= 50 ? 1000 : 10)) + '" aria-label="Cantidad en ' + esc(c) + '"><span>' + esc(c) + '</span><input class="inp" inputmode="decimal" data-fx="' + c + '" data-fxs="e" value="' + esc(n2((r >= 50 ? 1000 : 10) / r)) + '" aria-label="Cantidad en euros"><span>€</span></div>' +
    '<span class="small">Cambio del ' + esc(FX.t ? shortD(ymd(new Date(FX.t))) : '') + '. El banco o la casa de cambio aplicarán el suyo.</span>'; }

// Tiempo de esas fechas hace un año (o el que hizo, si el viaje ya pasó): Open-Meteo, archivo histórico
const CLK = 'cdv.clim', CLIM = lsGet(CLK, {}), clP = {}, clBad = {};
const addY = (d, n) => { const y = +d.slice(0, 4) + n, s = y + d.slice(4); return okD(y, +d.slice(5, 7), +d.slice(8, 10)) || y + '-02-28' + s.slice(10); };
function climQ(g) {
  if (!g.from) return null; let a = g.from, b = g.to || g.from; if (diffD(a, b) > 30) b = addD(a, 30);
  const past = b <= addD(today(), -7); if (!past) { a = addY(a, -1); b = addY(b, -1); }
  const [la, lo] = ctr(g.st), lat = Math.round(la * 10) / 10, lon = Math.round(lo * 10) / 10;
  return { k: lat + ',' + lon + ',' + a + ',' + b, lat, lon, a, b, past }; }
function climFetch(g) {
  const q = climQ(g); if (!q) return Promise.resolve(null); if (CLIM[q.k]) return Promise.resolve(CLIM[q.k]);
  if (clP[q.k]) return clP[q.k]; if (!navigator.onLine || Date.now() - (clBad[q.k] || 0) < 3e5) return Promise.resolve(null);
  return clP[q.k] = fetch('https://archive-api.open-meteo.com/v1/archive?latitude=' + q.lat + '&longitude=' + q.lon + '&start_date=' + q.a + '&end_date=' + q.b + '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto', { referrerPolicy: 'strict-origin', signal: tOut(20000) })
    .then(r => r.json()).then(j => { const d = j?.daily, f = a => (a || []).filter(x => typeof x === 'number'); const mx = f(d?.temperature_2m_max), mn = f(d?.temperature_2m_min), pr = f(d?.precipitation_sum);
      if (!mx.length || !mn.length) throw new Error('clima');
      const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length), c = { mx: Math.round(Math.max(...mx)), mxa: avg(mx), mn: Math.round(Math.min(...mn)), mna: avg(mn), rd: pr.filter(x => x >= 1).length, n: Math.max(mx.length, pr.length), past: q.past, at: Date.now() };
      CLIM[q.k] = c; const ks = Object.keys(CLIM); if (ks.length > 40) ks.sort((x, y) => CLIM[x].at - CLIM[y].at).slice(0, ks.length - 40).forEach(k => delete CLIM[k]);
      lsSet(CLK, CLIM); return c; })
    .catch(e => { console.warn('clima', e); clBad[q.k] = Date.now(); return null; }).finally(() => { delete clP[q.k]; }); }
const climTxt = c => (c.past ? 'Esos días' : 'Hace un año, esos mismos días') + ': máximas de unos ' + c.mxa + '° (hasta ' + c.mx + '°) y mínimas de unos ' + c.mna + '° (hasta ' + c.mn + '°); ' + (c.rd ? 'llovió ' + c.rd + ' de ' + c.n + (c.n === 1 ? ' día' : ' días') : 'no llovió') + '.';
function climInfo(g) {
  const q = climQ(g); if (!q) return '<span class="small">Sin fechas en el itinerario.</span>';
  if (CLIM[q.k]) return esc(climTxt(CLIM[q.k])) + (CLIM[q.k].past ? '' : ' <span class="small">Orientativo: cada año es distinto.</span>');
  if (!navigator.onLine) return '<span class="small">Saldrá cuando haya conexión.</span>';
  if (clBad[q.k]) return '<span class="small">No disponible ahora.</span>';
  climFetch(g).then(c => { if (c && ui.view === 'info') schedRender(); });
  return '<span class="small"><span class="spin"></span> Buscando…</span>'; }

// Entrada con pasaporte español, sanidad y móvil
const EXT = 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Recomendaciones-de-viaje.aspx';
function entryInfo(cc) {
  const s = GEO.DNI.has(cc) ? 'Basta con el DNI o el pasaporte en vigor' + (GEO.SCHENGEN.has(cc) ? ' (espacio Schengen: normalmente sin control en la frontera).' : '.')
    : GEO.ETA[cc] ? 'Pasaporte en vigor (el DNI no vale) y ' + GEO.ETA[cc] + ', que se pide por internet antes de salir.'
    : 'Pasaporte en vigor (muchos países piden que le queden al menos 6 meses) y mira si hace falta visado.';
  return esc(s) + ' <a target="_blank" rel="noopener" href="' + EXT + '">Recomendaciones de Exteriores</a>'; }
const healthInfo = cc => GEO.TSE.has(cc) ? 'Con la Tarjeta Sanitaria Europea te atienden en la sanidad pública como a los de allí. Se pide gratis en la Seguridad Social.'
  : 'La sanidad pública española no te cubre allí: lleva un seguro de viaje con asistencia médica.' + (cc === 'US' ? ' En EE. UU. un médico puede costar muchísimo.' : '');
const roamInfo = cc => GEO.EEE.has(cc) ? 'Roaming como en casa: llamadas y datos de tu tarifa sin coste extra.' : 'Fuera de la UE el roaming puede salir caro: mira qué incluye tu tarifa o compra una eSIM o una tarjeta de allí.';
// Números de teléfono que se pueden tocar para llamar (en un texto ya escapado)
const telify = (s, short) => s.replace(short ? /(^|[^\d+#])(\d{2,4})(?![\d;])/g : /(^|[^\d#])(\+?\d[\d ]{6,}\d)/g, (m, a, n) => a + '<a href="tel:' + n.replace(/\s/g, '') + '">' + n + '</a>');
function countryCard(g) {
  const [cur, pl, volt, pre, langs, em] = GEO.PAIS[g.cc] || [], s0 = g.st[0], home = g.cc === HOME, cs = [...new Set(cities(g.st))];
  const row = (k, v, c) => v ? '<div' + (c ? ' class="' + c + '"' : '') + '><dt>' + k + '</dt><dd>' + v + '</dd></div>' : '';
  let flag = ''; try { flag = GEO.cc.emojiFlag(ll(s0)) || ''; } catch {}
  let h = '<div class="card ctry"><h2><span class="flag" aria-hidden="true">' + esc(flag) + '</span>' + esc(cName(g.cc)) + (cs.length ? '<span class="small">' + esc(cs.slice(0, 4).join(', ') + (cs.length > 4 ? '…' : '')) + '</span>' : '') + '</h2>';
  // Las emergencias, lo primero y en grande: es lo que se busca con prisa
  if (!home) h += '<div class="sos"><span>Emergencias</span><b' + (String(em || '112').length > 14 ? ' class="l"' : '') + '>' + telify(esc(em || '112'), 1) + '</b></div>';
  h += '<dl class="kv">';
  if (!home) {
    let ds = ''; try { ds = GEO.cc.driveSide(ll(s0)); } catch {}
    h += row('Hora', esc(hourInfo(g)), 'm') + row('Moneda', curInfo(cur)) + row('Enchufes', esc(plugInfo(pl, volt))) +
      (pre ? row('Prefijo', '+' + esc(pre) + ' <span class="small">· para llamar a España desde allí: +34</span>') : '') +
      (langs?.length ? row('Idioma', esc(cap(langs.map(l => dName('language', l)).join(', ')))) : '') +
      (ds ? row('Coche', ds === 'left' ? '<b>Se conduce por la izquierda</b>' : 'Se conduce por la derecha') : ''); }
  h += row('Tiempo', climInfo(g));
  if (!home) h += row('Entrada', entryInfo(g.cc)) + row('Sanidad', esc(healthInfo(g.cc))) + row('Móvil', esc(roamInfo(g.cc)));
  return h + '</dl></div>'; }
// «Datos importantes»: los rellena el grupo y se guardan en la ficha del viaje (info), así que también se ven sin conexión
const INF = [['seguro', 'Seguro de viaje', 'Compañía, número de póliza y teléfono de asistencia'], ['contacto', 'Contacto de emergencia', 'A quién avisar en España y su teléfono'], ['embajada', 'Embajada o consulado', 'Dirección y teléfono de la de España allí'], ['otros', 'Otros datos', 'Wifi del alojamiento, alergias, grupo sanguíneo…']];
const infoOf = t => t.info && typeof t.info === 'object' ? t.info : {};
function infoCard(t) { const i = infoOf(t);
  return '<div class="card"><h2>Datos importantes<button class="btn sm" id="infEd"><svg><use href="#i-edit"/></svg>' + (INF.some(([k]) => i[k]) ? 'Editar' : 'Rellenar') + '</button></h2>' +
    '<p class="small" style="margin-top:0">Para tenerlos a mano en el viaje, también sin conexión. Los ve todo el que tiene el enlace: no pongas contraseñas ni números de tarjeta.</p><dl class="kv">' +
    INF.map(([k, l]) => '<div><dt>' + l + '</dt><dd>' + (typeof i[k] === 'string' && i[k] ? '<span class="pre">' + telify(esc(i[k])) + '</span>' : '<span class="small">—</span>') + '</dd></div>').join('') + '</dl></div>'; }
function infoForm() {
  const t = T, i = infoOf(t);
  dF.innerHTML = '<h2>Datos importantes</h2>' + INF.map(([k, l, ph]) => '<label class="f">' + l + '<textarea id="inf-' + k + '" rows="2" maxlength="500" placeholder="' + esc(ph) + '">' + esc(i[k] || '') + '</textarea></label>').join('') +
    '<div class="row" style="margin-top:16px"><button class="btn pri" type="submit">Guardar</button><button class="btn" type="button" id="infX">Cancelar</button></div>';
  $('#infX').onclick = () => dlg.close();
  dF.onsubmit = e => { e.preventDefault(); const n = {}, now = infoOf(t); for (const [k] of INF) { const v = $('#inf-' + k).value.trim().slice(0, 500); n[k] = v === (i[k] || '') ? now[k] || '' : v; } dlg.close(); t.info = n; if (T === t) { saveMeta(); toast('Datos guardados'); } };
  dlg.showModal(); }
function renderInfo() {
  const t = T, v = $('#v-info'); let h = '<div class="wrap bds">' + cab('info', 'Info');
  if (!GEO) { v.innerHTML = h + '<div class="fte"><p class="small"><span class="spin"></span> Cargando…</p></div></div>'; renderSync();
    geoLoad().then(() => { if (ui.view === 'info') renderInfo(); }, () => { if (ui.view === 'info') v.innerHTML = h + '<div class="fte"></div><div class="bd b2 e1"><div class="empty"><h2>No se pudo cargar</h2><p>Revisa la conexión y vuelve a abrir esta pestaña.</p></div></div></div>'; }); return; }
  const gs = shownC(countriesOf(t));
  if (gs.some(g => g.cc !== HOME && curOf(g.cc) !== 'EUR')) fxGet();
  h += '<div class="fte"></div>'; let nb = 0; const fr = x => '<div class="bd b' + [2, 0, 3, 1, 4][nb % 5] + ' e' + nb++ % 4 + '">' + x + '</div>';
  if (!gs.length) h += fr('<div class="card"><h2>Aún no hay sitios en el mapa</h2><p class="small" style="margin:0">Cuando las paradas tengan su ubicación, aquí saldrán la hora, la moneda, los enchufes, las emergencias y el tiempo de cada país.</p></div>');
  else if (gs.length === 1 && gs[0].cc === HOME) h += fr('<div class="card ctry"><h2><span class="flag" aria-hidden="true">🇪🇸</span>España</h2><dl class="kv"><div><dt>Tiempo</dt><dd>' + climInfo(gs[0]) + '</dd></div></dl><p class="small" style="margin:10px 0 0">Viaje por España: ni moneda, ni enchufes, ni pasaporte. Emergencias, <a href="tel:112">112</a>.</p></div>');
  else for (const g of gs) h += fr(countryCard(g));
  h += '<div class="bd b6 e3">' + infoCard(t);
  h += '<p class="small" style="margin:16px 4px 0">Datos orientativos: los requisitos de entrada y los números cambian, compruébalos antes de salir. Enchufes: <a target="_blank" rel="noopener" href="https://plugwise.co">PlugWise</a> (CC BY 4.0). Cambio: <a target="_blank" rel="noopener" href="https://www.exchangerate-api.com">Rates By Exchange Rate API</a>. Tiempo: <a target="_blank" rel="noopener" href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0). Más fuentes en Viaje → Acerca de la app.</p>';
  v.innerHTML = h + '</div></div>'; renderSync(); }

/* ---------- recomendaciones para la Lista ---------- */
// Antes del viaje, la app añade a la Lista lo que suele hacer falta según los países y el tiempo (adaptador, moneda, ETA,
// tarjeta sanitaria, roaming, ropa…). Van con «rec» y el id «r-<clave>»: así no se repiten aunque haya varios móviles, y la que
// alguien quita se apunta en la ficha del viaje (recOff) para que no vuelva a salir.
async function recsFor(t) {
  const G = await geoLoad(), gs = countriesOf(t), ab = abroad(gs), out = [], P = G.PAIS;
  const add = (key, text, kw) => { if (!out.some(x => x.key === key)) out.push({ key: key.replace(/[^\w-]/g, ''), text: text.slice(0, 120), kw }); };
  const names = a => andList(a.map(g => cName(g.cc)));
  const by = f => { const m = new Map(); for (const g of ab) { const k = f(g); if (k) { if (!m.has(k)) m.set(k, []); m.get(k).push(g); } } return m; };
  for (const [pl, a] of by(g => plugNeed(P[g.cc]?.[1]))) add('plug-' + pl, 'Adaptador de enchufe tipo ' + pl.split('').join(' o ') + ' para ' + names(a), 'adaptador');
  const lowV = ab.filter(g => P[g.cc]?.[2] && P[g.cc][2] < 200); if (lowV.length) add('volt', 'Mirar que los cargadores acepten ' + Math.min(...lowV.map(g => P[g.cc][2])) + ' V (' + names(lowV) + '); el secador de España no sirve', 'voltio');
  for (const [c, a] of by(g => curOf(g.cc) !== 'EUR' && curOf(g.cc))) add('cur-' + c, 'Tarjeta sin comisión de cambio o algo de efectivo en ' + dName('currency', c) + ' (' + names(a) + ')');
  for (const g of ab) if (!G.DNI.has(g.cc)) add('ent-' + g.cc, G.ETA[g.cc] ? cap('pedir ' + G.ETA[g.cc]) + ' y llevar pasaporte' : 'Pasaporte en vigor y mirar si ' + cName(g.cc) + ' pide visado');
  if (ab.length && ab.every(g => G.DNI.has(g.cc))) add('doc', 'DNI o pasaporte en vigor de cada viajero', 'pasaport');
  if (ab.some(g => G.TSE.has(g.cc))) add('tse', 'Tarjeta Sanitaria Europea de cada viajero (se pide gratis)', 'sanitaria');
  const noTse = ab.filter(g => !G.TSE.has(g.cc)); if (noTse.length) add('seguro', 'Seguro de viaje con asistencia médica (' + names(noTse) + ')', 'seguro');
  const noEu = ab.filter(g => !G.EEE.has(g.cc)); if (noEu.length) add('roam', 'Mirar el roaming del móvil en ' + names(noEu) + ' o comprar una eSIM', 'roaming');
  const idp = ab.filter(g => g.car && !G.EEE.has(g.cc) && g.cc !== 'CH' && g.cc !== 'GB'); if (idp.length) add('idp', 'Permiso internacional de conducir para ' + names(idp) + ' (se pide en la DGT)', 'permisointernacional');
  // Ropa según el tiempo de esas fechas hace un año (si en 8 s no hay respuesta, sin esto: se añadirá otro día)
  const cl = (await Promise.race([Promise.all(shownC(gs).map(climFetch)), new Promise(r => setTimeout(() => r([]), 8000))])).filter(Boolean);
  if (cl.length) { const mn = Math.min(...cl.map(c => c.mn)), mx = Math.max(...cl.map(c => c.mx)), wet = cl.reduce((a, c) => c.rd / c.n > a.rd / a.n ? c : a);
    if (mn <= 5) add('abrigo', (mn <= 0 ? 'Abrigo, gorro y guantes' : 'Ropa de abrigo') + ': hace un año esos días hubo mínimas de ' + mn + '°', 'abrigo');
    else if (mn <= 12) add('jersey', 'Un jersey o una chaqueta para la noche (hace un año, mínimas de ' + mn + '°)', 'jersey');
    if (mx >= 28) add('calor', 'Ropa fresca, gorra y crema solar (hace un año, máximas de ' + mx + '°)', 'crema');
    if (wet.rd / wet.n >= .3) add('lluvia', 'Paraguas o chubasquero (hace un año llovió ' + wet.rd + ' de ' + wet.n + ' días)', 'paraguas'); }
  return out; }
const recTried = new Set();
function recMaybe() {
  const t = T; if (!t || recTried.has(t.id) || t.sample || t.got.meta !== 1 || !t.got.stops || !t.got.todos || t.todoErr) return;
  if (t.where === 'cloud' && !t.fresh.stops) return; // con los datos del servidor, no con una copia a medias del móvil
  const r = range(t); if (!r || today() >= r[0] || !t.stops.some(s => s.lat != null) || ui.locating === t.id) return;
  recTried.add(t.id); recRun(t); }
async function recRun(t, manual) {
  let rs; try { rs = await recsFor(t); } catch (e) { console.warn(e); if (manual) toast('No se pudieron preparar: revisa la conexión'); return; }
  if (T !== t || t.todoErr) return;
  const off = new Set(t.recOff || []), now = Date.now();
  const add = rs.filter(x => !off.has(x.key) && !t.todos.some(y => y.id === 'r-' + x.key) && !(x.kw && t.todos.some(y => !y.rec && norm(y.text).includes(x.kw))));
  if (!add.length) { if (manual) toast('No hay recomendaciones nuevas para este viaje'); return; }
  add.forEach((x, i) => put('todos', { id: 'r-' + x.key, rec: x.key, text: x.text, ph: 'antes', who: '', done: false, by: '', at: now + i }));
  const msg = (add.length === 1 ? 'Añadida 1 recomendación' : 'Añadidas ' + add.length + ' recomendaciones') + ' a la Lista según el destino y el tiempo. Quita las que no te sirvan.';
  if ($('#toast').hidden) toast(msg); else setTimeout(() => toast(msg), 4200); }
// Quitar una recomendación: se borra de la lista y no vuelve a salir en este viaje
function recDrop(x) {
  const t = T; drop('todos', x.id); t.recOff = [...new Set([...(t.recOff || []), x.rec])].slice(-80); saveMeta();
  toast('Recomendación quitada', () => { put('todos', x); t.recOff = (t.recOff || []).filter(k => k !== x.rec); saveMeta(); }); }

/* ---------- diario ---------- */
// Cada viajero escribe una entrada por día: «diary/d-<fecha>-<código de su nombre>» con { date, by, text, at, up }.
const hs = s => { let h = 5381; for (const ch of String(s)) h = (Math.imul(h, 33) ^ ch.codePointAt(0)) >>> 0; return h.toString(36); };
const diaryId = d => 'd-' + d + '-' + hs(norm(ME) || ME);
const dayDiary = (t, d) => (t.diary || []).filter(x => x.date === d && typeof x.text === 'string' && x.text.trim()).sort((a, b) => (a.at || 0) - (b.at || 0));
function dErr(e) { if (e?.code !== 'permission-denied') return wErr(e); console.warn(e); if (T) T.diaryErr = e.code; toast('El diario aún no funciona en la nube: falta publicar las reglas nuevas en Firebase'); schedRender(); }
async function diaryForm(d) {
  if (!ME) await askName(); if (!ME || !T) return;
  const t = T, id = diaryId(d), x = t.diary.find(y => y.id === id);
  dF.innerHTML = '<h2>Diario · Día ' + dayN(t, d) + '</h2><p class="small" style="margin-top:0">' + esc(longD(d)) + '. Lo que quieras recordar del día: lo verán los demás y saldrá en el libro del viaje.</p>' +
    '<label class="f">Escribe ' + esc(ME) + '<textarea id="dyT" rows="8" maxlength="4000" placeholder="Lo mejor del día, una anécdota, dónde comimos…">' + esc(x?.text || '') + '</textarea></label>' +
    '<div class="row" style="margin-top:16px"><button class="btn pri" type="submit">Guardar</button><button class="btn" type="button" id="dyX">Cancelar</button>' + (x ? '<button class="btn" type="button" id="dyDel" style="margin-left:auto;color:var(--tom)">Borrar</button>' : '') + '</div>';
  $('#dyX').onclick = () => dlg.close();
  if (x) $('#dyDel').onclick = () => { dlg.close(); drop('diary', id); toast('Entrada borrada', () => put('diary', x)); };
  dF.onsubmit = e => { e.preventDefault(); const v = $('#dyT').value.trim().slice(0, 4000); dlg.close(); if (T !== t) return;
    if (!v) { if (x) drop('diary', id); return; }
    put('diary', { id, date: d, by: ME, text: v, at: x?.at || Date.now(), up: Date.now() }); toast('Guardado en el diario'); };
  dlg.showModal(); setTimeout(() => $('#dyT')?.focus(), 60); }
function diarySec(t, d) {
  const dy = dayDiary(t, d), mine = dy.some(x => x.id === diaryId(d)), off = t.diaryErr === 'permission-denied';
  return '<div class="sec"><h2>Diario<button class="btn sm" data-dyw="' + d + '"' + (off ? ' disabled' : '') + '><svg><use href="#i-edit"/></svg>' + (mine ? 'Editar lo mío' : 'Escribir') + '</button></h2>' +
    (off ? '<div class="note"><span><b style="color:var(--tom)">El diario aún no funciona en la nube.</b> Quien instaló la app tiene que publicar las reglas nuevas en Firebase (vienen con esta versión).</span></div>' : '') +
    (dy.length ? dy.map(x => '<div class="dy"><p>' + esc(x.text) + '</p><small>' + esc(x.by || 'Alguien') + '</small></div>').join('') : '<p class="small" style="margin:0">¿Qué tal el día? Cada uno puede escribir aquí lo que quiera recordar. Saldrá en el libro del viaje.</p>') +
    '<div class="row"><button class="btn sm" data-book="1"><svg><use href="#i-book"/></svg>Ver el libro del viaje</button></div></div>'; }

/* ---------- libro del viaje ---------- */
// Portada con la ruta, y cada día con sus paradas, el diario y unas fotos. Se imprime o se guarda en PDF con el navegador,
// o se descarga como una página .html con las fotos dentro (se abre sin internet).
const BKCSS = '.bk{background:#fff;color:#1b1746;max-width:820px;margin:0 auto;padding:28px 28px 48px;font:15px/1.5 Mulish,system-ui,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
  '.bk h1{font:700 46px/1.05 "Josefin Sans",system-ui,sans-serif;color:#1b1746;margin:0}.bk .bkm{color:#596181;margin:4px 0}.bk .bkc{break-after:page;padding-bottom:12px}' +
  '.bk svg.bkmap{display:block;width:100%;height:auto;background:#f3f5fb;border-radius:12px;margin:18px 0 8px}.bk .bkst{display:flex;flex-wrap:wrap;gap:6px 22px;margin:10px 0 0}.bk .bkst b{display:block;font:700 28px/1 "Josefin Sans",system-ui,sans-serif}' +
  '.bk .bkd{margin-top:30px}.bk .bkd>h2{font:700 28px/1.1 "Josefin Sans",system-ui,sans-serif;border-left:6px solid var(--c);padding-left:10px;margin:0 0 2px;break-after:avoid}.bk .bkd>h2 small{display:block;font:400 15px Mulish,system-ui,sans-serif;color:#596181}' +
  '.bk .bks{display:grid;grid-template-columns:3.4em minmax(0,1fr);gap:0 10px;padding:4px 0;border-bottom:1px solid #e2e6f1;font-size:14px;break-inside:avoid}.bk .bks b{font-variant-numeric:tabular-nums}.bk .bks span{color:#596181}' +
  '.bk blockquote{margin:12px 0;padding:8px 14px;border-left:3px solid var(--c);background:#f6f7fb;border-radius:0 10px 10px 0;white-space:pre-wrap;break-inside:avoid}.bk blockquote cite{display:block;font-style:normal;color:#596181;font-size:13px;margin-top:4px}' +
  '.bk .bkp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:12px}.bk figure{margin:0;break-inside:avoid}.bk figure img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:6px;display:block;background:#e9ecf3}' +
  '.bk figcaption{font-size:12px;color:#596181;line-height:1.3;margin-top:2px}.bk .bkf{margin-top:36px;color:#596181;font-size:12px;text-align:center}' +
  '@media(max-width:520px){.bk{padding:18px 14px 40px}.bk h1{font-size:36px}.bk .bkp{grid-template-columns:repeat(2,minmax(0,1fr))}}';
function routeSvg(t) {
  const st = sortStops(t.stops).filter(s => s.lat != null && s.date); if (st.length < 2) return '';
  const W = 640, H = 360, pd0 = 26, la = st.map(s => +s.lat), lo = st.map(s => +s.lon), k = Math.cos((Math.max(...la) + Math.min(...la)) / 2 * Math.PI / 180);
  const x0 = Math.min(...lo) * k, y0 = Math.max(...la), w = Math.max(Math.max(...lo) * k - x0, 1e-4), h = Math.max(y0 - Math.min(...la), 1e-4), sc = Math.min((W - 2 * pd0) / w, (H - 2 * pd0) / h);
  const ox = (W - w * sc) / 2, oy = (H - h * sc) / 2, P = s => [(+s.lon * k - x0) * sc + ox, (y0 - s.lat) * sc + oy].map(v => Math.round(v * 10) / 10);
  let g = '', dots = '', lab = '', seen = new Set(), prev = null;
  for (const d of tripDays(t)) { const ds = st.filter(s => s.date === d); if (!ds.length) continue; const c = dayC(t, d), pts = (prev ? [prev, ...ds] : ds).map(P);
    if (pts.length > 1) g += '<polyline fill="none" stroke="' + c + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="' + pts.map(p => p.join(',')).join(' ') + '"/>';
    for (const s of ds) { const [x, y] = P(s); dots += '<circle cx="' + x + '" cy="' + y + '" r="4" fill="#fff" stroke="' + c + '" stroke-width="2"/>';
      if (s.city && !seen.has(s.city) && seen.size < 10) { seen.add(s.city); lab += '<text x="' + (x + 7) + '" y="' + (y - 6) + '">' + esc(s.city) + '</text>'; } }
    prev = ds[ds.length - 1]; }
  return '<svg class="bkmap" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Ruta del viaje">' + g + dots + '<g font-family="Mulish,system-ui,sans-serif" font-size="13" font-weight="600" fill="#0e1430" stroke="#f3f5fb" stroke-width="3" paint-order="stroke">' + lab + '</g></svg>'; }
const pickN = (a, n) => n === 'all' || a.length <= +n ? a : Array.from({ length: +n }, (_, i) => a[Math.round(i * (a.length - 1) / (+n - 1))]);
function bookHtml(t, n) {
  const r = range(t), ds = tripDays(t), cs = [...new Set(sortStops(t.stops).map(s => s.city).filter(Boolean))], dyN = (t.diary || []).filter(x => x.text?.trim()).length;
  const cc = GEO ? shownC(countriesOf(t)).filter(g => g.cc !== HOME).map(g => cName(g.cc)) : [];
  let h = '<section class="bkc"><h1>' + esc(t.name) + '</h1><p class="bkm">' + (r ? esc(r[0] === r[1] ? longD(r[0]) + ' de ' + r[0].slice(0, 4) : 'Del ' + longD(r[0]) + ' al ' + longD(r[1]) + ' de ' + r[1].slice(0, 4)) : '') + '</p>' +
    (t.people.length ? '<p class="bkm">' + esc(andList(t.people)) + '</p>' : '') + routeSvg(t) +
    '<p class="bkm">' + esc((cc.length ? andList(cc) + ' · ' : '') + cs.slice(0, 12).join(' → ')) + '</p>' +
    '<div class="bkst"><span><b>' + ds.length + '</b>días</span><span><b>' + t.stops.length + '</b>paradas</span><span><b>' + t.photos.length + '</b>fotos</span>' + (dyN ? '<span><b>' + dyN + '</b>' + (dyN === 1 ? 'entrada de diario' : 'entradas de diario') + '</span>' : '') + '</div></section>';
  for (const d of ds) { const st = dayStops(t, d), dy = dayDiary(t, d), ph = pickN(dayPhotos(t, d), n), c = dayC(t, d);
    h += '<section class="bkd" style="--c:' + c + '"><h2>Día ' + dayN(t, d) + '<small>' + esc(cap(longD(d)) + (cities(st).length ? ' · ' + cities(st).join(' → ') : '')) + '</small></h2>' +
      (st.length ? st.map((s, k) => '<div class="bks"><b>' + esc(spanT(s, endEst(s, st[k + 1])) || '') + '</b><div>' + esc(s.title) + (s.city || s.notes ? ' <span>· ' + esc([s.city, s.notes].filter(Boolean).join(' · ').slice(0, 160)) + '</span>' : '') + '</div></div>').join('') : '<p class="bkm">Día libre</p>') +
      dy.map(x => '<blockquote>' + esc(x.text) + '<cite>— ' + esc(x.by || 'Alguien') + '</cite></blockquote>').join('') +
      (ph.length ? '<div class="bkp">' + ph.map(p => '<figure><img alt="' + esc(p.caption || '') + '" data-pid="' + esc(p.id) + '" src="' + esc(bkCache.get(p.id) || imgSrc(p.thumb)) + '">' + (p.caption ? '<figcaption>' + esc(p.caption) + '</figcaption>' : '') + '</figure>').join('') + '</div>' : '') + '</section>'; }
  return h + '<p class="bkf">Hecho con Cuaderno de viaje · ' + esc(longD(today())) + '</p>'; }
// Fotos del libro: la grande reducida a 1000 px (suficiente para imprimir y no pesa tanto al descargar)
const bkCache = new Map(); let bkRun = 0;
async function bkImg(p) { if (bkCache.has(p.id)) return bkCache.get(p.id);
  const s = await fullOf(p); let o = s;
  if (s && s !== imgSrc(p.thumb)) try { o = await toData((await shrink(await dataToBlob(s), 1000, .8)).blob); } catch {}
  if (o) bkCache.set(p.id, o); return o; }
async function bookLoad(run) {
  const ims = [...$('#bookC').querySelectorAll('img[data-pid]')], st = $('#bkS'); let i = 0;
  const one = async () => { while (i < ims.length && run === bkRun) { const im = ims[i++], p = T?.photos.find(x => x.id === im.dataset.pid); if (!p) continue;
    st.textContent = 'Cargando fotos: ' + i + ' de ' + ims.length + '…'; try { const s = await bkImg(p); if (s && run === bkRun) im.src = s; } catch {} } };
  await Promise.all([one(), one(), one()]); if (run === bkRun) st.textContent = ims.length ? 'Fotos listas.' : ''; return run === bkRun; }
function openBook() {
  const t = T; if (!t) return; const b = $('#book'), n = $('#bkN').value || '12';
  const fill = () => { $('#bookC').innerHTML = '<style>' + BKCSS + '</style>' + bookHtml(t, n); bookLoad(++bkRun); };
  // Los países de la portada necesitan los datos de países: si aún no estaban, se vuelve a pintar al llegar
  if (!GEO) geoLoad().then(() => { if (!b.hidden && T === t) fill(); }).catch(() => {});
  fill(); b.hidden = false; b.scrollTop = 0; $('#bkX').focus();
  // El botón «atrás» del móvil cierra el libro en vez de salir de la app
  if (!history.state?.book) try { history.pushState({ book: 1 }, ''); } catch {} }
function hideBook() { bkRun++; $('#book').hidden = true; $('#bookC').innerHTML = ''; }
function closeBook() { if (history.state?.book) history.back(); else hideBook(); }
addEventListener('popstate', () => { if (!$('#book').hidden && !history.state?.book) hideBook(); });
async function bookSave() {
  const t = T, st = $('#bkS'); st.textContent = 'Preparando…'; if (!await bookLoad(++bkRun)) return;
  saveFile(fname(t.name) + ' - libro del viaje.html', '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(t.name) + '</title><style>body{margin:0;background:#fff}</style></head><body><div class="bk">' + $('#bookC').innerHTML + '</div></body></html>', 'text/html');
  st.textContent = 'Descargado. Ábrelo con el navegador; para imprimirlo, desde su menú.'; }

/* ---------- cerrar el viaje ---------- */
// Al volver: se descargan los originales en un zip y en la nube cada foto se queda en tamaño «recuerdo» (1200 px), que se ve
// bien en el móvil, en el ordenador y en el libro, y ocupa más o menos la mitad. El resto del viaje (itinerario, lista, diario…)
// no cambia. Las fotos cerradas llevan arch: 2 (las archivadas con versiones antiguas, arch: 1, solo tienen la miniatura).
const keepsOrig = p => !p.arch;
function closeForm() {
  const t = T, ph = t.photos.filter(keepsOrig), r = range(t), b = ph.reduce((a, p) => a + (num(p.fz) || FULL_EST), 0); if (!ph.length) return;
  dF.innerHTML = '<h2>Cerrar el viaje</h2><p style="margin-top:0">«' + esc(t.name) + '» se queda en la app tal cual: itinerario, mapa, lista, diario y libro. Solo cambian las fotos: las ' + ph.length + ' se guardan en <b>tamaño recuerdo</b> (bien para verlas en el móvil, el ordenador o el libro) y <b>los originales se quitan ' + (t.where === 'cloud' ? 'de la nube' : 'de este móvil') + '</b>. Se liberan más o menos ' + mb(b * .55) + '.</p>' +
    (r && today() <= r[1] ? '<div class="note"><span><b>El viaje aún no ha terminado.</b> Lo normal es cerrarlo al volver, cuando ya estén todas las fotos.</span></div>' : '') +
    '<ol class="steps"><li><b>Descarga los originales</b> y guarda el zip en un sitio seguro (el ordenador, Google Drive…).<div class="row" style="margin-top:6px"><button type="button" class="btn" data-dl="zip"><svg><use href="#i-down"/></svg>Descargar fotos (.zip)</button></div><p class="small" id="arNote" style="margin:4px 0 0"></p></li>' +
    '<li><label class="tog"><input type="checkbox" id="arOk"> Ya tengo el zip guardado</label><p class="small" id="arH" style="margin:4px 0 0">Se activa cuando el zip se descarga con todas las fotos.</p></li><li>Las fotos de la nube pasan a tamaño recuerdo. <b>No se puede deshacer.</b></li></ol><p class="small" id="clSt" aria-live="polite"></p>' +
    '<div class="row" style="margin-top:16px"><button class="btn pri" type="submit" id="arGo" disabled>Cerrar el viaje</button><button class="btn" type="button" id="arX">Cancelar</button></div>';
  let busy = false;
  const ready = () => { const z = zipOk.get(t.id); return !!z && ph.every(p => z.has(p.id)); };
  const upd = miss => { const ck = $('#arOk'); if (!ck || busy) return; $('#arNote').style.color = miss ? 'var(--tom)' : ''; ck.disabled = !ready(); $('#arH').hidden = ready(); if (ck.disabled) { ck.checked = false; $('#arGo').disabled = true; } };
  onZip = upd; upd();
  $('#arOk').onchange = e => { $('#arGo').disabled = !e.target.checked; };
  $('#arX').onclick = () => { if (!busy) dlg.close(); };
  dlg.oncancel = e => { if (busy) e.preventDefault(); };
  dF.onsubmit = async e => { e.preventDefault(); if (!$('#arOk').checked || busy || !ready()) return;
    if (t.where === 'cloud' && !navigator.onLine) return toast('Hace falta conexión para cerrar el viaje');
    busy = true; $('#arGo').disabled = $('#arX').disabled = $('#arOk').disabled = true;
    let ok = 0, bad = 0, lost = 0, freed = 0; const el = $('#clSt');
    for (const p of ph) { el.innerHTML = '<span class="spin"></span> Reduciendo foto ' + (ok + bad + lost + 1) + ' de ' + ph.length + '…';
      try { const src = await origOf(t, p); if (!src) { lost++; continue; }
        const im = await shrink(await dataToBlob(src), 1200, .7), s2 = await toData(im.blob);
        if (s2.length < src.length) { await Promise.race([ST().set(P('full', p.id), { data: s2 }), new Promise((_, ko) => setTimeout(() => ko(new Error('sin respuesta')), 30000))]); fullKeep(p.id, s2); bkCache.delete(p.id); freed += src.length - s2.length; put('photos', { ...(t.photos.find(x => x.id === p.id) || p), arch: 2, fz: s2.length, w: im.w, h: im.h }); }
        else put('photos', { ...(t.photos.find(x => x.id === p.id) || p), arch: 2, fz: src.length });
        ok++; } catch (err) { console.warn(err); bad++; } }
    busy = false; dlg.oncancel = null; dlg.close();
    if (ok) { t.closed = today(); if (T === t) saveMeta(); listUp(t.id, { closed: t.closed }); }
    toast(ok ? 'Viaje cerrado: ' + ok + (ok === 1 ? ' foto en tamaño recuerdo' : ' fotos en tamaño recuerdo') + ', unos ' + mb(freed) + ' liberados' + (bad ? '. ' + bad + ' no se pudieron reducir: vuelve a intentarlo' : '') : lost && !bad ? 'No hay originales que reducir: esas fotos ya solo están en pequeño' : 'No se pudo reducir ninguna foto: revisa la conexión');
    spaceCheck(); };
  dlg.showModal(); }

/* ---------- navigation & render ---------- */
function setHash() {
  if (!T || ui.pendDay) return;
  const pg = ui.view === 'itinerario' ? (ui.day ? (ui.day === 'none' ? 'sin-fecha' : 'dia-' + dayN(T, ui.day)) : 'resumen') : ui.view;
  const h = '#/' + T.id + '/' + pg;
  if (location.hash !== h) try { history.replaceState(null, '', h); } catch {}
  if (ui.view === 'itinerario' && ui.day === today() && hoyH !== h + ui.day) { hoyH = h + ui.day; lsSet('cdv.hoy', [h, ui.day]); } }
// Se apunta cuál era la página de «Hoy»: si el navegador la vuelve a abrir otro día, se va al día nuevo y no al de entonces.
let hoyH = '';
const oldHoy = () => { const [h, d] = lsGet('cdv.hoy', []); return h === location.hash && d !== today(); };
function readHash() {
  const m = /^#\/([A-Za-z0-9]{8,40})(?:\/([a-z0-9-]+))?/.exec(location.hash);
  if (!m) return null;
  return { id: m[1], pg: m[2] || '' }; }
function applyPage(pg) {
  if (!pg) return;
  if (['lista', 'info', 'album', 'viaje'].includes(pg)) { ui.view = pg; return; }
  ui.view = 'itinerario';
  if (pg === 'resumen') ui.day = null;
  else if (pg === 'sin-fecha') ui.day = 'none';
  else { const n = /^dia-(\d+)$/.exec(pg); if (n && T) { const r = T.got.stops && range(T); if (r) ui.day = addD(r[0], +n[1] - 1); else ui.pendDay = +n[1]; ui.dayPicked = true; } } }
function go(v, push = true) {
  if (!['itinerario', 'lista', 'info', 'album', 'viaje'].includes(v)) v = 'itinerario'; ui.view = v;
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v));
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  document.body.classList.toggle('cartel', !!T); if (v !== 'itinerario') toggleBig(false);
  if (push) setHash();
  if (v === 'itinerario') map?.invalidateSize(); // el mapa acaba de hacerse visible: que Leaflet mida su tamaño antes de encuadrar
  render(); if (v === 'itinerario') setTimeout(() => { map?.invalidateSize(); }, 30); }
let rq = 0, lastFitKey = '';
function schedRender() { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; render(); }); }
function render() {
  if (!T) return;
  if (T.got.meta === 'missing') { const id = T.id; LIST = LIST.filter(x => x.id !== id); saveList(); unwatch?.(); T = null; showMissing('missing'); return; }
  if (ui.pendDay && T.got.stops) { const r = range(T); if (r) ui.day = addD(r[0], ui.pendDay - 1); ui.pendDay = 0; }
  if (!ui.dayPicked && T.got.stops) { ui.dayPicked = true; const r = range(T), td = today(); if (r && td >= r[0] && td <= r[1]) ui.day = td; }
  renderHead(); document.body.classList.add('cartel');
  if (ui.view === 'itinerario') {
    renderIti();
    const key = T.id + '|' + (ui.day || '') + '|' + T.stops.filter(s => s.lat != null).length;
    drawMap(key !== lastFitKey); lastFitKey = key; }
  else if (ui.view === 'lista') renderLista();
  else if (ui.view === 'album') renderAlbum();
  else if (ui.view === 'info') { if (!document.activeElement?.closest?.('#v-info .fxc')) renderInfo(); }
  else { const x = cab('viaje', 'Viaje'), c = $('#cabV'); if (c._h !== x) { c._h = x; c.innerHTML = x; renderSync(); } renderShare(); renderDl(); if (!document.activeElement?.closest?.('#setF')) renderSettings(); renderTrips(); renderInstall(); renderSpace(); renderAbout(); }
  if (lbList.length && $('#lb').open) { const cur = lbList[lbI]; const nw = T.photos.find(p => p.id === cur?.id); if (nw) lbList[lbI] = nw; }
  spaceCheck(); recMaybe(); setHash(); }
// Con la app abierta, cada medio minuto (y al volver a ella) se actualiza sola la «hora de salir», sin mover el mapa, y al cambiar
// de día pasa de «Hoy» al día nuevo. Si hay algo abierto encima (un formulario, una foto, el libro…), espera a que se cierre.
let lvKey = '', nxId = '', dayNow = today();
function tick() {
  if (!T || document.hidden) return; const td = today();
  if (td !== dayNow) { if (ui.pick || !$('#book').hidden || document.querySelector('dialog[open]')) return;
    if (ui.day === dayNow && inTrip(T, td)) { ui.day = td; ui.sel = ui.leg = ui.legOpen = null; $('#listw').scrollTop = 0; }
    dayNow = td; render(); return; }
  if (ui.view !== 'itinerario') return; const nx = nextStop(T), li = leaveInfo(T), k = (nx?.id || '') + begun(nx) + '|' + (li ? li.left : '');
  if (k !== lvKey) { lvKey = k; renderPost(); if (ui.day) renderDay(); else renderOverview(); if (nx?.id !== nxId) { nxId = nx?.id; drawMap(false); } else drawCard(); } }
setInterval(tick, 30000);
document.addEventListener('visibilitychange', tick); addEventListener('pageshow', tick);

/* ---------- events ---------- */
document.querySelector('nav').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b && T) go(b.dataset.v); });
addEventListener('hashchange', () => { const h = readHash(); if (!h) return; if (!T || h.id !== T.id) { const e = LIST.find(x => x.id === h.id); openTrip(h.id, e?.where || 'cloud'); } applyPage(h.pg); go(ui.view, false); });
$('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'addStop') return stopForm(null); ui.day = b.dataset.day || null; ui.sel = null; ui.leg = null; render(); $('#listw').scrollTop = 0; });
document.body.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) return go(g.dataset.go);
  const ir = e.target.closest('[data-ir]'); if (ir) { const x = $('#' + ir.dataset.ir), w = $('#v-viaje'); if (x.tagName === 'DETAILS') x.open = true; w.scrollTo({ top: w.scrollTop + x.getBoundingClientRect().top - w.getBoundingClientRect().top - $('#irs').offsetHeight - 12, behavior: reduced() ? 'auto' : 'smooth' }); return; }
  const vm = e.target.closest('[data-map]'); if (vm) return verMapa(vm.dataset.map);
  const dc = e.target.closest('.dcard'); if (dc) { ui.day = dc.dataset.day; ui.sel = null; ui.leg = null; render(); $('#listw').scrollTop = 0; return; }
  const dn = e.target.closest('[data-dnav]'); if (dn) { const ds = tripDays(T), i = ds.indexOf(ui.day) + (+dn.dataset.dnav); if (ds[i]) { ui.day = ds[i]; ui.sel = null; ui.leg = null; render(); $('#listw').scrollTop = 0; } return; }
  const d = e.target.closest('[data-done]'); if (d) { const s = T.stops.find(x => x.id === d.dataset.done); const v = { ...s, done: !s.done }; put('stops', v); if (v.done) showNextLeg(v, !!d.closest('.pase')); else if (ui.leg?.includes(s.id)) { ui.leg = null; drawMap(false); } return; }
  const ed = e.target.closest('[data-edit]'); if (ed) return stopForm(ed.dataset.edit);
  const lm = e.target.closest('[data-legm]'); if (lm) { ui.legOpen = ui.legOpen === lm.dataset.legm ? null : lm.dataset.legm; renderIti(); return; }
  const ls = e.target.closest('[data-legset]'); if (ls && ls.dataset.legset.startsWith('H~')) { const s = T.stops.find(x => x.id === ls.dataset.legset.slice(2)); ui.legOpen = null; if (s && s.retMode !== ls.dataset.mode) put('stops', { ...s, retMode: ls.dataset.mode }); else renderIti(); return; }
  if (ls) { const s = T.stops.find(x => x.id === ls.dataset.legset); ui.legOpen = null; if (s && s.legMode !== ls.dataset.mode) put('stops', { ...s, legMode: ls.dataset.mode }); else renderIti(); return; }
  const dcb = e.target.closest('[data-doc]'); if (dcb) { const [sid, i] = dcb.dataset.doc.split('|'), s = T.stops.find(x => x.id === sid); if (s?.docs) openDoc(s.docs, +i); return; }
  if (e.target.closest('#addStop2')) return stopForm(null);
  const tdn = e.target.closest('[data-tdone]'); if (tdn) { const x = T.todos.find(y => y.id === tdn.dataset.tdone); if (!x || tdn.disabled) return;
    // Al marcarla: tic verde un momento y pasa a «Completado» (con «Deshacer» por si fue sin querer)
    const nd = !x.done; let undo = false; tdn.disabled = true; tdn.closest('.td').classList.add(nd ? 'tick' : 'untick');
    setTimeout(() => { if (!undo) put('todos', { ...x, done: nd, dby: nd ? ME || '' : '', dat: Date.now() }); }, reduced() ? 0 : 450);
    toast((nd ? 'Completado: ' : 'Pendiente otra vez: ') + x.text, () => { undo = true; put('todos', { ...x }); }); return; }
  const tde = e.target.closest('[data-tdedit]'); if (tde) return todoForm(tde.dataset.tdedit);
  const tds = e.target.closest('[data-tdsug]'); if (tds) { const [k, ...s] = tds.dataset.tdsug.split('|'); addTodo(s.join('|'), k); return; }
  if (e.target.closest('#arch,#closeGo')) return closeForm();
  const tdr = e.target.closest('[data-tdrec]'); if (tdr) { const x = T.todos.find(y => y.id === tdr.dataset.tdrec); if (x) recDrop(x); return; }
  if (e.target.closest('#recBack')) { T.recOff = []; saveMeta(); recRun(T, true); return; }
  if (e.target.closest('#infEd')) return infoForm();
  const dyw = e.target.closest('[data-dyw]'); if (dyw) return diaryForm(dyw.dataset.dyw);
  if (e.target.closest('[data-book]')) return openBook();
  if (e.target.closest('#geoGo')) return locateAll();
  const im = e.target.closest('[data-imp]'); if (im) { if (im.dataset.imp === 'x') { ui.imp = null; $('#prev').innerHTML = ''; } else applyImport(im.dataset.imp); return; }
  const st = e.target.closest('.stop'); if (st && !e.target.closest('a,button')) return select(st.dataset.id);
  if (e.target.closest('#tplGo')) return tplForm();
  const dw = e.target.closest('[data-dl]'); if (dw) return download(dw.dataset.dl);
  const pb = e.target.closest('[data-ph]'); if (pb) { const dd = pb.dataset.phday; return openLb(dayPhotos(T, dd), +pb.dataset.ph); }
  if (e.target.closest('#shareGo')) return moveToCloud();
  if (e.target.closest('#shareBtn')) return shareLink();
  if (e.target.closest('#instGo')) { instEv?.prompt(); instEv?.userChoice.finally(() => { instEv = null; renderInstall(); }); return; }
  if (e.target.closest('#newTrip,#newTrip2')) return createTrip({ meta: { name: 'Mi viaje' } }).then(() => go('viaje'));
  if (e.target.closest('#sampleTrip,#sampleTrip2')) return createTrip(sampleData(), 'local').then(() => go('itinerario'));
  const o = e.target.closest('[data-open]'); if (o) { const x = LIST.find(y => y.id === o.dataset.open); openTrip(x.id, x.where); go('itinerario'); return; }
  const fg = e.target.closest('[data-forget]'); if (fg) { const id = fg.dataset.forget; LIST = LIST.filter(x => x.id !== id); saveList(); if (T?.id === id) bootTrip(); else renderTrips(); toast('Quitado de este dispositivo; sigue disponible con el enlace'); return; }
  const dl = e.target.closest('[data-del]'); if (dl) {
    const xc = LIST.find(y => y.id === dl.dataset.del); if (xc?.where === 'cloud') return delForm(xc);
    if (!dl.dataset.sure) { const lb = dl.textContent; dl.dataset.sure = 1; dl.textContent = '¿Seguro?'; dl.style.color = 'var(--tom)'; setTimeout(() => { if (dl.isConnected) { delete dl.dataset.sure; dl.textContent = lb; dl.style.color = ''; } }, 3500); return; }
    if (xc) delTrip(xc); } });
function delTrip(x) { const id = x.id;
  LIST = LIST.filter(y => y.id !== id); saveList();
  stores[x.where]?.deleteTrip(id).catch(err => { console.warn(err); toast('No se pudo borrar del todo'); }); docCacheDrop(id);
  if (T?.id === id) { unwatch?.(); T = null; bootTrip(); } else renderTrips();
  toast(x.where === 'cloud' ? 'Viaje borrado para todos' : 'Viaje borrado'); }
// Borrar un viaje compartido lo quita de los móviles de todos: hay que escribir su nombre (dan igual mayúsculas, acentos y signos)
function delForm(x) {
  const name = (x.name || 'Viaje').trim() || 'Viaje', k = v => norm(v) || v.trim();
  dF.innerHTML = '<h2>Borrar para todos</h2><p style="margin-top:0">«' + esc(name) + '» desaparecerá de los móviles de <b>todos los que tienen el enlace</b>: itinerario, lista, diario y fotos. <b>No se puede deshacer.</b></p>' +
    '<p class="small">Si solo quieres dejar de verlo tú, cancela y usa «Quitar de aquí».</p>' +
    '<label class="f">Para borrarlo, escribe el nombre del viaje<input id="dlN" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + esc(name) + '"></label>' +
    '<div class="row" style="margin-top:16px"><button class="btn tom" type="submit" id="dlGo" disabled>Borrar para todos</button><button class="btn" type="button" id="dlX">Cancelar</button></div>';
  const okN = () => k($('#dlN').value) === k(name);
  $('#dlN').oninput = () => { $('#dlGo').disabled = !okN(); };
  $('#dlX').onclick = () => dlg.close();
  dF.onsubmit = e => { e.preventDefault(); if (!okN()) return; if (!navigator.onLine) return toast('Hace falta conexión para borrar el viaje para todos'); dlg.close(); delTrip(x); };
  dlg.showModal(); }
document.body.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#book').hidden) return closeBook(); if (e.key !== 'Enter') return; const st = e.target.closest?.('.stop,.dcard'); if (st && e.target === st) { e.preventDefault(); st.click(); } });
function upPick(up) { const f = [...(up.files || [])], v = up.dataset.upday === 'sel' ? ($('#upDay')?.value || ui.upDay || 'auto') : up.dataset.upday; if (f.length) uploadPhotos(f, v === 'auto' ? '' : v); up.value = ''; }
// Si llega un cambio de otro móvil con el selector de fotos abierto, la pantalla se repinta y ese botón deja de estar en la página:
// su «change» ya no llegaría a document y las fotos elegidas se perderían. Por eso se escucha también en el propio botón.
document.addEventListener('click', e => { const up = e.target.closest?.('input[data-upday]'); if (up) { ui.upIn = up; up.onchange = ev => { ev.stopPropagation(); upPick(up); }; } });
document.addEventListener('change', e => {
  const up = e.target.closest?.('[data-upday]'); if (up) return upPick(up);
  if (e.target.id === 'upDay') { ui.upDay = e.target.value; return; }
  if (e.target.id === 'tdP') { ui.tdPh = e.target.value; return; }
  if (e.target.id === 'lbC') { const p = lbList[lbI]; if (p) { const n = { ...p, caption: e.target.value.trim().slice(0, 200) }; lbList[lbI] = n; put('photos', n); } return; }
  if (e.target.id === 'lbDay') { const p = lbList[lbI]; if (p) { const n = { ...p, date: e.target.value }; lbList[lbI] = n; put('photos', n); toast(n.date ? 'Foto movida al ' + longD(n.date) : 'Foto sin día'); } return; }
  if (e.target.id === 'file') { const f = e.target.files[0]; if (f) readFile(f); e.target.value = ''; } });
// Conversor de moneda de la pestaña Info: al escribir en un lado se calcula el otro
document.addEventListener('input', e => { const i = e.target.closest?.('[data-fx]'); if (!i) return; const r = FX?.rates?.[i.dataset.fx], v = num(i.value); if (!r || v == null) return;
  const o = i.parentNode.querySelector('[data-fxs="' + (i.dataset.fxs === 'l' ? 'e' : 'l') + '"]'); if (o) o.value = n2(i.dataset.fxs === 'l' ? v / r : v * r); });
$('#bkX').onclick = closeBook; $('#bkP').onclick = () => window.print(); $('#bkD').onclick = () => bookSave();
$('#bkN').onchange = () => { if (!$('#book').hidden) openBook(); };
document.addEventListener('submit', e => {
  if (e.target.id === 'tdF') { e.preventDefault(); const v = $('#tdI').value.trim(); if (!v) return; ui.tdPh = $('#tdP').value; ui.tdFocus = true; $('#tdI').value = ''; addTodo(v, ui.tdPh); return; }
  if (e.target.id === 'joinF') { e.preventDefault(); const v = $('#joinI').value.trim(), m = /#\/([A-Za-z0-9]{20,40})/.exec(v) || /^([A-Za-z0-9]{20,40})$/.exec(v);
    if (!m) return toast('Ese enlace no parece de un viaje. Copia el enlace entero que te enviaron.');
    if (!stores.cloud) return toast('Esta copia de la app no está conectada a la nube.');
    const x = LIST.find(y => y.id === m[1]); openTrip(m[1], x?.where || 'cloud'); go('itinerario'); return; }
  if (e.target.id !== 'setF') return; e.preventDefault(); const t = T;
  t.name = $('#sName').value.trim() || t.name;
  t.people = $('#sPpl').value.split(',').map(x => x.trim()).filter(Boolean);
  const me = $('#sMe').value.trim(); if (me) { ME = me; lsSet(LSME, me); }
  t.sample = false; saveMeta(); document.activeElement?.blur(); toast('Ajustes guardados'); });
const lbs = $('#lbs');
lbs.addEventListener('scroll', () => { clearTimeout(lbT); lbT = setTimeout(() => { const i = Math.round(lbs.scrollLeft / (lbs.clientWidth || 1)); if (i !== lbI && lbList[i]) { lbI = i; lbInfo(); } }, 90); });
const lbGo = d => { const i = Math.max(0, Math.min(lbList.length - 1, lbI + d)); lbs.scrollTo({ left: i * lbs.clientWidth, behavior: reduced() ? 'auto' : 'smooth' }); };
$('#lbP').onclick = () => lbGo(-1); $('#lbNx').onclick = () => lbGo(1); $('#lbX').onclick = () => $('#lb').close();
$('#lb').addEventListener('close', () => { lbList = []; });
$('#lb').addEventListener('keydown', e => { if (/INPUT|SELECT/.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') lbGo(-1); if (e.key === 'ArrowRight') lbGo(1); });
$('#lbI').addEventListener('click', e => {
  if (e.target.closest('#lbD')) return download('photo');
  const b = e.target.closest('#lbDel'); if (!b) return;
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '¿Borrar para todos?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Borrar foto'; } }, 3500); return; }
  const p = lbList[lbI]; drop('photos', p.id); ST().del(P('full', p.id)).catch(() => {}); $('#lb').close(); toast('Foto borrada'); });
const dvGo = k => { const n = dv.list.length; if (n > 1) openDoc(dv.list, (dv.i + k + n) % n); };
$('#dvP').onclick = () => dvGo(-1); $('#dvNx').onclick = () => dvGo(1); $('#dvX').onclick = () => $('#docv').close();
$('#docv').addEventListener('close', () => { pdfClean(); $('#dvB').innerHTML = ''; if (dv.url) URL.revokeObjectURL(dv.url); dv = { list: [], i: 0, url: '' }; });
$('#docv').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') dvGo(-1); if (e.key === 'ArrowRight') dvGo(1); });
$('#dvB').addEventListener('click', e => { if (e.target.closest('[data-dvs]')) return dvShare(); const w = e.target.closest('.dvi'); if (w) w.classList.toggle('z'); });
$('#dvA').addEventListener('click', async e => { if (e.target.closest('[data-dvs]')) return dvShare(); const zb = e.target.closest('[data-dvz]'); if (zb) return pdfZoom(+zb.dataset.dvz); if (!e.target.closest('#dvD')) return; const d = dv.list[dv.i]; if (!d) return; try { saveFile(fname(d.name) + (d.type === 'application/pdf' ? '.pdf' : '.jpg'), await docBlob(T, d)); } catch { toast('No se pudo descargar'); } });
$('#mFit').onclick = () => fitMap(); $('#mBig').onclick = () => toggleBig(false); $('#pickX').onclick = () => finishPick(null);
const drp = $('#drop');
drp.addEventListener('dragover', e => { e.preventDefault(); drp.classList.add('ov'); });
drp.addEventListener('dragleave', () => drp.classList.remove('ov'));
drp.addEventListener('drop', e => { e.preventDefault(); drp.classList.remove('ov'); const f = e.dataTransfer.files[0]; if (f) readFile(f); });

/* ---------- boot ---------- */
function bootTrip() {
  const h = readHash();
  // Abierta como app instalada: se abre el viaje del enlace, pero en el día de hoy y no en la página que se guardó al instalar.
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (h) { const e = LIST.find(x => x.id === h.id), old = oldHoy(); openTrip(h.id, e?.where || 'cloud'); if (!app && !old) applyPage(h.pg); }
  else if (LIST.length) { const x = LIST.slice().sort((a, b) => (b.last || 0) - (a.last || 0))[0]; openTrip(x.id, x.where); }
  else { createTrip(sampleData(), 'local').then(() => go('itinerario')); return; }
  if (T) go(ui.view, false); }
(async () => {
  initMap();
  stores.local = await localStore();
  if (firebaseConfig) { try { stores.cloud = await cloudStore(firebaseConfig); } catch (e) { console.warn(e); cloudErr = e?.message || 'no se pudo conectar'; } }
  bootTrip();
  const h = readHash(); if (h && stores.cloud && !ME && !LIST.find(x => x.id === h.id)?.seen) { listUp(h.id, { seen: 1 }); setTimeout(() => { if (!ME) askName(); }, 600); }
  try { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
})();
