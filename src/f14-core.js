// APEX Term 1.4 — значки, статус серверов, вкладки (закрепление, группы), режим скрытия IP, сейф паролей,
// горячие клавиши, подсказки, статистика, достижения, пасхалка, анимированные фоны, редактор оформления,
// обновления с докачкой, резервные копии, журнал ошибок, самопроверка.
'use strict';

// ---------- журнал ошибок окна ----------
window.addEventListener('error', e => { try { api.logError(e.filename ? e.filename.split('/').pop() + ':' + e.lineno : 'window', (e.error && e.error.stack) || e.message); } catch { } });
window.addEventListener('unhandledrejection', e => { try { const m = String((e.reason && e.reason.stack) || e.reason); if (!/Приложение заблокировано/.test(m)) api.logError('promise', m); } catch { } });

window.X14 = window.X14 || {};
const esc14 = t => String(t == null ? '' : t);

// ================= ЗНАЧКИ =================
const FOLDER_COLORS = [['yellow', '#f5c542', '#c99a12'], ['blue', '#6cc4f0', '#2f8fc4'], ['green', '#3ec74a', '#22862c'], ['white', '#e9edf2', '#9aa5b5'], ['red', '#ef4444', '#a51d1d'], ['purple', '#b38cf0', '#7a4fc4'], ['pink', '#f6b8d1', '#d0709a'], ['orange', '#ff9a3c', '#c8641a'], ['teal', '#2ec4b6', '#1a8a80'], ['black', '#4b5563', '#1f2937']];
const EMBLEMS = ['🖼', 'ℹ', '💡', '🌐', '🔍', '📈', '🔒', '🎵', '🖨', '🏃', '🌡', '🌙', '⚠', '🔧', '📄', '🔨', '🐧', '🪟', '🤖', '🍎', '🎩', '🐳', '🍓', '🧲', '🎨', '📶', '📊', '👥', '🔥', '⭐', '📦', '💗', '🏠', '☁', '🛡', '🎮', '💾', '🔑', '🧪', '🚀', '⚡', '🎯', '💬', '📡', '🛰', '🗄', '🧰', '🐍', '☕', '🦊', '🇷🇺', '🇩🇪', '🇺🇸', '🇳🇱', '🇫🇮', '🇫🇷', '🇬🇧', '🇯🇵'];
const BUILTIN_ICONS = ['key', 'session', 'servers', 'sftp', 'globe', 'telnet', 'rdp', 'vnc', 'ftp', 'serial', 'file', 'shell', 'mosh', 's3', 'wsl', 'local', 'tunnel', 'star', 'lock', 'shield', 'fire', 'users', 'cron', 'ssl', 'pkg', 'stats', 'trophy', 'palette', 'vault', 'bug', 'games', 'cpu', 'ram', 'disk', 'home', 'mon', 'github', 'camera'];
let CUSTOM_ICONS = [];
function folderSvg(c1, c2) { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M2 8a2 2 0 012-2h8l3 3h13a2 2 0 012 2v14a2 2 0 01-2 2H4a2 2 0 01-2-2z" fill="${c1}" stroke="${c2}" stroke-width="1.5"/><path d="M2 12h28" stroke="${c2}" stroke-width="1" opacity=".5"/></svg>`; }
function monSvg() { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="19" rx="2" fill="#eef4fb" stroke="#7f97bb" stroke-width="1.6"/><rect x="5" y="7" width="22" height="13" fill="#dfe9f6"/><rect x="12" y="23" width="8" height="3" fill="#9fb6d6"/><rect x="8" y="26" width="16" height="2" rx="1" fill="#7f97bb"/></svg>`; }
const svgUrl = s => `url("data:image/svg+xml;utf8,${encodeURIComponent(s)}")`;
// спецификация значка: f:<цвет>[:<эмблема>] — папка, m:<эмблема> — монитор, e:<эмблема> — значок, i:<имя> — встроенный, c:<файл> — свой
function iconEl(spec, fallback) {
  if (!spec) return ico(fallback || 'key');
  const [k, a, b] = String(spec).split(':');
  const el = h('i', { class: 'ico nico' });
  if (k === 'f') { const c = FOLDER_COLORS.find(x => x[0] === a) || FOLDER_COLORS[0]; el.style.backgroundImage = svgUrl(folderSvg(c[1], c[2])); if (b) el.append(h('b', {}, b)); }
  else if (k === 'm') { el.style.backgroundImage = svgUrl(monSvg()); el.append(h('b', { class: 'mid' }, a)); }
  else if (k === 'e') { el.classList.add('emoji'); el.textContent = a; }
  else if (k === 'i') return ico(a);
  else if (k === 'c') { const ci = CUSTOM_ICONS.find(x => x.id === a); if (!ci) return ico(fallback || 'key'); el.style.backgroundImage = `url("${ci.url}")`; }
  else return ico(fallback || 'key');
  return el;
}
window.iconEl = iconEl;
async function iconPicker(title, cur, forFolder) {
  CUSTOM_ICONS = await api.iconsList();
  return new Promise(res => {
    let picked = cur || '';
    const grid = h('div', {}), done = v => { d.remove(); if (v) { const r = [v, ...(set().iconRecent || []).filter(x => x !== v)].slice(0, 16); saveSettings({ iconRecent: r }).catch(() => { }); } res(v); };
    const cell = spec => { const c = h('button', { type: 'button', class: 'icell' + (spec === cur ? ' sel' : ''), title: spec || 'по умолчанию', onclick: () => done(spec) }, spec ? iconEl(spec) : h('span', { class: 'dim small' }, 'обычный')); return c; };
    const sec = (t, items) => h('div', {}, h('div', { class: 'igroup' }, t), h('div', { class: 'igrid' }, items));
    const custom = () => sec('Свои значки', [...CUSTOM_ICONS.map(x => { const c = cell('c:' + x.id); c.oncontextmenu = async e => { e.preventDefault(); if (confirm('Удалить этот значок?')) { CUSTOM_ICONS = await api.iconsRemove(x.id); render(); } }; return c; }),
      h('button', { type: 'button', class: 'icell add', title: 'Добавить картинку (PNG, ICO, SVG, JPG)', onclick: async () => { CUSTOM_ICONS = await api.iconsAdd(); render(); } }, '＋')]);
    const render = () => {
      grid.innerHTML = '';
      const fold = [cell(''), ...FOLDER_COLORS.map(c => cell('f:' + c[0])), ...EMBLEMS.slice(0, 40).map(e => cell('f:white:' + e))];
      const mons = EMBLEMS.map(e => cell('m:' + e));
      const plain = [...BUILTIN_ICONS.map(n => cell('i:' + n)), ...EMBLEMS.map(e => cell('e:' + e))];
      const rec = (set().iconRecent || []).filter(v => forFolder ? /^(f:|e:|i:|c:)/.test(v) : true).slice(0, 16);
      if (rec.length) grid.append(sec('🕘 Недавние', rec.map(v => cell(v))));
      if (forFolder) grid.append(sec('Папки', fold), sec('Значки', plain), custom());
      else grid.append(sec('Компьютеры', [cell(''), ...mons]), sec('Значки', plain), sec('Папки', fold.slice(1)), custom());
      if (window.i18nApply) i18nApply(grid);
    };
    render();
    const d = h('div', { class: 'modal show', style: 'z-index:65' }, h('div', { class: 'dlg wide iconpick' }, h('div', { class: 'dlgtitle' }, title, h('button', { class: 'x', onclick: () => done(null) }, '✕')),
      h('div', { class: 'dlgbody' }, h('p', { class: 'hint small' }, 'Выберите значок. Свой значок — кнопка «＋», удалить свой — правый клик.'), grid),
      h('div', { class: 'dlgfoot' }, h('button', { class: 'btn cancel', onclick: () => done(null) }, '✖ Отмена'))));
    d.addEventListener('keydown', e => { if (e.key === 'Escape') done(null); });
    document.body.append(d);
  });
}
window.renderIconPreview = () => { const p = $('#fIconPrev'); if (!p) return; p.innerHTML = ''; p.append(iconEl(sessIconDraft, editType ? sessIcon({ type: editType }) : 'key')); };
$('#fIconBtn').onclick = async () => { const v = await iconPicker('Значок сессии', sessIconDraft, false); if (v != null) { sessIconDraft = v; renderIconPreview(); } };
$('#fShortcut').onclick = async () => { if (!editing) return toast('Сначала сохраните сессию (OK), потом создайте ярлык'); const r = await api.shortcut(editing.id); toast(r.ok ? 'Ярлык создан на рабочем столе' : r.error); };
$$('.type').forEach(b => b.addEventListener('click', () => setTimeout(renderIconPreview, 0)));

// ================= СТАТУС СЕРВЕРОВ (точки в списке) =================
const STATUS = {};
const pingable = s => s.host && !['file', 'shell', 'wsl', 'serial', 'browser', 's3'].includes(s.type);
function applyStatusDots() {
  if (sub('misc').statusEvery === 0) return;
  $$('#tree .node[data-sid]').forEach(n => {
    const d = n.querySelector('.dot'); if (!d) return; const v = STATUS[n.dataset.sid];
    d.classList.toggle('up', typeof v === 'number'); d.classList.toggle('down', v === false);
    if (v !== undefined) d.title = v === false ? 'Не отвечает' : v === null ? '' : `Доступен · ${v} мс`;
  });
}
let statusTimer = null, statusBusy = false;
async function checkStatuses() {
  if (statusBusy || !S || S.locked || document.hidden) return;
  const every = sub('misc').statusEvery; if (every === 0) return;
  statusBusy = true;
  try { Object.assign(STATUS, await api.statusCheck(S.sessions.filter(pingable).map(s => ({ id: s.id, host: s.host, port: s.port || 22 })))); applyStatusDots(); } catch { }
  statusBusy = false;
}
function armStatus() { clearInterval(statusTimer); const every = sub('misc').statusEvery; if (every === 0) { $$('#tree .dot').forEach(d => d.classList.remove('up', 'down')); return; } statusTimer = setInterval(checkStatuses, (every || 60) * 1000); setTimeout(checkStatuses, 1500); }
const _renderTree14 = renderTree;
renderTree = function () {
  _renderTree14();
  applyStatusDots();
  if (document.documentElement.classList.contains('privacy')) $$('#tree .node[data-sid]').forEach(n => { const s = S.sessions.find(x => x.id === n.dataset.sid); n.title = s ? s.name + (s.note ? '\n' + s.note : '') : ''; });
};

// ================= МЕНЮ СЕССИЙ, ПАПОК, ВКЛАДОК =================
X14.sessItems = s => [
  '-',
  ...(s.host && s.type !== 'browser' ? [{ label: '⎘ Копировать IP', fn: () => { api.clipWrite(s.host); toast('IP скопирован'); } }] : []),
  ...(s.user && s.host ? [{ label: '⎘ Копировать логин', fn: () => { api.clipWrite(s.user); toast('Логин скопирован'); } }, { label: '⎘ Копировать user@host', fn: () => { api.clipWrite(`${s.user}@${s.host}`); toast('Скопировано'); } },
    { label: `⎘ Копировать команду ssh`, fn: () => { api.clipWrite(`ssh ${s.port && +s.port !== 22 ? '-p ' + s.port + ' ' : ''}${s.user}@${s.host}`); toast('Команда скопирована'); } }] : []),
  { label: '🎨 Значок сессии…', fn: async () => { const v = await iconPicker('Значок сессии «' + s.name + '»', s.icon, false); if (v != null) { S = await api.saveSession({ ...s, icon: v, password: null }); renderTree(); } } },
  ...(s.host && pingable(s) ? [{ label: '🔎 WHOIS / чёрные списки', fn: () => toolDnsbl(s.host) }] : [])
];
X14.folderItems = f => f ? [
  '-',
  { label: '🎨 Значок папки…', fn: async () => { const cur = (set().folderIcons || {})[f] || ((set().folderColors || {})[f] === 'red' ? 'f:red' : ''); const v = await iconPicker('Значок папки «' + f.split('/').pop() + '»', cur, true); if (v == null) return; const fi = { ...(set().folderIcons || {}) }; if (v) fi[f] = v; else delete fi[f]; const fc = { ...(set().folderColors || {}) }; delete fc[f]; await saveSettings({ folderIcons: fi, folderColors: fc }); renderTree(); } },
  { label: '📊 Экспорт серверов в Excel (CSV)', fn: () => api.exportCsv() }
] : ['-', { label: '📊 Экспорт серверов в Excel (CSV)', fn: () => api.exportCsv() }, { label: '⟳ Проверить доступность серверов', fn: () => { toast('Проверяю…'); checkStatuses(); } }];
const impRes = r => { S = r.store; renderTree(); toast(r.error || `Найдено: ${r.found || 0}, добавлено новых: ${r.count}`, 5000); };
X14.importItems = () => [
  { label: 'WinSCP', fn: async () => impRes(await api.importWinscp(false)) },
  { label: 'WinSCP (из файла WinSCP.ini)', fn: async () => impRes(await api.importWinscp(true)) },
  { label: 'SecureCRT', fn: async () => impRes(await api.importSecureCrt()) },
  { label: 'Termius / OpenSSH (~/.ssh/config)', fn: async () => impRes(await api.importSshConfig()) },
  { label: 'Таблица Excel / CSV', fn: async () => impRes(await api.importCsv()) }
];
const TAB_GROUPS = [['Работа', '#3b82f6'], ['VPN', '#22c55e'], ['Тест', '#f59e0b'], ['Личное', '#a855f7'], ['Важное', '#ef4444']];
function setTabGroup(t, g) {
  t.group = g; const el = t.tabEl;
  el.classList.toggle('grouped', !!g); el.style.setProperty('--grp', g ? g[1] : 'transparent'); el.dataset.grp = g ? g[0] : '';
  if (g) { const same = $$('#tabList .tab').filter(x => x !== el && x.dataset.grp === g[0]); if (same.length) same[same.length - 1].after(el); }
  renumberTabs();
}
function setPinned(t, on) {
  t.pinned = on; t.tabEl.classList.toggle('pinned', on);
  if (on) { const pins = $$('#tabList .tab.pinned').filter(x => x !== t.tabEl); if (pins.length) pins[pins.length - 1].after(t.tabEl); else $('#tabList').prepend(t.tabEl); }
  renumberTabs();
}
X14.tabItems = (t, el) => [
  '-',
  { label: t.pinned ? '📌 Открепить вкладку' : '📌 Закрепить вкладку', fn: () => setPinned(t, !t.pinned) },
  { label: '🏷 Группа вкладки…', fn: () => menu({ preventDefault() { }, stopPropagation() { }, clientX: el.getBoundingClientRect().left, clientY: el.getBoundingClientRect().bottom }, [
    { label: '— без группы —', fn: () => setTabGroup(t, null) },
    ...TAB_GROUPS.map(g => ({ label: `● ${g[0]}`, fn: () => setTabGroup(t, g) })),
    ...[...new Set([...tabs.values()].map(x => x.group).filter(g => g && !TAB_GROUPS.some(y => y[0] === g[0])).map(g => JSON.stringify(g)))].map(j => { const g = JSON.parse(j); return { label: `● ${g[0]}`, fn: () => setTabGroup(t, g) }; }),
    { label: '＋ Своя группа…', fn: async () => { const n = await prompt2('Новая группа', 'Название группы:'); if (n) setTabGroup(t, [n.slice(0, 20), `hsl(${Math.floor(Math.random() * 360)} 70% 55%)`]); } }]) },
  ...(t.term ? [{ label: '📷 Скриншот терминала', fn: () => termShot(t) }] : [])
];

// ================= РЕЖИМ СКРЫТИЯ IP =================
function setPrivacy(on, silent) {
  document.documentElement.classList.toggle('privacy', on);
  try { localStorage.setItem('apex-privacy', on ? '1' : ''); } catch { }
  renderTree();
  if (!silent) toast(on ? '🙈 Режим скрытия включён: IP и логины размыты (в самом терминале текст не скрывается)' : 'Режим скрытия выключен', 4500);
  if (on && window.ach) ach('privacy');
}
const isPrivacy = () => document.documentElement.classList.contains('privacy');
try { if (localStorage.getItem('apex-privacy')) document.documentElement.classList.add('privacy'); } catch { }

// ================= СЕЙФ ПАРОЛЕЙ =================
const VKIND = { password: ['🔑', 'Пароль'], key: ['🗝', 'Ключ / сертификат'], token: ['🎫', 'Токен / API-ключ'], note: ['📝', 'Секретная заметка'] };
async function openVault() {
  // вход в «Сейф паролей» — только по паролю сейфа (для подключения к серверам он не нужен)
  try { await api.vaultGate(); } catch { return; }
  let q = '';
  const listBox = h('div', { class: 'vlist' });
  const render = async () => {
    const all = await api.vaultList(); listBox.innerHTML = '';
    const idx = new Map(all.map((v, i) => [v.id, i]));
    const list = sortBy(all.filter(v => !q || [v.title, v.login, v.url, v.note].join(' ').toLowerCase().includes(q)), sortGet('vault', 'added'),
      { name: v => v.title || '', added: v => idx.get(v.id), '-added': v => idx.get(v.id), kind: v => ({ password: 0, key: 1, token: 2, note: 3 })[v.kind] ?? 9, totp: v => v.hasTotp ? 0 : 1 });
    if (!all.length) listBox.append(h('div', { class: 'hint' }, 'Сейф пуст. Добавьте пароли от панелей, почты, API-ключи — они шифруются так же, как пароли серверов.'));
    for (const v of list) {
      const sec = h('code', { class: 'vsec' }, v.hasSecret ? '••••••••' : '—');
      listBox.append(h('div', { class: 'vrow', 'data-vid': v.id }, h('span', { class: 'vk' }, VKIND[v.kind][0]), h('div', { class: 'vmain' }, h('b', {}, v.title || '(без названия)'), h('div', { class: 'dim small pii' }, [v.login, v.url].filter(Boolean).join(' · ')), sec),
        h('div', { class: 'acts' },
          v.login ? h('button', { class: 'btn mini', title: 'Копировать логин', onclick: () => { api.clipWrite(v.login); toast('Логин скопирован'); } }, '👤') : null,
          v.hasSecret ? h('button', { class: 'btn mini', title: 'Копировать (очистится через 30 с)', onclick: async () => { await api.vaultCopy(v.id); toast('Скопировано — буфер очистится через 30 секунд'); } }, '⎘') : null,
          v.hasSecret ? h('button', { class: 'btn mini', title: 'Показать', onclick: async () => { sec.textContent = sec.dataset.open ? '••••••••' : await api.vaultReveal(v.id); sec.dataset.open = sec.dataset.open ? '' : '1'; } }, '👁') : null,
          v.url && /^https?:/.test(v.url) ? h('button', { class: 'btn mini', title: 'Открыть сайт', onclick: () => api.openUrl(v.url) }, '🌐') : null,
          h('button', { class: 'btn mini', onclick: () => vaultEdit(v, render) }, '✎'),
          h('button', { class: 'btn mini danger', onclick: async () => { if (confirm(`Удалить «${v.title}» из сейфа?`)) { await api.vaultDelete(v.id); render(); } } }, '✕'))));
    }
  };
  const search = h('input', { placeholder: '🔍 Поиск', oninput: () => { q = search.value.trim().toLowerCase(); render(); } });
  toolDialog('🔐 Сейф паролей и ключей', h('div', { class: 'p14bar' }, search, sortSel('vault', [['added', 'Сначала старые'], ['-added', 'Сначала новые'], ['name', 'По названию'], ['kind', 'По типу'], ['totp', 'С 2FA сверху']], 'added', () => render()), h('span', { class: 'grow' }), h('button', { class: 'btn ok', onclick: () => vaultEdit({}, render) }, '＋ Добавить'), h('button', { class: 'btn', onclick: () => toolPassgen() }, '🎲 Генератор')),
    h('p', { class: 'hint small left' }, S.hasMaster ? '🔒 Защищено мастер-паролем.' : '⚠ Мастер-пароль не задан — сейф зашифрован только средствами Windows. Рекомендуем задать: Настройки → Защита.'), listBox);
  render();
  $('#dlgTool').addEventListener('closed', () => api.vaultClosed().catch(() => { }), { once: true });
}
window.vaultEdit = function (v, after) {
  const title = h('input', { value: v.title || '', placeholder: 'например: Панель 3x-ui Германия' }), login = h('input', { value: v.login || '', placeholder: 'логин / email' }), url = h('input', { value: v.url || '', placeholder: 'https://…' });
  const kind = h('select', {}, Object.entries(VKIND).map(([k, [e, l]]) => h('option', { value: k }, e + ' ' + l))); kind.value = v.kind || 'password';
  const secret = h('textarea', { rows: 3, placeholder: v.hasSecret ? 'оставьте пустым, чтобы не менять' : 'пароль, ключ или токен' }); if (v.secret) secret.value = v.secret;
  const note = h('input', { value: v.note || '', placeholder: 'заметка' });
  const d = h('div', { class: 'modal show', style: 'z-index:66' }, h('div', { class: 'dlg' }, h('div', { class: 'dlgtitle' }, v.id ? 'Изменить запись' : 'Новая запись в сейфе'),
    h('div', { class: 'dlgbody vform' }, h('label', {}, 'Тип', kind), h('label', {}, 'Название', title), h('label', {}, 'Логин', login), h('label', {}, 'Сайт', url), h('label', {}, 'Секрет', secret), h('label', {}, 'Заметка', note)),
    h('div', { class: 'dlgfoot' }, h('button', { class: 'btn ok', onclick: async () => {
      if (!title.value.trim()) return toast('Укажите название');
      await api.vaultSave({ id: v.id, title: title.value.trim(), login: login.value.trim(), url: url.value.trim(), note: note.value.trim(), kind: kind.value, ...(secret.value ? { secret: secret.value } : {}) });
      d.remove(); toast('Сохранено в сейф 🔐'); if (window.ach) ach('vault'); if (after) after(); else if ($('#dlgTool').classList.contains('show') && /Сейф/.test($('#toolTitle').textContent)) openVault();
    } }, '✔ Сохранить'), h('button', { class: 'btn', onclick: () => d.remove() }, 'Отмена'))));
  document.body.append(d); title.focus();
};

// ================= ГОРЯЧИЕ КЛАВИШИ (настраиваются) =================
const HK = [
  ['newSession', 'Новая сессия', 'Ctrl+Shift+T', () => openSessionDialog()],
  ['closeTab', 'Закрыть вкладку', 'Ctrl+Shift+W', () => activeId !== 'home' && closeTab(activeId)],
  ['reconnect', 'Переподключить вкладку', 'Ctrl+Shift+R', () => activeId !== 'home' && reconnect(activeId)],
  ['nextTab', 'Следующая вкладка', 'Ctrl+Tab', () => { const ids = ['home', ...tabs.keys()]; activate(ids[(ids.indexOf(activeId) + 1) % ids.length]); }],
  ['prevTab', 'Предыдущая вкладка', 'Ctrl+Shift+Tab', () => { const ids = ['home', ...tabs.keys()]; activate(ids[(ids.indexOf(activeId) + ids.length - 1) % ids.length]); }],
  ['local', 'Локальный терминал', 'Ctrl+Shift+L', () => openLocalTab()],
  ['split', 'Разделить экран', 'Ctrl+Shift+D', () => toggleSplit()],
  ['multi', 'Ввод во все вкладки', 'Ctrl+Shift+M', () => toggleMulti()],
  ['sidebar', 'Боковая панель', 'Ctrl+Shift+B', () => toggleSide()],
  ['quick', 'Поиск сессии', 'Ctrl+Shift+K', () => { toggleSide(true); showPane('sessions'); $('#quick').focus(); $('#quick').select(); }],
  ['fullscreen', 'Полный экран', 'F11', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()],
  ['settings', 'Настройки', 'Ctrl+,', () => openSettings()],
  ['lock', 'Заблокировать программу', 'Ctrl+Alt+L', () => lockNow()],
  ['screenshot', 'Скриншот терминала', 'Ctrl+Shift+S', () => termShot(tabs.get(activeId))],
  ['privacy', 'Режим скрытия IP', 'Ctrl+Shift+H', () => setPrivacy(!isPrivacy())],
  ['stream', 'Показ экрана (скрыть IP, логины и пароли)', 'Ctrl+Shift+O', () => window.setStream && setStream(!document.documentElement.classList.contains('stream'))],
  ['vault', 'Сейф паролей', 'Ctrl+Shift+P', () => openVault()],
  ['explain', 'Объяснить команду', 'Ctrl+Shift+E', () => { const t = tabs.get(activeId); toolExplain(t && t.term && t.term.hasSelection() ? t.term.getSelection().trim() : ''); }],
  ['tunnels', 'SSH-туннели', 'Ctrl+Shift+U', () => openTunnels()],
  ['sftp', 'Панель файлов', 'Ctrl+Shift+F', () => { toggleSide(true); showPane('sftp'); }]
];
const keyName = e => {
  const c = e.code;
  if (/^Key[A-Z]$/.test(c)) return c.slice(3); if (/^Digit\d$/.test(c)) return c.slice(5); if (/^F\d{1,2}$/.test(c)) return c;
  return { Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', Tab: 'Tab', Space: 'Space', Enter: 'Enter', Escape: 'Esc', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert', Delete: 'Delete', Backspace: 'Backspace' }[c] || '';
};
const comboOf = e => { const k = keyName(e); if (!k) return ''; return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+'); };
const hkMap = () => { const m = {}; const user = set().hotkeys || {}; for (const [id, , def] of HK) { const c = id in user ? user[id] : def; if (c) m[c] = id; } return m; };
let HKM = {};
window.addEventListener('keydown', e => {
  if (!S || S.locked || $('#lock').classList.contains('show') || e.target.closest && e.target.closest('.hkrec')) return;
  const c = comboOf(e); if (!c) return;
  const id = HKM[c]; if (!id) return;
  if ($('.modal.show') && !['fullscreen', 'lock'].includes(id)) return;
  e.preventDefault(); e.stopPropagation();
  const a = HK.find(x => x[0] === id); if (a) a[3]();
}, true);

// ================= ПОДСКАЗКИ ПРИ НАВЕДЕНИИ =================
const HINTS = {
  tbSession: ['Новая сессия', 'Добавить сервер: SSH, SFTP, FTP, RDP, VNC, Serial, WSL и другие.', 'Ctrl+Shift+T'],
  tbServers: ['Серверы', 'Показать список сохранённых сессий слева.'],
  tbLocal: ['Локальный терминал', 'PowerShell, CMD, WSL или Git Bash этого компьютера.', 'Ctrl+Shift+L'],
  tbTools: ['Инструменты', 'Генераторы ключей и паролей, проверка порта, туннели.'],
  tbSessions: ['Избранное', 'Быстрый доступ к избранным сессиям.', 'Ctrl+1 … Ctrl+9'],
  tbView: ['Вид', 'Боковая панель, сплит, размер шрифта, полный экран.'],
  tbSplit: ['Сплит', 'Два терминала рядом — удобно сравнивать серверы.', 'Ctrl+Shift+D'],
  tbMulti: ['Мультиввод', 'Печатаете в одном терминале — команда уходит во все открытые. Пример: обновить все ноды разом.', 'Ctrl+Shift+M'],
  tbTunnel: ['Туннели', 'Проброс портов: открыть панель сервера как localhost.', 'Ctrl+Shift+U'],
  tbMacros: ['Команды', 'Быстрые команды и библиотека готовых команд.'],
  tbGames: ['Игры', 'Сапёр, 2048, Змейка, Судоку — пока что-то устанавливается 😄'],
  tbFull: ['Экран', 'Полноэкранный режим.', 'F11'],
  tbLock: ['Блокировка', 'Закрыть программу мастер-паролем или Windows Hello.', 'Ctrl+Alt+L'],
  tbSettings: ['Настройки', 'Оформление, клавиши, безопасность, резервные копии.', 'Ctrl+,'],
  tbHelp: ['Справка', 'Горячие клавиши и что нового.'],
  tbImport: ['Импорт', 'Перенести сессии из MobaXterm, PuTTY, WinSCP, SecureCRT, Termius, CSV.'],
  tbExit: ['Выход', 'Закрыть программу.'],
  homeNew: ['Новая сессия', 'Добавить сервер.', 'Ctrl+Shift+T'], homeLocal: ['Локальный терминал', 'Терминал этого компьютера.'], homeImport: ['Импорт', 'Сессии из MobaXterm (.mxtsessions).']
};
const hintBox = h('div', { id: 'hint14', hidden: true }); document.body.append(hintBox);
let hintT = null;
function bindHints() {
  for (const [id, [t, d, k]] of Object.entries(HINTS)) {
    const el = $('#' + id); if (!el || el.dataset.hintBound) continue; el.dataset.hintBound = '1'; el.removeAttribute('title');
    el.addEventListener('mouseenter', () => { if (sub('display').hints === false) return; clearTimeout(hintT); hintT = setTimeout(() => {
      hintBox.innerHTML = ''; hintBox.append(h('b', {}, window.tr ? tr(t) : t), h('div', {}, window.tr ? tr(d) : d), k ? h('kbd', {}, k) : null);
      const r = el.getBoundingClientRect(); hintBox.hidden = false; const w = hintBox.offsetWidth;
      hintBox.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px'; hintBox.style.top = (r.bottom + 6) + 'px';
    }, 450); });
    el.addEventListener('mouseleave', () => { clearTimeout(hintT); hintBox.hidden = true; });
  }
}

// ================= СТАТИСТИКА =================
const ST = { dirty: false };
let STATS = null;
const stats = () => STATS || (STATS = JSON.parse(JSON.stringify(set().stats || {})));
const _setStatus14 = setStatus;
setStatus = function (t, st) {
  const prev = t.status;
  if (t.session && prev !== 'on' && st === 'on') {
    t._t0 = Date.now(); const s = stats()[t.session.id] = stats()[t.session.id] || { sec: 0, n: 0, last: 0 }; s.n++; s.last = Date.now(); ST.dirty = true; flushStatsSoon();
    const hr = new Date().getHours(); if (hr < 5) ach('night'); ach('first');
    if ([...tabs.values()].filter(x => x.status === 'on' || x === t).length >= 5) ach('multi');
    checkCountAch();
  }
  if (t.session && prev === 'on' && st !== 'on') flushTab(t);
  return _setStatus14(t, st);
};
function flushTab(t) { if (!t._t0 || !t.session) return; const s = stats()[t.session.id] = stats()[t.session.id] || { sec: 0, n: 0, last: 0 }; s.sec += Math.round((Date.now() - t._t0) / 1000); t._t0 = t.status === 'on' ? Date.now() : 0; ST.dirty = true; }
const _closeTab14 = closeTab;
closeTab = function (id, silent) { const t = tabs.get(id); if (t && t.status === 'on') { flushTab(t); t._t0 = 0; } const r = _closeTab14(id, silent); return r; };
setInterval(() => { for (const t of tabs.values()) if (t.status === 'on' && t._t0) flushTab(t); if (ST.dirty && S && !S.locked) { ST.dirty = false; saveSettings({ stats: stats() }).then(checkTimeAch).catch(() => { }); } }, 60000);
function flushStatsSoon() { clearTimeout(flushStatsSoon.t); flushStatsSoon.t = setTimeout(() => { if (ST.dirty && S && !S.locked) { ST.dirty = false; saveSettings({ stats: stats() }).catch(() => { }); } }, 3000); }
const fmtDur = sec => { const hh = Math.floor(sec / 3600), mm = Math.floor(sec % 3600 / 60); return hh ? `${hh} ч ${mm} мин` : `${mm} мин`; };
function openStats() {
  for (const t of tabs.values()) if (t.status === 'on' && t._t0) flushTab(t);
  const st = stats(); const rows = S.sessions.map(s => ({ s, ...(st[s.id] || { sec: 0, n: 0, last: 0 }) })).filter(x => x.n).sort((a, b) => b.sec - a.sec);
  const total = rows.reduce((a, x) => a + x.sec, 0), max = Math.max(1, ...rows.map(x => x.sec));
  toolDialog('📊 Статистика подключений',
    h('div', { class: 'p14stats big' }, h('span', {}, 'Всего в терминале: ', h('b', {}, fmtDur(total))), h('span', {}, 'Подключений: ', h('b', {}, rows.reduce((a, x) => a + x.n, 0))), h('span', {}, 'Серверов: ', h('b', {}, rows.length + ' из ' + S.sessions.length))),
    rows.length ? h('table', { class: 'p14t' }, h('tr', {}, ['Сервер', 'Время', '', 'Подключений', 'Последний раз'].map(x => h('th', {}, x))), ...rows.slice(0, 50).map(x => h('tr', {}, h('td', {}, iconEl(x.s.icon, sessIcon(x.s)), ' ', h('b', {}, x.s.name)), h('td', {}, fmtDur(x.sec)), h('td', { style: 'width:30%' }, h('div', { class: 'bar' }, h('i', { style: `width:${Math.max(2, x.sec / max * 100)}%` }))), h('td', {}, x.n), h('td', { class: 'small' }, x.last ? new Date(x.last).toLocaleString('ru') : '—'))))
      : h('div', { class: 'hint' }, 'Пока нет данных — подключитесь к серверу.'),
    h('div', { class: 'p14bar' }, h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: async () => { if (!confirm('Сбросить всю статистику?')) return; STATS = {}; await saveSettings({ stats: {} }); hideModal('#dlgTool'); toast('Статистика сброшена'); } }, 'Сбросить')));
}

// ================= ДОСТИЖЕНИЯ =================
const ACH = [
  ['first', '🚀', 'Первый шаг', 'Подключиться к серверу'],
  ['servers10', '🗂', 'Админ', 'Сохранить 10 серверов'],
  ['servers50', '👑', 'Повелитель серверов', 'Сохранить 50 серверов'],
  ['hours10', '⏱', 'Опытный', '10 часов в терминале'],
  ['hours100', '🏅', 'Ветеран', '100 часов в терминале'],
  ['night', '🌙', 'Ночная смена', 'Подключиться с полуночи до 5 утра'],
  ['multi', '🧩', 'Многозадачность', '5 подключений одновременно'],
  ['key', '🔑', 'Без пароля', 'Настроить вход по ключу'],
  ['themes', '🎨', 'Модник', 'Попробовать 5 разных оформлений'],
  ['mytheme', '🖌', 'Дизайнер', 'Создать своё оформление'],
  ['vault', '🔐', 'Хранитель', 'Сохранить запись в сейф'],
  ['installer', '📦', 'Установщик', 'Установить программы в 1 клик'],
  ['explain', '🧠', 'Любознательный', 'Объяснить команду'],
  ['screenshot', '📷', 'Фотограф', 'Сделать скриншот терминала'],
  ['search', '🔍', 'Сыщик', 'Найти файлы на сервере'],
  ['privacy', '🙈', 'Невидимка', 'Включить режим скрытия IP'],
  ['games', '🎮', 'Перерыв', 'Сыграть в игру'],
  ['backup', '💾', 'Предусмотрительный', 'Сделать резервную копию'],
  ['selftest', '🩺', 'Доктор', 'Запустить самопроверку'],
  ['egg', '🥚', 'Пасхалка', 'Найти секрет в «О программе»']
];
function ach(id) {
  if (!S || S.locked) return; const got = set().achievements || {}; if (got[id]) return;
  const a = ACH.find(x => x[0] === id); if (!a) return;
  const next = { ...got, [id]: Date.now() }; set().achievements = next; saveSettings({ achievements: next }).catch(() => { });
  if (sub('misc').achievements === false) return;
  const el = h('div', { class: 'achtoast' }, h('span', { class: 'achi' }, a[1]), h('div', {}, h('small', {}, '🏆 Достижение'), h('b', {}, a[2]), h('div', { class: 'dim small' }, a[3])));
  document.body.append(el); setTimeout(() => el.classList.add('out'), 4200); setTimeout(() => el.remove(), 4800);
}
window.ach = ach;
function checkCountAch() { if (S.sessions.length >= 10) ach('servers10'); if (S.sessions.length >= 50) ach('servers50'); }
function checkTimeAch() { const tot = Object.values(stats()).reduce((a, x) => a + (x.sec || 0), 0); if (tot >= 36000) ach('hours10'); if (tot >= 360000) ach('hours100'); }
function openAchievements() {
  const got = set().achievements || {}; const n = ACH.filter(a => got[a[0]]).length;
  toolDialog(`🏆 Достижения — ${n} из ${ACH.length}`, h('div', { class: 'achgrid' }, ACH.map(([id, e, t, d]) => h('div', { class: 'achcard' + (got[id] ? ' got' : '') }, h('span', { class: 'achi' }, got[id] ? e : '🔒'), h('div', {}, h('b', {}, t), h('div', { class: 'dim small' }, d), got[id] ? h('div', { class: 'small green' }, new Date(got[id]).toLocaleDateString('ru')) : null)))));
}
const _installKeyFor14 = installKeyFor; installKeyFor = async s => { await _installKeyFor14(s); const r = S.sessions.find(x => x.id === s.id); if (r && r.auth === 'key') ach('key'); };
const _openGame14 = openGame; openGame = id => { ach('games'); return _openGame14(id); };
api.onGameOpen(id => openGame(id));

// ================= ПАСХАЛКА =================
function easterEgg() {
  ach('egg');
  const c = h('canvas', { class: 'eggcanvas' }); document.body.append(c);
  const x = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
  const cols = Math.floor(c.width / 16), drops = Array(cols).fill(0).map(() => Math.random() * -50);
  const msg = h('div', { class: 'eggmsg' }, h('b', {}, 'APEX Term'), h('div', {}, 'Сделано с любовью для тех, кто держит серверы в порядке ❤'), h('small', {}, 'Нажмите, чтобы закрыть')); document.body.append(msg);
  let stop = false; const end = () => { stop = true; c.remove(); msg.remove(); };
  c.onclick = msg.onclick = end; setTimeout(end, 9000);
  const chars = 'APEXTERM01アイウエオカキクケコ#$%'.split('');
  (function draw() { if (stop) return; x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#3ddc84'; x.font = '15px monospace';
    drops.forEach((d, i) => { x.fillText(chars[Math.floor(Math.random() * chars.length)], i * 16, d * 16); if (d * 16 > c.height && Math.random() > .975) drops[i] = 0; drops[i] += 1; }); requestAnimationFrame(draw); })();
}
let eggClicks = 0, eggT = null;
document.addEventListener('click', e => { if (!e.target.closest('#set-about .brand, #set-about .ico-logo, #set-about h1')) return; eggClicks++; clearTimeout(eggT); eggT = setTimeout(() => eggClicks = 0, 1500); if (eggClicks >= 7) { eggClicks = 0; easterEgg(); } });
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA']; let kIdx = 0;
window.addEventListener('keydown', e => { if (e.target.closest && e.target.closest('.xterm')) return; kIdx = e.code === KONAMI[kIdx] ? kIdx + 1 : (e.code === KONAMI[0] ? 1 : 0); if (kIdx === KONAMI.length) { kIdx = 0; easterEgg(); } });

// ================= МОНИТОРИНГ: частота и пауза =================
function pushMonActive() { const ids = [activeId, secondId].filter(Boolean); api.monActive(ids, sub('ssh').monPause !== false); }
const _activate14 = activate; activate = function (id) { const r = _activate14(id); pushMonActive(); return r; };
document.addEventListener('visibilitychange', pushMonActive); window.addEventListener('focus', pushMonActive); window.addEventListener('blur', () => setTimeout(pushMonActive, 300));

// ================= АНИМИРОВАННЫЕ ФОНЫ =================
const FX = { canvas: null, ctx: null, mode: '', parts: [], raf: 0, last: 0 };
const ANIMS = [['theme', 'Как в оформлении'], ['off', 'Выключено'], ['snow', '❄ Снег'], ['stars', '✨ Звёзды'], ['matrix', '💻 Матрица'], ['leaves', '🍂 Листопад'], ['petals', '🌸 Лепестки'], ['bubbles', '🫧 Пузырьки'], ['embers', '🔥 Искры'], ['fireflies', '🌟 Светлячки']];
window.fxAnimApply = function (override) {
  if (!S || S.locked) return;
  const d = sub('display'); let m = override || d.anim || 'theme';
  if (m === 'theme') m = document.documentElement.dataset.themeAnim || '';
  if (m === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches || d.animations === false) m = '';
  if (m === FX.mode && FX.canvas) { FX.canvas.style.opacity = String(d.animOpacity != null ? d.animOpacity : 0.7); return; }
  FX.mode = m; cancelAnimationFrame(FX.raf); FX.parts = [];
  if (!m) { if (FX.canvas) FX.canvas.remove(); FX.canvas = null; return; }
  if (!FX.canvas) { FX.canvas = h('canvas', { id: 'fxCanvas' }); document.body.append(FX.canvas); FX.ctx = FX.canvas.getContext('2d'); }
  FX.canvas.style.opacity = String(d.animOpacity != null ? d.animOpacity : 0.7);
  const resize = () => { FX.canvas.width = innerWidth; FX.canvas.height = innerHeight; }; resize(); window.onresize14 = resize;
  const W = () => FX.canvas.width, H = () => FX.canvas.height, R = (a, b) => a + Math.random() * (b - a);
  const n = { snow: 110, stars: 140, matrix: 0, leaves: 26, petals: 34, bubbles: 30, embers: 60, fireflies: 40 }[m] || 50;
  const mk = first => {
    if (m === 'snow') return { x: R(0, W()), y: first ? R(0, H()) : -10, r: R(1, 3.4), vy: R(.4, 1.3), vx: R(-.3, .3), p: R(0, 6) };
    if (m === 'stars') return { x: R(0, W()), y: R(0, H()), r: R(.4, 1.8), a: R(0, 6), s: R(.01, .04) };
    if (m === 'leaves' || m === 'petals') return { x: R(0, W()), y: first ? R(0, H()) : -20, s: R(m === 'leaves' ? 7 : 4, m === 'leaves' ? 13 : 7), vy: R(.5, 1.3), vx: R(-.6, .6), a: R(0, 6), va: R(-.03, .03), c: m === 'leaves' ? ['#e0703a', '#f0a030', '#c0392b', '#d98c3a', '#a0522d'][Math.floor(R(0, 5))] : ['#ffc0d9', '#ffd6e7', '#ff9cc2', '#fff0f6'][Math.floor(R(0, 4))] };
    if (m === 'bubbles') return { x: R(0, W()), y: first ? R(0, H()) : H() + 20, r: R(4, 16), vy: R(.3, .9), p: R(0, 6) };
    if (m === 'embers') return { x: R(0, W()), y: first ? R(0, H()) : H() + 5, r: R(.8, 2.4), vy: R(.6, 1.8), vx: R(-.4, .4), life: R(.4, 1) };
    if (m === 'fireflies') return { x: R(0, W()), y: R(0, H()), vx: R(-.3, .3), vy: R(-.3, .3), p: R(0, 6), r: R(1.2, 2.6) };
  };
  for (let i = 0; i < n; i++) FX.parts.push(mk(true));
  const cols = Math.floor(W() / 18), drops = Array(cols).fill(0).map(() => R(-60, 0));
  const step = ts => {
    FX.raf = requestAnimationFrame(step);
    if (document.hidden || ts - FX.last < 33) return; FX.last = ts;
    const x = FX.ctx;
    if (m === 'matrix') { x.fillStyle = 'rgba(0,0,0,.09)'; x.globalCompositeOperation = 'destination-out'; x.fillRect(0, 0, W(), H()); x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(61,220,132,.55)'; x.font = '14px monospace'; drops.forEach((d, i) => { x.fillText(String.fromCharCode(0x30A0 + Math.random() * 96), i * 18, d * 18); if (d * 18 > H() && Math.random() > .98) drops[i] = 0; drops[i] += .5; }); return; }
    x.clearRect(0, 0, W(), H());
    for (let i = 0; i < FX.parts.length; i++) {
      const p = FX.parts[i];
      if (m === 'snow') { p.p += .02; p.y += p.vy; p.x += p.vx + Math.sin(p.p) * .3; x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); if (p.y > H() + 5) FX.parts[i] = mk(); }
      else if (m === 'stars') { p.a += p.s; x.fillStyle = `rgba(255,255,240,${.25 + Math.abs(Math.sin(p.a)) * .7})`; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }
      else if (m === 'leaves' || m === 'petals') { p.y += p.vy; p.x += p.vx + Math.sin(p.a) * .6; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.globalAlpha = .85; x.beginPath(); if (m === 'leaves') { x.ellipse(0, 0, p.s, p.s / 2.2, 0, 0, 7); } else { x.ellipse(0, 0, p.s, p.s / 1.6, 0, 0, 7); } x.fill(); x.restore(); if (p.y > H() + 20) FX.parts[i] = mk(); }
      else if (m === 'bubbles') { p.p += .03; p.y -= p.vy; p.x += Math.sin(p.p) * .4; x.strokeStyle = 'rgba(120,200,255,.6)'; x.lineWidth = 1.2; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.stroke(); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(p.x - p.r / 3, p.y - p.r / 3, p.r / 4, 0, 7); x.fill(); if (p.y < -20) FX.parts[i] = mk(); }
      else if (m === 'embers') { p.y -= p.vy; p.x += p.vx; p.life -= .004; x.fillStyle = `rgba(255,${120 + Math.floor(p.life * 100)},40,${Math.max(0, p.life)})`; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); if (p.life <= 0 || p.y < -5) FX.parts[i] = mk(); }
      else if (m === 'fireflies') { p.p += .05; p.x += p.vx + Math.sin(p.p) * .3; p.y += p.vy + Math.cos(p.p) * .3; if (p.x < 0 || p.x > W()) p.vx *= -1; if (p.y < 0 || p.y > H()) p.vy *= -1; const g = .35 + Math.abs(Math.sin(p.p)) * .65; x.fillStyle = `rgba(230,255,120,${g})`; x.shadowColor = '#eaff7a'; x.shadowBlur = 8; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); x.shadowBlur = 0; }
    }
  };
  FX.raf = requestAnimationFrame(step);
};
window.addEventListener('resize', () => window.onresize14 && window.onresize14());
function seasonalTheme() { const d = new Date(), m = d.getMonth() + 1, day = d.getDate(); if ((m === 10 && day >= 25) || (m === 11 && day <= 1)) return 'halloween'; if (m === 12 || m <= 2) return 'newyear'; if (m <= 5) return 'spring'; if (m <= 8) return 'summer'; return 'autumn'; }

// ================= СВОИ ОФОРМЛЕНИЯ =================
const mix = (a, b, p) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); const c = s => Math.round(((A >> s) & 255) * (1 - p) + ((B >> s) & 255) * p); return '#' + [c(16), c(8), c(0)].map(v => v.toString(16).padStart(2, '0')).join(''); };
function buildCustomTheme(c) {
  const base = THEMES_BY_ID[c.base] || THEMES_BY_ID.apex; const dark = c.dark != null ? c.dark : base.dark;
  const toward = dark ? '#ffffff' : '#000000';
  const ui = { ...base.ui, bg: c.bg, bg2: mix(c.bg, toward, .05), bg3: mix(c.bg, toward, .1), panel: mix(c.bg, toward, .17), line: mix(c.bg, toward, .26), text: c.text, dim: mix(c.text, c.bg, .35), acc: c.acc, acc2: mix(c.acc, '#000000', .2), sel: mix(c.bg, c.acc, .35) };
  const term = { ...base.term, background: c.termBg, foreground: c.termFg, cursor: c.acc, cursorAccent: c.termBg, selectionBackground: mix(c.termBg, c.acc, .35) };
  ['red', 'green', 'yellow', 'blue'].forEach(k => { if (c[k]) term[k] = c[k]; });
  return { id: c.id, name: c.name, dark, custom: true, fx: c.fx || '', anim: c.anim || '', bg: c.fx === 'gradient' ? `linear-gradient(160deg,${c.bg} 0%,${mix(c.bg, c.acc, .25)} 100%)` : '', bgImage: c.bgImage || '', ui, term };
}
function loadCustomThemes() { registerThemes((set().customThemes || []).map(buildCustomTheme)); }
function themeEditor(existing) {
  const cur = THEMES_BY_ID[getD('display.theme')] || THEMES_BY_ID.apex;
  const c = existing ? { ...existing } : { id: 'my_' + Date.now().toString(36), name: 'Моё оформление', base: cur.custom ? 'apex' : cur.id, dark: cur.dark, bg: cur.ui.bg, text: cur.ui.text, acc: cur.ui.acc, termBg: cur.term.background, termFg: cur.term.foreground, red: cur.term.red || '#e5484d', green: cur.term.green || '#3ddc84', yellow: cur.term.yellow || '#e5c07b', blue: cur.term.blue || '#4aa3ff', fx: '', anim: '', bgImage: '' };
  const prevTheme = getD('display.theme');
  const live = () => { registerThemes([...(set().customThemes || []).filter(x => x.id !== c.id).map(buildCustomTheme), buildCustomTheme(c)]); applyAppTheme(c.id); for (const t of tabs.values()) if (t.term) t.term.options.theme = THEMES_BY_ID[c.id].term; };
  const col = (k, l) => { const i = h('input', { type: 'color', value: c[k] }); i.oninput = () => { c[k] = i.value; live(); }; return h('label', { class: 'line' }, h('span', {}, l), i); };
  const name = h('input', { value: c.name, oninput: () => { c.name = name.value; } });
  const fx = h('select', { onchange: () => { c.fx = fx.value; live(); } }, [['', 'Обычный'], ['glass', 'Стекло (размытие)'], ['neon', 'Неон (свечение)'], ['gradient', 'Градиент']].map(([v, l]) => h('option', { value: v }, l))); fx.value = c.fx;
  const anim = h('select', { onchange: () => { c.anim = anim.value; live(); } }, ANIMS.filter(a => a[0] !== 'theme').map(([v, l]) => h('option', { value: v === 'off' ? '' : v }, l))); anim.value = c.anim;
  const dark = h('select', { onchange: () => { c.dark = dark.value === '1'; live(); } }, h('option', { value: '1' }, 'Тёмное'), h('option', { value: '0' }, 'Светлое')); dark.value = c.dark ? '1' : '0';
  const bgName = h('span', { class: 'dim small' }, c.bgImage ? '✓ картинка выбрана' : 'нет');
  const d = h('div', { class: 'modal show', style: 'z-index:64' }, h('div', { class: 'dlg wide themeeddlg' }, h('div', { class: 'dlgtitle' }, '🖌 Редактор оформления', h('button', { class: 'x', onclick: () => close(false) }, '✕')),
    h('div', { class: 'dlgbody themeed' },
      h('label', { class: 'line' }, h('span', {}, 'Название'), name),
      h('div', { class: 'tecols' },
        h('fieldset', { class: 'sgroup' }, h('legend', {}, 'Окно'), col('bg', 'Фон'), col('text', 'Текст'), col('acc', 'Акцент (кнопки, выделение)'), h('label', { class: 'line' }, h('span', {}, 'Тип'), dark)),
        h('fieldset', { class: 'sgroup' }, h('legend', {}, 'Терминал'), col('termBg', 'Фон'), col('termFg', 'Текст'), col('red', 'Красный (ошибки)'), col('green', 'Зелёный (успех)'), col('yellow', 'Жёлтый'), col('blue', 'Синий')),
        h('fieldset', { class: 'sgroup' }, h('legend', {}, 'Эффекты'), h('label', { class: 'line' }, h('span', {}, 'Стиль'), fx), h('label', { class: 'line' }, h('span', {}, 'Анимация фона'), anim),
          h('label', { class: 'line' }, h('span', {}, 'Картинка на фон'), h('span', { class: 'pickrow' }, bgName, h('button', { class: 'btn mini', onclick: async () => { const p = await api.pickFile('Картинка для фона', [{ name: 'Картинки', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }]); if (p) { c.bgImage = 'file:///' + p.replace(/\\/g, '/'); if (!c.fx) { c.fx = 'glass'; fx.value = 'glass'; } bgName.textContent = '✓ картинка выбрана'; live(); } } }, '📁'), h('button', { class: 'btn mini', onclick: () => { c.bgImage = ''; bgName.textContent = 'нет'; live(); } }, '✕'))),
          h('p', { class: 'hint small left' }, 'С картинкой лучше смотрится стиль «Стекло».'))),
      h('p', { class: 'hint small left' }, 'Изменения видны сразу. «Сохранить» добавит оформление в список «Мои».')),
    h('div', { class: 'dlgfoot' }, existing ? h('button', { class: 'btn danger', onclick: async () => { if (!confirm('Удалить это оформление?')) return; await saveSettings({ customThemes: (set().customThemes || []).filter(x => x.id !== c.id), display: { ...sub('display'), theme: sub('display').theme === c.id ? 'apex' : sub('display').theme } }); setD('display.theme', sub('display').theme); close(true); } }, '🗑 Удалить') : null,
      h('button', { class: 'btn ok', onclick: async () => { const list = (set().customThemes || []).filter(x => x.id !== c.id).concat(c); await saveSettings({ customThemes: list }); setD('display.theme', c.id); ach('mytheme'); close(true); toast('Оформление сохранено'); } }, '✔ Сохранить'),
      h('button', { class: 'btn', onclick: () => close(false) }, 'Отмена'))));
  function close(saved) { d.remove(); loadCustomThemes(); if (!saved) applyAppTheme(prevTheme); else previewTheme(); if ($('#dlgSettings').classList.contains('show')) setTab('display'); }
  document.body.append(d); live();
}

// ================= ОБНОВЛЕНИЯ (докачка, проверка, тихая установка) =================
installUpdate = async function () {
  if (!updInfo) return toast('Сначала проверьте обновления: Настройки → Версии', 5000);
  if (!updInfo.url || !/\/releases\/download\//.test(updInfo.url)) { toast('Открываю страницу версии на GitHub — скачайте установщик оттуда', 6000); return api.openUrl(updInfo.page); }
  if (installUpdate.busy) return toast('Обновление уже скачивается — прогресс на зелёной плашке сверху');
  installUpdate.busy = true;
  // видно, что идёт загрузка: плашка сверху с процентами (раньше кнопка «Скачать и установить» как будто не работала)
  $('#updVer').textContent = updInfo.latest; $('#updbar').hidden = false; document.documentElement.style.setProperty('--updh', '38px'); requestAnimationFrame(fitAll);
  $('#updProg').hidden = false; $('#updFill').style.width = '0%'; $('#updPct').textContent = 'начинаю…';
  $('#updInstall').disabled = true; $('#updInstall').textContent = 'Скачиваю…';
  toast(`⬇ Скачиваю APEX Term ${updInfo.latest} — прогресс на плашке сверху`, 5000);
  const r = await api.updDownload(updInfo.url, updInfo.latest, { size: updInfo.size, digest: updInfo.digest }).catch(e => ({ ok: false, error: e.message }));
  installUpdate.busy = false;
  if (!r.ok) {
    $('#updInstall').disabled = false; $('#updInstall').textContent = '⬇ Обновить сейчас'; $('#updProg').hidden = true;
    toast('Обновление не скачалось: ' + r.error + ' — нажмите ещё раз, загрузка продолжится с места обрыва', 9000); return;
  }
  $('#updInstall').textContent = 'Запускаю установку…'; $('#updPct').textContent = 'файл проверен ✓';
  toast('Файл проверен ✓ Запускаю установку…');
  const run = await api.updRun('interactive').catch(e => ({ ok: false, error: e.message }));
  if (run && run.ok === false) { $('#updInstall').disabled = false; $('#updInstall').textContent = '⬇ Обновить сейчас'; toast('Не удалось запустить установщик: ' + run.error, 8000); }
};
const _checkUpdates14 = checkUpdates;
checkUpdates = async function (silent) {
  const r = await _checkUpdates14(silent);
  if (sub('general').updateMode === 'auto' && updInfo && updInfo.url && cmpVer(updInfo.latest || '0', APP.version) > 0 && !checkUpdates.autoDone) {
    checkUpdates.autoDone = true;
    const d = await api.updDownload(updInfo.url, updInfo.latest, { size: updInfo.size, digest: updInfo.digest });
    if (d.ok) { await api.updRun('onquit'); toast(`Обновление ${updInfo.latest} скачано — установится тихо при закрытии программы`, 7000); }
  }
  return r;
};

// ================= НАСТРОЙКИ: новые вкладки и поля =================
SET_TABS.splice(SET_TABS.findIndex(x => x[0] === 'news'), 0, ['keys', 'keyboard', 'Клавиши'], ['backup', 'backup', 'Копии и проверка']);
Object.assign(DEF, { 'term.smooth': true, 'term.links': true, 'term.linkClick': 'ctrl', 'ssh.trash': true, 'monInterval': 3, 'ssh.monPause': true, 'misc.statusEvery': 60, 'misc.vncViewer': '', 'misc.achievements': true,
  'security.lockWithWindows': false, 'general.updateMode': 'notify', 'display.anim': 'theme', 'display.animOpacity': 0.7, 'display.animations': true, 'display.bigIcons': false, 'display.seasonAuto': false, 'display.hints': true });
const wrapB = (k, fn) => { const o = BUILD[k]; BUILD[k] = async () => fn(await o()); };
wrapB('general', a => [...a, G('Как обновляться', F('select', 'general.updateMode', 'Новые версии', { options: [['notify', 'Показывать плашку «Вышла новая версия»'], ['auto', 'Скачивать сами и тихо ставить при закрытии']] }), Hint('Загрузка продолжается с места обрыва, файл проверяется по размеру и контрольной сумме перед установкой.'))]);
wrapB('terminal', a => [...a, G('Удобство 1.4', F('check', 'term.smooth', 'Плавная прокрутка'), F('check', 'term.links', 'Кликабельные ссылки и IP-адреса в терминале'), F('select', 'term.linkClick', 'Открывать ссылку', { options: [['ctrl', 'по Ctrl + клик'], ['click', 'обычным кликом']] }), Hint('Клик по IP — меню: копировать, пинг, подключиться, WHOIS, чёрные списки.'))]);
wrapB('ssh', a => [...a, G('Мониторинг и файлы',
  F('range', 'monInterval', 'Обновлять мониторинг каждые', { min: 1, max: 30, fmt: v => v + ' с' }), F('check', 'ssh.monPause', 'Пауза мониторинга для неактивных вкладок и свёрнутого окна (меньше нагрузка)'),
  F('check', 'ssh.trash', 'Удалять файлы сервера в корзину (~/.apex-trash), а не насовсем'))]);
wrapB('misc', a => [...a, G('Серверы и программы',
  F('select', 'misc.statusEvery', 'Проверять доступность серверов (точки в списке)', { num: true, options: [[0, 'Не проверять'], [30, 'Каждые 30 секунд'], [60, 'Каждую минуту'], [300, 'Каждые 5 минут']] }),
  F('file', 'misc.vncViewer', 'VNC-клиент', { ph: 'найти автоматически (TightVNC, RealVNC, UltraVNC, TigerVNC)', filters: [{ name: 'Программы', extensions: ['exe'] }] }),
  F('check', 'misc.achievements', 'Показывать всплывающие достижения 🏆'))]);
wrapB('security', a => [...a, G('Дополнительно',
  F('check', 'security.lockWithWindows', 'Блокировать APEX Term вместе с Windows (Win+L, сон)', { hint: 'Работает, если задан мастер-пароль' }),
  Row(Btn('🔐 Открыть сейф паролей', () => openVault()), Btn(isPrivacy() ? '🙈 Выключить режим скрытия IP' : '🙈 Включить режим скрытия IP', () => { setPrivacy(!isPrivacy()); setTab('security'); })),
  Hint('Режим скрытия размывает IP и логины в списке, окнах и статус-баре — удобно при показе экрана или стриме. Горячая клавиша: Ctrl+Shift+H.'))]);
// Вид: фильтр оформлений, редактор, эффекты
const _buildDisplay14 = BUILD.display;
BUILD.display = async function () {
  const orig = await _buildDisplay14();
  const cur = getD('display.theme');
  const FILTERS = [['all', 'Все'], ['new', '🆕 Новые'], ['dark', 'Тёмные'], ['light', 'Светлые'], ['glass', 'Стекло'], ['neon', 'Неон'], ['gradient', 'Градиент'], ['season', 'Сезонные'], ['my', 'Мои']];
  let flt = BUILD.display.flt || 'all';
  const grid = h('div', { class: 'themegrid' });
  const card = t => {
    const u = t.ui, tt = t.term;
    const c = h('button', { type: 'button', class: 'themecard' + (t.id === cur ? ' sel' : ''), title: t.name, onclick: () => { $$('.themecard').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); setD('display.theme', t.id); previewTheme(); if (window.fxAnimApply) fxAnimApply(); THEMES_TRIED.add(t.id); if (THEMES_TRIED.size >= 5) ach('themes'); } },
      t.fx || t.season || t.custom ? h('span', { class: 'fxbadge' }, t.custom ? 'моё' : t.season ? 'сезон' : { glass: 'стекло', neon: 'неон', gradient: 'градиент' }[t.fx]) : null,
      h('div', { class: 'tprev', style: `background:${t.bgImage ? `url("${t.bgImage}") center/cover` : (t.bg || u.bg)}` }, h('div', { class: 'tbar', style: `background:${u.bg2}` }, h('i', { style: `background:${u.acc}` }), h('i', { style: `background:${u.acc2}` }), h('i', { style: `background:${u.line}` })),
        h('div', { class: 'tterm', style: `background:${tt.background};color:${tt.foreground}` }, h('span', { style: `color:${tt.green || '#3ddc84'}` }, 'root@apex'), ':~# ', h('span', { style: `color:${tt.red || '#e5484d'}` }, 'error'))),
      h('span', { class: 'tname' }, t.name, t.id === 'apex' ? ' ★' : ''));
    if (t.custom) c.oncontextmenu = e => { e.preventDefault(); themeEditor((set().customThemes || []).find(x => x.id === t.id)); };
    return c;
  };
  const fill = () => {
    grid.innerHTML = '';
    const ok = t => flt === 'all' || (flt === 'dark' && t.dark) || (flt === 'light' && !t.dark) || (flt === 'season' && t.season) || (flt === 'my' && t.custom) || (flt === 'new' && t.isNew) || t.fx === flt;
    const tsort = sortGet('themes', 'default'), lum = c => { const m = String(c || '').match(/#([0-9a-f]{6})/i); if (!m) return 0.5; const n = parseInt(m[1], 16); return (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
    let list = THEMES_LIST.filter(ok);
    if (tsort === 'name') list = list.slice().sort((a, b) => ncmp(window.tr ? tr(a.name) : a.name, window.tr ? tr(b.name) : b.name));
    else if (tsort === 'new') list = list.slice().sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
    else if (tsort === 'dark') list = list.slice().sort((a, b) => lum(a.ui.bg) - lum(b.ui.bg));
    else if (tsort === 'light') list = list.slice().sort((a, b) => lum(b.ui.bg) - lum(a.ui.bg));
    if (flt === 'my') grid.append(h('button', { type: 'button', class: 'themecard newtheme', onclick: () => themeEditor() }, h('div', { class: 'tprev' }, '＋'), h('span', { class: 'tname' }, 'Создать своё')));
    list.forEach(t => grid.append(card(t)));
    if (!list.length && flt !== 'my') grid.append(h('div', { class: 'hint' }, 'Нет оформлений в этой группе'));
    if (window.i18nApply) i18nApply(grid);
  };
  const chips = h('div', { class: 'chips' }, FILTERS.map(([k, l]) => h('button', { type: 'button', class: 'chip' + (k === flt ? ' sel' : ''), onclick: e => { flt = BUILD.display.flt = k; $$('.chips .chip').forEach(x => x.classList.toggle('sel', x === e.currentTarget)); fill(); } }, l, h('small', {}, ' ' + (k === 'all' ? THEMES_LIST.length : THEMES_LIST.filter(t => k === 'dark' ? t.dark : k === 'light' ? !t.dark : k === 'season' ? t.season : k === 'my' ? t.custom : k === 'new' ? t.isNew : t.fx === k).length)))));
  fill();
  const tsel = sortSel('themes', [['default', 'Как в программе'], ['name', 'По названию'], ['new', 'Сначала новые'], ['dark', 'Сначала тёмные'], ['light', 'Сначала светлые']], 'default', () => fill(), 'right');
  return [
    G(`Оформление (${THEMES_LIST.length} вариантов)`, h('div', { class: 'sortrow' }, chips, tsel), grid,
      Row(Btn('🖌 Создать своё оформление', () => themeEditor()), Btn('↺ Вернуть как было', () => { draft = Object.fromEntries(Object.entries(draft).filter(([k]) => k !== 'display.theme')); previewTheme(); setTab('display'); })),
      Hint('Клик по карточке — предпросмотр сразу, без сохранения. «Отмена» или «Вернуть как было» — откатить. Своё оформление: правый клик по нему — изменить.')),
    G('Анимация и эффекты',
      Row(F('select', 'display.anim', 'Анимированный фон', { options: ANIMS, live: () => fxAnimApply(getD('display.anim')) }), F('range', 'display.animOpacity', 'Яркость анимации', { min: 0.2, max: 1, step: 0.05, fmt: v => Math.round(v * 100) + '%', live: v => { if (FX.canvas) FX.canvas.style.opacity = v; } })),
      Row(F('check', 'display.animations', 'Плавные анимации окон и вкладок'), F('check', 'display.bigIcons', 'Крупные значки на панели (для 4K)'), F('check', 'display.hints', 'Подсказки при наведении')),
      F('check', 'display.seasonAuto', 'Сезонное оформление само по времени года (зима — новогоднее, весна, лето, осень, Хэллоуин)')),
    ...orig.slice(1)
  ];
};
const THEMES_TRIED = new Set();
// Клавиши
BUILD.keys = function () {
  const user = { ...(set().hotkeys || {}), ...(draft.hotkeys || {}) };
  const rows = HK.map(([id, label, def]) => {
    const cur = id in user ? user[id] : def;
    const inp = h('input', { class: 'hkrec', readonly: true, value: cur || '— нет —', placeholder: 'нажмите сочетание' });
    inp.onkeydown = e => { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') return inp.blur(); if (e.key === 'Backspace' || e.key === 'Delete') { setHk(id, ''); inp.value = '— нет —'; return; } const c = comboOf(e); if (!c || ['Ctrl', 'Alt', 'Shift'].includes(c)) return; if (!/Ctrl|Alt|^F\d/.test(c)) return toast('Нужен Ctrl или Alt (или F1–F12), иначе клавиша мешала бы печатать'); if (/^Ctrl\+[1-9]$/.test(c)) return toast('Ctrl+1…9 заняты избранными сессиями'); const all = { ...(set().hotkeys || {}), ...(draft.hotkeys || {}) }; const dup = HK.find(x => x[0] !== id && (x[0] in all ? all[x[0]] : x[2]) === c); if (dup) { toast(`Сочетание было у «${dup[1]}» — там теперь пусто`); setHk(dup[0], ''); } setHk(id, c); inp.value = c; setTab('keys'); };
    return h('tr', {}, h('td', {}, label), h('td', {}, inp), h('td', {}, cur !== def ? h('button', { class: 'btn mini', type: 'button', onclick: () => { setHk(id, def); setTab('keys'); } }, '↺ ' + def) : h('span', { class: 'dim small' }, 'стандарт')));
  });
  return [G('Горячие клавиши', h('table', { class: 'p14t hk' }, h('tr', {}, h('th', {}, 'Действие'), h('th', {}, 'Сочетание'), h('th', {}, '')), ...rows),
    Hint('Кликните по полю и нажмите новое сочетание. Backspace — убрать. Ctrl+1…9 — избранные сессии, Ctrl+F — поиск в терминале, Ctrl+Shift+C/V — копировать/вставить (не меняются).'),
    Row(Btn('↺ Всё по умолчанию', () => { draft.hotkeys = Object.fromEntries(HK.map(x => [x[0], x[2]])); setTab('keys'); })))];
};
function setHk(id, c) { draft.hotkeys = { ...(set().hotkeys || {}), ...(draft.hotkeys || {}), [id]: c }; }
// Копии и проверка
BUILD.backup = async function () {
  const list = await api.backupList();
  const bkRows = list.slice(0, 15).map(b => h('tr', {}, h('td', {}, new Date(b.mtime).toLocaleString('ru')), h('td', {}, b.count + ' сессий'), h('td', { class: 'small dim' }, /manual/.test(b.name) ? 'вручную' : /before-restore/.test(b.name) ? 'перед восстановлением' : 'автоматически'),
    h('td', {}, h('button', { class: 'btn mini', type: 'button', onclick: async () => { if (!confirm(`Восстановить сессии из копии от ${new Date(b.mtime).toLocaleString('ru')}?\nТекущие сессии сначала сохранятся в отдельную копию.`)) return; const r = await api.backupRestore(b.name); if (!r.ok) return toast(r.error); toast('Восстановлено ✓'); $('#dlgSettings').classList.remove('show'); setTimeout(() => location.reload(), 500); } }, '↩ Восстановить'))));
  const report = h('div', { class: 'stbox' });
  const logBox = h('pre', { class: 'toolout', style: 'max-height:180px', hidden: true });
  return [
    G('Резервные копии сессий', h('p', { class: 'hint small left' }, 'Копия делается автоматически раз в день (хранятся 10 последних). Пароли в копиях зашифрованы.'),
      list.length ? h('table', { class: 'p14t' }, ...bkRows) : h('div', { class: 'hint' }, 'Копий пока нет'),
      Row(Btn('💾 Сделать копию сейчас', async () => { const r = await api.backupNow(); if (r.ok) { toast('Копия создана'); ach('backup'); setTab('backup'); } else toast(r.error); }), Btn('📁 Открыть папку копий', () => api.backupOpen())), F('check', 'autoBackup', 'Делать копию автоматически раз в день')),
    G('Самопроверка программы', h('p', { class: 'hint small left' }, 'Проверяет, что на этом ПК работают локальный терминал, Windows Hello, RDP, WSL, COM-порты, шифрование и связь с GitHub.'),
      Row(Btn('🩺 Запустить проверку', async () => { report.innerHTML = '⏳ Проверяю (до 30 секунд)…'; const r = await api.selfTest(); ach('selftest'); report.innerHTML = ''; for (const x of r) report.append(h('div', { class: 'strow ' + x.ok }, h('span', {}, { ok: '✅', fail: '❌', warn: '⚠️' }[x.ok] || 'ℹ️'), h('b', {}, x.name), h('span', { class: 'dim' }, x.info))); report.append(Btn('⎘ Копировать отчёт', () => { api.clipWrite(r.map(x => `${x.ok.toUpperCase()}  ${x.name}: ${x.info}`).join('\n')); toast('Отчёт скопирован'); })); })), report),
    G('Журнал ошибок', h('p', { class: 'hint small left' }, 'Если что-то сломалось — откройте журнал и пришлите файл разработчику. Паролей в нём нет.'),
      Row(Btn('📄 Показать', async () => { logBox.hidden = false; logBox.textContent = (await api.logRead()) || 'Ошибок нет 👍'; }), Btn('📁 Открыть файл', () => api.logOpen()), Btn('🧹 Очистить', async () => { await api.logClear(); logBox.textContent = 'Очищено'; })), logBox)
  ];
};
// применение
const _applyUI14 = applyUI;
applyUI = function () {
  if (!S || S.locked) return _applyUI14();
  loadCustomThemes();
  const d = sub('display');
  if (d.seasonAuto) { const id = seasonalTheme(); if (d.theme !== id) { set().display = { ...d, theme: id }; } }
  _applyUI14();
  document.body.classList.toggle('noanim', sub('display').animations === false);
  document.body.classList.toggle('bigicons', !!sub('display').bigIcons);
  HKM = hkMap(); fxAnimApply(); armStatus(); bindHints(); pushMonActive();
  for (const t of tabs.values()) if (t.term) try { t.term.options.smoothScrollDuration = sub('term').smooth === false ? 0 : 110; } catch { }
};
const _setOk14 = $('#setOk').onclick;
$('#setOk').onclick = async () => {
  const monChanged = 'monInterval' in draft && draft.monInterval !== set().monInterval;
  if (draft.hotkeys) { await saveSettings({ hotkeys: draft.hotkeys }); delete draft.hotkeys; }
  await _setOk14();
  if (monChanged) api.monRestart();
};

// ================= МЕНЮ, ПАНЕЛЬ ИНСТРУМЕНТОВ =================
const _mView = MENUS.view; MENUS.view = () => [..._mView(), '-', { label: (isPrivacy() ? '✓ ' : '') + 'Режим скрытия IP   Ctrl+Shift+H', fn: () => setPrivacy(!isPrivacy()) }, { label: '🎨 Оформление…', fn: () => openSettings('display') }];
const _mTools = MENUS.tools; MENUS.tools = () => [{ label: '🔐 Сейф паролей   Ctrl+Shift+P', fn: openVault }, { label: '❓ Объяснить команду', fn: () => toolExplain() }, { label: '📊 Статистика', fn: openStats }, { label: '🏆 Достижения', fn: openAchievements }, '-', ..._mTools()];
const _TOOLS14 = TOOLS; TOOLS = () => [..._TOOLS14(), '-', { label: '🔐 Сейф паролей', fn: openVault }, { label: '📊 Статистика', fn: openStats }, { label: '🏆 Достижения', fn: openAchievements }];
window.EXTRA_TOOL_GROUPS = () => [
  ['Панели сервера (активная вкладка)', [
    ['cron', 'Расписание задач (cron)', openCron], ['shield', 'Файрвол UFW', openUfw], ['fire', 'Fail2ban (защита от перебора)', openFail2ban],
    ['users', 'Пользователи сервера', openUsers], ['pkg', 'Установка программ в 1 клик', openInstaller], ['ssl', 'SSL-сертификаты', openSsl]]],
  ['Безопасность', [
    ['vault', 'Сейф паролей и ключей', openVault], ['lock', 'Генератор паролей', () => toolPassgen()], ['ssl', 'Проверка SSL сайта', () => toolSsl()],
    ['shield', 'IP в чёрных списках?', () => toolDnsbl()], ['search', 'WHOIS домена / IP', () => toolWhois()]]],
  ['APEX Term', [
    ['news', 'Объяснить команду', () => toolExplain()], ['stats', 'Статистика подключений', openStats], ['trophy', 'Достижения', openAchievements],
    ['palette', 'Создать своё оформление', () => { openSettings('display'); setTimeout(() => themeEditor(), 300); }], ['check', 'Самопроверка программы', () => openSettings('backup')]]]
];

// ================= ЗАПУСК =================
sftpEmpty();
window.addEventListener('load', () => { setTimeout(() => { if (window.ach && S && !S.locked) { checkCountAch(); checkTimeAch(); } }, 4000); });
// boot() запускается в конце f15-fun.js — после всех дополнений 1.5

// ================= Красивое окно «Что нового» при обновлении =================
const TAG_BY_LABEL = { 'НОВОЕ': 'new', 'УЛУЧШЕНО': 'imp', 'ИСПРАВЛЕНО': 'fix', 'БЕЗОПАСНОСТЬ': 'sec' };
function parseReleaseNotes(md) {
  const txt = String(md || '');
  const title = ((txt.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1] || '').replace(/<[^>]+>/g, '').trim();
  const date = ((txt.match(/<p align="center">(\d{1,2}\.\d{1,2}\.\d{4})<\/p>/) || [])[1] || '');
  const items = [], files = []; let more = '';
  for (const raw of txt.split('\n')) {
    const l = raw.trim();
    const m = l.match(/^!\[([^\]]+)\]\([^)]*\)\s*(.+)$/);
    if (m) { items.push([TAG_BY_LABEL[m[1].toUpperCase()] || 'new', m[2].replace(/\s+$/, '')]); continue; }
    const f = l.match(/^(?:\*\*|<b>)([^*<]+\.exe)(?:\*\*|<\/b>)\s*—\s*(.+)$/);
    if (f) { files.push([f[1], f[2].replace(/<[^>]+>/g, '').replace(/[`*]/g, '')]); continue; }
    const c = l.match(/Все изменения:\**\s*(https:\/\/\S+)/); if (c) more = c[1];
  }
  return { title, date, items, files, more };
}
function showReleaseNotes(info) {
  const n = parseReleaseNotes(info.notes);
  const counts = {}; n.items.forEach(([t]) => counts[t] = (counts[t] || 0) + 1);
  const groups = [['new', '✨ Новое'], ['imp', '⚡ Улучшено'], ['fix', '🔧 Исправлено'], ['sec', '🛡 Безопасность']];
  const body = h('div', { class: 'rn' },
    h('div', { class: 'rnhead' }, h('i', { class: 'ico ico-logo rnlogo' }), h('div', {},
      h('div', { class: 'rnver' }, `APEX Term ${info.latest}`), h('div', { class: 'rntitle' }, n.title.replace(/^APEX Term [\d.]+\s*—\s*/, '') || 'Новая версия'),
      h('div', { class: 'rnmeta' }, n.date ? h('span', {}, '📅 ' + n.date) : null, h('span', {}, `у вас ${APP.version} → ${info.latest}`))),
      h('div', { class: 'rncounts' }, groups.filter(([k]) => counts[k]).map(([k]) => { const g = CHANGELOG_TAGS[k]; return h('span', { class: 'rncount', style: `--c:${g.color}` }, h('b', {}, counts[k]), g.label); }))),
    h('div', { class: 'rnlist' }, ...(n.items.length ? groups.filter(([k]) => counts[k]).map(([k, t]) => h('div', { class: 'rngroup' }, h('div', { class: 'rngtitle', style: `color:${CHANGELOG_TAGS[k].color}` }, t),
      ...n.items.filter(x => x[0] === k).map(([tg, text]) => h('div', { class: 'rnitem', style: `--c:${CHANGELOG_TAGS[tg].color}` }, tagEl(tg), h('span', {}, text)))))
      : [h('pre', { class: 'toolout' }, String(info.notes || '').replace(/<[^>]+>/g, '').slice(0, 3000))])),
    n.files.length ? h('div', { class: 'rnfiles' }, ...n.files.map(([f, d]) => h('div', { class: 'rnfile' + (/web/i.test(f) ? '' : ' main') }, h('span', { class: 'rnficon' }, /web/i.test(f) ? '🌐' : '📦'), h('div', {}, h('b', {}, f), h('div', { class: 'dim small' }, d))))) : null);
  const d = h('div', { class: 'modal show', style: 'z-index:62' }, h('div', { class: 'dlg wide rndlg' },
    h('div', { class: 'dlgtitle' }, `🎉 Что нового в ${info.latest}`, h('button', { class: 'x', onclick: () => d.remove() }, '✕')),
    h('div', { class: 'dlgbody' }, body),
    h('div', { class: 'dlgfoot' },
      info.url ? h('button', { class: 'btn ok big', onclick: () => { d.remove(); installUpdate(); } }, '⬇ Скачать и установить') : null,
      info.page ? h('button', { class: 'btn', onclick: () => api.openUrl(n.more || info.page) }, '🐙 Открыть на GitHub') : null,
      h('button', { class: 'btn', onclick: () => d.remove() }, 'Позже'))));
  d.addEventListener('keydown', e => { if (e.key === 'Escape') d.remove(); });
  document.body.append(d); if (window.i18nApply) i18nApply(d);
}
$('#updNews').onclick = () => updInfo && showReleaseNotes(updInfo);

// ================= СЕЙФ: пароль только для сейфа =================
let vaultDlg = null;
function vaultUnlock(confirmOnly) {
  if (vaultDlg) return vaultDlg;
  vaultDlg = new Promise(async res => {
    // сейф может открываться сам на этом компьютере (Настройки → Безопасность)
    const a = confirmOnly ? null : await api.autoVaultTry().catch(() => ({}));
    if (a && a.ok) { vaultDlg = null; S = await api.getStore(); renderTree(); renderRecent(); return res(true); }
    const hs = await api.helloStatus().catch(() => ({}));
    const inp = h('input', { type: 'password', placeholder: 'пароль сейфа', class: 'vaultpw' }), err = h('div', { class: 'vaulterr' });
    let done = false;
    const fin = async ok => { if (done) return; done = true; d.remove(); vaultDlg = null; if (ok && !confirmOnly) { S = await api.getStore(); renderTree(); renderRecent(); toast('🔓 Сейф открыт'); } res(ok); };
    const go = async () => { err.textContent = 'Проверка…'; const r = confirmOnly ? await api.vaultConfirm(inp.value) : await api.unlock(inp.value); if (r.ok) return fin(true); err.textContent = r.error + (r.fails > 2 ? ' — подождите перед следующей попыткой' : ''); inp.select(); };
    const d = h('div', { class: 'modal show', style: 'z-index:90' }, h('div', { class: 'dlg vaultdlg' },
      h('div', { class: 'vaulthead' }, h('i', { class: 'ico ico-vault vaultico' }), h('div', {}, h('b', {}, confirmOnly ? 'Вход в сейф паролей' : 'Сейф закрыт'), h('div', { class: 'dim small' }, confirmOnly ? 'Введите пароль сейфа. Для подключения к серверам он не нужен.' : 'Введите пароль сейфа последний раз на этом компьютере — дальше он будет нужен только для входа в «Сейф паролей», а к серверам программа будет подключаться без него.'))),
      h('div', { class: 'dlgbody' }, inp, err),
      h('div', { class: 'dlgfoot' }, hs.enabled ? h('button', { class: 'btn', onclick: async () => { err.textContent = 'Подтвердите в окне Windows Hello…'; const r = await api.helloUnlock(); if (r.ok) fin(true); else err.textContent = r.error; } }, '🪟 Windows Hello') : null,
        h('button', { class: 'btn ok', onclick: go }, confirmOnly ? '🔓 Войти' : '🔓 Открыть сейф'), h('button', { class: 'btn', onclick: () => fin(false) }, 'Отмена'))));
    inp.onkeydown = e => { if (e.key === 'Enter') go(); if (e.key === 'Escape') fin(false); };
    document.body.append(d); setTimeout(() => inp.focus(), 50);
  });
  return vaultDlg;
}
window.vaultUnlock = vaultUnlock;
window.addEventListener('apex-vault-confirm', async () => { const ok = await vaultUnlock(true); window.dispatchEvent(new CustomEvent('apex-vault-confirmed', { detail: ok })); });
window.addEventListener('apex-vault-needed', async () => { const ok = await vaultUnlock(); window.dispatchEvent(new CustomEvent('apex-vault-result', { detail: ok })); });
api.onVaultOpened(async () => { S = await api.getStore(); renderTree(); renderRecent(); });
window.onVaultLocked = async () => { S = await api.getStore(); renderTree(); renderRecent(); toast('🔒 Сейф закрыт: IP, логины и пароли скрыты', 3500); };
// редактирование сессии — только с открытым сейфом (иначе в окне нет IP и логина)
const _openSessionDialog14 = openSessionDialog;
openSessionDialog = async function (s, folder) {
  if (s && s.id && S.vaultLocked) { if (!await vaultUnlock()) return; s = S.sessions.find(x => x.id === s.id) || s; }
  return _openSessionDialog14(s, folder);
};
// после смены режима защиты
const _setOk14b = $('#setOk').onclick;
$('#setOk').onclick = async () => { await _setOk14b(); S = await api.getStore(); if (S.locked) showLock(); renderTree(); };

// раздел «Серверы» в сейфе: IP, логины и пароли всех серверов
async function vaultServers(box) {
  box.innerHTML = '';
  const list = S.sessions.filter(s => s.type !== 'file' && s.type !== 'shell' && s.type !== 'wsl')
    .sort((a, b) => (a.name || a.host || '').localeCompare(b.name || b.host || '', 'ru', { numeric: true }));
  const sq = ((box.closest('#toolBody') || document).querySelector('input[placeholder="🔍 Поиск"]') || {}).value || '';
  const q = sq.trim().toLowerCase();
  let shown = 0;
  for (const s of list) {
    if (q && !`${s.name} ${s.host} ${s.user} ${s.url || ''} ${s.notes || ''}`.toLowerCase().includes(q)) continue;
    shown++;
    const pw = h('code', { class: 'vsec' }, s.hasPassword ? '••••••••' : (s.auth === 'key' ? '🔑 вход по ключу' : '—'));
    box.append(h('div', { class: 'vrow' }, iconEl(s.icon, sessIcon(s)), h('div', { class: 'vmain' }, h('b', {}, s.name || s.host), h('div', { class: 'dim small pii' }, `${s.user || ''}${s.user ? '@' : ''}${s.host || s.url || ''}${s.port && s.host ? ':' + s.port : ''}`), pw),
      h('div', { class: 'acts' },
        s.host ? h('button', { class: 'btn mini', title: 'Копировать IP', onclick: () => { api.clipWrite(s.host); toast('IP скопирован'); } }, 'IP') : null,
        s.user ? h('button', { class: 'btn mini', title: 'Копировать логин', onclick: () => { api.clipWrite(s.user); toast('Логин скопирован'); } }, '👤') : null,
        s.hasPassword ? h('button', { class: 'btn mini', title: 'Показать пароль', onclick: async () => { if (pw.dataset.open) { pw.textContent = '••••••••'; pw.dataset.open = ''; return; } const x = await api.vaultSessionSecret(s.id); pw.textContent = x && x.password || '—'; pw.dataset.open = '1'; } }, '👁') : null,
        s.hasPassword ? h('button', { class: 'btn mini', title: 'Копировать пароль (очистится через 30 с)', onclick: async () => { const x = await api.vaultSessionSecret(s.id); if (x && x.password) { api.clipWrite(x.password); toast('Пароль скопирован'); setTimeout(() => { try { if (api.clipRead() === x.password) api.clipWrite(''); } catch { } }, 30000); } } }, '⎘') : null,
        h('button', { class: 'btn mini', title: 'Изменить', onclick: () => { hideModal('#dlgTool'); openSessionDialog(s); } }, '✎'))));
  }
  if (!list.length) box.append(h('div', { class: 'hint' }, 'Серверов пока нет'));
  else if (!shown) box.append(h('div', { class: 'hint' }, 'Ничего не найдено'));
}
const _openVault14 = openVault;
openVault = async function () {
  if (S.hasMaster && S.vaultLocked && !await vaultUnlock()) return;
  await _openVault14();
  const body = $('#toolBody'); const records = body.querySelector('.vlist'); if (!records) return;
  const srv = h('div', { class: 'vlist' }); srv.hidden = true;
  const tabs2 = h('div', { class: 'chips' },
    h('button', { class: 'chip sel', onclick: e => { records.hidden = false; srv.hidden = true; [...body.querySelectorAll('.chips .chip')].forEach(c => c.classList.toggle('sel', c === e.currentTarget)); } }, '🔑 Записи'),
    h('button', { class: 'chip', onclick: async e => { records.hidden = true; srv.hidden = false; [...body.querySelectorAll('.chips .chip')].forEach(c => c.classList.toggle('sel', c === e.currentTarget)); await vaultServers(srv); } }, `🖥 Серверы (${S.sessions.length})`));
  records.before(tabs2); records.after(srv);
  const sIn = body.querySelector('input[placeholder="🔍 Поиск"]'); if (sIn) sIn.addEventListener('input', () => { if (!srv.hidden) vaultServers(srv); });
  if (S.hasMaster) { const lk = h('button', { class: 'btn', onclick: () => { hideModal('#dlgTool'); lockNow(); } }, '🔒 Закрыть сейф'); body.querySelector('.p14bar').append(lk); }
};
// кнопка «Удалить APEX Term» в «О программе»
document.addEventListener('click', e => { if (e.target && e.target.id === 'apexUninstall') { if (confirm('Запустить удаление APEX Term?\nСессии и пароли можно будет оставить.')) api.appUninstall().then(r => toast(r.ok ? 'Открываю программу удаления…' : r.error, 6000)); } });
(function addUninstallBtn() { const about = $('#set-about'); if (about && !$('#apexUninstall')) about.append(h('div', { class: 'aboutun' }, h('button', { class: 'btn', id: 'apexUninstall', type: 'button' }, '🗑 Удалить APEX Term…'), h('span', { class: 'dim small' }, ' — сессии и пароли можно оставить на случай повторной установки'))); })();

// ================= Ключ сервера изменился (как в MobaXterm) =================
window.hostKeyChanged = function (id, p) {
  let done = false;
  const fin = v => { if (done) return; done = true; d.remove(); api.askReply(id, v); };
  const more = h('div', { class: 'hkmore', hidden: true },
    h('div', {}, 'Сохранённый ключ: ', ...p.old.map((x, i) => h('code', {}, x + ((p.times || [])[i] ? `  (сохранён ${new Date(p.times[i]).toLocaleString()})` : '  (дата неизвестна — сохранён до версии 1.5)')))), h('div', {}, 'Ключ сейчас: ', h('code', {}, p.fp)),
    h('p', { class: 'dim small' }, 'Если сервер недавно переустанавливали или обновляли — это нормально, примите новый ключ. Если нет — возможно, кто-то подменил сервер: откажитесь и проверьте отпечаток в панели хостинга.'));
  const d = h('div', { class: 'modal show', style: 'z-index:92' }, h('div', { class: 'dlg hkdlg' },
    h('div', { class: 'dlgtitle' }, `Подключение к ${isPrivacy() ? 'серверу' : p.host} (порт ${p.port})`, h('button', { class: 'x', onclick: () => fin(false) }, '✕')),
    h('div', { class: 'dlgbody' },
      h('div', { class: 'hktop' }, h('span', { class: 'hkwarn' }, '⚠'), h('div', {}, h('b', {}, 'Внимание: ключ сервера изменился'),
        h('p', {}, 'Ключ сервера отличается от сохранённого при прошлом подключении. Значит, либо сервер переустановили или обновили, либо вы подключились к другому компьютеру, который выдаёт себя за этот сервер.'))),
      h('button', { class: 'btn hkbtn ok', onclick: () => fin('replace') }, '✔ Принять новый ключ и подключиться'),
      h('button', { class: 'btn hkbtn', onclick: () => fin(false) }, '✖ Отказаться и прервать подключение'),
      h('button', { class: 'btn mini hkinfo', onclick: () => { more.hidden = !more.hidden; } }, 'Подробнее…'), more,
      h('p', { class: 'dim small hknote' }, 'Если по этому адресу работают несколько серверов (виртуальный IP, балансировщик), сохраните новый ключ, не удаляя старые:'),
      h('button', { class: 'btn hkbtn', onclick: () => fin('add') }, '➕ Принять и сохранить как дополнительный ключ (старые остаются)'))));
  d.addEventListener('keydown', e => { if (e.key === 'Escape') fin(false); });
  document.body.append(d);
};

// ================= Ключ восстановления и «Забыли пароль?» =================
window.showRecoveryCode = function (code) {
  return new Promise(res => {
    const ok = h('button', { class: 'btn ok', disabled: true, onclick: () => { d.remove(); res(); } }, 'Готово');
    const chk = h('input', { type: 'checkbox', onchange: () => { ok.disabled = !chk.checked; } });
    const d = h('div', { class: 'modal show', style: 'z-index:259' }, h('div', { class: 'dlg rcdlg' },
      h('div', { class: 'vaulthead' }, h('span', { class: 'rcico' }, '🗝'), h('div', {}, h('b', {}, 'Ключ восстановления'),
        h('div', { class: 'dim small' }, 'Если забудете пароль сейфа, этим ключом можно задать новый пароль — без потери серверов и паролей.'))),
      h('div', { class: 'dlgbody' },
        h('div', { class: 'rccode' }, code),
        h('div', { class: 'row rcbtns' },
          h('button', { class: 'btn', onclick: () => { api.clipWrite(code); toast('Ключ скопирован'); } }, '⎘ Копировать'),
          h('button', { class: 'btn', onclick: async () => { const r = await api.localSaveFile('', `APEX Term — ключ восстановления сейфа\r\n\r\n${code}\r\n\r\nСоздан: ${new Date().toLocaleString()}\r\nХраните отдельно от компьютера (флешка, бумага, телефон).\r\n`); if (r.ok) toast('Сохранено: ' + r.path, 4000); } }, '💾 Сохранить в файл')),
        h('p', { class: 'rcwarn' }, '⚠ Ключ показывается только сейчас. Запишите его на бумагу или сохраните на флешку. Без пароля и без этого ключа открыть сейф невозможно — даже разработчику.'),
        h('label', { class: 'rcchk' }, chk, ' Я записал(а) ключ в надёжное место')),
      h('div', { class: 'dlgfoot' }, ok)));
    document.body.append(d); if (window.i18nApply) i18nApply(d);
  });
};

window.forgotPassword = function () {
  return new Promise(res => {
    let done = false; const fin = ok => { if (done) return; done = true; d.remove(); res(ok); };
    const code = h('input', { placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX', class: 'rcinput', spellcheck: false });
    const p1 = h('input', { type: 'password', placeholder: 'новый пароль сейфа (от 6 символов)' });
    const p2 = h('input', { type: 'password', placeholder: 'повторите новый пароль' });
    const err = h('div', { class: 'vaulterr' }), err2 = h('div', { class: 'vaulterr' });
    const word = h('input', { placeholder: 'СБРОСИТЬ' });
    const byKey = h('div', {},
      h('p', { class: 'dim small' }, 'Введите ключ восстановления, который программа показала при создании пароля (24 буквы и цифры, дефисы можно не писать).'),
      code, p1, p2, err,
      h('button', { class: 'btn ok wide', onclick: async () => {
        if (p1.value !== p2.value) return err.textContent = 'Пароли не совпадают';
        err.textContent = 'Проверка…';
        const r = await api.recoveryUse(code.value, p1.value);
        if (!r.ok) return err.textContent = r.error + (r.fails > 2 ? ' — подождите перед следующей попыткой' : '');
        toast('🔓 Новый пароль сейфа задан, все данные на месте', 4500); fin(true);
      } }, '🔓 Восстановить и задать новый пароль'));
    const byReset = h('div', { hidden: true },
      h('p', { class: 'rcwarn' }, '⚠ Если нет ни пароля, ни ключа восстановления, сейф можно только сбросить. Названия сессий, папки и настройки останутся, но IP-адреса, логины, пароли серверов и записи сейфа будут удалены — их придётся ввести заново.'),
      h('p', { class: 'dim small' }, 'Для подтверждения напишите слово СБРОСИТЬ:'), word, err2,
      h('button', { class: 'btn danger wide', onclick: async () => {
        const r = await api.vaultReset(word.value);
        if (!r.ok) return err2.textContent = r.error;
        toast('Сейф сброшен. Задайте новый пароль в Настройках → Защита', 5000); fin(true);
      } }, '🗑 Сбросить сейф'));
    const tab = (on) => { byKey.hidden = on !== 0; byReset.hidden = on !== 1; t0.classList.toggle('on', on === 0); t1.classList.toggle('on', on === 1); };
    const t0 = h('button', { class: 'chip on', onclick: () => tab(0) }, '🗝 По ключу восстановления');
    const t1 = h('button', { class: 'chip', onclick: () => tab(1) }, '🗑 Нет ключа — сбросить сейф');
    const d = h('div', { class: 'modal show', style: 'z-index:260' }, h('div', { class: 'dlg rcdlg' },
      h('div', { class: 'dlgtitle' }, 'Забыли пароль сейфа?', h('button', { class: 'x', onclick: () => fin(false) }, '✕')),
      h('div', { class: 'dlgbody' }, h('div', { class: 'chips rctabs' }, t0, t1), byKey, byReset)));
    d.addEventListener('keydown', e => { if (e.key === 'Escape') fin(false); });
    document.body.append(d); if (window.i18nApply) i18nApply(d); setTimeout(() => code.focus(), 50);
  });
};

// ссылка «Забыли пароль?» на экране блокировки
(() => {
  const box = document.querySelector('#lock .lockbox'); if (!box) return;
  const a = h('button', { class: 'linkbtn forgot', onclick: async () => {
    const ok = await forgotPassword(); if (!ok) return;
    $('#lock').classList.remove('show'); await boot(); focusActive();
  } }, 'Забыли пароль?');
  box.append(a);
})();
// и в окне «Сейф закрыт»
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) {
  const dlg = n.querySelector && n.querySelector('.vaultdlg'); if (!dlg || dlg.querySelector('.forgot')) continue;
  const err = dlg.querySelector('.vaulterr');
  err.after(h('button', { class: 'linkbtn forgot', onclick: async () => {
    const ok = await forgotPassword(); if (!ok) return;
    S = await api.getStore(); renderTree(); renderRecent();
    const st = await api.vaultState(); if (!st.locked) [...dlg.querySelectorAll('.btn')].find(b => b.textContent.includes('Отмена'))?.click();
  } }, 'Забыли пароль?'));
} }).observe(document.body, { childList: true });
