// Генерирует описание релиза для GitHub из src/changelog.js (цветные метки через shields.io)
// Использование: node scripts/release-notes.js [версия] > notes.md
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'changelog.js'), 'utf8'), ctx);
const { CHANGELOG, CHANGELOG_TAGS } = ctx.window;
const pkg = require('../package.json');
const ver = (process.argv[2] || pkg.version).replace(/^v/, '');
const rel = CHANGELOG.find(r => r.v === ver);
if (!rel) { console.error(`В src/changelog.js нет версии ${ver}`); process.exit(1); }

const enc = s => encodeURIComponent(s).replace(/-/g, '--');
const badge = (label, color, style = 'flat-square') => `![${label}](https://img.shields.io/badge/${enc(label)}-${color.replace('#', '')}?style=${style})`;
const counter = (label, n, color) => `<img alt="${label} ${n}" src="https://img.shields.io/badge/${enc(label)}-${n}-${color.replace('#', '')}?style=for-the-badge">`;
const repo = 'Dubstep2004/apex-term';

const out = [];
out.push(`<p align="center"><img src="https://raw.githubusercontent.com/${repo}/main/build/icon.png" width="96"></p>`);
out.push(`<h2 align="center">APEX Term ${ver}${rel.title ? ' — ' + rel.title : ''}</h2>`);
out.push(`<p align="center">${rel.date}</p>\n`);
const order = Object.keys(CHANGELOG_TAGS);
const counts = order.map(t => [t, rel.items.filter(i => i[0] === t).length]).filter(([, n]) => n);
out.push('<p align="center">\n' + counts.map(([t, n]) => counter(CHANGELOG_TAGS[t].label, n, CHANGELOG_TAGS[t].color)).join('\n') + '\n</p>\n');
// картинки к релизу: shots: [['файл в docs/screenshots', 'подпись'], …] — таблица по две в ряд
if (rel.shots && rel.shots.length) {
  const img = ([f, c]) => `<img src="https://raw.githubusercontent.com/${repo}/main/docs/screenshots/${f}" width="430" alt="${c}"><br><b>${c}</b>`;
  const wide = rel.shots.filter(x => x[2] === 'wide'), grid = rel.shots.filter(x => x[2] !== 'wide');
  for (const w of wide) out.push(`<p align="center"><img src="https://raw.githubusercontent.com/${repo}/main/docs/screenshots/${w[0]}" width="720" alt="${w[1]}"><br><b>${w[1]}</b></p>\n`);
  if (grid.length) {
    out.push('<table>');
    for (let i = 0; i < grid.length; i += 2) out.push(`<tr><td align="center" width="50%">${img(grid[i])}</td><td align="center" width="50%">${grid[i + 1] ? img(grid[i + 1]) : ''}</td></tr>`);
    out.push('</table>\n');
  }
}
// разделы как в больших релизах: заголовки, жирные названия, «Проблема / Решение» у исправлений
const KEY = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
const SECTIONS = [['new', '✨ Новые возможности'], ['sec', '🛡️ Безопасность'], ['imp', '⚡ Улучшения'], ['fix', '🐛 Исправленные ошибки']];
const lower = t => /^[A-ZА-ЯЁ][a-zа-яё]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; // «VPN», «RDP» не трогаем
const bullet = ([, text, x = {}]) => {
  if (!x.t) return `- ${text}`;
  let d = x.d || text;
  // «Проверка блокировок: …» — убираем повтор заголовка в начале
  if (!x.d && d.toLowerCase().startsWith(x.t.toLowerCase())) { const cut = d.slice(x.t.length).replace(/^[\s:—–-]+/, ''); if (cut.length > 15) d = cut; }
  return `- **${x.e ? x.e + ' ' : ''}${x.t}:** ${lower(d)}`;
};
let first = true;
for (const [tag, head] of SECTIONS) {
  const list = rel.items.filter(i => i[0] === tag); if (!list.length) continue;
  if (!first) out.push('\n---\n'); first = false;
  out.push(`## ${head}\n`);
  if (tag === 'fix') list.forEach((it, i) => {
    const x = it[2] || {};
    out.push(`### ${KEY[i] || (i + 1) + '.'} ${x.t || it[1]}\n`);
    if (x.p) out.push(`- **Проблема:** ${x.p}`);
    if (x.s) out.push(`- **Решение:** ${x.s}`);
    if (!x.p && !x.s && x.t) out.push(`- ${it[1]}`);
    out.push('');
  });
  else for (const it of list) out.push(bullet(it));
}
out.push('\n---\n');
out.push('## ⬇️ Скачать\n');
out.push(`**APEX-Term-Setup-${ver}.exe** — установщик: выбор папки, ярлыки на рабочем столе и в меню «Пуск», удаление через «Приложения». Обновление ставится поверх, сессии и пароли сохраняются.`);
out.push('');
out.push(`**APEX-Term-Web-Setup-${ver}.exe** — маленький веб-установщик (0,3 МБ): сам скачивает программу с GitHub и показывает, сколько скачано, скорость и сколько осталось. Нужен интернет. Файл \`apex-term-…-x64.zip\` рядом — это сама программа для веб-установщика, качать его вручную не нужно.`);
out.push('\n> Windows может показать окно SmartScreen, потому что у программы нет цифровой подписи: **Подробнее → Выполнить в любом случае**.');
const prev = CHANGELOG[CHANGELOG.indexOf(rel) + 1];
if (prev) out.push(`\n**Все изменения:** https://github.com/${repo}/compare/v${prev.v}...v${ver}`);
// скрытый блок для окна «Доступна новая версия» в программах до 1.5.3 (они читают строки с метками)
out.push('\n<!-- для окна обновления в программе');
for (const t of order) for (const [tt, text] of rel.items) if (tt === t) out.push(`${badge(CHANGELOG_TAGS[t].label, CHANGELOG_TAGS[t].color)} ${text}`);
out.push('-->');
console.log(out.join('\n'));
