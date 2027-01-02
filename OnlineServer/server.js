'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const { WebSocketServer, WebSocket } = require('ws');

function createRelay({ allowedOrigins = [], requireOrigin = true, roomTtlMs = 10 * 60 * 1000,
  resumeMs = 90000, friendCodeTtlMs = 24 * 60 * 60 * 1000 } = {}) {
  const rooms = new Map();
  const friendCodes = new Map();
  const waiting = [];
  const tagWaiting = [];
  const presence = new Map();
  const server = http.createServer((req, res) => {
    const presenceRequest = req.url.match(/^\/presence\?id=([a-f0-9]{32})$/);
    if (req.method === 'GET' && presenceRequest) {
      const origin = req.headers.origin;
      if (requireOrigin && !allowedOrigins.includes(origin)) { res.writeHead(403).end(); return; }
      const now = Date.now();
      for (const [id, expiry] of presence) if (expiry <= now) presence.delete(id);
      const id = presenceRequest[1];
      if (presence.size < 4096 || presence.has(id)) presence.set(id, now + 90000);
      if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' });
      res.end(JSON.stringify({ online: presence.size }));
      return;
    }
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
  const send = (socket, msg) => {
    if (socket && (socket.attach || (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 1024 * 1024)))
      socket.send(JSON.stringify(msg));
  };
  const broadcast = (room, msg) => room.members.forEach(member => send(member.socket, msg));
  const roster = room => broadcast(room, { type: 'party-state', code: room.code,
    members: room.members.map(member => member.profile), queued: tagWaiting.includes(room) });
  function removeTag(room) {
    const at = tagWaiting.indexOf(room);
    if (at >= 0) tagWaiting.splice(at, 1);
  }
  function startParty(room, mode) {
    removeTag(room);
    rooms.delete(room.code);
    clearTimeout(room.timeout);
    room.started = true;
    room.mode = mode;
    room.members.forEach(({ socket }, player) => {
      socket.bcardMatch(room, player);
      send(socket, { type: 'prepare', player, count: room.members.length, mode, members: room.members.map(m => ({ name: m.profile.name })) });
    });
  }
  function profile(msg) {
    if (typeof msg.id !== 'string' || !/^[a-f0-9]{32}$/.test(msg.id)) return null;
    return { id: msg.id, name: typeof msg.name === 'string' ? msg.name.trim().slice(0, 20) : '',
      card: typeof msg.card === 'string' ? msg.card.slice(0, 80) : '' };
  }
  function handleFriendRequest(ws, msg) {
    const now = Date.now();
    let response;
    if (msg.type === 'friend-code') {
      const owner = profile(msg);
      for (const [code, entry] of friendCodes) if (entry.expiresAt <= now) friendCodes.delete(code);
      if (!owner) response = { type: 'error', message: '플레이어 정보를 확인할 수 없습니다.' };
      else if (friendCodes.size >= 4096) response = { type: 'error', message: '잠시 후 코드를 다시 발급해 주세요.' };
      else {
        let code;
        do { code = crypto.randomBytes(5).toString('hex').toUpperCase(); } while (friendCodes.has(code));
        friendCodes.set(code, { profile: owner, expiresAt: now + friendCodeTtlMs });
        response = { type: 'friend-code', code };
      }
    } else {
      const code = typeof msg.code === 'string' ? msg.code.toUpperCase() : '';
      const entry = /^[0-9A-F]{10}$/.test(code) ? friendCodes.get(code) : null;
      response = entry && entry.expiresAt > now
        ? { type: 'friend-found', profile: entry.profile }
        : { type: 'error', message: '친구 코드를 찾을 수 없습니다. 코드를 확인하거나 새 코드를 받아 주세요.' };
    }
    send(ws, response);
    ws.close(1000, 'Friend request complete');
  }
  // Room references stay stable when a browser replaces its transport.
  const sessions = new Map();
  function createSeat() {
    const seat = new EventEmitter();
    const token = crypto.randomBytes(32).toString('hex');
    let socket, expiry, received = 0, sent = 0, bytes = 0;
    const pending = [];
    sessions.set(token, seat);
    Object.defineProperty(seat, 'readyState', { get: () => socket?.readyState ?? WebSocket.CLOSED });
    seat.close = (code = 1000, reason = '') => {
      if (!sessions.delete(token)) return;
      clearTimeout(expiry);
      const old = socket; socket = null;
      old?.close(code, reason);
      seat.emit('close');
    };
    function write(text) {
      if (socket?.readyState !== WebSocket.OPEN) return;
      if (socket.bufferedAmount >= 1048576) return socket.terminate();
      socket.send(text);
    }
    seat.send = text => {
      const msg = JSON.parse(text);
      if (msg.type === 'hand-gesture') return write(text);
      const data = JSON.stringify({ ...msg, seq: ++sent });
      bytes += data.length;
      if (bytes > 1048576 || pending.length >= 128) return seat.close(1008, 'Resume backlog full');
      pending.push({ seq: sent, data });
      write(data);
    };
    function ack(n) {
      if (!Number.isSafeInteger(n) || n > sent) return;
      while (pending.length && pending[0].seq <= n) bytes -= pending.shift().data.length;
    }
    seat.attach = (next, last) => {
      clearTimeout(expiry);
      const old = socket; socket = next;
      old?.close(1000, 'Replaced');
      ack(last);
      write(JSON.stringify({ type: 'session', token, ack: received }));
      for (const item of pending) write(item.data);
      next.on('close', () => {
        if (socket !== next) return;
        socket = null;
        expiry = setTimeout(() => seat.close(), resumeMs);
        expiry.unref();
        seat.emit('away');
      });
      next.on('message', (raw, binary) => {
        if (socket !== next) return;
        if (binary) return seat.close(1003, 'Text only');
        let msg;
        try { msg = JSON.parse(raw.toString()); } catch { return seat.close(1008); }
        if (msg?.type === 'leave') return seat.close();
        if (msg?.type === 'ack') return ack(msg.seq);
        if (msg?.type === 'probe') return write('{"type":"alive"}');
        if (msg?.type !== 'hand-gesture') {
          if (msg?.seq !== received + 1) return seat.close(1008, 'Invalid sequence');
          write(JSON.stringify({ type: 'ack', seq: ++received }));
        }
        seat.emit('message', raw, false);
      });
      seat.emit('resume');
    };
    return seat;
  }
  sockets.on('connection', socket => {
    const timer = setTimeout(() => socket.close(1008, 'Join timeout'), 15000);
    socket.once('close', () => clearTimeout(timer));
    socket.on('error', () => {});
    socket.once('message', (raw, binary) => {
      clearTimeout(timer);
      let msg;
      try { msg = JSON.parse(raw.toString()); } catch { return socket.close(1008); }
      if (binary || !msg) return socket.close(1003);
      if (msg.type === 'cancel-resume') {
        sessions.get(msg.token)?.close();
        return socket.close(1000);
      }
      if (msg.type === 'resume') {
        const seat = sessions.get(msg.token);
        if (!seat) return socket.close(4001, 'Session expired');
        return seat.attach(socket, msg.last);
      }
      let ws = socket;
      if (msg.recover === true && ['quick','party','join','create'].includes(msg.type)) {
        if (sessions.size >= 512) return socket.close(1013);
        ws = createSeat();
        ws.attach(socket, 0);
      }
      register(ws);
      ws.emit('message', raw, false);
    });
  });
  function register(ws) {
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
      if (!room && !queued && (msg.type === 'friend-code' || msg.type === 'friend-find'))
        return handleFriendRequest(ws, msg);
      if (msg.type === 'quick' && !room && !queued) {
        ws.bcardProfile = profile(msg) || { id: '', name: typeof msg.name === 'string' ? msg.name.trim().slice(0, 20) : '', card: '' };
        queued = true; clearTimeout(joinDeadline); waiting.push(ws);
        pairWaiting();
        if (queued) send(ws, { type: 'waiting' });
        return;
      }
      if (queued) return fail('이미 매칭을 기다리고 있습니다.');
      if ((msg.type === 'create' || msg.type === 'party') && !room) {
        if (rooms.size >= 256) return fail('Server is busy');
        const owner = msg.type === 'party' ? profile(msg) : null;
        if (msg.type === 'party' && !owner) return fail('플레이어 정보를 확인할 수 없습니다.');
        let code;
        do { code = String(crypto.randomInt(10000)).padStart(4, '0'); } while (rooms.has(code));
        room = { code, host: ws, guest: null, expiresAt: Date.now() + roomTtlMs }; role = 0; rooms.set(code, room);
        if (owner) room.members = [{ socket: ws, profile: owner }];
        const createdRoom = room;
        room.timeout = setTimeout(() => {
          if (rooms.get(code) !== createdRoom || createdRoom.guest) return;
          rooms.delete(code); removeTag(createdRoom);
          const members = createdRoom.members || [{ socket: ws }];
          members.forEach(({ socket }) => { send(socket, { type: 'closed', message: '참가 코드가 만료되었습니다.' }); socket.close(1000, 'Room expired'); });
        }, roomTtlMs);
        room.timeout.unref();
        if (owner) { clearTimeout(joinDeadline); return roster(room); }
        return send(ws, { type: 'created', code, player: 0 });
      }
      if (msg.type === 'join' && !room) {
        if (typeof msg.code !== 'string' || !/^\d{4}$/.test(msg.code)) return fail('올바른 4자리 코드를 입력하세요.');
        const found = rooms.get(msg.code);
        if (!found || !found.host || found.host.readyState !== WebSocket.OPEN || found.guest || Date.now() > found.expiresAt) return fail('방이 없거나 참가할 수 없습니다. 코드를 확인하세요.');
        if (found.members) {
          const member = profile(msg);
          if (!member) return fail('같은 게임 버전에서 참가해 주세요.');
          if (found.members.length >= 4 || tagWaiting.includes(found)) return fail('지금은 이 방에 참가할 수 없습니다.');
          if (found.members.some(item => item.profile.id === member.id)) return fail('이미 이 방에 참가한 플레이어입니다.');
          room = found; role = room.members.length; clearTimeout(joinDeadline);
          room.members.push({ socket: ws, profile: member });
          return roster(room);
        }
        room = found; role = 1; room.guest = ws; clearTimeout(room.timeout);
        send(ws, { type: 'joined', player: 1 }); send(room.host, { type: 'peer-joined' }); return;
      }
      if (msg.type === 'hand-gesture') {
        if (!room?.begun || (room.members && room.members.length !== 2) ||
            typeof msg.data !== 'string' || !/^(closed|open|[hd][0-9]{1,2})$/.test(msg.data))
          return fail('Invalid hand gesture');
        const peer = room.members ? room.members[1 - role].socket : (role === 0 ? room.guest : room.host);
        return send(peer, { type: 'hand-gesture', data: msg.data });
      }
      if (room?.members) {
        if (!room.started) {
          if (role !== 0) return fail('방장만 대전을 시작할 수 있습니다.');
          const count = room.members.length;
          if (msg.type === 'cancel-tag') { removeTag(room); return roster(room); }
          if (msg.type === 'party-play') {
            if (tagWaiting.includes(room)) return fail('태그매치를 먼저 취소하세요.');
            if (msg.data === 'duel' && count === 2) return startParty(room, 'duel');
            if (msg.data === 'free' && count >= 2 && count <= 4) return startParty(room, 'free');
            return fail('1대1은 두 명, 다인전은 2~4명이 필요합니다.');
          }
          if (msg.type === 'tag' && count === 2) {
            if (tagWaiting.includes(room)) return;
            const opponent = tagWaiting.find(other => other.members.every(peer =>
              peer.socket.readyState === WebSocket.OPEN && room.members.every(member => member.profile.id !== peer.profile.id)));
            if (!opponent) { tagWaiting.push(room); return roster(room); }
            rooms.delete(room.code); clearTimeout(room.timeout);
            // Interleave the parties so turn order alternates between the two teams.
            opponent.members = [opponent.members[0], room.members[0], opponent.members[1], room.members[1]];
            return startParty(opponent, 'tag');
          }
          return fail('현재 방에서 사용할 수 없는 요청입니다.');
        }
        if (typeof msg.data !== 'string' || msg.data.length > 240000) return fail('Invalid room message');
        if (role > 0 && (room.begun ? msg.type === 'command' : msg.type === 'deck'))
          return send(room.members[0].socket, { type: msg.type, player: role, data: msg.data });
        if (role === 0 && msg.type === 'start' && !room.begun) {
          room.begun = true;
          // Only a host that can carry on without a guest asks for it, so older games still end together.
          room.keep = room.mode === 'free' && msg.keep === true;
          return room.members.slice(1).forEach(member => send(member.socket, { type: 'start', data: msg.data }));
        }
        if (role === 0 && ['view', 'rejected'].includes(msg.type)) {
          if (msg.type === 'rejected' && msg.player === 0) return broadcast(room, { type: 'rejected', data: msg.data });
          if (Number.isInteger(msg.player) && msg.player > 0 && msg.player < room.members.length)
            return send(room.members[msg.player].socket, { type: msg.type, data: msg.data });
        }
        return fail('Message not allowed');
      }
      if (!room || typeof msg.data !== 'string' || msg.data.length > 240000) return fail('Invalid room message');
      if (room.code === null && !room.begun && msg.type === 'invalid-deck')
        return send(role === 0 ? room.guest : room.host, { type: 'invalid-deck' });
      if (role === 1 && msg.type === 'deck' && !room.begun) return send(room.host, { type: 'deck', data: msg.data });
      if (role === 0 && msg.type === 'start') {
        room.begun = true;
        return send(room.guest, { type: 'start', data: msg.data });
      }
      if (role === 1 && msg.type === 'command') return send(room.host, { type: 'command', data: msg.data });
      if (role === 0 && msg.type === 'view') return send(room.guest, { type: 'view', data: msg.data });
      if (role === 0 && msg.type === 'rejected') return send(room.guest, { type: 'rejected', data: msg.data });
      return fail('Message not allowed');
    });
    let away = false;
    const tellPeers = msg => {
      if (!room?.begun) return;
      const peers = room.members ? room.members.map(member => member.socket) : [room.host, room.guest];
      peers.forEach(peer => { if (peer && peer !== ws) send(peer, msg); });
    };
    ws.on('away', () => { away = true; tellPeers({ type: 'peer-away', player: role, count: Math.ceil(resumeMs / 1000) }); });
    ws.on('resume', () => {
      if (away) { away = false; tellPeers({ type: 'peer-back', player: role }); }
      if (queued) pairWaiting();
    });
    ws.bcardMatch = (matched, player = 0) => { queued = false; room = matched; role = player; };
    ws.on('close', () => {
      clearTimeout(joinDeadline);
      if (queued) { const index = waiting.indexOf(ws); if (index !== -1) waiting.splice(index, 1); queued = false; }
      if (!room) return;
      if (room.members) {
        removeTag(room);
        if (!room.started && role > 0 && !room.ended) {
          room.members = room.members.filter(member => member.socket !== ws);
          room.members.forEach((member, index) => member.socket.bcardMatch(room, index));
          roster(room);
        } else if (room.keep && role > 0 && !room.ended) {
          // The seat stays in the list so that the others keep their numbers.
          room.members[role].socket = null;
          broadcast(room, { type: 'member-left', player: role });
        } else if (!room.ended) {
          room.ended = true;
          rooms.delete(room.code); clearTimeout(room.timeout);
          room.members.forEach(({ socket }) => {
            if (!socket || socket === ws) return;
            send(socket, role === 0 && room.begun && room.mode !== 'duel'
              ? { type: 'closed', code: 'host-left', message: '방장이 나가 대전을 종료합니다' }
              : { type: 'closed', code: 'opponent-left', message: '참가자와의 연결이 종료되었습니다.' });
            socket.close(1000, 'Party disconnected');
          });
        }
        room = null;
        return;
      }
      clearTimeout(room.timeout);
      if (role === 0) { rooms.delete(room.code); send(room.guest, { type: 'closed', code: 'opponent-left', message: '상대와의 연결이 종료되었습니다.' }); if (room.guest) room.guest.close(1000, 'Host disconnected'); }
      else if (room.guest === ws) { rooms.delete(room.code); room.guest = null; send(room.host, { type: 'peer-left' }); if (room.host) room.host.close(1000, 'Guest disconnected'); }
      room = null;
    });
  }
  function pairWaiting() {
    const [host, guest] = waiting.filter(peer => peer.readyState === WebSocket.OPEN);
    if (!guest) return;
    const match = { code: null, host, guest };
    for (const peer of [host, guest]) waiting.splice(waiting.indexOf(peer), 1);
    host.bcardMatch(match, 0); guest.bcardMatch(match, 1);
    send(host, { type: 'matched', player: 0, profile: guest.bcardProfile });
    send(guest, { type: 'matched', player: 1, profile: host.bcardProfile });
  }
  return { server, sockets };
}
if (require.main === module) {
  const allowedOrigins = (process.env.BCARD_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!allowedOrigins.length) throw new Error('Set BCARD_ALLOWED_ORIGINS to the exact HTTPS game origin(s).');
  const port = Number(process.env.PORT || 8080);
  createRelay({ allowedOrigins }).server.listen(port, process.env.BCARD_BIND || '127.0.0.1', () => console.log(`B-CARD relay listening on ${port}`));
}
module.exports = { createRelay };
