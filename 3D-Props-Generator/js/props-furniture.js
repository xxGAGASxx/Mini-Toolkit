/* Furniture: table, chair, sofa, bed, bookshelf, drawers, lamp, park bench, lantern */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, ball } = PS;
const { min, max, sin, cos, PI, round, abs, hypot, pow } = Math;
const WOOD = { wood: ['Wood', '#c08048', 0.8], frame: ['Frame', '#93592f', 0.8], woodDark: ['Grain', '#4f2e18', 0.95] };

/* Cushion: a soft box with a flat bottom. */
const cushion = (b, w, h, d, o) => b.pillow(w, h, d, 3 + b.detail, Object.assign({ round: 0.22, fn: (v, u) => { const e = max(abs(u[0]), abs(u[2])); v[1] *= 1 - 0.12 * pow(e, 4); if (o && o.sag) v[1] -= o.sag * h * (1 - u[0] * u[0]) * (1 - u[2] * u[2]) * max(0, u[1]); } }, o));
/* Tapered leg from the floor to height h, leaning outward by (sx, sz) degrees. */
const leg = (b, h, r, x, z, lean, o) => b.group([x, h, z], [z > 0 ? -lean : lean, 0, x > 0 ? lean : -lean], () => { const L = h / cos(lean * PI / 180) / cos(lean * PI / 180); if (o && o.square) b.box(r * 2, L, r * 2, Object.assign({ at: [0, -L / 2, 0], rot: [180, 0, 0], top: [0.7, 0.7], bev: r * 0.25 }, o)); else b.cyl(r * 0.62, L, b.seg(9, 6), Object.assign({ at: [0, -L / 2, 0], r2: r, bev: r * 0.12 }, o)); });
PS.cushion = cushion; PS.leg = leg; // used by props-home.js

prop({
  id: 'lantern', name: 'Lantern', cat: 'Furniture', style: { wonk: 0.1, taper: -0.04 },
  params: [R('h', 'Height', 0.2, 1, 0.05, 0.45, 'm'), R('w', 'Width', 0.4, 0.9, 0.05, 0.56), R('sides', 'Sides', 4, 8, 1, 6), S('post', 'Mount', { none: 'None', post: 'On a post', chain: 'Hanging chain' }, 'none'), T('bars', 'Cross bars', true)],
  colors: { frame: ['Frame', '#3d434c', 0.5, 0.6], roof: ['Roof', '#59616d', 0.5, 0.6], glass: ['Light', '#ffc65a', 0.3, 0, 1.6], ring: ['Ring', '#d9a441', 0.35, 0.8], wood: ['Post', '#96643a', 0.9], woodDark: ['Grain', '#50301a', 0.95] },
  make(b, p) {
    const { h } = p, r = h * p.w / 2, n = p.sides, ph = 180 / n, all = () => {
      const y0 = h * 0.12, y1 = h * 0.66, S1 = { smooth: 15, phase: ph };
      b.cyl(r, h * 0.05, n, Object.assign({ at: [0, h * 0.025, 0], mat: 'frame', bev: h * 0.012 }, S1)); b.cyl(r * 0.86, h * 0.07, n, Object.assign({ at: [0, h * 0.082, 0], mat: 'roof', bev: h * 0.01 }, S1)); b.cyl(r * 0.7, y1 - y0, n, Object.assign({ at: [0, (y0 + y1) / 2, 0], mat: 'glass', bev: 0 }, S1));
      for (let i = 0; i < n; i++) { const a = PI * 2 * i / n + PI / n; b.box(h * 0.045, y1 - y0 + h * 0.01, h * 0.045, { at: [sin(a) * r * 0.74, (y0 + y1) / 2, cos(a) * r * 0.74], rot: [0, a * 180 / PI, 0], mat: 'frame', bev: h * 0.008 }); }
      if (p.bars) for (const k of [0.36, 0.7]) b.lathe([[r * 0.76, -h * 0.011], [r * 0.76, h * 0.011], [r * 0.69, h * 0.011], [r * 0.69, -h * 0.011]], n, Object.assign({ closed: true, at: [0, lerp(y0, y1, k), 0], mat: 'frame' }, S1));
      b.cyl(r * 0.88, h * 0.04, n, Object.assign({ at: [0, y1 + h * 0.015, 0], mat: 'frame', bev: h * 0.01 }, S1)); b.lathe([[r * 1.1, 0], [r * 1.12, h * 0.025, 1], [r * 0.98, h * 0.045], [r * 0.42, h * 0.17], [r * 0.34, h * 0.175]], n, Object.assign({ at: [0, y1 + h * 0.03, 0], mat: 'roof' }, S1)); b.cyl(r * 0.26, h * 0.06, n, Object.assign({ at: [0, y1 + h * 0.225, 0], mat: 'frame', bev: h * 0.01 }, S1));
      b.ring(h * 0.055, h * 0.012, b.seg(12, 8), b.detail ? 5 : 4, { at: [0, y1 + h * 0.3, 0], rot: [90, 0, 0], mat: 'ring' });
    };
    if (p.post === 'post') { const H = h * 3.4, X = h * 0.62, top = H - h * 0.24; b.plank(H, h * 0.17, h * 0.17, { at: [-X, H / 2, 0], rot: [0, 0, 90], mat: 'wood', both: true, bev: h * 0.025 }); b.plank(X * 1.7, h * 0.13, h * 0.13, { at: [-X * 0.35, top, 0], mat: 'wood', both: true, bev: h * 0.02 }); b.plank(X * 0.95, h * 0.09, h * 0.09, { at: [-X * 0.62, top - X * 0.38, 0], rot: [0, 0, 45], mat: 'wood', both: true, bev: h * 0.015 }); b.box(h * 0.3, h * 0.1, h * 0.3, { at: [-X, h * 0.05, 0], mat: 'frame', bev: h * 0.02 }); b.group([0, top - h * 0.065 - h * 1.01, 0], null, all); }
    else if (p.post === 'chain') { all(); const c = 7, k = h * 0.085; for (let i = 0; i < c; i++) b.ring(k * 0.5, k * 0.15, b.detail === 2 ? 10 : 6, 4, { at: [0, h * 1.055 + i * k * 1.18, 0], rot: [90, i % 2 ? 0 : 90, 0], phase: 0, scale: [1, 1, 1.5], mat: 'frame' }); }
    else all();
  }
});

prop({
  id: 'table', name: 'Table', cat: 'Furniture',
  params: [R('w', 'Width', 0.4, 3, 0.05, 1.5, 'm'), R('d', 'Depth', 0.4, 1.6, 0.05, 0.85, 'm'), R('h', 'Height', 0.3, 1.2, 0.02, 0.76, 'm'), S('shape', 'Top', { rect: 'Rectangle', round: 'Round' }, 'rect'), S('legs', 'Legs', { straight: 'Straight', splay: 'Angled', cross: 'Trestle', center: 'Center post' }, 'straight'), R('t', 'Top thickness', 0.02, 0.14, 0.01, 0.06, 'm'), R('boards', 'Boards', 1, 10, 1, 5), T('cloth', 'Tablecloth', false)],
  colors: Object.assign({}, WOOD, { cloth: ['Tablecloth', '#d9473f', 0.9], cloth2: ['Cloth edge', '#fbf1de', 0.9] }),
  make(b, p) {
    const { w, h, t } = p, rd = p.shape === 'round', d = rd ? w : p.d, y = h - t, n = p.boards;
    if (rd) for (let i = 0; i < n; i++) { const y0 = -w / 2 + w * i / n, y1 = -w / 2 + w * (i + 1) / n, f = b.fork(); b.extrude(PS.discStrip(w / 2, y0 + 0.002, y1 - 0.002, b.detail + 2 + (n < 3 ? 6 : 0)), t, { at: [0, y + t / 2, 0], rot: [-90, 0, 0], mat: 'wood', tint: f.sym(1), bev: t * 0.18 }); }
    else for (let i = 0; i < n; i++) b.plank(w, d / n * 0.985, t, { at: [0, y + t / 2, -d / 2 + d / n * (i + 0.5)], rot: [-90, 0, 0], both: false, bev: t * 0.18, wonk: 0.5 });
    const ix = rd ? w * 0.27 : w / 2 - 0.09, iz = rd ? w * 0.27 : d / 2 - 0.09, r = clamp(w * 0.03, 0.022, 0.045);
    if (p.legs === 'straight' || p.legs === 'splay') { for (const x of [1, -1]) for (const z of [1, -1]) leg(b, y, r, x * ix, z * iz, p.legs === 'splay' ? 11 : 0, { square: p.legs === 'straight', mat: 'frame' }); for (const z of [1, -1]) b.box(ix * 2 - r * 2, 0.07, 0.03, { at: [0, y - 0.04, z * iz], mat: 'frame', bev: 0.006 }); for (const x of [1, -1]) b.box(0.03, 0.07, iz * 2 - r * 2, { at: [x * ix, y - 0.04, 0], mat: 'frame', bev: 0.006 }); }
    if (p.legs === 'cross') { const D = d * 0.78, a = Math.atan2(y, D * 0.8) * 180 / PI, L = hypot(y, D * 0.8) * 1.02; for (const x of [1, -1]) { b.group([x * w * 0.34, y / 2, 0], [0, 90, 0], () => { for (const s of [1, -1]) b.box(L * 0.99, 0.08, 0.045, { at: [0, 0, s * 0.012], rot: [0, 0, s * a], mat: 'frame', bev: 0.009 }); }); b.box(0.07, 0.06, D, { at: [x * w * 0.34, y - 0.03, 0], mat: 'frame', bev: 0.009 }); } b.box(w * 0.72, 0.07, 0.04, { at: [0, y * 0.5, 0], mat: 'frame', bev: 0.008 }); }
    if (p.legs === 'center') { const k = min(w, d); b.lathe([[k * 0.075, 0.05], [k * 0.05, y * 0.14], [k * 0.085, y * 0.3], [k * 0.05, y * 0.52], [k * 0.045, y * 0.9], [k * 0.1, y]], b.seg(12, 8), { mat: 'frame', smooth: 60 }); for (let i = 0; i < 4; i++) b.group([0, 0, 0], [0, i * 90 + 45, 0], () => b.extrude([[k * 0.04, y * 0.24], [k * 0.05, y * 0.1], [k * 0.3, 0.03], [k * 0.32, 0], [k * 0.38, 0], [k * 0.37, 0.05], [k * 0.12, y * 0.24]], 0.05, { mat: 'frame', bev: 0.01 })); }
    if (p.cloth) { const cw = rd ? w * 0.72 : w * 0.42, D = rd ? w * 0.99 : d, dr = min(0.3, h * 0.4), z = D / 2, e = 0.007; b.box(cw, e, D + e * 2, { at: [0, h + e / 2 + 0.002, 0], mat: 'cloth', bev: 0 }); if (!rd) for (const s of [0, 180]) b.group([0, 0, 0], [0, s, 0], () => PS.sheet(b, 6 + b.detail * 4, 3, (u, v, f) => [(u - 0.5) * cw, h + e + 0.002 - (1 - v) * dr, z + 0.006 + f * e / 2 + sin(u * PI * 5) * 0.014 * (1 - v)], { mat: 'cloth', slot: (i, j) => j === 0 ? 'cloth2' : 'cloth', smooth: 70 })); }
  }
});

prop({
  id: 'chair', name: 'Chair', cat: 'Furniture',
  params: [R('w', 'Width', 0.3, 0.9, 0.02, 0.46, 'm'), R('d', 'Depth', 0.3, 0.8, 0.02, 0.46, 'm'), R('seat', 'Seat height', 0.25, 0.9, 0.01, 0.46, 'm'), R('back', 'Back height', 0.2, 0.9, 0.02, 0.5, 'm'), S('style', 'Back', { slats: 'Upright slats', ladder: 'Ladder', solid: 'Solid', none: 'None (stool)' }, 'slats'), R('slats', 'Slats', 2, 7, 1, 3), R('lean', 'Back lean', 0, 25, 1, 9, '°'), T('cushion', 'Cushion', true), T('arms', 'Armrests', false)],
  colors: { wood: WOOD.wood, frame: WOOD.frame, cushion: ['Cushion', '#3f8f9b', 0.9] },
  make(b, p) {
    const { w, d, seat } = p, t = 0.035, y = seat - t, r = 0.022, ix = w / 2 - 0.045, iz = d / 2 - 0.045;
    b.box(w, t, d, { at: [0, y + t / 2, 0], mat: 'wood', bev: 0.011 }); for (const x of [1, -1]) for (const z of [1, -1]) leg(b, y, r, x * ix, z * iz, 5, { mat: 'frame', square: true });
    const ry = y * 0.36, k = 1 + (y - ry) * 0.088 / max(ix, iz); for (const x of [1, -1]) b.cyl(0.011, iz * 2 * k, b.seg(7, 5), { at: [x * ix * k, ry, 0], rot: [90, 0, 0], mat: 'frame', bev: 0 }); b.cyl(0.011, ix * 2 * k, b.seg(7, 5), { at: [0, ry, 0], rot: [0, 0, 90], mat: 'frame', bev: 0 });
    if (p.cushion) cushion(b, w * 0.92, 0.075, d * 0.9, { at: [0, seat + 0.028, 0], mat: 'cushion', sag: 0.2 });
    if (p.style !== 'none') b.group([0, seat - 0.01, -d / 2 + 0.03], [-p.lean, 0, 0], () => {
      const H = p.back, th = 0.032; for (const x of [1, -1]) b.box(0.042, H + 0.02, th, { at: [x * (w / 2 - 0.024), H / 2, 0], mat: 'frame', top: [0.85, 0.8], bev: 0.009 }); const W = w - 0.09;
      b.box(w * 1.02, 0.085, th * 1.05, { at: [0, H - 0.01, 0], mat: 'wood', bev: 0.013 });
      if (p.style === 'slats') { b.box(W + 0.01, 0.045, th * 0.8, { at: [0, H * 0.24, 0], mat: 'wood', bev: 0.009 }); for (let i = 0; i < p.slats; i++) b.box(W / p.slats * 0.5, H * 0.76 - 0.05, th * 0.5, { at: [-W / 2 + W / p.slats * (i + 0.5), H * 0.24 + (H * 0.76 - 0.05) / 2, 0], mat: 'wood', tint: b.fork().sym(1), bev: 0.005 }); }
      if (p.style === 'ladder') for (let i = 0; i < p.slats; i++) b.box(W + 0.01, H * 0.62 / p.slats * 0.55, th * 0.6, { at: [0, H * 0.2 + H * 0.66 / p.slats * (i + 0.5), 0], mat: 'wood', tint: b.fork().sym(1), bev: 0.007 });
      if (p.style === 'solid') { b.box(W + 0.01, H * 0.76, th * 0.55, { at: [0, H * 0.54, 0], mat: 'wood', bev: 0.006 }); if (p.cushion) b.group([0, H * 0.54, th * 0.3], [90, 0, 0], () => cushion(b, W * 0.86, 0.06, H * 0.58, { at: [0, 0.018, 0], mat: 'cushion' })); }
    });
    if (p.arms && p.style !== 'none') for (const x of [1, -1]) { b.box(0.05, 0.03, d * 0.92, { at: [x * (w / 2 - 0.006), seat + 0.215, -d * 0.03], mat: 'wood', bev: 0.009 }); b.box(0.034, 0.22, 0.034, { at: [x * (w / 2 - 0.018), seat + 0.1, d * 0.34], mat: 'frame', bev: 0.007 }); }
  }
});

prop({
  id: 'sofa', name: 'Sofa', cat: 'Furniture', style: { grad: 0.4, tint: 0.4, wonk: 0.4 },
  params: [R('seats', 'Seats', 1, 4, 1, 2), R('sw', 'Seat width', 0.45, 0.9, 0.05, 0.62, 'm'), R('d', 'Depth', 0.6, 1.2, 0.05, 0.85, 'm'), R('h', 'Back height', 0.55, 1.2, 0.05, 0.82, 'm'), S('arm', 'Armrests', { round: 'Rounded', square: 'Square', none: 'None' }, 'round'), R('puff', 'Softness', 0, 1, 0.05, 0.5), R('pillows', 'Throw pillows', 0, 4, 1, 2)],
  colors: { fabric: ['Fabric', '#4d8f96', 0.95], seat: ['Cushions', '#5fa5ab', 0.95], pillow: ['Pillows', '#f0b545', 0.95], pillow2: ['Second pillow', '#e0665a', 0.95], leg: ['Legs', '#7a4a29', 0.7] },
  make(b, p) {
    const { d, h } = p, W = p.seats * p.sw, aw = p.arm === 'none' ? 0 : 0.17, w = W + aw * 2, ly = 0.09, sy = 0.29, ch = 0.17, z = d / 2, bd = 0.2, rn = 0.12 + p.puff * 0.3, q = b.fork();
    for (const x of [1, -1]) for (const e of [1, -1]) b.cyl(0.022, ly + 0.02, b.seg(9, 6), { at: [x * (w / 2 - 0.09), (ly + 0.02) / 2, e * (z - 0.09)], r2: 0.034, mat: 'leg', bev: 0.004 });
    b.box(w - 0.02, sy - ly, d - 0.03, { at: [0, (sy + ly) / 2, 0], mat: 'fabric', bev: 0.03 }); b.box(w - (aw ? 0.04 : 0.02), h - ly - 0.06, bd * 0.8, { at: [0, (h + ly) / 2 - 0.02, -z + bd * 0.42], mat: 'fabric', bev: 0.05 });
    if (aw) for (const s of [1, -1]) { const ah = sy + 0.3; if (p.arm === 'square') b.box(aw, ah - ly, d - 0.01, { at: [s * (w / 2 - aw / 2), (ah + ly) / 2, 0], mat: 'fabric', bev: 0.035 }); else { b.box(aw * 0.84, ah - ly - 0.05, d - 0.03, { at: [s * (w / 2 - aw / 2), (ah + ly) / 2 - 0.03, 0], mat: 'fabric', bev: 0.02 }); b.cyl(aw * 0.62, d - 0.01, b.seg(14, 8), { at: [s * (w / 2 - aw / 2), ah - 0.03, 0], rot: [90, 0, 0], mat: 'fabric', bev: 0.03 }); b.cyl(aw * 0.2, 0.012, b.seg(10, 7), { at: [s * (w / 2 - aw / 2), ah - 0.03, z - 0.002], rot: [90, 0, 0], mat: 'leg', bev: 0.003 }); } }
    for (let i = 0; i < p.seats; i++) { const x = -W / 2 + p.sw * (i + 0.5), g = b.fork(); cushion(b, p.sw * 1.0, ch * (1 + p.puff * 0.25), d - bd * 0.7, { at: [x, sy + ch * 0.46, bd * 0.32], round: rn, mat: 'seat', tint: g.sym(1), sag: 0.12 }); b.group([x, sy + ch + (h - sy - ch) * 0.52, -z + bd * 0.95], [90 - 9, 0, g.sym(1.5) * b.wonk], () => cushion(b, p.sw * 0.98, ch * (0.95 + p.puff * 0.3), (h - sy - ch) * 1.12, { round: rn, mat: 'seat', tint: g.sym(1) })); }
    for (let i = 0; i < p.pillows; i++) { const s = i % 2 ? -1 : 1, x = s * (W / 2 - 0.17 - (i >> 1) * 0.3), k = 0.34; b.group([x, sy + ch + k * 0.44, -z + bd * 1.95], [66, 0, s * -14 + q.sym(8)], () => b.pillow(k, 0.15, k, 3 + b.detail, { round: 0.06, mat: i % 2 ? 'pillow2' : 'pillow', tint: q.sym(1), fn: (v, u) => { const e = max(abs(u[0]), abs(u[2])); v[1] *= 1 - 0.82 * pow(e, 3); const c = 1 - 0.09 * (1 - abs(u[0] * u[2])) * e; v[0] *= c; v[2] *= c; } })); }
  }
});

prop({
  id: 'bed', name: 'Bed', cat: 'Furniture', style: { wonk: 0.4 },
  params: [R('w', 'Width', 0.8, 2.2, 0.05, 1.4, 'm'), R('l', 'Length', 1.4, 2.4, 0.05, 2, 'm'), R('h', 'Mattress height', 0.3, 0.8, 0.02, 0.46, 'm'), R('head', 'Headboard height', 0.4, 1.6, 0.05, 1, 'm'), S('style', 'Headboard', { arch: 'Arched', flat: 'Flat', bars: 'Bars' }, 'arch'), R('blanket', 'Blanket', 0, 1, 0.05, 0.65), R('pillows', 'Pillows', 0, 3, 1, 2), T('foot', 'Footboard', true)],
  colors: Object.assign({}, WOOD, { sheet: ['Mattress', '#f4efe4', 0.95], blanket: ['Blanket', '#4f86c0', 0.95], fold: ['Blanket fold', '#dfe9f2', 0.95], pillow: ['Pillows', '#ffffff', 0.95] }),
  make(b, p) {
    const { w, l, h } = p, z = l / 2, mt = 0.2, y = h - mt, rail = 0.15, ps = 0.085; // head at -z
    for (const x of [1, -1]) { b.plank(l - ps, rail, 0.035, { at: [x * (w / 2 - 0.018), y - rail / 2 + 0.05, 0], rot: [0, x * 90, 0], mat: 'frame', both: true, wonk: 0.3 }); } b.box(w - 0.06, 0.04, l - 0.08, { at: [0, y - 0.03, 0], mat: 'frame', bev: 0 });
    const board = (H, zz, hd) => { for (const x of [1, -1]) { b.box(ps, H, ps, { at: [x * (w / 2 - ps / 2 + 0.01), H / 2, zz], mat: 'frame', bev: 0.014 }); ball(b, ps * 0.56, { at: [x * (w / 2 - ps / 2 + 0.01), H + ps * 0.34, zz], mat: 'wood', rings: 5 + b.detail * 2, seg: 10 }); } const W = w - ps * 2 + 0.03, y0 = y - 0.1, n = max(3, round(W / 0.17)); if (p.style === 'bars') { for (const v of [y0 + 0.04, H - 0.05]) b.box(W, 0.07, 0.045, { at: [0, v, zz], mat: 'wood', bev: 0.012 }); for (let i = 0; i < n; i++) b.cyl(0.015, H - y0 - 0.08, b.seg(8, 6), { at: [-W / 2 + W / n * (i + 0.5), (H + y0) / 2, zz], mat: 'wood', bev: 0 }); } else for (let i = 0; i < n; i++) { const f = b.fork(), c = W / n, a = -W / 2 + c * i, e = a + c, T0 = x => p.style === 'arch' ? H * (hd ? 0.9 : 0.86) + (hd ? 0.24 : 0.1) * H * (1 - pow(2 * x / W, 2)) : H - 0.03; b.extrude([[a + 0.002, y0], [e - 0.002, y0], [e - 0.002, T0(e)], [(a + e) / 2, T0((a + e) / 2)], [a + 0.002, T0(a)]], 0.04, { at: [0, 0, zz], mat: 'wood', tint: f.sym(1), bev: 0.008 }); if (b.detail && f.chance(0.6)) PS.quad(b, 0.005, (H - y0) * 0.25, { at: [(a + e) / 2 + f.sym(c * 0.25), lerp(y0, H, f.range(0.35, 0.6)), zz + 0.0215], mat: 'woodDark' }); } };
    board(p.head, -z + ps / 2, true); if (p.foot) board(max(y + 0.16, p.head * 0.55), z - ps / 2, false); else for (const x of [1, -1]) b.box(ps * 0.8, y, ps * 0.8, { at: [x * (w / 2 - 0.05), y / 2, z - 0.06], mat: 'frame', bev: 0.012 });
    const ml = l - ps * 2 - 0.02, mw = w - 0.05; b.box(mw, mt, ml, { at: [0, y + mt / 2, 0], mat: 'sheet', bev: 0.05 });
    if (p.blanket > 0) { const bl = ml * p.blanket, z1 = ml / 2 + 0.006, z0 = z1 - bl, e = 0.03, nx = 10 + b.detail * 4, nz = 3 + b.detail * 2, drop = mt * 0.86, half = mw / 2 + 0.012, arc = half + drop, top = y + mt; PS.sheet(b, nz, nx, (u, v, f) => { const s = (v * 2 - 1) * arc, a = abs(s), zz = lerp(z0, z1, u), over = a > half, k = f > 0 ? e : 0.004, wv = PS.noise(s * 4, zz * 4, 0, b.seed) * 0.012; return [Math.sign(s) * (over ? half + k * 0.75 : a), over ? top + k * 0.4 - (a - half) : top + k + (f > 0 ? wv : 0) - pow(a / half, 8) * k * 0.4, zz]; }, { mat: 'blanket', smooth: 70 }); const fw = min(0.22, bl * 0.3); PS.sheet(b, 2, nx, (u, v, f) => { const s = (v * 2 - 1) * (arc - 0.02), a = abs(s), over = a > half, k = f > 0 ? e + 0.024 : e * 0.4; return [Math.sign(s) * (over ? half + k * 0.75 : a), over ? top + k * 0.4 - (a - half) : top + k - pow(a / half, 8) * k * 0.4, z0 - 0.012 + u * fw]; }, { mat: 'fold', smooth: 70 }); }
    const n = p.pillows; for (let i = 0; i < n; i++) { const f = b.fork(), pw = min(0.62, mw / n * 0.9); b.group([(i - (n - 1) / 2) * mw / n, y + mt + 0.075, -ml / 2 + 0.24], [16, f.sym(4) * b.wonk, 0], () => b.pillow(pw, 0.17, 0.4, 3 + b.detail, { round: 0.12, mat: 'pillow', fn: (v, u) => { v[1] *= 1 - 0.62 * pow(max(abs(u[0]), abs(u[2])), 3); } })); }
  }
});

prop({
  id: 'bookshelf', name: 'Bookshelf', cat: 'Furniture', style: { tint: 0.6, wonk: 0.4 },
  params: [R('w', 'Width', 0.4, 2.4, 0.05, 1, 'm'), R('h', 'Height', 0.5, 2.6, 0.05, 1.8, 'm'), R('d', 'Depth', 0.18, 0.5, 0.01, 0.3, 'm'), R('shelves', 'Shelves', 1, 7, 1, 4), R('books', 'Books', 0, 1, 0.05, 0.75), R('decor', 'Ornaments', 0, 1, 0.05, 0.4), T('back', 'Back panel', true)],
  colors: Object.assign({}, WOOD, { book1: ['Books', '#c4473d', 0.8], book2: ['Second book', '#3d7f94', 0.8], book3: ['Third book', '#e0a63c', 0.8], book4: ['Fourth book', '#5b8a4a', 0.8], page: ['Pages', '#f5ecd8', 0.9], gold: ['Book bands', '#ffd873', 0.4, 0.6], pot: ['Pots and vases', '#e8794a', 0.7], leaf: ['Plant', '#6fa547', 0.9] }),
  make(b, p) {
    const { w, h, d } = p, t = 0.035, n = p.shelves, y0 = 0.07, H = h - y0 - t, sh = H / n, q = b.fork();
    for (const s of [1, -1]) b.plank(h, d, t, { at: [s * (w / 2 - t / 2), h / 2, 0], rot: [90, 0, 90], mat: 'frame', both: true, wonk: 0.1, chips: false }); b.box(w + 0.05, t * 1.1, d + 0.035, { at: [0, h + t * 0.3, 0.006], mat: 'frame', bev: 0.01 }); b.box(w - t * 2, y0, d - 0.05, { at: [0, y0 / 2, -0.01], mat: 'frame', bev: 0 }); if (p.back) b.box(w - t, h - 0.02, 0.014, { at: [0, h / 2, -d / 2 + 0.01], mat: 'wood', bev: 0, tint: -1.4 });
    for (let i = 0; i < n; i++) {
      const y = y0 + sh * i; b.box(w - t * 2 + 0.004, t * 0.8, d - 0.012, { at: [0, y + t * 0.4, 0], mat: 'wood', bev: 0.006 }); const base = y + t * 0.8, cl = sh - t * 0.8, x1 = w / 2 - t - 0.012; let x = -x1; const deco = q.chance(p.decor);
      const end = deco ? x1 - min(0.24, w * 0.3) : x1, fill = x + (end - x) * clamp(p.books * q.range(0.85, 1.15), 0, 1); let leaned = false;
      while (x < fill - 0.02) { const f = b.fork(), bw = f.range(0.028, 0.062), bh = min(cl * 0.94, cl * f.range(0.6, 0.9)), bd = d * f.range(0.6, 0.78), m = f.pick(['book1', 'book2', 'book3', 'book4']); if (x + bw > fill) break; const last = x + bw * 2.2 > fill && !leaned && p.books < 0.98 && f.chance(0.7), a = last ? 13 : f.sym(1) * b.wonk; if (last) leaned = true;
        b.group([x + bw / 2, base, d / 2 - 0.03 - bd / 2 - f.next() * 0.02], [0, 0, last ? a : a * 0.6], () => { b.box(bw * 0.94, bh, bd, { at: [last ? bw * 0.05 : 0, bh / 2, 0], mat: m, tint: f.sym(1), bev: 0.004 }); PS.quad(b, bw * 0.72, bd * 0.92, { at: [last ? bw * 0.05 : 0, bh + 0.0008, -bd * 0.02], rot: [-90, 0, 0], mat: 'page' }); if (b.detail) for (const v of f.chance(0.6) ? [0.18, 0.8] : [0.72]) PS.quad(b, bw * 0.84, bh * 0.035, { at: [last ? bw * 0.05 : 0, bh * v, bd / 2 + 0.0008], mat: 'gold' }); }); x += bw + 0.001 + (last ? sin(a * PI / 180) * bh : 0); }
      if (deco) { const f = b.fork(), cx = x1 - min(0.12, w * 0.15), k = min(cl * 0.4, 0.09), z = 0.02, kind = f.int(0, 2); b.group([cx, base, z], null, () => { if (kind === 0) { b.lathe([[k * 0.45, 0], [k * 0.62, k * 0.85], [k * 0.7, k * 0.86, 1], [k * 0.7, k], [k * 0.52, k], [k * 0.5, k * 0.88]], b.seg(12, 8), { mat: 'pot', smooth: 40, caps: 'bottom' }); b.decal(PS.circle(k * 0.52, b.seg(12, 8)), { at: [0, k * 0.9, 0], rot: [-90, 0, 0], mat: 'woodDark' }); for (let j = 0; j < 7; j++) b.group([0, k * 0.88, 0], [f.range(12, 40), j * 51, 0], () => { const L = min(k * 1.3, cl - k) * f.range(0.7, 1); PS.sheet(b, 1, 3, (u, v, s) => [(u - 0.5) * k * 0.42 * sin(PI * clamp(v * 0.86 + 0.12, 0, 1)), v * L, v * v * L * 0.3 + s * 0.0015], { mat: 'leaf', tint: f.sym(1) }); }); } if (kind === 1) b.lathe([[k * 0.35, 0], [k * 0.72, k * 0.5], [k * 0.6, k * 1.05], [k * 0.25, k * 1.4], [k * 0.36, k * 1.62], [k * 0.26, k * 1.6], [k * 0.18, k * 1.4]], b.seg(14, 8), { mat: 'pot', smooth: 60, caps: 'both' }); if (kind === 2) { b.box(k * 1.7, k * 0.3, k * 1.8, { at: [0, k * 0.15, 0], rot: [0, 12, 0], mat: 'book2', bev: 0.003 }); b.box(k * 1.6, k * 0.28, k * 1.7, { at: [0, k * 0.45, 0], rot: [0, -8, 0], mat: 'book1', bev: 0.003 }); ball(b, k * 0.42, { at: [0, k * 0.98, 0], mat: 'gold' }); } }); }
    }
  }
});

prop({
  id: 'drawers', name: 'Chest of drawers', cat: 'Furniture', style: { wonk: 0.2 },
  params: [R('w', 'Width', 0.4, 2, 0.05, 0.95, 'm'), R('h', 'Height', 0.4, 1.6, 0.05, 0.85, 'm'), R('d', 'Depth', 0.3, 0.8, 0.05, 0.46, 'm'), R('rows', 'Rows', 1, 6, 1, 3), R('cols', 'Columns', 1, 3, 1, 2), R('open', 'Drawers open', 0, 1, 0.05, 0.3), S('knob', 'Handles', { knob: 'Knobs', bar: 'Bars', shell: 'Rings' }, 'knob'), S('feet', 'Feet', { leg: 'Tapered', ball: 'Bun', none: 'Plinth' }, 'leg')],
  colors: { frame: ['Case', '#5c8f94', 0.7], wood: ['Drawer fronts', '#74a9ad', 0.7], top: ['Top', '#b9773f', 0.75], inner: ['Inside', '#caa06c', 0.9], metal: ['Handles', '#e6bc58', 0.3, 0.8] },
  make(b, p) {
    const { w, h, d, rows, cols } = p, fy = p.feet === 'none' ? 0.05 : 0.11, t = 0.028, y0 = fy, y1 = h - 0.03, H = y1 - y0, q = b.fork(), cw = (w - t * (cols + 1)) / cols, rh = (H - t * (rows + 1)) / rows, z = d / 2;
    if (p.feet === 'none') b.box(w - 0.04, 0.06, d - 0.05, { at: [0, 0.03, -0.006], mat: 'frame', bev: 0 }); else for (const x of [1, -1]) for (const e of [1, -1]) p.feet === 'leg' ? leg(b, fy + 0.005, 0.026, x * (w / 2 - 0.05), e * (z - 0.05), 8, { mat: 'top' }) : ball(b, 0.056, { at: [x * (w / 2 - 0.06), 0.055, e * (z - 0.06)], mat: 'top', ry: 1, rings: 6 + b.detail });
    for (let i = 0; i <= cols; i++) b.box(t, H, d, { at: [-w / 2 + t / 2 + (cw + t) * i, (y0 + y1) / 2, 0], mat: 'frame', bev: i && i < cols ? 0 : 0.006 }); for (let j = 0; j <= rows; j++) b.box(w - t * 1.9, t, d - 0.004, { at: [0, y0 + t / 2 + (rh + t) * j, 0], mat: 'frame', bev: 0 }); b.box(w - 0.01, H - 0.01, 0.014, { at: [0, (y0 + y1) / 2, -z + 0.009], mat: 'frame', bev: 0 }); b.box(w + 0.04, 0.035, d + 0.035, { at: [0, h - 0.0175, 0.004], mat: 'top', bev: 0.011 });
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const g = b.fork(), out = p.open > 0 && (rows * cols === 1 || g.chance(0.65)) ? p.open * g.range(0.35, 1) * d * 0.72 : 0, W = cw - 0.008, D = rh - 0.008, dd = d - 0.05; b.moving('Drawer' + (j * cols + i + 1), [-w / 2 + t + cw / 2 + (cw + t) * i, y0 + t + rh / 2 + (rh + t) * j, out], [0, 0, 0], () => {
        b.box(W, D, 0.024, { at: [0, 0, z - 0.004], mat: 'wood', tint: g.sym(0.6), bev: 0.006 }); b.box(W - 0.055, D - 0.055, 0.012, { at: [0, 0, z + 0.0095], mat: 'wood', tint: g.sym(0.6) + 0.5, bev: 0.004, back: false }); if (out > 0) { for (const s of [1, -1]) b.box(0.012, D * 0.8, dd, { at: [s * (W / 2 - 0.008), -D * 0.08, z - 0.016 - dd / 2], mat: 'inner', bev: 0 }); b.box(W - 0.028, D * 0.8, 0.012, { at: [0, -D * 0.08, z - 0.016 - dd + 0.006], mat: 'inner', bev: 0 }); b.box(W - 0.028, 0.01, dd, { at: [0, -D * 0.42, z - 0.016 - dd / 2], mat: 'inner', bev: 0 }); }
        const hx = W > 0.5 ? [-W * 0.25, W * 0.25] : [0]; for (const x of hx) { if (p.knob === 'knob') { b.cyl(0.008, 0.02, 7, { at: [x, 0, z + 0.022], rot: [90, 0, 0], mat: 'metal', bev: 0 }); ball(b, 0.017, { at: [x, 0, z + 0.037], mat: 'metal', rings: 4 + b.detail * 2, seg: 10 }); } if (p.knob === 'bar') b.sweep([[x - 0.05, 0, z + 0.01], [x - 0.046, 0, z + 0.034], [x + 0.046, 0, z + 0.034], [x + 0.05, 0, z + 0.01]], 0.007, b.seg(7, 5), { mat: 'metal' }); if (p.knob === 'shell') { b.cyl(0.013, 0.014, 8, { at: [x, 0.01, z + 0.018], rot: [90, 0, 0], mat: 'metal', bev: 0.002 }); b.ring(0.022, 0.004, b.seg(12, 8), 4, { at: [x, -0.012, z + 0.025], rot: [82, 0, 0], mat: 'metal' }); } }
      });
    }
  }
});

prop({
  id: 'lamp', name: 'Lamp', cat: 'Furniture', style: { wonk: 0.1, grad: 0.3 },
  params: [S('type', 'Type', { floor: 'Floor lamp', table: 'Table lamp', desk: 'Desk lamp' }, 'floor'), R('h', 'Height', 0.25, 2.2, 0.05, 1.5, 'm'), R('shade', 'Shade size', 0.5, 1.8, 0.05, 1), R('cone', 'Shade taper', 0, 0.8, 0.05, 0.4), T('on', 'Switched on', true)],
  colors: { metal: ['Stand', '#4a525a', 0.4, 0.7], brass: ['Joints', '#d9ab4a', 0.3, 0.85], shade: ['Shade', '#f0e2c4', 0.85], inside: ['Shade inside', '#fff4d8', 0.9], bulb: ['Bulb', '#ffe08a', 0.3, 0, 2], off: ['Bulb, off', '#dfe5e6', 0.15], body: ['Lamp body', '#3f8f9b', 0.35] },
  make(b, p) {
    const { h } = p, n = b.seg(22, 12), m = p.on ? 'bulb' : 'off', shade = (R0, H, k) => { const r2 = R0 * (1 - k), t = R0 * 0.025; b.lathe([[R0, 0], [r2, H]], n, { mat: 'shade', caps: false, smooth: 60 }); b.lathe([[r2 - t, H], [R0 - t, 0]], n, { mat: 'inside', caps: false, smooth: 60 }); b.lathe([[R0 - t, 0], [R0, 0]], n, { mat: 'shade', caps: false }); b.lathe([[r2, H], [r2 - t, H]], n, { mat: 'shade', caps: false }); };
    if (p.type === 'desk') {
      const s = h * 0.62, a = [0, 0.035, 0], e = [-s * 0.32, s * 0.72, 0], f = [s * 0.32, s * 1.18, 0]; b.cyl(s * 0.27, 0.03, n, { at: [0, 0.015, 0], mat: 'body', bev: 0.008 }); const rod = (u, v, z) => b.sweep([[u[0], u[1], z], [v[0], v[1], z]], s * 0.017, b.seg(7, 5), { mat: 'metal' }); for (const z of [1, -1]) { rod(a, e, z * s * 0.034); rod(e, f, z * s * 0.034); } for (const c of [a, e, f]) b.cyl(s * 0.048, s * 0.12, b.seg(12, 8), { at: c, rot: [90, 0, 0], mat: 'brass', bev: s * 0.01 });
      b.moving('Head', f, [0, 0, 28], () => { const r = s * 0.2 * p.shade, H = r * 1.35, P = [[r * 0.24, r * 0.1], [r * 0.36, 0], [r * 0.45, -r * 0.3], [r * (0.75 + p.cone * 0.3), -H * 0.72], [r, -H]]; b.group([r * 0.1, 0, 0], null, () => { b.lathe(P.slice().reverse(), n, { mat: 'body', caps: 'top', smooth: 50 }); b.lathe([[r * 0.3, -r * 0.3], [r * (0.72 + p.cone * 0.3), -H * 0.72], [r * 0.96, -H], [r, -H]], n, { mat: 'inside', caps: false, smooth: 50 }); b.decal(PS.circle(r * 0.32, n), { at: [0, -r * 0.31, 0], rot: [90, 0, 0], mat: 'inside' }); ball(b, r * 0.32, { at: [0, -H * 0.62, 0], mat: m }); }); });
      PS.drop(b); return;
    }
    const tb = p.type === 'table', R0 = (tb ? h * 0.36 : h * 0.155) * p.shade, H = R0 * (tb ? 1.05 : 1.15), y = h - H; if (tb) { const k = h * 0.17; b.lathe([[k * 0.72, 0], [k * 0.75, h * 0.03, 1], [k * 0.5, h * 0.05], [k * 0.95, h * 0.2], [k * 0.85, h * 0.32], [k * 0.3, h * 0.44], [k * 0.22, h * 0.47]], n, { mat: 'body', smooth: 55 }); b.cyl(k * 0.13, y - h * 0.4, b.seg(8, 6), { at: [0, (y + h * 0.44) / 2, 0], mat: 'brass', bev: 0 }); }
    else { b.lathe([[h * 0.12, 0], [h * 0.12, h * 0.012, 1], [h * 0.105, h * 0.02], [h * 0.03, h * 0.032], [h * 0.012, h * 0.05]], n, { mat: 'metal', smooth: 45 }); b.cyl(h * 0.0095, y - h * 0.01, b.seg(9, 6), { at: [0, (y + h * 0.04) / 2, 0], mat: 'metal', bev: 0 }); for (const v of [0.35, 0.36 + 0.3]) b.cyl(h * 0.016, h * 0.02, b.seg(10, 7), { at: [0, h * v, 0], mat: 'brass', bev: h * 0.003 }); }
    b.group([0, y, 0], null, () => { shade(R0, H, p.cone); const r = R0 * 0.24; b.cyl(r * 0.5, r * 1.1, b.seg(10, 7), { at: [0, H * 0.28, 0], mat: 'brass', bev: r * 0.08 }); ball(b, r, { at: [0, H * 0.28 + r * 1.2, 0], ry: 1.15, mat: m }); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3, rr = R0 * (1 - p.cone * 0.86) * 0.975; b.sweep([[0, H * 0.86, 0], [sin(a) * rr, H * 0.86, cos(a) * rr]], R0 * 0.012, 4, { mat: 'brass' }); } b.cyl(R0 * 0.012, H * 0.6, 5, { at: [0, H * 0.58, 0], mat: 'brass', bev: 0 }); b.sweep([[R0 * 0.3, H * 0.4, 0], [R0 * 0.3, -H * 0.12, 0]], R0 * 0.008, 4, { mat: 'brass' }); ball(b, R0 * 0.035, { at: [R0 * 0.3, -H * 0.14, 0], mat: 'brass', rings: 4, seg: 7 }); });
  }
});

prop({
  id: 'bench', name: 'Park bench', cat: 'Furniture', style: { wonk: 0.5 },
  params: [R('w', 'Width', 0.8, 3, 0.1, 1.6, 'm'), R('h', 'Seat height', 0.3, 0.6, 0.02, 0.44, 'm'), R('slats', 'Seat slats', 2, 7, 1, 4), R('back', 'Back slats', 0, 5, 1, 3), S('legs', 'Sides', { iron: 'Cast iron', stone: 'Stone', wood: 'Wood' }, 'iron'), T('arms', 'Armrests', true), T('mid', 'Middle support', false)],
  colors: { wood: ['Slats', '#c0803f', 0.85], woodDark: ['Grain', '#54331a', 0.95], frame: ['Wooden sides', '#8d5a31', 0.85], iron: ['Iron', '#37474a', 0.45, 0.7], stone: ['Stone', '#a9a69d', 0.95], metal: ['Bolts', '#b7a26c', 0.4, 0.8] },
  make(b, p) {
    const { w, h } = p, d = 0.42, M = p.legs, lean = 14, n = p.slats, sw = d / n, bh = p.back ? 0.42 : 0, t = 0.034;
    for (let i = 0; i < n; i++) b.plank(w, sw * 0.86, t, { at: [0, h - t / 2 - 0.012 * (1 - pow(2 * (i + 0.5) / n - 1, 2)), d / 2 - sw * (i + 0.5)], rot: [-90, 0, 0], both: true }); const bz = -d / 2 - 0.012; if (p.back) b.group([0, h + 0.05, bz], [-lean, 0, 0], () => { const k = bh / p.back; for (let i = 0; i < p.back; i++) b.plank(w, k * 0.78, t * 0.9, { at: [0, 0.03 + k * (i + 0.5), 0.02], both: true }); });
    const xs = [w / 2 - 0.13, -w / 2 + 0.13]; if (p.mid) xs.push(0); const br = [cos(lean * PI / 180), sin(lean * PI / 180)], topB = p.back ? [bz - br[1] * (bh + 0.03) - 0.006, h + 0.05 + br[0] * (bh + 0.03)] : null;
    for (const x of xs) b.group([x, 0, 0], null, () => {
      if (M === 'iron') { const s = b.seg(8, 5), r = 0.02, y = h - t - 0.02, S0 = (P, k) => b.sweep(P.map(v => [0, v[1], v[0]]), r * (k || 1), s, { mat: 'iron', wide: 1.3 }); S0([[d / 2 - 0.02, y], [0, y - 0.012], [bz + 0.01, y]]); S0([[d / 2 - 0.03, y], [d / 2 - 0.045, y * 0.66], [d / 2 + 0.01, y * 0.3], [d / 2 + 0.03, 0.016]]); S0([[bz + 0.02, y], [bz + 0.045, y * 0.64], [bz - 0.02, y * 0.28], [bz - 0.05, 0.016]]); S0([[d / 2 - 0.045, y * 0.62], [0, y * 0.4], [bz + 0.045, y * 0.62]], 0.7); for (const z of [d / 2 + 0.03, bz - 0.05]) b.box(0.07, 0.022, 0.08, { at: [0, 0.011, z], mat: 'iron', bev: 0.006 }); if (topB) S0([[bz + 0.01, y], [bz - 0.015, h + 0.08], [topB[0], topB[1]]]); if (p.arms && x) S0([[d / 2 - 0.03, y], [d / 2 + 0.01, h + 0.11], [d / 2 - 0.02, h + 0.2], [0, h + 0.215], [bz - 0.045, h + 0.19]], 0.95); }
      else if (M === 'stone') { b.box(0.13, h - t - 0.012, d * 0.94, { at: [0, (h - t - 0.012) / 2, 0], mat: 'stone', top: [1, 0.9], bev: 0.022, tint: b.fork().sym(1) }); b.box(0.19, 0.06, d * 1.04, { at: [0, 0.03, 0], mat: 'stone', bev: 0.016 }); }
      else { for (const z of [d / 2 - 0.05, bz + 0.03]) b.box(0.07, h - t, 0.07, { at: [0, (h - t) / 2, z], mat: 'frame', bev: 0.012 }); b.box(0.05, 0.07, d * 0.9, { at: [0, h - t - 0.045, 0], mat: 'frame', bev: 0.01 }); }
      if (M !== 'iron') { if (topB) b.group([0, h - 0.04, bz - 0.012], [-lean, 0, 0], () => b.box(0.06, bh + 0.15, 0.035, { at: [0, (bh + 0.15) / 2, -0.012], mat: 'frame', bev: 0.009 })); if (p.arms && x) { const f = b.fork(); b.box(0.05, 0.22, 0.05, { at: [0, h + 0.09, d / 2 - 0.06], mat: 'frame', bev: 0.01 }); b.box(0.08, 0.034, d + 0.04, { at: [0, h + 0.21, -0.03], rot: [f.sym(1), 0, 0], mat: 'frame', bev: 0.01 }); } }
      for (let i = 0; i < n; i++) b.stud(0.009, [0, h - 0.012 * (1 - pow(2 * (i + 0.5) / n - 1, 2)), d / 2 - sw * (i + 0.5)], 'y');
    });
  }
});
})();
