'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { TMP_DIR, safeUnlink } = require('./store');

const PEER_TTL_MS = 2 * 60 * 1000; // prune disconnected peers after 2 min
const TRANSFER_TTL_MS = 15 * 60 * 1000; // clean relay temp files after 15 min

// id -> { id, name, deviceType, res, createdAt, lastSeen, pairId, autoAccept }
const peers = new Map();
// pairId -> { id, a, b, createdAt }
const pairs = new Map();
// requestId -> { id, fromId, toId, createdAt }
const requests = new Map();
// transferId -> { id, pairId, fromId, fromName, toId, name, mimeType, size, tempPath, createdAt, downloaded }
const transfers = new Map();

function sanitizeName(name, fallback = 'My Device') {
  const cleaned = String(name || '').replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 48);
  return cleaned || fallback;
}

function sanitizeType(type) {
  const allowed = new Set(['phone', 'tablet', 'desktop', 'laptop', 'other']);
  return allowed.has(type) ? type : 'desktop';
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

function publicPeer(peer) {
  return {
    id: peer.id,
    name: peer.name,
    deviceType: peer.deviceType,
    paired: Boolean(peer.pairId),
    autoAccept: Boolean(peer.autoAccept)
  };
}

function broadcastDeviceLists() {
  for (const peer of peers.values()) {
    if (!peer.res || peer.res.destroyed || peer.res.writableEnded) continue;
    const others = [];
    for (const other of peers.values()) {
      if (other.id === peer.id) continue;
      // Show active SSE-connected peers (or recently seen within 15s)
      const isLive = Boolean(other.res && !other.res.destroyed && !other.res.writableEnded);
      if (!isLive && Date.now() - other.lastSeen > 15000) continue;
      others.push(publicPeer(other));
    }
    writeSse(peer.res, 'devices', { devices: others });
  }
}

function registerPeer({ existingId, name, deviceType, autoAccept }) {
  cleanup();
  let peer = existingId ? peers.get(existingId) : null;
  if (peer) {
    peer.name = sanitizeName(name, peer.name);
    peer.deviceType = sanitizeType(deviceType || peer.deviceType);
    if (typeof autoAccept === 'boolean') peer.autoAccept = autoAccept;
    peer.lastSeen = Date.now();
  } else {
    const id = crypto.randomUUID();
    peer = {
      id,
      name: sanitizeName(name, 'My Device'),
      deviceType: sanitizeType(deviceType),
      res: null,
      createdAt: Date.now(),
      lastSeen: Date.now(),
      pairId: null,
      autoAccept: Boolean(autoAccept)
    };
    peers.set(id, peer);
  }
  return {
    peer: publicPeer(peer),
    partner: getPartnerInfo(peer.id)
  };
}

function updatePeer(id, patch) {
  const peer = peers.get(id);
  if (!peer) return { error: 'Device session not found.', status: 404 };
  if (typeof patch.name === 'string') peer.name = sanitizeName(patch.name, peer.name);
  if (typeof patch.deviceType === 'string') peer.deviceType = sanitizeType(patch.deviceType);
  if (typeof patch.autoAccept === 'boolean') peer.autoAccept = patch.autoAccept;
  peer.lastSeen = Date.now();
  broadcastDeviceLists();
  const partner = getPartner(peer.id);
  if (partner && partner.res) {
    writeSse(partner.res, 'partner-updated', { partner: publicPeer(peer) });
  }
  return { peer: publicPeer(peer), partner: getPartnerInfo(peer.id) };
}

function getPartner(peerId) {
  const peer = peers.get(peerId);
  if (!peer || !peer.pairId) return null;
  const pair = pairs.get(peer.pairId);
  if (!pair) {
    peer.pairId = null;
    return null;
  }
  const partnerId = pair.a === peerId ? pair.b : pair.a;
  return peers.get(partnerId) || null;
}

function getPartnerInfo(peerId) {
  const p = getPartner(peerId);
  return p ? publicPeer(p) : null;
}

function isPeerPaired(peerId) {
  if (!peerId) return false;
  const partner = getPartner(peerId);
  return Boolean(partner);
}

function attachStream(peerId, res) {
  const peer = peers.get(peerId);
  if (!peer) return { error: 'Device session expired. Please refresh.', status: 404 };

  // Close previous SSE connection if same tab reconnected
  if (peer.res && peer.res !== res && !peer.res.writableEnded) {
    try { peer.res.end(); } catch {}
  }

  peer.res = res;
  peer.lastSeen = Date.now();

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
    'X-Content-Type-Options': 'nosniff'
  });

  writeSse(res, 'hello', {
    self: publicPeer(peer),
    partner: getPartnerInfo(peer.id)
  });

  broadcastDeviceLists();

  const keepAlive = setInterval(() => {
    if (res.destroyed || res.writableEnded) {
      clearInterval(keepAlive);
      return;
    }
    peer.lastSeen = Date.now();
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 15000);
  keepAlive.unref();

  res.once('close', () => {
    clearInterval(keepAlive);
    if (peer.res === res) {
      peer.res = null;
      peer.lastSeen = Date.now();
      // Give brief grace window for mobile refreshes before tearing down list
      setTimeout(() => {
        const cur = peers.get(peerId);
        if (cur && !cur.res && Date.now() - cur.lastSeen >= 4000) {
          broadcastDeviceLists();
        }
      }, 4500).unref();
    }
  });

  return { ok: true };
}

function establishPair(peerA, peerB) {
  // Break any previous pair for either device
  if (peerA.pairId) breakPairByPeerId(peerA.id);
  if (peerB.pairId) breakPairByPeerId(peerB.id);

  const pairId = crypto.randomUUID();
  pairs.set(pairId, { id: pairId, a: peerA.id, b: peerB.id, createdAt: Date.now() });
  peerA.pairId = pairId;
  peerB.pairId = pairId;

  if (peerA.res) writeSse(peerA.res, 'paired', { pairId, partner: publicPeer(peerB) });
  if (peerB.res) writeSse(peerB.res, 'paired', { pairId, partner: publicPeer(peerA) });
  broadcastDeviceLists();
  return { pairId, a: publicPeer(peerA), b: publicPeer(peerB) };
}

function requestPair(fromId, toId) {
  const from = peers.get(fromId);
  const to = peers.get(toId);
  if (!from) return { error: 'Your device session expired. Refreshing...', status: 404 };
  if (!to) return { error: 'That device is no longer nearby.', status: 404 };
  if (from.id === to.id) return { error: 'Cannot pair a device with itself.', status: 400 };

  // Instant auto-accept mode for effortless Quick Share!
  if (to.autoAccept) {
    const result = establishPair(from, to);
    return { status: 'accepted', pairId: result.pairId, partner: publicPeer(to) };
  }

  // Replace any older duplicate request between same pair
  for (const [rid, req] of requests.entries()) {
    if (req.fromId === from.id && req.toId === to.id) {
      requests.delete(rid);
    }
  }

  const requestId = crypto.randomUUID();
  requests.set(requestId, { id: requestId, fromId: from.id, toId: to.id, createdAt: Date.now() });

  if (to.res) {
    writeSse(to.res, 'pair-request', {
      requestId,
      from: publicPeer(from)
    });
  } else {
    return { error: 'That device appears offline right now.', status: 409 };
  }

  return { status: 'pending', requestId, to: publicPeer(to) };
}

function respondPair(peerId, requestId, accept) {
  const reqObj = requests.get(requestId);
  if (!reqObj) return { error: 'Connection request expired.', status: 404 };
  if (reqObj.toId !== peerId) return { error: 'Unauthorized response.', status: 403 };
  requests.delete(requestId);

  const from = peers.get(reqObj.fromId);
  const to = peers.get(reqObj.toId);
  if (!from || !to) return { error: 'The other device disconnected.', status: 404 };

  if (!accept) {
    if (from.res) writeSse(from.res, 'pair-declined', { by: publicPeer(to) });
    return { status: 'declined' };
  }

  const result = establishPair(from, to);
  return { status: 'accepted', pairId: result.pairId, partner: publicPeer(from) };
}

function breakPairByPeerId(peerId) {
  const peer = peers.get(peerId);
  if (!peer || !peer.pairId) return { ok: true };
  const pairId = peer.pairId;
  const pair = pairs.get(pairId);
  pairs.delete(pairId);
  peer.pairId = null;

  if (pair) {
    const partnerId = pair.a === peerId ? pair.b : pair.a;
    const partner = peers.get(partnerId);
    if (partner) {
      partner.pairId = null;
      if (partner.res) writeSse(partner.res, 'unpaired', { by: publicPeer(peer) });
    }
  }
  broadcastDeviceLists();
  return { ok: true };
}

function handleDirectSend(req, res, { fromId, fileName, mimeType }) {
  const sender = peers.get(fromId);
  if (!sender) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Device session not found.' }));
  }
  const partner = getPartner(fromId);
  if (!partner || !sender.pairId) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Pair with a nearby device first before sending.' }));
  }

  const transferId = crypto.randomUUID();
  const safeFileName = path.basename(String(fileName || 'file').replace(/\\/g, '/')).replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 240) || 'file';
  const tempPath = path.join(TMP_DIR, `qs-${transferId}`);

  fs.mkdirSync(TMP_DIR, { recursive: true });
  const ws = fs.createWriteStream(tempPath);
  let bytes = 0;
  let aborted = false;

  const fail = (status, msg) => {
    if (aborted) return;
    aborted = true;
    ws.destroy();
    safeUnlink(tempPath);
    if (!res.headersSent) {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: msg }));
    }
  };

  req.on('data', (chunk) => {
    if (aborted) return;
    bytes += chunk.length;
    if (!ws.write(chunk)) {
      req.pause();
      ws.once('drain', () => {
        if (!aborted) req.resume();
      });
    }
  });

  req.on('aborted', () => fail(499, 'Transfer canceled'));
  req.on('error', () => fail(500, 'Upload failed'));
  ws.on('error', () => fail(500, 'Disk write error'));

  req.on('end', () => {
    if (aborted) return;
    ws.end(() => {
      if (aborted) return;
      if (bytes === 0) {
        safeUnlink(tempPath);
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Cannot send an empty file.' }));
      }
      const record = {
        id: transferId,
        pairId: sender.pairId,
        fromId: sender.id,
        fromName: sender.name,
        toId: partner.id,
        name: safeFileName,
        mimeType: mimeType || 'application/octet-stream',
        size: bytes,
        tempPath,
        createdAt: new Date().toISOString(),
        downloaded: false
      };
      transfers.set(transferId, record);

      const payload = {
        id: record.id,
        fromId: record.fromId,
        fromName: record.fromName,
        name: record.name,
        mimeType: record.mimeType,
        size: record.size,
        createdAt: record.createdAt,
        downloadUrl: `/api/nearby/transfer/${record.id}?peerId=${encodeURIComponent(partner.id)}`
      };

      if (partner.res) {
        writeSse(partner.res, 'file-received', payload);
      }

      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ transfer: payload }));
    });
  });
}

function getTransferForPeer(transferId, peerId) {
  const rec = transfers.get(transferId);
  if (!rec) return { error: 'Transfer expired or not found.', status: 404 };
  if (rec.toId !== peerId && rec.fromId !== peerId) {
    return { error: 'Not authorized to access this transfer.', status: 403 };
  }
  if (!fs.existsSync(rec.tempPath)) {
    transfers.delete(transferId);
    return { error: 'Transfer file is no longer available.', status: 404 };
  }
  return { record: rec };
}

function cleanup() {
  const now = Date.now();
  let changed = false;

  for (const [id, peer] of peers.entries()) {
    const isLive = Boolean(peer.res && !peer.res.destroyed && !peer.res.writableEnded);
    if (!isLive && now - peer.lastSeen > PEER_TTL_MS) {
      if (peer.pairId) breakPairByPeerId(id);
      peers.delete(id);
      changed = true;
    }
  }

  for (const [rid, reqObj] of requests.entries()) {
    if (now - reqObj.createdAt > 60 * 1000) {
      requests.delete(rid);
    }
  }

  for (const [tid, rec] of transfers.entries()) {
    if (now - new Date(rec.createdAt).getTime() > TRANSFER_TTL_MS) {
      safeUnlink(rec.tempPath);
      transfers.delete(tid);
    }
  }

  if (changed) broadcastDeviceLists();
}

setInterval(cleanup, 30 * 1000).unref();

module.exports = {
  registerPeer,
  updatePeer,
  attachStream,
  requestPair,
  respondPair,
  breakPairByPeerId,
  isPeerPaired,
  handleDirectSend,
  getTransferForPeer
};
