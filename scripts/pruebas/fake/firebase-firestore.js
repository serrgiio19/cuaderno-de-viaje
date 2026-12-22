// Firestore falso, en memoria, solo para las pruebas. window.__deny = ['todos'] simula reglas sin publicar para esa colección.
const DB = window.__fakeDB = new Map(window.__seed || []), subs = new Set();
export const persistentLocalCache = () => ({}), persistentMultipleTabManager = () => ({});
export const initializeFirestore = () => ({}), getFirestore = () => ({});
export const doc = (db, ...p) => ({ t: 'doc', path: p.join('/') });
export const collection = (db, ...p) => ({ t: 'col', path: p.join('/') });
const denied = path => (window.__deny || []).includes(path.split('/')[2]);
const meta = { hasPendingWrites: false, fromCache: false };
const sDoc = path => { const d = DB.get(path); return { id: path.split('/').pop(), ref: { t: 'doc', path }, exists: () => d !== undefined, data: () => d === undefined ? undefined : structuredClone(d), metadata: meta }; };
const sCol = path => ({ docs: [...DB.keys()].filter(k => k.split('/').slice(0, -1).join('/') === path).map(sDoc), metadata: meta });
const fire = s => s.cb(s.ref.t === 'doc' ? sDoc(s.ref.path) : sCol(s.ref.path));
const changed = path => { const par = path.split('/').slice(0, -1).join('/'); for (const s of subs) if (s.ref.t === 'doc' ? s.ref.path === path : s.ref.path === par) fire(s); };
export function onSnapshot(ref, opts, cb, err) { if (denied(ref.path)) { setTimeout(() => err?.({ code: 'permission-denied' }), 5); return () => {}; } const s = { ref, cb }; subs.add(s); setTimeout(() => subs.has(s) && fire(s), 5); return () => subs.delete(s); }
// Como el Firestore de verdad: con { merge: true } solo cambian los campos enviados. window.__reject = 'photos' hace que el servidor rechace esa colección.
const refused = path => window.__reject && path.split('/')[2] === window.__reject;
export async function setDoc(ref, d, o) { (window.__writes ||= []).push([ref.path, structuredClone(d)]); if (refused(ref.path)) throw Object.assign(new Error('rechazado'), { code: 'resource-exhausted' }); if (o?.merge) d = { ...DB.get(ref.path), ...d };
  if (denied(ref.path)) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); DB.set(ref.path, structuredClone(d)); changed(ref.path); }
export async function deleteDoc(ref) { DB.delete(ref.path); changed(ref.path); }
export async function getDoc(ref) { return sDoc(ref.path); }
export async function getDocs(ref) { return sCol(ref.path); }
// Un lote se guarda entero o no se guarda (como el de verdad), y avisa cuando ya está todo.
export function writeBatch() { const ops = []; return { set: (r, d, o) => ops.push([r, d, o]), delete: r => ops.push([r]), commit: async () => {
  for (const [r] of ops) { if (denied(r.path)) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); if (refused(r.path)) throw Object.assign(new Error('rechazado'), { code: 'resource-exhausted' }); }
  for (const [r, d, o] of ops) { if (d === undefined) DB.delete(r.path); else DB.set(r.path, structuredClone(o?.merge ? { ...DB.get(r.path), ...d } : d)); }
  const pars = new Map(ops.map(([r]) => [r.path.split('/').slice(0, -1).join('/'), r.path])); for (const x of pars.values()) changed(x); } }; }
