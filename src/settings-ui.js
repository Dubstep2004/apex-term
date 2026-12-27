// Окно настроек APEX Term — вкладки как в MobaXterm
'use strict';

const SET_TABS = [
  ['general', 'settings', 'Общие'], ['terminal', 'session', 'Терминал'], ['ssh', 'key', 'SSH'], ['display', 'view', 'Вид'],
  ['toolbar', 'tools', 'Панель'], ['misc', 'settings', 'Разное'], ['security', 'lock', 'Защита'],
  ['news', 'news', 'Что нового'], ['versions', 'versions', 'Версии'], ['about', 'logo', 'О программе']
];
// значения по умолчанию для всех настроек
const DEF = {
  'restore': false, 'checkUpdates': true, 'updEvery': 20, 'confirmClose': false, 'autoBackup': true, 'lang': 'ru',
  'general.editor': '',
  'fontSize': 14, 'term.font': '', 'termTheme': 'app', 'cursor': 'block', 'copyOnSelect': true, 'rightClickPaste': true, 'bell': false,
  'term.pasteWarn': true, 'term.highlight': true, 'term.hlWords': '', 'term.scrollback': 10000,
  'term.log': false, 'term.logDir': '', 'term.logName': '{session}_{date}', 'term.logType': 'text',
  'term.localShell': '', 'term.homeDir': '', 'term.usePath': true,
  'monitoring': true, 'monAutoScale': true, 'monSize': 'B', 'ssh.sftpBrowser': true, 'ssh.autoSwitchSftp': false, 'ssh.preserveDates': false, 'ssh.defaultUser': 'root',
  'ssh.keepalive': true, 'ssh.showBanner': true, 'ssh.connTimeout': '60', 'ssh.legacyAlgos': true, 'ssh.welcome': true, 'ssh.confirmNewHost': false, 'ssh.agent': 'none',
  'display.theme': 'apex', 'display.accent': '', 'display.style': 'normal', 'display.transparency': 0, 'display.zoom': 1,
  'display.menus': 'both', 'display.toolbarStyle': 'captions', 'display.sidebar': 'left', 'display.tabNumbers': false, 'display.tabClose': true,
  'misc.multiInstance': false, 'misc.startTab': 'home', 'misc.plusAction': 'session', 'misc.beside': false, 'misc.tray': false, 'misc.closeToTray': false,
  'misc.hotkey': true, 'misc.popupLocal': false,
  'autoLock': 0, 'lockOnMinimize': false, 'security.lockMode': 'app'
};
const getS = k => { const [a, b] = k.split('.'); const v = b ? (set()[a] || {})[b] : set()[a]; return v === undefined ? DEF[k] : v; };
let draft = {};
const getD = k => k in draft ? draft[k] : getS(k);
const setD = (k, v) => { draft[k] = v; };

// ---------- конструктор полей ----------
function F(type, key, label, opt = {}) {
  const val = getD(key);
  const onChange = v => { setD(key, v); if (opt.live) opt.live(v); };
  let input;
  if (type === 'check') {
    input = h('input', { type: 'checkbox' }); input.checked = !!val; input.onchange = () => onChange(input.checked);
    return h('label', { class: 'chk' + (opt.cls ? ' ' + opt.cls : ''), title: opt.hint || '' }, input, label);
  }
  if (type === 'select') {
    input = h('select', {}, opt.options.map(([v, l]) => h('option', { value: v }, l))); input.value = String(val); input.onchange = () => onChange(opt.num ? +input.value : input.value);
  } else if (type === 'range') {
    const out = h('span', { class: 'rv' }, opt.fmt ? opt.fmt(val) : val);
    input = h('input', { type: 'range', min: opt.min, max: opt.max, step: opt.step || 1 }); input.value = val;
    input.oninput = () => { out.textContent = opt.fmt ? opt.fmt(+input.value) : input.value; onChange(+input.value); };
    return h('label', { class: 'line' }, h('span', {}, label), h('span', { class: 'rangebox' }, input, out));
  } else if (type === 'color') {
    input = h('input', { type: 'color' }); input.value = val || '#4aa3ff';
    const clr = h('button', { class: 'btn mini', type: 'button', onclick: () => { onChange(''); input.value = '#4aa3ff'; } }, 'как в теме');
    input.oninput = () => onChange(input.value);
    return h('label', { class: 'line' }, h('span', {}, label), h('span', { class: 'rangebox' }, input, clr));
  } else if (type === 'file' || type === 'dir') {
    input = h('input', { value: val || '', placeholder: opt.ph || '' }); input.oninput = () => onChange(input.value.trim());
    const pick = h('button', { class: 'btn mini', type: 'button', onclick: async () => { const p = type === 'dir' ? await api.pickDir(label) : await api.pickFile(label, opt.filters); if (p) { input.value = p; onChange(p); } } }, '📁');
    return h('label', { class: 'line wide' }, h('span', {}, label), h('span', { class: 'pickrow' }, input, pick));
  } else {
    input = h('input', { type: type === 'number' ? 'number' : 'text', value: val == null ? '' : val, placeholder: opt.ph || '' });
    if (opt.min != null) input.min = opt.min; if (opt.max != null) input.max = opt.max;
    input.oninput = () => onChange(type === 'number' ? +input.value : input.value);
  }
  return h('label', { class: 'line' + (opt.wide ? ' wide' : ''), title: opt.hint || '' }, h('span', {}, label), input);
}
const G = (title, ...kids) => h('fieldset', { class: 'sgroup' }, h('legend', {}, title), ...kids);
const Row = (...kids) => h('div', { class: 'srow' }, ...kids);
const Btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick: fn }, label);
const Hint = t => h('p', { class: 'hint small left' }, t);

// ---------- вкладки ----------
const BUILD = {
  general() {
    return [
      G('Запуск и работа',
        F('check', 'confirmClose', 'Спрашивать перед закрытием вкладки с подключением'),
        F('check', 'checkUpdates', 'Проверять обновления на GitHub'),
        F('select', 'updEvery', 'Как часто проверять, пока программа открыта', { options: [['5', 'Каждые 5 минут'], ['10', 'Каждые 10 минут'], ['20', 'Каждые 20 минут'], ['30', 'Каждые 30 минут'], ['60', 'Каждый час'], ['180', 'Каждые 3 часа'], ['360', 'Каждые 6 часов'], ['0', 'Только при запуске']] }),
        F('select', 'lang', 'Язык интерфейса', { options: [['ru', 'Русский'], ['en', 'English']] })),
      G('Внешний редактор',
        F('file', 'general.editor', 'Открывать файлы сервера в программе', { ph: 'встроенный редактор (пусто)', filters: [{ name: 'Программы', extensions: ['exe'] }] }),
        Hint('Например Notepad++ или VS Code. Пусто — встроенный редактор. Любой файл сервера можно открыть и в программе Windows: правый клик по файлу → «💻 Открыть на ПК».'),
        F('check', 'general.extAutosave', 'Сохранять изменённые на ПК файлы на сервер без вопроса (автосохранение)'),
        Hint('Если выключено — после сохранения на ПК программа спросит, как MobaXterm: «Да», «Да для всех», «Автосохранение», «Нет» или «Отмена».')),
      G('Обновления с GitHub',
        h('div', { class: 'updsec-row' }, h('span', { id: 'updState' }, 'Ещё не проверялось'), Btn('🔄 Проверить сейчас', () => checkUpdates())),
        h('small', { class: 'dim' }, 'Источник: github.com/Dubstep2004/apex-term/releases')),
      G('Сессии и резервные копии',
        F('check', 'autoBackup', 'Автоматически сохранять резервную копию настроек (раз в день, 10 последних)'),
        Row(Btn('📦 Перенос на другой ПК…', openTransfer), Btn('Импорт из MobaXterm', doImport), Btn('Список сессий в файл', () => api.exportJson()),
          Btn('📂 Папка с копиями', async () => { const p = await api.appPaths(); api.openPath(p.userData + '/backups'); })))
    ];
  },
  async terminal() {
    const shells = await api.localShells();
    return [
      G('Внешний вид терминала',
        Row(F('select', 'term.font', 'Шрифт', { options: [['', 'Consolas (по умолчанию)'], ['"Cascadia Mono", Consolas, monospace', 'Cascadia Mono'], ['"Cascadia Code", Consolas, monospace', 'Cascadia Code'], ['"Lucida Console", monospace', 'Lucida Console'], ['"Courier New", monospace', 'Courier New'], ['"DejaVu Sans Mono", monospace', 'DejaVu Sans Mono']] }),
          F('number', 'fontSize', 'Размер', { min: 8, max: 32 })),
        Row(F('select', 'termTheme', 'Цвета терминала', { options: [['app', 'Как оформление программы'], ...THEMES_LIST.map(t => [t.id, t.name])] }),
          F('select', 'cursor', 'Курсор', { options: [['block', 'Блок'], ['bar', 'Черта'], ['underline', 'Подчёркивание']] })),
        F('check', 'term.highlight', 'Подсветка слов: ошибки — красным, предупреждения — жёлтым, OK/успех — зелёным'),
        F('text', 'term.hlWords', 'Свои слова для подсветки (бирюзовым)', { ph: 'xray, remnanode, nginx', wide: true }),
        F('number', 'term.scrollback', 'Строк истории прокрутки', { min: 1000, max: 200000 })),
      G('Возможности терминала',
        Row(F('check', 'rightClickPaste', 'Вставка правой кнопкой'), F('check', 'term.pasteWarn', 'Предупреждать при вставке нескольких строк')),
        Row(F('check', 'copyOnSelect', 'Копировать при выделении'), F('check', 'bell', 'Звук сигнала терминала'))),
      G('Запись вывода терминала в файл',
        F('check', 'term.log', 'Записывать всё, что происходит в терминале'),
        F('dir', 'term.logDir', 'Папка для логов', { ph: 'Документы\\APEX Term\\logs' }),
        Row(F('text', 'term.logName', 'Имя файла', { ph: '{session}_{date}' }), F('select', 'term.logType', 'Тип лога', { options: [['text', 'Только текст'], ['raw', 'Как есть (с цветами)']] }))),
      G('Локальный терминал',
        F('select', 'term.localShell', 'Оболочка по умолчанию', { options: [['', 'Автоматически'], ...shells.map(x => [x.id, x.name])] }),
        F('dir', 'term.homeDir', 'Стартовая папка', { ph: 'папка пользователя' }),
        F('check', 'term.usePath', 'Использовать системный PATH Windows'))
    ];
  },
  ssh() {
    return [
      G('Файлы (SFTP) и мониторинг',
        Row(F('check', 'ssh.sftpBrowser', 'Файловый браузер SFTP'), F('check', 'monitoring', 'Мониторинг сервера (строка внизу)')),
        F('select', 'monSize', 'Размер строки мониторинга внизу', { options: [['S', 'Компактно'], ['A', 'Вариант A — средний'], ['B', 'Вариант B — крупный (по умолчанию)'], ['L', 'Очень крупный']] }),
        F('check', 'monAutoScale', 'Автомасштаб мониторинга: строка внизу подстраивается под ширину окна, график CPU — под нагрузку'),
        Row(F('check', 'ssh.autoSwitchSftp', 'Открывать файлы сервера сразу после входа'), F('check', 'ssh.preserveDates', 'Сохранять даты файлов при передаче'))),
      G('Настройки SSH',
        F('text', 'ssh.defaultUser', 'Пользователь по умолчанию', { ph: 'root' }),
        Row(F('check', 'ssh.keepalive', 'Keepalive для новых сессий'), F('check', 'ssh.showBanner', 'Показывать баннер сервера')),
        Row(F('select', 'ssh.connTimeout', 'Ждать ответа сервера', { options: [['20', '20 секунд'], ['30', '30 секунд'], ['60', '60 секунд (по умолчанию)'], ['120', '2 минуты']] }), F('check', 'ssh.legacyAlgos', 'Подключаться к старым серверам (устаревшее шифрование, как в MobaXterm)')),
        F('check', 'ssh.welcome', 'Приветствие APEX Term при подключении (рамка с информацией, как в MobaXterm)'),
        F('check', 'ssh.confirmNewHost', 'Спрашивать подтверждение при первом подключении к новому серверу')),
      G('SSH-агент',
        F('select', 'ssh.agent', 'Брать ключи из агента', { options: [['none', 'Не использовать'], ['pageant', 'Pageant (PuTTY)'], ['openssh', 'Агент OpenSSH Windows']] }),
        Hint('Если ключи уже загружены в Pageant или в агент OpenSSH, вход будет без пароля и без файла ключа.'))
    ];
  },
  display() {
    const grid = h('div', { class: 'themegrid' });
    const cur = getD('display.theme');
    THEMES_LIST.forEach((t, idx) => {
      if (idx === 0) grid.append(h('div', { class: 'themegroup' }, 'Оформления 1.2'));
      if (t.id === 'ayudark') grid.append(h('div', { class: 'themegroup' }, 'Новые оформления 1.3 — стекло, неон, градиент'));
      const u = t.ui, tt = t.term;
      const card = h('button', { type: 'button', class: 'themecard' + (t.id === cur ? ' sel' : ''), title: t.name, onclick: () => {
        $$('.themecard').forEach(c => c.classList.remove('sel')); card.classList.add('sel'); setD('display.theme', t.id); previewTheme();
      } },
        t.fx ? h('span', { class: 'fxbadge' }, { glass: 'стекло', neon: 'неон', gradient: 'градиент' }[t.fx]) : null,
        h('div', { class: 'tprev', style: `background:${t.bg || u.bg}` },
          h('div', { class: 'tbar', style: `background:${u.bg2}` }, h('i', { style: `background:${u.acc}` }), h('i', { style: `background:${u.acc2}` }), h('i', { style: `background:${u.line}` })),
          h('div', { class: 'tterm', style: `background:${tt.background};color:${tt.foreground}` },
            h('span', { style: `color:${tt.green || '#3ddc84'}` }, 'root@apex'), ':~# ', h('span', { style: `color:${tt.red || '#e5484d'}` }, 'error'), ' ', h('span', { style: `color:${tt.yellow || '#e5c07b'}` }, 'warn'))),
        h('span', { class: 'tname' }, t.name, t.id === 'apex' ? ' ★' : ''));
      grid.append(card);
    });
    return [
      G(`Оформление (${THEMES_LIST.length} вариантов)`, grid, Hint('★ — классическое оформление APEX. Выбор применяется сразу, «Отмена» вернёт как было.')),
      G('Цвет и форма',
        Row(F('color', 'display.accent', 'Акцентный цвет', { live: previewTheme }), F('select', 'display.style', 'Форма элементов', { options: [['normal', 'Обычная'], ['round', 'Скруглённая'], ['flat', 'Плоская']], live: previewTheme })),
        Row(F('range', 'display.transparency', 'Прозрачность окна', { min: 0, max: 40, fmt: v => v + '%' }), F('range', 'display.zoom', 'Размер интерфейса', { min: 0.8, max: 2, step: 0.05, fmt: v => Math.round(v * 100) + '%' + (v >= 1.5 ? ' — для 4K' : '') }))),
      G('Меню, кнопки и вкладки',
        Row(F('select', 'display.menus', 'Меню и кнопки', { options: [['both', 'Показывать всё'], ['buttons', 'Только кнопки'], ['menu', 'Только меню']] }),
          F('select', 'display.toolbarStyle', 'Кнопки панели', { options: [['captions', 'С подписями'], ['icons', 'Только значки']] })),
        Row(F('select', 'display.sidebar', 'Боковая панель', { options: [['left', 'Слева'], ['right', 'Справа']] })),
        Row(F('check', 'display.tabNumbers', 'Номера вкладок'), F('check', 'display.tabClose', 'Кнопки закрытия на вкладках')))
    ];
  },
  toolbar() {
    const all = $$('#toolbar .tb').map(b => ({ id: b.id, label: b.querySelector('span').textContent, icon: [...b.querySelector('.ico').classList].find(c => c.startsWith('ico-')) }));
    let order = getD('toolbarOrder') || all.map(x => x.id);
    const avail = h('div', { class: 'tblist' }), used = h('div', { class: 'tblist' });
    let selA = null, selU = null;
    const item = (x, side) => { const el = h('div', { class: 'tbitem', onclick: () => { (side === 'a' ? avail : used).querySelectorAll('.sel').forEach(e => e.classList.remove('sel')); el.classList.add('sel'); if (side === 'a') selA = x.id; else selU = x.id; } }, h('i', { class: 'ico sm ' + x.icon }), x.label); return el; };
    const draw = () => {
      avail.innerHTML = ''; used.innerHTML = '';
      all.filter(x => !order.includes(x.id)).forEach(x => avail.append(item(x, 'a')));
      order.map(id => all.find(x => x.id === id)).filter(Boolean).forEach(x => used.append(item(x, 'u')));
      setD('toolbarOrder', order.slice());
      if (selU) [...used.children].forEach((el, i) => { if (order[i] === selU) el.classList.add('sel'); });
    };
    const move = d => { const i = order.indexOf(selU); if (i < 0) return; const j = i + d; if (j < 0 || j >= order.length) return; [order[i], order[j]] = [order[j], order[i]]; draw(); };
    draw();
    return [G('Кнопки панели инструментов',
      h('div', { class: 'tbcfg' },
        h('div', {}, h('b', {}, 'Доступные кнопки:'), avail),
        h('div', { class: 'tbarrows' }, Btn('→', () => { if (selA) { order.push(selA); selA = null; draw(); } }), Btn('←', () => { if (selU && selU !== 'tbSettings') { order = order.filter(x => x !== selU); selU = null; draw(); } else if (selU) toast('Кнопку «Настройки» убрать нельзя'); })),
        h('div', {}, h('b', {}, 'На панели:'), used, Row(Btn('↑ Выше', () => move(-1)), Btn('↓ Ниже', () => move(1)), Btn('⟲ Сброс', () => { order = all.map(x => x.id); draw(); }))))),
      Hint('Выберите кнопку и нажмите стрелку. Изменения появятся после «Сохранить».')];
  },
  misc() {
    return [
      G('Окно программы',
        F('check', 'misc.multiInstance', 'Разрешить запуск нескольких копий APEX Term (после перезапуска)'),
        Row(F('check', 'misc.tray', 'Значок в трее (у часов)'), F('check', 'misc.closeToTray', 'Крестик сворачивает в трей — туннели продолжают работать')),
        F('check', 'misc.hotkey', 'Ctrl+Alt+M — показать / спрятать APEX Term из любой программы'),
        F('check', 'misc.popupLocal', 'По Ctrl+Alt+M сразу открывать локальный терминал')),
      G('Вкладки',
        F('select', 'misc.startTab', 'При запуске открывать', { options: [['home', 'Главную страницу'], ['restore', 'Сессии, открытые в прошлый раз'], ['local', 'Локальный терминал']] }),
        F('select', 'misc.plusAction', 'Кнопка «+» открывает', { options: [['session', 'Окно новой сессии'], ['local', 'Локальный терминал']] }),
        F('check', 'misc.beside', 'Открывать новую вкладку рядом с текущей'))
    ];
  },
  async security() {
    const hs = await api.helloStatus(); const av = await api.autoVaultStatus().catch(() => ({}));
    const mState = h('span', {}, S.hasMaster ? '✅ включена' : '⚠ выключена');
    return [
      G('🔒 Пароль сейфа (мастер-пароль)',
        h('div', { class: 'line' }, h('span', {}, 'Защита паролем'), mState),
        Hint('В сейфе зашифрованы IP-адреса, логины, пароли и ключи всех серверов, а также записи сейфа паролей (AES-256 + шифрование Windows). Пока сейф закрыт, в списке видны только названия серверов.'),
        Row(Btn(S.hasMaster ? 'Сменить пароль сейфа' : 'Задать пароль сейфа', () => openMaster('set')), S.hasMaster ? Btn('Отключить', () => openMaster('remove')) : null),
        S.hasMaster ? h('div', { class: 'line' }, h('span', {}, '🗝 Ключ восстановления'), h('span', {}, S.recovery ? '✅ создан' : '⚠ не создан'),
          Btn(S.recovery ? 'Создать новый' : 'Создать', async () => {
            if (S.recovery && !confirm('Старый ключ восстановления перестанет работать. Создать новый?')) return;
            const r = await api.recoveryNew(); if (!r.ok) return toast(r.error);
            await showRecoveryCode(r.code); S = await api.getStore(); setTab('security'); })) : null,
        S.hasMaster ? Hint('Ключ восстановления нужен, если забудете пароль сейфа: на экране ввода пароля нажмите «Забыли пароль?».') : null,
        F('select', 'security.lockMode', 'Пароль при запуске программы', { options: [['vault', 'Выключен — программа открывается сразу, пароль только для сейфа'], ['app', 'Включён — пароль при запуске программы и для сейфа']] }),
        Hint('Если выключен — программа открывается сразу. Пароль сейфа нужен для входа в «Сейф паролей». Кнопка «Блокировка» закрывает сейф.'),
        F('select', 'autoLock', 'Автоблокировка при простое', { num: true, options: [['0', 'Выкл'], ['5', '5 минут'], ['15', '15 минут'], ['30', '30 минут'], ['60', '1 час']] }),
        F('check', 'lockOnMinimize', 'Блокировать при сворачивании окна')),
      S.hasMaster ? G('🔓 Пароль сейфа при подключении к серверам',
        Hint('Обычно пароль сейфа нужен только для входа в «Сейф паролей», а к серверам программа подключается без него. IP, логины и пароли на диске всё равно зашифрованы: ключ хранится под защитой Windows для вашей учётной записи. На другом компьютере или в другой учётке Windows пароль понадобится один раз.'),
        h('div', { class: 'line' }, h('span', {}, av.enabled ? '✅ Не спрашивать — только для «Сейфа паролей»' : 'Спрашивать при подключении'),
          av.enabled ? Btn('Спрашивать при подключении', async () => { await api.autoVaultDisable(); toast('Пароль сейфа будет спрашиваться при подключении'); setTab('security'); })
            : Btn('Не спрашивать', async () => { if (S.vaultLocked && !(await vaultUnlock())) return; const r = await api.autoVaultEnable(); toast(r.ok ? 'Готово: при подключении пароль сейфа не нужен ✔' : r.error, 5000); if (r.ok) setTab('security'); }))) : null,
      G('🪟 Windows Hello (PIN, отпечаток, лицо)',
        Hint('Разблокировка без ввода мастер-пароля — через PIN-код Windows, отпечаток пальца или камеру. Мастер-пароль остаётся запасным способом.'),
        h('div', { class: 'line' }, h('span', {}, hs.enabled ? '✅ Включено' : 'Выключено'),
          hs.enabled ? Btn('Выключить', async () => { await api.helloDisable(); toast('Windows Hello выключен'); setTab('security'); })
            : Btn('Включить', async () => { if (!S.hasMaster) return toast('Сначала задайте мастер-пароль'); toast('Подтвердите в окне Windows Hello…', 4000); const r = await api.helloEnable(); toast(r.ok ? 'Windows Hello включён ✔' : r.error, 5000); if (r.ok) setTab('security'); })))
    ];
  }
};

let setTabsBuilt = false;
async function setTab(k) {
  if (!setTabsBuilt) {
    const bar = $('#setTabs'); bar.innerHTML = '';
    for (const [id, icon, label] of SET_TABS) bar.append(h('button', { class: 'settab', 'data-set': id, type: 'button', onclick: () => setTab(id) }, ico(icon, ''), h('span', {}, label)));
    setTabsBuilt = true;
  }
  $$('.settab').forEach(b => b.classList.toggle('sel', b.dataset.set === k));
  $$('#dlgSettings .catbar.pinbar').forEach(b => b.remove()); // 1.5.50: полоса разделов «Вида» — только во «Вид»
  $$('.setpane').forEach(p => p.hidden = p.id !== 'set-' + k);
  if (BUILD[k]) { const pane = $('#set-' + k); pane.innerHTML = ''; pane.append(...await BUILD[k]()); }
  if (k === 'versions') checkUpdates();
  if (k === 'general' && updInfo) checkUpdates(true);
  if (window.i18nApply) i18nApply($('#dlgSettings'));
}
function openSettings(tab = 'general') {
  draft = {};
  $('#aboutVer').textContent = `Версия ${APP.version} · Electron ${APP.electron}`;
  renderNews(); renderVersions();
  setTab(tab);
  showModal('#dlgSettings');
}
$('#tbSettings').onclick = () => openSettings();
$('#verCheck').onclick = () => checkUpdates();
$$('#set-about a').forEach(a => a.onclick = e => { e.preventDefault(); if (a.dataset.url) api.openUrl(a.dataset.url); else setTab(a.dataset.set); });
// закрыли без сохранения — вернуть оформление
$('#dlgSettings').addEventListener('closed', () => { draft = {}; applyUI(); });

function previewTheme() {
  window.applyAppTheme(getD('display.theme'), { accent: getD('display.accent') });
  document.body.classList.remove('style-flat', 'style-round');
  if (getD('display.style') !== 'normal') document.body.classList.add('style-' + getD('display.style'));
}

$('#setOk').onclick = async () => {
  const patch = {};
  const oldLang = getS('lang');
  for (const [k, v] of Object.entries(draft)) {
    const [a, b] = k.split('.');
    if (b) { patch[a] = patch[a] || { ...(set()[a] || {}) }; patch[a][b] = v; } else patch[a] = v;
  }
  if ('monitoring' in patch) api.monToggle(patch.monitoring);
  await saveSettings(patch);
  draft = {};
  $('#dlgSettings').classList.remove('show');
  applyUI(); if (window.statusFit) setTimeout(statusFit, 50);
  for (const t of tabs.values()) if (t.term) {
    t.term.options.fontSize = (t.session && t.session.fontSize) || set().fontSize || 14;
    t.term.options.theme = termTheme(t.session); t.term.options.cursorStyle = set().cursor || 'block'; t.term.options.fontFamily = termFont();
  }
  api.winPrefs(); api.traySet(!!sub('misc').tray); api.hotkeyUpdate();
  fitAll(); armAutoLock();
  try { localStorage.setItem('apex-lang', getS('lang')); } catch { }
  if (getS('lang') !== oldLang) { toast('Язык меняется…'); setTimeout(() => location.reload(), 300); return; }
  toast('Настройки сохранены');
};

// применить оформление и вид ко всему окну
function applyUI() {
  if (!S) return;
  const d = sub('display');
  window.applyAppTheme(d.theme || 'apex', { accent: d.accent });
  const b = document.body.classList;
  b.remove('style-flat', 'style-round', 'tbicons', 'tbhidden', 'menuhidden', 'sideright', 'notabclose');
  if (d.style && d.style !== 'normal') b.add('style-' + d.style);
  if (d.toolbarStyle === 'icons') b.add('tbicons');
  if (d.menus === 'buttons') b.add('menuhidden');
  if (d.menus === 'menu') b.add('tbhidden');
  if (d.sidebar === 'right') b.add('sideright');
  if (d.tabClose === false) b.add('notabclose');
  // порядок и набор кнопок на панели
  const order = set().toolbarOrder;
  if (Array.isArray(order) && order.length) {
    const bar = $('#toolbar'), space = bar.querySelector('.tbspace');
    const btns = $$('#toolbar .tb');
    btns.forEach(x => x.hidden = !order.includes(x.id));
    order.forEach(id => { const el = $('#' + id); if (el && !['tbImport', 'tbExit'].includes(id)) bar.insertBefore(el, space); else if (el) bar.append(el); });
  } else $$('#toolbar .tb').forEach(x => x.hidden = false);
  // номера вкладок
  $$('#tabList .tab').forEach(el => { const has = el.querySelector('.tnum'); if (d.tabNumbers && !has) el.insertBefore(h('span', { class: 'tnum' }), el.children[1]); if (!d.tabNumbers && has) has.remove(); });
  renumberTabs();
  try { if ((localStorage.getItem('apex-lang') || 'ru') !== (set().lang || 'ru')) { localStorage.setItem('apex-lang', set().lang || 'ru'); location.reload(); } } catch { }
  api.helloStatus().then(hs => { $('#lockHello').hidden = !hs.enabled; });
  requestAnimationFrame(fitAll);
}

// ---------- мастер-пароль ----------
let masterMode = 'set';
function openMaster(mode) {
  masterMode = mode;
  $('#mOld').value = $('#mNew').value = $('#mNew2').value = ''; $('#mErr').textContent = '';
  $('#mOldL').hidden = !S.hasMaster; $('#mNewBox').hidden = mode === 'remove';
  $('#mOk').textContent = mode === 'remove' ? 'Отключить защиту' : 'Сохранить';
  showModal('#dlgMaster'); setTimeout(() => (S.hasMaster ? $('#mOld') : $('#mNew')).focus(), 30);
}
$('#mOk').onclick = async () => {
  $('#mErr').textContent = 'Подождите…';
  let r;
  if (masterMode === 'remove') r = await api.removeMaster($('#mOld').value);
  else {
    if ($('#mNew').value !== $('#mNew2').value) return $('#mErr').textContent = 'Пароли не совпадают';
    r = await api.setMaster($('#mOld').value, $('#mNew').value);
  }
  if (!r.ok) return $('#mErr').textContent = r.error;
  S = await api.getStore(); armAutoLock();
  if (r.recoveryCode) { $('#dlgMaster').classList.remove('show'); await showRecoveryCode(r.recoveryCode); S = await api.getStore(); }
  if (masterMode === 'remove') { await api.helloDisable(); await api.autoVaultDisable(); }
  $('#dlgMaster').classList.remove('show');
  if ($('#dlgSettings').classList.contains('show')) setTab('security');
  toast(masterMode === 'remove' ? 'Защита отключена' : 'Мастер-пароль установлен. Все сохранённые пароли перешифрованы.', 4000);
};
$('#dlgMaster').addEventListener('keydown', e => { if (e.key === 'Enter') $('#mOk').click(); });
api.onMinimize(() => { if (S && S.hasMaster && set().lockOnMinimize) lockNow(); });

// ---------- Windows Hello на экране блокировки ----------
$('#lockHello').onclick = async () => {
  $('#lockErr').textContent = 'Подтвердите в окне Windows Hello…';
  const r = await api.helloUnlock();
  if (!r.ok) { $('#lockErr').textContent = r.error; return; }
  $('#lock').classList.remove('show'); $('#lockErr').textContent = '';
  await boot(); focusActive();
};

// ---------- перенос на другой ПК ----------
function openTransfer() {
  const pw = h('input', { type: 'password', placeholder: 'пароль файла (минимум 6 символов)' });
  const pw2 = h('input', { type: 'password', placeholder: 'повторите пароль' });
  const mode = h('select', {}, h('option', { value: 'merge' }, 'Добавить к моим сессиям'), h('option', { value: 'replace' }, 'Заменить всё (сессии, туннели, настройки)'));
  const out = h('div', { class: 'toolout' });
  toolDialog('Перенос на другой ПК',
    Hint('Сохраняет в один зашифрованный файл (.apexterm) все сессии, пароли, ключи, туннели и настройки. Перенесите файл на другой компьютер и загрузите его там. Без пароля файла его не открыть.'),
    G('Сохранить в файл', Row(pw, pw2), Btn('💾 Сохранить файл переноса', async () => {
      if (pw.value !== pw2.value) return out.textContent = 'Пароли не совпадают';
      const r = await api.transferExport(pw.value); if (r.canceled) return;
      out.textContent = r.ok ? `✔ Сохранено: ${r.path}\nСессий: ${r.count}` : '✖ ' + r.error;
    }, 'ok')),
    G('Загрузить из файла', Row(h('input', { type: 'password', placeholder: 'пароль файла', id: 'trPw' }), mode), Btn('📂 Открыть файл переноса…', async () => {
      if (mode.value === 'replace' && !confirm('Заменить все ваши сессии, туннели и настройки содержимым файла?')) return;
      const r = await api.transferImport($('#trPw').value, mode.value); if (r.canceled) return;
      if (!r.ok) return out.textContent = '✖ ' + r.error;
      S = r.store; renderTree(); renderRecent(); applyUI();
      out.textContent = `✔ Загружено сессий: ${r.added}`;
    })), out);
}
