'use strict';
// Animated GIF encoder: one global color table, LZW, loops forever.
const Gif = (() => {
  function lzw(idx, minCode, bytes) {
    const clear = 1 << minCode, eoi = clear + 1;
    let codeSize = minCode + 1, next = eoi + 1;
    let dict = new Map();
    let buf = 0, nbits = 0;
    const block = [];
    const flush = () => { bytes.push(block.length); for (const b of block) bytes.push(b); block.length = 0; };
    const emit = code => {
      buf |= code << nbits;
      nbits += codeSize;
      while (nbits >= 8) {
        block.push(buf & 255);
        buf >>>= 8;
        nbits -= 8;
        if (block.length === 255) flush();
      }
    };
    emit(clear);
    let prefix = idx[0];
    for (let i = 1; i < idx.length; i++) {
      const k = idx[i];
      const key = (prefix << 8) | k;
      const found = dict.get(key);
      if (found !== undefined) { prefix = found; continue; }
      emit(prefix);
      if (next === 4096) {
        emit(clear);
        dict = new Map();
        next = eoi + 1;
        codeSize = minCode + 1;
      } else {
        if (next >= (1 << codeSize)) codeSize++;
        dict.set(key, next++);
      }
      prefix = k;
    }
    emit(prefix);
    emit(eoi);
    if (nbits > 0) { block.push(buf & 255); if (block.length === 255) flush(); }
    if (block.length) flush();
  }

  // palette: [[r, g, b], ...] up to 256. frames: [{ idx: Uint8Array(w*h), delay: centiseconds }].
  // transparent: palette index shown as see-through, or -1.
  function encode(w, h, palette, frames, transparent) {
    let bits = 1;
    while ((1 << bits) < palette.length) bits++;
    const bytes = [];
    const u16 = v => bytes.push(v & 255, (v >> 8) & 255);
    const str = s => { for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i)); };
    str('GIF89a');
    u16(w); u16(h);
    bytes.push(0x80 | ((bits - 1) << 4) | (bits - 1), 0, 0);
    for (let i = 0; i < (1 << bits); i++) {
      const c = palette[i] || [0, 0, 0];
      bytes.push(c[0], c[1], c[2]);
    }
    bytes.push(0x21, 0xFF, 11); str('NETSCAPE2.0'); bytes.push(3, 1, 0, 0, 0);
    const minCode = Math.max(2, bits);
    for (const f of frames) {
      // Graphic control: dispose to background so see-through areas clear between frames.
      bytes.push(0x21, 0xF9, 4, (2 << 2) | (transparent >= 0 ? 1 : 0));
      u16(f.delay);
      bytes.push(transparent >= 0 ? transparent : 0, 0);
      bytes.push(0x2C); u16(0); u16(0); u16(w); u16(h); bytes.push(0);
      bytes.push(minCode);
      lzw(f.idx, minCode, bytes);
      bytes.push(0);
    }
    bytes.push(0x3B);
    return new Uint8Array(bytes);
  }

  return { encode };
})();
