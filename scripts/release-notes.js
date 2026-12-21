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
out.push('## 🆕 Что нового\n');
for (const t of order) for (const [tt, text] of rel.items) if (tt === t) out.push(`${badge(CHANGELOG_TAGS[t].label, CHANGELOG_TAGS[t].color)} ${text}  `);
out.push('\n## ⬇️ Скачать\n');
out.push(`**APEX-Term-Setup-${ver}.exe** — установщик: выбор папки, ярлыки на рабочем столе и в меню «Пуск», удаление через «Приложения». Обновление ставится поверх, сессии и пароли сохраняются.`);
out.push('');
out.push(`**APEX-Term-Web-Setup-${ver}.exe** — маленький веб-установщик (0,3 МБ): сам скачивает программу с GitHub и показывает, сколько скачано, скорость и сколько осталось. Нужен интернет. Файл \`apex-term-…-x64.zip\` рядом — это сама программа для веб-установщика, качать его вручную не нужно.`);
out.push('\n> Windows может показать окно SmartScreen, потому что у программы нет цифровой подписи: **Подробнее → Выполнить в любом случае**.');
const prev = CHANGELOG[CHANGELOG.indexOf(rel) + 1];
if (prev) out.push(`\n**Все изменения:** https://github.com/${repo}/compare/v${prev.v}...v${ver}`);
console.log(out.join('\n'));
