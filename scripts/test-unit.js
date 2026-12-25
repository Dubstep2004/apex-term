// Автотесты APEX Term без окна (node scripts/test-unit.js). Запускаются в GitHub Actions перед сборкой.
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..');
let ok = 0, fail = 0;
const test = (name, fn) => { try { fn(); ok++; console.log('  ✔ ' + name); } catch (e) { fail++; console.log('  ✘ ' + name + '\n      ' + e.message); } };

console.log('lib15 — ошибки, подсветка, двойной клик, уровни, ОС');
const L = require(path.join(root, 'src/lib15.js'));
test('обновления 1.5.17: сравнение версий и зеркало только с контрольной суммой', () => {
  const src = fs.readFileSync(path.join(root, 'main16.js'), 'utf8');
  const cmp = eval('(' + src.match(/const cmpVer = (\(a, b\) => \{[\s\S]*?return 0; \})/)[1] + ')');
  assert(cmp('1.5.17', '1.5.9') === 1 && cmp('1.5.9', '1.5.17') === -1 && cmp('1.5.16', '1.5.16') === 0);
  const m14 = fs.readFileSync(path.join(root, 'main14.js'), 'utf8');
  assert(/useMirrors = [^\n]*meta\.digest && \/\^sha256:\//.test(m14), 'зеркало без контрольной суммы запрещено');
  assert(/'MZ'/.test(m14), 'проверка, что это программа Windows');
});
test('сейф без пароля: ключ не уходит в окно и в экспорт', () => { const m = fs.readFileSync(path.join(root, 'main.js'), 'utf8'); assert(/PRIVATE_SETTINGS = \[[^\]]*'autoVault'/.test(m)); assert(/const \{ hello, syncPw, autoVault,/.test(m)); assert(/delete store\.settings\.autoVault; masterKey = null/.test(m)); });
test('1.5.42: подсказка диска — только настоящие диски, служебное одной строкой', () => {
  const src = fs.readFileSync(path.join(root, 'src/renderer.js'), 'utf8');
  const fn = new Function(src.match(/function diskTip[\s\S]*?\r?\n}\r?\n/)[0] + 'return diskTip;')();
  const out = fn('Filesystem Size Used Avail Use% Mounted on\ntmpfs 197M 1.3M 196M 1% /run\n/dev/vda2 30G 5.6G 23G 20% /\ntmpfs 984M 0 984M 0% /dev/shm\noverlay 30G 5.6G 23G 20% /var/lib/docker/rootfs/overlayfs/abc\n/dev/sdb1 100G 95G 5G 95% /mnt/b');
  assert(/^Диски сервера:/.test(out) && /20%/.test(out) && /⚠ мало места/.test(out));
  assert(!/tmpfs\s+197M|overlayfs/.test(out), 'служебное не скрыто');
  assert(/Скрыто: 2 служебных \(tmpfs\) · 1 слой Docker/.test(out));
});
test('1.5.42: подсветка ошибок — красное, жёлтое и исключения', () => {
  const src = fs.readFileSync(path.join(root, 'src/f22.js'), 'utf8');
  const RED = eval(src.match(/const RED = (\/.*\/i);/)[1]), YEL = eval(src.match(/const YEL = (\/.*\/i);/)[1]), NOT = eval(src.match(/const NOT = (\/.*\/i);/)[1]);
  for (const l of ['E: Unable to locate package foo', 'Permission denied (publickey).', 'Traceback (most recent call last):', 'bash: htop: command not found', 'npm ERR! failed']) assert(RED.test(l) && !NOT.test(l), l);
  for (const l of ['W: Some index files failed', 'npm WARN deprecated x']) assert(YEL.test(l), l);
  for (const l of ['0 errors, 0 warnings', 'build finished with no errors']) assert(NOT.test(l), l);
  assert(!RED.test('Reading package lists... Done') && !YEL.test('total 48'));
});
test('фоны: шифрование .apexbg — расшифровка и защита от подмены', () => {
  const Module = require('module'); const orig = Module._load;
  Module._load = function (req) { if (req === 'electron') return {}; return orig.apply(this, arguments); };
  let m; try { m = require(path.join(root, 'main18.js'))._test; } finally { Module._load = orig; }
  const key = require('crypto').randomBytes(32), data = Buffer.from('APEX фон 4K');
  const box = m.seal(key, data);
  assert(box.subarray(0, 4).toString() === 'APXB' && !box.includes(data), 'нет заголовка или видно содержимое');
  assert(m.open(key, box).equals(data), 'не расшифровалось');
  const bad = Buffer.from(box); bad[bad.length - 1] ^= 1;
  assert.throws(() => m.open(key, bad)); assert.throws(() => m.open(require('crypto').randomBytes(32), box));
});
test('фоны: у каждого из 50 фонов есть картинки 4K, 1080p, 720p и миниатюра', () => { for (let i = 1; i <= 50; i++) { const n = String(i).padStart(2, '0'); for (const p of [`src/bg/${n}.webp`, `src/bg/1080/${n}.webp`, `src/bg/720/${n}.webp`, `src/bg/t/${n}.webp`]) assert(fs.existsSync(path.join(root, p)), p); } });
test('объяснение: command not found', () => assert.strictEqual(L.explainError('bash: htop: command not found').title, 'Команда не найдена'));
test('объяснение: нет места', () => assert.strictEqual(L.explainError('write error: No space left on device').title, 'Закончилось место на диске'));
test('объяснение: ключ SSH важнее «нет прав»', () => assert.strictEqual(L.explainError('Permission denied (publickey).').title, 'Сервер не принял ключ'));
test('объяснение: apt без root → нужны права root', () => assert.strictEqual(L.explainError('E: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?').title, 'Нужны права root'));
test('объяснение: обычный текст — без подсказки', () => assert.strictEqual(L.explainError('all good, 3 packages upgraded'), null));
test('объяснение: слово killed внутри строки не считается', () => assert.strictEqual(L.explainError('process was not killed by user'), null));
test('подсветка: IP и путь', () => { const s = L.colorize('ping 8.8.8.8 /etc/hosts'); assert(s.includes('\x1b[35m8.8.8.8')); assert(s.includes('\x1b[34m/etc/hosts')); });
test('подсветка: уже цветной текст не трогаем', () => { const st = {}; assert.strictEqual(L.colorize('\x1b[32m1.2.3.4\x1b[0m', {}, st), '\x1b[32m1.2.3.4\x1b[0m'); });
test('подсветка: escape-коды целы', () => { const s = L.colorize('\x1b]0;title 1.2.3.4\x07 ok'); assert(s.startsWith('\x1b]0;title 1.2.3.4\x07')); });
test('подсветка: URL не превращается в путь', () => assert(!L.colorize('see http://x.com/etc/a').includes('\x1b[34m')));
test('двойной клик: user@IP:порт', () => assert.deepStrictEqual(L.tokenAt('ssh root@10.0.0.5:22, ok', 8), { start: 4, text: 'root@10.0.0.5:22' }));
test('двойной клик: путь без точки в конце', () => assert.strictEqual(L.tokenAt('see /var/log/syslog.', 8).text, '/var/log/syslog'));
test('уровни: 0 опыта — 1 уровень', () => assert.strictEqual(L.levelOf(0).level, 1));
test('уровни: границы 100/300/600', () => { assert.strictEqual(L.levelOf(99).level, 1); assert.strictEqual(L.levelOf(100).level, 2); assert.strictEqual(L.levelOf(300).level, 3); assert.strictEqual(L.levelOf(600).level, 4); });
test('ОС: Ubuntu', () => assert.strictEqual(L.parseOsRelease('ID=ubuntu\nPRETTY_NAME="Ubuntu 24.04 LTS"').id, 'ubuntu'));
test('ОС: похожая на Debian', () => assert.strictEqual(L.parseOsRelease('ID=pop\nID_LIKE="ubuntu debian"').id, 'ubuntu'));
test('ОС: пусто', () => assert.strictEqual(L.parseOsRelease(''), null));

console.log('main15 — коды 2FA и отчёт');
const M = require(path.join(root, 'main15.js'));
// RFC 6238, секрет "12345678901234567890" (SHA1), 8 цифр
const rfc = Buffer.from('12345678901234567890');
test('TOTP RFC 6238: 59 с', () => assert.strictEqual(M.totp(rfc, { now: 59000, digits: 8 }).code, '94287082'));
test('TOTP RFC 6238: 1111111109', () => assert.strictEqual(M.totp(rfc, { now: 1111111109000, digits: 8 }).code, '07081804'));
test('TOTP RFC 6238: 2000000000', () => assert.strictEqual(M.totp(rfc, { now: 2000000000000, digits: 8 }).code, '69279037'));
test('base32: JBSWY3DPEHPK3PXP', () => assert.strictEqual(M.base32Decode('JBSW Y3DP EHPK 3PXP').toString('hex'), '48656c6c6f21deadbeef'));
test('base32: ошибка на неверных буквах', () => assert.throws(() => M.base32Decode('abc1')));
test('otpauth-ссылка', () => { const o = M.parseOtp('otpauth://totp/X?secret=JBSWY3DPEHPK3PXP&digits=8&period=60'); assert.strictEqual(o.digits, 8); assert.strictEqual(o.step, 60); });
test('отчёт: IP, почта, пароль и путь пользователя убираются', () => { const s = M.scrub('host 10.1.2.3 mail a@b.ru password=qwe C:\\Users\\Vasya\\x /home/ivan/y'); assert(!/10\.1\.2\.3|a@b\.ru|qwe|Vasya|ivan/.test(s), s); });


console.log('Приветствие при подключении');
{
  const src = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
  const i = src.indexOf('function welcomeBanner'), j = src.indexOf('function sshConfig');
  const app = { getVersion: () => '9.9.9' }, store = { sessions: [] }, hostKeyState = new Map([['t', 'known']]);
  const welcomeBanner = eval('(' + src.slice(i, j).trim().replace(/;\s*$/, '') + ')');
  const plain = t => t.replace(/\x1b\[[0-9;]*m/g, '');
  test('рамка: все строки одной ширины', () => { const ls = plain(welcomeBanner({ user: 'root', host: '1.2.3.4', port: 22 }, { cols: 120 }, null, 't')).split('\r\n').filter(Boolean); const w = new Set(ls.map(l => [...l].length)); assert.strictEqual(w.size, 1, [...w].join(',')); });
  test('узкое окно: без рамки', () => assert(!plain(welcomeBanner({ user: 'root', host: '1.2.3.4' }, { cols: 50 }, null, 't')).includes('┌')));
  test('режим скрытия: IP не показывается', () => assert(!welcomeBanner({ user: 'root', host: '1.2.3.4', name: 'Германия' }, { privacy: true }, null, 't').includes('1.2.3.4')));
}

console.log('Перевод и история версий');
{
  global.window = {}; global.localStorage = { getItem: () => 'ru' }; global.document = { documentElement: {}, addEventListener() { }, querySelectorAll: () => [], readyState: 'loading' };
  const src = fs.readFileSync(path.join(root, 'src/i18n.js'), 'utf8');
  test('словарь: нет пустых переводов', () => { for (const m of src.matchAll(/"([^"]+)":\s*""/g)) throw new Error('пустой перевод: ' + m[1]); });
  require(path.join(root, 'src/changelog.js'));
  const CL = global.window.CHANGELOG;
  const pkg = require(path.join(root, 'package.json'));
  test('история версий: первая запись = версия в package.json', () => assert.strictEqual(CL[0].v, pkg.version));
  test('история версий: метки только new/imp/fix/sec', () => { for (const r of CL) for (const [t] of r.items) assert(['new', 'imp', 'fix', 'sec'].includes(t), r.v + ': ' + t); });
}

console.log('Окно программы');
{
  const files = ['renderer.js', 'settings-ui.js', 'tools-ui.js', 'f14-server.js', 'f14-core.js', 'f15-term.js', 'f15-ui.js', 'f15-vps.js', 'f15-fun.js', 'f19-bg.js', 'f20-anim.js', 'f21.js', 'f22.js', 'f23-sort.js', 'f24-sort2.js', 'f25-migrate.js'].map(f => path.join(root, 'src', f));
  test('скрипты окна: нет повторных объявлений (иначе окно не запустится)', () => {
    const seen = {};
    for (const f of files) { const s = fs.readFileSync(f, 'utf8'); for (const m of s.matchAll(/^(?:(?:async\s+)?function\s*\*?\s*([\w$]+)|(?:const|let|class)\s+([\w$]+))/gm)) (seen[m[1] || m[2]] = seen[m[1] || m[2]] || []).push((m[1] ? 'fn ' : 'lex ') + path.basename(f)); }
    const bad = Object.entries(seen).filter(([, l]) => l.length > 1 && l.some(x => x.startsWith('lex')));
    assert(!bad.length, bad.map(([n, l]) => n + ': ' + l.join(', ')).join('; '));
  });
  test('стили: все переменные var(--…) объявлены', () => {
    const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8') + fs.readFileSync(path.join(root, 'src/themes.js'), 'utf8') + files.map(f => fs.readFileSync(f, 'utf8')).join('');
    const defined = new Set([...css.matchAll(/(--[\w-]+)\s*:/g), ...css.matchAll(/setProperty\(['"](--[\w-]+)/g)].map(m => m[1]));
    const used = new Set([...fs.readFileSync(path.join(root, 'src/style.css'), 'utf8').matchAll(/var\((--[\w-]+)\s*\)/g)].map(m => m[1]));
    const miss = [...used].filter(v => !defined.has(v));
    assert(!miss.length, 'не объявлены: ' + miss.join(', '));
  });
  test('index.html: все скрипты есть на диске', () => { const h = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8'); for (const m of h.matchAll(/<script src="([^"]+)"/g)) assert(fs.existsSync(path.join(root, 'src', m[1])), m[1]); });
  for (const f of [...files, path.join(root, 'src/lib15.js'), path.join(root, 'main.js'), path.join(root, 'main14.js'), path.join(root, 'main15.js'), path.join(root, 'main16.js'), path.join(root, 'main18.js'), path.join(root, 'main19.js'), path.join(root, 'preload.js')])
    test('синтаксис: ' + path.basename(f), () => { new (require('vm').Script)(fs.readFileSync(f, 'utf8'), { filename: f }); });
}

console.log(`\nИтог: ${ok} пройдено, ${fail} с ошибкой`);
process.exit(fail ? 1 : 0);
