// ================= 1.5.30: ФОН-КАРТИНКА (50 фонов 4K + свой) =================
// Фон подстраивается под любой экран: заполнить / вписать / растянуть / по центру / плиткой.
// У каждого фона своя «точка фокуса» — главное на фото не обрезается на узких и широких экранах.
const BG_LIST = [
  ['01', 'Снежные горы', '75% 50%'], ['02', 'Северное сияние', '70% 50%'], ['03', 'Клён и пагода', '78% 40%'], ['04', 'Шторм у скал', '72% 50%'], ['05', 'Золотые дюны', '70% 55%'],
  ['06', 'Синяя волна', '75% 50%'], ['07', 'Фиолетовая волна', '75% 50%'], ['08', 'Медные линии', '70% 50%'], ['09', 'Изумрудные ленты', '78% 50%'], ['10', 'Серебряные грани', '85% 50%'],
  ['11', 'Неоновый город', '68% 50%'], ['12', 'Бирюзовая башня', '72% 50%'], ['13', 'Красный завод', '75% 50%'], ['14', 'Ночной мост', '70% 50%'], ['15', 'Зимний домик', '72% 55%'],
  ['16', 'Синяя туманность', '65% 50%'], ['17', 'Фиолетовая дуга', '70% 50%'], ['18', 'Красная вспышка', '70% 50%'], ['19', 'Кольца планеты', '75% 50%'], ['20', 'Комета', '75% 45%'],
  ['21', 'Бирюзовые нити', '80% 50%'], ['22', 'Аметист', '78% 50%'], ['23', 'Лава', '75% 55%'], ['24', 'Зелёная сетка', '65% 60%'], ['25', 'Золотые трещины', '60% 50%'],
  ['26', 'Маяк', '15% 50%'], ['27', 'Медузы', '75% 45%'], ['28', 'Водопад', '40% 50%'], ['29', 'Тории и сакура', '55% 50%'], ['30', 'Замок', '82% 45%'],
  ['31', 'Небесный кит', '55% 40%'], ['32', 'Красный суперкар', '40% 60%'], ['33', 'Паровоз в лесу', '30% 55%'], ['34', 'Дождливая улица', '35% 50%'], ['35', 'Микросхема', '72% 55%'],
  ['36', 'Объектив', '0% 50%'], ['37', 'Соты', '40% 55%'], ['38', 'Бабочка', '12% 50%'], ['39', 'Лотос', '78% 60%'], ['40', 'Одуванчик', '92% 50%'],
  ['41', 'Пантера', '92% 50%'], ['42', 'Волк и луна', '12% 45%'], ['43', 'Олень', '72% 50%'], ['44', 'Ёлочные шары', '78% 45%'], ['45', 'Зимняя улица', '25% 50%'],
  ['46', 'Ледяная пещера', '72% 40%'], ['47', 'Космонавт', '82% 50%'], ['48', 'Звёздные врата', '18% 50%'], ['49', 'Парусники', '68% 50%'], ['50', 'Синие грани', '92% 50%'],
].map(([id, name, pos]) => ({ id, name, pos }));
window.BG_LIST = BG_LIST;
Object.assign(DEF, { 'display.bgPhoto': '', 'display.bgFit': 'cover', 'display.bgPos': 'auto', 'display.bgDim': 35, 'display.bgBlur': 0 });
// 1.5.31: размеры оригиналов 4K (байт) — для кнопок «⬇ Оригинал 4K»
const BG_ORIG_SIZES = [369114,368172,534760,481178,336509,466208,277346,482809,329720,310148,666821,410695,392647,567817,617547,328281,282978,403563,361012,394874,536500,359640,356871,503585,398185,1821562,1989645,2101089,2167684,1668159,1863978,1810089,2137216,2075167,1697855,1502189,1343807,1784304,1856780,2066180,1581375,1890275,1944052,1882580,2475010,2404132,1580891,1717335,1911887,2090453];
const mb = n => (n / 1048576).toFixed(1).replace('.', ',') + ' МБ';

// ===== хранилище фонов (оригиналы 4K и свои фоны, зашифрованы) =====
let BGS = { items: [], total: 0 };
const bgItem = id => BGS.items.find(x => x.id === id);
const bgBlobs = new Map(), bgLoading = new Map();
const bgListeners = new Set();
async function bgRefresh() { try { const r = await api.bgList(); if (r && r.ok) BGS = r; } catch { } bgListeners.forEach(f => { try { f(); } catch { } }); return BGS; }
window.bgRefresh = bgRefresh;
function bgEnsure(id) {
  if (bgBlobs.has(id) || bgLoading.has(id) || !bgItem(id)) return;
  bgLoading.set(id, (async () => {
    try {
      const r = await api.bgRead(id);
      if (r && r.data) { bgBlobs.set(id, URL.createObjectURL(new Blob([r.data], { type: r.mime || 'image/jpeg' }))); applyPhotoBg(); bgListeners.forEach(f => { try { f(); } catch { } }); }
      else if (r && r.error) toast('⚠ Фон: ' + r.error, 5000);
    } catch { } finally { bgLoading.delete(id); }
  })());
}
const bgDrop = id => { const u = bgBlobs.get(id); if (u) { URL.revokeObjectURL(u); bgBlobs.delete(id); } };

const bgGet = k => { try { return getD('display.' + k); } catch { return (sub('display') || {})[k]; } };
// встроенный фон: скачанный оригинал 4K, пока не загружен — облегчённая версия; свой фон — из хранилища
const bgUrl = v => {
  if (!v) return '';
  if (/^\d\d$/.test(v)) { if (bgItem(v)) { bgEnsure(v); return bgBlobs.get(v) || `bg/${v}.webp`; } return `bg/${v}.webp`; }
  if (/^u-/.test(v)) { bgEnsure(v); return bgBlobs.get(v) || ''; }
  return v; // старый путь file:/// (до 1.5.31) — переносится в хранилище при запуске
};
const bgCss = v => `url("${String(v).replace(/"/g, '%22')}")`;
let bgHover = null; // наведение на карточку в настройках — показать фон сразу
const photoOn = () => !!(bgHover != null ? bgHover : bgGet('bgPhoto'));

function bgStyle(el, v, scale = 1) {
  const fit = bgGet('bgFit') || 'cover', posSel = bgGet('bgPos') || 'auto', blur = (+bgGet('bgBlur') || 0) * scale, dim = +bgGet('bgDim');
  const item = BG_LIST.find(b => b.id === v);
  const pos = posSel === 'auto' ? (item ? item.pos : 'center') : { center: 'center', top: 'center top', bottom: 'center bottom', left: 'left center', right: 'right center' }[posSel] || 'center';
  const st = el.style, u = bgUrl(v);
  st.backgroundImage = u ? bgCss(u) : '';
  st.backgroundSize = { cover: 'cover', contain: 'contain', fill: '100% 100%', center: scale < 1 ? `${Math.round(scale * 3840)}px auto` : 'auto', tile: scale < 1 ? `${Math.round(scale * 3840)}px auto` : 'auto' }[fit] || 'cover';
  st.backgroundRepeat = fit === 'tile' ? 'repeat' : 'no-repeat';
  st.backgroundPosition = fit === 'tile' ? 'left top' : pos;
  st.filter = blur ? `blur(${blur}px)` : '';
  el.style.setProperty('--dim', String((isNaN(dim) ? 35 : dim) / 100));
  return blur;
}
function applyPhotoBg() {
  const root = document.documentElement, v = bgHover != null ? bgHover : bgGet('bgPhoto');
  let L = document.getElementById('photoBg');
  const smooth = !document.body.classList.contains('noanim');
  // плавная смена: старый слой поверх нового растворяется
  const fadeOld = () => {
    if (!L || !smooth || !L.style.backgroundImage) return;
    document.querySelectorAll('.photobg.fadeout').forEach(x => x.remove());
    const old = L.cloneNode(); old.removeAttribute('id'); old.classList.remove('fadein'); old.style.zIndex = '-1'; L.after(old);
    requestAnimationFrame(() => requestAnimationFrame(() => old.classList.add('fadeout')));
    setTimeout(() => old.remove(), 700);
  };
  if (!v) { if (L) { fadeOld(); L.remove(); } root.classList.remove('photo'); return; }
  const fresh = !L;
  if (!L) { L = h('div', { id: 'photoBg', class: 'photobg' + (smooth ? ' fadein' : '') }); document.body.prepend(L); }
  const before = L.style.backgroundImage;
  const blur = bgStyle(L, v), after = L.style.backgroundImage;
  if (!fresh && before && after !== before) { const nb = after; L.style.backgroundImage = before; fadeOld(); L.style.backgroundImage = nb; }
  L.style.inset = blur ? `-${blur * 2}px` : '0';
  root.classList.add('photo');
  root.dataset.fx = 'glass';
}
window.applyPhotoBg = applyPhotoBg;

// поверх любого оформления: стекло + фото; «живые» волны и анимация из оформления не мешают фото
const _applyAppTheme19 = window.applyAppTheme;
window.applyAppTheme = function (id, opts) {
  const t = _applyAppTheme19(id, opts);
  if (photoOn()) { document.documentElement.dataset.themeAnim = ''; applyPhotoBg(); if (window.fxAnimApply) fxAnimApply(); }
  else applyPhotoBg();
  return t;
};
if (typeof liveHome === 'function') {
  const _liveHome19 = liveHome;
  liveHome = function () {
    if (photoOn()) { if (LIVE.cv) { LIVE.cv.remove(); LIVE.cv = null; } cancelAnimationFrame(LIVE.raf); return; }
    return _liveHome19.apply(this, arguments);
  };
}

// ===== Windows Hello для сохранения, папки и удаления =====
window.addEventListener('apex-bg-confirm', async () => {
  let ok = false;
  try {
    toast('🔒 Подтвердите в окне Windows Hello…', 4000);
    const r = await api.bgConfirm();
    if (r && r.ok) ok = true;
    else if (r && r.na) {
      if (r.vault) { ok = await vaultUnlock(true); if (ok) ok = !!(await api.bgConfirmVault()).ok; }
      else ok = !!(await api.bgConfirmPlain('Подтвердите действие с хранилищем фонов')).ok;
    } else if (r && r.error) toast('🔒 ' + r.error, 4000);
  } catch { }
  window.dispatchEvent(new CustomEvent('apex-bg-confirmed', { detail: ok }));
});

// ===== скачивание оригиналов 4K =====
const bgProg = new Map(); // id -> fn({got,total})
api.onBgProgress(d => { const f = bgProg.get(d.id); if (f) f(d); });
async function bgDownload(id, onProg) {
  const b = BG_LIST.find(x => x.id === id);
  if (onProg) bgProg.set(id, onProg);
  try {
    const r = await api.bgDownload(id, b ? b.name : id);
    if (r && r.ok) { await bgRefresh(); bgDrop(id); bgEnsure(id); }
    return r || { ok: false, error: 'нет ответа' };
  } finally { bgProg.delete(id); }
}
let bgAllRun = null;
async function bgDownloadAll(onStep) {
  if (bgAllRun) return bgAllRun;
  const st = { stop: false, done: 0, bytes: 0, fail: 0 };
  bgAllRun = (async () => {
    const need = BG_LIST.filter(b => !bgItem(b.id));
    const totalB = need.reduce((a, b) => a + BG_ORIG_SIZES[+b.id - 1], 0), t0 = Date.now();
    for (const b of need) {
      if (st.stop) break;
      const r = await bgDownload(b.id, d => onStep && onStep({ ...st, n: need.length, totalB, cur: d.got, t0 }));
      if (r.ok) { st.done++; st.bytes += BG_ORIG_SIZES[+b.id - 1]; } else st.fail++;
      onStep && onStep({ ...st, n: need.length, totalB, cur: 0, t0 });
    }
    return st;
  })().finally(() => { bgAllRun = null; window._bgAllStop = null; });
  window._bgAllStop = () => { st.stop = true; };
  return bgAllRun;
}

// свой фон → копия в хранилище (зашифрованная), миниатюра и размер
async function bgImportOwn(p) {
  const r = await api.bgImport(p);
  if (!r || !r.ok) { toast('⚠ ' + ((r && r.error) || 'Не получилось добавить картинку'), 5000); return null; }
  await bgRefresh();
  try {
    const rd = await api.bgRead(r.id);
    const url = URL.createObjectURL(new Blob([rd.data], { type: rd.mime })); bgBlobs.set(r.id, url);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const c = document.createElement('canvas'); c.width = 384; c.height = 216;
    const g = c.getContext('2d'), k = Math.max(384 / img.naturalWidth, 216 / img.naturalHeight);
    g.drawImage(img, (384 - img.naturalWidth * k) / 2, (216 - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    await api.bgMeta(r.id, { w: img.naturalWidth, h: img.naturalHeight, thumb: c.toDataURL('image/jpeg', .72) });
    await bgRefresh();
  } catch { }
  return r.id;
}

// предупреждение, если своя картинка меньше экрана
function bgQualityHint(v, el) {
  el.textContent = '';
  const it = v && bgItem(v);
  if (!v || /^\d\d$/.test(v) || !it || !it.w) return;
  const need = Math.round(screen.width * devicePixelRatio);
  el.textContent = it.w < need * 0.75 ? `⚠ Картинка ${it.w}×${it.h} меньше экрана (${need} px по ширине) — может выглядеть мутно. Лучше взять побольше.` : `✓ Картинка ${it.w}×${it.h} — чёткая для этого экрана`;
}
const bgName = v => { const it = BG_LIST.find(b => b.id === v), s = bgItem(v); return !v ? 'Без фона' : it ? `${it.id}. ${it.name}` : s ? s.name : 'Свой фон'; };
const bgDate = t => { try { return new Date(t).toLocaleDateString('ru-RU'); } catch { return ''; } };

// ===== окно «📦 Хранилище фонов» =====
function openBgStore(onChange) {
  let flt = 'all';
  const body = h('div', { class: 'bgsbody' });
  const close = () => { d.remove(); bgListeners.delete(draw); onChange && onChange(); };
  const act = async (fn, okMsg) => { const r = await fn(); if (r && r.ok) { okMsg && toast(okMsg); await bgRefresh(); } else if (r && r.error && !r.canceled) toast('⚠ ' + r.error, 4000); return r; };
  const askDel = (text, go) => {
    const m = h('div', { class: 'modal show', style: 'z-index:96' }, h('div', { class: 'dlg bgsask' },
      h('div', { class: 'bgsask-h' }, '🗑 Удалить с компьютера?'), h('div', { class: 'bgsask-t' }, text),
      h('div', { class: 'dlgfoot' }, h('button', { class: 'btn', onclick: () => m.remove() }, 'Отмена'), h('button', { class: 'btn bgsdanger', onclick: () => { m.remove(); go(); } }, 'Удалить'))));
    document.body.append(m);
  };
  const delOne = it => askDel(it.kind === 'orig' ? `Оригинал 4K «${it.name}» (${mb(it.fsize)}) будет удалён с ПК. Фон останется — в облегчённой версии из установщика, оригинал можно скачать снова.` : `«${it.name}» (${mb(it.fsize)}) будет удалён из хранилища навсегда. Это свой фон — вернуть его можно, только выбрав картинку заново.`, async () => {
    const r = await act(() => api.bgDelete(it.id), '🗑 Удалено');
    if (r && r.ok) { bgDrop(it.id); if (sub('display').bgPhoto === it.id && it.kind === 'own') { await saveSettings({ display: { ...sub('display'), bgPhoto: '' } }); applyPhotoBg(); } else applyPhotoBg(); }
  });
  const draw = () => {
    const all = BGS.items.slice().sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'orig' ? -1 : 1) || String(a.id).localeCompare(b.id));
    const no = all.filter(x => x.kind === 'orig'), nw = all.filter(x => x.kind === 'own');
    const sz = a => a.reduce((s, x) => s + x.fsize, 0);
    const list = flt === 'orig' ? no : flt === 'own' ? nw : all, curV = sub('display').bgPhoto;
    const pct = n => BGS.total ? Math.max(n ? 2 : 0, Math.round(n / Math.max(BGS.total, 1) * 100)) : 0;
    body.replaceChildren(
      h('div', { class: 'bgslock' }, h('span', { class: 'bgslock-i' }, '🔒'), h('div', {}, h('b', {}, 'Хранилище зашифровано'),
        h('div', { class: 'small' }, 'Ключ привязан к твоей учётной записи Windows. На другом ПК или с флешки картинки не откроются. Папка и удаление — только через Windows Hello.'))),
      h('div', { class: 'bgssum' }, h('div', { class: 'grow' }, h('div', { class: 'bgssum-t' }, `Занято: ${mb(BGS.total)} · ${all.length} ${all.length === 1 ? 'фон' : all.length >= 2 && all.length <= 4 ? 'фона' : 'фонов'}`),
        h('div', { class: 'small dim' }, `Оригиналы 4K: ${no.length} (${mb(sz(no))}) · Свои фоны: ${nw.length} (${mb(sz(nw))}) · Встроенные 50 фонов не удаляются`)),
        h('button', { class: 'btn', onclick: () => act(() => api.bgOpenFolder()) }, '🔒 📂 Открыть папку')),
      h('div', { class: 'bgsbar' }, h('i', { style: `width:${pct(sz(no))}%` }), h('i', { class: 'own', style: `width:${pct(sz(nw))}%` })),
      h('div', { class: 'chips bgschips' }, ...[['all', `Все ${all.length}`], ['orig', `Оригиналы ${no.length}`], ['own', `Свои ${nw.length}`]].map(([k, t]) => h('button', { class: 'chip' + (flt === k ? ' sel' : ''), onclick: () => { flt = k; draw(); } }, t))),
      list.length ? h('div', { class: 'bgslist' }, ...list.map(it => h('div', { class: 'bgsrow' + (curV === it.id ? ' cur' : '') },
        h('div', { class: 'bgsthumb', style: `background-image:${bgCss(it.kind === 'orig' ? `bg/t/${it.id}.webp` : it.thumb || '')}` }),
        h('div', { class: 'grow bgsinfo' }, h('div', {}, h('b', {}, it.name), curV === it.id ? h('span', { class: 'bgsnow' }, ' ● сейчас стоит') : ''),
          h('div', { class: 'small dim' }, `${it.kind === 'orig' ? 'Оригинал 4K' : 'Свой фон' + (it.w ? ` · ${it.w}×${it.h}` : '')} · 🔒 зашифрован · ${bgDate(it.date)}`)),
        h('div', { class: 'bgssize' }, mb(it.fsize)),
        h('button', { class: 'btn', title: 'Поставить фоном', onclick: async () => { await saveSettings({ display: { ...sub('display'), bgPhoto: it.id } }); applyPhotoBg(); if (typeof liveHome === 'function') liveHome(); draw(); onChange && onChange(); toast('🖼 Фон: ' + it.name); } }, '🖼'),
        h('button', { class: 'btn', title: 'Показать в папке (Windows Hello)', onclick: () => act(() => api.bgOpenFolder(it.id)) }, '🔒📂'),
        h('button', { class: 'btn bgsdel', title: 'Удалить с ПК (Windows Hello)', onclick: () => delOne(it) }, '🔒🗑'))))
        : h('div', { class: 'bgsempty' }, flt === 'own' ? 'Своих фонов пока нет — «Свой фон…» в разделе «Фон».' : 'Пока пусто. Скачай оригинал 4K кнопкой «⬇ Оригинал 4K» или добавь свой фон.'),
      h('div', { class: 'bgsfoot' },
        h('button', { class: 'btn', disabled: !no.length, onclick: () => askDel(`Все оригиналы 4K (${no.length} шт., ${mb(sz(no))}) будут удалены с ПК. Фоны останутся в облегчённой версии, оригиналы можно скачать снова.`, async () => { const r = await act(() => api.bgDeleteKind('orig'), '🗑 Оригиналы удалены'); if (r && r.ok) { no.forEach(x => bgDrop(x.id)); applyPhotoBg(); } }) }, '🔒 Удалить все оригиналы'),
        h('button', { class: 'btn bgsdel', disabled: !all.length, onclick: () => askDel(`Всё хранилище (${all.length} шт., ${mb(BGS.total)}) будет удалено с ПК, в том числе свои фоны.`, async () => { const r = await act(() => api.bgDeleteKind('all'), '🧹 Хранилище очищено'); if (r && r.ok) { all.forEach(x => bgDrop(x.id)); if (/^u-/.test(sub('display').bgPhoto || '')) await saveSettings({ display: { ...sub('display'), bgPhoto: '' } }); applyPhotoBg(); } }) }, '🔒 🧹 Очистить хранилище'),
        h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: close }, 'Закрыть')));
  };
  const d = h('div', { class: 'modal show', style: 'z-index:95' }, h('div', { class: 'dlg bgsdlg' },
    h('div', { class: 'dlgtitle' }, h('span', {}, '📦 Хранилище фонов'), h('button', { class: 'x', onclick: close }, '✕')), body));
  bgListeners.add(draw); document.body.append(d); draw(); bgRefresh();
}
window.openBgStore = openBgStore;

// Настройки → Вид → «Фон»
const _buildDisplay19 = BUILD.display;
BUILD.display = async function () {
  const a = await _buildDisplay19();
  await bgRefresh();
  let drawPrevRef = () => { };
  const live = () => { previewTheme(); applyPhotoBg(); drawPrevRef(); if (window.fxAnimApply) fxAnimApply(); if (typeof liveHome === 'function') liveHome(); };
  const cur = () => bgGet('bgPhoto') || '';
  const q = h('p', { class: 'hint small left bgq' });
  const grid = h('div', { class: 'bggrid' });
  const prev = h('div', { class: 'bgprev' }, h('div', { class: 'bgprevimg' }), h('div', { class: 'bgprevui' }, h('i', { class: 'm' }), h('i', { class: 't' }), h('i', { class: 's' }), h('div', { class: 'c' }, h('b'), h('i'), h('i'))));
  const prevName = h('div', { class: 'bgprevname' });
  const status = h('div', { class: 'bgstatus small' });
  const dlBtn = h('button', { class: 'btn' });
  const allBtn = h('button', { class: 'btn' }), allProg = h('div', { class: 'bgallprog' });
  const dlBusy = new Map(); // id -> текст прогресса
  const updSide = (v = cur()) => {
    const builtin = /^\d\d$/.test(v), orig = builtin && bgItem(v);
    status.className = 'bgstatus small' + (orig || /^u-/.test(v) ? ' ok' : '');
    status.textContent = !v ? '' : orig ? (bgBlobs.has(v) ? '✓ Стоит оригинал 4K без пережатия (3840×2160, JPG как прислан) · 🔒 зашифрован' : '⏳ Открываю оригинал 4K…') : builtin ? 'Облегчённая версия (WebP). Оригинал 4K — кнопкой ниже' : /^u-/.test(v) ? '✓ Свой фон · копия в хранилище · 🔒 зашифрован' : '';
    dlBtn.style.display = builtin && !orig ? '' : 'none';
    dlBtn.disabled = dlBusy.has(v);
    dlBtn.textContent = dlBusy.get(v) || (builtin ? `⬇ Оригинал 4K (${mb(BG_ORIG_SIZES[+v - 1])})` : '');
    const left = BG_LIST.filter(b => !bgItem(b.id));
    allBtn.style.display = bgAllRun ? 'none' : '';
    allBtn.disabled = !left.length;
    allBtn.textContent = left.length ? `⬇ Скачать ${left.length === 50 ? 'все 50' : 'оставшиеся ' + left.length} оригинал${left.length === 1 ? '' : 'ов'} (${mb(left.reduce((s, b) => s + BG_ORIG_SIZES[+b.id - 1], 0))})` : '✓ Все 50 оригиналов 4K скачаны';
    grid.querySelectorAll('.bgcard').forEach(c => { const id = c.dataset.v, t = c.querySelector('.bgthumb'); let bd = t && t.querySelector('.bg4k'); const has = /^\d\d$/.test(id) && bgItem(id); if (has && !bd) t.append(h('span', { class: 'bg4k' }, '4K ✓')); if (!has && bd) bd.remove(); });
  };
  const drawPrev = (v = bgHover != null ? bgHover : cur()) => {
    const img = prev.querySelector('.bgprevimg'); bgStyle(img, v, prev.clientWidth ? prev.clientWidth / screen.width : 0.15);
    prev.classList.toggle('none', !v); prev.classList.toggle('lightp', document.documentElement.classList.contains('light'));
    prevName.textContent = bgName(v);
    if (bgHover == null) updSide(v);
  };
  dlBtn.onclick = async () => {
    const v = cur(); if (!/^\d\d$/.test(v)) return;
    dlBusy.set(v, '⬇ Скачиваю…'); updSide();
    const r = await bgDownload(v, d => { if (d.total) { dlBusy.set(v, `⬇ ${Math.round(d.got / d.total * 100)}% · ${mb(d.got)} из ${mb(d.total)}`); if (cur() === v) updSide(); } });
    dlBusy.delete(v);
    if (r.ok) toast('✓ Оригинал 4K скачан и стоит фоном'); else toast('⚠ ' + r.error, 6000);
    updSide(); live();
  };
  allBtn.onclick = async () => {
    allBtn.style.display = 'none';
    const stopBtn = h('button', { class: 'btn small', onclick: () => window._bgAllStop && window._bgAllStop() }, '⏹ Остановить');
    const txt = h('div', { class: 'small dim' }), bar = h('div', { class: 'bgsbar one' }, h('i'));
    allProg.replaceChildren(txt, bar, stopBtn);
    const st = await bgDownloadAll(s => {
      const got = s.bytes + (s.cur || 0), sec = (Date.now() - s.t0) / 1000, sp = got / Math.max(sec, .5), left = Math.max(0, (s.totalB - got) / Math.max(sp, 1));
      txt.textContent = `Скачиваю оригиналы: ${s.done + s.fail} из ${s.n} · ${mb(got)} из ${mb(s.totalB)}` + (sec > 3 && left > 1 ? ` · осталось ~${left > 90 ? Math.round(left / 60) + ' мин' : Math.round(left) + ' сек'}` : '');
      bar.firstChild.style.width = Math.min(100, got / Math.max(s.totalB, 1) * 100) + '%';
    });
    allProg.replaceChildren();
    toast(st.stop ? `⏹ Остановлено: скачано ${st.done}` : st.fail ? `⚠ Скачано ${st.done}, не получилось ${st.fail} — попробуй ещё раз` : `✓ Скачано оригиналов: ${st.done}`, 5000);
    await bgRefresh(); updSide(); live();
  };
  const look = () => {
    const d = $('#dlgSettings'); d.classList.add('bglook');
    const tip = h('div', { class: 'bglooktip' }, '👁 Так будет выглядеть программа. Клик или любая клавиша — назад в настройки'); document.body.append(tip);
    const back = e => { if (e) { e.preventDefault(); e.stopPropagation(); } d.classList.remove('bglook'); tip.remove(); removeEventListener('mousedown', back, true); removeEventListener('keydown', back, true); };
    setTimeout(() => { addEventListener('mousedown', back, true); addEventListener('keydown', back, true); }, 50);
  };
  const markSel = v => grid.querySelectorAll('.bgcard').forEach(c => c.classList.toggle('sel', c.dataset.v === v));
  const pick = v => { setD('display.bgPhoto', v); bgHover = null; setTimeout(() => drawPrev(v), 0); markSel(v); bgQualityHint(v, q); live(); };
  const hov = v => { bgHover = v; previewTheme(); drawPrev(v); }, unhov = () => { bgHover = null; previewTheme(); drawPrev(); };
  const card = (v, name, thumb) => h('button', { type: 'button', class: 'bgcard' + (cur() === v ? ' sel' : ''), title: name, 'data-v': v, onclick: () => pick(v), onmouseenter: () => hov(v), onmouseleave: unhov },
    h('div', { class: 'bgthumb', style: thumb ? `background-image:${bgCss(thumb)}` : '' }, thumb ? '' : h('b', {}, '∅')), h('span', {}, name));
  grid.append(card('', 'Без фона', ''));
  BG_LIST.forEach(b => grid.append(card(b.id, b.name, `bg/t/${b.id}.webp`)));
  const own = h('button', { type: 'button', class: 'bgcard', title: 'Своя картинка с компьютера — копия ляжет в зашифрованное хранилище', 'data-v': '__file', onclick: async () => {
    const p = await api.pickFile('Картинка для фона', [{ name: 'Картинки', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }]);
    if (!p) return;
    const id = await bgImportOwn(p); if (!id) return;
    const it = bgItem(id); own.before(card(id, it ? it.name : 'Свой фон', it && it.thumb)); pick(id);
  } }, h('div', { class: 'bgthumb' }, h('b', {}, '📁')), h('span', {}, 'Свой фон…'));
  BGS.items.filter(x => x.kind === 'own').forEach(x => grid.append(card(x.id, x.name, x.thumb)));
  grid.append(own);
  bgQualityHint(cur(), q);
  drawPrevRef = () => drawPrev();
  const onStore = () => { if (!document.body.contains(grid)) return bgListeners.delete(onStore); drawPrev(); };
  bgListeners.add(onStore);
  setTimeout(() => drawPrev(), 60);
  const top = h('div', { class: 'bgtop' }, prev, h('div', { class: 'bgtopside' }, prevName,
    h('p', { class: 'hint small left' }, 'Наведи на картинку — фон сразу появится за окном настроек и здесь. Клик — выбрать.'),
    status, h('div', { class: 'bgbtns' }, dlBtn),
    Btn('👁 Посмотреть на весь экран', look), allBtn, allProg,
    Btn('📦 Хранилище фонов', () => openBgStore(async () => {
      // фон мог удалиться — убрать его карточку
      grid.querySelectorAll('.bgcard[data-v^="u-"]').forEach(c => { if (!bgItem(c.dataset.v)) c.remove(); });
      if (/^u-/.test(cur()) && !bgItem(cur())) pick('');
      drawPrev();
    }))));
  const grp = G(`Фон (${BG_LIST.length} картинок 4K)`, top, grid, q,
    Row(F('select', 'display.bgFit', 'Как разместить', { options: [['cover', 'Заполнить (по умолчанию)'], ['contain', 'Вписать целиком'], ['fill', 'Растянуть'], ['center', 'По центру'], ['tile', 'Плиткой']], live }),
      F('select', 'display.bgPos', 'Что держать в кадре', { options: [['auto', 'Главное на фото (авто)'], ['center', 'Центр'], ['top', 'Верх'], ['bottom', 'Низ'], ['left', 'Левый край'], ['right', 'Правый край']], live })),
    Row(F('range', 'display.bgDim', 'Затемнение', { min: 0, max: 85, step: 5, fmt: v => v + '%', live }), F('range', 'display.bgBlur', 'Размытие', { min: 0, max: 20, fmt: v => v ? v + ' px' : 'нет', live })),
    Hint('Фон подстраивается под любой экран — ноутбук, Full HD, 2K, 4K, широкий 21:9. Работает с любым оформлением. Пока стоит фото, «живые» волны на главном экране выключены. Оригиналы 4K и свои фоны хранятся зашифрованными — на другом ПК не откроются.'));
  a.splice(1, 0, grp);
  return a;
};

document.getElementById('dlgSettings') && document.getElementById('dlgSettings').addEventListener('closed', () => { bgHover = null; });
// при запуске и после сохранения настроек
if (typeof applyUI === 'function') { const _applyUI19 = applyUI; applyUI = function () { const r = _applyUI19.apply(this, arguments); applyPhotoBg(); return r; }; }
(async () => {
  await bgRefresh();
  // свой фон из 1.5.30 (путь к файлу) переносим в хранилище — не слетит, если исходник переместить
  const v = (sub('display') || {}).bgPhoto || '';
  if (/^file:/.test(v)) { const id = await bgImportOwn(v); if (id) await saveSettings({ display: { ...sub('display'), bgPhoto: id } }); }
  applyPhotoBg();
})();
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', applyPhotoBg) : applyPhotoBg();
