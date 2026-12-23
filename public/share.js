'use strict';

(() => {
  const ICONS = {
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="15" height="16" rx="3"/><path d="m17 10 5-3v10l-5-3"/></svg>',
    audio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    document: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
    archive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/></svg>',
    other: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
  };

  const root = document.getElementById('shareRoot');
  const themeBtn = document.getElementById('themeBtn');

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(b) / Math.log(1024)));
    const val = b / Math.pow(1024, i);
    return `${val >= 10 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
  }

  function formatExpiry(iso) {
    if (!iso) return 'Never';
    const ms = new Date(iso).getTime() - Date.now();
    if (ms <= 0) return 'Expired';
    const hrs = ms / 3600000;
    if (hrs < 1) return `${Math.max(1, Math.round(ms / 60000))}m left`;
    if (hrs < 24) return `${Math.round(hrs)}h left`;
    return `${Math.round(hrs / 24)}d left`;
  }

  function isSafeInlineImage(file) {
    const base = String(file.mimeType || '').split(';')[0].trim().toLowerCase();
    return base.startsWith('image/') && base !== 'image/svg+xml';
  }

  function toast(msg, type = 'info') {
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.textContent = msg;
    document.getElementById('toastRoot').appendChild(div);
    setTimeout(() => div.remove(), 3000);
  }

  async function copyText(text, label = 'Copied') {
    try {
      await navigator.clipboard.writeText(text);
      toast(label, 'success');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast(label, 'success');
    }
  }

  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem('bd_theme', t);
    themeBtn.innerHTML = t === 'dark' ? ICONS.sun : ICONS.moon;
  }
  const savedTheme = localStorage.getItem('bd_theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  applyTheme(savedTheme);
  themeBtn.addEventListener('click', () => applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));

  function renderError(title, message) {
    document.title = `${title} — BeamDrop`;
    root.innerHTML = `
      <div class="lock-card">
        <div class="lock-icon" style="background:var(--danger-soft);color:var(--danger);">${ICONS.close}</div>
        <h2 style="margin:0 0 8px;">${esc(title)}</h2>
        <p style="margin:0 0 22px;color:var(--text-muted);">${esc(message)}</p>
        <a href="/" class="btn btn-primary">Go to BeamDrop</a>
      </div>
    `;
  }

  function renderLock(title, subtitle, onSubmit) {
    document.title = `Protected — ${title} · BeamDrop`;
    root.innerHTML = `
      <div class="lock-card">
        <div class="lock-icon">${ICONS.lock}</div>
        <h2 style="margin:0 0 6px;word-break:break-word;">${esc(title)}</h2>
        <p style="margin:0 0 20px;color:var(--text-muted);">${esc(subtitle)}</p>
        <form id="unlockForm" style="display:flex;flex-direction:column;gap:12px;">
          <div id="unlockErr" class="inline-error hidden"></div>
          <input id="unlockPw" class="input" type="password" placeholder="Enter password..." required autofocus>
          <button class="btn btn-primary btn-lg" type="submit">Unlock &amp; View</button>
        </form>
      </div>
    `;
    document.getElementById('unlockForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = document.getElementById('unlockPw').value;
      const errBox = document.getElementById('unlockErr');
      errBox.classList.add('hidden');
      try {
        await onSubmit(pw);
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    });
  }

  async function loadSingleFile(code) {
    const res = await fetch(`/api/share/${encodeURIComponent(code)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return renderError(res.status === 410 ? 'Link Expired' : 'Not Found', data.error || 'Unable to load shared file.');
    }
    if (data.locked) {
      return renderLock(
        data.file.name,
        `${formatBytes(data.file.size)} · This shared file is password protected.`,
        async (password) => {
          const uRes = await fetch(`/api/share/${encodeURIComponent(code)}/unlock`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password })
          });
          const uData = await uRes.json().catch(() => ({}));
          if (!uRes.ok) throw new Error(uData.error || 'Incorrect password');
          renderSingleFile(uData.file, uData.canTextPreview);
        }
      );
    }
    renderSingleFile(data.file, data.canTextPreview);
  }

  async function renderSingleFile(file, canTextPreview) {
    document.title = `${file.name} — BeamDrop`;
    let previewHtml = '';
    if (file.category === 'image' && isSafeInlineImage(file)) {
      previewHtml = `<img src="${esc(file.rawPath)}" alt="${esc(file.name)}" id="shareImg" style="cursor:zoom-in;" title="Click to open full size">`;
    } else if (file.category === 'video') {
      previewHtml = `<video controls playsinline src="${esc(file.rawPath)}"></video>`;
    } else if (file.category === 'audio') {
      previewHtml = `
        <div class="audio-player-card">
          <div class="audio-disc">${ICONS.audio}</div>
          <h3 style="margin:0 0 4px;word-break:break-word;">${esc(file.name)}</h3>
          <p style="margin:0;color:var(--text-muted);">${formatBytes(file.size)} · ${esc(file.mimeType)}</p>
          <audio controls src="${esc(file.rawPath)}"></audio>
        </div>
      `;
    } else if ((file.mimeType || '').startsWith('application/pdf')) {
      previewHtml = `<iframe src="${esc(file.rawPath)}" title="${esc(file.name)}"></iframe>`;
    } else {
      previewHtml = `
        <div id="shareTextWrap" style="width:100%;display:flex;align-items:center;justify-content:center;">
          <div class="audio-player-card">
            <div class="audio-disc cat-${esc(file.category)}">${ICONS[file.category] || ICONS.other}</div>
            <h3 style="margin:0 0 4px;word-break:break-word;">${esc(file.name)}</h3>
            <p style="margin:0 0 18px;color:var(--text-muted);">${formatBytes(file.size)} · ${esc(file.mimeType)}</p>
            <a class="btn btn-primary btn-lg" href="${esc(file.downloadPath)}">${ICONS.download}<span>Download File</span></a>
          </div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="share-card">
        <div class="share-hero-header">
          <div class="share-title-group">
            <h1 class="share-title">${esc(file.name)}</h1>
            <div class="share-submeta">
              <span>${formatBytes(file.size)}</span>
              <span>·</span>
              <span class="mono">${esc(file.code)}</span>
              <span>·</span>
              <span>Expires: ${esc(formatExpiry(file.expiresAt))}</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-secondary" type="button" id="copyShareBtn">${ICONS.link}<span>Copy Link</span></button>
            <a class="btn btn-primary btn-lg" href="${esc(file.downloadPath)}">${ICONS.download}<span>Download</span></a>
          </div>
        </div>
        <div class="preview-layout">
          <div class="preview-stage">${previewHtml}</div>
          <aside class="preview-sidebar">
            ${file.note ? `<div class="note-box">${esc(file.note)}</div>` : ''}
            <div class="meta-list">
              <div class="meta-row"><span class="meta-label">File Size</span><span class="meta-value">${formatBytes(file.size)}</span></div>
              <div class="meta-row"><span class="meta-label">MIME Type</span><span class="meta-value mono" style="font-size:12px;">${esc(file.mimeType)}</span></div>
              <div class="meta-row"><span class="meta-label">Uploaded</span><span class="meta-value">${esc(new Date(file.createdAt).toLocaleString())}</span></div>
              <div class="meta-row"><span class="meta-label">Downloads</span><span class="meta-value">${file.downloads}${file.maxDownloads ? ` / ${file.maxDownloads}` : ''}</span></div>
              ${file.expiresAt ? `<div class="meta-row"><span class="meta-label">Expires At</span><span class="meta-value">${esc(new Date(file.expiresAt).toLocaleString())}</span></div>` : ''}
              ${file.sha256 ? `<div class="meta-row"><span class="meta-label">SHA-256 Checksum</span><span class="meta-value mono" style="font-size:11px;cursor:pointer;" id="copyHash" title="Click to copy">${esc(file.sha256.slice(0, 22))}…</span></div>` : ''}
            </div>
          </aside>
        </div>
      </div>
    `;

    document.getElementById('copyShareBtn').addEventListener('click', () => copyText(window.location.href, 'Link copied'));
    const hashEl = document.getElementById('copyHash');
    if (hashEl) hashEl.addEventListener('click', () => copyText(file.sha256, 'SHA-256 copied'));
    const imgEl = document.getElementById('shareImg');
    if (imgEl) imgEl.addEventListener('click', () => window.open(file.rawPath, '_blank', 'noopener'));

    if (canTextPreview && !(file.mimeType || '').startsWith('application/pdf') && file.category !== 'image') {
      try {
        const res = await fetch(`/api/files/${file.id}/text`);
        if (res.ok) {
          const txt = await res.json();
          const wrap = document.getElementById('shareTextWrap');
          if (wrap) {
            wrap.innerHTML = `<pre class="text-preview">${esc(txt.text)}${txt.truncated ? '\n\n… (preview truncated at 256 KB — download to view full file)' : ''}</pre>`;
          }
        }
      } catch {
        // leave default download card
      }
    }
  }

  async function loadCollection(code) {
    const res = await fetch(`/api/collections/${encodeURIComponent(code)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return renderError(res.status === 410 ? 'Collection Expired' : 'Collection Not Found', data.error || 'Unable to load collection.');
    }
    if (data.locked) {
      return renderLock(
        data.collection.title,
        `${data.collection.fileCount} files · ${formatBytes(data.collection.totalSize)} · Password protected.`,
        async (password) => {
          const uRes = await fetch(`/api/collections/${encodeURIComponent(code)}/unlock`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password })
          });
          const uData = await uRes.json().catch(() => ({}));
          if (!uRes.ok) throw new Error(uData.error || 'Incorrect password');
          renderCollection(uData.collection);
        }
      );
    }
    renderCollection(data.collection);
  }

  function renderCollection(col) {
    document.title = `${col.title} — BeamDrop`;
    const cards = col.files.map((f) => {
      let thumb = '';
      if (f.category === 'image' && isSafeInlineImage(f)) {
        thumb = `<img src="${esc(f.rawPath)}" alt="${esc(f.name)}" loading="lazy">`;
      } else if (f.category === 'video') {
        thumb = `<video src="${esc(f.rawPath)}#t=0.5" preload="metadata" muted playsinline></video><div class="video-play-pill">${ICONS.play}</div>`;
      } else {
        thumb = `<div class="thumb-placeholder cat-${esc(f.category)}">${ICONS[f.category] || ICONS.other}</div>`;
      }
      return `
        <article class="file-card">
          <a class="card-thumb" href="${esc(f.sharePath)}">${thumb}</a>
          <div class="card-body">
            <a class="card-name" href="${esc(f.sharePath)}" title="${esc(f.name)}">${esc(f.name)}</a>
            <div class="card-meta"><span>${formatBytes(f.size)}</span><span style="text-transform:capitalize;">${esc(f.category)}</span></div>
            <div class="card-actions">
              <a class="btn btn-sm btn-secondary" href="${esc(f.sharePath)}">Preview</a>
              <a class="btn btn-sm btn-primary" href="${esc(f.downloadPath)}">${ICONS.download}<span>Download</span></a>
            </div>
          </div>
        </article>
      `;
    }).join('');

    root.innerHTML = `
      <div class="share-card" style="padding-bottom:24px;">
        <div class="share-hero-header">
          <div class="share-title-group">
            <h1 class="share-title">${esc(col.title)}</h1>
            <div class="share-submeta">
              <span>${col.fileCount} file${col.fileCount === 1 ? '' : 's'}</span>
              <span>·</span>
              <span>${formatBytes(col.totalSize)}</span>
              <span>·</span>
              <span>Expires: ${esc(formatExpiry(col.expiresAt))}</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-secondary" type="button" id="copyColBtn">${ICONS.link}<span>Copy Link</span></button>
            ${col.fileCount > 0 ? `<a class="btn btn-primary btn-lg" href="${esc(col.downloadZipPath)}">${ICONS.download}<span>Download All (.zip)</span></a>` : ''}
          </div>
        </div>
        <div style="padding:0 24px;">
          ${col.note ? `<div class="note-box" style="margin-top:18px;">${esc(col.note)}</div>` : ''}
          ${col.fileCount > 0 ? `<div class="file-grid">${cards}</div>` : '<div class="empty-state"><p>This collection currently has no active files.</p></div>'}
        </div>
      </div>
    `;
    document.getElementById('copyColBtn').addEventListener('click', () => copyText(window.location.href, 'Collection link copied'));
  }

  const path = window.location.pathname;
  const singleMatch = path.match(/^\/s\/([^/]+)/);
  const colMatch = path.match(/^\/c\/([^/]+)/);
  if (singleMatch) {
    loadSingleFile(decodeURIComponent(singleMatch[1]));
  } else if (colMatch) {
    loadCollection(decodeURIComponent(colMatch[1]));
  } else {
    renderError('Invalid Link', 'The requested share URL is not valid.');
  }
})();
