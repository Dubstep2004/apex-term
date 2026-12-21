// Русский веб-установщик: подменяет шаблон загрузки electron-builder своим (build/nsis/webPackage.nsh)
// — русские надписи, «скачано N из M, скорость, осталось N мин», докачка после обрыва.
const fs = require('fs'), path = require('path');
const dst = path.join(__dirname, '..', 'node_modules', 'app-builder-lib', 'templates', 'nsis', 'include', 'webPackage.nsh');
const src = path.join(__dirname, '..', 'build', 'nsis', 'webPackage.nsh');
if (!fs.existsSync(dst)) { console.error('Не найден шаблон electron-builder: ' + dst); process.exit(1); }
const orig = fs.readFileSync(dst, 'utf8');
if (!/!macro downloadApplicationFiles/.test(orig) || !/inetc::get/.test(orig)) { console.error('Шаблон electron-builder изменился — проверьте build/nsis/webPackage.nsh'); process.exit(1); }
// NSIS читает шаблоны в UTF-8 только с BOM
fs.writeFileSync(dst, '\ufeff' + fs.readFileSync(src, 'utf8').replace(/^\ufeff/, ''));
console.log('Веб-установщик: русский шаблон загрузки подключён');
