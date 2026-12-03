'use strict';
// "Two textures" mode: draws the source tiles from an inside texture, an outside texture and border
// settings, then hands them to the same quarter-piece pipeline as hand-drawn tiles.
// Each quarter's shape is a distance to its border line. The border wobble is a sum of sine waves that
// repeat exactly every tile, and the top / bottom / left / right borders each have their own wave,
// so borders always meet across tiles.
AT.procedural = (() => {
  const U = AT.util, R = AT.rules;
  const { OUT, EDGE_H, EDGE_V, INNER, FILL } = R;

  // Resample any texture to T×T, wrapping around the edges so a seamless texture stays seamless.
  function fitTexture(src, T) {
    if (src.width === T && src.height === T) return src;
    const out = new ImageData(T, T);
    const s = src.data, d = out.data, sw = src.width, sh = src.height;
    const fx = sw / T, fy = sh / T;
    const at = (x, y) => ((((y % sh) + sh) % sh) * sw + (((x % sw) + sw) % sw)) * 4;
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        let r = 0, g = 0, b = 0, a = 0, n = 0;
        if (fx >= 1 || fy >= 1) {
          const nx = Math.min(8, Math.max(1, Math.ceil(fx))), ny = Math.min(8, Math.max(1, Math.ceil(fy)));
          for (let j = 0; j < ny; j++) {
            for (let i = 0; i < nx; i++) {
              const k = at(Math.floor((x + (i + 0.5) / nx) * fx), Math.floor((y + (j + 0.5) / ny) * fy));
              const al = s[k + 3];
              r += s[k] * al; g += s[k + 1] * al; b += s[k + 2] * al; a += al; n++;
            }
          }
        } else if (T % sw === 0 && T % sh === 0) {
          const k = at(Math.floor(x * fx), Math.floor(y * fy));
          r = s[k] * s[k + 3]; g = s[k + 1] * s[k + 3]; b = s[k + 2] * s[k + 3]; a = s[k + 3]; n = 1;
        } else {
          const u = (x + 0.5) * fx - 0.5, v = (y + 0.5) * fy - 0.5;
          const x0 = Math.floor(u), y0 = Math.floor(v), tx = u - x0, ty = v - y0;
          for (const [xx, yy, w] of [[x0, y0, (1 - tx) * (1 - ty)], [x0 + 1, y0, tx * (1 - ty)], [x0, y0 + 1, (1 - tx) * ty], [x0 + 1, y0 + 1, tx * ty]]) {
            const k = at(xx, yy), al = s[k + 3] * w;
            r += s[k] * al; g += s[k + 1] * al; b += s[k + 2] * al; a += al;
          }
          n = 1;
        }
        const o = (y * T + x) * 4;
        if (a > 0) { d[o] = r / a; d[o + 1] = g / a; d[o + 2] = b / a; }
        d[o + 3] = a / n;
      }
    }
    return out;
  }

  function wave(r, K, T) {
    const ph = [], w = [];
    for (let k = 1; k <= K; k++) { ph.push(r() * Math.PI * 2); w.push(1 / Math.pow(k, 0.85)); }
    const raw = (t) => {
      let v = 0;
      for (let k = 0; k < K; k++) v += w[k] * Math.sin((2 * Math.PI * (k + 1) * t) / T + ph[k]);
      return v;
    };
    // Only ever sampled at half-pixel steps (pixel centres ± 0.5), so keep a table of those.
    const n = Math.max(2, Math.round(2 * T));
    const tab = new Float32Array(n);
    let max = 1e-6;
    for (let i = 0; i < n; i++) { tab[i] = raw(i / 2); max = Math.max(max, Math.abs(tab[i])); }
    for (let i = 0; i < n; i++) tab[i] /= max;
    return (t) => {
      const u = t * 2, i = Math.floor(u), f = u - i;
      const a = tab[((i % n) + n) % n];
      return f ? a + (tab[(((i + 1) % n) + n) % n] - a) * f : a;
    };
  }

  // Settings (fractions and pixels from the UI) → render parameters in pixels.
  // s: { border, roundOut, roundIn, rough, detail, seed, outlineW, outlineColor, bevel, bevelW, hard }
  // tex: { inside: ImageData|[r,g,b], outside: ImageData|[r,g,b]|null }
  function params(s, T, tex) {
    const half = T / 2;
    const b = U.clamp(s.border * T, 1, half - 1);
    const amp = s.rough * Math.min(b, half - b) * 0.9;
    const r = U.rng((s.seed >>> 0) * 7919 + 17);
    const K = Math.max(1, Math.round(s.detail));
    const L = Math.hypot(0.45, 0.89);
    return {
      T, b, amp,
      R: s.roundOut * Math.max(0, half - b - amp - 0.5),
      Ri: s.roundIn * Math.max(0, b - amp),
      nT: wave(r, K, T), nB: wave(r, K, T), nL: wave(r, K, T), nR: wave(r, K, T),
      ow: Math.min(Math.max(0, s.outlineW), b),
      line: U.hexToRgb(s.outlineColor),
      bevel: s.bevel, bw: Math.max(0.5, s.bevelW),
      hard: !!s.hard,
      Lx: -0.45 / L, Ly: -0.89 / L,
      inside: tex.inside, outside: tex.outside,
    };
  }

  // Signed distance to the border of quarter q in state st (negative = inside), pixel-centre coords.
  function sdq(P, q, st, px, py) {
    if (st === FILL) return -1e6;
    const T = P.T;
    const X = q & 1 ? T - px : px, Y = q & 2 ? T - py : py;
    const bx = P.b + P.amp * (q & 1 ? P.nR(py) : P.nL(py));
    const by = P.b + P.amp * (q & 2 ? P.nB(px) : P.nT(px));
    if (st === EDGE_H) return by - Y;
    if (st === EDGE_V) return bx - X;
    if (st === OUT) {
      const dx = bx + P.R - X, dy = by + P.R - Y;
      return (dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy)) - P.R;
    }
    const dx = X - (bx - P.Ri), dy = Y - (by - P.Ri);
    return -((dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy)) - P.Ri);
  }

  const colourAt = (src, T, x, y) => {
    if (Array.isArray(src)) return [src[0], src[1], src[2], 255];
    const i = (y * T + x) * 4, d = src.data;
    return [d[i], d[i + 1], d[i + 2], d[i + 3]];
  };

  // Strong rough edges can leave a speck of inside cut off near a corner. Inside that does not reach a
  // side of its quarter where the shape continues (the quarter's inner sides, or an outer side with a
  // filled neighbour) is dropped. Anything that reaches a join is kept, so tiles still match.
  function dropSpecks(sd, T, mask) {
    const h = T >> 1;
    const keep = new Uint8Array(T * T), stack = [];
    const quadOf = (x, y) => (x >= h ? 1 : 0) | (y >= h ? 2 : 0);
    const push = (x, y) => { const i = y * T + x; if (!keep[i] && sd[i] < 0.5) { keep[i] = 1; stack.push(i); } };
    for (let q = 0; q < 4; q++) {
      const r = AT.templates.quadRect(T, q);
      const left = !(q & 1), top = !(q & 2);
      const cols = [left ? r.x + r.w - 1 : r.x], rows = [top ? r.y + r.h - 1 : r.y];
      if (left && mask & R.W) cols.push(0);
      if (!left && mask & R.E) cols.push(T - 1);
      if (top && mask & R.N) rows.push(0);
      if (!top && mask & R.S) rows.push(T - 1);
      for (const x of cols) for (let y = r.y; y < r.y + r.h; y++) push(x, y);
      for (const y of rows) for (let x = r.x; x < r.x + r.w; x++) push(x, y);
    }
    while (stack.length) {
      const i = stack.pop(), x = i % T, y = (i - x) / T, q = quadOf(x, y);
      if (x > 0 && quadOf(x - 1, y) === q) push(x - 1, y);
      if (x < T - 1 && quadOf(x + 1, y) === q) push(x + 1, y);
      if (y > 0 && quadOf(x, y - 1) === q) push(x, y - 1);
      if (y < T - 1 && quadOf(x, y + 1) === q) push(x, y + 1);
    }
    for (let i = 0; i < sd.length; i++) if (!keep[i] && sd[i] < 0.5) sd[i] = 1e3;
  }

  // One tile for an 8-bit neighbour mask.
  function renderTile(mask, P) {
    const T = P.T, h = T >> 1;
    const quads = R.cellQuads(mask);
    const sdMap = new Float32Array(T * T);
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const q = (x >= h ? 1 : 0) | (y >= h ? 2 : 0);
        sdMap[y * T + x] = sdq(P, q, quads[q], x + 0.5, y + 0.5);
      }
    }
    if (P.amp > 0) dropSpecks(sdMap, T, mask);
    const out = new ImageData(T, T), d = out.data;
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const q = (x >= h ? 1 : 0) | (y >= h ? 2 : 0);
        const st = quads[q];
        const px = x + 0.5, py = y + 0.5;
        const sd = sdMap[y * T + x];
        let aIn, aFill;
        if (P.hard) { aIn = sd < 0 ? 1 : 0; aFill = sd + P.ow < 0 ? 1 : 0; } else { aIn = U.clamp01(0.5 - sd); aFill = U.clamp01(0.5 - sd - P.ow); }
        const ci = colourAt(P.inside, T, x, y);
        let ir = ci[0], ig = ci[1], ib = ci[2];
        const ia = ci[3] / 255;
        if (P.bevel > 0 && aFill > 0 && st !== FILL) {
          const depth = Math.max(0, -(sd + P.ow));
          if (depth < P.bw) {
            const k = P.hard ? (depth < P.bw / 2 ? 1 : 0.5) : 1 - depth / P.bw;
            const gx = sdq(P, q, st, px + 0.5, py) - sdq(P, q, st, px - 0.5, py);
            const gy = sdq(P, q, st, px, py + 0.5) - sdq(P, q, st, px, py - 0.5);
            const len = Math.hypot(gx, gy);
            if (len > 1e-6) {
              const a = P.bevel * k * ((gx * P.Lx + gy * P.Ly) / len);
              if (a > 0) { ir += (255 - ir) * a * 0.55; ig += (255 - ig) * a * 0.55; ib += (255 - ib) * a * 0.55; } else { const f = 1 + a * 0.5; ir *= f; ig *= f; ib *= f; }
            }
          }
        }
        let or = 0, og = 0, ob = 0, oa = 0;
        if (P.outside) { const co = colourAt(P.outside, T, x, y); or = co[0]; og = co[1]; ob = co[2]; oa = co[3] / 255; }
        const wOut = oa * (1 - aIn), wLine = aIn - aFill, wIn = aFill * ia;
        // Inside texture alpha: where it is see-through, the outside shows below it.
        const wUnder = aFill * (1 - ia) * oa;
        const A = wOut + wLine + wIn + wUnder;
        const o = (y * T + x) * 4;
        if (A <= 1e-4) continue;
        d[o] = (or * (wOut + wUnder) + P.line[0] * wLine + ir * wIn) / A;
        d[o + 1] = (og * (wOut + wUnder) + P.line[1] * wLine + ig * wIn) / A;
        d[o + 2] = (ob * (wOut + wUnder) + P.line[2] * wLine + ib * wIn) / A;
        d[o + 3] = Math.min(1, A) * 255;
      }
    }
    return out;
  }

  function backgroundTile(P) {
    if (!P.outside) return null;
    if (!Array.isArray(P.outside)) return P.outside;
    const out = new ImageData(P.T, P.T);
    const d32 = new Uint32Array(out.data.buffer);
    const c = P.outside;
    d32.fill(((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0);
    return out;
  }

  // Draw every slot of a template. Returns { canvas, slotTiles }.
  function renderTemplate(tpl, P, bgTile) {
    const T = P.T;
    const c = U.canvas(tpl.cols * T, tpl.rows * T);
    const g = U.ctx2d(c);
    const slotTiles = {};
    for (const s of tpl.slots) {
      const img = s.background ? bgTile : renderTile(s.mask, P);
      slotTiles[s.id] = img || null;
      if (img) g.putImageData(img, s.col * T, s.row * T);
    }
    return { canvas: c, slotTiles };
  }

  // A blank guide to draw into: grey island shapes with a dark outline, alternating two greys per tile
  // so tile boundaries show without grid lines in the pixels; the background slot is hatched.
  function guide(tpl, T) {
    const base = { border: 0.25, roundOut: 0, roundIn: 0, rough: 0, detail: 1, seed: 1, outlineW: Math.max(1, Math.round(T / 16)), outlineColor: '#3c4150', bevel: 0, bevelW: 1, hard: true };
    const shades = [params(base, T, { inside: [206, 208, 216], outside: null }), params(base, T, { inside: [176, 180, 194], outside: null })];
    const hatch = new ImageData(T, T);
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const i = (y * T + x) * 4, on = (x + y) % 8 < 4;
        hatch.data[i] = on ? 196 : 222; hatch.data[i + 1] = on ? 214 : 232; hatch.data[i + 2] = on ? 236 : 244; hatch.data[i + 3] = 255;
      }
    }
    const c = U.canvas(tpl.cols * T, tpl.rows * T), g = U.ctx2d(c);
    for (const s of tpl.slots) g.putImageData(s.background ? hatch : renderTile(s.mask, shades[(s.col + s.row) % 2]), s.col * T, s.row * T);
    return c;
  }

  // Inside / outside sources from the UI: { kind: 'builtin'|'color'|'image'|'none', builtin, color, image(ImageData) }.
  function resolveSource(src, T, allowNone) {
    if (allowNone && src.kind === 'none') return null;
    if (src.kind === 'color') return U.hexToRgb(src.color);
    if (src.kind === 'image' && src.image) return fitTexture(src.image, T);
    return AT.samples.texture(src.builtin || 'grass', T);
  }

  return { fitTexture, params, renderTile, renderTemplate, backgroundTile, guide, resolveSource, sdq };
})();
