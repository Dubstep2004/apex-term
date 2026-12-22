// APEX Term 1.5.17 — обновления: уведомление Windows и пункт в трее, откат на прошлую версию,
// проверка новой версии после установки (если не запускается — возврат на прошлую),
// запасная проверка версии через jsDelivr, установка по расписанию (ночью / когда компьютер простаивает).
'use strict';
const { app, Notification, powerMonitor, dialog, net: enet } = require('electron');
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');

const REPO = 'Dubstep2004/apex-term';
const DL = v => `https://github.com/${REPO}/releases/download/v${v}/APEX-Term-Setup-${v}.exe`;
const cmpVer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) ? 1 : -1; } return 0; };

function init(ctx) {
  const { ipcMain } = ctx;
  const store = () => ctx.store();
  const set = () => store().settings;
  const save = () => ctx.saveStore(store());

  // ===== 3. уведомление Windows и пункт в трее =====
  let notified = '';
  ipcMain.handle('update:notify', (_e, ver) => {
    ctx.setTrayUpdate(ver || null);
    if (!ver || notified === ver) return { ok: true };
    notified = ver;
    const w = ctx.win();
    const away = !w || w.isDestroyed() || !w.isVisible() || w.isMinimized() || !w.isFocused();
    if (!away) return { ok: true, shown: false };
    try { w && !w.isDestroyed() && w.flashFrame(true); } catch { }
    try {
      if (Notification.isSupported()) {
        const n = new Notification({ title: `Вышла APEX Term ${ver}`, body: 'Нажмите, чтобы посмотреть, что нового, и обновиться.', icon: path.join(__dirname, 'build', 'icon.png') });
        n.on('click', () => { ctx.showWin(); ctx.send('update:focus'); });
        n.show();
      }
    } catch { }
    return { ok: true, shown: true };
  });

  // ===== 6. запасная проверка версии, если GitHub не отвечает =====
  ipcMain.handle('update:checkMirror', () => mirrorCheck());
}
async function mirrorCheck() {
  {
    try {
      const r = await enet.fetch(`https://cdn.jsdelivr.net/gh/${REPO}@main/package.json`, { headers: { 'User-Agent': 'APEX-Term' }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) return { ok: false, error: 'Зеркало ответило ' + r.status };
      const v = String((await r.json()).version || '');
      if (!/^\d+\.\d+\.\d+$/.test(v)) return { ok: false, error: 'Зеркало вернуло непонятную версию' };
      return { ok: true, latest: v, url: DL(v), size: 0, digest: '', page: `https://github.com/${REPO}/releases/tag/v${v}`, notes: '', fallback: true, mirror: true };
    } catch (e) { return { ok: false, error: 'Нет связи ни с GitHub, ни с зеркалом' }; }
  }
}
function init2(ctx) {
  const { ipcMain } = ctx;
  const store = () => ctx.store();
  const set = () => store().settings;
  const save = () => ctx.saveStore(store());

  // ===== 4. откат: список прошлых версий =====
  ipcMain.handle('update:versions', async () => {
    try {
      const r = await enet.fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { headers: { 'User-Agent': 'APEX-Term' }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) return { ok: false, error: 'GitHub ответил ' + r.status };
      const cur = app.getVersion();
      const list = (await r.json()).filter(x => !x.draft && !x.prerelease).map(x => {
        const v = String(x.tag_name || '').replace(/^v/, '');
        const exe = (x.assets || []).find(a => /^APEX-Term-Setup-[\d.]+\.exe$/i.test(a.name));
        return exe ? { v, url: exe.browser_download_url, size: exe.size, digest: exe.digest || '', date: (x.published_at || '').slice(0, 10), title: String(x.name || '') } : null;
      }).filter(x => x && cmpVer(x.v, cur) < 0);
      return { ok: true, list, current: cur };
    } catch (e) { return { ok: false, error: 'Нет связи с GitHub' }; }
  });

  // ===== 10. проверка новой версии после установки =====
  // Перед установкой запоминаем, с какой версии обновляемся. Новая версия должна сообщить «я запустилась
  // нормально» (renderer зовёт update:healthy через 20 с после старта). Если она 3 раза подряд не дошла
  // до этого или окно программы падает — предлагаем вернуть прошлую версию одним нажатием.
  ctx.onUpdRun = (file, mode) => {
    const to = (path.basename(file).match(/(\d+\.\d+\.\d+)/) || [])[1];
    if (!to) return;
    set().updGuard = { from: app.getVersion(), to, at: Date.now(), starts: 0, crashes: 0, mode };
    save();
  };
  let healthy = false;
  const guard = () => set().updGuard;
  const offerRollback = async why => {
    const g = guard(); if (!g || g.offered) return;
    g.offered = true; save();
    const w = ctx.win();
    const r = await dialog.showMessageBox(w && !w.isDestroyed() ? w : null, {
      type: 'warning', title: 'APEX Term', noLink: true, defaultId: 0, cancelId: 1,
      message: `Новая версия ${g.to} работает с ошибками`,
      detail: `${why}\n\nВернуть прошлую версию ${g.from}? Сессии и настройки сохранятся.`,
      buttons: [`Вернуть ${g.from}`, 'Оставить новую']
    });
    if (r.response === 0) ctx.send('update:rollbackNow', g.from);
    else { delete set().updGuard; save(); }
  };
  app.whenReady().then(() => setImmediate(() => {
    try {
      const g = guard(); if (!g) return;
      const cur = app.getVersion();
      if (cur !== g.to) { if (cmpVer(cur, g.to) < 0 && Date.now() - g.at > 10 * 60000) { delete set().updGuard; save(); } return; } // установка не прошла — осталась старая версия
      g.starts = (g.starts || 0) + 1; save();
      if (g.starts >= 3) setTimeout(() => offerRollback('Она уже 3 раза запускалась и не смогла нормально открыться.'), 4000);
    } catch { }
  }));
  ipcMain.handle('update:healthy', () => { healthy = true; const g = guard(); if (g && app.getVersion() === g.to) { delete set().updGuard; save(); } return { ok: true }; });
  app.on('render-process-gone', (_e, wc, d) => {
    try {
      const g = guard(); if (!g || healthy || app.getVersion() !== g.to || (d && d.reason === 'clean-exit')) return;
      g.crashes = (g.crashes || 0) + 1; save();
      offerRollback('Окно программы закрылось с ошибкой сразу после обновления.');
    } catch { }
  });

  // ===== 7. установка по расписанию =====
  ipcMain.handle('update:idle', () => { try { return { idle: powerMonitor.getSystemIdleTime(), hour: new Date().getHours() }; } catch { return { idle: 0, hour: new Date().getHours() }; } });
}

const _init1 = init;
module.exports = { init: ctx => { _init1(ctx); init2(ctx); }, cmpVer, mirrorCheck };
