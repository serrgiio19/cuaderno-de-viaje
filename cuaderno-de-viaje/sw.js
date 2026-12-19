// Cuaderno de viaje: funcionamiento sin conexión
// Al activar una versión nueva solo se borran las copias viejas de la app: las teselas y los billetes guardados se conservan.
const SHELL = 'cdv-shell-v23', TILES = 'cdv-tiles-v1', MAX_TILES = 1500;
// La página se guarda como './' (no 'index.html'): algunos alojamientos, como Vercel, redirigen /index.html a /,
// y una respuesta redirigida no sirve para abrir la app (el navegador da error al usarla).
const FILES = ['./', 'app.js', 'store.js', 'config.js', 'manifest.webmanifest', 'icons/favicon-48.png', 'icons/icon-192.png',
  'lib/leaflet.js', 'lib/leaflet.css', 'lib/xlsx.full.min.js', 'lib/jszip.min.js', 'lib/firebase-app.js', 'lib/firebase-firestore.js',
  'paises.js', 'lib/country-coder.js', 'lib/pdf.js', 'lib/pdf.worker.js'];

// Copia limpia de una respuesta que llegó tras una redirección (si no, el navegador la rechaza al abrir la página)
const clean = async res => res.redirected ? new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers }) : res;

self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => Promise.all(FILES.map(async f => {
  const res = await fetch(f, { cache: 'reload' }); if (!res.ok) throw new Error(f + ' ' + res.status); await c.put(f, await clean(res)); })))
  .then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cdv-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

async function trimTiles() { const c = await caches.open(TILES), ks = await c.keys(); for (let i = 0; i < ks.length - MAX_TILES; i++) await c.delete(ks[i]); }

self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // Teselas del mapa: primero la caché, para ver el mapa sin conexión
  if (/^tile\.openstreetmap\.org$/.test(u.hostname)) {
    e.respondWith(caches.open(TILES).then(async c => { const hit = await c.match(r); if (hit) return hit;
      const res = await fetch(r); if (res.ok || res.type === 'opaque') { c.put(r, res.clone()); trimTiles(); } return res; }));
    return; }
  if (u.origin !== location.origin) return; // Firestore, buscador de mapas, etc.: siempre a la red
  // Archivos de la app: responde con la caché y actualiza por detrás
  const nav = r.mode === 'navigate', key = nav ? './' : r;
  e.respondWith(caches.open(SHELL).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(nav ? './' : r).then(async res => { if (res.ok) { const ok = await clean(res); c.put(key, ok.clone()); return ok; } return res; }).catch(() => hit || Response.error());
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net; }));
});
