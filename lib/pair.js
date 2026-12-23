'use strict';

const crypto = require('node:crypto');

const ROOM_TTL_MS = 30 * 60 * 1000; // 30 minutes
const BLE_SESSION_TTL_MS = 60 * 60 * 1000; // 60 minutes
const rooms = new Map(); // code -> { code, createdAt, updatedAt, peers: Map<peerId, { role, name, res, queue }> }
const bleSessions = new Map(); // token -> { name, connectedAt, updatedAt }

function generatePairCode() {
  let code = '';
  do {
    const n = crypto.randomInt(100000, 1000000);
    code = String(n);
  } while (rooms.has(code));
  return code;
}

function normalizeCode(raw) {
  return String(raw || '').replace(/\D+/g, '').slice(0, 6);
}

function sanitizePeerName(name, fallback) {
  const cleaned = String(name || '').replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 60);
  return cleaned || fallback;
}

function writeSse(res, event, payload) {
  if (!res || res.destroyed || res.writableEnded) return false;
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    return true;
  } catch {
    return false;
  }
}

function sendToPeer(peer, event, payload) {
  if (!peer) return;
  if (peer.res && writeSse(peer.res, event, payload)) {
    return;
  }
  // Buffer briefly if SSE stream hasn't attached yet (max 100 events)
  if (peer.queue.length < 100) {
    peer.queue.push({ event, payload });
  }
}

function getOtherPeer(room, peerId) {
  for (const [id, peer] of room.peers.entries()) {
    if (id !== peerId) return peer;
  }
  return null;
}

function createRoom(deviceName) {
  cleanupRooms();
  const code = generatePairCode();
  const peerId = crypto.randomUUID();
  const now = Date.now();
  const peer = {
    id: peerId,
    role: 'host',
    name: sanitizePeerName(deviceName, 'Device 1'),
    res: null,
    queue: []
  };
  const room = {
    code,
    createdAt: now,
    updatedAt: now,
    peers: new Map([[peerId, peer]])
  };
  rooms.set(code, room);
  return {
    code,
    peerId,
    role: 'host',
    name: peer.name,
    peerCount: 1
  };
}

function joinRoom(rawCode, deviceName) {
  cleanupRooms();
  const code = normalizeCode(rawCode);
  const room = rooms.get(code);
  if (!room) return { error: 'Pairing code not found or expired.', status: 404 };
  if (room.peers.size >= 2) return { error: 'This pairing room already has 2 connected devices.', status: 409 };

  const peerId = crypto.randomUUID();
  const host = getOtherPeer(room, peerId);
  const peer = {
    id: peerId,
    role: 'guest',
    name: sanitizePeerName(deviceName, 'Device 2'),
    res: null,
    queue: []
  };
  room.peers.set(peerId, peer);
  room.updatedAt = Date.now();

  if (host) {
    sendToPeer(host, 'peer-joined', { peerId: peer.id, role: peer.role, name: peer.name });
  }

  return {
    code,
    peerId,
    role: 'guest',
    name: peer.name,
    partner: host ? { peerId: host.id, role: host.role, name: host.name } : null,
    peerCount: room.peers.size
  };
}

function attachStream(rawCode, peerId, res) {
  const code = normalizeCode(rawCode);
  const room = rooms.get(code);
  if (!room) return { error: 'Pairing room not found.', status: 404 };
  const peer = room.peers.get(peerId);
  if (!peer) return { error: 'Peer not registered in this room.', status: 403 };

  room.updatedAt = Date.now();
  peer.res = res;

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
    'X-Content-Type-Options': 'nosniff'
  });

  const partner = getOtherPeer(room, peerId);
  writeSse(res, 'connected', {
    code,
    peerId,
    role: peer.role,
    partner: partner ? { peerId: partner.id, role: partner.role, name: partner.name } : null
  });

  // Flush queued events
  while (peer.queue.length > 0) {
    const item = peer.queue.shift();
    writeSse(res, item.event, item.payload);
  }

  const keepAlive = setInterval(() => {
    if (res.destroyed || res.writableEnded) {
      clearInterval(keepAlive);
      return;
    }
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 20000);
  keepAlive.unref();

  res.once('close', () => {
    clearInterval(keepAlive);
    if (peer.res === res) {
      peer.res = null;
    }
  });

  return { ok: true };
}

function relaySignal(rawCode, peerId, signal) {
  const code = normalizeCode(rawCode);
  const room = rooms.get(code);
  if (!room) return { error: 'Pairing room not found.', status: 404 };
  const peer = room.peers.get(peerId);
  if (!peer) return { error: 'Peer not registered in this room.', status: 403 };

  room.updatedAt = Date.now();
  const partner = getOtherPeer(room, peerId);
  if (!partner) return { error: 'Waiting for the second device to connect.', status: 409 };

  sendToPeer(partner, 'signal', {
    from: peerId,
    fromRole: peer.role,
    fromName: peer.name,
    type: signal.type,
    data: signal.data
  });
  return { ok: true };
}

function leaveRoom(rawCode, peerId) {
  const code = normalizeCode(rawCode);
  const room = rooms.get(code);
  if (!room) return { ok: true };
  const peer = room.peers.get(peerId);
  if (!peer) return { ok: true };

  if (peer.res && !peer.res.writableEnded) {
    try { peer.res.end(); } catch {}
  }
  room.peers.delete(peerId);
  room.updatedAt = Date.now();

  const partner = getOtherPeer(room, peerId);
  if (partner) {
    sendToPeer(partner, 'peer-left', { peerId, role: peer.role, name: peer.name });
  }
  if (room.peers.size === 0) {
    rooms.delete(code);
  }
  return { ok: true };
}

function isRoomPaired(rawCode, peerId) {
  const code = normalizeCode(rawCode);
  if (!code || !peerId) return false;
  const room = rooms.get(code);
  if (!room) return false;
  return room.peers.size === 2 && room.peers.has(peerId);
}

function registerBleSession(deviceName) {
  cleanupRooms();
  const token = crypto.randomBytes(24).toString('hex');
  const now = Date.now();
  const session = {
    name: sanitizePeerName(deviceName, 'Bluetooth Device'),
    connectedAt: now,
    updatedAt: now
  };
  bleSessions.set(token, session);
  return { token, name: session.name };
}

function isBleSessionActive(token) {
  if (!token || typeof token !== 'string') return false;
  const session = bleSessions.get(token);
  if (!session) return false;
  if (Date.now() - session.updatedAt > BLE_SESSION_TTL_MS) {
    bleSessions.delete(token);
    return false;
  }
  session.updatedAt = Date.now();
  return true;
}

function clearBleSession(token) {
  if (token) bleSessions.delete(token);
}

function cleanupRooms() {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const anyConnected = Array.from(room.peers.values()).some((p) => p.res && !p.res.destroyed && !p.res.writableEnded);
    const maxIdle = anyConnected ? ROOM_TTL_MS : 5 * 60 * 1000;
    if (now - room.updatedAt > maxIdle) {
      for (const peer of room.peers.values()) {
        if (peer.res && !peer.res.writableEnded) {
          try { peer.res.end(); } catch {}
        }
      }
      rooms.delete(code);
    }
  }
  for (const [token, session] of bleSessions.entries()) {
    if (now - session.updatedAt > BLE_SESSION_TTL_MS) {
      bleSessions.delete(token);
    }
  }
}

setInterval(cleanupRooms, 60 * 1000).unref();

module.exports = {
  createRoom,
  joinRoom,
  attachStream,
  relaySignal,
  leaveRoom,
  isRoomPaired,
  registerBleSession,
  isBleSessionActive,
  clearBleSession,
  normalizeCode
};
