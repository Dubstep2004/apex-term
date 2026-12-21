// npm run release — проверяет changelog, создаёт тег vX.Y.Z и отправляет на GitHub.
// Дальше GitHub Actions сам соберёт установщик и опубликует релиз.
const { execSync } = require('child_process');
const fs = require('fs'), vm = require('vm'), path = require('path');
const sh = c => execSync(c, { stdio: 'pipe' }).toString().trim();
const v = require('../package.json').version;
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'changelog.js'), 'utf8'), ctx);
const top = ctx.window.CHANGELOG[0];
if (top.v !== v) { console.error(`✖ Первая версия в src/changelog.js (${top.v}) ≠ package.json (${v})`); process.exit(1); }
if (sh('git status --porcelain')) { console.error('✖ Есть незакоммиченные изменения — сначала git commit'); process.exit(1); }
if (sh('git tag -l v' + v)) { console.error(`✖ Тег v${v} уже есть — подними версию`); process.exit(1); }
execSync(`git tag -a v${v} -m "APEX Term ${v}"`, { stdio: 'inherit' });
execSync('git push origin HEAD --follow-tags', { stdio: 'inherit' });
console.log(`✔ Тег v${v} отправлен. Сборка: https://github.com/Dubstep2004/apex-term/actions`);
