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
Object.assign(DEF, { 'display.bgPhoto': '', 'display.bgFit': 'cover', 'display.bgPos': 'auto', 'display.bgDim': 35, 'display.bgBlur': 0, 'display.bgKind': 'photo', 'display.bgQuality': 'auto', 'display.bgFps': 'auto' });
// 1.5.31: размеры оригиналов 4K (байт) — для кнопок «⬇ Оригинал 4K»
const BG_ORIG_SIZES = [369114,368172,534760,481178,336509,466208,277346,482809,329720,310148,666821,410695,392647,567817,617547,328281,282978,403563,361012,394874,536500,359640,356871,503585,398185,1821562,1989645,2101089,2167684,1668159,1863978,1810089,2137216,2075167,1697855,1502189,1343807,1784304,1856780,2066180,1581375,1890275,1944052,1882580,2475010,2404132,1580891,1717335,1911887,2090453];
const mb = n => (n / 1048576).toFixed(1).replace('.', ',') + ' МБ';
// 1.5.35: размеры живых фонов (байт): «качество-кадров» → 50 роликов
const BG_VID_SIZES = {"720-30":[1270435,959013,445274,1936851,740213,1182290,828829,1209356,1233843,1369754,1936608,1937410,797734,638456,1648665,1015976,387825,1123719,600355,489212,1521205,846187,1128895,1397317,1303131,1935404,1549108,1252506,1379828,1935128,884541,1936358,485344,1937358,1401052,1256455,1062612,731214,657590,657735,517001,1398286,778686,737187,1927180,1935506,267220,1042419,794560,1526762],"1080-30":[1696636,1836040,683852,3472080,1330897,2141738,1647673,2267685,2288206,2475763,3251857,2965857,1211663,1108103,1990377,1711573,675369,1825334,950237,811895,2804617,1363561,1695290,2725028,2382212,3066380,2510099,2216295,2200409,2922710,1623880,3177485,721017,3823528,2705770,2587180,2175733,1131821,968822,992371,741458,1756924,1170659,1242391,2067257,3213306,411140,1682899,1237467,2895259],"2160-30":[4483685,6998605,2332075,12348514,4663290,7298175,6044620,8488777,8852774,8630582,11325877,10226042,4207500,3699136,5359084,5542403,2364902,6104776,3447601,2755613,11256574,4840251,5634186,10289425,8303770,11092668,7734777,7130020,6333541,10723153,5704535,11074111,2044115,12172281,9692212,9771142,7599637,3048687,2302881,2904382,2072101,4610455,3393086,3185479,5726313,10361007,1232026,5105060,4348852,11354223],"720-60":[1475360,917286,532678,3011097,865092,1114274,779366,1144027,1221666,1398360,3008975,3010489,872510,659670,1969579,1091298,408157,1225964,616530,473520,1506084,908734,1268917,1324276,1231123,3009149,1656263,1263862,1453313,3010100,2609368,3008373,543961,3009524,1386841,1194524,991349,835049,726085,742555,576662,1695078,799563,780835,2388982,2966500,363602,1114119,826791,1486542],"1080-60":[2289178,1801612,755235,4748277,1309147,1805443,1499796,2047810,2160672,2880456,4152484,3953495,1333728,838579,2631857,1641069,635604,1745654,913886,747241,2697052,1151571,1878514,2542760,2176213,4038558,2202195,1821344,2297545,4010034,1266727,4203672,626374,4533291,2447107,2276173,1825382,940646,840309,891258,658488,2316089,999194,960171,2831720,4151031,438317,1391798,1185292,2423756],"2160-60":[5283764,6312434,2066821,14022076,4393887,6075566,5447727,6753129,8463554,9501004,12730365,11732760,3726615,2659606,6638061,5023224,2065782,5487743,2961728,2347801,8426147,3826313,5234658,7865287,6983866,12090311,7433333,5731502,6508378,11864456,4628531,12143054,1818870,13033435,7108046,7184998,6531218,2729545,2277521,2798965,1865555,5288085,3053279,2674207,5962374,10868119,1248642,3963183,3765235,8424029]};
const QN = { 720: '720p', 1080: '1080p', 2160: '4K' };

// ===== качество: Авто / 720p / 1080p / 4K и 30/60 кадров =====
let bgBattery = null; // { charging, level } — ноутбук на батарее
try { navigator.getBattery && navigator.getBattery().then(b => { const upd = () => { bgBattery = { charging: b.charging, level: b.level }; try { applyPhotoBg(); } catch { } }; upd(); b.addEventListener('chargingchange', upd); }).catch(() => { }); } catch { }
let bgDown = null; // автопонижение при пропуске кадров (только для «Авто», до перезапуска)
function bgAuto() {
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4, px = Math.round(screen.width * (devicePixelRatio || 1));
  let q = 1080, fps = 60, tier = 'средний';
  if (cores <= 4 || mem <= 4) { q = 720; fps = 30; tier = 'слабый'; }
  else if (cores >= 8 && mem >= 8 && px >= 2560) { q = 2160; fps = 60; tier = 'мощный'; }
  else if (cores < 6) fps = 30;
  const batt = bgBattery && bgBattery.charging === false;
  if (batt) { q = q === 2160 ? 1080 : 720; fps = 30; }
  return { q, fps, tier, batt, why: `${cores} ${cores % 10 === 1 && cores !== 11 ? 'ядро' : cores % 10 >= 2 && cores % 10 <= 4 && (cores < 12 || cores > 14) ? 'ядра' : 'ядер'}, ${mem >= 8 ? '8+' : mem} ГБ памяти, экран ${px} px по ширине${batt ? ', от батареи' : ''}` };
}
const bgQ = () => { const v = bgGet('bgQuality') || 'auto'; if (v !== 'auto') return +v; const a = bgAuto(); return bgDown ? Math.min(bgDown.q, a.q) : a.q; };
const bgFps = () => { const v = bgGet('bgFps') || 'auto'; if (v !== 'auto') return +v; const a = bgAuto(); return bgDown ? Math.min(bgDown.fps, a.fps) : a.fps; };
const bgVidKey = () => `${bgQ()}-${bgFps()}`;
const bgVidId = n => `v${bgQ()}-${bgFps()}-${n}`;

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
      if (r && r.data) { bgBlobs.set(id, URL.createObjectURL(new Blob([r.data], { type: r.mime || 'image/jpeg' }))); bgTrim(); applyPhotoBg(); bgListeners.forEach(f => { try { f(); } catch { } }); }
      else if (r && r.error) toast('⚠ Фон: ' + r.error, 5000);
    } catch { } finally { bgLoading.delete(id); }
  })());
}
const bgDrop = id => { const u = bgBlobs.get(id); if (u) { URL.revokeObjectURL(u); bgBlobs.delete(id); } };
// не держать в памяти все расшифрованные фоны (наведение по карточкам, смена качества): оставить последние 6 и те, что на экране
function bgTrim() {
  if (bgBlobs.size <= 6) return;
  const keep = new Set();
  const v = bgGet('bgPhoto'); if (v) { keep.add(v); try { keep.add(bgVidId(v)); } catch { } }
  if (bgHover) keep.add(bgHover);
  document.querySelectorAll('#photoBg video').forEach(x => x.dataset.id && keep.add(x.dataset.id));
  for (const id of [...bgBlobs.keys()]) { if (bgBlobs.size <= 6) break; if (!keep.has(id)) bgDrop(id); }
}

const bgGet = k => { try { return getD('display.' + k); } catch { return (sub('display') || {})[k]; } };
// встроенный фон: скачанный оригинал 4K, пока не загружен — облегчённая версия; свой фон — из хранилища
const bgUrl = v => {
  if (!v) return '';
  if (/^\d\d$/.test(v)) {
    const q = bgQ();
    if (q === 720) return `bg/720/${v}.webp`;
    if (q === 1080) return `bg/1080/${v}.webp`;
    if (bgItem(v)) { bgEnsure(v); return bgBlobs.get(v) || `bg/${v}.webp`; }
    return `bg/${v}.webp`;
  }
  if (/^u-/.test(v)) { const it = bgItem(v); if (it && it.kind === 'ownvideo') return ''; bgEnsure(v); return bgBlobs.get(v) || ''; }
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
  bgVideoSync(L, v);
}
window.applyPhotoBg = applyPhotoBg;

// ===== живое видео за программой =====
const bgVidDl = new Map(); // id -> {got,total}
const bgVidFail = new Set();
function bgVideoWanted(v) {
  if (!v || document.body.classList.contains('noanim')) return null;
  const it = /^u-/.test(v) && bgItem(v);
  if (it && it.kind === 'ownvideo') return v;
  if (/^\d\d$/.test(v) && (bgGet('bgKind') || 'photo') === 'video') return bgVidId(v);
  return null;
}
let bgVidTimer = null;
function bgVideoAutoDl(n) {
  // небольшая задержка: если быстро переключать качество/кадры, качается только последнее
  clearTimeout(bgVidTimer);
  bgVidTimer = setTimeout(() => { const v = bgHover != null ? bgHover : bgGet('bgPhoto'); if (v === n && bgVideoWanted(n) === bgVidId(n)) bgVideoAutoDl2(n); }, 700);
}
function bgVideoAutoDl2(n) {
  const id = bgVidId(n);
  if (bgItem(id) || bgVidDl.has(id) || bgVidFail.has(id)) return;
  const b = BG_LIST.find(x => x.id === n);
  bgVidDl.set(id, { got: 0, total: BG_VID_SIZES[bgVidKey()][+n - 1] });
  bgProg.set(id, d => { bgVidDl.set(id, { got: d.got, total: d.total || bgVidDl.get(id).total }); bgListeners.forEach(f => { try { f(); } catch { } }); });
  bgListeners.forEach(f => { try { f(); } catch { } });
  api.bgDownloadVideo(n, bgQ(), bgFps(), b ? b.name : n).then(async r => {
    if (!r || !r.ok) { bgVidFail.add(id); toast('⚠ Живой фон: ' + ((r && r.error) || 'не скачалось') + ' — пока стоит картинка', 6000); }
    await bgRefresh();
  }).finally(() => { bgVidDl.delete(id); bgProg.delete(id); applyPhotoBg(); bgListeners.forEach(f => { try { f(); } catch { } }); });
}
function bgVideoSync(L, v) {
  let vid = L.querySelector('video');
  const id = bgVideoWanted(v);
  if (!id) { if (vid) vid.remove(); return; }
  if (!bgItem(id)) { if (vid) vid.remove(); if (/^\d\d$/.test(v) && bgHover == null) bgVideoAutoDl(v); return; }
  bgEnsure(id);
  const url = bgBlobs.get(id);
  if (!url) return; // появится, когда расшифруется (bgEnsure вызовет applyPhotoBg)
  if (!vid) { vid = h('video', { muted: '', loop: '', playsinline: '', preload: 'auto', class: 'bgvideo' }); vid.muted = true; vid.loop = true; L.prepend(vid); vid.addEventListener('playing', () => vid.classList.add('on')); }
  if (vid.dataset.id !== id) { vid.classList.remove('on'); vid.dataset.id = id; vid.src = url; vid._q = null; }
  const fit = bgGet('bgFit') || 'cover';
  vid.style.objectFit = { cover: 'cover', contain: 'contain', fill: 'fill', center: 'none', tile: 'cover' }[fit] || 'cover';
  vid.style.objectPosition = L.style.backgroundPosition || 'center';
  bgVideoPlayState();
}
// пауза: окно свёрнуто или не в фокусе, ноутбук на батарее, открыт терминал
function bgVideoPlayState() {
  const vid = document.querySelector('#photoBg video'); if (!vid) return;
  const onHome = typeof activeId === 'undefined' || activeId === 'home';
  const settingsOpen = !!document.querySelector('#dlgSettings.show');
  const batt = bgBattery && bgBattery.charging === false;
  const play = !document.hidden && (document.hasFocus() || settingsOpen) && (onHome || settingsOpen) && !batt;
  if (play && vid.paused) vid.play().catch(() => { });
  if (!play && !vid.paused) vid.pause();
}
document.addEventListener('visibilitychange', bgVideoPlayState);
window.addEventListener('focus', bgVideoPlayState); window.addEventListener('blur', bgVideoPlayState);
if (typeof activate === 'function') { const _act19 = activate; activate = function () { const r = _act19.apply(this, arguments); bgVideoPlayState(); return r; }; }
// тормозит (пропускает кадры) — «Авто» само снижает: 60 → 30 кадров, потом качество
setInterval(() => {
  const vid = document.querySelector('#photoBg video'); if (!vid || vid.paused || !vid.getVideoPlaybackQuality) return;
  const pq = vid.getVideoPlaybackQuality(), prev = vid._q || { t: 0, d: 0 }; vid._q = { t: pq.totalVideoFrames, d: pq.droppedVideoFrames };
  const dt = pq.totalVideoFrames - prev.t, dd = pq.droppedVideoFrames - prev.d;
  if (dt < 60 || dd / dt < 0.2) return;
  const autoQ = (bgGet('bgQuality') || 'auto') === 'auto', autoF = (bgGet('bgFps') || 'auto') === 'auto';
  if (!autoQ && !autoF) return;
  const q = bgQ(), fps = bgFps();
  if (autoF && fps === 60) bgDown = { q, fps: 30 };
  else if (autoQ && q > 720) bgDown = { q: q === 2160 ? 1080 : 720, fps };
  else return;
  toast(`🎬 Видео подтормаживало — включил ${QN[bgDown.q]} ${bgDown.fps} FPS`, 5000);
  applyPhotoBg();
}, 4000);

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
// живое видео одним файлом (в текущем качестве и кадрах)
async function bgDownloadVid(n, onProg) {
  const b = BG_LIST.find(x => x.id === n), q = bgQ(), fps = bgFps(), id = `v${q}-${fps}-${n}`;
  if (onProg) bgProg.set(id, onProg);
  try { const r = await api.bgDownloadVideo(n, q, fps, b ? b.name : n); if (r && r.ok) await bgRefresh(); return r || { ok: false, error: 'нет ответа' }; }
  finally { bgProg.delete(id); }
}
const bgNeedAll = mode => mode === 'video' ? BG_LIST.filter(b => !bgItem(bgVidId(b.id))) : BG_LIST.filter(b => !bgItem(b.id));
const bgSizeOf = (mode, n) => mode === 'video' ? BG_VID_SIZES[bgVidKey()][+n - 1] : BG_ORIG_SIZES[+n - 1];
async function bgDownloadAll(onStep, mode = 'orig') {
  if (bgAllRun) return bgAllRun;
  const st = { stop: false, done: 0, bytes: 0, fail: 0 };
  bgAllRun = (async () => {
    const need = bgNeedAll(mode);
    const totalB = need.reduce((a, b) => a + bgSizeOf(mode, b.id), 0), t0 = Date.now();
    for (const b of need) {
      if (st.stop) break;
      const prog = d => onStep && onStep({ ...st, n: need.length, totalB, cur: d.got, t0 });
      const r = mode === 'video' ? await bgDownloadVid(b.id, prog) : await bgDownload(b.id, prog);
      if (r.ok) { st.done++; st.bytes += bgSizeOf(mode, b.id); } else st.fail++;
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
    const isVid = /^video\//.test(rd.mime);
    const img = isVid
      ? await new Promise((res, rej) => { const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); }; v.onseeked = () => res(v); v.onerror = rej; v.src = url; })
      : await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const W = isVid ? img.videoWidth : img.naturalWidth, H = isVid ? img.videoHeight : img.naturalHeight;
    const c = document.createElement('canvas'); c.width = 384; c.height = 216;
    const g = c.getContext('2d'), k = Math.max(384 / W, 216 / H);
    g.drawImage(img, (384 - W * k) / 2, (216 - H * k) / 2, W * k, H * k);
    await api.bgMeta(r.id, { w: W, h: H, thumb: c.toDataURL('image/jpeg', .72) });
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
  const what = it.kind === 'ownvideo' ? 'Видео' : 'Картинка';
  el.textContent = it.w < need * 0.75 ? `⚠ ${what} ${it.w}×${it.h} меньше экрана (${need} px по ширине) — может выглядеть мутно. Лучше взять побольше.` : `✓ ${what} ${it.w}×${it.h} — чёткая для этого экрана`;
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
  const delOne = it => askDel(it.kind === 'video' ? `Живое видео «${it.name}» ${QN[it.q]} ${it.fps} FPS (${mb(it.fsize)}) будет удалено с ПК. Его можно скачать снова.` : it.kind === 'orig' ? `Оригинал 4K «${it.name}» (${mb(it.fsize)}) будет удалён с ПК. Фон останется — в облегчённой версии из установщика, оригинал можно скачать снова.` : `«${it.name}» (${mb(it.fsize)}) будет удалён из хранилища навсегда. Это свой фон — вернуть его можно, только выбрав картинку заново.`, async () => {
    const r = await act(() => api.bgDelete(it.id), '🗑 Удалено');
    if (r && r.ok) { bgDrop(it.id); if (sub('display').bgPhoto === it.id && /^own/.test(it.kind)) { await saveSettings({ display: { ...sub('display'), bgPhoto: '' } }); applyPhotoBg(); } else applyPhotoBg(); }
  });
  const draw = () => {
    const order = { orig: 0, video: 1, own: 2, ownvideo: 3 };
    const all = BGS.items.slice().sort((a, b) => ((order[a.kind] || 0) - (order[b.kind] || 0)) || String(a.id).localeCompare(b.id));
    const no = all.filter(x => x.kind === 'orig'), nv = all.filter(x => x.kind === 'video'), nw = all.filter(x => /^own/.test(x.kind));
    const sz = a => a.reduce((s, x) => s + x.fsize, 0);
    let list = flt === 'orig' ? no : flt === 'video' ? nv : flt === 'own' ? nw : all; const curV = sub('display').bgPhoto;
    const bss = sortGet('bgstore', 'kind');
    if (bss !== 'kind') list = sortBy(list, bss, { date: x => x.date || 0, size: x => x.fsize || 0, name: x => x.name || '' });
    const isCur = it => curV === it.id || (it.kind === 'video' && curV === it.bg && (bgGet('bgKind') || 'photo') === 'video' && it.id === bgVidId(it.bg));
    const pct = n => BGS.total ? Math.max(n ? 2 : 0, Math.round(n / Math.max(BGS.total, 1) * 100)) : 0;
    body.replaceChildren(
      h('div', { class: 'bgslock' }, h('span', { class: 'bgslock-i' }, ico('lock', '')), h('div', {}, h('b', {}, 'Хранилище зашифровано'),
        h('div', { class: 'small' }, 'Ключ привязан к твоей учётной записи Windows. На другом ПК или с флешки картинки не откроются. Папка и удаление — только через Windows Hello.'))),
      h('div', { class: 'bgssum' }, h('div', { class: 'grow' }, h('div', { class: 'bgssum-t' }, `Занято: ${mb(BGS.total)} · ${all.length} ${all.length === 1 ? 'фон' : all.length >= 2 && all.length <= 4 ? 'фона' : 'фонов'}`),
        h('div', { class: 'small dim' }, `Оригиналы 4K: ${no.length} (${mb(sz(no))}) · Видео: ${nv.length} (${mb(sz(nv))}) · Свои: ${nw.length} (${mb(sz(nw))}) · Встроенные 50 фонов не удаляются`)),
        h('button', { class: 'btn', onclick: () => act(() => api.bgOpenFolder()) }, '🔒 📂 Открыть папку')),
      h('div', { class: 'bgsbar' }, h('i', { style: `width:${pct(sz(no))}%` }), h('i', { class: 'vid', style: `width:${pct(sz(nv))}%` }), h('i', { class: 'own', style: `width:${pct(sz(nw))}%` })),
      h('div', { class: 'sortrow' }, h('div', { class: 'chips bgschips' }, ...[['all', `Все ${all.length}`], ['orig', `Оригиналы ${no.length}`], ['video', `🎬 Видео ${nv.length}`], ['own', `Свои ${nw.length}`]].map(([k, t]) => h('button', { class: 'chip' + (flt === k ? ' sel' : ''), onclick: () => { flt = k; draw(); } }, t))), sortSel('bgstore', [['kind', 'По виду'], ['-date', 'Сначала новые'], ['date', 'Сначала старые'], ['-size', 'Сначала тяжёлые'], ['name', 'По названию']], 'kind', () => draw(), 'right')),
      list.length ? h('div', { class: 'bgslist' }, ...list.map(it => h('div', { class: 'bgsrow' + (isCur(it) ? ' cur' : '') },
        h('div', { class: 'bgsthumb' + (/video/.test(it.kind) ? ' isvid' : ''), style: `background-image:${bgCss(it.kind === 'orig' ? `bg/t/${it.id}.webp` : it.kind === 'video' ? `bg/t/${it.bg}.webp` : it.thumb || '')}` }),
        h('div', { class: 'grow bgsinfo' }, h('div', {}, h('b', {}, it.name), isCur(it) ? h('span', { class: 'bgsnow' }, ' ● сейчас стоит') : ''),
          h('div', { class: 'small dim' }, `${it.kind === 'orig' ? 'Оригинал 4K' : it.kind === 'video' ? `🎬 Живое видео ${QN[it.q]} · ${it.fps} FPS` : (it.kind === 'ownvideo' ? '🎬 Своё видео' : 'Свой фон') + (it.w ? ` · ${it.w}×${it.h}` : '')} · 🔒 зашифрован · ${bgDate(it.date)}`)),
        h('div', { class: 'bgssize' }, mb(it.fsize)),
        h('button', { class: 'btn', title: 'Поставить фоном', onclick: async () => { await saveSettings({ display: { ...sub('display'), ...(it.kind === 'video' ? { bgPhoto: it.bg, bgKind: 'video', bgQuality: String(it.q), bgFps: String(it.fps) } : { bgPhoto: it.id }) } }); applyPhotoBg(); if (typeof liveHome === 'function') liveHome(); draw(); onChange && onChange(); toast('🖼 Фон: ' + it.name); } }, '🖼'),
        h('button', { class: 'btn', title: 'Показать в папке (Windows Hello)', onclick: () => act(() => api.bgOpenFolder(it.id)) }, '🔒📂'),
        h('button', { class: 'btn bgsdel', title: 'Удалить с ПК (Windows Hello)', onclick: () => delOne(it) }, '🔒🗑'))))
        : h('div', { class: 'bgsempty' }, flt === 'own' ? 'Своих фонов пока нет — «Свой фон…» в разделе «Фон».' : flt === 'video' ? 'Видео пока нет — включи «🎬 Живое видео» в разделе «Фон».' : 'Пока пусто. Скачай оригинал 4K кнопкой «⬇ Оригинал 4K» или добавь свой фон.'),
      h('div', { class: 'bgsfoot' },
        h('button', { class: 'btn', disabled: !no.length, onclick: () => askDel(`Все оригиналы 4K (${no.length} шт., ${mb(sz(no))}) будут удалены с ПК. Фоны останутся в облегчённой версии, оригиналы можно скачать снова.`, async () => { const r = await act(() => api.bgDeleteKind('orig'), '🗑 Оригиналы удалены'); if (r && r.ok) { no.forEach(x => bgDrop(x.id)); applyPhotoBg(); } }) }, '🔒 Удалить все оригиналы'),
        h('button', { class: 'btn', disabled: !nv.length, onclick: () => askDel(`Все живые видео (${nv.length} шт., ${mb(sz(nv))}) будут удалены с ПК. Их можно скачать снова.`, async () => { const r = await act(() => api.bgDeleteKind('video'), '🗑 Видео удалены'); if (r && r.ok) { nv.forEach(x => bgDrop(x.id)); applyPhotoBg(); } }) }, '🔒 Удалить все видео'),
        h('button', { class: 'btn bgsdel', disabled: !all.length, onclick: () => askDel(`Всё хранилище (${all.length} шт., ${mb(BGS.total)}) будет удалено с ПК, в том числе свои фоны.`, async () => { const r = await act(() => api.bgDeleteKind('all'), '🧹 Хранилище очищено'); if (r && r.ok) { all.forEach(x => bgDrop(x.id)); if (/^u-/.test(sub('display').bgPhoto || '')) await saveSettings({ display: { ...sub('display'), bgPhoto: '' } }); applyPhotoBg(); } }) }, '🔒 🧹 Очистить хранилище'),
        h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: close }, 'Закрыть')));
  };
  const d = h('div', { class: 'modal show', style: 'z-index:95' }, h('div', { class: 'dlg bgsdlg' },
    h('div', { class: 'dlgtitle' }, h('span', {}, ico('box', 'xs'), ' Хранилище фонов'), h('button', { class: 'x', onclick: close }, '✕')), body));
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
  // переключатели: тип фона, качество, кадров
  const chipRow = (label, key, opts) => { const r = h('div', { class: 'bgchiprow' }, h('span', { class: 'bgchiplbl' }, label)); opts.forEach(([v, t]) => r.append(h('button', { type: 'button', class: 'chip', 'data-k': key, 'data-v': v, onclick: () => { setD('display.' + key, v); bgDown = null; markChips(); live(); } }, ...[].concat(t)))); return r; };
  const kindRow = chipRow('Тип фона', 'bgKind', [['photo', [ico('picture', 'xs'), ' Картинка']], ['video', [ico('film', 'xs'), ' Живое видео']]]);
  const qRow = chipRow('Качество', 'bgQuality', [['auto', [ico('frefresh', 'xs'), ' Авто']], ['720', '720p'], ['1080', '1080p'], ['2160', '4K']]);
  const fRow = chipRow('Кадров', 'bgFps', [['auto', [ico('frefresh', 'xs'), ' Авто']], ['30', '30 FPS'], ['60', '60 FPS']]);
  const autoHint = h('div', { class: 'small dim bgautohint' });
  const markChips = () => {
    for (const r of [kindRow, qRow, fRow]) r.querySelectorAll('.chip').forEach(c => c.classList.toggle('sel', (bgGet(c.dataset.k) || DEF['display.' + c.dataset.k]) === c.dataset.v));
    const vidOn = (bgGet('bgKind') || 'photo') === 'video';
    fRow.style.display = vidOn ? '' : 'none';
    const a = bgAuto(), q = bgQ(), f = bgFps();
    autoHint.textContent = `Твой ПК (${a.tier}): ${a.why} → ${QN[q]}${vidOn ? ' · ' + f + ' FPS' : ''}` + (bgDown ? ' (снизил — видео подтормаживало)' : '') + (vidOn ? '. Если видео начнёт тормозить, «Авто» само снизит качество.' : '');
  };
  const updSide = (v = cur()) => {
    markChips();
    const vidOn = (bgGet('bgKind') || 'photo') === 'video' && !document.body.classList.contains('noanim');
    grid.querySelectorAll('.bgcard').forEach(c => { const t = c.querySelector('.bgthumb'); let pb = t && t.querySelector('.bgplay'); const want = vidOn && /^\d\d$/.test(c.dataset.v); if (want && !pb) t.append(h('span', { class: 'bgplay' }, '▶')); if (!want && pb) pb.remove(); });
    if (vidOn && /^\d\d$/.test(v)) {
      const id = bgVidId(v), has = bgItem(id), d = bgVidDl.get(id);
      status.className = 'bgstatus small' + (has ? ' ok' : '');
      status.textContent = has ? `🎬 Живое видео ${QN[bgQ()]} · ${bgFps()} FPS · 8 сек по кругу · 🔒 зашифровано · пауза, когда окно свёрнуто или открыт терминал`
        : d ? `⬇ Скачиваю видео ${QN[bgQ()]} ${bgFps()} FPS: ${d.total ? Math.round(d.got / d.total * 100) : 0}% · ${mb(d.got)} из ${mb(d.total || 0)} — пока стоит картинка`
        : bgVidFail.has(id) ? '⚠ Видео не скачалось — пока стоит картинка. Проверь интернет и выбери фон ещё раз' : '⏳ Готовлю видео…';
      dlBtn.style.display = 'none';
      const left = bgNeedAll('video'), key = bgVidKey();
      allBtn.style.display = bgAllRun ? 'none' : '';
      allBtn.disabled = !left.length;
      allBtn.textContent = left.length ? `⬇ Скачать ${left.length === 50 ? 'все 50' : 'оставшиеся ' + left.length} видео ${QN[bgQ()]} ${bgFps()} FPS (${mb(left.reduce((s2, b) => s2 + BG_VID_SIZES[key][+b.id - 1], 0))})` : `✓ Все 50 видео ${QN[bgQ()]} ${bgFps()} FPS скачаны`;
      grid.querySelectorAll('.bgcard').forEach(c => { const t = c.querySelector('.bgthumb'), bd = t && t.querySelector('.bg4k'); if (bd) bd.remove(); });
      return;
    }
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
    if (r.ok && bgQ() < 2160) toast('ℹ Оригинал 4K показывается при качестве «4K» — сейчас ' + QN[bgQ()], 5000);
    dlBusy.delete(v);
    if (r.ok) toast('✓ Оригинал 4K скачан и стоит фоном'); else toast('⚠ ' + r.error, 6000);
    updSide(); live();
  };
  allBtn.onclick = async () => {
    allBtn.style.display = 'none';
    const stopBtn = h('button', { class: 'btn small', onclick: () => window._bgAllStop && window._bgAllStop() }, '⏹ Остановить');
    const txt = h('div', { class: 'small dim' }), bar = h('div', { class: 'bgsbar one' }, h('i'));
    allProg.replaceChildren(txt, bar, stopBtn);
    const mode = (bgGet('bgKind') || 'photo') === 'video' ? 'video' : 'orig';
    const st = await bgDownloadAll(s => {
      const got = s.bytes + (s.cur || 0), sec = (Date.now() - s.t0) / 1000, sp = got / Math.max(sec, .5), left = Math.max(0, (s.totalB - got) / Math.max(sp, 1));
      txt.textContent = `Скачиваю ${mode === 'video' ? 'видео' : 'оригиналы'}: ${s.done + s.fail} из ${s.n} · ${mb(got)} из ${mb(s.totalB)}` + (sec > 3 && left > 1 ? ` · осталось ~${left > 90 ? Math.round(left / 60) + ' мин' : Math.round(left) + ' сек'}` : '');
      bar.firstChild.style.width = Math.min(100, got / Math.max(s.totalB, 1) * 100) + '%';
    }, mode);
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
  const card = (v, name, thumb) => h('button', { type: 'button', class: 'bgcard' + (cur() === v ? ' sel' : ''), title: String(name || '').length > 18 ? name : null, 'data-v': v, onclick: () => pick(v), onmouseenter: () => hov(v), onmouseleave: unhov },
    h('div', { class: 'bgthumb', style: thumb ? `background-image:${bgCss(thumb)}` : '' }, thumb ? '' : h('b', {}, '∅')), h('span', {}, name));
  grid.append(card('', 'Без фона', ''));
  const bgOrder = () => {
    const m = sortGet('bggrid', 'default'), has = k => id => BGS.items.some(x => x.kind === k && (k === 'orig' ? x.id === id : x.bg === id));
    const nm = b => window.tr ? tr(b.name) : b.name;
    if (m === 'name') return BG_LIST.slice().sort((a, b) => ncmp(nm(a), nm(b)));
    if (m === 'orig') { const f = has('orig'); return BG_LIST.slice().sort((a, b) => (f(b.id) ? 1 : 0) - (f(a.id) ? 1 : 0)); }
    if (m === 'video') { const f = has('video'); return BG_LIST.slice().sort((a, b) => (f(b.id) ? 1 : 0) - (f(a.id) ? 1 : 0)); }
    return BG_LIST;
  };
  const bgFirst = h('span', { style: 'display:none' }); grid.append(bgFirst);
  const fillBg = () => { grid.querySelectorAll('.bgcard.bgl').forEach(c => c.remove()); let at = bgFirst; for (const b of bgOrder()) { const c = card(b.id, b.name, `bg/t/${b.id}.webp`); c.classList.add('bgl'); at.after(c); at = c; } if (window.i18nApply) i18nApply(grid); };
  fillBg();
  const own = h('button', { type: 'button', class: 'bgcard', title: 'Своя картинка или видео с компьютера — копия ляжет в зашифрованное хранилище', 'data-v': '__file', onclick: async () => {
    const p = await api.pickFile('Картинка или видео для фона', [{ name: 'Картинки и видео', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif', 'mp4', 'webm'] }, { name: 'Картинки', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }, { name: 'Видео', extensions: ['mp4', 'webm'] }]);
    if (!p) return;
    const id = await bgImportOwn(p); if (!id) return;
    const it = bgItem(id); own.before(card(id, it ? it.name : 'Свой фон', it && it.thumb)); pick(id);
  } }, h('div', { class: 'bgthumb' }, h('b', {}, '📁')), h('span', {}, 'Свой фон / видео…'));
  BGS.items.filter(x => /^own/.test(x.kind)).forEach(x => grid.append(card(x.id, (x.kind === 'ownvideo' ? '🎬 ' : '') + x.name, x.thumb)));
  grid.append(own);
  bgQualityHint(cur(), q);
  drawPrevRef = () => drawPrev();
  const onStore = () => { if (!document.body.contains(grid)) return bgListeners.delete(onStore); drawPrev(); };
  bgListeners.add(onStore);
  setTimeout(() => drawPrev(), 60);
  const top = h('div', { class: 'bgtop' }, prev, h('div', { class: 'bgtopside' }, prevName,
    h('p', { class: 'hint small left' }, 'Наведи на картинку — фон сразу появится за окном настроек и здесь. Клик — выбрать.'),
    kindRow, qRow, fRow, autoHint,
    status, h('div', { class: 'bgbtns' }, dlBtn),
    h('button', { class: 'btn', type: 'button', onclick: look }, ico('eye', 'xs'), ' Посмотреть на весь экран'), allBtn, allProg,
    h('button', { class: 'btn', type: 'button', onclick: () => openBgStore(async () => {
      // фон мог удалиться — убрать его карточку
      grid.querySelectorAll('.bgcard[data-v^="u-"]').forEach(c => { if (!bgItem(c.dataset.v)) c.remove(); });
      if (/^u-/.test(cur()) && !bgItem(cur())) pick('');
      drawPrev();
    }) }, ico('box', 'xs'), ' Хранилище фонов')));
  const bgSortEl = sortSel('bggrid', [['default', 'Как в программе'], ['name', 'По названию'], ['orig', 'Скачанные в 4K сверху'], ['video', 'С живым видео сверху']], 'default', () => fillBg(), 'right');
  const grp = G(`Фон (${BG_LIST.length} картинок 4K)`, top, h('div', { class: 'sortrow' }, h('span', { class: 'grow' }), bgSortEl), grid, q,
    Row(F('select', 'display.bgFit', 'Как разместить', { options: [['cover', 'Заполнить (по умолчанию)'], ['contain', 'Вписать целиком'], ['fill', 'Растянуть'], ['center', 'По центру'], ['tile', 'Плиткой']], live }),
      F('select', 'display.bgPos', 'Что держать в кадре', { options: [['auto', 'Главное на фото (авто)'], ['center', 'Центр'], ['top', 'Верх'], ['bottom', 'Низ'], ['left', 'Левый край'], ['right', 'Правый край']], live })),
    Row(F('range', 'display.bgDim', 'Затемнение', { min: 0, max: 85, step: 5, fmt: v => v + '%', live }), F('range', 'display.bgBlur', 'Размытие', { min: 0, max: 20, fmt: v => v ? v + ' px' : 'нет', live })),
    Hint('Фон подстраивается под любой экран — ноутбук, Full HD, 2K, 4K, широкий 21:9. Работает с любым оформлением. Пока стоит фото, «живые» волны на главном экране выключены. Оригиналы 4K и свои фоны хранятся зашифрованными — на другом ПК не откроются.'));
  a.splice(1, 0, grp);
  return a;
};

// закрыли настройки, пока мышь была над карточкой — убрать предпросмотр и вернуть сохранённый фон
document.getElementById('dlgSettings') && document.getElementById('dlgSettings').addEventListener('closed', () => { if (bgHover != null) { bgHover = null; applyPhotoBg(); } });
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
