// Plan de estudio: perfiles, cifrado y guardado.
//
// Cada estudiante tiene un perfil. Con su PIN se calculan dos cosas que nunca salen del navegador juntas con el PIN:
//  - una clave (KEK) que abre su clave de datos (DEK), con la que se cifra todo lo que guarda;
//  - una contraseña larga para su cuenta de Firebase Authentication (Firebase nunca ve el PIN).
// Las reglas de Firestore solo dejan leer y escribir los datos de un perfil a su propia cuenta.
// Los perfiles viven dentro de un grupo (grupos/{código}): sin el código no se ven ni se pueden crear perfiles.
// Sin Firebase (config.js a null) todo se guarda cifrado en este dispositivo.
import { firebaseConfig } from './config.js';

const te = new TextEncoder(), td = new TextDecoder();
export const b64 = u => { u = new Uint8Array(u); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
export const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
export const rid = (n = 16) => [...rand(n)].map(x => '0123456789abcdefghijklmnopqrstuvwxyz'[x % 36]).join('');
const ITER = 310000;
const DOMAIN = 'perfiles.plan-estudio.app'; // correos inventados: Firebase no envía nada a esta dirección

export class StoreError extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }

async function deriveAll(pin, salt, iter) {
  const k = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: ub64(salt), iterations: iter, hash: 'SHA-256' }, k, 512));
  return { kek: await aesKey(bits.slice(0, 32)), authPw: b64(bits.slice(32)) };
}
const aesKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function enc(key, obj) {
  const iv = rand(12);
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)));
  return { iv: b64(iv), c: b64(c) };
}
export async function dec(key, e) {
  const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(e.iv) }, key, ub64(e.c));
  return JSON.parse(td.decode(p));
}
async function openKey(kek, wrapped) {
  try { return (await dec(kek, wrapped)).k; } catch { throw new StoreError('pin'); }
}
async function session(p, dekRaw, authPw, wrapped) {
  return { p, dek: await aesKey(ub64(dekRaw)), dekRaw, authPw, wrapped };
}
const withTimeout = (pr, ms) => Promise.race([pr, new Promise((_, r) => setTimeout(() => r(new StoreError('offline')), ms))]);

// Descifra una lista de documentos guardando lo ya descifrado (cada cambio no vuelve a descifrarlo todo)
function decryptor(key) {
  const cache = new Map();
  return async raw => {
    const m = {};
    for (const e of raw) {
      if (!e || e.id === '_key' || !e.c) continue;
      try { let o = cache.get(e.c); if (!o) { o = await dec(key, e); cache.set(e.c, o); } m[o.id || e.id] = o; } catch { /* no es de esta clave */ }
    }
    return m;
  };
}

/* ---------- en este dispositivo ---------- */
function localStore() {
  const LS = 'plan-estudio-v3';
  const read = () => { try { return JSON.parse(localStorage.getItem(LS)) || { p: {}, i: {} }; } catch { return { p: {}, i: {} }; } };
  const write = d => { try { localStorage.setItem(LS, JSON.stringify(d)); } catch { throw new StoreError('full', 'Este navegador no deja guardar más datos'); } };
  const pSubs = new Set(), iSubs = new Map();
  const emitP = () => { const v = Object.values(read().p); pSubs.forEach(f => f(v, false)); };
  const emitI = pid => { const f = iSubs.get(pid); if (f) f(Object.values(read().i[pid] || {})); };
  addEventListener('storage', e => { if (e.key === LS) { emitP(); iSubs.forEach((_, pid) => emitI(pid)); } });
  const keyDoc = pid => read().i[pid]?._key;
  return {
    kind: 'local',
    needsGroup: false,
    async checkGroup() {},
    setGroup() {},
    async signOut() {},
    watchProfiles(cb) { pSubs.add(cb); cb(Object.values(read().p), false); return () => pSubs.delete(cb); },
    async createProfile({ name, color, pin }) {
      const id = rid(20), salt = b64(rand(16)), { kek } = await deriveAll(pin, salt, ITER), dekRaw = b64(rand(32));
      const wrapped = await enc(kek, { k: dekRaw });
      const p = { id, name, color, salt, iter: ITER, created: Date.now() };
      const d = read(); d.p[id] = p; d.i[id] = { _key: { id: '_key', ...wrapped } }; write(d); emitP();
      return session(p, dekRaw, '', wrapped);
    },
    async unlock(p, pin) {
      const { kek } = await deriveAll(pin, p.salt, p.iter), w = keyDoc(p.id);
      if (!w) throw new StoreError('nokey');
      return session(p, await openKey(kek, w), '', w);
    },
    async unlockSecret(p, sec) { return session(p, sec.dekRaw, '', keyDoc(p.id)); },
    watchItems(s, cb) {
      let ver = 0; const d = decryptor(s.dek), run = async raw => { const v = ++ver, m = await d(raw); if (v === ver) cb(m, { fromCache: false, pending: false }); };
      iSubs.set(s.p.id, run); run(Object.values(read().i[s.p.id] || {}));
      return () => iSubs.delete(s.p.id);
    },
    async put(s, obj) { const e = await enc(s.dek, obj), d = read(); (d.i[s.p.id] ||= {})[obj.id] = { id: obj.id, ...e }; write(d); emitI(s.p.id); },
    async del(s, id) { const d = read(); if (d.i[s.p.id]) delete d.i[s.p.id][id]; write(d); emitI(s.p.id); },
    async changePin(s, pin) {
      const salt = b64(rand(16)), { kek } = await deriveAll(pin, salt, ITER), wrapped = await enc(kek, { k: s.dekRaw });
      const d = read(); d.p[s.p.id] = { ...d.p[s.p.id], salt, iter: ITER }; d.i[s.p.id]._key = { id: '_key', ...wrapped }; write(d);
      s.p = d.p[s.p.id]; s.wrapped = wrapped; emitP();
    },
    async deleteProfile(s) { const d = read(); delete d.p[s.p.id]; delete d.i[s.p.id]; write(d); emitP(); },
    async checkPin(s, pin) { try { const { kek } = await deriveAll(pin, s.p.salt, s.p.iter); await openKey(kek, s.wrapped); return true; } catch { return false; } },
    netState: () => ({ online: true }),
  };
}

/* ---------- en la nube (Firebase) ---------- */
async function cloudStore(cfg) {
  const { initializeApp } = await import('./lib/firebase-app.js');
  const F = await import('./lib/firebase-firestore.js');
  const A = await import('./lib/firebase-auth.js');
  const app = initializeApp(cfg);
  let db;
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
  catch { db = F.getFirestore(app); }
  // Sin el módulo de «entrar con Google» (ventanas emergentes): así no carga un marco de Google al arrancar en el móvil
  let auth;
  try { auth = A.initializeAuth(app, { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence] }); }
  catch { auth = A.getAuth(app); }
  await auth.authStateReady();
  const email = p => p.login + '@' + DOMAIN;
  let grp = null, unP = null;
  const pRef = uid => F.doc(db, 'grupos', grp, 'perfiles', uid);
  const iCol = uid => F.collection(db, 'grupos', grp, 'perfiles', uid, 'items');
  const iRef = (uid, id) => F.doc(db, 'grupos', grp, 'perfiles', uid, 'items', id);
  const kRef = uid => iRef(uid, '_key');
  const mapAuth = e => {
    const c = e?.code || '';
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return new StoreError('pin');
    if (/too-many-requests/.test(c)) return new StoreError('wait');
    if (/network-request-failed/.test(c)) return new StoreError('offline');
    if (/operation-not-allowed|configuration-not-found|admin-restricted/.test(c)) return new StoreError('setup', 'Falta activar «Correo electrónico/contraseña» en Firebase Authentication.');
    return new StoreError('other', e?.message);
  };
  // Con conexión siempre se vuelve a entrar en la cuenta: si el PIN se cambió en otro dispositivo, la sesión
  // guardada aquí ya no vale (Firebase la anula) y daría errores al leer o guardar. Sin conexión, sirve la guardada.
  async function signInAs(p, authPw) {
    if (!navigator.onLine) { if (auth.currentUser?.uid === p.id) return; throw new StoreError('offline'); }
    try { await A.signInWithEmailAndPassword(auth, email(p), authPw); } catch (e) { throw mapAuth(e); }
  }
  async function readKey(uid) {
    let snap;
    try { snap = await withTimeout(F.getDoc(kRef(uid)), 12000); } catch (e) { if (e.code === 'offline') throw e; snap = await F.getDocFromCache(kRef(uid)).catch(() => null); }
    if (!snap?.exists()) throw new StoreError(navigator.onLine ? 'nokey' : 'offline');
    return snap.data();
  }
  let net = { online: navigator.onLine, pending: false, fromCache: false };
  return {
    kind: 'cloud',
    needsGroup: true,
    // Comprueba en el servidor que el grupo existe (lo crea quien monta la app, en la consola de Firebase)
    async checkGroup(code) {
      if (!navigator.onLine) throw new StoreError('offline');
      let snap;
      try { snap = await withTimeout(F.getDocFromServer(F.doc(db, 'grupos', code)), 10000); }
      catch (e) {
        if (/permission/i.test(e?.code || '')) throw new StoreError('rules', 'Firebase no deja leer el grupo. Revisa que has publicado las reglas de firestore.rules.');
        throw new StoreError('offline');
      }
      if (!snap.exists()) throw new StoreError('nogroup');
    },
    // Usa un grupo ya comprobado (sin esperar a la red: así abre al momento aunque no haya conexión)
    setGroup(code) { grp = code; },
    watchProfiles(cb, onErr) {
      unP?.();
      unP = F.onSnapshot(F.collection(db, 'grupos', grp, 'perfiles'), { includeMetadataChanges: true },
        s => cb(s.docs.map(d => d.data()), s.metadata.fromCache), e => onErr?.(e));
      return unP;
    },
    async signOut() { try { await A.signOut(auth); } catch {} },
    async createProfile({ name, color, pin }) {
      if (!navigator.onLine) throw new StoreError('offline');
      const login = rid(20), salt = b64(rand(16)), { kek, authPw } = await deriveAll(pin, salt, ITER);
      let cred;
      try { cred = await A.createUserWithEmailAndPassword(auth, login + '@' + DOMAIN, authPw); } catch (e) { throw mapAuth(e); }
      const uid = cred.user.uid, dekRaw = b64(rand(32)), wrapped = await enc(kek, { k: dekRaw });
      const p = { id: uid, login, name, color, salt, iter: ITER, created: Date.now() };
      const b = F.writeBatch(db);
      b.set(pRef(uid), p);
      b.set(kRef(uid), { id: '_key', ...wrapped });
      try { await withTimeout(b.commit(), 15000); }
      catch (e) { await A.deleteUser(cred.user).catch(() => {}); throw e.code === 'offline' ? e : new StoreError('rules', 'Firebase no ha dejado guardar el perfil. Revisa que has publicado las reglas de firestore.rules.'); }
      return session(p, dekRaw, authPw, wrapped);
    },
    async unlock(p, pin) {
      const { kek, authPw } = await deriveAll(pin, p.salt, p.iter);
      await signInAs(p, authPw);
      const w = await readKey(p.id);
      return session(p, await openKey(kek, w), authPw, w);
    },
    async unlockSecret(p, sec) {
      await signInAs(p, sec.authPw);
      return session(p, sec.dekRaw, sec.authPw, await readKey(p.id).catch(() => null));
    },
    watchItems(s, cb) {
      let ver = 0; const d = decryptor(s.dek);
      return F.onSnapshot(iCol(s.p.id), { includeMetadataChanges: true }, async snap => {
        const v = ++ver, m = await d(snap.docs.map(x => x.data())); if (v !== ver) return;
        net = { online: navigator.onLine, pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        cb(m, { fromCache: snap.metadata.fromCache, pending: snap.metadata.hasPendingWrites });
      }, e => cb.error?.(e));
    },
    // Con la caché persistente, la escritura se aplica al momento aquí y se envía cuando hay conexión
    async put(s, obj) { await F.setDoc(iRef(s.p.id, obj.id), { id: obj.id, ...(await enc(s.dek, obj)) }); },
    async del(s, id) { await F.deleteDoc(iRef(s.p.id, id)); },
    async changePin(s, pin) {
      if (!navigator.onLine) throw new StoreError('offline');
      const user = auth.currentUser;
      if (!user || user.uid !== s.p.id) throw new StoreError('auth');
      const salt = b64(rand(16)), { kek, authPw } = await deriveAll(pin, salt, ITER), wrapped = await enc(kek, { k: s.dekRaw });
      const reauth = () => A.reauthenticateWithCredential(user, A.EmailAuthProvider.credential(email(s.p), s.authPw));
      try { await A.updatePassword(user, authPw); }
      catch (e) { if (!/requires-recent-login/.test(e.code)) throw mapAuth(e); await reauth(); await A.updatePassword(user, authPw); }
      try {
        const b = F.writeBatch(db);
        b.update(pRef(s.p.id), { salt, iter: ITER });
        b.set(kRef(s.p.id), { id: '_key', ...wrapped });
        await withTimeout(b.commit(), 15000);
      } catch (e) { await A.updatePassword(user, s.authPw).catch(() => {}); throw new StoreError('offline'); }
      s.p = { ...s.p, salt, iter: ITER }; s.authPw = authPw; s.wrapped = wrapped;
    },
    async deleteProfile(s, ids) {
      const user = auth.currentUser;
      if (!user || user.uid !== s.p.id) throw new StoreError('auth');
      const all = [...ids, '_key'];
      for (let i = 0; i < all.length; i += 400) {
        const b = F.writeBatch(db);
        all.slice(i, i + 400).forEach(id => b.delete(iRef(s.p.id, id)));
        await withTimeout(b.commit(), 20000);
      }
      await withTimeout(F.deleteDoc(pRef(s.p.id)), 15000);
      try { await A.deleteUser(user); }
      catch { await A.reauthenticateWithCredential(user, A.EmailAuthProvider.credential(email(s.p), s.authPw)).then(() => A.deleteUser(user)).catch(() => {}); }
    },
    async checkPin(s, pin) { try { const { kek } = await deriveAll(pin, s.p.salt, s.p.iter); await openKey(kek, s.wrapped); return true; } catch { return false; } },
    netState: () => ({ ...net, online: navigator.onLine }),
  };
}

export async function openStore() {
  if (!window.crypto?.subtle) throw new StoreError('crypto', 'Este navegador no permite cifrar los datos. Ábrela con https.');
  return firebaseConfig ? cloudStore(firebaseConfig) : localStore();
}

/* ---------- huella / Face ID (passkey con la extensión PRF) ----------
   La passkey del dispositivo da un secreto que solo sale tras tu huella. Con él se cifra, en este dispositivo,
   lo necesario para entrar. Si el dispositivo no da ese secreto (navegadores antiguos), no se activa. */
const pkKey = pid => 'plan-estudio-huella-' + pid;
export const hasPasskey = pid => { try { return !!localStorage.getItem(pkKey(pid)); } catch { return false; } };
export const removePasskey = pid => { try { localStorage.removeItem(pkKey(pid)); } catch {} };
export async function passkeyAvailable() {
  try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; }
}
async function prfGet(idB64, salt) {
  const a = await navigator.credentials.get({ publicKey: {
    challenge: rand(32), allowCredentials: [{ type: 'public-key', id: ub64(idB64) }], userVerification: 'required', timeout: 60000,
    extensions: { prf: { eval: { first: salt } } } } });
  return a?.getClientExtensionResults?.().prf?.results?.first || null;
}
export async function enablePasskey(s) {
  const salt = rand(32);
  const cred = await navigator.credentials.create({ publicKey: {
    rp: { name: 'Plan de estudio' },
    user: { id: rand(16), name: s.p.name, displayName: s.p.name },
    challenge: rand(32),
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
    timeout: 60000, extensions: { prf: { eval: { first: salt } } } } });
  const ext = cred.getClientExtensionResults?.() || {};
  if (ext.prf && ext.prf.enabled === false) throw new StoreError('noprf');
  const id = b64(cred.rawId);
  let out = ext.prf?.results?.first;
  if (!out) out = await prfGet(id, salt);
  if (!out) throw new StoreError('noprf');
  const k = await aesKey(new Uint8Array(out).slice(0, 32));
  const w = await enc(k, { dekRaw: s.dekRaw, authPw: s.authPw || '' });
  localStorage.setItem(pkKey(s.p.id), JSON.stringify({ id, salt: b64(salt), w }));
}
export async function passkeySecret(pid) {
  const r = JSON.parse(localStorage.getItem(pkKey(pid)) || 'null');
  if (!r) throw new StoreError('nopk');
  const out = await prfGet(r.id, ub64(r.salt));
  if (!out) throw new StoreError('noprf');
  try { return await dec(await aesKey(new Uint8Array(out).slice(0, 32)), r.w); } catch { throw new StoreError('pkstale'); }
}
