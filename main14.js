// APEX Term 1.4 — новые возможности главного процесса:
// типы сессий (VNC, FTP, Serial, Файлы ПК, Shell, WSL, Mosh, S3), панели сервера, значки,
// сейф паролей, импорт из WinSCP/SecureCRT/OpenSSH, резервные копии, журнал ошибок,
// самопроверка, проверка доступности серверов, WHOIS, чёрные списки, SSL.
'use strict';
const { app, dialog, shell, powerMonitor, nativeImage, clipboard } = require('electron');
const os = require('os');
const path = require('path');
const fs = require('fs');
const net = require('net');
const tls = require('tls');
const crypto = require('crypto');
const { spawn } = require('child_process');

const isWin = process.platform === 'win32';
let C = null; // контекст из main.js

// ---------- понятные ошибки ----------
function friendlyErr(e) {
  const m = String((e && e.message) || e || '');
  const code = (e && e.code) || (m.match(/\b(E[A-Z]{4,})\b/) || [])[1] || '';
  const map = {
    ECONNREFUSED: 'Сервер отклонил подключение: порт закрыт или служба не запущена. Проверьте IP и порт.',
    ETIMEDOUT: 'Сервер не отвечает (таймаут). Проверьте IP, порт и интернет — возможно, мешает файрвол.',
    EHOSTUNREACH: 'Сервер недоступен: нет маршрута до хоста. Проверьте IP и подключение к сети.',
    ENETUNREACH: 'Нет сети. Проверьте подключение к интернету.',
    ENOTFOUND: 'Такой адрес не найден. Проверьте, правильно ли написан хост.',
    EAI_AGAIN: 'Не удалось узнать адрес (DNS). Проверьте интернет или имя хоста.',
    ECONNRESET: 'Сервер оборвал соединение. Попробуйте ещё раз — или проверьте, что это SSH-порт.',
    EPIPE: 'Соединение прервано.',
    EACCES: 'Нет доступа (недостаточно прав).',
    ENOENT: 'Файл или программа не найдены.'
  };
  if (map[code]) return map[code];
  if (/Timed out while waiting for handshake/i.test(m)) return 'Сервер принял соединение, но не ответил по SSH вовремя. Если другой клиент (MobaXterm, PuTTY) подключается — увеличьте «Ждать ответа сервера» в Настройки → SSH. На самом сервере помогает строка «UseDNS no» в /etc/ssh/sshd_config. Если не подключается ничем — проверьте IP и порт.';
  if (/Connection lost before handshake/i.test(m)) return 'Сервер закрыл соединение до начала SSH. Возможные причины: сервер заблокировал ваш IP (Fail2ban), лимит подключений (MaxStartups) или это не SSH-порт.';
  if (/All configured authentication methods failed|authentication/i.test(m)) return 'Неверный логин или пароль (или ключ не подходит).';
  if (/Cannot parse privateKey|Unsupported key format/i.test(m)) return 'Файл ключа не подходит. Нужен ключ OpenSSH, PEM или PuTTY (.ppk).';
  if (/Encrypted private (OpenSSH )?key detected/i.test(m)) return 'Ключ защищён паролем — укажите пароль ключа в настройках сессии.';
  if (/Handshake failed: no matching/i.test(m)) return 'Сервер использует устаревшие алгоритмы шифрования, которые не поддерживаются.';
  if (/Permission denied/i.test(m)) return 'Доступ запрещён (Permission denied).';
  if (/No such file/i.test(m)) return 'Файл или папка не найдены.';
  return m || 'Неизвестная ошибка';
}

// ---------- журнал ошибок ----------
const LOG_FILE = () => path.join(app.getPath('userData'), 'logs', 'apex-errors.log');
function logError(where, err) {
  try {
    const f = LOG_FILE(); fs.mkdirSync(path.dirname(f), { recursive: true });
    try { if (fs.statSync(f).size > 1024 * 1024) fs.renameSync(f, f + '.old'); } catch { }
    const text = (err && err.stack) || String(err);
    fs.appendFileSync(f, `[${new Date().toISOString()}] v${app.getVersion()} ${where}: ${text}\n`);
  } catch { }
}

// ---------- выполнение команды на сервере ----------
const q = s => `'${String(s).replace(/'/g, `'\\''`)}'`;
function execOn(tabId, cmd, opts = {}) {
  return new Promise(res => {
    const c = C.conns.get(tabId);
    if (!c || !c.client || !c.client.exec) return res({ code: -1, out: '', err: 'Нет SSH-подключения на этой вкладке' });
    let full = cmd;
    if (opts.sudo) full = `if [ "$(id -u)" = 0 ]; then sh -c ${q(cmd)}; else sudo -n sh -c ${q(cmd)}; fi`;
    let out = '', err = '', done = false;
    const timer = setTimeout(() => { if (!done) { done = true; res({ code: -1, out, err: err + '\nПревышено время ожидания' }); } }, opts.timeout || 60000);
    c.client.exec(full, (e, st) => {
      if (e) { clearTimeout(timer); done = true; return res({ code: -1, out: '', err: e.message }); }
      st.on('data', d => { out += d; if (out.length > 4e6) out = out.slice(-4e6); });
      st.stderr.on('data', d => { err += d; });
      st.on('close', code => { clearTimeout(timer); if (done) return; done = true; if (/sudo: a (terminal|password) is required/.test(err)) err = 'Нужны права root. Войдите под root или разрешите sudo без пароля для этого пользователя.'; res({ code, out, err }); });
      if (opts.stdin != null) st.end(opts.stdin); else st.end();
    });
  });
}

// ---------- проверка доступности серверов ----------
function tcpPing(host, port, ms = 3000) {
  return new Promise(res => {
    const t0 = Date.now(); const s = net.connect({ host, port });
    const fin = v => { try { s.destroy(); } catch { } res(v); };
    s.setTimeout(ms, () => fin(false)); s.on('connect', () => fin(Date.now() - t0)); s.on('error', () => fin(false));
  });
}
async function statusCheck(list) {
  const out = {}; const queue = list.slice(0, 300);
  const worker = async () => { while (queue.length) { const x = queue.shift(); if (!x.host || !/^[\w.:\-[\]]+$/.test(x.host)) { out[x.id] = null; continue; } out[x.id] = await tcpPing(x.host, +x.port || 22); } };
  await Promise.all(Array.from({ length: 12 }, worker));
  return out;
}

// ---------- WHOIS / чёрные списки / SSL ----------
function whoisQuery(server, query) {
  return new Promise((res, rej) => {
    const s = net.connect(43, server); let buf = '';
    s.setTimeout(10000, () => { s.destroy(); rej(new Error('Сервер WHOIS не отвечает')); });
    s.on('connect', () => s.write(query + '\r\n')); s.on('data', d => buf += d.toString('utf8')); s.on('end', () => res(buf)); s.on('error', rej);
  });
}
async function whois(q0) {
  const query = String(q0 || '').trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  if (!/^[\w.:-]+$/.test(query)) throw new Error('Укажите домен или IP');
  const iana = await whoisQuery('whois.iana.org', query);
  const ref = (iana.match(/^(?:refer|whois):\s*(\S+)/mi) || [])[1];
  if (!ref) return iana;
  try { return await whoisQuery(ref, query); } catch { return iana; }
}
const DNSBL = ['zen.spamhaus.org', 'bl.spamcop.net', 'b.barracudacentral.org', 'dnsbl.sorbs.net', 'psbl.surriel.com', 'dnsbl-1.uceprotect.net', 'all.s5h.net', 'spam.dnsbl.anonmails.de'];
async function dnsblCheck(ip0) {
  const dns = require('dns').promises;
  let ip = String(ip0 || '').trim();
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip)) { const r = await dns.lookup(ip, 4); ip = r.address; }
  const rev = ip.split('.').reverse().join('.');
  const rows = await Promise.all(DNSBL.map(async z => {
    try { const a = await Promise.race([dns.resolve4(`${rev}.${z}`), new Promise((_, rj) => setTimeout(() => rj(Object.assign(new Error('t'), { code: 'TIMEOUT' })), 6000))]); return { zone: z, listed: true, code: a.join(', ') }; }
    catch (e) { return { zone: z, listed: false, error: e.code === 'ENOTFOUND' || e.code === 'ENODATA' ? '' : (e.code || 'ошибка') }; }
  }));
  return { ip, rows };
}
function sslCheck(host, port = 443) {
  return new Promise((res) => {
    const s = tls.connect({ host, port, servername: host, rejectUnauthorized: false, timeout: 10000 }, () => {
      const c = s.getPeerCertificate(); const ok = s.authorized;
      s.end();
      if (!c || !c.valid_to) return res({ ok: false, error: 'Сертификат не получен' });
      const to = new Date(c.valid_to); res({ ok: true, subject: (c.subject || {}).CN, issuer: (c.issuer || {}).O || (c.issuer || {}).CN, from: c.valid_from, to: c.valid_to, days: Math.floor((to - Date.now()) / 864e5), trusted: ok, error: ok ? '' : String(s.authorizationError || ''), alt: c.subjectaltname || '' });
    });
    s.on('timeout', () => { s.destroy(); res({ ok: false, error: 'Сервер не отвечает' }); });
    s.on('error', e => res({ ok: false, error: friendlyErr(e) }));
  });
}

// ---------- значки пользователя ----------
const ICON_DIR = () => path.join(app.getPath('userData'), 'icons');
function iconsList() {
  try { return fs.readdirSync(ICON_DIR()).filter(n => /\.(png|ico|svg|jpe?g|gif|webp)$/i.test(n)).map(n => ({ id: n, url: 'file:///' + path.join(ICON_DIR(), n).replace(/\\/g, '/') })); } catch { return []; }
}

// ---------- резервные копии ----------
const BK_DIR = () => path.join(app.getPath('userData'), 'backups');
function backupList() {
  try { return fs.readdirSync(BK_DIR()).filter(n => /^sessions-.*\.json$/.test(n)).sort().reverse().map(n => { const f = path.join(BK_DIR(), n); const st = fs.statSync(f); let count = 0; try { count = (JSON.parse(fs.readFileSync(f, 'utf8')).sessions || []).length; } catch { } return { name: n, size: st.size, mtime: st.mtimeMs, count }; }); } catch { return []; }
}
function backupNow(tag = '') {
  fs.mkdirSync(BK_DIR(), { recursive: true });
  const name = `sessions-${new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)}${tag}.json`;
  fs.copyFileSync(C.STORE_FILE(), path.join(BK_DIR(), name));
  return name;
}

// ---------- импорт из WinSCP / SecureCRT / OpenSSH / CSV ----------
function regQuery(key) { return new Promise(res => { if (!isWin) return res(''); const p = spawn('reg', ['query', key, '/s'], { windowsHide: true }); let o = ''; p.stdout.on('data', d => o += d); p.on('close', () => res(o)); p.on('error', () => res('')); }); }
function addImported(list, folder) {
  const st = C.store(); let count = 0;
  for (const x of list) {
    if (!x.host) continue;
    if (st.sessions.some(s => s.host === x.host && +s.port === +(x.port || 22) && s.user === (x.user || 'root') && (s.type || 'ssh') === (x.type || 'ssh'))) continue;
    const f = x.folder ? `${folder}/${x.folder}` : folder;
    C.addFolderPath(f);
    st.sessions.push(C.sessionFromFileObj({ ...x, folder: f })); count++;
  }
  C.saveStore(st);
  return count;
}
function parseWinScp(text, fromReg) {
  const out = []; let cur = null;
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const sec = fromReg ? line.match(/\\Sessions\\(.+)$/) : line.match(/^\[Sessions\\(.+)\]$/);
    if (sec) { const full = decodeURIComponent(sec[1].replace(/%(?![0-9A-F]{2})/gi, '%25')); const parts = full.split('/'); cur = { name: parts.pop(), folder: parts.join('/'), port: 22, proto: 5 }; out.push(cur); continue; }
    if (!cur) continue;
    let k, v;
    if (fromReg) { const m = line.trim().match(/^(\S+)\s+REG_(\w+)\s+(.*)$/); if (!m) continue; k = m[1]; v = m[2] === 'DWORD' ? parseInt(m[3], 16) : m[3].trim(); }
    else { const m = line.match(/^([^=]+)=(.*)$/); if (!m) continue; k = m[1]; v = decodeURIComponent(m[2].replace(/%(?![0-9A-F]{2})/gi, '%25')); }
    if (k === 'HostName') cur.host = v; if (k === 'PortNumber') cur.port = +v || 22; if (k === 'UserName') cur.user = v; if (k === 'FSProtocol') cur.proto = +v;
  }
  // FSProtocol: 0 SCP, 2 SFTP(only), 5 SFTP+SCP, 1/… FTP, 7 S3, 6 WebDAV
  return out.filter(x => x.host && x.name !== 'Default Settings').map(x => ({ name: x.name, folder: x.folder, host: x.host, port: x.port, user: x.user || 'root', type: x.proto === 1 || x.proto === 4 ? 'ftp' : 'sftp' }));
}
function parseSecureCrtDir(dir) {
  const out = [];
  const walk = (d, rel) => {
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const p2 = path.join(d, e.name);
      if (e.isDirectory()) { walk(p2, rel ? rel + '/' + e.name : e.name); continue; }
      if (!/\.ini$/i.test(e.name) || /^__FolderData__|^Default\.ini$/i.test(e.name)) continue;
      let t = ''; try { t = fs.readFileSync(p2, 'utf8'); } catch { continue; }
      const get = re => (t.match(re) || [])[1];
      const host = get(/^S:"Hostname"=(.*)$/m); if (!host) continue;
      const proto = (get(/^S:"Protocol Name"=(.*)$/m) || 'SSH2').trim();
      const portHex = get(/^D:"\[SSH2\] Port"=([0-9a-fA-F]+)/m) || get(/^D:"Port"=([0-9a-fA-F]+)/m);
      out.push({ name: e.name.replace(/\.ini$/i, ''), folder: rel, host: host.trim(), user: (get(/^S:"Username"=(.*)$/m) || 'root').trim(), port: portHex ? parseInt(portHex, 16) : (/telnet/i.test(proto) ? 23 : 22), type: /telnet/i.test(proto) ? 'telnet' : 'ssh' });
    }
  };
  walk(dir, '');
  return out;
}
function parseSshConfig(text) {
  const out = []; let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim(); if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(\S+)\s*=?\s*(.*)$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'host') { cur = null; const name = v.split(/\s+/).find(x => !/[*?!]/.test(x)); if (name) { cur = { name, host: name, port: 22, user: 'root' }; out.push(cur); } continue; }
    if (!cur) continue;
    if (k === 'hostname') cur.host = v; if (k === 'port') cur.port = +v || 22; if (k === 'user') cur.user = v;
    if (k === 'identityfile') { cur.auth = 'key'; cur.keyPath = v.replace(/^~/, os.homedir()); }
  }
  return out.map(x => ({ ...x, type: 'ssh' }));
}
function parseCsv(text) {
  const rows = text.split(/\r?\n/).filter(Boolean).map(l => l.split(/[;,\t]/).map(x => x.trim().replace(/^"|"$/g, '')));
  if (!rows.length) return [];
  const head = rows[0].map(x => x.toLowerCase());
  const has = head.some(x => /host|хост|адрес|ip/.test(x));
  const idx = n => head.findIndex(x => n.test(x));
  const iN = has ? idx(/name|label|назв/) : 0, iH = has ? idx(/host|хост|адрес|address|ip/) : 1, iP = has ? idx(/port|порт/) : 2, iU = has ? idx(/user|login|логин|польз/) : 3, iF = has ? idx(/folder|group|папк|групп/) : -1;
  return rows.slice(has ? 1 : 0).map(r => ({ name: r[iN] || r[iH], host: r[iH], port: +r[iP] || 22, user: r[iU] || 'root', folder: iF >= 0 ? (r[iF] || '') : '', type: 'ssh' })).filter(x => x.host);
}

// ---------- сейф паролей ----------
function vaultPublic() { return (C.store().vault || []).map(({ secret, totp, ...v }) => ({ ...v, hasSecret: !!secret, hasTotp: !!totp })); }

// ---------- адаптеры файловых сессий (FTP, S3, файлы ПК) — интерфейс как у ssh2 sftp ----------
const DIRMODE = 0o040755, FILEMODE = 0o100644;
const ent = (name, dir, size = 0, mtime = 0) => ({ filename: name, attrs: { mode: dir ? DIRMODE : FILEMODE, size, mtime: Math.floor(mtime / 1000) } });
function cbify(fn) { return (...a) => { const cb = a.pop(); Promise.resolve().then(() => fn(...a)).then(v => cb(null, v), e => cb(e)); }; }
function progressStream(total, name, step) {
  const { Transform } = require('stream'); let done = 0;
  return new Transform({ transform(ch, _e, cb) { done += ch.length; if (step) step(done, ch.length, total); cb(null, ch); } });
}

function localFs(start) {
  const toOs = p => { let x = p; if (isWin) { x = x.replace(/^\/([A-Za-z]:)/, '$1'); if (/^[A-Za-z]:$/.test(x)) x += '/'; } return x; };
  const drives = () => { const out = []; for (let i = 67; i <= 90; i++) { const d = String.fromCharCode(i) + ':'; try { fs.accessSync(d + '\\'); out.push(ent(d, true)); } catch { } } return out; };
  const norm = p => p.replace(/\\/g, '/');
  return {
    realpath: cbify(async d => { if (!d || d === '.') return norm(start || os.homedir()); if (isWin && (d === '/' || d === '')) return '/'; const r = fs.realpathSync(toOs(d)); return norm(r); }),
    readdir: cbify(async d => {
      if (isWin && d === '/') return drives();
      return fs.readdirSync(toOs(d), { withFileTypes: true }).map(e => { let st = null; try { st = fs.statSync(path.join(toOs(d), e.name)); } catch { } return ent(e.name, st ? st.isDirectory() : e.isDirectory(), st ? st.size : 0, st ? st.mtimeMs : 0); });
    }),
    stat: cbify(async p => { const st = fs.statSync(toOs(p)); return { size: st.size, mode: st.isDirectory() ? DIRMODE : FILEMODE, atime: st.atime, mtime: st.mtime, isDirectory: () => st.isDirectory() }; }),
    fastGet: cbify(async (rem, loc, o) => { const st = fs.statSync(toOs(rem)); await new Promise((res, rej) => fs.createReadStream(toOs(rem)).pipe(progressStream(st.size, '', o && o.step)).pipe(fs.createWriteStream(loc)).on('finish', res).on('error', rej)); }),
    fastPut: cbify(async (loc, rem, o) => { const st = fs.statSync(loc); await new Promise((res, rej) => fs.createReadStream(loc).pipe(progressStream(st.size, '', o && o.step)).pipe(fs.createWriteStream(toOs(rem))).on('finish', res).on('error', rej)); }),
    mkdir: cbify(async p => fs.mkdirSync(toOs(p))),
    rename: cbify(async (a, b) => fs.renameSync(toOs(a), toOs(b))),
    unlink: cbify(async p => fs.unlinkSync(toOs(p))),
    rmdir: cbify(async p => fs.rmdirSync(toOs(p))),
    utimes: cbify(async (p, a, m) => fs.utimesSync(toOs(p), a, m)),
    createReadStream: p => fs.createReadStream(toOs(p)),
    createWriteStream: p => fs.createWriteStream(toOs(p)),
    end() { }
  };
}

function ftpFs(client) {
  // basic-ftp выполняет по одной операции за раз — очередь
  let chain = Promise.resolve();
  const run = fn => { const r = chain.then(fn, fn); chain = r.catch(() => { }); return r; };
  const { PassThrough } = require('stream');
  return {
    realpath: cbify(d => run(async () => { if (!d || d === '.') return await client.pwd(); return d; })),
    readdir: cbify(d => run(async () => (await client.list(d)).filter(f => f.name !== '.' && f.name !== '..').map(f => ent(f.name, f.isDirectory, f.size, f.modifiedAt ? f.modifiedAt.getTime() : 0)))),
    stat: cbify(p => run(async () => { let size = 0; try { size = await client.size(p); } catch { } return { size, mode: FILEMODE, atime: new Date(), mtime: new Date() }; })),
    fastGet: cbify((rem, loc, o) => run(async () => { let total = 0; try { total = await client.size(rem); } catch { } client.trackProgress(i => o && o.step && o.step(i.bytes, 0, total)); try { await client.downloadTo(loc, rem); } finally { client.trackProgress(); } })),
    fastPut: cbify((loc, rem, o) => run(async () => { const total = fs.statSync(loc).size; client.trackProgress(i => o && o.step && o.step(i.bytes, 0, total)); try { await client.uploadFrom(loc, rem); } finally { client.trackProgress(); } })),
    mkdir: cbify(p => run(() => client.send('MKD ' + p))),
    rename: cbify((a, b) => run(() => client.rename(a, b))),
    unlink: cbify(p => run(() => client.remove(p))),
    rmdir: cbify(p => run(() => client.removeDir(p))),
    utimes: cbify(async () => { }),
    createReadStream(p) { const pt = new PassThrough(); run(() => client.downloadTo(pt, p)).catch(e => pt.destroy(e)); return pt; },
    createWriteStream(p) { const pt = new PassThrough(); const out = new PassThrough(); out.on('finish', () => { }); const w = new (require('stream').Writable)({ write(ch, _e, cb) { pt.write(ch, cb); }, final(cb) { pt.end(); run(() => client.uploadFrom(pt, p)).then(() => { cb(); w.emit('close'); }, e => cb(e)); } }); return w; },
    end() { try { client.close(); } catch { } }
  };
}

// --- S3 (AWS, MinIO, Yandex Object Storage и др.), подпись SigV4 ---
function s3Fs(o) {
  const endpoint = (o.endpoint || `https://s3.${o.region || 'us-east-1'}.amazonaws.com`).replace(/\/+$/, '');
  const region = o.region || 'us-east-1';
  const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
  const sha = d => crypto.createHash('sha256').update(d).digest('hex');
  const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  async function req(method, bucket, key, query = {}, body = null, extra = {}) {
    const u = new URL(endpoint);
    const pathname = '/' + (bucket ? enc(bucket) + (key != null ? '/' + key.split('/').map(enc).join('/') : '') : '');
    const qs = Object.keys(query).sort().map(k => `${enc(k)}=${enc(query[k])}`).join('&');
    const now = new Date(); const amz = now.toISOString().replace(/[:-]|\.\d{3}/g, ''); const day = amz.slice(0, 8);
    const payloadHash = body && typeof body !== 'string' && !Buffer.isBuffer(body) ? 'UNSIGNED-PAYLOAD' : sha(body || '');
    const headers = { host: u.host, 'x-amz-date': amz, 'x-amz-content-sha256': payloadHash, ...extra };
    const sh = Object.keys(headers).map(h => h.toLowerCase()).sort();
    const canon = [method, (u.pathname.replace(/\/$/, '') + pathname) || '/', qs, sh.map(h => `${h}:${String(headers[Object.keys(headers).find(k => k.toLowerCase() === h)]).trim()}\n`).join(''), sh.join(';'), payloadHash].join('\n');
    const scope = `${day}/${region}/s3/aws4_request`;
    const sts = ['AWS4-HMAC-SHA256', amz, scope, sha(canon)].join('\n');
    const kS = hmac(hmac(hmac(hmac('AWS4' + o.secret, day), region), 's3'), 'aws4_request');
    headers.Authorization = `AWS4-HMAC-SHA256 Credential=${o.access}/${scope}, SignedHeaders=${sh.join(';')}, Signature=${crypto.createHmac('sha256', kS).update(sts).digest('hex')}`;
    delete headers.host;
    const url = `${u.origin}${(u.pathname.replace(/\/$/, '') + pathname) || '/'}${qs ? '?' + qs : ''}`;
    const r = await fetch(url, { method, headers, body: body || undefined, duplex: body && typeof body !== 'string' && !Buffer.isBuffer(body) ? 'half' : undefined });
    if (!r.ok) { const t = await r.text(); const code = (t.match(/<Code>(.*?)<\/Code>/) || [])[1]; const msg = (t.match(/<Message>(.*?)<\/Message>/) || [])[1]; throw new Error(`S3: ${code || r.status}${msg ? ' — ' + msg : ''}`); }
    return r;
  }
  const split = p => { const parts = p.replace(/^\/+/, '').split('/'); const b = o.bucket || parts.shift(); return { bucket: b, key: (o.bucket ? p.replace(/^\/+/, '') : parts.join('/')) }; };
  const xml = (t, tag) => [...t.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].map(m => m[1]);
  const unx = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  async function listAll(bucket, prefix, delim = '/') {
    const dirs = [], files = []; let token = null;
    do {
      const qy = { 'list-type': '2', prefix }; if (delim) qy.delimiter = delim; if (token) qy['continuation-token'] = token;
      const t = await (await req('GET', bucket, null, qy)).text();
      for (const p of xml(t, 'CommonPrefixes')) dirs.push(unx(xml(p, 'Prefix')[0]));
      for (const c of xml(t, 'Contents')) files.push({ key: unx(xml(c, 'Key')[0]), size: +xml(c, 'Size')[0] || 0, mtime: Date.parse(xml(c, 'LastModified')[0]) || 0 });
      token = /<IsTruncated>true/.test(t) ? unx(xml(t, 'NextContinuationToken')[0] || '') : null;
    } while (token);
    return { dirs, files };
  }
  return {
    realpath: cbify(async d => (!d || d === '.') ? '/' : ('/' + d.replace(/^\/+/, '')).replace(/\/+$/, '') || '/'),
    readdir: cbify(async d => {
      if (!o.bucket && (d === '/' || !d)) { const t = await (await req('GET', '', null)).text(); return xml(t, 'Name').map(n => ent(unx(n), true)); }
      const { bucket, key } = split(d); const prefix = key ? key.replace(/\/?$/, '/') : '';
      const { dirs, files } = await listAll(bucket, prefix);
      return [...dirs.map(x => ent(x.slice(prefix.length).replace(/\/$/, ''), true)), ...files.filter(f => f.key !== prefix).map(f => ent(f.key.slice(prefix.length), false, f.size, f.mtime))];
    }),
    stat: cbify(async p => { const { bucket, key } = split(p); const r = await req('HEAD', bucket, key); return { size: +r.headers.get('content-length') || 0, mode: FILEMODE, atime: new Date(), mtime: new Date(r.headers.get('last-modified') || Date.now()) }; }),
    fastGet: cbify(async (rem, loc, op) => { const { bucket, key } = split(rem); const r = await req('GET', bucket, key); const total = +r.headers.get('content-length') || 0; const ws = fs.createWriteStream(loc); let done = 0; for await (const ch of r.body) { ws.write(ch); done += ch.length; if (op && op.step) op.step(done, ch.length, total); } await new Promise(res => ws.end(res)); }),
    fastPut: cbify(async (loc, rem, op) => { const { bucket, key } = split(rem); const buf = fs.readFileSync(loc); if (op && op.step) op.step(0, 0, buf.length); await req('PUT', bucket, key, {}, buf, { 'content-length': String(buf.length) }); if (op && op.step) op.step(buf.length, buf.length, buf.length); }),
    mkdir: cbify(async p => { const { bucket, key } = split(p); if (!key) throw new Error('Создание бакетов здесь не поддерживается'); await req('PUT', bucket, key.replace(/\/?$/, '/'), {}, Buffer.alloc(0), { 'content-length': '0' }); }),
    rename: cbify(async (a, b) => { const A = split(a), B = split(b); await req('PUT', B.bucket, B.key, {}, Buffer.alloc(0), { 'x-amz-copy-source': `/${A.bucket}/${A.key.split('/').map(enc).join('/')}`, 'content-length': '0' }); await req('DELETE', A.bucket, A.key); }),
    unlink: cbify(async p => { const { bucket, key } = split(p); await req('DELETE', bucket, key); }),
    rmdir: cbify(async p => { const { bucket, key } = split(p); const prefix = key.replace(/\/?$/, '/'); const { files } = await listAll(bucket, prefix, ''); for (const f of files) await req('DELETE', bucket, f.key); try { await req('DELETE', bucket, prefix); } catch { } }),
    utimes: cbify(async () => { }),
    createReadStream(p) { const { PassThrough } = require('stream'); const pt = new PassThrough(); const { bucket, key } = split(p); req('GET', bucket, key).then(async r => { for await (const ch of r.body) pt.write(ch); pt.end(); }, e => pt.destroy(e)); return pt; },
    createWriteStream(p) { const { Writable } = require('stream'); const ch = []; const { bucket, key } = split(p); const w = new Writable({ write(c, _e, cb) { ch.push(c); cb(); }, final(cb) { const b = Buffer.concat(ch); req('PUT', bucket, key, {}, b, { 'content-length': String(b.length) }).then(() => { cb(); w.emit('close'); }, cb); } }); return w; },
    end() { }
  };
}

// ---------- обнаружение программ ----------
function which(cands) { for (const c of cands) { try { if (c && fs.existsSync(c)) return c; } catch { } } return null; }
const PF = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean);
function findVnc(custom) {
  if (custom && fs.existsSync(custom)) return custom;
  const rel = ['TightVNC\\tvnviewer.exe', 'RealVNC\\VNC Viewer\\vncviewer.exe', 'uvnc bvba\\UltraVNC\\vncviewer.exe', 'UltraVNC\\vncviewer.exe', 'TigerVNC\\vncviewer.exe', 'TurboVNC\\vncviewer.exe'];
  return which(PF.flatMap(b => rel.map(r => path.join(b, r))));
}
function wslExe() { return isWin ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'wsl.exe') : null; }
function wslList() {
  return new Promise(res => {
    const exe = wslExe(); if (!exe || !fs.existsSync(exe)) return res([]);
    const p = spawn(exe, ['-l', '-q'], { windowsHide: true }); const ch = [];
    const t = setTimeout(() => { try { p.kill(); } catch { } res([]); }, 6000);
    p.stdout.on('data', d => ch.push(d)); p.on('error', () => { clearTimeout(t); res([]); });
    p.on('close', () => { clearTimeout(t); const b = Buffer.concat(ch); const t = b.includes(0) ? b.toString('utf16le') : b.toString('utf8'); res(t.split(/\r?\n/).map(x => x.replace(/\0/g, '').trim()).filter(Boolean)); });
  });
}

// ---------- самопроверка ----------
function runPs(script, ms = 20000) {
  return new Promise(res => {
    if (!isWin) return res({ ok: false, out: 'только Windows' });
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true }); let o = '', e = '';
    const t = setTimeout(() => { try { p.kill(); } catch { } res({ ok: false, out: 'таймаут' }); }, ms);
    p.stdout.on('data', d => o += d); p.stderr.on('data', d => e += d); p.on('error', er => { clearTimeout(t); res({ ok: false, out: er.message }); });
    p.on('close', code => { clearTimeout(t); res({ ok: code === 0, out: (o || e).trim() }); });
  });
}
const withTimeout = (p, ms, name) => Promise.race([p, new Promise(res => setTimeout(() => res({ __timeout: name }), ms))]);
async function selfTest(onStep) {
  const R = [];
  const add = (name, ok, info) => { R.push({ name, ok: ok === true ? 'ok' : ok === false ? 'fail' : ok, info: String(info || '').slice(0, 300) }); if (onStep) try { onStep(R); } catch { } };
  add('Программа', true, `APEX Term ${app.getVersion()} · Electron ${process.versions.electron} · ${os.type()} ${os.release()} ${process.arch}`);
  try { fs.mkdirSync(app.getPath('userData'), { recursive: true }); const f = path.join(app.getPath('userData'), '.selftest'); fs.writeFileSync(f, 'ok'); fs.unlinkSync(f); add('Папка данных доступна для записи', true, app.getPath('userData')); } catch (e) { add('Папка данных доступна для записи', false, e.message); }
  try { const { safeStorage } = require('electron'); add('Шифрование Windows (DPAPI)', safeStorage.isEncryptionAvailable(), safeStorage.isEncryptionAvailable() ? 'доступно' : 'недоступно'); } catch (e) { add('Шифрование Windows (DPAPI)', false, e.message); }
  try { require('ssh2'); add('SSH-движок', true, 'ssh2 ' + require('ssh2/package.json').version); } catch (e) { add('SSH-движок', false, e.message); }
  // локальный терминал (node-pty / ConPTY)
  await new Promise(res => {
    try {
      const pty = C.pty(); const sh = C.localShells()[0];
      const file = isWin ? (process.env.ComSpec || 'cmd.exe') : '/bin/sh'; const args = isWin ? ['/c', 'echo APEX_PTY_OK'] : ['-c', 'echo APEX_PTY_OK'];
      const p = pty.spawn(file, args, { cols: 80, rows: 24, cwd: os.homedir(), env: process.env, useConpty: true });
      let out = ''; const t = setTimeout(() => { try { p.kill(); } catch { } add('Локальный терминал (ConPTY)', false, 'нет ответа за 8 с: ' + out.slice(0, 120)); res(); }, 8000);
      p.onData(d => { out += d; if (out.includes('APEX_PTY_OK')) { clearTimeout(t); add('Локальный терминал (ConPTY)', true, 'работает · по умолчанию: ' + (sh ? sh.name : '—') + ' · доступно: ' + C.localShells().map(s => s.name).join(', ')); try { p.kill(); } catch { } res(); } });
      p.onExit(() => setTimeout(() => { if (!R.some(r => r.name.startsWith('Локальный терминал'))) { clearTimeout(t); add('Локальный терминал (ConPTY)', out.includes('APEX_PTY_OK'), out.slice(0, 120)); res(); } }, 300));
    } catch (e) { add('Локальный терминал (ConPTY)', false, e.message); res(); }
  });
  if (isWin) {
    const mstsc = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'mstsc.exe');
    add('RDP (mstsc.exe)', fs.existsSync(mstsc), fs.existsSync(mstsc) ? mstsc : 'не найден');
    const hello = await runPs(`Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Security.Credentials.UI.UserConsentVerifier,Windows.Security.Credentials.UI,ContentType=WindowsRuntime]
$asTask=([System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'})[0]
$op=[Windows.Security.Credentials.UI.UserConsentVerifier]::CheckAvailabilityAsync()
$t=$asTask.MakeGenericMethod([Windows.Security.Credentials.UI.UserConsentVerifierAvailability]).Invoke($null,@($op));$t.Wait(-1)|Out-Null;$t.Result`);
    const hv = { Available: 'готов (PIN / отпечаток / лицо)', DeviceNotPresent: 'API работает, но устройства Windows Hello нет', NotConfiguredForUser: 'API работает, Windows Hello не настроен в параметрах Windows', DisabledByPolicy: 'отключён политикой', DeviceBusy: 'устройство занято' }[hello.out] || hello.out;
    add('Windows Hello', hello.ok ? (hello.out === 'Available' ? true : 'warn') : false, hv);
    const w = await withTimeout(wslList(), 8000, 'wsl') ; if (w.__timeout) { add('WSL', 'warn', 'нет ответа за 8 с'); } else add('WSL', w.length ? true : 'warn', w.length ? 'дистрибутивы: ' + w.join(', ') : 'не установлен (нужен для WSL и Mosh)');
    add('VNC-клиент', findVnc() ? true : 'warn', findVnc() || 'не найден — поставьте TightVNC / RealVNC / UltraVNC или укажите путь в настройках');
  }
  try { const sp = require('serialport'); const ports = await withTimeout(sp.SerialPort.list(), 8000, 'serial'); if (ports.__timeout) throw new Error('нет ответа за 8 с'); add('COM-порты (Serial)', true, ports.length ? ports.map(p => p.path).join(', ') : 'модуль работает, портов нет'); } catch (e) { add('COM-порты (Serial)', false, e.message); }
  try { require('basic-ftp'); add('FTP-модуль', true, 'basic-ftp'); } catch (e) { add('FTP-модуль', false, e.message); }
  try { const { net: enet } = require('electron'); const r = await withTimeout(enet.fetch('https://api.github.com/repos/Dubstep2004/apex-term', { headers: { 'User-Agent': 'APEX-Term' } }), 10000, 'gh'); if (r.__timeout) throw new Error('нет ответа за 10 с'); add('Связь с GitHub (обновления)', r.ok, 'HTTP ' + r.status); } catch (e) { add('Связь с GitHub (обновления)', 'warn', friendlyErr(e)); }
  return R;
}

// ---------- обновления: докачка, проверка, тихая установка ----------
let pendingInstaller = null;
// одна загрузка одной версии за раз: повторное нажатие или загрузка по расписанию ждут ту же загрузку
const dlInflight = new Map();
function downloadUpdate(url, version, meta, onProg) {
  if (dlInflight.has(version)) return dlInflight.get(version);
  const pr = downloadUpdate1(url, version, meta, onProg).finally(() => dlInflight.delete(version));
  dlInflight.set(version, pr); return pr;
}
async function downloadUpdate1(url, version, meta, onProg) {
  const { net: enet } = require('electron');
  if (!/^https:\/\/github\.com\/Dubstep2004\/apex-term\/releases\/download\//.test(url)) throw new Error('Неверная ссылка обновления');
  const dir = path.join(app.getPath('userData'), 'updates'); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `APEX-Term-Setup-${version}.exe`), part = file + '.part';
  const check = async f => {
    const st = fs.statSync(f);
    // это должна быть программа Windows (файл начинается с «MZ»), а не страница ошибки или обрезанный файл
    { const fd = fs.openSync(f, 'r'); const b = Buffer.alloc(2); fs.readSync(fd, b, 0, 2, 0); fs.closeSync(fd); if (b.toString('latin1') !== 'MZ' || st.size < 1024 * 1024) throw new Error('Скачанный файл — не установщик APEX Term'); }
    if (meta && meta.size && st.size !== meta.size) throw new Error(`Файл повреждён: размер ${st.size} вместо ${meta.size}`);
    if (meta && meta.digest && /^sha256:/.test(meta.digest)) {
      const h = await new Promise((res, rej) => { const hs = crypto.createHash('sha256'); fs.createReadStream(f).on('data', d => hs.update(d)).on('end', () => res(hs.digest('hex'))).on('error', rej); });
      if (h !== meta.digest.slice(7)) throw new Error('Контрольная сумма не совпала — файл повреждён');
    }
  };
  if (fs.existsSync(file)) { try { await check(file); return file; } catch { fs.unlinkSync(file); } }
  // источники: сначала GitHub, затем запасные зеркала — только если известна контрольная сумма SHA-256
  // (её даёт GitHub), поэтому подменённый файл с зеркала не пройдёт проверку
  const MIRRORS = ['https://ghfast.top/', 'https://gh-proxy.com/'];
  const useMirrors = (((C && C.store && C.store().settings) || {}).updMirror !== false) && meta && meta.digest && /^sha256:/.test(meta.digest);
  const sources = [url, ...(useMirrors ? MIRRORS.map(m => m + url) : [])];
  let lastErr = null, total = 0;
  for (let si = 0; si < sources.length; si++) {
    const src = sources[si], isLast = si === sources.length - 1;
    let have = 0; try { have = fs.statSync(part).size; } catch { }
    if (meta && meta.size && have >= meta.size) { fs.unlinkSync(part); have = 0; }
    const headers = { 'User-Agent': 'APEX-Term' }; if (have) headers.Range = `bytes=${have}-`;
    const ac = new AbortController();
    try {
      const r = await enet.fetch(src, { headers, signal: ac.signal });
      if (!r.ok) throw new Error((si ? 'Зеркало' : 'GitHub') + ' ответил ' + r.status);
      if (have && r.status !== 206) have = 0;
      total = (meta && meta.size) || (have + (+r.headers.get('content-length') || 0));
      if (onProg) onProg({ done: have, total, source: si ? src.replace(/^https:\/\/([^/]+).*/, '$1') : 'GitHub' });
      const out = fs.createWriteStream(part, { flags: have ? 'a' : 'w' });
      const reader = r.body.getReader(); let done = have, last = 0;
      // слишком медленно (меньше 30 КБ/с за 20 секунд) — переходим на зеркало, скачанное не теряется
      const t0 = Date.now(), start = have; let slow = false;
      const watch = isLast ? null : setInterval(() => { if (Date.now() - t0 > 20000 && (done - start) / ((Date.now() - t0) / 1000) < 30 * 1024) { slow = true; ac.abort(); } }, 2000);
      try {
        for (;;) { const { value, done: end } = await reader.read(); if (end) break; if (!out.write(Buffer.from(value))) await new Promise(res => out.once('drain', res)); done += value.length; if (onProg && Date.now() - last > 200) { last = Date.now(); onProg({ done, total }); } }
      } catch (e) { await new Promise(res => out.end(res)); if (watch) clearInterval(watch); throw slow ? new Error('медленно') : e; }
      if (watch) clearInterval(watch);
      await new Promise(res => out.end(res));
      try { await check(part); } catch (e) { try { fs.unlinkSync(part); } catch { } throw e; }
      lastErr = null; break;
    } catch (e) { lastErr = e; if (isLast) throw e; }
  }
  if (lastErr) throw lastErr;

  fs.renameSync(part, file);
  if (onProg) onProg({ done: total, total });
  for (const n of fs.readdirSync(dir)) if (n !== path.basename(file)) try { fs.unlinkSync(path.join(dir, n)); } catch { }
  return file;
}

// ======================================================================
function init(ctx) {
  C = ctx;
  const { ipcMain, send } = ctx;
  const store = () => ctx.store();

  process.on('uncaughtException', e => logError('main', e));
  process.on('unhandledRejection', e => logError('main(promise)', e));
  ipcMain.on('log:error', (_e, where, text) => logError('окно: ' + String(where).slice(0, 80), String(text).slice(0, 4000)));

  ipcMain.handle('srv:exec', (_e, tabId, cmd, opts) => execOn(tabId, String(cmd), opts || {}));
  ipcMain.handle('status:check', (_e, list) => statusCheck(Array.isArray(list) ? list : []));
  ipcMain.handle('tool:whois', async (_e, qy) => { try { return { ok: true, text: await whois(qy) }; } catch (e) { return { ok: false, error: friendlyErr(e) }; } });
  ipcMain.handle('tool:dnsbl', async (_e, ip) => { try { return { ok: true, ...(await dnsblCheck(ip)) }; } catch (e) { return { ok: false, error: friendlyErr(e) }; } });
  ipcMain.handle('tool:ssl', (_e, host, port) => /^[\w.-]+$/.test(host || '') ? sslCheck(host, +port || 443) : { ok: false, error: 'Укажите домен' });

  // значки
  ipcMain.handle('icons:list', () => iconsList());
  ipcMain.handle('icons:add', async () => {
    const r = await dialog.showOpenDialog(ctx.win(), { title: 'Свой значок', filters: [{ name: 'Картинки', extensions: ['png', 'ico', 'svg', 'jpg', 'jpeg', 'gif', 'webp'] }], properties: ['openFile', 'multiSelections'] });
    if (r.canceled) return iconsList();
    fs.mkdirSync(ICON_DIR(), { recursive: true });
    for (const f of r.filePaths) { if (fs.statSync(f).size > 2 * 1024 * 1024) continue; fs.copyFileSync(f, path.join(ICON_DIR(), crypto.randomBytes(4).toString('hex') + path.extname(f).toLowerCase())); }
    return iconsList();
  });
  ipcMain.handle('icons:remove', (_e, id) => { if (/^[\w.-]+$/.test(id)) try { fs.unlinkSync(path.join(ICON_DIR(), id)); } catch { } return iconsList(); });

  // резервные копии
  ipcMain.handle('backup:list', () => backupList());
  ipcMain.handle('backup:now', () => { try { return { ok: true, name: backupNow('-manual'), list: backupList() }; } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.handle('backup:restore', (_e, name) => {
    if (!/^sessions-[\w.-]+\.json$/.test(name)) return { ok: false, error: 'Неверное имя' };
    try {
      const d = JSON.parse(fs.readFileSync(path.join(BK_DIR(), name), 'utf8'));
      if (!Array.isArray(d.sessions)) throw new Error('Файл копии повреждён');
      backupNow('-before-restore');
      ctx.replaceStore(d);
      return { ok: true, store: ctx.publicStore() };
    } catch (e) { return { ok: false, error: e.message }; }
  });
  ipcMain.handle('backup:open', () => { fs.mkdirSync(BK_DIR(), { recursive: true }); return shell.openPath(BK_DIR()); });

  // журнал ошибок
  ipcMain.handle('log:read', () => { try { return fs.readFileSync(LOG_FILE(), 'utf8').slice(-60000); } catch { return ''; } });
  ipcMain.handle('log:open', () => { const f = LOG_FILE(); fs.mkdirSync(path.dirname(f), { recursive: true }); if (!fs.existsSync(f)) fs.writeFileSync(f, ''); shell.showItemInFolder(f); });
  ipcMain.handle('log:clear', () => { try { fs.writeFileSync(LOG_FILE(), ''); } catch { } return true; });

  // самопроверка
  ipcMain.handle('selftest:run', () => selfTest());

  // импорт
  const done = (count, found, error) => ({ count, found, error, store: ctx.publicStore() });
  ipcMain.handle('import:winscp', async (_e, fromFile) => {
    let list = [];
    if (!fromFile && isWin) list = parseWinScp(await regQuery('HKCU\\Software\\Martin Prikryl\\WinSCP 2\\Sessions'), true);
    if (fromFile || !list.length) {
      const def = path.join(process.env.APPDATA || os.homedir(), 'WinSCP.ini');
      const r = await dialog.showOpenDialog(ctx.win(), { title: 'Файл WinSCP.ini', defaultPath: fs.existsSync(def) ? def : undefined, filters: [{ name: 'WinSCP.ini', extensions: ['ini'] }], properties: ['openFile'] });
      if (r.canceled) return done(0, 0, list.length ? '' : 'Сессии WinSCP в реестре не найдены');
      list = parseWinScp(fs.readFileSync(r.filePaths[0], 'utf8'), false);
    }
    return done(addImported(list, 'WinSCP'), list.length);
  });
  ipcMain.handle('import:securecrt', async () => {
    let dir = path.join(process.env.APPDATA || os.homedir(), 'VanDyke', 'Config', 'Sessions');
    if (!fs.existsSync(dir)) { const r = await dialog.showOpenDialog(ctx.win(), { title: 'Папка Sessions из SecureCRT (Config\\Sessions)', properties: ['openDirectory'] }); if (r.canceled) return done(0, 0); dir = r.filePaths[0]; }
    const list = parseSecureCrtDir(dir);
    return done(addImported(list, 'SecureCRT'), list.length, list.length ? '' : 'Сессии SecureCRT не найдены');
  });
  ipcMain.handle('import:sshconfig', async () => {
    const def = path.join(os.homedir(), '.ssh', 'config');
    const r = await dialog.showOpenDialog(ctx.win(), { title: 'Файл ~/.ssh/config (Termius, OpenSSH)', defaultPath: fs.existsSync(def) ? def : undefined, properties: ['openFile', 'showHiddenFiles'] });
    if (r.canceled) return done(0, 0);
    const list = parseSshConfig(fs.readFileSync(r.filePaths[0], 'utf8'));
    return done(addImported(list, 'SSH config'), list.length);
  });
  ipcMain.handle('import:csv', async () => {
    const r = await dialog.showOpenDialog(ctx.win(), { title: 'Таблица серверов (CSV: название, хост, порт, пользователь, папка)', filters: [{ name: 'CSV', extensions: ['csv', 'txt'] }], properties: ['openFile'] });
    if (r.canceled) return done(0, 0);
    const list = parseCsv(fs.readFileSync(r.filePaths[0], 'utf8'));
    return done(addImported(list, 'Импорт CSV'), list.length);
  });
  ipcMain.handle('export:csv', async () => {
    const r = await dialog.showSaveDialog(ctx.win(), { title: 'Экспорт списка серверов в Excel (CSV)', defaultPath: 'APEX-Term-servers.csv' });
    if (r.canceled) return false;
    const esc = v => /[";\n]/.test(String(v || '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v || '');
    const rows = [['Папка', 'Название', 'Тип', 'Хост', 'Порт', 'Пользователь', 'Заметка'].join(';'), ...store().sessions.map(s => [s.folder, s.name, s.type || 'ssh', s.host || s.url, s.port, s.user, s.note].map(esc).join(';'))];
    fs.writeFileSync(r.filePath, '\ufeff' + rows.join('\r\n')); return true;
  });

  // сейф паролей
  ipcMain.handle('vault:list', () => vaultPublic());
  ipcMain.handle('vault:save', (_e, v) => {
    const st = store(); st.vault = st.vault || [];
    const ex = st.vault.find(x => x.id === v.id);
    const rec = { id: v.id || ctx.uid(), title: String(v.title || '').slice(0, 200), login: String(v.login || '').slice(0, 300), url: String(v.url || '').slice(0, 500), note: String(v.note || '').slice(0, 4000), kind: ['password', 'key', 'token', 'note'].includes(v.kind) ? v.kind : 'password', secret: ex ? ex.secret : '', updated: Date.now() };
    if (typeof v.secret === 'string') rec.secret = v.secret ? ctx.enc(v.secret) : '';
    if (ex) Object.assign(ex, rec); else st.vault.push(rec);
    ctx.saveStore(st); return vaultPublic();
  });
  ipcMain.handle('vault:delete', (_e, id) => { const st = store(); st.vault = (st.vault || []).filter(x => x.id !== id); ctx.saveStore(st); return vaultPublic(); });
  ipcMain.handle('vault:reveal', (_e, id) => { const v = (store().vault || []).find(x => x.id === id); return v && v.secret ? ctx.dec(v.secret) : ''; });
  ipcMain.handle('vault:copy', (_e, id) => {
    const v = (store().vault || []).find(x => x.id === id); if (!v || !v.secret) return false;
    const val = ctx.dec(v.secret); clipboard.writeText(val);
    setTimeout(() => { try { if (clipboard.readText() === val) clipboard.clear(); } catch { } }, 30000);
    return true;
  });

  // скриншот области окна (терминала)
  ipcMain.handle('capture:rect', async (_e, rect, mode) => {
    const w = ctx.win(); if (!w) return { ok: false };
    const img = await w.webContents.capturePage({ x: Math.max(0, Math.round(rect.x)), y: Math.max(0, Math.round(rect.y)), width: Math.max(1, Math.round(rect.width)), height: Math.max(1, Math.round(rect.height)) });
    if (mode === 'clip') { clipboard.writeImage(img); return { ok: true, clip: true }; }
    const r = await dialog.showSaveDialog(w, { title: 'Сохранить скриншот терминала', defaultPath: path.join(app.getPath('pictures'), `APEX-Term-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`), filters: [{ name: 'PNG', extensions: ['png'] }] });
    if (r.canceled) return { ok: false, canceled: true };
    fs.writeFileSync(r.filePath, img.toPNG()); return { ok: true, path: r.filePath };
  });

  // предпросмотр файла с сервера (картинки, видео) — base64, до 40 МБ
  ipcMain.handle('sftp:readB64', async (_e, tabId, full, max = 40 * 1024 * 1024) => {
    try {
      const s = await ctx.getSftp(tabId);
      const st = await new Promise((res, rej) => s.stat(full, (e, v) => e ? rej(e) : res(v)));
      if (st.size > max) return { ok: false, error: `Файл больше ${Math.round(max / 1048576)} МБ — скачайте его` };
      const buf = await new Promise((res, rej) => { const ch = []; const rs = s.createReadStream(full); rs.on('data', d => ch.push(d)); rs.on('end', () => res(Buffer.concat(ch))); rs.on('error', rej); });
      return { ok: true, b64: buf.toString('base64'), size: buf.length };
    } catch (e) { return { ok: false, error: friendlyErr(e) }; }
  });

  ipcMain.handle('sftp:chmod', async (_e, tabId, full, mode) => {
    try { const s = await ctx.getSftp(tabId); if (!s.chmod) return { ok: false, error: 'Права доступа меняются только в SSH/SFTP-сессиях' }; await new Promise((res, rej) => s.chmod(full, parseInt(mode, 8), e => e ? rej(e) : res())); return { ok: true }; }
    catch (e) { return { ok: false, error: friendlyErr(e) }; }
  });

  ipcMain.handle('app:uninstall', () => {
    const un = path.join(path.dirname(process.execPath), 'Uninstall APEX Term.exe');
    if (!fs.existsSync(un)) return { ok: false, error: 'Программа удаления не найдена — удалите APEX Term через «Параметры → Приложения».' };
    spawn(un, ['--uninstall'], { detached: true, stdio: 'ignore' }).unref();
    return { ok: true };
  });

  // ---------- новые типы сессий ----------
  ipcMain.handle('wsl:list', () => wslList());
  ipcMain.handle('serial:list', async () => { try { const { SerialPort } = require('serialport'); return (await SerialPort.list()).map(p => ({ path: p.path, name: [p.manufacturer, p.friendlyName].filter(Boolean).join(' ') })); } catch (e) { return []; } });
  ipcMain.handle('vnc:open', (_e, id) => {
    const s = store().sessions.find(x => x.id === id); if (!s) return { ok: false, error: 'Сессия не найдена' };
    const viewer = findVnc(((store().settings || {}).misc || {}).vncViewer);
    const target = `${s.host}::${s.port || 5900}`;
    try {
      if (viewer) { spawn(viewer, [target], { detached: true, stdio: 'ignore' }).unref(); return { ok: true, viewer: path.basename(viewer) }; }
      shell.openExternal(`vnc://${s.host}:${s.port || 5900}`); return { ok: true, viewer: 'системный' };
    } catch (e) { return { ok: false, error: 'VNC-клиент не найден. Установите TightVNC, RealVNC или UltraVNC — или укажите путь в Настройки → Разное.' }; }
  });

  // терминальные сессии без SSH: Shell, WSL, Mosh, Serial
  ipcMain.handle('session:spawn', async (_e, tabId, opts) => {
    const s = store().sessions.find(x => x.id === opts.sessionId); if (!s) return { ok: false, error: 'Сессия не найдена' };
    const cols = opts.cols || 120, rows = opts.rows || 32;
    if (s.type === 'serial') {
      let SerialPort; try { ({ SerialPort } = require('serialport')); } catch (e) { return { ok: false, error: 'Модуль COM-портов не загрузился: ' + e.message }; }
      return new Promise(res => {
        const port = new SerialPort({ path: s.host, baudRate: +s.baud || 115200, dataBits: +s.dataBits || 8, parity: s.parity || 'none', stopBits: +s.stopBits || 1, rtscts: s.flow === 'rtscts', xon: s.flow === 'xonxoff', xoff: s.flow === 'xonxoff', autoOpen: false });
        const conn = { client: { end: () => { try { port.close(); } catch { } } }, stream: { write: d => port.write(Buffer.from(d, 'utf8')), setWindow() { } }, local: true, serial: true };
        port.open(err => {
          if (err) return res({ ok: false, error: `Не удалось открыть ${s.host}: ${err.message}` });
          ctx.conns.set(tabId, conn); ctx.startLog(tabId, s.name || s.host);
          const dec8 = new (require('util').TextDecoder)('utf-8');
          port.on('data', d => ctx.emitData(tabId, dec8.decode(d, { stream: true })));
          port.on('close', () => { if (ctx.conns.get(tabId) === conn) { ctx.conns.delete(tabId); ctx.stopLog(tabId); send('ssh:closed', tabId); } });
          port.on('error', e2 => send('ssh:data', tabId, `\r\n\x1b[31m${e2.message}\x1b[0m\r\n`));
          res({ ok: true, name: `${s.host} · ${s.baud || 115200}` });
        });
      });
    }
    let file, args = [], cwd = os.homedir(), name = s.name;
    if (s.type === 'shell') {
      const sh = ctx.localShells().find(x => x.id === s.shell) || ctx.localShells()[0];
      file = sh.file; args = sh.args; if (s.startDir && fs.existsSync(s.startDir)) cwd = s.startDir;
    } else if (s.type === 'wsl') {
      file = wslExe(); if (!file || !fs.existsSync(file)) return { ok: false, error: 'WSL не установлен. Установите командой: wsl --install (в PowerShell от администратора).' };
      if (s.distro) args.push('-d', s.distro); args.push('--cd', '~');
    } else if (s.type === 'mosh') {
      file = wslExe(); if (!file || !fs.existsSync(file)) return { ok: false, error: 'Для Mosh нужен WSL с установленным mosh (wsl --install, затем sudo apt install mosh).' };
      if (s.distro) args.push('-d', s.distro);
      args.push('-e', 'sh', '-c', `command -v mosh >/dev/null || { echo "В WSL нет mosh. Установите: sudo apt install mosh"; exec sh; }; exec mosh --ssh="ssh -p ${+s.port || 22}" ${q((s.user || 'root') + '@' + s.host)}`);
    } else return { ok: false, error: 'Неизвестный тип сессии' };
    try {
      const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' };
      const p = ctx.pty().spawn(file, args, { name: 'xterm-256color', cols, rows, cwd, env, useConpty: true });
      const conn = { client: { end: () => { try { p.kill(); } catch { } } }, stream: { write: d => p.write(d), setWindow: (r, c) => { try { p.resize(c, r); } catch { } } }, local: true };
      ctx.conns.set(tabId, conn); ctx.startLog(tabId, name);
      p.onData(d => ctx.emitData(tabId, d));
      p.onExit(() => { if (ctx.conns.get(tabId) === conn) { ctx.conns.delete(tabId); ctx.stopLog(tabId); send('ssh:closed', tabId); } });
      if (s.startCmd && s.type !== 'mosh') setTimeout(() => { try { p.write(s.startCmd.replace(/\r?\n/g, '\r') + '\r'); } catch { } }, 700);
      return { ok: true, name };
    } catch (e) { return { ok: false, error: 'Не удалось запустить: ' + friendlyErr(e) }; }
  });

  // файловые сессии: FTP, S3, Файлы ПК — открываются в панели файлов
  ipcMain.handle('fs:open', async (_e, tabId, opts) => {
    const s = store().sessions.find(x => x.id === opts.sessionId); if (!s) return { ok: false, error: 'Сессия не найдена' };
    const pass = opts.password != null ? opts.password : ctx.dec(s.password);
    if (opts.sessionId && opts.savePassword && opts.password) { s.password = ctx.enc(opts.password); ctx.saveStore(store()); }
    try {
      let fsb;
      if (s.type === 'file') fsb = localFs(s.startDir || os.homedir());
      else if (s.type === 'ftp') {
        if (!pass && s.user && s.user !== 'anonymous') return { ok: false, needPassword: true };
        const ftp = require('basic-ftp'); const cl = new ftp.Client(20000);
        try { await cl.access({ host: s.host, port: +s.port || 21, user: s.user || 'anonymous', password: pass || 'anonymous@', secure: s.ftpSecure === 'explicit' ? true : s.ftpSecure === 'implicit' ? 'implicit' : false, secureOptions: { rejectUnauthorized: false } }); }
        catch (e) { cl.close(); const auth = /530|login|auth/i.test(e.message); return { ok: false, error: auth ? 'Неверный логин или пароль FTP' : friendlyErr(e), authFailed: auth }; }
        fsb = ftpFs(cl);
      } else if (s.type === 's3') {
        if (!pass) return { ok: false, needPassword: true };
        fsb = s3Fs({ endpoint: s.url, region: s.region, bucket: s.bucket, access: s.user, secret: pass });
        try { await new Promise((res, rej) => fsb.readdir(s.bucket ? '/' : '/', (e, v) => e ? rej(e) : res(v))); } catch (e) { const auth = /SignatureDoesNotMatch|InvalidAccessKeyId|AccessDenied|403/.test(e.message); return { ok: false, error: auth ? 'S3: неверный ключ доступа или секрет' : friendlyErr(e), authFailed: auth }; }
      } else return { ok: false, error: 'Этот тип не открывается как файлы' };
      ctx.conns.set(tabId, { client: { end: () => fsb.end() }, stream: { write() { }, setWindow() { } }, fsb, sftp: null, fileOnly: true });
      return { ok: true };
    } catch (e) { return { ok: false, error: friendlyErr(e) }; }
  });

  // обновления
  ipcMain.handle('update:download', async (_e, url, version, meta) => {
    try { const f = await downloadUpdate(url, version, meta, pr => send('update:progress', pr)); pendingInstaller = f; return { ok: true }; }
    catch (e) { logError('update', e); return { ok: false, error: friendlyErr(e) }; }
  });
  ipcMain.handle('update:run', (_e, mode) => {
    if (!pendingInstaller || !fs.existsSync(pendingInstaller)) return { ok: false, error: 'Обновление ещё не скачано' };
    try { ctx.onUpdRun && ctx.onUpdRun(pendingInstaller, mode); } catch { }
    if (mode === 'onquit') { ctx.setQuitInstaller(pendingInstaller); return { ok: true }; }
    const args = mode === 'silent' ? ['/S', '--force-run'] : [];
    try {
      const ch = spawn(pendingInstaller, args, { detached: true, stdio: 'ignore' });
      ch.on('error', e => { logError('update', e); send('toast', 'Не удалось запустить установщик: ' + e.message + ' — его можно открыть вручную: ' + pendingInstaller); });
      ch.unref();
    } catch (e) { logError('update', e); return { ok: false, error: e.message }; }
    setTimeout(() => { app.isQuitting = true; app.quit(); }, 1500);
    return { ok: true };
  });

  // блокировка вместе с Windows
  powerMonitor.on('lock-screen', () => { const sec = (store().settings || {}).security || {}; if (sec.lockWithWindows && ctx.hasMaster()) ctx.lock(); });
  powerMonitor.on('suspend', () => { const sec = (store().settings || {}).security || {}; if (sec.lockWithWindows && ctx.hasMaster()) ctx.lock(); });
}

// запуск самопроверки из командной строки: "APEX Term.exe" --self-test=report.json
function selfTestCli(ctx) {
  const a = process.argv.find(x => /^--self-test=/.test(x)); if (!a) return false;
  C = C || ctx;
  const out = a.slice('--self-test='.length);
  const write = r => { try { fs.writeFileSync(out, JSON.stringify(r, null, 2)); } catch { } };
  setTimeout(() => app.exit(2), 75000);
  selfTest(write).then(r => { write(r); app.exit(0); }, e => { fs.writeFileSync(out, JSON.stringify([{ name: 'self-test', ok: 'fail', info: e.message }])); app.exit(1); });
  return true;
}

module.exports = { init, friendlyErr, logError, selfTestCli, execOn, backupNow: t => backupNow(t), readLog: () => { try { return fs.readFileSync(LOG_FILE(), 'utf8').slice(-60000); } catch { return ''; } } };
