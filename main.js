// APEX Term — главный процесс
const { app, BrowserWindow, ipcMain, dialog, safeStorage, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const net = require('net');
const { spawn } = require('child_process');
const { Client } = require('ssh2');
const iconv = require('iconv-lite');

let win;
const STORE_FILE = () => path.join(app.getPath('userData'), 'sessions.json');
const conns = new Map(); // tabId -> { client, stream, sftp, monitorTimer, info }

// ---------- хранилище ----------
function defaultStore() {
  return {
    folders: ['Ноды', 'Панели'],
    sessions: [],
    knownHosts: {},
    settings: { fontSize: 14, monitoring: true, copyOnSelect: true, rightClickPaste: true }
  };
}
function loadStore() {
  try {
    const s = JSON.parse(fs.readFileSync(STORE_FILE(), 'utf8'));
    const d = defaultStore();
    return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } };
  } catch { return defaultStore(); }
}
function saveStore(s) {
  fs.mkdirSync(path.dirname(STORE_FILE()), { recursive: true });
  const tmp = STORE_FILE() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2));
  fs.renameSync(tmp, STORE_FILE());
}
let store;

// ---------- шифрование ----------
// Пароли серверов: AES-256-GCM ключом из мастер-пароля (scrypt), поверх — шифрование Windows (DPAPI).
let masterKey = null;           // ключ в памяти только после разблокировки
let failCount = 0;
const hasMaster = () => !!(store && store.master && store.master.salt);
function kdf(pw, saltB64) { return crypto.scryptSync(pw, Buffer.from(saltB64, 'base64'), 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }); }
function aesEnc(key, text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
}
function aesDec(key, b64) {
  const b = Buffer.from(b64, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
const osWrap = t => safeStorage.isEncryptionAvailable() ? 'e:' + safeStorage.encryptString(t).toString('base64') : 'p:' + Buffer.from(t, 'utf8').toString('base64');
function osUnwrap(v) {
  if (v.startsWith('e:')) return safeStorage.decryptString(Buffer.from(v.slice(2), 'base64'));
  if (v.startsWith('p:')) return Buffer.from(v.slice(2), 'base64').toString('utf8');
  return '';
}
function enc(text, key = masterKey) {
  if (!text) return '';
  if (hasMaster()) {
    if (!key) throw new Error('Приложение заблокировано');
    return 'm' + osWrap(aesEnc(key, text));
  }
  return osWrap(text);
}
function dec(v, key = masterKey) {
  if (!v) return '';
  try {
    if (v.startsWith('m')) { if (!key) return ''; return aesDec(key, osUnwrap(v.slice(1))); }
    return osUnwrap(v);
  } catch { return ''; }
}
const isLocked = () => hasMaster() && !masterKey;

// В интерфейс уходят сессии без паролей
function publicStore() {
  if (isLocked()) return { locked: true, hasMaster: true };
  return {
    hasMaster: hasMaster(),
    folders: store.folders,
    settings: store.settings,
    sessions: store.sessions.map(s => {
      const { password, passphrase, ...rest } = s;
      return { ...rest, hasPassword: !!password };
    })
  };
}
const uid = () => crypto.randomBytes(6).toString('hex');

// ---------- окно ----------
function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 840, minWidth: 900, minHeight: 560,
    backgroundColor: '#1e2430',
    title: 'APEX Term',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, webviewTag: true }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.on('minimize', () => send('win:minimize'));
}

app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', (_ev, prefs) => { delete prefs.preload; prefs.nodeIntegration = false; prefs.contextIsolation = true; });
  if (wc.getType() === 'webview') wc.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
});
// самоподписанные сертификаты панелей: разрешаем только в браузер-вкладках
app.on('certificate-error', (e, wc, _url, _err, _cert, cb) => {
  if (wc.getType() === 'webview') { e.preventDefault(); cb(true); } else cb(false);
});

app.whenReady().then(() => {
  store = loadStore();
  createWindow();
  if (!isLocked()) win.webContents.once('did-finish-load', autoStartTunnels);
});
app.on('window-all-closed', () => {
  for (const c of conns.values()) try { c.client.end(); } catch { }
  app.quit();
});

// все операции, кроме разблокировки, запрещены пока приложение заблокировано
const OPEN = new Set(['store:get', 'master:unlock']);
const _handle = ipcMain.handle.bind(ipcMain);
ipcMain.handle = (ch, fn) => _handle(ch, async (...a) => {
  if (!OPEN.has(ch) && isLocked()) throw new Error('Приложение заблокировано');
  return fn(...a);
});

const send = (ch, ...a) => { if (win && !win.isDestroyed()) win.webContents.send(ch, ...a); };

// ---------- сессии ----------
ipcMain.handle('store:get', () => publicStore());

ipcMain.handle('session:save', (_e, s) => {
  const existing = store.sessions.find(x => x.id === s.id);
  const rec = {
    id: s.id || uid(),
    type: ['ssh', 'sftp', 'browser', 'telnet', 'rdp'].includes(s.type) ? s.type : 'ssh',
    url: (s.url || '').trim(),
    name: (s.name || s.host || s.url || '').trim(),
    host: (s.host || '').trim(),
    port: parseInt(s.port, 10) || ({ telnet: 23, rdp: 3389 }[s.type] || 22),
    user: (s.user || 'root').trim(),
    auth: s.auth === 'key' ? 'key' : 'password',
    keyPath: s.keyPath || '',
    folder: s.folder || '',
    color: s.color || '',
    note: s.note || '',
    startCmd: s.startCmd || '',
    keepalive: s.keepalive !== false,
    compress: !!s.compress,
    jumpId: s.jumpId || '',
    fontSize: parseInt(s.fontSize, 10) || 0,
    theme: s.theme || '',
    password: existing ? existing.password : '',
    passphrase: existing ? existing.passphrase : ''
  };
  if (s.password !== undefined && s.password !== null) rec.password = s.password === '' ? '' : enc(s.password);
  if (s.clearPassword) rec.password = '';
  if (s.passphrase) rec.passphrase = enc(s.passphrase);
  if (rec.folder && !store.folders.includes(rec.folder)) addFolderPath(rec.folder);
  if (existing) Object.assign(existing, rec); else store.sessions.push(rec);
  saveStore(store);
  return publicStore();
});

ipcMain.handle('session:delete', (_e, id) => {
  store.sessions = store.sessions.filter(s => s.id !== id);
  saveStore(store);
  return publicStore();
});

ipcMain.handle('session:move', (_e, id, folder) => {
  const s = store.sessions.find(x => x.id === id);
  if (s) s.folder = folder;
  saveStore(store);
  return publicStore();
});

function addFolderPath(p) {
  const parts = p.split('/').filter(Boolean);
  for (let i = 1; i <= parts.length; i++) {
    const sub = parts.slice(0, i).join('/');
    if (!store.folders.includes(sub)) store.folders.push(sub);
  }
}
ipcMain.handle('folder:add', (_e, p) => { addFolderPath(p); saveStore(store); return publicStore(); });
ipcMain.handle('folder:rename', (_e, oldP, newP) => {
  const rep = f => f === oldP ? newP : (f.startsWith(oldP + '/') ? newP + f.slice(oldP.length) : f);
  store.folders = [...new Set(store.folders.map(rep))];
  store.sessions.forEach(s => { s.folder = rep(s.folder || ''); });
  addFolderPath(newP);
  saveStore(store);
  return publicStore();
});
ipcMain.handle('folder:delete', (_e, p) => {
  const inside = f => f === p || f.startsWith(p + '/');
  const parent = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
  store.folders = store.folders.filter(f => !inside(f));
  store.sessions.forEach(s => { if (inside(s.folder || '')) s.folder = parent; });
  saveStore(store);
  return publicStore();
});

ipcMain.handle('settings:save', (_e, st) => { store.settings = { ...store.settings, ...st }; saveStore(store); return publicStore(); });

ipcMain.handle('dialog:key', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Приватный ключ', properties: ['openFile', 'showHiddenFiles'] });
  return r.canceled ? '' : r.filePaths[0];
});

// ---------- импорт из MobaXterm ----------
function decodeText(buf) {
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) return buf.slice(3).toString('utf8');
  const u = buf.toString('utf8');
  if (!u.includes('\uFFFD')) return u;
  return iconv.decode(buf, 'win1251');
}
function parseMoba(text) {
  const out = [];
  let folder = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/^\[Bookmarks(_\d+)?\]$/i.test(line)) { folder = ''; continue; }
    const m = line.match(/^([^=]+)=(.*)$/);
    if (!m) continue;
    const key = m[1].trim(), val = m[2];
    if (key === 'SubRep') { folder = val.trim().replace(/\\/g, '/'); continue; }
    if (key === 'ImgNum') continue;
    const sm = val.match(/^\s*#109#(.*)$/); // 109 = SSH
    if (!sm) continue;
    const f = sm[1].split('%');
    const host = (f[1] || '').trim();
    if (!host) continue;
    out.push({ name: key, host, port: parseInt(f[2], 10) || 22, user: (f[3] || '').trim() || 'root', folder });
  }
  return out;
}
ipcMain.handle('import:moba', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Импорт сессий MobaXterm',
    filters: [{ name: 'MobaXterm', extensions: ['mxtsessions', 'ini'] }, { name: 'Все файлы', extensions: ['*'] }],
    properties: ['openFile']
  });
  if (r.canceled) return { count: 0, store: publicStore() };
  const items = parseMoba(decodeText(fs.readFileSync(r.filePaths[0])));
  let count = 0;
  for (const it of items) {
    if (store.sessions.some(s => s.host === it.host && s.port === it.port && s.user === it.user && s.folder === it.folder)) continue;
    if (it.folder) addFolderPath(it.folder);
    store.sessions.push({ id: uid(), auth: 'password', keyPath: '', password: '', passphrase: '', color: '', note: '', ...it });
    count++;
  }
  saveStore(store);
  return { count, found: items.length, store: publicStore() };
});

// ---------- экспорт / резерв ----------
ipcMain.handle('export:json', async () => {
  const r = await dialog.showSaveDialog(win, { title: 'Сохранить список сессий', defaultPath: 'apex-term-sessions.json' });
  if (r.canceled) return false;
  const data = { folders: store.folders, sessions: store.sessions.map(({ password, passphrase, ...s }) => s) };
  fs.writeFileSync(r.filePath, JSON.stringify(data, null, 2));
  return true;
});

// ---------- SSH ----------
function fp(key) { return 'SHA256:' + crypto.createHash('sha256').update(key).digest('base64').replace(/=+$/, ''); }

// Конфиг ssh2 по сессии (пароль/ключ/известный ключ хоста)
function sshConfig(s, password, tabId) {
  const host = s.host, port = s.port || 22;
  const cfg = {
    host, port, username: s.user || 'root',
    readyTimeout: 20000, tryKeyboard: true,
    keepaliveInterval: s.keepalive === false ? 0 : 15000, keepaliveCountMax: 4,
    compress: !!s.compress,
    hostVerifier: (key) => {
      const f = fp(key);
      const id = `${host}:${port}`;
      const known = store.knownHosts[id];
      if (!known) { store.knownHosts[id] = f; saveStore(store); if (tabId) send('ssh:notice', tabId, `Новый ключ сервера ${host} сохранён: ${f}`); return true; }
      if (known === f) return true;
      if (tabId) send('ssh:notice', tabId, `ВНИМАНИЕ: ключ сервера ${host} изменился!\r\nБыл: ${known}\r\nСейчас: ${f}\r\nПодключение отменено. Если сервер переустанавливали — сбросьте ключ в настройках сессии.`);
      return false;
    }
  };
  if (s.auth === 'key' && s.keyPath) {
    cfg.privateKey = fs.readFileSync(s.keyPath);
    const pp = dec(s.passphrase); if (pp) cfg.passphrase = pp;
    if (password) cfg.password = password;
  } else {
    if (!password) return null;
    cfg.password = password;
  }
  return cfg;
}
function connectClient(cfg, password) {
  return new Promise((res, rej) => {
    const c = new Client();
    c.on('keyboard-interactive', (_n, _i, _l, prompts, finish) => finish(prompts.map(() => password || '')));
    c.once('ready', () => res(c));
    c.once('error', rej);
    c.connect(cfg);
  });
}
// Подключение через промежуточный сервер (jump host)
async function viaJump(s, cfg, tabId) {
  if (!s.jumpId) return null;
  const j = store.sessions.find(x => x.id === s.jumpId);
  if (!j) throw new Error('Промежуточный сервер (jump host) не найден');
  const jpw = dec(j.password);
  const jcfg = sshConfig(j, jpw, tabId);
  if (!jcfg) throw new Error(`Сохраните пароль для промежуточного сервера «${j.name}»`);
  if (tabId) send('ssh:data', tabId, `\x1b[36mЧерез ${j.name} (${j.host})…\x1b[0m\r\n`);
  const jc = await connectClient(jcfg, jpw);
  cfg.sock = await new Promise((res, rej) => jc.forwardOut('127.0.0.1', 0, cfg.host, cfg.port, (e, st) => e ? rej(e) : res(st)));
  return jc;
}

ipcMain.handle('ssh:connect', async (_e, tabId, opts) => {
  const s = opts.sessionId ? store.sessions.find(x => x.id === opts.sessionId) : { host: opts.host, port: opts.port || 22, user: opts.user || 'root', auth: 'password' };
  if (!s) return { ok: false, error: 'Сессия не найдена' };
  const password = opts.password != null ? opts.password : dec(s.password);
  if (opts.sessionId && opts.savePassword && opts.password) { s.password = enc(opts.password); saveStore(store); }
  let cfg;
  try { cfg = sshConfig(s, password, tabId); } catch (e) { return { ok: false, error: 'Не удалось прочитать ключ: ' + e.message }; }
  if (!cfg) return { ok: false, needPassword: true };
  let jump = null;
  try { jump = await viaJump(s, cfg, tabId); } catch (e) { return { ok: false, error: e.message }; }

  return new Promise((resolve) => {
    const client = new Client();
    let settled = false;
    const done = r => { if (!settled) { settled = true; resolve(r); } };
    client.on('keyboard-interactive', (_n, _i, _l, prompts, finish) => finish(prompts.map(() => password || '')));
    client.on('ready', () => {
      if (opts.noShell) {
        conns.set(tabId, { client, jump, stream: { write() { }, setWindow() { } }, sftp: null, monitorTimer: null });
        if (store.settings.monitoring) startMonitor(tabId);
        return done({ ok: true });
      }
      client.shell({ term: 'xterm-256color', cols: opts.cols || 120, rows: opts.rows || 32 }, (err, stream) => {
        if (err) { client.end(); return done({ ok: false, error: err.message }); }
        conns.set(tabId, { client, jump, stream, sftp: null, monitorTimer: null });
        stream.on('data', d => send('ssh:data', tabId, d.toString('utf8')));
        stream.stderr.on('data', d => send('ssh:data', tabId, d.toString('utf8')));
        stream.on('close', () => { client.end(); });
        if (s.startCmd) setTimeout(() => stream.write(s.startCmd.replace(/\r?\n/g, '\r') + '\r'), 400);
        if (store.settings.monitoring) startMonitor(tabId);
        done({ ok: true });
      });
    });
    client.on('error', err => {
      const auth = /authentication/i.test(err.message);
      const msg = auth ? 'Неверный логин или пароль' : err.message;
      if (!settled) done({ ok: false, error: msg, authFailed: auth });
      else send('ssh:data', tabId, `\r\n\x1b[31m${msg}\x1b[0m\r\n`);
    });
    client.on('close', () => {
      if (jump) try { jump.end(); } catch { }
      const c = conns.get(tabId);
      if (c && c.client === client) { stopMonitor(tabId); conns.delete(tabId); send('ssh:closed', tabId); }
      done({ ok: false, error: 'Соединение закрыто' });
    });
    try { client.connect(cfg); } catch (e) { done({ ok: false, error: e.message }); }
  });
});

// ---------- Telnet ----------
ipcMain.handle('telnet:connect', (_e, tabId, opts) => new Promise(resolve => {
  const s = store.sessions.find(x => x.id === opts.sessionId);
  if (!s) return resolve({ ok: false, error: 'Сессия не найдена' });
  const IAC = 255, DONT = 254, DO = 253, WONT = 252, WILL = 251, SB = 250, SE = 240;
  const sock = net.connect({ host: s.host, port: s.port || 23 });
  let cols = opts.cols || 120, rows = opts.rows || 32, naws = false, settled = false;
  const sendNaws = () => { if (naws) sock.write(Buffer.from([IAC, SB, 31, cols >> 8, cols & 255, rows >> 8, rows & 255, IAC, SE])); };
  const conn = {
    client: { end: () => sock.destroy() },
    stream: { write: d => sock.write(Buffer.from(d, 'utf8')), setWindow: (r, c) => { rows = r; cols = c; sendNaws(); } },
    telnet: true
  };
  sock.setTimeout(20000, () => { if (!settled) { settled = true; sock.destroy(); resolve({ ok: false, error: 'Таймаут подключения' }); } });
  sock.on('connect', () => { settled = true; sock.setTimeout(0); conns.set(tabId, conn); resolve({ ok: true }); });
  sock.on('data', buf => {
    const out = [];
    for (let i = 0; i < buf.length; i++) {
      if (buf[i] !== IAC) { out.push(buf[i]); continue; }
      const cmd = buf[++i];
      if (cmd === IAC) { out.push(IAC); continue; }
      if (cmd === SB) { const opt = buf[++i]; while (i < buf.length && !(buf[i] === IAC && buf[i + 1] === SE)) i++; i++;
        if (opt === 24) sock.write(Buffer.concat([Buffer.from([IAC, SB, 24, 0]), Buffer.from('XTERM'), Buffer.from([IAC, SE])])); continue; }
      const opt = buf[++i];
      if (cmd === DO) { if (opt === 31) { naws = true; sock.write(Buffer.from([IAC, WILL, 31])); sendNaws(); } else if (opt === 24) sock.write(Buffer.from([IAC, WILL, 24])); else sock.write(Buffer.from([IAC, WONT, opt])); }
      else if (cmd === WILL) sock.write(Buffer.from([IAC, (opt === 1 || opt === 3) ? DO : DONT, opt]));
    }
    if (out.length) send('ssh:data', tabId, Buffer.from(out).toString('utf8'));
  });
  sock.on('error', e => { if (!settled) { settled = true; resolve({ ok: false, error: e.message }); } else send('ssh:data', tabId, `\r\n\x1b[31m${e.message}\x1b[0m\r\n`); });
  sock.on('close', () => { if (conns.get(tabId) === conn) { conns.delete(tabId); send('ssh:closed', tabId); } });
}));

// ---------- RDP: встроенный клиент Windows ----------
ipcMain.handle('rdp:open', (_e, id) => {
  const s = store.sessions.find(x => x.id === id);
  if (!s) return { ok: false, error: 'Сессия не найдена' };
  if (process.platform !== 'win32') return { ok: false, error: 'RDP работает только в Windows' };
  try { spawn('mstsc.exe', [`/v:${s.host}:${s.port || 3389}`], { detached: true, stdio: 'ignore' }).unref(); return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
});

// ---------- SSH-туннели (проброс портов) ----------
const tunnels = new Map(); // id -> { server, client, status, error }
function tunnelPublic() {
  return (store.tunnels || []).map(t => ({ ...t, status: tunnels.get(t.id)?.status || 'off', error: tunnels.get(t.id)?.error || '' }));
}
const tunnelUpdate = () => send('tunnel:update', tunnelPublic());
ipcMain.handle('tunnel:list', () => tunnelPublic());
ipcMain.handle('tunnel:save', (_e, t) => {
  store.tunnels = store.tunnels || [];
  const rec = { id: t.id || uid(), name: t.name || `${t.localPort} → ${t.remoteHost}:${t.remotePort}`, sessionId: t.sessionId,
    localPort: parseInt(t.localPort, 10), remoteHost: (t.remoteHost || '127.0.0.1').trim(), remotePort: parseInt(t.remotePort, 10), autoStart: !!t.autoStart };
  if (!rec.localPort || !rec.remotePort || !rec.sessionId) throw new Error('Заполните сервер и порты');
  const i = store.tunnels.findIndex(x => x.id === rec.id);
  if (i >= 0) store.tunnels[i] = rec; else store.tunnels.push(rec);
  saveStore(store);
  return tunnelPublic();
});
ipcMain.handle('tunnel:delete', (_e, id) => { stopTunnel(id); store.tunnels = (store.tunnels || []).filter(x => x.id !== id); saveStore(store); return tunnelPublic(); });
function stopTunnel(id) {
  const t = tunnels.get(id); if (!t) return;
  try { t.server && t.server.close(); } catch { }
  try { t.client && t.client.end(); } catch { }
  try { t.jump && t.jump.end(); } catch { }
  tunnels.delete(id);
}
ipcMain.handle('tunnel:stop', (_e, id) => { stopTunnel(id); tunnelUpdate(); return tunnelPublic(); });
async function tunnelStartImpl(id) {
  const t = (store.tunnels || []).find(x => x.id === id);
  if (!t) return { ok: false, error: 'Туннель не найден' };
  const s = store.sessions.find(x => x.id === t.sessionId);
  if (!s) return { ok: false, error: 'Сервер туннеля удалён' };
  stopTunnel(id);
  const st = { status: 'wait' }; tunnels.set(id, st); tunnelUpdate();
  try {
    const pw = dec(s.password);
    const cfg = sshConfig(s, pw, null);
    if (!cfg) throw new Error(`Сохраните пароль для «${s.name}», чтобы запускать туннель`);
    st.jump = await viaJump(s, cfg, null);
    st.client = await connectClient(cfg, pw);
    st.client.on('close', () => { if (tunnels.get(id) === st) { st.status = 'off'; st.error = 'Соединение с сервером закрыто'; try { st.server.close(); } catch { } tunnelUpdate(); } });
    st.server = net.createServer(sock => {
      st.client.forwardOut(sock.remoteAddress || '127.0.0.1', sock.remotePort || 0, t.remoteHost, t.remotePort, (err, stream) => {
        if (err) return sock.destroy();
        sock.pipe(stream).pipe(sock);
        sock.on('error', () => stream.end()); stream.on('error', () => sock.destroy());
      });
    });
    await new Promise((res, rej) => { st.server.once('error', rej); st.server.listen(t.localPort, '127.0.0.1', res); });
    st.status = 'on'; st.error = ''; tunnelUpdate();
    return { ok: true };
  } catch (e) {
    const msg = e.code === 'EADDRINUSE' ? `Порт ${t.localPort} на этом ПК уже занят` : (/authentication/i.test(e.message) ? 'Неверный пароль сервера' : e.message);
    stopTunnel(id); tunnels.set(id, { status: 'off', error: msg }); tunnelUpdate();
    return { ok: false, error: msg };
  }
}
ipcMain.handle('tunnel:start', (_e, id) => tunnelStartImpl(id));
ipcMain.handle('app:info', () => ({ version: app.getVersion(), electron: process.versions.electron, platform: process.platform }));

ipcMain.on('ssh:write', (_e, tabId, data) => { if (isLocked()) return; 
  _write(tabId, data); });
function _write(tabId, data) { const c = conns.get(tabId); if (c) c.stream.write(data); }
ipcMain.on('ssh:resize', (_e, tabId, cols, rows) => { const c = conns.get(tabId); if (c) try { c.stream.setWindow(rows, cols, 0, 0); } catch { } });
ipcMain.on('ssh:close', (_e, tabId) => { const c = conns.get(tabId); if (c) { stopMonitor(tabId); try { c.client.end(); } catch { } try { c.jump && c.jump.end(); } catch { } conns.delete(tabId); } });

// ---------- мониторинг ----------
const MON_CMD = `cat /proc/loadavg; nproc; free -b | awk '/^Mem:/{print $2" "$7}'; df -B1 / | awk 'NR==2{print $2" "$3}'; cat /proc/uptime; who | wc -l; awk '/^cpu /{print $2+$3+$4+$6+$7+$8" "$5}' /proc/stat; awk 'NR>2 && $1!="lo:"{r+=$2;t+=$10} END{print r" "t}' /proc/net/dev; hostname -f 2>/dev/null || hostname`;
function startMonitor(tabId) {
  const c = conns.get(tabId); if (!c || c.telnet || c.monitorTimer) return;
  let prevCpu = null, prevNet = null;
  const tick = () => {
    const cc = conns.get(tabId); if (!cc) return;
    cc.client.exec(MON_CMD, (err, st) => {
      if (err) return;
      let out = '';
      st.on('data', d => out += d);
      st.on('close', () => {
        const L = out.trim().split('\n');
        if (L.length < 9) return;
        const load = L[0].split(' ')[0];
        const cores = parseInt(L[1], 10) || 1;
        const [memT, memA] = L[2].split(' ').map(Number);
        const [diskT, diskU] = L[3].split(' ').map(Number);
        const up = parseFloat(L[4]);
        const users = parseInt(L[5], 10);
        const [busy, idle] = L[6].split(' ').map(Number);
        let cpu = null;
        if (prevCpu) { const db = busy - prevCpu[0], di = idle - prevCpu[1]; if (db + di > 0) cpu = Math.round(100 * db / (db + di)); }
        prevCpu = [busy, idle];
        const [rx, tx] = L[7].split(' ').map(Number);
        const now = Date.now();
        let down = null, upl = null;
        if (prevNet) { const dt = (now - prevNet[2]) / 1000; down = (rx - prevNet[0]) * 8 / dt / 1e6; upl = (tx - prevNet[1]) * 8 / dt / 1e6; }
        prevNet = [rx, tx, now];
        send('mon:data', tabId, { load, cores, memT, memU: memT - memA, diskT, diskU, up, users, cpu, down, upl, hostname: L[8].trim() });
      });
      st.stderr.on('data', () => { });
    });
  };
  tick();
  c.monitorTimer = setInterval(tick, 3000);
}
function stopMonitor(tabId) { const c = conns.get(tabId); if (c && c.monitorTimer) { clearInterval(c.monitorTimer); c.monitorTimer = null; } }
app.on('before-quit', () => { for (const id of [...tunnels.keys()]) stopTunnel(id); });
ipcMain.on('mon:toggle', (_e, on) => {
  store.settings.monitoring = !!on; saveStore(store);
  for (const id of conns.keys()) on ? startMonitor(id) : stopMonitor(id);
});

// ---------- SFTP ----------
function getSftp(tabId) {
  const c = conns.get(tabId);
  if (!c) return Promise.reject(new Error('Нет подключения'));
  if (c.telnet) return Promise.reject(new Error('Файлы недоступны в Telnet'));
  if (c.sftp) return Promise.resolve(c.sftp);
  return new Promise((res, rej) => c.client.sftp((err, sftp) => {
    if (err) return rej(err);
    c.sftp = sftp; sftp.on('close', () => { c.sftp = null; }); res(sftp);
  }));
}
const p = fn => new Promise((res, rej) => fn((err, v) => err ? rej(err) : res(v)));

ipcMain.handle('sftp:list', async (_e, tabId, dir) => {
  try {
    const sftp = await getSftp(tabId);
    const real = await p(cb => sftp.realpath(dir || '.', cb));
    const list = await p(cb => sftp.readdir(real, cb));
    const items = list.map(f => ({
      name: f.filename,
      dir: (f.attrs.mode & 0o170000) === 0o040000,
      link: (f.attrs.mode & 0o170000) === 0o120000,
      size: f.attrs.size, mtime: f.attrs.mtime,
      perm: (f.attrs.mode & 0o777).toString(8)
    })).sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name));
    return { ok: true, path: real, items };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('sftp:download', async (_e, tabId, remote) => {
  try {
    const sftp = await getSftp(tabId);
    const r = await dialog.showSaveDialog(win, { title: 'Скачать файл', defaultPath: path.posix.basename(remote) });
    if (r.canceled) return { ok: false, canceled: true };
    await p(cb => sftp.fastGet(remote, r.filePath, {
      step: (t, _c, total) => send('sftp:progress', { name: path.posix.basename(remote), done: t, total })
    }, cb));
    return { ok: true, local: r.filePath };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('sftp:upload', async (_e, tabId, dir, localPaths) => {
  try {
    const sftp = await getSftp(tabId);
    let files = localPaths;
    if (!files || !files.length) {
      const r = await dialog.showOpenDialog(win, { title: 'Загрузить на сервер', properties: ['openFile', 'multiSelections'] });
      if (r.canceled) return { ok: false, canceled: true };
      files = r.filePaths;
    }
    for (const f of files) {
      if (fs.statSync(f).isDirectory()) continue;
      const dest = path.posix.join(dir, path.basename(f));
      await p(cb => sftp.fastPut(f, dest, {
        step: (t, _c, total) => send('sftp:progress', { name: path.basename(f), done: t, total })
      }, cb));
    }
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('sftp:mkdir', async (_e, tabId, full) => {
  try { const s = await getSftp(tabId); await p(cb => s.mkdir(full, cb)); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('sftp:rename', async (_e, tabId, from, to) => {
  try { const s = await getSftp(tabId); await p(cb => s.rename(from, to, cb)); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('sftp:delete', async (_e, tabId, full, isDir) => {
  try {
    const s = await getSftp(tabId);
    if (!isDir) { await p(cb => s.unlink(full, cb)); return { ok: true }; }
    const rm = async d => {
      const list = await p(cb => s.readdir(d, cb));
      for (const f of list) {
        const fpth = path.posix.join(d, f.filename);
        if ((f.attrs.mode & 0o170000) === 0o040000) await rm(fpth); else await p(cb => s.unlink(fpth, cb));
      }
      await p(cb => s.rmdir(d, cb));
    };
    await rm(full);
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('sftp:readText', async (_e, tabId, full) => {
  try {
    const s = await getSftp(tabId);
    const st = await p(cb => s.stat(full, cb));
    if (st.size > 2 * 1024 * 1024) return { ok: false, error: 'Файл больше 2 МБ — скачайте его' };
    const buf = await new Promise((res, rej) => { const ch = []; const rs = s.createReadStream(full); rs.on('data', d => ch.push(d)); rs.on('end', () => res(Buffer.concat(ch))); rs.on('error', rej); });
    return { ok: true, text: buf.toString('utf8') };
  } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('sftp:writeText', async (_e, tabId, full, text) => {
  try {
    const s = await getSftp(tabId);
    await new Promise((res, rej) => { const ws = s.createWriteStream(full); ws.on('close', res); ws.on('error', rej); ws.end(Buffer.from(text, 'utf8')); });
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('knownhost:forget', (_e, host, port) => { delete store.knownHosts[`${host}:${port || 22}`]; saveStore(store); return true; });

// ---------- мастер-пароль ----------
function reencryptAll(oldKey, newKey, newMaster) {
  const plain = store.sessions.map(x => ({ p: dec(x.password, oldKey), q: dec(x.passphrase, oldKey) }));
  store.master = newMaster;
  store.sessions.forEach((x, i) => { x.password = enc(plain[i].p, newKey); x.passphrase = enc(plain[i].q, newKey); });
}
function makeMaster(pw) {
  const salt = crypto.randomBytes(16).toString('base64');
  const key = kdf(pw, salt);
  return { master: { salt, check: aesEnc(key, 'apex-ok') }, key };
}
function checkMaster(pw) {
  try { const key = kdf(pw, store.master.salt); return aesDec(key, store.master.check) === 'apex-ok' ? key : null; } catch { return null; }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

ipcMain.handle('master:unlock', async (_e, pw) => {
  if (!hasMaster()) return { ok: true };
  if (failCount > 2) await sleep(Math.min(30000, 1000 * 2 ** (failCount - 2))); // защита от перебора
  const key = checkMaster(pw || '');
  if (!key) { failCount++; return { ok: false, error: 'Неверный мастер-пароль', fails: failCount }; }
  failCount = 0; masterKey = key;
  autoStartTunnels();
  return { ok: true };
});
ipcMain.handle('master:set', async (_e, oldPw, newPw) => {
  if (!newPw || newPw.length < 6) return { ok: false, error: 'Минимум 6 символов' };
  let oldKey = null;
  if (hasMaster()) { oldKey = checkMaster(oldPw || ''); if (!oldKey) { await sleep(1000); return { ok: false, error: 'Текущий мастер-пароль неверный' }; } }
  const { master, key } = makeMaster(newPw);
  reencryptAll(oldKey, key, master);
  masterKey = key; saveStore(store);
  return { ok: true };
});
ipcMain.handle('master:remove', async (_e, pw) => {
  if (!hasMaster()) return { ok: true };
  const key = checkMaster(pw || '');
  if (!key) { await sleep(1000); return { ok: false, error: 'Мастер-пароль неверный' }; }
  reencryptAll(key, null, null);
  delete store.master; masterKey = null; saveStore(store);
  return { ok: true };
});
ipcMain.handle('master:lock', () => {
  if (!hasMaster()) return { ok: false, error: 'Сначала задайте мастер-пароль в настройках' };
  masterKey = null;
  return { ok: true };
});

function autoStartTunnels() {
  for (const t of store.tunnels || []) if (t.autoStart && !tunnels.has(t.id)) startTunnelSilently(t.id);
}
async function startTunnelSilently(id) { try { await tunnelStartImpl(id); } catch { } }

// ---------- Инструменты ----------
ipcMain.handle('tool:keygen', async (_e, type, comment, passphrase) => {
  const { utils } = require('ssh2');
  const opts = { comment: comment || 'apex-term' };
  if (passphrase) { opts.passphrase = passphrase; opts.cipher = 'aes256-ctr'; }
  const k = type === 'rsa' ? utils.generateKeyPairSync('rsa', { bits: 4096, ...opts }) : utils.generateKeyPairSync('ed25519', opts);
  return { private: k.private, public: k.public };
});
ipcMain.handle('tool:saveKey', async (_e, priv, pub) => {
  const r = await dialog.showSaveDialog(win, { title: 'Сохранить приватный ключ', defaultPath: path.join(app.getPath('home'), '.ssh', 'id_ed25519') });
  if (r.canceled) return { ok: false };
  fs.mkdirSync(path.dirname(r.filePath), { recursive: true });
  fs.writeFileSync(r.filePath, priv, { mode: 0o600 });
  fs.writeFileSync(r.filePath + '.pub', pub + '\n');
  return { ok: true, path: r.filePath };
});
ipcMain.handle('tool:port', (_e, host, port) => new Promise(res => {
  const t0 = Date.now();
  const sock = net.connect({ host, port: parseInt(port, 10) });
  const fin = r => { sock.destroy(); res(r); };
  sock.setTimeout(5000, () => fin({ ok: false, error: 'нет ответа за 5 сек (закрыт файрволом?)' }));
  sock.on('connect', () => fin({ ok: true, ms: Date.now() - t0 }));
  sock.on('error', e => fin({ ok: false, error: e.code === 'ECONNREFUSED' ? 'порт закрыт (соединение отклонено)' : e.message }));
}));

// ---------- Обновления (GitHub Releases) ----------
const { net: enet } = require('electron');
ipcMain.handle('update:check', async () => {
  try {
    const r = await enet.fetch('https://api.github.com/repos/Dubstep2004/apex-term/releases/latest', { headers: { 'User-Agent': 'APEX-Term' } });
    if (r.status === 404) return { ok: true, latest: null };
    if (!r.ok) return { ok: false, error: 'GitHub ответил ' + r.status };
    const j = await r.json();
    const exe = (j.assets || []).find(a => /setup.*\.exe$/i.test(a.name)) || (j.assets || []).find(a => /\.exe$/i.test(a.name));
    return { ok: true, latest: (j.tag_name || '').replace(/^v/, ''), url: exe ? exe.browser_download_url : j.html_url, page: j.html_url, notes: j.body || '' };
  } catch (e) { return { ok: false, error: 'Нет связи с GitHub' }; }
});
ipcMain.handle('open:url', (_e, u) => { if (/^https:\/\//.test(u)) shell.openExternal(u); });

// ---------- Скачать и запустить установщик обновления ----------
let updDownloading = false;
ipcMain.handle('update:install', async (_e, url, version) => {
  if (updDownloading) return { ok: false, error: 'Уже скачивается' };
  if (!/^https:\/\/github\.com\/Dubstep2004\/apex-term\/releases\/download\//.test(url)) return { ok: false, error: 'Неверная ссылка обновления' };
  updDownloading = true;
  try {
    const r = await enet.fetch(url, { headers: { 'User-Agent': 'APEX-Term' } });
    if (!r.ok) throw new Error('GitHub ответил ' + r.status);
    const total = +r.headers.get('content-length') || 0;
    const file = path.join(app.getPath('temp'), `APEX-Term-Setup-${version}.exe`);
    const out = fs.createWriteStream(file);
    const reader = r.body.getReader();
    let done = 0, last = 0;
    for (;;) {
      const { value, done: end } = await reader.read();
      if (end) break;
      out.write(Buffer.from(value)); done += value.length;
      if (Date.now() - last > 200) { last = Date.now(); send('update:progress', { done, total }); }
    }
    await new Promise(res => out.end(res));
    send('update:progress', { done: total || done, total: total || done });
    spawn(file, [], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.quit(), 800);
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
  finally { updDownloading = false; }
});
