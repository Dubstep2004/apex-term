// APEX Term 1.5.26 — подключение через прокси (SOCKS5 или HTTP CONNECT), если сервер не открывается напрямую.
// Без сторонних библиотек: готовый сокет отдаётся ssh2 через cfg.sock.
'use strict';
const net = require('net');

function proxySocket({ type, host, port, user, pass }, dstHost, dstPort, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const sock = net.connect({ host, port: +port || (type === 'http' ? 8080 : 1080) });
    let buf = Buffer.alloc(0), stage = 0, done = false;
    const fail = m => { if (done) return; done = true; try { sock.destroy(); } catch { } reject(new Error('Прокси: ' + m)); };
    const ok = () => { if (done) return; done = true; sock.removeAllListeners('data'); sock.setTimeout(0); resolve(sock); };
    sock.setTimeout(timeout, () => fail('нет ответа за ' + Math.round(timeout / 1000) + ' с'));
    sock.on('error', e => fail(e.code === 'ECONNREFUSED' ? 'прокси-сервер не принимает подключения (проверьте адрес и порт)' : e.message));
    sock.on('close', () => fail('прокси закрыл соединение'));
    const hostBuf = Buffer.from(String(dstHost), 'utf8');
    if (type === 'http') {
      sock.on('connect', () => {
        let req = `CONNECT ${dstHost}:${dstPort} HTTP/1.1\r\nHost: ${dstHost}:${dstPort}\r\n`;
        if (user) req += `Proxy-Authorization: Basic ${Buffer.from(`${user}:${pass || ''}`).toString('base64')}\r\n`;
        sock.write(req + '\r\n');
      });
      sock.on('data', d => {
        buf = Buffer.concat([buf, d]); const end = buf.indexOf('\r\n\r\n'); if (end < 0) { if (buf.length > 16384) fail('непонятный ответ'); return; }
        const line = buf.slice(0, buf.indexOf('\r\n')).toString();
        const code = +(line.split(' ')[1] || 0);
        if (code === 200) { const rest = buf.slice(end + 4); ok(); if (rest.length) sock.unshift(rest); }
        else fail(code === 407 ? 'нужен логин и пароль прокси (или они неверные)' : 'ответ ' + (line || '?'));
      });
      return;
    }
    // SOCKS5
    sock.on('connect', () => sock.write(Buffer.from(user ? [5, 2, 0, 2] : [5, 1, 0])));
    sock.on('data', d => {
      buf = Buffer.concat([buf, d]);
      if (stage === 0) {
        if (buf.length < 2) return;
        const m = buf[1]; buf = buf.slice(2);
        if (buf.length === 0 && false) return;
        if (m === 0xff) return fail('прокси не принял способ входа (нужен логин и пароль?)');
        if (m === 2) {
          const u = Buffer.from(String(user || '')), p = Buffer.from(String(pass || ''));
          sock.write(Buffer.concat([Buffer.from([1, u.length]), u, Buffer.from([p.length]), p])); stage = 1; return;
        }
        stage = 2;
        return sock.write(Buffer.concat([Buffer.from([5, 1, 0, 3, hostBuf.length]), hostBuf, Buffer.from([dstPort >> 8, dstPort & 255])]));
      }
      if (stage === 1) {
        if (buf.length < 2) return;
        if (buf[1] !== 0) return fail('неверный логин или пароль прокси');
        buf = buf.slice(2); stage = 2;
        return sock.write(Buffer.concat([Buffer.from([5, 1, 0, 3, hostBuf.length]), hostBuf, Buffer.from([dstPort >> 8, dstPort & 255])]));
      }
      if (stage === 2) {
        if (buf.length < 5) return;
        if (buf[1] !== 0) {
          const why = { 1: 'ошибка прокси', 2: 'прокси запретил это подключение', 3: 'сеть недоступна', 4: 'сервер недоступен через прокси', 5: 'сервер отклонил подключение', 6: 'истекло время', 7: 'команда не поддерживается', 8: 'тип адреса не поддерживается' }[buf[1]] || 'код ' + buf[1];
          return fail(why);
        }
        const atyp = buf[3], len = atyp === 1 ? 4 : atyp === 4 ? 16 : 1 + buf[4];
        if (buf.length < 4 + len + 2) return;
        const rest = buf.slice(4 + len + 2); ok(); if (rest.length) sock.unshift(rest);
      }
    });
  });
}
module.exports = { proxySocket };
