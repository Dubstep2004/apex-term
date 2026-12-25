// APEX Term 1.5 — терминал: быстрая отрисовка (видеокарта), объяснение ошибок, подсветка IP и путей,
// файл перетаскиванием в терминал, таймер долгих команд, умный двойной клик, экономия памяти.
'use strict';

const T15 = {};
const tcfg = () => sub('term');

// ---------- быстрая отрисовка через видеокарту (WebGL) и экономия памяти ----------
function gpuOn(t) {
  if (!t.term || t.gl || tcfg().gpu === false || !window.WebglAddon) return;
  try {
    const gl = new WebglAddon.WebglAddon();
    gl.onContextLoss(() => { try { gl.dispose(); } catch { } t.gl = null; });
    t.term.loadAddon(gl); t.gl = gl;
  } catch { t.gl = null; }
}
function gpuOff(t) { if (t.gl) { try { t.gl.dispose(); } catch { } t.gl = null; } }
// скрытая больше 3 минут вкладка отдаёт память видеокарты; при показе всё возвращается
setInterval(() => {
  const now = Date.now();
  for (const t of tabs.values()) {
    if (!t.term) continue;
    const vis = t.view && t.view.classList.contains('active');
    if (vis) { t.seen = now; if (!t.gl) gpuOn(t); }
    else if (t.gl && now - (t.seen || now) > 180000) gpuOff(t);
  }
}, 20000);

// ---------- объяснение ошибок ----------
function errChip(t, info) {
  if (!t.wrap || tcfg().explainErrors === false) return;
  const now = Date.now();
  if (t.errAt && now - t.errAt < 8000 && t.errTitle === info.title) return;
  t.errAt = now; t.errTitle = info.title;
  let chip = t.wrap.querySelector('.errchip');
  if (!chip) { chip = h('button', { class: 'errchip', type: 'button' }); t.wrap.append(chip); }
  chip.innerHTML = '';
  chip.append(h('span', { class: 'eci' }, '💡'), h('span', {}, info.title), h('small', {}, ' — что это?'), h('span', { class: 'ecx', title: 'Скрыть', onclick: e => { e.stopPropagation(); chip.remove(); } }, '✕'));
  chip.onclick = () => { showErrorHelp(t, info); chip.remove(); };
  chip.classList.remove('show'); void chip.offsetWidth; chip.classList.add('show');
  clearTimeout(t.errTimer); t.errTimer = setTimeout(() => chip.remove(), 20000);
}
function showErrorHelp(t, info) {
  toolDialog('💡 ' + info.title,
    h('div', { class: 'errhelp' },
      h('div', { class: 'ehq' }, h('small', {}, 'Сообщение'), h('code', {}, info.match)),
      h('h4', {}, 'Что это значит'), h('p', {}, info.what),
      h('h4', {}, 'Что сделать'), h('p', {}, info.fix),
      info.cmd && t ? h('div', { class: 'p14bar' }, h('code', { class: 'grow' }, info.cmd),
        h('button', { class: 'btn ok', onclick: () => { hideModal('#dlgTool'); api.write(t.id, info.cmd); focusActive(); toast('Команда вставлена — нажмите Enter, чтобы выполнить', 4000); } }, '↵ Вставить в терминал')) : null,
      h('p', { class: 'hint small left' }, 'Объяснения работают без интернета. Выделите текст ошибки в терминале → правый клик → «Что это за ошибка?»')));
}
T15.explainSelection = t => {
  const sel = t && t.term && t.term.hasSelection() ? t.term.getSelection() : '';
  const info = L15.explainError(sel);
  if (info) showErrorHelp(t, info); else toast('Не знаю эту ошибку. Попробуйте «Объяснить команду» или поищите текст ошибки в интернете', 5000);
};

// ---------- подсветка: ключевые слова (было) + IP и пути ----------
const _hl15 = highlightKeywords;
highlightKeywords = function (t, d) {
  let out = _hl15(t, d);
  try {
    if (t && t.term && tcfg().highlight !== false && tcfg().hlExtra !== false && t.kind !== 'browser' && t.term.buffer.active.type === 'normal') out = L15.colorize(out, {}, t.hlState || (t.hlState = {}));
  } catch { }
  return out;
};

// ---------- данные из терминала: ошибки и конец долгих команд ----------
api.onData((id, d) => {
  const t = tabs.get(id); if (!t || !t.term) return;
  // ищем ошибки только в свежем выводе, не в том, что печатает сам пользователь
  if (t.cmdStart && d.length < 20000) { const info = L15.explainError(d); if (info) errChip(t, info); }
  t.lastData = Date.now();
  if (t.cmdStart) { try { if (t.term.buffer.active.type === 'alternate') t.usedAlt = true; } catch { } clearTimeout(t.promptTimer); t.promptTimer = setTimeout(() => checkPrompt(t), 350); }
});
function lineAtCursor(t) { try { const b = t.term.buffer.active; const l = b.getLine(b.baseY + b.cursorY); return l ? l.translateToString(true) : ''; } catch { return ''; } }
const PROMPT_RE = /(?:[$#%>❯➜]|\]\$|\]#)\s?$/;
function fmtDur15(ms) { const s = Math.round(ms / 1000); return s < 60 ? `${s} с` : s < 3600 ? `${Math.floor(s / 60)} мин ${s % 60} с` : `${Math.floor(s / 3600)} ч ${Math.floor(s % 3600 / 60)} мин`; }
// 1.5.50: программа ждёт ввода (меню скрипта, «[Y/n]», «Пароль:») — это уже не «выполняется»
const WAIT_RE = /(?:[$#%>❯➜:?»]|\]\$|\]#|\[[YyNn]\/[YyNn]\]|\([YyNn]\/[YyNn]\))\s?$/;
function checkPrompt(t, loose) {
  if (!t.cmdStart) return;
  if (!(loose ? WAIT_RE : PROMPT_RE).test(lineAtCursor(t))) return;
  const ms = Date.now() - t.cmdStart; const cmd = t.cmdText || 'команда';
  t.cmdStart = 0; timerBadge(t, 0);
  const min = (tcfg().timerMin || 10) * 1000;
  const interactive = t.usedAlt || /^(?:sudo\s+)?(?:ssh|su|bash|sh|zsh|mysql|psql|python3?|node|irb|mongo|redis-cli|sqlite3|docker\s+(?:exec|run|attach)|kubectl\s+exec|tmux|screen|less|more|man|top|htop|watch|tail\s+-f|journalctl\s+-f)\b/.test(cmd);
  t.usedAlt = false;
  if (tcfg().cmdTimer !== false && ms >= min && !interactive) {
    const msg = `«${cmd.slice(0, 40)}» выполнилась за ${fmtDur15(ms)}`;
    toast('⏱ ' + msg, 6000);
    if (document.hidden || !document.hasFocus() || activeId !== t.id) {
      try { new Notification('APEX Term — ' + t.title, { body: msg, silent: false }).onclick = () => { window.focus(); activate(t.id); }; } catch { }
      api.flash();
    }
  }
}
function timerBadge(t, on) {
  if (!t.wrap) return;
  let b = t.wrap.querySelector('.cmdtimer');
  clearInterval(t.timerTick);
  if (!on) { if (b) b.remove(); return; }
  if (!b) { b = h('div', { class: 'cmdtimer', title: 'Сколько выполняется команда. Клик — скрыть' }); t.wrap.append(b); }
  b.onclick = () => { t.cmdStart = 0; timerBadge(t, 0); };
  const upd = () => {
    // вкладка отключилась — команды больше нет
    if (t.status && t.status !== 'on' && t.status !== 'wait') { t.cmdStart = 0; return timerBadge(t, 0); }
    // вывода нет 2 секунды, а курсор на приглашении или на вопросе — команда закончилась или ждёт ответа
    if (t.cmdStart && Date.now() - (t.lastData || 0) > 2000) { checkPrompt(t, true); if (!t.cmdStart) return; }
    const ms = Date.now() - (t.cmdStart || Date.now()); b.textContent = '⏱ ' + fmtDur15(ms); b.hidden = ms < 3000;
  };
  upd(); t.timerTick = setInterval(upd, 1000);
}
function onUserInput(t, d) {
  if (d === '\r' && t.status === 'on') {
    const line = lineAtCursor(t).replace(/^.*?(?:[$#%>❯➜]|\]\$|\]#)\s/, '').trim();
    if (!line) return;
    if (/^(?:clear|reset|exit|logout|cls)\b/.test(line)) { t.cmdStart = 0; timerBadge(t, 0); return; }
    t.cmdStart = Date.now(); t.cmdText = line; t.usedAlt = false;
    if (tcfg().cmdTimer !== false) timerBadge(t, 1);
    if (window.XP) XP.add('cmd');
  } else if (d === '\x03') { t.cmdStart = 0; timerBadge(t, 0); }
}

// ---------- перетаскивание файлов в терминал ----------
function setupDrop(t) {
  const w = t.wrap; if (!w || w._drop) return; w._drop = true;
  const zone = h('div', { class: 'dropzone' }, h('div', {}, h('b', {}, '⬆ Отпустите, чтобы загрузить'), h('div', { class: 'dz2' }, '')));
  w.append(zone);
  let depth = 0;
  w.addEventListener('dragenter', e => { if (!e.dataTransfer.types.includes('Files')) return; depth++; zone.querySelector('.dz2').textContent = t.kind === 'local' ? 'путь к файлу вставится в командную строку' : 'в текущую папку терминала на сервере'; zone.classList.add('show'); });
  w.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; zone.classList.remove('show'); } });
  w.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
  w.addEventListener('drop', async e => {
    e.preventDefault(); depth = 0; zone.classList.remove('show');
    const paths = [...e.dataTransfer.files].map(f => api.pathForFile(f)).filter(Boolean);
    if (!paths.length) return;
    if (t.kind === 'local') { t.term.paste(paths.map(p => /[\s'"&()]/.test(p) ? `"${p}"` : p).join(' ')); return; }
    if (t.kind !== 'ssh' || t.status !== 'on') return toast('Загрузка файлов работает в подключённой SSH-вкладке');
    let dir = null; try { dir = await api.cwd(t.id); } catch { }
    dir = dir || t.sftpPath || '.';
    toast(`⬆ Загружаю ${paths.length} файл(ов) в ${dir}…`, 3000);
    const r = await api.sftpUpload(t.id, dir, paths);
    if (r.ok) { toast(`✔ Загружено в ${dir}: ${paths.length}`, 4000); if ($('#pane-sftp').classList.contains('active') && activeId === t.id) sftpLoad(t, dir); } else toast(r.error || 'Не удалось загрузить', 6000);
  });
}

// ---------- умный двойной клик ----------
function setupDblClick(t) {
  const term = t.term; if (!term || t._dbl) return; t._dbl = true;
  t.wrap.addEventListener('dblclick', () => {
    if (tcfg().smartSelect === false) return;
    setTimeout(() => {
      try {
        const p = term.getSelectionPosition(); if (!p) return;
        const b = term.buffer.active, y = p.start.y, line = b.getLine(y); if (!line) return;
        const txt = line.translateToString(false);
        const tok = L15.tokenAt(txt, p.start.x);
        if (tok && tok.text.length > (term.getSelection() || '').length) term.select(tok.start, y, tok.text.length);
      } catch { }
    }, 0);
  });
}

// ---------- подключение к каждой новой вкладке ----------
const _openSshTab15 = openSshTab;
openSshTab = function (o) {
  const t = _openSshTab15(o);
  try {
    if (t && t.term) {
      gpuOn(t); t.seen = Date.now();
      t.term.onData(d => onUserInput(t, d));
      setupDrop(t); setupDblClick(t);
      termBg(t);
    }
  } catch (e) { console.error(e); }
  return t;
};
// пункт «Что это за ошибка?» в меню терминала
if (window.X14) { const _ti = X14.termItems; X14.termItems = t => [..._ti(t), { label: '💡 Что это за ошибка?', fn: () => T15.explainSelection(t) }]; }

// ---------- картинка на фоне терминала ----------
function termBg(t) {
  const c = tcfg(); if (!t.wrap) return;
  const img = c.bgImage || '';
  t.wrap.classList.toggle('hasbg', !!img);
  if (!img) { t.wrap.style.removeProperty('--tbg'); return; }
  t.wrap.style.setProperty('--tbg', `url("${'file:///' + img.replace(/\\/g, '/').replace(/^\/+/, '').replace(/"/g, '%22').replace(/ /g, '%20')}")`);
  t.wrap.style.setProperty('--tbgo', String(c.bgOpacity != null ? c.bgOpacity : 0.25));
  try { t.term.options.allowTransparency = true; const th = { ...t.term.options.theme }; th.background = 'rgba(0,0,0,0)'; t.term.options.theme = th; } catch { }
}
T15.applyBgAll = () => { for (const t of tabs.values()) if (t.term) { if (!tcfg().bgImage) { try { t.term.options.allowTransparency = false; t.term.options.theme = termTheme(t.session); } catch { } } termBg(t); } };
window.T15 = T15;
