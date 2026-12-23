// APEX Term 1.5.37 — вкладка в отдельном окне (42) и сколько памяти занято (26)
'use strict';
const { app, BrowserWindow, shell, screen } = require('electron');
const path = require('path');

function init(ctx) {
  const { ipcMain } = ctx;
  // 42: открыть сервер в новом окне (на втором мониторе, если он есть)
  ipcMain.handle('win:openTab', (e, spec) => {
    if (!spec || typeof spec !== 'object') return { ok: false };
    const open = String(spec.session || ''), shellName = String(spec.shell || '');
    if (open && !/^[\w-]{1,80}$/.test(open)) return { ok: false };
    const parent = BrowserWindow.fromWebContents(e.sender);
    let bounds = { width: 1100, height: 720 };
    try {
      const displays = screen.getAllDisplays(), cur = parent ? screen.getDisplayMatching(parent.getBounds()) : screen.getPrimaryDisplay();
      const other = spec.otherMonitor && displays.find(d => d.id !== cur.id);
      const d = other || cur, wa = d.workArea;
      bounds = other ? { x: wa.x + 40, y: wa.y + 40, width: Math.min(1280, wa.width - 80), height: Math.min(800, wa.height - 80) }
        : { x: wa.x + Math.round(wa.width * 0.18), y: wa.y + Math.round(wa.height * 0.12), width: Math.min(1100, wa.width - 60), height: Math.min(720, wa.height - 60) };
    } catch { }
    const w = new BrowserWindow({
      ...bounds, minWidth: 700, minHeight: 450, backgroundColor: '#1e2430', title: 'APEX Term — окно 2',
      icon: path.join(__dirname, 'build', 'icon.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, webviewTag: true }
    });
    w.setMenu(null);
    const q = { child: '1' }; if (open) q.open = open; if (shellName) q.shell = shellName.slice(0, 40); if (spec.local) q.local = '1';
    w.loadFile(path.join(__dirname, 'src', 'index.html'), { query: q });
    w.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    w.webContents.on('will-navigate', ev => ev.preventDefault());
    ctx.extraWins.add(w);
    const wc = w.webContents;
    w.on('closed', () => {
      ctx.extraWins.delete(w);
      // закрыть подключения, которые жили в этом окне
      for (const [tabId, owner] of [...ctx.tabOwner]) if (owner === wc) { try { ipcMain.emit('ssh:close', { sender: null }, tabId); } catch { } ctx.tabOwner.delete(tabId); }
    });
    return { ok: true };
  });
  ipcMain.handle('win:isChild', e => { const w = BrowserWindow.fromWebContents(e.sender); return !!(w && ctx.extraWins.has(w)); });
  // 1.5.40: работает ли видеокарта (если нет — размытие «стекла» только тормозит)
  ipcMain.handle('gpu:status', () => { try { return app.getGPUFeatureStatus(); } catch { return {}; } });
  // 26: сколько памяти занимает программа (все процессы)
  ipcMain.handle('app:mem', () => {
    try { const kb = app.getAppMetrics().reduce((s, m) => s + ((m.memory && m.memory.workingSetSize) || 0), 0); return { ok: true, mb: Math.round(kb / 1024) }; }
    catch { return { ok: false }; }
  });
}
module.exports = { init };
