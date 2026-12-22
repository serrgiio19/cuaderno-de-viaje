// Respuesta como la del servidor de rutas (OSRM), pero inventada: así las pruebas dan siempre lo mismo y no gastan un servicio de voluntarios.
module.exports = r => {
  const [a, b] = new URL(r.request().url()).pathname.split('/').pop().split(';').map(x => x.split(',').map(Number)), n = 24;
  const c = [...Array(n + 1)].map((_, i) => { const t = i / n, z = Math.sin(t * Math.PI) * 0.15 * (i % 2 ? 1 : 0.8); return [a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) * z, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) * z]; });
  const m = Math.hypot((b[0] - a[0]) * 86000, (b[1] - a[1]) * 111000) * 1.3, v = /routed-foot/.test(r.request().url()) ? 1.3 : 12;
  return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: 'Ok', routes: [{ distance: m, duration: m / v, geometry: { type: 'LineString', coordinates: c } }] }) });
};
