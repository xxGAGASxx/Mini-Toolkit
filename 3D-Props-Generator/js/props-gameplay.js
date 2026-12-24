/* Gameplay: coin, key, potion, bomb, lever, pressure plate, signpost, ladder, ramp, flag, lantern, target */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, chamfer } = PS;
const { min, max, sin, cos, PI, round, abs, hypot } = Math;

prop({
  id: 'coin', name: 'Coin', cat: 'Gameplay', style: { grad: 0.3, wonk: 0, edge: 0.5 },
  params: [R('r', 'Radius', 0.1, 0.8, 0.02, 0.3, 'm'), R('t', 'Thickness', 0.1, 0.5, 0.02, 0.22), R('sides', 'Sides', 5, 40, 1, 24), S('mark', 'Symbol', { star: 'Star', bolt: 'Bolt', cross: 'Plus', flame: 'Flame', arrow: 'Arrow', none: 'None' }, 'star'), R('notch', 'Edge notches', 0, 32, 2, 0), R('pile', 'Coins', 1, 30, 1, 1)],
  colors: { gold: ['Coin', '#ffc32b', 0.28, 0.75], face: ['Inner face', '#f0a51c', 0.32, 0.75], mark: ['Symbol', '#ffe07a', 0.25, 0.7] },
  make(b, p) {
    const { r } = p, t = r * p.t, n = max(5, round(p.sides * [0.6, 1, 1.4][b.detail])), one = () => {
      b.tube(r, r * 0.8, t, n, { rot: [90, 0, 0], mat: 'gold', bev: t * 0.2, smooth: n < 10 ? 25 : 60 }); b.cyl(r * 0.82, t * 0.56, n, { rot: [90, 0, 0], mat: 'face', bev: 0 });
      for (let i = 0; i < p.notch; i++) { const a = PI * 2 * i / p.notch; b.box(r * 0.09, r * 0.06, t * 0.5, { at: [cos(a) * r, sin(a) * r, 0], rot: [0, 0, a * 180 / PI + 90], mat: 'face', bev: r * 0.012 }); }
      if (PS.marks[p.mark]) for (const s of [0, 180]) b.group([0, 0, 0], [0, s, 0], () => PS.marks[p.mark].forEach(m => b.extrude(m.map(v => [v[0] * r * 1.02, v[1] * r * 1.02]), t * 0.3, { at: [0, 0, t * 0.32], mat: 'mark', bev: t * 0.07, back: false })));
    };
    if (p.pile === 1) b.group([0, r, 0], null, one);
    else { const q = b.fork(); let k = 0; for (let s = 0; k < p.pile; s++) { const a = s * 2.4, R1 = s ? r * 2.05 * Math.sqrt(s) * 0.72 : 0, c = min(p.pile - k, max(1, round(p.pile / (2 + s * 1.4) * q.range(0.6, 1)))); for (let i = 0; i < c; i++, k++) b.group([cos(a) * R1 + q.sym(r * 0.12), t * (i + 0.5), sin(a) * R1 + q.sym(r * 0.12)], [90, 0, q.range(0, 360)], one); } }
  }
});

prop({
  id: 'key', name: 'Key', cat: 'Gameplay', style: { wonk: 0, grad: 0.3, edge: 0.5 },
  params: [R('l', 'Length', 0.2, 1.4, 0.05, 0.6, 'm'), R('bow', 'Handle size', 0.2, 0.5, 0.01, 0.34), S('shape', 'Handle', { ring: 'Ring', clover: 'Clover', heart: 'Hexagon' }, 'clover'), R('teeth', 'Teeth', 1, 5, 1, 3), T('gem', 'Gem', true)],
  colors: { metal: ['Key', '#f3b63a', 0.3, 0.8], trim: ['Collar', '#ffd873', 0.28, 0.8], gem: ['Gem', '#e5395f', 0.12, 0, 0.35] },
  make(b, p) {
    const { l } = p, B = l * p.bow, r = l * 0.035, y1 = l - B * 0.95, n = b.seg(18, 10), cy = l - B / 2, th = B * 0.13;
    const ys = p.shape === 'clover' ? l - B * 0.56 : y1; b.cyl(r, ys, b.seg(10, 6), { at: [0, ys / 2, 0], mat: 'metal', bev: r * 0.3 });
    if (p.shape === 'ring') b.ring(B * 0.38, th, n, b.detail ? 6 : 4, { at: [0, cy, 0], rot: [90, 0, 0], mat: 'metal' });
    if (p.shape === 'heart') b.ring(B * 0.4, th, 6, b.detail ? 6 : 4, { at: [0, cy, 0], rot: [90, 0, 0], phase: 0, mat: 'metal', smooth: 40 });
    if (p.shape === 'clover') { const k = B * 0.2; for (const [x, y] of [[-k * 1.05, -k * 0.45], [k * 1.05, -k * 0.45], [0, k * 1.15]]) b.ring(k * 0.95, th * 0.75, b.seg(14, 8), b.detail ? 6 : 4, { at: [x, cy + y, 0], rot: [90, 0, 0], mat: 'metal' }); }
    if (p.gem) { const g = B * (p.shape === 'clover' ? 0.17 : 0.2), Y = cy + (p.shape === 'clover' ? B * 0.04 : 0); for (const s of [1, -1]) b.lathe([[g, 0], [g * 0.95, g * 0.5], [g * 0.5, g * 0.95]], 8, { at: [0, Y, 0], rot: [s * 90, 0, 0], mat: 'gem', smooth: 5, caps: 'top' }); b.ring(g * 1.05, g * 0.18, 8, 4, { at: [0, Y, 0], rot: [90, 0, 0], mat: 'trim' }); }
    for (const [y, k] of [[y1 - r * 0.6, 1.9], [y1 - r * 2.6, 1.5]]) b.cyl(r * k, r * 1.1, b.seg(12, 8), { at: [0, y, 0], mat: 'trim', bev: r * 0.3 });
    const q = b.fork(), h = l * 0.3, m = p.teeth, s = h / m; b.box(l * 0.05, h, r * 1.3, { at: [r + l * 0.022, h / 2 + l * 0.03, 0], mat: 'metal', bev: r * 0.2 });
    for (let i = 0; i < m; i++) { const L = l * q.range(0.08, 0.15); b.box(L, s * 0.62, r * 1.3, { at: [r + l * 0.03 + L / 2, l * 0.03 + s * (i + 0.5), 0], mat: 'metal', bev: r * 0.25 }); }
  }
});

prop({
  id: 'potion', name: 'Potion', cat: 'Gameplay', style: { wonk: 0.2, grad: 0.35, tint: 0.3 },
  params: [R('h', 'Height', 0.15, 0.9, 0.05, 0.4, 'm'), S('shape', 'Bottle', { round: 'Round', flask: 'Flask', tall: 'Tall', square: 'Square' }, 'round'), R('fill', 'Fill level', 0.1, 1, 0.05, 0.7), S('mark', 'Label', { none: 'None', cross: 'Plus', bolt: 'Bolt', star: 'Star', flame: 'Flame' }, 'cross'), T('collar', 'Neck ring', true)],
  colors: { glass: ['Glass', '#bfe3ea', 0.12, 0.1], fluid: ['Fluid', '#e8415f', 0.12, 0, 0.45], cork: ['Cork', '#b98450', 0.95], ring: ['Neck ring', '#e8b13d', 0.35, 0.8], label: ['Label', '#f8efdc', 0.85], ink: ['Symbol', '#3b2b2a', 0.9] },
  make(b, p) {
    const { h } = p, sq = p.shape === 'square', seg = sq ? 4 : b.seg(18, 10), k = [5, 8, 12][b.detail], B = h * 0.68, nr = h * 0.115;
    const F = { round: t => h * 0.33 * Math.sqrt(max(0, 1 - (2 * t - 1) ** 2 * 0.93)), flask: t => lerp(h * 0.34, nr, Math.pow(t, 1.15)) * (t < 0.04 ? 0.9 : 1), tall: t => h * 0.19 * (t < 0.05 ? 0.88 : t > 0.8 ? lerp(1, nr / (h * 0.19), (t - 0.8) / 0.2) : 1), square: t => h * 0.32 * (t < 0.04 ? 0.92 : t > 0.8 ? lerp(1, nr * 1.2 / (h * 0.32), (t - 0.8) / 0.2) : 1) }[p.shape];
    const lv = p.fill * 0.86, ts = []; for (let i = 0; i <= k; i++) ts.push(i / k); [0.04, 0.8].forEach(x => { if (p.shape !== 'round') ts.push(x); }); ts.push(lv); ts.sort((a, c) => a - c); const U = ts.filter((x, i) => !i || x - ts[i - 1] > 0.012 || x === lv);
    const P = U.map(t => [max(nr * (t > 0.5 ? 1 : 0), F(t)), t * B]); const li = U.indexOf(lv);
    P.splice(li + 1, 0, [P[li][0] * 1.0 + h * 0.012, P[li][1] + h * 0.006]); // the glass sits slightly proud of the fluid
    const Q = P.map((v, i) => i > li + 1 ? [v[0] + h * 0.012, v[1]] : v);
    const o = { smooth: sq ? 50 : 70, phase: sq ? 45 : 0 };
    b.lathe(Q, seg, Object.assign({ mat: 'glass', caps: 'bottom', capMat: 'fluid', slot: i => i <= li ? 'fluid' : 'glass' }, o));
    const s2 = b.seg(14, 8); b.lathe(chamfer([[nr, B - h * 0.02, 0], [nr, h * 0.83, 0], [nr * 1.35, h * 0.84], [nr * 1.35, h * 0.89], [nr * 0.75, h * 0.89, 0]], b.bev(h * 0.012)), s2, { mat: 'glass', caps: false, smooth: 45 });
    b.cyl(nr * 0.82, h * 0.13, s2, { at: [0, h * 0.925, 0], r2: nr * 0.95, mat: 'cork', bev: h * 0.012 }); if (p.collar) b.ring(nr * 1.12, h * 0.018, s2, b.detail ? 6 : 4, { at: [0, B + h * 0.03, 0], mat: 'ring' });
    if (p.mark !== 'none') { const t = p.shape === 'round' ? 0.5 : p.shape === 'flask' ? 0.25 : 0.42, R0 = F(t) * (sq ? cos(PI / 4) : 1), y = t * B, s = h * 0.2, a = p.shape === 'flask' ? -22 : 0, dp = h * (sq ? 0.02 : 0.05); b.group([0, y, R0 + h * (sq ? 0.012 : 0.008)], [a, 0, 0], () => { b.extrude(PS.rrect(s * 1.15, s * 1.1, s * 0.2, b.detail + 1), dp, { at: [0, 0, -dp / 2 + h * 0.008], mat: 'label', bev: h * 0.006, back: false }); PS.mark(b, p.mark, s * 0.72, { at: [0, 0, h * 0.008 + 0.0012], mat: 'ink' }); }); }
  }
});

prop({
  id: 'bomb', name: 'Bomb', cat: 'Gameplay', style: { grad: 0.35, tint: 0.4 },
  params: [R('r', 'Radius', 0.1, 0.8, 0.02, 0.3, 'm'), R('fuse', 'Fuse length', 0.3, 2, 0.1, 1), R('spikes', 'Spikes', 0, 14, 1, 0), S('mark', 'Mark', { none: 'None', warning: 'Warning', flame: 'Flame', star: 'Star', bolt: 'Bolt' }, 'flame'), T('band', 'Middle band', false), T('lit', 'Lit', true)],
  colors: { body: ['Body', '#363b47', 0.35, 0.4], cap: ['Cap', '#5a6171', 0.4, 0.6], fuse: ['Fuse', '#d3b37a', 0.95], mark: ['Mark', '#ee5a36', 0.6], spark: ['Spark', '#ffd54a', 0.4, 0, 2], spike: ['Spikes', '#9aa2ae', 0.35, 0.8] },
  make(b, p) {
    const { r } = p, seg = b.seg(20, 10), k = [6, 10, 16][b.detail], P = []; for (let i = 0; i <= k; i++) { const a = -PI / 2 + PI * i / k; P.push([i === 0 || i === k ? 0 : cos(a) * r, sin(a) * r]); }
    b.group([0, r * 0.985, 0], [-14, 0, -16], () => {
      b.lathe(P, seg, { mat: 'body', caps: false, smooth: 80 }); b.cyl(r * 0.36, r * 0.24, b.seg(14, 8), { at: [0, r * 1.0, 0], mat: 'cap', bev: r * 0.05 }); b.cyl(r * 0.22, r * 0.08, b.seg(12, 8), { at: [0, r * 1.14, 0], mat: 'body', bev: r * 0.02 });
      if (p.band) b.lathe(chamfer([[r * 0.97, -r * 0.13, 0], [r * 1.05, -r * 0.12], [r * 1.05, r * 0.12], [r * 0.97, r * 0.13, 0]], b.bev(r * 0.03)), seg, { mat: 'cap', caps: false });
      const A = [], n = 4 + b.detail * 3, L = r * 0.75 * p.fuse; for (let i = 0; i <= n; i++) { const t = i / n; A.push([sin(t * 2.4) * L * 0.45, r * 1.15 + L * (t * 0.95 - t * t * 0.25), sin(t * 4) * L * 0.1]); } b.sweep(A, r * 0.055, b.seg(7, 5), { mat: 'fuse' });
      if (p.lit) { const e = A[n], q = b.fork(); for (let i = 0; i < 3; i++) b.group(e, [q.range(0, 90) + i * 60, i * 60, 0], () => b.lathe([[0, -r * 0.38], [r * 0.08, 0], [0, r * 0.38]], 4, { mat: 'spark', caps: false, smooth: 10 })); const S = r * 0.13; b.hull([[1, 1, 1], [-1, 1, 1], [1, -1, 1], [1, 1, -1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1]].map(v => [...v.map(x => x / 1.732), S]), { at: e, mat: 'spark', smooth: 5 }); }
    });
    if (p.mark !== 'none') b.group([0, r * 0.985, 0], [-10, 8, 0], () => { const s = r * 0.5; b.cyl(s * 0.86, r * 0.16, b.seg(18, 10), { at: [0, 0, r * 0.945], rot: [90, 0, 0], mat: 'cap', bev: r * 0.02 }); PS.mark(b, p.mark, s * 1.02, { at: [0, 0, r * 1.025 + 0.0015], mat: 'mark' }); });
    const n = p.spikes; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, f = i * 2.399963, c = Math.sqrt(1 - y * y), D = [cos(f) * c, y, sin(f) * c]; if (D[1] > 0.86 || D[1] < -0.8 || (p.mark !== 'none' && D[2] > 0.8)) continue; b.group([D[0] * r * 0.97, r + D[1] * r * 0.97, D[2] * r * 0.97], [Math.acos(D[1]) * 180 / PI, Math.atan2(D[0], D[2]) * 180 / PI, 0], () => { b.cyl(r * 0.13, r * 0.06, 8, { at: [0, r * 0.03, 0], mat: 'cap' }); b.lathe([[r * 0.09, r * 0.05], [0, r * 0.36]], b.seg(8, 6), { mat: 'spike', caps: false }); }); }
  }
});

prop({
  id: 'lever', name: 'Lever', cat: 'Gameplay', style: { wonk: 0.1 },
  params: [R('s', 'Size', 0.2, 1, 0.05, 0.5, 'm'), R('angle', 'Handle angle', -55, 55, 5, -35, '°'), R('l', 'Handle length', 0.5, 1.6, 0.05, 1), S('mount', 'Mount', { floor: 'Floor', wall: 'Wall' }, 'floor'), T('marks', 'On and off marks', true)],
  colors: { base: ['Base', '#5f6b76', 0.6, 0.4], plate: ['Plate', '#434c55', 0.6, 0.4], metal: ['Metal', '#b9c0c6', 0.35, 0.85], knob: ['Knob', '#e24434', 0.35], on: ['On', '#6fd15a', 0.5, 0, 0.7], off: ['Off', '#e8a23a', 0.5, 0, 0.3], slot: ['Slot', '#1e2226', 1] },
  make(b, p) {
    const s = p.s, h = s * 0.32, piv = h * 0.62, W = s, D = s * 0.52, all = () => {
      b.box(W * 1.14, s * 0.07, D * 1.24, { at: [0, s * 0.035, 0], mat: 'plate', bev: s * 0.016 }); b.box(W * 0.94, h, D, { at: [0, h / 2 + s * 0.03, 0], mat: 'base', top: [0.88, 0.84], bev: s * 0.03 }); const T0 = h + s * 0.03;
      b.box(W * 0.6, s * 0.03, s * 0.2, { at: [0, T0 + s * 0.004, 0], mat: 'plate', bev: s * 0.009 }); b.decal([[-W * 0.26, -s * 0.045], [W * 0.26, -s * 0.045], [W * 0.26, s * 0.045], [-W * 0.26, s * 0.045]], { at: [0, T0 + s * 0.0205, 0], rot: [-90, 0, 0], mat: 'slot' });
      for (const x of [1, -1]) for (const z of [1, -1]) b.stud(s * 0.03, [x * W * 0.51, s * 0.07, z * D * 0.54], 'y', { seg: 6 });
      if (p.marks) for (const x of [1, -1]) b.cyl(s * 0.038, s * 0.03, b.seg(10, 6), { at: [x * W * 0.355, T0 + s * 0.006, 0], mat: x > 0 ? 'on' : 'off', bev: s * 0.008 });
      b.group([0, T0 - s * 0.16, D * 0.455], [-9, 0, 0], () => { for (const x of [-0.24, 0.24]) b.box(W * 0.3, h * 0.42, s * 0.03, { at: [x * W, 0, 0], mat: 'plate', bev: s * 0.009 }); });
    };
    const put = fn => p.mount === 'wall' ? b.group([0, s * 0.72, 0], [90, 0, 90], fn) : fn(); put(all);
    const L = s * 0.92 * p.l, hand = () => { b.cyl(s * 0.035, L, b.seg(10, 6), { at: [0, L / 2, 0], mat: 'metal', bev: 0 }); b.cyl(s * 0.055, s * 0.05, b.seg(10, 6), { at: [0, L * 0.94, 0], mat: 'metal' }); const k = [5, 7, 10][b.detail], P = [], r = s * 0.105; for (let i = 0; i <= k; i++) { const a = -1.2 + (PI / 2 + 1.2) * i / k; P.push([i === k ? 0 : cos(a) * r, L + s * 0.06 + sin(a) * r]); } b.lathe(P, b.seg(14, 8), { mat: 'knob', caps: false, smooth: 80 }); };
    if (p.mount === 'wall') b.moving('Handle', [-piv - s * 0.03, s * 0.72, 0], [0, 0, 90 + p.angle], hand); else b.moving('Handle', [0, piv, 0], [0, 0, -p.angle], hand);
  }
});

prop({
  id: 'button', name: 'Pressure plate', cat: 'Gameplay', style: { wonk: 0.4 },
  params: [R('s', 'Size', 0.4, 2.4, 0.1, 1.2, 'm'), S('shape', 'Shape', { square: 'Square', round: 'Round', hex: 'Hexagon' }, 'square'), R('down', 'Pressed', 0, 1, 0.05, 0), R('stones', 'Frame stones', 2, 6, 1, 3), S('mark', 'Symbol', { star: 'Star', arrow: 'Arrow', bolt: 'Bolt', cross: 'Plus', warning: 'Warning', none: 'None' }, 'star'), T('glow', 'Glowing edge', true)],
  colors: { stone: ['Frame', '#97938b', 0.95], plate: ['Plate', '#c9c3b4', 0.9], mark: ['Symbol', '#e9a13b', 0.6, 0, 0.3], glow: ['Glow', '#5fe0ff', 0.4, 0, 1.4], base: ['Base', '#57544f', 1] },
  make(b, p) {
    const s = p.s, h = 0.1, f = s * 0.13, q = b.fork(), ps = s - f * 2 - 0.02;
    if (p.shape === 'square') { b.box(s - f, h * 0.4, s - f, { at: [0, h * 0.2, 0], mat: 'base', bev: 0 }); for (let k = 0; k < 4; k++) b.group([0, 0, 0], [0, k * 90, 0], () => { const n = p.stones, L = (s - f) / n; for (let i = 0; i < n; i++) b.box(L - 0.008, h * (1 + q.sym(0.12) * b.wonk), f - 0.004, { at: [-s / 2 + L * (i + 0.5), h / 2, s / 2 - f / 2], rot: [0, q.sym(1) * b.wonk, 0], mat: 'stone', tint: q.sym(1), bev: 0.016 }); }); }
    else { const n = p.shape === 'hex' ? 6 : p.stones * 4, R1 = s / 2, r0 = R1 - f; b.cyl(R1 - f * 0.5, h * 0.4, p.shape === 'hex' ? 6 : b.seg(24, 12), { at: [0, h * 0.2, 0], mat: 'base', bev: 0 }); for (let i = 0; i < n; i++) { const a0 = PI * 2 * i / n + 0.006 / R1, a1 = PI * 2 * (i + 1) / n - 0.006 / R1, m = p.shape === 'hex' ? 1 : max(1, round(8 / p.stones / 2) + b.detail - 1), O = []; for (let j = 0; j <= m; j++) { const a = lerp(a0, a1, j / m); O.push([sin(a) * R1, -cos(a) * R1]); } for (let j = m; j >= 0; j--) { const a = lerp(a0, a1, j / m); O.push([sin(a) * r0, -cos(a) * r0]); } const H = h * (1 + q.sym(0.12) * b.wonk); b.extrude(O, H, { at: [0, H / 2, 0], rot: [-90, 0, 0], mat: 'stone', tint: q.sym(1), bev: 0.014 }); } }
    const hh = h * 0.8, y = h * 0.45 + h * 0.75 * (1 - p.down) - (p.down * h * 0.05); const n = p.shape === 'hex' ? 6 : b.seg(24, 12), shape = (k, H, Y, m) => p.shape === 'square' ? b.box(ps * k, H, ps * k, { at: [0, Y, 0], mat: m, bev: 0.018 }) : b.cyl(ps / 2 * k * (p.shape === 'hex' ? 0.985 : 1), H, n, { at: [0, Y, 0], mat: m, bev: 0.018, smooth: p.shape === 'hex' ? 50 : 62 });
    b.moving('Plate', [0, y, 0], [0, 0, 0], () => { shape(1, hh, 0, 'plate'); if (p.glow) { if (p.shape === 'square') for (let k = 0; k < 4; k++) b.group([0, hh / 2 + 0.0015, 0], [-90, k * 90, 0], () => { const a = ps * 0.42, c = ps * 0.39; b.decal([[-a, -a], [a, -a], [c, -c], [-c, -c]], { mat: 'glow' }); }); else { const a = ps * 0.43, c = ps * 0.4; for (let i = 0; i < n; i++) { const u = PI * 2 * i / n, v = PI * 2 * (i + 1) / n; b.decal([[sin(u) * a, -cos(u) * a], [sin(v) * a, -cos(v) * a], [sin(v) * c, -cos(v) * c], [sin(u) * c, -cos(u) * c]], { at: [0, hh / 2 + 0.0015, 0], rot: [-90, 0, 0], mat: 'glow' }); } } } PS.marks[p.mark] && PS.marks[p.mark].forEach(m => b.extrude(m.map(v => [v[0] * ps * 0.56, v[1] * ps * 0.56]), 0.03, { at: [0, hh / 2 + 0.004, 0], rot: [-90, 0, 0], mat: 'mark', bev: 0.007, back: false })); });
  }
});

prop({
  id: 'sign', name: 'Signpost', cat: 'Gameplay', style: { wonk: 0.8, wear: 0.5 },
  params: [R('h', 'Height', 0.8, 3, 0.1, 1.8, 'm'), R('boards', 'Boards', 1, 4, 1, 2), R('w', 'Board length', 0.4, 1.4, 0.05, 0.85, 'm'), S('shape', 'Board shape', { arrow: 'Arrow', board: 'Notice board' }, 'arrow'), R('turn', 'Board spread', 0, 90, 5, 20, '°'), S('mark', 'Painted mark', { none: 'None', arrow: 'Arrow', star: 'Star', warning: 'Warning', flame: 'Flame', cross: 'Plus' }, 'none'), T('rocks', 'Stones at the base', true), T('rope', 'Rope', true)],
  colors: { wood: ['Boards', '#cc9458', 0.9], frame: ['Post', '#8f5e33', 0.9], woodDark: ['Grain and letters', '#4b2d17', 0.95], stone: ['Stones', '#94999b', 0.95], rope: ['Rope', '#dcc28e', 0.95], metal: ['Nails', '#686e75', 0.5, 0.8] },
  make(b, p) {
    const { h, w } = p, q = b.fork(), ps = 0.11, bh = min(0.28, h * 0.6 / p.boards * 0.86);
    b.group([0, 0, 0], [q.sym(2) * b.wonk, 0, q.sym(3) * b.wonk], () => {
      b.plank(h, ps, ps, { at: [0, h / 2, 0], rot: [0, 0, 90], mat: 'frame', both: true, bev: 0.016 }); b.box(ps * 0.98, 0.06, ps * 0.98, { at: [0, h + 0.022, 0], mat: 'frame', top: [0.35, 0.35], bev: 0.008 });
      const big = p.shape === 'board'; for (let i = 0; i < (big ? 1 : p.boards); i++) {
        const y = h * 0.92 - bh / 2 - i * bh * 1.22, dir = i % 2 ? -1 : 1, a = (i - (p.boards - 1) / 2) * p.turn + q.sym(4) * b.wonk;
        if (big) { const H = min(h * 0.45, w * 0.7), n = max(2, p.boards + 1), k = H / n; b.group([0, h * 0.94 - H / 2, ps / 2 + 0.03], [0, 0, q.sym(2) * b.wonk], () => { for (let j = 0; j < n; j++) b.plank(w, k * 0.96, 0.035, { at: [0, -H / 2 + k * (j + 0.5), 0], both: true }); for (const x of [-1, 1]) b.plank(H * 1.04, 0.08, 0.03, { at: [x * w * 0.4, 0, -0.032], rot: [0, 180, 90], mat: 'frame', grain: false }); if (p.mark !== 'none') PS.mark(b, p.mark, H * 0.66, { at: [0, 0, 0.026], mat: 'woodDark' }); else for (let j = 0; j < 3; j++) { const L = w * [0.62, 0.7, 0.4][j]; b.decal([[-w * 0.36, -0.012], [-w * 0.36 + L, -0.014], [-w * 0.36 + L, 0.012], [-w * 0.36, 0.014]], { at: [0, H * (0.24 - j * 0.24), 0.026], mat: 'woodDark' }); } }); continue; }
        b.group([0, y, 0], [0, a, 0], () => b.group([dir * w * 0.12, 0, ps / 2 + 0.026], [0, 0, q.sym(5) * b.wonk], () => {
          const W = w / 2, H = bh / 2, t = 0.04, n = q.range(0.04, 0.1) * b.wear * 2, O = [[-W, -H], [-W * 0.3, -H], [W - H * 1.15, -H * 1.02], [W, q.sym(0.01)], [W - H * 1.15, H * 1.02], [W * 0.1, H * 0.98], [W * 0.1 - n, H * (1 - n * 3)], [W * 0.1 - n * 2, H], [-W, H], [-W + H * 0.5, H * 0.1]];
          b.canChip = true; if (!b.chips) O.splice(5, 3); // the notch in the top edge
          const X = O.map(v => [v[0] * dir, v[1]]); b.extrude(dir < 0 ? X.reverse() : X, t, { mat: 'wood', tint: q.sym(1), bev: 0.009 });
          for (const v of [-0.4, 0.4]) b.stud(0.012, [-dir * w * 0.12 + q.sym(0.01), v * H, t / 2], 'z');
          if (p.mark !== 'none') PS.mark(b, p.mark, bh * 0.62, { at: [dir * w * 0.12, 0, t / 2 + 0.0015], mat: 'woodDark', rot: [0, 0, p.mark === 'arrow' ? -90 * dir : 0] });
          else { let x = -W * 0.34; const e = W * 0.5; while (x < e) { const L = q.range(0.05, 0.13) * w; b.decal([[x, -bh * 0.09], [min(e, x + L), -bh * 0.1], [min(e, x + L), bh * 0.08], [x, bh * 0.1]].map(v => [v[0] + (dir < 0 ? -W * 0.12 : 0), v[1]]), { at: [0, 0, t / 2 + 0.0015], mat: 'woodDark' }); x += L + w * 0.03; } }
        }));
      }
      if (p.rope) { const y = h * 0.28; for (let i = 0; i < 4; i++) b.ring(ps * 0.7, 0.013, 8, b.detail ? 5 : 4, { at: [0, y + i * 0.024, 0], phase: 22.5 + i * 3, mat: 'rope', smooth: 80 }); b.sweep([[ps * 0.4, y + 0.03, ps * 0.62], [ps * 0.5, y - 0.02, ps * 0.8], [ps * 0.42, y - 0.12, ps * 0.68]], 0.011, 5, { mat: 'rope' }); }
    });
    if (p.rocks) { const n = 6; for (let i = 0; i < n; i++) { const a = PI * 2 * i / n + q.sym(0.3), s = q.range(0.07, 0.13); b.group([cos(a) * (ps * 0.7 + s * 0.75), s * 0.35, sin(a) * (ps * 0.7 + s * 0.75)], [q.sym(20), q.range(0, 360), q.sym(20)], () => PS.rock(b, q, s, s * 0.75, 9, 'stone')); } }
  }
});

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

prop({
  id: 'ramp', name: 'Wooden ramp', cat: 'Gameplay', style: { wonk: 0.5, wear: 0.4 },
  params: [R('l', 'Length', 0.6, 4, 0.1, 1.8, 'm'), R('w', 'Width', 0.5, 3, 0.1, 1.2, 'm'), R('h', 'Height', 0.2, 2, 0.05, 0.7, 'm'), R('boards', 'Boards', 3, 14, 1, 7), S('dir', 'Board direction', { across: 'Across', along: 'Along' }, 'across'), T('cleats', 'Grip strips', true), T('lip', 'Metal lip', true), T('sides', 'Closed sides', false)],
  colors: { wood: ['Boards', '#cb9354', 0.9], frame: ['Frame', '#976236', 0.9], woodDark: ['Grain', '#54331a', 0.95], metal: ['Metal', '#7d858d', 0.45, 0.8], paint: ['Grip strips', '#f0b638', 0.7] },
  make(b, p) {
    const { l, w, h } = p, a = Math.atan2(h, l) * 180 / PI, S0 = hypot(l, h), t = 0.04, fr = 0.09;
    // Ramp climbs towards -z; the high end is at the back
    b.group([0, 0, l / 2], [-90 + a, 0, 0], () => { // local y runs up the slope, z is the outward normal
      const n = p.boards; if (p.dir === 'across') for (let i = 0; i < n; i++) b.plank(w, S0 / n * 0.965, t, { at: [0, S0 / n * (i + 0.5), -t / 2], both: true }); else for (let i = 0; i < n; i++) b.plank(S0, w / n * 0.965, t, { at: [-w / 2 + w / n * (i + 0.5), S0 / 2, -t / 2], rot: [0, 0, 90], both: true });
      if (p.cleats) { const k = max(2, round(S0 / 0.4)); for (let i = 0; i < k; i++) b.box(w * 0.76, 0.045, 0.022, { at: [0, S0 * (i + 0.6) / k, 0.009], mat: 'paint', bev: 0.006 }); }
      if (p.lip) b.box(w * 1.01, 0.13, 0.014, { at: [0, 0.05, 0.004], mat: 'metal', bev: 0.004 });
      for (const x of [-1, 0, 1]) b.plank(S0 * 0.93, fr, 0.06, { at: [x * (w / 2 - 0.05), S0 * 0.535, -t - fr / 2], rot: [90, 0, 90], mat: 'frame', both: true, grain: false, chips: false, wonk: 0.2 });
    });
    const H = h - t - 0.02; for (const x of [-1, 0, 1]) { const X = x * (w / 2 - 0.05); for (const [z, k] of [[-l / 2 + 0.06, 1], [0, 0.5]]) { const y = (h * (0.5 - z / l)) - t * 1.6; if (y > 0.14) b.plank(y, fr, 0.065, { at: [X, y / 2, z], rot: [90, 0, 90], mat: 'frame', both: true, chips: false, wonk: 0.2 }); } if (x) b.plank(l * 0.86, fr, 0.05, { at: [X + x * 0.012, fr / 2, -l * 0.05], rot: [0, 90 * x, 0], mat: 'frame', both: true, chips: false }); }
    if (H > 0.35) { const L = hypot(w - 0.1, H - 0.12), g = Math.atan2(H - 0.12, w - 0.1) * 180 / PI; b.plank(L, 0.08, 0.03, { at: [0, H / 2, -l / 2 + 0.012], rot: [0, 180, g], mat: 'frame', both: true, wonk: 0.2 }); b.plank(w, 0.09, 0.035, { at: [0, 0.05, -l / 2 + 0.012], rot: [0, 180, 0], mat: 'frame', both: true, wonk: 0.2 }); }
    if (p.sides) for (const x of [1, -1]) b.extrude([[-l / 2 + 0.16, 0.012], [l / 2 - 0.02, 0.012], [l / 2 - 0.02, h - t - 0.03]], 0.02, { at: [x * (w / 2 - 0.008), 0, 0], rot: [0, 90, 0], mat: 'wood', bev: 0.004, tint: x * 0.5 });
  }
});

prop({
  id: 'flag', name: 'Checkpoint flag', cat: 'Gameplay', style: { wonk: 0.3, grad: 0.3 },
  params: [R('h', 'Height', 0.8, 4, 0.1, 2.2, 'm'), R('w', 'Flag length', 0.3, 1.6, 0.05, 0.9, 'm'), R('fh', 'Flag height', 0.2, 1, 0.05, 0.55, 'm'), S('shape', 'Flag shape', { swallow: 'Swallowtail', tri: 'Pennant', rect: 'Banner' }, 'swallow'), R('wave', 'Wave', 0, 1, 0.05, 0.6), S('check', 'Pattern', { stripe: 'Stripe', checker: 'Checkers', none: 'Plain' }, 'stripe'), T('stones', 'Stone base', true)],
  colors: { cloth: ['Flag', '#e0443a', 0.9], cloth2: ['Pattern', '#fff3dc', 0.9], pole: ['Pole', '#a9743f', 0.85], ball: ['Finial', '#ffc83a', 0.3, 0.75], stone: ['Stones', '#969b9c', 0.95] },
  make(b, p) {
    const { h, w, fh } = p, r = 0.028, q = b.fork(), sg = b.seg(8, 6);
    b.cyl(r * 1.15, h, sg, { r2: r * 0.85, at: [0, h / 2, 0], mat: 'pole', bev: 0.005 }); const P = [], k = [5, 7, 10][b.detail]; for (let i = 0; i <= k; i++) { const a = -PI / 2 + PI * i / k; P.push([i % k ? cos(a) * r * 2.1 : 0, h + r * 1.8 + sin(a) * r * 2.1]); } b.lathe(P, b.seg(12, 8), { mat: 'ball', caps: false, smooth: 80 });
    const nx = [6, 10, 16][b.detail], ny = 4, y1 = h * 0.96, V = [], F = [], t = 0.012; const pt = (u, v, z) => { // u along, v 0..1 from the bottom
      let H = fh; const vv = v - 0.5; if (p.shape === 'tri') H = fh * lerp(1, 0.04, u); let x = u * w; if (p.shape === 'swallow' && u > 0.65) x -= (u - 0.65) / 0.35 * w * 0.24 * (1 - abs(vv) * 2); const A = p.wave * w * 0.11 * Math.pow(u, 0.7); return [r * 0.8 + x * (1 - p.wave * 0.06), y1 - fh / 2 + vv * H - u * u * fh * 0.12 * (1 - p.wave * 0.5) + sin(u * 5 + 1) * A * 0.15, sin(u * 7.5 + vv * 0.9) * A + z]; };
    const id = (i, j, s) => s * (nx + 1) * (ny + 1) + i * (ny + 1) + j; for (const s of [t / 2, -t / 2]) for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) V.push(pt(i / nx, j / ny, s));
    const slot = (i, j) => p.check === 'checker' ? ((Math.floor(i / nx * 6) + j) % 2 ? 'cloth2' : 'cloth') : p.check === 'stripe' ? (j === 1 || j === 2 ? (i / nx < 0.82 || p.shape === 'rect' ? 'cloth2' : 'cloth') : 'cloth') : 'cloth';
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { F.push({ v: [id(i, j, 0), id(i + 1, j, 0), id(i + 1, j + 1, 0), id(i, j + 1, 0)], s: slot(i, j) }); F.push({ v: [id(i, j, 1), id(i, j + 1, 1), id(i + 1, j + 1, 1), id(i + 1, j, 1)], s: slot(i, j) }); }
    for (let i = 0; i < nx; i++) { F.push({ v: [id(i, 0, 1), id(i + 1, 0, 1), id(i + 1, 0, 0), id(i, 0, 0)] }, { v: [id(i, ny, 0), id(i + 1, ny, 0), id(i + 1, ny, 1), id(i, ny, 1)] }); } for (let j = 0; j < ny; j++) F.push({ v: [id(nx, j, 0), id(nx, j, 1), id(nx, j + 1, 1), id(nx, j + 1, 0)] }, { v: [id(0, j, 1), id(0, j, 0), id(0, j + 1, 0), id(0, j + 1, 1)] });
    b.push(V, F, { mat: 'cloth', smooth: 60 }); for (const v of [0.08, 0.92]) b.ring(r * 1.05, r * 0.3, 8, 4, { at: [0, y1 - fh + fh * v, 0], mat: 'ball' });
    if (p.stones) { const n = 7; for (let i = 0; i < n; i++) { const a = PI * 2 * i / n + q.sym(0.25), s = q.range(0.09, 0.15); b.group([cos(a) * s * 1.05, s * 0.4, sin(a) * s * 1.05], [q.sym(20), q.range(0, 360), q.sym(20)], () => PS.rock(b, q, s, s * 0.8, 9, 'stone')); } }
  }
});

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
  id: 'target', name: 'Shooting target', cat: 'Gameplay', style: { wonk: 0.5 },
  params: [R('r', 'Radius', 0.2, 1, 0.05, 0.45, 'm'), R('rings', 'Rings', 2, 6, 1, 4), R('h', 'Stand height', 0.6, 2.2, 0.1, 1.2, 'm'), R('t', 'Thickness', 0.03, 0.3, 0.01, 0.1, 'm'), R('arrows', 'Arrows', 0, 6, 1, 2), T('stand', 'Stand', true)],
  colors: { ring1: ['Rings', '#e34a37', 0.8], ring2: ['Alternate rings', '#fbf3e2', 0.85], edge: ['Edge', '#c99a55', 0.95], wood: ['Stand', '#a87240', 0.9], woodDark: ['Grain', '#54331a', 0.95], shaft: ['Arrow', '#d9b98a', 0.85], feather: ['Feathers', '#4aa3c7', 0.8] },
  make(b, p) {
    const { r, t } = p, n = b.seg(24, 12), y = p.stand ? p.h : r, q = b.fork(), k = p.rings;
    b.group([0, y, 0], [p.stand ? -8 : 0, 0, 0], () => {
      b.cyl(r, t, n, { rot: [90, 0, 0], mat: 'edge', bev: t * 0.18 }); for (let i = 0; i < k; i++) { const a = r * 0.93 * (1 - i / k), z = t / 2 + 0.004 + i * 0.005, m = (k - i) % 2 ? 'ring1' : 'ring2'; if (i < k - 1) { const c = r * 0.93 * (1 - (i + 1) / k) * 0.97; b.lathe([[a, z - 0.006], [a * 0.995, z], [c, z]], n, { rot: [90, 0, 0], mat: m, caps: false, smooth: 30 }); } else b.lathe([[a, z - 0.006], [a * 0.98, z]], n, { rot: [90, 0, 0], mat: m, caps: 'top', smooth: 30 }); }
      for (let i = 0; i < p.arrows; i++) { const a = q.range(0, 6.28), R1 = Math.sqrt(q.next()) * r * 0.7, L = max(0.35, r * 0.95); b.group([cos(a) * R1, sin(a) * R1, t / 2 - 0.01], [q.sym(14), q.sym(14), q.range(0, 90)], () => { b.cyl(0.009, L, b.seg(6, 5), { at: [0, 0, L / 2], rot: [90, 0, 0], mat: 'shaft', bev: 0 }); for (let j = 0; j < 3; j++) b.group([0, 0, L * 0.86], [0, 0, j * 120], () => b.extrude([[0, -L * 0.13], [0, L * 0.13], [0.004, L * 0.13], [0.032, L * 0.1], [0.032, -L * 0.04]].map(v => [v[0] + 0.006, v[1]]).reverse(), 0.004, { rot: [90, 0, 0], mat: 'feather', bev: 0 })); }); }
    });
    if (p.stand) { const H = p.h + r * 0.62; for (const s of [1, -1]) b.plank(H * 1.05, 0.08, 0.05, { at: [s * r * 0.55, H * 0.5, -t / 2 - 0.07 - H * 0.02], rot: [-9, 0, 90 + s * 9], both: true }); b.plank(H * 1.02, 0.07, 0.05, { at: [0, H * 0.47, -t / 2 - 0.1 - H * 0.24], rot: [18, 0, 90], both: true }); b.plank(r * 1.7, 0.08, 0.04, { at: [0, p.h - r * 1.08, -t / 2 - 0.03 + r * 0.1], both: true }); }
    PS.drop(b);
  }
});
})();
