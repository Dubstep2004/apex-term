// APEX Term — интерфейс
'use strict';
// 1.5.48: append(…, null) у браузера дописывает слово «null» — пустые значения просто пропускаем
for (const P of [Element.prototype, DocumentFragment.prototype]) for (const m of ['append', 'prepend', 'replaceChildren', 'after', 'before']) { const o = P[m]; if (o) P[m] = function (...a) { return o.apply(this, a.filter(x => x != null && x !== false)); }; }
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
const ico = (n, cls = 'sm') => h('i', { class: `ico ico-${n} ${cls}` });
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', ms); }
const fmtBytes = b => { if (b == null) return '—'; const u = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ']; let i = 0; while (b >= 1024 && i < 4) { b /= 1024; i++; } return (i ? b.toFixed(b < 10 ? 2 : 1) : b) + ' ' + u[i]; };
const fmtGB = b => (b / 1073741824).toFixed(2).replace('.', ',') + ' ГБ';
const fmtUp = s => { const d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600); return d ? `${d} д ${hh} ч` : `${hh} ч ${Math.floor(s % 3600 / 60)} мин`; };

let S = null;                 // хранилище из main
const tabs = new Map();       // id -> tab
let activeId = 'home', splitMode = false, secondId = null, multi = false;
let tabSeq = 0;
// в отдельном окне у вкладок свой префикс, чтобы номера не совпадали с главным окном
const TABP = (() => { try { const w = new URLSearchParams(location.search).get('wid'); return w ? `w${w.replace(/\D/g, '')}t` : 't'; } catch { return 't'; } })();

const OLD_THEME = { black: 'win11dark', solar: 'solardark', light: 'win11light' };
const sub = k => (S && S.settings[k]) || {};
// цвета терминала: тема сессии → тема терминала из настроек → цвета текущего оформления
function termTheme(session) {
  const pick = id => id && THEMES_BY_ID[OLD_THEME[id] || id];
  const t = pick(session && session.theme) || (set().termTheme && set().termTheme !== 'app' && pick(set().termTheme)) || pick(sub('display').theme) || THEMES_BY_ID.apex;
  return t.term;
}
const termFont = () => sub('term').font || 'Consolas, "Cascadia Mono", "DejaVu Sans Mono", monospace';
const set = () => S.settings;
async function saveSettings(patch) { const r = await api.saveSettings(patch); S = r; }

// ================== ЗАПУСК / БЛОКИРОВКА ==================
async function boot() {
  const r = await api.getStore();
  if (r.locked) return showLock();
  S = r;
  if (!S.settings.macros) await saveSettings({ macros: [
    { name: 'Место на диске', cmd: 'df -h' }, { name: 'Память', cmd: 'free -h' },
    { name: 'Процессы', cmd: 'htop || top' }, { name: 'Обновить пакеты', cmd: 'apt update && apt list --upgradable' },
    { name: 'Открытые порты', cmd: 'ss -tulpn' }, { name: 'Docker контейнеры', cmd: 'docker ps' }] });
  $('#monToggle').checked = !!set().monitoring;
  applyUI();
  renderTree(); renderRecent(); renderMacros(); applySidebarWidth();
  armAutoLock();
  if (!boot.done) {
    boot.done = true;
    const start = sub('misc').startTab || (set().restore ? 'restore' : 'home');
    if (start === 'restore') (set().lastOpen || []).map(id => S.sessions.find(s => s.id === id)).filter(Boolean).forEach(s => openSession(s));
    if (start === 'local') openLocalTab();
    const pend = await api.openPending(); const ps = pend && S.sessions.find(x => x.id === pend); if (ps) openSession(ps);
    api.onOpenSession(id => { const x = S.sessions.find(y => y.id === id); if (x) openSession(x); });
    APP = await api.appInfo();
    // проверка обновлений ставится первой — что бы ни случилось дальше, плашка «Вышла новая версия» появится
    if (set().checkUpdates !== false) setTimeout(() => checkUpdates(true), 1500);
    try { if (set().lastSeenVersion !== APP.version) { const prev = set().lastSeenVersion, first = !prev; await saveSettings({ lastSeenVersion: APP.version }); if (!first) { const go = () => window.showWhatsNew ? showWhatsNew(prev) : openSettings('news'); document.readyState === 'complete' ? go() : window.addEventListener('load', go, { once: true }); } } } catch (e) { console.error(e); }
  }
}
function showLock() {
  $('#lock').classList.add('show');
  $$('.modal.show').forEach(m => m.classList.remove('show'));
  $('#lockErr').textContent = ''; $('#lockInput').value = '';
  setTimeout(() => $('#lockInput').focus(), 50);
}
async function tryUnlock() {
  const btn = $('#lockOk'); btn.disabled = true; $('#lockErr').textContent = 'Проверка…';
  const r = await api.unlock($('#lockInput').value);
  btn.disabled = false;
  if (!r.ok) { $('#lockErr').textContent = r.error + (r.fails > 2 ? ' — подождите перед следующей попыткой' : ''); $('#lockInput').select(); return; }
  $('#lock').classList.remove('show');
  await boot();
  focusActive();
}
$('#lockOk').onclick = tryUnlock;
$('#lockInput').onkeydown = e => { if (e.key === 'Enter') tryUnlock(); };
async function lockNow() {
  const r = await api.lock();
  if (!r.ok) return toast(r.error);
  if (r.mode === 'vault') return window.onVaultLocked && onVaultLocked();
  showLock();
}
$('#tbLock').onclick = lockNow;
let idleTimer = null;
function armAutoLock() {
  clearTimeout(idleTimer);
  const m = +(set().autoLock || 0);
  if (!m || !S.hasMaster) return;
  idleTimer = setTimeout(() => { if (!$('#lock').classList.contains('show')) lockNow(); }, m * 60000);
}
['mousemove', 'keydown', 'mousedown', 'wheel'].forEach(ev => window.addEventListener(ev, () => { if (S && !$('#lock').classList.contains('show')) armAutoLock(); }, { passive: true, capture: true }));

// ================== ДЕРЕВО СЕССИЙ ==================
let selNode = null;
function folderChildren(parent) {
  return S.folders.filter(f => { const i = f.lastIndexOf('/'); return (i < 0 ? '' : f.slice(0, i)) === parent; }).sort((a, b) => a.localeCompare(b));
}
const isCollapsed = f => (set().collapsed || []).includes(f);
async function toggleFolder(f) {
  const c = new Set(set().collapsed || []); c.has(f) ? c.delete(f) : c.add(f);
  await saveSettings({ collapsed: [...c] }); renderTree();
}
const connectedIds = () => new Set([...tabs.values()].filter(t => t.status === 'on').map(t => t.session && t.session.id));
const sessIcon = s => ({ browser: 'globe', sftp: 'sftp', telnet: 'telnet', rdp: 'rdp', vnc: 'vnc', ftp: 'ftp', serial: 'serial', file: 'file', shell: 'shell', mosh: 'mosh', s3: 's3', wsl: 'wsl' }[s.type] || 'key');
function folderIcon(f) { return (set().folderColors || {})[f] === 'red' ? 'folderred' : 'folder'; }

// ================== СОРТИРОВКА (1.5.47): запоминается для каждого списка ==================
const ncmp = (a, b) => String(a || '').localeCompare(String(b || ''), 'ru', { numeric: true, sensitivity: 'base' });
function sortGet(k, def) { try { return ((set().sorts || {})[k]) || def; } catch { return def; } }
async function sortSet(k, v) { await saveSettings({ sorts: { ...(set().sorts || {}), [k]: v } }); }
// выпадающий список «⇅ сортировка»: opts = [[значение, подпись], …]
function sortSel(k, opts, def, onChange, cls = '') {
  const sel = h('select', { class: 'sortsel', title: 'Сортировка' }, ...opts.map(([v, l]) => h('option', { value: v }, l)));
  sel.value = sortGet(k, def); if (sel.selectedIndex < 0) sel.value = def;
  sel.onchange = async () => { await sortSet(k, sel.value); onChange(sel.value); };
  return h('label', { class: 'sortbox ' + cls, title: 'Сортировка — запоминается' }, h('span', { class: 'sorti' }, '⇅'), sel);
}
// заголовки таблицы, по которым можно сортировать кликом (▲/▼ как в SFTP)
function sortHead(ths, k, def, onChange) {
  const cur = () => sortGet(k, def); // «ключ» или «-ключ» (по убыванию)
  const paint = () => ths.forEach(th => { const c = cur(), key = c.replace(/^-/, ''); th.classList.toggle('sorted', th.dataset.sort === key); th.dataset.dir = c.startsWith('-') ? '▼' : '▲'; });
  ths.forEach(th => { if (!th.dataset.sort) return; th.classList.add('sortable'); th.onclick = async () => { const c = cur(), key = c.replace(/^-/, ''); await sortSet(k, key === th.dataset.sort && !c.startsWith('-') ? '-' + key : th.dataset.sort); paint(); onChange(cur()); }; });
  paint();
}
function sortBy(list, spec, getters) {
  const desc = spec.startsWith('-'), key = spec.replace(/^-/, ''), g = getters[key];
  if (!g) return list;
  return list.slice().sort((a, b) => { const x = g(a), y = g(b); const r = typeof x === 'number' && typeof y === 'number' ? x - y : ncmp(x, y); return desc ? -r : r; });
}
// сессии слева
const TREE_SORTS = [['name', 'По имени'], ['recent', 'Недавние сверху'], ['freq', 'Частые сверху'], ['online', 'Доступные сверху'], ['host', 'По IP / адресу'], ['type', 'По типу']];
function sessCmp() {
  const m = sortGet('tree', 'name'), st = set().stats || {}, nm = (a, b) => ncmp(a.name || a.host, b.name || b.host);
  if (m === 'recent') { const rec = set().recent || []; const r = s => { const i = rec.indexOf(s.id); return i < 0 ? 1e9 - ((st[s.id] || {}).last || 0) / 1e4 : i; }; return (a, b) => r(a) - r(b) || nm(a, b); }
  if (m === 'freq') return (a, b) => ((st[b.id] || {}).n || 0) - ((st[a.id] || {}).n || 0) || nm(a, b);
  if (m === 'online') { const on = connectedIds(), SS = typeof STATUS !== 'undefined' ? STATUS : {}; const sc = s => on.has(s.id) ? 0 : typeof SS[s.id] === 'number' ? 1 : SS[s.id] === false ? 3 : 2; return (a, b) => sc(a) - sc(b) || nm(a, b); }
  if (m === 'host') { const ip = s => String(s.host || s.url || '').replace(/\d+/g, d => d.padStart(3, '0')); return (a, b) => ncmp(ip(a), ip(b)) || nm(a, b); }
  if (m === 'type') return (a, b) => ncmp(a.type || 'ssh', b.type || 'ssh') || nm(a, b);
  return nm;
}
function renderTree() {
  const tree = $('#tree'); tree.innerHTML = '';
  const on = connectedIds();
  const root = h('div', { class: 'node', 'data-folder': '' }, h('span', { class: 'tw' }), ico('star'), h('span', { class: 'rootnm' }, window.tr ? tr('Сессии пользователя') : 'Сессии пользователя'));
  bindFolderNode(root, '');
  tree.append(root);
  const q = ($('#quick').value || '').trim().toLowerCase();
  if (q) {
    const found = S.sessions.filter(s => [s.name, s.host, s.url, s.folder, s.note].join(' ').toLowerCase().includes(q));
    if (!found.length) tree.append(h('div', { class: 'hint small' }, 'Ничего не найдено. Enter — подключиться к этому адресу.'));
    for (const s of found.sort(sessCmp())) tree.append(sessNode(s, 1, on));
    return fillFolderList();
  }
  const walk = (parent, depth) => {
    for (const f of folderChildren(parent)) {
      const name = f.split('/').pop();
      const col = isCollapsed(f);
      const n = h('div', { class: 'node', 'data-folder': f, style: `padding-left:${6 + depth * 16}px` },
        h('span', { class: 'tw' }, col ? '▶' : '▼'), iconEl((set().folderIcons || {})[f], folderIcon(f)), h('span', { class: 'nm' }, name));
      bindFolderNode(n, f);
      tree.append(n);
      if (!col) walk(f, depth + 1);
    }
    for (const s of S.sessions.filter(x => (x.folder || '') === parent).sort(sessCmp())) tree.append(sessNode(s, depth, on));
  };
  walk('', 1);
  fillFolderList();
}
function sessNode(s, depth, on) {
  const tip = (s.hidden ? '🔒 IP и логин в сейфе — откроются после пароля сейфа' : s.type === 'browser' ? s.url : `${s.user}@${s.host}:${s.port}`) + (s.note ? '\n' + s.note : '');
  const n = h('div', { class: 'node', draggable: 'true', 'data-sid': s.id, style: `padding-left:${6 + depth * 16 + 12}px`, title: tip },
    iconEl(s.icon, sessIcon(s)), h('span', { class: 'nm', style: s.color && s.color !== '#4aa3ff' ? `color:${s.color}` : '' }, s.name || s.host), s.fav ? h('span', { class: 'fav', title: 'Избранное' }, '★') : null,
    h('span', { class: 'dot' + (on.has(s.id) ? ' on' : '') }));
  n.onclick = () => selectNode(n);
  n.ondblclick = () => openSession(s);
  n.oncontextmenu = e => { selectNode(n); sessionMenu(e, s); };
  n.ondragstart = e => { e.dataTransfer.setData('text/sid', s.id); };
  return n;
}
function fillFolderList() {
  const dl = $('#folderList'); dl.innerHTML = ''; S.folders.forEach(f => dl.append(h('option', { value: f })));
}
function selectNode(n) { $$('#tree .node.sel').forEach(x => x.classList.remove('sel')); n.classList.add('sel'); selNode = n; }
function bindFolderNode(n, f) {
  n.onclick = () => { selectNode(n); if (f) toggleFolder(f); };
  n.oncontextmenu = e => { selectNode(n); folderMenu(e, f); };
  n.ondragover = e => { if (e.dataTransfer.types.includes('text/sid')) { e.preventDefault(); n.classList.add('drop'); } };
  n.ondragleave = () => n.classList.remove('drop');
  n.ondrop = async e => { n.classList.remove('drop'); const id = e.dataTransfer.getData('text/sid'); if (id) { S = await api.moveSession(id, f); renderTree(); } };
}

// ================== КОНТЕКСТНЫЕ МЕНЮ ==================
function menu(e, items) {
  e.preventDefault(); e.stopPropagation();
  const m = $('#ctx'); m.innerHTML = '';
  for (const it of items) {
    if (it === '-') { m.append(h('hr')); continue; }
    m.append(h('div', { class: it.danger ? 'danger' : '', onclick: () => { hideMenu(); it.fn(); } }, it.label));
  }
  m.style.display = 'block';
  const x = Math.min(e.clientX, innerWidth - m.offsetWidth - 4), y = Math.min(e.clientY, innerHeight - m.offsetHeight - 4);
  m.style.left = x + 'px'; m.style.top = y + 'px';
}
function hideMenu() { $('#ctx').style.display = 'none'; $$('.menu.open').forEach(x => x.classList.remove('open')); }
window.addEventListener('mousedown', e => { if (!$('#ctx').contains(e.target)) hideMenu(); });
window.addEventListener('blur', hideMenu);

let copiedSession = null;
const PRESET_KEYS = ['type', 'port', 'user', 'auth', 'keyPath', 'startCmd', 'keepalive', 'compress', 'fontSize', 'theme', 'jumpId', 'color'];
function sessionMenu(e, s) {
  const ssh = !s.type || s.type === 'ssh';
  menu(e, [
    { label: '▶ Подключиться', fn: () => openSession(s) },
    ...(ssh ? [{ label: '👤 Подключиться как…', fn: async () => { const u = await prompt2('Подключиться как…', `Пользователь для ${s.host}:`, s.user); if (u) openSshTab({ quick: { host: s.host, port: s.port, user: u }, title: `${u}@${s.name}` }); } }] : []),
    ...(s.host ? [{ label: '📡 Пинг хоста', fn: () => netTool('ping', s.host) }] : []),
    '-',
    { label: '✎ Переименовать сессию', fn: async () => { const n = await prompt2('Переименовать сессию', 'Новое название:', s.name); if (n && n !== s.name) { S = await api.saveSession({ ...s, name: n, password: null }); renderTree(); renderRecent(); } } },
    { label: '✎ Изменить сессию', fn: () => openSessionDialog(s) },
    { label: '✕ Удалить', danger: true, fn: async () => { if (confirm(`Удалить сессию «${s.name}»?`)) { S = await api.deleteSession(s.id); renderTree(); renderRecent(); } } },
    { label: '⧉ Дублировать', fn: async () => { const { id, hasPassword, ...c } = s; S = await api.saveSession({ ...c, name: c.name + ' (копия)', password: null }); renderTree(); } },
    { label: '💾 Сохранить сессию в файл', fn: () => api.exportOne(s.id) },
    { label: '🖥 Ярлык на рабочем столе', fn: async () => { const r = await api.shortcut(s.id); toast(r.ok ? 'Ярлык создан на рабочем столе' : r.error); } },
    '-',
    { label: s.fav ? '☆ Убрать из избранного' : '★ В избранное (Ctrl+1…9)', fn: async () => { S = await api.saveSession({ ...s, fav: !s.fav, password: null }); renderTree(); } },
    ...(ssh ? [{ label: '🔑 Входить без пароля (установить ключ)', fn: () => installKeyFor(s) }] : []),
    { label: '⭐ Сделать настройки этой сессии стандартными', fn: async () => { const p = {}; PRESET_KEYS.forEach(k => { if (s[k] !== undefined && s[k] !== '') p[k] = s[k]; }); await saveSettings({ presets: p }); toast('Новые сессии будут создаваться с этими настройками'); } },
    { label: '⎘ Копировать настройки сессии', fn: () => { copiedSession = s; toast('Настройки скопированы — вставьте через правый клик по папке'); } },
    { label: '⎘ Копировать адрес', fn: () => { api.clipWrite(s.type === 'browser' ? s.url : s.host); toast('Скопировано'); } },
    ...(window.X14 ? X14.sessItems(s) : [])
  ]);
}
function folderMenu(e, f) {
  const inF = x => f === '' || (x.folder || '') === f || (x.folder || '').startsWith(f + '/');
  const items = [
    { label: '＋ Новая сессия здесь', fn: () => openSessionDialog(null, f) },
    { label: '📁 Новая подпапка', fn: async () => { const n = await prompt2('Новая папка', 'Название папки:'); if (n) { S = await api.addFolder((f ? f + '/' : '') + n.replace(/\//g, '-')); renderTree(); } } },
    ...(copiedSession ? [{ label: `📋 Вставить сессию «${copiedSession.name}»`, fn: async () => { const { id, hasPassword, ...c } = copiedSession; S = await api.saveSession({ ...c, name: c.name + ' (копия)', folder: f, password: null }); renderTree(); } }] : []),
    { label: '🧹 Очистить сохранённые сессии', danger: true, fn: async () => { const n = S.sessions.filter(inF).length; if (!n) return toast('Здесь нет сессий'); if (!confirm(`Удалить ${n} сессий${f ? ` из папки «${f}»` : ''}? Это нельзя отменить.`)) return; const r = await api.clearSessions(f); S = r.store; renderTree(); renderRecent(); toast(`Удалено сессий: ${r.removed}`); } },
    '-',
    { label: '📥 Импорт сессий из файла', fn: async () => { const r = await api.importJson(); S = r.store; renderTree(); if (r.error) toast(r.error); else if (r.count != null) toast(`Добавлено сессий: ${r.count}`); } },
    { label: '📤 Экспорт всех сессий в файл', fn: () => api.exportJson() },
    { label: '📥 Импорт из других программ', fn: () => menu(e, [
      { label: 'MobaXterm (.mxtsessions)', fn: doImport },
      { label: 'PuTTY (из Windows)', fn: async () => { const r = await api.importPutty(); S = r.store; renderTree(); toast(r.error || `PuTTY: добавлено сессий ${r.count}`); } },
      { label: 'Файл APEX Term (.json)', fn: async () => { const r = await api.importJson(); S = r.store; renderTree(); toast(r.error || `Добавлено сессий: ${r.count}`); } },
      ...(window.X14 ? X14.importItems() : [])]) },
    { label: '🌐 Создать HTML-страницу со списком', fn: () => api.exportHtml() },
    '-',
    { label: '▶ Подключить все сессии папки', fn: () => S.sessions.filter(x => inF(x) && x.type !== 'browser' && x.type !== 'rdp').forEach(openSession) },
    { label: '📦 Поделиться с командой (файл переноса)', fn: () => openTransfer() },
    ...(window.X14 ? X14.folderItems(f, e) : [])
  ];
  if (f) {
    items.push('-',
      { label: '✎ Переименовать', fn: async () => { const old = f.split('/').pop(); const n = await prompt2('Переименовать папку', 'Новое название:', old); if (n && n !== old) { const base = f.includes('/') ? f.slice(0, f.lastIndexOf('/') + 1) : ''; S = await api.renameFolder(f, base + n.replace(/\//g, '-')); renderTree(); } } },
      { label: (folderIcon(f) === 'folderred' ? '🟨 Обычный цвет' : '🟥 Красная папка'), fn: async () => { const fc = { ...(set().folderColors || {}) }; fc[f] = fc[f] === 'red' ? '' : 'red'; await saveSettings({ folderColors: fc }); renderTree(); } },
      { label: '✕ Удалить папку', danger: true, fn: async () => { if (confirm(`Удалить папку «${f}»? Сессии из неё переедут на уровень выше.`)) { S = await api.deleteFolder(f); renderTree(); } } });
  }
  menu(e, items);
}

// ================== ОКНО СЕССИИ ==================
let editing = null, editType = null, sessIconDraft = '';
const DEF_PORT = { ssh: 22, sftp: 22, telnet: 23, rdp: 3389 };
function openSessionDialog(s = null, folder = '') {
  editing = s;
  if (!s && set().presets) s = { ...set().presets, __preset: true };
  editType = s ? (s.type || 'ssh') : null;
  const defUser = sub('ssh').defaultUser || 'root';
  if ($('#fTheme').options.length < 6) { const ft = $('#fTheme'); ft.innerHTML = ''; ft.append(h('option', { value: '' }, 'Как в настройках')); THEMES_LIST.forEach(t => ft.append(h('option', { value: t.id }, t.name))); }
  $('#fHost').value = s ? s.host || '' : ''; $('#fUser').value = s ? s.user || defUser : defUser;
  $('#fPort').value = s ? s.port || 22 : 22; $('#fUrl').value = s ? s.url || '' : '';
  $('#fAuth').value = s ? s.auth || 'password' : 'password'; $('#fPass').value = ''; $('#fPhrase').value = '';
  $('#fKey').value = s ? s.keyPath || '' : ''; $('#fName').value = s ? s.name || '' : '';
  $('#fFolder').value = (s && s.folder) || folder; $('#fColor').value = s && s.color ? s.color : '#4aa3ff';
  $('#fNote').value = s ? s.note || '' : ''; $('#fStart').value = s ? s.startCmd || '' : '';
  $('#fKeep').checked = s ? s.keepalive !== false : sub('ssh').keepalive !== false; $('#fCompress').checked = s ? !!s.compress : false;
  $('#fFont').value = s && s.fontSize ? String(s.fontSize) : '0'; $('#fTheme').value = s ? (OLD_THEME[s.theme] || s.theme || '') : '';
  const j = $('#fJump'); j.innerHTML = ''; j.append(h('option', { value: '' }, '— напрямую —'));
  S.sessions.filter(x => (x.type === 'ssh' || !x.type) && (!s || x.id !== s.id)).forEach(x => j.append(h('option', { value: x.id }, `${x.name} (${x.host})`)));
  j.value = s ? s.jumpId || '' : '';
  $('#fProxyType').value = (s && s.proxyType) || ''; $('#fProxyHost').value = (s && s.proxyHost) || ''; $('#fProxyPort').value = (s && s.proxyPort) || '';
  $('#fProxyUser').value = (s && s.proxyUser) || ''; $('#fProxyPass').value = ''; $('#fProxyPass').placeholder = s && s.hasProxyPass ? 'сохранён — введите, чтобы заменить' : 'если нужен';
  $('#rowSaved').hidden = !(s && s.hasPassword);
  sessIconDraft = (s && s.icon) || ''; $('#fLockTitle').checked = !!(s && s.lockTitle); $('#fReconMsg').checked = !(s && s.reconnectMsg === false);
  $('#fTabColorOn').checked = !!(s && s.tabColor); $('#fTabColor').value = (s && s.tabColor) || '#2e7d32';
  if (window.renderIconPreview) renderIconPreview();
  pickType(editType, true);
  subTab('adv');
  showModal('#dlgSession');
}
const TYPE_INFO = {
  ssh: { legend: 'Основные настройки SSH', host: 1, user: 1, auth: 1, subs: ['adv', 'term', 'net', 'book'] },
  telnet: { legend: 'Основные настройки Telnet', host: 1, subs: ['term', 'book'] },
  rdp: { legend: 'Основные настройки RDP', host: 1, subs: ['book'] },
  vnc: { legend: 'Основные настройки VNC', host: 1, subs: ['book'], extra: 'vnc' },
  ftp: { legend: 'Основные настройки FTP', host: 1, user: 1, pass: 1, subs: ['book'], extra: 'ftp' },
  sftp: { legend: 'Основные настройки SFTP', host: 1, user: 1, auth: 1, subs: ['net', 'book'] },
  serial: { subs: ['term', 'book'], extra: 'serial' },
  file: { subs: ['book'], extra: 'file' },
  shell: { subs: ['adv', 'term', 'book'], extra: 'shell' },
  browser: { url: 1, subs: ['book'] },
  mosh: { legend: 'Основные настройки Mosh', host: 1, user: 1, subs: ['term', 'book'], extra: 'mosh' },
  s3: { pass: 1, subs: ['book'], extra: 's3' },
  wsl: { subs: ['adv', 'term', 'book'], extra: 'wsl' }
};
Object.assign(DEF_PORT, { vnc: 5900, ftp: 21, mosh: 22 });
const XF = {}; // поля дополнительных параметров
function xField(label, el, cls = '') { XF[el.id] = el; return h('label', { class: cls }, label, el); }
async function buildTypeExtra(t, s) {
  const body = $('#typeBody'); body.innerHTML = ''; for (const k in XF) delete XF[k];
  const v = s || {}; const row = (...k) => h('div', { class: 'row' }, ...k);
  const sel = (id, opts, val) => { const e = h('select', { id }, opts.map(([a, b]) => h('option', { value: a }, b))); e.value = val; return e; };
  const inp = (id, val, ph = '', type = 'text') => h('input', { id, value: val == null ? '' : val, placeholder: ph, type, spellcheck: 'false' });
  const pickDir = id => h('button', { type: 'button', class: 'btn mini', onclick: async () => { const p = await api.pickDir('Папка'); if (p) XF[id].value = p; } }, '📁');
  const L = { vnc: 'Просмотр через установленный VNC-клиент (TightVNC, RealVNC, UltraVNC, TigerVNC)', ftp: 'Параметры FTP', serial: 'Параметры COM-порта', file: 'Файлы этого компьютера', shell: 'Локальная оболочка', mosh: 'Mosh работает через WSL (нужен mosh в WSL)', s3: 'Amazon S3 и совместимые (MinIO, Яндекс, Selectel, Cloudflare R2…)', wsl: 'Подсистема Linux для Windows (WSL)' };
  $('#typeLegend').textContent = L[t] || 'Параметры';
  if (t === 'vnc') body.append(h('p', { class: 'hint small left' }, 'Порт VNC обычно 5900 (дисплей :0) или 5901 (:1). Путь к своему VNC-клиенту можно указать в Настройки → Разное.'));
  if (t === 'ftp') body.append(row(xField('Шифрование', sel('xFtps', [['none', 'Без шифрования (FTP)'], ['explicit', 'FTPS (явный TLS)'], ['implicit', 'FTPS (неявный TLS, порт 990)']], v.ftpSecure || 'none'))), h('p', { class: 'hint small left' }, 'Для анонимного входа: пользователь anonymous, пароль пустой. Файлы откроются в панели слева.'));
  if (t === 'serial') {
    const ports = await api.serialList();
    const com = h('select', { id: 'xCom' }, ports.length ? ports.map(p => h('option', { value: p.path }, p.path + (p.name ? ' — ' + p.name : ''))) : [h('option', { value: '' }, '— портов не найдено —')]);
    if (v.host) { if (![...com.options].some(o => o.value === v.host)) com.append(h('option', { value: v.host }, v.host)); com.value = v.host; }
    body.append(row(xField('COM-порт', com), xField('Или вручную', inp('xComManual', '', 'COM3 или /dev/ttyUSB0'), 'sm'), xField('Скорость (бод)', sel('xBaud', [300, 1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600].map(x => [x, x]), v.baud || 115200), 'sm')),
      row(xField('Биты данных', sel('xBits', [[8, 8], [7, 7], [6, 6], [5, 5]], v.dataBits || 8), 'xs'), xField('Чётность', sel('xParity', [['none', 'нет'], ['even', 'чёт'], ['odd', 'нечёт'], ['mark', 'mark'], ['space', 'space']], v.parity || 'none'), 'xs'), xField('Стоп-биты', sel('xStop', [[1, 1], [1.5, 1.5], [2, 2]], v.stopBits || 1), 'xs'), xField('Управление потоком', sel('xFlow', [['none', 'нет'], ['rtscts', 'RTS/CTS'], ['xonxoff', 'XON/XOFF']], v.flow || 'none'), 'sm')));
  }
  if (t === 'file') body.append(row(h('label', { class: 'full' }, 'Открыть папку', h('span', { class: 'pick' }, (XF.xDir = inp('xDir', v.startDir || '', 'по умолчанию — папка пользователя')), pickDir('xDir')))), h('p', { class: 'hint small left' }, 'Файлы ПК откроются в панели слева: копировать, переименовать, открыть в редакторе. Корень «/» — список дисков.'));
  if (t === 'shell') {
    const list = await api.localShells();
    body.append(row(xField('Оболочка', sel('xShell', list.map(x => [x.id, x.name]), v.shell || (list[0] && list[0].id))), h('label', {}, 'Стартовая папка', h('span', { class: 'pick' }, (XF.xDir = inp('xDir', v.startDir || '', 'папка пользователя')), pickDir('xDir')))));
  }
  if (t === 'wsl' || t === 'mosh') {
    const d = await api.wslList();
    body.append(row(xField('Дистрибутив WSL', sel('xDistro', [['', 'по умолчанию'], ...d.map(x => [x, x])], v.distro || ''))), d.length ? null : h('p', { class: 'hint small left' }, 'WSL не найден. Установите: PowerShell от администратора → wsl --install'));
  }
  if (t === 's3') body.append(row(xField('Адрес (endpoint)', inp('xEndpoint', v.url || '', 'пусто = Amazon AWS, или https://storage.yandexcloud.net')), xField('Регион', inp('xRegion', v.region || '', 'us-east-1 / ru-central1'), 'sm')),
    row(xField('Бакет', inp('xBucket', v.bucket || '', 'пусто — показать все бакеты'), ''), xField('Access key', inp('xAccess', v.user && v.user !== 'root' ? v.user : '', 'AKIA…'), '')),
    h('p', { class: 'hint small left' }, 'Секретный ключ укажите ниже в поле «Пароль» — он хранится зашифрованным.'));
}
function pickType(t, keepPort) {
  const prev = editType; editType = t;
  $$('.type').forEach(b => b.classList.toggle('sel', b.dataset.type === t));
  $('#chooseType').hidden = !!t; $('#sessForm').hidden = !t;
  if (!t) return;
  const I = TYPE_INFO[t] || TYPE_INFO.ssh;
  if (!keepPort && String($('#fPort').value) === String(DEF_PORT[prev] || 22)) $('#fPort').value = DEF_PORT[t] || 22;
  $('#fsBasic').hidden = !I.host; $('#fsUrl').hidden = !I.url;
  $('#fsAuth').hidden = !(I.auth || I.pass);
  $('#fAuth').closest('label').hidden = !I.auth; if (!I.auth) $('#fAuth').value = 'password';
  $('#lbPass').firstChild.textContent = t === 's3' ? 'Секретный ключ' : 'Пароль';
  $('#fUser').closest('label').hidden = !I.user;
  $('#basicLegend').textContent = I.legend || '';
  $('#fsType').hidden = !I.extra;
  if (I.extra) buildTypeExtra(t, editType === (editing && editing.type) ? editing : null);
  $$('.subtab').forEach(b => { b.hidden = !I.subs.includes(b.dataset.sub); });
  const vis = $$('.subtab').filter(b => !b.hidden);
  if (!vis.some(b => b.classList.contains('sel'))) subTab(vis[0].dataset.sub);
  authFields();
  setTimeout(() => (I.url ? $('#fUrl') : I.host ? $('#fHost') : $('#fName')).focus(), 30);
}
function subTab(k) { $$('.subtab').forEach(b => b.classList.toggle('sel', b.dataset.sub === k)); $$('.subpane').forEach(p => p.hidden = p.id !== 'sub-' + k); }
$$('.subtab').forEach(b => b.onclick = () => subTab(b.dataset.sub));
function authFields() { const k = $('#fAuth').value === 'key'; $('#lbKey').hidden = !k; $('#lbPhrase').hidden = !k; $('#lbPass').querySelector('input').placeholder = k ? 'не нужен' : 'не сохранять — спросить при входе'; }
$$('.type').forEach(b => b.onclick = () => pickType(b.dataset.type));
$('#fAuth').onchange = authFields;
$('#fKeyPick').onclick = async () => { const p = await api.pickKey(); if (p) $('#fKey').value = p; };
$('#fClearPass').onclick = async () => { if (!editing) return; S = await api.saveSession({ ...editing, clearPassword: true }); editing = S.sessions.find(x => x.id === editing.id); $('#rowSaved').hidden = true; toast('Сохранённый пароль удалён'); };
$('#fForgetHost').onclick = async () => { if (!editing) return; await api.forgetHost(editing.host, editing.port); toast('Ключ сервера сброшен — при входе сохранится новый'); };
$('#sessOk').onclick = async () => {
  if (!editType) return toast('Выберите тип сессии');
  const I = TYPE_INFO[editType] || TYPE_INFO.ssh, br = editType === 'browser';
  if (br && !/^https?:\/\//i.test($('#fUrl').value.trim())) { if ($('#fUrl').value.trim()) $('#fUrl').value = 'https://' + $('#fUrl').value.trim(); else return toast('Укажите адрес панели'); }
  if (I.host && !$('#fHost').value.trim()) return toast('Укажите хост');
  const x = id => XF[id] ? XF[id].value : '';
  const data = {
    id: editing ? editing.id : undefined, type: editType,
    host: $('#fHost').value, user: $('#fUser').value || 'root', port: $('#fPort').value, url: $('#fUrl').value,
    auth: $('#fAuth').value, keyPath: $('#fKey').value, name: $('#fName').value.trim(), folder: $('#fFolder').value.trim().replace(/^\/+|\/+$/g, ''),
    color: $('#fColor').value, note: $('#fNote').value.trim(), startCmd: $('#fStart').value, keepalive: $('#fKeep').checked,
    compress: $('#fCompress').checked, jumpId: $('#fJump').value, fontSize: +$('#fFont').value || 0, theme: $('#fTheme').value,
    proxyType: $('#fProxyType').value, proxyHost: $('#fProxyHost').value, proxyPort: $('#fProxyPort').value, proxyUser: $('#fProxyUser').value, proxyPass: $('#fProxyPass').value,
    icon: sessIconDraft, tabColor: $('#fTabColorOn').checked ? $('#fTabColor').value : '', lockTitle: $('#fLockTitle').checked, reconnectMsg: $('#fReconMsg').checked
  };
  if (editType === 'ftp') data.ftpSecure = x('xFtps');
  if (editType === 'serial') { data.host = (x('xComManual') || x('xCom')).trim(); if (!data.host) return toast('Выберите COM-порт'); Object.assign(data, { baud: x('xBaud'), dataBits: x('xBits'), parity: x('xParity'), stopBits: x('xStop'), flow: x('xFlow'), port: 0, user: '' }); }
  if (editType === 'file') { data.startDir = x('xDir'); data.host = ''; data.user = ''; data.name = data.name || 'Файлы ПК'; }
  if (editType === 'shell') { data.shell = x('xShell'); data.startDir = x('xDir'); data.host = ''; data.user = ''; data.name = data.name || ($('#xShell') ? $('#xShell').selectedOptions[0].textContent : 'Shell'); }
  if (editType === 'wsl') { data.distro = x('xDistro'); data.host = ''; data.user = ''; data.name = data.name || ('WSL' + (data.distro ? ' ' + data.distro : '')); }
  if (editType === 'mosh') data.distro = x('xDistro');
  if (editType === 's3') { data.url = x('xEndpoint').trim(); data.region = x('xRegion').trim(); data.bucket = x('xBucket').trim(); data.user = x('xAccess').trim(); if (!data.user) return toast('Укажите Access key'); try { data.host = data.url ? new URL(data.url).host : 's3.amazonaws.com'; } catch { return toast('Неверный адрес endpoint'); } data.name = data.name || ('S3 ' + (data.bucket || data.host)); }
  data.password = $('#fPass').value ? $('#fPass').value : null;
  if ($('#fPhrase').value) data.passphrase = $('#fPhrase').value;
  try { S = await api.saveSession(data); } catch (e) { return toast(e.message.replace(/^.*Error: /, '')); }
  hideModal('#dlgSession'); renderTree();
  if (!editing) openSession(S.sessions[S.sessions.length - 1]);
};

// ================== МОДАЛКИ ==================
function showModal(sel) { $(sel).classList.add('show'); }
// закрытие окна из кода тоже сообщает «closed» — иначе не срабатывала уборка (игра продолжала идти, окно оставалось широким и т.п.)
function hideModal(sel) { const m = $(sel); if (!m) return; const was = m.classList.contains('show'); m.classList.remove('show'); if (was) m.dispatchEvent(new Event('closed')); focusActive(); }
$$('.modal').forEach(m => {
  m.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { m.classList.remove('show'); m.dispatchEvent(new Event('closed')); focusActive(); });
  m.addEventListener('keydown', e => { if (e.key === 'Escape') { m.classList.remove('show'); m.dispatchEvent(new Event('closed')); focusActive(); } });
});
function prompt2(title, text, val = '', area = false) {
  return new Promise(res => {
    $('#promptTitle').textContent = title; $('#promptText').textContent = text;
    const inp = area ? $('#promptArea') : $('#promptInput');
    $('#promptArea').hidden = !area; $('#promptInput').hidden = area;
    inp.value = val; showModal('#dlgPrompt'); setTimeout(() => { inp.focus(); inp.select(); }, 30);
    const done = v => { $('#promptOk').onclick = null; inp.onkeydown = null; $('#dlgPrompt').onclosed = null; $('#dlgPrompt').classList.remove('show'); res(v); };
    $('#promptOk').onclick = () => done(inp.value.trim());
    inp.onkeydown = e => { if (e.key === 'Enter' && !area) done(inp.value.trim()); };
    $('#dlgPrompt').addEventListener('closed', () => res(null), { once: true });
  });
}
function askPassword(label, canSave, err = '') {
  return new Promise(res => {
    $('#passFor').textContent = label; $('#passErr').textContent = err; $('#passInput').value = '';
    $('#passSave').parentElement.hidden = !canSave;
    showModal('#dlgPass'); setTimeout(() => $('#passInput').focus(), 30);
    let fin = false;
    const done = v => { if (fin) return; fin = true; $('#dlgPass').classList.remove('show'); res(v); };
    $('#passOk').onclick = () => done({ password: $('#passInput').value, save: canSave && $('#passSave').checked });
    $('#passInput').onkeydown = e => { if (e.key === 'Enter') $('#passOk').click(); };
    $('#dlgPass').addEventListener('closed', () => done(null), { once: true });
  });
}

// ================== ВКЛАДКИ ==================
async function rememberRecent(s) {
  const r = (set().recent || []).filter(id => id !== s.id); r.unshift(s.id);
  await saveSettings({ recent: r.slice(0, 12) }); renderRecent();
}
// главный экран как в MobaXterm: строка поиска сессии и компактный список «Недавние сессии» —
// только значок и название (логин и IP — во всплывающей подсказке, если не включено «Скрыть IP»)
function renderRecent() {
  const box = $('#recent'); box.innerHTML = '';
  const q = (($('#homeFind') || {}).value || '').trim().toLowerCase();
  const title = $('#recentTitle');
  let list;
  if (q) {
    list = S.sessions.filter(s => [s.name, s.host, s.url, s.folder, s.note].join(' ').toLowerCase().includes(q)).slice(0, 12);
    if (title) title.textContent = list.length ? 'Найдено' : 'Ничего не найдено';
  } else {
    const st = set().stats || {}, freq = sortGet('home', 'recent') === 'freq' ? S.sessions.filter(s => (st[s.id] || {}).n).sort((a, b) => st[b.id].n - st[a.id].n).slice(0, 6) : [];
    list = freq.length ? freq : (set().recent || []).map(id => S.sessions.find(s => s.id === id)).filter(Boolean).slice(0, 6);
    if (title) title.textContent = freq.length ? 'Частые сессии' : 'Недавние сессии';
    if (!list.length) box.append(h('div', { class: 'hint' }, 'Пока пусто. Создайте сессию или импортируйте из MobaXterm.'));
  }
  for (const s of list) {
    const tip = (typeof isPrivacy === 'function' && isPrivacy()) || s.hidden ? s.name : (s.type === 'browser' ? s.url : `${s.user ? s.user + '@' : ''}${s.host || ''}`) || s.name;
    box.append(h('div', { class: 'rc', title: tip, onclick: () => openSession(s) }, ico(sessIcon(s)), h('div', {}, h('b', {}, s.name))));
  }
}

function openSession(s) {
  rememberRecent(s);
  if (s.type === 'browser') return openBrowserTab(s);
  if (s.type === 'rdp') { api.rdp(s.id).then(r => r.ok ? toast('Открываю удалённый рабочий стол…') : toast(r.error)); return; }
  if (s.type === 'vnc') { api.vnc(s.id).then(r => r.ok ? toast('Открываю VNC (' + r.viewer + ')…') : toast(r.error, 7000)); return; }
  const fileOnly = ['sftp', 'ftp', 's3', 'file'].includes(s.type), localT = ['shell', 'wsl', 'mosh', 'serial'].includes(s.type);
  return openSshTab({ session: s, title: s.name || s.host, noShell: fileOnly, telnet: s.type === 'telnet', local: localT });
}

function openLocalTab(shell) { return openSshTab({ title: 'Локальный терминал', local: true, shell }); }
function renumberTabs() { let i = 0; $$('#tabList .tab').forEach(el => { const n = el.querySelector('.tnum'); if (n) n.textContent = ++i + '.'; }); }
function makeTabEl(t, iconName) {
  const el = h('div', { class: 'tab', 'data-id': t.id }, h('span', { class: 'sd wait' }), sub('display').tabNumbers ? h('span', { class: 'tnum' }) : null, iconEl(t.session && t.session.icon, iconName), h('span', { class: 'tn' }, t.title), h('span', { class: 'tc', title: 'Закрыть' }, '✕'));
  if (t.session && t.session.tabColor) el.style.setProperty('--tabc', t.session.tabColor), el.classList.add('tcol');
  el.onclick = e => { if (e.target.classList.contains('tc')) closeTab(t.id); else activate(t.id); };
  el.onauxclick = e => { if (e.button === 1) closeTab(t.id); };
  el.oncontextmenu = e => menu(e, [
    { label: '⟳ Переподключить', fn: () => reconnect(t.id) },
    ...(t.term ? [{ label: '🔍 Поиск в терминале  Ctrl+F', fn: () => openSearch(t) }] : []),
    { label: '✎ Переименовать вкладку', fn: async () => { const n = await prompt2('Вкладка', 'Название:', t.title); if (n) { t.title = n; el.querySelector('.tn').textContent = n; } } },
    { label: '⧉ Дублировать', fn: () => t.kind === 'local' ? openLocalTab(t.shell) : t.session ? openSession(t.session) : openSshTab({ quick: t.quick, title: t.title }) },
    '-',
    ...(window.X14 ? X14.tabItems(t, el) : []),
    '-',
    { label: '✕ Закрыть', fn: () => closeTab(t.id) },
    { label: '✕ Закрыть остальные', fn: () => [...tabs.keys()].filter(i => i !== t.id && !tabs.get(i).pinned).forEach(i => closeTab(i, true)) }
  ]);
  const cur = sub('misc').beside && activeId !== 'home' && tabs.get(activeId);
  if (cur && cur.tabEl && cur.tabEl.nextSibling) $('#tabList').insertBefore(el, cur.tabEl.nextSibling); else $('#tabList').append(el);
  t.tabEl = el;
  renumberTabs();
}
function setStatus(t, st) { t.status = st; const d = t.tabEl && t.tabEl.querySelector('.sd'); if (d) d.className = 'sd ' + st; renderTree(); }

function openSshTab({ session = null, quick = null, title, noShell = false, telnet = false, local = false, shell = null }) {
  const id = TABP + (++tabSeq);
  if (session && !local && (session.type === 'serial' || session.type === 'shell' || session.type === 'wsl' || session.type === 'mosh')) local = true;
  const t = { id, session, quick, title, shell, kind: local ? 'local' : noShell ? 'sftp' : telnet ? 'telnet' : 'ssh', status: 'wait', mon: null, cpuHist: [], sftpPath: null };
  const view = h('div', { class: 'view', id: 'view-' + id });
  $('#views').append(view);
  t.view = view;
  if (!noShell) {
    const wrap = h('div', { class: 'termwrap' });
    view.append(wrap);
    const term = new Terminal({
      fontFamily: termFont(), fontSize: (session && session.fontSize) || set().fontSize || 14,
      theme: termTheme(session), cursorBlink: true, cursorStyle: set().cursor || 'block', scrollback: sub('term').scrollback || 10000, allowProposedApi: true,
      rightClickSelectsWord: false
    });
    const fit = new FitAddon.FitAddon();
    term.loadAddon(fit);
    const search = new SearchAddon.SearchAddon();
    term.loadAddon(search);
    term.open(wrap);
    t.term = term; t.fit = fit; t.wrap = wrap; t.search = search;
    wrap.append(makeSearchBar(t));
    term.onData(d => {
      if (t.status === 'off') { const k = d.toLowerCase(); if (k === 'r' || k === 'к') reconnect(id); else if (d === '\r') closeTab(id, true); else if (k === 's' || k === 'ы') saveTermOutput(t); return; }
      if (multi) { for (const x of tabs.values()) if (x.term && x.status === 'on') api.write(x.id, d); }
      else api.write(id, d);
    });
    term.onResize(({ cols, rows }) => api.resize(id, cols, rows));
    term.onBell(() => { if (set().bell) beep(); });
    term.onSelectionChange(() => { if (set().copyOnSelect !== false && term.hasSelection()) api.clipWrite(term.getSelection()); });
    term.attachCustomKeyEventHandler(e => {
      if (e.type !== 'keydown') return true;
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyC') { if (term.hasSelection()) api.clipWrite(term.getSelection()); return false; }
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyV') { pasteTo(t); return false; }
      if (e.ctrlKey && e.code === 'KeyV' && !e.shiftKey) { pasteTo(t); return false; }
      if (e.ctrlKey && e.code === 'KeyF') { openSearch(t); return false; }
      return true;
    });
    wrap.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (set().rightClickPaste !== false && !e.shiftKey) pasteTo(t);
      else menu(e, [{ label: 'Копировать', fn: () => term.hasSelection() && api.clipWrite(term.getSelection()) }, { label: 'Вставить', fn: () => pasteTo(t) }, { label: 'Очистить экран', fn: () => term.clear() }, ...(window.X14 ? X14.termItems(t) : [])]);
    });
    wrap.addEventListener('mousedown', () => { if (splitMode && activeId !== id) activate(id); });
    // строка «Подключение к …» — без логина, IP и порта; исчезает, как только сервер ответил
    if (!local) { term.writeln(`\x1b[36mПодключение к «${title}»…\x1b[0m`); tabConnLine.add(id); }
  } else {
    view.append(h('div', { class: 'sftpview' }, h('div', { class: 'homebox' }, h('div', { class: 'brand' }, iconEl(session && session.icon, session ? sessIcon(session) : 'sftp'), h('div', {}, h('h1', {}, title), h('p', {}, ({ file: 'Файлы этого компьютера открыты в панели слева.', ftp: 'FTP-сессия: файлы сервера открыты в панели слева. Перетаскивайте файлы мышкой.', s3: 'Хранилище S3: файлы открыты в панели слева. Перетаскивайте файлы мышкой.' })[session && session.type] || 'SFTP-сессия: файлы сервера открыты в панели слева. Перетаскивайте файлы мышкой.'))))));
  }
  tabs.set(id, t);
  makeTabEl(t, session ? sessIcon(session) : local ? 'session' : noShell ? 'sftp' : telnet ? 'telnet' : 'key');
  activate(id);
  doConnect(t);
  return t;
}

async function doConnect(t, password = null, save = false) {
  setStatus(t, 'wait');
  let cols = 120, rows = 32;
  if (t.fit) { try { t.fit.fit(); cols = t.term.cols; rows = t.term.rows; } catch { } }
  const opts = t.session ? { sessionId: t.session.id } : { ...t.quick };
  Object.assign(opts, { cols, rows, noShell: t.kind === 'sftp', banner: sub('ssh').welcome !== false, privacy: document.documentElement.classList.contains('privacy'), monitoring: set().monitoring !== false, sftpBrowser: sub('ssh').sftpBrowser !== false });
  if (password != null) { opts.password = password; opts.savePassword = save; }
  let r;
  if (t.kind === 'local') { opts.shell = t.shell; opts.logName = 'local'; }
  else opts.logName = t.title;
  const st = t.session && t.session.type;
  try {
    r = t.kind === 'local' && t.session ? await api.sessSpawn(t.id, opts)
      : t.kind === 'local' ? await api.localSpawn(t.id, opts)
      : t.kind === 'telnet' ? await api.telnet(t.id, opts)
      : (st === 'ftp' || st === 's3' || st === 'file') ? await api.fsOpen(t.id, opts)
      : await api.connect(t.id, opts);
  } catch (e) { r = { ok: false, error: e.message }; }
  if (!tabs.has(t.id)) { api.close(t.id); return; }
  if (r.ok) {
    setStatus(t, 'on');
    if (save) { S = await api.getStore(); }
    if (t.kind === 'local' && r.name && !(t.session && t.session.lockTitle)) { t.title = r.name; t.tabEl.querySelector('.tn').textContent = r.name; }
    if (t.kind === 'sftp' || (t.kind === 'ssh' && sub('ssh').autoSwitchSftp && sub('ssh').sftpBrowser !== false)) { showPane('sftp'); }
    saveOpenSessions();
    if (activeId === t.id) { updateStatusBar(); if ($('#pane-sftp').classList.contains('active')) sftpLoad(t, t.sftpPath); }
    return;
  }
  if (r.needPassword || r.authFailed) {
    const who = t.session ? (st === 's3' ? `секретный ключ S3 (${t.session.user})` : `${t.session.user}@${t.session.host}`) : `${t.quick.user}@${t.quick.host}`;
    const ans = await askPassword(`Пароль для ${who}`, !!t.session, r.authFailed ? 'Неверный пароль, попробуйте ещё раз' : '');
    if (ans) return doConnect(t, ans.password, ans.save);
    r.error = r.error || 'Отменено';
  }
  setStatus(t, 'off');
  if (t.term) sessionStopped(t, r.error || 'Ошибка подключения');
  else toast(r.error || 'Ошибка подключения');
}
// экран «Сессия остановлена» — как в MobaXterm
function sessionStopped(t, error) {
  const w = Math.max(20, Math.min(70, (t.term.cols || 80) - 4));
  const lines = [];
  if (error) lines.push(`\x1b[1;31mОшибка: ${error}\x1b[0m`, '');
  lines.push(`\x1b[90m${'─'.repeat(w)}\x1b[0m`, '', '\x1b[1;31mСессия остановлена\x1b[0m');
  lines.push('    - Нажмите \x1b[1;35m<Enter>\x1b[0m, чтобы закрыть вкладку');
  if (!(t.session && t.session.reconnectMsg === false)) lines.push('    - Нажмите \x1b[1;35mR\x1b[0m, чтобы переподключиться');
  lines.push('    - Нажмите \x1b[1;35mS\x1b[0m, чтобы сохранить вывод терминала в файл');
  t.term.write('\r\n' + lines.join('\r\n') + '\r\n');
}
async function saveTermOutput(t) {
  const b = t.term.buffer.active, out = [];
  for (let i = 0; i < b.length; i++) { const l = b.getLine(i); if (l) out.push(l.translateToString(true)); }
  while (out.length && !out[out.length - 1].trim()) out.pop();
  const r = await api.localSaveFile('', out.join('\r\n') + '\r\n');
  if (r && r.ok) toast('Вывод терминала сохранён: ' + r.path, 5000);
}
function reconnect(id) {
  const t = tabs.get(id); if (!t || t.kind === 'browser') return;
  api.close(id);
  if (t.term) t.term.writeln(t.kind === 'local' ? '\r\n\x1b[36mПерезапуск…\x1b[0m' : '\r\n\x1b[36mПереподключение…\x1b[0m');
  doConnect(t);
}
async function pasteTo(t) {
  const txt = api.clipRead(); if (!txt) return;
  if (sub('term').pasteWarn !== false && txt.includes('\n') && txt.trim().split('\n').length > 1 && !confirm(`Вставить ${txt.trim().split('\n').length} строк в терминал? Команды выполнятся сразу.`)) return;
  t.term.paste(txt);
}

function openBrowserTab(s) {
  const id = TABP + (++tabSeq);
  const t = { id, session: s, title: s.name || s.url, kind: 'browser', status: 'on' };
  const wv = h('webview', { src: s.url, partition: 'persist:panels', allowpopups: false });
  const urlIn = h('input', { value: s.url, spellcheck: 'false', style: 'flex:1;padding:3px 8px;background:#20252e;border:1px solid var(--line);border-radius:3px;outline:none' });
  const bar = h('div', { style: 'display:flex;gap:4px;padding:4px;background:var(--bg2)' },
    h('button', { class: 'btn', style: 'padding:2px 10px', onclick: () => wv.canGoBack() && wv.goBack() }, '←'),
    h('button', { class: 'btn', style: 'padding:2px 10px', onclick: () => wv.reload() }, '⟳'),
    h('button', { class: 'btn', style: 'padding:2px 10px', onclick: () => wv.loadURL(s.url) }, '⌂'),
    urlIn);
  urlIn.onkeydown = e => { if (e.key === 'Enter') { let u = urlIn.value.trim(); if (!/^https?:/i.test(u)) u = 'https://' + u; wv.loadURL(u); } };
  wv.addEventListener('did-navigate', e => urlIn.value = e.url);
  wv.addEventListener('did-navigate-in-page', e => urlIn.value = e.url);
  wv.addEventListener('did-fail-load', e => { if (e.errorCode !== -3) toast('Не удалось открыть: ' + e.errorDescription); });
  const view = h('div', { class: 'view', id: 'view-' + id, style: 'flex-direction:column' }, bar, wv);
  $('#views').append(view);
  t.view = view;
  tabs.set(id, t);
  makeTabEl(t, 'globe');
  setStatus(t, 'on');
  activate(id);
}

// «Следовать за папкой терминала»: раз в 2 секунды узнаём папку shell на сервере
setInterval(async () => {
  if (!S || !$('#followFolder') || !$('#followFolder').checked || !$('#pane-sftp').classList.contains('active')) return;
  const t = sftpTab(); if (!t || t.kind !== 'ssh' || followBusy) return;
  followBusy = true;
  try { const cwd = await api.cwd(t.id); if (cwd && cwd !== t.sftpPath && activeId === t.id) await sftpLoad(t, cwd); } catch { }
  followBusy = false;
}, 2000);
let followBusy = false;
function activate(id) {
  if (splitMode && id !== activeId && activeId !== 'home') secondId = activeId;
  activeId = id;
  $$('.tab').forEach(x => x.classList.toggle('active', x.dataset.id === id));
  layoutViews();
  const t = tabs.get(id);
  updateStatusBar();
  if ($('#pane-sftp').classList.contains('active')) { if (hasFiles(t)) sftpLoad(t, t.sftpPath); else sftpEmpty(t && t.kind === 'telnet' ? 'В Telnet файлы недоступны.' : undefined); }
  if (t && t.kind === 'sftp') sftpLoad(t, t.sftpPath);
  focusActive();
}
function layoutViews() {
  $$('.view').forEach(v => { v.classList.remove('active'); v.style.left = v.style.right = ''; });
  const a = $('#view-' + activeId); if (!a) return;
  a.classList.add('active');
  const t2 = secondId && tabs.get(secondId);
  if (splitMode && activeId !== 'home' && t2 && secondId !== activeId) {
    const b = $('#view-' + secondId);
    a.style.right = '50.2%'; b.style.left = '50.2%'; b.classList.add('active');
  }
  requestAnimationFrame(fitAll);
}
function fitAll() { for (const t of tabs.values()) if (t.fit && t.view.classList.contains('active')) try { t.fit.fit(); } catch { } }
function focusActive() { const t = tabs.get(activeId); if (t && t.term && !$('.modal.show') && !$('#lock.show')) t.term.focus(); }
window.addEventListener('resize', fitAll);

function closeTab(id, silent = false) {
  const t = tabs.get(id); if (!t) return;
  if (t.pinned && !confirm(`Вкладка «${t.title}» закреплена. Всё равно закрыть?`)) return;
  if (!silent && set().confirmClose && t.status === 'on' && t.kind !== 'browser' && !confirm(`Закрыть «${t.title}»?`)) return;
  api.close(id);
  if (t.term) t.term.dispose();
  t.view.remove(); t.tabEl.remove(); tabs.delete(id);
  saveOpenSessions(); renumberTabs();
  if (secondId === id) secondId = null;
  if (activeId === id) { const rest = [...tabs.keys()]; activate(rest.length ? rest[rest.length - 1] : 'home'); }
  renderTree();
}
$('.tab.home').onclick = () => activate('home');
$('#tabAdd').onclick = () => openSessionDialog();

// ================== СОБЫТИЯ SSH ==================
const tabConnLine = new Set();
api.onData((id, d) => {
  const t = tabs.get(id); if (!t || !t.term) return;
  // первый ответ сервера — стереть строку «Подключение к …», если курсор всё ещё сразу под ней
  if (tabConnLine.has(id)) { tabConnLine.delete(id); const b = t.term.buffer.active; if (b.cursorX === 0 && b.baseY + b.cursorY === 1) t.term.write('\x1b[1A\x1b[2K\r'); }
  t.term.write(highlightKeywords(t, d));
});
api.onNotice((id, msg) => { const t = tabs.get(id); if (t && t.term) t.term.writeln(`\r\n\x1b[33m${msg}\x1b[0m`); else toast(msg, 6000); });
api.onClosed(id => {
  const t = tabs.get(id); if (!t) return;
  setStatus(t, 'off');
  if (t.term) sessionStopped(t);
  if (activeId === id) updateStatusBar();
});

// ================== СТАТУС-БАР / МОНИТОРИНГ ==================
api.onMon((id, m) => {
  const t = tabs.get(id); if (!t) return;
  t.mon = m;
  if (m.cpu != null) { t.cpuHist.push(m.cpu); if (t.cpuHist.length > 45) t.cpuHist.shift(); }
  if (id === activeId) updateStatusBar();
});
function setSt(sel, v) { $(sel + ' b').textContent = v; }
const fmtMbps = v => v != null ? v.toFixed(2).replace('.', ',') + ' Мб/с' : '—';
function updateStatusBar() {
  const t = tabs.get(activeId);
  const host = t && (t.kind === 'ssh' || t.kind === 'sftp') ? (t.session ? t.session.host : t.quick && t.quick.host) : null;
  const m = t && t.status === 'on' ? t.mon : null;
  // строка видна только когда есть подключение к серверу (на главной и в локальном терминале — нет)
  const hide = !(host && t.status === 'on' && set().monitoring);
  if ($('#status').hidden !== hide) { $('#status').hidden = hide; requestAnimationFrame(fitAll); }
  setSt('#stHost', m && m.hostname ? m.hostname : (host || '—'));
  setSt('#stCpu', m && m.cpu != null ? m.cpu + '%' : '—');
  setSt('#stMem', m ? `${fmtGB(m.memU)} / ${fmtGB(m.memT)}` : '—');
  setSt('#stUp', m ? fmtMbps(m.upl) : '—');
  setSt('#stDown', m ? fmtMbps(m.down) : '—');
  setSt('#stUptime', m ? fmtUp(m.up) : '—');
  setSt('#stUser', t && t.status === 'on' && host ? (t.session ? t.session.user : t.quick.user) : '—');
  setSt('#stDisk', m && m.diskT ? '/: ' + Math.round(100 * m.diskU / m.diskT) + '%' : '—');
  const c = $('#cpuGraph'), g = c.getContext('2d');
  g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height);
  const hist = t && t.cpuHist && m ? t.cpuHist : [];
  // автомасштаб графика: верх = самая большая нагрузка на графике (не меньше 5 %), чтобы были видны даже маленькие скачки
  const auto = set().monAutoScale !== false;
  const top = auto ? Math.min(100, Math.max(5, Math.ceil(Math.max(0, ...hist) * 1.25 / 5) * 5)) : 100;
  if (auto && hist.length && top < 100) { g.fillStyle = 'rgba(61,220,132,.07)'; g.fillRect(0, 0, c.width, 1); }
  // заливка под линией — график заметнее
  if (hist.length > 1) {
    const pts = hist.map((v, i) => [c.width - (hist.length - 1 - i) * 2 - 1, c.height - 1 - Math.min(1, v / top) * (c.height - 2)]);
    g.beginPath(); g.moveTo(pts[0][0], c.height); pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(pts[pts.length - 1][0], c.height); g.closePath();
    g.fillStyle = 'rgba(61,220,132,.22)'; g.fill();
    g.strokeStyle = '#3ddc84'; g.lineWidth = 1; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
  }
  c.title = auto ? `Шкала графика: 0–${top} %` : 'Шкала графика: 0–100 %';
  c.dataset.top = top;
  if (tipFor) showTip(tipFor);
}
// подсказки при наведении — как в MobaXterm
const pad = (a, n) => String(a).padEnd(n);
const MB = b => Math.round(b / 1048576) + ' MB';
const TIPS = {
  stHost: m => `Хост:   ${m.hostname}\nВерсия: ${m.version}`,
  stCpu: m => `Текущая нагрузка CPU: ${m.cpu != null ? m.cpu + '%' : '…'}\nLoad average: ${m.load}   Ядер: ${m.cores}`,
  stMem: m => [['Всего RAM:', MB(m.memT)], ['Занято:', MB(m.memU)], ['Доступно:', MB(m.memA)], ['Кэш:', MB(m.memCached)], ['Буферы:', MB(m.memBuffers)]].map(([a, b]) => pad(a, 12) + b.padStart(10)).join('\n'),
  stUp: m => m.ifaces.filter(i => i.name !== 'lo').slice(0, 8).map(i => pad(`${i.name} отправлено:`, 24) + Math.round(i.tx / 1024) + ' kB\n' + pad(`${i.name} ошибок:`, 24) + i.txErr + '\n' + pad(`${i.name} потеряно:`, 24) + i.txDrop).join('\n'),
  stDown: m => m.ifaces.filter(i => i.name !== 'lo').slice(0, 8).map(i => pad(`${i.name} получено:`, 24) + Math.round(i.rx / 1024) + ' kB\n' + pad(`${i.name} ошибок:`, 24) + i.rxErr + '\n' + pad(`${i.name} потеряно:`, 24) + i.rxDrop).join('\n'),
  stUptime: m => `Аптайм: ${Math.floor(m.up / 3600)} ч\n(${m.up.toFixed(2)} секунд)`,
  stUser: m => `Вывод команды "who":\n${m.who || '—'}`,
  stDisk: m => diskTip(m.df)
};
// подсказка диска: только настоящие диски, служебное (tmpfs, слои Docker, snap) — одной строкой
function diskTip(df) {
  const lines = String(df || '').trim().split('\n').slice(1).map(l => l.trim().split(/\s+/)).filter(a => a.length >= 6);
  if (!lines.length) return 'Диски сервера:\n—';
  const SYS = /^(tmpfs|devtmpfs|udev|shm|none|efivarfs|cgroup2?|proc|sysfs)$/, DOCK = /^(overlay|aufs)$/;
  const real = [], seen = new Set(); let sys = 0, dock = 0, loop = 0;
  for (const a of lines) {
    const fs = a[0], mnt = a.slice(5).join(' ');
    if (DOCK.test(fs) || /\/docker\/|\/containerd\//.test(mnt)) { dock++; continue; }
    if (/^\/dev\/loop/.test(fs) || /^\/snap\//.test(mnt)) { loop++; continue; }
    if (SYS.test(fs) || /^\/(run|dev|sys|proc)(\/|$)/.test(mnt)) { sys++; continue; }
    if (seen.has(fs)) continue; seen.add(fs);
    real.push({ size: a[1], used: a[2], avail: a[3], pct: parseInt(a[4]) || 0, mnt });
  }
  const cut = (x, n) => x.length > n ? x.slice(0, n - 1) + '…' : x;
  const w = Math.min(18, Math.max(4, ...real.map(r => r.mnt.length)));
  const out = ['Диски сервера:'];
  for (const r of real) {
    const f = Math.round(r.pct / 10);
    out.push(`  ${cut(r.mnt, w).padEnd(w)}  ${r.size.padStart(5)}  ${'█'.repeat(f)}${'░'.repeat(10 - f)} ${String(r.pct).padStart(3)}%   занято ${r.used} · свободно ${r.avail}${r.pct >= 90 ? '  ⚠ мало места' : ''}`);
  }
  if (!real.length) out.push('  (настоящих дисков не найдено)');
  const hid = [sys && `${sys} служебных (tmpfs)`, dock && `${dock} ${dock === 1 ? 'слой' : dock < 5 ? 'слоя' : 'слоёв'} Docker (на том же диске)`, loop && `${loop} snap-пакетов`].filter(Boolean);
  if (hid.length) out.push('', 'Скрыто: ' + hid.join(' · '));
  return out.join('\n');
}
let tipFor = null;
function showTip(id) {
  const t = tabs.get(activeId); const m = t && t.mon; const tip = $('#sttip');
  if (!m || !TIPS[id]) { tip.hidden = true; return; }
  tipFor = id;
  try { tip.textContent = TIPS[id](m); } catch { tip.textContent = '…'; }
  // диск: полоски заполнения рисуем блоками, а не символами █░ (шрифты рисуют их разной ширины)
  if (id === 'stDisk') try {
    tip.replaceChildren(...tip.textContent.split('\n').map(l => {
      const mm = l.match(/^(.*?)([█░]{10})(.*)$/);
      if (!mm) return h('div', { class: 'tipln' }, l || ' ');
      const pct = parseInt(mm[3]) || 0;
      return h('div', { class: 'tipln' }, mm[1], h('span', { class: 'tipbar' + (pct >= 90 ? ' bad' : pct >= 75 ? ' warn' : '') }, h('i', { style: `width:${Math.min(100, pct)}%` })), mm[3]);
    }));
  } catch { }
  // в режиме «Скрыть IP» размываем только подсказки, где бывают адреса (имя сервера, вывод «who»), остальные читаются
  tip.classList.toggle('pii', id === 'stHost' || id === 'stUser');
  tip.hidden = false;
  const r = $('#' + id).getBoundingClientRect();
  tip.style.left = Math.max(4, Math.min(r.left, innerWidth - tip.offsetWidth - 8)) + 'px';
  tip.style.top = (r.top - tip.offsetHeight - 6) + 'px';
}
$$('#status .st').forEach(el => { el.onmouseenter = () => showTip(el.id); el.onmouseleave = () => { tipFor = null; $('#sttip').hidden = true; }; });
$('#monToggle').onchange = e => { api.monToggle(e.target.checked); S.settings.monitoring = e.target.checked; if (!e.target.checked) { for (const t of tabs.values()) { t.mon = null; t.cpuHist = []; } } updateStatusBar(); };

// ================== ПОИСК В ТЕРМИНАЛЕ (Ctrl+F) ==================
function makeSearchBar(t) {
  const inp = h('input', { placeholder: 'Найти в терминале…', spellcheck: 'false' });
  const info = h('span', { class: 'sinfo' });
  const opt = { caseSensitive: false, decorations: { matchBackground: '#7a5c00', activeMatchBackground: '#ff9632', matchOverviewRuler: '#ffcc33', activeMatchColorOverviewRuler: '#ff9632' } };
  const go = back => { if (!inp.value) return; const ok = back ? t.search.findPrevious(inp.value, opt) : t.search.findNext(inp.value, opt); info.textContent = ok ? '' : 'не найдено'; };
  inp.onkeydown = e => { if (e.key === 'Enter') go(e.shiftKey); if (e.key === 'Escape') closeSearch(t); };
  inp.oninput = () => go(false);
  const bar = h('div', { class: 'searchbar', hidden: true }, inp, info,
    h('button', { title: 'Назад (Shift+Enter)', onclick: () => go(true) }, '▲'), h('button', { title: 'Вперёд (Enter)', onclick: () => go(false) }, '▼'),
    h('button', { title: 'Закрыть (Esc)', onclick: () => closeSearch(t) }, '✕'));
  t.searchBar = bar; t.searchInput = inp;
  return bar;
}
function openSearch(t) { if (!t || !t.searchBar) return; t.searchBar.hidden = false; const sel = t.term.getSelection(); if (sel && !sel.includes('\n')) t.searchInput.value = sel; t.searchInput.focus(); t.searchInput.select(); }
function closeSearch(t) { t.searchBar.hidden = true; try { t.search.clearDecorations(); } catch { } t.term.focus(); }

// ================== ПОДСВЕТКА КЛЮЧЕВЫХ СЛОВ ==================
let hlRe = null, hlKey = '';
function hlRegex() {
  const tc = sub('term');
  const key = (tc.hlWords || '') + '|' + (tc.highlight === false);
  if (key === hlKey) return hlRe;
  hlKey = key;
  if (tc.highlight === false) return hlRe = null;
  const bad = 'error|errors|failed|failure|fail|fatal|denied|refused|critical|panic|unreachable|timeout|timed out|not found|inactive|dead|exception|ошибка|ошибки|отказано';
  const warn = 'warning|warn|deprecated|retry|retrying|внимание|предупреждение';
  const good = 'ok|success|successful|succeeded|done|active|running|enabled|started|connected|passed|healthy|online|up-to-date|готово|успешно';
  const extra = (tc.hlWords || '').split(',').map(x => x.trim()).filter(Boolean).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return hlRe = new RegExp(`(?<![\\w-])(?:(${bad})|(${warn})|(${good})${extra.length ? '|(' + extra.join('|') + ')' : ''})(?![\\w-])`, 'gi');
}
function highlightKeywords(t, d) {
  const re = hlRegex();
  if (!re || t.kind === 'browser') return d;
  try { if (t.term.buffer.active.type !== 'normal') return d; } catch { }
  // меняем только обычный текст, escape-последовательности не трогаем
  return d.split(/(\x1b\[[0-9;?]*[ -\/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[^\[\]])/).map((part, i) => i % 2 ? part :
    part.replace(re, (m, b, w, g, x) => (b ? '\x1b[1;31m' : w ? '\x1b[1;33m' : g ? '\x1b[1;32m' : '\x1b[1;36m') + m + '\x1b[22;39m')).join('');
}


// ================== SFTP ==================
let sftpSel = null;
function sftpTab() { const t = tabs.get(activeId); return t && (t.kind === 'ssh' || t.kind === 'sftp') && t.status === 'on' ? t : null; }
const hasFiles = t => t && (t.kind === 'ssh' || t.kind === 'sftp');
function sftpEmpty(msg) {
  const l = $('#sftpList'); l.innerHTML = ''; $('#sftpPath').value = ''; $('#sftpCount').textContent = '';
  l.append(h('div', { class: 'fempty' }, ico('sftp', 'big'), h('b', {}, msg ? 'Файлы недоступны' : 'Здесь будут файлы'), h('p', {}, msg || 'Подключитесь к серверу по SSH, SFTP, FTP или S3 — его файлы появятся здесь. Файлы можно перетаскивать мышкой.'),
    msg ? null : h('button', { class: 'btn ok', onclick: () => openSessionDialog() }, '＋ Новая сессия')));
}
async function sftpLoad(t, dir) {
  if (!t || t.status !== 'on' || !hasFiles(t)) return sftpEmpty();
  const r = await api.sftpList(t.id, dir || '.');
  if (activeId !== t.id) return;
  if (!r.ok) { toast('SFTP: ' + r.error); if (!t.sftpPath) sftpEmpty('SFTP недоступен: ' + r.error); return; }
  t.sftpPath = r.path; $('#sftpPath').value = r.path; sftpSel = null;
  t.sftpHist = [r.path, ...(t.sftpHist || []).filter(x => x !== r.path)].slice(0, 12);
  t.sftpItems = r.items; sftpRender(t);
}
let sftpSort = (() => { try { return set().sorts && set().sorts.sftpk ? { k: set().sorts.sftpk, d: set().sorts.sftpd || 1 } : { k: 'name', d: 1 }; } catch { return { k: 'name', d: 1 }; } })();
function sftpRender(t) {
  const list = $('#sftpList'); list.innerHTML = '';
  const { k, d } = sftpSort;
  const items = (t.sftpItems || []).slice().sort((a, b) => (b.dir - a.dir) || (k === 'name' ? a.name.localeCompare(b.name, 'ru', { numeric: true }) : ((a[k] || 0) - (b[k] || 0))) * d);
  if (t.sftpPath !== '/') list.append(sftpRow(t, { name: '..', dir: true }));
  for (const f of items) list.append(sftpRow(t, f));
  $$('.sftphead span').forEach(x => { x.classList.toggle('sorted', x.dataset.sort === k); x.dataset.dir = d > 0 ? '▲' : '▼'; });
  const dirs = items.filter(x => x.dir).length, files = items.length - dirs, size = items.reduce((a, x) => a + (x.dir ? 0 : x.size || 0), 0);
  $('#sftpCount').textContent = `📁 ${dirs}  ·  📄 ${files}${files ? '  ·  ' + fmtBytes(size) : ''}`;
}
$$('.sftphead span').forEach(x => x.onclick = () => { sftpSort = { k: x.dataset.sort, d: sftpSort.k === x.dataset.sort ? -sftpSort.d : (x.dataset.sort === 'name' ? 1 : -1) }; saveSettings({ sorts: { ...(set().sorts || {}), sftpk: sftpSort.k, sftpd: sftpSort.d } }); const t = sftpTab(); if (t) sftpRender(t); });
const FT = {
  img: [/\.(png|jpe?g|gif|webp|bmp|svg|ico|avif|tiff?)$/i, '#a855f7'], vid: [/\.(mp4|webm|mkv|mov|avi|m4v|ogv)$/i, '#ef4444'], aud: [/\.(mp3|ogg|wav|m4a|flac|opus|aac)$/i, '#ec4899'],
  arc: [/\.(zip|tar|gz|tgz|bz2|xz|7z|rar|zst|deb|rpm|iso)$/i, '#b7791f'], code: [/\.(js|mjs|ts|py|sh|bash|go|rb|php|c|cpp|h|java|rs|lua|pl|kt|swift|cs)$/i, '#2e86de'],
  conf: [/\.(conf|cfg|ini|ya?ml|toml|env|json|xml|service|socket|timer|properties|cnf)$|^(\.env|\.bashrc|\.profile|\.bash_profile|\.bash_logout|\.zshrc|dockerfile|makefile|crontab|hosts|fstab)$/i, '#0d9488'],
  key: [/\.(pem|key|pub|crt|cer|p12|pfx|ppk|csr)$|^(id_rsa|id_ed25519|id_ecdsa|authorized_keys|known_hosts)$/i, '#d4a017'], db: [/\.(sql|db|sqlite3?|dump|rdb)$/i, '#6366f1'],
  doc: [/\.(pdf|docx?|xlsx?|pptx?|odt|csv)$/i, '#dc2626'], log: [/\.(log|out|err)$|\.log\.\d+$/i, '#64748b'], txt: [/\.(txt|md|rst|readme)$|^readme/i, '#94a3b8']
};
const ftCache = {};
function fileIcon(f) {
  if (f.name === '..') return ico('fparent', 'xs');
  if (f.dir) { const el = ico('folder', 'xs'); if (f.name.startsWith('.')) el.style.opacity = '.6'; return el; }
  const ext = (f.name.match(/\.([a-z0-9]{1,4})$/i) || [])[1] || '';
  let col = '#8a9bb3'; for (const [re, c] of Object.values(FT)) if (re.test(f.name)) { col = c; break; }
  if (col === '#8a9bb3' && f.perm && /[1357]/.test(String(f.perm).slice(-3, -2))) col = '#16a34a';
  const key = col + ext;
  if (!ftCache[key]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M6 2h13l7 7v21H6z" fill="#fff" stroke="#9aa8bb" stroke-width="1.4" stroke-linejoin="round"/><path d="M19 2v7h7" fill="#e3eaf3" stroke="#9aa8bb" stroke-width="1.4" stroke-linejoin="round"/><rect x="3" y="17" width="${ext ? 26 : 0}" height="10" rx="2" fill="${col}"/>${ext ? `<text x="16" y="25" font-size="${ext.length > 3 ? 6.5 : 8}" font-family="Arial" font-weight="bold" text-anchor="middle" fill="#fff">${ext.toUpperCase()}</text>` : `<rect x="9" y="13" width="14" height="2" fill="${col}"/><rect x="9" y="18" width="14" height="2" fill="${col}"/><rect x="9" y="23" width="10" height="2" fill="${col}"/>`}</svg>`;
    ftCache[key] = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  }
  const el = h('i', { class: 'ico xs' }); el.style.backgroundImage = ftCache[key]; return el;
}
const fmtTime = ts => { if (!ts) return ''; const d = new Date(ts * 1000), n = new Date(); const p = v => String(v).padStart(2, '0'); return d.toDateString() === n.toDateString() ? `${p(d.getHours())}:${p(d.getMinutes())}` : d.getFullYear() === n.getFullYear() ? `${p(d.getDate())}.${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}` : `${p(d.getDate())}.${p(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`; };
const pjoin = (a, b) => (a === '/' ? '' : a) + '/' + b;
function sftpRow(t, f) {
  const row = h('div', { class: 'frow' + (f.name.startsWith('.') && f.name !== '..' ? ' hidden-f' : '') + (f.link ? ' link' : ''), title: f.name === '..' ? 'На папку выше' : `${f.name}${f.perm ? '\nПрава: ' + f.perm : ''}${f.mtime ? '\nИзменён: ' + new Date(f.mtime * 1000).toLocaleString('ru') : ''}${f.dir ? '' : '\nРазмер: ' + fmtBytes(f.size)}` },
    fileIcon(f), h('span', { class: 'fn' }, f.name === '..' ? '..' : f.name), h('span', { class: 'fs c-sz' }, f.dir ? '' : fmtBytes(f.size)), h('span', { class: 'fm c-mt' }, f.name === '..' ? '' : fmtTime(f.mtime)));
  const full = f.name === '..' ? t.sftpPath.replace(/\/[^/]+\/?$/, '') || '/' : pjoin(t.sftpPath, f.name);
  row.onclick = () => { $$('.frow.sel').forEach(x => x.classList.remove('sel')); row.classList.add('sel'); sftpSel = f.name === '..' ? null : { ...f, full }; };
  row.ondblclick = () => { if (f.dir) sftpLoad(t, full); else openEditor(t, full, f.size); };
  if (f.name !== '..') row.oncontextmenu = e => {
    row.onclick();
    menu(e, [
      ...(f.dir ? [{ label: '📂 Открыть', fn: () => sftpLoad(t, full) }, { label: '↳ Перейти сюда в терминале', fn: () => t.term && api.write(t.id, `cd '${full.replace(/'/g, `'\\''`)}'\r`) }] :
        [{ label: '💻 Открыть на ПК — сохранение сразу на сервер', fn: () => openOnPc(t, full) }, { label: '✎ Открыть в редакторе', fn: () => openEditor(t, full, f.size) }, { label: '⤓ Скачать', fn: () => sftpDownload(t, full) }]),
      ...(!f.dir ? [{ label: '⇄ Сравнить с другим файлом', fn: () => window.diffWithRemote && window.diffWithRemote(t, full) }] : []),
      { label: '✎ Переименовать', fn: async () => { const n = await prompt2('Переименовать', 'Новое имя:', f.name); if (n && n !== f.name) { const r = await api.sftpRename(t.id, full, pjoin(t.sftpPath, n)); r.ok ? sftpLoad(t, t.sftpPath) : toast(r.error); } } },
      { label: '⎘ Копировать путь', fn: () => { api.clipWrite(full); toast('Путь скопирован'); } },
      ...(window.X14 ? X14.fileItems(t, { ...f, full }) : []),
      '-',
      { label: '✕ Удалить', danger: true, fn: () => sftpDelete(t, { ...f, full }) }
    ]);
  };
  return row;
}
async function sftpDownload(t, full) { const r = await api.sftpDownload(t.id, full); if (r.ok) toast('Скачано: ' + r.local); else if (!r.canceled) toast(r.error); }
async function sftpDelete(t, f) {
  if (!confirm(`Удалить ${f.dir ? 'папку со всем содержимым' : 'файл'} «${f.name}» на сервере?`)) return;
  const r = await api.sftpDelete(t.id, f.full, f.dir); r.ok ? sftpLoad(t, t.sftpPath) : toast(r.error);
}
// ================== РЕДАКТОР С ПОДСВЕТКОЙ (CodeMirror) ==================
const ED_MODES = [['text/plain', 'Текст'], ['shell', 'Shell / Bash'], ['nginx', 'Nginx'], ['yaml', 'YAML'], ['application/json', 'JSON'], ['javascript', 'JavaScript'], ['python', 'Python'], ['properties', 'INI / conf / .env'], ['toml', 'TOML'], ['xml', 'XML / HTML'], ['sql', 'SQL'], ['dockerfile', 'Dockerfile']];
function guessMode(name, text) {
  const n = name.toLowerCase();
  if (/nginx|\/sites-(available|enabled)\//.test(n) || /\bserver\s*\{|\blocation\s+[\/~]/.test(text)) return 'nginx';
  if (/\.(ya?ml)$/.test(n) || /docker-compose/.test(n)) return 'yaml';
  if (/\.json$/.test(n)) return 'application/json';
  if (/\.(js|mjs|cjs|ts)$/.test(n)) return 'javascript';
  if (/\.py$/.test(n)) return 'python';
  if (/\.toml$/.test(n)) return 'toml';
  if (/\.(xml|html?|svg)$/.test(n)) return 'xml';
  if (/\.sql$/.test(n)) return 'sql';
  if (/dockerfile/.test(n)) return 'dockerfile';
  if (/\.(ini|conf|cfg|env|properties)$|\/\.env/.test(n)) return 'properties';
  if (/\.(sh|bash|zsh)$|bashrc|profile/.test(n) || /^#!.*(sh|bash)/.test(text)) return 'shell';
  return 'text/plain';
}
let cm = null;
function editorOpen(title, name, text, onSave) {
  $('#edTitle').textContent = title;
  const sel = $('#edMode');
  if (!sel.options.length) ED_MODES.forEach(([v, l]) => sel.append(h('option', { value: v }, l)));
  if (!cm) {
    cm = CodeMirror($('#edHost'), { lineNumbers: true, matchBrackets: true, styleActiveLine: true, indentUnit: 2, tabSize: 2, indentWithTabs: false, lineWrapping: false,
      extraKeys: { 'Ctrl-S': () => $('#edSave').click(), Tab: c => c.replaceSelection('  ') } });
    cm.on('cursorActivity', () => { const p = cm.getCursor(); $('#edInfo').textContent = `Стр ${p.line + 1}, кол ${p.ch + 1} · строк ${cm.lineCount()}`; });
    sel.onchange = () => cm.setOption('mode', sel.value);
  }
  const dark = document.documentElement.classList.contains('light') ? '' : ' cm-dark';
  $('#edHost').className = 'edhost' + dark;
  const mode = guessMode(name, text);
  sel.value = mode; cm.setOption('mode', mode);
  cm.setValue(text); cm.clearHistory();
  showModal('#dlgEditor');
  setTimeout(() => { cm.refresh(); cm.focus(); }, 30);
  $('#edSave').textContent = onSave.label || 'Сохранить';
  $('#edSave').onclick = async () => { const ok = await onSave.fn(cm.getValue()); if (ok) toast('Сохранено'); };
}
api.onSftpChanged((id, dir) => { const t = tabs.get(id); if (t && t.sftpPath === dir && typeof sftpLoad === 'function') sftpLoad(t, t.sftpPath); });
// файл, открытый на ПК, изменили — заменить файл на сервере? (как в MobaXterm)
function extSaveAsk(id, p) {
  let done = false;
  const fin = v => { if (done) return; done = true; d.remove(); api.askReply(id, v); };
  const b = (label, v, cls = '') => h('button', { class: 'btn ' + cls, onclick: async () => { if (v === 'auto') { await saveSettings({ general: { ...sub('general'), extAutosave: true } }); toast('Готово: дальше изменённые файлы сохраняются на сервер без вопроса. Вернуть вопрос — Настройки → Общие', 6000); } fin(v); } }, label);
  const d = h('div', { class: 'modal show', style: 'z-index:90' }, h('div', { class: 'dlg' },
    h('div', { class: 'dlgtitle' }, '💾 Файл изменён', h('button', { class: 'x', onclick: () => fin('cancel') }, '✕')),
    h('div', { class: 'dlgbody' }, h('p', {}, h('b', {}, `Файл «${p.name}» изменён на компьютере.`)), h('p', {}, `Заменить файл на «${p.where}» новым?`)),
    h('div', { class: 'dlgfoot', style: 'flex-wrap:wrap;gap:8px' }, b('💾 Да', 'yes', 'ok'), b('💾 Да для всех', 'all'), b('💾 Автосохранение (больше не спрашивать)', 'auto'), b('✖ Нет', 'no'), b('Отмена', 'cancel'))));
  d.addEventListener('keydown', e => { if (e.key === 'Escape') fin('no'); if (e.key === 'Enter') fin('yes'); });
  document.body.append(d); if (window.i18nApply) i18nApply(d); d.querySelector('.btn.ok').focus();
  try { api.flash && api.flash(); } catch { }
}
// открыть файл сервера в программе Windows (Word, Блокнот, Excel…) — сохранили на ПК, и он сразу на сервере
async function openOnPc(t, full) {
  toast('⏳ Открываю ' + full.split('/').pop() + '…');
  const r = await api.sftpOpenExternal(t.id, full, 'default', t.title);
  if (!r.ok) return toast(r.error, 6000);
  toast('💻 Файл открыт на ПК. Нажмите «Сохранить» в программе — APEX Term предложит сохранить его на сервер', 6000);
}
async function openEditor(t, full, size) {
  if (size > 2 * 1024 * 1024) return sftpDownload(t, full);
  const ext = (sub('general').editor || '').trim();
  if (ext) { const r = await api.sftpOpenExternal(t.id, full, undefined, t.title); if (r.ok) return toast('Открыто во внешнем редакторе — изменения сохранятся на сервер сами', 4500); toast(r.error); return; }
  const r = await api.sftpRead(t.id, full);
  if (!r.ok) return toast(r.error);
  if (r.text.includes('\u0000')) { if (confirm('Это не текстовый файл. Скачать?')) sftpDownload(t, full); return; }
  editorOpen(`${t.title}: ${full}`, full, r.text, { label: 'Сохранить на сервер', fn: async text => { const w = await api.sftpWrite(t.id, full, text); if (!w.ok) { toast(w.error); return false; } sftpLoad(t, t.sftpPath); return true; } });
}
$$('.sftpbar button').forEach(b => b.onclick = async () => {
  const t = sftpTab(); if (!t) return toast('Нет активного подключения');
  const a = b.dataset.act;
  if (a === 'up') sftpLoad(t, t.sftpPath.replace(/\/[^/]+\/?$/, '') || '/');
  if (a === 'home') sftpLoad(t, '.');
  if (a === 'refresh') sftpLoad(t, t.sftpPath);
  if (a === 'upload') { const r = await api.sftpUpload(t.id, t.sftpPath, []); if (r.ok) { toast('Загружено'); sftpLoad(t, t.sftpPath); } else if (!r.canceled) toast(r.error); }
  if (a === 'download') { if (!sftpSel || sftpSel.dir) return toast('Выберите файл'); sftpDownload(t, sftpSel.full); }
  if (a === 'mkdir') { const n = await prompt2('Новая папка', 'Название:'); if (n) { const r = await api.sftpMkdir(t.id, pjoin(t.sftpPath, n)); r.ok ? sftpLoad(t, t.sftpPath) : toast(r.error); } }
  if (a === 'delete') { if (!sftpSel) return toast('Выберите файл или папку'); sftpDelete(t, sftpSel); }
  if (a === 'newfile') { const n = await prompt2('Новый файл', 'Имя файла:', 'new.txt'); if (n) { const full = pjoin(t.sftpPath, n); const r = await api.sftpWrite(t.id, full, ''); if (!r.ok) return toast(r.error); await sftpLoad(t, t.sftpPath); openEditor(t, full, 0); } }
  if (a === 'rename') { if (!sftpSel) return toast('Выберите файл или папку'); const f = sftpSel; const n = await prompt2('Переименовать', 'Новое имя:', f.name); if (n && n !== f.name) { const r = await api.sftpRename(t.id, f.full, pjoin(t.sftpPath, n)); r.ok ? sftpLoad(t, t.sftpPath) : toast(r.error); } }
  if (a === 'props') { if (!sftpSel) return toast('Выберите файл или папку'); window.sftpProps ? sftpProps(t, sftpSel) : null; }
  if (a === 'search') window.sftpSearch ? sftpSearch(t, t.sftpPath) : null;
  if (a === 'trash') window.sftpTrash ? sftpTrash(t) : null;
  if (a === 'term') { const tt = t.term ? t : null; if (!tt) return toast('У этой вкладки нет терминала'); api.write(tt.id, `cd '${t.sftpPath.replace(/'/g, `'\\''`)}'\r`); activate(tt.id); }
});
$('#sftpPathMenu').onclick = e => {
  const t = sftpTab(); if (!t) return;
  const key = t.session ? t.session.id : 'quick', bm = (set().sftpBookmarks || {})[key] || [];
  popup(e.currentTarget, [
    ...(bm.length ? bm.map(p => ({ label: '★ ' + p, fn: () => sftpLoad(t, p) })) : []),
    { label: bm.includes(t.sftpPath) ? '☆ Убрать из закладок' : '★ Добавить в закладки', fn: async () => { const all = { ...(set().sftpBookmarks || {}) }; all[key] = bm.includes(t.sftpPath) ? bm.filter(x => x !== t.sftpPath) : [...bm, t.sftpPath]; await saveSettings({ sftpBookmarks: all }); toast('Закладки обновлены'); } },
    '-', ...(t.sftpHist || []).map(p => ({ label: '🕘 ' + p, fn: () => sftpLoad(t, p) })),
    '-', { label: '/ корень', fn: () => sftpLoad(t, '/') }, { label: '⌂ домашняя', fn: () => sftpLoad(t, '.') }, ...(canExecT(t) ? [{ label: '/etc', fn: () => sftpLoad(t, '/etc') }, { label: '/var/log', fn: () => sftpLoad(t, '/var/log') }] : [])
  ]);
};
const canExecT = t => t && (t.session ? ['ssh', 'sftp'].includes(t.session.type || 'ssh') : !!t.quick);
$('#sftpList').addEventListener('keydown', e => {
  const t = sftpTab(); if (!t) return;
  if (e.key === 'Backspace') { e.preventDefault(); sftpLoad(t, t.sftpPath.replace(/\/[^/]+\/?$/, '') || '/'); }
  else if (e.key === 'F5') { e.preventDefault(); sftpLoad(t, t.sftpPath); }
  else if (e.key === 'F2' && sftpSel) { e.preventDefault(); $('.sftpbar [data-act=rename]').click(); }
  else if (e.key === 'Delete' && sftpSel) { e.preventDefault(); sftpDelete(t, sftpSel); }
  else if (e.key === 'Enter' && sftpSel) { e.preventDefault(); sftpSel.dir ? sftpLoad(t, sftpSel.full) : openEditor(t, sftpSel.full, sftpSel.size); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const rows = $$('#sftpList .frow'); let i = rows.findIndex(r => r.classList.contains('sel')); i = Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))); rows[i] && (rows[i].click(), rows[i].scrollIntoView({ block: 'nearest' })); }
});
$('#sftpPath').onkeydown = e => { if (e.key === 'Enter') { const t = sftpTab(); if (t) sftpLoad(t, e.target.value.trim() || '/'); } };
const sl = $('#sftpList');
sl.ondragover = e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); sl.classList.add('dragover'); } };
sl.ondragleave = () => sl.classList.remove('dragover');
sl.ondrop = async e => {
  e.preventDefault(); sl.classList.remove('dragover');
  const t = sftpTab(); if (!t) return toast('Нет активного подключения');
  const paths = [...e.dataTransfer.files].map(f => api.pathForFile(f)).filter(Boolean);
  if (!paths.length) return;
  const r = await api.sftpUpload(t.id, t.sftpPath, paths);
  r.ok ? (toast(`Загружено файлов: ${paths.length}`), sftpLoad(t, t.sftpPath)) : toast(r.error);
};
api.onProgress(p => toast(`${p.name}: ${Math.round(100 * p.done / (p.total || 1))}%`, 1200));

// ================== ЛЕВАЯ ПАНЕЛЬ ==================
function showPane(name) {
  $$('.rail').forEach(r => r.classList.toggle('active', r.dataset.pane === name));
  $$('.pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + name));
  if ($('#side').style.display === 'none') toggleSide(true);
  if (name === 'sftp') { const t = sftpTab(); t ? sftpLoad(t, t.sftpPath) : sftpEmpty(); }
}
$$('.rail').forEach(r => r.onclick = () => showPane(r.dataset.pane));
function toggleSide(force) {
  const show = force != null ? force : $('#side').style.display === 'none';
  $('#side').style.display = show ? '' : 'none'; $('#splitter').style.display = show ? '' : 'none';
  requestAnimationFrame(fitAll);
}
function applySidebarWidth() { if (set().sideWidth) $('#side').style.width = set().sideWidth + 'px'; }
(() => {
  let drag = false;
  $('#splitter').onmousedown = () => { drag = true; document.body.style.cursor = 'col-resize'; };
  window.addEventListener('mousemove', e => { if (drag) { $('#side').style.width = Math.max(200, Math.min(600, e.clientX)) + 'px'; fitAll(); } });
  window.addEventListener('mouseup', () => { if (drag) { drag = false; document.body.style.cursor = ''; saveSettings({ sideWidth: parseInt($('#side').style.width, 10) }); } });
})();

// Быстрое подключение
$('#quick').oninput = () => renderTree();
$('#quick').onkeydown = e => {
  if (e.key === 'Escape') { e.target.value = ''; renderTree(); return; }
  if (e.key !== 'Enter') return;
  const v = e.target.value.trim(); if (!v) return;
  const m = v.match(/^(?:ssh\s+)?(?:([^@\s]+)@)?([^:\s]+)(?::(\d+))?(?:\s+-p\s*(\d+))?$/);
  const found = S.sessions.filter(s => [s.name, s.host, s.url].join(' ').toLowerCase().includes(v.toLowerCase()));
  if (found.length === 1) { openSession(found[0]); e.target.value = ''; renderTree(); return; }
  if (!m || !/[.:]|^localhost$/.test(m[2])) return toast('Формат: root@1.2.3.4:22');
  const q = { user: m[1] || sub('ssh').defaultUser || 'root', host: m[2], port: parseInt(m[3] || m[4] || '22', 10) };
  openSshTab({ quick: q, title: q.host });
  e.target.value = ''; renderTree();
};

// ================== КОМАНДЫ (макросы) ==================
function renderMacros() {
  const box = $('#macroList'); box.innerHTML = '';
  (set().macros || []).forEach((m, i) => box.append(h('div', { class: 'macro', title: m.cmd, onclick: e => { if (!e.target.classList.contains('del')) runMacro(m); } },
    h('span', { class: 'mn' }, m.name), h('code', {}, m.cmd),
    h('button', { class: 'del', title: 'Удалить', onclick: async () => { const a = [...set().macros]; a.splice(i, 1); await saveSettings({ macros: a }); renderMacros(); } }, '✕'))));
}
function runMacro(m) {
  const targets = multi ? [...tabs.values()].filter(t => t.term && t.status === 'on') : [tabs.get(activeId)].filter(t => t && t.term && t.status === 'on');
  if (!targets.length) return toast('Нет активного терминала');
  targets.forEach(t => api.write(t.id, m.cmd + '\r'));
  if (multi) toast(`Отправлено во вкладок: ${targets.length}`);
  focusActive();
}
$('#macroAdd').onclick = async () => {
  const name = await prompt2('Новая команда', 'Название кнопки:'); if (!name) return;
  const cmd = await prompt2('Новая команда', 'Команда (несколько — через && или с новой строки):', '', true); if (!cmd) return;
  await saveSettings({ macros: [...(set().macros || []), { name, cmd: cmd.replace(/\r?\n/g, '\r') }] }); renderMacros();
};

// ================== ПАНЕЛЬ ИНСТРУМЕНТОВ И МЕНЮ ==================
function toggleMulti() {
  multi = !multi; $('#tbMulti').classList.toggle('on', multi); document.body.classList.toggle('multi-on', multi);
  toast(multi ? 'МультиВвод включён: то, что вы печатаете, уходит во ВСЕ подключённые вкладки' : 'МультиВвод выключен', 3500);
}
function toggleSplit() {
  splitMode = !splitMode; $('#tbSplit').classList.toggle('on', splitMode);
  if (splitMode) {
    const others = [...tabs.keys()].filter(i => i !== activeId && tabs.get(i).kind !== 'sftp');
    if (activeId === 'home' || !others.length) { splitMode = false; $('#tbSplit').classList.remove('on'); return toast('Для сплита нужны две открытые вкладки'); }
    if (!secondId || !tabs.has(secondId) || secondId === activeId) secondId = others[others.length - 1];
  }
  layoutViews();
}
function fontSize(d) {
  const fs = Math.max(9, Math.min(28, (set().fontSize || 14) + d));
  saveSettings({ fontSize: fs }); for (const t of tabs.values()) if (t.term) t.term.options.fontSize = fs; fitAll();
}
async function doImport() {
  const r = await api.importMoba();
  S = r.store; renderTree();
  if (r.found != null) toast(r.count ? `Импортировано сессий: ${r.count}. Пароли MobaXterm не переносятся — их спросит при первом входе.` : `Новых сессий не найдено (в файле: ${r.found})`, 6000);
}
function showHelp() {
  menuAlert('Справка', [
    'Импорт: в MobaXterm — Settings → Configuration → General → «Export sessions» (или правый клик по «User sessions» → Export), затем здесь «Импорт».',
    'Двойной клик по сессии — подключиться. Правый клик — меню. Сессии можно перетаскивать между папками.',
    'Выделение текста — копирует. Правый клик в терминале — вставка (Shift+правый клик — меню).',
    'Ctrl+Shift+T — новая сессия · Ctrl+Tab — следующая вкладка · Ctrl+Shift+W — закрыть вкладку · Ctrl+Alt+L — заблокировать (Ctrl+L снова очищает экран) · все клавиши можно поменять в Настройки → Клавиши · Ctrl+колесо — размер шрифта.',
    'R — переподключиться в закрытой вкладке. МультиВвод — печать сразу во все сервера.',
    'Мастер-пароль (Настройки) защищает вход в программу и сохранённые пароли серверов.'
  ]);
}
function menuAlert(title, lines) {
  $('#promptTitle').textContent = title; $('#promptText').innerHTML = '';
  lines.forEach(l => $('#promptText').append(h('p', { style: 'margin:0 0 8px' }, l)));
  $('#promptInput').hidden = true; $('#promptArea').hidden = true;
  $('#promptOk').onclick = () => hideModal('#dlgPrompt');
  showModal('#dlgPrompt');
}

$('#tbSession').onclick = () => openSessionDialog();
$('#homeNew').onclick = () => openSessionDialog();
$('#tbServers').onclick = () => showPane('sessions');
$('#tbMacros').onclick = () => showPane('macros');
$('#tbSplit').onclick = toggleSplit;
$('#tbMulti').onclick = toggleMulti;
$('#tbImport').onclick = doImport;
$('#homeImport').onclick = doImport;
$('#tbHelp').onclick = showHelp;
$('#tbExit').onclick = () => window.close();

const MENUS = {
  terminal: () => [
    { label: 'Новая сессия…   Ctrl+Shift+T', fn: () => openSessionDialog() },
    { label: 'Локальный терминал', fn: () => openLocalTab() },
    { label: 'Поиск в терминале   Ctrl+F', fn: () => openSearch(tabs.get(activeId)) },
    { label: 'Переподключить вкладку', fn: () => reconnect(activeId) },
    { label: 'Очистить экран', fn: () => { const t = tabs.get(activeId); t && t.term && t.term.clear(); } },
    { label: 'Закрыть вкладку   Ctrl+Shift+W', fn: () => activeId !== 'home' && closeTab(activeId) },
    '-', { label: 'Выход', fn: () => window.close() }],
  sessions: () => [
    { label: 'Новая сессия…', fn: () => openSessionDialog() },
    { label: 'Новая папка…', fn: async () => { const n = await prompt2('Новая папка', 'Название:'); if (n) { S = await api.addFolder(n.replace(/\//g, '-')); renderTree(); } } },
    '-', { label: 'Импорт из MobaXterm…', fn: doImport },
    { label: 'Сохранить список сессий в файл…', fn: () => api.exportJson() }],
  view: () => [
    { label: 'Показать/скрыть левую панель', fn: () => toggleSide() },
    { label: 'Сплит экрана', fn: toggleSplit },
    { label: 'Шрифт крупнее   Ctrl+колесо', fn: () => fontSize(1) },
    { label: 'Шрифт мельче', fn: () => fontSize(-1) },
    { label: 'Полный экран   F11', fn: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen() }],
  tunnels: () => [{ label: 'Управление туннелями…', fn: openTunnels }],
  tools: () => [
    ...TOOLS(), '-',
    { label: (multi ? '✔ ' : '') + 'МультиВвод', fn: toggleMulti },
    { label: 'Быстрые команды', fn: () => showPane('macros') },
    { label: 'Файлы SFTP', fn: () => showPane('sftp') },
    '-', { label: '🔒 Заблокировать   Ctrl+Alt+L', fn: lockNow },
    { label: 'Настройки…', fn: () => openSettings() }],
  help: () => [{ label: 'Справка и горячие клавиши', fn: showHelp }, { label: '🆕 Что нового', fn: () => openSettings('news') }, { label: 'Версии и обновления', fn: () => openSettings('versions') }, { label: 'О программе', fn: () => openSettings('about') }]
};
$$('.menu').forEach(m => m.onclick = e => {
  const r = m.getBoundingClientRect();
  menu({ preventDefault() { }, stopPropagation() { }, clientX: r.left, clientY: r.bottom }, MENUS[m.dataset.menu]());
  m.classList.add('open');
});

// ================== НАСТРОЙКИ ==================
let APP = { version: '' };
api.appInfo().then(i => { APP = i; });
const cmpVer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
function tagEl(t) { const g = CHANGELOG_TAGS[t] || CHANGELOG_TAGS.new; return h('span', { class: 'ctag', style: `--c:${g.color}` }, g.label); }
function renderNews() {
  const box = $('#newsBox'); box.innerHTML = '';
  CHANGELOG.forEach((r, i) => {
    const counts = {}; r.items.forEach(([t]) => counts[t] = (counts[t] || 0) + 1);
    box.append(h('div', { class: 'news' + (i ? ' old' : '') },
      h('h3', {}, `Версия ${r.v}`, r.v === APP.version ? h('span', { class: 'tag' }, 'ТЕКУЩАЯ') : null, h('span', { class: 'date' }, r.date + (r.title ? ' · ' + r.title : ''))),
      h('div', { class: 'ccounts' }, Object.keys(CHANGELOG_TAGS).filter(t => counts[t]).map(t => [t, counts[t]]).map(([t, n]) => h('span', { class: 'ccount', style: `border-color:${CHANGELOG_TAGS[t].color};color:${CHANGELOG_TAGS[t].color}` }, `${CHANGELOG_TAGS[t].label} · ${n}`))),
      h('ul', { class: 'citems' }, r.items.map(([t, txt]) => h('li', {}, tagEl(t), h('span', {}, txt))))));
  });
}
function renderVersions() {
  $('#verCur').textContent = APP.version;
  const box = $('#verList'); box.innerHTML = '';
  CHANGELOG.forEach(r => box.append(h('div', { class: 'ver' }, h('b', {}, 'v' + r.v), h('span', { class: 'date' }, r.date), h('span', { style: 'flex:1' }, r.title || ''),
    h('span', { class: 'ccounts' }, Object.keys(CHANGELOG_TAGS).filter(t => r.items.some(i => i[0] === t)).map(t => h('i', { class: 'cdot', title: CHANGELOG_TAGS[t].label, style: `background:${CHANGELOG_TAGS[t].color}` }))),
    r.v === APP.version ? h('span', { class: 'cur' }, '● установлена') : null)));
}
let updInfo = null, updChecked = null;
function showUpdBar(r) {
  if (set().updSkip === r.latest) return;
  $('#updVer').textContent = r.latest;
  $('#updbar').hidden = false; document.documentElement.style.setProperty('--updh', '38px'); requestAnimationFrame(fitAll);
}
function hideUpdBar() { $('#updbar').hidden = true; document.documentElement.style.setProperty('--updh', '0px'); requestAnimationFrame(fitAll); }
async function checkUpdates(silent) {
  const st = $('#updState') || document.createElement('span'), vu = $('#verUpd') || document.createElement('span');
  if (!silent) { st.textContent = vu.textContent = 'Проверяю GitHub…'; st.className = vu.className = ''; }
  const r = await api.checkUpdate();
  updChecked = new Date();
  const when = ' · проверено ' + updChecked.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
  if (!r.ok) { if (!silent && vu) st.textContent = vu.textContent = r.error + when; return r; }
  if (r.latest && cmpVer(r.latest, APP.version) > 0) {
    updInfo = r;
    st.className = vu.className = 'new';
    st.textContent = `Доступна версия ${r.latest}`; vu.textContent = `Доступна версия ${r.latest}! `;
    vu.append(h('a', { href: '#', onclick: e => { e.preventDefault(); installUpdate(); } }, 'Обновить сейчас'));
    $$('.settab[data-set=versions]').forEach(b => { if (!b.querySelector('.tag-new')) b.append(h('span', { class: 'tag-new' }, 'NEW')); });
    showUpdBar(r);
  } else { st.textContent = vu.textContent = `У вас последняя версия ${APP.version} ✔` + when; }
  return r;
}
async function installUpdate() {
  if (!updInfo) return;
  if (!/\/releases\/download\//.test(updInfo.url)) return api.openUrl(updInfo.page);
  if (!confirm(`Скачать APEX Term ${updInfo.latest} и установить? Программа закроется, сессии сохранятся.`)) return;
  $('#updVer').textContent = updInfo.latest; $('#updbar').hidden = false; document.documentElement.style.setProperty('--updh', '38px'); $('#updProg').hidden = false; $('#updInstall').disabled = true; $('#updInstall').textContent = 'Скачиваю…';
  const r = await api.installUpdate(updInfo.url, updInfo.latest);
  if (!r.ok) { toast('Не удалось обновиться: ' + r.error, 6000); $('#updInstall').disabled = false; $('#updInstall').textContent = '⬇ Обновить сейчас'; $('#updProg').hidden = true; }
}
api.onUpdProgress(p => { const pct = p.total ? Math.round(100 * p.done / p.total) : 0; $('#updFill').style.width = pct + '%'; $('#updPct').textContent = p.total ? `${pct}% · ${fmtBytes(p.done)} из ${fmtBytes(p.total)}` : fmtBytes(p.done); });
$('#updInstall').onclick = installUpdate;
$('#updNews').onclick = () => updInfo && menuAlert(`Что нового в ${updInfo.latest}`, (updInfo.notes || '').replace(/!\[[^\]]*\]\(https:\/\/img\.shields\.io\/badge\/([^-)]*)[^)]*\)/g, (m, l) => '[' + decodeURIComponent(l) + ']').replace(/<[^>]+>/g, '').split('\n').map(l => l.replace(/^#+\s*/, '').trim()).filter(l => l && !/^\|/.test(l)).slice(0, 30));
$('#updGh').onclick = () => updInfo && api.openUrl(updInfo.page);
$('#updHide').onclick = () => { if (updInfo) saveSettings({ updSkip: updInfo.latest }); hideUpdBar(); toast('Напомню о следующей версии. Обновиться можно в Настройки → Общие.'); };
// пока программа открыта — проверяем с частотой из настроек (Общие → «Как часто проверять»), по умолчанию каждые 20 минут
const updEvery = () => { const v = S && S.settings ? +(S.settings.updEvery ?? 20) : 20; return isFinite(v) && v >= 0 ? v : 20; };
setInterval(() => {
  if (!S || S.locked || set().checkUpdates === false) return;
  const m = updEvery(), last = checkUpdates.okAt || checkUpdates.tryAt || 0;
  if (m > 0 && Date.now() - last >= m * 60000 - 5000) { checkUpdates.tryAt = Date.now(); checkUpdates(true); }
}, 60 * 1000);

// звук сигнала терминала
let actx = null;
function beep() { try { actx = actx || new AudioContext(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; g.gain.value = .05; o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + .12); } catch { } }

// открытые сессии — для восстановления при запуске
function saveOpenSessions() {
  if (!S) return;
  const ids = [...new Set([...tabs.values()].filter(t => t.session && t.kind !== 'browser' ? t.status === 'on' : t.session).map(t => t.session.id))];
  saveSettings({ lastOpen: ids });
}

// ================== ТУННЕЛИ ==================
let tunEdit = null;
async function openTunnels() {
  const sel = $('#tunSess'); sel.innerHTML = '';
  S.sessions.filter(x => !x.type || x.type === 'ssh' || x.type === 'sftp').forEach(x => sel.append(h('option', { value: x.id }, `${x.name} (${x.host})`)));
  renderTunnels(await api.tunnelList());
  tunReset();
  showModal('#dlgTunnels');
}
function tunReset() { tunEdit = null; $('#tunLocal').value = ''; $('#tunRPort').value = ''; $('#tunRHost').value = '127.0.0.1'; $('#tunName').value = ''; $('#tunAuto').checked = false; $('#tunLegend').textContent = 'Новый туннель'; $('#tunSave').textContent = '＋ Добавить'; }
let tunLast = [];
function renderTunnels(list) {
  const tb = $('#tunList'); if (!tb) return; tb.innerHTML = '';
  tunLast = list;
  const ths = $$('.tuntable thead th'); if (ths.length && !ths[1].dataset.sort) { ['status', 'name', 'server', 'port', 'dest', 'auto'].forEach((k, i) => { ths[i].dataset.sort = k; }); sortHead(ths, 'tunnels', 'name', () => renderTunnels(tunLast)); }
  list = sortBy(list, sortGet('tunnels', 'name'), { status: t => ({ on: 0, wait: 1 })[t.status] ?? 2, name: t => t.name, server: t => (S.sessions.find(x => x.id === t.sessionId) || {}).name || '', port: t => +t.localPort || 0, dest: t => `${t.remoteHost}:${t.remotePort}`, auto: t => t.auto ? 0 : 1 });
  if (!list.length) tb.append(h('tr', {}, h('td', { colspan: 7, class: 'hint small' }, 'Туннелей пока нет — добавьте ниже.')));
  for (const t of list) {
    const s = S.sessions.find(x => x.id === t.sessionId);
    tb.append(h('tr', {},
      h('td', {}, h('span', { class: 'tdot ' + t.status, title: t.status === 'on' ? 'работает' : t.status === 'wait' ? 'запуск…' : 'остановлен' })),
      h('td', {}, t.name, t.error ? h('div', { class: 'terr' }, t.error) : null),
      h('td', {}, s ? s.name : '— удалён —'),
      h('td', {}, h('a', { href: '#', onclick: e => { e.preventDefault(); api.clipWrite(`127.0.0.1:${t.localPort}`); toast('Адрес скопирован'); } }, `127.0.0.1:${t.localPort}`)),
      h('td', {}, `${t.remoteHost}:${t.remotePort}`),
      h('td', {}, t.autoStart ? '✔' : ''),
      h('td', { style: 'white-space:nowrap;text-align:right' },
        t.status === 'on' ? h('button', { onclick: async () => renderTunnels(await api.tunnelStop(t.id)) }, '■ Стоп')
          : h('button', { onclick: async () => { const r = await api.tunnelStart(t.id); if (!r.ok) toast(r.error, 5000); else toast(`Туннель запущен: 127.0.0.1:${t.localPort}`); } }, '▶ Старт'),
        h('button', { onclick: () => { tunEdit = t; $('#tunSess').value = t.sessionId; $('#tunLocal').value = t.localPort; $('#tunRHost').value = t.remoteHost; $('#tunRPort').value = t.remotePort; $('#tunName').value = t.name; $('#tunAuto').checked = t.autoStart; $('#tunLegend').textContent = 'Изменить туннель'; $('#tunSave').textContent = '✔ Сохранить'; } }, '✎'),
        h('button', { onclick: async () => { if (confirm(`Удалить туннель «${t.name}»?`)) renderTunnels(await api.tunnelDelete(t.id)); } }, '✕'))));
  }
}
api.onTunnels(list => { if ($('#dlgTunnels').classList.contains('show')) renderTunnels(list); });
$('#tunSave').onclick = async () => {
  try {
    const list = await api.tunnelSave({ id: tunEdit && tunEdit.id, sessionId: $('#tunSess').value, localPort: $('#tunLocal').value, remoteHost: $('#tunRHost').value, remotePort: $('#tunRPort').value, name: $('#tunName').value.trim(), autoStart: $('#tunAuto').checked });
    renderTunnels(list); tunReset();
  } catch (e) { toast(e.message.replace(/^.*Error: /, '')); }
};
$('#tbTunnel').onclick = openTunnels;

// ================== ИНСТРУМЕНТЫ ==================
function toolDialog(title, ...body) { $('#toolTitle').textContent = title; const b = $('#toolBody'); b.innerHTML = ''; b.append(...body); showModal('#dlgTool'); }
function toolKeygen() {
  const out = h('textarea', { class: 'toolout', readonly: true, style: 'height:150px' });
  const pub = h('textarea', { class: 'toolout', readonly: true, style: 'height:60px' });
  const type = h('select', {}, h('option', { value: 'ed25519' }, 'Ed25519 (рекомендуется)'), h('option', { value: 'rsa' }, 'RSA 4096'));
  const comment = h('input', { value: 'apex-term' }), pass = h('input', { type: 'password', placeholder: 'необязательно' });
  let key = null;
  const save = h('button', { class: 'btn', disabled: true, onclick: async () => { const r = await api.saveKey(key.private, key.public); if (r.ok) toast('Сохранено: ' + r.path, 5000); } }, '💾 Сохранить ключ');
  toolDialog('Генератор SSH-ключей',
    h('div', { class: 'toolrow' }, h('label', {}, 'Тип', type), h('label', {}, 'Комментарий', comment), h('label', {}, 'Пароль ключа', pass),
      h('button', { class: 'btn ok', onclick: async () => { key = await api.keygen(type.value, comment.value, pass.value); out.value = key.private; pub.value = key.public; save.disabled = false; } }, 'Создать')),
    h('p', { class: 'hint small', style: 'text-align:left;padding:0' }, 'Публичный ключ — добавьте на сервер в ~/.ssh/authorized_keys:'), pub,
    h('div', { class: 'toolrow', style: 'margin-top:8px' }, h('button', { class: 'btn', onclick: () => { if (pub.value) { api.clipWrite(pub.value); toast('Публичный ключ скопирован'); } } }, '⎘ Копировать публичный'), save),
    h('p', { class: 'hint small', style: 'text-align:left;padding:0' }, 'Приватный ключ — никому не передавайте:'), out);
}
function toolPort() {
  const host = h('input', { placeholder: '1.2.3.4' }), port = h('input', { type: 'number', value: '22' }), out = h('div', { class: 'toolout' });
  const t = tabs.get(activeId); if (t && t.session && t.session.host) host.value = t.session.host;
  const go = async () => { out.textContent += `${host.value}:${port.value} … `; const r = await api.portCheck(host.value.trim(), port.value); out.textContent += (r.ok ? `✔ открыт (${r.ms} мс)` : `✖ ${r.error}`) + '\n'; };
  port.onkeydown = e => { if (e.key === 'Enter') go(); };
  toolDialog('Проверка порта', h('div', { class: 'toolrow' }, h('label', {}, 'Хост', host), h('label', { style: 'flex:0 0 110px' }, 'Порт', port), h('button', { class: 'btn ok', onclick: go }, 'Проверить')),
    h('div', { class: 'toolrow' }, ...[22, 80, 443, 2053, 8443].map(p => h('button', { class: 'btn', onclick: () => { port.value = p; go(); } }, String(p)))), out);
}
function toolPassgen() {
  const len = h('input', { type: 'number', value: '20', min: '8', max: '128' }), sym = h('input', { type: 'checkbox', checked: true }), out = h('div', { class: 'toolout', style: 'font-size:15px' });
  const gen = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789' + (sym.checked ? '!@#$%^&*-_=+' : ''); const r = crypto.getRandomValues(new Uint32Array(+len.value || 20)); out.textContent = [...r].map(x => A[x % A.length]).join(''); };
  toolDialog('Генератор паролей', h('div', { class: 'toolrow' }, h('label', { style: 'flex:0 0 120px' }, 'Длина', len), h('label', { class: 'chk', style: 'flex-direction:row;flex:none' }, sym, 'Спецсимволы'),
    h('button', { class: 'btn ok', onclick: gen }, 'Создать'), h('button', { class: 'btn', onclick: () => { api.clipWrite(out.textContent); toast('Пароль скопирован'); } }, '⎘ Копировать')), out);
  gen();
}
let TOOLS = () => [
  { label: '🔑 Генератор SSH-ключей', fn: toolKeygen },
  { label: '🔌 Проверка порта', fn: toolPort },
  { label: '🎲 Генератор паролей', fn: toolPassgen },
  '-', { label: '🔀 SSH-туннели', fn: openTunnels },
  { label: '⌨ Быстрые команды', fn: () => showPane('macros') },
  { label: '📁 Файлы SFTP', fn: () => showPane('sftp') }];
function popup(btn, items) { const r = btn.getBoundingClientRect(); menu({ preventDefault() { }, stopPropagation() { }, clientX: r.left, clientY: r.bottom }, items); }
$('#tbTools').onclick = e => popup(e.currentTarget, TOOLS());
$('#tbSessions').onclick = e => popup(e.currentTarget, favorites().length ? favorites().map((s, i) => ({ label: `★ Ctrl+${i + 1}   ${s.name}`, fn: () => openSession(s) })).slice(0, 9).concat(['-', { label: 'Все сессии…', fn: () => showPane('sessions') }]) : S.sessions.length ? S.sessions.slice().sort((a, b) => (a.folder + a.name).localeCompare(b.folder + b.name, 'ru', { numeric: true })).map(s => ({ label: `${s.folder ? s.folder + ' › ' : ''}${s.name}`, fn: () => openSession(s) })) : [{ label: 'Сессий пока нет', fn() { } }]);
$('#tbView').onclick = e => popup(e.currentTarget, MENUS.view());

// ================== ГОРЯЧИЕ КЛАВИШИ — настраиваются, см. f14-core.js ==================
window.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); fontSize(e.deltaY < 0 ? 1 : -1); } }, { passive: false });



// ================== ИЗБРАННОЕ, КЛЮЧИ, ВОПРОСЫ ОТ ПРОГРАММЫ ==================
const favorites = () => S.sessions.filter(x => x.fav).sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }));
window.addEventListener('keydown', e => {
  if (!S || $('#lock').classList.contains('show') || !e.ctrlKey || e.shiftKey || e.altKey) return;
  const n = +e.key; if (!(n >= 1 && n <= 9)) return;
  const f = favorites()[n - 1]; if (!f) return;
  e.preventDefault(); e.stopPropagation(); openSession(f);
}, true);
async function installKeyFor(s) {
  let t = [...tabs.values()].find(x => x.session && x.session.id === s.id && x.kind === 'ssh' && x.status === 'on');
  if (!t) { toast('Сначала подключитесь к серверу — ключ установится через это подключение'); openSession(s); return; }
  if (!confirm(`Создать ключ Ed25519 и установить его на «${s.name}»?\nПосле этого вход будет без пароля.`)) return;
  const r = await api.installKey(t.id, s.id);
  if (!r.ok) return toast('Не удалось: ' + r.error, 6000);
  S = r.store; renderTree();
  toast('Готово! Ключ установлен, теперь вход на сервер без пароля 🔑', 5000);
}
api.onAsk((id, type, p) => {
  if (type === 'hostkey-changed' && window.hostKeyChanged) return hostKeyChanged(id, p);
  if (type === 'ext-save') return extSaveAsk(id, p);
  if (type !== 'hostkey') return api.askReply(id, false);
  $('#askTitle').textContent = 'Новый сервер';
  const b = $('#askBody'); b.innerHTML = '';
  b.append(h('p', {}, `Вы впервые подключаетесь к ${p.host}:${p.port}.`), h('p', {}, 'Отпечаток ключа сервера:'), h('code', { class: 'fpcode' }, p.fp),
    h('p', { class: 'dim' }, 'Если вы не уверены, что это ваш сервер, нажмите «Нет». Отпечаток можно сверить в панели хостинга.'), h('p', {}, 'Доверять этому серверу?'));
  let done = false;
  const fin = v => { if (done) return; done = true; $('#dlgAsk').classList.remove('show'); api.askReply(id, v); };
  $('#askYes').onclick = () => fin(true);
  $('#dlgAsk').addEventListener('closed', () => fin(false), { once: true });
  showModal('#dlgAsk');
});
api.onToast(m => toast(m, 3500));
api.onLocked(mode => mode === 'vault' ? (window.onVaultLocked && onVaultLocked()) : showLock());
api.onPopup(() => { if (sub('misc').popupLocal && ![...tabs.values()].some(t => t.kind === 'local')) openLocalTab(); });
$('#tbLocal').onclick = e => localMenu(e.currentTarget);
$('#homeLocal').onclick = e => localMenu(e.currentTarget);
async function localMenu(btn) {
  const list = await api.localShells();
  if (list.length === 1) return openLocalTab(list[0].id);
  popup(btn, list.map(x => ({ label: x.name, fn: () => openLocalTab(x.id) })));
}
$('#tabAdd').onclick = () => sub('misc').plusAction === 'local' ? openLocalTab() : openSessionDialog();
$('#tbFull').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

// поиск сессии на главном экране: Enter — открыть первую найденную, Esc — очистить
if ($('#homeFind')) {
  $('#homeFind').addEventListener('input', () => renderRecent());
  $('#homeFind').addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.target.value = ''; renderRecent(); }
    if (e.key === 'Enter') { const first = $('#recent .rc'); if (first) first.click(); }
  });
}

// если строка мониторинга не помещается — прячем график CPU и сжимаем отступы
(() => { const st = $('#status'); if (!st || !window.ResizeObserver) return;
  // автомасштаб строки: на широком окне блоки и шрифт крупнее, на узком — мельче (Настройки → Панель)
  const scale = () => { const w = st.clientWidth || innerWidth; const k = typeof S !== 'undefined' && S && S.settings && S.settings.monAutoScale === false ? 1 : (w >= 1100 ? 1 : w >= 950 ? .88 : .78); st.style.setProperty('--sts', k); const sz = typeof S !== 'undefined' && S && S.settings ? S.settings.monSize || 'B' : 'B'; st.style.setProperty('--stb', { S: .58, A: .84, B: 1, L: 1.15 }[sz] || 1); };
  const fit = () => { scale(); st.classList.remove('tight'); st.classList.add('nat'); const over = st.scrollWidth > st.clientWidth + 1; st.classList.remove('nat'); st.classList.toggle('tight', over); };
  window.statusFit = fit;
  new ResizeObserver(() => requestAnimationFrame(fit)).observe(st); setInterval(fit, 5000); })();
