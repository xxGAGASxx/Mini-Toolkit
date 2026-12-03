'use strict';
// Autotile Builder — small helpers shared by the other scripts. Everything hangs off one global, AT.
const AT = {};

AT.util = (() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function ctx2d(c) { return c.getContext('2d', { willReadFrequently: true }); }

  function imageDataToCanvas(img) {
    const c = canvas(img.width, img.height);
    ctx2d(c).putImageData(img, 0, 0);
    return c;
  }
  function canvasImageData(c) { return ctx2d(c).getImageData(0, 0, c.width, c.height); }

  // Copy a w×h block of one ImageData into another (no blending).
  function blit(dst, src, sx, sy, dx, dy, w, h) {
    const s32 = new Uint32Array(src.data.buffer, src.data.byteOffset, src.width * src.height);
    const d32 = new Uint32Array(dst.data.buffer, dst.data.byteOffset, dst.width * dst.height);
    for (let y = 0; y < h; y++) {
      const so = (sy + y) * src.width + sx;
      const doff = (dy + y) * dst.width + dx;
      d32.set(s32.subarray(so, so + w), doff);
    }
  }

  // Deterministic random numbers (mulberry32).
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash3(x, y, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function strHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return [0, 0, 0];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function canvasToBlob(c) {
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('PNG encoding failed'))), 'image/png'));
  }
  async function blobBytes(b) { return new Uint8Array(await b.arrayBuffer()); }
  const utf8 = (s) => new TextEncoder().encode(s);

  function download(name, data, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function loadImageFromBlob(blob) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); res(img); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Could not read that image')); };
      img.src = url;
    });
  }
  function loadImageFromUrl(url) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => rej(new Error('Could not read that image'));
      img.src = url;
    });
  }
  function imageToCanvas(img) {
    const c = canvas(img.naturalWidth || img.width, img.naturalHeight || img.height);
    ctx2d(c).drawImage(img, 0, 0);
    return c;
  }

  function debounce(fn, ms) {
    let t = 0;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  }

  // File-name safe: letters, digits, - and _.
  function fileName(s, fallback) {
    const v = String(s || '').trim().replace(/[^A-Za-z0-9_\-]+/g, '_').replace(/^_+|_+$/g, '');
    return v || fallback || 'autotile';
  }
  // PascalCase identifier for code (C# class names).
  function pascal(s) {
    const parts = String(s || '').split(/[^A-Za-z0-9]+/).filter(Boolean);
    let v = parts.map((p) => p[0].toUpperCase() + p.slice(1)).join('');
    if (!v) v = 'Autotile';
    if (/^[0-9]/.test(v)) v = 'T' + v;
    return v;
  }

  function nextPow2(n) { let p = 1; while (p < n) p *= 2; return p; }

  return {
    $, $$, clamp, clamp01, canvas, ctx2d, imageDataToCanvas, canvasImageData, blit, rng, hash3, strHash,
    hexToRgb, canvasToBlob, blobBytes, utf8, download, loadImageFromBlob, loadImageFromUrl, imageToCanvas,
    debounce, fileName, pascal, nextPow2,
  };
})();
