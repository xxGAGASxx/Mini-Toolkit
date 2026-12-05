'use strict';
// Shared state and small helpers for 3D-2-Sprite.

// App-wide state. Every module reads it; app.js owns the changes.
const ST = {
  cfg: null,           // settings (defaults in app.js)
  model: null,         // the loaded model, see App.setModel
  clips: [],           // clip entries, see Anim.makeEntry
  dirs: [],            // every direction, mirrored ones included, see Cam.directions
  bounds: null,        // last measured extent of the model over all frames and directions
  fit: null,           // framing in use: { scale, px, py }
  palette: null,       // colors for the color limit: [[r, g, b], ...] or null
  version: 1,          // bumps whenever rendered frames would change
  fitPending: false,
  palettePending: false,
  busy: false          // true while exporting
};

const U = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const DEG = Math.PI / 180;

  // Yield to the browser between chunks of work, without setTimeout's 4 ms clamp.
  const channel = new MessageChannel();
  const waiting = [];
  channel.port1.onmessage = () => { const f = waiting.shift(); if (f) f(); };
  const tick = () => new Promise(r => { waiting.push(r); channel.port2.postMessage(0); });

  function debounce(fn, ms) {
    let t = 0;
    const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
    d.cancel = () => clearTimeout(t);
    return d;
  }

  const lin2srgb = x => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);
  const srgb2lin = x => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));

  function hexToRgb(h) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(h).trim());
    if (!m) return [0, 0, 0];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgbToHex = (r, g, b) => '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);

  // CRC-32 as used by PNG and ZIP.
  const CRC = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    CRC[n] = c >>> 0;
  }
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  // 'deflate' gives a zlib stream (PNG), 'deflate-raw' a bare one (ZIP).
  async function deflate(bytes, format) {
    const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream(format));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }

  function download(data, name, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  const baseName = p => String(p).split(/[\\/]/).pop();
  const stem = p => baseName(p).replace(/\.[^.]+$/, '');
  const ext = p => ((/\.([^.\\/]+)$/.exec(String(p)) || [])[1] || '').toLowerCase();
  // File-safe name that keeps letters of any script (Cyrillic names stay readable).
  function safeName(s, fallback) {
    const t = String(s).replace(/[^\p{L}\p{N}_\-. ]+/gu, '').trim().replace(/\s+/g, '_').replace(/^\.+/, '');
    return t || fallback || 'clip';
  }
  function uniqueName(name, used) {
    let n = name, i = 2;
    while (used.has(n.toLowerCase())) n = name + '_' + i++;
    used.add(n.toLowerCase());
    return n;
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function fmtNum(v, d = 2) {
    if (!isFinite(v)) return '–';
    return (+v.toFixed(d)).toString();
  }
  function fmtBytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }
  const pad = (n, w = 3) => String(n).padStart(w, '0');

  let statusTimer = 0;
  function status(msg, kind = '', ms = 0) {
    const s = $('#status');
    if (!s) return;
    s.textContent = msg;
    s.dataset.kind = kind;
    clearTimeout(statusTimer);
    if (ms) statusTimer = setTimeout(() => { if (s.textContent === msg) s.textContent = ''; }, ms);
  }

  return {
    $, $$, clamp, DEG, tick, debounce, lin2srgb, srgb2lin, hexToRgb, rgbToHex, crc32, deflate,
    download, baseName, stem, ext, safeName, uniqueName, esc, fmtNum, fmtBytes, pad, status
  };
})();
