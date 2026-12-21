// Собирает компактную базу «IP → страна» из DB-IP Lite (CC BY 4.0) в resources/geo.bin.gz
// Запуск: node scripts/build-geo.js <папка с dbip-country-ipv4-num.csv и dbip-country-ipv6.csv>
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const dir = process.argv[2];
const codes = ['--']; const ci = c => { let i = codes.indexOf(c); if (i < 0) { i = codes.length; codes.push(c); } return i; };
// IPv4
const v4 = []; let prevEnd = -1, prevC = -1;
for (const line of fs.readFileSync(path.join(dir, 'dbip-country-ipv4-num.csv'), 'utf8').split('\n')) {
  if (!line) continue; const [a, b, c] = line.split(','); const s = +a, e = +b, k = ci(c.trim());
  if (s > prevEnd + 1) { v4.push([prevEnd + 1, 0]); prevC = 0; }
  if (k !== prevC) { v4.push([s, k]); prevC = k; }
  prevEnd = e;
}
if (prevEnd < 0xffffffff) v4.push([prevEnd + 1, 0]);
// IPv6 — по первым 64 битам
const v6 = []; let pe = -1n, pc = -1;
const hi64 = ip => { let [h, t] = ip.split('::'); const hp = h ? h.split(':') : [], tp = t !== undefined ? (t ? t.split(':') : []) : null; const full = tp ? [...hp, ...Array(8 - hp.length - tp.length).fill('0'), ...tp] : hp; return full.slice(0, 4).reduce((a, x) => (a << 16n) | BigInt(parseInt(x || '0', 16)), 0n); };
for (const line of fs.readFileSync(path.join(dir, 'dbip-country-ipv6.csv'), 'utf8').split('\n')) {
  if (!line) continue; const [a, b, c] = line.split(','); const s = hi64(a), e = hi64(b), k = ci(c.trim());
  if (s > pe + 1n) { v6.push([pe + 1n, 0]); pc = 0; }
  if (k !== pc) { v6.push([s, k]); pc = k; }
  if (e > pe) pe = e;
}
const head = Buffer.from(JSON.stringify({ v: 1, codes, n4: v4.length, n6: v6.length, src: 'DB-IP Lite ' + (process.argv[3] || '') }));
const out = Buffer.alloc(4 + head.length + v4.length * 5 + v6.length * 9);
let o = 0; out.writeUInt32LE(head.length, o); o += 4; head.copy(out, o); o += head.length;
for (const [s] of v4) { out.writeUInt32LE(s >>> 0, o); o += 4; } for (const [, k] of v4) out[o++] = k;
for (const [s] of v6) { out.writeBigUInt64LE(s, o); o += 8; } for (const [, k] of v6) out[o++] = k;
const gz = zlib.gzipSync(out, { level: 9 });
fs.writeFileSync(path.join(__dirname, '..', 'build', 'geo', 'geo.bin.gz'), gz);
console.log(`v4 ${v4.length}, v6 ${v6.length}, codes ${codes.length}, raw ${out.length}, gz ${gz.length}`);
