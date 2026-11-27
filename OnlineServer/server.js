'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');

function createRelay({ allowedOrigins = [], requireOrigin = true, roomTtlMs = 10 * 60 * 1000 } = {}) {
  const rooms = new Map();
  const waiting = [];
  const server = http.createServer((req, res) => {
    if (req.url === '/health' && req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); res.end('ok'); return; }
    res.writeHead(404); res.end();
  });
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024, perMessageDeflate: false });
  server.on('upgrade', (req, socket, head) => {
    const origin = req.headers.origin;
    if (req.url !== '/online' || sockets.clients.size >= 512 || (requireOrigin && (!origin || !allowedOrigins.includes(origin)))) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); socket.destroy(); return;
    }
    sockets.handleUpgrade(req, socket, head, ws => sockets.emit('connection', ws));
  });
  const send = (socket, msg) => { if (socket && socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 1024 * 1024) socket.send(JSON.stringify(msg)); };
  sockets.on('connection', ws => {
    let room = null, role = -1, queued = false, messages = 0, windowStart = Date.now();
    const joinDeadline = setTimeout(() => { if (!room) ws.close(1008, 'Room request timed out'); }, 15000);
    const fail = message => send(ws, { type: 'error', message });
    ws.on('error', () => {});
    ws.on('message', (raw, binary) => {
      if (binary) return ws.close(1003, 'Text only');
      if (Date.now() - windowStart > 10000) { messages = 0; windowStart = Date.now(); }
      if (++messages > 200) return ws.close(1008, 'Rate limit');
      let msg; try { msg = JSON.parse(raw.toString()); } catch { return fail('Invalid message'); }
      if (!msg || typeof msg.type !== 'string') return fail('Invalid message');
      if (msg.type === 'quick' && !room && !queued) {
        let opponent;
        while (waiting.length && !opponent) { const candidate = waiting.shift(); if (candidate.readyState === WebSocket.OPEN) opponent = candidate; }
        if (!opponent) { queued = true; clearTimeout(joinDeadline); waiting.push(ws); return send(ws, { type: 'waiting' }); }
        room = { code: null, host: opponent, guest: ws }; role = 1;
        opponent.bcardMatch(room);
        send(opponent, { type: 'matched', player: 0 }); send(ws, { type: 'matched', player: 1 }); return;
      }
      if (queued) return fail('이미 매칭을 기다리고 있습니다.');
      if (msg.type === 'create' && !room) {
        if (rooms.size >= 256) return fail('Server is busy');
        let code;
        do { code = String(crypto.randomInt(10000)).padStart(4, '0'); } while (rooms.has(code));
        room = { code, host: ws, guest: null, expiresAt: Date.now() + roomTtlMs }; role = 0; rooms.set(code, room);
        const createdRoom = room;
        room.timeout = setTimeout(() => {
          if (rooms.get(code) !== createdRoom || createdRoom.guest) return;
          rooms.delete(code); send(ws, { type: 'closed', message: '참가 코드가 만료되었습니다.' }); ws.close(1000, 'Room expired');
        }, roomTtlMs);
        room.timeout.unref();
        return send(ws, { type: 'created', code, player: 0 });
      }
      if (msg.type === 'join' && !room) {
        if (typeof msg.code !== 'string' || !/^\d{4}$/.test(msg.code)) return fail('올바른 4자리 코드를 입력하세요.');
        const found = rooms.get(msg.code);
        if (!found || !found.host || found.host.readyState !== WebSocket.OPEN || found.guest || Date.now() > found.expiresAt) return fail('방이 없거나 참가할 수 없습니다. 코드를 확인하세요.');
        room = found; role = 1; room.guest = ws; clearTimeout(room.timeout);
        send(ws, { type: 'joined', player: 1 }); send(room.host, { type: 'peer-joined' }); return;
      }
      if (!room || typeof msg.data !== 'string' || msg.data.length > 240000) return fail('Invalid room message');
      if (role === 1 && msg.type === 'deck') return send(room.host, { type: 'deck', data: msg.data });
      if (role === 0 && msg.type === 'start') return send(room.guest, { type: 'start', data: msg.data });
      if (role === 1 && msg.type === 'command') return send(room.host, { type: 'command', data: msg.data });
      if (role === 0 && msg.type === 'view') return send(room.guest, { type: 'view', data: msg.data });
      if (role === 0 && msg.type === 'rejected') return send(room.guest, { type: 'rejected', data: msg.data });
      return fail('Message not allowed');
    });
    ws.bcardMatch = matched => { queued = false; room = matched; role = 0; };
    ws.on('close', () => {
      clearTimeout(joinDeadline);
      if (queued) { const index = waiting.indexOf(ws); if (index !== -1) waiting.splice(index, 1); queued = false; }
      if (!room) return;
      clearTimeout(room.timeout);
      if (role === 0) { rooms.delete(room.code); send(room.guest, { type: 'closed', message: 'Host disconnected' }); if (room.guest) room.guest.close(1000, 'Host disconnected'); }
      else if (room.guest === ws) { rooms.delete(room.code); room.guest = null; send(room.host, { type: 'peer-left' }); if (room.host) room.host.close(1000, 'Guest disconnected'); }
      room = null;
    });
  });
  return { server, sockets };
}
if (require.main === module) {
  const allowedOrigins = (process.env.BCARD_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!allowedOrigins.length) throw new Error('Set BCARD_ALLOWED_ORIGINS to the exact HTTPS game origin(s).');
  const port = Number(process.env.PORT || 8080);
  createRelay({ allowedOrigins }).server.listen(port, process.env.BCARD_BIND || '127.0.0.1', () => console.log(`B-CARD relay listening on ${port}`));
}
module.exports = { createRelay };
