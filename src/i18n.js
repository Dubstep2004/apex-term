// Английский язык интерфейса. Русский — основной: строки переводятся «на лету» по словарю.
(function () {
  const D = {
    'Терминал': 'Terminal', 'Сессии': 'Sessions', 'Вид': 'View', 'Туннели': 'Tunnels', 'Инструменты': 'Tools', 'Справка': 'Help',
    'Сессия': 'Session', 'Серверы': 'Servers', 'Сплит': 'Split', 'МультиВвод': 'MultiExec', 'Команды': 'Macros', 'Игры': 'Games', 'Экран': 'Fullscreen',
    'Блокировка': 'Lock', 'Настройки': 'Settings', 'Импорт': 'Import', 'Выход': 'Exit',
    'Новая сессия': 'New session', 'Новая сессия…': 'New session…', 'Новая папка': 'New folder', 'Новая папка…': 'New folder…',
    'Локальный терминал': 'Local terminal', 'Локальный терминал Windows (PowerShell, CMD, WSL)': 'Local Windows terminal (PowerShell, CMD, WSL)',
    'Импорт из MobaXterm': 'Import from MobaXterm', 'Импорт из MobaXterm…': 'Import from MobaXterm…',
    'Быстрое подключение / поиск…': 'Quick connect / search…', 'Сессии пользователя': 'User sessions',
    'Мониторинг сервера': 'Remote monitoring', 'Следовать за папкой терминала': 'Follow terminal folder',
    'Быстрые команды': 'Macros', 'Библиотека команд': 'Command library', 'Добавить свою': 'Add your own',
    'Клик — отправить в активную вкладку.': 'Click — send to active tab.', 'С МультиВводом — во все сразу.': 'With MultiExec — to all tabs.',
    'SSH, SFTP и панели в одном окне': 'SSH, SFTP and panels in one window', 'Недавние сессии': 'Recent sessions',
    'Пока пусто. Создайте сессию или импортируйте из MobaXterm.': 'Nothing yet. Create a session or import from MobaXterm.',
    'APEX Term · бесплатная версия без ограничений · сессии хранятся только на этом ПК, пароли зашифрованы Windows': 'APEX Term · free, no limits · sessions are stored only on this PC, passwords encrypted by Windows',
    'Откройте SSH-вкладку — здесь появятся файлы сервера.': 'Open an SSH tab — server files will appear here.',
    'Файлы можно перетащить сюда мышкой.': 'You can drag files here.',
    'Вверх': 'Up', 'Домой': 'Home', 'Обновить': 'Refresh', 'Загрузить файлы': 'Upload files', 'Скачать': 'Download', 'Удалить': 'Delete',
    'Настройки сессии': 'Session settings', 'Браузер': 'Browser', 'Выберите тип сессии…': 'Choose a session type…', 'Выберите тип сессии': 'Choose a session type',
    'Основные настройки SSH': 'Basic SSH settings', 'Основные настройки SFTP': 'Basic SFTP settings', 'Основные настройки Telnet': 'Basic Telnet settings', 'Основные настройки RDP': 'Basic RDP settings',
    'Удалённый хост *': 'Remote host *', 'Пользователь': 'Username', 'Порт': 'Port', 'Адрес панели': 'Panel address',
    'Авторизация': 'Authentication', 'Способ': 'Method', 'Пароль': 'Password', 'Ключ (id_rsa, .pem, OpenSSH)': 'Key (id_rsa, .pem, OpenSSH)',
    'Файл ключа': 'Key file', 'Пароль ключа': 'Key passphrase', 'Пароль сохранён': 'Password saved', 'удалить сохранённый': 'delete saved', 'сбросить ключ сервера': 'reset host key',
    'не сохранять — спросить при входе': "don't save — ask on login", 'не нужен': 'not needed',
    'Расширенные': 'Advanced', 'Сеть': 'Network', 'Закладка': 'Bookmark',
    'Выполнить команду после входа': 'Execute command after login',
    'Поддерживать соединение (keepalive — не отваливается при простое)': 'Keepalive (no disconnect when idle)',
    'Сжатие трафика (для медленного интернета)': 'Compression (for slow connections)',
    'Размер шрифта': 'Font size', 'Тема': 'Theme', 'Как в настройках': 'As in settings',
    'Подключаться через промежуточный сервер (jump host)': 'Connect through a jump host', '— напрямую —': '— direct —',
    'Удобно, если нода закрыта файрволом и пускает только с другого сервера. У промежуточного сервера должен быть сохранён пароль или ключ.': 'Useful when a node is firewalled and only accepts connections from another server. The jump host must have a saved password or key.',
    'Название': 'Name', 'Папка': 'Folder', 'Цвет': 'Color', 'Заметка': 'Note',
    'например: #1 Германия': 'e.g. #1 Germany', 'тариф, где куплен, до какого числа оплачен…': 'plan, provider, paid until…',
    'Отмена': 'Cancel', 'Сохранить': 'Save', 'Закрыть': 'Close', 'Да': 'Yes', 'Нет': 'No', 'OK': 'OK',
    'Вход на сервер': 'Server login', 'Сохранить пароль (зашифрован Windows)': 'Save password (encrypted by Windows)', 'Войти': 'Log in',
    'Неверный пароль, попробуйте ещё раз': 'Wrong password, try again',
    'APEX Term заблокирован': 'APEX Term is locked', 'Введите мастер-пароль': 'Enter master password', 'Разблокировать': 'Unlock', 'Windows Hello': 'Windows Hello',
    'Мастер-пароль': 'Master password', 'Текущий мастер-пароль': 'Current master password', 'Новый мастер-пароль': 'New master password', 'Повторите': 'Repeat',
    'Пароли не совпадают': "Passwords don't match", 'Подождите…': 'Please wait…', 'Отключить защиту': 'Disable protection',
    'Настройки APEX Term': 'APEX Term settings', 'Общие': 'General', 'SSH': 'SSH', 'Панель': 'Toolbar', 'Разное': 'Misc', 'Защита': 'Security',
    'Что нового': "What's new", 'Версии': 'Versions', 'О программе': 'About', '✔ Сохранить': '✔ Save',
    'Запуск и работа': 'Startup', 'Спрашивать перед закрытием вкладки с подключением': 'Ask before closing a connected tab',
    'Проверять обновления на GitHub при запуске и раз в 6 часов': 'Check GitHub for updates at startup and every 6 hours',
    'Язык интерфейса': 'Interface language', 'Внешний редактор': 'External editor', 'Открывать файлы сервера в программе': 'Open server files with',
    'встроенный редактор (пусто)': 'built-in editor (empty)',
    'Например Notepad++ или VS Code. Файл скачивается, открывается в редакторе, и каждое сохранение само загружается обратно на сервер.': 'E.g. Notepad++ or VS Code. The file is downloaded, opened in the editor, and every save is uploaded back to the server.',
    'Обновления с GitHub': 'Updates from GitHub', 'Ещё не проверялось': 'Not checked yet', '🔄 Проверить сейчас': '🔄 Check now',
    'Источник: github.com/Dubstep2004/apex-term/releases': 'Source: github.com/Dubstep2004/apex-term/releases',
    'Сессии и резервные копии': 'Sessions and backups', 'Автоматически сохранять резервную копию настроек (раз в день, 10 последних)': 'Automatically back up configuration (daily, keep 10)',
    '📦 Перенос на другой ПК…': '📦 Move to another PC…', 'Список сессий в файл': 'Sessions list to file', '📂 Папка с копиями': '📂 Backups folder',
    'Внешний вид терминала': 'Terminal look and feel', 'Шрифт': 'Font', 'Размер': 'Size', 'Цвета терминала': 'Terminal colors', 'Как оформление программы': 'Same as app design',
    'Курсор': 'Cursor', 'Блок': 'Block', 'Черта': 'Bar', 'Подчёркивание': 'Underline', 'Consolas (по умолчанию)': 'Consolas (default)',
    'Подсветка слов: ошибки — красным, предупреждения — жёлтым, OK/успех — зелёным': 'Syntax highlighting: errors red, warnings yellow, OK/success green',
    'Свои слова для подсветки (бирюзовым)': 'Custom keywords (cyan)', 'Строк истории прокрутки': 'Scrollback lines',
    'Возможности терминала': 'Terminal features', 'Вставка правой кнопкой': 'Paste using right-click', 'Предупреждать при вставке нескольких строк': 'Warn before pasting multiple lines',
    'Копировать при выделении': 'Copy on select', 'Звук сигнала терминала': 'Terminal bell sound',
    'Запись вывода терминала в файл': 'Log terminal output to file', 'Записывать всё, что происходит в терминале': 'Log everything in the terminal',
    'Папка для логов': 'Log directory', 'Имя файла': 'Log filename', 'Тип лога': 'Log type', 'Только текст': 'Printable output', 'Как есть (с цветами)': 'Raw (with colors)',
    'Оболочка по умолчанию': 'Default shell', 'Автоматически': 'Automatic', 'Стартовая папка': 'Home directory', 'папка пользователя': 'user folder',
    'Использовать системный PATH Windows': 'Use Windows PATH',
    'Файлы (SFTP) и мониторинг': 'SSH browser and monitoring', 'Файловый браузер SFTP': 'Graphical SFTP browser', 'Мониторинг сервера (строка внизу)': 'Remote monitoring (bottom bar)',
    'Открывать файлы сервера сразу после входа': 'Switch to SFTP browser after login', 'Сохранять даты файлов при передаче': 'Preserve file dates during transfers',
    'Настройки SSH': 'SSH settings', 'Пользователь по умолчанию': 'Default login', 'Keepalive для новых сессий': 'SSH keepalive for new sessions', 'Показывать баннер сервера': 'Display SSH banner',
    'Спрашивать подтверждение при первом подключении к новому серверу': 'Validate host identity at first connection',
    'SSH-агент': 'SSH agent', 'Брать ключи из агента': 'Use keys from agent', 'Не использовать': "Don't use", 'Агент OpenSSH Windows': 'Windows OpenSSH agent',
    'Если ключи уже загружены в Pageant или в агент OpenSSH, вход будет без пароля и без файла ключа.': 'If your keys are loaded in Pageant or the OpenSSH agent, you log in without a password or key file.',
    'Оформление (25 вариантов)': 'Design (25 themes)', '★ — классическое оформление APEX. Выбор применяется сразу, «Отмена» вернёт как было.': '★ — classic APEX design. Applied instantly; Cancel restores the previous one.',
    'Цвет и форма': 'Color and shape', 'Акцентный цвет': 'Accent color', 'как в теме': 'theme default', 'Форма элементов': 'Element shape', 'Обычная': 'Normal', 'Скруглённая': 'Rounded', 'Плоская': 'Flat',
    'Прозрачность окна': 'Window transparency', 'Размер интерфейса': 'Interface size',
    'Меню, кнопки и вкладки': 'Menus, buttons and tabs', 'Меню и кнопки': 'Menus and buttons', 'Показывать всё': 'Show both', 'Только кнопки': 'Buttons only', 'Только меню': 'Menu only',
    'Кнопки панели': 'Buttons bar', 'С подписями': 'With captions', 'Только значки': 'Icons only', 'Боковая панель': 'Sidebar position', 'Слева': 'Left', 'Справа': 'Right',
    'Номера вкладок': 'Show tab numbers', 'Кнопки закрытия на вкладках': 'Show close buttons',
    'Кнопки панели инструментов': 'Toolbar buttons', 'Доступные кнопки:': 'Available buttons:', 'На панели:': 'Toolbar buttons:', '↑ Выше': '↑ Up', '↓ Ниже': '↓ Down', '⟲ Сброс': '⟲ Reset',
    'Выберите кнопку и нажмите стрелку. Изменения появятся после «Сохранить».': 'Select a button and press an arrow. Changes apply after Save.',
    'Окно программы': 'Application window', 'Разрешить запуск нескольких копий APEX Term (после перезапуска)': 'Allow multiple instances of APEX Term (after restart)',
    'Значок в трее (у часов)': 'Tray icon', 'Крестик сворачивает в трей — туннели продолжают работать': 'Close button minimizes to tray — tunnels keep running',
    'Ctrl+Alt+M — показать / спрятать APEX Term из любой программы': 'Ctrl+Alt+M — show / hide APEX Term from anywhere', 'По Ctrl+Alt+M сразу открывать локальный терминал': 'Open a local terminal on Ctrl+Alt+M',
    'Вкладки': 'Tabs', 'При запуске открывать': 'Open at startup', 'Главную страницу': 'Home page', 'Сессии, открытые в прошлый раз': 'Sessions from last time',
    'Кнопка «+» открывает': '"+" button opens', 'Окно новой сессии': 'New session dialog', 'Открывать новую вкладку рядом с текущей': 'Open new tab beside current tab',
    '🔒 Мастер-пароль': '🔒 Master password', 'Защита паролем': 'Password protection', '✅ включена': '✅ enabled', '⚠ выключена': '⚠ disabled',
    'Защищает вход в программу и все сохранённые пароли серверов (AES-256 + шифрование Windows).': 'Protects access to the app and all saved server passwords (AES-256 + Windows encryption).',
    'Задать мастер-пароль': 'Set master password', 'Сменить мастер-пароль': 'Change master password', 'Отключить': 'Disable',
    'Автоблокировка при простое': 'Auto-lock when idle', 'Выкл': 'Off', '5 минут': '5 minutes', '15 минут': '15 minutes', '30 минут': '30 minutes', '1 час': '1 hour',
    'Блокировать при сворачивании окна': 'Lock when minimized', '🪟 Windows Hello (PIN, отпечаток, лицо)': '🪟 Windows Hello (PIN, fingerprint, face)',
    'Разблокировка без ввода мастер-пароля — через PIN-код Windows, отпечаток пальца или камеру. Мастер-пароль остаётся запасным способом.': 'Unlock without typing the master password — with your Windows PIN, fingerprint or camera. The master password remains as a fallback.',
    '✅ Включено': '✅ Enabled', 'Выключено': 'Disabled', 'Включить': 'Enable', 'Выключить': 'Disable',
    'Установлена версия': 'Installed version', 'Проверить обновления': 'Check for updates', 'Проверка обновлений…': 'Checking for updates…', 'Проверяю GitHub…': 'Checking GitHub…',
    '● установлена': '● installed', 'ТЕКУЩАЯ': 'CURRENT', 'НОВОЕ': 'NEW', 'УЛУЧШЕНО': 'IMPROVED', 'ИСПРАВЛЕНО': 'FIXED', 'БЕЗОПАСНОСТЬ': 'SECURITY',
    'Сайт': 'Homepage', 'Обновления': 'Updates', 'Документация': 'Documentation', 'Сообщить об ошибке': 'Report a bug',
    'SSH, SFTP, Telnet, RDP, локальный терминал, туннели и веб-панели в одном окне.': 'SSH, SFTP, Telnet, RDP, local terminal, tunnels and web panels in one window.',
    'Все сессии и пароли хранятся только на этом компьютере. В интернет программа обращается только к вашим серверам и к GitHub для проверки обновлений.': 'All sessions and passwords are stored only on this computer. The app only connects to your servers and to GitHub to check for updates.',
    'Спасибо проектам xterm.js, ssh2, Electron, CodeMirror и node-pty.': 'Thanks to xterm.js, ssh2, Electron, CodeMirror and node-pty.',
    'Вышла новая версия': 'A new version is out', 'на GitHub': 'on GitHub', '⬇ Обновить сейчас': '⬇ Update now', 'Открыть на GitHub': 'Open on GitHub', 'Напомнить позже': 'Remind me later', 'Скачиваю…': 'Downloading…',
    'SSH-туннели (проброс портов)': 'SSH tunnels (port forwarding)', 'Сервер': 'Server', 'Порт на ПК': 'Local port', '→ Куда на сервере': '→ Remote target', 'Авто': 'Auto',
    'Новый туннель': 'New tunnel', 'Изменить туннель': 'Edit tunnel', 'Сервер (SSH)': 'Server (SSH)', 'Хост на сервере': 'Remote host', 'Запускать при старте': 'Start automatically', '＋ Добавить': '＋ Add',
    '▶ Старт': '▶ Start', '■ Стоп': '■ Stop', 'Туннелей пока нет — добавьте ниже.': 'No tunnels yet — add one below.', 'работает': 'running', 'остановлен': 'stopped', 'запуск…': 'starting…',
    'Библиотека быстрых команд': 'Command library', 'Поиск команды…': 'Search commands…', 'Выполнить в активной вкладке': 'Run in active tab', 'Добавить в мои быстрые команды': 'Add to my macros',
    'Система': 'System', 'Docker': 'Docker', 'Файрвол (UFW)': 'Firewall (UFW)', 'VPN-ноды (Xray, Remnawave, Marzban)': 'VPN nodes (Xray, Remnawave, Marzban)', 'Безопасность': 'Security', 'Службы и логи': 'Services and logs',
    'Сервер (в активной вкладке)': 'Server (active tab)', 'Офис': 'Office', 'Windows': 'Windows',
    'Процессы (top по CPU)': 'Processes (top CPU)', 'Память по процессам': 'Memory by process', 'Железо сервера': 'Server hardware', 'Что занимает место': 'Disk usage', 'Открытые порты': 'Open ports',
    'Журнал системы (ошибки)': 'System log (errors)', 'Входить без пароля (ключ)': 'Passwordless login (key)', 'Пинг': 'Ping', 'Трассировка': 'Traceroute', 'DNS-запрос': 'DNS lookup', 'Сканер портов': 'Port scanner',
    'Мой IP-адрес': 'My IP address', 'SSH-туннели': 'SSH tunnels', 'Проверка порта': 'Port check', 'Текстовый редактор': 'Text editor', 'Сравнение текстов (diff)': 'Text compare (diff)', 'Заметки': 'Notes',
    'Генератор SSH-ключей': 'SSH key generator', 'Генератор паролей': 'Password generator', 'PowerShell (админ)': 'PowerShell (admin)', 'Командная строка (админ)': 'Command Prompt (admin)',
    'Диспетчер задач': 'Task Manager', 'Службы Windows': 'Windows services', 'Сетевые подключения': 'Network connections', 'Брандмауэр': 'Firewall', 'Файл hosts': 'Hosts file', 'Сведения о системе': 'System information',
    'Сапёр': 'Minesweeper', 'Змейка': 'Snake', 'Судоку': 'Sudoku', '⟲ Заново': '⟲ Restart', '⟲ Новая': '⟲ New',
    'Сетевые инструменты': 'Network tools', 'Инструмент': 'Tool', 'Хост': 'Host', 'Запустить': 'Run', 'адрес или домен': 'address or domain', 'Проверить': 'Check',
    'Сравнение текстов': 'Text compare', '⇄ Сравнить': '⇄ Compare', '📂 Файл…': '📂 File…', 'Текст 1': 'Text 1', 'Текст 2': 'Text 2',
    'Заметки сохраняются сами: IP, тарифы, команды, напоминания…': 'Notes save automatically: IPs, plans, commands, reminders…',
    'Перенос на другой ПК': 'Move to another PC', 'Сохранить в файл': 'Save to file', 'Загрузить из файла': 'Load from file', '💾 Сохранить файл переноса': '💾 Save transfer file', '📂 Открыть файл переноса…': '📂 Open transfer file…',
    'Добавить к моим сессиям': 'Add to my sessions', 'Заменить всё (сессии, туннели, настройки)': 'Replace everything (sessions, tunnels, settings)',
    'Найти в терминале…': 'Find in terminal…', 'не найдено': 'not found', 'Назад (Shift+Enter)': 'Previous (Shift+Enter)', 'Вперёд (Enter)': 'Next (Enter)', 'Закрыть (Esc)': 'Close (Esc)',
    'Ctrl+S — сохранить · Ctrl+F — поиск': 'Ctrl+S — save · Ctrl+F — find', 'Сохранить на сервер': 'Save to server', 'Текст': 'Text',
    'Новый сервер': 'New server', 'Отпечаток ключа сервера:': 'Host key fingerprint:', 'Доверять этому серверу?': 'Trust this server?',
    'Если вы не уверены, что это ваш сервер, нажмите «Нет». Отпечаток можно сверить в панели хостинга.': "If you're not sure this is your server, press No. You can verify the fingerprint in your hosting panel.",
    '▶ Подключиться': '▶ Execute', '✎ Изменить сессию': '✎ Edit session', '⧉ Дублировать': '⧉ Duplicate session', '⎘ Копировать адрес': '⎘ Copy address', '✕ Удалить': '✕ Delete session',
    '★ В избранное (Ctrl+1…9)': '★ Add to favorites (Ctrl+1…9)', '☆ Убрать из избранного': '☆ Remove from favorites', '🔑 Входить без пароля (установить ключ)': '🔑 Passwordless login (install key)',
    '＋ Новая сессия здесь': '＋ New session here', '📁 Новая подпапка': '📁 New subfolder', '✎ Переименовать': '✎ Rename', '🟥 Красная папка': '🟥 Red folder', '🟨 Обычный цвет': '🟨 Normal color',
    '▶ Подключить все сессии папки': '▶ Execute all sessions from this folder', '✕ Удалить папку': '✕ Delete folder',
    '⟳ Переподключить': '⟳ Reconnect', '✎ Переименовать вкладку': '✎ Rename tab', '✕ Закрыть': '✕ Close', '✕ Закрыть остальные': '✕ Close others', 'Копировать': 'Copy', 'Вставить': 'Paste', 'Очистить экран': 'Clear screen',
    '📂 Открыть': '📂 Open', '↳ Перейти сюда в терминале': '↳ cd here in terminal', '✎ Открыть в редакторе': '✎ Open in editor', '⤓ Скачать': '⤓ Download', '⎘ Копировать путь': '⎘ Copy path', '⇄ Сравнить с другим файлом': '⇄ Compare with another file',
    'Переподключить вкладку': 'Reconnect tab', 'Показать/скрыть левую панель': 'Show/hide sidebar', 'Сплит экрана': 'Split screen', 'Шрифт мельче': 'Smaller font', 'Управление туннелями…': 'Manage tunnels…',
    'Справка и горячие клавиши': 'Help and shortcuts', 'Версии и обновления': 'Versions and updates', 'Сохранить список сессий в файл…': 'Export sessions list…', 'Настройки…': 'Settings…',
    'Избранное': 'Favorites', 'Все сессии…': 'All sessions…', 'Сессий пока нет': 'No sessions yet',
    'Настройки сохранены': 'Settings saved', 'Скопировано': 'Copied', 'Путь скопирован': 'Path copied', 'Адрес скопирован': 'Address copied', 'Нет активного терминала': 'No active terminal', 'Нет активного подключения': 'No active connection',
    'Откройте SSH-вкладку сервера': 'Open an SSH tab first', 'Добавлено в «Быстрые команды»': 'Added to Macros', 'Отменено': 'Canceled', 'Ошибка подключения': 'Connection error',
    'Вкладка': 'Tab', 'Новое название:': 'New name:', 'Новое имя:': 'New name:', 'Название папки:': 'Folder name:', 'Название:': 'Name:', 'Новая команда': 'New macro', 'Название кнопки:': 'Button name:',
    'Оформление (50 вариантов)': 'Design (50 themes)', 'Оформления 1.2': 'Designs 1.2', 'Новые оформления 1.3 — стекло, неон, градиент': 'New designs 1.3 — glass, neon, gradient', 'стекло': 'glass', 'неон': 'neon', 'градиент': 'gradient',
    'Ayu тёмная': 'Ayu dark', 'Ayu светлая': 'Ayu light', 'Розовый рассвет': 'Rose dawn', 'Лес светлая': 'Forest light', 'Nord светлая': 'Nord light', 'Бумага (сепия)': 'Paper (sepia)', 'Высокий контраст': 'High contrast',
    'Стекло синее': 'Blue glass', 'Стекло фиолетовое': 'Purple glass', 'Северное сияние': 'Aurora', 'Кофе': 'Coffee', 'Сакура': 'Sakura', 'Мята': 'Mint', 'Глубокий океан': 'Deep ocean', 'Карбон': 'Carbon', 'Лава': 'Lava', 'Арктика': 'Arctic', 'Королевский': 'Royal',
    'APEX классика': 'APEX classic', 'Moba тёмная': 'Moba dark', 'Windows 11 тёмная': 'Windows 11 dark', 'Windows 11 светлая': 'Windows 11 light', 'Solarized тёмная': 'Solarized dark', 'Solarized светлая': 'Solarized light',
    'Gruvbox тёмная': 'Gruvbox dark', 'Gruvbox светлая': 'Gruvbox light', 'GitHub тёмная': 'GitHub dark', 'GitHub светлая': 'GitHub light', 'Киберпанк': 'Cyberpunk', 'Матрица': 'Matrix', 'Ретро янтарь': 'Retro amber',
    'Синяя полночь': 'Blue midnight', 'Розовый закат': 'Rose sunset', 'Лес (Everforest)': 'Forest (Everforest)', 'Подключиться как…': 'Connect as…', '👤 Подключиться как…': '👤 Connect as…', '📡 Пинг хоста': '📡 Ping host',
    '✎ Переименовать сессию': '✎ Rename session', '💾 Сохранить сессию в файл': '💾 Save session to file', '🖥 Ярлык на рабочем столе': '🖥 Create a desktop shortcut', '⭐ Сделать настройки этой сессии стандартными': '⭐ Save session settings as default presets',
    '⎘ Копировать настройки сессии': '⎘ Copy session settings', '🧹 Очистить сохранённые сессии': '🧹 Clear saved sessions', '📥 Импорт сессий из файла': '📥 Import sessions from file', '📤 Экспорт всех сессий в файл': '📤 Export all sessions to file',
    '📥 Импорт из других программ': '📥 Import from third-party programs', '🌐 Создать HTML-страницу со списком': '🌐 Generate HTML web page', '📦 Поделиться с командой (файл переноса)': '📦 Share these sessions with my team',
    'Ярлык создан на рабочем столе': 'Desktop shortcut created', 'Командная строка (CMD)': 'Command Prompt (CMD)', 'Ноды': 'Nodes', 'Панели': 'Panels'
  };
  const P = [
    [/^Подключение к (.+)…$/, 'Connecting to $1…'], [/^Пароль для (.+)$/, 'Password for $1'], [/^Версия (\S+)$/, 'Version $1'], [/^Версия (.+) · Electron (.+)$/, 'Version $1 · Electron $2'],
    [/^Закрыть «(.+)»\?$/, 'Close "$1"?'], [/^Удалить сессию «(.+)»\?$/, 'Delete session "$1"?'], [/^Доступна версия (.+)$/, 'Version $1 is available'],
    [/^У вас последняя версия (\S+) ✔(.*)$/, "You're up to date ($1) ✔$2"], [/^ · проверено (.+)$/, ' · checked $1'], [/^Счёт: (\d+)(.*)$/, 'Score: $1'], [/^Импортировано сессий: (\d+)/, 'Imported sessions: $1'],
    [/^Вы впервые подключаетесь к (.+)\.$/, 'This is your first connection to $1.'], [/^Туннель запущен: (.+)$/, 'Tunnel started: $1'], [/^Скачано: (.+)$/, 'Downloaded: $1'], [/^Сохранено: (.+)$/, 'Saved: $1'],
    [/^Ваш внешний IP: (.+)$/, 'Your public IP: $1'], [/^Добавлено строк: (\d+) · удалено: (\d+)$/, 'Lines added: $1 · removed: $2'], [/^Стр (\d+), кол (\d+) · строк (\d+)$/, 'Ln $1, Col $2 · $3 lines']
  ];
  const lang = (() => { try { return localStorage.getItem('apex-lang') || 'ru'; } catch { return 'ru'; } })();
  function tr(str) {
    if (lang !== 'en' || !str || !/[А-Яа-яЁё]/.test(str)) return str;
    const m = str.match(/^(\s*)([\s\S]*?)(\s*)$/);
    let core = m[2];
    if (D[core]) return m[1] + D[core] + m[3];
    // «текст   Ctrl+X» — переводим текст, сочетание оставляем
    const k = core.match(/^(.*?)(\s{2,}\S.*)$/);
    if (k && D[k[1]]) return m[1] + D[k[1]] + k[2] + m[3];
    // значок или символ в начале
    const e = core.match(/^([^А-Яа-яЁёA-Za-z0-9«]+)(.+)$/);
    if (e && D[e[2]]) return m[1] + e[1] + D[e[2]] + m[3];
    for (const [re, to] of P) if (re.test(core)) return m[1] + core.replace(re, to) + m[3];
    return str;
  }
  function walk(root) {
    if (lang !== 'en' || !root) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; while ((n = tw.nextNode())) { if (n.parentElement && /^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/.test(n.parentElement.tagName) && n.parentElement.id !== 'sttip') continue; if (n.parentElement && n.parentElement.closest('.xterm, .CodeMirror, #tree .nm, .tn')) continue; const t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; }
    const els = root.querySelectorAll ? root.querySelectorAll('[placeholder],[title]') : [];
    for (const el of [root, ...els]) { if (!el.getAttribute) continue; for (const a of ['placeholder', 'title']) { const v = el.getAttribute(a); if (v) { const t = tr(v); if (t !== v) el.setAttribute(a, t); } } }
  }
  window.tr = tr;
  window.i18nApply = walk;
  window.APP_LANG = lang;
  if (lang === 'en') {
    document.documentElement.lang = 'en';
    const oc = window.confirm, oa = window.alert;
    window.confirm = m => oc(tr(m)); window.alert = m => oa(tr(m));
    const start = () => {
      walk(document.body);
      const skip = n => { const el = n.nodeType === 1 ? n : n.parentElement; return !el || !!el.closest('.xterm, .CodeMirror, #tree, .tn, #edHost'); };
      new MutationObserver(ms => { for (const m of ms) { if (skip(m.target)) continue; if (m.type === 'characterData') { const t = tr(m.target.nodeValue); if (t !== m.target.nodeValue) m.target.nodeValue = t; } else m.addedNodes.forEach(x => { if (skip(x)) return; if (x.nodeType === 3) { const t = tr(x.nodeValue); if (t !== x.nodeValue) x.nodeValue = t; } else walk(x); }); } })
        .observe(document.body, { childList: true, subtree: true, characterData: true });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
    // сообщения в терминале
    const patchTerm = () => { if (!window.Terminal || Terminal.prototype.__tr) return; const ow = Terminal.prototype.writeln; Terminal.prototype.writeln = function (s) { return ow.call(this, typeof s === 'string' ? s.replace(/Подключение к/, 'Connecting to').replace(/Нажмите R, чтобы переподключиться/, 'Press R to reconnect').replace(/Сессия завершена/, 'Session stopped').replace(/Переподключение…/, 'Reconnecting…').replace(/Перезапуск…/, 'Restarting…') : s); }; Terminal.prototype.__tr = true; };
    setTimeout(patchTerm, 0);
  }
})();
