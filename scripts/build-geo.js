// Собирает компактную базу «IP → страна» из DB-IP IP to Country Lite (CC BY 4.0) в build/geo/geo.bin.gz.
// Запуск:
//   node scripts/build-geo.js --download            — скачать свежую базу этого месяца с db-ip.com (или прошлого)
//   node scripts/build-geo.js файл.csv[.gz] [метка]  — из скачанного файла dbip-country-lite-ГГГГ-ММ.csv.gz
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), https = require('https');
const OUT = path.join(__dirname, '..', 'build', 'geo', 'geo.bin.gz');

function get(url) {
  return new Promise((res, rej) => https.get(url, { headers: { 'User-Agent': 'APEX-Term-build' } }, r => {
    if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) return get(r.headers.location).then(res, rej);
    if (r.statusCode !== 200) { r.resume(); return rej(new Error('HTTP ' + r.statusCode)); }
    const ch = []; r.on('data', d => ch.push(d)); r.on('end', () => res(Buffer.concat(ch))); r.on('error', rej);
  }).on('error', rej));
}
async function download() {
  const d = new Date();
  for (let back = 0; back < 3; back++) {
    const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1));
    const tag = `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}`;
    try { const buf = await get(`https://download.db-ip.com/free/dbip-country-lite-${tag}.csv.gz`); console.log('Скачана база DB-IP ' + tag); return { buf, tag }; }
    catch (e) { console.log(`База ${tag} недоступна (${e.message})`); }
  }
  throw new Error('Не удалось скачать базу DB-IP');
}

const ip4 = s => s.split('.').reduce((a, x) => a * 256 + +x, 0);
const hi64 = ip => { let [h, t] = ip.split('::'); const hp = h ? h.split(':') : [], tp = t !== undefined ? (t ? t.split(':') : []) : null; const full = tp ? [...hp, ...Array(8 - hp.length - tp.length).fill('0'), ...tp] : hp; return full.slice(0, 4).reduce((a, x) => (a << 16n) | BigInt(parseInt(x || '0', 16)), 0n); };

function build(csv, tag) {
  const codes = ['--']; const ci = c => { if (c === 'ZZ') c = '--'; let i = codes.indexOf(c); if (i < 0) { i = codes.length; codes.push(c); } return i; };
  const v4 = [], v6 = []; let e4 = -1, c4 = -1, e6 = -1n, c6 = -1;
  for (const line of csv.split('\n')) {
    if (!line) continue;
    const [a, b, c] = line.split(','); if (!c) continue; const k = ci(c.trim());
    if (a.includes(':')) {
      const s = hi64(a), e = hi64(b);
      if (s > e6 + 1n) { v6.push([e6 + 1n, 0]); c6 = 0; }
      if (k !== c6) { v6.push([s, k]); c6 = k; }
      if (e > e6) e6 = e;
    } else {
      const s = ip4(a), e = ip4(b);
      if (s > e4 + 1) { v4.push([e4 + 1, 0]); c4 = 0; }
      if (k !== c4) { v4.push([s, k]); c4 = k; }
      if (e > e4) e4 = e;
    }
  }
  if (e4 < 0xffffffff) v4.push([e4 + 1, 0]);
  const head = Buffer.from(JSON.stringify({ v: 1, codes, n4: v4.length, n6: v6.length, src: 'DB-IP Lite ' + tag }));
  const out = Buffer.alloc(4 + head.length + v4.length * 5 + v6.length * 9);
  let o = 0; out.writeUInt32LE(head.length, o); o += 4; head.copy(out, o); o += head.length;
  for (const [s] of v4) { out.writeUInt32LE(s >>> 0, o); o += 4; } for (const [, k] of v4) out[o++] = k;
  for (const [s] of v6) { out.writeBigUInt64LE(s, o); o += 8; } for (const [, k] of v6) out[o++] = k;
  const gz = zlib.gzipSync(out, { level: 9 });
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, gz);
  console.log(`База ${tag}: IPv4 ${v4.length}, IPv6 ${v6.length}, стран ${codes.length - 1}, ${(gz.length / 1048576).toFixed(1)} МБ`);
}

(async () => {
  const arg = process.argv[2];
  if (!arg || arg === '--download') {
    try { const { buf, tag } = await download(); build(zlib.gunzipSync(buf).toString('utf8'), tag); }
    catch (e) { console.log('⚠ ' + e.message + ' — оставляю прежнюю базу'); if (!fs.existsSync(OUT)) process.exit(1); }
    return;
  }
  const raw = fs.readFileSync(arg);
  const tag = process.argv[3] || (path.basename(arg).match(/\d{4}-\d{2}/) || ['?'])[0];
  build((/\.gz$/.test(arg) ? zlib.gunzipSync(raw) : raw).toString('utf8'), tag);
})();
