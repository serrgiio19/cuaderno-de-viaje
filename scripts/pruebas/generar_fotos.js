// Genera foto0.jpg, foto1.jpg y foto2.jpg: fotos inventadas del tamaño de las de un móvil (4000 × 3000, unos 3 MB).
// No se guardan con las pruebas porque pesan mucho; ejecutar_todo.sh las crea si faltan.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => { const b = await chromium.launch(), p = await b.newPage();
  for (let i = 0; i < 3; i++) { const u = await p.evaluate(i => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 3000); g.addColorStop(0, ['#5fa8e8', '#f2a65a', '#6b7fd7'][i]); g.addColorStop(1, ['#3d7a45', '#7a3b2e', '#1d2b53'][i]); x.fillStyle = g; x.fillRect(0, 0, 4000, 3000);
      let s = 7 + i; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let k = 0; k < 900; k++) { x.fillStyle = 'hsla(' + r() * 360 + ',60%,50%,.5)'; x.beginPath(); x.arc(r() * 4000, r() * 3000, 10 + r() * 160, 0, 7); x.fill(); }
      const d = x.getImageData(0, 0, 4000, 3000), a = d.data; for (let k = 0; k < a.length; k += 4) { const n = (r() - .5) * 26; a[k] += n; a[k + 1] += n; a[k + 2] += n; } x.putImageData(d, 0, 0); return c.toDataURL('image/jpeg', .85); }, i);
    fs.writeFileSync(path.join(__dirname, 'foto' + i + '.jpg'), Buffer.from(u.split(',')[1], 'base64')); }
  await b.close(); })();
