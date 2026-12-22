// APEX Term 1.5.31 — хранилище фонов: оригиналы 4K (скачиваются по одному), свои фоны,
// шифрование (ключ привязан к учётной записи Windows), Windows Hello для папки и удаления.
'use strict';
const { app, dialog, shell, safeStorage, net: enet } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');

// оригиналы лежат в репозитории зашифрованными (.apexbg) — по прямой ссылке картинку не открыть
const SRC = n => [
  `https://raw.githubusercontent.com/Dubstep2004/apex-term/main/bg4k/${n}.apexbg`,
  `https://cdn.jsdelivr.net/gh/Dubstep2004/apex-term@main/bg4k/${n}.apexbg`,
  `https://ghfast.top/https://raw.githubusercontent.com/Dubstep2004/apex-term/main/bg4k/${n}.apexbg`,
];
const KP = {"a":"7a3bb35350ac22bef2fd030c622c2276f8fa35ea6fc2451d377174147f489beb","b":"f0275ad2d70dd17b58aee7c011b085f05a6597b25a87141739edac82facf33f2"};
const kNet = () => { const a = Buffer.from(KP.a, 'hex'), b = Buffer.from(KP.b, 'hex'); for (let i = 0; i < 32; i++) a[i] ^= b[i]; return a; };
const MAGIC = Buffer.from('APXB');
const seal = (key, data) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv); const ct = Buffer.concat([c.update(data), c.final()]); return Buffer.concat([MAGIC, Buffer.from([1]), iv, c.getAuthTag(), ct]); };
const open = (key, buf) => {
  if (buf.length < 33 || !buf.subarray(0, 4).equals(MAGIC) || buf[4] !== 1) throw new Error('Это не файл фона APEX Term');
  const d = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(5, 17)); d.setAuthTag(buf.subarray(17, 33));
  return Buffer.concat([d.update(buf.subarray(33)), d.final()]);
};
const ID_RE = /^(\d\d|u-[a-z0-9]{6,20}|v(720|1080|2160)-(30|60)-\d\d)$/;
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.bmp': 'image/bmp', '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm' };
// живые фоны (видео) — ветка media, тоже зашифрованы
const VSRC = (k, n) => [
  `https://raw.githubusercontent.com/Dubstep2004/apex-term/media/live/${k}/${n}.apexbg`,
  `https://ghfast.top/https://raw.githubusercontent.com/Dubstep2004/apex-term/media/live/${k}/${n}.apexbg`,
];
const EXT = Object.fromEntries(Object.entries(MIME).map(([e, m]) => [m, e === '.jpeg' ? '.jpg' : e]));

function init(ctx) {
  const { ipcMain } = ctx;
  const st = () => { const s = ctx.store(); if (!s.bgStore || typeof s.bgStore !== 'object') s.bgStore = { items: {} }; if (!s.bgStore.items) s.bgStore.items = {}; return s.bgStore; };
  const save = () => ctx.saveStore(ctx.store());
  const dir = () => { const d = path.join(app.getPath('userData'), 'backgrounds'); fs.mkdirSync(d, { recursive: true }); return d; };
  const file = id => path.join(dir(), id + '.apexbg');
  const ok = id => typeof id === 'string' && ID_RE.test(id);

  // локальный ключ: случайный, хранится зашифрованным средствами Windows (DPAPI) для этой учётной записи
  let kLoc = null;
  const localKey = () => {
    if (kLoc) return kLoc;
    const b = st();
    if (b.key) {
      try { kLoc = Buffer.from(safeStorage.decryptString(Buffer.from(b.key, 'base64')), 'hex'); if (kLoc.length === 32) return kLoc; } catch { }
      throw new Error('Хранилище фонов зашифровано другой учётной записью Windows — на этом ПК его не открыть');
    }
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Шифрование Windows недоступно');
    kLoc = crypto.randomBytes(32);
    b.key = safeStorage.encryptString(kLoc.toString('hex')).toString('base64'); save();
    return kLoc;
  };

  // Windows Hello (или пароль сейфа, если Hello не настроен) — на 5 минут
  let okUntil = 0;
  const gate = () => { if (Date.now() > okUntil) throw new Error('BG_CONFIRM'); };
  ipcMain.handle('bgstore:confirm', async () => {
    if (Date.now() < okUntil) return { ok: true };
    const v = await ctx.helloVerify('APEX Term: действия с хранилищем фонов');
    if (v.ok) { okUntil = Date.now() + 5 * 60000; return { ok: true }; }
    if (v.na) return { ok: false, na: true, vault: ctx.hasMaster(), error: v.error };
    return v;
  });
  // запасной путь: Windows Hello не настроен — подтверждение паролем сейфа (проверяется в main.js)
  ipcMain.handle('bgstore:confirmVault', () => { if (ctx.hasMaster() && ctx.vaultOk()) { okUntil = Date.now() + 5 * 60000; return { ok: true }; } return { ok: false, error: 'Нужен пароль сейфа' }; });
  // ни Hello, ни сейфа: системное окно подтверждения
  ipcMain.handle('bgstore:confirmPlain', async (_e, what) => {
    if (ctx.hasMaster()) return { ok: false, error: 'Подтвердите паролем сейфа' };
    const r = await dialog.showMessageBox(ctx.win(), { type: 'warning', buttons: ['Да', 'Отмена'], defaultId: 1, cancelId: 1, title: 'APEX Term', message: String(what || 'Подтвердите действие с хранилищем фонов'), detail: 'Windows Hello на этом ПК не настроен, поэтому спрашиваю так. Настроить: Параметры Windows → Учётные записи → Варианты входа.' });
    if (r.response === 0) { okUntil = Date.now() + 60000; return { ok: true }; }
    return { ok: false, error: 'Отменено' };
  });

  const list = () => {
    const b = st(), items = []; let pruned = false;
    for (const [id, m] of Object.entries(b.items)) {
      let size = 0; try { size = fs.statSync(file(id)).size; } catch { delete b.items[id]; pruned = true; continue; }
      items.push({ id, ...m, fsize: size });
    }
    if (items.length !== Object.keys(b.items).length || pruned) save();
    return { ok: true, items, total: items.reduce((a, x) => a + x.fsize, 0), dir: dir(), encrypted: true };
  };
  ipcMain.handle('bgstore:list', () => { try { return list(); } catch (e) { return { ok: false, error: e.message, items: [] }; } });

  ipcMain.handle('bgstore:read', (_e, id) => {
    if (!ok(id)) throw new Error('Неверный фон');
    const m = st().items[id]; if (!m) return null;
    try { return { data: open(localKey(), fs.readFileSync(file(id))), mime: m.mime || 'image/jpeg' }; } catch (e) { return { error: e.message }; }
  });

  // скачать оригинал 4K: проверка (AES-GCM) и перешифровка локальным ключом
  const inflight = new Map();
  const fetchSeal = (e, id, urls, check, meta) => {
    if (inflight.has(id)) return inflight.get(id);
    const p = (async () => {
      let last = 'нет связи';
      for (const url of urls) {
        try {
          // обрыв по «тишине»: если 45 секунд не пришло ни байта — пробуем следующую ссылку (медленный интернет не мешает докачать)
          const ac = new AbortController(); let idle = setTimeout(() => ac.abort(), 45000); const poke = () => { clearTimeout(idle); idle = setTimeout(() => ac.abort(), 45000); };
          const r = await enet.fetch(url, { headers: { 'User-Agent': 'APEX-Term' }, signal: ac.signal }).finally(poke);
          if (!r.ok) { last = 'сервер ответил ' + r.status; continue; }
          const total = +r.headers.get('content-length') || 0, parts = []; let got = 0, tick = 0;
          const rd = r.body.getReader();
          for (;;) { const { done, value } = await rd.read(); poke(); if (done) { clearTimeout(idle); break; } parts.push(Buffer.from(value)); got += value.length; if (Date.now() - tick > 150) { tick = Date.now(); try { e.sender.send('bgstore:progress', { id, got, total }); } catch { } } }
          const plain = open(kNet(), Buffer.concat(parts));
          if (!check(plain)) throw new Error('файл повреждён');
          fs.writeFileSync(file(id), seal(localKey(), plain));
          st().items[id] = { ...meta, size: plain.length, date: Date.now() }; save();
          try { e.sender.send('bgstore:progress', { id, got: total || got, total: total || got, done: true }); } catch { }
          return { ok: true, size: plain.length };
        } catch (er) { last = /Хранилище|Шифрование/.test(er.message) ? er.message : (er.name === 'AbortError' || er.name === 'TimeoutError' ? 'связь пропала' : er.message); if (/Хранилище|Шифрование/.test(er.message)) break; }
      }
      return { ok: false, error: 'Не удалось скачать: ' + last };
    })().finally(() => inflight.delete(id));
    inflight.set(id, p); return p;
  };
  ipcMain.handle('bgstore:download', (e, id, name) => {
    if (!/^\d\d$/.test(id) || +id < 1 || +id > 50) throw new Error('Неверный фон');
    return fetchSeal(e, id, SRC(id), b => b[0] === 0xff && b[1] === 0xd8, { kind: 'orig', name: String(name || id).slice(0, 80), mime: 'image/jpeg', w: 3840, h: 2160 });
  });
  // живое видео: качество 720/1080/2160 и 30/60 кадров
  ipcMain.handle('bgstore:downloadVideo', (e, n, q, fps, name) => {
    n = String(n); q = String(q); fps = String(fps);
    if (!/^\d\d$/.test(n) || +n < 1 || +n > 50 || !/^(720|1080|2160)$/.test(q) || !/^(30|60)$/.test(fps)) throw new Error('Неверное видео');
    const id = `v${q}-${fps}-${n}`, k = `${q}-${fps}`;
    return fetchSeal(e, id, VSRC(k, n), b => b.length > 12 && b.subarray(4, 8).toString() === 'ftyp', { kind: 'video', bg: n, q: +q, fps: +fps, name: String(name || n).slice(0, 80), mime: 'video/mp4', w: { 720: 1280, 1080: 1920, 2160: 3840 }[q], h: +q }).then(r => r && r.ok ? { ...r, id } : r);
  });

  // свой фон: копия в хранилище (зашифрованная) — не слетит, если исходник переместить или удалить
  ipcMain.handle('bgstore:import', (_e, p) => {
    p = String(p || '').replace(/^file:\/+/, process.platform === 'win32' ? '' : '/');
    try { p = decodeURIComponent(p); } catch { }
    const ext = path.extname(p).toLowerCase();
    if (!MIME[ext]) return { ok: false, error: 'Нужна картинка (JPG, PNG, WEBP, BMP, GIF) или видео (MP4, WEBM)' };
    let data; try { data = fs.readFileSync(p); } catch { return { ok: false, error: 'Файл не найден' }; }
    const isVid = /^video\//.test(MIME[ext]);
    if (data.length > (isVid ? 300 : 60) * 1048576) return { ok: false, error: isVid ? 'Видео больше 300 МБ' : 'Картинка больше 60 МБ' };
    const id = 'u-' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
    try { fs.writeFileSync(file(id), seal(localKey(), data)); } catch (e) { return { ok: false, error: e.message }; }
    st().items[id] = { kind: isVid ? 'ownvideo' : 'own', name: path.basename(p).slice(0, 80), mime: MIME[ext], size: data.length, date: Date.now() }; save();
    return { ok: true, id };
  });
  ipcMain.handle('bgstore:meta', (_e, id, m) => {
    const it = ok(id) && st().items[id]; if (!it || !m) return false;
    if (+m.w > 0 && +m.w < 100000) it.w = Math.round(+m.w); if (+m.h > 0 && +m.h < 100000) it.h = Math.round(+m.h);
    if (typeof m.thumb === 'string' && m.thumb.startsWith('data:image/') && m.thumb.length < 120000) it.thumb = m.thumb;
    save(); return true;
  });

  // ---- только после Windows Hello ----
  ipcMain.handle('bgstore:openFolder', async (_e, id) => { gate(); if (ok(id) && fs.existsSync(file(id))) shell.showItemInFolder(file(id)); else await shell.openPath(dir()); return { ok: true }; });
  const del = id => { try { fs.unlinkSync(file(id)); } catch { } delete st().items[id]; };
  ipcMain.handle('bgstore:delete', (_e, id) => { gate(); if (!ok(id)) return { ok: false }; del(id); save(); return { ok: true }; });
  ipcMain.handle('bgstore:deleteKind', (_e, kind) => {
    gate(); let n = 0;
    for (const [id, m] of Object.entries(st().items)) if (kind === 'all' || m.kind === kind) { del(id); n++; }
    save(); return { ok: true, n };
  });
}
module.exports = { init, _test: { seal, open, kNet } };
