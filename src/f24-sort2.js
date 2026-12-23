// APEX Term 1.5.48 — сортировка, часть 2: таблицы в окнах, инструменты, команды, вкладки, главный экран, достижения, «Что нового»
'use strict';
(() => {
  // ============ 1. любая таблица в окнах: клик по заголовку — сортировка ▲▼ ============
  const UNIT = { 'б': 1, 'b': 1, 'кб': 1024, 'kb': 1024, 'k': 1024, 'kib': 1024, 'мб': 1048576, 'mb': 1048576, 'm': 1048576, 'mib': 1048576, 'гб': 1073741824, 'gb': 1073741824, 'g': 1073741824, 'gib': 1073741824, 'тб': 1099511627776, 'tb': 1099511627776, 't': 1099511627776 };
  function val(s) {
    s = String(s || '').trim();
    if (!s || s === '—' || s === '-') return { t: 2, v: '' };
    let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[ ,]+(\d{1,2}):(\d{2}))?/);
    if (m) return { t: 0, v: Date.UTC(+m[3], m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)) };
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return { t: 0, v: Date.UTC(+m[1], m[2] - 1, +m[3]) };
    m = s.match(/^~?([\d\s]*[\d][.,]?\d*)\s*([a-zа-яё]{0,3})\b/i);
    if (m) {
      const n = parseFloat(m[1].replace(/\s/g, '').replace(',', '.')), u = m[2].toLowerCase();
      if (!isNaN(n)) {
        if (UNIT[u]) return { t: 0, v: n * UNIT[u] };
        if (/^(ч|h)$/.test(u)) return { t: 0, v: n * 3600 };
        if (/^(мин|min|м)$/.test(u)) return { t: 0, v: n * 60 };
        if (/^(д|d|дн)$/.test(u)) return { t: 0, v: n * 86400 };
        return { t: 0, v: n };
      }
    }
    return { t: 1, v: s.toLowerCase() };
  }
  const cmpVal = (a, b) => a.t !== b.t ? a.t - b.t : a.t === 1 ? ncmp(a.v, b.v) : a.v - b.v;
  function tableKey(tb) {
    const dlg = tb.closest('.dlg, .setpane, fieldset');
    const title = dlg ? ((dlg.querySelector('.dlgtitle, legend') || {}).textContent || dlg.id || '') : '';
    return 'tbl:' + title.replace(/—.*$/, '').trim().slice(0, 40) + '|' + [...headRow(tb).children].map(c => c.textContent.trim()).join(',').slice(0, 80);
  }
  const headRow = tb => { const r = tb.querySelector('tr'); return r && r.querySelector('th') && !r.querySelector('td') ? r : null; };
  const bodyRows = tb => [...tb.querySelectorAll('tr')].filter(r => r !== headRow(tb) && r.closest('table') === tb);
  function sortTable(tb, col, desc) {
    const rows = bodyRows(tb); if (rows.length < 2) return;
    const parent = rows[0].parentNode, anchor = rows[rows.length - 1].nextSibling;
    const keyed = rows.map((r, i) => ({ r, i, v: val((r.children[col] || {}).textContent) }));
    keyed.sort((a, b) => (desc ? -1 : 1) * cmpVal(a.v, b.v) || a.i - b.i);
    keyed.forEach(({ r }) => parent.insertBefore(r, anchor));
  }
  function makeSortable(tb) {
    if (tb.dataset.sortable || tb.classList.contains('permt') || tb.classList.contains('nosort')) return;
    const hr = headRow(tb); if (!hr) return;
    if (bodyRows(tb).length < 2) return; // нечего сортировать
    tb.dataset.sortable = '1';
    const key = tableKey(tb), ths = [...hr.children];
    const paint = (col, desc) => ths.forEach((th, i) => { th.classList.toggle('sorted', i === col); th.dataset.dir = desc ? '▼' : '▲'; });
    ths.forEach((th, i) => {
      if (!th.textContent.trim()) return;
      th.classList.add('sortable'); th.title = th.title || 'Сортировать';
      th.onclick = () => {
        const cur = sortGet(key, ''), [c, d] = cur ? cur.split(':') : ['-1', ''];
        const desc = +c === i ? d !== '1' : false;
        sortTable(tb, i, desc); paint(i, desc); sortSet(key, i + ':' + (desc ? 1 : 0)).catch(() => { });
      };
    });
    const saved = sortGet(key, '');
    if (saved) { const [c, d] = saved.split(':'); if (ths[+c]) { sortTable(tb, +c, d === '1'); paint(+c, d === '1'); } }
  }
  const scan = root => { if (root.querySelectorAll) root.querySelectorAll('table.p14t').forEach(t => { try { makeSortable(t); } catch { } }); };
  let pend = null;
  new MutationObserver(() => { if (pend) return; pend = requestAnimationFrame(() => { pend = null; document.querySelectorAll('.modal.show, #settings, .setpane').forEach(scan); }); })
    .observe(document.body, { childList: true, subtree: true });

  // ============ 2. инструменты слева: по группам / по названию / частые сверху ============
  if (typeof renderToolsTree === 'function') {
    const _rt = renderToolsTree;
    renderToolsTree = function () {
      const r = _rt.apply(this, arguments);
      try {
        const box = document.getElementById('toolsTree'); if (!box) return r;
        const m = sortGet('tools', 'group'), use = set().toolUse || {};
        if (!document.getElementById('toolSort')) box.before(h('div', { id: 'toolSort', class: 'panesort' }, sortSel('tools', [['group', 'По группам'], ['name', 'По названию'], ['freq', 'Частые сверху']], 'group', () => renderToolsTree())));
        const items = [...box.querySelectorAll('.titem')];
        items.forEach(it => it.addEventListener('click', () => { const k = it.textContent.trim(); const u = { ...(set().toolUse || {}) }; u[k] = (u[k] || 0) + 1; saveSettings({ toolUse: u }).catch(() => { }); }));
        if (m === 'name') { box.querySelectorAll('.tgroup').forEach(g => g.remove()); const seen = new Set(); items.sort((a, b) => ncmp(a.textContent, b.textContent)).forEach(it => { const k = it.textContent.trim(); if (seen.has(k)) it.remove(); else { seen.add(k); box.append(it); } }); }
        else if (m === 'freq') {
          const top = items.filter(it => use[it.textContent.trim()]).sort((a, b) => use[b.textContent.trim()] - use[a.textContent.trim()]).slice(0, 10);
          if (top.length) { const g = h('div', { class: 'tgroup' }, '⭐ Частые'); box.prepend(g); let at = g; top.forEach(it => { at.after(it); at = it; }); }
        }
        if (window.i18nApply) i18nApply(box.parentElement);
      } catch (e) { console.error(e); }
      return r;
    };
    try { renderToolsTree(); } catch { }
  }

  // ============ 3. команды (макросы): как добавлены / по названию / частые ============
  if (typeof renderMacros === 'function') {
    const _rm = renderMacros;
    renderMacros = function () {
      const r = _rm.apply(this, arguments);
      try {
        const box = document.getElementById('macroList'); if (!box) return r;
        if (!document.getElementById('macroSort')) box.before(h('div', { id: 'macroSort', class: 'panesort' }, sortSel('macros', [['added', 'Как добавлены'], ['name', 'По названию'], ['freq', 'Частые сверху']], 'added', () => renderMacros())));
        const m = sortGet('macros', 'added'), use = set().macroUse || {}, rows = [...box.querySelectorAll('.macro')];
        const nm = el => (el.querySelector('.mn') || {}).textContent || '';
        if (m === 'name') rows.sort((a, b) => ncmp(nm(a), nm(b))).forEach(x => box.append(x));
        if (m === 'freq') rows.sort((a, b) => (use[nm(b)] || 0) - (use[nm(a)] || 0)).forEach(x => box.append(x));
      } catch (e) { console.error(e); }
      return r;
    };
    if (typeof runMacro === 'function') { const _run = runMacro; runMacro = function (m) { try { const u = { ...(set().macroUse || {}) }; u[m.name] = (u[m.name] || 0) + 1; saveSettings({ macroUse: u }).catch(() => { }); } catch { } return _run.apply(this, arguments); }; }
    const later = () => { if (typeof S === 'undefined' || !S || !S.sessions) return setTimeout(later, 300); try { renderMacros(); } catch { } };
    later();
  }

  // ============ 4. вкладки: правый клик → упорядочить ============
  const orderTabs = how => {
    const list = document.getElementById('tabList'); if (!list) return;
    const els = [...list.querySelectorAll('.tab[data-id]')].filter(el => !el.classList.contains('home'));
    const info = el => { const t = tabs.get(el.dataset.id) || {}; return { el, pin: !!t.pinned, name: (el.querySelector('.tn') || {}).textContent || '', srv: (t.session && (t.session.host || t.session.name)) || t.title || '', kind: t.kind || '' }; };
    const arr = els.map(info);
    arr.sort((a, b) => (b.pin - a.pin) || (how === 'server' ? ncmp(a.srv, b.srv) || ncmp(a.name, b.name) : how === 'kind' ? ncmp(a.kind, b.kind) || ncmp(a.name, b.name) : ncmp(a.name, b.name)));
    arr.forEach(x => list.append(x.el));
    const plus = list.querySelector('.tabadd, #tabNew'); if (plus) list.append(plus);
    if (typeof renumberTabs === 'function') renumberTabs();
    toast('Вкладки упорядочены');
  };
  if (window.X14 && X14.tabItems) {
    const _ti = X14.tabItems;
    X14.tabItems = (t, el) => [..._ti(t, el), { label: '🔤 Упорядочить вкладки по имени', fn: () => orderTabs('name') }, { label: '🖥 Упорядочить вкладки по серверу', fn: () => orderTabs('server') }, { label: '🗂 Упорядочить вкладки по типу', fn: () => orderTabs('kind') }];
  }

  // ============ 5. главный экран: недавние / частые ============
  if (typeof renderRecent === 'function') {
    const _rr = renderRecent;
    renderRecent = function () {
      const r = _rr.apply(this, arguments);
      try {
        const title = document.getElementById('recentTitle');
        if (!title || (($('#homeFind') || {}).value || '').trim()) return r;
        if (!title.querySelector('.sortbox')) title.append(sortSel('home', [['recent', 'Недавние'], ['freq', 'Частые']], 'recent', () => renderRecent(), 'right'));
      } catch (e) { console.error(e); }
      return r;
    };
    const later = () => { if (typeof S === 'undefined' || !S || !S.sessions) return setTimeout(later, 300); try { renderRecent(); } catch { } };
    later();
  }

  // ============ 6. достижения: полученные сверху / по дате ============
  if (typeof openAchievements === 'function') {
    const _oa = openAchievements;
    openAchievements = function () {
      const r = _oa.apply(this, arguments);
      try {
        const grid = document.querySelector('.modal.show .achgrid'); if (!grid) return r;
        const got = set().achievements || {}, ids = ACH.map(a => a[0]);
        const cards = [...grid.children].map((el, i) => ({ el, id: ids[i], at: got[ids[i]] || 0, i }));
        const apply = () => {
          const m = sortGet('ach', 'got');
          const arr = cards.slice().sort((a, b) => m === 'date' ? (b.at - a.at) || a.i - b.i : m === 'locked' ? ((a.at ? 1 : 0) - (b.at ? 1 : 0)) || a.i - b.i : m === 'list' ? a.i - b.i : ((b.at ? 1 : 0) - (a.at ? 1 : 0)) || a.i - b.i);
          arr.forEach(x => grid.append(x.el));
        };
        grid.before(h('div', { class: 'sortrow' }, h('span', { class: 'grow' }), sortSel('ach', [['got', 'Полученные сверху'], ['date', 'Последние полученные'], ['locked', 'Неполученные сверху'], ['list', 'По порядку']], 'got', apply, 'right')));
        apply();
        if (window.i18nApply) i18nApply(grid.parentElement);
      } catch (e) { console.error(e); }
      return r;
    };
  }

  // ============ 7. «Что нового»: новые / старые, фильтр по меткам ============
  if (typeof renderNews === 'function') {
    const _rn = renderNews;
    renderNews = function () {
      const r = _rn.apply(this, arguments);
      try {
        const box = document.getElementById('newsBox'); if (!box) return r;
        let bar = document.getElementById('newsSort');
        if (!bar) {
          bar = h('div', { id: 'newsSort', class: 'sortrow' });
          const flt = sortGet('newsflt', 'all');
          const chips = h('div', { class: 'chips' }, ...[['all', 'Всё'], ['new', 'Новое'], ['imp', 'Улучшено'], ['fix', 'Исправлено']].map(([k, l]) => h('button', { type: 'button', class: 'chip' + (flt === k ? ' sel' : ''), onclick: async e => { await sortSet('newsflt', k); chips.querySelectorAll('.chip').forEach(c => c.classList.toggle('sel', c === e.currentTarget)); renderNews(); } }, l)));
          bar.append(chips, sortSel('news', [['new', 'Сначала новые'], ['old', 'Сначала старые']], 'new', () => renderNews(), 'right'));
          box.before(bar);
        }
        const f = sortGet('newsflt', 'all');
        if (f !== 'all') {
          const lbl = (CHANGELOG_TAGS[f] || {}).label;
          box.querySelectorAll('.news').forEach(n => { let any = false; n.querySelectorAll('li').forEach(li => { const ok = !lbl || (li.querySelector('.ctag') || {}).textContent === lbl; li.hidden = !ok; any = any || ok; }); n.hidden = !any; });
        }
        if (sortGet('news', 'new') === 'old') [...box.children].reverse().forEach(x => box.append(x));
        if (window.i18nApply) i18nApply(bar);
      } catch (e) { console.error(e); }
      return r;
    };
  }
})();
