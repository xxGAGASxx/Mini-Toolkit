/* PBR Map Generator
 * Builds BaseColor, Normal, Roughness, Metallic, Ambient Occlusion, Height and
 * Emission maps from one input texture, previews them on a lit mesh, and
 * exports PNGs or a .zip.
 *
 * Third-party libraries (bundled in js/vendor, loaded in index.html):
 *   three.js r128  - 3D preview            (window.THREE)
 *   JSZip 3.10.1   - .zip export           (window.JSZip)
 * All image processing below is plain JavaScript on typed arrays.
 */
(() => {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */

  const $ = (sel, root = document) => root.querySelector(sel);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const sstep = (a, b, x) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const pause = () => new Promise((r) => setTimeout(r, 16));
  const hexToRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };

  function el(tag, attrs = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === false || v == null) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (v === true) node.setAttribute(k, '');
      else node.setAttribute(k, v);
    }
    for (const kid of kids) if (kid) node.append(kid);
    return node;
  }

  /* ------------------------------------------------------------------ */
  /* Map definitions: one entry per output map, with its settings        */
  /* ------------------------------------------------------------------ */

  const range = (k, label, min, max, step, def, unit = '', extra = {}) =>
    ({ type: 'range', k, label, min, max, step, def, unit, ...extra });
  const select = (k, label, options, def, extra = {}) =>
    ({ type: 'select', k, label, options, def, ...extra });
  const check = (k, label, def, extra = {}) => ({ type: 'check', k, label, def, ...extra });
  const color = (k, label, def, extra = {}) => ({ type: 'color', k, label, def, ...extra });

  const masked = { showIf: (s) => s.source !== 'constant' };

  const MAPS = [
    {
      id: 'basecolor', name: 'Base Color', file: 'BaseColor', on: true,
      hint: 'Albedo with baked shading evened out',
      controls: [
        range('delight', 'Remove shading', 0, 1, 0.01, 0.35),
        range('brightness', 'Brightness', -0.5, 0.5, 0.01, 0),
        range('contrast', 'Contrast', 0.5, 2, 0.01, 1),
        range('saturation', 'Saturation', 0, 2, 0.01, 1),
        range('hue', 'Hue shift', -180, 180, 1, 0, '°'),
      ],
    },
    {
      id: 'normal', name: 'Normal', file: 'Normal', on: true,
      hint: 'Tangent space, built from the height map',
      controls: [
        range('strength', 'Strength', 0, 10, 0.05, 2.5),
        range('smooth', 'Smoothing', 0, 8, 0.1, 0.6, 'px'),
        range('large', 'Large shapes', 0, 1, 0.01, 0.35),
        select('format', 'Green channel', [['opengl', 'OpenGL (Y+)'], ['directx', 'DirectX (Y−)']], 'opengl'),
      ],
    },
    {
      id: 'roughness', name: 'Roughness', file: 'Roughness', on: true,
      hint: 'White is rough, black is glossy',
      controls: [
        range('base', 'Base value', 0, 1, 0.01, 0.7),
        range('variation', 'From brightness', -1, 1, 0.01, -0.45),
        range('crevice', 'Crevice boost', 0, 1, 0.01, 0.2),
        range('smooth', 'Smoothing', 0, 8, 0.1, 0.5, 'px'),
      ],
      note: 'Negative “From brightness” makes bright areas glossier.',
    },
    {
      id: 'metallic', name: 'Metallic', file: 'Metallic', on: false,
      hint: 'Whole surface, or masked from the input',
      controls: [
        select('source', 'Mask from', [['constant', 'Whole surface'], ['luminance', 'Brightness'], ['saturation', 'Colour saturation']], 'constant'),
        range('amount', 'Amount', 0, 1, 0.01, 1),
        range('threshold', 'Threshold', 0, 1, 0.01, 0.6, '', masked),
        range('softness', 'Softness', 0.01, 0.5, 0.01, 0.1, '', masked),
        check('invert', 'Invert mask', false, masked),
      ],
    },
    {
      id: 'ao', name: 'Ambient Occlusion', file: 'AmbientOcclusion', on: true,
      hint: 'Darkens cavities found in the height map',
      controls: [
        range('strength', 'Strength', 0, 3, 0.01, 1),
        range('radius', 'Radius', 1, 64, 0.5, 12, 'px'),
        range('soft', 'Softness', 0, 8, 0.1, 1, 'px'),
      ],
    },
    {
      id: 'height', name: 'Height', file: 'Height', on: true,
      hint: 'Greyscale elevation, white is high',
      controls: [
        select('source', 'Read from', [['luminance', 'Brightness'], ['red', 'Red channel'], ['green', 'Green channel'], ['blue', 'Blue channel']], 'luminance'),
        check('invert', 'Invert, so dark areas are high', false),
        check('auto', 'Stretch to the full black-to-white range', true),
        range('smooth', 'Smoothing', 0, 16, 0.1, 1, 'px'),
        range('contrast', 'Contrast', 0.2, 3, 0.01, 1),
        range('bias', 'Level', -0.5, 0.5, 0.01, 0),
        range('displacement', 'Displacement', 0, 0.3, 0.005, 0.05, '', { previewOnly: true }),
      ],
      note: 'Normal and Ambient Occlusion are built from this map. Displacement only changes the 3D preview.',
    },
    {
      id: 'emission', name: 'Emission', file: 'Emission', on: false,
      hint: 'Glow masked from bright or colourful areas',
      controls: [
        select('mask', 'Mask from', [['luminance', 'Brightness'], ['saturation', 'Colour saturation'], ['color', 'Match a colour']], 'luminance'),
        color('key', 'Colour to match', '#ff8a2a', { showIf: (s) => s.mask === 'color' }),
        range('threshold', 'Threshold', 0, 1, 0.01, 0.6),
        range('softness', 'Softness', 0.01, 0.5, 0.01, 0.08),
        range('intensity', 'Intensity', 0, 3, 0.01, 1),
        color('tint', 'Tint', '#ffffff'),
      ],
    },
  ];
  const BY_ID = Object.fromEntries(MAPS.map((m) => [m.id, m]));

  // When a map's settings change, which outputs must be repainted,
  // and which cached intermediates are stale.
  const AFFECTS = {
    basecolor: ['basecolor'],
    normal: ['normal'],
    roughness: ['roughness'],
    metallic: ['metallic'],
    ao: ['ao', 'roughness'],
    height: ['height', 'normal', 'ao', 'roughness'],
    emission: ['emission'],
  };
  const STALE = { height: ['height', 'ao'], ao: ['ao'] };

  /* ------------------------------------------------------------------ */
  /* Image filters                                                       */
  /* ------------------------------------------------------------------ */

  // One box-blur pass along rows (stride 1) or columns (stride W).
  function boxPass(src, dst, n, lines, stride, lineStride, r, wrap) {
    r = Math.min(r, Math.floor((n - 1) / 2));
    if (r < 1) { dst.set(src); return; }
    const inv = 1 / (2 * r + 1);
    for (let l = 0; l < lines; l++) {
      const base = l * lineStride;
      let sum = 0;
      for (let i = -r; i <= r; i++) {
        let j = i;
        if (j < 0) j = wrap ? j + n : 0;
        sum += src[base + j * stride];
      }
      for (let x = 0; x < n; x++) {
        dst[base + x * stride] = sum * inv;
        let a = x + r + 1;
        if (a >= n) a = wrap ? a - n : n - 1;
        let b = x - r;
        if (b < 0) b = wrap ? b + n : 0;
        sum += src[base + a * stride] - src[base + b * stride];
      }
    }
  }

  // Gaussian blur approximated by three box blurs. Always returns a new array.
  function gaussBlur(src, W, H, sigma, wrap) {
    if (sigma < 0.3) return src.slice();
    const n = 3;
    let wl = Math.floor(Math.sqrt((12 * sigma * sigma) / n + 1));
    if (wl % 2 === 0) wl--;
    const wu = wl + 2;
    const m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4));
    const radii = [0, 1, 2].map((i) => ((i < m ? wl : wu) - 1) / 2);
    const a = new Float32Array(src.length);
    const b = new Float32Array(src.length);
    boxPass(src, a, W, H, 1, W, radii[0], wrap);
    boxPass(a, b, W, H, 1, W, radii[1], wrap);
    boxPass(b, a, W, H, 1, W, radii[2], wrap);
    boxPass(a, b, H, W, W, 1, radii[0], wrap);
    boxPass(b, a, H, W, W, 1, radii[1], wrap);
    boxPass(a, b, H, W, W, 1, radii[2], wrap);
    return b;
  }

  /* ------------------------------------------------------------------ */
  /* Pipeline: turns source pixels + settings into each map              */
  /* Pixel radii are given at 1024 px and scale with the working size.   */
  /* ------------------------------------------------------------------ */

  class Pipeline {
    constructor(rgba, W, H, wrap) {
      this.rgba = rgba;
      this.W = W;
      this.H = H;
      this.N = W * H;
      this.k = Math.max(W, H) / 1024;
      this.wrap = wrap;
      this.cache = {};
    }

    drop(keys) { for (const k of keys) delete this.cache[k]; }
    memo(key, fn) { return this.cache[key] || (this.cache[key] = fn()); }
    blur(src, px) { return gaussBlur(src, this.W, this.H, px * this.k, this.wrap); }

    lum() {
      return this.memo('lum', () => {
        const { rgba, N } = this;
        const L = new Float32Array(N);
        let sum = 0;
        for (let i = 0, j = 0; i < N; i++, j += 4) {
          const v = (0.2126 * rgba[j] + 0.7152 * rgba[j + 1] + 0.0722 * rgba[j + 2]) / 255;
          L[i] = v;
          sum += v;
        }
        this.meanL = sum / N;
        return L;
      });
    }

    lumLarge() { return this.memo('lumLarge', () => this.blur(this.lum(), 40)); }

    chroma() {
      return this.memo('chroma', () => {
        const { rgba, N } = this;
        const C = new Float32Array(N);
        for (let i = 0, j = 0; i < N; i++, j += 4) {
          const r = rgba[j], g = rgba[j + 1], b = rgba[j + 2];
          C[i] = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
        }
        return C;
      });
    }

    height(s) {
      return this.memo('height', () => {
        const { rgba, N } = this;
        let src;
        if (s.source === 'luminance') {
          src = this.lum();
        } else {
          const off = { red: 0, green: 1, blue: 2 }[s.source];
          src = new Float32Array(N);
          for (let i = 0; i < N; i++) src[i] = rgba[i * 4 + off] / 255;
        }
        const h = this.blur(src, s.smooth);
        if (s.invert) for (let i = 0; i < N; i++) h[i] = 1 - h[i];
        if (s.auto) {
          let mn = 1, mx = 0;
          for (let i = 0; i < N; i++) { const v = h[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
          const d = mx - mn;
          if (d > 1e-4) for (let i = 0; i < N; i++) h[i] = (h[i] - mn) / d;
        }
        const c = s.contrast, b = s.bias;
        for (let i = 0; i < N; i++) h[i] = clamp01((h[i] - 0.5) * c + 0.5 + b);
        return h;
      });
    }

    // Cavity-style occlusion: how far each pixel sits below its blurred surroundings.
    occlusion(sAO, sH) {
      return this.memo('ao', () => {
        const { N } = this;
        const h = this.height(sH);
        const near = this.blur(h, sAO.radius);
        const far = this.blur(h, sAO.radius * 3);
        const gain = sAO.strength * 3;
        for (let i = 0; i < N; i++) {
          const d = 0.65 * Math.max(0, near[i] - h[i]) + 0.35 * Math.max(0, far[i] - h[i]);
          near[i] = 1 - clamp01(d * gain);
        }
        return sAO.soft > 0.05 ? this.blur(near, sAO.soft) : near;
      });
    }

    gray(f) {
      const d = new ImageData(this.W, this.H);
      const o = d.data;
      for (let i = 0, j = 0; i < this.N; i++, j += 4) {
        o[j] = o[j + 1] = o[j + 2] = f[i] * 255;
        o[j + 3] = 255;
      }
      return d;
    }

    // S is the full settings object: { basecolor: {...}, normal: {...}, ... }
    out(id, S) {
      switch (id) {
        case 'basecolor': return this.outBaseColor(S.basecolor);
        case 'normal': return this.outNormal(S.normal, S.height);
        case 'roughness': return this.outRoughness(S.roughness, S.ao, S.height);
        case 'metallic': return this.outMetallic(S.metallic);
        case 'ao': return this.gray(this.occlusion(S.ao, S.height));
        case 'height': return this.gray(this.height(S.height));
        case 'emission': return this.outEmission(S.emission);
        default: throw new Error('Unknown map ' + id);
      }
    }

    outBaseColor(s) {
      const { rgba, N } = this;
      const d = new ImageData(this.W, this.H);
      const o = d.data;
      this.lum();
      const mean = this.meanL;
      const flat = s.delight > 0.001 ? this.lumLarge() : null;
      const a = (s.hue * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a);
      const hue = s.hue !== 0;
      const m0 = 0.213 + c * 0.787 - n * 0.213, m1 = 0.715 - c * 0.715 - n * 0.715, m2 = 0.072 - c * 0.072 + n * 0.928;
      const m3 = 0.213 - c * 0.213 + n * 0.143, m4 = 0.715 + c * 0.285 + n * 0.140, m5 = 0.072 - c * 0.072 - n * 0.283;
      const m6 = 0.213 - c * 0.213 - n * 0.787, m7 = 0.715 - c * 0.715 + n * 0.715, m8 = 0.072 + c * 0.928 + n * 0.072;
      const br = s.brightness, ct = s.contrast, sat = s.saturation, de = s.delight;
      for (let i = 0, j = 0; i < N; i++, j += 4) {
        let r = rgba[j] / 255, g = rgba[j + 1] / 255, b = rgba[j + 2] / 255;
        if (flat) {
          // Divide out the low-frequency brightness so shadows and hotspots even up.
          const f = 1 + (mean / Math.max(flat[i], 0.04) - 1) * de;
          r *= f; g *= f; b *= f;
        }
        r = (r + br - 0.5) * ct + 0.5;
        g = (g + br - 0.5) * ct + 0.5;
        b = (b + br - 0.5) * ct + 0.5;
        const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = y + (r - y) * sat; g = y + (g - y) * sat; b = y + (b - y) * sat;
        if (hue) {
          const r2 = m0 * r + m1 * g + m2 * b;
          const g2 = m3 * r + m4 * g + m5 * b;
          const b2 = m6 * r + m7 * g + m8 * b;
          r = r2; g = g2; b = b2;
        }
        o[j] = r * 255; o[j + 1] = g * 255; o[j + 2] = b * 255; o[j + 3] = 255;
      }
      return d;
    }

    outNormal(s, sH) {
      const { W, H, wrap } = this;
      const h0 = this.height(sH);
      const hs = s.smooth > 0.05 ? this.blur(h0, s.smooth) : h0;
      const hl = s.large > 0.005 ? this.blur(h0, 8) : null;
      const gain = s.strength * 4 * this.k;
      const gainL = gain * s.large * 6;
      const flip = s.format === 'directx' ? -1 : 1;
      const d = new ImageData(W, H);
      const o = d.data;
      const xm = new Int32Array(W), xp = new Int32Array(W);
      for (let x = 0; x < W; x++) {
        xm[x] = x > 0 ? x - 1 : wrap ? W - 1 : 0;
        xp[x] = x < W - 1 ? x + 1 : wrap ? 0 : W - 1;
      }
      for (let y = 0, j = 0; y < H; y++) {
        const y0 = y * W;
        const ym = (y > 0 ? y - 1 : wrap ? H - 1 : 0) * W;
        const yp = (y < H - 1 ? y + 1 : wrap ? 0 : H - 1) * W;
        for (let x = 0; x < W; x++, j += 4) {
          const l = xm[x], r = xp[x];
          // Sobel slope of the height field, in image space (y points down).
          let dx = (hs[ym + r] + 2 * hs[y0 + r] + hs[yp + r] - hs[ym + l] - 2 * hs[y0 + l] - hs[yp + l]) * 0.125 * gain;
          let dy = (hs[yp + l] + 2 * hs[yp + x] + hs[yp + r] - hs[ym + l] - 2 * hs[ym + x] - hs[ym + r]) * 0.125 * gain;
          if (hl) {
            dx += (hl[y0 + r] - hl[y0 + l]) * 0.5 * gainL;
            dy += (hl[yp + x] - hl[ym + x]) * 0.5 * gainL;
          }
          const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
          o[j] = (-dx * inv * 0.5 + 0.5) * 255;
          o[j + 1] = (dy * flip * inv * 0.5 + 0.5) * 255; // OpenGL: green points up
          o[j + 2] = (inv * 0.5 + 0.5) * 255;
          o[j + 3] = 255;
        }
      }
      return d;
    }

    outRoughness(s, sAO, sH) {
      const { N } = this;
      const L = this.lum();
      const mean = this.meanL;
      const Ls = s.smooth > 0.05 ? this.blur(L, s.smooth) : L;
      const ao = s.crevice > 0.001 ? this.occlusion(sAO, sH) : null;
      const out = new Float32Array(N);
      const v = s.variation * 1.5;
      for (let i = 0; i < N; i++) {
        out[i] = clamp01(s.base + (Ls[i] - mean) * v + (ao ? (1 - ao[i]) * s.crevice : 0));
      }
      return this.gray(out);
    }

    outMetallic(s) {
      const { N } = this;
      const out = new Float32Array(N);
      if (s.source === 'constant') {
        out.fill(s.amount);
      } else {
        const src = s.source === 'saturation' ? this.chroma() : this.lum();
        const lo = s.threshold - s.softness, hi = s.threshold + s.softness;
        for (let i = 0; i < N; i++) {
          const v = s.invert ? 1 - src[i] : src[i];
          out[i] = sstep(lo, hi, v) * s.amount;
        }
      }
      return this.gray(out);
    }

    outEmission(s) {
      const { rgba, N } = this;
      const d = new ImageData(this.W, this.H);
      const o = d.data;
      const [tr, tg, tb] = hexToRgb(s.tint);
      const [kr, kg, kb] = hexToRgb(s.key).map((v) => v * 255);
      const src = s.mask === 'saturation' ? this.chroma() : s.mask === 'luminance' ? this.lum() : null;
      const lo = s.threshold - s.softness, hi = s.threshold + s.softness;
      const gain = s.intensity;
      for (let i = 0, j = 0; i < N; i++, j += 4) {
        const r = rgba[j], g = rgba[j + 1], b = rgba[j + 2];
        let v;
        if (src) {
          v = src[i];
        } else {
          // Similarity to the key colour: 1 is an exact match.
          const dist = Math.sqrt((r - kr) ** 2 + (g - kg) ** 2 + (b - kb) ** 2) / 441.7;
          v = Math.max(0, 1 - dist * 2.5);
        }
        const m = sstep(lo, hi, v) * gain;
        o[j] = r * m * tr; o[j + 1] = g * m * tg; o[j + 2] = b * m * tb; o[j + 3] = 255;
      }
      return d;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Sample texture, so the tool opens in a working state                */
  /* ------------------------------------------------------------------ */

  function makeSample() {
    const S = 1024;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    let seed = 20261203;
    const rnd = () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    g.fillStyle = '#2b2623'; // mortar, darker than the bricks so it reads as recessed
    g.fillRect(0, 0, S, S);

    const rows = 8, cols = 4, rh = S / rows, bw = S / cols, gap = 10, rad = 7;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw / 2);
      const tones = [];
      for (let i = 0; i < cols; i++) {
        const dark = rnd() < 0.18 ? 9 : 0;
        tones.push([9 + rnd() * 14, 44 + rnd() * 16, 36 + rnd() * 13 - dark]);
      }
      for (let i = -1; i <= cols; i++) {
        const [hh, ss, ll] = tones[((i % cols) + cols) % cols]; // same tone where a brick wraps the edge
        const x = i * bw + off + gap / 2, y = r * rh + gap / 2, w = bw - gap, h = rh - gap;
        g.beginPath();
        g.moveTo(x + rad, y);
        g.arcTo(x + w, y, x + w, y + h, rad);
        g.arcTo(x + w, y + h, x, y + h, rad);
        g.arcTo(x, y + h, x, y, rad);
        g.arcTo(x, y, x + w, y, rad);
        g.closePath();
        g.fillStyle = `hsl(${hh} ${ss}% ${ll}%)`;
        g.fill();
        // Worn edges: a soft darker rim inside each brick.
        g.save();
        g.clip();
        g.lineWidth = 14;
        g.strokeStyle = 'rgba(30, 18, 14, 0.28)';
        g.filter = 'blur(5px)';
        g.stroke();
        g.restore();
      }
    }

    // Tileable value noise for grain and pitting.
    const img = g.getImageData(0, 0, S, S);
    const px = img.data;
    const noise = new Float32Array(S * S);
    let amp = 0.5, total = 0;
    for (const cells of [4, 8, 16, 32, 64, 128]) {
      const grid = new Float32Array(cells * cells);
      for (let i = 0; i < grid.length; i++) grid[i] = rnd();
      const step = cells / S;
      for (let y = 0; y < S; y++) {
        const fy = y * step, y0 = Math.floor(fy), ty = fy - y0;
        const sy = ty * ty * (3 - 2 * ty);
        const r0 = (y0 % cells) * cells, r1 = ((y0 + 1) % cells) * cells;
        for (let x = 0; x < S; x++) {
          const fx = x * step, x0 = Math.floor(fx), tx = fx - x0;
          const sx = tx * tx * (3 - 2 * tx);
          const c0 = x0 % cells, c1 = (x0 + 1) % cells;
          const top = grid[r0 + c0] + (grid[r0 + c1] - grid[r0 + c0]) * sx;
          const bot = grid[r1 + c0] + (grid[r1 + c1] - grid[r1 + c0]) * sx;
          noise[y * S + x] += (top + (bot - top) * sy) * amp;
        }
      }
      total += amp;
      amp *= 0.6;
    }
    for (let i = 0, j = 0; i < S * S; i++, j += 4) {
      const n = noise[i] / total;
      const pit = 0.84 + 0.16 * sstep(0.3, 0.36, n);
      const f = (0.66 + 0.68 * n) * (0.95 + 0.1 * rnd()) * pit;
      px[j] *= f; px[j + 1] *= f; px[j + 2] *= f;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  /* ------------------------------------------------------------------ */
  /* 3D preview (three.js)                                               */
  /* ------------------------------------------------------------------ */

  function createPreview(canvas, mapCanvases) {
    const THREE = window.THREE;
    if (!THREE) return null;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch (err) {
      return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

    // Image-based lighting from a small studio: grey room, bright ceiling, warm and cool side panels.
    const studio = new THREE.Scene();
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const panel = (hex, power, sx, sy, sz, x, y, z, side) => {
      const mat = new THREE.MeshBasicMaterial({ color: hex, side: side || THREE.FrontSide });
      mat.color.multiplyScalar(power);
      const mesh = new THREE.Mesh(unit, mat);
      mesh.scale.set(sx, sy, sz);
      mesh.position.set(x, y, z);
      studio.add(mesh);
    };
    panel(0x5a5b61, 1, 10, 10, 10, 0, 0, 0, THREE.BackSide);
    panel(0x1c1c1f, 1, 10, 0.1, 10, 0, -4.9, 0);
    panel(0xffffff, 9, 5, 0.1, 5, 0, 4.8, 0);
    panel(0xffd9b0, 5, 0.1, 3, 3, -4.8, 1, 1);
    panel(0xb8d0ff, 2.5, 0.1, 4, 3, 4.8, 0.5, -1);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(studio, 0.03).texture;
    pmrem.dispose();

    const key = new THREE.DirectionalLight(0xfff3e4, 1.3);
    scene.add(key);

    const tex = {};
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    for (const [id, cv] of Object.entries(mapCanvases)) {
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso;
      if (id === 'basecolor' || id === 'emission') t.encoding = THREE.sRGBEncoding;
      tex[id] = t;
    }

    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    let mesh = null;
    let shape = 'sphere', tiling = 1, aspect = 1;
    let needs = true, active = true, turntable = false, spin = 0, lastSig = '';
    const orbit = { theta: 0.6, phi: 1.22, dist: 5.2 };

    function place() {
      const fit = Math.max(1, 1.1 / camera.aspect); // pull back on tall, narrow viewports
      const d = orbit.dist * fit, sp = Math.sin(orbit.phi);
      camera.position.set(d * sp * Math.sin(orbit.theta), d * Math.cos(orbit.phi), d * sp * Math.cos(orbit.theta));
      camera.lookAt(0, 0, 0);
      needs = true;
    }

    function build() {
      const rot = mesh ? mesh.rotation.y : 0;
      if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
      let geo, ux = 1;
      if (shape === 'sphere') {
        geo = new THREE.SphereGeometry(1, 256, 128);
        ux = 2; // a sphere is twice as far around as it is tall
      } else if (shape === 'box') {
        geo = new THREE.BoxGeometry(1.45, 1.45, 1.45, 96, 96, 96);
      } else {
        const w = aspect >= 1 ? 2.3 : 2.3 * aspect;
        const h = aspect >= 1 ? 2.3 / aspect : 2.3;
        geo = new THREE.PlaneGeometry(w, h, 220, 220);
      }
      // Tiling is baked into the UVs so every map, including AO on uv2, repeats together.
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ux * tiling, uv.getY(i) * tiling);
      geo.setAttribute('uv2', new THREE.BufferAttribute(uv.array, 2));
      mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.y = shape === 'plane' ? 0 : rot;
      scene.add(mesh);
      needs = true;
    }

    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      place();
    }

    // Orbit with one pointer, pinch with two, wheel to zoom.
    const ptrs = new Map();
    let pinch = 0;
    const clampDist = (d) => Math.min(14, Math.max(2.4, d));
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      pinch = 0;
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      p[0] = e.clientX; p[1] = e.clientY;
      if (ptrs.size === 1) {
        orbit.theta -= dx * 0.008;
        orbit.phi = Math.min(Math.PI - 0.15, Math.max(0.15, orbit.phi - dy * 0.008));
        place();
      } else if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch && d) { orbit.dist = clampDist((orbit.dist * pinch) / d); place(); }
        pinch = d;
      }
    });
    const release = (e) => { ptrs.delete(e.pointerId); pinch = 0; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      orbit.dist = clampDist(orbit.dist * Math.exp(e.deltaY * 0.0012));
      place();
    }, { passive: false });

    let last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (active && turntable && mesh) {
        spin += dt;
        mesh.rotation.y = shape === 'plane' ? Math.sin(spin * 0.6) * 0.7 : mesh.rotation.y + dt * 0.3;
        needs = true;
      }
      if (!needs || !active) return;
      needs = false;
      renderer.render(scene, camera);
    }

    build();
    resize();
    new ResizeObserver(resize).observe(canvas.parentElement);
    requestAnimationFrame(frame);

    return {
      setShape(s) { shape = s; build(); },
      setTiling(t) { tiling = t; build(); },
      setAspect(a) { if (a !== aspect) { aspect = a; if (shape === 'plane') build(); } },
      setTurntable(on) { turntable = on; },
      setActive(on) { active = on; if (on) { resize(); needs = true; } },
      resetView() {
        orbit.theta = 0.6; orbit.phi = 1.22; orbit.dist = 5.2;
        if (mesh) mesh.rotation.y = 0;
        spin = 0;
        place();
      },
      setLight({ angle, height, power, env }) {
        const az = (angle * Math.PI) / 180, elv = (height * Math.PI) / 180;
        key.position.set(Math.cos(elv) * Math.sin(az), Math.sin(elv), Math.cos(elv) * Math.cos(az)).multiplyScalar(6);
        key.intensity = power;
        mat.envMapIntensity = env;
        needs = true;
      },
      touch(id) { tex[id].needsUpdate = true; needs = true; },
      // Bind whichever maps are ticked to the material.
      apply(on, S) {
        mat.map = on.basecolor ? tex.basecolor : null;
        mat.color.set(on.basecolor ? 0xffffff : 0x9a9a9a);
        mat.normalMap = on.normal ? tex.normal : null;
        // three.js expects OpenGL normals; flip green back if the map is exported for DirectX.
        mat.normalScale.set(1, S.normal.format === 'directx' ? -1 : 1);
        mat.roughnessMap = on.roughness ? tex.roughness : null;
        mat.roughness = on.roughness ? 1 : 0.55;
        mat.metalnessMap = on.metallic ? tex.metallic : null;
        mat.metalness = on.metallic ? 1 : 0;
        mat.aoMap = on.ao ? tex.ao : null;
        const disp = on.height ? S.height.displacement : 0;
        mat.displacementMap = disp > 0 ? tex.height : null;
        mat.displacementScale = disp;
        mat.displacementBias = -disp / 2;
        mat.emissiveMap = on.emission ? tex.emission : null;
        mat.emissive.set(on.emission ? 0xffffff : 0x000000);
        const sig = MAPS.map((m) => (on[m.id] ? 1 : 0)).join('') + (disp > 0);
        if (sig !== lastSig) { mat.needsUpdate = true; lastSig = sig; }
        needs = true;
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* App state and UI                                                    */
  /* ------------------------------------------------------------------ */

  const state = {
    src: null, // canvas holding the input texture (longest side capped at 4096)
    name: 'Sample bricks',
    sample: true,
    outSize: '1024',
    wrap: true,
    orm: false,
    sel: 'normal',
    view: '3d',
    tiling: 1,
    busy: false,
  };
  const enabled = {};
  const settings = {};
  const mapCanvas = {};
  const mapCtx = {};
  const cardEl = {};
  let pipe = null;  // preview-resolution pipeline (longest side up to 1024)
  let draft = null; // half-size pipeline, used while a slider is moving to keep it responsive
  let lastDrag = 0;

  for (const m of MAPS) {
    enabled[m.id] = m.on;
    settings[m.id] = Object.fromEntries(m.controls.map((c) => [c.k, c.def]));
  }

  const statusEl = $('#status');
  const toastEl = $('#toast');
  let toastTimer = 0;
  function toast(msg, isError = false) {
    toastEl.textContent = msg;
    toastEl.classList.toggle('is-error', isError);
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, isError ? 7000 : 3500);
  }

  const fmt = (c, v) => {
    const digits = c.step >= 1 ? 0 : c.step >= 0.1 ? 1 : c.step >= 0.01 ? 2 : 3;
    return Number(v).toFixed(digits) + (c.unit === '°' ? '°' : c.unit ? ' ' + c.unit : '');
  };

  /* ---- sizes ---- */

  function dimsFor(longest) {
    const { width, height } = state.src;
    const sc = longest / Math.max(width, height);
    return [Math.max(1, Math.round(width * sc)), Math.max(1, Math.round(height * sc))];
  }
  function outDims() {
    const longest = state.outSize === 'source' ? Math.max(state.src.width, state.src.height) : +state.outSize;
    return dimsFor(longest);
  }
  function previewDims() {
    const [w, h] = outDims();
    return dimsFor(Math.min(Math.max(w, h), 1024));
  }

  function refreshStatus(text) {
    if (text) { statusEl.textContent = text; return; }
    const [w, h] = outDims();
    const count = MAPS.filter((m) => enabled[m.id]).length;
    statusEl.textContent =
      `Input ${state.src.width} × ${state.src.height} · exports ${count} ${count === 1 ? 'map' : 'maps'} at ${w} × ${h}`;
  }

  /* ---- map cards ---- */

  function buildCards() {
    const host = $('#cards');
    const chips = $('#map-chips');
    for (const m of MAPS) {
      const cv = el('canvas', { class: 'thumb', id: `cv-${m.id}`, width: 8, height: 8 });
      mapCanvas[m.id] = cv;
      mapCtx[m.id] = cv.getContext('2d');

      const tick = el('input', {
        type: 'checkbox', class: 'tick', id: `on-${m.id}`, checked: m.on,
        'aria-label': `Generate the ${m.name} map`,
      });
      const toggle = el('button', {
        type: 'button', class: 'card-toggle', 'aria-expanded': 'false', 'aria-controls': `body-${m.id}`,
      }, cv, el('span', { class: 'card-name', text: m.name }), el('span', { class: 'card-hint', text: m.hint }), el('span', { class: 'chev' }));
      const save = el('button', {
        type: 'button', class: 'btn save', title: `Save the ${m.name} map as a PNG`, text: 'PNG ↓',
        'aria-label': `Save the ${m.name} map as a PNG`,
      });

      const body = el('div', { class: 'card-body', id: `body-${m.id}` });
      for (const c of m.controls) body.append(buildControl(m, c));
      const reset = el('button', { type: 'button', class: 'btn btn-quiet', text: 'Reset' });
      body.append(el('div', { class: 'card-foot' }, el('span', { text: m.note || '' }), reset));

      const card = el('section', { class: 'card', 'data-map': m.id },
        el('div', { class: 'card-head' }, tick, toggle, save), body);
      card.classList.toggle('is-off', !m.on);
      cardEl[m.id] = card;
      host.append(card);

      tick.addEventListener('change', () => {
        enabled[m.id] = tick.checked;
        card.classList.toggle('is-off', !tick.checked);
        applyMaterial();
        refreshStatus();
      });
      toggle.addEventListener('click', () => {
        const open = !card.classList.contains('is-open');
        card.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        selectMap(m.id);
      });
      save.addEventListener('click', () => exportMap(m.id));
      reset.addEventListener('click', () => {
        for (const c of m.controls) setControl(m, c, c.def);
        syncRows(m);
        settingsChanged(m, null);
      });

      const chip = el('button', { type: 'button', 'data-map': m.id, 'aria-pressed': 'false', text: m.name });
      chip.addEventListener('click', () => selectMap(m.id));
      chips.append(chip);

      syncRows(m);
    }
  }

  function buildControl(m, c) {
    const id = `${m.id}-${c.k}`;
    let row, input;
    if (c.type === 'range') {
      input = el('input', { type: 'range', id, min: c.min, max: c.max, step: c.step, value: c.def });
      row = el('div', { class: 'row' }, el('label', { for: id, text: c.label }), input,
        el('output', { for: id, id: `${id}-out`, text: fmt(c, c.def) }));
    } else if (c.type === 'select') {
      input = el('select', { id });
      for (const [value, label] of c.options) input.append(el('option', { value, text: label, selected: value === c.def }));
      row = el('div', { class: 'row' }, el('label', { for: id, text: c.label }), input);
    } else if (c.type === 'check') {
      input = el('input', { type: 'checkbox', class: 'tick', id, checked: c.def });
      row = el('div', { class: 'row row-check' }, input, el('label', { for: id, text: c.label }));
    } else {
      input = el('input', { type: 'color', id, value: c.def });
      row = el('div', { class: 'row' }, el('label', { for: id, text: c.label }), input);
    }
    row.dataset.key = c.k;
    input.addEventListener(c.type === 'range' || c.type === 'color' ? 'input' : 'change', () => {
      const v = c.type === 'range' ? +input.value : c.type === 'check' ? input.checked : input.value;
      settings[m.id][c.k] = v;
      if (c.type === 'range') $(`#${id}-out`).textContent = fmt(c, v);
      syncRows(m);
      settingsChanged(m, c);
    });
    return row;
  }

  function setControl(m, c, v) {
    settings[m.id][c.k] = v;
    const input = $(`#${m.id}-${c.k}`);
    if (c.type === 'check') input.checked = v; else input.value = v;
    if (c.type === 'range') $(`#${m.id}-${c.k}-out`).textContent = fmt(c, v);
  }

  // Hide settings that do not apply to the current mode (e.g. threshold for a constant mask).
  function syncRows(m) {
    const card = cardEl[m.id];
    if (!card) return;
    for (const c of m.controls) {
      if (!c.showIf) continue;
      card.querySelector(`.row[data-key="${c.k}"]`).hidden = !c.showIf(settings[m.id]);
    }
  }

  function settingsChanged(m, c) {
    if (!c || !c.previewOnly) {
      pipe.drop(STALE[m.id] || []);
      if (draft) draft.drop(STALE[m.id] || []);
      if (c && c.type === 'range') lastDrag = performance.now();
      schedule(AFFECTS[m.id]);
    }
    applyMaterial();
  }

  function selectMap(id) {
    state.sel = id;
    for (const m of MAPS) cardEl[m.id].classList.toggle('is-selected', m.id === id);
    for (const b of $('#map-chips').children) b.setAttribute('aria-pressed', String(b.dataset.map === id));
    if (state.view === '2d') drawFlat();
  }

  /* ---- generating ---- */

  const dirty = new Set();
  let raf = 0;
  function schedule(ids) {
    for (const id of ids) dirty.add(id);
    if (!raf) raf = requestAnimationFrame(flush);
  }
  const refine = new Set();
  let refineTimer = 0;
  function flush() {
    raf = 0;
    const ids = MAPS.map((m) => m.id).filter((id) => dirty.has(id));
    dirty.clear();
    // While a slider is being dragged, paint at half size; repaint sharp once it rests.
    const quick = draft && performance.now() - lastDrag < 300;
    const p = quick ? draft : pipe;
    try {
      for (const id of ids) {
        const cv = mapCanvas[id];
        if (cv.width !== p.W || cv.height !== p.H) { cv.width = p.W; cv.height = p.H; }
        mapCtx[id].putImageData(p.out(id, settings), 0, 0);
        if (preview) preview.touch(id);
        if (quick) refine.add(id); else refine.delete(id);
      }
      clearTimeout(refineTimer);
      if (refine.size) {
        refineTimer = setTimeout(() => { lastDrag = 0; schedule([...refine]); }, 280);
      }
    } catch (err) {
      console.error(err);
      toast('The maps could not be generated: ' + err.message, true);
    }
    if (state.view === '2d') drawFlat();
  }

  function rebuildPreview() {
    const [w, h] = previewDims();
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(state.src, 0, 0, w, h);
    pipe = new Pipeline(g.getImageData(0, 0, w, h).data, w, h, state.wrap);
    draft = null;
    if (Math.max(w, h) > 512) {
      const dw = Math.max(1, Math.round(w / 2)), dh = Math.max(1, Math.round(h / 2));
      c.width = dw; c.height = dh;
      g.drawImage(state.src, 0, 0, dw, dh);
      draft = new Pipeline(g.getImageData(0, 0, dw, dh).data, dw, dh, state.wrap);
    }
    lastDrag = 0;
    refine.clear();
    if (preview) preview.setAspect(w / h);
    schedule(MAPS.map((m) => m.id));
    refreshStatus();
  }

  function applyMaterial() {
    if (preview) preview.apply(enabled, settings);
  }

  function drawFlat() {
    const src = mapCanvas[state.sel];
    const flat = $('#flat');
    const w = src.width, h = src.height, t = state.tiling;
    flat.width = w; flat.height = h;
    const g = flat.getContext('2d');
    for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) g.drawImage(src, (x * w) / t, (y * h) / t, w / t, h / t);
    $('#vp-note').textContent =
      `${BY_ID[state.sel].name} · preview ${pipe.W} × ${pipe.H}` + (t > 1 ? ` · tiled ${t} × ${t}` : '');
  }

  /* ---- input texture ---- */

  function setSource(img, name, sample) {
    const w = img.width, h = img.height;
    const sc = Math.min(1, 4096 / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * sc));
    c.height = Math.max(1, Math.round(h * sc));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    state.src = c;
    state.name = name;
    state.sample = sample;

    $('#src-name').textContent = name;
    $('#src-meta').textContent = `${w} × ${h}` + (sample ? ' · built-in sample' : sc < 1 ? ` · read at ${c.width} × ${c.height}` : '');
    $('#prefix').value = name.trim().replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') || 'Texture';

    const th = $('#src-thumb'), tg = th.getContext('2d');
    const side = Math.min(c.width, c.height);
    tg.clearRect(0, 0, th.width, th.height);
    tg.drawImage(c, (c.width - side) / 2, (c.height - side) / 2, side, side, 0, 0, th.width, th.height);

    rebuildPreview();
  }

  async function loadFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('That file is not an image. Use a PNG, JPG or WebP texture.', true);
      return;
    }
    try {
      const bmp = await createImageBitmap(file);
      setSource(bmp, file.name.replace(/\.[^.]+$/, ''), false);
      if (bmp.close) bmp.close();
    } catch (err) {
      toast('The image could not be read. Try saving it again as PNG or JPG.', true);
    }
  }

  /* ---- export ---- */

  // Inside Claude, files are saved through the page's downloads capability.
  // Anywhere else (the files hosted on their own) a normal browser download is used.
  async function saveFile(filename, blob) {
    const inClaude = !!(window.claude && window.claude.use);
    const downloads = inClaude ? await window.claude.use('downloads').catch(() => null) : null;
    if (downloads) {
      try {
        await downloads.save({ filename, data: blob });
        toast(`Saved ${filename}`);
      } catch (err) {
        if (err && err.code === 'declined') toast('Save cancelled.');
        else if (err && err.code === 'rate_limited') toast('A save is already waiting for your answer. Finish it, then try again.', true);
        else toast('The file could not be saved from this view. Open the page in a desktop browser and try again.', true);
      }
      return;
    }
    if (inClaude) {
      toast('Saving files is not available in this view. Open the page in a desktop browser and try again.', true);
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(`Saved ${filename}`);
  }

  const prefix = () => ($('#prefix').value.trim().replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'Texture');
  const toPng = (canvas) => new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))), 'image/png'));

  // Renders the listed maps at the full output size and returns [{ name, blob }].
  async function renderFiles(ids, withOrm) {
    const [W, H] = outDims();
    let p = pipe;
    if (W !== pipe.W || H !== pipe.H) {
      refreshStatus(`Rendering at ${W} × ${H}…`);
      await pause();
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(state.src, 0, 0, W, H);
      p = new Pipeline(g.getImageData(0, 0, W, H).data, W, H, state.wrap);
    }
    const scratch = document.createElement('canvas');
    scratch.width = W; scratch.height = H;
    const sg = scratch.getContext('2d');
    const files = [];
    const kept = {};
    for (const id of ids) {
      refreshStatus(`Rendering ${BY_ID[id].name} at ${W} × ${H}…`);
      await pause();
      const data = p.out(id, settings);
      if (withOrm && (id === 'ao' || id === 'roughness' || id === 'metallic')) kept[id] = data;
      sg.putImageData(data, 0, 0);
      files.push({ name: `${prefix()}_${BY_ID[id].file}.png`, blob: await toPng(scratch) });
    }
    if (withOrm && Object.keys(kept).length) {
      refreshStatus('Packing ORM…');
      await pause();
      const d = new ImageData(W, H), o = d.data;
      const ao = kept.ao && kept.ao.data, ro = kept.roughness && kept.roughness.data, me = kept.metallic && kept.metallic.data;
      for (let j = 0; j < o.length; j += 4) {
        o[j] = ao ? ao[j] : 255;      // R: ambient occlusion (white when not generated)
        o[j + 1] = ro ? ro[j] : 128;  // G: roughness
        o[j + 2] = me ? me[j] : 0;    // B: metallic
        o[j + 3] = 255;
      }
      sg.putImageData(d, 0, 0);
      files.push({ name: `${prefix()}_ORM.png`, blob: await toPng(scratch) });
    }
    return files;
  }

  async function withBusy(fn) {
    if (state.busy) return;
    state.busy = true;
    document.querySelectorAll('.save, #export-zip').forEach((b) => { b.disabled = true; });
    if (preview) preview.setActive(false); // pause 3D rendering so the export gets the whole CPU
    try {
      await fn();
    } catch (err) {
      console.error(err);
      toast('Export failed: ' + err.message + '. Try a smaller output size.', true);
    } finally {
      state.busy = false;
      document.querySelectorAll('.save, #export-zip').forEach((b) => { b.disabled = false; });
      if (preview) preview.setActive(state.view === '3d');
      refreshStatus();
    }
  }

  function exportMap(id) {
    return withBusy(async () => {
      const [file] = await renderFiles([id], false);
      await saveFile(file.name, file.blob);
    });
  }

  function exportZip() {
    return withBusy(async () => {
      const ids = MAPS.filter((m) => enabled[m.id]).map((m) => m.id);
      if (!ids.length) { toast('No maps are ticked. Tick at least one map to export.', true); return; }
      if (!window.JSZip) { toast('The .zip library did not load. Save the maps one by one with the PNG buttons.', true); return; }
      const files = await renderFiles(ids, state.orm);
      refreshStatus('Building the .zip…');
      const zip = new window.JSZip();
      for (const f of files) zip.file(f.name, f.blob);
      const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' }); // PNGs are already compressed
      await saveFile(`${prefix()}_maps.zip`, blob);
    });
  }

  /* ---- wiring ---- */

  buildCards();
  const preview = createPreview($('#gl'), mapCanvas);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('#autorotate').checked = !reducedMotion;

  function setView(view) {
    if (view === '3d' && !preview) view = '2d';
    state.view = view;
    for (const b of $('#view-seg').children) b.setAttribute('aria-pressed', String(b.dataset.view === view));
    $('#gl').hidden = view !== '3d';
    $('#flat').hidden = view !== '2d';
    $('#shape-seg').hidden = view !== '3d';
    $('#map-chips').hidden = view !== '2d';
    if (preview) preview.setActive(view === '3d');
    if (view === '2d') drawFlat();
    else $('#vp-note').textContent = 'Drag to orbit · scroll or pinch to zoom';
  }

  function readLight() {
    const light = {
      angle: +$('#light-angle').value,
      height: +$('#light-height').value,
      power: +$('#light-power').value,
      env: +$('#env-power').value,
    };
    $('#light-angle-out').textContent = light.angle + '°';
    $('#light-height-out').textContent = light.height + '°';
    $('#light-power-out').textContent = light.power.toFixed(2);
    $('#env-power-out').textContent = light.env.toFixed(2);
    if (preview) preview.setLight(light);
  }

  for (const id of ['light-angle', 'light-height', 'light-power', 'env-power']) {
    $('#' + id).addEventListener('input', readLight);
  }
  $('#tiling').addEventListener('input', (e) => {
    state.tiling = +e.target.value;
    $('#tiling-out').textContent = state.tiling + '×';
    if (preview) preview.setTiling(state.tiling);
    if (state.view === '2d') drawFlat();
  });
  $('#autorotate').addEventListener('change', (e) => { if (preview) preview.setTurntable(e.target.checked); });
  $('#reset-view').addEventListener('click', () => { if (preview) preview.resetView(); });

  $('#shape-seg').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !preview) return;
    for (const other of $('#shape-seg').children) other.setAttribute('aria-pressed', String(other === b));
    preview.setShape(b.dataset.shape);
  });
  $('#view-seg').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) setView(b.dataset.view);
  });

  $('#out-size').addEventListener('change', (e) => { state.outSize = e.target.value; rebuildPreview(); });
  $('#wrap').addEventListener('change', (e) => { state.wrap = e.target.checked; rebuildPreview(); });
  $('#orm').addEventListener('change', (e) => { state.orm = e.target.checked; });
  $('#export-zip').addEventListener('click', exportZip);

  $('#file').addEventListener('change', (e) => { loadFile(e.target.files[0]); e.target.value = ''; });

  // Drop an image anywhere on the page.
  const veil = $('#drop-veil');
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); veil.hidden = false; } });
  window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) veil.hidden = true; });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    veil.hidden = true;
    loadFile(e.dataTransfer.files[0]);
  });

  // Open in a working state: sample texture, Normal card open.
  if (!preview) {
    const b = $('#view-seg').querySelector('[data-view="3d"]');
    b.disabled = true;
    b.title = 'The 3D preview needs WebGL, which is not available in this browser';
  }
  cardEl.normal.classList.add('is-open');
  cardEl.normal.querySelector('.card-toggle').setAttribute('aria-expanded', 'true');
  selectMap('normal');
  setSource(makeSample(), 'Sample bricks', true);
  applyMaterial();
  readLight();
  if (preview) preview.setTurntable($('#autorotate').checked);
  setView(preview ? '3d' : '2d');
  if (!preview) toast('The 3D preview needs WebGL, which is not available here. Showing the 2D map view instead.', true);
})();
