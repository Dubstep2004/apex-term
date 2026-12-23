// APEX Term 1.5.47 — сортировка в списке сессий слева
'use strict';
(() => {
  const go = () => {
    if (typeof S === 'undefined' || !S || !S.sessions) return setTimeout(go, 200);
    const pane = document.getElementById('pane-sessions'), tree = document.getElementById('tree');
    if (!pane || !tree || document.getElementById('treeSort')) return;
    const bar = h('div', { id: 'treeSort' }, sortSel('tree', TREE_SORTS, 'name', () => renderTree()));
    pane.insertBefore(bar, tree);
    if (window.i18nApply) i18nApply(bar);
    // «Доступные сверху» — пересортировать, когда обновились точки доступности
    if (typeof applyStatusDots === 'function') { const _a = applyStatusDots; let inRe = false, lastKey = '';
      applyStatusDots = function () {
        const r = _a.apply(this, arguments);
        if (!inRe && sortGet('tree', 'name') === 'online' && typeof STATUS !== 'undefined') {
          const key = Object.entries(STATUS).map(([k, v]) => k + (typeof v === 'number' ? 1 : v === false ? 0 : 2)).sort().join();
          if (key !== lastKey) { lastKey = key; inRe = true; try { renderTree(); } finally { inRe = false; } }
        }
        return r;
      }; }
  };
  go();
})();
