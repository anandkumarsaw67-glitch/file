'use strict';

const path = require('node:path');

const MIME_BY_EXT = {
  // Images
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.heic': 'image/heic',
  '.heif': 'image/heif',

  // Videos
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.mkv': 'video/x-matroska',
  '.wmv': 'video/x-ms-wmv',
  '.flv': 'video/x-flv',

  // Audio
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/opus',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.wma': 'audio/x-ms-wma',

  // Documents
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.markdown': 'text/markdown; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.tsv': 'text/tab-separated-values; charset=utf-8',
  '.log': 'text/plain; charset=utf-8',
  '.rtf': 'application/rtf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.odt': 'application/vnd.oasis.opendocument.text',
  '.ods': 'application/vnd.oasis.opendocument.spreadsheet',
  '.odp': 'application/vnd.oasis.opendocument.presentation',
  '.epub': 'application/epub+zip',

  // Code / Data
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.yaml': 'text/yaml; charset=utf-8',
  '.yml': 'text/yaml; charset=utf-8',
  '.toml': 'text/plain; charset=utf-8',
  '.ini': 'text/plain; charset=utf-8',
  '.env': 'text/plain; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.xhtml': 'application/xhtml+xml; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.scss': 'text/plain; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.ts': 'text/plain; charset=utf-8',
  '.tsx': 'text/plain; charset=utf-8',
  '.jsx': 'text/plain; charset=utf-8',
  '.py': 'text/plain; charset=utf-8',
  '.java': 'text/plain; charset=utf-8',
  '.c': 'text/plain; charset=utf-8',
  '.h': 'text/plain; charset=utf-8',
  '.cpp': 'text/plain; charset=utf-8',
  '.hpp': 'text/plain; charset=utf-8',
  '.cs': 'text/plain; charset=utf-8',
  '.go': 'text/plain; charset=utf-8',
  '.rs': 'text/plain; charset=utf-8',
  '.rb': 'text/plain; charset=utf-8',
  '.php': 'text/plain; charset=utf-8',
  '.sh': 'text/plain; charset=utf-8',
  '.ps1': 'text/plain; charset=utf-8',
  '.bat': 'text/plain; charset=utf-8',
  '.sql': 'text/plain; charset=utf-8',
  '.graphql': 'text/plain; charset=utf-8',

  // Archives
  '.zip': 'application/zip',
  '.rar': 'application/vnd.rar',
  '.7z': 'application/x-7z-compressed',
  '.tar': 'application/x-tar',
  '.gz': 'application/gzip',
  '.bz2': 'application/x-bzip2',
  '.xz': 'application/x-xz',
  '.iso': 'application/x-iso9660-image',

  // Fonts
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',

  // Executables / misc
  '.apk': 'application/vnd.android.package-archive',
  '.dmg': 'application/x-apple-diskimage',
  '.exe': 'application/octet-stream',
  '.msi': 'application/octet-stream',
  '.wasm': 'application/wasm'
};

const TEXT_EXTENSIONS = new Set([
  '.txt', '.md', '.markdown', '.csv', '.tsv', '.log', '.json', '.xml',
  '.yaml', '.yml', '.toml', '.ini', '.env', '.html', '.htm', '.css',
  '.scss', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.java',
  '.c', '.h', '.cpp', '.hpp', '.cs', '.go', '.rs', '.rb', '.php', '.sh',
  '.ps1', '.bat', '.sql', '.graphql', '.svg', '.gitignore', '.dockerfile'
]);

const CODE_EXTENSIONS = new Set([
  '.json', '.xml', '.yaml', '.yml', '.toml', '.ini', '.html', '.htm',
  '.css', '.scss', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py',
  '.java', '.c', '.h', '.cpp', '.hpp', '.cs', '.go', '.rs', '.rb', '.php',
  '.sh', '.ps1', '.bat', '.sql', '.graphql'
]);

const ARCHIVE_EXTENSIONS = new Set([
  '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz', '.tgz', '.iso', '.cab'
]);

const DOC_EXTENSIONS = new Set([
  '.pdf', '.txt', '.md', '.markdown', '.csv', '.tsv', '.log', '.rtf',
  '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.odt', '.ods',
  '.odp', '.epub', '.pages', '.numbers', '.key'
]);

// MIME types that can execute script/HTML in browser origin — never serve inline un-sandboxed
const UNSAFE_INLINE_MIMES = new Set([
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
  'text/xml',
  'application/xml',
  'text/javascript',
  'application/javascript'
]);

// Safe inline previewable media types
const INLINE_IMAGE_MIMES = new Set([
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif',
  'image/bmp', 'image/x-icon', 'image/tiff'
]);

function getBaseMime(mime) {
  return String(mime || 'application/octet-stream').split(';')[0].trim().toLowerCase();
}

function getMimeType(filename, clientMime) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  if (MIME_BY_EXT[ext]) return MIME_BY_EXT[ext];
  const baseClient = getBaseMime(clientMime);
  if (baseClient && baseClient !== 'application/octet-stream' && /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(baseClient)) {
    return baseClient;
  }
  return 'application/octet-stream';
}

function getCategory(filename, mime) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  const base = getBaseMime(mime);
  if (base.startsWith('image/')) return 'image';
  if (base.startsWith('video/')) return 'video';
  if (base.startsWith('audio/')) return 'audio';
  if (ARCHIVE_EXTENSIONS.has(ext) || /zip|rar|7z|tar|gzip|compressed/.test(base)) return 'archive';
  if (CODE_EXTENSIONS.has(ext)) return 'code';
  if (DOC_EXTENSIONS.has(ext) || base === 'application/pdf' || base.startsWith('text/')) return 'document';
  return 'other';
}

function isTextPreviewable(filename, mime) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  const base = getBaseMime(mime);
  if (TEXT_EXTENSIONS.has(ext)) return true;
  if (base.startsWith('text/')) return true;
  if (base === 'application/json' || base === 'application/xml') return true;
  return false;
}

function isSafeInlineMime(mime) {
  const base = getBaseMime(mime);
  if (UNSAFE_INLINE_MIMES.has(base)) return false;
  if (INLINE_IMAGE_MIMES.has(base)) return true;
  if (base.startsWith('video/')) return true;
  if (base.startsWith('audio/')) return true;
  if (base === 'application/pdf') return true;
  if (base === 'text/plain') return true;
  return false;
}

function isSvgMime(filename, mime) {
  return path.extname(String(filename || '')).toLowerCase() === '.svg' || getBaseMime(mime) === 'image/svg+xml';
}

function buildContentDisposition(type, filename) {
  const safeName = String(filename || 'download').replace(/[\r\n"]/g, '_').trim() || 'download';
  const asciiFallback = safeName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_') || 'download';
  const encoded = encodeURIComponent(safeName).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  return `${type}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

module.exports = {
  getBaseMime,
  getMimeType,
  getCategory,
  isTextPreviewable,
  isSafeInlineMime,
  isSvgMime,
  buildContentDisposition
};
