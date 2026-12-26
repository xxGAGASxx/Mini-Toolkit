/* Industrial: pipeline, ventilation pipes, steel beams, conveyor, generator, vent fan, control panel, storage tank,
 * warehouse shelf, IBC tank, fuse box, trash bags, wheelbarrow, hand truck,
 * cement bags, gas tank */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, ball, quad, circle, loft } = PS;
const { min, max, sin, cos, PI, round, abs, hypot, floor, sqrt } = Math;
const flange = (b, r, t, o, bolts) => b.group(o.at, o.rot, () => { b.cyl(r, t, b.seg(18, 10), { mat: 'flange', bev: t * 0.2 }); if (b.detail) for (let i = 0; i < bolts; i++) { const a = PI * 2 * (i + 0.5) / bolts; for (const s of [1, -1]) b.stud(r * 0.09, [sin(a) * r * 0.84, s * t / 2, cos(a) * r * 0.84], s > 0 ? 'y' : '-y', { mat: 'bolt' }); } });
/* Round gauge facing +z. v is the needle position, 0..1. */
const gauge = (b, r, v, o) => b.group(o.at, o.rot, () => { b.cyl(r, r * 0.5, b.seg(16, 9), { at: [0, 0, r * 0.25], rot: [90, 0, 0], mat: 'metal', bev: r * 0.1 }); b.decal(circle(r * 0.8, b.seg(16, 9)), { at: [0, 0, r * 0.5 + 0.0008], mat: 'dial' }); const n = 5; for (let i = 0; i < n; i++) { const a = lerp(220, -40, i / (n - 1)) * PI / 180; quad(b, r * 0.18, r * 0.07, { at: [cos(a) * r * 0.62, sin(a) * r * 0.62, r * 0.5 + 0.0018], rot: [0, 0, a * 180 / PI], mat: i === n - 1 ? 'red' : 'ink' }); } const a = lerp(220, -40, v); b.group([0, 0, r * 0.5 + 0.0028], [0, 0, a], () => b.decal([[-r * 0.12, -r * 0.05], [r * 0.6, 0], [-r * 0.12, r * 0.05]], { mat: 'red' })); });
const wheel = (b, r, o) => { b.ring(r, r * 0.12, b.seg(16, 9), b.detail ? 6 : 4, { mat: 'wheel' }); for (let i = 0; i < 3; i++) b.cyl(r * 0.075, r * 1.96, b.seg(7, 5), { rot: [90, i * 60, 0], mat: 'wheel', bev: 0 }); b.cyl(r * 0.24, r * 0.3, b.seg(10, 7), { mat: 'wheel', bev: r * 0.04 }); };

/* Pipes in a 90 degree turn or a cross. Every leg is built along its own +x, away from the joint, and turned into place.
 * In a turn, l is the length of each leg up to the outer corner; in a cross it is the full length of both pipes. */
const branches = (b, p, h, o) => {
  const { r } = p, { br, gap, seg } = o, turn = p.plan === 'turn', n = turn ? p.pipes : 1, dy = p.ends === 'down' ? -1 : p.ends === 'up' ? 1 : 0, up = dy > 0 ? h * 0.7 + br : h, c = 3 + b.detail * 2;
  const far = br + (n - 1) * gap, x0 = turn ? 0 : r * 2.3, X = max(turn ? p.l - far : p.l / 2, x0 + (dy ? br * 1.1 : 0) + r * 4.6), x1 = X - (dy ? br * 1.1 : r * 0.2), free = x1 - x0, many = max(1, round(free / (r * 14))), mid = x0 + free * (floor((many - 1) / 2) + 0.5) / many;
  const leg = (deg, job) => b.group([0, 0, 0], [0, deg, 0], () => {
    for (let k = 0; k < n; k++) {
      const z = turn ? (deg === 180 ? 1 : -1) * (br + k * gap) : 0, q = b.fork(), P = [[x0, 0, 0]];
      b.group([0, h, z], null, () => {
        if (dy) { for (let i = 0; i <= c; i++) { const a = PI / 2 * i / c; P.push([X - br + sin(a) * br, dy * (br - cos(a) * br), 0]); } P.push([X, dy * up, 0]); } else P.push([X, 0, 0]);
        b.sweep(P, r, seg, { mat: k % 2 ? 'pipe2' : 'pipe', up: [0, 0, 1], smooth: 70 });
        for (const x of [x0, x1]) flange(b, r * 1.5, r * 0.34, { at: [x, 0, 0], rot: [0, 0, 90] }, 8);
        for (let i = 1; i < many; i++) flange(b, r * 1.35, r * 0.4, { at: [x0 + free * i / many, 0, 0], rot: [0, 0, 90] }, 8);
        if (dy) flange(b, r * 1.55, r * 0.3, { at: [X, dy > 0 ? up - r * 0.15 : -h + r * 0.15, 0] }, 8); else b.group([X + 0.0008, 0, 0], [0, 90, 0], () => b.decal(circle(r * 0.8, seg), { mat: 'ink' }));
        if (k < n - 1) return; // the valve and the gauge sit on the outer pipe
        if (job === 'valve' && p.valve) b.group([mid, 0, 0], null, () => { o.valve(); const at = PS.apply(b.m, [0, r * 3.25, 0]); b.moving('ValveWheel', at, [0, p.turn, 0], () => wheel(b, r * 1.35)); });
        if (job === 'gauge' && p.gauge) b.group([mid, 0, 0], [0, 180, 0], () => o.dial(q));
      });
    }
    if (p.stands) for (const f of free > r * 12 ? [0.15, 0.85] : [0.85]) o.stand(x0 + free * f, turn ? (deg === 180 ? 1 : -1) * (br + far) / 2 : 0, (n - 1) * gap + r * 2.6);
  });
  if (turn) b.group([(X - far) / 2, 0, (far - X) / 2], null, () => {
    leg(180, 'gauge'); leg(-90, 'valve');
    for (let k = 0; k < n; k++) { const R = br + k * gap, m = c + k * 2; b.sweep(Array.from({ length: m + 1 }, (_, i) => { const a = PI / 2 * i / m; return [sin(a) * R, h, -cos(a) * R]; }), r, seg, { mat: k % 2 ? 'pipe2' : 'pipe', up: [0, 1, 0], smooth: 70 }); }
  });
  else {
    leg(0, 'valve'); leg(90); leg(180, 'gauge'); leg(270);
    for (const rot of [[0, 0, 90], [90, 0, 0]]) b.cyl(r * 1.16, x0 * 2, seg, { at: [0, h, 0], rot, mat: 'pipe', bev: 0, smooth: 70 });
  }
};

prop({
  id: 'pipeline', name: 'Pipes and valve', cat: 'Industrial', style: { wonk: 0.1, grad: 0.35, edge: 0.4 },
  params: [R('l', 'Length', 0.8, 6, 0.1, 2.2, 'm'), S('plan', 'Layout', { straight: 'Straight', turn: '90° turn', cross: 'Cross' }, 'straight'), R('r', 'Pipe radius', 0.04, 0.4, 0.01, 0.12, 'm'), R('h', 'Height', 0.2, 2, 0.05, 0.6, 'm'), S('ends', 'Ends', { straight: 'Straight', down: 'Into the ground', up: 'Upward' }, 'down'), Object.assign(R('pipes', 'Parallel pipes', 1, 3, 1, 1), { when: p => p.plan !== 'cross' }), T('valve', 'Valve', true), R('turn', 'Valve turn', 0, 360, 10, 20, '°'), T('gauge', 'Gauge', true), T('stands', 'Supports', true)],
  colors: { pipe: ['Pipes', '#4f8a5b', 0.45, 0.3], pipe2: ['Second pipe', '#c2703a', 0.5, 0.4], flange: ['Flanges', '#7f8b92', 0.4, 0.75], bolt: ['Bolts', '#b9c1c6', 0.35, 0.8], wheel: ['Valve wheel', '#d63c30', 0.45, 0.2], metal: ['Gauge case', '#d1a94c', 0.3, 0.8], dial: ['Dial', '#fbf6e8', 0.6], ink: ['Dial marks', '#2b2f33', 0.7], red: ['Needle', '#e0382c', 0.5], stand: ['Supports', '#59636b', 0.55, 0.4] },
  make(b, p) {
    const { l, r } = p, h = max(p.h, r * 1.6), n = p.pipes, seg = b.seg(16, 8), gap = r * 3.1, br = r * 1.9;
    const valve = () => { ball(b, r * 1.55, { rot: [0, 0, 90], mat: 'flange' }); b.cyl(r * 0.75, r * 1.1, b.seg(12, 8), { at: [0, r * 1.7, 0], mat: 'flange', bev: r * 0.08 }); b.cyl(r * 0.95, r * 0.24, 6, { at: [0, r * 2.2, 0], mat: 'flange', bev: r * 0.05, smooth: 25 }); b.cyl(r * 0.18, r * 1.1, 7, { at: [0, r * 2.8, 0], mat: 'bolt', bev: 0 }); for (const s of [1, -1]) b.cyl(r * 1.35, r * 0.3, seg, { at: [s * r * 1.3, 0, 0], rot: [0, 0, 90], mat: 'flange', bev: r * 0.05 }); };
    const dial = q => { b.cyl(r * 1.16, r * 0.5, seg, { rot: [0, 0, 90], mat: 'flange', bev: r * 0.06 }); b.cyl(r * 0.2, r * 1.2, 8, { at: [0, r * 1.5, 0], mat: 'metal', bev: 0 }); gauge(b, r * 0.95, q.range(0.3, 0.8), { at: [0, r * 2.7, -r * 0.2] }); };
    const stand = (x, z, W) => { for (const s of [1, -1]) b.box(r * 0.4, h, r * 0.4, { at: [x, h / 2, z + s * W / 2], mat: 'stand', bev: r * 0.06 }); b.box(r * 0.5, r * 0.4, W, { at: [x, h - r * 1.18, z], mat: 'stand', bev: r * 0.06 }); for (const s of [1, -1]) b.box(r * 1.1, r * 0.18, r * 1.1, { at: [x, r * 0.09, z + s * W / 2], mat: 'stand', bev: r * 0.04 }); };
    if (p.plan !== 'straight') { branches(b, p, h, { br, gap, seg, valve, dial, stand }); PS.drop(b); return; }
    for (let k = 0; k < n; k++) { const z = (k - (n - 1) / 2) * gap, m = k % 2 ? 'pipe2' : 'pipe', q = b.fork(); b.group([0, h, z], null, () => {
      const dy = p.ends === 'down' ? -1 : p.ends === 'up' ? 1 : 0, bend = dy !== 0, x = l / 2, P = [], c = 3 + b.detail * 2, up = p.ends === 'up' ? h * 0.7 + br : h; if (bend) { P.push([-x, dy * up, 0]); for (let i = 0; i <= c; i++) { const a = PI / 2 * i / c; P.push([-x + br - cos(a) * br, dy * (br - sin(a) * br), 0]); } for (let i = c; i >= 0; i--) { const a = PI / 2 * i / c; P.push([x - br + cos(a) * br, dy * (br - sin(a) * br), 0]); } P.push([x, dy * up, 0]); } else P.push([-x, 0, 0], [x, 0, 0]); b.sweep(P, r, seg, { mat: m, up: [0, 0, 1], smooth: 70 });
      const fl = [-1, 1].map(s => s * (x - (bend ? br * 1.1 : r * 0.2))); for (const u of fl) flange(b, r * 1.5, r * 0.34, { at: [u, 0, 0], rot: [0, 0, 90] }, 8); if (bend) for (const s of [1, -1]) flange(b, r * 1.55, r * 0.3, { at: [s * x, dy > 0 ? up - r * 0.15 : -h + r * 0.15, 0] }, 8); if (!bend) { for (const s of [1, -1]) b.group([s * (x + 0.0008), 0, 0], [0, s * 90, 0], () => b.decal(circle(r * 0.8, seg), { mat: 'ink' })); }
      const inner = l - (bend ? br * 2.4 : r * 0.8), many = round(inner / (r * 14)); for (let i = 1; i < many; i++) flange(b, r * 1.35, r * 0.4, { at: [-inner / 2 + inner * i / many, 0, 0], rot: [0, 0, 90] }, 8);
      if (p.valve && k === n - 1) { const vx = -inner * 0.16; b.group([vx, 0, 0], null, valve); }
      if (p.gauge && k === n - 1) { const gx = inner * 0.24; b.group([gx, 0, 0], null, () => dial(q)); }
    }); }
    if (p.valve) b.moving('ValveWheel', [-(l - (p.ends === 'straight' ? r * 0.8 : br * 2.4)) * 0.16, h + r * 3.25, (n - 1) / 2 * gap], [0, p.turn, 0], () => wheel(b, r * 1.35));
    if (p.stands) { const W = (n - 1) * gap + r * 2.6, xs = l > 1.6 ? [-l * 0.3, l * 0.3] : [l * 0.02]; for (const x of xs) stand(x, 0, W); }
    PS.drop(b);
  }
});

/* ---------- ventilation ducts ---------- */
/* Outline of a duct as [z, y] points, from the top centre towards +z. It has points at z = 0, where the arms of a cross meet.
 * g grows it on all sides (negative: the inside of the sheet metal). */
const ductLine = (b, p, g) => {
  if (p.shape === 'round') { const n = 4 * max(2, round(b.seg(20, 8) / 4)), r = p.w / 2 + g; return Array.from({ length: n }, (_, i) => [sin(PI * 2 * i / n) * r, cos(PI * 2 * i / n) * r]); }
  const w = p.w / 2 + g, h = p.dh / 2 + g, c = b.detail ? 0.012 : 0.001;
  return [[0, h], [w - c, h], [w, h - c], [w, c - h], [w - c, -h], [0, -h], [c - w, -h], [-w, c - h], [-w, h - c], [c - w, h]];
};
/* Hollow duct through a list of stations. A station turns an outline point into a place in the model. */
const ductShell = (b, p, stations, o) => {
  const lines = [ductLine(b, p, o.grow || 0), ductLine(b, p, o.inner == null ? -0.008 : o.inner)], n = lines[0].length, m = stations.length, V = [], F = [], id = (s, i, j) => (s * m + i) * n + j % n;
  for (const L of lines) for (const f of stations) for (const q of L) V.push(f(q[0], q[1]));
  for (let j = 0; j < n; j++) {
    const e = p.shape === 'rect' && j % 5 !== 0 && j % 5 !== 4 && j !== 2 && j !== 7 ? 1 : 0;
    for (let i = 0; i < m - 1; i++) { F.push({ v: [id(0, i, j), id(0, i, j + 1), id(0, i + 1, j + 1), id(0, i + 1, j)], e }); if (!o.solid) F.push({ v: [id(1, i + 1, j), id(1, i + 1, j + 1), id(1, i, j + 1), id(1, i, j)], s: 'inside' }); }
    if (!o.open) F.push({ v: [id(0, m - 1, j), id(0, m - 1, j + 1), id(1, m - 1, j + 1), id(1, m - 1, j)] }, { v: [id(1, 0, j), id(1, 0, j + 1), id(0, 0, j + 1), id(0, 0, j)] });
  }
  return b.push(V, F, { mat: o.mat || 'duct', tint: o.tint, smooth: 50 });
};
const across = x => (z, y) => [x, y, z];

prop({
  id: 'vent', name: 'Ventilation pipes', cat: 'Industrial', style: { wonk: 0, wear: 0, grad: 0.35, edge: 0.4 },
  params: [R('l', 'Length', 0.8, 10, 0.1, 3, 'm'), S('plan', 'Layout', { straight: 'Straight', turn: '90° turn', cross: 'Cross' }, 'straight'), S('shape', 'Shape', { rect: 'Rectangle', round: 'Circle' }, 'rect'), R('w', 'Width', 0.2, 1.4, 0.05, 0.6, 'm'), Object.assign(R('dh', 'Duct height', 0.15, 1.2, 0.05, 0.4, 'm'), { when: p => p.shape === 'rect' }),
    R('sec', 'Section length', 0.4, 2, 0.1, 1, 'm'), S('ends', 'Ends', { open: 'Open', grille: 'Grille', cap: 'Closed' }, 'grille'), R('vents', 'Side vents', 0, 4, 1, 1),
    S('mount', 'Mounting', { stand: 'Floor stands', hang: 'Ceiling hangers', none: 'None' }, 'stand'), Object.assign(R('h', 'Stand height', 0.1, 4, 0.05, 0.5, 'm'), { when: p => p.mount === 'stand' }), Object.assign(R('rod', 'Hanger length', 0.1, 3, 0.05, 0.4, 'm'), { when: p => p.mount === 'hang' })],
  colors: { duct: ['Ducts', '#b3bfc5', 0.35, 0.7], inside: ['Inside', '#4b565c', 0.7, 0.3], flange: ['Joints', '#8a979e', 0.4, 0.75], grille: ['Grilles', '#e3e8e8', 0.5, 0.3], dark: ['Behind side vents', '#20262a', 0.9], bolt: ['Bolts', '#5e686e', 0.4, 0.8], mount: ['Mounting', '#e0a02e', 0.55, 0.3] },
  make(b, p) {
    const { l, w } = p, rect = p.shape === 'rect', H = rect ? p.dh : w, W = w / 2, fl = 0.03, ft = 0.035, solid = p.ends === 'cap', y0 = p.mount === 'stand' ? p.h : 0, cy = y0 + H / 2, q = b.fork(1);
    const bolts = (x, out) => { const at = rect ? [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(c => [c[0] * (W + fl * 0.3), c[1] * (H / 2 + fl * 0.3)]) : circle(W + fl * 0.5, max(4, round(w * 9)), 0.5); for (const c of at) for (const s of [1, -1]) if (s !== out) b.stud(0.0095, [x + s * ft / 2, c[1], c[0]], s > 0 ? 'x' : '-x', { mat: 'bolt' }); };
    /* Flange between two sections. At an end, `out` is the side left without bolts, so that copies join up. */
    const joint = (x, out) => { ductShell(b, p, [across(x - ft / 2), across(x + ft / 2)], { grow: fl, inner: 0, solid: true, mat: 'flange' }); bolts(x, out); };

    /* Slats across a duct opening or a side vent of size a x c, facing +z. */
    const slats = (a, c, round_) => { const n = max(2, round(c / [0.11, 0.075, 0.05][b.detail])); for (let i = 0; i < n; i++) { const y = c * ((i + 0.5) / n - 0.5), L = round_ ? 2 * sqrt(max(0, c * c / 4 - y * y)) : a; if (L > 0.04) b.box(L, 0.006, c / n * 0.8, { at: [0, y, 0], rot: [38, 0, 0], mat: 'grille', bev: 0 }); } };
    const end = (x, s) => {
      if (!solid) { joint(x - s * ft / 2, s); if (p.ends === 'grille') b.group([x - s * 0.035, 0, 0], [0, s * 90, 0], () => { slats(w - 0.012, H - 0.012, !rect); if (w > 0.35) for (const u of w > 0.8 ? [-0.25, 0, 0.25] : [0]) b.box(0.014, 2 * (rect ? H / 2 : sqrt(W * W - u * u * w * w)) - 0.012, 0.012, { at: [u * w, 0, 0.022], mat: 'grille', bev: 0 }); }); return; }
      joint(x - s * (ft / 2 + 0.014), s); const O = ductLine(b, p, fl - 0.004).reverse(); b.extrude(O, 0.014, { at: [x - s * 0.007, 0, 0], rot: [0, 90, 0], mat: 'duct', bev: 0.003, smooth: 30 });
      b.group([x, 0, 0], [0, s * 90, 0], () => { const k = min(w, H) * 0.34; b.box(k, 0.022, 0.022, { at: [0, 0, 0.03], mat: 'flange', bev: 0.005 }); for (const u of [1, -1]) b.box(0.022, 0.022, 0.034, { at: [u * (k / 2 - 0.011), 0, 0.015], mat: 'flange', bev: 0 }); });
    };
    /* Raised panel that stiffens one flat side of a section. */
    const panel = (a, c, o) => { const k = min(a, c) * 0.035, x = a / 2, y = c / 2; if (min(a, c) > 0.06) b.push([[-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], [0, 0, k]], [{ v: [0, 1, 4] }, { v: [1, 2, 4] }, { v: [2, 3, 4] }, { v: [3, 0, 4] }], Object.assign({ mat: 'duct', smooth: 1 }, o)); };
    const sideVent = (x, a, s) => {
      const c = rect ? min(H * 0.62, 0.45) : min(w * 0.5, 0.45), f = min(0.03, c * 0.16), face = W + 0.022, deep = face - (rect ? W : sqrt(W * W - (c / 2) ** 2)) + 0.008, O = { mat: 'grille', bev: 0.004 };
      b.group([x, 0, s * face], [0, s > 0 ? 0 : 180, 0], () => {
        for (const u of [1, -1]) { b.box(a, f, deep, Object.assign({ at: [0, u * (c - f) / 2, -deep / 2] }, O)); b.box(f, c - f * 2, deep, Object.assign({ at: [u * (a - f) / 2, 0, -deep / 2] }, O)); }
        quad(b, a - f, c - f, { at: [0, 0, 0.002 - 0.022], mat: 'dark' }); b.group([0, 0, -0.009], null, () => { const n = max(2, round((c - f * 2) / 0.06)); for (let i = 0; i < n; i++) b.box(a - f * 2, 0.005, 0.024, { at: [0, (c - f * 2) * ((i + 0.5) / n - 0.5), 0], rot: [40, 0, 0], mat: 'grille', bev: 0 }); });
        for (const u of [1, -1]) for (const v of [1, -1]) b.stud(0.006, [u * (a - f) / 2, v * (c - f) / 2, 0], 'z', { mat: 'bolt' });
      });
    };
    const mount = x => {
      const z = W + 0.075, t = 0.04; if (!rect) ductShell(b, p, [across(x - 0.03), across(x + 0.03)], { grow: 0.008, inner: 0, solid: true, mat: 'mount' });
      if (p.mount === 'stand') {
        b.box(t, t, z * 2 + t, { at: [x, -H / 2 - t / 2, 0], mat: 'mount', bev: 0.005 });
        for (const s of [1, -1]) { b.box(t, p.h - t + 0.002, t, { at: [x, -H / 2 - t - (p.h - t) / 2, s * z], mat: 'mount', bev: 0.005 }); b.box(0.13, 0.014, 0.13, { at: [x, -cy + 0.007, s * z], mat: 'mount', bev: 0.003 }); for (const u of [1, -1]) b.stud(0.009, [x + u * 0.045, -cy + 0.014, s * z], 'y', { mat: 'bolt' }); }
        if (p.h > 0.9) b.box(t * 0.8, t * 0.8, z * 2, { at: [x, -cy + p.h * 0.35, 0], mat: 'mount', bev: 0.004 });
      } else {
        b.box(t, t, z * 2 + t, { at: [x, -H / 2 - t / 2, 0], mat: 'mount', bev: 0.005 });
        for (const s of [1, -1]) { const L = H + p.rod + t + 0.03; b.cyl(0.009, L, b.seg(7, 5), { at: [x, -H / 2 - t - 0.03 + L / 2, s * z], mat: 'bolt', bev: 0 }); b.cyl(0.018, 0.014, 6, { at: [x, -H / 2 - t - 0.007, s * z], mat: 'bolt', bev: 0.002, smooth: 25 }); b.box(0.09, 0.014, 0.09, { at: [x, H / 2 + p.rod - 0.007, s * z], mat: 'mount', bev: 0.003 }); }
      }
    };
    /* Straight run from xa to xb at the height of the duct's middle. ea, eb: 'end' or 'joint'. side is where its vents face. */
    const run = (xa, xb, ea, side) => {
      const L = xb - xa, n = max(1, round(L / p.sec)), s = L / n, c = min(p.vents, n), V = new Set(Array.from({ length: c }, (_, j) => floor((j + 0.5) * n / c)));
      for (let i = 0; i < n; i++) {
        const x = xa + s * (i + 0.5), tint = q.sym(1), a = min(s * 0.5, 0.7), vent = V.has(i) && s > 0.25; ductShell(b, p, [across(x - s / 2), across(x + s / 2)], { solid, open: true, tint });
        if (i) joint(xa + s * i); if (vent) sideVent(x, a, side);
        if (b.detail && rect) { const m = s - 0.09; for (const u of [1, -1]) { b.group([x, u * H / 2, 0], [-u * 90, 0, 0], () => panel(m, w - 0.05, { tint })); if (!vent || u !== side) b.group([x, 0, u * W], [0, u > 0 ? 0 : 180, 0], () => panel(m, H - 0.05, { tint })); } }
        if (b.detail && !rect) { const m = max(1, round(s / [1, 0.24, 0.16][b.detail])); for (let j = 0; j < m; j++) { const g = x - s / 2 + s * (j + 0.5) / m; if (!vent || abs(g - x) > a / 2 + 0.02) ductShell(b, p, [across(g - 0.012), across(g + 0.012)], { grow: 0.006, inner: 0, solid: true, tint }); } }
      }
      if (ea === 'end') end(xa, -1); else joint(xa); end(xb, 1);
      if (p.mount !== 'none') { const m = ea === 'end' || L > 1.5 ? max(2, round(L / 2.6) + 1) : 1, d = clamp(s * 0.13, 0.075, 0.2); for (let j = 0; j < m; j++) { const i = m > 1 ? round(j * (n - 1) / (m - 1)) : n - 1, last = j === m - 1; mount(xa + s * (last ? i + 1 : i) + (last ? -d : d)); } }
    };

    b.group([0, cy, 0], null, () => {
      if (p.plan === 'straight') run(-l / 2, l / 2, 'end', 1);
      if (p.plan === 'cross') {
        // Four arms. Their inner ends are cut at 45 degrees, so they meet along clean seams.
        const x0 = W + 0.08, X = max(l / 2, x0 + 0.3);
        for (const [deg, side] of [[0, 1], [90, 1], [180, -1], [270, -1]]) b.group([0, 0, 0], [0, deg, 0], () => { ductShell(b, p, [(z, y) => [abs(z), y, z], across(x0)], { solid, open: true }); run(x0, X, 'joint', side); });
      }
      if (p.plan === 'turn') {
        // l is the size of the corner on its outside, along both legs.
        const R0 = W + max(0.08, w * 0.3), far = R0 + W, X = max(l - far, 0.3), m = [3, 5, 9][b.detail];
        b.group([(X - far) / 2, 0, (far - X) / 2], null, () => {
          ductShell(b, p, Array.from({ length: m + 1 }, (_, i) => { const a = PI / 2 * i / m; return (z, y) => [sin(a) * (R0 - z), y, -cos(a) * (R0 - z)]; }), { solid, open: true });
          b.group([0, 0, -R0], [0, 180, 0], () => run(0, X, 'joint', -1)); b.group([R0, 0, 0], [0, -90, 0], () => run(0, X, 'joint', -1));
        });
      }
    });
    PS.drop(b);
  }
});

prop({
  id: 'beams', name: 'Steel beams', cat: 'Industrial', style: { wonk: 0.4 },
  params: [R('l', 'Length', 0.8, 6, 0.1, 2.4, 'm'), R('s', 'Beam size', 0.08, 0.5, 0.01, 0.2, 'm'), R('count', 'Beams', 1, 12, 1, 5), S('type', 'Profile', { h: 'H-beam', u: 'Channel', box: 'Square tube' }, 'h'), R('t', 'Steel thickness', 0.06, 0.25, 0.01, 0.12), T('wood', 'Wooden spacers', true), T('strap', 'Straps', true)],
  colors: { steel: ['Beams', '#b4573a', 0.6, 0.4], steel2: ['Second beam', '#9c4a33', 0.65, 0.4], hole: ['Bolt holes', '#2b1c18', 1], wood: ['Spacers', '#c49356', 0.9], strap: ['Straps', '#3a4148', 0.6, 0.3] },
  make(b, p) {
    const { l, s } = p, w = s * 0.46, h = s / 2, t = s * p.t, wb = t * 0.38, I = p.type === 'h' ? [[-w, -h], [w, -h], [w, -h + t], [wb, -h + t], [wb, h - t], [w, h - t], [w, h], [-w, h], [-w, h - t], [-wb, h - t], [-wb, -h + t], [-w, -h + t]] : [[-w, -h], [w, -h], [w, -h + t], [-w + t, -h + t], [-w + t, h - t], [w, h - t], [w, h], [-w, h]], q = b.fork(), wd = p.wood ? s * 0.22 : 0;
    let row = 1; while (row * (row + 1) / 2 < p.count) row++; row = min(row, 4); const W = w * 2.14; let k = 0, y = wd; for (let r = 0; k < p.count; r++) { const n = min(p.count - k, max(1, row - (r % 2))); for (let i = 0; i < n; i++, k++) { const f = b.fork(); b.group([(i - (n - 1) / 2) * W + f.sym(0.01) * b.wonk, y + h, f.sym(l * 0.05) * b.wonk], [0, f.sym(1) * b.wonk, 0], () => { const m = f.chance(0.4) ? 'steel2' : 'steel', o = { mat: m, tint: f.sym(1), bev: t * 0.15, smooth: 30 }; if (p.type === 'box') { b.tube(s * 0.66, s * 0.66 - t * 1.41, l, 4, { rot: [90, 0, 0], phase: 45, scale: [0.985, 0.985, 1], mat: m, tint: o.tint, bev: 0, smooth: 20 }); } else { b.extrude(I, l, o); if (b.detail) for (const e of [1, -1]) for (const v of [0.22, -0.22]) for (const g of p.type === 'h' ? [1, -1] : [-1]) b.group([g * (p.type === 'h' ? wb + 0.0008 : w + 0.0008), v * s, e * (l / 2 - s * 0.35)], [0, g * 90, 0], () => b.decal(circle(s * 0.055, 8), { mat: 'hole' })); } }); } y += s * 1.01; if (p.wood && k < p.count) { for (const z of [-0.3, 0.3]) b.box(W * row, s * 0.12, s * 0.3, { at: [0, y + s * 0.06, z * l], mat: 'wood', bev: s * 0.02 }); y += s * 0.12; } }
    if (p.wood) for (const z of [-0.3, 0.3]) b.box(W * row * 1.05, wd, wd * 1.4, { at: [0, wd / 2, z * l], mat: 'wood', tint: q.sym(1), bev: wd * 0.12 }); if (p.strap && p.count > 1) for (const z of [-0.18, 0.18]) { const X = W * row / 2 + 0.006, Y = y + 0.004, st = s * 0.028, sw = s * 0.2, y0 = wd * 0.98; const one = p.count > row; b.box(st, Y - y0 - (one ? s * 0.02 : 0), sw, { at: [X, (Y + y0) / 2, z * l], mat: 'strap', bev: 0 }); b.box(st, Y - y0 - (one ? s * 0.02 : 0), sw, { at: [-X, (Y + y0) / 2, z * l], mat: 'strap', bev: 0 }); b.box(X * 2 + st, st, sw, { at: [0, Y, z * l], mat: 'strap', bev: 0 }); b.box(s * 0.3, s * 0.08, sw * 1.2, { at: [X * 0.4, Y + s * 0.02, z * l], mat: 'strap', bev: s * 0.012 }); }
  }
});

prop({
  id: 'conveyor', name: 'Conveyor belt', cat: 'Industrial', style: { wonk: 0, grad: 0.35, edge: 0.4 },
  params: [R('l', 'Length', 1, 8, 0.1, 2.6, 'm'), R('w', 'Width', 0.3, 1.4, 0.05, 0.7, 'm'), R('h', 'Height', 0.3, 1.4, 0.05, 0.75, 'm'), R('slope', 'Slope', 0, 30, 1, 0, '°'), S('type', 'Surface', { belt: 'Belt', roller: 'Rollers' }, 'belt'), R('legs', 'Leg pairs', 2, 6, 1, 2), T('rails', 'Side rails', true), R('boxes', 'Boxes on top', 0, 5, 1, 2), T('panel', 'Control box', true)],
  colors: { frame: ['Frame', '#e3a02c', 0.5, 0.2], belt: ['Belt', '#3a4047', 0.85], mark: ['Belt marks', '#f3ead2', 0.7], metal: ['Rollers and rails', '#aab4ba', 0.35, 0.8], leg: ['Legs', '#5a646c', 0.5, 0.5], dark: ['Control box', '#2e353b', 0.6], glow: ['Start button', '#5fe07a', 0.4, 0, 1], red: ['Stop button', '#e23c30', 0.4, 0, 0.5], card: ['Boxes', '#cf9d62', 0.95], tape: ['Tape', '#ead9ab', 0.5] },
  make(b, p) {
    const { l, w, h } = p, r = 0.075, a = p.slope * PI / 180, H0 = h + sin(a) * l / 2, seg = b.seg(14, 8);
    b.group([0, H0, 0], [0, 0, p.slope], () => {
      for (const s of [1, -1]) { b.box(l - 0.02, 0.15, 0.045, { at: [0, -0.012, s * (w / 2 + 0.022)], mat: 'frame', bev: 0.012 }); for (const e of [1, -1]) { b.cyl(0.05, 0.05, b.seg(12, 8), { at: [e * (l / 2 - r), 0, s * (w / 2 + 0.036)], rot: [90, 0, 0], mat: 'leg', bev: 0.008 }); b.stud(0.022, [e * (l / 2 - r), 0, s * (w / 2 + 0.061)], s > 0 ? 'z' : '-z', { mat: 'metal' }); } }
      if (p.type === 'belt') { const O = [], c = 3 + b.detail * 2, x = l / 2 - r; for (let i = 0; i <= c; i++) { const t = lerp(-PI / 2, PI / 2, i / c); O.push([x + cos(t) * r, sin(t) * r]); } for (let i = 0; i <= c; i++) { const t = lerp(PI / 2, PI * 1.5, i / c); O.push([-x + cos(t) * r, sin(t) * r]); } b.extrude(O, w - 0.012, { mat: 'belt', bev: 0.005, smooth: 50 }); const n = max(3, round(l / 0.38)); for (let i = 0; i < n; i++) b.group([-l / 2 + r + (l - r * 2) * (i + 0.5) / n, r + 0.0012, 0], [-90, 0, 0], () => { const k = w * 0.16; b.decal([[k * 0.5, 0], [-k * 0.1, k], [-k * 0.55, k], [k * 0.05, 0], [-k * 0.55, -k], [-k * 0.1, -k]], { mat: 'mark' }); }); }
      else { const n = max(5, round(l / 0.16 * [0.7, 1, 1][b.detail])); for (let i = 0; i < n; i++) b.cyl(r * 0.78, w - 0.004, seg, { at: [lerp(-l / 2 + r, l / 2 - r, i / (n - 1)), 0.014, 0], rot: [90, 0, 0], mat: 'metal', bev: 0 }); b.box(l - 0.1, 0.02, w - 0.01, { at: [0, -0.075, 0], mat: 'leg', bev: 0 }); }
      if (p.rails) for (const s of [1, -1]) { const n = max(2, round(l / 0.9) + 1), z = s * (w / 2 + 0.03); for (let i = 0; i < n; i++) b.cyl(0.012, 0.18, 7, { at: [lerp(-l / 2 + 0.16, l / 2 - 0.16, i / (n - 1)), 0.13, z], mat: 'metal', bev: 0 }); b.cyl(0.018, l - 0.2, b.seg(8, 6), { at: [0, 0.22, z], rot: [0, 0, 90], mat: 'metal', bev: 0.004 }); }
      for (let i = 0; i < p.boxes; i++) { const f = b.fork(), s = w * f.range(0.36, 0.56), hh = s * f.range(0.6, 0.95), x = lerp(-l * 0.36, l * 0.36, p.boxes === 1 ? 0.5 : i / (p.boxes - 1)); b.group([x, (p.type === 'belt' ? r : r * 0.78 + 0.014) + hh / 2 + 0.002, f.sym(w * 0.1)], [0, f.sym(16), 0], () => { b.box(s, hh, s * 0.86, { mat: 'card', tint: f.sym(1), bev: 0.008 }); quad(b, s, s * 0.14, { at: [0, hh / 2 + 0.0012, 0], rot: [-90, 0, 0], mat: 'tape' }); for (const e of [1, -1]) quad(b, s * 0.14, hh * 0.3, { at: [e * (s / 2 + 0.0012), hh * 0.35, 0], rot: [0, e * 90, 0], mat: 'tape' }); }); }
    });
    const n = p.legs; for (let i = 0; i < n; i++) { const x = lerp(-l / 2 + 0.3, l / 2 - 0.3, i / (n - 1)) * cos(a), y = H0 + Math.tan(a) * x - 0.075 / cos(a); if (y < 0.12) continue; for (const s of [1, -1]) { const z = s * (w / 2 + 0.022); b.box(0.06, y, 0.05, { at: [x, y / 2, z], mat: 'leg', bev: 0.01 }); b.box(0.13, 0.025, 0.11, { at: [x, 0.0125, z], mat: 'leg', bev: 0.006 }); } b.box(0.04, 0.045, w, { at: [x, y * 0.34, 0], mat: 'leg', bev: 0.008 }); }
    if (p.panel) b.group([l * 0.24 * cos(a), H0 + Math.tan(a) * l * 0.24 * cos(a) - 0.03, w / 2 + 0.085], null, () => { b.box(0.2, 0.26, 0.09, { mat: 'dark', bev: 0.012 }); b.cyl(0.028, 0.03, b.seg(12, 8), { at: [0, 0.055, 0.055], rot: [90, 0, 0], mat: 'glow', bev: 0.006 }); b.cyl(0.034, 0.045, b.seg(12, 8), { at: [0, -0.045, 0.06], rot: [90, 0, 0], mat: 'red', bev: 0.01 }); });
  }
});

prop({
  id: 'generator', name: 'Generator', cat: 'Industrial', style: { wonk: 0, grad: 0.35, edge: 0.4 },
  params: [R('l', 'Length', 0.5, 2.4, 0.1, 1, 'm'), R('h', 'Height', 0.4, 1.6, 0.05, 0.72, 'm'), R('d', 'Depth', 0.35, 1.2, 0.05, 0.6, 'm'), T('wheels', 'Wheels', true), T('frame', 'Tube frame', true), T('exhaust', 'Exhaust pipe', true), S('sign', 'Sign', { bolt: 'High voltage', warning: 'Warning', flame: 'Flammable', none: 'None' }, 'bolt'), T('on', 'Running lights', true)],
  colors: { body: ['Body', '#f0ab2a', 0.5, 0.2], dark: ['Engine', '#343c43', 0.6, 0.3], tube: ['Frame', '#2b3137', 0.5, 0.5], metal: ['Metal', '#a5afb6', 0.35, 0.8], rubber: ['Tires', '#23272a', 0.9], sign: ['Sign', '#ffd63d', 0.6], ink: ['Symbol', '#26221f', 0.8], dial: ['Dial', '#fbf6e8', 0.6], red: ['Needle and stop', '#e0382c', 0.5], glow: ['Lights', '#68f08a', 0.3, 0, 1.6], socket: ['Sockets', '#3c80c0', 0.6] },
  make(b, p) {
    const { l, h, d } = p, y0 = p.wheels ? 0.13 : 0.07, H = h - y0 - (p.frame ? 0.09 : 0.02), cl = l * 0.56, cx = -l * 0.14, z = d * 0.4;
    b.group([0, y0, 0], null, () => {
      b.box(l * 0.92, 0.05, d * 0.84, { at: [0, 0.025, 0], mat: 'tube', bev: 0.012 }); b.box(cl, H * 0.66, d * 0.8, { at: [cx, 0.05 + H * 0.33, 0], mat: 'body', bev: 0.026 }); b.box(l * 0.7, H * 0.24, d * 0.7, { at: [-l * 0.06, 0.05 + H * 0.8, 0], mat: 'body', bev: 0.045, tint: 0.6 }); b.cyl(d * 0.075, 0.035, b.seg(14, 8), { at: [-l * 0.22, 0.05 + H * 0.93, 0], mat: 'dark', bev: 0.008 }); b.box(d * 0.12, 0.02, 0.018, { at: [-l * 0.22, 0.05 + H * 0.93 + 0.024, 0], mat: 'dark', bev: 0.004 });
      b.cyl(H * 0.31, l * 0.26, b.seg(18, 10), { at: [l * 0.27, 0.05 + H * 0.34, 0], rot: [0, 0, 90], mat: 'dark', bev: 0.016 }); const nf = 4 + b.detail; for (let i = 0; i < nf; i++) b.cyl(H * 0.335, l * 0.014, b.seg(18, 10), { at: [l * (0.17 + 0.2 * i / (nf - 1)), 0.05 + H * 0.34, 0], rot: [0, 0, 90], mat: 'metal', bev: 0 }); b.group([l * 0.4, 0.05 + H * 0.34, 0], [0, 90, 0], () => { b.cyl(H * 0.24, 0.014, b.seg(16, 9), { at: [0, 0, 0.004], rot: [90, 0, 0], mat: 'metal', bev: 0.003 }); for (let i = 0; i < 5; i++) quad(b, H * 0.36 * cos((i - 2) * 0.45), H * 0.03, { at: [0, (i - 2) * H * 0.075, 0.012], mat: 'dark' }); }); b.box(l * 0.1, H * 0.2, d * 0.3, { at: [l * 0.26, 0.05 + H * 0.6, 0], mat: 'dark', bev: 0.01 });
      b.group([cx, 0.05 + H * 0.36, z], null, () => { b.box(cl * 0.86, H * 0.44, 0.02, { at: [0, 0, 0.004], mat: 'dark', bev: 0.006 }); const g = min(H * 0.1, cl * 0.1); gauge(b, g, p.on ? 0.65 : 0, { at: [-cl * 0.3, H * 0.09, 0.014] }); for (let i = 0; i < 2; i++) { const x = cl * (0.0 + i * 0.2); b.box(cl * 0.15, cl * 0.15, 0.012, { at: [x, -H * 0.07, 0.018], mat: 'socket', bev: 0.004 }); b.decal(circle(cl * 0.052, 10), { at: [x, -H * 0.07, 0.0252], mat: 'dark' }); } b.box(cl * 0.075, H * 0.08, 0.016, { at: [cl * 0.35, H * 0.1, 0.02], mat: 'red', bev: 0.004 }); for (let i = 0; i < 3; i++) b.cyl(0.0085, 0.01, 8, { at: [cl * (0 + i * 0.075), H * 0.12, 0.018], rot: [90, 0, 0], mat: p.on && i < 2 ? 'glow' : 'metal', bev: 0.002 }); if (p.sign !== 'none') { const s = min(H * 0.17, cl * 0.17); b.extrude([[-s * 0.58, -s * 0.5], [s * 0.58, -s * 0.5], [0, s * 0.52]], 0.008, { at: [-cl * 0.29, -H * 0.11, 0.017], mat: 'sign', bev: 0.002 }); PS.mark(b, p.sign, s * 0.52, { at: [-cl * 0.29, -H * 0.11 - s * 0.12, 0.0222], mat: 'ink' }); } });
      b.group([cx, 0.05 + H * 0.36, -z], [0, 180, 0], () => { for (let i = 0; i < 5; i++) b.box(cl * 0.7, H * 0.035, 0.014, { at: [0, -H * 0.16 + i * H * 0.08, 0.004], rot: [24, 0, 0], mat: 'dark', bev: 0 }); });
      if (p.exhaust) { b.cyl(H * 0.1, l * 0.24, b.seg(12, 8), { at: [l * 0.24, 0.05 + H * 0.78, -d * 0.2], rot: [0, 0, 90], mat: 'metal', bev: 0.012 }); b.sweep([[l * 0.34, 0.05 + H * 0.78, -d * 0.2], [l * 0.4, 0.05 + H * 0.78, -d * 0.2], [l * 0.42, 0.05 + H * 0.84, -d * 0.2], [l * 0.42, 0.05 + H * 1.0, -d * 0.2]], H * 0.045, b.seg(9, 6), { mat: 'metal' }); }
      if (p.frame) { const X = l / 2 - 0.02, Z = d / 2 - 0.02, Y = H + 0.07, r = 0.019, s = b.seg(8, 5); for (const e of [1, -1]) b.sweep([[-X, 0.02, e * Z], [-X, Y - 0.05, e * Z], [-X + 0.05, Y, e * Z], [X - 0.05, Y, e * Z], [X, Y - 0.05, e * Z], [X, 0.02, e * Z]], r, s, { mat: 'tube', up: [0, 0, 1] }); for (const x of [X - 0.09, -X + 0.09]) b.cyl(r, Z * 2, s, { at: [x, Y, 0], rot: [90, 0, 0], mat: 'tube', bev: 0 }); for (const x of [X, -X]) b.cyl(r * 0.9, Z * 2, s, { at: [x, 0.1, 0], rot: [90, 0, 0], mat: 'tube', bev: 0 }); }
    });
    if (p.wheels) { for (const s of [1, -1]) b.group([-l * 0.3, 0.115, s * (d / 2 + 0.025)], [90, 0, 0], () => { b.cyl(0.115, 0.07, b.seg(18, 10), { mat: 'rubber', bev: 0.018 }); b.cyl(0.062, 0.076, b.seg(12, 8), { mat: 'metal', bev: 0.006 }); b.cyl(0.022, 0.09, 6, { mat: 'dark', bev: 0.004 }); }); b.cyl(0.016, d, 7, { at: [-l * 0.3, 0.115, 0], rot: [90, 0, 0], mat: 'metal', bev: 0 }); for (const s of [1, -1]) b.box(0.05, y0 + 0.01, 0.05, { at: [l * 0.34, (y0 + 0.01) / 2, s * d * 0.34], mat: 'tube', bev: 0.01 }); } else for (const x of [1, -1]) for (const s of [1, -1]) b.box(0.07, y0 + 0.01, 0.06, { at: [x * l * 0.36, (y0 + 0.01) / 2, s * d * 0.34], mat: 'rubber', bev: 0.01 });
  }
});

prop({
  id: 'fan', name: 'Vent fan', cat: 'Industrial', style: { wonk: 0, grad: 0.3, edge: 0.4 },
  params: [R('s', 'Size', 0.3, 2.4, 0.05, 0.9, 'm'), R('d', 'Depth', 0.1, 0.5, 0.02, 0.24), R('blades', 'Blades', 3, 9, 1, 5), R('pitch', 'Blade angle', 10, 60, 1, 32, '°'), R('turn', 'Blade position', 0, 120, 1, 12, '°'), S('guard', 'Guard', { ring: 'Rings', bars: 'Bars', none: 'None' }, 'ring'), T('feet', 'Feet', true)],
  colors: { frame: ['Frame', '#6d7f8a', 0.5, 0.4], inner: ['Inside', '#333c43', 0.7], blade: ['Blades', '#e39a32', 0.45, 0.2], hub: ['Hub', '#454f57', 0.45, 0.5], guard: ['Guard', '#c0c8cd', 0.35, 0.8], bolt: ['Bolts', '#d5dadd', 0.3, 0.85] },
  make(b, p) {
    const { s } = p, d = s * p.d, r = s * 0.43, y = s / 2 + (p.feet ? s * 0.09 : 0), n = b.seg(26, 14), m = [2, 3, 5][b.detail];
    b.group([0, y, 0], null, () => {
      const h = s / 2, N = 4 * m * 2, sq = Array.from({ length: N }, (_, i) => { const a = PI / 4 + PI * 2 * i / N, c = cos(a), e = sin(a), k = h / max(abs(c), abs(e)); return [c * k, e * k]; }), ci = Array.from({ length: N }, (_, i) => { const a = PI / 4 + PI * 2 * i / N; return [cos(a) * r, sin(a) * r]; }), V = [], F = [], ring = (P, z) => P.map(v => (V.push([v[0], v[1], z]), V.length - 1)), bv = max(0.0005, b.bev(s * 0.016)), of = ring(sq.map(v => [v[0] * (1 - bv / h), v[1] * (1 - bv / h)]), d / 2), o1 = ring(sq, d / 2 - bv), o2 = ring(sq, -d / 2 + bv), ob = ring(sq.map(v => [v[0] * (1 - bv / h), v[1] * (1 - bv / h)]), -d / 2), cf = ring(ci, d / 2), cb = ring(ci, -d / 2), link = (A, B, sl, e) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; F.push({ v: [A[i], A[j], B[j], B[i]], s: sl, e: e }); } };
      link(of, cf, 'frame'); link(o1, of, 'frame', 1); link(o2, o1, 'frame'); link(ob, o2, 'frame', 1); link(cb, ob, 'frame'); link(cf, cb, 'inner'); b.push(V, F, { mat: 'frame', smooth: 40 });
      for (const x of [1, -1]) for (const e of [1, -1]) for (const z of [1, -1]) b.stud(s * 0.022, [x * s * 0.43, e * s * 0.43, z * d / 2], z > 0 ? 'z' : '-z', { mat: 'bolt' }); b.box(r * 2 + 0.01, s * 0.07, d * 0.16, { at: [0, 0, -d * 0.36], mat: 'hub', bev: s * 0.008 }); b.cyl(s * 0.085, d * 0.4, b.seg(14, 8), { at: [0, 0, -d * 0.24], rot: [90, 0, 0], mat: 'hub', bev: s * 0.01 });
      if (p.guard !== 'none') { const z = d / 2 + s * 0.012, t = s * 0.007; if (p.guard === 'ring') { for (const k of [0.98, 0.76, 0.54, 0.32]) b.ring(r * k, t, k > 0.6 ? n : b.seg(18, 10), 4, { at: [0, 0, z], rot: [90, 0, 0], mat: 'guard' }); for (let i = 0; i < 4; i++) b.box(r * 2, t * 1.8, t * 1.8, { at: [0, 0, z - t], rot: [0, 0, i * 45 + 22.5], mat: 'guard', bev: 0 }); b.cyl(r * 0.16, t * 3, b.seg(12, 8), { at: [0, 0, z], rot: [90, 0, 0], mat: 'guard', bev: t * 0.5 }); } else { const c = 9; for (let i = 0; i < c; i++) { const x = r * 0.98 * ((i + 0.5) / c * 2 - 1); b.box(t * 1.6, Math.sqrt(1 - (x / r) ** 2) * r * 2 + s * 0.03, t * 1.6, { at: [x, 0, z], mat: 'guard', bev: 0 }); } b.box(r * 2 + s * 0.02, t * 1.8, t * 1.8, { at: [0, 0, z - t * 1.2], mat: 'guard', bev: 0 }); } }
    });
    b.moving('Blades', [0, y, d * 0.08], [0, 0, p.turn], () => { b.lathe([[s * 0.09, -d * 0.16], [s * 0.09, d * 0.06], [s * 0.066, d * 0.15], [0, d * 0.18]], b.seg(14, 8), { rot: [90, 0, 0], mat: 'hub', caps: 'bottom', smooth: 50 }); for (let i = 0; i < p.blades; i++) b.group([0, 0, 0], [0, 0, i * 360 / p.blades], () => PS.sheet(b, 2, 2 + b.detail, (u, v, f) => { const R0 = lerp(s * 0.07, r * 0.94, v), W = s * lerp(0.1, 0.2, Math.sqrt(v)) * min(1, 6.5 / p.blades + 0.1), a = p.pitch * PI / 180 * lerp(1.25, 0.8, v), x = (u - 0.5) * W * 1.9; return [x * cos(a) + (v * v) * s * 0.05, R0, x * sin(a) * min(1, d / (W * 1.9 * sin(a)) * 0.6) + f * s * 0.005 + (0.25 - (u - 0.5) ** 2) * s * 0.05]; }, { mat: 'blade', smooth: 60 })); });
    if (p.feet) for (const e of [1, -1]) { b.box(s * 0.1, s * 0.1, d * 0.6, { at: [e * s * 0.34, s * 0.055, 0], mat: 'hub', bev: s * 0.01 }); b.box(s * 0.15, s * 0.03, d * 1.5, { at: [e * s * 0.34, s * 0.015, 0], mat: 'hub', bev: s * 0.006 }); }
  }
});

prop({
  id: 'controls', name: 'Control panel', cat: 'Industrial', style: { wonk: 0, grad: 0.35, edge: 0.4 },
  params: [R('w', 'Width', 0.4, 2.4, 0.05, 1, 'm'), R('h', 'Height', 0.7, 1.8, 0.05, 1.15, 'm'), R('d', 'Depth', 0.3, 0.9, 0.05, 0.5, 'm'), R('buttons', 'Button rows', 0, 4, 1, 2), R('gauges', 'Gauges', 0, 5, 1, 3), T('screen', 'Screen', true), T('levers', 'Levers', true), R('lever', 'Lever position', -40, 40, 5, -20, '°'), T('stripes', 'Warning stripes', true)],
  colors: { body: ['Cabinet', '#8fa39b', 0.55, 0.2], panel: ['Console', '#3a4549', 0.6], metal: ['Metal', '#c3cbd0', 0.3, 0.8], dial: ['Dials', '#fbf6e8', 0.6], ink: ['Marks and paint', '#26292b', 0.7], red: ['Red', '#e23c30', 0.4, 0, 0.5], glow: ['Green lights', '#66f08a', 0.3, 0, 1.4], amber: ['Amber lights', '#ffb53d', 0.3, 0, 1.4], screen: ['Screen', '#0f2a24', 0.15], stripe: ['Warning paint', '#f4b52d', 0.6] },
  make(b, p) {
    const { w, h, d } = p, z = d / 2, y1 = h * 0.62, P = [[-z, 0], [z * 0.78, 0], [z * 0.78, y1 * 0.9], [z, y1], [z, y1 + 0.03], [-z * 0.12, h * 0.8], [-z * 0.3, h], [-z, h]], q = b.fork();
    b.extrude(P, w, { rot: [0, -90, 0], mat: 'body', bev: 0.014, smooth: 35 }); b.box(w + 0.02, 0.06, d * 0.9, { at: [0, 0.03, -d * 0.04], mat: 'panel', bev: 0.01 });
    const face = (a, c, fn) => { const L = hypot(c[0] - a[0], c[1] - a[1]), g = Math.atan2(c[1] - a[1], c[0] - a[0]) * 180 / PI; b.group([0, (a[1] + c[1]) / 2, (a[0] + c[0]) / 2], [90 - g, 0, 0], () => fn(L)); };
    face(P[4], P[5], L => { const W = w * 0.92, D = L * 0.86; b.box(W, D, 0.012, { mat: 'panel', bev: 0.004 }); const Z = 0.0062, lv = p.levers ? 0.26 : 0, bw = W * (1 - lv) * 0.94, bx = -W * lv / 2, c = max(3, round(bw / 0.085)); for (let r = 0; r < p.buttons; r++) for (let i = 0; i < c; i++) { const y = D * (0.34 - 0.62 * (r + 0.5) / max(1, p.buttons)), x = bx - bw / 2 + bw * (i + 0.5) / c, k = q.int(0, 5), m = ['red', 'glow', 'amber', 'metal', 'metal', 'glow'][k], s = min(0.028, D * 0.13); if (k < 4) { b.cyl(s * 0.72, 0.014, b.seg(10, 7), { at: [x, y, Z + 0.006], rot: [90, 0, 0], mat: m, bev: 0.003 }); } else b.box(s * 1.3, s * 1.1, 0.012, { at: [x, y, Z + 0.004], mat: m, bev: 0.003 }); } for (let i = 0; i < 5; i++) quad(b, bw * 0.1, 0.006, { at: [bx - bw * 0.4 + i * bw * 0.2, -D * 0.4, Z + 0.001], mat: 'dial' }); if (p.levers) quad(b, W * lv * 0.86, D * 0.8, { at: [W * (0.5 - lv / 2), 0, Z + 0.0008], mat: 'ink' }); });
    if (p.levers) { const n = 2, a = P[4], c = P[5], g = Math.atan2(c[1] - a[1], c[0] - a[0]), ty = (a[1] + c[1]) / 2, tz = (a[0] + c[0]) / 2; for (let i = 0; i < n; i++) b.moving('Lever' + (i + 1), [w * 0.92 * (0.5 - 0.13 + (i - 0.5) * 0.12), ty, tz], [90 - g * 180 / PI + (i ? -p.lever : p.lever), 0, 0], () => { b.cyl(0.008, 0.12, 7, { at: [0, 0, 0.06], rot: [90, 0, 0], mat: 'metal', bev: 0 }); ball(b, 0.021, { at: [0, 0, 0.13], mat: i ? 'amber' : 'red', rings: 5 + b.detail * 2, seg: 10 }); }); }
    face(P[5], P[6], L => { const W = w * 0.92, sw = p.screen ? min(W * 0.42, L * 1.3) : 0, n = p.gauges; if (p.screen) { const x = -W / 2 + sw / 2; b.box(sw, L * 0.8, 0.018, { at: [x, 0, 0.002], mat: 'panel', bev: 0.005 }); quad(b, sw * 0.86, L * 0.66, { at: [x, 0, 0.0118], mat: 'screen' }); const m = 7; for (let i = 0; i < m - 1; i++) { const f = u => sin(u * 1.7 + b.seed) * 0.5 + sin(u * 3.1) * 0.3, x0 = x - sw * 0.38 + sw * 0.76 * i / (m - 1), x1 = x - sw * 0.38 + sw * 0.76 * (i + 1) / (m - 1), ya = f(i) * L * 0.22, yb = f(i + 1) * L * 0.22, t = L * 0.022; b.decal([[x0, ya - t], [x1, yb - t], [x1, yb + t], [x0, ya + t]], { at: [0, 0, 0.0128], mat: 'glow' }); } } const free = W - sw - 0.02, r = min(L * 0.36, free / max(1, n) * 0.42); for (let i = 0; i < n; i++) gauge(b, r, q.range(0.15, 0.95), { at: [W / 2 - free + free * (i + 0.5) / n, 0, 0.001] }); });
    if (p.stripes) PS.stripes(b, w * 0.94, h * 0.07, max(4, round(w * 7)), { at: [0, h * 0.13, z * 0.78 + 0.0012], mat: 'stripe' }); quad(b, 0.004, y1 * 0.5, { at: [0, y1 * 0.52, z * 0.78 + 0.0012], mat: 'ink' }); for (const s of [1, -1]) b.box(0.014, 0.08, 0.02, { at: [s * 0.03, y1 * 0.55, z * 0.78 + 0.008], mat: 'metal', bev: 0.003 }); for (const s of [1, -1]) for (let i = 0; i < 4; i++) quad(b, d * 0.4, 0.012, { at: [s * (w / 2 + 0.0012), h * (0.3 + i * 0.035), -d * 0.08], rot: [0, s * 90, 0], mat: 'ink' });
  }
});

prop({
  id: 'tank', name: 'Storage tank', cat: 'Industrial', style: { wonk: 0.1, grad: 0.4, edge: 0.4 },
  params: [R('h', 'Height', 0.8, 6, 0.1, 2.6, 'm'), R('r', 'Radius', 0.25, 2, 0.05, 0.7, 'm'), R('legs', 'Legs', 0, 8, 1, 4), R('lift', 'Leg height', 0.1, 0.5, 0.02, 0.22), R('bands', 'Bands', 0, 6, 1, 3), T('ladder', 'Ladder', true), T('pipe', 'Outlet', true), S('mark', 'Mark', { flame: 'Flame', warning: 'Warning', bolt: 'Bolt', star: 'Star', none: 'None' }, 'flame')],
  colors: { body: ['Tank', '#e2e5e0', 0.45, 0.2], band: ['Bands', '#c9563c', 0.5, 0.2], frame: ['Legs and ladder', '#58646d', 0.5, 0.5], pipe: ['Pipes', '#8b979f', 0.4, 0.7], wheel: ['Valve wheel', '#d63c30', 0.45, 0.2], flange: ['Flanges', '#6f7b83', 0.4, 0.75], bolt: ['Bolts', '#c5ccd0', 0.3, 0.8], sign: ['Sign', '#ffcf3a', 0.6], ink: ['Symbol', '#26221f', 0.8] },
  make(b, p) {
    const { r } = p, y0 = p.legs ? p.h * p.lift : 0, H = p.h - y0, dome = min(r * 0.42, H * 0.24), n = b.seg(26, 14), k = [3, 4, 7][b.detail], P = []; if (y0) for (let i = 0; i <= k; i++) { const a = -PI / 2 + PI / 2 * i / k; P.push([i === 0 ? 0 : cos(a) * r, y0 + dome * 0.6 + sin(a) * dome * 0.6]); } else P.push([r, 0]); const s0 = y0 ? y0 + dome * 0.6 : 0; for (let i = 0; i <= k; i++) { const a = PI / 2 * i / k; P.push([i === k ? 0 : cos(a) * r, p.h - dome + sin(a) * dome]); } b.lathe(P, n, { mat: 'body', caps: y0 ? false : 'bottom', smooth: 60 });
    const y1 = p.h - dome, bw = max(0.03, H * 0.022); for (let i = 0; i < p.bands; i++) { const y = p.bands === 1 ? (s0 + y1) / 2 : lerp(s0 + bw, y1 - bw, i / (p.bands - 1)); b.lathe(PS.chamfer([[r - 0.004, y - bw, 0], [r + bw * 0.55, y - bw], [r + bw * 0.55, y + bw], [r - 0.004, y + bw, 0]], b.bev(bw * 0.25)), n, { mat: 'band', caps: false, smooth: 50 }); }
    for (let i = 0; i < p.legs; i++) { const a = PI * 2 * (i + 0.5) / p.legs, L = s0 + H * 0.12, lr = r * 0.065; b.group([sin(a) * r * 0.97, 0, cos(a) * r * 0.97], [0, a * 180 / PI, 0], () => { b.cyl(lr, L, b.seg(10, 6), { at: [0, L / 2, 0], mat: 'frame', bev: 0 }); b.box(lr * 4, lr * 0.6, lr * 4, { at: [0, lr * 0.3, 0], mat: 'frame', bev: lr * 0.12 }); b.box(lr * 3, H * 0.1, lr * 1.4, { at: [0, s0 + H * 0.07, 0], mat: 'frame', bev: lr * 0.2 }); }); if (p.legs > 2 && y0 > 0.25) { const c = PI * 2 * (i + 1.5) / p.legs, A = [sin(a) * r * 0.97, 0, cos(a) * r * 0.97], C = [sin(c) * r * 0.97, 0, cos(c) * r * 0.97]; b.sweep([[A[0], y0 * 0.18, A[2]], [C[0], s0 * 0.86, C[2]]], r * 0.024, 5, { mat: 'frame' }); } }
    b.group([0, p.h - 0.01, 0], null, () => { b.cyl(r * 0.24, r * 0.12, b.seg(16, 9), { at: [0, r * 0.03, 0], mat: 'flange', bev: r * 0.02 }); b.cyl(r * 0.1, r * 0.16, b.seg(10, 7), { at: [0, r * 0.14, 0], mat: 'pipe', bev: r * 0.02 }); });
    if (p.ladder) b.group([0, 0, 0], [0, 62, 0], () => { const z = r + 0.1, w = 0.2, top = p.h + 0.12; for (const s of [1, -1]) b.sweep([[s * w, 0, z], [s * w, top - 0.25, z], [s * w, top, z - 0.06], [s * w, top - 0.02, z - 0.28]], 0.018, b.seg(7, 5), { mat: 'frame' }); const m = Math.floor((top - 0.3) / 0.28); for (let i = 0; i < m; i++) b.cyl(0.013, w * 2, b.seg(7, 5), { at: [0, 0.24 + i * 0.28, z], rot: [0, 0, 90], mat: 'frame', bev: 0 }); for (const y of [s0 + H * 0.16, y1 - 0.08]) for (const s of [1, -1]) b.box(0.03, 0.03, 0.12, { at: [s * w, y, z - 0.055], mat: 'frame', bev: 0.005 }); });
    if (p.pipe) { const pr = r * 0.085; b.group([0, 0, 0], [0, -38, 0], () => { const y = s0 + H * 0.14, x = r + pr * 4; b.sweep([[0, y, r * 0.9], [0, y, x - pr], [0, y - pr * 1.0, x], [0, 0.0, x]], pr, b.seg(12, 7), { mat: 'pipe' }); flange(b, pr * 1.6, pr * 0.5, { at: [0, y, r + pr * 0.7], rot: [90, 0, 0] }, 6); flange(b, pr * 1.6, pr * 0.4, { at: [0, pr * 0.2, x] }, 6); const vy = y * 0.52; b.cyl(pr * 1.5, pr * 2, b.seg(12, 8), { at: [0, vy, x], mat: 'flange', bev: pr * 0.2 }); b.cyl(pr * 0.35, pr * 2.2, 7, { at: [0, vy, x + pr * 1.8], rot: [90, 0, 0], mat: 'bolt', bev: 0 }); b.group([0, vy, x + pr * 2.8], [90, 0, 0], () => wheel(b, pr * 1.9)); }); }
    if (p.mark !== 'none') { const s = min(r * 0.62, H * 0.24), y = lerp(s0, y1, p.bands % 2 && p.bands > 1 ? 0.75 : 0.5), z = r * cos(s * 0.62 / r) + r * 0.02; b.extrude([[s * 0.62, 0], [0, s * 0.62], [-s * 0.62, 0], [0, -s * 0.62]], r - z + r * 0.12, { at: [0, y, r + r * 0.03 - (r - z + r * 0.12) / 2], mat: 'sign', bev: s * 0.02, back: false }); PS.mark(b, p.mark, s * 0.62, { at: [0, y, r * 1.03 + 0.0015], mat: 'ink' }); }
    PS.drop(b);
  }
});

/* Rounded rectangle ring lying flat at height y: x half-size, z half-size, corner radius, x offset. */
const flat = (y, hx, hz, r, n, cx) => PS.rrect(hx * 2, hz * 2, r, n).map(v => [v[0] + (cx || 0), y, -v[1]]);
/* Four-cornered board: the corners run counter-clockwise seen from outside, the thickness grows outward. */
const slab = (b, P, t, o) => {
  const n = PS.norm(PS.cross(PS.sub(P[1], P[0]), PS.sub(P[2], P[0]))), Q = P.map(v => PS.add(v, PS.mul(n, t)));
  return b.push([...P, ...Q], [{ v: [4, 5, 6, 7] }, { v: [3, 2, 1, 0] }, ...[0, 1, 2, 3].map(i => { const j = (i + 1) % 4; return { v: [i, j, j + 4, i + 4] }; })], Object.assign({ smooth: 20 }, o));
};

/* ---------- warehouse shelf ---------- */
/* Fills a w x h x d space standing on y = 0 with goods. */
const CARGO = {
  boxes(b, q, w, h, d) {
    const nx = max(1, round(w / 0.5)), bw = w / nx, bh = min(h, bw * q.range(0.62, 0.85)), ny = max(1, min(3, Math.floor(h / bh)));
    for (let i = 0; i < nx; i++) { const top = q.int(1, ny); for (let j = 0; j < top; j++) { const k = q.range(0.88, 0.97), D = d * q.range(0.8, 0.96), z = d / 2 - D / 2 - q.next() * 0.03; b.group([-w / 2 + bw * (i + 0.5), bh * (j + 0.5), z], [0, q.sym(3) * b.wonk, 0], () => {
      b.box(bw * k, bh - 0.003, D, { mat: q.chance(0.25) ? 'card2' : 'card', tint: q.sym(1), bev: 0.007 });
      quad(b, bw * 0.1, bh * 0.36, { at: [0, bh * 0.31, D / 2 + 0.0014], mat: 'tape' }); if (j === top - 1) quad(b, bw * 0.1, D * 0.98, { at: [0, bh / 2, 0], rot: [-90, 0, 0], mat: 'tape' });
      if (b.detail && q.chance(0.6)) quad(b, bw * 0.24, bh * 0.2, { at: [bw * 0.24, -bh * 0.2, D / 2 + 0.0014], mat: 'label' });
    }); } }
  },
  pallet(b, q, w, h, d, top) {
    const t = 0.022, H = 0.13; for (const x of [-1, 0, 1]) b.box(0.09, H - t * 2, d, { at: [x * (w / 2 - 0.05), H / 2, 0], mat: 'wood', tint: q.sym(1), bev: 0.006 });
    const n = max(3, round(d / 0.2)); for (let i = 0; i < n; i++) b.box(w, t, d / n * 0.82, { at: [0, H - t / 2, -d / 2 + d * (i + 0.5) / n], mat: 'wood', tint: q.sym(1), bev: b.detail > 1 ? 0.004 : 0 }); for (const z of [-1, 1]) b.box(w, t, 0.1, { at: [0, t / 2, z * (d / 2 - 0.05)], mat: 'wood', tint: q.sym(1), bev: 0 });
    if (h > H + 0.2) b.group([0, H, 0], null, () => CARGO[top || q.pick(['boxes', 'sacks', 'drums', 'wrapped'])](b, q, w * 0.94, h - H, d * 0.94));
  },
  wrapped(b, q, w, h, d) {
    const H = min(h, w * q.range(0.75, 1)), m = q.chance(0.5) ? 'card' : 'card2'; b.box(w, H, d, { at: [0, H / 2, 0], mat: m, bev: 0.02 });
    for (const x of [-0.27, 0.27]) for (const s of [1, -1]) { b.box(0.035, H + 0.006, 0.006, { at: [x * w, H / 2, s * (d / 2 + 0.002)], mat: 'strap', bev: 0 }); } for (const x of [-0.27, 0.27]) b.box(0.035, 0.006, d + 0.008, { at: [x * w, H + 0.002, 0], mat: 'strap', bev: 0 });
    for (const y of [1 / 3, 2 / 3]) quad(b, w * 0.97, 0.008, { at: [0, H * y, d / 2 + 0.0014], mat: 'seam' }); quad(b, 0.008, H * 0.96, { at: [0, H / 2, d / 2 + 0.0014], mat: 'seam' }); quad(b, w * 0.2, H * 0.16, { at: [w * 0.12, H * 0.49, d / 2 + 0.0022], mat: 'label' });
  },
  drums(b, q, w, h, d) {
    const r = min(w, d) * 0.245, H = min(h, r * 3), n = b.seg(14, 8), g = r * 0.035, P = [[r * 0.94, 0], [r, H * 0.02], [r, H * 0.32], [r + g, H * 0.34], [r, H * 0.36], [r, H * 0.64], [r + g, H * 0.66], [r, H * 0.68], [r, H * 0.98], [r * 0.94, H]], m = q.chance(0.5) ? 'drum' : 'bin';
    for (const x of [-1, 1]) for (const z of [1, -1]) { b.lathe(b.detail ? P : [P[0], P[1], P[8], P[9]], n, { at: [x * w * 0.25, 0, z * d * 0.25], rot: [0, q.range(0, 90), 0], mat: m, tint: q.sym(1), smooth: 40 }); if (b.detail) b.cyl(r * 0.13, 0.02, 7, { at: [x * w * 0.25 + r * 0.5, H + 0.006, z * d * 0.25], mat: 'strap', bev: 0.004 }); }
  },
  sacks(b, q, w, h, d) {
    const t = 0.15, n = max(1, min(4, Math.floor(h / t))), k = q.int(max(1, n - 1), n); for (let j = 0; j < k; j++) for (const x of [-1, 1]) b.pillow(w * 0.53, t * 1.28, d * 0.98, 2 + b.detail, { at: [x * w * 0.245, t * (j + 0.52), q.sym(0.015)], rot: [0, q.sym(3), 0], round: 0.3, mat: 'sack', tint: q.sym(1) });
  },
  bins(b, q, w, h, d) {
    const nx = max(1, round(w / 0.55)), bw = w / nx, bh = min(h, bw * 0.55), ny = max(1, min(3, Math.floor(h / bh))); for (let i = 0; i < nx; i++) { const top = q.int(1, ny), m = q.pick(['bin', 'bin', 'drum']); for (let j = 0; j < top; j++) b.group([-w / 2 + bw * (i + 0.5), bh * j, 0], null, () => {
      const D = d * 0.92, H = bh * 0.97; b.box(bw * 0.86, H * 0.86, D * 0.96, { at: [0, H * 0.43, 0], mat: m, tint: q.sym(1), top: [1.06, 1.03], bev: 0.012 }); b.box(bw * 0.94, H * 0.14, D, { at: [0, H * 0.93, 0], mat: 'strap', bev: 0.01 }); b.box(bw * 0.3, H * 0.12, 0.03, { at: [0, H * 0.6, D * 0.49], mat: 'strap', bev: b.detail > 1 ? 0.006 : 0 }); quad(b, bw * 0.34, H * 0.2, { at: [0, H * 0.3, D * 0.4905], rot: [-1.5, 0, 0], mat: 'label' }); }); }
  }
};
prop({
  id: 'rack', name: 'Warehouse shelf', cat: 'Industrial', style: { wonk: 0.3, grad: 0.35, edge: 0.4 },
  params: [R('bays', 'Bays', 1, 4, 1, 1), R('w', 'Bay width', 1, 3.6, 0.1, 2.4, 'm'), R('h', 'Height', 1.4, 7, 0.1, 3, 'm'), R('d', 'Depth', 0.4, 1.4, 0.05, 0.9, 'm'), R('levels', 'Shelves', 1, 6, 1, 2), S('deck', 'Shelf surface', { wire: 'Wire mesh', wood: 'Wood', steel: 'Steel', none: 'Beams only' }, 'wire'),
    S('load', 'Goods', { mixed: 'Mixed', boxes: 'Boxes', pallets: 'Pallets', bins: 'Plastic bins', none: 'Empty' }, 'mixed'), Object.assign(R('fill', 'Fill', 0.1, 1, 0.05, 0.85), { when: p => p.load !== 'none' }), Object.assign(T('floor', 'Goods on the floor', true), { when: p => p.load !== 'none' }), T('guard', 'Post guards', true), T('back', 'Back braces', false), T('sign', 'Bay numbers', true)],
  colors: { post: ['Posts', '#2f6da8', 0.5, 0.25], beam: ['Beams', '#ee7a2b', 0.5, 0.2], deck: ['Shelves', '#aab4ba', 0.4, 0.7], wood: ['Wood', '#c8965a', 0.9], hole: ['Post holes', '#15324d', 0.9], guard: ['Post guards', '#f6c22f', 0.55, 0.1], ink: ['Stripes and numbers', '#25282b', 0.8], sign: ['Number plate', '#f7f3e4', 0.7], card: ['Boxes', '#cf9d62', 0.95], card2: ['Second box', '#b98450', 0.95], tape: ['Tape', '#ead9ab', 0.5], label: ['Labels', '#f7f4ec', 0.8], seam: ['Box seams', '#8a5f38', 1], strap: ['Straps and lids', '#363d43', 0.6], bin: ['Plastic bins', '#3f8f7c', 0.5], drum: ['Drums', '#c8493a', 0.45, 0.2], sack: ['Sacks', '#e6d9bd', 0.95] },
  make(b, p) {
    const { bays, w, h, d, levels } = p, pw = 0.08, L = bays * w, Z = d / 2 - 0.035, bh = 0.1, q = b.fork(), step = h / (levels + 0.35), ys = Array.from({ length: levels }, (_, i) => step * (i + 1));
    for (let i = 0; i <= bays; i++) b.group([-L / 2 + i * w, 0, 0], null, () => {
      for (const s of [1, -1]) {
        b.box(pw, h, 0.07, { at: [0, h / 2, s * Z], mat: 'post', bev: 0.01 }); b.box(0.15, 0.014, 0.13, { at: [0, 0.007, s * Z], mat: 'post', bev: 0.004 });
        if (b.detail) { const n = Math.floor((h - 0.3) / [0, 0.2, 0.1][b.detail]); for (let k = 0; k < n; k++) { const y = 0.2 + (h - 0.3) * k / n; if (ys.some(v => abs(v - bh / 2 - y) < 0.11)) continue; for (const x of [-1, 1]) quad(b, 0.013, 0.036, { at: [x * 0.02, y, s * (Z + 0.0362)], rot: [0, s > 0 ? 0 : 180, 0], mat: 'hole' }); } }
        if (b.detail) for (const x of [-1, 1]) b.stud(0.011, [x * 0.057, 0.014, s * Z], 'y', { mat: 'deck' });
      }
      const n = max(1, round((h - 0.3) / (d * 0.95))), D = Z * 2 - 0.05, dy = (h - 0.3) / n; for (let k = 0; k < n; k++) { const e = k % 2 ? 1 : -1; b.box(0.026, hypot(D, dy) - 0.02, 0.03, { at: [0, 0.15 + dy * (k + 0.5), 0], rot: [e * Math.atan2(D, dy) * 180 / PI, 0, 0], mat: 'post', bev: 0 }); } for (const y of [0.13, h - 0.13]) b.box(0.03, 0.04, D, { at: [0, y, 0], mat: 'post', bev: 0 });
      if (p.guard) { const G = 0.36, z = Z + 0.075; b.box(0.2, G, 0.022, { at: [0, G / 2, z], mat: 'guard', bev: 0.006 }); for (const x of [-1, 1]) b.box(0.022, G, 0.13, { at: [x * 0.089, G / 2, z - 0.074], mat: 'guard', bev: 0.006 }); PS.stripes(b, 0.18, G - 0.05, 2, { at: [0, G / 2, z + 0.0124], mat: 'ink' }); }
      if (p.sign && i < bays) b.group([0, min(h - 0.2, 1.75), Z + 0.043], null, () => { b.box(0.16, 0.2, 0.012, { mat: 'sign', bev: 0.004 }); b.digits(String(i + 1), 0.13, { at: [0, 0, 0.0072], mat: 'ink' }); });
    });
    for (let i = 0; i < bays; i++) b.group([-L / 2 + w * (i + 0.5), 0, 0], null, () => {
      const W = w - pw;
      for (const y of ys) {
        for (const s of [1, -1]) { b.box(W, bh, 0.045, { at: [0, y - bh / 2, s * Z], mat: 'beam', bev: 0.01 }); for (const x of [-1, 1]) b.box(0.045, 0.19, 0.082, { at: [x * (W / 2 - 0.0225), y - bh / 2 - 0.015, s * Z], mat: 'beam', bev: 0.006, tint: -0.5 }); }
        const D = d - 0.02;
        if (p.deck === 'wire') { const n = max(4, round(W / [0.3, 0.15, 0.1][b.detail])), m = max(2, round(d / 0.3)); for (let k = 0; k < n; k++) b.box(0.009, 0.009, D, { at: [-W / 2 + W * (k + 0.5) / n, y + 0.0045, 0], mat: 'deck', bev: 0 }); for (let k = 0; k <= m; k++) b.box(W - 0.004, 0.008, 0.009, { at: [0, y - 0.003, -Z * 0.93 + Z * 1.86 * k / m], mat: 'deck', bev: 0 }); }
        if (p.deck === 'wood') { const n = max(2, round(d / 0.19)); for (let k = 0; k < n; k++) b.plank(W - 0.01, D / n * 0.97, 0.022, { at: [0, y + 0.011, -D / 2 + D * (k + 0.5) / n], rot: [-90, 0, 0], mat: 'wood', grainMat: 'seam', wonk: 0.3 }); }
        if (p.deck === 'steel') { b.box(W - 0.004, 0.022, D, { at: [0, y + 0.011, 0], mat: 'deck', bev: 0.004 }); }
      }
      if (p.back) { const y0 = 0.2, y1 = min(h - 0.15, y0 + W * 1.1), a = Math.atan2(y1 - y0, W) * 180 / PI; for (const s of [1, -1]) b.box(hypot(W, y1 - y0), 0.03, 0.008, { at: [0, (y0 + y1) / 2, -Z - 0.04 - (s > 0 ? 0.009 : 0)], rot: [0, 0, s * a], mat: 'post', bev: 0 }); }
      if (p.load === 'none') return;
      const lift = { wire: 0.0092, wood: 0.024, steel: 0.0222, none: 0.0004 }[p.deck], beams = p.deck === 'none';
      for (let k = p.floor ? -1 : 0; k < levels; k++) {
        const y = k < 0 ? 0 : ys[k] + lift, room = (k + 1 < levels ? ys[k + 1] - bh : ys[levels - 1] + step * 0.85) - y - 0.1; if (room < 0.12) continue;
        const n = max(1, Math.floor((W - 0.06) / 0.95)), cw = (W - 0.06) / n;
        for (let c = 0; c < n; c++) {
          const f = q.fork ? q.fork() : b.fork(), go = f.chance(p.fill); if (!go) continue;
          let kind = p.load === 'mixed' ? f.pick(room > 0.6 ? ['boxes', 'bins', 'pallet', 'pallet'] : ['boxes', 'bins']) : p.load === 'pallets' ? 'pallet' : p.load; if (beams && k >= 0 && kind !== 'pallet') kind = 'pallet';
          b.group([-W / 2 + 0.03 + cw * (c + 0.5) + f.sym(0.015) * b.wonk, y, 0], [0, f.sym(1.2) * b.wonk, 0], () => CARGO[kind](b, f, cw * 0.9, min(room, 1.2), d * (kind === 'pallet' ? 0.98 : 0.9)));
        }
      }
    });
  }
});

/* ---------- IBC tank ---------- */
prop({
  id: 'ibc', name: 'IBC tank', cat: 'Industrial', style: { wonk: 0.1, grad: 0.3, edge: 0.4 },
  params: [R('w', 'Width', 0.7, 1.8, 0.05, 1.2, 'm'), R('h', 'Height', 0.7, 1.8, 0.05, 1.16, 'm'), R('d', 'Depth', 0.7, 1.6, 0.05, 1, 'm'), R('fill', 'Liquid level', 0, 1, 0.05, 0.65), R('bars', 'Cage density', 0.5, 1.5, 0.1, 1), S('base', 'Base', { steel: 'Steel', wood: 'Wood', plastic: 'Plastic' }, 'steel'), S('mark', 'Sign', { none: 'None', warning: 'Warning', flame: 'Flammable', bolt: 'High voltage' }, 'warning'), T('plate', 'Label plate', true), T('valve', 'Valve', true), R('turn', 'Valve handle', 0, 90, 5, 0, '°'), R('stack', 'Stacked', 1, 3, 1, 1)],
  colors: { tank: ['Tank', '#eef1ea', 0.45], liquid: ['Liquid', '#7cc4d6', 0.35], cage: ['Cage', '#a9b3ba', 0.35, 0.8], steel: ['Steel base', '#8b969d', 0.45, 0.6], wood: ['Wooden base', '#c8965a', 0.9], plastic: ['Plastic base', '#2f3539', 0.8], cap: ['Lid and valve', '#d8402f', 0.5], black: ['Valve outlet', '#2b3034', 0.7], plate: ['Label plate', '#f4f5f1', 0.5, 0.2], sign: ['Sign', '#ffcf3a', 0.6], ink: ['Print', '#2a2d30', 0.8] },
  make(b, p) {
    const { w, d } = p, B = 0.15, H = p.h - B - 0.03, c = 1 + b.detail, X = w / 2 - 0.05, Z = d / 2 - 0.05, r = 0.1, q = b.fork(), one = k => {
      const f = b.fork(), y0 = B;
      // base
      const m = p.base, feet = [-1, 0, 1]; if (m === 'wood') { const n = 5; for (let i = 0; i < n; i++) b.box(w, 0.024, d / n * 0.86, { at: [0, B - 0.012, -d / 2 + d * (i + 0.5) / n], mat: 'wood', tint: f.sym(1), bev: 0.005 }); } else b.box(w, 0.03, d, { at: [0, B - 0.015, 0], mat: m, bev: 0.008 });
      const low = B - (m === 'wood' ? 0.024 : 0.03); for (const x of feet) { for (const z of feet) b.box(m === 'steel' ? 0.09 : 0.13, low - 0.022, m === 'steel' ? 0.09 : 0.12, { at: [x * (w / 2 - 0.066), 0.022 + (low - 0.022) / 2, z * (d / 2 - 0.062)], mat: m, tint: f.sym(1), bev: 0.008 }); b.box(0.13, 0.022, d, { at: [x * (w / 2 - 0.066), 0.011, 0], mat: m, tint: f.sym(1), bev: 0.005 }); }
      // bottle, split at the liquid level so the lower part can show the liquid's color
      const y1 = y0 + H, P = [[0, 0.045], [0.035, 0]], g = 0.012; for (const t of [0.36, 0.68]) if (b.detail) P.push([H * t - 0.035, 0], [H * t - 0.012, g], [H * t + 0.012, g], [H * t + 0.035, 0]); P.push([H - 0.09, 0], [H - 0.045, 0.02], [H - 0.02, 0.07]);
      const lv = p.fill * (H - 0.1), rows = []; let done = p.fill <= 0; P.forEach((v, i) => { if (!done && v[0] >= lv - 0.004) { if (v[0] > lv + 0.004) { const a = P[i - 1], t = (lv - a[0]) / (v[0] - a[0]); rows.push([lv, lerp(a[1], v[1], t)]); } done = true; rows.level = rows.length - (v[0] > lv + 0.004 ? 1 : 0); } rows.push(v); }); const level = p.fill <= 0 ? 0 : rows.level == null ? 99 : rows.level;
      loft(b, rows.map(v => flat(y0 + v[0], X - v[1], Z - v[1], max(0.03, r - v[1] * 0.5), c)), { mat: 'tank', slot: i => (i < level ? 'liquid' : 'tank'), smooth: 45 });
      b.cyl(0.13, 0.03, b.seg(18, 10), { at: [0, y1 - 0.012, 0], mat: 'tank', bev: 0.006 }); b.cyl(0.105, 0.045, b.seg(18, 10), { at: [0, y1 + 0.022, 0], mat: 'cap', bev: 0.008 }); if (b.detail) { const n = 6; for (let i = 0; i < n; i++) b.group([0, y1 + 0.022, 0], [0, i * 360 / n, 0], () => b.box(0.018, 0.036, 0.016, { at: [0, 0, 0.106], mat: 'cap', bev: 0.004 })); }
      // cage: upright tubes inside, level hoops outside, two bars over the top
      const t = 0.0095, vx = X + t + 0.003, vz = Z + t + 0.003, e = vx + t * 1.7, ez = vz + t * 1.7, top = y1 - 0.02, nx = max(4, round(w / 0.17 * p.bars / 2) * 2), nz = max(3, round(d / 0.17 * p.bars)), side = b.seg(5, 4), tube = (x, z) => b.cyl(t, top - y0 + 0.01, side, { at: [x, (top + y0) / 2, z], mat: 'cage', bev: 0, smooth: 80 }), rx = X - r * 0.9, rz = Z - r * 0.9;
      for (let i = 0; i < nx; i++) for (const s of [1, -1]) tube(lerp(-rx, rx, i / (nx - 1)), s * vz); for (let i = 0; i < nz; i++) for (const s of [1, -1]) tube(s * vx, lerp(-rz, rz, i / (nz - 1)));
      const hoops = max(3, round(H / 0.2 * p.bars)); for (let i = 0; i < hoops; i++) { const y = i ? lerp(y0 + 0.2, top, (i - 1) / (hoops - 2)) : y0 + 0.008; b.sweep(flat(y, e, ez, r + 0.03, c), t * (i === hoops - 1 ? 1.5 : 1.1), side, { mat: 'cage', closed: true, up: [0, 1, 0] }); }
      for (const s of [1, -1]) b.sweep([[s * w * 0.27, top, -ez], [s * w * 0.27, y1 + 0.012, -Z + 0.08], [s * w * 0.27, y1 + 0.012, Z - 0.08], [s * w * 0.27, top, ez]], t * 1.2, side, { mat: 'cage', up: [1, 0, 0] });
      // plate and sign on the front
      const fz = ez + t * 1.2; if (p.plate) b.group([-w * 0.17, y0 + H * 0.56, fz + 0.004], null, () => { const pw = w * 0.4, ph = H * 0.3; b.box(pw, ph, 0.008, { mat: 'plate', bev: 0.003 }); for (let i = 0; i < 4; i++) { const L = pw * [0.6, 0.78, 0.7, 0.4][i]; quad(b, L, ph * (i ? 0.055 : 0.12), { at: [-pw * 0.42 + L / 2, ph * (0.3 - i * 0.17 - (i ? 0.06 : 0)), 0.0054], mat: 'ink' }); } for (const x of [1, -1]) for (const y of [1, -1]) b.stud(0.007, [x * (pw / 2 - 0.015), y * (ph / 2 - 0.015), 0.004], 'z', { mat: 'cage' }); });
      if (p.mark !== 'none') { const s = min(w, H) * 0.17; b.extrude([[s, 0], [0, s], [-s, 0], [0, -s]], 0.008, { at: [w * 0.24, y0 + H * 0.56, fz + 0.004], mat: 'sign', bev: 0.002 }); PS.mark(b, p.mark, s * 0.95, { at: [w * 0.24, y0 + H * 0.56, fz + 0.0094], mat: 'ink' }); }
      // valve at the bottom of the front
      if (p.valve) { b.cyl(0.062, 0.05, b.seg(14, 8), { at: [0, y0 + 0.1, Z + 0.015], rot: [90, 0, 0], mat: 'tank', bev: 0.006 }); b.cyl(0.04, 0.12, b.seg(12, 8), { at: [0, y0 + 0.1, Z + 0.085], rot: [90, 0, 0], mat: 'black', bev: 0.004 }); b.cyl(0.05, 0.035, b.seg(14, 8), { at: [0, y0 + 0.1, Z + 0.155], rot: [90, 0, 0], mat: 'cap', bev: 0.006 }); b.cyl(0.018, 0.035, 8, { at: [0, y0 + 0.148, Z + 0.1], mat: 'black', bev: 0.003 }); }
    };
    const up = B + H + 0.03 + 0.016; for (let k = 0; k < p.stack; k++) {
      b.group([k ? q.sym(0.02) : 0, k * up, k ? q.sym(0.02) : 0], [0, 0, 0], () => one(k));
    }
    if (p.valve) b.moving('ValveHandle', [0, B + 0.165, Z + 0.1], [0, p.turn, 0], () => { b.cyl(0.02, 0.014, 8, { mat: 'cap', bev: 0.003 }); b.box(0.026, 0.012, 0.11, { at: [0, 0.003, 0.05], mat: 'cap', bev: 0.003, top: [0.9, 1] }); });
  }
});

/* ---------- fuse box ---------- */
prop({
  id: 'fusebox', name: 'Fuse box', cat: 'Industrial', style: { wonk: 0.2, grad: 0.3, edge: 0.45 },
  params: [R('w', 'Width', 0.25, 1.2, 0.05, 0.55, 'm'), R('h', 'Height', 0.35, 1.6, 0.05, 0.75, 'm'), R('d', 'Depth', 0.12, 0.4, 0.02, 0.2, 'm'), R('open', 'Door opened', 0, 160, 5, 110, '°'), S('type', 'Inside', { breaker: 'Breakers', fuse: 'Screw-in fuses' }, 'breaker'), R('rows', 'Rows', 1, 5, 1, 3), R('off', 'Switched off', 0, 1, 0.05, 0.15), S('sign', 'Door sign', { bolt: 'High voltage', warning: 'Warning', none: 'None' }, 'bolt'), S('mount', 'Mounting', { wall: 'On the wall', posts: 'On posts' }, 'wall'), R('pipes', 'Pipes', 0, 4, 1, 2), T('lever', 'Main switch', true), Object.assign(T('on', 'Main switch on', true), { when: p => p.lever }), T('lamps', 'Door lights', true), T('wires', 'Loose wires', true)],
  colors: { body: ['Box', '#8d9ca3', 0.5, 0.35], door: ['Door', '#9dacb2', 0.5, 0.35], inner: ['Inside', '#59656c', 0.7, 0.2], panel: ['Cover plate', '#e9e6da', 0.7], breaker: ['Breakers', '#2f363b', 0.6], fuse: ['Fuse holders', '#fbf8ef', 0.35], metal: ['Metal', '#bcc5ca', 0.35, 0.8], pipe: ['Pipes', '#a4aeb4', 0.4, 0.7], red: ['Main switch', '#db3a2c', 0.45], glow: ['Green lights', '#66f08a', 0.3, 0, 1.4], amber: ['Red lights', '#ff5a3c', 0.3, 0, 1.4], sign: ['Sign', '#ffcf3a', 0.6], ink: ['Print', '#26292b', 0.8], wire1: ['Red wire', '#d8402f', 0.6], wire2: ['Blue wire', '#3277c8', 0.6], wire3: ['Yellow wire', '#f0bd2e', 0.6] },
  make(b, p) {
    const { w, h, d } = p, t = 0.014, q = b.fork(), y0 = p.mount === 'posts' ? 0.75 : 0, cy = y0 + h / 2, z = d / 2;
    b.group([0, cy, 0], null, () => {
      b.box(w, h, t, { at: [0, 0, -z + t / 2], mat: 'body', bev: 0.003, slots: [0, 0, 0, 0, 0, 'inner'] });
      for (const s of [1, -1]) { b.box(t, h, d - t, { at: [s * (w / 2 - t / 2), 0, t / 2], mat: 'body', bev: 0.003, slots: s > 0 ? ['inner'] : [0, 'inner'] }); b.box(w - t * 2, t, d - t, { at: [0, s * (h / 2 - t / 2), t / 2], mat: 'body', bev: 0.003, slots: s > 0 ? [0, 0, 'inner'] : [0, 0, 0, 'inner'] }); }
      b.box(w + 0.05, 0.016, d + 0.05, { at: [0, h / 2 + 0.008, 0.012], mat: 'body', bev: 0.005 }); // drip edge
      // cover plate with rows of breakers or fuses
      const W = w - 0.07, H = h - 0.07, pz = -z + d * 0.42, top = H * 0.17; b.box(W, H, 0.01, { at: [0, 0, pz], mat: 'panel', bev: 0.002 }); for (const x of [1, -1]) for (const y of [1, -1]) b.stud(0.007, [x * (W / 2 - 0.016), y * (H / 2 - 0.016), pz + 0.005], 'z', { mat: 'metal' });
      const y1 = H / 2 - top, rh = (H - top - 0.02) / p.rows, k = min(rh * 0.62, 0.11), f0 = pz + 0.005;
      b.group([0, H / 2 - top * 0.52, f0], null, () => { const s = min(top * 0.62, 0.09); b.box(s * 1.7, s, 0.03, { at: [0, 0, 0.015], mat: 'breaker', bev: 0.004 }); b.box(s * 0.9, s * 0.34, 0.026, { at: [0, p.on ? s * 0.16 : -s * 0.16, 0.036], rot: [p.on ? -18 : 18, 0, 0], mat: 'red', bev: 0.004 }); for (const x of [1, -1]) b.cyl(s * 0.13, 0.01, 8, { at: [x * s * 1.25, 0, 0.004], rot: [90, 0, 0], mat: (x > 0) === !!p.on ? 'glow' : 'amber', bev: 0.002 }); });
      for (let r = 0; r < p.rows; r++) b.group([0, y1 - rh * (r + 0.5), f0], null, () => {
        const full = p.type === 'fuse', n = max(2, Math.floor((W - 0.05) / (full ? k * 1.02 + 0.012 : max(0.034, k * 0.42)))), bw = (W - 0.05) / n; if (!full) b.box(W - 0.03, k * 0.5, 0.008, { at: [0, 0, 0.004], mat: 'metal', bev: 0 });
        for (let i = 0; i < n; i++) { const x = -(W - 0.05) / 2 + bw * (i + 0.5), off = q.chance(p.off) || !p.on;
          if (full) { const R0 = min(bw, k) * 0.46; b.box(R0 * 2.02, R0 * 2.02, 0.016, { at: [x, 0, 0.008], mat: 'breaker', bev: 0.004 }); b.lathe([[R0 * 0.86, 0.016], [R0 * 0.8, 0.036, 1], [R0 * 0.52, 0.042], [R0 * 0.48, 0.034]], b.seg(12, 7), { at: [x, 0, 0], rot: [90, 0, 0], mat: 'fuse', caps: 'top', capMat: off ? 'ink' : 'glow', smooth: 40 }); }
          else { b.box(bw * 0.92, k, 0.026, { at: [x, 0, 0.017], mat: 'breaker', tint: q.sym(1), bev: 0.003 }); b.box(bw * 0.42, k * 0.3, 0.018, { at: [x, (off ? -1 : 1) * k * 0.1, 0.032], rot: [off ? 24 : -24, 0, 0], mat: off ? 'red' : 'fuse', bev: b.detail > 1 ? 0.002 : 0 }); if (b.detail) quad(b, bw * 0.5, k * 0.11, { at: [x, k * 0.36, 0.0312], mat: off ? 'amber' : 'glow' }); }
        }
        if (b.detail) quad(b, W * 0.8, min(0.012, rh * 0.09), { at: [0, -k * 0.5 - rh * 0.1, 0.0012], mat: 'ink' });
      });
      if (p.wires && p.open > 20) { const n = 3 + b.detail; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, x = s * (W * (0.3 + 0.13 * q.next())), yb = -H / 2 + 0.03 + q.next() * H * 0.2, L = q.range(0.1, 0.22) + h * 0.12, D = z - pz + q.range(0.02, 0.07), P = []; const m = 4 + b.detail * 2; for (let j = 0; j <= m; j++) { const u = j / m; P.push([x + s * sin(u * 2.4) * 0.03 + q.sym(0.004), yb - L * u * u * 1.1, f0 - 0.004 + D * sin(min(1, u * 1.5) * PI / 2)]); } b.sweep(P, 0.0065, b.seg(5, 4), { mat: 'wire' + (i % 3 + 1) }); const e = P[m]; b.cyl(0.0035, 0.026, 5, { at: [e[0], e[1] - 0.01, e[2]], mat: 'metal', bev: 0 }); } }
      for (const s of [1, -1]) b.cyl(0.011, h * 0.12, 7, { at: [-w / 2 - 0.004, s * h * 0.32, z + 0.004], mat: 'metal', bev: 0.002 });
      if (p.mount === 'wall') for (const x of [1, -1]) for (const y of [1, -1]) b.group([x * (w / 2 + 0.018), y * h * 0.36, -z + 0.005], null, () => { b.box(0.05, 0.06, 0.01, { mat: 'body', bev: 0.002 }); b.stud(0.01, [x * 0.008, 0, 0.005], 'z', { mat: 'metal' }); });
    });
    // pipes with couplers and clamps
    const pr = min(0.026, w * 0.06), n = p.pipes; for (let i = 0; i < n; i++) { const down = i % 2 === 1, m = Math.ceil(n / 2), l = down ? Math.floor(n / 2) : m, j = i >> 1, x = (j - (l - 1) / 2) * w * 0.34 + (n > 1 ? 0.12 * w * (down ? 1 : -1) : 0), pz = -z + 0.03 + pr * 1.4; if (down && y0 === 0) { b.sweep([[x, 0.01, pz], [x, -0.2, pz], [x, -0.42, pz]], pr, b.seg(10, 6), { mat: 'pipe' }); b.cyl(pr * 1.5, 0.04, b.seg(8, 6), { at: [x, -0.02, pz], mat: 'metal', bev: 0.005, smooth: 25 }); b.box(pr * 4.4, 0.028, pr * 2.6, { at: [x, -0.26, pz - pr * 0.2], mat: 'metal', bev: 0.005 }); }
      else { const A = down ? 0 : y0 + h, E = down ? y0 : y0 + h + 0.42; b.cyl(pr, E - A, b.seg(10, 6), { at: [x, (A + E) / 2, pz], mat: 'pipe', bev: 0 }); b.cyl(pr * 1.5, 0.04, b.seg(8, 6), { at: [x, down ? y0 - 0.02 : y0 + h + 0.034, pz], mat: 'metal', bev: 0.005, smooth: 25 }); b.box(pr * 4.4, 0.028, pr * 2.6, { at: [x, down ? y0 * 0.4 : y0 + h + 0.27, pz - pr * 0.2], mat: 'metal', bev: 0.005 }); } }
    if (y0) for (const s of [1, -1]) { b.box(0.05, y0 + h * 0.9, 0.05, { at: [s * w * 0.4, (y0 + h * 0.9) / 2, -z - 0.026], mat: 'metal', bev: 0.006 }); b.box(0.14, 0.014, 0.16, { at: [s * w * 0.4, 0.007, -z - 0.026], mat: 'metal', bev: 0.004 }); for (const x of [1, -1]) b.stud(0.011, [s * w * 0.4 + x * 0.05, 0.014, -z + 0.03], 'y', { mat: 'pipe' }); }
    // door, hinged on the left
    b.moving('Door', [-w / 2, cy, z + 0.004], [0, -p.open, 0], () => {
      const W = w + 0.004, H = h - 0.002; b.box(W, H, 0.016, { at: [W / 2, 0, 0.008], mat: 'door', bev: 0.004 }); b.box(W * 0.84, H * 0.88, 0.008, { at: [W / 2, 0, 0.018], mat: 'door', bev: 0.004, tint: 0.5 }); const f = 0.0222;
      const s = min(w * 0.34, h * 0.22); if (p.sign !== 'none') { b.extrude([[-s * 0.62, -s * 0.5], [s * 0.62, -s * 0.5], [0, s * 0.58]], 0.006, { at: [W / 2, H * 0.08, f + 0.002], mat: 'sign', bev: 0.0015 }); PS.mark(b, p.sign, s * 0.52, { at: [W / 2, H * 0.08 - s * 0.13, f + 0.0062], mat: 'ink' }); }
      for (let i = 0; i < 4; i++) b.box(W * 0.4, H * 0.014, 0.008, { at: [W / 2, -H * (0.24 + i * 0.04), f], rot: [22, 0, 0], mat: 'inner', bev: 0 });
      if (p.lamps) for (let i = 0; i < 3; i++) { const x = W / 2 + (i - 1) * W * 0.16, r = min(0.018, w * 0.035); b.cyl(r * 1.35, 0.008, b.seg(12, 8), { at: [x, H * 0.34, f + 0.002], rot: [90, 0, 0], mat: 'metal', bev: 0.002 }); ball(b, r, { at: [x, H * 0.34, f + 0.004], rot: [90, 0, 0], from: 0, seg: 10, rings: 2 + b.detail, mat: i === 0 ? 'glow' : i === 1 ? 'sign' : 'amber' }); }
      b.box(0.03, H * 0.13, 0.012, { at: [W - 0.035, 0, 0.022], mat: 'metal', bev: 0.004 }); b.box(0.016, H * 0.09, 0.016, { at: [W - 0.035, -H * 0.01, 0.034], mat: 'breaker', bev: 0.004 });
      // circuit chart inside the door
      b.group([W / 2, H * 0.06, -0.0012], [0, 180, 0], () => { const a = W * 0.62, c = H * 0.5; quad(b, a, c, { mat: 'panel' }); if (b.detail) for (let i = 0; i < 6; i++) { const L = a * [0.5, 0.8, 0.7, 0.78, 0.6, 0.74][i]; quad(b, L, c * (i ? 0.025 : 0.05), { at: [-a * 0.4 + L / 2, c * (0.38 - i * 0.145), 0.001], mat: 'ink' }); } });
    });
    if (p.lever) { const x = w / 2, y = cy + h * 0.12; b.box(0.03, h * 0.24, min(d * 0.5, 0.1), { at: [x + 0.013, y, 0], mat: 'inner', bev: 0.005 }); b.moving('MainSwitch', [x + 0.03, y, 0], [p.on ? -42 : 222, 0, 0], () => { b.cyl(0.02, 0.02, b.seg(12, 8), { at: [0.006, 0, 0], rot: [0, 0, 90], mat: 'metal', bev: 0.003 }); b.box(0.012, h * 0.17, 0.018, { at: [0.014, h * 0.085, 0], mat: 'metal', bev: 0.003 }); b.cyl(0.014, 0.07, b.seg(10, 7), { at: [0.036, h * 0.17, 0], rot: [0, 0, 90], mat: 'red', bev: 0.004 }); }); }
    PS.drop(b);
  }
});

/* ---------- trash bags ---------- */
prop({
  id: 'trashbags', name: 'Trash bags', cat: 'Industrial', style: { wonk: 0.6, grad: 0.4, edge: 0.6, tint: 0.4 },
  params: [R('count', 'Bags', 1, 10, 1, 4), R('r', 'Bag size', 0.15, 0.6, 0.01, 0.3, 'm'), R('full', 'Fullness', 0.4, 1.3, 0.05, 0.9), R('wrinkle', 'Wrinkles', 0, 1, 0.05, 0.55), S('top', 'Top', { ruffle: 'Tied', ears: 'Knotted', mix: 'Both' }, 'mix'), R('mix', 'Second color', 0, 1, 0.05, 0.25), T('litter', 'Litter around', true)],
  colors: { bag: ['Bags', '#33393f', 0.32], bag2: ['Second bags', '#4f86b8', 0.35], tie: ['Ties', '#e8463a', 0.5], can: ['Cans', '#d5473a', 0.35, 0.5], metal: ['Can lids', '#c9d1d6', 0.3, 0.85], paper: ['Paper', '#f4efe2', 0.95], card: ['Cardboard', '#cf9d62', 0.95], glass: ['Bottles', '#5fa46a', 0.2], peel: ['Banana peel', '#f3cb3e', 0.7] },
  make(b, p) {
    const R0 = p.r, W = p.wrinkle, bag = (k, f) => {
      const r = R0 * f.range(0.88, 1.08), H = r * 1.95 * lerp(0.62, 1, (p.full - 0.4) / 0.9), sd = f.int(0, 999), folds = f.int(6, 9), ph = f.range(0, 6.28), mat = f.chance(p.mix) ? 'bag2' : 'bag', ears = p.top === 'ears' || (p.top === 'mix' && f.chance(0.5)), fat = lerp(1.1, 0.98, (p.full - 0.4) / 0.9), n = b.seg(18, 10), tint = f.sym(1);
      const prof = [[0.62, 0], [0.88, 0.07], [1, 0.24], [0.99, 0.42], [0.86, 0.62], [0.6, 0.8], [0.3, 0.93], [0.13, 1]]; if (b.detail === 0) prof.splice(3, 1);
      const P = prof.map(v => [v[0] * r * fat, v[1] * H]), nk = r * 0.12;
      if (!ears) P.push([nk * 1.05, H * 1.035], [nk * 2.1, H * 1.035 + r * 0.16], [nk * 3, H * 1.035 + r * 0.3], [nk * 2.6, H * 1.035 + r * 0.29], [nk * 0.7, H * 1.035 + r * 0.07]); const m = prof.length;
      b.lathe(P, n, { mat, tint, smooth: 48, caps: true,
        rFn: (a, y, R, i) => { const u = min(1, y / H), up = i >= m, g = up ? 0.2 : 0.02 + 0.2 * u * u * u + 0.05 * u; return R * (1 + cos(a * folds + ph + u * 1.2) * g * W * (i ? 1 : 0.3) + (up ? 0 : PS.noise(sin(a) * 1.7 + 3, y / r * 1.5, cos(a) * 1.7, sd) * 0.24 * (0.35 + W * 0.65))); },
        yFn: (a, y, R, i) => (i > m + 1 && i < m + 4 ? y + cos(a * 3 + ph) * r * 0.07 : i && i < m - 1 ? y + PS.noise(sin(a) * 2, y / r * 2, cos(a) * 2, sd + 7) * r * 0.09 * W : y) });
      if (ears) { ball(b, r * 0.15, { at: [0, H * 1.03, 0], ry: 0.8, seg: 9, rings: 4 + b.detail, mat, tint }); for (const s of [1, -1]) b.lathe([[r * 0.05, 0], [r * 0.13, r * 0.16], [r * 0.15, r * 0.3], [r * 0.04, r * 0.44]], b.seg(8, 6), { at: [s * r * 0.05, H * 1.03, 0], rot: [f.sym(14), 0, s * -f.range(38, 62)], scale: [1, 1, 0.42], mat, tint, smooth: 50 }); }
      else b.ring(nk * 1.12, r * 0.032, b.seg(12, 7), b.detail ? 5 : 4, { at: [0, H * 1.02, 0], rot: [f.sym(6), 0, f.sym(6)], mat: 'tie' });
    };
    // ground layer in a ring, the rest on top
    const n = p.count, m = n <= 3 ? n : n <= 4 ? 3 : n <= 6 ? 4 : n - (n >> 1) + 1, mid = m >= 6 ? 1 : 0, k = m - mid, ring = k === 1 ? 0 : max(0.88 / sin(PI / k), mid ? 1.7 : 0) * R0, tall = R0 * 1.95 * lerp(0.62, 1, (p.full - 0.4) / 0.9), up = n - m, q = b.fork();
    for (let i = 0; i < n; i++) { const f = b.fork(), low = i < m; let x = 0, y = 0, z = 0, lean = 4, a = 0;
      if (low) { if (i < k) { a = PI * 2 * i / k + (k === 2 ? PI / 2 : 0.45) + f.sym(0.12); x = sin(a) * ring; z = cos(a) * ring; lean = k > 1 ? 7 : 3; } }
      else { const j = i - m, rr = up === 1 ? 0 : (0.75 / sin(PI / max(2, up))) * R0; a = PI * 2 * j / up + 1; x = sin(a) * rr; z = cos(a) * rr; y = tall * (up === 1 && !mid ? 0.6 : 0.7); lean = 12; }
      b.group([x, y, z], [f.sym(lean) * b.wonk * 1.6, f.range(0, 360), f.sym(lean) * b.wonk * 1.6], () => bag(i, f)); }
    if (p.litter) { const far = ring + R0 * 1.22 + 0.12, spot = (a, r, fn) => b.group([sin(a) * r, 0, cos(a) * r], [0, q.range(0, 360), 0], fn);
      spot(0.35, far, () => { const r = 0.033, h = 0.115; b.lathe([[r * 0.8, 0], [r, h * 0.08], [r, h * 0.9], [r * 0.8, h]], b.seg(12, 8), { at: [0, r, 0], rot: [90, 0, 0], mat: 'can', capMat: 'metal', smooth: 50 }); });
      spot(0.95, far * 1.08, () => b.pillow(0.13, 0.11, 0.12, 2 + b.detail, { at: [0, 0.05, 0], round: 1, mat: 'paper', smooth: 15, fn: v => { const g = 1 + PS.noise(v[0] * 42, v[1] * 42, v[2] * 42, b.seed) * 0.3; v[0] *= g; v[1] *= g; v[2] *= g; } }));
      spot(-0.5, far * 1.1, () => { const r = 0.036; b.lathe([[r * 0.85, 0], [r, 0.012], [r, 0.14], [r * 0.42, 0.2], [r * 0.38, 0.255], [r * 0.48, 0.262], [r * 0.48, 0.275]], b.seg(12, 8), { at: [-0.13, r, 0], rot: [0, 0, -90], mat: 'glass', smooth: 50 }); });
      spot(-1.25, far * 1.02, () => { b.extrude([[-0.15, -0.1], [0.14, -0.11], [0.15, 0.04], [0.09, 0.1], [-0.14, 0.11]], 0.01, { at: [0, 0.012, 0], rot: [-88, 0, 0], mat: 'card', bev: 0.002 }); });
      spot(1.7, far * 1.05, () => { for (let i = 0; i < 4; i++) b.group([0, 0, 0], [0, i * 90 + q.sym(20), 0], () => PS.sheet(b, 2, 3 + b.detail, (u, v, s) => [(0.5 - u) * 0.05 * sin((1 - v * 0.86) * PI * 0.55 + 0.08) * (1 - v * 0.4), 0.034 * cos(v * PI * 0.5) + 0.006 + s * 0.0025 - abs(u - 0.5) * 0.012 * (1 - v), 0.004 + v * 0.105], { mat: 'peel' })); b.cyl(0.008, 0.03, 6, { at: [0, 0.052, 0], rot: [12, 0, 0], mat: 'peel', bev: 0.002 }); }); }
    PS.drop(b);
  }
});

/* Wheel with a treaded tire and a disc rim, axle along y. */
const tireWheel = (b, r) => {
  const T0 = r * 0.2, n = b.seg(24, 12); b.lathe([[r * 0.68, -T0 * 0.7], [r * 0.9, -T0], [r * 0.99, -T0 * 0.6], [r * 0.99, T0 * 0.6], [r * 0.9, T0], [r * 0.68, T0 * 0.7]], n, { closed: true, mat: 'rubber', smooth: 45 });
  if (b.detail) { const m = 14; for (let i = 0; i < m; i++) b.group([0, 0, 0], [0, i * 360 / m, 0], () => b.box(r * 0.14, T0 * 1.25, r * 0.05, { at: [0, i % 2 ? T0 * 0.12 : -T0 * 0.12, r * 0.968], mat: 'rubber', bev: 0.003, top: [0.8, 1] })); }
  b.lathe([[r * 0.18, -T0 * 0.3], [r * 0.55, -T0 * 0.35], [r * 0.7, -T0 * 0.75, 1], [r * 0.7, T0 * 0.75], [r * 0.55, T0 * 0.35], [r * 0.18, T0 * 0.3]], n, { closed: true, mat: 'rim', smooth: 35 }); b.cyl(r * 0.2, T0 * 1.7, b.seg(12, 8), { mat: 'rim', bev: r * 0.02 }); if (b.detail) for (const e of [1, -1]) for (let i = 0; i < 5; i++) { const a = PI * 2 * i / 5; b.group([sin(a) * r * 0.38, e * (T0 * 0.33 + 0.0016), cos(a) * r * 0.38], [e > 0 ? -90 : 90, 0, 0], () => b.decal(circle(r * 0.085, 8), { mat: 'metal' })); }
};

/* ---------- wheelbarrow ---------- */
prop({
  id: 'wheelbarrow', name: 'Wheelbarrow', cat: 'Industrial', style: { wonk: 0.3, grad: 0.35, edge: 0.45 },
  params: [R('l', 'Tray length', 0.6, 1.5, 0.05, 0.95, 'm'), R('w', 'Tray width', 0.4, 1, 0.05, 0.66, 'm'), R('deep', 'Tray depth', 0.12, 0.5, 0.02, 0.28, 'm'), S('type', 'Tray', { steel: 'Steel', wood: 'Wood' }, 'steel'), R('r', 'Wheel radius', 0.12, 0.32, 0.01, 0.2, 'm'), R('wheels', 'Wheels', 1, 2, 1, 1), R('turn', 'Wheel turn', 0, 360, 5, 0, '°'), S('load', 'Load', { none: 'Empty', dirt: 'Dirt', sand: 'Sand', bricks: 'Bricks', stones: 'Stones', sacks: 'Sacks' }, 'dirt'), Object.assign(R('fill', 'Load amount', 0.2, 1, 0.05, 0.7), { when: p => p.load !== 'none' }), T('bar', 'Front bar', true)],
  colors: { tray: ['Steel tray', '#3f8f5a', 0.45, 0.2], wood: ['Wooden tray', '#c08a50', 0.9], frame: ['Frame', '#3b444b', 0.5, 0.5], grip: ['Grips', '#e2622d', 0.75], rubber: ['Tire', '#25292c', 0.9], rim: ['Wheel rim', '#e8c23a', 0.45, 0.2], metal: ['Bolts and axle', '#aab4ba', 0.35, 0.8], dirt: ['Dirt', '#7a5236', 1], sand: ['Sand', '#e3c181', 1], brick: ['Bricks', '#b9553d', 0.9], stone: ['Stones', '#959ca0', 0.95], sack: ['Sacks', '#e6d9bd', 0.95] },
  make(b, p) {
    const { l, w, r } = p, D = p.deep, hb = max(0.3, r * 1.75), t = p.type === 'wood' ? 0.02 : 0.01, a0 = l * 0.28, c0 = -l * 0.08, b0 = w * 0.34, c = 1 + b.detail, q = b.fork(), two = p.wheels > 1, ax = l / 2 + r * 0.3, at = (f, k) => [lerp(a0, l / 2, f) - k, lerp(b0, w / 2, f) - k, lerp(c0, 0, f)]; // inside of the tray at depth fraction f
    if (p.type === 'steel') {
      const g = (y, f, k, rr) => { const v = at(f, k); return flat(y, v[0], v[1], rr, c + 1, v[2]); }, e = 0.02;
      loft(b, [g(hb, 0, 0, 0.07), g(hb + D, 1, 0, 0.1), g(hb + D + 0.002, 1, -e, 0.12), g(hb + D + 0.016, 1, -e, 0.12), g(hb + D + 0.016, 1, t, 0.092), g(hb + t, 0, t, 0.062)], { mat: 'tray', smooth: 40, edge: [2] });
    } else {
      const lo = at(0, 0), hi = at(1, 0), y = f => hb + D * f, P = (f, sx, sz, ex) => { const v = at(f, 0); return [v[2] + sx * v[0], y(f), sz * (v[1] + (ex || 0))]; };
      b.box(lo[0] * 2 + t, t, lo[1] * 2 + t, { at: [lo[2], hb - t / 2 + 0.001, 0], mat: 'wood', tint: q.sym(1), bev: 0.004 }); const n = max(1, round(D / 0.14)), gap = 0.006 / D;
      for (let i = 0; i < n; i++) { const f = i / n + (i ? gap : 0), g = (i + 1) / n; for (const s of [1, -1]) { const A = P(f, -1, s), B2 = P(f, 1, s), C = P(g, 1, s), E = P(g, -1, s); slab(b, s > 0 ? [A, B2, C, E] : [B2, A, E, C], t, { mat: 'wood', tint: q.sym(1) }); const F = P(f, s, 1, t), G = P(f, s, -1, t), I = P(g, s, -1, t), J = P(g, s, 1, t); slab(b, s > 0 ? [F, G, I, J] : [G, F, J, I], t, { mat: 'wood', tint: q.sym(1) }); } }
      for (const sx of [1, -1]) for (const sz of [1, -1]) { const A = P(0.04, sx, sz), B2 = P(1, sx, sz), v = PS.sub(B2, A); b.sweep([PS.add(A, [sx * t * 0.7, 0, sz * t * 0.7]), PS.add(B2, [sx * t * 0.7, 0.002, sz * t * 0.7])], 0.021, 4, { mat: 'metal' }); }
      void hi;
    }
    // frame: one bent tube on each side from the grip to the axle
    const yr = hb - 0.022, z0 = b0 * 0.8, zh = min(w * 0.42, 0.29), hx = -l / 2 - 0.5, fork = two ? w * 0.2 : 0.075, tr = 0.017, side = b.seg(8, 5), yh = hb + D * 0.42 + 0.03;
    for (const s of [1, -1]) {
      const path = [[hx, yh, s * zh], [hx + 0.16, yh - 0.012, s * zh], [c0 - a0 - 0.02, yr, s * z0], [c0 + a0 * 0.75, yr, s * z0], [ax, r, s * fork]]; b.sweep(path, tr, side, { mat: 'frame', up: [0, 1, 0] });
      b.sweep([[hx - 0.012, yh + 0.001, s * zh], [hx + 0.125, yh - 0.0092, s * zh]], tr * 1.45, b.seg(9, 6), { mat: 'grip' });
      const f0 = c0 - a0 * 0.2, f1 = c0 - a0 * 1.0, z1 = s * (z0 + 0.035); b.sweep([[f0, yr, s * z0], [f0 - 0.05, 0.022, z1], [f1 - 0.01, 0.016, z1], [f1 - 0.03, 0.06, z1], [f1, yr, s * z0]], tr * 0.9, side, { mat: 'frame', up: [0, 0, 1] });
      b.sweep([[c0 + a0 * 0.95, yr - 0.03, s * lerp(z0, fork, 0.3)], [lerp(c0 + a0, l / 2, 0.62) + 0.012, hb + D * 0.6, s * lerp(z0, fork, 0.3)]], tr * 0.75, side, { mat: 'frame' });
      b.box(0.05, 0.05, 0.012, { at: [ax, r, s * (fork + tr * 0.4)], mat: 'metal', bev: 0.004 }); if (b.detail) b.stud(0.014, [ax, r, s * (fork + tr * 0.4 + 0.006)], s > 0 ? 'z' : '-z', { mat: 'metal' });
    }
    b.cyl(tr * 0.8, z0 * 2 + 0.07, side, { at: [c0 - a0 * 0.62, 0.13, 0], rot: [90, 0, 0], mat: 'frame', bev: 0 }); for (const x of [-0.6, 0.45]) b.box(0.04, 0.012, z0 * 2 + 0.05, { at: [c0 + a0 * x, hb - 0.006, 0], mat: 'frame', bev: 0.002 });
    if (p.bar && !two) { const k = 3 + b.detail * 2, P = [], R1 = r + 0.05; for (const s of [1, -1]) for (let i = 0; i <= k; i++) { const u = s > 0 ? i / k : 1 - i / k, a = lerp(0, 1, u); P.push([ax + R1 * min(1, a * 1.25), r + 0.03 * a, s * fork * (a > 0.8 ? 1 - (a - 0.8) * 1.6 : 1)]); } b.sweep(P, tr * 0.7, side, { mat: 'frame', up: [0, 1, 0] }); }
    // wheel or pair of wheels on one axle
    b.moving(two ? 'Wheels' : 'Wheel', [ax, r, 0], [0, 0, -p.turn], () => {
      b.cyl(0.013, (two ? fork + 0.09 : fork + 0.012) * 2, 8, { rot: [90, 0, 0], mat: 'metal', bev: 0.002 }); for (const s of two ? [1, -1] : [0]) b.group([0, 0, s * (fork + 0.056)], [90, 0, 0], () => {
        tireWheel(b, r);
      });
    });
    // load
    if (p.load === 'dirt' || p.load === 'sand') { const f = lerp(0.35, 0.92, p.fill), v = at(f, t * 0.5), y = hb + D * f, H = min(v[0], v[1]) * lerp(0.25, 0.75, p.fill), S1 = [1, 0.84, 0.62, 0.38, 0.14], sd = b.seed, lump = p.load === 'dirt' ? 0.2 : 0.07, rings = (b.detail ? S1 : [1, 0.6, 0.2]).map(s => flat(0, v[0] * s, v[1] * s, 0.09 * s, c + 1, v[2]).map(P => [P[0], y + H * (1 - s * s) * (1 + (s < 0.95 ? PS.noise(P[0] * 9, 1, P[2] * 9, sd) * lump * 1.6 : 0)), P[2]])); loft(b, rings, { mat: p.load, caps: 'top', smooth: p.load === 'dirt' ? 28 : 60 });
      if (p.load === 'dirt' && b.detail) for (let i = 0; i < 7; i++) { const a = q.range(0, 6.28), s = q.range(0.2, 0.75), g = q.range(0.018, 0.036); PS.rock(b, q, g, g * 0.8, 7, i % 3 ? 'dirt' : 'stone', { at: [v[2] + sin(a) * v[0] * s, y + H * (1 - s * s) + g * 0.3, cos(a) * v[1] * s] }); } }
    const heap = (sx, sy, sz, gap, fn) => { const n = max(1, round(lerp(D * 0.7, D * 1.55, p.fill) / sy)); for (let k = 0; k < n; k++) { const y = hb + t + sy * k, f = min(1, (y - hb) / D), over = max(0, (y + sy - hb - D) / sy), v = at(f, t + gap), X = v[0] - over * sx * 0.55, Z = v[1] - over * sz * 0.55, nx = max(1, Math.floor(X * 2 / sx)), nz = max(1, Math.floor(Z * 2 / sz)); if (X < sx * 0.4 || Z < sz * 0.4) break; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (k < n - 1 || q.chance(0.72)) fn(v[2] + (i - (nx - 1) / 2) * X * 2 / nx, y + sy / 2, (j - (nz - 1) / 2) * Z * 2 / nz); } };
    if (p.load === 'bricks') heap(0.215, 0.072, 0.11, 0.014, (x, y, z) => b.box(0.2, 0.066, 0.096, { at: [x + q.sym(0.008), y, z], rot: [q.sym(3), q.sym(9), q.sym(3)], mat: 'brick', tint: q.sym(1), bev: 0.006 }));
    if (p.load === 'stones') heap(0.18, 0.12, 0.17, 0.056, (x, y, z) => PS.rock(b, q, q.range(0.09, 0.115), q.range(0.065, 0.08), b.detail ? 11 : 8, 'stone', { at: [x + q.sym(0.02), y, z + q.sym(0.02)], rot: [0, q.range(0, 360), 0] }));
    if (p.load === 'sacks') { const n = max(1, round(p.fill * 4)); for (let k = 0; k < n; k++) { const s = 0.13, y = hb + t + 0.014 + s * (k + 0.5), v = at(min(1, k * s / D), t + 0.01); b.pillow(min(v[0] * 1.62, 0.72), s * 1.2, min(v[1] * 1.56, 0.5), 3 + b.detail, { at: [v[2] + q.sym(0.012), y, 0], rot: [0, q.sym(5), 0], round: 0.35, mat: 'sack', tint: q.sym(1) }); } }
    PS.drop(b);
  }
});

/* ---------- hand truck ---------- */
prop({
  id: 'handtruck', name: 'Hand truck', cat: 'Industrial', style: { wonk: 0.3, grad: 0.35, edge: 0.45 },
  params: [R('h', 'Height', 0.8, 1.7, 0.05, 1.25, 'm'), R('w', 'Width', 0.28, 0.65, 0.01, 0.42, 'm'), R('toe', 'Plate depth', 0.12, 0.5, 0.01, 0.26, 'm'), S('grip', 'Handle', { loop: 'Loop', twin: 'Two grips' }, 'loop'), R('r', 'Wheel radius', 0.07, 0.22, 0.01, 0.13, 'm'), R('turn', 'Wheel turn', 0, 360, 5, 0, '°'), R('lean', 'Lean', 0, 60, 1, 0, '°'), S('load', 'Load', { none: 'Empty', boxes: 'Boxes', drum: 'Drum', gas: 'Gas cylinder', sacks: 'Sacks' }, 'boxes'), Object.assign(R('count', 'Load amount', 1, 5, 1, 3), { when: p => p.load === 'boxes' || p.load === 'sacks' }), Object.assign(T('strap', 'Strap', true), { when: p => p.load !== 'none' && p.load !== 'sacks' })],
  colors: { frame: ['Frame', '#d9432f', 0.45, 0.2], plate: ['Plate and axle', '#8f9ba3', 0.4, 0.7], grip: ['Grips', '#2b3035', 0.85], rubber: ['Tires', '#25292c', 0.9], rim: ['Wheel rims', '#d5dade', 0.4, 0.5], metal: ['Bolts', '#aab4ba', 0.35, 0.8], card: ['Boxes', '#cf9d62', 0.95], tape: ['Tape', '#ead9ab', 0.5], label: ['Labels', '#f7f4ec', 0.8], drum: ['Drum', '#3b78b5', 0.45, 0.2], gas: ['Gas cylinder', '#4b9a62', 0.4, 0.2], sack: ['Sacks', '#e6d9bd', 0.95], strap: ['Strap', '#f2b632', 0.7] },
  make(b, p) {
    const { h, w, r, toe } = p, tr = 0.016, X = w / 2 - tr, za = -(r * 0.85 + 0.02), side = b.seg(8, 5), wx = w / 2 + 0.012 + r * 0.2, q = b.fork(), T0 = 0.012;
    b.group([0, r, za], [-p.lean, 0, 0], () => b.group([0, -r, -za], null, () => {
      // frame: the top bends back towards the hands
      const bk = -0.13, up = c => { const P = [[0, 0.02, 0], [0, h * 0.72, 0], [0, h * 0.82, -0.02]]; for (let i = 1; i <= c; i++) P.push([0, lerp(h * 0.82, h, i / c), lerp(-0.02, bk, Math.pow(i / c, 1.4))]); return P; }, n = 1 + b.detail;
      if (p.grip === 'loop') {
        const S0 = up(n).map(v => [X, v[1], v[2]]), c = 0.07, last = S0.pop(), A = S0.concat([[X, last[1] - c * 0.4, last[2] + 0.025], [X - c * 0.3, last[1] - c * 0.08, last[2] + 0.004], [X - c, last[1], last[2]]]); b.sweep(A.concat(A.map(v => [-v[0], v[1], v[2]]).reverse()), tr, side, { mat: 'frame', up: [0, 0, 1] });
        b.cyl(tr * 1.5, (X - c) * 1.7, b.seg(10, 6), { at: [0, h, bk], rot: [0, 0, 90], mat: 'grip', bev: 0.004 });
      } else for (const s of [1, -1]) { const P = up(n).map(v => [s * X, v[1], v[2]]); P[P.length - 1] = [s * X, h - 0.03, bk + 0.02]; P.push([s * X, h, bk - 0.02], [s * X, h, bk - 0.1]); b.sweep(P, tr, side, { mat: 'frame', up: [1, 0, 0] }); b.sweep([[s * X, h, bk - 0.02], [s * X, h, bk - 0.15]], tr * 1.5, b.seg(10, 6), { mat: 'grip' }); }
      // crossbars bowed backwards so that drums sit in them
      const m = max(2, round(h / 0.33)); for (let i = 0; i < m; i++) { const y = lerp(0.2, h * 0.72, i / (m - 1)), k = 2 + b.detail * 2, P = []; for (let j = 0; j <= k; j++) { const u = j / k * 2 - 1; P.push([u * X, y, -0.035 * (1 - u * u)]); } b.sweep(P, tr * 0.78, side, { mat: 'frame', up: [0, 1, 0] }); }
      b.box(0.03, h * 0.72 - 0.16, 0.008, { at: [0, (h * 0.72 + 0.2) / 2, -0.035 + tr * 0.4], mat: 'frame', bev: 0 });
      // toe plate
      b.extrude([[-w / 2 - 0.01, 0], [w / 2 + 0.01, 0], [w / 2 - 0.03, -toe], [-w / 2 + 0.03, -toe]].reverse().map(v => [v[0], v[1]]), T0, { at: [0, T0 / 2 + 0.001, 0.018], rot: [-90, 0, 0], mat: 'plate', bev: 0.003 }); b.box(w + 0.02, 0.13, 0.01, { at: [0, 0.066, 0.017], mat: 'plate', bev: 0.002 }); if (b.detail) for (const x of [1, -1]) for (const y of [0.04, 0.1]) b.stud(0.009, [x * X, y, 0.022], 'z', { mat: 'metal' });
      // brackets to the axle
      for (const s of [1, -1]) b.extrude([[0.012, 0.03], [0.012, r * 1.3 + 0.13], [za - 0.012, r + 0.035], [za - 0.028, r], [za - 0.012, r - 0.03]].map(v => [v[0], v[1]]), 0.009, { at: [s * X, 0, 0], rot: [0, -90, 0], mat: 'frame', bev: 0.002 });
      // load on the plate
      const z0 = 0.026, y0 = T0 + 0.002; let outline = null, sy = 0; const strapBand = () => { if (p.strap && outline) b.extrude(outline, 0.035, { at: [0, sy, 0], rot: [-90, 0, 0], mat: 'strap', bev: 0 }); }, around = (hx, z1, c) => { const g = 0.004; return PS.rrect(hx * 2 + g * 2, z1 + tr + g * 2, c, 1 + b.detail).map(v => [v[0], v[1] - (z1 - tr) / 2]); };
      if (p.load === 'boxes') { let y = y0; const D = max(0.2, toe * 1.18), H0 = min(0.32, (h * 0.86) / p.count), top = p.count - 1; for (let i = 0; i < p.count; i++) { const f = b.fork(), W = w * f.range(0.92, 1.0), H = H0 * f.range(0.78, 1), d = D * f.range(0.9, 1); b.group([f.sym(0.008) * b.wonk, y + H / 2, z0 + d / 2], [0, f.sym(1.5) * b.wonk, 0], () => { b.box(W, H - 0.002, d, { mat: 'card', tint: f.sym(1), bev: 0.008 }); quad(b, W * 0.12, H * 0.34, { at: [0, H * 0.31, d / 2 + 0.0014], mat: 'tape' }); if (i === top) quad(b, W * 0.12, d * 0.97, { at: [0, H / 2 + 0.0004, 0], rot: [-90, 0, 0], mat: 'tape' }); quad(b, W * 0.24, H * 0.24, { at: [W * 0.26, -H * 0.18, d / 2 + 0.0014], mat: 'label' }); }); if (i === (top + 1 >> 1)) sy = y + H * 0.62; y += H; } outline = around(w * 0.5, z0 + D, 0.02); }
      if (p.load === 'drum') { const R0 = min(w * 0.56, 0.3), H = min(R0 * 3, h * 0.8), g = R0 * 0.035, n1 = b.seg(20, 10); b.group([0, y0, R0 + z0 - 0.012], null, () => { const P = [[R0 * 0.95, 0], [R0, H * 0.015], [R0, H * 0.32], [R0 + g, H * 0.335], [R0, H * 0.35], [R0, H * 0.65], [R0 + g, H * 0.665], [R0, H * 0.68], [R0, H * 0.985], [R0 * 0.95, H], [R0 * 0.93, H - 0.012]]; b.lathe(P, n1, { mat: 'drum', smooth: 40 }); b.cyl(R0 * 0.13, 0.016, b.seg(9, 6), { at: [R0 * 0.55, H - 0.006, 0], mat: 'metal', bev: 0.003 }); }); sy = y0 + H * 0.5; const c = b.seg(20, 10); outline = PS.circle(R0 + 0.006, c).map(v => [v[0], v[1] - (R0 + z0 - 0.012)]); }
      if (p.load === 'gas') { const R0 = min(w * 0.36, 0.15), H = h * 0.92, n1 = b.seg(18, 9), P = [[R0 * 0.94, 0], [R0, 0.02], [R0, H * 0.74], [R0 * 0.93, H * 0.8], [R0 * 0.7, H * 0.86], [R0 * 0.38, H * 0.89], [R0 * 0.34, H * 0.93]]; b.group([0, y0, R0 + z0 - 0.02], null, () => { b.lathe(P, n1, { mat: 'gas', smooth: 55, slot: i => (i > 2 ? 'label' : 'gas') }); b.cyl(R0 * 0.2, H * 0.06, 8, { at: [0, H * 0.95, 0], mat: 'metal', bev: 0.003 }); b.cyl(R0 * 0.14, R0 * 0.7, 7, { at: [0, H * 0.96, R0 * 0.3], rot: [90, 0, 0], mat: 'metal', bev: 0.002 }); b.cyl(R0 * 0.36, 0.018, b.seg(10, 7), { at: [0, H * 0.99, 0], mat: 'frame', bev: 0.004 }); }); sy = y0 + H * 0.56; outline = PS.circle(R0 + 0.006, n1).map(v => [v[0], v[1] - (R0 + z0 - 0.02)]); }
      if (p.load === 'sacks') { const D = max(0.28, toe * 1.25), s = 0.135; for (let i = 0; i < p.count; i++) b.pillow(w * 1.12, s * 1.22, D, 3 + b.detail, { at: [q.sym(0.012), y0 + 0.012 + s * (i + 0.5), z0 + D / 2 + 0.004], rot: [0, q.sym(3), 0], round: 0.32, mat: 'sack', tint: q.sym(1) }); }
      strapBand();
    }));
    b.moving('Wheels', [0, r, za], [p.turn, 0, 0], () => { b.cyl(0.011, wx * 2 + r * 0.3, 8, { rot: [0, 0, 90], mat: 'plate', bev: 0.002 }); for (const s of [1, -1]) b.group([s * wx, 0, 0], [0, 0, 90], () => tireWheel(b, r)); });
    if (!p.lean) PS.drop(b);
  }
});

/* ---------- cement bags ---------- */
/* Paper sack lying flat, length along x, resting on y = 0. The middle of its top is flat, so the print sits on it. */
const cement = (b, q, l, w, h, p, torn) => {
  const U = b.detail ? [-1, -0.94, -0.8, 0.42, 0.66, 0.8, 0.94, 1] : [-1, -0.86, 0.42, 0.66, 0.86, 1], Vv = b.detail ? [-1, -0.92, -0.74, 0, 0.74, 0.92, 1] : [-1, -0.8, 0.8, 1], nu = U.length - 1, nv = Vv.length - 1, sd = q.int(0, 999), band = U.indexOf(0.42);
  const prof = (s, lo) => { const a = abs(s); return a < 0.81 ? 1 : a < 0.9 ? 0.93 : a < 0.95 ? 0.74 : lo; }, side = s => { const a = abs(s); return a < 0.75 ? 1 : a < 0.85 ? 0.9 : a < 0.95 ? 0.84 : 0.36; };
  b.group([0, h / 2, 0], null, () => {
    PS.sheet(b, nu, nv, (u, v, s) => { const i = round(u * nu), j = round(v * nv), a = U[i], c = Vv[j], open = torn && a > 0.9, H = h / 2 * (open ? 0.86 : prof(a, 0.16)) * side(c), e = PS.noise(a * 2.3, c * 2.3, s, sd) * (abs(a) > 0.85 || abs(c) > 0.78 ? 1 : 0), pull = 1 - (abs(a) > 0.99 ? 0.05 * (1 - c * c) : 0) - 0.03 * (1 - a * a) * (abs(c) > 0.99 ? 1 : 0); return [a * l / 2 * (abs(c) > 0.99 ? 0.975 : 1) * (torn && i === nu ? 1 + PS.noise(c * 5, 3, s * 2, sd) * 0.05 : 1), s * H + e * 0.006 * s, -c * w / 2 * pull + e * 0.006]; }, { mat: 'paper', tint: q.sym(1), smooth: 45, slot: (i, j, s) => (i === band ? 'band' : torn && i === nu - 1 && s === 0 && j > 0 && j < nv - 1 ? 'powder' : undefined) });
    for (const s of torn ? [-1] : [-1, 1]) { b.box(0.02, h * 0.11, w * 0.93, { at: [s * (l / 2 + 0.004), 0, 0], mat: 'seam', bev: 0.002 }); if (b.detail > 1) for (let i = 0; i < 12; i++) for (const e of [1, -1]) quad(b, 0.003, w * 0.04, { at: [s * (l / 2 + 0.004), e * (h * 0.055 + 0.0008), (i - 5.5) * w * 0.075], rot: [-90 * e, 0, 0], mat: 'ink' }); }
    if (torn) for (let i = 0; i < 3; i++) { const z = (i - 1) * w * 0.27, k = q.range(0.05, 0.08), a = q.range(20, 50); b.group([l / 2 - 0.004, h * 0.36, z], [0, 0, a], () => slab(b, [[0, 0, w * 0.13], [k, 0, w * 0.03], [k * 0.9, 0, -w * 0.02], [0, 0, -w * 0.13]], 0.003, { mat: 'paper' })); }
    // print: brick emblem, name bars, weight
    if (p.print) b.group([0, h / 2 + 0.0014, 0], [-90, -90, 0], () => { const k = min(w * 0.5, l * 0.3), y = -l * 0.03, g = k * 0.05, bw = (k - g) / 2, bh = k * 0.2; for (let r = 0; r < 3; r++) for (const [x, ww] of r % 2 ? [[-k / 2 + bw * 0.25 - g * 0.25, bw * 0.5 - g * 0.5], [0, bw], [k / 2 - bw * 0.25 + g * 0.25, bw * 0.5 - g * 0.5]] : [[-(bw + g) / 2, bw], [(bw + g) / 2, bw]]) quad(b, ww, bh, { at: [x, y + (r - 1) * (bh + g), 0], mat: r % 2 ? 'ink' : 'band' }); for (let i = 0; i < 2; i++) quad(b, k * [1.05, 0.7][i], l * 0.014, { at: [0, y - bh * 2.3 - i * l * 0.035, 0], mat: 'ink' }); if (p.kg !== 'none') b.digits(p.kg, l * 0.1, { at: [0, -l * 0.315, 0], mat: 'ink' }); });
  });
};
prop({
  id: 'cementbag', name: 'Cement bags', cat: 'Industrial', style: { wonk: 0.6, grad: 0.35, edge: 0.45, tint: 0.4 },
  params: [R('count', 'Bags', 1, 24, 1, 6), S('lay', 'Arrangement', { stack: 'Stacked', pallet: 'On a pallet', stand: 'Standing in a row' }, 'stack'), R('l', 'Bag length', 0.4, 0.9, 0.01, 0.62, 'm'), R('w', 'Bag width', 0.25, 0.6, 0.01, 0.41, 'm'), R('h', 'Bag thickness', 0.08, 0.24, 0.01, 0.14, 'm'), T('print', 'Print', true), Object.assign(S('kg', 'Weight', { 25: '25', 40: '40', 50: '50', none: 'None' }, '25'), { when: p => p.print }), T('torn', 'Torn bag', true)],
  colors: { paper: ['Paper', '#d9c7a3', 0.9], band: ['Color band', '#2e7f93', 0.85], ink: ['Print', '#33393d', 0.9], seam: ['End seams', '#f0e8d4', 0.9], powder: ['Cement', '#a7aaa6', 1], wood: ['Pallet', '#c08a50', 0.9] },
  make(b, p) {
    const { l, w, h } = p, q = b.fork(), k = b.wonk, n = p.count; let X = l / 2, Z = w;
    if (p.lay === 'stand') { const a = 13, s = h * 1.04 / cos(a * PI / 180), z1 = (n - 1) * s / 2; for (let i = 0; i < n; i++) { const f = b.fork(), t = a + f.sym(1.2) * k * (i ? 0 : 1); b.group([f.sym(0.014) * k, h * 0.5 * sin(t * PI / 180), z1 - i * s], [-t, 0, 0], () => b.group([0, l / 2 + 0.012, -h / 2], [90, 0, 90], () => cement(b, f, l, w, h, p))); } X = w / 2; Z = z1 + h; }
    else {
      const wide = p.lay === 'pallet', per = wide ? 4 : 2, step = h * 0.965; let y0 = 0;
      if (wide) { const W = l * 2 + 0.04, D = w * 2 + 0.03, t = 0.022, H = 0.14, m = max(4, round(D / 0.15)); y0 = H; for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) b.box(0.11, H - t * 2, 0.11, { at: [x * (W / 2 - 0.055), H / 2, z * (D / 2 - 0.055)], mat: 'wood', tint: q.sym(1), bev: 0.006 }); for (let i = 0; i < m; i++) b.plank(W, D / m * 0.84, t, { at: [0, H - t / 2, -D / 2 + D * (i + 0.5) / m], rot: [-90, 0, 0], mat: 'wood', grain: false }); for (const x of [-1, 0, 1]) b.box(0.11, t, D, { at: [x * (W / 2 - 0.055), t / 2, 0], mat: 'wood', tint: q.sym(1), bev: 0.004 }); X = W / 2; Z = D / 2; }
      for (let i = 0; i < n; i++) { const f = b.fork(), y = y0 + 0.001 + floor(i / per) * step, j = i % per, row = floor(i / per), left = n - row * per, one = left === 1 && !wide; let at, ry = 0; if (wide) at = [(j % 2 - 0.5) * l * 1.01, y, (j < 2 ? 0.5 : -0.5) * w * 1.01]; else if (row % 2) { at = [(j - 0.5) * (one ? 0 : w * 1.01), y, 0]; ry = 90; } else at = [0, y, (0.5 - j) * (one ? 0 : w * 1.01)]; b.group([at[0] + f.sym(0.012) * k, at[1], at[2] + f.sym(0.012) * k], [0, ry + f.sym(3) * k + (f.chance(0.5) ? 180 : 0), 0], () => cement(b, f, l, w, h, p)); }
      if (!wide) { X = max(l / 2, n > 2 ? w : 0); Z = n > 1 ? max(w, l / 2) : w / 2; }
    }
    if (p.torn) { const f = b.fork(), a = -24, R1 = w * 0.62; b.group([X * 0.35, 0.001, Z + w * 0.47 + l * 0.21 + 0.03], [0, a, 0], () => { cement(b, f, l, w, h, p, true); const S1 = b.detail ? [1, 0.86, 0.62, 0.36, 0.12] : [1, 0.55, 0.15], n1 = b.seg(16, 9), H = h * 0.62; loft(b, S1.map(s => Array.from({ length: n1 }, (_, i) => { const t = PI * 2 * i / n1, k1 = 1 + PS.noise(sin(t) * 1.6, 2, cos(t) * 1.6, b.seed) * 0.26; return [l * 0.5 + R1 * 0.42 + sin(t) * R1 * s * k1, H * Math.pow(1 - s, 1.15) * (1 + PS.noise(sin(t) * s * 4, 5, cos(t) * s * 4, b.seed) * 0.2), cos(t) * R1 * 0.86 * s * k1]; })), { mat: 'powder', smooth: 60 }); }); }
    PS.drop(b);
  }
});

/* ---------- large horizontal gas tank ---------- */
prop({
  id: 'gastank', name: 'Gas tank', cat: 'Industrial', style: { wonk: 0.1, grad: 0.4, edge: 0.4 },
  params: [R('l', 'Length', 1.6, 14, 0.1, 4.6, 'm'), R('r', 'Radius', 0.3, 1.8, 0.05, 0.8, 'm'), R('lift', 'Height off the ground', 0.15, 1.5, 0.05, 0.45, 'm'), S('base', 'Supports', { concrete: 'Concrete saddles', legs: 'Steel legs', skid: 'Steel skid' }, 'concrete'), R('bands', 'Weld bands', 0, 8, 1, 3), T('stripe', 'Painted stripe', true), S('mark', 'Sign', { flame: 'Flammable', warning: 'Warning', bolt: 'High voltage', none: 'None' }, 'flame'), T('hood', 'Valve hood', true), Object.assign(R('open', 'Hood opened', 0, 110, 5, 70, '°'), { when: p => p.hood }), T('pipe', 'Outlet pipe', true), T('walk', 'Ladder and walkway', true)],
  colors: { body: ['Tank', '#eceee9', 0.4, 0.15], band: ['Weld bands', '#d3d8d6', 0.45, 0.2], stripe: ['Stripe', '#d8402f', 0.45, 0.1], concrete: ['Concrete', '#aaa79d', 0.95], frame: ['Steel supports', '#59656d', 0.5, 0.5], hood: ['Hood', '#d8402f', 0.45, 0.2], pipe: ['Pipes', '#e9b52f', 0.45, 0.2], flange: ['Flanges', '#7f8b92', 0.4, 0.75], bolt: ['Bolts', '#c5ccd0', 0.3, 0.8], wheel: ['Valve wheels', '#2f78b7', 0.45, 0.2], walk: ['Ladder and walkway', '#f0bb35', 0.5, 0.2], grate: ['Walkway floor', '#6b757c', 0.5, 0.6], metal: ['Gauge case', '#d1a94c', 0.3, 0.8], dial: ['Dial', '#fbf6e8', 0.6], red: ['Needle', '#e0382c', 0.5], sign: ['Sign', '#ffcf3a', 0.6], ink: ['Print', '#26221f', 0.8] },
  make(b, p) {
    const l = max(p.l, p.r * 2.6), { r } = p, cy = p.lift + r, dome = r * 0.52, x1 = l / 2 - dome, n = max(6, round(b.seg(26, 14) / 2)) * 2, k = [3, 4, 7][b.detail], q = b.fork(), sx = x1 * (l > 6 ? 0.72 : 0.64), sup = l > 9 ? [-sx, 0, sx] : [-sx, sx], hx = l * 0.12;
    // body along x; the first and middle columns face +z and -z and carry the stripe
    const P = []; for (let i = 0; i <= k; i++) { const a = PI / 2 * i / k; P.push([i ? sin(a) * r : 0, -x1 - cos(a) * dome]); } for (let i = k; i >= 0; i--) { const a = PI / 2 * i / k; P.push([i ? sin(a) * r : 0, x1 + cos(a) * dome]); }
    b.lathe(P, n, { at: [0, cy, 0], rot: [0, 0, -90], phase: -180 / n, mat: 'body', caps: false, smooth: 60, slot: (i, j) => (p.stripe && i === k && (j === 0 || j === n / 2) ? 'stripe' : undefined) });
    const bw = r * 0.022, hoop = (x, m, hh, tk) => b.lathe(PS.chamfer([[r - 0.004, x - hh, 0], [r + tk, x - hh], [r + tk, x + hh], [r - 0.004, x + hh, 0]], b.bev(min(hh, tk) * 0.3)), n, { at: [0, cy, 0], rot: [0, 0, -90], phase: -180 / n, mat: m, caps: false, smooth: 50 }); for (let i = 0; i < p.bands; i++) hoop(p.bands === 1 ? 0 : lerp(-x1, x1, i / (p.bands - 1)), 'band', bw, bw * 0.7);
    // supports
    if (p.base === 'concrete') for (const x of sup) { const W = r * 0.84, R0 = r * 0.985, c = [4, 8, 12][b.detail], a = Math.asin(W / R0), O = [[-W, 0], [W, 0]], t = max(0.16, r * 0.34); for (let i = 0; i <= c; i++) { const g = lerp(a, -a, i / c); O.push([sin(g) * R0, cy - cos(g) * R0]); } b.extrude(O, t, { at: [x, 0, 0], rot: [0, 90, 0], mat: 'concrete', tint: q.sym(1), bev: 0.02, smooth: 30 }); b.box(t * 1.5, 0.08, W * 2.3, { at: [x, 0.04, 0], mat: 'concrete', bev: 0.015 }); hoop(x, 'frame', t * 0.32, r * 0.018); }
    else { const skid = p.base === 'skid', y0 = skid ? max(0.1, p.lift * 0.3) : 0, g = r * 0.62, s0 = max(0.05, r * 0.09); for (const x of sup) { hoop(x, 'frame', s0 * 0.8, r * 0.025); for (const s of [1, -1]) { const top = cy - Math.sqrt(r * r - g * g) + s0 * 0.7; b.box(s0 * 1.5, top - y0, s0 * 1.5, { at: [x, (top + y0) / 2, s * g], mat: 'frame', bev: s0 * 0.12 }); if (!skid) { b.box(s0 * 3.4, 0.03, s0 * 3.4, { at: [x, 0.015, s * g], mat: 'frame', bev: 0.006 }); for (const e of [1, -1]) b.stud(s0 * 0.24, [x + e * s0 * 1.2, 0.03, s * g + s * s0 * 1.2], 'y', { mat: 'bolt' }); } } b.box(s0, s0, g * 2, { at: [x, y0 + p.lift * 0.45, 0], mat: 'frame', bev: s0 * 0.1 }); } if (skid) { const L = x1 * 2 + dome * 0.6; for (const s of [1, -1]) { b.extrude([[-s0 * 1.1, 0], [s0 * 1.1, 0], [s0 * 1.1, y0 * 0.2], [s0 * 0.25, y0 * 0.2], [s0 * 0.25, y0 * 0.8], [s0 * 1.1, y0 * 0.8], [s0 * 1.1, y0], [-s0 * 1.1, y0], [-s0 * 1.1, y0 * 0.8], [-s0 * 0.25, y0 * 0.8], [-s0 * 0.25, y0 * 0.2], [-s0 * 1.1, y0 * 0.2]], L, { at: [0, 0, s * g], rot: [0, 90, 0], mat: 'frame', bev: 0.004, smooth: 20 }); } for (const x of [-L / 2 + 0.06, L / 2 - 0.06]) b.box(0.08, y0 * 0.7, g * 2, { at: [x, y0 / 2, 0], mat: 'frame', bev: 0.008 }); } }
    // lifting eyes
    for (const e of [1, -1]) b.group([e * x1 * 0.86, cy + r, 0], null, () => { const s = r * 0.1; if (e < 0 && p.walk) return; b.box(s * 2.2, s * 0.3, s * 1.4, { at: [0, s * 0.05, 0], mat: 'frame', bev: s * 0.05 }); b.ring(s * 0.62, s * 0.2, b.seg(12, 8), b.detail ? 5 : 4, { at: [0, s * 0.75, 0], rot: [90, 0, 0], mat: 'frame' }); });
    // hood over the filling valves, with a hinged lid
    if (p.hood) { const R0 = min(r * 0.42, 0.42), H = R0 * 0.8, y = cy + r - r * 0.08, c = b.seg(20, 12); b.group([hx, 0, 0], null, () => { b.tube(R0, R0 * 0.93, H + r * 0.08, c, { at: [0, y + (H + r * 0.08) / 2, 0], mat: 'hood', bev: R0 * 0.02 }); const f = cy + r + 0.004; for (let i = 0; i < 3; i++) { const a = PI * 2 * i / 3 + 0.5, x = sin(a) * R0 * 0.5, z = cos(a) * R0 * 0.5, u = R0 * 0.1; b.cyl(u, H * 0.75, b.seg(9, 6), { at: [x, f + H * 0.32, z], mat: i ? 'pipe' : 'flange', bev: 0 }); if (i === 0) gauge(b, R0 * 0.26, q.range(0.4, 0.8), { at: [x, f + H * 0.68, z], rot: [-62, 0, 0] }); else b.group([x, f + H * 0.76, z], null, () => wheel(b, R0 * 0.24)); } });
      b.moving('HoodLid', [hx, y + r * 0.08 + H + 0.004, -R0], [-p.open, 0, 0], () => { const c1 = [2, 3, 5][b.detail], D = [[R0 * 1.05, 0], [R0 * 1.05, R0 * 0.1]]; for (let i = 1; i <= c1; i++) { const a = PI / 2 * i / c1; D.push([i === c1 ? 0 : cos(a) * R0 * 1.0, R0 * 0.1 + sin(a) * R0 * 0.26]); } b.lathe(D, c, { at: [0, 0, R0], mat: 'hood', caps: 'bottom', capMat: 'frame', smooth: 45 }); b.box(R0 * 0.36, R0 * 0.07, R0 * 0.12, { at: [0, R0 * 0.06, R0 * 2.07], mat: 'frame', bev: R0 * 0.015 }); b.cyl(R0 * 0.06, R0 * 0.6, 8, { rot: [0, 0, 90], at: [0, 0, -R0 * 0.04], mat: 'frame', bev: 0 }); }); }
    // inspection hatch and relief vent
    b.group([x1 * 0.62, cy + r, 0], null, () => { const u = min(r * 0.2, 0.2); b.cyl(u * 0.8, u * 0.9, b.seg(14, 8), { at: [0, u * 0.2, 0], mat: 'body', bev: 0 }); flange(b, u, u * 0.3, { at: [0, u * 0.75, 0] }, 8); }); b.sweep([[hx + min(r * 0.42, 0.42) * 1.55, cy + r * 0.95, 0], [hx + min(r * 0.42, 0.42) * 1.55, cy + r + r * 0.55, 0]], r * 0.035, b.seg(8, 6), { mat: 'pipe' }); b.cyl(r * 0.07, r * 0.05, b.seg(9, 6), { at: [hx + min(r * 0.42, 0.42) * 1.55, cy + r * 1.57, 0], mat: 'flange', bev: r * 0.01 });
    // outlet at the right end: flange, valve and pipe into the ground
    if (p.pipe) { const u = max(0.03, r * 0.075), y = cy - r * 0.42, xs = l / 2 - dome * 0.16, xe = l / 2 + u * 7.2, c = 2 + b.detail * 2, R0 = u * 2.4, S1 = [[xs, y, 0]]; for (let i = 0; i <= c; i++) { const a = PI / 2 * i / c; S1.push([xe - R0 + sin(a) * R0, y - R0 + cos(a) * R0, 0]); } S1.push([xe, 0, 0]); b.sweep(S1, u, b.seg(12, 7), { mat: 'pipe', up: [0, 0, 1], smooth: 70 }); flange(b, u * 1.8, u * 0.5, { at: [l / 2 + u * 0.6, y, 0], rot: [0, 0, 90] }, 6); const vx = l / 2 + u * 3; ball(b, u * 1.55, { at: [vx, y, 0], mat: 'flange' }); b.cyl(u * 0.7, u * 1.6, b.seg(10, 7), { at: [vx, y + u * 1.7, 0], mat: 'flange', bev: u * 0.08 }); b.cyl(u * 0.2, u * 1.6, 7, { at: [vx, y + u * 3, 0], mat: 'bolt', bev: 0 }); b.moving('ValveWheel', [vx, y + u * 3.6, 0], [0, 20, 0], () => wheel(b, u * 1.9)); flange(b, u * 1.8, u * 0.4, { at: [xe, u * 0.36, 0] }, 6); }
    // sign and tank number on the front, standing just off the curved wall
    if (p.mark !== 'none') { const s = min(r * 0.5, x1 * 0.3), x = -x1 * 0.32, g = r - Math.sqrt(max(0, r * r - s * s)) + 0.03; b.extrude([[s, 0], [0, s], [-s, 0], [0, -s]], g, { at: [x, cy, r + 0.018 - g / 2], mat: 'sign', bev: 0.006, back: false }); PS.mark(b, p.mark, s * 0.98, { at: [x, cy, r + 0.0196], mat: 'ink' }); }
    b.group([x1 * 0.34, cy, 0], null, () => { const s = min(r * 0.3, x1 * 0.13), g = r - Math.sqrt(r * r - s * s * 0.5) + 0.03; b.box(s * 2.3, s * 1.35, g, { at: [0, 0, r + 0.018 - g / 2], mat: 'dial', bev: 0.006, back: false }); b.digits(String(b.seed % 90 + 10), s, { at: [0, 0, r + 0.0196], mat: 'ink' }); });
    // ladder up the left end and a walkway along the top
    if (p.walk) { const X0 = -l / 2 - 0.16, y = cy + r + 0.1, w = min(0.27, r * 0.5), xe = hx - min(r * 0.42, 0.42) - 0.25, t = 0.018, sd = b.seg(7, 5), rail = 0.9, L = xe - X0;
      for (const s of [1, -1]) { b.sweep([[X0, 0, s * w], [X0, y + rail - 0.1, s * w], [X0 + 0.1, y + rail, s * w], [xe, y + rail, s * w], [xe, y, s * w]], t, sd, { mat: 'walk', up: [0, 0, 1] }); b.cyl(t * 0.8, L, sd, { at: [(X0 + xe) / 2, y + rail * 0.52, s * w], rot: [0, 0, 90], mat: 'walk', bev: 0 }); const m = max(1, round(L / 1.1)); for (let i = 1; i < m; i++) b.cyl(t * 0.9, rail, sd, { at: [X0 + L * i / m, y + rail / 2, s * w], mat: 'walk', bev: 0 }); b.box(L, 0.07, 0.014, { at: [(X0 + xe) / 2, y + 0.01, s * (w + 0.004)], mat: 'walk', bev: 0 }); b.box(0.16 + dome * 0.4, 0.03, 0.03, { at: [X0 + (0.16 + dome * 0.4) / 2, cy, s * w], mat: 'walk', bev: 0 }); }
      const m = floor((y - 0.1) / 0.28); for (let i = 0; i < m; i++) b.cyl(t * 0.8, w * 2, sd, { at: [X0, 0.24 + i * (y - 0.24) / m, 0], rot: [90, 0, 0], mat: 'walk', bev: 0 });
      b.box(L, 0.02, w * 2, { at: [(X0 + xe) / 2, y - 0.004, 0], mat: 'grate', bev: 0 }); if (b.detail) { const c = max(4, round(L / 0.22)); for (let i = 0; i < c; i++) b.box(0.02, 0.008, w * 1.9, { at: [X0 + L * (i + 0.5) / c, y + 0.01, 0], mat: 'grate', bev: 0, tint: 1 }); } for (const x of [-x1 * 0.85, min(xe - 0.1, -0.1)]) b.box(0.06, 0.14, w * 1.4, { at: [x, y - 0.075, 0], mat: 'frame', bev: 0 }); }
    if (!p.pipe) PS.drop(b);
  }
});
})();
