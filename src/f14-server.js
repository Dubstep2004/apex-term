// APEX Term 1.4 — панели сервера (cron, UFW, Fail2ban, пользователи, установка программ, SSL),
// терминал (объяснение команд, скриншот, ссылки, плавная прокрутка), файлы (предпросмотр, поиск,
// архивы, корзина), сетевые инструменты (WHOIS, чёрные списки, SSL) и генератор паролей.
'use strict';

const Q = s => `'${String(s).replace(/'/g, `'\\''`)}'`;
function srvTab() { const t = activeServerTab(); if (!t) { toast('Сначала подключитесь к серверу по SSH — панель работает с активной вкладкой'); return null; } return t; }
const sx = (t, cmd, o = {}) => api.srvExec(t.id, cmd, { sudo: true, ...o });
const errBox = msg => h('div', { class: 'p14err' }, '⚠ ' + msg);
const busy = (box, text = 'Загрузка…') => { box.innerHTML = ''; box.append(h('div', { class: 'hint' }, '⏳ ' + text)); };
function runInTerm(t, cmd, note) { activate(t.id); api.write(t.id, cmd + '\r'); focusActive(); if (note) toast(note, 4000); }
function panel(title, icon, build) {
  const t = srvTab(); if (!t) return;
  const box = h('div', { class: 'p14' });
  toolDialog(`${title} — ${t.title}`, box);
  $('#dlgTool .dlg').classList.add('xwide');
  $('#dlgTool').addEventListener('closed', () => $('#dlgTool .dlg').classList.remove('xwide'), { once: true });
  const reload = () => build(t, box, reload);
  reload();
}
const btn = (label, fn, cls = '') => h('button', { class: 'btn mini ' + cls, type: 'button', onclick: fn }, label);
const tbl = (head, rows) => h('table', { class: 'p14t' }, h('tr', {}, head.map(x => h('th', {}, x))), ...rows);
const pkgCmd = 'for m in apt-get dnf yum apk pacman zypper; do command -v $m >/dev/null 2>&1 && { echo $m; break; }; done';
function installCmd(pm, pkgs) {
  return { 'apt-get': `DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y ${pkgs}`, dnf: `dnf install -y ${pkgs}`, yum: `yum install -y ${pkgs}`, apk: `apk add ${pkgs}`, pacman: `pacman -Sy --noconfirm ${pkgs}`, zypper: `zypper -n install ${pkgs}` }[pm] || `apt-get install -y ${pkgs}`;
}
async function sudoPrefix(t) { const r = await api.srvExec(t.id, 'id -u'); return r.out.trim() === '0' ? '' : 'sudo '; }

// ================= CRON =================
const CRON_PRESETS = [['* * * * *', 'Каждую минуту'], ['*/5 * * * *', 'Каждые 5 минут'], ['*/15 * * * *', 'Каждые 15 минут'], ['0 * * * *', 'Каждый час'], ['0 */6 * * *', 'Каждые 6 часов'], ['0 3 * * *', 'Каждый день в 03:00'], ['0 4 * * 0', 'Каждое воскресенье в 04:00'], ['0 5 1 * *', '1-го числа каждого месяца'], ['@reboot', 'При загрузке сервера']];
const DOW = ['воскресенье', 'понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу', 'воскресенье'];
function cronHuman(ex) {
  const at = { '@reboot': 'при загрузке сервера', '@hourly': 'каждый час', '@daily': 'каждый день в 00:00', '@midnight': 'каждый день в 00:00', '@weekly': 'каждое воскресенье', '@monthly': 'каждый месяц', '@yearly': 'каждый год', '@annually': 'каждый год' }[ex];
  if (at) return at;
  const p = ex.split(/\s+/); if (p.length !== 5) return ex;
  const [mi, ho, dm, mo, dw] = p;
  const two = v => String(v).padStart(2, '0');
  let when = '';
  if (mi === '*' && ho === '*') when = 'каждую минуту';
  else if (/^\*\/\d+$/.test(mi) && ho === '*') when = `каждые ${mi.slice(2)} мин`;
  else if (/^\d+$/.test(mi) && ho === '*') when = `каждый час в :${two(mi)}`;
  else if (/^\d+$/.test(mi) && /^\*\/\d+$/.test(ho)) when = `каждые ${ho.slice(2)} ч в :${two(mi)}`;
  else if (/^\d+$/.test(mi) && /^\d+$/.test(ho)) when = `в ${two(ho)}:${two(mi)}`;
  else if (/^\d+$/.test(mi) && /^[\d,]+$/.test(ho)) when = `в ${ho.split(',').map(x => two(x) + ':' + two(mi)).join(', ')}`;
  else when = `${mi} ${ho}`;
  let days = '';
  if (dm !== '*') days += ` ${dm}-го числа`;
  if (mo !== '*') days += ` (месяц ${mo})`;
  if (dw !== '*') days += /^\d$/.test(dw) ? ` каждую ${DOW[+dw]}` : ` (дни недели ${dw})`;
  if (!days && /^в /.test(when)) days = ' каждый день';
  return (when + days).trim();
}
function openCron() {
  let asRoot = true;
  panel('Расписание задач (cron)', 'cron', async function build(t, box, reload) {
    busy(box);
    const r = await api.srvExec(t.id, 'crontab -l 2>&1', { sudo: asRoot });
    const noTab = /no crontab/i.test(r.out + r.err);
    if (r.code !== 0 && !noTab) { box.innerHTML = ''; return box.append(errBox(r.err || r.out)); }
    const lines = noTab ? [] : r.out.replace(/\n$/, '').split('\n');
    const jobs = [];
    lines.forEach((ln, i) => {
      const off = /^#APEX-OFF /.test(ln); const body = off ? ln.slice(10) : ln;
      if (!off && (/^\s*#/.test(body) || !body.trim() || /^\s*\w+=/.test(body))) return;
      const m = body.match(/^\s*(@\w+|(?:\S+\s+){4}\S+)\s+(.+)$/); if (!m) return;
      jobs.push({ i, on: !off, sched: m[1].trim(), cmd: m[2] });
    });
    const save = async (newLines, msg) => {
      const w = await api.srvExec(t.id, 'crontab -', { sudo: asRoot, stdin: newLines.join('\n') + '\n' });
      if (w.code !== 0) return toast('Не сохранилось: ' + (w.err || w.out), 7000);
      toast(msg || 'Расписание сохранено'); reload();
    };
    const sched = h('input', { value: '0 3 * * *', spellcheck: 'false' }), cmd = h('input', { placeholder: 'например: /root/backup.sh  или  docker system prune -f', spellcheck: 'false' });
    const human = h('span', { class: 'dim' }, cronHuman(sched.value));
    sched.oninput = () => { human.textContent = cronHuman(sched.value.trim()); };
    const preset = h('select', { onchange: () => { if (preset.value) { sched.value = preset.value; sched.oninput(); } } }, h('option', { value: '' }, 'Шаблон…'), CRON_PRESETS.map(([v, l]) => h('option', { value: v }, l)));
    let editIdx = null;
    const addBtn = btn('＋ Добавить', async () => {
      const sc = sched.value.trim(), c = cmd.value.trim();
      if (!c) return toast('Напишите команду');
      if (!/^@\w+$/.test(sc) && sc.split(/\s+/).length !== 5) return toast('Расписание: 5 полей (минута час день месяц день_недели) или @reboot');
      const nl = lines.slice(); const line = `${sc} ${c}`;
      if (editIdx != null) nl[editIdx] = line; else nl.push(line);
      save(nl, editIdx != null ? 'Задача изменена' : 'Задача добавлена');
    }, 'ok');
    const rootChk = h('input', { type: 'checkbox', checked: asRoot, onchange: () => { asRoot = rootChk.checked; reload(); } });
    box.innerHTML = '';
    box.append(
      h('div', { class: 'p14bar' }, h('label', { class: 'chk' }, rootChk, 'Задачи root (sudo)'), h('span', { class: 'grow' }), btn('⟳ Обновить', reload), btn('📝 Открыть в терминале (crontab -e)', () => runInTerm(t, 'crontab -e'))),
      jobs.length ? tbl(['Вкл', 'Когда', 'Расписание', 'Команда', ''], jobs.map(j => h('tr', { class: j.on ? '' : 'off' },
        h('td', {}, h('input', { type: 'checkbox', checked: j.on, onchange: e => { const nl = lines.slice(); nl[j.i] = e.target.checked ? lines[j.i].slice(10) : '#APEX-OFF ' + lines[j.i]; save(nl, e.target.checked ? 'Задача включена' : 'Задача выключена'); } })),
        h('td', {}, cronHuman(j.sched)), h('td', {}, h('code', {}, j.sched)), h('td', { class: 'cmdcell' }, h('code', {}, j.cmd)),
        h('td', { class: 'acts' }, btn('✎', () => { editIdx = j.i; sched.value = j.sched; cmd.value = j.cmd; sched.oninput(); addBtn.textContent = '✔ Сохранить'; cmd.focus(); }), btn('▶', () => runInTerm(t, j.cmd, 'Команда запущена в терминале'), ''), btn('✕', () => { if (confirm('Удалить задачу?\n' + j.cmd)) { const nl = lines.slice(); nl.splice(j.i, 1); save(nl, 'Задача удалена'); } }, 'danger'))))) : h('div', { class: 'hint' }, 'Задач пока нет. Добавьте первую ниже.'),
      h('fieldset', { class: 'sgroup' }, h('legend', {}, 'Новая задача'),
        h('div', { class: 'p14form' }, h('label', {}, 'Расписание', sched), preset, h('label', { class: 'grow' }, 'Команда', cmd), addBtn), human,
        h('p', { class: 'hint small left' }, 'Формат: минута (0-59) · час (0-23) · день месяца · месяц · день недели (0 = вс). «*» — любое значение, «*/5» — каждые 5.')));
  });
}

// ================= UFW =================
function openUfw() {
  panel('Файрвол UFW', 'shield', async (t, box, reload) => {
    busy(box);
    const r = await sx(t, 'command -v ufw >/dev/null || { echo NO_UFW; exit 0; }; ufw status numbered; echo @V; ufw status verbose | head -5');
    box.innerHTML = '';
    if (r.code !== 0) return box.append(errBox(r.err || r.out));
    if (/NO_UFW/.test(r.out)) {
      const pm = (await api.srvExec(t.id, pkgCmd)).out.trim();
      return box.append(h('div', { class: 'hint' }, 'UFW не установлен на сервере.'), btn('📦 Установить UFW', async () => runInTerm(t, (await sudoPrefix(t)) + 'sh -c ' + Q(installCmd(pm, 'ufw')), 'Установка в терминале — потом нажмите «Обновить»'), 'ok'), btn('⟳ Обновить', reload));
    }
    const active = /Status: active/i.test(r.out);
    const rules = [...r.out.split('@V')[0].matchAll(/^\[\s*(\d+)\]\s+(.+?)\s{2,}(ALLOW|DENY|REJECT|LIMIT)\s+(IN|OUT|FWD)?\s*(.*)$/gm)].map(m => ({ n: +m[1], to: m[2].trim(), act: m[3], dir: m[4] || '', from: m[5].trim() }));
    const sshPort = (t.session && t.session.port) || 22;
    const port = h('input', { placeholder: '80, 443, 8000:8100', spellcheck: 'false' }), proto = h('select', {}, [['', 'TCP+UDP'], ['tcp', 'TCP'], ['udp', 'UDP']].map(([v, l]) => h('option', { value: v }, l)));
    const act = h('select', {}, [['allow', 'Разрешить'], ['deny', 'Запретить'], ['limit', 'Ограничить (от перебора)']].map(([v, l]) => h('option', { value: v }, l)));
    const from = h('input', { placeholder: 'любой (или IP / подсеть)', spellcheck: 'false' }), note = h('input', { placeholder: 'например: панель', spellcheck: 'false' });
    const run = async (cmd, msg) => { const w = await sx(t, cmd); if (w.code !== 0) return toast((w.err || w.out).trim(), 7000); toast(msg); reload(); };
    box.append(
      h('div', { class: 'p14bar' }, h('span', { class: 'pill ' + (active ? 'on' : 'off') }, active ? '● Включён' : '○ Выключен'), h('span', { class: 'grow' }),
        active ? btn('Выключить файрвол', () => confirm('Выключить файрвол? Сервер станет открыт для всех портов.') && run('ufw disable', 'Файрвол выключен'), 'danger')
          : btn(`Включить (SSH-порт ${sshPort} будет разрешён)`, () => confirm(`Включить файрвол?\nПеред включением будет разрешён SSH-порт ${sshPort}, чтобы вы не потеряли доступ.`) && run(`ufw allow ${+sshPort}/tcp comment 'SSH (APEX Term)' && ufw --force enable`, 'Файрвол включён'), 'ok'),
        btn('⟳ Обновить', reload)),
      rules.length ? tbl(['№', 'Порт / куда', 'Действие', 'Откуда', ''], rules.map(x => h('tr', {}, h('td', {}, x.n), h('td', {}, h('code', {}, x.to)), h('td', {}, h('span', { class: 'pill ' + (x.act === 'ALLOW' ? 'on' : x.act === 'LIMIT' ? 'warn' : 'off') }, { ALLOW: 'разрешено', DENY: 'запрещено', REJECT: 'отклонено', LIMIT: 'ограничено' }[x.act] + (x.dir === 'OUT' ? ' (исход.)' : ''))), h('td', {}, x.from),
        h('td', { class: 'acts' }, btn('✕', () => { if (String(x.to).startsWith(String(sshPort)) && !confirm(`Это правило для SSH-порта ${sshPort}! Удалив его, можно потерять доступ. Точно удалить?`)) return; run(`ufw --force delete ${x.n}`, 'Правило удалено'); }, 'danger'))))) : h('div', { class: 'hint' }, active ? 'Правил нет.' : 'Правила появятся здесь.'),
      h('fieldset', { class: 'sgroup' }, h('legend', {}, 'Новое правило'),
        h('div', { class: 'p14form' }, h('label', {}, 'Действие', act), h('label', {}, 'Порт', port), h('label', {}, 'Протокол', proto), h('label', {}, 'Откуда', from), h('label', {}, 'Заметка', note),
          btn('＋ Добавить', () => {
            const p = port.value.trim(); if (!/^\d+(:\d+)?$/.test(p)) return toast('Порт: число или диапазон 8000:8100');
            if (p.includes(':') && !proto.value) return toast('Для диапазона портов выберите TCP или UDP');
            const f = from.value.trim(); if (f && !/^[\d.:/a-fA-F]+$/.test(f)) return toast('Откуда: IP или подсеть');
            const cm = note.value.trim() ? ` comment ${Q(note.value.trim().slice(0, 60))}` : '';
            run(f ? `ufw ${act.value} from ${f} to any port ${p}${proto.value ? ' proto ' + proto.value : ''}${cm}` : `ufw ${act.value} ${p}${proto.value ? '/' + proto.value : ''}${cm}`, 'Правило добавлено');
          }, 'ok')),
        h('div', { class: 'p14quick' }, 'Быстро: ', ...[['HTTP 80', '80/tcp'], ['HTTPS 443', '443/tcp'], ['SSH ' + sshPort, sshPort + '/tcp']].map(([l, v]) => btn(l, () => run(`ufw allow ${v}`, 'Разрешено: ' + v))))));
  });
}

// ================= Fail2ban =================
function openFail2ban() {
  panel('Fail2ban — защита от перебора паролей', 'fire', async (t, box, reload) => {
    busy(box);
    const r = await sx(t, `command -v fail2ban-client >/dev/null || { echo NO_F2B; exit 0; }; fail2ban-client status 2>&1; for j in $(fail2ban-client status 2>/dev/null | sed -n 's/.*Jail list:\\s*//p' | tr ',' ' '); do echo "@J $j"; fail2ban-client status $j; done`);
    box.innerHTML = '';
    if (/NO_F2B/.test(r.out)) {
      const pm = (await api.srvExec(t.id, pkgCmd)).out.trim();
      return box.append(h('div', { class: 'hint' }, 'Fail2ban не установлен. Он блокирует IP, которые подбирают пароль к SSH.'), btn('📦 Установить и включить', async () => runInTerm(t, (await sudoPrefix(t)) + 'sh -c ' + Q(installCmd(pm, 'fail2ban') + ' && systemctl enable --now fail2ban'), 'Установка в терминале — потом «Обновить»'), 'ok'), btn('⟳ Обновить', reload));
    }
    if (/Failed to access socket|not running|Connection refused/i.test(r.out)) return box.append(errBox('Fail2ban установлен, но не запущен.'), btn('▶ Запустить', async () => { const w = await sx(t, 'systemctl enable --now fail2ban'); toast(w.code ? w.err : 'Запущен'); setTimeout(reload, 1500); }, 'ok'));
    const jails = r.out.split('@J ').slice(1).map(b => {
      const name = b.split('\n')[0].trim(); const g = re => ((b.match(re) || [])[1] || '').trim();
      return { name, failed: g(/Currently failed:\s*(\d+)/), totalFailed: g(/Total failed:\s*(\d+)/), banned: g(/Currently banned:\s*(\d+)/), totalBanned: g(/Total banned:\s*(\d+)/), ips: g(/Banned IP list:\s*(.*)/).split(/\s+/).filter(Boolean) };
    });
    const run = async (cmd, msg) => { const w = await sx(t, cmd); if (w.code !== 0) return toast((w.err || w.out).trim(), 7000); toast(msg); reload(); };
    box.append(h('div', { class: 'p14bar' }, h('span', { class: 'pill on' }, '● Работает'), h('span', {}, `Правил (jail): ${jails.length}`), h('span', { class: 'grow' }), btn('⟳ Обновить', reload)));
    for (const j of jails) {
      const ip = h('input', { placeholder: 'IP для блокировки', spellcheck: 'false' });
      box.append(h('fieldset', { class: 'sgroup' }, h('legend', {}, `🛡 ${j.name}`),
        h('div', { class: 'p14stats' }, h('span', {}, 'Сейчас неудачных попыток: ', h('b', {}, j.failed)), h('span', {}, 'Всего попыток: ', h('b', {}, j.totalFailed)), h('span', {}, 'Заблокировано сейчас: ', h('b', { class: 'red' }, j.banned)), h('span', {}, 'Всего блокировок: ', h('b', {}, j.totalBanned))),
        j.ips.length ? h('div', { class: 'iplist' }, j.ips.map(x => h('span', { class: 'ipchip' }, x, h('button', { title: 'Разблокировать', onclick: () => run(`fail2ban-client set ${j.name} unbanip ${x}`, 'Разблокирован: ' + x) }, '✕')))) : h('div', { class: 'hint small left' }, 'Заблокированных IP нет.'),
        h('div', { class: 'p14form' }, ip, btn('⛔ Заблокировать', () => /^[\d.:a-fA-F/]+$/.test(ip.value.trim()) ? run(`fail2ban-client set ${j.name} banip ${ip.value.trim()}`, 'Заблокирован') : toast('Укажите IP')), j.ips.length ? btn('Разблокировать всех', () => confirm('Разблокировать все IP в ' + j.name + '?') && run(`for i in ${j.ips.join(' ')}; do fail2ban-client set ${j.name} unbanip $i; done`, 'Все разблокированы')) : null)));
    }
    if (!jails.length) box.append(h('div', { class: 'hint' }, 'Нет активных правил. Включите защиту SSH:'), btn('Включить защиту SSH (jail sshd)', () => run(`printf '[sshd]\\nenabled = true\\n' > /etc/fail2ban/jail.d/apex-sshd.local && systemctl restart fail2ban`, 'Защита SSH включена'), 'ok'));
  });
}

// ================= Пользователи сервера =================
function openUsers() {
  panel('Пользователи сервера', 'users', async (t, box, reload) => {
    busy(box);
    const r = await sx(t, `getent passwd | awk -F: '($3==0||$3>=1000)&&$1!="nobody"&&$1!~/^nixbld/{print $1":"$3":"$6":"$7}'; echo @G; getent group sudo wheel admin 2>/dev/null | cut -d: -f1,4; echo @S; for u in $(getent passwd | awk -F: '($3==0||$3>=1000)&&$1!="nobody"{print $1}'); do passwd -S $u 2>/dev/null; done; echo @L; lastlog 2>/dev/null | tail -n +2; echo @K; for u in $(getent passwd | awk -F: '($3==0||$3>=1000)&&$1!="nobody"{print $1":"$6}'); do n=\${u%%:*}; d=\${u#*:}; [ -f $d/.ssh/authorized_keys ] && echo "$n $(grep -c . $d/.ssh/authorized_keys)"; done`);
    box.innerHTML = '';
    if (r.code !== 0 && !r.out) return box.append(errBox(r.err));
    const parts = r.out.split(/^@[GSLK]$/m);
    const allUsers = (parts[0] || '').trim().split('\n').filter(Boolean).map(l => { const [name, uid, home, shell] = l.split(':'); return { name, uid: +uid, home, shell }; });
    const sysU = u => u.uid !== 0 && /nologin|false$/.test(u.shell);
    const users = openUsers.all ? allUsers : allUsers.filter(u => !sysU(u));
    const sudoers = new Set(); let sudoGroup = 'sudo';
    for (const l of (parts[1] || '').trim().split('\n').filter(Boolean)) { const [g, m] = l.split(':'); if (g !== 'sudo' && !(parts[1] || '').includes('sudo:')) sudoGroup = g; (m || '').split(',').filter(Boolean).forEach(x => sudoers.add(x)); }
    const locked = new Set((parts[2] || '').split('\n').filter(l => /^\S+\s+L\b/.test(l)).map(l => l.split(/\s+/)[0]));
    const last = {}; for (const l of (parts[3] || '').split('\n')) { const m = l.match(/^(\S+)\s+(.*)$/); if (m) last[m[1]] = /Never logged in|Никогда/i.test(m[2]) ? 'никогда' : m[2].replace(/^\S+\s+\S+\s+/, '').replace(/\s+\+\d{4}.*/, '').trim(); }
    const keys = {}; for (const l of (parts[4] || '').split('\n')) { const m = l.trim().split(' '); if (m[1]) keys[m[0]] = +m[1]; }
    const run = async (cmd, msg, o = {}) => { const w = await sx(t, cmd, o); if (w.code !== 0) return toast((w.err || w.out).trim() || 'Ошибка', 7000); toast(msg); reload(); };
    const setPass = async u => {
      const p1 = await askSecret(`Новый пароль для ${u}`); if (!p1) return;
      run('chpasswd', 'Пароль изменён', { stdin: `${u}:${p1}\n` });
    };
    const allChk = h('input', { type: 'checkbox', checked: !!openUsers.all, onchange: () => { openUsers.all = allChk.checked; reload(); } });
    box.append(h('div', { class: 'p14bar' }, h('span', {}, `Пользователей: ${users.length}`), allUsers.some(sysU) ? h('label', { class: 'chk' }, allChk, `Показать служебных (${allUsers.filter(sysU).length})`) : null, h('span', { class: 'grow' }), btn('⟳ Обновить', reload)),
      tbl(['Пользователь', 'UID', 'Права', 'Состояние', 'SSH-ключей', 'Последний вход', ''], users.map(u => h('tr', { class: locked.has(u.name) ? 'off' : '' },
        h('td', {}, h('b', {}, u.name), h('div', { class: 'dim small' }, u.home + ' · ' + u.shell.split('/').pop())), h('td', {}, u.uid),
        h('td', {}, u.uid === 0 ? h('span', { class: 'pill warn' }, 'root') : sudoers.has(u.name) ? h('span', { class: 'pill on' }, 'sudo') : 'обычный'),
        h('td', {}, locked.has(u.name) ? h('span', { class: 'pill off', title: 'Вход по паролю закрыт. Вход по SSH-ключу при этом работает.' }, 'пароль закрыт') : h('span', { class: 'pill on' }, 'активен')), h('td', {}, keys[u.name] || '—'), h('td', { class: 'small' }, last[u.name] || '—'),
        h('td', { class: 'acts' }, btn('🔑 Пароль', () => setPass(u.name)),
          u.uid !== 0 ? btn(sudoers.has(u.name) ? '− sudo' : '+ sudo', () => run(sudoers.has(u.name) ? `gpasswd -d ${u.name} ${sudoGroup}` : `usermod -aG ${sudoGroup} ${u.name}`, sudoers.has(u.name) ? 'Права sudo сняты' : 'Права sudo выданы')) : null,
          u.uid !== 0 ? btn(locked.has(u.name) ? 'Открыть' : 'Закрыть пароль', () => run(`usermod ${locked.has(u.name) ? '-U' : '-L'} ${u.name}`, locked.has(u.name) ? 'Разблокирован' : 'Заблокирован')) : null,
          u.uid !== 0 && u.name !== (t.session && t.session.user) ? btn('✕', () => confirm(`Удалить пользователя ${u.name} вместе с домашней папкой ${u.home}?\nЭто нельзя отменить.`) && run(`userdel -r ${u.name}`, 'Пользователь удалён'), 'danger') : null)))));
    const nn = h('input', { placeholder: 'имя (латиница)', spellcheck: 'false' }), np = h('input', { type: 'password', placeholder: 'пароль' }), ns = h('input', { type: 'checkbox' }), sh = h('select', {}, ['/bin/bash', '/bin/sh', '/usr/sbin/nologin'].map(x => h('option', { value: x }, x)));
    box.append(h('fieldset', { class: 'sgroup' }, h('legend', {}, 'Новый пользователь'),
      h('div', { class: 'p14form' }, h('label', {}, 'Имя', nn), h('label', {}, 'Пароль', np), h('label', {}, 'Оболочка', sh), h('label', { class: 'chk' }, ns, 'Права sudo'),
        btn('＋ Создать', () => {
          const n = nn.value.trim(); if (!/^[a-z_][a-z0-9_-]{0,31}$/.test(n)) return toast('Имя: маленькие латинские буквы, цифры, _ и -');
          if (np.value.length < 6) return toast('Пароль — минимум 6 символов');
          run(`useradd -m -s ${sh.value} ${n}${ns.checked ? ` && usermod -aG ${sudoGroup} ${n}` : ''} && chpasswd`, 'Пользователь создан', { stdin: `${n}:${np.value}\n` });
        }, 'ok'))));
  });
}
function askSecret(title) {
  return new Promise(res => {
    const a = h('input', { type: 'password', placeholder: 'пароль' }), b = h('input', { type: 'password', placeholder: 'ещё раз' });
    const d = h('div', { class: 'modal show', style: 'z-index:70' }, h('div', { class: 'dlg' }, h('div', { class: 'dlgtitle' }, title), h('div', { class: 'dlgbody' }, a, b),
      h('div', { class: 'dlgfoot' }, h('button', { class: 'btn ok', onclick: () => { if (a.value.length < 6) return toast('Минимум 6 символов'); if (a.value !== b.value) return toast('Пароли не совпадают'); d.remove(); res(a.value); } }, 'OK'), h('button', { class: 'btn', onclick: () => { d.remove(); res(null); } }, 'Отмена'))));
    document.body.append(d); a.focus();
  });
}

// ================= Установка программ в 1 клик =================
const RECIPES = [
  ['nginx', 'Nginx', 'веб-сервер и прокси', 'nginx', pm => installCmd(pm, 'nginx') + ' && systemctl enable --now nginx'],
  ['docker', 'Docker + Compose', 'контейнеры', 'docker', () => 'curl -fsSL https://get.docker.com | sh && systemctl enable --now docker'],
  ['node', 'Node.js LTS', 'JavaScript на сервере', 'node', pm => pm === 'apt-get' ? 'curl -fsSL https://deb.nodesource.com/setup_lts.x | bash - && apt-get install -y nodejs' : installCmd(pm, 'nodejs npm')],
  ['certbot', 'Certbot (SSL)', 'бесплатные сертификаты Let\'s Encrypt', 'certbot', pm => installCmd(pm, pm === 'apt-get' ? 'certbot python3-certbot-nginx' : 'certbot')],
  ['python3', 'Python 3 + pip', 'скрипты и боты', 'python3', pm => installCmd(pm, pm === 'apt-get' ? 'python3 python3-pip python3-venv' : 'python3 python3-pip')],
  ['git', 'Git', 'системы контроля версий', 'git', pm => installCmd(pm, 'git')],
  ['htop', 'htop', 'наглядный диспетчер процессов', 'htop', pm => installCmd(pm, 'htop')],
  ['btop', 'btop', 'красивый монитор ресурсов', 'btop', pm => installCmd(pm, 'btop')],
  ['fail2ban', 'Fail2ban', 'защита от перебора паролей', 'fail2ban-client', pm => installCmd(pm, 'fail2ban') + ' && systemctl enable --now fail2ban'],
  ['ufw', 'UFW', 'простой файрвол', 'ufw', pm => installCmd(pm, 'ufw')],
  ['mariadb', 'MariaDB (MySQL)', 'база данных', 'mariadb', pm => installCmd(pm, pm === 'apt-get' ? 'mariadb-server' : 'mariadb-server') + ' && systemctl enable --now mariadb'],
  ['postgres', 'PostgreSQL', 'база данных', 'psql', pm => installCmd(pm, pm === 'apt-get' ? 'postgresql' : 'postgresql-server') + ' && (systemctl enable --now postgresql || true)'],
  ['redis', 'Redis', 'быстрый кэш', 'redis-server', pm => installCmd(pm, pm === 'apt-get' ? 'redis-server' : 'redis')],
  ['mc', 'Midnight Commander', 'файловый менеджер в терминале', 'mc', pm => installCmd(pm, 'mc')],
  ['tmux', 'tmux', 'сессии, которые не обрываются', 'tmux', pm => installCmd(pm, 'tmux')],
  ['ncdu', 'ncdu', 'что занимает место на диске', 'ncdu', pm => installCmd(pm, 'ncdu')],
  ['zip', 'zip / unzip', 'архивы', 'unzip', pm => installCmd(pm, 'zip unzip')],
  ['curl', 'curl, wget, net-tools', 'сетевые утилиты', 'wget', pm => installCmd(pm, 'curl wget net-tools')],
  ['speedtest', 'Speedtest', 'проверка скорости сервера', 'speedtest-cli', pm => installCmd(pm, 'speedtest-cli')],
  ['vnstat', 'vnStat', 'статистика трафика', 'vnstat', pm => installCmd(pm, 'vnstat') + ' && systemctl enable --now vnstat']
];
function openInstaller() {
  panel('Установка программ в 1 клик', 'pkg', async (t, box, reload) => {
    busy(box, 'Проверяю, что уже установлено…');
    const r = await api.srvExec(t.id, `${pkgCmd}; echo @; for c in ${RECIPES.map(x => x[3]).join(' ')}; do command -v $c >/dev/null 2>&1 && echo $c; done; echo @; . /etc/os-release 2>/dev/null; echo "$PRETTY_NAME"`);
    const [pmRaw, have, os] = r.out.split('@\n'); const pm = (pmRaw || '').trim(); const inst = new Set((have || '').split('\n').filter(Boolean));
    box.innerHTML = '';
    box.append(h('div', { class: 'p14bar' }, h('span', {}, `Система: ${(os || '').trim() || 'неизвестно'} · пакеты: ${pm || 'не найден'}`), h('span', { class: 'grow' }), btn('⟳ Обновить', reload)),
      h('p', { class: 'hint small left' }, 'Установка идёт в терминале активной вкладки — видно весь процесс. Можно выбрать несколько.'));
    const grid = h('div', { class: 'recgrid' }); const picked = new Set();
    for (const [id, name, desc, bin] of RECIPES) {
      const ok = inst.has(bin);
      const card = h('label', { class: 'reccard' + (ok ? ' have' : '') }, h('input', { type: 'checkbox', disabled: ok, onchange: e => e.target.checked ? picked.add(id) : picked.delete(id) }), h('div', {}, h('b', {}, name), h('div', { class: 'dim small' }, desc)), ok ? h('span', { class: 'pill on' }, '✓ есть') : null);
      grid.append(card);
    }
    box.append(grid, h('div', { class: 'p14bar' }, h('span', { class: 'grow' }), btn('📦 Установить выбранное', async () => {
      if (!picked.size) return toast('Отметьте, что установить');
      if (!pm) return toast('Не удалось определить менеджер пакетов');
      const cmds = RECIPES.filter(x => picked.has(x[0])).map(x => x[4](pm));
      if (!confirm('Установить: ' + RECIPES.filter(x => picked.has(x[0])).map(x => x[1]).join(', ') + '?')) return;
      hideModal('#dlgTool'); runInTerm(t, (await sudoPrefix(t)) + 'sh -c ' + Q(cmds.join(' && ') + ' && echo && echo "✔ Готово: установлено"'), 'Установка запущена в терминале');
      if (window.ach) ach('installer');
    }, 'ok')));
  });
}

// ================= SSL-сертификаты =================
function openSsl() {
  panel('SSL-сертификаты', 'ssl', async (t, box, reload) => {
    busy(box);
    const r = await sx(t, `command -v certbot >/dev/null && echo HAS_CERTBOT; for d in /etc/letsencrypt/live/*/; do [ -f "$d/cert.pem" ] && echo "C|$(basename "$d")|$(openssl x509 -enddate -noout -in "$d/cert.pem" | cut -d= -f2)|$(openssl x509 -noout -ext subjectAltName -in "$d/cert.pem" 2>/dev/null | tail -1 | tr -d ' ')"; done; systemctl list-timers 2>/dev/null | grep -q certbot && echo TIMER`);
    box.innerHTML = '';
    const certs = r.out.split('\n').filter(l => l.startsWith('C|')).map(l => { const [, name, end, alt] = l.split('|'); const d = new Date(end); return { name, end: d, days: Math.floor((d - Date.now()) / 864e5), alt: (alt || '').replace(/DNS:/g, '') }; });
    const hasCb = /HAS_CERTBOT/.test(r.out), timer = /TIMER/.test(r.out);
    const pre = await sudoPrefix(t);
    box.append(h('div', { class: 'p14bar' }, h('span', { class: 'pill ' + (hasCb ? 'on' : 'off') }, hasCb ? 'Certbot установлен' : 'Certbot не установлен'), hasCb ? h('span', { class: 'pill ' + (timer ? 'on' : 'warn') }, timer ? 'Автопродление включено' : 'Автопродление не найдено') : null, h('span', { class: 'grow' }),
      hasCb ? btn('⟳ Продлить все', () => { hideModal('#dlgTool'); runInTerm(t, pre + 'certbot renew', 'Продление в терминале'); }) : btn('📦 Установить Certbot', () => openInstaller()), hasCb ? btn('Проверка продления (без изменений)', () => { hideModal('#dlgTool'); runInTerm(t, pre + 'certbot renew --dry-run'); }) : null, btn('⟳ Обновить', reload)));
    box.append(certs.length ? tbl(['Домен', 'Действует до', 'Осталось', 'Имена'], certs.map(c => h('tr', {}, h('td', {}, h('b', {}, c.name)), h('td', {}, c.end.toLocaleDateString('ru')), h('td', {}, h('span', { class: 'pill ' + (c.days > 20 ? 'on' : c.days > 7 ? 'warn' : 'off') }, c.days < 0 ? 'истёк!' : c.days + ' дн.')), h('td', { class: 'small' }, c.alt))))
      : h('div', { class: 'hint' }, 'Сертификатов Let\'s Encrypt на сервере нет.'));
    const dom = h('input', { placeholder: 'example.com', spellcheck: 'false' }), mail = h('input', { placeholder: 'email для уведомлений', spellcheck: 'false' }), mode = h('select', {}, [['nginx', 'для Nginx (сам настроит)'], ['standalone', 'без веб-сервера (порт 80 свободен)']].map(([v, l]) => h('option', { value: v }, l)));
    box.append(h('fieldset', { class: 'sgroup' }, h('legend', {}, 'Получить новый сертификат'), h('div', { class: 'p14form' }, h('label', {}, 'Домен', dom), h('label', {}, 'Email', mail), h('label', {}, 'Способ', mode),
      btn('🔒 Получить', () => {
        const d = dom.value.trim().toLowerCase(); if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) return toast('Укажите домен'); if (!hasCb) return toast('Сначала установите Certbot');
        hideModal('#dlgTool'); runInTerm(t, `${pre}certbot --${mode.value} -d ${d} ${mail.value.trim() ? '-m ' + Q(mail.value.trim()) : '--register-unsafely-without-email'} --agree-tos -n`, 'Certbot запущен в терминале');
      }, 'ok')), h('p', { class: 'hint small left' }, 'Домен должен уже указывать на IP этого сервера (A-запись в DNS).')));
    const rd = h('input', { placeholder: 'любой сайт, например google.com', spellcheck: 'false' }), out = h('div', {});
    box.append(h('fieldset', { class: 'sgroup' }, h('legend', {}, 'Проверить сертификат любого сайта'), h('div', { class: 'p14form' }, rd, btn('Проверить', async () => { out.textContent = '⏳'; const x = await api.sslCheck(rd.value.trim().replace(/^https?:\/\//, '').split('/')[0]); out.innerHTML = ''; out.append(sslResult(x)); })), out));
  });
}
function sslResult(x) {
  if (!x.ok) return errBox(x.error);
  return h('div', { class: 'p14stats' }, h('span', {}, 'Для: ', h('b', {}, x.subject || '—')), h('span', {}, 'Выдан: ', h('b', {}, x.issuer || '—')), h('span', {}, 'До: ', h('b', {}, new Date(x.to).toLocaleDateString('ru'))),
    h('span', { class: 'pill ' + (x.days > 20 ? 'on' : x.days > 7 ? 'warn' : 'off') }, x.days < 0 ? 'истёк' : `осталось ${x.days} дн.`), h('span', { class: 'pill ' + (x.trusted ? 'on' : 'off') }, x.trusted ? 'доверенный' : 'не доверенный: ' + x.error));
}

// ================= Сеть: WHOIS, чёрные списки, SSL =================
function toolWhois(preset) {
  const inp = h('input', { placeholder: 'домен или IP', value: preset || '', spellcheck: 'false' }), out = h('pre', { class: 'toolout tall' });
  const go = async () => { out.textContent = '⏳ Запрос…'; const r = await api.whois(inp.value); out.textContent = r.ok ? r.text.trim() : '⚠ ' + r.error; };
  inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  toolDialog('WHOIS — кому принадлежит домен или IP', h('div', { class: 'toolrow' }, inp, h('button', { class: 'btn ok', onclick: go }, 'Узнать')), out);
  if (preset) go(); else inp.focus();
}
function toolDnsbl(preset) {
  const inp = h('input', { placeholder: 'IP сервера или домен', value: preset || '', spellcheck: 'false' }), out = h('div', {});
  const go = async () => {
    out.innerHTML = '⏳ Проверяю в чёрных списках…'; const r = await api.dnsbl(inp.value);
    out.innerHTML = ''; if (!r.ok) return out.append(errBox(r.error));
    const bad = r.rows.filter(x => x.listed).length;
    out.append(h('p', {}, `IP ${r.ip}: `, h('b', { class: bad ? 'red' : 'green' }, bad ? `найден в ${bad} списках из ${r.rows.length}` : `чистый — нет ни в одном из ${r.rows.length} списков ✓`)),
      tbl(['Список', 'Результат'], r.rows.map(x => h('tr', {}, h('td', {}, x.zone), h('td', {}, x.listed ? h('span', { class: 'pill off' }, 'в списке ' + x.code) : x.error ? h('span', { class: 'dim' }, 'нет ответа') : h('span', { class: 'pill on' }, 'чисто'))))),
      h('p', { class: 'hint small left' }, 'Если IP в списке — письма с сервера могут попадать в спам, а некоторые сайты блокировать доступ.'));
  };
  inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  toolDialog('Проверка IP по чёрным спискам', h('div', { class: 'toolrow' }, inp, h('button', { class: 'btn ok', onclick: go }, 'Проверить')), out);
  if (preset) go(); else inp.focus();
}
function toolSsl(preset) {
  const inp = h('input', { placeholder: 'домен, например example.com', value: preset || '', spellcheck: 'false' }), port = h('input', { value: '443', style: 'max-width:80px' }), out = h('div', {});
  const go = async () => { out.textContent = '⏳'; const r = await api.sslCheck(inp.value.trim().replace(/^https?:\/\//, '').split('/')[0], +port.value); out.innerHTML = ''; out.append(sslResult(r)); };
  inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  toolDialog('Проверка SSL-сертификата', h('div', { class: 'toolrow' }, inp, port, h('button', { class: 'btn ok', onclick: go }, 'Проверить')), out);
  if (preset) go(); else inp.focus();
}

// ================= Генератор паролей (новый) =================
const WORDS = 'apple river stone cloud tiger maple ocean pixel rocket silver forest candle orbit falcon garden harbor island jungle kettle lemon marble nectar olive panda quartz raven saddle tunnel violet walnut yonder zebra anchor bamboo cactus dragon ember frost glacier hazel iris jasper koala lotus meadow nova opal pepper quill rhythm sierra tundra umbra vortex willow xenon yarrow zenith comet delta echo'.split(' ');
toolPassgen = function () {
  const len = h('input', { type: 'range', min: '6', max: '64', value: '20' }), lenV = h('b', {}, '20');
  const ck = (l, on = true) => { const c = h('input', { type: 'checkbox', checked: on }); return [c, h('label', { class: 'chk' }, c, l)]; };
  const [U, uL] = ck('A-Z'), [Lw, lL] = ck('a-z'), [D, dL] = ck('0-9'), [Sy, sL] = ck('!@#$%'), [Am, aL] = ck('Без похожих (0/O, l/1)');
  const mode = h('select', {}, h('option', { value: 'chars' }, 'Символы'), h('option', { value: 'words' }, 'Слова (легко запомнить)'), h('option', { value: 'pin' }, 'PIN-код'));
  const list = h('div', { class: 'pwlist' }), meter = h('div', { class: 'pwmeter' }, h('i'));
  const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
  const one = () => {
    const n = +len.value;
    if (mode.value === 'pin') return Array.from({ length: Math.min(n, 12) }, () => rnd(10)).join('');
    if (mode.value === 'words') { const k = Math.max(3, Math.round(n / 5)); return Array.from({ length: k }, () => { const w = WORDS[rnd(WORDS.length)]; return w[0].toUpperCase() + w.slice(1); }).join('-') + '-' + rnd(100); }
    let A = (U.checked ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '') + (Lw.checked ? 'abcdefghijklmnopqrstuvwxyz' : '') + (D.checked ? '0123456789' : '') + (Sy.checked ? '!@#$%^&*-_=+?' : '');
    if (Am.checked) A = A.replace(/[0OIl1o]/g, '');
    if (!A) A = 'abcdefghijkmnpqrstuvwxyz';
    return Array.from({ length: n }, () => A[rnd(A.length)]).join('');
  };
  const strength = p => { let pool = 0; if (/[a-z]/.test(p)) pool += 26; if (/[A-Z]/.test(p)) pool += 26; if (/\d/.test(p)) pool += 10; if (/[^\w]/.test(p)) pool += 13; return Math.round(p.length * Math.log2(pool || 1)); };
  const gen = () => {
    lenV.textContent = len.value; list.innerHTML = '';
    const arr = Array.from({ length: 5 }, one); const bits = mode.value === 'words' ? Math.round((arr[0].split('-').length - 1) * Math.log2(WORDS.length) + 6.6) : strength(arr[0]);
    const lv = bits < 40 ? ['слабый', '#e5484d', 25] : bits < 64 ? ['средний', '#f5a524', 55] : bits < 90 ? ['надёжный', '#3ddc84', 80] : ['очень надёжный', '#22c55e', 100];
    meter.firstChild.style.cssText = `width:${lv[2]}%;background:${lv[1]}`; meter.title = `${lv[0]} (~${bits} бит)`; meter.dataset.l = lv[0];
    for (const p of arr) list.append(h('div', { class: 'pwrow' }, h('code', {}, p), h('button', { class: 'btn mini', onclick: () => { api.clipWrite(p); toast('Скопировано'); } }, '⎘'), h('button', { class: 'btn mini', title: 'Сохранить в сейф', onclick: () => window.vaultEdit && vaultEdit({ secret: p, kind: 'password' }) }, '🔐')));
  };
  [len, U, Lw, D, Sy, Am, mode].forEach(x => x.oninput = x.onchange = gen);
  toolDialog('Генератор паролей', h('div', { class: 'toolrow wrap' }, mode, h('span', {}, 'Длина '), len, lenV, uL, lL, dL, sL, aL, h('button', { class: 'btn ok', onclick: gen }, '⟳ Ещё')), meter, list);
  gen();
};

// ================= Объяснение команд =================
const EXPLAIN = {
  ls: 'показать файлы в папке', cd: 'перейти в папку', pwd: 'показать текущую папку', cat: 'вывести содержимое файла', less: 'просмотр файла с прокруткой (q — выход)', head: 'первые строки файла', tail: 'последние строки файла', touch: 'создать пустой файл / обновить дату',
  mkdir: 'создать папку', rmdir: 'удалить пустую папку', rm: 'удалить файлы', cp: 'копировать', mv: 'переместить / переименовать', ln: 'создать ссылку', find: 'искать файлы', grep: 'искать текст', locate: 'быстро найти файл по имени',
  chmod: 'изменить права доступа', chown: 'сменить владельца', sudo: 'выполнить от имени root', su: 'сменить пользователя', passwd: 'сменить пароль', useradd: 'создать пользователя', usermod: 'изменить пользователя', userdel: 'удалить пользователя', id: 'показать UID и группы', whoami: 'кто я',
  ps: 'список процессов', top: 'монитор процессов', htop: 'наглядный монитор процессов', kill: 'завершить процесс', killall: 'завершить процессы по имени', pkill: 'завершить процессы по шаблону', nohup: 'запустить, чтобы не завершилось при выходе', screen: 'сессия, которая живёт после отключения', tmux: 'сессии и окна в терминале',
  df: 'место на дисках', du: 'размер папок', free: 'память (RAM)', uptime: 'сколько работает сервер и нагрузка', uname: 'информация о системе', lscpu: 'информация о процессоре', lsblk: 'список дисков', mount: 'подключить диск', umount: 'отключить диск', fdisk: 'разметка дисков', reboot: 'перезагрузить сервер', shutdown: 'выключить / перезагрузить сервер', date: 'дата и время', timedatectl: 'часовой пояс и время', hostnamectl: 'имя сервера',
  systemctl: 'управление службами', journalctl: 'журнал системы', service: 'управление службами (старый способ)', crontab: 'расписание задач',
  apt: 'менеджер пакетов (Debian/Ubuntu)', 'apt-get': 'менеджер пакетов (Debian/Ubuntu)', dnf: 'менеджер пакетов (Fedora/RHEL)', yum: 'менеджер пакетов (CentOS)', snap: 'пакеты snap', pip: 'пакеты Python', pip3: 'пакеты Python', npm: 'пакеты Node.js', dpkg: 'установка .deb',
  ip: 'сеть: адреса, маршруты', ifconfig: 'сетевые интерфейсы (старый)', ping: 'проверить доступность хоста', traceroute: 'путь до хоста', mtr: 'пинг + трассировка', ss: 'открытые порты и соединения', netstat: 'порты и соединения (старый)', curl: 'HTTP-запрос / скачать', wget: 'скачать файл', dig: 'DNS-запрос', nslookup: 'DNS-запрос', ssh: 'подключиться к серверу', scp: 'копировать файлы по SSH', rsync: 'синхронизировать файлы', ufw: 'файрвол', iptables: 'правила файрвола', nft: 'правила файрвола (nftables)',
  tar: 'архивы .tar / .tar.gz', zip: 'создать zip', unzip: 'распаковать zip', gzip: 'сжать файл', gunzip: 'распаковать .gz',
  docker: 'контейнеры Docker', 'docker-compose': 'запуск нескольких контейнеров', git: 'контроль версий', nano: 'простой текстовый редактор', vim: 'редактор vim (:q — выход)', vi: 'редактор vi (:q — выход)', echo: 'вывести текст', export: 'задать переменную окружения', source: 'выполнить файл в текущей оболочке', alias: 'короткое имя для команды', history: 'история команд', clear: 'очистить экран', exit: 'выйти', man: 'справка по команде', which: 'где находится программа', wc: 'посчитать строки/слова', sort: 'сортировка', uniq: 'убрать повторы', awk: 'обработка столбцов текста', sed: 'замена текста', xargs: 'передать строки как аргументы', tee: 'вывести и записать в файл', watch: 'повторять команду каждые N секунд', certbot: 'SSL-сертификаты Let\'s Encrypt', nginx: 'веб-сервер', openssl: 'шифрование и сертификаты', 'fail2ban-client': 'управление Fail2ban', speedtest: 'тест скорости', 'speedtest-cli': 'тест скорости', vnstat: 'статистика трафика', lsof: 'кто держит файл / порт', dmesg: 'сообщения ядра', ncdu: 'что занимает место (наглядно)', bash: 'оболочка bash', sh: 'оболочка sh'
};
const FLAGS = {
  ls: { '-l': 'подробно', '-a': 'включая скрытые', '-h': 'размеры в КБ/МБ', '-t': 'по дате', '-R': 'с подпапками', '-S': 'по размеру' },
  rm: { '-r': 'вместе с папками', '-f': 'без вопросов', '-rf': 'папки без вопросов (осторожно!)', '-i': 'спрашивать' },
  cp: { '-r': 'с папками', '-a': 'с сохранением прав и дат', '-v': 'показывать что копируется' },
  tar: { '-c': 'создать архив', '-x': 'распаковать', '-z': 'gzip (.gz)', '-J': 'xz (.xz)', '-v': 'показывать файлы', '-f': 'имя архива', '-czf': 'создать .tar.gz', '-xzf': 'распаковать .tar.gz', '-xf': 'распаковать', '-C': 'в папку' },
  grep: { '-r': 'во всех файлах папки', '-i': 'без учёта регистра', '-n': 'с номерами строк', '-v': 'строки БЕЗ совпадения', '-l': 'только имена файлов', '-E': 'регулярные выражения' },
  ps: { aux: 'все процессы всех пользователей', '-ef': 'все процессы' },
  df: { '-h': 'в ГБ/МБ' }, du: { '-h': 'в ГБ/МБ', '-s': 'только итог', '-sh': 'итог в ГБ/МБ', '--max-depth=1': 'только первый уровень' }, free: { '-h': 'в ГБ/МБ', '-m': 'в МБ' },
  chmod: { '+x': 'сделать исполняемым', '-R': 'с подпапками', 755: 'владелец всё, остальные чтение+запуск', 644: 'владелец чтение+запись, остальные чтение', 600: 'только владелец' },
  systemctl: { status: 'состояние службы', start: 'запустить', stop: 'остановить', restart: 'перезапустить', reload: 'перечитать настройки', enable: 'автозапуск при загрузке', disable: 'убрать автозапуск', '--now': 'и сразу запустить/остановить', 'daemon-reload': 'перечитать файлы служб' },
  journalctl: { '-u': 'журнал службы', '-f': 'следить в реальном времени', '-n': 'последние N строк', '-p': 'уровень (err — ошибки)', '--since': 'начиная с даты', '--no-pager': 'без постраничного вывода' },
  docker: { ps: 'запущенные контейнеры', '-a': 'включая остановленные', logs: 'логи контейнера', exec: 'выполнить в контейнере', '-it': 'интерактивно', run: 'запустить новый контейнер', '-d': 'в фоне', stop: 'остановить', restart: 'перезапустить', rm: 'удалить', images: 'список образов', pull: 'скачать образ', compose: 'docker compose', up: 'поднять', down: 'остановить и удалить', '-p': 'проброс порта' },
  apt: { update: 'обновить список пакетов', upgrade: 'обновить пакеты', install: 'установить', remove: 'удалить', purge: 'удалить с настройками', autoremove: 'удалить ненужное', '-y': 'не спрашивать' },
  ss: { '-t': 'TCP', '-u': 'UDP', '-l': 'слушающие порты', '-p': 'с процессами', '-n': 'числами', '-tulpn': 'все открытые порты с программами' },
  curl: { '-I': 'только заголовки', '-L': 'следовать редиректам', '-o': 'сохранить в файл', '-O': 'сохранить с тем же именем', '-s': 'тихо', '-k': 'не проверять SSL', '-X': 'метод запроса', '-d': 'данные', '-H': 'заголовок', '-fsSL': 'тихо, с ошибками, с редиректами' },
  ssh: { '-p': 'порт', '-i': 'файл ключа', '-L': 'проброс порта', '-J': 'через промежуточный сервер' },
  git: { clone: 'скачать репозиторий', pull: 'получить изменения', push: 'отправить изменения', status: 'что изменено', commit: 'сохранить изменения', log: 'история', checkout: 'переключить ветку' },
  find: { '-name': 'по имени', '-iname': 'по имени без регистра', '-type': 'тип (f файл, d папка)', '-size': 'по размеру', '-mtime': 'по дате изменения', '-delete': 'удалить найденное', '-exec': 'выполнить для каждого' },
  kill: { '-9': 'убить принудительно', '-15': 'попросить завершиться' }, tail: { '-f': 'следить за файлом', '-n': 'последние N строк' }, head: { '-n': 'первые N строк' },
  chown: { '-R': 'с подпапками' }, mkdir: { '-p': 'с промежуточными папками' }, ln: { '-s': 'символическая ссылка' }, ufw: { allow: 'разрешить', deny: 'запретить', status: 'состояние', enable: 'включить', disable: 'выключить', delete: 'удалить правило' },
  rsync: { '-a': 'с сохранением всего', '-v': 'подробно', '-z': 'сжимать', '--delete': 'удалять лишнее', '-P': 'прогресс и докачка' }, wget: { '-O': 'имя файла', '-c': 'докачать', '-q': 'тихо' }, unzip: { '-o': 'перезаписывать', '-d': 'в папку' }, zip: { '-r': 'с папками' }
};
function explainCommand(cmdline) {
  const out = [];
  const parts = String(cmdline).trim().split(/\s*(\|\||&&|\||;)\s*/);
  for (const part of parts) {
    if (['|', '&&', '||', ';'].includes(part)) { out.push({ op: { '|': '→ передать вывод следующей команде', '&&': '→ затем, если успешно', '||': '→ иначе, если ошибка', ';': '→ затем' }[part] }); continue; }
    const tok = part.match(/"[^"]*"|'[^']*'|\S+/g) || []; if (!tok.length) continue;
    let i = 0; const pre = [];
    while (tok[i] && /^(sudo|nohup|time|env|watch)$/.test(tok[i])) pre.push(tok[i++]);
    const c = tok[i] || ''; const base = c.split('/').pop();
    const args = tok.slice(i + 1).map(a => {
      const F = FLAGS[base] || {};
      if (F[a]) return [a, F[a]];
      if (/^-[a-zA-Z]{2,}$/.test(a)) { const each = a.slice(1).split('').map(ch => F['-' + ch]).filter(Boolean); if (each.length) return [a, each.join(', ')]; }
      if (/^>{1,2}/.test(a)) return [a, a.startsWith('>>') ? 'дописать вывод в файл' : 'записать вывод в файл (перезаписать)'];
      if (a === '2>&1') return [a, 'ошибки туда же, куда и вывод'];
      if (a === '/dev/null') return [a, 'никуда (выбросить)'];
      return [a, ''];
    });
    out.push({ pre, cmd: c, desc: EXPLAIN[base] || '', args });
  }
  return out;
}
function toolExplain(preset) {
  const inp = h('input', { value: preset || '', placeholder: 'например: tar -czf backup.tar.gz /etc && ls -lh', spellcheck: 'false' }), out = h('div', { class: 'explain' });
  const go = () => {
    out.innerHTML = '';
    const ex = explainCommand(inp.value); if (!ex.length) return;
    let unknown = 0;
    for (const e of ex) {
      if (e.op) { out.append(h('div', { class: 'exop' }, e.op)); continue; }
      if (!e.desc) unknown++;
      out.append(h('div', { class: 'excmd' }, h('div', {}, e.pre.length ? h('span', { class: 'pill warn' }, e.pre.join(' ') + (e.pre.includes('sudo') ? ' — от имени root' : '')) : null, h('code', { class: 'big' }, e.cmd), ' — ', h('b', {}, e.desc || 'нет в справочнике')),
        e.args.length ? h('ul', {}, e.args.map(([a, d]) => h('li', {}, h('code', {}, a), d ? ' — ' + d : ''))) : null));
    }
    if (/\brm\s+-[a-z]*r[a-z]*f?\s+\/(\s|$)|mkfs|dd\s+if=.*of=\/dev\/|:\(\)\s*\{|chmod\s+-R\s+777\s+\//.test(inp.value)) out.prepend(h('div', { class: 'p14err' }, '⚠ ОПАСНАЯ КОМАНДА: может уничтожить данные или систему!'));
    if (unknown) out.append(h('p', { class: 'hint small left' }, 'Подробнее о незнакомой команде: man <команда> или <команда> --help'));
    if (window.ach) ach('explain');
  };
  inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  toolDialog('Что делает команда?', h('div', { class: 'toolrow' }, inp, h('button', { class: 'btn ok', onclick: go }, 'Объяснить')), out);
  if (preset) go(); else inp.focus();
}

// ================= Терминал: скриншот, ссылки, прокрутка =================
async function termShot(t, mode) {
  if (!t || !t.wrap) return toast('Нет терминала');
  const r = t.wrap.getBoundingClientRect(), z = (sub('display').zoom || 1);
  const res = await api.capture({ x: r.left * z, y: r.top * z, width: r.width * z, height: r.height * z }, mode);
  if (res.ok) { toast(res.clip ? '📷 Скриншот скопирован в буфер обмена' : '📷 Сохранено: ' + res.path); if (window.ach) ach('screenshot'); }
}
function ipMenu(ev, ip) {
  menu(ev, [{ label: `⎘ Копировать ${ip}`, fn: () => { api.clipWrite(ip); toast('Скопировано'); } }, { label: '📡 Пинг', fn: () => netTool('ping', ip) }, { label: '🔗 Подключиться по SSH', fn: () => openSshTab({ quick: { host: ip, port: 22, user: sub('ssh').defaultUser || 'root' }, title: ip }) },
    { label: '🔎 WHOIS', fn: () => toolWhois(ip) }, { label: '🚫 Проверить по чёрным спискам', fn: () => toolDnsbl(ip) }]);
}
function enhanceTerm(t) {
  const term = t.term; if (!term || t._enh) return; t._enh = true;
  try { term.options.smoothScrollDuration = sub('term').smooth === false ? 0 : 110; } catch { }
  const lineText = y => { const l = term.buffer.active.getLine(y - 1); return l ? l.translateToString(true) : ''; };
  const provider = (re, act, hover) => term.registerLinkProvider({
    provideLinks(y, cb) {
      if (sub('term').links === false) return cb(undefined);
      const text = lineText(y); const links = []; let m; re.lastIndex = 0;
      while ((m = re.exec(text))) { const s0 = m.index, val = m[0].replace(/[.,;:!?)\]]+$/, ''); links.push({ range: { start: { x: s0 + 1, y }, end: { x: s0 + val.length, y } }, text: val, activate: (ev, tx) => act(ev, tx), decorations: { underline: true, pointerCursor: true } }); }
      cb(links.length ? links : undefined);
    }
  });
  provider(/https?:\/\/[^\s"'<>`]+/g, (ev, url) => { if (ev.ctrlKey || sub('term').linkClick === 'click') api.openUrl(url); else toast('Ctrl + клик — открыть ссылку в браузере'); });
  provider(/\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/g, (ev, ip) => ipMenu(ev, ip));
}
const _openSshTab14 = openSshTab;
openSshTab = function (o) { const t = _openSshTab14(o); try { if (t && t.term) enhanceTerm(t); } catch (e) { console.error(e); } return t; };

// ================= Файлы: предпросмотр, поиск, архивы, корзина =================
const IMG = /\.(png|jpe?g|gif|webp|bmp|svg|ico|avif)$/i, VID = /\.(mp4|webm|ogv|mov|m4v|mkv)$/i, AUD = /\.(mp3|ogg|wav|m4a|flac|opus|aac)$/i;
const MIME = n => { const e = n.split('.').pop().toLowerCase(); return { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', ico: 'image/x-icon', avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', mov: 'video/mp4', m4v: 'video/mp4', mkv: 'video/webm', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4', flac: 'audio/flac', opus: 'audio/ogg', aac: 'audio/aac' }[e] || 'application/octet-stream'; };
const canExec = t => t && t.session ? ['ssh', 'sftp'].includes(t.session.type || 'ssh') : !!(t && t.quick);
async function previewFile(t, full) {
  const name = full.split('/').pop();
  toolDialog('Просмотр: ' + name, h('div', { class: 'hint' }, '⏳ Загружаю…'));
  const r = await api.sftpReadB64(t.id, full);
  const b = $('#toolBody'); b.innerHTML = '';
  if (!r.ok) return b.append(errBox(r.error));
  const bin = atob(r.b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([u8], { type: MIME(name) }));
  $('#dlgTool').addEventListener('closed', () => URL.revokeObjectURL(url), { once: true });
  const media = IMG.test(name) ? h('img', { src: url, class: 'pvmedia' }) : VID.test(name) ? h('video', { src: url, controls: true, autoplay: true, class: 'pvmedia' }) : h('audio', { src: url, controls: true, autoplay: true });
  b.append(h('div', { class: 'pvbox' }, media), h('div', { class: 'p14bar' }, h('span', { class: 'dim' }, `${fmtBytes(r.size)}`), h('span', { class: 'grow' }), btn('⤓ Скачать', () => sftpDownload(t, full))));
  if (IMG.test(name)) media.onload = () => b.querySelector('.dim').textContent = `${media.naturalWidth}×${media.naturalHeight} · ${fmtBytes(r.size)}`;
}
const _openEditor14 = openEditor;
openEditor = function (t, full, size) { if (IMG.test(full) || VID.test(full) || AUD.test(full)) return previewFile(t, full); return _openEditor14(t, full, size); };

function sftpSearch(t, dir) {
  if (!canExec(t)) return toast('Поиск работает в SSH/SFTP-сессиях');
  const name = h('input', { placeholder: 'имя файла, например *.conf или nginx', spellcheck: 'false' }), text = h('input', { placeholder: 'текст внутри файла (необязательно)', spellcheck: 'false' }), where = h('input', { value: dir, spellcheck: 'false' }), out = h('div', { class: 'srchres' });
  const go = async () => {
    const n = name.value.trim(), tx = text.value.trim(); if (!n && !tx) return toast('Укажите имя или текст');
    out.innerHTML = '⏳ Ищу…';
    const pat = n ? (/[*?]/.test(n) ? n : `*${n}*`) : '*';
    const cmd = tx ? `find ${Q(where.value)} -xdev -type f -iname ${Q(pat)} -size -20M 2>/dev/null | head -5000 | xargs -d '\\n' grep -IlF -- ${Q(tx)} 2>/dev/null | head -300` : `find ${Q(where.value)} -xdev -iname ${Q(pat)} 2>/dev/null | head -300`;
    const r = await api.srvExec(t.id, cmd, { timeout: 120000 });
    const list = r.out.split('\n').filter(Boolean);
    out.innerHTML = '';
    out.append(h('div', { class: 'dim small' }, list.length ? `Найдено: ${list.length}${list.length >= 300 ? ' (показаны первые 300)' : ''}` : 'Ничего не найдено'));
    for (const p of list) out.append(h('div', { class: 'srchrow', title: 'Открыть папку', onclick: () => { hideModal('#dlgTool'); showPane('sftp'); sftpLoad(t, p.replace(/\/[^/]+$/, '') || '/'); } }, ico('folder', 'xs'), h('code', {}, p), h('button', { class: 'btn mini', onclick: e => { e.stopPropagation(); hideModal('#dlgTool'); openEditor(t, p, 0); } }, 'Открыть')));
    if (window.ach) ach('search');
  };
  [name, text].forEach(x => x.onkeydown = e => { if (e.key === 'Enter') go(); });
  toolDialog('Поиск файлов на сервере', h('div', { class: 'p14form' }, h('label', {}, 'Имя', name), h('label', {}, 'Текст внутри', text), h('label', {}, 'Где', where), h('button', { class: 'btn ok', onclick: go }, '🔍 Найти')), out);
  name.focus();
}
async function sftpArchive(t, f, fmt) {
  const dir = f.full.replace(/\/[^/]+$/, '') || '/', n = f.full.split('/').pop();
  const cmd = fmt === 'zip' ? `cd ${Q(dir)} && command -v zip >/dev/null || { echo 'zip не установлен (apt install zip)'; exit 1; }; zip -rq ${Q(n + '.zip')} ${Q(n)}` : `cd ${Q(dir)} && tar -czf ${Q(n + '.tar.gz')} ${Q(n)}`;
  toast('⏳ Упаковываю…', 60000);
  const r = await api.srvExec(t.id, cmd, { timeout: 600000 });
  toast(r.code === 0 ? '📦 Архив создан: ' + n + (fmt === 'zip' ? '.zip' : '.tar.gz') : 'Ошибка: ' + (r.err || r.out), 6000); sftpLoad(t, t.sftpPath);
}
async function sftpExtract(t, f) {
  const dir = f.full.replace(/\/[^/]+$/, '') || '/', n = f.full.split('/').pop();
  const c = /\.(tar\.gz|tgz)$/i.test(n) ? `tar -xzf ${Q(n)}` : /\.tar\.xz$/i.test(n) ? `tar -xJf ${Q(n)}` : /\.tar\.bz2$/i.test(n) ? `tar -xjf ${Q(n)}` : /\.tar$/i.test(n) ? `tar -xf ${Q(n)}` : /\.zip$/i.test(n) ? `command -v unzip >/dev/null || { echo 'unzip не установлен (apt install unzip)'; exit 1; }; unzip -oq ${Q(n)}` : /\.gz$/i.test(n) ? `gunzip -k ${Q(n)}` : /\.7z$/i.test(n) ? `7z x -y ${Q(n)}` : /\.rar$/i.test(n) ? `unrar x -o+ ${Q(n)}` : null;
  if (!c) return toast('Неизвестный формат архива');
  toast('⏳ Распаковываю…', 60000);
  const r = await api.srvExec(t.id, `cd ${Q(dir)} && ${c}`, { timeout: 600000 });
  toast(r.code === 0 ? '📂 Распаковано' : 'Ошибка: ' + (r.err || r.out), 6000); sftpLoad(t, t.sftpPath);
}
const ARCH = /\.(tar\.gz|tgz|tar\.xz|tar\.bz2|tar|zip|gz|7z|rar)$/i;
const _sftpDelete14 = sftpDelete;
sftpDelete = async function (t, f) {
  if (!canExec(t) || sub('ssh').trash === false) return _sftpDelete14(t, f);
  if (!confirm(`Переместить «${f.name}» в корзину?\n(восстановить: правый клик в файлах → «Корзина»)`)) return;
  const r = await api.srvExec(t.id, `T=$HOME/.apex-trash; mkdir -p "$T"; id=$(date +%s)_$$; mv ${Q(f.full)} "$T/$id" && printf '%s|%s\\n' "$id" ${Q(f.full)} >> "$T/.index"`);
  setTimeout(() => window.trashSize && trashSize(t), 300);
  if (r.code !== 0) { if (confirm('В корзину не получилось (' + (r.err || '').trim() + '). Удалить насовсем?')) return _sftpDelete14(t, { ...f, __force: true }); return; }
  toast('🗑 Перемещено в корзину'); sftpLoad(t, t.sftpPath);
};
// 1.5.53: размер корзины на кнопке в SFTP
window.trashBadge = (t, bytes) => { t.trashBytes = bytes; const b = document.querySelector('#sftpTrashBtn .trashsz'); if (!b || (typeof sftpTab === 'function' && sftpTab() !== t)) return; b.hidden = !bytes; b.textContent = bytes ? fmtBytes(bytes) : ''; document.getElementById('sftpTrashBtn').title = bytes ? `Корзина сервера: ${fmtBytes(bytes)}` : 'Корзина сервера (пусто)'; };
window.trashSize = async t => { if (!canExec(t) || sub('ssh').trash === false) return; const r = await api.srvExec(t.id, 'du -sb "$HOME/.apex-trash" 2>/dev/null | cut -f1').catch(() => null); if (r) trashBadge(t, +((r.out || '').trim()) || 0); };
window.sftpTrash = sftpTrash;
async function sftpTrash(t) {
  if (!canExec(t)) return toast('Корзина работает в SSH/SFTP-сессиях');
  const load = async () => {
    const r = await api.srvExec(t.id, 'T=$HOME/.apex-trash; [ -f "$T/.index" ] && while IFS="|" read -r id p; do [ -e "$T/$id" ] && echo "$id|$p|$(du -sb "$T/$id" 2>/dev/null | cut -f1)"; done < "$T/.index"; true');
    const items = r.out.split('\n').filter(Boolean).map(l => { const [id, p, sz] = l.split('|'); return { id, p, size: +sz || 0, when: new Date(+id.split('_')[0] * 1000) }; }).reverse();
    const b = $('#toolBody'); b.innerHTML = '';
    const total = items.reduce((a, x) => a + x.size, 0);
    const days = parseInt(sub('ssh').trashDays ?? 30, 10) || 0;
    const autoSel = h('select', { class: 'sortsel', title: 'Автоочистка корзины' }, ...[['0', 'никогда'], ['7', '7 дней'], ['14', '14 дней'], ['30', '30 дней'], ['90', '90 дней']].map(([v, l]) => h('option', { value: v }, l)));
    autoSel.value = String(days); if (autoSel.selectedIndex < 0) autoSel.value = '30';
    autoSel.onchange = async () => { await saveSettings({ ssh: { ...sub('ssh'), trashDays: +autoSel.value } }); toast(+autoSel.value ? `Файлы старше ${autoSel.value} дней будут удаляться сами` : 'Автоочистка выключена'); load(); };
    const left = x => { if (!days) return '—'; const d = Math.ceil((x.when.getTime() + days * 86400000 - Date.now()) / 86400000); return d <= 0 ? 'сегодня' : d === 1 ? 'через 1 день' : `через ${d} дн.`; };
    if (window.trashBadge) trashBadge(t, total);
    b.append(h('div', { class: 'trashsum' }, h('span', { class: 'big' }, '🗑 ' + fmtBytes(total)), h('span', { class: 'dim' }, `${items.length} файл(ов) в корзине на сервере`), h('span', { class: 'grow' }), h('label', { class: 'sortbox' }, h('span', {}, '⏳ Удалять старше'), autoSel)));
    b.append(h('div', { class: 'p14bar' }, h('span', { class: 'small dim' }, days ? `Автоочистка: файл удаляется насовсем через ${days} дней после попадания в корзину (проверка при подключении, раз в день)` : 'Автоочистка выключена — файлы лежат, пока не очистишь вручную'), h('span', { class: 'grow' }), items.length ? btn('Очистить корзину', async () => { if (!confirm('Удалить всё из корзины насовсем?')) return; await api.srvExec(t.id, 'rm -rf "$HOME/.apex-trash"'); toast('Корзина очищена'); if (window.trashBadge) trashBadge(t, 0); load(); }, 'danger') : null),
      items.length ? tbl(['Файл', 'Откуда', 'Удалён', 'Удалится', 'Размер', ''], items.map(x => h('tr', {}, h('td', {}, h('b', {}, x.p.split('/').pop())), h('td', { class: 'small' }, x.p), h('td', { class: 'small' }, x.when.toLocaleString('ru')), h('td', { class: 'small' + (days && (x.when.getTime() + days * 86400000 - Date.now()) < 3 * 86400000 ? ' warnc' : '') }, left(x)), h('td', {}, fmtBytes(x.size)),
        h('td', { class: 'acts' }, btn('↩ Вернуть', async () => { const r2 = await api.srvExec(t.id, `T=$HOME/.apex-trash; [ -e ${Q(x.p)} ] && { echo 'На этом месте уже есть файл'; exit 1; }; mkdir -p "$(dirname ${Q(x.p)})" && mv "$T/${x.id}" ${Q(x.p)} && grep -v '^${x.id}|' "$T/.index" > "$T/.i2"; mv "$T/.i2" "$T/.index"`); toast(r2.code === 0 ? 'Восстановлено' : (r2.out || r2.err).trim()); load(); if (t.sftpPath) sftpLoad(t, t.sftpPath); }),
          btn('✕', async () => { if (!confirm('Удалить насовсем?')) return; await api.srvExec(t.id, `T=$HOME/.apex-trash; rm -rf "$T/${x.id}"; grep -v '^${x.id}|' "$T/.index" > "$T/.i2"; mv "$T/.i2" "$T/.index"`); load(); }, 'danger'))))) : h('div', { class: 'hint' }, 'Корзина пуста'));
  };
  toolDialog('Корзина сервера (~/.apex-trash)', h('div', { class: 'hint' }, '⏳'));
  load();
}

// ================= Пункты меню для X14 =================
window.X14 = window.X14 || {};
X14.fileItems = (t, f) => {
  const it = [];
  if (!f.dir && (IMG.test(f.name) || VID.test(f.name) || AUD.test(f.name))) it.push({ label: '👁 Просмотр', fn: () => previewFile(t, f.full) });
  if (canExec(t)) {
    if (!f.dir && ARCH.test(f.name)) it.push({ label: '📂 Распаковать сюда', fn: () => sftpExtract(t, f) });
    it.push({ label: '📦 Упаковать в .tar.gz', fn: () => sftpArchive(t, f, 'tgz') }, { label: '📦 Упаковать в .zip', fn: () => sftpArchive(t, f, 'zip') });
    it.push({ label: '🔍 Поиск файлов…', fn: () => sftpSearch(t, f.dir ? f.full : t.sftpPath) }, { label: '🗑 Корзина…', fn: () => sftpTrash(t) });
  }
  return it;
};
X14.termItems = t => [
  '-',
  { label: '❓ Объяснить команду', fn: () => toolExplain(t.term.hasSelection() ? t.term.getSelection().trim() : '') },
  { label: '📷 Скриншот терминала → файл', fn: () => termShot(t) },
  { label: '📋 Скриншот терминала → буфер', fn: () => termShot(t, 'clip') }
];

// ================= Свойства файла и права доступа =================
async function sftpProps(t, f) {
  const perm = String(f.perm || (f.dir ? '755' : '644')).padStart(3, '0').slice(-3);
  const bits = perm.split('').map(d => parseInt(d, 8));
  const who = ['Владелец', 'Группа', 'Остальные'], what = [['r', 'чтение', 4], ['w', 'запись', 2], ['x', f.dir ? 'вход в папку' : 'запуск', 1]];
  const boxes = bits.map(b => what.map(([, , v]) => h('input', { type: 'checkbox', checked: !!(b & v) })));
  const oct = h('input', { value: perm, maxlength: 3, style: 'width:70px;text-align:center;font-family:Consolas,monospace;font-size:16px' });
  const sync = () => { oct.value = boxes.map(r => r.reduce((a, c, i) => a + (c.checked ? what[i][2] : 0), 0)).join(''); };
  boxes.flat().forEach(c => c.onchange = sync);
  oct.oninput = () => { if (/^[0-7]{3}$/.test(oct.value)) oct.value.split('').forEach((d, i) => what.forEach(([, , v], j) => boxes[i][j].checked = !!(+d & v))); };
  const owner = h('span', { class: 'dim' }, '…');
  if (canExec(t)) api.srvExec(t.id, `stat -c '%U:%G' ${Q(f.full)}`).then(r => owner.textContent = r.out.trim() || '—'); else owner.textContent = '—';
  const rec = h('input', { type: 'checkbox' });
  toolDialog('Свойства: ' + f.name,
    h('div', { class: 'propgrid' }, fileIcon(f), h('div', {}, h('b', { class: 'big' }, f.name), h('div', { class: 'dim small' }, f.full))),
    h('table', { class: 'p14t' }, h('tr', {}, h('td', {}, 'Тип'), h('td', {}, f.dir ? 'Папка' : f.link ? 'Ссылка' : 'Файл')), f.dir ? null : h('tr', {}, h('td', {}, 'Размер'), h('td', {}, fmtBytes(f.size) + ` (${(f.size || 0).toLocaleString('ru')} байт)`)),
      h('tr', {}, h('td', {}, 'Изменён'), h('td', {}, f.mtime ? new Date(f.mtime * 1000).toLocaleString('ru') : '—')), h('tr', {}, h('td', {}, 'Владелец'), h('td', {}, owner))),
    h('fieldset', { class: 'sgroup' }, h('legend', {}, 'Права доступа'),
      h('table', { class: 'p14t permt' }, h('tr', {}, h('th', {}, ''), ...what.map(w => h('th', {}, w[1]))), ...who.map((w, i) => h('tr', {}, h('td', {}, w), ...boxes[i].map(c => h('td', {}, c))))),
      h('div', { class: 'p14form' }, h('label', {}, 'Числом', oct), f.dir && canExec(t) ? h('label', { class: 'chk' }, rec, 'Применить ко всему внутри') : null,
        h('span', { class: 'p14quick' }, 'Быстро: ', ...[['644', 'файл'], ['755', 'скрипт/папка'], ['600', 'секретный'], ['700', 'только я']].map(([v, l]) => btn(`${v} ${l}`, () => { oct.value = v; oct.oninput(); })))),
      h('div', { class: 'p14bar' }, h('span', { class: 'grow' }), btn('✔ Применить права', async () => {
        if (!/^[0-7]{3}$/.test(oct.value)) return toast('Права — три цифры от 0 до 7');
        const r = rec.checked ? await api.srvExec(t.id, `chmod -R ${oct.value} ${Q(f.full)}`) : await api.sftpChmod(t.id, f.full, oct.value);
        if (r.ok === false || (r.code != null && r.code !== 0)) return toast('Не получилось: ' + (r.error || r.err), 6000);
        toast('Права изменены: ' + oct.value); hideModal('#dlgTool'); sftpLoad(t, t.sftpPath);
      }, 'ok'))));
}

// 1.5.53: при открытии SFTP узнаём размер корзины (один раз на вкладку), при переключении — показываем сохранённый
if (typeof sftpLoad === 'function') {
  const _sl = sftpLoad;
  sftpLoad = async function (t) { const r = await _sl.apply(this, arguments); try { if (t && t.trashBytes === undefined) { t.trashBytes = 0; trashSize(t); } else if (t) trashBadge(t, t.trashBytes); } catch { } return r; };
}
