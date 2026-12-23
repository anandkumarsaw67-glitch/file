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
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>'
  };

  const state = {
    files: [],
    collections: [],
    stats: null,
    info: null,
    tab: 'files',
    category: 'all',
    sort: 'newest',
    query: '',
    view: localStorage.getItem('bd_view') || 'grid',
    collectionFilterId: null,
    selectedIds: new Set(),
    queue: [],
    previewIndex: -1,
    activeModalCleanup: null
  };

  const el = (id) => document.getElementById(id);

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

  function formatRelativeTime(iso) {
    if (!iso) return '';
    const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
    return new Date(iso).toLocaleDateString();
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

  function fileExt(name) {
    const idx = String(name || '').lastIndexOf('.');
    return idx > 0 ? name.slice(idx + 1).slice(0, 5).toUpperCase() : 'FILE';
  }

  function fullUrl(path) {
    return `${window.location.origin}${path}`;
  }

  function isSafeInlineImage(file) {
    if (!file || !file.mimeType) return false;
    const base = file.mimeType.split(';')[0].trim().toLowerCase();
    return base.startsWith('image/') && base !== 'image/svg+xml';
  }

  function toast(message, type = 'info') {
    const root = el('toastRoot');
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.textContent = message;
    root.appendChild(div);
    setTimeout(() => {
      div.style.opacity = '0';
      div.style.transition = 'opacity 0.2s';
      setTimeout(() => div.remove(), 220);
    }, 3200);
  }

  async function copyText(text, label = 'Copied to clipboard') {
    try {
      await navigator.clipboard.writeText(text);
      toast(label, 'success');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast(label, 'success');
    }
  }

  /* Theme */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('bd_theme', theme);
    el('themeBtn').innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
  }

  function initTheme() {
    const saved = localStorage.getItem('bd_theme');
    if (saved) applyTheme(saved);
    else {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      applyTheme(prefersDark ? 'dark' : 'light');
    }
  }

  /* API */
  async function api(url, options = {}) {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status, data });
    }
    return data;
  }

  function isPairingUnlocked() {
    return Boolean(window.BeamDropConnect && window.BeamDropConnect.isPaired());
  }

  function requirePairingOrOpen(message = 'Tap a nearby device or connect first to send files.') {
    if (isPairingUnlocked()) return true;
    toast(message, 'error');
    if (window.BeamDropConnect) window.BeamDropConnect.open('quick');
    return false;
  }

  function updatePairingGateUI() {
    const status = window.BeamDropConnect ? window.BeamDropConnect.getStatus() : { paired: false };
    const dropzone = el('dropzone');
    const title = el('dropzoneTitle');
    const icon = el('dropzoneIcon');
    const chooseBtn = el('chooseFilesBtn');
    const topBtn = el('topUploadBtn');
    const bar = el('pairGateBar');
    const text = el('pairGateText');
    const gateBtn = el('pairGateBtn');
    const quickDirectBtn = el('quickDirectSendBtn');
    const sub = el('maxSizeHint');

    if (!dropzone || !bar) return;

    if (status.paired) {
      dropzone.classList.remove('is-locked');
      dropzone.classList.add('is-unlocked');
      title.textContent = 'Drop files, images, or videos to share';
      icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M12 12v9"/><path d="m16 16-4-4-4 4"/></svg>';
      chooseBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg><span>Choose Files</span>';
      topBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg><span>Upload</span>';
      bar.className = 'pair-gate-bar unlocked';
      const modeLabel = status.mode === 'quick' ? 'Quick Share' : (status.mode === 'ble' ? 'Bluetooth LE' : 'Direct Pair');
      text.innerHTML = `${ICONS.check}<span>Unlocked — paired with ${esc(status.deviceName)} (${modeLabel})</span>`;
      gateBtn.textContent = 'Manage';
      if (quickDirectBtn) quickDirectBtn.classList.toggle('hidden', !status.canDirectSend);
      if (state.info) {
        const maxMB = Math.round(state.info.maxFileSizeBytes / (1024 * 1024));
        const maxLabel = maxMB >= 1024 ? `${(maxMB / 1024).toFixed(0)} GB` : `${maxMB} MB`;
        sub.textContent = `Any format up to ${maxLabel} — send directly to ${status.deviceName} or upload for a shareable link.`;
      }
    } else {
      dropzone.classList.add('is-locked');
      dropzone.classList.remove('is-unlocked');
      title.textContent = 'Connect a nearby device to unlock sharing';
      icon.innerHTML = ICONS.lock;
      chooseBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg><span>Quick Share</span>';
      topBtn.innerHTML = `${ICONS.lock}<span>Connect to Send</span>`;
      bar.className = 'pair-gate-bar locked';
      text.innerHTML = `${ICONS.lock}<span>Locked — tap a nearby device below to connect in one tap</span>`;
      gateBtn.textContent = 'Open Quick Share';
      if (quickDirectBtn) quickDirectBtn.classList.add('hidden');
      sub.textContent = 'Works like Quick Share across any network — open BeamDrop on both devices, tap the nearby device to connect, and share instantly.';
    }
  }

  async function loadInfo() {
    try {
      state.info = await api('/api/info');
      updatePairingGateUI();
      renderLanList();
    } catch {
      // ignore
    }
  }

  function renderLanList() {
    const container = el('lanUrlList');
    if (!state.info) return;
    const items = [];
    if (state.info.lanUrls && state.info.lanUrls.length > 0) {
      for (const u of state.info.lanUrls) {
        items.push(`
          <div class="copy-row">
            <input class="input" type="text" readonly value="${esc(u.url)}" title="${esc(u.interface)}">
            <button class="btn btn-sm btn-primary" type="button" data-copy-lan="${esc(u.url)}">Copy</button>
          </div>
        `);
      }
    } else {
      items.push(`<div class="copy-row"><input class="input" type="text" readonly value="${esc(state.info.localUrl)}"><button class="btn btn-sm btn-primary" type="button" data-copy-lan="${esc(state.info.localUrl)}">Copy</button></div>`);
      items.push('<p style="margin:0;font-size:12px;">No external LAN interface detected.</p>');
    }
    container.innerHTML = items.join('');
    container.querySelectorAll('[data-copy-lan]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(btn.dataset.copyLan, 'Network URL copied'));
    });
  }

  async function loadFiles() {
    const params = new URLSearchParams();
    if (state.query) params.set('q', state.query);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.sort) params.set('sort', state.sort);
    if (state.collectionFilterId) params.set('collectionId', state.collectionFilterId);

    const data = await api(`/api/files?${params.toString()}`);
    state.files = data.files || [];
    state.stats = data.stats || null;

    // prune selection for removed files
    const valid = new Set(state.files.map((f) => f.id));
    for (const id of Array.from(state.selectedIds)) {
      if (!valid.has(id)) state.selectedIds.delete(id);
    }

    renderStats();
    renderFiles();
    renderBulkBar();
  }

  async function loadCollections() {
    const data = await api('/api/collections');
    state.collections = data.collections || [];
    el('tabCollectionsCount').textContent = String(state.collections.length);
    populateCollectionSelect();
    if (state.tab === 'collections') renderCollections();
  }

  function populateCollectionSelect() {
    const sel = el('optCollection');
    const prev = sel.value;
    sel.innerHTML = '<option value="">None (individual link)</option>' +
      state.collections.filter((c) => !c.expired).map((c) => `<option value="${esc(c.id)}">${esc(c.title)} (${c.fileCount})</option>`).join('');
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  }

  function renderStats() {
    const s = state.stats;
    if (!s) return;
    el('tabFilesCount').textContent = String(s.totalFiles);
    const cleanupBtn = el('cleanupBtn');
    if (s.expiredCount > 0) {
      cleanupBtn.classList.remove('hidden');
      cleanupBtn.textContent = `Clean expired (${s.expiredCount})`;
    } else {
      cleanupBtn.classList.add('hidden');
    }

    el('statsStrip').innerHTML = `
      <span class="stat-pill">Files <strong>${s.totalFiles}</strong></span>
      <span class="stat-pill">Storage <strong>${formatBytes(s.totalBytes)}</strong></span>
      <span class="stat-pill">Images <strong>${s.byCategory.image || 0}</strong></span>
      <span class="stat-pill">Videos <strong>${s.byCategory.video || 0}</strong></span>
      <span class="stat-pill">Downloads <strong>${s.totalDownloads}</strong></span>
    `;
  }

  function renderThumbHtml(file, isRow = false) {
    const cat = file.category || 'other';
    if (file.hasPassword && !file.unlocked) {
      return `<div class="thumb-placeholder cat-${esc(cat)}">${ICONS.lock}${isRow ? '' : '<span class="thumb-ext">LOCKED</span>'}</div>`;
    }
    if (cat === 'image' && isSafeInlineImage(file)) {
      return `<img src="${esc(file.rawPath)}" alt="${esc(file.name)}" loading="lazy">`;
    }
    if (cat === 'video' && !isRow) {
      return `
        <video src="${esc(file.rawPath)}#t=0.5" preload="metadata" muted playsinline></video>
        <div class="video-play-pill">${ICONS.play}</div>
      `;
    }
    return `<div class="thumb-placeholder cat-${esc(cat)}">${ICONS[cat] || ICONS.other}${isRow ? '' : `<span class="thumb-ext">${esc(fileExt(file.name))}</span>`}</div>`;
  }

  function renderFiles() {
    const container = el('filesContainer');
    if (state.files.length === 0) {
      const msg = state.query || state.category !== 'all' || state.collectionFilterId
        ? 'No files match your current filters.'
        : 'Upload images, videos, audio, documents, or archives to get instant shareable links.';
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${ICONS.folder}</div>
          <h3>${state.query || state.category !== 'all' ? 'No matching files' : 'Your workspace is empty'}</h3>
          <p>${esc(msg)}</p>
          <button class="btn btn-primary" type="button" id="emptyUploadBtn">Upload your first file</button>
        </div>
      `;
      const btn = el('emptyUploadBtn');
      if (btn) btn.addEventListener('click', () => {
        if (!requirePairingOrOpen('Pair a Bluetooth or second device first to upload files.')) return;
        el('fileInput').click();
      });
      return;
    }

    const selectionClass = state.selectedIds.size > 0 ? 'selection-mode' : '';

    if (state.view === 'list') {
      const rows = state.files.map((f, idx) => {
        const selected = state.selectedIds.has(f.id);
        return `
          <tr class="${selected ? 'selected' : ''}" data-id="${esc(f.id)}">
            <td style="width:40px;">
              <input type="checkbox" class="row-check" data-select="${esc(f.id)}" ${selected ? 'checked' : ''} aria-label="Select ${esc(f.name)}">
            </td>
            <td>
              <div class="row-file-cell" data-preview="${idx}">
                <div class="row-thumb cat-${esc(f.category)}">${renderThumbHtml(f, true)}</div>
                <div class="row-title-wrap">
                  <div class="row-name" title="${esc(f.name)}">${esc(f.name)}</div>
                  <div class="row-sub">
                    <span class="mono">${esc(f.code)}</span>
                    ${f.hasPassword ? '<span class="badge warning">Protected</span>' : ''}
                    ${f.expiresAt ? `<span class="badge light">${esc(formatExpiry(f.expiresAt))}</span>` : ''}
                  </div>
                </div>
              </div>
            </td>
            <td>${formatBytes(f.size)}</td>
            <td style="text-transform:capitalize;color:var(--text-secondary);">${esc(f.category)}</td>
            <td>${f.downloads}${f.maxDownloads ? ` / ${f.maxDownloads}` : ''}</td>
            <td style="color:var(--text-muted);">${esc(formatRelativeTime(f.createdAt))}</td>
            <td style="text-align:right;white-space:nowrap;">
              <button class="btn btn-sm btn-ghost btn-icon" type="button" data-copy-share="${esc(f.sharePath)}" title="Copy share link">${ICONS.link}</button>
              <button class="btn btn-sm btn-ghost btn-icon" type="button" data-share-modal="${esc(f.id)}" title="Share options">${ICONS.share}</button>
              <a class="btn btn-sm btn-ghost btn-icon" href="${esc(f.downloadPath)}" title="Download">${ICONS.download}</a>
              <button class="btn btn-sm btn-ghost btn-icon" type="button" data-edit="${esc(f.id)}" title="Edit settings">${ICONS.edit}</button>
              <button class="btn btn-sm btn-ghost btn-icon" type="button" data-delete="${esc(f.id)}" title="Delete" style="color:var(--danger);">${ICONS.trash}</button>
            </td>
          </tr>
        `;
      }).join('');

      const allChecked = state.files.length > 0 && state.files.every((f) => state.selectedIds.has(f.id));
      container.innerHTML = `
        <div class="file-table-wrap">
          <table class="file-table">
            <thead>
              <tr>
                <th style="width:40px;"><input type="checkbox" id="selectAllCheck" ${allChecked ? 'checked' : ''} aria-label="Select all"></th>
                <th>Name</th>
                <th>Size</th>
                <th>Type</th>
                <th>Downloads</th>
                <th>Uploaded</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
      const allCheck = el('selectAllCheck');
      if (allCheck) {
        allCheck.addEventListener('change', () => {
          if (allCheck.checked) state.files.forEach((f) => state.selectedIds.add(f.id));
          else state.selectedIds.clear();
          renderFiles();
          renderBulkBar();
        });
      }
    } else {
      const cards = state.files.map((f, idx) => {
        const selected = state.selectedIds.has(f.id);
        return `
          <article class="file-card ${selected ? 'selected' : ''}" data-id="${esc(f.id)}">
            <button class="card-select" type="button" data-select="${esc(f.id)}" aria-label="Select ${esc(f.name)}">${selected ? ICONS.check : ''}</button>
            <div class="card-badges">
              ${f.hasPassword ? `<span class="badge" title="Password protected">${ICONS.lock}</span>` : ''}
              ${f.expiresAt ? `<span class="badge">${esc(formatExpiry(f.expiresAt))}</span>` : ''}
            </div>
            <div class="card-thumb" data-preview="${idx}">
              ${renderThumbHtml(f, false)}
            </div>
            <div class="card-body">
              <div class="card-name" data-preview="${idx}" title="${esc(f.name)}">${esc(f.name)}</div>
              <div class="card-meta">
                <span>${formatBytes(f.size)} · ${esc(formatRelativeTime(f.createdAt))}</span>
                <span>${f.downloads} dl</span>
              </div>
              <div class="card-actions">
                <div class="card-action-group">
                  <button class="btn btn-sm btn-secondary" type="button" data-copy-share="${esc(f.sharePath)}">${ICONS.link}<span>Copy Link</span></button>
                </div>
                <div class="card-action-group">
                  <button class="btn btn-sm btn-ghost btn-icon" type="button" data-share-modal="${esc(f.id)}" title="Share & embed">${ICONS.share}</button>
                  <a class="btn btn-sm btn-ghost btn-icon" href="${esc(f.downloadPath)}" title="Download">${ICONS.download}</a>
                  <button class="btn btn-sm btn-ghost btn-icon" type="button" data-edit="${esc(f.id)}" title="Settings">${ICONS.edit}</button>
                  <button class="btn btn-sm btn-ghost btn-icon" type="button" data-delete="${esc(f.id)}" title="Delete" style="color:var(--danger);">${ICONS.trash}</button>
                </div>
              </div>
            </div>
          </article>
        `;
      }).join('');
      container.innerHTML = `<div class="file-grid ${selectionClass}">${cards}</div>`;
    }

    bindFileEvents(container);
  }

  function bindFileEvents(container) {
    container.querySelectorAll('[data-select]').forEach((node) => {
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = node.dataset.select;
        if (state.selectedIds.has(id)) state.selectedIds.delete(id);
        else state.selectedIds.add(id);
        renderFiles();
        renderBulkBar();
      });
    });

    container.querySelectorAll('[data-preview]').forEach((node) => {
      node.addEventListener('click', () => {
        openPreviewModal(Number(node.dataset.preview));
      });
    });

    container.querySelectorAll('[data-copy-share]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        copyText(fullUrl(btn.dataset.copyShare), 'Share link copied');
      });
    });

    container.querySelectorAll('[data-share-modal]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const f = state.files.find((x) => x.id === btn.dataset.shareModal);
        if (f) openShareModal(f);
      });
    });

    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const f = state.files.find((x) => x.id === btn.dataset.edit);
        if (f) openEditFileModal(f);
      });
    });

    container.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const f = state.files.find((x) => x.id === btn.dataset.delete);
        if (!f) return;
        if (!window.confirm(`Delete "${f.name}" permanently?`)) return;
        try {
          await api(`/api/files/${f.id}`, { method: 'DELETE' });
          toast('File deleted', 'success');
          await Promise.all([loadFiles(), loadCollections()]);
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  function renderCollections() {
    const container = el('collectionsContainer');
    if (state.collections.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${ICONS.folder}</div>
          <h3>No collections yet</h3>
          <p>Group multiple files, images, or videos into a single shareable collection link with one-click ZIP download.</p>
          <button class="btn btn-primary" type="button" id="emptyColBtn">Create Collection</button>
        </div>
      `;
      const btn = el('emptyColBtn');
      if (btn) btn.addEventListener('click', () => openCreateCollectionModal([]));
      return;
    }

    container.innerHTML = `<div class="collection-grid">${state.collections.map((c) => {
      const thumbs = c.files.slice(0, 4).map((f) => {
        if (f.category === 'image' && isSafeInlineImage(f) && !c.hasPassword) {
          return `<div class="col-mini"><img src="${esc(f.rawPath)}" alt=""></div>`;
        }
        return `<div class="col-mini cat-${esc(f.category)}">${ICONS[f.category] || ICONS.other}</div>`;
      });
      while (thumbs.length < 4) thumbs.push('<div class="col-mini" style="opacity:0.4;">—</div>');
      return `
        <article class="collection-card">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
            <div style="min-width:0;">
              <h3 style="margin:0 0 2px;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.title)}</h3>
              <div style="font-size:12px;color:var(--text-muted);">${c.fileCount} files · ${formatBytes(c.totalSize)}${c.hasPassword ? ' · Protected' : ''}${c.expiresAt ? ` · ${esc(formatExpiry(c.expiresAt))}` : ''}</div>
            </div>
            <span class="badge light mono">${esc(c.code)}</span>
          </div>
          ${c.note ? `<div class="note-box">${esc(c.note)}</div>` : ''}
          <div class="collection-thumbs">${thumbs.join('')}</div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:auto;">
            <button class="btn btn-sm btn-primary" type="button" data-col-copy="${esc(c.sharePath)}">${ICONS.link}<span>Copy Link</span></button>
            <a class="btn btn-sm btn-secondary" href="${esc(c.sharePath)}" target="_blank" rel="noopener">${ICONS.external}<span>Open</span></a>
            <button class="btn btn-sm btn-secondary" type="button" data-col-filter="${esc(c.id)}">View Files</button>
            <a class="btn btn-sm btn-ghost btn-icon" href="${esc(c.downloadZipPath)}" title="Download ZIP">${ICONS.download}</a>
            <button class="btn btn-sm btn-ghost btn-icon" type="button" data-col-del="${esc(c.id)}" title="Delete collection" style="color:var(--danger);margin-left:auto;">${ICONS.trash}</button>
          </div>
        </article>
      `;
    }).join('')}</div>`;

    container.querySelectorAll('[data-col-copy]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(fullUrl(btn.dataset.colCopy), 'Collection link copied'));
    });
    container.querySelectorAll('[data-col-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const col = state.collections.find((x) => x.id === btn.dataset.colFilter);
        if (!col) return;
        state.collectionFilterId = col.id;
        el('collectionFilterLabel').textContent = `Showing files in collection: ${col.title}`;
        el('collectionFilterBanner').classList.remove('hidden');
        switchTab('files');
      });
    });
    container.querySelectorAll('[data-col-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const col = state.collections.find((x) => x.id === btn.dataset.colDel);
        if (!col) return;
        if (!window.confirm(`Delete collection "${col.title}"? (Files inside will be kept as standalone files.)`)) return;
        try {
          await api(`/api/collections/${col.id}`, { method: 'DELETE' });
          if (state.collectionFilterId === col.id) {
            state.collectionFilterId = null;
            el('collectionFilterBanner').classList.add('hidden');
          }
          toast('Collection deleted', 'success');
          await Promise.all([loadCollections(), loadFiles()]);
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  function renderBulkBar() {
    const bar = el('bulkBar');
    if (state.selectedIds.size === 0) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    el('bulkCount').textContent = `${state.selectedIds.size} selected`;
  }

  /* Upload Queue */
  function queueFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    if (!requirePairingOrOpen('Connect Bluetooth or a second device first before uploading files.')) return;

    const opts = {
      expires: el('optExpires').value,
      maxDownloads: el('optMaxDl').value,
      password: el('optPassword').value,
      collectionId: el('optCollection').value,
      note: el('optNote').value.trim()
    };

    for (const file of files) {
      const item = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        name: file.name,
        size: file.size,
        loaded: 0,
        progress: 0,
        speed: 0,
        status: 'uploading', // uploading | done | error | canceled
        error: '',
        result: null,
        xhr: null,
        startedAt: Date.now()
      };
      state.queue.unshift(item);
      startUpload(item, opts);
    }
    renderQueue();
  }

  function startUpload(item, opts) {
    const xhr = new XMLHttpRequest();
    item.xhr = xhr;
    xhr.open('POST', '/api/upload', true);
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(item.file.name));
    xhr.setRequestHeader('X-File-Mime', item.file.type || 'application/octet-stream');
    if (window.BeamDropConnect && window.BeamDropConnect.getUploadHeaders) {
      const pairHeaders = window.BeamDropConnect.getUploadHeaders();
      for (const [k, v] of Object.entries(pairHeaders)) {
        xhr.setRequestHeader(k, v);
      }
    }
    if (opts.expires && opts.expires !== 'never') xhr.setRequestHeader('X-File-Expires', opts.expires);
    if (opts.maxDownloads) xhr.setRequestHeader('X-File-Max-Downloads', opts.maxDownloads);
    if (opts.password) xhr.setRequestHeader('X-File-Password', encodeURIComponent(opts.password));
    if (opts.collectionId) xhr.setRequestHeader('X-File-Collection', opts.collectionId);
    if (opts.note) xhr.setRequestHeader('X-File-Note', encodeURIComponent(opts.note));

    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      item.loaded = e.loaded;
      item.progress = Math.min(100, Math.round((e.loaded / e.total) * 100));
      const elapsedSec = Math.max(0.1, (Date.now() - item.startedAt) / 1000);
      item.speed = e.loaded / elapsedSec;
      renderQueue();
    };

    xhr.onload = async () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const data = JSON.parse(xhr.responseText || '{}');
        item.status = 'done';
        item.progress = 100;
        item.result = data.file;
        renderQueue();
        toast(`Uploaded "${item.name}"`, 'success');
        await Promise.all([loadFiles(), loadCollections()]);
      } else {
        let msg = `Upload failed (${xhr.status})`;
        let reason = '';
        try {
          const parsed = JSON.parse(xhr.responseText);
          msg = parsed.error || msg;
          reason = parsed.reason || '';
        } catch {}
        item.status = 'error';
        item.error = msg;
        renderQueue();
        toast(msg, 'error');
        if (xhr.status === 403 && reason === 'pairing_required' && window.BeamDropConnect) {
          window.BeamDropConnect.open('pair');
        }
      }
    };

    xhr.onerror = () => {
      item.status = 'error';
      item.error = 'Network error during upload';
      renderQueue();
      toast(`Failed to upload "${item.name}"`, 'error');
    };

    xhr.onabort = () => {
      item.status = 'canceled';
      renderQueue();
    };

    xhr.send(item.file);
  }

  function renderQueue() {
    const section = el('uploadQueue');
    if (state.queue.length === 0) {
      section.classList.add('hidden');
      return;
    }
    section.classList.remove('hidden');

    const active = state.queue.filter((q) => q.status === 'uploading').length;
    const done = state.queue.filter((q) => q.status === 'done').length;
    el('queueSummary').textContent = active > 0
      ? `Uploading ${active} file${active > 1 ? 's' : ''}... (${done} completed)`
      : `${done} upload${done === 1 ? '' : 's'} completed`;

    const list = el('queueList');
    list.innerHTML = state.queue.map((q) => {
      let statusLabel = '';
      if (q.status === 'uploading') {
        statusLabel = `${q.progress}% · ${formatBytes(q.speed)}/s`;
      } else if (q.status === 'done') {
        statusLabel = `Done · ${formatBytes(q.size)}`;
      } else if (q.status === 'canceled') {
        statusLabel = 'Canceled';
      } else {
        statusLabel = q.error || 'Error';
      }
      const barCls = q.status === 'done' ? 'done' : q.status === 'error' || q.status === 'canceled' ? 'error' : '';
      return `
        <div class="queue-item">
          <div class="queue-info">
            <div class="queue-row-top">
              <span class="queue-name">${esc(q.name)}</span>
              <span class="queue-meta">${esc(statusLabel)}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${barCls}" style="width:${q.progress}%"></div>
            </div>
          </div>
          <div style="display:flex;gap:6px;">
            ${q.status === 'uploading' ? `<button class="btn btn-sm btn-ghost" type="button" data-q-cancel="${esc(q.id)}">Cancel</button>` : ''}
            ${q.status === 'done' && q.result ? `<button class="btn btn-sm btn-secondary" type="button" data-q-copy="${esc(q.result.sharePath)}">Copy Link</button><a class="btn btn-sm btn-ghost" href="${esc(q.result.sharePath)}" target="_blank" rel="noopener">Open</a>` : ''}
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('[data-q-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.queue.find((x) => x.id === btn.dataset.qCancel);
        if (item && item.xhr) item.xhr.abort();
      });
    });
    list.querySelectorAll('[data-q-copy]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(fullUrl(btn.dataset.qCopy), 'Share link copied'));
    });
  }

  /* Modals */
  function closeModal() {
    if (state.activeModalCleanup) {
      state.activeModalCleanup();
      state.activeModalCleanup = null;
    }
    el('modalRoot').innerHTML = '';
    state.previewIndex = -1;
  }

  function showModal(html, { onKeyDown, onMount } = {}) {
    closeModal();
    const root = el('modalRoot');
    root.innerHTML = `<div class="modal-backdrop" id="activeBackdrop">${html}</div>`;
    const backdrop = el('activeBackdrop');
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    root.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));

    const keyHandler = (e) => {
      if (e.key === 'Escape') closeModal();
      else if (onKeyDown) onKeyDown(e);
    };
    window.addEventListener('keydown', keyHandler);
    state.activeModalCleanup = () => window.removeEventListener('keydown', keyHandler);
    if (onMount) onMount(root);
  }

  function openShareModal(file) {
    const shareUrl = fullUrl(file.sharePath);
    const directUrl = fullUrl(file.rawPath);
    let embedSnippet = `[${file.name}](${shareUrl})`;
    if (file.category === 'image') embedSnippet = `![${file.name}](${directUrl})`;
    else if (file.category === 'video') embedSnippet = `<video controls src="${directUrl}"></video>`;
    else if (file.category === 'audio') embedSnippet = `<audio controls src="${directUrl}"></audio>`;

    showModal(`
      <div class="modal">
        <div class="modal-header">
          <h3 class="modal-title">Share "${esc(file.name)}"</h3>
          <button class="btn btn-ghost btn-icon btn-sm" type="button" data-close-modal>${ICONS.close}</button>
        </div>
        <div class="modal-body">
          <div class="field">
            <label>Share Page Link</label>
            <div class="copy-row">
              <input class="input" type="text" readonly value="${esc(shareUrl)}">
              <button class="btn btn-primary btn-sm" type="button" data-copy-val="${esc(shareUrl)}">Copy</button>
            </div>
          </div>
          <div class="field">
            <label>Direct File URL</label>
            <div class="copy-row">
              <input class="input" type="text" readonly value="${esc(directUrl)}">
              <button class="btn btn-secondary btn-sm" type="button" data-copy-val="${esc(directUrl)}">Copy</button>
            </div>
          </div>
          <div class="field">
            <label>Embed / Markdown Snippet</label>
            <div class="copy-row">
              <input class="input" type="text" readonly value="${esc(embedSnippet)}">
              <button class="btn btn-secondary btn-sm" type="button" data-copy-val="${esc(embedSnippet)}">Copy</button>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span class="badge light mono">Code: ${esc(file.code)}</span>
            <span class="badge light">${formatBytes(file.size)}</span>
            ${file.hasPassword ? '<span class="badge warning">Password Protected</span>' : '<span class="badge accent">Public Link</span>'}
            <span class="badge light">Expires: ${esc(formatExpiry(file.expiresAt))}</span>
          </div>
        </div>
        <div class="modal-footer">
          <a class="btn btn-secondary" href="${esc(shareUrl)}" target="_blank" rel="noopener">${ICONS.external}<span>Open Share Page</span></a>
          <button class="btn btn-primary" type="button" data-close-modal>Done</button>
        </div>
      </div>
    `, {
      onMount(root) {
        root.querySelectorAll('[data-copy-val]').forEach((btn) => {
          btn.addEventListener('click', () => copyText(btn.dataset.copyVal, 'Copied'));
        });
      }
    });
  }

  function openEditFileModal(file) {
    const colOptions = '<option value="">None</option>' + state.collections.map(
      (c) => `<option value="${esc(c.id)}" ${file.collectionId === c.id ? 'selected' : ''}>${esc(c.title)}</option>`
    ).join('');

    showModal(`
      <form class="modal" id="editFileForm">
        <div class="modal-header">
          <h3 class="modal-title">File Settings</h3>
          <button class="btn btn-ghost btn-icon btn-sm" type="button" data-close-modal>${ICONS.close}</button>
        </div>
        <div class="modal-body">
          <div id="editError" class="inline-error hidden"></div>
          <div class="field">
            <label for="efName">Display Name</label>
            <input id="efName" class="input" type="text" value="${esc(file.name)}" required>
          </div>
          <div class="field">
            <label for="efNote">Note / Description</label>
            <textarea id="efNote" class="textarea" placeholder="Add context for recipients...">${esc(file.note || '')}</textarea>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="field">
              <label for="efExpires">Update Expiration</label>
              <select id="efExpires" class="select">
                <option value="__keep__">Keep current (${esc(formatExpiry(file.expiresAt))})</option>
                <option value="never">Never expire</option>
                <option value="1h">1 hour from now</option>
                <option value="24h">24 hours from now</option>
                <option value="7d">7 days from now</option>
                <option value="30d">30 days from now</option>
              </select>
            </div>
            <div class="field">
              <label for="efMaxDl">Max Downloads</label>
              <input id="efMaxDl" class="input" type="number" min="0" placeholder="Unlimited" value="${file.maxDownloads || ''}">
            </div>
          </div>
          <div class="field">
            <label for="efCol">Collection</label>
            <select id="efCol" class="select">${colOptions}</select>
          </div>
          <div class="field">
            <label for="efPassword">${file.hasPassword ? 'Change Password (leave blank to keep)' : 'Set Password'}</label>
            <input id="efPassword" class="input" type="password" placeholder="Enter new password..." autocomplete="new-password">
          </div>
          ${file.hasPassword ? `<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;"><input type="checkbox" id="efRemovePw"> Remove password protection</label>` : ''}
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" type="button" data-close-modal>Cancel</button>
          <button class="btn btn-primary" type="submit">Save Changes</button>
        </div>
      </form>
    `, {
      onMount(root) {
        const form = root.querySelector('#editFileForm');
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = {
            name: root.querySelector('#efName').value.trim(),
            note: root.querySelector('#efNote').value,
            maxDownloads: root.querySelector('#efMaxDl').value ? Number(root.querySelector('#efMaxDl').value) : null,
            collectionId: root.querySelector('#efCol').value || null
          };
          const expVal = root.querySelector('#efExpires').value;
          if (expVal !== '__keep__') payload.expires = expVal;
          const pw = root.querySelector('#efPassword').value;
          const remPw = root.querySelector('#efRemovePw')?.checked;
          if (remPw) payload.removePassword = true;
          else if (pw) payload.password = pw;

          try {
            await api(`/api/files/${file.id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            closeModal();
            toast('File settings updated', 'success');
            await Promise.all([loadFiles(), loadCollections()]);
          } catch (err) {
            const errBox = root.querySelector('#editError');
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
          }
        });
      }
    });
  }

  function openCreateCollectionModal(initialFileIds = []) {
    showModal(`
      <form class="modal" id="newColForm">
        <div class="modal-header">
          <h3 class="modal-title">${initialFileIds.length ? `Group ${initialFileIds.length} Files into Collection` : 'Create Collection'}</h3>
          <button class="btn btn-ghost btn-icon btn-sm" type="button" data-close-modal>${ICONS.close}</button>
        </div>
        <div class="modal-body">
          <div id="colError" class="inline-error hidden"></div>
          <div class="field">
            <label for="colTitle">Collection Title</label>
            <input id="colTitle" class="input" type="text" placeholder="e.g., Trip Photos, Project Assets" required autofocus>
          </div>
          <div class="field">
            <label for="colNote">Description (optional)</label>
            <textarea id="colNote" class="textarea" placeholder="Message for anyone opening this link..."></textarea>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="field">
              <label for="colExpires">Expiration</label>
              <select id="colExpires" class="select">
                <option value="never">Never expire</option>
                <option value="1h">1 hour</option>
                <option value="24h">24 hours</option>
                <option value="7d">7 days</option>
                <option value="30d">30 days</option>
              </select>
            </div>
            <div class="field">
              <label for="colPassword">Password (optional)</label>
              <input id="colPassword" class="input" type="password" placeholder="Lock collection..." autocomplete="new-password">
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" type="button" data-close-modal>Cancel</button>
          <button class="btn btn-primary" type="submit">Create Collection</button>
        </div>
      </form>
    `, {
      onMount(root) {
        root.querySelector('#newColForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            const data = await api('/api/collections', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                title: root.querySelector('#colTitle').value.trim(),
                note: root.querySelector('#colNote').value.trim(),
                expires: root.querySelector('#colExpires').value,
                password: root.querySelector('#colPassword').value,
                fileIds: initialFileIds
              })
            });
            state.selectedIds.clear();
            closeModal();
            toast(`Collection "${data.collection.title}" created`, 'success');
            await Promise.all([loadCollections(), loadFiles()]);
            if (initialFileIds.length === 0) switchTab('collections');
          } catch (err) {
            const errBox = root.querySelector('#colError');
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
          }
        });
      }
    });
  }

  async function openPreviewModal(index) {
    if (index < 0 || index >= state.files.length) return;
    state.previewIndex = index;
    const file = state.files[index];
    const hasPrev = index > 0;
    const hasNext = index < state.files.length - 1;
    const isLocked = file.hasPassword && !file.unlocked;

    let stageHtml = '';
    if (isLocked) {
      stageHtml = `
        <div class="audio-player-card">
          <div class="lock-icon">${ICONS.lock}</div>
          <h3 style="margin:0 0 6px;">Protected File</h3>
          <p style="margin:0 0 14px;color:var(--text-muted);">Enter the password to preview or download this file.</p>
          <form id="modalUnlockForm" style="display:flex;flex-direction:column;gap:10px;">
            <div id="modalUnlockErr" class="inline-error hidden"></div>
            <input id="modalUnlockPw" class="input" type="password" placeholder="Password" required autofocus>
            <button class="btn btn-primary" type="submit">Unlock Preview</button>
          </form>
        </div>
      `;
    } else if (file.category === 'image' && isSafeInlineImage(file)) {
      stageHtml = `<img src="${esc(file.rawPath)}" alt="${esc(file.name)}">`;
    } else if (file.category === 'video') {
      stageHtml = `<video controls autoplay playsinline src="${esc(file.rawPath)}"></video>`;
    } else if (file.category === 'audio') {
      stageHtml = `
        <div class="audio-player-card">
          <div class="audio-disc">${ICONS.audio}</div>
          <h3 style="margin:0 0 4px;word-break:break-word;">${esc(file.name)}</h3>
          <p style="margin:0;color:var(--text-muted);font-size:13px;">${formatBytes(file.size)} · ${esc(file.mimeType)}</p>
          <audio controls autoplay src="${esc(file.rawPath)}"></audio>
        </div>
      `;
    } else if (file.mimeType && file.mimeType.startsWith('application/pdf')) {
      stageHtml = `<iframe src="${esc(file.rawPath)}" title="${esc(file.name)}"></iframe>`;
    } else {
      stageHtml = `<div id="textStageWrap" style="width:100%;display:flex;align-items:center;justify-content:center;">
        <div class="audio-player-card">
          <div class="audio-disc cat-${esc(file.category)}">${ICONS[file.category] || ICONS.other}</div>
          <h3 style="margin:0 0 4px;word-break:break-word;">${esc(file.name)}</h3>
          <p style="margin:0 0 18px;color:var(--text-muted);font-size:13px;">${formatBytes(file.size)} · ${esc(file.mimeType)}</p>
          <a class="btn btn-primary" href="${esc(file.downloadPath)}">${ICONS.download}<span>Download File</span></a>
        </div>
      </div>`;
    }

    showModal(`
      <div class="modal modal-lg">
        <div class="modal-header">
          <h3 class="modal-title">${esc(file.name)}</h3>
          <div style="display:flex;gap:6px;">
            <a class="btn btn-sm btn-secondary" href="${esc(file.sharePath)}" target="_blank" rel="noopener">${ICONS.external}<span>Share Page</span></a>
            <button class="btn btn-ghost btn-icon btn-sm" type="button" data-close-modal>${ICONS.close}</button>
          </div>
        </div>
        <div class="preview-layout">
          <div class="preview-stage">
            ${hasPrev ? `<button class="preview-nav-btn prev" type="button" id="prevPreviewBtn" title="Previous">${ICONS.left}</button>` : ''}
            ${stageHtml}
            ${hasNext ? `<button class="preview-nav-btn next" type="button" id="nextPreviewBtn" title="Next">${ICONS.right}</button>` : ''}
          </div>
          <aside class="preview-sidebar">
            <div style="display:flex;flex-direction:column;gap:8px;">
              <button class="btn btn-primary" type="button" id="pvCopyLink">${ICONS.link}<span>Copy Share Link</span></button>
              <a class="btn btn-secondary" href="${esc(file.downloadPath)}">${ICONS.download}<span>Download</span></a>
              <button class="btn btn-secondary" type="button" id="pvSendDevice">${ICONS.share}<span>Send to Paired Device</span></button>
              <div style="display:flex;gap:6px;">
                <button class="btn btn-secondary" style="flex:1;" type="button" id="pvEdit">${ICONS.edit}<span>Settings</span></button>
                <button class="btn btn-danger-soft" type="button" id="pvDelete" title="Delete">${ICONS.trash}</button>
              </div>
            </div>
            ${file.note ? `<div class="note-box">${esc(file.note)}</div>` : ''}
            <div class="meta-list">
              <div class="meta-row"><span class="meta-label">Size</span><span class="meta-value">${formatBytes(file.size)}</span></div>
              <div class="meta-row"><span class="meta-label">Type</span><span class="meta-value mono" style="font-size:12px;">${esc(file.mimeType)}</span></div>
              <div class="meta-row"><span class="meta-label">Share Code</span><span class="meta-value mono">${esc(file.code)}</span></div>
              <div class="meta-row"><span class="meta-label">Uploaded</span><span class="meta-value">${esc(new Date(file.createdAt).toLocaleString())}</span></div>
              <div class="meta-row"><span class="meta-label">Expires</span><span class="meta-value">${esc(formatExpiry(file.expiresAt))}</span></div>
              <div class="meta-row"><span class="meta-label">Downloads</span><span class="meta-value">${file.downloads}${file.maxDownloads ? ` / ${file.maxDownloads}` : ''}</span></div>
              ${file.sha256 ? `<div class="meta-row"><span class="meta-label">SHA-256</span><span class="meta-value mono" style="font-size:11px;cursor:pointer;" id="pvHash" title="Click to copy">${esc(file.sha256.slice(0, 20))}…</span></div>` : ''}
            </div>
          </aside>
        </div>
      </div>
    `, {
      onKeyDown(e) {
        if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
        if (e.key === 'ArrowLeft' && hasPrev) openPreviewModal(index - 1);
        if (e.key === 'ArrowRight' && hasNext) openPreviewModal(index + 1);
      },
      async onMount(root) {
        const prevBtn = root.querySelector('#prevPreviewBtn');
        const nextBtn = root.querySelector('#nextPreviewBtn');
        if (prevBtn) prevBtn.addEventListener('click', () => openPreviewModal(index - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => openPreviewModal(index + 1));
        root.querySelector('#pvCopyLink').addEventListener('click', () => copyText(fullUrl(file.sharePath), 'Share link copied'));
        root.querySelector('#pvSendDevice').addEventListener('click', () => {
          closeModal();
          if (window.BeamDropConnect) window.BeamDropConnect.sendLibraryFile(file);
        });
        root.querySelector('#pvEdit').addEventListener('click', () => openEditFileModal(file));
        root.querySelector('#pvDelete').addEventListener('click', async () => {
          if (!window.confirm(`Delete "${file.name}" permanently?`)) return;
          await api(`/api/files/${file.id}`, { method: 'DELETE' });
          closeModal();
          toast('File deleted', 'success');
          await Promise.all([loadFiles(), loadCollections()]);
        });
        const hashEl = root.querySelector('#pvHash');
        if (hashEl) hashEl.addEventListener('click', () => copyText(file.sha256, 'SHA-256 copied'));

        const unlockForm = root.querySelector('#modalUnlockForm');
        if (unlockForm) {
          unlockForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              await api(`/api/files/${file.id}/unlock`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password: root.querySelector('#modalUnlockPw').value })
              });
              file.unlocked = true;
              openPreviewModal(index);
            } catch (err) {
              const errBox = root.querySelector('#modalUnlockErr');
              errBox.textContent = err.message;
              errBox.classList.remove('hidden');
            }
          });
          return;
        }

        // Try text preview for code/docs
        if (!isLocked && ['code', 'document'].includes(file.category) && !(file.mimeType || '').startsWith('application/pdf')) {
          try {
            const txt = await api(`/api/files/${file.id}/text`);
            const wrap = root.querySelector('#textStageWrap');
            if (wrap) {
              wrap.innerHTML = `<pre class="text-preview">${esc(txt.text)}${txt.truncated ? '\n\n… (preview truncated at 256 KB — download to view full file)' : ''}</pre>`;
            }
          } catch {
            // keep default download card
          }
        }
      }
    });
  }

  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.nav-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    el('filesSection').classList.toggle('hidden', tab !== 'files');
    el('collectionsSection').classList.toggle('hidden', tab !== 'collections');
    if (tab === 'collections') loadCollections();
    else loadFiles();
  }

  function bindUi() {
    el('themeBtn').addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    // LAN popover
    el('lanBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      el('lanPopover').classList.toggle('hidden');
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.popover-anchor')) {
        el('lanPopover').classList.add('hidden');
      }
    });

    // Upload buttons (strictly gated behind Bluetooth / device pairing)
    const triggerPick = () => {
      if (!requirePairingOrOpen('Pair a Bluetooth or second device first to unlock uploads.')) return;
      el('fileInput').click();
    };
    el('chooseFilesBtn').addEventListener('click', triggerPick);
    el('topUploadBtn').addEventListener('click', triggerPick);
    const gateBtn = el('pairGateBtn');
    if (gateBtn) gateBtn.addEventListener('click', () => {
      if (window.BeamDropConnect) window.BeamDropConnect.open('quick');
    });
    const quickDirectBtn = el('quickDirectSendBtn');
    if (quickDirectBtn) quickDirectBtn.addEventListener('click', () => {
      if (window.BeamDropConnect) window.BeamDropConnect.open('quick');
    });
    el('fileInput').addEventListener('change', (e) => {
      queueFiles(e.target.files);
      e.target.value = '';
    });

    el('toggleOptionsBtn').addEventListener('click', () => {
      el('uploadOptions').classList.toggle('hidden');
    });

    el('clearDoneQueueBtn').addEventListener('click', () => {
      state.queue = state.queue.filter((q) => q.status === 'uploading');
      renderQueue();
    });

    // Drag & Drop anywhere on window
    let dragCounter = 0;
    window.addEventListener('dragenter', (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
      dragCounter++;
      el('dropOverlay').classList.remove('hidden');
      el('dropzone').classList.add('drag-active');
    });
    window.addEventListener('dragover', (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
      e.preventDefault();
    });
    window.addEventListener('dragleave', () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) {
        el('dropOverlay').classList.add('hidden');
        el('dropzone').classList.remove('drag-active');
      }
    });
    window.addEventListener('drop', (e) => {
      dragCounter = 0;
      el('dropOverlay').classList.add('hidden');
      el('dropzone').classList.remove('drag-active');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        e.preventDefault();
        queueFiles(e.dataTransfer.files);
      }
    });

    // Search
    let searchTimer = null;
    el('searchInput').addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.query = e.target.value.trim();
        loadFiles();
      }, 180);
    });
    window.addEventListener('keydown', (e) => {
      if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        el('searchInput').focus();
      }
    });

    // Tabs
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Category chips
    el('categoryChips').querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.category = chip.dataset.cat;
        el('categoryChips').querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
        loadFiles();
      });
    });

    // Sort
    el('sortSelect').addEventListener('change', (e) => {
      state.sort = e.target.value;
      loadFiles();
    });

    // View toggle
    const updateViewBtns = () => {
      document.querySelectorAll('.view-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === state.view));
    };
    updateViewBtns();
    document.querySelectorAll('.view-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.view = btn.dataset.view;
        localStorage.setItem('bd_view', state.view);
        updateViewBtns();
        renderFiles();
      });
    });

    // Collection buttons
    el('newCollectionBtn').addEventListener('click', () => openCreateCollectionModal([]));
    el('clearCollectionFilterBtn').addEventListener('click', () => {
      state.collectionFilterId = null;
      el('collectionFilterBanner').classList.add('hidden');
      loadFiles();
    });

    // Cleanup expired
    el('cleanupBtn').addEventListener('click', async () => {
      try {
        const res = await api('/api/cleanup', { method: 'POST' });
        toast(`Cleaned ${res.removedFiles} expired file(s)`, 'success');
        await Promise.all([loadFiles(), loadCollections()]);
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    // Bulk bar
    el('bulkClearBtn').addEventListener('click', () => {
      state.selectedIds.clear();
      renderFiles();
      renderBulkBar();
    });
    el('bulkCollectionBtn').addEventListener('click', () => {
      openCreateCollectionModal(Array.from(state.selectedIds));
    });
    el('bulkDeleteBtn').addEventListener('click', async () => {
      const ids = Array.from(state.selectedIds);
      if (!window.confirm(`Delete ${ids.length} selected file(s) permanently?`)) return;
      try {
        await api('/api/files/bulk-delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids })
        });
        state.selectedIds.clear();
        toast(`Deleted ${ids.length} file(s)`, 'success');
        await Promise.all([loadFiles(), loadCollections()]);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
    el('bulkZipBtn').addEventListener('click', async () => {
      const ids = Array.from(state.selectedIds);
      try {
        const res = await fetch('/api/files/bulk-zip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids, name: `beamdrop-${ids.length}-files.zip` })
        });
        if (!res.ok) throw new Error('ZIP download failed');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `beamdrop-${ids.length}-files.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast('ZIP download started', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  initTheme();
  bindUi();
  window.addEventListener('beamdrop:library-changed', () => {
    loadFiles();
    loadCollections();
  });
  window.addEventListener('beamdrop:connection-changed', updatePairingGateUI);
  updatePairingGateUI();
  loadInfo();
  loadCollections();
  loadFiles();
})();
