// Plan de estudio: funcionamiento sin conexión
// Sube SHELL (v1 → v2…) cada vez que publiques cambios, para que los móviles cojan la versión nueva.
const SHELL = 'pde-shell-v1';
// La página se guarda como './' (no 'index.html'): Vercel redirige /index.html a / y una respuesta redirigida no sirve para abrir la app.
const FILES = ['./', 'app.js', 'dictado.js', 'store.js', 'config.js', 'styles.css', 'manifest.webmanifest', 'icons/favicon-48.png', 'icons/icon-192.png',
  'lib/firebase-app.js', 'lib/firebase-firestore.js', 'lib/firebase-auth.js'];

const clean = async res => res.redirected ? new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers }) : res;

self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => Promise.all(FILES.map(async f => {
  const res = await fetch(f, { cache: 'reload' }); if (!res.ok) throw new Error(f + ' ' + res.status); await c.put(f, await clean(res)); })))
  .then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pde-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return; // Firebase y tipografías: siempre a la red
  // Archivos de la app: responde con la caché y actualiza por detrás
  const nav = r.mode === 'navigate', key = nav ? './' : r;
  e.respondWith(caches.open(SHELL).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(nav ? './' : r).then(async res => { if (res.ok) { const ok = await clean(res); c.put(key, ok.clone()); return ok; } return res; }).catch(() => hit || Response.error());
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net; }));
});

// Al tocar un aviso (fin del pomodoro), vuelve a la app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
