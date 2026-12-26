/* Obstacles: concrete barrier, traffic cone, barricade, bollards.
 * The wooden fence and brick wall here appear under Walls. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, chamfer } = PS;
const { min, max, sin, cos, PI, round, abs, hypot, floor } = Math;

prop({
  id: 'jersey', name: 'Concrete barrier', cat: 'Industrial', style: { wonk: 0.3, wear: 0.4, edge: 0.4 },
  params: [R('l', 'Length', 0.8, 4, 0.1, 2, 'm'), R('h', 'Height', 0.4, 1.4, 0.05, 0.85, 'm'), R('w', 'Base width', 0.35, 1, 0.05, 0.6, 'm'), R('count', 'Segments', 1, 5, 1, 1), S('paint', 'Paint', { stripes: 'Stripes', band: 'Band', none: 'None' }, 'stripes'), T('slots', 'Forklift slots', true), T('loops', 'Lifting loops', true)],
  colors: { stone: ['Concrete', '#c2beb3', 0.95], stoneDark: ['Cracks', '#7f7a70', 1], paint: ['Paint', '#f0b429', 0.7], metal: ['Loops', '#6d6259', 0.55, 0.7], hole: ['Slots', '#4a4740', 1] },
  make(b, p) {
    const { l, h, w } = p, W = w / 2, tw = W * 0.36, one = () => {
      const q = b.fork(), P = [[-W, 0], [W, 0], [W, h * 0.1], [W * 0.62, h * 0.38], [tw, h], [-tw, h], [-W * 0.62, h * 0.38], [-W, h * 0.1]], c = b.bev(0.022);
      let o = P; if (c > 1e-3) { o = []; P.forEach((v, i) => { if (i < 2) { o.push(v); return; } if (i === 4 || i === 5) { const a = P[i - 1], e = P[(i + 1) % 8]; for (const g of [a, e]) { const L = hypot(g[0] - v[0], g[1] - v[1]); o.push([v[0] + (g[0] - v[0]) * c / L, v[1] + (g[1] - v[1]) * c / L]); } } else o.push(v); }); }
      const part = b.extrude(o, l, { rot: [0, 90, 0], mat: 'stone', tint: q.sym(1), bev: 0.022, smooth: 40 });
      part.F.forEach(f => { if (f.v.length === 4 && c > 1e-3) { const ys = f.v.map(i => part.V[i]); const flat = Math.max(...ys.map(v => v[0])) - Math.min(...ys.map(v => v[0])) > l * 0.8; const a = ys.map(v => v[1]); if (flat && Math.max(...a) >= h - 1e-3 && Math.max(...a) - Math.min(...a) < c * 1.2 && Math.max(...a) - Math.min(...a) > 1e-4) f.e = 1; } });
      const ang = Math.atan2(W * 0.62 - tw, h * 0.62) * 180 / PI, H = hypot(W * 0.62 - tw, h * 0.62);
      for (const s of [0, 180]) b.group([0, 0, 0], [0, s, 0], () => {
        b.group([0, h * 0.69, (W * 0.62 + tw) / 2], [-ang, 0, 0], () => {
          if (p.paint === 'stripes') PS.stripes(b, l * 0.97, H * 0.6, max(3, round(l * 2.6)), { at: [0, 0, 0.0018], mat: 'paint' });
          if (p.paint === 'band') b.decal([[-l * 0.485, -H * 0.16], [l * 0.485, -H * 0.16], [l * 0.485, H * 0.16], [-l * 0.485, H * 0.16]], { at: [0, 0, 0.0018], mat: 'paint' });
          if (b.detail) for (let i = 0; i < 2 + round(b.wear * 4); i++) { const L = h * q.range(0.12, 0.3), g = 0.008; b.crack([[0, L / 2], [-g, L * 0.1], [g * 1.5, -L * 0.1], [0, -L / 2], [g * 3, -L * 0.08], [g, L * 0.12]], { at: [q.sym(l * 0.44), H * 0.5 - L * 0.55, 0.0032], rot: [0, 0, q.sym(25)], mat: 'stoneDark' }); }
        });
        if (p.slots) for (const x of [-0.25, 0.25]) b.decal([[-0.12, 0], [0.12, 0], [0.12, h * 0.085], [-0.12, h * 0.085]], { at: [x * l, 0.001, W + 0.0015], mat: 'hole' });
      });
      if (p.loops) for (const x of [-0.3, 0.3]) { const a = []; for (let i = 0; i <= 6; i++) { const k = PI * i / 6; a.push([x * l - cos(k) * 0.055, h - 0.01 + sin(k) * 0.075, 0]); } b.sweep(a, 0.011, b.seg(6, 4), { mat: 'metal', up: [0, 0, 1] }); }
      for (const s of [1, -1]) b.box(0.03, h * 0.62, W * 0.24, { at: [s * (l / 2 + 0.004), h * 0.5, 0], mat: 'stone', tint: -0.6, bev: 0.008 });
    };
    const q = b.fork(3); for (let i = 0; i < p.count; i++) b.group([(i - (p.count - 1) / 2) * (l + 0.03), 0, i ? q.sym(0.05) * b.wonk * 2 : 0], [0, i ? q.sym(4) * b.wonk : 0, 0], one);
  }
});

prop({
  id: 'cone', name: 'Traffic cone', cat: 'Industrial', style: { wonk: 0.4 },
  params: [R('h', 'Height', 0.3, 1.2, 0.02, 0.7, 'm'), R('r', 'Cone radius', 0.08, 0.35, 0.01, 0.17, 'm'), R('base', 'Base size', 1, 1.8, 0.05, 1.25), R('bands', 'Reflective bands', 0, 3, 1, 2), R('bend', 'Bend', 0, 1, 0.05, 0.15), R('stack', 'Stack', 1, 6, 1, 1), T('fallen', 'Knocked over', false)],
  colors: { body: ['Cone', '#f2692a', 0.6], band: ['Bands', '#fbf7ee', 0.4], base: ['Base', '#e25a1e', 0.65], hole: ['Tip hole', '#5a2410', 1] },
  make(b, p) {
    const { h, r } = p, seg = b.seg(16, 8), bh = h * 0.055, B = r * 2 * p.base;
    const all = () => { for (let s = 0; s < p.stack; s++) {
      const q = b.fork(), first = b.parts.length, y0 = s * h * 0.13; b.group([0, y0, 0], [0, s ? q.sym(30) : 0, 0], () => {
        b.group([0, bh / 2 + 0.008, 0], [-90, 0, 0], () => b.extrude(PS.rrect(B, B, B * 0.14, 1 + b.detail), bh, { mat: 'base', bev: bh * 0.3, convex: true }));
        if (b.detail) for (const x of [1, -1]) for (const z of [1, -1]) b.box(B * 0.14, 0.02, B * 0.14, { at: [x * B * 0.36, 0.01, z * B * 0.36], mat: 'base', bev: 0 });
        const R0 = y => lerp(r, r * 0.17, (y - bh) / (h - bh)), P = [[r * 1.17, bh], [r * 1.12, bh + h * 0.022], [r * 0.98, bh + h * 0.035]], sl = ['base', 'base', 'body'], n = p.bands;
        const e = r * 0.02; for (let i = 0; i < n; i++) { const c = n === 1 ? 0.5 : lerp(0.36, 0.74, i / (n - 1)), t = (n === 1 ? 0.13 : 0.085), y1 = h * (c - t), y2 = h * (c + t); P.push([R0(y1), y1], [R0(y1) + e, y1 + 0.002], [R0(y2) + e, y2 - 0.002], [R0(y2), y2]); sl.push('body', 'band', 'body', 'body'); }
        P.push([r * 0.19, h * 0.965, 1], [r * 0.15, h], [r * 0.085, h], [r * 0.075, h * 0.93]); sl.push('body', 'body', 'body', 'body');
        b.lathe(P, seg, { mat: 'body', caps: false, smooth: 48, slot: i => sl[i] });
        b.decal(PS.circle(r * 0.08, seg), { rot: [-90, 0, 0], at: [0, h * 0.935, 0], mat: 'hole' });
      });
      const a = q.range(0, 6.28), k = p.bend * 0.32 * h; if (k) for (let i = first; i < b.parts.length; i++) for (const v of b.parts[i].V) { const t = max(0, (v[1] - y0 - bh) / h); v[0] += cos(a) * k * t * t; v[2] += sin(a) * k * t * t; v[1] -= p.bend * 0.09 * h * t * t * t; }
    } };
    if (p.fallen) { const t = Math.atan2(B / 2 - r * 0.17, h) * 180 / PI; b.group([-h * 0.45, B / 2 * 0.99, 0], [0, 25, -90 - t], all); PS.drop(b); } else all();
  }
});

prop({
  id: 'barricade', name: 'Barricade', cat: 'Industrial',
  params: [R('w', 'Width', 0.6, 2.6, 0.1, 1.5, 'm'), R('h', 'Height', 0.5, 1.5, 0.05, 1, 'm'), R('spread', 'Leg spread', 0.2, 1, 0.05, 0.6, 'm'), R('boards', 'Boards', 1, 3, 1, 2), R('stripes', 'Stripes', 2, 9, 1, 5), R('lamps', 'Warning lamps', 0, 2, 1, 2), S('legs', 'Legs', { wood: 'Wood', metal: 'Metal' }, 'wood')],
  colors: { board: ['Boards', '#f7f1e4', 0.7], stripe: ['Stripes', '#e4542b', 0.65], wood: ['Wood', '#b9803f', 0.9], woodDark: ['Grain', '#5f3a1b', 0.95], metal: ['Metal', '#6c747c', 0.45, 0.7], lamp: ['Lamp', '#ffb52e', 0.25, 0, 1.2] },
  make(b, p) {
    const { w, h } = p, a = Math.atan2(p.spread / 2, h) * 180 / PI, L = hypot(h, p.spread / 2), M = p.legs === 'metal', bh = min(0.24, h * 0.8 / p.boards * 0.62), lt = M ? 0.045 : 0.05;
    for (const s of [0, 180]) b.group([0, 0, 0], [0, s, 0], () => b.group([0, h, 0.012], [-a, 0, 0], () => { // local y runs down the leg from the apex
      for (const x of [-1, 1]) { const X = x * (w / 2 - w * 0.12); if (M) b.box(0.05, L * 0.99, lt, { at: [X, -L / 2, 0.01], mat: 'metal', bev: 0.01 }); else b.plank(L * 0.995, 0.09, lt, { at: [X, -L / 2, 0.01], rot: [0, 0, 90], mat: 'wood', both: true }); }
      const n = s ? 1 : p.boards; for (let i = 0; i < n; i++) {
        const y = -bh * 0.62 - i * (L * 0.8 / max(p.boards, 2)), q = b.fork(), rz = q.sym(1.6) * b.wonk;
        b.group([0, y, lt / 2 + 0.025], [0, 0, rz], () => { b.box(w, bh, 0.032, { mat: 'board', bev: 0.008, tint: q.sym(0.4) }); PS.stripes(b, w - 0.022, bh - 0.02, p.stripes, { at: [0, 0, 0.0175], mat: 'stripe' }); b.group([0, 0, 0], [0, 180, 0], () => PS.stripes(b, w - 0.022, bh - 0.02, p.stripes, { at: [0, 0, 0.0175], mat: 'stripe' }));
          for (const x of [-1, 1]) for (const v of [-0.25, 0.25]) b.stud(0.012, [x * (w / 2 - w * 0.12), v * bh, 0.018], 'z'); });
      }
      b[M ? 'box' : 'plank'](w * 0.8, 0.07, 0.03, { at: [0, -L * 0.86, lt / 2 + 0.022], mat: M ? 'metal' : 'wood' });
    }));
    for (const x of [-1, 1]) b.box(0.035, 0.07, 0.13, { at: [x * (w / 2 - w * 0.12), h - 0.012, 0], mat: 'metal', bev: 0.008 });
    for (let i = 0; i < p.lamps; i++) { const X = p.lamps === 1 ? 0 : (i ? 1 : -1) * w * 0.38; b.group([X, h + 0.015, 0], [0, 0, 0], () => { b.box(0.11, 0.05, 0.08, { at: [0, 0.015, 0], mat: 'metal', bev: 0.012 }); const n = b.seg(14, 8); b.lathe([[0.072, -0.034], [0.08, -0.022, 1], [0.08, 0.022, 1], [0.072, 0.034]].map(v => v), n, { at: [0, 0.115, 0], rot: [90, 0, 0], mat: 'metal', smooth: 40 }); for (const s of [1, -1]) b.lathe([[0.062, 0], [0.056, 0.016], [0.03, 0.028], [0, 0.031]], n, { at: [0, 0.115, s * 0.033], rot: [s * 90, 0, 0], mat: 'lamp', caps: false, smooth: 80 }); }); }
  }
});

prop({
  id: 'bollard', name: 'Bollards', cat: 'Industrial', style: { wonk: 0.2 },
  params: [R('h', 'Height', 0.4, 1.4, 0.05, 0.9, 'm'), R('r', 'Radius', 0.05, 0.22, 0.01, 0.1, 'm'), R('count', 'Posts', 1, 6, 1, 3), R('gap', 'Spacing', 0.6, 2.4, 0.1, 1.2, 'm'), S('top', 'Top', { dome: 'Dome', ball: 'Ball', flat: 'Flat' }, 'dome'), S('link', 'Link', { chain: 'Chain', rope: 'Rope', none: 'None' }, 'chain'), R('bands', 'Bands', 0, 4, 1, 2)],
  colors: { body: ['Post', '#f2b632', 0.5, 0.1], band: ['Bands', '#2d3036', 0.55], base: ['Base', '#6d747b', 0.5, 0.5], chain: ['Link', '#8b9299', 0.4, 0.8] },
  make(b, p) {
    const { h, r } = p, seg = b.seg(14, 8), n = p.count, ay = p.top === 'ball' ? h * 0.8 : h * 0.86;
    for (let i = 0; i < n; i++) { const q = b.fork(); b.group([(i - (n - 1) / 2) * p.gap, 0, 0], [q.sym(1.5) * b.wonk, q.range(0, 90), q.sym(1.5) * b.wonk], () => {
      b.lathe(chamfer([[r * 1.75, 0, 0], [r * 1.75, r * 0.3], [r * 1.05, r * 0.42, 0]], b.bev(r * 0.1)), seg, { mat: 'base', caps: false, smooth: 40 }); for (let k = 0; k < 4; k++) { const a = PI / 2 * k; b.stud(r * 0.16, [sin(a) * r * 1.42, r * 0.36, cos(a) * r * 1.42], 'y', { mat: 'base', tall: 1.2 }); }
      const bt = p.top === 'ball' ? h * 0.78 : p.top === 'dome' ? h - r * 0.8 : h, P = [[r, r * 0.25]], sl = ['body'], m = p.bands;
      for (let k = 0; k < m; k++) { const c = lerp(0.3, 0.68, m === 1 ? 0.5 : k / (m - 1)) * h, t = h * 0.13 / m; P.push([r, c - t], [r * 1.06, c - t + 0.001], [r * 1.06, c + t - 0.001], [r, c + t]); sl.push('body', 'band', 'body', 'body'); }
      if (p.top === 'flat') { const e = max(1e-3, b.bev(r * 0.18)); P.push([r, h - e, 1], [r - e, h]); sl.push('body', 'body'); }
      if (p.top === 'dome') { const c = [2, 4, 6][b.detail]; P.push([r * 1.12, bt - h * 0.03], [r * 1.12, bt]); sl.push('band', 'body'); for (let k = 0; k <= c; k++) { const a = PI / 2 * k / c; P.push([r * cos(a) + (k === c ? 1e-9 : 0), bt + 0.002 + sin(a) * r * 0.8]); sl.push('body'); } P[P.length - 1][0] = 0; }
      if (p.top === 'ball') { P.push([r * 1.15, bt], [r * 1.15, bt + h * 0.03], [r * 0.6, bt + h * 0.045]); sl.push('body', 'body', 'body'); }
      b.lathe(P, seg, { mat: 'body', caps: p.top === 'dome' ? false : 'top', smooth: 48, slot: k => sl[k] });
      if (p.top === 'ball') { const c = [5, 7, 10][b.detail], Q = [], cy = bt + h * 0.04 + r * 1.1; for (let k = 0; k <= c; k++) { const a = lerp(-1.25, PI / 2, k / c); Q.push([k === c ? 0 : cos(a) * r * 1.25, cy + sin(a) * r * 1.25]); } b.lathe(Q, seg, { mat: 'body', caps: false, smooth: 80 }); }
      if (p.link !== 'none' && n > 1) b.ring(r * 1.05, r * 0.14, seg, 4, { at: [0, ay, 0], mat: 'chain' });
    }); }
    if (p.link !== 'none') for (let i = 0; i < n - 1; i++) {
      const x0 = (i - (n - 1) / 2) * p.gap + r * 1.1, x1 = x0 + p.gap - r * 2.2, L = x1 - x0, sag = min(L * 0.22, h * 0.45), Y = t => ay - sag * 4 * t * (1 - t);
      if (p.link === 'rope') { const c = 6 + b.detail * 4, A = []; for (let k = 0; k <= c; k++) A.push([lerp(x0, x1, k / c), Y(k / c), 0]); b.sweep(A, r * 0.22, b.seg(7, 5), { mat: 'chain' }); }
      else { const lk = r * 0.62, c = max(3, round(L * 1.12 / (lk * 1.35) / [1.5, 1, 1][b.detail])), sc = L * 1.1 / c / 1.35 / lk; for (let k = 0; k < c; k++) { const t = (k + 0.5) / c, dy = -sag * 4 * (1 - 2 * t), a = Math.atan2(dy, L) * 180 / PI; b.group([lerp(x0, x1, t), Y(t), 0], [k % 2 ? 90 : 0, 0, a], () => b.ring(lk * 0.55, lk * 0.16, b.detail === 2 ? 10 : 6, b.detail ? 4 : 3, { rot: [90, 0, 0], phase: 30, scale: [1.5 * sc, 1, 1], mat: 'chain' })); } }
    }
  }
});

prop({
  id: 'fence', name: 'Wooden fence', cat: 'Walls', style: { wonk: 0.7, wear: 0.5 },
  params: [R('l', 'Length', 0.8, 10, 0.1, 2.4, 'm'), R('h', 'Height', 0.5, 2.4, 0.05, 1.1, 'm'), S('type', 'Type', { picket: 'Pickets', rail: 'Ranch rails', palisade: 'Sharpened logs', board: 'Closed boards' }, 'picket'), ...PS.PLAN, R('gap', 'Density', 0.4, 1.6, 0.1, 1), R('posts', 'Posts', 2, 6, 1, 3), R('missing', 'Missing boards', 0, 1, 0.05, 0.1)],
  colors: { wood: ['Boards', '#c6925a', 0.9], frame: ['Posts and rails', '#98683a', 0.9], woodDark: ['Grain', '#55341b', 0.95], cut: ['Cut wood', '#e3bd88', 0.9], metal: ['Nails', '#6a7077', 0.5, 0.8] },
  make(b, p) {
    PS.run(b, p, p.l, 0.06, K => fenceRun(b, p, K), () => b.box(0.12, p.h * 1.08, 0.12, { at: [0, p.h * 0.54, 0], mat: 'frame', bev: 0.016 }));
  }
});
function fenceRun(b, p, K) {
    const { l, h } = p, q = b.fork(2 + K * 100), T0 = p.type, ps = 0.1;
    if (T0 === 'palisade') {
      const n = max(3, round(l / 0.17 * p.gap)), r = l / n * 0.52;
      for (let i = 0; i < n; i++) { if (q.chance(p.missing * 0.5)) continue; const H = h * q.range(0.9, 1.06), f = b.fork(), sg = b.seg(8, 6); b.group([-l / 2 + l * (i + 0.5) / n, 0, f.sym(0.02) * b.wonk], [f.sym(2) * b.wonk, f.range(0, 360), f.sym(2) * b.wonk], () => { b.lathe([[r * 1.04, 0], [r, H - r * 2.6], [r * 0.94, H - r * 2.5], [r * 0.12, H]], sg, { mat: 'wood', tint: f.sym(1), smooth: 60, caps: 'top', slot: k => k === 2 ? 'cut' : 'wood', rFn: (t, y, R) => R * (1 + PS.noise(sin(t) * 1.5 + i, y * 2, cos(t) * 1.5, b.seed) * 0.12 * b.wonk) }); }); }
      for (const y of [0.3, 0.72]) for (const s of [1]) b.plank(l * 0.98, 0.1, 0.05, { at: [0, h * y, -(r + 0.022) * s], rot: [0, 180, 0], mat: 'frame' });
      for (const y of [0.3, 0.72]) { b.sweep([[-l / 2 + 0.01, h * y + 0.02, r + 0.012], [-l / 6, h * y, r + 0.016], [l / 6, h * y + 0.012, r + 0.016], [l / 2 - 0.01, h * y - 0.012, r + 0.012]], 0.016, b.seg(6, 4), { mat: 'cut' }); }
      return;
    }
    const zP = T0 === 'rail' ? 0 : -0.075;
    for (let i = 0; i < p.posts; i++) { const x = lerp(-l / 2 + ps / 2, l / 2 - ps / 2, i / (p.posts - 1)), f = b.fork(), H = T0 === 'rail' ? h : h * 0.92; b.group([x, 0, zP], [f.sym(1.5) * b.wonk, 0, f.sym(1.5) * b.wonk], () => { b.plank(H, ps, ps, { at: [0, H / 2, 0], rot: [0, 0, 90], mat: 'frame', both: true, bev: 0.014 }); b.box(ps * 1.25, 0.03, ps * 1.25, { at: [0, H + 0.012, 0], mat: 'frame', top: [0.75, 0.75], bev: 0.006 }); }); }
    if (T0 === 'rail') { const n = max(2, round(3 * p.gap)); for (let s = 0; s < p.posts - 1; s++) for (let i = 0; i < n; i++) { if (q.chance(p.missing * 0.6)) continue; const L = (l - ps) / (p.posts - 1), y = h * lerp(0.22, 0.86, i / (n - 1)); b.plank(L + 0.05, 0.13, 0.035, { at: [-l / 2 + ps / 2 + L * (s + 0.5), y, ps / 2 + 0.017 + (s % 2) * 0.003], both: true, wonk: 1.3 }); for (const e of [-1, 1]) for (const v of [-0.03, 0.03]) b.stud(0.01, [-l / 2 + ps / 2 + L * (s + 0.5) + e * (L / 2 - 0.02), y + v, ps / 2 + 0.036], 'z'); } return; }
    for (const y of [0.24, 0.74]) b.plank(l, 0.09, 0.045, { at: [0, h * y, -0.0225], mat: 'frame', both: true, wonk: 0.4 });
    const closed = T0 === 'board', n = max(3, round(l / 0.17 * p.gap)), st = l / n, bw = st * (closed ? 0.965 : 0.68);
    for (let i = 0; i < n; i++) {
      if (q.chance(p.missing * 0.7)) continue; const f = b.fork(), H = h * (closed ? 1 : 0.98) * (1 + f.sym(0.035) * b.wonk), x = -l / 2 + st * (i + 0.5), W = bw / 2, t = 0.028, y0 = 0.05;
      b.group([x, 0, t / 2 + 0.001], [0, 0, f.sym(2.2) * b.wonk], () => {
        if (closed) b.plank(H - y0, bw, t, { at: [0, (H + y0) / 2, 0], rot: [0, 0, 90], both: true });
        else { b.extrude([[-W, y0], [W, y0 + f.sym(0.012)], [W, H - W * 1.1], [f.sym(0.006), H], [-W, H - W * 1.1]], t, { mat: 'wood', tint: f.sym(1), bev: 0.007 }); if (b.detail) { const L = H * f.range(0.15, 0.4), y = f.range(0.2, 0.5) * H, g = f.sym(W * 0.5); for (const s of [1, -1]) b.decal([[-0.004, 0], [0, -L / 2], [0.005, 0], [0, L / 2]], { at: [g, y + L / 2, s * (t / 2 + 0.0012)], rot: [0, s > 0 ? 0 : 180, 0], mat: 'woodDark' }); } }
        for (const y of [0.24, 0.74]) b.stud(0.009, [f.sym(W * 0.4), h * y, t / 2], 'z');
      });
    }
}

prop({
  id: 'wall', name: 'Brick wall', cat: 'Walls', style: { wonk: 0.4, wear: 0.4, tint: 0.8 },
  params: [R('l', 'Length', 0.6, 10, 0.1, 2, 'm'), R('h', 'Height', 0.4, 2.6, 0.1, 1.3, 'm'), R('d', 'Thickness', 0.12, 0.5, 0.01, 0.24, 'm'), ...PS.PLAN, R('brick', 'Brick size', 0.6, 2, 0.1, 1.2), R('broken', 'Broken top', 0, 1, 0.05, 0.5), T('cap', 'Cap stones', false), T('rubble', 'Rubble', true)],
  colors: { brick: ['Bricks', '#b9573f', 0.9], brick2: ['Second brick', '#a14a38', 0.9], mortar: ['Mortar', '#b8ab98', 1], cap: ['Cap stones', '#bdb6a8', 0.95] },
  make(b, p) {
    PS.run(b, p, p.l, p.d * 0.56, K => brickRun(b, p, K), () => PS.pillar(b, p.d * 1.12, p.h, { style: 'brick', mat: 'brick', top: 'flat', base: false }));
  }
});
function brickRun(b, p, K) {
    const { l, d } = p, bh = 0.1 * p.brick, bl = 0.26 * p.brick, rows = max(2, round(p.h / bh)), n = max(2, round(l / bl)), L = l / n, H = p.h / rows, m = 0.008 * p.brick;
    const q = b.fork(4 + K * 100), prof = []; for (let i = 0; i <= n * 2; i++) prof.push(p.cap ? rows : max(1, rows * (1 - p.broken * (0.35 + 0.65 * (PS.noise(i * 0.42 + 3, b.seed * 0.37, K * 5, b.seed) * 0.5 + 0.5)) * (i % 2 ? 1 : 0.94))));
    const free = []; // half-brick grid of what stands
    const stands = (r, a, c) => { for (let k = a; k < c; k++) if (r + 0.7 > prof[max(0, min(n * 2, k))]) return false; return true; };
    for (let r = 0; r < rows; r++) {
      const o = r % 2; let run = null; const flush = e => { if (run != null) { const x0 = -l / 2 + run * L / 2, x1 = -l / 2 + e * L / 2; b.box(x1 - x0 - m * 6, H + 0.001, d - 0.035, { at: [(x0 + x1) / 2, H * (r + 0.5) - 0.016 * p.brick + (r ? 0 : 0.016 * p.brick), 0], mat: 'mortar', bev: 0 }); run = null; } };
      for (let k = o ? -1 : 0; k < n * 2; k += 2) {
        const a = max(0, k), c = min(n * 2, k + 2); if (c <= a) continue;
        if (!stands(r, a, c)) { flush(a); continue; } if (run == null) run = a;
        const x0 = -l / 2 + a * L / 2, x1 = -l / 2 + c * L / 2, f = b.fork(), top = !stands(r + 1, a, c), w = b.wonk * (top ? 2.2 : 1);
        b.box(x1 - x0 - m * 2, H - m * 2, d + f.sym(0.012) * b.wonk, { at: [(x0 + x1) / 2, H * (r + 0.5), f.sym(0.006) * w], rot: [f.sym(1) * w, f.sym(1.6) * w, f.sym(0.8) * w], mat: f.chance(0.3) ? 'brick2' : 'brick', tint: f.sym(1), bev: 0.011 * p.brick });
        if (r === rows - 1 || top) free.push([(x0 + x1) / 2, r]);
      }
      flush(n * 2);
    }
    if (p.cap) { const c = max(1, round(l / 0.6)); for (let i = 0; i < c; i++) { const f = b.fork(); b.box(l / c - 0.01, 0.08, d + 0.09, { at: [-l / 2 + l / c * (i + 0.5), p.h + 0.036, 0], rot: [0, f.sym(1.5) * b.wonk, 0], mat: 'cap', tint: f.sym(1), bev: 0.016 }); } }
    if (p.rubble && p.broken > 0.1 && !p.cap) { const c = round(3 + p.broken * 6); for (let i = 0; i < c; i++) { const s = q.range(0.5, 1), side = q.chance(0.7) ? 1 : -1; b.box(bl * s, H * 0.85, d * 0.5, { at: [q.sym(l * 0.45), H * 0.38, side * (d * 0.8 + q.next() * 0.25)], rot: [q.sym(12), q.range(0, 180), q.sym(14)], mat: q.chance(0.5) ? 'brick' : 'brick2', tint: q.sym(1), bev: 0.012 * p.brick }); } }
}

})();
