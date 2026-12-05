'use strict';
// From raw renders to sprite pixels: downsampling, alpha, linear → sRGB, color limit with ordered
// dither, outlines, ground shadow, normal maps and filling see-through pixels. Also palettes:
// median cut over a histogram, and reading palette files.
const Pix = (() => {
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

  // k×k box filter of premultiplied linear RGBA (bottom row first) into W×H, top row first.
  function downsample(src, W, H, k, out) {
    const SW = W * k, inv = 1 / (k * k);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let r = 0, g = 0, b = 0, a = 0;
        for (let j = 0; j < k; j++) {
          let i = (((H - 1 - y) * k + j) * SW + x * k) * 4;
          for (let q = 0; q < k; q++, i += 4) { r += src[i]; g += src[i + 1]; b += src[i + 2]; a += src[i + 3]; }
        }
        const o = (y * W + x) * 4;
        out[o] = r * inv; out[o + 1] = g * inv; out[o + 2] = b * inv; out[o + 3] = a * inv;
      }
    }
    return out;
  }

  // OKLab from sRGB (0..1): distances there follow perceived color differences.
  function oklab(r, g, b) {
    r = U.srgb2lin(r); g = U.srgb2lin(g); b = U.srgb2lin(b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    ];
  }

  // Bayer matrix as thresholds in (-0.5, 0.5).
  function bayer(n) {
    let m = [[0]];
    while (m.length < n) {
      const s = m.length, out = [];
      for (let y = 0; y < 2 * s; y++) {
        const row = [];
        for (let x = 0; x < 2 * s; x++) row.push(m[y % s][x % s] * 4 + [[0, 2], [3, 1]][y >= s ? 1 : 0][x >= s ? 1 : 0]);
        out.push(row);
      }
      m = out;
    }
    const flat = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) flat[y * n + x] = (m[y][x] + 0.5) / (n * n) - 0.5;
    return flat;
  }

  // Nearest-color search for a palette, kept between frames while palette and dither stay the same.
  let qCache = null;
  function quantizer(palette, cfg) {
    if (qCache && qCache.palette === palette && qCache.dither === cfg.dither && qCache.amt === cfg.ditherAmt) return qCache;
    const n = palette.length;
    const lab = new Float32Array(n * 3), rgb = new Float32Array(n * 3);
    palette.forEach((c, i) => {
      lab.set(oklab(c[0] / 255, c[1] / 255, c[2] / 255), i * 3);
      rgb[i * 3] = c[0]; rgb[i * 3 + 1] = c[1]; rgb[i * 3 + 2] = c[2];
    });
    // Dither strength scales with how far apart the palette's colors are.
    let spread = 0;
    if (n > 1) {
      let sum = 0;
      for (let i = 0; i < n; i++) {
        let best = Infinity;
        for (let j = 0; j < n; j++) {
          if (i === j) continue;
          const dr = rgb[i * 3] - rgb[j * 3], dg = rgb[i * 3 + 1] - rgb[j * 3 + 1], db = rgb[i * 3 + 2] - rgb[j * 3 + 2];
          const d = dr * dr + dg * dg + db * db;
          if (d < best) best = d;
        }
        sum += Math.sqrt(best) / 255;
      }
      spread = sum / n;
    }
    const size = cfg.dither === 'none' ? 0 : +cfg.dither;
    qCache = { palette, dither: cfg.dither, amt: cfg.ditherAmt, n, lab, rgb, spread: spread * cfg.ditherAmt / 100, size, m: size ? bayer(size) : null, memo: new Map() };
    return qCache;
  }

  function nearest(q, r, g, b) {
    const key = (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
    const hit = q.memo.get(key);
    if (hit !== undefined) return hit;
    const [L, A, B] = oklab(r, g, b);
    let best = 0, bd = Infinity;
    for (let i = 0; i < q.n; i++) {
      const dl = L - q.lab[i * 3], da = A - q.lab[i * 3 + 1], db = B - q.lab[i * 3 + 2];
      const d = dl * dl + da * da + db * db;
      if (d < bd) { bd = d; best = i; }
    }
    if (q.memo.size > 262144) q.memo.clear();
    q.memo.set(key, best);
    return best;
  }

  // Color pass → RGBA bytes, straight alpha, sRGB. Pixel-art mode: hard alpha, then the color
  // limit (when a palette is given) and the outline.
  function color(lin, W, H, cfg, palette) {
    const px = new Uint8ClampedArray(W * H * 4);
    const pixel = cfg.mode === 'pixel', cut = Math.max(cfg.alphaCut / 100, 1e-4);
    const q = pixel && palette && palette.length ? quantizer(palette, cfg) : null;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, a = lin[i + 3];
        if (pixel ? a < cut : a < 0.5 / 255) continue;
        const inv = 1 / a;
        let r = U.lin2srgb(clamp01(lin[i] * inv)), g = U.lin2srgb(clamp01(lin[i + 1] * inv)), b = U.lin2srgb(clamp01(lin[i + 2] * inv));
        if (q) {
          if (q.size) {
            const t = q.m[(y % q.size) * q.size + (x % q.size)] * q.spread;
            r = clamp01(r + t); g = clamp01(g + t); b = clamp01(b + t);
          }
          const k = nearest(q, r, g, b) * 3;
          px[i] = q.rgb[k]; px[i + 1] = q.rgb[k + 1]; px[i + 2] = q.rgb[k + 2];
        } else {
          px[i] = r * 255; px[i + 1] = g * 255; px[i + 2] = b * 255;
        }
        px[i + 3] = pixel ? 255 : Math.min(1, a) * 255;
      }
    }
    if (pixel && cfg.outline !== 'none') outline(px, W, H, cfg, q);
    return px;
  }

  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const N8 = N4.concat([[1, 1], [1, -1], [-1, 1], [-1, -1]]);

  // 1 px outline. Outside: see-through pixels touching the sprite. Inside: the sprite's own edge
  // pixels. "Shade" uses a darker copy of the touching sprite color instead of one color.
  function outline(px, W, H, cfg, q) {
    const mask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) mask[i] = px[i * 4 + 3] ? 1 : 0;
    const src = px.slice();
    const col = U.hexToRgb(cfg.outlineColor);
    const nb = cfg.outlineCorners ? N8 : N4;
    const inside = cfg.outline === 'inner';
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (inside ? !mask[i] : mask[i]) continue;
        let hit = -1;
        for (const [dx, dy] of nb) {
          const nx = x + dx, ny = y + dy;
          const inb = nx >= 0 && ny >= 0 && nx < W && ny < H;
          if (inside) { if (!inb || !mask[ny * W + nx]) { hit = i; break; } }
          else if (inb && mask[ny * W + nx]) { hit = ny * W + nx; break; }
        }
        if (hit < 0) continue;
        let r = col[0], g = col[1], b = col[2];
        if (cfg.outlineShade) {
          r = src[hit * 4] * 0.55; g = src[hit * 4 + 1] * 0.55; b = src[hit * 4 + 2] * 0.55;
          if (q) { const k = nearest(q, r / 255, g / 255, b / 255) * 3; r = q.rgb[k]; g = q.rgb[k + 1]; b = q.rgb[k + 2]; }
        }
        const o = i * 4;
        px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 255;
      }
    }
  }

  // Ground shadow → black with alpha. Pixel art: one flat alpha with a hard edge.
  function shadow(lin, W, H, cfg) {
    const px = new Uint8ClampedArray(W * H * 4);
    const op = cfg.shadowOpacity, pixel = cfg.mode === 'pixel';
    for (let i = 0; i < W * H; i++) {
      let a = Math.min(1, lin[i * 4 + 3]);
      if (pixel) a = a >= op * 0.5 && op > 0 ? op : 0;
      px[i * 4 + 3] = a * 255;
    }
    return px;
  }

  // Puts `under` beneath `top` (both straight-alpha bytes), in place in `top`.
  function under(top, below) {
    for (let i = 0; i < top.length; i += 4) {
      const ca = top[i + 3] / 255;
      if (ca >= 1) continue;
      const sa = below[i + 3] / 255;
      if (sa <= 0) continue;
      const oa = ca + sa * (1 - ca);
      const k = 1 / oa;
      top[i] = (top[i] * ca + below[i] * sa * (1 - ca)) * k;
      top[i + 1] = (top[i + 1] * ca + below[i + 1] * sa * (1 - ca)) * k;
      top[i + 2] = (top[i + 2] * ca + below[i + 2] * sa * (1 - ca)) * k;
      top[i + 3] = oa * 255;
    }
  }

  // Normal pass → tangent-space normal map bytes with the color pass's alpha. Flat (128,128,255)
  // where nothing was drawn (outline pixels, see-through pixels).
  function normal(lin, W, H, colorPx, flipY) {
    const px = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const o = i * 4, al = colorPx[o + 3], a = lin[o + 3];
      if (al > 0 && a > 1e-4) {
        let nx = lin[o] / a * 2 - 1, ny = lin[o + 1] / a * 2 - 1, nz = lin[o + 2] / a * 2 - 1;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        if (flipY) ny = -ny;
        px[o] = (nx * 0.5 + 0.5) * 255; px[o + 1] = (ny * 0.5 + 0.5) * 255; px[o + 2] = (nz * 0.5 + 0.5) * 255;
      } else {
        px[o] = 128; px[o + 1] = 128; px[o + 2] = 255;
      }
      px[o + 3] = al;
    }
    return px;
  }

  // Gives see-through pixels the color of the nearest drawn ones (alpha stays 0), so filtering in
  // the engine does not pull dark edges in. Pixels further than 8 px get the average color.
  function bleed(px, W, H) {
    const n = W * H;
    const known = new Uint8Array(n);
    let any = false, sr = 0, sg = 0, sb = 0, sc = 0;
    for (let i = 0; i < n; i++) {
      if (px[i * 4 + 3] > 0) { known[i] = 1; any = true; sr += px[i * 4]; sg += px[i * 4 + 1]; sb += px[i * 4 + 2]; sc++; }
    }
    if (!any) return;
    const add = [];
    for (let pass = 0; pass < 8; pass++) {
      add.length = 0;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          if (known[i]) continue;
          let r = 0, g = 0, b = 0, c = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= H) continue;
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              if (nx < 0 || nx >= W || (!dx && !dy)) continue;
              const j = ny * W + nx;
              if (known[j] === 1) { r += px[j * 4]; g += px[j * 4 + 1]; b += px[j * 4 + 2]; c++; }
            }
          }
          if (c) add.push(i, r / c, g / c, b / c);
        }
      }
      if (!add.length) break;
      for (let k = 0; k < add.length; k += 4) {
        const i = add[k];
        px[i * 4] = add[k + 1]; px[i * 4 + 1] = add[k + 2]; px[i * 4 + 2] = add[k + 3];
        known[i] = 1;
      }
    }
    const ar = sr / sc, ag = sg / sc, ab = sb / sc;
    for (let i = 0; i < n; i++) if (!known[i]) { px[i * 4] = ar; px[i * 4 + 1] = ag; px[i * 4 + 2] = ab; }
  }

  // ---- palettes ----
  const newHist = () => ({ n: new Float64Array(32768), r: new Float64Array(32768), g: new Float64Array(32768), b: new Float64Array(32768) });

  function histAdd(h, px) {
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 128) continue;
      const k = ((px[i] >> 3) << 10) | ((px[i + 1] >> 3) << 5) | (px[i + 2] >> 3);
      h.n[k]++; h.r[k] += px[i]; h.g[k] += px[i + 1]; h.b[k] += px[i + 2];
    }
  }

  // Median cut on the histogram, then a few k-means rounds. Returns up to `count` [r, g, b].
  function medianCut(h, count) {
    const bins = [];
    for (let k = 0; k < 32768; k++) {
      const n = h.n[k];
      if (n) bins.push({ n, c: [h.r[k] / n, h.g[k] / n, h.b[k] / n] });
    }
    if (!bins.length) return [];
    if (bins.length <= count) return bins.map(b => b.c.map(Math.round));
    const boxes = [bins];
    while (boxes.length < count) {
      let bi = -1, best = -1, ch = 0;
      boxes.forEach((box, i) => {
        if (box.length < 2) return;
        let total = 0;
        const lo = [255, 255, 255], hi = [0, 0, 0];
        for (const b of box) {
          total += b.n;
          for (let c = 0; c < 3; c++) { if (b.c[c] < lo[c]) lo[c] = b.c[c]; if (b.c[c] > hi[c]) hi[c] = b.c[c]; }
        }
        const r = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
        const c = r[0] >= r[1] && r[0] >= r[2] ? 0 : r[1] >= r[2] ? 1 : 2;
        const score = r[c] * Math.sqrt(total);
        if (score > best) { best = score; bi = i; ch = c; }
      });
      if (bi < 0 || best <= 0) break;
      const box = boxes[bi].sort((a, b) => a.c[ch] - b.c[ch]);
      const total = box.reduce((s, b) => s + b.n, 0);
      let acc = 0, s = 1;
      for (let i = 0; i < box.length; i++) { acc += box[i].n; if (acc >= total / 2) { s = i + 1; break; } }
      s = U.clamp(s, 1, box.length - 1);
      boxes.splice(bi, 1, box.slice(0, s), box.slice(s));
    }
    let pal = boxes.map(box => {
      let n = 0, r = 0, g = 0, b = 0;
      for (const x of box) { n += x.n; r += x.c[0] * x.n; g += x.c[1] * x.n; b += x.c[2] * x.n; }
      return [r / n, g / n, b / n];
    });
    for (let it = 0; it < 5; it++) {
      const acc = pal.map(() => [0, 0, 0, 0]);
      for (const b of bins) {
        let bi = 0, bd = Infinity;
        for (let i = 0; i < pal.length; i++) {
          const dr = b.c[0] - pal[i][0], dg = b.c[1] - pal[i][1], db = b.c[2] - pal[i][2];
          const d = dr * dr + dg * dg + db * db;
          if (d < bd) { bd = d; bi = i; }
        }
        const a = acc[bi];
        a[0] += b.c[0] * b.n; a[1] += b.c[1] * b.n; a[2] += b.c[2] * b.n; a[3] += b.n;
      }
      pal = pal.map((p, i) => (acc[i][3] ? [acc[i][0] / acc[i][3], acc[i][1] / acc[i][3], acc[i][2] / acc[i][3]] : p));
    }
    const seen = new Set();
    return pal.map(c => c.map(v => U.clamp(Math.round(v), 0, 255))).filter(c => {
      const k = c.join(',');
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  // GIMP .gpl, JASC .pal, Paint.NET .txt (AARRGGBB), .hex (RRGGBB per line) or any text with hex colors.
  function parsePalette(text) {
    const lines = String(text).split(/\r?\n/);
    const out = [];
    const triple = l => { const m = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})/.exec(l); if (m) out.push([+m[1], +m[2], +m[3]].map(v => Math.min(255, v))); };
    if (/^\s*GIMP Palette/i.test(lines[0] || '')) lines.slice(1).forEach(triple);
    else if (/^\s*JASC-PAL/i.test(lines[0] || '')) lines.slice(3).forEach(triple);
    else {
      for (const l of lines) {
        const t = l.trim();
        if (!t || t[0] === ';' || t.startsWith('//')) continue;
        const m = /#?\b([0-9a-f]{8}|[0-9a-f]{6})\b/i.exec(t);
        if (m) out.push(U.hexToRgb(m[1].length === 8 ? m[1].slice(2) : m[1]));
      }
    }
    return dedupe(out);
  }

  // Swatch image: its distinct opaque colors, or 32 picked by median cut when there are more than 256.
  function paletteFromImage(data) {
    const set = new Map();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const k = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      set.set(k, (set.get(k) || 0) + 1);
      if (set.size > 256) break;
    }
    if (set.size <= 256) return [...set.keys()].map(k => [(k >> 16) & 255, (k >> 8) & 255, k & 255]);
    const h = newHist();
    histAdd(h, data);
    return medianCut(h, 32);
  }

  function dedupe(list) {
    const seen = new Set();
    return list.filter(c => { const k = c.join(','); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 256);
  }

  return { downsample, color, shadow, under, normal, bleed, newHist, histAdd, medianCut, parsePalette, paletteFromImage, quantizer, nearest };
})();
