const { contextBridge, ipcRenderer, webUtils, clipboard } = require('electron');
// если сейф закрыт — программа попросит пароль сейфа и повторит действие
let vaultWait = null;
const askVault = () => vaultWait || (vaultWait = new Promise(res => {
  const h = e => { window.removeEventListener('apex-vault-result', h); vaultWait = null; res(!!(e && e.detail)); };
  window.addEventListener('apex-vault-result', h);
  window.dispatchEvent(new CustomEvent('apex-vault-needed'));
}));
let confWait = null;
const askConfirm = () => confWait || (confWait = new Promise(res => {
  const h = e => { window.removeEventListener('apex-vault-confirmed', h); confWait = null; res(!!(e && e.detail)); };
  window.addEventListener('apex-vault-confirmed', h);
  window.dispatchEvent(new CustomEvent('apex-vault-confirm'));
}));
let bgWait = null;
const askBg = () => bgWait || (bgWait = new Promise(res => {
  const h = e => { window.removeEventListener('apex-bg-confirmed', h); bgWait = null; res(!!(e && e.detail)); };
  window.addEventListener('apex-bg-confirmed', h);
  window.dispatchEvent(new CustomEvent('apex-bg-confirm'));
}));
const inv = (ch) => async (...a) => {
  try { return await ipcRenderer.invoke(ch, ...a); }
  catch (e) {
    if (/VAULT_CONFIRM/.test(String(e && e.message))) { if (await askConfirm()) return ipcRenderer.invoke(ch, ...a); throw new Error('Пароль не подтверждён'); }
    if (/BG_CONFIRM/.test(String(e && e.message))) { if (await askBg()) return ipcRenderer.invoke(ch, ...a); return { ok: false, canceled: true, error: 'Не подтверждено' }; }
    if (/VAULT_LOCKED/.test(String(e && e.message))) { if (await askVault()) return ipcRenderer.invoke(ch, ...a); throw new Error('Сейф закрыт — действие отменено'); }
    throw e;
  }
};
const on = (ch) => (fn) => ipcRenderer.on(ch, (_e, ...a) => fn(...a));

contextBridge.exposeInMainWorld('api', {
  vaultState: inv('vault:state'),
  // 1.5
  winLook: inv('win:look'), flash: () => ipcRenderer.send('app:flash'),
  totpSet: inv('totp:set'), totpCodes: inv('totp:codes'),
  netPingSeries: inv('net:pingSeries'), netTrace: inv('net:trace'), netCheckHost: inv('net:checkhost'),
  syncGet: inv('sync:get'), syncPickDir: inv('sync:pickDir'), syncSetup: inv('sync:setup'), syncOff: inv('sync:off'), syncNow: inv('sync:now'), syncPull: inv('sync:pull'), syncSkip: inv('sync:skip'),
  onSyncAvailable: on('sync:available'), onSyncState: on('sync:state'),
  reportBuild: inv('report:build'), reportSave: inv('report:save'), reportIssue: inv('report:issue'),
  rdpTab: inv('rdp:tab'), rdpPlace: (id, r, v) => ipcRenderer.send('rdp:place', id, r, v), rdpClose: id => ipcRenderer.send('rdp:close', id), onRdpClosed: on('rdp:closed'), appUninstall: inv('app:uninstall'), vaultSessionSecret: inv('vault:sessionSecret'),
  srvExec: inv('srv:exec'), statusCheck: inv('status:check'), whois: inv('tool:whois'), dnsbl: inv('tool:dnsbl'), sslCheck: inv('tool:ssl'),
  iconsList: inv('icons:list'), iconsAdd: inv('icons:add'), iconsRemove: inv('icons:remove'),
  backupList: inv('backup:list'), backupNow: inv('backup:now'), backupRestore: inv('backup:restore'), backupOpen: inv('backup:open'),
  logRead: inv('log:read'), logOpen: inv('log:open'), logClear: inv('log:clear'), logError: (w, t) => ipcRenderer.send('log:error', w, t),
  selfTest: inv('selftest:run'),
  importWinscp: inv('import:winscp'), importSecureCrt: inv('import:securecrt'), importSshConfig: inv('import:sshconfig'), importCsv: inv('import:csv'), exportCsv: inv('export:csv'),
  vaultList: inv('vault:list'), vaultSave: inv('vault:save'), vaultDelete: inv('vault:delete'), vaultReveal: inv('vault:reveal'), vaultCopy: inv('vault:copy'),
  capture: inv('capture:rect'), sftpChmod: inv('sftp:chmod'), sftpReadB64: inv('sftp:readB64'),
  wslList: inv('wsl:list'), serialList: inv('serial:list'), vnc: inv('vnc:open'), sessSpawn: inv('session:spawn'), fsOpen: inv('fs:open'),
  updDownload: inv('update:download'), updRun: inv('update:run'),
  updNotify: inv('update:notify'), updVersions: inv('update:versions'), updHealthy: inv('update:healthy'), updIdle: inv('update:idle'),
  onUpdFocus: on('update:focus'), onUpdRollback: on('update:rollbackNow'),
  monActive: (ids, pause) => ipcRenderer.send('mon:active', ids, pause), monRestart: () => ipcRenderer.send('mon:restart'),
  onGameOpen: on('game:open'),
  getStore: inv('store:get'),
  saveSession: inv('session:save'),
  deleteSession: inv('session:delete'),
  moveSession: inv('session:move'),
  addFolder: inv('folder:add'),
  renameFolder: inv('folder:rename'),
  deleteFolder: inv('folder:delete'),
  saveSettings: inv('settings:save'),
  winOpenTab: inv('win:openTab'), winIsChild: inv('win:isChild'), appMem: inv('app:mem'), gpuStatus: inv('gpu:status'),
  bgList: inv('bgstore:list'), bgRead: inv('bgstore:read'), bgDownload: inv('bgstore:download'), bgDownloadVideo: inv('bgstore:downloadVideo'), bgImport: inv('bgstore:import'), bgMeta: inv('bgstore:meta'),
  bgOpenFolder: inv('bgstore:openFolder'), bgDelete: inv('bgstore:delete'), bgDeleteKind: inv('bgstore:deleteKind'),
  bgConfirm: inv('bgstore:confirm'), bgConfirmVault: inv('bgstore:confirmVault'), bgConfirmPlain: inv('bgstore:confirmPlain'),
  onBgProgress: fn => ipcRenderer.on('bgstore:progress', (_e, d) => fn(d)),
  pickKey: inv('dialog:key'),
  importMoba: inv('import:moba'),
  exportJson: inv('export:json'),
  forgetHost: inv('knownhost:forget'),

  unlock: inv('master:unlock'),
  setMaster: inv('master:set'),
  removeMaster: inv('master:remove'),
  recoveryNew: inv('recovery:new'), recoveryUse: inv('recovery:use'), vaultReset: inv('vault:reset'),
  lock: inv('master:lock'),

  connect: inv('ssh:connect'),
  telnet: inv('telnet:connect'),
  rdp: inv('rdp:open'),
  tunnelList: inv('tunnel:list'),
  tunnelSave: inv('tunnel:save'),
  tunnelDelete: inv('tunnel:delete'),
  tunnelStart: inv('tunnel:start'),
  tunnelStop: inv('tunnel:stop'),
  onTunnels: on('tunnel:update'),
  appInfo: inv('app:info'),
  keygen: inv('tool:keygen'),
  saveKey: inv('tool:saveKey'),
  portCheck: inv('tool:port'),
  checkUpdate: inv('update:check'),
  installUpdate: inv('update:install'),
  updPrecheck: inv('upd:precheck'),
  migTransfer: inv('mig:transfer'), migResolve: inv('mig:resolve'), migShowDir: inv('mig:showDir'),
  onMigProgress: cb => ipcRenderer.on('mig:progress', (_e, p) => cb(p)),
  onUpdProgress: on('update:progress'),
  openUrl: inv('open:url'),
  onMinimize: on('win:minimize'),
  cwd: inv('ssh:cwd'),
  importJson: inv('import:json'),
  importPutty: inv('import:putty'),
  exportOne: inv('session:exportOne'),
  exportHtml: inv('export:html'),
  shortcut: inv('shortcut:create'),
  clearSessions: inv('sessions:clear'),
  openPending: inv('open:pending'),
  onOpenSession: on('open:session'),
  installKey: inv('ssh:installKey'),
  localShells: inv('local:shells'),
  localSpawn: inv('local:spawn'),
  transferExport: inv('transfer:export'),
  transferImport: inv('transfer:import'),
  helloEnable: inv('hello:enable'),
  helloDisable: inv('hello:disable'),
  helloUnlock: inv('hello:unlock'),
  helloStatus: inv('hello:status'), autoVaultStatus: inv('autovault:status'), autoVaultEnable: inv('autovault:enable'), autoVaultDisable: inv('autovault:disable'), autoVaultTry: inv('autovault:try'), vaultConfirm: inv('vault:confirm'), vaultGate: inv('vault:gate'), vaultClosed: inv('vault:closed'), onVaultOpened: on('vault:opened'),
  toolPing: inv('tool:ping'),
  toolTrace: inv('tool:trace'),
  toolDns: inv('tool:dns'),
  toolScan: inv('tool:scan'),
  toolMyIp: inv('tool:myip'),
  toolSystem: inv('tool:system'),
  onToolOut: on('tool:out'),
  localOpenFile: inv('local:openFile'),
  localSaveFile: inv('local:saveFile'),
  sftpOpenExternal: inv('sftp:openExternal'), bookmarksSet: inv('bookmarks:set'), notesGet: inv('notes:get'), notesSet: inv('notes:set'), notesDue: inv('notes:due'), onSftpChanged: on('sftp:changed'),
  pickFile: inv('dialog:file'),
  pickDir: inv('dialog:dir'),
  openPath: inv('open:path'),
  appPaths: inv('app:paths'),
  onAsk: on('ask'),
  askReply: (id, v) => ipcRenderer.send('ask:reply', id, v),
  onToast: on('toast'),
  onLocked: on('app:locked'),
  onPopup: on('popup:show'),
  winPrefs: () => ipcRenderer.send('win:prefs'),
  traySet: (v) => ipcRenderer.send('tray:set', v),
  hotkeyUpdate: () => ipcRenderer.send('hotkey:update'),
  write: (id, d) => ipcRenderer.send('ssh:write', id, d),
  resize: (id, c, r) => ipcRenderer.send('ssh:resize', id, c, r),
  close: (id) => ipcRenderer.send('ssh:close', id),
  onData: on('ssh:data'),
  onClosed: on('ssh:closed'),
  onNotice: on('ssh:notice'),

  monToggle: (v) => ipcRenderer.send('mon:toggle', v),
  onMon: on('mon:data'),

  sftpList: inv('sftp:list'),
  sftpDownload: inv('sftp:download'),
  sftpUpload: inv('sftp:upload'),
  sftpMkdir: inv('sftp:mkdir'),
  sftpRename: inv('sftp:rename'),
  sftpDelete: inv('sftp:delete'),
  sftpRead: inv('sftp:readText'),
  sftpWrite: inv('sftp:writeText'),
  onProgress: on('sftp:progress'),
  clipRead: () => clipboard.readText(),
  clipWrite: (t) => clipboard.writeText(t),
  pathForFile: (f) => webUtils.getPathForFile(f)
});
