'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { getCategory } = require('./mime');

const DATA_DIR = path.join(__dirname, '..', 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const TMP_DIR = path.join(DATA_DIR, 'tmp');
const META_PATH = path.join(DATA_DIR, 'meta.json');
const SECRET_PATH = path.join(DATA_DIR, '.secret');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

function ensureDirs() {
  for (const dir of [DATA_DIR, UPLOADS_DIR, TMP_DIR]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadOrCreateSecret() {
  ensureDirs();
  try {
    const existing = fs.readFileSync(SECRET_PATH, 'utf8').trim();
    if (existing.length >= 32) return existing;
  } catch {
    // create new secret
  }
  const secret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_PATH, secret, { mode: 0o600 });
  return secret;
}

const HMAC_SECRET = loadOrCreateSecret();

function generateCode(length = 7) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password || ''), salt, 64);
  const stored = Buffer.from(keyHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function createAccessToken(scopeType, code, version = 1) {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24; // 24h
  const payload = Buffer.from(JSON.stringify({ t: scopeType, c: code, v: version, e: exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', HMAC_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAccessToken(token, scopeType, code, version = 1) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', HMAC_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.t !== scopeType || data.c !== code || data.v !== version) return false;
    if (typeof data.e !== 'number' || data.e < Math.floor(Date.now() / 1000)) return false;
    return true;
  } catch {
    return false;
  }
}

function loadState() {
  ensureDirs();
  try {
    const raw = fs.readFileSync(META_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      files: Array.isArray(parsed.files) ? parsed.files : [],
      collections: Array.isArray(parsed.collections) ? parsed.collections : []
    };
  } catch {
    return { files: [], collections: [] };
  }
}

let state = loadState();

function persistState() {
  ensureDirs();
  const tmpFile = `${META_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, META_PATH);
}

function uniqueCode(existingSet, length = 7) {
  let code = generateCode(length);
  while (existingSet.has(code)) {
    code = generateCode(length);
  }
  return code;
}

function isFileExpired(file, now = Date.now()) {
  if (file.expiresAt && new Date(file.expiresAt).getTime() <= now) return true;
  return false;
}

function isDownloadLimitReached(file) {
  if (file.maxDownloads && file.maxDownloads > 0 && (file.downloads || 0) >= file.maxDownloads) {
    return true;
  }
  return false;
}

function getFileDiskPath(file) {
  return path.join(UPLOADS_DIR, path.basename(file.storedName));
}

function safeUnlink(filePath) {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore cleanup error
  }
}

function toPublicFile(file, { includeInternal = true } = {}) {
  const expired = isFileExpired(file);
  const limitReached = isDownloadLimitReached(file);
  const obj = {
    id: file.id,
    code: file.code,
    name: file.name,
    originalName: file.originalName,
    size: file.size,
    mimeType: file.mimeType,
    category: file.category || getCategory(file.name, file.mimeType),
    note: file.note || '',
    sha256: file.sha256 || '',
    createdAt: file.createdAt,
    expiresAt: file.expiresAt || null,
    maxDownloads: file.maxDownloads || null,
    downloads: file.downloads || 0,
    hasPassword: Boolean(file.passwordHash),
    collectionId: file.collectionId || null,
    expired,
    limitReached,
    sharePath: `/s/${file.code}`,
    downloadPath: `/api/files/${file.id}/download`,
    rawPath: `/api/files/${file.id}/raw`
  };
  if (includeInternal) {
    obj.passwordVersion = file.passwordVersion || 1;
  }
  return obj;
}

function toPublicCollection(col) {
  const fileObjs = state.files
    .filter((f) => f.collectionId === col.id && !isFileExpired(f))
    .map((f) => toPublicFile(f, { includeInternal: false }));
  const totalSize = fileObjs.reduce((acc, f) => acc + (f.size || 0), 0);
  const expired = Boolean(col.expiresAt && new Date(col.expiresAt).getTime() <= Date.now());
  return {
    id: col.id,
    code: col.code,
    title: col.title,
    note: col.note || '',
    createdAt: col.createdAt,
    expiresAt: col.expiresAt || null,
    hasPassword: Boolean(col.passwordHash),
    expired,
    fileCount: fileObjs.length,
    totalSize,
    sharePath: `/c/${col.code}`,
    downloadZipPath: `/api/collections/${col.code}/zip`,
    files: fileObjs
  };
}

function listFiles() {
  return [...state.files].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function findFileById(id) {
  return state.files.find((f) => f.id === id) || null;
}

function findFileByCode(code) {
  return state.files.find((f) => f.code === code) || null;
}

function addFile(record) {
  const codes = new Set(state.files.map((f) => f.code));
  const id = crypto.randomUUID();
  const code = uniqueCode(codes, 7);
  const entry = {
    id,
    code,
    name: record.name,
    originalName: record.originalName,
    storedName: record.storedName,
    size: record.size,
    mimeType: record.mimeType,
    category: getCategory(record.name, record.mimeType),
    note: record.note || '',
    sha256: record.sha256 || '',
    createdAt: new Date().toISOString(),
    expiresAt: record.expiresAt || null,
    maxDownloads: record.maxDownloads ? Number(record.maxDownloads) : null,
    downloads: 0,
    passwordHash: record.password ? hashPassword(record.password) : null,
    passwordVersion: 1,
    collectionId: record.collectionId || null
  };
  state.files.push(entry);
  persistState();
  return entry;
}

function updateFile(id, patch) {
  const file = findFileById(id);
  if (!file) return null;

  if (typeof patch.name === 'string') {
    const trimmed = patch.name.trim().slice(0, 240);
    if (trimmed) {
      file.name = trimmed;
      file.category = getCategory(file.name, file.mimeType);
    }
  }
  if (typeof patch.note === 'string') {
    file.note = patch.note.trim().slice(0, 1000);
  }
  if ('expiresAt' in patch) {
    file.expiresAt = patch.expiresAt || null;
  }
  if ('maxDownloads' in patch) {
    const val = Number(patch.maxDownloads);
    file.maxDownloads = Number.isFinite(val) && val > 0 ? Math.floor(val) : null;
  }
  if ('collectionId' in patch) {
    if (patch.collectionId === null || patch.collectionId === '') {
      file.collectionId = null;
    } else if (findCollectionById(patch.collectionId)) {
      file.collectionId = patch.collectionId;
    }
  }
  if (patch.removePassword === true) {
    file.passwordHash = null;
    file.passwordVersion = (file.passwordVersion || 1) + 1;
  } else if (typeof patch.password === 'string' && patch.password.length > 0) {
    file.passwordHash = hashPassword(patch.password);
    file.passwordVersion = (file.passwordVersion || 1) + 1;
  }

  persistState();
  return file;
}

function incrementDownloads(id) {
  const file = findFileById(id);
  if (!file) return null;
  file.downloads = (file.downloads || 0) + 1;
  persistState();
  return file;
}

function deleteFile(id) {
  const idx = state.files.findIndex((f) => f.id === id);
  if (idx === -1) return null;
  const [removed] = state.files.splice(idx, 1);
  safeUnlink(getFileDiskPath(removed));
  persistState();
  return removed;
}

function listCollections() {
  return [...state.collections].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function findCollectionById(id) {
  return state.collections.find((c) => c.id === id) || null;
}

function findCollectionByCode(code) {
  return state.collections.find((c) => c.code === code) || null;
}

function createCollection({ title, note = '', expiresAt = null, password = '', fileIds = [] }) {
  const codes = new Set(state.collections.map((c) => c.code));
  const id = crypto.randomUUID();
  const code = uniqueCode(codes, 7);
  const col = {
    id,
    code,
    title: String(title || 'Shared Collection').trim().slice(0, 120) || 'Shared Collection',
    note: String(note || '').trim().slice(0, 1000),
    createdAt: new Date().toISOString(),
    expiresAt: expiresAt || null,
    passwordHash: password ? hashPassword(password) : null,
    passwordVersion: 1
  };
  state.collections.push(col);
  if (Array.isArray(fileIds)) {
    for (const fid of fileIds) {
      const f = findFileById(fid);
      if (f) f.collectionId = id;
    }
  }
  persistState();
  return col;
}

function updateCollection(id, patch) {
  const col = findCollectionById(id);
  if (!col) return null;
  if (typeof patch.title === 'string' && patch.title.trim()) {
    col.title = patch.title.trim().slice(0, 120);
  }
  if (typeof patch.note === 'string') {
    col.note = patch.note.trim().slice(0, 1000);
  }
  if ('expiresAt' in patch) {
    col.expiresAt = patch.expiresAt || null;
  }
  if (patch.removePassword === true) {
    col.passwordHash = null;
    col.passwordVersion = (col.passwordVersion || 1) + 1;
  } else if (typeof patch.password === 'string' && patch.password.length > 0) {
    col.passwordHash = hashPassword(patch.password);
    col.passwordVersion = (col.passwordVersion || 1) + 1;
  }
  if (Array.isArray(patch.addFileIds)) {
    for (const fid of patch.addFileIds) {
      const f = findFileById(fid);
      if (f) f.collectionId = col.id;
    }
  }
  if (Array.isArray(patch.removeFileIds)) {
    const removeSet = new Set(patch.removeFileIds);
    for (const f of state.files) {
      if (f.collectionId === col.id && removeSet.has(f.id)) {
        f.collectionId = null;
      }
    }
  }
  persistState();
  return col;
}

function deleteCollection(id, { deleteFiles = false } = {}) {
  const idx = state.collections.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const [removed] = state.collections.splice(idx, 1);
  if (deleteFiles) {
    const keep = [];
    for (const f of state.files) {
      if (f.collectionId === id) {
        safeUnlink(getFileDiskPath(f));
      } else {
        keep.push(f);
      }
    }
    state.files = keep;
  } else {
    for (const f of state.files) {
      if (f.collectionId === id) f.collectionId = null;
    }
  }
  persistState();
  return removed;
}

function cleanupExpired() {
  const now = Date.now();
  let removedFiles = 0;
  let removedCollections = 0;

  const remainingFiles = [];
  for (const f of state.files) {
    if (isFileExpired(f, now) || isDownloadLimitReached(f)) {
      safeUnlink(getFileDiskPath(f));
      removedFiles++;
    } else {
      remainingFiles.push(f);
    }
  }
  state.files = remainingFiles;

  const remainingCols = [];
  for (const c of state.collections) {
    if (c.expiresAt && new Date(c.expiresAt).getTime() <= now) {
      removedCollections++;
      for (const f of state.files) {
        if (f.collectionId === c.id) f.collectionId = null;
      }
    } else {
      remainingCols.push(c);
    }
  }
  state.collections = remainingCols;

  // Sweep stale temp upload files older than 2 hours
  try {
    for (const name of fs.readdirSync(TMP_DIR)) {
      const full = path.join(TMP_DIR, name);
      const st = fs.statSync(full);
      if (now - st.mtimeMs > 2 * 60 * 60 * 1000) {
        safeUnlink(full);
      }
    }
  } catch {
    // ignore
  }

  if (removedFiles > 0 || removedCollections > 0) {
    persistState();
  }
  return { removedFiles, removedCollections };
}

function getStats() {
  const now = Date.now();
  const activeFiles = state.files.filter((f) => !isFileExpired(f, now) && !isDownloadLimitReached(f));
  const totalBytes = activeFiles.reduce((acc, f) => acc + (f.size || 0), 0);
  const totalDownloads = state.files.reduce((acc, f) => acc + (f.downloads || 0), 0);
  const byCategory = { image: 0, video: 0, audio: 0, document: 0, code: 0, archive: 0, other: 0 };
  for (const f of activeFiles) {
    const cat = f.category || getCategory(f.name, f.mimeType);
    byCategory[cat] = (byCategory[cat] || 0) + 1;
  }
  return {
    totalFiles: activeFiles.length,
    totalAllFiles: state.files.length,
    totalCollections: state.collections.filter((c) => !c.expiresAt || new Date(c.expiresAt).getTime() > now).length,
    totalBytes,
    totalDownloads,
    expiredCount: state.files.length - activeFiles.length,
    byCategory
  };
}

module.exports = {
  DATA_DIR,
  UPLOADS_DIR,
  TMP_DIR,
  ensureDirs,
  verifyPassword,
  createAccessToken,
  verifyAccessToken,
  isFileExpired,
  isDownloadLimitReached,
  getFileDiskPath,
  safeUnlink,
  toPublicFile,
  toPublicCollection,
  listFiles,
  findFileById,
  findFileByCode,
  addFile,
  updateFile,
  incrementDownloads,
  deleteFile,
  listCollections,
  findCollectionById,
  findCollectionByCode,
  createCollection,
  updateCollection,
  deleteCollection,
  cleanupExpired,
  getStats
};
