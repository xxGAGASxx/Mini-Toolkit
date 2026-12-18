'use strict';
// Palette import: colors read from a palette file, or taken out of a
// reference image (the dominant colors, plus any the user picks by hand).

var GA = GA || {};

GA.palette = (() => {
  const { normalizeHex, rgbToHex } = GA.gradient;

  // interface PaletteSource {
  //   name: string;
  //   /** Colors found in the file, or extracted from the image. '#rrggbb', no duplicates. */
  //   colors: string[];
  //   /** Set when the source is an image: kept so colors can be picked from it. */
  //   image: HTMLImageElement | null;
  // }

  const PALETTE_ACCEPT = '.hex,.gpl,.pal,.txt,.json,.ase,.css,image/png,image/jpeg,image/webp,image/gif,image/bmp';

  const MAX_COLORS = 256;

  function unique(colors) {
    const seen = new Set();
    for (const c of colors) {
      if (c && !seen.has(c)) seen.add(c);
      if (seen.size >= MAX_COLORS) break;
    }
    return [...seen];
  }

  const byte = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const fromBytes = (r, g, b) => rgbToHex([byte(r) / 255, byte(g) / 255, byte(b) / 255]);

  /**
   * Read colors from a text palette. Understands GIMP (.gpl), JASC (.pal),
   * Paint.NET (.txt), one-hex-per-line (.hex), JSON, and falls back to every
   * hex or rgb() color it can find in the text.
   */
  function parsePaletteText(input) {
    const text = input.replace(/^\uFEFF/, '');
    const lines = text.split(/\r?\n/).map((l) => l.trim());

    if (/^GIMP Palette/i.test(lines[0] ?? '')) {
      return unique(
        lines.slice(1).map((l) => {
          const m = /^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(\s|$)/.exec(l);
          return m ? fromBytes(+m[1], +m[2], +m[3]) : null;
        }),
      );
    }
    if (/^JASC-PAL/i.test(lines[0] ?? '')) {
      return unique(
        lines.slice(3).map((l) => {
          const m = /^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})$/.exec(l);
          return m ? fromBytes(+m[1], +m[2], +m[3]) : null;
        }),
      );
    }
    if (/^[[{]/.test(text.trim())) {
      try {
        const found = [];
        const walk = (v) => {
          if (typeof v === 'string') found.push(normalizeHex(v));
          else if (Array.isArray(v)) v.forEach(walk);
          else if (v && typeof v === 'object') Object.values(v).forEach(walk);
        };
        walk(JSON.parse(text));
        if (found.some((c) => c)) return unique(found);
      } catch {
        // Not JSON after all: fall through to the generic reader.
      }
    }
    // Lines that are nothing but hex digits: 6 (Lospec .hex) or 8 with alpha first (Paint.NET).
    const data = lines.filter((l) => l && !l.startsWith(';') && !l.startsWith('//'));
    if (data.length && data.every((l) => /^#?([0-9a-f]{6}|[0-9a-f]{8})$/i.test(l))) {
      return unique(data.map((l) => normalizeHex(l.replace('#', '').slice(-6))));
    }
    const found = [];
    const pattern = /#([0-9a-f]{6}|[0-9a-f]{3})\b|rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/gi;
    for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
      found.push(m[1] ? normalizeHex(m[1]) : fromBytes(+m[2], +m[3], +m[4]));
    }
    return unique(found);
  }

  /** Read the color entries of an Adobe Swatch Exchange (.ase) file. */
  function parseAse(buffer) {
    const view = new DataView(buffer);
    if (buffer.byteLength < 12 || view.getUint32(0) !== 0x41534546) throw new Error('This is not a valid .ase file.');
    const blocks = view.getUint32(8);
    const found = [];
    let offset = 12;
    for (let i = 0; i < blocks && offset + 6 <= buffer.byteLength; i++) {
      const type = view.getUint16(offset);
      const length = view.getUint32(offset + 2);
      const start = offset + 6;
      offset = start + length;
      if (type !== 0x0001 || offset > buffer.byteLength) continue;
      let p = start + 2 + view.getUint16(start) * 2; // skip the UTF-16 name
      const model = String.fromCharCode(view.getUint8(p), view.getUint8(p + 1), view.getUint8(p + 2), view.getUint8(p + 3));
      p += 4;
      const f = (k) => view.getFloat32(p + k * 4);
      if (model === 'RGB ') {
        found.push(fromBytes(f(0) * 255, f(1) * 255, f(2) * 255));
      } else if (model === 'Gray') {
        found.push(fromBytes(f(0) * 255, f(0) * 255, f(0) * 255));
      } else if (model === 'CMYK') {
        const k = 1 - f(3);
        found.push(fromBytes((1 - f(0)) * k * 255, (1 - f(1)) * k * 255, (1 - f(2)) * k * 255));
      } else if (model === 'LAB ') {
        found.push(labToHex(f(0) * 100, f(1), f(2)));
      }
    }
    return unique(found);
  }

  /** CIE L*a*b* (D50, as swatch files store it) to sRGB. */
  function labToHex(L, a, b) {
    const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
    const inv = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
    const X = 0.96422 * inv(fx), Y = inv(fy), Z = 0.82521 * inv(fz);
    const lin = [
      3.1338561 * X - 1.6168667 * Y - 0.4906146 * Z,
      -0.9787684 * X + 1.9161415 * Y + 0.033454 * Z,
      0.0719453 * X - 0.2289914 * Y + 1.4052427 * Z,
    ];
    const srgb = lin.map((c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
    return fromBytes(srgb[0] * 255, srgb[1] * 255, srgb[2] * 255);
  }

  /**
   * The image's dominant colors by median cut: the pixels are split again and
   * again along the channel that varies most, and each final box gives its
   * average color. Largest box first. Transparent pixels are ignored.
   */
  function extractColors(image, width, height, count) {
    const scale = Math.min(1, 160 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const pixels = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] >= 128) pixels.push((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    }
    if (!pixels.length) return [];

    const measure = (px) => {
      const lo = [255, 255, 255], hi = [0, 0, 0];
      for (const p of px) {
        for (let c = 0; c < 3; c++) {
          const v = (p >> (16 - c * 8)) & 255;
          if (v < lo[c]) lo[c] = v;
          if (v > hi[c]) hi[c] = v;
        }
      }
      let channel = 0;
      for (let c = 1; c < 3; c++) if (hi[c] - lo[c] > hi[channel] - lo[channel]) channel = c;
      return { px, channel, range: hi[channel] - lo[channel] };
    };
    const boxes = [measure(pixels)];
    while (boxes.length < count) {
      // Split the box that spreads widest, weighted a little by how many pixels it holds.
      let pick = -1;
      let score = 0;
      boxes.forEach((box, i) => {
        const s = box.range * Math.sqrt(box.px.length);
        if (box.px.length > 1 && box.range > 0 && s > score) (pick = i), (score = s);
      });
      if (pick < 0) break;
      const box = boxes[pick];
      const shift = 16 - box.channel * 8;
      box.px.sort((p, q) => ((p >> shift) & 255) - ((q >> shift) & 255));
      const mid = box.px.length >> 1;
      boxes.splice(pick, 1, measure(box.px.slice(0, mid)), measure(box.px.slice(mid)));
    }
    boxes.sort((p, q) => q.px.length - p.px.length);
    // A flat image has fewer colors than boxes: boxes that came out almost alike count once.
    const kept = [];
    for (const box of boxes) {
      let r = 0, g = 0, b = 0;
      for (const p of box.px) {
        r += (p >> 16) & 255;
        g += (p >> 8) & 255;
        b += p & 255;
      }
      const n = box.px.length;
      const color = [r / n, g / n, b / n];
      const alike = kept.some((k) => Math.max(Math.abs(k[0] - color[0]), Math.abs(k[1] - color[1]), Math.abs(k[2] - color[2])) < 10);
      if (!alike) kept.push(color);
    }
    return unique(kept.map((c) => fromBytes(c[0], c[1], c[2])));
  }

  function decodeImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('The image could not be read.'));
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('The image could not be read.'));
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /** Load a palette file or a reference image. `count` is how many colors to extract from an image. */
  async function loadPalette(file, count) {
    const name = file.name;
    if (file.type.startsWith('image/') && file.type !== 'image/svg+xml') {
      const image = await decodeImage(file);
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('The image has no size.');
      return { name, image, colors: extractColors(image, image.naturalWidth, image.naturalHeight, count) };
    }
    const colors = /\.ase$/i.test(name) ? parseAse(await file.arrayBuffer()) : parsePaletteText(await file.text());
    if (!colors.length) {
      throw new Error('No colors found in this file. Supported: .hex, .gpl, .pal, .ase, Paint.NET .txt, JSON, or any text with hex colors.');
    }
    return { name, image: null, colors };
  }

  return {
    PALETTE_ACCEPT, parsePaletteText, parseAse, extractColors, loadPalette,
  };
})();
