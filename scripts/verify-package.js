// Проверка сборки: все локальные модули главного процесса должны попасть в app.asar
const fs = require('fs'), path = require('path');
const asar = require('@electron/asar');
const file = process.argv[2] || 'dist/win-unpacked/resources/app.asar';
const list = new Set(asar.listPackage(file).map(x => x.replace(/\\/g, '/').replace(/^\//, '')));
const need = new Set(['main.js', 'preload.js', 'src/index.html']);
const scan = f => { const s = fs.readFileSync(f, 'utf8'); for (const m of s.matchAll(/require\(['"]\.\/([^'"]+)['"]\)/g)) { const n = m[1].endsWith('.js') ? m[1] : m[1] + '.js'; if (!need.has(n)) { need.add(n); scan(n); } } };
scan('main.js');
for (const m of fs.readFileSync('src/index.html', 'utf8').matchAll(/<script src="([^"]+)"/g)) if (!/^\.\.\//.test(m[1])) need.add('src/' + m[1]);
for (let i = 1; i <= 50; i++) { const n = String(i).padStart(2, '0'); need.add(`src/bg/${n}.webp`); need.add(`src/bg/t/${n}.webp`); need.add(`src/bg/720/${n}.webp`); need.add(`src/bg/1080/${n}.webp`); }
const miss = [...need].filter(n => !list.has(n));
if (miss.length) { console.error('В сборку не попали файлы: ' + miss.join(', ')); process.exit(1); }
console.log('Сборка в порядке: ' + need.size + ' нужных файлов на месте');
