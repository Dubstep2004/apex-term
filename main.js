// APEX Term — главный процесс
const { app, BrowserWindow, ipcMain, dialog, safeStorage, Menu, shell, Tray, nativeImage, globalShortcut } = require('electron');
const os = require('os');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const net = require('net');
const { spawn } = require('child_process');
const { Client } = require('ssh2');
const iconv = require('iconv-lite');
const M14 = require('./main14');

let win;
const STORE_FILE = () => path.join(app.getPath('userData'), 'sessions.json');
const conns = new Map(); // tabId -> { client, stream, sftp, monitorTimer, info }

// ---------- хранилище ----------
function defaultStore() {
  return {
    folders: [],
    sessions: [],
    knownHosts: {},
    settings: { fontSize: 14, monitoring: true, copyOnSelect: true, rightClickPaste: true }
  };
}
function loadStore() {
  try {
    const s = JSON.parse(fs.readFileSync(STORE_FILE(), 'utf8'));
    const d = defaultStore();
    const st = { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } };
    // 1.2.0: раньше у всех создавались папки «Ноды» и «Панели» — убираем пустые
    if (!st.settings.foldersMigrated) {
      st.settings.foldersMigrated = true;
      st.folders = (st.folders || []).filter(f => !(['Ноды', 'Панели'].includes(f) && !st.sessions.some(x => (x.folder || '').split('/')[0] === f) && !st.folders.some(g => g.startsWith(f + '/'))));
    }
    if (st.master) for (const x of st.sessions || []) if (x.sec) { for (const k of SECRET_FIELDS) x[k] = ''; x.hidden = true; }
    return st;
  } catch { return defaultStore(); }
}
// ---------- сейф: IP, логины, пути ключей и известные ключи серверов шифруются мастер-паролем ----------
const SECRET_FIELDS = ['host', 'user', 'url', 'keyPath'];
const lockMode = () => ((store && store.settings.security) || {}).lockMode === 'vault' ? 'vault' : 'app';
function serializeStore(s) {
  if (!s.master) {
    // без мастер-пароля всё хранится как раньше
    return { ...s, sessions: (s.sessions || []).map(({ sec, hidden, ...x }) => x), knownHostsSec: undefined };
  }
  if (!masterKey) return s; // сейф закрыт — в памяти и так только зашифрованные данные
  const sessions = (s.sessions || []).map(x => {
    const { hidden, ...y } = x; const secret = {};
    for (const k of SECRET_FIELDS) secret[k] = y[k] || '';
    y.sec = enc(JSON.stringify(secret));
    for (const k of SECRET_FIELDS) y[k] = '';
    return y;
  });
  return { ...s, sessions, knownHosts: {}, knownHostsSec: enc(JSON.stringify(s.knownHosts || {})) };
}
// расшифровать в памяти после ввода пароля сейфа
function hydrateVault() {
  if (!masterKey || !store) return;
  let plainOnDisk = false;
  for (const x of store.sessions || []) {
    if (x.sec) { try { Object.assign(x, JSON.parse(dec(x.sec) || '{}')); } catch { } }
    else plainOnDisk = true;
    delete x.hidden;
  }
  if (store.knownHostsSec) { try { store.knownHosts = { ...JSON.parse(dec(store.knownHostsSec) || '{}'), ...(store.knownHosts || {}) }; } catch { } }
  else if (Object.keys(store.knownHosts || {}).length) plainOnDisk = true;
  if (plainOnDisk) saveStore(store); // старые открытые данные сразу шифруем
}
// закрыть сейф: в памяти остаются только названия
function lockVault() {
  if (!hasMaster()) return;
  if (masterKey) { try { saveStore(store); } catch { } }
  for (const x of store.sessions || []) {
    if (!x.sec) continue;
    for (const k of SECRET_FIELDS) x[k] = '';
    x.hidden = true;
  }
  if (store.knownHostsSec) store.knownHosts = {};
  masterKey = null; vaultOkUntil = 0;
  send('app:locked', lockMode());
}
function saveStore(s) {
  fs.mkdirSync(path.dirname(STORE_FILE()), { recursive: true });
  const tmp = STORE_FILE() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(serializeStore(s), null, 2));
  fs.renameSync(tmp, STORE_FILE());
  backupStore();
  for (const f of saveHooks) try { f(); } catch { }
}
const saveHooks = [];
// автоматическая резервная копия настроек (раз в день, хранится 10 последних)
function backupStore() {
  try {
    if (store && store.settings && store.settings.autoBackup === false) return;
    const dir = path.join(app.getPath('userData'), 'backups');
    const name = `sessions-${new Date().toISOString().slice(0, 10)}.json`;
    const file = path.join(dir, name);
    if (fs.existsSync(file)) return;
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(STORE_FILE(), file);
    const all = fs.readdirSync(dir).filter(n => /^sessions-.*\.json$/.test(n)).sort();
    for (const n of all.slice(0, Math.max(0, all.length - 10))) fs.unlinkSync(path.join(dir, n));
  } catch { }
}
let store;

// ---------- шифрование ----------
// Пароли серверов: AES-256-GCM ключом из мастер-пароля (scrypt), поверх — шифрование Windows (DPAPI).
// Пароль сейфа нужен только для входа в «Сейф паролей». Для подключения к серверам ключ сейфа хранится
// под защитой Windows (DPAPI) для этой учётной записи — IP, логины и пароли на диске остаются зашифрованы.
let vaultOkUntil = 0;           // до этого времени «Сейф паролей» открыт без повторного пароля
const vaultAskOnConnect = () => !!(store && store.settings.askVault);
function rememberKey() {
  if (!masterKey || !hasMaster() || vaultAskOnConnect()) return;
  try { if (!safeStorage.isEncryptionAvailable()) return; store.settings.autoVault = safeStorage.encryptString(masterKey.toString('base64')).toString('base64'); saveStore(store); } catch { }
}
const VAULT_GATED = new Set(['notes:get', 'notes:set', 'vault:gate', 'vault:reveal', 'vault:copy', 'vault:sessionSecret', 'vault:save', 'vault:delete']);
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
const vaultLocked = () => hasMaster() && !masterKey;
const isLocked = () => vaultLocked() && lockMode() === 'app';

// В интерфейс уходят сессии без паролей
// служебные секреты (ключ Windows Hello, пароль синхронизации) окно не видит и не может перезаписать
const PRIVATE_SETTINGS = ['hello', 'syncPw', 'autoVault'];
function publicStore() {
  if (isLocked()) return { locked: true, hasMaster: true, recovery: !!store.master.recovery };
  return {
    hasMaster: hasMaster(), vaultLocked: vaultLocked(), lockMode: lockMode(), recovery: !!(hasMaster() && store.master.recovery),
    folders: store.folders,
    settings: Object.fromEntries(Object.entries(store.settings).filter(([k]) => !PRIVATE_SETTINGS.includes(k))),
    sessions: store.sessions.map(s => {
      const { password, passphrase, sec, snote, proxyPass, ...rest } = s;
      return { ...rest, hasPassword: !!password, hasNote: !!snote, hasProxyPass: !!proxyPass };
    })
  };
}
const uid = () => crypto.randomBytes(6).toString('hex');

// ---------- окно ----------
// окно не должно уходить под панель задач Windows: размер и место — внутри рабочей области экрана,
// а прошлый размер, место и «развёрнуто на весь экран» запоминаются (как в MobaXterm)
function windowPlace() {
  const { screen } = require('electron');
  const saved = store && store.winState;
  const fits = b => b && screen.getAllDisplays().some(d => { const w = d.workArea; return b.x >= w.x - 8 && b.y >= w.y - 8 && b.x + b.width <= w.x + w.width + 8 && b.y + b.height <= w.y + w.height + 8; });
  if (saved && fits(saved)) return { bounds: { x: saved.x, y: saved.y, width: saved.width, height: saved.height }, max: !!saved.max };
  const wa = screen.getPrimaryDisplay().workArea;
  const width = Math.min(1360, wa.width), height = Math.min(840, wa.height);
  // экран маленький (ноутбук, масштаб 125–150%) — сразу на весь экран, но над панелью задач
  return { bounds: { x: wa.x + Math.round((wa.width - width) / 2), y: wa.y + Math.round((wa.height - height) / 2), width, height }, max: saved ? !!saved.max : (wa.height < 900 || wa.width < 1400) };
}
function rememberWindow() {
  try {
    if (!win || win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return;
    const max = win.isMaximized(), b = max ? win.getNormalBounds() : win.getBounds();
    store.winState = { x: b.x, y: b.y, width: b.width, height: b.height, max }; saveStore(store);
  } catch { }
}
function createWindow() {
  const place = windowPlace();
  win = new BrowserWindow({
    ...place.bounds, minWidth: 900, minHeight: 560, show: false,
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
  win.once('ready-to-show', () => { if (place.max) win.maximize(); win.show(); });
  setTimeout(() => { if (win && !win.isDestroyed() && !win.isVisible()) { if (place.max) win.maximize(); win.show(); } }, 3000);
  let remT = null; const rem = () => { clearTimeout(remT); remT = setTimeout(rememberWindow, 800); };
  win.on('resize', rem); win.on('move', rem); win.on('maximize', rem); win.on('unmaximize', rem);
  win.on('minimize', () => send('win:minimize'));
  win.on('close', e => {
    if (!app.isQuitting && store && (store.settings.misc || {}).closeToTray) { e.preventDefault(); win.hide(); makeTray(); }
  });
  win.webContents.on('did-finish-load', applyWindowPrefs);
}

app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', (_ev, prefs) => { delete prefs.preload; prefs.nodeIntegration = false; prefs.contextIsolation = true; });
  if (wc.getType() === 'webview') wc.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
});
// самоподписанные сертификаты панелей: разрешаем только в браузер-вкладках
app.on('certificate-error', (e, wc, _url, _err, _cert, cb) => {
  if (wc.getType() === 'webview') { e.preventDefault(); cb(true); } else cb(false);
});

// одна копия программы (можно разрешить несколько в настройках)
const allowMulti = (() => { try { return !!((JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'sessions.json'), 'utf8')).settings || {}).misc || {}).multiInstance; } catch { return false; } })();
if (!allowMulti && !app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance', () => { if (win) { win.show(); if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('before-quit', () => { app.isQuitting = true; });

app.whenReady().then(() => {
  store = loadStore();
  if (M14.selfTestCli(m14ctx)) return;
  autoVaultOpen(true);
  createWindow();
  registerHotkey();
  if ((store.settings.misc || {}).tray) makeTray();
  if (!vaultLocked()) win.webContents.once('did-finish-load', autoStartTunnels);
});
app.on('window-all-closed', () => {
  for (const c of conns.values()) try { c.client.end(); } catch { }
  app.quit();
});
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch { } });

function applyWindowPrefs() {
  if (!win || win.isDestroyed()) return;
  const d = store.settings.display || {};
  try { win.webContents.setZoomFactor(d.zoom || 1); } catch { }
  try { win.setOpacity(1 - (d.transparency || 0) / 100); } catch { }
}
ipcMain.on('win:prefs', applyWindowPrefs);

// ---------- трей ----------
let tray = null, trayUpd = null, trayRebuild = null; // trayUpd — новая версия для пункта «Обновить» в трее
function showWin() { if (!win) return; win.show(); if (win.isMinimized()) win.restore(); win.focus(); }
function makeTray() {
  if (tray) return;
  try {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: 16, height: 16 }));
    tray.setToolTip('APEX Term');
    const rebuild = trayRebuild = () => tray && tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Открыть APEX Term', click: showWin },
      ...(trayUpd ? [{ label: `⬇ Обновить до ${trayUpd}`, click: () => { showWin(); send('update:focus', true); } }] : []),
      { type: 'separator' },
      ...((store.tunnels || []).length ? [{ label: 'Туннели', submenu: (store.tunnels || []).map(t => ({ label: `${tunnels.get(t.id)?.status === 'on' ? '● ' : '○ '}${t.name}`, click: () => tunnels.get(t.id)?.status === 'on' ? (stopTunnel(t.id), tunnelUpdate()) : tunnelStartImpl(t.id) })) }, { type: 'separator' }] : []),
      { label: 'Игры', submenu: [['mines', 'Сапёр'], ['2048', '2048'], ['snake', 'Змейка'], ['sudoku', 'Судоку'], ['tetris', 'Тетрис'], ['ttt', 'Крестики-нолики'], ['memory', 'Найди пару']].map(([id, label]) => ({ label, click: () => { showWin(); send('game:open', id); } })) },
      { type: 'separator' },
      { label: 'Заблокировать', enabled: hasMaster(), click: () => lockVault() },
      { label: 'Выход', click: () => { app.isQuitting = true; app.quit(); } }
    ]));
    rebuild(); tray.on('click', showWin); tray.on('right-click', rebuild);
  } catch { tray = null; }
}
ipcMain.on('tray:set', (_e, on) => { if (on) makeTray(); else if (tray && !(store.settings.misc || {}).closeToTray) { tray.destroy(); tray = null; } });

// ---------- глобальная горячая клавиша Ctrl+Alt+M: показать / спрятать окно ----------
function registerHotkey() {
  try { globalShortcut.unregisterAll(); } catch { }
  const m = store.settings.misc || {};
  if (m.hotkey === false) return;
  try { globalShortcut.register('Control+Alt+M', () => { if (!win) return; if (win.isVisible() && win.isFocused()) win.hide(); else { showWin(); send('popup:show'); } }); } catch { }
}
ipcMain.on('hotkey:update', registerHotkey);

// все операции, кроме разблокировки, запрещены пока приложение заблокировано
const OPEN = new Set(['store:get', 'master:unlock', 'hello:unlock', 'hello:status', 'app:info', 'vault:state', 'recovery:use', 'vault:reset']);
const _handle = ipcMain.handle.bind(ipcMain);
// эти действия требуют открытого сейфа (IP, логины, пароли)
const NEED_VAULT = new Set(['notes:get', 'notes:set', 'ssh:connect', 'telnet:connect', 'rdp:open', 'rdp:tab', 'net:pingSeries', 'net:trace', 'net:checkhost', 'totp:set', 'totp:codes', 'sync:now', 'sync:pull', 'sync:setup', 'vnc:open', 'session:spawn', 'fs:open', 'tunnel:start', 'tunnel:save', 'session:save',
  'import:moba', 'import:json', 'import:putty', 'import:winscp', 'import:securecrt', 'import:sshconfig', 'import:csv', 'export:json', 'export:html', 'export:csv', 'session:exportOne',
  'transfer:export', 'transfer:import', 'vault:list', 'vault:save', 'vault:delete', 'vault:reveal', 'vault:copy', 'vault:sessionSecret', 'knownhost:forget', 'backup:restore']);
ipcMain.handle = (ch, fn) => _handle(ch, async (...a) => {
  if (OWNED.has(ch) && typeof a[1] === 'string' && a[0] && a[0].sender) tabOwner.set(a[1], a[0].sender);
  if (!OPEN.has(ch) && isLocked()) throw new Error('Приложение заблокировано');
  if (NEED_VAULT.has(ch) && vaultLocked() && !autoVaultOpen()) throw new Error('VAULT_LOCKED');
  if (VAULT_GATED.has(ch) && hasMaster() && Date.now() > vaultOkUntil) throw new Error('VAULT_CONFIRM');
  if (NEED_VAULT.has(ch) && m15ctx.touchVault) m15ctx.touchVault();
  return fn(...a);
});

// вкладки могут жить в отдельных окнах: события вкладки идут в её окно, остальное — во все окна
const tabOwner = new Map(); // tabId -> webContents
const extraWins = new Set();
const allWins = () => [win, ...extraWins].filter(w => w && !w.isDestroyed());
const send = (ch, ...a) => {
  const o = typeof a[0] === 'string' && tabOwner.get(a[0]);
  if (o && !o.isDestroyed()) return o.send(ch, ...a);
  if (ch === 'ask' || ch === 'popup:show' || ch === 'open:session' || ch === 'win:minimize' || ch === 'game:open') { if (win && !win.isDestroyed()) win.webContents.send(ch, ...a); return; }
  for (const w of allWins()) w.webContents.send(ch, ...a);
};
const OWNED = new Set(['ssh:connect', 'telnet:connect', 'local:spawn', 'session:spawn', 'fs:open']);
let quitInstaller = null;
const m14ctx = {
  ipcMain, send, conns, win: () => win, store: () => store, saveStore: s => saveStore(s), publicStore: () => publicStore(),
  addFolderPath: f => addFolderPath(f), sessionFromFileObj: x => sessionFromFileObj(x), enc: t => enc(t), dec: v => dec(v), uid: () => uid(),
  getSftp: id => getSftp(id), pty: () => pty(), localShells: () => localShells(), startLog: (a, b) => startLog(a, b), stopLog: a => stopLog(a), emitData: (a, b) => emitData(a, b),
  STORE_FILE, hasMaster: () => hasMaster(), lock: () => lockVault(),
  replaceStore: d => { store = { ...defaultStore(), ...d, settings: { ...defaultStore().settings, ...(d.settings || {}) } }; saveStore(store); if (hasMaster()) { for (const x of store.sessions || []) if (x.sec) { for (const k of SECRET_FIELDS) x[k] = ''; x.hidden = true; } masterKey = null; send('app:locked', lockMode()); } },
  setQuitInstaller: f => { quitInstaller = f; }
};
app.on('will-quit', () => { if (quitInstaller) try { spawn(quitInstaller, ['/S'], { detached: true, stdio: 'ignore' }).unref(); } catch { } });

const SESSION_TYPES = ['ssh', 'telnet', 'rdp', 'vnc', 'ftp', 'sftp', 'serial', 'file', 'shell', 'browser', 'mosh', 's3', 'wsl'];
// ---------- сессии ----------
ipcMain.handle('store:get', () => publicStore());

ipcMain.handle('session:save', (_e, s) => {
  const existing = store.sessions.find(x => x.id === s.id);
  if (existing && s.hidden) for (const k of SECRET_FIELDS) s[k] = existing[k]; // данные из закрытого сейфа не затираем
  const rec = {
    id: s.id || uid(),
    type: SESSION_TYPES.includes(s.type) ? s.type : 'ssh',
    url: (s.url || '').trim(),
    name: (s.name || s.host || s.url || '').trim(),
    host: (s.host || '').trim(),
    port: parseInt(s.port, 10) || ({ telnet: 23, rdp: 3389, vnc: 5900, ftp: 21 }[s.type] || 22),
    user: (s.user || 'root').trim(),
    auth: s.auth === 'key' ? 'key' : 'password',
    keyPath: s.keyPath || '',
    folder: s.folder || '',
    color: s.color || '',
    note: s.note || '',
    startCmd: s.startCmd || '',
    fav: s.fav !== undefined ? !!s.fav : !!(existing && existing.fav),
    keepalive: s.keepalive !== false,
    compress: !!s.compress,
    jumpId: s.jumpId || '',
    fontSize: parseInt(s.fontSize, 10) || 0,
    theme: s.theme || '',
    icon: typeof s.icon === 'string' ? s.icon.slice(0, 120) : '',
    tabColor: /^#[0-9a-f]{6}$/i.test(s.tabColor || '') ? s.tabColor : '',
    lockTitle: !!s.lockTitle, reconnectMsg: s.reconnectMsg !== false,
    shell: s.shell || '', startDir: s.startDir || '', distro: s.distro || '',
    baud: parseInt(s.baud, 10) || 0, dataBits: parseInt(s.dataBits, 10) || 0, parity: ['none', 'even', 'odd', 'mark', 'space'].includes(s.parity) ? s.parity : 'none', stopBits: [1, 1.5, 2].includes(+s.stopBits) ? +s.stopBits : 1, flow: ['none', 'rtscts', 'xonxoff'].includes(s.flow) ? s.flow : 'none',
    ftpSecure: ['none', 'explicit', 'implicit'].includes(s.ftpSecure) ? s.ftpSecure : 'none', region: s.region || '', bucket: s.bucket || '',
    password: existing ? existing.password : '',
    passphrase: existing ? existing.passphrase : '',
    // 1.5.26: прокси (SOCKS5 / HTTP), если сервер не открывается напрямую
    proxyType: ['socks5', 'http'].includes(s.proxyType) ? s.proxyType : '',
    proxyHost: String(s.proxyHost || '').trim().slice(0, 255), proxyPort: parseInt(s.proxyPort, 10) || 0, proxyUser: String(s.proxyUser || '').slice(0, 255),
    proxyPass: existing ? existing.proxyPass || '' : ''
  };
  if (s.proxyPass) rec.proxyPass = enc(String(s.proxyPass));
  if (!rec.proxyType) rec.proxyPass = '';
  if (s.password !== undefined && s.password !== null) rec.password = s.password === '' ? '' : enc(s.password);
  if (s.clearPassword) rec.password = '';
  if (s.passphrase) rec.passphrase = enc(s.passphrase);
  if (rec.folder && !store.folders.includes(rec.folder)) addFolderPath(rec.folder);
  if (existing) Object.assign(existing, rec); else store.sessions.push(rec);
  saveStore(store);
  return publicStore();
});

// 1.5.26: закладки папок на сервере и заметки к серверу (заметки шифруются паролем сейфа)
ipcMain.handle('bookmarks:set', (_e, id, list) => {
  const s = store.sessions.find(x => x.id === id); if (!s) return { ok: false };
  s.bookmarks = [...new Set((Array.isArray(list) ? list : []).map(p => String(p).slice(0, 500)).filter(p => p.startsWith('/') || /^[A-Za-z]:[\\/]/.test(p)))].slice(0, 40);
  saveStore(store); return { ok: true, bookmarks: s.bookmarks };
});
ipcMain.handle('notes:get', (_e, id) => { const s = store.sessions.find(x => x.id === id); if (!s) return { ok: false }; try { return { ok: true, note: s.snote ? JSON.parse(dec(s.snote) || '{}') : {} }; } catch { return { ok: true, note: {} }; } });
ipcMain.handle('notes:set', (_e, id, note) => {
  const s = store.sessions.find(x => x.id === id); if (!s) return { ok: false, error: 'Сессия не найдена' };
  const clean = {}; for (const k of ['panel', 'login', 'pass', 'paid', 'what', 'text']) clean[k] = String((note || {})[k] || '').slice(0, 8000);
  s.snote = Object.values(clean).some(Boolean) ? enc(JSON.stringify(clean)) : '';
  saveStore(store); return { ok: true, store: publicStore() };
});
// напоминание об оплате: только даты (без паролей) — чтобы показать предупреждение
ipcMain.handle('notes:due', () => {
  const out = [];
  for (const s of store.sessions) { if (!s.snote) continue; try { const n = JSON.parse(dec(s.snote) || '{}'); if (n.paid) out.push({ id: s.id, name: s.name, paid: n.paid }); } catch { } }
  return out;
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

ipcMain.handle('settings:save', (_e, st) => { st = { ...(st || {}) }; for (const k of PRIVATE_SETTINGS) delete st[k]; store.settings = { ...store.settings, ...st }; saveStore(store); return publicStore(); });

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
  const data = { folders: store.folders, sessions: store.sessions.map(({ password, passphrase, sec, hidden, ...s }) => s) };
  fs.writeFileSync(r.filePath, JSON.stringify(data, null, 2));
  return true;
});

// ---------- SSH ----------
function fp(key) { return 'SHA256:' + crypto.createHash('sha256').update(key).digest('base64').replace(/=+$/, ''); }

// Запрос подтверждения у пользователя (окно в интерфейсе)
const asks = new Map();
function askRenderer(type, payload, tabId) {
  return new Promise(res => { const id = uid(); asks.set(id, res); const o = tabId && tabOwner.get(tabId); if (o && !o.isDestroyed()) o.send('ask', id, type, payload); else send('ask', id, type, payload); setTimeout(() => { if (asks.has(id)) { asks.delete(id); res(false); } }, 120000); });
}
ipcMain.on('ask:reply', (_e, id, val) => { const r = asks.get(id); if (r) { asks.delete(id); r(val); } });

// Конфиг ssh2 по сессии (пароль/ключ/известный ключ хоста)
const hostKeyState = new Map(); // tabId -> known | new | replaced | added
// когда сохранён ключ — по отпечатку (без адреса сервера, чтобы не раскрывать IP)
const keySeen = fp => { store.hostKeyTimes = store.hostKeyTimes || {}; if (!store.hostKeyTimes[fp]) store.hostKeyTimes[fp] = Date.now(); };
// приветствие при подключении — как в MobaXterm
function welcomeBanner(s, opts, jump, tabId) {
  const W = 74, vis = t => t.replace(/\x1b\[[0-9;]*m/g, '').length;
  const pad = t => t + ' '.repeat(Math.max(0, W - 4 - vis(t)));
  const center = t => { const n = Math.max(0, W - 4 - vis(t)); return ' '.repeat(Math.floor(n / 2)) + t + ' '.repeat(Math.ceil(n / 2)); };
  const B = '\x1b[38;5;67m', R = '\x1b[0m', ok = '\x1b[1;32m✔\x1b[0m', no = '\x1b[1;31m✘\x1b[0m', dim = t => `\x1b[90m${t}\x1b[0m`;
  const who = opts.privacy ? `«${s.name || 'сервер'}»` : `${s.user || 'root'}@${s.host}${(s.port || 22) !== 22 ? ':' + s.port : ''}`;
  const hk = { known: `${ok} ${dim('проверен')}`, new: `${ok} ${dim('новый, сохранён')}`, replaced: `${ok} ${dim('изменился — принят новый')}`, added: `${ok} ${dim('добавлен дополнительный')}` }[hostKeyState.get(tabId)] || `${ok}`;
  const jumpS = jump ? (store.sessions.find(x => x.id === s.jumpId) || {}).name || 'шлюз' : '';
  const rows = [
    center(`\x1b[1;32m• APEX Term ${app.getVersion()} •\x1b[0m`),
    center('\x1b[1;33m(SSH-клиент, файлы, туннели и мониторинг)\x1b[0m'), '',
    `\x1b[1;37m➤\x1b[0m SSH-сессия: \x1b[1;35m${who}\x1b[0m`,
    `   • Подключение    : ${ok} ${dim(jump ? 'через шлюз «' + jumpS + '»' : 'напрямую')}`,
    `   • Сжатие SSH     : ${s.compress ? ok : no}`,
    `   • Файлы (SFTP)   : ${opts.sftpBrowser !== false ? ok + ' ' + dim('панель слева') : no}`,
    `   • Мониторинг     : ${opts.monitoring !== false ? ok + ' ' + dim('строка снизу') : no}`,
    `   • Keepalive      : ${s.keepalive === false ? no : ok}`,
    `   • Ключ сервера   : ${hk}`,
    `   • Вход           : ${ok} ${dim(s.auth === 'key' ? 'по SSH-ключу' : 'по паролю')}`, '',
    `\x1b[1;37m➤\x1b[0m Справка: \x1b[36mF1\x1b[0m · ссылки: \x1b[36mCtrl+клик\x1b[0m · объяснить команду: \x1b[36mCtrl+Shift+E\x1b[0m`
  ];
  // узкое окно (телефонный размер, split) — без рамки, чтобы строки не ломались
  if ((opts.cols || 120) < W + 1) return '\r\n' + rows.filter(r => r !== '').map(r => r.replace(/^ +/, '').replace(/^(\x1b\[[0-9;]*m)? +/, '$1')).join('\r\n') + '\r\n\r\n';
  const top = `${B}┌${'─'.repeat(W - 2)}┐${R}`, bot = `${B}└${'─'.repeat(W - 2)}┘${R}`;
  return '\r\n' + [top, ...rows.map(r => `${B}│${R} ${pad(r)} ${B}│${R}`), bot].join('\r\n') + '\r\n\r\n';
}
function sshConfig(s, password, tabId) {
  const host = s.host, port = s.port || 22;
  const ssh = store.settings.ssh || {};
  const cfg = {
    host, port, username: s.user || 'root',
    // 1.5.54: ждём ответа сервера дольше (по умолчанию 60 с) — у части серверов (UseDNS, медленные VPS) приветствие SSH приходит через 20–40 с
    readyTimeout: Math.min(180, Math.max(10, parseInt(ssh.connTimeout, 10) || 60)) * 1000, tryKeyboard: true,
    // старые серверы (CentOS 6/7, MikroTik, старые VPS): устаревшие алгоритмы — в самом конце списка, используются только если сервер не умеет ничего новее
    algorithms: ssh.legacyAlgos === false ? undefined : {
      kex: { append: ['diffie-hellman-group14-sha1', 'diffie-hellman-group-exchange-sha1', 'diffie-hellman-group1-sha1'] },
      cipher: { append: ['aes128-cbc', 'aes192-cbc', 'aes256-cbc', '3des-cbc'] },
      serverHostKey: { append: ['ssh-rsa', 'ssh-dss'] },
      hmac: { append: ['hmac-sha1', 'hmac-sha1-96'] }
    },
    keepaliveInterval: s.keepalive === false ? 0 : 15000, keepaliveCountMax: 4,
    compress: !!s.compress,
    hostVerifier: (key, verify) => {
      const f = fp(key);
      const id = `${host}:${port}`;
      const known = store.knownHosts[id];
      if (!known) {
        const accept = () => { store.knownHosts[id] = f; keySeen(f); saveStore(store); if (tabId) hostKeyState.set(tabId, 'new'); };
        if (ssh.confirmNewHost && tabId) {
          askRenderer('hostkey', { host, port, fp: f }, tabId).then(ok => { if (ok) accept(); else send('ssh:notice', tabId, 'Подключение отменено: ключ сервера не подтверждён'); verify(!!ok); });
          return;
        }
        accept(); return verify(true);
      }
      const knownList = [].concat(known);
      if (knownList.includes(f)) { if (tabId) hostKeyState.set(tabId, 'known'); return verify(true); }
      // ключ изменился — спросить, как MobaXterm: принять новый / отменить / сохранить как дополнительный
      if (!tabId) return verify(false);
      askRenderer('hostkey-changed', { host, port, old: knownList, fp: f, times: knownList.map(k => (store.hostKeyTimes || {})[k] || 0) }, tabId).then(ans => {
        if (ans === 'replace') { store.knownHosts[id] = f; keySeen(f); saveStore(store); hostKeyState.set(tabId, 'replaced'); }
        else if (ans === 'add') { store.knownHosts[id] = [...knownList, f]; keySeen(f); saveStore(store); hostKeyState.set(tabId, 'added'); }
        else send('ssh:notice', tabId, `Подключение отменено: ключ сервера ${host} изменился и не был принят.`);
        verify(ans === 'replace' || ans === 'add');
      });
    }
  };
  if (ssh.agent === 'pageant' && process.platform === 'win32') cfg.agent = 'pageant';
  else if (ssh.agent === 'openssh') cfg.agent = process.platform === 'win32' ? '\\\\.\\pipe\\openssh-ssh-agent' : process.env.SSH_AUTH_SOCK;
  if (cfg.agent && !(s.auth === 'key' && s.keyPath) && !password) { cfg.tryKeyboard = false; return cfg; }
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
  try { jump = await viaJump(s, cfg, tabId); } catch (e) { return { ok: false, error: 'Промежуточный сервер: ' + M14.friendlyErr(e) }; }
  if (!jump && s.proxyType && s.proxyHost) {
    try {
      if (tabId) send('ssh:data', tabId, `\x1b[36mЧерез прокси ${s.proxyType === 'http' ? 'HTTP' : 'SOCKS5'}…\x1b[0m\r\n`);
      cfg.sock = await require('./main17').proxySocket({ type: s.proxyType, host: s.proxyHost, port: s.proxyPort, user: s.proxyUser, pass: dec(s.proxyPass) }, cfg.host, cfg.port);
    } catch (e) { return { ok: false, error: e.message }; }
  }

  return new Promise((resolve) => {
    const client = new Client();
    let settled = false;
    // 1.5.54: подсказки, если сервер долго молчит, и предупреждение об устаревшем шифровании
    let gotIdent = false, slowT = null;
    const userDebug = cfg.debug; cfg.debug = m => { if (/Remote ident/i.test(m)) gotIdent = true; if (userDebug) userDebug(m); };
    const waitSec = Math.round(cfg.readyTimeout / 1000);
    slowT = setTimeout(() => { if (settled) return; send('ssh:data', tabId, gotIdent
      ? `\x1b[33m⏳ Сервер ответил, но долго проверяет вход… жду до ${waitSec} сек\x1b[0m\r\n`
      : `\x1b[33m⏳ Соединение есть, но сервер пока не прислал SSH-приветствие… жду до ${waitSec} сек\x1b[0m\r\n\x1b[2m   Так бывает, когда на сервере включена проверка имени клиента (UseDNS) или сервер перегружен.\x1b[0m\r\n`); }, 8000);
    const done = r => { if (!settled) { settled = true; clearTimeout(slowT); resolve(r); } };
    client.on('handshake', n => {
      const old = [n.kex, n.serverHostKey, n.cs && n.cs.cipher, n.cs && n.cs.mac].filter(x => /sha1$|group1-|group14-sha1|-cbc$|^ssh-rsa$|^ssh-dss$|hmac-sha1/.test(String(x || '')));
      if (old.length) send('ssh:data', tabId, `\x1b[33m⚠ Сервер поддерживает только устаревшее шифрование (${old.join(', ')}). Подключение работает, но лучше обновить OpenSSH на сервере.\x1b[0m\r\n`);
    });
    client.on('keyboard-interactive', (_n, _i, _l, prompts, finish) => finish(prompts.map(() => password || '')));
    client.on('banner', msg => { if ((store.settings.ssh || {}).showBanner !== false) emitData(tabId, msg.replace(/\r?\n/g, '\r\n')); });
    client.on('ready', () => {
      if (opts.noShell) {
        conns.set(tabId, { client, jump, stream: { write() { }, setWindow() { } }, sftp: null, monitorTimer: null });
        if (store.settings.monitoring) startMonitor(tabId);
        return done({ ok: true });
      }
      if (opts.banner !== false) emitData(tabId, welcomeBanner(s, opts, jump, tabId));
      let token = uid();
      const win0 = { term: 'xterm-256color', cols: opts.cols || 120, rows: opts.rows || 32 };
      // метка LC_APEX_TAB нужна для «Следовать за папкой терминала»; если сервер не принимает переменные — открываем shell без неё
      const openShell = (withEnv, cb) => withEnv ? client.shell(win0, { env: { LC_APEX_TAB: token } }, (err, st) => err && /environment/i.test(err.message) ? openShell(false, cb) : cb(err, st)) : (token = null, client.shell(win0, cb));
      openShell(true, (err, stream) => {
        if (err) { client.end(); return done({ ok: false, error: err.message }); }
        conns.set(tabId, { client, jump, stream, sftp: null, monitorTimer: null, token });
        startLog(tabId, opts.logName || s.name || s.host);
        const dec8 = new (require('util').TextDecoder)('utf-8');
        stream.on('data', d => emitData(tabId, dec8.decode(d, { stream: true })));
        stream.stderr.on('data', d => emitData(tabId, d.toString('utf8')));
        stream.on('close', () => { client.end(); });
        if (s.startCmd) setTimeout(() => stream.write(s.startCmd.replace(/\r?\n/g, '\r') + '\r'), 400);
        if (store.settings.monitoring) startMonitor(tabId);
        done({ ok: true });
      });
    });
    client.on('error', err => {
      const auth = /authentication/i.test(err.message);
      const msg = auth ? 'Неверный логин или пароль' : M14.friendlyErr(err);
      if (!settled) done({ ok: false, error: msg, authFailed: auth });
      else { const c0 = conns.get(tabId); if (c0 && c0.client === client) c0.dropped = true; send('ssh:data', tabId, `\r\n\x1b[31m${msg}\x1b[0m\r\n`); }
    });
    client.on('close', () => {
      if (jump) try { jump.end(); } catch { }
      const c = conns.get(tabId);
      // dropped — связь оборвалась (ошибка сети, keepalive), а не «exit» в терминале: вкладка может переподключиться сама
      if (c && c.client === client) { stopMonitor(tabId); stopLog(tabId); conns.delete(tabId); send('ssh:closed', tabId, c.dropped ? 'drop' : ''); }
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
    if (out.length) emitData(tabId, Buffer.from(out).toString('utf8'));
  });
  sock.on('error', e => { if (!settled) { settled = true; resolve({ ok: false, error: M14.friendlyErr(e) }); } else send('ssh:data', tabId, `\r\n\x1b[31m${e.message}\x1b[0m\r\n`); });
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
ipcMain.on('ssh:close', (_e, tabId) => { setTimeout(() => { if (!conns.has(tabId)) tabOwner.delete(tabId); }, 5000); const c = conns.get(tabId); if (c) { stopMonitor(tabId); stopLog(tabId); try { c.client.end(); } catch { } try { c.jump && c.jump.end(); } catch { } conns.delete(tabId); } });

// ---------- вывод терминала и запись в лог ----------
const logs = new Map(); // tabId -> { stream, raw }
function emitData(tabId, str) {
  send('ssh:data', tabId, str);
  const l = logs.get(tabId);
  if (l) try { l.stream.write(l.raw ? str : str.replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]|\x1b\][^\x07\x1b]*(\x07|\x1b\\)|\x1b[()][A-Z0-9]|\x1b[=>]|\r(?!\n)/g, '')); } catch { }
}
function startLog(tabId, name) {
  const t = store.settings.term || {};
  if (!t.log) return;
  const logDir = t.logDir || path.join(app.getPath('documents'), 'APEX Term', 'logs');
  try {
    fs.mkdirSync(logDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
    const safe = String(name || 'session').replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 60);
    const file = path.join(logDir, (t.logName || '{session}_{date}').replace('{session}', safe).replace('{date}', stamp) + '.log');
    logs.set(tabId, { stream: fs.createWriteStream(file, { flags: 'a' }), raw: t.logType === 'raw' });
  } catch { }
}
function stopLog(tabId) { const l = logs.get(tabId); if (l) { try { l.stream.end(); } catch { } logs.delete(tabId); } }

// ---------- текущая папка терминала (для «Следовать за папкой терминала») ----------
ipcMain.handle('ssh:cwd', (_e, tabId) => new Promise(res => {
  const c = conns.get(tabId);
  if (!c || !c.client || c.telnet || c.local) return res(null);
  // точно — по метке окружения; запасной способ — самый свежий интерактивный shell этого пользователя
  const cmd = c.token
    ? `for p in /proc/[0-9]*; do grep -qz '^LC_APEX_TAB=${c.token}$' $p/environ 2>/dev/null || continue; case "$(cat $p/comm 2>/dev/null)" in bash|zsh|sh|dash|ash|fish|ksh) echo "\${p#/proc/} $(readlink $p/cwd)";; esac; done | sort -n | tail -1`
    : `p=$(ps -u $(id -u) -o pid=,tty=,comm= --sort=start_time 2>/dev/null | awk '$2!="?" && $3~/^-?(bash|zsh|sh|dash|ash|fish|ksh)$/{p=$1} END{print p}'); [ -n "$p" ] && echo "$p $(readlink /proc/$p/cwd)"`;
  c.client.exec(cmd, (err, st) => {
    if (err) return res(null);
    let out = ''; st.on('data', d => out += d); st.stderr.on('data', () => { });
    st.on('close', () => { const m = out.trim().match(/^\d+ (.+)$/); res(m ? m[1] : null); });
  });
}));

// ---------- мониторинг ----------
const MON_CMD = [
  "echo @H; hostname -f 2>/dev/null || hostname", "echo @V; cat /proc/version", "echo @L; cat /proc/loadavg; nproc",
  "echo @C; head -1 /proc/stat", "echo @M; grep -E '^(MemTotal|MemFree|MemAvailable|Buffers|Cached):' /proc/meminfo",
  "echo @N; cat /proc/net/dev", "echo @U; cat /proc/uptime", "echo @W; who", "echo @D; df -h 2>/dev/null", "echo @R; df -B1 / | tail -1"
].join('; ');
function parseMon(out) {
  const sec = {}; let cur = null;
  for (const line of out.split('\n')) { const m = line.match(/^@([A-Z])$/); if (m) { cur = m[1]; sec[cur] = []; } else if (cur) sec[cur].push(line); }
  return sec;
}
function startMonitor(tabId) {
  const c = conns.get(tabId); if (!c || c.telnet || c.local || c.fileOnly || c.monitorTimer) return;
  let prevCpu = null, prevNet = null;
  const tick = () => {
    const cc = conns.get(tabId); if (!cc) return;
    if (cc.monPaused || cc.monBusy) return;
    cc.monBusy = true; setTimeout(() => { cc.monBusy = false; }, 15000);
    cc.client.exec(MON_CMD, (err, st) => {
      if (err) { cc.monBusy = false; return; }
      let out = '';
      st.on('data', d => out += d);
      st.stderr.on('data', () => { });
      st.on('close', () => {
        cc.monBusy = false;
        try {
          const S = parseMon(out);
          const [load] = (S.L[0] || '0').split(' ');
          const cores = parseInt(S.L[1], 10) || 1;
          const mem = {}; for (const l of S.M || []) { const m = l.match(/^(\w+):\s+(\d+)/); if (m) mem[m[1]] = +m[2] * 1024; }
          const cpuF = (S.C[0] || '').trim().split(/\s+/).slice(1).map(Number);
          const idle = (cpuF[3] || 0) + (cpuF[4] || 0), total = cpuF.reduce((a, b) => a + (b || 0), 0);
          let cpu = null;
          if (prevCpu) { const dt = total - prevCpu[0], di = idle - prevCpu[1]; if (dt > 0) cpu = Math.max(0, Math.round(100 * (dt - di) / dt)); }
          prevCpu = [total, idle];
          const ifaces = [];
          let rx = 0, tx = 0;
          for (const l of (S.N || []).slice(2)) {
            const m = l.trim().match(/^([^:]+):\s*(.*)$/); if (!m) continue;
            const v = m[2].trim().split(/\s+/).map(Number);
            const it = { name: m[1], rx: v[0], rxErr: v[2], rxDrop: v[3], tx: v[8], txErr: v[10], txDrop: v[11] };
            ifaces.push(it);
            if (it.name !== 'lo') { rx += it.rx; tx += it.tx; }
          }
          const now = Date.now();
          let down = null, upl = null;
          if (prevNet) { const dt = (now - prevNet[2]) / 1000; down = Math.max(0, (rx - prevNet[0]) * 8 / dt / 1e6); upl = Math.max(0, (tx - prevNet[1]) * 8 / dt / 1e6); }
          prevNet = [rx, tx, now];
          const r = (S.R[0] || '').trim().split(/\s+/);
          const memT = mem.MemTotal || 0, memA = mem.MemAvailable != null ? mem.MemAvailable : (mem.MemFree || 0) + (mem.Cached || 0) + (mem.Buffers || 0);
          send('mon:data', tabId, {
            hostname: (S.H[0] || '').trim(), version: (S.V[0] || '').trim(), load, cores, cpu,
            memT, memU: memT - memA, memA, memCached: mem.Cached || 0, memBuffers: mem.Buffers || 0,
            diskT: +r[1] || 0, diskU: +r[2] || 0, up: parseFloat(S.U[0]) || 0,
            who: (S.W || []).filter(Boolean).join('\n'), users: (S.W || []).filter(Boolean).length,
            df: (S.D || []).filter(Boolean).join('\n'), ifaces, down, upl
          });
        } catch { }
      });
    });
  };
  tick();
  c.monitorTimer = setInterval(tick, Math.max(1, Math.min(60, +store.settings.monInterval || 3)) * 1000);
}
function stopMonitor(tabId) { const c = conns.get(tabId); if (c && c.monitorTimer) { clearInterval(c.monitorTimer); c.monitorTimer = null; } }
app.on('before-quit', () => { for (const id of [...tunnels.keys()]) stopTunnel(id); });
// у каждого окна свои видимые вкладки: паузу считаем только для вкладок этого окна
ipcMain.on('mon:active', (e, ids, pauseHidden) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  const minimized = w && (w.isMinimized() || !w.isVisible());
  for (const [id, c] of conns) {
    const owner = tabOwner.get(id);
    if (owner && owner !== e.sender) continue;
    c.monPaused = !!pauseHidden && (minimized || !(ids || []).includes(id));
  }
});
ipcMain.on('mon:restart', () => { for (const [id, c] of conns) if (c.monitorTimer) { stopMonitor(id); startMonitor(id); } });
ipcMain.on('mon:toggle', (_e, on) => {
  store.settings.monitoring = !!on; saveStore(store);
  for (const id of conns.keys()) on ? startMonitor(id) : stopMonitor(id);
});

// ---------- SFTP ----------
function getSftp(tabId) {
  const c = conns.get(tabId);
  if (!c) return Promise.reject(new Error('Нет подключения'));
  if (c.fsb) return Promise.resolve(c.fsb);
  if (c.telnet || c.local) return Promise.reject(new Error('Файлы недоступны в этой сессии'));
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
    if ((store.settings.ssh || {}).preserveDates) try { const a = await p(cb => sftp.stat(remote, cb)); fs.utimesSync(r.filePath, a.atime, a.mtime); } catch { }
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
      if ((store.settings.ssh || {}).preserveDates) try { const st = fs.statSync(f); await p(cb => sftp.utimes(dest, st.atime, st.mtime, cb)); } catch { }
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
  const vplain = (store.vault || []).map(v => dec(v.secret, oldKey));
  store.sessions.forEach((x, i) => { x.password = enc(plain[i].p, newKey); x.passphrase = enc(plain[i].q, newKey); });
  (store.vault || []).forEach((v, i) => { v.secret = vplain[i] ? enc(vplain[i], newKey) : ''; });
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
// ---------- ключ восстановления (если забыли мастер-пароль) ----------
// Код показывается один раз. Ключ из кода (scrypt) хранит копию ключа сейфа, а сам ключ кода
// хранится зашифрованным ключом сейфа — так при смене пароля код остаётся прежним.
const RC_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/I/g, '1');
function newRecovery(key) {
  const raw = Array.from(crypto.randomBytes(24), b => RC_ABC[b % 32]).join('');
  const code = raw.match(/.{4}/g).join('-');
  const salt = crypto.randomBytes(16).toString('base64'), rkey = kdf(normCode(code), salt);
  return { code, rec: { salt, wrap: aesEnc(rkey, key.toString('base64')), kenc: aesEnc(key, rkey.toString('base64')), at: Date.now() } };
}
function rewrapRecovery(oldKey, newKey, rec) {
  try { const rkey = Buffer.from(aesDec(oldKey, rec.kenc), 'base64'); return { ...rec, wrap: aesEnc(rkey, newKey.toString('base64')), kenc: aesEnc(newKey, rkey.toString('base64')) }; }
  catch { return null; }
}

ipcMain.handle('master:unlock', async (_e, pw) => {
  if (!hasMaster()) return { ok: true };
  if (failCount > 2) await sleep(Math.min(30000, 1000 * 2 ** (failCount - 2))); // защита от перебора
  const key = checkMaster(pw || '');
  if (!key) { failCount++; return { ok: false, error: 'Неверный мастер-пароль', fails: failCount }; }
  failCount = 0; masterKey = key; vaultOkUntil = Date.now() + 10 * 60000; hydrateVault(); rememberKey();
  autoStartTunnels();
  return { ok: true };
});
ipcMain.handle('master:set', async (_e, oldPw, newPw) => {
  if (!newPw || newPw.length < 6) return { ok: false, error: 'Минимум 6 символов' };
  let oldKey = null;
  if (hasMaster()) { oldKey = checkMaster(oldPw || ''); if (!oldKey) { await sleep(1000); return { ok: false, error: 'Текущий мастер-пароль неверный' }; } if (!masterKey) { masterKey = oldKey; hydrateVault(); } }
  const oldRec = store.master && store.master.recovery;
  const { master, key } = makeMaster(newPw);
  reencryptAll(oldKey, key, master);
  let code = null;
  const rw = oldRec && oldKey ? rewrapRecovery(oldKey, key, oldRec) : null;
  if (rw) master.recovery = rw; else { const n = newRecovery(key); master.recovery = n.rec; code = n.code; }
  if (store.settings.hello && safeStorage.isEncryptionAvailable()) store.settings.hello = safeStorage.encryptString(key.toString('base64')).toString('base64');
  if (store.settings.autoVault && safeStorage.isEncryptionAvailable()) store.settings.autoVault = safeStorage.encryptString(key.toString('base64')).toString('base64');
  masterKey = key; saveStore(store); rememberKey(); vaultOkUntil = Date.now() + 10 * 60000;
  return { ok: true, recoveryCode: code };
});
ipcMain.handle('master:remove', async (_e, pw) => {
  if (!hasMaster()) return { ok: true };
  const key = checkMaster(pw || '');
  if (!key) { await sleep(1000); return { ok: false, error: 'Мастер-пароль неверный' }; }
  if (!masterKey) { masterKey = key; hydrateVault(); }
  reencryptAll(key, null, null);
  delete store.master; masterKey = null; saveStore(store);
  return { ok: true };
});
ipcMain.handle('vault:state', () => ({ hasMaster: hasMaster(), locked: vaultLocked(), mode: lockMode(), recovery: !!(hasMaster() && store.master.recovery) }));
// новый ключ восстановления (старый перестаёт работать) — только при открытом сейфе
ipcMain.handle('recovery:new', () => {
  if (!hasMaster() || !masterKey) return { ok: false, error: 'Сначала откройте сейф' };
  const n = newRecovery(masterKey); store.master.recovery = n.rec; saveStore(store);
  return { ok: true, code: n.code };
});
// «Забыли пароль?» — вход по ключу восстановления и новый мастер-пароль
ipcMain.handle('recovery:use', async (_e, code, newPw) => {
  if (!hasMaster()) return { ok: false, error: 'Мастер-пароль не задан' };
  const rec = store.master.recovery;
  if (!rec) return { ok: false, error: 'Ключ восстановления не создавался. Можно только сбросить сейф.' };
  if (!newPw || newPw.length < 6) return { ok: false, error: 'Новый пароль — минимум 6 символов' };
  if (failCount > 2) await sleep(Math.min(30000, 1000 * 2 ** (failCount - 2)));
  let key = null;
  try { key = Buffer.from(aesDec(kdf(normCode(code), rec.salt), rec.wrap), 'base64'); if (aesDec(key, store.master.check) !== 'apex-ok') key = null; } catch { key = null; }
  if (!key) { failCount++; return { ok: false, error: 'Неверный ключ восстановления', fails: failCount }; }
  failCount = 0; masterKey = key; hydrateVault();
  const { master, key: nk } = makeMaster(newPw);
  reencryptAll(key, nk, master);
  master.recovery = rewrapRecovery(key, nk, rec) || newRecovery(nk).rec;
  if (store.settings.hello && safeStorage.isEncryptionAvailable()) store.settings.hello = safeStorage.encryptString(nk.toString('base64')).toString('base64');
  if (store.settings.autoVault && safeStorage.isEncryptionAvailable()) store.settings.autoVault = safeStorage.encryptString(nk.toString('base64')).toString('base64');
  masterKey = nk; saveStore(store); rememberKey(); autoStartTunnels();
  return { ok: true };
});
// крайний случай: нет ни пароля, ни ключа — сбросить сейф. Названия сессий остаются,
// а IP, логины, пароли и записи сейфа удаляются (расшифровать их без пароля невозможно).
ipcMain.handle('vault:reset', async (_e, confirmWord) => {
  if (!hasMaster()) return { ok: false, error: 'Сейф не защищён паролем' };
  if (String(confirmWord || '').trim().toUpperCase() !== 'СБРОСИТЬ') return { ok: false, error: 'Введите слово СБРОСИТЬ' };
  for (const x of store.sessions) { delete x.sec; delete x.hidden; for (const k of SECRET_FIELDS) x[k] = ''; x.password = ''; x.passphrase = ''; }
  store.vault = []; store.knownHosts = {}; delete store.knownHostsSec;
  delete store.master; delete store.settings.hello; delete store.settings.autoVault; masterKey = null; failCount = 0;
  saveStore(store);
  return { ok: true };
});
ipcMain.handle('vault:sessionSecret', (_e, id) => { const x = store.sessions.find(v => v.id === id); return x ? { host: x.host, user: x.user, port: x.port, password: dec(x.password), keyPath: x.keyPath } : null; });
ipcMain.handle('master:lock', () => {
  if (!hasMaster()) return { ok: false, error: 'Сначала задайте мастер-пароль в настройках' };
  lockVault();
  return { ok: true, mode: lockMode() };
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
// запасной способ: страница github.com/…/releases/latest перенаправляет на …/tag/vX.Y.Z — без лимита API
async function updateCheckFallback(status) {
  try {
    const r = await enet.fetch('https://github.com/Dubstep2004/apex-term/releases/latest', { headers: { 'User-Agent': 'APEX-Term' }, signal: AbortSignal.timeout(15000) });
    const loc = r.url || r.headers.get('location') || '';
    const m = loc.match(/\/tag\/v?([\w.\-]+)$/);
    if (!m) return { ok: false, error: 'GitHub ответил ' + status };
    const v = m[1], base = 'https://github.com/Dubstep2004/apex-term/releases';
    return { ok: true, latest: v, url: `${base}/download/v${v}/APEX-Term-Setup-${v}.exe`, size: 0, digest: '', page: `${base}/tag/v${v}`, notes: '', fallback: true };
  } catch { return { ok: false, error: 'GitHub ответил ' + status }; }
}
async function updateCheckGithub() {
  try {
    // ответ ждём не дольше 15 секунд: если API GitHub завис или недоступен — проверяем по странице релиза
    const r = await enet.fetch('https://api.github.com/repos/Dubstep2004/apex-term/releases/latest', { headers: { 'User-Agent': 'APEX-Term' }, signal: AbortSignal.timeout(15000) });
    if (r.status === 404) return { ok: true, latest: null };
    if (!r.ok) return await updateCheckFallback(r.status); // лимит API GitHub (403/429) — узнаём версию по странице релиза
    const j = await r.json();
    const exe = (j.assets || []).find(a => /^APEX-Term-Setup-.*\.exe$/i.test(a.name)) || (j.assets || []).find(a => /setup.*\.exe$/i.test(a.name) && !/web/i.test(a.name));
    return { ok: true, latest: (j.tag_name || '').replace(/^v/, ''), url: exe ? exe.browser_download_url : j.html_url, size: exe ? exe.size : 0, digest: exe ? exe.digest || '' : '', page: j.html_url, notes: j.body || '' };
  } catch (e) { const f = await updateCheckFallback('нет ответа'); return f.ok ? f : { ok: false, error: 'Нет связи с GitHub' }; }
}
// если GitHub недоступен — узнаём версию через зеркало jsDelivr (1.5.17)
ipcMain.handle('update:check', async () => { const r = await updateCheckGithub(); if (r.ok) return r; try { const m = await require('./main16').mirrorCheck(); if (m.ok) return m; } catch { } return r; });
ipcMain.handle('open:url', (_e, u) => { if (/^https?:\/\//.test(u)) shell.openExternal(u); });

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

// ---------- локальный терминал (PowerShell / CMD / WSL / Git Bash) ----------
let ptyLib = null;
function pty() { if (!ptyLib) ptyLib = require('@lydell/node-pty'); return ptyLib; }
function localShells() {
  const list = [];
  if (process.platform === 'win32') {
    const sys = process.env.SystemRoot || 'C:\\Windows';
    const ps7 = ['C:\\Program Files\\PowerShell\\7\\pwsh.exe'].find(p => fs.existsSync(p));
    if (ps7) list.push({ id: 'pwsh', name: 'PowerShell 7', file: ps7, args: ['-NoLogo'] });
    list.push({ id: 'powershell', name: 'Windows PowerShell', file: path.join(sys, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), args: ['-NoLogo'] });
    list.push({ id: 'cmd', name: 'Командная строка (CMD)', file: path.join(sys, 'System32', 'cmd.exe'), args: [] });
    if (fs.existsSync(path.join(sys, 'System32', 'wsl.exe'))) list.push({ id: 'wsl', name: 'WSL (Linux)', file: path.join(sys, 'System32', 'wsl.exe'), args: ['~'] });
    const git = ['C:\\Program Files\\Git\\bin\\bash.exe', 'C:\\Program Files (x86)\\Git\\bin\\bash.exe', path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Git', 'bin', 'bash.exe')].find(p => fs.existsSync(p));
    if (git) list.push({ id: 'gitbash', name: 'Git Bash', file: git, args: ['--login', '-i'] });
  } else {
    const sh = process.env.SHELL || '/bin/bash';
    list.push({ id: 'shell', name: path.basename(sh), file: sh, args: ['-l'] });
  }
  return list;
}
ipcMain.handle('local:shells', () => localShells().map(({ id, name }) => ({ id, name })));
ipcMain.handle('local:spawn', (_e, tabId, opts) => {
  try {
    const shells = localShells();
    const sh = shells.find(x => x.id === opts.shell) || shells.find(x => x.id === (store.settings.term || {}).localShell) || shells[0];
    const t = store.settings.term || {};
    const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' };
    if (t.usePath === false && process.platform === 'win32') env.PATH = [path.join(process.env.SystemRoot || 'C:\\Windows', 'System32'), process.env.SystemRoot].join(';');
    const cwd = t.homeDir && fs.existsSync(t.homeDir) ? t.homeDir : os.homedir();
    const p = pty().spawn(sh.file, sh.args, { name: 'xterm-256color', cols: opts.cols || 120, rows: opts.rows || 32, cwd, env, useConpty: true });
    const conn = { client: { end: () => { try { p.kill(); } catch { } } }, stream: { write: d => p.write(d), setWindow: (r, c) => { try { p.resize(c, r); } catch { } } }, local: true };
    conns.set(tabId, conn);
    startLog(tabId, sh.name);
    p.onData(d => emitData(tabId, d));
    p.onExit(() => { if (conns.get(tabId) === conn) { conns.delete(tabId); stopLog(tabId); send('ssh:closed', tabId); } });
    return { ok: true, name: sh.name };
  } catch (e) { return { ok: false, error: 'Не удалось запустить локальный терминал: ' + e.message }; }
});

// ---------- установить ключ на сервер и входить без пароля ----------
ipcMain.handle('ssh:installKey', async (_e, tabId, sessionId) => {
  const c = conns.get(tabId);
  const s = store.sessions.find(x => x.id === sessionId);
  if (!c || !c.client || c.telnet || c.local) return { ok: false, error: 'Откройте SSH-вкладку этого сервера' };
  if (!s) return { ok: false, error: 'Это быстрое подключение — сначала сохраните сессию' };
  try {
    const { utils } = require('ssh2');
    const k = utils.generateKeyPairSync('ed25519', { comment: `apex-term@${os.hostname().replace(/[^\w.-]/g, '') || 'pc'}` });
    const dir = path.join(app.getPath('userData'), 'keys');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${s.id}_ed25519`);
    const pub = k.public.trim();
    if (!/^ssh-ed25519 [A-Za-z0-9+/=]+ [\w@.\-]+$/.test(pub)) throw new Error('Неверный формат ключа');
    const cmd = `umask 077; mkdir -p ~/.ssh && touch ~/.ssh/authorized_keys && (grep -qxF '${pub}' ~/.ssh/authorized_keys || echo '${pub}' >> ~/.ssh/authorized_keys) && chmod 700 ~/.ssh && chmod 600 ~/.ssh/authorized_keys && echo APEX_OK`;
    const out = await new Promise((res, rej) => c.client.exec(cmd, (err, st) => { if (err) return rej(err); let o = ''; st.on('data', d => o += d); st.stderr.on('data', d => o += d); st.on('close', () => res(o)); }));
    if (!/APEX_OK/.test(out)) throw new Error(out.trim() || 'сервер не принял ключ');
    fs.writeFileSync(file, k.private, { mode: 0o600 });
    fs.writeFileSync(file + '.pub', pub + '\n');
    s.auth = 'key'; s.keyPath = file; saveStore(store);
    return { ok: true, keyPath: file, store: publicStore() };
  } catch (e) { return { ok: false, error: e.message }; }
});

// ---------- перенос на другой ПК: один зашифрованный файл ----------
ipcMain.handle('transfer:export', async (_e, password) => {
  if (!password || password.length < 6) return { ok: false, error: 'Пароль файла — минимум 6 символов' };
  const r = await dialog.showSaveDialog(win, { title: 'Сохранить файл переноса', defaultPath: `APEX-Term-${new Date().toISOString().slice(0, 10)}.apexterm`, filters: [{ name: 'APEX Term', extensions: ['apexterm'] }] });
  if (r.canceled) return { ok: false, canceled: true };
  const data = buildTransfer();
  const salt = crypto.randomBytes(16).toString('base64');
  const body = aesEnc(kdf(password, salt), JSON.stringify(data));
  fs.writeFileSync(r.filePath, JSON.stringify({ format: 'apexterm-transfer', v: 1, salt, data: body }));
  return { ok: true, path: r.filePath, count: data.sessions.length };
});
// данные для переноса / синхронизации (пароли — открытым текстом, файл потом шифруется своим паролем)
function buildTransfer() {
  const { hello, syncPw, autoVault, deviceId, syncSeen, ...settings } = store.settings;
  return {
    app: 'APEX Term', version: app.getVersion(), folders: store.folders, tunnels: store.tunnels || [], knownHosts: store.knownHosts,
    settings,
    vault: (store.vault || []).map(v => ({ ...v, secret: dec(v.secret) })),
    sessions: store.sessions.map(x => {
      let key = ''; try { if (x.auth === 'key' && x.keyPath && fs.existsSync(x.keyPath)) key = fs.readFileSync(x.keyPath, 'utf8'); } catch { }
      const { sec, hidden, ...y } = x;
      return { ...y, password: dec(x.password), passphrase: dec(x.passphrase), snote: dec(x.snote), proxyPass: dec(x.proxyPass), keyData: key };
    })
  };
}
ipcMain.handle('transfer:import', async (_e, password, mode) => {
  const r = await dialog.showOpenDialog(win, { title: 'Открыть файл переноса', filters: [{ name: 'APEX Term', extensions: ['apexterm'] }], properties: ['openFile'] });
  if (r.canceled) return { ok: false, canceled: true };
  let data;
  try {
    const f = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
    if (f.format !== 'apexterm-transfer') throw new Error();
    data = JSON.parse(aesDec(kdf(password || '', f.salt), f.data));
  } catch { await sleep(800); return { ok: false, error: 'Неверный пароль или повреждённый файл' }; }
  const added = applyTransfer(data, mode);
  return { ok: true, added, store: publicStore() };
});
// mode: merge — добавить новое; replace — заменить всё; sync — как replace, но свои настройки остаются
function applyTransfer(data, mode) {
  const keyDir = path.join(app.getPath('userData'), 'keys'); fs.mkdirSync(keyDir, { recursive: true });
  const full = mode === 'replace' || mode === 'sync';
  if (full) { store.sessions = []; store.folders = []; store.tunnels = []; }
  let added = 0;
  for (const x of data.sessions || []) {
    if (store.sessions.some(y => y.id === x.id)) continue;
    const { keyData, sec, hidden, ...rest } = x; // sec/hidden из файлов 1.4.4–1.4.5 — чужой ключ, выбрасываем
    if (keyData) { const kf = path.join(keyDir, `${x.id}_imported`); fs.writeFileSync(kf, keyData, { mode: 0o600 }); rest.keyPath = kf; }
    rest.password = enc(x.password || ''); rest.passphrase = enc(x.passphrase || ''); rest.snote = enc(x.snote || ''); rest.proxyPass = enc(x.proxyPass || '');
    store.sessions.push(rest); added++;
  }
  for (const f of data.folders || []) addFolderPath(f);
  for (const t of data.tunnels || []) if (!(store.tunnels || []).some(y => y.id === t.id)) (store.tunnels = store.tunnels || []).push(t);
  if (full) store.vault = [];
  for (const v of data.vault || []) if (!(store.vault || []).some(y => y.id === v.id)) (store.vault = store.vault || []).push({ ...v, secret: v.secret ? enc(v.secret) : '' });
  store.knownHosts = { ...(data.knownHosts || {}), ...store.knownHosts };
  if (mode === 'replace' && data.settings) { const { lastSeenVersion, foldersMigrated, hello, syncPw, autoVault, deviceId, syncSeen, sync } = store.settings; store.settings = { ...data.settings, lastSeenVersion, foldersMigrated, hello, syncPw, deviceId, syncSeen, sync }; }
  saveStore(store);
  return added;
}

// ---------- Windows Hello (PIN, отпечаток, лицо) ----------
// Текст окна передаётся кодами символов: PowerShell читает stdin в кодировке OEM (866),
// и русские буквы превращались в «кракозябры».
function helloVerify(message) {
  return new Promise(res => {
    if (process.platform !== 'win32') return res({ ok: false, na: true, error: 'Windows Hello есть только в Windows' });
    const ps = `
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($op, $t) { $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(-1) | Out-Null; $task.Result }
[Windows.Security.Credentials.UI.UserConsentVerifier,Windows.Security.Credentials.UI,ContentType=WindowsRuntime] | Out-Null
$a = Await ([Windows.Security.Credentials.UI.UserConsentVerifier]::CheckAvailabilityAsync()) ([Windows.Security.Credentials.UI.UserConsentVerifierAvailability])
if ($a -ne 'Available') { Write-Output "NA:$a"; exit }
# окно Windows Hello иногда открывается позади APEX Term — поднимаем его наверх
try {
Add-Type @'
using System; using System.Runtime.InteropServices; using System.Threading;
public static class HelloFront {
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  public static void Start() { new Thread(() => { for (int i = 0; i < 60; i++) { var h = FindWindow("Credential Dialog Xaml Host", null); if (h != IntPtr.Zero) { BringWindowToTop(h); SetForegroundWindow(h); return; } Thread.Sleep(100); } }) { IsBackground = true }.Start(); }
}
'@
[HelloFront]::Start()
} catch {}
$r = Await ([Windows.Security.Credentials.UI.UserConsentVerifier]::RequestVerificationAsync((-join [char[]](${Array.from(String(message), c => c.charCodeAt(0)).join(',')})))) ([Windows.Security.Credentials.UI.UserConsentVerificationResult])
Write-Output "R:$r"`;
    // скрипт передаётся целиком через -EncodedCommand: через stdin PowerShell читает команды по строкам
    // и ломается на многострочных блоках (C#-код окна поверх), из-за чего Hello «не отвечал»
    const enc = Buffer.from(ps, 'utf16le').toString('base64');
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc], { windowsHide: true });
    let out = '', err = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
    p.on('error', e => res({ ok: false, error: e.message }));
    p.on('close', () => {
      const m = out.match(/(NA|R):(\w+)/);
      if (!m) { const why = (err || out).replace(/\s+/g, ' ').replace(/#<\s*CLIXML|<[^>]+>/g, '').trim().slice(0, 160); try { M14.logError && M14.logError('hello', why); } catch { } return res({ ok: false, error: 'Windows Hello не ответил' + (why ? ' (' + why + ')' : '') }); }
      if (m[1] === 'NA') return res({ ok: false, na: true, error: m[2] === 'NotConfiguredForUser' ? 'Windows Hello не настроен: Параметры → Учётные записи → Варианты входа' : 'Windows Hello недоступен на этом ПК (' + m[2] + ')' });
      res(m[2] === 'Verified' ? { ok: true } : { ok: false, error: m[2] === 'Canceled' ? 'Отменено' : 'Проверка не пройдена (' + m[2] + ')' });
    });
  });
}
ipcMain.handle('hello:enable', async () => {
  if (!hasMaster() || !masterKey) return { ok: false, error: 'Сначала задайте мастер-пароль' };
  if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: 'Шифрование Windows недоступно' };
  const v = await helloVerify('APEX Term: включить вход через Windows Hello');
  if (!v.ok) return v;
  store.settings.hello = safeStorage.encryptString(masterKey.toString('base64')).toString('base64');
  saveStore(store);
  return { ok: true };
});
ipcMain.handle('hello:disable', () => { delete store.settings.hello; saveStore(store); return { ok: true }; });
ipcMain.handle('hello:unlock', async () => {
  if (!store.settings.hello) return { ok: false, error: 'Windows Hello не включён' };
  const v = await helloVerify('Разблокировать APEX Term');
  if (!v.ok) return v;
  try {
    const key = Buffer.from(safeStorage.decryptString(Buffer.from(store.settings.hello, 'base64')), 'base64');
    if (aesDec(key, store.master.check) !== 'apex-ok') throw new Error();
    masterKey = key; failCount = 0; hydrateVault(); rememberKey(); vaultOkUntil = Date.now() + 10 * 60000; autoStartTunnels();
    return { ok: true };
  } catch { delete store.settings.hello; saveStore(store); return { ok: false, error: 'Ключ Windows Hello устарел — войдите паролем и включите Hello заново' }; }
});
// ---------- сейф открывается сам на этом компьютере (без пароля) ----------
// ключ сейфа хранится зашифрованным средствами Windows (DPAPI) для этой учётной записи:
// на диске IP и пароли по-прежнему зашифрованы, на другом ПК или в другой учётке нужен пароль.
function autoVaultOpen(silent) {
  if (!store || !hasMaster() || masterKey || !store.settings.autoVault) return !!masterKey;
  try {
    if (!safeStorage.isEncryptionAvailable()) return false;
    const key = Buffer.from(safeStorage.decryptString(Buffer.from(store.settings.autoVault, 'base64')), 'base64');
    if (aesDec(key, store.master.check) !== 'apex-ok') throw new Error();
    masterKey = key; failCount = 0; hydrateVault();
    if (!silent) { autoStartTunnels(); send('vault:opened'); }
    return true;
  } catch { delete store.settings.autoVault; try { saveStore(store); } catch { } return false; }
}
ipcMain.handle('autovault:enable', () => {
  if (!hasMaster() || !masterKey) return { ok: false, error: 'Сначала откройте сейф паролем' };
  store.settings.askVault = false;
  if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: 'Шифрование Windows недоступно' };
  store.settings.autoVault = safeStorage.encryptString(masterKey.toString('base64')).toString('base64');
  saveStore(store);
  return { ok: true };
});
// подтвердить пароль сейфа, чтобы увидеть пароли из сейфа (когда сейф открылся сам)
ipcMain.handle('vault:confirm', async (_e, pw) => {
  if (failCount > 2) await sleep(Math.min(30000, 1000 * 2 ** (failCount - 2)));
  const key = checkMaster(pw || '');
  if (!key) { failCount++; return { ok: false, error: 'Неверный пароль сейфа', fails: failCount }; }
  if (!masterKey) { masterKey = key; hydrateVault(); rememberKey(); }
  failCount = 0; vaultOkUntil = Date.now() + 10 * 60000; return { ok: true };
});
ipcMain.handle('vault:gate', () => ({ ok: true }));
ipcMain.handle('vault:closed', () => { vaultOkUntil = 0; return { ok: true }; });
ipcMain.handle('autovault:try', () => ({ ok: !vaultLocked() || autoVaultOpen() }));
ipcMain.handle('autovault:disable', () => { delete store.settings.autoVault; store.settings.askVault = true; saveStore(store); return { ok: true }; });
ipcMain.handle('autovault:status', () => ({ enabled: !!(store && store.settings.autoVault) }));
ipcMain.handle('hello:status', () => ({ enabled: !!(store && store.settings.hello), platform: process.platform }));

// ---------- сетевые и системные инструменты ----------
const dns = require('dns').promises;
function runTool(tabKey, file, args) {
  return new Promise(res => {
    const p = spawn(file, args, { windowsHide: true });
    const dec = new (require('util').TextDecoder)(process.platform === 'win32' ? 'ibm866' : 'utf-8');
    const out = d => send('tool:out', tabKey, dec.decode(d, { stream: true }));
    p.stdout.on('data', out); p.stderr.on('data', out);
    p.on('error', e => { send('tool:out', tabKey, e.message + '\n'); res(); });
    p.on('close', () => res());
  });
}
ipcMain.handle('tool:ping', (_e, key, host) => /^[\w.:-]+$/.test(host) ? runTool(key, 'ping', process.platform === 'win32' ? ['-n', '4', host] : ['-c', '4', host]) : null);
ipcMain.handle('tool:trace', (_e, key, host) => /^[\w.:-]+$/.test(host) ? runTool(key, process.platform === 'win32' ? 'tracert' : 'traceroute', process.platform === 'win32' ? ['-d', '-h', '20', host] : ['-n', '-m', '20', host]) : null);
ipcMain.handle('tool:dns', async (_e, host) => {
  const out = [];
  for (const [t, fn] of [['A', 'resolve4'], ['AAAA', 'resolve6'], ['MX', 'resolveMx'], ['NS', 'resolveNs'], ['TXT', 'resolveTxt'], ['CNAME', 'resolveCname']]) {
    try { const r = await dns[fn](host); for (const x of r) out.push(`${t.padEnd(6)} ${typeof x === 'string' ? x : Array.isArray(x) ? x.join('') : x.exchange ? `${x.priority} ${x.exchange}` : JSON.stringify(x)}`); } catch { }
  }
  try { if (/^[\d.]+$/.test(host)) for (const x of await dns.reverse(host)) out.push(`PTR    ${x}`); } catch { }
  return out.length ? out.join('\n') : 'Записей не найдено';
});
ipcMain.handle('tool:scan', async (_e, key, host, from, to) => {
  from = Math.max(1, +from || 1); to = Math.min(65535, +to || 1024);
  if (to - from > 5000) to = from + 5000;
  const open = []; let next = from, done = 0;
  const one = port => new Promise(r => { const s = net.connect({ host, port }); const fin = ok => { s.destroy(); if (ok) { open.push(port); send('tool:out', key, `✔ ${port} открыт\n`); } r(); }; s.setTimeout(1200, () => fin(false)); s.on('connect', () => fin(true)); s.on('error', () => fin(false)); });
  const worker = async () => { while (next <= to) { const p = next++; await one(p); if (++done % 200 === 0) send('tool:out', key, `… проверено ${done} из ${to - from + 1}\n`); } };
  await Promise.all(Array.from({ length: 150 }, worker));
  return open.sort((a, b) => a - b);
});
ipcMain.handle('tool:myip', async () => {
  try { const r = await enet.fetch('https://api.ipify.org?format=json'); return (await r.json()).ip; } catch { return 'нет связи'; }
});
ipcMain.handle('tool:system', (_e, what) => {
  if (process.platform !== 'win32') return { ok: false, error: 'Только для Windows' };
  const map = {
    taskmgr: ['taskmgr.exe', []], devmgmt: ['mmc.exe', ['devmgmt.msc']], ncpa: ['control.exe', ['ncpa.cpl']], services: ['mmc.exe', ['services.msc']],
    psadmin: ['powershell.exe', ['-NoProfile', '-Command', 'Start-Process powershell -Verb RunAs']], cmdadmin: ['powershell.exe', ['-NoProfile', '-Command', 'Start-Process cmd -Verb RunAs']],
    hosts: ['powershell.exe', ['-NoProfile', '-Command', 'Start-Process notepad -ArgumentList "$env:SystemRoot\\System32\\drivers\\etc\\hosts" -Verb RunAs']],
    sysinfo: ['msinfo32.exe', []], firewall: ['control.exe', ['firewall.cpl']]
  };
  const m = map[what]; if (!m) return { ok: false, error: 'Неизвестный инструмент' };
  try { spawn(m[0], m[1], { detached: true, stdio: 'ignore', windowsHide: false }).unref(); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
});
// открыть локальный файл в встроенном редакторе
ipcMain.handle('local:openFile', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Открыть файл', properties: ['openFile'] });
  if (r.canceled) return null;
  const st = fs.statSync(r.filePaths[0]);
  if (st.size > 5 * 1024 * 1024) return { error: 'Файл больше 5 МБ' };
  return { path: r.filePaths[0], text: fs.readFileSync(r.filePaths[0], 'utf8') };
});
ipcMain.handle('local:saveFile', async (_e, file, text) => {
  let f = file;
  if (!f) { const r = await dialog.showSaveDialog(win, { title: 'Сохранить файл' }); if (r.canceled) return { ok: false }; f = r.filePath; }
  fs.writeFileSync(f, text); return { ok: true, path: f };
});
// открыть файл сервера на ПК (во внешнем редакторе или в программе Windows по умолчанию — Word, Блокнот,
// Excel…) — при каждом сохранении на ПК файл сам загружается обратно на сервер
const extEdits = new Map(); // remote@tab -> { local, watcher }
let extYesAll = false;       // «Да для всех» — до закрытия программы
ipcMain.handle('sftp:openExternal', async (_e, tabId, remote, mode, label) => {
  const editor = (store.settings.general || {}).editor;
  const useEditor = mode !== 'default' && editor && fs.existsSync(editor);
  if (mode !== 'default' && !useEditor && editor) return { ok: false, error: 'Внешний редактор не найден — проверьте путь в Настройки → Общие' };
  try {
    const key = tabId + '|' + remote;
    let ent = extEdits.get(key);
    if (!ent || !fs.existsSync(ent.local)) {
      const sftp = await getSftp(tabId);
      const dir = path.join(app.getPath('temp'), 'apex-term-edit', uid());
      fs.mkdirSync(dir, { recursive: true });
      const local = path.join(dir, path.posix.basename(remote));
      await p(cb => sftp.fastGet(remote, local, cb));
      let last = fs.statSync(local).mtimeMs, timer = null, uploading = false, again = false;
      const upload = async () => {
        if (uploading) { again = true; return; }
        let st; try { st = fs.statSync(local); } catch { return; } // Word/Excel сохраняют через временный файл — ждём, пока появится
        if (st.mtimeMs === last) return;
        uploading = true;
        last = st.mtimeMs;
        // как в MobaXterm: спросить, заменить ли файл на сервере (Да / Да для всех / Автосохранение / Нет / Отмена)
        if (!extYesAll && !(store.settings.general || {}).extAutosave) {
          const ans = await askRenderer('ext-save', { name: path.posix.basename(remote), where: label || 'сервере' }, tabId);
          if (ans === 'all') extYesAll = true;
          else if (ans === 'auto') { } // программа сама запомнила «Автосохранение» в настройках
          else if (ans === 'cancel') { uploading = false; try { ent.watcher.close(); } catch { } extEdits.delete(key); send('toast', `Больше не слежу за ${path.posix.basename(remote)} — изменения на ПК на сервер не попадут`); return; }
          else if (ans !== 'yes') { uploading = false; send('toast', 'Файл на сервере не изменён'); return; }
        }
        try {
          const s2 = await getSftp(tabId); await p(cb => s2.fastPut(local, remote, cb));
          send('toast', `💾 Сохранено на сервер: ${path.posix.basename(remote)} · ${new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`);
          send('sftp:changed', tabId, path.posix.dirname(remote));
        } catch (e) { send('toast', `Не удалось сохранить ${path.posix.basename(remote)} на сервер: ${e.message} — сохраните файл ещё раз`); last = 0; }
        uploading = false; if (again) { again = false; upload(); }
      };
      // следим за папкой, а не за файлом: многие программы сохраняют через «записать копию и переименовать»
      const watcher = fs.watch(dir, () => { clearTimeout(timer); timer = setTimeout(upload, 700); });
      ent = { local, watcher };
      extEdits.set(key, ent);
      setTimeout(() => { try { watcher.close(); } catch { } extEdits.delete(key); }, 12 * 3600 * 1000);
    }
    if (useEditor) spawn(editor, [ent.local], { detached: true, stdio: 'ignore' }).unref();
    else { const err = await shell.openPath(ent.local); if (err) return { ok: false, error: 'Windows не смогла открыть файл: ' + err }; }
    return { ok: true, local: ent.local };
  } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('dialog:file', async (_e, title, filters) => { const r = await dialog.showOpenDialog(win, { title, filters, properties: ['openFile'] }); return r.canceled ? '' : r.filePaths[0]; });
ipcMain.handle('dialog:dir', async (_e, title) => { const r = await dialog.showOpenDialog(win, { title, properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? '' : r.filePaths[0]; });
ipcMain.handle('open:path', (_e, p2) => shell.openPath(p2));
ipcMain.handle('app:paths', () => ({ userData: app.getPath('userData'), logs: path.join(app.getPath('documents'), 'APEX Term', 'logs') }));

// ---------- меню сессий как в MobaXterm ----------
function sessionFromFileObj(x) {
  const { password, passphrase, keyData, id, sec, hidden, ...rest } = x;
  return { auth: 'password', keyPath: '', password: '', passphrase: '', color: '', note: '', ...rest, id: uid(), port: parseInt(rest.port, 10) || 22, user: rest.user || 'root', type: rest.type || 'ssh' };
}
ipcMain.handle('import:json', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Импорт сессий из файла', filters: [{ name: 'Сессии APEX Term', extensions: ['json'] }], properties: ['openFile'] });
  if (r.canceled) return { count: 0, store: publicStore() };
  try {
    const d = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
    const list = Array.isArray(d) ? d : (d.sessions || (d.host ? [d] : []));
    let count = 0;
    for (const x of list) {
      if (!x.host && !x.url) continue;
      if (store.sessions.some(s => s.host === x.host && s.port === (+x.port || 22) && s.user === x.user && (s.folder || '') === (x.folder || '') && s.name === x.name)) continue;
      const s = sessionFromFileObj(x); if (s.folder) addFolderPath(s.folder); store.sessions.push(s); count++;
    }
    for (const f of d.folders || []) addFolderPath(f);
    saveStore(store);
    return { count, store: publicStore() };
  } catch (e) { return { count: 0, error: 'Не удалось прочитать файл: ' + e.message, store: publicStore() }; }
});
ipcMain.handle('import:putty', async () => {
  if (process.platform !== 'win32') return { count: 0, error: 'PuTTY есть только в Windows', store: publicStore() };
  const out = await new Promise(res => { const p = spawn('reg', ['query', 'HKCU\\Software\\SimonTatham\\PuTTY\\Sessions', '/s'], { windowsHide: true }); let o = ''; p.stdout.on('data', d => o += d); p.on('close', () => res(o)); p.on('error', () => res('')); });
  const sessions = []; let cur = null;
  for (const line of out.split(/\r?\n/)) {
    const k = line.match(/\\Sessions\\(.+)$/); if (k) { cur = { name: decodeURIComponent(k[1].replace(/%(?![0-9A-F]{2})/gi, '%25')), host: '', port: 22, user: '' }; sessions.push(cur); continue; }
    const v = line.trim().match(/^(\S+)\s+REG_\w+\s+(.*)$/); if (!v || !cur) continue;
    if (v[1] === 'HostName') cur.host = v[2].trim(); if (v[1] === 'PortNumber') cur.port = parseInt(v[2], 16) || 22; if (v[1] === 'UserName') cur.user = v[2].trim(); if (v[1] === 'Protocol') cur.proto = v[2].trim();
  }
  let count = 0;
  for (const x of sessions) {
    if (!x.host || (x.proto && !/ssh|telnet/i.test(x.proto))) continue;
    let host = x.host, user = x.user; const at = host.lastIndexOf('@'); if (at > 0) { user = user || host.slice(0, at); host = host.slice(at + 1); }
    if (store.sessions.some(s => s.host === host && s.port === x.port)) continue;
    addFolderPath('PuTTY');
    store.sessions.push(sessionFromFileObj({ name: x.name, host, port: x.port, user: user || 'root', type: /telnet/i.test(x.proto || '') ? 'telnet' : 'ssh', folder: 'PuTTY' })); count++;
  }
  saveStore(store);
  return { count, found: sessions.length, store: publicStore() };
});
ipcMain.handle('session:exportOne', async (_e, id) => {
  const s = store.sessions.find(x => x.id === id); if (!s) return false;
  const r = await dialog.showSaveDialog(win, { title: 'Сохранить сессию в файл', defaultPath: `${(s.name || s.host).replace(/[\\/:*?"<>|]/g, '_')}.json` });
  if (r.canceled) return false;
  const { password, passphrase, sec, hidden, ...rest } = s;
  fs.writeFileSync(r.filePath, JSON.stringify({ sessions: [rest] }, null, 2));
  return true;
});
ipcMain.handle('export:html', async () => {
  const r = await dialog.showSaveDialog(win, { title: 'HTML-страница со списком сессий', defaultPath: 'APEX-Term-sessions.html' });
  if (r.canceled) return false;
  const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rows = store.sessions.slice().sort((a, b) => ((a.folder || '') + a.name).localeCompare((b.folder || '') + b.name, 'ru', { numeric: true }))
    .map(s => `<tr><td>${esc(s.folder)}</td><td><b>${esc(s.name)}</b></td><td>${esc((s.type || 'ssh').toUpperCase())}</td><td><code>${esc(s.type === 'browser' ? s.url : `${s.user}@${s.host}:${s.port}`)}</code></td><td>${esc(s.note)}</td></tr>`).join('\n');
  fs.writeFileSync(r.filePath, `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Сессии APEX Term</title><style>body{font:14px Segoe UI,sans-serif;background:#1e2430;color:#e9eef6;padding:24px}table{border-collapse:collapse;width:100%}td,th{padding:8px 10px;border-bottom:1px solid #3d4555;text-align:left}th{color:#4aa3ff}code{color:#7CFC9A}</style></head><body><h1>Сессии APEX Term</h1><p>${new Date().toLocaleString('ru')} · всего: ${store.sessions.length}</p><table><tr><th>Папка</th><th>Название</th><th>Тип</th><th>Адрес</th><th>Заметка</th></tr>${rows}</table></body></html>`);
  shell.openPath(r.filePath);
  return true;
});
ipcMain.handle('shortcut:create', (_e, id) => {
  const s = store.sessions.find(x => x.id === id);
  if (!s) return { ok: false, error: 'Сессия не найдена' };
  if (process.platform !== 'win32') return { ok: false, error: 'Ярлыки — только в Windows' };
  const file = path.join(app.getPath('desktop'), `${(s.name || s.host).replace(/[\\/:*?"<>|]/g, '_')}.lnk`);
  const ok = shell.writeShortcutLink(file, { target: process.execPath, args: `--session=${s.id}`, description: `APEX Term: ${s.name}`, icon: process.execPath, iconIndex: 0 });
  return ok ? { ok: true, path: file } : { ok: false, error: 'Не удалось создать ярлык' };
});
ipcMain.handle('sessions:clear', (_e, folder) => {
  const inside = f => folder === '' ? true : (f || '') === folder || (f || '').startsWith(folder + '/');
  const before = store.sessions.length;
  store.sessions = store.sessions.filter(s => !inside(s.folder));
  saveStore(store);
  return { removed: before - store.sessions.length, store: publicStore() };
});
// открыть сессию из ярлыка: APEX Term.exe --session=<id>
function sessionArg(argv) { const a = (argv || []).find(x => /^--session=/.test(x)); return a ? a.split('=')[1] : null; }
let pendingSession = sessionArg(process.argv);
app.on('second-instance', (_e, argv) => { const id = sessionArg(argv); if (id) send('open:session', id); });
ipcMain.handle('open:pending', () => { const id = pendingSession; pendingSession = null; return id; });

M14.init(m14ctx);
const m15ctx = {
  ipcMain, send, store: () => store, saveStore: s => saveStore(s), win: () => win, tray: () => tray, extraWins, tabOwner, conns,
  closeConn: id => { const c = conns.get(id); if (c) { stopMonitor(id); stopLog(id); try { c.client.end(); } catch { } try { c.kill && c.kill(); } catch { } try { c.jump && c.jump.end(); } catch { } conns.delete(id); } },
  hasMaster: () => hasMaster(), vaultLocked: () => vaultLocked(), lockVault: () => lockVault(),
  enc: t => enc(t), dec: v => dec(v), kdf: (p, s) => kdf(p, s), aesEnc: (k, t) => aesEnc(k, t), aesDec: (k, t) => aesDec(k, t),
  buildTransfer: () => buildTransfer(), applyTransfer: (d, m) => applyTransfer(d, m), publicStore: () => publicStore(), saveHooks,
  readLog: async () => M14.readLog(), backupNow: t => M14.backupNow('-' + t)
};
require('./main15').init(m15ctx);
require('./main19').init({ ipcMain, extraWins, tabOwner, openEdits: () => extEdits.size, getSftp: id => getSftp(id) });
// 1.5.17: уведомление и трей о новой версии, откат, проверка после установки, расписание
const m16ctx = { ...m15ctx, showWin: () => showWin(),
  setTrayUpdate: v => { trayUpd = v; try { if (tray) { tray.setToolTip(v ? `APEX Term — вышла версия ${v}` : 'APEX Term'); trayRebuild && trayRebuild(); } } catch { } } };
require('./main16').init(m16ctx);
require('./main18').init({ ...m15ctx, helloVerify: m => helloVerify(m), vaultOk: () => Date.now() < vaultOkUntil });
m14ctx.onUpdRun = (...a) => { try { m16ctx.onUpdRun && m16ctx.onUpdRun(...a); } catch { } };
