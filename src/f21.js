// ================= 1.5.37: удобство, надёжность и скорость =================
// 31 поиск Ctrl+K · 32 мастер первого запуска · 33 точки «что нового» · 34 «Вид» по разделам · 27 лёгкий режим · 26 память
// 28 автопереподключение · 29 восстановление после сбоя · 30 проверка обновления · 38 ключ сервера · 39 автоблокировка
// 42 вкладка в отдельном окне · 43 большая история терминала · 57 экспорт настроек
(() => {
  const Q = new URLSearchParams(location.search);
  const CHILD = Q.get('child') === '1';
  window.APEX_CHILD = CHILD;
  if (CHILD) document.documentElement.classList.add('childwin');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const whenReady = fn => { const go = () => (typeof S !== 'undefined' && S && S.sessions) ? fn() : setTimeout(go, 200); go(); };
  Object.assign(DEF, { 'display.lite': false, 'display.memFreeClosed': true, 'display.videoHomeOnly': true, 'term.autoReconnect': true, 'term.reconnectCd': true });

  // ============ 42: вкладка в отдельном окне ============
  async function detachTab(t) {
    if (!t || t.kind === 'browser') return toast('Эту вкладку нельзя открыть в отдельном окне');
    const spec = t.kind === 'local' ? { local: true, shell: t.shell || '' } : t.session ? { session: t.session.id } : null;
    if (!spec) return toast('Быстрое подключение без сохранённой сессии нельзя перенести — сохраните его как сессию');
    const r = await api.winOpenTab({ ...spec, otherMonitor: !!t._toOther });
    if (r && r.ok) { closeTab(t.id, true); toast('🪟 Открыто в новом окне'); } else toast('Не получилось открыть окно');
  }
  window.detachTab = detachTab;
  if (window.X14 && X14.tabItems) {
    const _ti = X14.tabItems;
    X14.tabItems = (t, el) => [...(t.kind !== 'browser' ? [
      { label: '🪟 Открыть в новом окне', fn: () => detachTab(t) },
      { label: '🖥 Перенести на второй монитор', fn: () => { t._toOther = true; detachTab(t); } }] : []), ..._ti(t, el)];
  }
  // вытащить вкладку мышью за пределы окна
  const tabList = document.getElementById('tabList');
  if (tabList) {
    const mark = () => tabList.querySelectorAll('.tab:not(.home):not([draggable])').forEach(el => { el.draggable = true; });
    new MutationObserver(mark).observe(tabList, { childList: true }); mark();
    tabList.addEventListener('dragstart', e => { const el = e.target.closest && e.target.closest('.tab'); if (!el) return; e.dataTransfer.setData('text/apex-tab', el.dataset.id || ''); e.dataTransfer.effectAllowed = 'move'; });
    tabList.addEventListener('dragend', e => {
      const el = e.target.closest && e.target.closest('.tab'); if (!el) return;
      const out = e.screenX < window.screenX || e.screenX > window.screenX + window.outerWidth || e.screenY < window.screenY || e.screenY > window.screenY + window.outerHeight;
      if (out && (e.screenX || e.screenY)) { const t = tabs.get(el.dataset.id); if (t) detachTab(t); }
    });
  }
  // дочернее окно: открыть свою вкладку, не трогать общие вещи (восстановление, мастер, список открытых сессий)
  if (CHILD) {
    if (typeof saveOpenSessions === 'function') saveOpenSessions = function () { };
    window.burst = function () { }; // салют и праздники — только в главном окне
    whenReady(() => {
      try { document.title = 'APEX Term — окно 2'; } catch { }
      const sid = Q.get('open');
      if (sid) { const s = S.sessions.find(x => x.id === sid); if (s) openSession(s); }
      else if (Q.get('local') === '1') openLocalTab(Q.get('shell') || undefined);
      if (window.hideNewsBar) try { hideNewsBar(); } catch { }
    });
  }

  // ============ 43: большая история терминала ============
  if (BUILD.terminal) {
    const _bt = BUILD.terminal;
    BUILD.terminal = async function () {
      const a = await _bt.apply(this, arguments);
      // поле «Строк истории» → выбор с подсказкой по памяти
      const box = document.createElement('div'); box.append(...a);
      const inp = box.querySelector('input[type=number][data-k="term.scrollback"], input[type=number]');
      a.forEach(x => x.querySelectorAll && x.querySelectorAll('input[type=number]').forEach(n => { if (/истори|прокрут/i.test((n.closest('label') || n.parentElement || {}).textContent || '')) n.max = 1000000; }));
      a.push(G('🔄 Если связь пропала',
        F('check', 'term.autoReconnect', 'Переподключаться автоматически (через 3, 5, 10, 20, 30 сек…)'),
        F('check', 'term.reconnectCd', 'После переподключения вернуться в ту же папку'),
        Hint('Срабатывает, только если связь оборвалась (сеть, сон компьютера, перезагрузка сервера). Если ввести exit — вкладка просто закроется, как раньше.')));
      a.push(G('📜 История прокрутки',
        F('select', 'term.scrollback', 'Сколько строк хранить в каждой вкладке', { num: true, options: [['10000', '10 000 (по умолчанию)'], ['50000', '50 000'], ['100000', '100 000'], ['500000', '500 000 — много памяти'], ['1000000', '1 000 000 — очень много памяти']] }),
        Hint('При переподключении вывод не стирается — новая сессия продолжается под старой. 1 млн строк в широком окне может занять 1 ГБ памяти и больше — ставьте, только если нужно.')));
      void inp;
      return a;
    };
  }
  const applyScrollback = () => { const n = +(sub('term').scrollback || 10000); for (const t of tabs.values()) if (t.term && t.term.options.scrollback !== n) try { t.term.options.scrollback = n; } catch { } };

  // ============ 28: автопереподключение ============
  const rc = new Map(); // tabId -> { n, timer, el }
  const rcStop = id => { const r = rc.get(id); if (!r) return; clearTimeout(r.timer); clearInterval(r.tick); if (r.el) r.el.remove(); rc.delete(id); };
  function rcBanner(t, r, left) {
    if (!r.el) { r.el = h('div', { class: 'rcbar' }); t.view.append(r.el); }
    const path = t.sftpPath && t.sftpPath !== '/' ? t.sftpPath : '';
    r.el.replaceChildren(h('span', { class: 'rcico' }, '🔄'),
      h('div', { class: 'grow' }, h('b', {}, left > 0 ? `Связь пропала — переподключусь через ${left} сек (попытка ${r.n})` : `Переподключаюсь… (попытка ${r.n})`),
        h('div', { class: 'small' }, (path && sub('term').reconnectCd !== false ? `Вернусь в папку ${path} · ` : '') + 'вывод терминала сохранён')),
      h('button', { class: 'btn small rcnow', onclick: () => rcTry(t.id, true) }, 'Сейчас'),
      h('button', { class: 'btn small', onclick: () => { rcStop(t.id); if (t.term) t.term.writeln('\r\n\x1b[33mАвтопереподключение отменено. R — переподключить, Enter — закрыть.\x1b[0m'); } }, 'Отмена'));
  }
  function rcSchedule(id) {
    const t = tabs.get(id); if (!t) return rcStop(id);
    const r = rc.get(id) || { n: 0 }; rc.set(id, r);
    r.n++;
    const delay = [3, 5, 10, 20, 30][Math.min(r.n - 1, 4)];
    let left = delay; rcBanner(t, r, left);
    clearInterval(r.tick); r.tick = setInterval(() => { left--; if (left >= 0 && rc.get(id) === r) rcBanner(t, r, left); }, 1000);
    clearTimeout(r.timer); r.timer = setTimeout(() => rcTry(id), delay * 1000);
  }
  function rcTry(id) {
    const t = tabs.get(id), r = rc.get(id); if (!t || !r) return rcStop(id);
    clearTimeout(r.timer); clearInterval(r.tick); rcBanner(t, r, 0);
    r.waiting = true; t._rcPath = t.sftpPath;
    reconnect(id);
    // не вышло за 25 сек — следующая попытка
    r.timer = setTimeout(() => { if (rc.get(id) === r && t.status !== 'on') rcSchedule(id); }, 25000);
  }
  api.onClosed((id, why) => {
    const t = tabs.get(id); if (!t) return;
    if (why !== 'drop' || sub('term').autoReconnect === false || !(t.kind === 'ssh' || t.kind === 'sftp')) return;
    if (rc.has(id) && rc.get(id).waiting) { rc.get(id).waiting = false; return rcSchedule(id); }
    rcSchedule(id);
  });
  if (typeof setStatus === 'function') {
    const _ss = setStatus;
    setStatus = function (t, st) {
      const r0 = _ss.apply(this, arguments);
      if (t && st === 'on' && rc.has(t.id)) {
        const p = t._rcPath; rcStop(t.id);
        toast('✓ Переподключено' + (p && p !== '/' ? ' — возвращаюсь в ' + p : ''));
        if (p && p !== '/' && sub('term').reconnectCd !== false && t.kind === 'ssh') setTimeout(() => { if (t.status === 'on') api.write(t.id, ` cd '${p.replace(/'/g, "'\\''")}'\r`); }, 1500);
      }
      if (t && st === 'off' && rc.has(t.id) && rc.get(t.id).waiting) { rc.get(t.id).waiting = false; setTimeout(() => rc.has(t.id) && rcSchedule(t.id), 50); }
      return r0;
    };
  }
  if (typeof closeTab === 'function') { const _ct = closeTab; closeTab = function (id) { rcStop(id); return _ct.apply(this, arguments); }; }

  // ============ 29: восстановление после сбоя ============
  const RUN = 'apex-run', LOCALS = 'apex-local-tabs';
  if (!CHILD) {
    let crashed = false;
    try { crashed = localStorage.getItem(RUN) === '1'; localStorage.setItem(RUN, '1'); } catch { }
    addEventListener('beforeunload', () => { try { localStorage.setItem(RUN, '0'); } catch { } });
    const saveLocals = () => { try { localStorage.setItem(LOCALS, JSON.stringify([...tabs.values()].filter(t => t.kind === 'local').map(t => t.shell || '').slice(0, 10))); } catch { } };
    if (tabList) new MutationObserver(() => setTimeout(saveLocals, 300)).observe(tabList, { childList: true });
    if (crashed) whenReady(() => setTimeout(() => {
      if ((sub('misc').startTab || (set().restore ? 'restore' : 'home')) === 'restore') return; // и так всё откроется само
      const ids = (set().lastOpen || []).map(id => S.sessions.find(s => s.id === id)).filter(Boolean);
      let locals = []; try { locals = JSON.parse(localStorage.getItem(LOCALS) || '[]'); } catch { }
      if (!ids.length && !locals.length) return;
      const rows = [...ids.map(s => ({ k: 's', s, label: s.name, sub: s.folder || '' })), ...locals.map(sh => ({ k: 'l', sh, label: 'Локальный терминал' + (sh ? ' (' + sh + ')' : ''), sub: '' }))];
      const checks = rows.map(r => { const c = h('input', { type: 'checkbox' }); c.checked = true; return c; });
      const d = h('div', { class: 'modal show', style: 'z-index:90' }, h('div', { class: 'dlg', style: 'width:560px' },
        h('div', { class: 'dlgtitle' }, '🛟 Программа была закрыта неожиданно', h('button', { class: 'x', onclick: () => d.remove() }, '✕')),
        h('div', { class: 'dlgbody' },
          h('p', {}, 'В прошлый раз APEX Term закрылся с ошибкой или вместе с компьютером. Открыть вкладки, которые были открыты?'),
          h('div', { class: 'crashlist' }, ...rows.map((r, i) => h('label', { class: 'crashrow' }, checks[i], h('span', {}, r.k === 's' ? '🖥' : '💻'), h('b', { class: 'grow' }, r.label), h('span', { class: 'dim small' }, r.sub)))),
          h('p', { class: 'dim small' }, 'Отчёт об ошибке собирается без паролей и IP-адресов.')),
        h('div', { class: 'dlgfoot' },
          window.openReport ? h('button', { class: 'btn', onclick: () => { d.remove(); openReport(); } }, '📄 Отчёт об ошибке') : null,
          h('span', { class: 'grow' }),
          h('button', { class: 'btn', onclick: () => d.remove() }, 'Не надо'),
          h('button', { class: 'btn ok', onclick: () => { d.remove(); rows.forEach((r, i) => { if (!checks[i].checked) return; if (r.k === 's') openSession(r.s); else openLocalTab(r.sh || undefined); }); } }, '🔁 Открыть выбранные'))));
      document.body.append(d);
    }, 1500));
  }

  // ============ 30: проверка обновления перед установкой ============
  if (typeof installUpdate === 'function') {
    const _iu = installUpdate;
    installUpdate = async function () {
      if (typeof updInfo === 'undefined' || !updInfo || !updInfo.url || !/\/releases\/download\//.test(updInfo.url) || installUpdate.busy) return _iu.apply(this, arguments);
      // показать шаги: скачивание → контрольная сумма → файл установщика → запасной план
      const cur = APP.version, nv = updInfo.latest;
      const steps = [h('div'), h('div'), h('div'), h('div'), h('div')];
      const set5 = (i, st, txt) => { steps[i].className = 'updstep ' + st; steps[i].replaceChildren(h('b', {}, { ok: '✓', run: '⏳', wait: '○', bad: '✖' }[st]), h('span', {}, txt)); };
      set5(0, 'run', 'Скачиваю установщик…'); set5(1, 'wait', updInfo.digest ? 'Сверяю контрольную сумму SHA-256 с GitHub' : 'Проверяю размер файла'); set5(2, 'wait', 'Проверяю, что это целый установщик Windows (не повреждён, не подменён)');
      set5(3, 'wait', 'Установка поверх — сессии, пароли и настройки сохраняются'); set5(4, 'wait', `Если ${nv} не запустится — предложу вернуть ${cur} в один клик`);
      const d = h('div', { class: 'modal show', style: 'z-index:88' }, h('div', { class: 'dlg', style: 'width:560px' },
        h('div', { class: 'dlgtitle' }, `⬇ Обновление до ${nv}`, h('button', { class: 'x', onclick: () => d.remove() }, '✕')),
        h('div', { class: 'dlgbody updsteps' }, ...steps, h('p', { class: 'dim small' }, 'Окно можно закрыть — скачивание продолжится, прогресс на плашке сверху.'))));
      document.body.append(d);
      const origRun = api.updRun;
      // перехватить момент «скачано и проверено» через плашку: _iu сам скачивает и запускает
      const watch = setInterval(() => {
        const pct = ($('#updPct') || {}).textContent || '';
        if (/проверен/.test(pct)) { set5(0, 'ok', 'Скачано'); set5(1, 'ok', updInfo.digest ? 'Контрольная сумма совпала' : 'Размер совпал'); set5(2, 'ok', 'Файл установщика целый'); set5(3, 'run', 'Запускаю установку…'); clearInterval(watch); setTimeout(() => d.remove(), 4000); }
        else if (/\d+%/.test(pct)) set5(0, 'run', 'Скачиваю установщик… ' + pct);
      }, 300);
      try { return await _iu.apply(this, arguments); }
      finally { setTimeout(() => clearInterval(watch), 5000); void origRun; if (!installUpdate.busy && !/проверен/.test(($('#updPct') || {}).textContent || '')) { set5(0, 'bad', 'Не скачалось — нажмите «Обновить» ещё раз, докачается с места обрыва'); } }
    };
  }

  // ============ 38: ключ сервера изменился — понятным языком ============
  window.hostKeyChanged = function (id, p) {
    let done = false;
    const fin = v => { if (done) return; done = true; d.remove(); api.askReply(id, v); };
    const host = isPrivacy() ? 'сервер' : p.host;
    const old = (p.old || []).map((x, i) => `${x}${(p.times || [])[i] ? ', сохранён ' + new Date(p.times[i]).toLocaleDateString() : ''}`).join(' · ');
    const cmd = 'ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub';
    const d = h('div', { class: 'modal show', style: 'z-index:92' }, h('div', { class: 'dlg hkdlg2' },
      h('div', { class: 'dlgtitle' }, `🔑 Ключ сервера изменился — ${host} (порт ${p.port})`, h('button', { class: 'x', onclick: () => fin(false) }, '✕')),
      h('div', { class: 'dlgbody' },
        h('div', { class: 'hk2top' }, h('span', { class: 'hkwarn' }, '⚠'), h('div', {}, h('b', {}, 'Сервер «представился» не так, как в прошлый раз'),
          h('div', { class: 'dim small' }, 'Это как если бы знакомый позвонил с чужого номера. Бывает по двум причинам:'))),
        h('div', { class: 'hk2grid' },
          h('div', { class: 'hk2ok' }, h('b', {}, '✅ Обычно безопасно'), h('div', {}, 'Ты или хостинг переустановили систему, сменили тариф, восстановили сервер из бэкапа')),
          h('div', { class: 'hk2bad' }, h('b', {}, '⛔ Опасно'), h('div', {}, 'Кто-то встал между тобой и сервером (чужой Wi-Fi, подмена). Пароль лучше не вводить'))),
        h('p', { class: 'small' }, h('b', {}, 'Что сделать: '), 'если сервер не переустанавливали — откажись и сверь ключ в панели хостинга (VNC-консоль): ', h('code', {}, cmd), '. Совпадает с новым — принимай.'),
        h('div', { class: 'hk2fp' }, h('div', {}, 'Новый: ', h('code', {}, p.fp || '?')), h('div', { class: 'dim' }, 'Был: ', old || '—')),
        h('div', { class: 'hk2btns' },
          h('button', { class: 'btn hk2accept', onclick: () => fin('replace') }, '✔ Сервер переустанавливали — принять'),
          h('button', { class: 'btn', onclick: () => fin(false) }, '✖ Отказаться'),
          h('button', { class: 'btn', onclick: () => { api.clipWrite ? api.clipWrite(cmd) : navigator.clipboard.writeText(cmd); toast('Команда скопирована'); } }, '📋 Скопировать команду проверки')),
        h('details', { class: 'small' }, h('summary', {}, 'Несколько серверов на одном адресе?'),
          h('p', { class: 'dim' }, 'Если по этому адресу работают несколько серверов (виртуальный IP, балансировщик), можно сохранить новый ключ дополнительно — старые останутся.'),
          h('button', { class: 'btn', onclick: () => fin('add') }, '➕ Принять как дополнительный ключ')))));
    d.addEventListener('keydown', e => { if (e.key === 'Escape') fin(false); });
    document.body.append(d);
  };

  // ============ 39: автоблокировка по умолчанию ============
  whenReady(async () => {
    if (CHILD) return;
    // 1.5.42: подсветка ошибок включена у всех; лёгкий режим — только у новых пользователей
    if (set().mig1537) {
      if (!set().mig1542) { const tm = sub('term'); await saveSettings({ mig1542: true, ...(tm.errHi === undefined ? { term: { ...tm, errHi: true } } : {}) }); }
      return;
    }
    const patch = { mig1537: true, mig1542: true };
    { const tm = sub('term'); if (tm.errHi === undefined) patch.term = { ...tm, errHi: true }; }
    if (set().autoLock === undefined) patch.autoLock = 10;
    const sec = set().security || {};
    if (sec.lockWithWindows === undefined) patch.security = { ...sec, lockWithWindows: true };
    // мастер первого запуска — только для новых пользователей
    const isNew = !(S.sessions.length || set().lastOpen || set().display);
    if (!isNew) patch.onboarded = true;
    await saveSettings(patch);
    if (isNew && !sub('display').lite) await setLite(true, true);
    if (typeof armAutoLock === 'function') armAutoLock();
  });
  if (BUILD.security) {
    const _bs = BUILD.security;
    BUILD.security = async function () {
      const a = await _bs.apply(this, arguments);
      a.unshift(G('🔒 Автоблокировка',
        F('select', 'autoLock', 'Блокировать, если я отошёл', { num: true, options: [['0', 'Не блокировать'], ['5', 'через 5 минут без мыши и клавиатуры'], ['10', 'через 10 минут (по умолчанию)'], ['15', 'через 15 минут'], ['30', 'через 30 минут'], ['60', 'через час']] }),
        F('check', 'security.lockWithWindows', 'Блокировать вместе с Windows (Win+L, сон, крышка ноутбука)'),
        Hint(S.hasMaster ? 'Разблокировать: пароль или Windows Hello. Подключения к серверам не рвутся, сейф закрывается.' : '⚠ Автоблокировка работает, когда задан мастер-пароль — задайте его ниже, в разделе «Пароль».')));
      return a;
    };
  }

  // ============ 27 + 26: лёгкий режим и память ============
  const LITE_KEYS = { animations: false, anim: 'off', bgKind: 'photo', bgQuality: '720', bgBlur: 0, liveHome: false };
  async function setLite(on, quiet) {
    const d = { ...(set().display || {}) };
    if (on) { d.liteSnap = {}; for (const k of Object.keys(LITE_KEYS)) d.liteSnap[k] = d[k]; Object.assign(d, LITE_KEYS); d.lite = true; }
    else { const s0 = d.liteSnap || {}; for (const k of Object.keys(LITE_KEYS)) { if (s0[k] === undefined) delete d[k]; else d[k] = s0[k]; } delete d.liteSnap; d.lite = false; }
    await saveSettings({ display: d });
    applyUI(); if (window.applyPhotoBg) applyPhotoBg(); if (typeof liveHome === 'function') liveHome();
    if (!quiet) toast(on ? '🪶 Лёгкий режим включён' : 'Лёгкий режим выключен — всё вернулось как было');
  }
  window.setLite = setLite;
  const applyLite = () => document.documentElement.classList.toggle('lite', !!sub('display').lite);
  if (typeof applyUI === 'function') { const _au = applyUI; applyUI = function () { const r0 = _au.apply(this, arguments); applyLite(); applyScrollback(); return r0; }; }
  whenReady(applyLite);
  // видео только на главном экране: в терминале — выгрузить из памяти, а не просто пауза
  if (typeof activate === 'function') {
    const _ac = activate;
    activate = function (id) {
      const r0 = _ac.apply(this, arguments);
      const v = document.querySelector('#photoBg video');
      if (v && sub('display').videoHomeOnly !== false) {
        if (id !== 'home' && v.src) { v.dataset.keep = v.src; v.removeAttribute('src'); try { v.load(); } catch { } }
        else if (id === 'home' && !v.getAttribute('src') && v.dataset.keep) { v.src = v.dataset.keep; v.play().catch(() => { }); }
      }
      return r0;
    };
  }

  // ============ 1.5.40: фон терминала совпадает с цветом его оформления (без чёрных полос по краям) ============
  const syncTermBg = t => { try { if (!t || !t.term || !t.wrap) return; const bg = (t.term.options.theme || {}).background; if (bg && !/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(bg) && !t.wrap.classList.contains('hasbg')) t.wrap.style.backgroundColor = bg; else t.wrap.style.removeProperty('background-color'); } catch { } };
  const syncAllTermBg = () => { for (const t of tabs.values()) syncTermBg(t); };
  window.syncAllTermBg = syncAllTermBg;
  if (typeof setStatus === 'function') { const _ss2 = setStatus; setStatus = function (t) { const r0 = _ss2.apply(this, arguments); syncTermBg(t); return r0; }; }
  if (typeof applyUI === 'function') { const _au2 = applyUI; applyUI = function () { const r0 = _au2.apply(this, arguments); setTimeout(syncAllTermBg, 50); return r0; }; }
  if (window.T15 && T15.applyBgAll) { const _ab = T15.applyBgAll; T15.applyBgAll = function () { const r0 = _ab.apply(this, arguments); syncAllTermBg(); return r0; }; }
  document.getElementById('setOk') && document.getElementById('setOk').addEventListener('click', () => setTimeout(syncAllTermBg, 300));

  // ============ 1.5.41: терминал подстраивается, когда появляется/меняется строка мониторинга ============
  { const vw = document.getElementById('views'); let rt = null;
    if (vw && window.ResizeObserver && typeof fitAll === 'function') new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { try { fitAll(); } catch { } }, 60); }).observe(vw); }

  // ============ 1.5.40: скорость — видеокарта и «тормозит?» ============
  if (!CHILD) whenReady(async () => {
    try {
      const g = await api.gpuStatus();
      const soft = !g || !/enabled/.test(String(g.gpu_compositing || '')) ;
      document.documentElement.classList.toggle('noblur', soft);
    } catch { }
    // замер плавности на главном экране: если кадры идут медленно — предложить лёгкий режим (не чаще раза в день)
    setTimeout(() => {
      if (sub('display').lite || document.hidden) return;
      let last = 0; try { last = +localStorage.getItem('apex-slowhint') || 0; } catch { }
      if (Date.now() - last < 86400000) return;
      const times = []; let prev = performance.now(), n = 0;
      const step = now => { times.push(now - prev); prev = now; if (++n < 90) requestAnimationFrame(step); else done(); };
      const done = () => {
        if (document.hidden) return;
        times.sort((a, b) => a - b); const med = times[Math.floor(times.length / 2)];
        if (med < 30) return;
        try { localStorage.setItem('apex-slowhint', String(Date.now())); } catch { }
        const t = h('div', { class: 'slowhint' }, h('span', {}, '🐢 Программа подтормаживает на этом ПК (' + Math.round(1000 / med) + ' кадров/сек).'),
          h('button', { class: 'btn small', onclick: () => { t.remove(); setLite(true); } }, '🪶 Включить лёгкий режим'),
          h('button', { class: 'btn small', onclick: () => t.remove() }, 'Не надо'));
        document.body.append(t); setTimeout(() => t.remove(), 20000);
      };
      requestAnimationFrame(step);
    }, 9000);
  });

  // ============ 34: «Вид» по разделам ============
  const CAT = [['look', '🎨 Оформление'], ['bg', '🖼 Фон'], ['anim', '✨ Анимации и скорость'], ['font', '🔤 Шрифт и размер']];
  const catOf = lg => /^Фон|Живые обои|Анимированный фон|Сезон|Праздник/i.test(lg) ? 'bg'
    : /Анимац|Плавн|эффект|Лёгкий режим|Память/i.test(lg) ? 'anim'
    : /Шрифт|Размер|Масштаб|Меню|Панел|Вкладк|Значк|Строк/i.test(lg) ? 'font' : 'look';
  let curCat = 'look';
  if (BUILD.display) {
    const _bd = BUILD.display;
    BUILD.display = async function () {
      const a = await _bd.apply(this, arguments);
      const tier = window.bgAuto ? bgAuto() : null, lite = !!sub('display').lite;
      a.push(G('🪶 Лёгкий режим для слабых ПК',
        h('div', { class: 'litebox' }, h('div', { class: 'grow small dim' }, 'Одна кнопка: выключает стекло, размытие, живое видео и анимации, ставит фон 720p. Программа станет быстрее и займёт меньше памяти. Выключишь — всё вернётся как было.'),
          h('button', { class: 'btn ' + (lite ? '' : 'litebtn'), type: 'button', onclick: async () => { await setLite(!lite); setTab('display'); } }, ico('feather', 'xs'), lite ? ' Выключить' : ' Включить')),
        tier && tier.tier === 'слабый' && !lite ? h('p', { class: 'small litehint' }, `Твой ПК: ${tier.why} — советую включить`) : null));
      const memNow = h('span', { class: 'dim small' }, '…');
      api.appMem().then(r => { memNow.textContent = r && r.ok ? `Сейчас занято: ${r.mb} МБ · вкладок: ${tabs.size}` : ''; }).catch(() => { });
      a.push(G('🧠 Память',
        F('check', 'display.memFreeClosed', 'Освобождать память закрытых вкладок и окон'),
        F('check', 'display.videoHomeOnly', 'Живое видео только на главном экране (в терминале выгружается из памяти)'),
        memNow));
      // раскладываем группы по разделам
      const groups = a.map(x => ({ el: x, cat: catOf(((x.querySelector && x.querySelector('legend')) || {}).textContent || '') }));
      const bar = h('div', { class: 'catbar' });
      const show = (k, user) => { curCat = k; bar.querySelectorAll('.catchip').forEach(c => c.classList.toggle('sel', c.dataset.k === k)); groups.forEach(g => { g.el.style.display = g.cat === k ? '' : 'none'; }); if (user) { const sb = document.querySelector('#dlgSettings .setbody'); if (sb) sb.scrollTop = 0; } };
      CAT.forEach(([k, t]) => { if (groups.some(g => g.cat === k)) bar.append(h('button', { type: 'button', class: 'catchip', 'data-k': k, onclick: () => show(k, true) }, t)); });
      setTimeout(() => {
        // 1.5.50: полоса стоит на месте под вкладками настроек и не ездит при прокрутке
        const sb = bar.closest('.setbody');
        if (sb) { document.querySelectorAll('#dlgSettings .catbar.pinbar').forEach(b => { if (b !== bar) b.remove(); }); bar.classList.add('pinbar'); sb.before(bar); }
        show(groups.some(g => g.cat === curCat) ? curCat : 'look'); dots();
      }, 0);
      return [bar, ...a];
    };
  }

  // ============ 33: точки «что нового» ============
  const DOTS = [
    { v: '1.5.37', sel: '#tbSettings', key: 'set1537' },
    { v: '1.5.37', sel: '.settab[data-set="display"]', key: 'disp1537' },
    { v: '1.5.37', sel: '.settab[data-set="security"]', key: 'sec1537' },
    { v: '1.5.37', sel: '.catchip[data-k="anim"]', key: 'anim1537' },
  ];
  function dots() {
    const seen = set().seenDots || {};
    for (const dd of DOTS) document.querySelectorAll(dd.sel).forEach(el => {
      if (seen[dd.key] || el.querySelector(':scope > .newdot')) return;
      const s = h('i', { class: 'newdot', title: 'Новое в ' + dd.v }); el.classList.add('hasdot'); el.append(s);
      el.addEventListener('click', async () => { s.remove(); el.classList.remove('hasdot'); await saveSettings({ seenDots: { ...(set().seenDots || {}), [dd.key]: 1 } }); }, { once: true });
    });
  }
  window.newDots = dots;
  whenReady(() => setTimeout(dots, 800));
  if (typeof openSettings === 'function') { const _os = openSettings; openSettings = function () { const r0 = _os.apply(this, arguments); setTimeout(dots, 300); return r0; }; }

  // ============ 57: экспорт и импорт настроек ============
  const EXP = [['theme', '🎨 Оформление и цвета', ['display.theme', 'display.accent', 'display.style', 'display.transparency', 'customThemes', 'termTheme']],
    ['bg', '🖼 Фон (без файла)', ['display.bgPhoto', 'display.bgKind', 'display.bgQuality', 'display.bgFps', 'display.bgFit', 'display.bgPos', 'display.bgDim', 'display.bgBlur']],
    ['anim', '✨ Анимации', ['display.animations', 'display.anim', 'display.animOpacity', 'display.liveHome', 'display.lite']],
    ['keys', '⌨ Горячие клавиши', ['hotkeys']],
    ['font', '🔤 Шрифт терминала', ['fontSize', 'term.font', 'cursor', 'display.zoom']],
    ['toolbar', '🧰 Панель инструментов', ['toolbar', 'display.toolbarStyle', 'display.menus']],
    ['mon', '📊 Мониторинг', ['monitoring', 'monAutoScale', 'monSize']],
    ['misc', '⚙ Остальное (язык, обновления)', ['lang', 'checkUpdates', 'updEvery']]];
  const getPath = (o, k) => k.split('.').reduce((x, p) => x == null ? undefined : x[p], o);
  function collect(sel) {
    const out = {}; const st = set();
    for (const [id, , keys] of EXP) if (sel.includes(id)) for (const k of keys) { const v = getPath(st, k); if (v !== undefined) out[k] = v; }
    // своё фото фоном не уходит (это файл на этом ПК)
    if (/^u-/.test(out['display.bgPhoto'] || '')) delete out['display.bgPhoto'];
    return out;
  }
  async function applyImport(data, sel) {
    const patch = {};
    for (const [id, , keys] of EXP) if (sel.includes(id)) for (const k of keys) if (k in data) {
      const [a, b] = k.split('.');
      if (b) { patch[a] = patch[a] || { ...(set()[a] || {}) }; patch[a][b] = data[k]; } else patch[a] = data[k];
    }
    await saveSettings(patch); applyUI(); if (window.applyPhotoBg) applyPhotoBg();
    for (const t of tabs.values()) if (t.term) { t.term.options.fontSize = set().fontSize || 14; t.term.options.theme = termTheme(t.session); }
    return Object.keys(patch).length;
  }
  function openExport() {
    const checks = EXP.map(() => { const c = h('input', { type: 'checkbox' }); c.checked = true; return c; });
    const sel = () => EXP.filter((_, i) => checks[i].checked).map(x => x[0]);
    const code = () => 'APEXSET1:' + btoa(unescape(encodeURIComponent(JSON.stringify({ app: 'APEX Term', v: APP.version, data: collect(sel()) }))));
    const parse = txt => { const m = String(txt).trim().match(/^APEXSET1:([A-Za-z0-9+/=]+)$/); if (!m) { try { const j = JSON.parse(txt); if (j && j.app === 'APEX Term' && j.data) return j; } catch { } return null; } try { return JSON.parse(decodeURIComponent(escape(atob(m[1])))); } catch { return null; } };
    const doImport = async txt => {
      const j = parse(txt); if (!j || !j.data) return toast('⚠ Это не файл настроек APEX Term');
      const keysIn = Object.keys(j.data); const has = EXP.filter(x => x[2].some(k => keysIn.includes(k)));
      const ch2 = has.map(() => { const c = h('input', { type: 'checkbox' }); c.checked = true; return c; });
      const m = h('div', { class: 'modal show', style: 'z-index:96' }, h('div', { class: 'dlg', style: 'width:480px' },
        h('div', { class: 'dlgtitle' }, '📥 Импорт настроек', h('button', { class: 'x', onclick: () => m.remove() }, '✕')),
        h('div', { class: 'dlgbody' }, h('p', {}, `Из версии ${esc(j.v || '?')}. Что применить:`), ...has.map((x, i) => h('label', { class: 'exprow' }, ch2[i], ' ', x[1])),
          h('p', { class: 'dim small' }, 'Сессии, пароли и сейф не меняются.')),
        h('div', { class: 'dlgfoot' }, h('button', { class: 'btn', onclick: () => m.remove() }, 'Отмена'),
          h('button', { class: 'btn ok', onclick: async () => { const n = await applyImport(j.data, has.filter((_, i) => ch2[i].checked).map(x => x[0])); m.remove(); d.remove(); toast(`✓ Настройки применены (${n})`); } }, 'Применить'))));
      document.body.append(m);
    };
    const d = h('div', { class: 'modal show', style: 'z-index:90' }, h('div', { class: 'dlg', style: 'width:600px' },
      h('div', { class: 'dlgtitle' }, h('span', {}, ico('export', 'xs'), ' Экспорт и импорт настроек'), h('button', { class: 'x', onclick: () => d.remove() }, '✕')),
      h('div', { class: 'dlgbody' },
        h('p', {}, 'Поделись оформлением с другом или перенеси на другой ПК — ', h('b', {}, 'без сессий и паролей'), '.'),
        h('div', { class: 'expgrid' }, ...EXP.map((x, i) => h('label', { class: 'exprow' }, checks[i], ' ', x[1]))),
        h('div', { class: 'expsafe small' }, '🔒 Сессии, IP, логины, пароли, ключи и сейф в файл не попадают')),
      h('div', { class: 'dlgfoot' },
        h('button', { class: 'btn ok', onclick: async () => { const r = await api.localSaveFile(null, code()).catch(() => null); if (r && r.ok) toast('💾 Сохранено'); else if (r && r.error) toast('⚠ ' + r.error); } }, '💾 Сохранить в файл'),
        h('button', { class: 'btn', onclick: () => { const c = code(); api.clipWrite ? api.clipWrite(c) : navigator.clipboard.writeText(c); toast('📋 Код настроек скопирован'); } }, '📋 Скопировать код'),
        h('button', { class: 'btn', onclick: async () => { const r = await api.localOpenFile().catch(() => null); if (r && r.error) toast('⚠ ' + r.error); else if (r && r.text != null) doImport(r.text); } }, '📥 Импорт из файла…'),
        h('button', { class: 'btn', onclick: async () => { const t = await prompt2('Импорт настроек', 'Вставьте код настроек (начинается с APEXSET1:)', ''); if (t) doImport(t); } }, '📋 Вставить код'))));
    document.body.append(d);
  }
  window.openSettingsExport = openExport;
  if (BUILD.backup) { const _bb = BUILD.backup; BUILD.backup = async function () { const a = await _bb.apply(this, arguments); a.unshift(G('📤 Настройки отдельно от сессий', h('div', { class: 'small dim', style: 'margin-bottom:8px' }, 'Только оформление, фон, анимации, клавиши, шрифт и панель — без серверов и паролей.'), Btn('📤 Экспорт и импорт настроек…', openExport))); return a; }; }

  // ============ 32: мастер первого запуска ============
  const WIZ = ['Язык', 'Оформление', 'Фон', 'Импорт', 'Сейф', 'Готово'];
  function openWizard(step = 0) {
    let i = step;
    const body = h('div', { class: 'wizbody' }), prog = h('div', { class: 'wizprog' }), title = h('span');
    const foot = h('div', { class: 'dlgfoot' });
    const d = h('div', { class: 'modal show', style: 'z-index:94' }, h('div', { class: 'dlg wizdlg' }, h('div', { class: 'dlgtitle' }, title, h('button', { class: 'x', onclick: () => finish() }, '✕')), h('div', { class: 'dlgbody' }, prog, body), foot));
    const finish = async () => { d.remove(); try { localStorage.removeItem('apex-wiz'); } catch { } await saveSettings({ onboarded: true }); };
    const card = (sel, img, label, on) => h('button', { type: 'button', class: 'wizcard' + (sel ? ' sel' : ''), onclick: on }, h('div', { class: 'wizimg', style: img }), h('span', {}, label));
    const draw = () => {
      title.textContent = `👋 Добро пожаловать в APEX Term — шаг ${i + 1} из ${WIZ.length}`;
      prog.replaceChildren(...WIZ.map((s, k) => h('div', { class: 'wizstep' + (k < i ? ' done' : k === i ? ' cur' : '') }, h('i'), h('span', {}, s))));
      const st = set(), disp = st.display || {};
      if (i === 0) body.replaceChildren(h('h3', {}, 'Язык программы'), h('div', { class: 'wizrow' },
        card((st.lang || 'ru') === 'ru', 'display:flex;align-items:center;justify-content:center;font-size:38px', 'Русский', async () => { await saveSettings({ lang: 'ru' }); draw(); }),
        card(st.lang === 'en', 'display:flex;align-items:center;justify-content:center;font-size:38px', 'English', async () => { await saveSettings({ lang: 'en' }); try { localStorage.setItem('apex-lang', 'en'); localStorage.setItem('apex-wiz', '1'); } catch { } location.reload(); })));
      if (i === 1) {
        const picks = ['apex', 'n-aurora', 'n-graphite', 'n-ocean', 'n-matrix', 'n-tokyo', 'n-gold', 'n-snow'].map(id => THEMES_LIST.find(t => t.id === id)).filter(Boolean);
        body.replaceChildren(h('h3', {}, 'Выбери оформление'), h('p', { class: 'dim small' }, 'Всего их 100 — остальные в Настройки → Вид → Оформление.'),
          h('div', { class: 'wizgrid' }, ...picks.map(t => card((disp.theme || 'apex') === t.id, `background:linear-gradient(135deg,${t.ui['--bg'] || t.ui.bg || '#1e2430'} 0 55%,${t.ui['--acc'] || t.ui.acc || '#4aa3ff'} 55%)`, t.name, async () => { await saveSettings({ display: { ...(set().display || {}), theme: t.id } }); applyUI(); draw(); }))));
      }
      if (i === 2) {
        const vid = h('input', { type: 'checkbox' }); vid.checked = disp.bgKind === 'video';
        vid.onchange = async () => { await saveSettings({ display: { ...(set().display || {}), bgKind: vid.checked ? 'video' : 'photo' } }); applyPhotoBg(); };
        const tier = window.bgAuto ? bgAuto() : null;
        body.replaceChildren(h('h3', {}, 'Выбери фон'), h('p', { class: 'dim small' }, 'Его всегда можно поменять: Настройки → Вид → Фон. Качество подберётся под твой ПК' + (tier ? ` (${tier.tier}: ${tier.q === 2160 ? '4K' : tier.q + 'p'})` : '') + '.'),
          h('div', { class: 'wizgrid' }, ...['', '14', '29', '02', '47', '16', '27', '01'].map(n => card((disp.bgPhoto || '') === n, n ? `background:url(bg/t/${n}.webp) center/cover` : 'display:flex;align-items:center;justify-content:center;color:var(--dim);font-size:22px', n ? (BG_LIST.find(b => b.id === n) || {}).name : 'Без фона',
            async () => { await saveSettings({ display: { ...(set().display || {}), bgPhoto: n } }); applyPhotoBg(); if (typeof liveHome === 'function') liveHome(); draw(); }))),
          h('label', { class: 'wizchk' }, vid, ' 🎬 Живое видео' + (tier && tier.tier === 'слабый' ? ' (на слабом ПК лучше выключить)' : '')));
      }
      if (i === 3) body.replaceChildren(h('h3', {}, 'Перенести серверы'), h('p', { class: 'dim small' }, 'Если раньше пользовался MobaXterm, PuTTY, WinSCP, SecureCRT или Termius — серверы можно перенести в один клик. Пароли программа спросит при первом входе.'),
        h('div', { class: 'wizrow' }, h('button', { class: 'btn', onclick: () => { if (typeof doImport === 'function') doImport(); } }, '📥 Импорт сессий…'), h('button', { class: 'btn', onclick: () => { finish(); openSessionDialog(); } }, '➕ Добавить сервер вручную')),
        h('p', { class: 'dim small' }, `Сейчас серверов: ${S.sessions.length}`));
      if (i === 4) body.replaceChildren(h('h3', {}, 'Сейф для паролей'), h('p', { class: 'small' }, 'Пароли от серверов шифруются (AES-256 + шифрование Windows). Можно задать мастер-пароль и входить по Windows Hello — PIN, отпечаток или лицо.'),
        h('div', { class: 'wizrow' }, h('button', { class: 'btn', onclick: () => { finish(); openSettings('security'); } }, '🔒 Настроить защиту'), h('span', { class: 'dim small' }, S.hasMaster ? '✓ Мастер-пароль уже задан' : 'Можно и потом: Настройки → Защита')));
      if (i === 5) body.replaceChildren(h('h3', {}, '🎉 Готово!'),
        disp.lite ? h('div', { class: 'wizlite' }, h('div', { class: 'wizlite-t' }, h('b', {}, '🪶 Включён лёгкий режим'), h('div', { class: 'small dim' }, 'Программа работает быстрее: без анимаций, живого видео и размытия. Фоны и анимации можно включить в любой момент.')),
          h('button', { class: 'btn ok', onclick: async () => { await setLite(false, true); draw(); toast('✨ Красота включена: анимации, видеофоны, стекло'); } }, '✨ Включить красоту'))
          : h('div', { class: 'wizlite on' }, h('div', { class: 'wizlite-t' }, h('b', {}, '✨ Красота включена'), h('div', { class: 'small dim' }, 'Если программа будет тормозить — включи лёгкий режим.')),
          h('button', { class: 'btn', onclick: async () => { await setLite(true, true); draw(); } }, '🪶 Лёгкий режим')),
        h('ul', { class: 'wiztips' },
        h('li', {}, h('b', {}, 'Ctrl+K'), ' — поиск по всему: серверы, инструменты, настройки, фоны, команды'),
        h('li', {}, h('b', {}, 'Ctrl+Shift+T'), ' — новая сессия, ', h('b', {}, 'Ctrl+Shift+L'), ' — локальный терминал'),
        h('li', {}, 'Правый клик по вкладке → «Открыть в новом окне»'),
        h('li', {}, 'Мастер можно открыть снова: Ctrl+K → «Мастер первого запуска»')));
      foot.replaceChildren(h('button', { class: 'btn', onclick: finish }, 'Пропустить настройку'), h('span', { class: 'grow' }),
        i > 0 ? h('button', { class: 'btn', onclick: () => { i--; draw(); } }, '← Назад') : null,
        i < WIZ.length - 1 ? h('button', { class: 'btn ok', onclick: () => { i++; draw(); } }, 'Дальше →') : h('button', { class: 'btn ok', onclick: finish }, '✓ Начать работу'));
      if (window.i18nApply) i18nApply(d);
    };
    document.body.append(d); draw();
  }
  window.openWizard = openWizard;
  if (!CHILD) whenReady(() => setTimeout(() => {
    let resume = false; try { resume = localStorage.getItem('apex-wiz') === '1'; } catch { }
    if (resume) return openWizard(1);
    if (!set().onboarded && !S.sessions.length && !document.querySelector('.modal.show')) openWizard(0);
  }, 2500));

  // ============ 31: поиск по всему (Ctrl+K) ============
  function searchItems() {
    const out = [];
    for (const s of S.sessions) out.push({ ic: '🖥', t: s.name || 'Сессия', sub: 'Сессия' + (s.folder ? ' · папка «' + s.folder + '»' : '') + (s.type && s.type !== 'ssh' ? ' · ' + s.type.toUpperCase() : ''), go: () => openSession(s), alt: () => openSession(s), w: 5 });
    document.querySelectorAll('#toolsTree .titem').forEach(el => { const t = el.textContent.trim(); if (t) out.push({ ic: '🧰', t, sub: 'Инструмент', go: () => el.click(), w: 3 }); });
    for (const [k, , label] of SET_TABS) out.push({ ic: '⚙', t: 'Настройки: ' + label, sub: 'Настройки', go: () => openSettings(k), w: 2 });
    for (const t of THEMES_LIST) out.push({ ic: '🎨', t: 'Оформление «' + t.name + '»', sub: 'Настройки → Вид → Оформление', go: async () => { await saveSettings({ display: { ...(set().display || {}), theme: t.id } }); applyUI(); toast('🎨 ' + t.name); }, w: 1 });
    if (window.BG_LIST) for (const b of BG_LIST) out.push({ ic: '🖼', t: 'Фон «' + b.name + '»', sub: 'Настройки → Вид → Фон', go: async () => { await saveSettings({ display: { ...(set().display || {}), bgPhoto: b.id } }); applyPhotoBg(); if (typeof liveHome === 'function') liveHome(); toast('🖼 ' + b.name); }, w: 1 });
    if (typeof CMD_LIB !== 'undefined') for (const [cat, list] of CMD_LIB) for (const [n, c] of list) out.push({ ic: '⌨', t: c, sub: 'Команда · ' + cat + ' · ' + n, go: () => { const t = tabs.get(activeId); if (t && t.term && t.status === 'on') { t.term.paste(c); t.term.focus(); } else { api.clipWrite ? api.clipWrite(c) : navigator.clipboard.writeText(c); toast('📋 Команда скопирована — откройте терминал и вставьте'); } }, w: 1 });
    out.push({ ic: '👋', t: 'Мастер первого запуска', sub: 'Действие', go: () => openWizard(0), w: 2 });
    out.push({ ic: '📤', t: 'Экспорт и импорт настроек', sub: 'Действие', go: openExport, w: 2 });
    out.push({ ic: '🪶', t: (sub('display').lite ? 'Выключить' : 'Включить') + ' лёгкий режим', sub: 'Действие', go: () => setLite(!sub('display').lite), w: 2 });
    out.push({ ic: '📦', t: 'Хранилище фонов', sub: 'Действие', go: () => window.openBgStore && openBgStore(), w: 2 });
    return out;
  }
  const norm = s => String(s).toLowerCase().replace(/ё/g, 'е');
  function score(it, q) {
    const t = norm(it.t), s2 = norm(it.sub);
    if (!q) return it.w;
    let sc = 0;
    for (const w of q.split(/\s+/).filter(Boolean)) {
      if (t.startsWith(w)) sc += 30; else if (t.includes(' ' + w) || t.includes('«' + w)) sc += 20; else if (t.includes(w)) sc += 12; else if (s2.includes(w)) sc += 5; else return 0;
    }
    return sc + it.w;
  }
  function openSearch2() {
    if (document.querySelector('.cmdk')) return;
    const all = searchItems();
    const inp = h('input', { class: 'cmdkin', placeholder: 'Сервер, инструмент, настройка, оформление, фон, команда…', spellcheck: 'false' });
    const list = h('div', { class: 'cmdklist' });
    let res = [], sel = 0;
    const close = () => { d.remove(); };
    const use = (() => { try { return { ...(set().cmdkUse || {}) }; } catch { return {}; } })();
    const keyOf = it => it.ic + it.t;
    const run = (k, alt) => { const it = res[k]; if (!it) return; close(); use[keyOf(it)] = (use[keyOf(it)] || 0) + 1; const top = Object.entries(use).sort((a, b) => b[1] - a[1]).slice(0, 200); saveSettings({ cmdkUse: Object.fromEntries(top) }).catch(() => { }); (alt && it.alt ? it.alt : it.go)(); };
    const render = () => {
      const q = norm(inp.value.trim());
      // 1.5.48: то, что открываешь чаще, поднимается выше
      res = all.map(it => ({ it, s: score(it, q) })).filter(x => x.s > 0).map(x => ({ ...x, s: x.s + Math.min(40, (use[keyOf(x.it)] || 0) * 6) })).sort((a, b) => b.s - a.s).slice(0, 40).map(x => x.it);
      if (!q) res = res.filter(x => x.ic !== '🎨' && x.ic !== '🖼' && x.ic !== '⌨').slice(0, 12);
      sel = Math.min(sel, Math.max(0, res.length - 1));
      list.replaceChildren(...(res.length ? res.map((it, k) => h('div', { class: 'cmdkrow' + (k === sel ? ' sel' : ''), onmouseenter: () => { sel = k; list.querySelectorAll('.cmdkrow').forEach((r, j) => r.classList.toggle('sel', j === sel)); }, onclick: e => run(k, e.ctrlKey) },
        h('span', { class: 'cmdkic' }, it.ic), h('div', { class: 'grow' }, h('div', { class: 'cmdkt' }, it.t), h('div', { class: 'cmdks' }, it.sub)), k === sel ? h('span', { class: 'cmdkenter' }, 'Enter') : null))
        : [h('div', { class: 'cmdkempty' }, 'Ничего не нашлось')]));
      const s0 = list.querySelector('.sel'); if (s0) s0.scrollIntoView({ block: 'nearest' });
    };
    inp.oninput = () => { sel = 0; render(); };
    inp.onkeydown = e => {
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, res.length - 1); render(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); render(); e.preventDefault(); }
      else if (e.key === 'Enter') { run(sel, e.ctrlKey); e.preventDefault(); }
      else if (e.key === 'Escape') { close(); e.preventDefault(); }
    };
    const d = h('div', { class: 'cmdk', onmousedown: e => { if (e.target === d) close(); } }, h('div', { class: 'cmdkbox' },
      h('div', { class: 'cmdkhead' }, h('span', {}, '🔎'), inp, h('span', { class: 'cmdkkey' }, 'Ctrl+K')),
      h('div', { class: 'cmdkhint' }, 'Сессии · инструменты · настройки · оформления · фоны · команды'), list,
      h('div', { class: 'cmdkfoot' }, h('span', {}, '↑↓ выбрать'), h('span', {}, 'Enter открыть'), h('span', {}, 'Ctrl+Enter — сессию в новой вкладке'), h('span', {}, 'Esc закрыть'))));
    document.body.append(d); render(); inp.focus();
    if (window.i18nApply) i18nApply(d);
  }
  window.openSearch2 = openSearch2;
  // Ctrl+K: в терминале Ctrl+K нужна самому bash (удалить до конца строки) — там поиск по Ctrl+Shift+Пробел
  addEventListener('keydown', e => {
    if (typeof S === 'undefined' || !S || S.locked || document.querySelector('#lock.show')) return;
    const inTerm = e.target && e.target.closest && e.target.closest('.xterm');
    const k = (e.code === 'KeyK' && e.ctrlKey && !e.shiftKey && !e.altKey && !inTerm) || (e.code === 'Space' && e.ctrlKey && e.shiftKey);
    if (!k) return;
    if (document.querySelector('.modal.show') && !document.querySelector('.cmdk')) return;
    e.preventDefault(); e.stopPropagation(); openSearch2();
  }, true);
  // кнопка поиска на панели
  (() => {
    const tb = document.getElementById('tbSession'); if (!tb || document.getElementById('tbFind')) return;
    const b = h('button', { class: 'tb', id: 'tbFind', title: 'Поиск по всему — серверы, инструменты, настройки, фоны, команды (Ctrl+K)', onclick: openSearch2 }, ico('search', ''), h('span', {}, 'Поиск'));
    const last = document.getElementById('tbSettings'); if (last) last.before(b); else tb.after(b);
  })();
})();
