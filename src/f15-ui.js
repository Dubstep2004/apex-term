// APEX Term 1.5 — окно и сервис: значок ОС, панель «Избранное», вкладка в отдельном окне,
// красная точка на значке программы, масштаб и стиль Windows 11, подсказки на кнопках,
// все горячие клавиши, коды 2FA в сейфе, синхронизация, автозакрытие сейфа,
// панели Swap и «Имя и время сервера», скачивание по ссылке на сервер, автоочистка корзины,
// RDP во вкладке и отчёт об ошибке.
'use strict';

window.DETACH = (() => { try { const d = new URLSearchParams(location.search).get('detach'); return d ? JSON.parse(decodeURIComponent(escape(atob(d)))) : null; } catch { return null; } })();
if (DETACH) document.documentElement.classList.add('detached');
const Qs = s => `'${String(s).replace(/'/g, `'\\''`)}'`;

// ================= значок операционной системы сервера =================
function osBadge(s, cls = '') {
  if (!s || !s.osId || sub('display').osBadges === false) return null;
  const o = L15.OS[s.osId] || L15.OS.linux;
  return h('span', { class: 'osb ' + cls, style: `--osc:${o[1]}`, title: s.osName || o[0] }, o[2]);
}
const _renderTree15 = renderTree;
renderTree = function () {
  _renderTree15();
  if (sub('display').osBadges === false) return;
  $$('#tree .node[data-sid]').forEach(n => {
    const s = S.sessions.find(x => x.id === n.dataset.sid); const b = osBadge(s);
    if (b && !n.querySelector('.osb')) { const nm = n.querySelector('.nm'); if (nm) nm.after(b); }
  });
  renderFav();
};
async function detectOs(t) {
  const s = t.session; if (!s || t.kind !== 'ssh') return;
  const day = new Date().toISOString().slice(0, 10);
  if (s.osId && s.osAt === day) return;
  try {
    const r = await api.srvExec(t.id, 'cat /etc/os-release 2>/dev/null || uname -s', { timeout: 8000 });
    const os = L15.parseOsRelease(r.out || ''); if (!os) return;
    const cur = S.sessions.find(x => x.id === s.id); if (!cur) return;
    if (cur.osId === os.id && cur.osName === os.name && cur.osAt === day) return;
    S = await api.saveSession({ ...cur, osId: os.id, osName: os.name, osAt: day, password: null });
    t.session = S.sessions.find(x => x.id === s.id) || t.session;
    renderTree();
    const tb = t.tabEl && t.tabEl.querySelector('.tn'); if (tb && !t.tabEl.querySelector('.osb')) { const b = osBadge(t.session, 'tabosb'); if (b) tb.before(b); }
  } catch { }
}

// ================= автоочистка корзины на сервере =================
async function trashClean(t) {
  const days = parseInt(sub('ssh').trashDays, 10); if (!days || sub('ssh').trash === false || !t.session) return;
  const k = 'apex-trashclean-' + t.session.id, day = new Date().toISOString().slice(0, 10);
  try { if (localStorage.getItem(k) === day) return; localStorage.setItem(k, day); } catch { }
  api.srvExec(t.id, `T=$HOME/.apex-trash; [ -f "$T/.index" ] || exit 0; lim=$(( $(date +%s) - ${days} * 86400 )); : > "$T/.i3"; while IFS="|" read -r id p; do ts=\${id%%_*}; if [ "$ts" -lt "$lim" ] 2>/dev/null; then rm -rf "$T/$id"; else printf '%s|%s\\n' "$id" "$p" >> "$T/.i3"; fi; done < "$T/.index"; mv "$T/.i3" "$T/.index"`).catch(() => { });
}

// после подключения: значок ОС, корзина, опыт
const _setStatus15 = setStatus;
setStatus = function (t, st) {
  const was = t.status;
  _setStatus15(t, st);
  if (st === 'on' && was !== 'on') {
    if (t.kind === 'ssh') setTimeout(() => { detectOs(t); trashClean(t); }, 1500);
    if (window.XP && t.session) XP.add('connect', t.session.id);
  }
};

// ================= панель «Избранное» слева =================
(function addFavPane() {
  const rail = $('#sideRail'); if (!rail || $('[data-pane="fav"]')) return;
  const btn = h('button', { class: 'rail', 'data-pane': 'fav', title: 'Избранное: любимые серверы и команды' }, h('span', { class: 'railemo' }, '♥'));
  rail.insertBefore(btn, rail.children[1]);
  btn.onclick = () => showPane('fav');
  $('#panes').append(h('div', { class: 'pane', id: 'pane-fav' }, h('div', { id: 'favBox' })));
})();
function renderFav() {
  const box = $('#favBox'); if (!box || !S || S.locked) return;
  box.innerHTML = '';
  const favs = S.sessions.filter(s => s.fav).sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }));
  box.append(h('div', { class: 'favhead' }, '★ Избранные серверы'));
  if (!favs.length) box.append(h('div', { class: 'hint small' }, 'Правый клик по сессии → «★ В избранное». Первые девять открываются по Ctrl+1…9.'));
  favs.forEach((s, i) => {
    const st = STATUS[s.id];
    box.append(h('div', { class: 'favrow', title: 'Двойной клик — подключиться', ondblclick: () => openSession(s), oncontextmenu: e => menu(e, [{ label: '🔗 Подключиться', fn: () => openSession(s) }, { label: '☆ Убрать из избранного', fn: async () => { S = await api.saveSession({ ...s, fav: false, password: null }); renderTree(); } }]) },
      h('span', { class: 'fdot ' + (typeof st === 'number' ? 'up' : st === false ? 'down' : '') }), iconEl(s.icon, sessIcon(s)), h('span', { class: 'fnm' }, s.name), osBadge(s), i < 9 ? h('kbd', {}, 'Ctrl+' + (i + 1)) : null,
      h('button', { class: 'btn mini', onclick: () => openSession(s) }, '▶')));
  });
  const macros = (set().macros || []).slice(0, 10);
  box.append(h('div', { class: 'favhead' }, '⌨ Быстрые команды'));
  if (!macros.length) box.append(h('div', { class: 'hint small' }, 'Добавьте команды во вкладке «Команды».'));
  macros.forEach(m => box.append(h('div', { class: 'favrow cmd', title: m.cmd, onclick: () => { const t = tabs.get(activeId); if (!t || !t.term || t.status !== 'on') return toast('Откройте подключённую вкладку'); api.write(t.id, m.cmd + '\r'); focusActive(); } }, h('span', { class: 'fnm' }, m.name), h('code', {}, m.cmd.slice(0, 28)))));
  const recent = (set().recent || []).map(id => S.sessions.find(s => s.id === id)).filter(Boolean).slice(0, 5);
  if (recent.length) { box.append(h('div', { class: 'favhead' }, '🕘 Недавние')); recent.forEach(s => box.append(h('div', { class: 'favrow', ondblclick: () => openSession(s) }, iconEl(s.icon, sessIcon(s)), h('span', { class: 'fnm' }, s.name), h('button', { class: 'btn mini', onclick: () => openSession(s) }, '▶')))); }
}

// ================= красная точка на значке программы, если сервер не отвечает =================
let badgeN = -1; const wasDown = new Set(), wasUp = new Set();
function badgeImg(n) {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  g.fillStyle = '#e5484d'; g.beginPath(); g.arc(16, 16, 15, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 20px Segoe UI, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n > 9 ? '9+' : String(n), 16, 17);
  return c.toDataURL();
}
const _applyDots15 = applyStatusDots;
applyStatusDots = function () {
  _applyDots15();
  if (!S || DETACH) return;
  const down = S.sessions.filter(s => STATUS[s.id] === false);
  const n = sub('misc').badge === false ? 0 : down.length;
  if (n !== badgeN) { badgeN = n; api.badge(n, n ? badgeImg(n) : ''); }
  // уведомление, когда избранный сервер перестал отвечать
  // уведомляем только когда сервер БЫЛ доступен и перестал отвечать (не при первом запуске)
  for (const s of down) if (!wasDown.has(s.id)) { wasDown.add(s.id); if (wasUp.has(s.id) && s.fav && sub('misc').downNotify !== false) { try { new Notification('APEX Term: сервер не отвечает', { body: s.name }); } catch { } api.flash(); } }
  for (const id of [...wasDown]) if (STATUS[id] !== false) wasDown.delete(id);
  for (const s of S.sessions) { if (typeof STATUS[s.id] === 'number') wasUp.add(s.id); else if (STATUS[s.id] === false) wasUp.delete(s.id); }
  renderFav();
};

// ================= вкладка в отдельном окне =================
async function detachTab(t) {
  const p = t.kind === 'local' ? { local: true, shell: t.shell || null, title: t.title } : t.session ? { sid: t.session.id, title: t.title } : t.quick ? { quick: t.quick, title: t.title } : null;
  if (!p) return toast('Эту вкладку нельзя перенести');
  if (t.status === 'on' && t.kind !== 'local' && !confirm(`Перенести «${t.title}» в отдельное окно?\nСессия переподключится в новом окне.`)) return;
  const r = await api.winDetach(p);
  if (r && r.ok) closeTab(t.id, true);
}
window.openDetached = async function () {
  const p = DETACH; if (!p) return;
  document.title = 'APEX Term — ' + (p.title || 'окно');
  if (p.local) return openLocalTab(p.shell);
  if (p.sid) { const s = S.sessions.find(x => x.id === p.sid); if (s) return openSession(s); return toast('Сессия не найдена'); }
  if (p.quick) return openSshTab({ quick: p.quick, title: p.title });
};
if (DETACH) { saveOpenSessions = () => { }; }
if (window.X14) {
  const _tabItems15 = X14.tabItems;
  X14.tabItems = (t, el) => [..._tabItems15(t, el), { label: '↗ Открыть в отдельном окне', fn: () => detachTab(t) }];
}

// ================= масштаб, стиль Windows 11, анимации =================
const _applyUI15 = applyUI;
applyUI = function () {
  _applyUI15();
  if (!S || S.locked) return;
  const ui = set().ui || {};
  document.documentElement.classList.toggle('mica', !!ui.mica);
  document.documentElement.classList.toggle('anim15', ui.anim !== false && sub('display').animations !== false);
  api.winLook().catch(() => { });
  if (window.T15) T15.applyBgAll();
  renderFav();
};

// ================= красивые подсказки на кнопках =================
(function tips() {
  const tip = h('div', { id: 'tip15' }); document.body.append(tip);
  let timer = null, cur = null;
  const hk = id => { try { const x = (typeof HKM !== 'undefined' && HKM) ? Object.entries(HKM).find(([, v]) => v === id) : null; return x ? x[0] : ''; } catch { return ''; } };
  const TBHK = { tbSession: 'newSession', tbSplit: 'split', tbMulti: 'multi', tbScreen: 'fullscreen', tbLock: 'lock', tbSettings: 'settings', tbLocal: 'local', tbTunnels: 'tunnels' };
  document.addEventListener('mouseover', e => {
    if (sub && S && sub('display').tips === false) return;
    const el = e.target.closest('#toolbar button, #sideRail .rail, .sftpbar button, #tabAdd, [data-tip]');
    if (el === cur) return; cur = el; clearTimeout(timer); tip.classList.remove('show');
    if (!el) return;
    const title = el.dataset.tipTitle || el.querySelector('span:not(.ico)')?.textContent || el.getAttribute('title') || '';
    const desc = el.dataset.tip || (el.getAttribute('title') && el.getAttribute('title') !== title ? el.getAttribute('title') : '') || el.dataset.desc || '';
    if (el.getAttribute('title')) { el.dataset.tipTitle = el.dataset.tipTitle || title; el.dataset.desc = el.dataset.desc || el.getAttribute('title'); el.removeAttribute('title'); }
    const key = el.id && TBHK[el.id] ? hk(TBHK[el.id]) : '';
    timer = setTimeout(() => {
      tip.innerHTML = '';
      tip.append(h('b', {}, el.dataset.tipTitle || title), (el.dataset.desc && el.dataset.desc !== (el.dataset.tipTitle || title)) || desc ? h('div', {}, el.dataset.desc || desc) : null, key ? h('kbd', {}, key) : null);
      const r = el.getBoundingClientRect();
      tip.classList.add('show');
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      let x = r.left + r.width / 2 - tw / 2, y = r.bottom + 8;
      if (y + th > innerHeight - 8) y = r.top - th - 8;
      x = Math.max(8, Math.min(innerWidth - tw - 8, x));
      if (el.closest('#sideRail')) { x = r.right + 8; y = r.top + r.height / 2 - th / 2; }
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    }, 450);
  });
  document.addEventListener('mousedown', () => { clearTimeout(timer); tip.classList.remove('show'); });
})();

// ================= все горячие клавиши в одном окне =================
window.openHotkeys = function () {
  const fixed = [['Ctrl+1…9', 'Избранные сессии'], ['Ctrl+F', 'Поиск в терминале'], ['Ctrl+Shift+C / V', 'Копировать / вставить в терминале'], ['Ctrl+колесо', 'Размер шрифта терминала'], ['Выделение', 'Копирует текст'], ['Правый клик', 'Вставить (Shift — меню)'], ['Двойной клик', 'Выделить слово, IP, путь или адрес целиком'], ['R / Enter / S', 'В остановленной сессии: переподключить / закрыть / сохранить вывод'], ['F2 / Delete / F5', 'Файлы: переименовать / удалить / обновить'], ['Backspace', 'Файлы: на папку выше']];
  const map = typeof hkMap === 'function' ? hkMap() : {};
  const rows = HK.map(([id, label, def]) => { const k = Object.entries(map).find(([, v]) => v === id); return [k ? k[0] : '—', label, k && k[0] !== def]; });
  toolDialog('⌨ Горячие клавиши',
    h('div', { class: 'hkall' },
      h('h4', {}, 'Можно поменять'), h('table', { class: 'p14t' }, ...rows.map(([k, l, ch]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, l), h('td', { class: 'dim small' }, ch ? 'изменено' : '')))),
      h('h4', {}, 'Постоянные'), h('table', { class: 'p14t' }, ...fixed.map(([k, l]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, l)))),
      h('div', { class: 'p14bar' }, h('span', { class: 'grow' }), h('button', { class: 'btn ok', onclick: () => { hideModal('#dlgTool'); openSettings('keys'); } }, '✎ Поменять сочетания…'))));
};
if (MENUS.help) MENUS.help = (orig => () => [{ label: '⌨ Все горячие клавиши', fn: openHotkeys }, { label: '🐞 Сообщить об ошибке…', fn: () => openReport() }, '-', ...orig()])(MENUS.help);

// ================= сейф: коды 2FA (TOTP) =================
let totpTimer = null;
async function totpRefresh(box) {
  if (!box.isConnected) { clearInterval(totpTimer); totpTimer = null; return; }
  const codes = await api.totpCodes().catch(() => ({}));
  box.querySelectorAll('[data-totp]').forEach(el => {
    const c = codes[el.dataset.totp]; if (!c) return;
    el.querySelector('.tcode').textContent = c.code.replace(/(\d{3})(\d{3})/, '$1 $2');
    const ring = el.querySelector('.tring'); ring.style.setProperty('--p', (c.left / (c.step || 30) * 100).toFixed(1)); ring.innerHTML = ''; ring.append(h('span', {}, String(c.left)));
    el.classList.toggle('soon', c.left <= 5);
  });
}
const _openVault15 = openVault;
openVault = async function () {
  await _openVault15();
  const box = $('#toolBody'); if (!box) return;
  const decorate = async () => {
    const list = await api.vaultList();
    box.querySelectorAll('.vlist:not([hidden]) .vrow').forEach(row => {
      if (row.dataset.t15) return;
      const v = list.find(x => x.id === row.dataset.vid); if (!v) return;
      row.dataset.t15 = '1';
      const acts = row.querySelector('.acts');
      if (v.hasTotp) {
        const el = h('div', { class: 'totp', 'data-totp': v.id, title: 'Код 2FA — клик, чтобы скопировать', onclick: () => { const c = el.querySelector('.tcode').textContent.replace(/\s/g, ''); api.clipWrite(c); toast('Код 2FA скопирован'); } }, h('span', { class: 'tcode' }, '··· ···'), h('span', { class: 'tring' }, ''));
        row.querySelector('.vmain').append(el);
      }
      acts.prepend(h('button', { class: 'btn mini', title: v.hasTotp ? 'Изменить или убрать 2FA' : 'Добавить код 2FA (Google Authenticator)', onclick: () => totpEdit(v, () => { box.innerHTML = ''; openVault(); }) }, v.hasTotp ? '🔢' : '＋2FA'));
    });
    if (box.querySelector('[data-totp]') && !totpTimer) { totpRefresh(box); totpTimer = setInterval(() => totpRefresh(box), 1000); }
  };
  new MutationObserver(() => decorate()).observe(box, { childList: true, subtree: true });
  decorate();
};
function totpEdit(v, after) {
  const inp = h('input', { placeholder: 'секрет (JBSW Y3DP …) или ссылка otpauth://…', class: 'rcinput', style: 'text-transform:none' });
  const err = h('div', { class: 'vaulterr' });
  const d = h('div', { class: 'modal show', style: 'z-index:70' }, h('div', { class: 'dlg', style: 'width:520px' },
    h('div', { class: 'dlgtitle' }, '🔢 Код 2FA для «' + (v.title || '') + '»'),
    h('div', { class: 'dlgbody' },
      h('p', { class: 'hint small left' }, 'Когда сайт или панель включает двухфакторную защиту, он показывает QR-код и рядом «секретный ключ» (или ссылку otpauth://). Вставьте его сюда — APEX Term будет показывать 6-значные коды, как Google Authenticator. Секрет хранится зашифрованным в сейфе.'),
      inp, err),
    h('div', { class: 'dlgfoot' },
      v.hasTotp ? h('button', { class: 'btn danger', onclick: async () => { if (!confirm('Убрать 2FA из этой записи?')) return; await api.totpSet(v.id, ''); d.remove(); toast('2FA убран'); after && after(); } }, 'Убрать 2FA') : null,
      h('span', { class: 'grow' }),
      h('button', { class: 'btn ok', onclick: async () => { const r = await api.totpSet(v.id, inp.value.trim()); if (!r.ok) return err.textContent = r.error; d.remove(); toast('🔢 Коды 2FA включены'); if (window.ach) try { ach('totp'); } catch { } after && after(); } }, '✔ Сохранить'),
      h('button', { class: 'btn', onclick: () => d.remove() }, 'Отмена'))));
  document.body.append(d); inp.focus();
}

// ================= синхронизация между компьютерами =================
api.onSyncAvailable(info => {
  if (DETACH || $('#syncBar')) return;
  const bar = h('div', { id: 'syncBar', class: 'syncbar' }, h('span', {}, `🔄 Есть изменения сессий с компьютера «${info.deviceName}» от ${new Date(info.at).toLocaleString()}.`),
    h('button', { class: 'btn ok mini', onclick: async () => { const r = await api.syncPull(); if (!r.ok) return toast(r.error, 6000); S = r.store; renderTree(); renderRecent(); bar.remove(); toast('✔ Сессии обновлены. Старые сохранены в резервной копии', 5000); } }, 'Загрузить'),
    h('button', { class: 'btn mini', onclick: async () => { await api.syncSkip(); bar.remove(); } }, 'Пропустить'));
  document.body.append(bar);
});
api.onSyncState(st => { if (st.error) toast('Синхронизация: ' + st.error, 6000); });
async function syncGroup() {
  const st = await api.syncGet();
  const dir = h('input', { value: st.dir || '', placeholder: 'папка в OneDrive / Яндекс Диске / Google Диске или на флешке', readonly: true });
  const pw = h('input', { type: 'password', placeholder: st.hasPw ? 'пароль задан — оставьте пустым, чтобы не менять' : 'пароль синхронизации (от 8 символов)' });
  const info = h('div', { class: 'dim small' }, st.on ? `✅ Включена · последняя выгрузка: ${st.last ? new Date(st.last).toLocaleString() : 'ещё не было'}` : 'Выключена');
  return G('🔄 Синхронизация сессий между компьютерами',
    Hint('Сессии, пароли, ключи, туннели и сейф сохраняются в один зашифрованный файл в выбранной папке. Если папка синхронизируется облаком (OneDrive, Яндекс Диск, Google Диск) — на другом ПК укажите ту же папку и тот же пароль. Пароль синхронизации хранится только на этом компьютере.'),
    h('label', { class: 'line wide' }, h('span', {}, 'Папка'), h('span', { class: 'pickrow' }, dir, h('button', { class: 'btn mini', type: 'button', onclick: async () => { const p = await api.syncPickDir(); if (p) dir.value = p; } }, '📁'))),
    h('label', { class: 'line' }, h('span', {}, 'Пароль'), pw), info,
    Row(Btn(st.on ? '💾 Сохранить' : '▶ Включить синхронизацию', async () => {
      const r = await api.syncSetup({ dir: dir.value, password: pw.value, on: true });
      if (!r.ok) return toast(r.error, 7000);
      if (r.other && confirm(`В папке уже есть сессии с компьютера «${r.other.deviceName}» (${new Date(r.other.at).toLocaleString()}).\nЗагрузить их на этот компьютер?\nТекущие сессии сохранятся в резервной копии.`)) { const p = await api.syncPull(); if (p.ok) { S = p.store; renderTree(); renderRecent(); } else toast(p.error, 6000); }
      toast('🔄 Синхронизация включена'); setTab('backup');
    }, 'ok'), st.on ? Btn('⇅ Выгрузить сейчас', async () => { const r = await api.syncNow(); toast(r.ok ? '✔ Выгружено' : r.error, 5000); setTab('backup'); }) : null, st.on ? Btn('Выключить', async () => { await api.syncOff(); toast('Синхронизация выключена'); setTab('backup'); }) : null));
}

// ================= отчёт об ошибке =================
window.openReport = async function () {
  const what = h('textarea', { rows: 4, placeholder: 'Что вы делали и что пошло не так? (необязательно)' });
  const out = h('textarea', { class: 'toolout', rows: 12, readonly: true });
  const build = async () => { const r = await api.reportBuild({ what: what.value }); out.value = r.text; };
  what.oninput = () => { clearTimeout(what._t); what._t = setTimeout(build, 400); };
  toolDialog('🐞 Отчёт об ошибке',
    h('p', { class: 'hint small left' }, 'Отчёт собирается автоматически: версия программы, Windows, настройки и журнал ошибок. IP-адреса, почта, пароли и имя пользователя Windows из него убираются. Посмотрите текст ниже перед отправкой.'),
    what, out,
    h('div', { class: 'p14bar' },
      h('button', { class: 'btn', onclick: () => { api.clipWrite(out.value); toast('Отчёт скопирован'); } }, '⎘ Копировать'),
      h('button', { class: 'btn', onclick: async () => { const r = await api.reportSave(out.value); if (r.ok) toast('Сохранено: ' + r.path, 5000); } }, '💾 Сохранить файл'),
      h('span', { class: 'grow' }),
      h('button', { class: 'btn ok', onclick: () => api.reportIssue(out.value) }, '🐙 Отправить на GitHub')));
  build();
};

// ================= панели сервера: Swap, имя и время =================
function openSwap() {
  panel('Swap — файл подкачки', 'mem', async (t, box, reload) => {
    busy(box);
    const r = await api.srvExec(t.id, "free -b | awk '/Mem:/{print \"M\",$2,$3} /Swap:/{print \"S\",$2,$3}'; swapon --show=NAME,TYPE,SIZE,USED --bytes --noheadings 2>/dev/null; echo SW=$(cat /proc/sys/vm/swappiness)");
    box.innerHTML = '';
    const lines = (r.out || '').trim().split('\n');
    const mem = (lines.find(l => l.startsWith('M ')) || 'M 0 0').split(' ').map(Number), sw = (lines.find(l => l.startsWith('S ')) || 'S 0 0').split(' ').map(Number);
    const sp = (lines.find(l => l.startsWith('SW=')) || 'SW=60').slice(3);
    const files = lines.filter(l => /^\//.test(l)).map(l => l.trim().split(/\s+/));
    const gb = b => (b / 2 ** 30).toFixed(1) + ' ГБ';
    box.append(h('div', { class: 'swapcards' },
      h('div', { class: 'swc' }, h('small', {}, 'Оперативная память'), h('b', {}, gb(mem[1])), h('div', { class: 'swbar' }, h('i', { style: `width:${mem[1] ? 100 * mem[2] / mem[1] : 0}%` })), h('span', { class: 'dim small' }, 'занято ' + gb(mem[2]))),
      h('div', { class: 'swc' }, h('small', {}, 'Swap'), h('b', {}, sw[1] ? gb(sw[1]) : 'нет'), h('div', { class: 'swbar' }, h('i', { style: `width:${sw[1] ? 100 * sw[2] / sw[1] : 0}%` })), h('span', { class: 'dim small' }, sw[1] ? 'занято ' + gb(sw[2]) : 'выключен'))));
    if (files.length) box.append(tbl(['Файл', 'Тип', 'Размер', 'Занято', ''], files.map(f => h('tr', {}, h('td', {}, f[0]), h('td', {}, f[1]), h('td', {}, gb(+f[2])), h('td', {}, gb(+f[3])),
      h('td', { class: 'acts' }, f[1] === 'file' ? btn('Удалить', async () => { if (!confirm(`Выключить и удалить ${f[0]}?`)) return; runInTerm(t, `${await sudoPrefix(t)}swapoff ${Qs(f[0])} && ${await sudoPrefix(t)}rm -f ${Qs(f[0])} && ${await sudoPrefix(t)}sed -i '\\#^${f[0]} #d' /etc/fstab && free -h`, 'Удаляю swap в терминале'); setTimeout(reload, 4000); }, 'danger') : null)))));
    const size = h('select', {}, [1, 2, 4, 8, 16].map(n => h('option', { value: n }, n + ' ГБ')));
    size.value = String(mem[1] < 2 * 2 ** 30 ? 2 : mem[1] < 8 * 2 ** 30 ? 4 : 8);
    const swp = h('input', { type: 'number', min: 0, max: 100, value: sp, style: 'width:70px' });
    box.append(h('fieldset', { class: 'sgroup' }, h('legend', {}, sw[1] ? 'Добавить ещё swap' : 'Создать swap-файл'),
      h('p', { class: 'hint small left' }, 'Swap — это «запасная память» на диске. Когда оперативной не хватает, сервер не убивает программы (ошибка «Killed»), а временно переносит данные на диск. Рекомендуем размер как у оперативной памяти, но не больше 8 ГБ.'),
      h('div', { class: 'p14form' }, h('label', {}, 'Размер', size), btn('✔ Создать', async () => {
        const sd = await sudoPrefix(t), n = size.value, f = files.some(x => x[0] === '/swapfile') ? `/swapfile${Date.now() % 1000}` : '/swapfile';
        runInTerm(t, `${sd}fallocate -l ${n}G ${f} || ${sd}dd if=/dev/zero of=${f} bs=1M count=${n * 1024}; ${sd}chmod 600 ${f} && ${sd}mkswap ${f} && ${sd}swapon ${f} && (grep -q '^${f} ' /etc/fstab || echo '${f} none swap sw 0 0' | ${sd}tee -a /etc/fstab) && free -h`, 'Создаю swap в терминале — это займёт до минуты');
        setTimeout(reload, 8000);
      }, 'ok')),
      h('div', { class: 'p14form' }, h('label', {}, 'Swappiness (0–100)', swp), btn('Применить', async () => {
        const v = Math.max(0, Math.min(100, parseInt(swp.value, 10) || 0)), sd = await sudoPrefix(t);
        const w = await api.srvExec(t.id, `${sd}sysctl -w vm.swappiness=${v} && (${sd}sed -i '/^vm.swappiness/d' /etc/sysctl.conf; echo 'vm.swappiness=${v}' | ${sd}tee -a /etc/sysctl.conf >/dev/null)`);
        toast(w.code === 0 ? `Swappiness = ${v}` : (w.err || w.out || 'Не получилось').trim(), 5000);
      }), h('span', { class: 'dim small' }, 'меньше — реже использовать swap (для серверов обычно 10–30)'))));
  });
}
function openHostTime() {
  panel('Имя сервера, часовой пояс и время', 'clock', async (t, box, reload) => {
    busy(box);
    const r = await api.srvExec(t.id, "echo H=$(hostname); echo Z=$(timedatectl show -p Timezone --value 2>/dev/null || cat /etc/timezone 2>/dev/null); echo T=$(date '+%d.%m.%Y %H:%M:%S'); echo N=$(timedatectl show -p NTPSynchronized --value 2>/dev/null); echo L=$(locale 2>/dev/null | sed -n 's/^LANG=//p')");
    const kv = Object.fromEntries((r.out || '').split('\n').filter(l => /^[A-Z]=/.test(l)).map(l => [l[0], l.slice(2).trim()]));
    box.innerHTML = '';
    const host = h('input', { value: kv.H || '', placeholder: 'например: node-de-1' });
    const zones = ['Europe/Moscow', 'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Novosibirsk', 'Asia/Krasnoyarsk', 'Asia/Irkutsk', 'Asia/Yakutsk', 'Asia/Vladivostok', 'Asia/Magadan', 'Asia/Kamchatka', 'Europe/Kaliningrad', 'Europe/Samara', 'Europe/Kiev', 'Europe/Minsk', 'Asia/Almaty', 'Asia/Tashkent', 'Europe/Berlin', 'Europe/Amsterdam', 'Europe/Helsinki', 'Europe/Stockholm', 'Europe/London', 'America/New_York', 'UTC'];
    const tz = h('select', {}, [...new Set([kv.Z, ...zones].filter(Boolean))].map(z => h('option', { value: z }, z)));
    tz.value = kv.Z || 'UTC';
    box.append(h('div', { class: 'swapcards' },
      h('div', { class: 'swc' }, h('small', {}, 'Имя сервера'), h('b', {}, kv.H || '—')),
      h('div', { class: 'swc' }, h('small', {}, 'Время на сервере'), h('b', {}, kv.T || '—'), h('span', { class: 'dim small' }, kv.N === 'yes' ? '✅ сверяется с интернетом (NTP)' : kv.N === 'no' ? '⚠ не сверяется (NTP выключен)' : '')),
      h('div', { class: 'swc' }, h('small', {}, 'Часовой пояс'), h('b', {}, kv.Z || '—'), h('span', { class: 'dim small' }, kv.L ? 'язык: ' + kv.L : ''))));
    box.append(h('fieldset', { class: 'sgroup' }, h('legend', {}, 'Изменить'),
      h('div', { class: 'p14form' }, h('label', {}, 'Имя сервера', host), btn('✔ Сменить имя', async () => {
        const n = host.value.trim(); if (!/^[a-zA-Z0-9][a-zA-Z0-9.-]{0,62}$/.test(n)) return toast('Имя: латинские буквы, цифры, точка и дефис');
        const sd = await sudoPrefix(t);
        const w = await api.srvExec(t.id, `${sd}hostnamectl set-hostname ${Qs(n)} 2>/dev/null || { echo ${Qs(n)} | ${sd}tee /etc/hostname >/dev/null && ${sd}hostname ${Qs(n)}; }; ${sd}sed -i 's/^\\(127\\.0\\.1\\.1\\s\\+\\).*/\\1${n}/' /etc/hosts; grep -q '^127.0.1.1' /etc/hosts || echo '127.0.1.1 ${n}' | ${sd}tee -a /etc/hosts >/dev/null; hostname`);
        toast(w.code === 0 ? 'Имя сервера: ' + (w.out || n).trim() + ' (в приглашении терминала обновится после переподключения)' : (w.err || 'Не получилось'), 6000); reload();
      })),
      h('div', { class: 'p14form' }, h('label', {}, 'Часовой пояс', tz), btn('✔ Применить', async () => {
        const sd = await sudoPrefix(t);
        const w = await api.srvExec(t.id, `${sd}timedatectl set-timezone ${Qs(tz.value)} 2>/dev/null || ${sd}ln -sf ${Qs('/usr/share/zoneinfo/' + tz.value)} /etc/localtime; date`);
        toast(w.code === 0 ? 'Часовой пояс изменён: ' + (w.out || '').trim() : (w.err || 'Не получилось'), 6000); reload();
      }), btn('🕑 Включить сверку времени (NTP)', async () => { const sd = await sudoPrefix(t); const w = await api.srvExec(t.id, `${sd}timedatectl set-ntp true`); toast(w.code === 0 ? 'NTP включён' : (w.err || 'Не получилось'), 5000); reload(); }))));
  });
}
// скачать файл по ссылке прямо на сервер
async function wgetToServer(t, dir) {
  const url = await prompt2('Скачать по ссылке на сервер', `Ссылка на файл (скачается в ${dir}):`, 'https://');
  if (!url || !/^(https?|ftp):\/\/\S+$/i.test(url.trim())) { if (url) toast('Нужна ссылка, начинающаяся с http://, https:// или ftp://'); return; }
  const name = decodeURIComponent((url.split('?')[0].split('/').pop() || 'download').replace(/[^\w.@+-]/g, '_')) || 'download';
  runInTerm(t, `cd ${Qs(dir)} && (command -v wget >/dev/null && wget -c --show-progress -O ${Qs(name)} ${Qs(url.trim())} || curl -fL -C - -o ${Qs(name)} ${Qs(url.trim())}) && ls -lh ${Qs(name)}`, '⬇ Скачивание идёт в терминале');
}
if (window.X14) {
  const _fi15 = X14.fileItems;
  X14.fileItems = (t, f) => { const it = _fi15(t, f); if (canExec(t)) it.push({ label: '🌐 Скачать по ссылке сюда…', fn: () => wgetToServer(t, f.dir ? f.full : t.sftpPath) }); return it; };
}
// добавить панели в «Инструменты»
const _extra15 = window.EXTRA_TOOL_GROUPS;
window.EXTRA_TOOL_GROUPS = () => { const g = _extra15(); const s = g.find(x => /Панели сервера/.test(x[0])); if (s) s[1].push(['mem', 'Swap (файл подкачки)', openSwap], ['clock', 'Имя сервера и часовой пояс', openHostTime]); return g; };

// ================= RDP прямо во вкладке =================
const _openSession15 = openSession;
openSession = function (s, ...rest) {
  if (s && s.type === 'rdp' && sub('misc').rdpTab !== false && /Windows/.test(navigator.userAgent)) return openRdpTab(s);
  return _openSession15(s, ...rest);
};
function openRdpTab(s) {
  const id = TABP + (++tabSeq);
  const t = { id, session: s, title: s.name || s.host, kind: 'rdp', status: 'wait' };
  const area = h('div', { class: 'rdparea' });
  const state = h('div', { class: 'rdpstate' }, h('div', { class: 'rdpico' }, '🖥'), h('b', {}, 'Подключаюсь к удалённому рабочему столу…'), h('div', { class: 'dim small' }, 'Окно Windows «Подключение к удалённому рабочему столу» встроится в эту вкладку.'));
  const bar = h('div', { class: 'rdpbar' },
    h('button', { class: 'btn mini', onclick: () => { api.rdpClose(id); setTimeout(() => start(), 600); } }, '⟳ Переподключить'),
    h('button', { class: 'btn mini', onclick: () => { api.rdpClose(id); api.rdp(s.id); closeTab(id, true); } }, '↗ Отдельным окном'),
    h('span', { class: 'grow' }), h('span', { class: 'dim small' }, 'Пароль сессии передаётся Windows только на время входа'));
  const view = h('div', { class: 'view rdpview', id: 'view-' + id }, bar, area, state);
  $('#views').append(view); t.view = view; tabs.set(id, t);
  makeTabEl(t, 'rdp'); activate(id);
  const rect = () => { const r = area.getBoundingClientRect(), k = devicePixelRatio || 1; return { x: r.left * k, y: r.top * k, width: r.width * k, height: r.height * k }; };
  let lastKey = '';
  const place = () => {
    if (!tabs.has(id)) return;
    const vis = view.classList.contains('active') && !$('.modal.show') && !$('#lock.show') && !($('#ctx') && $('#ctx').offsetParent);
    const r = rect(), key = vis + ':' + [r.x, r.y, r.width, r.height].map(Math.round).join(',');
    if (key === lastKey) return; lastKey = key; api.rdpPlace(id, r, vis);
  };
  t.place = place;
  async function start() {
    setStatus(t, 'wait'); state.hidden = false;
    const r = await api.rdpTab(id, s.id, rect());
    if (!r.ok) { state.querySelector('b').textContent = r.error; setStatus(t, 'off'); return; }
    setStatus(t, 'on');
    if (r.embedded) { state.hidden = true; place(); }
    else { state.querySelector('b').textContent = 'Удалённый рабочий стол открыт в отдельном окне'; state.querySelector('.dim').textContent = 'Встроить окно не получилось — работайте в нём как обычно. Закроете окно — вкладка покажет, что сессия завершена.'; }
  }
  start();
  new ResizeObserver(place).observe(area);
  return t;
}
api.onRdpClosed(id => { const t = tabs.get(id); if (!t) return; setStatus(t, 'off'); const st = t.view.querySelector('.rdpstate'); st.hidden = false; st.querySelector('b').textContent = 'Сессия удалённого рабочего стола завершена'; st.querySelector('.dim').textContent = 'Нажмите «⟳ Переподключить» или закройте вкладку.'; });
// прятать встроенное окно, когда вкладка не видна или открыт диалог
const _activate15 = activate;
activate = function (id) { _activate15(id); for (const t of tabs.values()) if (t.place) t.place(); };
let rdpRaf = 0;
new MutationObserver(() => { if (rdpRaf || ![...tabs.values()].some(t => t.place)) return; rdpRaf = requestAnimationFrame(() => { rdpRaf = 0; for (const t of tabs.values()) if (t.place) t.place(); }); }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['class'], childList: true });
const _reconnect15 = reconnect;
reconnect = function (id) { const t = tabs.get(id); if (t && t.kind === 'rdp') { api.rdpClose(id); const s = t.session; closeTab(id, true); return setTimeout(() => openRdpTab(s), 700); } return _reconnect15(id); };
const _closeTab15 = closeTab;
closeTab = function (id, silent) { const t = tabs.get(id); if (t && t.kind === 'rdp') api.rdpClose(id); return _closeTab15(id, silent); };

// ================= настройки 1.5 =================
Object.assign(DEF, {
  'term.gpu': true, 'term.explainErrors': true, 'term.hlExtra': true, 'term.cmdTimer': true, 'term.timerMin': 10, 'term.smartSelect': true, 'term.bgImage': '', 'term.bgOpacity': 0.25,
  'security.vaultIdle': 0, 'ui.zoom': 100, 'ui.mica': false, 'ui.anim': true, 'display.osBadges': true, 'display.tips': true, 'display.events': true, 'display.level': true,
  'misc.badge': true, 'misc.downNotify': true, 'misc.rdpTab': true, 'ssh.trashDays': 30
});
const _bTerm15 = BUILD.terminal;
BUILD.terminal = async function () {
  const base = await _bTerm15.call(this);
  return [...base,
    G('✨ Умный терминал (1.5)',
      Row(F('check', 'term.explainErrors', 'Подсказывать, что значит ошибка (💡 справа внизу)'), F('check', 'term.hlExtra', 'Подсвечивать IP-адреса и пути')),
      Row(F('check', 'term.cmdTimer', 'Таймер команд и уведомление о завершении долгой команды'), F('number', 'term.timerMin', 'Уведомлять, если команда дольше (сек)', { min: 3, max: 3600 })),
      Row(F('check', 'term.smartSelect', 'Двойной клик выделяет IP, путь, адрес и user@host целиком'), F('check', 'term.gpu', 'Быстрая отрисовка через видеокарту (WebGL)')),
      Hint('Файлы можно перетаскивать прямо в окно терминала — они загрузятся в текущую папку на сервере. Для 100 000 строк истории без тормозов оставьте отрисовку через видеокарту включённой.')),
    G('🖼 Картинка на фоне терминала',
      F('file', 'term.bgImage', 'Картинка', { filters: [{ name: 'Картинки', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }] }),
      F('range', 'term.bgOpacity', 'Яркость картинки', { min: 0.05, max: 0.8, step: 0.05, fmt: v => Math.round(v * 100) + '%' }),
      Hint('Оставьте поле пустым, чтобы убрать картинку. Чем ниже яркость, тем лучше читается текст.'))];
};
const _bDisplay15 = BUILD.display;
BUILD.display = async function () {
  const base = await _bDisplay15.call(this);
  const look = await api.winLook().catch(() => ({}));
  return [...base,
    G('🔍 Масштаб и стиль окна (1.5)',
      F('select', 'ui.zoom', 'Масштаб интерфейса', { num: true, options: [80, 90, 100, 110, 125, 150, 175, 200].map(v => [String(v), v + '%' + (v === 100 ? ' (обычный)' : v >= 150 ? ' — для 4K и плохого зрения' : '')]) }),
      Row(F('check', 'ui.mica', 'Стиль Windows 11: полупрозрачный фон окна (Mica)'), F('check', 'ui.anim', 'Плавные анимации окон, меню и вкладок')),
      look.mica === false ? Hint('Полупрозрачный фон Mica работает только в Windows 11.') : null,
      Row(F('check', 'display.osBadges', 'Значок системы сервера (Ubuntu, Debian…) в списке'), F('check', 'display.tips', 'Подсказки при наведении на кнопки')),
      Row(F('check', 'display.events', 'Праздники и сезонные события (снег на Новый год и др.)'), F('check', 'display.level', 'Показывать мой уровень в строке состояния')))];
};
const _bMisc15 = BUILD.misc;
BUILD.misc = async function () {
  const base = await _bMisc15.call(this);
  return [...base,
    G('🔔 Значок и уведомления (1.5)',
      Row(F('check', 'misc.badge', 'Красная точка на значке программы, если сервер не отвечает'), F('check', 'misc.downNotify', 'Уведомление Windows, если избранный сервер упал')),
      F('check', 'misc.rdpTab', 'RDP открывать во вкладке APEX Term (иначе — отдельным окном)'),
      F('select', 'ssh.trashDays', 'Корзина на сервере: удалять файлы старше', { num: true, options: [['0', 'никогда'], ['7', '7 дней'], ['14', '14 дней'], ['30', '30 дней'], ['90', '90 дней']] }))];
};
const _bSec15 = BUILD.security;
BUILD.security = async function () {
  const base = await _bSec15.call(this);
  return [...base, G('⏲ Автозакрытие сейфа',
    F('select', 'security.vaultIdle', 'Закрывать сейф, если нет подключений', { num: true, options: [['0', 'не закрывать'], ['5', 'через 5 минут'], ['15', 'через 15 минут'], ['30', 'через 30 минут'], ['60', 'через 1 час'], ['240', 'через 4 часа']] }),
    Hint('Когда открытых подключений нет дольше выбранного времени, сейф закрывается сам: IP, логины и пароли снова скрыты, при следующем подключении программа спросит пароль сейфа.'))];
};
const _bBackup15 = BUILD.backup;
BUILD.backup = async function () {
  const base = await _bBackup15.call(this);
  return [await syncGroup(), ...base, G('🐞 Сообщить об ошибке', Hint('Соберёт отчёт без паролей и IP-адресов: можно скопировать, сохранить или сразу открыть страницу на GitHub.'), Row(Btn('🐞 Создать отчёт…', () => { hideModal('#dlgSettings'); openReport(); })))];
};

// запуск отдельного окна
window.addEventListener('load', () => { if (DETACH) { const w = setInterval(() => { if (S && !S.locked) { clearInterval(w); openDetached(); } }, 200); } });
