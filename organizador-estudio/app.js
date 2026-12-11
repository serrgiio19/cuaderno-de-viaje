// Plan de estudio: la interfaz
import { openStore, rid, hasPasskey, removePasskey, passkeyAvailable, enablePasskey, passkeySecret } from './store.js';
import { parsePlan, hm } from './dictado.js';

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const pd = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, (b || 1) - 1, c || 1); };
const today = () => ymd(new Date());
const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffD = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const fmtMin = m => { m = Math.round(m || 0); const h = Math.floor(m / 60), r = m % 60; return h ? (r ? h + ' h ' + r + ' min' : h + ' h') : r + ' min'; };
const fmtN = (x, d = 1) => Number(x).toLocaleString('es-ES', { maximumFractionDigits: d });
const num = v => { if (v === '' || v == null) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DIASL = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dow = s => (pd(s).getDay() + 6) % 7;
const monday = s => addD(s, -dow(s));
const fdate = s => { const d = pd(s); return d.getDate() + ' ' + MES[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
const toM = h => { const [a, b] = String(h || '0:0').split(':').map(Number); return (a || 0) * 60 + (b || 0); };
const flong = s => { const d = pd(s); return DIASL[dow(s)] + ', ' + d.getDate() + ' de ' + MESL[d.getMonth()]; };
const COLS = [['#f2c200', 'Amarillo'], ['#ff5c8a', 'Rosa'], ['#26b36f', 'Verde'], ['#ff8a1f', 'Naranja'], ['#3d7bff', 'Azul'], ['#9b5cff', 'Violeta'], ['#00aec2', 'Turquesa'], ['#d94a38', 'Rojo']];
const ST = ['Sin empezar', 'En estudio', 'Estudiado', 'Dominado'];
const INT = [1, 3, 7, 14, 30, 60];
const KC = { exam: '#e8452c', fecha: 'var(--ink)', task: '#8a8fa8' };
const PEN = [['p0', 'Sin penalización', 0], ['p4', 'Cada 4 fallos restan 1 acierto', 1 / 4], ['p3', 'Cada 3 fallos restan 1 acierto', 1 / 3], ['p2', 'Cada 2 fallos restan 1 acierto', 1 / 2], ['p1', 'Cada fallo resta 1 acierto', 1]];
const penV = k => (PEN.find(p => p[0] === k) || PEN[0])[2];
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
let toastT;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3600); };

/* ---------- estado ---------- */
let B = null;
const P = { list: [], ready: false, cur: null, unsub: null, own: false };
const GK = 'plan-estudio-grupo';
let G = null; // código del grupo (solo con Firebase)
const LK = { mode: 'list', pick: null, busy: false, gtry: '' };
const CALV = ['dia', 'semana', 'mes'];
const S = { docs: {}, demo: false, touched: false, loaded: false, view: 'hoy', filter: '', calM: today().slice(0, 7), sel: today(), day: today(), showBlocks: lsGet('pde-bloques') !== '0',
  calV: CALV.includes(lsGet('pde-calv')) ? lsGet('pde-calv') : innerWidth < 700 ? 'dia' : 'semana', tgTop: null };
const pend = {};
const list = k => Object.values(S.docs).filter(d => d.kind === k);
const DEF = { mode: 'uni', goal: 20, focus: 25, brk: 5, longBrk: 15, every: 4, lockMin: 10, notify: false, lastBackup: null };
const RANGE = { goal: [1, 100], focus: [5, 120], brk: [1, 60], longBrk: [1, 90], every: [2, 10] };
const set = () => ({ ...DEF, ...(S.docs.settings || {}) });
const Lb = () => set().mode === 'opo' ? { s: 'bloque', S: 'Bloque', SS: 'Bloques', nS: 'Nuevo bloque' } : { s: 'asignatura', S: 'Asignatura', SS: 'Asignaturas', nS: 'Nueva asignatura' };
const subj = id => S.docs[id] && S.docs[id].kind === 'subj' ? S.docs[id] : null;
const subjs = () => list('subj').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
const topics = sid => list('topic').filter(t => !sid || t.subj === sid).sort((a, b) => (a.num ?? 999) - (b.num ?? 999) || a.name.localeCompare(b.name));
const sc = id => subj(id)?.color || '#8a8fa8';
const sname = id => subj(id)?.name || 'Sin ' + Lb().s;
const smark = id => `<span class="mk" style="--c:${esc(sc(id))}">${esc(sname(id))}</span>`;
const tname = t => (t.num ? t.num + '. ' : '') + t.name;
const passes = t => t.status >= 2 ? 1 + (t.reviews || 0) : 0;
const due = () => topics().filter(t => t.status >= 2 && t.next && t.next <= today()).sort((a, b) => a.next.localeCompare(b.next));
const dueCards = () => list('card').filter(c => !c.next || c.next <= today());
const minsBy = () => { const m = {}; list('sess').forEach(s => m[s.date] = (m[s.date] || 0) + (+s.min || 0)); return m; };
const score = x => x.n ? Math.max(0, (x.ok - x.ko * penV(x.pen)) / x.n * 10) : 0;
const testsOf = tid => list('test').filter(x => x.topic === tid);
function weakness(t) {
  const ts = testsOf(t.id); const avg = ts.length ? ts.reduce((a, x) => a + score(x), 0) / ts.length : null;
  return (t.hard || 0) + (avg == null ? 0 : avg < 5 ? 2 : avg < 6.5 ? 1 : 0);
}
const weakTopics = () => topics().map(t => [t, weakness(t)]).filter(x => x[1] >= 2).sort((a, b) => b[1] - a[1]).map(x => x[0]);
const eventOn = (e, d) => (e.date === d || (e.repeat === 'weekly' && d > e.date && (!e.until || d <= e.until) && dow(d) === dow(e.date))) && !(e.skip || []).includes(d);
function plannedMin(d) {
  return list('block').filter(b => +b.day === dow(d)).reduce((a, b) => a + (+b.min || 0), 0)
    + list('event').filter(e => e.type === 'estudio' && eventOn(e, d)).reduce((a, e) => a + (+e.min || 0), 0);
}

// Mini objetivos: del día (sueltos o de una sesión del plan) o de la semana (con la fecha de su lunes)
const goalsOn = d => list('goal').filter(g => g.scope === 'day' && g.date === d).sort((a, b) => (a.ts || 0) - (b.ts || 0));
const goalsWeek = mon => list('goal').filter(g => g.scope === 'week' && g.date === mon).sort((a, b) => (a.ts || 0) - (b.ts || 0));
const goalsEv = (id, d) => goalsOn(d).filter(g => g.ev === id);
const gCount = gs => gs.length ? gs.filter(g => g.done).length + '/' + gs.length : '';

/* ---------- limpiar lo que llega de una copia ----------
   Una copia puede venir de otra persona o estar dañada: solo se aceptan los campos conocidos, con su tipo. */
const IDRX = /^[a-z0-9_-]{1,40}$/i;
const cStr = (v, n = 500) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, n);
const cNum = (v, lo, hi) => { const n = typeof v === 'number' ? v : typeof v === 'string' ? num(v) : null; return n == null || !Number.isFinite(n) ? null : Math.min(hi, Math.max(lo, n)); };
const cInt = (v, lo, hi, d) => { const n = cNum(v, lo, hi); return n == null ? d : Math.round(n); };
const cDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(pd(v)) ? v : null;
const cTime = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '';
const cRef = v => typeof v === 'string' && IDRX.test(v) ? v : '';
const cCol = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : COLS[0][0];
const cOne = (v, opts, d) => opts.includes(v) ? v : d;
function cleanDoc(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.id !== 'string' || !IDRX.test(o.id) || o.id === '_key') return null;
  const id = o.id, k = o.kind;
  switch (k) {
    case 'settings': return id !== 'settings' ? null : { id, kind: k, mode: cOne(o.mode, ['uni', 'opo'], 'uni'), goal: cInt(o.goal, 1, 100, DEF.goal), focus: cInt(o.focus, 5, 120, DEF.focus), brk: cInt(o.brk, 1, 60, DEF.brk), longBrk: cInt(o.longBrk, 1, 90, DEF.longBrk), every: cInt(o.every, 2, 10, DEF.every), lockMin: cOne(o.lockMin, [0, 5, 10, 15, 30], DEF.lockMin), notify: o.notify === true, lastBackup: cDate(o.lastBackup), created: cDate(o.created), nagUntil: cDate(o.nagUntil) };
    case 'subj': return { id, kind: k, name: cStr(o.name, 80) || 'Sin nombre', color: cCol(o.color), order: cInt(o.order, 0, 9999, 0), credits: cNum(o.credits, 0, 100), target: cNum(o.target, 0, 10) ?? 5,
      comps: Array.isArray(o.comps) ? o.comps.filter(c => c && typeof c === 'object').slice(0, 30).map(c => ({ id: cRef(c.id) || rid(6), name: cStr(c.name, 60), weight: cNum(c.weight, 0, 100), grade: cNum(c.grade, 0, 10), min: cNum(c.min, 0, 10) })) : [] };
    case 'topic': { const n = cNum(o.num, 0, 9999); return { id, kind: k, subj: cRef(o.subj), num: n == null ? null : Math.round(n), name: cStr(o.name, 200) || 'Tema', status: cInt(o.status, 0, 3, 0), reviews: cInt(o.reviews, 0, 9999, 0), step: cInt(o.step, 0, INT.length - 1, 0), hard: cInt(o.hard, 0, 9999, 0), last: cDate(o.last), next: cDate(o.next), note: cStr(o.note, 5000) }; }
    case 'sess': return !cDate(o.date) ? null : { id, kind: k, date: o.date, min: cInt(o.min, 1, 1440, 1), subj: cRef(o.subj), topic: cRef(o.topic), note: cStr(o.note, 500), ts: cNum(o.ts, 0, 1e14) || pd(o.date).getTime() };
    case 'exam': return !cDate(o.date) ? null : { id, kind: k, name: cStr(o.name, 200) || 'Examen', date: o.date, time: cTime(o.time), subj: cRef(o.subj) };
    case 'task': return { id, kind: k, text: cStr(o.text, 500) || 'Tarea', due: cDate(o.due), subj: cRef(o.subj), done: o.done === true };
    case 'event': return !cDate(o.date) ? null : { id, kind: k, type: cOne(o.type, ['estudio', 'fecha'], 'fecha'), title: cStr(o.title, 200), date: o.date, time: cTime(o.time), min: cInt(o.min, 0, 1440, 60), subj: cRef(o.subj), repeat: cOne(o.repeat, ['', 'weekly'], ''), until: cDate(o.until), plan: cRef(o.plan), note: cStr(o.note, 5000),
      topics: Array.isArray(o.topics) ? o.topics.map(cRef).filter(Boolean).slice(0, 200) : [], skip: Array.isArray(o.skip) ? o.skip.map(cDate).filter(Boolean).slice(0, 500) : [] };
    case 'block': return { id, kind: k, day: cInt(o.day, 0, 6, 0), start: cTime(o.start) || '17:00', min: cInt(o.min, 5, 1440, 60), subj: cRef(o.subj), note: cStr(o.note, 300) };
    case 'test': { if (!cDate(o.date)) return null; const n = cInt(o.n, 1, 10000, 1), ok = cInt(o.ok, 0, n, 0), ko = cInt(o.ko, 0, n - ok, 0);
      return { id, kind: k, title: cStr(o.title, 200) || 'Test', date: o.date, topic: cRef(o.topic), subj: cRef(o.subj), n, ok, ko, pen: cOne(o.pen, PEN.map(x => x[0]), 'p0') }; }
    case 'goal': return !cDate(o.date) ? null : { id, kind: k, text: cStr(o.text, 300) || 'Objetivo', date: o.date, scope: cOne(o.scope, ['day', 'week'], 'day'), done: o.done === true, ev: cRef(o.ev), subj: cRef(o.subj), ts: cNum(o.ts, 0, 1e14) || 0 };
    case 'card': return { id, kind: k, topic: cRef(o.topic), subj: cRef(o.subj), q: cStr(o.q, 2000) || '?', a: cStr(o.a, 5000), step: cInt(o.step, 0, INT.length - 1, 0), reviews: cInt(o.reviews, 0, 9999, 0), next: cDate(o.next) };
    default: return null;
  }
}

/* ---------- guardar ---------- */
const q = {};
function persist(id, o) {
  if (S.demo) { if (id !== 'settings') S.touched = true; return; }
  if (!P.cur) return;
  const s = P.cur; pend[id] = o;
  q[id] = (q[id] || Promise.resolve()).then(() => o ? B.put(s, o) : B.del(s, id))
    .catch(e => toast(/permission/i.test(e?.code || e?.message || '') ? 'Firebase no deja guardar: revisa las reglas.' : 'No se ha podido guardar.'))
    .finally(() => { if (pend[id] === o) delete pend[id]; });
}
function put(o, soft) { S.docs[o.id] = o; persist(o.id, o); render(!soft); }
function del(id) { delete S.docs[id]; persist(id, null); render(true); }
const putSet = ch => put({ ...set(), ...ch, id: 'settings', kind: 'settings' });

/* ---------- ejemplo para empezar ---------- */
function demo(mode) {
  const t = today(), D = {}; let sd = 7; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const add = o => { D[o.id] = o; };
  add({ id: 'settings', kind: 'settings', ...DEF, mode, goal: mode === 'opo' ? 30 : 20 });
  const SJ = mode === 'opo' ? [
    ['Bloque I · Organización pública', ['La Constitución española de 1978', 'Derechos y deberes fundamentales', 'La Corona', 'Las Cortes Generales', 'El Gobierno y la Administración', 'El Poder Judicial', 'Organización territorial del Estado', 'La Unión Europea']],
    ['Bloque II · Actividad administrativa', ['Fuentes del derecho administrativo', 'El acto administrativo', 'Procedimiento administrativo común', 'Recursos administrativos', 'Régimen jurídico del sector público', 'Contratos del sector público', 'Protección de datos personales']],
    ['Bloque III · Personal', ['Personal al servicio de las Administraciones', 'Derechos y deberes de los empleados públicos', 'Situaciones administrativas', 'Régimen disciplinario']],
    ['Bloque IV · Ofimática', ['Sistemas operativos', 'Procesador de textos', 'Hoja de cálculo', 'Bases de datos', 'Correo electrónico e internet']]
  ] : [
    ['Estadística II', ['Variables aleatorias', 'Distribuciones discretas', 'Distribuciones continuas', 'Muestreo y estimadores', 'Intervalos de confianza', 'Contraste de hipótesis', 'Regresión lineal simple']],
    ['Microeconomía', ['Preferencias y utilidad', 'Restricción presupuestaria', 'Elección del consumidor', 'Demanda y elasticidad', 'Producción', 'Costes', 'Competencia perfecta', 'Monopolio']],
    ['Contabilidad financiera', ['Marco conceptual', 'Inmovilizado material', 'Existencias', 'Instrumentos financieros', 'Patrimonio neto', 'Cuenta de resultados']],
    ['Derecho mercantil', ['El empresario', 'Sociedades de capital', 'Órganos sociales', 'Títulos valores', 'Concurso de acreedores']]
  ];
  const comps = [[['Prácticas', 20, 7.5], ['Parcial', 30, 6.2], ['Examen final', 50, null, 4]], [['Trabajo en grupo', 25, 8], ['Examen final', 75, null, 4]], [['Ejercicios', 30, 6.8], ['Examen final', 70, null]], [['Examen final', 100, null]]];
  let n = 0; const tids = [];
  SJ.forEach(([name, tl], i) => {
    const sid = 'sj' + i;
    add({ id: sid, kind: 'subj', name, color: COLS[i][0], order: i, credits: 6, target: i === 1 ? 7 : 5, comps: mode === 'uni' ? comps[i].map((c, j) => ({ id: 'c' + j, name: c[0], weight: c[1], grade: c[2], min: c[3] ?? null })) : [] });
    tl.forEach((nm, j) => {
      n++; const f = j / tl.length, x = r(); const status = f < .35 ? (x < .5 ? 3 : 2) : f < .7 ? (x < .6 ? 2 : 1) : (x < .3 ? 1 : 0);
      const o = { id: 'tp' + i + '_' + j, kind: 'topic', subj: sid, num: mode === 'opo' ? n : j + 1, name: nm, status, reviews: 0, step: 0, hard: x > .85 ? 2 : 0 };
      if (status >= 2) { o.reviews = status === 3 ? 2 + Math.floor(r() * 2) : Math.floor(r() * 2); o.step = Math.min(o.reviews, INT.length - 1); o.last = addD(t, -1 - Math.floor(r() * 9)); o.next = addD(o.last, INT[o.step]); }
      add(o); tids.push(o);
    });
  });
  for (let d = 42; d >= 0; d--) {
    const day = addD(t, -d); if (r() < .22 && d) continue; const k = 1 + Math.floor(r() * (d ? 3 : 1));
    for (let j = 0; j < k; j++) { const tp = tids[Math.floor(r() * tids.length)]; add({ id: 'se' + d + '_' + j, kind: 'sess', date: day, min: [25, 25, 50, 45, 60, 90][Math.floor(r() * 6)], subj: tp.subj, topic: tp.id, ts: pd(day).getTime() + (9 + j) * 36e5 }); }
  }
  const studied = tids.filter(x => x.status >= 1);
  for (let k = 0; k < 9; k++) {
    const tp = studied[Math.floor(r() * studied.length)], nq = mode === 'opo' ? 50 : 20, ok = Math.round(nq * (.45 + k * .04 + r() * .15)), ko = Math.round((nq - ok) * (.5 + r() * .3));
    add({ id: 'te' + k, kind: 'test', date: addD(t, -40 + k * 4 + Math.floor(r() * 3)), title: mode === 'opo' ? (k % 3 === 2 ? 'Simulacro de academia' : 'Test del tema ' + tp.num) : 'Autoevaluación: ' + tp.name, subj: tp.subj, topic: k % 3 === 2 && mode === 'opo' ? '' : tp.id, n: nq, ok, ko, pen: mode === 'opo' ? 'p3' : 'p0' });
  }
  const c1 = tids[0], c2 = tids[1];
  (mode === 'opo' ? [[c1, '¿En qué fecha se ratificó la Constitución en referéndum?', '6 de diciembre de 1978'], [c1, '¿Cuántos artículos tiene la Constitución?', '169, más disposiciones adicionales, transitorias, derogatoria y final'], [c2, '¿Qué derechos tienen la máxima protección (recurso de amparo)?', 'Los de los artículos 14 a 29 y la objeción de conciencia del 30.2']]
    : [[c1, '¿Qué es una variable aleatoria?', 'Una función que asigna un número real a cada resultado de un experimento aleatorio'], [c2, 'Media y varianza de una binomial B(n, p)', 'Media n·p; varianza n·p·(1−p)'], [c2, '¿Cuándo se usa la distribución de Poisson?', 'Para contar sucesos raros en un intervalo, con una tasa media λ constante']])
    .forEach(([tp, qq, a], k) => add({ id: 'cd' + k, kind: 'card', topic: tp.id, subj: tp.subj, q: qq, a, step: 0, reviews: 0, next: t }));
  if (mode === 'opo') {
    add({ id: 'ex1', kind: 'exam', name: 'Primer ejercicio: test', date: addD(t, 68), time: '10:00', subj: '' });
    add({ id: 'ex2', kind: 'exam', name: 'Simulacro de academia', date: addD(t, 9), time: '09:30', subj: '' });
    [[0, '08:30', 180, 'sj0'], [0, '16:00', 120, 'sj3'], [1, '08:30', 180, 'sj1'], [2, '08:30', 180, 'sj0'], [2, '16:00', 90, 'sj2'], [3, '08:30', 180, 'sj1'], [4, '08:30', 180, 'sj2'], [5, '09:00', 150, 'sj3']].forEach((b, i) => add({ id: 'bk' + i, kind: 'block', day: b[0], start: b[1], min: b[2], subj: b[3], note: '' }));
    add({ id: 'ta1', kind: 'task', text: 'Test del tema 9: 50 preguntas', due: addD(t, 1), subj: 'sj1', done: false });
    add({ id: 'ta2', kind: 'task', text: 'Esquema de plazos de la Ley 39/2015', due: addD(t, 4), subj: 'sj1', done: false });
    add({ id: 'ev1', kind: 'event', type: 'fecha', title: 'Publicación de la lista de admitidos', date: addD(t, 15), time: '' });
    add({ id: 'ev2', kind: 'event', type: 'estudio', title: 'Supuesto práctico cronometrado', date: addD(t, 2), time: '17:00', min: 90, subj: 'sj3' });
    add({ id: 'ev3', kind: 'event', type: 'fecha', title: 'Clase en la academia', date: addD(t, 1), time: '19:00', repeat: 'weekly', until: addD(t, 60) });
  } else {
    add({ id: 'ex1', kind: 'exam', name: 'Parcial de Estadística II', date: addD(t, 12), time: '09:00', subj: 'sj0' });
    add({ id: 'ex2', kind: 'exam', name: 'Final de Microeconomía', date: addD(t, 26), time: '16:00', subj: 'sj1' });
    add({ id: 'ex3', kind: 'exam', name: 'Final de Contabilidad', date: addD(t, 33), time: '09:00', subj: 'sj2' });
    [[0, '10:00', 120, 'sj0'], [0, '17:00', 90, 'sj1'], [1, '16:00', 120, 'sj2'], [2, '10:00', 120, 'sj0'], [3, '17:00', 90, 'sj3'], [4, '10:00', 120, 'sj1'], [6, '11:00', 90, 'sj2']].forEach((b, i) => add({ id: 'bk' + i, kind: 'block', day: b[0], start: b[1], min: b[2], subj: b[3], note: '' }));
    add({ id: 'ta1', kind: 'task', text: 'Entregar la práctica 2 de Estadística', due: addD(t, 2), subj: 'sj0', done: false });
    add({ id: 'ta2', kind: 'task', text: 'Resumen del tema 4 de Micro', due: addD(t, 5), subj: 'sj1', done: false });
    add({ id: 'ta3', kind: 'task', text: 'Apuntes de Contabilidad pasados a limpio', due: addD(t, -1), subj: 'sj2', done: true });
    add({ id: 'ev1', kind: 'event', type: 'fecha', title: 'Fin del plazo de matrícula del 2.º cuatrimestre', date: addD(t, 20), time: '' });
    add({ id: 'ev2', kind: 'event', type: 'estudio', title: 'Grupo de estudio en la biblioteca', date: addD(t, 1), time: '18:00', min: 120, subj: 'sj0' });
    add({ id: 'ev3', kind: 'event', type: 'fecha', title: 'Clase de Microeconomía', date: addD(t, -dow(t)), time: '09:00', repeat: 'weekly', until: addD(t, 45) });
  }
  // Mini objetivos de ejemplo: los de hoy, uno en la primera sesión del horario, y los de la semana
  const tb = Object.values(D).filter(o => o.kind === 'block' && o.day === dow(t)).sort((a, b) => a.start.localeCompare(b.start))[0];
  const GL = mode === 'opo'
    ? [['Test del tema 9: 50 preguntas, menos de 10 fallos', 1, tb], ['Esquema de los plazos de recurso', 0, tb], ['Repasar las tarjetas pendientes', 0]]
    : [['Hacer los ejercicios 1 a 6 de la hoja de Estadística', 1, tb], ['Esquema de la demanda y la elasticidad', 0, tb], ['Repasar las tarjetas pendientes', 0]];
  GL.forEach(([text, done, b], i) => add({ id: 'go' + i, kind: 'goal', text, date: t, scope: 'day', done: !!done, ev: b?.id || '', subj: b?.subj || '', ts: i }));
  (mode === 'opo' ? ['Terminar la segunda vuelta al Bloque II', 'Hacer un simulacro completo con tiempo'] : ['Acabar el tema 5 de Estadística', 'Pasar a limpio los apuntes de Mercantil'])
    .forEach((text, i) => add({ id: 'gw' + i, kind: 'goal', text, date: monday(t), scope: 'week', done: false, ev: '', subj: '', ts: i }));
  return D;
}

/* ---------- pantalla de entrada ---------- */
const ERR = {
  pin: 'PIN incorrecto.', wait: 'Demasiados intentos. Espera unos minutos y vuelve a probar.',
  offline: 'Sin conexión: para entrar hace falta internet.',
  nogroup: 'No hay ningún grupo con ese código. Revísalo o pídeselo a quien ha montado la app.',
  nokey: 'No se encuentran los datos de este perfil.', noprf: 'Este dispositivo no permite usar la huella en apps web. Entra con tu PIN.',
  pkstale: 'La huella ya no vale porque cambiaste el PIN. Entra con el PIN y actívala otra vez en Ajustes.', nopk: 'Activa la huella en Ajustes después de entrar con el PIN.',
};
const errMsg = e => e?.name === 'NotAllowedError' ? 'Huella cancelada.' : ERR[e?.code] || e?.message || 'Algo ha fallado. Prueba otra vez.';
const avatar = p => `<span class="av" style="--c:${esc(p.color)}">${esc((p.name || '?')[0].toUpperCase())}</span>`;
function renderLock(msg) {
  $('#app').hidden = true; const el = $('#lock'); el.hidden = false;
  const local = B?.kind === 'local';
  const note = !B ? '' : local ? 'Modo local: los perfiles se guardan cifrados solo en este dispositivo.' : 'Cada estudiante entra con su propia cuenta. Sus datos van cifrados con su PIN: nadie más puede leerlos ni cambiarlos. Si se olvida el PIN no se pueden recuperar.'
    + (G && LK.mode === 'list' ? ` Grupo: <b>${esc(G)}</b> · <button class="lnk" data-a="nogrp">Cambiar de grupo</button>` : '');
  let body = '';
  if (!B) body = '<p class="lkmsg">Conectando…</p>';
  else if (B.needsGroup && !G) body = `<form class="lkf" id="fgrp"><h2>Código del grupo</h2>
    <p class="mut sm">Pídeselo a quien ha montado la app para vuestro grupo, o abre el enlace de invitación que te haya pasado.</p>
    <label for="gcode">Código<input id="gcode" autocomplete="off" autocapitalize="none" spellcheck="false" required value="${esc(LK.gtry || '')}"></label>
    <p class="err" id="grperr" role="alert">${esc(msg || '')}</p>
    <div class="acts"><button class="btn pri" id="grpok">Entrar en el grupo</button>${LK.prevG ? `<button type="button" class="btn" data-a="backgrp">Volver a ${esc(LK.prevG)}</button>` : ''}</div></form>`;
  else if (!P.ready) body = '<p class="lkmsg">Conectando…</p>';
  else if (LK.mode === 'pin' && LK.pick) {
    const p = LK.pick, pk = hasPasskey(p.id);
    body = `<form class="lkf" id="fpin"><div class="acts">${avatar(p)}<h2>Hola, ${esc(p.name)}</h2></div>
    ${pk ? `<button type="button" class="btn hl big2" data-a="pkin">Entrar con huella o Face ID</button><p class="mut sm">O escribe tu PIN:</p>` : ''}
    <label for="pin">PIN o contraseña<input id="pin" type="password" autocomplete="current-password" required></label>
    <p class="err" id="pinerr" role="alert">${esc(msg || '')}</p>
    <div class="acts"><button class="btn pri" id="pinok">Entrar</button><button type="button" class="btn" data-a="unpick">Cambiar de perfil</button></div></form>`;
  } else if (LK.mode === 'new' || !P.list.length) {
    body = `<form class="lkf" id="fnew"><h2>${P.list.length ? 'Nuevo estudiante' : 'Crea tu perfil'}</h2>
    <label for="np_name">Nombre<input id="np_name" maxlength="30" autocomplete="nickname" required></label>
    <label for="np_pin">PIN o contraseña<input id="np_pin" type="password" autocomplete="new-password" minlength="6" required aria-describedby="np_hint"></label>
    <p class="sm mut" id="np_hint">Mínimo 6 caracteres. Mejor una frase o mezclar letras y números que una fecha.</p>
    <label for="np_pin2">Repite el PIN<input id="np_pin2" type="password" autocomplete="new-password" minlength="6" required></label>
    <div><div class="sm" style="font-weight:600;margin-bottom:6px">Tu color</div><div class="sw">${COLS.map((c, i) => `<label title="${c[1]}"><input type="radio" name="np_col" value="${c[0]}" ${i === P.list.length % COLS.length ? 'checked' : ''} aria-label="${c[1]}"><span style="--c:${c[0]}"></span></label>`).join('')}</div></div>
    <p class="err" id="newerr" role="alert">${esc(msg || '')}</p>
    <div class="acts"><button class="btn pri" id="newok">Crear y entrar</button>${P.list.length ? '<button type="button" class="btn" data-a="unpick">Volver</button>' : ''}</div></form>`;
  } else {
    body = `<div class="profs">${P.list.map(p => `<button class="prof" data-a="pick" data-id="${esc(p.id)}">${avatar(p)}<span>${esc(p.name)}</span></button>`).join('')}<button class="prof add" data-a="newprof"><span class="av">+</span><span>Nuevo estudiante</span></button></div>${msg ? `<p class="err lkmsg">${esc(msg)}</p>` : ''}`;
  }
  el.innerHTML = `<div class="lk"><h1>Plan de estudio</h1><p>${B && P.ready && P.list.length && LK.mode === 'list' ? '¿Quién va a estudiar? Elige tu perfil y entra.' : 'Tu temario, tus repasos, tu calendario y tus horas de estudio, en un perfil protegido para cada estudiante.'}</p>${body}${note ? `<p class="note">${note}</p>` : ''}</div>`;
  if (LK.mode === 'pin') $('#pin')?.focus();
}
// Entrar en un grupo y ver sus perfiles
const cleanCode = c => String(c || '').trim().toLowerCase();
// Un código nuevo se comprueba antes de entrar. El guardado en este dispositivo se usa al momento (también sin
// conexión) y se comprueba por detrás: si el grupo ya no existe, se vuelve a pedir el código.
function useGroup(code) { G = code; lsSet(GK, code); LK.mode = 'list'; LK.pick = null; B.setGroup(code); watchP(); }
async function joinGroup(code) {
  code = cleanCode(code);
  if (!/^[a-z0-9-]{6,40}$/.test(code)) { renderLock('El código tiene de 6 a 40 letras sin tildes, números o guiones.'); return false; }
  LK.gtry = code; $('#grpok') && ($('#grpok').textContent = 'Comprobando…', $('#grpok').disabled = true);
  try { await B.checkGroup(code); }
  catch (e) { renderLock(errMsg(e)); return false; }
  useGroup(code); return true;
}
function resumeGroup(code) {
  useGroup(code);
  B.checkGroup(code).catch(e => {
    if (e.code !== 'nogroup' || G !== code) return;
    if (P.cur) lock('', true);
    try { P.unsubP?.(); } catch {} P.unsubP = null; G = null; LK.gtry = ''; lsSet(GK, '');
    renderLock('El grupo «' + code + '» ya no existe. Pide el código nuevo a quien ha montado la app.');
  });
}
let slowP;
function watchP() {
  P.ready = false; P.list = []; renderLock();
  let ready = false; clearTimeout(slowP); slowP = setTimeout(() => { if (!ready) { P.ready = true; renderLock('Sin conexión: no se pueden cargar los perfiles. Revisa internet.'); } }, 10000);
  try { P.unsubP?.(); } catch {}
  P.unsubP = B.watchProfiles((v, fromCache) => {
    if (fromCache && !v.length && !ready) return; // esperando al servidor
    ready = true; clearTimeout(slowP); P.ready = true;
    P.list = v.sort((a, c) => (a.created || 0) - (c.created || 0));
    if (LK.pick) LK.pick = findP(LK.pick.id) || null;
    if (P.cur) {
      const me = findP(P.cur.p.id);
      if (!P.own) {
        // El PIN se ha cambiado o el perfil se ha borrado en otro dispositivo: aquí ya no vale la sesión
        if (me && me.salt !== P.cur.p.salt) { lock('Tu PIN se ha cambiado en otro dispositivo. Entra con el PIN nuevo.', true); return; }
        if (!me && !fromCache) { lock('Este perfil se ha borrado desde otro dispositivo.', true); return; }
      }
      if (me) P.cur.p = { ...P.cur.p, ...me };
      return;
    }
    const typing = [...document.querySelectorAll('#lock input')].some(i => i.type !== 'radio' && i.value);
    if (!LK.busy && !typing) renderLock();
  }, () => { P.ready = true; renderLock('No se pueden leer los perfiles. ¿Has publicado las reglas de firestore.rules?'); });
}
// Intentos fallidos por perfil, guardados en el dispositivo: recargar la página no los borra
const triesKey = pid => 'plan-estudio-intentos-' + pid;
const getTries = pid => { try { return JSON.parse(lsGet(triesKey(pid))) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
async function doUnlock(pin) {
  const p = LK.pick; if (!p || LK.busy) return;
  const tr = getTries(p.id);
  if (Date.now() < tr.until) { renderLock('Demasiados intentos. Espera ' + Math.ceil((tr.until - Date.now()) / 1000) + ' s.'); return; }
  LK.busy = true; $('#pinok').textContent = 'Comprobando…'; $('#pinok').disabled = true;
  try { const s = await B.unlock(p, pin); try { localStorage.removeItem(triesKey(p.id)); } catch {} LK.busy = false; openProfile(s); }
  catch (e) {
    LK.busy = false;
    if (e.code === 'pin') { tr.n++; if (tr.n >= 5) tr.until = Date.now() + 30000 * 2 ** Math.min(4, Math.floor(tr.n / 5) - 1); lsSet(triesKey(p.id), JSON.stringify(tr)); }
    renderLock(errMsg(e));
  }
}
async function pkUnlock() {
  const p = LK.pick; if (!p || LK.busy) return;
  LK.busy = true;
  try { const sec = await passkeySecret(p.id); const s = await B.unlockSecret(p, sec); LK.busy = false; openProfile(s); }
  catch (e) { LK.busy = false; if (e.code === 'pkstale' || e.code === 'pin') { removePasskey(p.id); e.code = 'pkstale'; } renderLock(errMsg(e)); }
}
async function doCreate() {
  const name = $('#np_name').value.trim(), a = $('#np_pin').value, b = $('#np_pin2').value, color = document.querySelector('[name=np_col]:checked')?.value || COLS[0][0];
  const err = m => { $('#newerr').textContent = m; };
  if (!name) return err('Escribe tu nombre.');
  if (a.length < 6) return err('El PIN necesita al menos 6 caracteres.');
  if (/^(\d)\1+$/.test(a) || ['123456', '1234567', '12345678', '654321', '000000'].includes(a)) return err('Ese PIN es demasiado fácil de adivinar.');
  if (a !== b) return err('Los dos PIN no coinciden.');
  if (P.list.some(p => p.name.toLowerCase() === name.toLowerCase())) return err('Ya hay un perfil con ese nombre.');
  $('#newok').textContent = 'Creando…'; $('#newok').disabled = true;
  try { const s = await B.createProfile({ name, color, pin: a }); if (!P.list.some(x => x.id === s.p.id)) P.list.push(s.p); openProfile(s); }
  catch (e) { $('#newok').textContent = 'Crear y entrar'; $('#newok').disabled = false; err(errMsg(e)); }
}
function openProfile(s) {
  P.cur = s; S.docs = {}; S.loaded = false; S.demo = false; S.touched = false; S.sel = today(); S.calM = today().slice(0, 7); S.day = today();
  loadTimer(); lastAct = Date.now();
  $('#lock').hidden = true; $('#app').hidden = false; route();
  let firstEmpty = null;
  const slow = setTimeout(() => { if (!S.loaded) toast('Tus datos están tardando en llegar. ¿Hay conexión?'); }, 10000);
  const cb = async (m, meta) => {
    if (P.cur !== s) return;
    for (const id in pend) { if (pend[id]) m[id] = pend[id]; else delete m[id]; }
    if (!Object.keys(m).length) {
      if (S.loaded) { if (!S.demo) { S.docs = m; render(); } return; }
      if (meta.fromCache) { firstEmpty ||= setTimeout(() => { if (!S.loaded && P.cur === s) { S.demo = true; S.docs = demo('uni'); S.loaded = true; render(); } }, 6000); return; }
      S.demo = true; S.docs = demo('uni');
    } else { S.demo = false; S.docs = m; }
    clearTimeout(slow); clearTimeout(firstEmpty); S.loaded = true; render(); paintNet(meta);
  };
  cb.error = () => toast('No se han podido leer tus datos.');
  P.unsub = B.watchItems(s, cb);
}
// out: cerrar también la cuenta en este navegador (al pulsar «Salir»). Al bloquearse por inactividad no se cierra,
// para poder volver a entrar sin conexión.
function lock(msg, out) {
  try { P.unsub?.(); } catch {}
  P.unsub = null; P.cur = null; P.own = false; S.docs = {}; S.demo = false; LK.mode = 'list'; LK.pick = null;
  $('#dlg').open && $('#dlg').close(); $('#study').open && $('#study').close();
  if (out) B.signOut().catch(() => {});
  document.title = 'Plan de estudio'; if (location.hash) history.replaceState(null, '', location.pathname); renderLock(typeof msg === 'string' ? msg : '');
}

/* ---------- bloqueo por inactividad y cambio de día ---------- */
let lastAct = Date.now(), hidAt = 0;
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
// Con el temporizador en marcha no se bloquea… salvo que lleve 3 horas sin que nadie toque nada (un cronómetro olvidado)
const idleLock = since => { const m = +set().lockMin; if (!P.cur || !(m > 0)) return false; const idle = Date.now() - since; return idle > (T.run ? Math.max(m, 180) : m) * 60e3; };
setInterval(() => {
  if (!P.cur) return;
  if (idleLock(lastAct)) { lock(); return; }
  if (today() !== S.day) { S.day = today(); render(); }
}, 15000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hidAt = Date.now(); return; }
  if (P.cur && hidAt && idleLock(hidAt)) { lock(); return; }
  if (P.cur && today() !== S.day) { S.day = today(); render(); }
  tTick();
});

/* ---------- temporizador ---------- */
let T = {};
const tKey = () => 'plan-estudio-timer-' + (P.cur?.p.id || '');
function loadTimer() { let o = null; try { o = JSON.parse(lsGet(tKey())); } catch {} T = o || { preset: 'pomo', phase: 'focus', run: false, left: null, end: 0, start: 0, acc: 0, subj: '', topic: '', cycles: 0 }; }
const saveT = () => lsSet(tKey(), JSON.stringify(T));
const durs = () => T.preset === 'free' ? [0, 0] : T.preset === '50' ? [50, 10] : [set().focus || 25, set().brk || 5];
const total = () => (T.phase === 'focus' ? durs()[0] : (T.brkLen || durs()[1])) * 60e3;
const leftMs = () => T.preset === 'free' ? 0 : T.run ? T.end - Date.now() : (T.left ?? total());
const focusMs = () => T.acc + (T.run && T.phase === 'focus' ? Date.now() - T.start : 0);
let AC = null;
function beep() { try { if (!AC) return; [0, .35, .7].forEach(o => { const g = AC.createGain(), os = AC.createOscillator(); os.frequency.value = 880; g.gain.setValueAtTime(.18, AC.currentTime + o); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + o + .3); os.connect(g).connect(AC.destination); os.start(AC.currentTime + o); os.stop(AC.currentTime + o + .32); }); } catch {} }
function notify(title, body) {
  beep(); try { navigator.vibrate?.([200, 100, 200]); } catch {}
  if (!set().notify || !document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
  navigator.serviceWorker?.ready.then(r => r.showNotification(title, { body, icon: 'icons/icon-192.png', tag: 'pomodoro' })).catch(() => {});
}
// Guarda el tiempo; si la sesión cruzó la medianoche, se reparte entre los dos días
function logSess(ms, endTs = Date.now()) {
  const m = Math.round(ms / 60e3); if (m < 1) return 0;
  const endDay = ymd(new Date(endTs)), st = T.sessStart || endTs - ms, stDay = ymd(new Date(st)), parts = [];
  if (stDay !== endDay) { const after = Math.min(ms, endTs - pd(endDay).getTime()); if (ms - after >= 60e3) parts.push([stDay, ms - after]); if (after >= 60e3) parts.push([endDay, after]); }
  else parts.push([endDay, ms]);
  let last = null;
  parts.forEach(([d, x]) => { last = { id: rid(), kind: 'sess', date: d, min: Math.round(x / 60e3), subj: T.subj, topic: T.topic, ts: endTs }; put(last); });
  T.lastSess = last?.id || null;
  const tp = S.docs[T.topic]; if (tp && tp.kind === 'topic' && !tp.status) put({ ...tp, status: 1 });
  return m;
}
function tStart() {
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume?.(); } catch {}
  const now = Date.now(); if (T.phase === 'focus' && !T.acc) T.sessStart = now;
  T.start = now; if (T.preset !== 'free') T.end = now + leftMs(); T.run = true; T.lastSess = null; saveT(); tPaint();
}
function tPause() { const now = Date.now(); if (T.phase === 'focus') T.acc += now - T.start; if (T.preset !== 'free') T.left = T.end - now; T.run = false; saveT(); tPaint(); }
async function tFinish() {
  if (T.run) tPause();
  if (T.phase === 'focus') {
    let ms = T.acc, end = Date.now();
    // Más de 4 horas seguidas suele ser un cronómetro olvidado: pregunta el tiempo real
    if (ms > 4 * 36e5) {
      const r = await ask({ title: '¿Cuánto has estudiado?', text: `El cronómetro lleva ${fmtMin(ms / 60e3)} en marcha. Si se te olvidó pararlo, apunta el tiempo real.`, fields: [{ k: 'min', label: 'Minutos', type: 'number', value: Math.round(ms / 60e3), min: 0, req: 1 }], ok: 'Guardar' });
      if (!r || r === 'del') { toast('El cronómetro sigue en pausa'); return; }
      ms = Math.min(ms, Math.max(0, r.min || 0) * 60e3); end = (T.sessStart || end - ms) + ms;
    }
    const m = logSess(ms, end); toast(m ? 'Sesión guardada: ' + fmtMin(m) : 'Menos de un minuto: no se guarda');
  }
  T.phase = 'focus'; T.acc = 0; T.left = null; T.run = false; T.sessStart = null; saveT(); render(true);
}
function tTick() {
  if (!P.cur || !T.run || T.preset === 'free') return tPaint();
  let guard = 0;
  while (T.run && Date.now() >= T.end && guard++ < 4) {
    if (T.phase === 'focus') {
      T.acc += T.end - T.start; const m = logSess(T.acc, T.end); T.acc = 0; T.sessStart = null; T.cycles = (T.cycles || 0) + 1;
      const long = T.cycles % (set().every || 4) === 0; T.brkLen = long ? set().longBrk : durs()[1];
      T.phase = 'break'; T.start = T.end; T.end = T.end + T.brkLen * 60e3; T.left = null;
      notify(long ? 'Descanso largo' : 'Toca descanso', (m ? fmtMin(m) + ' guardados. ' : '') + (long ? T.brkLen + ' minutos: te los has ganado.' : 'Levántate y estira un poco.'));
      toast((m ? fmtMin(m) + ' guardados. ' : '') + (long ? 'Descanso largo.' : 'Toca descanso.'));
      render(true);
    } else { T.phase = 'focus'; T.run = false; T.left = null; T.brkLen = null; notify('Descanso terminado', '¿Empezamos otra sesión?'); toast('Descanso terminado. ¿Otra sesión?'); render(true); }
  }
  saveT(); tPaint();
}
function tPaint() {
  const big = $('#tbig'); if (!big) return;
  const free = T.preset === 'free', ms = free ? focusMs() : Math.max(0, leftMs()), s = Math.round(ms / 1000);
  const txt = (s >= 3600 ? Math.floor(s / 3600) + ':' + pad(Math.floor(s % 3600 / 60)) : pad(Math.floor(s / 60))) + ':' + pad(s % 60);
  big.textContent = txt;
  const fr = free ? (ms % 3600e3) / 3600e3 : 1 - ms / (total() || 1);
  $('#arc').style.strokeDashoffset = String(552.9 * (1 - Math.min(1, Math.max(0, fr))));
  $('#tring').classList.toggle('brk', T.phase === 'break');
  const ev = set().every || 4, c = (T.cycles || 0) % ev;
  $('#tphase').textContent = T.phase === 'break' ? (T.brkLen === set().longBrk ? 'Descanso largo' : 'Descanso') : free ? 'Cronómetro libre' : 'Pomodoro ' + (c + 1) + ' de ' + ev;
  $('#tgo').textContent = T.run ? 'Pausar' : (focusMs() > 0 || T.left != null ? 'Seguir' : 'Empezar');
  $('#tstop').disabled = !(T.run || T.acc > 0);
  document.title = T.run ? txt + ' · Plan de estudio' : 'Plan de estudio';
}
setInterval(tTick, 500);

/* ---------- diálogos ---------- */
function fieldHtml(f) {
  const id = 'f_' + f.k, v = f.value ?? '';
  if (f.type === 'select') return `<label for="${id}">${esc(f.label)}<select id="${id}" name="${f.k}">${f.options.map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(v) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`;
  if (f.type === 'check') return `<label class="ckl"><input type="checkbox" class="chk" id="${id}" name="${f.k}" ${v ? 'checked' : ''}><span>${f.html || esc(f.label)}</span></label>`;
  if (f.type === 'textarea') return `<label for="${id}">${esc(f.label)}<textarea id="${id}" name="${f.k}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea></label>`;
  return `<label for="${id}">${esc(f.label)}<input id="${id}" name="${f.k}" type="${f.type || 'text'}" value="${esc(v)}" ${f.req ? 'required' : ''} ${f.type === 'number' ? `min="${f.min ?? 0}" ${f.max != null ? `max="${f.max}"` : ''} step="any" inputmode="decimal"` : ''} ${f.type === 'password' ? 'autocomplete="off"' : ''} placeholder="${esc(f.ph || '')}"></label>`;
}
function ask({ title, text, fields = [], ok = 'Guardar', danger, html = '', alt }) {
  return new Promise(res => {
    const d = $('#dlg'); let done = false;
    d.innerHTML = `<form><h3>${esc(title)}</h3>${text ? `<p class="mut">${esc(text)}</p>` : ''}${html}${fields.map(fieldHtml).join('')}<div class="acts">${danger ? `<button type="button" class="btn del" data-v="del">${esc(danger)}</button>` : ''}<span class="sp"></span>${alt ? `<button type="button" class="btn" data-v="alt">${esc(alt)}</button>` : ''}<button type="button" class="btn" data-v="no">Cancelar</button><button class="btn pri">${esc(ok)}</button></div></form>`;
    const f = d.querySelector('form');
    const fin = v => { if (done) return; done = true; d.onclose = null; if (d.open) d.close(); res(v); };
    f.onsubmit = e => {
      e.preventDefault(); const o = {};
      fields.forEach(x => { const el = f.elements[x.k]; o[x.k] = x.type === 'number' ? num(el.value) : x.type === 'check' ? el.checked : x.type === 'password' ? el.value : el.value.trim(); });
      fin(o);
    };
    f.querySelectorAll('button[data-v]').forEach(b => b.onclick = () => fin(b.dataset.v === 'del' || b.dataset.v === 'alt' ? b.dataset.v : null));
    // El aviso de cierre de la ventana anterior llega un instante después: si la ventana ya está abierta otra vez, no es para esta
    d.onclose = () => { if (!d.open) fin(null); };
    if (!d.open) d.showModal();
    f.querySelector('input,select,textarea')?.focus();
  });
}
const sOpts = blank => [...(blank ? [['', blank]] : []), ...subjs().map(s => [s.id, s.name])];
const tOpts = sid => [['', 'Sin tema concreto'], ...topics(sid).map(t => [t.id, tname(t)])];
const allTopicOpts = () => [['', 'Sin tema concreto'], ...subjs().flatMap(s => topics(s.id).map(t => [t.id, s.name + ' · ' + tname(t)]))];

/* ---------- vistas ---------- */
let pendR = false;
const busy = () => { const a = document.activeElement; return a && a.closest && a.closest('#view') && /INPUT|TEXTAREA/.test(a.tagName); };
document.addEventListener('focusout', () => setTimeout(() => { if (pendR && !busy()) { pendR = false; render(true); } }, 60));
const VIEWS = ['hoy', 'calendario', 'temario', 'semana', 'progreso', 'ajustes'];
function route() { const h = location.hash.slice(1), v = VIEWS.includes(h) ? h : 'hoy'; if (v !== S.view) S.tgTop = null; S.view = v; render(true); }
window.addEventListener('hashchange', route);
function paintNet(meta) {
  const el = $('#net'); if (!el || !B) return;
  const n = B.netState(), m = meta || {};
  el.textContent = B.kind === 'local' ? 'Solo en este dispositivo' : !navigator.onLine ? 'Sin conexión · se guardará al volver' : (m.pending || n.pending) ? 'Guardando…' : '';
  el.hidden = !el.textContent;
}
addEventListener('online', () => paintNet()); addEventListener('offline', () => paintNet());

function render(force) {
  if (!P.cur) return;
  if (!force && busy()) { pendR = true; return; }
  const st = set(), p = P.cur.p;
  $('#hsub').textContent = flong(today()) + ' · ' + (st.mode === 'opo' ? 'Oposición' : 'Universidad');
  $('#hav').style.setProperty('--c', p.color); $('#hav').textContent = (p.name || '?')[0].toUpperCase(); $('#hname').textContent = p.name;
  document.querySelectorAll('#nav a').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + S.view));
  const cur = $('#nav a[aria-current]'); if (cur) { const n = $('#nav'); n.scrollLeft = Math.max(0, cur.offsetLeft - n.clientWidth / 2 + cur.clientWidth / 2); }
  paintNet();
  $('#banner').innerHTML = S.demo ? `<div class="ban"><div class="row"><p><b>Esto es un ejemplo.</b> Pruébalo a tu aire: no se guarda nada hasta que elijas.</p><div class="acts"><span class="seg"><button data-a="demo" data-id="uni" aria-pressed="${st.mode === 'uni'}">Universidad</button><button data-a="demo" data-id="opo" aria-pressed="${st.mode === 'opo'}">Oposición</button></span><button class="btn pri" data-a="fresh">Empezar de cero</button><button class="btn" data-a="keep">Quedarme con el ejemplo</button></div></div></div>` : '';
  const v = $('#view');
  if (!S.loaded) { v.innerHTML = '<p class="empty">Abriendo tus datos…</p>'; return; }
  // Si un dato dañado rompe una pantalla, se avisa en vez de dejarla colgada
  try {
    v.innerHTML = backupNag() + ({ hoy: vHoy, calendario: vCal, temario: vTem, semana: vSem, progreso: vProg, ajustes: vAj })[S.view]();
    if (S.view === 'hoy') tPaint();
    // La rejilla por horas conserva su scroll entre repintados; la primera vez va a lo primero del día
    const tg = $('#tg');
    if (tg) { if (S.tgTop == null) S.tgTop = Math.round(+tg.dataset.first * (parseFloat(getComputedStyle(tg).getPropertyValue('--hh')) || 48)); tg.scrollTop = S.tgTop; tg.addEventListener('scroll', () => { S.tgTop = tg.scrollTop; }, { passive: true }); }
  } catch (e) {
    console.error(e);
    v.innerHTML = `<section class="card nag"><p><b>Esta pantalla no se ha podido mostrar.</b> Puede que algún dato esté dañado. Prueba otra sección; si sigue pasando, descarga una copia en Ajustes y restaura una anterior.</p></section>`;
  }
  RO.disconnect(); const f = $('#tfig'); if (f) RO.observe(f);
}
function backupNag() {
  if (S.demo || S.view === 'ajustes' || Object.keys(S.docs).length < 15 || (set().nagUntil && set().nagUntil > today())) return '';
  const lb = set().lastBackup, ref = lb || set().created || list('sess').map(s => s.date).sort()[0];
  if (!ref || diffD(ref, today()) < 30) return '';
  return `<div class="card nag"><p><b>${lb ? 'Hace ' + diffD(lb, today()) + ' días que no haces una copia de seguridad.' : 'Aún no has hecho ninguna copia de seguridad.'}</b> Si olvidas el PIN, es la única forma de no perderlo todo.</p><span class="acts"><button class="btn pri s" data-a="backup">Descargar copia</button><button class="btn s" data-a="nagoff">Ahora no</button></span></div>`;
}

/* ---------- mini objetivos ---------- */
const MIC = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z"/></svg>';
// Etiqueta de la sesión a la que pertenece un objetivo (si sigue existiendo)
const evLab = id => { const e = S.docs[id]; if (!e) return ''; return e.kind === 'block' ? (e.start + ' · ' + sname(e.subj)) : e.kind === 'event' ? ((e.time ? e.time + ' · ' : '') + (e.title || sname(e.subj))) : ''; };
function goalHtml(g, showEv = true) {
  const ev = showEv && g.ev ? evLab(g.ev) : '';
  return `<div class="goal ${g.done ? 'done' : ''}"><label><input type="checkbox" class="chk" data-goal="${g.id}" ${g.done ? 'checked' : ''}><span class="gtx">${esc(g.text)}${ev ? ` <span class="tag">${esc(ev)}</span>` : g.subj && showEv ? ' ' + smark(g.subj) : ''}</span></label><button class="gx" data-a="goaldel" data-id="${g.id}" aria-label="Borrar el objetivo ${esc(g.text)}">×</button></div>`;
}
const goalAdd = (date, scope, ev = '', ph = 'Nuevo objetivo: «20 preguntas del tema 4»…') => `<form class="gadd" data-date="${date}" data-scope="${scope}" data-ev="${esc(ev)}" data-k="${scope}:${date}:${esc(ev)}"><input name="g" maxlength="300" placeholder="${esc(ph)}" aria-label="Nuevo objetivo" autocomplete="off"><button class="btn s">Añadir</button></form>`;
const gBar = gs => { if (!gs.length) return ''; const n = gs.filter(g => g.done).length; return `<div class="gbar"><div class="bar"><i style="width:${n / gs.length * 100}%;background:${n === gs.length ? 'var(--ok)' : 'var(--band)'}"></i></div><span class="sm"><b>${n} de ${gs.length}</b>${n === gs.length ? ' · ¡todo hecho!' : ''}</span></div>`; };
const goalsList = gs => gs.length ? `<div class="gls">${gs.map(g => goalHtml(g)).join('')}</div>` : '';
// Objetivos sin terminar de los últimos 14 días, para pasarlos a hoy
const stale = () => { const t = today(), from = addD(t, -14); return list('goal').filter(g => g.scope === 'day' && !g.done && g.date < t && g.date >= from); };

function vHoy() {
  const t = today(), L = Lb(), st = set(), mb = minsBy();
  const presets = [['pomo', 'Pomodoro ' + st.focus + '/' + st.brk], ['50', '50/10'], ['free', 'Libre']];
  const dl = due(), dc = dueCards(), weak = new Set(weakTopics().map(x => x.id));
  const ex = list('exam').filter(e => e.date >= t).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))[0];
  let exH = '<div class="empty">Sin exámenes a la vista. <button class="lnk" data-a="addexam">Añade una fecha</button></div>';
  if (ex) {
    const d = diffD(t, ex.date), tp = topics(ex.subj || undefined), pendT = tp.filter(x => x.status < 2).length, done = tp.length - pendT, wk = Math.max(1, d / 7);
    const hasPlan = list('event').some(e => e.plan === ex.id && e.date >= t);
    exH = `<div class="cnt"><span class="big">${d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : d}</span>${d > 1 ? '<span class="mut">días</span>' : ''}</div>
    <h3 style="margin-top:6px">${esc(ex.name)}</h3><p class="mut sm">${flong(ex.date)}${ex.time ? ' · ' + esc(ex.time) : ''}${ex.subj ? ' · ' + esc(sname(ex.subj)) : ''}</p>
    ${tp.length ? `<div class="bar" style="margin:12px 0 6px"><i style="width:${done / tp.length * 100}%;background:var(--band)"></i></div><p class="sm">${done} de ${tp.length} temas estudiados${pendT ? ` · te quedan ${pendT}: unos <b>${Math.ceil(pendT / wk)} por semana</b>` : ' · ¡todo estudiado! Toca repasar'}</p>` : ''}
    ${pendT && d > 1 ? `<p style="margin-top:10px"><button class="lnk" data-a="plan" data-id="${ex.id}">${hasPlan ? 'Rehacer el plan de estudio' : 'Repartir los temas en el calendario'}</button></p>` : ''}`;
  }
  const plan = dayItems(t).filter(x => x.k === 'block' || x.k === 'estudio' || x.k === 'fecha');
  const tasks = list('task').filter(x => !x.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 4);
  const wkStart = monday(t); let wm = 0, wp = 0, wpUntil = 0, wmUntil = 0;
  for (let i = 0; i < 7; i++) { const d = addD(wkStart, i), pm = plannedMin(d); wm += mb[d] || 0; wp += pm; if (d <= t) { wpUntil += pm; wmUntil += mb[d] || 0; } }
  const bys = {}; list('sess').filter(s => s.date >= wkStart).forEach(s => bys[s.subj || ''] = (bys[s.subj || ''] || 0) + (+s.min || 0));
  const bmax = Math.max(1, ...Object.values(bys));
  let streak = 0; for (let d = mb[t] ? t : addD(t, -1); mb[d]; d = addD(d, -1)) streak++;
  const hs = monday(addD(t, -7 * 17)); let heat = '';
  for (let i = 0; i < 126; i++) { const d = addD(hs, i), m = mb[d] || 0; heat += `<i class="${d > t ? 'f' : ''}" data-l="${m ? m < 45 ? 1 : m < 90 ? 2 : m < 180 ? 3 : 4 : 0}" title="${fdate(d)}: ${fmtMin(m)}"></i>`; }
  const goal = (st.goal || 0) * 60, left = Math.max(0, goal - wm), dleft = 7 - dow(t);
  const opo = st.mode === 'opo' ? (() => { const tp = topics(); if (!tp.length) return ''; const k = Math.min(...tp.map(passes)), n = tp.filter(x => passes(x) > k).length; return `<div><span class="mut sm">Vuelta al temario</span><b>${k + 1}.ª</b><span class="sm mut">${n} de ${tp.length} temas</span></div>`; })() : '';
  const recent = list('sess').sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 6);
  const last = T.lastSess && S.docs[T.lastSess];
  const gToday = goalsOn(t), tGoals = T.ev && T.evDay === t && S.docs[T.ev] ? goalsEv(T.ev, t) : null, old = stale();
  const wGoals = goalsWeek(wkStart), wAll = [...wGoals, ...list('goal').filter(g => g.scope === 'day' && g.date >= wkStart && g.date <= addD(wkStart, 6))];
  return `<div class="grid hoy"><div class="grid lcol" style="align-content:start">
  <section class="card">
    <div class="hd"><h2>Sesión de estudio</h2><span class="seg">${presets.map(p => `<button data-a="preset" data-id="${p[0]}" aria-pressed="${T.preset === p[0]}">${p[1]}</button>`).join('')}</span></div>
    <div class="ring" id="tring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="trk" cx="100" cy="100" r="88"/><circle id="arc" cx="100" cy="100" r="88" stroke-dasharray="552.9" stroke-dashoffset="552.9"/></svg>
      <div class="t"><span class="mut sm" id="tphase"></span><span class="big" id="tbig" role="timer">25:00</span><span class="sm">${T.subj ? smark(T.subj) : '<span class="mut">Elige qué estudias</span>'}</span></div></div>
    <div class="ff"><label for="tsubj">${L.S}<select id="tsubj">${sOpts('Elige ' + L.s).map(o => `<option value="${esc(o[0])}" ${o[0] === T.subj ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>
      <label for="ttopic">Tema<select id="ttopic">${tOpts(T.subj || '__none').map(o => `<option value="${esc(o[0])}" ${o[0] === T.topic ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label></div>
    <div class="acts"><button class="btn pri" id="tgo" data-a="tgo" style="flex:1">Empezar</button><button class="btn" id="tstop" data-a="tstop">Terminar y guardar</button></div>
    ${tGoals ? `<div class="tgoals"><h3>Objetivos de esta sesión <span class="tag">${esc(evLab(T.ev))}</span></h3>${goalsList(tGoals.map(g => ({ ...g, ev: '' })))}${goalAdd(t, 'day', T.ev, 'Añade un objetivo para esta sesión')}</div>` : ''}
    ${last ? `<p class="saved">Guardado: <b>${fmtMin(last.min)}</b> de ${esc(sname(last.subj))}${last.note ? ' · ' + esc(last.note) : ''}. <button class="lnk" data-a="sessnote" data-id="${last.id}">${last.note ? 'Cambiar nota' : '¿Qué has hecho? Añade una nota'}</button></p>` : ''}
    <p class="sm mut" style="margin-top:12px">Hoy llevas <b>${fmtMin(mb[t] || 0)}</b>${plannedMin(t) ? ' de ' + fmtMin(plannedMin(t)) + ' planificados' : ''}. <button class="lnk" data-a="addsess">Apuntar tiempo a mano</button></p>
  </section>
  <section class="card recent"><div class="hd"><h2>Últimas sesiones</h2><button class="lnk" data-a="go" data-id="calendario">Ver por días</button></div>
    ${recent.length ? recent.map(s => `<div class="li"><span class="tag">${s.date === t ? 'hoy' : fdate(s.date)}</span><span class="nm">${smark(s.subj)} <span class="sm mut">${esc([S.docs[s.topic]?.name, s.note].filter(Boolean).join(' · '))}</span></span><span style="white-space:nowrap;font-weight:600">${fmtMin(s.min)}</span><button class="btn s" data-a="editsess" data-id="${s.id}">Editar</button></div>`).join('') : '<div class="empty">Cuando termines una sesión aparecerá aquí.</div>'}
  </section></div>
  <div class="grid" style="align-content:start">
    <section class="card"><div class="hd"><h2>Objetivos de hoy</h2><span class="acts"><button class="btn s" data-a="gsuggest" data-id="${t}">Sugerir</button><button class="btn s mic" data-a="dictar">${MIC}Dictar mi plan</button></span></div>
      ${gToday.length ? gBar(gToday) + goalsList(gToday) : '<div class="empty">Ponte dos o tres metas pequeñas y concretas para hoy: «hacer 20 preguntas del tema 4», «esquema del tema 2»… Al tacharlas verás cuánto llevas.</div>'}
      ${old.length ? `<p class="sm" style="margin-top:10px">Tienes ${old.length === 1 ? 'un objetivo' : old.length + ' objetivos'} sin terminar de días anteriores. <button class="lnk" data-a="gcarry">Pasar${old.length === 1 ? 'lo' : 'los'} a hoy</button></p>` : ''}
      ${goalAdd(t, 'day')}
    </section>
    <section class="card"><div class="hd"><h2>Próximo examen</h2><button class="lnk" data-a="go" data-id="calendario">Ver calendario</button></div>${exH}</section>
    <section class="card"><div class="hd"><h2>Repasos para hoy${dl.length ? ' · ' + dl.length : ''}</h2>${dc.length ? `<button class="btn hl s" data-a="study">Tarjetas · ${dc.length}</button>` : ''}</div>
      ${dl.length ? dl.slice(0, 6).map(x => { const o = diffD(x.next, t); return `<div class="li"><span class="nm"><b>${esc(tname(x))}</b>${weak.has(x.id) ? ' <span class="pill">flojo</span>' : ''}<br><span class="sm">${smark(x.subj)}</span> <span class="tag ${o > 0 ? 'late' : ''}">${o > 0 ? 'pendiente desde hace ' + o + (o === 1 ? ' día' : ' días') : 'toca hoy'}</span></span><span class="acts"><button class="btn hl s" data-a="rev" data-id="${x.id}">Repasado</button><button class="btn s" data-a="hard" data-id="${x.id}">Me costó</button></span></div>`; }).join('') + (dl.length > 6 ? `<p class="sm mut">Y ${dl.length - 6} más en el temario.</p>` : '') : `<div class="empty">Nada que repasar hoy.${(() => { const n = topics().filter(x => x.next && x.next > t).sort((a, b) => a.next.localeCompare(b.next))[0]; return n ? ' Siguiente repaso: ' + esc(n.name) + ', el ' + fdate(n.next) + '.' : ' Marca un tema como estudiado y la app te avisará cuándo repasarlo.'; })()}</div>`}
    </section>
    <section class="card"><div class="hd"><h2>Plan de hoy</h2><button class="lnk" data-a="addev" data-id="estudio">Planificar sesión</button></div>
      ${plan.length ? plan.map(b => { const gs = b.k === 'fecha' ? [] : goalsEv(b.id, t); return `<div class="blk"><span class="h">${esc(b.h || '—')}</span><span class="x">${b.subj ? smark(b.subj) + ' ' : ''}${b.min ? '<span class="tag">' + fmtMin(b.min) + '</span>' : ''}<br><span class="sm ${b.k === 'fecha' ? '' : 'mut'}">${esc(b.k === 'block' ? (b.note || 'Horario semanal') : b.lab)}</span>${b.k !== 'fecha' ? `<br><span class="sm">${gs.length ? 'Objetivos: <b>' + gCount(gs) + '</b> · ' : ''}<button class="lnk" data-a="goalfor" data-id="${b.id}">+ objetivo</button></span>` : ''}</span>${b.k !== 'fecha' ? `<button class="btn s" data-a="startb" data-id="${b.id}">Empezar</button>` : ''}</div>`; }).join('') : '<div class="empty">Hoy no tienes nada planificado. <button class="lnk" data-a="dictar">Dicta tu plan</button> o <button class="lnk" data-a="go" data-id="calendario">ábrelo en el calendario</button>.</div>'}
      ${tasks.length ? `<h3 style="margin:16px 0 4px">Tareas</h3>${tasks.map(x => `<div class="li"><button class="st" data-a="task" data-id="${x.id}">Marcar hecha</button><span class="nm">${esc(x.text)}</span>${x.due ? `<span class="tag ${x.due < t ? 'late' : ''}">${x.due === t ? 'hoy' : fdate(x.due)}</span>` : ''}</div>`).join('')}` : ''}
    </section>
  </div></div>
  <section class="card"><div class="hd"><h2>Esta semana</h2><button class="lnk" data-a="go" data-id="ajustes">Cambiar objetivo</button></div>
    <div class="stat"><div><span class="mut sm">Estudiado</span><b>${fmtMin(wm)}</b><span class="sm mut">de ${st.goal} h de objetivo</span></div><div><span class="mut sm">${left ? 'Te faltan' : 'Objetivo'}</span><b>${left ? fmtMin(left) : 'Cumplido'}</b><span class="sm mut">${left ? 'en ' + dleft + (dleft === 1 ? ' día' : ' días') : '¡bien hecho!'}</span></div><div><span class="mut sm">Plan cumplido</span><b>${wpUntil ? Math.round(wmUntil / wpUntil * 100) + ' %' : '—'}</b><span class="sm mut">${wpUntil ? fmtMin(wmUntil) + ' de ' + fmtMin(wpUntil) + ' hasta hoy' : 'sin plan esta semana'}</span></div><div><span class="mut sm">Racha</span><b>${streak} ${streak === 1 ? 'día' : 'días'}</b><span class="sm mut">seguidos estudiando</span></div><div><span class="mut sm">Objetivos</span><b>${wAll.length ? wAll.filter(g => g.done).length + ' de ' + wAll.length : '—'}</b><span class="sm mut">${wAll.length ? 'cumplidos esta semana' : 'ninguno esta semana'}</span></div>${opo}</div>
    <div class="bar" style="margin-bottom:18px"><i style="width:${Math.min(100, goal ? wm / goal * 100 : 0)}%;background:var(--band)"></i></div>
    <div class="two"><div>${Object.keys(bys).length ? Object.entries(bys).sort((a, b) => b[1] - a[1]).map(([k, m]) => `<div class="brow"><span>${smark(k)}</span><div class="bar"><i style="width:${m / bmax * 100}%;background:${esc(sc(k))}"></i></div><span>${fmtMin(m)}</span></div>`).join('') : '<div class="empty">Esta semana aún no hay sesiones.</div>'}</div>
    <div><div class="heat" role="img" aria-label="Minutos estudiados cada día en las últimas 18 semanas">${heat}</div><p class="sm mut" style="margin-top:8px">Últimas 18 semanas, de lunes a domingo. Más oscuro, más horas.</p></div></div>
    <h3 style="margin:20px 0 4px">Objetivos de la semana</h3>${wGoals.length ? goalsList(wGoals) : '<p class="sm mut">Metas para toda la semana: «terminar el tema 5», «hacer un simulacro»…</p>'}${goalAdd(wkStart, 'week', '', 'Nuevo objetivo para esta semana')}
  </section>`;
}

// Todo lo que pasa un día: exámenes, fechas, sesiones planificadas, tareas y (si se pide) el horario semanal
function dayItems(d, withBlocks = true) {
  const it = [];
  list('exam').filter(e => e.date === d).forEach(e => it.push({ k: 'exam', c: KC.exam, lab: 'Examen: ' + e.name, h: e.time || '', a: 'editexam', id: e.id }));
  list('event').filter(e => eventOn(e, d)).forEach(e => it.push({ k: e.type, c: e.type === 'estudio' ? sc(e.subj) : KC.fecha, lab: e.title || (e.type === 'estudio' ? 'Estudiar ' + sname(e.subj) : 'Fecha'), h: e.time || '', a: 'editev', id: e.id, min: e.min, subj: e.type === 'estudio' ? e.subj : '', rep: e.repeat === 'weekly' }));
  list('task').filter(x => x.due === d).forEach(x => it.push({ k: 'task', c: KC.task, lab: (x.done ? '✓ ' : '') + x.text, h: '', a: 'edittask', id: x.id }));
  if (withBlocks) list('block').filter(b => +b.day === dow(d)).forEach(b => it.push({ k: 'block', c: sc(b.subj), lab: sname(b.subj), h: b.start, a: 'editblock', id: b.id, min: b.min, subj: b.subj, note: b.note }));
  return it.sort((a, b) => (a.h || '00').localeCompare(b.h || '00'));
}
// Título de la vista: «diciembre 2026», «14 – 20 de diciembre de 2026», «Lunes, 14 de diciembre»
function calTitle() {
  const v = S.calV, sel = S.sel, y0 = new Date().getFullYear();
  if (v === 'mes') { const [y, m] = S.calM.split('-').map(Number); return MESL[m - 1] + ' ' + y; }
  if (v === 'dia') { const y = pd(sel).getFullYear(); return flong(sel) + (y !== y0 ? ' de ' + y : ''); }
  const a = pd(monday(sel)), b = pd(addD(monday(sel), 6));
  return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} de ${MESL[b.getMonth()]} de ${b.getFullYear()}` : `${a.getDate()} ${MES[a.getMonth()]}${a.getFullYear() !== b.getFullYear() ? ' ' + a.getFullYear() : ''} – ${b.getDate()} ${MES[b.getMonth()]} ${b.getFullYear()}`;
}
// Rejilla por horas, como un calendario de pared: un día o una semana
function tgrid(days) {
  const t = today(), mb = minsBy(), now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
  const cols = days.map(d => {
    const all = [], tim = [];
    dayItems(d, S.showBlocks).forEach(x => {
      if (x.h && x.k !== 'task') { const st = toM(x.h); tim.push({ ...x, s: st, e: Math.min(1440, st + (+x.min || (x.k === 'exam' ? 120 : 60))) }); }
      else all.push(x);
    });
    // Los que se pisan se reparten el ancho
    tim.sort((a, b) => a.s - b.s || b.e - a.e);
    let grp = [], end = -1;
    const flush = () => { const ends = []; grp.forEach(x => { let i = ends.findIndex(e => e <= x.s); if (i < 0) { i = ends.length; ends.push(0); } ends[i] = x.e; x.col = i; }); grp.forEach(x => x.nc = ends.length); grp = []; };
    tim.forEach(x => { if (grp.length && x.s >= end) { flush(); end = -1; } grp.push(x); end = Math.max(end, x.e); }); if (grp.length) flush();
    return { d, all, tim };
  });
  let h0 = 8, h1 = 22;
  cols.forEach(c => c.tim.forEach(x => { h0 = Math.min(h0, Math.floor(x.s / 60)); h1 = Math.max(h1, Math.ceil(x.e / 60)); }));
  h1 = Math.min(24, Math.max(h1, h0 + 1));
  // Dónde empieza el scroll: la primera cosa del día, o la hora actual si es hoy
  const firsts = cols.flatMap(c => c.tim.map(x => x.s)); if (days.includes(t)) firsts.push(nowM - 60);
  const first = Math.max(0, ((firsts.length ? Math.min(...firsts) : 8 * 60) / 60) - h0 - .5);
  const hh = n => `calc(var(--hh) * ${n.toFixed(3)})`;
  const chip = (x, d) => `<button class="tg-chip k-${x.k}" style="--c:${esc(x.c)}" data-a="${x.a}" data-id="${x.id}" data-d="${d}">${esc(x.lab)}</button>`;
  const evb = (x, d) => {
    const gs = x.k === 'estudio' || x.k === 'block' ? goalsEv(x.id, d) : [], main = x.k === 'block' ? sname(x.subj) : x.lab;
    const sub = hm(x.s) + '–' + hm(x.e % 1440) + (x.k === 'estudio' && x.subj && !main.includes(sname(x.subj)) ? ' · ' + sname(x.subj) : x.k === 'block' ? ' · horario' : '') + (gs.length ? ' · ✓ ' + gCount(gs) : '');
    return `<button class="tg-ev k-${x.k}" data-a="${x.a}" data-id="${x.id}" data-d="${d}" title="${esc(main + ' · ' + sub)}" style="--c:${esc(x.c)};top:${hh(x.s / 60 - h0)};height:calc(${hh((x.e - x.s) / 60)} - 2px);left:calc(${(x.col / x.nc * 100).toFixed(2)}% + 1px);width:calc(${(100 / x.nc).toFixed(2)}% - 4px)"><b>${esc(main)}</b><span>${esc(sub)}</span></button>`;
  };
  const n = days.length;
  return `<div class="tg" id="tg" data-n="${n}" data-first="${first.toFixed(2)}" style="--n:${n}">
    <div class="tg-top"><span class="tg-c"></span>${cols.map(c => { const gs = goalsOn(c.d), m = mb[c.d] || 0; return `<button class="tg-dh ${c.d === t ? 'td' : ''}" data-a="seld" data-id="${c.d}" aria-pressed="${n > 1 && c.d === S.sel}" aria-label="${flong(c.d)}"><span class="w">${n > 1 ? DIAS[dow(c.d)] : DIASL[dow(c.d)]}</span><span class="n">${pd(c.d).getDate()}</span>${m || gs.length ? `<small>${m ? fmtMin(m) : ''}${m && gs.length ? ' · ' : ''}${gs.length ? '✓ ' + gCount(gs) : ''}</small>` : ''}</button>`; }).join('')}
      <span class="tg-c tg-al">todo el día</span>${cols.map(c => `<div class="tg-ad">${c.all.map(x => chip(x, c.d)).join('')}</div>`).join('')}</div>
    <div class="tg-body" style="height:${hh(h1 - h0)}"><div class="tg-hours">${Array.from({ length: h1 - h0 }, (_, i) => `<span style="top:${hh(i)}">${pad(h0 + i)}:00</span>`).join('')}</div>
      ${cols.map(c => `<div class="tg-col ${c.d === t ? 'td' : ''}" data-a="slot" data-id="${c.d}" data-h0="${h0}" data-h1="${h1}" title="Toca un hueco para planificar una sesión">${c.tim.map(x => evb(x, c.d)).join('')}${c.d === t && nowM >= h0 * 60 && nowM < h1 * 60 ? `<i class="tg-now" style="top:${hh(nowM / 60 - h0)}"></i>` : ''}</div>`).join('')}</div>
  </div>`;
}
function dayPanel(sel) {
  const t = today(), its = dayItems(sel), ss = list('sess').filter(s => s.date === sel), pm = plannedMin(sel), sm = ss.reduce((a, s) => a + (+s.min || 0), 0), gs = goalsOn(sel);
  return `<section class="card"><h2 style="font-size:26px">${flong(sel)}</h2><p class="mut sm" style="margin:4px 0 12px">${sel === t ? 'Hoy' : sel < t ? 'Hace ' + diffD(sel, t) + (diffD(sel, t) === 1 ? ' día' : ' días') : 'Dentro de ' + diffD(t, sel) + (diffD(t, sel) === 1 ? ' día' : ' días')}${pm || sm ? ' · ' + (pm ? 'planificado ' + fmtMin(pm) : 'sin plan') + (sel <= t ? ', estudiado ' + fmtMin(sm) : '') : ''}</p>
    ${pm && sel <= t ? `<div class="bar" style="margin-bottom:12px"><i style="width:${Math.min(100, sm / pm * 100)}%;background:${sm >= pm ? 'var(--ok)' : 'var(--band)'}"></i></div>` : ''}
    ${S.calV === 'dia' ? '' : its.length ? its.map(x => `<div class="blk"><span class="h">${esc(x.h || '·')}</span><span class="x"><span class="dot" style="--c:${esc(x.c)}"></span> ${esc(x.lab)}${x.min ? ' <span class="tag">' + fmtMin(x.min) + '</span>' : ''}${x.k === 'block' ? '<br><span class="tag">Horario semanal</span>' : x.rep ? '<br><span class="tag">Cada semana</span>' : ''}</span><button class="btn s" data-a="${x.a}" data-id="${x.id}" data-d="${sel}">Editar</button></div>`).join('') : '<div class="empty">Nada anotado este día.</div>'}
    <h3 style="margin:16px 0 4px">Objetivos${gs.length ? ' · ' + gCount(gs) : ''}</h3>${gs.length ? gBar(gs) + goalsList(gs) : ''}${goalAdd(sel, 'day')}
    <p style="margin-top:6px"><button class="lnk sm" data-a="gsuggest" data-id="${sel}">Sugerir objetivos</button></p>
    ${ss.length ? `<h3 style="margin:16px 0 4px">Estudiado · ${fmtMin(sm)}</h3>${ss.map(s => `<div class="li"><span class="nm">${smark(s.subj)} <span class="sm mut">${esc([S.docs[s.topic]?.name, s.note].filter(Boolean).join(' · '))}</span></span><b style="white-space:nowrap">${fmtMin(s.min)}</b><button class="btn s" data-a="editsess" data-id="${s.id}">Editar</button></div>`).join('')}` : ''}
    <div class="acts" style="margin-top:16px"><button class="btn pri s" data-a="addev" data-id="estudio">Sesión de estudio</button><button class="btn s" data-a="addev" data-id="fecha">Fecha importante</button><button class="btn s" data-a="addexam">Examen</button><button class="btn s" data-a="addtask">Tarea</button>${sel <= t ? '<button class="btn s" data-a="addsess">Tiempo estudiado</button>' : ''}</div>
  </section>`;
}
function vCal() {
  const t = today(), v = S.calV, mb = minsBy();
  let main;
  if (v === 'mes') {
    const [y, m] = S.calM.split('-').map(Number), first = ymd(new Date(y, m - 1, 1)), start = monday(first);
    const rows = Math.ceil((dow(first) + new Date(y, m, 0).getDate()) / 7);
    let cells = '';
    for (let i = 0; i < rows * 7; i++) {
      const d = addD(start, i), it = dayItems(d, S.showBlocks), mm = mb[d] || 0;
      cells += `<button class="cd ${d.slice(0, 7) !== S.calM ? 'out' : ''} ${d === t ? 'td' : ''}" data-a="sel" data-id="${d}" aria-pressed="${d === S.sel}" aria-label="${flong(d)}${it.length ? ', ' + it.length + ' anotaciones' : ''}"><span class="n">${pd(d).getDate()}</span><span class="evs">${it.slice(0, 3).map(x => `<span class="ev ${x.k === 'block' ? 'blkev' : x.k === 'fecha' ? 'fx' : ''}" style="--c:${esc(x.c)}">${x.h && x.k !== 'block' ? esc(x.h) + ' ' : ''}${esc(x.lab)}</span>`).join('')}${it.length > 3 ? `<span class="ev" style="--c:var(--line)">+${it.length - 3}</span>` : ''}</span>${mm ? `<span class="m">${fmtMin(mm)}</span>` : ''}</button>`;
    }
    main = `<div class="cg">${DIAS.map(d => `<span class="dh">${d}</span>`).join('')}${cells}</div>`;
  } else main = tgrid(v === 'dia' ? [S.sel] : Array.from({ length: 7 }, (_, i) => addD(monday(S.sel), i)));
  const wk = monday(S.sel), wg = goalsWeek(wk);
  const exams = list('exam').sort((a, b) => a.date.localeCompare(b.date)), tasks = list('task').sort((a, b) => (a.done - b.done) || (a.due || '9').localeCompare(b.due || '9'));
  // La semana ocupa todo el ancho, como en un calendario de pared; el día y el mes llevan el panel al lado
  return `<div class="grid ${v === 'semana' ? '' : 'calw'}">
  <section class="card"><div class="calh"><h2 class="${v === 'mes' ? 'cap' : ''}">${calTitle()}</h2><span class="acts"><span class="seg" role="group" aria-label="Vista del calendario">${[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']].map(([k, l]) => `<button data-a="calv" data-id="${k}" aria-pressed="${v === k}">${l}</button>`).join('')}</span>
      <span class="acts nv"><button class="btn s" data-a="calnav" data-id="-1" aria-label="${v === 'mes' ? 'Mes' : v === 'semana' ? 'Semana' : 'Día'} anterior">‹</button><button class="btn s" data-a="calnav" data-id="0">Hoy</button><button class="btn s" data-a="calnav" data-id="1" aria-label="${v === 'mes' ? 'Mes' : v === 'semana' ? 'Semana' : 'Día'} siguiente">›</button></span><button class="btn s mic" data-a="dictar">${MIC}Dictar</button></span></div>
    ${main}
    <div class="leg"><span><i class="dot" style="--c:${KC.exam}"></i>Examen</span><span><i class="dot" style="--c:${KC.fecha}"></i>Fecha importante</span><span><i class="dot" style="--c:var(--heat)"></i>Sesión planificada (color de la ${Lb().s})</span><span><i class="dot" style="--c:${KC.task}"></i>Tarea</span><span class="sp"></span><button class="lnk" data-a="blocks">${S.showBlocks ? 'Ocultar' : 'Mostrar'} el horario semanal</button></div>
    ${v !== 'mes' ? '<p class="sm mut" style="margin-top:8px">Toca un hueco para planificar una sesión a esa hora, o toca una sesión para cambiarla.</p>' : ''}
  </section>
  <div class="grid ${v === 'semana' ? 'two' : ''}" style="align-content:start">${dayPanel(S.sel)}
  ${v !== 'dia' ? `<section class="card"><h2>Objetivos de la semana</h2><p class="sm mut" style="margin:2px 0 8px">Del ${fdate(wk)} al ${fdate(addD(wk, 6))}</p>${wg.length ? gBar(wg) + goalsList(wg) : ''}${goalAdd(wk, 'week', '', 'Nuevo objetivo para esa semana')}</section>` : ''}</div></div>
  <div class="two">
  <section class="card"><div class="hd"><h2>Exámenes</h2><span class="acts"><button class="btn s" data-a="ics">Pasar a tu calendario</button><button class="btn s" data-a="addexam">Añadir</button></span></div>
    ${exams.length ? exams.map(e => { const d = diffD(t, e.date), np = list('event').filter(x => x.plan === e.id && x.date >= t).length; return `<div class="blk"><span class="h" style="width:4.2em">${d < 0 ? 'Hecho' : d === 0 ? 'Hoy' : d + ' d'}</span><span class="x"><b>${esc(e.name)}</b><br><span class="sm mut">${flong(e.date)}${e.time ? ' · ' + esc(e.time) : ''}${e.subj ? ' · ' + esc(sname(e.subj)) : ''}</span>${d > 1 ? `<br><button class="lnk sm" data-a="plan" data-id="${e.id}">${np ? 'Plan de estudio: ' + np + ' sesiones · rehacer' : 'Repartir los temas hasta el examen'}</button>` : ''}</span><button class="btn s" data-a="editexam" data-id="${e.id}">Editar</button></div>`; }).join('') : '<div class="empty">Añade tus exámenes y verás la cuenta atrás en Hoy.</div>'}
  </section>
  <section class="card"><div class="hd"><h2>Tareas</h2><button class="btn s" data-a="addtask">Añadir</button></div>
    ${tasks.length ? tasks.map(x => `<div class="li"><button class="st" data-s="${x.done ? 3 : 0}" data-a="task" data-id="${x.id}">${x.done ? 'Hecha' : 'Pendiente'}</button><span class="nm" style="${x.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(x.text)}${x.subj ? ' <span class="sm">' + smark(x.subj) + '</span>' : ''}</span>${x.due ? `<span class="tag ${!x.done && x.due < t ? 'late' : ''}">${fdate(x.due)}</span>` : ''}<button class="btn s" data-a="edittask" data-id="${x.id}">Editar</button></div>`).join('') : '<div class="empty">Trabajos, prácticas, tests… lo que tengas que entregar o hacer.</div>'}
  </section></div>`;
}

function vTem() {
  const L = Lb(), tp = topics(), n = tp.length, d = tp.filter(x => x.status >= 2).length, dom = tp.filter(x => x.status === 3).length, wk = weakTopics();
  return `<section class="card"><div class="hd"><h2>Temario</h2><span class="acts"><input id="q" type="search" placeholder="Buscar un tema" value="${esc(S.filter)}" style="width:14em" aria-label="Buscar un tema"><button class="btn pri" data-a="addsubj">${L.nS}</button></span></div>
    <div class="stat"><div><span class="mut sm">Temas</span><b>${n}</b></div><div><span class="mut sm">Estudiados</span><b>${n ? Math.round(d / n * 100) : 0} %</b></div><div><span class="mut sm">Dominados</span><b>${dom}</b></div><div><span class="mut sm">Repasos pendientes</span><b>${due().length}</b></div><div><span class="mut sm">Tarjetas para hoy</span><b>${dueCards().length}</b></div></div>
    <p class="sm mut">Toca el estado de un tema para cambiarlo. Al marcarlo como estudiado, la app programa los repasos: al día siguiente, a los 3, 7, 14, 30 y 60 días. Si un repaso te cuesta, vuelve a empezar la cuenta.</p>
    ${wk.length ? `<div class="weak"><b>Temas flojos:</b> ${wk.slice(0, 6).map(x => `<button class="lnk" data-a="edittopic" data-id="${x.id}">${esc(tname(x))}</button>`).join(', ')}${wk.length > 6 ? ' y ' + (wk.length - 6) + ' más' : ''}. <span class="mut">Te han costado en los repasos o sacas menos de 5 en sus tests.</span></div>` : ''}</section>
  <div id="tlist" class="grid">${temList()}</div>`;
}
function temList() {
  const L = Lb(), f = S.filter.toLowerCase(), t = today(), ss = subjs(), weak = new Set(weakTopics().map(x => x.id));
  const cards = {}; list('card').forEach(c => cards[c.topic] = (cards[c.topic] || 0) + 1);
  if (!ss.length) return `<div class="empty">Aún no tienes ${L.SS.toLowerCase()}. <button class="lnk" data-a="addsubj">${L.nS}</button></div>`;
  return ss.map(s => {
    const all = topics(s.id), tp = all.filter(x => !f || x.name.toLowerCase().includes(f)); if (f && !tp.length) return '';
    const c = [0, 1, 2, 3].map(k => all.filter(x => (x.status || 0) === k).length);
    return `<section class="card"><div class="hd"><h3><span class="mk" style="--c:${esc(s.color)}">${esc(s.name)}</span></h3><span class="acts"><button class="btn s" data-a="addtopics" data-id="${s.id}">Añadir temas</button><button class="btn s" data-a="editsubj" data-id="${s.id}">Editar</button></span></div>
    ${all.length ? `<div class="bar" title="${c.map((v, i) => ST[i] + ': ' + v).join(', ')}">${[3, 2, 1].map(k => `<i style="width:${c[k] / all.length * 100}%;background:${['', '#ffd34d', '#7f9cff', '#2fbf78'][k]}"></i>`).join('')}</div><p class="sm mut" style="margin:6px 0 4px">${c[3]} dominados · ${c[2]} estudiados · ${c[1]} en estudio · ${c[0]} sin empezar</p>` : ''}
    ${tp.map(x => `<div class="li"><span class="tnum">${x.num ?? ''}</span><span class="nm">${esc(x.name)}${weak.has(x.id) ? ' <span class="pill">flojo</span>' : ''}</span><button class="st" data-s="${x.status || 0}" data-a="cyc" data-id="${x.id}">${ST[x.status || 0]}</button><span class="tag ${x.next && x.next <= t ? 'late' : ''}" style="min-width:7.5em">${x.next ? (x.next <= t ? 'Repasar ya' : 'Repaso ' + fdate(x.next)) : ''}</span><span class="acts"><button class="btn s" data-a="rev" data-id="${x.id}">Repasado</button><button class="btn s" data-a="cards" data-id="${x.id}">Tarjetas${cards[x.id] ? ' · ' + cards[x.id] : ''}</button><button class="btn s" data-a="edittopic" data-id="${x.id}" aria-label="Editar tema ${esc(x.name)}">Editar</button></span></div>`).join('') || '<div class="empty">Sin temas todavía. Puedes pegar el índice entero, un tema por línea.</div>'}
    </section>`;
  }).join('') || '<div class="empty">Ningún tema coincide con la búsqueda.</div>';
}

function vSem() {
  const t = today(), ws = monday(t), bl = list('block'), mb = minsBy(), pl = bl.reduce((a, b) => a + (+b.min || 0), 0), st = set();
  return `<section class="card"><div class="hd"><h2>Horario semanal</h2><button class="btn pri" data-a="addblock" data-id="${dow(t)}">Añadir bloque</button></div>
    <p class="mut">Tu semana tipo: se repite cada semana y aparece en Hoy y en el calendario. Horario fijo: <b>${fmtMin(pl)}</b> de ${st.goal} h de objetivo.${pl < st.goal * 60 ? ' Te faltan ' + fmtMin(st.goal * 60 - pl) + ' por colocar.' : ''}</p></section>
  <div class="week">${DIASL.map((dn, i) => {
    const d = addD(ws, i), b = bl.filter(x => +x.day === i).sort((a, c) => a.start.localeCompare(c.start)), evs = list('event').filter(e => e.type === 'estudio' && eventOn(e, d)), pm = plannedMin(d), sm = mb[d] || 0;
    return `<div class="day ${d === t ? 'td' : ''}"><div class="hd" style="margin-bottom:4px"><h3>${dn}</h3><span class="tag">${fdate(d)}</span></div>
    ${b.map(x => `<button class="wb" data-a="editblock" data-id="${x.id}"><span class="h">${esc(x.start)} <span class="tag">${fmtMin(x.min)}</span></span><span>${smark(x.subj)}</span>${x.note ? `<span class="sm mut">${esc(x.note)}</span>` : ''}</button>`).join('')}
    ${evs.map(e => `<button class="wb extra" data-a="editev" data-id="${e.id}" data-d="${d}"><span class="h">${esc(e.time || '—')} <span class="tag">${fmtMin(e.min)}</span></span><span>${smark(e.subj)}</span><span class="sm mut">${esc(e.title || 'Sesión planificada')} · ${e.repeat === 'weekly' ? 'cada semana' : 'solo esta semana'}</span></button>`).join('')}
    <div class="pvr">${d <= t ? `<span class="sm">Plan ${fmtMin(pm)} · <b>hecho ${fmtMin(sm)}</b></span>${pm ? `<div class="bar"><i style="width:${Math.min(100, sm / pm * 100)}%;background:${sm >= pm ? 'var(--ok)' : 'var(--band)'}"></i></div>` : ''}` : pm ? `<span class="sm mut">Plan ${fmtMin(pm)}</span>` : ''}</div>
    <button class="lnk sm" data-a="addblock" data-id="${i}" style="margin-top:6px">+ bloque</button></div>`;
  }).join('')}</div>`;
}

function gradeCalc(s) {
  const c = s.comps || [], W = c.reduce((a, x) => a + (+x.weight || 0), 0), g = c.filter(x => x.grade != null);
  const gw = g.reduce((a, x) => a + (+x.weight || 0), 0), C = g.reduce((a, x) => a + (+x.weight || 0) * x.grade / 100, 0), rem = W - gw, tgt = +s.target || 5;
  return { W, gw, C, rem, tgt, need: rem > 0 ? (tgt - C) / (rem / 100) : null, need5: rem > 0 ? (5 - C) / (rem / 100) : null, below: g.filter(x => x.min != null && x.grade < x.min), done: c.length > 0 && rem <= 0 };
}
function gradeText(s) {
  const r = gradeCalc(s), c = s.comps || [];
  if (!c.length) return 'Añade las partes de la evaluación (prácticas, parciales, final…) con su peso.';
  const out = [];
  if (Math.round(r.W) !== 100) out.push(`<span class="late">Los pesos suman ${fmtN(r.W)} %, no 100 %.</span>`);
  if (r.done) out.push(`Nota final: <b>${fmtN(r.C, 2)}</b>.`);
  else if (!r.gw) out.push(`Aún no hay notas. Para un ${fmtN(r.tgt)} necesitas una media de ${fmtN(r.tgt)} en todo.`);
  else {
    out.push(`Llevas <b>${fmtN(r.C, 2)}</b> puntos de 10 con el ${fmtN(r.gw)} % evaluado.`);
    out.push(r.need <= 0 ? `Ya tienes el ${fmtN(r.tgt)} asegurado.` : r.need > 10 ? `Con lo que queda ya no llegas a ${fmtN(r.tgt)}: lo máximo es un ${fmtN(r.C + r.rem / 10, 2)}.` : `Para un <b>${fmtN(r.tgt)}</b> necesitas un <b>${fmtN(r.need, 2)}</b> de media en lo que queda.`);
    if (r.tgt !== 5 && r.need5 > 0 && r.need5 <= 10) out.push(`Para aprobar te basta un ${fmtN(r.need5, 2)}.`);
  }
  if (r.below.length) out.push(`<span class="late">No llegas a la nota mínima en: ${r.below.map(x => esc(x.name)).join(', ')}.</span>`);
  return out.join(' ');
}
function vProg() {
  const st = set(), L = Lb(), tests = list('test').sort((a, b) => a.date.localeCompare(b.date)), wk = weakTopics();
  const last5 = tests.slice(-5), avg5 = last5.length ? last5.reduce((a, x) => a + score(x), 0) / last5.length : null;
  const prev5 = tests.slice(-10, -5), avgP = prev5.length ? prev5.reduce((a, x) => a + score(x), 0) / prev5.length : null;
  const best = tests.length ? Math.max(...tests.map(score)) : null;
  const bySub = {}; tests.forEach(x => { (bySub[x.subj || ''] ||= []).push(score(x)); });
  const testsH = `<section class="card"><div class="hd"><h2>Tests y simulacros</h2><button class="btn pri" data-a="addtest">Apuntar un test</button></div>
    ${tests.length ? `<div class="stat"><div><span class="mut sm">Media de los últimos 5</span><b>${fmtN(avg5, 2)}</b><span class="sm mut">${avgP != null ? (avg5 >= avgP ? '▲ ' : '▼ ') + fmtN(Math.abs(avg5 - avgP), 2) + ' frente a los 5 anteriores' : 'sobre 10'}</span></div><div><span class="mut sm">Mejor nota</span><b>${fmtN(best, 2)}</b></div><div><span class="mut sm">Tests hechos</span><b>${tests.length}</b></div></div>
    <div class="fig" id="tfig" role="img" aria-label="Evolución de las notas de los tests"><svg id="tchart"></svg></div>
    <div class="two" style="margin-top:16px"><div>${Object.entries(bySub).map(([k, v]) => { const a = v.reduce((x, y) => x + y, 0) / v.length; return `<div class="brow"><span>${k ? smark(k) : '<span class="mk" style="--c:#8a8fa8">Todo el temario</span>'}</span><div class="bar"><i style="width:${a * 10}%;background:${esc(sc(k))}"></i></div><span>${fmtN(a, 1)}</span></div>`; }).join('')}</div>
    <div>${tests.slice(-8).reverse().map(x => `<div class="li"><span class="tag">${fdate(x.date)}</span><span class="nm">${esc(x.title)}<br><span class="sm mut">${x.ok} bien · ${x.ko} mal · ${Math.max(0, x.n - x.ok - x.ko)} en blanco</span></span><b class="nota ${score(x) < 5 ? 'late' : ''}">${fmtN(score(x), 2)}</b><button class="btn s" data-a="edittest" data-id="${x.id}">Editar</button></div>`).join('')}${tests.length > 8 ? `<p class="sm mut">Y ${tests.length - 8} tests anteriores.</p>` : ''}</div></div>`
      : `<div class="empty">Apunta tus tests con aciertos, fallos y en blanco: la app calcula la nota con la penalización de tu examen y te enseña cómo vas.</div>`}</section>`;
  const subs = subjs(), closed = subs.filter(s => gradeCalc(s).done && (+s.credits || 0) > 0), cr = closed.reduce((a, s) => a + (+s.credits), 0);
  const gpa = cr ? closed.reduce((a, s) => a + gradeCalc(s).C * (+s.credits), 0) / cr : null;
  const gradesH = `<section class="card"><div class="hd"><h2>Notas</h2>${gpa != null ? `<span class="tag">Media: <b>${fmtN(gpa, 2)}</b> con ${closed.length} ${closed.length === 1 ? 'asignatura cerrada' : 'asignaturas cerradas'} (${fmtN(cr)} créditos)</span>` : ''}</div>
    <p class="sm mut">Apunta el peso de cada parte y las notas que vayas sacando: la app te dice cuánto necesitas en lo que queda.</p></section>
    <div class="grid two">${subs.map(s => `<section class="card"><div class="hd"><h3><span class="mk" style="--c:${esc(s.color)}">${esc(s.name)}</span></h3><span class="acts"><label class="inl" for="cr_${s.id}">Créditos<input id="cr_${s.id}" data-g="credits" data-sid="${s.id}" inputmode="decimal" value="${esc(s.credits ?? '')}"></label><label class="inl" for="tg_${s.id}">Quiero un<input id="tg_${s.id}" data-g="target" data-sid="${s.id}" inputmode="decimal" value="${esc(s.target ?? 5)}"></label></span></div>
      ${(s.comps || []).length ? `<div class="scroll"><table class="gt"><thead><tr><th>Parte</th><th>Peso %</th><th>Nota</th><th>Mínimo</th><th></th></tr></thead><tbody>${s.comps.map(c => `<tr><td><input data-gc="name" data-sid="${s.id}" data-cid="${c.id}" value="${esc(c.name)}" aria-label="Nombre de la parte"></td><td><input data-gc="weight" data-sid="${s.id}" data-cid="${c.id}" inputmode="decimal" value="${esc(c.weight ?? '')}" aria-label="Peso de ${esc(c.name)}"></td><td><input data-gc="grade" data-sid="${s.id}" data-cid="${c.id}" inputmode="decimal" value="${c.grade == null ? '' : esc(String(c.grade).replace('.', ','))}" placeholder="—" aria-label="Nota de ${esc(c.name)}"></td><td><input data-gc="min" data-sid="${s.id}" data-cid="${c.id}" inputmode="decimal" value="${c.min == null ? '' : esc(String(c.min).replace('.', ','))}" placeholder="—" aria-label="Nota mínima de ${esc(c.name)}"></td><td><button class="btn s" data-a="gcdel" data-id="${s.id}:${c.id}" aria-label="Quitar ${esc(c.name)}">Quitar</button></td></tr>`).join('')}</tbody></table></div>` : ''}
      <p class="sm" style="margin:10px 0">${gradeText(s)}</p><button class="btn s" data-a="gcadd" data-id="${s.id}">Añadir parte</button></section>`).join('') || `<div class="empty">Añade tus ${L.SS.toLowerCase()} en Temario.</div>`}</div>`;
  const weakH = `<section class="card"><h2>Temas flojos</h2><p class="sm mut" style="margin:6px 0 10px">Los que más te han costado en los repasos o con nota baja en sus tests. Dales prioridad.</p>
    ${wk.length ? wk.slice(0, 12).map(x => { const ts = testsOf(x.id); return `<div class="li"><span class="nm"><b>${esc(tname(x))}</b><br><span class="sm">${smark(x.subj)}</span> <span class="tag">${x.hard ? 'Te costó ' + x.hard + (x.hard === 1 ? ' vez' : ' veces') : ''}${ts.length ? (x.hard ? ' · ' : '') + 'media en tests ' + fmtN(ts.reduce((a, y) => a + score(y), 0) / ts.length, 1) : ''}</span></span><span class="acts"><button class="btn s" data-a="startt" data-id="${x.id}">Estudiarlo ahora</button><button class="btn s" data-a="cards" data-id="${x.id}">Tarjetas</button></span></div>`; }).join('') : '<div class="empty">Ningún tema flojo por ahora.</div>'}</section>`;
  return st.mode === 'opo' ? testsH + weakH : gradesH + testsH + weakH;
}
const RO = new ResizeObserver(() => drawTests());
function drawTests() {
  const f = $('#tfig'), s = $('#tchart'); if (!f || !s) return;
  const W = f.clientWidth, H = f.clientHeight, tests = list('test').sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
  if (!W || !tests.length) return;
  const ml = 34, mr = 16, mt = 16, mb = 30, iw = W - ml - mr, ih = H - mt - mb;
  const x = i => ml + (tests.length === 1 ? iw / 2 : i / (tests.length - 1) * iw), y = v => mt + ih - v / 10 * ih;
  const pts = tests.map((t, i) => [x(i), y(score(t))]);
  const step = Math.max(1, Math.ceil(tests.length / (W < 520 ? 3 : 6)));
  s.innerHTML = [0, 5, 10].map(v => `<line x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}" class="${v === 5 ? 'g5' : 'gl'}"/><text x="${ml - 8}" y="${y(v) + 4}" text-anchor="end" class="ax">${v}</text>`).join('')
    + `<polyline points="${pts.map(p => p.join(',')).join(' ')}" class="ln"/>`
    + pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 6 : 4}" class="${score(tests[i]) < 5 ? 'pt lo' : 'pt'}"><title>${esc(tests[i].title)}: ${fmtN(score(tests[i]), 2)}</title></circle>`).join('')
    + tests.map((t, i) => (i % step === 0 || i === tests.length - 1) && !(i !== tests.length - 1 && tests.length - 1 - i < step) ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="ax">${fdate(t.date)}</text>` : '').join('')
    + `<text x="${Math.min(pts.at(-1)[0], W - mr - 4)}" y="${Math.max(pts.at(-1)[1] - 12, mt + 10)}" text-anchor="end" class="lv">${fmtN(score(tests.at(-1)), 2)}</text>`;
}

function vAj() {
  const st = set(), p = P.cur.p, cloud = B.kind === 'cloud', pk = hasPasskey(p.id);
  const nperm = 'Notification' in window ? Notification.permission : 'unsupported';
  return `<div class="two"><section class="card"><h2>Tu estudio</h2>
    <div class="grid" style="margin-top:14px;gap:14px">
      <div><div class="sm" style="font-weight:600;margin-bottom:4px">Estudias para</div><span class="seg"><button data-a="mode" data-id="uni" aria-pressed="${st.mode === 'uni'}">La universidad</button><button data-a="mode" data-id="opo" aria-pressed="${st.mode === 'opo'}">Una oposición</button></span></div>
      <label for="s_goal">Objetivo semanal (horas)<input id="s_goal" data-s="goal" type="number" min="1" max="100" value="${st.goal}"></label>
      <div class="ff"><label for="s_focus">Pomodoro: minutos de estudio<input id="s_focus" data-s="focus" type="number" min="5" max="120" value="${st.focus}"></label><label for="s_brk">Descanso corto (min)<input id="s_brk" data-s="brk" type="number" min="1" max="60" value="${st.brk}"></label></div>
      <div class="ff"><label for="s_long">Descanso largo (min)<input id="s_long" data-s="longBrk" type="number" min="1" max="90" value="${st.longBrk}"></label><label for="s_every">Descanso largo cada (pomodoros)<input id="s_every" data-s="every" type="number" min="2" max="10" value="${st.every}"></label></div>
      <div><div class="sm" style="font-weight:600;margin-bottom:4px">Avisos</div>${nperm === 'unsupported' ? '<p class="sm mut">Este navegador no permite avisos.</p>' : st.notify && nperm === 'granted' ? '<p class="sm">Te avisaremos cuando termine un pomodoro o un descanso, aunque estés en otra app. <button class="lnk" data-a="notifoff">Desactivar</button></p>' : nperm === 'denied' ? '<p class="sm mut">Los avisos están bloqueados para esta web en los ajustes del navegador.</p>' : '<button class="btn s" data-a="notifon">Avisarme al terminar cada pomodoro</button>'}
      <p class="sm mut" style="margin-top:6px">Para recordatorios de exámenes y sesiones, pasa el plan a tu calendario: lleva sus avisos incluidos.</p></div>
    </div></section>
  <section class="card"><h2>Tu perfil y seguridad</h2><p class="mut" style="margin:8px 0 14px">Has entrado como <b>${esc(p.name)}</b>. Tus datos van cifrados con tu PIN${cloud ? ' y solo tu cuenta puede leerlos' : ' y se guardan solo en este dispositivo'}.</p>
    <div class="grid" style="gap:14px">
      <div><div class="sm" style="font-weight:600;margin-bottom:6px">Entrar con huella o Face ID en este dispositivo</div><div id="pkzone">${pk ? '<p class="sm">Activado. <button class="lnk" data-a="pkoff">Desactivar</button></p>' : '<button class="btn s" data-a="pkon">Activar</button>'}</div><p class="sm mut" style="margin-top:6px">Actívala solo en tu propio móvil: puede entrar cualquier huella o cara que esté guardada en él.</p></div>
      ${cloud && G ? `<div><div class="sm" style="font-weight:600;margin-bottom:6px">Tu grupo: ${esc(G)}</div><button class="btn s" data-a="invite">Copiar enlace de invitación</button><p class="sm mut" style="margin-top:6px">Con el enlace se entra en el grupo y se puede crear un perfil. Pásaselo solo a quien quieras invitar.</p></div>` : ''}
      <label for="s_lock">Cerrar sesión si no uso la app durante<select id="s_lock" data-s="lockMin">${[[5, '5 minutos'], [10, '10 minutos'], [15, '15 minutos'], [30, '30 minutos'], [0, 'Nunca']].map(o => `<option value="${o[0]}" ${+st.lockMin === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label>
      <p class="sm mut" style="margin-top:-8px">Mientras el temporizador está en marcha no se cierra, salvo tras 3 horas sin tocar nada. «Salir» cierra también tu cuenta en este navegador.</p>
      <div class="acts"><button class="btn" data-a="chpin">Cambiar PIN</button><button class="btn" data-a="lock">Salir</button><button class="btn del" data-a="delprof">Borrar mi perfil</button></div>
    </div></section></div>
  <section class="card"><h2>Copias y calendario</h2><p class="mut" style="margin:8px 0 12px">${st.lastBackup ? 'Última copia: ' + fdate(st.lastBackup) + '.' : 'Aún no has hecho ninguna copia.'} La copia es un archivo con todos tus datos sin cifrar: guárdalo en un sitio privado. Si olvidas el PIN, es lo único que te permite recuperarlos en un perfil nuevo.</p>
    <div class="acts"><button class="btn pri" data-a="backup">Descargar copia de seguridad</button><label class="btn file" for="impf">Restaurar una copia<input id="impf" type="file" accept=".json,application/json"></label><button class="btn" data-a="ics">Pasar el plan a tu calendario (.ics)</button></div>
    <p class="sm mut" style="margin-top:10px">El archivo .ics añade a Google Calendar, Outlook o el calendario del móvil tus exámenes, fechas, tareas, sesiones planificadas y horario semanal, con avisos: el día antes de cada examen y 15 minutos antes de cada sesión.</p>
    <details style="margin-top:14px"><summary>Más opciones</summary><div class="acts" style="margin-top:10px"><button class="btn del" data-a="wipe">Borrar todos mis datos</button></div></details></section>`;
}

/* ---------- tarjetas de memoria ---------- */
const FC = { q: [], i: 0, show: false, ok: 0, ko: 0, again: new Set() };
function openStudy(ids) {
  if (!ids.length) { toast('No hay tarjetas para repasar'); return; }
  Object.assign(FC, { q: ids, i: 0, show: false, ok: 0, ko: 0, again: new Set() });
  const d = $('#study'); paintStudy(); if (!d.open) d.showModal();
}
function paintStudy() {
  const d = $('#study'), c = S.docs[FC.q[FC.i]];
  if (!c) { d.innerHTML = `<div class="sdy"><h2>¡Hecho!</h2><p class="big">${FC.ok}<span class="mut sm"> de ${FC.ok + FC.ko} a la primera</span></p><p class="mut">Las que no sabías vuelven mañana.</p><div class="acts"><span class="sp"></span><button class="btn pri" data-a="fcclose">Cerrar</button></div></div>`; return; }
  const tp = S.docs[c.topic];
  d.innerHTML = `<div class="sdy"><div class="hd"><span class="tag">${FC.i + 1} de ${FC.q.length}${tp ? ' · ' + esc(tname(tp)) : ''}</span><button class="btn s" data-a="fcclose">Salir</button></div>
    <div class="fcard"><p class="fq">${esc(c.q)}</p>${FC.show ? `<hr><p class="fa">${esc(c.a)}</p>` : ''}</div>
    <div class="acts">${FC.show ? '<button class="btn" data-a="fcko" style="flex:1">No la sabía</button><button class="btn hl" data-a="fcok" style="flex:1">La sabía</button>' : '<button class="btn pri" data-a="fcshow" style="flex:1">Ver respuesta</button>'}</div></div>`;
}
function cardsDialog(tid) {
  const t = S.docs[tid]; if (!t) return;
  const cs = list('card').filter(c => c.topic === tid), d = $('#dlg');
  d.onclose = null;
  d.innerHTML = `<form id="fcards" data-tid="${tid}"><h3>Tarjetas · ${esc(tname(t))}</h3>
    ${cs.length ? `<div class="clist">${cs.map(c => `<div class="li"><span class="nm"><b>${esc(c.q)}</b><br><span class="sm mut">${esc(c.a)}</span></span><button type="button" class="btn s del" data-a="carddel" data-id="${c.id}">Borrar</button></div>`).join('')}</div>` : '<p class="mut">Escribe preguntas cortas con su respuesta. Se repasan con el mismo sistema que los temas.</p>'}
    <label for="c_q">Pregunta<textarea id="c_q" style="min-height:70px"></textarea></label>
    <label for="c_a">Respuesta<textarea id="c_a" style="min-height:70px"></textarea></label>
    <details><summary>Pegar varias de golpe</summary><label for="c_bulk" style="margin-top:8px">Una por línea: pregunta | respuesta<textarea id="c_bulk" placeholder="¿Capital de Francia? | París"></textarea></label></details>
    <div class="acts">${cs.length ? `<button type="button" class="btn hl" data-a="studyt" data-id="${tid}">Repasar estas ${cs.length}</button>` : ''}<span class="sp"></span><button type="button" class="btn" data-a="dlgclose">Cerrar</button><button class="btn pri">Añadir</button></div></form>`;
  if (!d.open) d.showModal();
  $('#c_q').focus();
}

/* ---------- plan automático ---------- */
async function genPlan(exId) {
  const ex = S.docs[exId]; if (!ex) return;
  const t = today(), days = diffD(t, ex.date), tp = topics(ex.subj || undefined).filter(x => x.status < 2);
  if (days < 2) { toast('Queda muy poco para el examen: repasa lo que tengas.'); return; }
  if (!tp.length) { toast('No quedan temas sin estudiar para este examen.'); return; }
  const r = await ask({ title: 'Plan hasta «' + ex.name + '»', text: `Quedan ${days} días y ${tp.length} temas por estudiar. La app los reparte en tu calendario como sesiones de estudio.`, ok: 'Ver el reparto', fields: [
    { k: 'start', label: 'Empezar el', type: 'date', value: addD(t, 1), req: 1 },
    { k: 'rev', label: 'Días de repaso general antes del examen', type: 'number', value: Math.min(7, Math.max(1, Math.round(days * .15))), min: 0 },
    { k: 'rest', label: 'Días de descanso', type: 'select', options: [['', 'Ninguno'], ['6', 'Domingos'], ['56', 'Sábados y domingos']], value: '6' },
    { k: 'time', label: 'Hora', type: 'time', value: '17:00' },
    { k: 'min', label: 'Tiempo de estudio por día (minutos)', type: 'number', value: 120, min: 15 }] });
  if (!r || r === 'del') return;
  const rev = Math.max(0, Math.round(r.rev || 0)), endStudy = addD(ex.date, -rev), rest = r.rest || '';
  const sd = []; for (let d = r.start || addD(t, 1); d < endStudy; d = addD(d, 1)) if (!rest.includes(String(dow(d)))) sd.push(d);
  const rd = []; for (let d = endStudy; d < ex.date; d = addD(d, 1)) if (d >= (r.start || t)) rd.push(d);
  if (!sd.length) { toast('No quedan días de estudio con esas opciones.'); return; }
  const groups = sd.map(() => []); tp.forEach((x, i) => groups[Math.floor(i * sd.length / tp.length)].push(x));
  const used = groups.filter(g => g.length).length, maxPer = Math.max(...groups.map(g => g.length));
  const ok = await ask({ title: '¿Guardar el plan?', ok: 'Guardar en el calendario', text: `${tp.length} temas en ${used} días de estudio (${maxPer > 1 ? 'hasta ' + maxPer + ' temas por día' : 'un tema por día' + (sd.length > tp.length ? ', con días libres entre medias' : '')}) y ${rd.length} días de repaso general, del ${fdate(sd[0])} al ${fdate(addD(ex.date, -1))}. Si ya había un plan para este examen, se sustituye.` });
  if (!ok || ok === 'del') return;
  list('event').filter(e => e.plan === exId && e.date >= t).forEach(e => { delete S.docs[e.id]; persist(e.id, null); });
  // Un día con temas de varias asignaturas se parte en una sesión por asignatura, una detrás de otra
  const toM = h => { const [a, b] = String(h).split(':').map(Number); return a * 60 + b; }, fromM = m => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
  groups.forEach((g, i) => {
    if (!g.length) return; const by = {}; g.forEach(x => (by[x.subj || ''] ||= []).push(x));
    let at = toM(r.time || '17:00'); const tot = r.min || 120, parts = Object.values(by);
    parts.forEach(pt => {
      const mins = parts.length === 1 ? tot : Math.max(15, Math.round(tot * pt.length / g.length / 5) * 5);
      const o = { id: rid(), kind: 'event', type: 'estudio', plan: exId, date: sd[i], time: fromM(at), min: mins, subj: pt[0].subj, topics: pt.map(x => x.id), title: (pt.length > 1 ? 'Temas ' : 'Tema ') + pt.map(x => x.num ?? x.name).join(', ') + (pt.length === 1 ? ': ' + pt[0].name : '') };
      S.docs[o.id] = o; persist(o.id, o); at += mins;
    });
  });
  rd.forEach(d => { const o = { id: rid(), kind: 'event', type: 'estudio', plan: exId, date: d, time: r.time || '17:00', min: r.min || 120, subj: ex.subj || '', title: 'Repaso general: ' + ex.name }; S.docs[o.id] = o; persist(o.id, o); });
  S.sel = sd[0]; S.calM = sd[0].slice(0, 7); location.hash = 'calendario'; render(true); toast('Plan guardado en el calendario');
}

/* ---------- exportar ---------- */
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function icsText() {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Plan de estudio//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Plan de estudio'];
  const now = new Date(), stamp = now.getUTCFullYear() + pad(now.getUTCMonth() + 1) + pad(now.getUTCDate()) + 'T' + pad(now.getUTCHours()) + pad(now.getUTCMinutes()) + '00Z';
  const dd = d => d.replace(/-/g, ''), tt = (d, t) => dd(d) + 'T' + t.replace(':', '') + '00';
  const endOf = (d, t, min) => { const x = pd(d); const [h, m] = t.split(':').map(Number); x.setHours(h, m + (min || 60)); return ymd(x).replace(/-/g, '') + 'T' + pad(x.getHours()) + pad(x.getMinutes()) + '00'; };
  const tx = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const ev = (id, sum, d, t, min, { rrule, alarms = [], desc, skip = [] } = {}) => {
    L.push('BEGIN:VEVENT', 'UID:' + id + '@plan-estudio', 'DTSTAMP:' + stamp,
      t ? 'DTSTART:' + tt(d, t) : 'DTSTART;VALUE=DATE:' + dd(d), t ? 'DTEND:' + endOf(d, t, min) : 'DTEND;VALUE=DATE:' + dd(addD(d, 1)), 'SUMMARY:' + tx(sum));
    if (desc) L.push('DESCRIPTION:' + tx(desc)); if (rrule) L.push('RRULE:' + rrule);
    if (rrule && skip.length) L.push(t ? 'EXDATE:' + skip.map(x => tt(x, t)).join(',') : 'EXDATE;VALUE=DATE:' + skip.map(dd).join(','));
    alarms.forEach(a => L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + tx(sum), 'TRIGGER:' + a, 'END:VALARM'));
    L.push('END:VEVENT');
  };
  const t = today();
  list('exam').filter(e => e.date >= t).forEach(e => ev(e.id, 'Examen: ' + e.name, e.date, e.time, 120, { alarms: ['-P1D', '-P7D'], desc: e.subj ? sname(e.subj) : '' }));
  list('event').filter(e => e.date >= t || (e.repeat === 'weekly' && (!e.until || e.until >= t))).forEach(e => ev(e.id, e.type === 'estudio' ? 'Estudiar: ' + (e.title || sname(e.subj)) : e.title, e.date, e.time, e.type === 'estudio' ? e.min : 60,
    // Sin hora es un evento de día entero: su final de repetición va también como día (si no, Google o Apple lo rechazan)
    { rrule: e.repeat === 'weekly' ? 'FREQ=WEEKLY' + (e.until ? ';UNTIL=' + dd(e.until) + (e.time ? 'T235959' : '') : '') : '', skip: e.skip || [], alarms: e.type === 'estudio' ? (e.time ? ['-PT15M'] : []) : ['-P1D'], desc: [e.note || (e.subj ? sname(e.subj) : ''), ...(e.repeat ? [] : goalsEv(e.id, e.date).map(g => (g.done ? '✓ ' : '□ ') + g.text))].filter(Boolean).join('\n') }));
  list('task').filter(x => !x.done && x.due && x.due >= t).forEach(x => ev(x.id, 'Tarea: ' + x.text, x.due, '', 0, { alarms: ['-PT15H'] }));
  list('block').forEach(b => { const first = addD(t, (+b.day - dow(t) + 7) % 7); ev(b.id, 'Estudio: ' + sname(b.subj), first, b.start, b.min, { rrule: 'FREQ=WEEKLY', alarms: ['-PT10M'], desc: b.note || 'Horario semanal' }); });
  L.push('END:VCALENDAR');
  // Las líneas no pueden pasar de 75 bytes (una letra con tilde ocupa 2)
  const te = new TextEncoder(), fold = l => { let out = '', n = 0; for (const ch of l) { const b = te.encode(ch).length; if (n + b > 75) { out += '\r\n '; n = 1; } out += ch; n += b; } return out; };
  return L.map(fold).join('\r\n') + '\r\n';
}
function importDocs(text) {
  let d; try { d = JSON.parse(text); } catch { toast('Ese archivo no es una copia válida'); return; }
  const docs = (Array.isArray(d) ? d : d?.docs) || [];
  const good = (Array.isArray(docs) ? docs : []).slice(0, 20000).map(cleanDoc).filter(Boolean), bad = docs.length - good.length;
  if (!good.length) { toast('No hay nada que importar'); return; }
  S.demo = false; good.forEach(o => { S.docs[o.id] = o; persist(o.id, o); }); render(true);
  toast(good.length + ' elementos restaurados' + (bad > 0 ? ` (${bad} no válidos se han descartado)` : ''));
}

/* ---------- dictar el plan ---------- */
let REC = null;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function micStart() {
  const ta = $('#f_txt'), b = $('#micb'), st = $('#micst'); if (!ta || !b) return;
  if (REC) { REC.stop(); return; }
  // En Android, el modo continuo repite frases: allí se dicta frase a frase
  const r = new SR(), cont = !/Android/i.test(navigator.userAgent);
  r.lang = 'es-ES'; r.continuous = cont; r.interimResults = true;
  let base = ta.value.trim(), err = false; base = base ? base + (/[.!?]$/.test(base) ? ' ' : '. ') : '';
  r.onresult = e => {
    let tmp = '';
    for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i], tx = x[0].transcript.trim(); if (!tx) continue; if (x.isFinal) base += tx.charAt(0).toUpperCase() + tx.slice(1) + '. '; else tmp += tx + ' '; }
    ta.value = base + tmp;
  };
  r.onerror = e => { err = true; st.textContent = { 'not-allowed': 'El navegador no deja usar el micrófono. Dale permiso en los ajustes del sitio o escribe el plan.', 'service-not-allowed': 'Este navegador no deja dictar aquí. Usa el micrófono del teclado del móvil.', 'no-speech': 'No te he oído. Toca el micrófono y habla cerca.', network: 'Para dictar hace falta conexión. Puedes escribirlo.', 'audio-capture': 'No se encuentra ningún micrófono.' }[e.error] || 'El dictado se ha cortado. Prueba otra vez.'; };
  r.onend = () => { REC = null; b.classList.remove('on'); b.lastChild.textContent = ' Hablar'; ta.value = ta.value.trim(); if (!err) st.textContent = cont ? '' : 'Toca otra vez para seguir dictando.'; };
  try { r.start(); } catch { st.textContent = 'No se ha podido empezar a dictar.'; return; }
  REC = r; b.classList.add('on'); b.lastChild.textContent = ' Parar'; st.textContent = 'Te escucho… di tu plan con calma. Toca «Parar» al terminar.';
}
const DIAC = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
function dictLabel(x) {
  const d = DIAC[dow(x.date)] + ' ' + fdate(x.date), sj = x.subj ? sname(x.subj) : '', rep = x.repeat ? ' · cada semana' : '';
  if (x.k === 'estudio') return `<b>${d} · ${x.time}–${hm((toM(x.time) + x.min) % 1440)}</b> ${esc([sj, x.title].filter(Boolean).join(': ') || 'Estudio')}${rep}${x.goals.length ? `<br><span class="sm mut">Objetivos: ${esc(x.goals.join(' · '))}</span>` : ''}`;
  if (x.k === 'goal') return x.scope === 'week' ? `<b>Objetivo de la semana</b> del ${fdate(x.date)}: ${esc(x.title)}` : `<b>Objetivo · ${d}</b>: ${esc(x.title)}`;
  if (x.k === 'exam') return `<b>Examen · ${d}${x.time ? ' ' + x.time : ''}</b>: ${esc(x.title)}${sj && !norm(x.title).includes(norm(sj).slice(0, 5)) ? ' (' + esc(sj) + ')' : ''}`;
  if (x.k === 'task') return `<b>Tarea para el ${d}</b>: ${esc(x.title)}`;
  return `<b>${d}${x.time ? ' · ' + x.time : ''}</b> ${esc(x.title)}${rep}`;
}
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function saveParsed(items) {
  const now = Date.now(), n = { s: 0, g: 0, o: 0 };
  const add = o => { S.docs[o.id] = o; persist(o.id, o); };
  items.forEach((x, i) => {
    x = { ...x, title: String(x.title || '').slice(0, 200), goals: (x.goals || []).map(g => String(g).slice(0, 300)) };
    if (x.k === 'estudio') {
      const id = rid(); add({ id, kind: 'event', type: 'estudio', title: x.title, date: x.date, time: x.time, min: x.min, subj: x.subj, topics: x.topics || [], repeat: x.repeat ? 'weekly' : '', until: '', plan: '', note: '', skip: [] }); n.s++;
      x.goals.forEach((g, j) => { add({ id: rid(), kind: 'goal', text: g, date: x.date, scope: 'day', done: false, ev: id, subj: x.subj, ts: now + i * 50 + j }); n.g++; });
    } else if (x.k === 'goal') { add({ id: rid(), kind: 'goal', text: x.title, date: x.date, scope: x.scope, done: false, ev: '', subj: x.subj || '', ts: now + i * 50 }); n.g++; }
    else if (x.k === 'exam') { add({ id: rid(), kind: 'exam', name: x.title, date: x.date, time: x.time || '', subj: x.subj || '' }); n.o++; }
    else if (x.k === 'task') { add({ id: rid(), kind: 'task', text: x.title, due: x.date, subj: x.subj || '', done: false }); n.o++; }
    else { add({ id: rid(), kind: 'event', type: 'fecha', title: x.title, date: x.date, time: x.time || '', min: x.min || 60, subj: '', repeat: x.repeat ? 'weekly' : '', until: '', plan: '', note: '', topics: [], skip: [] }); n.o++; }
  });
  // Se abre en lo primero con hora que se ha planificado (al dictar «el lunes…» un viernes, es la semana que viene)
  const ds = [...new Set(items.map(x => x.date))].sort(), dt = [...new Set(items.filter(x => x.k !== 'goal' && x.k !== 'task').map(x => x.date))].sort();
  S.sel = dt.find(d => d >= today()) || ds.find(d => d >= today()) || ds[0]; S.calM = S.sel.slice(0, 7); S.calV = ds.length > 1 && S.calV === 'dia' ? 'semana' : S.calV === 'mes' ? 'semana' : S.calV; S.tgTop = null;
  if (location.hash !== '#calendario') location.hash = 'calendario'; else render(true);
  toast('Guardado: ' + [n.s && n.s + (n.s === 1 ? ' sesión' : ' sesiones'), n.g && n.g + (n.g === 1 ? ' objetivo' : ' objetivos'), n.o && n.o + (n.o === 1 ? ' fecha' : ' fechas')].filter(Boolean).join(', '));
}

/* ---------- acciones ---------- */
const findP = id => P.list.find(p => p.id === id);
const related = id => Object.values(S.docs).filter(o => o.subj === id && ['sess', 'exam', 'task', 'block', 'event', 'test', 'goal'].includes(o.kind));
const A = {
  pick: id => { LK.pick = findP(id); LK.mode = 'pin'; renderLock(); },
  unpick: () => { LK.pick = null; LK.mode = 'list'; renderLock(); },
  newprof: () => { LK.mode = 'new'; renderLock(); },
  pkin: pkUnlock,
  lock: () => lock('', true),
  // Cambiar de grupo: el código anterior se guarda hasta que se entra en otro, por si se quiere volver
  nogrp() { try { P.unsubP?.(); } catch {} P.unsubP = null; clearTimeout(slowP); LK.prevG = G; G = null; LK.gtry = ''; P.list = []; renderLock(); },
  backgrp() { if (LK.prevG) useGroup(LK.prevG); },
  upd: () => location.reload(),
  async invite() {
    const url = location.origin + location.pathname + '#g=' + encodeURIComponent(G);
    try { await navigator.clipboard.writeText(url); toast('Enlace copiado. Pásaselo solo a quien quieras invitar.'); }
    catch { await ask({ title: 'Enlace de invitación', text: 'Cópialo y pásaselo a quien quieras invitar.', fields: [{ k: 'u', label: 'Enlace', value: url }], ok: 'Cerrar' }); }
  },
  go: id => { location.hash = id; },
  demo: m => { S.docs = demo(m); S.touched = false; render(true); },
  async fresh() {
    if (S.touched) { const c = await ask({ title: '¿Empezar de cero?', text: 'Lo que has probado en el ejemplo (sesiones, cambios…) no se guardará.', ok: 'Empezar de cero' }); if (!c) return; }
    const m = set().mode; S.demo = false; S.docs = {}; putSet({ ...DEF, mode: m, goal: m === 'opo' ? 30 : 20, created: today() });
    T.subj = ''; T.topic = ''; T.lastSess = null; saveT(); location.hash = 'temario'; toast('Perfil listo. Empieza creando tus ' + Lb().SS.toLowerCase() + '.');
  },
  keep: () => { S.demo = false; S.docs.settings = { ...set(), id: 'settings', kind: 'settings', created: today() }; Object.values(S.docs).forEach(o => persist(o.id, o)); render(true); toast('Ejemplo guardado. Edítalo a tu gusto.'); },
  preset: id => { if (T.run) { toast('Pausa o termina la sesión para cambiar el modo'); return; } T.preset = id; T.left = null; T.phase = 'focus'; saveT(); render(true); },
  tgo: () => { T.run ? tPause() : tStart(); },
  tstop: tFinish,
  startb(id) {
    const b = S.docs[id]; if (!b) return; if (T.run) { toast('Ya tienes una sesión en marcha'); return; }
    T.subj = b.subj || ''; T.topic = b.topics?.length === 1 ? b.topics[0] : ''; T.ev = id; T.evDay = today(); T.phase = 'focus'; T.left = null; T.acc = 0; saveT();
    location.hash = 'hoy'; render(true); tStart(); scrollTo({ top: 0, behavior: 'smooth' });
  },
  startt(id) { const x = S.docs[id]; if (!x) return; if (T.run) { toast('Ya tienes una sesión en marcha'); return; } T.subj = x.subj; T.topic = x.id; T.ev = ''; T.phase = 'focus'; T.left = null; T.acc = 0; saveT(); location.hash = 'hoy'; render(true); tStart(); scrollTo({ top: 0 }); },
  async sessnote(id) { const s = S.docs[id]; if (!s) return; const r = await ask({ title: '¿Qué has hecho?', fields: [{ k: 'note', label: 'Nota de la sesión', value: s.note || '', ph: 'Ejercicios 3 a 7, esquema del tema…' }] }); if (r && r !== 'del') put({ ...s, note: r.note }); },
  rev(id) {
    const x = S.docs[id]; if (!x) return; const t = today();
    if ((x.status || 0) < 2) { put({ ...x, status: 2, step: 0, reviews: 0, last: t, next: addD(t, 1) }); toast('Estudiado. Primer repaso: mañana'); }
    else { const step = Math.min((x.step || 0) + 1, INT.length - 1), rv = (x.reviews || 0) + 1; put({ ...x, status: rv >= 3 ? 3 : x.status, step, reviews: rv, last: t, next: addD(t, INT[step]) }); toast('Siguiente repaso en ' + INT[step] + ' días'); }
  },
  hard(id) { const x = S.docs[id]; if (!x) return; const t = today(); put({ ...x, status: 2, step: 0, reviews: (x.reviews || 0) + 1, hard: (x.hard || 0) + 1, last: t, next: addD(t, 1) }); toast('Lo repasas otra vez mañana'); },
  cyc(id) {
    const x = S.docs[id]; if (!x) return; const s = ((x.status || 0) + 1) % 4, t = today();
    put({ ...x, status: s, ...(s < 2 ? { next: null, step: 0 } : s === 2 && !x.next ? { next: addD(t, 1), step: 0, last: t } : s === 3 ? { next: addD(t, 14), step: Math.max(x.step || 0, 3), last: t } : {}) });
  },
  task(id) { const x = S.docs[id]; if (x) put({ ...x, done: !x.done }); },
  sel(d) { S.sel = d; if (d.slice(0, 7) !== S.calM) S.calM = d.slice(0, 7); render(true); },
  calv(v) { if (!CALV.includes(v)) return; S.calV = v; lsSet('pde-calv', v); S.tgTop = null; if (v === 'mes') S.calM = S.sel.slice(0, 7); render(true); },
  calnav(n) {
    if (S.calV === 'mes') return A.mon(n);
    S.sel = +n === 0 ? today() : addD(S.sel, (+n) * (S.calV === 'semana' ? 7 : 1)); S.calM = S.sel.slice(0, 7); render(true);
  },
  seld(d) { S.sel = d; S.calM = d.slice(0, 7); if (S.calV === 'semana') S.calV = 'dia'; render(true); },
  // Un hueco vacío de la rejilla: sesión de estudio a esa media hora
  slot(d, el, ev) {
    const h0 = +el.dataset.h0, h1 = +el.dataset.h1, r = el.getBoundingClientRect(), y = (ev?.clientY ?? r.top) - r.top;
    const m = Math.max(h0 * 60, Math.min(h1 * 60 - 30, h0 * 60 + Math.floor(y / r.height * (h1 - h0) * 2) * 30));
    S.sel = d; A.editev(null, 'estudio', { date: d, time: hm(m) });
  },
  mon(n) { if (+n === 0) { S.calM = today().slice(0, 7); S.sel = today(); } else { const [y, m] = S.calM.split('-').map(Number); S.calM = ymd(new Date(y, m - 1 + (+n), 1)).slice(0, 7); S.sel = S.calM === today().slice(0, 7) ? today() : S.calM + '-01'; } render(true); },
  blocks() { S.showBlocks = !S.showBlocks; lsSet('pde-bloques', S.showBlocks ? '1' : '0'); render(true); },
  mode: m => putSet({ mode: m }),
  async addsubj() {
    const L = Lb(), used = subjs().map(s => s.color), free = COLS.find(c => !used.includes(c[0])) || COLS[0];
    const r = await ask({ title: L.nS, fields: [{ k: 'name', label: 'Nombre', req: 1, ph: set().mode === 'opo' ? 'Bloque I · Derecho constitucional' : 'Estadística II' }, { k: 'color', label: 'Color', type: 'select', options: COLS, value: free[0] }, { k: 'topics', label: 'Temas (opcional, uno por línea)', type: 'textarea', ph: 'Pega aquí el índice del temario' }] });
    if (!r || r === 'del' || !r.name) return; const id = rid(); put({ id, kind: 'subj', name: r.name, color: r.color, order: subjs().length, credits: null, target: 5, comps: [] }); addTopicLines(id, r.topics);
  },
  async editsubj(id) {
    const s = S.docs[id]; if (!s) return; const L = Lb();
    const r = await ask({ title: 'Editar ' + L.s, fields: [{ k: 'name', label: 'Nombre', req: 1, value: s.name }, { k: 'color', label: 'Color', type: 'select', options: COLS, value: s.color }], danger: 'Borrar' });
    if (r === 'del') {
      const tp = topics(id), rel = related(id), others = subjs().filter(x => x.id !== id);
      const c = await ask({ title: '¿Borrar «' + s.name + '»?', text: `Se borran sus ${tp.length} temas y sus tarjetas.`, ok: 'Borrar', fields: rel.length ? [{ k: 'rest', label: `Qué hacer con sus ${rel.length} sesiones, exámenes, tareas, tests, bloques y objetivos`, type: 'select', options: [['none', 'Dejarlos sin ' + L.s], ...others.map(o => ['mv:' + o.id, 'Pasarlos a ' + o.name]), ['del', 'Borrarlos también']], value: 'none' }] : [] });
      if (!c || c === 'del') return;
      const mode = c.rest || 'none';
      rel.forEach(o => { if (mode === 'del') { delete S.docs[o.id]; persist(o.id, null); } else { const n = { ...o, subj: mode.startsWith('mv:') ? mode.slice(3) : '' }; S.docs[o.id] = n; persist(o.id, n); } });
      [...tp.map(t => t.id), ...list('card').filter(x => x.subj === id || tp.some(t => t.id === x.topic)).map(x => x.id)].forEach(i => { delete S.docs[i]; persist(i, null); });
      if (T.subj === id) { T.subj = ''; T.topic = ''; saveT(); }
      del(id); return;
    }
    if (r) put({ ...s, name: r.name || s.name, color: r.color });
  },
  async addtopics(id) { const r = await ask({ title: 'Añadir temas a ' + sname(id), fields: [{ k: 'lines', label: 'Un tema por línea', type: 'textarea', ph: 'Introducción\nTema 2. …' }], ok: 'Añadir' }); if (r && r !== 'del') addTopicLines(id, r.lines); },
  async edittopic(id) {
    const x = S.docs[id]; if (!x) return;
    const r = await ask({ title: 'Editar tema', fields: [{ k: 'num', label: 'Número', type: 'number', value: x.num ?? '' }, { k: 'name', label: 'Título', req: 1, value: x.name }, { k: 'subj', label: Lb().S, type: 'select', options: sOpts(), value: x.subj }, { k: 'status', label: 'Estado', type: 'select', options: ST.map((s, i) => [i, s]), value: x.status || 0 }, { k: 'next', label: 'Próximo repaso', type: 'date', value: x.next || '' }, { k: 'note', label: 'Notas', type: 'textarea', value: x.note || '' }], danger: 'Borrar tema' });
    if (r === 'del') { list('card').filter(c => c.topic === id).forEach(c => { delete S.docs[c.id]; persist(c.id, null); }); del(id); return; }
    if (r) put({ ...x, num: r.num || null, name: r.name || x.name, subj: r.subj, status: +r.status, next: r.next || null, note: r.note });
  },
  async addsess() {
    const r = await ask({ title: 'Apuntar tiempo estudiado', fields: [{ k: 'subj', label: Lb().S, type: 'select', options: sOpts('Sin ' + Lb().s), value: T.subj }, { k: 'date', label: 'Día', type: 'date', value: S.view === 'calendario' && S.sel <= today() ? S.sel : today(), req: 1 }, { k: 'min', label: 'Minutos', type: 'number', value: 60, req: 1, min: 1 }, { k: 'note', label: 'Qué hiciste (opcional)', ph: 'Ejercicios del tema 5' }] });
    if (r && r !== 'del' && r.min > 0) put({ id: rid(), kind: 'sess', date: r.date || today(), min: Math.round(r.min), subj: r.subj, topic: '', note: r.note, ts: Date.now() });
  },
  async editsess(id) {
    const s = S.docs[id]; if (!s) return;
    const r = await ask({ title: 'Editar sesión', fields: [{ k: 'subj', label: Lb().S, type: 'select', options: sOpts('Sin ' + Lb().s), value: s.subj }, { k: 'date', label: 'Día', type: 'date', value: s.date, req: 1 }, { k: 'min', label: 'Minutos', type: 'number', value: s.min, req: 1, min: 1 }, { k: 'note', label: 'Nota', value: s.note || '' }], danger: 'Borrar sesión' });
    if (r === 'del') { del(id); return; } if (r && r.min > 0) put({ ...s, ...r, min: Math.round(r.min) });
  },
  addexam() { A.editexam(null); },
  async editexam(id) {
    const e = id ? S.docs[id] : null;
    const r = await ask({ title: e ? 'Editar examen' : 'Nuevo examen', fields: [{ k: 'name', label: 'Nombre', req: 1, value: e?.name || '', ph: 'Final de Microeconomía' }, { k: 'date', label: 'Fecha', type: 'date', req: 1, value: e?.date || (S.view === 'calendario' ? S.sel : '') }, { k: 'time', label: 'Hora (opcional)', type: 'time', value: e?.time || '' }, { k: 'subj', label: Lb().S, type: 'select', options: sOpts('Todo el temario'), value: e?.subj || '' }], danger: e ? 'Borrar' : null });
    if (r === 'del') { const pl = list('event').filter(x => x.plan === id); if (pl.length) { const c = await ask({ title: 'Su plan de estudio', text: `Este examen tiene ${pl.length} sesiones planificadas en el calendario.`, ok: 'Borrarlas también' }); if (c) pl.forEach(x => { delete S.docs[x.id]; persist(x.id, null); }); } del(id); return; }
    if (r && r.date) put({ ...(e || { id: rid(), kind: 'exam' }), ...r });
  },
  plan: genPlan,
  addtask() { A.edittask(null); },
  async edittask(id) {
    const x = id ? S.docs[id] : null;
    const r = await ask({ title: x ? 'Editar tarea' : 'Nueva tarea', fields: [{ k: 'text', label: 'Qué hay que hacer', req: 1, value: x?.text || '' }, { k: 'due', label: 'Para cuándo', type: 'date', value: x?.due || (S.view === 'calendario' ? S.sel : '') }, { k: 'subj', label: Lb().S, type: 'select', options: sOpts('Ninguna'), value: x?.subj || '' }], danger: x ? 'Borrar' : null });
    if (r === 'del') { del(id); return; } if (r && r.text) put({ ...(x || { id: rid(), kind: 'task', done: false }), ...r });
  },
  addev(type) { A.editev(null, type); },
  async editev(id, arg, pre) {
    pre = pre && !pre.target ? pre : null;
    const e0 = id ? S.docs[id] : null, type = e0?.type || (typeof arg === 'string' ? arg : 'fecha'), est = type === 'estudio', day = arg?.dataset?.d;
    // Si se repite y se abre desde un día concreto, se puede cambiar solo ese día
    let one = false;
    if (e0?.repeat === 'weekly' && day) {
      const sc = await ask({ title: e0.title || (est ? 'Sesión de estudio planificada' : 'Fecha importante'), text: 'Se repite cada semana. ¿Qué quieres cambiar?', ok: 'Seguir', fields: [{ k: 'scope', label: 'Cambiar', type: 'select', options: [['one', 'Solo el ' + fdate(day)], ['all', 'Todas las semanas']], value: 'one' }] });
      if (!sc || sc === 'del') return; one = sc.scope === 'one';
    }
    const e = one ? { ...e0, date: day, repeat: '', until: '', skip: [] } : e0;
    const rep = one ? [] : [{ k: 'repeat', label: 'Repetir', type: 'select', options: [['', 'Solo ese día'], ['weekly', 'Cada semana, el mismo día']], value: e?.repeat || '' }, { k: 'until', label: 'Hasta (si se repite)', type: 'date', value: e?.until || '' }];
    const fl = est ? [{ k: 'subj', label: Lb().S, type: 'select', options: sOpts('Sin ' + Lb().s), value: e?.subj || '' }, { k: 'title', label: 'Qué vas a hacer', value: e?.title || '', ph: 'Repasar temas 3 y 4' }, { k: 'date', label: 'Día', type: 'date', req: 1, value: e?.date || pre?.date || (S.view === 'calendario' ? S.sel : today()) }, { k: 'time', label: 'Hora', type: 'time', value: e?.time || pre?.time || '17:00' }, { k: 'min', label: 'Duración (minutos)', type: 'number', value: e?.min || 60, min: 5 }, ...rep]
      : [{ k: 'title', label: 'Qué pasa ese día', req: 1, value: e?.title || '', ph: 'Entrega del TFG, clase, publicación de notas…' }, { k: 'date', label: 'Día', type: 'date', req: 1, value: e?.date || (S.view === 'calendario' ? S.sel : today()) }, { k: 'time', label: 'Hora (opcional)', type: 'time', value: e?.time || '' }, ...rep, { k: 'note', label: 'Notas', type: 'textarea', value: e?.note || '' }];
    const r = await ask({ title: one ? 'Cambiar solo el ' + fdate(day) : (e ? 'Editar ' : '') + (est ? 'Sesión de estudio planificada' : 'Fecha importante'), text: e?.repeat ? 'Los cambios se aplican a todas las semanas.' : '', fields: fl, danger: e ? (one ? 'Borrar solo este día' : 'Borrar') : null });
    const skipDay = () => put({ ...e0, skip: [...new Set([...(e0.skip || []), day])] });
    if (r === 'del') { if (one) skipDay(); else del(id); return; }
    if (!r || !r.date) return;
    if (one) { skipDay(); const nid = rid(); goalsEv(e0.id, day).forEach(g => { S.docs[g.id] = { ...g, ev: nid, date: r.date }; persist(g.id, S.docs[g.id]); }); put({ ...e, ...r, id: nid, repeat: '', until: '', skip: [] }); }
    else { if (r.repeat && r.until && r.until < r.date) r.until = ''; put({ ...(e || { id: rid(), kind: 'event', type }), ...r }); }
    S.sel = r.date; S.calM = r.date.slice(0, 7); render(true);
  },
  addblock(day) { A.editblock(null, day); },
  async dictar() {
    const t = today(), ref = S.view === 'calendario' ? (S.calV === 'semana' ? monday(S.sel) : S.calV === 'mes' && S.sel < t ? t : S.sel) : t;
    const ctx = { today: t, ref, subjects: subjs().map(x => ({ id: x.id, name: x.name })), topics: topics().map(x => ({ id: x.id, subj: x.subj, num: x.num, name: x.name })) };
    let txt = '';
    for (;;) {
      const r = await ask({ title: 'Dicta tu plan', ok: 'Ver cómo queda', fields: [{ k: 'txt', label: 'Tu plan, como se lo contarías a alguien', type: 'textarea', value: txt, ph: 'El lunes de 9 a 11 Estadística, objetivo: ejercicios del tema 3. Por la tarde Micro una hora. El viernes 18 examen de Contabilidad a las 9.' }],
        html: `<p class="mut sm">Di qué vas a estudiar, qué días y a qué hora, y tus objetivos. Sirve para un día o para toda la semana. Antes de guardar verás lo que ha entendido la app.</p>
          ${SR ? `<div class="microw"><button type="button" class="btn mic big" id="micb" data-a="mic">${MIC}<span> Hablar</span></button><span class="sm mut" id="micst" role="status"></span></div><p class="sm mut">El audio lo pasa a texto el servicio de voz de tu navegador (en Chrome, de Google). El plan se interpreta aquí, en tu dispositivo.</p>`
            : '<p class="sm mut">Este navegador no puede dictar dentro de la app: toca el cuadro de texto y usa el micrófono del teclado del móvil.</p>'}` });
      REC?.stop();
      if (!r || r === 'del' || !r.txt) return;
      txt = r.txt;
      const { items, unknown } = parsePlan(txt, ctx);
      if (!items.length) { toast('No he encontrado ningún día, hora ni objetivo. Prueba con algo como «mañana de 5 a 7 Estadística».'); continue; }
      const p = await ask({ title: 'Esto es lo que he entendido', text: 'Desmarca lo que no quieras guardar. Después puedes cambiar cualquier cosa en el calendario.', ok: 'Guardar en el calendario', alt: 'Corregir el texto',
        html: unknown.length ? `<p class="sm mut">No he sabido qué hacer con: ${unknown.slice(0, 5).map(u => '«' + esc(u.length > 90 ? u.slice(0, 90) + '…' : u) + '»').join(', ')}${unknown.length > 5 ? ' y ' + (unknown.length - 5) + ' trozos más' : ''}.</p>` : '',
        fields: items.map((x, i) => ({ k: 'i' + i, type: 'check', value: true, html: dictLabel(x) })) });
      if (p === 'alt') continue;
      if (!p || p === 'del') return;
      const keep = items.filter((x, i) => p['i' + i]);
      if (keep.length) saveParsed(keep);
      return;
    }
  },
  mic: () => micStart(),
  goaldel(id) { if (S.docs[id]?.kind === 'goal') del(id); },
  async goalfor(id) {
    const b = S.docs[id]; if (!b) return; const t = today();
    const r = await ask({ title: 'Objetivo para ' + evLab(id), fields: [{ k: 'text', label: 'Qué quieres conseguir en esta sesión', req: 1, ph: 'Terminar los ejercicios 1 a 5' }], ok: 'Añadir' });
    if (r && r !== 'del' && r.text) put({ id: rid(), kind: 'goal', text: r.text.slice(0, 300), date: t, scope: 'day', done: false, ev: id, subj: b.subj || '', ts: Date.now() });
  },
  gcarry() {
    const t = today(), old = stale(); if (!old.length) return;
    old.forEach(g => { S.docs[g.id] = { ...g, date: t, ev: '' }; persist(g.id, S.docs[g.id]); });
    render(true); toast(old.length === 1 ? 'Objetivo pasado a hoy' : old.length + ' objetivos pasados a hoy');
  },
  // Ideas de objetivos para un día, sacadas de lo que ya sabe la app
  async gsuggest(d) {
    d = d || today(); const t = today(), have = new Set(goalsOn(d).map(g => norm(g.text))), out = [];
    const sug = (text, subj = '', ev = '') => { if (!have.has(norm(text)) && !out.some(x => x.text === text)) out.push({ text, subj, ev }); };
    dayItems(d).filter(x => x.k === 'estudio').forEach(x => { const e = S.docs[x.id]; (e?.topics || []).slice(0, 3).map(i => S.docs[i]).filter(Boolean).forEach(tp => sug((tp.status >= 2 ? 'Repasar el tema ' : 'Estudiar el tema ') + tname(tp), tp.subj, x.id)); });
    if (d === t) { due().slice(0, 3).forEach(tp => sug('Repasar el tema ' + tname(tp), tp.subj)); const c = dueCards().length; if (c) sug(`Repasar las ${c} tarjetas pendientes`); }
    list('task').filter(x => !x.done && x.due && x.due >= d && diffD(d, x.due) <= 2).forEach(x => sug('Terminar: ' + x.text, x.subj));
    list('exam').filter(x => x.date > d && diffD(d, x.date) <= 10).forEach(x => sug(`Hacer un test o simulacro para «${x.name}»`, x.subj));
    weakTopics().slice(0, 1).forEach(tp => sug('Reforzar el tema ' + tname(tp) + ' (te está costando)', tp.subj));
    if (!out.length) { const tp = topics().find(x => (x.status || 0) < 2); if (tp) sug('Avanzar con el tema ' + tname(tp), tp.subj); }
    if (!out.length) { toast('No se me ocurre nada: añade temas, exámenes o sesiones y te propondré objetivos.'); return; }
    const r = await ask({ title: 'Objetivos para el ' + DIAC[dow(d)] + ' ' + fdate(d), text: 'Salen de tus repasos, tareas, exámenes y del plan. Marca los que quieras.', ok: 'Añadir',
      fields: out.slice(0, 8).map((x, i) => ({ k: 's' + i, type: 'check', value: i < 3, label: x.text })) });
    if (!r || r === 'del') return;
    const now = Date.now(); let n = 0;
    out.slice(0, 8).forEach((x, i) => { if (r['s' + i]) { const o = { id: rid(), kind: 'goal', text: x.text, date: d, scope: 'day', done: false, ev: x.ev, subj: x.subj, ts: now + i }; S.docs[o.id] = o; persist(o.id, o); n++; } });
    if (n) { render(true); toast(n === 1 ? 'Objetivo añadido' : n + ' objetivos añadidos'); }
  },
  async editblock(id, day) {
    const b = id ? S.docs[id] : null;
    const r = await ask({ title: b ? 'Editar bloque' : 'Nuevo bloque de estudio', text: 'Se repite cada semana.', fields: [{ k: 'day', label: 'Día', type: 'select', options: DIASL.map((d, i) => [i, d]), value: b?.day ?? (typeof day === 'string' ? day : 0) }, { k: 'start', label: 'Hora de inicio', type: 'time', req: 1, value: b?.start || '17:00' }, { k: 'min', label: 'Duración (minutos)', type: 'number', value: b?.min || 90, req: 1, min: 5 }, { k: 'subj', label: Lb().S, type: 'select', options: sOpts('Sin ' + Lb().s), value: b?.subj || '' }, { k: 'note', label: 'Nota (opcional)', value: b?.note || '', ph: 'Ejercicios, test, esquemas…' }], danger: b ? 'Borrar' : null });
    if (r === 'del') { del(id); return; } if (r && r.start) put({ ...(b || { id: rid(), kind: 'block' }), ...r, day: +r.day });
  },
  addtest() { A.edittest(null); },
  async edittest(id) {
    const x = id ? S.docs[id] : null, opo = set().mode === 'opo';
    const r = await ask({ title: x ? 'Editar test' : 'Apuntar un test', fields: [
      { k: 'title', label: 'Nombre', req: 1, value: x?.title || '', ph: opo ? 'Simulacro de academia' : 'Test del tema 3' },
      { k: 'date', label: 'Día', type: 'date', req: 1, value: x?.date || today() },
      { k: 'topic', label: 'Tema (opcional)', type: 'select', options: allTopicOpts(), value: x?.topic || '' },
      { k: 'subj', label: Lb().S + ' (si no eliges tema)', type: 'select', options: sOpts('Todo el temario'), value: x?.subj || '' },
      { k: 'n', label: 'Preguntas', type: 'number', req: 1, value: x?.n ?? (opo ? 100 : 20), min: 1 },
      { k: 'ok', label: 'Aciertos', type: 'number', req: 1, value: x?.ok ?? '' },
      { k: 'ko', label: 'Fallos', type: 'number', req: 1, value: x?.ko ?? '', ph: 'Las que dejaste en blanco se calculan solas' },
      { k: 'pen', label: 'Penalización', type: 'select', options: PEN.map(p => [p[0], p[1]]), value: x?.pen || (opo ? 'p3' : 'p0') }], danger: x ? 'Borrar' : null });
    if (r === 'del') { del(id); return; } if (!r) return;
    const n = Math.round(r.n || 0), ok = Math.round(r.ok || 0), ko = Math.round(r.ko || 0);
    if (n < 1 || ok < 0 || ko < 0 || ok + ko > n) { toast('Revisa los números: aciertos y fallos no pueden sumar más que las preguntas.'); return; }
    const t = S.docs[r.topic], o = { ...(x || { id: rid(), kind: 'test' }), ...r, n, ok, ko, subj: t ? t.subj : r.subj };
    put(o); toast('Nota: ' + fmtN(score(o), 2));
  },
  gcadd(sid) { const s = S.docs[sid]; if (!s) return; const used = (s.comps || []).reduce((a, c) => a + (+c.weight || 0), 0); put({ ...s, comps: [...(s.comps || []), { id: rid(6), name: (s.comps || []).length ? 'Examen final' : 'Prácticas', weight: Math.max(0, 100 - used) || null, grade: null, min: null }] }); },
  gcdel(v) { const [sid, cid] = v.split(':'), s = S.docs[sid]; if (s) put({ ...s, comps: (s.comps || []).filter(c => c.id !== cid) }); },
  cards: cardsDialog,
  async carddel(id) { const c = S.docs[id]; if (!c) return; delete S.docs[id]; persist(id, null); cardsDialog(c.topic); render(); },
  dlgclose() { $('#dlg').close(); render(true); },
  studyt(tid) { $('#dlg').close(); openStudy(list('card').filter(c => c.topic === tid).map(c => c.id)); },
  study() { openStudy(dueCards().sort(() => Math.random() - .5).map(c => c.id)); },
  fcshow() { FC.show = true; paintStudy(); },
  fcok() { const c = S.docs[FC.q[FC.i]]; if (c) { const t = today(); if (!FC.again.has(c.id)) { FC.ok++; const step = c.reviews ? Math.min((c.step || 0) + 1, INT.length - 1) : 0; S.docs[c.id] = { ...c, step, reviews: (c.reviews || 0) + 1, next: addD(t, INT[step]) }; persist(c.id, S.docs[c.id]); } } FC.i++; FC.show = false; paintStudy(); },
  fcko() { const c = S.docs[FC.q[FC.i]]; if (c) { if (!FC.again.has(c.id)) { FC.ko++; FC.again.add(c.id); FC.q.push(c.id); } S.docs[c.id] = { ...c, step: 0, reviews: (c.reviews || 0) + 1, next: addD(today(), 1) }; persist(c.id, S.docs[c.id]); } FC.i++; FC.show = false; paintStudy(); },
  fcclose() { $('#study').close(); render(true); },
  backup() {
    const st = set(), name = 'plan-estudio-' + P.cur.p.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + today() + '.json';
    download(name, JSON.stringify({ app: 'plan-estudio', v: 3, perfil: P.cur.p.name, fecha: today(), docs: Object.values(S.docs) }, null, 1), 'application/json');
    if (!S.demo) putSet({ lastBackup: today() }); else render(true);
    toast('Copia descargada. Guárdala en un sitio privado.');
  },
  nagoff() { putSet({ nagUntil: addD(today(), 14) }); toast('Te lo recordaremos dentro de dos semanas'); },
  ics() { download('plan-estudio.ics', icsText(), 'text/calendar'); toast('Abre el archivo para añadirlo a tu calendario'); },
  async notifon() {
    try { const p = await Notification.requestPermission(); if (p === 'granted') { putSet({ notify: true }); toast('Avisos activados'); } else render(true); } catch { toast('Este navegador no deja activar avisos'); }
  },
  notifoff() { putSet({ notify: false }); },
  async pkon() {
    if (S.demo) { toast('Antes elige «Empezar de cero» o «Quedarme con el ejemplo».'); return; }
    if (!await passkeyAvailable()) { toast('Este dispositivo no tiene huella ni Face ID disponibles para webs.'); return; }
    try { await enablePasskey(P.cur); toast('Listo: la próxima vez entra con tu huella o Face ID.'); render(true); }
    catch (e) { toast(errMsg(e)); }
  },
  pkoff() { removePasskey(P.cur.p.id); toast('Huella desactivada en este dispositivo'); render(true); },
  async chpin() {
    const r = await ask({ title: 'Cambiar PIN', fields: [{ k: 'old', label: 'PIN actual', type: 'password', req: 1 }, { k: 'a', label: 'PIN nuevo (mínimo 6 caracteres)', type: 'password', req: 1 }, { k: 'b', label: 'Repite el PIN nuevo', type: 'password', req: 1 }], ok: 'Cambiar' });
    if (!r || r === 'del') return;
    if (!await B.checkPin(P.cur, r.old)) { toast('El PIN actual no es correcto'); return; }
    if (r.a.length < 6) { toast('El PIN nuevo necesita al menos 6 caracteres'); return; }
    if (r.a !== r.b) { toast('Los PIN nuevos no coinciden'); return; }
    const hadPk = hasPasskey(P.cur.p.id);
    P.own = true; // el aviso de «PIN cambiado» que llega ahora es nuestro: no cerrar la sesión
    try { await B.changePin(P.cur, r.a); if (B.kind === 'cloud') removePasskey(P.cur.p.id); toast('PIN cambiado' + (B.kind === 'cloud' && hadPk ? '. Vuelve a activar la huella en Ajustes.' : '')); render(true); }
    catch (e) { toast(e.code === 'offline' ? 'Hace falta conexión para cambiar el PIN.' : 'No se ha podido cambiar el PIN: ' + errMsg(e)); }
    finally { setTimeout(() => { P.own = false; }, 3000); }
  },
  async delprof() {
    const c = await ask({ title: 'Borrar el perfil de ' + P.cur.p.name, text: 'Se borran el perfil y todos sus datos, para siempre. Escribe tu PIN para confirmarlo.', fields: [{ k: 'pin', label: 'PIN', type: 'password', req: 1 }], ok: 'Borrar perfil' });
    if (!c || c === 'del') return;
    if (!await B.checkPin(P.cur, c.pin)) { toast('PIN incorrecto'); return; }
    const s = P.cur, ids = Object.keys(S.docs).filter(k => !S.demo);
    P.own = true;
    try { P.unsub?.(); P.unsub = null; await B.deleteProfile(s, ids); }
    catch (e) { P.own = false; toast('No se ha podido borrar todo: ' + errMsg(e)); return; }
    removePasskey(s.p.id); try { localStorage.removeItem(tKey()); localStorage.removeItem(triesKey(s.p.id)); } catch {}
    P.list = P.list.filter(x => x.id !== s.p.id); lock('', true); toast('Perfil borrado');
  },
  async wipe() {
    const c = await ask({ title: '¿Borrar todos tus datos?', text: 'Se borran tus ' + Lb().SS.toLowerCase() + ', temas, sesiones, exámenes, tests, tarjetas y calendario. Tu perfil y tu PIN se mantienen. Descarga antes una copia si la quieres.', ok: 'Borrar todo' });
    if (c) { Object.keys(S.docs).filter(k => k !== 'settings').forEach(id => { delete S.docs[id]; persist(id, null); }); render(true); toast('Datos borrados'); }
  },
};
// Pegar un índice: «Tema 3. Título», «3) Título» o solo «Título». Un número solo cuenta si va seguido de un separador
function addTopicLines(sid, txt) {
  const lines = String(txt || '').split('\n').map(s => s.trim()).filter(Boolean); if (!lines.length) return;
  const opo = set().mode === 'opo'; let n = Math.max(0, ...(opo ? topics() : topics(sid)).map(t => t.num || 0));
  lines.forEach(l => {
    const m = l.match(/^(?:tema\s*)?(\d{1,3})\s*[.):\-–—]\s*(.+)$/i) || l.match(/^tema\s+(\d{1,3})\s+(.+)$/i);
    const nn = m ? +m[1] : ++n; if (m) n = Math.max(n, nn);
    const o = { id: rid(), kind: 'topic', subj: sid, num: nn, name: m ? m[2].trim() : l, status: 0, reviews: 0, step: 0 }; S.docs[o.id] = o; persist(o.id, o);
  });
  render(true); toast(lines.length + (lines.length === 1 ? ' tema añadido' : ' temas añadidos'));
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const f = A[b.dataset.a]; if (f) { e.preventDefault(); f(b.dataset.id, b, e); }
});
document.addEventListener('submit', e => {
  const id = e.target.id;
  if (id === 'fpin') { e.preventDefault(); doUnlock($('#pin').value); }
  else if (id === 'fgrp') { e.preventDefault(); joinGroup($('#gcode').value).then(ok => { if (ok) LK.prevG = null; }); }
  else if (id === 'fnew') { e.preventDefault(); doCreate(); }
  else if (e.target.classList.contains('gadd')) {
    e.preventDefault(); const f = e.target, txt = f.elements.g.value.trim(); if (!txt) return;
    const ev = f.dataset.ev, k = f.dataset.k;
    put({ id: rid(), kind: 'goal', text: txt.slice(0, 300), date: f.dataset.date, scope: f.dataset.scope === 'week' ? 'week' : 'day', done: false, ev, subj: S.docs[ev]?.subj || '', ts: Date.now() });
    // Se queda en el cuadro para escribir otro
    document.querySelector(`.gadd[data-k="${CSS.escape(k)}"] input`)?.focus();
  }
  else if (id === 'fcards') {
    e.preventDefault(); const tid = e.target.dataset.tid, t = S.docs[tid]; if (!t) return;
    const add = (qq, a) => { const o = { id: rid(), kind: 'card', topic: tid, subj: t.subj, q: qq, a, step: 0, reviews: 0, next: today() }; S.docs[o.id] = o; persist(o.id, o); };
    let n = 0; const qq = $('#c_q').value.trim(), a = $('#c_a').value.trim();
    if (qq && a) { add(qq, a); n++; }
    ($('#c_bulk')?.value || '').split('\n').forEach(l => { const [x, ...y] = l.split('|'); if (x?.trim() && y.join('|').trim()) { add(x.trim(), y.join('|').trim()); n++; } });
    if (!n) { toast('Escribe la pregunta y la respuesta'); return; }
    cardsDialog(tid); toast(n === 1 ? 'Tarjeta añadida' : n + ' tarjetas añadidas');
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'tsubj') { T.subj = el.value; T.topic = ''; T.ev = ''; saveT(); render(true); }
  else if (el.dataset.goal) { const g = S.docs[el.dataset.goal]; if (g) { put({ ...g, done: el.checked }); $(`[data-goal="${g.id}"]`)?.focus(); if (el.checked && goalsOn(g.date).every(x => x.done) && g.scope === 'day') toast('¡Objetivos del día cumplidos!'); } }
  else if (el.id === 'ttopic') { T.topic = el.value; saveT(); }
  else if (el.dataset.s) {
    const k = el.dataset.s, r = RANGE[k]; let v = Math.round(num(el.value) ?? NaN);
    if (k === 'lockMin') v = [0, 5, 10, 15, 30].includes(v) ? v : DEF.lockMin;
    else if (!Number.isFinite(v)) { render(true); return; }
    else if (r) { const c = Math.min(r[1], Math.max(r[0], v)); if (c !== v) toast(`Entre ${r[0]} y ${r[1]}: se queda en ${c}`); v = c; }
    putSet({ [k]: v }); if (!T.run) { T.left = null; saveT(); }
  }
  else if (el.dataset.g) { const s = S.docs[el.dataset.sid]; if (s) put({ ...s, [el.dataset.g]: num(el.value) }, true); }
  else if (el.dataset.gc) {
    const s = S.docs[el.dataset.sid]; if (!s) return; const k = el.dataset.gc;
    let v = k === 'name' ? el.value.trim() : num(el.value);
    if ((k === 'grade' || k === 'min') && v != null) v = Math.min(10, Math.max(0, v));
    put({ ...s, comps: (s.comps || []).map(c => c.id === el.dataset.cid ? { ...c, [k]: v } : c) }, true);
  }
  else if (el.id === 'impf' && el.files?.[0]) { const fr = new FileReader(); fr.onload = () => importDocs(fr.result); fr.readAsText(el.files[0]); el.value = ''; }
});
document.addEventListener('input', e => { if (e.target.id === 'q') { S.filter = e.target.value; $('#tlist').innerHTML = temList(); } });
document.addEventListener('keydown', e => {
  if (!$('#study').open || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  if (e.key === ' ' && !FC.show) { e.preventDefault(); A.fcshow(); } else if (FC.show && e.key === '1') A.fcko(); else if (FC.show && e.key === '2') A.fcok();
});
$('#study').addEventListener('close', () => render(true));

/* ---------- arranque ---------- */
(async () => {
  try {
    // Enlace de invitación: …/#g=código
    const inv = location.hash.startsWith('#g=') ? decodeURIComponent(location.hash.slice(3)) : '';
    if (inv) history.replaceState(null, '', location.pathname);
    B = await openStore();
    if (!B.needsGroup) { watchP(); return; }
    const saved = lsGet(GK);
    if (inv && cleanCode(inv) !== saved) {
      // Un enlace equivocado no borra el grupo que ya tenías: se vuelve a él y se avisa
      if (!await joinGroup(inv) && saved) { const why = $('#grperr')?.textContent; resumeGroup(saved); toast('El enlace de invitación no ha funcionado: ' + (why ? why[0].toLowerCase() + why.slice(1) : 'el código no es válido.') + ' Sigues en tu grupo.'); }
    }
    else if (saved) resumeGroup(saved);
    else renderLock();
  } catch (e) {
    $('#lock').innerHTML = `<div class="lk"><h1>Plan de estudio</h1><p class="err">${esc(e.message || 'No se ha podido abrir la app.')}</p></div>`;
  }
})();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Cuando se publica una versión nueva, el móvil la descarga por detrás: avisa para recargar
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) $('#upd').hidden = false; });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
