/* Yard: tire, jerry can, gas cylinder, dumpster, trash can, concrete pipe, hydrant, cinder block */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, chamfer } = PS;
const { min, max, sin, cos, PI, round, abs, hypot } = Math;

prop({
  id: 'tire', name: 'Tire', cat: 'Industrial', style: { edge: 0.35, wonk: 0.5 },
  params: [
    R('r', 'Radius', 0.25, 1.1, 0.01, 0.4, 'm'), R('w', 'Width', 0.12, 0.7, 0.01, 0.28, 'm'), R('hole', 'Rim size', 0.35, 0.78, 0.01, 0.56),
    S('tread', 'Tread', { block: 'Blocks', chevron: 'Tractor', rib: 'Road', slick: 'Slick' }, 'block'), R('blocks', 'Tread blocks', 8, 36, 1, 18), R('deep', 'Tread depth', 0.2, 2, 0.1, 1),
    S('rim', 'Rim', { none: 'None', steel: 'Steel', spoke: 'Spokes' }, 'none'), R('spokes', 'Spokes', 3, 9, 1, 5),
    S('pose', 'Pose', { stand: 'Standing', lie: 'Lying', half: 'Half buried' }, 'stand'), R('stack', 'Tires', 1, 7, 1, 1)
  ],
  colors: { rubber: ['Rubber', '#54585f', 0.85], tread: ['Tread', '#41454b', 0.9], rim: ['Rim', '#c3c9cf', 0.35, 0.85], hub: ['Hub', '#7b838b', 0.4, 0.8], stripe: ['Sidewall ring', '#757b83', 0.8] },
  make(b, p) {
    const { r, w } = p, td = r * 0.045 * p.deep * (p.tread === 'slick' ? 0 : 1), rt = r - td, ri = r * p.hole, seg = max(b.seg(20, 10), 8), k = p.tread === 'rib';
    const one = () => { // axis is y
      const W = w / 2, m = (rt + ri) / 2, side = rt - ri;
      let out = [[ri, -W * 0.72], [ri + side * 0.12, -W * 0.86], [m, -W], [rt - side * 0.16, -W * 0.93], [rt - side * 0.02, -W * 0.72]];
      const mid = [];
      if (k) { const g = 3, gw = W * 0.09, L = W * 0.72; for (let i = 0; i < g; i++) { const y = lerp(-L, L, (i + 1) / (g + 1)); mid.push([rt + td, y - gw, 0], [rt + td * 0.1, y - gw * 0.6, 0], [rt + td * 0.1, y + gw * 0.6, 0], [rt + td, y + gw, 0]); } out[4][0] = rt + td * 0.6; }
      else mid.push([rt + r * 0.008, 0]);
      const up = out.map(q => [q[0], -q[1]]).reverse();
      const inside = p.rim === 'none' ? [[ri + side * 0.06, W * 0.6], [rt - side * 0.22, W * 0.72], [rt - side * 0.16, 0], [rt - side * 0.22, -W * 0.72], [ri + side * 0.06, -W * 0.6]] : [[ri - r * 0.01, W * 0.5], [ri - r * 0.01, -W * 0.5]];
      const prof = out.concat(mid, up, inside), a0 = out.length - 1, a1 = a0 + mid.length + 1;
      b.lathe(prof, seg, { closed: true, mat: 'rubber', smooth: k ? 38 : 65, slot: i => i >= a0 && i < a1 ? 'tread' : 'rubber' });
      for (const s of [1, -1]) { // raised ring on the sidewall
        const R1 = m + side * 0.13, h = W * 0.045; const P = [[R1 + side * 0.05, s * W * 0.93], [R1 + side * 0.035, s * (W + h)], [R1 - side * 0.035, s * (W + h)], [R1 - side * 0.05, s * W * 0.93]];
        b.lathe(s > 0 ? P : P.reverse(), seg, { mat: 'stripe', caps: false, smooth: 40 });
      }
      const n = round(p.blocks * [0.7, 1, 1][b.detail]);
      if (p.tread === 'block' || p.tread === 'chevron') for (let i = 0; i < n; i++) for (const s of [1, -1]) {
        const a = (i + (s > 0 ? 0.5 : 0)) / n * 360, L = 2 * PI * rt / n, q = b.fork(), chev = p.tread === 'chevron', q1 = 1 + q.sym(0.05) * b.wonk;
        b.group([0, 0, 0], [0, a, 0], () => {
          b.box(L * (chev ? 0.42 : 0.68) * q1, W * (chev ? 1.02 : 0.8), td * 1.5, { at: [0, s * W * (chev ? 0.43 : 0.44), rt + td * 0.25], rot: [0, 0, chev ? s * 32 : s * 6], mat: 'tread', bev: td * 0.28, back: false, tint: q.sym(0.4) });
          if (b.detail && !chev) b.box(L * 0.5, td * 1.4, W * 0.32, { at: [0, s * (W * 0.87), rt - side * 0.07], rot: [s * 24, 0, 0], mat: 'tread', bev: b.detail === 2 ? td * 0.2 : 0, back: false });
        });
      }
      if (p.rim !== 'none') {
        const R0 = ri - r * 0.005, lip = r * 0.035;
        for (const s of [1, -1]) b.lathe((s > 0 ? x => x : x => x.map(q => [q[0], -q[1], q[2]]).reverse())([[R0 + lip, W * 0.7], [R0 + lip, W * 0.8], [R0 - lip * 0.6, W * 0.8], [R0 - lip, W * 0.62], [R0 - lip * 1.4, W * (s > 0 ? 0.1 : 0)]]), seg, { mat: 'rim', caps: false, smooth: 42 });
        const y = W * 0.34, hub = ri * 0.3; b.decal(PS.circle(R0 - lip, seg), { rot: [90, 0, 0], at: [0, -W * 0.08, 0], mat: 'hub' });
        if (p.rim === 'steel') {
          b.lathe([[R0 - lip * 1.3, y - W * 0.2], [ri * 0.7, y], [ri * 0.5, y + W * 0.14], [hub, y + W * 0.02]], seg, { mat: 'rim', caps: 'top', smooth: 60 });
          const h = b.detail ? 8 : 0; for (let i = 0; i < h; i++) { const a = i / h * PI * 2, X = ri * 0.72; b.group([sin(a) * X, y - W * 0.015, cos(a) * X], [0, a * 180 / PI, 0], () => b.decal(PS.circle(ri * 0.08, b.seg(8, 6)), { rot: [-83, 0, 0], at: [0, 0.004, 0], mat: 'tread' })); }
        } else {
          b.lathe([[R0 - lip * 1.3, -W * 0.05], [hub, -W * 0.05]], seg, { mat: 'tread', caps: 'top' });
          for (let i = 0; i < p.spokes; i++) b.group([0, 0, 0], [0, i / p.spokes * 360, 0], () => b.box(ri * 0.2, W * 0.26, ri * 0.82, { at: [0, y - W * 0.06, ri * 0.54], rot: [4, 0, 0], mat: 'rim', bev: ri * 0.035, tint: 0.2 }));
        }
        b.cyl(hub, W * 0.3, b.seg(12, 8), { at: [0, y, 0], mat: 'hub', bev: hub * 0.14 }); b.cyl(hub * 0.45, W * 0.1, b.seg(10, 6), { at: [0, y + W * 0.18, 0], mat: 'rim', bev: hub * 0.1 });
        for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; b.stud(hub * 0.14, [sin(a) * hub * 0.7, y + W * 0.15, cos(a) * hub * 0.7], 'y', { mat: 'rim', tall: 1.1 }); }
      }
    };
    const q = b.fork(77), n = p.stack, j = b.wonk;
    for (let i = 0; i < n; i++) {
      const tilt = (i && p.pose === 'lie') ? [q.sym(1.2) * j, q.range(0, 360), q.sym(1.2) * j] : [0, q.range(0, 360), 0], dx = i ? q.sym(r * 0.1) * j * 1.4 : 0, dz = i ? q.sym(r * 0.1) * j * 1.4 : 0;
      if (p.pose === 'lie') b.group([dx, w * 0.5 + i * w * 1.02, dz], tilt, one);
      else { const X = (i - (n - 1) / 2) * r * 2.02; b.group([p.pose === 'half' ? X : 0, p.pose === 'half' ? r * 0.08 : r, p.pose === 'half' ? 0 : (i - (n - 1) / 2) * w * 1.03], [90, 0, q.range(0, 360)], one); }
    }
    if (p.pose === 'half') { // drop what is below the ground
      for (const x of b.parts) { x.F = x.F.filter(f => f.v.some(i => x.V[i][1] > 0)); for (const v of x.V) if (v[1] < -0.03) v[1] = -0.03; }
      PS.drop(b);
    }
  }
});

prop({
  id: 'jerrycan', name: 'Jerry can', cat: 'Industrial', style: { wonk: 0.2 },
  params: [R('w', 'Width', 0.2, 0.7, 0.01, 0.36, 'm'), R('h', 'Height', 0.25, 0.9, 0.01, 0.46, 'm'), R('d', 'Depth', 0.08, 0.35, 0.01, 0.17, 'm'), S('press', 'Pressed panel', { cross: 'Cross', bars: 'Bars', plate: 'Plain' }, 'cross'), R('grips', 'Handles', 1, 3, 1, 3), S('mark', 'Mark', { none: 'None', flame: 'Flame', warning: 'Warning', bolt: 'Bolt' }, 'none')],
  colors: { body: ['Body', '#b23b2b', 0.5, 0.2], press: ['Pressed panel', '#8f2c20', 0.5, 0.2], metal: ['Handles', '#454b53', 0.5, 0.6], cap: ['Cap', '#e3b23a', 0.45, 0.4], ink: ['Mark', '#f6ead2', 0.7] },
  make(b, p) {
    const { w, h, d } = p, W = w / 2, H = h * 0.86, r = w * 0.1;
    const sh = w * 0.3; // sloped shoulder for the spout
    const o = []; const arc = (cx, cy, a0, a1) => { const n = b.detail + 1; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * PI / 180; o.push([cx + cos(a) * r, cy + sin(a) * r]); } };
    arc(W - r, r, -90, 0); arc(W - r, H - sh - r * 0.4, 0, 45); arc(W - sh - r * 0.3, H - r, 45, 90); arc(-W + r, H - r, 90, 180); arc(-W + r, r, 180, 270);
    b.extrude(o, d, { mat: 'body', bev: d * 0.17, convex: true });
    b.box(w * 0.97, h * 0.022, d * 0.12, { at: [0, H * 0.5, 0], mat: 'press', bev: 0.002 });
    for (const s of [1, -1]) b.group([0, H * 0.45, 0], [0, s > 0 ? 0 : 180, 0], () => {
      const z = d / 2, pw = w * 0.7, ph = H * 0.62;
      if (p.press === 'cross') { const a = Math.atan2(ph * 0.86, pw * 0.86) * 180 / PI, L = hypot(pw, ph) * 0.92; for (const q of [1, -1]) b.box(L, w * 0.085, d * 0.09, { at: [0, 0, z + (q > 0 ? 0 : -0.0012)], rot: [0, 0, q * a], mat: 'press', bev: d * 0.028, back: false }); for (const y of [1, -1]) b.box(pw, w * 0.06, d * 0.08, { at: [0, y * ph * 0.56, z], mat: 'press', bev: d * 0.025, back: false }); }
      if (p.press === 'bars') for (let i = 0; i < 4; i++) b.box(pw, ph * 0.12, d * 0.09, { at: [0, ph * (i - 1.5) * 0.27, z], mat: 'press', bev: d * 0.028, back: false });
      if (p.press === 'plate' || p.mark !== 'none') b.box(pw * (p.press === 'plate' ? 1 : 0.5), p.press === 'plate' ? ph : pw * 0.5, d * 0.08, { at: [0, 0, z + d * 0.02], mat: 'press', bev: d * 0.028, back: false });
      if (p.mark !== 'none') PS.mark(b, p.mark, pw * 0.4, { at: [0, 0, z + d * 0.06 + 0.0012], mat: 'ink' });
    });
    const n = p.grips; for (let i = 0; i < n; i++) { const z = n === 1 ? 0 : lerp(-d * 0.32, d * 0.32, i / (n - 1)), x0 = -W + r * 1.6, x1 = W - sh - r * 1.2; b.sweep([[x0, H - 0.01, z], [x0 + 0.01, H + h * 0.1, z], [x1 - 0.01, H + h * 0.1, z], [x1, H - 0.01, z]], min(d * 0.085, 0.018), b.seg(6, 4), { mat: 'metal' }); }
    b.group([W - sh * 0.5 + 0.002, H - sh * 0.58, 0], [0, 0, -45], () => { b.cyl(d * 0.27, h * 0.1, b.seg(12, 8), { at: [0, h * 0.045, 0], mat: 'metal' }); b.cyl(d * 0.34, h * 0.06, b.seg(12, 8), { at: [0, h * 0.11, 0], mat: 'cap' }); b.box(d * 0.6, h * 0.03, d * 0.13, { at: [0, h * 0.15, 0], mat: 'cap' }); });
  }
});

prop({
  id: 'gas', name: 'Gas cylinder', cat: 'Industrial', style: { wonk: 0.1 },
  params: [R('h', 'Height', 0.4, 1.9, 0.05, 1.2, 'm'), R('r', 'Radius', 0.08, 0.35, 0.01, 0.16, 'm'), R('count', 'Count', 1, 6, 1, 1), T('band', 'Color band', true), T('guard', 'Valve guard', true), S('sign', 'Sign', { flame: 'Flame', warning: 'Warning', none: 'None' }, 'flame')],
  colors: { body: ['Body', '#3f7bb6', 0.45, 0.2], band: ['Band', '#f0ede2', 0.5], metal: ['Valve', '#b8913b', 0.35, 0.8], guard: ['Guard and foot', '#38424d', 0.55, 0.5], sign: ['Sign', '#ffc52e', 0.6], ink: ['Symbol', '#26221f', 0.8], wheel: ['Handwheel', '#c63d2f', 0.5] },
  make(b, p) {
    const { h, r } = p, seg = b.seg(16, 8), n = p.count, one = i => {
      const H = h * 0.84, k = r * 0.9, P = [[r * 0.93, 0.03], [r, 0.05]], sl = ['body', 'body'];
      if (p.band) { P.push([r, H * 0.7], [r, H * 0.8]); sl.push('band', 'body'); }
      const m = [2, 4, 6][b.detail]; for (let j = 0; j <= m; j++) { const a = PI / 2 * j / m * 0.86; P.push([r * 0.02 + r * 0.98 * cos(a), H - k + sin(a) * k]); sl.push('body'); }
      b.lathe(P, seg, { mat: 'body', smooth: 60, slot: i2 => sl[i2] });
      b.tube(r * 1.05, r * 0.86, r * 0.3, seg, { at: [0, r * 0.15, 0], mat: 'guard' });
      const y = H - 0.01;
      b.cyl(r * 0.28, h * 0.035, b.seg(8, 6), { at: [0, y + h * 0.01, 0], mat: 'guard' }); b.cyl(r * 0.15, h * 0.08, b.seg(8, 6), { at: [0, y + h * 0.055, 0], mat: 'metal' });
      b.cyl(r * 0.11, r * 0.5, b.seg(8, 6), { at: [0, y + h * 0.06, r * 0.2], rot: [90, 0, 0], mat: 'metal' });
      b.cyl(r * 0.05, h * 0.05, 6, { at: [0, y + h * 0.1, 0], mat: 'metal', bev: 0 }); b.ring(r * 0.27, r * 0.055, b.seg(12, 8), b.detail ? 5 : 4, { at: [0, y + h * 0.122, 0], mat: 'wheel' });
      b.box(r * 0.5, r * 0.06, r * 0.08, { at: [0, y + h * 0.122, 0], mat: 'wheel' }); b.box(r * 0.08, r * 0.06, r * 0.5, { at: [0, y + h * 0.122, 0], mat: 'wheel' });
      if (p.guard) { // collar with two openings
        const g = r * 0.62, V = h * 0.15; for (const s of [0, 180]) b.group([0, y - h * 0.005, 0], [0, s + 90, 0], () => { const c = max(4, round(seg * 0.35)); const Q = [], F = []; for (let j = 0; j <= c; j++) { const a = lerp(-62, 62, j / c) * PI / 180; for (const [R1, Y] of [[g, 0], [g, V], [g * 0.88, V], [g * 0.88, 0]]) Q.push([sin(a) * R1, Y, cos(a) * R1]); } for (let j = 0; j < c; j++) for (let e = 0; e < 4; e++) { const u = j * 4 + e, v = j * 4 + (e + 1) % 4; F.push({ v: [u, u + 4, v + 4, v], e: e === 1 ? 1 : 0 }); } F.push({ v: [0, 1, 2, 3], e: 1 }, { v: [3, 2, 1, 0].map(z => z + c * 4), e: 1 }); b.push(Q, F, { mat: 'guard', smooth: 40 }); });
        b.tube(g * 1.03, g * 0.85, r * 0.1, seg, { at: [0, y - h * 0.005 + V, 0], mat: 'guard' });
      }
      if (p.sign !== 'none') { const s = r * 0.72, z = r + 0.004; b.extrude([[s * 0.62, 0], [0, s * 0.62], [-s * 0.62, 0], [0, -s * 0.62]], r * 0.28, { at: [0, H * 0.42, z - r * 0.12], mat: 'sign', bev: 0.005, back: false }); PS.mark(b, p.sign, s * 0.6, { at: [0, H * 0.42, z + r * 0.02 + 0.0012], mat: 'ink' }); }
    };
    const q = b.fork(5), cols = n < 4 ? n : Math.ceil(n / 2), rows = Math.ceil(n / cols), g = r * 2.25;
    for (let i = 0; i < n; i++) b.group([(i % cols - (cols - 1) / 2) * g, 0, (Math.floor(i / cols) - (rows - 1) / 2) * -g], [0, i ? q.sym(30) : 0, 0], () => one(i));
  }
});

prop({
  id: 'dumpster', name: 'Dumpster', cat: 'Industrial', style: { wonk: 0.3, wear: 0.3 },
  params: [R('w', 'Width', 1.2, 3, 0.1, 2, 'm'), R('h', 'Height', 0.8, 1.8, 0.05, 1.2, 'm'), R('d', 'Depth', 0.8, 1.7, 0.05, 1.15, 'm'), R('ribs', 'Ribs', 0, 8, 1, 4), R('open', 'Lids open', 0, 250, 5, 0, '°'), T('wheels', 'Wheels', true), T('trash', 'Filled with bags', true)],
  colors: { body: ['Body', '#3d7d54', 0.6, 0.15], rib: ['Ribs', '#2f6443', 0.6, 0.15], lid: ['Lids', '#2f3a38', 0.7], metal: ['Metal', '#7b8481', 0.45, 0.7], wheel: ['Wheels', '#26292b', 0.85], bag: ['Bags', '#4a4f5a', 0.4], sign: ['Sign', '#f2e9d5', 0.7], inner: ['Inside', '#20352a', 0.95] },
  make(b, p) {
    const { w, d } = p, y0 = p.wheels ? 0.17 : 0.03, h = p.h - y0, slope = d * 0.12, open = p.open > 0, t = 0.05;
    // Side profile in (z, y): front top edge is lower than the back
    const zf = d / 2, zb = -d / 2, hf = h * 0.8, side = [[zb + slope * 0.6, 0], [zf - slope, 0], [zf, hf], [zb, h]];
    b.group([0, y0, 0], null, () => {
      const wall = (x, dep, m) => b.extrude(side, dep, { at: [x, 0, 0], rot: [0, -90, 0], scale: [1, 1, 1], mat: m, bev: 0.018, convex: true });
      if (!open) wall(0, w, 'body');
      else {
        for (const s of [1, -1]) wall(s * (w / 2 - t / 2), t, 'body');
        const pl = (z0, Y0, z1, Y1) => { const L = hypot(z1 - z0, Y1 - Y0), a = Math.atan2(z1 - z0, Y1 - Y0) * 180 / PI; b.box(w - t, L, t, { at: [0, (Y0 + Y1) / 2, (z0 + z1) / 2 - Math.sign((z0 + z1)) * t / 2], rot: [a, 0, 0], mat: 'body', bev: 0.01 }); };
        pl(zf - slope, 0, zf, hf); pl(zb + slope * 0.6, 0, zb, h); b.box(w - t, t, d - slope * 1.6, { at: [0, t / 2, -slope * 0.2], mat: 'inner', bev: 0 });
        if (p.trash) { const q = b.fork(), n = max(3, round(w / 0.42)); for (let i = 0; i < n * 2; i++) { const r = q.range(0.25, 0.34) * min(1, d); b.pillow(r * 2, r * 1.7, r * 2, 2 + b.detail, { at: [lerp(-w / 2 + 0.33, w / 2 - 0.33, (i % n) / (n - 1)) + q.sym(0.05), h * 0.62 + q.sym(0.07), (i < n ? 1 : -1) * d * 0.2], rot: [q.sym(20), q.sym(90), q.sym(20)], round: 0.8, mat: 'bag', tint: q.sym(1), fn: v => { const k = PS.noise(v[0] * 9 + i, v[1] * 9, v[2] * 9, 3) * 0.035; v[0] += k; v[1] += k; v[2] -= k; } }); } }
      }
      const a = Math.atan2(slope, hf) * 180 / PI, ab = -Math.atan2(slope * 0.6, h) * 180 / PI;
      for (let i = 0; i < p.ribs; i++) { const x = p.ribs === 1 ? 0 : lerp(-w / 2 + 0.13, w / 2 - 0.13, i / (p.ribs - 1)); b.box(0.09, hf * 0.9, 0.05, { at: [x, hf * 0.47, zf - slope * 0.53 + 0.02], rot: [a, 0, 0], mat: 'rib', bev: 0.014 }); b.box(0.09, h * 0.9, 0.05, { at: [x, h * 0.47, zb + slope * 0.32 - 0.02], rot: [ab, 0, 0], mat: 'rib', bev: 0.014 }); }
      for (const s of [1, -1]) {
        b.box(0.05, 0.1, d * 0.88, { at: [s * (w / 2 + 0.012), h * 0.28, -slope * 0.15], mat: 'rib', bev: 0.014 });
        b.group([s * (w / 2 + 0.075), h * 0.55, 0], [0, 0, 0], () => { b.tube(0.105, 0.075, d * 0.6, 4, { rot: [90, 0, 0], phase: 45, mat: 'metal', smooth: 20, scale: [1, 1, 0.8] }); });
      }
      const rim = 0.07; b.box(w + 0.07, rim, rim, { at: [0, hf - rim * 0.3, zf + 0.004], mat: 'rib', bev: 0.018 }); b.box(w + 0.07, rim, rim, { at: [0, h - rim * 0.3, zb - 0.004], mat: 'rib', bev: 0.018 });
      const sl = Math.atan2(h - hf, d) * 180 / PI, L = hypot(h - hf, d);
      for (const s of [1, -1]) b.box(rim, rim, L, { at: [s * (w / 2 + 0.002), (h + hf) / 2 - rim * 0.3, 0], rot: [sl, 0, 0], mat: 'rib', bev: 0.018 });
      b.group([0, hf * 0.52, zf - slope * 0.48], [a, 0, 0], () => { const s = min(0.4, hf * 0.42); b.box(s * 1.2, s * 1.2, 0.05, { at: [0, 0, 0.02], mat: 'sign', bev: 0.012, back: false }); for (let i = 0; i < 3; i++) b.group([0, 0, 0.047], [0, 0, i * 120], () => b.decal([[-0.34, -0.3], [0.05, -0.3], [0.05, -0.41], [0.26, -0.22], [0.05, -0.03], [0.05, -0.14], [-0.22, -0.14]].map(v => [v[0] * s, v[1] * s]), { mat: 'body' })); });
      for (const s of [1, -1]) b.moving(s < 0 ? 'LidLeft' : 'LidRight', [s * w / 4, y0 + h + 0.012, zb - 0.01], [sl - p.open, 0, 0], () => {
        const lw = w / 2 - 0.012; b.box(lw, 0.05, L + 0.05, { at: [0, 0.03, L / 2 + 0.02], mat: 'lid', bev: 0.016 });
        for (const x of [-0.3, 0, 0.3]) b.box(lw * 0.13, 0.035, L * 0.78, { at: [x * lw, 0.062, L / 2], mat: 'lid', bev: 0.013, tint: 0.7 });
        b.sweep([[-0.12, 0.05, L + 0.035], [-0.1, 0.05, L + 0.085], [0.1, 0.05, L + 0.085], [0.12, 0.05, L + 0.035]], 0.014, 5, { mat: 'metal' });
        b.cyl(0.026, lw * 0.9, 6, { at: [0, 0.01, 0], rot: [0, 0, 90], mat: 'metal', bev: 0 });
      });
    });
    if (p.wheels) for (const x of [1, -1]) for (const z of [1, -1]) b.group([x * (w / 2 - 0.2), 0.085, z * (d / 2 - slope - 0.12)], [0, b.fork().sym(50), 0], () => { b.cyl(0.085, 0.06, b.seg(12, 8), { rot: [0, 0, 90], mat: 'wheel', bev: 0.014 }); b.cyl(0.035, 0.07, 6, { rot: [0, 0, 90], mat: 'metal', bev: 0 }); for (const s of [1, -1]) b.box(0.012, 0.13, 0.05, { at: [s * 0.043, 0.055, 0], mat: 'metal', bev: 0 }); b.box(0.12, 0.02, 0.1, { at: [0, 0.112, 0], mat: 'metal', bev: 0 }); });
  }
});

prop({
  id: 'trashcan', name: 'Trash can', cat: 'Industrial', style: { taper: 0.05 },
  params: [R('h', 'Height', 0.4, 1.3, 0.05, 0.8, 'm'), R('r', 'Radius', 0.15, 0.5, 0.01, 0.3, 'm'), R('flutes', 'Flutes', 0, 28, 1, 14), R('open', 'Lid moved', 0, 1, 0.05, 0.15), T('handles', 'Handles', true), R('dents', 'Dents', 0, 1, 0.05, 0.4)],
  colors: { body: ['Can', '#a3adb3', 0.4, 0.8], hoop: ['Hoops', '#7f8a91', 0.4, 0.8], lid: ['Lid', '#b3bcc1', 0.4, 0.8], inner: ['Inside', '#3a4145', 0.9] },
  make(b, p) {
    const { h, r } = p, n = p.flutes, seg = n ? n * 2 * (b.detail === 2 ? 2 : 1) : b.seg(18, 10), H = h * 0.82, q = b.fork(), da = q.range(0, 6), dy = q.range(0.3, 0.7) * H;
    const dent = (t, y) => { const a = min(abs(t - da), abs(t - da + PI * 2), abs(t - da - PI * 2)) * r; return 1 - p.dents * 0.16 * Math.exp(-(a * a + (y - dy) ** 2) / (r * r * 0.25)); };
    const ys = [[0.94, 0.02, 0], [0.96, 0.1, 0], [0.985, 0.13, 1], [1, 0.5, 1], [1.02, 0.86, 1], [1.02, 0.9, 0], [1.03, 1, 0]];
    b.lathe(ys.map(y => [y[0] * r, y[1] * H]), seg, { mat: 'body', caps: 'bottom', smooth: n ? 50 : 60, rFn: (t, y, R, i, j) => (R - (n && ys[i][2] && (b.detail === 2 ? j % 4 < 2 : j % 2) ? r * 0.045 : 0)) * dent(t, y) });
    b.lathe([[r * 1.01, H], [r * 0.95, H * 0.97], [r * 0.91, H * 0.7], [r * 0.89, H * 0.45], [r * 0.87, H * 0.2], [0, H * 0.2]], b.seg(18, 10), { mat: 'inner', caps: false, rFn: (t, y, R) => R * dent(t, y) });
    const hoop = (y, R, s) => b.lathe(chamfer([[R - 0.02, y - s, 0], [R + s * 0.9, y - s], [R + s * 0.9, y + s], [R - 0.02, y + s, 0]], b.bev(s * 0.6)), b.seg(18, 10), { mat: 'hoop', caps: false, rFn: (t, Y, k) => k * lerp(1, dent(t, Y), 0.8) });
    hoop(0.035 * h, r * 0.95, h * 0.022); hoop(H * 0.115, r * 0.965, h * 0.012); hoop(H * 0.885, r * 1.02, h * 0.012); hoop(H * 0.995, r * 1.02, h * 0.018);
    if (p.handles) for (const s of [1, -1]) b.group([s * r * 1.01, H * 0.72, 0], [0, s * 90, 0], () => { b.sweep([[-r * 0.26, 0, -0.015], [-r * 0.24, -0.01, r * 0.14], [r * 0.24, -0.01, r * 0.14], [r * 0.26, 0, -0.015]], r * 0.04, b.seg(6, 4), { mat: 'hoop' }); for (const x of [-1, 1]) b.box(r * 0.14, r * 0.2, r * 0.07, { at: [x * r * 0.26, 0, 0], mat: 'hoop' }); });
    const k = p.open; b.moving('Lid', [k * r * 0.85, H + h * 0.012 - (k > 0.05 ? k * r * 0.12 : 0), k * r * 0.15], [k * 4, 25, -k * 16], () => {
      const e = r * 1.09, m = b.seg(18, 10), t = h * 0.03; b.lathe([[e * 0.93, 0], [e, 0], [e, t, 1], [e * 0.97, t * 1.4], [e * 0.86, t * 1.45], [e * 0.8, t * 2.1], [e * 0.45, t * 3.1], [0, t * 3.4]], m, { mat: 'lid', smooth: 42, caps: 'bottom' });
      b.sweep([[-r * 0.28, t * 3, 0], [-r * 0.24, t * 5, 0], [r * 0.24, t * 5, 0], [r * 0.28, t * 3, 0]], r * 0.05, b.seg(6, 4), { mat: 'hoop' });
    });
  }
});

/* ---------- concrete pipe ---------- */
/* A pipe runs along z with its front on +z. Its cross-section is a list of columns that starts at the top and runs towards +x;
 * a profile of [offset from the outer surface, z] is carried round it, so collars, bands and joints work on every shape. */
{
  const is = (id, ...l) => p => l.includes(p[id]), on = (c, when) => Object.assign(c, { when }), flatBase = is('shape', 'box', 'arch'), needsBoards = is('shape', 'arch', 'channel'), lying = p => p.pose !== 'stand', piled = p => p.pose === 'pile';
  const clip = (poly, f) => { const out = []; poly.forEach((a, i) => { const c = poly[(i + 1) % poly.length], x = f(a), y = f(c); if (x >= 0) out.push(a); if (x * y < 0) { const t = x / (x - y); out.push([lerp(a[0], c[0], t), lerp(a[1], c[1], t)]); } }); return out; };
  const area = P => P.reduce((s, a, i) => { const c = P[(i + 1) % P.length]; return s + a[0] * c[1] - a[1] * c[0]; }, 0) / 2;

  /* Cross-section. at(d) lists the columns [x, y, normal x, normal y] at distance d outside the outer surface; lo(d) and hi(d) are its lowest and highest y. */
  const section = (b, p, w, seg, roll) => {
    const { r } = p, k = p.shape === 'round' ? 1 : p.tall, h = r * k, memo = new Map(), m = [1, 3, 5][b.detail], round_ = p.shape === 'round' || p.shape === 'oval', S = { w, open: p.shape === 'channel', soft: round_ || p.shape === 'channel' };
    const oval = (t, d) => { const nx = sin(t) * k, ny = cos(t), n = hypot(nx, ny); return [sin(t) * r + nx / n * d, cos(t) * h + ny / n * d, nx / n, ny / n]; };
    const line = (P, a, c, n, from) => { for (let i = from; i <= m; i++) P.push([lerp(a[0], c[0], i / m), lerp(a[1], c[1], i / m), n[0], n[1]]); }, corner = d => r * (0.07 + 0.15 * min(max(-d / w, 0), 1));
    const make = {
      box: d => { const a = r + d, t = h + d, u = -h - min(d, 0), c = min(corner(d), a * 0.45, h * 0.4), P = []; line(P, [c - a, t], [a - c, t], [0, 1], 0); line(P, [a, t - c], [a, u + c], [1, 0], 0); line(P, [a - c, u], [c - a, u], [0, -1], 0); line(P, [-a, u + c], [-a, t - c], [-1, 0], 0); return P; },
      arch: d => {
        const a = r + d, H = 2 * h, hc = min(r, H * 0.7), y = h - hc, u = -h - min(d, 0), n = max(6, round(seg * 0.6)), P = [], c = min(corner(d), (y - u) * 0.4);
        for (let i = 0; i <= n; i++) { const t = PI * (i / n - 0.5), nx = sin(t) * (hc + d), ny = cos(t) * a, q = hypot(nx, ny); P.push([sin(t) * a, y + cos(t) * (hc + d), nx / q, ny / q]); }
        line(P, [a, y], [a, u + c], [1, 0], 1); line(P, [a - c, u], [c - a, u], [0, -1], 0); for (let i = 0; i < m; i++) P.push([-a, lerp(u + c, y, i / m), -1, 0]); return P;
      },
      channel: d => { const n = max(6, round(seg * 0.6)); return Array.from({ length: n + 1 }, (_, i) => oval(PI * (0.5 + i / n), d)); }
    }[p.shape] || (d => Array.from({ length: seg }, (_, i) => oval(roll + PI * 2 * i / seg, d)));
    S.at = d => { const key = round(d * 1e6); if (!memo.has(key)) memo.set(key, make(d)); return memo.get(key); };
    S.lo = d => -h - (flatBase(p) ? min(d, 0) : d); S.hi = d => S.open ? 0 : h + d; return S;
  };
  /* Where a line at x (axis 0) or y (axis 1) enters and leaves an outline. */
  const span = (P, axis, v) => { let lo = 1e9, hi = -1e9; P.forEach((a, i) => { const c = P[(i + 1) % P.length], x = a[axis] - v, y = c[axis] - v; if (x * y > 0 || x === y) return; const q = lerp(a[1 - axis], c[1 - axis], x / (x - y)); lo = min(lo, q); hi = max(hi, q); }); return hi > lo ? [lo, hi] : null; };

  const measure = p => {
    const { r, l } = p, H = 2 * r * p.tall, w = p.shape === 'arch' ? min(r * p.wall, (H - min(r, H * 0.7)) * 0.55) : r * p.wall, lip = p.collar ? r * p.lip : 0, band = p.bands ? r * 0.045 : 0;
    return { w, lip, lipL: p.collar ? l * p.lipL : 0, band, out: max(lip, band), joint: p.step ? min(max(r * 0.22, 0.04), l * 0.18) : 0 };
  };

  /* One pipe, centered on the origin. o.s is the end that faces the viewer (1 or -1); o.last lets that end be broken or closed. */
  const pipe = (b, q, p, M, o) => {
    const { r, l } = p, { w, lip, lipL, joint } = M, L = l / 2, s = o.s, broken = o.last ? p.broken : 0, deep = broken * l * 0.5, seg = round(b.seg(20, 10) * (broken ? 1.4 : 1)), S = section(b, p, w, seg, p.shape === 'round' ? q.range(0, PI * 2) : 0), n = S.at(0).length, cols = S.open ? n - 1 : n, J = j => S.open ? j : j % n;
    // profile: outside from back to front, then inside from front to back
    let P = joint ? [[-w * 0.54, -L], [-w * 0.54, joint - L, 0], [0, joint - L]] : [[0, -L]];
    const z0 = joint - L, z1 = L - lipL, gap = (z1 - z0) / (p.bands + 1), bw = min(r * 0.075, gap * 0.3); for (let i = 1; i <= p.bands; i++) { const z = z0 + gap * i; P.push([0, z - bw, 0], [M.band, z - bw * 0.55, 0.5], [M.band, z + bw * 0.55, 0.5], [0, z + bw, 0]); }
    if (lip) P.push([0, L - lipL, 0], [lip, L - lipL * 0.85], [lip, L]); else P.push([0, L]);
    if (joint) P.push([-w * 0.46, L], [-w * 0.46, L - joint, 0], [-w, L - joint]); else P.push([-w, L]); P.push([-w, -L]);
    const e = b.bev(min(r * 0.03, w * 0.2)); P = e > 1e-4 ? chamfer(P, e, true) : P.map(v => [v[0], v[1], 0]);
    if (p.dirt) { const step = l / [3, 6, 10][b.detail]; P = P.flatMap((a, i) => { const c = P[(i + 1) % P.length], k = Math.ceil(abs(c[1] - a[1]) / step - 0.01); return Array.from({ length: max(k, 1) }, (_, x) => [lerp(a[0], c[0], x / max(k, 1)), lerp(a[1], c[1], x / max(k, 1)), a[2]]); }); }
    const m = P.length, half = P.findIndex((a, i) => a[1] > L - 1e-9 && P[(i + 1) % m][1] > L - 1e-9) + 1, rough = 0.024 * b.wear, ofs = q.range(0, 50);
    const pos = P.map(([d, z]) => S.at(d).map(c => { const k = 1 + PS.noise(c[0] / r * 2 + 9, z * 2, c[1] / r * 2, b.seed) * rough; return [c[0] * k, flatBase(p) ? max(c[1] * k, S.lo(0)) : c[1] * k, z]; }));
    // broken end: every column stops at its own length, a little different outside and inside
    const lim = broken ? S.at(0).map(c => { const a = (PS.noise(c[0] / r * 1.4 + ofs, c[1] / r * 1.4, 3, b.seed) + 1) / 2, z = L - deep * min(1, 0.05 + 0.65 * a + 0.3 * q.next()); return [z, min(z + q.sym(min(w * 0.6, deep * 0.4)), L - 1e-3)]; }) : null;
    const V = [], F = [], id = P.map(() => []), gone = (i, j) => lim && s * P[i][1] > lim[j][i < half ? 0 : 1];
    const cross = (inner, j) => { const z = s * lim[j][inner]; for (let i = inner ? half : 0; i < (inner ? m : half) - 1; i++) { const A = pos[i][j], B = pos[i + 1][j], x = A[2] - z, y = B[2] - z; if (x * y <= 0 && x !== y) return [0, 1, 2].map(a => lerp(A[a], B[a], x / (x - y))); } return pos[inner ? (s > 0 ? m - 1 : half) : (s > 0 ? 0 : half - 1)][j]; };
    for (let j = 0; j < n; j++) { const cut = [-1, -1]; for (let i = 0; i < m; i++) { if (!gone(i, j)) { id[i][j] = V.length; V.push(pos[i][j]); continue; } const k = i < half ? 0 : 1; if (cut[k] < 0) { cut[k] = V.length; V.push(cross(k, j)); } id[i][j] = cut[k]; } }
    const uniq = v => v.filter((x, i) => v.indexOf(x) === i), tip = s > 0 ? half - 1 : m - 1;
    for (let i = 0; i < m; i++) for (let j = 0; j < cols; j++) { const k = J(j + 1), i2 = (i + 1) % m, f = uniq([id[i2][j], id[i2][k], id[i][k], id[i][j]]); if (f.length > 2) F.push({ v: f, e: P[i][2] === 1 && !(lim && (gone(i, j) || gone(i, k))), s: lim && i === tip ? 'stoneDark' : undefined }); }
    if (S.open) F.push({ v: uniq(id.map(a => a[0])).reverse() }, { v: uniq(id.map(a => a[n - 1])) });
    const grime = v => { // damp foot, blotches and long streaks
      const y = (v[1] - S.lo(0)) / (S.hi(0) - S.lo(0)), N = PS.noise(v[0] / r * 1.7 + ofs, v[1] / r * 1.7, v[2] / r * 0.9, b.seed + 3), T = PS.noise(v[0] / r * 5 + ofs, v[1] / r * 1.2, v[2] / r * 5, b.seed + 4), k = p.dirt * min(1, max(0, 0.42 + N * 0.95 + T * 0.45 + (o.stand ? 0 : (0.35 - y) * 0.9))); return [1 - k * 0.66, 1 - k * 0.71, 1 - k * 0.79]; };
    b.push(V, F, { mat: 'stone', smooth: 50, shade: p.dirt ? grime : null });

    /* Point on the outside: u counts columns, h is the height above the surface. */
    const bandAt = z => { for (let i = 0; i < half - 1; i++) if (P[i + 1][1] - P[i][1] > 1e-6 && z <= P[i + 1][1] + 1e-9) return i; return half - 2; };
    const skin = (u, z, h, ring) => { const j = min(max(Math.floor(u + 1e-9), 0), cols - 1), f = u - j, k = J(j + 1), i = ring == null ? bandAt(z) : ring, t = (z - P[i][1]) / (P[i + 1][1] - P[i][1] || 1), N0 = S.at(0)[j], N1 = S.at(0)[k], N = PS.norm([lerp(N0[2], N1[2], f), lerp(N0[3], N1[3], f), 0]); return { p: [0, 1, 2].map(a => lerp(lerp(pos[i][j][a], pos[i][k][a], f), lerp(pos[i + 1][j][a], pos[i + 1][k][a], f), t) + N[a] * h), n: N }; };
    const arc = [0]; for (let j = 0; j < cols; j++) { const A = S.at(0)[j], B = S.at(0)[J(j + 1)]; arc.push(arc[j] + hypot(A[0] - B[0], A[1] - B[1])); } const round_ = arc[cols];
    /* Lays flat outlines [distance round the pipe, z] on the outside: cut at every facet so that they follow it, and at a broken edge. */
    const stamp = (polys, mat, h) => {
      const SV = [], SF = [], SN = [];
      for (const poly of polys) for (const turn of S.open ? [0] : [-round_, 0, round_]) {
        const a0 = min(...poly.map(v => v[0])) + turn, a1 = max(...poly.map(v => v[0])) + turn, y0 = min(...poly.map(v => v[1])), y1 = max(...poly.map(v => v[1])); if (a1 < 0 || a0 > round_) continue;
        for (let j = 0; j < cols; j++) {
          const A = arc[j], B = arc[j + 1]; if (a1 <= A || a0 >= B) continue; let c = clip(clip(poly.map(v => [v[0] + turn, v[1]]), v => v[0] - A), v => B - v[0]); if (c.length < 3) continue;
          if (lim) { const a = lim[j][0], e2 = lim[J(j + 1)][0]; c = clip(c, v => lerp(a, e2, (v[0] - A) / (B - A)) - s * v[1]); }
          for (let i = 0; i < half - 1; i++) {
            if (P[i + 1][1] - P[i][1] < 1e-6 || y1 <= P[i][1] || y0 >= P[i + 1][1]) continue; const f = clip(clip(c, v => v[1] - P[i][1]), v => P[i + 1][1] - v[1]); if (f.length < 3) continue; const a = area(f); if (abs(a) < 1e-8) continue; if (a > 0) f.reverse();
            SF.push({ v: f.map(v => { const g = skin(j + min((v[0] - A) / (B - A), 0.999999), v[1], h, i); SV.push(g.p); SN.push(g.n); return SV.length - 1; }) });
          }
        }
      }
      if (SF.length) b.push(SV, SF, { mat, over: true, nrm: S.soft ? SN : null });
    };
    const lift = max(0.0015, r * 0.003), free = [z0, z1], pickZ = m2 => q.range(free[0] + m2, max(free[1] - m2, free[0] + m2));

    for (let i = 0; i < p.chips; i++) { const c = [q.range(0, round_), pickZ(r * 0.12)], k = r * q.range(0.06, 0.13), O = Array.from({ length: 6 }, (_, j) => { const t = PI * 2 * j / 6; return [c[0] + cos(t) * k * q.range(0.5, 0.9), c[1] + sin(t) * k * q.range(0.6, 1.3)]; }); stamp(O.map((v, j) => [c, v, O[(j + 1) % 6]]), 'stoneDark', lift); }
    for (let i = 0; i < p.splits; i++) { // surface cracks: a jagged line that thins out, with a branch
      const run = (a, z, dir, len, t, k) => { const Q = [], pts = [[a, z]]; for (let x = 0; x < k; x++) { dir += q.sym(0.75); const c = pts[x]; pts.push([c[0] + sin(dir) * len / k, c[1] + cos(dir) * len / k]); } const wd = x => t * (1 - x / k) + t * 0.12, side = (x, e2) => { const A = pts[max(x - 1, 0)], B = pts[min(x + 1, k)], g = hypot(B[0] - A[0], B[1] - A[1]) || 1; return [pts[x][0] - (B[1] - A[1]) / g * wd(x) * e2, pts[x][1] + (B[0] - A[0]) / g * wd(x) * e2]; }; for (let x = 0; x < k; x++) Q.push([side(x, 1), side(x + 1, 1), side(x + 1, -1), side(x, -1)]); return [Q, pts, dir]; };
      const fromEnd = q.chance(0.5), z = fromEnd ? (q.chance(0.5) ? free[0] : free[1]) : pickZ(r * 0.1), dir = fromEnd ? (z === free[0] ? 0 : PI) : q.range(0, PI * 2), len = min(r * q.range(1, 2), l * 0.7), k = 4 + b.detail * 2, [A, pts, d2] = run(q.range(0, round_), z, dir, len, r * 0.02, k), at = pts[round(k * 0.4)], [B] = run(at[0], at[1], d2 + (q.chance(0.5) ? 1 : -1) * 0.9, len * 0.45, r * 0.013, 3);
      b.canCrack = true; if (b.cracks) stamp(A.concat(B), 'stoneDark', lift * 1.1);
    }
    if (b.detail) for (const e2 of [1, -1]) { // hairline cracks on the end faces
      const u = q.int(0, n - 1); if (lim && e2 === s) continue; const O = S.at(e2 > 0 ? lip : joint ? -w * 0.54 : 0)[u], I = S.at(e2 > 0 && joint ? -w * 0.46 : -w)[u], g = hypot(O[0] - I[0], O[1] - I[1]), X = [(O[0] - I[0]) / g, (O[1] - I[1]) / g], T = [[0.05, 0], [0.5, -0.012], [0.95, -0.004], [0.55, 0.01]].map(([a, c]) => [I[0] + X[0] * a * g - X[1] * c, I[1] + X[1] * a * g + X[0] * c]);
      b.group([0, 0, e2 * (L + 0.002)], e2 < 0 ? [0, 180, 0] : null, () => b.crack(e2 < 0 ? T.map(v => [-v[0], v[1]]).reverse() : T, { mat: 'stoneDark' }));
    }

    if (p.mark !== 'none') { // paint on the side the viewer sees
      const sd = o.stand ? 1 : s, y = lerp(S.lo(0), S.hi(0), S.open ? 0.62 : 0.66), zc = (z0 + z1) / 2, O = S.at(0); let uc = 0; for (let j = 0; j < cols; j++) { const A = O[j], B = O[J(j + 1)]; if ((A[0] + B[0]) * sd > 0 && (A[1] - y) * (B[1] - y) <= 0 && A[1] !== B[1]) uc = lerp(arc[j], arc[j + 1], (A[1] - y) / (A[1] - B[1])); }
      const put = v => o.stand ? [uc - v[0], zc + v[1]] : [uc - sd * v[1], zc - sd * v[0]], room = z1 - z0, h = min(r * 0.42, room * 0.4), polys = [];
      if (p.mark === 'number') b.digits.call({ group: (at, rot, fn) => fn(), decal: v => polys.push(v.map(put)) }, String(q.int(100, 999)), h, { mat: 'paint' }); // only the outlines
      if (p.mark === 'arrow') { const k = o.stand ? [0, 1] : [-1, 0], g = min(r * 0.9, room * 0.7), W = h * 0.17, T = (a, c) => put([k[0] * a - k[1] * c, k[1] * a + k[0] * c]); polys.push([T(-g / 2, -W), T(g * 0.1, -W), T(g * 0.1, W), T(-g / 2, W)], [T(g * 0.1, -W * 2.6), T(g / 2, 0), T(g * 0.1, W * 2.6)]); }
      if (p.mark === 'rings') for (const z of [z0 + room * 0.14, z1 - room * 0.14]) { const t = min(r * 0.07, room * 0.05); polys.push([[0, z - t], [round_, z - t], [round_, z + t], [0, z + t]]); }
      if (p.mark === 'hazard') { const t = min(r * 0.36, room * 0.3), k = max(6, round(round_ / (t * 1.1))), g = round_ / k, z = z1 - room * 0.08 - t; for (let i = 0; i < k; i++) { const A = i * g, Q = [[A, z], [A + g / 2, z], [A + g / 2 + t, z + t], [A + t, z + t]]; polys.push(S.open ? clip(Q, v => round_ - v[0]) : Q); } }
      stamp(polys, 'paint', lift * 0.6);
    }

    if (lim && p.rebar) {
      const t = min(max(r * 0.016, 0.005), w * 0.16), sides = b.seg(6, 4), mid = S.at(-w / 2), k = min([6, 10, 14][b.detail], n), first = q.int(0, n - 1);
      for (let i = 0; i < k; i++) { const j = (first + round(i * n / k)) % n; if (S.open && (j === 0 || j === n - 1)) continue; const c = mid[j], a = lim[j][0], len = min(deep * q.range(0.35, 0.95) + r * 0.05, L - a + r * 0.12), bend = q.sym(0.25) * len, side = q.sym(0.22) * len, at = (f, g) => [c[0] + (c[2] * bend - c[3] * side) * g, max(c[1] + (c[3] * bend + c[2] * side) * g, S.lo(0) + t), s * (a + len * f)]; b.sweep([[c[0], c[1], s * max(a - w * 0.6, t - L)], at(0.25, 0.04), at(0.65, 0.4), at(1, 1)], t, sides, { mat: 'rebar' }); }
      for (const f of [0.3, 0.62]) { // hoops show wherever the concrete is gone
        const z = L - deep * f, bare = mid.map((_, j) => min(lim[j][0], lim[j][1]) < z), ring = j => [mid[j][0], mid[j][1], s * z]; if (bare.every(x => x) && !S.open) { b.sweep(mid.map((_, j) => ring(j)), t * 0.7, sides, { closed: true, up: [0, 0, 1], mat: 'rebar' }); continue; }
        const from = S.open ? 0 : bare.indexOf(false); let cur = []; for (let x = 0; x <= n; x++) { const j = (from + x) % n, isBare = x < n && bare[j]; if (isBare) { if (!cur.length && (x || !S.open)) cur.push(ring((j + n - 1) % n)); cur.push(ring(j)); } else if (cur.length) { if (x < n || !S.open) cur.push(ring(j)); if (cur.length > 2) b.sweep(cur, t * 0.7, sides, { up: [0, 0, 1], mat: 'rebar' }); cur = []; } }
      }
    }

    const inside = S.at(-w), face = L - (lim ? deep + r * 0.04 : joint);
    if (o.last && p.end !== 'open') {
      const z = s * max(face - r * 0.09, r * 0.08 - L), X = r - w, lo = S.lo(-w), hi = S.hi(-w), t = r * 0.028, sides = b.seg(8, 5), rod = (A, B, k) => b.sweep([A, B], k, sides, { mat: 'metal' });
      if (p.end === 'bars') { const k = max(4, round(X * 2 / (r * 0.26))); for (let i = 0; i < k; i++) { const x = X * ((i + 0.5) / k * 2 - 1), v = span(inside, 0, x); if (v) rod([x, v[0] - w * 0.2, z], [x, v[1] + (S.open ? 0 : w * 0.2), z], t); } for (const y of S.open ? [hi - t, lerp(lo, hi, 0.45)] : [lerp(lo, hi, 0.3), lerp(lo, hi, 0.7)]) { const v = span(inside, 1, y); if (v) rod([v[0] - w * 0.2, y, z - s * t * 1.6], [v[1] + w * 0.2, y, z - s * t * 1.6], t * 0.9); } }
      if (p.end === 'grate') { const g = r * [0.3, 0.2, 0.15][b.detail], kx = round(X * 2 / g), ky = round((hi - lo) / g); for (let i = 1; i < kx; i++) { const x = X * (i / kx * 2 - 1), v = span(inside, 0, x); if (v) b.box(t * 0.8, v[1] - v[0] + w * (S.open ? 0.2 : 0.4), t * 2, { at: [x, (v[0] + v[1]) / 2 - (S.open ? w * 0.1 : 0), z], mat: 'metal', bev: 0 }); } for (let i = 1; i < ky + (S.open ? 1 : 0); i++) { const y = lerp(lo, hi, i / ky) - (i === ky ? t : 0), v = span(inside, 1, y); if (v) b.box(v[1] - v[0] + w * 0.4, t * 0.8, t * 1.6, { at: [(v[0] + v[1]) / 2, y, z], mat: 'metal', bev: 0 }); } }
      if (p.end === 'lid') b.group([0, 0, z], s < 0 ? [0, 180, 0] : null, () => {
        const O = d => S.at(-w - d).map(v => [v[0], v[1]]).reverse(), T = r * 0.09, y = (lo + hi) / 2, g = min(X, hi - lo) * 0.42; b.extrude(O(-w * 0.15), T, { mat: 'metal', bev: 0 }); b.extrude(O(r * 0.16), T * 1.7, { mat: 'metal', bev: r * 0.015 });
        if (b.detail) { const E = S.at(-w - r * 0.08), k = 10; for (let i = 0; i < k; i++) { const v = E[Math.floor((i + 0.5) * E.length / k)]; b.stud(r * 0.032, [v[0], v[1] - (S.open ? r * 0.03 : 0), T / 2], 'z', { mat: 'metal' }); } }
        b.sweep([[-g / 2, y, T * 0.7], [-g / 2, y, T * 2.2], [g / 2, y, T * 2.2], [g / 2, y, T * 0.7]], t, sides, { mat: 'metal' });
      });
    }

    if (p.loops && o.top) {
      const k = min(r * 0.13, (z1 - z0) * 0.16), t = min(r * 0.022, k * 0.17), D = s > 0 ? 1 : -1, loop = at => b.group(at, null, () => b.sweep([[0, -k * 0.23, -k], [0, k * 0.9, -k * 0.95], [0, k * 1.45, -k * 0.45], [0, k * 1.45, k * 0.45], [0, k * 0.9, k * 0.95], [0, -k * 0.23, k]], t, b.seg(7, 5), { mat: 'metal' }));
      for (const e2 of [1, -1]) { const z = (z0 + z1) / 2 + e2 * (z1 - z0) * 0.3; if (lim && e2 * D > 0 && z * s > L - deep - k * 1.5) continue; if (S.open) for (const x of [1, -1]) loop([x * (r - w / 2), 0, z]); else loop([0, S.hi(0), z]); }
    }
  };

  prop({
    id: 'pipe', name: 'Concrete pipe', cat: 'Industrial', style: { wonk: 0.3 },
    params: [
      S('shape', 'Shape', { round: 'Round', oval: 'Oval', box: 'Box culvert', arch: 'Arch', channel: 'Open channel' }, 'round'), R('r', 'Radius', 0.25, 1.4, 0.05, 0.6, 'm'), on(R('tall', 'Height ratio', 0.5, 1.6, 0.05, 1), p => p.shape !== 'round'), R('l', 'Length', 0.3, 6, 0.1, 1.8, 'm'), R('wall', 'Wall', 0.06, 0.3, 0.01, 0.15),
      T('collar', 'Collar', true), on(R('lip', 'Collar thickness', 0.03, 0.25, 0.01, 0.1), p => p.collar), on(R('lipL', 'Collar length', 0.05, 0.35, 0.01, 0.13), p => p.collar), T('step', 'Stepped joint', false), R('bands', 'Raised bands', 0, 6, 1, 0),
      S('pose', 'Arrangement', { pile: 'Pile', line: 'Laid in a line', stand: 'Standing' }, 'pile'), on(R('rows', 'Pile rows', 1, 5, 1, 1), piled), on(R('count', 'Pipes', 1, 8, 1, 3), p => !piled(p)), R('messy', 'Messiness', 0, 1, 0.05, 0.3),
      on(T('skids', 'Beams underneath', false), lying), on(T('boards', 'Beams between rows', false), p => piled(p) && p.rows > 1 && !needsBoards(p)), on(T('chocks', 'Wedges', true), p => lying(p) && !flatBase(p)), on(R('straps', 'Straps', 0, 3, 1, 0), piled), T('loops', 'Lifting loops', false),
      S('end', 'Front end', { open: 'Open', bars: 'Bars', grate: 'Grate', lid: 'Steel cover' }, 'open'), S('mark', 'Paint', { none: 'None', number: 'Number', arrow: 'Flow arrow', rings: 'Rings', hazard: 'Warning stripes' }, 'none'),
      R('broken', 'Broken end', 0, 1, 0.05, 0), on(T('rebar', 'Rebar', true), p => p.broken > 0), R('chips', 'Chips', 0, 8, 1, 3), R('splits', 'Surface cracks', 0, 8, 1, 0), R('dirt', 'Stains', 0, 1, 0.05, 0)
    ],
    looks: { shape: { oval: { params: { tall: 0.7 } }, box: { params: { tall: 0.8 } } } },
    colors: {
      stone: ['Concrete', '#b5b0a4', 0.95], stoneDark: ['Chips and cracks', '#7d776c', 1], wood: ['Wedges and beams', '#c08a50', 0.9], woodDark: ['Wood grain', '#6b4522', 1], metal: ['Steel', '#6d747a', 0.5, 0.7], rebar: ['Rebar', '#8a4f30', 0.8, 0.4],
      paint: ['Paint', '#d9572f', 0.7], strap: ['Straps', '#e0a02c', 0.7]
    },
    make(b, p) {
      const { r, l } = p, M = measure(p), S0 = section(b, p, M.w, b.seg(24, 14), 0), hi = S0.hi(0), low = -S0.lo(0), tb = min(max(r * 0.16, 0.05), 0.14), out = M.out, D = (r + out) * 2.02, zs = min(0.3, 0.44 - (p.collar ? p.lipL : 0)) * l, zb = min(zs, (0.44 - p.broken * 0.5) * l); // supports stay clear of the collar and of a broken front
      if (p.pose === 'stand') {
        const n = p.count, q = b.fork(), step = l - M.joint + 0.002;
        for (let i = 0; i < n; i++) b.group([i ? q.sym(0.07) * r * p.messy : 0, l / 2 + i * step, i ? q.sym(0.07) * r * p.messy : 0], [0, -90 + (i ? q.sym(p.shape === 'round' ? 180 : 14) * p.messy : 0), 0], () => b.group([0, 0, 0], [-90, 0, 0], () => {
          pipe(b, b.fork(), p, M, { s: 1, last: i === n - 1, top: true, stand: true });
        }));
        return;
      }
      const round_ = !flatBase(p), beam = (x, y, len, h, front) => { for (const z of [front, -zs]) b.plank(len, tb * 1.4, h, { at: [x, y + h / 2, z], rot: [-90, 0, 0], wonk: 0.3 }); };
      const wedge = (X, y, wide, front) => { if (!p.chocks || !round_) return; const k = r * 0.3, x = X + (r + out) * Math.sqrt(1 - (1 - min(0.112 * r / low, 0.9)) ** 2); for (const s of [1, -1]) for (const z of [front, -zs]) b.group([s * x, y, z], [0, s > 0 ? 0 : 180, 0], () => b.extrude([[0, 0], [k * 1.5, 0], [k * 1.5, k * 0.15], [k * 0.75, k * 0.9], [k * 0.35, k * 0.4]], wide, { mat: 'wood', bev: 0.008 })); };
      const reach = r + out + (p.chocks && round_ ? r * 0.35 : 0), base = p.skids ? max(tb, (round_ ? out : 0) * 1.05) : 0, y0 = p.skids ? base + low : -S0.lo(out); // on beams the barrel rests and the collar hangs free
      if (p.pose === 'line') {
        const n = p.count, q = b.fork(), step = l - M.joint * (1 - 0.4 * p.messy) + 0.004 + r * 0.05 * p.messy;
        for (let i = 0; i < n; i++) b.group([n > 1 ? q.sym(0.05) * r * p.messy : 0, 0, (i - (n - 1) / 2) * step], n > 1 ? [0, q.sym(2.5) * p.messy, 0] : null, () => { b.group([0, y0, 0], null, () => pipe(b, b.fork(), p, M, { s: 1, last: i === n - 1, top: true })); const front = i === n - 1 ? zb : zs; if (p.skids) beam(0, 0, reach * 2, base, front); wedge(0, base, p.skids ? tb * 1.2 : l * 0.1, front); });
        return;
      }
      const n = p.rows, boards = n > 1 && (p.boards || needsBoards(p)), h = boards ? max(tb, out * 2.04) : 0, rise = boards ? hi + low + h : round_ ? 0.866 * D * (low + out) / (r + out) : S0.hi(out) + low + 0.002, hull = [];
      for (let y = 0; y < n; y++) {
        const k = n - y, Y = y0 + y * rise; if (y ? boards : p.skids) beam(0, y ? Y - low - h : 0, (y ? k * D + r : (k - 1) * D + reach * 2), y ? h : base, zb); if (!y || boards) wedge((k - 1) / 2 * D, y ? Y - low : base, y || p.skids ? tb * 1.2 : l * 0.1, zb);
        for (let i = 0; i < k; i++) { const back = (i + y) % 2 && n > 1, x = (i - (k - 1) / 2) * D; b.group([x, Y, b.fork(i * 7 + y).sym(0.06) * l * p.messy], back ? [0, 180, 0] : null, () => pipe(b, b.fork(), p, M, { s: back ? -1 : 1, last: true, top: y === n - 1 })); for (const v of S0.at(0.003)) hull.push([x + v[0], max(Y + v[1], 0.004)]); }
      }
      if (p.straps) { // tight round the whole pile: the convex outline of all barrels
        hull.sort((a, c) => a[0] - c[0] || a[1] - c[1]); const half = L => { const o = []; for (const v of L) { while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (v[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (v[0] - o[o.length - 2][0]) <= 1e-9) o.pop(); o.push(v); } o.pop(); return o; }, C = half(hull).concat(half(hull.slice().reverse()));
        for (let i = 0; i < p.straps; i++) { const z = lerp(-zs, zb, p.straps > 1 ? 0.2 + 0.6 * i / (p.straps - 1) : 0.5); b.sweep(C.map(v => [v[0], v[1], z]), 0.045, 4, { closed: true, wide: 0.13, up: [0, 0, 1], mat: 'strap' }); }
      }
    }
  });
}

prop({
  id: 'hydrant', name: 'Fire hydrant', cat: 'Industrial', style: { wonk: 0, taper: -0.03 },
  params: [R('h', 'Height', 0.5, 1.2, 0.05, 0.85, 'm'), R('r', 'Radius', 0.09, 0.25, 0.01, 0.14, 'm'), R('sides', 'Body sides', 6, 20, 1, 12), R('outlets', 'Outlets', 1, 4, 1, 3), T('chain', 'Cap chains', true)],
  colors: { body: ['Body', '#d6402f', 0.45, 0.1], trim: ['Caps', '#f1c232', 0.45, 0.2], metal: ['Bolts', '#8a8f94', 0.4, 0.8] },
  make(b, p) {
    const { h, r } = p, n = p.sides, y = k => h * k, sm = n < 9 ? 25 : 55;
    b.cyl(r * 1.55, y(0.06), n, { at: [0, y(0.03), 0], mat: 'body', smooth: sm }); b.cyl(r * 1.4, y(0.05), n, { at: [0, y(0.14), 0], mat: 'body', smooth: sm });
    b.cyl(r * 1.08, y(0.1), n, { at: [0, y(0.09), 0], mat: 'body', bev: 0, smooth: sm });
    b.cyl(r, y(0.52), n, { at: [0, y(0.4), 0], r2: r * 0.94, mat: 'body', bev: 0, smooth: sm });
    b.cyl(r * 1.32, y(0.045), n, { at: [0, y(0.67), 0], mat: 'body', smooth: sm }); b.cyl(r * 1.24, y(0.04), n, { at: [0, y(0.715), 0], mat: 'trim', smooth: sm });
    const m = [2, 4, 5][b.detail], D = []; for (let i = 0; i <= m; i++) { const a = PI / 2 * i / m; D.push([r * 1.08 * cos(a) + (i === m ? r * 0.02 : 0), y(0.73) + sin(a) * y(0.15)]); } b.lathe(D, n, { mat: 'trim', caps: 'top', smooth: 60 });
    b.cyl(r * 0.42, y(0.04), b.seg(8, 6), { at: [0, y(0.885), 0], mat: 'body' }); b.cyl(r * 0.24, y(0.09), 5, { at: [0, y(0.945), 0], mat: 'trim', smooth: 20 });
    const B = b.detail ? 8 : 0; for (let i = 0; i < B; i++) { const a = PI * 2 * (i + 0.5) / B; b.stud(r * 0.12, [sin(a) * r * 1.22, y(0.165), cos(a) * r * 1.22], 'y', { tall: 1 }); b.stud(r * 0.1, [sin(a) * r * 1.13, y(0.735), cos(a) * r * 1.13], 'y', { tall: 1 }); }
    [0, 90, -90, 180].slice(0, p.outlets).forEach((a, i) => b.group([0, y(i ? 0.52 : 0.46), 0], [0, a, 0], () => {
      const k = i ? 0.78 : 1; b.cyl(r * 0.62 * k, r * 0.9, n, { at: [0, 0, r * 1.05], rot: [90, 0, 0], mat: 'body', bev: 0, smooth: sm }); b.cyl(r * 0.78 * k, r * 0.28, 8, { at: [0, 0, r * 1.5], rot: [90, 0, 0], mat: 'trim', bev: r * 0.05, smooth: 30 }); b.cyl(r * 0.24 * k, r * 0.26, 5, { at: [0, 0, r * 1.74], rot: [90, 0, 0], mat: 'trim', bev: r * 0.03, smooth: 20 });
      if (p.chain && b.detail) { const C = []; for (let j = 0; j <= 7; j++) { const t = j / 7; C.push([r * 0.05 + sin(t * PI) * 0.01, lerp(-r * 0.76 * k, -r * 1.35, t) - sin(t * PI) * r * 0.55, lerp(r * 1.5, r * 0.98, t)]); } b.sweep(C, r * 0.055, 4, { mat: 'metal' }); }
    }));
  }
});

prop({
  id: 'cinder', name: 'Cinder blocks', cat: 'Industrial', style: { wonk: 0.6, wear: 0.4 },
  params: [R('w', 'Width', 0.25, 0.8, 0.01, 0.4, 'm'), R('h', 'Height', 0.1, 0.4, 0.01, 0.2, 'm'), R('d', 'Depth', 0.1, 0.4, 0.01, 0.2, 'm'), R('holes', 'Holes', 1, 3, 1, 2), R('count', 'Blocks', 1, 12, 1, 5), R('messy', 'Messiness', 0, 1, 0.05, 0.35)],
  colors: { stone: ['Concrete', '#aeb0ab', 0.95], stoneDark: ['Pits', '#7a7c78', 1] },
  make(b, p) {
    const { w, h, d } = p, t = min(w, d) * 0.17, n = p.holes, one = () => {
      const q = b.fork(), cw = (w - t * (n + 1)) / n, tint = q.sym(1), V = [], F = [], bv = max(1e-3, b.bev(0.008)), H = h / 2;
      const rect = (x0, z0, x1, z1, y) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]].map(v => (V.push(v), V.length - 1));
      const X = w / 2, Z = d / 2, a = rect(-X + bv, -Z + bv, X - bv, Z - bv, -H), c = rect(-X, -Z, X, Z, -H + bv), e = rect(-X, -Z, X, Z, H - bv), g = rect(-X + bv, -Z + bv, X - bv, Z - bv, H);
      const link = (A, B, ed) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; F.push({ v: [A[j], A[i], B[i], B[j]], e: ed }); } };
      link(a, c, 1); link(c, e, 0); link(e, g, 1);
      const zi = Z - t, holesT = [], holesB = []; for (let i = 0; i < n; i++) { const x0 = -X + t + i * (cw + t); const T0 = rect(x0, -zi, x0 + cw, zi, H), B0 = rect(x0, -zi, x0 + cw, zi, -H); holesT.push(T0); holesB.push(B0); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; F.push({ v: [B0[k], B0[j], T0[j], T0[k]] }); } }
      const cap = (r, hs, up) => { // frame around the holes
        const add = v => F.push({ v: up ? v.slice().reverse() : v });
        add([r[0], r[1], ...[].concat(...hs.map(k => [k[0], k[1]])).reverse()]); add([r[2], r[3], ...[].concat(...hs.map(k => [k[3], k[2]]))]);
        add([r[3], r[0], hs[0][0], hs[0][3]]); const L = hs[hs.length - 1]; add([r[1], r[2], L[2], L[1]]); for (let i = 0; i < hs.length - 1; i++) add([hs[i][1], hs[i + 1][0], hs[i + 1][3], hs[i][2]]); };
      cap(g, holesT, true); cap(a, holesB, false);
      b.push(V, F, { mat: 'stone', tint, smooth: 60 });
      if (b.detail) for (let i = 0; i < 2 + b.detail; i++) { const s = q.range(0.008, 0.018), o = PS.circle(s, 5, q.next()); const f = q.int(0, 1); b.decal(o.map(v => [v[0] * 1.3, v[1]]), { at: [q.sym(X * 0.8), q.sym(H * 0.7), (f ? 1 : -1) * (Z + 0.0015)], rot: [0, f ? 0 : 180, 0], mat: 'stoneDark' }); }
    };
    const q = b.fork(9), m = p.messy; let i = 0, y = 0, row = p.count < 3 ? p.count : Math.ceil((Math.sqrt(8 * p.count + 1) - 1) / 2);
    while (i < p.count) { const k = min(row, p.count - i); for (let j = 0; j < k; j++, i++) b.group([(j - (k - 1) / 2) * (w + 0.012) + q.sym(0.02) * m, y * h + h / 2, q.sym(0.08) * m], [0, q.sym(22) * m, 0], one); y++; row = max(1, row - 1); }
  }
});
})();
