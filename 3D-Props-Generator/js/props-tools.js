/* Tools: hammer, axe, pickaxe, shovel, wrench, screwdriver, hand saw, power drill, toolbox, bucket,
 * crowbar, knife, anvil, scissors, pliers, pipe wrench, ladder */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, POSE, pose, ball, sheet } = PS;
const { min, max, sin, cos, PI, round, abs, hypot, pow } = Math;

/* Shows a ladder control only for one ladder type. */
const on = (kind, param) => Object.assign(param, { when: p => p.kind === kind });
/* Folding ladder: a front frame with flat steps and a hinged back frame. */
const stepLadder = (b, p) => {
  const M = p.type === 'metal', a = p.spread / 2, ca = cos(a * PI / 180), H = p.h - (p.tray ? 0.03 : 0), L = H / ca, w0 = p.w * 0.72, w1 = p.w * 1.12, n = max(1, Math.floor((p.h - 0.12) / p.gap)), rail = M ? 0.03 : 0.036, rd = M ? 0.065 : 0.07, m = M ? 'metal' : 'wood', half = y => lerp(w0, w1, y / L) / 2; // y runs down from the hinge
  const frame = (steps, sgn) => {
    const g = Math.atan2((w1 - w0) / 2, L) * 180 / PI, R0 = L / cos(g * PI / 180) - 0.012; for (const s of [1, -1]) b.group([s * half(0), 0, 0], [0, 0, s * g], () => { if (M) b.box(rail, R0, rd, { at: [0, -R0 / 2, 0], mat: m, bev: 0.008 }); else b.plank(R0, rd, rail, { at: [0, -R0 / 2, 0], rot: [90, 0, 90], mat: m, both: true, bev: 0.009, wonk: 0.2 }); b.box(rail * 1.5, 0.05, rd * 1.25, { at: [0, -R0 + 0.016, 0], mat: 'foot', bev: 0.01 }); });
    for (let i = 0; i < n; i++) { const v = p.gap * (i + 1), y = (p.h - v) / ca; if (y < 0.07 || y > L - 0.05) continue; const W = half(y) * 2 - rail * 0.6, f = b.fork(); b.group([0, -(y - (p.h - H) / ca), 0], [sgn * a, 0, 0], () => { if (steps) { b.box(W, 0.028, 0.105, { at: [0, 0, sgn * -0.004], mat: 'rung', tint: f.sym(0.8), bev: 0.007 }); if (b.detail && M) for (const z of [-0.03, 0, 0.03]) PS.quad(b, W * 0.84, 0.006, { at: [0, 0.0148, z + sgn * -0.004], rot: [-90, 0, 0], mat: 'foot' }); if (b.detail) for (const s of [1, -1]) b.box(0.014, 0.05, 0.05, { at: [s * (W / 2 - 0.012), -0.034, 0], mat: 'metal', bev: 0 }); } else if (i % 2 === 0) b.box(W, 0.045, 0.022, { mat: m, bev: 0.006 }); }); }
  };
  b.group([0, H, 0.014], [-a, 0, 0], () => frame(true, 1)); b.moving('BackFrame', [0, H, -0.014], [a, 0, 0], () => { frame(p.both, -1); });
  for (const s of [1, -1]) { b.cyl(0.022, 0.03, b.seg(12, 8), { at: [s * (w0 / 2 + 0.018), H - 0.012, 0], rot: [0, 0, 90], mat: 'metal', bev: 0.005 }); if (p.spread > 6) { const y = H * 0.52, z = (H - y) * Math.tan(a * PI / 180), x = s * (half((H - y) / ca) + rail * 0.75); b.box(0.008, 0.024, z * 2 + 0.05, { at: [x, y, 0], mat: 'metal', bev: 0 }); b.cyl(0.014, 0.014, 8, { at: [x, y, 0], rot: [0, 0, 90], mat: 'metal', bev: 0.002 }); } }
  if (p.tray) b.box(w0 + 0.09, 0.045, 0.2, { at: [0, p.h - 0.0225, 0], mat: 'cap', bev: 0.012 }); else b.box(w0 - 0.01, 0.05, 0.05, { at: [0, H - 0.03, 0], mat: 'cap', bev: 0.01 });
  PS.drop(b);
};
prop({
  id: 'ladder', name: 'Ladder', cat: 'Tools', style: { wonk: 0.5, wear: 0.4 },
  params: [S('kind', 'Type', { standard: 'Standard', step: 'Step ladder' }, 'standard'), R('h', 'Height', 0.6, 5, 0.1, 2.4, 'm'), R('w', 'Width', 0.3, 0.9, 0.05, 0.5, 'm'), R('gap', 'Step spacing', 0.18, 0.5, 0.02, 0.3, 'm'), S('type', 'Material', { wood: 'Wood', metal: 'Metal' }, 'wood'),
    on('step', R('spread', 'Opened', 0, 50, 1, 34, '°')), on('step', T('tray', 'Top step', true)), on('step', T('both', 'Steps on both sides', false)),
    on('standard', R('missing', 'Missing rungs', 0, 3, 1, 0)), on('standard', R('lean', 'Lean', 0, 35, 1, 12, '°')), on('standard', T('ties', 'Rope ties', true))],
  colors: { wood: ['Rails', '#a8713d', 0.9], rung: ['Rungs', '#cf9c60', 0.9], woodDark: ['Grain', '#54331a', 0.95], metal: ['Metal', '#99a1a8', 0.4, 0.8], rope: ['Rope and rubber feet', '#dfc897', 0.95], cap: ['Top step', '#d8472f', 0.6], foot: ['Step ladder feet', '#2d3237', 0.85] },
  make(b, p) {
    if (p.kind === 'step') { stepLadder(b, p); return; }
    const { h, w } = p, M = p.type === 'metal', q = b.fork(), n = max(2, Math.floor((h - 0.2) / p.gap)), gone = new Set(); for (let i = 0; i < p.missing; i++) gone.add(q.int(1, n - 1)); const L = h, o = (h - (n - 1) * p.gap) / 2;
    b.group([0, 0, 0], [-p.lean, 0, 0], () => {
      for (const s of [1, -1]) if (M) { b.box(0.035, L, 0.07, { at: [s * w / 2, L / 2, 0], mat: 'metal', bev: 0.009 }); b.box(0.055, 0.05, 0.09, { at: [s * w / 2, 0.025, 0], mat: 'rope', bev: 0.012 }); } else b.plank(L, 0.07, 0.055, { at: [s * w / 2, L / 2, 0], rot: [0, 0, 90], both: true, bev: 0.013 });
      for (let i = 0; i < n; i++) { const y = o + i * p.gap, f = b.fork(), k = b.wonk; if (gone.has(i)) { if (!M) for (const s of [1, -1]) b.lathe([[0.022, 0], [0.021, 0.05], [0.008, 0.085]], b.seg(8, 6), { at: [s * w / 2, y, 0], rot: [0, 0, s * 90], mat: 'rung', caps: 'top', smooth: 40 }); continue; }
        if (M) b.cyl(0.018, w, b.seg(8, 6), { at: [0, y, 0], rot: [0, 0, 90], mat: 'metal', bev: 0, tint: 0.5 }); else { b.cyl(0.024 * (1 + f.sym(0.12) * k), w + 0.13, b.seg(8, 6), { at: [0, y, 0], rot: [0, f.sym(2) * k, 90 + f.sym(2.5) * k], mat: 'rung', tint: f.sym(1), bev: 0.006 }); if (p.ties && b.detail) for (const s of [1, -1]) for (const e of [1, -1]) b.ring(0.047, 0.0085, 8, 4, { at: [s * w / 2, y, 0], rot: [0, 0, e * 42], mat: 'rope', smooth: 80, scale: [1.05, 1, 0.9] }); } }
    }); PS.drop(b);
  }
});

const HANDLE = { wood: ['Handle', '#c08347', 0.85], grip: ['Grip', '#c4392f', 0.8] };

/* Oval wooden handle from y = 0 to l, with a swollen end and an optional rubber or cord grip. */
const handle = (b, l, r, o) => {
  o = o || {}; const n = b.detail === 0 ? 4 : 8, bow = o.bow || 0, at = t => [sin(t * PI * 1.1) * bow * l, l * t, 0], P = []; for (let i = 0; i <= n; i++) P.push(at(i / n));
  b.sweep(P, t => r * (1 + 0.32 * pow(1 - t, 6) - 0.12 * sin(t * PI)), b.seg(8, 6), { mat: 'wood', wide: 0.78, up: [1, 0, 0] });
  if (o.grip) {
    const A = []; for (let i = 0; i <= 5; i++) A.push(at(lerp(0.03, 0.36, i / 5))); b.sweep(A, r * 1.26, b.seg(8, 6), { mat: 'grip', wide: 0.8, up: [1, 0, 0] });
    if (b.detail) for (let i = 0; i < 4; i++) { const t = lerp(0.08, 0.31, i / 3), c = at(t); b.sweep([[c[0], c[1] - r * 0.22, 0], [c[0], c[1] + r * 0.22, 0]], r * 1.42, b.seg(8, 6), { mat: 'grip', wide: 0.8, up: [1, 0, 0], tint: -1 }); }
  }
  return at;
};

prop({
  id: 'hammer', name: 'Hammer', cat: 'Tools', style: { wonk: 0.1, grad: 0.3, edge: 0.5 },
  params: [R('l', 'Length', 0.2, 1.2, 0.02, 0.36, 'm'), S('type', 'Head', { claw: 'Claw', sledge: 'Sledge', mallet: 'Wooden mallet' }, 'claw'), R('head', 'Head size', 0.6, 2, 0.05, 1.2), T('grip', 'Grip', true), POSE],
  colors: Object.assign({}, HANDLE, { steel: ['Head', '#7f8a94', 0.35, 0.8], face: ['Striking faces', '#c4ccd2', 0.28, 0.85], band: ['Bands', '#59616a', 0.4, 0.8], block: ['Mallet block', '#d9a566', 0.85] }),
  make(b, p) {
    const { l } = p, s = l * 0.13 * p.head, r = l * 0.042;
    pose(b, p, () => {
      handle(b, l * 0.97, r, { grip: p.grip }); const y = l * 0.97 - s * 0.35;
      b.group([0, y, 0], null, () => {
        const X = (rad, len, x, m, o) => b.cyl(rad, len, b.seg((o && o.n) || 12, 8), Object.assign({ at: [x, 0, 0], rot: [0, 0, -90], mat: m }, o));
        if (p.type === 'claw') {
          b.box(s * 0.95, s * 0.86, s * 0.72, { mat: 'steel', bev: s * 0.12 }); X(s * 0.3, s * 0.5, s * 0.66, 'steel', { bev: 0 }); X(s * 0.44, s * 0.46, s * 1.05, 'steel', { bev: s * 0.08 }); X(s * 0.36, s * 0.05, s * 1.29, 'face', { bev: s * 0.02 });
          for (const z of [1, -1]) sheet(b, 4 + b.detail * 2, 1, (u, v, f) => { const a = u * 1.15, R0 = s * 1.75, th = s * lerp(0.62, 0.05, pow(u, 0.8)), x = -s * 0.42 - sin(a) * R0 * 0.8, y0 = -(1 - cos(a)) * R0 + s * 0.02, k = (v - 0.5) * th / hypot(sin(a), 0.8 * cos(a)); return [x - k * sin(a), y0 + k * 0.8 * cos(a), z * s * lerp(0.17, 0.3, u) + f * s * lerp(0.15, 0.1, u)]; }, { mat: 'steel', slot: i => i >= 3 + b.detail * 2 ? 'face' : 'steel', smooth: 40 }).F.forEach(f => f.v.reverse());
        } else if (p.type === 'sledge') {
          b.box(s * 1.5, s * 1.02, s * 1.02, { mat: 'steel', bev: s * 0.2 }); for (const k of [1, -1]) { b.box(s * 0.62, s * 1.16, s * 1.16, { at: [k * s * 0.9, 0, 0], mat: 'steel', bev: s * 0.24 }); X(s * 0.42, s * 0.06, k * s * 1.21, 'face', { bev: s * 0.025, n: 14 }); }
        } else {
          X(s * 0.72, s * 2.3, 0, 'block', { bev: s * 0.12, n: 16 }); for (const k of [1, -1]) { b.tube(s * 0.79, s * 0.68, s * 0.24, b.seg(16, 8), { at: [k * s * 0.8, 0, 0], rot: [0, 0, 90], mat: 'band', bev: s * 0.05 }); }
        }
        b.box(s * 0.36, s * 0.16, s * 0.4, { at: [0, s * 0.5 + (p.type === 'mallet' ? s * 0.2 : p.type === 'sledge' ? s * 0.06 : 0), 0], mat: 'wood', bev: s * 0.05 });
      });
    });
  }
});

prop({
  id: 'axe', name: 'Axe', cat: 'Tools', style: { wonk: 0.1, grad: 0.3, edge: 0.4 },
  params: [R('l', 'Length', 0.3, 1.6, 0.05, 0.7, 'm'), R('head', 'Head size', 0.5, 2, 0.05, 1.1), R('curve', 'Edge curve', 0, 1, 0.05, 0.55), T('twin', 'Double blade', false), R('bow', 'Handle bend', 0, 1, 0.05, 0.5), T('grip', 'Grip', true), POSE],
  colors: Object.assign({}, HANDLE, { steel: ['Head', '#6f7a85', 0.4, 0.75], edge: ['Sharp edge', '#dbe2e6', 0.22, 0.9], paint: ['Painted part', '#c4392f', 0.5, 0.2] }),
  make(b, p) {
    const { l } = p, s = l * 0.15 * p.head, r = l * 0.026;
    pose(b, p, () => {
      const at = handle(b, l, r, { grip: p.grip, bow: p.bow * 0.045 }), c = at(0.89);
      b.group([c[0], c[1], 0], null, () => {
        b.box(s * 0.62, s * 0.78, s * 0.44, { mat: 'paint', bev: s * 0.09 });
        const blade = k => sheet(b, 4, 4 + b.detail * 2, (u, v, f) => { const w = [0, 0.42, 0.8, 0.93, 1][round(u * 4)], q = v * 2 - 1, h = lerp(0.36, 1.02, pow(w, 1.5)), bulge = (1 - q * q) * p.curve * 0.42 * w, th = [0.2, 0.15, 0.085, 0.05, 0.004][round(u * 4)]; return [k * s * (0.22 + w * 1.15 + bulge), s * (q * h - 0.12 * w), k * f * s * th]; }, { mat: 'steel', slot: i => i >= 2 ? 'edge' : i === 0 ? 'paint' : 'steel', smooth: 30 });
        blade(1); if (p.twin) blade(-1); else b.box(s * 0.4, s * 0.58, s * 0.4, { at: [-s * 0.42, 0, 0], mat: 'steel', bev: s * 0.07 });
      });
    });
  }
});

prop({
  id: 'pickaxe', name: 'Pickaxe', cat: 'Tools', style: { wonk: 0.1, grad: 0.3 },
  params: [R('l', 'Length', 0.4, 1.6, 0.05, 0.9, 'm'), R('w', 'Head width', 0.4, 1.4, 0.05, 0.85), R('curve', 'Head curve', 0, 1, 0.05, 0.5), S('type', 'Second end', { point: 'Point', chisel: 'Chisel' }, 'point'), T('grip', 'Grip', true), POSE],
  colors: Object.assign({}, HANDLE, { steel: ['Head', '#75808b', 0.4, 0.8], edge: ['Tips', '#d3dade', 0.25, 0.9], band: ['Collar', '#4c545d', 0.45, 0.8] }),
  make(b, p) {
    const { l } = p, W = l * p.w / 2, r = l * 0.026, t = l * 0.045;
    pose(b, p, () => {
      handle(b, l, r, { grip: p.grip });
      b.group([0, l * 0.93, 0], null, () => {
        b.box(t * 2.2, t * 2.1, t * 2, { mat: 'steel', bev: t * 0.35 }); b.box(t * 1.7, t * 0.6, t * 1.6, { at: [0, -t * 1.2, 0], mat: 'band', bev: t * 0.14 });
        for (const k of [1, -1]) { const flat = k < 0 && p.type === 'chisel', n = 6 + b.detail * 2; sheet(b, n, 1, (u, v, f) => { const x = t * 0.8 + u * (W - t * 0.8), y = -pow(u, 1.8) * W * 0.55 * p.curve + t * 0.1, h = t * (flat ? lerp(1.5, 0.12, pow(u, 1.3)) : lerp(1.5, 0.1, pow(u, 1.2))), z = t * (flat ? lerp(0.62, 1, u) : lerp(0.68, 0.06, pow(u, 1.4))); return [k * x, y + (v - 0.5) * h, k * f * z]; }, { mat: 'steel', slot: i => i >= n - 2 ? 'edge' : 'steel', smooth: 40 }); }
      });
    });
  }
});

prop({
  id: 'shovel', name: 'Shovel', cat: 'Tools', style: { wonk: 0.1, grad: 0.35 },
  params: [R('l', 'Length', 0.5, 1.8, 0.05, 1.1, 'm'), R('w', 'Blade width', 0.12, 0.4, 0.01, 0.24, 'm'), R('h', 'Blade height', 0.15, 0.5, 0.01, 0.32, 'm'), S('tip', 'Blade', { point: 'Pointed', flat: 'Flat' }, 'point'), S('top', 'Handle end', { d: 'D-grip', t: 'T-grip', plain: 'Plain' }, 'd'), R('dish', 'Dish', 0, 1, 0.05, 0.5), POSE],
  colors: { wood: ['Shaft', '#c08347', 0.85], steel: ['Blade', '#74808b', 0.4, 0.75], edge: ['Worn edge', '#cbd3d8', 0.28, 0.85], grip: ['Grip', '#c4392f', 0.7] },
  make(b, p) {
    const { l, w, h } = p, r = 0.017 + l * 0.003;
    pose(b, p, () => {
      const y0 = h * 0.86; b.cyl(r, l - y0, b.seg(9, 6), { at: [0, (l + y0) / 2, 0], mat: 'wood', bev: 0 });
      b.lathe([[r * 0.9, y0 - h * 0.16], [r * 1.75, y0 + 0.01], [r * 1.4, y0 + h * 0.34], [r * 1.05, y0 + h * 0.36]], b.seg(9, 6), { mat: 'steel', smooth: 50 });
// Columns run from the cutting edge to the shoulder, so the point stays a clean corner with no pinched faces.
      const nx = 6 + b.detail * 4, ny = 4 + b.detail * 2, pt = p.tip === 'point', low = q => pt ? h * 0.46 * (0.25 * abs(q) + 0.75 * pow(abs(q), 1.9)) : h * 0.02 * q * q;
      sheet(b, nx, ny, (u, v, f) => { const q = sin((u - 0.5) * PI), row = v < 0.5 / ny ? 0 : v < 1.5 / ny ? 0.07 : lerp(0.07, 1, (v * ny - 1) / (ny - 1)), y = lerp(low(q), h, row), t = y / h, W = w / 2 * (pt ? 1 - 0.07 * pow(t, 3) : lerp(0.94, 1, t)), thin = row === 0 ? 0.0012 : 0.004; return [q * W, y, -(1 - q * q) * w * 0.24 * p.dish * min(1, t * 2.2 + 0.12) + h * 0.07 * pow(1 - t, 2) * p.dish + f * thin]; }, { mat: 'steel', slot: (i, j) => j === 0 ? 'edge' : 'steel', smooth: 60 });
      for (const s of [1, -1]) b.box(w * 0.4, 0.012, 0.03, { at: [s * w * 0.27, h + 0.002, -0.002], mat: 'steel', bev: 0.004 });
      if (p.top === 'd') { b.sweep([[0, l - 0.02, 0], [-0.02, l + 0.02, 0], [-0.062, l + 0.06, 0], [-0.062, l + 0.115, 0]], 0.013, b.seg(8, 5), { mat: 'grip' }); b.sweep([[0, l - 0.02, 0], [0.02, l + 0.02, 0], [0.062, l + 0.06, 0], [0.062, l + 0.115, 0]], 0.013, b.seg(8, 5), { mat: 'grip' }); b.cyl(0.017, 0.15, b.seg(9, 6), { at: [0, l + 0.115, 0], rot: [0, 0, 90], mat: 'wood', bev: 0.004 }); b.cyl(r * 1.4, 0.06, b.seg(9, 6), { at: [0, l - 0.02, 0], mat: 'grip', bev: 0.005 }); }
      if (p.top === 't') { b.cyl(0.02, 0.18, b.seg(9, 6), { at: [0, l + 0.01, 0], rot: [0, 0, 90], mat: 'grip', bev: 0.006 }); b.cyl(r * 1.3, 0.06, b.seg(9, 6), { at: [0, l - 0.03, 0], mat: 'grip', bev: 0.005 }); }
      if (p.top === 'plain') ball(b, r * 1.15, { at: [0, l, 0], from: -30, rings: 3 + b.detail, seg: 9, mat: 'wood' });
    });
  }
});

/* Outline of an open jaw: disc of radius R with a slot of half-width s, opening along +y. */
const jaw = (R, s, n) => { const a0 = Math.asin(min(0.95, s / R)), o = []; for (let i = 0; i <= n; i++) { const a = PI / 2 + a0 + (PI * 2 - a0 * 2) * i / n; o.push([cos(a) * R, sin(a) * R]); } o.push([s, -s * 0.2], [s * 0.5, -s * 0.85], [-s * 0.5, -s * 0.85], [-s, -s * 0.2]); return o; };
prop({
  id: 'wrench', name: 'Wrench', cat: 'Tools', style: { wonk: 0, grad: 0.25, edge: 0.6 },
  params: [R('l', 'Length', 0.12, 1, 0.02, 0.32, 'm'), S('type', 'Type', { combo: 'Open and ring', open: 'Two open ends', adjust: 'Adjustable' }, 'combo'), R('w', 'Head size', 0.6, 1.6, 0.05, 1), T('grip', 'Rubber grip', false), POSE],
  colors: { steel: ['Steel', '#aeb7be', 0.28, 0.85], dark: ['Shaft inlay', '#7d8790', 0.4, 0.8], grip: ['Grip', '#d8472f', 0.75] },
  make(b, p) {
    const { l } = p, R0 = l * 0.105 * p.w, t = l * 0.055, sw = l * 0.075, n = [7, 11, 18][b.detail];
    pose(b, p, () => {
      const y0 = p.type === 'adjust' ? sw : R0 * 1.42, y1 = l - R0 * 1.5; b.box(sw, y1 - y0, t * 0.8, { at: [0, (y0 + y1) / 2, 0], mat: 'steel', bev: t * 0.24 }); if (!p.grip) for (const s of [0, 180]) b.group([0, 0, 0], [0, s, 0], () => b.extrude(PS.rrect(sw * 0.5, (y1 - y0) * 0.66, sw * 0.22, 1 + b.detail), t * 0.14, { at: [0, (y0 + y1) / 2, t * 0.42], mat: 'dark', bev: t * 0.04, back: false }));
      const open = (y, a, k) => b.group([0, y, 0], [0, 0, a], () => b.extrude(jaw(R0 * k, R0 * 0.46 * k, n), t, { mat: 'steel', bev: t * 0.2, smooth: 40 }));
      if (p.type === 'adjust') { open(l - R0, 0, 1.02); b.box(R0 * 0.62, R0 * 1.35, t * 0.9, { at: [R0 * 0.94, l - R0 * 0.62, 0], rot: [0, 0, -6], mat: 'dark', bev: t * 0.2 }); b.cyl(R0 * 0.26, R0 * 0.5, b.seg(10, 7), { at: [R0 * 0.35, l - R0 * 2.05, 0], rot: [0, 0, 90], mat: 'dark', bev: t * 0.12 }); b.tube(sw * 0.62, sw * 0.32, t * 0.8, n, { at: [0, sw * 0.6, 0], rot: [90, 0, 0], mat: 'steel' }); }
      else { open(l - R0, -15, 1); if (p.type === 'open') open(R0 * 0.9, 165, 0.9); else b.tube(R0 * 0.86, R0 * 0.5, t * 1.15, n + 1, { at: [0, R0 * 0.86, 0], rot: [90, 0, 0], mat: 'steel', bev: t * 0.2 }); }
      if (p.grip) { b.box(sw * 1.3, (y1 - y0) * 0.6, t * 1.35, { at: [0, lerp(y0, y1, 0.42), 0], mat: 'grip', bev: t * 0.35 }); if (b.detail) for (let i = 0; i < 5; i++) b.box(sw * 1.4, l * 0.012, t * 1.5, { at: [0, lerp(y0, y1, 0.22 + i * 0.1), 0], mat: 'grip', bev: t * 0.1, tint: -1 }); }
    });
  }
});

prop({
  id: 'screwdriver', name: 'Screwdriver', cat: 'Tools', style: { wonk: 0, grad: 0.25, edge: 0.4 },
  params: [R('l', 'Length', 0.12, 0.8, 0.02, 0.28, 'm'), R('hl', 'Handle share', 0.25, 0.6, 0.01, 0.42), R('r', 'Handle thickness', 0.6, 1.6, 0.05, 1), S('tip', 'Tip', { flat: 'Flat', cross: 'Cross' }, 'flat'), R('flutes', 'Grooves', 0, 10, 1, 6), POSE],
  colors: { grip: ['Handle', '#e0502f', 0.45], band: ['Handle band', '#2b3036', 0.6], steel: ['Shaft', '#c1c9cf', 0.25, 0.9], tip: ['Tip', '#6c757d', 0.4, 0.8] },
  make(b, p) {
    const { l } = p, H = l * p.hl, r = l * 0.058 * p.r, sr = l * 0.018, n = p.flutes, seg = n ? n * max(b.detail ? 4 : 2, Math.ceil(8 / n)) : b.seg(12, 8);
    pose(b, p, () => { // tip at the bottom
      const y = l - H, P = [[0.5, 0], [0.62, 0.03], [0.6, 0.12], [0.86, 0.22], [1, 0.4], [1, 0.75], [0.92, 0.88], [0.7, 0.97], [0.3, 1]];
      b.lathe(P.map(v => [v[0] * r, y + v[1] * H]), seg, { mat: 'grip', smooth: n ? 42 : 60, rFn: (t, Y, R0, i, j) => R0 * (n && i > 2 && i < 7 ? 1 - 0.13 * (0.5 + 0.5 * cos(t * n)) : 1), slot: i => i === 1 ? 'band' : 'grip', tint: 0 });
      b.cyl(sr, y - l * 0.03, b.seg(8, 6), { at: [0, (y + l * 0.05) / 2, 0], mat: 'steel', bev: 0 });
      if (p.tip === 'flat') sheet(b, 1, 3, (u, v, f) => [(u - 0.5) * 2 * sr * lerp(1.15, 1, v) * (v < 0.99 ? 1.25 : 1), v * l * 0.085, f * sr * lerp(0.2, 0.92, pow(v, 0.8))], { mat: 'tip', smooth: 40 }); else { b.lathe([[sr * 0.28, 0], [sr * 0.95, l * 0.04], [sr * 1.06, l * 0.045], [sr * 1.06, l * 0.085]], 8, { mat: 'tip', smooth: 40, rFn: (t, Y, R0, i, j) => R0 * (i < 2 && j % 2 ? 0.55 : 1) }); }
    });
  }
});

prop({
  id: 'handsaw', name: 'Hand saw', cat: 'Tools', style: { wonk: 0.1, grad: 0.3 },
  params: [R('l', 'Length', 0.25, 1.2, 0.05, 0.6, 'm'), R('h', 'Blade height', 0.1, 0.4, 0.01, 0.22), R('teeth', 'Teeth', 8, 48, 1, 26), R('taper', 'Blade taper', 0, 0.8, 0.05, 0.5), POSE],
  colors: { steel: ['Blade', '#c3cbd1', 0.25, 0.85], spine: ['Spine', '#7b858e', 0.4, 0.8], wood: ['Handle', '#b8713a', 0.8], brass: ['Screws', '#e3b648', 0.35, 0.8] },
  make(b, p) {
    const { l } = p, H = l * p.h, x0 = -l * 0.28, x1 = l * 0.72, h1 = H * (1 - p.taper), n = round(p.teeth * [0.5, 1, 1][b.detail]);
    const all = () => { // blade along x, teeth down
      const o = [[x1, h1 * 0.16], [x1, h1 * 0.92], [x1 - h1 * 0.1, h1], [x0, H]]; for (let i = 0; i < n; i++) { const a = lerp(x0, x1, i / n), c = lerp(x0, x1, (i + 0.85) / n); if (i) o.push([a, H * 0.035]); else o.push([a, 0.035 * H]); o.push([c, -H * 0.045]); }
      b.extrude(o, l * 0.007, { mat: 'steel', bev: 0, smooth: 20 }); const a = Math.atan2(h1 - H, x1 - x0) * 180 / PI; b.box(hypot(x1 - x0, H - h1) * 0.93, H * 0.09, l * 0.016, { at: [(x0 + x1) / 2, (H + h1) / 2, 0], rot: [0, 0, a], mat: 'spine', bev: l * 0.003 });
      const t = l * 0.045; b.extrude([[x0 - H * 0.25, -H * 0.02], [x0 + H * 0.5, H * 0.12], [x0 + H * 0.62, H * 0.42], [x0 + H * 0.36, H * 1.04], [x0 - H * 0.16, H * 1.08], [x0 - H * 0.02, H * 0.72], [x0 - H * 0.04, H * 0.3]], t, { mat: 'wood', bev: t * 0.24 });
      b.sweep([[x0 - H * 0.02, H * 0.98, 0], [x0 - H * 0.42, H * 1.02, 0], [x0 - H * 0.66, H * 0.78, 0], [x0 - H * 0.62, H * 0.42, 0], [x0 - H * 0.52, H * 0.1, 0], [x0 - H * 0.12, H * 0.08, 0]], t * 0.62, b.seg(8, 6), { mat: 'wood', wide: 0.9, up: [0, 0, 1] });
      for (const [u, v] of [[0.1, 0.8], [0.3, 0.5], [0.2, 0.22]]) for (const s of ['z', '-z']) b.stud(H * 0.055, [x0 + H * u, H * v, (s === 'z' ? 1 : -1) * t / 2], s, { mat: 'brass' });
    };
    if (p.pose === 'lie') b.group([0, 0, 0], [-90, 0, 0], all); else b.group([0, 0, 0], [0, 0, 90], all); PS.drop(b);
  }
});

prop({
  id: 'drill', name: 'Power drill', cat: 'Tools', style: { wonk: 0, grad: 0.3, edge: 0.5 },
  params: [R('s', 'Size', 0.6, 2.5, 0.1, 1), R('bit', 'Bit length', 0, 2, 0.1, 1), R('thick', 'Bit thickness', 0.5, 2.5, 0.1, 1.2), T('side', 'Side handle', false), T('light', 'Work light', true), POSE],
  colors: { shell: ['Shell', '#f0b429', 0.5], grip: ['Rubber', '#2e3338', 0.85], steel: ['Chuck and bit', '#aab3ba', 0.3, 0.85], red: ['Trigger', '#d8402f', 0.5], glow: ['Light', '#fff3c0', 0.3, 0, 1.4], hole: ['Vents', '#1c1f22', 1] },
  make(b, p) {
    const k = p.s * 0.1, all = () => { // barrel along x, chuck at +x
      const Y = k * 1.95; b.box(k * 0.86, k * 0.46, k * 0.96, { at: [-k * 0.06, k * 0.23, 0], mat: 'grip', bev: k * 0.08 }); b.box(k * 0.8, k * 0.22, k * 0.8, { at: [-k * 0.02, k * 0.52, 0], mat: 'shell', bev: k * 0.06 });
      b.box(k * 0.52, k * 1.25, k * 0.44, { at: [-k * 0.1, k * 1.1, 0], rot: [0, 0, 9], mat: 'grip', bev: k * 0.13 }); b.box(k * 0.17, k * 0.34, k * 0.18, { at: [k * 0.2, k * 1.36, 0], rot: [0, 0, 6], mat: 'red', bev: k * 0.05 });
      const X = (r, h, x, m, o) => b.cyl(r, h, b.seg(14, 8), Object.assign({ at: [x, Y, 0], rot: [0, 0, -90], mat: m }, o)); X(k * 0.45, k * 1.35, -k * 0.22, 'shell', { bev: k * 0.1 }); X(k * 0.47, k * 0.24, -k * 0.6, 'grip', { bev: k * 0.05 }); X(k * 0.41, k * 0.3, k * 0.56, 'grip', { bev: k * 0.05 }); X(k * 0.34, k * 0.34, k * 0.84, 'steel', { r2: k * 0.25, bev: k * 0.05 }); X(k * 0.2, k * 0.14, k * 1.05, 'steel', { r2: k * 0.12, bev: k * 0.02 });
      for (const s of [0, 180]) b.group([0, Y, 0], [0, s, 0], () => { for (let i = 0; i < 3; i++) PS.quad(b, k * 0.07, k * 0.3, { at: [(s ? 1 : -1) * k * 0.28 + (i - 1) * k * 0.13, 0, k * 0.452], rot: [0, 0, 15], mat: 'hole' }); });
      if (p.bit > 0) { const L = k * 0.95 * p.bit, r = k * 0.05 * p.thick, n = 5 + b.detail * 5; b.group([k * 1.1, Y, 0], [0, 0, -90], () => { b.lathe([[r, 0], [r, L * 0.18]], 8, { mat: 'steel', caps: 'bottom' }); const N = 4, V = [], F = []; for (let i = 0; i <= n; i++) for (let j = 0; j < N; j++) { const a = i / n * PI * 3.2 + PI * 2 * j / N, R0 = (j % 2 ? 0.42 : 1.12) * r; V.push([sin(a) * R0, L * 0.18 + L * 0.72 * i / n, cos(a) * R0]); } V.push([0, L, 0]); for (let i = 0; i < n; i++) for (let j = 0; j < N; j++) { const a = i * N + j, c = i * N + (j + 1) % N; F.push({ v: [a, c, c + N, a + N] }); } for (let j = 0; j < N; j++) F.push({ v: [n * N + j, n * N + (j + 1) % N, V.length - 1] }); b.push(V, F, { mat: 'steel', smooth: 40 }); }); }
      if (p.side) b.group([k * 0.55, Y, 0], [90, 0, 0], () => { b.cyl(k * 0.12, k * 0.5, 8, { at: [0, k * 0.55, 0], mat: 'steel', bev: 0 }); b.cyl(k * 0.17, k * 0.8, b.seg(10, 7), { at: [0, k * 1.1, 0], mat: 'grip', bev: k * 0.05 }); }); if (p.light) b.box(k * 0.1, k * 0.13, k * 0.24, { at: [k * 0.37, k * 0.6, 0], mat: 'glow', bev: k * 0.025 });
    };
    if (p.pose === 'lie') b.group([0, 0, 0], [-90, 0, 0], all); else all(); PS.drop(b);
  }
});

prop({
  id: 'toolbox', name: 'Toolbox', cat: 'Tools', style: { wonk: 0.1, grad: 0.35, edge: 0.45 },
  params: [R('w', 'Width', 0.25, 1, 0.05, 0.5, 'm'), R('h', 'Height', 0.12, 0.5, 0.02, 0.2, 'm'), R('d', 'Depth', 0.12, 0.5, 0.02, 0.22, 'm'), R('open', 'Lid open', 0, 110, 5, 0, '°'), T('tools', 'Tools inside', true), S('mark', 'Mark', { none: 'None', bolt: 'Bolt', star: 'Star', cross: 'Plus' }, 'none')],
  colors: { body: ['Box', '#cf3d2e', 0.45, 0.3], lid: ['Lid', '#b93325', 0.45, 0.3], metal: ['Latches', '#c5ccd1', 0.3, 0.85], grip: ['Handle', '#2d3237', 0.8], inner: ['Inside', '#5e2019', 0.8], ink: ['Mark', '#f8efdc', 0.7], wood: ['Tool handles', '#d59a54', 0.8], steel: ['Tools', '#8c97a0', 0.35, 0.8] },
  make(b, p) {
    const { w, h, d } = p, t = 0.01, open = p.open > 0, lh = h * 0.38, bh = h - lh;
    if (!open) b.box(w, bh, d, { at: [0, bh / 2, 0], mat: 'body', bev: 0.012 }); else { for (const s of [1, -1]) { b.box(w, bh, t, { at: [0, bh / 2, s * (d / 2 - t / 2)], mat: 'body', bev: 0.003 }); b.box(t, bh, d - t * 2, { at: [s * (w / 2 - t / 2), bh / 2, 0], mat: 'body', bev: 0.003 }); } b.box(w - t, 0.012, d - t, { at: [0, 0.008, 0], mat: 'inner', bev: 0 });
      if (p.tools) { const q = b.fork(), y = bh * 0.55, L = w * 0.8; b.box(w * 0.94, bh * 0.45, d * 0.84, { at: [0, bh * 0.25, 0], mat: 'inner', bev: 0 }); for (let i = 0; i < 4; i++) { const z = lerp(-d * 0.32, d * 0.32, i / 3); b.group([q.sym(0.02), y + 0.012, z], [0, q.sym(8), 0], () => { const a = i % 2 ? 1 : -1; b.cyl(d * 0.055, L * 0.42, b.seg(8, 6), { at: [a * L * 0.26, d * 0.03, 0], rot: [0, 0, 90], mat: i % 2 ? 'wood' : 'grip', bev: 0.004 }); b.cyl(d * 0.026, L * 0.5, 6, { at: [-a * L * 0.18, d * 0.03, 0], rot: [0, 0, 90], mat: 'steel', bev: 0 }); if (i === 1) b.box(d * 0.17, d * 0.2, d * 0.34, { at: [-a * L * 0.4, d * 0.05, 0], mat: 'steel', bev: 0.006 }); }); } } }
    b.box(w + 0.008, 0.016, d + 0.008, { at: [0, 0.012, 0], mat: 'grip', bev: 0.004 }); for (const s of [1, -1]) b.box(w + 0.006, 0.012, 0.008, { at: [0, bh - 0.008, s * d / 2], mat: 'body', bev: 0.003, tint: -1 });
    const M = PS.marks[p.mark]; if (M) PS.mark(b, p.mark, bh * 0.5, { at: [0, bh * 0.45, d / 2 + 0.0014], mat: 'ink' });
    b.moving('Lid', [0, bh, -d / 2], [-p.open, 0, 0], () => b.group([0, 0, d / 2], null, () => { // trapezoid lid, y from the seam
      const o = [[-d / 2, 0], [d / 2, 0], [d / 2, lh * 0.35], [d * 0.24, lh], [-d * 0.24, lh], [-d / 2, lh * 0.35]]; if (!open) b.extrude(o, w, { rot: [0, -90, 0], mat: 'lid', bev: 0.01, smooth: 40 }); else { for (const s of [1, -1]) b.extrude(o, t, { at: [s * (w / 2 - t / 2), 0, 0], rot: [0, -90, 0], mat: 'lid', bev: 0.003 }); const pl = (a, c) => { const L = hypot(c[0] - a[0], c[1] - a[1]), g = Math.atan2(c[1] - a[1], c[0] - a[0]), nx = sin(g), ny = -cos(g); b.box(w - t, t, L, { at: [0, (a[1] + c[1]) / 2 - ny * t / 2, (a[0] + c[0]) / 2 - nx * t / 2], rot: [-g * 180 / PI, 0, 0], mat: 'lid', bev: 0.002 }); }; for (let i = 1; i < 5; i++) pl(o[i], o[i + 1]); pl(o[5], o[0]); }
      for (const s of [1, -1]) b.box(0.02, 0.022, 0.03, { at: [s * w * 0.2, lh + 0.008, 0], mat: 'metal', bev: 0.004 }); b.sweep([[-w * 0.2, lh + 0.01, 0], [-w * 0.18, lh + 0.05, 0], [w * 0.18, lh + 0.05, 0], [w * 0.2, lh + 0.01, 0]], 0.011, b.seg(8, 5), { mat: 'grip' });
      for (const s of [1, -1]) { b.box(0.034, 0.06, 0.012, { at: [s * w * 0.3, -0.004, d / 2 + 0.005], mat: 'metal', bev: 0.004 }); b.box(0.02, 0.014, 0.01, { at: [s * w * 0.3, -0.024, d / 2 + 0.013], mat: 'metal', bev: 0.003 }); }
    }));
  }
});

prop({
  id: 'bucket', name: 'Bucket', cat: 'Tools', style: { wonk: 0.1, grad: 0.35 },
  params: [R('h', 'Height', 0.15, 0.7, 0.02, 0.32, 'm'), R('r', 'Radius', 0.08, 0.35, 0.01, 0.16, 'm'), R('taper', 'Taper', 0, 0.5, 0.02, 0.24), S('fill', 'Contents', { none: 'Empty', paint: 'Paint', water: 'Water', sand: 'Sand' }, 'paint'), R('bail', 'Handle angle', -90, 90, 5, 40, '°'), T('drips', 'Paint drips', true), T('brush', 'Brush', true)],
  colors: { metal: ['Bucket', '#aab4ba', 0.35, 0.8], rim: ['Rim', '#8a959c', 0.35, 0.8], inner: ['Inside', '#7d878e', 0.5, 0.6], paint: ['Paint', '#2f9ed8', 0.3], water: ['Water', '#6cc4e0', 0.1], sand: ['Sand', '#e2c17f', 0.95], wood: ['Wood', '#c98a4b', 0.85], bristle: ['Bristles', '#e9d9b0', 0.9] },
  make(b, p) {
    const { h, r } = p, seg = b.seg(18, 10), rad = y => r * lerp(1 - p.taper, 1, y / h), lv = p.fill === 'none' ? 0.03 : 0.84, e = r * 0.05;
    b.lathe([[rad(0), 0], [rad(h * 0.14), h * 0.14, 0], [rad(h * 0.14) + e * 0.7, h * 0.16, 1], [rad(h * 0.2) + e * 0.7, h * 0.2, 0], [rad(h * 0.2), h * 0.22, 0], [rad(h), h * 0.97]], seg, { mat: 'metal', caps: 'bottom', smooth: 45 });
    b.lathe(PS.chamfer([[r - 0.002, h * 0.96, 0], [r + e, h * 0.96], [r + e, h], [r - e, h], [r - e * 1.05, h * 0.95, 0]], b.bev(e * 0.4)), seg, { mat: 'rim', caps: false, smooth: 50 }); b.lathe([[r - e, h * 0.955], [rad(h * lv) - e, h * lv]], seg, { mat: 'inner', caps: false });
    const m = p.fill === 'none' ? 'inner' : p.fill, R1 = rad(h * lv) - e; if (p.fill === 'sand') b.lathe([[R1 * 1.01, h * lv], [R1 * 0.6, h * (lv + 0.05)], [R1 * 0.2, h * (lv + 0.12)], [0, h * (lv + 0.13)]], seg, { mat: m, caps: false, smooth: 80 }); else b.decal(PS.circle(R1 * 1.005, seg), { at: [0, h * lv, 0], rot: [-90, 0, 0], mat: m });
    if (p.fill === 'paint' && p.drips) { const q = b.fork(); for (let i = 0; i < 6; i++) { const a = q.range(0, 6.28), L = h * q.range(0.12, 0.5), w = r * q.range(0.07, 0.13), P = []; for (let j = 0; j <= 4; j++) { const y = h * 0.965 - L * j / 4, R0 = rad(y) + e * 0.2; P.push([sin(a) * R0, y, cos(a) * R0]); } b.sweep([[sin(a) * (r - e * 1.1), h * 0.95, cos(a) * (r - e * 1.1)], [sin(a) * r, h + e * 0.15, cos(a) * r], [sin(a) * (r + e * 1.05), h * 0.985, cos(a) * (r + e * 1.05)], ...P], t => w * (t > 0.9 ? 1.25 : 0.85), b.seg(7, 5), { mat: 'paint' }); } }
    for (const s of [1, -1]) { b.box(0.012, h * 0.13, r * 0.3, { at: [s * (rad(h * 0.86) + 0.004), h * 0.86, 0], rot: [0, 0, 0], mat: 'rim', bev: 0.004 }); b.stud(r * 0.07, [s * (rad(h * 0.88) + 0.01), h * 0.88, 0], s > 0 ? 'x' : '-x', { mat: 'rim' }); }
    b.moving('Handle', [0, h * 0.88, 0], [p.bail, 0, 0], () => { const A = [], n = 8 + b.detail * 4, R0 = rad(h * 0.88) + 0.014; for (let i = 0; i <= n; i++) { const a = PI * i / n; A.push([-cos(a) * R0, sin(a) * R0 * 1.02, 0]); } b.sweep(A, r * 0.026, b.seg(6, 4), { mat: 'rim', up: [0, 0, 1] }); b.cyl(r * 0.085, r * 0.62, b.seg(9, 6), { at: [0, R0 * 1.02, 0], rot: [0, 0, 90], mat: 'wood', bev: 0.004 }); });
    if (p.brush && p.fill === 'paint') b.group([r * 0.2, h * lv - 0.01, -r * 0.25], [-16, 24, -20], () => { const k = r * 0.5; b.box(k * 0.92, k * 0.6, k * 0.24, { at: [0, k * 0.2, 0], mat: 'bristle', bev: 0.004 }); b.box(k, k * 0.42, k * 0.3, { at: [0, k * 0.68, 0], mat: 'rim', bev: 0.004 }); b.box(k * 0.94, k * 0.24, k * 0.26, { at: [0, k * 0.98, 0], mat: 'wood', top: [0.5, 0.9], bev: 0.005 }); b.box(k * 0.36, k * 1.15, k * 0.22, { at: [0, k * 1.6, 0], mat: 'wood', top: [1.25, 1], bev: 0.008 }); });
  }
});

prop({
  id: 'crowbar', name: 'Crowbar', cat: 'Tools', style: { wonk: 0, grad: 0.3, edge: 0.6 },
  params: [R('l', 'Length', 0.25, 1.6, 0.05, 0.75, 'm'), R('t', 'Thickness', 0.6, 1.8, 0.05, 1), R('hook', 'Hook size', 0.5, 1.8, 0.05, 1), R('flat', 'Chisel width', 1, 2.6, 0.1, 1.7), T('grip', 'Grip', false), POSE],
  colors: { bar: ['Bar', '#c4352b', 0.45, 0.35], tip: ['Bare tips', '#b9c2c8', 0.28, 0.85], grip: ['Grip', '#2c3136', 0.85] },
  make(b, p) {
    const { l } = p, r = l * 0.0165 * p.t, hr = l * 0.062 * p.hook, y1 = l - hr - r, side = 6, a0 = PI * 0.62, a1 = PI * 1.16;
    pose(b, p, () => {
      const A = [[0, l * 0.13, 0], [0, l * 0.5, 0], [0, y1, 0]], n = 5 + b.detail * 3, at = (a, R0) => [hr - cos(a) * R0, y1 + sin(a) * R0]; for (let i = 1; i <= n; i++) A.push([...at(a0 * i / n, hr), 0]); b.sweep(A, r, side, { mat: 'bar', smooth: 35, up: [0, 0, 1] });
      const m = 5 + b.detail * 2; for (const s of [1, -1]) { // forked claw that carries on round the hook
        const c = sheet(b, m, 1, (u, v, f) => { const a = lerp(a0 - 0.06, a1, u), th = r * lerp(1.85, 0.16, pow(u, 1.15)), q = at(a, hr + (v - 0.5) * th), inner = r * 0.62 * pow(max(0, (u - 0.3) / 0.7), 1.3), outer = r * lerp(0.92, 1.75, pow(u, 0.8)); return [q[0], q[1], s * (f > 0 ? outer : inner)]; }, { mat: 'bar', slot: i => i >= m - 2 ? 'tip' : 'bar', smooth: 40 }); if (s < 0) c.F.forEach(f => f.v.reverse());
      }
      const e = 4 + b.detail; sheet(b, 2, e, (u, v, f) => { const w = r * lerp(p.flat, 0.92, pow(v, 0.7)), th = r * lerp(0.1, 0.92, pow(v, 0.75)); return [(u * 2 - 1) * w, v * l * 0.14, pow(1 - v, 2) * l * 0.034 + f * th]; }, { mat: 'bar', slot: (i, j) => j < 1 ? 'tip' : 'bar', smooth: 40 });
      if (p.grip) { b.cyl(r * 1.45, l * 0.3, b.seg(10, 7), { at: [0, l * 0.36, 0], mat: 'grip', bev: r * 0.3 }); if (b.detail) for (let i = 0; i < 6; i++) b.cyl(r * 1.6, l * 0.012, b.seg(10, 7), { at: [0, l * (0.24 + i * 0.048), 0], mat: 'grip', bev: r * 0.12, tint: -1 }); }
    });
  }
});

prop({
  id: 'knife', name: 'Knife', cat: 'Tools', style: { wonk: 0, grad: 0.25, edge: 0.5 },
  params: [S('type', 'Type', { chef: 'Kitchen knife', field: 'Field knife', cleaver: 'Cleaver', table: 'Table knife' }, 'chef'), R('l', 'Length', 0.12, 0.9, 0.02, 0.32, 'm'), R('share', 'Handle share', 0.25, 0.55, 0.01, 0.38), R('w', 'Blade width', 0.6, 1.8, 0.05, 1), T('rivets', 'Rivets', true), POSE],
  colors: { blade: ['Blade', '#aab4bb', 0.25, 0.85], edge: ['Sharp edge', '#e6ecef', 0.18, 0.9], handle: ['Handle', '#6a4128', 0.7], metal: ['Guard and rivets', '#d0b05a', 0.3, 0.85], dark: ['Groove and hole', '#5d6871', 0.4, 0.8] },
  make(b, p) {
    const { l } = p, H = l * p.share, B = l - H, K = p.type, W = l * { chef: 0.15, field: 0.11, cleaver: 0.27, table: 0.075 }[K] * p.w, t = l * { chef: 0.011, field: 0.018, cleaver: 0.016, table: 0.01 }[K], hw = l * (K === 'table' ? 0.05 : 0.068), ht = l * (K === 'table' ? 0.026 : 0.045);
    // Blade edges as functions of height: spine on the left, sharp edge on the right.
    const spine = v => K === 'chef' ? -hw * 0.5 + W * 0.42 * pow(v, 3.2) : K === 'field' ? -W * 0.5 + W * 0.52 * pow(clamp((v - 0.62) / 0.38, 0, 1), 1.25) : K === 'table' ? -W * 0.5 + W * 0.3 * pow(v, 7) : -hw * 0.55;
    const edge = v => K === 'chef' ? -hw * 0.5 + W * (1 - 0.575 * pow(v, 2.6)) : K === 'field' ? W * 0.5 - W * 0.46 * pow(clamp((v - 0.5) / 0.5, 0, 1), 2) : K === 'table' ? W * 0.62 - W * 0.58 * pow(v, 8) : -hw * 0.55 + W;
    pose(b, p, () => {
      const n = 6 + b.detail * 4, U = [0, 0.36, 0.72, 1], T0 = [0.5, 0.5, 0.42, 0.03]; b.group([0, H, 0], null, () => sheet(b, 3, n, (u, v, f) => { const k = round(u * 3), vv = K === 'cleaver' ? v : 1 - pow(1 - v, 1.35), a = spine(vv), c = max(edge(vv), a + l * 0.0015); return [lerp(a, c, U[k]), vv * B, f * t * T0[k] * (K === 'cleaver' ? 1 : lerp(1, 0.45, vv))]; }, { mat: 'blade', slot: i => i === 2 ? 'edge' : 'blade', smooth: 30 }));
      if (K === 'cleaver') for (const s of [0, 180]) b.group([0, H, 0], [0, s, 0], () => b.decal(PS.circle(l * 0.02, b.seg(12, 8)), { at: [(s ? -1 : 1) * (spine(1) + W * 0.17), B * 0.88, t * 0.5 + 0.0006], mat: 'dark' }));
      if (K === 'field') { b.box(W * 1.75, l * 0.026, ht * 1.35, { at: [0, H + l * 0.004, 0], mat: 'metal', bev: l * 0.006 }); for (const s of [0, 180]) b.group([0, H, 0], [0, s, 0], () => b.decal([[-W * 0.07, B * 0.08], [W * 0.07, B * 0.08], [W * 0.05, B * 0.56], [-W * 0.05, B * 0.56]].map(v => [v[0] - (s ? -1 : 1) * W * 0.16, v[1]]), { at: [0, 0, t * 0.5 + 0.0006], mat: 'dark' })); }
      else b.box(hw * 0.98, l * 0.03, ht * 0.92, { at: [0, H - l * 0.004, 0], mat: 'metal', bev: l * 0.005 });
      if (K === 'field') { b.cyl(hw * 0.46, H * 0.92, b.seg(12, 8), { at: [0, H * 0.52, 0], scale: [1, 1, 0.74], mat: 'handle', bev: l * 0.006 }); const g = 6; if (b.detail) for (let i = 0; i < g; i++) b.cyl(hw * 0.54, H * 0.075, b.seg(12, 8), { at: [0, H * (0.17 + i * 0.138), 0], scale: [1, 1, 0.76], mat: 'handle', bev: l * 0.006, tint: -0.8 }); b.cyl(hw * 0.6, l * 0.035, b.seg(12, 8), { at: [0, l * 0.0175, 0], scale: [1, 1, 0.8], mat: 'metal', bev: l * 0.008 }); }
      else { const o = [[-hw * 0.4, 0], [hw * 0.5, 0], [hw * 0.62, H * 0.08], [hw * 0.42, H * 0.3], [hw * 0.52, H * 0.62], [hw * 0.46, H * 0.96], [-hw * 0.5, H * 0.96], [-hw * 0.5, H * 0.5], [-hw * 0.56, H * 0.12]]; b.extrude(o, ht, { mat: 'handle', bev: ht * 0.24, smooth: 45 }); if (p.rivets) for (const v of [0.2, 0.5, 0.8]) for (const s of ['z', '-z']) b.stud(hw * 0.13, [0, H * v, (s === 'z' ? 1 : -1) * ht * 0.49], s, { mat: 'metal', tall: 0.35 }); }
    });
  }
});

prop({
  id: 'anvil', name: 'Anvil', cat: 'Tools', style: { wonk: 0.2, grad: 0.35, edge: 0.6 },
  params: [R('l', 'Length', 0.25, 1.4, 0.05, 0.7, 'm'), R('h', 'Height', 0.35, 0.8, 0.01, 0.5), R('w', 'Width', 0.16, 0.45, 0.01, 0.26), R('horn', 'Horn length', 0, 0.45, 0.01, 0.32), T('step', 'Step', true), T('stump', 'Wooden stump', true), T('hammer', 'Hammer on top', false)],
  colors: { iron: ['Anvil', '#525d68', 0.45, 0.65], face: ['Worn face', '#aeb8bf', 0.28, 0.85], hole: ['Holes', '#1d2125', 1], wood: ['Stump side', '#8a5a36', 0.95], cut: ['Stump top', '#d9ab72', 0.9], band: ['Bands', '#3d454c', 0.5, 0.6], grip: ['Hammer handle', '#c08347', 0.85] },
  make(b, p) {
    const { l } = p, h = l * p.h, w = l * p.w, sh = p.stump ? l * 0.62 : 0, hl = l * p.horn, X0 = -l / 2, X1 = l / 2 - hl, L = X1 - X0, cx = X0 + L * 0.5, th = h * 0.3, st = p.step ? L * 0.16 : 0;
    if (p.stump) { const R0 = max(l * 0.43, w * 1.05), n = b.seg(20, 11), q = b.fork(); b.lathe([[R0 * 1.06, 0], [R0, sh * 0.2], [R0 * 0.98, sh * 0.94], [R0 * 0.93, sh]], n, { mat: 'wood', caps: false, smooth: 60, rFn: (t, y, r) => r * (1 + PS.noise(sin(t) * 2, y * 2, cos(t) * 2, b.seed) * 0.05 * b.wonk) }); b.decal(PS.circle(R0 * 0.955, n), { at: [0, sh, 0], rot: [-90, 0, 0], mat: 'cut' }); for (const v of [0.2, 0.78]) b.tube(R0 * 1.06, R0 * 0.9, sh * 0.1, n, { at: [0, sh * v, 0], mat: 'band', bev: sh * 0.012 }); if (b.detail) for (let i = 0; i < 5; i++) { const a = q.range(0, 6.28), s = R0 * q.range(0.25, 0.5); b.group([0, sh + 0.001, 0], [-90, 0, a * 180 / PI], () => b.decal([[R0 * 0.92, 0], [R0 * 0.92 - s * 0.6, R0 * 0.012], [R0 * 0.92 - s, 0], [R0 * 0.92 - s * 0.5, -R0 * 0.012]], { mat: 'wood' })); } }
    b.group([0, sh, 0], null, () => {
      b.box(L * 0.86, h * 0.17, w * 1.3, { at: [cx, h * 0.085, 0], mat: 'iron', bev: h * 0.035 }); b.box(L * 0.74, h * 0.16, w * 1.08, { at: [cx, h * 0.24, 0], mat: 'iron', top: [0.68, 0.62], bev: h * 0.02 }); b.box(L * 0.52, h * 0.3, w * 0.68, { at: [cx, h * 0.43, 0], mat: 'iron', bev: h * 0.03 }); b.box(L * 0.5, h * 0.17, w * 0.66, { at: [cx, h * 0.625, 0], mat: 'iron', top: [1.5, 1.46], bev: h * 0.02 });
      const y = h - th / 2; b.box(L - st, th * 0.86, w, { at: [X0 + (L - st) / 2, y - th * 0.07, 0], mat: 'iron', bev: h * 0.028 }); b.box(L - st - h * 0.03, th * 0.18, w * 0.96, { at: [X0 + (L - st) / 2, h - th * 0.09, 0], mat: 'face', bev: h * 0.016 }); if (st) b.box(st + h * 0.04, th * 0.7, w * 0.94, { at: [X1 - st / 2 - h * 0.02, h - th * 0.62, 0], mat: 'iron', bev: h * 0.024 });
      if (hl > l * 0.02) { const top = h - (st ? th * 0.28 : th * 0.06), n = 6 + b.detail * 3, V = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, r = hornR(t, w, th); return [X1 - h * 0.02 + (hl + h * 0.02) * t, top - r * 0.92 + pow(t, 2) * th * 0.08, 0]; }); b.sweep(V, t => hornR(t, w, th), b.seg(12, 8), { mat: 'iron', wide: min(1.45, w * 0.47 / hornR(0, w, th)), smooth: 70 }); }
      quadUp(b, w * 0.2, w * 0.2, [X0 + L * 0.13, h + 0.0008, 0]); b.decal(PS.circle(w * 0.07, b.seg(10, 7)), { at: [X0 + L * 0.13, h + 0.0008, w * 0.3], rot: [-90, 0, 0], mat: 'hole' });
      if (b.detail) for (const s of [0, 180]) b.group([cx, 0, 0], [0, s, 0], () => { for (const x of [-1, 1]) b.stud(h * 0.03, [x * L * 0.34, h * 0.17, w * 0.5], 'y', { mat: 'face' }); });
      if (p.hammer) b.group([X0 + L * 0.5, h + l * 0.036, 0], [0, 24, 0], () => { b.box(l * 0.16, l * 0.072, l * 0.072, { mat: 'face', bev: l * 0.013 }); b.cyl(l * 0.017, l * 0.46, b.seg(9, 6), { at: [0, 0, l * 0.19], rot: [90, 0, 0], mat: 'grip', bev: l * 0.004 }); });
    });
  }
});
const hornR = (t, w, th) => min(w * 0.46, th * 0.62) * Math.sqrt(1 - pow(t, 1.7) * 0.985);
const quadUp = (b, w, d, at) => PS.quad(b, w, d, { at, rot: [-90, 0, 0], mat: 'hole' });

prop({
  id: 'scissors', name: 'Scissors', cat: 'Tools', style: { wonk: 0, grad: 0.25, edge: 0.5 },
  params: [R('l', 'Length', 0.1, 0.9, 0.02, 0.26, 'm'), R('blade', 'Blade share', 0.35, 0.65, 0.01, 0.5), R('open', 'Open', 0, 70, 1, 24, '°'), R('ring', 'Handle size', 0.7, 1.5, 0.05, 1), T('big', 'One larger handle', true), POSE],
  colors: { steel: ['Blades', '#b4bec5', 0.22, 0.88], edge: ['Sharp edges', '#e8eef1', 0.16, 0.9], grip: ['Handles', '#e2572f', 0.5], screw: ['Screw', '#6f7982', 0.35, 0.8] },
  make(b, p) {
    const { l } = p, bl = l * p.blade, hl = l - bl, bw = l * 0.085, t = l * 0.014, r = l * 0.017, half = k => { // k = 1: blade to the left, handle to the right, front layer
      const z = k * t * 0.52, n = 4 + b.detail * 2, U = [0, 0.7, 1]; const m = sheet(b, 2, n, (u, v, f) => { const i = round(u * 2), y = lerp(-l * 0.035, bl, v), g = clamp(y / bl, 0, 1), a = -bw * lerp(0.62, 0.02, pow(g, 1.9)), c = max(a + l * 0.002, bw * lerp(0.34, 0.03, g)); return [k * lerp(a, c, U[i]), y, z + f * t * (i === 2 ? 0.12 : 0.46) * lerp(1, 0.6, g)]; }, { mat: 'steel', slot: (i, j) => i === 1 && j > 0 ? 'edge' : 'steel', smooth: 30 }); if (k < 0) m.F.forEach(f => f.v.reverse());
      const R1 = l * 0.082 * p.ring, ry = R1 * (p.big && k < 0 ? 1.5 : 1.12), rx = R1 * 0.82, cx = k * (rx + r * 1.25), cy = -hl + ry + r; b.sweep([[0, l * 0.01, z], [k * bw * 0.16, -hl * 0.22, z], [k * (rx * 0.55 + r), cy + ry * 0.93, z * 0.6]], v => lerp(bw * 0.36, r * 1.15, v), b.seg(8, 5), { mat: 'steel', wide: 0.36, up: [1, 0, 0] });
      const N = 12 + b.detail * 6, A = Array.from({ length: N }, (_, i) => { const a = PI * 2 * i / N; return [cx + cos(a) * rx, cy + sin(a) * ry, 0]; }); b.sweep(A, r, b.seg(8, 5), { mat: 'grip', closed: true, up: [0, 0, 1] }); b.sweep([[k * bw * 0.12, -hl * 0.24, z * 0.6], [k * (rx * 0.42 + r), cy + ry * 1.12, z * 0.4], [k * (rx * 0.8 + r), cy + ry * 0.86, 0]], v => r * lerp(0.95, 1.12, v), b.seg(8, 5), { mat: 'grip' });
    };
    const lie = p.pose === 'lie', piv = lie ? [0, r, 0] : [0, hl, 0], a = p.open / 2, tilt = lie ? [-90, 0, 0] : [0, 0, 0];
    b.group(piv, tilt, () => b.group([0, 0, 0], [0, 0, a], () => { half(1); for (const s of ['z', '-z']) b.stud(bw * 0.24, [0, 0, (s === 'z' ? 1 : -1) * t * 0.98], s, { mat: 'screw', seg: b.seg(12, 8), always: true, tall: 0.45 }); PS.quad(b, bw * 0.3, bw * 0.05, { at: [0, 0, t * 0.98 + bw * 0.11 + 0.0004], rot: [0, 0, 35], mat: 'steel' }); }));
    b.moving('SecondBlade', piv, lie ? [-90, -a, 0] : [0, 0, -a], () => half(-1)); PS.drop(b);
  }
});

prop({
  id: 'pliers', name: 'Pliers', cat: 'Tools', style: { wonk: 0, grad: 0.3, edge: 0.5 },
  params: [S('type', 'Jaws', { combo: 'Combination', needle: 'Needle nose', cut: 'Cutters' }, 'combo'), R('l', 'Length', 0.1, 0.8, 0.02, 0.24, 'm'), R('open', 'Open', 0, 50, 1, 14, '°'), R('fat', 'Grip thickness', 0.7, 1.6, 0.05, 1), T('ribs', 'Grip ribs', true), POSE],
  colors: { steel: ['Steel', '#8f9aa3', 0.3, 0.82], face: ['Jaw faces', '#c7cfd4', 0.22, 0.88], grip: ['Grips', '#d8412f', 0.65], trim: ['Grip ends', '#2d3338', 0.75], screw: ['Rivet', '#59636b', 0.35, 0.8] },
  make(b, p) {
    const { l } = p, K = p.type, t = l * 0.052, jl = l * { combo: 0.24, needle: 0.36, cut: 0.15 }[K], jw = l * { combo: 0.062, needle: 0.05, cut: 0.085 }[K], hr = l * 0.07, hl = l - jl, half = k => { // k = 1: jaw to the left, handle to the right
      const m = v => [k * v[0], v[1]], O = { combo: [[0, hr * 0.5], [0, jl], [-jw * 0.62, jl], [-jw * 0.98, jl * 0.62], [-hr * 0.98, hr * 0.2]], needle: [[0, hr * 0.5], [0, jl], [-jw * 0.24, jl], [-jw * 0.62, jl * 0.5], [-hr * 0.98, hr * 0.2]], cut: [[0, hr * 0.6], [0, jl], [-jw * 0.3, jl * 0.98], [-jw * 1.02, jl * 0.7], [-hr * 1.05, hr * 0.15]] }[K].map(m), o = k > 0 ? O : O.slice().reverse();
      b.extrude(o, t * (K === 'needle' ? 0.86 : 1), { mat: 'steel', bev: t * 0.14, smooth: 40 }); b.cyl(hr, t * 0.52, b.seg(18, 10), { at: [0, 0, k * t * 0.265], rot: [90, 0, 0], mat: 'steel', bev: t * 0.08 });
      const y0 = K === 'combo' ? jl * 0.6 : K === 'needle' ? jl * 0.4 : hr * 0.8, n = K === 'cut' ? 0 : 4 + b.detail * 2; if (n && b.detail) for (let i = 0; i < n; i++) b.box(l * 0.006, (jl - y0) / n * 0.55, t * (K === 'needle' ? 0.6 : 0.78), { at: [-k * l * 0.0012, y0 + (jl - y0) * (i + 0.5) / n, 0], mat: 'face', bev: 0 }); if (K !== 'needle') b.box(l * 0.008, K === 'cut' ? jl * 0.52 : jl * 0.22, t * 0.9, { at: [-k * l * 0.002, K === 'cut' ? jl * 0.7 : jl * 0.4, 0], mat: 'face', bev: l * 0.002 });
      const P = [[0, 0], [0.03, -0.1], [0.072, -0.26], [0.092, -0.46], [0.088, -0.68], [0.064, -0.93], [0.06, -1]].map(v => [k * v[0] * l, v[1] * hl, k * t * 0.27 * max(0, 1 + v[1] * 5)]), g = l * 0.0235 * p.fat, sd = b.seg(9, 6); b.sweep(P.slice(0, 5), v => l * lerp(0.031, 0.017, min(1, v * 1.6)), sd, { mat: 'steel', wide: 0.85, up: [1, 0, 0] });
      const G = P.slice(2), at = v => { const f = v * (G.length - 1), i = min(G.length - 2, Math.floor(f)); return [0, 1, 2].map(c => lerp(G[i][c], G[i + 1][c], f - i)); }, N = 6 + b.detail * 3; b.sweep(Array.from({ length: N + 1 }, (_, i) => at(0.01 + 0.96 * i / N)), v => g * (1 + 0.1 * sin(v * PI * 2 + 0.6) - 0.14 * pow(v, 8)), sd, { mat: 'grip', up: [0, 0, 1] }); b.sweep([at(0), at(0.06)], g * 1.24, sd, { mat: 'trim', up: [0, 0, 1] }); b.sweep([at(0.94), at(1)], g * 1.06, sd, { mat: 'trim', up: [0, 0, 1] });
      if (p.ribs && b.detail) for (let i = 0; i < 5; i++) { const c = at(0.3 + i * 0.085), e = at(0.3 + i * 0.085 + 0.028); b.sweep([c, e], g * 1.16, sd, { mat: 'grip', tint: -1, up: [0, 0, 1] }); }
    };
    const lie = p.pose === 'lie', piv = lie ? [0, t * 0.6, 0] : [0, hl, 0], a = p.open / 2;
    b.group(piv, lie ? [-90, 0, 0] : null, () => b.group([0, 0, 0], [0, 0, a], () => { half(1); for (const s of ['z', '-z']) b.stud(hr * 0.44, [0, 0, (s === 'z' ? 1 : -1) * t * 0.52], s, { mat: 'screw', seg: b.seg(12, 8), always: true, tall: 0.3 }); }));
    b.moving('SecondHalf', piv, lie ? [-90, -a, 0] : [0, 0, -a], () => half(-1)); PS.drop(b);
  }
});

prop({
  id: 'pipewrench', name: 'Pipe wrench', cat: 'Tools', style: { wonk: 0, grad: 0.3, edge: 0.55 },
  params: [R('l', 'Length', 0.2, 1.6, 0.05, 0.6, 'm'), R('gap', 'Jaw opening', 0, 1, 0.05, 0.45), R('w', 'Bulk', 0.7, 1.5, 0.05, 1), R('teeth', 'Teeth', 3, 9, 1, 6), T('hole', 'Hanging hole', true), POSE],
  colors: { body: ['Body', '#d2382c', 0.5, 0.25], inlay: ['Recess', '#a82a21', 0.6, 0.2], steel: ['Hook jaw', '#97a2ab', 0.3, 0.82], tooth: ['Teeth', '#cdd5da', 0.24, 0.88], nut: ['Adjusting nut', '#59646d', 0.35, 0.8] },
  make(b, p) {
    const { l } = p, t = l * 0.062 * p.w, hw = l * 0.075 * p.w, y1 = l * 0.7, sx = l * 0.032, sw = l * 0.058, lift = l * 0.115 * p.gap, n = p.teeth, jy = l * 0.795;
    /* Row of teeth along x, pointing up (d = 1) or down (d = -1) */
    const teeth = (x0, x1, y, d) => { const k = (x1 - x0) / n, H = l * 0.014, o = [[x0, y - d * H * 0.5]]; if (d > 0) { o.push([x1, y - H * 0.5]); for (let i = n - 1; i >= 0; i--) o.push([x0 + k * (i + 1), y], [x0 + k * (i + 0.25), y + H]); o.push([x0, y]); } else { o.length = 0; o.push([x0, y + H * 0.5], [x0, y]); for (let i = 0; i < n; i++) o.push([x0 + k * (i + 0.75), y - H], [x0 + k * (i + 1), y]); o.push([x1, y + H * 0.5]); } b.extrude(o, t * 0.92, { mat: 'tooth', bev: 0, smooth: 20 }); };
    pose(b, p, () => {
      const e = p.hole ? l * 0.055 : l * 0.02; b.extrude([[-hw * 0.4, e], [hw * 0.4, e], [hw * 0.5, l * 0.3], [hw * 0.72, y1 * 0.9], [hw * 1.0, y1], [hw * 1.0, l * 0.735], [-l * 0.03, l * 0.735], [-l * 0.085, l * 0.72], [-l * 0.075, l * 0.68], [-hw * 0.6, y1 * 0.86], [-hw * 0.5, l * 0.3]], t, { mat: 'body', bev: t * 0.17, smooth: 40 });
      for (const s of [0, 180]) b.group([0, 0, 0], [0, s, 0], () => b.extrude([[-hw * 0.22, l * 0.11], [hw * 0.22, l * 0.11], [hw * 0.3, l * 0.56], [-hw * 0.3, l * 0.56]], t * 0.1, { at: [0, 0, t * 0.5], mat: 'inlay', bev: t * 0.03, back: false }));
      if (p.hole) b.tube(hw * 0.62, hw * 0.3, t * 0.85, b.seg(16, 9), { at: [0, hw * 0.6, 0], rot: [90, 0, 0], mat: 'body', bev: t * 0.14 });
      b.box(l * 0.115, l * 0.065, t * 0.98, { at: [-l * 0.038, l * 0.752, 0], mat: 'steel', bev: l * 0.007 }); teeth(-l * 0.093, l * 0.004, l * 0.784, 1); // fixed jaw
      for (const s of [1, -1]) b.box(l * 0.095, l * 0.034, t * 0.16, { at: [sx, l * 0.822, s * t * 0.62], mat: 'body', bev: t * 0.04 }); for (const s of [1, -1]) b.box(l * 0.02, l * 0.12, t * 0.16, { at: [sx + s * l * 0.038, l * 0.775, t * 0.62], mat: 'body', bev: t * 0.04 }); for (const s of [1, -1]) b.box(l * 0.02, l * 0.12, t * 0.16, { at: [sx + s * l * 0.038, l * 0.775, -t * 0.62], mat: 'body', bev: t * 0.04 }); b.box(l * 0.02, l * 0.034, t * 1.38, { at: [sx + l * 0.047, l * 0.822, 0], mat: 'body', bev: t * 0.05 });
      const seg = b.seg(16, 10) & ~1; b.lathe([[l * 0.03, jy - l * 0.034], [l * 0.044, jy - l * 0.027], [l * 0.044, jy + l * 0.001], [l * 0.03, jy + l * 0.008]], seg, { at: [sx, -l * 0.012, 0], scale: [1, 1, min(1.1, t * 0.86 / (l * 0.044))], mat: 'nut', smooth: 25, rFn: (a, y, r, i, j) => r * (j % 2 ? 0.9 : 1) });
    });
    const lie = p.pose === 'lie', y0 = l * 0.835; // the hook jaw slides along the handle
    b.moving('HookJaw', lie ? [0, t * 0.5, -y0 - lift] : [0, y0 + lift, 0], [lie ? -90 : 0, 0, 0], () => {
      b.extrude([[sx - sw / 2, -l * 0.2], [sx + sw / 2, -l * 0.2], [sx + sw / 2, l * 0.055], [sx + sw * 0.36, l * 0.098], [sx - sw * 0.1, l * 0.125], [-l * 0.075, l * 0.115], [-l * 0.108, l * 0.085], [-l * 0.104, l * 0.052], [-l * 0.085, l * 0.03], [sx - sw / 2, l * 0.022]], t * 0.72, { mat: 'steel', bev: t * 0.12, smooth: 40 }); teeth(-l * 0.088, l * 0.0, l * 0.026, -1); if (b.detail) for (const s of [1, -1]) for (let i = 0; i < 5; i++) PS.quad(b, sw * 0.7, l * 0.004, { at: [sx, -l * 0.012 + i * l * 0.011, s * (t * 0.36 + 0.0006)], rot: [0, s > 0 ? 0 : 180, 0], mat: 'nut' });
    });
  }
});
})();
