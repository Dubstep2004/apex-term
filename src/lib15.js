// APEX Term 1.5 — чистая логика без окна (работает и в программе, и в автотестах Node.js):
// объяснение ошибок, подсветка IP и путей, умный двойной клик, уровни опыта, ОС сервера.
(function (root) {
  'use strict';
  const ESC_SPLIT = /(\x1b\[[0-9;?]*[ -\/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[^\[\]])/;

  // ---------- частые ошибки Linux — по-русски, с советом ----------
  // [шаблон, короткое название, что значит, что сделать, команда-подсказка]
  const ERRORS = [
    [/are you root\?|must be run as root|only root can|requires root privileges|need to be root/i, 'Нужны права root', 'Команде нужны права администратора, а вы вошли обычным пользователем.', 'Повторите команду с sudo в начале — «sudo !!» повторит последнюю команду от root.', 'sudo !!'],
    [/permission denied \(publickey/i, 'Сервер не принял ключ', 'Сервер разрешает вход только по SSH-ключу, а ваш ключ не подошёл.', 'Проверьте, что в настройках сессии выбран правильный ключ и что публичный ключ есть на сервере в ~/.ssh/authorized_keys.'],
    [/permission denied|отказано в доступе/i, 'Нет прав доступа', 'У текущего пользователя нет прав на этот файл, папку или действие.', 'Выполните команду от root: добавьте sudo в начало. Или проверьте права файла: ls -l <файл>.', 'sudo !!'],
    [/command not found|команда не найдена/i, 'Команда не найдена', 'Такой программы нет на сервере или она не в PATH. Частая причина — опечатка или программа не установлена.', 'Проверьте написание. Установить: apt install <пакет> (Debian/Ubuntu) или dnf install <пакет>.'],
    [/no such file or directory|нет такого файла или каталога/i, 'Файл или папка не найдены', 'По этому пути ничего нет: опечатка в имени, неверная текущая папка или файл удалён.', 'Посмотрите, где вы: pwd, и что рядом: ls -la.', 'pwd && ls -la'],
    [/no space left on device|недостаточно места/i, 'Закончилось место на диске', 'Диск сервера заполнен — программы не могут записывать файлы и логи.', 'Посмотрите, что занимает место: df -h и du -sh /* | sort -h. Часто помогает очистка логов и Docker.', 'df -h; du -xsh /* 2>/dev/null | sort -h | tail'],
    [/connection refused|соединение отклонено/i, 'Соединение отклонено', 'На этом порту никто не слушает: служба не запущена или порт другой.', 'Проверьте службу: systemctl status <служба> и открытые порты: ss -tlnp.', 'ss -tlnp'],
    [/connection timed out|operation timed out|timed out/i, 'Время ожидания истекло', 'Ответа нет: хост недоступен, мешает файрвол или неверный адрес/порт.', 'Проверьте пинг, правила файрвола (ufw status) и правильность адреса.'],
    [/temporary failure in name resolution|could not resolve host|name or service not known/i, 'Не работает DNS', 'Сервер не может узнать IP по имени сайта — нет интернета или не настроен DNS.', 'Проверьте интернет: ping 1.1.1.1. Если пинг есть — DNS: cat /etc/resolv.conf.', 'ping -c 3 1.1.1.1; cat /etc/resolv.conf'],
    [/network is unreachable|no route to host/i, 'Сеть недоступна', 'До адреса нет маршрута: сеть не настроена, интерфейс выключен или хост за файрволом.', 'Посмотрите адреса и маршруты: ip a и ip r.', 'ip a; ip r'],
    [/address already in use|port is already allocated|bind.*failed/i, 'Порт уже занят', 'Другая программа уже слушает этот порт.', 'Узнайте, кто занял порт: ss -tlnp | grep <порт>, и остановите её или выберите другой порт.', 'ss -tlnp'],
    [/could not get lock|unable to acquire the dpkg frontend lock|is another process using it/i, 'Менеджер пакетов занят', 'Сейчас идёт другая установка или автообновление (apt/unattended-upgrades).', 'Подождите пару минут. Посмотреть, что работает: ps aux | grep -E "apt|dpkg".', 'ps aux | grep -E "apt|dpkg" | grep -v grep'],
    [/unable to locate package|no match for argument|nothing provides/i, 'Пакет не найден', 'В репозиториях нет пакета с таким именем — опечатка или не обновлён список пакетов.', 'Обновите список: apt update, затем повторите. Поиск: apt search <слово>.', 'apt update'],
    [/dpkg was interrupted/i, 'Прервана установка пакетов', 'Прошлая установка оборвалась, и dpkg ждёт завершения.', 'Выполните: dpkg --configure -a', 'sudo dpkg --configure -a'],
    [/unmet dependencies|broken packages/i, 'Сломанные зависимости', 'Пакеты требуют версии, которые не установлены.', 'Попробуйте: apt --fix-broken install', 'sudo apt --fix-broken install'],
    [/(?:^|\n)\s*Killed\s*$|out of memory|oom-kill|cannot allocate memory/im, 'Не хватило памяти', 'Системе не хватило оперативной памяти, и процесс был остановлен.', 'Посмотрите память: free -h. Помогает swap-файл (Сервер → Swap) или более мощный тариф.', 'free -h'],
    [/segmentation fault|core dumped/i, 'Программа упала (segfault)', 'Программа обратилась к чужой памяти и аварийно завершилась. Это ошибка самой программы или её версии.', 'Обновите программу или поищите текст ошибки вместе с её названием.'],
    [/read-only file system/i, 'Диск только для чтения', 'Файловая система смонтирована только для чтения — часто после сбоя диска.', 'Посмотрите сообщения ядра: dmesg | tail. Может понадобиться проверка диска и перезагрузка.', 'dmesg | tail -n 30'],
    [/operation not permitted/i, 'Действие запрещено', 'Даже root не может это сделать: файл защищён (chattr +i), это контейнер или ограничение ядра.', 'Проверьте атрибуты: lsattr <файл>.'],
    [/too many open files/i, 'Слишком много открытых файлов', 'Программа упёрлась в лимит открытых файлов.', 'Посмотрите лимит: ulimit -n. Поднимается в /etc/security/limits.conf или в службе (LimitNOFILE).', 'ulimit -n'],
    [/host key verification failed|remote host identification has changed/i, 'Ключ сервера изменился', 'Сохранённый отпечаток сервера не совпадает — сервер переустановили или это подмена.', 'Если сервер переустанавливали — удалите старый ключ: ssh-keygen -R <адрес>.'],
    [/certificate has expired|certificate verify failed|ssl certificate problem/i, 'Проблема с SSL-сертификатом', 'Сертификат сайта истёк, выдан не на тот домен или системе не хватает корневых сертификатов.', 'Проверьте сертификат: Инструменты → Проверка SSL. Обновить корневые: apt install --reinstall ca-certificates.'],
    [/502 bad gateway/i, '502 Bad Gateway', 'Веб-сервер (nginx) не может достучаться до приложения за ним — оно не запущено или упало.', 'Проверьте приложение и логи nginx: tail /var/log/nginx/error.log.', 'tail -n 30 /var/log/nginx/error.log'],
    [/nginx: \[emerg\]|nginx: configuration file .* test failed/i, 'Ошибка в настройках nginx', 'В конфиге nginx ошибка — он не запустится с этими настройками.', 'Проверьте конфиг: nginx -t — там будет файл и номер строки.', 'sudo nginx -t'],
    [/job for .* failed|failed to start/i, 'Служба не запустилась', 'systemd не смог запустить службу.', 'Подробности: systemctl status <служба> и journalctl -xeu <служба>.'],
    [/unit .* not found|could not be found/i, 'Служба не найдена', 'Нет службы с таким именем — опечатка или программа не установлена.', 'Список служб: systemctl list-units --type=service.'],
    [/cannot connect to the docker daemon|docker\.sock/i, 'Docker не запущен', 'Служба Docker не работает или у пользователя нет доступа к ней.', 'Запустите: systemctl start docker. Без sudo — добавьте пользователя в группу docker.', 'sudo systemctl start docker'],
    [/exec format error/i, 'Не та архитектура', 'Файл собран для другого процессора (например, ARM вместо x86) или это не программа.', 'Проверьте архитектуру сервера: uname -m, и скачайте подходящую сборку.', 'uname -m'],
    [/bad interpreter/i, 'Неверный интерпретатор скрипта', 'В первой строке скрипта (#!) указан несуществующий путь или файл с переводами строк Windows (\\r).', 'Уберите \\r: sed -i "s/\\r$//" <скрипт>.'],
    [/is a directory/i, 'Это папка, а не файл', 'Команда ждала файл, а получила папку.', 'Для папок часто нужен ключ -r (например, cp -r, rm -r).'],
    [/not a directory/i, 'Это файл, а не папка', 'В пути встретился файл там, где ожидалась папка.', 'Проверьте путь по частям: ls -la.'],
    [/directory not empty/i, 'Папка не пустая', 'rmdir удаляет только пустые папки.', 'Удалить с содержимым: rm -r <папка> (осторожно!).'],
    [/argument list too long/i, 'Слишком много файлов в команде', 'Маска (*) раскрылась в слишком длинный список.', 'Используйте find … -delete или xargs.'],
    [/authentication failed|access denied for user/i, 'Неверный логин или пароль', 'Сервер (база данных, служба) не принял логин или пароль.', 'Проверьте логин, пароль и с какого адреса разрешён вход.'],
    [/disk quota exceeded/i, 'Превышена квота диска', 'Пользователю отведено ограниченное место, и оно закончилось.', 'Посмотрите квоту: quota -s.'],
    [/syntax error/i, 'Синтаксическая ошибка', 'В команде или файле ошибка в написании: кавычки, скобки, лишний символ.', 'Проверьте строку, на которую указывает сообщение.'],
    [/no such host|unknown host/i, 'Неизвестный хост', 'Такого имени сервера нет — опечатка или DNS не знает этот адрес.', 'Проверьте написание адреса.'],
    [/sudo: .* incorrect password|sorry, try again/i, 'Неверный пароль sudo', 'Введён неверный пароль пользователя для sudo.', 'Введите пароль текущего пользователя (не root). Ввод не виден — это нормально.'],
    [/is not in the sudoers file/i, 'Нет прав sudo', 'Пользователю не разрешено использовать sudo.', 'Попросите root добавить его: usermod -aG sudo <пользователь> (Сервер → Пользователи).']
  ];
  const strip = s => String(s || '').replace(new RegExp(ESC_SPLIT.source, 'g'), '');
  function explainError(text) {
    const t = strip(text);
    for (const [re, title, what, fix, cmd] of ERRORS) { const m = t.match(re); if (m) return { title, what, fix, cmd: cmd || '', match: m[0] }; }
    return null;
  }

  // ---------- подсветка IP и путей (только обычный текст, escape-коды не трогаем) ----------
  const IP_RE = /(?<![\w.])(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}(?::\d{1,5})?(?![\w.])/g;
  const PATH_RE = /(?<![\w~.:\/-])(?:~|\/(?:etc|var|usr|opt|home|root|srv|tmp|lib|bin|sbin|dev|proc|sys|mnt|media|run|boot))(?:\/[\w.@+-]+)+\/?/g;
  // st — состояние между кусками вывода: { colored } — сейчас уже задан цвет программой
  function colorize(d, opts = {}, st = {}) {
    if (!d || d.length > 200000) return d;
    return d.split(ESC_SPLIT).map((part, i) => {
      if (i % 2) {
        const m = part.match(/^\x1b\[([0-9;]*)m$/);
        if (m) { const ps = m[1].split(';'); for (let k = 0; k < ps.length; k++) { const v = +ps[k] || 0; if (v === 0 || v === 39) st.colored = false; else if ((v >= 30 && v <= 37) || (v >= 90 && v <= 97)) st.colored = true; else if (v === 38) { st.colored = true; k += ps[k + 1] === '5' ? 2 : 4; } } }
        return part;
      }
      if (st.colored) return part;
      let p = part;
      if (opts.ip !== false) p = p.replace(IP_RE, m => '\x1b[35m' + m + '\x1b[39m');
      if (opts.path !== false) p = p.replace(PATH_RE, m => '\x1b[34m' + m + '\x1b[39m');
      return p;
    }).join('');
  }
  // если уже раскрашено программой (ls --color, git) — не перекрашиваем: работаем только по «голому» тексту

  // ---------- умный двойной клик: IP, IP:порт, user@host, URL, путь, email ----------
  const TOKEN_RES = [/https?:\/\/[^\s"'<>`]+/g, /[\w.-]+@[\w.-]+(?::\d+)?/g, /(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}(?::\d{1,5})?/g, /(?:~|\.{0,2})?\/[\w.@+\-\/]+/g];
  function tokenAt(line, col) {
    let best = null;
    for (const re of TOKEN_RES) {
      re.lastIndex = 0; let m;
      while ((m = re.exec(line))) {
        let v = m[0].replace(/[.,;:!?)\]}>'"]+$/, '');
        const s = m.index, e = s + v.length;
        if (col >= s && col < e && (!best || v.length > best.text.length)) best = { start: s, text: v };
      }
    }
    return best;
  }

  // ---------- уровни опыта ----------
  // опыт: подключение 10, минута в терминале 1, новый сервер 25, достижение 50
  function xpOf(st) {
    st = st || {};
    return (st.connects || 0) * 10 + Math.floor((st.seconds || 0) / 60) + Object.keys(st.servers || {}).length * 25 + (st.achCount || 0) * 50 + (st.bonus || 0);
  }
  const LEVEL_NAMES = ['Новичок', 'Ученик', 'Юзер', 'Консольщик', 'Скриптер', 'Админ', 'Сисадмин', 'DevOps', 'Гуру Linux', 'Мастер серверов', 'Повелитель SSH', 'Легенда APEX'];
  function levelOf(xp) {
    // уровень n требует 50·n·(n+1) опыта: 100, 300, 600, 1000…
    let n = 0; while (50 * (n + 1) * (n + 2) <= xp) n++;
    const cur = 50 * n * (n + 1), next = 50 * (n + 1) * (n + 2);
    return { level: n + 1, name: LEVEL_NAMES[Math.min(n, LEVEL_NAMES.length - 1)], xp, cur, next, pct: Math.round(100 * (xp - cur) / (next - cur)) };
  }

  // ---------- ОС сервера по /etc/os-release ----------
  const OS = {
    ubuntu: ['Ubuntu', '#E95420', 'U'], debian: ['Debian', '#D70A53', 'D'], centos: ['CentOS', '#9C27B0', 'C'], rhel: ['Red Hat', '#EE0000', 'RH'],
    fedora: ['Fedora', '#3C6EB4', 'F'], almalinux: ['AlmaLinux', '#0F4266', 'A'], rocky: ['Rocky Linux', '#10B981', 'R'], arch: ['Arch Linux', '#1793D1', 'A'],
    alpine: ['Alpine', '#0D597F', 'Al'], opensuse: ['openSUSE', '#73BA25', 'S'], 'opensuse-leap': ['openSUSE', '#73BA25', 'S'], amzn: ['Amazon Linux', '#FF9900', 'Am'],
    ol: ['Oracle Linux', '#C74634', 'O'], linuxmint: ['Linux Mint', '#87CF3E', 'M'], kali: ['Kali', '#557C94', 'K'], freebsd: ['FreeBSD', '#AB2B28', 'Fb'],
    raspbian: ['Raspberry Pi OS', '#C51A4A', 'Pi'], astra: ['Astra Linux', '#2B5CAB', 'As'], windows: ['Windows', '#0078D4', 'W'], linux: ['Linux', '#555', 'L']
  };
  function parseOsRelease(text) {
    const kv = {}; for (const l of String(text || '').split('\n')) { const m = l.match(/^([A-Z_]+)=("?)(.*)\2\s*$/); if (m) kv[m[1]] = m[3]; }
    let id = (kv.ID || '').toLowerCase();
    if (!OS[id]) { const like = (kv.ID_LIKE || '').toLowerCase().split(/\s+/).find(x => OS[x]); id = like || (/freebsd/i.test(text) ? 'freebsd' : id ? 'linux' : ''); }
    return id ? { id, name: kv.PRETTY_NAME || (OS[id] || OS.linux)[0], version: kv.VERSION_ID || '' } : null;
  }

  const api = { ERRORS, explainError, colorize, tokenAt, xpOf, levelOf, OS, parseOsRelease, strip };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.L15 = api;
})(typeof window !== 'undefined' ? window : globalThis);
