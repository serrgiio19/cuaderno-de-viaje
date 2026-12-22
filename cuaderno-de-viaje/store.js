// Almacenamiento: "local" (IndexedDB, solo este dispositivo) y "cloud" (Firebase Firestore, compartido).
// Las dos exponen la misma interfaz:
//   watchTrip(id, {meta, stops, todos, photos, diary, status, error}) -> unsubscribe
//   set(path, data), del(path), setMany([[path,data]]), getFull(tripId, photoId), getMeta(tripId), deleteTrip(id)

// «exps» (gastos de versiones anteriores) ya no se lee, pero se borra al borrar un viaje.
// «diary» (el diario de cada día) llegó en la v20 y necesita las reglas de Firebase de esa versión.
const KINDS = ['stops', 'todos', 'photos', 'diary'];

/* ---------- local (IndexedDB) ---------- */
function idb() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open('cuaderno-viaje', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('full'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}
const req = r => r instanceof Promise ? r : new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const rng = (a, b) => { try { return IDBKeyRange.bound(a, b); } catch { return { lower: a, upper: b }; } };
// Si el navegador no deja usar IndexedDB (modo privado, vistas incrustadas), se guarda en memoria mientras la página esté abierta.
function memDB() {
  const S = { docs: new Map(), full: new Map() };
  const inR = (k, r) => r && typeof r === 'object' ? k >= r.lower && k <= r.upper : k === r;
  const keys = (m, r) => [...m.keys()].filter(k => inR(k, r)).sort();
  return { memory: true, transaction: n => ({ objectStore: () => { const m = S[n]; return {
    getAllKeys: r => Promise.resolve(keys(m, r)), getAll: r => Promise.resolve(keys(m, r).map(k => m.get(k))),
    get: k => Promise.resolve(m.get(k)), put: (v, k) => { m.set(k, v); return Promise.resolve(); },
    delete: r => { for (const k of keys(m, r)) m.delete(k); return Promise.resolve(); } }; } }) };
}

export async function localStore() {
  let dbp = null;
  const db = () => dbp ??= idb().catch(() => memDB());
  const tx = async (store, mode) => (await db()).transaction(store, mode).objectStore(store);
  const watchers = new Map(); // tripId -> Set(callbacks)
  const cache = new Map();    // tripId -> Map(path -> data)
  const isFull = p => p.split('/')[2] === 'full';
  async function load(id) {
    if (cache.has(id)) return cache.get(id);
    const m = new Map();
    const s = await tx('docs', 'readonly');
    const range = rng('trips/' + id, 'trips/' + id + '￿');
    const [keys, vals] = await Promise.all([req(s.getAllKeys(range)), req(s.getAll(range))]);
    keys.forEach((k, i) => { if (k === 'trips/' + id || k.startsWith('trips/' + id + '/')) m.set(k, vals[i]); });
    cache.set(id, m);
    return m;
  }
  function emit(id) {
    const m = cache.get(id), ws = watchers.get(id);
    if (!m || !ws) return;
    const base = 'trips/' + id;
    const out = { meta: m.get(base) ?? null };
    for (const k of KINDS) out[k] = [...m.entries()].filter(([p]) => p.startsWith(base + '/' + k + '/')).map(([p, v]) => ({ ...v, id: p.split('/').pop() }));
    for (const cb of ws) { cb.meta(out.meta, false); for (const k of KINDS) cb[k](out[k], false); cb.status?.({ pending: false, cache: false, fotos: 0 }); }
  }
  const tripOf = p => p.split('/')[1];
  async function set(p, data) {
    const v = JSON.parse(JSON.stringify(data));
    if (isFull(p)) { await req((await tx('full', 'readwrite')).put(v, p)); return; }
    (await load(tripOf(p))).set(p, v); emit(tripOf(p));
    await req((await tx('docs', 'readwrite')).put(v, p));
  }
  async function del(p) {
    if (isFull(p)) { await req((await tx('full', 'readwrite')).delete(p)); return; }
    (await load(tripOf(p))).delete(p); emit(tripOf(p));
    await req((await tx('docs', 'readwrite')).delete(p));
  }
  return {
    kind: 'local',
    watchTrip(id, cb) {
      if (!watchers.has(id)) watchers.set(id, new Set());
      watchers.get(id).add(cb);
      load(id).then(() => emit(id)).catch(() => cb.meta(null, false));
      return () => watchers.get(id)?.delete(cb);
    },
    set, del,
    async setMany(list, onProgress) { let i = 0; for (const [p, d] of list) { await set(p, d); onProgress?.(++i, list.length); } },
    async getFull(tid, pid) { return await req((await tx('full', 'readonly')).get('trips/' + tid + '/full/' + pid)) ?? null; },
    async getMeta(id) { return (await load(id)).get('trips/' + id) ?? null; },
    async deleteTrip(id) {
      const m = await load(id);
      for (const p of [...m.keys()]) await del(p);
      const s = await tx('full', 'readwrite');
      await req(s.delete(rng('trips/' + id + '/full/', 'trips/' + id + '/full/￿')));
      cache.delete(id);
    },
  };
}

/* ---------- cloud (Firebase Firestore) ---------- */
export async function cloudStore(config) {
  const { initializeApp } = await import('./lib/firebase-app.js');
  const F = await import('./lib/firebase-firestore.js');
  const app = initializeApp(config);
  let db;
  try {
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager(), cacheSizeBytes: 150 * 1024 * 1024 }) });
  } catch { db = F.getFirestore(app); }
  const ref = p => F.doc(db, ...p.split('/'));
  return {
    kind: 'cloud',
    watchTrip(id, cb) {
      // pending: hay cambios de este móvil sin confirmar; cache: lo que se ve aún no lo ha confirmado la nube; fotos: cuántas quedan por subir
      const pend = {}, cache = {}; let fotos = 0;
      const status = () => cb.status?.({ pending: Object.values(pend).some(Boolean), cache: Object.values(cache).some(Boolean), fotos });
      const opts = { includeMetadataChanges: true };
      const un = [F.onSnapshot(F.doc(db, 'trips', id), opts, s => {
        pend.meta = s.metadata.hasPendingWrites; cache.meta = s.metadata.fromCache;
        cb.meta(s.exists() ? s.data() : null, s.metadata.fromCache); status();
      }, e => cb.error?.(e))];
      for (const k of KINDS) un.push(F.onSnapshot(F.collection(db, 'trips', id, k), opts, s => {
        pend[k] = s.metadata.hasPendingWrites; cache[k] = s.metadata.fromCache; if (k === 'photos') fotos = s.docs.filter(d => d.metadata.hasPendingWrites).length;
        cb[k](s.docs.map(d => ({ ...d.data(), id: d.id })), s.metadata.fromCache); status();
      }, e => { delete pend[k]; delete cache[k]; cb.error?.(e, k); status(); }));
      return () => un.forEach(u => u());
    },
    // Con caché persistente las escrituras se aplican al momento en local y se envían cuando hay conexión:
    // no hace falta esperar a que el servidor confirme.
    // La ficha del viaje (trips/{id}) se escribe con merge: una versión antigua de la app que no conoce un campo nuevo no lo borra.
    set: (p, d) => p.split('/').length === 2 ? F.setDoc(ref(p), JSON.parse(JSON.stringify(d)), { merge: true }) : F.setDoc(ref(p), JSON.parse(JSON.stringify(d))),
    del: p => F.deleteDoc(ref(p)),
    async setMany(list, onProgress) {
      // Las fotos grandes van una a una: un lote no puede pasar de 10 MB.
      const bad = new Set(), ps = [], sent = (pr, k) => ps.push(pr.catch(e => { console.warn(e); bad.add(k || 'meta'); }));
      for (const [p, d] of list.filter(([p]) => p.split('/')[2] === 'full')) sent(F.setDoc(ref(p), d), 'full');
      list = list.filter(([p]) => p.split('/')[2] !== 'full');
      // Un lote entra entero o no entra: cada tipo de dato va en los suyos, para que un permiso que falte no arrastre a los demás.
      const kinds = [...new Set(list.map(([p]) => p.split('/')[2]))]; let n = 0;
      for (const k of kinds) { const xs = list.filter(([p]) => p.split('/')[2] === k);
        for (let i = 0; i < xs.length; i += 50) {
          const b = F.writeBatch(db), part = xs.slice(i, i + 50);
          for (const [p, d] of part) b.set(ref(p), JSON.parse(JSON.stringify(d)));
          sent(b.commit(), k); n += part.length;
          onProgress?.(n, list.length);
        } }
      // No se espera al servidor (sin conexión no contestaría): quien lo necesite, que espere a «done»: da los tipos
      // de dato que la nube ha rechazado ([] si lo tiene todo).
      return { done: Promise.all(ps).then(() => [...bad]) };
    },
    async getFull(tid, pid) {
      const s = await F.getDoc(F.doc(db, 'trips', tid, 'full', pid));
      return s.exists() ? s.data() : null;
    },
    async getMeta(id) {
      const s = await F.getDoc(F.doc(db, 'trips', id));
      return s.exists() ? s.data() : null;
    },
    async deleteTrip(id) {
      for (const k of [...KINDS, 'exps', 'full']) {
        const s = await F.getDocs(F.collection(db, 'trips', id, k));
        for (let i = 0; i < s.docs.length; i += 400) {
          const b = F.writeBatch(db);
          s.docs.slice(i, i + 400).forEach(d => b.delete(d.ref));
          await b.commit();
        }
      }
      await F.deleteDoc(F.doc(db, 'trips', id));
    },
  };
}
