/* Vehicles, light: sedan, SUV, minivan, pickup, van and bus. Built from vehicle-kit.js; they face +z. */
(function () {
'use strict';
const PS = globalThis.PS, K = PS.vehicle, { R, T, S, prop, lerp } = PS;
const { max, min, round, abs, sin, cos, PI } = Math;
const { line, skin, soft, rect, band, text, on, pane, axles, plate, mirror, lightbar, beacon, wiper, handle, pair, colors, STYLE } = K;
const when = (p, f) => Object.assign(p, { when: f });
const STEER = K.STEER = R('steer', 'Front wheel turn', -35, 35, 1, 0, '°'), RIMS = def => S('rims', 'Wheels', { alloy: 'Alloy', multi: 'Many spokes', steel: 'Steel' }, def);
const rims = (p, o) => Object.assign({ kind: p.rims === 'steel' ? 'steel' : 'alloy', spokes: p.rims === 'multi' ? 9 : 5 }, o);
const SHOW = 'body trim dark glass shine chrome head tail amber tire rim plate';

/* Side windows of a cabin: one dark field between the end pillars, with panes cut at the pillars [z, width].
 * o.z0 and o.z1 set the ends instead, o.only picks a side, o.mats colors single panes. */
const sideGlass = K.sideGlass = (b, C, o) => {
  const { yb, yt } = o, m = o.m == null ? 0.05 : o.m, lean = o.lean || 0, A = (z, y) => z == null ? C.part.zf(y) - m : z, B = (z, y) => z == null ? C.part.zb(y) + m : z, all = [[A(o.z1, yb), yb], [A(o.z1, yt), yt], [B(o.z0, yt), yt], [B(o.z0, yb), yb]], opt = o.only ? { only: o.only } : {};
  C.side([soft(b, all, 0.07)], Object.assign({ mat: 'trim', raise: 0.006 }, opt)); const inner = PS.inset(all, 0.022), cuts = [[1e3, 0], ...o.cuts, [-1e3, 0]], L = [], X = (q, s, y) => q[0] + s * q[1] / 2 + (y - (yb + yt) / 2) * lean;
  for (let i = 0; i < cuts.length - 1; i++) { let g = inner; const a = cuts[i], c = cuts[i + 1]; if (i) g = K.clip(g, [X(a, -1, yb), yb], [X(a, -1, yt), yt]); if (c[0] > -1e3) g = K.clip(g, [X(c, 1, yt), yt], [X(c, 1, yb), yb]); if (g.length > 2 && abs(K.area(g)) > 0.008) L.push(g); }
  L.forEach((g, i) => pane(b, C.side, g, { seal: 0, r: o.r || 0.05, mat: o.mats && o.mats[i], shine: o.shine, o: opt })); return L;
};
const mir = (s, P) => P.map(a => [a[0] * s, a[1]]);
/* Checker strip along both sides between z0 and z1. */
const checker = (C, z0, z1, y, h) => { const n = 2 * round((z1 - z0) / h / 2), k = (z1 - z0) / n, A = []; for (let i = 0; i < n; i++) A.push(rect(z0 + k * i, y + (i % 2 ? 0 : h / 2), z0 + k * (i + 1), y + (i % 2 ? h / 2 : h))); C.side(A, { mat: 'paint', lift: 0.0028 }); };
/* Steel guard in front of the grille. */
const pushBar = K.pushBar = (b, z, w, y0, y1) => { pair(s => b.box(0.05, y1 - y0, 0.09, { at: [s * w * 0.3, (y0 + y1) / 2, z + 0.05], mat: 'trim', bev: 0.014, top: [1, 0.7] })); for (const y of [y1 - 0.03, lerp(y0, y1, 0.45)]) b.sweep([[-w * 0.5, y, z - 0.05], [-w * 0.44, y, z + 0.075], [w * 0.44, y, z + 0.075], [w * 0.5, y, z - 0.05]], 0.022, b.seg(8, 5), { mat: 'trim', up: [0, 1, 0] }); };
const fog = (b, at, r) => b.cyl(r, 0.02, b.seg(12, 7), { at: [at[0], at[1], at[2] + 0.006], rot: [90, 0, 0], mat: 'head', bev: 0.004 });

/* Front of a car: lamps, grille, intake and number plate, between the heights o.y0 and o.y1. o.x is half the width there. */
const nose = K.nose = (b, C, q, o) => {
  const y = t => lerp(o.y0, o.y1, t), X = o.x, g = o.grille || 'slats', rim = o.chrome ? 'chrome' : 'trim', gx = X * (g === 'slats' ? 0.46 : g === 'wide' ? 0.56 : 0.5);
  pair(s => {
    const L = o.lamp === 'tall' ? [[X * 0.66, y(0.6)], [X, y(0.66)], [X - 0.02, y(1.02)], [X * 0.74, y(0.93)]] : o.lamp === 'box' ? [[X * 0.6, y(0.63)], [X, y(0.63)], [X, y(0.93)], [X * 0.6, y(0.93)]] : [[X * 0.53, y(0.675)], [X, y(0.755)], [X - 0.03, y(0.945)], [X * 0.57, y(0.872)]];
    const at = (u, v) => { const a = [lerp(L[0][0], L[1][0], u), lerp(L[0][1], L[1][1], u)], c = [lerp(L[3][0], L[2][0], u), lerp(L[3][1], L[2][1], u)]; return [lerp(a[0], c[0], v), lerp(a[1], c[1], v)]; }, cell = (u0, u1) => [at(u0, 0.15), at(u1, 0.15), at(u1, 0.85), at(u0, 0.85)];
    C.front([soft(b, mir(s, L), 0.03)], { mat: 'trim', raise: 0.006 }); C.front([soft(b, mir(s, cell(0.07, 0.68)), 0.02)], { mat: 'head', lift: 0.011 }); C.front([soft(b, mir(s, cell(0.73, 0.95)), 0.014)], { mat: 'amber', lift: 0.011 });
    if (o.fog !== false) { const fx = X * 0.77, z = C.zf(fx, y(0.3)); C.front([soft(b, rect(s * (fx - 0.11), y(0.2), s * (fx + 0.11), y(0.4)), 0.03)], { mat: 'trim', raise: 0.005 }); if (z != null) fog(b, [s * fx, y(0.3), z], min(0.045, (o.y1 - o.y0) * 0.075)); }
  });
  const y0 = g === 'slats' ? 0.62 : 0.56, y1 = g === 'slats' ? 0.865 : 0.95, G = k => [[-gx + k, y(y0) + k], [gx - k, y(y0) + k], [gx * 1.07 - k, y(y1) - k], [-gx * 1.07 + k, y(y1) - k]], h = y(y1) - y(y0) - 0.05;
  C.front([soft(b, G(0), 0.04)], { mat: rim, raise: 0.012 }); C.front([soft(b, G(0.022), 0.03)], { mat: 'dark', lift: 0.0135 });
  if (g === 'bars') { const n = 7; C.front(Array.from({ length: n }, (_, i) => { const x = lerp(-gx + 0.09, gx - 0.09, i / (n - 1)); return rect(x - gx * 0.055, y(y0) + 0.025, x + gx * 0.055, y(y1) - 0.025); }), { mat: rim, raise: 0.02 }); }
  else { const n = max(2, round(h / 0.032)); C.front(Array.from({ length: n }, (_, i) => { const v = y(y0) + 0.025 + h * (i + 0.5) / n; return rect(-gx + 0.025, v - 0.004, gx - 0.025, v + 0.004); }), { mat: g === 'wide' && !o.chrome ? 'trim' : rim, raise: 0.017 }); if (g === 'wide') C.front([rect(-gx - 0.01, y(0.5 * (y0 + y1)) - 0.02, gx + 0.01, y(0.5 * (y0 + y1)) + 0.02)], { mat: rim, raise: 0.024 }); }
  C.front([soft(b, rect(-X * 0.53, y(0.14), X * 0.53, y(0.37)), 0.04)], { mat: 'trim', raise: 0.005 }); if (b.detail) C.front([0.2, 0.255, 0.31].map(t => rect(-X * 0.49, y(t) - 0.004, X * 0.49, y(t) + 0.004)), { mat: 'dark', lift: 0.007 });
  const py = y(0.475); plate(b, q, [0, py, C.zf(0, py) + 0.004], null, 0.42);
};
/* Rear lights from the outline P of the left one, with a reversing lamp and a turn signal. */
const tails = (b, C, P) => { const x = P.map(a => a[0]), y = P.map(a => a[1]), x0 = min(...x), x1 = max(...x), y0 = min(...y), y1 = max(...y), tall = y1 - y0 > x1 - x0; pair(s => { C.rear([soft(b, mir(s, P), 0.03)], { mat: 'tail', raise: 0.01, edge: 'trim' }); const c = (u0, v0, u1, v1) => [rect(s * lerp(x0, x1, u0), lerp(y0, y1, v0), s * lerp(x0, x1, u1), lerp(y0, y1, v1))]; if (tall) { C.rear(c(0.2, 0.3, 0.8, 0.45), { mat: 'plate', lift: 0.012 }); C.rear(c(0.2, 0.5, 0.8, 0.66), { mat: 'amber', lift: 0.012 }); } else { C.rear(c(0.2, 0.3, 0.52, 0.54), { mat: 'plate', lift: 0.012 }); C.rear(c(0.58, 0.3, 0.9, 0.54), { mat: 'amber', lift: 0.012 }); } }); };

/* Body with a bonnet and a separate cabin. Heights are given for a car of height c.h and scaled to p.h. */
/* Settings with the wheels kept small enough for the fender, y high over the front wheel of a car with height h and sill low. */
const fit = (p, h, low, y) => Object.assign({}, p, { r: min(p.r, (low + (y - low) * (p.h - low) / (h - low)) / 2 - 0.07) });
const car = (b, p, c) => {
  const F = p.l / 2, B = c.B == null ? -F : c.B, W = p.w / 2, H = p.h, low = c.low, r = p.r, Y = v => low + (v - low) * (H - low) / (c.h - low), k = c.cowl, tail = c.tail, top = c.top.map(q => [q[0], Y(q[1])]);
  const body = on(b, skin(b, { w: p.w, low, top, t: [0, 0.13, 0.42, 0.7, 0.91, 1], side: [[0, 0.055], [0.13, 0.022], [0.42, 0.002], [0.7, 0], [0.91, 0.026], [1, c.shoulder || 0.085]], front: [[0, F - 0.07], [0.13, F - 0.012], [0.42, F], [0.7, F - 0.035], [0.91, F - 0.1], [1, F - 0.18]], back: c.back || [[0, B + 0.12], [0.13, B + 0.03], [0.42, B], [0.7, B + 0.03], [0.91, B + 0.045], [1, B + 0.1]], rf: c.rf || 0.26, rb: c.rb == null ? 0.2 : c.rb, bow: c.bow || 0.13, bowB: c.bowB == null ? 0.07 : c.bowB, crown: 0.035, flare: c.flare || 0.016,
    arches: [{ z: c.zA, y: r + 0.01, r: r + 0.05 }, ...(c.zB == null ? [] : [{ z: c.zB, y: r + 0.01, r: r + 0.05 }])], z: [F - 0.42, k, ...c.z, tail, B + 0.3], pin: [c.zA - 0.6, c.zB == null ? k - 0.6 : c.zB + 0.6], hole: [tail, k], plan: c.plan || [[B, 0.05], [B + 0.8, 0], [k, 0], [F, 0.05]], slot: c.clad ? (j, z, a) => j < 1 || (a && j < 2) ? 'trim' : undefined : null }));
  const G = c.cab, g0 = Y(G.y), cab = on(b, skin(b, { w: p.w, low: g0, top: G.roof.map(q => [q[0], H - q[1]]), t: [0, 0.14, 0.83, 0.94, 1], side: G.side, front: G.front, back: G.back, rf: [[0, 0.24], [0.94, 0.15], [1, 0.1]], rb: G.rb, bow: 0.1, bowB: G.bowB, crown: 0.02, z: c.z, pin: G.pin, floor: false }));
  b.box(p.w - 0.5, 0.5, F - B - 1.0, { at: [0, low + 0.27, (F + B) / 2], mat: 'dark', bev: 0 });
  for (const z of c.zB == null ? [c.zA] : [c.zA, c.zB]) { const y = min(r * 2 + 0.05, line(top)(z - r) - 0.04, line(top)(z + r) - 0.04); b.box(p.w - 0.56, y - low - 0.05, r * 2 + 0.16, { at: [0, (y + low + 0.05) / 2, z], mat: 'dark', bev: 0 }); } // inner wall of the wheel arches
  // glass
  const yb = Y(G.yb), yt = g0 + (H - g0) * 0.83; sideGlass(b, cab, { yb, yt, cuts: G.cuts, lean: G.lean == null ? -0.12 : G.lean });
  const glass = (m, y0, y1) => { const x = y => cab.part.hw(y, 0) - m - (b.detail ? 0 : 0.07); return [[-x(y0), y0], [x(y0), y0], [x(y1), y1], [-x(y1), y1]]; }; pane(b, cab.front, glass(0.075, Y(G.y + 0.055), yt + 0.03), { r: 0.07, o: { deep: 2 } }); pane(b, cab.rear, glass(0.095, Y(G.yr || G.yb + 0.025), yt + (G.dr || 0.02)), { r: 0.07, o: { deep: 2 } });
  for (const x of [-0.14, -0.66]) wiper(b, cab, [x * W / 0.92, Y(G.y + 0.065)], [(x + 0.55) * W / 0.92, Y(G.y + 0.13)]);
  // door, bonnet and sill lines
  const Lb = low + 0.09, yd = z => line(top)(z) - 0.012, zd = k - 0.12, lift = r + 0.13, arc = c.zB == null ? [] : Array.from({ length: 5 }, (_, i) => { const a = lerp(8, 78, i / 4) * PI / 180; return [c.zB + cos(a) * lift, r + sin(a) * lift]; }), zq = c.zq, zp = c.zp, zs = arc.length ? arc[0][0] : zq;
  const cut = arc.length ? arc.filter(a => a[0] > zq + 0.01) : [], doors = [[zd, yd(zd)], [zd + 0.02, Lb + 0.12], [zd - 0.02, Lb], [zp, Lb], ...(cut.length ? [[zs, Lb], ...cut] : [[zq, Lb]]), [zq, yd(zq)]];
  const lines = () => { body.seam(zp > zq ? [doors, [[zp, yd(zp)], [zp, Lb]]] : [doors]); const hx = W - 0.2; body.roof(band([[-hx, k - 0.02], [-hx + 0.02, F - 0.55], [-hx + 0.14, F - 0.33], [hx - 0.14, F - 0.33], [hx - 0.02, F - 0.55], [hx, k - 0.02]], 0.011), { mat: 'dark', lift: 0.0035 }); };
  for (const z of c.handles) handle(b, body, z, Y(c.hy), { mat: p.chrome ? 'chrome' : c.clad ? 'trim' : 'body' }); body.side([rect(k - 0.25, low + 0.03, zs + 0.02, low + 0.075)], { mat: 'trim', raise: 0.012 });
  pair(s => mirror(b, s, [s * (cab.part.hw(yb, 0) - 0.03), Y(G.yb - 0.005), k - 0.42], c.mirror || 1, { mat: c.clad ? 'trim' : 'body' }));
  return { F, B, W, H, Y, low, body, cab, yb, yt, zd, zp, zq, arc, zs, Lb, yd, lines, doors };
};

/* ---------- sedan ---------- */
prop({
  id: 'sedan', name: 'Sedan', cat: 'Vehicles', style: STYLE,
  params: [S('type', 'Type', { common: 'Common', taxi: 'Taxi', police: 'Police' }, 'common'), R('l', 'Length', 4.1, 5.3, 0.05, 4.7, 'm'), R('w', 'Width', 1.65, 2.05, 0.01, 1.84, 'm'), R('h', 'Height', 1.3, 1.65, 0.01, 1.45, 'm'), R('r', 'Wheel radius', 0.28, 0.4, 0.005, 0.335, 'm'), RIMS('alloy'), STEER, when(T('sign', 'Roof sign or lights', true), p => p.type !== 'common'), when(T('bar', 'Push bar', true), p => p.type === 'police'), T('chrome', 'Chrome trim', true)],
  colors: colors(SHOW + ' body2 red blue paint', { paint: ['Lettering and pattern', '#1d2430', 0.6], sign: ['Taxi sign', '#ffe9a8', 0.4, 0, 0.35] }),
  looks: { type: { taxi: { colors: { body: '#f2b61d' }, params: { rims: 'steel' } }, police: { colors: { body: '#28313a', rim: '#8e979d' }, params: { rims: 'steel', chrome: false } } } },
  make(b, p) {
    p = fit(p, 1.45, 0.19, 0.86);
    const F = p.l / 2, B = -F, k = F - 1.42, tail = B + 0.72, q = b.fork(1), zp = -0.26 + (F - 2.35) * 0.3, zq = tail + 0.36;
    const X = car(b, p, {
      h: 1.45, low: 0.19, zA: F - 0.9, zB: B + 1.03, cowl: k, tail, z: [0.35, -0.2, -0.75], zp, zq, handles: [zp + 0.17, zq + 0.2], hy: 0.83, top: [[B, 0.95], [B + 0.3, 0.985], [tail, 0.985], [0, 0.94], [k, 0.915], [k + 0.5, 0.86], [F - 0.3, 0.755], [F, 0.7]],
      cab: { y: 0.9, yb: 1.005, yr: 1.03, roof: [[-1.2, 0.045], [-0.35, 0], [0.2, 0.02]], side: [[0, 0.085], [0.14, 0.095], [0.83, 0.235], [0.94, 0.28], [1, 0.37]], front: [[0, k + 0.13], [0.14, k], [0.83, k - 0.62], [0.94, k - 0.74], [1, k - 0.9]], back: [[0, tail - 0.24], [0.14, tail - 0.12], [0.83, tail + 0.42], [0.94, tail + 0.55], [1, tail + 0.7]], pin: [0, -0.35], cuts: [[zp, 0.075], [zq, 0.035]] }
    }), { body, cab, Y, W, low, zd, arc, Lb, yd } = X, x = W - 0.05, hx = W - 0.2;
    if (p.type === 'police') body.side([[[zd - 0.006, yd(zd) + 0.006], [zq, yd(zq) + 0.006], ...arc.filter(a => a[0] > zq + 0.01).reverse(), [arc[0][0], Lb], [zd - 0.006, Lb]]], { mat: 'body2', lift: 0.0018 });
    X.lines(); body.roof(band([[-hx, tail - 0.06], [-hx, B + 0.14], [hx, B + 0.14], [hx, tail - 0.06]], 0.011), { mat: 'dark', lift: 0.0035 }); body.seam([[[tail - 0.1, Y(0.86)], [tail - 0.25, Y(0.86)], [tail - 0.25, Y(0.73)], [tail - 0.1, Y(0.73)], [tail - 0.1, Y(0.86)]]], { only: -1, w: 0.008 });
    nose(b, body, q, { y0: low, y1: Y(0.7), x, chrome: p.chrome });
    tails(b, body, [[0.44, Y(0.69)], [x, Y(0.7)], [x - 0.02, Y(0.86)], [0.48, Y(0.83)]]); pair(s => { b.cyl(0.032, 0.14, b.seg(10, 6), { at: [s * 0.55, low + 0.03, B + 0.1], rot: [90, 0, 0], mat: 'chrome', bev: 0.006 }); body.rear([soft(b, rect(s * 0.62, Y(0.33), s * 0.76, Y(0.36)), 0.01)], { mat: 'tail', raise: 0.005 }); });
    body.rear([soft(b, [[-0.3, Y(0.62)], [0.3, Y(0.62)], [0.33, Y(0.8)], [-0.33, Y(0.8)]], 0.03)], { mat: 'trim', lift: 0.003 }); plate(b, q, [0, Y(0.705), body.zb(0, Y(0.705)) - 0.008], [0, 180, 0], 0.42); if (p.chrome) body.rear([rect(-0.36, Y(0.815), 0.36, Y(0.835))], { mat: 'chrome', raise: 0.008 });
    body.rear([soft(b, rect(-0.7, Y(0.215), 0.7, Y(0.29)), 0.03)], { mat: 'trim', raise: 0.005 }); axles(b, [{ z: F - 0.9, steer: p.steer }, { z: B + 1.03 }], W - 0.012, p.r, 0.215, rims(p, { cap: true }));
    const zr = -0.35, yr = cab.y(0, zr);
    if (p.type === 'taxi') {
      checker(body, arc[0][0] - 0.02, zd - 0.03, Y(0.66), 0.13); pair(s => body.label(s, text('TAXI', 0.17), (zd + zp) / 2, Y(0.5), { mat: 'paint' }));
      if (p.sign) b.group([0, yr, zr], null, () => { b.box(0.62, 0.03, 0.22, { at: [0, 0.012, 0], mat: 'trim', bev: 0.008 }); b.box(0.56, 0.17, 0.17, { at: [0, 0.11, 0], mat: 'sign', bev: 0.03, top: [0.94, 0.62] }); for (const s of [0, 180]) b.group([0, 0, 0], [0, s, 0], () => { for (const g of text('TAXI', 0.1)) b.decal(g, { at: [0, 0.112, 0.0715], rot: [-10.8, 0, 0], mat: 'paint' }); }); });
    }
    if (p.type === 'police') { pair(s => body.label(s, text('POLICE', 0.21), (zd + arc[0][0]) / 2 - 0.02, Y(0.64), { mat: 'paint' })); if (p.sign) lightbar(b, [0, yr - 0.01, zr + 0.1], 1.16); if (p.bar) pushBar(b, F - 0.02, 1.0, low + 0.06, Y(0.7)); b.sweep([[0.25, cab.y(0.25, -0.85) - 0.01, -0.85], [0.25, X.H + 0.22, -0.98]], 0.006, 4, { mat: 'trim' }); cab.roof(text(String(q.int(11, 98)), 0.36).map(g => g.map(a => [-a[0], a[1] - 0.72])), { mat: 'body2' }); }
  }
});

/* ---------- SUV ---------- */
/* Rails along a roof, with cross bars. */
const rails = (b, C, z0, z1, x, cross) => { const c = b.seg(7, 4), h = 0.055; pair(s => { const y = z => C.y(x, z), P = [[z1, 0], [z1 - 0.09, h], [(z0 + z1) / 2, h], [z0 + 0.09, h], [z0, 0]].map(([z, k]) => [s * x, (y(z) || y(z1 - 0.1)) + k - 0.004, z]); b.sweep(P, 0.017, c, { mat: 'trim', up: [0, 1, 0] }); }); if (cross) for (const t of [0.24, 0.76]) { const z = lerp(z0, z1, t); b.box(x * 2, 0.022, 0.05, { at: [0, C.y(x, z) + h + 0.012, z], mat: 'trim', bev: 0.007 }); } };
const basket = (b, C, z0, z1, x) => { const y = C.y(x, (z0 + z1) / 2) + 0.085, c = b.seg(7, 4); for (const h of [0, 0.13]) b.sweep([[-x, y + h, z0], [x, y + h, z0], [x, y + h, z1], [-x, y + h, z1]], 0.015, c, { closed: true, mat: 'trim', up: [0, 1, 0] }); const n = max(4, round((z1 - z0) / 0.16)); for (let i = 1; i < n; i++) b.box(x * 2, 0.014, 0.035, { at: [0, y, lerp(z0, z1, i / n)], mat: 'trim', bev: 0 }); pair(s => { for (let i = 0; i <= 4; i++) b.cyl(0.011, 0.13, 6, { at: [s * x, y + 0.065, lerp(z0, z1, i / 4)], mat: 'trim', bev: 0 }); }); return y; };
prop({
  id: 'suv', name: 'SUV', cat: 'Vehicles', style: STYLE,
  params: [R('l', 'Length', 4.1, 5.4, 0.05, 4.75, 'm'), R('w', 'Width', 1.75, 2.15, 0.01, 1.94, 'm'), R('h', 'Height', 1.6, 2, 0.01, 1.8, 'm'), R('r', 'Wheel radius', 0.33, 0.46, 0.005, 0.385, 'm'), RIMS('alloy'), STEER, S('rack', 'Roof', { none: 'Plain', rails: 'Rails', bars: 'Rails and cross bars', basket: 'Cargo basket' }, 'bars'), T('spare', 'Spare wheel', false), T('bar', 'Front guard', false), T('clad', 'Black cladding', true), T('chrome', 'Chrome trim', false)],
  colors: colors(SHOW + ' metal', { body: ['Body', '#8b3a2c', 0.32, 0.2], cargo: ['Luggage', '#c08a4e', 0.8] }),
  make(b, p) {
    p = fit(p, 1.8, 0.29, 1.055);
    const F = p.l / 2, B = -F, k = F - 1.36, q = b.fork(1), zp = -0.13 + (F - 2.37) * 0.3, zq = B + 1.28, zA = F - 0.92, zB = B + 0.98, tail = B + 0.16;
    const X = car(b, p, {
      h: 1.8, low: 0.29, zA, zB, cowl: k, tail, z: [0.35, -0.2, -0.75, -1.3], zp, zq, handles: [zp + 0.17, zq + 0.17], hy: 1.0, clad: p.clad, mirror: 1.15, flare: 0.024, rf: 0.24, top: [[B, 1.13], [0, 1.1], [k, 1.09], [k + 0.4, 1.06], [F - 0.35, 1.0], [F, 0.94]], back: [[0, B + 0.1], [0.13, B + 0.02], [0.42, B], [0.7, B + 0.03], [1, B + 0.07]],
      cab: { y: 1.05, yb: 1.16, yr: 1.2, dr: 0.01, roof: [[B + 0.4, 0.05], [-0.5, 0], [0.3, 0.025]], side: [[0, 0.085], [0.14, 0.095], [0.83, 0.195], [0.94, 0.235], [1, 0.33]], front: [[0, k + 0.13], [0.14, k], [0.83, k - 0.5], [0.94, k - 0.62], [1, k - 0.78]], back: [[0, B + 0.06], [0.14, B + 0.09], [0.83, B + 0.33], [0.94, B + 0.36], [1, B + 0.46]], rb: 0.16, bowB: 0.06, pin: [0, -0.6], cuts: [[zp, 0.075], [zq, 0.075]], lean: -0.08 }
    }), { body, cab, Y, W, low } = X, x = W - 0.05;
    X.lines(); nose(b, body, q, { y0: low, y1: Y(0.94), x, chrome: p.chrome, grille: 'bars', lamp: 'box' }); body.front([soft(b, rect(-0.36, low + 0.02, 0.36, low + 0.075), 0.02)], { mat: 'metal', raise: 0.02 });
    tails(b, body, [[x - 0.2, Y(0.74)], [x, Y(0.74)], [x - 0.01, Y(1.07)], [x - 0.16, Y(1.07)]]); body.rear(band([[-x + 0.24, Y(1.11)], [-x + 0.24, Y(0.62)], [x - 0.24, Y(0.62)], [x - 0.24, Y(1.11)]], 0.011), { mat: 'dark', lift: 0.0035 }); body.rear([soft(b, rect(-W + 0.12, low + 0.05, W - 0.12, Y(0.56)), 0.04)], { mat: p.clad ? 'trim' : 'body', raise: 0.02 }); pair(s => body.rear([rect(s * 0.6, Y(0.47), s * 0.78, Y(0.505))], { mat: 'tail', raise: 0.026 }));
    const pz = Y(p.spare ? 0.45 : 0.8); plate(b, q, [p.spare ? -0.45 : 0, pz, body.zb(0, pz) - (p.spare ? 0.03 : 0.008)], [0, 180, 0], 0.42); if (!p.spare) handle2(b, body, 0, Y(0.93), 0.24);
    b.box(0.9, 0.03, 0.16, { at: [0, X.H - 0.075, B + 0.33], mat: 'body', bev: 0.012, rot: [6, 0, 0] }); if (b.detail) b.group([0, X.H - 0.095, B + 0.27], [0, 180, 0], () => PS.quad(b, 0.3, 0.018, { at: [0, 0.01, 0.016], mat: 'tail' }));
    if (p.spare) { const y = Y(0.83), z = body.zb(0, y); b.box(0.2, 0.2, 0.1, { at: [0, y, z - 0.03], mat: 'trim' }); b.group([0, y, z - 0.19], [0, 180, 0], () => { b.group([0, 0, 0], [90, 0, 0], () => { b.lathe([[0.1, -0.1], [p.r * 0.8, -0.115], [p.r * 0.95, -0.09], [p.r, -0.05], [p.r, 0.05], [p.r * 0.95, 0.09], [p.r * 0.8, 0.115], [p.r * 0.72, 0.1]], b.seg(24, 12), { mat: 'tire', caps: false }); b.lathe([[p.r * 0.74, 0.1], [p.r * 0.7, 0.12], [p.r * 0.2, 0.135], [0, 0.135]], b.seg(24, 12), { mat: 'body', caps: false, smooth: 40 }); }); }); }
    pair(s => b.cyl(0.036, 0.14, b.seg(10, 6), { at: [s * 0.6, low + 0.02, B + 0.08], rot: [90, 0, 0], mat: 'chrome', bev: 0.006 })); axles(b, [{ z: zA, steer: p.steer }, { z: zB }], W - 0.034, p.r, 0.245, rims(p));
    if (p.bar) pushBar(b, F - 0.02, 1.15, low + 0.1, Y(0.95)); const rx = W - 0.36, r0 = B + 0.62, r1 = k - 0.92;
    if (p.rack === 'rails' || p.rack === 'bars') rails(b, cab, r0, r1, rx, p.rack === 'bars');
    if (p.rack === 'basket') { const y = basket(b, cab, r0, r1, rx) + 0.01, L = r1 - r0; b.box(rx * 0.86, 0.24, L * 0.36, { at: [-rx * 0.46, y + 0.12, r0 + L * 0.25], mat: 'cargo', bev: 0.03 }); b.box(rx * 0.8, 0.3, L * 0.3, { at: [rx * 0.5, y + 0.15, r0 + L * 0.24], mat: 'trim', bev: 0.035 }); b.cyl(0.13, rx * 1.7, b.seg(14, 8), { at: [0, y + 0.13, r0 + L * 0.66], rot: [0, 0, 90], mat: 'cargo', tint: -1, bev: 0.03 }); if (b.detail) for (const s of [-0.5, 0.5]) b.cyl(0.133, 0.035, b.seg(14, 8), { at: [s * rx, y + 0.13, r0 + L * 0.66], rot: [0, 0, 90], mat: 'trim', bev: 0 }); }
  }
});
const handle2 = (b, C, x, y, w) => { const z = C.zb(x, y); if (z != null) b.box(w, 0.03, 0.02, { at: [x, y, z - 0.01], mat: 'chrome', bev: 0.007 }); };

/* ---------- minivan ---------- */
prop({
  id: 'minivan', name: 'Minivan', cat: 'Vehicles', style: STYLE,
  params: [R('l', 'Length', 4.4, 5.5, 0.05, 5, 'm'), R('w', 'Width', 1.75, 2.15, 0.01, 1.96, 'm'), R('h', 'Height', 1.55, 2.05, 0.01, 1.76, 'm'), R('r', 'Wheel radius', 0.28, 0.4, 0.005, 0.34, 'm'), RIMS('multi'), STEER, S('rack', 'Roof', { none: 'Plain', rails: 'Rails', bars: 'Rails and cross bars', box: 'Roof box' }, 'rails'), T('chrome', 'Chrome trim', true)],
  colors: colors(SHOW, { body: ['Body', '#6f8f8a', 0.32, 0.25] }),
  make(b, p) {
    p = fit(p, 1.76, 0.2, 0.995);
    const F = p.l / 2, B = -F, k = F - 1.0, q = b.fork(1), zA = F - 0.92, zB = B + 1.02, zp = 0.42 + (F - 2.5) * 0.3, zq = B + 1.32, tail = B + 0.16;
    const X = car(b, p, {
      h: 1.76, low: 0.2, zA, zB, cowl: k, tail, z: [0.7, 0.2, -0.35, -0.9, -1.45], zp, zq, handles: [zp + 0.17, zp - 0.17], hy: 0.93, mirror: 1.1, rf: 0.3, bow: 0.15, top: [[B, 1.06], [0, 1.03], [k, 1.01], [k + 0.4, 0.93], [F, 0.76]], back: [[0, B + 0.1], [0.13, B + 0.02], [0.42, B], [0.7, B + 0.02], [1, B + 0.06]],
      cab: { y: 0.97, yb: 1.09, yr: 1.13, dr: 0.01, roof: [[B + 0.4, 0.045], [-0.3, 0], [0.4, 0.03]], side: [[0, 0.085], [0.14, 0.095], [0.83, 0.2], [0.94, 0.24], [1, 0.34]], front: [[0, k + 0.16], [0.14, k + 0.02], [0.83, k - 0.72], [0.94, k - 0.87], [1, k - 1.05]], back: [[0, B + 0.05], [0.14, B + 0.08], [0.83, B + 0.27], [0.94, B + 0.31], [1, B + 0.42]], rb: 0.16, bowB: 0.06, pin: [0, -0.6], cuts: [[k - 0.55, 0.05], [zp, 0.075], [zq, 0.075]], lean: -0.05 }
    }), { body, cab, Y, W, low } = X, x = W - 0.05;
    X.lines(); body.side([rect(zq - 0.02, Y(0.905), B + 0.35, Y(0.925))], { mat: 'dark', lift: 0.004 }); body.side([[[zB + p.r + 0.12, Y(0.62)], [zB + p.r + 0.12, Y(0.645)], [zA - p.r - 0.12, Y(0.63)], [zA - p.r - 0.12, Y(0.605)]]], { mat: p.chrome ? 'chrome' : 'trim', raise: 0.01 });
    nose(b, body, q, { y0: low, y1: Y(0.79), x, chrome: p.chrome, lamp: 'tall' });
    tails(b, body, [[x - 0.19, Y(0.68)], [x, Y(0.7)], [x - 0.01, Y(1.01)], [x - 0.15, Y(1.01)]]); body.rear(band([[-x + 0.24, Y(1.04)], [-x + 0.24, Y(0.5)], [x - 0.24, Y(0.5)], [x - 0.24, Y(1.04)]], 0.011), { mat: 'dark', lift: 0.0035 }); body.rear([soft(b, rect(-0.75, low + 0.03, 0.75, low + 0.1), 0.02)], { mat: 'trim', raise: 0.006 });
    pair(s => body.rear([rect(s * 0.62, Y(0.37), s * 0.78, Y(0.4))], { mat: 'tail', raise: 0.006 })); plate(b, q, [0, Y(0.76), body.zb(0, Y(0.76)) - 0.008], [0, 180, 0], 0.42); body.rear([rect(-0.36, Y(0.86), 0.36, Y(0.885))], { mat: p.chrome ? 'chrome' : 'trim', raise: 0.01 });
    b.box(1.0, 0.028, 0.15, { at: [0, X.H - 0.07, B + 0.29], mat: 'body', bev: 0.011, rot: [6, 0, 0] }); b.cyl(0.032, 0.14, b.seg(10, 6), { at: [0.6, low + 0.02, B + 0.09], rot: [90, 0, 0], mat: 'chrome', bev: 0.006 });
    axles(b, [{ z: zA, steer: p.steer }, { z: zB }], W - 0.062, p.r, 0.215, rims(p)); const rx = W - 0.37, r0 = B + 0.62, r1 = k - 1.2;
    if (p.rack !== 'none') rails(b, cab, r0, r1, rx, p.rack !== 'rails'); if (p.rack === 'box') { const y = cab.y(rx, (r0 + r1) / 2) + 0.085; b.box(rx * 1.5, 0.3, (r1 - r0) * 0.86, { at: [0, y + 0.15, (r0 + r1) / 2], mat: 'trim', bev: 0.09, top: [0.84, 0.8] });  }
  }
});

/* ---------- pickup ---------- */
prop({
  id: 'pickup', name: 'Pickup', cat: 'Vehicles', style: STYLE,
  params: [S('cab', 'Cab', { single: 'Two doors', crew: 'Four doors' }, 'single'), R('l', 'Length', 4.6, 6.2, 0.05, 5.4, 'm'), R('w', 'Width', 1.75, 2.15, 0.01, 1.96, 'm'), R('h', 'Height', 1.6, 2.05, 0.01, 1.82, 'm'), R('r', 'Wheel radius', 0.33, 0.48, 0.005, 0.395, 'm'), RIMS('steel'), STEER, R('gate', 'Tailgate open', 0, 90, 5, 0, '°'), S('load', 'Load', { none: 'Empty', crates: 'Crates', tools: 'Toolbox and pipes', cover: 'Bed cover' }, 'none'), T('hoop', 'Roll bar', true), T('bar', 'Front guard', false), T('chrome', 'Chrome trim', true)],
  colors: colors(SHOW + ' metal frame', { body: ['Body', '#b5452f', 0.32, 0.2], liner: ['Cargo bed', '#33393e', 0.75], cargo: ['Load', '#c08a4e', 0.85] }),
  looks: { cab: { crew: { params: { l: 5.7 } } } },
  make(b, p) {
    p = fit(p, 1.82, 0.36, 1.08);
    const F = p.l / 2, E = -F, k = F - 1.5, q = b.fork(1), crew = p.cab === 'crew', Lc = crew ? min(2.1, k - E - p.r * 2 - 0.4) : 1.32, C0 = k - Lc, zA = F - 0.95, zB = min(E + 1.12, C0 - p.r - 0.16), zp = crew ? k - Lc * 0.533 : C0 + 0.2, zq = C0 + 0.2;
    const X = car(b, p, {
      h: 1.82, low: 0.36, B: C0, zA, zB: null, cowl: k, tail: C0 + 0.05, z: crew ? [k - 0.5, k - 1, k - 1.5] : [k - 0.45, k - 0.85], zp, zq, handles: crew ? [zp + 0.17, zq + 0.17] : [zq + 0.17], hy: 1.03, clad: false, mirror: 1.2, flare: 0.022, rf: 0.22, rb: 0.06, bowB: 0, bow: 0.1, plan: [[k, 0], [F, 0.04]], top: [[C0, 1.13], [k, 1.13], [k + 0.4, 1.1], [F - 0.35, 1.06], [F, 1.0]], back: [[0, C0], [1, C0]],
      cab: { y: 1.08, yb: 1.18, yr: 1.24, dr: -0.02, roof: [[C0, 0.03], [k - 1, 0], [k - 0.6, 0.025]], side: [[0, 0.085], [0.14, 0.095], [0.83, 0.195], [0.94, 0.235], [1, 0.33]], front: [[0, k + 0.13], [0.14, k], [0.83, k - 0.5], [0.94, k - 0.62], [1, k - 0.76]], back: [[0, C0 + 0.02], [0.14, C0 + 0.02], [0.83, C0 + 0.09], [0.94, C0 + 0.12], [1, C0 + 0.2]], rb: 0.09, bowB: 0, pin: [k - 0.75, k - 0.8], cuts: crew ? [[zp, 0.075]] : [], lean: -0.05 }
    }), { body, cab, Y, W, low } = X, x = W - 0.05;
    X.lines(); nose(b, body, q, { y0: low, y1: Y(1.0), x, chrome: p.chrome, grille: 'wide', lamp: 'box' }); b.box(p.w - 0.1, 0.17, 0.12, { at: [0, low + 0.13, F + 0.005], mat: p.chrome ? 'chrome' : 'trim', bev: 0.035, top: [0.98, 0.9] });
    // cargo bed
    const Z1 = C0 - 0.035, Z0 = E + 0.06, yT = Y(1.12), fl = max(low + 0.33, p.r * 2 + 0.03), t = 0.085, rA = p.r + 0.06, yA = p.r + 0.01, inn = line([[0, 0.07], [0.13, 0.022], [0.42, 0.002], [0.7, 0], [0.91, 0.026], [1, 0.045]]);
    pair(s => {
      bedSide(b, s, W, t, Z0, Z1, low, yT, { z: zB, y: yA, r: rA }, inn);
      b.box(0.1, 0.02, Z1 - Z0, { at: [s * (W - 0.085), yT + 0.006, (Z0 + Z1) / 2], mat: 'trim', bev: 0.006 }); b.box(0.24, 0.3, rA * 1.9, { at: [s * (W - t - 0.11), fl + 0.1, zB], mat: 'liner', bev: 0.05, top: [1, 0.8] });
      b.box(0.02, yT - fl, Z1 - Z0 - 0.02, { at: [s * (W - t - 0.006), (yT + fl) / 2, (Z0 + Z1) / 2], mat: 'liner', bev: 0 }); K.guard(b, s, s * (W - 0.2), zB, zB, yA, rA - 0.012, 0.26, { mat: 'dark', a: 88 }); b.group([s * (W - 0.01), Y(0.92), Z0], [0, 180, 0], () => { b.box(0.13, 0.3, 0.06, { at: [s * 0.05, -0.04, -0.012], mat: 'trim', bev: 0.015 }); b.box(0.1, 0.13, 0.03, { at: [s * 0.05, 0.03, 0.015], mat: 'tail', bev: 0.01 }); b.box(0.1, 0.055, 0.03, { at: [s * 0.05, -0.07, 0.015], mat: 'amber', bev: 0.01 }); b.box(0.1, 0.045, 0.03, { at: [s * 0.05, -0.13, 0.015], mat: 'plate', bev: 0.01 }); });
    });
    b.box(p.w - t * 2, 0.06, Z1 - Z0, { at: [0, fl - 0.03, (Z0 + Z1) / 2], mat: 'liner', bev: 0 }); if (b.detail) for (let i = 0; i < 9; i++) b.box(0.05, 0.014, Z1 - Z0 - 0.06, { at: [lerp(-0.62, 0.62, i / 8), fl + 0.004, (Z0 + Z1) / 2], mat: 'liner', bev: 0, tint: 0.8 });
    b.box(p.w - t * 2, yT - fl, 0.05, { at: [0, (yT + fl) / 2, Z1 - 0.025], mat: 'liner', bev: 0 }); b.box(p.w - t * 2, 0.028, 0.08, { at: [0, yT - 0.002, Z1 - 0.04], mat: 'body', bev: 0.008 });
    b.box(p.w - 0.62, 0.3, Z1 - Z0 + 0.6, { at: [0, fl - 0.2, (Z0 + Z1) / 2 + 0.28], mat: 'dark', bev: 0 }); K.beam(b, zB, p.r, W - 0.2);
    const gw = p.w - t * 2 - 0.03, gh = yT - fl + 0.05; b.moving('Tailgate', [0, fl - 0.035, Z0 + 0.012], [-p.gate, 0, 0], () => { b.box(gw, gh, 0.07, { at: [0, gh / 2, 0.01], mat: 'body', bev: 0.014 }); b.group([0, 0, -0.027], [0, 180, 0], () => { b.box(gw * 0.84, gh * 0.55, 0.012, { at: [0, gh * 0.42, 0], mat: 'body', bev: 0.006, tint: -0.6 }); b.box(0.2, 0.06, 0.02, { at: [0, gh * 0.84, 0.003], mat: 'trim', bev: 0.006 }); }); b.box(gw * 0.9, gh * 0.84, 0.01, { at: [0, gh * 0.48, 0.047], mat: 'liner', bev: 0 }); });
    b.box(p.w - 0.08, 0.15, 0.17, { at: [0, low + 0.14, E + 0.055], mat: p.chrome ? 'chrome' : 'trim', bev: 0.03 }); b.box(0.5, 0.012, 0.13, { at: [0, low + 0.219, E + 0.06], mat: 'trim', bev: 0 }); plate(b, q, [0, low + 0.14, E - 0.034], [0, 180, 0], 0.4); b.cyl(0.036, 0.2, b.seg(10, 6), { at: [0.62, low + 0.01, E + 0.16], rot: [90, 0, 0], mat: 'metal', bev: 0.006 });
    axles(b, [{ z: zA, steer: p.steer }, { z: zB }], W + 0.002, p.r, 0.25, rims(p, { lugs: true }));
    if (p.bar) pushBar(b, F + 0.04, 1.2, low + 0.12, Y(1.02));
    if (p.hoop) { const y1 = X.H - 0.06, zz = Z1 - 0.12, xx = W - 0.1, P = [[-xx, yT, zz - 0.02], [-xx + 0.07, y1 - 0.18, zz], [-xx + 0.22, y1, zz], [xx - 0.22, y1, zz], [xx - 0.07, y1 - 0.18, zz], [xx, yT, zz - 0.02]]; b.sweep(P, 0.032, b.seg(9, 5), { mat: 'trim', up: [0, 0, 1] }); pair(s => b.sweep([[s * (xx - 0.07), y1 - 0.2, zz], [s * xx, yT, zz - 0.62]], 0.027, b.seg(8, 5), { mat: 'trim' })); pair(s => K.lamp(b, [s * 0.42, y1 + 0.085, zz], null, 0.062, 'head', { ring: 'trim' })); }
    const zm = (Z0 + Z1) / 2, L = Z1 - Z0, hz = p.hoop ? 0.2 : 0.06;
    if (p.load === 'cover') { b.box(p.w - 0.09, 0.05, L - (p.hoop ? 0.22 : 0.04), { at: [0, yT + 0.03, zm - (p.hoop ? 0.09 : 0)], mat: 'trim', bev: 0.02 }); if (b.detail) for (let i = 1; i < 4; i++) b.box(p.w - 0.12, 0.012, 0.03, { at: [0, yT + 0.057, lerp(Z0, Z1 - hz, i / 4)], mat: 'dark', bev: 0 }); }
    if (p.load === 'crates') for (const [x0, z, w, h, d] of [[-0.33, Z1 - hz - 0.34, 0.56, 0.5, 0.56], [0.33, Z1 - hz - 0.3, 0.5, 0.38, 0.5], [0.06, Z1 - hz - 0.94, 0.62, 0.42, 0.5]]) if (z - d / 2 > Z0 + 0.06) b.group([x0, fl + 0.01, z], [0, q.sym(6), 0], () => crate(b, w, h, d));
    if (p.load === 'tools') { b.box(p.w - t * 2 - 0.06, 0.36, 0.46, { at: [0, yT - 0.12, Z1 - hz - 0.27], mat: 'metal', bev: 0.02 }); b.box(p.w - t * 2 - 0.02, 0.035, 0.5, { at: [0, yT + 0.07, Z1 - hz - 0.27], mat: 'metal', bev: 0.012 }); pair(s => b.box(0.1, 0.05, 0.02, { at: [s * 0.45, yT, Z1 - hz - 0.51], mat: 'trim' })); for (let i = 0; i < 5; i++) b.cyl(0.045, L - 0.7, b.seg(10, 6), { at: [lerp(-0.3, 0.3, i / 4), fl + 0.06 + (i % 2) * 0.05, Z0 + (L - 0.7) / 2 + 0.08], rot: [90, 0, 0], mat: 'cargo', bev: 0.006, tint: q.sym(0.8) }); }
  }
});
/* Side of a cargo bed with a wheel arch: outer skin, upper edge, ends and the lower edge. */
const bedSide = (b, s, W, t, Z0, Z1, low, yT, a, inn) => {
  const T = [0, 0.13, 0.42, 0.7, 0.91, 1], n = [6, 10, 16][b.detail], a0 = low > a.y ? Math.asin(min(0.9, (low - a.y) / a.r)) : 0, st = [[Z1, low, 0]], V = [], F = [], J = T.length; if (!a0) st.push([a.z + a.r + 0.018, low, 0]); for (let i = 0; i <= n; i++) { const k = lerp(a0, PI - a0, i / n); st.push([a.z + cos(k) * a.r, a.y + sin(k) * a.r, 1]); } if (!a0) st.push([a.z - a.r - 0.018, low, 0]); st.push([Z0, low, 0]);
  for (const [z, lo, arch] of st) { for (let j = 0; j < J; j++) { let y = lerp(low, yT, T[j]), f = 0; if (arch && y < lo + j * 0.024) { y = lo + j * 0.024; f = j < 2 ? 0.022 : 0; } V.push([s * (W - inn((y - low) / (yT - low)) + f), y, z]); } V.push([s * (W - t), yT, z], [s * (W - t), lo, z]); }
  const K1 = J + 2, put = v => F.push({ v: s > 0 ? v : v.reverse() }); for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < K1; j++) { const k = (j + 1) % K1; put([i * K1 + j, (i + 1) * K1 + j, (i + 1) * K1 + k, i * K1 + k]); } put(Array.from({ length: K1 }, (_, j) => j)); put(Array.from({ length: K1 }, (_, j) => (st.length - 1) * K1 + K1 - 1 - j)); b.push(V, F, { mat: 'body', smooth: 48 });
};
/* Small slatted crate standing on the origin. */
const crate = K.crate = (b, w, h, d) => { b.box(w - 0.04, h - 0.02, d - 0.04, { at: [0, h / 2, 0], mat: 'cargo', tint: -1.4, bev: 0 }); const n = 3; for (let i = 0; i < n; i++) { const y = h * (i + 0.5) / n, k = h / n - 0.018; for (const s of [1, -1]) { b.box(w, k, 0.024, { at: [0, y, s * (d / 2 - 0.012)], mat: 'cargo', bev: 0.004 }); b.box(0.024, k, d - 0.05, { at: [s * (w / 2 - 0.012), y, 0], mat: 'cargo', bev: 0.004 }); } } for (const s of [1, -1]) for (const e of [1, -1]) b.box(0.05, h, 0.05, { at: [s * (w / 2 - 0.02), h / 2, e * (d / 2 - 0.02)], mat: 'cargo', tint: 0.8, bev: 0.006 }); b.box(w - 0.02, 0.022, d - 0.02, { at: [0, h - 0.008, 0], mat: 'cargo', bev: 0.005 }); };

/* ---------- van ---------- */
prop({
  id: 'van', name: 'Van', cat: 'Vehicles', style: STYLE,
  params: [S('type', 'Type', { common: 'Common', ambulance: 'Ambulance', police: 'Police' }, 'common'), R('l', 'Length', 4.8, 7, 0.05, 5.7, 'm'), R('w', 'Width', 1.8, 2.2, 0.01, 2.02, 'm'), R('h', 'Height', 2, 2.9, 0.02, 2.5, 'm'), R('r', 'Wheel radius', 0.3, 0.42, 0.005, 0.355, 'm'), RIMS('steel'), STEER, S('side', 'Side windows', { none: 'Panel van', rear: 'One window', full: 'Full length' }, 'none'), when(T('sign', 'Warning lights', true), p => p.type !== 'common'), T('stripe', 'Stripes', false), T('rack', 'Roof ladder', false)],
  colors: colors(SHOW + ' body2 metal red blue paint', { body: ['Body', '#e4e6e3', 0.35, 0.1], body2: ['Stripes', '#2f6fae', 0.4, 0.1], frost: ['Frosted glass', '#c9d6da', 0.5], star: ['Star', '#2459a8', 0.55], paint: ['Lettering', '#c5281f', 0.55] }),
  looks: { type: { ambulance: { colors: { body: '#f4f4f0', body2: '#d8372a' }, params: { side: 'rear', stripe: true } }, police: { colors: { body: '#223a66', body2: '#eef0ee', paint: '#1c2c4c' }, params: { side: 'full', stripe: true } } } },
  make(b, p) {
    const F = p.l / 2, B = -F, W = p.w / 2, H = p.h, low = 0.25, q = b.fork(1), zA = F - 0.98, zB = B + 1.3, u = (H - low) / 2.25, Y = v => low + (v - low) * (v < 1.3 ? lerp(1, u, 0.4) : 1) + (v >= 1.3 ? (H - 2.5) * (v - 1.3) / 1.2 + 1.05 * (lerp(1, u, 0.4) - 1) * (2.5 - v) / 1.2 : 0), t = v => (Y(v) - low) / (H - low), P = L => L.map(a => [t(a[0]), a[1]]);
    const body = on(b, skin(b, {
      w: p.w, low, top: [[F - 2, H], [F - 1.2, H - 0.05]], t: [0.25, 0.5, 0.63, 0.96, 1.28, 1.97, 2.28, 2.42, 2.5].map(t), side: P([[0.25, 0.06], [0.5, 0.012], [0.96, 0], [1.28, 0.012], [1.97, 0.075], [2.28, 0.115], [2.42, 0.16], [2.5, 0.27]]),
      front: P([[0.25, F - 0.06], [0.5, F], [0.63, F - 0.01], [0.96, F - 0.12], [1.28, F - 0.62], [1.97, F - 1.2], [2.28, F - 1.46], [2.42, F - 1.62], [2.5, F - 1.86]]), back: P([[0.25, B + 0.06], [0.5, B], [1.28, B + 0.01], [1.97, B + 0.035], [2.28, B + 0.06], [2.42, B + 0.1], [2.5, B + 0.2]]), rf: P([[0.5, 0.3], [1.28, 0.24], [2.5, 0.14]]), rb: 0.1, bow: 0.12, bowB: 0.015, crown: 0.035, flare: 0.016,
      arches: [{ z: zA, y: p.r + 0.01, r: p.r + 0.055 }, { z: zB, y: p.r + 0.01, r: p.r + 0.055 }], z: [F - 0.45, F - 1.75, 0.3, -0.3, -0.9, B + 0.35], pin: [zA - 0.62, zB + 0.6], plan: [[zA, 0], [F, 0.03]]
    }));
    b.box(p.w - 0.56, 0.6, p.l - 1, { at: [0, low + 0.32, 0], mat: 'dark', bev: 0 });
    const zD = F - 1.02, zp = F - 2.12, yb = Y(1.32), yt = Y(2.0), Lb = low + 0.1, police = p.type === 'police', amb = p.type === 'ambulance';
    // liveries under the lines
    if (p.stripe) { const y0 = police ? 0.72 : 0.86, y1 = police ? 1.2 : 1.13; body.side([rect(B + 0.03, Y(y0), F - 0.36, Y(y1))], { mat: 'body2', lift: 0.0018 }); if (!police) body.side([rect(B + 0.03, Y(0.76), F - 0.36, Y(0.81))], { mat: 'body2', lift: 0.0018 }); body.rear([rect(-W + 0.05, Y(y0), W - 0.05, Y(y1))], { mat: 'body2', lift: 0.0018 }); }
    // glass
    const opt = { yb, yt, m: 0.06, lean: 0 }, full = p.side === 'full'; sideGlass(b, body, Object.assign({ z0: zp + 0.05, cuts: [[zD - 0.42, 0.045]] }, opt));
    const z1 = zp - 0.12, z0 = B + 0.2, n = max(2, round((z1 - z0) / 1.05)), wins = full ? [[z0, z1, n]] : p.side === 'rear' ? [[z1 - 1.25, z1, 1]] : []; for (const [a, c, m] of wins) sideGlass(b, body, Object.assign({ z0: a, z1: c, cuts: Array.from({ length: m - 1 }, (_, i) => [lerp(c, a, (i + 1) / m), 0.09]), mats: amb ? Array(m).fill('frost') : null, shine: !amb }, opt));
    if (full && police) bars(b, body, z0 + 0.04, z1 - 0.04, yb + 0.02, yt - 0.02);
    const wx = y => body.part.hw(y, 0) - 0.1 - (b.detail ? 0 : 0.08); pane(b, body.front, [[-wx(yb), Y(1.31)], [wx(yb), Y(1.31)], [wx(yt), Y(2.05)], [-wx(yt), Y(2.05)]], { r: 0.08, o: { deep: 2.4 } }); const deep = { zf: (x, y) => body.zf(x, y) }; for (const x of [-0.1, -0.72]) wiper(b, deep, [x, Y(1.34)], [x + 0.62, Y(1.41)]);
    pair(s => { const f = [[s * 0.07, Y(1.32)], [s * (W - 0.18), Y(1.32)], [s * (W - 0.21), Y(1.94)], [s * 0.07, Y(1.94)]]; pane(b, body.rear, f, { r: 0.05, mat: amb ? 'frost' : null, shine: !amb, flip: s < 0 }); });
    // seams: cab doors, sliding door on the right with its rail, rear doors
    const yTop = Y(2.09), R0 = p.r + 0.14, arc = Array.from({ length: 5 }, (_, i) => { const a = lerp(172, 100, i / 4) * PI / 180; return [zA + cos(a) * R0, p.r + sin(a) * R0]; });
    body.seam([[[zD + 0.02, Y(1.26)], [zD, Y(1.0)], ...arc.filter(a => a[0] < zD).reverse(), [arc[0][0] - 0.01, Lb], [zp, Lb], [zp, yTop], [body.part.zf(yTop) - 0.04, yTop], [body.part.zf(yb) - 0.02, yb - 0.035]]]); const sl = z1 - 1.36; body.seam([[[z1 + 0.06, yTop], [z1 + 0.06, Lb], [sl, Lb], [sl, yTop], [z1 + 0.06, yTop]]], { only: -1 }); body.side([rect(sl - 0.02, Y(1.15), max(B + 0.12, sl - 1.3), Y(1.18))], { only: -1, mat: 'dark', lift: 0.004 });
    body.rear(band([[-W + 0.11, Y(0.52)], [-W + 0.11, Y(2.12)], [W - 0.11, Y(2.12)], [W - 0.11, Y(0.52)]], 0.011, true), { mat: 'dark', lift: 0.0035 }); body.rear(band([[0, Y(0.52)], [0, Y(2.12)]], 0.011), { mat: 'dark', lift: 0.0035 });
    handle(b, body, zp + 0.17, Y(1.12)); handle(b, body, z1 - 0.13, Y(1.12), { only: -1 }); const hz = body.zb(-0.08, Y(1.1)); b.box(0.03, 0.17, 0.025, { at: [-0.07, Y(1.1), hz - 0.012], mat: 'trim', bev: 0.008 }); pair(s => { for (const y of [0.75, 1.6]) b.box(0.03, 0.09, 0.05, { at: [s * (W - 0.09), Y(y), B + 0.02], mat: 'trim', bev: 0.008 }); });
    body.side([[[zB + p.r + 0.12, Y(0.6)], [zB + p.r + 0.12, Y(0.67)], [zA - p.r - 0.12, Y(0.67)], [zA - p.r - 0.12, Y(0.6)]], rect(B + 0.12, Y(0.6), zB - p.r - 0.12, Y(0.67))], { mat: 'trim', raise: 0.014 });
    // ends
    nose(b, body, q, { y0: low, y1: Y(0.98), x: W - 0.05, lamp: 'tall', grille: 'slats' }); body.front([rect(-W + 0.12, Y(0.5) - 0.012, W - 0.12, Y(0.5) + 0.004)], { mat: 'dark', lift: 0.003 }); body.roof(band([[-W + 0.3, F - 0.66], [-W + 0.3, F - 0.24], [W - 0.3, F - 0.24], [W - 0.3, F - 0.66]], 0.011), { mat: 'dark', lift: 0.0035 });
    pair(s => { const y0 = Y(0.68), y1 = Y(1.24); body.rear([soft(b, rect(s * (W - 0.1), y0, s * (W - 0.005), y1), 0.02)], { mat: 'tail', raise: 0.012, least: 0.02 }); body.rear([rect(s * (W - 0.088), lerp(y0, y1, 0.36), s * (W - 0.03), lerp(y0, y1, 0.5))], { mat: 'amber', lift: 0.0135 }); body.rear([rect(s * (W - 0.088), lerp(y0, y1, 0.16), s * (W - 0.03), lerp(y0, y1, 0.3))], { mat: 'plate', lift: 0.0135 }); });
    b.box(p.w - 0.16, 0.13, 0.12, { at: [0, low + 0.1, B - 0.02], mat: 'trim', bev: 0.03 }); plate(b, q, [-0.42, Y(0.72), body.zb(-0.42, Y(0.72)) - 0.006], [0, 180, 0], 0.42); b.cyl(0.032, 0.16, b.seg(10, 6), { at: [0.6, low - 0.01, B + 0.12], rot: [90, 0, 0], mat: 'metal', bev: 0.006 });
    pair(s => mirror(b, s, [s * (body.part.hw(yb, 0) - 0.025), Y(1.38), zD - 0.34], 1.15, { mat: 'trim', tall: 0.24 })); axles(b, [{ z: zA, steer: p.steer }, { z: zB }], W - 0.014, p.r, 0.225, rims(p));
    if (b.detail && p.side === 'none') body.side([rect(zp - 0.24, Y(1.36), B + 0.26, Y(1.375)), rect(zp - 0.24, Y(1.97), B + 0.26, Y(1.985))], { mat: 'body', raise: 0.007 });
    const roofY = z => body.y(0, z) - 0.008, zl = F - 2.05;
    if (p.sign && p.type !== 'common') { lightbar(b, [0, roofY(zl), zl], 1.4, { cols: amb ? ['red', 'red'] : null, h: 0.12, d: 0.28 }); pair(s => beacon(b, [s * (W - 0.42), roofY(B + 0.4) - 0.02, B + 0.4], 0.07, amb ? 'red' : 'blue')); }
    if (amb) { const mark = [0, 1, 2].map(i => { const a = i * PI / 3, c = cos(a), n = sin(a); return rect(-0.055, -0.25, 0.055, 0.25).map(q => [q[0] * c - q[1] * n, q[0] * n + q[1] * c]); }); pair(s => { body.label(s, mark, s < 0 ? B + 0.5 : B + 0.62, Y(1.62), { mat: 'star' }); body.label(s, text('AMBULANCE', 0.19), p.side === 'rear' ? (z1 + z0) / 2 : 0, Y(0.995), { mat: 'body', lift: 0.003 }); }); body.rear(text('AMBULANCE', 0.13, 0, Y(2.2), {}), { mat: 'paint', deep: 0.4 }); body.front(text('AMBULANCE', 0.135, 0, Y(1.13), {}), { mat: 'paint', deep: 1 }); b.box(0.7, 0.16, 0.9, { at: [0, roofY(-0.6) + 0.06, -0.6], mat: 'body', bev: 0.04, top: [0.9, 0.86] }); }
    if (police) { pair(s => body.label(s, text('POLICE', 0.32), (zA + zB) / 2 - 0.1, Y(0.96), { mat: 'paint' })); body.front(text('POLICE', 0.14, 0, Y(1.13), {}), { mat: 'body2', deep: 1 }); body.rear(text('POLICE', 0.15, -W * 0.43, Y(0.98), {}), { mat: 'paint' }); pushBar(b, F, 1.15, low + 0.08, Y(0.92)); }
    if (p.rack) { const y = roofY(-0.6) + 0.12, r0 = B + 0.5, r1 = zl - 0.35; for (const f of [0.08, 0.5, 0.92]) { const z = lerp(r0, r1, f); b.box(p.w - 0.42, 0.035, 0.05, { at: [0, y, z], mat: 'trim', bev: 0.008 }); pair(s => b.box(0.04, 0.16, 0.05, { at: [s * (W - 0.24), y - 0.07, z], mat: 'trim', bev: 0.008 })); } b.group([-0.32, y + 0.035, r0], [90, 0, 0], () => K.ladder(b, [0, 0, 0], null, 0.42, r1 - r0, {})); }
  }
});
/* Grille of bars over side windows. */
const bars = (b, C, z0, z1, y0, y1, only) => { const n = max(4, round((z1 - z0) / 0.17)); for (const s of only ? [only] : [1, -1]) { const at = (z, y, k) => [s * (C.x(z, y) + k), y, z]; for (let i = 0; i <= n; i++) { const z = lerp(z0, z1, i / n); b.sweep([at(z, y0, 0.03), at(z, y1, 0.03)], 0.01, 4, { mat: 'trim' }); } for (const t of [0.03, 0.5, 0.97]) { const y = lerp(y0, y1, t); b.sweep([at(z0 - 0.03, y, 0.038), at(z1 + 0.03, y, 0.038)], 0.014, 4, { mat: 'trim' }); } } };

/* ---------- bus ---------- */
/* Two-leaf door on the right side between z0 and z1. */
const busDoor = (b, C, z0, z1, y0, y1) => { const o = { only: -1 }, m = (z0 + z1) / 2; C.side([soft(b, rect(z0, y0, z1, y1), 0.05)], Object.assign({ mat: 'trim', raise: 0.018 }, o)); for (const [a, c] of [[z0 + 0.035, m - 0.012], [m + 0.012, z1 - 0.035]]) { C.side([rect(a, y0 + 0.03, c, y1 - 0.03)], Object.assign({ mat: 'door', lift: 0.021 }, o)); pane(b, C.side, rect(a + 0.045, y0 + 0.12, c - 0.045, y1 - 0.1), { seal: 0, lift: 0.024, r: 0.04, o: Object.assign({ lift: 0.024 }, o) }); } };
const schoolBus = (b, p, q) => {
  const F = p.l / 2, B = -F, W = p.w / 2, H = p.h, low = 0.52, r = p.r, N = F - 1.25, zA = F - 0.95, zB = B + 2.5, Y = v => low + (v - low) * (H - low) / 2.48, tY = v => (v - low) / 2.48;
  const body = on(b, skin(b, { w: p.w, low, top: H, t: [0.52, 0.66, 1.5, 2.3, 2.62, 2.86, 3].map(tY), side: [[tY(0.52), 0.02], [tY(1.5), 0], [tY(2.3), 0.03], [tY(2.62), 0.06], [tY(2.86), 0.2], [1, 0.52]], front: [[0, N], [tY(1.5), N], [tY(2.3), N - 0.12], [tY(2.62), N - 0.17], [tY(2.86), N - 0.22], [1, N - 0.34]], back: [[0, B], [tY(2.62), B + 0.03], [tY(2.86), B + 0.09], [1, B + 0.25]], rf: 0.14, rb: 0.12, bow: 0.05, bowB: 0.02, crown: 0.06, arches: [{ z: zB, y: r + 0.02, r: r + 0.08 }], z: [N - 0.5, 2, 1, 0, -1, B + 0.5], flare: 0.02, slot: j => j > 3 ? 'roof' : undefined, deck: 'roof' }));
  b.box(p.w - 0.7, 0.7, F - B - 1.4, { at: [0, low + 0.3, -0.5], mat: 'dark', bev: 0 });
  const hood = on(b, skin(b, { w: p.w - 0.14, low: 0.56, top: [[N, Y(1.55)], [F, Y(1.33)]], t: [0, 0.12, 0.45, 0.8, 0.93, 1], side: [[0, 0.03], [0.12, 0], [0.45, 0.02], [0.52, 0.16], [0.8, 0.2], [0.93, 0.25], [1, 0.34]], front: [[0, F - 0.02], [0.45, F], [0.8, F - 0.04], [0.93, F - 0.08], [1, F - 0.16]], back: N - 0.1, rf: 0.2, rb: 0.02, bow: 0.08, bowB: 0, crown: 0.03, arches: [{ z: zA, y: r + 0.02, r: r + 0.07 }], z: [N, F - 0.4], flare: 0.03 }));
  // windows
  const yb = Y(1.6), yt = Y(2.26), z1 = N - 0.32, z0 = B + 0.25, dz0 = N - 1.12, k = max(4, round((z1 - z0) / 0.86)), cut = (a, c, n) => Array.from({ length: n - 1 }, (_, i) => [lerp(a, c, (i + 1) / n), 0.09]);
  K.sideGlass(b, body, { yb, yt, z0, z1, cuts: cut(z1, z0, k), only: 1, lean: 0 }); const k2 = max(3, round((dz0 - 0.12 - z0) / 0.86)); K.sideGlass(b, body, { yb, yt, z0, z1: dz0 - 0.12, cuts: cut(dz0 - 0.12, z0, k2), only: -1, lean: 0 }); if (b.detail) { const y = lerp(yb, yt, 0.52); body.side([rect(z0 + 0.03, y - 0.012, z1 - 0.03, y + 0.012)], { only: 1, mat: 'trim', lift: 0.012 }); body.side([rect(z0 + 0.03, y - 0.012, dz0 - 0.15, y + 0.012)], { only: -1, mat: 'trim', lift: 0.012 }); }
  busDoor(b, body, dz0, N - 0.24, low + 0.02, Y(2.34)); pair(s => pane(b, body.front, [[s * 0.03, Y(1.6)], [s * (W - 0.17), Y(1.6)], [s * (W - 0.2), Y(2.3)], [s * 0.03, Y(2.3)]], { r: 0.06, flip: s < 0 })); wiper(b, body, [0.95, Y(1.62)], [0.35, Y(1.68)]); wiper(b, body, [-0.2, Y(1.62)], [-0.8, Y(1.68)]);
  for (const y of [0.76, 1.06, 1.5]) body.side([[B + 0.13, zB - r - 0.12], [zB + r + 0.12, y > 1.1 ? N - 0.1 : dz0 - 0.03]].concat(y > 1.02 ? [[zB - r - 0.14, zB + r + 0.14]] : []).map(a => rect(a[0], Y(y) - 0.022, a[1], Y(y) + 0.022)), { mat: 'trim', raise: 0.016 });
  pair(s => body.label(s, text('SCHOOL BUS', 0.21, 0, 0, { bold: 0.15 }), 0, Y(1.28), { mat: 'paint' })); if (b.detail) pair(s => body.label(s, text(String(q.int(10, 99)), 0.18), z1 - (s < 0 ? 1.25 : 0.4), Y(0.91), { mat: 'paint' }));
  // name boards with the warning lamps
  for (const [f, a] of [['zf', 0], ['zb', 180]]) { const y = Y(2.6), at = body[f](0, y); b.group([0, y, at], [0, a, 0], () => { b.box(1.24, 0.25, 0.09, { at: [0, 0.03, 0.0], mat: 'body', bev: 0.02 }); for (const g of text('SCHOOL BUS', 0.15, 0, 0.03, { bold: 0.17 })) b.decal(g, { at: [0, 0, 0.0465], mat: 'paint' }); pair(s => [['red', 0.98], ['amber', 0.77]].forEach(([m, x]) => b.group([s * x, 0.03, -0.02], null, () => { b.cyl(0.115, 0.08, b.seg(14, 8), { rot: [90, 0, 0], mat: 'trim', bev: 0.01 }); b.cyl(0.082, 0.03, b.seg(14, 8), { at: [0, 0, 0.042], rot: [90, 0, 0], mat: m, bev: 0.01 }); }))); }); }
  // nose
  const hy = t => lerp(0.56, Y(1.33), t); hood.front([soft(b, rect(-0.44, hy(0.36), 0.44, hy(0.9)), 0.05)], { mat: 'trim', raise: 0.02 }); hood.front(Array.from({ length: 6 }, (_, i) => rect(-0.39, hy(0.42 + i * 0.082) - 0.012, 0.39, hy(0.42 + i * 0.082) + 0.012)), { mat: 'metal', raise: 0.03 });
  pair(s => { const x = 0.74, y = hy(0.55), z = hood.zf(x, y); if (z != null) { b.group([s * x, y, z - 0.01], null, () => { b.box(0.3, 0.3, 0.08, { mat: 'trim', bev: 0.02 }); K.lamp(b, [0, 0.02, 0.035], null, 0.09, 'head'); b.box(0.24, 0.035, 0.03, { at: [0, -0.115, 0.035], mat: 'amber', bev: 0.008 }); }); } });
  b.box(p.w - 0.02, 0.24, 0.12, { at: [0, 0.6, F + 0.07], mat: 'trim', bev: 0.03 }); hood.seam([[[N + 0.04, hy(0.72)], [F - 0.3, hy(0.72)]]]); K.plate(b, q, [0, 0.62, F + 0.135], null, 0.42);
  pair(s => { b.sweep([[s * 0.86, Y(1.2), F - 0.35], [s * 1.05, Y(1.5), F - 0.2], [s * 1.05, Y(1.75), F - 0.2]], 0.013, b.seg(6, 4), { mat: 'trim' }); PS.ball(b, 0.11, { at: [s * 1.05, Y(1.8), F - 0.2], mat: 'trim', seg: 12, rings: 4 + b.detail * 2 }); K.bigMirror(b, s, [s * (W - 0.04), Y(1.98), N - 0.06], 0.42); });
  // rear: emergency door, lamps, bumper
  body.rear(band([[-0.42, low + 0.06], [-0.42, Y(2.34)], [0.42, Y(2.34)], [0.42, low + 0.06]], 0.016, true), { mat: 'trim', lift: 0.004 }); pane(b, body.rear, rect(-0.31, Y(1.62), 0.31, Y(2.24)), { r: 0.04 }); pane(b, body.rear, rect(-0.31, Y(0.95), 0.31, Y(1.38)), { r: 0.04 }); pair(s => pane(b, body.rear, rect(s * 0.52, Y(1.62), s * (W - 0.14), Y(2.24)), { r: 0.04 })); b.box(0.2, 0.035, 0.05, { at: [-0.25, Y(1.5), B - 0.02], mat: 'metal' });
  pair(s => [['tail', 1.36, 0.085], ['amber', 1.14, 0.075], ['plate', 0.95, 0.06]].forEach(([m, y, rr]) => K.lamp(b, [s * 0.86, Y(y), B + 0.02], [0, 180, 0], rr, m, { ring: 'trim' }))); b.box(p.w, 0.24, 0.12, { at: [0, 0.64, B - 0.05], mat: 'trim', bev: 0.03 }); K.plate(b, q, [-0.62, Y(0.86), B - 0.012], [0, 180, 0], 0.36);
  // stop sign on its arm, left side
  if (p.stop) { const zS = N - 1.0, yS = Y(1.24), x = W + 0.02; b.box(0.03, 0.34, 0.14, { at: [x, yS, zS], mat: 'trim', bev: 0.008 }); b.moving('StopSign', [x + 0.02, yS, zS - 0.05], [0, -p.stopOut, 0], () => { b.box(0.02, 0.05, 0.16, { at: [0.012, 0, -0.08], mat: 'trim', bev: 0.004 }); b.group([0.024, 0, -0.32], [0, 90, 0], () => { const O = PS.circle(0.225, 8, 0.5); b.extrude(O, 0.02, { mat: 'body2', bev: 0.003 }); for (const a of [0, 180]) b.group([0, 0, 0], [0, a, 0], () => { b.decal(PS.circle(0.205, 8, 0.5), { at: [0, 0, 0.0112], mat: 'red' }); for (const g of text('STOP', 0.13)) b.decal(g, { at: [0, 0, 0.0126], mat: 'body2' }); }); }); }); }
  body.roof([rect(-0.3, -0.4, 0.3, 0.2)].map(g => soft(b, g, 0.05)), { mat: 'roof', raise: 0.05 }); body.roof([soft(b, rect(-0.3, B + 1.6, 0.3, B + 2.2), 0.05)], { mat: 'roof', raise: 0.05 });
  if (p.sign) beacon(b, [0, body.y(0, B + 0.9) - 0.01, B + 0.9], 0.075, 'amber');
  axles(b, [{ z: zA, steer: p.steer }, { z: zB, dual: true, deep: true }], W - 0.04, r, 0.27, { kind: 'truck' }); K.beam(b, zB, r, W - 0.3);
};
prop({
  id: 'bus', name: 'Bus', cat: 'Vehicles', style: STYLE,
  params: [S('type', 'Type', { common: 'City', school: 'School', police: 'Police' }, 'common'), R('l', 'Length', 7.5, 13, 0.1, 10.5, 'm'), R('w', 'Width', 2.2, 2.7, 0.01, 2.5, 'm'), R('h', 'Height', 2.7, 3.4, 0.02, 3.05, 'm'), R('r', 'Wheel radius', 0.4, 0.56, 0.005, 0.48, 'm'), STEER, when(R('route', 'Route number', 1, 99, 1, 24), p => p.type === 'common'), when(T('ac', 'Roof units', true), p => p.type !== 'school'), when(T('stop', 'Stop sign', true), p => p.type === 'school'), when(R('stopOut', 'Stop sign out', 0, 90, 5, 0, '°'), p => p.type === 'school' && p.stop), when(T('sign', 'Warning lights', true), p => p.type !== 'common')],
  colors: colors(SHOW + ' body2 metal frame red blue paint', { body: ['Body', '#2f7f86', 0.35, 0.12], body2: ['Second color', '#eef0ea', 0.35, 0.1], roof: ['Roof', '#e8eae6', 0.45, 0.05], door: ['Door frames', '#3a444a', 0.5, 0.2], led: ['Route display', '#ffb02e', 0.4, 0, 0.7], paint: ['Lettering', '#1d2430', 0.6] }),
  looks: { type: { school: { colors: { body: '#efa91c', roof: '#f2f2ec', body2: '#f7f6f0' }, params: { h: 3 } }, police: { colors: { body: '#25395f', body2: '#e9ecea', roof: '#25395f', paint: '#1b2947' } } } },
  make(b, p) {
    const q = b.fork(1); if (p.type === 'school') { schoolBus(b, p, q); return; }
    const F = p.l / 2, B = -F, W = p.w / 2, H = p.h, low = 0.33, r = p.r, police = p.type === 'police', zA = F - 2.45, zB = B + min(2.75, 1.95 + (p.l - 7.5) * 0.3), Y = v => low + (v - low) * (H - low) / 2.72, tY = v => (v - low) / 2.72;
    const body = on(b, skin(b, {
      w: p.w, low, top: H, t: [0.33, 0.46, 1.08, 1.3, 2.4, 2.72, 2.92, 3.05].map(tY), side: [[0, 0.03], [tY(0.46), 0.004], [tY(1.3), 0], [tY(2.4), 0.03], [tY(2.72), 0.05], [tY(2.92), 0.12], [1, 0.3]], front: [[0, F - 0.05], [tY(0.46), F - 0.01], [tY(1.08), F], [tY(1.3), F - 0.02], [tY(2.4), F - 0.15], [tY(2.72), F - 0.2], [tY(2.92), F - 0.29], [1, F - 0.5]], back: [[0, B + 0.06], [tY(0.46), B], [tY(1.3), B], [tY(2.4), B + 0.06], [tY(2.72), B + 0.08], [tY(2.92), B + 0.14], [1, B + 0.34]],
      rf: 0.26, rb: 0.16, bow: 0.1, bowB: 0.03, crown: 0.04, arches: [{ z: zA, y: r + 0.02, r: r + 0.08 }, { z: zB, y: r + 0.02, r: r + 0.08 }], z: [F - 0.5, F - 1.3, 1, 0, -1, B + 0.5], flare: 0.012, slot: j => j > 4 ? 'roof' : undefined, deck: 'roof'
    }));
    b.box(p.w - 0.78, 0.75, p.l - 1.2, { at: [0, low + 0.4, 0], mat: 'dark', bev: 0 });
    const yb = Y(1.18), yt = Y(2.44), d1 = [F - 1.78, F - 0.5], mid = (zA + zB) / 2, d2 = [mid - 0.66, mid + 0.66], two = zA - r - 0.2 > d2[1] && zB + r + 0.2 < d2[0];
    if (police) { body.side([rect(B + 0.03, Y(0.7), F - 0.3, Y(1.12))], { mat: 'body2', lift: 0.0018 }); body.rear([rect(-W + 0.03, Y(0.7), W - 0.03, Y(1.12))], { mat: 'body2', lift: 0.0018 }); } else { body.side([[[B + 0.03, Y(0.36)], [B + 0.03, Y(0.98)], [zB + r + 0.35, Y(0.98)], [zB + r + 0.95, Y(0.62)], [F - 0.32, Y(0.62)], [F - 0.32, Y(0.36)]]], { mat: 'body2', lift: 0.0018 }); body.rear([rect(-W + 0.03, Y(0.36), W - 0.03, Y(0.98))], { mat: 'body2', lift: 0.0018 }); }
    const cuts = (a, c, w) => { const n = max(1, round((a - c) / w)); return Array.from({ length: n - 1 }, (_, i) => [lerp(a, c, (i + 1) / n), 0.06]); }, z0 = B + 0.3, z1 = F - 0.42; sideGlass(b, body, { yb, yt, z0, z1, cuts: cuts(z1, z0, 1.42), only: 1, lean: 0 }); sideGlass(b, body, { yb, yt, z0, z1: d1[0] - 0.08, cuts: cuts(d1[0] - 0.08, z0, 1.42), only: -1, lean: 0 });
    if (b.detail) { const y = Y(2.08), L = (a, c) => rect(a, y - 0.012, c, y + 0.012); body.side([L(z0 + 0.04, z1 - 0.04)], { only: 1, mat: 'trim', lift: 0.012 }); body.side([L(z0 + 0.04, d1[0] - 0.12)], { only: -1, mat: 'trim', lift: 0.012 }); }
    if (police) { bars(b, body, z0 + 0.05, z1 - 1.3, yb + 0.02, yt - 0.02, 1); bars(b, body, z0 + 0.05, d1[0] - 0.15, yb + 0.02, yt - 0.02, -1); }
    busDoor(b, body, d1[0], d1[1], low + 0.04, Y(2.46)); if (two && !police) busDoor(b, body, d2[0], d2[1], low + 0.04, Y(2.46));
    // front
    const wx = W - 0.11; pane(b, body.front, [[-wx, Y(1.1)], [wx, Y(1.1)], [wx - 0.02, Y(2.76)], [-wx + 0.02, Y(2.76)]], { r: 0.1, o: { deep: 0.9 } }); body.front([soft(b, rect(-0.86, Y(2.46), 0.86, Y(2.71)), 0.03)], { mat: 'dark', lift: 0.012, deep: 0.9 }); for (const x of [-0.05, -1.0]) wiper(b, body, [x, Y(1.15)], [x + 0.82, Y(1.24)]);
    const led = police ? 'POLICE' : String(p.route) + ' ' + q.pick(['CENTER', 'STATION', 'AIRPORT', 'HARBOR', 'MUSEUM', 'STADIUM']); body.front(text(led, 0.16, 0, Y(2.585), { bold: 0.14 }), { mat: 'led', lift: 0.0145, deep: 0.9 });
    pair(s => { const y = Y(0.76); body.front([soft(b, mir(s, [[W - 0.52, y - 0.1], [W - 0.05, y - 0.07], [W - 0.05, y + 0.1], [W - 0.58, y + 0.08]]), 0.04)], { mat: 'trim', raise: 0.01 }); body.front([soft(b, rect(s * (W - 0.34), y - 0.06, s * (W - 0.13), y + 0.055), 0.03)], { mat: 'head', lift: 0.016 }); body.front([soft(b, rect(s * (W - 0.49), y - 0.06, s * (W - 0.37), y + 0.045), 0.02)], { mat: 'amber', lift: 0.016 }); K.bigMirror(b, s, [s * (W - 0.1), Y(2.2), F - 0.24], 0.4); });
    body.front([soft(b, rect(-0.55, Y(0.4), 0.55, Y(0.52)), 0.03)], { mat: 'trim', raise: 0.006 }); body.front(band([[-W + 0.12, Y(0.58)], [W - 0.12, Y(0.58)]], 0.012), { mat: 'dark', lift: 0.0035 }); plate(b, q, [0, Y(0.68), body.zf(0, Y(0.68)) + 0.004], null, 0.46); if (!police) body.front([PS.circle(0.1, b.seg(16, 8)).map(a => [a[0], a[1] + Y(0.94)])], { mat: 'chrome', raise: 0.014 });
    // rear
    pane(b, body.rear, [[-wx + 0.14, Y(1.62)], [wx - 0.14, Y(1.62)], [wx - 0.16, Y(2.42)], [-wx + 0.16, Y(2.42)]], { r: 0.09 }); body.rear([soft(b, rect(-0.78, Y(0.62), 0.78, Y(1.32)), 0.04)], { mat: 'trim', raise: 0.008 }); if (b.detail) body.rear(Array.from({ length: 8 }, (_, i) => rect(-0.72, Y(0.69 + i * 0.075), 0.72, Y(0.715 + i * 0.075))), { mat: 'dark', raise: 0.02 });
    pair(s => [['tail', 1.3], ['amber', 1.13], ['tail', 0.96], ['plate', 0.79]].forEach(([m, y]) => body.rear([soft(b, rect(s * (W - 0.24), Y(y) - 0.065, s * (W - 0.09), Y(y) + 0.065), 0.02)], { mat: m, raise: 0.014, edge: 'trim' }))); b.box(p.w - 0.1, 0.16, 0.09, { at: [0, low + 0.1, B - 0.01], mat: 'trim', bev: 0.03 }); plate(b, q, [0, Y(0.52), B - 0.01], [0, 180, 0], 0.46);
    body.seam([-1, 1].map(s => [[zB + s * (r + 0.24) + (s < 0 ? -0.95 : 0.0), low + 0.03], [zB + s * (r + 0.24) + (s < 0 ? -0.95 : 0.0), Y(1.02)]]).concat([[[zA - r - 0.3, low + 0.03], [zA - r - 0.3, Y(1.02)]]])); pair(s => { for (const z of [zB + r + 0.5, mid, zA - r - 0.4]) body.label(s, [rect(-0.035, -0.02, 0.035, 0.02)], z, Y(0.56), { mat: 'amber', raise: 0.01 }); });
    if (p.ac) { const y = H + 0.03; b.box(1.7, 0.24, 1.9, { at: [0, y + 0.09, F - 3.2], mat: 'roof', bev: 0.07, top: [0.9, 0.9] }); b.box(1.6, 0.2, 1.5, { at: [0, y + 0.07, B + 2.1], mat: 'roof', bev: 0.06, top: [0.9, 0.9] }); if (b.detail) for (const s of [-0.38, 0.38]) { b.cyl(0.28, 0.02, b.seg(16, 9), { at: [s, y + 0.215, F - 3.2], mat: 'trim', bev: 0 }); b.cyl(0.07, 0.03, 8, { at: [s, y + 0.225, F - 3.2], mat: 'metal', bev: 0 }); } }
    if (police) { pair(s => body.label(s, text('POLICE', 0.32), mid, Y(0.91), { mat: 'paint' })); body.rear(text('POLICE', 0.18, 0, Y(1.47), {}), { mat: 'body2' }); if (p.sign) { lightbar(b, [0, body.y(0, F - 0.95) - 0.01, F - 0.95], 1.6, { h: 0.13, d: 0.3 }); pair(s => beacon(b, [s * 0.75, body.y(0.75, B + 0.6) - 0.01, B + 0.6], 0.08, 'blue')); } }
    axles(b, [{ z: zA, steer: p.steer }, { z: zB, dual: true, deep: true }], W - 0.03, r, 0.28, { kind: 'truck' });
  }
});
})();
