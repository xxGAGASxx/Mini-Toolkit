'use strict';
// PNG encoder: 8-bit RGBA, a filter chosen per row, zlib through CompressionStream.
// Unlike canvas.toBlob it keeps the color stored under fully transparent pixels, which the
// "fill see-through pixels" option relies on.
const Png = (() => {
  function chunk(type, data) {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    dv.setUint32(8 + data.length, U.crc32(out.subarray(4, 8 + data.length)));
    return out;
  }

  // Filters 0-4 (None, Sub, Up, Average, Paeth); keeps the one with the smallest sum of
  // absolute signed bytes, the usual heuristic.
  function filterRows(px, w, h) {
    const stride = w * 4;
    const out = new Uint8Array((stride + 1) * h);
    const cand = [0, 1, 2, 3, 4].map(() => new Uint8Array(stride));
    for (let y = 0; y < h; y++) {
      const row = y * stride, prev = row - stride;
      let best = 0, bestSum = Infinity;
      for (let f = 0; f < 5; f++) {
        const c = cand[f];
        let sum = 0;
        for (let i = 0; i < stride; i++) {
          const x = px[row + i];
          const a = i >= 4 ? px[row + i - 4] : 0;
          const b = y > 0 ? px[prev + i] : 0;
          let v;
          if (f === 0) v = x;
          else if (f === 1) v = x - a;
          else if (f === 2) v = x - b;
          else if (f === 3) v = x - ((a + b) >> 1);
          else {
            const cc = i >= 4 && y > 0 ? px[prev + i - 4] : 0;
            const p = a + b - cc, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - cc);
            v = x - (pa <= pb && pa <= pc ? a : pb <= pc ? b : cc);
          }
          v &= 255;
          c[i] = v;
          sum += v < 128 ? v : 256 - v;
          if (sum >= bestSum) break; // cannot win any more; its row data is never used
        }
        if (sum < bestSum) { bestSum = sum; best = f; }
      }
      const o = y * (stride + 1);
      out[o] = best;
      out.set(cand[best], o + 1);
    }
    return out;
  }

  // px: RGBA bytes, straight alpha, top row first. Returns the file as Uint8Array.
  async function encode(px, w, h) {
    const ihdr = new Uint8Array(13);
    const dv = new DataView(ihdr.buffer);
    dv.setUint32(0, w);
    dv.setUint32(4, h);
    ihdr[8] = 8;  // bit depth
    ihdr[9] = 6;  // RGBA
    const idat = await U.deflate(filterRows(px, w, h), 'deflate');
    const parts = [
      new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))
    ];
    const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }

  return { encode };
})();
