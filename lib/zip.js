'use strict';

const fs = require('node:fs');

// Standard IEEE 802.3 CRC-32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32Update(crc, buf) {
  let c = crc >>> 0;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return c >>> 0;
}

function computeFileCrc32(filePath) {
  return new Promise((resolve, reject) => {
    let crc = 0xffffffff;
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => {
      crc = crc32Update(crc, chunk);
    });
    stream.on('end', () => resolve((crc ^ 0xffffffff) >>> 0));
    stream.on('error', reject);
  });
}

function toDosTimeDate(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  const year = Math.max(1980, d.getFullYear());
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const hours = d.getHours();
  const mins = d.getMinutes();
  const secs = Math.floor(d.getSeconds() / 2);
  const dosTime = (hours << 11) | (mins << 5) | secs;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

function makeUniqueEntryName(name, used) {
  const cleaned = String(name || 'file').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || 'file';
  if (!used.has(cleaned.toLowerCase())) {
    used.add(cleaned.toLowerCase());
    return cleaned;
  }
  const dot = cleaned.lastIndexOf('.');
  const base = dot > 0 ? cleaned.slice(0, dot) : cleaned;
  const ext = dot > 0 ? cleaned.slice(dot) : '';
  let n = 2;
  while (used.has(`${base} (${n})${ext}`.toLowerCase())) n++;
  const candidate = `${base} (${n})${ext}`;
  used.add(candidate.toLowerCase());
  return candidate;
}

function writeAsync(res, buf) {
  return new Promise((resolve, reject) => {
    if (res.destroyed) return reject(new Error('Response destroyed'));
    const ok = res.write(buf, (err) => {
      if (err) reject(err);
    });
    if (ok) resolve();
    else res.once('drain', resolve);
  });
}

function pipeFileToRes(filePath, res) {
  return new Promise((resolve, reject) => {
    const rs = fs.createReadStream(filePath);
    rs.on('error', reject);
    rs.on('end', resolve);
    res.once('close', () => {
      rs.destroy();
    });
    rs.pipe(res, { end: false });
  });
}

/**
 * Streams a valid ZIP archive (STORE method, supports UTF-8 filenames) straight to an HTTP response.
 * Each item: { name: string, path: string, mtime?: string|Date }
 */
async function streamZip(res, items, zipFilename) {
  const entries = [];
  const usedNames = new Set();

  for (const item of items) {
    if (!fs.existsSync(item.path)) continue;
    const stat = fs.statSync(item.path);
    const name = makeUniqueEntryName(item.name, usedNames);
    const crc = await computeFileCrc32(item.path);
    const { dosTime, dosDate } = toDosTimeDate(item.mtime || stat.mtime);
    entries.push({
      nameBuf: Buffer.from(name, 'utf8'),
      path: item.path,
      size: stat.size,
      crc,
      dosTime,
      dosDate,
      offset: 0
    });
  }

  const safeZip = String(zipFilename || 'beamdrop-files.zip').replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  const encodedZip = encodeURIComponent(String(zipFilename || 'beamdrop-files.zip'));
  res.writeHead(200, {
    'Content-Type': 'application/zip',
    'Content-Disposition': `attachment; filename="${safeZip}"; filename*=UTF-8''${encodedZip}`,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store'
  });

  let offset = 0;
  for (const e of entries) {
    e.offset = offset;
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // local file header signature
    localHeader.writeUInt16LE(20, 4);         // version needed
    localHeader.writeUInt16LE(0x0800, 6);     // UTF-8 filename flag
    localHeader.writeUInt16LE(0, 8);          // compression: STORE
    localHeader.writeUInt16LE(e.dosTime, 10);
    localHeader.writeUInt16LE(e.dosDate, 12);
    localHeader.writeUInt32LE(e.crc, 14);
    localHeader.writeUInt32LE(e.size, 18);
    localHeader.writeUInt32LE(e.size, 22);
    localHeader.writeUInt16LE(e.nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);         // extra length

    await writeAsync(res, localHeader);
    await writeAsync(res, e.nameBuf);
    await pipeFileToRes(e.path, res);
    offset += 30 + e.nameBuf.length + e.size;
  }

  const centralDirStart = offset;
  let centralDirSize = 0;
  for (const e of entries) {
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); // central dir header signature
    cd.writeUInt16LE(20, 4);         // version made by
    cd.writeUInt16LE(20, 6);         // version needed
    cd.writeUInt16LE(0x0800, 8);     // UTF-8 flag
    cd.writeUInt16LE(0, 10);         // compression: STORE
    cd.writeUInt16LE(e.dosTime, 12);
    cd.writeUInt16LE(e.dosDate, 14);
    cd.writeUInt32LE(e.crc, 16);
    cd.writeUInt32LE(e.size, 20);
    cd.writeUInt32LE(e.size, 24);
    cd.writeUInt16LE(e.nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);         // extra len
    cd.writeUInt16LE(0, 32);         // comment len
    cd.writeUInt16LE(0, 34);         // disk number
    cd.writeUInt16LE(0, 36);         // internal attrs
    cd.writeUInt32LE(0, 38);         // external attrs
    cd.writeUInt32LE(e.offset, 42);  // relative offset

    await writeAsync(res, cd);
    await writeAsync(res, e.nameBuf);
    centralDirSize += 46 + e.nameBuf.length;
  }

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirSize, 12);
  eocd.writeUInt32LE(centralDirStart, 16);
  eocd.writeUInt16LE(0, 20);
  await writeAsync(res, eocd);
  res.end();
}

module.exports = { streamZip };
