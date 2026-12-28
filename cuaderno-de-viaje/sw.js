// Cuaderno de viaje: funcionamiento sin conexión
// Al activar una versión nueva solo se borran las copias viejas de la app: las teselas y los billetes guardados se conservan.
const SHELL = 'cdv-shell-v29', TILES = 'cdv-tiles-v1', MAX_TILES = 1500;
// La página se guarda como './' (no 'index.html'): algunos alojamientos, como Vercel, redirigen /index.html a /,
// y una respuesta redirigida no sirve para abrir la app (el navegador da error al usarla).
const FILES = ['./', 'app.js', 'store.js', 'config.js', 'manifest.webmanifest', 'icons/favicon-48.png', 'icons/icon-192.png',
  'lib/leaflet.js', 'lib/leaflet.css', 'lib/xlsx.full.min.js', 'lib/jszip.min.js', 'lib/firebase-app.js', 'lib/firebase-firestore.js',
  'paises.js', 'lib/country-coder.js', 'lib/pdf.js', 'lib/pdf.worker.js', 'lib/josefin-sans.woff2', 'lib/mulish.woff2', 'fondos/grano.webp',
  'fondos/campo-dia.webp', 'fondos/campo-noche.webp', 'fondos/castillo-dia.webp', 'fondos/castillo-noche.webp', 'fondos/ciudad-dia.webp', 'fondos/ciudad-noche.webp',
  'fondos/costa-dia.webp', 'fondos/costa-noche.webp', 'fondos/faro-dia.webp', 'fondos/faro-noche.webp', 'fondos/lago-dia.webp', 'fondos/lago-noche.webp',
  'fondos/montana-dia.webp', 'fondos/montana-noche.webp', 'fondos/pueblo-dia.webp', 'fondos/pueblo-noche.webp', 'fondos/rascacielos-dia.webp', 'fondos/rascacielos-noche.webp',
  'fondos/rio-dia.webp', 'fondos/rio-noche.webp', 'fondos/ruinas-dia.webp', 'fondos/ruinas-noche.webp', 'fondos/tren-dia.webp', 'fondos/tren-noche.webp',
  'fondos/tropico-dia.webp', 'fondos/tropico-noche.webp', 'fondos/vuelo-dia.webp', 'fondos/vuelo-noche.webp'];

// Copia limpia de una respuesta que llegó tras una redirección (si no, el navegador la rechaza al abrir la página)
const clean = async res => res.redirected ? new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers }) : res;

self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => Promise.all(FILES.map(async f => {
  const res = await fetch(f, { cache: 'reload' }); if (!res.ok) throw new Error(f + ' ' + res.status); await c.put(f, await clean(res)); })))
  .then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cdv-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

let nT = 0; // solo se repasa de vez en cuando: contar las teselas guardadas en cada una que llega frena el mapa
async function trimTiles() { if (nT++ % 40) return; const c = await caches.open(TILES), ks = await c.keys(); for (let i = 0; i < ks.length - MAX_TILES; i++) await c.delete(ks[i]); }

self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // Teselas del mapa: primero la caché, para ver el mapa sin conexión
  if (/^tile\.openstreetmap\.org$/.test(u.hostname)) {
    e.respondWith(caches.open(TILES).then(async c => { const hit = await c.match(r); if (hit) return hit;
      // Se pide con permiso para leerla (cors): si no, el navegador cuenta cada tesela como varios MB y puede quedarse sin espacio
      const res = await fetch(r.url, { mode: 'cors', credentials: 'omit' }).catch(() => fetch(r)); if (res.ok || res.type === 'opaque') { c.put(r, res.clone()); trimTiles(); } return res; }));
    return; }
  if (u.origin !== location.origin) return; // Firestore, buscador de mapas, etc.: siempre a la red
  // Archivos de la app: siempre los de esta versión. Los de la siguiente llegan todos juntos al instalarse su service worker:
  // actualizarlos de uno en uno podía dejar mezcladas dos versiones si se cortaba la conexión.
  const nav = r.mode === 'navigate', key = nav ? './' : r;
  e.respondWith(caches.open(SHELL).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true }); if (hit) return hit;
    const res = await fetch(nav ? './' : r); if (!res.ok) return res; const ok = await clean(res); await c.put(key, ok.clone()); return ok; }));
});
