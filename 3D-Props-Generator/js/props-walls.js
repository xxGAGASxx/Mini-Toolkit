/* Walls: stone, house, concrete, sci-fi and scrap walls, iron, chain-link and woven fences,
 * guardrail, metal railing, gate, pillars, steel column. Straight pieces end exactly at their length, so copies line up side by side. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp } = PS;
const { min, max, sin, cos, PI, round, abs, hypot, sqrt } = Math;
const when = (r, f) => Object.assign(r, { when: f });

/* Square pillar with a base and a cap. s is the width. Colors: body, cap (and ball). */
const pillar = (b, s, h, o) => {
  const q = b.fork(), ch = s * 0.16, m = o.mat || 'pillar', c = o.cap || 'cap', top = o.top || 'pyramid';
  if (o.style === 'wood') { b.plank(h, s, s, { at: [0, h / 2, 0], rot: [0, 0, 90], mat: m, both: true, bev: s * 0.1 }); }
  else {
    const n = max(2, round(h / (o.style === 'brick' ? s * 0.32 : s * 0.62))), H = h / n; b.box(s * 0.9, h - 0.01, s * 0.9, { at: [0, h / 2, 0], mat: 'mortar', bev: 0 });
    for (let i = 0; i < n; i++) {
      const y = H * (i + 0.5);
      if (o.style === 'brick') for (const k of [-1, 1]) { const f = b.fork(), a = i % 2 ? 90 : 0; b.box(s, H - 0.012, s / 2 - 0.006, { at: i % 2 ? [k * s / 4, y, 0] : [0, y, k * s / 4], rot: [0, a + f.sym(0.6) * b.wonk, 0], mat: m, tint: f.sym(1), bev: 0.009 }); }
      else { const f = b.fork(), k = 1 + f.sym(0.035) * b.wonk; b.box(s * k, H - 0.012, s * k, { at: [0, y, 0], rot: [0, f.sym(1.6) * b.wonk, 0], mat: m, tint: f.sym(1), bev: s * 0.05 }); }
    }
  }
  if (o.base !== false) b.box(s * 1.18, s * 0.3, s * 1.18, { at: [0, s * 0.15, 0], mat: c, bev: s * 0.05, tint: q.sym(0.5) });
  b.box(s * 1.22, ch, s * 1.22, { at: [0, h + ch / 2, 0], mat: c, bev: s * 0.045 });
  if (top === 'pyramid') b.box(s * 1.04, s * 0.26, s * 1.04, { at: [0, h + ch + s * 0.12, 0], mat: c, top: [0.18, 0.18], bev: s * 0.03 });
  if (top === 'ball') { const k = [5, 7, 11][b.detail], r = s * 0.36, P = []; for (let i = 0; i <= k; i++) { const a = lerp(-1.2, PI / 2, i / k); P.push([i === k ? 0 : cos(a) * r, h + ch + r * 0.92 + sin(a) * r]); } b.lathe(P, b.seg(14, 8), { mat: c, caps: false, smooth: 80 }); }
};
/* Barbed wire along x: 'strands' on brackets or one 'coil'. */
const wire = (b, kind, l, y, posts) => {
  if (kind === 'strands') {
    for (const x of posts) b.box(0.03, 0.34, 0.03, { at: [x, y + 0.13, 0.06], rot: [28, 0, 0], mat: 'metal', bev: 0.005 });
    for (let i = 0; i < 3; i++) { const Y = y + 0.05 + i * 0.105, Z = 0.022 + i * 0.056; b.sweep([[-l / 2, Y, Z], [l / 2, Y, Z]], 0.0055, 3, { mat: 'wire' }); const n = round(l / (b.detail ? 0.17 : 0.34)); for (let k = 0; k < n; k++) b.box(0.006, 0.05, 0.006, { at: [-l / 2 + l * (k + 0.5) / n, Y, Z], rot: [k * 50, 0, 40], mat: 'wire', bev: 0 }); }
  }
  if (kind === 'coil') {
    const n = max(2, round(l / 0.22)), k = [6, 8, 12][b.detail], r = 0.17, A = []; for (let i = 0; i <= n * k; i++) { const t = i / k * PI * 2; A.push([-l / 2 + 0.01 + (l - 0.02) * i / (n * k), y + r * 0.92 + sin(t) * r, cos(t) * r]); } b.sweep(A, 0.007, 3, { mat: 'wire' });
    if (b.detail) for (let i = 2; i < A.length; i += b.detail === 2 ? 2 : 4) b.box(0.05, 0.022, 0.003, { at: A[i], rot: [i / k * 360, 0, 0], mat: 'wire', bev: 0 });
  }
};

PS.pillar = pillar;
/* Folded leaf that grows along +y with its face toward +z. The back has points of its own, because importers drop faces that share them. */
const leaf = (b, s, o) => {
  const side = z => [[0, 0, z], [s * 0.45, s * 0.5, s * 0.16 + z], [0, s * 1.25, z], [-s * 0.45, s * 0.5, s * 0.16 + z]];
  b.push(side(0).concat(side(-0.003)), [{ v: [0, 1, 2] }, { v: [0, 2, 3] }, { v: [6, 5, 4] }, { v: [7, 6, 4] }], o);
};
PS.leaf = leaf;

prop({
  id: 'stonewall', name: 'Stone wall', cat: 'Walls', style: { wonk: 0.6, tint: 0.8, grad: 0.5, edge: 0.4 },
  params: [R('l', 'Length', 0.6, 10, 0.1, 2.4, 'm'), R('h', 'Height', 0.4, 3, 0.1, 1.2, 'm'), R('d', 'Thickness', 0.2, 0.8, 0.02, 0.36, 'm'), ...PS.PLAN, R('stone', 'Stone size', 0.6, 2, 0.1, 1.1), R('broken', 'Broken top', 0, 1, 0.05, 0.25), T('cap', 'Flat cap stones', false), T('moss', 'Moss', true)],
  colors: { stone: ['Stones', '#9a9c98', 0.95], stone2: ['Second stone', '#85827b', 0.95], mortar: ['Gaps', '#5d5a54', 1], cap: ['Cap stones', '#b1aea5', 0.95], moss: ['Moss', '#7fa443', 0.95] },
  make(b, p) {
    const { l, h, d } = p, s = p.stone, rows = max(2, round(h / (0.26 * s))), H = h / rows, arm = K => {
      const q = b.fork(10 + K), sd = b.seed + K * 31, k = b.wonk, yb = (r, x) => r === 0 ? 0 : H * r + (r === rows && p.cap ? 0 : PS.noise(x * 1.9 / s, r * 3.1, K, sd) * H * 0.34 * (0.4 + k));
      const lim = x => p.cap ? rows : max(1, rows * (1 - p.broken * (0.5 + 0.5 * PS.noise(x * 1.1 + 5, 0, K * 9, sd + 3)))), tops = [];
      for (let r = 0; r < rows; r++) {
        const cuts = [[-l / 2, -l / 2]]; let x = -l / 2 + 0.36 * s * (r % 2 ? 0.55 : 1) * q.range(0.8, 1.2); while (x < l / 2 - 0.16 * s) { cuts.push([x + q.sym(0.035) * s * k, x + q.sym(0.035) * s * k]); x += 0.36 * s * q.range(0.7, 1.4); } cuts.push([l / 2, l / 2]);
        const on = cuts.slice(1).map((c, i) => r + 0.6 < lim((c[0] + cuts[i][0]) / 2));
        for (let i = 0; i < on.length; i++) {
          if (!on[i]) continue; const [b0, t0] = cuts[i], [b1, t1] = cuts[i + 1], f = b.fork(), xm = (b0 + b1) / 2; let O = [[b0, yb(r, b0)], [xm, yb(r, xm)], [b1, yb(r, b1)], [t1, yb(r + 1, t1)], [xm, yb(r + 1, xm)], [t0, yb(r + 1, t0)]]; if (r === 0) O.splice(1, 1);
          if (b.detail) { const c = 0.045 * s, Q = []; O.forEach((v, j) => { if (abs(v[0] - xm) < 1e-9) { Q.push(v); return; } const a = O[(j + O.length - 1) % O.length], e = O[(j + 1) % O.length]; for (const g of [a, e]) { const L = hypot(g[0] - v[0], g[1] - v[1]); Q.push([v[0] + (g[0] - v[0]) * c / L, v[1] + (g[1] - v[1]) * c / L]); } }); O = Q; }
          b.extrude(PS.inset(O, 0.008 * s), d * (1 + f.sym(0.1) * k), { at: [0, 0, f.sym(0.015) * k], mat: f.chance(0.35) ? 'stone2' : 'stone', tint: f.sym(1), bev: 0.024 * s, smooth: 55 });
          const e0 = i === 0 || !on[i - 1] ? 0.03 : 0, e1 = i === on.length - 1 || !on[i + 1] ? 0.03 : 0; const m0 = max(0.01, H * (r - 0.35)), m1 = H * (r + 0.55); b.box(b1 - b0 - e0 - e1, m1 - m0, d * 0.78, { at: [(b0 + e0 + b1 - e1) / 2, (m0 + m1) / 2, 0], mat: 'mortar', bev: 0 });
          if (r + 1.6 >= lim(xm)) tops.push([xm, yb(r + 1, xm), b1 - b0]);
        }
      }
      if (p.cap) { const c = max(1, round(l / (0.55 * s))); for (let i = 0; i < c; i++) { const f = b.fork(); b.box(l / c - 0.012, 0.09, d + 0.1, { at: [-l / 2 + l / c * (i + 0.5), h + 0.04, 0], rot: [0, f.sym(1.4) * k, 0], mat: 'cap', tint: f.sym(1), bev: 0.018 }); } }
      if (p.moss) for (const [x, y, w] of tops) if (q.chance(0.45)) b.pillow(w * q.range(0.6, 0.95), 0.07, d * q.range(0.6, 0.9), 2 + b.detail, { at: [x, (p.cap ? h + 0.09 : y) + 0.005, q.sym(d * 0.1)], round: 0.5, mat: 'moss', tint: q.sym(1), fn: v => { v[1] += PS.noise(v[0] * 11, v[2] * 11, x, 5) * 0.012; } });
    };
    PS.run(b, p, l, d * 0.62, arm, () => pillar(b, d * 1.24, h * 1.06, { mat: 'stone', top: 'flat' }));
  }
});

prop({
  id: 'house', name: 'House wall', cat: 'Walls', style: { wonk: 0.5, wear: 0.4, grad: 0.4 },
  params: [R('l', 'Length', 1.6, 6, 0.1, 3, 'm'), R('h', 'Height', 2, 4, 0.1, 2.7, 'm'), R('d', 'Thickness', 0.12, 0.5, 0.02, 0.22, 'm'), S('hole', 'Opening', { window: 'Window', door: 'Door', arch: 'Empty doorway', none: 'None' }, 'window'), R('ow', 'Opening width', 0.5, 2, 0.05, 1, 'm'), R('open', 'Door open', 0, 120, 5, 0, '°'), S('timber', 'Timber frame', { none: 'None', frame: 'Frame', brace: 'Frame and braces' }, 'brace'), R('damage', 'Bare brick', 0, 1, 0.05, 0.4), T('base', 'Stone base', true)],
  colors: { plaster: ['Plaster', '#efe0c0', 0.95], timber: ['Timber', '#80502d', 0.9], woodDark: ['Grain', '#4b2d17', 0.95], brick: ['Bricks', '#b9573f', 0.9], mortar: ['Mortar', '#a89a86', 1], stone: ['Stone base', '#99968f', 0.95], door: ['Door and window', '#3f7f86', 0.7], glass: ['Glass', '#a9dbe6', 0.12, 0.1], metal: ['Metal', '#5e656d', 0.45, 0.8] },
  make(b, p) {
    const { l, h, d } = p, has = p.hole !== 'none', win = p.hole === 'window', ow = min(p.ow, l - 0.7), y0 = win ? h * 0.36 : 0, y1 = win ? h * 0.76 : min(2.05, h - 0.35), X = l / 2, x0 = has ? ow / 2 : 0, q = b.fork(), z = d / 2;
    const in0 = p.timber === 'none' ? 0 : 0.02, solid = (a, c, e, f) => { a = max(a, -X + in0); c = min(c, X - in0); f = min(f, h - 0.02); b.box(c - a, f - e, d, { at: [(a + c) / 2, (e + f) / 2, 0], mat: 'plaster', bev: 0 }); };
    if (!has) solid(-X, X, 0, h); else { solid(-X, -x0, 0, h); solid(x0, X, 0, h); solid(-x0, x0, y1, h); if (win) solid(-x0, x0, 0, y0); }
    const bw = 0.13, bd = d + 0.07, beam = (len, x, y, a, o) => b.plank(len, bw, bd, Object.assign({ at: [x, y, 0], rot: [0, 0, a], mat: 'timber', both: true, wonk: 0.25, bev: 0.014 }, o));
    const sb = p.base ? 0.26 : 0; if (p.base) { const run = (a, c) => { const n = max(1, round((c - a) / 0.42)), w = (c - a) / n; for (let i = 0; i < n; i++) { const f = b.fork(); b.box(w - 0.01, sb * (1 + f.sym(0.05) * b.wonk), d + 0.12, { at: [a + w * (i + 0.5), sb / 2, 0], mat: 'stone', tint: f.sym(1), bev: 0.024 }); } }; if (has && !win) { run(-X, -x0 - 0.07); run(x0 + 0.07, X); } else run(-X, X); }
    if (p.timber !== 'none') {
      beam(l, 0, h - bw / 2, 0); if (has && !win) { for (const s of [-1, 1]) beam(X - x0 - 0.07, s * (X + x0 + 0.07) / 2, sb + bw / 2, 0); } else beam(l, 0, sb + bw / 2, 0);
      for (const s of [-1, 1]) { const vh = h - sb - bw * 2 + 0.02, vy = (h + sb) / 2; beam(vh, s * (X - bw / 2), vy, 90, { grain: true }); if (has) beam(vh, s * (x0 + 0.07 + bw / 2), vy, 90); const a = has ? x0 + 0.07 + bw : bw / 2, W = X - bw - a; if (!has) { if (s > 0) beam(vh, 0, vy, 90); } if (p.timber === 'brace' && W > 0.3) { const g = Math.atan2(vh, W); beam(hypot(W, vh) - bw * 0.9, s * (a + W / 2), vy, s * g * 180 / PI, { chips: false, wonk: 0 }); } }
      if (win) { beam(ow + 0.1, 0, y1 + 0.16, 0); }
    } else b.box(l, 0.1, d + 0.09, { at: [0, h - 0.045, 0], mat: 'timber', bev: 0.016 });
    if (has) { // frame round the opening
      const f = 0.07, fd = d + 0.1; for (const s of [-1, 1]) b.box(f, y1 - y0 + f, fd, { at: [s * (x0 + f / 2 - 0.004), (y0 + y1) / 2 + f / 2, 0], mat: 'door', bev: 0.012 }); b.box(ow + f * 2 + 0.06, f * 1.3, fd + 0.03, { at: [0, y1 + f * 0.6, 0], mat: 'door', bev: 0.014 });
      if (win) { b.box(ow + 0.26, 0.07, fd + 0.12, { at: [0, y0 - 0.02, 0], mat: 'door', bev: 0.016 }); b.box(ow, y1 - y0, 0.014, { at: [0, (y0 + y1) / 2, 0], mat: 'glass', bev: 0 }); const c = max(1, round(ow / 0.5)); for (let i = 1; i < c || i === 1; i++) b.box(0.04, y1 - y0, 0.05, { at: [-x0 + ow * i / max(2, c), (y0 + y1) / 2, 0], mat: 'door', bev: 0.008 }); b.box(ow, 0.04, 0.05, { at: [0, lerp(y0, y1, 0.56), 0], mat: 'door', bev: 0.008 }); }
      if (p.hole === 'door') b.moving('Door', [-x0 + 0.006, 0.012, z - 0.03], [0, -p.open, 0], () => {
        const W = ow - 0.012, H = y1 - 0.02, n = max(3, round(W / 0.19)); for (let i = 0; i < n; i++) b.plank(H, W / n * 0.97, 0.045, { at: [W / n * (i + 0.5), H / 2, 0], rot: [0, 0, 90], mat: 'door', both: true, grain: false, wonk: 0.3 });
        for (const y of [0.16, 0.84]) for (const s of [1, -1]) b.box(W * 0.94, 0.11, 0.03, { at: [W / 2, H * y, s * 0.032], mat: 'door', bev: 0.009, tint: -0.7 });
        for (const y of [0.16, 0.84]) { b.box(W * 0.5, 0.05, 0.014, { at: [W * 0.25, H * y, 0.053], mat: 'metal', bev: 0.004 }); for (const x of [0.1, 0.4]) b.stud(0.013, [W * x, H * y, 0.06], 'z'); }
        for (const s of [1, -1]) { b.box(0.06, 0.2, 0.014, { at: [W - 0.09, H * 0.48, s * 0.028], mat: 'metal', bev: 0.005 }); b.cyl(0.028, 0.05, b.seg(10, 6), { at: [W - 0.09, H * 0.5, s * 0.06], rot: [90, 0, 0], mat: 'metal' }); }
      });
    }
    const n = round(p.damage * 5); for (let i = 0; i < n; i++) { // plaster fallen off, bricks showing
      const s = i % 2 ? 180 : 0, side = (i >> 1) % 2 ? -1 : 1, a = has ? x0 + 0.1 : 0, W = X - a, r = min(0.34, W * 0.36) * q.range(0.75, 1.1), cx = side * (a + W / 2 + q.sym(W * 0.12)), cy = lerp(sb + r + 0.12, h - r - 0.2, q.next()), e = Array.from({ length: 9 }, () => q.range(0.78, 1.15)), O = e.map((g, j) => [cos(PI * 2 * j / 9) * r * g * 1.15, sin(PI * 2 * j / 9) * r * g * 0.85]);
      b.group([cx, cy, 0], [0, s, 0], () => { b.decal(O, { at: [0, 0, z + 0.0016], mat: 'mortar' }); const bl = 0.2, bh = 0.075; for (let u = -5; u <= 5; u++) for (let v = -4; v <= 4; v++) { const x = (u + (v & 1 ? 0.5 : 0)) * bl, y = v * bh; if ((abs(x) + bl * 0.4) ** 2 / r ** 2 + (abs(y) + bh * 0.35) ** 2 / (r * 0.76) ** 2 > 1) continue; const f = b.fork(); b.box(bl - 0.016, bh - 0.014, 0.034, { at: [x, y, z + f.next() * 0.004], mat: 'brick', tint: f.sym(1), bev: 0.007, back: false }); } });
    }
  }
});

prop({
  id: 'concretewall', name: 'Concrete wall', cat: 'Walls', style: { wonk: 0.3, wear: 0.4, edge: 0.4 },
  params: [R('l', 'Length', 1, 10, 0.2, 3, 'm'), R('h', 'Height', 1.2, 4, 0.1, 2.4, 'm'), R('d', 'Thickness', 0.1, 0.4, 0.02, 0.18, 'm'), ...PS.PLAN, R('panel', 'Panel width', 0.6, 2, 0.1, 1, 'm'), R('broken', 'Broken panels', 0, 1, 0.05, 0.35), S('wire', 'Barbed wire', { none: 'None', strands: 'Strands', coil: 'Coil' }, 'coil'), T('foot', 'Wide foot', true), S('mark', 'Paint', { none: 'None', number: 'Numbers', stripes: 'Stripes' }, 'number')],
  colors: { stone: ['Concrete', '#bab7ae', 0.95], stoneDark: ['Cracks and joints', '#77736a', 1], foot: ['Foot', '#a39f95', 0.95], rebar: ['Rebar', '#8a4f36', 0.6, 0.6], metal: ['Brackets', '#6d747b', 0.45, 0.7], wire: ['Wire', '#aab1b7', 0.4, 0.8], paint: ['Paint', '#d9583a', 0.75] },
  make(b, p) {
    const { l, h, d } = p, n = max(1, round(l / p.panel)), w = l / n, arm = K => {
      const q = b.fork(20 + K), good = [];
      for (let i = 0; i < n; i++) b.group([-l / 2 + w * (i + 0.5), 0, 0], null, () => {
        const f = b.fork(), W = w / 2 - 0.006, bad = q.chance(p.broken * 0.9), s = f.chance(0.5) ? 1 : -1, cw = w * f.range(0.35, 0.8), ch = h * f.range(0.12, 0.34); let O;
        if (bad) { const J = [[W, h - ch]], m = 4; for (let j = 1; j < m; j++) { const t = j / m; J.push([W - cw * t + f.sym(0.05) * w, h - ch * (1 - t) + f.sym(0.045) * h * 0.6]); } J.push([W - cw, h]); O = [[-W, 0], [W, 0], ...J, [-W, h]]; if (cw > 2 * W - 0.05) O = [[-W, 0], [W, 0], ...J.slice(0, -1), [-W, h - 0.03]]; if (s < 0) O = O.map(v => [-v[0], v[1]]).reverse(); } else { O = [[-W, 0], [W, 0], [W, h], [-W, h]]; good.push(-l / 2 + w * (i + 0.5)); }
        b.extrude(O, d, { mat: 'stone', tint: f.sym(1), bev: 0.016, smooth: 40 });
        if (bad) for (let j = 0; j < 3; j++) { const t = (j + 0.6) / 3.2, x = s * (W - cw * t * 0.95), y = h - ch * (1 - t) - 0.06, L = ch * f.range(0.5, 1.05) + 0.08, a = f.sym(0.12), c = f.sym(0.1); b.sweep([[x, y, 0], [x + a * 0.2, y + L * 0.5, c * 0.3], [x + a, y + L, c]], 0.011, b.detail ? 5 : 4, { mat: 'rebar' }); }
        for (const g of [0, 180]) b.group([0, 0, 0], [0, g, 0], () => {
          const z = d / 2 + 0.0016; for (const y of [0.36, 0.68]) if (!bad || y < 0.5) b.decal([[-W + 0.03, -0.006], [W - 0.03, -0.006], [W - 0.03, 0.006], [-W + 0.03, 0.006]], { at: [0, h * y, z], mat: 'stoneDark' });
          if (b.detail) for (const x of [-0.6, 0.6]) for (const y of [0.24, 0.55]) b.decal(PS.circle(0.02, 6 + b.detail * 2), { at: [x * W, h * y, z], mat: 'stoneDark' });
          if (b.detail) for (let j = 0; j < round(b.wear * 4); j++) { const L = f.range(0.15, 0.4), c = 0.008; b.crack([[0, -L / 2], [c * 2, -L * 0.1], [c * 0.6, L * 0.12], [0, L / 2], [-c, L * 0.1], [c * 0.6, -L * 0.08]], { at: [f.sym(W * 0.8), f.range(0.18, 0.55) * h, z + 0.0008], rot: [0, 0, f.sym(35)], mat: 'stoneDark' }); }
          if (p.mark === 'number' && !(i % 2)) b.digits(String((b.seed + i + K * 7) % 90 + 10), min(0.34, w * 0.4), { at: [0, h * 0.52, z + 0.0014], mat: 'paint' }); if (p.mark === 'stripes') PS.stripes(b, w - 0.03, 0.2, max(2, round(w * 3)), { at: [0, h * 0.2 + (p.foot ? 0.1 : 0), z + 0.0014], mat: 'paint' });
        });
        if (p.foot) b.box(w - 0.012, 0.26, d + 0.5, { at: [0, 0.13, 0], mat: 'foot', top: [1, 0.42], bev: 0.018, tint: f.sym(1) });
      });
      if (p.wire !== 'none') { let a = 0; const sorted = good.slice(); while (a < sorted.length) { let e = a; while (e + 1 < sorted.length && sorted[e + 1] - sorted[e] < w * 1.1) e++; const L = sorted[e] - sorted[a] + w, c = (sorted[a] + sorted[e]) / 2, k = max(1, round(L / 1.2)); b.group([c, h, 0], null, () => wire(b, p.wire, L, 0, Array.from({ length: k + 1 }, (_, i) => -L / 2 + 0.03 + (L - 0.06) * i / k))); a = e + 1; } }
    };
    PS.run(b, p, l, d * 0.8, arm, () => b.box(d * 1.6, h + 0.06, d * 1.6, { at: [0, h / 2 + 0.03, 0], mat: 'stone', bev: 0.02 }));
  }
});

prop({
  id: 'scifiwall', name: 'Sci-fi wall', cat: 'Walls', style: { wonk: 0, wear: 0, edge: 0.4, grad: 0.35, tint: 0.4 },
  params: [R('l', 'Length', 1, 10, 0.2, 3, 'm'), R('h', 'Height', 1, 4, 0.1, 2.4, 'm'), R('d', 'Thickness', 0.16, 0.8, 0.02, 0.34, 'm'), ...PS.PLAN, R('n', 'Panels', 1, 6, 1, 3), R('strip', 'Light height', 0.2, 0.85, 0.01, 0.64), T('light', 'Light strip', true), T('vents', 'Vents', true), T('pipes', 'Pipes', true), T('hazard', 'Warning stripes', true)],
  colors: { shell: ['Panels', '#cfd6d8', 0.5, 0.1], frame: ['Frame', '#46525c', 0.55, 0.4], dark: ['Recesses', '#262d34', 0.8], accent: ['Accent plates', '#e8772e', 0.55], glow: ['Light', '#6fe8ff', 0.3, 0, 1.6], metal: ['Pipes and bolts', '#9aa4ab', 0.35, 0.8], stripe: ['Warning paint', '#f4b52d', 0.6] },
  make(b, p) {
    const { l, h, d } = p, n = p.n, w = l / n, fr = 0.15, core = d * 0.62, bh = 0.22, th = 0.18, arm = K => {
      b.box(l - 0.002, h - 0.04, core, { at: [0, h / 2, 0], mat: 'dark', bev: 0 });
      b.box(l, bh, d, { at: [0, bh / 2, 0], mat: 'frame', bev: 0.026 }); b.box(l, th, d, { at: [0, h - th / 2, 0], mat: 'frame', bev: 0.026 });
      for (let i = 0; i <= n; i++) { const e = i === 0 || i === n, W = e ? fr / 2 : fr; b.box(W, h - bh - th + 0.02, d * 0.92, { at: [-l / 2 + w * i + (i === 0 ? W / 2 : i === n ? -W / 2 : 0), h / 2 + (bh - th) / 2, 0], mat: 'frame', bev: 0.02 }); }
      const y0 = bh + 0.02, y1 = h - th - 0.02, ys = lerp(y0, y1, p.strip), g = 0.05, z = core / 2;
      for (const s of [0, 180]) b.group([0, 0, 0], [0, s, 0], () => {
        for (let i = 0; i < n; i++) b.group([-l / 2 + w * (i + 0.5), 0, 0], null, () => {
          const q = b.fork(), W = w - fr - 0.03, pd = (d - core) / 2 * 0.72, plate = (a, c, m) => { const H = c - a, k = min(0.09, H * 0.3, W * 0.2), x = W / 2, y = H / 2; b.extrude([[-x + k, -y], [x, -y], [x, y - k], [x - k, y], [-x, y], [-x, -y + k]], pd, { at: [0, (a + c) / 2, z + pd / 2], mat: m, bev: 0.016, back: false, tint: q.sym(1) }); };
          const kind = (i + K + (s ? 1 : 0)) % 3, low = ys - g - 0.02, up = ys + g + 0.02;
          if (p.vents && kind === 1 && low - y0 > 0.4) { const ym = y0 + (low - y0) * 0.45; plate(ym + 0.015, low, 'shell'); const c = 3 + b.detail * 2, H = ym - y0 - 0.02; for (let j = 0; j < c; j++) b.box(W, H / c * 0.55, 0.03, { at: [0, y0 + H * (j + 0.5) / c, z + 0.018], rot: [28, 0, 0], mat: 'metal', bev: 0.006 }); }
          else { plate(y0, low, 'shell'); if (kind === 0) { const aw = W * 0.46; b.box(aw, 0.12, 0.02, { at: [-W * 0.18, y0 + 0.16, z + pd + 0.004], mat: 'accent', bev: 0.006, back: false }); b.digits(String((b.seed + i) % 9 + 1).padStart(2, '0'), min(0.24, (low - y0) * 0.3), { at: [W * 0.28, low - min(0.24, (low - y0) * 0.3), z + pd + 0.0016], mat: 'accent' }); } }
          if (up < y1 - 0.08) plate(up, y1, kind === 2 ? 'accent' : 'shell');
          for (const x of [-1, 1]) b.stud(0.018, [x * (W / 2 - 0.05), y0 + 0.05 + (x < 0 ? 0.09 : 0), z + pd], 'z', { seg: 6 });
          if (p.light) b.box(W, g * 1.1, 0.03, { at: [0, ys, z + 0.012], mat: 'glow', bev: 0.01, back: false }); else b.box(W, g * 1.1, 0.03, { at: [0, ys, z + 0.012], mat: 'metal', bev: 0.01, back: false });
        });
        if (p.hazard) PS.stripes(b, l - 0.05, bh * 0.44, max(4, round(l * 4)), { at: [0, bh / 2, d / 2 + 0.0016], mat: 'stripe' });
      });
      if (p.pipes) for (let i = 0; i < 2; i++) { const r = 0.045 - i * 0.014, Z = -d * 0.18 + i * 0.12, y = h + 0.075; b.cyl(r, l, b.seg(10, 6), { at: [0, y, Z], rot: [0, 0, 90], mat: 'metal', bev: 0 }); for (let k = 0; k < n; k++) { const x = -l / 2 + w * (k + 0.5); b.box(0.06, 0.09 + r, r * 2.6, { at: [x, h + 0.045, Z], mat: 'frame', bev: 0.01 }); } }
    };
    PS.run(b, p, l, d * 0.62, arm, () => { const s = d * 1.24; b.box(s, h + 0.1, s, { at: [0, h / 2 + 0.05, 0], mat: 'frame', bev: 0.035 }); if (p.light) b.box(s * 1.03, 0.07, s * 1.03, { at: [0, lerp(bh, h - th, p.strip), 0], mat: 'glow', bev: 0.012 }); });
  }
});

prop({
  id: 'scrap', name: 'Scrap metal fence', cat: 'Walls', style: { wonk: 0.7, wear: 0.5, tint: 0.7 },
  params: [R('l', 'Length', 0.8, 10, 0.1, 2.8, 'm'), R('h', 'Height', 0.8, 3.2, 0.1, 1.9, 'm'), ...PS.PLAN, R('sheet', 'Sheet width', 0.4, 1.4, 0.05, 0.75, 'm'), R('ribs', 'Corrugation', 0.5, 2, 0.1, 1), R('uneven', 'Uneven height', 0, 1, 0.05, 0.5), R('patches', 'Patches', 0, 6, 1, 3), S('wire', 'Barbed wire', { none: 'None', strands: 'Strands', coil: 'Coil' }, 'none')],
  colors: { sheet: ['Sheets', '#8f9ba1', 0.5, 0.5], sheet2: ['Rusty sheets', '#a8623c', 0.75, 0.3], sheet3: ['Painted sheets', '#4c8790', 0.6, 0.2], rust: ['Rust', '#7d4428', 0.9], frame: ['Posts and rails', '#8d6138', 0.9], woodDark: ['Grain', '#50311a', 0.95], metal: ['Screws', '#5c636a', 0.45, 0.8], wire: ['Wire', '#a4abb1', 0.4, 0.8] },
  make(b, p) {
    const { l, h } = p, arm = K => {
      const q = b.fork(30 + K), n = max(1, round(l / p.sheet)), w = l / n, posts = max(2, round(l / 1.4) + 1), hs = [];
      for (let i = 0; i < n; i++) {
        const f = b.fork(), H = h * (1 - f.next() * 0.28 * p.uneven), x = -l / 2 + w * (i + 0.5), z = (i % 2) * 0.03, m = f.chance(0.4) ? 'sheet' : f.chance(0.55) ? 'sheet2' : 'sheet3'; hs.push(H);
        b.group([x, H / 2 + 0.02, z + 0.02], [0, 0, f.sym(1.6) * b.wonk], () => {
          PS.corrugated(b, w * (i === 0 || i === n - 1 ? 1 : 1.05), H, max(3, round(w * 9 * p.ribs * [0.6, 1, 1.3][b.detail])), 0.032, { mat: m, both: true, tint: f.sym(1) });
          if (b.detail) for (const y of [-0.3, 0.3]) for (const u of [-0.36, 0, 0.36]) b.stud(0.013, [u * w, y * h * 0.9 - (H - h) / 2 * 0.5, 0.002], 'z');
          if (m !== 'sheet2') for (let k = 0; k < round(b.wear * 5); k++) { const s = f.range(0.05, 0.13), o = Array.from({ length: 7 }, (_, j) => { const t = PI * 2 * j / 7; return [cos(t) * s * f.range(0.6, 1.2), sin(t) * s * f.range(0.8, 1.7)]; }); const rb = max(3, round(w * 9 * p.ribs * [0.6, 1, 1.3][b.detail])), cell = w / rb, fit = min(1, cell * 0.24 / s); b.decal(o.map(v => [v[0] * fit, v[1]]), { at: [cell * (round(f.sym(rb / 2 - 1))) + (rb % 2 ? cell / 2 : 0), f.sym(H * 0.42), 0.0016], mat: 'rust' }); }
        });
      }
      for (let i = 0; i < p.patches; i++) { const f = b.fork(), s = f.range(0.16, 0.3); b.group([f.sym(l / 2 - s), f.range(0.25, 0.62) * h, 0.062], [0, 0, f.sym(18) * b.wonk], () => { const a = s * f.range(1, 1.5); b.box(a, s, 0.016, { mat: f.chance(0.5) ? 'sheet' : 'sheet2', bev: 0.005, tint: f.sym(1) }); for (const x of [-1, 1]) for (const y of [-1, 1]) b.stud(0.012, [x * (a / 2 - 0.03), y * (s / 2 - 0.03), 0.008], 'z'); }); }
      for (let i = 0; i < posts; i++) { const x = lerp(-l / 2 + 0.05, l / 2 - 0.05, i / (posts - 1)); b.plank(h * 0.98, 0.09, 0.09, { at: [x, h * 0.49, -0.115], rot: [0, 0, 90], mat: 'frame', both: true, bev: 0.012 }); } for (const y of [0.2, 0.68]) b.plank(l, 0.09, 0.05, { at: [0, h * y, -0.045], mat: 'frame', both: true, wonk: 0.3, chips: false });
      if (p.wire !== 'none') b.group([0, h, -0.115], null, () => wire(b, p.wire, l, 0, Array.from({ length: posts }, (_, i) => lerp(-l / 2 + 0.05, l / 2 - 0.05, i / (posts - 1)))));
    };
    PS.run(b, p, l, 0.13, arm, () => b.plank(h * 1.04, 0.24, 0.24, { at: [0, h * 0.52, 0], rot: [0, 0, 90], mat: 'frame', both: true, bev: 0.02 }));
  }
});

prop({
  id: 'ironfence', name: 'Iron fence', cat: 'Walls', style: { wonk: 0.15, wear: 0.2, grad: 0.35 },
  params: [R('l', 'Length', 0.8, 10, 0.1, 2.4, 'm'), R('h', 'Height', 0.6, 3, 0.1, 1.5, 'm'), ...PS.PLAN, R('gap', 'Bar spacing', 0.08, 0.3, 0.01, 0.15, 'm'), S('tip', 'Tips', { spear: 'Spears', ball: 'Balls', flat: 'Flat' }, 'spear'), S('posts', 'Posts', { iron: 'Iron', brick: 'Brick', stone: 'Stone' }, 'iron'), T('base', 'Low wall', true), T('rings', 'Rings', true), R('bent', 'Bent bars', 0, 1, 0.05, 0)],
  colors: { iron: ['Iron', '#3a4149', 0.45, 0.7], tip: ['Tips and rings', '#d0a042', 0.35, 0.8], pillar: ['Posts', '#ab5540', 0.9], cap: ['Caps and wall top', '#bab5a9', 0.95], mortar: ['Mortar', '#a59985', 1], wall: ['Low wall', '#a7a398', 0.95] },
  make(b, p) {
    const { l, h } = p, ir = p.posts === 'iron', ps = ir ? 0.08 : 0.26, bh = p.base ? 0.3 : 0.06, post = () => { if (ir) { b.box(ps, h, ps, { at: [0, h / 2, 0], mat: 'iron', bev: 0.012 }); b.box(ps * 1.4, 0.04, ps * 1.4, { at: [0, h + 0.012, 0], mat: 'iron', bev: 0.01 }); const k = [5, 6, 10][b.detail], P = []; for (let i = 0; i <= k; i++) { const a = lerp(-1.1, PI / 2, i / k); P.push([i === k ? 0 : cos(a) * 0.055, h + 0.08 + sin(a) * 0.055]); } b.lathe(P, b.seg(10, 7), { mat: 'tip', caps: false, smooth: 80 }); } else pillar(b, ps, h * 1.02, { style: p.posts, top: 'pyramid' }); };
    PS.run(b, p, l, ps / 2, K => {
      const ends = [[-1, 1], [-1], [1]][K], a0 = K === 2 ? -l / 2 : -l / 2 + ps, a1 = K === 1 ? l / 2 : l / 2 - ps, W = a1 - a0, cx = (a0 + a1) / 2; for (const s of ends) b.group([s * (l / 2 - ps / 2), 0, 0], null, post);
      b.group([cx, 0, 0], null, () => {
        if (p.base) { const n = max(1, round(W / 0.6)); for (let i = 0; i < n; i++) { const f = b.fork(); b.box(W / n - 0.006, bh - 0.06, 0.17, { at: [-W / 2 + W / n * (i + 0.5), (bh - 0.06) / 2, 0], mat: 'wall', bev: 0.014, tint: f.sym(1) }); } b.box(W, 0.07, 0.23, { at: [0, bh - 0.035, 0], mat: 'cap', bev: 0.016 }); }
        const lo = bh + 0.1, hi = h * 0.8, hi2 = hi - (p.rings ? min(0.17, p.gap) : 0), n = max(2, round(W / p.gap)), s = W / n, r = 0.0125, top = h * 0.97; for (const y of p.rings ? [lo, hi2, hi] : [lo, hi]) b.box(W, 0.032, 0.036, { at: [0, y, 0], mat: 'iron', bev: 0.006 });
        for (let i = 0; i < n; i++) {
          const x = -W / 2 + s * (i + 0.5), y0 = p.base ? bh : 0.03, f = b.fork(), sd = b.seg(6, 5), bad = f.chance(p.bent * 0.5) ? f.sym(0.07) : 0;
          if (bad) b.sweep([[x, y0, 0], [x, lo, 0], [x + bad * 0.7, lerp(lo, hi2, 0.35), bad * 0.8], [x + bad, lerp(lo, hi2, 0.6), bad], [x, hi2, 0], [x, top, 0]], r, sd, { mat: 'iron' }); else b.cyl(r, top - y0, sd, { at: [x, (y0 + top) / 2, 0], mat: 'iron', bev: 0 });
          if (p.tip === 'spear') { b.lathe([[r, top - 0.05], [r * 2, top - 0.035, 1], [r * 2, top - 0.02], [r, top - 0.005]], sd, { at: [x, 0, 0], mat: 'tip', caps: false, smooth: 30 }); b.lathe([[r, top - 0.008], [0.03, top + 0.035], [0, top + 0.13]], 4, { at: [x, 0, 0], scale: [1, 1, 0.6], mat: 'tip', caps: false, smooth: 20 }); } if (p.tip === 'ball') { const k = 5; b.lathe(Array.from({ length: k + 1 }, (_, j) => { const a = lerp(-1.1, PI / 2, j / k); return [j === k ? 0 : cos(a) * 0.028, top + 0.02 + sin(a) * 0.028]; }), sd + 1, { at: [x, 0, 0], mat: 'tip', caps: false, smooth: 80 }); }
          if (p.rings && i < n - 1) { const R0 = min(s / 2 - r, (hi - hi2) / 2 - 0.014); if (R0 > 0.02) b.ring(R0, 0.008, b.seg(10, 7), 4, { at: [x + s / 2, (hi + hi2) / 2, 0], rot: [90, 0, 0], mat: 'tip' }); }
        }
      });
    }, post);
  }
});

prop({
  id: 'chainlink', name: 'Chain-link fence', cat: 'Walls', style: { wonk: 0.2, wear: 0.2, grad: 0.3 },
  params: [R('l', 'Length', 1, 10, 0.1, 2.6, 'm'), R('h', 'Height', 0.8, 3.5, 0.1, 2, 'm'), ...PS.PLAN, R('mesh', 'Mesh size', 0.06, 0.3, 0.01, 0.13, 'm'), R('posts', 'Posts', 2, 6, 1, 2), S('wire', 'Barbed wire', { none: 'None', strands: 'Strands', coil: 'Coil' }, 'strands'), R('cut', 'Cut hole', 0, 1, 0.05, 0), S('sign', 'Sign', { none: 'None', warning: 'Warning', bolt: 'High voltage', flame: 'Flammable' }, 'warning')],
  colors: { metal: ['Posts and rails', '#8b959c', 0.4, 0.8], link: ['Mesh', '#b7c0c5', 0.4, 0.8], wire: ['Barbed wire', '#a0a8ae', 0.4, 0.8], foot: ['Footings', '#aaa79e', 0.95], sign: ['Sign', '#ffc52e', 0.6], ink: ['Symbol', '#26221f', 0.8] },
  make(b, p) {
    const { l, h } = p, pr = 0.032, y0 = 0.07, sg = b.seg(9, 6), post = () => { b.cyl(pr, h, sg, { at: [0, h / 2, 0], mat: 'metal', bev: 0 }); b.lathe([[pr * 1.25, h - 0.01], [pr * 1.25, h + 0.025, 1], [pr * 0.7, h + 0.05]], sg, { mat: 'metal', caps: 'top', smooth: 50 }); b.cyl(0.1, 0.08, b.seg(12, 7), { at: [0, 0.04, 0], r2: 0.085, mat: 'foot', bev: 0.012 }); };
    PS.run(b, p, l, 0.1, K => {
      const a0 = K === 2 ? -l / 2 - 0.1 : -l / 2 + 0.1, a1 = K === 1 ? l / 2 + 0.1 : l / 2 - 0.1, W = a1 - a0, H = h - y0 - 0.04, xs = Array.from({ length: p.posts }, (_, i) => lerp(a0, a1, i / (p.posts - 1))); xs.forEach((x, i) => { if (i !== (K === 2 ? 0 : K === 1 ? xs.length - 1 : -1)) b.group([x, 0, 0], null, post); });
      b.group([(a0 + a1) / 2, 0, 0], null, () => {
        for (const y of [y0 + 0.01, h - 0.04]) b.cyl(0.02, W, sg, { at: [0, y, 0], rot: [0, 0, 90], mat: 'metal', bev: 0 });
        const q = b.fork(50 + K), st = p.mesh * Math.SQRT2, r = 0.0042 + p.mesh * 0.012, cr = p.cut * min(W, H) * 0.42, cx = q.sym(W * 0.15), cy = -H / 2 + cr * 0.95 + 0.1, U = W / 2, V = H / 2, ym = y0 + H / 2;
        const seg = (a, c, z, loose) => { if (hypot(a[0] - c[0], a[1] - c[1]) < 0.012) return; const A = [a[0], a[1] + ym, z], C = [c[0], c[1] + ym, z]; b.sweep(loose ? [A, [lerp(A[0], C[0], 0.85), lerp(A[1], C[1], 0.85), z], [C[0], C[1], z + loose]] : [A, C], r, b.detail === 2 ? 4 : 3, { mat: 'link', open: !loose }); };
        for (const s of [1, -1]) for (let c = -(U + V) + st / 2; c < U + V; c += st) { // lines x = c + s*y clipped to the frame
          let lo = max(-V, s > 0 ? -U - c : c - U), hi = min(V, s > 0 ? U - c : c + U); if (hi - lo < 0.01) continue; const P = y => [c + s * y, y], z = s * r * 0.75;
          if (cr > 0.02) { const B = s * (c - cx) - cy, C = (c - cx) ** 2 + cy * cy - cr * cr, D = B * B - 2 * C; if (D > 0) { const e = [(-B - sqrt(D)) / 2, (-B + sqrt(D)) / 2], k = () => q.range(0.02, 0.09) * (q.chance(0.5) ? 1 : -1); if (e[1] > lo && e[0] < hi) { if (e[0] > lo) seg(P(lo), P(e[0]), z, k()); if (e[1] < hi) seg(P(hi), P(e[1]), z, k()); continue; } } }
          seg(P(lo), P(hi), z);
        }
        if (p.sign !== 'none') { const s = min(0.42, H * 0.3), y = ym + H * 0.14; b.extrude(PS.rrect(s * 1.15, s, s * 0.1, 1 + b.detail), 0.014, { at: [0, y, 0.026], mat: 'sign', bev: 0.004 }); PS.mark(b, p.sign, s * 0.7, { at: [0, y, 0.0345], mat: 'ink' }); for (const x of [-1, 1]) for (const v of [-1, 1]) b.stud(0.01, [x * s * 0.49, y + v * s * 0.41, 0.033], 'z'); }
      });
      if (p.wire !== 'none') wire(b, p.wire, l, h + 0.02, xs);
    }, post);
  }
});

prop({
  id: 'guardrail', name: 'Guardrail', cat: 'Walls', style: { wonk: 0.1, wear: 0.2, grad: 0.35 },
  params: [R('l', 'Length', 1, 10, 0.2, 3.2, 'm'), R('h', 'Height', 0.5, 1.2, 0.05, 0.75, 'm'), ...PS.PLAN_ARC, R('posts', 'Posts', 2, 8, 1, 3), S('rail', 'Rail', { wave: 'Steel wave', double: 'Double wave', wood: 'Wood and cable' }, 'wave'), T('ends', 'Rounded ends', true), T('reflect', 'Reflectors', true), R('crash', 'Crash damage', 0, 1, 0.05, 0)],
  colors: { rail: ['Rail', '#c3cace', 0.35, 0.7], post: ['Posts', '#848d93', 0.5, 0.6], metal: ['Bolts and cable', '#5d656c', 0.4, 0.8], red: ['Reflectors', '#ff5a3a', 0.3, 0, 0.6], wood: ['Wood', '#b98450', 0.9], woodDark: ['Grain', '#55341b', 0.95] },
  make(b, p) { PS.run(b, p, p.l, 0, K => railRun(b, p, K)); }
});
function railRun(b, p, K) { // K is 2 for a closed ring, which has no ends
    const { l, h } = p, n = p.posts, rh = 0.31, woody = p.rail === 'wood', q = b.fork(), hit = q.sym(l * 0.18), from = b.parts.length;
    for (let i = 0; i < n; i++) { const x = lerp(-l / 2 + l / n / 2, l / 2 - l / n / 2, n === 1 ? 0.5 : i / (n - 1)); if (woody) b.plank(h, 0.15, 0.15, { at: [x, h / 2, -0.09], rot: [0, 0, 90], mat: 'wood', both: true, bev: 0.02 }); else { b.box(0.055, h - 0.03, 0.12, { at: [x, (h - 0.03) / 2, -0.14], mat: 'post', bev: 0.01 }); for (let k = 0; k < (p.rail === 'double' ? 2 : 1); k++) b.box(0.1, 0.24, 0.1, { at: [x, h - rh / 2 - k * rh * 1.12, -0.045], mat: 'post', bev: 0.012 }); } if (p.reflect) b.box(0.07, 0.07, 0.035, { at: [x, h + (woody ? -0.1 : 0.018), woody ? 0 : -0.1], mat: 'red', bev: 0.012 }); }
    if (woody) { for (const y of [0.84, 0.5]) b.plank(l, 0.16, 0.06, { at: [0, h * y, 0.016], both: true, wonk: 0.4 }); b.cyl(0.013, l, 6, { at: [0, h * 0.24, 0.0], rot: [0, 0, 90], mat: 'metal', bev: 0 }); }
    else for (let k = 0; k < (p.rail === 'double' ? 2 : 1); k++) {
      const prof = [[-0.155, 0.022], [-0.128, 0.022], [-0.1, 0.082], [-0.052, 0.082], [-0.018, 0.02], [0.018, 0.02], [0.052, 0.082], [0.1, 0.082], [0.128, 0.022], [0.155, 0.022]], m = prof.length, t = 0.01, c = p.crash > 0 ? 8 + b.detail * 6 : 1, V = [], F = [], y = h - rh / 2 - k * rh * 1.12;
      for (const e of [0, t]) for (let i = 0; i <= c; i++) for (const v of prof) V.push([-l / 2 + l * i / c, y + v[0], v[1] - e]); const id = (s, i, j) => s * (c + 1) * m + i * m + j;
      for (let i = 0; i < c; i++) { for (let j = 0; j < m - 1; j++) F.push({ v: [id(0, i, j), id(0, i + 1, j), id(0, i + 1, j + 1), id(0, i, j + 1)] }, { v: [id(1, i, j + 1), id(1, i + 1, j + 1), id(1, i + 1, j), id(1, i, j)] }); F.push({ v: [id(0, i, m - 1), id(0, i + 1, m - 1), id(1, i + 1, m - 1), id(1, i, m - 1)], e: 1 }, { v: [id(1, i, 0), id(1, i + 1, 0), id(0, i + 1, 0), id(0, i, 0)], e: 1 }); } for (let j = 0; j < m - 1; j++) F.push({ v: [id(0, c, j), id(1, c, j), id(1, c, j + 1), id(0, c, j + 1)], e: 1 }, { v: [id(1, 0, j), id(0, 0, j), id(0, 0, j + 1), id(1, 0, j + 1)], e: 1 }); b.push(V, F, { mat: 'rail', smooth: 35 });
      for (let i = 0; i < n; i++) { const x = lerp(-l / 2 + l / n / 2, l / 2 - l / n / 2, i / (n - 1)); b.stud(0.024, [x, y, 0.022], 'z'); for (const u of [-1, 1]) if (b.detail) b.stud(0.013, [x + 0.1 * u, y + 0.076, 0.082], 'z'); }
      if (p.ends && !K) for (const s of [1, -1]) { const N = 3 + b.detail * 2, A = []; for (let i = 0; i <= N; i++) { const a = PI * i / N * 0.92; A.push([sin(a) * 0.1, 0.05 - 0.1 + cos(a) * 0.1]); } const Q = [], G = [], Y = 0.158; for (const e of [0, 0.012]) for (const v of A) for (const u of [-Y, Y]) { const nx = v[0] / 0.1, nz = (v[1] + 0.05) / 0.1; Q.push([s * (l / 2 - 0.006 + v[0] - nx * e), y + u, v[1] - nz * e]); } const L = (N + 1) * 2; for (let i = 0; i < N; i++) { const a = i * 2; const f = [a, a + 2, a + 3, a + 1], g = [L + a + 1, L + a + 3, L + a + 2, L + a], u = [a + 1, a + 3, L + a + 3, L + a + 1], d = [L + a, L + a + 2, a + 2, a]; for (const z of [f, g, u, d]) G.push({ v: s > 0 ? z : z.slice().reverse() }); } b.push(Q, G, { mat: 'red', smooth: 50 }); }
    }
    if (p.crash) for (const x of b.parts.slice(from)) for (const v of x.V) { const e = Math.exp(-((v[0] - hit) ** 2) / (l * l * 0.022)), y = clamp(v[1] / h, 0, 1); v[2] -= p.crash * 0.42 * e * y * y; v[1] -= p.crash * 0.12 * e * y; }
}

/* Metal railing on bolted feet or on a low concrete wall. h is the height of the handrail above the ground. */
prop({
  id: 'railingwall', name: 'Metal railing wall', cat: 'Walls', style: { wonk: 0.1, wear: 0.3, grad: 0.35, edge: 0.4 },
  params: [R('l', 'Length', 1, 10, 0.1, 3, 'm'), R('h', 'Height', 0.7, 2.2, 0.05, 1.2, 'm'), ...PS.PLAN, S('base', 'Base', { wall: 'Concrete wall', feet: 'Bolted feet' }, 'wall'), when(R('bh', 'Wall height', 0.12, 1, 0.02, 0.36, 'm'), p => p.base === 'wall'), when(T('kick', 'Kick plate', true), p => p.base === 'feet'),
    S('fill', 'Filling', { bars: 'Vertical bars', rails: 'Horizontal rails', cables: 'Steel cables', mesh: 'Wire mesh', sheet: 'Sheet panels', cross: 'Crossed bars', glass: 'Glass' }, 'bars'), when(R('gap', 'Bar spacing', 0.06, 0.25, 0.01, 0.11, 'm'), p => p.fill === 'bars'), when(R('rows', 'Rows', 1, 12, 1, 4), p => p.fill === 'rails' || p.fill === 'cables'), when(R('mesh', 'Mesh size', 0.04, 0.2, 0.01, 0.08, 'm'), p => p.fill === 'mesh'), when(T('holes', 'Holes', true), p => p.fill === 'sheet'),
    R('bay', 'Post spacing', 0.6, 2.5, 0.1, 1.4, 'm'), S('post', 'Posts', { square: 'Square', round: 'Round', flat: 'Flat bar' }, 'square'), S('top', 'Handrail', { round: 'Round pipe', flat: 'Flat bar', wood: 'Wood' }, 'round'), R('rust', 'Rust', 0, 1, 0.05, 0.25), R('crash', 'Crash damage', 0, 1, 0.05, 0)],
  looks: { fill: { rails: { params: { rows: 4 } }, cables: { params: { rows: 8 } } } },
  colors: { frame: ['Posts and frame', '#3f535e', 0.45, 0.55], hand: ['Handrail', '#c3cbcf', 0.3, 0.8], fill: ['Filling', '#73838c', 0.45, 0.6], wood: ['Wooden handrail', '#a8713f', 0.8], woodDark: ['Grain', '#54331a', 0.95], glass: ['Glass', '#a9cbd2', 0.12, 0.1], metal: ['Bolts and fittings', '#d3d9dc', 0.35, 0.8], rust: ['Rust', '#7b4a30', 0.95], wall: ['Concrete wall', '#b5b1a6', 0.95], cap: ['Wall top', '#c6c2b7', 0.95], stoneDark: ['Cracks', '#77736a', 1], stain: ['Rust stains', '#a98a6c', 1] },
  make(b, p) {
    const { l, h } = p, onWall = p.base === 'wall', g = onWall ? 0.12 : 0.045, r = 0.027, y0 = onWall ? min(p.bh, h - 0.4) : 0, sd = b.seg(10, 6), pipe = p.top === 'round', rh = pipe ? r * 2 : p.top === 'flat' ? 0.022 : 0.052, pw = p.post === 'flat' ? 0.016 : 0.05;
    const under = h - rh, hp = (pipe ? h - r : under + 0.002) - y0; // underside of the handrail, height of a post
    const post = (joint, rng) => b.group([0, y0, 0], null, () => {
      const round_ = p.post === 'round', w = joint ? 0.05 : pw, bv = b.detail ? b.bev(0.005) : 0, plate = onWall ? 0.11 : 0.12;
      if (round_) b.cyl(0.025, hp, sd, { at: [0, hp / 2, 0], mat: 'frame', bev: 0 }); else b.box(w, hp, 0.05, { at: [0, hp / 2, 0], mat: 'frame', bev: 0.005 });
      b.box(plate, 0.012, plate, { at: [0, 0.006, 0], mat: 'frame', bev: 0.003, tint: -0.4 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.stud(0.009, [x * plate * 0.36, 0.012, z * plate * 0.36], 'y', { seg: 6 });
      if (!p.rust) return; // jagged bands of rust that hug the post, at its foot and under the handrail
      const e = 0.0012, X = w / 2 + e, Z = 0.025 + e, O = round_ ? Array.from({ length: sd }, (_, i, a = PI * 2 * i / sd) => [sin(a) * (0.025 + e), cos(a) * (0.025 + e)]) : [[X - bv, Z], [X, Z - bv], [X, 0], [X, bv - Z], [X - bv, -Z], [0, -Z], [bv - X, -Z], [-X, bv - Z], [-X, 0], [-X, Z - bv], [bv - X, Z], [0, Z]], n = O.length;
      for (const [y, s, odds] of [[0.011, 1, 1], [pipe ? hp - r * 1.1 : hp - 0.003, -1, 0.6]]) if (rng.chance(min(1, p.rust * 1.6 * odds))) {
        const L = min(hp * 0.4, 0.05 + p.rust * 0.2), V = O.map(v => [v[0], y, v[1]]).concat(O.map(v => [v[0], y + s * L * rng.range(0.2, 1), v[1]]));
        b.push(V, O.map((_, i, __, k = (i + 1) % n) => ({ v: s > 0 ? [i, k, n + k, n + i] : [n + i, n + k, k, i] })), { mat: 'rust', over: true, smooth: 50 });
      }
    });
    PS.run(b, p, l, g, K => railingArm(b, p, K, { g, r, y0, sd, pipe, rh, pw, under, post }), () => {
      if (onWall) { b.box(0.18, y0 - 0.05, 0.18, { at: [0, (y0 - 0.05) / 2, 0], mat: 'wall', bev: 0.014 }); b.box(0.24, 0.06, 0.24, { at: [0, y0 - 0.03, 0], mat: 'cap', bev: 0.014 }); }
      post(true, b.fork(71));
      if (pipe) PS.ball(b, r, { at: [0, h - r, 0], mat: 'hand', seg: 10 }); else if (p.top === 'flat') b.box(0.07, rh, 0.07, { at: [0, h - rh / 2, 0], mat: 'hand', bev: 0.005 }); else { b.box(0.05, 0.01, 0.05, { at: [0, under + 0.005, 0], mat: 'frame', bev: 0 }); b.box(0.08, 0.044, 0.08, { at: [0, h - 0.022, 0], mat: 'wood', bev: 0.01 }); }
    });
  }
});
function railingArm(b, p, K, c) {
  const { l, h } = p, { g, r, y0, sd, pipe, rh, pw, under, post } = c, ring = K === 2 && p.plan === 'arc', q = b.fork(70 + K), onWall = p.base === 'wall', inset = onWall ? 0.09 : 0.07;
  /* Ends of something that is `half` wide across: at a joint it runs on until it meets the corner piece. */
  const span = half => [-l / 2 - (K === 2 && !ring ? g - half : 0), l / 2 + (K === 1 ? g - half : 0)];
  const along = (half, y, hh, d, o) => { const [a, e] = span(half); b.box(e - a, hh, d, Object.assign({ at: [(a + e) / 2, y, 0] }, o)); };

  if (onWall) {
    const [a, e] = span(0.09), n = max(1, round((e - a) / 1.5)), w = (e - a) / n, H = y0 - 0.05;
    for (let i = 0; i < n; i++) {
      const f = b.fork(), x = a + w * (i + 0.5); b.box(w - (n > 1 ? 0.006 : 0), H, 0.18, { at: [x, H / 2, 0], mat: 'wall', bev: 0.012, tint: f.sym(1) });
      if (b.detail && H > 0.1) for (const s of [0, 180]) for (let j = 0; j < round(b.wear * 4); j++) { const L = H * f.range(0.3, 0.7), k = 0.006, x1 = f.sym(w * 0.42); b.group([x, 0, 0], [0, s, 0], () => b.crack([[0, -L / 2], [k * 2, -L * 0.1], [k * 0.6, L * 0.12], [0, L / 2], [-k, L * 0.1], [k * 0.6, -L * 0.08]], { at: [x1, H * 0.5, 0.0912], rot: [0, 0, f.sym(30)], mat: 'stoneDark' })); }
    }
    along(0.12, y0 - 0.03, 0.06, 0.24, { mat: 'cap', bev: 0.014 });
  }

  const from = b.parts.length, still = new Map(); // parts of a post lean as one piece: part index -> x of the post
  const xa = ring ? -l / 2 : K === 2 ? -l / 2 - g : inset - l / 2, xb = ring ? l / 2 : K === 1 ? l / 2 + g : l / 2 - inset, n = max(1, round((xb - xa) / p.bay)), at = i => lerp(xa, xb, i / n);
  for (let i = 0; i <= n; i++) {
    if (K === 2 && i === (ring ? n : 0) || K === 1 && i === n) continue; const x = at(i), k = b.parts.length; b.group([x, 0, 0], null, () => post(false, q)); for (let j = k; j < b.parts.length; j++) still.set(j, x);
    if (onWall && y0 > 0.16) for (const s of [0, 180]) if (q.chance(p.rust * 1.3)) { const w = q.range(0.012, 0.03), L = (y0 - 0.07) * q.range(0.35, 0.9), y = y0 - 0.062; still.set(b.parts.length, null); b.group([x, 0, 0], [0, s, 0], () => b.decal([[-w, y], [-w * 0.7, y - L * 0.6], [-w * 0.1, y - L], [w * 0.5, y - L * 0.72], [w, y]], { at: [q.sym(0.03), 0, 0.0908], mat: 'stain' })); }
  }

  // Handrail
  if (pipe) { const [a, e] = span(0); b.cyl(r, e - a, sd, { at: [(a + e) / 2, h - r, 0], rot: [0, 0, 90], phase: 90, mat: 'hand', bev: 0 }); } // phase: an edge on top
  else if (p.top === 'flat') along(0.035, h - rh / 2, rh, 0.07, { mat: 'hand', bev: 0.005 });
  else {
    along(0.025, under + 0.005, 0.01, 0.05, { mat: 'frame', bev: 0 }); along(0.04, h - 0.022, 0.044, 0.08, { mat: 'wood', bev: 0.01 });
    if (b.detail) for (let i = 0; i < round(l * (1 + b.detail * 2)); i++) { const L = q.range(0.12, 0.35), w = 0.0025, x = q.sym(l / 2 - 0.2), side = q.int(-1, 1), o = [[-L / 2, 0], [-L * 0.1, -w], [L / 2, 0], [L * 0.15, w]]; b.crack(o, side ? { at: [x, h - 0.022 + q.sym(0.008), side * 0.0412], rot: [0, side < 0 ? 180 : 0, 0], mat: 'woodDark' } : { at: [x, h + 0.0012, q.sym(0.022)], rot: [-90, 0, 0], mat: 'woodDark' }); }
  }

  // Dent: e(x) runs from 0 at its rim to 1 in the middle, straight between the cuts made below
  const R0 = clamp(l * 0.35, 0.5, 1.3), hit = q.sym(max(0, l / 2 - R0)), dent = p.crash > 0 && !(K === 2 && !ring), cuts = [6, 14, 22][b.detail], bump = i => { const u = i / cuts * 2 - 1; return abs(u) < 1 ? (1 - u * u) ** 2 : 0; };

  // Filling of each bay, between the faces of its posts
  const kick = !onWall && p.kick, low = y0 + (kick ? 0.12 : 0), lo = low + (kick ? 0.05 : 0.08), hi = pipe ? under - 0.055 : under, bar = 0.026;
  for (let i = 0; i < n; i++) {
    const x0 = at(i) + pw / 2 - 0.002, x1 = at(i + 1) - pw / 2 + 0.002, w = x1 - x0, xm = (x0 + x1) / 2, f = b.fork(), tint = f.sym(0.4);
    const rail = (y, a, e, m) => b.box(e - a, bar, 0.022, { at: [(a + e) / 2, y, 0], mat: m || 'frame', bev: 0.004 });
    if (kick) b.box(w, 0.1, 0.008, { at: [xm, 0.067, 0], mat: 'frame', bev: 0.002, tint: -0.3 });
    if (p.fill === 'bars' || p.fill === 'cross') { rail(lo, x0, x1); if (pipe) rail(hi, x0, x1); }
    if (p.fill === 'bars') {
      const m = max(2, round(w / p.gap)), a = lo + bar / 2 - 0.004, H = hi - (pipe ? bar / 2 - 0.004 : -0.002) - a;
      for (let j = 1; j < m; j++) { const o = { at: [x0 + w * j / m, a + H / 2, 0], rot: [0, 0, f.sym(1.2) * b.wonk], mat: 'fill', bev: 0, tint: f.sym(0.4) }; if (p.post === 'round') b.cyl(0.01, H, b.seg(6, 4), o); else b.box(0.018, H, 0.018, o); }
    } else if (p.fill === 'cross') {
      const H = hi - (pipe ? bar / 2 : 0) - lo - bar / 2, y = lo + bar / 2 + H / 2, m = max(1, round(w / H / 1.6)), u = w / m, a = Math.atan2(H, u) / PS.RAD;
      for (let j = 0; j < m; j++) { const x = x0 + u * (j + 0.5); for (const s of [1, -1]) b.box(hypot(u, H) - 0.012, 0.03, 0.008, { at: [x, y, s * 0.004], rot: [0, 0, s * a], mat: 'fill', bev: 0.002, tint }); for (const s of [1, -1]) b.stud(0.014, [x, y, s * 0.008], s > 0 ? 'z' : '-z'); if (j) b.box(0.022, H + 0.01, 0.022, { at: [x - u / 2, y, 0], mat: 'frame', bev: 0.003 }); }
    } else if (p.fill === 'rails' || p.fill === 'cables') {
      const thin = p.fill === 'cables'; for (let j = 1; j <= p.rows; j++) {
        const y = lerp(low, under, j / (p.rows + 1)); b.cyl(thin ? 0.004 : 0.012, w, thin ? b.seg(5, 4) : b.seg(8, 5), { at: [xm, y, 0], rot: [0, 0, 90], mat: thin ? 'metal' : 'fill', bev: 0 });
        if (thin && b.detail) for (const s of [1, -1]) { const x = s > 0 ? x0 : x1; b.cyl(0.008, 0.06, 6, { at: [x + s * 0.03, y, 0], rot: [0, 0, 90], mat: 'metal', bev: 0.002 }); b.cyl(0.012, 0.01, 6, { at: [x + s * 0.006, y, 0], rot: [0, 0, 90], mat: 'metal', bev: 0 }); }
      }
    } else if (p.fill === 'glass') {
      const a = x0 + 0.035, e = x1 - 0.035, H = under - 0.03 - lo, broken = dent && hit > at(i) && hit <= at(i + 1);
      if (broken) { const m = 7, O = [[a, lo], [e, lo]]; for (let j = 0; j <= m; j++) { const t = j / m, edge = abs(t * 2 - 1); O.push([lerp(e, a, t), lo + H * clamp(0.1 + edge * edge * 0.6 + f.sym(0.14) * (j % 2 ? 1 : -1), 0.05, 0.95)]); } b.extrude(O, 0.012, { mat: 'glass', bev: 0, smooth: 20 }); }
      else b.box(e - a, H, 0.012, { at: [xm, lo + H / 2, 0], mat: 'glass', bev: 0.002, tint });
      for (const s of [1, -1]) for (const v of broken ? [0.2] : [0.2, 0.8]) { const x = s > 0 ? x0 : x1; b.box(0.066, 0.045, 0.03, { at: [x + s * 0.032, lo + H * v, 0], mat: 'metal', bev: 0.005 }); }
    } else { // framed panel, held off the posts by tabs
      const a = x0 + 0.03, e = x1 - 0.03, H = hi - lo, W = e - a; rail(lo, a, e); rail(hi - (pipe ? 0 : 0.045), a, e); const top = hi - (pipe ? 0 : 0.045), hh = top - lo, y = (lo + top) / 2;
      for (const x of [a + bar / 2, e - bar / 2]) b.box(bar, hh, 0.022, { at: [x, y, 0], mat: 'frame', bev: 0.004 }); for (const x of [x0 + 0.016, x1 - 0.016]) for (const v of [0.18, 0.82]) b.box(0.036, 0.04, 0.01, { at: [x, lo + hh * v, 0], mat: 'frame', bev: 0, tint: -0.4 });
      const ia = a + bar - 0.003, iw = W - bar * 2 + 0.006, iy = lo + bar / 2 - 0.003, ih = hh - bar + 0.006;
      if (p.fill === 'mesh') {
        const k = 0.004, sides = b.detail === 2 ? 5 : 3, nx = max(2, round(iw / p.mesh)), ny = max(2, round(ih / p.mesh)), o = { mat: 'fill', open: true, tint };
        for (let j = 1; j < nx; j++) b.sweep([[ia + iw * j / nx, iy, k * 0.8], [ia + iw * j / nx, iy + ih, k * 0.8]], k, sides, o); for (let j = 1; j < ny; j++) b.sweep([[ia, iy + ih * j / ny, -k * 0.8], [ia + iw, iy + ih * j / ny, -k * 0.8]], k, sides, o);
      } else if (!p.holes) { b.box(iw, ih, 0.006, { at: [ia + iw / 2, iy + ih / 2, 0], mat: 'fill', bev: 0, tint }); const m = max(2, round(iw / 0.22)); for (const s of [1, -1]) for (let j = 0; j < m; j++) for (const v of [0.025, ih - 0.025]) b.stud(0.007, [ia + iw * (j + 0.5) / m, iy + v, s * 0.003], s > 0 ? 'z' : '-z'); }
      else { // punched sheet: a grid of squares, each with a real hole, seen from both sides
        const cell = max([0.15, 0.09, 0.065][b.detail], sqrt(iw * ih * n / 700)), nx = max(2, round(iw / cell)), ny = max(2, round(ih / cell)), cx = iw / nx, cy = ih / ny, m = b.detail ? 8 : 4, R1 = min(cx, cy) * 0.34, V = [], F = [], id = (u, v) => v * (nx + 1) + u;
        for (let v = 0; v <= ny; v++) for (let u = 0; u <= nx; u++) V.push([ia + cx * u, iy + cy * v, 0]);
        for (let v = 0; v < ny; v++) for (let u = 0; u < nx; u++) {
          const s = V.length, C = [id(u + 1, v + 1), id(u, v + 1), id(u, v), id(u + 1, v)]; for (let j = 0; j < m; j++) { const t = PI * 2 * (j + 0.5) / m; V.push([ia + cx * (u + 0.5) + cos(t) * R1, iy + cy * (v + 0.5) + sin(t) * R1, 0]); }
          for (let j = 0; j < 4; j++) { const o = C[j], z = C[(j + 1) % 4]; if (m === 4) F.push([o, z, s + (j + 1) % 4, s + j]); else F.push([o, z, s + (j * 2 + 2) % 8, s + j * 2 + 1], [o, s + j * 2 + 1, s + j * 2]); }
        }
        b.push(V, F.flatMap(v => [{ v }, { v: v.slice().reverse() }]), { mat: 'fill', smooth: 40, tint });
      }
    }
  }

  if (!dent) return;
  const parts = b.parts.slice(from), step = R0 * 2 / cuts, e = x => { const t = (x - hit + R0) / step, i = Math.floor(t); return lerp(bump(i), bump(i + 1), t - i); }; if (b.cull) PS.cullHidden(parts); // while the parts are still convex
  parts.forEach((x, j) => {
    const px = still.get(from + j); if (px === null) return; // stains stay on the wall
    if (px === undefined) for (let i = 0; i <= cuts; i++) PS.slice(x, 0, hit - R0 + step * i);
    x.convex = false; for (const v of x.V) { const k = e(px === undefined ? v[0] : px) * p.crash * clamp((v[1] - y0) / (h - y0), 0, 1); v[2] -= k * 0.45; v[1] -= k * 0.16 * (h - y0); }
  });
}

prop({
  id: 'wattle', name: 'Woven fence', cat: 'Walls', style: { wonk: 0.7, tint: 0.8, grad: 0.5 },
  params: [R('l', 'Length', 0.6, 10, 0.1, 2.2, 'm'), R('h', 'Height', 0.3, 2, 0.05, 0.9, 'm'), ...PS.PLAN, R('stakes', 'Stakes', 3, 14, 1, 7), R('rows', 'Woven rows', 3, 20, 1, 10), R('r', 'Branch thickness', 0.5, 1.6, 0.05, 1), T('vines', 'Leaves', true)],
  colors: { stake: ['Stakes', '#8a5c37', 0.95], branch: ['Branches', '#b98a55', 0.95], branch2: ['Second branch', '#9d6f42', 0.95], cut: ['Cut ends', '#e3bf8c', 0.9], leaf: ['Leaves', '#7fa443', 0.9] },
  make(b, p) {
    const { l, h } = p, n = p.stakes, sr = 0.034, stake = (H, f) => b.lathe([[sr * 1.05, 0], [sr, H - 0.07], [sr * 0.35, H]], b.seg(7, 5), { mat: 'stake', smooth: 50, tint: f.sym(1), slot: i => i ? 'cut' : 'stake', capMat: 'cut' });
    PS.run(b, p, l, sr, K => {
      const at = i => lerp(-l / 2 + 0.09, l / 2 - 0.09, i / (n - 1)), q = b.fork(60 + K);
      for (let i = 0; i < n; i++) { const f = b.fork(); b.group([at(i), 0, 0], [f.sym(2) * b.wonk, 0, f.sym(2) * b.wonk], () => stake(h * (1.12 + f.sym(0.06) * b.wonk), f)); }
      const rows = p.rows, dy = (h * 0.96 - 0.05) / rows, br = min(dy * 0.56, 0.05) * p.r; for (let r = 0; r < rows; r++) {
        const f = b.fork(), y = 0.05 + dy * (r + 0.5), sg = r % 2 ? 1 : -1, A = [[-l / 2, y + f.sym(0.02) * b.wonk, 0]], amp = sr + br * 0.85; for (let i = 0; i < n; i++) { A.push([at(i), y + f.sym(0.016) * b.wonk, sg * (i % 2 ? 1 : -1) * amp]); if (b.detail === 2 && i < n - 1) A.push([(at(i) + at(i + 1)) / 2, y + f.sym(0.01) * b.wonk, 0]); } A.push([l / 2, y + f.sym(0.02) * b.wonk, 0]); b.sweep(A, t => br * lerp(1.06, 0.84, r % 2 ? t : 1 - t), b.seg(6, 4), { mat: f.chance(0.35) ? 'branch2' : 'branch', tint: f.sym(1) });
      }
      if (p.vines) for (let i = 0; i < [8, 16, 30][b.detail]; i++) { const s = q.range(0.05, 0.09), z = q.chance(0.7) ? 1 : -1; leaf(b, s, { at: [q.sym(l / 2 - 0.1), h * sqrt(q.next()) * 0.95, z * (sr + br * 1.7)], rot: [z * 25, z < 0 ? 180 : 0, q.sym(120)], mat: 'leaf', tint: q.sym(1), smooth: 20 }); }
    }, () => stake(h * 1.2, b.fork()));
  }
});

prop({
  id: 'gate', name: 'Gate', cat: 'Walls', style: { wonk: 0.4, wear: 0.4 },
  params: [R('w', 'Opening width', 1, 5, 0.1, 2.4, 'm'), R('h', 'Height', 0.8, 3.5, 0.1, 1.8, 'm'), S('type', 'Gate', { wood: 'Wood', iron: 'Iron bars' }, 'wood'), R('open', 'Open', 0, 110, 5, 25, '°'), S('posts', 'Posts', { stone: 'Stone', brick: 'Brick', wood: 'Wood' }, 'stone'), S('top', 'Post tops', { pyramid: 'Pyramid', ball: 'Ball', flat: 'Flat' }, 'ball'), T('beam', 'Beam overhead', false), T('arch', 'Arched top', true)],
  colors: { wood: ['Boards', '#b67c44', 0.9], frame: ['Frame', '#865630', 0.9], woodDark: ['Grain', '#4b2d17', 0.95], iron: ['Iron', '#3f464e', 0.45, 0.7], tip: ['Tips and lock', '#d0a042', 0.35, 0.8], pillar: ['Posts', '#a3a097', 0.95], cap: ['Post caps', '#c0bcb0', 0.95], mortar: ['Mortar', '#6d6961', 1] },
  make(b, p) {
    const { w, h } = p, ps = p.posts === 'wood' ? 0.2 : 0.38, ph = h * (p.arch ? 1.12 : 1.05) + (p.beam ? 0.45 : 0), W = w / 2 - 0.012, y0 = 0.06, H = h - y0, top = x => p.arch ? h * (0.9 + 0.14 * sin(clamp(x / W, 0, 1) * PI / 2)) : h;
    for (const s of [1, -1]) b.group([s * (w / 2 + ps / 2), 0, 0], null, () => pillar(b, ps, ph, { style: p.posts, top: p.top, base: p.posts !== 'wood', mat: p.posts === 'wood' ? 'frame' : 'pillar' }));
    if (p.beam) { const y = ph + (p.posts === 'wood' ? -0.14 : -0.16); b.plank(w + ps * 2 + 0.3, 0.2, 0.14, { at: [0, y, 0], mat: 'frame', both: true, bev: 0.024 }); if (p.posts !== 'wood') for (const s of [1, -1]) b.box(0.06, 0.28, ps * 1.12, { at: [s * (w / 2 + ps / 2), y, 0], mat: 'iron', bev: 0.01 }); }
    for (const s of [1, -1]) b.moving(s < 0 ? 'GateLeft' : 'GateRight', [s * w / 2, 0, 0], [0, s * p.open, 0], () => { // x runs from the hinge to the middle
      const X = x => -s * x;
      if (p.type === 'wood') {
        const n = max(3, round(W / 0.17)), k = W / n; for (let i = 0; i < n; i++) { const f = b.fork(), a = X(k * (i + 0.5)), T0 = top(k * (i + 0.5)), dy = (top(k * (i + 1)) - top(k * i)) / 2 * -s, o = [[-k * 0.48, y0], [k * 0.48, y0], [k * 0.48, T0 + dy], [-k * 0.48, T0 - dy]]; b.extrude(o, 0.04, { at: [a, f.sym(0.012) * b.wonk, 0], mat: 'wood', tint: f.sym(1), bev: 0.008 }); if (b.detail) for (const z of [1, -1]) { const L = H * f.range(0.12, 0.3), g = 0.006; b.decal([[0, -L / 2], [g, 0], [0, L / 2], [-g, 0]], { at: [a + f.sym(k * 0.25), f.range(0.3, 0.7) * h, z * 0.0214], rot: [0, z < 0 ? 180 : 0, 0], mat: 'woodDark' }); } }
        const lo = y0 + H * 0.14, hi = y0 + H * 0.74, L = hypot(W - 0.12, hi - lo - 0.13), g = Math.atan2(hi - lo - 0.13, W - 0.12) * 180 / PI; for (const z of [1, -1]) { for (const y of [lo, hi]) b.plank(W - 0.01, 0.13, 0.04, { at: [X(W / 2), y, z * 0.04], rot: [0, z < 0 ? 180 : 0, 0], mat: 'frame', wonk: 0.2, chips: false }); b.plank(L * 0.97, 0.11, 0.034, { at: [X(W / 2), (lo + hi) / 2, z * 0.037], rot: [0, z < 0 ? 180 : 0, -s * z * g], mat: 'frame', wonk: 0, chips: false }); }
        for (const y of [lo, hi]) { b.box(W * 0.46, 0.055, 0.014, { at: [X(W * 0.23), y, 0.066], mat: 'iron', bev: 0.005 }); for (const u of [0.08, 0.24, 0.4]) b.stud(0.014, [X(W * u), y, 0.073], 'z', { mat: 'iron' }); b.cyl(0.024, 0.13, b.seg(8, 6), { at: [X(0), y, 0.05], mat: 'iron', bev: 0.005 }); }
        b.ring(0.055, 0.011, b.seg(12, 8), b.detail ? 5 : 4, { at: [X(W - 0.11), lerp(lo, hi, 0.62), 0.05], rot: [90, 0, 0], mat: 'tip' }); b.cyl(0.03, 0.03, b.seg(10, 6), { at: [X(W - 0.11), lerp(lo, hi, 0.62) + 0.055, 0.03], rot: [90, 0, 0], mat: 'tip' });
      } else {
        const f = 0.045, n = max(3, round((W - f * 2) / 0.13)), k = (W - f * 2) / n, r = 0.012, sd = b.seg(6, 5), my = y0 + H * 0.36; for (const [x, t] of [[f / 2, top(0)], [W - f / 2, top(W)]]) b.box(f, t - y0, f, { at: [X(x), (t + y0) / 2, 0], mat: 'iron', bev: 0.007 }); for (const y of [y0 + 0.03, my, my + 0.14]) b.box(W - f, 0.034, 0.03, { at: [X(W / 2), y, 0], mat: 'iron', bev: 0.006 });
        const A = []; for (let i = 0; i <= n; i++) A.push([X(f + k * i), top(f + k * i) - 0.13, 0]); b.sweep(A, 0.019, 4, { mat: 'iron', up: [0, 0, 1] });
        for (let i = 0; i < n; i++) { const x = f + k * (i + 0.5), t = top(x) + 0.02; b.cyl(r, t - y0, sd, { at: [X(x), (t + y0) / 2, 0], mat: 'iron', bev: 0 }); b.lathe([[r, 0], [0.028, 0.035], [0, 0.12]], 4, { at: [X(x), t - 0.004, 0], scale: [1, 1, 0.6], mat: 'tip', caps: false, smooth: 20 }); if (i < n - 1) b.ring(min(k / 2 - r, 0.05), 0.008, b.seg(10, 7), 4, { at: [X(x + k / 2), my + 0.07, 0], rot: [90, 0, 0], mat: 'tip' }); }
        for (const y of [0.2, 0.8]) b.cyl(0.03, 0.1, b.seg(8, 6), { at: [X(0.004), y0 + H * y, 0], mat: 'iron', bev: 0.006 }); if (s > 0) b.box(0.1, 0.15, 0.07, { at: [X(W - 0.06), my + 0.07, 0], mat: 'tip', bev: 0.012 });
      }
    });
  }
});

prop({
  id: 'pillar', name: 'Wall pillar', cat: 'Walls', style: { wonk: 0.4, tint: 0.7, grad: 0.5 },
  params: [R('h', 'Height', 0.5, 4, 0.1, 1.5, 'm'), R('s', 'Width', 0.2, 1, 0.02, 0.42, 'm'), S('style', 'Material', { stone: 'Stone blocks', brick: 'Brick', wood: 'Wood' }, 'brick'), S('top', 'Top', { pyramid: 'Pyramid', ball: 'Ball', flat: 'Flat' }, 'pyramid'), T('base', 'Base', true)],
  colors: { pillar: ['Pillar', '#b2583f', 0.9], cap: ['Base and cap', '#c0bcb0', 0.95], mortar: ['Mortar', '#b0a390', 1], wood: ['Wood', '#98683a', 0.9], woodDark: ['Grain', '#4b2d17', 0.95] },
  make(b, p) { pillar(b, p.s, p.h, { style: p.style, top: p.top, base: p.base, mat: p.style === 'wood' ? 'wood' : 'pillar' }); }
});

/* Concrete pillar. Its skin is a grid of columns (round the outline) and rows (up the height); damage pushes grid points
 * inwards, and cells on its border are cut along it. Marks are only drawn on cells that are still whole. Outlines are lists of [x, z] running from +z towards +x. */
prop({
  id: 'concretepillar', name: 'Concrete pillar', cat: 'Walls', style: { wonk: 0.3, wear: 0.4, grad: 0.4, edge: 0.4, tint: 0.5 },
  params: [S('type', 'Type', { normal: 'Normal', cracked: 'Cracked', damaged: 'Damaged' }, 'normal'), when(R('cracks', 'Crack amount', 0.1, 1, 0.05, 0.5), p => p.type === 'cracked'), when(S('broke', 'Damage type', { middle: 'Crumbled middle', top: 'Broken top' }, 'middle'), p => p.type === 'damaged'), when(R('damage', 'Damage amount', 0.1, 1, 0.05, 0.5), p => p.type === 'damaged'),
    S('shape', 'Shape', { square: 'Square', eight: 'Eight-sided', round: 'Round' }, 'square'), R('h', 'Height', 1, 8, 0.1, 3, 'm'), R('w', 'Width', 0.25, 1.5, 0.05, 0.5, 'm'), when(R('d', 'Depth', 0.25, 1.5, 0.05, 0.5, 'm'), p => p.shape !== 'round'),
    when(S('top', 'Top', { flat: 'Plain', slab: 'Slab', flare: 'Flared' }, 'flat'), p => p.type !== 'damaged' || p.broke !== 'top'), T('base', 'Base', true), S('paint', 'Paint', { none: 'None', band: 'Band', stripes: 'Stripes' }, 'none'), when(T('rubble', 'Rubble', true), p => p.type === 'damaged')],
  colors: { stone: ['Concrete', '#bab7ae', 0.95], cap: ['Base and top', '#aaa79c', 0.95], stoneDark: ['Cracks and joints', '#5f5b54', 1], inner: ['Broken concrete', '#958e81', 1], rebar: ['Steel bars', '#8a4f36', 0.6, 0.5], paint: ['Paint', '#efb32c', 0.75], paint2: ['Second paint', '#34373a', 0.8] },
  make(b, p) {
    const { h } = p, k = b.detail, q = b.fork(1), sd = q.int(1, 9999), isRound = p.shape === 'round', hw = p.w / 2, hd = isRound ? hw : p.d / 2, hm = min(hw, hd), damaged = p.type === 'damaged', snapped = damaged && p.broke === 'top', amt = damaged ? p.damage : p.type === 'cracked' ? p.cracks : 0, noise = (x, y, z, f) => PS.noise(x * f, y * f, z * f, sd);
    const bv = b.bev(min(0.03, hm * 0.14)) * (k ? 1 : 0), c0 = p.shape === 'eight' ? hm * 0.586 : bv;
    const outline = isRound ? Array.from({ length: b.seg(20, 12) }, (_, i, a = PI * 2 * i / b.seg(20, 12)) => [sin(a) * hw, cos(a) * hw]) : c0 > 1e-4 ? [[hw - c0, hd], [hw, hd - c0], [hw, c0 - hd], [hw - c0, -hd], [c0 - hw, -hd], [-hw, c0 - hd], [-hw, hd - c0], [c0 - hw, hd]] : [[hw, hd], [hw, -hd], [-hw, -hd], [-hw, hd]];
    const cell = [0.2, 0.1, 0.06][k] * clamp(hm / 0.25, 0.7, 3), at = (v, y, g) => [v[0] * (1 + g / hw), y, v[1] * (1 + g / hd)], ring = (y, g) => outline.map(v => at(v, y, g));

    // Columns: the outline, cut finer where there is damage to shape
    const P = [], edge = []; outline.forEach((v, i) => { const u = outline[(i + 1) % outline.length], L = hypot(u[0] - v[0], u[1] - v[1]), n = amt ? max(1, round(L / cell)) : 1; for (let j = 0; j < n; j++) { P.push([lerp(v[0], u[0], j / n), lerp(v[1], u[1], j / n)]); edge.push(p.shape === 'square' && bv && i % 2 === 0 ? 1 : 0); } });
    const n = P.length, U = [0]; P.forEach((v, j) => { const u = P[(j + 1) % n]; U.push(U[j] + hypot(u[0] - v[0], u[1] - v[1])); }); const around = U[n];

    // Where concrete is missing: balls cut from the surface, and a waist for the crumbled middle
    const y0 = p.base ? hm * 0.5 : 0, hb = snapped ? max(y0 + hm * 1.2, h * lerp(0.86, 0.4, amt)) : h, tx = q.sym(0.45), tz = q.sym(0.45), rim = (x, z) => hb + (tx * x + tz * z) + noise(x, 3, z, 2.2 / hm) * hm * 0.42;
    const yc = lerp(y0, h, q.range(0.45, 0.6)), ext = clamp(h * lerp(0.1, 0.3, amt), hm * 0.8, h * 0.32), deep = hm * lerp(0.3, 0.62, amt), balls = [];
    const corners = isRound ? null : outline.filter((_, i) => c0 <= 1e-4 || i % 2 === 0);
    for (let i = 0, m = damaged ? round(2 + amt * 5) : amt ? round(1 + amt * 6) : 0; i < m; i++) { const v = corners && q.chance(0.8) ? q.pick(corners) : q.pick(P), r = hm * q.range(0.25, damaged ? 0.75 : 0.5); balls.push([v[0], q.range(y0 + 0.05, hb - 0.05), v[1], r, r * q.range(0.35, 0.6)]); }
    if (snapped) for (let i = 0; i < 3; i++) { const v = q.pick(corners || P); balls.push([v[0], hb - q.range(0, hm * 0.5), v[1], hm * q.range(0.5, 0.9), hm * 0.35]); }
    /* How deep the damage goes at a point of the skin; zero or less where the concrete is whole. */
    const hollow = (x, y, z) => {
      let g = -hm; if (!amt || y <= y0) return g; const e = noise(x, y, z, 3 / hm) * 0.3 + noise(x, y, z, 7 / hm) * 0.16;
      for (const [X, Y, Z, r, dp] of balls) g = max(g, min(1, (1 - hypot(x - X, (y - Y) * 0.75, z - Z) / r + e) * 1.7) * dp);
      if (damaged && !snapped) g = max(g, min(1, (1 - abs(y - yc) / ext + e * 1.5) * 1.5) * deep);
      return g > 0 ? g * (1 + noise(x, y, z, 9 / hm) * 0.35) : g;
    };

    // Rows, with extra ones where the paint changes; rows in untouched parts are dropped again
    const bands = p.paint === 'band' ? [[y0 + (hb - y0) * 0.3, y0 + (hb - y0) * 0.3 + min(0.4, h * 0.15), 'paint']] : p.paint === 'stripes' ? Array.from({ length: 6 }, (_, i, s = min(0.22, (hb - y0) * 0.1)) => [y0 + 0.02 + s * i, y0 + 0.02 + s * (i + 1), i % 2 ? 'paint2' : 'paint']) : [];
    const yt = snapped ? min(...P.map(v => rim(v[0], v[1]))) - hm * 0.1 : p.top === 'flat' ? h - bv : h - hm * 0.1, keep = new Set([0, yt, ...bands.flatMap(v => [v[0], v[1]])].map(y => min(y, yt))); let Y = [...keep]; if (amt) for (let i = 1, m = round(yt / cell); i < m; i++) { const y = yt * i / m; if (![...keep].some(v => abs(v - y) < cell * 0.35)) Y.push(y); } Y.sort((a, c) => a - c);
    let G = Y.map(y => P.map(v => hollow(v[0], y, v[1]))); { const idle = G.map(r => r.every(g => g <= 0)), ok = Y.map((y, i) => keep.has(y) || !(idle[i] && idle[i - 1] && idle[i + 1])); Y = Y.filter((_, i) => ok[i]); G = G.filter((_, i) => ok[i]); }
    const V = [], F = [], skin = [], bottom = [], sunk = (v, g, y) => { const t = 1 - max(0, g) / hypot(v[0], v[1]); return [v[0] * t, y, v[1] * t]; };
    Y.forEach((y, i) => P.forEach((v, j) => { const g = G[i][j]; skin.push([v[0], y, v[1]]); V.push(sunk(v, g, g > 0 && i && i < Y.length - 1 ? y + noise(v[0] + 9, y, v[1], 6 / hm) * min(y - Y[i - 1], Y[i + 1] - y) * 0.3 : y)); })); let rows = Y.length;
    if (snapped) { G.push(P.map(v => { const y = rim(v[0], v[1]), g = hollow(v[0], y, v[1]) * 0.8; skin.push([v[0], y, v[1]]); V.push(sunk(v, g, y)); return g; })); rows++; }
    else if (p.top === 'flat' && bv) { P.forEach((v, j) => { const a = at(v, h, -bv), g = G[Y.length - 1][j]; skin.push(a); V.push(sunk([a[0], a[2]], g, h)); }); G.push(G[Y.length - 1]); rows++; }
    const depth = G.flat(), border = new Map(), split = (a, c) => { // point where the damage starts on the line between two grid points
      const id = min(a, c) + '_' + max(a, c); if (!border.has(id)) { const t = depth[a] / (depth[a] - depth[c]); border.set(id, V.length); V.push([0, 1, 2].map(m => lerp(skin[a][m], skin[c][m], t))); } return border.get(id); };
    const crosses = (a, c) => (depth[a] > 0) !== (depth[c] > 0);
    const face = (v, mat, e) => {
      const m = v.length, c = v.filter((a, i) => crosses(a, v[(i + 1) % m])).length; if (!c) { const bad = depth[v[0]] > 0; F.push({ v, s: bad ? 'inner' : mat, e: bad ? 0 : e }); return; }
      if (c > 2) { face([v[0], v[1], v[2]], mat, e); face([v[0], v[2], v[3]], mat, e); return; }
      const A = [], B = []; v.forEach((a, i) => { const w = v[(i + 1) % m]; (depth[a] > 0 ? B : A).push(a); if (crosses(a, w)) { const x = split(a, w); A.push(x); B.push(x); } }); F.push({ v: A, s: mat, e }, { v: B, s: 'inner' });
    };
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < n; j++) { const J = (j + 1) % n, ym = i < Y.length - 1 ? (Y[i] + Y[i + 1]) / 2 : h, band = bands.find(v => ym > v[0] && ym < v[1]); face([i * n + j, i * n + J, (i + 1) * n + J, (i + 1) * n + j], band ? band[2] : 'stone', edge[j] || (i === Y.length - 1 && !snapped) ? 1 : 0); }
    P.forEach((_, j) => bottom.push(n - 1 - j)); F.push({ v: bottom, s: 'stone' }); const last = (rows - 1) * n, between = j => { const a = last + j, c = last + (j + 1) % n; return crosses(a, c) ? [a, split(a, c)] : [a]; };
    if (snapped) { // rough break across the top
      let from = last; for (const s of k ? [0.7, 0.36] : [0.5]) { const to = V.length; P.forEach((_, j) => { const v = V[last + j], x = v[0] * s, z = v[2] * s; V.push([x, rim(x, z) + noise(x, 1, z, 6 / hm) * hm * 0.2, z]); }); for (let j = 0; j < n; j++) { const J = (j + 1) % n; F.push({ v: [...(from === last ? between(j) : [from + j]), from + J, to + J], s: 'inner' }, { v: [from + j, to + J, to + j], s: 'inner' }); } from = to; }
      V.push([0, rim(0, 0) + hm * 0.08, 0]); for (let j = 0; j < n; j++) F.push({ v: [from + j, from + (j + 1) % n, V.length - 1], s: 'inner' });
    } else F.push({ v: P.flatMap((_, j) => between(j)), s: G[Y.length - 1].some(g => g > 0) ? 'inner' : 'stone' });
    b.push(V, F, { mat: 'stone', convex: !amt, smooth: isRound ? 32 : 24 });

    if (p.base) PS.loft(b, [ring(0, hm * 0.3), ring(y0 * 0.72, hm * 0.3), ring(y0, hm * 0.3 - y0 * 0.28)], { mat: 'cap', smooth: isRound ? 32 : 20, edge: [1], convex: true });
    if (!snapped && p.top === 'slab') PS.loft(b, [ring(h - hm * 0.42, hm * 0.3 - bv), ring(h - hm * 0.42 + bv, hm * 0.3), ring(h - bv, hm * 0.3), ring(h, hm * 0.3 - bv)], { mat: 'cap', smooth: isRound ? 32 : 20, edge: [0, 2], convex: true });
    if (!snapped && p.top === 'flare') PS.loft(b, [ring(h - hm * 1.25, 0.004), ring(h - hm * 0.4, hm * 0.62), ring(h - bv, hm * 0.62), ring(h, hm * 0.62 - bv)], { mat: 'cap', smooth: isRound ? 32 : 20, edge: [2], convex: true });

    /* Point on column j, du along it, lifted off the surface. */
    const yMax = snapped ? yt : p.top === 'slab' ? h - hm * 0.45 : p.top === 'flare' ? h - hm * 1.3 : h - bv, on = (j, du, y, off) => { const a = P[j], c = P[(j + 1) % n], L = U[j + 1] - U[j], x = (c[0] - a[0]) / L, z = (c[1] - a[1]) / L; return [a[0] + x * du - z * off, y, a[1] + z * du + x * off]; };
    const whole = (j, y) => { if (y < y0 + 0.01 || y > yMax) return false; let i = 0; while (i < Y.length - 2 && Y[i + 1] < y) i++; const J = (j + 1) % n; return max(G[i][j], G[i][J], G[i + 1][j], G[i + 1][J]) <= 0; }, column = u => { let j = 0; while (j < n - 1 && U[j + 1] <= u) j++; return j; };
    const mark = (Q, mat) => { if (Q.length) b.push(Q.flat(), Q.map((v, i) => { const a = Q.slice(0, i).reduce((s, x) => s + x.length, 0); return { v: v.map((_, t) => a + t) }; }), { mat, over: true }); };
    if (k) { // formwork joints and tie holes
      const m = max(1, round((h - y0) / 1.1)), Q = [], J = Array.from({ length: m - 1 }, (_, i) => lerp(y0, h, (i + 1) / m));
      for (const y of J) for (let j = 0; j < n; j++) if (whole(j, y)) { const L = U[j + 1] - U[j]; Q.push([on(j, 0, y - 0.005, 0.0016), on(j, L, y - 0.005, 0.0016), on(j, L, y + 0.005, 0.0016), on(j, 0, y + 0.005, 0.0016)]); }
      if (p.shape === 'square') { let u = c0 > 1e-4 ? hypot(c0, c0) : 0; for (const L of [hd * 2 - c0 * 2, hw * 2 - c0 * 2, hd * 2 - c0 * 2, hw * 2 - c0 * 2]) { if (L > 0.3) for (let i = 0; i < m; i++) for (const f of [0.24, 0.76]) { const X = u + L * f, y = lerp(y0, h, (i + 0.5) / m), j = column(X); if (whole(j, y) && whole(j, y + 0.03) && whole(j, y - 0.03)) Q.push(PS.circle(0.014, 8).map(v => on(j, X - U[j] + v[0], y + v[1], 0.0016))); } u += L + (c0 > 1e-4 ? hypot(c0, c0) : 0); } }
      mark(Q, 'stoneDark');
    }

    // Cracks wander over the skin and round its corners, and stop at missing concrete
    if (amt) {
      const Q = [], walk = (u, y, a, len, wide, depth) => {
        const m = max(4, round(len / [0.12, 0.07, 0.05][k])), st = len / m; let zig = q.chance(0.5) ? 1 : -1, w0 = depth ? wide : wide * 0.3;
        for (let i = 1; i <= m; i++) {
          const dir = a + zig * q.range(0.15, 0.75), t = i / m, w1 = i === m ? 0.0004 : wide * min(1, t * 4 + depth) * (1 - t * 0.75) * q.range(0.7, 1.25), L = st * q.range(0.7, 1.3), du = cos(dir) * L, dy = sin(dir) * L; zig = -zig; a += q.sym(0.22);
          const s0 = [0, 1]; for (let j = 0; j <= n; j++) for (const lap of [-1, 0, 1]) { const f = abs(du) > 1e-6 ? (U[j] + lap * around - u) / du : -1; if (f > 0.001 && f < 0.999 && j < n) s0.push(f); } s0.sort((x, z) => x - z);
          const px = -dy / L / 2, py = du / L / 2; for (let j = 1; j < s0.length; j++) { const [f, g] = [s0[j - 1], s0[j]], um = u + du * (f + g) / 2, wrap = Math.floor(um / around) * around, c = column(um - wrap), pt = (e, sg) => { const w = lerp(w0, w1, e); return on(c, u + du * e - wrap - U[c] + sg * px * w, y + dy * e + sg * py * w, 0.0028); }; if (whole(c, y + dy * f) && whole(c, y + dy * g)) Q.push([pt(f, -1), pt(g, -1), pt(g, 1), pt(f, 1)]); }
          u += du; y += dy; w0 = w1; if (depth < 2 && i > 1 && i < m - 1 && q.chance(0.24)) walk(u, y, a + q.pick([-1, 1]) * q.range(0.6, 1.2), len * (1 - t) * q.range(0.35, 0.7), w1 * 0.75, depth + 1);
        }
      };
      const wide = clamp(hm * 0.055, 0.008, 0.03) * lerp(0.7, 1.3, amt), size = min(h * 0.45, hm * 4.5), m = damaged ? round(3 + amt * 5) : round((2 + amt * 9) * clamp(sqrt(h * around / 6), 0.7, 1.8));
      for (let i = 0; i < m; i++) { const up = q.chance(0.5) ? 1 : -1, y = damaged ? snapped ? yt : yc + up * ext * 0.7 : lerp(y0, yMax, q.range(0.12, 0.88)), dir = damaged ? (snapped ? -1 : up) * PI / 2 : (y > (y0 + yMax) / 2 ? -1 : 1) * PI / 2; walk(q.range(0, around), y, dir + q.sym(0.65), size * q.range(0.45, 1), wide * q.range(0.6, 1.2), damaged ? 1 : 0); }
      b.canCrack = true; if (b.cracks) mark(Q, 'stoneDark');
    }

    if (damaged) { // steel bars tied with hoops
      const cover = hm * 0.2, r = clamp(hm * 0.045, 0.008, 0.022), X = hw - cover, Z = hd - cover, sides = k ? 6 : 4, B = [];
      if (p.shape === 'square') { const nx = max(1, round(X * 2 / max(0.2, hm * 0.8))), nz = max(1, round(Z * 2 / max(0.2, hm * 0.8))); for (let i = 0; i < nx; i++) B.push([lerp(-X, X, i / nx), Z]); for (let i = 0; i < nz; i++) B.push([X, lerp(Z, -Z, i / nz)]); for (let i = 0; i < nx; i++) B.push([lerp(X, -X, i / nx), -Z]); for (let i = 0; i < nz; i++) B.push([-X, lerp(-Z, Z, i / nz)]); }
      else for (let i = 0; i < 8; i++) { const a = PI * 2 * (i + 0.5) / 8; B.push([sin(a) * X * 0.96, cos(a) * Z * 0.96]); }
      const hoop = (y, g, tilt) => b.sweep(B.map(v => [v[0] * (1 + g / hw), y + v[0] * tilt, v[1] * (1 + g / hd)]), r * 0.65, k ? 5 : 3, { mat: 'rebar', closed: true });
      if (snapped) {
        for (const v of B) { const y = rim(v[0], v[1]) - hm * 0.3, L = clamp((h - hb) * q.range(0.45, 0.95), hm * 0.7, hm * q.range(5, 8)) + hm * 0.3, a = q.range(0, PI * 2), e = L * q.range(0.04, 0.22); b.sweep([0, 0.4, 0.7, 0.88, 1].map(t => [v[0] + cos(a) * e * t * t, y + L * (t - 0.12 * t * t * e / L), v[1] + sin(a) * e * t * t]), r, sides, { mat: 'rebar', tint: q.sym(1) }); }
        hoop(rim(0, 0) + hm * 0.42, r * 2, q.sym(0.12));
      } else {
        const e = ext * 1.45, m = max(2, round(e * 2 / max(0.13, hm * 0.42))), bow = hm * 0.13 * amt, y1 = max(y0 + 0.03, yc - e), y2 = min(h - 0.03, yc + e); for (const v of B) { const g = bow * q.range(0.2, 1.3); b.sweep([0, 0.3, 0.42, 0.5, 0.58, 0.7, 1].map(t => { const o = 1 + g / hm * sin(t * PI) ** 4; return [v[0] * o, lerp(y1, y2, t), v[1] * o]; }), r, sides, { mat: 'rebar', tint: q.sym(1) }); }
        for (let i = 1; i < m; i++) if (q.chance(1 - amt * 0.25)) hoop(lerp(y1, y2, i / m), r * 1.6 + bow * 0.7 * sin(PI * i / m) ** 4, q.sym(0.05) * amt);
      }
      if (p.rubble) for (let i = 0, m = round((5 + amt * 12) * [0.6, 1, 1.5][k]); i < m; i++) { // angular chunks round the foot
        const a = q.range(0, PI * 2), s = hm * (i < 1 + amt * 3 ? q.range(0.26, 0.42) : q.range(0.07, 0.2)), g = hm * (p.base ? 0.36 : 0.06) + s + q.next() ** 1.5 * hm * 1.7, H = [[0, -1, 0, s * 0.45]]; for (let j = 0; j < 9; j++) { const t = q.range(0, PI * 2), y = q.range(-0.5, 1), o = sqrt(1 - y * y); H.push([cos(t) * o, y, sin(t) * o, s * q.range(0.6, 0.95)]); } for (const v of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) H.push([...v, s]);
        const k2 = 1 / max(abs(sin(a)) / (hw + g), abs(cos(a)) / (hd + g)); b.hull(H, { at: [sin(a) * k2, s * 0.45, cos(a) * k2], size: s * 3, mat: q.chance(0.3) ? 'stone' : 'inner', tint: q.sym(1), smooth: 20 });
      }
      b.foot = [0, 0];
    }
  }
});

/* Steel column. Outlines are lists of [x, z] running from +z towards +x, as in the concrete pillar. The flanges of the H-beam
 * face the sides, so its web shows from the front. Paint is cut into the faces; rust lies on top of them. */
const STEEL = { h: 'H-beam', box: 'Square tube', round: 'Round pipe', cross: 'Cross', lattice: 'Lattice' };
/* Cuts or rounds the corners of an outline: outer ones by r, inner ones by fill. Returns the points and which edges are cut corners. */
const soften = (O, r, n, fill, fn) => {
  const P = [], E = [], m = O.length; O.forEach((c, i) => {
    const a = O[(i + m - 1) % m], z = O[(i + 1) % m], la = hypot(c[0] - a[0], c[1] - a[1]), lz = hypot(z[0] - c[0], z[1] - c[1]), u = [(c[0] - a[0]) / la, (c[1] - a[1]) / la], v = [(z[0] - c[0]) / lz, (z[1] - c[1]) / lz], outer = u[0] * v[1] - u[1] * v[0] < 0, q = min(outer ? r : fill, la * 0.45, lz * 0.45), k = outer ? n : fn;
    if (q < 1e-4) { P.push(c); E.push(0); return; }
    for (let j = 0; j <= k; j++) { const t = j / k, A = (1 - t) * (1 - t), C = t * t; P.push([0, 1].map(d => c[d] - u[d] * q * A + v[d] * q * C)); E.push(outer && k === 1 && !j ? 1 : 0); }
  }); return { P, E };
};
/* Outline moved outwards by e. */
const outset = (P, e) => P.map((c, i) => {
  const a = P[(i + P.length - 1) % P.length], z = P[(i + 1) % P.length], N = [[a, c], [c, z]].map(([s, t]) => { const l = hypot(t[0] - s[0], t[1] - s[1]); return [(s[1] - t[1]) / l, (t[0] - s[0]) / l]; }), k = e / (1 + N[0][0] * N[1][0] + N[0][1] * N[1][1]);
  return [c[0] + (N[0][0] + N[1][0]) * k, c[1] + (N[0][1] + N[1][1]) * k];
});
const beamH = (x, z, tf, tw) => [[x - tf, z], [x, z], [x, -z], [x - tf, -z], [x - tf, -tw], [tf - x, -tw], [tf - x, -z], [-x, -z], [-x, z], [tf - x, z], [tf - x, tw], [x - tf, tw]]; // half sizes, except the flange tf
prop({
  id: 'steelcolumn', name: 'Steel column', cat: 'Walls', style: { wonk: 0.1, wear: 0.2, grad: 0.35, edge: 0.4, tint: 0.4 },
  params: [S('type', 'Type', STEEL, 'h'), R('h', 'Height', 1, 12, 0.1, 3, 'm'), R('w', 'Width', 0.1, 1.2, 0.02, 0.32, 'm'), when(R('d', 'Depth', 0.1, 1.2, 0.02, 0.32, 'm'), p => p.type !== 'round'), when(R('t', 'Steel thickness', 0.008, 0.08, 0.002, 0.026, 'm'), p => p.top === 'none' || p.type !== 'box' && p.type !== 'round'),
    when(S('lace', 'Bracing', { zigzag: 'Zigzag', cross: 'Crossed', plates: 'Plates' }, 'zigzag'), p => p.type === 'lattice'), when(R('ribs', 'Stiffeners', 0, 8, 1, 2), p => p.type === 'h' || p.type === 'cross'), R('joints', 'Bolted joints', 0, 3, 1, 0),
    S('base', 'Base', { none: 'None', plate: 'Bolted plate', concrete: 'Concrete footing' }, 'plate'), when(R('fh', 'Footing height', 0.05, 1, 0.05, 0.25, 'm'), p => p.base === 'concrete'), when(T('gussets', 'Base ribs', true), p => p.base !== 'none'),
    S('top', 'Top', { none: 'Plain', plate: 'Plate', brackets: 'Brackets', beams: 'Beam ends' }, 'plate'), when(S('arms', 'Sides', { one: 'One', two: 'Two', four: 'Four' }, 'two'), p => p.top === 'brackets' || p.top === 'beams'), when(R('reach', 'Reach', 0.1, 1.5, 0.05, 0.3, 'm'), p => p.top === 'brackets' || p.top === 'beams'),
    S('paint', 'Paint', { none: 'None', band: 'Band', stripes: 'Stripes' }, 'none'), R('rust', 'Rust', 0, 1, 0.05, 0.25), R('crash', 'Crash damage', 0, 1, 0.05, 0)],
  looks: { type: { lattice: { params: { w: 0.5, d: 0.5 } } } },
  colors: { steel: ['Steel', '#7f9ca6', 0.5, 0.3], plate: ['Plates and ribs', '#6b8893', 0.5, 0.3], metal: ['Bolts', '#c3cacd', 0.35, 0.8], dark: ['Inside', '#2b3338', 0.9], rust: ['Rust', '#8f5231', 0.95], rustDark: ['Deep rust', '#5f3522', 1], paint: ['Paint', '#efb32c', 0.6], paint2: ['Second paint', '#34373a', 0.7], stone: ['Concrete', '#b5b1a6', 0.95], stoneDark: ['Cracks', '#77736a', 1] },
  make(b, p) {
    const { h, type } = p, k = b.detail, q = b.fork(1), sd = q.int(1, 9999), pipe = type === 'round', laced = type === 'lattice', hw = p.w / 2, hd = pipe ? hw : p.d / 2, hm = min(hw, hd), t = min(p.t, hm * 0.4), tw = type === 'h' ? t * 0.36 : t / 2; // tw: half the web
    const tp = clamp(hm * 0.13, 0.012, 0.045), mg = clamp(hm * 0.75, 0.05, 0.2), br = clamp(hm * 0.075, 0.007, 0.022), fh = p.base === 'concrete' ? min(p.fh, h * 0.4) : 0, y0 = p.base === 'none' ? 0 : fh + tp, y1 = p.top === 'none' ? h : h - tp, H = y1 - y0, lt = t * 0.6; // lt: lacing bars
    const armed = p.top === 'brackets' || p.top === 'beams', ad = armed ? min(clamp(p.top === 'beams' ? p.w * 0.95 : p.reach * 0.9, 0.1, 0.7), H * 0.35) : 0; // how far down the arms reach
    const four = fn => { for (let i = 0; i < 4; i++) b.group([0, 0, 0], [0, i * 90, 0], () => fn(i % 2 ? hd : hw, i % 2 ? hw : hd, i)); }; // each side in turn, facing +z: half its width, distance from the middle
    /* Where something that meets the column from the side starts: along x, or along z. */
    const face = z => type === 'h' && z ? tw - 0.001 : pipe ? hw * 0.965 : (z ? hd : hw) + (laced ? lt : 0) - 0.001;

    // Shaft
    const cut = k ? b.bev(min(0.006, t * 0.25)) : 0, loops = [], from = b.parts.length;
    const shaft = (o, inner) => {
      const { P, E } = o, n = P.length, at = (O, y) => O.map(v => [v[0], y, v[1]]), V = at(P, y0).concat(at(P, y1)), F = [{ v: P.map((_, j) => n - 1 - j) }], band = (i, s, e) => { for (let j = 0; j < n; j++) { const J = (j + 1) % n; F.push({ v: [i * n + j, i * n + J, (i + 1) * n + J, (i + 1) * n + j], s, e: e ? e[j] : 0 }); } };
      band(0, 'steel', E); if (inner) { V.push(...at(inner, y1), ...at(inner, y0 + 0.01)); band(1, 'steel'); band(2, 'dark'); }
      const m = V.length - n; F.push({ v: P.map((_, j) => m + j), s: inner ? 'dark' : 'steel' }); b.push(V, F, { mat: 'steel', smooth: pipe ? 40 : 32, convex: !inner && (pipe || type === 'box') }); loops.push(P);
    };
    if (type === 'h') shaft(soften(beamH(hw, hd, t, tw), cut, 1, k ? t * 0.6 : 0, [1, 1, 3][k]));
    else if (type === 'cross') shaft(soften([[tw, hd], [tw, tw], [hw, tw], [hw, -tw], [tw, -tw], [tw, -hd], [-tw, -hd], [-tw, -tw], [-hw, -tw], [-hw, tw], [-tw, tw], [-tw, hd]], cut, 1, k ? t * 0.5 : 0, [1, 1, 3][k]));
    else if (type === 'box') { const r = hm * 0.2, m = [1, 3, 5][k], sq = (x, z) => [[x, z], [x, -z], [-x, -z], [-x, z]]; shaft(soften(sq(hw, hd), r, m), p.top === 'none' && soften(sq(hw - t, hd - t), max(0.002, r - t), m).P); }
    else if (pipe) { const n = b.seg(20, 12), C = r => PS.circle(r, n).map(v => [v[1], v[0]]); shaft({ P: C(hw), E: C(hw).map(() => 0) }, p.top === 'none' && C(hw - t)); }
    else { const a = clamp(hm * 0.42, t * 2, hm * 0.8), L = [[hw, hd], [hw, hd - a], [hw - t, hd - a], [hw - t, hd - t], [hw - a, hd - t], [hw - a, hd]]; for (const [x, z] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const O = L.map(v => [v[0] * x, v[1] * z]); shaft(soften(x * z < 0 ? O.reverse() : O, cut, 1, 0, 1)); } }

    // Joints: straps on the H-beam and the lattice, bolted collars on the others
    const jh = clamp(hm * 1.5, 0.12, 0.5), joints = Array.from({ length: p.joints }, (_, i) => lerp(y0, y1, (i + 1) / (p.joints + 1))), st = clamp(t * 0.7, 0.008, 0.03), collar = jh * 0.5, half = type === 'h' || laced ? jh / 2 : tp + br;
    const strap = (W, y, hh, z, c, s) => { b.box(W, hh, st, { at: [0, y, z + st / 2], mat: 'plate', bev: 0.003 }); if (s) for (const u of [-1, 1]) for (let i = 0; i < c; i++) b.stud(br, [u * s, y + hh * (0.5 - (i + 0.5) / c), z + st], 'z'); };
    const lace = laced ? clamp(hm * 0.42, t * 2, hm * 0.8) : 0;
    for (const y of joints) {
      if (type === 'h') { for (const s of [90, -90]) b.group([0, 0, 0], [0, s, 0], () => strap(hd * 1.7, y, jh, hw, 4, hd * 0.52)); for (const s of [0, 180]) b.group([0, 0, 0], [0, s, 0], () => strap((hw - t) * 1.35, y, jh * 0.8, tw, 3, (hw - t) * 0.42)); }
      else if (!laced) for (const s of [1, -1]) {
        const e = collar * 0.42, o = { at: [0, y + s * (tp / 2 + 0.0015), 0], mat: 'plate', bev: 0.003 }; if (pipe) b.cyl(hw + e, tp, b.seg(20, 12), o); else b.box(p.w + e * 2, tp, p.d + e * 2, o);
        const m = pipe ? 8 : 0, B = pipe ? Array.from({ length: m }, (_, i) => [sin(PI * 2 * i / m) * (hw + e * 0.5), cos(PI * 2 * i / m) * (hw + e * 0.5)]) : [-1, 0, 1].flatMap(x => [-1, 0, 1].filter(z => x || z).filter(z => type !== 'cross' || x && z).map(z => [x * (hw + e * 0.5), z * (hd + e * 0.5)]));
        for (const v of B) b.stud(min(br, e * 0.3), [v[0], y + s * (tp + 0.0015), v[1]], s > 0 ? 'y' : '-y', { seg: 6 });
      }
    }

    // Lattice: plates at the ends and joints, bars between them
    if (laced) four((W, D) => {
      const e = min(W * 1.1, H * 0.14), te = max(e, ad), s = W - lace / 2, S0 = [[y0, y0 + e], ...joints.map(y => [y - jh / 2, y + jh / 2]), [y1 - te, y1]];
      for (const [a, c] of S0) { b.box(W * 2, c - a, lt, { at: [0, (a + c) / 2, D + lt / 2], mat: 'plate', bev: 0.003 }); for (const u of [-1, 1]) for (const v of [0.22, 0.78]) b.stud(br * 0.85, [u * s, lerp(a, c, v), D + lt], 'z'); }
      for (let i = 1; i < S0.length; i++) {
        const a = S0[i - 1][1], c = S0[i][0], L = c - a, n = clamp(round(L / (s * (p.lace === 'plates' ? 2.6 : 2))), 1, round(24 / (S0.length - 1))), dy = L / n, bw = clamp(W * 0.17, t * 1.2, lace * 0.85), mm = bw * 0.55; if (L < 0.06) continue;
        if (p.lace === 'plates') { for (let j = 1; j < n; j++) { const y = a + dy * j, hh = min(dy * 0.4, W * 0.45); b.box(W * 2, hh, lt, { at: [0, y, D + lt / 2], mat: 'plate', bev: 0.003 }); for (const u of [-1, 1]) for (const v of [-0.27, 0.27]) b.stud(br * 0.85, [u * s, y + hh * v, D + lt], 'z'); } continue; }
        for (let j = 0; j < n; j++) for (const back of p.lace === 'cross' ? [0, 1] : [0]) {
          const g = (j + back) % 2 ? -1 : 1, ya = a + dy * j + mm, yb = a + dy * (j + 1) - mm, z = back ? D - t - lt / 2 : D + lt / 2; b.box(hypot(s * 2, yb - ya) + bw * 0.8, bw, lt, { at: [0, (ya + yb) / 2, z], rot: [0, 0, g * Math.atan2(yb - ya, s * 2) / PS.RAD], mat: 'steel', bev: 0.002, tint: q.sym(0.4) });
          for (const [x, y] of [[-g * s, ya], [g * s, yb]]) b.stud(br * 0.8, [x, y, back ? D : D + lt], 'z');
        }
      }
    });

    // Stiffeners between the flanges, moved off the joints
    if (type === 'h' || type === 'cross') for (let i = 0; i < p.ribs; i++) {
      let y = lerp(y0, y1 - ad, (i + 1) / (p.ribs + 1)); for (const j of joints) if (abs(y - j) < half + st) y = j + (y < j ? -1 : 1) * (half + st * 1.5); const o = { mat: 'plate', bev: 0.002 };
      if (type === 'h') for (const s of [1, -1]) b.box(p.w - t * 2 + 0.002, st, hd - tw - t * 0.3, { ...o, at: [0, y, s * (tw - 0.001 + (hd - tw - t * 0.3) / 2)] });
      else for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = tw - 0.001, X = hw * 0.9 - a, Z = hd * 0.9 - a; b.push([[a, 0, a], [a + X, 0, a], [a + X, 0, a + Z * 0.3], [a + X * 0.3, 0, a + Z], [a, 0, a + Z]].flatMap(v => [[v[0], -st / 2, v[2]], [v[0], st / 2, v[2]]]), [[0, 2, 4, 6, 8], [9, 7, 5, 3, 1], [1, 3, 2, 0], [3, 5, 4, 2], [5, 7, 6, 4], [7, 9, 8, 6], [9, 1, 0, 8]].map(v => ({ v })), { mat: 'plate', at: [0, y, 0], scale: [x, 1, z], convex: true, smooth: 20 }); }
    }

    // Paint
    const s6 = min(0.2, H * 0.1), bands = p.paint === 'band' ? [[y0 + H * 0.3, y0 + H * 0.3 + min(0.4, H * 0.15), 'paint']] : p.paint === 'stripes' ? Array.from({ length: 6 }, (_, i) => [y0 + s6 * i, y0 + s6 * (i + 1), i % 2 ? 'paint2' : 'paint']) : [];
    for (const x of bands.length ? b.parts.slice(from) : []) {
      if (x.mat === 'metal') continue; for (const y of new Set(bands.flatMap(v => [v[0], v[1]]))) PS.slice(x, 1, y);
      for (const f of x.F) { const y = f.v.reduce((a, i) => a + x.V[i][1], 0) / f.v.length, c = bands.find(v => y > v[0] && y < v[1]); if (c && f.s !== 'dark') f.s = c[2]; }
    }

    // Rust creeps up from the foot and down from the top, and spreads in patches that wrap round the corners
    if (p.rust) for (const [li, O] of loops.entries()) {
      const A = outset(O, 0.0016), B = outset(O, 0.003), around = O.reduce((s, v, i) => s + hypot(O[(i + 1) % O.length][0] - v[0], O[(i + 1) % O.length][1] - v[1]), 0), cell = [0.09, 0.045, 0.028][k] * clamp(around / 1.4, 0.5, 2.5), C = [], D = [];
      O.forEach((v, i) => { const J = (i + 1) % O.length, n = max(1, round(hypot(O[J][0] - v[0], O[J][1] - v[1]) / cell)); for (let j = 0; j < n; j++) for (const [X, Y] of [[A, C], [B, D]]) Y.push([lerp(X[i][0], X[J][0], j / n), lerp(X[i][1], X[J][1], j / n)]); });
      const n = C.length, U = [0], bends = []; O.forEach((v, i) => { const w = O[(i + 1) % O.length], L = hypot(w[0] - v[0], w[1] - v[1]), m = max(1, round(L / cell)); bends.push(U[U.length - 1]); for (let j = 0; j < m; j++) U.push(U[U.length - 1] + L / m); }); // bends: where the corners are
      const film = (Q, lo, hi, mat) => { // skin over a run of points, between two heights
        const V = [], F = [], I = Q.map((v, i) => { const a = V.length; V.push([v[0], lo[i], v[1]]); if (hi[i] - lo[i] < 1e-4) return [a, a]; V.push([v[0], hi[i], v[1]]); return [a, a + 1]; });
        for (let i = 0; i < Q.length - 1; i++) { const v = [I[i][0], I[i + 1][0], I[i + 1][1], I[i][1]].filter((x, j, l) => l.indexOf(x) === j); if (v.length > 2) F.push({ v }); } if (F.length) b.push(V, F, { mat, over: true, smooth: 40 });
      };
      const on = (Q, u) => { u = (u + around) % around; let j = 0; while (j < n - 1 && U[j + 1] <= u) j++; const f = (u - U[j]) / (U[j + 1] - U[j]), v = Q[j], w = Q[(j + 1) % n]; return [lerp(v[0], w[0], f), lerp(v[1], w[1], f)]; };
      const all = Array.from({ length: n + 1 }, (_, j) => j), ringC = [...C, C[0]], ringD = [...D, D[0]], creep = min(H * 0.3, 0.06 + p.rust * 0.32), tall = (s, g) => { const l = all.map((_, j) => { const v = C[j % n]; return creep * g * clamp(0.45 + PS.noise(v[0] * 9, s, v[1] * 9, sd) * 0.5 + q.sym(0.22), 0.06, 1); }); l[n] = l[0]; return l; };
      const foot = tall(1, 1), head = tall(5, 0.6); film(ringC, all.map(() => y0 + 0.001), foot.map(v => y0 + v), 'rust'); film(ringD, all.map(() => y0 + 0.001), foot.map(v => y0 + v * 0.4), 'rustDark'); if (p.rust > 0.15) film(ringC, head.map(v => y1 - v), all.map(() => y1 - 0.001), 'rust');
      const spots = [], m = round(p.rust * clamp(around * H * 5, 5, 34) * [0.6, 1, 1.2][k] / (laced ? 2 : 1)); for (let i = 0; i < m; i++) {
        const r = min(H * 0.1, around * 0.16, q.range(0.02, 0.085) * (0.7 + p.rust * 0.8) * clamp(hm / 0.16, 0.7, 2)), ry = r * q.range(0.8, 1.7), low = y0 + creep + ry, high = y1 - creep * 0.6 - ry; if (low > high) continue;
        const u = q.range(0, around), y = q.range(low, high); if (spots.some(([a, Y, R, S]) => abs(Y - y) < S + ry + 0.01 && min(abs(a - u), around - abs(a - u)) < R + r + 0.01)) continue; spots.push([u, y, r, ry]);
        const patch = (Q, k1, m, mat) => { // ragged blob; it also gets a column at each corner it wraps round
          const R = r * k1, T = Array.from({ length: m + 1 }, (_, j) => j && j < m ? (j + q.sym(0.25)) / m * 2 - 1 : j ? 1 : -1); for (const c of bends) for (const o of [-around, 0, around]) { const x = (c + o - u) / R; if (abs(x) > 0.96) continue; for (let j = T.length - 1; j >= 0; j--) if (abs(T[j]) < 1 && abs(T[j] - x) < 0.04) T.splice(j, 1); T.push(x); } T.sort((a, c) => a - c);
          const half = () => T.map(x => abs(x) === 1 ? 0 : sqrt(1 - x * x) * ry * k1 * q.range(0.6, 1)), dn = half(), up = half(); film(T.map(x => on(Q, u + x * R)), dn.map(v => y - v), up.map(v => y + v), mat);
        };
        patch(C, 1, [4, 7, 10][k], 'rust'); if (k && r > 0.03) patch(D, 0.55, [4, 5, 7][k], 'rustDark');
      }
    }

    // Crash: the shaft folds at one height. Bolts and other flat parts move as one piece.
    if (p.crash) {
      const lo = y0 + H * 0.06, hi = y1 - ad - H * 0.06, yc = lerp(lo, hi, q.range(0.32, 0.55)), a = q.sym(0.6) + (q.chance(0.5) ? 0 : PI), amp = p.crash * min(H * 0.13, hm * 3), cuts = [6, 12, 20][k], Y = Array.from({ length: cuts + 1 }, (_, i) => i < cuts / 2 ? lerp(lo, yc, i / (cuts / 2)) : lerp(yc, hi, i / (cuts / 2) - 1));
      const bump = y => { const u = clamp(y < yc ? (yc - y) / (yc - lo) : (y - yc) / (hi - yc), 0, 1); return (1 - sqrt(u * u + 0.02 * (1 - u))) / (1 - sqrt(0.02)) * (1 - u * 0.35); }, G = Y.map(bump), e = y => { if (y <= lo || y >= hi) return 0; let i = 0; while (Y[i + 1] < y) i++; return lerp(G[i], G[i + 1], (y - Y[i]) / (Y[i + 1] - Y[i])); };
      const parts = b.parts.slice(from); if (b.cull) PS.cullHidden(parts); // while the parts are still convex
      for (const x of parts) {
        const ys = x.V.map(v => v[1]), c0 = min(...ys), c1 = max(...ys), whole = !x.over && c1 - c0 < 0.06; if (!whole) for (const y of Y) PS.slice(x, 1, y);
        x.convex = false; for (const v of x.V) { const g = e(whole ? (c0 + c1) / 2 : v[1]) * amp; v[0] += sin(a) * g; v[2] += cos(a) * g; }
      }
    }

    // Base
    const gusset = (s0, s1, hh, x, y, up) => b.extrude(up ? [[s0, 0], [s1, 0], [s1, hh * 0.12], [s0 + (s1 - s0) * 0.2, hh], [s0, hh]] : [[s0, 0], [s0, -hh], [s0 + (s1 - s0) * 0.15, -hh], [s1, -hh * 0.14], [s1, 0]], st, { at: [0, y, x], mat: 'plate', bev: 0.002, smooth: 20 }); // in the x-y plane, x outwards
    const spread = (W, own) => own && W > 0.25 ? [-W * 0.5, W * 0.5] : [0], wide = type === 'box' || laced;
    if (p.base !== 'none') {
      const X = hw + mg, Z = hd + mg; b.box(X * 2, tp, Z * 2, { at: [0, fh + tp / 2, 0], mat: 'plate', bev: 0.004 });
      if (fh) {
        const e = mg * 0.7, top = [0.94, 0.94]; b.box((X + e) * 2, fh, (Z + e) * 2, { at: [0, fh / 2, 0], mat: 'stone', bev: 0.016, top });
        if (k && fh > 0.12) four((W, D) => { const f = b.fork(); for (let i = 0; i < 1 + round(b.wear * 2); i++) { const L = fh * f.range(0.35, 0.65), g = 0.005, lean = -Math.atan2((D + mg + e) * 0.06, fh) / PS.RAD; b.group([f.sym(W * 0.8), fh * 0.5, (D + mg + e) * 0.97], [lean, 0, 0], () => b.crack([[0, -L / 2], [g * 2, -L * 0.1], [g * 0.6, L * 0.12], [0, L / 2], [-g, L * 0.1], [g * 0.6, -L * 0.08]], { at: [0, 0, 0.0014], rot: [0, 0, f.sym(30)], mat: 'stoneDark' })); } });
      }
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.group([x * (X - mg * 0.45), y0, z * (Z - mg * 0.45)], [0, q.range(0, 60), 0], () => { const r = clamp(mg * 0.15, 0.008, 0.024); if (k) b.cyl(r * 2.1, r * 0.4, b.seg(10, 6), { at: [0, r * 0.2, 0], mat: 'metal', bev: 0 }); b.cyl(r * 1.6, r * 1.5, 6, { at: [0, r * 1.05, 0], mat: 'metal', bev: r * 0.2 }); if (k) b.cyl(r * 0.85, r * 1.6, b.seg(8, 6), { at: [0, r * 2.4, 0], mat: 'metal', bev: r * 0.2 }); });
      if (p.gussets) for (let i = 0; i < 4; i++) b.group([0, 0, 0], [0, i * 90, 0], () => { const z = i % 2; for (const x of spread(z ? hw : hd, wide)) gusset(face(z), (z ? hd : hw) + mg * 0.92, min(mg * 2.2, H * 0.25), x, y0 - 0.001, true); });
    }

    // Top
    if (p.top !== 'none') {
      const m = armed ? 0.012 : clamp(hm * 0.3, 0.02, 0.08); b.box((hw + m + (laced ? lt : 0)) * 2, tp, (hd + m + (laced ? lt : 0)) * 2, { at: [0, h - tp / 2, 0], mat: 'plate', bev: 0.004 });
      if (!armed) for (const x of [-1, 1]) for (const z of [-1, 1]) b.stud(br, [x * hw * 0.72, h, z * hd * 0.72], 'y', { seg: 6 });
      if (armed) for (const i of { one: [0], two: [0, 2], four: [0, 1, 2, 3] }[p.arms]) b.group([0, 0, 0], [0, i * 90, 0], () => {
        const z = i % 2, s0 = face(z), out = z ? hd : hw, tip = out + p.reach, room = type === 'h' && z ? (hw - t) * 0.86 : (z ? hw : hd) * 0.8; // half the width an arm may have
        if (p.top === 'brackets') {
          const a = out + m + (laced ? lt : 0) - 0.001; if (tip > a) b.box(tip - a, tp, room * 2, { at: [(a + tip) / 2, h - tp / 2, 0], mat: 'plate', bev: 0.004 });
          for (const x of spread(z ? hw : hd, wide)) gusset(s0, tip - 0.01, ad, x, y1 + 0.001, false); for (const x of [-1, 1]) b.stud(br, [lerp(a, tip, 0.6), h, x * room * 0.55], 'y', { seg: 6 });
        } else {
          const bw = min(room, ad * 0.42), f = min(t * 0.8, ad * 0.14), O = beamH(ad / 2, bw * 0.82, f, f * 0.36).map(v => [v[1], v[0]]); b.extrude(O, tip - s0, { at: [(s0 + tip) / 2, y1 - ad / 2, 0], rot: [0, 90, 0], mat: 'steel', bev: 0, smooth: 20 });
          b.box(st, ad - 0.004, bw * 2, { at: [s0 + st / 2, y1 - ad / 2, 0], mat: 'plate', bev: 0.002 }); for (const x of [-1, 1]) for (const v of [0.26, 0.5, 0.74]) b.stud(min(br, bw * 0.16), [s0 + st, y1 - ad * v, x * bw * 0.52], 'x', { seg: 6 });
        }
      });
    }
    b.foot = [0, 0];
  }
});
})();
