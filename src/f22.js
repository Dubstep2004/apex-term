// APEX Term 1.5.42 — подсветка ошибок в терминале и проверка перед обновлением
'use strict';
(() => {
  const $q = s => document.querySelector(s);
  const on = () => sub('term').errHi !== false;

  // ============ подсветка ошибок и предупреждений ============
  const RED = /\b(errors?|failed|failure|fatal|denied|refused|traceback|exception|panic|segmentation fault|no module named|command not found|no such file or directory|cannot|can't|unable to|permission denied|timed out|critical)\b|^\s*E: |ошибк|не удалось|отказано|не найден/i;
  const YEL = /\bwarn(ing)?s?\b|^\s*W: |\bdeprecated\b|предупрежд/i;
  const NOT = /\b(0|no|zero|without) (errors?|failures?|warnings?)\b|\berrors?=remount|\b(errors?|failures?|warnings?): ?0\b|ignore[_-]?errors?/i;
  const PROMPT = /^\S*[@:]\S*[$#%>]\s|^[$#>]\s|^PS [A-Z]:\\.*>\s?/;

  function setupErr(t) {
    const term = t.term;
    if (!term || t.err) return;
    const st = t.err = { marks: [], last: 0, idx: -1, badge: null };
    const badge = st.badge = h('div', { class: 'errbadge', hidden: true, title: 'F8 — к следующей ошибке, Shift+F8 — к предыдущей' });
    badge.onclick = e => { e.stopPropagation(); jump(t, e.shiftKey ? -1 : 1); };
    t.wrap.append(badge);
    const curAbs = () => { const b = term.buffer.active; return b.baseY + b.cursorY; };
    const scan = () => {
      if (!on()) return;
      const b = term.buffer.active;
      if (b.type === 'alternate') return; // htop, mc, vim — не трогаем
      const end = curAbs();
      if (st.last > end) st.last = b.baseY; // clear / reset стёр историю — заново проверяем видимый экран
      if (end - st.last > 3000) st.last = end - 3000;
      for (let y = st.last; y < end; y++) {
        const line = b.getLine(y); if (!line) continue;
        const txt = line.translateToString(true);
        if (!txt || txt.length < 3 || PROMPT.test(txt) || NOT.test(txt)) continue;
        const kind = RED.test(txt) ? 'err' : YEL.test(txt) ? 'warn' : '';
        if (!kind || st.marks.some(m => m.marker.line === y)) continue;
        const marker = term.registerMarker(y - end);
        if (!marker) continue;
        const deco = term.registerDecoration({ marker, x: 0, width: term.cols, layer: 'bottom', overviewRulerOptions: { color: kind === 'err' ? '#ff4d4d' : '#ffc23d', position: 'right' } });
        if (deco) deco.onRender(el => { el.classList.add('errdeco', kind); el.style.width = '100%'; });
        const m = { marker, deco, kind };
        marker.onDispose(() => { const i = st.marks.indexOf(m); if (i >= 0) st.marks.splice(i, 1); upd(); });
        st.marks.push(m);
      }
      st.last = end;
      upd();
    };
    const upd = () => {
      const e = st.marks.filter(m => m.kind === 'err').length, w = st.marks.length - e;
      badge.hidden = !on() || !(e + w);
      badge.replaceChildren(...[e ? h('span', { class: 'e' }, '✖ ' + e) : null, w ? h('span', { class: 'w' }, '⚠ ' + w) : null].filter(Boolean));
    };
    st.upd = upd; st.scan = scan;
    let tm = null;
    term.onWriteParsed(() => { if (!tm) tm = setTimeout(() => { tm = null; scan(); }, 120); });
    st.clear = () => { for (const m of [...st.marks]) { try { m.deco && m.deco.dispose(); m.marker.dispose(); } catch { } } st.marks = []; st.last = curAbs(); upd(); };
  }
  function jump(t, dir) {
    const st = t && t.err; if (!st || !st.marks.length) return false;
    const list = st.marks.filter(m => !m.marker.isDisposed && m.marker.line >= 0).sort((a, b) => a.marker.line - b.marker.line);
    if (!list.length) return false;
    const b = t.term.buffer.active, top = b.viewportY;
    let pick = dir > 0 ? list.find(m => m.marker.line > top + 1) || list[0] : [...list].reverse().find(m => m.marker.line < top + 1) || list[list.length - 1];
    t.term.scrollToLine(Math.max(0, pick.marker.line - 2));
    const el = pick.deco && pick.deco.element; if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
    return true;
  }
  window.errJump = jump;

  if (typeof openSshTab === 'function') {
    const _o = openSshTab;
    openSshTab = function () { const t = _o.apply(this, arguments); try { if (t && t.term) setupErr(t); } catch (e) { console.error(e); } return t; };
  }
  document.addEventListener('keydown', e => {
    if (e.key !== 'F8' || e.ctrlKey || e.altKey || !on() || $q('.modal.show')) return;
    const t = tabs.get(activeId);
    if (!t || !t.term || !t.err || t.term.buffer.active.type === 'alternate' || !t.err.marks.length) return; // mc: F8 = удалить — пропускаем
    if (jump(t, e.shiftKey ? -1 : 1)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  // выключили в настройках — убрать подсветку сразу
  if (typeof applyUI === 'function') { const _au = applyUI; applyUI = function () { const r = _au.apply(this, arguments); try { for (const t of tabs.values()) if (t.err) { if (!on()) t.err.clear(); else t.err.upd(); } } catch { } return r; }; }
  if (BUILD.terminal) {
    const _bt = BUILD.terminal;
    BUILD.terminal = async function () {
      const a = await _bt.apply(this, arguments);
      a.splice(1, 0, G('🔴 Подсветка ошибок',
        F('check', 'term.errHi', 'Подсвечивать ошибки и предупреждения в выводе'),
        Hint('Красным — строки с error, failed, denied, Traceback, «command not found»; жёлтым — warning. Счётчик в правом верхнем углу терминала, F8 / Shift+F8 — к следующей / предыдущей ошибке. В mc, htop и vim подсветка не работает и F8 не перехватывается.')));
      return a;
    };
  }

  // ============ проверка перед обновлением ============
  if (typeof installUpdate === 'function') {
    const _iu = installUpdate;
    installUpdate = async function () {
      const args = arguments, self = this;
      if (typeof updInfo === 'undefined' || !updInfo || !updInfo.url || !/\/releases\/download\//.test(updInfo.url) || installUpdate.busy || !api.updPrecheck || installUpdate.checking) return _iu.apply(self, args);
      installUpdate.checking = true;
      const list = h('div', { class: 'pcklist' }), foot = h('div', { class: 'dlgfoot' }), note = h('p', { class: 'small dim' });
      const d = h('div', { class: 'modal show', style: 'z-index:89' }, h('div', { class: 'dlg', style: 'width:600px' },
        h('div', { class: 'dlgtitle' }, `🔎 Проверка перед обновлением до ${updInfo.latest}`, h('button', { class: 'x', onclick: () => close() }, '✕')),
        h('div', { class: 'dlgbody' }, list, note), foot));
      const close = () => { d.remove(); installUpdate.checking = false; };
      const go = () => { close(); return _iu.apply(self, args); };
      const ICON = { ok: '✓', warn: '⚠', bad: '✖', run: '⏳' };
      const LBL = ['Место на диске', 'Версия Windows', 'Антивирус', 'Файлы «Открыть на ПК»', 'Права', 'GitHub'];
      const run = async () => {
        list.replaceChildren(...LBL.map(l => h('div', { class: 'pck run' }, h('b', {}, ICON.run), h('span', {}, l + '…'))));
        note.textContent = 'Проверяю, всё ли готово к установке…'; foot.replaceChildren(h('button', { class: 'btn', onclick: close }, 'Позже'));
        const r = await api.updPrecheck({ url: updInfo.url, size: updInfo.size || 0 }).catch(() => null);
        if (!d.isConnected) return;
        if (!r || !r.ok) return go(); // проверка не сработала — не мешаем обновляться
        list.replaceChildren(...r.items.map(it => h('div', { class: 'pck ' + it.st }, h('b', {}, ICON[it.st] || '•'), h('div', {}, h('span', {}, it.text), it.fix ? h('div', { class: 'small dim' }, it.fix) : null))));
        const bad = r.items.filter(i => i.st === 'bad').length, warn = r.items.filter(i => i.st === 'warn').length;
        if (!bad && !warn) { note.textContent = '✓ Всё в порядке — начинаю установку…'; setTimeout(() => { if (d.isConnected) go(); }, 900); return; }
        note.textContent = bad ? `Найдено проблем: ${bad}${warn ? `, предупреждений: ${warn}` : ''}. Лучше исправить до установки.` : `Предупреждений: ${warn}. Установить можно, но лучше проверить.`;
        foot.replaceChildren(h('button', { class: 'btn', onclick: run }, '🔄 Проверить снова'), h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => { clearInterval(cd); close(); } }, 'Позже'),
          h('button', { class: 'btn' + (bad ? '' : ' ok'), onclick: () => { clearInterval(cd); go(); } }, bad ? 'Всё равно установить' : '⬇ Установить'));
        // только предупреждения (например, сторонний антивирус) — не держим обновление, ставим через 10 секунд
        let cd = null;
        if (!bad) {
          let n = 10; const tick = h('p', { class: 'small' }); note.after(tick);
          const upd = () => { tick.textContent = `Установка начнётся сама через ${n} сек.`; };
          upd(); cd = setInterval(() => { if (!d.isConnected) return clearInterval(cd); if (--n <= 0) { clearInterval(cd); go(); } else upd(); }, 1000);
          d.addEventListener('click', e => { if (e.target.closest('.pck, .dlgbody')) { clearInterval(cd); tick.textContent = 'Автоустановка остановлена — выбери кнопку внизу.'; } });
        }
        if (window.i18nApply) i18nApply(d);
      };
      d.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
      document.body.append(d);
      run();
    };
  }
})();
