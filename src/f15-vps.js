// APEX Term 1.5.3 — мастер «Новый VPS за 5 минут», установка VPN-панелей, проверка блокировок,
// скорость сервера и маршрут, сканер уязвимостей, живые обои на главном экране.
'use strict';

const Qv = s => `'${String(s).replace(/'/g, `'\\''`)}'`;
const step = (st, txt) => h('div', { class: 'vstep ' + st }, h('span', { class: 'vsi' }, { wait: '○', run: '◌', ok: '✔', fail: '✘', skip: '–' }[st]), h('span', {}, txt));
async function pmOf(t) { const r = await api.srvExec(t.id, pkgCmd); return (r.out || '').trim() || 'apt-get'; }

// ================= 207. Мастер «Новый VPS за 5 минут» =================
function openVpsWizard() {
  panel('Новый VPS за 5 минут', 'rocket', async (t, box) => {
    box.innerHTML = '';
    const ck = (id, label, on, hint) => { const i = h('input', { type: 'checkbox', checked: on, 'data-k': id }); return h('label', { class: 'vwopt' }, i, h('span', {}, h('b', {}, label), hint ? h('small', {}, hint) : null)); };
    const user = h('input', { placeholder: 'например: admin', style: 'width:140px' }), pass = h('input', { type: 'password', placeholder: 'пароль (от 8)', style: 'width:160px' });
    const tz = h('select', {}, ['Europe/Moscow', 'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Novosibirsk', 'Europe/Kaliningrad', 'Europe/Samara', 'Asia/Krasnoyarsk', 'Asia/Irkutsk', 'Asia/Vladivostok', 'Europe/Berlin', 'Europe/Amsterdam', 'UTC'].map(z => h('option', { value: z }, z)));
    try { tz.value = Intl.DateTimeFormat().resolvedOptions().timeZone; if (!tz.value) tz.value = 'Europe/Moscow'; } catch { }
    const swap = h('select', {}, [['0', 'не создавать'], ['1', '1 ГБ'], ['2', '2 ГБ'], ['4', '4 ГБ']].map(([v, l]) => h('option', { value: v }, l))); swap.value = '2';
    const isKey = t.session && t.session.auth === 'key';
    const opts = h('div', { class: 'vwopts' },
      ck('update', 'Обновить систему', true, 'apt upgrade / dnf upgrade — несколько минут'),
      ck('tools', 'Полезные программы', true, 'curl, wget, htop, git, unzip, nano'),
      h('label', { class: 'vwopt' }, h('input', { type: 'checkbox', checked: true, 'data-k': 'tz' }), h('span', {}, h('b', {}, 'Часовой пояс'), tz)),
      h('label', { class: 'vwopt' }, h('input', { type: 'checkbox', checked: true, 'data-k': 'swap' }), h('span', {}, h('b', {}, 'Swap-файл'), swap)),
      h('label', { class: 'vwopt' }, h('input', { type: 'checkbox', 'data-k': 'user' }), h('span', {}, h('b', {}, 'Пользователь с sudo'), h('span', { class: 'vwrow' }, user, pass), h('small', {}, 'Войти можно будет и под ним; ключи root копируются'))),
      ck('ufw', 'Файрвол UFW', true, `открыт только SSH (порт ${t.session ? t.session.port || 22 : 22})`),
      ck('web', 'Открыть 80 и 443 (сайт, панель с SSL)', false),
      ck('f2b', 'Fail2ban — защита от подбора пароля', true),
      ck('bbr', 'BBR — быстрее интернет на сервере', true, 'полезно для VPN'),
      ck('auto', 'Автоустановка обновлений безопасности', true),
      ck('nopass', 'Запретить вход по паролю (только ключ)', false, isKey ? 'вы входите по ключу — можно включить' : '⚠ вы входите по паролю — сначала настройте вход по ключу, иначе потеряете доступ'));
    const log = h('pre', { class: 'toolout vwlog', hidden: true });
    const steps = h('div', { class: 'vsteps' });
    const go = btn('🚀 Запустить настройку', async () => {
      const on = k => opts.querySelector(`[data-k="${k}"]`).checked;
      if (on('nopass') && !isKey) return toast('Сначала настройте вход по SSH-ключу (правый клик по сессии → «Ключ на сервер»), иначе потеряете доступ', 8000);
      if (on('user') && (!/^[a-z_][a-z0-9_-]{1,31}$/.test(user.value) || pass.value.length < 8)) return toast('Имя: маленькие латинские буквы и цифры; пароль — от 8 символов', 6000);
      if (!confirm('Запустить настройку сервера? Это займёт 2–10 минут.')) return;
      go.disabled = true; log.hidden = false; log.textContent = '';
      const pm = await pmOf(t), apt = pm === 'apt-get';
      const port = t.session ? t.session.port || 22 : 22;
      const plan = [
        ['update', 'Обновляю систему', apt ? 'export DEBIAN_FRONTEND=noninteractive; apt-get update -y && apt-get -y -o Dpkg::Options::=--force-confold upgrade' : `${pm} -y upgrade`],
        ['tools', 'Ставлю программы', installCmd(pm, 'curl wget htop git unzip nano ca-certificates')],
        ['tz', 'Часовой пояс ' + tz.value, `timedatectl set-timezone ${Qv(tz.value)} 2>/dev/null || ln -sf ${Qv('/usr/share/zoneinfo/' + tz.value)} /etc/localtime; timedatectl set-ntp true 2>/dev/null; date`],
        ['swap', 'Swap ' + swap.value + ' ГБ', +swap.value ? `if swapon --show | grep -q /swapfile; then echo 'swap уже есть'; else (fallocate -l ${swap.value}G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=${swap.value * 1024}) && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && (grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab); fi; free -h` : ''],
        ['user', 'Пользователь ' + user.value, `id ${Qv(user.value)} >/dev/null 2>&1 || useradd -m -s /bin/bash ${Qv(user.value)}; (usermod -aG sudo ${Qv(user.value)} 2>/dev/null || usermod -aG wheel ${Qv(user.value)}); chpasswd; if [ -f /root/.ssh/authorized_keys ]; then mkdir -p /home/${user.value}/.ssh && cp /root/.ssh/authorized_keys /home/${user.value}/.ssh/ && chown -R ${user.value}: /home/${user.value}/.ssh && chmod 700 /home/${user.value}/.ssh && chmod 600 /home/${user.value}/.ssh/authorized_keys; fi; id ${Qv(user.value)}`, `${user.value}:${pass.value}\n`],
        ['ufw', 'Файрвол UFW', `${installCmd(pm, 'ufw')} >/dev/null && ufw allow ${port}/tcp && ${on('web') ? 'ufw allow 80/tcp && ufw allow 443/tcp && ' : ''}ufw --force enable && ufw status`],
        ['f2b', 'Fail2ban', `${installCmd(pm, 'fail2ban')} >/dev/null && printf '[sshd]\\nenabled = true\\nport = ${port}\\nmaxretry = 5\\nbantime = 1h\\n' > /etc/fail2ban/jail.d/apex-sshd.local && systemctl enable --now fail2ban && systemctl restart fail2ban && fail2ban-client status sshd | head -5`],
        ['bbr', 'BBR', `grep -q 'tcp_congestion_control=bbr' /etc/sysctl.conf || printf 'net.core.default_qdisc=fq\\nnet.ipv4.tcp_congestion_control=bbr\\n' >> /etc/sysctl.conf; sysctl -p >/dev/null; sysctl net.ipv4.tcp_congestion_control`],
        ['auto', 'Автообновления безопасности', apt ? `${installCmd(pm, 'unattended-upgrades')} >/dev/null && printf 'APT::Periodic::Update-Package-Lists "1";\\nAPT::Periodic::Unattended-Upgrade "1";\\n' > /etc/apt/apt.conf.d/20auto-upgrades && systemctl enable --now unattended-upgrades && echo включено` : `${installCmd(pm, 'dnf-automatic')} >/dev/null && systemctl enable --now dnf-automatic-install.timer && echo включено`],
        ['nopass', 'Вход только по ключу', `[ -s ~/.ssh/authorized_keys ] || { echo 'Нет ключей в authorized_keys — пропускаю, чтобы не потерять доступ'; exit 1; }; mkdir -p /etc/ssh/sshd_config.d && printf 'PasswordAuthentication no\\nKbdInteractiveAuthentication no\\n' > /etc/ssh/sshd_config.d/00-apex.conf && sshd -t && (systemctl reload ssh 2>/dev/null || systemctl reload sshd) && echo готово`]
      ].filter(([k, , cmd]) => on(k) && cmd);
      steps.innerHTML = ''; const els = plan.map(([, txt]) => { const e = step('wait', txt); steps.append(e); return e; });
      let fails = 0;
      for (let i = 0; i < plan.length; i++) {
        const [k, txt, cmd, stdin] = plan[i];
        els[i].replaceWith(els[i] = step('run', txt + '…'));
        log.textContent += `\n▶ ${txt}\n`;
        const r = await api.srvExec(t.id, cmd, { sudo: true, timeout: 900000, ...(stdin ? { stdin } : {}) });
        log.textContent += ((r.out || '') + (r.err ? '\n' + r.err : '')).trim().split('\n').slice(-12).join('\n') + '\n'; log.scrollTop = 1e9;
        const ok = r.code === 0; if (!ok) fails++;
        els[i].replaceWith(els[i] = step(ok ? 'ok' : 'fail', txt + (ok ? '' : ' — ошибка, подробности ниже')));
        if (k === 'user' && ok) pass.value = '';
      }
      go.disabled = false;
      toast(fails ? `Готово, но с ошибками: ${fails}. Посмотрите журнал` : '🚀 Сервер настроен!', 7000);
      if (!fails) { burst('party', 4); try { ach('vps'); } catch { } }
    }, 'ok');
    box.append(h('p', { class: 'hint small left' }, 'Отметьте, что сделать на новом сервере. Всё выполняется по шагам, видно, что получилось. Можно запускать повторно — сделанное не ломается.'), opts, h('div', { class: 'p14bar' }, h('span', { class: 'grow' }), go), steps, log);
  });
}

// ================= 208. Установка VPN-панелей в 1 клик =================
const VPN_PANELS = [
  { id: '3xui', tags: [['⭐ Лучше для начала', 'rec'], ['Без домена', 'ok'], ['Без Docker', 'ok'], ['1–20 человек', '']], best: 'Себе, семье и друзьям: проще всего поставить и настроить.', name: '3x-ui', desc: 'Веб-панель Xray: VLESS, Reality, VMess, Trojan, Shadowsocks. Самая популярная, работает без Docker.', cmd: 'bash <(curl -Ls https://raw.githubusercontent.com/mhsanaei/3x-ui/master/install.sh)', after: 'Логин, пароль и адрес панели появятся в конце установки. Посмотреть снова — команда x-ui → «View Current Settings».', src: 'github.com/MHSanaei/3x-ui', port: 2053 },
  { id: 'marzban', tags: [['Много пользователей', ''], ['Telegram-бот', ''], ['Подписки', ''], ['Docker', 'warn']], best: 'Если нужно раздавать доступ многим людям и следить за ними через бота.', name: 'Marzban', desc: 'Панель для многих пользователей и нод, Telegram-бот, подписки. Работает в Docker.', cmd: 'sudo bash -c "$(curl -sL https://github.com/Gozargah/Marzban-scripts/raw/master/marzban.sh)" @ install', after: 'После установки создайте администратора: marzban cli admin create --sudo. Панель: https://IP:8000/dashboard (лучше через туннель или домен с SSL).', src: 'github.com/Gozargah/Marzban', port: 8000 },
  { id: 'remnaeg', tags: [['⭐ Рекомендуем', 'rec'], ['Самая современная', 'ok'], ['Много серверов (ноды)', ''], ['Нужен домен', 'warn']], best: 'Для своего VPN-сервиса или нескольких серверов: всё ставит один скрипт, с SSL и маскировкой.', name: 'Remnawave — панель и нода', desc: 'Один скрипт (eGames): панель, нода или всё на одном сервере. Сам настроит NGINX, бесплатный SSL-сертификат Let\'s Encrypt с автопродлением, файрвол UFW и BBR. Cloudflare не нужен. Есть русский язык.', cmd: 'bash <(curl -Ls https://raw.githubusercontent.com/eGamesAPI/remnawave-reverse-proxy/refs/heads/main/install_remnawave.sh)', after: 'Нужен свой домен (не .ru / .рф / .su — для VPN это опасно), A-записи — на IP сервера, порт 80 открыт. В меню: язык → «Установить компоненты Remnawave» → вариант установки → способ сертификата ACME (Let\'s Encrypt). Логин и пароль появятся в конце.', src: 'github.com/eGamesAPI/remnawave-reverse-proxy', note: '🌐 Нужен свой домен — не .ru / .рф / .su (для VPN опасно), например .com у зарубежного регистратора. Cloudflare не нужен. Сертификат — ACME (Let\'s Encrypt). В меню: панель + нода / только панель / только нода.' },
  { id: 'remna', tags: [['Запасной вариант', ''], ['Нужен домен', 'warn'], ['Ручная настройка прокси', 'warn']], best: 'Если скрипт eGames не подошёл и ты готов настроить обратный прокси сам.', name: 'Remnawave — панель', desc: 'Современная панель с нодами, подписками и API. Скрипт установки от сообщества (DigneZzZ).', cmd: 'sudo bash -c "$(curl -sL https://github.com/DigneZzZ/remnawave-scripts/raw/main/remnawave.sh)" @ install', after: 'Панели нужен домен и обратный прокси (скрипт подскажет). Управление: команда remnawave.', src: 'docs.rw · github.com/DigneZzZ/remnawave-scripts' },
  { id: 'remnanode', tags: [['Запасной вариант', ''], ['Нода к панели', '']], best: 'Второй и следующие серверы для уже установленной панели Remnawave.', name: 'Remnawave — нода', desc: 'Нода с Xray для панели Remnawave. Скрипт сообщества (DigneZzZ).', cmd: 'sudo bash -c "$(curl -sL https://github.com/DigneZzZ/remnawave-scripts/raw/main/remnanode.sh)" @ install', after: 'Скрипт попросит SECRET_KEY — скопируйте его в панели Remnawave при добавлении ноды. Управление: команда remnanode.', src: 'docs.rw · github.com/DigneZzZ/remnawave-scripts' },
  { id: 'outline', tags: [['Самый простой', 'ok'], ['Без домена', 'ok'], ['⚠ Часто блокируется в России', 'bad']], best: 'Быстро дать доступ одному-двум людям. В России протокол Shadowsocks часто режется — лучше 3x-ui или Remnawave с VLESS Reality.', name: 'Outline', desc: 'Простой VPN от Jigsaw (Google): ключи доступа раздаются через приложение Outline Manager.', cmd: 'sudo bash -c "$(wget -qO- https://raw.githubusercontent.com/Jigsaw-Code/outline-apps/master/server_manager/install_scripts/install_server.sh)"', after: 'В конце будет строка {"apiUrl":…} — вставьте её в Outline Manager на компьютере. Не забудьте открыть порты, которые покажет скрипт.', src: 'developers.google.com/outline' },
  { id: 'docker', tags: [['Не VPN', ''], ['Нужен для Marzban', '']], best: 'Не панель, а основа для других программ — Marzban поставит его сам.', name: 'Docker', desc: 'Нужен для Marzban, Remnawave и многих других программ. Официальный скрипт.', cmd: 'curl -fsSL https://get.docker.com | sh', after: 'Проверка: docker run hello-world', src: 'get.docker.com' }
];
// ================= 1.5.44: инструкции к VPN-панелям =================
const VPN_GUIDE_COMMON = {
  title: 'Перед установкой любой панели',
  steps: [
    ['Какую выбрать: себе и друзьям — 3x-ui (проще всего, домен не нужен). Свой VPN-сервис или несколько серверов — Remnawave (eGames). Много пользователей и Telegram-бот — Marzban. Outline — самый простой, но в России часто блокируется.'],
    ['Сервер: чистый Ubuntu 22.04 / 24.04 или Debian 12, вход под root (или пользователь с sudo). Минимум 1 ГБ памяти, для Docker-панелей лучше 2 ГБ — если мало, сначала создай swap: Инструменты → Swap.'],
    ['Если панели нужен домен — бери не .ru / .рф / .su: для VPN это опасно (такие домены могут заблокировать или отобрать, а данные владельца регистратор обязан передавать). Подойдут .com, .net, .org, .xyz у зарубежного регистратора.'],
    ['Одна панель — один сервер. Панели занимают одни и те же порты (443, 80), две панели на одном сервере мешают друг другу.'],
    ['Установка идёт в терминале: скрипт задаёт вопросы — отвечай цифрой или текстом и жми Enter. Логины, пароли и адреса, которые он покажет в конце, сразу сохрани в сейф APEX Term (Инструменты → Сейф паролей).'],
    ['Порт панели лучше не открывать всем: кнопка «🔀 Открыть через туннель» открывает панель на твоём ПК по адресу 127.0.0.1 без открытия порта наружу.'],
    ['Приложения для подключения: Android — v2rayNG, Happ, Hiddify; iPhone — Streisand, V2Box, Happ; Windows — Hiddify, v2rayN. Ссылку или QR-код из панели импортируешь в приложение.'],
    ['Скрипты сторонние и выполняются с правами root. APEX Term показывает команду целиком перед запуском — источник указан на карточке.']
  ]
};
const VPN_GUIDES = {
  '3xui': { need: 'Домен не нужен', steps: [
    ['Нажми «⬇ Установить». Скрипт спросит, задать ли свой порт панели, — можно просто Enter. В конце он покажет логин, пароль, порт и путь панели (WebBasePath) — сохрани их.'],
    ['Открой панель: «🔀 Открыть через туннель» (порт панели → 127.0.0.1) или в браузере http://IP-сервера:порт/путь.'],
    ['Сразу смени логин и пароль: Настройки панели → Учётная запись.'],
    ['Создай подключение: «Подключения» → «Добавить подключение» → протокол VLESS, безопасность Reality. Для Reality нажми «Get New Cert» (новые ключи) и укажи сайт для маскировки (Target/SNI), например www.microsoft.com:443 → «Создать».'],
    ['Клиент: у подключения нажми «+» (или меню → «Добавить клиента»), задай имя, лимит трафика и срок. Ссылку или QR-код открой кнопкой 📱/ⓘ у клиента и отсканируй в приложении.'],
    ['Меню управления в терминале:', 'x-ui'],
  ], cmds: [['x-ui status', 'работает ли панель'], ['x-ui restart', 'перезапуск'], ['x-ui settings', 'показать порт, путь и логин'], ['x-ui log', 'журнал']] },
  marzban: { need: 'Домен нужен для доступа снаружи; через туннель — без домена', steps: [
    ['Нажми «⬇ Установить» — Docker поставится сам. Когда в журнале появится «Uvicorn running», установка закончена: нажми Ctrl+C (панель продолжит работать).'],
    ['Создай администратора — придумай логин и пароль:', 'marzban cli admin create --sudo'],
    ['Открой панель через «🔀 Открыть через туннель» (порт 8000) и зайди на http://127.0.0.1:8000/dashboard/'],
    ['Чтобы открывать панель снаружи по домену, нужен SSL-сертификат — инструкция на сайте Marzban (раздел «SSL»). Для себя достаточно туннеля.'],
    ['Пользователи: «Создать пользователя» → имя, протоколы (VLESS), лимит и срок → ссылка подписки или QR-код → в приложение.'],
  ], cmds: [['marzban status', 'состояние'], ['marzban restart', 'перезапуск'], ['marzban logs', 'журнал'], ['marzban update', 'обновить']] },
  remnaeg: { need: 'Нужен свой домен — не .ru / .рф / .su, у зарубежного регистратора. Cloudflare не нужен', steps: [
    ['Купи домен НЕ в зоне .ru / .рф / .su — для VPN это опасно: такие домены подчиняются российским правилам, их могут заблокировать или отобрать, а регистратор обязан передавать данные владельца. Бери .com, .net, .org, .xyz и т.п. у зарубежного регистратора (Namecheap, Porkbun, Spaceship). В его панели DNS создай A-записи на IP сервера — скрипт сам скажет, какие адреса нужны: для панели, для страницы подписки и для сайта-маскировки. Подожди 5–15 минут, пока записи заработают.'],
    ['Проверь, что порт 80 открыт: по нему Let\'s Encrypt проверяет домен и выдаёт бесплатный сертификат. Если стоит файрвол UFW — разреши 80 и 443 (Инструменты → Файрвол UFW).'],
    ['Нажми «⬇ Установить» → выбери язык → «Установить компоненты Remnawave» → нужный вариант: «Панель и нода на одном сервере» (проще всего), «Только панель» или «Только нода».'],
    ['Когда скрипт спросит способ получения сертификата — выбери ACME (Let\'s Encrypt), а не Cloudflare. Укажи свою почту — на неё придёт письмо, если сертификат вдруг не продлится.'],
    ['Ответь на вопросы про домены. В конце скрипт покажет адрес панели, логин и пароль — сохрани в сейф APEX Term.'],
    ['Открой панель в браузере по своему домену. При варианте «панель и нода» нода уже подключена.'],
    ['Нода на другом сервере: в панели «Ноды» → добавить ноду и скопировать ключ; на втором сервере запусти тот же скрипт → «Только нода» и вставь ключ.'],
    ['Пользователи: «Пользователи» → создать → ссылка подписки → в приложение (Happ, v2RayTun, Hiddify, Streisand).'],
    ['Обновить, перезапустить или удалить: запусти ту же команду ещё раз — откроется меню скрипта.'],
  ] },
  remna: { need: 'Нужен домен и обратный прокси (или туннель)', steps: [
    ['Запасной вариант, если основной скрипт eGames не подошёл. Нажми «⬇ Установить» — скрипт поставит панель в /opt/remnawave и задаст несколько вопросов.'],
    ['Панели нужен домен с SSL через обратный прокси (Caddy или Nginx) — инструкция на docs.rw → Reverse Proxy. Без прокси открой панель через «🔀 Открыть через туннель» (порт 3000).'],
    ['При первом входе в браузере создай администратора.'],
    ['Ноды ставятся отдельно — карточка «Remnawave — нода».'],
  ], cmds: [['remnawave logs', 'журнал'], ['remnawave restart', 'перезапуск'], ['remnawave update', 'обновить'], ['remnawave backup', 'резервная копия']] },
  remnanode: { need: 'Нужна уже установленная панель Remnawave', steps: [
    ['В панели Remnawave: «Ноды» → создать ноду → скопируй ключ (SECRET_KEY).'],
    ['На сервере ноды нажми «⬇ Установить» и вставь ключ, когда скрипт попросит. Порт ноды можно оставить по умолчанию — открой его в файрволе только для IP панели (Инструменты → Файрвол UFW).'],
    ['Через минуту нода в панели станет зелёной. Добавь её в профиль конфигурации и к нужным пользователям.'],
  ], cmds: [['remnanode logs', 'журнал'], ['remnanode restart', 'перезапуск'], ['remnanode update', 'обновить']] },
  outline: { need: 'Домен не нужен', steps: [
    ['Поставь на ПК программу Outline Manager (сайт getoutline.org).'],
    ['Нажми «⬇ Установить». В конце появится строка вида {"apiUrl":"…","certSha256":"…"} — выдели её целиком в терминале и скопируй (Ctrl+Shift+C).'],
    ['В Outline Manager: «Настроить Outline где угодно» → вставь строку.'],
    ['Скрипт покажет порты (для управления и для ключей) — разреши их в файрволе: Инструменты → Файрвол UFW.'],
    ['В Outline Manager создай ключ → «Поделиться» → ключ ss://… вставь в приложение Outline на телефоне или ПК.'],
  ] },
  docker: { need: 'Нужен для Marzban и Remnawave', steps: [
    ['Нажми «⬇ Установить» — официальный скрипт сам поставит Docker и Docker Compose.'],
    ['Проверка:', 'docker run hello-world'],
    ['Чтобы запускать без sudo — добавь себя в группу docker и перезайди на сервер:', 'sudo usermod -aG docker $USER'],
  ], cmds: [['docker ps', 'запущенные контейнеры'], ['docker compose ls', 'проекты compose'], ['docker system df', 'сколько места занято']] }
};
function openVpnGuide(id, t) {
  const p = VPN_PANELS.find(x => x.id === id), g = id ? VPN_GUIDES[id] : VPN_GUIDE_COMMON;
  if (!g) return;
  const code = c => h('div', { class: 'gcmd' }, h('code', {}, c),
    h('button', { class: 'btn mini', type: 'button', title: 'Скопировать', onclick: () => { api.clipWrite(c); toast('📋 Скопировано'); } }, '📋'),
    t && t.status === 'on' ? h('button', { class: 'btn mini', type: 'button', title: 'Вставить в терминал (без Enter)', onclick: () => { close(); activate(t.id); api.write(t.id, c); focusActive(); toast('Команда вставлена — нажми Enter, чтобы выполнить'); } }, '⌨') : null);
  const steps = h('ol', { class: 'gsteps' }, ...(g.steps).map(([txt, c]) => h('li', {}, h('span', {}, txt), c ? code(c) : null)));
  const d = h('div', { class: 'modal show', style: 'z-index:92' }, h('div', { class: 'dlg', style: 'width:680px' },
    h('div', { class: 'dlgtitle' }, '📖 ' + (p ? 'Инструкция: ' + p.name : g.title), h('button', { class: 'x', onclick: () => close() }, '✕')),
    h('div', { class: 'dlgbody guide' },
      p && g.need ? h('div', { class: 'gneed' }, (/не нужен/.test(g.need) ? '✅ ' : 'ℹ ') + g.need) : null,
      steps,
      g.cmds ? h('div', {}, h('h4', {}, 'Полезные команды'), ...g.cmds.map(([c, ds]) => h('div', { class: 'gcrow' }, code(c), h('span', { class: 'dim small' }, ds)))) : null,
      p ? h('div', { class: 'dim small', style: 'margin-top:10px' }, 'Источник: ', p.src) : null),
    h('div', { class: 'dlgfoot' }, p ? null : h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => close() }, 'Закрыть'))));
  const close = () => d.remove();
  d.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  document.body.append(d);
  if (window.i18nApply) i18nApply(d);
}
window.openVpnGuide = openVpnGuide;

function openVpnInstall() {
  panel('VPN-панели в 1 клик', 'shield', async (t, box) => {
    busy(box, 'Проверяю сервер…');
    const r = await api.srvExec(t.id, "echo OS=$(. /etc/os-release 2>/dev/null; echo $PRETTY_NAME); echo RAM=$(free -m | awk '/Mem:/{print $2}'); echo DISK=$(df -BG / | awk 'NR==2{print $4}'); for c in x-ui marzban remnawave remnanode docker; do command -v $c >/dev/null && echo HAS=$c; done; [ -d /opt/outline ] && echo HAS=outline; [ -d /opt/remnawave ] && echo HAS=remnadir; [ -d /opt/remnanode ] && echo HAS=remnanodedir; true");
    const kv = (r.out || '').split('\n'); const get = k => (kv.find(l => l.startsWith(k + '=')) || '').slice(k.length + 1);
    const has = new Set(kv.filter(l => l.startsWith('HAS=')).map(l => l.slice(4)));
    box.innerHTML = '';
    box.append(h('div', { class: 'swapcards' },
      h('div', { class: 'swc' }, h('small', {}, 'Система'), h('b', { style: 'font-size:15px' }, get('OS') || '—')),
      h('div', { class: 'swc' }, h('small', {}, 'Память'), h('b', {}, (get('RAM') || '?') + ' МБ'), +get('RAM') && +get('RAM') < 900 ? h('span', { class: 'dim small' }, '⚠ мало для Docker-панелей — создайте swap') : null),
      h('div', { class: 'swc' }, h('small', {}, 'Свободно на диске'), h('b', {}, (get('DISK') || '?').replace('G', ' ГБ')))));
    const map = { '3xui': 'x-ui', marzban: 'marzban', remnaeg: ['remnadir', 'remnanodedir'], remna: 'remnawave', remnanode: 'remnanode', docker: 'docker', outline: 'outline' };
    const grid = h('div', { class: 'vpngrid' });
    const LEVEL = { outline: 0, '3xui': 1, docker: 2, marzban: 3, remnaeg: 4, remna: 5, remnanode: 6 };
    const FILT = { nodomain: p => (p.tags || []).some(([l]) => /Без домена/.test(l)), nodocker: p => (p.tags || []).some(([l]) => /Без Docker/.test(l)), many: p => /marzban|remna/.test(p.id) };
    let vflt = sortGet('vpnflt', 'all');
    const drawCards = () => {
      grid.innerHTML = '';
      const m = sortGet('vpn', 'rec');
      let list = VPN_PANELS.filter(p => vflt === 'all' || (FILT[vflt] && FILT[vflt](p)));
      const isInst = p => [].concat(map[p.id] || []).some(k => has.has(k));
      if (m === 'inst') list = list.slice().sort((a, b) => (isInst(b) ? 1 : 0) - (isInst(a) ? 1 : 0));
      else if (m === 'easy') list = list.slice().sort((a, b) => LEVEL[a.id] - LEVEL[b.id]);
      else if (m === 'nodomain') list = list.slice().sort((a, b) => (FILT.nodomain(b) ? 1 : 0) - (FILT.nodomain(a) ? 1 : 0));
      else if (m === 'name') list = list.slice().sort((a, b) => ncmp(a.name, b.name));
      else list = list.slice().sort((a, b) => ((b.tags || []).some(([, c]) => c === 'rec') ? 1 : 0) - ((a.tags || []).some(([, c]) => c === 'rec') ? 1 : 0));
      if (!list.length) grid.append(h('div', { class: 'hint' }, 'Нет панелей с таким фильтром'));
      for (const p of list) drawCard(p);
      if (window.i18nApply) i18nApply(grid);
    };
    const chips = h('div', { class: 'chips' }, ...[['all', 'Все'], ['nodomain', 'Без домена'], ['nodocker', 'Без Docker'], ['many', 'Для многих пользователей']].map(([k, l]) => h('button', { type: 'button', class: 'chip' + (vflt === k ? ' sel' : ''), onclick: e => { vflt = k; sortSet('vpnflt', k); chips.querySelectorAll('.chip').forEach(c => c.classList.toggle('sel', c === e.currentTarget)); drawCards(); } }, l)));
    box.append(h('div', { class: 'sortrow' }, chips, sortSel('vpn', [['rec', 'Рекомендуемые сверху'], ['inst', 'Установленные сверху'], ['easy', 'От простых к сложным'], ['nodomain', 'Сначала без домена'], ['name', 'По названию']], 'rec', () => drawCards(), 'right')));
    const drawCard = p => {
      const inst = [].concat(map[p.id] || []).some(k => has.has(k));
      grid.append(h('div', { class: 'vpncard' + (inst ? ' inst' : '') },
        h('div', { class: 'vpnh' }, h('b', {}, p.name), inst ? h('span', { class: 'vpnok' }, '✔ установлено') : null),
        p.tags ? h('div', { class: 'vpntags' }, ...p.tags.map(([l, c]) => h('span', { class: 'vpnbadge ' + c }, l))) : null,
        p.best ? h('div', { class: 'vpnbest small' }, h('b', {}, 'Кому подходит: '), p.best) : null,
        h('p', {}, p.desc), p.note ? h('div', { class: 'vpnnote small' }, p.note) : null,
        h('code', { class: 'vpncmd', title: 'Команда, которая выполнится' }, p.cmd),
        h('div', { class: 'dim small' }, 'Источник: ', p.src),
        h('div', { class: 'p14bar' }, btn('📖 Инструкция', () => openVpnGuide(p.id, t)), h('span', { class: 'grow' }),
          p.port ? btn('🔀 Открыть через туннель', () => { hideModal('#dlgTool'); openTunnels(); toast(`Создайте туннель: локальный порт ${p.port} → 127.0.0.1:${p.port} — панель откроется без открытия порта наружу`, 9000); }) : null,
          btn(inst ? '⟳ Переустановить / обновить' : '⬇ Установить', () => {
            if (!confirm(`Установить ${p.name}?\n\nВыполнится официальная команда установки в терминале — вы увидите весь процесс и сможете отвечать на вопросы скрипта.\n\n${p.cmd}`)) return;
            hideModal('#dlgTool'); runInTerm(t, p.cmd, `Установка ${p.name} в терминале. ${p.after}`); try { ach('installer'); } catch { }
          }, 'ok'))));
    };
    drawCards();
    box.append(h('div', { class: 'p14bar', style: 'margin:4px 0 8px' }, btn('📖 Перед установкой — прочитай', () => openVpnGuide(null, t)), h('span', { class: 'dim small' }, 'У каждой панели есть своя инструкция — кнопка «📖 Инструкция» на карточке.')));
    box.append(grid, h('p', { class: 'hint small left' }, 'Команды берутся с официальных страниц проектов (Remnawave — скрипты сообщества: eGames и запасной DigneZzZ). AmneziaWG ставится из приложения Amnezia на ПК — оно само подключается к серверу по SSH.'));
  });
}

// ================= 209. Проверка блокировок: доступен ли сервер из России и других стран =================
async function openBlockCheck(s) {
  s = s || (tabs.get(activeId) || {}).session;
  if (!s || !s.host && !s.hidden) return toast('Выберите сессию сервера: правый клик по ней → «Проверить блокировки»');
  const port = h('input', { type: 'number', value: s.port || 22, style: 'width:90px' });
  const out = h('div', { class: 'bcout' });
  const run = async () => {
    out.innerHTML = ''; out.append(h('div', { class: 'hint' }, '⏳ Проверяю с узлов в 30+ странах (до 25 секунд)…'));
    const r = await api.netCheckHost(s.id, port.value);
    out.innerHTML = '';
    if (!r.ok) return out.append(errBox(r.error));
    const ru = r.list.filter(x => x.cc === 'RU'), other = r.list.filter(x => x.cc !== 'RU');
    const okN = l => l.filter(x => x.ok).length;
    const ruOk = okN(ru), otOk = okN(other);
    let verdict, cls;
    if (!otOk && !ruOk) { verdict = '❌ Сервер не отвечает ни из одной страны: выключен, порт закрыт файрволом или неверный.'; cls = 'bad'; }
    else if (ru.length && !ruOk && otOk) { verdict = '🚫 Похоже, IP заблокирован в России: из других стран подключение есть, из России — нет.'; cls = 'bad'; }
    else if (ru.length && ruOk < ru.length && otOk) { verdict = '⚠ Из России доступен не со всех узлов — возможна частичная блокировка или проблемы у провайдеров.'; cls = 'warn'; }
    else { verdict = '✅ Сервер доступен и из России, и из других стран.'; cls = 'good'; }
    out.append(h('div', { class: 'bcverdict ' + cls }, verdict),
      h('div', { class: 'bcsum' }, h('span', {}, `🇷🇺 Россия: ${ruOk} из ${ru.length}`), h('span', {}, `🌍 Другие страны: ${otOk} из ${other.length}`)),
      h('div', { class: 'bcgrid' }, ...[...ru, ...other].map(x => h('div', { class: 'bcn ' + (x.ok ? 'ok' : x.ok === false ? 'no' : 'wait'), title: x.err || '' }, h('span', { class: 'bcc' }, /^[A-Z]{2}$/i.test(x.cc || '') ? String.fromCodePoint(...[...x.cc.toUpperCase()].map(c => 0x1F1A5 + c.charCodeAt(0))) : (x.cc || '')), h('span', { class: 'grow' }, `${x.city || x.country}`), h('b', {}, x.ok ? x.ms + ' мс' : x.ok === false ? '✘' : '…')))),
      h('p', { class: 'hint small left' }, 'Проверяется TCP-подключение к порту. Блокировки по протоколу (когда IP доступен, но VPN режется) так не видны — для этого смотрите, работает ли сам VPN-клиент. ', r.link ? h('a', { href: '#', onclick: e => { e.preventDefault(); api.openUrl(r.link); } }, 'Отчёт на check-host.net') : null));
  };
  toolDialog('🚫 Проверка блокировок — ' + s.name,
    h('div', { class: 'p14form' }, h('label', {}, 'Порт', port), btn('▶ Проверить', run, 'ok')),
    h('p', { class: 'hint small left' }, 'Для проверки IP-адрес сервера отправляется сервису check-host.net, у которого есть узлы в России и десятках других стран. Ваши пароли никуда не передаются.'),
    out);
}

// ================= 210. Скорость сервера и маршрут =================
function speedChart(vals, w = 520, hgt = 110) {
  const ok = vals.filter(v => v != null); const max = Math.max(10, ...ok) * 1.15;
  const pts = vals.map((v, i) => v == null ? null : [10 + i * (w - 20) / Math.max(1, vals.length - 1), hgt - 10 - (v / max) * (hgt - 20)]);
  const line = pts.filter(Boolean).map(p => p.join(',')).join(' ');
  const svg = `<svg viewBox="0 0 ${w} ${hgt}" class="spchart"><polyline points="${line}" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round"/>${pts.map(p => p ? `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="var(--acc)"/>` : '').join('')}${vals.map((v, i) => v == null ? `<text x="${10 + i * (w - 20) / Math.max(1, vals.length - 1)}" y="${hgt - 4}" fill="#e5484d" font-size="10" text-anchor="middle">✘</text>` : '').join('')}</svg>`;
  const d = h('div', { class: 'spchartbox' }); d.innerHTML = svg; return d;
}
function gauge(label, val, unit, max, color) {
  const pct = Math.max(0, Math.min(1, (val || 0) / max));
  const d = h('div', { class: 'gauge' });
  d.innerHTML = `<svg viewBox="0 0 120 70"><path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="10" stroke-linecap="round"/><path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(pct * 157).toFixed(1)} 157"/></svg>`;
  d.append(h('b', {}, val == null ? '—' : (val >= 100 ? Math.round(val) : val.toFixed(1))), h('small', {}, unit), h('span', {}, label));
  return d;
}
function openSpeed() {
  const t = tabs.get(activeId);
  const s = t && t.session;
  if (!t || t.kind !== 'ssh' || t.status !== 'on') return toast('Подключитесь к серверу по SSH — проверка идёт с активной вкладки');
  const g = h('div', { class: 'gauges' }), ping = h('div', {}), route = h('div', {}), info = h('div', { class: 'hint small left' });
  const run = async () => {
    g.innerHTML = ''; g.append(gauge('Загрузка', null, 'Мбит/с', 1000, '#4aa3ff'), gauge('Отдача', null, 'Мбит/с', 1000, '#3ddc84'), gauge('Диск', null, 'МБ/с', 2000, '#ffd166'), gauge('Пинг до 1.1.1.1', null, 'мс', 100, '#c77dff'));
    info.textContent = '⏳ Тест скорости на сервере (до минуты)…';
    const cmd = "command -v curl >/dev/null || { echo NOCURL; exit 0; }; " +
      "echo DL=$(curl -s -o /dev/null -m 25 -w '%{speed_download}' 'https://speed.cloudflare.com/__down?bytes=50000000'); " +
      "echo UL=$(head -c 20000000 /dev/zero | curl -s -o /dev/null -m 25 -w '%{speed_upload}' -X POST --data-binary @- https://speed.cloudflare.com/__up); " +
      "echo LAT=$(curl -s -o /dev/null -m 5 -w '%{time_connect}' https://1.1.1.1); " +
      "echo DISK=$(dd if=/dev/zero of=/tmp/apex-dd bs=1M count=200 oflag=direct 2>&1 | tail -1 | grep -o '[0-9.,]* [MGk]B/s'); rm -f /tmp/apex-dd";
    const r = await api.srvExec(t.id, cmd, { timeout: 120000 });
    if (/NOCURL/.test(r.out)) { info.textContent = 'На сервере нет curl — установите: apt install curl'; return; }
    const v = k => { const m = (r.out || '').match(new RegExp('^' + k + '=(.*)$', 'm')); return m ? m[1].trim() : ''; };
    const mbit = x => x ? +x * 8 / 1e6 : null;
    let disk = v('DISK'), dmb = null; if (disk) { const n = parseFloat(disk.replace(',', '.')); dmb = /GB/.test(disk) ? n * 1024 : /kB/.test(disk) ? n / 1024 : n; }
    g.innerHTML = '';
    g.append(gauge('Загрузка', mbit(v('DL')), 'Мбит/с', 1000, '#4aa3ff'), gauge('Отдача', mbit(v('UL')), 'Мбит/с', 1000, '#3ddc84'), gauge('Диск (запись)', dmb, 'МБ/с', 2000, '#ffd166'), gauge('Пинг до 1.1.1.1', v('LAT') ? +v('LAT') * 1000 : null, 'мс', 100, '#c77dff'));
    info.textContent = 'Скорость измерена с сервера до Cloudflare (speed.cloudflare.com), диск — записью 200 МБ.';
    if (s) {
      ping.innerHTML = ''; ping.append(h('div', { class: 'hint' }, '⏳ Пинг от вашего компьютера до сервера…'));
      const p = await api.netPingSeries(s.id, 15);
      ping.innerHTML = '';
      if (p.ok) { const ok = p.list.filter(x => x != null); ping.append(h('h4', {}, `Пинг от вас до сервера (TCP, порт ${p.port}): средний ${ok.length ? Math.round(ok.reduce((a, b) => a + b, 0) / ok.length) : '—'} мс · потерь ${p.list.length - ok.length} из ${p.list.length}`), speedChart(p.list)); }
    }
  };
  const doRoute = async () => {
    if (!s) return;
    route.innerHTML = ''; route.append(h('div', { class: 'hint' }, '⏳ Строю маршрут (до минуты)…'));
    const r = await api.netTrace(s.id);
    route.innerHTML = '';
    if (!r.ok) return route.append(errBox(r.error));
    const max = Math.max(20, ...r.hops.map(x => x.ms || 0));
    route.append(h('h4', {}, `Маршрут: ${r.hops.length} узлов`), h('div', { class: 'hops' }, ...r.hops.map(x => h('div', { class: 'hop' }, h('span', { class: 'hn' }, x.n), h('span', { class: 'hip pii' }, x.ip || '* * *'), h('span', { class: 'hbar' }, h('i', { style: `width:${x.ms != null ? Math.max(2, 100 * x.ms / max) : 0}%` })), h('b', {}, x.ms != null ? Math.round(x.ms) + ' мс' : '—')))));
  };
  toolDialog('⚡ Скорость сервера и маршрут — ' + t.title, h('div', { class: 'p14bar' }, btn('⟳ Повторить тест', run, 'ok'), s ? btn('🗺 Показать маршрут до сервера', doRoute) : null), g, info, ping, route);
  $('#dlgTool .dlg').classList.add('xwide'); $('#dlgTool').addEventListener('closed', () => $('#dlgTool .dlg').classList.remove('xwide'), { once: true });
  run();
}

// ================= 219. Сканер уязвимостей и настроек безопасности =================
function openVulnScan() {
  panel('Проверка безопасности сервера', 'shield', async (t, box, reload) => {
    busy(box, 'Проверяю сервер: обновления, SSH, файрвол, открытые порты… (до минуты)');
    const script = [
      'PM=$(for m in apt-get dnf yum apk; do command -v $m >/dev/null && { echo $m; break; }; done); echo PM=$PM',
      'if [ "$PM" = apt-get ]; then apt-get update -qq >/dev/null 2>&1; apt list --upgradable 2>/dev/null | grep / | awk -F/ \'{print "UPD="$1"|"$2}\'; fi',
      'if [ "$PM" = dnf ] || [ "$PM" = yum ]; then $PM -q updateinfo list --security 2>/dev/null | awk \'NF>=3{print "SEC="$3}\'; $PM -q check-update 2>/dev/null | awk \'NF==3 && $1 !~ /^Last/{print "UPD="$1"|"$3}\'; fi',
      '[ -f /var/run/reboot-required ] && echo REBOOT=1',
      'echo KERNEL=$(uname -r)',
      'sshd -T 2>/dev/null | grep -Ei "^(permitrootlogin|passwordauthentication|port|pubkeyauthentication) " | awk \'{print "SSH_"$1"="$2}\'',
      'command -v ufw >/dev/null && echo UFW=$(ufw status 2>/dev/null | head -1 | awk \'{print $2}\')',
      'echo F2B=$(systemctl is-active fail2ban 2>/dev/null)',
      'echo AUTO=$(systemctl is-enabled unattended-upgrades 2>/dev/null || systemctl is-enabled dnf-automatic-install.timer 2>/dev/null)',
      'ss -tlnpH 2>/dev/null | awk \'{print "PORT="$4"|"$6}\' | grep -v "127.0.0.\\|\\[::1\\]"',
      'awk -F: \'($2==""){print "EMPTYPW="$1}\' /etc/shadow 2>/dev/null',
      'awk -F: \'($3==0 && $1!="root"){print "UID0="$1}\' /etc/passwd'
    ].join('; ');
    const r = await api.srvExec(t.id, script, { sudo: true, timeout: 180000 });
    const lines = (r.out || '').split('\n');
    const all = k => lines.filter(l => l.startsWith(k + '=')).map(l => l.slice(k.length + 1));
    const one = k => all(k)[0] || '';
    const upd = all('UPD').map(x => { const [n, src] = x.split('|'); return { n, src: src || '' }; });
    const sec = new Set([...all('SEC'), ...upd.filter(u => /security/i.test(u.src)).map(u => u.n)]);
    const checks = [];
    const add = (ok, weight, title, detail, fix) => checks.push({ ok, weight, title, detail, fix });
    add(!sec.size, 25, sec.size ? `Обновления безопасности: ${sec.size}` : 'Обновления безопасности установлены', sec.size ? [...sec].slice(0, 12).join(', ') + (sec.size > 12 ? ` и ещё ${sec.size - 12}` : '') : `всего доступно обновлений: ${upd.length}`, sec.size ? ['⬆ Установить обновления безопасности', one('PM') === 'apt-get' ? `export DEBIAN_FRONTEND=noninteractive; apt-get install -y --only-upgrade ${[...sec].join(' ')}` : `${one('PM')} -y upgrade --security`] : null);
    add(!one('REBOOT'), 5, one('REBOOT') ? 'Нужна перезагрузка (обновилось ядро или библиотеки)' : 'Перезагрузка не требуется', 'Ядро: ' + one('KERNEL'), one('REBOOT') ? ['⟳ Перезагрузить сервер', 'reboot'] : null);
    const pwAuth = one('SSH_passwordauthentication'), rootL = one('SSH_permitrootlogin');
    add(pwAuth !== 'yes', 15, pwAuth === 'yes' ? 'Вход по паролю разрешён' : 'Вход по паролю выключен', pwAuth === 'yes' ? 'Пароли можно подбирать. Надёжнее — только SSH-ключ (Мастер нового VPS → «Запретить вход по паролю»).' : 'Только по ключу ✔', null);
    add(rootL !== 'yes', 5, rootL === 'yes' ? 'root может входить по паролю' : 'root: вход ' + (rootL || '—'), 'Рекомендуется prohibit-password (root — только по ключу)', null);
    add(one('SSH_port') !== '22', 3, one('SSH_port') === '22' ? 'SSH на стандартном порту 22' : 'SSH на порту ' + one('SSH_port'), one('SSH_port') === '22' ? 'Не опасно само по себе, но на 22 больше ботов. С Fail2ban — нормально.' : '', null);
    add(one('UFW') === 'active', 15, one('UFW') === 'active' ? 'Файрвол UFW включён' : 'Файрвол не включён', one('UFW') ? '' : 'UFW не установлен', one('UFW') === 'active' ? null : ['🛡 Открыть панель файрвола', '#ufw']);
    add(one('F2B') === 'active', 10, one('F2B') === 'active' ? 'Fail2ban работает' : 'Fail2ban не работает', 'Блокирует IP, которые подбирают пароль', one('F2B') === 'active' ? null : ['🔥 Открыть Fail2ban', '#f2b']);
    add(/enabled/.test(one('AUTO')), 10, /enabled/.test(one('AUTO')) ? 'Автообновления безопасности включены' : 'Автообновления безопасности выключены', '', /enabled/.test(one('AUTO')) ? null : ['✔ Включить автообновления', one('PM') === 'apt-get' ? "export DEBIAN_FRONTEND=noninteractive; apt-get install -y unattended-upgrades && printf 'APT::Periodic::Update-Package-Lists \"1\";\\nAPT::Periodic::Unattended-Upgrade \"1\";\\n' > /etc/apt/apt.conf.d/20auto-upgrades && systemctl enable --now unattended-upgrades" : `${one('PM')} install -y dnf-automatic && systemctl enable --now dnf-automatic-install.timer`]);
    const empty = all('EMPTYPW'), uid0 = all('UID0');
    add(!empty.length, 10, empty.length ? 'Пользователи без пароля: ' + empty.join(', ') : 'Нет пользователей с пустым паролем', '', null);
    add(!uid0.length, 10, uid0.length ? 'Кроме root, права root у: ' + uid0.join(', ') : 'Права root только у root', uid0.length ? 'Если вы их не создавали — это признак взлома!' : '', null);
    const ports = all('PORT').map(x => { const [a, p] = x.split('|'); return { a, p: (p || '').replace(/users:\(\("?([^",]+).*/, '$1') }; });
    const score = Math.max(0, 100 - checks.filter(c => !c.ok).reduce((a, c) => a + c.weight, 0));
    box.innerHTML = '';
    box.append(h('div', { class: 'vscore' }, h('div', { class: 'vsc ' + (score >= 85 ? 'good' : score >= 60 ? 'warn' : 'bad') }, h('b', {}, score), h('small', {}, 'из 100')),
      h('div', {}, h('h3', {}, score >= 85 ? 'Сервер защищён хорошо' : score >= 60 ? 'Есть что улучшить' : 'Сервер плохо защищён'), h('div', { class: 'dim small' }, `Проверок: ${checks.length} · пройдено ${checks.filter(c => c.ok).length}`))));
    for (const c of checks) box.append(h('div', { class: 'vchk ' + (c.ok ? 'ok' : 'no') }, h('span', { class: 'vci' }, c.ok ? '✔' : '!'), h('div', { class: 'grow' }, h('b', {}, c.title), c.detail ? h('div', { class: 'dim small' }, c.detail) : null),
      c.fix ? btn(c.fix[0], async () => {
        if (c.fix[1] === '#ufw') { hideModal('#dlgTool'); return openUfw(); }
        if (c.fix[1] === '#f2b') { hideModal('#dlgTool'); return openFail2ban(); }
        if (c.fix[1] === 'reboot') { if (!confirm('Перезагрузить сервер? Подключение оборвётся на 1–2 минуты.')) return; return runInTerm(t, (await sudoPrefix(t)) + 'reboot', 'Сервер перезагружается'); }
        hideModal('#dlgTool'); runInTerm(t, (await sudoPrefix(t)) + 'sh -c ' + Qv(c.fix[1]), 'Выполняется в терминале');
      }, 'ok') : null));
    if (ports.length) box.append(h('h4', {}, `Открытые наружу порты: ${ports.length}`), tbl(['Адрес:порт', 'Программа'], ports.map(p => h('tr', {}, h('td', {}, h('code', { class: 'pii' }, p.a)), h('td', {}, p.p || '—')))), h('p', { class: 'hint small left' }, 'Закройте файрволом то, что не должно быть доступно из интернета (базы данных, панели без SSL).'));
    box.append(h('div', { class: 'p14bar' }, h('span', { class: 'grow' }), btn('⟳ Проверить снова', reload)));
    try { if (score >= 85) ach('secure'); } catch { }
  });
}

// ================= 221. Живые обои: нагрузка серверов на главном экране =================
const LIVE = { cv: null, raf: 0, pts: [] };
function liveHome() {
  const home = $('#view-home'); if (!home) return;
  const on = sub('display').liveHome !== false && sub('display').animations !== false;
  if (!on) { if (LIVE.cv) { LIVE.cv.remove(); LIVE.cv = null; cancelAnimationFrame(LIVE.raf); } return; }
  if (!LIVE.cv) { LIVE.cv = h('canvas', { class: 'livehome' }); home.prepend(LIVE.cv); }
  cancelAnimationFrame(LIVE.raf);
  const cv = LIVE.cv, g = cv.getContext('2d');
  const COLORS = ['#4aa3ff', '#3ddc84', '#ffd166', '#c77dff', '#ff5c6c', '#4ad7ff', '#ff9f1c'];
  let last = 0;
  const draw = ts => {
    LIVE.raf = requestAnimationFrame(draw);
    if (!home.classList.contains('active') || document.hidden || ts - last < 50) return; last = ts;
    const W = cv.width = home.clientWidth * devicePixelRatio, H = cv.height = home.clientHeight * devicePixelRatio;
    if (!W || !H) return;
    g.clearRect(0, 0, W, H);
    const series = [...tabs.values()].filter(t => t.status === 'on' && t.cpuHist && t.cpuHist.length > 1);
    const tt = ts / 1000;
    // мягкие волны: по одной на подключённый сервер (высота — загрузка CPU), иначе спокойный фон
    const waves = series.length ? series.slice(0, 7).map((t, i) => ({ c: COLORS[i % COLORS.length], hist: t.cpuHist.slice(-60), name: t.title })) : [{ c: '#4aa3ff', hist: null }, { c: '#3ddc84', hist: null }];
    waves.forEach((w, i) => {
      g.beginPath();
      const base = H * (0.55 + i * 0.06);
      for (let x = 0; x <= W; x += 8 * devicePixelRatio) {
        let load = 0.15;
        if (w.hist) { const k = (x / W) * (w.hist.length - 1); const a = w.hist[Math.floor(k)] || 0, b = w.hist[Math.ceil(k)] || 0; load = (a + (b - a) * (k % 1)) / 100; }
        const y = base - load * H * 0.35 + Math.sin(x / (120 * devicePixelRatio) + tt * (0.6 + i * 0.15)) * 10 * devicePixelRatio;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.lineTo(W, H); g.lineTo(0, H); g.closePath();
      const gr = g.createLinearGradient(0, base - H * 0.3, 0, H); gr.addColorStop(0, w.c + '40'); gr.addColorStop(1, w.c + '00');
      g.fillStyle = gr; g.fill();
    });
    // точки серверов: доступные мерцают зелёным, недоступные — красным
    const ss = S ? S.sessions.filter(s => STATUS[s.id] !== undefined && STATUS[s.id] !== null).slice(0, 40) : [];
    ss.forEach((s, i) => {
      const x = W * (0.06 + 0.88 * ((i * 0.618) % 1)), y = H * (0.12 + 0.3 * ((i * 0.37) % 1));
      const up = typeof STATUS[s.id] === 'number', r = (3 + Math.sin(tt * 2 + i) * 1.2) * devicePixelRatio;
      g.beginPath(); g.arc(x, y, r * 3, 0, Math.PI * 2); g.fillStyle = up ? 'rgba(61,220,132,.08)' : 'rgba(229,72,77,.12)'; g.fill();
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = up ? 'rgba(61,220,132,.7)' : 'rgba(229,72,77,.8)'; g.fill();
    });
    if (series.length) { g.font = `${11 * devicePixelRatio}px Segoe UI, sans-serif`; series.slice(0, 7).forEach((t, i) => { g.fillStyle = COLORS[i % COLORS.length]; g.fillText(`● ${t.title} — CPU ${t.cpuHist[t.cpuHist.length - 1] || 0}%`, 16 * devicePixelRatio, H - (14 + i * 16) * devicePixelRatio); }); }
  };
  LIVE.raf = requestAnimationFrame(draw);
}

// ================= меню, инструменты, настройки =================
const _extraV = window.EXTRA_TOOL_GROUPS;
window.EXTRA_TOOL_GROUPS = () => {
  const gr = _extraV();
  gr.unshift(['Новый сервер и VPN (1.5)', [
    ['servers', 'Новый VPS за 5 минут', openVpsWizard], ['shield', 'VPN-панели в 1 клик', openVpnInstall],
    ['shield', 'Проверка безопасности сервера', openVulnScan], ['stats', 'Скорость сервера и маршрут', openSpeed],
    ['globe', 'Проверка блокировок (из России и мира)', () => openBlockCheck()]]]);
  return gr;
};
if (window.X14) {
  const _siV = X14.sessItems;
  X14.sessItems = s => [..._siV(s), ...(s.host || s.hidden ? [{ label: '🚫 Проверить блокировки (Россия и мир)…', fn: () => openBlockCheck(s) }] : [])];
  const _tiV = X14.tabItems;
  X14.tabItems = (t, el) => [..._tiV(t, el), ...(t.kind === 'ssh' && t.status === 'on' ? [{ label: '⚡ Скорость сервера и маршрут', fn: () => { activate(t.id); openSpeed(); } }, { label: '🛡 Проверка безопасности', fn: () => { activate(t.id); openVulnScan(); } }] : [])];
}
ACH.push(['vps', '🚀', 'Быстрый старт', 'Настроить новый VPS мастером'], ['secure', '🛡', 'Крепость', 'Получить 85+ баллов в проверке безопасности']);
Object.assign(DEF, { 'display.liveHome': true });
const _bDispV = BUILD.display;
BUILD.display = async function () { const b = await _bDispV.call(this); return [...b, G('🌊 Живые обои', F('check', 'display.liveHome', 'Главный экран: волны нагрузки подключённых серверов и точки их доступности'))]; };
const _applyV = applyUI;
applyUI = function () { _applyV(); try { liveHome(); } catch { } };
window.openVpsWizard = openVpsWizard; window.openVpnInstall = openVpnInstall; window.openBlockCheck = openBlockCheck; window.openSpeed = openSpeed; window.openVulnScan = openVulnScan;
