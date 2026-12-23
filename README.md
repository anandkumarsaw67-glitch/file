# BeamDrop — File Sharing Web App

A fast, zero-dependency, self-hosted file sharing website for sharing **files, images, videos, audio, documents, code, and archives** over localhost or your local Wi-Fi network.

## Features

- **Multi-file drag & drop uploads** from anywhere on the page, with live progress bar, upload speed, and cancel support.
- **Streamed directly to disk** (supports large files/videos up to 2 GB by default, configurable via `MAX_FILE_SIZE_BYTES`).
- **Rich inline previews**:
  - **Images**: Crisp thumbnail grid & full-size lightbox viewer.
  - **Videos**: HTML5 player with **HTTP 206 Byte-Range streaming** for smooth scrubbing/seeking.
  - **Audio**: Built-in audio player.
  - **PDFs & Text/Code**: Embedded PDF viewer and safe UTF-8 preview (up to 256 KB).
- **Instant share links (`/s/:code`)** with dedicated distraction-free viewer pages, SHA-256 checksums, and HTML/Markdown embed snippets.
- **Collections (`/c/:code`)**: Group multiple files into a single shareable link with **Download All (.zip)** streaming archive export.
- **Privacy & Controls**:
  - Optional **password protection** (`scrypt` hashed + signed HttpOnly unlock cookie).
  - Optional **expiration** (`1h`, `6h`, `24h`, `7d`, `30d`, or never).
  - Optional **download limit** (e.g., burn-after-reading `1` download).
- **Library tools**: Search (`/` or `Ctrl+K`), category filters, sorting, Grid/List view toggle, bulk actions (Download ZIP, Group into Collection, Delete), and Light/Dark theme.
- **LAN Sharing**: Displays your machine's local network URLs so devices on the same Wi-Fi can open and exchange files directly.
- **Security hardening**: Randomized on-disk filenames (no path traversal), `X-Content-Type-Options: nosniff`, safe `attachment` + sandbox CSP for active types (`.html`, `.svg`, `.js`), atomic metadata writes.

## Quick Start

Requires Node.js 18+.

```bash
npm start
```

Open `http://localhost:3000` in your browser.

### Optional Environment Variables

- `PORT` — server port (default: `3000`)
- `HOST` — bind address (default: `0.0.0.0`)
- `MAX_FILE_SIZE_BYTES` — max single upload size in bytes (default: `2147483648` / 2 GB)

## Storage

Uploaded files and metadata are stored locally under `./data/` (`uploads/`, `tmp/`, `meta.json`, `.secret`).
