// Инструменты (Система, Сеть, Офис, Игры), библиотека быстрых команд, игры
'use strict';

// ---------- панель «Инструменты» слева ----------
function activeServerTab() { const t = tabs.get(activeId); return t && t.kind === 'ssh' && t.status === 'on' ? t : null; }
function runOnServer(cmd, label) {
  const t = activeServerTab();
  if (!t) return toast('Откройте SSH-вкладку сервера');
  api.write(t.id, cmd + '\r'); focusActive();
  if (label) toast(label);
}
const TOOL_GROUPS = () => [
  ['Сервер (в активной вкладке)', [
    ['servers', 'Процессы (top по CPU)', () => runOnServer('ps aux --sort=-%cpu | head -25')],
    ['ram', 'Память по процессам', () => runOnServer('ps aux --sort=-%mem | head -20')],
    ['cpu', 'Железо сервера', () => runOnServer('lscpu | head -20; echo; free -h; echo; lsblk')],
    ['disk', 'Что занимает место', () => runOnServer('du -xh / --max-depth=2 2>/dev/null | sort -rh | head -25')],
    ['tunnel', 'Открытые порты', () => runOnServer('ss -tulpn')],
    ['news', 'Журнал системы (ошибки)', () => runOnServer('journalctl -p err -n 50 --no-pager')],
    ['key', 'Входить без пароля (ключ)', () => { const t = activeServerTab(); if (!t || !t.session) return toast('Откройте SSH-вкладку сохранённой сессии'); installKeyFor(t.session); }]
  ]],
  ['Сеть', [
    ['globe', 'Пинг', () => netTool('ping')],
    ['tunnel', 'Трассировка', () => netTool('trace')],
    ['servers', 'DNS-запрос', () => netTool('dns')],
    ['view', 'Сканер портов', () => netTool('scan')],
    ['user', 'Мой IP-адрес', async () => toast('Ваш внешний IP: ' + await api.toolMyIp(), 6000)],
    ['tunnel', 'SSH-туннели', () => openTunnels()],
    ['key', 'Проверка порта', () => toolPort()]
  ]],
  ['Офис', [
    ['news', 'Текстовый редактор', openLocalEditor],
    ['versions', 'Сравнение текстов (diff)', () => openDiff()],
    ['macros', 'Заметки', openNotes],
    ['key', 'Генератор SSH-ключей', () => toolKeygen()],
    ['lock', 'Генератор паролей', () => toolPassgen()]
  ]],
  ['Windows', [
    ['local', 'PowerShell (админ)', () => sysTool('psadmin')],
    ['local', 'Командная строка (админ)', () => sysTool('cmdadmin')],
    ['cpu', 'Диспетчер задач', () => sysTool('taskmgr')],
    ['settings', 'Службы Windows', () => sysTool('services')],
    ['globe', 'Сетевые подключения', () => sysTool('ncpa')],
    ['lock', 'Брандмауэр', () => sysTool('firewall')],
    ['news', 'Файл hosts', () => sysTool('hosts')],
    ['view', 'Сведения о системе', () => sysTool('sysinfo')]
  ]],
  ['Игры', [
    ['games', 'Сапёр', () => openGame('mines')],
    ['games', '2048', () => openGame('2048')],
    ['games', 'Змейка', () => openGame('snake')],
    ['games', 'Судоку', () => openGame('sudoku')],
    ['games', 'Тетрис', () => openGame('tetris')],
    ['games', 'Крестики-нолики', () => openGame('ttt')],
    ['games', 'Найди пару', () => openGame('memory')]
  ]],
  ...(window.EXTRA_TOOL_GROUPS ? EXTRA_TOOL_GROUPS() : [])
];
async function sysTool(w) { const r = await api.toolSystem(w); if (!r.ok) toast(r.error); }
function renderToolsTree() {
  const box = $('#toolsTree'); box.innerHTML = '';
  for (const [title, items] of TOOL_GROUPS()) {
    box.append(h('div', { class: 'tgroup' }, title));
    for (const [icon, label, fn] of items) box.append(h('div', { class: 'titem', onclick: fn }, ico(icon), h('span', {}, label)));
  }
}
renderToolsTree();
// добавить пункты в меню «Инструменты» на панели
const _TOOLS = TOOLS;
TOOLS = () => [..._TOOLS(), '-', { label: '🌐 Пинг / трассировка / DNS / порты', fn: () => netTool('ping') }, { label: '📝 Текстовый редактор', fn: openLocalEditor }, { label: '⇄ Сравнение текстов', fn: () => openDiff() }, { label: '🎮 Игры', fn: () => openGame('mines') }];
$('#tbGames').onclick = e => popup(e.currentTarget, [['mines', '💣 Сапёр'], ['2048', '🔢 2048'], ['snake', '🐍 Змейка'], ['sudoku', '🧩 Судоку']].map(([id, l]) => ({ label: l, fn: () => openGame(id) })));

// ---------- сетевые инструменты ----------
let toolKey = 0;
function netTool(kind, presetHost) {
  const key = 'k' + (++toolKey);
  const t = tabs.get(activeId);
  const host = h('input', { placeholder: 'адрес или домен', value: presetHost || (t && t.session && t.session.host) || '' });
  const from = h('input', { type: 'number', value: '1', style: 'width:90px' }), to = h('input', { type: 'number', value: '1024', style: 'width:90px' });
  const out = h('pre', { class: 'toolout tall' });
  const sel = h('select', {}, [['ping', 'Пинг'], ['trace', 'Трассировка'], ['dns', 'DNS-запрос'], ['scan', 'Сканер портов']].map(([v, l]) => h('option', { value: v }, l)));
  sel.value = kind;
  const portsRow = h('span', { class: 'pickrow' }, 'порты', from, '—', to);
  const sync = () => { portsRow.hidden = sel.value !== 'scan'; };
  sel.onchange = sync; sync();
  const go = async () => {
    const hst = host.value.trim(); if (!hst) return;
    out.textContent = `▶ ${sel.options[sel.selectedIndex].text}: ${hst}\n`;
    if (sel.value === 'ping') await api.toolPing(key, hst);
    else if (sel.value === 'trace') await api.toolTrace(key, hst);
    else if (sel.value === 'dns') out.textContent += await api.toolDns(hst) + '\n';
    else { const open = await api.toolScan(key, hst, from.value, to.value); out.textContent += `\nГотово. Открытые порты: ${open.length ? open.join(', ') : 'нет'}\n`; }
    out.textContent += '\n— завершено —';
  };
  host.onkeydown = e => { if (e.key === 'Enter') go(); };
  toolDialog('Сетевые инструменты', h('div', { class: 'toolrow' }, h('label', { style: 'flex:0 0 160px' }, 'Инструмент', sel), h('label', {}, 'Хост', host), portsRow, h('button', { class: 'btn ok', onclick: go }, 'Запустить')), out);
  const off = api.onToolOut((k, d) => { if (k === key) { out.textContent += d; out.scrollTop = out.scrollHeight; } });
  setTimeout(() => host.focus(), 50);
  if (presetHost) setTimeout(go, 100);
}

// ---------- офис: редактор, сравнение, заметки ----------
async function openLocalEditor() {
  const r = await api.localOpenFile();
  if (!r) return; if (r.error) return toast(r.error);
  editorOpen(r.path, r.path, r.text, { label: 'Сохранить', fn: async text => { const w = await api.localSaveFile(r.path, text); return w.ok; } });
}
function diffLines(a, b) {
  const A = a.split('\n'), B = b.split('\n'), n = A.length, m = B.length;
  if (n * m > 4e6) return [['!', 'Файлы слишком большие для сравнения']];
  const L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (A[i] === B[j]) { out.push([' ', A[i]]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push(['-', A[i++]]); else out.push(['+', B[j++]]); }
  while (i < n) out.push(['-', A[i++]]); while (j < m) out.push(['+', B[j++]]);
  return out;
}
function openDiff(a = '', b = '', ta = 'Текст 1', tb = 'Текст 2') {
  const A = h('textarea', { class: 'diffin', spellcheck: 'false', placeholder: ta }), B = h('textarea', { class: 'diffin', spellcheck: 'false', placeholder: tb });
  A.value = a; B.value = b;
  const out = h('div', { class: 'diffout' });
  const run = () => {
    out.innerHTML = ''; let add = 0, del = 0;
    for (const [k, line] of diffLines(A.value, B.value)) { if (k === '+') add++; if (k === '-') del++; out.append(h('div', { class: 'dl d' + (k === '+' ? 'add' : k === '-' ? 'del' : '') }, (k === ' ' ? '  ' : k + ' ') + line)); }
    out.prepend(h('div', { class: 'dsum' }, `Добавлено строк: ${add} · удалено: ${del}`));
  };
  const load = async el => { const r = await api.localOpenFile(); if (r && !r.error) el.value = r.text; };
  toolDialog('Сравнение текстов',
    h('div', { class: 'diffgrid' }, h('div', {}, h('button', { class: 'btn mini', onclick: () => load(A) }, '📂 Файл…'), A), h('div', {}, h('button', { class: 'btn mini', onclick: () => load(B) }, '📂 Файл…'), B)),
    h('div', { class: 'toolrow' }, h('button', { class: 'btn ok', onclick: run }, '⇄ Сравнить')), out);
  if (a || b) run();
}
window.diffWithRemote = async (t, full) => {
  const r = await api.sftpRead(t.id, full); if (!r.ok) return toast(r.error);
  openDiff(r.text, '', full, 'Вставьте сюда другой текст или откройте файл');
};
function openNotes() {
  const ta = h('textarea', { class: 'notes', spellcheck: 'false', placeholder: 'Заметки сохраняются сами: IP, тарифы, команды, напоминания…' });
  ta.value = set().notes || '';
  let tm = null; ta.oninput = () => { clearTimeout(tm); tm = setTimeout(() => saveSettings({ notes: ta.value }), 600); };
  toolDialog('Заметки', ta);
  setTimeout(() => ta.focus(), 50);
}

// ---------- библиотека быстрых команд ----------
const CMD_LIB = [
  ['Система', [
    ['Информация о системе', 'hostnamectl; uptime'], ['Версия ОС', 'cat /etc/os-release'], ['Нагрузка и процессы', 'htop || top'],
    ['Свободное место', 'df -h'], ['Память', 'free -h'], ['Что занимает место', 'du -xh / --max-depth=2 2>/dev/null | sort -rh | head -25'],
    ['Большие файлы (>100 МБ)', 'find / -xdev -type f -size +100M -exec ls -lh {} \\; 2>/dev/null | sort -k5 -rh | head -20'],
    ['Перезагрузка сервера', 'reboot'], ['Время и часовой пояс', 'timedatectl'], ['Кто на сервере', 'w']]],
  ['Обновления', [
    ['Обновить список пакетов', 'apt update'], ['Что можно обновить', 'apt list --upgradable'], ['Обновить всё', 'apt update && apt upgrade -y'],
    ['Удалить лишнее', 'apt autoremove -y && apt clean'], ['Нужна ли перезагрузка', '[ -f /var/run/reboot-required ] && cat /var/run/reboot-required || echo "Перезагрузка не нужна"']]],
  ['Docker', [
    ['Контейнеры', 'docker ps'], ['Все контейнеры', 'docker ps -a'], ['Нагрузка контейнеров', 'docker stats --no-stream'],
    ['Логи контейнера (последние 100)', 'docker logs --tail 100 -f '], ['Compose: статус', 'docker compose ps'], ['Compose: перезапуск', 'docker compose down && docker compose up -d'],
    ['Compose: обновить образы', 'docker compose pull && docker compose up -d'], ['Место Docker', 'docker system df'], ['Очистить мусор Docker', 'docker system prune -af']]],
  ['Сеть', [
    ['Открытые порты', 'ss -tulpn'], ['IP-адреса сервера', 'ip -br a'], ['Внешний IP сервера', 'curl -s ifconfig.me; echo'],
    ['Скорость сети (speedtest)', 'curl -s https://raw.githubusercontent.com/sivel/speedtest-cli/master/speedtest.py | python3 -'],
    ['Пинг до Google', 'ping -c 4 8.8.8.8'], ['Соединения по IP', "ss -tn state established | awk 'NR>1{print $4}' | cut -d: -f1 | sort | uniq -c | sort -rn | head"],
    ['Трафик в реальном времени', 'nload || iftop || vnstat -l']]],
  ['Файрвол (UFW)', [
    ['Статус', 'ufw status numbered'], ['Разрешить SSH', 'ufw allow 22/tcp'], ['Разрешить HTTPS', 'ufw allow 443/tcp'], ['Включить', 'ufw enable'], ['Выключить', 'ufw disable']]],
  ['VPN-ноды (Xray, Remnawave, Marzban)', [
    ['Логи ноды Remnawave', 'cd /opt/remnanode && docker compose logs -f --tail 100'], ['Перезапуск ноды Remnawave', 'cd /opt/remnanode && docker compose restart'],
    ['Обновить ноду Remnawave', 'cd /opt/remnanode && docker compose pull && docker compose up -d'],
    ['Логи Marzban', 'marzban logs'], ['Перезапуск Marzban', 'marzban restart'], ['Процесс Xray', 'ps aux | grep -i [x]ray'],
    ['Порты Xray', "ss -tulpn | grep -i xray"], ['BBR включён?', 'sysctl net.ipv4.tcp_congestion_control'],
    ['Включить BBR', "echo 'net.core.default_qdisc=fq' >> /etc/sysctl.conf && echo 'net.ipv4.tcp_congestion_control=bbr' >> /etc/sysctl.conf && sysctl -p"]]],
  ['Безопасность', [
    ['Последние входы', 'last -n 20'], ['Неудачные попытки входа', "journalctl -u ssh --no-pager | grep -i 'failed' | tail -30"],
    ['Fail2ban статус', 'fail2ban-client status sshd'], ['Мои SSH-ключи', 'cat ~/.ssh/authorized_keys'], ['Настройки SSH', 'grep -Ev "^#|^$" /etc/ssh/sshd_config']]],
  ['Службы и логи', [
    ['Неработающие службы', 'systemctl --failed'], ['Статус службы', 'systemctl status '], ['Перезапуск службы', 'systemctl restart '],
    ['Журнал ошибок', 'journalctl -p err -n 50 --no-pager'], ['Журнал в реальном времени', 'journalctl -f'], ['Nginx: проверка и перезапуск', 'nginx -t && systemctl reload nginx']]]
];
let libCat = 0;
function openCmdLib() {
  const cats = $('#libCats'); cats.innerHTML = '';
  CMD_LIB.forEach(([name], i) => cats.append(h('div', { class: 'libcat' + (i === libCat ? ' sel' : ''), onclick: () => { libCat = i; openCmdLib(); } }, name)));
  const q = ($('#libSearch').value || '').toLowerCase();
  const list = $('#libList'); list.innerHTML = '';
  const items = q ? CMD_LIB.flatMap(([, it]) => it) .filter(([n, c]) => (n + ' ' + c).toLowerCase().includes(q)) : CMD_LIB[libCat][1];
  const mine = new Set((set().macros || []).map(m => m.cmd));
  for (const [name, cmd] of items) {
    list.append(h('div', { class: 'libitem' }, h('div', { class: 'libtxt' }, h('b', {}, name), h('code', {}, cmd)),
      h('button', { class: 'btn mini', title: 'Выполнить в активной вкладке', onclick: () => { const t = tabs.get(activeId); if (!t || !t.term || t.status !== 'on') return toast('Нет активного терминала'); api.write(t.id, cmd + (cmd.endsWith(' ') ? '' : '\r')); $('#dlgLib').classList.remove('show'); focusActive(); } }, '▶'),
      h('button', { class: 'btn mini', title: 'Добавить в мои быстрые команды', disabled: mine.has(cmd), onclick: async e => { await saveSettings({ macros: [...(set().macros || []), { name, cmd }] }); renderMacros(); e.target.disabled = true; toast('Добавлено в «Быстрые команды»'); } }, mine.has(cmd) ? '✔' : '＋')));
  }
  if (window.i18nApply) i18nApply($('#dlgLib'));
  showModal('#dlgLib');
}
$('#macroLib').onclick = openCmdLib;
$('#libSearch').oninput = openCmdLib;

// ---------- игры ----------
function openGame(id) {
  const body = $('#gameBody'); body.innerHTML = '';
  if (gameStop) gameStop();
  gameStop = null;
  const G = { mines: gameMines, '2048': game2048, snake: gameSnake, sudoku: gameSudoku }[id];
  $('#gameTitle').textContent = { mines: 'Сапёр', '2048': '2048', snake: 'Змейка', sudoku: 'Судоку' }[id];
  G(body);
  showModal('#dlgGame');
}
let gameStop = null;
$('#dlgGame').addEventListener('closed', () => { if (gameStop) gameStop(); gameStop = null; });

function gameMines(body) {
  const W = 12, H = 10, N = 18;
  let cells, over, opened, first;
  const info = h('div', { class: 'ginfo' }); const grid = h('div', { class: 'mgrid', style: `grid-template-columns:repeat(${W},28px)` });
  const reset = () => { cells = Array.from({ length: W * H }, () => ({ m: false, o: false, f: false, n: 0 })); over = false; opened = 0; first = true; draw(); info.textContent = `Мин: ${N} · левый клик — открыть, правый — флажок`; };
  const nb = i => { const x = i % W, y = (i / W) | 0, r = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if ((dx || dy) && X >= 0 && Y >= 0 && X < W && Y < H) r.push(Y * W + X); } return r; };
  const plant = safe => { let k = 0; while (k < N) { const i = Math.random() * W * H | 0; if (i === safe || nb(safe).includes(i) || cells[i].m) continue; cells[i].m = true; k++; } cells.forEach((c, i) => c.n = nb(i).filter(j => cells[j].m).length); };
  const open = i => { const c = cells[i]; if (c.o || c.f) return; c.o = true; opened++; if (c.m) { over = true; cells.forEach(x => { if (x.m) x.o = true; }); info.textContent = '💥 Бум! Нажмите «Заново»'; return; } if (!c.n) nb(i).forEach(open); };
  const draw = () => {
    grid.innerHTML = '';
    cells.forEach((c, i) => grid.append(h('div', { class: 'mc' + (c.o ? ' o' : '') + (c.o && c.m ? ' m' : ''), 'data-n': c.o && !c.m ? c.n : '',
      onclick: () => { if (over) return; if (first) { plant(i); first = false; } open(i); if (!over && opened === W * H - N) { over = true; info.textContent = '🎉 Победа!'; } draw(); },
      oncontextmenu: e => { e.preventDefault(); if (!c.o && !over) { c.f = !c.f; draw(); } } }, c.o ? (c.m ? '💣' : c.n || '') : c.f ? '🚩' : '')));
  };
  body.append(info, grid, h('button', { class: 'btn', onclick: reset }, '⟲ Заново'));
  reset();
}
function game2048(body) {
  let b, score;
  const info = h('div', { class: 'ginfo' }); const grid = h('div', { class: 'g2048' });
  const add = () => { const e = b.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (e.length) b[e[Math.random() * e.length | 0]] = Math.random() < .9 ? 2 : 4; };
  const draw = () => { grid.innerHTML = ''; b.forEach(v => grid.append(h('div', { class: 't2 v' + Math.min(v, 4096) }, v || ''))); info.textContent = `Счёт: ${score} · стрелки на клавиатуре`; };
  const reset = () => { b = Array(16).fill(0); score = 0; add(); add(); draw(); };
  const slide = row => { const r = row.filter(Boolean); for (let i = 0; i < r.length - 1; i++) if (r[i] === r[i + 1]) { r[i] *= 2; score += r[i]; r.splice(i + 1, 1); } while (r.length < 4) r.push(0); return r; };
  const move = dir => {
    const before = b.join();
    for (let k = 0; k < 4; k++) {
      const idx = [0, 1, 2, 3].map(i => dir === 'L' ? k * 4 + i : dir === 'R' ? k * 4 + 3 - i : dir === 'U' ? i * 4 + k : (3 - i) * 4 + k);
      slide(idx.map(i => b[i])).forEach((v, i) => b[idx[i]] = v);
    }
    if (b.join() !== before) { add(); draw(); }
    if (!b.includes(0) && ![0, 1, 2, 3].some(k => [0, 1, 2].some(i => b[k * 4 + i] === b[k * 4 + i + 1] || b[i * 4 + k] === b[(i + 1) * 4 + k]))) info.textContent = `Игра окончена · счёт ${score}`;
  };
  const key = e => { const d = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D' }[e.key]; if (d && $('#dlgGame').classList.contains('show')) { e.preventDefault(); move(d); } };
  window.addEventListener('keydown', key); gameStop = () => window.removeEventListener('keydown', key);
  body.append(info, grid, h('button', { class: 'btn', onclick: reset }, '⟲ Заново'));
  reset();
}
function gameSnake(body) {
  const N = 20, S2 = 18; const cv = h('canvas', { width: N * S2, height: N * S2, class: 'snake' }); const g = cv.getContext('2d');
  const info = h('div', { class: 'ginfo' });
  let sn, dir, nd, food, score, timer, dead;
  const place = () => { do food = [Math.random() * N | 0, Math.random() * N | 0]; while (sn.some(p => p[0] === food[0] && p[1] === food[1])); };
  const reset = () => { sn = [[10, 10], [9, 10], [8, 10]]; dir = nd = [1, 0]; score = 0; dead = false; place(); clearInterval(timer); timer = setInterval(step, 110); info.textContent = 'Стрелки — управление'; };
  const step = () => {
    if (dead) return; dir = nd;
    const hd = [(sn[0][0] + dir[0] + N) % N, (sn[0][1] + dir[1] + N) % N];
    if (sn.some(p => p[0] === hd[0] && p[1] === hd[1])) { dead = true; info.textContent = `Игра окончена · счёт ${score}`; return; }
    sn.unshift(hd); if (hd[0] === food[0] && hd[1] === food[1]) { score++; place(); info.textContent = `Счёт: ${score}`; } else sn.pop();
    g.fillStyle = '#10161f'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#ff5c6c'; g.fillRect(food[0] * S2 + 3, food[1] * S2 + 3, S2 - 6, S2 - 6);
    sn.forEach((p, i) => { g.fillStyle = i ? '#2fbf71' : '#7CFC9A'; g.fillRect(p[0] * S2 + 1, p[1] * S2 + 1, S2 - 2, S2 - 2); });
  };
  const key = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d && $('#dlgGame').classList.contains('show')) { e.preventDefault(); if (d[0] !== -dir[0] || d[1] !== -dir[1]) nd = d; } };
  window.addEventListener('keydown', key);
  gameStop = () => { clearInterval(timer); window.removeEventListener('keydown', key); };
  body.append(info, cv, h('button', { class: 'btn', onclick: reset }, '⟲ Заново'));
  reset();
}
function gameSudoku(body) {
  const base = [[5, 3, 4, 6, 7, 8, 9, 1, 2], [6, 7, 2, 1, 9, 5, 3, 4, 8], [1, 9, 8, 3, 4, 2, 5, 6, 7], [8, 5, 9, 7, 6, 1, 4, 2, 3], [4, 2, 6, 8, 5, 3, 7, 9, 1], [7, 1, 3, 9, 2, 4, 8, 5, 6], [9, 6, 1, 5, 3, 7, 2, 8, 4], [2, 8, 7, 4, 1, 9, 6, 3, 5], [3, 4, 5, 2, 8, 6, 1, 7, 9]];
  const info = h('div', { class: 'ginfo' }); const grid = h('div', { class: 'sgrid' });
  const reset = () => {
    const map = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - .5);
    const band = [0, 1, 2].sort(() => Math.random() - .5);
    const rows = band.flatMap(bb => [0, 1, 2].sort(() => Math.random() - .5).map(r => bb * 3 + r));
    const sol = rows.map(r => base[r].map(v => map[v - 1]));
    grid.innerHTML = '';
    sol.forEach((row, y) => row.forEach((v, x) => {
      const given = Math.random() < .42;
      const inp = h('input', { maxlength: 1, class: 'sc' + (given ? ' given' : '') + ((x % 3 === 2 && x < 8) ? ' br' : '') + ((y % 3 === 2 && y < 8) ? ' bb' : ''), value: given ? v : '', readonly: given });
      inp.oninput = () => { inp.value = inp.value.replace(/[^1-9]/g, ''); inp.classList.toggle('bad', !!inp.value && +inp.value !== v); if ([...grid.children].every((c, i) => +c.value === sol[(i / 9) | 0][i % 9])) info.textContent = '🎉 Решено!'; };
      grid.append(inp);
    }));
    info.textContent = 'Заполните клетки цифрами 1–9 · красным — ошибка';
  };
  body.append(info, grid, h('button', { class: 'btn', onclick: reset }, '⟲ Новая'));
  reset();
}

// запуск программы — после загрузки всех модулей

