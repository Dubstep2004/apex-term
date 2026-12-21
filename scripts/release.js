// npm run release — проверяет changelog и отправляет коммит в main.
// GitHub Actions сам соберёт установщик и опубликует релиз vX.Y.Z.
const { execSync } = require('child_process');
const fs = require('fs'), vm = require('vm'), path = require('path');
const sh = c => execSync(c, { stdio: 'pipe' }).toString().trim();
const v = require('../package.json').version;
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'changelog.js'), 'utf8'), ctx);
const top = ctx.window.CHANGELOG[0];
if (top.v !== v) { console.error(`✖ Первая версия в src/changelog.js (${top.v}) ≠ package.json (${v})`); process.exit(1); }
if (sh('git status --porcelain')) { console.error('✖ Есть незакоммиченные изменения — сначала git commit'); process.exit(1); }
execSync('git push origin HEAD:main', { stdio: 'inherit' });
console.log(`✔ Отправлено. Релиз v${v} соберётся тут: https://github.com/Dubstep2004/apex-term/actions`);
