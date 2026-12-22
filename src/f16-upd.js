// APEX Term 1.5.17 — обновления:
//  3) значок в трее и уведомление Windows, если окно свёрнуто;
//  4) откат на прошлую версию (Настройки → Версии);
//  6) запасное зеркало, если GitHub медленный или недоступен (Настройки → Общие);
//  7) установка по расписанию: ночью или когда компьютер простаивает;
// 10) проверка новой версии после установки — если она не запускается, предлагаем вернуть прошлую;
// 11) кнопка «Отложить» на плашке: на день или до следующей версии.
'use strict';

Object.assign(DEF, { 'updMirror': true, 'updSchedule': 'off' });

// ---------- 11. отложить ----------
const updSnoozed = v => { const z = set().updSnooze; return !!(z && z.v === v && Date.now() < z.until); };
const _showUpdBar16 = showUpdBar;
showUpdBar = function (r, force) {
  if (!r || !r.latest) return;
  if (!force && (set().updSkip === r.latest || updSnoozed(r.latest))) return;
  if (force) { $('#updVer').textContent = r.latest; $('#updbar').hidden = false; document.documentElement.style.setProperty('--updh', '38px'); requestAnimationFrame(fitAll); }
  else _showUpdBar16(r);
  // 3. уведомление Windows (если окно свёрнуто или не активно) и пункт «Обновить» в трее
  api.updNotify(r.latest).catch(() => { });
  updSchedule.arm();
};
$('#updHide').title = 'Отложить';
$('#updHide').onclick = e => popup(e.currentTarget, [
  { label: '⏰ Напомнить завтра', fn: () => { saveSettings({ updSnooze: { v: (updInfo||{}).latest, until: Date.now() + 24 * 3600e3 } }); hideUpdBar(); toast('Напомню о версии ' + ((updInfo||{}).latest||'') + ' завтра'); } },
  { label: '⏭ Пропустить эту версию — до следующей', fn: () => { updInfo && saveSettings({ updSkip: updInfo.latest }); hideUpdBar(); api.updNotify(null).catch(() => { }); toast('Напомню, когда выйдет следующая версия. Обновиться можно в Настройки → Версии.'); } },
  { label: '✕ Скрыть до перезапуска', fn: () => { hideUpdBar(); } }
]);
// нажали на уведомление Windows или «Обновить» в трее
api.onUpdFocus(install => { if (!updInfo) return; showUpdBar(updInfo, true); if (install) installUpdate(); });

// ---------- 7. установка по расписанию ----------
const updSchedule = {
  ready: '', busy: false, cancel: false,
  mode: () => set().updSchedule || 'off',
  async arm() {
    if (this.mode() === 'off' || !updInfo || !updInfo.url || !/\/releases\/download\//.test(updInfo.url) || this.busy || this.ready === updInfo.latest) return;
    this.busy = true;
    try { const d = await api.updDownload(updInfo.url, updInfo.latest, { size: updInfo.size, digest: updInfo.digest }); if (d.ok) this.ready = updInfo.latest; } catch { }
    this.busy = false;
  },
  async tick(stNow) {
    const m = this.mode(); if (m === 'off' || !this.ready || !updInfo || this.ready !== updInfo.latest || this.counting) return;
    const st = stNow || await api.updIdle().catch(() => null); if (!st) return;
    const ok = m === 'night' ? st.hour >= 3 && st.hour < 5 : m === 'idle' ? st.idle >= 15 * 60 : false;
    if (!ok) return;
    // 60 секунд на отмену — вдруг вы как раз вернулись к компьютеру
    this.counting = true; this.cancel = false;
    const bar = h('div', { class: 'updcount' }, h('span', { class: 't' }), h('button', { class: 'ubtn', onclick: () => { this.cancel = true; } }, 'Отменить'));
    document.body.append(bar);
    for (let s = 60; s > 0 && !this.cancel; s--) { bar.querySelector('.t').textContent = `⬇ Обновление APEX Term до ${this.ready} через ${s} с — программа перезапустится, вкладки закроются`; await new Promise(r => setTimeout(r, 1000)); }
    bar.remove(); this.counting = false;
    if (this.cancel) { this.ready = ''; toast('Обновление по расписанию отменено — напомню в следующий раз'); setTimeout(() => this.arm(), 3 * 3600e3); return; }
    api.updRun('silent');
  }
};
setInterval(() => updSchedule.tick(), 60 * 1000);

// ---------- 4. откат на прошлую версию ----------
async function rollbackTo(v, list) {
  if (!list) { const r = await api.updVersions(); if (!r.ok) return toast('Не удалось получить список версий: ' + r.error, 6000); list = r.list; }
  const it = list.find(x => x.v === v); if (!it) return toast('Версия ' + v + ' не найдена на GitHub', 5000);
  toast(`⬇ Скачиваю APEX Term ${v}…`, 4000);
  const d = await api.updDownload(it.url, it.v, { size: it.size, digest: it.digest });
  if (!d.ok) return toast('Не скачалось: ' + d.error, 7000);
  toast(`Файл проверен ✓ Возвращаю версию ${v}…`); api.updRun('silent');
}
api.onUpdRollback(v => rollbackTo(v));
const _setTab16 = setTab;
setTab = async function (k) {
  await _setTab16(k);
  if (k !== 'versions' || $('#rollBox')) return;
  const sel = h('select', { style: 'min-width:260px' }, h('option', { value: '' }, 'Загружаю список…'));
  const go = h('button', { class: 'btn', disabled: true, onclick: async () => {
    const v = sel.value; if (!v) return;
    if (!confirm(`Вернуть APEX Term ${v}?\n\nСкачается установщик ${v} с GitHub (файл проверяется по контрольной сумме), программа закроется и откроется уже в версии ${v}. Сессии, пароли и настройки сохранятся.`)) return;
    go.disabled = true; await rollbackTo(v, go.list); go.disabled = false;
  } }, '↩ Вернуть эту версию');
  const box = h('fieldset', { class: 'sgroup', id: 'rollBox' }, h('legend', {}, '↩ Вернуть прошлую версию'),
    h('div', { class: 'line' }, h('span', {}, 'Если новая версия работает хуже — установите прошлую'), h('span', { class: 'pickrow' }, sel, go)));
  const head = $('#set-versions .verhead'); head ? head.after(box) : $('#set-versions').prepend(box);
  const r = await api.updVersions().catch(e => ({ ok: false, error: e.message }));
  sel.innerHTML = '';
  if (!r.ok || !r.list.length) { sel.append(h('option', { value: '' }, r.ok ? 'Прошлых версий нет' : 'Нет связи с GitHub')); return; }
  go.list = r.list;
  for (const x of r.list.slice(0, 20)) sel.append(h('option', { value: x.v }, `${x.v}${x.date ? ' · ' + x.date.split('-').reverse().join('.') : ''}`));
  go.disabled = false;
  if (window.i18nApply) i18nApply(box);
};

// ---------- настройки: зеркало и расписание ----------
const _bGen16 = BUILD.general;
BUILD.general = async function () {
  const b = await _bGen16.call(this);
  return [...b, G('⬇ Скачивание и установка обновлений',
    F('select', 'updSchedule', 'Устанавливать сами по расписанию', { options: [['off', 'Нет — обновляю сам'], ['night', 'Ночью (с 3:00 до 5:00)'], ['idle', 'Когда компьютер простаивает 15 минут']] }),
    Hint('Новая версия скачивается заранее, а в выбранное время ставится сама: за минуту появится отсчёт с кнопкой «Отменить». Программа перезапустится, открытые вкладки закроются.'),
    F('check', 'updMirror', 'Если GitHub медленный или недоступен — качать с запасного зеркала'),
    Hint('Файл с зеркала проверяется по контрольной сумме SHA-256 от GitHub — подменённый файл не установится. Если GitHub не отвечает совсем, версия узнаётся через jsDelivr.'),
    Hint('После обновления новая версия проверяет себя: если она 3 раза не смогла нормально запуститься или окно упало — программа предложит вернуть прошлую версию.'))];
};

// ---------- 10. сообщаем, что новая версия запустилась нормально ----------
const s16ok = () => typeof S !== 'undefined' && S && !S.locked;
setTimeout(() => { if (s16ok()) api.updHealthy().catch(() => { }); else { const w = setInterval(() => { if (s16ok()) { clearInterval(w); setTimeout(() => api.updHealthy().catch(() => { }), 20000); } }, 3000); } }, 20000);
