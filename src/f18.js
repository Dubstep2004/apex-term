// APEX Term 1.5.27 — очистка диска в 1 клик, проверка «не взломан ли сервер», калькулятор swap,
// режим «Показ экрана» (для стримов и скриншотов: скрывает IP, логины и пароли).
'use strict';

const sdN = async t => (await sudoPrefix(t)) ? 'sudo -n ' : '';          // для чтения: без запроса пароля
const fmtB = b => { b = +b || 0; return b >= 2 ** 30 ? (b / 2 ** 30).toFixed(1) + ' ГБ' : b >= 2 ** 20 ? Math.round(b / 2 ** 20) + ' МБ' : b >= 1024 ? Math.round(b / 1024) + ' КБ' : b + ' Б'; };
const kv = out => { const o = {}; for (const l of String(out || '').split('\n')) { const i = l.indexOf('='); if (i > 0) o[l.slice(0, i).trim()] = l.slice(i + 1).trim(); } return o; };

// ================= 1. Очистка диска =================
function openDiskClean() {
  panel('Очистка диска', 'disk', async (t, box, reload) => {
    busy(box, 'Считаю, что занимает место (до 30 секунд)…');
    const s = await sdN(t);
    const r = await api.srvExec(t.id, [
      `df -B1 / | awk 'NR==2{print "DF="$2" "$3" "$4}'`,
      `echo JOURNAL=$(${s}du -sb /var/log/journal 2>/dev/null | cut -f1)`,
      `echo LOGS=$(${s}du -sb /var/log 2>/dev/null | cut -f1)`,
      `echo OLDLOGS=$(${s}find /var/log -type f \\( -name '*.gz' -o -name '*.[0-9]' -o -name '*.old' -o -name '*.[0-9].log' \\) -printf '%s\\n' 2>/dev/null | awk '{s+=$1}END{print s+0}')`,
      `echo APT=$(${s}du -sb /var/cache/apt 2>/dev/null | cut -f1)`,
      `echo AUTOREM=$(command -v apt-get >/dev/null && apt-get -s autoremove 2>/dev/null | grep -c '^Remv' || echo 0)`,
      `echo KERNELS=$(dpkg -l 'linux-image-[0-9]*' 2>/dev/null | awk '/^ii/{print $2}' | grep -vc "$(uname -r)")`,
      `echo TMP=$(${s}find /tmp /var/tmp -xdev -type f -mtime +7 -printf '%s\\n' 2>/dev/null | awk '{s+=$1}END{print s+0}')`,
      `echo CRASH=$(${s}du -sb /var/crash 2>/dev/null | cut -f1)`,
      `echo SNAP=$(${s}du -sb /var/lib/snapd/cache 2>/dev/null | cut -f1)`,
      `command -v docker >/dev/null && echo DOCKER=$(${s}docker system df --format '{{.Type}}:{{.Size}}:{{.Reclaimable}}' 2>/dev/null | tr '\\n' ';')`,
      `echo TOP=$(${s}timeout 25 du -x -d 2 -b / 2>/dev/null | sort -rn | sed -n '2,11p' | awk '{printf "%s:%s;",$1,$2}')`
    ].join('; '));
    box.innerHTML = '';
    if (r.code == null && !r.out) return box.append(h('div', { class: 'hint' }, 'Не удалось прочитать сервер: ' + (r.err || r.error || '')));
    const v = kv(r.out), df = (v.DF || '0 0 0').split(' ').map(Number);
    const pct = df[0] ? Math.round(100 * df[1] / df[0]) : 0;
    box.append(h('div', { class: 'swapcards' },
      h('div', { class: 'swc' }, h('small', {}, 'Диск /'), h('b', {}, `${fmtB(df[1])} из ${fmtB(df[0])}`), h('div', { class: 'swbar' + (pct > 85 ? ' hot' : '') }, h('i', { style: `width:${pct}%` })), h('span', { class: 'dim small' }, `занято ${pct}% · свободно ${fmtB(df[2])}`))));
    const run = (label, cmd, warn) => btn(label, async () => {
      if (warn && !confirm(warn)) return;
      const sd = await sudoPrefix(t);
      runInTerm(t, cmd.replace(/\bSD\b/g, sd.trim() ? 'sudo' : '').replace(/^\s+/, '') + ` && echo '✔ Готово — освобождено место'`, 'Очистка идёт в терминале — после неё окно само обновится');
      setTimeout(reload, 9000);
    }, 'ok');
    const docker = (v.DOCKER || '').split(';').filter(Boolean).map(x => x.split(':'));
    const dockerR = docker.map(x => x[2] || '').filter(Boolean).join(', ');
    const rows = [
      ['🧾', 'Журнал systemd (journald)', fmtB(v.JOURNAL), 'оставить последние 100 МБ', run('Сжать до 100 МБ', 'SD journalctl --vacuum-size=100M')],
      ['🗜', 'Старые архивы логов (*.gz, *.1, *.old)', fmtB(v.OLDLOGS), `все логи: ${fmtB(v.LOGS)}`, run('Удалить', "SD find /var/log -type f \\( -name '*.gz' -o -name '*.[0-9]' -o -name '*.old' -o -name '*.[0-9].log' \\) -delete")],
      ['📦', 'Кэш скачанных пакетов (apt)', fmtB(v.APT), 'пакеты скачаются снова при надобности', run('Очистить', 'SD apt-get clean')],
      ['🧩', 'Старые ядра и ненужные пакеты', `${+v.AUTOREM || 0} пак.`, `старых ядер: ${+v.KERNELS || 0} (текущее не трогается)`, run('Удалить', 'SD apt-get autoremove --purge -y')],
      ['🗑', 'Временные файлы старше 7 дней', fmtB(v.TMP), '/tmp и /var/tmp', run('Удалить', 'SD find /tmp /var/tmp -xdev -type f -mtime +7 -delete')],
      ['💥', 'Отчёты о сбоях (/var/crash)', fmtB(v.CRASH), '', run('Удалить', 'SD rm -f /var/crash/*')],
      ...(+v.SNAP ? [['🧳', 'Кэш snap', fmtB(v.SNAP), '', run('Очистить', 'SD sh -c "rm -f /var/lib/snapd/cache/*"')]] : []),
      ...(docker.length ? [['🐳', 'Docker: неиспользуемые образы и кэш сборки', dockerR || '—', docker.map(x => `${x[0]}: ${x[1]}`).join(' · '), run('Очистить', 'SD docker image prune -af && SD docker builder prune -af', 'Удалить образы Docker, которые не используются ни одним контейнером, и кэш сборки?\n\nРаботающие контейнеры и их данные не тронуты.')]] : [])
    ];
    box.append(tbl(['', 'Что', 'Занимает', 'Подробно', ''], rows.map(([i, n, s2, d, b]) => h('tr', {}, h('td', {}, i), h('td', {}, n), h('td', {}, h('b', {}, s2)), h('td', { class: 'dim small' }, d), h('td', { class: 'acts' }, b)))));
    box.append(h('div', { class: 'p14bar' }, h('span', { class: 'grow' }),
      run('🧹 Очистить всё безопасное', "SD journalctl --vacuum-size=100M; SD find /var/log -type f \\( -name '*.gz' -o -name '*.[0-9]' -o -name '*.old' \\) -delete; (command -v apt-get >/dev/null && SD apt-get clean && SD apt-get autoremove --purge -y); SD find /tmp /var/tmp -xdev -type f -mtime +7 -delete; SD rm -f /var/crash/*; true", 'Очистить журнал, старые архивы логов, кэш apt, старые ядра, временные файлы и отчёты о сбоях?\n\nDocker и ваши файлы не трогаются.'),
      btn('⟳ Пересчитать', reload)));
    const top = (v.TOP || '').split(';').filter(Boolean).map(x => { const i = x.indexOf(':'); return [x.slice(0, i), x.slice(i + 1)]; });
    if (top.length) box.append(h('fieldset', { class: 'sgroup' }, h('legend', {}, '📊 Самые большие папки'), tbl(['Папка', 'Размер'], top.map(([b, p]) => h('tr', {}, h('td', {}, h('code', {}, p)), h('td', {}, fmtB(b)))))));
    if (window.i18nApply) i18nApply(box);
  });
}

// ================= 2. Не взломан ли сервер =================
function openHackCheck() {
  panel('Проверка: не взломан ли сервер', 'shield', async (t, box, reload) => {
    busy(box, 'Проверяю процессы, ключи, cron, пользователей и входы (до 30 секунд)…');
    const s = await sdN(t);
    const MINERS = 'xmrig|kdevtmpfsi|kinsing|minerd|cpuminer|xmr-stak|nanominer|ethminer|t-rex|lolminer|nbminer|watchbog|sysupdate|networkservice|kthreaddi|dbused|xmrminer|c3pool|moneroocean';
    const r = await api.srvExec(t.id, [
      // ищем по имени программы (comm), а не по всей строке запуска — иначе находится сама эта проверка
      `echo "== MINER"; ps -eo pid=,user=,pcpu=,comm= 2>/dev/null | awk -v re='^(${MINERS})' 'tolower($4) ~ re' | head -10`,
      `echo "== TOPCPU"; ps -eo pid=,user=,pcpu=,comm= --sort=-pcpu 2>/dev/null | head -5`,
      `echo "== TMPEXE"; for p in /proc/[0-9]*; do l=$(${s}readlink $p/exe 2>/dev/null); case "$l" in /tmp/*|/dev/shm/*|/var/tmp/*|*"(deleted)"*) echo "\${p#/proc/} $l";; esac; done 2>/dev/null | head -10`,
      `echo "== KEYS"; for f in /root/.ssh/authorized_keys /root/.ssh/authorized_keys2 /home/*/.ssh/authorized_keys /home/*/.ssh/authorized_keys2; do ${s}test -f "$f" && ${s}cat "$f" 2>/dev/null | grep -vE '^\\s*(#|$)' | while read -r l; do fp=$(echo "$l" | ssh-keygen -lf - 2>/dev/null | awk '{print $2}'); c=$(echo "$l" | awk '{print $NF}'); echo "$f|$fp|$c"; done; done`,
      `echo "== CRON"; for u in $(cut -d: -f1 /etc/passwd); do ${s}crontab -l -u $u 2>/dev/null | grep -vE '^\\s*(#|$)' | sed "s|^|$u: |"; done; ${s}cat /etc/crontab /etc/cron.d/* 2>/dev/null | grep -vE '^\\s*(#|$|SHELL|PATH|MAILTO)' | sed 's|^|system: |' | head -40`,
      `echo "== UID0"; awk -F: '$3==0 && $1!="root"{print $1}' /etc/passwd`,
      `echo "== SHELLUSERS"; awk -F: '$7 ~ /(bash|sh|zsh|fish)$/ {print $1" "$3}' /etc/passwd`,
      `echo "== PRELOAD"; ${s}cat /etc/ld.so.preload 2>/dev/null`,
      `echo "== NOPASS"; ${s}grep -rhE 'NOPASSWD' /etc/sudoers /etc/sudoers.d 2>/dev/null | grep -v '^#' | head -10`,
      `echo "== FAILED"; (${s}journalctl -u ssh -u sshd --since '-24h' --no-pager 2>/dev/null || ${s}cat /var/log/auth.log 2>/dev/null) | grep -cE 'Failed password|Invalid user'`,
      `echo "== LOGINS"; ${s}last -i -n 8 2>/dev/null | grep -vE '^(reboot|wtmp|$)' | awk '{print $1" "$3" "$4" "$5" "$6" "$7}'`,
      `echo "== PORTS"; ${s}ss -tlnpH 2>/dev/null | awk '{print $4" "$6}' | sed 's/users:((\"\\([^\"]*\\)\".*/\\1/' | sort -u | head -25`,
      `echo "== NEWBIN"; ${s}find /usr/bin /usr/sbin /bin /sbin -xdev -type f -mtime -3 2>/dev/null | head -8`,
      `echo "== END"`
    ].join('; '));
    box.innerHTML = '';
    const sec = {}; let cur = null;
    for (const l of String(r.out || '').split('\n')) { const m = l.match(/^== (\w+)/); if (m) { cur = m[1]; sec[cur] = []; continue; } if (cur && l.trim()) sec[cur].push(l.trim()); }
    if (!sec.END) return box.append(h('div', { class: 'hint' }, 'Не удалось проверить сервер: ' + (r.err || r.error || 'нет ответа')));
    const items = [];
    const add = (lvl, title, text, list, fix) => items.push({ lvl, title, text, list, fix });
    // майнеры и процессы из временных папок
    if (sec.MINER.length) add('bad', 'Найден похожий на майнер процесс', 'Это очень частый признак взлома: сервер добывает криптовалюту для чужих людей.', sec.MINER, btn('Показать в терминале', () => runInTerm(t, 'ps -eo pid,user,pcpu,etime,args --sort=-pcpu | head -20')));
    else add('ok', 'Майнеров не видно', 'Известных майнеров (xmrig, kinsing, kdevtmpfsi…) среди процессов нет.');
    if (sec.TMPEXE.length) add('bad', 'Программы запущены из временных папок', 'Вредоносные программы часто запускаются из /tmp, /dev/shm или удаляют свой файл после запуска.', sec.TMPEXE);
    else add('ok', 'Нет программ из /tmp и /dev/shm');
    const hot = sec.TOPCPU.filter(l => +l.split(/\s+/)[2] > 80);
    if (hot.length) add('warn', 'Что-то сильно грузит процессор', 'Если вы не знаете эту программу — проверьте её.', hot);
    // ключи
    if (sec.KEYS.length) add(sec.KEYS.length > 3 ? 'warn' : 'info', `Ключи для входа без пароля: ${sec.KEYS.length}`, 'Проверьте, что все ключи ваши. Чужой ключ — это постоянный вход для взломщика. Удалить чужой ключ можно в «Пользователи сервера».', sec.KEYS.map(l => { const [f, fp, c] = l.split('|'); return `${c || '(без подписи)'} — ${fp || '?'} — ${f}`; }));
    else add('ok', 'Ключей для входа нет', 'Вход только по паролю — подумайте о ключе и отключении пароля (Проверка безопасности).');
    // cron
    const susp = sec.CRON.filter(l => /curl|wget|base64|\/tmp\/|\/dev\/shm|bash -c|sh -c|python[23]? -c|\|\s*(ba)?sh|nc |\.onion|pastebin/i.test(l));
    if (susp.length) add('bad', 'Подозрительные задачи в расписании (cron)', 'Задачи, которые скачивают и запускают что-то из интернета, — частый способ закрепиться на сервере.', susp, btn('Открыть «Расписание задач»', () => { hideModal('#dlgTool'); window.openCron ? openCron() : toast('Инструменты → Панели сервера → Расписание задач'); }));
    else add(sec.CRON.length ? 'info' : 'ok', sec.CRON.length ? `Задач в расписании: ${sec.CRON.length}, подозрительных нет` : 'Расписание (cron) пустое', '', sec.CRON.slice(0, 12));
    // пользователи
    if (sec.UID0.length) add('bad', 'Есть второй «root»', 'Пользователь с правами root, кроме самого root, — сильный признак взлома.', sec.UID0);
    if (sec.PRELOAD.length) add('bad', 'Файл /etc/ld.so.preload не пустой', 'Так часто прячутся руткиты: они подгружаются во все программы.', sec.PRELOAD);
    add('info', `Пользователи с доступом к командной строке: ${sec.SHELLUSERS.length}`, 'Проверьте, что всех вы знаете.', sec.SHELLUSERS.map(l => { const [u, id] = l.split(' '); return `${u} (uid ${id})`; }));
    if (sec.NOPASS.length) add('warn', 'sudo без пароля', 'Эти правила дают права root без пароля. Если вы их не добавляли — уберите.', sec.NOPASS);
    // входы
    const failed = +(sec.FAILED[0] || 0);
    add(failed > 500 ? 'warn' : 'info', `Неудачных попыток входа за сутки: ${failed}`, failed > 500 ? 'Сервер активно подбирают. Поставьте Fail2ban и вход по ключу (Проверка безопасности).' : 'Это нормально для сервера в интернете, если вход по ключу или стоит Fail2ban.');
    if (sec.LOGINS.length) add('info', 'Последние входы на сервер', 'Если среди них есть незнакомый IP или время, когда вы не заходили, — смените пароль и проверьте ключи.', sec.LOGINS);
    if (sec.PORTS.length) add('info', 'Открытые порты и программы', 'Незнакомая программа, слушающая порт, — повод проверить.', sec.PORTS);
    if (sec.NEWBIN.length) add('warn', 'Недавно изменённые системные программы', 'После обновления системы это нормально. Если вы ничего не обновляли — подозрительно.', sec.NEWBIN);
    const bad = items.filter(x => x.lvl === 'bad').length, warn = items.filter(x => x.lvl === 'warn').length;
    box.append(h('div', { class: 'hcverdict ' + (bad ? 'bad' : warn ? 'warn' : 'ok') }, bad ? `🚨 Найдено опасных признаков: ${bad}` : warn ? `⚠ Явных признаков взлома нет, но стоит проверить: ${warn}` : '✅ Признаков взлома не найдено',
      h('small', {}, bad ? 'Смените пароль root, проверьте ключи и cron. Если сервер точно взломан — надёжнее переустановить систему и перенести данные.' : 'Это быстрая проверка частых признаков — она не заменяет антивирус, но ловит большинство массовых взломов.')));
    const ord = { bad: 0, warn: 1, info: 2, ok: 3 };
    for (const x of items.sort((a, b) => ord[a.lvl] - ord[b.lvl])) {
      const det = x.list && x.list.length ? h('details', {}, h('summary', {}, `Подробно (${x.list.length})`), h('pre', { class: 'toolout pii' }, x.list.join('\n'))) : null;
      box.append(h('div', { class: 'hcitem ' + x.lvl }, h('div', { class: 'hct' }, { bad: '🚨', warn: '⚠', info: 'ℹ', ok: '✅' }[x.lvl] + ' ' + x.title), x.text ? h('div', { class: 'dim small' }, x.text) : null, det, x.fix || null));
    }
    box.append(h('div', { class: 'p14bar' }, h('span', { class: 'grow' }), btn('🛡 Проверка безопасности сервера', () => { hideModal('#dlgTool'); window.openVulnScan && openVulnScan(); }), btn('⟳ Проверить снова', reload)));
    if (window.i18nApply) i18nApply(box);
  });
}

// ================= 3. Калькулятор swap (в окне «Swap») =================
function swapAdvice(ramB, swapB) {
  const r = ramB / 2 ** 30;
  const rec = r <= 1 ? 2 : r <= 2 ? 4 : r <= 4 ? 4 : r <= 8 ? 8 : r <= 16 ? 8 : 4;   // ГБ
  const why = r <= 2 ? 'при маленькой памяти — в 2 раза больше, чтобы сервер не падал при нехватке' : r <= 8 ? 'столько же, сколько оперативной памяти' : r <= 16 ? 'половина оперативной памяти' : 'памяти много — swap нужен только «на всякий случай»';
  const have = swapB / 2 ** 30;
  return { rec, why, need: Math.max(0, Math.ceil(rec - have)), have };
}
window.swapAdvice = swapAdvice;
if (typeof openSwap === 'function') {
  const _openSwap18 = openSwap;
  openSwap = function () {
    _openSwap18();
    // дорисовать подсказку калькулятора, когда окно заполнится
    let n = 0; const tm = setInterval(async () => {
      const box = $('#toolBody .p14'); if (++n > 40) return clearInterval(tm);
      if (!box || !box.querySelector('.swapcards') || box.querySelector('.swcalc')) return;
      clearInterval(tm);
      const t = srvTab(); if (!t) return;
      const r = await api.srvExec(t.id, "free -b | awk '/Mem:/{print $2} /Swap:/{print $2}'");
      const [ram, sw] = String(r.out || '').trim().split('\n').map(Number);
      if (!ram) return;
      const a = swapAdvice(ram, sw || 0);
      const card = h('fieldset', { class: 'sgroup swcalc' }, h('legend', {}, '🧮 Калькулятор swap'),
        h('div', { class: 'swcalcrow' }, h('div', {}, h('small', { class: 'dim' }, 'Память'), h('b', {}, (ram / 2 ** 30).toFixed(1) + ' ГБ')),
          h('div', {}, h('small', { class: 'dim' }, 'Сейчас swap'), h('b', {}, a.have ? a.have.toFixed(1) + ' ГБ' : 'нет')),
          h('div', {}, h('small', { class: 'dim' }, 'Рекомендуется'), h('b', { class: 'rec' }, a.rec + ' ГБ'))),
        h('p', { class: 'hint small left' }, `Почему ${a.rec} ГБ: ${a.why}.`),
        a.need > 0 ? h('div', { class: 'p14bar' }, h('span', { class: 'grow' }, `Не хватает ${a.need} ГБ`), btn(`✔ Создать swap ${a.need} ГБ`, () => {
          const sel = box.querySelector('select'); if (sel) { if (![...sel.options].some(o => o.value === String(a.need))) sel.append(h('option', { value: a.need }, a.need + ' ГБ')); sel.value = String(a.need); }
          const create = [...box.querySelectorAll('button')].find(b => /Создать/.test(b.textContent) && b !== card.querySelector('button'));
          if (create) create.click();
        }, 'ok')) : h('div', { class: 'hint' }, '✅ Swap достаточно — ничего делать не нужно'));
      const cards = box.querySelector('.swapcards'); cards.after(card);
      if (window.i18nApply) i18nApply(card);
    }, 250);
  };
  window.openSwap = openSwap;
}

// ================= 4. Режим «Показ экрана» =================
// без \b: в терминале перед адресом стоит код цвета (…m10.20.30.40), и граница слова не срабатывает
const IP4 = /(?<![\d.])(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}(?![\d])/g;
const IP6 = /(?<![0-9a-f:])(?:[0-9a-f]{1,4}:){3,7}[0-9a-f]{1,4}(?![0-9a-f:])/gi;
const maskIp = s => String(s).replace(IP4, '•.•.•.•').replace(IP6, '•:•:•');
let streamOn = false;
const origText = new WeakMap();
function maskNode(n) {
  if (n.nodeType !== 3) return;
  const p = n.parentElement; if (!p || p.closest('input,textarea,script,style,.xterm,#streamBadge')) return;
  const v = n.nodeValue; if (!v || !/\d+\.\d+\.\d+\.\d+|:[0-9a-f]+:/i.test(v)) return;
  const m = maskIp(v); if (m !== v) { origText.set(n, v); n.nodeValue = m; }
}
const origTitle = new WeakMap();
function maskTitles(root) { (root.querySelectorAll ? [root, ...root.querySelectorAll('[title]')] : []).forEach(el => { const v = el.getAttribute && el.getAttribute('title'); if (v && /\d+\.\d+\.\d+\.\d+|@/.test(v)) { const m = maskIp(v).replace(/[\w.-]+@(?=•|$|\s)/g, '•••@'); if (m !== v) { origTitle.set(el, v); el.setAttribute('title', m); } } }); }
function maskTree(root) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) maskNode(n); if (root.nodeType === 1) maskTitles(root); }
const mo = new MutationObserver(list => { if (!streamOn) return; for (const r of list) { if (r.type === 'attributes') { if (!origTitle.has(r.target) || r.target.getAttribute('title') !== maskIp(origTitle.get(r.target))) maskTitles(r.target); continue; } if (r.type === 'characterData') maskNode(r.target); else r.addedNodes.forEach(n => n.nodeType === 3 ? maskNode(n) : n.nodeType === 1 && maskTree(n)); } });
function setStream(on) {
  streamOn = !!on;
  try { localStorage.setItem('apex-stream', on ? '1' : ''); } catch { }
  document.documentElement.classList.toggle('stream', streamOn);
  // размытие (режим «Скрыть IP») включаем вместе с показом экрана, а потом возвращаем как было
  if (streamOn && setStream.prevPriv === undefined) setStream.prevPriv = document.documentElement.classList.contains('privacy');
  if (typeof setPrivacy === 'function') setPrivacy(streamOn || !!setStream.prevPriv, true);
  if (!streamOn) setStream.prevPriv = undefined;
  $('#streamBadge') && $('#streamBadge').remove();
  if (streamOn) {
    try { renderTree(); renderRecent(); } catch { }
    maskTree(document.body);
    mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title'] });
    document.body.append(h('div', { id: 'streamBadge', title: 'Нажмите, чтобы выключить (Ctrl+Shift+H)', onclick: () => setStream(false) }, '📺 Показ экрана — IP, логины и пароли скрыты'));
    toast('📺 Режим «Показ экрана» включён: IP-адреса заменены на •.•.•.•, логины и пароли скрыты. Новый вывод в терминале тоже без IP. Строки, выведенные раньше, очистите: Ctrl+L', 7000);
  } else {
    mo.disconnect();
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const o = origText.get(n); if (o) { n.nodeValue = o; origText.delete(n); } }
    document.querySelectorAll('[title]').forEach(el => { const o = origTitle.get(el); if (o) { el.setAttribute('title', o); origTitle.delete(el); } });
    try { renderTree(); renderRecent(); } catch { }
    toast('Режим «Показ экрана» выключен');
  }
  $('#tbStream') && $('#tbStream').classList.toggle('on', streamOn);
}
window.setStream = setStream;
// вывод терминала: IP скрываются ещё до того, как попадут на экран
if (typeof highlightKeywords === 'function') {
  const _hk18 = highlightKeywords;
  highlightKeywords = function (t, d) { const o = _hk18.call(this, t, d); return streamOn ? maskIp(o) : o; };
}
// своя кнопка на панели и горячая клавиша
(() => {
  const tb = $('#tbFull'); if (!tb) return;
  const b = h('button', { class: 'tb', id: 'tbStream', title: 'Показ экрана: скрыть IP, логины и пароли для стрима или скриншота (Ctrl+Shift+H)', onclick: () => setStream(!streamOn) }, h('i', { class: 'ico tbemoji' }, '📺'), h('span', {}, 'Показ'));
  tb.after(b);
  document.addEventListener('keydown', e => { if (e.ctrlKey && e.shiftKey && (e.key === 'H' || e.key === 'h' || e.code === 'KeyH')) { e.preventDefault(); setStream(!streamOn); } }, true);
  try { if (localStorage.getItem('apex-stream')) setTimeout(() => setStream(true), 1500); } catch { }
})();

// ================= пункты в «Инструментах» =================
const _extra18 = window.EXTRA_TOOL_GROUPS;
window.EXTRA_TOOL_GROUPS = () => {
  const g = _extra18();
  const s = g.find(x => /Панели сервера/.test(x[0]));
  const items = [['disk', 'Очистка диска', openDiskClean], ['shield', 'Не взломан ли сервер?', openHackCheck]];
  if (s) s[1].push(...items); else g.push(['Сервер', items]);
  const v = g.find(x => /Новый сервер и VPN/.test(x[0])); if (v) v[1].push(['shield', 'Не взломан ли сервер?', openHackCheck]);
  return g;
};
try { renderToolsTree(); } catch { }
window.openDiskClean = openDiskClean; window.openHackCheck = openHackCheck;


// ================= после обновления: плашка «Программа обновлена» на главном экране и окно «Что нового» =================
// (настройки сами больше не открываются; полный список всех версий — в Настройки → «Что нового»)
function whatsNewItems(prev) {
  const newer = CHANGELOG.filter(c => !prev || cmpVer(c.v, prev) > 0);
  return newer.length ? newer : CHANGELOG.slice(0, 1);
}
function openWhatsNew(prev) {
  const list = whatsNewItems(prev), cur = APP.version, top = list[0] || {};
  const counts = {}; list.forEach(c => c.items.forEach(([t]) => counts[t] = (counts[t] || 0) + 1));
  const groups = [['new', '✨ Новое'], ['sec', '🛡 Безопасность'], ['imp', '⚡ Улучшено'], ['fix', '🔧 Исправлено']];
  const body = h('div', { class: 'rn' },
    h('div', { class: 'rnhead' }, h('i', { class: 'ico ico-logo rnlogo' }), h('div', {},
      h('div', { class: 'rnver' }, `APEX Term ${cur}`), h('div', { class: 'rntitle' }, top.title || 'Новая версия'),
      h('div', { class: 'rnmeta' }, top.date ? h('span', {}, '📅 ' + top.date) : null, prev && prev !== cur ? h('span', {}, `было ${prev} → стало ${cur}`) : null)),
      h('div', { class: 'rncounts' }, groups.filter(([k]) => counts[k]).map(([k]) => { const g = CHANGELOG_TAGS[k]; return h('span', { class: 'rncount', style: `--c:${g.color}` }, h('b', {}, counts[k]), g.label); }))),
    h('div', { class: 'rnlist' }, ...list.map(c => h('div', { class: 'rngroup' },
      list.length > 1 ? h('div', { class: 'rngtitle' }, `Версия ${c.v} — ${c.title || ''}`) : null,
      ...groups.flatMap(([k]) => c.items.filter(x => x[0] === k).map(([tg, text]) => h('div', { class: 'rnitem', style: `--c:${CHANGELOG_TAGS[tg].color}` }, tagEl(tg), h('span', {}, text))))))));
  const close = () => { d.remove(); hideNewsBar(); };
  const d = h('div', { class: 'modal show', style: 'z-index:62' }, h('div', { class: 'dlg wide rndlg' },
    h('div', { class: 'dlgtitle' }, `🎉 Что нового в ${cur}`, h('button', { class: 'x', onclick: close }, '✕')),
    h('div', { class: 'dlgbody' }, body),
    h('div', { class: 'dlgfoot' },
      h('button', { class: 'btn ok big', onclick: close }, 'Понятно'),
      h('button', { class: 'btn', onclick: () => { close(); openSettings('news'); } }, 'Все версии'))));
  d.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.body.append(d); if (window.i18nApply) i18nApply(d);
}
function hideNewsBar() { const b = $('#newsbar'); if (b) { b.remove(); requestAnimationFrame(fitAll); } }
function showWhatsNew(prev) {
  hideNewsBar();
  const list = whatsNewItems(prev), n = list.reduce((a, c) => a + c.items.length, 0), top = list[0] || {};
  const word = n % 10 === 1 && n % 100 !== 11 ? 'изменение' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'изменения' : 'изменений';
  const bar = h('div', { id: 'newsbar' }, h('span', {}, '🎉'),
    h('span', { class: 't' }, 'Программа обновлена до ', h('b', {}, APP.version), top.title ? ' — ' + top.title : '', ` · ${n} ${word}`),
    h('button', { class: 'ubtn primary', onclick: () => openWhatsNew(prev) }, '📋 Что нового'),
    h('button', { class: 'ubtn x', title: 'Скрыть', onclick: hideNewsBar }, '✕'));
  $('#updbar').after(bar); requestAnimationFrame(fitAll);
  if (window.i18nApply) i18nApply(bar);
}
window.showWhatsNew = showWhatsNew; window.openWhatsNew = openWhatsNew;
