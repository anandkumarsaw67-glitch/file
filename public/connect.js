'use strict';

(() => {
  const NUS_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24d9cca9';
  const NUS_RX_CHAR = '6e400002-b5a3-f393-e0a9-e50e24d9cca9';
  const NUS_TX_CHAR = '6e400003-b5a3-f393-e0a9-e50e24d9cca9';
  const RTC_CHUNK_SIZE = 64 * 1024;
  const RTC_BUFFER_LOW = 512 * 1024;
  const BLE_CHUNK_SIZE = 160;

  const ICONS = {
    radar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>',
    bt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6.5 6.5 17.5 17.5 12 23 12 1 17.5 6.5 6.5 17.5"/></svg>',
    devices: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="14" height="10" rx="2"/><line x1="2" y1="18" x2="16" y2="18"/><rect x="17" y="9" width="5" height="11" rx="1"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="3"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>',
    tablet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>',
    desktop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>'
  };

  function detectDeviceInfo() {
    const ua = navigator.userAgent || '';
    let type = 'desktop';
    let fallback = 'Desktop PC';
    if (/iPhone/i.test(ua)) { type = 'phone'; fallback = 'iPhone'; }
    else if (/iPad/i.test(ua)) { type = 'tablet'; fallback = 'iPad'; }
    else if (/Android/i.test(ua)) {
      type = /Mobile/i.test(ua) ? 'phone' : 'tablet';
      fallback = type === 'phone' ? 'Android Phone' : 'Android Tablet';
    } else if (/Mac/i.test(ua)) { type = 'desktop'; fallback = 'Mac'; }
    else if (/Win/i.test(ua)) { type = 'desktop'; fallback = 'Windows PC'; }
    else if (/Linux/i.test(ua)) { type = 'desktop'; fallback = 'Linux PC'; }
    const saved = localStorage.getItem('bd_device_name');
    return { name: saved || fallback, type };
  }

  function iconForType(t) {
    if (t === 'phone') return ICONS.phone;
    if (t === 'tablet') return ICONS.tablet;
    return ICONS.desktop;
  }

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

  function formatCode(code) {
    const d = String(code || '').replace(/\D+/g, '');
    return d.length === 6 ? `${d.slice(0, 3)}-${d.slice(3)}` : d;
  }

  function toast(message, type = 'info') {
    const root = document.getElementById('toastRoot');
    if (!root) return;
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.textContent = message;
    root.appendChild(div);
    setTimeout(() => {
      div.style.opacity = '0';
      div.style.transition = 'opacity 0.2s';
      setTimeout(() => div.remove(), 220);
    }, 3400);
  }

  async function copyText(text, label = 'Copied') {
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

  function isLocalHostname(host) {
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' ||
      /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);
  }

  function getBestShareUrl() {
    if (state.publicUrl) return state.publicUrl;
    if (!isLocalHostname(window.location.hostname)) return window.location.origin;
    return state.lanHintUrl || window.location.origin;
  }

  function isCrossNetworkReady() {
    return Boolean(state.publicUrl || !isLocalHostname(window.location.hostname));
  }

  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  const detected = detectDeviceInfo();
  const state = {
    modalOpen: false,
    activeTab: 'quick', // 'quick' | 'pair' | 'ble'
    deviceName: detected.name,
    deviceType: detected.type,
    autoAccept: localStorage.getItem('bd_auto_accept') === 'true',
    autoDownload: localStorage.getItem('bd_auto_dl') !== 'false',
    error: '',
    publicUrl: '',
    lanHintUrl: '',

    // Quick Share (Nearby auto-discovery + reliable stream relay)
    nearbyId: sessionStorage.getItem('bd_nearby_id') || '',
    nearbySse: null,
    nearbyDevices: [],
    nearbyPartner: null,
    nearbyPendingTargetId: '',
    incomingRequest: null,

    // 6-digit Code (WebRTC DataChannel)
    roomCode: '',
    peerId: '',
    role: '',
    partnerName: '',
    pairStatus: 'idle',
    sse: null,
    pc: null,
    dc: null,
    pendingIce: [],
    sendingQueue: [],
    isSendingRtc: false,
    incomingFile: null,

    // Shared transfer log & received files
    transfers: [],
    receivedFiles: [],

    // Web Bluetooth LE
    bleDevice: null,
    bleServer: null,
    bleRxChar: null,
    bleTxChar: null,
    bleStatus: 'disconnected',
    bleSupportsTransfer: false,
    bleSending: false,
    bleCancelFlag: false,
    bleRxBuffer: null,
    bleNote: ''
  };

  function getConnectionStatus() {
    if (state.nearbyPartner) {
      return {
        paired: true,
        mode: 'quick',
        deviceName: state.nearbyPartner.name || 'Nearby Device',
        deviceType: state.nearbyPartner.deviceType || 'desktop',
        nearbyId: state.nearbyId,
        canDirectSend: true
      };
    }
    if (state.pairStatus === 'connected') {
      return {
        paired: true,
        mode: 'p2p',
        deviceName: state.partnerName || 'Second Device',
        roomCode: state.roomCode,
        peerId: state.peerId,
        canDirectSend: true
      };
    }
    if (state.bleStatus === 'connected' && state.bleDevice) {
      return {
        paired: true,
        mode: 'ble',
        deviceName: state.bleDevice.name || 'Bluetooth Device',
        canDirectSend: Boolean(state.bleSupportsTransfer)
      };
    }
    return { paired: false, mode: 'none', deviceName: '', canDirectSend: false };
  }

  function updateHeaderAndRadar() {
    const dot = document.getElementById('connectDot');
    const label = document.getElementById('bluetoothBtnLabel');
    const pill = document.getElementById('nearbyCountPill');
    const status = getConnectionStatus();

    if (dot && label && pill) {
      dot.classList.toggle('hidden', !status.paired);
      if (status.paired) {
        pill.classList.add('hidden');
        label.textContent = status.mode === 'quick' ? status.deviceName : (status.mode === 'p2p' ? 'Connected' : 'BT Paired');
      } else {
        label.textContent = 'Quick Share';
        const count = state.nearbyDevices.length;
        pill.textContent = String(count);
        pill.classList.toggle('hidden', count === 0);
      }
    }

    renderInlineRadar();
    renderIncomingPrompt();
    window.dispatchEvent(new CustomEvent('beamdrop:connection-changed', { detail: status }));
  }

  function renderInlineRadar() {
    const strip = document.getElementById('nearbyRadarStrip');
    if (!strip) return;

    const status = getConnectionStatus();
    const pills = state.nearbyDevices.map((d) => {
      const isPairedWithThis = state.nearbyPartner && state.nearbyPartner.id === d.id;
      const isPending = state.nearbyPendingTargetId === d.id;
      const cls = isPairedWithThis ? 'is-paired' : (isPending ? 'is-pending' : '');
      const sub = isPairedWithThis
        ? 'Connected — click to send'
        : isPending
          ? 'Waiting for accept…'
          : d.autoAccept
            ? 'Tap to connect instantly'
            : 'Tap to connect';
      return `
        <button class="nearby-device-btn ${cls}" type="button" data-quick-tap="${esc(d.id)}">
          <span class="nearby-avatar">${iconForType(d.deviceType)}</span>
          <span>
            <span class="nearby-name" style="display:block;">${esc(d.name)}</span>
            <span class="nearby-sub" style="display:block;">${esc(sub)}</span>
          </span>
        </button>
      `;
    }).join('');

    const shareUrl = getBestShareUrl();
    const crossNet = isCrossNetworkReady();
    const emptyMsg = status.paired
      ? `<span style="color:var(--success);font-weight:600;">Paired with ${esc(status.deviceName)} — you can now upload or send files directly!</span>`
      : `<div class="radar-empty">
           <span>No other devices visible yet. Open</span>
           <code class="mono" style="background:var(--bg-subtle);padding:2px 7px;border-radius:6px;border:1px solid var(--border);">${esc(shareUrl)}</code>
           <button class="btn btn-sm btn-ghost" type="button" id="radarCopyUrlBtn">Copy URL</button>
           <span>${crossNet ? 'on your phone or PC (works on ANY network — Wi-Fi or mobile data!).' : 'on your other device to appear here automatically. (Use a public HTTPS link to connect across different networks / 4G / 5G.)'}</span>
         </div>`;

    strip.innerHTML = `
      <div class="radar-header">
        <span class="radar-pulse-label">
          <span class="radar-dot"></span>
          <span>Nearby Devices (${state.nearbyDevices.length})</span>
        </span>
        <span style="font-size:12px;">You appear as <strong>${esc(state.deviceName)}</strong></span>
      </div>
      ${state.nearbyDevices.length > 0 ? `<div class="nearby-pills">${pills}</div>` : emptyMsg}
    `;

    strip.querySelectorAll('[data-quick-tap]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.quickTap;
        if (state.nearbyPartner && state.nearbyPartner.id === targetId) {
          openModal('quick');
        } else {
          tapNearbyDevice(targetId);
        }
      });
    });

    const copyBtn = strip.querySelector('#radarCopyUrlBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => copyText(shareUrl, 'Network URL copied — open it on your other device'));
    }
  }

  function renderIncomingPrompt() {
    const root = document.getElementById('qsPromptRoot');
    if (!root) return;
    if (!state.incomingRequest) {
      root.innerHTML = '';
      return;
    }
    const req = state.incomingRequest;
    root.innerHTML = `
      <div class="qs-prompt-card">
        <div class="qs-prompt-head">
          <div class="nearby-avatar" style="width:44px;height:44px;">${iconForType(req.from.deviceType)}</div>
          <div>
            <div style="font-weight:700;font-size:14.5px;">${esc(req.from.name)} wants to connect</div>
            <div style="font-size:12px;color:var(--text-muted);">Quick Share — accept to start sharing files</div>
          </div>
        </div>
        <div class="qs-prompt-actions">
          <button class="btn btn-secondary" type="button" id="qsDeclineBtn">Decline</button>
          <button class="btn btn-primary" type="button" id="qsAcceptBtn">Accept &amp; Connect</button>
        </div>
      </div>
    `;
    root.querySelector('#qsDeclineBtn').addEventListener('click', () => respondIncoming(false));
    root.querySelector('#qsAcceptBtn').addEventListener('click', () => respondIncoming(true));
  }

  async function postJson(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  async function initNearby() {
    try {
      const info = await fetch('/api/info').then((r) => r.json()).catch(() => null);
      if (info && info.publicUrl) {
        state.publicUrl = info.publicUrl;
      }
      if (info && info.lanUrls && info.lanUrls.length > 0) {
        state.lanHintUrl = info.lanUrls[0].url;
      } else if (info && info.localUrl) {
        state.lanHintUrl = info.localUrl;
      }
    } catch {}

    try {
      const data = await postJson('/api/nearby/register', {
        id: state.nearbyId || undefined,
        name: state.deviceName,
        deviceType: state.deviceType,
        autoAccept: state.autoAccept
      });
      state.nearbyId = data.peer.id;
      sessionStorage.setItem('bd_nearby_id', state.nearbyId);
      state.nearbyPartner = data.partner || null;
      openNearbyStream();
      updateHeaderAndRadar();
    } catch (err) {
      console.error('Nearby register failed:', err);
    }
  }

  function openNearbyStream() {
    if (state.nearbySse) {
      try { state.nearbySse.close(); } catch {}
    }
    if (!state.nearbyId) return;
    const sse = new EventSource(`/api/nearby/events?id=${encodeURIComponent(state.nearbyId)}`);
    state.nearbySse = sse;

    sse.addEventListener('hello', (evt) => {
      const data = JSON.parse(evt.data || '{}');
      state.nearbyPartner = data.partner || null;
      updateHeaderAndRadar();
      if (state.modalOpen) renderModalContent();
    });

    sse.addEventListener('devices', (evt) => {
      const data = JSON.parse(evt.data || '{}');
      state.nearbyDevices = Array.isArray(data.devices) ? data.devices : [];
      if (state.nearbyPendingTargetId && !state.nearbyDevices.some((d) => d.id === state.nearbyPendingTargetId)) {
        state.nearbyPendingTargetId = '';
      }
      updateHeaderAndRadar();
      if (state.modalOpen && state.activeTab === 'quick') renderModalContent();
    });

    sse.addEventListener('pair-request', (evt) => {
      const data = JSON.parse(evt.data || '{}');
      state.incomingRequest = data;
      toast(`${data.from.name} wants to connect`, 'info');
      renderIncomingPrompt();
    });

    sse.addEventListener('paired', (evt) => {
      const data = JSON.parse(evt.data || '{}');
      state.nearbyPartner = data.partner;
      state.nearbyPendingTargetId = '';
      state.incomingRequest = null;
      state.error = '';
      toast(`Connected to ${data.partner.name}!`, 'success');
      updateHeaderAndRadar();
      if (state.modalOpen) renderModalContent();
    });

    sse.addEventListener('pair-declined', (evt) => {
      const data = JSON.parse(evt.data || '{}');
      state.nearbyPendingTargetId = '';
      toast(`${data.by ? data.by.name : 'Device'} declined the connection`, 'error');
      updateHeaderAndRadar();
      if (state.modalOpen) renderModalContent();
    });

    sse.addEventListener('partner-updated', (evt) => {
      const data = JSON.parse(evt.data || '{}');
      if (data.partner) state.nearbyPartner = data.partner;
      updateHeaderAndRadar();
      if (state.modalOpen) renderModalContent();
    });

    sse.addEventListener('unpaired', () => {
      state.nearbyPartner = null;
      state.nearbyPendingTargetId = '';
      toast('Device disconnected', 'info');
      updateHeaderAndRadar();
      if (state.modalOpen) renderModalContent();
    });

    sse.addEventListener('file-received', (evt) => {
      const item = JSON.parse(evt.data || '{}');
      const rec = {
        id: item.id,
        name: item.name,
        size: item.size,
        mimeType: item.mimeType || 'application/octet-stream',
        url: item.downloadUrl,
        dlUrl: `${item.downloadUrl}&download=1`,
        fromName: item.fromName || 'Nearby Device',
        createdAt: item.createdAt
      };
      state.receivedFiles.unshift(rec);
      state.transfers.unshift({
        id: `qs-rx-${item.id}`,
        direction: 'recv',
        via: 'quick',
        name: item.name,
        size: item.size,
        loaded: item.size,
        speed: 0,
        status: 'done',
        error: ''
      });
      toast(`Received "${item.name}" from ${rec.fromName}!`, 'success');
      if (state.autoDownload) {
        triggerDownload(rec.dlUrl, rec.name);
      }
      if (!state.modalOpen) {
        openModal('quick');
      } else {
        renderModalContent();
      }
    });

    sse.onerror = () => {
      setTimeout(async () => {
        if (sse.readyState === EventSource.CLOSED) {
          state.nearbyId = '';
          sessionStorage.removeItem('bd_nearby_id');
          await initNearby();
        }
      }, 2000);
    };
  }

  async function tapNearbyDevice(targetId) {
    if (!state.nearbyId) return;
    setError('');
    state.nearbyPendingTargetId = targetId;
    updateHeaderAndRadar();
    if (state.modalOpen) renderModalContent();
    try {
      const res = await postJson('/api/nearby/request', {
        fromId: state.nearbyId,
        toId: targetId
      });
      if (res.status === 'accepted') {
        state.nearbyPartner = res.partner;
        state.nearbyPendingTargetId = '';
      } else {
        toast(`Waiting for ${res.to ? res.to.name : 'device'} to accept...`, 'info');
      }
      updateHeaderAndRadar();
      if (state.modalOpen) renderModalContent();
    } catch (err) {
      state.nearbyPendingTargetId = '';
      setError(err.message);
      updateHeaderAndRadar();
    }
  }

  async function respondIncoming(accept) {
    const req = state.incomingRequest;
    if (!req) return;
    state.incomingRequest = null;
    renderIncomingPrompt();
    try {
      const res = await postJson('/api/nearby/respond', {
        peerId: state.nearbyId,
        requestId: req.requestId,
        accept
      });
      if (accept && res.partner) {
        state.nearbyPartner = res.partner;
        updateHeaderAndRadar();
        openModal('quick');
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function disconnectNearby() {
    if (!state.nearbyId) return;
    await postJson('/api/nearby/disconnect', { peerId: state.nearbyId }).catch(() => {});
    state.nearbyPartner = null;
    state.nearbyPendingTargetId = '';
    toast('Disconnected', 'info');
    updateHeaderAndRadar();
    if (state.modalOpen) renderModalContent();
  }

  async function syncDeviceProfile() {
    if (!state.nearbyId) return;
    try {
      await postJson('/api/nearby/update', {
        id: state.nearbyId,
        name: state.deviceName,
        deviceType: state.deviceType,
        autoAccept: state.autoAccept
      });
      updateHeaderAndRadar();
    } catch {}
  }

  function sendFilesViaQuickShare(fileList) {
    if (!state.nearbyPartner || !state.nearbyId) {
      toast('Connect to a nearby device first', 'error');
      return;
    }
    for (const file of Array.from(fileList || [])) {
      const transfer = {
        id: `qs-tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        direction: 'send',
        via: 'quick',
        name: file.name,
        size: file.size,
        loaded: 0,
        speed: 0,
        status: 'active',
        error: ''
      };
      state.transfers.unshift(transfer);
      const startedAt = Date.now();
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/nearby/send', true);
      xhr.setRequestHeader('X-Nearby-Id', state.nearbyId);
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
      xhr.setRequestHeader('X-File-Mime', file.type || 'application/octet-stream');

      xhr.upload.onprogress = (e) => {
        if (!e.lengthComputable) return;
        transfer.loaded = e.loaded;
        transfer.speed = e.loaded / Math.max(0.1, (Date.now() - startedAt) / 1000);
        if (state.modalOpen) updateTransfersDOM();
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          transfer.loaded = file.size;
          transfer.status = 'done';
          toast(`Sent "${file.name}" to ${state.nearbyPartner ? state.nearbyPartner.name : 'device'}!`, 'success');
        } else {
          let msg = `Send failed (${xhr.status})`;
          try { msg = JSON.parse(xhr.responseText).error || msg; } catch {}
          transfer.status = 'error';
          transfer.error = msg;
          toast(msg, 'error');
        }
        if (state.modalOpen) updateTransfersDOM();
      };
      xhr.onerror = () => {
        transfer.status = 'error';
        transfer.error = 'Network error';
        if (state.modalOpen) updateTransfersDOM();
      };
      xhr.send(file);
    }
    if (state.modalOpen) renderModalContent();
  }

  /* ---------------- 6-digit Code Direct Pair (WebRTC DataChannel) ---------------- */
  async function sendSignal(type, data) {
    if (!state.roomCode || !state.peerId) return;
    await postJson(`/api/pair/${state.roomCode}/signal`, { peerId: state.peerId, type, data });
  }

  function closePeerConnection() {
    if (state.dc) { try { state.dc.close(); } catch {} state.dc = null; }
    if (state.pc) { try { state.pc.close(); } catch {} state.pc = null; }
    state.pendingIce = [];
    state.incomingFile = null;
    state.isSendingRtc = false;
  }

  async function disconnectPair({ silent = false } = {}) {
    const code = state.roomCode;
    const pid = state.peerId;
    if (state.sse) { try { state.sse.close(); } catch {} state.sse = null; }
    closePeerConnection();
    state.roomCode = '';
    state.peerId = '';
    state.role = '';
    state.partnerName = '';
    state.pairStatus = 'idle';
    state.sendingQueue = [];
    updateHeaderAndRadar();
    if (code && pid) {
      fetch(`/api/pair/${code}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ peerId: pid }),
        keepalive: true
      }).catch(() => {});
    }
    if (!silent) toast('Disconnected from code pairing', 'info');
    if (state.modalOpen) renderModalContent();
  }

  function setupDataChannel(dc) {
    state.dc = dc;
    dc.binaryType = 'arraybuffer';
    dc.bufferedAmountLowThreshold = RTC_BUFFER_LOW;
    dc.onopen = () => {
      state.pairStatus = 'connected';
      state.error = '';
      updateHeaderAndRadar();
      toast(`Connected with ${state.partnerName || 'second device'}!`, 'success');
      if (state.modalOpen) renderModalContent();
      try { dc.send(JSON.stringify({ kind: 'hello', name: state.deviceName })); } catch {}
    };
    dc.onclose = () => {
      if (state.pairStatus === 'connected') {
        state.pairStatus = 'waiting';
        state.partnerName = '';
        updateHeaderAndRadar();
        if (state.modalOpen) renderModalContent();
      }
    };
    dc.onmessage = (evt) => {
      if (typeof evt.data === 'string') handleControlMessage(evt.data);
      else handleBinaryChunk(evt.data);
    };
  }

  function createPeerConnection(isInitiator) {
    closePeerConnection();
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
    state.pc = pc;
    pc.onicecandidate = (evt) => {
      if (evt.candidate) sendSignal('ice', evt.candidate).catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        setError('WebRTC direct link blocked by network/firewall. Switch to the Quick Share tab — it works reliably on any Wi-Fi!');
        state.pairStatus = 'waiting';
        updateHeaderAndRadar();
        if (state.modalOpen) renderModalContent();
      }
    };
    if (isInitiator) setupDataChannel(pc.createDataChannel('beamdrop-files', { ordered: true }));
    else pc.ondatachannel = (evt) => setupDataChannel(evt.channel);
    return pc;
  }

  async function flushPendingIce() {
    if (!state.pc || !state.pc.remoteDescription) return;
    while (state.pendingIce.length > 0) {
      try { await state.pc.addIceCandidate(state.pendingIce.shift()); } catch {}
    }
  }

  function openSignalStream() {
    if (state.sse) { try { state.sse.close(); } catch {} }
    const sse = new EventSource(`/api/pair/${state.roomCode}/events?peerId=${encodeURIComponent(state.peerId)}`);
    state.sse = sse;
    sse.addEventListener('connected', (evt) => {
      const data = JSON.parse(evt.data || '{}');
      if (data.partner) {
        state.partnerName = data.partner.name || 'Device 2';
        state.pairStatus = 'connecting';
        if (state.modalOpen) renderModalContent();
      }
    });
    sse.addEventListener('peer-joined', async (evt) => {
      const data = JSON.parse(evt.data || '{}');
      state.partnerName = data.name || 'Device 2';
      state.pairStatus = 'connecting';
      if (state.modalOpen) renderModalContent();
      if (state.role === 'host') {
        const pc = createPeerConnection(true);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await sendSignal('offer', offer);
      }
    });
    sse.addEventListener('signal', async (evt) => {
      const msg = JSON.parse(evt.data || '{}');
      if (msg.fromName) state.partnerName = msg.fromName;
      if (msg.type === 'offer') {
        state.pairStatus = 'connecting';
        const pc = createPeerConnection(false);
        await pc.setRemoteDescription(msg.data);
        await flushPendingIce();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await sendSignal('answer', answer);
        if (state.modalOpen) renderModalContent();
      } else if (msg.type === 'answer' && state.pc) {
        await state.pc.setRemoteDescription(msg.data);
        await flushPendingIce();
      } else if (msg.type === 'ice') {
        if (state.pc && state.pc.remoteDescription) await state.pc.addIceCandidate(msg.data);
        else state.pendingIce.push(msg.data);
      }
    });
    sse.addEventListener('peer-left', () => {
      closePeerConnection();
      state.partnerName = '';
      state.pairStatus = 'waiting';
      updateHeaderAndRadar();
      toast('The other device disconnected', 'info');
      if (state.modalOpen) renderModalContent();
    });
  }

  async function createPairingRoom() {
    setError('');
    try {
      await disconnectPair({ silent: true });
      const data = await postJson('/api/pair', { name: state.deviceName });
      state.roomCode = data.code;
      state.peerId = data.peerId;
      state.role = 'host';
      state.pairStatus = 'waiting';
      openSignalStream();
      updateHeaderAndRadar();
      if (state.modalOpen) renderModalContent();
    } catch (err) {
      setError(err.message);
    }
  }

  async function joinPairingRoom(rawCode) {
    const code = String(rawCode || '').replace(/\D+/g, '').slice(0, 6);
    if (code.length !== 6) return setError('Please enter a valid 6-digit pairing code.');
    setError('');
    try {
      await disconnectPair({ silent: true });
      const data = await postJson(`/api/pair/${code}/join`, { name: state.deviceName });
      state.roomCode = data.code;
      state.peerId = data.peerId;
      state.role = 'guest';
      state.partnerName = data.partner ? data.partner.name : 'Device 1';
      state.pairStatus = 'connecting';
      openSignalStream();
      updateHeaderAndRadar();
      if (state.modalOpen) renderModalContent();
    } catch (err) {
      setError(err.message);
    }
  }

  function isRtcReady() {
    return state.dc && state.dc.readyState === 'open';
  }

  function handleControlMessage(raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (msg.kind === 'hello' && msg.name) {
      state.partnerName = msg.name;
      if (state.modalOpen) renderModalContent();
    } else if (msg.kind === 'file-start') {
      const transferId = `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      state.incomingFile = { id: msg.id, name: msg.name, size: Number(msg.size) || 0, mimeType: msg.mimeType || 'application/octet-stream', received: 0, chunks: [], startedAt: Date.now(), transferId };
      state.transfers.unshift({ id: transferId, direction: 'recv', via: 'p2p', name: msg.name, size: Number(msg.size) || 0, loaded: 0, speed: 0, status: 'active', error: '' });
      if (state.modalOpen) updateTransfersDOM();
    } else if (msg.kind === 'file-end' && state.incomingFile && state.incomingFile.id === msg.id) {
      const f = state.incomingFile;
      state.incomingFile = null;
      const blob = new Blob(f.chunks, { type: f.mimeType });
      const url = URL.createObjectURL(blob);
      const t = state.transfers.find((x) => x.id === f.transferId);
      if (t) { t.loaded = f.size; t.status = 'done'; }
      state.receivedFiles.unshift({ id: f.transferId, name: f.name, size: blob.size, mimeType: f.mimeType, url, dlUrl: url, blob, createdAt: new Date().toISOString() });
      toast(`Received "${f.name}"`, 'success');
      if (state.autoDownload) triggerDownload(url, f.name);
      if (state.modalOpen) renderModalContent();
    }
  }

  function handleBinaryChunk(buf) {
    const f = state.incomingFile;
    if (!f) return;
    f.chunks.push(buf);
    f.received += buf.byteLength;
    const t = state.transfers.find((x) => x.id === f.transferId);
    if (t) {
      t.loaded = f.received;
      t.speed = f.received / Math.max(0.1, (Date.now() - f.startedAt) / 1000);
    }
    if (state.modalOpen) updateTransfersDOM();
  }

  function queueRtcFiles(fileList) {
    if (!isRtcReady()) return toast('Connect a second device first', 'error');
    for (const file of Array.from(fileList || [])) state.sendingQueue.push(file);
    drainRtcQueue();
  }

  async function drainRtcQueue() {
    if (state.isSendingRtc || !isRtcReady()) return;
    state.isSendingRtc = true;
    while (state.sendingQueue.length > 0 && isRtcReady()) {
      await sendFileOverRtc(state.sendingQueue.shift());
    }
    state.isSendingRtc = false;
  }

  async function sendFileOverRtc(file) {
    const dc = state.dc;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const transfer = { id: `tx-${id}`, direction: 'send', via: 'p2p', name: file.name, size: file.size, loaded: 0, speed: 0, status: 'active', error: '' };
    state.transfers.unshift(transfer);
    if (state.modalOpen) updateTransfersDOM();
    const startedAt = Date.now();
    try {
      dc.send(JSON.stringify({ kind: 'file-start', id, name: file.name, size: file.size, mimeType: file.type || 'application/octet-stream' }));
      let offset = 0;
      while (offset < file.size) {
        if (!isRtcReady()) throw new Error('Connection lost');
        if (dc.bufferedAmount > RTC_BUFFER_LOW * 2) {
          await new Promise((resolve) => {
            const done = () => { dc.removeEventListener('bufferedamountlow', done); dc.removeEventListener('close', done); resolve(); };
            dc.addEventListener('bufferedamountlow', done);
            dc.addEventListener('close', done);
          });
        }
        const buf = await file.slice(offset, offset + RTC_CHUNK_SIZE).arrayBuffer();
        dc.send(buf);
        offset += buf.byteLength;
        transfer.loaded = offset;
        transfer.speed = offset / Math.max(0.1, (Date.now() - startedAt) / 1000);
        if (state.modalOpen) updateTransfersDOM();
      }
      dc.send(JSON.stringify({ kind: 'file-end', id }));
      transfer.status = 'done';
      toast(`Sent "${file.name}"`, 'success');
    } catch (err) {
      transfer.status = 'error';
      transfer.error = err.message;
      toast(`Send failed: ${err.message}`, 'error');
    }
    if (state.modalOpen) updateTransfersDOM();
  }

  /* ---------------- Web Bluetooth LE ---------------- */
  function isBleAvailable() {
    return Boolean(window.isSecureContext && navigator.bluetooth && typeof navigator.bluetooth.requestDevice === 'function');
  }

  async function registerBleSessionWithServer(deviceName) {
    try {
      await fetch('/api/bluetooth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: deviceName || 'Bluetooth Device' })
      });
    } catch {}
  }

  async function clearBleSessionWithServer() {
    try { await fetch('/api/bluetooth/session', { method: 'DELETE', keepalive: true }); } catch {}
  }

  async function connectBle({ acceptAll = false } = {}) {
    setError('');
    state.bleNote = '';
    if (!isBleAvailable()) return setError('Web Bluetooth requires Chrome/Edge over HTTPS or http://localhost. Use Quick Share on Wi-Fi instead!');
    try {
      state.bleStatus = 'connecting';
      if (state.modalOpen) renderModalContent();
      const options = acceptAll
        ? { acceptAllDevices: true, optionalServices: [NUS_SERVICE] }
        : { filters: [{ services: [NUS_SERVICE] }], optionalServices: [NUS_SERVICE] };
      const device = await navigator.bluetooth.requestDevice(options);
      state.bleDevice = device;
      device.addEventListener('gattserverdisconnected', () => {
        state.bleStatus = 'disconnected';
        state.bleServer = null;
        state.bleRxChar = null;
        state.bleTxChar = null;
        state.bleSupportsTransfer = false;
        clearBleSessionWithServer();
        updateHeaderAndRadar();
        if (state.modalOpen) renderModalContent();
      });
      const server = await device.gatt.connect();
      state.bleServer = server;
      state.bleStatus = 'connected';
      state.bleSupportsTransfer = false;
      await registerBleSessionWithServer(device.name || 'Bluetooth Device');
      try {
        const service = await server.getPrimaryService(NUS_SERVICE);
        state.bleRxChar = await service.getCharacteristic(NUS_RX_CHAR);
        state.bleSupportsTransfer = true;
        try {
          state.bleTxChar = await service.getCharacteristic(NUS_TX_CHAR);
          await state.bleTxChar.startNotifications();
          state.bleTxChar.addEventListener('characteristicvaluechanged', handleBleNotify);
        } catch {}
        state.bleNote = 'Nordic UART transfer service ready.';
      } catch {
        state.bleNote = 'Bluetooth paired! This device does not advertise Nordic UART file service — use Quick Share for instant phone/PC transfers.';
      }
      updateHeaderAndRadar();
      toast(`Paired with ${device.name || 'Bluetooth Device'}`, 'success');
      if (state.modalOpen) renderModalContent();
    } catch (err) {
      state.bleStatus = 'disconnected';
      if (err && err.name !== 'NotFoundError') setError(err.message || 'Bluetooth pairing failed.');
      else if (state.modalOpen) renderModalContent();
    }
  }

  function disconnectBle() {
    state.bleCancelFlag = true;
    if (state.bleDevice && state.bleDevice.gatt && state.bleDevice.gatt.connected) {
      try { state.bleDevice.gatt.disconnect(); } catch {}
    }
    state.bleDevice = null;
    state.bleServer = null;
    state.bleRxChar = null;
    state.bleTxChar = null;
    state.bleStatus = 'disconnected';
    state.bleSupportsTransfer = false;
    state.bleNote = '';
    clearBleSessionWithServer();
    updateHeaderAndRadar();
    if (state.modalOpen) renderModalContent();
  }

  function handleBleNotify(evt) {
    const text = new TextDecoder().decode(evt.target.value);
    if (text.startsWith('BD_START:')) {
      try {
        const meta = JSON.parse(text.slice(9));
        state.bleRxBuffer = { name: meta.name || 'ble-file', size: meta.size || 0, mimeType: meta.mimeType || 'application/octet-stream', chunks: [] };
      } catch {}
    } else if (text === 'BD_END' && state.bleRxBuffer) {
      const rx = state.bleRxBuffer;
      state.bleRxBuffer = null;
      const blob = new Blob(rx.chunks, { type: rx.mimeType });
      const url = URL.createObjectURL(blob);
      state.receivedFiles.unshift({ id: `ble-rx-${Date.now()}`, name: rx.name, size: blob.size, mimeType: rx.mimeType, url, dlUrl: url, blob, createdAt: new Date().toISOString() });
      toast(`Received "${rx.name}" over Bluetooth`, 'success');
      if (state.autoDownload) triggerDownload(url, rx.name);
      if (state.modalOpen) renderModalContent();
    } else if (state.bleRxBuffer && evt.target.value) {
      state.bleRxBuffer.chunks.push(evt.target.value.buffer.slice(0));
    }
  }

  async function writeBleValue(char, data) {
    if (char.writeValueWithResponse) return char.writeValueWithResponse(data);
    return char.writeValue(data);
  }

  async function sendFileOverBle(file) {
    if (!state.bleRxChar || state.bleStatus !== 'connected') return toast('Connect a compatible BLE device first', 'error');
    state.bleSending = true;
    state.bleCancelFlag = false;
    const transfer = { id: `ble-tx-${Date.now()}`, direction: 'send', via: 'ble', name: file.name, size: file.size, loaded: 0, speed: 0, status: 'active', error: '' };
    state.transfers.unshift(transfer);
    if (state.modalOpen) renderModalContent();
    const enc = new TextEncoder();
    const startedAt = Date.now();
    try {
      await writeBleValue(state.bleRxChar, enc.encode(`BD_START:${JSON.stringify({ name: file.name, size: file.size, mimeType: file.type || 'application/octet-stream' })}`));
      let offset = 0;
      while (offset < file.size) {
        if (state.bleCancelFlag) throw new Error('Canceled');
        const chunk = await file.slice(offset, offset + BLE_CHUNK_SIZE).arrayBuffer();
        await writeBleValue(state.bleRxChar, chunk);
        offset += chunk.byteLength;
        transfer.loaded = offset;
        transfer.speed = offset / Math.max(0.1, (Date.now() - startedAt) / 1000);
        if (state.modalOpen) updateTransfersDOM();
      }
      await writeBleValue(state.bleRxChar, enc.encode('BD_END'));
      transfer.status = 'done';
      toast(`Sent "${file.name}" over Bluetooth LE`, 'success');
    } catch (err) {
      transfer.status = 'error';
      transfer.error = err.message;
      toast(`Bluetooth send failed: ${err.message}`, 'error');
    } finally {
      state.bleSending = false;
      if (state.modalOpen) updateTransfersDOM();
    }
  }

  /* ---------------- Shared Helpers ---------------- */
  function getUploadHeaders() {
    const headers = {};
    if (state.nearbyPartner && state.nearbyId) {
      headers['X-Nearby-Id'] = state.nearbyId;
    } else if (state.pairStatus === 'connected' && state.roomCode && state.peerId) {
      headers['X-Pair-Code'] = state.roomCode;
      headers['X-Pair-Peer'] = state.peerId;
    }
    return headers;
  }

  async function saveReceivedToLibrary(rec) {
    try {
      let blob = rec.blob;
      if (!blob) {
        const fetchRes = await fetch(rec.url);
        if (!fetchRes.ok) throw new Error('Transfer expired');
        blob = await fetchRes.blob();
      }
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'X-File-Name': encodeURIComponent(rec.name),
          'X-File-Mime': rec.mimeType || 'application/octet-stream',
          ...getUploadHeaders()
        },
        body: blob
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      toast(`Saved "${rec.name}" to library`, 'success');
      window.dispatchEvent(new CustomEvent('beamdrop:library-changed'));
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function sendLibraryFile(fileMeta) {
    const status = getConnectionStatus();
    if (!status.paired) {
      openModal('quick');
      toast('Tap a nearby device to connect first', 'info');
      return;
    }
    try {
      const res = await fetch(fileMeta.rawPath);
      if (!res.ok) throw new Error('Unable to read file');
      const blob = await res.blob();
      const file = new File([blob], fileMeta.name, { type: fileMeta.mimeType || blob.type || 'application/octet-stream' });
      openModal(status.mode === 'quick' ? 'quick' : (status.mode === 'p2p' ? 'pair' : 'ble'));
      if (status.mode === 'quick') sendFilesViaQuickShare([file]);
      else if (status.mode === 'p2p') queueRtcFiles([file]);
      else sendFileOverBle(file);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function setError(msg) {
    state.error = msg || '';
    if (state.modalOpen) renderModalContent();
  }

  /* ---------------- Modal UI ---------------- */
  function updateTransfersDOM() {
    const list = document.getElementById('connectTransfers');
    if (!list) return;
    list.innerHTML = state.transfers.slice(0, 10).map((t) => {
      const pct = t.size > 0 ? Math.min(100, Math.round((t.loaded / t.size) * 100)) : 100;
      const status = t.status === 'done'
        ? `${t.direction === 'send' ? 'Sent' : 'Received'} · ${formatBytes(t.size)}`
        : t.status === 'error'
          ? (t.error || 'Failed')
          : `${t.direction === 'send' ? 'Sending' : 'Receiving'} ${pct}% · ${formatBytes(t.speed)}/s`;
      const tag = t.via === 'quick' ? 'Quick Share' : (t.via === 'ble' ? 'BLE' : 'WebRTC');
      const barCls = t.status === 'done' ? 'done' : t.status === 'error' ? 'error' : '';
      return `
        <div class="transfer-item">
          <div class="transfer-top">
            <span class="transfer-name">${esc(t.name)} <span class="badge light" style="margin-left:4px;">${tag}</span></span>
            <span class="queue-meta">${esc(status)}</span>
          </div>
          <div class="progress-track"><div class="progress-fill ${barCls}" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join('');
  }

  function renderReceivedSection() {
    if (state.receivedFiles.length === 0) {
      return `
        <div style="display:flex;justify-content:flex-end;">
          <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-muted);cursor:pointer;">
            <input type="checkbox" id="autoDlToggle" ${state.autoDownload ? 'checked' : ''}> Auto-download incoming files
          </label>
        </div>
      `;
    }
    return `
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <strong style="font-size:13px;">Received Files (${state.receivedFiles.length})</strong>
          <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-muted);cursor:pointer;">
            <input type="checkbox" id="autoDlToggle" ${state.autoDownload ? 'checked' : ''}> Auto-download
          </label>
        </div>
        <div class="received-grid">
          ${state.receivedFiles.map((r) => {
            const isImg = (r.mimeType || '').startsWith('image/') && r.mimeType !== 'image/svg+xml';
            const isVid = (r.mimeType || '').startsWith('video/');
            const thumb = isImg ? `<img src="${esc(r.url)}" alt="${esc(r.name)}">` : (isVid ? `<video src="${esc(r.url)}" muted playsinline preload="metadata"></video>` : ICONS.file);
            return `
              <div class="received-card">
                <div class="received-thumb">${thumb}</div>
                <div class="received-body">
                  <div style="font-weight:600;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(r.name)}">${esc(r.name)}</div>
                  <div style="font-size:11px;color:var(--text-muted);">${formatBytes(r.size)}</div>
                  <div style="display:flex;gap:4px;">
                    <a class="btn btn-sm btn-primary" style="flex:1;" href="${esc(r.dlUrl || r.url)}" download="${esc(r.name)}">Save</a>
                    <button class="btn btn-sm btn-secondary" type="button" data-save-lib="${esc(r.id)}" title="Save to BeamDrop library">Keep</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderQuickTab() {
    if (state.nearbyPartner) {
      return `
        <div class="peer-banner">
          <div class="peer-banner-left">
            <div class="peer-avatar">${ICONS.check}</div>
            <div>
              <div style="font-weight:700;font-size:14.5px;">Connected to ${esc(state.nearbyPartner.name)}</div>
              <div style="font-size:12px;color:var(--text-secondary);">Quick Share active — direct streaming transfer</div>
            </div>
          </div>
          <button class="btn btn-sm btn-secondary" type="button" id="qsDisconnectBtn">Disconnect</button>
        </div>

        <input type="file" id="qsFileInput" multiple class="hidden">
        <div class="peer-drop" id="qsDropzone">
          <div style="display:inline-flex;width:44px;height:44px;border-radius:12px;background:var(--accent-soft);color:var(--accent);align-items:center;justify-content:center;margin-bottom:8px;">
            ${ICONS.upload}
          </div>
          <div style="font-weight:650;font-size:14.5px;">Drop files, images, or videos to send instantly</div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">Or click to browse — delivered straight to ${esc(state.nearbyPartner.name)}.</div>
        </div>

        <div class="transfer-list" id="connectTransfers"></div>
        ${renderReceivedSection()}
      `;
    }

    const pills = state.nearbyDevices.map((d) => {
      const pending = state.nearbyPendingTargetId === d.id;
      return `
        <button class="nearby-device-btn ${pending ? 'is-pending' : ''}" type="button" data-modal-tap="${esc(d.id)}" style="width:100%;">
          <span class="nearby-avatar">${iconForType(d.deviceType)}</span>
          <span style="flex:1;">
            <span class="nearby-name" style="display:block;">${esc(d.name)}</span>
            <span class="nearby-sub" style="display:block;">${pending ? 'Waiting for acceptance…' : (d.autoAccept ? 'Tap to connect instantly' : 'Tap to send connect request')}</span>
          </span>
          <span class="btn btn-sm btn-primary">${pending ? 'Pending…' : 'Connect'}</span>
        </button>
      `;
    }).join('');

    const shareUrl = getBestShareUrl();
    const crossNet = isCrossNetworkReady();

    return `
      <div style="display:grid;grid-template-columns:1fr auto;gap:10px;align-items:end;">
        <div class="field">
          <label for="deviceNameInput">Your Device Name</label>
          <input id="deviceNameInput" class="input" type="text" maxlength="40" value="${esc(state.deviceName)}" placeholder="e.g., My Phone or Laptop">
        </div>
        <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;height:36px;cursor:pointer;white-space:nowrap;">
          <input type="checkbox" id="autoAcceptToggle" ${state.autoAccept ? 'checked' : ''}> Auto-accept
        </label>
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;">
        <div class="radar-pulse-label" style="font-size:12.5px;">
          <span class="radar-dot"></span>
          <span>Nearby Devices (${state.nearbyDevices.length})</span>
        </div>
        ${state.nearbyDevices.length > 0 ? pills : `
          <div class="note-box" style="text-align:center;padding:24px 16px;">
            <div style="font-weight:650;margin-bottom:6px;color:var(--text);">Open BeamDrop on your second device</div>
            <div style="font-size:12.5px;margin-bottom:12px;">${crossNet ? 'Works across ANY network (Wi-Fi, 4G, 5G, or hotspot) — open this link on the other device and it will appear right here!' : 'Open this link on your other device to appear here automatically. To connect devices on <strong>different networks (4G/5G)</strong>, expose BeamDrop over a public HTTPS URL or deploy it.'}</div>
            <div class="copy-row" style="max-width:360px;margin:0 auto;">
              <input class="input" type="text" readonly value="${esc(shareUrl)}">
              <button class="btn btn-sm btn-primary" type="button" id="modalCopyLanBtn">Copy</button>
            </div>
          </div>
        `}
      </div>
      ${renderReceivedSection()}
    `;
  }

  function renderPairTab() {
    if (state.pairStatus === 'connected') {
      return `
        <div class="peer-banner">
          <div class="peer-banner-left">
            <div class="peer-avatar">${ICONS.check}</div>
            <div>
              <div style="font-weight:700;">Connected to ${esc(state.partnerName || 'Second Device')}</div>
              <div style="font-size:12px;color:var(--text-secondary);">Room <span class="mono">${esc(formatCode(state.roomCode))}</span> · WebRTC direct</div>
            </div>
          </div>
          <button class="btn btn-sm btn-secondary" type="button" id="pairDisconnectBtn">Disconnect</button>
        </div>
        <input type="file" id="peerFileInput" multiple class="hidden">
        <div class="peer-drop" id="peerDropzone">
          <div style="font-weight:650;">Drop files or click to send via WebRTC</div>
        </div>
        <div class="transfer-list" id="connectTransfers"></div>
        ${renderReceivedSection()}
      `;
    }
    if (state.pairStatus === 'waiting' || state.pairStatus === 'connecting') {
      return `
        <div class="pair-code-box">
          <div style="font-size:12px;font-weight:600;text-transform:uppercase;color:var(--text-muted);">
            ${state.pairStatus === 'connecting' ? 'Connecting…' : 'Enter this 6-digit code on the other device'}
          </div>
          <div class="pair-code-digits">${esc(formatCode(state.roomCode))}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
            <button class="btn btn-sm btn-primary" type="button" id="copyPairCodeBtn">Copy Code</button>
            <button class="btn btn-sm btn-secondary" type="button" id="copyPairLinkBtn">${ICONS.link}<span>Copy Link</span></button>
            <button class="btn btn-sm btn-ghost" type="button" id="pairDisconnectBtn">Cancel</button>
          </div>
        </div>
      `;
    }
    return `
      <div class="info-callout">Use a 6-digit code if you want direct WebRTC DataChannel transfer. For effortless Wi-Fi discovery, use the <strong>Quick Share</strong> tab!</div>
      <div class="pair-grid">
        <div class="pair-card">
          <h4>Create Code</h4>
          <p>Generate a 6-digit code for the second device.</p>
          <button class="btn btn-primary" style="margin-top:auto;" type="button" id="createRoomBtn">Create Code</button>
        </div>
        <form class="pair-card" id="joinRoomForm">
          <h4>Enter Code</h4>
          <input id="joinCodeInput" class="input pair-input-code" type="text" inputmode="numeric" maxlength="7" placeholder="123-456" autocomplete="off">
          <button class="btn btn-secondary" type="submit">Connect</button>
        </form>
      </div>
    `;
  }

  function renderBleTab() {
    const supported = isBleAvailable();
    if (!supported) {
      return `
        <div class="warn-callout">
          <strong>Web Bluetooth is unavailable here</strong> (${!window.isSecureContext ? 'insecure HTTP LAN URL' : 'unsupported browser'}).<br>
          Use the <strong>Quick Share</strong> tab — it works seamlessly on every phone, tablet, and laptop!
        </div>
      `;
    }
    if (state.bleStatus === 'connected' && state.bleDevice) {
      return `
        <div class="ble-device-card">
          <div>
            <div style="font-weight:700;">${esc(state.bleDevice.name || 'Bluetooth Device')}</div>
            <div style="font-size:12px;color:var(--text-muted);" class="mono">${esc(state.bleDevice.id)}</div>
          </div>
          <button class="btn btn-sm btn-secondary" type="button" id="bleDisconnectBtn">Disconnect</button>
        </div>
        ${state.bleNote ? `<div class="${state.bleSupportsTransfer ? 'info-callout' : 'warn-callout'}">${esc(state.bleNote)}</div>` : ''}
        ${state.bleSupportsTransfer ? `
          <input type="file" id="bleFileInput" class="hidden">
          <div class="peer-drop" id="bleDropzone"><div style="font-weight:650;">Click to send via Bluetooth LE</div></div>
          <div class="transfer-list" id="connectTransfers"></div>
        ` : ''}
      `;
    }
    return `
      <div class="info-callout">Scan a Bluetooth LE peripheral advertising Nordic UART Service (<span class="mono">6e400001-...</span>). For phone/PC browser transfers, use <strong>Quick Share</strong>!</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button class="btn btn-primary" type="button" id="bleScanNusBtn">${ICONS.bt}<span>Scan Transfer Devices</span></button>
        <button class="btn btn-secondary" type="button" id="bleScanAllBtn">Scan Any BLE Device</button>
      </div>
    `;
  }

  function renderModalContent() {
    const root = document.getElementById('modalRoot');
    if (!root) return;
    const body = state.activeTab === 'quick' ? renderQuickTab() : (state.activeTab === 'pair' ? renderPairTab() : renderBleTab());
    root.innerHTML = `
      <div class="modal-backdrop" id="connectBackdrop">
        <div class="modal" style="max-width:640px;">
          <div class="modal-header">
            <h3 class="modal-title" style="display:flex;align-items:center;gap:8px;">
              ${ICONS.radar}<span>Quick Share &amp; Device Connect</span>
            </h3>
            <button class="btn btn-ghost btn-icon btn-sm" type="button" id="closeConnectBtn">${ICONS.close}</button>
          </div>
          <div class="modal-body">
            <div class="connect-tabs three-col">
              <button class="connect-tab ${state.activeTab === 'quick' ? 'active' : ''}" type="button" data-ctab="quick">${ICONS.radar}<span>Quick Share</span></button>
              <button class="connect-tab ${state.activeTab === 'pair' ? 'active' : ''}" type="button" data-ctab="pair">${ICONS.devices}<span>6-Digit Code</span></button>
              <button class="connect-tab ${state.activeTab === 'ble' ? 'active' : ''}" type="button" data-ctab="ble">${ICONS.bt}<span>Bluetooth LE</span></button>
            </div>
            ${state.error ? `<div class="inline-error">${esc(state.error)}</div>` : ''}
            ${body}
          </div>
        </div>
      </div>
    `;
    bindModalEvents(root);
    updateTransfersDOM();
  }

  function bindModalEvents(root) {
    root.querySelector('#connectBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'connectBackdrop') closeModal();
    });
    root.querySelector('#closeConnectBtn').addEventListener('click', closeModal);
    root.querySelectorAll('[data-ctab]').forEach((btn) => {
      btn.addEventListener('click', () => { state.activeTab = btn.dataset.ctab; state.error = ''; renderModalContent(); });
    });

    const devInput = root.querySelector('#deviceNameInput');
    if (devInput) {
      let timer = null;
      devInput.addEventListener('input', (e) => {
        state.deviceName = e.target.value.trim() || 'My Device';
        localStorage.setItem('bd_device_name', state.deviceName);
        clearTimeout(timer);
        timer = setTimeout(syncDeviceProfile, 350);
      });
    }

    const autoAccept = root.querySelector('#autoAcceptToggle');
    if (autoAccept) {
      autoAccept.addEventListener('change', (e) => {
        state.autoAccept = e.target.checked;
        localStorage.setItem('bd_auto_accept', String(state.autoAccept));
        syncDeviceProfile();
      });
    }

    const autoDl = root.querySelector('#autoDlToggle');
    if (autoDl) {
      autoDl.addEventListener('change', (e) => {
        state.autoDownload = e.target.checked;
        localStorage.setItem('bd_auto_dl', String(state.autoDownload));
      });
    }

    root.querySelectorAll('[data-modal-tap]').forEach((btn) => {
      btn.addEventListener('click', () => tapNearbyDevice(btn.dataset.modalTap));
    });

    const copyLan = root.querySelector('#modalCopyLanBtn');
    if (copyLan) copyLan.addEventListener('click', () => copyText(getBestShareUrl(), 'URL copied'));

    const qsDis = root.querySelector('#qsDisconnectBtn');
    if (qsDis) qsDis.addEventListener('click', disconnectNearby);

    const qsDrop = root.querySelector('#qsDropzone');
    const qsInput = root.querySelector('#qsFileInput');
    if (qsDrop && qsInput) {
      qsDrop.addEventListener('click', () => qsInput.click());
      qsInput.addEventListener('change', (e) => { sendFilesViaQuickShare(e.target.files); e.target.value = ''; });
      qsDrop.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); qsDrop.classList.add('drag-active'); });
      qsDrop.addEventListener('dragleave', () => qsDrop.classList.remove('drag-active'));
      qsDrop.addEventListener('drop', (e) => {
        e.preventDefault(); e.stopPropagation(); qsDrop.classList.remove('drag-active');
        if (e.dataTransfer && e.dataTransfer.files.length) sendFilesViaQuickShare(e.dataTransfer.files);
      });
    }

    // Code pairing events
    const createBtn = root.querySelector('#createRoomBtn');
    if (createBtn) createBtn.addEventListener('click', createPairingRoom);
    const joinForm = root.querySelector('#joinRoomForm');
    if (joinForm) joinForm.addEventListener('submit', (e) => { e.preventDefault(); joinPairingRoom(root.querySelector('#joinCodeInput').value); });
    const copyCodeBtn = root.querySelector('#copyPairCodeBtn');
    if (copyCodeBtn) copyCodeBtn.addEventListener('click', () => copyText(formatCode(state.roomCode), 'Code copied'));
    const copyLinkBtn = root.querySelector('#copyPairLinkBtn');
    if (copyLinkBtn) copyLinkBtn.addEventListener('click', () => copyText(`${window.location.origin}/?pair=${state.roomCode}`, 'Link copied'));
    const pairDis = root.querySelector('#pairDisconnectBtn');
    if (pairDis) pairDis.addEventListener('click', () => disconnectPair());
    const peerDrop = root.querySelector('#peerDropzone');
    const peerInput = root.querySelector('#peerFileInput');
    if (peerDrop && peerInput) {
      peerDrop.addEventListener('click', () => peerInput.click());
      peerInput.addEventListener('change', (e) => { queueRtcFiles(e.target.files); e.target.value = ''; });
    }

    // BLE events
    const scanNus = root.querySelector('#bleScanNusBtn');
    if (scanNus) scanNus.addEventListener('click', () => connectBle({ acceptAll: false }));
    const scanAll = root.querySelector('#bleScanAllBtn');
    if (scanAll) scanAll.addEventListener('click', () => connectBle({ acceptAll: true }));
    const bleDis = root.querySelector('#bleDisconnectBtn');
    if (bleDis) bleDis.addEventListener('click', disconnectBle);
    const bleDrop = root.querySelector('#bleDropzone');
    const bleInput = root.querySelector('#bleFileInput');
    if (bleDrop && bleInput) {
      bleDrop.addEventListener('click', () => bleInput.click());
      bleInput.addEventListener('change', (e) => { if (e.target.files[0]) sendFileOverBle(e.target.files[0]); e.target.value = ''; });
    }

    root.querySelectorAll('[data-save-lib]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = state.receivedFiles.find((x) => x.id === btn.dataset.saveLib);
        if (rec) saveReceivedToLibrary(rec);
      });
    });
  }

  function openModal(tab = 'quick') {
    state.activeTab = tab;
    state.modalOpen = true;
    state.error = '';
    renderModalContent();
  }

  function closeModal() {
    state.modalOpen = false;
    const root = document.getElementById('modalRoot');
    if (root && root.querySelector('#connectBackdrop')) root.innerHTML = '';
  }

  window.BeamDropConnect = {
    open: openModal,
    close: closeModal,
    isPaired: () => getConnectionStatus().paired,
    isConnected: () => getConnectionStatus().canDirectSend,
    getStatus: getConnectionStatus,
    getUploadHeaders,
    sendLibraryFile,
    sendDirectFiles: (files) => {
      const status = getConnectionStatus();
      if (status.mode === 'quick') sendFilesViaQuickShare(files);
      else if (status.mode === 'p2p') queueRtcFiles(files);
      else if (status.mode === 'ble' && status.canDirectSend) sendFileOverBle(files[0]);
      else openModal('quick');
    }
  };

  function init() {
    const btn = document.getElementById('bluetoothBtn');
    if (btn) btn.addEventListener('click', () => openModal(state.activeTab));

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.modalOpen) closeModal();
    });

    window.addEventListener('beforeunload', () => {
      if (state.roomCode && state.peerId) {
        try { navigator.sendBeacon(`/api/pair/${state.roomCode}/leave`, new Blob([JSON.stringify({ peerId: state.peerId })], { type: 'application/json' })); } catch {}
      }
      if (state.bleStatus === 'connected') clearBleSessionWithServer();
    });

    initNearby();

    const params = new URLSearchParams(window.location.search);
    const pairCode = params.get('pair');
    if (pairCode) {
      window.history.replaceState({}, '', window.location.pathname);
      openModal('pair');
      joinPairingRoom(pairCode);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
