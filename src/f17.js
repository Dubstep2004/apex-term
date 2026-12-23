// APEX Term 1.5.26 — закладки папок на сервере и заметки к серверу (в сейфе), напоминание об оплате VPS.
'use strict';

// ================= закладки папок на сервере =================
const BM_DEFAULT = ['/root', '/etc', '/etc/nginx', '/var/log', '/opt', '/home', '/tmp', '/usr/local'];
async function bookmarksMenu(btn) {
  const t = sftpTab(); if (!t) return toast('Сначала подключитесь к серверу');
  const s = t.session;
  const saved = (s && s.bookmarks) || [];
  const go = p => sftpLoad(t, p);
  const items = [];
  if (saved.length) { items.push(...saved.map(p => ({ label: '★ ' + p, fn: () => go(p) }))); items.push('-'); }
  items.push(...BM_DEFAULT.filter(p => !saved.includes(p)).map(p => ({ label: '📁 ' + p, fn: () => go(p) })));
  if (s) {
    items.push('-');
    const cur = t.sftpPath;
    if (cur && !saved.includes(cur)) items.push({ label: `➕ Добавить «${cur}» в закладки`, fn: () => bmSave(s, [...saved, cur], `Закладка добавлена: ${cur}`) });
    if (saved.length) items.push({ label: '✖ Убрать закладку…', fn: () => popup(btn, saved.map(p => ({ label: '✖ ' + p, fn: () => bmSave(s, saved.filter(x => x !== p), 'Закладка убрана') }))) });
  }
  popup(btn, items);
}
async function bmSave(s, list, msg) {
  const r = await api.bookmarksSet(s.id, list);
  if (!r.ok) return toast('Не удалось сохранить закладку');
  s.bookmarks = r.bookmarks; const x = S.sessions.find(y => y.id === s.id); if (x) x.bookmarks = r.bookmarks;
  toast(msg);
}
(() => {
  const bar = $('.sftpbar'); if (!bar) return;
  const b = h('button', { title: 'Закладки папок (/root, /etc/nginx, свои…)', onclick: e => bookmarksMenu(e.currentTarget) }, ico('star', 'sm'));
  b.className = 'bmbtn';
  const home = bar.querySelector('[data-act="home"]'); home ? home.after(b) : bar.prepend(b);
})();

// ================= заметки к серверу (хранятся в сейфе) =================
async function openServerNotes(s) {
  const r = await api.notesGet(s.id).catch(e => ({ ok: false, error: e.message }));
  if (!r.ok) { if (r.error) toast(r.error.replace(/^.*Error: /, '')); return; }
  const n = r.note || {};
  const inp = (k, ph, type = 'text') => { const el = h('input', { type, value: n[k] || '', placeholder: ph, spellcheck: 'false', autocomplete: 'off' }); el.dataset.k = k; return el; };
  const pass = inp('pass', 'пароль от панели', 'password');
  const eye = h('button', { class: 'btn mini', type: 'button', title: 'Показать пароль', onclick: () => { pass.type = pass.type === 'password' ? 'text' : 'password'; } }, '👁');
  const copy = h('button', { class: 'btn mini', type: 'button', title: 'Копировать пароль (очистится через 30 с)', onclick: () => { if (pass.value) { api.clipWrite(pass.value); toast('Пароль скопирован'); setTimeout(() => api.clipWrite(''), 30000); } } }, '📋');
  const fields = [inp('panel', 'адрес панели, например https://panel.example.com'), inp('login', 'логин от панели'), pass, inp('paid', '', 'date'), inp('what', 'что стоит: 3x-ui, Remnawave-нода, бот…')];
  const text = h('textarea', { rows: 6, placeholder: 'Любые заметки: тариф, хостинг, кто настраивал…', spellcheck: 'false' }, n.text || ''); text.dataset.k = 'text';
  const row = (label, ...el) => h('label', { class: 'notesrow' }, h('span', {}, label), h('span', { class: 'pickrow' }, ...el));
  const d = h('div', { class: 'modal show', style: 'z-index:80' }, h('div', { class: 'dlg' },
    h('div', { class: 'dlgtitle' }, `📝 Заметки — ${s.name}`, h('button', { class: 'x', onclick: () => d.remove() }, '✕')),
    h('div', { class: 'dlgbody notesbody' },
      row('Панель', fields[0], fields[0].value ? h('button', { class: 'btn mini', type: 'button', title: 'Открыть в браузере', onclick: () => /^https?:\/\//.test(fields[0].value) && api.openUrl(fields[0].value) }, '🌐') : null),
      row('Логин', fields[1]), row('Пароль', pass, eye, copy), row('Оплачен до', fields[3]), row('Что стоит', fields[4]),
      h('label', { class: 'notesrow col' }, h('span', {}, 'Заметки'), text),
      h('p', { class: 'hint small left' }, '🔒 Заметки хранятся в сейфе: зашифрованы паролем сейфа и открываются только после него. За 3 дня до даты оплаты программа напомнит.')),
    h('div', { class: 'dlgfoot' },
      h('button', { class: 'btn ok', onclick: async () => {
        const note = {}; [...fields, text].forEach(el => note[el.dataset.k] = el.value.trim());
        const w = await api.notesSet(s.id, note).catch(e => ({ ok: false, error: e.message }));
        if (!w.ok) return toast(w.error || 'Не удалось сохранить');
        S = w.store; renderTree(); d.remove(); toast('Заметки сохранены в сейфе 🔒');
      } }, '✔ Сохранить'),
      h('button', { class: 'btn', onclick: () => d.remove() }, 'Отмена'))));
  d.addEventListener('keydown', e => { if (e.key === 'Escape') d.remove(); });
  document.body.append(d); if (window.i18nApply) i18nApply(d); fields[0].focus();
}
window.openServerNotes = openServerNotes;
if (window.X14) {
  const _si17 = X14.sessItems;
  X14.sessItems = s => [..._si17(s), ...(['ssh', 'sftp', 'rdp', 'vnc', 'telnet', 'ftp', 'browser', 'mosh', undefined, ''].includes(s.type) ? [{ label: s.hasNote ? '📝 Заметки к серверу…' : '📝 Добавить заметку к серверу…', fn: () => openServerNotes(s) }] : [])];
}

// ================= напоминание об оплате VPS =================
async function paymentReminder() {
  if (typeof S === 'undefined' || !S || S.locked || S.vaultLocked) return;
  const list = await api.notesDue().catch(() => []);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const soon = list.map(x => ({ ...x, days: Math.round((new Date(x.paid + 'T00:00:00') - today) / 86400000) })).filter(x => isFinite(x.days) && x.days <= 3);
  if (!soon.length) return;
  const key = 'payRemind:' + today.toISOString().slice(0, 10);
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { }
  const txt = soon.sort((a, b) => a.days - b.days).map(x => `${x.name} — ${x.days < 0 ? 'просрочено на ' + -x.days + ' дн.' : x.days === 0 ? 'сегодня' : 'через ' + x.days + ' дн.'}`).join('\n');
  toast('💳 Пора оплатить VPS:\n' + txt, 12000);
  try { new Notification('APEX Term — оплата VPS', { body: txt }); } catch { }
}
setTimeout(paymentReminder, 12000);
setInterval(paymentReminder, 6 * 3600 * 1000);
