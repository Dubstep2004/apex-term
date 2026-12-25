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

  // 1.5.42: проверка перед обновлением — место на диске, версия Windows, антивирус, файлы «Открыть на ПК», права, доступ к GitHub
  ipcMain.handle('upd:precheck', async (_e, info) => {
    const fs = require('fs'), os = require('os'), { net } = require('electron');
    const size = Math.max(0, +(info && info.size) || 0), url = String((info && info.url) || '');
    const out = [];
    const GB = b => (b / 1073741824).toFixed(b < 10737418240 ? 1 : 0).replace('.', ',') + ' ГБ', MBs = b => b >= 1073741824 ? GB(b) : Math.round(b / 1048576) + ' МБ';
    // место: установщик в папке userData/updates + распаковка в папку программы
    try {
      const need = Math.max(size * 3, 400 * 1048576);
      const tmp = await fs.promises.statfs(app.getPath('userData'));
      const free = tmp.bavail * tmp.bsize;
      out.push({ id: 'disk', st: free < need ? 'bad' : 'ok', text: free < need ? `Мало места на диске: свободно ${GB(free)}, нужно ${MBs(need)}` : `Место на диске: свободно ${GB(free)}, нужно ${MBs(need)}`, fix: free < need ? 'Освободи место (Корзина, папка «Загрузки», Очистка диска) и нажми «Проверить снова»' : '' });
    } catch { out.push({ id: 'disk', st: 'ok', text: 'Место на диске: не удалось узнать, пропускаю' }); }
    // версия Windows: Electron 33 работает на Windows 10 и 11
    if (process.platform === 'win32') {
      const [maj, , build] = os.release().split('.').map(Number);
      const okWin = maj >= 10;
      const name = !okWin ? `Windows ${os.release()}` : (build >= 22000 ? 'Windows 11' : 'Windows 10') + ` (сборка ${build})`;
      out.push({ id: 'os', st: okWin ? 'ok' : 'bad', text: okWin ? `Версия Windows: ${name} — подходит` : `${name} не поддерживается — нужна Windows 10 или 11`, fix: okWin ? '' : 'Новая версия на этой Windows не запустится — оставайся на текущей' });
    } else out.push({ id: 'os', st: 'ok', text: `Система: ${os.type()} ${os.release()}` });
    // антивирус (Центр безопасности Windows)
    if (process.platform === 'win32') {
      const names = await new Promise(res => {
        try {
          require('child_process').execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct | Select-Object -ExpandProperty displayName'],
            { timeout: 5000, windowsHide: true }, (err, so) => res(err ? null : String(so || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean)));
        } catch { res(null); }
      });
      const other = (names || []).filter(n => !/defender|защитник/i.test(n));
      out.push({ id: 'av', st: other.length ? 'warn' : 'ok', text: names == null ? 'Антивирус: не удалось узнать' : other.length ? `Антивирус: ${other.join(', ')} — может задержать установщик` : `Антивирус: ${names[0] || 'Защитник Windows'} — не мешает`, fix: other.length ? 'Если установка не начнётся — разреши файл APEX-Term-Setup в антивирусе' : '' });
    }
    // файлы, открытые через «Открыть на ПК»
    const edits = ctx.openEdits ? ctx.openEdits() : 0;
    out.push({ id: 'edits', st: edits ? 'warn' : 'ok', text: edits ? `Открыто файлов через «Открыть на ПК»: ${edits}` : 'Файлы «Открыть на ПК»: открытых нет', fix: edits ? 'Сохрани их в редакторе и дождись «Загружено на сервер» — после перезапуска изменения уже не отправятся' : '' });
    // права: можно ли писать в TEMP и в папку программы
    try {
      const t = path.join(app.getPath('temp'), `apex-wr-${process.pid}.tmp`); fs.writeFileSync(t, '1'); fs.unlinkSync(t);
      let instOk = true; try { fs.accessSync(path.dirname(process.execPath), fs.constants.W_OK); } catch { instOk = false; }
      out.push({ id: 'perm', st: instOk ? 'ok' : 'warn', text: instOk ? 'Права: можно записывать в папку программы' : 'Права: папка программы только для администратора', fix: instOk ? '' : 'Windows спросит разрешение администратора — нажми «Да»' });
    } catch { out.push({ id: 'perm', st: 'bad', text: 'Права: нельзя записать во временную папку', fix: 'Проверь, что диск не переполнен и папка TEMP доступна' }); }
    // доступ к GitHub
    if (/^https:\/\//.test(url)) {
      const ok = await new Promise(res => {
        const to = setTimeout(() => res(false), 8000);
        net.fetch(url, { method: 'HEAD', redirect: 'follow' }).then(r => { clearTimeout(to); res(r.ok || r.status === 302); }).catch(() => { clearTimeout(to); res(false); });
      });
      out.push({ id: 'net', st: ok ? 'ok' : 'warn', text: ok ? 'GitHub: доступен' : 'GitHub: не отвечает', fix: ok ? '' : 'Проверь интернет или VPN — без этого установщик не скачается' });
    }
    return { ok: true, items: out };
  });

  // 1.5.53: переезд VPN — архив со старого сервера → копия на ПК → новый сервер
  ipcMain.handle('mig:transfer', async (e, srcTab, dstTab, remote, name) => {
    const fs = require('fs'), os = require('os');
    try {
      if (!ctx.getSftp) throw new Error('SFTP недоступен');
      if (!/^\/tmp\/apex-mig[\w.-]*\.tgz$/.test(String(remote))) throw new Error('Неверный путь архива');
      const dir = path.join(app.getPath('documents'), 'APEX Term', 'Переезд');
      fs.mkdirSync(dir, { recursive: true });
      const local = path.join(dir, String(name || 'vpn-backup.tgz').replace(/[^\w.-]+/g, '_'));
      const send = (stage, done, total) => { try { e.sender.send('mig:progress', { stage, done, total }); } catch { } };
      const a = await ctx.getSftp(srcTab);
      await new Promise((res, rej) => a.fastGet(remote, local, { step: (t, _c, tot) => send('get', t, tot) }, er => er ? rej(er) : res()));
      const b = await ctx.getSftp(dstTab);
      await new Promise((res, rej) => b.fastPut(local, remote, { step: (t, _c, tot) => send('put', t, tot) }, er => er ? rej(er) : res()));
      const sha = require('crypto').createHash('sha256').update(fs.readFileSync(local)).digest('hex');
      return { ok: true, local, size: fs.statSync(local).size, sha };
    } catch (er) { return { ok: false, error: er.message || String(er) }; }
  });
  ipcMain.handle('mig:resolve', async (_e, names) => {
    const { Resolver } = require('dns').promises; const r = new Resolver(); r.setServers(['1.1.1.1', '8.8.8.8']);
    const out = {};
    for (const n of (Array.isArray(names) ? names : []).slice(0, 20)) {
      if (!/^[a-z0-9.-]+\.[a-z0-9-]{2,}$/i.test(n)) { out[n] = []; continue; }
      try { out[n] = await r.resolve4(n); } catch { out[n] = []; }
    }
    return out;
  });
  ipcMain.handle('mig:showDir', async () => { const { shell } = require('electron'); const d = path.join(app.getPath('documents'), 'APEX Term', 'Переезд'); require('fs').mkdirSync(d, { recursive: true }); shell.openPath(d); return true; });
}
module.exports = { init };
