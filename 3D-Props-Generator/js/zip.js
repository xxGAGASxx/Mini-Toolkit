/* Minimal ZIP writer (stored, no compression). files: [{name, data: Uint8Array}] */
(function () {
'use strict';
const T = new Uint32Array(256).map((_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xEDB88320 ^ i >>> 1 : i >>> 1; return i; });
const crc = a => { let c = ~0; for (let i = 0; i < a.length; i++) c = T[(c ^ a[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
globalThis.PS.zip = files => {
  const enc = new TextEncoder(), parts = [], dir = []; let off = 0; const d = new Date();
  const time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, date = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
  const rec = (sig, len, fill) => { const u = new Uint8Array(len), v = new DataView(u.buffer); v.setUint32(0, sig, true); fill(v); return u; };
  for (const f of files) {
    const n = enc.encode(f.name), c = crc(f.data), L = f.data.length;
    const common = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 4, 0, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, date, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, L, true); v.setUint32(o + 18, L, true); v.setUint16(o + 22, n.length, true); };
    parts.push(rec(0x04034b50, 30, v => common(v, 4)), n, f.data);
    const at = off; dir.push(rec(0x02014b50, 46, v => { v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, at, true); }), n); off += 30 + n.length + L;
  }
  const size = dir.reduce((s, a) => s + a.length, 0);
  parts.push(...dir, rec(0x06054b50, 22, v => { v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, off, true); }));
  const out = new Uint8Array(parts.reduce((s, a) => s + a.length, 0)); let p = 0; for (const a of parts) { out.set(a, p); p += a.length; } return out;
};
})();
