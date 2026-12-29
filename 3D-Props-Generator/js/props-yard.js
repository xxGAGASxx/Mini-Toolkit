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

prop({
  id: 'pipe', name: 'Concrete pipe', cat: 'Industrial', style: { wonk: 0.3 },
  params: [R('r', 'Radius', 0.25, 1.4, 0.05, 0.6, 'm'), R('l', 'Length', 0.6, 4, 0.1, 1.8, 'm'), R('wall', 'Wall', 0.06, 0.3, 0.01, 0.15), R('rows', 'Pile rows', 1, 3, 1, 1), T('collar', 'Collar', true), T('chocks', 'Wedges', true), R('chips', 'Chips', 0, 8, 1, 3)],
  colors: { stone: ['Concrete', '#b5b0a4', 0.95], stoneDark: ['Chips and cracks', '#7d776c', 1], wood: ['Wedges', '#c08a50', 0.9] },
  make(b, p) {
    const { r, l } = p, ri = r * (1 - p.wall), seg = b.seg(20, 10), c = p.collar ? 1.1 : 1, one = () => {
      const q = b.fork(), k = p.collar ? l * 0.13 : 0, e = b.bev(r * 0.03);
      let P = [[r, -l / 2], [r, l / 2 - k, 0]]; if (k) P.push([r * c, l / 2 - k * 0.85], [r * c, l / 2]); else P[1] = [r, l / 2]; P.push([ri, l / 2], [ri, -l / 2]);
      if (e > 1e-4) P = chamfer(P, e, true);
      b.lathe(P, seg, { closed: true, rot: [90, 0, q.range(0, 360)], mat: 'stone', smooth: 50, rFn: (t, y, R) => R * (1 + PS.noise(sin(t) * 2 + 9, y * 2, cos(t) * 2, b.seed) * 0.012 * b.wear * 2) });
      for (let i = 0; i < p.chips; i++) { const a = q.range(0, 360), z = q.sym(l * 0.38), s = r * q.range(0.06, 0.13), o = Array.from({ length: 6 }, (_, j) => { const t = PI * 2 * j / 6; return [cos(t) * s * q.range(0.6, 1.3), sin(t) * s * q.range(0.5, 0.9)]; }); const u = a * PI / 180; b.group([sin(u) * (r + 0.004) * (1 - s * s / r / r * 0.2), cos(u) * (r + 0.004), z], [-90, 0, -a], () => b.decal(o, { mat: 'stoneDark' })); }
      if (b.detail) for (const s of [1, -1]) { const a = q.range(0, 360), L = (r - ri) * 0.9; b.group([0, 0, s * (l / 2 + 0.002)], [0, s < 0 ? 180 : 0, a], () => b.crack([[(ri + r) / 2 - L / 2, 0], [(ri + r) / 2, -0.012], [(ri + r) / 2 + L / 2, -0.004], [(ri + r) / 2 + 0.01, 0.01]], { mat: 'stoneDark' })); }
    };
    const n = p.rows, D = r * c * 2.02; for (let y = 0; y < n; y++) for (let i = 0; i < n - y; i++) b.group([(i - (n - y - 1) / 2) * D, r * c + y * D * 0.866, b.fork(i * 7 + y).sym(0.06) * l * b.wonk], (i + y) % 2 && n > 1 ? [0, 180, 0] : null, one);
    if (p.chocks) for (const s of [1, -1]) for (const z of [0.3, -0.3]) { const X = (n - 1) / 2 * D + r * c * 0.46, k = r * 0.3; b.group([s * X, 0, z * l], [0, s > 0 ? 0 : 180, 0], () => b.extrude([[0, 0], [k * 1.5, 0], [k * 1.5, k * 0.15], [k * 0.75, k * 0.9], [k * 0.35, k * 0.4]].map(v => v), l * 0.1, { mat: 'wood', bev: 0.008 })); }
  }
});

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
