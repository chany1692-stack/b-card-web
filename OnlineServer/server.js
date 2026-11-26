'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');

function createRelay({ allowedOrigins = [], requireOrigin = true } = {}) {
  const rooms = new Map();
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
    let room = null, role = -1, messages = 0, windowStart = Date.now();
    const joinDeadline = setTimeout(() => { if (!room) ws.close(1008, 'Room request timed out'); }, 15000);
    const fail = message => send(ws, { type: 'error', message });
    ws.on('error', () => {});
    ws.on('message', (raw, binary) => {
      if (binary) return ws.close(1003, 'Text only');
      if (Date.now() - windowStart > 10000) { messages = 0; windowStart = Date.now(); }
      if (++messages > 200) return ws.close(1008, 'Rate limit');
      let msg; try { msg = JSON.parse(raw.toString()); } catch { return fail('Invalid message'); }
      if (!msg || typeof msg.type !== 'string') return fail('Invalid message');
      if (msg.type === 'create' && !room) {
        if (rooms.size >= 256) return fail('Server is busy');
        const code = crypto.randomBytes(16).toString('hex');
        room = { code, host: ws, guest: null }; role = 0; rooms.set(code, room);
        return send(ws, { type: 'created', code, player: 0 });
      }
      if (msg.type === 'join' && !room) {
        if (typeof msg.code !== 'string' || !/^[0-9a-f]{32}$/.test(msg.code)) return fail('Invalid invitation');
        const found = rooms.get(msg.code);
        if (!found || !found.host || found.host.readyState !== WebSocket.OPEN || found.guest) return fail('Room unavailable');
        room = found; role = 1; room.guest = ws;
        send(ws, { type: 'joined', player: 1 }); send(room.host, { type: 'peer-joined' }); return;
      }
      if (!room || typeof msg.data !== 'string' || msg.data.length > 240000) return fail('Invalid room message');
      if (role === 1 && msg.type === 'command') return send(room.host, { type: 'command', data: msg.data });
      if (role === 0 && msg.type === 'view') return send(room.guest, { type: 'view', data: msg.data });
      if (role === 0 && msg.type === 'rejected') return send(room.guest, { type: 'rejected', data: msg.data });
      return fail('Message not allowed');
    });
    ws.on('close', () => {
      clearTimeout(joinDeadline);
      if (!room) return;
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
