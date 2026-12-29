/* Industrial: pipeline, ventilation pipes, steel beams, conveyor, generator, fans, control panel, storage tank,
 * warehouse shelf, IBC tank, fuse box, trash bags, wheelbarrow, hand truck,
 * cement bags, gas tank, antenna, solar panel, air conditioner, lamp, street light, escalator */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, ball, quad, circle, loft } = PS;
const { min, max, sin, cos, PI, round, abs, hypot, floor, sqrt, pow } = Math;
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
    if (p.stands) for (const f of free > r * 12 ? [0.15, 0.85] : [0.85]) o.stand(x0 + free * f, turn ? (deg === 180 ? 1 : -1) * (br + far) / 2 : 0, n);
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
  params: [R('l', 'Length', 0.8, 6, 0.1, 2.2, 'm'), S('plan', 'Layout', { straight: 'Straight', turn: '90° turn', cross: 'Cross' }, 'straight'), R('r', 'Pipe radius', 0.04, 0.4, 0.01, 0.12, 'm'), Object.assign(R('h', 'Height', 0.2, 2, 0.05, 0.6, 'm'), { when: p => p.ends !== 'straight' || p.stands && p.support === 'floor' }), S('ends', 'Ends', { straight: 'Straight', down: 'Into the ground', up: 'Upward' }, 'down'), Object.assign(R('pipes', 'Parallel pipes', 1, 3, 1, 1), { when: p => p.plan !== 'cross' }), T('valve', 'Valve', true), R('turn', 'Valve turn', 0, 360, 10, 20, '°'), T('gauge', 'Gauge', true), T('stands', 'Supports', true),
    Object.assign(S('support', 'Support type', { floor: 'Floor', hang: 'Hanging' }, 'floor'), { when: p => p.stands }), Object.assign(R('rod', 'Hanger length', 0.1, 3, 0.05, 0.5, 'm'), { when: p => p.stands && p.support === 'hang' })],
  colors: { pipe: ['Pipes', '#4f8a5b', 0.45, 0.3], pipe2: ['Second pipe', '#c2703a', 0.5, 0.4], flange: ['Flanges', '#7f8b92', 0.4, 0.75], bolt: ['Bolts', '#b9c1c6', 0.35, 0.8], wheel: ['Valve wheel', '#d63c30', 0.45, 0.2], metal: ['Gauge case', '#d1a94c', 0.3, 0.8], dial: ['Dial', '#fbf6e8', 0.6], ink: ['Dial marks', '#2b2f33', 0.7], red: ['Needle', '#e0382c', 0.5], stand: ['Supports', '#59636b', 0.55, 0.4] },
  make(b, p) {
    const { l, r } = p, h = max(p.h, r * 1.6), n = p.pipes, seg = b.seg(16, 8), gap = r * 3.1, br = r * 1.9;
    const valve = () => { ball(b, r * 1.55, { rot: [0, 0, 90], mat: 'flange' }); b.cyl(r * 0.75, r * 1.1, b.seg(12, 8), { at: [0, r * 1.7, 0], mat: 'flange', bev: r * 0.08 }); b.cyl(r * 0.95, r * 0.24, 6, { at: [0, r * 2.2, 0], mat: 'flange', bev: r * 0.05, smooth: 25 }); b.cyl(r * 0.18, r * 1.1, 7, { at: [0, r * 2.8, 0], mat: 'bolt', bev: 0 }); for (const s of [1, -1]) b.cyl(r * 1.35, r * 0.3, seg, { at: [s * r * 1.3, 0, 0], rot: [0, 0, 90], mat: 'flange', bev: r * 0.05 }); };
    const dial = q => { b.cyl(r * 1.16, r * 0.5, seg, { rot: [0, 0, 90], mat: 'flange', bev: r * 0.06 }); b.cyl(r * 0.2, r * 1.2, 8, { at: [0, r * 1.5, 0], mat: 'metal', bev: 0 }); gauge(b, r * 0.95, q.range(0.3, 0.8), { at: [0, r * 2.7, -r * 0.2] }); };
    /* Supports under n pipes side by side, centered on z. */
    const legs = (x, z, n) => { const W = (n - 1) * gap + r * 2.6; for (const s of [1, -1]) b.box(r * 0.4, h, r * 0.4, { at: [x, h / 2, z + s * W / 2], mat: 'stand', bev: r * 0.06 }); b.box(r * 0.5, r * 0.4, W, { at: [x, h - r * 1.18, z], mat: 'stand', bev: r * 0.06 }); for (const s of [1, -1]) b.box(r * 1.1, r * 0.18, r * 1.1, { at: [x, r * 0.09, z + s * W / 2], mat: 'stand', bev: r * 0.04 }); };
    /* Crossbar on two threaded rods from the ceiling. The rods pass outside the flanges and the valve, and are long enough to keep the wheel and the gauge below the ceiling. */
    const hanger = (x, z, n) => {
      const W = (n - 1) * gap + r * 3.8, top = h + r + max(p.rod, p.valve || p.gauge ? r * 2.9 : 0), low = h - r * 1.75, bar = h - r * 1.18, t = clamp(r * 0.1, 0.006, 0.02);
      b.box(r * 0.5, r * 0.4, W + r * 0.7, { at: [x, bar, z], mat: 'stand', bev: r * 0.06 });
      for (let k = 0; k < n; k++) b.cyl(r * 1.14, r * 0.36, seg, { at: [x, h, z + (k - (n - 1) / 2) * gap], rot: [0, 0, 90], mat: 'stand', bev: r * 0.04 });
      for (const s of [1, -1]) {
        const c = z + s * W / 2; b.cyl(t, top - low, b.seg(8, 5), { at: [x, (top + low) / 2, c], mat: 'bolt', bev: 0 });
        for (const y of [bar + r * 0.2 + t * 0.7, bar - r * 0.2 - t * 0.7, top - r * 0.18 - t * 0.7]) b.cyl(t * 2.1, t * 1.4, 6, { at: [x, y, c], mat: 'bolt', bev: t * 0.2, smooth: 25 });
        b.box(r * 1.1, r * 0.18, r * 1.1, { at: [x, top - r * 0.09, c], mat: 'stand', bev: r * 0.04 });
      }
    };
    const stand = p.support === 'hang' ? hanger : legs;
    if (p.plan !== 'straight') { branches(b, p, h, { br, gap, seg, valve, dial, stand }); PS.drop(b); return; }
    for (let k = 0; k < n; k++) { const z = (k - (n - 1) / 2) * gap, m = k % 2 ? 'pipe2' : 'pipe', q = b.fork(); b.group([0, h, z], null, () => {
      const dy = p.ends === 'down' ? -1 : p.ends === 'up' ? 1 : 0, bend = dy !== 0, x = l / 2, P = [], c = 3 + b.detail * 2, up = p.ends === 'up' ? h * 0.7 + br : h; if (bend) { P.push([-x, dy * up, 0]); for (let i = 0; i <= c; i++) { const a = PI / 2 * i / c; P.push([-x + br - cos(a) * br, dy * (br - sin(a) * br), 0]); } for (let i = c; i >= 0; i--) { const a = PI / 2 * i / c; P.push([x - br + cos(a) * br, dy * (br - sin(a) * br), 0]); } P.push([x, dy * up, 0]); } else P.push([-x, 0, 0], [x, 0, 0]); b.sweep(P, r, seg, { mat: m, up: [0, 0, 1], smooth: 70 });
      const fl = [-1, 1].map(s => s * (x - (bend ? br * 1.1 : r * 0.2))); for (const u of fl) flange(b, r * 1.5, r * 0.34, { at: [u, 0, 0], rot: [0, 0, 90] }, 8); if (bend) for (const s of [1, -1]) flange(b, r * 1.55, r * 0.3, { at: [s * x, dy > 0 ? up - r * 0.15 : -h + r * 0.15, 0] }, 8); if (!bend) { for (const s of [1, -1]) b.group([s * (x + 0.0008), 0, 0], [0, s * 90, 0], () => b.decal(circle(r * 0.8, seg), { mat: 'ink' })); }
      const inner = l - (bend ? br * 2.4 : r * 0.8), many = round(inner / (r * 14)); for (let i = 1; i < many; i++) flange(b, r * 1.35, r * 0.4, { at: [-inner / 2 + inner * i / many, 0, 0], rot: [0, 0, 90] }, 8);
      if (p.valve && k === n - 1) { const vx = -inner * 0.16; b.group([vx, 0, 0], null, valve); }
      if (p.gauge && k === n - 1) { const gx = inner * 0.24; b.group([gx, 0, 0], null, () => dial(q)); }
    }); }
    if (p.valve) b.moving('ValveWheel', [-(l - (p.ends === 'straight' ? r * 0.8 : br * 2.4)) * 0.16, h + r * 3.25, (n - 1) / 2 * gap], [0, p.turn, 0], () => wheel(b, r * 1.35));
    if (p.stands) for (const x of l > 1.6 ? [-l * 0.3, l * 0.3] : [l * 0.02]) stand(x, 0, n);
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

/* ---------- fan ---------- */
/* A moving part that spins by deg round its own +z axis, inside whatever groups are open. Its node carries the full tilt,
 * so in a game engine the part turns round its local z. */
const spinning = (b, name, at, deg, fn) => {
  const m = b.m, c = cos(deg * PI / 180), s = sin(deg * PI / 180), r = i => c * m[i] + s * m[i + 1], D = 180 / PI;
  b.moving(name, PS.apply(m, at), [Math.atan2(c * m[9] - s * m[8], m[10]) * D, Math.asin(clamp(-r(8), -1, 1)) * D, Math.atan2(r(4), r(0)) * D], fn);
};
/* Pressed blades facing +z. o: n, r0, r1, w(v) chord at 0..1 along the blade, pitch, lim (half the room along z), t, sweep, round. */
const fanBlades = (b, o) => {
  const nv = [3, 6, 10][b.detail], nu = [2, 3, 5][b.detail];
  const at = (u, k, f) => {
    const v = 1 - (1 - k) ** 1.5, q = lerp(o.r0, o.r1, v), a = o.pitch * PI / 180 * lerp(1.2, 0.85, v), e = max(0, (v - 0.62) / 0.38), w = min(o.w(v), q * PI * 2 / o.n * 0.92 / cos(a)) * sqrt(1 - e ** 2.6 * o.round);
    const g = (u - 0.5) * w * cos(a) / q + (o.sweep || 0) * v * v, z = (u - 0.5) * 2 * min(w / 2 * sin(a), o.lim) + (0.25 - (u - 0.5) ** 2) * w * 0.28 + f * o.t / 2;
    return [sin(g) * q, cos(g) * q, z];
  };
  for (let i = 0; i < o.n; i++) b.group([0, 0, 0], [0, 0, i * 360 / o.n], () => PS.sheet(b, nu, nv, at, { mat: 'blade', smooth: 60 }));
};
/* Domed wire guard: starts at radius R and height z, ends at radius ri, D further along z (negative for the back).
 * rings: concentric wires on a few ribs, otherwise wires that run out from the middle. */
const fanCage = (b, o) => {
  const { R, D, ri } = o, z0 = o.z || 0, a0 = Math.asin((ri / R) ** (1 / 0.7)), c = o.rings ? [3, 5, 8][b.detail] : [4, 8, 11][b.detail], at = a => [R * sin(a) ** 0.7, z0 + D * max(0, cos(a)) ** 0.7], side = b.detail ? 4 : 3;
  const hoop = (r, z, t) => b.ring(r, t, b.seg(r > R * 0.6 ? 28 : 18, 12), side, { at: [0, 0, z], rot: [90, 0, 0], mat: 'guard' });
  const n = o.rings ? 8 : max(6, round(o.n * [0.5, 1, 1.4][b.detail])), t = o.t;
  for (let i = 0; i < n; i++) { const f = PI * 2 * (i + 0.5) / n, P = []; for (let j = 0; j <= c; j++) { const [r, z] = at(lerp(a0, PI / 2, j / c)), g = f + (o.swirl || 0) * (1 - r / R); P.push([sin(g) * r, cos(g) * r, z]); } b.sweep(P, o.rings ? t * 1.25 : t, side, { mat: 'guard' }); }
  if (o.rings) { const m = max(3, round(o.n / 4 * [0.6, 1, 1.4][b.detail])); for (let i = 0; i < m; i++) { const [r, z] = at(lerp(a0, PI / 2, i / m)); hoop(r, z + Math.sign(D) * t * 1.6, t); } }
  else { const [r, z] = at(lerp(a0, PI / 2, 0.45)); hoop(r, z - Math.sign(D) * t * 1.5, t); hoop(ri, at(a0)[1], t * 1.3); }
  return at(a0)[1];
};
/* Motor along z with cooling fins, from z0 (rear) to z1. */
const finMotor = (b, r, z0, z1) => {
  const l = z1 - z0, n = [0, 14, 22][b.detail], sg = b.seg(20, 10);
  b.group([0, 0, 0], [90, 0, 0], () => {
    b.lathe([[r * 0.3, z0 - l * 0.1], [r * 0.78, z0 - l * 0.06], [r * 0.93, z0 + l * 0.04], [r * 0.93, z0 + l * 0.2], [r * 0.86, z0 + l * 0.22], [r * 0.86, z1 - l * 0.16], [r * 0.95, z1 - l * 0.14], [r * 0.95, z1 - l * 0.03], [r * 0.5, z1], [r * 0.2, z1 + l * 0.02]], sg, { mat: 'hub', smooth: 45 });
    for (let i = 0; i < n; i++) b.group([0, 0, 0], [0, i * 360 / n, 0], () => b.box(r * 0.05, l * 0.6, r * 0.16, { at: [0, z0 + l * 0.53, r * 0.9], mat: 'hub', bev: 0 }));
  });
  if (b.detail) for (let i = 0; i < 6; i++) quad(b, r * 0.09, r * 0.36, { at: [cos(i * PI / 3) * r * 0.5, sin(i * PI / 3) * r * 0.5, z0 - l * 0.085], rot: [0, 180, i * 60 + 90], mat: 'inner' });
};
/* Motor, guard and blades on a joint at the origin. e: height of the axis above it. Table fans get a smooth case and wires, others fins and rings. */
const fanHead = (b, p, e) => {
  const s = p.size, R = s / 2, home = p.type === 'table', zc = s * (home ? 0.22 : 0.24), F = s * (home ? 0.13 : 0.1), B = s * (home ? 0.1 : 0.09), t = s * (home ? 0.0042 : 0.0048), ri = R * (home ? 0.24 : 0.26), rm = s * (home ? 0.095 : 0.115), z1 = zc - B * 0.98;
  b.group([0, e, 0], null, () => {
    if (home) {
      const z0 = -s * 0.17; b.lathe([[0, z0], [rm * 0.42, z0 + s * 0.006], [rm * 0.76, z0 + s * 0.028], [rm * 0.95, z0 + s * 0.07], [rm, z0 + s * 0.13], [rm, z1 - s * 0.03], [rm * 1.1, z1 - s * 0.012], [rm * 1.1, z1]], b.seg(22, 12), { rot: [90, 0, 0], mat: 'body', smooth: 60 });
      const n = b.detail ? 9 : 0; for (let i = 0; i < n; i++) b.group([0, 0, 0], [0, 0, (i - (n - 1) / 2) * 17], () => b.box(s * 0.007, s * 0.004, s * 0.085, { at: [0, rm, 0], mat: 'inner', bev: 0 }));
      b.ring(rm * 1.005, s * 0.005, b.seg(22, 12), 4, { at: [0, 0, z1 - s * 0.034], rot: [90, 0, 0], mat: 'trim' });
      b.group([0, rm * 0.86, -s * 0.105], [-14, 0, 0], () => { b.cyl(s * 0.008, s * 0.05, b.seg(8, 6), { at: [0, s * 0.02, 0], mat: 'bolt', bev: 0 }); b.cyl(s * 0.019, s * 0.024, b.seg(12, 8), { at: [0, s * 0.052, 0], mat: 'trim', bev: s * 0.005 }); }); // oscillation knob
    } else {
      finMotor(b, rm, -s * 0.17, z1 - s * 0.004); b.box(s * 0.09, s * 0.05, s * 0.13, { at: [0, rm + s * 0.02, -s * 0.045], mat: 'body', bev: s * 0.008 }); b.cyl(s * 0.014, s * 0.02, b.seg(10, 7), { at: [0, rm + s * 0.052, -s * 0.045], mat: 'trim', bev: s * 0.004 });
    }
    const cage = { R, ri, t, n: p.wires, rings: !home };
    const zb = fanCage(b, Object.assign({}, cage, { D: -B, z: zc, ri: ri * 1.1 })), zf = fanCage(b, Object.assign({}, cage, { D: F, z: zc, swirl: 0.55 }));
    b.cyl(ri * 1.1, s * 0.012, b.seg(20, 10), { at: [0, 0, zb], rot: [90, 0, 0], mat: home ? 'body' : 'guard', bev: s * 0.003 });
    b.ring(R, t * 2.2, b.seg(36, 16), b.detail ? 6 : 4, { at: [0, 0, zc], rot: [90, 0, 0], mat: 'guard' });
    for (let i = 0; i < 4; i++) b.group([0, 0, zc], [0, 0, i * 90 + 45], () => b.box(s * 0.03, s * 0.016, s * 0.034, { at: [0, R, 0], mat: 'hub', bev: s * 0.004 }));
    b.lathe([[ri * 1.04, -s * 0.008], [ri * 1.04, s * 0.005], [ri * 0.92, s * 0.012], [ri * 0.72, s * 0.013], [ri * 0.6, s * 0.018], [0, s * 0.024]], b.seg(24, 12), { at: [0, 0, zf], rot: [90, 0, 0], mat: 'body', smooth: 40, caps: 'bottom', slot: i => i > 2 ? 'trim' : 'body' });
    b.cyl(s * 0.013, zc - z1 + s * 0.02, b.seg(8, 6), { at: [0, 0, (zc + z1) / 2], rot: [90, 0, 0], mat: 'bolt', bev: 0 });
    spinning(b, 'Blades', [0, 0, zc], p.turn, () => {
      const h = s * 0.045, rh = s * (home ? 0.058 : 0.066);
      b.lathe([[rh * 0.94, -h * 0.75], [rh, h * 0.3], [rh * 0.84, h * 0.72], [rh * 0.4, h * 0.95], [0, h]], b.seg(18, 10), { rot: [90, 0, 0], mat: home ? 'blade' : 'hub', smooth: 60, caps: 'bottom' });
      fanBlades(b, { n: p.blades, r0: rh * 0.8, r1: R * 0.88, w: v => s * (home ? lerp(0.13, 0.33, v ** 0.8) : lerp(0.12, 0.24, v)) * min(1, 5 / p.blades + 0.1), pitch: p.pitch, lim: s * 0.05, t: s * (home ? 0.007 : 0.005), sweep: home ? 0.35 : 0.22, round: home ? 0.78 : 0.45 });
      if (!home && b.detail) for (let i = 0; i < p.blades; i++) b.group([0, 0, 0], [0, 0, i * 360 / p.blades], () => { for (const y of [1.25, 1.7]) b.stud(s * 0.008, [0, rh * y, s * 0.012], 'z', { mat: 'bolt' }); });
    });
  });
};
/* Height the joint needs so that the guard clears y = 0 at every tilt. */
const headRoom = (p, e) => { const s = p.size; let lo = 0; for (const t of [-15, 0, 20, 40, 60]) for (const z of [0.12, 0.23, 0.33]) lo = min(lo, (e - s / 2 * (z === 0.23 ? 1.02 : 0.75)) * cos(t * PI / 180) + z * s * sin(t * PI / 180)); return -lo; };
/* Loose cable from A to B, pulled towards C. */
const bezier = (b, A, C, B) => { const n = [4, 8, 14][b.detail]; return Array.from({ length: n + 1 }, (_, i) => { const u = i / n, v = 1 - u; return [0, 1, 2].map(e => A[e] * v * v + C[e] * 2 * u * v + B[e] * u * u); }); };
/* Star knob on a screw along +x. */
const starKnob = (b, r, o) => b.group(o.at, o.rot, () => { b.cyl(r * 0.3, r * 1.4, b.seg(8, 6), { at: [r * 0.5, 0, 0], rot: [0, 0, 90], mat: 'bolt', bev: 0 }); b.cyl(r * 0.8, r * 0.7, b.seg(12, 8), { at: [r * 1.4, 0, 0], rot: [0, 0, 90], mat: 'trim', bev: r * 0.12 }); if (b.detail) for (let i = 0; i < 5; i++) b.group([r * 1.4, 0, 0], [i * 72, 0, 0], () => b.cyl(r * 0.28, r * 0.68, 7, { at: [0, r * 0.78, 0], rot: [0, 0, 90], mat: 'trim', bev: 0 })); });

const FAN = {
  /* Built down from the ceiling at y = 0. */
  ceiling(b, p) {
    const k = p.size / 1.3, R = p.size / 2, wood = p.board === 'wood', n = b.seg(26, 14), Y = -p.drop - 0.075 * k, yb = Y - 0.128 * k, L = (P, o) => b.lathe(P.map(q => [q[0] * k, q[1] * k]), n, Object.assign({ smooth: 45 }, o));
    L([[0.018, -0.075], [0.034, -0.072], [0.052, -0.056], [0.066, -0.032], [0.073, -0.01], [0.073, 0]], { mat: 'body' }); L([[0.0735, -0.012], [0.077, -0.01], [0.077, -0.003], [0.073, -0.002]], { mat: 'trim', caps: false });
    b.cyl(0.0125 * k, p.drop + 0.06 * k, b.seg(12, 7), { at: [0, -0.045 * k - p.drop / 2, 0], mat: 'stand', bev: 0 });
    b.group([0, Y, 0], null, () => {
      L([[0.05, -0.004], [0.05, 0.004], [0.036, 0.022], [0.026, 0.05], [0.018, 0.058]], { mat: 'trim' });
      L([[0.07, -0.112], [0.1, -0.106], [0.122, -0.092], [0.13, -0.074], [0.13, -0.042], [0.122, -0.024], [0.1, -0.01], [0.05, 0]], { mat: 'body' });
      L([[0.129, -0.066], [0.1335, -0.064], [0.1335, -0.052], [0.129, -0.05]], { mat: 'trim', caps: false });
      const m = [0, 16, 28][b.detail]; for (let i = 0; i < m; i++) b.group([0, 0, 0], [0, i * 360 / m, 0], () => b.box(0.007 * k, 0.003 * k, 0.034 * k, { at: [0, -0.0125 * k, 0.103 * k], rot: [33, 0, 0], mat: 'inner', bev: 0 }));
    });
    b.moving('Blades', PS.apply(b.m, [0, yb, 0]), [0, p.turn, 0], () => {
      b.cyl(0.092 * k, 0.018 * k, n, { mat: 'hub', bev: 0.004 * k });
      const x0 = 0.185 * k, l = R - x0, few = min(1, 6.5 / p.blades), wr = (wood ? 0.118 : 0.13) * k * few, wt = (wood ? 0.15 : 0.1) * k * few, t = (wood ? 0.009 : 0.0045) * k, W = x => lerp(wr, wt, x / l + 0.5), a = min(p.pitch, 40);
      const board = PS.rrect(l, wt, wt * (wood ? 0.32 : 0.12), [2, 4, 7][b.detail]).map(q => [q[0], q[1] * W(q[0]) / wt]);
      for (let i = 0; i < p.blades; i++) b.group([0, 0, 0], [0, i * 360 / p.blades, 0], () => {
        const f = b.fork();
        b.box(0.075 * k, 0.012 * k, 0.034 * k, { at: [0.105 * k, -0.004 * k, 0], mat: 'hub', bev: 0.003 * k });
        b.group([0, 0, 0], [a - 90, 0, 0], () => { // the blade lies in x/y, its top side on +z
          b.extrude(board, t, { at: [x0 + l / 2, 0, 0], mat: wood ? 'wood' : 'blade', bev: t * 0.3, tint: f.sym(1) });
          const w = wr * 0.36, z = -t / 2 - 0.0028 * k; // blade iron
          b.extrude([[0.11 * k, -w * 0.4], [0.165 * k, -w * 0.34], [0.2 * k, -w], [0.236 * k, -w], [0.25 * k, -w * 0.42], [0.285 * k, -w * 0.3], [0.295 * k, 0], [0.285 * k, w * 0.3], [0.25 * k, w * 0.42], [0.236 * k, w], [0.2 * k, w], [0.165 * k, w * 0.34], [0.11 * k, w * 0.4]], 0.0056 * k, { at: [0, 0, z], mat: 'hub', bev: 0.0012 * k });
          for (const [x, y] of [[0.218, -0.68], [0.218, 0.68], [0.274, 0]]) for (const e of [1, -1]) b.stud(0.0068 * k, [x * k, y * w, e > 0 ? t / 2 : z - 0.0028 * k], e > 0 ? 'z' : '-z', { mat: 'bolt' });
          if (wood) for (const e of [1, -1]) b.group([x0 + l / 2, 0, e * (t / 2 + 0.0007)], [e > 0 ? 0 : 180, 0, 0], () => { const m = [0, 5, 9][b.detail]; for (let j = 0; j < m; j++) { const y = ((j + 0.5) / m - 0.5) * wr * 0.84 + f.sym(0.003 * k), c = f.sym(l * 0.16) + l * 0.06, h = l * f.range(0.12, 0.26), g = 0.0011 * k, d = f.sym(0.004 * k); b.crack([[c - h, y], [c, y - g + d], [c + h, y], [c, y + g + d]], { mat: 'grain' }); } });
          else for (const e of [1, -1]) b.box(l * 0.62, 0.014 * k, 0.005 * k, { at: [x0 + l * 0.58, 0, e * t / 2], mat: 'blade', bev: 0.002 * k });
        });
      });
    });
    b.group([0, yb - 0.01 * k, 0], null, () => {
      L([[0.03, -0.062], [0.066, -0.058], [0.074, -0.046], [0.074, -0.012], [0.066, 0]], { mat: 'body' }); L([[0.0735, -0.034], [0.077, -0.032], [0.077, -0.026], [0.0735, -0.024]], { mat: 'trim', caps: false });
      if (p.light) { L([[0.088, -0.078], [0.094, -0.072], [0.09, -0.06], [0.06, -0.054]], { mat: 'trim' }); ball(b, 0.092 * k, { at: [0, -0.076 * k, 0], to: 0, ry: 0.72, seg: 26, mat: 'light' }); }
      else L([[0, -0.084], [0.01, -0.081], [0.014, -0.073], [0.01, -0.066], [0.03, -0.06]], { mat: 'trim', caps: false });
      if (p.chain) for (const [x, h] of p.light ? [[1, 0.2], [-1, 0.25]] : [[1, 0.2]]) b.group([x * 0.079 * k, -0.03 * k, 0], null, () => { // pull chains hang outside the lamp
        const X = x * 0.022 * k, H = h * k; b.sweep([[-x * 0.008 * k, 0, 0], [X * 0.7, -0.002 * k, 0], [X, -0.016 * k, 0], [X, -H, 0]], 0.0016 * k, 4, { mat: 'trim' });
        const m = b.detail ? round(h / (b.detail > 1 ? 0.0085 : 0.014)) : 0; for (let i = 1; i < m; i++) ball(b, 0.0034 * k, { at: [X, -0.016 * k - (H - 0.02 * k) * i / m, 0], rings: b.detail > 1 ? 4 : 3, seg: b.detail > 1 ? 4 : 5, mat: 'trim' });
        b.lathe([[0, -0.034], [0.0075, -0.03], [0.009, -0.02], [0.004, -0.004], [0.0025, 0]].map(q => [q[0] * k, q[1] * k]), b.seg(10, 6), { at: [X, -H, 0], mat: wood ? 'wood' : 'trim', smooth: 60 });
      });
    });
  },
  heavy(b, p) {
    const s = p.size, R = s / 2, n = b.seg(40, 18), r = s * 0.017;
    if (p.stand !== 'drum') { // guard on a pedestal or a wall bracket
      const e = s * 0.15, wall = p.stand === 'wall', y = (wall ? s * 0.1 : s * 0.09 + p.h) + headRoom(p, e), pr = s * 0.034, end = [0, y - s * 0.012, 0]; let tail;
      b.group([0, y, 0], [-p.tilt, p.pan, 0], () => { fanHead(b, p, e); for (const x of [1, -1]) b.box(s * 0.014, s * 0.1, s * 0.07, { at: [x * s * 0.041, s * 0.022, 0], mat: 'stand', bev: s * 0.004 }); b.box(s * 0.096, s * 0.014, s * 0.1, { at: [0, s * 0.052, 0], mat: 'stand', bev: s * 0.004 }); starKnob(b, s * 0.026, { at: [s * 0.048, 0, 0] }); tail = PS.apply(b.m, [0, e - s * 0.06, -s * 0.16]); });
      b.cyl(s * 0.03, s * 0.07, b.seg(14, 8), { at: end, rot: [0, 0, 90], mat: 'hub', bev: s * 0.005 });
      if (wall) {
        const Z = -s * 0.52; b.box(s * 0.2, s * 0.3, s * 0.022, { at: [0, y - s * 0.17, Z], mat: 'stand', bev: s * 0.006 }); for (const x of [1, -1]) for (const v of [1, -1]) b.stud(s * 0.014, [x * s * 0.075, y - s * 0.17 + v * s * 0.12, Z + s * 0.011], 'z', { mat: 'bolt', always: true });
        b.sweep(rounded(b, [[0, y - s * 0.09, Z], [0, y - s * 0.09, 0], [0, y, 0]], s * 0.08), pr, b.seg(14, 8), { mat: 'stand' }); b.sweep([[0, y - s * 0.28, Z], [0, y - s * 0.1, -s * 0.2]], pr * 0.6, b.seg(10, 6), { mat: 'stand' });
        const w = [s * 0.05, y - s * 0.04, Z + s * 0.02]; b.sweep(bezier(b, tail, [tail[0], tail[1] - s * 0.2, tail[2] - s * 0.08], w), s * 0.008, b.seg(7, 5), { mat: 'inner' });
      } else {
        const br = s * 0.33, m = y * 0.52; b.lathe([[br, 0], [br, s * 0.028], [br * 0.97, s * 0.036], [br * 0.86, s * 0.042], [br * 0.3, s * 0.062], [br * 0.22, s * 0.075], [br * 0.18, s * 0.12], [pr * 1.2, s * 0.13]], n, { mat: 'stand', smooth: 35 });
        for (let i = 0; i < 4; i++) { const a = (i + 0.5) * PI / 2; b.stud(s * 0.012, [sin(a) * br * 0.55, s * 0.053, cos(a) * br * 0.55], 'y', { mat: 'bolt' }); }
        b.cyl(pr * 1.2, m - s * 0.06, b.seg(16, 8), { at: [0, (m + s * 0.06) / 2, 0], mat: 'stand', bev: 0 }); b.cyl(pr * 0.86, y - m, b.seg(14, 8), { at: [0, (y + m) / 2, 0], mat: 'bolt', bev: 0 });
        b.cyl(pr * 1.6, s * 0.07, b.seg(16, 8), { at: [0, m, 0], mat: 'hub', bev: s * 0.008 }); starKnob(b, s * 0.026, { at: [pr * 1.45, m, 0] });
        const w = [0, m + s * 0.05, -pr * 1.1]; b.sweep(bezier(b, tail, [tail[0], (tail[1] + w[1]) / 2 - s * 0.1, tail[2] - s * 0.16], w), s * 0.008, b.seg(7, 5), { mat: 'inner' });
      }
      return;
    }
    // drum in a tubular frame, tilting on its side pivots
    const D = s * p.depth, wr = p.wheels ? s * 0.085 : r, y = hypot(R + s * 0.02, D / 2 + s * 0.03) + r * 2 + s * 0.03, X = R + s * 0.062;
    b.group([0, y, 0], [-p.tilt, 0, 0], () => {
      const h = s * 0.009, v = D / 2, c = s * 0.012, P = [[R, -v]]; for (const e of [-0.27, 0.27]) P.push([R, e * D - s * 0.02], [R + h, e * D - s * 0.01], [R + h, e * D + s * 0.01], [R, e * D + s * 0.02]); P.push([R, v], [R - c, v], [R - c, -v]);
      b.lathe(P, n, { closed: true, rot: [90, 0, 0], mat: 'body', smooth: 40, slot: i => i === P.length - 2 ? 'inner' : 'body' });
      for (const e of [1, -1]) { b.ring(R, s * 0.013, n, b.detail ? 6 : 4, { at: [0, 0, e * v], rot: [90, 0, 0], mat: 'body' }); const z = fanCage(b, { R: R * 0.985, D: e * s * 0.026, z: e * v, ri: R * 0.2, t: s * 0.0048, n: p.wires, rings: true }); b.cyl(R * 0.215, s * 0.012, b.seg(18, 9), { at: [0, 0, z], rot: [90, 0, 0], mat: e > 0 ? 'trim' : 'guard', bev: s * 0.004 }); }
      const l = min(s * 0.24, D * 0.42), zm = -D * 0.36; finMotor(b, s * 0.1, zm, zm + l); for (const a of [0, 60, 120]) b.box(R * 2 - s * 0.02, s * 0.034, s * 0.012, { at: [0, 0, zm + l * 0.12], rot: [0, 0, a], mat: 'stand', bev: s * 0.003 });
      const zb = D * 0.2; b.cyl(s * 0.014, zb - zm - l + s * 0.02, b.seg(8, 6), { at: [0, 0, (zb + zm + l) / 2], rot: [90, 0, 0], mat: 'bolt', bev: 0 });
      spinning(b, 'Blades', [0, 0, zb], p.turn, () => { const q = s * 0.07, u = min(s * 0.045, D * 0.14); b.lathe([[q, -u * 0.8], [q, u * 0.4], [q * 0.8, u * 0.8], [q * 0.3, u], [0, u]], b.seg(18, 10), { rot: [90, 0, 0], mat: 'hub', caps: 'bottom', smooth: 45 }); fanBlades(b, { n: p.blades, r0: q * 0.85, r1: R * 0.93, w: x => s * lerp(0.13, 0.27, x) * min(1, 5 / p.blades + 0.1), pitch: p.pitch, lim: D * 0.17, t: s * 0.006, sweep: 0.2, round: 0.35 }); });
      b.sweep(rounded(b, [[-s * 0.13, R - s * 0.004, 0], [-s * 0.11, R + s * 0.062, 0], [s * 0.11, R + s * 0.062, 0], [s * 0.13, R - s * 0.004, 0]], s * 0.03), s * 0.011, b.seg(9, 6), { mat: 'stand', up: [0, 0, 1] }); b.cyl(s * 0.017, s * 0.15, b.seg(12, 7), { at: [0, R + s * 0.062, 0], rot: [0, 0, 90], mat: 'inner', bev: s * 0.004 });
      b.group([0, 0, 0], [0, 0, -42], () => { b.box(s * 0.12, s * 0.055, min(s * 0.16, D * 0.4), { at: [0, R + s * 0.026, 0], mat: 'hub', bev: s * 0.008 }); b.group([0, R + s * 0.0535, 0], [0, p.turn ? 35 : 0, 0], () => { b.cyl(s * 0.026, s * 0.012, b.seg(14, 8), { at: [0, s * 0.005, 0], mat: 'trim', bev: s * 0.003 }); b.box(s * 0.01, s * 0.012, s * 0.046, { at: [0, s * 0.015, 0], mat: 'trim', bev: s * 0.003 }); }); });
      for (const e of [1, -1]) { b.box(s * 0.016, s * 0.11, s * 0.11, { at: [e * (R + s * 0.006), 0, 0], mat: 'stand', bev: s * 0.004 }); b.cyl(s * 0.02, s * 0.06, b.seg(10, 7), { at: [e * (R + s * 0.035), 0, 0], rot: [0, 0, 90], mat: 'bolt', bev: 0 }); for (const u of [1, -1]) for (const w of [1, -1]) b.stud(s * 0.009, [e * (R + s * 0.014), u * s * 0.04, w * s * 0.04], e > 0 ? 'x' : '-x', { mat: 'bolt' }); }
    });
    const zf = s * 0.36, zr = -s * 0.33, c = b.seg(12, 7);
    for (const e of [1, -1]) {
      b.sweep(rounded(b, [[e * X, r, zf], [e * X, y + s * 0.05, s * 0.035], [e * X, y + s * 0.05, -s * 0.035], [e * X, wr, zr]], s * 0.06), r, c, { mat: 'stand', up: [1, 0, 0] });
      b.box(s * 0.022, s * 0.09, s * 0.1, { at: [e * X, y, 0], mat: 'stand', bev: s * 0.005 }); starKnob(b, s * 0.03, { at: [e * (X + s * 0.012), y, 0], rot: [0, e > 0 ? 0 : 180, 0] });
      b.cyl(r * 1.35, s * 0.05, c, { at: [e * (X - s * 0.02), r * 1.35, zf], rot: [0, 0, 90], mat: 'inner', bev: r * 0.2 });
      if (p.wheels) b.group([e * (X + s * 0.045), wr, zr], [0, 0, 90], () => { b.lathe(PS.chamfer([[wr * 0.62, -s * 0.022], [wr, -s * 0.022], [wr, s * 0.022], [wr * 0.62, s * 0.022]], b.bev(s * 0.008), true), b.seg(22, 12), { closed: true, mat: 'inner', smooth: 45 }); b.cyl(wr * 0.66, s * 0.03, b.seg(18, 10), { mat: 'trim', bev: s * 0.004 }); b.cyl(wr * 0.24, s * 0.056, b.seg(10, 7), { mat: 'bolt', bev: s * 0.004 }); });
      else b.cyl(r * 1.35, s * 0.05, c, { at: [e * (X - s * 0.02), r * 1.35, zr], rot: [0, 0, 90], mat: 'inner', bev: r * 0.2 });
    }
    b.cyl(r, X * 2, c, { at: [0, r * 1.35, zf], rot: [0, 0, 90], mat: 'stand', bev: 0 }); b.cyl(p.wheels ? r * 0.8 : r, X * 2, c, { at: [0, p.wheels ? wr : r * 1.35, zr], rot: [0, 0, 90], mat: 'stand', bev: 0 });
  },
  table(b, p) {
    const s = p.size, e = s * 0.12, br = s * 0.27, bh = s * 0.075, y = bh + p.h + headRoom(p, e), n = b.seg(34, 16), z0 = -s * 0.02;
    b.lathe([[br * 0.95, 0], [br * 0.95, s * 0.01], [br, s * 0.012], [br, s * 0.032], [br * 0.96, s * 0.044], [br * 0.84, s * 0.054], [br * 0.4, bh], [br * 0.3, bh + s * 0.012], [br * 0.22, bh + s * 0.05]], n, { mat: 'body', smooth: 50, slot: i => i < 1 ? 'inner' : 'body' });
    b.ring(br, s * 0.005, n, 4, { at: [0, s * 0.02, 0], rot: null, mat: 'trim' });
    b.group([0, s * 0.0655, br * 0.68], [14, 0, 0], () => { b.box(s * 0.2, s * 0.018, s * 0.075, { mat: 'inner', bev: s * 0.005 }); for (let i = 0; i < 4; i++) b.box(s * 0.038, s * 0.02, s * 0.05, { at: [(i - 1.5) * s * 0.046, i === 1 ? s * 0.006 : s * 0.011, 0], rot: [i === 1 ? 7 : 0, 0, 0], mat: i ? 'blade' : 'trim', bev: s * 0.004 }); });
    b.sweep([[0, bh, z0], [0, lerp(bh, y, 0.5), z0], [0, y - s * 0.03, z0 * 0.4], [0, y, 0]], u => s * lerp(0.042, 0.03, u), b.seg(16, 8), { mat: 'body', up: [0, 0, 1] }); b.ring(s * 0.043, s * 0.005, b.seg(16, 8), 4, { at: [0, bh + s * 0.03, z0], mat: 'trim' });
    b.group([0, y, 0], [-p.tilt, p.pan, 0], () => { b.cyl(s * 0.034, s * 0.072, b.seg(16, 8), { rot: [0, 0, 90], mat: 'body', bev: s * 0.006 }); for (const x of [1, -1]) b.stud(s * 0.017, [x * s * 0.036, 0, 0], x > 0 ? 'x' : '-x', { mat: 'trim' }); b.box(s * 0.05, s * 0.07, s * 0.08, { at: [0, s * 0.035, 0], mat: 'body', bev: s * 0.008 }); fanHead(b, p, e); });
  },
  /* Square housing for a wall opening. */
  vent(b, p) {
    const s = p.size, d = s * p.depth, r = s * 0.43, h = s / 2, y = h + (p.feet ? s * 0.09 : 0), N = [2, 4, 6][b.detail] * 8, z = d / 2;
    b.group([0, y, 0], null, () => {
      const T = Array.from({ length: N }, (_, i) => PI / 4 + PI * 2 * i / N), sq = T.map(a => { const c = cos(a), e = sin(a), k = h / max(abs(c), abs(e)); return [c * k, e * k]; }), ci = T.map(a => [cos(a) * r, sin(a) * r]), bv = max(0.0005, b.bev(s * 0.016)), V = [], F = [];
      const ring = (P, at, k) => P.map(v => (V.push([v[0] * (k || 1), v[1] * (k || 1), at]), V.length - 1)), link = (A, B, sl, e) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; F.push({ v: [A[i], A[j], B[j], B[i]], s: sl, e }); } }, k = 1 - bv / h;
      const lip = s * 0.02, of = ring(sq, z, k), o1 = ring(sq, z - bv), o2 = ring(sq, bv - z), ob = ring(sq, -z, k), f1 = ring(ci, z, 1 + lip / r), f2 = ring(ci, z - lip * 0.8), cb = ring(ci, -z);
      link(of, f1, 'body'); link(o1, of, 'body', 1); link(o2, o1, 'body'); link(ob, o2, 'body', 1); link(cb, ob, 'body'); link(f1, f2, 'body', 1); link(f2, cb, 'inner'); b.push(V, F, { mat: 'body', smooth: 40 });
      for (const x of [1, -1]) for (const e of [1, -1]) for (const g of [1, -1]) b.stud(s * 0.02, [x * s * 0.445, e * s * 0.445, g * z], g > 0 ? 'z' : '-z', { mat: 'bolt' });
      for (const a of [30, 90, 150]) b.box(r * 2 + s * 0.004, s * 0.03, d * 0.08, { at: [0, 0, -d * 0.4], rot: [0, 0, a], mat: 'stand', bev: s * 0.004 }); finMotor(b, s * 0.085, -d * 0.4, -d * 0.06);
      if (p.guard === 'slats') { const c = [8, 9, 12][b.detail], w = r * 2.08, g = w / c; b.box(s * 0.94, s * 0.94, s * 0.012, { at: [0, 0, z + s * 0.004], mat: 'body', bev: s * 0.003, slots: [0, 0, 0, 0, 0, 'inner'] }); for (const e of [1, -1]) { b.box(s * 0.045, s * 0.94, s * 0.06, { at: [e * s * 0.4475, 0, z + s * 0.029], mat: 'body', bev: s * 0.006 }); b.box(s * 0.85, s * 0.045, s * 0.06, { at: [0, e * s * 0.4475, z + s * 0.029], mat: 'body', bev: s * 0.006 }); } for (let i = 0; i < c; i++) b.box(s * 0.86, g * 1.02, s * 0.007, { at: [0, w * ((i + 0.5) / c - 0.5), z + s * 0.028], rot: [-24, 0, 0], mat: 'guard', bev: s * 0.002 }); }
      if (p.guard === 'ring') { const f = fanCage(b, { R: r * 1.03, D: s * 0.022, z: z + s * 0.004, ri: r * 0.18, t: s * 0.0055, n: p.wires, rings: true }); b.cyl(r * 0.2, s * 0.012, b.seg(14, 8), { at: [0, 0, f], rot: [90, 0, 0], mat: 'guard', bev: s * 0.004 }); }
      if (p.guard === 'bars') { const t = s * 0.007, c = 9; for (let i = 0; i < c; i++) { const x = r * 0.98 * ((i + 0.5) / c * 2 - 1); b.box(t * 1.6, sqrt(1 - (x / r) ** 2) * r * 2 + s * 0.05, t * 1.6, { at: [x, 0, z + t], mat: 'guard', bev: 0 }); } for (const e of [-0.42, 0.42]) b.box(r * 1.86, t * 1.8, t * 1.8, { at: [0, e * r, z + t * 2.2], mat: 'guard', bev: 0 }); }
      spinning(b, 'Blades', [0, 0, d * 0.14], p.turn, () => { const q = s * 0.075, u = d * 0.17; b.lathe([[q, -u], [q, u * 0.4], [q * 0.76, u], [q * 0.3, u * 1.2], [0, u * 1.24]], b.seg(16, 9), { rot: [90, 0, 0], mat: 'hub', caps: 'bottom', smooth: 50 }); fanBlades(b, { n: p.blades, r0: q * 0.85, r1: r * 0.95, w: v => s * lerp(0.15, 0.3, v) * min(1, 6 / p.blades + 0.1), pitch: p.pitch, lim: d * 0.2, t: s * 0.008, sweep: 0.2, round: 0.35 }); });
    });
    if (p.feet) for (const e of [1, -1]) { b.box(s * 0.09, s * 0.1, d * 0.6, { at: [e * s * 0.34, s * 0.055, 0], mat: 'stand', bev: s * 0.01 }); b.box(s * 0.15, s * 0.026, d * 1.5, { at: [e * s * 0.34, s * 0.013, 0], mat: 'stand', bev: s * 0.006 }); for (const g of [1, -1]) b.stud(s * 0.014, [e * s * 0.34, s * 0.026, g * d * 0.55], 'y', { mat: 'bolt' }); }
  }
};
{
  const on = (c, f) => Object.assign(c, { when: f }), is = (...l) => p => l.includes(p.type), drum = p => p.type === 'heavy' && p.stand === 'drum';
  prop({
    id: 'fan', rev: 1, name: 'Fan', cat: 'Industrial', style: { wonk: 0, wear: 0, grad: 0.3, edge: 0.4 },
    params: [S('type', 'Type', { ceiling: 'Ceiling', heavy: 'Heavy Duty', table: 'Table', vent: 'Ventilation' }, 'heavy'), on(S('stand', 'Build', { drum: 'Drum in a frame', pedestal: 'Pedestal', wall: 'Wall bracket' }, 'drum'), is('heavy')), R('size', 'Size', 0.2, 4, 0.05, 0.9, 'm'),
      on(R('depth', 'Depth', 0.1, 0.6, 0.02, 0.4), p => drum(p) || p.type === 'vent'), on(R('drop', 'Rod length', 0, 2, 0.05, 0.25, 'm'), is('ceiling')), on(R('h', 'Stand height', 0, 2, 0.05, 0.5, 'm'), p => p.type === 'table' || p.type === 'heavy' && p.stand === 'pedestal'),
      R('blades', 'Blades', 2, 9, 1, 4), on(S('board', 'Blade type', { wood: 'Wood', metal: 'Metal' }, 'wood'), is('ceiling')), R('pitch', 'Blade angle', 5, 50, 1, 28, '°'), R('turn', 'Blade position', 0, 360, 5, 15, '°'),
      on(R('tilt', 'Tilt up', -15, 60, 1, 0, '°'), is('heavy', 'table')), on(R('pan', 'Turn sideways', -60, 60, 1, 0, '°'), p => p.type === 'table' || p.type === 'heavy' && !drum(p)),
      on(S('guard', 'Guard', { ring: 'Rings', bars: 'Bars', slats: 'Louvers', none: 'None' }, 'ring'), is('vent')), on(R('wires', 'Guard wires', 12, 60, 2, 36), p => p.type === 'heavy' || p.type === 'table' || p.type === 'vent' && p.guard === 'ring'),
      on(T('wheels', 'Wheels', true), drum), on(T('feet', 'Feet', true), is('vent')), on(T('light', 'Lamp', true), is('ceiling')), on(T('chain', 'Pull chains', true), is('ceiling'))],
    looks: { type: {
      ceiling: { colors: { body: '#3b4147', blade: '#aeb6ba', hub: '#33383d', trim: '#b8924f', stand: '#33383d' }, params: { size: 1.3, blades: 5, pitch: 13 } },
      table: { colors: { body: '#6fa39b', blade: '#d9e2db', hub: '#c9d1d1', guard: '#ccd4d6', trim: '#e9e2cd', inner: '#2f3a3c' }, params: { size: 0.35, h: 0, blades: 4, pitch: 26, tilt: 8 } },
      vent: { colors: { body: '#6d7f8a', blade: '#e39a32', hub: '#454f57', guard: '#c0c8cd', stand: '#454f57', inner: '#333c43' }, params: { depth: 0.24, blades: 5, pitch: 32 } }
    } },
    colors: { body: ['Housing', '#dba032', 0.45, 0.15], blade: ['Blades', '#c3cace', 0.4, 0.45], hub: ['Motor and hub', '#4d575e', 0.45, 0.5], guard: ['Guard', '#3a4147', 0.4, 0.6], stand: ['Stand and frame', '#343b41', 0.5, 0.4], trim: ['Knobs and trim', '#c8402f', 0.45, 0.2], inner: ['Rubber and dark parts', '#24292d', 0.8], bolt: ['Screws and shafts', '#c5ccd0', 0.3, 0.85], wood: ['Wood blades', '#8f5b34', 0.6], grain: ['Wood grain', '#4b2b16', 0.95], light: ['Lamp', '#ffe3a3', 0.3, 0, 1.6] },
    make(b, p) { FAN[p.type](b, p); PS.drop(b); }
  });
}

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

/* ---------- antennas ---------- */
/* Straight rod between two points. Its ends are left open, so they belong inside other parts. */
const rod = (b, a, c, r, mat, side) => b.sweep([a, c], r, side || 4, { mat, open: true });
/* Foot of leg i of n at distance r from the axis. One face of the mast looks at +z. */
const legAt = (n, i, r, y) => { const a = PI * 2 * (i + 0.5) / n; return [sin(a) * r, y, cos(a) * r]; };
/* Heights from y0 to y1 in steps of about step(y). */
const joints = (y0, y1, step) => { const P = [y0]; let y = y0; while (y < y1 - 1e-6 && P.length < 70) P.push(y += step(y)); const k = (y1 - y0) / (y - y0); return P.map(v => y0 + (v - y0) * k); };
/* The same, with a joint on every edge between two of the BANDS paint bands of a tower of height h. */
const BANDS = 7, bandJoints = (h, y0, y1, step) => { const E = [y0]; for (let i = 1; i < BANDS; i++) { const y = h * i / BANDS; if (y > y0 + h * 0.01 && y < y1 - h * 0.01) E.push(y); } E.push(y1); return E.slice(1).reduce((P, y, i) => P.concat(joints(E[i], y, step).slice(1)), [y0]); };
/* Lattice mast. ys: heights of its joints, rad(y): distance of the legs from the axis, skin(y): color at a height. */
const truss = (b, n, ys, rad, o) => {
  const m = ys.length - 1, tone = k => o.skin((ys[k] + ys[k + 1]) / 2), side = b.seg(6, 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0, j; k < m; k = j) {
      for (j = k + 1; j < m && tone(j) === tone(k); j++);
      const P = ys.slice(k, j + 1).map(y => legAt(n, i, rad(y), y)); // joints on a straight line are left out
      b.sweep(P.filter((v, e) => !e || e === P.length - 1 || abs((v[0] - P[e - 1][0]) / (v[1] - P[e - 1][1]) - (P[e + 1][0] - v[0]) / (P[e + 1][1] - v[1])) > 1e-6), o.leg, side, { mat: tone(k), up: [1, 0, 0] });
    }
    for (let k = 0; k < m; k++) {
      const at = (j, e) => legAt(n, i + j, rad(ys[k + e]), ys[k + e]), s = tone(k), up = (k + i) % 2;
      if (o.cross) { rod(b, at(0, 0), at(1, 1), o.bar, s); rod(b, at(1, 0), at(0, 1), o.bar * 0.88, s); } else rod(b, at(up, 0), at(1 - up, 1), o.bar, s);
      rod(b, at(0, 1), at(1, 1), o.bar * 1.1, s); if (!k && o.sill) rod(b, at(0, 0), at(1, 0), o.bar * 1.1, s);
    }
  }
};
/* Dish that opens towards +z, with the middle of its back at the origin. ribs: number of seams and back ribs. */
const DEEP = 0.26;
const bowl = (b, r, o) => {
  const k = [2, 4, 6][b.detail], t = r * 0.025, n = o.ribs ? o.ribs * [2, 3, 5][b.detail] : b.seg(18, 9), d = r * DEEP, P = [], z = u => u * u * d;
  for (let i = 0; i <= k; i++) P.push([i / k * r, z(i / k)]); P.push([r, d + t, 1]); for (let i = k; i >= 0; i--) P.push([i / k * r * 0.965, z(i / k) + t]);
  b.lathe(P, n, { rot: [90, 0, 0], mat: 'back', caps: false, smooth: 50, slot: i => (i > k + 1 ? 'dish' : 'back') });
  if (o.ribs) {
    for (let i = 0; i < o.ribs; i++) { const a = PI * 2 * i / o.ribs, line = (f, u0, dz) => Array.from({ length: k }, (_, j) => { const u = clamp((j + 1) / k, u0, f > 0.99 ? 0.97 : 1); return [sin(a) * u * r * f, -cos(a) * u * r * f, z(u) + dz]; }); if (b.detail) b.sweep(line(0.965, 0.12, t), r * 0.005, 4, { mat: 'seam', up: [0, 0, 1], open: true }); b.sweep([[sin(a) * r * 0.1, -cos(a) * r * 0.1, -r * 0.03], ...line(1, 0.12, -r * 0.012)], r * 0.02, 4, { mat: 'steel', up: [0, 0, 1] }); }
    b.ring(r * 0.56, r * 0.022, n, 4, { at: [0, 0, z(0.56) - r * 0.02], rot: [90, 0, 0], mat: 'steel' });
  }
  if (o.feed === 'arm') { // receiver on an arm that starts under the rim
    const C = [0, -r * 0.5, r * 0.98], P = [[0.5, 0.02], [0.86, 0.1], [1.05, 0.2], [1.1, 0.34], [1.02, 0.5], [0.5, 0.98]]; // round the rim, seen from the side
    b.sweep(P.map(([y, z]) => [0, -y * r, z * r]), r * 0.035, b.seg(8, 5), { mat: 'steel', up: [1, 0, 0] });
    b.group(C, [-152, 0, 0], () => { b.box(r * 0.13, r * 0.11, r * 0.24, { at: [0, 0, -r * 0.05], mat: 'body', bev: r * 0.02 }); b.cyl(r * 0.05, r * 0.14, b.seg(10, 7), { at: [0, 0, r * 0.12], rot: [90, 0, 0], mat: 'steel', bev: 0 }); b.cyl(r * 0.07, r * 0.07, b.seg(12, 8), { at: [0, 0, r * 0.2], rot: [90, 0, 0], mat: 'feed', r2: r * 0.095, bev: r * 0.01 }); });
  } else {
    const f = r * 0.86, m = o.ribs ? 4 : 3; for (let i = 0; i < m; i++) { const a = PI * 2 * i / m, u = 0.82; rod(b, [sin(a) * r * u, -cos(a) * r * u, z(u)], [sin(a) * r * 0.05, -cos(a) * r * 0.05, f], r * 0.018, 'steel'); }
    b.cyl(r * 0.09, r * 0.15, b.seg(10, 6), { at: [0, 0, f], rot: [90, 0, 0], mat: 'feed', bev: r * 0.012 }); b.cyl(r * 0.05, r * 0.12, b.seg(8, 6), { at: [0, 0, f - r * 0.12], rot: [90, 0, 0], mat: 'steel', bev: 0 }); b.cyl(r * 0.1, r * 0.12, b.seg(10, 6), { at: [0, 0, t + r * 0.05], rot: [90, 0, 0], mat: 'steel', bev: r * 0.012 });
  }
};
/* Closed relay drum with a domed cover towards +z and its back at the origin. */
const drumDish = (b, r) => { const k = [2, 2, 4][b.detail], n = b.seg(18, 9), P = [[r * 0.3, 0], [r * 0.8, r * 0.12], [r, r * 0.3], [r, r * 0.86, 1], [r * 0.95, r * 0.9]]; for (let i = 1; i <= k; i++) { const a = PI / 2 * i / k; P.push([i === k ? 0 : cos(a) * r * 0.95, r * 0.9 + sin(a) * r * 0.16]); } b.lathe(P, n, { rot: [90, 0, 0], mat: 'back', caps: 'bottom', smooth: 45, slot: i => (i > 3 ? 'dish' : 'back') }); };
/* Dish on an arm, on a pole or tower leg that stands at distance R from the axis in direction deg. gap: from there to its back. */
const hung = (b, y, deg, R, gap, r, drum) => b.group([0, y, 0], [0, deg, 0], () => {
  b.box(r * 0.3, r * 0.42, r * 0.2, { at: [0, 0, R], mat: 'steel', bev: r * 0.03 }); b.cyl(r * 0.085, gap + r * 0.08, b.seg(8, 5), { at: [0, 0, R + (gap + r * 0.08) / 2], rot: [90, 0, 0], mat: 'steel', bev: 0 });
  b.group([0, 0, R + gap], null, () => (drum ? drumDish(b, r) : bowl(b, r, {})));
});
/* Sector panel on its own upright pipe, facing +z. */
const sector = (b, w, h) => {
  b.cyl(w * 0.15, h * 1.14, b.seg(8, 5), { mat: 'steel', bev: 0 }); b.box(w, h, w * 0.42, { at: [0, 0, w * 0.68], mat: 'panel', bev: w * 0.09 });
  for (const s of [1, -1]) b.box(w * 0.36, w * 0.2, w * 0.56, { at: [0, s * h * 0.33, w * 0.26], mat: 'steel', bev: 0 });
  if (b.detail) for (const s of [1, -1]) b.cyl(w * 0.08, w * 0.24, 6, { at: [s * w * 0.22, -h / 2 - w * 0.1, w * 0.68], mat: 'dark', bev: 0 });
};
/* Thin rod aerial that gets thinner in steps. */
const whip = (b, h, r, mat) => { b.cyl(r * 1.7, h * 0.05, b.seg(9, 6), { at: [0, h * 0.025, 0], mat: 'steel', bev: r * 0.2 }); b.cyl(r, h * 0.55, b.seg(8, 5), { at: [0, h * 0.3, 0], mat: mat || 'white', bev: 0 }); b.cyl(r * 0.55, h * 0.43, b.seg(7, 5), { at: [0, h * 0.785, 0], mat: mat || 'white', bev: 0 }); };
const lamp = (b, at, r) => b.group(at, null, () => { b.cyl(r, r * 0.7, b.seg(10, 6), { at: [0, r * 0.35, 0], mat: 'dark', bev: r * 0.1 }); ball(b, r * 0.82, { at: [0, r * 0.7, 0], from: 0, ry: 1.35, rings: 2 + b.detail, seg: 10, mat: 'light' }); });
/* Ball of flat triangles. */
const geodesic = (b, r, mat) => {
  const t = (1 + sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v => PS.mul(PS.norm(v), r)), mids = new Map(), F = [];
  const mid = (i, j) => { const k = min(i, j) + '_' + max(i, j); if (!mids.has(k)) { mids.set(k, V.length); V.push(PS.mul(PS.norm(PS.add(V[i], V[j])), r)); } return mids.get(k); };
  for (const [i, j, k] of [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]) { const x = mid(i, j), y = mid(j, k), z = mid(k, i); F.push({ v: [i, x, z] }, { v: [x, j, y] }, { v: [z, y, k] }, { v: [x, y, z] }); }
  const E = new Set(); if (b.detail) for (const f of F) f.v.forEach((i, e) => { const j = f.v[(e + 1) % 3]; if (i < j) E.add(i * 100 + j); });
  b.push(V, F, { mat, smooth: 1, convex: true }); for (const e of E) rod(b, V[floor(e / 100)], V[e % 100], r * 0.022, 'steel', b.detail > 1 ? 4 : 3);
};
/* Head of a mast at height y, where the mast is R wide. s is the size of the head. */
const crown = (b, kind, y, R, s) => b.group([0, y, 0], null, () => {
  const side = b.seg(7, 5), t = s * 0.03;
  if (kind === 'panels') {
    const L = s * 1.15, h = s * 0.98, turned = PS.xform([0, 0, 0], [0, 120, 0]);
    for (let i = 0; i < 3; i++) b.group([0, 0, 0], [0, i * 120, 0], () => {
      for (const e of [1, -1]) {
        const v = e * h * 0.3; b.cyl(t, L * 2 + t, side, { at: [0, v, s], rot: [0, 0, 90], mat: 'steel', bev: 0 }); rod(b, [L, v, s], PS.apply(turned, [-L, v, s]), t * 0.9, 'steel', side);
        for (const x of [1, -1]) rod(b, [x * R * 0.4, v, 0], [x * L * 0.62, v, s], t * 0.8, 'steel');
      }
      for (const x of [1, -1]) rod(b, [x * L * 0.95, -h * 0.3, s], [x * L * 0.1, h * 0.3, s], t * 0.6, 'steel');
      for (const x of [-0.86, 0, 0.86]) b.group([x * L, 0, s + t], null, () => sector(b, s * 0.25, h));
    });
    b.cyl(max(R * 0.6, s * 0.1), h * 0.74, b.seg(12, 8), { mat: 'steel', bev: 0 });
  }
  if (kind === 'whips') { b.cyl(max(R * 1.15, s * 0.2), s * 0.1, b.seg(14, 8), { mat: 'steel', bev: s * 0.015 }); [[0, 0, 2], [0.75, 120, 1.35], [0.75, 240, 1.6]].forEach(([d, a, h]) => { const x = max(R * 1.1, s * 0.18) * d; b.group([sin(a * PI / 180) * x, s * 0.04, cos(a * PI / 180) * x], null, () => whip(b, s * h - s * 0.04, s * 0.045)); }); }
  if (kind === 'ball') { // open cage
    const r = s * 0.6, c = s * 1.25; b.cyl(s * 0.07, c + r, side, { at: [0, (c + r) / 2, 0], mat: 'steel', bev: 0 }); b.group([0, c + r, 0], null, () => whip(b, s * 0.66, s * 0.03, 'red'));
    b.group([0, c, 0], null, () => { const m = [4, 6, 8][b.detail], k = [4, 6, 10][b.detail]; for (let i = 0; i < m; i++) { const a = PI * 2 * i / m; b.sweep(Array.from({ length: k + 1 }, (_, j) => { const g = PI * (j / k - 0.5), q = cos(g) * r; return [sin(a) * q, sin(g) * r, cos(a) * q]; }), r * 0.035, 4, { mat: 'globe', up: [cos(a), 0, -sin(a)] }); } for (const g of b.detail ? [-50, -18, 18, 50] : [-35, 35]) b.ring(cos(g * PI / 180) * r, r * 0.035, m * (b.detail ? 2 : 3), 4, { at: [0, sin(g * PI / 180) * r, 0], mat: 'globe' }); for (const v of [1, -1]) b.cyl(r * 0.2, r * 0.1, b.seg(10, 7), { at: [0, v * r, 0], mat: 'steel', bev: r * 0.02 }); });
  }
});
const HEAD = { panels: 0.56, whips: 2, ball: 2.6, none: 0 };
/* Balcony with a flared underside and a railing. n: sides, 4 for a square one. */
const balcony = (b, y, r, n, h) => {
  const ph = n === 4 ? 45 : 0, t = h * 0.045, m = n === 4 ? 8 : max(6, round(n / 2)); b.lathe([[r * 0.62, y - h * 0.5], [r * 0.97, y - h * 0.12], [r, y - h * 0.1], [r, y + h * 0.06, 1], [r * 0.985, y + h * 0.09]], n, { phase: ph, mat: 'deck', smooth: 30 });
  const R = r * 0.95;
  for (const k of [1, 0.55]) b.ring(R, t * (k < 1 ? 0.7 : 1), n, 4, { at: [0, y + h * k, 0], phase: ph, mat: 'steel' });
  for (let i = 0; i < m; i++) { const a = n === 4 ? i * 45 : 360 * floor(i * n / m) / n, q = n === 4 && !(i % 2) ? R * cos(PI / 4) : R; b.cyl(t * 0.9, h * 0.95, 4, { at: [sin(a * PI / 180) * q, y + h * 0.53, cos(a * PI / 180) * q], mat: 'steel', bev: 0 }); }
};
/* Equipment cabinet of height s, facing +z, with a cable from its top to the point `to`. */
const cabin = (b, x, z, s, to) => {
  b.group([x, 0, z], null, () => {
    const w = s * 0.86, d = s * 0.5; b.box(w * 1.16, s * 0.1, d * 1.25, { at: [0, s * 0.05, 0], mat: 'concrete', bev: s * 0.015 }); b.box(w, s * 0.84, d, { at: [0, s * 0.52, 0], mat: 'body', bev: s * 0.025 }); b.box(w * 1.08, s * 0.07, d * 1.14, { at: [0, s * 0.965, 0], mat: 'deck', bev: s * 0.015 });
    for (const e of [1, -1]) { b.box(w * 0.43, s * 0.68, s * 0.02, { at: [e * w * 0.23, s * 0.52, d / 2 + s * 0.008], mat: 'body', tint: 1, bev: s * 0.007 }); if (b.detail) for (let i = 0; i < 3; i++) quad(b, w * 0.26, s * 0.022, { at: [e * w * 0.23, s * (0.74 - i * 0.045), d / 2 + s * 0.021], mat: 'dark' }); }
    b.box(s * 0.025, s * 0.12, s * 0.04, { at: [w * 0.05, s * 0.5, d / 2 + s * 0.03], mat: 'dark', bev: 0 }); b.extrude([[-s * 0.07, 0], [s * 0.07, 0], [0, s * 0.12]], s * 0.006, { at: [-w * 0.23, s * 0.3, d / 2 + s * 0.02], mat: 'feed', bev: 0 });
  });
  const c = 3 + b.detail * 2, A = [x, s * 0.95, z - s * 0.12], up = max(A[1], to[1]) + s * 0.25; b.sweep(Array.from({ length: c + 1 }, (_, i) => { const u = i / c, v = 1 - u; return [lerp(A[0], to[0], u * u * (3 - 2 * u)), A[1] * v * v + up * 2 * u * v + to[1] * u * u, lerp(A[2], to[2], u)]; }), s * 0.03, b.seg(6, 4), { mat: 'wire', up: [1, 0, 0] });
};

const ANTENNA = {
  lattice(b, p, q, skin) {
    const { h } = p, n = +p.sides, s = h * 0.115, top = h - s * HEAD[p.top], R0 = h * 0.15 * p.foot, R1 = min(h * 0.045, R0), kink = h * round(top / h * 0.74 * BANDS) / BANDS, leg = h * 0.0072, rad = y => lerp(R0, R1, min(1, y / kink)), step = y => rad(y) * [2.3, 1.55, 1.15][b.detail];
    truss(b, n, bandJoints(h, 0, top, step), rad, { leg, bar: leg * 0.5, cross: true, skin });
    for (let i = 0; i < n; i++) { const [x, , z] = legAt(n, i, R0, 0); b.box(leg * 6, h * 0.02, leg * 6, { at: [x, h * 0.01, z], rot: [0, 360 * (i + 0.5) / n, 0], mat: 'concrete', bev: leg * 0.6 }); b.cyl(leg * 1.9, leg * 1.2, b.seg(10, 6), { at: [x, h * 0.02 + leg * 0.6, z], mat: 'steel', bev: leg * 0.2 }); }
    b.cyl(R1 * 1.5, h * 0.008, n, { at: [0, top, 0], phase: 180 / n, mat: 'steel', bev: 0 }); crown(b, p.top, top, R1, s); if (p.ladder) climb(b, 0, top, min(R1 * 0.42, 0.3), h);
    for (let i = 0; i < p.dishes; i++) { const r = h * 0.036 * p.ds * q.range(0.75, 1.1), y = lerp(0.86, 0.36, p.dishes > 1 ? i / (p.dishes - 1) : 0.3) * top - (p.top === 'panels' ? h * 0.02 : 0); hung(b, y, 360 * (i * (n === 4 ? 1 : 2) + 0.5) / n, rad(y), rad(y - r) - rad(y) + leg * 1.5 + r * 0.15, r, i % 3 === 1); }
    if (p.lights) { if (p.top !== 'whips') lamp(b, [0, p.top === 'ball' ? h - s * 0.1 : top + (p.top === 'panels' ? s * 0.36 : h * 0.004), 0], h * 0.007); for (let i = 0; i < n; i++) { const y = kink * 0.5, v = legAt(n, i, rad(y) + leg * 1.8, y); lamp(b, v, h * 0.0055); } }
    if (p.box) { const z = R0 * cos(PI / n); cabin(b, R0 * 0.1, z + h * 0.045, h * 0.07, [0, h * 0.05, z * 0.2]); b.cyl(h * 0.004, h * 0.052, 5, { at: [0, h * 0.026, z * 0.2], mat: 'wire', bev: 0 }); }
  },
  guyed(b, p, q, skin) {
    const { h } = p, n = +p.sides, s = h * 0.075, top = h - s * HEAD[p.top], R = h * 0.021, leg = h * 0.0038, y0 = h * 0.012, reach = h * 0.34 * p.foot, F = R * cos(PI / n), high = top * 0.7;
    const ys = bandJoints(h, y0, top, () => R * [3, 1.9, 1.4][b.detail]); truss(b, n, ys, () => R, { leg, bar: leg * 0.55, cross: false, sill: true, skin });
    b.box(R * 3.6, y0, R * 3.6, { at: [0, y0 / 2, 0], mat: 'concrete', bev: y0 * 0.2 }); b.cyl(R * 1.45, h * 0.006, n, { at: [0, top, 0], phase: 180 / n, mat: 'steel', bev: 0 }); crown(b, p.top, top, R, s); if (p.ladder) climb(b, y0, top, R * 0.4, h);
    for (let i = 0; i < n; i++) { const far = legAt(n, i, reach, 0), deg = 360 * (i + 0.5) / n; b.box(h * 0.022, h * 0.02, h * 0.03, { at: [far[0], h * 0.01, far[2]], rot: [0, deg, 0], mat: 'concrete', bev: h * 0.002 }); b.ring(h * 0.005, h * 0.0014, b.seg(10, 6), 4, { at: [far[0], h * 0.023, far[2]], rot: [90, deg + 90, 0], mat: 'steel' }); for (let k = 0; k < p.guys; k++) { const y = ys.reduce((a, c) => (abs(c - high * (1 - k / p.guys)) < abs(a - high * (1 - k / p.guys)) ? c : a)); rod(b, legAt(n, i, R, y), legAt(n, i, reach, h * 0.023), h * 0.0011, 'wire'); } }
    // dishes hang above the wires, in rows round the mast
    const per = n, rows = max(1, Math.ceil(p.dishes / per)), y1 = top - (p.top === 'panels' ? s * 0.75 : h * 0.02); for (let i = 0; i < p.dishes; i++) { const room = (y1 - high) / rows, r = min(h * 0.036 * p.ds * q.range(0.8, 1.1), room * 0.47), y = y1 - room * (floor(i / per) + 0.5); hung(b, y, 360 * (i % per) / n, F, max(leg * 2 + r * 0.2, r * 1.02 - F), r, i % 3 === 1); rod(b, [0, y, 0], [sin(PI * 2 * (i % per) / n) * F, y, cos(PI * 2 * (i % per) / n) * F], leg, 'steel'); }
    if (p.lights) { if (p.top !== 'whips') lamp(b, [0, p.top === 'ball' ? h - s * 0.1 : top + (p.top === 'panels' ? s * 0.36 : h * 0.003), 0], h * 0.006); for (let i = 0; i < n; i++) lamp(b, legAt(n, i, R + leg * 1.6, high * 0.52), h * 0.004); }
    if (p.box) { cabin(b, h * 0.01, h * 0.085, h * 0.055, [0, h * 0.045, F]); }
  },
  broadcast(b, p, q, skin) {
    const { h } = p, top = h * 0.74, R1 = h * 0.017, R0 = h * 0.18 * p.foot, y1 = h / BANDS, c = Math.SQRT1_2, rad = y => R1 + (R0 - R1) * Math.pow(max(0, 1 - y / top), 2.7), leg = h * 0.0048;
    truss(b, 4, bandJoints(h, y1, top, y => max(rad(y) * [1.9, 1.3, 1][b.detail], h * 0.02)), rad, { leg, bar: leg * 0.5, cross: true, sill: true, skin });
    // four lattice feet, joined by arches
    const ys = joints(0, y1, () => y1 / [2, 4, 5][b.detail]), wide = y => h * lerp(0.011, 0.02, y / y1);
    for (let i = 0; i < 4; i++) {
      const [sx, , sz] = legAt(4, i, 1, 0).map(Math.sign), at = (j, y) => { const w = wide(y), e = rad(y) * c - w; return PS.add([sx * e, y, sz * e], legAt(4, j, w / c, 0)); };
      for (let j = 0; j < 4; j++) { b.sweep(ys.map(y => at(j, y)), leg * 0.72, 4, { mat: skin(y1 * 0.5), up: [1, 0, 0] }); for (let k = 0; k < ys.length - 1; k++) { const e = (k + j) % 2; rod(b, at(j + e, ys[k]), at(j + 1 - e, ys[k + 1]), leg * 0.38, skin(y1 * 0.5)); rod(b, at(j, ys[k + 1]), at(j + 1, ys[k + 1]), leg * 0.4, skin(y1 * 0.5)); } }
      const f = rad(0) * c - wide(0); b.box(h * 0.036, h * 0.016, h * 0.036, { at: [sx * f, h * 0.008, sz * f], mat: 'concrete', bev: h * 0.003 });
      const m = [6, 10, 16][b.detail], v0 = y1 * 0.4, v1 = y1 * 0.93, X = rad(v0) * c - wide(v0) * 2; b.group([0, 0, 0], [0, i * 90, 0], () => { for (const g of [0, 0.09]) b.sweep(Array.from({ length: m + 1 }, (_, k) => { const a = PI * k / m, y = v0 + (v1 - v0 - g * y1) * sin(a); return [cos(a) * (X - g * y1 * 0.2), y, rad(y) * c - leg]; }), leg * (g ? 0.4 : 0.6), 4, { mat: skin(y1 * 0.5), up: [0, 0, 1] }); });
    }
    b.lathe([[rad(y1) * 1.08, y1 - h * 0.007], [rad(y1) * 1.1, y1 - h * 0.005], [rad(y1) * 1.1, y1 + h * 0.005], [rad(y1) * 0.93, y1 + h * 0.005], [rad(y1) * 0.93, y1 - h * 0.007]], 4, { phase: 45, closed: true, mat: 'deck', smooth: 30 });
    // lift shaft, main deck with windows
    const y2 = h * 0.43, w = rad(y2) * c + h * 0.014, H = h * 0.026; b.cyl(h * 0.011, y2, b.seg(12, 8), { at: [0, y2 / 2, 0], mat: 'body', bev: 0 }); b.cyl(h * 0.02, h * 0.016, b.seg(14, 8), { at: [0, h * 0.008, 0], mat: 'concrete', bev: h * 0.002 });
    b.box(w * 2, H, w * 2, { at: [0, y2 + H / 2, 0], mat: 'body', bev: h * 0.002 }); b.box(w * 2.14, h * 0.005, w * 2.14, { at: [0, y2, 0], mat: 'deck', bev: h * 0.001 }); b.box(w * 2.14, h * 0.005, w * 2.14, { at: [0, y2 + H, 0], mat: 'deck', bev: h * 0.001 }); b.box(w * 1.3, h * 0.012, w * 1.3, { at: [0, y2 - h * 0.007, 0], mat: 'steel', bev: 0 });
    for (let i = 0; i < 4; i++) b.group([0, y2 + H * 0.52, 0], [0, i * 90, 0], () => { const m = 5; for (let j = 0; j < m; j++) quad(b, w * 0.3, H * 0.46, { at: [w * 1.72 * ((j + 0.5) / m - 0.5), 0, w + h * 0.0004], mat: 'glass' }); });
    for (let i = 0; i < p.dishes; i++) { const r = h * 0.024 * p.ds * q.range(0.8, 1.1), y = lerp(0.68, 0.52, p.dishes > 1 ? i / (p.dishes - 1) : 0.5) * h; hung(b, y, 90 * (i + 0.5), rad(y), rad(y - r) - rad(y) + leg * 2 + r * 0.2, r, i % 3 === 1); }
    // round deck, ringed drum, ball and spike
    const n = b.seg(18, 10); balcony(b, top + h * 0.004, h * 0.03, n, h * 0.012); b.cyl(h * 0.012, h * 0.1, n, { at: [0, top + h * 0.05, 0], mat: 'white', bev: 0 }); for (let i = 0; i < 4; i++) b.cyl(h * 0.0165, h * 0.0065, n, { at: [0, top + h * (0.03 + i * 0.0125), 0], mat: i % 2 ? 'white' : p.paint ? 'red' : 'steel', bev: h * 0.001 });
    const yb = h * 0.872, rb = h * 0.031; b.group([0, yb, 0], null, () => geodesic(b, rb, 'globe')); for (let i = 0; i < 4; i++) rod(b, legAt(4, i, h * 0.016, top + h * 0.07), legAt(4, i, rb * 0.72, yb - rb * 0.62), h * 0.0014, 'steel'); b.cyl(h * 0.01, h * 0.014, n, { at: [0, yb + rb, 0], mat: 'steel', bev: h * 0.001 });
    b.group([0, yb + rb, 0], null, () => whip(b, h - yb - rb - (p.lights ? h * 0.008 : 0), h * 0.0055, p.paint ? 'red' : 'white')); if (p.lights) { lamp(b, [0, h * 0.991, 0], h * 0.005); for (let i = 0; i < 4; i++) lamp(b, legAt(4, i, w * 1.38, y2 + H + h * 0.002), h * 0.005); }
  },
  tv(b, p, q, skin) {
    const { h } = p, u = h / 20, f = u * p.foot, n = b.seg(26, 14), r0 = f * 1.2, accent = p.paint ? 'red' : 'white', c = (r, y, H, mat, o) => b.cyl(r, H, n, Object.assign({ at: [0, y + H / 2, 0], mat, bev: u * 0.03 }, o));
    // entrance building on a stepped plinth
    c(r0 * 1.6, 0, u * 0.16, 'concrete'); c(r0 * 1.42, u * 0.15, u * 0.17, 'concrete'); c(r0, u * 0.3, u * 1.7, 'body', { smooth: 50 }); c(r0 * 1.09, u * 1.95, u * 0.16, 'deck'); b.group([0, u * 0.32, 0], null, () => { b.box(f * 0.86, u * 1.12, r0 * 0.4, { at: [0, u * 0.56, r0 * 0.86], mat: 'deck', bev: u * 0.03 }); for (const s of [1, -1]) { b.box(f * 0.33, u * 0.92, u * 0.05, { at: [s * f * 0.175, u * 0.47, r0 * 1.06], mat: 'glass', bev: u * 0.01 }); b.box(u * 0.03, u * 0.2, u * 0.04, { at: [s * f * 0.05, u * 0.46, r0 * 1.06 + u * 0.035], mat: 'steel', bev: 0 }); } });
    for (const a of [62, 118, 180, 242, 298]) b.group([0, u * 1.2, 0], [0, a, 0], () => { b.box(f * 0.56, u * 0.7, r0 * 0.3, { at: [0, 0, r0 * 0.87], mat: 'deck', bev: u * 0.02 }); quad(b, f * 0.44, u * 0.56, { at: [0, 0, r0 * 1.02 + u * 0.006], mat: 'glass' }); });
    c(f * 0.5, u * 2.05, u * 0.85, 'body', { bev: 0 }); for (let i = 0; i < 8; i++) { const a = PI * (i + 0.5) / 4; b.cyl(u * 0.05, u * 0.8, 5, { at: [sin(a) * f * 0.8, u * 2.45, cos(a) * f * 0.8], mat: 'steel', bev: 0 }); }
    balcony(b, u * 3, f * 1.1, n, u * 0.36);
    // lower shaft: square blocks with aerial panels
    const blocks = 4, y0 = u * 3.05, bh = u * 4.15 / blocks; b.box(f * 0.62, u * 4.4, f * 0.62, { at: [0, y0 + u * 2.15, 0], mat: 'dark', bev: 0 });
    for (let i = 0; i < blocks; i++) { const y = y0 + bh * (i + 0.5), w = f * (0.56 - i * 0.015); b.box(w * 2, bh * 0.86, w * 2, { at: [0, y, 0], mat: skin(y), bev: u * 0.04 }); for (let a = 0; a < 4; a++) b.group([0, y, 0], [0, a * 90, 0], () => { if ((i + a) % 2) for (const x of [-0.5, 0, 0.5]) b.box(w * 0.3, bh * 0.68, u * 0.09, { at: [x * w * 1.1, 0, w + u * 0.03], mat: 'panel', bev: u * 0.015 }); else for (const e of [1, -1]) { b.box(w * 1.7, bh * 0.07, u * 0.12, { at: [0, e * bh * 0.27, w + u * 0.05], mat: 'steel', bev: 0 }); for (const x of [-0.6, -0.2, 0.2, 0.6]) b.box(w * 0.07, bh * 0.4, u * 0.05, { at: [x * w, e * bh * 0.19, w + u * 0.13], mat: 'steel', bev: 0 }); } }); }
    for (let i = 0; i < p.dishes; i++) { const r = u * 0.42 * p.ds * q.range(0.8, 1.1), y = y0 + bh * (1.5 + floor(i / 4) % 2 * 1.02); hung(b, y, 90 * i + (i > 3 ? 45 : 0), f * (i > 3 ? 0.76 : 0.56), u * 0.18 + max(0, r * 0.95 - f * 0.56), r, i % 3 === 1); }
    // cabins on the two upper decks
    const cab = (y, r, H, R) => { balcony(b, y, r, n, u * 0.4); b.lathe([[R, y], [R, y + H * 0.45, 1], [R * 0.94, y + H * 0.5], [R * 0.6, y + H]], n, { mat: 'body', smooth: 35 }); for (let i = 0; i < 6; i++) b.group([0, y + H * 0.27, 0], [0, i * 60, 0], () => { b.box(R * (i ? 0.44 : 0.4), H * (i ? 0.24 : 0.44), R * 0.3, { at: [0, i ? 0 : -H * 0.03, R * 0.87], mat: i ? 'glass' : 'deck', bev: u * 0.015 }); }); };
    cab(u * 7.45, f * 1.3, u * 1.45, f * 0.68); const y3 = u * 8.85, y4 = u * 11.55, w2 = f * 0.62; c(f * 0.34, y3, y4 - y3, 'body', { bev: 0 }); truss(b, 4, joints(y3, y4, () => u * [1.4, 0.68, 0.5][b.detail]), () => w2, { leg: u * 0.05, bar: u * 0.026, cross: true, sill: true, skin });
    for (let i = 0; i < 3; i++) for (let a = 0; a < 4; a++) b.group([0, lerp(y3, y4, (i + 0.5) / 3), 0], [0, a * 90 + 45, 0], () => { b.box(u * 0.05, u * 0.05, u * 0.24, { at: [0, 0, w2 + u * 0.1], mat: 'steel', bev: 0 }); b.box(u * 0.07, u * 0.62, u * 0.07, { at: [0, 0, w2 + u * 0.22], mat: 'panel', bev: 0 }); });
    cab(u * 11.75, f * 1.05, u * 1.35, f * 0.54);
    // blocks that get smaller, then the needle
    const m = 7, y5 = u * 13.05, bs = u * 3.55 / m; b.cyl(f * 0.24, u * 3.7, b.seg(10, 7), { at: [0, y5 + u * 1.8, 0], mat: 'dark', bev: 0 }); for (let i = 0; i < m; i++) b.cyl(f * lerp(0.47, 0.34, i / (m - 1)), bs * 0.86, 8, { at: [0, y5 + bs * (i + 0.5), 0], phase: 22.5, mat: i % 2 ? 'white' : accent, bev: u * 0.05, smooth: 25 });
    const y6 = y5 + u * 3.55, L = h - y6 - (p.lights ? u * 0.2 : 0); c(f * 0.3, y6 - u * 0.02, u * 0.16, 'steel', { r2: f * 0.2 }); for (let i = 0; i < 3; i++) { c(f * [0.13, 0.1, 0.07][i], y6 + L * i / 3, L / 3, i % 2 ? 'white' : accent, { bev: 0 }); c(f * [0.17, 0.14, 0.1][i], y6 + L * (i + 1) / 3 - u * 0.07, u * 0.07, 'steel', { bev: 0 }); }
    if (p.lights) { lamp(b, [0, h - u * 0.2, 0], u * 0.12); for (const [y, r] of [[7.45, 1.3], [11.75, 1.05]]) for (let i = 0; i < 4; i++) lamp(b, legAt(4, i, r * f * 0.95, u * (y + 0.41)), u * 0.08); }
  },
  cell(b, p, q, skin) {
    const { h } = p, s = h * 0.15, tip = p.top === 'panels' ? h * 0.1 : 0, top = h - (p.top === 'panels' ? s * 0.49 + tip : s * HEAD[p.top]), r0 = h * 0.021, r1 = h * 0.014, rad = y => lerp(r0, r1, y / top), n = b.seg(16, 9), m = 8;
    b.cyl(r0 * 1.7, h * 0.03, n, { at: [0, h * 0.015, 0], mat: 'concrete', bev: h * 0.003 }); for (let i = 0; i < m; i++) { const y0 = top * i / m, y1 = top * (i + 1) / m; b.cyl(rad(y0), y1 - y0, n, { at: [0, (y0 + y1) / 2, 0], r2: rad(y1), mat: skin((y0 + y1) / 2), bev: 0 }); if (i) b.cyl(rad(y0) * 1.16, h * 0.007, n, { at: [0, y0, 0], mat: 'steel', bev: h * 0.001 }); }
    for (let i = 0; i < 3; i++) { const far = legAt(3, i, h * 0.17 * p.foot, h * 0.012), deg = 120 * (i + 0.5); b.sweep([legAt(3, i, 0, top * 0.25), far], r0 * 0.3, b.seg(8, 5), { mat: 'steel' }); b.box(r0 * 1.4, h * 0.012, r0 * 2.4, { at: [far[0], h * 0.006, far[2]], rot: [0, deg, 0], mat: 'concrete', bev: h * 0.002 }); }
    crown(b, p.top, top, r1, s); if (tip) { b.cyl(r1 * 0.8, s * 0.5, n, { at: [0, top + s * 0.25, 0], mat: 'steel', bev: 0 }); b.group([0, top + s * 0.49, 0], null, () => whip(b, tip - (p.lights ? h * 0.009 : 0), h * 0.005)); }
    if (p.ladder) { const k = floor(top * 0.8 / (h * 0.022)); for (let i = 0; i < k; i++) { const y = top * 0.12 + i * h * 0.022, e = i % 2 ? 1 : -1; b.cyl(h * 0.0016, h * 0.016, 4, { at: [e * (rad(y) + h * 0.006), y, 0], rot: [0, 0, 90], mat: 'steel', bev: 0 }); } }
    for (let i = 0; i < p.dishes; i++) { const row = floor(i / 3), r = h * 0.034 * p.ds * q.range(0.85, 1.1), y = top - (p.top === 'panels' ? s * 0.62 : h * 0.01) - h * 0.045 - row * h * 0.095, R = rad(y); hung(b, y, 120 * (i % 3) + row * 60, R, max(r * 0.25, r * 0.62 - R), r, i % 2 === 1); }
    if (p.lights) { if (p.top === 'panels') lamp(b, [0, h * 0.99, 0], h * 0.0055); else if (p.top !== 'whips') lamp(b, [0, p.top === 'ball' ? h - s * 0.1 : top, 0], h * 0.008); }
    if (p.box) cabin(b, h * 0.03, h * 0.1, h * 0.07, [0, h * 0.06, r0 * 0.8]);
  },
  relay(b, p, q) {
    const h = p.mh, r = h * 0.017, n = b.seg(12, 7), x = -h * 0.052, m = p.dishes, top = h * 0.8, room = top * 0.86 / max(1, m), dr = min(h * 0.062 * p.ds, room * 0.47);
    b.box(h * 0.13, h * 0.012, h * 0.1, { at: [x / 2, h * 0.006, 0], mat: 'steel', bev: h * 0.002 }); for (const e of [1, -1]) for (const z of [1, -1]) b.stud(h * 0.006, [x / 2 + e * h * 0.054, h * 0.012, z * h * 0.038], 'y', { mat: 'bolt' });
    b.cyl(r, h * 0.93, n, { at: [0, h * 0.465, 0], mat: 'steel', bev: r * 0.1 }); b.cyl(r * 1.35, h * 0.02, n, { at: [0, h * 0.94, 0], mat: 'deck', bev: r * 0.2 }); b.group([0, h * 0.95, 0], null, () => whip(b, h * 0.05, r * 0.4)); b.cyl(r * 0.55, h * 0.74, n, { at: [x, h * 0.37, 0], mat: 'steel', bev: 0 }); for (const y of [0.1, 0.4, 0.72]) b.box(-x + r, r, r, { at: [x / 2, h * y, 0], mat: 'steel', bev: 0 });
    for (let i = 0; i < m; i++) hung(b, top - room * (i + 0.5), q.sym(14), r * 0.7, dr * 0.35, dr, true);
    for (const s of [1, -1]) b.group([0, h * 0.875, 0], [0, s * 62, 0], () => { b.box(r, r, h * 0.05, { at: [0, 0, h * 0.03], mat: 'steel', bev: 0 }); PS.sheet(b, 2 + b.detail * 2, 1, (u, v, e) => { const g = u * 2 - 1; return [(v - 0.5) * h * 0.065, g * h * 0.052, h * 0.054 + g * g * h * 0.022 + e * h * 0.0025]; }, { mat: 'dish' }); });
    const P = [[r * 0.9, h * 0.8, -r * 0.7], [r * 0.9, h * 0.2, -r * 0.7], [r * 1.2, h * 0.012, -r * 0.9]]; b.sweep(P, r * 0.25, 4, { mat: 'wire', up: [1, 0, 0] });
  },
  mast(b, p, q) {
    const h = p.mh, s = h * 0.16, top = h - s * HEAD[p.top], r = h * 0.011; tripod(b, h, r, h * 0.42, h * 0.24 * p.foot); b.cyl(r, top, b.seg(12, 7), { at: [0, top / 2, 0], mat: 'steel', bev: r * 0.1 }); crown(b, p.top, top, r, s);
    const y0 = h * 0.47, y1 = top - (p.top === 'panels' ? s * 0.62 : h * 0.02), room = (y1 - y0) / max(1, p.dishes); for (let i = 0; i < p.dishes; i++) { const d = min(h * 0.055 * p.ds * q.range(0.85, 1.1), max(room * 0.47, h * 0.025)); hung(b, y1 - room * (i + 0.5), [0, 130, 235][i % 3] + q.sym(12), r * 0.7, d * 0.3, d, i % 2 === 1); }
    if (p.box) cabin(b, h * 0.05, h * 0.17, h * 0.09, [0, h * 0.13, r * 0.7]);
  },
  aerial(b, p, q) {
    const h = p.mh, r = h * 0.0085, L = clamp(h * 0.42, 0.5, 4), t = L * 0.006, side = b.seg(6, 4), gap = min(h * 0.17, h * 0.5 / p.arms); tripod(b, h, r, h * 0.36, h * 0.17 * p.foot); b.cyl(r, h, b.seg(10, 6), { at: [0, h / 2, 0], mat: 'steel', bev: r * 0.1 }); ball(b, r * 1.2, { at: [0, h, 0], from: 0, mat: 'dark' });
    const bar = (x, y, l, k) => b.cyl(t * (k || 0.8), l, side, { at: [x, y, 0], rot: [90, 0, 0], mat: 'rods', bev: 0 }), dipole = (x, l) => b.sweep([[x, 0, -l / 2], [x, 0, l / 2], [x, L * 0.03, l / 2], [x, L * 0.03, -l / 2]], t * 0.8, side, { mat: 'rods', closed: true, up: [1, 0, 0] });
    for (let i = 0; i < p.arms; i++) b.group([0, h * 0.965 - i * gap, 0], [0, i ? q.sym(16) + (i % 2 ? 24 : -14) : 0, 0], () => {
      const kind = i % 3, n = p.rods, x0 = -L * 0.42, x1 = L * 0.58, at = k => lerp(x0 + L * 0.03, x1 - L * 0.02, k / (n - 1)); b.box(r * 3.4, r * 3.4, r * 3.4, { mat: 'dark', bev: r * 0.4 });
      b.group([0, 0, r + t * 1.3], null, () => {
        b.box(L, t * 2.4, t * 2.4, { at: [(x0 + x1) / 2, 0, 0], mat: 'rods', bev: 0 });
        if (kind === 0) for (let k = 0; k < n; k++) if (k === 1) dipole(at(k), L * 0.46); else bar(at(k), 0, L * lerp(0.56, 0.2, k / (n - 1))); // rods that get shorter
        if (kind === 1) { // mesh reflector and crossed rods
          for (let k = 0; k < n; k++) { const x = at(k); if (k === 1) dipole(x, L * 0.3); else for (const e of [1, -1]) b.cyl(t * 0.7, L * 0.17, side, { at: [x, 0, 0], rot: [e * 45, 0, 0], mat: 'rods', bev: 0 }); }
          for (const e of [1, -1]) b.group([x0, e * L * 0.012, 0], [0, 0, e > 0 ? 28 : -28], () => { const H = L * 0.2, m = [3, 5, 8][b.detail]; for (const z of [-1, 0, 1]) b.box(t, H, t, { at: [0, e * H / 2, z * L * 0.16], mat: 'rods', bev: 0 }); for (let k = 0; k <= m; k++) b.box(t * 0.8, t * 0.8, L * 0.34, { at: [0, e * H * k / m, 0], mat: 'rods', bev: 0 }); });
        }
        if (kind === 2) for (let k = 0; k < n; k++) if (k < 2) bar(at(k), 0, L * 0.4); else b.ring(L * 0.055, t * 0.7, b.seg(12, 7), 4, { at: [at(k), L * 0.055, 0], rot: [0, 0, 90], mat: 'rods' }); // loops
        b.box(L * 0.05, L * 0.03, L * 0.04, { at: [at(1), -L * 0.018, 0], mat: 'dark', bev: L * 0.004 }); b.sweep([[at(1), -L * 0.03, 0], [at(1) * 0.55, -L * 0.13, -r * 0.5], [r * 0.5, -L * 0.17, -r - t * 1.3]], t * 0.6, 4, { mat: 'wire', up: [0, 0, 1] });
      });
    });
    if (p.box) cabin(b, h * 0.06, h * 0.15, h * 0.075, [0, h * 0.13, r * 0.7]);
  },
  dish(b, p) {
    const r = p.size / 2, e = p.tilt * PI / 180, n = b.seg(18, 10), z0 = r * 0.2, low = p.feed === 'arm' ? 1.13 : 1, y0 = STAND[p.stand](b, r, n);
    // the neck is long enough to hold the rim clear of the stand at this elevation
    const neck = max(r * 0.42, r * low * cos(e) - (z0 + r * DEEP) * sin(e) + r * 0.07), y = y0 + neck;
    b.moving('Turntable', [0, y0, 0], [0, p.yaw, 0], () => {
      const H = neck - r * 0.27; b.cyl(r * 0.2, r * 0.07, n, { at: [0, r * 0.035, 0], mat: 'steel', bev: r * 0.01 }); if (b.detail) for (let i = 0; i < 8; i++) { const a = PI * (i + 0.5) / 4; b.stud(r * 0.017, [sin(a) * r * 0.165, r * 0.07, cos(a) * r * 0.165], 'y', { mat: 'bolt' }); }
      b.cyl(r * 0.125, H, n, { at: [0, H / 2, 0], mat: 'body', bev: 0 }); b.box(r * 0.46, r * 0.07, r * 0.2, { at: [0, H, 0], mat: 'body', bev: r * 0.012 });
      for (const s of [1, -1]) { b.extrude([[-r * 0.1, -r * 0.29], [r * 0.1, -r * 0.29], [r * 0.085, 0], [r * 0.055, r * 0.065], [-r * 0.055, r * 0.065], [-r * 0.085, 0]], r * 0.05, { at: [s * r * 0.2, neck, 0], rot: [0, -90, 0], mat: 'body', bev: r * 0.008 }); b.cyl(r * 0.05, r * 0.045, b.seg(12, 7), { at: [s * r * 0.24, neck, 0], rot: [0, 0, 90], mat: 'bolt', bev: r * 0.008 }); }
      b.box(r * 0.13, r * 0.2, r * 0.13, { at: [r * 0.13, H * 0.5, 0], mat: 'deck', bev: r * 0.015 });
    });
    b.moving('Dish', [0, y, 0], [-p.tilt, p.yaw, 0], () => { b.cyl(r * 0.045, r * 0.4, b.seg(10, 7), { rot: [0, 0, 90], mat: 'bolt', bev: 0 }); b.box(r * 0.3, r * 0.17, r * 0.2, { mat: 'steel', bev: r * 0.02 }); b.cyl(r * 0.11, z0 - r * 0.06, n, { at: [0, 0, z0 / 2 + r * 0.04], rot: [90, 0, 0], mat: 'steel', bev: 0 }); b.group([0, 0, z0], null, () => bowl(b, r, { ribs: 8, feed: p.feed })); });
  }
};
/* Ladder in the middle of a mast. */
const climb = (b, y0, y1, w, h) => { const t = h * 0.0016, n = floor((y1 - y0) / (h * [0.036, 0.022, 0.016][b.detail])); for (const s of [1, -1]) b.box(t * 2, y1 - y0, t * 2, { at: [s * w, (y0 + y1) / 2, 0], mat: 'steel', bev: 0 }); for (let i = 1; i < n; i++) b.box(w * 2, t * 1.3, t * 1.3, { at: [0, lerp(y0, y1, i / n), 0], mat: 'steel', bev: 0 }); };
/* Three stays that hold a pole of radius r at height y. */
const tripod = (b, h, r, y, reach) => {
  b.cyl(r * 1.8, r * 3, b.seg(12, 7), { at: [0, y, 0], mat: 'dark', bev: r * 0.3 }); b.cyl(r * 2.6, r * 1.2, b.seg(12, 7), { at: [0, r * 0.6, 0], mat: 'steel', bev: r * 0.2 });
  for (let i = 0; i < 3; i++) { const f = legAt(3, i, reach, r * 0.9), k = 0.3, a = legAt(3, i, r * 1.2, y); b.sweep([a, f], r * 0.55, b.seg(7, 5), { mat: 'steel' }); rod(b, [0, y * k, 0], PS.add(PS.mul(f, 1 - k), PS.mul(a, k)), r * 0.38, 'steel'); b.cyl(r * 2, r * 0.9, b.seg(10, 6), { at: [f[0], r * 0.45, f[2]], mat: 'dark', bev: r * 0.15 }); }
};
/* Stands of a satellite dish of radius r. Each returns the height where the turntable sits. */
const STAND = {
  legs(b, r, n) {
    const y = r * 0.34; b.cyl(r * 0.27, r * 0.14, 8, { at: [0, y - r * 0.02, 0], phase: 22.5, mat: 'body', bev: r * 0.02, smooth: 25 }); b.cyl(r * 0.2, r * 0.05, n, { at: [0, y + r * 0.06, 0], mat: 'deck', bev: r * 0.01 });
    for (let i = 0; i < 4; i++) b.group([0, 0, 0], [0, i * 90 + 45, 0], () => { const z = r * 0.92; b.sweep([[0, y - r * 0.02, r * 0.15], [0, y - r * 0.03, r * 0.4], [0, r * 0.13, z]], r * 0.05, 4, { mat: 'steel', up: [0, 1, 0] }); rod(b, [0, y - r * 0.09, r * 0.2], [0, r * 0.19, z * 0.68], r * 0.025, 'steel'); b.box(r * 0.13, r * 0.09, r * 0.13, { at: [0, r * 0.14, z], mat: 'body', bev: r * 0.015 }); b.cyl(r * 0.03, r * 0.24, b.seg(8, 6), { at: [0, r * 0.14, z], mat: 'bolt', bev: 0 }); b.cyl(r * 0.13, r * 0.035, b.seg(14, 8), { at: [0, r * 0.0175, z], mat: 'dark', bev: r * 0.008 }); b.cyl(r * 0.055, r * 0.02, 6, { at: [0, r * 0.265, z], mat: 'feed', bev: 0, smooth: 25 }); });
    return y + r * 0.085;
  },
  post(b, r, n) {
    const y = r * 0.5; b.box(r * 0.72, r * 0.06, r * 0.72, { at: [0, r * 0.03, 0], mat: 'concrete', bev: r * 0.012 }); b.box(r * 0.46, r * 0.03, r * 0.46, { at: [0, r * 0.075, 0], mat: 'steel', bev: r * 0.006 }); b.cyl(r * 0.1, y - r * 0.08, n, { at: [0, (y + r * 0.08) / 2, 0], mat: 'steel', bev: 0 }); b.cyl(r * 0.17, r * 0.04, n, { at: [0, y - r * 0.02, 0], mat: 'steel', bev: r * 0.008 });
    for (let i = 0; i < 4; i++) b.group([0, 0, 0], [0, i * 90, 0], () => { b.extrude([[r * 0.09, r * 0.09], [r * 0.21, r * 0.09], [r * 0.09, r * 0.3]], r * 0.02, { mat: 'steel', bev: 0 }); b.stud(r * 0.022, [r * 0.18, r * 0.09, r * 0.18], 'y', { mat: 'bolt' }); });
    return y;
  },
  round(b, r, n) {
    const y = r * 0.56, m = b.seg(28, 16); b.cyl(r * 0.66, r * 0.1, m, { at: [0, r * 0.05, 0], mat: 'concrete', bev: r * 0.02 }); b.cyl(r * 0.52, r * 0.06, m, { at: [0, r * 0.13, 0], mat: 'body', bev: r * 0.015 }); b.ring(r * 0.36, r * 0.022, m, 5, { at: [0, r * 0.32, 0], mat: 'steel' });
    for (let i = 0; i < 8; i++) { const a = PI * i / 4; b.sweep([[sin(a) * r * 0.45, r * 0.15, cos(a) * r * 0.45], [sin(a) * r * 0.36, r * 0.32, cos(a) * r * 0.36], [sin(a) * r * 0.14, y - r * 0.05, cos(a) * r * 0.14]], r * 0.028, 4, { mat: 'steel', up: [cos(a), 0, -sin(a)] }); b.stud(r * 0.024, [sin(a + PI / 8) * r * 0.59, r * 0.1, cos(a + PI / 8) * r * 0.59], 'y', { mat: 'bolt' }); }
    b.cyl(r * 0.07, y - r * 0.15, n, { at: [0, (y + r * 0.13) / 2, 0], mat: 'dark', bev: 0 }); b.cyl(r * 0.22, r * 0.07, n, { at: [0, y - r * 0.035, 0], mat: 'body', bev: r * 0.012 }); return y;
  },
  cabinet(b, r, n) {
    const w = r * 1.12, z = r * 0.44, H = r * 0.8, y0 = r * 0.08, k = 0.34, P = [[-z, y0], [z, y0], [z, H * 0.62], [z * k, H], [-z, H]]; b.box(w * 1.2, y0, z * 2.4, { at: [0, y0 / 2, 0], mat: 'concrete', bev: r * 0.02 }); for (const x of [1, -1]) for (const s of [1, -1]) b.stud(r * 0.035, [x * w * 0.55, y0, s * z * 1.1], 'y', { mat: 'bolt', always: true });
    b.extrude(P, w, { rot: [0, -90, 0], mat: 'body', bev: r * 0.025, smooth: 30 });
    for (const s of [1, -1]) b.group([s * w * 0.235, H * 0.36, z], null, () => { const dw = w * 0.4, dh = H * 0.42; b.box(dw, dh, r * 0.03, { mat: 'deck', bev: r * 0.01 }); b.box(r * 0.025, r * 0.1, r * 0.04, { at: [-s * dw * 0.38, 0, r * 0.02], mat: 'bolt', bev: 0 }); for (let i = 0; i < 4; i++) quad(b, dw * 0.45, r * 0.014, { at: [s * dw * 0.12, dh * 0.3 - i * r * 0.032, r * 0.0175], mat: 'dark' }); });
    const dy = H * 0.38, dz = z * (1 - k), L = hypot(dy, dz); b.group([0, H * 0.81, z * (1 + k) / 2], [-Math.atan2(dz, dy) * 180 / PI, 0, 0], () => { b.box(w * 0.84, L * 0.76, r * 0.02, { mat: 'dark', bev: r * 0.006 }); quad(b, w * 0.26, L * 0.54, { at: [-w * 0.25, 0, r * 0.0125], mat: 'glass' }); const m = b.detail ? 6 : 3; for (let i = 0; i < m; i++) for (let j = 0; j < 3; j++) b.box(w * 0.3 / m, L * 0.12, r * 0.02, { at: [w * (-0.02 + 0.4 * (i + 0.5) / m), L * (0.2 - j * 0.2), r * 0.016], mat: (i + j * 2) % 5 === 0 ? 'light' : (i + j) % 3 ? 'panel' : 'feed', bev: 0 }); });
    b.cyl(r * 0.26, r * 0.05, n, { at: [0, H + r * 0.02, -z * 0.2], mat: 'steel', bev: r * 0.01 }); return H + r * 0.044;
  },
  bunker(b, r, n) {
    const R0 = r * 1.02, R1 = r * 0.46, H = r * 0.95, c = cos(PI / 8), y0 = r * 0.06, slope = Math.atan2((R0 - R1) * c, H) * 180 / PI, L = hypot((R0 - R1) * c, H), mid = (R0 + R1) / 2 * c; b.cyl(R0 * 1.1, y0, 8, { at: [0, y0 / 2, 0], phase: 22.5, mat: 'concrete', bev: r * 0.012, smooth: 25 }); b.cyl(R0, H, 8, { at: [0, y0 + H / 2, 0], phase: 22.5, r2: R1, mat: 'body', bev: r * 0.02, smooth: 20 }); b.cyl(R1 * 1.05, r * 0.05, 8, { at: [0, y0 + H + r * 0.01, 0], phase: 22.5, mat: 'deck', bev: r * 0.01, smooth: 25 });
    const half = v => lerp(R0, R1, v) * sin(PI / 8); // half width of a side at v, from 0 at the ground to 1 at the top
    for (let i = 0; i < 8; i++) b.group([sin(PI * i / 4) * mid, y0 + H / 2, cos(PI * i / 4) * mid], [-slope, i * 45, 0], () => {
      if (i % 2) { b.ring(r * 0.13, r * 0.022, b.seg(18, 9), 5, { at: [0, -L * 0.04, 0], rot: [90, 0, 0], mat: 'steel' }); b.decal(circle(r * 0.125, b.seg(18, 9)), { at: [0, -L * 0.04, r * 0.003], mat: 'glass' }); return; }
      const a = 0.1, z = 0.86, A = half(a) * 0.8, B = half(z) * 0.72, ya = (a - 0.5) * L, yz = (z - 0.5) * L; b.extrude([[-A, ya], [A, ya], [B, yz], [-B, yz]], r * 0.05, { at: [0, 0, r * 0.012], mat: 'deck', bev: r * 0.01 });
      for (let j = 0; j < 4; j++) for (const s of [1, -1]) { const v = (j + 0.3) / 3.6; b.stud(r * 0.016, [s * (lerp(A, B, v) - r * 0.035), lerp(ya, yz, v), r * 0.037], 'z', { mat: 'bolt' }); }
      b.box(r * 0.16, r * 0.025, r * 0.03, { at: [0, L * 0.12, r * 0.055], mat: 'steel', bev: 0 }); if (i % 4 === 0) for (let j = 0; j < 4; j++) quad(b, r * 0.2, r * 0.018, { at: [0, -L * 0.1 - j * r * 0.04, r * 0.0385], mat: 'dark' });
    });
    for (let i = 0; i < 4; i++) b.group([0, 0, 0], [0, i * 90, 0], () => { const z = R0 * c; b.box(half(0) * 1.5, y0 * 2.2, r * 0.22, { at: [0, y0 * 1.1, z + r * 0.05], mat: 'concrete', bev: r * 0.012 }); }); return y0 + H + r * 0.034;
  }
};
{
  const tall = p => ['lattice', 'guyed', 'broadcast', 'tv', 'cell'].includes(p.type), on = (c, ...l) => Object.assign(c, { when: p => l.includes(p.type) }), dishes = p => tall(p) || p.type === 'relay' || p.type === 'mast';
  prop({
    id: 'antenna', name: 'Antenna', cat: 'Industrial', style: { wonk: 0, wear: 0, grad: 0.35, edge: 0.35 },
    params: [S('type', 'Type', { lattice: 'Lattice tower', guyed: 'Guyed mast', broadcast: 'Broadcast tower', tv: 'TV tower', cell: 'Cell pole', relay: 'Relay pole', mast: 'Tripod mast', aerial: 'TV aerial', dish: 'Satellite dish' }, 'lattice'),
      Object.assign(R('h', 'Height', 6, 80, 0.5, 16, 'm'), { when: tall }), on(R('mh', 'Height', 1, 12, 0.1, 4, 'm'), 'relay', 'mast', 'aerial'), on(R('size', 'Dish diameter', 0.5, 12, 0.1, 2.4, 'm'), 'dish'),
      Object.assign(R('foot', 'Base width', 0.6, 1.6, 0.05, 1, '×'), { when: p => p.type !== 'dish' && p.type !== 'relay' }), on(S('sides', 'Mast section', { 4: 'Square', 3: 'Triangle' }, '4'), 'lattice', 'guyed'), on(S('top', 'Top', { panels: 'Cell panels', whips: 'Rod aerials', ball: 'Wire ball', none: 'None' }, 'panels'), 'lattice', 'guyed', 'cell', 'mast'),
      Object.assign(R('dishes', 'Dishes', 0, 8, 1, 4), { when: dishes }), Object.assign(R('ds', 'Dish size', 0.5, 1.6, 0.05, 1, '×'), { when: p => dishes(p) && p.dishes > 0 }), on(R('guys', 'Wires per side', 1, 4, 1, 2), 'guyed'), on(R('arms', 'Aerials', 1, 3, 1, 3), 'aerial'), on(R('rods', 'Rods per aerial', 4, 20, 1, 11), 'aerial'),
      on(S('stand', 'Stand', { legs: 'Four legs', post: 'Post', round: 'Round base', cabinet: 'Control cabinet', bunker: 'Bunker' }, 'legs'), 'dish'), on(S('feed', 'Receiver', { center: 'In the center', arm: 'On an arm' }, 'center'), 'dish'), on(R('tilt', 'Dish elevation', 0, 90, 1, 40, '°'), 'dish'), on(R('yaw', 'Dish turn', -180, 180, 5, 0, '°'), 'dish'),
      on(T('ladder', 'Ladder', true), 'lattice', 'guyed', 'cell'), on(T('box', 'Equipment box', true), 'lattice', 'guyed', 'cell', 'mast', 'aerial'), Object.assign(T('paint', 'Red and white paint', true), { when: tall }), Object.assign(T('lights', 'Warning lights', true), { when: tall })],
    colors: { red: ['Red paint', '#d8402f', 0.5, 0.1], white: ['White paint', '#f0f0ea', 0.5, 0.1], steel: ['Steel', '#8d9aa2', 0.45, 0.6], dish: ['Dishes', '#f3f3ee', 0.45, 0.1], back: ['Dish backs', '#c2cacd', 0.45, 0.3], seam: ['Dish seams', '#a3adb1', 0.6, 0.2], feed: ['Receivers and signs', '#f0b52e', 0.5, 0.1], panel: ['Cell panels', '#e4e8e6', 0.5], rods: ['Aerial rods', '#c9d0d3', 0.35, 0.8], globe: ['Ball', '#f0b52e', 0.45, 0.2], body: ['Cabinets and walls', '#b9c2b4', 0.6, 0.1], deck: ['Decks and doors', '#54748a', 0.55, 0.2], concrete: ['Concrete', '#aaa79d', 0.95], glass: ['Windows', '#1f3d4d', 0.2, 0.1], dark: ['Dark parts', '#2b3136', 0.8], bolt: ['Bolts', '#c5ccd0', 0.3, 0.8], wire: ['Wires and cables', '#3c454b', 0.7, 0.2], light: ['Lights', '#ff4636', 0.3, 0, 1.4] },
    make(b, p) { ANTENNA[p.type](b, p, b.fork(), y => (!p.paint ? 'steel' : floor(clamp(y / p.h, 0, 0.999) * BANDS) % 2 ? 'white' : 'red')); PS.drop(b); }
  });
}

/* ---------- solar panel ---------- */
/* One solar module of w x h, centered, facing +z. n: cells across. Cells and the lines between them are tiles of one flat
 * surface, so they do not flicker from far away or when the prop is bent.
 * Neighbours share every corner, so no pinholes open between them. */
const MODULE = 0.04;
const solarModule = (b, q, w, h, n) => {
  const t = MODULE, f = min(0.03, w * 0.05), W = w - f * 2, H = h - f * 2, nx = b.detail ? n : max(2, round(n / 2)), s = W / nx, ny = max(1, round(H / s)), sy = H / ny, g = min(s, sy) * 0.05, V = [], F = [];
  for (const e of [1, -1]) { b.box(w, f, t, { at: [0, e * (h - f) / 2, 0], mat: 'frame', bev: 0.003 }); b.box(f, H, t, { at: [e * (w - f) / 2, 0, 0], mat: 'frame', bev: 0 }); }
  const tile = (m, P) => { F.push({ v: P.map((_, i) => V.length + i), s: m }); for (const v of P) V.push([v[0], v[1], t * 0.28]); }, rect = (m, x0, y0, x1, y1) => tile(m, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  // edges of line i on both sides, then the corner points of a cell along x and y
  const line = (i, st, L) => [max(-L / 2, i * st - L / 2 - g), min(L / 2, i * st - L / 2 + g)], a = s / 2 - g, c = sy / 2 - g, k = min(a, c) * 0.24, u = a * 0.4, v = a * 0.035, fine = b.detail > 1;
  const spans = (i, st, L, mid) => { const m = (i + 0.5) * st - L / 2; return [line(i, st, L)[1], ...(fine ? mid.map(q => m + q) : []), line(i + 1, st, L)[0]]; }, xs = Array.from({ length: nx }, (_, i) => spans(i, s, W, [k - a, -u - v, v - u, u - v, u + v, a - k])), ys = Array.from({ length: ny }, (_, j) => spans(j, sy, H, [k - c, c - k]));
  const each = (P, fn) => { for (let i = 1; i < P.length; i++) fn(P[i - 1], P[i]); };
  for (let i = 0; i <= nx; i++) { const [x0, x1] = line(i, s, W); for (let j = 0; j <= ny; j++) rect('grid', x0, line(j, sy, H)[0], x1, line(j, sy, H)[1]); for (const Y of ys) each(Y, (y0, y1) => rect('grid', x0, y0, x1, y1)); }
  for (const X of xs) {
    for (let j = 0; j <= ny; j++) { const [y0, y1] = line(j, sy, H); each(X, (x0, x1) => rect('grid', x0, y0, x1, y1)); }
    for (const Y of ys) {
      const m = q.chance(0.33) ? 'cell2' : 'cell'; if (!fine) { rect(m, X[0], Y[0], X[1], Y[1]); continue; }
      const [x0, x1, x2, x3, x4, x5, x6, x7] = X, [y0, y1, y2, y3] = Y; // cut corners and two thin contact lines
      rect(m, x3, y0, x4, y3); rect('grid', x2, y0, x3, y3); rect('grid', x4, y0, x5, y3); tile(m, [[x5, y0], [x6, y0], [x7, y1], [x7, y2], [x6, y3], [x5, y3]]); tile(m, [[x2, y3], [x1, y3], [x0, y2], [x0, y1], [x1, y0], [x2, y0]]);
      tile('grid', [[x6, y0], [x7, y0], [x7, y1]]); tile('grid', [[x7, y2], [x7, y3], [x6, y3]]); tile('grid', [[x1, y3], [x0, y3], [x0, y2]]); tile('grid', [[x0, y1], [x0, y0], [x1, y0]]);
    }
  }
  b.push(V, F, { over: true, mat: 'cell' }); quad(b, W, H, { at: [0, 0, -t * 0.3], rot: [0, 180, 0], mat: 'back' });
  b.box(min(0.14, w * 0.2), min(0.1, h * 0.12), 0.034, { at: [0, h * 0.4, -t * 0.3 - 0.016], mat: 'dark', bev: 0.004 });
};
/* Modules side by side with rails behind them, centered, facing +z. Returns the depth behind the middle of the modules. */
const RAIL = 0.045, solarField = (b, p) => {
  const { cols, rows, w, h } = p, gap = 0.02, W = cols * w + (cols - 1) * gap;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) b.group([(i - (cols - 1) / 2) * (w + gap), (j - (rows - 1) / 2) * (h + gap), 0], null, () => solarModule(b, b.fork(), w, h, p.cells));
  for (let j = 0; j < rows; j++) for (const e of [1, -1]) b.box(W * 0.98, RAIL, RAIL, { at: [0, (j - (rows - 1) / 2) * (h + gap) + e * h * 0.25, -MODULE / 2 - RAIL / 2], mat: 'steel', bev: 0.004 });
  return MODULE / 2 + RAIL;
};
prop({
  id: 'solar', name: 'Solar panel', cat: 'Industrial', style: { wonk: 0, wear: 0, grad: 0.3, edge: 0.4 },
  params: [S('mount', 'Mounting', { post: 'Post', rack: 'Ground rack', roof: 'Flat roof frame' }, 'post'), R('cols', 'Panels across', 1, 8, 1, 2), R('rows', 'Panels up', 1, 4, 1, 1), R('w', 'Panel width', 0.4, 1.4, 0.05, 1, 'm'), R('h', 'Panel length', 0.4, 2.4, 0.05, 1.6, 'm'), R('cells', 'Cells across', 2, 8, 1, 5), R('tilt', 'Tilt', 0, 85, 1, 40, '°'),
    Object.assign(R('yaw', 'Turn', -180, 180, 5, 0, '°'), { when: p => p.mount === 'post' }), Object.assign(R('post', 'Post height', 0.4, 5, 0.05, 1.4, 'm'), { when: p => p.mount === 'post' }), Object.assign(R('lift', 'Height off the ground', 0.1, 2, 0.05, 0.4, 'm'), { when: p => p.mount === 'rack' }), Object.assign(R('lines', 'Lines', 1, 4, 1, 1), { when: p => p.mount !== 'post' }), T('box', 'Battery box', true)],
  colors: { cell: ['Cells', '#1d4c93', 0.22, 0.15], cell2: ['Lighter cells', '#2660ad', 0.22, 0.15], grid: ['Lines between cells', '#b9cbdb', 0.4, 0.2], frame: ['Panel frames', '#d3d9dc', 0.35, 0.7], back: ['Panel backs', '#eceee9', 0.7], steel: ['Stand', '#7f8c94', 0.45, 0.6], concrete: ['Concrete', '#aaa79d', 0.95], body: ['Battery box', '#b9c2b4', 0.6, 0.1], deck: ['Box roof', '#54748a', 0.55, 0.2], feed: ['Warning sign', '#f0b52e', 0.6], dark: ['Dark parts', '#2b3136', 0.8], bolt: ['Bolts', '#c5ccd0', 0.3, 0.8], wire: ['Cables', '#3c454b', 0.7, 0.2] },
  make(b, p) {
    const { cols, rows, tilt } = p, W = cols * p.w + (cols - 1) * 0.02, H = rows * p.h + (rows - 1) * 0.02, a = tilt * PI / 180, st = sin(a), ct = cos(a), n = b.seg(14, 8), size = clamp(sqrt(W * H) * 0.32, 0.26, 0.6); // height of the battery box
    if (p.mount === 'post') {
      // the post is never so short that the panels touch the ground
      const k = clamp(sqrt(W * H) / 1.8, 0.45, 4), r = 0.05 * k, d = MODULE / 2 + RAIL + 0.12 * k, y = max(p.post, H / 2 * st + 0.15 - d * ct, 0.42 * k), foot = clamp(max(W, H) * 0.36, 0.3, 3.5), y0 = 0.1 * k;
      for (let i = 0; i < 4; i++) b.group([0, 0, 0], [0, 45 + i * 90, 0], () => {
        b.extrude([[r * 0.7, 0], [foot, 0], [foot, y0 * 0.4], [r * 0.9, y0 * 1.3], [r * 0.7, y0 * 1.3]], r * 1.5, { rot: [0, -90, 0], mat: 'steel', bev: r * 0.12 }); b.box(r * 2.4, y0 * 0.24, r * 2.6, { at: [0, y0 * 0.12, foot - r * 0.6], mat: 'dark', bev: r * 0.1 }); b.stud(r * 0.36, [0, y0 * 0.46, foot - r * 1.1], 'y', { mat: 'bolt' });
      });
      b.cyl(r * 1.9, y0 * 1.9, n, { at: [0, y0 * 0.95, 0], mat: 'steel', bev: r * 0.2 }); b.cyl(r, y - 0.2 * k, n, { at: [0, (y - 0.2 * k) / 2, 0], mat: 'steel', bev: 0 }); b.cyl(r * 1.3, r * 0.7, n, { at: [0, y - 0.24 * k, 0], mat: 'dark', bev: r * 0.12 });
      b.moving('Head', [0, y, 0], [0, p.yaw, 0], () => { b.box(0.21 * k, 0.05 * k, 0.12 * k, { at: [0, -0.18 * k, 0], mat: 'steel', bev: 0.008 * k }); for (const s of [1, -1]) { b.box(0.024 * k, 0.24 * k, 0.1 * k, { at: [s * 0.093 * k, -0.075 * k, 0], mat: 'steel', bev: 0.006 * k }); b.cyl(0.026 * k, 0.026 * k, b.seg(10, 6), { at: [s * 0.115 * k, 0, 0], rot: [0, 0, 90], mat: 'bolt', bev: 0.004 * k }); } });
      b.moving('Panel', [0, y, 0], [tilt - 90, p.yaw, 0], () => {
        b.cyl(0.02 * k, 0.21 * k, b.seg(9, 6), { rot: [0, 0, 90], mat: 'bolt', bev: 0 }); b.box(0.13 * k, 0.09 * k, 0.15 * k, { at: [0, 0, 0.03 * k], mat: 'dark', bev: 0.01 * k }); b.box(min(W * 0.5, 0.6 * k), 0.06 * k, 0.04 * k, { at: [0, 0, 0.1 * k], mat: 'steel', bev: 0.006 * k });
        for (const s of [1, -1]) b.box(0.05 * k, H * 0.86, 0.03 * k, { at: [s * min(W * 0.22, 0.27 * k), 0, 0.105 * k], mat: 'steel', bev: 0.005 * k }); b.group([0, 0, d], null, () => solarField(b, p));
      });
      if (p.box) cabin(b, 0, -(foot * 0.55 + size * 0.84), size, [0, max(y0 * 2.4, size * 0.64), -r * 0.8]);
    } else {
      const roof = p.mount === 'roof', low = roof ? 0.2 : p.lift, back = MODULE / 2 + RAIL, yc = low + H / 2 * st + back * ct, t = 0.05, zr = -back - t / 2, pitch = H * ct + H * st * 0.9 + 0.7, m = W < 0.7 ? 1 : round(W / 2.2) + 1, hold = y => [y * st + zr * ct + yc, -y * ct + zr * st]; // height and z of a point on the sloping beam
      for (let l = 0; l < p.lines; l++) b.group([0, 0, ((p.lines - 1) / 2 - l) * pitch], null, () => {
        b.group([0, yc, 0], [tilt - 90, 0, 0], () => solarField(b, p));
        for (let i = 0; i < m; i++) b.group([lerp(-W / 2, W / 2, (i + 0.35) / (m - 0.3)), 0, 0], null, () => {
          const e = H * 0.36, [y1, z1] = hold(-e), [y2, z2] = hold(e), base = roof ? 0.05 : 0; b.group([0, yc, 0], [tilt - 90, 0, 0], () => b.box(t, H * 0.92, t, { at: [0, 0, zr], mat: 'steel', bev: 0.005 }));
          for (const [y, z] of [[y1, z1], [y2, z2]]) { if (y - base > 0.02) b.box(t * 0.9, y - base, t * 0.9, { at: [0, (y + base) / 2, z], mat: 'steel', bev: 0.004 }); if (!roof) { b.box(0.2, 0.12, 0.2, { at: [0, 0.06, z], mat: 'concrete', bev: 0.012 }); b.box(0.12, 0.012, 0.12, { at: [0, 0.126, z], mat: 'steel', bev: 0 }); } }
          if (roof) { b.box(t, base, z1 - z2 + 0.54, { at: [0, base / 2, (z1 + z2) / 2], mat: 'steel', bev: 0.005 }); for (const z of [z1 + 0.16, z2 - 0.16]) b.box(0.4, 0.09, 0.19, { at: [0, base + 0.045, z], mat: 'concrete', bev: 0.012 }); }
          if (y2 - y1 > 0.35) { const [y3, z3] = hold(e * 0.05); rod(b, [0, lerp(base, y2, 0.25), z2], [0, y3, z3], t * 0.42, 'steel'); }
        });
        if (p.box && !l) { const [y, z] = hold(H * 0.36); cabin(b, W / 2 + size * 0.85, z + size / 2, size, [lerp(-W / 2, W / 2, (m - 0.65) / (m - 0.3)), min(y * 0.6, 0.5), z]); }
      });
    }
    PS.drop(b);
  }
});

/* ---------- air conditioner ---------- */
/* Hollow front of a cabinet, w x h x d, its face at z = 0. cells: [x0, y0, x1, y1, r] rectangles that tile the face; r > 0 cuts a round
 * fan opening into the middle of one. The box behind it closes the openings. */
const fanFace = (b, w, h, d, cells) => {
  const V = [], F = [], v = max(0.0005, b.bev(min(w, h) * 0.018)), X = w / 2, Y = h / 2, put = (P, z) => P.map(q => (V.push([q[0], q[1], z]), V.length - 1)), link = (A, B, s) => A.forEach((_, i) => { const j = (i + 1) % A.length; F.push({ v: [A[i], A[j], B[j], B[i]], s }); });
  const box = (x, y) => [[-x, -y], [x, -y], [x, y], [-x, y]], side = put(box(X, Y), -v), on = []; link(put(box(X, Y), -d), side); F.push({ v: put(box(X, Y), -d).reverse() });
  // the points of `on` between two corners, so that neighbours share every vertex and no pinholes open between them
  const between = (A, B) => { const L = hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, T = on.filter(q => abs((q[0] - A[0]) * uy - (q[1] - A[1]) * ux) < 1e-6).map(q => (q[0] - A[0]) * ux + (q[1] - A[1]) * uy).filter(t => t > 1e-5 && t < L - 1e-5).sort((i, j) => i - j); return [A, ...T.filter((t, i) => !i || t - T[i - 1] > 1e-5).map(t => [A[0] + ux * t, A[1] + uy * t])]; };
  const flat = []; for (const c of cells) {
    const x0 = max(c[0], v - X), y0 = max(c[1], v - Y), x1 = min(c[2], X - v), y1 = min(c[3], Y - v), r = c[4], cx = (c[0] + c[2]) / 2, cy = (c[1] + c[3]) / 2, C = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; on.push(...C); if (!r) { flat.push(C); continue; }
    const n = b.seg(26, 14), corners = C.map(q => (Math.atan2(q[1] - cy, q[0] - cx) + PI * 2) % (PI * 2)), A = Array.from({ length: n }, (_, i) => PI * 2 * i / n).filter(a => !corners.some(q => abs(q - a) < 0.03)).concat(corners).sort((i, j) => i - j);
    const edge = A.map(a => { const e = cos(a), s = sin(a), k = min(abs(e) < 1e-6 ? 1e9 : ((e > 0 ? x1 : x0) - cx) / e, abs(s) < 1e-6 ? 1e9 : ((s > 0 ? y1 : y0) - cy) / s); return [cx + e * k, cy + s * k]; }), rim = put(A.map(a => [cx + cos(a) * r, cy + sin(a) * r]), 0); on.push(...edge);
    link(put(edge, 0), rim); link(rim, put(A.map(a => [cx + cos(a) * r, cy + sin(a) * r]), -d), 'inside'); b.decal(circle(r * 1.01, n), { at: [cx, cy, 0.004 - d], mat: 'inside' });
  }
  for (const C of flat) { const P = put(C.flatMap((q, i) => between(q, C[(i + 1) % 4])), 0), [m] = put([[(C[0][0] + C[1][0]) / 2, (C[0][1] + C[2][1]) / 2]], 0); P.forEach((q, i) => F.push({ v: [m, q, P[(i + 1) % P.length]] })); }
  const top = box(X - v, Y - v); top.forEach((q, i) => { const j = (i + 1) % 4, P = put([...between(q, top[j]), top[j]], 0); F.push({ v: [side[i], side[j], P[P.length - 1]], e: 1 }); for (let k = 0; k < P.length - 1; k++) F.push({ v: [side[i], P[k + 1], P[k]], e: 1 }); });
  b.push(V, F, { mat: 'body', smooth: 40 });
};
/* Fan blades on a hub, facing +z. */
const rotor = (b, r, n, d) => {
  b.lathe([[r * 0.2, -d * 0.3], [r * 0.2, d * 0.16], [r * 0.13, d * 0.3], [0, d * 0.32]], b.seg(12, 8), { rot: [90, 0, 0], mat: 'blade', caps: 'bottom', smooth: 50 });
  for (let i = 0; i < n; i++) b.group([0, 0, 0], [0, 0, i * 360 / n], () => PS.sheet(b, 2, 1 + b.detail, (u, v, f) => { const x = (u - 0.5) * r * lerp(0.42, 0.95, v) * min(1, 4 / n + 0.15); return [x + v * v * r * 0.14, r * lerp(0.15, 0.93, v), (u - 0.5) * d * 0.44 + f * r * 0.012]; }, { mat: 'blade', smooth: 60 }));
};
/* Wire guard over a round opening of radius r. */
const fanGuard = (b, r, k) => {
  const t = r * 0.018, z = k * 0.012, m = [3, 5, 7][b.detail]; for (let i = 0; i < m; i++) { const q = r * lerp(1.03, 0.3, i / (m - 1)); b.ring(q, t, b.seg(q > r * 0.6 ? 26 : 18, 12), 4, { at: [0, 0, z], rot: [90, 0, 0], mat: 'grille' }); }
  for (let i = 0; i < 4; i++) b.box(r * 2.08, t * 2, t * 2, { at: [0, 0, z - t * 0.6], rot: [0, 0, i * 45 + 22.5], mat: 'grille', bev: 0 }); b.cyl(r * 0.2, t * 4, b.seg(14, 8), { at: [0, 0, z], rot: [90, 0, 0], mat: 'grille', bev: t }); b.decal(circle(r * 0.11, b.seg(12, 8)), { at: [0, 0, z + t * 2 + 0.002], mat: 'accent' });
};
/* Slats across a dark w x h opening that faces +z. up: they stand upright. */
const slatted = (b, w, h, n, o) => { const L = o.up ? w : h, s = L / n, t = min(s * 0.62, o.t); quad(b, w, h, { at: [0, 0, 0.003], mat: 'inside' }); for (let i = 0; i < n; i++) { const c = L * ((i + 0.5) / n - 0.5); b.box(o.up ? t : w, o.up ? h : t, o.t * 0.3, { at: [o.up ? c : 0, o.up ? 0 : c, o.t * 0.34 + 0.003], rot: o.up ? [0, 28, 0] : [28, 0, 0], mat: o.mat || 'grille', bev: 0 }); } };
/* Bare copper pipe and a wrapped one side by side through a list of points; s is the sideways step between them. */
const coolant = (b, P, r, s) => { const c = b.seg(8, 5); for (const [m, f, e] of [['copper', 0.55, -1], ['wrap', 1, 1]]) b.sweep(P.map(v => PS.add(v, PS.mul(s, e))), r * f, c, { mat: m, smooth: 80 }); };
/* Rounded turn: replaces the inner points of a path by short curves of radius r. */
const rounded = (b, P, r) => { const c = 1 + b.detail * 2, O = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const A = PS.sub(P[i - 1], P[i]), B = PS.sub(P[i + 1], P[i]), q = min(r, PS.len(A) * 0.45, PS.len(B) * 0.45), p0 = PS.add(P[i], PS.mul(PS.norm(A), q)), p1 = PS.add(P[i], PS.mul(PS.norm(B), q)); for (let j = 0; j <= c; j++) { const u = j / c, v = 1 - u; O.push([0, 1, 2].map(e => p0[e] * v * v + P[i][e] * 2 * u * v + p1[e] * u * u)); } } O.push(P[P.length - 1]); return O; };

const AIRCON = {
  split(b, p, k) {
    const w = 0.86 * k * p.wide, n = p.fans, h = (n > 1 ? 1.2 : 0.62) * k, d = 0.33 * k, e = d * 0.42, wall = p.stand === 'wall', y0 = (wall ? 0.34 : p.stand === 'slab' ? 0.17 : 0.07) * k, xs = w / 2 - 0.2 * k, r = min((xs + w / 2) / 2, h / n / 2) * 0.86, z = d / 2;
    b.group([0, y0 + h / 2, 0], null, () => {
      b.box(w, h, d - e, { at: [0, 0, -e / 2], mat: 'body', bev: 0.01 * k }); b.box(w * 1.02, 0.025 * k, d * 1.04, { at: [0, h / 2 + 0.004 * k, 0], mat: 'body', bev: 0.008 * k });
      b.group([0, 0, z], null, () => {
        const cells = Array.from({ length: n }, (_, i) => [-w / 2, h * (i / n - 0.5), xs, h * ((i + 1) / n - 0.5), r]); fanFace(b, w, h, e, cells.concat([[xs, -h / 2, w / 2, h / 2, 0]]));
        for (const c of cells) b.group([(c[0] + c[2]) / 2, (c[1] + c[3]) / 2, 0], null, () => { fanGuard(b, r, k); b.moving(n > 1 ? 'Fan' + (cells.indexOf(c) + 1) : 'Fan', PS.apply(b.m, [0, 0, -e * 0.5]), [0, 0, p.turn], () => rotor(b, r * 0.93, p.blades, e)); });
        // service side: seam, name plate, rating label
        quad(b, 0.006 * k, h * 0.94, { at: [xs, -h * 0.01, 0.003], mat: 'inside' }); b.box(0.1 * k, 0.03 * k, 0.008 * k, { at: [xs + 0.1 * k, h / 2 - 0.07 * k, 0.003 * k], mat: 'accent', bev: 0 }); quad(b, 0.09 * k, 0.12 * k, { at: [xs + 0.1 * k, -h * 0.1, 0.003], mat: 'wrap' }); for (let i = 0; i < 3; i++) quad(b, 0.06 * k, 0.008 * k, { at: [xs + 0.1 * k, -h * 0.1 + (0.03 - i * 0.025) * k, 0.006], mat: 'dark' });
      });
      // cooling fins on the back and the left side
      b.group([-0.07 * k, -0.005 * k, -z], [0, 180, 0], () => slatted(b, w - 0.24 * k, h * 0.86, round((w - 0.24 * k) / k * [14, 26, 46][b.detail]), { up: true, t: 0.02 * k, mat: 'fins' })); b.group([-w / 2, 0, -e / 2], [0, -90, 0], () => slatted(b, (d - e) * 0.78, h * 0.86, [3, 6, 10][b.detail], { up: true, t: 0.02 * k, mat: 'fins' }));
      // valve cover, handle and valves on the right
      b.group([w / 2, 0, -e / 2], [0, 90, 0], () => { b.box((d - e) * 0.72, 0.17 * k, 0.03 * k, { at: [0, h / 2 - 0.16 * k, 0.012 * k], mat: 'trim', bev: 0.008 * k }); quad(b, (d - e) * 0.4, 0.03 * k, { at: [0, h / 2 - 0.13 * k, 0.03 * k], mat: 'inside' }); for (const s of [1, -1]) { const x = s * 0.035 * k, y = -h / 2 + 0.12 * k; b.box(0.05 * k, 0.05 * k, 0.02 * k, { at: [x, y, 0.008 * k], mat: 'steel', bev: 0.004 * k }); b.cyl(0.015 * k, 0.05 * k, b.seg(9, 6), { at: [x, y, 0.035 * k], rot: [90, 0, 0], mat: 'copper', bev: 0 }); b.cyl(0.019 * k, 0.018 * k, 6, { at: [x, y, 0.05 * k], rot: [90, 0, 0], mat: 'bolt', bev: 0.003 * k, smooth: 25 }); } });
    });
    const x = w / 2 + 0.06 * k, yv = y0 + 0.12 * k, zv = -e / 2; if (p.pipes) coolant(b, rounded(b, wall ? [[w / 2 + 0.03 * k, yv, zv], [x + 0.02 * k, yv, zv], [x + 0.02 * k, y0 + h * 0.8, zv - 0.02 * k], [x + 0.02 * k, y0 + h * 0.8, -z - 0.14 * k]] : [[w / 2 + 0.03 * k, yv, zv], [x + 0.03 * k, yv, zv], [x + 0.03 * k, 0.03 * k, zv], [x + 0.03 * k, 0.03 * k, -z - 0.2 * k]], 0.06 * k), 0.017 * k, [0, 0, -0.035 * k]);
    for (const s of [1, -1]) {
      const fx = s * w * 0.32; if (wall) { b.box(0.045 * k, 0.045 * k, d + 0.16 * k, { at: [fx, y0 - 0.022 * k, -0.05 * k], mat: 'steel', bev: 0.005 * k }); b.box(0.045 * k, 0.34 * k, 0.03 * k, { at: [fx, y0 - 0.17 * k, -z - 0.12 * k], mat: 'steel', bev: 0.005 * k }); rod(b, [fx, y0 - 0.3 * k, -z - 0.11 * k], [fx, y0 - 0.03 * k, z * 0.7], 0.016 * k, 'steel'); for (const y of [0.09, 0.29]) b.stud(0.013 * k, [fx, y0 - y * k, -z - 0.105 * k], 'z', { mat: 'bolt' }); continue; }
      const g = p.stand === 'slab' ? 0.1 * k : 0; b.box(0.09 * k, 0.03 * k, d * 1.16, { at: [fx, g + 0.055 * k, 0], mat: 'steel', bev: 0.005 * k }); for (const t of [1, -1]) { b.cyl(0.035 * k, 0.045 * k, b.seg(10, 6), { at: [fx, g + 0.0225 * k, t * d * 0.5], r2: 0.028 * k, mat: 'dark', bev: 0.004 * k }); b.stud(0.013 * k, [fx, g + 0.07 * k, t * d * 0.55], 'y', { mat: 'bolt' }); }
    }
    if (p.stand === 'slab') b.box(w * 1.24, 0.1 * k, d * 1.6, { at: [0.02 * k, 0.05 * k, 0], mat: 'concrete', bev: 0.012 * k });
  },
  central(b, p, k) {
    const w = 0.78 * k * p.wide, h = 0.82 * k, y0 = 0.1 * k, e = 0.15 * k, r = w * 0.4, x = w / 2, y1 = y0 + 0.05 * k, y2 = y0 + h - e; b.box(w * 1.26, y0, w * 1.26, { at: [0, y0 / 2, 0], mat: 'concrete', bev: 0.014 * k }); b.box(w, 0.05 * k, w, { at: [0, y0 + 0.025 * k, 0], mat: 'body', bev: 0.006 * k }); b.box(w * 0.9, y2 - y1, w * 0.9, { at: [0, (y1 + y2) / 2, 0], mat: 'inside', bev: 0 });
    const n = [5, 9, 15][b.detail], s = (y2 - y1) / n; for (let i = 0; i < n; i++) { const y = y1 + s * i, q = Math.SQRT2 * w / 2; b.lathe([[q * 0.9, y + s * 0.5], [q * 0.985, y + s * 0.08], [q * 0.985, y + s * 0.3, 1], [q * 0.9, y + s * 0.72]], 4, { phase: 45, closed: true, mat: 'body', smooth: 20 }); } // louvers on all four sides
    for (const i of [1, -1]) for (const j of [1, -1]) b.box(0.075 * k, y2 - y1 + 0.002, 0.075 * k, { at: [i * (x - 0.036 * k), (y1 + y2) / 2, j * (x - 0.036 * k)], mat: 'body', bev: 0.012 * k });
    b.group([0, y0 + h, 0], [-90, 0, 0], () => { fanFace(b, w, w, e, [[-x, -x, x, x, r]]); fanGuard(b, r, k); }); b.moving('Fan', [0, y0 + h - e * 0.5, 0], [0, p.turn, 0], () => b.group([0, 0, 0], [-90, 0, 0], () => rotor(b, r * 0.93, p.blades, e))); quad(b, w * 0.88, w * 0.88, { at: [0, y2 + 0.001, 0], rot: [-90, 0, 0], mat: 'inside' });
    b.group([0, y0 + h - e / 2, x], null, () => b.box(0.2 * k, 0.05 * k, 0.01 * k, { at: [0, 0, 0.003 * k], mat: 'accent', bev: 0 }));
    b.group([x, 0, 0], [0, 90, 0], () => { b.box(0.24 * k, h * 0.5, 0.05 * k, { at: [-w * 0.2, y0 + 0.05 * k + h * 0.27, 0.012 * k], mat: 'trim', bev: 0.01 * k }); quad(b, 0.13 * k, 0.09 * k, { at: [-w * 0.2, y0 + h * 0.42, 0.04 * k], mat: 'wrap' }); for (const e of [1, -1]) b.stud(0.009 * k, [-w * 0.2 + e * 0.09 * k, y0 + h * 0.52, 0.037 * k], 'z', { mat: 'bolt' }); });
    if (p.pipes) coolant(b, rounded(b, [[x - 0.05 * k, y0 + 0.16 * k, -w * 0.12], [x + 0.13 * k, y0 + 0.16 * k, -w * 0.12], [x + 0.13 * k, y0 + 0.02 * k, -w * 0.12], [x + 0.13 * k, y0 + 0.02 * k, -w * 0.75]], 0.06 * k), 0.018 * k, [0, 0.026 * k, 0]);
  },
  roof(b, p, k) {
    const w = 2.3 * k * p.wide, h = 0.95 * k, d = 1.3 * k, e = 0.2 * k, y0 = 0.16 * k, X = w / 2, Z = d / 2, n = p.rfans, xs = -X + w * 0.32, two = n === 4, nc = two ? 2 : n, nr = two ? 2 : 1, cw = (X - xs) / nc, r = min(cw, d / nr) * 0.42;
    b.box(w * 0.94, y0, d * 0.92, { at: [0, y0 / 2, 0], mat: 'steel', bev: 0.01 * k }); b.box(w, h - e, d, { at: [0, y0 + (h - e) / 2, 0], mat: 'body', bev: 0.014 * k }); b.box(w * 1.012, 0.035 * k, d * 1.02, { at: [0, y0 + 0.02 * k, 0], mat: 'trim', bev: 0.006 * k });
    const cells = [[-X, -Z, xs, Z, 0]]; for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) cells.push([xs + cw * i, -Z + d * j / nr, xs + cw * (i + 1), -Z + d * (j + 1) / nr, r]);
    b.group([0, y0 + h, 0], [-90, 0, 0], () => { fanFace(b, w, d, e, cells); cells.slice(1).forEach((c, i) => b.group([(c[0] + c[2]) / 2, (c[1] + c[3]) / 2, 0], null, () => { b.tube(r * 1.12, r * 1.02, 0.05 * k, b.seg(26, 14), { at: [0, 0, 0.018 * k], rot: [90, 0, 0], mat: 'trim', bev: 0.005 * k }); b.group([0, 0, 0.034 * k], null, () => fanGuard(b, r, k)); b.moving(n > 1 ? 'Fan' + (i + 1) : 'Fan', PS.apply(b.m, [0, 0, -e * 0.45]), [0, p.turn + i * 25, 0], () => b.group([0, 0, 0], [-90, 0, 0], () => rotor(b, r * 0.93, p.blades, e))); })); });
    // front and back: two doors and the cooling coil
    for (const s of [1, -1]) b.group([0, y0 + h * 0.47, s * Z], [0, s > 0 ? 0 : 180, 0], () => {
      const H = h * 0.72, a = xs * s, c = X * s, cx = (a + c) / 2, W = abs(c - a) * 0.88; b.group([cx, 0, 0], null, () => { slatted(b, W, H * 0.92, round(W / k * [8, 16, 28][b.detail]), { up: true, t: 0.028 * k, mat: 'fins' }); for (const v of [1, -1]) { b.box(W + 0.06 * k, 0.035 * k, 0.03 * k, { at: [0, v * H * 0.475, 0.012 * k], mat: 'trim', bev: 0.005 * k }); b.box(0.035 * k, H * 0.92, 0.03 * k, { at: [v * (W / 2 + 0.012 * k), 0, 0.012 * k], mat: 'trim', bev: 0 }); } if (W > 0.9 * k) b.box(0.03 * k, H * 0.92, 0.03 * k, { at: [0, 0, 0.012 * k], mat: 'trim', bev: 0 }); });
      const dw = (xs + X) * 0.43; for (const i of [0, 1]) { const x = s * (-X + (xs + X) * (i ? 0.73 : 0.27)); b.group([x, 0, 0], null, () => { b.box(dw, H, 0.024 * k, { at: [0, 0, 0.008 * k], mat: 'body', tint: 1, bev: 0.007 * k }); b.box(0.022 * k, 0.12 * k, 0.03 * k, { at: [(i ? -1 : 1) * s * dw * 0.38, 0, 0.03 * k], mat: 'dark', bev: 0.005 * k }); for (const v of [1, -1]) for (const u of [1, -1]) b.stud(0.011 * k, [u * dw * 0.43, v * H * 0.45, 0.02 * k], 'z', { mat: 'bolt' }); if (i && s > 0) { b.extrude([[-0.05 * k, 0], [0.05 * k, 0], [0, 0.085 * k]], 0.006 * k, { at: [0, H * 0.24, 0.022 * k], mat: 'sign', bev: 0 }); quad(b, 0.1 * k, 0.012 * k, { at: [0, H * 0.18, 0.024 * k], mat: 'dark' }); } }); }
    });
    // rain hood over the fresh air inlet, on the left
    b.group([-X, y0 + h * 0.5, 0], [0, -90, 0], () => { const D = d * 0.72, H = h * 0.52, o = 0.34 * k; b.extrude([[0, H * 0.5], [0, -H * 0.5], [o, -H * 0.5], [o, -H * 0.36]], D, { rot: [0, -90, 0], mat: 'body', bev: 0.01 * k, smooth: 20 }); b.group([0, -H * 0.5, o * 0.5], [90, 0, 0], () => slatted(b, D * 0.92, o * 0.86, [3, 5, 8][b.detail], { t: 0.02 * k })); });
    // supply duct that turns down into the roof, on the right
    if (p.pipes) b.group([X, y0, 0], null, () => { const D = d * 0.5, H = h * 0.42, o = 0.42 * k, c = [2, 4, 7][b.detail], P = [[0, H * 0.5], [0, H * 1.35]]; for (let i = 0; i <= c; i++) { const a = PI / 2 * i / c; P.push([o - H * 0.85 + sin(a) * H * 0.85 + 0.02 * k, H * 0.5 + cos(a) * H * 0.85]); } P.push([o + 0.02 * k, -y0], [o - H * 0.6, -y0], [o - H * 0.6, H * 0.5]); b.extrude(P.reverse(), D, { mat: 'fins', bev: 0.006 * k, smooth: 40 }); b.box(0.035 * k, H * 0.95, D * 1.1, { at: [0.012 * k, H * 0.92, 0], mat: 'trim', bev: 0.006 * k }); b.box(H * 0.72 + 0.08 * k, 0.03 * k, D * 1.12, { at: [o - H * 0.3 + 0.01 * k, 0.015 * k - y0, 0], mat: 'trim', bev: 0.006 * k }); });
  },
  wall(b, p, k) {
    const w = 0.92 * k * p.wide, h = 0.3 * k, d = 0.22 * k, A = [d * 0.1, 0], N = [-d * 0.02, h * 0.26], B = [d * 0.28, h * 0.42], C = [d * 0.5, h * 0.3], rest = [[d * 0.5, h * 0.84], [d * 0.45, h * 0.94], [d * 0.32, h], [-d / 2, h], [-d / 2, 0]], along = (a, c, fn) => { const L = hypot(c[0] - a[0], c[1] - a[1]), g = Math.atan2(c[1] - a[1], c[0] - a[0]) * 180 / PI; b.group([0, (a[1] + c[1]) / 2, (a[0] + c[0]) / 2], [90 - g, 0, 0], () => fn(L)); };
    const L = hypot(C[0] - A[0], C[1] - A[1]), g = Math.atan2(C[1] - A[1], C[0] - A[0]) * 180 / PI, y0 = p.pipes ? 0.3 * k : 0.012 * k + max(0, sin((p.flap - g) * PI / 180)) * L; // room for the open flap
    b.group([0, y0, 0], null, () => {
      const cap = 0.022 * k; b.extrude([A, N, B, C, ...rest], w - cap * 2, { rot: [0, -90, 0], mat: 'body', bev: 0, smooth: 45 }); for (const s of [1, -1]) b.extrude([A, C, ...rest], cap, { at: [s * (w - cap) / 2, 0, 0], rot: [0, -90, 0], mat: 'body', bev: 0.005 * k, smooth: 45 });
      along(A, N, L => quad(b, w - cap * 2, L, { at: [0, 0, 0.002], mat: 'inside' })); along(N, B, L => quad(b, w - cap * 2, L, { at: [0, 0, 0.002], mat: 'inside' })); along(B, C, L => quad(b, w - cap * 2, L, { at: [0, 0, 0.002], mat: 'inside' }));
      const m = [5, 9, 16][b.detail]; for (let i = 0; i < m; i++) b.extrude([[A[0] * 0.7, h * 0.05], [N[0] + d * 0.02, h * 0.24], [B[0] * 0.95, h * 0.38], [d * 0.24, h * 0.16]].reverse(), 0.004 * k, { at: [(w - 0.1 * k) * ((i + 0.5) / m - 0.5), 0, 0], rot: [0, -90 + 14, 0], mat: 'grille', bev: 0 });
      quad(b, w - cap * 2, 0.005 * k, { at: [0, h * 0.8, d / 2 + 0.002], mat: 'trim' }); b.group([0, h, -d * 0.09], [-90, 0, 0], () => slatted(b, w * 0.9, d * 0.66, [4, 7, 11][b.detail], { t: 0.012 * k })); b.box(0.09 * k, 0.018 * k, 0.005 * k, { at: [-w * 0.38, h * 0.66, d / 2 + 0.001 * k], mat: 'accent', bev: 0 });
      if (p.display) { b.digits('21', 0.05 * k, { at: [w * 0.36, h * 0.6, d / 2 + 0.002], mat: 'light' }); b.decal(circle(0.007 * k, 8), { at: [w * 0.44, h * 0.6 + 0.02 * k, d / 2 + 0.002], mat: 'light' }); }
      b.box(w * 0.7, h * 0.7, 0.012 * k, { at: [0, h * 0.5, -d / 2 - 0.005 * k], mat: 'steel', bev: 0 });
    });
    b.moving('Flap', [0, y0 + A[1] + 0.002 * k, A[0] + 0.004 * k], [p.flap, 0, 0], () => { b.group([0, 0, 0], [90 - g, 0, 0], () => { b.box(w - 0.056 * k, L * 0.92, 0.01 * k, { at: [0, L * 0.47, 0.001 * k], mat: 'body', tint: 1, bev: 0.004 * k }); b.cyl(0.006 * k, w - 0.046 * k, 6, { rot: [0, 0, 90], mat: 'trim', bev: 0 }); }); });
    if (p.pipes) { const x = w * 0.4; b.sweep([[x, y0 + h * 0.3, -d * 0.3], [x, 0, -d * 0.3]], 0.026 * k, b.seg(10, 6), { mat: 'wrap' }); b.sweep([[x - 0.045 * k, y0 + h * 0.3, -d * 0.32], [x - 0.045 * k, 0, -d * 0.32]], 0.011 * k, b.seg(7, 5), { mat: 'trim' }); for (const y of [0.32, 0.72]) b.box(0.13 * k, 0.022 * k, 0.075 * k, { at: [x - 0.018 * k, y0 * y, -d * 0.36], mat: 'steel', bev: 0.004 * k }); }
  },
  window(b, p, k) {
    const w = 0.6 * k * p.wide, h = 0.4 * k, d = 0.52 * k, f = 0.09 * k, z = d / 2, y = h / 2 + 0.02 * k; b.box(w * 0.96, h * 0.95, d - f, { at: [0, y, -f / 2], mat: 'trim', bev: 0.01 * k }); b.box(w, h, f, { at: [0, y, z - f / 2], mat: 'body', bev: 0.02 * k });
    b.group([0, y, z], null, () => {
      const cx = w * 0.2; b.group([-w * 0.14, -h * 0.12, 0], null, () => slatted(b, w * 0.62, h * 0.58, [5, 9, 14][b.detail], { t: 0.016 * k, mat: 'body' })); // room air in
      b.group([-w * 0.14, h * 0.34, 0], null, () => { slatted(b, w * 0.62, h * 0.17, [5, 10, 16][b.detail], { up: true, t: 0.014 * k }); b.box(w * 0.62, 0.007 * k, 0.012 * k, { at: [0, 0, 0.014 * k], mat: 'body', bev: 0 }); }); // cold air out
      b.box(w * 0.22, h * 0.8, 0.012 * k, { at: [w * 0.35, 0, 0.003 * k], mat: 'dark', bev: 0.004 * k }); for (const v of [-0.06, -0.27]) b.group([w * 0.35, h * v, 0.009 * k], null, () => { b.cyl(0.034 * k, 0.022 * k, b.seg(14, 8), { at: [0, 0, 0.011 * k], rot: [90, 0, 0], mat: 'body', bev: 0.004 * k }); b.box(0.007 * k, 0.034 * k, 0.006 * k, { at: [0, 0.012 * k, 0.023 * k], mat: 'accent', bev: 0 }); });
      if (p.display) b.digits('18', 0.055 * k, { at: [w * 0.35, h * 0.2, 0.009 * k + 0.003], mat: 'light' }); else quad(b, w * 0.15, h * 0.12, { at: [w * 0.35, h * 0.2, 0.009 * k + 0.003], mat: 'accent' });
    });
    for (const s of [1, -1]) {
      b.group([s * w * 0.48, y, -z * 0.35], [0, s * 90, 0], () => { const n = 5; for (let i = 0; i < n; i++) for (const e of [1, -1]) quad(b, 0.09 * k, 0.012 * k, { at: [e * 0.06 * k, (i - 2) * 0.032 * k + h * 0.1, 0.003], mat: 'inside' }); });
      const F = 0.17 * k * p.wide, m = [4, 7, 10][b.detail], x0 = w * 0.47, zf = z - f - 0.03 * k; PS.sheet(b, m, 1, (u, v, e) => [s * (x0 + u * F), 0.03 * k + v * h * 0.94, zf + (round(u * m) % 2 ? 0.016 * k : 0) + e * s * 0.003 * k], { mat: 'wrap', smooth: 10 }); b.box(0.02 * k, h * 1.02, 0.05 * k, { at: [s * (x0 + F), y, zf + 0.008 * k], mat: 'trim', bev: 0.004 * k }); // folding side panels
    }
    for (const v of [0.012 * k, y + h / 2 + 0.006 * k]) b.box((w * 0.47 + 0.17 * k * p.wide) * 2 + 0.02 * k, 0.024 * k, 0.055 * k, { at: [0, v, z - f - 0.022 * k], mat: 'trim', bev: 0.004 * k });
    b.group([0, y, -z], [0, 180, 0], () => slatted(b, w * 0.84, h * 0.78, [8, 16, 28][b.detail], { up: true, t: 0.018 * k, mat: 'fins' })); b.box(w * 0.7, 0.02 * k, d * 0.5, { at: [0, 0.012 * k, -z * 0.4], mat: 'steel', bev: 0.004 * k });
  },
  portable(b, p, k) {
    const w = 0.4 * k * p.wide, h = 0.74 * k, d = 0.36 * k, y0 = 0.065 * k, n = 1 + b.detail, ring = (y, s) => PS.rrect(w * s, d * s, 0.07 * k * s, n).map(v => [v[0], y, -v[1]]), rows = [ring(y0, 0.93), ring(y0 + 0.02 * k, 0.99), ring(y0 + 0.05 * k, 1), ring(y0 + h * 0.93, 1), ring(y0 + h * 0.98, 0.97), ring(y0 + h, 0.88)]; loft(b, rows, { mat: 'body', smooth: 50 });
    for (const x of [1, -1]) for (const z of [1, -1]) { b.cyl(0.03 * k, 0.028 * k, b.seg(12, 7), { at: [x * w * 0.36, 0.03 * k, z * d * 0.34], rot: [0, 0, 90], mat: 'dark', bev: 0.005 * k }); b.box(0.04 * k, 0.024 * k, 0.04 * k, { at: [x * w * 0.36, 0.06 * k, z * d * 0.34], mat: 'steel', bev: 0 }); }
    const W = w * 0.62; b.group([0, y0 + h * 0.36, d / 2], null, () => { slatted(b, W, h * 0.46, [6, 11, 18][b.detail], { t: 0.018 * k }); }); b.box(0.07 * k, 0.016 * k, 0.005 * k, { at: [0, y0 + h * 0.65, d / 2 + 0.001 * k], mat: 'accent', bev: 0 });
    b.group([0, y0 + h * 0.8, d / 2], null, () => { slatted(b, W, h * 0.15, [4, 8, 13][b.detail], { up: true, t: 0.012 * k }); }); b.moving('Flap', [0, y0 + h * 0.8 - h * 0.075, d / 2 + 0.018 * k], [p.flap, 0, 0], () => { b.box(W * 1.04, h * 0.155, 0.01 * k, { at: [0, h * 0.078, 0], mat: 'body', tint: 1, bev: 0.004 * k }); b.cyl(0.007 * k, W * 1.1, 6, { rot: [0, 0, 90], mat: 'trim', bev: 0 }); });
    b.group([0, y0 + h, d * 0.06], [-90, 0, 0], () => { b.box(w * 0.56, d * 0.42, 0.012 * k, { at: [0, 0, 0.004 * k], mat: 'dark', bev: 0.004 * k }); if (p.display) b.digits('19', 0.05 * k, { at: [0, d * 0.07, 0.01 * k + 0.003], mat: 'light' }); for (let i = 0; i < 4; i++) b.cyl(0.011 * k, 0.008 * k, b.seg(9, 6), { at: [(i - 1.5) * 0.045 * k, -d * 0.12, 0.013 * k], rot: [90, 0, 0], mat: i ? 'trim' : 'accent', bev: 0.002 * k }); });
    for (const s of [1, -1]) b.box(0.012 * k, 0.03 * k, d * 0.34, { at: [s * (w / 2 + 0.003 * k), y0 + h * 0.8, 0], mat: 'trim', bev: 0.004 * k });
    // ribbed exhaust hose that rises behind the unit to a plate for the window gap
    if (p.pipes) { const r = 0.062 * k, y = y0 + h * 0.6, P = rounded({ detail: 2 }, [[0, y, -d / 2 + 0.01 * k], [0, y, -d / 2 - 0.2 * k], [0, y0 + h * 1.32, -d / 2 - 0.2 * k], [0, y0 + h * 1.32, -d / 2 - 0.36 * k]], 0.14 * k), D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + PS.len(PS.sub(P[i], P[i - 1]))); const T = D[D.length - 1], m = [14, 34, 60][b.detail], Q = Array.from({ length: m + 1 }, (_, i) => { const t = T * i / m; let j = 1; while (j < D.length - 1 && D[j] < t) j++; const u = (t - D[j - 1]) / (D[j] - D[j - 1]); return [0, 1, 2].map(e => lerp(P[j - 1][e], P[j][e], u)); }); b.sweep(Q, u => r * (round(u * m) % 2 ? 1 : 0.86), b.seg(14, 8), { mat: 'wrap', up: [1, 0, 0], smooth: 50 });
      b.cyl(r * 1.25, 0.04 * k, b.seg(16, 9), { at: [0, y, -d / 2 - 0.012 * k], rot: [90, 0, 0], mat: 'trim', bev: 0.005 * k }); b.box(w * 0.9, 0.2 * k, 0.024 * k, { at: [0, y0 + h * 1.32, -d / 2 - 0.365 * k], mat: 'trim', bev: 0.006 * k }); }
    else { b.group([0, y0 + h * 0.6, -d / 2], [0, 180, 0], () => { b.cyl(0.075 * k, 0.03 * k, b.seg(16, 9), { at: [0, 0, 0.01 * k], rot: [90, 0, 0], mat: 'trim', bev: 0.005 * k }); b.decal(circle(0.055 * k, b.seg(16, 9)), { at: [0, 0, 0.025 * k + 0.003], mat: 'inside' }); }); }
    b.group([0, y0 + h * 0.24, -d / 2], [0, 180, 0], () => slatted(b, w * 0.6, h * 0.26, [4, 7, 11][b.detail], { t: 0.016 * k }));
  }
};
{
  const on = (c, ...l) => Object.assign(c, { when: p => l.includes(p.type) });
  prop({
    id: 'aircon', name: 'Air conditioner', cat: 'Industrial', style: { wonk: 0, wear: 0, grad: 0.3, edge: 0.35 },
    params: [S('type', 'Type', { split: 'Outdoor unit', central: 'Central unit', roof: 'Rooftop unit', wall: 'Indoor wall unit', window: 'Window unit', portable: 'Portable unit' }, 'split'), R('size', 'Size', 0.5, 2, 0.05, 1, '×'), R('wide', 'Width', 0.8, 1.6, 0.05, 1, '×'),
      on(R('fans', 'Fans', 1, 2, 1, 1), 'split'), on(R('rfans', 'Fans', 1, 4, 1, 2), 'roof'), on(R('blades', 'Blades', 3, 7, 1, 4), 'split', 'central', 'roof'), on(R('turn', 'Blade position', 0, 120, 1, 15, '°'), 'split', 'central', 'roof'), on(S('stand', 'Standing on', { feet: 'Feet', slab: 'Concrete slab', wall: 'Wall brackets' }, 'feet'), 'split'),
      on(R('flap', 'Flap opened', 0, 90, 5, 40, '°'), 'wall', 'portable'), on(T('display', 'Display', true), 'wall', 'window', 'portable'), Object.assign(T('pipes', 'Pipes and ducts', true), { when: p => p.type !== 'window' })],
    colors: { body: ['Case', '#eceee6', 0.5, 0.05], trim: ['Trim', '#c4cccb', 0.5, 0.15], grille: ['Guards and slats', '#a9b4b9', 0.4, 0.5], fins: ['Cooling fins', '#93a2a9', 0.4, 0.7], inside: ['Inside', '#20272b', 0.9], blade: ['Fan', '#56636b', 0.5, 0.2], steel: ['Stand', '#7f8c94', 0.45, 0.6], copper: ['Copper pipe', '#c9773f', 0.35, 0.8], wrap: ['Hoses and labels', '#e6dfcb', 0.85], accent: ['Badge and buttons', '#3f87b8', 0.45, 0.1], light: ['Display', '#7ef0c6', 0.3, 0, 1.4], sign: ['Warning sign', '#f4b52d', 0.6], bolt: ['Bolts', '#c5ccd0', 0.3, 0.8], dark: ['Dark parts', '#2b3136', 0.8], concrete: ['Concrete', '#aaa79d', 0.95] },
    make(b, p) { AIRCON[p.type](b, p, p.size); if (p.type !== 'wall') PS.drop(b); }
  });
}

/* ---------- industrial lamp ---------- */
/* What is left of a broken glass ball: rings from angle lo up to a jagged edge near hi (degrees), seen from both sides. */
const shards = (b, q, r, o) => {
  const n = b.seg(14, 9), k = 1 + b.detail, J = Array.from({ length: n }, () => lerp(o.lo, o.hi, q.range(0.45, 1)) * PI / 180), a = (i, j) => lerp(o.lo * PI / 180, J[j], (i <= k ? i : 2 * k + 1 - i) / k), s = i => (i <= k ? r : r * 0.95);
  b.lathe(Array.from({ length: 2 * k + 2 }, () => [1, 0]), n, Object.assign({ caps: false, smooth: 60, rFn: (t, y, e, i, j) => cos(a(i, j)) * s(i), yFn: (t, y, e, i, j) => sin(a(i, j)) * s(i) * (o.ry || 1), mat: 'off' }, o));
};
/* Bulb that hangs down from a socket at the origin. */
const hangingBulb = (b, q, p, r) => {
  b.cyl(r * 0.5, r * 0.9, b.seg(12, 8), { at: [0, -r * 0.3, 0], mat: 'steel', bev: r * 0.06 }); const y = -r * 1.85;
  if (p.broken) { b.group([0, y, 0], [180, 0, 0], () => shards(b, q, r, { lo: -70, hi: 12, ry: 1.25 })); b.cyl(r * 0.07, r * 1.3, 5, { at: [0, y + r * 0.5, 0], mat: 'steel', bev: 0 }); } else ball(b, r, { at: [0, y, 0], ry: 1.25, mat: p.on ? 'light' : 'off' });
};
/* Framed glass of w x h that faces +z; the frame stands d in front of z = 0. */
const lampGlass = (b, q, p, w, h, d, k) => {
  const f = 0.018 * k, W = w - f * 2, H = h - f * 2, z = d * 0.72; for (const e of [1, -1]) { b.box(w, f, d, { at: [0, e * (h - f) / 2, d / 2], mat: 'case', bev: 0.004 * k }); b.box(f, H, d, { at: [e * (w - f) / 2, 0, d / 2], mat: 'case', bev: 0.004 * k }); }
  if (!p.broken) { quad(b, W, H, { at: [0, 0, z], mat: p.on ? 'light' : 'off' }); return; }
  // jagged hole, the reflector and the dead lamp behind it
  quad(b, W, H, { at: [0, 0, 0.003], mat: 'inside' }); b.box(W * 0.5, H * 0.24, d * 0.3, { at: [0, 0, d * 0.15], mat: 'steel', bev: 0.003 * k }); quad(b, W * 0.42, H * 0.15, { at: [0, 0, d * 0.3 + 0.002], mat: 'feed' });
  const cx = q.sym(W * 0.12), cy = q.sym(H * 0.1), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(c => (Math.atan2(c[1] * H / 2 - cy, c[0] * W / 2 - cx) + PI * 2) % (PI * 2)), m = 12, A = Array.from({ length: m }, (_, i) => PI * 2 * (i + 0.5) / m).filter(a => !C.some(c => abs(c - a) < 0.08)).concat(C).sort((i, j) => i - j), V = [], F = [], n = A.length, hole = [];
  for (const a of A) { const e = cos(a), s = sin(a), L = min(abs(e) < 1e-6 ? 1e9 : ((e > 0 ? W / 2 : -W / 2) - cx) / e, abs(s) < 1e-6 ? 1e9 : ((s > 0 ? H / 2 : -H / 2) - cy) / s), u = L * q.range(0.35, 0.85); hole.push([a, u, L]); V.push([cx + e * L, cy + s * L, z], [cx + e * u, cy + s * u, z]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push({ v: [i * 2, j * 2, j * 2 + 1, i * 2 + 1] }); } b.push(V, F, { over: true, mat: 'off' });
  hole.forEach(([a, u, L], i) => { if (i % 3) return; const t = 0.003 * k, o = [-sin(a) * t, cos(a) * t], at = r => [cx + cos(a) * r, cy + sin(a) * r], P = at(u), Q = at(lerp(u, L, 0.9)); b.decal([[P[0] - o[0], P[1] - o[1]], Q, [P[0] + o[0], P[1] + o[1]]], { at: [0, 0, z + 0.002], mat: 'dark' }); });
};
/* Wire basket over an opening of radius r at y = 0 that looks down. */
const basket = (b, r, deep, t) => {
  const m = 2 + b.detail, c = [6, 8, 14][b.detail]; for (let i = 0; i < m; i++) { const a = PI * i / m; b.sweep(Array.from({ length: c + 1 }, (_, j) => { const g = PI * j / c; return [cos(a) * cos(g) * r, -sin(g) * deep, sin(a) * cos(g) * r]; }), t, 4, { mat: 'guard', up: [-sin(a), 0, cos(a)] }); }
  for (const g of [5, 38]) b.ring(cos(g * PI / 180) * r, t, b.seg(20, 12), 4, { at: [0, -sin(g * PI / 180) * deep, 0], mat: 'guard' });
};
/* Lamp shade. P runs up its outside from the rim; the white inside follows it. */
const shadeShell = (b, P, t) => { const y0 = P[0][1], H = P[P.length - 1][1] - y0, m = P.length; b.lathe(P.concat(P.slice().reverse().map(v => [v[0] - t, y0 + (v[1] - y0) * (1 - t / H)])), b.seg(28, 14), { closed: true, mat: 'shade', smooth: 50, slot: i => (i >= m && i < m * 2 - 1 ? 'inside' : 'shade') }); };
/* Rod, cable or chain from y0 up to y1. */
const hanger = (b, kind, x, y0, y1, k) => {
  if (kind !== 'chain') { const r = (kind === 'rod' ? 0.009 : 0.0045) * k; b.cyl(r, y1 - y0, b.seg(8, 5), { at: [x, (y0 + y1) / 2, 0], mat: kind === 'rod' ? 'steel' : 'dark', bev: 0 }); return; }
  const n = max(1, min(60, round((y1 - y0) / (0.032 * k)))), s = (y1 - y0) / n; for (let i = 0; i < n; i++) b.ring(s * 0.34, s * 0.1, b.detail > 1 ? 10 : 6, 4, { at: [x, y0 + s * (i + 0.5), 0], rot: [90, i % 2 ? 90 : 0, 0], scale: [1, 1, 1.85], mat: 'steel' });
};
/* Wall plate w x h at the back, its front at z; with bolts. */
const wallPlate = (b, w, h, z, y, k) => { const t = 0.014 * k; b.box(w, h, t, { at: [0, y, z - t / 2], mat: 'steel', bev: 0.003 * k }); for (const s of [1, -1]) for (const e of [1, -1]) b.stud(0.007 * k, [s * (w / 2 - 0.016 * k), y + e * (h / 2 - 0.016 * k), z], 'z', { mat: 'bolt' }); };
/* Cable pipe that runs up a wall from height y0. */
const conduit = (b, y0, z, k) => { const L = 0.36 * k, r = 0.011 * k; b.cyl(r, L, b.seg(9, 6), { at: [0, y0 + L / 2 - 0.01 * k, z + r], mat: 'steel', bev: 0 }); b.cyl(r * 1.6, 0.03 * k, b.seg(10, 6), { at: [0, y0 + 0.012 * k, z + r * 1.2], mat: 'dark', bev: 0.003 * k }); b.box(0.062 * k, 0.018 * k, 0.026 * k, { at: [0, y0 + L * 0.68, z + 0.012 * k], mat: 'steel', bev: 0.003 * k }); for (const s of [1, -1]) b.stud(0.005 * k, [s * 0.023 * k, y0 + L * 0.68, z + 0.025 * k], 'z', { mat: 'bolt' }); };

const FIXTURE = {
  dome(b, p, k, q) {
    const R = 0.25 * k * p.wide, H = 0.2 * k, rn = 0.07 * k, c = 4 + b.detail * 2, P = [[R * 1.03, 0], [R * 1.03, 0.014 * k, 1]], end = Math.acos(rn / R); for (let i = 0; i <= c; i++) { const a = end * i / c; P.push([cos(a) * R, 0.016 * k + sin(a) / sin(end) * (H - 0.016 * k)]); }
    const deep = p.guard ? 0.07 * k : 0, y1 = 0.45 * k, a = abs(p.swing) * PI / 180, Y = (y1 + p.drop) * cos(a) + hypot(deep * cos(a), R * 1.03 * sin(a)) + (p.guard ? 0.0035 * k : 0); // the lowest point just touches the ground
    b.cyl(0.055 * k, 0.03 * k, b.seg(16, 9), { at: [0, Y + 0.012 * k, 0], mat: 'steel', bev: 0.006 * k });
    b.moving('Lamp', [0, Y, 0], [0, 0, p.swing], () => b.group([0, -p.drop - y1, 0], null, () => {
      shadeShell(b, P, 0.008 * k); b.cyl(rn * 1.12, 0.018 * k, b.seg(18, 10), { at: [0, H, 0], mat: 'steel', bev: 0.004 * k }); if (p.guard) basket(b, R * 0.99, deep, 0.0035 * k); b.group([0, H - 0.012 * k, 0], null, () => hangingBulb(b, q, p, 0.052 * k));
      b.cyl(rn * 0.72, 0.09 * k, b.seg(14, 8), { at: [0, H + 0.05 * k, 0], mat: 'dark', bev: 0 }); const m = [8, 12, 18][b.detail]; for (let i = 0; i < m; i++) { const g = PI * 2 * i / m; b.box(0.007 * k, 0.08 * k, 0.026 * k, { at: [sin(g) * rn * 0.8, H + 0.048 * k, cos(g) * rn * 0.8], rot: [0, g * 180 / PI, 0], mat: 'case', bev: 0 }); } // cooling neck
      b.box(0.15 * k, 0.05 * k, 0.15 * k, { at: [0, H + 0.112 * k, 0], mat: 'case', bev: 0.014 * k }); b.box(0.172 * k, 0.014 * k, 0.172 * k, { at: [0, H + 0.142 * k, 0], mat: 'steel', bev: 0.004 * k }); b.box(0.155 * k, 0.07 * k, 0.155 * k, { at: [0, H + 0.182 * k, 0], top: [0.72, 0.72], mat: 'case', bev: 0.014 * k }); for (const s of [1, -1]) for (const e of [1, -1]) b.stud(0.007 * k, [s * 0.075 * k, H + 0.149 * k, e * 0.075 * k], 'y', { mat: 'bolt' });
      b.cyl(0.02 * k, 0.04 * k, b.seg(10, 7), { at: [0, y1 - 0.018 * k, 0], mat: 'steel', bev: 0.004 * k }); hanger(b, p.hang, 0, y1, y1 + p.drop, k);
    }));
  },
  arm(b, p, k, q) {
    const R = 0.28 * k * p.wide, D = max(0.44 * k * p.reach, R + 0.03 * k), P = [[R * 1.02, 0], [R * 1.02, 0.012 * k, 1], [R * 0.97, 0.018 * k], [R * 0.66, 0.066 * k], [R * 0.36, 0.108 * k], [0.068 * k, 0.142 * k]], y0 = 0.29 * k, y1 = 0.52 * k;
    shadeShell(b, P, 0.007 * k); b.lathe([[0.066 * k, 0.138 * k], [0.05 * k, 0.17 * k], [0.044 * k, 0.262 * k], [0.05 * k, 0.268 * k, 1], [0.05 * k, 0.284 * k], [0.03 * k, 0.296 * k]], b.seg(18, 10), { mat: 'case', smooth: 40 }); b.group([0, 0.15 * k, 0], null, () => hangingBulb(b, q, p, 0.045 * k)); if (p.guard) basket(b, R * 0.985, 0.05 * k, 0.0035 * k);
    const G = [[0, 0.285 * k, 0]], m = [3, 5, 9][b.detail], r1 = min(0.12 * k, D * 0.28), r2 = 0.08 * k, x = D * 0.58, turn = (z, y, r, g0, g1) => { for (let i = 0; i <= m; i++) { const g = lerp(g0, g1, i / m) * PI / 180; G.push([0, y + sin(g) * r, -z + cos(g) * r]); } };
    turn(r1, y1 - r1, r1, 0, 90); turn(x - r1, y1 - r1, r1, 90, 180); turn(x + r2, y0 + r2, r2, 0, -90); G.push([0, y0, -D]); // up, over and down, then out to the wall
    b.sweep(G, 0.013 * k, b.seg(10, 6), { mat: 'steel', up: [1, 0, 0] }); wallPlate(b, 0.11 * k, 0.17 * k, -D, y0, k); b.cyl(0.027 * k, 0.03 * k, b.seg(12, 8), { at: [0, y0, -D + 0.012 * k], rot: [90, 0, 0], mat: 'case', bev: 0.005 * k });
  },
  bar(b, p, k, q) {
    const L = 1.2 * k * p.wide, W = 0.17 * k, h = 0.055 * k, lens = 0.024 * k, fork = 0.16 * k, top = lens + h, a = abs(p.swing) * PI / 180, drop = p.drop + fork, low = p.guard ? 0.028 * k : p.broken ? 0.0075 * k : 0, Y = (top + low + drop) * cos(a) + W / 2 * sin(a), xs = L * 0.34, state = p.on ? 'light' : 'off';
    for (const s of [1, -1]) b.cyl(0.03 * k, 0.02 * k, b.seg(12, 8), { at: [s * xs, Y + 0.008 * k, 0], mat: 'steel', bev: 0.004 * k });
    b.moving('Lamp', [0, Y, 0], [p.swing, 0, 0], () => b.group([0, -drop - top, 0], null, () => {
      b.extrude([[-W / 2, lens], [W / 2, lens], [W / 2, lens + h * 0.35], [W * 0.3, top], [-W * 0.3, top], [-W / 2, lens + h * 0.35]], L, { rot: [0, 90, 0], mat: 'shade', bev: 0.004 * k, smooth: 25 }); quad(b, L * 0.98, W * 0.95, { at: [0, lens - 0.002, 0], rot: [90, 0, 0], mat: 'inside' });
      for (const s of [1, -1]) { b.box(0.022 * k, h + lens * 0.9, W * 1.05, { at: [s * (L / 2 + 0.008 * k), lens * 0.1 + (h + lens * 0.9) / 2, 0], mat: 'case', bev: 0.005 * k }); b.group([s * (L / 2 + 0.019 * k), top * 0.56, 0], [0, s * 90, 0], () => { for (let i = 0; i < 4; i++) quad(b, 0.008 * k, h * 0.5, { at: [(i - 1.5) * 0.022 * k, 0, 0.002], mat: 'dark' }); }); }
      if (!p.broken) b.box(L * 0.985, lens * 1.1, W * 0.9, { at: [0, lens * 0.56, 0], mat: state, bev: 0.006 * k });
      else for (const e of [1, -1]) { const z = e * W * 0.24, r = 0.013 * k, l = e > 0 ? L * 0.97 : L * 0.36; b.cyl(r, l, b.seg(9, 6), { at: [e > 0 ? 0 : -L * 0.485 + l / 2, lens * 0.35, z], rot: [0, 0, 90], mat: 'off', bev: 0 }); if (e < 0) b.group([-L * 0.485 + l, lens * 0.35, z], [0, 0, -90], () => shards(b, q, r, { lo: 0, hi: 75, ry: 3 })); for (const s of [1, -1]) b.box(0.02 * k, lens * 1.4, 0.034 * k, { at: [s * L * 0.485, lens * 0.4, z], mat: 'steel', bev: 0 }); } // bare tubes, one of them snapped
      if (p.guard) { const n = max(3, round(L / k * [5, 8, 13][b.detail])), t = 0.0034 * k; for (let i = 0; i < n; i++) b.sweep([[L * ((i + 0.5) / n - 0.5), lens, W * 0.5], [L * ((i + 0.5) / n - 0.5), -low * 0.8, W * 0.42], [L * ((i + 0.5) / n - 0.5), -low * 0.8, -W * 0.42], [L * ((i + 0.5) / n - 0.5), lens, -W * 0.5]], t, 4, { mat: 'guard', up: [1, 0, 0] }); for (const z of [-0.36, 0, 0.36]) b.box(L * 0.98, t * 1.8, t * 1.8, { at: [0, -low * 0.8, z * W], mat: 'guard', bev: 0 }); }
      for (const s of [1, -1]) { const x = s * xs, y = top + fork; for (const e of [1, -1]) { b.sweep([[x + e * 0.075 * k, top, 0], [x, y, 0]], 0.0042 * k, 4, { mat: 'steel' }); b.box(0.02 * k, 0.014 * k, 0.026 * k, { at: [x + e * 0.075 * k, top + 0.004 * k, 0], mat: 'steel', bev: 0.002 * k }); } b.cyl(0.009 * k, 0.026 * k, b.seg(8, 6), { at: [x, y, 0], mat: 'steel', bev: 0.002 * k }); hanger(b, p.hang, x, y, y + p.drop, k); }
      b.box(0.12 * k, 0.03 * k, 0.07 * k, { at: [0, top + 0.01 * k, 0], mat: 'case', bev: 0.006 * k });
    }));
  },
  flood(b, p, k, q) {
    const W = 0.42 * k * p.wide, H = 0.29 * k, D = 0.075 * k, f = 0.042 * k, spin = hypot(H / 2, D / 2 + f) + 0.025 * k, X = W / 2 + 0.026 * k, t = 0.012 * k;
    const head = (name, x, y, z) => b.moving(name, [x, y, z], [p.aim, 0, 0], () => {
      b.box(W, H, D * 0.5, { at: [0, 0, D * 0.25], mat: 'case', bev: 0.008 * k }); b.group([0, 0, D * 0.02], [-90, 0, 0], () => b.box(W * 0.94, D * 0.56, H * 0.92, { at: [0, D * 0.27, 0], top: [0.8, 0.72], mat: 'case', bev: 0.008 * k })); b.group([0, 0, D / 2], null, () => lampGlass(b, q, p, W, H, f, k));
      const n = [5, 9, 15][b.detail]; for (let i = 0; i < n; i++) b.box(0.007 * k, H * 0.62, D * 0.42, { at: [W * 0.72 * ((i + 0.5) / n - 0.5), 0, -D * 0.62], mat: 'case', bev: 0 }); // cooling fins
      for (const s of [1, -1]) { b.cyl(0.03 * k, 0.02 * k, b.seg(14, 8), { at: [s * (W / 2 + 0.008 * k), 0, 0], rot: [0, 0, 90], mat: 'case', bev: 0.004 * k }); b.cyl(0.024 * k, 0.018 * k, b.seg(12, 6), { at: [s * (X + t * 0.9), 0, 0], rot: [0, 0, 90], mat: 'bolt', bev: 0.004 * k }); }
      if (p.guard) { const g = 0.0042 * k, z1 = D / 2 + f + 0.012 * k, m = [3, 5, 7][b.detail]; for (let i = 0; i < m; i++) b.box(g, H * 0.98, g, { at: [W * 0.9 * ((i + 0.5) / m - 0.5), 0, z1], mat: 'guard', bev: 0 }); for (const v of [-0.47, 0, 0.47]) b.box(W * 0.98, g, g, { at: [0, v * H, z1 + g * 0.8], mat: 'guard', bev: 0 }); for (const s of [1, -1]) for (const v of [-0.47, 0.47]) b.box(g * 2, g * 2, 0.02 * k, { at: [s * W * 0.47, v * H, z1 - 0.006 * k], mat: 'guard', bev: 0 }); }
    });
    // U bracket: its arms run from the pivots along -y to a bar at distance spin
    const yoke = () => { for (const s of [1, -1]) b.box(t, spin + 0.03 * k, 0.042 * k, { at: [s * X, -spin / 2 + 0.012 * k, 0], mat: 'steel', bev: 0.003 * k }); b.box(X * 2 + t, t, 0.042 * k, { at: [0, -spin, 0], mat: 'steel', bev: 0.003 * k }); };
    if (p.mount === 'floor') { const y = spin + t / 2; b.group([0, y, 0], null, yoke); for (const s of [1, -1]) b.stud(0.011 * k, [s * W * 0.25, t, 0], 'y', { mat: 'bolt' }); head('Lamp', 0, y, 0); }
    if (p.mount === 'wall') { const a = p.aim * PI / 180, y = max(0.075 * k, ...[-1, 1].flatMap(s => [-D * 0.85, D / 2 + f + (p.guard ? 0.018 * k : 0)].map(z => z * sin(a) - s * H / 2 * cos(a)))); b.group([0, y, 0], [90, 0, 0], yoke); wallPlate(b, 0.12 * k, 0.15 * k, -spin - t / 2, y, k); conduit(b, y + 0.07 * k, -spin - t / 2 - 0.014 * k, k); head('Lamp', 0, y, 0); }
    if (p.mount === 'tripod') {
      const n = p.heads, h = max(p.h, spin + 0.45 * k), r = 0.014 * k, gap = X * 2 + 0.07 * k, y = h + spin + r; tripod(b, h, r, h * 0.5, h * 0.3); b.cyl(r, h, b.seg(12, 7), { at: [0, h / 2, 0], mat: 'steel', bev: 0 }); b.box(n > 1 ? gap + W * 0.7 : W * 0.5, r * 2, r * 2, { at: [0, h, 0], mat: 'accent', bev: 0.004 * k }); b.cyl(r * 2, r * 2.4, b.seg(12, 8), { at: [0, h * 0.72, 0], mat: 'accent', bev: 0.003 * k }); b.cyl(r * 0.7, r * 4, 7, { at: [0, h * 0.72, r * 2.4], rot: [90, 0, 0], mat: 'dark', bev: 0 });
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap; b.group([x, y, 0], null, yoke); head(n > 1 ? 'Lamp' + (i + 1) : 'Lamp', x, y, 0); }
      b.sweep(rounded(b, [[r, h - r, -r * 1.2], [r * 2.4, h * 0.6, -r * 2], [r * 1.4, h * 0.3, -r * 2.2], [r * 2, r * 0.6, -r * 5], [h * 0.22, r * 0.6, -h * 0.2]], 0.1 * k), 0.006 * k, b.seg(6, 4), { mat: 'dark', up: [0, 0, 1] });
    }
  },
  box(b, p, k, q) {
    const W = 0.34 * k * p.wide, H = 0.24 * k, D = 0.17 * k, A = [D * 0.6, 0.012 * k], C = [D * 0.94, H * 0.72], L = hypot(C[0] - A[0], C[1] - A[1]), g = Math.atan2(C[1] - A[1], C[0] - A[0]) * 180 / PI;
    b.extrude([[0, 0], [D * 0.58, 0], A, C, [D * 1.12, H * 0.74], [D * 1.12, H * 0.84], [D * 0.9, H], [0, H]], W, { rot: [0, -90, 0], mat: 'shade', bev: 0.007 * k, smooth: 25 });
    b.group([0, (A[1] + C[1]) / 2, (A[0] + C[0]) / 2], [90 - g, 0, 0], () => { lampGlass(b, q, p, W * 0.92, L * 0.95, 0.024 * k, k); if (p.guard) { const t = 0.0042 * k, m = [3, 5, 7][b.detail]; for (let i = 0; i < m; i++) b.box(t, L * 0.95, t, { at: [W * 0.84 * ((i + 0.5) / m - 0.5), 0, 0.032 * k], mat: 'guard', bev: 0 }); for (const v of [-0.42, 0.42]) b.box(W * 0.9, t, 0.014 * k, { at: [0, v * L, 0.028 * k], mat: 'guard', bev: 0 }); } });
    for (const s of [1, -1]) { b.group([s * W / 2, H * 0.62, D * 0.36], [0, s * 90, 0], () => { for (let i = 0; i < 4; i++) quad(b, D * 0.4, 0.007 * k, { at: [0, (i - 1.5) * 0.017 * k, 0.002], mat: 'dark' }); }); b.cyl(0.01 * k, 0.012 * k, 6, { at: [s * W * 0.42, H * 0.79, D * 1.125], rot: [90, 0, 0], mat: 'bolt', bev: 0.002 * k, smooth: 25 }); }
    b.box(W * 0.86, H * 0.9, 0.02 * k, { at: [0, H * 0.5, -0.008 * k], mat: 'steel', bev: 0.004 * k }); conduit(b, H, -0.018 * k, k);
  },
  round(b, p, k, q) {
    const R = 0.135 * k * p.wide, y = R * 1.3, n = b.seg(26, 14), z = 0.05 * k, r = R * 0.8;
    b.group([0, y, 0], [90, 0, 0], () => { // the wall is below, the lamp looks up along y
      b.lathe(PS.chamfer([[R * 0.9, 0], [R, 0.012 * k], [R, z * 0.8], [R * 0.93, z], [r, z]], b.bev(0.004 * k)), n, { mat: 'case', caps: 'bottom', smooth: 40 }); b.decal(circle(r * 1.01, n), { at: [0, z - 0.004 * k, 0], rot: [-90, 0, 0], mat: 'inside' });
      for (let i = 0; i < 4; i++) b.group([0, 0, 0], [0, i * 90 + 45, 0], () => { b.box(0.05 * k, z * 0.72, 0.05 * k, { at: [0, z * 0.36, R * 1.03], mat: 'case', bev: 0.009 * k }); b.stud(0.013 * k, [0, z * 0.72, R * 1.05], 'y', { mat: 'bolt', always: true }); });
      if (p.broken) { b.group([0, z, 0], null, () => shards(b, q, r, { lo: 0, hi: 62, ry: 0.62 })); b.box(0.05 * k, 0.03 * k, 0.05 * k, { at: [0, z + 0.008 * k, 0], mat: 'steel', bev: 0.004 * k }); b.group([0, z + 0.02 * k, 0], [180, 0, 0], () => hangingBulb(b, q, p, 0.022 * k)); }
      else ball(b, r, { at: [0, z, 0], from: 0, ry: 0.62, seg: 26, mat: p.on ? 'light' : 'off' });
      b.ring(r * 1.04, 0.007 * k, n, b.detail ? 6 : 4, { at: [0, z, 0], mat: 'shade' }); if (p.guard) b.group([0, z, 0], [180, 0, 0], () => basket(b, r * 1.12, r * 0.74, 0.0052 * k));
    });
    conduit(b, y + R * 0.97, 0, k);
  }
};
{
  const on = (c, ...l) => Object.assign(c, { when: p => l.includes(p.type) });
  prop({
    id: 'indlamp', name: 'Industrial lamp', cat: 'Industrial', style: { wonk: 0, wear: 0, grad: 0.3, edge: 0.45 },
    params: [S('type', 'Type', { dome: 'Hanging dome', arm: 'Wall lamp on an arm', bar: 'Hanging light bar', flood: 'Floodlight', box: 'Wall box light', round: 'Round wall light' }, 'dome'), R('size', 'Size', 0.5, 2.5, 0.05, 1, '×'), R('wide', 'Width', 0.7, 1.8, 0.05, 1, '×'),
      on(S('hang', 'Hanging from', { rod: 'Rod', cable: 'Cable', chain: 'Chain' }, 'rod'), 'dome', 'bar'), on(R('drop', 'Hanging length', 0.05, 3, 0.05, 0.5, 'm'), 'dome', 'bar'), on(R('swing', 'Swing', -45, 45, 1, 0, '°'), 'dome', 'bar'), on(R('reach', 'Arm length', 0.7, 2, 0.05, 1, '×'), 'arm'),
      on(S('mount', 'Mounting', { floor: 'Floor bracket', wall: 'Wall bracket', tripod: 'Tripod' }, 'floor'), 'flood'), Object.assign(R('h', 'Stand height', 0.5, 3, 0.05, 1.5, 'm'), { when: p => p.type === 'flood' && p.mount === 'tripod' }), Object.assign(R('heads', 'Lamps', 1, 3, 1, 2), { when: p => p.type === 'flood' && p.mount === 'tripod' }), on(R('aim', 'Aim down', -90, 90, 1, 0, '°'), 'flood'),
      T('guard', 'Wire guard', false), T('broken', 'Broken', false), Object.assign(T('on', 'Switched on', true), { when: p => !p.broken })],
    colors: { shade: ['Shade', '#2f7a62', 0.4, 0.15], inside: ['Reflector', '#f3f1e6', 0.6], case: ['Housing', '#4a555c', 0.5, 0.4], light: ['Light', '#ffdf8e', 0.3, 0, 2], off: ['Glass, off', '#cfdadb', 0.15], steel: ['Metal', '#87939a', 0.4, 0.7], guard: ['Wire guard', '#c3cbcf', 0.35, 0.8], accent: ['Tripod clamps', '#f0b52e', 0.5, 0.1], feed: ['Dead lamp', '#c9a24a', 0.6], dark: ['Cables and dark parts', '#2b3136', 0.8], bolt: ['Bolts', '#c5ccd0', 0.3, 0.8] },
    make(b, p) { FIXTURE[p.type](b, p, p.size, b.fork()); if (p.type !== 'dome' && p.type !== 'bar' && !(p.type === 'flood' && p.mount === 'wall')) PS.drop(b); }
  });
}

/* ---------- street light ---------- */
/* The pole stands on the y axis. Arms and lamp heads are built along +z and turned round it, the first one to +x. */
{
  const seven = { road: 'Road light, curved arm', led: 'Modern LED light', lantern: 'Old town lantern', globe: 'Park globe light', wood: 'Wooden pole', solar: 'Solar light', flood: 'Yard floodlights' };
  const on = (c, ...l) => Object.assign(c, { when: p => l.includes(p.type) }), topped = p => p.type === 'lantern' || p.type === 'globe', yawOf = (i, n) => 90 + 360 * i / n;
  /* Lamp head number i of n at height y, reach away from the pole, its tip raised by tilt degrees. */
  const head = (b, i, n, reach, y, tilt, fn) => { const a = yawOf(i, n) * PI / 180; b.moving(n > 1 ? 'Lamp' + (i + 1) : 'Lamp', [sin(a) * reach, y, cos(a) * reach], [-tilt, yawOf(i, n), 0], fn); };
  const arms = (b, n, fn) => { for (let i = 0; i < n; i++) b.group([0, 0, 0], [0, yawOf(i, n), 0], () => fn(i)); };
  /* Steel foot of a round (sides = 0) or square pole of radius r: base plate, anchor bolts, thicker sleeve and service door. Returns the top of the sleeve. */
  const steelFoot = (b, r, y, h, square) => {
    const t = r * 0.26, w = r * 4.4, H = min(1.1, h * 0.17), R = r * 1.28, n = b.seg(18, 10); b.box(w, t, w, { at: [0, y + t / 2, 0], mat: 'steel', bev: t * 0.2 });
    for (const s of [1, -1]) for (const e of [1, -1]) { const at = [s * w * 0.39, y + t, e * w * 0.39]; b.cyl(r * 0.3, r * 0.2, 6, { at: [at[0], at[1] + r * 0.1, at[2]], mat: 'bolt', bev: 0, smooth: 25 }); if (b.detail) b.cyl(r * 0.15, r * 0.5, 7, { at: [at[0], at[1] + r * 0.25, at[2]], mat: 'bolt', bev: 0 }); }
    if (b.detail) for (let i = 0; i < 4; i++) b.group([0, y + t, 0], [0, i * 90, 0], () => b.extrude([[R * 0.9, 0], [w * 0.47, 0], [w * 0.47, r * 0.2], [R * 0.9, r * 1.5]], r * 0.16, { rot: [0, -90, 0], mat: 'pole', bev: 0 }));
    if (square) b.box(R * 2, H, R * 2, { at: [0, y + t + H / 2, 0], mat: 'pole', bev: r * 0.14 }); else b.lathe([[R, y + t], [R, y + t + H], [r * 0.9, y + t + H + r * 0.7]], n, { mat: 'pole', convex: true, smooth: 40 });
    const dh = H * 0.42, dw = r * (square ? 1.5 : 1.15), z = square ? R : R * 0.93; b.group([0, y + t + H * 0.58, z], null, () => {
      b.box(dw, dh, r * 0.3, { mat: 'pole', tint: 1, bev: r * 0.05 }); const f = r * 0.15 + 0.0015; for (const e of [1, -1]) b.stud(r * 0.09, [0, e * dh * 0.42, r * 0.15], 'z', { mat: 'bolt' });
      const m = min(dw * 0.72, dh * 0.4); b.decal([[-m / 2, -m * 0.43], [m / 2, -m * 0.43], [0, m * 0.43]], { at: [0, dh * 0.06, f], mat: 'sign' }); PS.mark(b, 'bolt', m * 0.5, { at: [0, dh * 0.06 - m * 0.13, f + 0.0015], mat: 'dark' });
    });
    return y + t + H;
  };
  /* Pane of glass between four corners, counter-clockwise seen from outside. A broken one keeps a jagged rim. */
  const pane = (b, q, P, mat, broken) => {
    if (!broken) { b.push(P, [{ v: [0, 1, 2, 3] }], { over: true, mat }); return; }
    const m = 3, O = [], V = [], F = [], u = q.range(0.4, 0.6), c = PS.add(PS.mul(PS.add(P[0], P[1]), u / 2), PS.mul(PS.add(P[2], P[3]), (1 - u) / 2)); for (let i = 0; i < 4; i++) for (let j = 0; j < m; j++) O.push([0, 1, 2].map(e => lerp(P[i][e], P[(i + 1) % 4][e], j / m)));
    for (const o of O) { const k = q.range(0.12, 0.62); V.push(o, o.map((x, e) => lerp(x, c[e], k))); }
    for (let i = 0; i < O.length; i++) { const j = (i + 1) % O.length, f = [i * 2, j * 2, j * 2 + 1, i * 2 + 1]; F.push({ v: f }, { v: f.slice().reverse() }); } b.push(V, F, { over: true, mat });
  };
  /* Rounded housing with a glass bowl below, for road lights. */
  const cobra = (b, q, p, s, r) => {
    const n = b.seg(20, 10), pw = x => Math.sign(x) * pow(abs(x), 0.8), down = [0, 0.46 * s, 0.05 * s];
    b.group([0, 0, 0], [90, 0, 0], () => { // y runs along the lamp, z is down
      b.cyl(r * 1.25, 0.14 * s, b.seg(12, 8), { at: [0, -0.01 * s, 0], mat: 'steel', bev: 0.008 * s });
      loft(b, [[0.02, 0.042, 0.04, 0.04], [0.09, 0.052, 0.052, 0.044], [0.2, 0.108, 0.078, 0.05], [0.33, 0.148, 0.1, 0.055], [0.58, 0.156, 0.094, 0.055], [0.7, 0.13, 0.074, 0.052], [0.755, 0.085, 0.045, 0.04], [0.77, 0.05, 0.026, 0.026]].map(([y, w, up, lo]) => Array.from({ length: n }, (_, j) => { const t = PI * 2 * j / n, c = pw(cos(t)); return [pw(sin(t)) * w * s, y * s, c * (c > 0 ? lo : up) * s]; })), { mat: 'case', smooth: 50 });
      b.group(down, [90, 0, 0], () => {
        const z = [0.122 * s, 0.088 * s, 0.2 * s]; b.ring(1.02, 0.07, b.seg(24, 12), b.detail ? 6 : 4, { at: [0, 0.003 * s, 0], scale: [z[0], 0.17 * s, z[2]], mat: 'steel' });
        if (!p.broken) ball(b, 1, { at: [0, 0.004 * s, 0], from: 0, seg: 22, scale: z, mat: p.on ? 'light' : 'off' });
        else { b.decal(circle(1, b.seg(22, 12)), { at: [0, 0.008 * s, 0], rot: [-90, 0, 0], scale: [z[0], z[2], 1], mat: 'inside' }); shards(b, q, 1, { at: [0, 0.004 * s, 0], lo: 0, hi: 62, scale: z }); b.group([0, 0.004 * s, 0], [180, 0, 0], () => hangingBulb(b, q, p, 0.026 * s)); }
      });
      for (const e of [1, -1]) b.box(0.012 * s, 0.05 * s, 0.03 * s, { at: [e * 0.15 * s, 0.4 * s, 0.018 * s], mat: 'steel', bev: 0.003 * s }); // latches
    });
    b.cyl(0.03 * s, 0.03 * s, b.seg(12, 8), { at: [0, 0.1 * s, 0.4 * s], mat: 'dark', bev: 0 }); ball(b, 0.029 * s, { at: [0, 0.114 * s, 0.4 * s], from: 0, rings: 2 + b.detail, seg: 12, mat: 'dark' }); // light sensor
  };
  /* Flat housing with cooling fins on top and a window of LEDs below. */
  const slim = (b, q, p, s, r) => b.group([0, 0, 0], [90, 0, 0], () => {
    const W = 0.29 * s, L = 0.64 * s, T = 0.05 * s, c = 0.035 * s, w = W * 0.84, h = L * 0.66, d = 0.014 * s, yc = L * 0.58;
    b.box(r * 2.3, 0.12 * s, r * 2.3, { at: [0, 0.03 * s, 0], mat: 'steel', bev: 0.006 * s });
    b.extrude([[-0.055 * s, 0], [0.055 * s, 0], [W / 2, 0.13 * s], [W / 2, L - c], [W / 2 - c, L], [c - W / 2, L], [-W / 2, L - c], [-W / 2, 0.13 * s]], T, { mat: 'case', bev: 0.008 * s });
    const n = [4, 7, 11][b.detail]; for (let i = 0; i < n; i++) b.box(0.007 * s, L * 0.6, 0.026 * s, { at: [W * 0.8 * ((i + 0.5) / n - 0.5), yc, -T / 2 - 0.01 * s], mat: 'case', bev: 0 });
    b.group([0, yc, T / 2 - 0.002 * s], null, () => { lampGlass(b, q, p, w, h, d, s * 0.75); if (p.broken) return; const f = 0.0135 * s, t = 0.006 * s; b.box(t, h - f * 2, t, { at: [0, 0, d * 0.72], mat: 'case', bev: 0 }); for (let i = 1; i < 5; i++) b.box(w - f * 2, t, t, { at: [0, (h - f * 2) * (i / 5 - 0.5), d * 0.72], mat: 'case', bev: 0 }); });
  });
  /* Four-sided glass lantern that stands on y = 0 and is 0.66 s tall. */
  const lantern = (b, q, p, s) => {
    const y0 = 0.1 * s, y1 = 0.44 * s, r0 = 0.12 * s, r1 = 0.19 * s, t = 0.0095 * s, four = { phase: 45, mat: 'case', smooth: 20 }, at = (i, r, y) => { const a = (45 + 90 * i) * PI / 180; return [sin(a) * r, y, cos(a) * r]; }, mix = (A, B, u) => [0, 1, 2].map(e => lerp(A[e], B[e], u));
    b.cyl(0.032 * s, 0.06 * s, b.seg(12, 8), { at: [0, 0.03 * s, 0], mat: 'case', bev: 0.004 * s }); b.lathe([[0.035 * s, 0.05 * s], [r0 * 1.14, 0.08 * s], [r0 * 1.14, y0]], 4, four);
    for (let i = 0; i < 4; i++) {
      const A = at(i, r0, y0), B = at(i + 1, r0, y0), C = at(i + 1, r1, y1), D = at(i, r1, y1); pane(b, q, [A, B, C, D], p.on && !p.broken ? 'light' : 'off', p.broken && (!i || q.chance(0.7)));
      b.sweep([A, D], t, 4, { mat: 'case' }); if (b.detail) { b.sweep([mix(A, B, 0.5), mix(D, C, 0.5)], t * 0.55, 4, { mat: 'case' }); b.sweep([mix(A, D, 0.7), mix(B, C, 0.7)], t * 0.55, 4, { mat: 'case' }); }
    }
    b.ring(r1, t * 1.3, 4, 4, Object.assign({ at: [0, y1, 0] }, four)); if (p.broken) b.group([0, y0, 0], [180, 0, 0], () => hangingBulb(b, q, p, 0.034 * s));
    b.lathe([[r1 * 1.02, y1], [r1 * 1.2, y1 + 0.006 * s], [r1 * 1.2, y1 + 0.022 * s, 1], [r1 * 0.72, y1 + 0.088 * s], [r1 * 0.42, y1 + 0.112 * s]], 4, four); b.lathe([[r1 * 0.34, y1 + 0.1 * s], [r1 * 0.34, y1 + 0.145 * s], [r1 * 0.5, y1 + 0.148 * s, 1], [r1 * 0.5, y1 + 0.158 * s], [0.014 * s, y1 + 0.182 * s]], 4, four);
    if (b.detail) for (let i = 0; i < 4; i++) { const c = at(i, r1 * 1.16, y1 + 0.02 * s); ball(b, 0.013 * s, { at: [c[0], c[1] + 0.008 * s, c[2]], seg: 8, rings: 4, mat: 'case' }); }
    ball(b, 0.02 * s, { at: [0, y1 + 0.196 * s, 0], seg: 10, rings: 5, mat: 'case' }); b.cyl(0.008 * s, 0.03 * s, 6, { r2: 0.002 * s, at: [0, y1 + 0.225 * s, 0], mat: 'case', bev: 0 });
  };
  /* White glass ball that stands on y = 0 and is 0.4 s tall. */
  const opal = (b, q, p, s) => {
    const r = 0.165 * s, y = 0.055 * s + r * 0.94, n = b.seg(16, 9); b.lathe([[0.04 * s, 0], [0.082 * s, 0.028 * s], [0.082 * s, 0.062 * s, 1], [0.07 * s, 0.07 * s]], n, { mat: 'case', smooth: 35 });
    if (p.broken) { shards(b, q, r, { at: [0, y, 0], lo: -66, hi: 38 }); b.group([0, 0.07 * s, 0], [180, 0, 0], () => hangingBulb(b, q, p, 0.032 * s)); return; }
    ball(b, r, { at: [0, y, 0], seg: 22, mat: p.on ? 'light' : 'off' }); b.lathe([[0.062 * s, y + r * 0.92], [0.058 * s, y + r * 0.98, 1], [0.02 * s, y + r * 1.07], [0.012 * s, y + r * 1.16], [0, y + r * 1.18]], n, { mat: 'case', smooth: 40 });
  };
  /* Enamel dish that hangs from y = 0. */
  const dish = (b, q, p, s) => {
    const R = 0.25 * s, y = -0.21 * s; b.lathe([[0.05 * s, -0.12 * s], [0.058 * s, -0.05 * s], [0.045 * s, -0.01 * s, 1], [0.03 * s, 0.012 * s]], b.seg(16, 9), { mat: 'case', smooth: 40 });
    b.group([0, y, 0], null, () => shadeShell(b, [[R * 1.02, 0], [R * 1.02, 0.012 * s, 1], [R * 0.95, 0.02 * s], [R * 0.62, 0.05 * s], [R * 0.36, 0.085 * s], [0.052 * s, 0.112 * s]], 0.007 * s)); b.group([0, -0.105 * s, 0], null, () => hangingBulb(b, q, p, 0.042 * s));
  };
  /* Floodlight on a bracket, facing +z; its pivot is the origin. */
  const flood = (b, q, p, s) => {
    const W = 0.46 * s, H = 0.34 * s, D = 0.08 * s, f = 0.035 * s; b.box(W, H, D * 0.6, { at: [0, 0, D * 0.2], mat: 'case', bev: 0.009 * s }); b.box(W * 0.62, H * 0.55, D, { at: [0, 0, -D * 0.5], mat: 'case', bev: 0.012 * s });
    b.group([0, 0, D / 2], null, () => lampGlass(b, q, p, W, H, f, s)); const n = [4, 7, 11][b.detail]; for (let i = 0; i < n; i++) b.box(0.008 * s, H * 0.8, D * 0.9, { at: [W * 0.8 * ((i + 0.5) / n - 0.5), 0, -D * 0.45], mat: 'case', bev: 0 });
    b.box(W * 1.04, 0.012 * s, D * 1.3, { at: [0, H / 2 + 0.006 * s, D * 0.7], mat: 'case', bev: 0 }); for (const e of [1, -1]) b.cyl(0.03 * s, 0.024 * s, b.seg(12, 7), { at: [e * (W / 2 + 0.03 * s), 0, 0], rot: [0, 0, 90], mat: 'bolt', bev: 0.004 * s });
  };
  /* Climbing steps, left and right in turn. */
  const pegs = (b, y0, y1, rad) => { const n = floor((y1 - y0) / 0.42); for (let i = 0; i < n; i++) { const y = y0 + i * 0.42, s = i % 2 ? 1 : -1, r = rad(y), l = 0.15; b.cyl(0.011, l + r * 0.3, b.seg(7, 5), { at: [0, y, s * (r * 0.85 + l / 2)], rot: [90, 0, 0], mat: 'steel', bev: 0 }); b.cyl(0.018, 0.012, b.seg(8, 6), { at: [0, y, s * (r + l)], rot: [90, 0, 0], mat: 'steel', bev: 0 }); } };

  /* Arms of lanterns and globes sag no deeper than those of this length. */
  const DROOP = 0.9;
  /* The least height at which nothing touches the ground. */
  const least = p => {
    const s = p.size, V = p.heads > 1 ? min(max(p.reach, 0.25 * s + 0.05), DROOP) : 0, two = p.heads > 2 ? s : 0;
    return { lantern: 0.675 * s + 0.5 * two + 0.6 * V + 1.1, globe: 0.405 * s + 0.36 * two + 0.5 * V + 0.7, wood: 1.6 + 0.2 * s, flood: (0.25 * s + 0.35 * max(0.6 * p.heads, 0.5) * s + 0.8) / 0.8 }[p.type] || (p.reach * Math.tan(max(p.tilt, 0) * PI / 180) + 0.9 + (p.type === 'solar' ? 0.4 * s : 0)) / 0.8;
  };

  /* Each returns { rad, free: [lowest, highest] height of bare pole that a banner or bands can use }. */
  const POLE = {
    road(b, p, y0, q) {
      const { h, reach: R, heads: n, size: s } = p, r = (0.055 + 0.006 * h) * p.thick, r1 = r * 0.62, a = p.tilt * PI / 180, rise = min(max(R * 0.62, R * Math.tan(a) + 0.35), (h - y0) * 0.55), yp = h - rise, yc = max(h - R * Math.tan(a), yp + 0.05), c = steelFoot(b, r, y0, h), rad = y => lerp(r, r1, clamp((y - y0) / (yp - y0), 0, 1)), end = min(r1 * 0.7, 0.036 * s);
      b.cyl(r, yp - y0, b.seg(18, 10), { r2: r1, at: [0, (yp + y0) / 2, 0], mat: 'pole', bev: 0 }); arms(b, n, () => b.sweep(bezier(b, [0, yp - 0.02, 0], [0, yc, 0], [0, h, R]), t => lerp(r1 * (n > 1 ? 0.86 : 1), end, t), b.seg(14, 8), { mat: 'pole', up: [1, 0, 0] }));
      b.cyl(r1 * 1.3, r1 * 2.2, b.seg(18, 10), { at: [0, yp, 0], mat: n > 1 ? 'steel' : 'pole', bev: r1 * 0.2 }); for (let i = 0; i < n; i++) head(b, i, n, R, h, p.tilt, () => cobra(b, q, p, s, end)); return { rad, free: [c, yp - r1 * 1.4] };
    },
    led(b, p, y0, q) {
      const { h, heads: n, size: s } = p, r = (0.05 + 0.005 * h) * p.thick, a = p.tilt * PI / 180, R = p.reach, ya = h - R * Math.tan(a), t = min(r * 0.62, 0.05 * s), c = steelFoot(b, r, y0, h, true), top = ya + r * 1.1, rad = y => r * lerp(1, 0.72, clamp((y - y0) / (top - y0), 0, 1));
      b.box(r * 2, top - y0, r * 2, { at: [0, (top + y0) / 2, 0], top: [0.72, 0.72], mat: 'pole', bev: r * 0.16 }); b.box(r * 1.62, r * 0.24, r * 1.62, { at: [0, top + r * 0.08, 0], mat: 'steel', bev: r * 0.06 });
      const L = R / cos(a); arms(b, n, () => b.group([0, ya, 0], [-p.tilt, 0, 0], () => { b.box(t * 1.5, t * 2, L, { at: [0, 0, L / 2], mat: 'pole', bev: t * 0.2 }); b.box(t * 2.1, t * 2.7, r * 0.5, { at: [0, 0, r * 0.9], mat: 'steel', bev: t * 0.15 }); }));
      for (let i = 0; i < n; i++) head(b, i, n, R, h, p.tilt, () => slim(b, q, p, s, t)); return { rad, free: [c, ya - r * 1.6], square: true };
    },
    solar(b, p, y0, q) {
      const { h, heads: n, size: s } = p, r = (0.055 + 0.006 * h) * p.thick, a = p.tilt * PI / 180, R = p.reach, ya = h - R * Math.tan(a), t = min(r * 0.6, 0.036 * s), c = steelFoot(b, r, y0, h), w = 1.15 * s, l = 0.68 * s, lean = 30, up = l / 2 * sin(lean * PI / 180), top = max(h, ya) + 0.2 * s + up, rad = y => r * lerp(1, 0.7, clamp((y - y0) / (top - y0), 0, 1)), m = b.seg(18, 10);
      b.cyl(r, top - y0, m, { r2: r * 0.7, at: [0, (top + y0) / 2, 0], mat: 'pole', bev: 0 }); const L = R / cos(a); arms(b, n, () => b.group([0, ya, 0], [-p.tilt, 0, 0], () => b.cyl(t, L, b.seg(12, 7), { at: [0, 0, L / 2], rot: [90, 0, 0], mat: 'pole', bev: 0 }))); b.cyl(rad(ya) * 1.35, t * 4, m, { at: [0, ya, 0], mat: 'steel', bev: r * 0.1 });
      for (let i = 0; i < n; i++) head(b, i, n, R, h, p.tilt, () => slim(b, q, p, s, t));
      b.cyl(r * 0.95, 0.09 * s, m, { at: [0, top - 0.02 * s, 0], mat: 'steel', bev: r * 0.1 }); b.moving('Panel', [0, top + 0.06 * s, 0], [lean - 90, 0, 0], () => { solarModule(b, q, w, l, 6); const z = -MODULE / 2 - 0.018 * s; for (const e of [1, -1]) b.box(0.035 * s, l * 0.8, 0.036 * s, { at: [e * w * 0.2, 0, z], mat: 'steel', bev: 0.004 * s }); b.box(w * 0.5, 0.06 * s, 0.03 * s, { at: [0, 0, z - 0.03 * s], mat: 'steel', bev: 0.004 * s }); });
      const yb = lerp(c, ya, 0.72), H = 0.42 * s, z = -rad(yb) - 0.09 * s; b.box(0.27 * s, H, 0.16 * s, { at: [0, yb, z], mat: 'case', bev: 0.012 * s }); b.box(0.3 * s, 0.02 * s, 0.19 * s, { at: [0, yb + H / 2, z], mat: 'case', bev: 0.004 * s }); // battery box on the back
      for (const e of [1, -1]) b.cyl(rad(yb) * 1.08 + 0.004, 0.03 * s, m, { at: [0, yb + e * H * 0.3, 0], mat: 'steel', bev: 0 }); b.group([0, yb, z - 0.08 * s], [0, 180, 0], () => { b.box(0.22 * s, H * 0.84, 0.012 * s, { mat: 'case', tint: 1, bev: 0.004 * s }); b.box(0.018 * s, 0.05 * s, 0.02 * s, { at: [0.08 * s, 0, 0.012 * s], mat: 'dark', bev: 0 }); PS.mark(b, 'bolt', 0.11 * s, { at: [-0.02 * s, H * 0.18, 0.008 * s], mat: 'sign' }); });
      const x = 0.05 * s, zr = y => -rad(y) - 0.012 * s; b.sweep(rounded(b, [[x, yb + H / 2 - 0.01, z], [x, yb + H / 2 + 0.12 * s, z], [0, yb + H / 2 + 0.25 * s, zr(yb)], [0, top - 0.12 * s, zr(top)], [0, top + 0.03 * s, zr(top) - 0.03 * s]], 0.1 * s), 0.009 * s, b.seg(6, 4), { mat: 'dark', up: [1, 0, 0] });
      return { rad, free: [c, min(yb - H * 0.7, ya - 0.1)] };
    },
    lantern(b, p, y0, q) {
      const { heads: n, size: s, thick: k } = p, yt = p.h - 0.675 * s, H = yt - y0, u = clamp(H / 3, 0.35, 1.5), m = b.seg(18, 10), fine = b.detail > 0, side = n > 1 ? max(1, n === 2 ? 2 : n - 1) : 0, crown = n !== 2, ys = n === 2 ? yt : yt - 0.5 * s, R = max(p.reach, 0.25 * s + 0.05), V = min(R, DROOP), P = l => l.map(v => [v[0] * k, y0 + v[1] * u].concat(v.slice(2)));
      b.lathe(P([[0.175, 0], [0.175, 0.05, 1], [0.152, 0.07], [0.152, 0.4], [0.17, 0.42, 1], [0.17, 0.455, 1], [0.12, 0.52]]), 8, { phase: 22.5, mat: 'pole', convex: true, smooth: 25 }); if (fine) for (let i = 0; i < 8; i++) b.group([0, y0 + 0.235 * u, 0], [0, i * 45, 0], () => b.box(0.078 * k, 0.25 * u, 0.016 * k, { at: [0, 0, 0.14 * k], mat: 'pole', tint: 1, bev: 0.004 * k }));
      b.lathe(P([[0.112, 0.5], [0.126, 0.54], [0.126, 0.57], [0.095, 0.62], [0.074, 0.78], [0.092, 0.81], [0.092, 0.84], [0.06, 0.88]]), m, { mat: 'pole', smooth: 45 });
      const a = y0 + 0.86 * u, e = yt - 0.14 * u, rad = y => k * lerp(0.06, 0.04, clamp((y - a) / (e - a), 0, 1)), f = [8, 20, 32][b.detail]; b.lathe([[rad(a), a], [rad(e), e]], f, { mat: 'pole', smooth: fine ? 20 : 50, rFn: (t, y, r, i, j) => (fine && j % 2 ? r * 0.86 : r) }); // fluted shaft
      const ring = (y, w) => b.lathe([[rad(y) * 0.95, y - w * 0.9], [rad(y) * 1.4, y - w * 0.35], [rad(y) * 1.4, y + w * 0.35], [rad(y) * 0.95, y + w * 0.9]], m, { mat: 'pole', smooth: 40 }), cap = (y, w) => b.lathe([[0.036 * k, y - 0.17 * u], [0.055 * k, y - 0.14 * u], [0.042 * k, y - 0.105 * u], [0.042 * k, y - 0.07 * u], [w, y - 0.02 * u, 1], [w, y]], m, { mat: 'pole', smooth: 40 });
      const low = side ? ys - 0.3 * V : yt - 0.36 * u; ring(lerp(a, low, 0.42), 0.035 * u); cap(yt, 0.07 * k);
      if (crown) b.moving(side ? 'LampTop' : 'Lamp', [0, yt, 0], [0, 0, 0], () => lantern(b, q, p, s)); else { b.lathe([[0.05 * k, yt], [0.03 * k, yt + 0.04 * u], [0.055 * k, yt + 0.09 * u], [0.055 * k, yt + 0.12 * u], [0.02 * k, yt + 0.17 * u], [0.012 * k, yt + 0.26 * u], [0, yt + 0.3 * u]], m, { mat: 'pole', smooth: 50 }); }
      if (!side) { const y = yt - 0.3 * u, l = 0.24 * max(k, 0.8); b.cyl(0.013 * k, l * 2, b.seg(9, 6), { at: [0, y, 0], rot: [0, 0, 90], mat: 'pole', bev: 0 }); for (const s of [1, -1]) ball(b, 0.024 * k, { at: [s * l, y, 0], seg: 10, rings: 5, mat: 'pole' }); ring(y, 0.03 * u); } // bar to rest a ladder on
      else {
        const ya = ys - 0.14 * V, w = 0.02 * k, c = [8, 14, 26][b.detail]; ring(ya + 0.02 * V, 0.04 * u); ring(ys - 0.42 * V, 0.03 * u);
        arms(b, side, () => {
          b.sweep(rounded(b, [[0, ya + 0.02 * V, 0], [0, ya - 0.24 * V, R * 0.52], [0, ya - 0.12 * V, R], [0, ys + 0.004, R]], 0.4 * V), w, b.seg(10, 6), { mat: 'pole', up: [1, 0, 0] }); b.lathe([[w, ys - 0.05 * s], [0.055 * s, ys - 0.015 * s, 1], [0.055 * s, ys + 0.004 * s]], b.seg(14, 8), { at: [0, 0, R], mat: 'pole', smooth: 40 });
          b.sweep(Array.from({ length: c + 1 }, (_, i) => { const t = i / c, g = (-150 + 560 * t) * PI / 180, r = V * lerp(0.2, 0.035, t); return [0, ys - 0.35 * V + sin(g) * r, V * 0.215 + cos(g) * r]; }), w * 0.62, b.seg(7, 4), { mat: 'pole', up: [1, 0, 0] }); // scroll
        });
        for (let i = 0; i < side; i++) { const g = yawOf(i, side) * PI / 180; b.moving('Lamp' + (i + 1), [sin(g) * R, ys, cos(g) * R], [0, yawOf(i, side), 0], () => lantern(b, q, p, s)); }
      }
      return { rad, free: [a, side ? ys - 0.7 * V : yt - 0.42 * u] };
    },
    globe(b, p, y0, q) {
      const { heads: n, size: s, thick: k } = p, yt = p.h - 0.405 * s, u = clamp((yt - y0) / 3, 0.4, 1.4), m = b.seg(18, 10), side = n > 1 ? max(1, n === 2 ? 2 : n - 1) : 0, crown = n !== 2, ys = n === 2 ? yt : yt - 0.36 * s, R = max(p.reach, 0.21 * s + 0.05 * k), V = min(R, DROOP), rad = y => k * lerp(0.055, 0.04, clamp((y - y0) / (yt - y0), 0, 1)), ring = (y, w) => b.cyl(rad(y) * 1.3, w, m, { at: [0, y, 0], mat: 'pole', bev: w * 0.25 });
      b.lathe([[0.15, 0], [0.15, 0.03, 1], [0.128, 0.05], [0.112, 0.1], [0.075, 0.3], [0.068, 0.42], [0.08, 0.44, 1], [0.08, 0.475, 1], [0.05, 0.5]].map(v => [v[0] * k, y0 + v[1] * u].concat(v.slice(2))), m, { mat: 'pole', smooth: 40 }); for (let i = 0; i < 4; i++) { const g = PI / 2 * (i + 0.5); b.stud(0.014 * k, [sin(g) * 0.137 * k, y0 + 0.042 * u, cos(g) * 0.137 * k], 'y', { mat: 'bolt' }); }
      const tip = crown ? yt : ys - 0.2 * V; b.cyl(rad(y0), tip - y0, m, { r2: rad(tip), at: [0, (tip + y0) / 2, 0], mat: 'pole', bev: 0 });
      if (crown) { ring(yt - 0.05 * u, 0.03 * u); b.moving(side ? 'LampTop' : 'Lamp', [0, yt, 0], [0, 0, 0], () => opal(b, q, p, s)); }
      if (side) {
        const ya = ys - 0.42 * V, w = 0.022 * k; ring(ya, 0.09 * u); if (!crown) ball(b, rad(tip) * 1.25, { at: [0, tip, 0], seg: 14, mat: 'pole' }); arms(b, side, () => b.sweep(rounded(b, [[0, ya, 0], [0, ya, R], [0, ys + 0.01, R]], 0.4 * V), w, b.seg(10, 6), { mat: 'pole', up: [1, 0, 0] }));
        for (let i = 0; i < side; i++) { const g = yawOf(i, side) * PI / 180; b.moving('Lamp' + (i + 1), [sin(g) * R, ys, cos(g) * R], [0, yawOf(i, side), 0], () => opal(b, q, p, s)); }
      }
      return { rad, free: [y0 + 0.5 * u, side ? ys - 0.55 * V : yt - 0.1 * u] };
    },
    wood(b, p, y0, q) {
      const { h, reach: R, heads: n, size: s } = p, r = (0.075 + 0.006 * h) * p.thick, top = h + (p.cross ? 0.95 : 0.45), k = r / 0.12, rad = y => r * lerp(1, 0.74, y / top), m = b.seg(16, 9), g = [4, 8, 14][b.detail], seed = q.range(0, 99), bark = (t, y) => 1 + 0.05 * PS.noise(sin(t) * 1.6, y * 0.7 + seed, cos(t) * 1.6, 3);
      b.lathe(Array.from({ length: g + 1 }, (_, i) => [rad(top * i / g), top * i / g]), m, { mat: 'wood', smooth: 40, rFn: (t, y, v) => v * bark(t, y) }); b.lathe([[rad(top) * 1.1, top - 0.05], [rad(top) * 1.1, top + 0.006, 1], [0, top + 0.05]], m, { mat: 'steel', smooth: 30 });
      if (b.detail) for (let i = 0, c = round(top * [0, 1.6, 3][b.detail]); i < c; i++) { // each crack stays on one flat facet of the pole
        const e = floor(q.next() * g), st = top / g, j = floor(q.next() * m), t = 0.007 * k * q.range(0.7, 1.3), l = st * q.range(0.35, 0.8), u = (y, d) => { const a = PI * 2 * (j + d) / m, v = rad(y) * bark(a, y); return [sin(a) * v, y, cos(a) * v]; }, A = u(e * st, 0), B = u(e * st, 1), C = u(e * st + st, 0), D = u(e * st + st, 1), mid = PS.mul(PS.add(PS.add(A, B), PS.add(C, D)), 0.25), Z = PS.norm(PS.cross(PS.sub(B, A), PS.sub(C, A)));
        const tilt = Math.asin(-Z[1]) * 180 / PI, yaw = Math.atan2(Z[0], Z[2]) * 180 / PI; b.crack([[0, -l / 2], [t, -l * 0.1], [t * 0.2, l / 2], [-t, l * 0.15]], { at: PS.add(mid, PS.mul(Z, 0.0025)), rot: [tilt, yaw, 0], mat: 'woodDark' });
      }
      for (const y of [h - 0.22, h + 0.3]) b.cyl(rad(y) * 1.07, 0.045, m, { at: [0, y, 0], mat: 'steel', bev: 0 }); const w = 0.021 * max(s, 0.7), drop = 0.12 * s + 0.05;
      arms(b, n, () => { b.sweep(rounded(b, [[0, h - 0.22, rad(h) * 0.8], [0, h + drop, R * 0.45], [0, h + drop, R], [0, h, R]], 0.16 * s), w, b.seg(10, 6), { mat: 'steel', up: [1, 0, 0] }); if (R > 0.45) b.sweep([[0, h + 0.3, rad(h)], [0, h + drop + w * 0.6, R * 0.72]], w * 0.42, b.seg(6, 4), { mat: 'steel' }); for (const y of [h - 0.22, h + 0.3]) b.box(0.07 * k, 0.12, 0.025, { at: [0, y, rad(y) * 1.07], mat: 'steel', bev: 0.004 }); });
      for (let i = 0; i < n; i++) head(b, i, n, R, h, 0, () => dish(b, q, p, s));
      if (p.cross) {
        const y = top - 0.24, L = 0.95, z = rad(y) + 0.05; b.plank(L * 2, 0.115, 0.1, { at: [0, y, z], mat: 'wood', chips: false }); for (const e of [1, -1]) { strut(b, [e * L * 0.55, y - 0.03], [0, y - 0.42], 0.022, z - 0.055, 'steel'); for (const x of [0.42, 0.9]) b.group([e * L * x, y + 0.055, z], null, () => { b.cyl(0.011, 0.08, 6, { at: [0, 0.03, 0], mat: 'steel', bev: 0 }); b.lathe([[0.03, 0.045], [0.043, 0.055, 1], [0.043, 0.075], [0.026, 0.085], [0.036, 0.1, 1], [0.036, 0.118], [0.022, 0.128], [0.028, 0.145], [0.016, 0.162]], b.seg(14, 8), { mat: 'insul', smooth: 35 }); }); }
        b.cyl(0.024, 0.02, 6, { at: [0, y, z + 0.055], rot: [90, 0, 0], mat: 'bolt', bev: 0, smooth: 25 });
      }
      const yb = y0 + clamp((h - y0) * 0.24, 0.45, 1.7), H = 0.3, zb = rad(yb) + 0.05; b.box(0.2, H, 0.12, { at: [0, yb, zb], mat: 'case', bev: 0.01 }); b.box(0.16, H * 0.82, 0.014, { at: [0, yb, zb + 0.062], mat: 'case', tint: 1, bev: 0.004 }); PS.mark(b, 'bolt', 0.1, { at: [0, yb + 0.02, zb + 0.071], mat: 'sign' }); b.box(0.02, 0.045, 0.02, { at: [0.055, yb - 0.05, zb + 0.074], mat: 'dark', bev: 0 });
      const y1 = h - 0.28; if (y1 - yb > 0.4) { const zc = y => rad(y) * 1.03 + 0.012; b.sweep([[0, yb + H / 2 - 0.01, zc(yb)], [0, y1, zc(y1)]], 0.014, b.seg(7, 5), { mat: 'dark', up: [1, 0, 0] }); for (let y = yb + H / 2 + 0.3; y < y1 - 0.1; y += 0.85) b.box(0.06, 0.022, 0.032, { at: [0, y, zc(y)], mat: 'steel', bev: 0.003 }); }
      return { rad: y => rad(y) * 1.03, free: [yb + H / 2 + 0.06, h - 0.4], pegs: true };
    },
    flood(b, p, y0, q) {
      const { h, heads: n, size: s } = p, r = (0.055 + 0.006 * h) * p.thick, m = b.seg(18, 10), t = 0.045 * s, spin = 0.25 * s, yb = h - spin, c = steelFoot(b, r, y0, h), rad = y => r * lerp(1, 0.6, clamp((y - y0) / (yb - y0), 0, 1)), gap = 0.6 * s, L = max(gap * n, 0.5 * s), z = rad(yb) + t;
      b.cyl(r, yb + t * 2 - y0, m, { r2: r * 0.6, at: [0, (yb + t * 2 + y0) / 2, 0], mat: 'pole', bev: 0 }); b.cyl(r * 0.68, t * 0.5, m, { at: [0, yb + t * 2.2, 0], mat: 'steel', bev: 0 });
      b.box(L, t * 2, t * 2, { at: [0, yb - t, z], mat: 'steel', bev: t * 0.2 }); b.box(rad(yb) * 3, t * 3.4, t * 0.5, { at: [0, yb - t, z + t * 1.1], mat: 'steel', bev: t * 0.1 }); for (const e of [1, -1]) for (const f of [1, -1]) b.stud(t * 0.32, [e * rad(yb) * 1.2, yb - t + f * t * 1.25, z + t * 1.35], 'z', { mat: 'bolt' });
      if (n > 1) for (const e of [1, -1]) strut(b, [e * L * 0.36, yb - t * 1.6], [e * rad(yb) * 0.5, yb - L * 0.3], t * 0.8, rad(yb) * 0.6, 'steel');
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * gap; b.group([x, h, z], null, () => { for (const e of [1, -1]) b.box(0.014 * s, spin + 0.03 * s, 0.045 * s, { at: [e * 0.254 * s, -spin / 2 + 0.015 * s, 0], mat: 'steel', bev: 0.003 * s }); b.box(0.522 * s, 0.014 * s, 0.045 * s, { at: [0, 0.007 * s - spin, 0], mat: 'steel', bev: 0.003 * s }); });
        b.moving(n > 1 ? 'Lamp' + (i + 1) : 'Lamp', [x, h, z], [p.aim, 0, 0], () => flood(b, q, p, s));
      }
      return { rad, free: [c, yb - L * 0.32], pegs: true };
    }
  };
  /* Hanging cloth on two rods, on the side away from the first lamp. */
  const banner = (b, p, G) => {
    const [y0, y1] = G.free, H = clamp(p.h * 0.17, 0.5, 1.4), h = min(H, (y1 - y0) * 0.75); if (h < 0.3) return; const w = h * 0.42, top = min(y1 - 0.05, max(p.h * 0.64, y0 + h + 0.1)), r = G.rad(top - h), x0 = r + 0.05, t = 0.003, k = h / 1.2;
    for (const y of [top, top - h]) { b.cyl(0.011 * max(k, 0.7), w + x0 + 0.03, b.seg(8, 5), { at: [-(w + x0 + 0.03) / 2, y, 0], rot: [0, 0, 90], mat: 'steel', bev: 0 }); ball(b, 0.02 * max(k, 0.7), { at: [-(w + x0 + 0.04), y, 0], seg: 9, rings: 5, mat: 'steel' }); const R = G.rad(y); if (G.square) b.box(R * 2.2, 0.05, R * 2.2, { at: [0, y, 0], mat: 'steel', bev: 0.004 }); else b.cyl(R * 1.14, 0.05, b.seg(16, 9), { at: [0, y, 0], mat: 'steel', bev: 0.004 }); }
    PS.sheet(b, 4 + b.detail * 2, 12, (u, v, s) => [lerp(-x0 - w, -x0, u), top - h + v * h, sin(u * 5 + v * 4) * 0.018 * k * sin(v * PI) + s * t], { mat: 'banner', slot: (i, j) => (j === 1 || j === 10 ? 'banner2' : 'banner') });
  };
  prop({
    id: 'streetlight', name: 'Street light', cat: 'Industrial', style: { wonk: 0, wear: 0.3, grad: 0.3, edge: 0.4 },
    params: [S('type', 'Type', seven, 'road'), R('h', 'Height', 2, 16, 0.1, 6, 'm'), R('heads', 'Lamps', 1, 4, 1, 1), Object.assign(R('reach', 'Arm length', 0.2, 4, 0.05, 1.8, 'm'), { when: p => p.type !== 'flood' && !(topped(p) && p.heads < 2) }), R('thick', 'Pole thickness', 0.6, 1.8, 0.05, 1, '×'), R('size', 'Lamp size', 0.6, 2, 0.05, 1, '×'),
      on(R('tilt', 'Lamp tilt', -10, 30, 1, 5, '°'), 'road', 'led', 'solar'), on(R('aim', 'Aim down', 0, 90, 1, 35, '°'), 'flood'), on(T('cross', 'Crossbar with insulators', true), 'wood'), on(T('steps', 'Climbing steps', true), 'wood', 'flood'), T('footing', 'Concrete footing', true), Object.assign(T('bands', 'Warning bands', false), { when: p => !topped(p) }), T('banner', 'Banner', false), T('broken', 'Broken', false), Object.assign(T('on', 'Switched on', true), { when: p => !p.broken })],
    looks: { type: {
      road: { params: { h: 6 } }, led: { colors: { pole: '#444f57', case: '#39434a', light: '#e6f4ff' }, params: { h: 5, reach: 1.1 } }, solar: { colors: { pole: '#dadfdf', case: '#e4e7e4', light: '#e6f4ff' }, params: { h: 4.5, reach: 0.9 } }, flood: { colors: { light: '#fff3cf' }, params: { h: 8, heads: 3 } },
      lantern: { colors: { pole: '#2b4a40', case: '#2b4a40' }, params: { h: 3.8, reach: 0.5, footing: false } }, globe: { colors: { pole: '#38444d', case: '#38444d', light: '#fff0c9' }, params: { h: 3.4, reach: 0.45, footing: false } }, wood: { colors: { case: '#8d989b' }, params: { h: 5, reach: 1.1, footing: false } }
    } },
    colors: { pole: ['Pole', '#8b979d', 0.45, 0.6], case: ['Lamp housing', '#69757c', 0.5, 0.4], light: ['Light', '#ffdf8e', 0.3, 0, 2], off: ['Glass, off', '#cfdadb', 0.15], steel: ['Brackets', '#717e86', 0.4, 0.7], concrete: ['Concrete', '#aaa79d', 0.95], shade: ['Lamp shade', '#2f7a62', 0.4, 0.15], inside: ['Reflector', '#f3f1e6', 0.6], wood: ['Wood', '#8a6446', 0.9], woodDark: ['Wood cracks', '#523724', 0.95], insul: ['Insulators', '#7d3f2c', 0.25], sign: ['Warning signs and bands', '#f4b52d', 0.6], banner: ['Banner', '#b5382f', 0.9], banner2: ['Banner pattern', '#f0dfb4', 0.9], cell: ['Solar cells', '#1d4c93', 0.22, 0.15], cell2: ['Lighter cells', '#2660ad', 0.22, 0.15], grid: ['Lines between cells', '#b9cbdb', 0.4, 0.2], frame: ['Panel frame', '#d3d9dc', 0.35, 0.7], back: ['Panel back', '#eceee9', 0.7], feed: ['Dead lamp', '#c9a24a', 0.6], dark: ['Cables and dark parts', '#2b3136', 0.8], bolt: ['Bolts', '#c5ccd0', 0.3, 0.8] },
    make(b, p) {
      p.h = max(p.h, least(p)); const q = b.fork(), y0 = p.footing ? clamp(p.h * 0.045, 0.12, 0.45) : 0, n = b.seg(20, 12), r = (0.055 + 0.006 * p.h) * p.thick; b.foot = [0, 0]; // the pole, not the middle of its arms, marks the spot
      if (p.footing) { const R = topped(p) ? 0.2 * p.thick : p.type === 'wood' ? (0.075 + 0.006 * p.h) * p.thick * 1.9 : r * 3.5; b.lathe([[R * 1.08, 0], [R, y0 - R * 0.1], [R * 0.92, y0]], n, { mat: 'concrete', convex: true, smooth: 35 }); }
      const G = POLE[p.type](b, p, y0, q), [lo, hi] = G.free; let y = lo + 0.12;
      if (p.bands && !topped(p)) { const t = min(clamp(p.h * 0.02, 0.05, 0.16), (hi - lo) * 0.12); for (let i = 0; i < 5; i++, y += t) { const r = G.rad(y) + 0.004, mat = i % 2 ? 'dark' : 'sign'; if (G.square) b.box(r * 2, t, r * 2, { at: [0, y + t / 2, 0], mat, bev: 0 }); else b.cyl(r, t, n, { at: [0, y + t / 2, 0], mat, bev: 0 }); } }
      if (G.pegs && p.steps) pegs(b, max(y + 0.1, min(2.4, p.h * 0.4)), hi, G.rad); if (p.banner) banner(b, p, G);
    }
  });
}

/* ---------- escalator ---------- */
/* Everything is drawn in the plane of travel: x runs from the lower floor to the upper one, y is up, and widths go along z.
 * The steps follow a path: flat, curve, slope, curve, flat. x = 0 and x = L are the two comb plates. */
const stairPath = (b, h, deg) => {
  const a = deg * PI / 180, y0 = 0.027, yT = h - 0.01, H = yT - y0, R = min(1.2, H * 0.4 / (1 - cos(a))), dx = R * sin(a), dy = R * (1 - cos(a)), run = (H - dy * 2) / Math.tan(a), f = 0.8, L = f * 2 + dx * 2 + run, c = [3, 6, 10][b.detail], P = [[-1.1, y0]];
  for (let i = 0; i <= c; i++) P.push([f + sin(a * i / c) * R, y0 + (1 - cos(a * i / c)) * R]); for (let i = c; i >= 0; i--) P.push([L - f - sin(a * i / c) * R, yT - (1 - cos(a * i / c)) * R]); P.push([L + 1.1, yT]);
  const Y = x => { let i = 1; while (i < P.length - 1 && P[i][0] < x) i++; const p = P[i - 1], q = P[i]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]), 0, 1)); };
  const X = y => { let i = 1; while (i < P.length - 1 && P[i][1] < y) i++; const p = P[i - 1], q = P[i]; return lerp(p[0], q[0], (y - p[1]) / (q[1] - p[1])); }; // where the slope reaches height y
  // point at distance u along the path, counted from the lower comb plate
  const at = u => { u += 1.1; for (let i = 1; ; i++) { const p = P[i - 1], q = P[i], l = hypot(q[0] - p[0], q[1] - p[1]); if (u <= l || i === P.length - 1) return [lerp(p[0], q[0], u / l), lerp(p[1], q[1], u / l)]; u -= l; } };
  const cut = (x0, x1) => [[x0, Y(x0)]].concat(P.filter(p => p[0] > x0 + 1e-3 && p[0] < x1 - 1e-3), [[x1, Y(x1)]]);
  // outline of the strip between lo and hi above the path, never below the ground
  const band = (x0, x1, lo, hi) => { const B = cut(x0, x1), k = lo < 0 ? X(-lo) : -9, D = B.map(p => [p[0], max(0, p[1] + lo)]); if (k > x0 + 1e-3 && k < x1 - 1e-3) { D.push([k, 0]); D.sort((p, q) => p[0] - q[0]); } return D.filter((p, i) => !(i && i < D.length - 1 && D[i - 1][1] === 0 && p[1] === 0 && D[i + 1][1] === 0)).concat(B.reverse().map(p => [p[0], p[1] + hi]).filter((p, i, l) => !(i === l.length - 1 && p[1] < 1e-3))); };
  return { L, Y, X, at, cut, band, y0, yT, a };
};
/* One step: its front edge is at the origin, d deep along x and w wide, hb is how far it goes down. The ribs are part of its surface.
 * The hidden back, sides and bottom are only drawn when every step is its own object. */
const escStep = (b, p, w, d, hb) => {
  const e = p.lines ? 0.03 : 0.004, n = max(1, round(w / [0.4, 0.1, 0.05][b.detail])), Z = [-w / 2, -w / 2 + e], s = (w - e * 2) / (n + (n - 1) * 0.45), V = [], F = [], slot = [p.lines ? 'edge' : 'step'];
  for (let i = 0; i < n; i++) { const z = Z[Z.length - 1]; Z.push(z + s); slot.push('step'); if (i < n - 1) { Z.push(z + s * 1.45); slot.push('groove'); } } Z.push(w / 2); slot.push(slot[0]);
  const c = b.detail ? 0.007 : 0, Q = [[0, -hb], [0, -min(c, hb * 0.5)]].concat(c ? [[c, 0]] : [], [[0.034, 0], [d, 0]]), m = Q.length, id = (i, j) => i * Z.length + j;
  for (const q of Q) for (const z of Z) V.push([q[0], q[1], z]);
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < Z.length - 1; j++) F.push({ v: [id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)], s: p.lines && i && i < m - 2 ? 'edge' : slot[j], e: c && i === 1 ? 1 : 0 });
  const l = Z.length - 1, k = V.length; if (p.split) { V.push([d, -hb, -w / 2], [d, -hb, w / 2]); const side = j => Q.map((_, i) => id(i, j));
    F.push({ v: side(0).concat(k), s: 'groove' }, { v: side(l).concat(k + 1).reverse(), s: 'groove' }, { v: [k, id(m - 1, 0)].concat(Array.from({ length: l }, (_, j) => id(m - 1, j + 1)), k + 1), s: 'groove' }, { v: [k + 1].concat(Array.from({ length: l + 1 }, (_, j) => id(0, l - j)), k), s: 'groove' }); }
  b.push(V, F, { mat: 'step', smooth: 30 });
};
/* Straight bar between two points of the x/y plane. */
const strut = (b, p, q, t, z, mat) => b.box(hypot(q[0] - p[0], q[1] - p[1]), t, t, { at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z], rot: [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / PI], mat, bev: 0 });
/* Lit disc facing +z: an arrow for the way in, a bar for no entry. */
const entrySign = (b, r, go) => { b.cyl(r, 0.012, b.seg(18, 10), { rot: [90, 0, 0], mat: go ? 'go' : 'stop', bev: 0.002 }); b.decal(go ? [[-r * 0.17, -r * 0.6], [r * 0.17, -r * 0.6], [r * 0.17, 0], [r * 0.52, 0], [0, r * 0.66], [-r * 0.52, 0], [-r * 0.17, 0]] : [[-r * 0.62, -r * 0.17], [r * 0.62, -r * 0.17], [r * 0.62, r * 0.17], [-r * 0.62, r * 0.17]], { at: [0, 0, 0.0085], mat: 'ink' }); };

prop({
  id: 'escalator', name: 'Escalator', cat: 'Industrial', style: { wonk: 0, wear: 0, grad: 0.3, edge: 0.4 },
  params: [R('h', 'Floor height', 1, 8, 0.1, 3, 'm'), R('slope', 'Slope', 25, 40, 1, 30, '°'), R('w', 'Step width', 0.6, 1.4, 0.05, 1, 'm'), R('lanes', 'Side by side', 1, 4, 1, 1), S('dir', 'Direction', { up: 'Up', down: 'Down', both: 'Up and down in turn', off: 'Stopped' }, 'up'), R('phase', 'Step position', 0, 1, 0.05, 0),
    S('sides', 'Sides', { glass: 'Glass', panel: 'Metal panels', rails: 'Open rails' }, 'glass'), S('under', 'Underside', { clad: 'Covered', truss: 'Open truss', solid: 'Solid down to the floor' }, 'clad'), Object.assign(T('posts', 'Support posts', true), { when: p => p.under !== 'solid' }), T('lines', 'Yellow step edges', true), T('light', 'Light strips', true), T('split', 'Steps as separate objects', false)],
  colors: { step: ['Steps', '#a3adb3', 0.4, 0.6], groove: ['Step grooves', '#4d565d', 0.7, 0.3], edge: ['Step edges and combs', '#f4c22b', 0.55], skirt: ['Inner skirt', '#5d6970', 0.4, 0.5], clad: ['Cladding', '#d3d8d6', 0.5, 0.2], trim: ['Metal trim', '#93a0a7', 0.3, 0.8], glass: ['Glass', '#a5d6de', 0.1], rail: ['Handrail', '#24292e', 0.6], plate: ['Floor plates', '#77838a', 0.45, 0.6], frame: ['Truss and posts', '#47545d', 0.55, 0.4], dark: ['Gaps', '#2c343a', 0.8], light: ['Light strips', '#c9f1ff', 0.3, 0, 1.6], go: ['Arrow sign', '#35c46a', 0.4, 0, 0.9], stop: ['No entry sign', '#e23b30', 0.4, 0, 0.9], ink: ['Sign symbol', '#ffffff', 0.6] },
  make(b, p) {
    const G = stairPath(b, p.h, p.slope), { L, Y, X, at, cut, band, y0, yT, a } = G, w = p.w, T0 = 0.14, zi = w / 2 + 0.005, zo = zi + T0, W = zo * 2, d = 0.4, Q = d * Math.tan(a) + 0.03, V = Q + 0.36, Lt = 1, xE = L + Lt, solid = p.under === 'solid', truss = p.under === 'truss', yU = solid ? 0 : max(0.02, yT - V), xg = X(V), xq = X(Q);
    const hr = 0.94, lw = 0.2, mid = (hr + lw) / 2, r = (hr - lw) / 2, xa = -0.32, xb = L + 0.32, arc = [6, 10, 16][b.detail]; let num = 0;
    // handrail loop, moved inward by o
    const loop = o => { const O = [[xa + 0.3, y0 + 0.08 + o]]; for (let i = 0; i <= arc; i++) { const g = -PI / 2 - PI * i / arc; O.push([xa + cos(g) * (r - o), y0 + mid + sin(g) * (r - o)]); } for (const q of cut(xa, xb).slice(1, -1)) O.push([q[0], q[1] + hr - o]); for (let i = 0; i <= arc; i++) { const g = PI / 2 - PI * i / arc; O.push([xb + cos(g) * (r - o), yT + mid + sin(g) * (r - o)]); } O.push([xb - 0.3, yT + 0.08 + o]); return O; };
    const lane = up => {
      // steps
      for (let i = -1; ; i++) {
        const u = (i + p.phase) * d, q = at(u); if (u > L * 2 || q[0] > L - 0.01) break; if (q[0] + d < 0.03) continue;
        const rise = max(q[1] - at(u - d)[1], at(u + d)[1] - q[1]), hb = min(q[1] - 0.003, rise + 0.02), job = () => escStep(b, p, w, d - 0.003, hb);
        if (p.split) b.moving('Step' + (++num), [lane.z, q[1], (L / 2) - q[0]], null, () => b.group([0, 0, 0], [0, 90, 0], job)); else b.group([q[0], q[1], 0], null, job);
      }
      // body under the steps
      const end = [[xE, yU], [xE, yT - 0.012], [L, yT - 0.012], [L, yT - Q]], back = cut(xq, L).slice(1, -1).reverse().map(q => [q[0], q[1] - Q]);
      if (solid) b.extrude([[xq, 0]].concat(end.map((q, i) => (i ? q : [xE, 0])), back), W, { mat: 'clad', bev: 0.01, smooth: 30 });
      else if (!truss) b.extrude([[xq, 0], [xg, 0]].concat(cut(xg, L).slice(1, -1).map(q => [q[0], max(0.02, q[1] - V)]), end, back), W, { mat: 'clad', bev: 0.01, smooth: 30 });
      else {
        const t = 0.07, z = zo - t / 2, S = X(V + 0.01), n = max(2, round((xE - S) / 0.8)), lo = x => max(0.02, Y(x) - V) + t / 2, hi = x => Y(x) - Q - t / 2;
        b.extrude(band(xq + 0.02, L + 0.02, -Q - 0.02, -Q), W - 0.02, { mat: 'dark', bev: 0 }); b.box(Lt, Q - 0.01, W - 0.012, { at: [L + Lt / 2, yT - 0.012 - (Q - 0.01) / 2, 0], mat: 'frame', bev: 0.006 });
        for (const s of [1, -1]) { for (const [l, h] of [[-Q - t, -Q], [-V, -V + t]]) b.group([0, 0, s * z], null, () => b.extrude(band(l < -Q - t - 0.01 ? S : xq + 0.02, xE, l, h), t, { mat: 'frame', bev: 0.006, smooth: 30 })); for (let i = 0; i <= n; i++) { const x = lerp(S + 0.12, xE - t / 2, i / n), x2 = lerp(S + 0.12, xE - t / 2, (i + 1) / n); strut(b, [x, lo(x)], [x, hi(x)], 0.045, s * z, 'frame'); if (i < n) strut(b, [x, lo(x)], [x2, hi(x2)], 0.036, s * z, 'frame'); } }
        for (let i = 0; i <= n; i++) { const x = lerp(S + 0.12, xE - t / 2, i / n); b.box(0.05, 0.05, W - t * 2 + 0.01, { at: [x, lo(x), 0], mat: 'frame', bev: 0 }); }
      }
      // supports under the upper end, and along the slope of a long one
      if (p.posts && !solid) { const N = [xE - 0.2], long = floor((L - 0.8 - xg) / 4.2); for (let i = 1; i <= long; i++) N.push(lerp(xg, xE - 0.2, i / (long + 1))); for (const x of N) { const y = Y(x - 0.06) - V; if (y < 0.15) continue; for (const s of [1, -1]) { const z = s * (zo - 0.1); b.box(0.12, y + 0.05, 0.12, { at: [x, (y + 0.05) / 2, z], mat: 'frame', bev: 0.012 }); b.box(0.24, 0.025, 0.19, { at: [x, 0.0125, z], mat: 'frame', bev: 0.005 }); for (const g of [1, -1]) b.stud(0.014, [x + g * 0.09, 0.025, z], 'y', { mat: 'trim' }); } if (y > 0.6) b.box(0.07, 0.07, W - 0.3, { at: [x, y * 0.82, 0], mat: 'frame', bev: 0.008 }); } }
      // walls beside the steps
      for (const s of [1, -1]) b.group([0, 0, s * (zi + T0 / 2)], null, () => {
        const x0 = xa - 0.16, x1 = xb + 0.16, t = T0, put = (O, k, z, mat, bev) => b.group([0, 0, s * z], null, () => b.extrude(O, k, { mat, bev, smooth: 30 }));
        put(band(x0, x1, -Q - 0.01, 0.088), t - 0.01, 0.011, 'clad', 0); put(band(x0 + 0.01, x1 - 0.01, -Q + 0.02, 0.085), 0.014, -t / 2 + 0.007, 'skirt', 0); put(band(x0 - 0.012, x1 + 0.012, 0.086, 0.11), t + 0.018, 0.004, 'trim', 0.006);
        if (p.light) put(band(0.02, L - 0.02, 0.05, 0.068), 0.01, -t / 2 - 0.001, 'light', 0);
        const pane = p.sides !== 'rails';
        if (pane) { const O = loop(0.02), k = O.length; O[0] = [xa + 0.3, y0 + 0.1]; O[k - 1] = [xb - 0.3, yT + 0.1]; put(cut(xa + 0.3, xb - 0.3).slice(1, -1).map(q => [q[0], q[1] + 0.1]).concat(O.reverse()), p.sides === 'glass' ? 0.014 : 0.05, 0, p.sides === 'glass' ? 'glass' : 'clad', p.sides === 'glass' ? 0.002 : 0.008); }
        else for (const v of [0.36, 0.63]) b.sweep(cut(xa - r * 0.75, xb + r * 0.75).map(q => [q[0], q[1] + v, 0]), 0.013, b.seg(7, 5), { mat: 'trim', up: [0, 1, 0] });
        const m = max(2, round((xb - xa) / (pane ? 1.3 : 1))), th = p.sides === 'glass' ? 0.022 : p.sides === 'panel' ? 0.056 : 0.034; for (let i = 0; i <= m; i++) { if (pane && (i === 0 || i === m)) continue; const x = lerp(xa, xb, i / m), y = Y(x); b.box(pane ? 0.012 : 0.034, hr - 0.13, th, { at: [x, y + 0.1 + (hr - 0.13) / 2, 0], mat: p.sides === 'panel' ? 'dark' : 'trim', bev: 0 }); }
        b.sweep(loop(0.026).map(q => [q[0], q[1], 0]), 0.017, b.detail ? 6 : 4, { mat: 'trim', up: [0, 1, 0], wide: 1.3 }); b.sweep(loop(0).map(q => [q[0], q[1], 0]), 0.021, b.seg(8, 5), { mat: 'rail', up: [0, 1, 0], wide: 1.9 });
        // signs at both ends and an emergency button
        for (const e of [0, 1]) { const x = e ? x1 : x0, y = e ? yT : y0, go = p.dir !== 'off' && up === !e; b.group([x, y, 0], [0, e ? 90 : -90, 0], () => { b.box(t * 0.92, 0.155, 0.05, { at: [0, 0.0775 - y0 + 0.002, 0.012], mat: 'trim', bev: 0.01 }); b.group([0, 0.055, 0.04], null, () => entrySign(b, 0.047, go)); }); }
        if (b.detail && s > 0) for (const x of [xa + 0.05, xb - 0.05]) b.group([x, Y(x) + 0.055, -t / 2], [0, 180, 0], () => { b.cyl(0.026, 0.012, b.seg(12, 8), { rot: [90, 0, 0], mat: 'edge', bev: 0.002 }); b.cyl(0.016, 0.026, b.seg(10, 7), { rot: [90, 0, 0], mat: 'stop', bev: 0.004 }); });
        // seams of the cladding
        if (b.detail) { const n = max(2, round((xE - xg) / 1.5)), line = (x, y1, y2, z) => { if (y2 - y1 > 0.06) b.group([x, (y1 + y2) / 2, s * z], [0, s > 0 ? 0 : 180, 0], () => quad(b, 0.01, y2 - y1, { mat: 'dark' })); }; for (let i = 1; i < n; i++) { const x = lerp(xg, xE, i / n), y = Y(x), wall = x < x1 - 0.02; if (!truss) line(x, (solid ? 0 : max(0.02, y - V)) + 0.012, wall ? y - Q - 0.016 : yT - 0.03, t / 2 + 0.0015); if (wall) line(x, max(0, y - Q - 0.004), y + 0.08, t / 2 + 0.0075); } }
      });
      // floor plates with combs
      for (const e of [0, 1]) b.group([e ? L : 0, e ? yT : y0, 0], [0, e ? 0 : 180, 0], () => {
        const h = e ? 0.03 : y0 + 0.01, y = 0.01 - h / 2, o = 0.52; b.box(o - 0.07, h, w + 0.006, { at: [0.07 + (o - 0.07) / 2, y, 0], mat: 'plate', bev: 0.003 }); b.box(Lt - o - 0.004, h, W, { at: [(Lt + o + 0.004) / 2, y, 0], mat: 'plate', bev: 0.003 }); b.box(0.066, h, w + 0.006, { at: [0.035, y, 0], mat: 'edge', bev: 0.002 });
        const n = [0, 14, 28][b.detail]; for (let i = 0; i < n; i++) { const z = w * ((i + 0.5) / n - 0.5), k = w / n * 0.27; b.push([[0.004, 0.008, z - k], [0.004, 0.008, z + k], [-0.045, 0.003, z + k * 0.6], [-0.045, 0.003, z - k * 0.6], [0.004, 0.001, z - k], [0.004, 0.001, z + k]], [{ v: [0, 3, 2, 1] }, { v: [2, 5, 1] }, { v: [0, 4, 3] }, { v: [3, 4, 5, 2] }], { mat: 'edge', smooth: 20 }); }
        if (b.detail) { const m = b.detail > 1 ? 10 : 6; for (let i = 0; i < m; i++) for (const [x0, x1, ww] of [[0.1, o - 0.03, w - 0.08], [o + 0.034, Lt - 0.03, W - 0.08]]) b.box(x1 - x0, 0.005, ww / m * 0.34, { at: [(x0 + x1) / 2, 0.0115, ww * ((i + 0.5) / m - 0.5)], mat: 'trim', bev: 0 }); }
      });
    };
    for (let i = 0; i < p.lanes; i++) { lane.z = (i - (p.lanes - 1) / 2) * (W + 0.03); b.group([lane.z, 0, L / 2], [0, 90, 0], () => lane(p.dir === 'both' ? i % 2 === 0 : p.dir !== 'down')); }
  }
});
})();
