'use strict';
// Color math and gradient evaluation.
// A gradient runs along t: 0 = bottom of the cell, 1 = top.

var GA = GA || {};

GA.gradient = (() => {
  // type ColorSpace = 'oklab' | 'linear' | 'srgb';
  // type RGB = [number, number, number];

  // interface Gradient {
  //   top: string; // '#rrggbb'
  //   bottom: string;
  //   mid: string | null; // optional middle stop
  //   midPos: number; // 0..1, position of the middle stop
  // }

  function normalizeHex(input) {
    let s = input.trim().toLowerCase();
    if (s.startsWith('#')) s = s.slice(1);
    if (/^[0-9a-f]{3}$/.test(s)) s = s.split('').map((c) => c + c).join('');
    return /^[0-9a-f]{6}$/.test(s) ? '#' + s : null;
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function rgbToHex(c) {
    const b = (v) => Math.round(clamp01(v) * 255);
    return '#' + ((1 << 24) | (b(c[0]) << 16) | (b(c[1]) << 8) | b(c[2])).toString(16).slice(1);
  }

  const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

  function rgbToOklab(c) {
    const r = toLinear(c[0]);
    const g = toLinear(c[1]);
    const b = toLinear(c[2]);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }

  /** Linear-light RGB of an OKLab color, not clamped: a channel outside 0..1 means out of gamut. */
  function oklabToLinear(c) {
    const l = Math.pow(c[0] + 0.3963377774 * c[1] + 0.2158037573 * c[2], 3);
    const m = Math.pow(c[0] - 0.1055613458 * c[1] - 0.0638541728 * c[2], 3);
    const s = Math.pow(c[0] - 0.0894841775 * c[1] - 1.291485548 * c[2], 3);
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
  }

  function oklabToRgb(c) {
    const lin = oklabToLinear(c);
    return [clamp01(toSrgb(lin[0])), clamp01(toSrgb(lin[1])), clamp01(toSrgb(lin[2]))];
  }

  /**
   * Shift a color's hue (degrees), saturation and brightness (each -1..1).
   * Works on lightness, chroma and hue in OKLab, so equal steps look equal on
   * every color. A result that sRGB cannot show gives up chroma, never hue.
   */
  function adjustHex(hex, hue, saturation, brightness) {
    if (!hue && !saturation && !brightness) return hex;
    const lab = rgbToOklab(hexToRgb(hex));
    const L = clamp01(lab[0] + brightness * 0.5);
    let chroma = Math.hypot(lab[1], lab[2]) * Math.max(0, 1 + saturation);
    const angle = Math.atan2(lab[2], lab[1]) + (hue * Math.PI) / 180;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const fits = (c) => oklabToLinear([L, c * cos, c * sin]).every((v) => v >= -1e-4 && v <= 1 + 1e-4);
    if (!fits(chroma)) {
      let low = 0, high = chroma;
      for (let i = 0; i < 14; i++) {
        const mid = (low + high) / 2;
        if (fits(mid)) low = mid;
        else high = mid;
      }
      chroma = low;
    }
    return rgbToHex(oklabToRgb([L, chroma * cos, chroma * sin]));
  }

  function mix(a, b, t, space) {
    const lerp = (x, y) => [
      x[0] + (y[0] - x[0]) * t,
      x[1] + (y[1] - x[1]) * t,
      x[2] + (y[2] - x[2]) * t,
    ];
    if (space === 'srgb') return lerp(a, b);
    if (space === 'linear') {
      const r = lerp(a.map(toLinear), b.map(toLinear));
      return [toSrgb(r[0]), toSrgb(r[1]), toSrgb(r[2])];
    }
    return oklabToRgb(lerp(rgbToOklab(a), rgbToOklab(b)));
  }

  /** Color of the gradient at t (0 = bottom, 1 = top), as sRGB 0..1. */
  function evalGradient(g, t, space) {
    t = clamp01(t);
    const top = hexToRgb(g.top);
    const bottom = hexToRgb(g.bottom);
    if (!g.mid) return mix(bottom, top, t, space);
    const mid = hexToRgb(g.mid);
    const p = Math.min(0.98, Math.max(0.02, g.midPos));
    return t < p ? mix(bottom, mid, t / p, space) : mix(mid, top, (t - p) / (1 - p), space);
  }

  function cloneGradient(g) {
    return { top: g.top, bottom: g.bottom, mid: g.mid, midPos: g.midPos };
  }

  /** Lighten or darken a color by shifting OKLab lightness. */
  function shade(hex, dL) {
    const lab = rgbToOklab(hexToRgb(hex));
    lab[0] = clamp01(lab[0] + dL);
    return rgbToHex(oklabToRgb(lab));
  }

  /** A starting gradient for a flat source color: lighter on top, darker below. */
  function gradientFromColor(hex) {
    return { top: shade(hex, 0.07), bottom: shade(hex, -0.09), mid: null, midPos: 0.5 };
  }

  /** Distinct, moderately saturated colors for sources that carry no color. */
  function paletteColor(i) {
    const hue = ((i % 12) * 137.508 * Math.PI) / 180;
    return rgbToHex(oklabToRgb([0.72, 0.11 * Math.cos(hue), 0.11 * Math.sin(hue)]));
  }

  // ---- Steps and dithering -------------------------------------------------

  // type Dither = 'none' | 'ordered' | 'noise';

  /** How a gradient is broken up when it is drawn into its cell. */
  // interface Effect {
  //   /** Number of color bands, or 0 for a smooth gradient. */
  //   steps: number;
  //   /** How neighboring colors are mixed: a fixed 4×4 pattern, or random noise. */
  //   dither: Dither;
  //   /** Strength of the dither, 0..1. At 1 the bands blend fully into each other. */
  //   amount: number;
  // }

  const NO_EFFECT = { steps: 0, dither: 'none', amount: 0 };

  const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  /** Repeatable random number in 0..1 for a texel, so a cell's noise never changes between redraws. */
  function hash(x, y, seed) {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  /**
   * Apply steps and dithering to a gradient position t (0..1) for the texel at
   * (x, y) inside its cell. Returns the position to look the color up at.
   */
  function applyEffect(t, x, y, e, seed) {
    let jitter = 0;
    if (e.dither !== 'none' && e.amount > 0) {
      const threshold = e.dither === 'ordered' ? (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 : hash(x, y, seed);
      jitter = (threshold - 0.5) * e.amount;
    }
    if (e.steps >= 2) {
      const band = Math.min(e.steps - 1, Math.max(0, Math.floor(t * e.steps + jitter)));
      return band / (e.steps - 1);
    }
    return clamp01(t + jitter * 0.5);
  }

  /** True when the cell's texels differ across its width, so linear groups must spread over it. */
  const variesAcross = (e) => e.dither !== 'none' && e.amount > 0;

  return {
    normalizeHex, hexToRgb, rgbToHex, rgbToOklab, oklabToRgb, adjustHex, evalGradient,
    cloneGradient, shade, gradientFromColor, paletteColor, NO_EFFECT, applyEffect, variesAcross,
  };
})();
