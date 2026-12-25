// APEX Term 1.5.53 — переезд VPN-панели (3x-ui, Marzban) на новый сервер
'use strict';
(() => {
  const ROOT = 'R=""; if [ "$(id -u)" != 0 ]; then if sudo -n true 2>/dev/null; then R="sudo -n"; else echo "ERR=noroot"; exit 0; fi; fi;';
  const DETECT = ROOT + `
echo "ARCH=$(uname -m)"; . /etc/os-release 2>/dev/null; echo "OS=$PRETTY_NAME"
echo "FREE=$(df -Pk / | awk 'NR==2{print $4*1024}')"; echo "MEM=$(awk '/MemTotal/{print $2*1024}' /proc/meminfo)"
if $R test -f /etc/x-ui/x-ui.db; then
  echo PANEL=3xui; echo "SIZE=$($R du -sbc /etc/x-ui /usr/local/x-ui 2>/dev/null | tail -1 | cut -f1)"
  echo "VER=$($R /usr/local/x-ui/x-ui -v 2>/dev/null | head -1)"
  if command -v sqlite3 >/dev/null; then echo "INB=$($R sqlite3 /etc/x-ui/x-ui.db 'select count(*) from inbounds' 2>/dev/null)"; echo "CLI=$($R sqlite3 /etc/x-ui/x-ui.db 'select count(*) from client_traffics' 2>/dev/null)"; fi
  $R systemctl is-active x-ui >/dev/null 2>&1 && echo RUN=1
elif $R test -f /opt/marzban/.env && $R test -d /var/lib/marzban; then
  echo PANEL=marzban; echo "SIZE=$($R du -sbc /var/lib/marzban /opt/marzban 2>/dev/null | tail -1 | cut -f1)"
  DBK=$($R grep -E '^[[:space:]]*SQLALCHEMY_DATABASE_URL' /opt/marzban/.env | tail -1 | grep -oE 'sqlite|mysql|mariadb|postgres' | head -1); echo "DB=\${DBK:-sqlite}"
  if [ -f /var/lib/marzban/db.sqlite3 ] && command -v sqlite3 >/dev/null; then echo "CLI=$($R sqlite3 /var/lib/marzban/db.sqlite3 'select count(*) from users' 2>/dev/null)"; fi
  $R docker ps --format '{{.Names}}' 2>/dev/null | grep -qi marzban && echo RUN=1
elif $R docker ps --format '{{.Names}}' 2>/dev/null | grep -qi remnawave; then echo PANEL=remnawave
elif $R test -f /etc/x-ui/x-ui.db -o -d /etc/x-ui; then echo PANEL=none
else echo PANEL=none; fi
command -v docker >/dev/null && echo DOCKER=1
command -v ufw >/dev/null && $R ufw status 2>/dev/null | grep -q 'Status: active' && echo UFW=1
echo "PORTS=$($R ss -ltnpH 2>/dev/null | grep -E 'xray|x-ui|marzban|uvicorn|python' | awk '{print $4}' | sed 's/.*://' | sort -un | tr '\\n' ' ')"
IP=$(curl -s4 --max-time 5 https://api.ipify.org 2>/dev/null); [ -n "$IP" ] || IP=$(hostname -I 2>/dev/null | awk '{print $1}'); echo "IP=$IP"
`;
  // домены из сертификатов панели
  const DOMAINS = p => ROOT + `
for f in $(${p === '3xui' ? `$R grep -aoE '/[A-Za-z0-9_./-]+\\.(crt|pem|cer)' /etc/x-ui/x-ui.db` : `$R grep -rhoE '/[A-Za-z0-9_./-]+\\.(crt|pem|cer)' /opt/marzban/.env /var/lib/marzban/xray_config.json`} 2>/dev/null | sort -u) /etc/letsencrypt/live/*/fullchain.pem; do
  $R test -f "$f" || continue; $R openssl x509 -noout -ext subjectAltName -in "$f" 2>/dev/null | grep -oE 'DNS:[^,]+' | sed 's/DNS://'; done | grep -v '^\\*' | sort -u | head -10`;
  const PACK = p => ROOT + `set -e
L=""; for x in ${p === '3xui' ? 'etc/x-ui usr/local/x-ui etc/systemd/system/x-ui.service usr/bin/x-ui root/cert' : 'var/lib/marzban opt/marzban usr/local/bin/marzban'} etc/letsencrypt; do $R test -e "/$x" && L="$L $x"; done
for f in $(${p === '3xui' ? `$R grep -aoE '/[A-Za-z0-9_./-]+\\.(crt|pem|key|cer)' /etc/x-ui/x-ui.db` : `$R grep -rhoE '/[A-Za-z0-9_./-]+\\.(crt|pem|key|cer)' /opt/marzban/.env /var/lib/marzban/xray_config.json`} 2>/dev/null | sort -u); do $R test -f "$f" && L="$L \${f#/}"; done
${p === '3xui' ? `if command -v sqlite3 >/dev/null; then $R sqlite3 /etc/x-ui/x-ui.db ".backup /etc/x-ui/apex-mig.db" && $R mv -f /etc/x-ui/apex-mig.db /etc/x-ui/x-ui.db.apexcopy; fi` : `if [ -f /var/lib/marzban/db.sqlite3 ] && command -v sqlite3 >/dev/null; then $R sqlite3 /var/lib/marzban/db.sqlite3 ".backup /var/lib/marzban/db.sqlite3.apexcopy"; fi`}
$R tar czf /tmp/apex-mig.tgz -C / $L
$R rm -f ${p === '3xui' ? '/etc/x-ui/x-ui.db.apexcopy' : '/var/lib/marzban/db.sqlite3.apexcopy'}
$R chown "$(id -u)" /tmp/apex-mig.tgz; chmod 600 /tmp/apex-mig.tgz
echo "OK size=$(stat -c %s /tmp/apex-mig.tgz) sha=$(sha256sum /tmp/apex-mig.tgz | cut -d' ' -f1)"`;
  const INSTALL = (p, ports, ufw) => ROOT + `set -e
cd /
${p === 'marzban' ? `if ! command -v docker >/dev/null; then echo "STEP=docker"; curl -fsSL https://get.docker.com | $R sh >/tmp/apex-docker.log 2>&1; fi` : `$R systemctl stop x-ui 2>/dev/null || true`}
echo "STEP=unpack"; $R tar xzf /tmp/apex-mig.tgz -C /
${p === '3xui' ? `if [ -f /etc/x-ui/x-ui.db.apexcopy ]; then $R mv -f /etc/x-ui/x-ui.db.apexcopy /etc/x-ui/x-ui.db; fi
$R chmod +x /usr/local/x-ui/x-ui /usr/bin/x-ui 2>/dev/null || true
echo "STEP=start"; $R systemctl daemon-reload; $R systemctl enable x-ui >/dev/null 2>&1; $R systemctl restart x-ui; sleep 4
$R systemctl is-active x-ui >/dev/null && echo RUN=1 || echo RUN=0` : `if [ -f /var/lib/marzban/db.sqlite3.apexcopy ]; then $R mv -f /var/lib/marzban/db.sqlite3.apexcopy /var/lib/marzban/db.sqlite3; fi
echo "STEP=start"; cd /opt/marzban && $R docker compose up -d >/tmp/apex-marzban.log 2>&1; sleep 8
$R docker ps --format '{{.Names}}' | grep -qi marzban && echo RUN=1 || echo RUN=0`}
${ufw && ports.length ? `if command -v ufw >/dev/null && $R ufw status | grep -q 'Status: active'; then for p in ${ports.join(' ')}; do $R ufw allow $p/tcp >/dev/null; done; echo UFW=1; fi` : ''}
echo "PORTS=$($R ss -ltnpH 2>/dev/null | grep -E 'xray|x-ui|marzban|uvicorn|python' | awk '{print $4}' | sed 's/.*://' | sort -un | tr '\\n' ' ')"
$R rm -f /tmp/apex-mig.tgz`;
  const STOP_OLD = p => ROOT + (p === '3xui' ? '$R systemctl disable --now x-ui && echo OK' : 'cd /opt/marzban && $R docker compose down && echo OK');
  const kv = out => Object.fromEntries(String(out || '').split('\n').map(l => l.match(/^([A-Z]+)=(.*)$/)).filter(Boolean).map(m => [m[1], m[2].trim()]));
  const NAME = { '3xui': '3x-ui', marzban: 'Marzban', remnawave: 'Remnawave' };

  // открыть (или найти открытую) SSH-вкладку сессии и дождаться подключения
  async function ensureTab(sid) {
    const find = () => [...tabs.values()].find(t => t.session && t.session.id === sid && t.kind === 'ssh' && t.status === 'on');
    let t = find(); if (t) return t;
    const s = S.sessions.find(x => x.id === sid); if (!s) throw new Error('Сессия не найдена');
    const keep = activeId; openSession(s);
    for (let i = 0; i < 60 && !(t = find()); i++) await new Promise(r => setTimeout(r, 500));
    if (keep && tabs.has(keep)) activate(keep);
    if (!t) throw new Error(`Не удалось подключиться к «${s.name}»`);
    return t;
  }
  const exec = async (t, cmd) => { const r = await api.srvExec(t.id, cmd, { timeout: 600000 }); if (r.out && /ERR=noroot/.test(r.out)) throw new Error('Нужен вход под root или sudo без пароля'); return r; };

  window.openVpnMigrate = function () {
    const sshS = S.sessions.filter(s => (s.type || 'ssh') === 'ssh' && s.host);
    if (sshS.length < 2) return toast('Нужно минимум два SSH-сервера в списке сессий: старый и новый');
    const st = { step: 0, src: null, dst: null, info: null, dinfo: null, domains: [], keepOld: true, pack: null, local: '', stop: false };
    const body = h('div'), foot = h('div', { class: 'dlgfoot' });
    const d = h('div', { class: 'modal show', style: 'z-index:90' }, h('div', { class: 'dlg', style: 'width:760px' },
      h('div', { class: 'dlgtitle' }, '🚚 Переезд VPN на новый сервер', h('button', { class: 'x', title: 'Закрыть', onclick: () => close() }, '✕')), body, foot));
    const close = () => { st.stop = true; d.remove(); };
    const STEPS = ['Серверы', 'Копия', 'Перенос', 'DNS', 'Проверка'];
    const stepsEl = () => h('div', { class: 'mgsteps' }, ...STEPS.map((s, i) => h('div', { class: 'mgs' + (i < st.step ? ' done' : i === st.step ? ' on' : '') }, h('b', {}, i < st.step ? '✓' : String(i + 1)), h('span', {}, s))));
    const row = (ic, t, cls, sub) => h('div', { class: 'pck ' + (cls || '') }, h('b', {}, ic), h('div', {}, h('span', {}, t), sub ? h('div', { class: 'small dim' }, sub) : null));
    const sel = (cur, onch) => { const s = h('select', { style: 'width:100%' }, h('option', { value: '' }, '— выбери сервер —'), ...sshS.map(x => h('option', { value: x.id }, `${x.name} (${x.host})`))); s.value = cur || ''; s.onchange = () => onch(s.value); return s; };
    const paint = (...kids) => { body.className = 'dlgbody'; body.replaceChildren(stepsEl(), ...kids); if (window.i18nApply) i18nApply(d); };
    const btns = (...b) => { foot.replaceChildren(...b); if (window.i18nApply) i18nApply(foot); };
    const B = (t, fn, cls) => h('button', { class: 'btn' + (cls ? ' ' + cls : ''), onclick: fn }, t);

    // ---------- шаг 1: серверы ----------
    const srcBox = h('div', { class: 'pcklist', style: 'margin-top:8px' }), dstBox = h('div', { class: 'pcklist', style: 'margin-top:8px' });
    const next1 = B('Далее →', () => doPack(), 'ok'); next1.disabled = true;
    const ready1 = () => { next1.disabled = !(st.info && ['3xui', 'marzban'].includes(st.info.PANEL) && st.dinfo && st.src !== st.dst && !st.dinfo.bad); };
    const check = async (which, sid) => {
      const box = which === 'src' ? srcBox : dstBox; st[which] = sid || null; st[which === 'src' ? 'info' : 'dinfo'] = null; ready1();
      if (!sid) return box.replaceChildren();
      box.replaceChildren(row('⏳', 'Подключаюсь и проверяю…', 'run'));
      try {
        const t = await ensureTab(sid); const r = await exec(t, DETECT); const k = kv(r.out); k.tab = t.id;
        if (which === 'src') {
          st.info = k;
          if (k.PANEL === '3xui' || k.PANEL === 'marzban') {
            const extra = [k.VER, k.CLI ? `${k.CLI} клиентов` : '', k.INB ? `${k.INB} подключений` : '', fmtBytes(+k.SIZE || 0)].filter(Boolean).join(' · ');
            const rows = [row('✓', `Найдена панель ${NAME[k.PANEL]}`, 'ok', extra)];
            if (k.PANEL === 'marzban' && k.DB !== 'sqlite') rows.push(row('✖', `База Marzban — ${k.DB}`, 'bad', 'Пока переносится только база SQLite (по умолчанию). Для MySQL/MariaDB перенос появится позже.')), st.info.PANEL = 'mysql';
            if (!k.RUN) rows.push(row('⚠', 'Панель сейчас не запущена', 'warn', 'Перенесу файлы как есть'));
            const dm = await exec(t, DOMAINS(k.PANEL)).catch(() => ({ out: '' }));
            st.domains = dm.out.split('\n').map(x => x.trim()).filter(x => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(x));
            rows.push(st.domains.length ? row('🌐', 'Домены: ' + st.domains.join(', '), 'ok') : row('ℹ', 'Домены в сертификатах не найдены', 'warn', 'Если клиенты подключаются по IP, после переезда им нужно выдать новые ссылки из панели'));
            box.replaceChildren(...rows);
          } else if (k.PANEL === 'remnawave') box.replaceChildren(row('✖', 'Найден Remnawave', 'bad', 'Перенос Remnawave (база PostgreSQL) появится в следующих версиях'));
          else box.replaceChildren(row('✖', 'VPN-панель не найдена', 'bad', 'Поддерживаются 3x-ui и Marzban'));
        } else {
          st.dinfo = k; const rows = [row('✓', `${k.OS || 'Linux'} · ${k.ARCH}`, 'ok', `свободно ${fmtBytes(+k.FREE || 0)} · память ${fmtBytes(+k.MEM || 0)}`)];
          if (st.info && st.info.ARCH && k.ARCH !== st.info.ARCH) { rows.push(row('✖', `Другая архитектура (${k.ARCH} вместо ${st.info.ARCH})`, 'bad', 'Программа панели не запустится на этом сервере')); st.dinfo.bad = 1; }
          if (k.PANEL && k.PANEL !== 'none') rows.push(row('⚠', `Здесь уже есть ${NAME[k.PANEL] || k.PANEL}`, 'warn', 'Её файлы будут заменены файлами со старого сервера'));
          if (st.info && +k.FREE < (+st.info.SIZE || 0) * 3) { rows.push(row('✖', 'Мало места на диске', 'bad')); st.dinfo.bad = 1; }
          box.replaceChildren(...rows);
        }
      } catch (e) { box.replaceChildren(row('✖', e.message, 'bad')); }
      ready1(); if (window.i18nApply) i18nApply(box);
    };
    const keep = h('input', { type: 'checkbox', checked: true }); keep.onchange = () => { st.keepOld = keep.checked; };
    paint(
      h('div', { class: 'mgsrv' },
        h('div', { class: 'mgcard' }, h('h4', {}, 'Откуда — старый сервер'), sel('', v => { check('src', v); if (st.dst) check('dst', st.dst); }), srcBox),
        h('div', { class: 'mgarrow' }, '➜'),
        h('div', { class: 'mgcard' }, h('h4', {}, 'Куда — новый сервер'), sel('', v => check('dst', v)), dstBox)),
      h('div', { class: 'hint' }, 'Перенесутся все клиенты с ключами и сроками, подключения (VLESS / Reality / VMess…), настройки, логин и пароль панели, сертификаты. Панель на новом сервере будет той же версии. Нужен вход под root (или sudo без пароля) на обоих серверах.'),
      h('label', { class: 'line' }, keep, ' Старый сервер не трогать до конца (остановить его панель можно будет на последнем шаге)'));
    btns(h('span', { class: 'small dim' }, 'Поддерживаются 3x-ui и Marzban (SQLite)'), h('span', { class: 'grow' }), B('Отмена', close), next1);
    document.body.append(d);

    // ---------- шаги 2–3: копия и перенос ----------
    let list;
    const stage = (i, ic, t, cls, sub) => { list.children[i].replaceWith(row(ic, t, cls, sub)); if (window.i18nApply) i18nApply(list); };
    async function doPack() {
      st.step = 1; const P = st.info.PANEL;
      list = h('div', { class: 'pcklist' }, row('⏳', `Делаю копию ${NAME[P]} на старом сервере…`, 'run'), row('·', 'Копия на твоём ПК'), row('·', 'Загрузка на новый сервер'), row('·', 'Запуск панели на новом сервере'), row('·', 'Порты и проверка'));
      const note = h('div', { class: 'small dim', style: 'margin-top:8px' }, 'Старый сервер продолжает работать. Если что-то пойдёт не так — ничего не потеряется.');
      paint(list, note); btns(h('span', { class: 'grow' }), B('Остановить', close));
      try {
        const r = await exec({ id: st.info.tab }, PACK(P)); const m = (r.out || '').match(/OK size=(\d+) sha=([0-9a-f]+)/);
        if (!m) throw new Error('Не удалось сделать архив: ' + (r.err || r.out || '').trim().split('\n').slice(-2).join(' '));
        st.pack = { size: +m[1], sha: m[2] }; if (st.stop) return;
        stage(0, '✓', 'Копия на старом сервере', 'ok', fmtBytes(st.pack.size));
        st.step = 2; d.querySelector('.mgsteps').replaceWith(stepsEl());
        stage(1, '⏳', 'Скачиваю копию на твой ПК и загружаю на новый сервер…', 'run');
        const day = new Date().toISOString().slice(0, 10);
        const off = api.onMigProgress ? null : null; void off;
        const tr = await api.migTransfer(st.info.tab, st.dinfo.tab, '/tmp/apex-mig.tgz', `${NAME[P]}-${day}-${Date.now() % 100000}.tgz`);
        if (!tr.ok) throw new Error(tr.error);
        if (tr.sha !== st.pack.sha) throw new Error('Контрольная сумма копии не совпала — повтори переезд');
        st.local = tr.local;
        stage(1, '✓', 'Копия сохранена на ПК', 'ok', tr.local);
        const chk = await exec({ id: st.dinfo.tab }, `sha256sum /tmp/apex-mig.tgz | cut -d' ' -f1`);
        if ((chk.out || '').trim() !== st.pack.sha) throw new Error('Файл на новом сервере повреждён — повтори переезд');
        stage(2, '✓', 'Копия на новом сервере, контрольная сумма совпала', 'ok');
        if (st.stop) { for (const id of [st.info.tab, st.dinfo.tab]) exec({ id }, ROOT + '$R rm -f /tmp/apex-mig.tgz').catch(() => { }); return toast('Переезд остановлен — новый сервер не тронут'); }
        stage(3, '⏳', `Запускаю ${NAME[P]} на новом сервере…`, 'run', P === 'marzban' && !st.dinfo.DOCKER ? 'Сначала поставлю Docker — это 1–3 минуты' : '');
        const ports = (st.info.PORTS || '').split(/\s+/).filter(x => /^\d+$/.test(x));
        const ir = await exec({ id: st.dinfo.tab }, INSTALL(P, ports, true)); const k = kv(ir.out);
        if (k.RUN !== '1') throw new Error(`Панель на новом сервере не запустилась. ${(ir.err || '').trim().split('\n').slice(-2).join(' ')}`);
        stage(3, '✓', `${NAME[P]} запущена на новом сервере`, 'ok');
        await exec({ id: st.info.tab }, ROOT + '$R rm -f /tmp/apex-mig.tgz').catch(() => { });
        const nowP = (k.PORTS || '').split(/\s+/).filter(Boolean), miss = ports.filter(x => !nowP.includes(x));
        stage(4, miss.length ? '⚠' : '✓', miss.length ? `Слушаются не все порты: нет ${miss.join(', ')}` : `Порты как на старом сервере: ${ports.join(', ') || '—'}`, miss.length ? 'warn' : 'ok', k.UFW ? 'В файрволе UFW порты открыты' : '');
        st.newPorts = nowP; dns();
      } catch (e) {
        // архив с ключами и базой не оставляем во /tmp ни на одном сервере
        for (const id of [st.info && st.info.tab, st.dinfo && st.dinfo.tab]) if (id) exec({ id }, ROOT + '$R rm -f /tmp/apex-mig.tgz').catch(() => { });
        const i = [...list.children].findIndex(x => x.classList.contains('run')); if (i >= 0) stage(i, '✖', e.message, 'bad');
        note.textContent = 'Старый сервер не тронут, клиенты работают как раньше.' + (st.local ? ' Копия на ПК: ' + st.local : '');
        btns(st.local ? B('📂 Папка с копией', () => api.migShowDir()) : null, h('span', { class: 'grow' }), B('Закрыть', close));
      }
    }

    // ---------- шаг 4: DNS ----------
    function dns() {
      st.step = 3; const newIP = st.dinfo.IP, oldIP = st.info.IP;
      const rows = h('div'), info = h('div', { class: 'small dim', style: 'margin-bottom:8px' }, `Открой панель DNS своего домена и замени IP в A-записях с ${oldIP || 'старого'} на ${newIP}. Программа проверяет каждые 15 секунд.`);
      const add = h('input', { placeholder: 'добавить домен, например vpn.example.com', style: 'flex:1' });
      const draw = async () => {
        if (!d.isConnected || st.step !== 3) return;
        const res = st.domains.length ? await api.migResolve(st.domains) : {};
        rows.replaceChildren(...st.domains.map(n => { const ips = res[n] || [], ok = ips.includes(newIP); return h('div', { class: 'dnsrow' }, h('b', {}, n), h('span', { style: 'opacity:.7' }, ips.join(', ') || '—'), h('span', {}, '➜'), h('span', {}, newIP), h('span', { style: 'color:' + (ok ? '#3ddc84' : '#f0b429') }, ok ? '✓ уже новый' : '⏳ ждём…')); }));
        if (!st.domains.length) rows.replaceChildren(h('div', { class: 'hint' }, 'Доменов нет — клиенты подключаются по IP. Выдай им новые ссылки из панели на новом сервере (там уже новый IP).'));
        if (window.i18nApply) i18nApply(rows);
      };
      paint(h('div', { class: 'pck ok', style: 'margin-bottom:10px' }, h('b', {}, '✓'), h('div', {}, h('span', {}, `Панель работает на новом сервере (${newIP})`), h('div', { class: 'small dim' }, 'Старый сервер пока тоже работает'))),
        h('h4', {}, '🌐 Поменяй DNS у регистратора домена'), info, rows,
        h('div', { class: 'gcmd', style: 'display:flex;gap:6px;margin-top:8px' }, h('code', { style: 'flex:1;padding:5px 9px;border-radius:4px;background:#0d1117;color:#e6edf3' }, newIP), B('📋 Новый IP', () => { api.clipWrite(newIP); toast('📋 Скопировано'); })),
        h('div', { style: 'display:flex;gap:6px;margin-top:8px' }, add, B('＋', () => { const v = add.value.trim().toLowerCase(); if (v && !st.domains.includes(v)) { st.domains.push(v); add.value = ''; draw(); } })),
        h('div', { class: 'hint', style: 'margin-top:8px' }, 'Как поменять: Namecheap — Domain List → Manage → Advanced DNS; Porkbun — Domain Management → DNS; Spaceship — Domains → DNS Records. Найди запись типа A и вставь новый IP. Обновление занимает от минуты до часа.'));
      btns(st.local ? B('📂 Папка с копией', () => api.migShowDir()) : null, h('span', { class: 'grow' }), B('Проверка →', () => verify(), 'ok'));
      draw(); const iv = setInterval(() => { if (!d.isConnected || st.step !== 3) return clearInterval(iv); draw(); }, 15000);
    }

    // ---------- шаг 5: проверка ----------
    async function verify() {
      st.step = 4; const P = st.info.PANEL;
      const list2 = h('div', { class: 'pcklist' }, row('⏳', 'Проверяю новый сервер…', 'run'));
      paint(list2); btns(h('span', { class: 'grow' }), B('Закрыть', close));
      const k = kv((await exec({ id: st.dinfo.tab }, DETECT).catch(() => ({ out: '' }))).out);
      const res = st.domains.length ? await api.migResolve(st.domains) : {};
      const okDns = st.domains.filter(n => (res[n] || []).includes(st.dinfo.IP));
      list2.replaceChildren(
        k.RUN ? row('✓', `${NAME[P]} работает на новом сервере`, 'ok', k.CLI ? `${k.CLI} клиентов` : '') : row('✖', `${NAME[P]} на новом сервере не запущена`, 'bad'),
        row(st.domains.length && okDns.length === st.domains.length ? '✓' : '⚠', st.domains.length ? `DNS: ${okDns.length} из ${st.domains.length} доменов уже на новом IP` : 'Домены не используются', st.domains.length && okDns.length === st.domains.length ? 'ok' : 'warn', st.domains.length && okDns.length < st.domains.length ? 'Подожди обновления DNS — у некоторых провайдеров до часа' : ''),
        row('ℹ', 'Проверь сам: подключись к VPN с телефона', '', 'Если работает — можно остановить панель на старом сервере'));
      const stopBtn = B(`⏹ Остановить ${NAME[P]} на старом сервере`, async () => {
        if (!confirm(`Остановить ${NAME[P]} на старом сервере? Её файлы останутся — включить обратно можно в любой момент.`)) return;
        const r = await exec({ id: st.info.tab }, STOP_OLD(P)).catch(e => ({ out: '', err: e.message }));
        toast(/OK/.test(r.out) ? '⏹ Панель на старом сервере остановлена' : 'Не удалось остановить: ' + (r.err || '').slice(0, 120), 6000);
      }, 'danger');
      btns(st.local ? B('📂 Папка с копией', () => api.migShowDir()) : null, k.RUN ? stopBtn : null, h('span', { class: 'grow' }), B('✓ Готово', close, 'ok'));
      if (window.i18nApply) i18nApply(d);
    }
  };

  // в «Инструменты → Новый сервер и VPN»
  const _ex = window.EXTRA_TOOL_GROUPS;
  if (_ex) window.EXTRA_TOOL_GROUPS = () => { const gr = _ex(); const g = gr.find(x => /Новый сервер и VPN/.test(x[0])); if (g) { const i = g[1].findIndex(x => /VPN-панели/.test(x[1])); g[1].splice(i + 1, 0, ['shield', 'Переезд VPN на новый сервер', () => openVpnMigrate()]); } return gr; };
  if (typeof renderToolsTree === 'function') try { renderToolsTree(); } catch { }
})();
