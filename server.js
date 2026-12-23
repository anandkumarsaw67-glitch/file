'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const store = require('./lib/store');
const mime = require('./lib/mime');
const { streamZip } = require('./lib/zip');
const pair = require('./lib/pair');
const nearby = require('./lib/nearby');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');
const MAX_FILE_SIZE_BYTES = Number(process.env.MAX_FILE_SIZE_BYTES) || 2 * 1024 * 1024 * 1024; // 2 GB
const TEXT_PREVIEW_MAX_BYTES = 256 * 1024; // 256 KB
const PUBLIC_DIR = path.join(__dirname, 'public');

const STATIC_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

store.ensureDirs();
store.cleanupExpired();
setInterval(() => {
  try {
    store.cleanupExpired();
  } catch (err) {
    console.error('Cleanup error:', err.message);
  }
}, 5 * 60 * 1000).unref();

function getLanUrls(port) {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const family = typeof net.family === 'string' ? net.family : `IPv${net.family}`;
      if (family === 'IPv4' && !net.internal) {
        urls.push({ interface: name, address: net.address, url: `http://${net.address}:${port}` });
      }
    }
  }
  return urls;
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function sendError(res, status, message, extra = {}) {
  sendJson(res, status, { error: message, ...extra });
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const map = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) map[key] = decodeURIComponent(val);
  }
  return map;
}

function buildCookieHeader(name, value, maxAgeSec = 86400) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`;
}

function safeDecodeHeader(value) {
  if (!value) return '';
  try {
    return decodeURIComponent(String(value));
  } catch {
    return String(value);
  }
}

function sanitizeDisplayName(name) {
  const base = path.basename(String(name || 'file').replace(/\\/g, '/'));
  const cleaned = base.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 240);
  return cleaned || 'untitled';
}

function parseExpiration(value) {
  if (!value || value === 'never' || value === 'null') return null;
  const presets = {
    '1h': 60 * 60 * 1000,
    '6h': 6 * 60 * 60 * 1000,
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
    '30d': 30 * 24 * 60 * 60 * 1000
  };
  if (presets[value]) {
    return new Date(Date.now() + presets[value]).toISOString();
  }
  const d = new Date(value);
  if (!Number.isNaN(d.getTime()) && d.getTime() > Date.now()) {
    return d.toISOString();
  }
  return null;
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(Object.assign(new Error('Request body too large'), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function isFileUnlocked(req, file) {
  if (!file.passwordHash) return true;
  const cookies = parseCookies(req);
  const token = cookies[`bd_f_${file.code}`];
  if (store.verifyAccessToken(token, 'file', file.code, file.passwordVersion || 1)) {
    return true;
  }
  if (file.collectionId) {
    const col = store.findCollectionById(file.collectionId);
    if (col && col.passwordHash) {
      const colToken = cookies[`bd_c_${col.code}`];
      if (store.verifyAccessToken(colToken, 'col', col.code, col.passwordVersion || 1)) {
        return true;
      }
    }
  }
  return false;
}

function isCollectionUnlocked(req, col) {
  if (!col.passwordHash) return true;
  const cookies = parseCookies(req);
  const token = cookies[`bd_c_${col.code}`];
  return store.verifyAccessToken(token, 'col', col.code, col.passwordVersion || 1);
}

function sanitizeLockedFile(file) {
  return {
    id: file.id,
    code: file.code,
    name: file.name,
    size: file.size,
    mimeType: file.mimeType,
    category: file.category || mime.getCategory(file.name, file.mimeType),
    createdAt: file.createdAt,
    expiresAt: file.expiresAt || null,
    maxDownloads: file.maxDownloads || null,
    downloads: file.downloads || 0,
    hasPassword: true,
    expired: store.isFileExpired(file),
    limitReached: store.isDownloadLimitReached(file),
    sharePath: `/s/${file.code}`
  };
}

function serveStaticFile(res, filePath) {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(PUBLIC_DIR + path.sep) && resolved !== PUBLIC_DIR) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.stat(resolved, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    const contentType = STATIC_MIME[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    });
    fs.createReadStream(resolved).pipe(res);
  });
}

function streamFileWithRange(req, res, file, { asAttachment = false } = {}) {
  const diskPath = store.getFileDiskPath(file);
  if (!fs.existsSync(diskPath)) {
    return sendError(res, 404, 'File binary is missing from storage');
  }
  const stat = fs.statSync(diskPath);
  const totalSize = stat.size;
  const safeInline = !asAttachment && mime.isSafeInlineMime(file.mimeType);
  const forceDownload = asAttachment || !safeInline;
  const dispType = forceDownload ? 'attachment' : 'inline';

  const baseHeaders = {
    'Content-Type': forceDownload ? (file.mimeType || 'application/octet-stream') : file.mimeType,
    'Content-Disposition': mime.buildContentDisposition(dispType, file.name),
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': file.passwordHash ? 'private, no-store' : 'public, max-age=300'
  };

  if (forceDownload || mime.isSvgMime(file.name, file.mimeType)) {
    baseHeaders['Content-Security-Policy'] = 'sandbox';
  }

  const rangeHeader = req.headers.range;
  if (rangeHeader && !forceDownload && totalSize > 0) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (!match) {
      res.writeHead(416, { 'Content-Range': `bytes */${totalSize}` });
      return res.end();
    }
    let start = match[1] ? parseInt(match[1], 10) : NaN;
    let end = match[2] ? parseInt(match[2], 10) : NaN;

    if (Number.isNaN(start) && !Number.isNaN(end)) {
      start = Math.max(0, totalSize - end);
      end = totalSize - 1;
    } else if (!Number.isNaN(start) && Number.isNaN(end)) {
      end = totalSize - 1;
    }

    if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start > end || start >= totalSize) {
      res.writeHead(416, { 'Content-Range': `bytes */${totalSize}` });
      return res.end();
    }
    end = Math.min(end, totalSize - 1);
    const chunkSize = end - start + 1;

    res.writeHead(206, {
      ...baseHeaders,
      'Content-Range': `bytes ${start}-${end}/${totalSize}`,
      'Content-Length': chunkSize
    });
    if (req.method === 'HEAD') return res.end();
    const rs = fs.createReadStream(diskPath, { start, end });
    rs.on('error', () => res.destroy());
    res.once('close', () => rs.destroy());
    return rs.pipe(res);
  }

  res.writeHead(200, {
    ...baseHeaders,
    'Content-Length': totalSize
  });
  if (req.method === 'HEAD') return res.end();
  const rs = fs.createReadStream(diskPath);
  rs.on('error', () => res.destroy());
  res.once('close', () => rs.destroy());
  return rs.pipe(res);
}

function isRequestPaired(req) {
  const nearbyId = safeDecodeHeader(req.headers['x-nearby-id'] || '');
  if (nearbyId && nearby.isPeerPaired(nearbyId)) {
    return true;
  }
  const pairCode = safeDecodeHeader(req.headers['x-pair-code'] || '');
  const pairPeer = safeDecodeHeader(req.headers['x-pair-peer'] || '');
  if (pairCode && pairPeer && pair.isRoomPaired(pairCode, pairPeer)) {
    return true;
  }
  const cookies = parseCookies(req);
  if (cookies.bd_bt_session && pair.isBleSessionActive(cookies.bd_bt_session)) {
    return true;
  }
  return false;
}

function handleUpload(req, res, url) {
  if (!isRequestPaired(req)) {
    return sendError(res, 403, 'Pairing required: connect a Bluetooth or second device before uploading or sending files.', { reason: 'pairing_required' });
  }
  const rawName = safeDecodeHeader(req.headers['x-file-name'] || url.searchParams.get('name') || 'file');
  const displayName = sanitizeDisplayName(rawName);
  const clientMime = safeDecodeHeader(req.headers['x-file-mime'] || req.headers['content-type'] || '');
  const mimeType = mime.getMimeType(displayName, clientMime);
  const expiresRaw = safeDecodeHeader(req.headers['x-file-expires'] || url.searchParams.get('expires') || '');
  const maxDlRaw = req.headers['x-file-max-downloads'] || url.searchParams.get('maxDownloads') || '';
  const password = safeDecodeHeader(req.headers['x-file-password'] || url.searchParams.get('password') || '');
  const note = safeDecodeHeader(req.headers['x-file-note'] || url.searchParams.get('note') || '').trim().slice(0, 1000);
  const collectionId = safeDecodeHeader(req.headers['x-file-collection'] || url.searchParams.get('collectionId') || '').trim() || null;

  const contentLength = Number(req.headers['content-length'] || 0);
  if (contentLength > MAX_FILE_SIZE_BYTES) {
    return sendError(res, 413, `File exceeds the maximum allowed size of ${Math.round(MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB.`);
  }

  if (collectionId && !store.findCollectionById(collectionId)) {
    return sendError(res, 400, 'Target collection does not exist.');
  }

  const ext = path.extname(displayName).toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 12);
  const storedName = `${crypto.randomUUID()}${ext}`;
  const tmpPath = path.join(store.TMP_DIR, `${storedName}.part`);
  const finalPath = path.join(store.UPLOADS_DIR, storedName);

  const hash = crypto.createHash('sha256');
  const ws = fs.createWriteStream(tmpPath);
  let bytesWritten = 0;
  let aborted = false;
  let responded = false;

  const cleanupAndFail = (status, message) => {
    if (aborted) return;
    aborted = true;
    ws.destroy();
    store.safeUnlink(tmpPath);
    if (!responded && !res.headersSent) {
      responded = true;
      sendError(res, status, message);
    }
  };

  req.on('data', (chunk) => {
    if (aborted) return;
    bytesWritten += chunk.length;
    if (bytesWritten > MAX_FILE_SIZE_BYTES) {
      cleanupAndFail(413, `File exceeds maximum size limit (${Math.round(MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB).`);
      req.destroy();
      return;
    }
    hash.update(chunk);
    if (!ws.write(chunk)) {
      req.pause();
      ws.once('drain', () => {
        if (!aborted) req.resume();
      });
    }
  });

  req.on('aborted', () => {
    cleanupAndFail(499, 'Upload aborted by client');
  });

  req.on('error', () => {
    cleanupAndFail(500, 'Upload stream failed');
  });

  ws.on('error', () => {
    cleanupAndFail(500, 'Failed to write file to storage');
  });

  req.on('end', () => {
    if (aborted) return;
    ws.end(() => {
      if (aborted) return;
      if (bytesWritten === 0) {
        store.safeUnlink(tmpPath);
        if (!responded) {
          responded = true;
          sendError(res, 400, 'Cannot upload an empty file.');
        }
        return;
      }
      try {
        fs.renameSync(tmpPath, finalPath);
        const maxDlNum = Number(maxDlRaw);
        const entry = store.addFile({
          name: displayName,
          originalName: rawName,
          storedName,
          size: bytesWritten,
          mimeType,
          note,
          sha256: hash.digest('hex'),
          expiresAt: parseExpiration(expiresRaw),
          maxDownloads: Number.isFinite(maxDlNum) && maxDlNum > 0 ? Math.floor(maxDlNum) : null,
          password: password || '',
          collectionId
        });

        const headers = {};
        if (entry.passwordHash) {
          const token = store.createAccessToken('file', entry.code, entry.passwordVersion || 1);
          headers['Set-Cookie'] = buildCookieHeader(`bd_f_${entry.code}`, token);
        }
        responded = true;
        sendJson(res, 201, { file: store.toPublicFile(entry, { includeInternal: false }) }, headers);
      } catch (err) {
        store.safeUnlink(tmpPath);
        store.safeUnlink(finalPath);
        if (!responded) {
          responded = true;
          sendError(res, 500, 'Failed to finalize uploaded file.');
        }
      }
    });
  });
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const method = req.method;

  // GET /api/info
  if (method === 'GET' && pathname === '/api/info') {
    const reqProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || 'http';
    const reqHost = req.headers['x-forwarded-host'] || req.headers.host || '';
    return sendJson(res, 200, {
      appName: 'BeamDrop',
      port: PORT,
      maxFileSizeBytes: MAX_FILE_SIZE_BYTES,
      requirePairing: true,
      publicUrl: PUBLIC_URL || (reqProto === 'https' && reqHost ? `${reqProto}://${reqHost}` : ''),
      lanUrls: getLanUrls(PORT),
      localUrl: `http://localhost:${PORT}`
    });
  }

  // GET /api/stats
  if (method === 'GET' && pathname === '/api/stats') {
    return sendJson(res, 200, store.getStats());
  }

  // POST /api/cleanup
  if (method === 'POST' && pathname === '/api/cleanup') {
    const result = store.cleanupExpired();
    return sendJson(res, 200, { ...result, stats: store.getStats() });
  }

  // Bluetooth / Direct 2-device pairing signaling endpoints
  if (method === 'POST' && pathname === '/api/pair') {
    const body = await readJsonBody(req);
    return sendJson(res, 201, pair.createRoom(body.name));
  }

  const pairMatch = pathname.match(/^\/api\/pair\/([^/]+)\/(join|events|signal|leave)$/);
  if (pairMatch) {
    const code = decodeURIComponent(pairMatch[1]);
    const action = pairMatch[2];

    if (method === 'POST' && action === 'join') {
      const body = await readJsonBody(req);
      const result = pair.joinRoom(code, body.name);
      if (result.error) return sendError(res, result.status || 400, result.error);
      return sendJson(res, 200, result);
    }

    if (method === 'GET' && action === 'events') {
      const peerId = url.searchParams.get('peerId') || '';
      const result = pair.attachStream(code, peerId, res);
      if (result && result.error) return sendError(res, result.status || 400, result.error);
      return;
    }

    if (method === 'POST' && action === 'signal') {
      const body = await readJsonBody(req);
      if (!body.peerId || !body.type) return sendError(res, 400, 'Missing peerId or signal type.');
      const result = pair.relaySignal(code, body.peerId, { type: body.type, data: body.data });
      if (result.error) return sendError(res, result.status || 400, result.error);
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'POST' && action === 'leave') {
      const body = await readJsonBody(req);
      return sendJson(res, 200, pair.leaveRoom(code, body.peerId || ''));
    }
  }

  // Track active Web Bluetooth LE session for server-side upload gate
  if (pathname === '/api/bluetooth/session') {
    const cookies = parseCookies(req);
    if (method === 'POST') {
      const body = await readJsonBody(req);
      if (cookies.bd_bt_session) pair.clearBleSession(cookies.bd_bt_session);
      const sess = pair.registerBleSession(body.name);
      return sendJson(
        res,
        200,
        { paired: true, name: sess.name },
        { 'Set-Cookie': buildCookieHeader('bd_bt_session', sess.token, 3600) }
      );
    }
    if (method === 'DELETE') {
      if (cookies.bd_bt_session) pair.clearBleSession(cookies.bd_bt_session);
      return sendJson(
        res,
        200,
        { paired: false },
        { 'Set-Cookie': buildCookieHeader('bd_bt_session', '', 0) }
      );
    }
  }

  // Seamless Quick Share Nearby Device Discovery & Zero-Failure Direct Transfer
  if (method === 'POST' && pathname === '/api/nearby/register') {
    const body = await readJsonBody(req);
    return sendJson(res, 200, nearby.registerPeer({
      existingId: body.id,
      name: body.name,
      deviceType: body.deviceType,
      autoAccept: body.autoAccept
    }));
  }

  if (method === 'POST' && pathname === '/api/nearby/update') {
    const body = await readJsonBody(req);
    const result = nearby.updatePeer(body.id, body);
    if (result.error) return sendError(res, result.status || 400, result.error);
    return sendJson(res, 200, result);
  }

  if (method === 'GET' && pathname === '/api/nearby/events') {
    const id = url.searchParams.get('id') || '';
    const result = nearby.attachStream(id, res);
    if (result && result.error) return sendError(res, result.status || 400, result.error);
    return;
  }

  if (method === 'POST' && pathname === '/api/nearby/request') {
    const body = await readJsonBody(req);
    const result = nearby.requestPair(body.fromId, body.toId);
    if (result.error) return sendError(res, result.status || 400, result.error);
    return sendJson(res, 200, result);
  }

  if (method === 'POST' && pathname === '/api/nearby/respond') {
    const body = await readJsonBody(req);
    const result = nearby.respondPair(body.peerId, body.requestId, Boolean(body.accept));
    if (result.error) return sendError(res, result.status || 400, result.error);
    return sendJson(res, 200, result);
  }

  if (method === 'POST' && pathname === '/api/nearby/disconnect') {
    const body = await readJsonBody(req);
    return sendJson(res, 200, nearby.breakPairByPeerId(body.peerId));
  }

  if (method === 'POST' && pathname === '/api/nearby/send') {
    const fromId = safeDecodeHeader(req.headers['x-nearby-id'] || url.searchParams.get('fromId') || '');
    const rawName = safeDecodeHeader(req.headers['x-file-name'] || url.searchParams.get('name') || 'file');
    const fileMime = mime.getMimeType(rawName, safeDecodeHeader(req.headers['x-file-mime'] || req.headers['content-type'] || ''));
    return nearby.handleDirectSend(req, res, { fromId, fileName: rawName, mimeType: fileMime });
  }

  const qsMatch = pathname.match(/^\/api\/nearby\/transfer\/([^/]+)$/);
  if (qsMatch && (method === 'GET' || method === 'HEAD')) {
    const transferId = decodeURIComponent(qsMatch[1]);
    const peerId = url.searchParams.get('peerId') || safeDecodeHeader(req.headers['x-nearby-id'] || '');
    const { record, error, status } = nearby.getTransferForPeer(transferId, peerId);
    if (error) return sendError(res, status || 404, error);
    const stat = fs.statSync(record.tempPath);
    const asDl = url.searchParams.get('download') === '1';
    const safeInline = !asDl && mime.isSafeInlineMime(record.mimeType);
    const dispType = safeInline ? 'inline' : 'attachment';
    const headers = {
      'Content-Type': record.mimeType || 'application/octet-stream',
      'Content-Disposition': mime.buildContentDisposition(dispType, record.name),
      'Content-Length': stat.size,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store'
    };
    if (!safeInline || mime.isSvgMime(record.name, record.mimeType)) {
      headers['Content-Security-Policy'] = 'sandbox';
    }
    res.writeHead(200, headers);
    if (method === 'HEAD') return res.end();
    const rs = fs.createReadStream(record.tempPath);
    rs.on('error', () => res.destroy());
    res.once('close', () => rs.destroy());
    return rs.pipe(res);
  }

  // POST /api/upload
  if (method === 'POST' && pathname === '/api/upload') {
    return handleUpload(req, res, url);
  }

  // GET /api/files
  if (method === 'GET' && pathname === '/api/files') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const category = (url.searchParams.get('category') || 'all').trim().toLowerCase();
    const sort = (url.searchParams.get('sort') || 'newest').trim().toLowerCase();
    const collectionId = url.searchParams.get('collectionId') || '';

    let files = store.listFiles().filter((f) => !store.isFileExpired(f) && !store.isDownloadLimitReached(f));
    if (collectionId) {
      files = files.filter((f) => f.collectionId === collectionId);
    }
    if (category && category !== 'all') {
      files = files.filter((f) => (f.category || mime.getCategory(f.name, f.mimeType)) === category);
    }
    if (q) {
      files = files.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          (f.note && f.note.toLowerCase().includes(q)) ||
          (f.mimeType && f.mimeType.toLowerCase().includes(q)) ||
          f.code.toLowerCase().includes(q)
      );
    }

    switch (sort) {
      case 'oldest':
        files.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        break;
      case 'largest':
        files.sort((a, b) => (b.size || 0) - (a.size || 0));
        break;
      case 'smallest':
        files.sort((a, b) => (a.size || 0) - (b.size || 0));
        break;
      case 'name':
        files.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'downloads':
        files.sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
        break;
      default:
        files.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return sendJson(res, 200, {
      files: files.map((f) => ({
        ...store.toPublicFile(f, { includeInternal: false }),
        unlocked: isFileUnlocked(req, f)
      })),
      stats: store.getStats()
    });
  }

  // POST /api/files/bulk-delete
  if (method === 'POST' && pathname === '/api/files/bulk-delete') {
    const body = await readJsonBody(req);
    const ids = Array.isArray(body.ids) ? body.ids : [];
    let deleted = 0;
    for (const id of ids) {
      if (store.deleteFile(id)) deleted++;
    }
    return sendJson(res, 200, { deleted, stats: store.getStats() });
  }

  // POST /api/files/bulk-zip
  if (method === 'POST' && pathname === '/api/files/bulk-zip') {
    const body = await readJsonBody(req);
    const ids = Array.isArray(body.ids) ? body.ids : [];
    const items = [];
    for (const id of ids) {
      const f = store.findFileById(id);
      if (!f || store.isFileExpired(f) || store.isDownloadLimitReached(f)) continue;
      if (!isFileUnlocked(req, f)) continue;
      items.push({ name: f.name, path: store.getFileDiskPath(f), mtime: f.createdAt });
    }
    if (items.length === 0) {
      return sendError(res, 404, 'No accessible files available for ZIP download.');
    }
    const zipName = sanitizeDisplayName(body.name || `beamdrop-${items.length}-files.zip`).replace(/\.zip$/i, '') + '.zip';
    await streamZip(res, items, zipName);
    return;
  }

  // /api/files/:id routes
  const fileMatch = pathname.match(/^\/api\/files\/([^/]+)(?:\/(raw|download|text|unlock))?$/);
  if (fileMatch) {
    const id = decodeURIComponent(fileMatch[1]);
    const action = fileMatch[2] || '';
    const file = store.findFileById(id);

    if (!file) {
      return sendError(res, 404, 'File not found.');
    }

    if (method === 'GET' && !action) {
      return sendJson(res, 200, {
        file: store.toPublicFile(file, { includeInternal: false }),
        unlocked: isFileUnlocked(req, file)
      });
    }

    if (method === 'POST' && action === 'unlock') {
      const body = await readJsonBody(req);
      if (!file.passwordHash || store.verifyPassword(body.password || '', file.passwordHash)) {
        const token = store.createAccessToken('file', file.code, file.passwordVersion || 1);
        return sendJson(
          res,
          200,
          { unlocked: true, file: store.toPublicFile(file, { includeInternal: false }) },
          { 'Set-Cookie': buildCookieHeader(`bd_f_${file.code}`, token) }
        );
      }
      return sendError(res, 401, 'Incorrect password. Please try again.');
    }

    if (method === 'PATCH' && !action) {
      const body = await readJsonBody(req);
      const patch = {};
      if ('name' in body) patch.name = body.name;
      if ('note' in body) patch.note = body.note;
      if ('expires' in body) patch.expiresAt = parseExpiration(body.expires);
      if ('expiresAt' in body) patch.expiresAt = body.expiresAt ? parseExpiration(body.expiresAt) : null;
      if ('maxDownloads' in body) patch.maxDownloads = body.maxDownloads;
      if ('collectionId' in body) patch.collectionId = body.collectionId;
      if (body.removePassword === true) patch.removePassword = true;
      else if (typeof body.password === 'string' && body.password.length > 0) patch.password = body.password;

      const updated = store.updateFile(id, patch);
      const headers = {};
      if (updated && updated.passwordHash && (patch.password || patch.removePassword)) {
        const token = store.createAccessToken('file', updated.code, updated.passwordVersion || 1);
        headers['Set-Cookie'] = buildCookieHeader(`bd_f_${updated.code}`, token);
      }
      return sendJson(res, 200, { file: store.toPublicFile(updated, { includeInternal: false }) }, headers);
    }

    if (method === 'DELETE' && !action) {
      store.deleteFile(id);
      return sendJson(res, 200, { deleted: true, stats: store.getStats() });
    }

    if ((method === 'GET' || method === 'HEAD') && (action === 'raw' || action === 'download')) {
      if (store.isFileExpired(file)) return sendError(res, 410, 'This file has expired.');
      if (store.isDownloadLimitReached(file)) return sendError(res, 410, 'Download limit has been reached for this file.');
      if (!isFileUnlocked(req, file)) return sendError(res, 401, 'Password required to access this file.');

      if (action === 'download' && method === 'GET') {
        store.incrementDownloads(file.id);
      }
      return streamFileWithRange(req, res, file, { asAttachment: action === 'download' });
    }

    if (method === 'GET' && action === 'text') {
      if (store.isFileExpired(file)) return sendError(res, 410, 'This file has expired.');
      if (store.isDownloadLimitReached(file)) return sendError(res, 410, 'Download limit reached.');
      if (!isFileUnlocked(req, file)) return sendError(res, 401, 'Password required.');
      if (!mime.isTextPreviewable(file.name, file.mimeType)) {
        return sendError(res, 415, 'Text preview is not available for this file type.');
      }
      const diskPath = store.getFileDiskPath(file);
      if (!fs.existsSync(diskPath)) return sendError(res, 404, 'File binary is missing.');
      const stat = fs.statSync(diskPath);
      const readBytes = Math.min(stat.size, TEXT_PREVIEW_MAX_BYTES);
      const fd = fs.openSync(diskPath, 'r');
      const buf = Buffer.alloc(readBytes);
      fs.readSync(fd, buf, 0, readBytes, 0);
      fs.closeSync(fd);
      return sendJson(res, 200, {
        text: buf.toString('utf8'),
        truncated: stat.size > TEXT_PREVIEW_MAX_BYTES,
        totalBytes: stat.size,
        previewBytes: readBytes
      });
    }
  }

  // /api/share/:code
  const shareMatch = pathname.match(/^\/api\/share\/([^/]+)(?:\/(unlock))?$/);
  if (shareMatch) {
    const code = decodeURIComponent(shareMatch[1]);
    const action = shareMatch[2] || '';
    const file = store.findFileByCode(code);
    if (!file) return sendError(res, 404, 'This share link does not exist or the file was deleted.');

    if (method === 'GET' && !action) {
      if (store.isFileExpired(file)) {
        return sendError(res, 410, 'This share link has expired.', { reason: 'expired' });
      }
      if (store.isDownloadLimitReached(file)) {
        return sendError(res, 410, 'This file has reached its maximum download limit.', { reason: 'limit_reached' });
      }
      const unlocked = isFileUnlocked(req, file);
      if (!unlocked) {
        return sendJson(res, 200, {
          locked: true,
          file: sanitizeLockedFile(file)
        });
      }
      return sendJson(res, 200, {
        locked: false,
        file: store.toPublicFile(file, { includeInternal: false }),
        canTextPreview: mime.isTextPreviewable(file.name, file.mimeType),
        canSafeInline: mime.isSafeInlineMime(file.mimeType)
      });
    }

    if (method === 'POST' && action === 'unlock') {
      if (store.isFileExpired(file)) return sendError(res, 410, 'This share link has expired.');
      if (store.isDownloadLimitReached(file)) return sendError(res, 410, 'Download limit reached.');
      const body = await readJsonBody(req);
      if (!file.passwordHash || store.verifyPassword(body.password || '', file.passwordHash)) {
        const token = store.createAccessToken('file', file.code, file.passwordVersion || 1);
        return sendJson(
          res,
          200,
          {
            locked: false,
            file: store.toPublicFile(file, { includeInternal: false }),
            canTextPreview: mime.isTextPreviewable(file.name, file.mimeType),
            canSafeInline: mime.isSafeInlineMime(file.mimeType)
          },
          { 'Set-Cookie': buildCookieHeader(`bd_f_${file.code}`, token) }
        );
      }
      return sendError(res, 401, 'Incorrect password. Please try again.');
    }
  }

  // GET / POST /api/collections
  if (pathname === '/api/collections') {
    if (method === 'GET') {
      const cols = store.listCollections().map((c) => store.toPublicCollection(c));
      return sendJson(res, 200, { collections: cols });
    }
    if (method === 'POST') {
      const body = await readJsonBody(req);
      const col = store.createCollection({
        title: body.title,
        note: body.note,
        expiresAt: parseExpiration(body.expires),
        password: body.password || '',
        fileIds: Array.isArray(body.fileIds) ? body.fileIds : []
      });
      const headers = {};
      if (col.passwordHash) {
        const token = store.createAccessToken('col', col.code, col.passwordVersion || 1);
        headers['Set-Cookie'] = buildCookieHeader(`bd_c_${col.code}`, token);
      }
      return sendJson(res, 201, { collection: store.toPublicCollection(col) }, headers);
    }
  }

  // /api/collections/:idOrCode
  const colMatch = pathname.match(/^\/api\/collections\/([^/]+)(?:\/(unlock|zip))?$/);
  if (colMatch) {
    const idOrCode = decodeURIComponent(colMatch[1]);
    const action = colMatch[2] || '';
    const col = store.findCollectionById(idOrCode) || store.findCollectionByCode(idOrCode);
    if (!col) return sendError(res, 404, 'Collection not found.');

    if (method === 'GET' && !action) {
      const expired = Boolean(col.expiresAt && new Date(col.expiresAt).getTime() <= Date.now());
      if (expired) {
        return sendError(res, 410, 'This collection link has expired.', { reason: 'expired' });
      }
      const unlocked = isCollectionUnlocked(req, col);
      const pub = store.toPublicCollection(col);
      if (!unlocked) {
        return sendJson(res, 200, {
          locked: true,
          collection: {
            id: pub.id,
            code: pub.code,
            title: pub.title,
            createdAt: pub.createdAt,
            expiresAt: pub.expiresAt,
            hasPassword: true,
            fileCount: pub.fileCount,
            totalSize: pub.totalSize,
            sharePath: pub.sharePath
          }
        });
      }
      return sendJson(res, 200, { locked: false, collection: pub });
    }

    if (method === 'POST' && action === 'unlock') {
      const body = await readJsonBody(req);
      if (!col.passwordHash || store.verifyPassword(body.password || '', col.passwordHash)) {
        const token = store.createAccessToken('col', col.code, col.passwordVersion || 1);
        return sendJson(
          res,
          200,
          { locked: false, collection: store.toPublicCollection(col) },
          { 'Set-Cookie': buildCookieHeader(`bd_c_${col.code}`, token) }
        );
      }
      return sendError(res, 401, 'Incorrect password. Please try again.');
    }

    if (method === 'GET' && action === 'zip') {
      if (col.expiresAt && new Date(col.expiresAt).getTime() <= Date.now()) {
        return sendError(res, 410, 'This collection has expired.');
      }
      if (!isCollectionUnlocked(req, col)) {
        return sendError(res, 401, 'Password required to download this collection.');
      }
      const colFiles = store.listFiles().filter(
        (f) => f.collectionId === col.id && !store.isFileExpired(f) && !store.isDownloadLimitReached(f)
      );
      if (colFiles.length === 0) {
        return sendError(res, 404, 'No active files in this collection.');
      }
      for (const f of colFiles) {
        store.incrementDownloads(f.id);
      }
      const items = colFiles.map((f) => ({
        name: f.name,
        path: store.getFileDiskPath(f),
        mtime: f.createdAt
      }));
      const zipName = sanitizeDisplayName(col.title || 'collection').replace(/[^\w\- ]+/g, '_').trim() + '.zip';
      await streamZip(res, items, zipName);
      return;
    }

    if (method === 'PATCH' && !action) {
      const body = await readJsonBody(req);
      const patch = {};
      if ('title' in body) patch.title = body.title;
      if ('note' in body) patch.note = body.note;
      if ('expires' in body) patch.expiresAt = parseExpiration(body.expires);
      if (body.removePassword === true) patch.removePassword = true;
      else if (typeof body.password === 'string' && body.password.length > 0) patch.password = body.password;
      if (Array.isArray(body.addFileIds)) patch.addFileIds = body.addFileIds;
      if (Array.isArray(body.removeFileIds)) patch.removeFileIds = body.removeFileIds;
      const updated = store.updateCollection(col.id, patch);
      return sendJson(res, 200, { collection: store.toPublicCollection(updated) });
    }

    if (method === 'DELETE' && !action) {
      const deleteFiles = url.searchParams.get('deleteFiles') === 'true';
      store.deleteCollection(col.id, { deleteFiles });
      return sendJson(res, 200, { deleted: true, stats: store.getStats() });
    }
  }

  return sendError(res, 404, 'API endpoint not found.');
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (pathname.startsWith('/api/')) {
      return await handleApi(req, res, url);
    }

    if (pathname === '/' || pathname === '/index.html') {
      return serveStaticFile(res, path.join(PUBLIC_DIR, 'index.html'));
    }

    if (/^\/s\/[^/]+\/?$/.test(pathname) || /^\/c\/[^/]+\/?$/.test(pathname)) {
      return serveStaticFile(res, path.join(PUBLIC_DIR, 'share.html'));
    }

    // Serve static files from /public
    const safeRel = path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.(\/|\\|$))+/, '');
    const target = path.join(PUBLIC_DIR, safeRel);
    return serveStaticFile(res, target);
  } catch (err) {
    console.error('Server error:', err);
    if (!res.headersSent) {
      sendError(res, err.status || 500, err.message || 'Internal server error');
    } else {
      res.destroy();
    }
  }
});

server.listen(PORT, HOST, () => {
  const lan = getLanUrls(PORT);
  console.log('');
  console.log('  BeamDrop File Sharing is running');
  console.log(`  Local:   http://localhost:${PORT}`);
  for (const item of lan) {
    console.log(`  Network: ${item.url}  (${item.interface})`);
  }
  console.log(`  Max file size: ${Math.round(MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB`);
  console.log('');
});
