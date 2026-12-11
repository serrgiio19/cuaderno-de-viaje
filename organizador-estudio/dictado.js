// Plan de estudio: entender un plan dicho o escrito en español corriente.
//
//   «El lunes de 9 a 11 estadística, objetivo hacer los ejercicios 1 a 5.
//    Por la tarde repaso el tema 3 de micro una hora. Mañana terminar el esquema del tema 4.
//    Los martes a las 7 clase en la academia. El viernes 15 examen de contabilidad a las 9.»
//
// Se convierte en sesiones de estudio (con hora), mini objetivos (sin hora), fechas, exámenes y tareas.
// Todo se calcula en el propio dispositivo: el texto no se envía a ningún sitio.
// No usa nada de la página: recibe la fecha de hoy, las asignaturas y los temas, y devuelve una lista.

const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const pd = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const dow = s => (pd(s).getDay() + 6) % 7;
const monday = s => addD(s, -dow(s));
export const hm = m => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);

// Quita tildes y pasa a minúsculas sin cambiar la longitud, para poder cortar el texto original por las mismas posiciones
export const norm = s => String(s).split('').map(c => { const x = c.normalize('NFD')[0].toLowerCase(); return x.length === 1 ? x : c; }).join('');

const NUM = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
  trece: 13, catorce: 14, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, noventa: 90 };
const n2 = s => s == null ? null : /^\d+$/.test(s) ? +s : NUM[s] ?? null;
const NH = '\\d{1,2}|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce';
const ND = '\\d{1,3}|una|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta|cuarenta|cincuenta|sesenta|noventa';
const DAYS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const DW = 'lunes|martes|miercoles|jueves|viernes|sabados?|domingos?';
const di = s => DAYS.indexOf(s.replace(/(sabado|domingo)s$/, '$1'));
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MW = MES.join('|') + '|setiembre';
const mi = s => s ? (s === 'setiembre' ? 8 : MES.indexOf(s)) : null;
// Una hora: «las 5», «las 17:30», «la una y media», «las 9 de la mañana», «las 11h»
const TP = `(${NH})(?:[:.](\\d{2}))?(?: ?h\\b| horas\\b)?( y media| y cuarto| menos cuarto)?( de la manana| de la tarde| de la noche| del mediodia| de la madrugada)?`;
const TPO = `(?:las? )?${TP}`;
// Hora por defecto cuando solo se dice el momento del día
const PERT = { manana: 600, tarde: 1020, noche: 1260, mediodia: 780, primera: 480, comer: 930 };

function tconv(h, m, fr, per, ctxPer) {
  let H = n2(h), M = m ? +m : 0;
  if (H == null || H > 24 || M > 59) return null;
  if (H === 24) H = 0;
  if (fr === ' y media') M = 30; else if (fr === ' y cuarto') M = 15; else if (fr === ' menos cuarto') { H = (H + 23) % 24; M = 45; }
  const own = (per || '').trim(), p = own || ctxPer || '';
  if (H < 12 && /tarde|noche/.test(p)) H += 12;
  else if (H < 5 && /mediodia|comer/.test(p)) H += 12;
  else if (H >= 1 && H <= 6 && !/manana|madrugada/.test(own)) H += 12; // «a las 5» para estudiar es por la tarde
  return H * 60 + M;
}

// Palabras que no dicen qué se estudia: no cuentan para reconocer la asignatura
const STOP = new Set(('bloque tema temas parte curso asignatura grupo clase clases estudio estudiar estudiare repasar repaso hacer test tests ' +
  'preguntas pregunta ejercicios ejercicio esquema esquemas resumen resumenes lectura leer simulacro objetivo objetivos manana tarde noche semana ' +
  'lunes martes miercoles jueves viernes sabado domingo hora horas minutos examen parcial entregar entrega practica practicas para desde ' +
  'hasta entre luego despues todo toda todos todas cada terminar acabar empezar seguir sesion sesiones dias semanas proximo ' +
  'esta este estos estas esto pero como otra otro otros otras cosas algo mucho poco tambien ademas antes cuando donde porque quiero tengo vamos ' +
  'bien mejor primero primera segundo segunda ultimo ultima mismo misma solo luego pasado descanso libre').split(' '));
const ROM = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
function matchSubj(n, subjects) {
  const bm = n.match(/\bbloque (\d{1,2}|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|[ivx]{1,4})\b/);
  if (bm) {
    const r = /^[ivx]+$/.test(bm[1]) ? bm[1] : ROM[n2(bm[1])] || '';
    const s = r && subjects.find(x => new RegExp(`\\bbloque ${r}\\b`).test(norm(x.name)));
    if (s) return { id: s.id, words: norm(s.name).split(/[^a-z0-9]+/).filter(Boolean) };
  }
  const cw = n.split(/[^a-z0-9]+/).filter(x => x.length >= 4 && !STOP.has(x));
  let best = null, bs = 0;
  for (const s of subjects) {
    const sw = norm(s.name).split(/[^a-z0-9]+/).filter(x => x.length >= 4 && !STOP.has(x));
    let sc = 0;
    for (const a of cw) if (sw.some(b => b.startsWith(a) || (b.length >= 5 && a.startsWith(b)))) sc += a.length;
    if (sc > bs) { bs = sc; best = { id: s.id, words: sw }; }
  }
  return best;
}

// Palabras de relleno que sobran al principio o al final del título
const LEAD = new Set('mi mis y e o luego despues tambien ademas el la los las lo de del a al en por para que con voy vamos quiero tengo toca me pues bueno vale primero durante unas unos sobre hasta desde entre hare tendre'.split(' '));
const TRAIL = new Set('y e o de del a al el la los las lo por para en con durante desde hasta que unas unos'.split(' '));
const VERB = /^(estudiar|estudio|estudiare|estudiaremos|estudie|empezar|seguir|sigo|continuar|toca)$/;

function cleanTitle(o, cut, subjWords) {
  let s = o.split('');
  for (const [a, b] of cut) for (let i = a; i < b; i++) s[i] = ' ';
  let toks = s.join('').replace(/[«»"“”]/g, ' ').split(/\s+/).map(t => t.replace(/^[,.;:¡!¿?()-]+|[,.;:¡!¿?()-]+$/g, '')).filter(Boolean);
  while (toks.length && (LEAD.has(norm(toks[0])) || /^(a|al)$/.test(norm(toks[0])))) toks.shift();
  while (toks.length && TRAIL.has(norm(toks.at(-1)))) toks.pop();
  // «voy a», «tengo que»: ya quitados por LEAD; si solo queda la asignatura o «estudiar», no hace falta título
  const rest = toks.filter(t => { const x = norm(t); return !VERB.test(x) && !LEAD.has(x) && !(subjWords || []).some(w => x.length >= 3 && (w.startsWith(x) || x.startsWith(w))); });
  if (!rest.length) return '';
  const t = toks.join(' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// Trozos: frases, comas, «luego», «después» y «y» seguido de otro día u hora
const SEP = /[.](?!\d)|[;!?\n]+|,\s*(?!\d)|\s+(?:y\s+)?(?:luego|despues(?! de)|mas tarde)\b|\s+y\s+(?=(?:el |la |los |las |este |esta |el proximo |cada |todos los )?(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|hoy\b|manana|pasado manana|de \d|desde|a las?\b|por la|entre|objetivo))|(?<!\b(?:de|a|al|del|los|las|cada|hasta|desde|y|o|e|la|el|este|proximo|pasado|esta|que|mis?|tus?|sus?|unos?|con))\s+(?=(?:el |este |el proximo )?(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|pasado manana|manana|hoy)\b|(?:mini ?)?objetivos?\b|metas?\b)/g;
function pieces(text) {
  const n = norm(text), out = []; let last = 0;
  let soft = false, comma = false;
  for (const m of n.matchAll(SEP)) { out.push([last, m.index, soft, comma]); last = m.index + m[0].length; soft = !/[.;!?\n,]/.test(m[0]); comma = /^,\s*$/.test(m[0]); }
  out.push([last, n.length, soft, comma]);
  return out.map(([a, b, sf, cm]) => ({ o: text.slice(a, b), n: n.slice(a, b), soft: sf, comma: cm })).filter(x => /[a-z0-9]/.test(x.n));
}

function parseFrag(o, n, subjects, topics) {
  let w = n; const cut = [];
  const r = { specs: [], repeat: false, shift: false, week: false, per: '', range: null, at: null, dur: null, goals: null, topicNums: [], kind: '' };
  const take = (rx, fn, keep) => {
    for (const m of [...w.matchAll(rx)]) {
      if (fn(m) === false) continue;
      w = w.slice(0, m.index) + ' '.repeat(m[0].length) + w.slice(m.index + m[0].length);
      if (!keep) cut.push([m.index, m.index + m[0].length]);
    }
  };
  // Mini objetivo: «objetivo: …», «objetivos de hoy …», «meta …»
  const g = n.match(/\b(?:mini ?)?(?:objetivos?|metas?)\b(?: (?:de hoy|del dia|para hoy|de la semana|para la semana|semanal(?:es)?))?(?: (?:es|son|sera|seran))?\s*[:,-]?\s*/);
  if (g) {
    const txt = o.slice(g.index + g[0].length).trim().replace(/[.;]+$/, '');
    // «terminar el tema 3 y hacer el test»: dos objetivos
    r.goals = txt.split(/\s+y\s+(?=[a-záéíóú]+(?:ar|er|ir)\b)/i).map(x => x.trim()).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1));
    if (/semana/.test(g[0])) r.week = true;
    w = w.slice(0, g.index) + ' '.repeat(n.length - g.index); cut.push([g.index, n.length]);
  }
  take(/\b(?:esta semana|el resto de la semana|la semana que viene|la proxima semana|semana que viene|proxima semana)\b/g, m => { r.week = true; if (/viene|proxima/.test(m[0])) r.shift = true; });
  take(/\b(?:cada semana|todas las semanas|semanalmente)\b/g, () => { r.repeat = true; });
  take(/(?<!\bde )\b(?:por la|esta|en la|a la|la|de) (manana|tarde|noche)\b/g, m => { if (m[0].startsWith('de ') && m[1] === 'manana') return false; r.per = m[1]; if (m[0].startsWith('esta')) r.specs.push({ rel: 0 }); });
  take(/\b(?:a|al|del) mediodia\b/g, () => { r.per = 'mediodia'; });
  take(/\ba primera hora\b/g, () => { r.per = 'primera'; });
  take(/\b(?:despues de comer|tras comer|despues de cenar|tras cenar)\b/g, m => { r.per = /cenar/.test(m[0]) ? 'noche' : 'comer'; });
  // Horas: «de 9 a 11», «entre las 4 y las 6», «a las 5 y media»
  take(new RegExp(`\\b(?:de|desde) ${TPO} (?:a|hasta) ${TPO}`, 'g'), m => { if (r.range || r.at) return false; r.range = m.slice(1, 9); });
  take(new RegExp(`\\bentre ${TPO} y ${TPO}`, 'g'), m => { if (r.range || r.at) return false; r.range = m.slice(1, 9); });
  take(new RegExp(`\\b(?:a|sobre|hacia|desde) (?:las?) ${TP}`, 'g'), m => { if (r.range || r.at) return false; r.at = m.slice(1, 5); });
  take(/\b(\d{1,2})[:.](\d{2})\b/g, m => { if (r.range || r.at) return false; r.at = [m[1], m[2], '', '']; });
  // Duración: «una hora», «hora y media», «90 minutos», «dos horas y media», «1h30»
  take(/\b(\d{1,2}) ?h ?(\d{2})\b/g, m => { r.dur ??= +m[1] * 60 + +m[2]; });
  take(/\b(?:una )?hora y media\b/g, () => { r.dur ??= 90; });
  take(/\bun par de horas\b/g, () => { r.dur ??= 120; });
  take(/\bmedia hora\b/g, () => { r.dur ??= 30; });
  take(new RegExp(`\\b(${ND}) (horas?|h|minutos?|mins?)\\b(?: y (media|cuarto|(\\d{1,2})(?: minutos?| min)?))?`, 'g'), m => {
    const k = n2(m[1]); if (k == null) return false;
    let d = /^h/.test(m[2]) ? k * 60 : k;
    if (m[3] === 'media') d += 30; else if (m[3] === 'cuarto') d += 15; else if (m[4]) d += +m[4];
    if (d < 5 || d > 720) return false; r.dur ??= d;
  });
  // Temas: «tema 3», «temas 3 y 4», «temas 5 al 8» (se quedan en el título)
  take(new RegExp(`\\btemas? (\\d{1,3}|${ND})((?:(?:,| y| al| a| hasta el)? (?:el )?\\d{1,3}\\b)*)`, 'g'), m => {
    const a = n2(m[1]), more = (m[2].match(/\d{1,3}/g) || []).map(Number);
    if (a == null) return false;
    if (more.length === 1 && /\b(al|a|hasta)\b/.test(m[2]) && more[0] > a && more[0] - a < 30) for (let i = a; i <= more[0]; i++) r.topicNums.push(i);
    else r.topicNums.push(a, ...more);
  }, true);
  take(/\bbloque \w+/g, () => {}, true);
  // Días
  take(/\bpasado manana\b/g, () => { r.specs.push({ rel: 2 }); });
  take(/\bmanana\b/g, () => { r.specs.push({ rel: 1 }); });
  take(/\bhoy\b/g, () => { r.specs.push({ rel: 0 }); });
  take(/\b(?:todos los dias|cada dia|a diario|toda la semana)\b/g, () => { r.specs.push({ all: true }); });
  take(new RegExp(`\\b(?:de|desde el) (${DW}) (?:a|al|hasta el) (${DW})\\b`, 'g'), m => { r.specs.push({ from: di(m[1]), to: di(m[2]) }); });
  take(new RegExp(`\\b(?:cada|todos los|todas las|los) (${DW})\\b`, 'g'), m => { r.repeat = true; r.specs.push({ dow: di(m[1]) }); });
  take(new RegExp(`\\b(?:el proximo |este |el |proximo )?(${DW})(?: que viene| proximo)?(?:,? (?:dia )?(\\d{1,2})(?: de (${MW}))?)?\\b`, 'g'), m => {
    if (m[2] && +m[2] >= 1 && +m[2] <= 31) r.specs.push({ dm: [+m[2], mi(m[3])] }); else r.specs.push({ dow: di(m[1]), next: /proximo|que viene/.test(m[0]) });
  });
  take(new RegExp(`\\b(?:el dia|el|dia) (\\d{1,2})(?: de (${MW}))?\\b`, 'g'), m => { const d = +m[1]; if (d < 1 || d > 31) return false; r.specs.push({ dm: [d, mi(m[2])] }); });
  take(new RegExp(`\\b(\\d{1,2}) de (${MW})\\b`, 'g'), m => { const d = +m[1]; if (d < 1 || d > 31) return false; r.specs.push({ dm: [d, mi(m[2])] }); });
  take(/\b(\d{1,2})\/(\d{1,2})\b/g, m => { const d = +m[1], mo = +m[2] - 1; if (d < 1 || d > 31 || mo < 0 || mo > 11) return false; r.specs.push({ dm: [d, mo] }); });
  // Qué es
  const pre = g ? n.slice(0, g.index) : n;
  if (/\b(examen|examenes|parcial|recuperacion)\b/.test(pre)) r.kind = 'exam';
  else if (/\b(entregar|entrega|presentar|enviar)\b/.test(pre)) r.kind = 'task';
  else if (/\b(clases?|tutorias?|reunion|cita|academia|seminario|conferencia)\b/.test(pre)) r.kind = 'fecha';
  else if (/\b(descanso|descansar|libre|no estudio|no estudiar)\b/.test(pre)) r.kind = 'rest';
  const sm = matchSubj(pre, subjects);
  r.subj = sm?.id || '';
  r.title = cleanTitle(o, cut, sm?.words);
  // Temas por número: dentro de la asignatura, o el único con ese número
  r.topics = [];
  for (const k of r.topicNums) {
    const c = topics.filter(t => t.num === k && (!r.subj || t.subj === r.subj));
    if (c.length === 1) { r.topics.push(c[0].id); if (!r.subj) r.subj = c[0].subj; }
  }
  r.gsubj = r.subj || (r.goals ? matchSubj(norm(r.goals.join(' ')), subjects)?.id || '' : '');
  r.time = !!(r.range || r.at || r.dur);
  r.content = !!(r.title || r.subj || r.topicNums.length || r.kind);
  return r;
}

export function parsePlan(text, { today, ref, subjects = [], topics = [] }) {
  const items = [], unknown = [];
  const base0 = ref && ref > today ? ref : today;
  const C = { days: null, repeat: false, per: '', shift: false, pend: null, lastSess: null, lastGoal: null };
  const base = () => C.shift ? addD(monday(today), 7) : base0;
  const nextDow = (k, from) => addD(from, (k - dow(from) + 7) % 7);
  const dmDate = (d, m) => {
    const t = pd(today), y = t.getFullYear(), mo = m ?? t.getMonth();
    let c = new Date(y, mo, d); if (c.getMonth() !== mo) return null;
    if (ymd(c) < today) c = m == null ? new Date(y, mo + 1, d) : new Date(y + 1, mo, d);
    return c.getDate() === d ? ymd(c) : null;
  };
  const resolve = sp => {
    const out = [], hasDM = sp.some(x => x.dm), b = base();
    for (const x of sp) {
      if (x.rel != null) out.push(addD(today, x.rel));
      else if (x.all) for (let i = 0; i < 7; i++) out.push(addD(b, i));
      else if (x.from != null) { const d0 = nextDow(x.from, b), len = (x.to - x.from + 7) % 7; for (let i = 0; i <= len; i++) out.push(addD(d0, i)); }
      else if (x.dow != null && x.dow >= 0 && !hasDM) out.push(nextDow(x.dow, x.next && b <= today ? addD(today, 1) : b));
      else if (x.dm) { const d = dmDate(...x.dm); if (d) out.push(d); }
    }
    return [...new Set(out)].sort();
  };
  const merge = (a, b) => a ? { ...b, specs: [...a.specs, ...b.specs], repeat: a.repeat || b.repeat, shift: a.shift || b.shift, week: a.week || b.week,
    per: b.per || a.per, range: b.range || a.range, at: b.at || a.at, dur: b.dur ?? a.dur, time: b.time || a.time } : b;

  // Sin puntos (lo normal al dictar), «estadística el lunes de 9 a 11» se parte en dos: lo que solo dice cuándo vuelve con lo anterior
  const frags = [];
  for (const f of pieces(String(text || '').slice(0, 5000))) {
    const r = parseFrag(f.o, f.n, subjects, topics), p = frags.at(-1);
    if (f.soft && p && !r.content && !r.goals && !p.r.goals && (r.time ? !p.r.time : r.specs.length && !p.r.specs.length) && p.r.content) {
      p.o += ' ' + f.o; p.n += ' ' + f.n; p.r = parseFrag(p.o, p.n, subjects, topics);
    } else frags.push({ ...f, r });
  }
  for (const f of frags) {
    let r = f.r;
    // Otro objetivo más, separado por comas, para lo mismo que el anterior
    if (C.lastGoal && f.comma && !r.goals && !r.specs.length && !r.time && !r.per && !r.subj && !r.kind && r.title) { C.lastGoal(r.title); continue; }
    C.lastGoal = null;
    // Solo contexto («el lunes», «por la tarde», «de 9 a 11»): se aplica al trozo siguiente
    if (!r.content && !r.goals && (r.specs.length || r.per || r.repeat || r.week || r.time)) { C.pend = merge(C.pend, r); C.pendO = (C.pendO ? C.pendO + ' ' : '') + f.o.trim(); continue; }
    r = merge(C.pend, r); C.pend = null; C.pendO = '';
    if (r.shift) C.shift = true;
    let days;
    if (r.specs.length) {
      days = resolve(r.specs);
      // «el 31 de febrero»: un día que no existe no se lleva lo demás a otra fecha
      if (!days.length) { unknown.push(f.o.trim()); continue; }
      C.days = days; C.repeat = r.repeat; C.per = r.per || '';
    }
    else if (r.week) { days = null; C.days = null; C.repeat = false; C.per = ''; }
    else { days = C.days; if (r.per) C.per = r.per; }
    const repeat = r.specs.length ? r.repeat : (r.repeat || C.repeat);
    const per = r.per || C.per;
    let start = null, min = r.dur ?? null;
    if (r.range) {
      const a = tconv(...r.range.slice(0, 4), per), b0 = tconv(...r.range.slice(4, 8), per);
      if (a != null && b0 != null) { let b = b0; if (b <= a && b + 720 > a) b += 720; if (b > a) { start = a; min = b - a; } }
    } else if (r.at) start = tconv(...r.at, per);
    const D0 = (days || [base0])[0];
    // «a las 8» después de una sesión de tarde ese mismo día: son las 20:00
    if (start != null && !per && start < 720 && C.last?.date === D0 && C.last.start >= 720 && start + 720 >= C.last.start && !(r.at && /\d[:.]\d/.test(r.at.join(':')) && +r.at[0] < 10 && r.at[0].length === 2)) start += 720;
    // Solo el momento del día («por la tarde estadística»): a la hora típica, o justo después de lo anterior de ese rato
    if (start == null && r.per && (r.dur || r.kind === 'fecha' || r.content) || start == null && per && (r.dur || r.kind === 'fecha')) {
      start = PERT[r.per || per];
      if (C.last?.date === D0 && C.last.per === (r.per || per) && C.last.end > start) start = C.last.end;
    }
    const timed = start != null;
    const D = days || [base0];
    const out = [];
    if (r.kind === 'rest') { D.forEach(d => out.push({ k: 'fecha', date: d, time: '', min: 0, title: 'Descanso', repeat })); }
    else if (r.kind === 'exam') D.forEach(d => out.push({ k: 'exam', date: d, time: timed ? hm(start) : '', title: r.title || 'Examen', subj: r.subj }));
    else if (r.kind === 'task') D.forEach(d => out.push({ k: 'task', date: d, title: r.title || 'Entrega', subj: r.subj }));
    else if (r.kind === 'fecha') D.forEach(d => out.push({ k: 'fecha', date: d, time: timed ? hm(start) : '', min: min || 60, title: r.title || 'Clase', subj: r.subj, repeat }));
    else if ((timed || r.dur) && (r.content || r.goals)) {
      const ss = D.map(d => ({ k: 'estudio', date: d, time: hm(start ?? PERT.tarde), min: min || 60, subj: r.subj, topics: r.topics, title: r.title, repeat, goals: [...(r.goals || [])] }));
      out.push(...ss); C.lastSess = ss;
      C.last = { date: D0, start: start ?? PERT.tarde, end: (start ?? PERT.tarde) + (min || 60), per: r.per || per };
      if (r.goals) C.lastGoal = txt => ss.forEach(s => s.goals.push(txt));
    } else if (r.goals && !r.content && !r.specs.length && C.lastSess) {
      // «…, objetivo: …» justo después de una sesión: es de esa sesión
      const ss = C.lastSess; r.goals.forEach(g => ss.forEach(s => s.goals.push(g))); C.lastGoal = txt => ss.forEach(s => s.goals.push(txt)); continue;
    } else if (r.goals || (r.content && (r.subj || r.topicNums.length || /^[a-z]+(?:ar|er|ir)(?:se|lo|la|los|las)?\b/.test(norm(r.title))))) {
      const label = r.goals ? '' : r.title || (r.subj ? 'Estudiar ' + (subjects.find(s => s.id === r.subj)?.name || '') : '');
      const texts = r.goals ? r.goals.map(x => (r.title ? r.title + ': ' : '') + x) : [label];
      const week = r.week && !r.specs.length && !days;
      const mk = (txt, gs = r.gsubj) => week ? [{ k: 'goal', scope: 'week', date: monday(base()), title: txt, subj: gs }] : D.map(d => ({ k: 'goal', scope: 'day', date: d, title: txt, subj: gs }));
      const made = texts.filter(Boolean).flatMap(x => mk(x)); out.push(...made);
      C.lastGoal = txt => { items.push(...mk(txt, matchSubj(norm(txt), subjects)?.id || '')); };
      C.lastSess = null;
    } else { if (f.n.replace(/[^a-z]/g, '').length >= 3) unknown.push(f.o.trim()); continue; }
    if (!out.some(x => x.k === 'estudio')) C.lastSess = null;
    items.push(...out);
    if (items.length > 80) break;
  }
  // Al final quedó solo un día suelto («… y el jueves»): no se sabe qué hacer con él
  if (C.pend && !C.pend.time && C.pend.specs.length) unknown.push(C.pendO);
  // Lo último era solo una hora («… de 9 a 11»): una sesión sin asignatura
  if (C.pend?.time) {
    const r = C.pend, days = r.specs.length ? resolve(r.specs) : C.days || [base0];
    const per = r.per || C.per;
    let start = r.at ? tconv(...r.at, per) : r.range ? tconv(...r.range.slice(0, 4), per) : null, min = r.dur || 60;
    if (r.range && start != null) { let b = tconv(...r.range.slice(4, 8), per); if (b != null) { if (b <= start && b + 720 > start) b += 720; if (b > start) min = b - start; } }
    days.forEach(d => items.push({ k: 'estudio', date: d, time: hm(start ?? PERT[per] ?? PERT.tarde), min, subj: '', topics: [], title: 'Estudio', repeat: r.repeat, goals: [] }));
  }
  return { items: items.slice(0, 80), unknown };
}
