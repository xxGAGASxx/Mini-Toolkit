/* HUDsmith render core
   Node model, shape geometry, canvas renderer and SVG writer.
   Everything here works on plain JSON nodes and knows nothing about the editor. */
'use strict';

/* ---------- model ---------- */

const BLENDS = [['source-over', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'],
  ['lighter', 'Add'], ['darken', 'Darken'], ['lighten', 'Lighten'], ['color-dodge', 'Color dodge'],
  ['color-burn', 'Color burn'], ['hard-light', 'Hard light'], ['soft-light', 'Soft light'],
  ['difference', 'Difference'], ['exclusion', 'Exclusion'], ['hue', 'Hue'], ['saturation', 'Saturation'],
  ['color', 'Color'], ['luminosity', 'Luminosity']];
const cssBlend = b => b === 'source-over' ? 'normal' : b === 'lighter' ? 'plus-lighter' : b;

const PAINT = { type: 'solid', color: '#8b90a0', stops: [[0, '#ffffff'], [1, '#3a3f52']], angle: 90, cx: .5, cy: .5, scale: 1, asset: '', fit: 'cover' };

/* Every node carries every property. Colours are #rrggbb or #rrggbbaa. */
const DEF = {
  id: '', name: '', type: 'rect', x: 0, y: 0, w: 120, h: 80, rot: 0, opacity: 1, blend: 'source-over', visible: true, locked: false,
  ax: 'start', ay: 'start',                                   // anchors: start | center | end | stretch | scale
  radius: 0, corner: 'round', corners: [1, 1, 1, 1],          // rect
  sides: 6, points: 5, inner: .5, round: 0,                   // polygon, star
  ringT: .3, ringStart: 0, ringSweep: 360,                    // ring
  kind: 'arrow', amt: .5, flip: false,                        // preset shape
  text: 'Text', font: 'Barlow Semi Condensed', size: 24, weight: 700, italic: false, align: 'center', spacing: 0, lineH: 1.2,
  fill: { ...PAINT },
  outline: { on: false, width: 2, align: 'inside', dash: false, dashLen: 8, dashGap: 6, paint: { ...PAINT, color: '#14161d' } },
  shadow: { on: false, color: '#00000080', x: 0, y: 4, blur: 10 },
  inShadow: { on: false, color: '#00000080', x: 0, y: 2, blur: 6 },
  glow: { on: false, color: '#ffffffb0', size: 14, strength: 1 },
  inGlow: { on: false, color: '#ffffff80', size: 10, strength: 1 },
  bevel: { on: false, size: 4, strength: .5, angle: 110, hi: '#ffffff', lo: '#000000', soft: true },
  pattern: { on: false, type: 'stripes', color: '#ffffff26', size: 12, thick: .5, angle: 45, blend: 'source-over' },
  noise: { on: false, amount: .2, scale: 1, mono: true, seed: 7, blend: 'overlay' },
  blur: { on: false, size: 6 },
  dither: { on: false, levels: 4, size: 2, matrix: 4, alpha: false },
  clip: false, mask: 'none',                                  // mask: none | alpha | invert
  layout: { type: 'none', gap: 8, pad: 8, align: 'start', cols: 3, fit: false },
  children: []
};
const EFFECTS = ['outline', 'shadow', 'inShadow', 'glow', 'inGlow', 'bevel', 'pattern', 'noise', 'blur', 'dither'];
const STYLE_KEYS = ['fill', ...EFFECTS, 'radius', 'corner', 'corners'];
const TYPE_NAMES = { rect: 'Rectangle', ellipse: 'Ellipse', polygon: 'Polygon', star: 'Star', ring: 'Ring', shape: 'Shape', text: 'Text' };

const clone = o => JSON.parse(JSON.stringify(o));
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function merge(base, over) {
  const out = clone(base);
  for (const k in over) {
    const v = over[k];
    if (v === undefined) continue;
    out[k] = isObj(v) && isObj(out[k]) ? merge(out[k], v) : (v && typeof v === 'object' ? clone(v) : v);
  }
  return out;
}

let _seq = 0;
const uid = () => 'n' + (++_seq);

/* Build a full node from a partial one. Shorthands: a colour string as fill or outline paint;
   naming an effect without "on" switches it on. */
function mk(p) {
  p = { ...p };
  const solid = c => typeof c === 'string' ? { type: 'solid', color: c } : c;
  if (p.fill) p.fill = solid(p.fill);
  if (p.outline && p.outline.paint) p.outline = { ...p.outline, paint: solid(p.outline.paint) };
  for (const k of EFFECTS) if (p[k] && p[k].on === undefined) p[k] = { ...p[k], on: true };
  const kids = p.children || [];
  const n = merge(DEF, { ...p, children: [] });
  n.children = kids.map(mk);
  n.id = uid();
  if (!n.name) n.name = n.type === 'text' ? String(n.text).split('\n')[0].slice(0, 24) : TYPE_NAMES[n.type] || 'Layer';
  return n;
}
/* Fill in anything a saved node is missing and keep the id counter ahead of loaded ids. */
function revive(p) {
  const n = merge(DEF, { ...p, children: [] });
  n.children = (p.children || []).map(revive);
  _seq = Math.max(_seq, parseInt(String(n.id).slice(1)) || 0);
  if (!n.id) n.id = uid();
  return n;
}
function cloneFresh(n) { const c = clone(n); (function re(m) { m.id = uid(); m.children.forEach(re); })(c); return c; }

/* ---------- colour ---------- */

function rgba(c) {
  let h = String(c || '#000').replace('#', '');
  if (h.length <= 4) h = [...h].map(x => x + x).join('');
  const v = parseInt(h.slice(0, 6), 16) || 0;
  return [v >> 16 & 255, v >> 8 & 255, v & 255, h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
}
const hex2 = v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
const hex6 = c => { const [r, g, b] = rgba(c); return '#' + hex2(r) + hex2(g) + hex2(b); };
const withAlpha = (c, a) => hex6(c) + (a >= 1 ? '' : hex2(a * 255));
const alphaMul = (c, k) => withAlpha(c, Math.min(1, rgba(c)[3] * k));

/* ---------- shape geometry (SVG path data, also fed to Path2D) ---------- */

const D2R = Math.PI / 180;
const f2 = v => +(+v).toFixed(2);

function fitPts(pts) {                                         // stretch points to the unit box
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1;
  return pts.map(([x, y]) => [(x - x0) / w, (y - y0) / h]);
}
function roundedPoly(pts, r) {
  let d = '';
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    if (!(r > 0)) { d += (i ? 'L' : 'M') + f2(p1[0]) + ' ' + f2(p1[1]); continue; }
    const v1 = [p0[0] - p1[0], p0[1] - p1[1]], v2 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l1 = Math.hypot(...v1) || 1, l2 = Math.hypot(...v2) || 1, k = Math.min(r, l1 / 2, l2 / 2);
    const a = [p1[0] + v1[0] / l1 * k, p1[1] + v1[1] / l1 * k], b = [p1[0] + v2[0] / l2 * k, p1[1] + v2[1] / l2 * k];
    d += (i ? 'L' : 'M') + f2(a[0]) + ' ' + f2(a[1]) + 'Q' + f2(p1[0]) + ' ' + f2(p1[1]) + ' ' + f2(b[0]) + ' ' + f2(b[1]);
  }
  return d + 'Z';
}
function rectD(w, h, r, style, cs) {                           // cs: which corners get the radius [tl, tr, br, bl]
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  const c = cs.map(v => v ? r : 0);
  const turn = (rr, x, y) => !rr ? '' : style === 'chamfer' ? `L${f2(x)} ${f2(y)}`
    : `A${f2(rr)} ${f2(rr)} 0 0 ${style === 'notch' ? 0 : 1} ${f2(x)} ${f2(y)}`;
  return `M${f2(c[0])} 0L${f2(w - c[1])} 0` + turn(c[1], w, c[1]) + `L${f2(w)} ${f2(h - c[2])}` + turn(c[2], w - c[2], h)
    + `L${f2(c[3])} ${f2(h)}` + turn(c[3], 0, h - c[3]) + `L0 ${f2(c[0])}` + turn(c[0], c[0], 0) + 'Z';
}
function ringD(n) {                                            // angles: 0 at the top, clockwise
  const rx = n.w / 2, ry = n.h / 2, k = Math.min(1, Math.max(0, 1 - n.ringT)), ix = rx * k, iy = ry * k;
  const sw = Math.min(360, Math.max(1, n.ringSweep));
  const pt = (a, ax, ay) => `${f2(rx + ax * Math.sin(a * D2R))} ${f2(ry - ay * Math.cos(a * D2R))}`;
  if (sw >= 360) {
    let d = `M${pt(0, rx, ry)}A${f2(rx)} ${f2(ry)} 0 1 1 ${pt(180, rx, ry)}A${f2(rx)} ${f2(ry)} 0 1 1 ${pt(0, rx, ry)}Z`;
    if (k > 0) d += `M${pt(0, ix, iy)}A${f2(ix)} ${f2(iy)} 0 1 0 ${pt(180, ix, iy)}A${f2(ix)} ${f2(iy)} 0 1 0 ${pt(0, ix, iy)}Z`;
    return d;
  }
  const a0 = n.ringStart, a1 = a0 + sw, big = sw > 180 ? 1 : 0;
  return `M${pt(a0, rx, ry)}A${f2(rx)} ${f2(ry)} 0 ${big} 1 ${pt(a1, rx, ry)}`
    + (k > 0 ? `L${pt(a1, ix, iy)}A${f2(ix)} ${f2(iy)} 0 ${big} 0 ${pt(a0, ix, iy)}Z` : `L${f2(rx)} ${f2(ry)}Z`);
}
/* Preset shapes as unit-box polygons. "a" is the shape's one adjustable amount, 0..1. */
const KINDS = {
  arrow: a => { const k = 1 - (.2 + .5 * a); return [[0, .3], [k, .3], [k, 0], [1, .5], [k, 1], [k, .7], [0, .7]]; },
  chevron: a => { const t = .2 + .6 * a; return [[0, 0], [t, 0], [1, .5], [t, 1], [0, 1], [1 - t, .5]]; },
  play: () => [[0, 0], [1, .5], [0, 1]],
  parallelogram: a => { const s = .05 + .45 * a; return [[s, 0], [1, 0], [1 - s, 1], [0, 1]]; },
  trapezoid: a => { const s = .05 + .4 * a; return [[s, 0], [1 - s, 0], [1, 1], [0, 1]]; },
  hexbar: a => { const k = .05 + .4 * a; return [[k, 0], [1 - k, 0], [1, .5], [1 - k, 1], [k, 1], [0, .5]]; },
  diamond: () => [[.5, 0], [1, .5], [.5, 1], [0, .5]],
  cross: a => { const t = .15 + .45 * a, p = (1 - t) / 2, q = (1 + t) / 2; return [[p, 0], [q, 0], [q, p], [1, p], [1, q], [q, q], [q, 1], [p, 1], [p, q], [0, q], [0, p], [p, p]]; },
  close: a => KINDS.cross(a * .6).map(([x, y]) => [(x - .5) * .707 - (y - .5) * .707, (x - .5) * .707 + (y - .5) * .707]),
  check: () => [[0, .56], [.14, .4], [.37, .63], [.86, .08], [1, .22], [.37, .92]],
  shield: a => { const s = .35 + .4 * a; return [[0, 0], [1, 0], [1, s], [.5, 1], [0, s]]; },
  banner: a => { const k = .02 + .2 * a; return [[0, 0], [1, 0], [1 - k, .5], [1, 1], [0, 1], [k, .5]]; },
  tag: a => { const k = .1 + .3 * a; return [[0, 0], [1 - k, 0], [1, .5], [1 - k, 1], [0, 1]]; },
  bubble: a => { const b = 1 - (.12 + .25 * a); return [[0, 0], [1, 0], [1, b], [.34, b], [.16, 1], [.19, b], [0, b]]; },
  bolt: () => [[.62, 0], [.12, .56], [.46, .56], [.3, 1], [.88, .4], [.54, .4], [.8, 0]],
  heart: () => Array.from({ length: 48 }, (_, i) => { const t = i / 24 * Math.PI; return [16 * Math.sin(t) ** 3, -13 * Math.cos(t) + 5 * Math.cos(2 * t) + 2 * Math.cos(3 * t) + Math.cos(4 * t)]; }),
  gem: a => { const k = .1 + .3 * a; return [[k, 0], [1 - k, 0], [1, .36], [.5, 1], [0, .36]]; },
  sword: a => { const b = .08 + .2 * a, l = .5 - b, r = .5 + b; return [[.5, 0], [r, .1], [r, .68], [1, .68], [1, .77], [.6, .77], [.6, .9], [.68, .92], [.68, 1], [.32, 1], [.32, .92], [.4, .9], [.4, .77], [0, .77], [0, .68], [l, .68], [l, .1]]; },
  potion: () => [[.28, 0], [.72, 0], [.72, .1], [.65, .1], [.65, .34], ...Array.from({ length: 25 }, (_, i) => { const t = (-66 + i * 13) * Math.PI / 180; return [.5 + .5 * Math.cos(t), .66 + .34 * Math.sin(t)]; }), [.35, .34], [.35, .1], [.28, .1]],
};
function shapeD(n) {
  const { w, h } = n, sc = pts => pts.map(([x, y]) => [x * w, y * h]);
  switch (n.type) {
    case 'ellipse': return `M0 ${f2(h / 2)}A${f2(w / 2)} ${f2(h / 2)} 0 1 1 ${f2(w)} ${f2(h / 2)}A${f2(w / 2)} ${f2(h / 2)} 0 1 1 0 ${f2(h / 2)}Z`;
    case 'polygon': {
      const k = Math.max(3, Math.round(n.sides)), p = [];
      for (let i = 0; i < k; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / k; p.push([Math.cos(a), Math.sin(a)]); }
      return roundedPoly(sc(fitPts(p)), n.round);
    }
    case 'star': {
      const k = Math.max(3, Math.round(n.points)), p = [];
      for (let i = 0; i < k * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / k, r = i % 2 ? n.inner : 1; p.push([Math.cos(a) * r, Math.sin(a) * r]); }
      return roundedPoly(sc(fitPts(p)), n.round);
    }
    case 'ring': return ringD(n);
    case 'shape': {
      let p = fitPts((KINDS[n.kind] || KINDS.arrow)(Math.min(1, Math.max(0, n.amt))));
      if (n.flip) p = p.map(([x, y]) => [1 - x, y]).reverse();
      return roundedPoly(sc(p), n.round);
    }
    case 'text': return `M0 0H${f2(w)}V${f2(h)}H0Z`;           // text clips and hit-tests by its box
    default: return rectD(w, h, n.radius, n.corner, n.corners);
  }
}

/* Pattern tiles, drawn in a T×T cell. t is the thickness amount, 0..1. */
const PATTERNS = {
  stripes: (T, t) => ({ d: `M0 0H${T * t}V${T}H0Z` }),
  dots: (T, t) => { const r = T * t / 2, c = T / 2; return { d: `M${c - r} ${c}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z` }; },
  checker: T => ({ d: `M0 0H${T / 2}V${T / 2}H0ZM${T / 2} ${T / 2}H${T}V${T}H${T / 2}Z` }),
  grid: (T, t) => { const k = Math.max(.5, T * t * .25); return { d: `M0 0H${T}V${k}H0ZM0 ${k}H${k}V${T}H0Z` }; },
  diamonds: (T, t) => { const r = T * t / 2, c = T / 2; return { d: `M${c} ${c - r}L${c + r} ${c}L${c} ${c + r}L${c - r} ${c}Z` }; },
  plus: (T, t) => { const k = T * t * .2, c = T / 2, a = T * .3; return { d: `M${c - k} ${c - a}H${c + k}V${c - k}H${c + a}V${c + k}H${c + k}V${c + a}H${c - k}V${c + k}H${c - a}V${c - k}H${c - k}Z` }; },
  zigzag: (T, t) => ({ d: `M${-T / 2} ${T * .25}L0 ${T * .75}L${T / 2} ${T * .25}L${T} ${T * .75}L${T * 1.5} ${T * .25}`, stroke: Math.max(.5, T * t * .4) }),
  waves: (T, t) => ({ d: `M${-T / 2} ${T / 2}q${T / 4} ${-T / 2} ${T / 2} 0t${T / 2} 0t${T / 2} 0t${T / 2} 0`, stroke: Math.max(.5, T * t * .4) }),
  bricks: (T, t) => { const k = Math.max(.5, T * t * .2), h = T / 2; return { d: `M0 0H${T}V${k}H0ZM0 ${h}H${T}V${h + k}H0ZM0 0H${k}V${h}H0ZM${h} ${h}H${h + k}V${T}H${h}Z` }; },
  triangles: T => ({ d: `M0 ${T}L${T / 2} 0L${T} ${T}Z` }),
};

/* An outline's dash pattern [dash, gap]. A zero-length dash would draw nothing, so it has a floor. */
const dashOf = o => [Math.max(.5, +o.dashLen || 0), Math.max(0, +o.dashGap || 0)];

function gradLine(angle, w, h) {                               // 0 = left to right, 90 = top to bottom
  const c = Math.cos(angle * D2R), s = Math.sin(angle * D2R), L = (Math.abs(w * c) + Math.abs(h * s)) / 2;
  return [w / 2 - c * L, h / 2 - s * L, w / 2 + c * L, h / 2 + s * L];
}

/* ---------- bounds ---------- */

/* How far a node's own paint reaches past its box (outline, shadow, glow). Whole pixels. */
function selfPad(n) {
  const o = n.outline;
  let p = o.on ? (o.align === 'outside' ? o.width * 2 : o.align === 'center' ? o.width : 0) : 0, e = 0;
  if (n.shadow.on) e = Math.max(e, Math.max(Math.abs(n.shadow.x), Math.abs(n.shadow.y)) + n.shadow.blur * 1.3);
  if (n.glow.on) e = Math.max(e, n.glow.size * 1.3);
  if (n.type === 'text') p = Math.max(p, n.size * .35);
  return p + e > 0 ? Math.ceil(p + e) + 2 : 0;
}
/* Box, in the node's own space, that holds the node, its effects and its unclipped children. */
function fullBounds(n) {
  const p = selfPad(n), b = { x0: -p, y0: -p, x1: n.w + p, y1: n.h + p };
  if (!n.clip) for (const k of n.children) if (k.visible && k.mask === 'none') {
    const kb = fullBounds(k), cx = k.x + k.w / 2, cy = k.y + k.h / 2, c = Math.cos(k.rot * D2R), s = Math.sin(k.rot * D2R);
    for (const [px, py] of [[kb.x0, kb.y0], [kb.x1, kb.y0], [kb.x1, kb.y1], [kb.x0, kb.y1]]) {
      const dx = px - k.w / 2, dy = py - k.h / 2, X = cx + dx * c - dy * s, Y = cy + dx * s + dy * c;
      b.x0 = Math.min(b.x0, X); b.y0 = Math.min(b.y0, Y); b.x1 = Math.max(b.x1, X); b.y1 = Math.max(b.y1, Y);
    }
  }
  const e = n.blur.on ? Math.ceil(n.blur.size * 1.5) + 1 : 0;
  return { x0: Math.floor(b.x0) - e, y0: Math.floor(b.y0) - e, x1: Math.ceil(b.x1) + e, y1: Math.ceil(b.y1) + e };
}

/* ---------- canvas renderer ---------- */

const mkCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.min(8192, Math.ceil(w))); c.height = Math.max(1, Math.min(8192, Math.ceil(h)));
  return c;
};
const HAS_FILTER = (() => { try { return typeof document.createElement('canvas').getContext('2d').filter === 'string'; } catch (e) { return false; } })();

function rng(seed) {                                           // mulberry32
  let a = (seed | 0) + 0x6D2B79F5;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function drawText(x, n, stroke) {
  x.font = `${n.italic ? 'italic ' : ''}${n.weight} ${n.size}px "${n.font}", sans-serif`;
  x.textAlign = n.align; x.textBaseline = 'middle';
  if ('letterSpacing' in x) x.letterSpacing = n.spacing + 'px';
  const lines = String(n.text).split('\n'), lh = n.size * n.lineH;
  const tx = n.align === 'left' ? 0 : n.align === 'right' ? n.w : n.w / 2;
  let ty = n.h / 2 - (lines.length - 1) * lh / 2;
  for (const line of lines) { stroke ? x.strokeText(line, tx, ty) : x.fillText(line, tx, ty); ty += lh; }
}

/* Flood the padded box of n with a paint. */
function drawPaint(x, p, n, env, pad) {
  const { w, h } = n;
  if (p.type === 'none') return;
  if (p.type === 'image') {
    const im = env.images[p.asset];
    if (!im || !im.complete || !im.naturalWidth) return;
    const iw = im.naturalWidth, ih = im.naturalHeight;
    if (p.fit === 'tile') { x.fillStyle = x.createPattern(im, 'repeat'); x.fillRect(0, 0, w, h); return; }
    let dw = w, dh = h;
    if (p.fit !== 'stretch') { const s = (p.fit === 'cover' ? Math.max : Math.min)(w / iw, h / ih); dw = iw * s; dh = ih * s; }
    x.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
    return;
  }
  if (p.type === 'solid') x.fillStyle = p.color;
  else {
    let g;
    if (p.type === 'radial') g = x.createRadialGradient(p.cx * w, p.cy * h, 0, p.cx * w, p.cy * h, Math.max(w, h) / 2 * p.scale);
    else if (p.type === 'conic' && x.createConicGradient) g = x.createConicGradient(p.angle * D2R, p.cx * w, p.cy * h);
    else g = x.createLinearGradient(...gradLine(p.angle, w, h));
    for (const [t, c] of p.stops) g.addColorStop(Math.min(1, Math.max(0, t)), c);
    x.fillStyle = g;
  }
  x.fillRect(-pad, -pad, w + 2 * pad, h + 2 * pad);
}

/* A blurred, tinted copy of src's alpha. Uses the canvas shadow so it works in every browser. */
function tint(src, color, blur, dx, dy) {
  const c = mkCanvas(src.width, src.height), x = c.getContext('2d'), OFF = src.width + Math.ceil(blur) * 2 + 8;
  x.shadowColor = color; x.shadowBlur = blur; x.shadowOffsetX = OFF + dx; x.shadowOffsetY = dy;
  x.drawImage(src, -OFF, 0);
  return c;
}

/* In-place box blur of one Float32 channel; outside the image counts as zero. */
function boxBlur(a, w, h, r, passes) {
  const b = new Float32Array(a.length), k = 1 / (2 * r + 1);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      const o = y * w; let s = 0;
      for (let x = 0; x <= r && x < w; x++) s += a[o + x];
      for (let x = 0; x < w; x++) { b[o + x] = s * k; if (x + r + 1 < w) s += a[o + x + r + 1]; if (x - r >= 0) s -= a[o + x - r]; }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = 0; y <= r && y < h; y++) s += b[y * w + x];
      for (let y = 0; y < h; y++) { a[y * w + x] = s * k; if (y + r + 1 < h) s += b[(y + r + 1) * w + x]; if (y - r >= 0) s -= b[(y - r) * w + x]; }
    }
  }
  return a;
}

/* Bevel: treat blurred alpha as a height map and light its slope. */
function bevel(c, b, S) {
  const w = c.width, h = c.height, x = c.getContext('2d'), im = x.getImageData(0, 0, w, h), d = im.data;
  const a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
  const r = Math.max(1, Math.round(b.size * S * (b.soft ? .5 : 1)));
  boxBlur(a, w, h, r, b.soft ? 2 : 1);
  const lx = Math.cos(b.angle * D2R), ly = -Math.sin(b.angle * D2R), gain = (2 * r + 1) * b.strength * (b.soft ? 1.6 : 1);
  const hi = rgba(b.hi), lo = rgba(b.lo);
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    const i = y * w + xx, j = i * 4;
    if (!d[j + 3]) continue;
    const l = xx > 0 ? i - 1 : i, rr = xx < w - 1 ? i + 1 : i, u = y > 0 ? i - w : i, dn = y < h - 1 ? i + w : i;
    const gx = (a[rr] - a[l]) / (rr - l || 1), gy = (a[dn] - a[u]) / ((dn - u) / w || 1);
    const v = -(gx * lx + gy * ly) * gain, col = v > 0 ? hi : lo, t = Math.min(1, Math.abs(v)) * col[3];
    if (t < .004) continue;
    d[j] += (col[0] - d[j]) * t; d[j + 1] += (col[1] - d[j + 1]) * t; d[j + 2] += (col[2] - d[j + 2]) * t;
  }
  x.putImageData(im, 0, 0);
}

const BAYER = {
  2: [0, 2, 3, 1],
  4: [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
  8: [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21]
};
/* Ordered dither: pixelate to z.size, then quantise each channel to z.levels with a Bayer threshold.
   The pixel grid is lined up with the node's own origin (pad px in from the canvas corner). */
function dither(c, z, S, pad) {
  const px = Math.max(1, Math.round(z.size * S)), sh = (px - (Math.round(pad * S) % px)) % px;
  const s = mkCanvas((c.width + sh) / px, (c.height + sh) / px), sx = s.getContext('2d');
  sx.drawImage(c, sh / px, sh / px, c.width / px, c.height / px);
  const im = sx.getImageData(0, 0, s.width, s.height), d = im.data, N = BAYER[z.matrix] ? z.matrix : 4, M = BAYER[N], L = Math.max(1, z.levels - 1);
  for (let y = 0; y < s.height; y++) for (let xx = 0; xx < s.width; xx++) {
    const i = (y * s.width + xx) * 4, t = (M[(y % N) * N + xx % N] + .5) / (N * N) - .5;
    for (let k = 0; k < 3; k++) d[i + k] = Math.min(L, Math.max(0, Math.round(d[i + k] / 255 * L + t))) / L * 255;
    if (z.alpha) d[i + 3] = d[i + 3] / 255 + t >= .5 ? 255 : 0;
  }
  sx.putImageData(im, 0, 0);
  const x = c.getContext('2d');
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
  x.imageSmoothingEnabled = false; x.drawImage(s, -sh, -sh, s.width * px, s.height * px); x.restore();
}

function blurCanvas(c, r) {                                    // r is a blur radius like a shadow's: sigma = r / 2
  const o = mkCanvas(c.width, c.height), x = o.getContext('2d');
  if (HAS_FILTER) { x.filter = `blur(${r / 2}px)`; x.drawImage(c, 0, 0); return o; }
  const im = c.getContext('2d').getImageData(0, 0, c.width, c.height), d = im.data, N = c.width * c.height;
  const ch = [0, 1, 2, 3].map(() => new Float32Array(N));
  for (let i = 0; i < N; i++) { const a = d[i * 4 + 3] / 255; ch[0][i] = d[i * 4] * a; ch[1][i] = d[i * 4 + 1] * a; ch[2][i] = d[i * 4 + 2] * a; ch[3][i] = d[i * 4 + 3]; }
  for (const f of ch) boxBlur(f, c.width, c.height, Math.max(1, Math.round(r / 2)), 3);
  for (let i = 0; i < N; i++) { const a = ch[3][i] / 255 || 1; d[i * 4] = ch[0][i] / a; d[i * 4 + 1] = ch[1][i] / a; d[i * 4 + 2] = ch[2][i] / a; d[i * 4 + 3] = ch[3][i]; }
  x.putImageData(im, 0, 0);
  return o;
}

/* One node's own pixels: fill, pattern, noise, inner effects, outline, bevel, glow, shadow, dither.
   Returns { c, x0, y0 }: a canvas and where its corner sits in the node's space. */
function renderSelf(n, S, env) {
  const P = selfPad(n), W = Math.ceil((n.w + 2 * P) * S), H = Math.ceil((n.h + 2 * P) * S);
  const layer = () => { const x = mkCanvas(W, H).getContext('2d'); x.setTransform(S, 0, 0, S, P * S, P * S); return x; };
  const blit = (x, src, op = 'source-over', alpha = 1, dx = 0, dy = 0) => {
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = op; x.globalAlpha = alpha; x.drawImage(src, dx, dy); x.restore();
  };
  const stamp = (x, src, strength, dx = 0, dy = 0) => { for (let k = strength; k > 0; k--) blit(x, src, 'source-over', Math.min(1, k), dx, dy); };
  const isText = n.type === 'text', path = isText ? null : new Path2D(shapeD(n)), o = n.outline;

  const F = layer();                                           // the shape as an alpha mask
  F.fillStyle = '#000'; isText ? drawText(F, n, false) : F.fill(path);
  const body = layer();

  if (n.fill.type !== 'none' || n.pattern.on || n.noise.on || n.inShadow.on || n.inGlow.on) {
    const L = layer();
    drawPaint(L, n.fill, n, env, P);
    if (n.pattern.on) {
      const p = n.pattern, T = Math.max(2, p.size), px = Math.max(2, Math.round(T * S)), tile = mkCanvas(px, px), t = tile.getContext('2d');
      const def = (PATTERNS[p.type] || PATTERNS.stripes)(T, p.thick);
      t.scale(px / T, px / T);
      if (def.stroke) { t.strokeStyle = p.color; t.lineWidth = def.stroke; t.stroke(new Path2D(def.d)); }
      else { t.fillStyle = p.color; t.fill(new Path2D(def.d)); }
      const pat = L.createPattern(tile, 'repeat');
      pat.setTransform(new DOMMatrix().rotate(p.angle).scale(T / px));
      L.save(); L.globalCompositeOperation = p.blend; L.fillStyle = pat; L.fillRect(-P, -P, n.w + 2 * P, n.h + 2 * P); L.restore();
    }
    if (n.noise.on) {
      const z = n.noise, sc = Math.max(.5, z.scale), nc = mkCanvas(n.w / sc, n.h / sc), nx = nc.getContext('2d');
      const im = nx.createImageData(nc.width, nc.height), d = im.data, r = rng(z.seed);
      for (let i = 0; i < d.length; i += 4) { const v = r() * 255; d[i] = v; d[i + 1] = z.mono ? v : r() * 255; d[i + 2] = z.mono ? v : r() * 255; d[i + 3] = 255; }
      nx.putImageData(im, 0, 0);
      L.save(); L.imageSmoothingEnabled = false; L.globalAlpha = z.amount; L.globalCompositeOperation = z.blend;
      L.drawImage(nc, 0, 0, nc.width * sc, nc.height * sc); L.restore();
    }
    if (n.inShadow.on || n.inGlow.on) {                        // blur the outside of the shape back into it
      const a = n.inShadow, g = n.inGlow;
      const M = Math.ceil(S * Math.max(a.on ? Math.abs(a.x) + Math.abs(a.y) + a.blur : 0, g.on ? g.size : 0)) + 2;
      const inv = mkCanvas(W + 2 * M, H + 2 * M), ix = inv.getContext('2d');
      ix.fillStyle = '#000'; ix.fillRect(0, 0, inv.width, inv.height);
      ix.globalCompositeOperation = 'destination-out'; ix.drawImage(F.canvas, M, M);
      if (a.on) blit(L, tint(inv, a.color, a.blur * S, a.x * S, a.y * S), 'source-over', 1, -M, -M);
      if (g.on) stamp(L, tint(inv, g.color, g.size * S, 0, 0), g.strength, -M, -M);
    }
    blit(L, F.canvas, 'destination-in');
    blit(body, L.canvas);
  }

  if (o.on && o.width > 0 && o.paint.type !== 'none') {
    const O = layer();                                         // the outline band as an alpha mask
    O.strokeStyle = '#000'; O.lineJoin = isText ? 'round' : 'miter'; O.miterLimit = 2;
    O.lineWidth = o.align === 'center' ? o.width : o.width * 2;
    if (o.dash) O.setLineDash(dashOf(o));                     // in node units: the transform scales it
    isText ? drawText(O, n, true) : O.stroke(path);
    if (o.align === 'inside') blit(O, F.canvas, 'destination-in');
    if (o.align === 'outside') blit(O, F.canvas, 'destination-out');
    const OL = layer();
    drawPaint(OL, o.paint, n, env, P);
    blit(OL, O.canvas, 'destination-in');
    blit(body, OL.canvas, o.align === 'outside' ? 'lighter' : 'source-over');   // "lighter" keeps the seam closed
  }

  if (n.bevel.on) bevel(body.canvas, n.bevel, S);

  let out = body;
  if (n.shadow.on || n.glow.on) {
    out = layer();
    if (n.shadow.on) blit(out, tint(body.canvas, n.shadow.color, n.shadow.blur * S, n.shadow.x * S, n.shadow.y * S));
    if (n.glow.on) stamp(out, tint(body.canvas, n.glow.color, n.glow.size * S, 0, 0), n.glow.strength);
    blit(out, body.canvas);
  }
  if (n.dither.on) dither(out.canvas, n.dither, S, P);
  return { c: out.canvas, x0: -P, y0: -P };
}

/* Cache keys. A node's own pixels depend on everything except where it sits and what it holds. */
const KEY_SKIP = new Set(['id', 'name', 'x', 'y', 'rot', 'opacity', 'blend', 'visible', 'locked', 'ax', 'ay', 'layout', 'mask', 'clip', 'children']);
function selfKey(n) { return JSON.stringify(n, function (k, v) { return this === n && KEY_SKIP.has(k) ? undefined : v; }); }
function fullKey(n) {
  let s = selfKey(n) + (n.clip ? 'C' : '');
  for (const k of n.children) if (k.visible) s += `[${k.x},${k.y},${k.rot},${k.opacity},${k.blend},${k.mask}:${fullKey(k)}]`;
  return s;
}

function nodeXform(x, k) { x.translate(k.x + k.w / 2, k.y + k.h / 2); x.rotate(k.rot * D2R); x.translate(-k.w / 2, -k.h / 2); }

/* Paint sibling nodes into x. (ox, oy) is where their parent's origin sits, in document units.
   Siblings flagged as masks are not drawn; they cut the others instead. */
function paintKids(x, kids, S, env, ox, oy) {
  kids = kids.filter(k => k.visible);
  const masks = kids.filter(k => k.mask !== 'none');
  const put = (t, k, plain) => {
    const r = renderNode(k, S, env);
    t.save(); t.setTransform(S, 0, 0, S, ox * S, oy * S); nodeXform(t, k);
    t.globalAlpha = k.opacity; t.globalCompositeOperation = plain ? 'source-over' : k.blend;
    t.drawImage(r.c, r.x0, r.y0, r.c.width / S, r.c.height / S); t.restore();
  };
  if (!masks.length) { for (const k of kids) put(x, k); return; }
  const L = mkCanvas(x.canvas.width, x.canvas.height).getContext('2d');
  for (const k of kids) if (k.mask === 'none') put(L, k);
  for (const k of masks) {
    const m = mkCanvas(L.canvas.width, L.canvas.height).getContext('2d');
    put(m, k, true);
    L.save(); L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = k.mask === 'invert' ? 'destination-out' : 'destination-in';
    L.drawImage(m.canvas, 0, 0); L.restore();
  }
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(L.canvas, 0, 0); x.restore();
}

/* A node with its children, clipping and layer blur. env = { cache: Map, images: {id: Image}, epoch } */
function renderNode(n, S, env) {
  const kids = n.children.filter(k => k.visible), pre = S + '|' + env.epoch + '|', key = pre + fullKey(n);
  let e = env.cache.get(n.id);
  if (e && e.key === key) return e;
  const sk = pre + selfKey(n), self = e && e.sk === sk ? e.self : renderSelf(n, S, env);
  let res = self;
  if (kids.length || n.blur.on) {
    const b = fullBounds(n), c = mkCanvas((b.x1 - b.x0) * S, (b.y1 - b.y0) * S), x = c.getContext('2d');
    x.drawImage(self.c, (self.x0 - b.x0) * S, (self.y0 - b.y0) * S);
    if (kids.length && n.clip) {
      const L = mkCanvas(c.width, c.height).getContext('2d');
      paintKids(L, kids, S, env, -b.x0, -b.y0);
      L.setTransform(S, 0, 0, S, -b.x0 * S, -b.y0 * S); L.globalCompositeOperation = 'destination-in';
      L.fillStyle = '#000'; L.fill(new Path2D(shapeD(n)));
      x.drawImage(L.canvas, 0, 0);
    } else if (kids.length) paintKids(x, kids, S, env, -b.x0, -b.y0);
    res = { c: n.blur.on ? blurCanvas(c, n.blur.size * S) : c, x0: b.x0, y0: b.y0 };
  }
  e = { c: res.c, x0: res.x0, y0: res.y0, key, sk, self };
  env.cache.set(n.id, e);
  return e;
}

/* Render top-level nodes into a canvas covering region R = {x, y, w, h} at scale S. */
function composeScene(nodes, R, S, env, bg) {
  const c = mkCanvas(R.w * S, R.h * S), x = c.getContext('2d');
  if (bg && rgba(bg)[3] > 0) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
  paintKids(x, nodes, S, env, -R.x, -R.y);
  return c;
}

/* ---------- SVG writer ---------- */
/* Maps what SVG can express. Dither is raster-only and is left out; conic gradients fall back to
   linear; bevel and noise are approximated with filters. */

function textSVG(n, id, esc) {
  const lines = String(n.text).split('\n'), lh = n.size * n.lineH;
  const x = n.align === 'left' ? 0 : n.align === 'right' ? n.w : n.w / 2, y0 = n.h / 2 - (lines.length - 1) * lh / 2;
  return `<text id="${id}" font-family="'${esc(n.font)}', sans-serif" font-size="${n.size}" font-weight="${n.weight}"`
    + (n.italic ? ' font-style="italic"' : '') + (n.spacing ? ` letter-spacing="${n.spacing}"` : '')
    + ` text-anchor="${{ left: 'start', right: 'end' }[n.align] || 'middle'}" dominant-baseline="central" xml:space="preserve">`
    + lines.map((l, i) => `<tspan x="${f2(x)}" y="${f2(y0 + i * lh)}">${esc(l)}</tspan>`).join('') + '</text>';
}

function svgDoc(nodes, R, o = {}) {                            // o: { scale, bg, assets: {id: dataURL}, images: {id: Image} }
  const defs = [], sc = o.scale || 1;
  let count = 0;
  const id = p => p + (++count);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const col = c => ({ c: hex6(c), o: f2(rgba(c)[3]) });
  const flood = c => { const v = col(c); return `flood-color="${v.c}" flood-opacity="${v.o}"`; };
  const box = (x0, y0, x1, y1) => `x="${f2(x0)}" y="${f2(y0)}" width="${f2(x1 - x0)}" height="${f2(y1 - y0)}"`;
  const gainFx = g => g !== 1 ? `<feComponentTransfer><feFuncA type="linear" slope="${f2(g)}"/></feComponentTransfer>` : '';
  const feBlend = b => b === 'source-over' ? 'normal' : b === 'lighter' ? 'screen' : b;
  // colour spreading outward from the shape (shadow, glow)
  const outer = (res, c, dx, dy, sd, gain = 1) => `<feGaussianBlur in="SourceAlpha" stdDeviation="${f2(sd)}"/><feOffset dx="${f2(dx)}" dy="${f2(dy)}"/><feComponentTransfer result="k${res}"><feFuncA type="linear" slope="${f2(gain)}"/></feComponentTransfer><feFlood ${flood(c)}/><feComposite operator="in" in2="k${res}" result="${res}"/>`;
  // colour creeping in from the edge (inner shadow, inner glow, bevel halves)
  const inner = (res, c, dx, dy, sd, gain = 1) => `<feComponentTransfer in="SourceAlpha"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer><feOffset dx="${f2(dx)}" dy="${f2(dy)}"/><feGaussianBlur stdDeviation="${f2(sd)}"/>${gainFx(gain)}<feComposite operator="in" in2="SourceAlpha" result="k${res}"/><feFlood ${flood(c)}/><feComposite operator="in" in2="k${res}" result="${res}"/>`;

  function paint(p, n, attr) {
    if (p.type === 'none') return `${attr}="none"`;
    if (p.type === 'solid') { const v = col(p.color); return `${attr}="${v.c}"` + (v.o < 1 ? ` ${attr}-opacity="${v.o}"` : ''); }
    const g = id('p');
    if (p.type === 'image') {
      const im = (o.images || {})[p.asset], url = (o.assets || {})[p.asset];
      if (!url) return `${attr}="none"`;
      const tile = p.fit === 'tile', w = tile ? (im && im.naturalWidth || n.w) : n.w, h = tile ? (im && im.naturalHeight || n.h) : n.h;
      const par = { cover: 'xMidYMid slice', contain: 'xMidYMid meet' }[p.fit] || 'none';
      defs.push(`<pattern id="${g}" patternUnits="userSpaceOnUse" width="${f2(w)}" height="${f2(h)}"><image href="${url}" width="${f2(w)}" height="${f2(h)}" preserveAspectRatio="${par}"/></pattern>`);
      return `${attr}="url(#${g})"`;
    }
    const stops = p.stops.map(([t, c]) => { const v = col(c); return `<stop offset="${f2(t)}" stop-color="${v.c}"` + (v.o < 1 ? ` stop-opacity="${v.o}"` : '') + '/>'; }).join('');
    if (p.type === 'radial') defs.push(`<radialGradient id="${g}" gradientUnits="userSpaceOnUse" cx="${f2(p.cx * n.w)}" cy="${f2(p.cy * n.h)}" r="${f2(Math.max(n.w, n.h) / 2 * p.scale)}">${stops}</radialGradient>`);
    else { const [x1, y1, x2, y2] = gradLine(p.angle, n.w, n.h).map(f2); defs.push(`<linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops}</linearGradient>`); }
    return `${attr}="url(#${g})"`;
  }

  function group(kids, B) {
    let g = kids.filter(c => c.mask === 'none').map(emit).join('');
    for (const m of kids.filter(c => c.mask !== 'none')) {
      const mi = id('m'), bx = box(B.x0, B.y0, B.x1, B.y1);
      let inside = emit(m);
      if (m.mask === 'invert') {
        const fi = id('f');
        defs.push(`<filter id="${fi}" filterUnits="userSpaceOnUse" ${bx}><feComponentTransfer><feFuncA type="table" tableValues="1 0"/></feComponentTransfer></filter>`);
        inside = `<g filter="url(#${fi})">${inside}</g>`;
      }
      defs.push(`<mask id="${mi}" maskUnits="userSpaceOnUse" style="mask-type:alpha" ${bx}>${inside}</mask>`);
      g = `<g mask="url(#${mi})">${g}</g>`;
    }
    return g;
  }

  function emit(n) {
    if (!n.visible) return '';
    const s = id('s'), isText = n.type === 'text', ol = n.outline;
    const P = selfPad(n) + 2 + (n.bevel.on ? n.bevel.size * 2 : 0);
    defs.push(isText ? textSVG(n, s, esc) : `<path id="${s}" d="${shapeD(n)}"/>`);
    const use = a => `<use href="#${s}" ${a}/>`;
    let body = '';

    let fi = '';
    if (n.noise.on || n.inShadow.on || n.inGlow.on) {
      const a = n.inShadow, g = n.inGlow, z = n.noise;
      const m = Math.ceil(Math.max(a.on ? Math.abs(a.x) + Math.abs(a.y) + a.blur : 0, g.on ? g.size : 0)) + 2;
      let pr = '', base = 'SourceGraphic';
      if (z.on) {
        const row = (i) => [0, 1, 2].map(j => (z.mono ? j === 0 : j === i) ? 1.8 : 0).join(' ') + ' 0 -.4 ';
        pr += `<feTurbulence type="fractalNoise" baseFrequency="${f2(.8 / Math.max(.5, z.scale))}" numOctaves="2" seed="${z.seed}"/>`
          + `<feColorMatrix type="matrix" values="${row(0)}${row(1)}${row(2)}0 0 0 0 ${f2(z.amount)}"/><feComposite operator="in" in2="SourceAlpha"/>`
          + `<feBlend mode="${feBlend(z.blend)}" in2="SourceGraphic" result="nz"/>`;
        base = 'nz';
      }
      if (a.on) pr += inner('is', a.color, a.x, a.y, a.blur / 2);
      if (g.on) pr += inner('ig', g.color, 0, 0, g.size / 2, g.strength);
      pr += `<feMerge><feMergeNode in="${base}"/>${a.on ? '<feMergeNode in="is"/>' : ''}${g.on ? '<feMergeNode in="ig"/>' : ''}</feMerge>`;
      fi = id('f');
      defs.push(`<filter id="${fi}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB" ${box(-m, -m, n.w + m, n.h + m)}>${pr}</filter>`);
    }
    if (n.fill.type !== 'none') body += use(paint(n.fill, n, 'fill') + (fi ? ` filter="url(#${fi})"` : ''));

    if (n.pattern.on) {
      const p = n.pattern, T = Math.max(2, p.size), def = (PATTERNS[p.type] || PATTERNS.stripes)(T, p.thick), v = col(p.color), g = id('p');
      const ink = def.stroke ? `fill="none" stroke="${v.c}" stroke-opacity="${v.o}" stroke-width="${f2(def.stroke)}"` : `fill="${v.c}" fill-opacity="${v.o}"`;
      defs.push(`<pattern id="${g}" patternUnits="userSpaceOnUse" width="${T}" height="${T}" patternTransform="rotate(${p.angle})"><path d="${def.d}" ${ink}/></pattern>`);
      body += use(`fill="url(#${g})"` + (p.blend !== 'source-over' ? ` style="mix-blend-mode:${cssBlend(p.blend)}"` : ''));
    }

    if (ol.on && ol.width > 0 && ol.paint.type !== 'none') {
      let extra = '';
      if (ol.align === 'inside') { const c = id('c'); defs.push(`<clipPath id="${c}"><use href="#${s}"/></clipPath>`); extra = ` clip-path="url(#${c})"`; }
      if (ol.align === 'outside') {
        const m = id('m'), B = box(-P, -P, n.w + P, n.h + P);
        defs.push(`<mask id="${m}" maskUnits="userSpaceOnUse" ${B}><rect ${B} fill="#fff"/><use href="#${s}" fill="#000"/></mask>`);
        extra = ` mask="url(#${m})"`;
      }
      const dash = ol.dash ? ` stroke-dasharray="${dashOf(ol).map(f2).join(' ')}"` : '';
      body += use(`fill="none" ${paint(ol.paint, n, 'stroke')} stroke-width="${f2(ol.align === 'center' ? ol.width : ol.width * 2)}" stroke-linejoin="${isText ? 'round' : 'miter'}" stroke-miterlimit="2"${dash}${extra}`);
    }

    let fo = '';
    if (n.shadow.on || n.glow.on || n.bevel.on) {
      let pr = '', mg = '';
      if (n.shadow.on) { pr += outer('sh', n.shadow.color, n.shadow.x, n.shadow.y, n.shadow.blur / 2); mg += '<feMergeNode in="sh"/>'; }
      if (n.glow.on) { pr += outer('gl', n.glow.color, 0, 0, n.glow.size / 2, n.glow.strength); mg += '<feMergeNode in="gl"/>'; }
      mg += '<feMergeNode in="SourceGraphic"/>';
      if (n.bevel.on) {
        const b = n.bevel, d = b.size / 2, lx = Math.cos(b.angle * D2R), ly = -Math.sin(b.angle * D2R), sd = b.soft ? b.size / 3 : .4;
        pr += inner('bh', alphaMul(b.hi, b.strength), -lx * d, -ly * d, sd) + inner('bl', alphaMul(b.lo, b.strength), lx * d, ly * d, sd);
        mg += '<feMergeNode in="bh"/><feMergeNode in="bl"/>';
      }
      fo = id('f');
      defs.push(`<filter id="${fo}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB" ${box(-P, -P, n.w + P, n.h + P)}>${pr}<feMerge>${mg}</feMerge></filter>`);
    }

    let out = `<g${fo ? ` filter="url(#${fo})"` : ''}>${body}</g>`;
    const kids = n.children.filter(c => c.visible);
    if (kids.length) {
      let g = group(kids, fullBounds(n));
      if (n.clip) { const c = id('c'); defs.push(`<clipPath id="${c}"><use href="#${s}"/></clipPath>`); g = `<g clip-path="url(#${c})">${g}</g>`; }
      out += g;
    }
    let a = ` transform="translate(${f2(n.x)} ${f2(n.y)})${n.rot ? ` rotate(${f2(n.rot)} ${f2(n.w / 2)} ${f2(n.h / 2)})` : ''}"`;
    if (n.opacity < 1) a += ` opacity="${f2(n.opacity)}"`;
    if (n.blend !== 'source-over') a += ` style="mix-blend-mode:${cssBlend(n.blend)}"`;
    if (n.blur.on) {
      const b = fullBounds(n), fb = id('f');
      defs.push(`<filter id="${fb}" filterUnits="userSpaceOnUse" ${box(b.x0, b.y0, b.x1, b.y1)}><feGaussianBlur stdDeviation="${f2(n.blur.size / 2)}"/></filter>`);
      a += ` filter="url(#${fb})"`;
    }
    return `<g${a}>${out}</g>`;
  }

  const content = group(nodes.filter(n => n.visible), { x0: R.x, y0: R.y, x1: R.x + R.w, y1: R.y + R.h });
  let bg = '';
  if (o.bg && rgba(o.bg)[3] > 0) { const v = col(o.bg); bg = `<rect x="${R.x}" y="${R.y}" width="${R.w}" height="${R.h}" fill="${v.c}" fill-opacity="${v.o}"/>`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f2(R.w * sc)}" height="${f2(R.h * sc)}" viewBox="${f2(R.x)} ${f2(R.y)} ${f2(R.w)} ${f2(R.h)}">\n<defs>${defs.join('\n')}</defs>\n${bg}${content}\n</svg>\n`;
}
