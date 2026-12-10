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
// Una fecha con día y mes: 2026-12-15, 15/12, 15/12/26, 15.12.2026, 15-12-2026, «15 de diciembre», «15 dic 2026».
// Con `at`, solo si empieza justo ahí.
const DRE = /(\d{4})-(\d{1,2})-(\d{1,2})|(?<!\d)(\d{1,2})([\/.\-])(\d{1,2})(?:\5(\d{4}|\d{2}))?(?!\d|:\d)|(?<!\d)(\d{1,2})\s*(?:de\s+)?([a-z]{3,})\.?(?:,?\s*(?:de\s+|del\s+)?(\d{4}))?/;
function absDate(t, ctx, at) {
  const re = new RegExp(DRE.source, at == null ? 'g' : 'y'); if (at != null) re.lastIndex = at;
  let m;
  while ((m = re.exec(t))) {
    let y = null, mo, d;
    if (m[1]) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if (m[4]) { d = +m[4]; mo = +m[6]; if (m[7]) y = +m[7]; else if (m[5] === '-') mo = 0; }
    else { d = +m[8]; mo = MONW.has(m[9]) ? MOI[m[9].slice(0, 3)] : 0; if (m[10]) y = +m[10]; }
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
  const s = String(v).trim(); let m;
  if (m = /^(\d{1,3})$/.exec(s)) { if (ctx.dom) return domDate(ctx, +m[1]); ctx.rel = 1; return addD(ctx.start, +m[1] - 1); }
  const L = dayLabel(s, ctx); if (L) return L.d;
  // Una fecha en medio del texto («Llegada 15/12»)
  const t = low(s), a = absDate(t, ctx); if (a) return a.d;
  if (m = /(?<!\d)(\d{1,2})-(\d{1,2})(?!\d)/.exec(t)) return okD(yOf(+m[2], +m[1], ctx), +m[2], +m[1]);
  return ''; }
function parseTime(v) {
  if (v == null || v === '') return '';
  if (typeof v === 'number') { const f = v % 1; if (f === 0 && v >= 0 && v < 24) return pad(v) + ':00'; const mm = Math.round(f * 1440); return pad(Math.floor(mm / 60) % 24) + ':' + pad(mm % 60); }
  const w = norm(v);
  if (!/\d/.test(w)) { if (/madrugada/.test(w)) return '07:00'; if (/desayuno|breakfast/.test(w)) return '08:30'; if (/manana|morning/.test(w)) return '09:00'; if (/mediodia|almuerzo|noon/.test(w)) return '13:00';
    if (/^(comida|lunch)$/.test(w)) return '14:00'; if (/tarde|afternoon/.test(w)) return '16:00'; if (/noche|night|evening|cena|dinner/.test(w)) return '20:00'; return ''; }
  const m = /(\d{1,2})\s*(?:[:.h]\s*(\d{2}))?/.exec(String(v));
  if (!m) return ''; const h = +m[1], mi = +(m[2] || 0); return h < 24 && mi < 60 ? pad(h) + ':' + pad(mi) : ''; }
// Una celda que es solo una hora o una franja: «10:00», «9.30 h», «10:00 - 12:00», «Mañana», «Por la tarde», o una hora de Excel
const TIMEISH = v => typeof v === 'number' ? v > 0 && v < 1 :
  /^\s*(?:2[0-3]|[01]?\d)(?:[:.h][0-5]\d|h)\s*(?:h|hs|horas?)?\s*(?:(?:-|–|a)\s*(?:2[0-3]|[01]?\d)(?:[:.h][0-5]\d|h)?\s*h?)?\s*$/i.test(String(v ?? '')) ||
  /^\s*(?:por la |a la |de )?(?:madrugada|manana|mediodia|tarde|noche|morning|afternoon|evening|night|desayuno|almuerzo|comida|cena|breakfast|lunch|dinner)\s*$/.test(low(v));
function parseCoords(v) {
  const s = String(v ?? ''); const m = /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(s) || /(-?\d{1,2}\.\d+)\s*[,; ]\s*(-?\d{1,3}\.\d+)/.exec(s);
  if (!m) return null; const la = +m[1], lo = +m[2]; return Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : null; }
function normStop(o, ctx) {
  let title = String(o.title ?? '').trim(); if (!title) return null;
  let notes = String(o.notes ?? '').trim(), time = parseTime(o.time), m, tt = '';
  // «10:00 Museo», «10.30 - 12:00: Museo», «Tarde: paseo»: la hora sale del texto y se quita del título
  if (m = /^(?:(2[0-3]|[01]?\d)[:.h]([0-5]\d)|(2[0-3]|1\d|0?[6-9])h(?=\s))\s*(?:h|hs)?(?:\s*(?:-|–|a)\s*(?:2[0-3]|[01]?\d)(?:[:.h][0-5]\d)?\s*h?)?(?:\s*(?:en adelante|aprox\.?|aproximadamente))?\s*[-–—:|·.,)]?\s*(?=\S)/i.exec(title)) { tt = m[1] ? pad(+m[1]) + ':' + m[2] : pad(+m[3]) + ':00'; title = title.slice(m[0].length).trim(); }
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
  return { id: 's' + uid(), date: parseDate(o.date, ctx), time, title, city: String(o.city ?? '').trim(), address: String(o.address ?? '').trim(), type: tp, lat: lat ?? null, lon: lon ?? null, notes, ref: String(o.ref ?? '').trim(), done: !!o.done }; }
const FIELDS = [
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
function cellStops(v) {
  const ls = String(v ?? '').split(/\r?\n/).map(x => x.trim()).filter(Boolean), tl = x => /^(?:2[0-3]|[01]?\d)[:.h][0-5]\d/.test(x) || /^(?:por la\s+)?(?:mañana|manana|mediodía|mediodia|tarde|noche)\s*[:\-–—]/i.test(x);
  if (ls.length < 2 || ls.filter(tl).length < 2) return ls.length ? [{ title: ls[0], notes: ls.slice(1).join('\n') }] : [];
  const out = [];
  for (const x of ls) { if (tl(x) || !out.length) out.push({ title: x, notes: '' }); else out[out.length - 1].notes += (out[out.length - 1].notes ? '\n' : '') + x; }
  return out; }
const cellTxt = v => v instanceof Date ? shortD(ymd(v)) : typeof v === 'number' ? (v > 20000 && v < 80000 ? shortD(serial(v)) : v > 0 && v < 1 ? parseTime(v) : String(v)) : String(v ?? '').trim();
const filled = r => r.map((c, j) => [c, j]).filter(([c]) => c !== '' && c != null && String(c).trim() !== '');
const TOTAL = r => r.some(c => typeof c === 'string' && /^(total|subtotal|suma|gastosporpersona|porpersona|totalgastos|importetotal)/.test(norm(c)));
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
function parseBook(wb) {
  const out = { meta: {}, stops: [], todos: [], warn: [], rel: false };
  const sheets = wb.SheetNames.map(n => ({ n, ws: wb.Sheets[n], rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }) }));
  for (const s of sheets) { const nn = norm(s.n);
    const kv = s.rows.length && s.rows.every(r => r.filter(c => c !== '').length <= 2);
    if (kv && (/^(viaje|info|datos|config|resumen|trip)/.test(nn) || s.rows.some(r => /^(nombre|moneda|presupuesto|viajeros)/.test(norm(r[0]))))) {
      for (const r of s.rows) { const k = norm(r[0]), v = r[1]; if (v === '' || v == null) continue;
        if (/^(viajeros|personas|people|travelers)/.test(k)) out.meta.people = String(v).split(/[,;/]| y /).map(x => x.trim()).filter(Boolean);
        else if (/^(nombre|viaje|titulo|name)/.test(k)) out.meta.name = String(v);
        else if (/^(inicio|fechainicio|fechadeinicio|salida|start|desde)/.test(k)) out.meta.start = v; }
      s.meta = 1; } }
  const dc = { start: today(), year: new Date().getFullYear() };
  if (out.meta.start) { const d = parseDate(out.meta.start, dc); if (d) dc.start = d; }
  for (const s of sheets) { if (s.meta) continue;
    const nn = norm(s.n);
    if (/^(lista|tareas|pendiente|porhacer|checklist|equipaje|maleta|todo|preparativos|quellevar|cosasquellevar|antes|durante|documentacion|packing|recordatorios?)/.test(nn) || listHead(s.n)) { readList(s.rows, out, s.n); continue; }
    const n0 = out.stops.length, ctx = { ...dc, last: '', rel: 0 };
    const r = readSheet(s, out, ctx, dc);
    if (r === 'exp') out.warn.push('Hoja «' + s.n + '»: es de gastos y no se importa (esta app ya no lleva gastos).');
    else if (r === 'none') { if (s.rows.some(x => x.some(c => c !== ''))) out.warn.push('Hoja «' + s.n + '»: no encontré columnas reconocibles.'); }
    if (out.stops.length > n0 && ctx.rel) out.rel = true; }
  // La misma tarea dos veces (en la hoja Lista y en el itinerario): una sola
  const seenT = new Set(); out.todos = out.todos.filter(x => { const k = x.ph + '|' + norm(x.text); if (seenT.has(k)) return false; seenT.add(k); return true; });
  return out; }
// Una hoja de itinerario, en cualquiera de estas formas:
//  · tabla con cabecera (Fecha, Hora, Actividad…), con o sin títulos de día entre medias («Día 2 – Oporto»);
//  · tabla sin cabecera (se deduce cada columna por su contenido) o una sola columna de texto;
//  · una hoja por día (la hoja se llama «Día 1», «Lunes 15», «15-12»…);
//  · cuadrícula con un día por columna (y la hora o la franja en la primera columna);
//  · un día por fila con columnas de franja («Mañana», «Tarde», «Noche»).
function readSheet(s, out, ctx, dc) {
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
  if (gi >= 0) { readGrid(rows, ws, gi, ctx, push, out); return 'ok'; }
  let slots = [], extras = [], hk = '', dayCol = -1, tdCol = -1, lm = null;
  if (hi >= 0) {
    const H = rows[hi], body = rows.slice(hi + 1);
    // Las hojas de gastos se saltan: la app ya no lleva gastos (eso va en otra app)
    if (/gasto|presupuesto|coste|expense|budget|cost|cuenta/.test(norm(s.n)) || map.amount != null && map.time == null && map.lat == null && map.coords == null && map.city == null && map.address == null && !/itin|plan|ruta|agenda|dia/.test(norm(s.n))) return 'exp';
    // Columnas de franja: «Mañana | Tarde | Noche» (un día por fila)
    slots = H.map((h, j) => [j, typeof h === 'string' && !/\d/.test(h) && TIMEISH(h) ? parseTime(h) : '']).filter(x => x[1] && !Object.entries(map).some(([f, c]) => c === x[0] && f !== 'title' && f !== 'time'));
    if (slots.length >= 2) { for (const f of ['title', 'time']) if (slots.some(x => x[0] === map[f])) delete map[f];
      // con franjas, la columna «Lugar» o «Plan» de cada fila es el sitio del día (o una nota si es una frase)
      if (map.title != null && map.city == null) { dayCol = map.title; delete map.title; } }
    else slots = [];
    // La hora o la fecha sin nombre reconocible: por el contenido de la columna
    const free = j => !Object.values(map).includes(j) && !slots.some(x => x[0] === j) && j !== dayCol, share = (j, ok) => { const v = body.map(r => r[j]).filter(c => c !== '' && c != null); return v.length && v.filter(ok).length >= v.length * .6; };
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
    const ex = extras.map(([j, h]) => r[j] === '' || r[j] == null ? '' : (h ? h + ': ' : '') + cellTxt(r[j])).filter(Boolean).join('\n');
    const dv = dayCol >= 0 ? cellTxt(r[dayCol]) : '', dp = placeOf(dv);
    const base = { ...o, date: cur, city: (o.city !== '' && o.city != null ? o.city : '') || dp || sec?.city || '' };
    const one = (v, extra) => { cellStops(v).forEach((c, k) => push({ ...base, ...extra, title: c.title, notes: [c.notes, ...(k ? [] : [o.notes, dv && !dp ? dv : '', ex])].map(x => String(x ?? '').trim()).filter(Boolean).join('\n') })); };
    if (slots.length) { if (map.title != null) one(o.title); for (const [j, tm] of slots) if (r[j] !== '' && r[j] != null) one(r[j], { time: tm }); }
    else one(o.title);
    if (tdCol >= 0) { const v = cellTxt(r[tdCol]); if (v.length > 3 && !/^(si|no|ok|hecho|nada|ninguno|-)$/.test(norm(v))) { const ti = String(o.title ?? '').split(/\r?\n/)[0].trim(), x = todoOf([low(v).includes(low(ti)) || !ti ? v : v + ' · ' + ti], 'antes', out.meta.people); if (x) out.todos.push(x); } } });
  endSec();
  return 'ok'; }
// Cuadrícula: una columna por día (fila de cabecera con los días) y, a la izquierda, la hora o la franja de cada fila.
function readGrid(rows, ws, gi, ctx, push, out) {
  // Celdas combinadas a lo ancho («Hotel Shinjuku» en tres días): valen para cada día
  for (const m of ws['!merges'] || []) { const r0 = (ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).s : { r: 0, c: 0 }); if (m.s.r !== m.e.r) continue;
    const row = rows[m.s.r - r0.r]; if (!row) continue; for (let c = m.s.c + 1; c <= m.e.c; c++) row[c - r0.c] = row[m.s.c - r0.c]; }
  for (let i = 0; i < gi; i++) { const cs = filled(rows[i]); if (cs.length === 1 && typeof cs[0][0] === 'string' && !out.meta.name && cs[0][0].trim().length <= 80) out.meta.name = cs[0][0].trim(); }
  let cols = dayRow(rows[gi], ctx); const city = {};
  for (let i = gi + 1; i < rows.length; i++) { const r = rows[i], cs = filled(r); if (!cs.length || TOTAL(r)) continue;
    const dr = dayRow(r, { ...ctx, last: '' });
    if (dr) { if (dr.every(g => g.k === 'abs') && dr.length === cols.length && dr.every((g, k) => g.j === cols[k].j) && cols[0].k !== 'abs') cols = dr; else cols = dayRow(r, ctx); continue; }
    const c0 = Math.min(...cols.map(g => g.j)), lab = cs.find(([, j]) => j < c0 && !cols.some(g => g.j === j)), lv = lab ? lab[0] : '';
    const tm = lv !== '' && TIMEISH(lv) ? parseTime(lv) : '', isCity = /^(ciudad|destino|lugar|donde|zona|base|city)/.test(norm(lv));
    for (const g of cols) { const v = r[g.j]; if (v === '' || v == null) continue;
      if (isCity) { city[g.d] = cellTxt(v); continue; }
      for (const c of cellStops(v)) push({ title: c.title, notes: c.notes, date: g.d, time: tm, type: tm || lv === '' ? '' : cellTxt(lv) }); } }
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
const META = ['name', 'cur', 'budget', 'people', 'rates', 'created', 'sample', 'bytes'];
const metaOf = t => { const m = {}; for (const k of META) m[k] = t[k] ?? null; return m; };
const ST = () => stores[T.where];
const P = (k, id) => 'trips/' + T.id + '/' + k + '/' + id;
const saveList = () => lsSet(LSK, LIST);
function listUp(id, o) { const i = LIST.findIndex(x => x.id === id); if (i >= 0) LIST[i] = { ...LIST[i], ...o }; else LIST.push({ id, ...o }); saveList(); }

function wErr(e) { console.warn(e); toast('No se pudo guardar el cambio' + (e?.code === 'permission-denied' ? ': sin permiso en la base de datos' : '')); }
// La lista vive en «todos», que necesita las reglas de Firebase de esta versión: si aún no se han publicado, se avisa de eso.
function tErr(e) { if (e?.code !== 'permission-denied') return wErr(e); console.warn(e); if (T) T.todoErr = e.code; toast('La lista aún no funciona en la nube: falta publicar las reglas nuevas en Firebase'); schedRender(); }
function put(k, item) { const a = T[k], i = a.findIndex(x => x.id === item.id); if (i >= 0) a[i] = item; else a.push(item); ST().set(P(k, item.id), item).catch(k === 'todos' ? tErr : wErr); schedRender(); }
function drop(k, id) { T[k] = T[k].filter(x => x.id !== id); ST().del(P(k, id)).catch(k === 'todos' ? tErr : wErr); schedRender(); }
function saveMeta() { ST().set('trips/' + T.id, metaOf(T)).catch(wErr); listUp(T.id, { name: T.name }); schedRender(); }

// Lo que llega de la base de datos se comprueba antes de pintarlo: ids y fechas con el formato que genera la app
// (cualquiera con el enlace puede escribir en el viaje, así que no se confía en ellos dentro del HTML).
const okItem = x => x && typeof x.id === 'string' && /^[\w-]{1,80}$/.test(x.id);
const okDate = x => (x.date && !/^\d{4}-\d{2}-\d{2}$/.test(x.date) ? { ...x, date: '' } : x);
const clean = a => a.filter(okItem).map(okDate);
function openTrip(id, where) {
  unwatch?.(); unwatch = null;
  if (!stores[where]) { T = null; showMissing(where === 'cloud' ? 'nocloud' : 'missing'); return; }
  T = { id, where, name: (LIST.find(x => x.id === id)?.name) || 'Viaje', people: [], stops: [], todos: [], photos: [], got: {}, fresh: {}, ready: false };
  ui.sel = null; ui.day = null; ui.dayPicked = false; ui.pendDay = 0;
  listUp(id, { where, last: Date.now() });
  const t = T;
  unwatch = stores[where].watchTrip(id, {
    meta(m, fromCache) {
      if (T !== t) return;
      if (!m) { if (!fromCache) { t.got.meta = 'missing'; schedRender(); } return; }
      for (const k of META) if (m[k] != null) t[k] = m[k];
      t.people = Array.isArray(t.people) ? t.people : [];
      t.got.meta = 1; listUp(id, { name: t.name }); schedRender(); },
    stops(a, fc) { if (T === t) { t.stops = clean(a); t.got.stops = 1; t.fresh.stops = !fc; schedRender(); prefetchDocs(); } },
    todos(a) { if (T === t) { t.todos = clean(a); t.got.todos = 1; t.todoErr = ''; schedRender(); } },
    photos(a, fc) { if (T === t) { t.photos = clean(a); t.got.photos = 1; t.fresh.photos = !fc; schedRender(); } },
    status(s) { if (T === t) { t.sync = s; renderSync(); } },
    error(e, k) { if (T !== t) return; console.warn(e); if (k === 'todos') { t.todoErr = e?.code || 'error'; t.got.todos = 1; } else t.err = e?.code || 'error'; schedRender(); },
  });
  setHash();
}
async function createTrip(data, where) {
  const id = uid(22);
  where = where || (stores.cloud ? 'cloud' : 'local');
  const st = stores[where], meta = { ...{ name: 'Mi viaje', people: [], sample: false }, ...data.meta, created: Date.now() };
  const list = [['trips/' + id, metaOf(meta)], ...(data.stops || []).map(s => ['trips/' + id + '/stops/' + s.id, s]), ...(data.todos || []).map(x => ['trips/' + id + '/todos/' + x.id, x]), ...(data.photos || []).map(p => ['trips/' + id + '/photos/' + p.id, p]), ...(data.full || []).map(([pid, d]) => ['trips/' + id + '/full/' + pid, d])];
  await st.setMany(list);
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
function nextStop(t) { const td = today(), nm = nowMin(); const st = sortStops(t.stops).filter(s => !s.done && s.date);
  return st.find(s => s.date === td && (tmin(s.time) ?? 0) >= nm - 90) || st.find(s => s.date === td) || st.find(s => s.date > td) || null; }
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
function renderSync() {
  const el = $('#sync'); if (!T) { el.hidden = true; return; }
  el.hidden = false; const s = T.sync || {};
  let cls = '', txt = 'Sincronizado';
  if (T.where === 'local') { cls = 'p'; txt = T.sample ? 'Ejemplo, solo en este móvil' : 'Solo en este móvil'; }
  else if (!navigator.onLine) { cls = 'o'; txt = 'Sin conexión · se guardará al volver'; }
  else if (s.pending) { cls = 'p'; txt = 'Guardando…'; }
  el.className = 'sync ' + cls; el.lastElementChild.textContent = txt; }
addEventListener('online', renderSync); addEventListener('offline', renderSync);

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
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', setTiles);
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
    const m = L.marker([s.lat, s.lon], { icon: L.divIcon({ className: cls, html: '<b style="--c:' + col + '">' + label + '</b>' + tm, iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] }), title: (s.time ? s.time + ' · ' : '') + s.title, zIndexOffset: s.id === ui.sel ? 1000 : tier === 'f' ? 500 : tier === 'p' ? -500 : 0 });
    m.on('click', () => { if (ui.pick) return; if (!ui.day || ui.day !== (s.date || 'none')) { ui.day = s.date || 'none'; ui.sel = s.id; render(); drawMap(true); } else select(s.id, true); });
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
    const st = dayStops(t, ui.day), col = dayC(t, ui.day === 'none' ? '' : ui.day), loc = st.filter(s => s.lat != null);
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
    let j = 0; st.forEach((s, i) => { if (s.lat != null) mark(s, i + 1, col, false, tier(j++)); });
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
  c.hidden = false; c.innerHTML = '<div style="min-width:0"><b>' + esc((s.time ? s.time + ' · ' : '') + s.title) + '</b><span class="small">' + esc([s.city, s.date ? shortD(s.date) : '', ...(ui.leg?.[1] === s.id ? [(L => L ? (L.mode === 'transporte' && !L.ok ? '≈ ' : '') + durT(L.s / 60) + ' ' + MODES[L.mode][0] : '')(legOf(T.stops.find(x => x.id === ui.leg[0]), s, true))] : [])].filter(Boolean).join(' · ')) + '</span>' + lv + '</div>' + (s.docs?.length ? '<button class="btn sm" data-doc="' + esc(s.id) + '|0" aria-label="Ver billetes y reservas"><svg><use href="#i-doc"/></svg>' + (s.docs.length > 1 ? s.docs.length : '') + '</button>' : '') + '<a class="btn sm pri" target="_blank" rel="noopener" href="' + esc(gmaps(s)) + '"><svg><use href="#i-nav"/></svg>Cómo llegar</a>'; }
function select(id, fromMap) {
  ui.leg = null; ui.sel = ui.sel === id && !fromMap ? null : id;
  const s = T.stops.find(x => x.id === id);
  document.querySelectorAll('.stop').forEach(el => el.classList.toggle('sel', el.dataset.id === ui.sel));
  drawMap(false);
  if (s && ui.sel && s.lat != null && !fromMap) map?.flyTo([s.lat, s.lon], Math.max(map.getZoom(), 15), { duration: reduced() ? 0 : .6 });
  if (fromMap) scrollToStop(id); }
// Desplaza solo la lista (no la página: scrollIntoView movería también el mapa)
function scrollToStop(id) {
  const w = $('#listw'), el = w?.querySelector('.stop[data-id="' + id + '"]'); if (!el) return;
  const top = w.scrollTop + el.getBoundingClientRect().top - w.getBoundingClientRect().top - (w.clientHeight - el.offsetHeight) / 2;
  w.scrollTo({ top: Math.max(0, top), behavior: reduced() ? 'auto' : 'smooth' }); }
// Al marcar una parada como hecha, el mapa se acerca al tramo que va de ella a la siguiente parada pendiente
// (aunque esté en el día siguiente), la resalta en la lista y deja a mano su «Cómo llegar».
function showNextLeg(s) {
  const all = sortStops(T.stops), i = all.findIndex(x => x.id === s.id);
  const nx = all.slice(i + 1).find(x => !x.done);
  if (!nx) { ui.leg = null; toast('¡Última parada completada!'); return; }
  const from = s.lat != null ? s : all.slice(0, i).reverse().find(x => x.lat != null);
  if (ui.day && nx.date && ui.day !== nx.date) ui.day = nx.date;
  ui.sel = nx.id; ui.leg = from ? [from.id, nx.id] : null;
  render(); drawMap(false);
  // después del repintado pendiente, para que no lo interrumpa
  requestAnimationFrame(() => scrollToStop(nx.id));
  if (!map) return;
  if (nx.lat == null) { toast('Siguiente: «' + nx.title + '» (sin ubicación en el mapa)'); return; }
  const pts = legOf(from, nx)?.g || [from, nx].filter(x => x && x.lat != null).map(x => [x.lat, x.lon]), dur = reduced() ? 0 : .8;
  const pad = { paddingTopLeft: [44, 44], paddingBottomRight: [44, $('#mCard').hidden ? 44 : 96], maxZoom: 16 };
  if (pts.length === 1 || (pts.length === 2 && pts[0][0] === pts[1][0] && pts[0][1] === pts[1][1])) map.flyTo(pts[0], Math.max(map.getZoom(), 15), { duration: dur });
  else if (dur) map.flyToBounds(pts, { ...pad, duration: dur }); else map.fitBounds(pts, pad); }
function startPick(f) { ui.pick = f; $('#pick').hidden = false; $('#pickT').textContent = 'Toca el mapa para situar «' + (f.title || 'la parada') + '»'; $('#mCard').hidden = true; go('itinerario'); if (!ui.big && innerWidth < 900) toggleBig(true); }
function finishPick(ll) { const f = ui.pick; ui.pick = null; $('#pick').hidden = true; if (ll) { f.lat = Math.round(ll.lat * 1e5) / 1e5; f.lon = Math.round(ll.lng * 1e5) / 1e5; } if (ui.big && innerWidth < 900) toggleBig(false); stopForm(f.id, f); }
function toggleBig(v) { ui.big = v ?? !ui.big; $('#v-iti').style.setProperty('--mh', ui.big ? '68svh' : '34svh'); }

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
const carOn = a => { let n = 0; for (const s of sortStops(T.stops)) { if (s.type === 'coche') n++; if (s.id === a.id) break; } return n % 2 === 1; };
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
function routeReq(k, mode, a, b) { if (!rtQ.some(x => x.k === k)) { rtQ.push({ k, mode, a: [a.lat, a.lon], b: [b.lat, b.lon] }); rtRun(); } }
async function rtRun() {
  if (rtBusy) return; rtBusy = true;
  while (rtQ.length) { const q = rtQ.shift(); if (RT[q.k] && !RT[q.k].none) continue;
    if (!navigator.onLine) { rtOff = true; rtQ.length = 0; break; }
    // Si Transitous falla, ese trayecto se queda con la estimación (no se corta la cola de las rutas)
    try { if (q.tp) { try { await tpFetch(q); } catch (e) { console.warn('horarios', e); rtBad.add(q.k); schedRender(); } await new Promise(ok => setTimeout(ok, 700)); continue; }
      const r = await fetch('https://routing.openstreetmap.de/routed-' + (q.mode === 'pie' ? 'foot' : 'car') + '/route/v1/driving/' + q.a[1] + ',' + q.a[0] + ';' + q.b[1] + ',' + q.b[0] + '?overview=simplified&geometries=geojson');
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
  let d = b.date || a.date || '', t = 600, arr = false; const tb = tmin(b.time), ta = tmin(a.time);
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
      const r = await fetch('https://api.transitous.org/api/v6/plan?fromPlace=' + q.a.join(',') + '&toPlace=' + q.b.join(',') + '&time=' + new Date(ms0 - off * 6e4).toISOString().slice(0, 19) + 'Z&arriveBy=' + q.arr + '&language=es', { referrerPolicy: 'strict-origin' });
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
function legWarn(L) {
  const { a, b } = L; if (b.done || a.date !== b.date || ['vuelo', 'tren', 'bus'].includes(a.type)) return null;
  const ta = tmin(a.time), tb = tmin(b.time); if (ta == null || tb == null || tb <= ta) return null;
  const buf = bufOf(b), need = L.tp?.arrB && L.tp.go != null ? tb - L.tp.go : Math.round(L.s / 60) + buf, gap = tb - ta, left = gap - need;
  const bt = buf === 120 ? ' (contando 2 h de margen en el aeropuerto)' : buf ? ' (contando 10 min de margen)' : '';
  if (left < 0) return { c: 'bad', t: 'No da tiempo: el trayecto lleva ' + durT(need) + bt + ' y entre las dos horas hay ' + durT(gap) + '.' };
  if (left < 20) return { c: 'warn', t: 'Vais justos: ' + (left > 0 ? 'solo ' + durT(left) : 'ni un minuto') + ' en «' + a.title + '» antes de salir' + bt + '.' };
  return null; }
function legRow(L) {
  const w = legWarn(L), M = MODES[L.mode], id = esc(L.b.id), open = ui.legOpen === L.b.id, tr = L.mode === 'transporte' && !L.ok;
  let h = '<div class="leg' + (w ? ' ' + w.c : '') + '"><button class="lgb" data-legm="' + id + '" aria-expanded="' + open + '" aria-label="Trayecto hasta ' + esc(L.b.title) + ': ' + esc((tr ? 'unos ' : '') + durT(L.s / 60) + ' ' + M[0]) + '. Toca para elegir cómo ir">' +
    '<span></span><span class="li"><svg><use href="#i-' + M[1] + '"/></svg></span><span class="lx"><b>' + (tr ? '≈ ' : '') + esc(durT(L.s / 60)) + '</b> ' + M[0] + ' · ' + esc(L.tp ? tpSum(L) : distT(L.m)) + (L.ok ? '' : ' <em>aprox.</em>') +
    (w ? '<span class="lw">' + esc(w.t) + '</span>' : '') + '</span><span class="lsw">' + (open ? 'Cerrar' : 'Cambiar') + '</span></button>';
  if (open) h += '<div class="lgo">' + Object.keys(MODES).map(m => { const X = legOf(L.a, L.b, false, m);
      return '<button data-legset="' + id + '" data-mode="' + m + '" aria-pressed="' + (m === L.mode) + '"><svg><use href="#i-' + MODES[m][1] + '"/></svg><b>' + (X ? (m === 'transporte' && !X.ok ? '≈ ' : '') + esc(durT(X.s / 60)) : '—') + '</b><small>' + MODES[m][2] + (X && !X.ok ? ' · aprox.' : '') + '</small></button>'; }).join('') +
    '<a target="_blank" rel="noopener" href="' + esc(gdir(L.a, L.b, L.mode)) + '"><svg><use href="#i-nav"/></svg>' + (L.mode === 'transporte' ? 'Horarios y líneas en Google Maps' : 'Ver la ruta en Google Maps') + '</a>' + (L.mode === 'transporte' ? tpSteps(L) : '') + '</div>';
  return h + '</div>'; }
// Hora de salir hacia la siguiente parada de hoy: su hora menos el trayecto desde la parada anterior (y el margen
// para coger un vuelo, tren o bus). Solo con la app abierta: sin servidor no se pueden mandar avisos al móvil.
function leaveInfo(t) {
  const nx = nextStop(t), td = today(); if (!nx || nx.date !== td || nx.lat == null || tmin(nx.time) == null) return null;
  const st = dayStops(t, td), from = st.slice(0, st.findIndex(s => s.id === nx.id)).reverse().find(s => s.lat != null); if (!from) return null;
  const L = legOf(from, nx); if (!L) return null;
  const buf = bufOf(nx), go = L.tp?.arrB && L.tp.go != null ? L.tp.go : tmin(nx.time) - Math.round(L.s / 60) - buf, left = go - nowMin();
  return { nx, from, L, buf, go, left, c: left < 0 ? 'bad' : left <= 15 ? 'warn' : '' }; }
const hhmm = m => { m = ((m % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
function lvText(li, short) {
  const { L, buf, go, left, c } = li, how = (L.mode === 'transporte' && !L.ok ? '≈ ' : '') + durT(L.s / 60) + ' ' + MODES[L.mode][0] + (buf ? ' + ' + (buf === 120 ? '2 h' : '10 min') + ' de margen' : '');
  if (c === 'bad') return 'Teníais que salir a las ' + hhmm(go) + ': llegaréis ' + (-left < 60 ? 'unos ' : '') + durT(-left) + ' tarde' + (short ? '' : ' (' + how + ')');
  if (c === 'warn') return (left === 0 ? 'Salid ya' : 'Salid en ' + left + ' min, a las ' + hhmm(go)) + (short ? '' : ' · ' + how);
  return 'Salid a las ' + hhmm(go) + (short ? '' : ' · ' + how); }

/* ---------- itinerary ---------- */
const ico = t => '<svg><use href="#i-' + (TYPES[t] ? t : 'otro') + '"/></svg>';
function renderChips() {
  const t = T, ds = tripDays(t), td = today(), hasNone = t.stops.some(s => !s.date);
  $('#chips').innerHTML = '<button class="chip" data-day="" aria-pressed="' + !ui.day + '">Resumen<small>' + ds.length + ' días</small></button>' +
    ds.map(d => '<button class="chip' + (d === td ? ' today' : '') + '" data-day="' + d + '" aria-pressed="' + (ui.day === d) + '" style="--c:' + dayC(t, d) + '">' + (d === td ? 'Hoy' : esc(chipD(d))) + '<small>Día ' + dayN(t, d) + '</small><span class="sw"></span></button>').join('') +
    (hasNone ? '<button class="chip" data-day="none" aria-pressed="' + (ui.day === 'none') + '">Sin fecha<small>' + dayStops(t, 'none').length + '</small></button>' : '') +
    '<button class="chip" id="addStop" aria-label="Añadir parada"><svg width="18" height="18" style="vertical-align:-3px"><use href="#i-plus"/></svg> Parada</button>';
  document.querySelector('.chip[aria-pressed=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }
function notes() {
  const t = T, td = today(); let h = '';
  if (t.sample) h += '<div class="note"><span><b>Viaje de ejemplo.</b> Crea o importa el tuyo en la pestaña Viaje.</span><button class="btn sm pri" data-go="viaje">Empezar</button></div>';
  const na = t.stops.filter(s => s.lat == null).length;
  if (na) h += '<div class="note"><span><b>' + na + (na === 1 ? ' parada sin ubicación.' : ' paradas sin ubicación.') + '</b> La app puede buscarlas por su nombre.</span><button class="btn sm" id="geoGo">Ubicar en el mapa</button></div>';
  const nx = nextStop(t), r = range(t), li = leaveInfo(t);
  // Hoy, con hora de salir, el aviso sale también en el propio día: es lo primero que se ve al abrir la app
  if (nx && r && td >= r[0] && (!ui.day || ui.day !== nx.date || li && li.nx === nx)) h += '<div class="note" style="background:var(--tomb)"><span><b style="color:var(--tom)">Siguiente:</b> <b>' + esc((nx.date !== td ? shortD(nx.date) + ' ' : '') + (nx.time || '')) + ' ' + esc(nx.title) + '</b>' + (li && li.nx === nx ? ' <span class="lv ' + li.c + '">' + esc(lvText(li, true)) + '</span>' : '') + '</span><a class="btn sm tom" target="_blank" rel="noopener" href="' + esc(gmaps(nx)) + '">Cómo llegar</a></div>';
  const pend = (t.todos || []).filter(x => !x.done && x.ph !== 'durante').length;
  if (pend && (!r || td < r[0])) h += '<div class="note"><span><b>Antes de salir:</b> ' + pend + (pend === 1 ? ' cosa pendiente' : ' cosas pendientes') + ' en la lista.</span><button class="btn sm" data-go="lista">Ver la lista</button></div>';
  return h; }
function renderOverview() {
  const t = T, td = today(); let h = notes();
  const ds = tripDays(t);
  if (!t.stops.length) { $('#iti').innerHTML = h + '<div class="empty"><h2>Aún no hay itinerario</h2><p>Importa un Excel o añade la primera parada.</p><div class="row" style="justify-content:center"><button class="btn pri" data-go="viaje">Importar archivo</button><button class="btn" id="addStop2">Añadir parada</button></div></div>'; return; }
  h += '<p class="small" style="margin:8px 0 0">Toca un día para ver su itinerario y su ruta.</p>';
  for (const d of [...ds, ...(t.stops.some(s => !s.date) ? ['none'] : [])]) {
    const st = dayStops(t, d), ph = dayPhotos(t, d), cs = cities(st);
    const first = st.find(s => s.time)?.time, last = [...st].reverse().find(s => s.time)?.time;
    h += '<div class="dcard" data-day="' + d + '" tabindex="0" role="button" style="--c:' + dayC(t, d === 'none' ? '' : d) + '"><i></i><div><h2>' + (d === 'none' ? 'Sin fecha' : 'Día ' + dayN(t, d) + ' <span>' + esc(longD(d)) + '</span>') + (d === td ? '<span class="tag t">Hoy</span>' : '') + '</h2>' +
      (st.length ? '<div class="rt">' + esc(cs.join(' → ') || '') + '</div><div class="small">' + st.length + (st.length === 1 ? ' parada' : ' paradas') + (first ? ' · ' + first + (last && last !== first ? '–' + last : '') : '') + (st.every(s => s.done) ? ' · hecho' : '') + '</div>' +
        '<ul>' + st.slice(0, 4).map(s => '<li><b>' + esc(s.time || '·') + '</b> ' + esc(s.title) + '</li>').join('') + (st.length > 4 ? '<li>y ' + (st.length - 4) + ' más</li>' : '') + '</ul>' : '<div class="small">Día libre</div>') +
      (ph.length ? '<div class="thumbs">' + ph.slice(0, 4).map(p => '<img alt="" loading="lazy" src="' + esc(imgSrc(p.thumb)) + '">').join('') + (ph.length > 4 ? '<span>+' + (ph.length - 4) + '</span>' : '<span>' + ph.length + (ph.length === 1 ? ' foto' : ' fotos') + '</span>') + '</div>' : '') +
      '</div></div>'; }
  $('#iti').innerHTML = h; }
function renderDay() {
  const t = T, d = ui.day, td = today(), ds = tripDays(t), i = ds.indexOf(d), st = dayStops(t, d), nx = nextStop(t), col = dayC(t, d === 'none' ? '' : d);
  const ph = dayPhotos(t, d), loc = st.filter(s => s.lat != null), legs = {}, li = d === td ? leaveInfo(t) : null; let walk = 0;
  for (let k = 1; k < loc.length; k++) { const L = legOf(loc[k - 1], loc[k]); if (L) { legs[loc[k].id] = L; if (L.mode === 'pie') walk += L.m; } }
  let h = notes();
  h += '<div class="dhead"><button class="ib" data-dnav="-1" aria-label="Día anterior"' + (i <= 0 ? ' disabled' : '') + '><svg><use href="#i-l"/></svg></button><h2>' + (d === 'none' ? 'Sin fecha' : 'Día ' + dayN(t, d) + ' de ' + ds.length + '<small>' + esc(longD(d)) + (d === td ? ' · hoy' : '') + '</small>') + '</h2><button class="ib" data-dnav="1" aria-label="Día siguiente"' + (i < 0 || i >= ds.length - 1 ? ' disabled' : '') + '><svg><use href="#i-r"/></svg></button></div>' +
    '<p class="dsum" style="--c:' + col + '">' + esc([cities(st).join(' → '), st.length ? st.length + (st.length === 1 ? ' parada' : ' paradas') : 'Día libre', walk >= 100 ? distT(walk) + ' a pie' : ''].filter(Boolean).join(' · ')) + '</p>';
  st.forEach((s, j) => { const isN = nx && s.id === nx.id;
    if (legs[s.id]) h += legRow(legs[s.id]);
    h += '<div class="stop' + (s.done ? ' dn' : '') + (isN ? ' nx' : '') + (s.id === ui.sel ? ' sel' : '') + '" data-id="' + s.id + '" tabindex="0">' +
      '<div class="tm">' + esc(s.time || '—') + '</div><div class="rail"><div class="dot' + (s.lat == null ? ' na' : '') + '" style="--c:' + col + '" title="' + esc(TYPES[s.type] || '') + '">' + (s.lat == null ? '?' : j + 1) + '</div></div>' +
      '<div>' + (isN ? '<span class="nxl">Siguiente</span>' : '') + '<h3>' + ico(s.type) + esc(s.title) + '</h3>' + (li && li.nx.id === s.id ? '<span class="lv ' + li.c + '"><svg><use href="#i-' + MODES[li.L.mode][1] + '"/></svg>' + esc(lvText(li)) + '</span>' : '') +
      '<p>' + esc([s.city, s.address].filter(Boolean).join(' · ')) + (s.ref ? ' <span class="tag">' + esc(s.ref) + '</span>' : '') + '</p>' + (s.notes ? '<p class="nt">' + esc(s.notes) + '</p>' : '') + (s.docs?.length ? '<div class="dchips">' + docBtns(s) + '</div>' : '') + '</div>' +
      '<div class="acts"><button class="ib' + (s.done ? ' on' : '') + '" data-done="' + s.id + '" aria-label="' + (s.done ? 'Marcar como pendiente' : 'Marcar como hecho') + '" aria-pressed="' + !!s.done + '"><svg><use href="#i-check"/></svg></button><button class="ib" data-edit="' + s.id + '" aria-label="Editar parada"><svg><use href="#i-edit"/></svg></button></div></div>'; });
  h += '<div class="row"><button class="btn" id="addStop2"><svg><use href="#i-plus"/></svg>Añadir parada a este día</button></div>';
  h += '<div class="sec"><h2>Fotos del día<label class="btn sm up"><svg><use href="#i-up"/></svg>Añadir fotos a este día<input class="vh" type="file" accept="image/*" multiple data-upday="' + (d === 'none' ? '' : d) + '"></label></h2><p class="small" id="upSt" style="margin:-4px 0 8px"></p>' +
    (ph.length ? '<div class="alb">' + ph.map((p, j) => '<button data-ph="' + j + '" data-phday="' + d + '" aria-label="Ver foto ' + (j + 1) + '"><img loading="lazy" alt="' + esc(p.caption || 'Foto ' + (j + 1)) + '" src="' + esc(imgSrc(p.thumb)) + '"></button>').join('') + '</div>' : '<p class="small">Aún no hay fotos de este día. Las que subáis en el Álbum se colocan aquí solas si se hicieron este día.</p>') + '</div>';
  $('#iti').innerHTML = h; }
function renderIti() { renderChips(); if (ui.day) renderDay(); else renderOverview(); }

/* ---------- lista ---------- */
// Cosas por hacer y por llevar, compartidas: cada una en «todos/{id}» con { text, ph: 'antes' | 'durante', who, done, by, at, dby, dat }.
const TPH = { antes: 'Antes de salir', durante: 'Durante el viaje' };
const SUGS = { antes: ['Pasaportes o DNI', 'Seguro de viaje', 'Tarjeta sanitaria europea', 'Descargar billetes y reservas', 'Cargadores y adaptador de enchufe', 'Descargar mapas sin conexión', 'Medicinas'], durante: ['Tarjeta de transporte', 'Reservar mesa para cenar', 'Recuerdos para casa'] };
const phOf = x => x.ph === 'durante' ? 'durante' : 'antes';
const tdRow = x => '<div class="td' + (x.done ? ' dn' : '') + '"><button class="tdc" data-tdone="' + esc(x.id) + '" aria-pressed="' + !!x.done + '" aria-label="' + (x.done ? 'Marcar como pendiente: ' : 'Marcar como hecho: ') + esc(x.text) + '"><svg><use href="#i-check"/></svg></button>' +
  '<div class="tdt"><span>' + esc(x.text) + '</span>' + (x.who || x.done && x.dby ? '<small>' + esc([x.who ? 'Para ' + x.who : '', x.done && x.dby ? 'hecho por ' + x.dby : ''].filter(Boolean).join(' · ')) + '</small>' : '') + '</div>' +
  '<button class="ib" data-tdedit="' + esc(x.id) + '" aria-label="Editar «' + esc(x.text) + '»"><svg><use href="#i-edit"/></svg></button></div>';
function renderLista() {
  const t = T, v = $('#v-lista'), all = t.todos, dn = all.filter(x => x.done).length, r = range(t), started = !!(r && today() >= r[0]);
  const ph0 = ui.tdPh || (started ? 'durante' : 'antes');
  let h = '<div class="wrap"><div class="albh"><h2>Lista</h2><span class="small">' + (all.length ? dn + ' de ' + all.length + ' hechas' : 'Lo que hay que hacer o llevar') + '</span></div>';
  // Sin las reglas nuevas de Firebase no se puede leer ni guardar la lista: se explica y no se deja escribir
  const off = t.todoErr === 'permission-denied', dis = off ? ' disabled' : '';
  if (off) h += '<div class="note" style="background:var(--tomb)"><span><b style="color:var(--tom)">La lista aún no funciona en la nube.</b> Quien instaló la app tiene que publicar las reglas nuevas en Firebase (vienen con esta versión).</span></div>';
  h += '<form class="tdadd" id="tdF"><input class="inp" id="tdI" maxlength="120" placeholder="Añadir: pasaportes, reservar cena…" autocomplete="off" aria-label="Qué hay que hacer o llevar"' + dis + '>' +
    '<select class="inp" id="tdP" aria-label="Cuándo">' + Object.entries(TPH).map(([k, l]) => '<option value="' + k + '"' + (k === ph0 ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' +
    '<button class="btn pri" type="submit"' + dis + '><svg><use href="#i-plus"/></svg>Añadir</button></form>';
  for (const [k, l] of Object.entries(TPH)) {
    const xs = all.filter(x => phOf(x) === k), pend = xs.filter(x => !x.done).sort((a, b) => (a.at || 0) - (b.at || 0));
    h += '<div class="sec"><h2>' + l + '<span class="small">' + (pend.length ? pend.length + (pend.length === 1 ? ' pendiente' : ' pendientes') : xs.length ? 'todo hecho' : '') + '</span></h2>' +
      (pend.length ? '<div class="tds">' + pend.map(tdRow).join('') + '</div>' : '<p class="small" style="margin:0">' + (xs.length ? 'Todo hecho: lo tienes abajo, en «Completado».' : 'Nada todavía.') + '</p>');
    const sg = off || k === 'antes' && started ? [] : SUGS[k].filter(s => { const w = norm(s.split(' ')[0]); return !all.some(x => norm(x.text) === norm(s) || w.length >= 6 && norm(x.text).startsWith(w)); });
    if (sg.length) h += '<div class="sugs"><span class="small">Ideas:</span>' + sg.slice(0, 5).map(s => '<button class="chip2" data-tdsug="' + esc(k + '|' + s) + '">+ ' + esc(s) + '</button>').join('') + '</div>';
    h += '</div>'; }
  // Completado: lo hecho sale de su lista y se guarda aquí, también separado en antes de salir y durante el viaje
  if (dn) { h += '<details class="sec tddone" id="tdDone"' + (ui.tdDoneOpen ? ' open' : '') + '><summary><svg class="ok"><use href="#i-check"/></svg><b>Completado</b><span class="small">' + dn + (dn === 1 ? ' cosa' : ' cosas') + '</span></summary>';
    for (const [k, l] of Object.entries(TPH)) { const xs = all.filter(x => x.done && phOf(x) === k).sort((a, b) => (b.dat || 0) - (a.dat || 0));
      if (xs.length) h += '<h3 class="tdh">' + l + '<span class="small">' + xs.length + '</span></h3><div class="tds">' + xs.map(tdRow).join('') + '</div>'; }
    h += '</details>'; }
  v.innerHTML = h + '</div>';
  $('#tdDone')?.addEventListener('toggle', e => { ui.tdDoneOpen = e.target.open; });
  if (ui.tdFocus) { ui.tdFocus = false; $('#tdI')?.focus(); } }
function addTodo(text, ph) { put('todos', { id: 't' + uid(), text: text.slice(0, 120), ph: ph === 'durante' ? 'durante' : 'antes', who: '', done: false, by: ME || '', at: Date.now() }); }
function todoForm(id) {
  const t = T, x = t.todos.find(y => y.id === id); if (!x) return; const pp = people(t), opts = [...pp, ...(x.who && !pp.includes(x.who) ? [x.who] : [])];
  dF.innerHTML = '<h2>Editar</h2><label class="f">Qué<input id="tdT" required maxlength="120" value="' + esc(x.text) + '"></label>' +
    '<div class="fr"><label class="f">Cuándo<select id="tdW">' + Object.entries(TPH).map(([k, l]) => '<option value="' + k + '"' + (phOf(x) === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
    '<label class="f">Para<select id="tdU"><option value="">Cualquiera</option>' + opts.map(p => '<option value="' + esc(p) + '"' + (x.who === p ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select></label></div>' +
    (pp.length < 2 ? '<p class="small">Para repartir las tareas, escribe los nombres de los viajeros en Viaje → Ajustes.</p>' : '') +
    '<div class="row" style="margin-top:16px"><button class="btn pri" type="submit">Guardar</button><button class="btn" type="button" id="tdX">Cancelar</button><button class="btn" type="button" id="tdDel" style="margin-left:auto;color:var(--tom)">Eliminar</button></div>';
  dF.onsubmit = e => { e.preventDefault(); const v = $('#tdT').value.trim(); if (!v) return; dlg.close(); put('todos', { ...x, text: v.slice(0, 120), ph: $('#tdW').value, who: $('#tdU').value }); };
  $('#tdX').onclick = () => dlg.close();
  $('#tdDel').onclick = () => { dlg.close(); drop('todos', x.id); toast('Quitado de la lista', () => put('todos', x)); };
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
  for (const p of t.photos) n += 3500 + (p.thumb?.length || 0) + (p.arch ? 0 : (num(p.fz) || FULL_EST) + 3500);
  for (const s of t.stops) for (const d of s.docs || []) n += Math.ceil((num(d.size) || 0) * 4 / 3) + 3500 * (d.n || 1);
  return Math.round(n); }
const cloudUse = () => { const cl = LIST.filter(x => x.where === 'cloud'), kn = cl.filter(x => x.bytes != null); return { n: kn.length, unk: cl.length - kn.length, b: kn.reduce((a, x) => a + x.bytes, 0) }; };
// Se recalcula con los datos ya recibidos del servidor (no con una copia parcial guardada en el móvil)
let spT = 0;
function spaceCheck() { clearTimeout(spT); spT = setTimeout(() => {
  const t = T; if (!t || t.where !== 'cloud' || t.got.meta !== 1 || !t.fresh.stops || !t.fresh.photos) return;
  const n = tripBytes(t); listUp(t.id, { bytes: n });
  if (Math.abs(n - (num(t.bytes) || 0)) > Math.max(5e5, n * .02)) { t.bytes = n; ST().set('trips/' + t.id, metaOf(t)).catch(() => {}); }
  if (ui.view === 'viaje') renderSpace(); }, 2500); }
function spaceNote() {
  const pc = pcOf(cloudUse().b); if (pc < 80) return '';
  return '<div class="note" style="background:var(--tomb)"><span><b style="color:var(--tom)">La nube está al ' + pc + ' %.</b> ' + (pc >= 95 ? 'Si se llena, dejarán de guardarse los cambios.' : 'Queda poco espacio.') + ' Archiva las fotos de viajes terminados.</span><button class="btn sm" data-go="viaje">Ver espacio</button></div>'; }
function renderSpace() {
  const el = $('#spaceCard'); if (!el || !T) return;
  if (!stores.cloud) { el.hidden = true; return; } el.hidden = false;
  for (const x of LIST) if (x.where === 'cloud' && x.bytes == null && x.id !== T.id && !spAsked.has(x.id)) { spAsked.add(x.id);
    stores.cloud.getMeta(x.id).then(m => { if (m && num(m.bytes) != null) { listUp(x.id, { bytes: num(m.bytes) }); if (ui.view === 'viaje') { renderSpace(); renderTrips(); } } }).catch(() => {}); }
  const t = T, u = cloudUse(), pc = pcOf(u.b), mine = LIST.find(x => x.id === t.id)?.bytes, ph = t.photos.filter(p => !p.arch), na = t.photos.length - ph.length;
  let h = '<h2>Espacio en la nube</h2><div class="spbar' + (pc >= 95 ? ' bad' : pc >= 80 ? ' warn' : '') + '" role="img" aria-label="' + pc + ' % usado"><i style="width:' + Math.max(1, Math.min(100, u.b / QUOTA * 100)).toFixed(1) + '%"></i></div>' +
    '<p style="margin:0"><b>' + mb(u.b) + ' de 1 GB</b> · ' + pc + ' % (aprox.)</p>' +
    '<p class="small" style="margin:4px 0 0">Es el límite gratuito de Firebase para todos los viajes juntos' + (u.n ? ' (aquí se ' + (u.n === 1 ? 'cuenta el viaje compartido' : 'suman los ' + u.n + ' viajes compartidos') + ' de este móvil)' : '') + '. Si se llena, dejan de guardarse los cambios. Lo que más ocupa son las fotos.' + (u.unk ? ' ' + u.unk + (u.unk === 1 ? ' viaje aún no está calculado: ábrelo una vez.' : ' viajes aún no están calculados: ábrelos una vez.') : '') + '</p>';
  if (t.where !== 'cloud') h += '<p class="small">«' + esc(t.name) + '» está solo en este móvil: no ocupa espacio en la nube.</p>';
  else h += '<p style="margin:12px 0 0">«' + esc(t.name) + '»: <b>' + (mine != null ? mb(mine) : 'calculando…') + '</b> · ' + t.photos.length + (t.photos.length === 1 ? ' foto' : ' fotos') + (na ? ' (' + na + ' archivadas)' : '') + '</p>' +
    (ph.length ? '<div class="row"><button class="btn" id="arch">Archivar fotos…</button><span class="small">libera unos ' + mb(ph.reduce((a, p) => a + (num(p.fz) || FULL_EST), 0)) + '</span></div>' : '');
  el.innerHTML = h; }
// Archivar: se borran de la nube los originales de las fotos y en el álbum se quedan las miniaturas.
function archiveForm() {
  const t = T, ph = t.photos.filter(p => !p.arch), r = range(t), b = ph.reduce((a, p) => a + (num(p.fz) || FULL_EST), 0); if (!ph.length) return;
  dF.innerHTML = '<h2>Archivar las fotos</h2><p style="margin-top:0">Las ' + ph.length + ' fotos de «' + esc(t.name) + '» seguirán en el álbum, en tamaño pequeño (bien para verlas en el móvil), pero <b>los originales se borran de la nube</b>. Así se liberan unos ' + mb(b) + '.</p>' +
    (r && today() <= r[1] ? '<div class="note"><span><b>El viaje aún no ha terminado.</b> Lo normal es archivar al volver, cuando ya estén todas las fotos.</span></div>' : '') +
    '<ol class="steps"><li><b>Descarga los originales</b> y guarda el zip en un sitio seguro (el ordenador, Google Drive…).<div class="row" style="margin-top:6px"><button type="button" class="btn" data-dl="zip"><svg><use href="#i-down"/></svg>Descargar fotos (.zip)</button></div><p class="small" id="arNote" style="margin:4px 0 0"></p></li>' +
    '<li><label class="tog"><input type="checkbox" id="arOk"> Ya tengo el zip guardado</label></li><li>Quita los originales de la nube. <b>No se puede deshacer.</b></li></ol>' +
    '<div class="row" style="margin-top:16px"><button class="btn pri" type="submit" id="arGo" disabled>Quitar los originales</button><button class="btn" type="button" id="arX">Cancelar</button></div>';
  $('#arOk').onchange = e => { $('#arGo').disabled = !e.target.checked; };
  $('#arX').onclick = () => dlg.close();
  dF.onsubmit = e => { e.preventDefault(); if (!$('#arOk').checked) return; dlg.close();
    for (const p of ph) { ST().del(P('full', p.id)).catch(() => {}); fullCache.delete(p.id); put('photos', { ...p, arch: 1 }); }
    toast(ph.length + (ph.length === 1 ? ' foto archivada' : ' fotos archivadas') + ': liberados unos ' + mb(b)); spaceCheck(); };
  dlg.showModal(); }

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
  let h = '<div class="wrap"><div class="albh"><h2>Álbum</h2><span class="small">' + n + (n === 1 ? ' foto' : ' fotos') + (who.size ? ' de ' + who.size + (who.size === 1 ? ' persona' : ' personas') : '') + '</span></div>' +
    '<div class="row" style="margin-top:4px"><label class="small" for="upDay">Colocar en</label><select class="inp" id="upDay">' + dayOptions(t, ui.upDay, true) + '</select>' +
    '<label class="btn pri up"><svg><use href="#i-up"/></svg>Subir fotos<input class="vh" type="file" accept="image/*" multiple data-upday="sel"></label>' + (n ? '<button class="btn" data-dl="zip"><svg><use href="#i-down"/></svg>Descargar todas</button>' : '') + '</div><p class="small" id="upSt"></p>';
  if (t.where === 'cloud') h += spaceNote();
  if (t.where === 'local' && !t.sample) h += '<div class="note"><span>Este viaje está solo en este móvil. <b>Compártelo</b> para que los demás vean y suban fotos.</span><button class="btn sm" data-go="viaje">Compartir</button></div>';
  if (!n) h += '<div class="empty"><h2>Aún no hay fotos</h2><p>Sube las primeras: cada foto se coloca en el día del viaje en que se hizo.</p></div>';
  h += '<div class="albd">' + gs.map(([d, ps]) => '<h3 style="--c:' + (inTrip(t, d) ? dayC(t, d) : 'var(--mut)') + '">' + (!d ? 'Sin día' : inTrip(t, d) ? 'Día ' + dayN(t, d) : esc(shortD(d))) + '<span>' + (d ? esc(longD(d)) + ' · ' : '') + ps.length + '</span></h3><div class="alb">' +
    ps.map((p, j) => '<button data-ph="' + j + '" data-phday="' + (d || 'none') + '" aria-label="Ver foto"><img loading="lazy" decoding="async" alt="' + esc(p.caption || 'Foto') + '" src="' + esc(imgSrc(p.thumb)) + '"></button>').join('') + '</div>').join('') + '</div>';
  if (gs.some(([d]) => !d)) h += '<p class="small">Las fotos «Sin día» no tenían fecha (pasa con las que llegan por WhatsApp). Ábrelas para elegir su día.</p>';
  v.innerHTML = h + '</div>'; }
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
async function shrink(f, max, q) {
  let im; try { im = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { im = await new Promise((ok, ko) => { const x = new Image(); x.onload = () => ok(x); x.onerror = ko; x.src = URL.createObjectURL(f); }); }
  const W = im.width, H = im.height, k = Math.min(1, max / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); if (!blob) throw new Error('img'); return { blob, w, h }; }
const toData = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); });
async function uploadPhotos(files, forced) {
  const t = T; if (!t) return;
  if (!ME) await askName();
  if (t.where === 'cloud' && pcOf(cloudUse().b) >= 95) toast('Casi no queda espacio en la nube: archiva las fotos de algún viaje terminado (Viaje → Espacio en la nube)');
  files = [...files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name));
  let ok = 0, i = 0, noDay = 0, outside = 0; const st = () => $('#upSt');
  for (const f of files) { i++; if (st()) st().innerHTML = '<span class="spin"></span> Subiendo ' + i + ' de ' + files.length + '…';
    try {
      const ex = await exifDate(f);
      let d = forced || '';
      if (!d) { d = ex.date || ''; if (!d) { const lm = ymd(new Date(f.lastModified || Date.now())); if (inTrip(t, lm)) d = lm; } }
      if (!d) noDay++; else if (!inTrip(t, d)) outside++;
      const th = await shrink(f, 360, .72), thumb = await toData(th.blob);
      let dim = 1600, q = .82, full = '', r;
      for (let k = 0; k < 6; k++) { r = await shrink(f, dim, q); full = await toData(r.blob); if (full.length < 900000) break; dim = Math.round(dim * .82); q = Math.max(.55, q - .06); }
      if (full.length >= 900000) throw new Error('big');
      const p = { id: 'p' + uid(), by: ME || '', date: d, time: ex.time || '', at: Date.now(), caption: '', w: r.w, h: r.h, fz: full.length, thumb };
      fullCache.set(p.id, full);
      t.where && stores[t.where].set('trips/' + t.id + '/full/' + p.id, { data: full }).catch(wErr);
      if (T === t) put('photos', p); ok++;
    } catch (e) { console.warn(e); toast('No se pudo subir «' + f.name + '»'); } }
  const msg = (ok ? (ok === 1 ? '1 foto subida' : ok + ' fotos subidas') : '') + (noDay ? ' · ' + noDay + ' sin fecha: ábrelas para elegir el día' : '') + (outside ? ' · ' + outside + ' de fuera de las fechas del viaje' : '');
  setTimeout(() => { if (st()) st().textContent = msg; if (msg) toast(msg.replace(/^ · /, '')); }, 60); }
const fullCache = new Map();
async function fullOf(p) {
  if (fullCache.has(p.id)) return fullCache.get(p.id);
  if (p.arch) return imgSrc(p.thumb); // archivada: el original ya no está en la nube
  const d = await ST().getFull(T.id, p.id).catch(() => null); const s = imgSrc(d?.data) || imgSrc(p.thumb);
  if (d?.data) fullCache.set(p.id, s); return s; }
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
    (p.arch ? '<p class="small" style="margin:0">Foto archivada: aquí se ve en tamaño pequeño; el original está en el zip que se descargó al archivar.</p>' : '') +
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
async function openDoc(list, i) {
  const d = list[i], t = T, dl = $('#docv'); if (!d) return;
  dv.list = list; dv.i = i; if (!dl.open) dl.showModal();
  $('#dvN').textContent = d.name + (list.length > 1 ? ' · ' + (i + 1) + ' de ' + list.length : '');
  $('#dvP').hidden = $('#dvNx').hidden = list.length < 2;
  const B = $('#dvB'); B.innerHTML = '<p class="dvm"><span class="spin"></span> Abriendo…</p>'; $('#dvA').innerHTML = '';
  if (dv.url) { URL.revokeObjectURL(dv.url); dv.url = ''; }
  let b; try { b = await docBlob(t, d); } catch (e) { console.warn(e); if (dv.list[dv.i] === d) B.innerHTML = '<p class="dvm">' + (navigator.onLine ? 'No se pudo abrir el documento. Si se acaba de subir desde otro móvil, espera a que termine de sincronizar.' : 'Este documento aún no se ha guardado en este móvil. Abre el viaje una vez con conexión y después estará disponible sin ella.') + '</p>'; return; }
  if (dv.list[dv.i] !== d || !dl.open) return;
  dv.url = URL.createObjectURL(b); const pdf = d.type === 'application/pdf', u = esc(dv.url), pv = pdf && navigator.pdfViewerEnabled;
  // «Abrir con…» usa el menú de compartir del móvil: abre el PDF en su visor (o en Archivos, Drive…) también sin conexión
  dv.file = new File([b], fname(d.name) + (pdf ? '.pdf' : '.jpg'), { type: d.type }); let sh = false; try { sh = !!navigator.canShare?.({ files: [dv.file] }); } catch {}
  B.innerHTML = pdf ? (pv ? '<iframe title="' + esc(d.name) + '" src="' + u + '"></iframe>' : '<div class="dvm"><svg class="dvic"><use href="#i-doc"/></svg><p><b>' + esc(d.name) + '.pdf</b><br>' + kb(d.size) + '</p>' +
      (sh ? '<button class="btn pri" data-dvs>Abrir con otra app</button>' : '<a class="btn pri" target="_blank" rel="noopener" href="' + u + '">Abrir PDF</a>') + '</div>')
    : '<div class="dvi"><img alt="' + esc(d.name) + '" src="' + u + '"></div>';
  $('#dvA').innerHTML = (pv ? '<a class="btn sm" target="_blank" rel="noopener" href="' + u + '">Abrir aparte</a>' : '') + (sh && (pv || !pdf) ? '<button class="btn sm" data-dvs>Abrir con…</button>' : '') +
    '<button class="btn sm" id="dvD"><svg><use href="#i-down"/></svg>Descargar</button><span class="small">' + esc([d.by ? 'Subido por ' + d.by : '', kb(d.size)].filter(Boolean).join(' · ')) + '</span>'; }
async function dvShare() { try { await navigator.share({ files: [dv.file], title: dv.list[dv.i]?.name }); } catch (e) { if (e?.name !== 'AbortError') toast('No se pudo abrir con otra app; prueba «Descargar»'); } }

/* ---------- forms ---------- */
const dlg = $('#dlg'), dF = $('#dlgF');
let geoLast = 0;
async function geoSearch(q) {
  const w = 1100 - (Date.now() - geoLast); if (w > 0) await new Promise(r => setTimeout(r, w)); geoLast = Date.now();
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=es&q=' + encodeURIComponent(q));
  if (!r.ok) throw new Error('geo');
  return (await r.json()).map(x => ({ name: String(x.display_name || ''), lat: Math.round(+x.lat * 1e5) / 1e5, lon: Math.round(+x.lon * 1e5) / 1e5 })).filter(x => isFinite(x.lat) && isFinite(x.lon)); }
async function locateAll() {
  const t = T, todo = t.stops.filter(s => s.lat == null); if (!todo.length) return;
  const b = $('#geoGo'); let n = 0, i = 0;
  for (const s of todo) { i++; if (b) { b.disabled = true; b.textContent = 'Buscando ' + i + ' de ' + todo.length + '…'; }
    try { let r = await geoSearch([s.title, s.address, s.city].filter(Boolean).join(', '));
      if (!r.length && s.address) r = await geoSearch([s.address, s.city].filter(Boolean).join(', '));
      if (!r.length && s.city) r = await geoSearch(s.city);
      if (r.length && T === t) { put('stops', { ...s, lat: r[0].lat, lon: r[0].lon }); n++; } } catch { toast('Sin conexión con el buscador de mapas'); break; } }
  toast(n + ' de ' + todo.length + ' paradas ubicadas' + (n < todo.length ? '; sitúa el resto tocando el mapa' : '')); drawMap(true); }
function stopForm(id, draft) {
  const t = T, s = draft || t.stops.find(x => x.id === id) || { id: null, date: ui.day && ui.day !== 'none' ? ui.day : tripDays(t).slice(-1)[0] || today(), time: '', title: '', city: '', address: '', type: 'visita', lat: null, lon: null, notes: '', ref: '' };
  dF.innerHTML = '<h2>' + (s.id ? 'Editar parada' : 'Nueva parada') + '</h2>' +
    '<label class="f">Qué<input id="fT" required value="' + esc(s.title) + '" placeholder="Museo, vuelo, hotel…"></label>' +
    '<div class="fr"><label class="f">Fecha<input id="fD" type="date" value="' + esc(s.date) + '"></label><label class="f">Hora<input id="fH" type="time" value="' + esc(s.time) + '"></label><label class="f">Tipo<select id="fY">' + Object.entries(TYPES).map(([k, v]) => '<option value="' + k + '"' + (s.type === k ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></label></div>' +
    '<div class="fr"><label class="f">Ciudad<input id="fC" value="' + esc(s.city) + '"></label><label class="f">Dirección<input id="fA" value="' + esc(s.address) + '"></label></div>' +
    '<label class="f">Ubicación</label><div class="row" style="margin-top:4px"><button class="btn sm" type="button" id="fFind">Buscar por nombre</button><button class="btn sm" type="button" id="fPick"><svg><use href="#i-otro"/></svg>Tocar en el mapa</button><span class="small" id="fLoc">' + (s.lat != null ? s.lat + ', ' + s.lon : 'Sin ubicar') + '</span></div><ul class="res" id="fRes" hidden></ul>' +
    '<div class="fr"><label class="f">Latitud<input id="fLa" type="number" step="any" inputmode="decimal" value="' + (s.lat ?? '') + '"></label><label class="f">Longitud<input id="fLo" type="number" step="any" inputmode="decimal" value="' + (s.lon ?? '') + '"></label></div>' +
    '<label class="f">Notas<textarea id="fN" rows="2">' + esc(s.notes) + '</textarea></label><label class="f">Reserva / localizador<input id="fR" value="' + esc(s.ref) + '"></label>' +
    '<span class="f">Billetes y reservas</span><div class="dchips" id="fDocs"></div><div class="row" style="margin-top:6px"><label class="btn sm up"><svg><use href="#i-doc"/></svg>Adjuntar PDF o foto<input class="vh" type="file" id="fDocI" accept="application/pdf,.pdf,image/*" multiple></label><span class="small" id="fDocS"></span></div>' +
    '<p class="small" style="margin:4px 0 0">Tarjetas de embarque, entradas, reservas… Las verán tus acompañantes y se abren también sin conexión.</p>' +
    '<div class="row" style="margin-top:16px"><button class="btn pri" type="submit">Guardar</button><button class="btn" type="button" id="fX">Cancelar</button>' + (s.id ? '<button class="btn" type="button" id="fDel" style="margin-left:auto;color:var(--tom)">Eliminar</button>' : '') + '</div>';
  // Documentos: se suben al elegirlos, pero solo quedan en la parada al pulsar Guardar (si se cancela, se borran)
  let docs = [...(s.docs || [])], added = [...(s._added || [])], removed = [], keep = false, saved = false;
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
  const read = () => ({ ...s, title: $('#fT').value.trim(), date: $('#fD').value, time: $('#fH').value, type: $('#fY').value, city: $('#fC').value.trim(), address: $('#fA').value.trim(), lat: num($('#fLa').value), lon: num($('#fLo').value), notes: $('#fN').value.trim(), ref: $('#fR').value.trim(), docs });
  dF.onsubmit = e => { e.preventDefault(); const v = read(); if (!v.title) return; if (v.lat == null || v.lon == null) v.lat = v.lon = null;
    if (!v.id) { v.id = 's' + uid(); v.done = false; }
    delete v._added; if (!v.docs.length) delete v.docs;
    saved = true; dlg.close(); put('stops', v); if (v.date && ui.day && ui.day !== v.date) ui.day = v.date; ui.sel = v.lat != null ? v.id : null; render(); drawMap(true); };
  $('#fX').onclick = () => dlg.close();
  $('#fPick').onclick = () => { const v = { ...read(), _added: added }; keep = true; dlg.close(); startPick(v); };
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
async function readFile(f) {
  const pv = $('#prev'); pv.innerHTML = '<div class="prev"><span class="spin"></span> Leyendo «' + esc(f.name) + '»…</div>';
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  try {
    let r;
    if (ext === 'json') { const j = JSON.parse(await f.text()); if (!j || !Array.isArray(j.stops)) throw new Error('JSON no reconocido');
      const dc = { start: today(), year: new Date().getFullYear() };
      r = { name: String(j.name || 'Viaje'), meta: { people: Array.isArray(j.people) ? j.people.map(String) : [] }, warn: [],
        stops: j.stops.map(o => normStop(o, dc)).filter(Boolean),
        todos: (Array.isArray(j.todos) ? j.todos : []).filter(x => x && String(x.text ?? '').trim()).map((x, i) => ({ id: 't' + uid(), text: String(x.text).trim().slice(0, 120), ph: x.ph === 'durante' ? 'durante' : 'antes', who: String(x.who || '').slice(0, 40), done: !!x.done, by: String(x.by || ''), at: num(x.at) || Date.now() + i })) };
      if (Array.isArray(j.exps) && j.exps.length) r.warn.push('Los gastos de la copia no se importan (esta app ya no lleva gastos).'); }
    else { await loadLib('lib/xlsx.full.min.js');
      const wb = ['csv', 'tsv'].includes(ext) ? XLSX.read(await f.text(), { type: 'string', raw: true }) : XLSX.read(await f.arrayBuffer(), { type: 'array' });
      r = parseBook(wb); r.name = r.meta.name || f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '); }
    if (!r.stops.length && !r.todos.length) throw new Error('No encontré filas de itinerario. Revisa los nombres de columna o usa la plantilla.');
    showPrev(r); }
  catch (e) { pv.innerHTML = '<div class="prev"><b>No se pudo importar.</b> ' + esc(e.message || 'Formato no válido') + '</div>'; } }
function showPrev(r) {
  ui.imp = r; const pv = $('#prev');
  const ds = r.stops.map(x => x.date).filter(Boolean).sort(), noLoc = r.stops.filter(s => s.lat == null).length, nd = r.stops.filter(s => !s.date).length;
  // Lo que ha entendido, día a día, para comprobarlo antes de crear el viaje
  const days = [...new Set(ds)], byDay = days.map((d, i) => { const st = sortStops(r.stops.filter(s => s.date === d));
    return '<li><b>Día ' + (diffD(days[0], d) + 1) + ' · ' + esc(chipD(d)) + ' ' + esc(MO[pd(d).getMonth()]) + '</b>' + (st.find(s => s.city) ? ' · ' + esc(cities(st).join(' → ')) : '') + '<br><span>' + st.map(s => esc((s.time ? s.time + ' ' : '') + s.title)).join(' · ') + '</span></li>'; }).join('');
  pv.innerHTML = '<div class="prev"><b>«' + esc(r.name) + '»</b><ul><li>' + r.stops.length + ' paradas del itinerario' + (ds.length ? ' en ' + days.length + (days.length === 1 ? ' día' : ' días') + ', del ' + esc(shortD(ds[0])) + ' al ' + esc(shortD(ds[ds.length - 1])) + ' de ' + pd(ds[ds.length - 1]).getFullYear() : '') + '</li>' +
    (nd ? '<li>' + nd + (nd === 1 ? ' parada sin día: irá a «Sin fecha»' : ' paradas sin día: irán a «Sin fecha»') + '</li>' : '') +
    (r.todos.length ? '<li>' + r.todos.length + (r.todos.length === 1 ? ' cosa' : ' cosas') + ' para la Lista: ' + Object.entries(TPH).map(([k, l]) => [r.todos.filter(x => x.ph === k).length, l.toLowerCase()]).filter(x => x[0]).map(x => x[0] + ' ' + x[1]).join(' y ') +
      (r.todos.some(x => x.done) ? ' (' + r.todos.filter(x => x.done).length + (r.todos.filter(x => x.done).length === 1 ? ' ya hecha)' : ' ya hechas)') : '') + '</li>' : '') +
    (noLoc ? '<li>' + noLoc + (noLoc === 1 ? ' parada sin coordenadas: la app la buscará' : ' paradas sin coordenadas: la app las buscará') + ' por su nombre</li>' : '') +
    r.warn.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul>' +
    (ds.length ? '<label class="f pvst">' + (r.rel ? 'Tu archivo no trae fechas: ¿qué día empieza el viaje?' : 'Primer día del viaje (cámbialo y se mueven todos los días)') + '<input type="date" id="impStart" value="' + ds[0] + '"></label>' +
      '<details class="pvd"><summary>Ver qué hay cada día' + (r.todos.length ? ' y en la Lista' : '') + '</summary><ul>' + byDay +
      Object.entries(TPH).map(([k, l]) => { const xs = r.todos.filter(x => x.ph === k); return xs.length ? '<li><b>Lista · ' + l + '</b><br><span>' + xs.map(x => esc((x.done ? '✓ ' : '') + x.text + (x.who ? ' (' + x.who + ')' : ''))).join(' · ') + '</span></li>' : ''; }).join('') + '</ul></details>' : '') +
    '<div class="row"><button class="btn pri" data-imp="new">Crear viaje</button>' + (T && !T.sample ? '<button class="btn" data-imp="add">Añadir a «' + esc(T.name) + '»</button>' : '') + '<button class="btn" data-imp="x">Descartar</button></div></div>';
  const st = $('#impStart'); if (st) st.onchange = () => { const v = st.value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v === ds[0]) return;
    const k = diffD(ds[0], v), op = $('.pvd')?.open; for (const x of r.stops) if (x.date) x.date = addD(x.date, k); showPrev(r); if (op) $('.pvd').open = true; }; }
async function applyImport(mode) {
  const r = ui.imp; if (!r) return; ui.imp = null; $('#prev').innerHTML = '';
  if (mode === 'add') { await ST().setMany([...r.stops.map(s => [P('stops', s.id), s]), ...r.todos.map(x => [P('todos', x.id), x])]); if (!T.people.length && r.meta.people) { T.people = r.meta.people; saveMeta(); } }
  else await createTrip({ meta: { name: r.name, people: r.meta.people || [] }, stops: r.stops, todos: r.todos });
  ui.day = null; go('itinerario'); setTimeout(() => drawMap(true), 300);
  toast('Viaje importado: ' + r.stops.length + ' paradas' + (r.todos.length ? ' y ' + r.todos.length + ' cosas en la lista' : ''));
  if (r.stops.some(s => s.lat == null)) setTimeout(locateAll, 800); }

/* ---------- share / trips / settings ---------- */
const tripLink = id => location.origin + location.pathname + '#/' + id;
async function moveToCloud() {
  if (!stores.cloud || T.where !== 'local') return;
  const t = T, b = $('#shareGo'); if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span> Subiendo el viaje…'; }
  const full = [];
  for (const p of t.photos) { const d = await stores.local.getFull(t.id, p.id).catch(() => null); if (d) full.push([p.id, d]); }
  for (const s of t.stops) for (const dc of s.docs || []) for (let i = 0; i < (dc.n || 1); i++) { const k = dc.id + '_' + i, d = await stores.local.getFull(t.id, k).catch(() => null); if (d) full.push([k, d]); }
  const old = t.id;
  await createTrip({ meta: { ...metaOf(t), sample: false, bytes: null }, stops: t.stops, todos: t.todos, photos: t.photos, full }, 'cloud');
  await stores.local.deleteTrip(old).catch(() => {}); LIST = LIST.filter(x => x.id !== old); saveList();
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
  const it = [['xlsx', 'Excel (.xlsx)', 'Itinerario y lista; se puede volver a importar'], ['ics', 'Calendario (.ics)', 'Cada parada como evento en tu agenda'], ['html', 'Copia sin conexión (.html)', 'Se abre en cualquier navegador, sin internet'], ['json', 'Copia de seguridad (.json)', 'Para pasar el viaje a otra copia de la app']];
  if (n) it.push(['zip', 'Fotos del álbum (.zip)', n + (n === 1 ? ' foto' : ' fotos') + ', ordenadas por día' + (t.photos.some(p => p.arch) ? ' (las archivadas, en tamaño pequeño)' : '')]);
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
  el.innerHTML = '<h2>Acerca de la app</h2><p class="small" style="margin-top:0">Mapa y búsqueda de lugares: © <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a>. Rutas a pie y en coche: <a target="_blank" rel="noopener" href="https://routing.openstreetmap.de/about.html">FOSSGIS (OSRM)</a>. Horarios del transporte público: <a target="_blank" rel="noopener" href="https://transitous.org/sources/">Transitous</a>, un servicio de voluntarios (se le puede ayudar con un <a target="_blank" rel="noopener" href="https://transitous.org/donate/">donativo</a>).</p>' +
    (codeUrl ? '<p class="small">Código abierto de la app y contacto: <a target="_blank" rel="noopener" href="' + esc(codeUrl) + '">' + esc(codeUrl.replace(/^https:\/\//, '')) + '</a></p>' : ''); }
function renderTrips() {
  $('#trips').innerHTML = LIST.slice().sort((a, b) => (b.last || 0) - (a.last || 0)).map(x => '<div class="trip' + (T && x.id === T.id ? ' cur' : '') + '"><div><b>' + esc(x.name || 'Viaje') + '</b><p>' + (x.where === 'cloud' ? 'Compartido' + (x.bytes != null ? ' · ' + mb(x.bytes) : '') : 'Solo en este móvil') + '</p></div>' +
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
  const it = XLSX.utils.aoa_to_sheet([['Fecha', 'Hora', 'Actividad', 'Ciudad', 'Dirección', 'Tipo', 'Latitud', 'Longitud', 'Notas', 'Reserva'], ...sortStops(t.stops).map(s => [s.date, s.time, s.title, s.city, s.address, s.type, s.lat ?? '', s.lon ?? '', s.notes, s.ref])]);
  it['!cols'] = [{ wch: 11 }, { wch: 6 }, { wch: 34 }, { wch: 14 }, { wch: 20 }, { wch: 8 }, { wch: 9 }, { wch: 9 }, { wch: 30 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, it, 'Itinerario');
  const td = t.todos || [];
  if (td.length) { const g = XLSX.utils.aoa_to_sheet([['Cuándo', 'Tarea', 'Para', 'Hecho'], ...td.slice().sort((a, b) => phOf(a).localeCompare(phOf(b)) || (a.at || 0) - (b.at || 0)).map(x => [TPH[phOf(x)], x.text, x.who || '', x.done ? 'sí' : ''])]);
    g['!cols'] = [{ wch: 16 }, { wch: 40 }, { wch: 12 }, { wch: 7 }]; XLSX.utils.book_append_sheet(wb, g, 'Lista'); }
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }); }
function icsOf(t) {
  const e = x => String(x || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, m => '\\' + m);
  const dt = (d, tm) => d.replace(/-/g, '') + (tm ? 'T' + tm.replace(':', '') + '00' : '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const st = sortStops(t.stops).filter(s => s.date), Lx = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cuaderno de viaje//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + e(t.name)];
  st.forEach((s, i) => { const a = tmin(s.time); let end = '';
    if (a != null) { const n = st[i + 1], b = n && n.date === s.date ? tmin(n.time) : null; let m = b != null && b > a ? Math.min(Math.max(b, a + 30), a + 180) : a + 60; m = Math.min(m, 1439); end = dt(s.date, pad(Math.floor(m / 60)) + ':' + pad(m % 60)); }
    Lx.push('BEGIN:VEVENT', 'UID:' + s.id + '-' + t.id + '@cuaderno-viaje', 'DTSTAMP:' + stamp, a != null ? 'DTSTART:' + dt(s.date, s.time) : 'DTSTART;VALUE=DATE:' + dt(s.date), a != null ? 'DTEND:' + end : 'DTEND;VALUE=DATE:' + dt(addD(s.date, 1)), 'SUMMARY:' + e(s.title));
    if (s.city || s.address) Lx.push('LOCATION:' + e([s.address, s.city].filter(Boolean).join(', ')));
    const ds = [s.notes, s.ref ? 'Reserva: ' + s.ref : '', 'Mapa: ' + gmaps(s)].filter(Boolean).join('\n'); Lx.push('DESCRIPTION:' + e(ds));
    if (s.lat != null) Lx.push('GEO:' + s.lat + ';' + s.lon);
    Lx.push('END:VEVENT'); });
  Lx.push('END:VCALENDAR'); return Lx.join('\r\n') + '\r\n'; }
function htmlOf(t) {
  const r = range(t), td = (t.todos || []).slice().sort((a, b) => (a.at || 0) - (b.at || 0));
  return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(t.name) + '</title><style>' +
    'body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:16px;color:#0e1430;background:#fff}h1{color:#2340d8;margin:0;font-size:32px;line-height:1.1}h2{border-bottom:3px solid;padding-bottom:2px;margin:28px 0 4px;font-size:20px}' +
    '.s{display:grid;grid-template-columns:3.4em 1fr;gap:10px;padding:8px 0;border-bottom:1px solid #e2e6f1}.t{font-weight:700;font-variant-numeric:tabular-nums}.m{color:#596181;font-size:14px}a{color:#2340d8}' +
    'table{width:100%;border-collapse:collapse;font-size:14px}td,th{text-align:left;padding:6px 4px;border-bottom:1px solid #e2e6f1;vertical-align:top}.n{text-align:right;white-space:nowrap}</style></head><body>' +
    '<h1>' + esc(t.name) + '</h1><p class="m">' + (r ? esc(longD(r[0]) + ' – ' + longD(r[1])) : '') + ' · copia guardada el ' + esc(longD(today())) + '</p>' +
    [...tripDays(t), ...(t.stops.some(s => !s.date) ? ['none'] : [])].map(d => { const st = dayStops(t, d); return '<h2 style="border-color:' + dayC(t, d === 'none' ? '' : d) + '">' + (d === 'none' ? 'Sin fecha' : 'Día ' + dayN(t, d) + ' · ' + esc(longD(d))) + '</h2>' + (st.length ? st.map(s => '<div class="s"><div class="t">' + esc(s.time || '—') + '</div><div><b>' + esc(s.title) + '</b><div class="m">' + esc([TYPES[s.type], s.city, s.address].filter(Boolean).join(' · ')) + (s.ref ? ' · Reserva ' + esc(s.ref) : '') + '</div>' + (s.notes ? '<div>' + esc(s.notes) + '</div>' : '') + '<div class="m"><a href="' + esc(gmaps(s)) + '">Abrir en el mapa</a></div></div></div>').join('') : '<p class="m">Día libre</p>'); }).join('') +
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
    if (kind === 'tpl' || kind === 'xlsx') { await loadLib('lib/xlsx.full.min.js');
      const src = kind === 'tpl' ? (d => ({ ...d.meta, stops: d.stops.slice(0, 9).map(s => ({ ...s, done: false })), todos: d.todos.slice(0, 6).map(x => ({ ...x, done: false })) }))(sampleData()) : t;
      saveFile(kind === 'tpl' ? 'plantilla-viaje.xlsx' : base + '.xlsx', new Uint8Array(bookOf(src)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); }
    else if (kind === 'ics') saveFile(base + '.ics', icsOf(t), 'text/calendar');
    else if (kind === 'html') saveFile(base + ' (sin conexion).html', htmlOf(t), 'text/html');
    else if (kind === 'json') saveFile(base + '.json', JSON.stringify({ name: t.name, people: t.people, created: t.created, stops: t.stops, todos: t.todos }, null, 1), 'application/json');
    else if (kind === 'zip') { const ph = sortPhotos(t.photos); if (!ph.length) return say('El álbum está vacío');
      await loadLib('lib/jszip.min.js'); const z = new JSZip();
      for (let i = 0; i < ph.length; i++) { say('Preparando foto ' + (i + 1) + ' de ' + ph.length + '…'); const p = ph[i];
        const folder = !p.date ? 'Sin dia' : inTrip(t, p.date) ? 'Dia ' + pad(dayN(t, p.date)) + ' - ' + p.date : p.date;
        try { z.file(folder + '/' + pad(i + 1) + (p.by ? ' - ' + fname(p.by) : '') + '.jpg', await dataToBlob(await fullOf(p))); } catch {} }
      say('Comprimiendo…'); saveFile(base + ' - fotos.zip', await z.generateAsync({ type: 'blob' })); }
    else if (kind === 'photo') { const p = lbList[lbI]; saveFile(base + ' - ' + (p.date || 'foto') + ' ' + (lbI + 1) + '.jpg', await dataToBlob(await fullOf(p))); }
    say('Descargado'); }
  catch (e) { console.warn(e); say(e?.message === 'lib' ? 'No se pudo cargar lo necesario; revisa la conexión.' : 'No se pudo descargar.'); } }

/* ---------- navigation & render ---------- */
function setHash() {
  if (!T || ui.pendDay) return;
  const pg = ui.view === 'itinerario' ? (ui.day ? (ui.day === 'none' ? 'sin-fecha' : 'dia-' + dayN(T, ui.day)) : 'resumen') : ui.view;
  const h = '#/' + T.id + '/' + pg;
  if (location.hash !== h) try { history.replaceState(null, '', h); } catch {} }
function readHash() {
  const m = /^#\/([A-Za-z0-9]{8,40})(?:\/([a-z0-9-]+))?/.exec(location.hash);
  if (!m) return null;
  return { id: m[1], pg: m[2] || '' }; }
function applyPage(pg) {
  if (!pg) return;
  if (['lista', 'album', 'viaje'].includes(pg)) { ui.view = pg; return; }
  ui.view = 'itinerario';
  if (pg === 'resumen') ui.day = null;
  else if (pg === 'sin-fecha') ui.day = 'none';
  else { const n = /^dia-(\d+)$/.exec(pg); if (n && T) { const r = T.got.stops && range(T); if (r) ui.day = addD(r[0], +n[1] - 1); else ui.pendDay = +n[1]; ui.dayPicked = true; } } }
function go(v, push = true) {
  if (!['itinerario', 'lista', 'album', 'viaje'].includes(v)) v = 'itinerario'; ui.view = v;
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v));
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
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
  renderHead();
  if (ui.view === 'itinerario') {
    renderIti();
    const key = T.id + '|' + (ui.day || '') + '|' + T.stops.filter(s => s.lat != null).length;
    drawMap(key !== lastFitKey); lastFitKey = key; }
  else if (ui.view === 'lista') renderLista();
  else if (ui.view === 'album') renderAlbum();
  else { renderShare(); renderDl(); if (!document.activeElement?.closest?.('#setF')) renderSettings(); renderTrips(); renderInstall(); renderSpace(); renderAbout(); }
  if (lbList.length && $('#lb').open) { const cur = lbList[lbI]; const nw = T.photos.find(p => p.id === cur?.id); if (nw) lbList[lbI] = nw; }
  spaceCheck(); setHash(); }
// Con la app abierta, la «hora de salir» se actualiza sola cada medio minuto (solo la lista, sin mover el mapa)
let lvKey = '';
setInterval(() => { if (!T || document.hidden || ui.view !== 'itinerario') return; const li = leaveInfo(T), k = (nextStop(T)?.id || '') + '|' + (li ? li.left : '');
  if (k !== lvKey) { lvKey = k; if (ui.day) renderDay(); else renderOverview(); drawCard(); } }, 30000);

/* ---------- events ---------- */
document.querySelector('nav').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b && T) go(b.dataset.v); });
addEventListener('hashchange', () => { const h = readHash(); if (!h) return; if (!T || h.id !== T.id) { const e = LIST.find(x => x.id === h.id); openTrip(h.id, e?.where || 'cloud'); } applyPage(h.pg); go(ui.view, false); });
$('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'addStop') return stopForm(null); ui.day = b.dataset.day || null; ui.sel = null; ui.leg = null; render(); $('#listw').scrollTop = 0; });
document.body.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) return go(g.dataset.go);
  const dc = e.target.closest('.dcard'); if (dc) { ui.day = dc.dataset.day; ui.sel = null; ui.leg = null; render(); $('#listw').scrollTop = 0; return; }
  const dn = e.target.closest('[data-dnav]'); if (dn) { const ds = tripDays(T), i = ds.indexOf(ui.day) + (+dn.dataset.dnav); if (ds[i]) { ui.day = ds[i]; ui.sel = null; ui.leg = null; render(); $('#listw').scrollTop = 0; } return; }
  const d = e.target.closest('[data-done]'); if (d) { const s = T.stops.find(x => x.id === d.dataset.done); const v = { ...s, done: !s.done }; put('stops', v); if (v.done) showNextLeg(v); else if (ui.leg?.includes(s.id)) { ui.leg = null; drawMap(false); } return; }
  const ed = e.target.closest('[data-edit]'); if (ed) return stopForm(ed.dataset.edit);
  const lm = e.target.closest('[data-legm]'); if (lm) { ui.legOpen = ui.legOpen === lm.dataset.legm ? null : lm.dataset.legm; renderIti(); return; }
  const ls = e.target.closest('[data-legset]'); if (ls) { const s = T.stops.find(x => x.id === ls.dataset.legset); ui.legOpen = null; if (s && s.legMode !== ls.dataset.mode) put('stops', { ...s, legMode: ls.dataset.mode }); else renderIti(); return; }
  const dcb = e.target.closest('[data-doc]'); if (dcb) { const [sid, i] = dcb.dataset.doc.split('|'), s = T.stops.find(x => x.id === sid); if (s?.docs) openDoc(s.docs, +i); return; }
  if (e.target.closest('#addStop2')) return stopForm(null);
  const tdn = e.target.closest('[data-tdone]'); if (tdn) { const x = T.todos.find(y => y.id === tdn.dataset.tdone); if (!x || tdn.disabled) return;
    // Al marcarla: tic verde un momento y pasa a «Completado» (con «Deshacer» por si fue sin querer)
    const nd = !x.done; let undo = false; tdn.disabled = true; tdn.closest('.td').classList.add(nd ? 'tick' : 'untick');
    setTimeout(() => { if (!undo) put('todos', { ...x, done: nd, dby: nd ? ME || '' : '', dat: Date.now() }); }, reduced() ? 0 : 450);
    toast((nd ? 'Completado: ' : 'Pendiente otra vez: ') + x.text, () => { undo = true; put('todos', { ...x }); }); return; }
  const tde = e.target.closest('[data-tdedit]'); if (tde) return todoForm(tde.dataset.tdedit);
  const tds = e.target.closest('[data-tdsug]'); if (tds) { const [k, ...s] = tds.dataset.tdsug.split('|'); addTodo(s.join('|'), k); return; }
  if (e.target.closest('#arch')) return archiveForm();
  if (e.target.closest('#geoGo')) return locateAll();
  const im = e.target.closest('[data-imp]'); if (im) { if (im.dataset.imp === 'x') { ui.imp = null; $('#prev').innerHTML = ''; } else applyImport(im.dataset.imp); return; }
  const st = e.target.closest('.stop'); if (st && !e.target.closest('a,button')) return select(st.dataset.id);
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
    if (!dl.dataset.sure) { const lb = dl.textContent; dl.dataset.sure = 1; dl.textContent = '¿Seguro?'; dl.style.color = 'var(--tom)'; setTimeout(() => { if (dl.isConnected) { delete dl.dataset.sure; dl.textContent = lb; dl.style.color = ''; } }, 3500); return; }
    const id = dl.dataset.del, x = LIST.find(y => y.id === id); if (!x) return;
    LIST = LIST.filter(y => y.id !== id); saveList();
    stores[x.where]?.deleteTrip(id).catch(err => { console.warn(err); toast('No se pudo borrar del todo'); }); docCacheDrop(id);
    if (T?.id === id) { unwatch?.(); T = null; bootTrip(); } else renderTrips();
    toast(x.where === 'cloud' ? 'Viaje borrado para todos' : 'Viaje borrado'); } });
document.body.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const st = e.target.closest?.('.stop,.dcard'); if (st && e.target === st) { e.preventDefault(); st.click(); } });
document.addEventListener('change', e => {
  const up = e.target.closest?.('[data-upday]');
  if (up) { const f = [...(up.files || [])]; const v = up.dataset.upday === 'sel' ? ($('#upDay')?.value || 'auto') : up.dataset.upday; if (f?.length) uploadPhotos(f, v === 'auto' ? '' : v); up.value = ''; return; }
  if (e.target.id === 'upDay') { ui.upDay = e.target.value; return; }
  if (e.target.id === 'tdP') { ui.tdPh = e.target.value; return; }
  if (e.target.id === 'lbC') { const p = lbList[lbI]; if (p) { const n = { ...p, caption: e.target.value.trim().slice(0, 200) }; lbList[lbI] = n; put('photos', n); } return; }
  if (e.target.id === 'lbDay') { const p = lbList[lbI]; if (p) { const n = { ...p, date: e.target.value }; lbList[lbI] = n; put('photos', n); toast(n.date ? 'Foto movida al ' + longD(n.date) : 'Foto sin día'); } return; }
  if (e.target.id === 'file') { const f = e.target.files[0]; if (f) readFile(f); e.target.value = ''; } });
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
$('#docv').addEventListener('close', () => { $('#dvB').innerHTML = ''; if (dv.url) URL.revokeObjectURL(dv.url); dv = { list: [], i: 0, url: '' }; });
$('#docv').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') dvGo(-1); if (e.key === 'ArrowRight') dvGo(1); });
$('#dvB').addEventListener('click', e => { if (e.target.closest('[data-dvs]')) return dvShare(); const w = e.target.closest('.dvi'); if (w) w.classList.toggle('z'); });
$('#dvA').addEventListener('click', async e => { if (e.target.closest('[data-dvs]')) return dvShare(); if (!e.target.closest('#dvD')) return; const d = dv.list[dv.i]; if (!d) return; try { saveFile(fname(d.name) + (d.type === 'application/pdf' ? '.pdf' : '.jpg'), await docBlob(T, d)); } catch { toast('No se pudo descargar'); } });
$('#mFit').onclick = () => fitMap(); $('#mBig').onclick = () => toggleBig(); $('#pickX').onclick = () => finishPick(null);
const drp = $('#drop');
drp.addEventListener('dragover', e => { e.preventDefault(); drp.classList.add('ov'); });
drp.addEventListener('dragleave', () => drp.classList.remove('ov'));
drp.addEventListener('drop', e => { e.preventDefault(); drp.classList.remove('ov'); const f = e.dataTransfer.files[0]; if (f) readFile(f); });

/* ---------- boot ---------- */
function bootTrip() {
  const h = readHash();
  // Abierta como app instalada: se abre el viaje del enlace, pero en el día de hoy y no en la página que se guardó al instalar.
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (h) { const e = LIST.find(x => x.id === h.id); openTrip(h.id, e?.where || 'cloud'); if (!app) applyPage(h.pg); }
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
