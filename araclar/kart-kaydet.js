// Kart çekim aracının kaydedicisi: tarayıcıdan gelen resimleri kartlar/ ve ikonlar/ klasörüne yazar.
// Kullanım: node araclar/kart-kaydet.js   (sadece bu bilgisayardan erişilir, iş bitince Ctrl+C)
const http = require('http'), fs = require('fs'), yol = require('path'), KOK = yol.join(__dirname, '..');
http.createServer((q, c) => {
  c.setHeader('Access-Control-Allow-Origin', 'http://localhost:8785'); c.setHeader('Access-Control-Allow-Methods', 'POST'); c.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (q.method === 'OPTIONS') { c.end(); return; }
  const m = /^\/(kartlar|ikonlar)\/([a-zA-Z0-9-]+\.(webp|png|jpg))$/.exec(q.url); if (q.method !== 'POST' || !m) { c.statusCode = 404; c.end('yok'); return; }
  const L = []; q.on('data', d => L.push(d)); q.on('end', () => { const v = Buffer.concat(L); fs.mkdirSync(yol.join(KOK, m[1]), { recursive: true }); fs.writeFileSync(yol.join(KOK, m[1], m[2]), v); c.end(String(v.length)); });
}).listen(8761, '127.0.0.1', () => console.log('kart kaydedici: http://localhost:8761'));
