// APEX Term 1.5.2 — флаги стран по IP сервера и фильтр по стране.
// Страна определяется на компьютере по встроенной базе DB-IP Lite (CC BY 4.0) — IP никуда не отправляются.
'use strict';

function uiLang() { try { return localStorage.getItem('apex-lang') || 'ru'; } catch { return 'ru'; } }
const RU_NAMES = (() => { try { return new Intl.DisplayNames(['ru'], { type: 'region' }); } catch { return null; } })();
const EN_NAMES = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; } })();
function countryName(code, lang) {
  if (!code) return '';
  lang = lang || uiLang();
  if (code === 'LAN') return lang === 'en' ? 'Local network' : 'Локальная сеть';
  try { return ((lang === 'en' ? EN_NAMES : RU_NAMES) || {}).of ? (lang === 'en' ? EN_NAMES : RU_NAMES).of(code) : code; } catch { return code; }
}
window.countryName = countryName;
// слова для поиска: «германия», «germany», «de»
window.countryWords = code => code ? `${countryName(code, 'ru')} ${countryName(code, 'en')} ${code}`.toLowerCase() : '';
const SRC_TXT = { name: 'по названию сессии', ip: 'по IP (встроенная база)', web: 'по IP (уточнено через ipinfo.io)', manual: 'выбрано вручную' };
function flagEl(code, cls = '', src = '') {
  if (!code || sub('display').flags === false) return null;
  const title = countryName(code, uiLang()) + (SRC_TXT[src] ? ' — ' + SRC_TXT[src] : '');
  if (code === 'LAN') return h('span', { class: 'flag lan ' + cls, title }, '⌂');
  const img = h('img', { class: 'flag ' + cls, src: `flags/${code.toLowerCase()}.svg`, alt: code, title, draggable: 'false' });
  img.onerror = () => img.remove();
  return img;
}
window.flagEl = flagEl;

// ---------- флаги в списке, на вкладках, в «Избранном», в недавних и в сейфе ----------
function decorateFlags(root = document) {
  if (sub('display').flags === false || !S || S.locked) return;
  root.querySelectorAll('#tree .node[data-sid]').forEach(n => {
    if (n.querySelector('.flag')) return;
    const s = S.sessions.find(x => x.id === n.dataset.sid); const f = s && flagEl(s.country, '', s.countrySrc);
    const nm = n.querySelector('.nm'); if (f && nm) nm.before(f);
  });
  for (const t of tabs.values()) {
    if (!t.tabEl || !t.session || t.tabEl.querySelector('.flag')) continue;
    const s = S.sessions.find(x => x.id === t.session.id); const f = s && flagEl(s.country, 'tabflag');
    const tn = t.tabEl.querySelector('.tn'); if (f && tn) tn.before(f);
  }
}
const _renderTreeG = renderTree;
renderTree = function () { _renderTreeG(); decorateFlags(); renderCountryBar(); };
const _renderFavG = renderFav;
renderFav = function () {
  _renderFavG();
  const box = $('#favBox'); if (!box || !S) return;
  // строки избранного идут в том же порядке, что и сессии — ищем по названию внутри строки
  box.querySelectorAll('.favrow:not(.cmd)').forEach(r => {
    if (r.querySelector('.flag')) return;
    const nm = r.querySelector('.fnm'); if (!nm) return;
    const s = S.sessions.find(x => x.name === nm.textContent); const f = s && flagEl(s.country);
    if (f) nm.before(f);
  });
};
const _renderRecentG = renderRecent;
renderRecent = function () {
  _renderRecentG();
  const list = (set().recent || []).map(id => S.sessions.find(s => s.id === id)).filter(Boolean);
  $$('#recent .rc').forEach((el, i) => { const s = list[i]; const f = s && flagEl(s.country, 'rcflag'); const b = el.querySelector('b'); if (f && b && !b.querySelector('.flag')) b.prepend(f); });
};
const _setStatusG = setStatus;
setStatus = function (t, st) { _setStatusG(t, st); decorateFlags(); };

// ---------- фильтр по стране над списком сессий ----------
window.COUNTRY_FILTER = '';
function renderCountryBar() {
  const pane = $('#pane-sessions'); if (!pane || !S || S.locked) return;
  let bar = $('#countryBar');
  const counts = {};
  for (const s of S.sessions) if (s.country) counts[s.country] = (counts[s.country] || 0) + 1;
  const codes = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || countryName(a).localeCompare(countryName(b), 'ru'));
  if (codes.length < 2 && !COUNTRY_FILTER || sub('display').flags === false) { if (bar) bar.remove(); return; }
  if (!bar) { bar = h('div', { id: 'countryBar' }); pane.insertBefore(bar, $('#tree')); }
  bar.innerHTML = '';
  const cur = COUNTRY_FILTER;
  const btn = h('button', { class: 'cfbtn' + (cur ? ' on' : ''), type: 'button', title: 'Показать серверы одной страны' },
    cur ? flagEl(cur) : h('span', { class: 'cfg' }, '🌍'), h('span', {}, cur ? `${countryName(cur)} (${counts[cur] || 0})` : `Все страны (${codes.length})`), h('span', { class: 'cfv' }, '▾'));
  btn.onclick = () => countryMenu(btn, codes, counts);
  bar.append(btn);
  if (cur) bar.append(h('button', { class: 'cfx', type: 'button', title: 'Сбросить фильтр', onclick: () => { COUNTRY_FILTER = ''; renderTree(); } }, '✕'));
  // быстрые флажки самых частых стран
  const quick = h('div', { class: 'cfquick' });
  for (const c of codes.slice(0, 8)) { const f = flagEl(c); if (!f) continue; quick.append(h('button', { class: 'cfq' + (cur === c ? ' on' : ''), type: 'button', title: `${countryName(c)}: ${counts[c]}`, onclick: () => { COUNTRY_FILTER = cur === c ? '' : c; renderTree(); } }, f, h('small', {}, counts[c]))); }
  bar.append(quick);
}
function countryMenu(anchor, codes, counts) {
  $('#cfMenu')?.remove();
  const r = anchor.getBoundingClientRect();
  const m = h('div', { id: 'cfMenu', style: `left:${r.left}px;top:${r.bottom + 4}px;min-width:${Math.max(220, r.width)}px` },
    h('div', { class: 'cfi' + (!COUNTRY_FILTER ? ' on' : ''), onclick: () => pick('') }, h('span', { class: 'cfg' }, '🌍'), h('span', { class: 'grow' }, 'Все страны'), h('small', {}, S.sessions.length)),
    ...codes.map(c => h('div', { class: 'cfi' + (COUNTRY_FILTER === c ? ' on' : ''), onclick: () => pick(c) }, flagEl(c), h('span', { class: 'grow' }, countryName(c)), h('small', {}, counts[c]))));
  function pick(c) { COUNTRY_FILTER = c; m.remove(); renderTree(); }
  document.body.append(m);
  setTimeout(() => document.addEventListener('mousedown', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', off); } }), 0);
}

// ---------- выбор страны вручную ----------
const ALL_CODES = (() => { const out = []; for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) { const c = String.fromCharCode(a, b); const n = countryName(c); if (n && n !== c) out.push(c); } return out; })();
function countryDialog(s) {
  const list = h('div', { class: 'cdlist' });
  const q = h('input', { placeholder: '🔍 Страна, например: Германия', class: 'cdq' });
  const auto = h('div', { class: 'cfi' + (!s.countryManual ? ' on' : '') }, h('span', { class: 'cfg' }, '🤖'), h('span', { class: 'grow' }, 'Авто — по названию сессии или IP'), h('small', {}, s.countryManual ? '' : (countryName(s.country) || 'не определена')));
  const choose = async code => { const r = await api.geoSet(s.id, code); if (r.ok) { S = r.store; renderTree(); renderRecent(); if (code === 'auto') await refillGeo(true); hideModal('#dlgTool'); toast(code === 'auto' ? 'Страна будет определяться по IP' : `Флаг: ${countryName(code)}`); } };
  auto.onclick = () => choose('auto');
  const fill = () => {
    list.innerHTML = ''; const v = q.value.trim().toLowerCase();
    for (const c of ['LAN', ...ALL_CODES.sort((a, b) => countryName(a).localeCompare(countryName(b), 'ru'))]) {
      if (v && !countryWords(c).includes(v)) continue;
      list.append(h('div', { class: 'cfi' + (s.countryManual && s.country === c ? ' on' : ''), onclick: () => choose(c) }, flagEl(c) || h('span', { class: 'cfg' }, '🏳'), h('span', { class: 'grow' }, countryName(c)), h('small', {}, c === 'LAN' ? '' : c)));
    }
  };
  q.oninput = fill; fill();
  toolDialog('🏳 Страна (флаг) — ' + (s.name || ''), h('p', { class: 'hint small left' }, 'Флаг ставится сам: сначала по стране в названии сессии («#1 Германия», «DE-2»), иначе по IP. Базы IP иногда ошибаются у хостингов — тогда выберите страну здесь или включите уточнение через интернет в Настройки → Вид.'), auto, q, list);
  setTimeout(() => q.focus(), 50);
}
async function addCountryToName(s) {
  if (!s.country || s.country === 'LAN') return toast('Страна ещё не определена');
  const n = countryName(s.country);
  if ((s.name || '').toLowerCase().includes(n.toLowerCase())) return toast('Страна уже есть в названии');
  S = await api.saveSession({ ...s, name: `${s.name} (${n})`, password: null }); renderTree(); renderRecent();
}
if (window.X14) {
  const _si = X14.sessItems;
  X14.sessItems = s => [..._si(s), ...(s.host && !['file', 'shell', 'wsl', 'serial', 'browser', 's3'].includes(s.type) ? [
    { label: '🏳 Страна (флаг)…', fn: () => countryDialog(s) },
    ...(s.country && s.country !== 'LAN' ? [{ label: `✎ Добавить «${countryName(s.country)}» в название`, fn: () => addCountryToName(s) }] : [])] : [])];
}

// ---------- определение страны ----------
async function refillGeo(force) {
  if (!S || S.locked || S.vaultLocked || sub('display').flags === false) return;
  try { const r = await api.geoFill(!!force); if (r && r.changed && r.store) { S = r.store; renderTree(); renderRecent(); decorateFlags(); } } catch { }
}
window.refillGeo = refillGeo;
setInterval(() => refillGeo(), 15000);
const _setOkG = $('#setOk').onclick;
$('#setOk').onclick = async function () { const before = !!sub('display').flagsWeb; await _setOkG.call(this); if (!!sub('display').flagsWeb !== before) setTimeout(() => refillGeo(), 300); };
const _bootG = boot;
boot = async function () { await _bootG(); setTimeout(() => refillGeo(), 1200); };

// настройка
Object.assign(DEF, { 'display.flags': true, 'display.flagsWeb': false });
const _bDisplayG = BUILD.display;
BUILD.display = async function () {
  const base = await _bDisplayG.call(this);
  const info = await api.geoInfo().catch(() => ({}));
  return [...base, G('🏳 Флаги стран',
    F('check', 'display.flags', 'Флаг страны сервера рядом с названием'),
    F('check', 'display.flagsWeb', 'Уточнять страну через интернет (ipinfo.io) — точнее для серверов хостингов'),
    Hint('Порядок: страна, выбранная вручную → страна в названии сессии («#1 Германия», «Нода Финляндии», «DE-2», 🇩🇪) → IP. Встроенная база смотрит, где IP зарегистрирован, а хостинги часто ставят серверы в другой стране — уточнение через интернет это исправляет, но IP-адреса серверов (без паролей) отправляются сервису ipinfo.io.'),
    Row(Btn('🔄 Определить страны заново', async () => { toast('Определяю страны серверов…'); await refillGeo(true); toast('Готово ✔'); })),
    Hint(`Страна определяется на этом компьютере по базе ${info.src || 'DB-IP Lite'} — IP-адреса никуда не отправляются. IP Geolocation by DB-IP (db-ip.com), лицензия CC BY 4.0. Флаги: flag-icons (MIT). Поменять страну вручную: правый клик по сессии → «Страна (флаг)».`))];
};
