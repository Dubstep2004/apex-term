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

const bgGet = k => { try { return getD('display.' + k); } catch { return (sub('display') || {})[k]; } };
const bgUrl = v => !v ? '' : /^\d\d$/.test(v) ? `bg/${v}.webp` : v;
const bgCss = v => `url("${String(v).replace(/"/g, '%22')}")`;
let bgHover = null; // наведение на карточку в настройках — показать фон сразу
const photoOn = () => !!(bgHover != null ? bgHover : bgGet('bgPhoto'));

function bgStyle(el, v, scale = 1) {
  const fit = bgGet('bgFit') || 'cover', posSel = bgGet('bgPos') || 'auto', blur = (+bgGet('bgBlur') || 0) * scale, dim = +bgGet('bgDim');
  const item = BG_LIST.find(b => b.id === v);
  const pos = posSel === 'auto' ? (item ? item.pos : 'center') : { center: 'center', top: 'center top', bottom: 'center bottom', left: 'left center', right: 'right center' }[posSel] || 'center';
  const st = el.style;
  st.backgroundImage = v ? bgCss(bgUrl(v)) : '';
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
  if (!v) { if (L) L.remove(); root.classList.remove('photo'); return; }
  if (!L) { L = h('div', { id: 'photoBg' }); document.body.prepend(L); }
  const blur = bgStyle(L, v);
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

// предупреждение, если своя картинка меньше экрана
function bgQualityHint(v, el) {
  el.textContent = '';
  if (!v || /^\d\d$/.test(v)) return;
  const img = new Image();
  img.onload = () => {
    const need = Math.round(screen.width * devicePixelRatio);
    el.textContent = img.naturalWidth < need * 0.75 ? `⚠ Картинка ${img.naturalWidth}×${img.naturalHeight} меньше экрана (${need} px по ширине) — может выглядеть мутно. Лучше взять побольше.` : `✓ Картинка ${img.naturalWidth}×${img.naturalHeight} — чёткая для этого экрана`;
  };
  img.onerror = () => { el.textContent = '⚠ Не получилось открыть картинку'; };
  img.src = bgUrl(v);
}

// Настройки → Вид → «Фон»
const _buildDisplay19 = BUILD.display;
BUILD.display = async function () {
  const a = await _buildDisplay19();
  let drawPrevRef = () => { };
  const live = () => { previewTheme(); applyPhotoBg(); drawPrevRef(); if (window.fxAnimApply) fxAnimApply(); if (typeof liveHome === 'function') liveHome(); };
  const cur = () => bgGet('bgPhoto') || '';
  const q = h('p', { class: 'hint small left bgq' });
  const grid = h('div', { class: 'bggrid' });
  const prev = h('div', { class: 'bgprev' }, h('div', { class: 'bgprevimg' }), h('div', { class: 'bgprevui' }, h('i', { class: 'm' }), h('i', { class: 't' }), h('i', { class: 's' }), h('div', { class: 'c' }, h('b'), h('i'), h('i'))));
  const prevName = h('div', { class: 'bgprevname' });
  const drawPrev = (v = bgHover != null ? bgHover : cur()) => {
    const img = prev.querySelector('.bgprevimg'); bgStyle(img, v, prev.clientWidth ? prev.clientWidth / screen.width : 0.15);
    prev.classList.toggle('none', !v); prev.classList.toggle('lightp', document.documentElement.classList.contains('light'));
    const it = BG_LIST.find(b => b.id === v); prevName.textContent = !v ? 'Без фона' : it ? `${it.id}. ${it.name}` : 'Свой фон';
  };
  const look = () => {
    const d = $('#dlgSettings'); d.classList.add('bglook');
    const tip = h('div', { class: 'bglooktip' }, '👁 Так будет выглядеть программа. Клик или любая клавиша — назад в настройки'); document.body.append(tip);
    const back = e => { if (e) { e.preventDefault(); e.stopPropagation(); } d.classList.remove('bglook'); tip.remove(); removeEventListener('mousedown', back, true); removeEventListener('keydown', back, true); };
    setTimeout(() => { addEventListener('mousedown', back, true); addEventListener('keydown', back, true); }, 50);
  };
  const pick = v => { setD('display.bgPhoto', v); bgHover = null; setTimeout(() => drawPrev(v), 0); grid.querySelectorAll('.bgcard').forEach(c => c.classList.toggle('sel', c.dataset.v === v || (c.dataset.v === '__file' && v && !/^\d\d$/.test(v)))); bgQualityHint(v, q); live(); };
  const hov = v => { bgHover = v; previewTheme(); drawPrev(v); }, unhov = () => { bgHover = null; previewTheme(); drawPrev(); };
  const card = (v, name, thumb) => h('button', { type: 'button', class: 'bgcard' + (cur() === v ? ' sel' : ''), title: name, 'data-v': v, onclick: () => pick(v), onmouseenter: () => hov(v), onmouseleave: unhov },
    h('div', { class: 'bgthumb', style: thumb ? `background-image:${bgCss(thumb)}` : '' }, thumb ? '' : h('b', {}, '∅')), h('span', {}, name));
  grid.append(card('', 'Без фона', ''));
  BG_LIST.forEach(b => grid.append(card(b.id, b.name, `bg/t/${b.id}.webp`)));
  const own = h('button', { type: 'button', class: 'bgcard' + (cur() && !/^\d\d$/.test(cur()) ? ' sel' : ''), title: 'Своя картинка с компьютера', 'data-v': '__file', onclick: async () => {
    const p = await api.pickFile('Картинка для фона', [{ name: 'Картинки', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }]);
    if (p) pick('file:///' + p.replace(/\\/g, '/'));
  } }, h('div', { class: 'bgthumb' }, h('b', {}, '📁')), h('span', {}, 'Свой фон…'));
  grid.append(own);
  bgQualityHint(cur(), q);
  drawPrevRef = () => drawPrev();
  setTimeout(() => drawPrev(), 60);
  const top = h('div', { class: 'bgtop' }, prev, h('div', { class: 'bgtopside' }, prevName,
    h('p', { class: 'hint small left' }, 'Наведи на картинку — фон сразу появится за окном настроек и здесь. Клик — выбрать.'),
    Btn('👁 Посмотреть на весь экран', look)));
  const grp = G(`Фон (${BG_LIST.length} картинок 4K)`, top, grid, q,
    Row(F('select', 'display.bgFit', 'Как разместить', { options: [['cover', 'Заполнить (по умолчанию)'], ['contain', 'Вписать целиком'], ['fill', 'Растянуть'], ['center', 'По центру'], ['tile', 'Плиткой']], live }),
      F('select', 'display.bgPos', 'Что держать в кадре', { options: [['auto', 'Главное на фото (авто)'], ['center', 'Центр'], ['top', 'Верх'], ['bottom', 'Низ'], ['left', 'Левый край'], ['right', 'Правый край']], live })),
    Row(F('range', 'display.bgDim', 'Затемнение', { min: 0, max: 85, step: 5, fmt: v => v + '%', live }), F('range', 'display.bgBlur', 'Размытие', { min: 0, max: 20, fmt: v => v ? v + ' px' : 'нет', live })),
    Hint('Фон подстраивается под любой экран — ноутбук, Full HD, 2K, 4K, широкий 21:9. Работает с любым оформлением. Пока стоит фото, «живые» волны на главном экране выключены.'));
  a.splice(1, 0, grp);
  return a;
};

document.getElementById('dlgSettings') && document.getElementById('dlgSettings').addEventListener('closed', () => { bgHover = null; });
// при запуске и после сохранения настроек
if (typeof applyUI === 'function') { const _applyUI19 = applyUI; applyUI = function () { const r = _applyUI19.apply(this, arguments); applyPhotoBg(); return r; }; }
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', applyPhotoBg) : applyPhotoBg();
