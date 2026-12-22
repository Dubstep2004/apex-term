// ================= 1.5.34: АНИМАЦИИ ВЕЗДЕ =================
// Всё выключается одной галочкой: Настройки → Вид → «Плавные анимации окон и вкладок» (body.noanim).
(() => {
  const animOn = () => !document.body.classList.contains('noanim');
  const once = (el, cls, ms = 700) => { if (!el || !animOn()) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); clearTimeout(el['_t' + cls]); el['_t' + cls] = setTimeout(() => el.classList.remove(cls), ms); };

  // ---- 1. вкладки: закрытая плавно сжимается ----
  const tabList = document.getElementById('tabList');
  if (tabList) new MutationObserver(ms => {
    if (!animOn()) return;
    for (const m of ms) for (const n of m.removedNodes) {
      if (!(n instanceof HTMLElement) || !n.classList.contains('tab') || n.classList.contains('tabghost') || n.isConnected) continue;
      if (!m.target.isConnected) continue;
      const w = n.getBoundingClientRect().width || n.offsetWidth || 120;
      const g = n.cloneNode(true); g.classList.add('tabghost'); g.classList.remove('active'); g.style.width = w + 'px';
      const next = m.nextSibling && m.nextSibling.parentNode === m.target ? m.nextSibling : null;
      m.target.insertBefore(g, next);
      requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add('go')));
      setTimeout(() => g.remove(), 260);
    }
  }).observe(tabList, { childList: true });

  // ---- 3. подключение: вспышка при входе, «тряска» при ошибке ----
  if (typeof setStatus === 'function') {
    const _setStatus = setStatus;
    setStatus = function (t, st) {
      const prev = t && t.status;
      const r = _setStatus.apply(this, arguments);
      if (t && t.tabEl && prev !== st) {
        if (st === 'on') once(t.tabEl, 'tabok', 900);
        if (st === 'off' && prev === 'wait') once(t.tabEl, 'tabbad', 700);
        const sid = t.session && t.session.id;
        const n = sid && document.querySelector(`#tree .node[data-sid="${sid}"]`);
        if (n && st === 'on') once(n, 'nodeok', 1000);
        if (n && st === 'off' && prev === 'wait') once(n, 'tabbad', 700);
      }
      return r;
    };
  }

  // ---- 2. дерево: папка раскрывается плавно ----
  if (typeof toggleFolder === 'function') {
    const _toggle = toggleFolder;
    toggleFolder = async function (f) {
      const opening = isCollapsed(f);
      const pad = n => parseFloat(n.style.paddingLeft) || 0;
      if (!opening && animOn()) {
        // сворачивание: вложенные строки уезжают
        const fn = [...document.querySelectorAll('#tree .node')].find(n => n.dataset.folder === f);
        if (fn) { const p0 = pad(fn); let n = fn.nextElementSibling; while (n && n.classList.contains('node') && pad(n) > p0) { n.classList.add('tout'); n = n.nextElementSibling; } await new Promise(r => setTimeout(r, 130)); }
      }
      const r = await _toggle.apply(this, arguments);
      if (opening && animOn()) {
        const fn = [...document.querySelectorAll('#tree .node')].find(n => n.dataset.folder === f);
        if (fn) { const p0 = pad(fn); let n = fn.nextElementSibling, i = 0; while (n && n.classList.contains('node') && pad(n) > p0) { n.style.animationDelay = Math.min(i++, 12) * 22 + 'ms'; n.classList.add('tin'); n = n.nextElementSibling; } }
      }
      return r;
    };
  }

  // ---- 4. мониторинг: числа меняются плавно ----
  if (typeof setSt === 'function') {
    const _setSt = setSt;
    const NUM = /\d+(?:[.,]\d+)?/g;
    const TWEEN = new Set(['#stCpu', '#stMem', '#stUp', '#stDown', '#stDisk', '#stUptime']); // хост и пользователя не «прокручиваем»
    setSt = function (sel, v) {
      const b = document.querySelector(sel + ' b');
      if (!b || !animOn() || !TWEEN.has(sel)) { if (b) { cancelAnimationFrame(b._raf); delete b.dataset.v; } return _setSt(sel, v); }
      const from = b.dataset.v != null ? b.dataset.v : b.textContent, to = String(v);
      b.dataset.v = to;
      cancelAnimationFrame(b._raf);
      const fa = from.match(NUM), ta = to.match(NUM);
      if (!fa || !ta || fa.length !== ta.length || from.replace(NUM, '#') !== to.replace(NUM, '#') || from === to) return _setSt(sel, v);
      const parts = to.split(NUM), dec = ta.map(x => (x.split(/[.,]/)[1] || '').length), sep = ta.map(x => x.includes(',') ? ',' : '.');
      const a = fa.map(x => parseFloat(x.replace(',', '.'))), z = ta.map(x => parseFloat(x.replace(',', '.')));
      const t0 = performance.now(), D = 450;
      const step = now => {
        const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
        let s = parts[0];
        for (let i = 0; i < z.length; i++) s += (a[i] + (z[i] - a[i]) * e).toFixed(dec[i]).replace('.', sep[i]) + parts[i + 1];
        b.textContent = k < 1 ? s : to;
        if (k < 1) b._raf = requestAnimationFrame(step);
      };
      b._raf = requestAnimationFrame(step);
    };
  }

  // ---- 5. файлы (SFTP): строки появляются по очереди, новые файлы подсвечиваются, перелив при передаче ----
  const sftpBox = () => document.getElementById('sftpList');
  let busyN = 0;
  const busy = on => { busyN = Math.max(0, busyN + (on ? 1 : -1)); const p = sftpBox() && sftpBox().parentElement; if (p) p.classList.toggle('sftpbusy', busyN > 0); };
  if (typeof sftpLoad === 'function') {
    const _load = sftpLoad;
    sftpLoad = async function (t, dir) {
      const oldPath = t && t.sftpPath, oldNames = new Set(((t && t.sftpItems) || []).map(x => x.name));
      busy(true);
      try { return await _load.apply(this, arguments); }
      finally {
        busy(false);
        if (animOn() && t && t.sftpItems && sftpBox()) {
          const same = oldPath && oldPath === t.sftpPath;
          const rows = [...sftpBox().querySelectorAll('.frow')];
          if (!same) rows.slice(0, 30).forEach((r, i) => { r.style.animationDelay = i * 14 + 'ms'; r.classList.add('rin'); });
          else rows.forEach(r => { const nm = r.dataset.name || (r.querySelector('.fn, .nm') || r).textContent.trim(); if (nm && !oldNames.has(nm) && t.sftpItems.some(x => x.name === nm)) once(r, 'fnew', 1600); });
        }
      }
    };
  }
  if (typeof sftpDownload === 'function') { const _dl = sftpDownload; sftpDownload = async function () { busy(true); try { return await _dl.apply(this, arguments); } finally { busy(false); } }; }
  const sl = sftpBox();
  if (sl) sl.addEventListener('drop', () => { busy(true); setTimeout(() => busy(false), 1500); }, true);

  // ---- 7. сейф и блокировка: замок ----
  const lock = document.getElementById('lock');
  if (lock) new MutationObserver(() => { if (lock.classList.contains('show')) once(lock.querySelector('.ico-lock'), 'lockin', 800); }).observe(lock, { attributes: true, attributeFilter: ['class'] });
  const lockErr = document.getElementById('lockErr');
  if (lockErr) new MutationObserver(() => { if (lockErr.textContent.trim() && !/Провер/.test(lockErr.textContent)) once(document.getElementById('lockInput'), 'shake', 600); }).observe(lockErr, { childList: true, characterData: true, subtree: true });
  // ошибка пароля в окне сейфа — поле «трясётся» (без слежки за всем окном: смотрим только после Enter/клика в окне с паролем)
  const vaultCheck = e => {
    const box = e.target && e.target.closest && e.target.closest('.modal, .dlg, #dlgTool');
    const err = box && box.querySelector('.vaulterr'); if (!err) return;
    const before = err.textContent; let n = 0;
    const tick = () => { if (++n > 20) return; const t = err.textContent; if (t !== before && /невер|ошиб|не подход|не совпад/i.test(t)) once(box.querySelector('.vaultpw'), 'shake', 600); else setTimeout(tick, 120); };
    setTimeout(tick, 80);
  };
  document.addEventListener('click', vaultCheck, true);
  document.addEventListener('keydown', e => { if (e.key === 'Enter') vaultCheck(e); }, true);

  // ---- 9. подсказка мониторинга всплывает мягко ----
  const tip = document.getElementById('sttip');
  if (tip) new MutationObserver(() => { if (!tip.hidden) once(tip, 'tipin', 300); }).observe(tip, { attributes: true, attributeFilter: ['hidden'] });
})();
