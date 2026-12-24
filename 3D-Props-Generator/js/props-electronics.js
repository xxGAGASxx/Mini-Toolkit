/* Electronics: retro TV, computer monitor, PC tower, laptop, boombox, server rack, arcade cabinet, security camera, speaker, battery */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, ball, quad, sheet, rrect, circle } = PS;
const { min, max, sin, cos, PI, round, abs, hypot } = Math;
const SCREEN = { screen: ['Screen', '#12262e', 0.15, 0.1], glow: ['Screen light', '#5fd8e8', 0.3, 0, 1], glow2: ['Screen accent', '#ffb347', 0.3, 0, 1], glow3: ['Screen red', '#ff5d6c', 0.3, 0, 1] };
const SHOW = { code: 'Code', chart: 'Chart', game: 'Game', bars: 'Color bars', off: 'Off' };

/* Draws lit content on a w x h screen that faces +z. */
const picture = (b, kind, w, h, seed) => {
  const q = b.fork(900 + (seed || 0)), Z = 0.0014, at = (x, y, z) => [x, y, Z + (z || 0)];
  if (kind === 'code') { const n = b.detail ? 7 : 4, lh = h * 0.86 / n; for (let i = 0; i < n; i++) { let x = -w * 0.43 + q.int(0, 2) * w * 0.07; const y = h * 0.43 - lh * (i + 0.5), e = w * q.range(0.1, 0.42); while (x < e) { const L = w * q.range(0.06, 0.2); quad(b, L, lh * 0.42, { at: at(x + L / 2, y), mat: q.pick(['glow', 'glow', 'glow2', 'glow3']) }); x += L + w * 0.025; } } }
  if (kind === 'chart') { const n = 6; for (let i = 0; i < n; i++) { const H = h * q.range(0.2, 0.72), W = w * 0.085; quad(b, W, H, { at: at(-w * 0.36 + w * 0.145 * i, -h * 0.4 + H / 2), mat: i === 3 ? 'glow2' : 'glow' }); } quad(b, w * 0.86, h * 0.02, { at: at(0, -h * 0.42), mat: 'glow' }); quad(b, w * 0.4, h * 0.06, { at: at(-w * 0.23, h * 0.4), mat: 'glow3' }); }
  if (kind === 'game') { // blocks, a ball and a paddle
    const c = b.detail ? 7 : 5; for (let r = 0; r < 3; r++) for (let i = 0; i < c; i++) if (!q.chance(0.22)) quad(b, w * 0.86 / c * 0.86, h * 0.075, { at: at(-w * 0.43 + w * 0.86 / c * (i + 0.5), h * (0.36 - r * 0.105)), mat: ['glow3', 'glow2', 'glow'][r] }); quad(b, w * 0.24, h * 0.05, { at: at(w * 0.08, -h * 0.38), mat: 'glow' }); b.decal(circle(h * 0.04, 8), { at: at(-w * 0.06, -h * 0.12), mat: 'glow2' }); }
  if (kind === 'bars') { const m = ['glow2', 'glow', 'glow3', 'glow', 'glow2', 'glow3']; m.forEach((s, i) => quad(b, w / 6 * 0.98, h * 0.74, { at: at(-w / 2 + w / 6 * (i + 0.5), h * 0.12), mat: s, tint: (i - 2.5) * 0.5 })); quad(b, w * 0.4, h * 0.18, { at: at(-w * 0.27, -h * 0.38), mat: 'glow' }); quad(b, w * 0.28, h * 0.18, { at: at(w * 0.3, -h * 0.38), mat: 'glow2' }); }
};
const cone = (b, r, o) => { // speaker driver facing +z
  const n = b.seg(18, 10); b.group(o.at, o.rot, () => { b.lathe([[r * 1.12, 0], [r * 1.12, r * 0.18, 1], [r * 1.02, r * 0.23], [r * 0.94, r * 0.17], [r * 0.87, r * 0.22], [r * 0.78, r * 0.17], [r * 0.32, r * 0.03]], n, { rot: [90, 0, 0], mat: 'rubber', caps: false, smooth: 45, slot: i => i < 2 ? 'metal' : i < 5 ? 'rubber' : 'cone' }); ball(b, r * 0.36, { rot: [90, 0, 0], at: [0, 0, r * 0.02], from: 0, ry: 0.45, rings: 2 + b.detail, seg: 12, mat: 'dome' }); });
};

prop({
  id: 'tv', name: 'Retro TV', cat: 'Electronics', style: { wonk: 0, grad: 0.35, edge: 0.4, wear: 0.1 },
  params: [R('w', 'Width', 0.3, 1.4, 0.05, 0.7, 'm'), R('h', 'Height', 0.25, 1.1, 0.05, 0.52, 'm'), R('d', 'Depth', 0.2, 0.9, 0.05, 0.42, 'm'), S('show', 'Picture', SHOW, 'bars'), R('bulge', 'Screen bulge', 0, 1, 0.05, 0.6), T('ant', 'Antenna', true), T('legs', 'Legs', true)],
  colors: Object.assign({ shell: ['Case', '#a8683a', 0.65], front: ['Front', '#ead9b8', 0.6], dark: ['Vents', '#2b2623', 0.9], metal: ['Metal', '#c9b27a', 0.3, 0.85], knob: ['Knobs', '#3a3431', 0.5] }, SCREEN),
  make(b, p) {
    const { w, h, d } = p, y0 = p.legs ? h * 0.3 : 0, cw = w * 0.22, sw = w - cw - w * 0.12, sh = h * 0.78, sx = -w / 2 + w * 0.05 + sw / 2;
    if (p.legs) for (const x of [1, -1]) for (const z of [1, -1]) b.group([x * w * 0.38, y0 + 0.004, z * d * 0.3], [z * 13, 0, x * -13 + 180], () => { b.cyl(w * 0.026, y0 * 1.06, b.seg(8, 6), { at: [0, y0 * 0.5, 0], r2: w * 0.014, mat: 'shell', bev: 0 }); b.cyl(w * 0.018, y0 * 0.14, b.seg(8, 6), { at: [0, y0 * 0.95, 0], mat: 'metal', bev: 0 }); });
    b.group([0, y0 + h / 2, 0], null, () => {
      b.box(w, h, d * 0.72, { at: [0, 0, d * 0.14], mat: 'shell', bev: 0.032 }); b.box(w * 0.72, h * 0.72, d * 0.34, { at: [0, 0, -d * 0.33], mat: 'shell', bev: 0.03, tint: -0.8 }); const z = d / 2; b.box(w * 0.94, h * 0.9, 0.026, { at: [0, 0, z - 0.002], mat: 'front', bev: 0.011 });
      const n = 4 + b.detail * 2, bz = p.bulge * sh * 0.11, zf = z + 0.012; b.box(sw * 1.07, sh * 1.07, 0.02, { at: [sx, 0, zf], mat: 'dark', bev: 0.009 });
      sheet(b, n, n, (u, v, f) => { let x = u * 2 - 1, y = v * 2 - 1; const k = 1 - 0.06 * x * x * y * y, r = (1 - x * x) * (1 - y * y); return [sx + x * k * sw / 2, y * k * sh / 2, zf + 0.0105 + (f > 0 ? r * bz + 0.003 : 0)]; }, { mat: 'screen', smooth: 80 });
      b.group([sx, 0, zf + 0.0145 + bz], null, () => { if (p.show !== 'off') { const from = b.parts.length; picture(b, p.show, sw * 0.86, sh * 0.84, b.seed); if (bz > 0.001) for (const x of b.parts.slice(from)) { for (let i = 1; i < n; i++) { PS.slice(x, 0, sx - sw / 2 + sw * i / n); PS.slice(x, 1, y0 + h / 2 - sh / 2 + sh * i / n); } for (const v of x.V) { const e = (a, i) => { const t = lerp(-1, 1, i / n); return a(t); }, uu = (v[0] - sx + sw / 2) / sw * n, vv = (v[1] - y0 - h / 2 + sh / 2) / sh * n, g = (c, a) => { const i = min(n - 1, max(0, Math.floor(c))), f = c - i; return lerp(e(a, i), e(a, i + 1), f); }, F = t => 1 - t * t; v[2] += (g(uu, F) * g(vv, F) - 1) * bz; } } } });
      const kx = w / 2 - w * 0.05 - cw * 0.42; for (const [y, k] of [[0.29, 1], [0.05, 1]]) { b.cyl(cw * 0.3 * k, 0.018, b.seg(14, 8), { at: [kx, h * y, zf + 0.008], rot: [90, 0, 0], mat: 'metal', bev: 0.004 }); b.cyl(cw * 0.22 * k, 0.035, b.seg(12, 8), { at: [kx, h * y, zf + 0.022], rot: [90, 0, 0], mat: 'knob', bev: 0.006 }); b.box(cw * 0.06, cw * 0.36, 0.012, { at: [kx, h * y, zf + 0.042], rot: [0, 0, y > 0.1 ? 30 : -50], mat: 'metal', bev: 0.002 }); }
      const g = 4 + b.detail; for (let i = 0; i < g; i++) quad(b, cw * 0.72, h * 0.024, { at: [kx, -h * 0.13 - i * h * 0.23 / g, zf + 0.0015], mat: 'dark' });
    });
    if (p.ant) { const y = y0 + h; ball(b, w * 0.085, { at: [0, y - 0.004, d * 0.05], from: 0, ry: 0.7, mat: 'knob', rings: 3 + b.detail }); for (const s of [1, -1]) b.group([s * w * 0.03, y + w * 0.03, d * 0.05], [0, 0, s * -32], () => { b.cyl(w * 0.008, w * 0.52, 6, { at: [0, w * 0.26, 0], r2: w * 0.005, mat: 'metal', bev: 0 }); ball(b, w * 0.018, { at: [0, w * 0.53, 0], mat: 'metal', rings: 4, seg: 7 }); }); }
  }
});

prop({
  id: 'monitor', name: 'Computer monitor', cat: 'Electronics', style: { wonk: 0, grad: 0.3, edge: 0.4 },
  params: [R('w', 'Width', 0.35, 1.3, 0.05, 0.6, 'm'), R('ratio', 'Height ratio', 0.4, 0.9, 0.02, 0.58), S('show', 'Picture', SHOW, 'code'), R('tilt', 'Tilt', -10, 25, 1, 6, '°'), R('count', 'Screens', 1, 3, 1, 1), T('keys', 'Keyboard and mouse', true), T('light', 'Light strip', false)],
  colors: Object.assign({ shell: ['Case', '#3a424b', 0.55], stand: ['Stand', '#aeb7be', 0.35, 0.7], key: ['Keys', '#e8ecee', 0.6], board: ['Keyboard', '#565f69', 0.6] }, SCREEN),
  make(b, p) {
    const { w } = p, h = w * p.ratio, n = p.count, ang = 24, y = h / 2 + w * 0.17;
    for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2, a = -k * ang; b.group([k * w * 0.965, 0, abs(k) ** 1.6 * w * 0.2 * (n === 2 ? 0.6 : 1)], [0, a, 0], () => {
      b.cyl(w * 0.2, 0.014, b.seg(20, 10), { at: [0, 0.007, -w * 0.04], scale: [1, 1, 0.75], mat: 'stand', bev: 0.004 }); b.box(w * 0.085, y * 1.02, 0.022, { at: [0, y * 0.5, -w * 0.085], rot: [4, 0, 0], mat: 'stand', bev: 0.007 }); b.box(w * 0.16, w * 0.12, 0.03, { at: [0, y, -w * 0.05], mat: 'shell', bev: 0.008 });
      b.group([0, y, 0], [-p.tilt, 0, 0], () => { b.box(w, h, 0.028, { mat: 'shell', bev: 0.009 }); b.box(w * 0.62, h * 0.56, 0.03, { at: [0, 0, -0.024], mat: 'shell', bev: 0.012 }); const bz = w * 0.022; quad(b, w - bz * 2, h - bz * 2.7, { at: [0, bz * 0.35, 0.0148], mat: 'screen' }); b.group([0, bz * 0.35, 0.0152], null, () => picture(b, p.show, w - bz * 3, h - bz * 4, b.seed + i)); quad(b, w * 0.03, h * 0.012, { at: [w * 0.45, -h / 2 + bz * 0.65, 0.0154], mat: 'glow' }); if (p.light) b.box(w * 0.9, 0.012, 0.012, { at: [0, h * 0.3, -0.042], mat: 'glow3', bev: 0.003 }); });
    }); }
    if (p.keys) { const kw = min(w * 0.76, 0.46), kd = kw * 0.34, z = w * 0.16 + kd * 0.75 + (n === 3 ? w * 0.1 : 0); b.group([-kw * 0.12, 0, z], [3, 0, 0], () => { b.box(kw, 0.016, kd, { at: [0, 0.012, 0], mat: 'board', bev: 0.005 }); const c = [8, 11, 14][b.detail], r = 4, kx = kw * 0.94 / c, kz = kd * 0.86 / r; for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) { if (j === r - 1 && i > c * 0.25 && i < c * 0.68) { if (i === Math.ceil(c * 0.25 + 0.01)) { const m = Math.ceil(c * 0.68) - i; b.box(kx * m * 0.94, 0.009, kz * 0.84, { at: [-kw * 0.47 + kx * (i + m / 2), 0.0235, -kd * 0.43 + kz * (j + 0.5)], mat: 'key', bev: 0, top: [0.97, 0.85] }); } continue; } b.box(kx * 0.84, 0.009, kz * 0.84, { at: [-kw * 0.47 + kx * (i + 0.5), 0.0235, -kd * 0.43 + kz * (j + 0.5)], mat: (i + j * 3) % 11 === 0 ? 'stand' : 'key', bev: 0, top: [0.82, 0.82] }); } }); b.group([kw * 0.52, 0, z], [0, -8, 0], () => { b.pillow(kw * 0.13, 0.05, kw * 0.21, 3 + b.detail, { at: [0, 0.012, 0], round: 0.85, mat: 'board', fn: v => { v[1] = max(v[1], -0.012); } }); b.cyl(0.006, 0.006, 8, { at: [0, 0.036, -kw * 0.045], rot: [0, 0, 90], mat: 'key', bev: 0 }); }); }
  }
});

prop({
  id: 'pc', name: 'PC tower', cat: 'Electronics', style: { wonk: 0, grad: 0.3, edge: 0.45 },
  params: [R('h', 'Height', 0.3, 0.8, 0.02, 0.48, 'm'), R('w', 'Width', 0.14, 0.35, 0.01, 0.22, 'm'), R('d', 'Depth', 0.3, 0.7, 0.02, 0.46, 'm'), S('type', 'Style', { game: 'Open side', office: 'Office' }, 'game'), R('fans', 'Front fans', 0, 4, 1, 3)],
  colors: { shell: ['Case', '#3b434c', 0.5, 0.2], front: ['Front', '#262c32', 0.6], metal: ['Parts', '#8d98a1', 0.35, 0.8], board: ['Circuit board', '#3f9a78', 0.6], glow: ['Light', '#58e0ff', 0.3, 0, 1.6], glow2: ['Second light', '#ff5fb0', 0.3, 0, 1.6] },
  make(b, p) {
    const { h, w, d } = p, y0 = 0.02, H = h - y0, y = y0 + H / 2, G = p.type === 'game', t = 0.012, fan = (r, m) => { b.tube(r, r * 0.9, 0.012, b.seg(18, 10), { rot: [90, 0, 0], mat: m, bev: 0.002 }); b.cyl(r * 0.28, 0.014, b.seg(10, 7), { rot: [90, 0, 0], mat: 'metal', bev: 0.002 }); const n = 7; for (let i = 0; i < n; i++) b.group([0, 0, 0], [0, 0, i * 360 / n], () => b.box(r * 0.3, r * 0.62, 0.003, { at: [r * 0.06, r * 0.56, 0], rot: [0, 28, 0], mat: 'metal', bev: 0 })); };
    for (const x of [1, -1]) for (const z of [1, -1]) b.box(w * 0.2, 0.024, d * 0.1, { at: [x * w * 0.36, 0.012, z * d * 0.38], mat: 'front', bev: 0.004 });
    if (!G) b.box(w, H, d, { at: [0, y, 0], mat: 'shell', bev: 0.01 });
    else { // open on +x, behind glass
      b.box(t, H, d, { at: [-w / 2 + t / 2, y, 0], mat: 'shell', bev: 0.003 }); for (const s of [1, -1]) { b.box(w - t, t * 1.6, d, { at: [t / 2, y + s * (H / 2 - t * 0.8), 0], mat: 'shell', bev: 0.004 }); b.box(w - t, H - t * 3, t, { at: [t / 2, y, s * (d / 2 - t / 2)], mat: 'shell', bev: 0.003 }); } const x0 = -w / 2 + t;
      b.group([x0 + 0.002, y, 0], [0, 90, 0], () => { quad(b, d * 0.66, H * 0.72, { at: [d * 0.06, H * 0.08, 0.001], mat: 'board' }); b.cyl(d * 0.1, w * 0.4, b.seg(14, 8), { at: [d * 0.06, H * 0.2, w * 0.2], rot: [90, 0, 0], mat: 'metal', bev: 0.004 }); b.group([d * 0.06, H * 0.2, w * 0.42], null, () => fan(d * 0.095, 'glow')); for (let i = 0; i < 4; i++) b.box(d * 0.016, H * 0.22, w * 0.2, { at: [d * (0.2 + i * 0.035), H * 0.22, w * 0.1], mat: i % 2 ? 'metal' : 'glow2', bev: 0.002 }); b.box(d * 0.6, H * 0.1, w * 0.55, { at: [d * 0.03, -H * 0.1, w * 0.28], mat: 'front', bev: 0.005 }); b.box(d * 0.44, H * 0.012, 0.004, { at: [d * 0.03, -H * 0.1, w * 0.557], mat: 'glow', bev: 0 }); b.box(d * 0.92, H * 0.2, w * 0.8, { at: [0, -H * 0.37, w * 0.4], mat: 'shell', bev: 0.004, tint: -1 }); });
      for (const z of [1, -1]) b.box(0.006, H * 0.97, 0.018, { at: [w / 2 - 0.004, y, z * (d / 2 - 0.012)], mat: 'metal', bev: 0.002 }); for (const s of [1, -1]) b.box(0.006, 0.014, d * 0.96, { at: [w / 2 - 0.004, y + s * H * 0.485, 0], mat: 'metal', bev: 0.002 });
    }
    b.group([0, y, d / 2], null, () => {
      if (p.fans && G) { const n = p.fans, r = min(w * 0.42, H / n * 0.44); b.box(w * 0.94, H * 0.97, 0.02, { at: [0, 0, 0.006], mat: 'front', bev: 0.006 }); for (let i = 0; i < n; i++) b.group([0, H * 0.46 - H * 0.92 / n * (i + 0.5), 0.02], null, () => fan(r, i % 2 ? 'glow2' : 'glow')); }
      else { b.box(w * 0.94, H * 0.97, 0.02, { at: [0, 0, 0.006], mat: 'front', bev: 0.006 }); for (const [v, k] of [[0.38, 1], [0.27, 1]]) { b.box(w * 0.78, H * 0.085, 0.01, { at: [0, H * v, 0.017], mat: 'shell', bev: 0.003 }); b.box(w * 0.1 * k, H * 0.012, 0.005, { at: [w * 0.3, H * (v - 0.02), 0.024], mat: 'metal', bev: 0 }); } b.cyl(w * 0.075, 0.01, b.seg(12, 8), { at: [w * 0.26, H * 0.13, 0.018], rot: [90, 0, 0], mat: 'metal', bev: 0.002 }); b.decal(circle(w * 0.035, 10), { at: [w * 0.26, H * 0.13, 0.0245], mat: 'glow' }); for (const x of [-0.28, -0.1]) quad(b, w * 0.11, H * 0.014, { at: [x * w, H * 0.13, 0.0175], mat: 'metal' }); const c = 5 + b.detail * 2; for (let i = 0; i < c; i++) b.box(w * 0.72, H * 0.42 / c * 0.45, 0.008, { at: [0, -H * 0.03 - H * 0.42 * (i + 0.5) / c, 0.018], mat: 'shell', bev: 0 }); }
    });
    if (G) { b.cyl(0.009, 0.006, 10, { at: [w * 0.3, h + 0.002, d * 0.4], mat: 'glow', bev: 0.001 }); for (const x of [0.1, -0.05]) b.box(w * 0.08, 0.004, 0.008, { at: [x * w, h + 0.001, d * 0.4], mat: 'metal', bev: 0 }); }
    b.group([0, y, -d / 2], [0, 180, 0], () => { quad(b, w * 0.76, H * 0.16, { at: [0, -H * 0.36, 0.0015], mat: 'metal' }); quad(b, w * 0.26, H * 0.4, { at: [w * 0.26, H * 0.18, 0.0015], mat: 'metal' }); b.group([-w * 0.14, H * 0.24, 0.004], null, () => fan(w * 0.26, 'front')); for (let i = 0; i < 4; i++) quad(b, w * 0.5, H * 0.022, { at: [-w * 0.1, -H * 0.04 - i * H * 0.05, 0.0015], mat: 'metal' }); });
  }
});

prop({
  id: 'laptop', name: 'Laptop', cat: 'Electronics', style: { wonk: 0, grad: 0.25, edge: 0.4 },
  params: [R('w', 'Width', 0.22, 0.6, 0.02, 0.36, 'm'), R('ratio', 'Depth ratio', 0.55, 0.85, 0.01, 0.68), R('open', 'Lid open', 0, 150, 5, 110, '°'), S('show', 'Picture', SHOW, 'chart'), R('t', 'Thickness', 0.5, 2.5, 0.1, 1.2), S('mark', 'Lid logo', { bolt: 'Bolt', star: 'Star', none: 'None' }, 'bolt')],
  colors: Object.assign({ shell: ['Case', '#b9c2c9', 0.35, 0.6], deck: ['Deck', '#8f9aa3', 0.4, 0.5], key: ['Keys', '#2c3339', 0.6], logo: ['Logo', '#ffffff', 0.3, 0, 0.5] }, SCREEN),
  make(b, p) {
    const { w } = p, d = w * p.ratio, t = 0.012 * p.t; b.box(w, t, d, { at: [0, t / 2 + 0.003, 0], mat: 'shell', bev: t * 0.3 }); for (const x of [1, -1]) for (const z of [1, -1]) b.box(w * 0.08, 0.004, 0.012, { at: [x * w * 0.4, 0.002, z * d * 0.42], mat: 'key', bev: 0 }); const y = t + 0.003;
    b.group([0, y, 0], null, () => { const c = [8, 11, 13][b.detail], r = 4, W = w * 0.88, D = d * 0.46, kx = W / c, kz = D / r; quad(b, W * 1.03, D * 1.06, { at: [0, 0.0008, -d * 0.13], rot: [-90, 0, 0], mat: 'deck' }); for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) { const sp = j === r - 1 && i >= 3 && i < c - 3; if (sp && i > 3) continue; const m = sp ? c - 6 : 1; b.box(kx * m - kx * 0.14, 0.0035, kz * 0.84, { at: [-W / 2 + kx * (i + m / 2), 0.0018, -d * 0.13 - D / 2 + kz * (j + 0.5)], mat: 'key', bev: 0, top: [0.95, 0.9] }); } quad(b, w * 0.3, d * 0.24, { at: [0, 0.0012, d * 0.31], rot: [-90, 0, 0], mat: 'deck' }); });
    for (const s of [1, -1]) b.cyl(t * 0.42, w * 0.14, b.seg(8, 6), { at: [s * w * 0.32, y + 0.001, -d / 2 + t * 0.3], rot: [0, 0, 90], mat: 'deck', bev: 0.001 });
    b.moving('Lid', [0, y + 0.002, -d / 2 + t * 0.3], [-p.open, 0, 0], () => { const lt = t * 0.55; b.box(w, lt, d - t * 0.3, { at: [0, lt / 2 + 0.002, (d - t * 0.3) / 2], mat: 'shell', bev: lt * 0.3 }); b.group([0, 0.0012, d / 2], [90, 0, 0], () => { quad(b, w * 0.96, d * 0.92, { at: [0, 0, 0], mat: 'key' }); b.group([0, 0, 0.001], null, () => { quad(b, w * 0.9, d * 0.82, { at: [0, d * 0.02, 0], mat: 'screen' }); b.group([0, d * 0.02, 0.0002], null, () => picture(b, p.show, w * 0.86, d * 0.76, b.seed)); }); }); if (PS.marks[p.mark]) b.group([0, lt + 0.0035, d / 2], [-90, 180, 0], () => PS.mark(b, p.mark, d * 0.2, { mat: 'logo' })); });
  }
});

prop({
  id: 'boombox', name: 'Boombox', cat: 'Electronics', style: { wonk: 0, grad: 0.3, edge: 0.45 },
  params: [R('w', 'Width', 0.3, 1, 0.05, 0.6, 'm'), R('h', 'Height', 0.15, 0.5, 0.01, 0.3, 'm'), R('d', 'Depth', 0.08, 0.3, 0.01, 0.16, 'm'), T('tape', 'Cassette', true), T('handle', 'Handle', true), R('ant', 'Antenna', 0, 1, 0.05, 0.7), R('eq', 'Equalizer level', 0, 1, 0.05, 0.6)],
  colors: { shell: ['Case', '#e4503a', 0.45], trim: ['Trim', '#2c3238', 0.6], metal: ['Metal', '#c6cdd2', 0.3, 0.85], rubber: ['Speaker ring', '#24282c', 0.8], cone: ['Speaker cone', '#4d555d', 0.7], dome: ['Speaker center', '#c6cdd2', 0.35, 0.8], glow: ['Lights', '#7dffb0', 0.3, 0, 1.4], glow2: ['Peak lights', '#ff6a4a', 0.3, 0, 1.4], glass: ['Cassette window', '#9fc3cc', 0.15, 0.1] },
  make(b, p) {
    const { w, h, d } = p, z = d / 2, r = min(h * 0.33, w * 0.155), cx = w / 2 - r * 1.32; b.box(w, h, d, { at: [0, h / 2 + 0.01, 0], mat: 'shell', bev: 0.022 }); for (const s of [1, -1]) b.box(w * 0.12, 0.014, d * 0.8, { at: [s * w * 0.36, 0.007, 0], mat: 'trim', bev: 0.004 });
    b.group([0, 0.01, 0], null, () => {
      for (const s of [1, -1]) cone(b, r, { at: [s * cx, h * 0.42, z] }); b.box(w * 0.96, h * 0.13, 0.012, { at: [0, h * 0.86, z], mat: 'trim', bev: 0.004 }); const mw = max(w - r * 5.4, w * 0.16);
      const n = 9; for (let i = 0; i < n; i++) { const x = -w * 0.18 + i * w * 0.36 / (n - 1), k = 1 - abs(i - 4) / 6 + b.fork(i).sym(0.2); for (let j = 0; j < 3; j++) quad(b, w * 0.022, h * 0.022, { at: [x, h * (0.825 + j * 0.034), z + 0.0075], mat: j / 3 < p.eq * k * 1.1 ? (j === 2 ? 'glow2' : 'glow') : 'rubber' }); }
      for (const s of [1, -1]) { b.cyl(h * 0.05, 0.022, b.seg(12, 8), { at: [s * w * 0.4, h * 0.86, z + 0.012], rot: [90, 0, 0], mat: 'metal', bev: 0.003 }); b.cyl(h * 0.035, 0.018, b.seg(10, 7), { at: [s * w * 0.29, h * 0.86, z + 0.01], rot: [90, 0, 0], mat: 'metal', bev: 0.003 }); }
      b.box(mw, h * 0.42, 0.016, { at: [0, h * 0.46, z + 0.002], mat: 'trim', bev: 0.005 }); if (p.tape) { quad(b, mw * 0.84, h * 0.25, { at: [0, h * 0.48, z + 0.0115], mat: 'glass' }); for (const s of [1, -1]) { b.decal(circle(min(h * 0.055, mw * 0.16), 8 + b.detail * 3), { at: [s * mw * 0.2, h * 0.48, z + 0.013], mat: 'trim' }); b.decal(circle(min(h * 0.024, mw * 0.07), 6), { at: [s * mw * 0.2, h * 0.48, z + 0.0142], mat: 'metal' }); } } const c = 5; for (let i = 0; i < c; i++) b.box(mw / c * 0.8, h * 0.07, 0.022, { at: [-mw / 2 + mw / c * (i + 0.5), h * 0.17, z + 0.004], mat: i === 1 ? 'glow2' : 'metal', bev: 0.004 });
      if (p.handle) { b.sweep([[-w * 0.4, h - 0.02, 0], [-w * 0.39, h + h * 0.24, 0], [-w * 0.35, h + h * 0.3, 0], [w * 0.35, h + h * 0.3, 0], [w * 0.39, h + h * 0.24, 0], [w * 0.4, h - 0.02, 0]], h * 0.042, b.seg(8, 5), { mat: 'trim' }); }
      if (p.ant > 0) b.group([w * 0.44, h - 0.004, -d * 0.36], [0, 0, 20 - p.ant * 62], () => { const L = w * 0.7 * p.ant + 0.04; ball(b, 0.014, { mat: 'metal', rings: 4, seg: 8 }); b.cyl(0.006, L * 0.5, 6, { at: [0, L * 0.25, 0], mat: 'metal', bev: 0 }); b.cyl(0.0038, L * 0.52, 6, { at: [0, L * 0.74, 0], mat: 'metal', bev: 0 }); ball(b, 0.008, { at: [0, L, 0], mat: 'metal', rings: 4, seg: 7 }); });
    });
  }
});

prop({
  id: 'server', name: 'Server rack', cat: 'Electronics', style: { wonk: 0, grad: 0.35, edge: 0.4 },
  params: [R('h', 'Height', 0.8, 2.6, 0.1, 1.9, 'm'), R('w', 'Width', 0.45, 1, 0.05, 0.62, 'm'), R('d', 'Depth', 0.4, 1.2, 0.05, 0.8, 'm'), R('units', 'Units', 3, 16, 1, 10), R('full', 'Filled', 0, 1, 0.05, 0.85), R('open', 'Door open', 0, 130, 5, 60, '°'), T('door', 'Door', true), T('cables', 'Cables', true)],
  colors: { frame: ['Cabinet', '#39424c', 0.5, 0.3], unit: ['Units', '#6b7681', 0.45, 0.6], unit2: ['Second unit', '#4c5661', 0.5, 0.5], dark: ['Inside', '#171b1f', 0.9], glow: ['Green lights', '#6dff9c', 0.3, 0, 1.8], glow2: ['Blue lights', '#5cc8ff', 0.3, 0, 1.8], glow3: ['Warning lights', '#ff7a45', 0.3, 0, 1.8], metal: ['Metal', '#aab4bc', 0.35, 0.8], cable: ['Cables', '#3fa7d6', 0.6], cable2: ['Second cable', '#f0a63a', 0.6] },
  make(b, p) {
    const { h, w, d } = p, t = 0.045, y0 = 0.07, H = h - y0 - t * 2, q = b.fork(), n = p.units, uh = H / n, z = d / 2;
    for (const s of [1, -1]) { b.box(t, h - y0, d, { at: [s * (w / 2 - t / 2), (h + y0) / 2, 0], mat: 'frame', bev: 0.01 }); for (const e of [1, -1]) b.cyl(0.025, 0.05, b.seg(10, 7), { at: [s * w * 0.38, 0.025, e * d * 0.38], rot: [0, 0, 90], mat: 'dark', bev: 0.005 }); } for (const y of [y0 + t / 2, h - t / 2]) b.box(w - t * 2 + 0.01, t, d, { at: [0, y, 0], mat: 'frame', bev: 0.01 }); b.box(w - t, h - y0 - t, 0.02, { at: [0, (h + y0) / 2, -z + 0.014], mat: 'frame', bev: 0 }); b.box(w - t * 2, H, d * 0.75, { at: [0, y0 + t + H / 2, -d * 0.08], mat: 'dark', bev: 0 });
    const iw = w - t * 2 - 0.012, zf = z - 0.05, used = []; for (let i = 0; i < n; i++) { if (!q.chance(p.full)) continue; const f = b.fork(), y = y0 + t + uh * (i + 0.5), k = f.int(0, 2); used.push(y); b.box(iw, uh * 0.88, 0.09, { at: [0, y, zf - 0.03], mat: k === 1 ? 'unit2' : 'unit', bev: min(0.008, uh * 0.1), tint: f.sym(0.8), back: false }); const Z = zf + 0.0165, L = (x, m, a) => quad(b, a || iw * 0.022, min(uh * 0.16, 0.016), { at: [x, y + uh * 0.18, Z], mat: m });
      for (const s of [1, -1]) b.box(0.012, uh * 0.6, 0.02, { at: [s * iw * 0.475, y, zf + 0.02], mat: 'metal', bev: 0.003 });
      if (k === 0) { const c = 4 + b.detail * 2; for (let j = 0; j < c; j++) quad(b, iw * 0.045, uh * 0.5, { at: [-iw * 0.36 + j * iw * 0.07, y, Z], mat: 'dark' }); for (let j = 0; j < 4; j++) L(iw * (0.24 + j * 0.05), f.chance(0.15) ? 'glow3' : f.chance(0.6) ? 'glow' : 'glow2'); }
      if (k === 1) { const c = 6; for (let j = 0; j < c; j++) { const x = -iw * 0.36 + j * iw * 0.115; quad(b, iw * 0.09, uh * 0.34, { at: [x, y - uh * 0.12, Z], mat: 'dark' }); L(x, f.chance(0.75) ? 'glow2' : 'glow', iw * 0.03); } }
      if (k === 2) { quad(b, iw * 0.42, uh * 0.46, { at: [-iw * 0.18, y, Z], mat: 'dark' }); for (let j = 0; j < 5; j++) quad(b, iw * 0.05, uh * f.range(0.1, 0.36), { at: [-iw * 0.34 + j * iw * 0.075, y - uh * 0.03, Z + 0.001], mat: 'glow' }); L(iw * 0.2, 'glow'); L(iw * 0.27, 'glow3'); b.cyl(uh * 0.14, 0.01, 8, { at: [iw * 0.38, y, zf + 0.016], rot: [90, 0, 0], mat: 'metal', bev: 0 }); } }
    if (p.cables) for (let i = 0; i < min(5, used.length - 1); i++) { const a = used[q.int(0, used.length - 1)], c = used[q.int(0, used.length - 1)]; if (a === c) continue; const x = iw * q.range(-0.4, 0.42), x2 = x + q.sym(iw * 0.1), A = []; for (let j = 0; j <= 8; j++) { const u = j / 8; A.push([lerp(x, x2, u), lerp(a, c, u) - sin(u * PI) * 0.05, zf + 0.012 + sin(u * PI) * 0.028]); } b.sweep(A, 0.006, b.detail ? 5 : 3, { mat: i % 2 ? 'cable2' : 'cable' }); }
    if (p.door) b.moving('Door', [-w / 2 + 0.006, y0 + 0.01, z + 0.004], [0, -p.open, 0], () => { const W = w - 0.012, D = h - y0 - 0.02, f = 0.05; for (const x of [f / 2, W - f / 2]) b.box(f, D, 0.024, { at: [x, D / 2, 0.012], mat: 'frame', bev: 0.006 }); for (const y of [f / 2, D - f / 2, D * 0.5]) b.box(W - f * 2 + 0.01, f, 0.024, { at: [W / 2, y, 0.012], mat: 'frame', bev: 0.006 }); const c = 7 + b.detail * 4; for (let i = 0; i < c; i++) b.box(0.007, D - f, 0.008, { at: [lerp(f, W - f, (i + 0.5) / c), D / 2, 0.012], mat: 'frame', bev: 0 }); b.box(0.018, 0.16, 0.022, { at: [W - f / 2, D * 0.52, 0.034], mat: 'metal', bev: 0.005 }); });
    const v = 4; for (let i = 0; i < v; i++) quad(b, w * 0.6, d * 0.05, { at: [0, h + 0.0015, -d * 0.24 + i * d * 0.16], rot: [-90, 0, 0], mat: 'dark' });
  }
});

prop({
  id: 'arcade', name: 'Arcade cabinet', cat: 'Electronics', style: { wonk: 0, grad: 0.35, edge: 0.4 },
  params: [R('h', 'Height', 1.2, 2.4, 0.05, 1.8, 'm'), R('w', 'Width', 0.5, 1.1, 0.05, 0.7, 'm'), R('d', 'Depth', 0.5, 1.1, 0.05, 0.78, 'm'), S('show', 'Game', { game: 'Block breaker', bars: 'Color bars', chart: 'Scores', off: 'Off' }, 'game'), R('players', 'Players', 1, 2, 1, 1), R('buttons', 'Buttons', 1, 6, 1, 4), S('mark', 'Marquee symbol', { star: 'Star', bolt: 'Bolt', flame: 'Flame', none: 'None' }, 'star')],
  colors: Object.assign({ side: ['Sides', '#d8413c', 0.5], stripe: ['Side stripe', '#ffc83d', 0.5], body: ['Body', '#2b2f45', 0.6], trim: ['Edge trim', '#f3ead8', 0.5], metal: ['Metal', '#b4bcc4', 0.35, 0.8], marquee: ['Marquee', '#ffe27a', 0.4, 0, 1.3], ink: ['Marquee symbol', '#c02f45', 0.6] }, SCREEN, { btn1: ['Buttons', '#ff5470', 0.35], btn2: ['Second buttons', '#48c6e8', 0.35] }),
  make(b, p) {
    const { h, w, d } = p, D = d / 2, t = 0.035, P = [[-D, 0], [D * 0.62, 0], [D * 0.62, 0.43], [D, 0.48], [D * 0.98, 0.54], [D * 0.3, 0.585], [D * 0.02, 0.85], [D * 0.55, 0.87], [D * 0.6, 0.985], [D * 0.52, 1], [-D * 0.55, 1], [-D, 0.86]].map(v => [v[0], v[1] * h]);
    for (const s of [1, -1]) { b.extrude(P, t, { at: [s * (w / 2 - t / 2), 0, 0], rot: [0, -90, 0], mat: 'side', bev: 0.007, side: 'trim' }); const o = [[-D, 0.2], [D * 0.62, 0.05], [D * 0.62, 0.16], [-D, 0.33]].map(v => [v[0], v[1] * h]); const f = s > 0 ? o.map(v => [-v[0], v[1]]).reverse() : o; b.decal(f, { at: [s * (w / 2 + 0.0016), 0, 0], rot: [0, s * 90, 0], mat: 'stripe' }); }
    const iw = w - t * 2 + 0.004, plate = (a, c, m, th, fn, inset) => { const L = hypot(c[0] - a[0], c[1] - a[1]), g = Math.atan2(c[1] - a[1], c[0] - a[0]) * 180 / PI, k = inset || 0; b.group([0, (a[1] + c[1]) / 2, (a[0] + c[0]) / 2], [90 - g, 0, 0], () => { b.box(iw, L, th, { at: [0, 0, -th / 2 - k], mat: m, bev: 0 }); if (fn) b.group([0, 0, -k + 0.0008], null, () => fn(L)); }); }; // local y runs from a to c, z points out
    b.extrude(PS.inset(P, 0.08), iw, { rot: [0, -90, 0], mat: 'body', bev: 0 }); // core, so no gap shows between the plates
    const I = P, N = 0.016; plate(I[1], I[2], 'body', 0.03, L => { b.box(iw * 0.46, L * 0.42, 0.014, { at: [0, -L * 0.06, 0.004], mat: 'metal', bev: 0.004 }); for (const s of [1, -1]) { b.box(iw * 0.08, L * 0.1, 0.01, { at: [s * iw * 0.1, L * 0.05, 0.013], mat: 'body', bev: 0.002 }); quad(b, iw * 0.012, L * 0.055, { at: [s * iw * 0.1, L * 0.05, 0.0195], mat: 'glow2' }); } b.box(iw * 0.16, L * 0.1, 0.01, { at: [0, -L * 0.17, 0.012], mat: 'body', bev: 0.002 }); }, N);
    plate(I[2], I[3], 'body', 0.03, null, N); plate(I[3], I[4], 'body', 0.03, null, N);
    plate(I[4], I[5], 'body', 0.03, L => { const n = p.players, pw = iw / n; for (let k = 0; k < n; k++) b.group([-iw / 2 + pw * (k + 0.5), 0, 0], null, () => { const jx = -pw * 0.27; b.cyl(0.032, 0.008, b.seg(14, 8), { at: [jx, 0, 0.004], rot: [90, 0, 0], mat: 'metal', bev: 0.002 }); b.cyl(0.007, 0.075, 7, { at: [jx + 0.004, 0.004, 0.04], rot: [84, 4, 0], mat: 'metal', bev: 0 }); ball(b, 0.024, { at: [jx + 0.008, 0.01, 0.085], mat: k ? 'btn2' : 'btn1', rings: 5 + b.detail }); for (let i = 0; i < p.buttons; i++) { const c = Math.ceil(p.buttons / 2), x = pw * 0.02 + (i % c) * min(0.07, pw * 0.4 / c), y = (i < c ? 0.032 : -0.036) + (i % c) * 0.008; b.cyl(0.021, 0.008, b.seg(12, 8), { at: [x, y, 0.004], rot: [90, 0, 0], mat: 'body', bev: 0.002 }); b.cyl(0.0155, 0.018, b.seg(12, 8), { at: [x, y, 0.01], rot: [90, 0, 0], mat: i % 2 ? 'btn2' : 'btn1', bev: 0.003 }); } }); }, N);
    plate(I[5], I[6], 'body', 0.03, L => { const W = iw * 0.86, H = L * 0.86; quad(b, W, H, { at: [0, 0, 0.0006], mat: 'screen' }); b.group([0, 0, 0.0012], null, () => picture(b, p.show, W * 0.92, H * 0.92, b.seed)); }, 0.045);
    plate(I[6], I[7], 'body', 0.03, null, N); plate(I[7], I[8], 'marquee', 0.03, L => { if (PS.marks[p.mark]) { PS.mark(b, p.mark, L * 0.72, { at: [0, 0, 0.001], mat: 'ink' }); for (const s of [1, -1]) for (let i = 0; i < 2; i++) quad(b, iw * 0.22, L * 0.12, { at: [s * iw * 0.3, L * (0.14 - i * 0.28), 0.001], mat: 'ink' }); } }, N); plate(I[8], I[9], 'body', 0.03, null, N); plate(I[9], I[10], 'body', 0.03, null, N); plate(I[10], I[11], 'body', 0.03, null, N); plate(I[11], I[0], 'body', 0.03, L => { for (let i = 0; i < 5; i++) quad(b, iw * 0.5, 0.014, { at: [0, -L * 0.3 + i * 0.035, 0.001], mat: 'screen' }); }, N);
  }
});

prop({
  id: 'cctv', name: 'Security camera', cat: 'Electronics', style: { wonk: 0, grad: 0.25, edge: 0.4 },
  params: [R('l', 'Camera length', 0.15, 0.7, 0.01, 0.34, 'm'), R('pan', 'Turn', -80, 80, 5, 25, '°'), R('tilt', 'Tilt', -10, 60, 2, 16, '°'), S('mount', 'Mount', { wall: 'Wall', post: 'Post' }, 'wall'), T('hood', 'Sun hood', true), T('leds', 'Night lights', true)],
  colors: { shell: ['Case', '#e6eaec', 0.5], dark: ['Front', '#23282d', 0.5], metal: ['Bracket', '#98a3ab', 0.4, 0.7], lens: ['Lens', '#24506e', 0.08, 0.3], glow: ['Record light', '#ff4338', 0.3, 0, 2], led: ['Night lights', '#ff8f7a', 0.3, 0, 0.7], cable: ['Cable', '#2c3136', 0.8] },
  make(b, p) {
    const L = p.l, r = L * 0.2, wall = p.mount === 'wall', H = wall ? L * 1.15 : L * 3.2, z0 = wall ? -L * 0.7 : 0, y = H;
    if (wall) { b.box(L * 0.36, L * 0.5, L * 0.07, { at: [0, y - L * 0.42, z0], mat: 'metal', bev: L * 0.016 }); for (const s of [1, -1]) for (const e of [1, -1]) b.stud(L * 0.026, [s * L * 0.12, y - L * 0.42 + e * L * 0.18, z0 + L * 0.035], 'z', { mat: 'dark' }); b.sweep([[0, y - L * 0.42, z0], [0, y - L * 0.42, z0 + L * 0.34], [0, y - L * 0.38, z0 + L * 0.52], [0, y - L * 0.26, z0 + L * 0.66], [0, y - r * 0.6, z0 + L * 0.7]], L * 0.045, b.seg(9, 6), { mat: 'metal' }); }
    else { b.cyl(L * 0.3, L * 0.09, b.seg(16, 8), { at: [0, L * 0.045, 0], mat: 'metal', bev: L * 0.02 }); b.cyl(L * 0.09, H - r, b.seg(12, 7), { at: [0, (H - r) / 2, 0], r2: L * 0.065, mat: 'metal', bev: 0 }); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; b.stud(L * 0.035, [cos(a) * L * 0.22, L * 0.09, sin(a) * L * 0.22], 'y', { mat: 'dark' }); } }
    b.moving('Camera', [0, y - r * 0.7, 0], [p.tilt, p.pan, 0], () => { ball(b, r * 0.42, { mat: 'dark', rings: 5 + b.detail, seg: 10 }); b.group([0, r * 1.15, L * 0.06], null, () => {
      b.box(r * 1.5, r * 1.5, L * 0.86, { mat: 'shell', bev: r * 0.26 }); if (p.hood) b.box(r * 1.9, r * 0.16, L * 1.08, { at: [0, r * 0.88, L * 0.06], mat: 'shell', bev: r * 0.06, tint: -0.5 }); b.box(r * 1.32, r * 1.32, L * 0.05, { at: [0, 0, L * 0.44], mat: 'dark', bev: r * 0.12 }); const z = L * 0.465; b.tube(r * 0.5, r * 0.36, L * 0.07, b.seg(16, 9), { at: [0, 0, z + L * 0.015], rot: [90, 0, 0], mat: 'metal', bev: L * 0.008 }); ball(b, r * 0.4, { at: [0, 0, z - L * 0.005], rot: [90, 0, 0], from: 0, ry: 0.4, mat: 'lens', rings: 3 + b.detail });
      b.decal(circle(r * 0.075, 8), { at: [r * 0.46, r * 0.46, z + 0.0012], mat: 'glow' }); if (p.leds) for (let i = 0; i < 8; i++) { const a = PI * 2 * (i + 0.5) / 8; if (cos(a) > 0.3 && sin(a) > 0.3) continue; b.decal(circle(r * 0.05, 6), { at: [cos(a) * r * 0.575, sin(a) * r * 0.575, z + 0.0012], mat: 'led' }); } b.sweep([[0, -r * 0.1, -L * 0.42], [0, -r * 0.2, -L * 0.52], [0, -r * 0.8, -L * 0.56], [0, -r * 1.3, -L * 0.42], [0, -r * 1.35, -L * 0.18]], r * 0.09, b.seg(7, 5), { mat: 'cable' }); for (const s of [1, -1]) quad(b, L * 0.34, r * 0.14, { at: [s * (r * 0.75 + 0.0012), 0, -L * 0.05], rot: [0, s * 90, 0], mat: 'metal' });
    }); });
    PS.drop(b);
  }
});

prop({
  id: 'speaker', name: 'Speaker', cat: 'Electronics', style: { wonk: 0, grad: 0.3, edge: 0.4 },
  params: [R('h', 'Height', 0.25, 2, 0.05, 1, 'm'), R('w', 'Width', 0.15, 0.9, 0.05, 0.4, 'm'), R('d', 'Depth', 0.15, 0.8, 0.05, 0.36, 'm'), S('type', 'Style', { home: 'Wooden', stage: 'Stage' }, 'stage'), R('drivers', 'Drivers', 1, 4, 1, 2), T('horn', 'Tweeter', true)],
  colors: { shell: ['Case', '#3b4149', 0.7], front: ['Front', '#23272c', 0.8], metal: ['Metal', '#aeb7be', 0.35, 0.8], rubber: ['Rubber ring', '#1f2326', 0.8], cone: ['Cones', '#e8a53a', 0.65], dome: ['Domes', '#3a4047', 0.4], wood: ['Wood case', '#9a5f35', 0.6] },
  make(b, p) {
    const { h, w, d } = p, S1 = p.type === 'stage', z = d / 2; b.box(w, h, d, { at: [0, h / 2 + 0.012, 0], mat: S1 ? 'shell' : 'wood', bev: S1 ? 0.02 : 0.012 }); for (const x of [1, -1]) for (const e of [1, -1]) b.cyl(w * 0.05, 0.016, 8, { at: [x * w * 0.38, 0.008, e * d * 0.38], mat: 'front', bev: 0.003 });
    b.group([0, 0.012, z], null, () => { b.box(w * 0.92, h * 0.95, 0.014, { at: [0, h / 2, 0], mat: 'front', bev: 0.005 }); const n = p.drivers, top = p.horn ? min(w * 0.42, h * 0.24) : 0, H = h * 0.92 - top, r = min(w * 0.37, H / n * 0.42); for (let i = 0; i < n; i++) cone(b, r, { at: [0, h * 0.04 + H / n * (i + 0.5), 0.007] });
      if (p.horn) { const y = h * 0.95 - top / 2; if (S1) { b.box(w * 0.76, top * 0.7, 0.014, { at: [0, y, 0.008], mat: 'metal', bev: 0.004 }); for (const [k, m, dz] of [[1, 'rubber', 0], [0.5, 'dome', 0.0008]]) quad(b, w * 0.64 * k, top * 0.5 * (k < 1 ? 0.7 : 1), { at: [0, y, 0.0162 + dz], mat: m }); } else cone(b, top * 0.32, { at: [0, y, 0.007] }); } });
    if (S1) { const c = min(w, d) * 0.16; for (const x of [1, -1]) for (const e of [1, -1]) for (const y of [0, 1]) b.box(c, c, c, { at: [x * (w / 2 - c / 2 + 0.005), y ? h + 0.012 - c / 2 + 0.005 : 0.012 + c / 2 - 0.005, e * (d / 2 - c / 2 + 0.005)], mat: 'metal', bev: c * 0.2 }); for (const s of [1, -1]) b.group([s * w / 2, h * 0.62, 0], [0, s * 90, 0], () => { b.box(d * 0.5, h * 0.11, 0.012, { at: [0, 0, 0.002], mat: 'front', bev: 0.004 }); b.sweep([[-d * 0.17, 0, 0.004], [-d * 0.16, 0, 0.034], [d * 0.16, 0, 0.034], [d * 0.17, 0, 0.004]], 0.011, b.seg(7, 5), { mat: 'metal' }); }); }
  }
});

prop({
  id: 'battery', name: 'Battery', cat: 'Electronics', style: { wonk: 0, grad: 0.25, edge: 0.4 },
  params: [R('h', 'Height', 0.15, 1.2, 0.05, 0.5, 'm'), R('r', 'Radius', 0.05, 0.4, 0.01, 0.14, 'm'), S('type', 'Style', { cell: 'Classic cell', power: 'Power core' }, 'power'), R('bars', 'Charge', 0, 5, 1, 4), S('mark', 'Symbol', { bolt: 'Bolt', cross: 'Plus', none: 'None' }, 'bolt')],
  colors: { shell: ['Case', '#2f3942', 0.45, 0.3], cap: ['Caps', '#f0a92e', 0.4, 0.4], metal: ['Contacts', '#c4ccd2', 0.28, 0.9], glow: ['Charge', '#66ffa6', 0.3, 0, 1.6], off: ['Empty bars', '#18211f', 0.6], glass: ['Core', '#4fe0c0', 0.2, 0, 1.1], ink: ['Symbol', '#fff3d6', 0.6] },
  make(b, p) {
    const { h, r } = p, seg = b.seg(20, 10);
    if (p.type === 'cell') { b.lathe([[r * 0.94, 0], [r, h * 0.02], [r, h * 0.66], [r, h * 0.9], [r * 0.9, h * 0.93]], seg, { mat: 'shell', smooth: 45, slot: i => i > 1 ? 'cap' : 'shell' }); b.cyl(r * 0.38, h * 0.07, b.seg(12, 8), { at: [0, h * 0.96, 0], mat: 'metal', bev: h * 0.01 }); b.cyl(r * 0.8, h * 0.012, seg, { at: [0, h * 0.933, 0], mat: 'metal', bev: 0 }); }
    else { for (const y of [h * 0.09, h * 0.85]) b.cyl(r, h * 0.18, 8, { at: [0, y, 0], phase: 22.5, mat: 'shell', bev: r * 0.1, smooth: 30 }); for (const y of [h * 0.185, h * 0.755]) b.cyl(r * 0.92, h * 0.03, 8, { at: [0, y, 0], phase: 22.5, mat: 'cap', bev: r * 0.03, smooth: 30 }); b.cyl(r * 0.66, h * 0.56, seg, { at: [0, h * 0.47, 0], mat: 'glass', bev: 0 }); for (let i = 0; i < 4; i++) { const a = PI / 4 + PI / 2 * i; b.box(r * 0.2, h * 0.6, r * 0.2, { at: [sin(a) * r * 0.78, h * 0.47, cos(a) * r * 0.78], rot: [0, a * 180 / PI, 0], mat: 'shell', bev: r * 0.04 }); } b.cyl(r * 0.45, h * 0.06, 8, { at: [0, h * 0.965, 0], phase: 22.5, mat: 'metal', bev: r * 0.05, smooth: 30 }); }
    const n = 5, pw = r * 0.62, ph = h * 0.46, z = r * (p.type === 'cell' ? 0.985 : 0.92); b.box(pw, ph, r * 0.24, { at: [0, h * 0.42, z - r * 0.06], mat: 'shell', bev: r * 0.05 }); for (let i = 0; i < n; i++) b.box(pw * 0.72, ph / n * 0.62, r * 0.05, { at: [0, h * 0.42 - ph * 0.45 + ph * 0.9 * (i + 0.5) / n, z + r * 0.06], mat: i < p.bars ? 'glow' : 'off', bev: r * 0.015 });
    if (PS.marks[p.mark]) b.group([0, 0, 0], [0, 180, 0], () => { const s = r * 0.8; b.box(s, s, r * 0.26, { at: [0, h * 0.47, z - r * 0.07], mat: 'cap', bev: r * 0.05 }); PS.mark(b, p.mark, s * 0.74, { at: [0, h * 0.47, z + r * 0.06 + 0.0014], mat: 'ink' }); });
  }
});
})();
