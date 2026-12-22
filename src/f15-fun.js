// APEX Term 1.5 — для настроения: новые мини-игры (Тетрис, Крестики-нолики, Найди пару),
// уровни и опыт, праздники и сезонные события, секретные команды. В конце — запуск программы.
'use strict';

// ================= эффекты поверх окна: снег, конфетти, сердечки, тыквы =================
function burst(kind = 'confetti', seconds = 6) {
  if (sub('display').animations === false || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = h('canvas', { class: 'burst' }); document.body.append(c);
  const x = c.getContext('2d'); const W = c.width = innerWidth, H = c.height = innerHeight;
  const EMO = { hearts: ['❤', '💙', '💚', '💛', '💜'], pumpkins: ['🎃', '👻', '🦇', '🕸'], party: ['🎉', '🎊', '⭐', '🥳'], snow: ['❄', '❅', '❆', '•'], cake: ['🎂', '🎈', '🎁', '✨'] }[kind];
  const COL = ['#ff5c6c', '#ffd166', '#3ddc84', '#4aa3ff', '#c77dff', '#ff9f1c'];
  const N = kind === 'snow' ? 140 : 110;
  const P = Array.from({ length: N }, () => ({ x: Math.random() * W, y: kind === 'confetti' || kind === 'party' ? -Math.random() * H * .5 : Math.random() * -H, vx: (Math.random() - .5) * (kind === 'snow' ? .6 : 2.4), vy: kind === 'snow' ? .6 + Math.random() * 1.4 : 2 + Math.random() * 3, r: Math.random() * Math.PI * 2, vr: (Math.random() - .5) * .2, s: kind === 'snow' ? 8 + Math.random() * 14 : 14 + Math.random() * 16, c: COL[Math.random() * COL.length | 0], e: EMO ? EMO[Math.random() * EMO.length | 0] : null }));
  const end = Date.now() + seconds * 1000; let stop = false;
  c.onclick = () => { stop = true; };
  (function draw() {
    if (stop || Date.now() > end + 3000) { c.remove(); return; }
    x.clearRect(0, 0, W, H); const fade = Date.now() > end;
    let alive = 0;
    for (const p of P) {
      p.x += p.vx; p.y += p.vy; p.r += p.vr; if (kind === 'snow') p.vx += (Math.random() - .5) * .05;
      if (p.y > H + 30) { if (fade) continue; p.y = -20; p.x = Math.random() * W; }
      alive++;
      x.save(); x.translate(p.x, p.y); x.rotate(p.r);
      if (p.e) { x.font = `${p.s}px "Segoe UI Emoji", sans-serif`; x.fillStyle = kind === 'snow' ? 'rgba(255,255,255,.9)' : '#fff'; x.fillText(p.e, -p.s / 2, p.s / 2); }
      else { x.fillStyle = p.c; x.fillRect(-p.s / 4, -p.s / 2, p.s / 2, p.s); }
      x.restore();
    }
    if (fade && !alive) { c.remove(); return; }
    requestAnimationFrame(draw);
  })();
}
window.burst = burst;

// ================= праздники и сезонные события =================
function todayEvent(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  const lastFriJuly = (() => { const x = new Date(d.getFullYear(), 6, 31); while (x.getDay() !== 5) x.setDate(x.getDate() - 1); return x.getDate(); })();
  if ((m === 12 && day >= 31) || (m === 1 && day <= 2)) return ['snow', 'С Новым годом! 🎄', 'Пусть серверы будут онлайн весь год, а аптайм — бесконечным.'];
  if ((m === 12 && day >= 20) || (m === 1 && day <= 10)) return ['snow', 'Зимнее настроение ❄', 'В декабре и январе в APEX Term идёт снег. Выключить: Настройки → Вид → «Праздники».'];
  if (m === 7 && day === lastFriJuly) return ['party', 'С Днём системного администратора! 🖥', 'Сегодня ваш праздник — пусть ни один сервер не упадёт.'];
  if (m === 10 && day === 31) return ['pumpkins', 'Хэллоуин 🎃', 'Не запускайте rm -rf в полночь…'];
  if (m === 2 && day === 14) return ['hearts', 'С Днём святого Валентина ❤', 'Любите свои серверы — они это чувствуют.'];
  if (m === 4 && day === 1) return ['party', 'С 1 апреля! 😄', 'Все ваши серверы переехали на дискеты. Шутка.'];
  if (m === 9 && day === 13) return ['party', 'С Днём программиста! 💻', '256-й день года — праздник всех, кто пишет код.'];
  return null;
}
function seasonalEvent() {
  if (!S || S.locked || sub('display').events === false) return;
  const ev = todayEvent(); if (!ev) return;
  const n = new Date(), day = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; // местная дата, не UTC
  if (set().lastEvent === day) return;
  saveSettings({ lastEvent: day }).catch(() => { });
  setTimeout(() => {
    burst(ev[0], ev[0] === 'snow' ? 14 : 7);
    const el = h('div', { class: 'achtoast evtoast' }, h('span', { class: 'achi' }, ev[1].match(/\S+$/)[0]), h('div', {}, h('small', {}, '🎈 Событие'), h('b', {}, ev[1].replace(/\s*\S+$/, '')), h('div', { class: 'dim small' }, ev[2])));
    document.body.append(el); setTimeout(() => el.classList.add('out'), 7000); setTimeout(() => el.remove(), 7600);
  }, 2500);
}

// ================= уровни и опыт =================
const XP = {
  bonus: 0, cmds: 0,
  info() {
    const st = typeof stats === 'function' ? stats() : {};
    const vals = Object.values(st);
    return L15.levelOf(L15.xpOf({ connects: vals.reduce((a, x) => a + (x.n || 0), 0), seconds: vals.reduce((a, x) => a + (x.sec || 0), 0), servers: Object.fromEntries(Object.keys(st).filter(k => st[k].n).map(k => [k, 1])), achCount: Object.keys(set().achievements || {}).length, bonus: (set().xpBonus || 0) + this.bonus }));
  },
  add(kind) {
    if (!S || S.locked) return;
    if (kind === 'cmd') { this.cmds++; if (this.cmds % 10 === 0) this.bonus += 2; }
    if (kind === 'game') this.bonus += 5;
    if (kind === 'egg') this.bonus += 30;
    clearTimeout(this.t); this.t = setTimeout(() => this.flush(), kind === 'connect' ? 4000 : 30000);
  },
  flush() {
    if (this.bonus) { const b = (set().xpBonus || 0) + this.bonus; this.bonus = 0; set().xpBonus = b; saveSettings({ xpBonus: b }).catch(() => { }); }
    this.render();
  },
  render() {
    if (!S || S.locked) return;
    const lv = this.info();
    let chip = $('#lvlChip');
    if (sub('display').level === false) { if (chip) chip.remove(); return; }
    if (!chip) { chip = h('button', { id: 'lvlChip', type: 'button', onclick: () => openLevel() }); $('#footer').append(chip); }
    chip.innerHTML = '';
    chip.append(h('span', { class: 'lvn' }, lv.level), h('span', {}, lv.name), h('span', { class: 'lvbar' }, h('i', { style: `width:${lv.pct}%` })));
    chip.title = `Уровень ${lv.level} · опыт ${lv.xp} из ${lv.next}`;
    const prev = set().lastLevel || 1;
    if (lv.level > prev) {
      saveSettings({ lastLevel: lv.level }).catch(() => { });
      burst('party', 5);
      const el = h('div', { class: 'achtoast lvtoast' }, h('span', { class: 'achi' }, '⬆'), h('div', {}, h('small', {}, '🎖 Новый уровень'), h('b', {}, `${lv.level} — ${lv.name}`), h('div', { class: 'dim small' }, 'Так держать!')));
      document.body.append(el); setTimeout(() => el.classList.add('out'), 5000); setTimeout(() => el.remove(), 5600);
      if (lv.level >= 5) try { ach('level5'); } catch { }
    } else if (!set().lastLevel) saveSettings({ lastLevel: lv.level }).catch(() => { });
  }
};
window.XP = XP;
function openLevel() {
  const lv = XP.info();
  const ways = [['🔗 Подключение к серверу', '+10'], ['⏱ Минута в терминале', '+1'], ['🖥 Новый сервер (первое подключение)', '+25'], ['🏆 Достижение', '+50'], ['⌨ Каждые 10 команд', '+2'], ['🎮 Партия в мини-игру', '+5'], ['🥚 Секретная команда', '+30']];
  toolDialog('🎖 Мой уровень',
    h('div', { class: 'lvbig' }, h('div', { class: 'lvcircle' }, h('b', {}, lv.level), h('small', {}, 'уровень')), h('div', {}, h('h3', {}, lv.name), h('div', { class: 'lvbar big' }, h('i', { style: `width:${lv.pct}%` })), h('div', { class: 'dim small' }, `Опыт: ${lv.xp} · до следующего уровня: ${lv.next - lv.xp}`))),
    h('h4', {}, 'Как получать опыт'), h('table', { class: 'p14t' }, ...ways.map(([a, b]) => h('tr', {}, h('td', {}, a), h('td', { class: 'green' }, b)))),
    h('h4', {}, 'Звания'), h('div', { class: 'lvnames' }, ...['Новичок', 'Ученик', 'Юзер', 'Консольщик', 'Скриптер', 'Админ', 'Сисадмин', 'DevOps', 'Гуру Linux', 'Мастер серверов', 'Повелитель SSH', 'Легенда APEX'].map((n, i) => h('span', { class: i + 1 <= lv.level ? 'got' : '' }, `${i + 1}. ${n}`))));
}
window.openLevel = openLevel;
setInterval(() => XP.render(), 60000);

// новые достижения 1.5
ACH.push(['level5', '🎖', 'Растём', 'Достичь 5 уровня'], ['totp', '🔢', 'Двойная защита', 'Добавить код 2FA в сейф'], ['eggs3', '🕵', 'Охотник за секретами', 'Найти 3 секретные команды'], ['tetris', '🧱', 'Тетрис-мастер', 'Набрать 1000 очков в Тетрисе'], ['ttt', '⭕', 'Ничья с компьютером', 'Сыграть вничью в крестики-нолики']);

// ================= секретные команды (в поле «Быстрое подключение») =================
const SECRETS = {
  'apex matrix': () => easterEgg(),
  'apex party': () => burst('party', 7),
  'apex snow': () => burst('snow', 15),
  'apex love': () => burst('hearts', 7),
  'apex boo': () => burst('pumpkins', 7),
  'apex cake': () => { burst('cake', 7); toast('🎂 С днём рождения! (даже если не сегодня)', 5000); },
  'apex 42': () => toast('42 — ответ на главный вопрос жизни, вселенной и всего такого. А вопрос — «сколько серверов нужно для счастья?»', 7000),
  'apex coffee': () => termArt(['', '      ( (', '       ) )', '    ........', '    |      |]', '    \\      /     Кофе готов! ☕', "     `----'      Перерыв 5 минут — серверы подождут.", '']),
  'apex cow': () => termArt(['', ' _______________________', '< Moo! Сервер в порядке. >', ' -----------------------', '        \\   ^__^', '         \\  (oo)\\_______', '            (__)\\       )\\/\\', '                ||----w |', '                ||     ||', '']),
  'sudo make me a sandwich': () => toast('🥪 Хорошо, вот ваш бутерброд. (xkcd 149)', 5000),
  'apex secrets': () => { const f = Object.keys(set().eggsFound || {}).length; toast(`🕵 Найдено секретных команд: ${f} из ${Object.keys(SECRETS).length - 1}. Подсказка: все начинаются с «apex »`, 7000); }
};
function termArt(lines) {
  const t = tabs.get(activeId);
  if (!t || !t.term) { toast(lines.filter(Boolean).join('\n'), 6000); return; }
  t.term.write('\r\n' + lines.map(l => '\x1b[1;33m' + l + '\x1b[0m').join('\r\n') + '\r\n');
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target || e.target.id !== 'quick') return;
  const v = e.target.value.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!SECRETS[v]) return;
  e.preventDefault(); e.stopImmediatePropagation();
  e.target.value = '';
  SECRETS[v]();
  if (v !== 'apex secrets') {
    const found = { ...(set().eggsFound || {}) };
    if (!found[v]) { found[v] = Date.now(); set().eggsFound = found; saveSettings({ eggsFound: found }).catch(() => { }); XP.add('egg'); if (Object.keys(found).length >= 3) try { ach('eggs3'); } catch { } }
  }
}, true);

// ================= новые мини-игры =================
const NEW_GAMES = { tetris: ['🧱 Тетрис', gameTetris], ttt: ['⭕ Крестики-нолики', gameTTT], memory: ['🃏 Найди пару', gameMemory] };
const _openGame15 = openGame;
openGame = function (id) {
  if (!NEW_GAMES[id]) { XP.add('game'); return _openGame15(id); }
  try { ach('games'); } catch { }
  XP.add('game');
  const body = $('#gameBody'); body.innerHTML = '';
  if (gameStop) gameStop(); gameStop = null;
  $('#gameTitle').textContent = NEW_GAMES[id][0].replace(/^\S+\s/, '');
  NEW_GAMES[id][1](body);
  showModal('#dlgGame');
};
$('#tbGames').onclick = e => popup(e.currentTarget, [['mines', '💣 Сапёр'], ['2048', '🔢 2048'], ['snake', '🐍 Змейка'], ['sudoku', '🧩 Судоку'], ['tetris', '🧱 Тетрис'], ['ttt', '⭕ Крестики-нолики'], ['memory', '🃏 Найди пару']].map(([id, l]) => ({ label: l, fn: () => openGame(id) })));

function gameTetris(body) {
  const C = 10, R = 20, Z = 22;
  const cv = h('canvas', { width: C * Z, height: R * Z, class: 'tetris' }), g = cv.getContext('2d');
  const nx = h('canvas', { width: 4 * 18, height: 4 * 18 }), ng = nx.getContext('2d');
  const info = h('div', { class: 'ginfo' });
  const SH = { I: [[1, 1, 1, 1]], O: [[1, 1], [1, 1]], T: [[0, 1, 0], [1, 1, 1]], S: [[0, 1, 1], [1, 1, 0]], Z: [[1, 1, 0], [0, 1, 1]], J: [[1, 0, 0], [1, 1, 1]], L: [[0, 0, 1], [1, 1, 1]] };
  const CL = { I: '#4ad7ff', O: '#ffd166', T: '#c77dff', S: '#3ddc84', Z: '#ff5c6c', J: '#4a7dff', L: '#ff9f1c' };
  let grid, cur, next, score, lines, level, timer, over, paused;
  const bag = []; const rnd = () => { if (!bag.length) bag.push(...Object.keys(SH).sort(() => Math.random() - .5)); return bag.pop(); };
  const piece = k => ({ k, m: SH[k].map(r => r.slice()), x: 3, y: 0 });
  const rot = m => m[0].map((_, i) => m.map(r => r[i]).reverse());
  const hit = (m, x, y) => m.some((r, j) => r.some((v, i) => v && (x + i < 0 || x + i >= C || y + j >= R || (y + j >= 0 && grid[y + j][x + i]))));
  const draw = () => {
    g.fillStyle = '#10161f'; g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = 'rgba(255,255,255,.04)'; for (let i = 1; i < C; i++) { g.beginPath(); g.moveTo(i * Z, 0); g.lineTo(i * Z, R * Z); g.stroke(); }
    const cell = (x, y, c, gg = g, s = Z) => { gg.fillStyle = c; gg.fillRect(x * s + 1, y * s + 1, s - 2, s - 2); gg.fillStyle = 'rgba(255,255,255,.18)'; gg.fillRect(x * s + 1, y * s + 1, s - 2, 3); };
    grid.forEach((r, y) => r.forEach((v, x) => v && cell(x, y, v)));
    if (cur) {
      let gy = cur.y; while (!hit(cur.m, cur.x, gy + 1)) gy++;
      cur.m.forEach((r, j) => r.forEach((v, i) => { if (v) { g.strokeStyle = CL[cur.k]; g.globalAlpha = .35; g.strokeRect((cur.x + i) * Z + 2, (gy + j) * Z + 2, Z - 4, Z - 4); g.globalAlpha = 1; } }));
      cur.m.forEach((r, j) => r.forEach((v, i) => v && cur.y + j >= 0 && cell(cur.x + i, cur.y + j, CL[cur.k])));
    }
    ng.fillStyle = '#10161f'; ng.fillRect(0, 0, nx.width, nx.height);
    next.m.forEach((r, j) => r.forEach((v, i) => v && cell(i, j + (next.m.length < 2 ? 1 : 0), CL[next.k], ng, 18)));
    info.textContent = over ? `Игра окончена · очки ${score} · Enter — заново` : paused ? 'Пауза · P — продолжить' : `Очки ${score} · линии ${lines} · уровень ${level}`;
  };
  const lock = () => {
    cur.m.forEach((r, j) => r.forEach((v, i) => { if (v && cur.y + j >= 0) grid[cur.y + j][cur.x + i] = CL[cur.k]; }));
    let n = 0; for (let y = R - 1; y >= 0; y--) if (grid[y].every(Boolean)) { grid.splice(y, 1); grid.unshift(Array(C).fill(0)); n++; y++; }
    if (n) { lines += n; score += [0, 100, 300, 500, 800][n] * level; level = 1 + Math.floor(lines / 10); speed(); if (score >= 1000) try { ach('tetris'); } catch { } }
    cur = next; cur.x = 3; cur.y = 0; next = piece(rnd());
    if (hit(cur.m, cur.x, cur.y)) { over = true; clearInterval(timer); }
  };
  const drop = () => { if (over || paused) return; if (!hit(cur.m, cur.x, cur.y + 1)) cur.y++; else lock(); draw(); };
  const speed = () => { clearInterval(timer); timer = setInterval(drop, Math.max(90, 650 - (level - 1) * 55)); };
  const reset = () => { grid = Array.from({ length: R }, () => Array(C).fill(0)); score = lines = 0; level = 1; over = paused = false; next = piece(rnd()); cur = piece(rnd()); speed(); draw(); };
  const key = e => {
    if (!$('#dlgGame').classList.contains('show')) return;
    if (over) { if (e.key === 'Enter') reset(); return; }
    if (e.key === 'p' || e.key === 'з') { paused = !paused; draw(); return; }
    if (paused) return;
    let used = true;
    if (e.key === 'ArrowLeft' && !hit(cur.m, cur.x - 1, cur.y)) cur.x--;
    else if (e.key === 'ArrowRight' && !hit(cur.m, cur.x + 1, cur.y)) cur.x++;
    else if (e.key === 'ArrowDown') { drop(); score += 1; }
    else if (e.key === 'ArrowUp') { const m = rot(cur.m); for (const dx of [0, -1, 1, -2, 2]) if (!hit(m, cur.x + dx, cur.y)) { cur.m = m; cur.x += dx; break; } }
    else if (e.key === ' ') { while (!hit(cur.m, cur.x, cur.y + 1)) { cur.y++; score += 2; } lock(); }
    else used = false;
    if (used) { e.preventDefault(); draw(); }
  };
  window.addEventListener('keydown', key);
  gameStop = () => { clearInterval(timer); window.removeEventListener('keydown', key); };
  body.append(info, h('div', { class: 'tetwrap' }, cv, h('div', { class: 'tetside' }, h('small', {}, 'Следующая'), nx, h('div', { class: 'dim small' }, '← → — двигать', h('br'), '↑ — повернуть', h('br'), '↓ — быстрее', h('br'), 'Пробел — уронить', h('br'), 'P — пауза'))), h('button', { class: 'btn', onclick: reset }, '⟲ Заново'));
  reset();
}

function gameTTT(body) {
  let b, over, you = 'X', score = { w: 0, l: 0, d: 0 };
  const info = h('div', { class: 'ginfo' }), grid = h('div', { class: 'ttt' });
  const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const win = bb => { for (const l of L) if (bb[l[0]] && bb[l[0]] === bb[l[1]] && bb[l[1]] === bb[l[2]]) return { p: bb[l[0]], l }; return bb.every(Boolean) ? { p: 'd' } : null; };
  const mm = (bb, p, depth = 0) => { const w = win(bb); if (w) return w.p === 'O' ? 10 - depth : w.p === 'X' ? depth - 10 : 0; const sc = []; bb.forEach((v, i) => { if (!v) { bb[i] = p; sc.push(mm(bb, p === 'O' ? 'X' : 'O', depth + 1)); bb[i] = null; } }); return p === 'O' ? Math.max(...sc) : Math.min(...sc); };
  const bot = () => {
    const free = b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    let best = free[0], bs = -1e9;
    // иногда (20%) бот ошибается — чтобы можно было выиграть
    if (Math.random() < .2) best = free[Math.random() * free.length | 0];
    else for (const i of free) { b[i] = 'O'; const s = mm(b, 'X'); b[i] = null; if (s > bs) { bs = s; best = i; } }
    b[best] = 'O';
  };
  const render = (w) => {
    grid.innerHTML = '';
    b.forEach((v, i) => grid.append(h('button', { class: 'tc ' + (v ? 'p' + v : '') + (w && w.l && w.l.includes(i) ? ' win' : ''), onclick: () => move(i) }, v === 'X' ? '✕' : v === 'O' ? '◯' : '')));
    info.textContent = w ? (w.p === 'X' ? '🎉 Вы победили!' : w.p === 'O' ? '🤖 Компьютер победил' : '🤝 Ничья') + `  ·  счёт ${score.w}:${score.l} · ничьих ${score.d}` : 'Ваш ход — вы играете ✕';
  };
  const end = () => { const w = win(b); if (!w) return false; over = true; if (w.p === 'X') { score.w++; burst('party', 3); } else if (w.p === 'O') score.l++; else { score.d++; try { ach('ttt'); } catch { } } render(w); return true; };
  const move = i => { if (over || b[i]) return; b[i] = you; if (end()) return; bot(); if (end()) return; render(); };
  const reset = () => { b = Array(9).fill(null); over = false; render(); };
  body.append(info, grid, h('button', { class: 'btn', onclick: reset }, '⟲ Новая партия'));
  reset();
}

function gameMemory(body) {
  const EM = ['🐧', '🐳', '🦊', '🐙', '🦄', '🐝', '🍕', '🚀', '⚡', '💾', '🔑', '🌵'];
  const info = h('div', { class: 'ginfo' }), grid = h('div', { class: 'memo' });
  let cards, open, done, moves, t0, lock;
  const render = () => {
    grid.innerHTML = '';
    cards.forEach((c, i) => grid.append(h('button', { class: 'mc' + (open.includes(i) || done.has(c.id) ? ' up' : '') + (done.has(c.id) ? ' done' : ''), onclick: () => flip(i) }, h('span', { class: 'mf' }, c.e), h('span', { class: 'mb' }, '?'))));
    info.textContent = done.size === EM.length ? `🎉 Все пары найдены за ${moves} ходов и ${Math.round((Date.now() - t0) / 1000)} с` : `Ходов: ${moves} · пар найдено: ${done.size} из ${EM.length}`;
  };
  const flip = i => {
    if (lock || open.includes(i) || done.has(cards[i].id)) return;
    open.push(i); render();
    if (open.length === 2) {
      moves++; lock = true;
      const [a, b] = open;
      setTimeout(() => { if (cards[a].id === cards[b].id) done.add(cards[a].id); open = []; lock = false; render(); if (done.size === EM.length) burst('party', 4); }, cards[a].id === cards[b].id ? 250 : 800);
    }
  };
  const reset = () => { cards = [...EM, ...EM].map((e, i) => ({ e, id: EM.indexOf(e), k: Math.random() })).sort((a, b) => a.k - b.k); open = []; done = new Set(); moves = 0; t0 = Date.now(); lock = false; render(); };
  body.append(info, grid, h('button', { class: 'btn', onclick: reset }, '⟲ Заново'));
  reset();
}

// ================= обновления: повтор при ошибке и запомненная новая версия =================
// Если при запуске GitHub не ответил (нет сети, лимит запросов) — пробуем ещё через 2 и 15 минут.
// Найденную новую версию запоминаем: при следующем запуске плашка появится сразу, даже без интернета.
const _checkUpd15 = checkUpdates;
checkUpdates = async function (silent) {
  let r;
  try { r = await _checkUpd15(silent); } catch (e) { r = { ok: false, error: String(e) }; }
  if (r && r.ok && r.latest && cmpVer(r.latest, APP.version) > 0) { if ((set().lastUpd || {}).latest !== r.latest) saveSettings({ lastUpd: { latest: r.latest, url: r.url, page: r.page, size: r.size || 0, digest: r.digest || '' } }).catch(() => { }); }
  else if (r && r.ok && set().lastUpd) saveSettings({ lastUpd: null }).catch(() => { });
  if (r && r.ok) { checkUpdates.okAt = Date.now(); checkUpdates.fails = 0; clearTimeout(checkUpdates.retry); }
  else if (silent) {
    // сеть или VPN после запуска Windows поднимаются не сразу — пробуем ещё через 20 с, 1, 2, 5 и 15 минут
    const n = checkUpdates.fails = (checkUpdates.fails || 0) + 1, wait = [20, 60, 120, 300, 900][n - 1];
    if (wait) { clearTimeout(checkUpdates.retry); checkUpdates.retry = setTimeout(() => checkUpdates(true), wait * 1000); }
  }
  return r;
};
// если удачной проверки ещё не было — проверить, когда появилась сеть или окно снова стало активным
// а также раз в 10 минут, когда вы возвращаетесь в окно программы или на главный экран
const updRetryNow = () => { if (S && !S.locked && APP && set().checkUpdates !== false && (!checkUpdates.okAt || (updEvery() > 0 && Date.now() - checkUpdates.okAt > Math.min(10, updEvery()) * 60000)) && !checkUpdates.busy) { checkUpdates.busy = true; checkUpdates(true).finally(() => { checkUpdates.busy = false; }); } };
window.addEventListener('online', () => setTimeout(updRetryNow, 3000));
window.addEventListener('focus', () => setTimeout(updRetryNow, 500));
function showCachedUpdate() {
  const u = set().lastUpd;
  if (!u || !u.latest || !APP || !APP.version || cmpVer(u.latest, APP.version) <= 0 || set().checkUpdates === false) return;
  if (!updInfo) updInfo = { ...u, notes: '' };
  showUpdBar(u);
}

// ================= запуск =================
const _boot15 = boot;
boot = async function () {
  await _boot15();
  if (S && !S.locked) {
    // 1.5.11: проверка обновлений при запуске могла остаться выключенной — тогда плашка появлялась только в настройках. Включаем один раз.
    if (!set().updMigr15) { const was = set().checkUpdates; try { await saveSettings({ updMigr15: true, checkUpdates: true }); if (was === false && APP) setTimeout(() => checkUpdates(true), 1500); } catch { } }
    XP.render(); seasonalEvent(); try { showCachedUpdate(); } catch { }
  }
};
boot();

// панель «Инструменты» слева строилась до того, как подключались группы 1.4–1.5
// («Новый сервер и VPN», «Панели сервера» и др.) — перестраиваем её, когда загружены все модули
try { renderToolsTree(); } catch { }

// при переходе на главный экран — проверить, не вышла ли новая версия
if (typeof activate === 'function') { const _act15u = activate; activate = function (id, ...a) { const r = _act15u.call(this, id, ...a); if (id === 'home') setTimeout(updRetryNow, 300); return r; }; }
