// APEX Term 1.5 — главный процесс: вкладка в отдельном окне, синхронизация сессий,
// автозакрытие сейфа, масштаб и стиль Windows 11, значок-статус на панели задач,
// RDP внутри вкладки, одноразовые коды 2FA (TOTP) и отчёт об ошибке.
'use strict';
const { app, BrowserWindow, nativeImage, safeStorage, dialog, shell, clipboard } = require('electron');
const os = require('os');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn } = require('child_process');

const isWin = process.platform === 'win32';
let C = null;

// ---------- TOTP (RFC 6238) ----------
function base32Decode(s) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = String(s || '').toUpperCase().replace(/[\s=-]/g, '');
  let bits = '', out = [];
  for (const ch of clean) { const v = A.indexOf(ch); if (v < 0) throw new Error('Секрет 2FA: допустимы буквы A–Z и цифры 2–7'); bits += v.toString(2).padStart(5, '0'); }
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  if (!out.length) throw new Error('Пустой секрет 2FA');
  return Buffer.from(out);
}
function totp(secret, { now = Date.now(), step = 30, digits = 6, algo = 'sha1' } = {}) {
  const key = Buffer.isBuffer(secret) ? secret : base32Decode(secret);
  const counter = Math.floor(now / 1000 / step);
  const msg = Buffer.alloc(8); msg.writeUInt32BE(Math.floor(counter / 2 ** 32), 0); msg.writeUInt32BE(counter >>> 0, 4);
  const hm = crypto.createHmac(algo, key).update(msg).digest();
  const off = hm[hm.length - 1] & 15;
  const bin = ((hm[off] & 127) << 24) | (hm[off + 1] << 16) | (hm[off + 2] << 8) | hm[off + 3];
  return { code: String(bin % 10 ** digits).padStart(digits, '0'), left: step - Math.floor(now / 1000) % step, step };
}
// otpauth://totp/Name?secret=XXX&issuer=Y&digits=6&period=30
function parseOtp(input) {
  const s = String(input || '').trim();
  if (/^otpauth:\/\//i.test(s)) {
    const u = new URL(s);
    return { secret: u.searchParams.get('secret') || '', digits: parseInt(u.searchParams.get('digits'), 10) || 6, step: parseInt(u.searchParams.get('period'), 10) || 30, algo: (u.searchParams.get('algorithm') || 'SHA1').toLowerCase() };
  }
  return { secret: s, digits: 6, step: 30, algo: 'sha1' };
}

// ---------- убрать личное из отчёта ----------
function scrub(text) {
  return String(text || '')
    .replace(/\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/g, 'x.x.x.x')
    .replace(/\b[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){4,7}\b/gi, 'x:x::x')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, 'user@host')
    .replace(/(password|passwd|pass|token|secret|key)(\s*[=:]\s*)\S+/gi, '$1$2***')
    .replace(/C:\\Users\\[^\\\s]+/gi, 'C:\\Users\\USER').replace(/\/home\/[^/\s]+/g, '/home/USER');
}

// ---------- страна по IP (база DB-IP Lite, CC BY 4.0 — без интернета) ----------
let GEO = null;
function geoLoad() {
  if (GEO) return GEO;
  const buf = require('zlib').gunzipSync(fs.readFileSync(path.join(__dirname, 'build', 'geo', 'geo.bin.gz')));
  const hl = buf.readUInt32LE(0), head = JSON.parse(buf.slice(4, 4 + hl).toString());
  let o = 4 + hl;
  const v4 = new Uint32Array(head.n4); for (let i = 0; i < head.n4; i++, o += 4) v4[i] = buf.readUInt32LE(o);
  const k4 = buf.slice(o, o + head.n4); o += head.n4;
  const v6 = new BigUint64Array(head.n6); for (let i = 0; i < head.n6; i++, o += 8) v6[i] = buf.readBigUInt64LE(o);
  const k6 = buf.slice(o, o + head.n6);
  return (GEO = { codes: head.codes, v4, k4, v6, k6, src: head.src });
}
function bsearch(arr, x) { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m] <= x) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
function geoCountry(ip) {
  const g = geoLoad();
  const m4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  let code = '';
  if (m4) { const n = ((+m4[1] << 24) >>> 0) + (+m4[2] << 16) + (+m4[3] << 8) + +m4[4]; const i = bsearch(g.v4, n); code = i >= 0 ? g.codes[g.k4[i]] : ''; }
  else if (ip.includes(':')) {
    let [h, t] = ip.split('%')[0].split('::'); const hp = h ? h.split(':') : [], tp = t !== undefined ? (t ? t.split(':') : []) : null;
    const full = tp ? [...hp, ...Array(Math.max(0, 8 - hp.length - tp.length)).fill('0'), ...tp] : hp;
    const x = full.slice(0, 4).reduce((a, p) => (a << 16n) | BigInt(parseInt(p || '0', 16) || 0), 0n);
    const i = bsearch(g.v6, x); code = i >= 0 ? g.codes[g.k6[i]] : '';
  }
  return code && code !== '--' && code !== 'ZZ' ? code : '';
}
const isPrivateIp = ip => /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|f[cd][0-9a-f]{2}:|fe80:)/i.test(ip);
async function hostCountry(host) {
  host = String(host || '').trim().replace(/^\[|\]$/g, '');
  if (!host) return '';
  let ip = host;
  if (!/^[\d.]+$/.test(host) && !host.includes(':')) {
    try { ip = (await Promise.race([require('dns').promises.lookup(host), new Promise((_, rej) => setTimeout(() => rej(new Error('dns')), 3000))])).address; } catch { return ''; }
  }
  if (isPrivateIp(ip)) return 'LAN';
  try { return geoCountry(ip); } catch { return ''; }
}

// ---------- страна по названию сессии: «#1 Германия», «Нода Финляндии», «DE-2», «🇩🇪 node» ----------
// Базы «IP → страна» часто ошибаются у хостингов: IP зарегистрирован в одной стране, а сервер стоит в другой.
// Если страна написана в названии — это надёжнее.
let NAME_RX = null;
function nameRx() {
  if (NAME_RX) return NAME_RX;
  const list = [];
  const add = (word, code) => { word = String(word || '').toLowerCase().replace(/ё/g, 'е').trim(); if (word.length >= 3) list.push([word, code]); };
  const ru = new Intl.DisplayNames(['ru'], { type: 'region' }), en = new Intl.DisplayNames(['en'], { type: 'region' });
  let allowed = null; try { allowed = new Set(geoLoad().codes); } catch { }
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const c = String.fromCharCode(a, b);
    if (allowed && !allowed.has(c)) continue; // только настоящие страны (без ГДР, СССР, Евросоюза…)
    let r = '', e = ''; try { r = ru.of(c); e = en.of(c); } catch { }
    if (r && r !== c) add(r, c); if (e && e !== c) add(e, c);
  }
  for (const [w, c] of Object.entries({ 'сша': 'US', 'usa': 'US', 'америка': 'US', 'штаты': 'US', 'англия': 'GB', 'британия': 'GB', 'голландия': 'NL', 'holland': 'NL', 'рф': 'RU', 'оаэ': 'AE', 'uae': 'AE', 'эмираты': 'AE', 'корея': 'KR', 'гонконг': 'HK', 'тайвань': 'TW', 'чехия': 'CZ', 'молдавия': 'MD', 'белоруссия': 'BY', 'турция': 'TR', 'turkey': 'TR', 'сингапур': 'SG', 'швейцария': 'CH', 'финка': 'FI' })) list.push([w, c]);
  list.sort((x, y) => y[0].length - x[0].length);
  NAME_RX = list.map(([w, c]) => {
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // русские названия склоняются: «Германии», «Финляндией» — разрешаем другое окончание
    const ru = /[а-я]/.test(w) && w.length >= 5 && /[аяуюиыое]$/.test(w);
    const body = ru ? esc.slice(0, -1) + '[а-я]{0,3}' : esc + (/[а-я]/.test(w) ? '[а-я]{0,2}' : '');
    return [new RegExp('(?:^|[^a-zа-я])' + body + '(?![a-zа-я])', 'i'), c];
  });
  return NAME_RX;
}
const CODE_STOP = new Set(['IT', 'AM', 'PM', 'TV', 'ID', 'IO', 'AI', 'MY', 'ME', 'NO', 'TO', 'IN', 'IS', 'AT', 'BE', 'SO', 'OR', 'AS', 'AN', 'GO', 'DO', 'MS', 'TG', 'BY', 'CO', 'PS', 'VG', 'SC', 'SA', 'ST', 'CC', 'CV', 'PR', 'SE']);
function countryFromName(name) {
  name = String(name || '');
  // флаг-эмодзи 🇩🇪
  const f = name.match(/([\u{1F1E6}-\u{1F1FF}])([\u{1F1E6}-\u{1F1FF}])/u);
  if (f) return String.fromCharCode(f[1].codePointAt(0) - 0x1F1E6 + 65, f[2].codePointAt(0) - 0x1F1E6 + 65);
  const low = name.toLowerCase().replace(/ё/g, 'е');
  for (const [rx, c] of nameRx()) if (rx.test(low)) return c;
  // «DE-1», «NL node», «[FI]» — только заглавные коды, кроме похожих на обычные слова
  const ru = new Intl.DisplayNames(['en'], { type: 'region' });
  let allowed = null; try { allowed = new Set(geoLoad().codes); } catch { }
  for (const m of name.matchAll(/(?:^|[^A-Za-z])([A-Z]{2})(?![A-Za-z])/g)) { const c = m[1] === 'UK' ? 'GB' : m[1]; if (CODE_STOP.has(c) || (allowed && !allowed.has(c))) continue; try { const n = ru.of(c); if (n && n !== c) return c; } catch { } }
  return '';
}
// уточнение через интернет (по желанию): ipinfo.io знает, где реально стоят серверы хостингов, точнее встроенной базы
async function webCountry(ip) {
  try {
    const { net } = require('electron');
    const r = await Promise.race([net.fetch('https://ipinfo.io/' + encodeURIComponent(ip) + '/country', { headers: { 'User-Agent': 'APEX-Term' } }), new Promise((_, rej) => setTimeout(() => rej(new Error('t')), 6000))]);
    if (!r.ok) return '';
    const c = (await r.text()).trim().toUpperCase();
    return /^[A-Z]{2}$/.test(c) ? c : '';
  } catch { return ''; }
}

function init(ctx) {
  C = ctx;
  const { ipcMain, send } = ctx;
  const store = () => ctx.store();
  const set = () => store().settings;

  // ===== вкладка в отдельном окне =====
  ipcMain.handle('win:detach', (_e, payload) => {
    const main = ctx.win();
    const b = main ? main.getBounds() : { x: 80, y: 80, width: 1100, height: 720 };
    const w = new BrowserWindow({
      width: Math.round(b.width * 0.8), height: Math.round(b.height * 0.8), x: b.x + 40, y: b.y + 40, minWidth: 600, minHeight: 400,
      backgroundColor: '#1e2430', title: 'APEX Term', icon: path.join(__dirname, 'build', 'icon.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, webviewTag: true }
    });
    ctx.extraWins.add(w);
    const n = ctx.extraWins.size + Math.floor(Math.random() * 1000);
    w.loadFile(path.join(__dirname, 'src', 'index.html'), { query: { detach: Buffer.from(JSON.stringify(payload || {})).toString('base64'), wid: String(n) } });
    w.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    w.webContents.on('will-navigate', e => e.preventDefault());
    const wc = w.webContents;
    w.on('closed', () => {
      ctx.extraWins.delete(w);
      for (const [id, o] of ctx.tabOwner) if (o === wc) { ctx.closeConn(id); ctx.tabOwner.delete(id); }
    });
    return { ok: true };
  });

  // ===== масштаб интерфейса и стиль Windows 11 =====
  const applyLook = w => {
    if (!w || w.isDestroyed()) return;
    const ui = set().ui || {};
    try { w.webContents.setZoomFactor(Math.min(2, Math.max(0.7, +((set().display || {}).zoom) || 1))); } catch { }
    if (isWin && typeof w.setBackgroundMaterial === 'function') {
      try { w.setBackgroundMaterial(ui.mica ? 'mica' : 'none'); if (ui.mica) w.setBackgroundColor('#00000000'); else w.setBackgroundColor('#1e2430'); } catch { }
    }
  };
  ipcMain.handle('win:look', e => { applyLook(BrowserWindow.fromWebContents(e.sender)); return { ok: true, mica: isWin && /^10\.0\.2[2-9]\d{3}/.test(os.release()) }; });

  // ===== значок на панели задач: красная точка, если сервер не отвечает =====
  ipcMain.on('app:badge', (_e, down, dataUrl) => {
    const w = ctx.win(); if (!w || w.isDestroyed()) return;
    try {
      if (down > 0 && dataUrl) w.setOverlayIcon(nativeImage.createFromDataURL(dataUrl), `Не отвечает серверов: ${down}`);
      else w.setOverlayIcon(null, '');
    } catch { }
    try { const t = ctx.tray(); if (t) t.setToolTip(down > 0 ? `APEX Term — не отвечает серверов: ${down}` : 'APEX Term'); } catch { }
  });
  ipcMain.on('app:flash', () => { const w = ctx.win(); if (w && !w.isFocused()) try { w.flashFrame(true); } catch { } });

  // ===== автозакрытие сейфа без подключений =====
  let lastUse = Date.now();
  ctx.touchVault = () => { lastUse = Date.now(); };
  setInterval(() => {
    const mins = parseInt((set().security || {}).vaultIdle, 10) || 0;
    if (!mins || !ctx.hasMaster() || ctx.vaultLocked()) return;
    if (ctx.conns.size) { lastUse = Date.now(); return; }
    if (Date.now() - lastUse > mins * 60000) { ctx.lockVault(); lastUse = Date.now(); }
  }, 30000).unref();

  // ===== 2FA-коды (TOTP) для записей сейфа =====
  ipcMain.handle('totp:set', (_e, id, input) => {
    const v = (store().vault || []).find(x => x.id === id); if (!v) return { ok: false, error: 'Запись не найдена' };
    if (!input) { delete v.totp; ctx.saveStore(store()); return { ok: true }; }
    try { const o = parseOtp(input); totp(o.secret, o); v.totp = ctx.enc(JSON.stringify(o)); ctx.saveStore(store()); return { ok: true }; }
    catch (e) { return { ok: false, error: e.message.startsWith('Секрет') || e.message.startsWith('Пустой') ? e.message : 'Не похоже на секрет 2FA: нужна строка из букв A–Z и цифр 2–7 или ссылка otpauth://' }; }
  });
  ipcMain.handle('totp:codes', () => {
    const out = {};
    for (const v of store().vault || []) if (v.totp) try { const o = JSON.parse(ctx.dec(v.totp)); out[v.id] = totp(o.secret, o); } catch { out[v.id] = { code: '——————', left: 0, error: true }; }
    return out;
  });

  // ===== синхронизация сессий через папку (OneDrive, Яндекс Диск, флешка) =====
  const SYNC_NAME = 'APEX-Term-sync.apexterm';
  const deviceId = () => { const s = set(); if (!s.deviceId) { s.deviceId = crypto.randomUUID(); ctx.saveStore(store()); } return s.deviceId; };
  const syncCfg = () => set().sync || {};
  const syncPw = () => { try { return set().syncPw && safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(Buffer.from(set().syncPw, 'base64')) : ''; } catch { return ''; } };
  const syncFile = () => syncCfg().dir ? path.join(syncCfg().dir, SYNC_NAME) : '';
  let syncTimer = null, applying = false, lastWritten = '';
  function writeSync(force) {
    const f = syncFile(), pw = syncPw();
    if (!f || !pw || (!syncCfg().on && !force)) return { ok: false, error: 'Синхронизация не настроена' };
    if (ctx.vaultLocked()) return { ok: false, error: 'Откройте сейф — без него пароли не выгрузить' };
    // настройки не синхронизируем (у каждого ПК свои), только сессии, папки, туннели, сейф и ключи серверов
    const { settings, ...data } = ctx.buildTransfer();
    const json = JSON.stringify(data);
    // на другом ПК есть свежие изменения, которые здесь ещё не загружены — не затираем их
    if (!force) { const j = peekSync(); if (j && j.device !== deviceId() && j.at > (set().syncSeen || 0) && j.hash !== lastWritten) { send('sync:available', { deviceName: j.deviceName, at: j.at }); return { ok: false, error: 'Сначала загрузите изменения с другого компьютера' }; } }
    const hash = crypto.createHash('sha256').update(json).digest('hex');
    if (!force && hash === lastWritten) return { ok: true, same: true };
    const salt = crypto.randomBytes(16).toString('base64');
    const at = Date.now();
    const body = ctx.aesEnc(ctx.kdf(pw, salt), json);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f + '.tmp', JSON.stringify({ format: 'apexterm-sync', v: 1, device: deviceId(), deviceName: os.hostname(), at, salt, hash, data: body }));
    fs.renameSync(f + '.tmp', f);
    lastWritten = hash; set().syncSeen = at; set().syncLast = at;
    return { ok: true, at };
  }
  ctx.saveHooks.push(() => {
    if (applying || !syncCfg().on) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { try { const r = writeSync(); if (r.ok && !r.same) send('sync:state', { at: r.at, dir: 'out' }); else if (!r.ok && !/Сначала загрузите|Откройте сейф/.test(r.error)) send('sync:state', { error: r.error }); } catch (e) { send('sync:state', { error: e.message }); } }, 8000);
  });
  function peekSync() {
    const f = syncFile(); if (!f || !fs.existsSync(f)) return null;
    try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j.format !== 'apexterm-sync') return null; return j; } catch { return null; }
  }
  const currentHash = () => { try { if (ctx.vaultLocked()) return ''; const { settings, ...d } = ctx.buildTransfer(); return crypto.createHash('sha256').update(JSON.stringify(d)).digest('hex'); } catch { return ''; } };
  function checkSync(notify = true) {
    if (!syncCfg().on) return null;
    const j = peekSync(); if (!j) return null;
    if (j.device === deviceId()) { if (!lastWritten) lastWritten = j.hash; return null; }
    if (j.at <= (set().syncSeen || 0) || j.hash === lastWritten) return null;
    if (j.hash && j.hash === currentHash()) { set().syncSeen = j.at; lastWritten = j.hash; return null; } // у нас уже то же самое
    const info = { deviceName: j.deviceName, at: j.at };
    if (notify) send('sync:available', info);
    return info;
  }
  setTimeout(() => checkSync(), 6000);
  setInterval(() => checkSync(), 120000).unref();
  ipcMain.handle('sync:get', () => ({ ...syncCfg(), hasPw: !!set().syncPw, last: set().syncLast || 0, file: syncFile(), pending: checkSync(false) }));
  ipcMain.handle('sync:pickDir', async () => {
    const r = await dialog.showOpenDialog(ctx.win(), { title: 'Папка для синхронизации (OneDrive, Яндекс Диск, Google Диск, флешка)', properties: ['openDirectory', 'createDirectory'] });
    return r.canceled ? null : r.filePaths[0];
  });
  ipcMain.handle('sync:setup', (_e, o) => {
    if (!o || !o.dir) return { ok: false, error: 'Выберите папку' };
    if (o.password != null && o.password !== '') {
      if (o.password.length < 8) return { ok: false, error: 'Пароль синхронизации — минимум 8 символов' };
      if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: 'Шифрование Windows недоступно' };
      set().syncPw = safeStorage.encryptString(o.password).toString('base64');
    }
    if (!set().syncPw) return { ok: false, error: 'Задайте пароль синхронизации' };
    set().sync = { dir: o.dir, on: o.on !== false };
    // если в папке уже есть файл с другого ПК — проверим, что пароль подходит
    const j = peekSync();
    if (j) { try { ctx.aesDec(ctx.kdf(syncPw(), j.salt), j.data); } catch { set().sync.on = false; ctx.saveStore(store()); return { ok: false, error: 'В папке уже есть файл синхронизации с другим паролем. Введите тот же пароль, что на другом компьютере.' }; } }
    applying = true; ctx.saveStore(store()); applying = false;
    const other = j && j.device !== deviceId() ? { deviceName: j.deviceName, at: j.at } : null;
    if (!other) { try { writeSync(true); } catch (e) { return { ok: false, error: e.message }; } }
    return { ok: true, other };
  });
  ipcMain.handle('sync:off', () => { set().sync = { ...syncCfg(), on: false }; ctx.saveStore(store()); return { ok: true }; });
  ipcMain.handle('sync:now', () => { try { return writeSync(true); } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.handle('sync:pull', () => {
    const j = peekSync(); if (!j) return { ok: false, error: 'Файл синхронизации не найден' };
    if (ctx.vaultLocked()) return { ok: false, error: 'Откройте сейф' };
    let data;
    try { data = JSON.parse(ctx.aesDec(ctx.kdf(syncPw(), j.salt), j.data)); } catch { return { ok: false, error: 'Пароль синхронизации не подходит к файлу' }; }
    try { ctx.backupNow && ctx.backupNow('перед синхронизацией'); } catch { }
    applying = true;
    try { ctx.applyTransfer(data, 'sync'); } finally { applying = false; }
    set().syncSeen = j.at; lastWritten = j.hash; ctx.saveStore(store());
    return { ok: true, store: ctx.publicStore() };
  });
  ipcMain.handle('sync:skip', () => { const j = peekSync(); if (j) { set().syncSeen = j.at; ctx.saveStore(store()); } return { ok: true }; });

  // ===== отчёт об ошибке (без паролей и IP) =====
  ipcMain.handle('report:build', async (_e, extra) => {
    let log = '';
    try { log = await ctx.readLog(); } catch { }
    const s = set();
    const safeSettings = JSON.stringify({ lang: s.lang, theme: s.theme, ui: s.ui, term: s.term && { scrollback: s.term.scrollback, gpu: s.term.gpu }, security: s.security && { lockMode: s.security.lockMode }, monInterval: s.monInterval }, null, 1);
    const sessions = store().sessions.reduce((a, x) => { const k = x.type || 'ssh'; a[k] = (a[k] || 0) + 1; return a; }, {});
    const text = [
      '# APEX Term — отчёт об ошибке', '',
      `Версия: ${app.getVersion()} · Electron ${process.versions.electron} · ${os.type()} ${os.release()} ${os.arch()}`,
      `Память: ${Math.round(os.totalmem() / 2 ** 30)} ГБ · экранов: ${require('electron').screen.getAllDisplays().length}`,
      `Сессий по типам: ${JSON.stringify(sessions)} · сейф: ${ctx.hasMaster() ? 'с паролем' : 'без пароля'}`, '',
      '## Что случилось', scrub(extra && extra.what || '(не указано)'), '',
      '## Настройки (без паролей)', '```', safeSettings, '```', '',
      '## Журнал ошибок (последние строки)', '```', scrub(log).split('\n').slice(-120).join('\n'), '```'
    ].join('\n');
    return { ok: true, text };
  });
  ipcMain.handle('report:save', async (_e, text) => {
    const r = await dialog.showSaveDialog(ctx.win(), { title: 'Сохранить отчёт', defaultPath: path.join(app.getPath('desktop'), `APEX-Term-report-${new Date().toISOString().slice(0, 10)}.md`) });
    if (r.canceled) return { ok: false };
    fs.writeFileSync(r.filePath, scrub(text)); return { ok: true, path: r.filePath };
  });
  ipcMain.handle('report:issue', (_e, text) => {
    const body = scrub(text).slice(0, 6000);
    shell.openExternal('https://github.com/Dubstep2004/apex-term/issues/new?title=' + encodeURIComponent('Ошибка в APEX Term ' + app.getVersion()) + '&body=' + encodeURIComponent(body));
    return { ok: true };
  });

  // ===== флаги стран по IP =====
  // метка «для какого адреса определена страна» — HMAC со своим секретом (секрет зашифрован как пароли),
  // чтобы по метке нельзя было подобрать IP, пока сейф закрыт
  const geoKey = () => {
    const st = store(); let k = '';
    try { k = st.geoKeyEnc ? ctx.dec(st.geoKeyEnc) : ''; } catch { k = ''; }
    if (!k) { k = crypto.randomBytes(16).toString('hex'); st.geoKeyEnc = ctx.enc(k); }
    return k;
  };
  const hostTag = (h, key) => crypto.createHmac('sha256', key).update(String(h || '').trim().toLowerCase()).digest('hex').slice(0, 16);
  let geoBusy = false;
  ipcMain.handle('geo:fill', async (_e, force) => {
    if (geoBusy || ctx.vaultLocked()) return { changed: 0 };
    geoBusy = true; let changed = 0;
    try {
      const key = geoKey();
      const web = !!((set().display || {}).flagsWeb);
      for (const s of store().sessions) {
        if (s.countryManual || ['file', 'shell', 'wsl', 'serial', 'browser', 's3'].includes(s.type)) continue;
        const byName = countryFromName(s.name);
        if (!s.host && !byName) continue;
        const tag = hostTag((s.host || '') + '|' + (s.name || '') + '|' + (web ? 'w' : ''), key);
        if (!force && s.countryFor === tag && s.country !== undefined) continue;
        let c = byName, src = byName ? 'name' : '';
        if (!c && s.host) {
          c = await hostCountry(s.host); src = c ? 'ip' : '';
          if (web && c && c !== 'LAN') { let ip = s.host; if (!/^[\d.:]+$/.test(ip)) { try { ip = (await require('dns').promises.lookup(ip)).address; } catch { ip = ''; } } const w = ip ? await webCountry(ip) : ''; if (w) { c = w; src = 'web'; } }
          if (c === '' && !/^[\d.:]+$/.test(s.host) && s.countryFor === tag) continue; // DNS не ответил — оставим как было
        }
        if (s.country !== c || s.countrySrc !== src) changed++;
        s.country = c; s.countrySrc = src; s.countryFor = tag;
      }
      if (changed) ctx.saveStore(store());
    } finally { geoBusy = false; }
    return { changed, store: changed ? ctx.publicStore() : null };
  });
  ipcMain.handle('geo:set', (_e, id, code) => {
    const s = store().sessions.find(x => x.id === id); if (!s) return { ok: false };
    if (code === 'auto') { delete s.countryManual; delete s.countryFor; delete s.countrySrc; }
    else { s.country = /^([A-Z]{2}|LAN)$/.test(code) ? code : ''; s.countryManual = true; s.countrySrc = 'manual'; }
    ctx.saveStore(store());
    return { ok: true, store: ctx.publicStore() };
  });
  ipcMain.handle('geo:lookup', async (_e, host) => ({ country: await hostCountry(host) }));
  ipcMain.handle('geo:info', () => { try { return { src: geoLoad().src }; } catch (e) { return { error: e.message }; } });

  // ===== сеть: пинг-серия, маршрут, доступность из разных стран =====
  const sessHost = sid => { const s = store().sessions.find(x => x.id === sid); return s && s.host ? { host: s.host.trim(), port: +s.port || 22, s } : null; };
  const tcpTime = (host, port, ms = 3000) => new Promise(res => { const t0 = process.hrtime.bigint(); const so = require('net').connect({ host, port }); const fin = v => { try { so.destroy(); } catch { } res(v); }; so.setTimeout(ms, () => fin(null)); so.on('connect', () => fin(Number(process.hrtime.bigint() - t0) / 1e6)); so.on('error', () => fin(null)); });
  ipcMain.handle('net:pingSeries', async (_e, sid, count) => {
    const h = sessHost(sid); if (!h) return { ok: false, error: 'У сессии нет адреса' };
    const out = []; for (let i = 0; i < Math.min(30, count || 10); i++) { out.push(await tcpTime(h.host, h.port)); await new Promise(r => setTimeout(r, 250)); }
    return { ok: true, list: out, port: h.port };
  });
  ipcMain.handle('net:trace', (_e, sid) => new Promise(res => {
    const h = sessHost(sid); if (!h) return res({ ok: false, error: 'У сессии нет адреса' });
    if (!/^[\w.:-]+$/.test(h.host)) return res({ ok: false, error: 'Неверный адрес' });
    const p = isWin ? spawn('tracert', ['-d', '-w', '900', '-h', '25', h.host], { windowsHide: true }) : spawn('traceroute', ['-n', '-q', '3', '-w', '1', '-m', '25', h.host]);
    let out = ''; const kill = setTimeout(() => { try { p.kill(); } catch { } }, 70000);
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
    p.on('error', e => { clearTimeout(kill); res({ ok: false, error: isWin ? e.message : 'Нет программы traceroute' }); });
    p.on('close', () => {
      clearTimeout(kill);
      const hops = [];
      for (const l of out.split(/\r?\n/)) {
        const m = l.match(/^\s*(\d+)\s+(.*)$/); if (!m) continue;
        const ms = [...m[2].matchAll(/(<?\d+(?:[.,]\d+)?)\s*(?:ms|мс)/gi)].map(x => parseFloat(x[1].replace('<', '').replace(',', '.')));
        const ip = (m[2].match(/(\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f]*:[0-9a-f:]+)\s*$/i) || m[2].match(/(\d{1,3}(?:\.\d{1,3}){3})/) || [])[1] || '';
        hops.push({ n: +m[1], ip, ms: ms.length ? Math.min(...ms) : null, country: ip ? (isPrivateIp(ip) ? 'LAN' : (() => { try { return geoCountry(ip); } catch { return ''; } })()) : '' });
      }
      res({ ok: hops.length > 0, hops, error: hops.length ? '' : 'Маршрут не получен' });
    });
  }));
  // check-host.net: TCP-подключение к серверу с узлов в разных странах (IP сервера уходит на check-host.net — окно предупреждает)
  ipcMain.handle('net:checkhost', async (_e, sid, port) => {
    const h = sessHost(sid); if (!h) return { ok: false, error: 'У сессии нет адреса' };
    const { net } = require('electron');
    const target = `${h.host.includes(':') ? '[' + h.host + ']' : h.host}:${parseInt(port, 10) || h.port}`;
    const get = async u => { const r = await net.fetch(u, { headers: { Accept: 'application/json' } }); if (!r.ok) throw new Error('check-host.net ответил ' + r.status); return r.json(); };
    try {
      const start = await get('https://check-host.net/check-tcp?host=' + encodeURIComponent(target) + '&max_nodes=60');
      if (!start.ok || !start.request_id) return { ok: false, error: 'check-host.net не принял проверку' };
      const nodes = start.nodes || {};
      let result = {};
      for (let i = 0; i < 12; i++) {
        await new Promise(r => setTimeout(r, 2000));
        result = await get('https://check-host.net/check-result/' + start.request_id);
        if (Object.values(result).every(v => v !== null)) break;
      }
      const list = Object.entries(nodes).map(([id, info]) => {
        const r = result[id];
        let ok = null, ms = null, err = '';
        if (Array.isArray(r) && r.length) { const x = r[0]; if (x && typeof x === 'object' && !Array.isArray(x)) { if (x.time != null) { ok = true; ms = Math.round(x.time * 1000); } else { ok = false; err = x.error || 'нет ответа'; } } }
        else if (r === null || r === undefined) err = 'не успел';
        return { id, cc: String(info[0] || '').toUpperCase(), country: info[1], city: info[2], ok, ms, err };
      });
      return { ok: true, list, link: start.permanent_link, target: (h.s.hidden ? '' : target) };
    } catch (e) { return { ok: false, error: 'Нет связи с check-host.net: ' + e.message }; }
  });

  // ===== RDP во вкладке =====
  // mstsc запускается с файлом .rdp (размер под вкладку), окно встраивается в APEX Term (SetParent)
  // и двигается вместе с вкладкой. Если встроить не вышло — остаётся обычным окном.
  const rdps = new Map(); // tabId -> { proc, helper, hwnd }
  let helper = null, helperBuf = '';
  const helperWaiters = [];
  function rdpHelper() {
    if (helper && !helper.killed) return helper;
    const ps = `
Add-Type @'
using System; using System.Runtime.InteropServices; using System.Diagnostics; using System.Text;
public static class Emb {
  [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr c, IntPtr p);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr h, int i, int v);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int hh, bool r);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  public static IntPtr Find(int pid) { IntPtr found = IntPtr.Zero; EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); if (p == pid && IsWindowVisible(h)) { var sb = new StringBuilder(64); GetClassName(h, sb, 64); if (sb.ToString() == "TscShellContainerClass") { found = h; return false; } } return true; }, IntPtr.Zero); return found; }
  public static void Embed(IntPtr c, IntPtr p) { int st = GetWindowLong(c, -16); st = (st & ~0x00C00000 & ~0x00040000 & ~0x80000000) | 0x40000000; SetWindowLong(c, -16, st); SetParent(c, p); }
}
'@
while ($true) {
  $l = [Console]::In.ReadLine(); if ($l -eq $null) { break }
  $a = $l.Split(' ')
  try {
    switch ($a[0]) {
      'find' { $h = [Emb]::Find([int]$a[1]); [Console]::Out.WriteLine("hwnd " + $a[1] + " " + $h.ToInt64()) }
      'embed' { [Emb]::Embed([IntPtr][long]$a[1], [IntPtr][long]$a[2]); [Console]::Out.WriteLine("ok embed") }
      'move' { [Emb]::MoveWindow([IntPtr][long]$a[1], [int]$a[2], [int]$a[3], [int]$a[4], [int]$a[5], $true) | Out-Null }
      'show' { [Emb]::ShowWindow([IntPtr][long]$a[1], [int]$a[2]) | Out-Null }
    }
  } catch { [Console]::Out.WriteLine("err " + $_.Exception.Message) }
}`;
    helper = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps], { windowsHide: true });
    helper.stdout.on('data', d => {
      helperBuf += d; let i;
      while ((i = helperBuf.indexOf('\n')) >= 0) { const line = helperBuf.slice(0, i).trim(); helperBuf = helperBuf.slice(i + 1); const w = helperWaiters.findIndex(x => line.startsWith(x.prefix)); if (w >= 0) helperWaiters.splice(w, 1)[0].res(line); }
    });
    helper.on('exit', () => { helper = null; });
    helper.on('error', () => { helper = null; });
    return helper;
  }
  const hcmd = (line, wait) => new Promise(res => {
    const h = rdpHelper(); if (!h) return res('');
    if (wait) { helperWaiters.push({ prefix: wait, res }); setTimeout(() => res(''), 8000); }
    h.stdin.write(line + '\n'); if (!wait) res('');
  });
  const ownHwnd = w => { const b = w.getNativeWindowHandle(); return b.length >= 8 ? b.readBigInt64LE(0).toString() : String(b.readInt32LE(0)); };
  ipcMain.handle('rdp:tab', async (e, tabId, id, rect) => {
    const s = store().sessions.find(x => x.id === id);
    if (!s) return { ok: false, error: 'Сессия не найдена' };
    if (!isWin) return { ok: false, error: 'RDP работает только в Windows' };
    const w = BrowserWindow.fromWebContents(e.sender);
    // rect приходит уже в физических пикселях (умножен на devicePixelRatio в окне)
    const W = Math.max(800, Math.round(rect.width)), H = Math.max(600, Math.round(rect.height));
    const dir = path.join(app.getPath('temp'), 'apex-rdp'); fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, `${id}.rdp`);
    const clean = v => String(v || '').replace(/[\r\n]/g, '').trim();
    const host = `${clean(s.host)}${s.port && s.port !== 3389 ? ':' + s.port : ''}`;
    fs.writeFileSync(f, [`full address:s:${host}`, `username:s:${clean(s.user)}`, 'screen mode id:i:1', `desktopwidth:i:${W}`, `desktopheight:i:${H}`, 'smart sizing:i:1', 'dynamic resolution:i:1', 'prompt for credentials:i:0', 'authentication level:i:2', 'redirectclipboard:i:1', 'autoreconnection enabled:i:1'].join('\r\n'), 'utf16le');
    // пароль кладём во временное хранилище Windows на 30 секунд, чтобы mstsc вошёл сам
    const pw = ctx.dec(s.password);
    if (pw && s.user) {
      await new Promise(res => { try { const ck = spawn('cmdkey', [`/generic:TERMSRV/${clean(s.host)}`, `/user:${clean(s.user)}`, `/pass:${pw}`], { windowsHide: true }); ck.on('exit', res); ck.on('error', res); setTimeout(res, 4000); } catch { res(); } });
      setTimeout(() => { try { spawn('cmdkey', [`/delete:TERMSRV/${clean(s.host)}`], { windowsHide: true }); } catch { } }, 30000);
    }
    const proc = spawn('mstsc.exe', [f], { detached: false, stdio: 'ignore' });
    const rec = { proc, hwnd: null, embedded: false };
    rdps.set(tabId, rec);
    proc.on('exit', () => { rdps.delete(tabId); send('rdp:closed', tabId); try { fs.unlinkSync(f); } catch { } });
    if ((set().rdp || {}).embed === false) return { ok: true, embedded: false };
    // ждём окно mstsc и встраиваем
    for (let i = 0; i < 40 && !rec.hwnd && rdps.has(tabId); i++) {
      await new Promise(r => setTimeout(r, 500));
      const line = await hcmd(`find ${proc.pid}`, `hwnd ${proc.pid}`);
      const hw = (line.split(' ')[2] || '0'); if (hw !== '0' && hw !== '') rec.hwnd = hw;
    }
    if (!rec.hwnd) return { ok: true, embedded: false };
    const r2 = await hcmd(`embed ${rec.hwnd} ${ownHwnd(w)}`, 'ok embed');
    rec.embedded = r2 === 'ok embed';
    if (rec.embedded) hcmd(`move ${rec.hwnd} ${Math.round(rect.x)} ${Math.round(rect.y)} ${Math.round(rect.width)} ${Math.round(rect.height)}`);
    return { ok: true, embedded: rec.embedded };
  });
  ipcMain.on('rdp:place', (_e, tabId, rect, visible) => {
    const rec = rdps.get(tabId); if (!rec || !rec.embedded) return;
    if (visible) { hcmd(`move ${rec.hwnd} ${Math.round(rect.x)} ${Math.round(rect.y)} ${Math.round(rect.width)} ${Math.round(rect.height)}`); hcmd(`show ${rec.hwnd} 5`); }
    else hcmd(`show ${rec.hwnd} 0`);
  });
  ipcMain.on('rdp:close', (_e, tabId) => { const rec = rdps.get(tabId); if (rec) try { rec.proc.kill(); } catch { } });
  app.on('before-quit', () => { for (const r of rdps.values()) try { r.proc.kill(); } catch { } try { helper && helper.kill(); } catch { } });
}

module.exports = { init, totp, base32Decode, parseOtp, scrub, geoCountry, hostCountry, countryFromName };
