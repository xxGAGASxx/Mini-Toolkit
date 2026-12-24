/* Walls: stone, castle, house, concrete, sci-fi and scrap walls, iron, chain-link, woven and hedge fences,
 * guardrail, gate, pillar. Straight pieces end exactly at their length, so copies line up side by side. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp } = PS;
const { min, max, sin, cos, PI, round, abs, hypot, sqrt } = Math;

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
  id: 'castle', name: 'Castle wall', cat: 'Walls', style: { wonk: 0.4, tint: 0.7, grad: 0.5, edge: 0.4 },
  params: [R('l', 'Length', 1.2, 10, 0.2, 3, 'm'), R('h', 'Height', 1, 5, 0.1, 2.4, 'm'), R('d', 'Thickness', 0.3, 1.2, 0.05, 0.5, 'm'), ...PS.PLAN, R('block', 'Block size', 0.7, 2, 0.1, 1.2), R('merlons', 'Battlements', 0, 8, 1, 3), R('slits', 'Arrow slits', 0, 3, 1, 1), T('banner', 'Banner', true), S('mark', 'Banner symbol', { star: 'Star', flame: 'Flame', cross: 'Cross', bolt: 'Bolt', none: 'None' }, 'star')],
  colors: { stone: ['Blocks', '#a5a39b', 0.95], stone2: ['Second block', '#918e87', 0.95], mortar: ['Gaps', '#64615b', 1], trim: ['Base and ledge', '#bcb8ad', 0.95], hole: ['Slits', '#1f1e1d', 1], cloth: ['Banner', '#c23a3a', 0.9], gold: ['Banner symbol', '#ffcf5a', 0.6], wood: ['Banner pole', '#8f5e33', 0.9] },
  make(b, p) {
    const { l, h, d } = p, H0 = 0.3 * p.block, rows = max(3, round(h / H0)), H = h / rows, n = max(2, round(l / (0.55 * p.block))), L = l / n, m = 0.007, k = b.wonk, arm = () => {
      b.box(l - 0.012, h - 0.02, d - 0.05, { at: [0, h / 2 - 0.006, 0], mat: 'mortar', bev: 0 });
      for (let r = 0; r < rows; r++) { const base = r === 0; for (let i = r % 2 ? -1 : 0; i < n * 2; i += 2) { const a = max(0, i), c = min(n * 2, i + 2); if (c <= a) continue; const x0 = -l / 2 + a * L / 2, x1 = -l / 2 + c * L / 2, f = b.fork(); b.box(x1 - x0 - m * 2, H - m * 2, d + (base ? 0.14 : f.sym(0.018) * k), { at: [(x0 + x1) / 2, H * (r + 0.5), f.sym(0.006) * k], rot: [0, base ? 0 : f.sym(0.5) * k, 0], mat: base ? 'trim' : f.chance(0.3) ? 'stone2' : 'stone', tint: f.sym(1), bev: 0.02 * p.block }); } }
      const lh = 0.13; for (let i = 0; i < n; i++) { const f = b.fork(); b.box(L - m * 2, lh, d + 0.16, { at: [-l / 2 + L * (i + 0.5), h + lh / 2, 0], mat: 'trim', tint: f.sym(0.7), bev: 0.024 }); }
      const c = p.merlons, mw = c ? min(l / c * 0.56, 0.9) : 0, mh = min(0.62, h * 0.24); for (let i = 0; i < c; i++) { const x = -l / 2 + l / c * (i + 0.5), y = h + lh, f = b.fork(); b.box(mw, mh, d * 0.94, { at: [x, y + mh / 2 - 0.004, 0], rot: [0, f.sym(0.8) * k, 0], mat: 'stone', tint: f.sym(1), bev: 0.028 }); b.box(mw + 0.08, 0.11, d + 0.06, { at: [x, y + mh + 0.05, 0], mat: 'trim', tint: f.sym(1), top: [0.88, 0.72], bev: 0.02 }); }
      const sh = min(0.8, h * 0.36), sy = h * 0.56, slots = p.slits, z = d / 2 + 0.012 * k; for (const s of [0, 180]) b.group([0, 0, 0], [0, s, 0], () => { for (let i = 0; i < slots; i++) { const x = -l / 2 + l / slots * (i + 0.5) + (p.banner && slots % 2 && i === (slots - 1) / 2 ? l * 0.22 * (s ? -1 : 1) : 0); b.box(0.36, sh + 0.24, 0.03, { at: [x, sy, z], mat: 'trim', bev: 0.012, back: false }); b.decal([[-0.045, -sh / 2], [0.045, -sh / 2], [0.045, sh / 2], [-0.045, sh / 2]], { at: [x, sy, z + 0.0165], mat: 'hole' }); b.decal([[-0.11, -0.035], [0.11, -0.035], [0.11, 0.035], [-0.11, 0.035]], { at: [x, sy + 0.04, z + 0.018], mat: 'hole' }); } });
      if (p.banner) { const w = min(0.62, l * 0.24), bl = h * 0.58, y = h * 0.9, zb = d / 2 + 0.075, x = slots % 2 ? -l * 0.14 : 0, V = [], F = [], N = 4 + b.detail * 3; b.cyl(0.022, w + 0.16, b.seg(8, 6), { at: [x, y, zb], rot: [0, 0, 90], mat: 'wood', bev: 0.005 }); for (const s of [-1, 1]) b.box(0.03, 0.05, 0.12, { at: [x + s * w * 0.36, y, zb - 0.045], mat: 'wood', bev: 0.006 });
        for (let i = 0; i <= N; i++) { const t = i / N, z2 = zb + 0.026 + sin(t * 4.2) * 0.022; for (const u of [-1, 0, 1]) V.push([x + u * w / 2, y + 0.02 - bl * t + (i === N && u === 0 ? w * 0.28 : 0), z2]); } for (const u of V.slice()) V.push([u[0], u[1], u[2] - 0.012]); const o = (N + 1) * 3; for (let i = 0; i < N; i++) { for (let j = 0; j < 2; j++) { const a = i * 3 + j; F.push({ v: [a + 3, a + 4, a + 1, a] }, { v: [o + a, o + a + 1, o + a + 4, o + a + 3] }); } F.push({ v: [i * 3 + 2, i * 3 + 5, o + i * 3 + 5, o + i * 3 + 2].reverse() }, { v: [i * 3, i * 3 + 3, o + i * 3 + 3, o + i * 3] }); } b.push(V, F, { mat: 'cloth', smooth: 60 });
        const gy = y + 0.02 - bl * 0.42, gz = zb + 0.026 + sin(0.42 * 4.2) * 0.022; if (PS.marks[p.mark]) PS.marks[p.mark].forEach(g => b.extrude(g.map(v => [v[0] * w * 0.6, v[1] * w * 0.6]), 0.014, { at: [x, gy, gz + 0.004], rot: [-1, 0, 0], mat: 'gold', bev: 0.003, back: false })); }
    };
    PS.run(b, p, l, d * 0.72, arm, () => { const s = d * 1.44; pillar(b, s, h + 0.13 + (p.merlons ? min(0.62, h * 0.24) : 0), { mat: 'stone', cap: 'trim', top: 'pyramid' }); });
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
  id: 'hedge', name: 'Hedge', cat: 'Walls', style: { wonk: 0.6, tint: 0.8, grad: 0.6 },
  params: [R('l', 'Length', 0.6, 10, 0.1, 2, 'm'), R('h', 'Height', 0.4, 2.6, 0.1, 1.1, 'm'), R('d', 'Thickness', 0.3, 1.2, 0.05, 0.55, 'm'), ...PS.PLAN, R('lumpy', 'Lumpiness', 0, 1, 0.05, 0.5), R('leaves', 'Leaves', 0, 2, 0.1, 1), R('flowers', 'Flowers', 0, 20, 1, 7), T('box', 'Planter', false)],
  colors: { bush: ['Hedge', '#5f8f3a', 0.95], leaf: ['Leaves', '#7fb04a', 0.9], flower: ['Flowers', '#f4708f', 0.8], heart: ['Flower centers', '#ffd84f', 0.8], wood: ['Planter', '#b07a45', 0.9], woodDark: ['Grain', '#55341b', 0.95], soil: ['Soil', '#5a3d28', 1] },
  make(b, p) {
    const { l, d } = p, y0 = p.box ? 0.3 : 0, h = p.h - y0 * 0.4, bush = (w, K) => {
      const q = b.fork(70 + K), sd = b.seed + K * 17, nx = max(2, round(w / d * (2 + b.detail))), ny = max(2, round(h / d * (2 + b.detail))), nz = 2 + b.detail, V = [], F = [], key = new Map(), am = p.lumpy * 0.13 * min(1, d * 1.6), surf = [];
      const put = (x, y, z) => { const id = [x, y, z].map(v => round(v * 1e4)).join(); if (key.has(id)) return key.get(id); let X = x * w / 2, Y = (y + 1) / 2 * h, Z = z * d / 2; const ex = abs(z), ey = max(0, y), k = 1 - 0.16 * ex ** 6 * ey ** 6; Z *= k; Y -= h * 0.05 * ex ** 6 * ey ** 6; const e = abs(x) > 0.999 ? 0 : 1, N = PS.noise(X * 3.4 + 7, Y * 3.4, Z * 3.4, sd) * am; Z += (y > -0.999 ? e : 0) * (z ? Math.sign(z) * abs(z) ** 3 * N : 0); if (y > 0) Y += N * y ** 3 * e; X = clamp(X, -w / 2, w / 2); key.set(id, V.length); V.push([X, y <= -0.999 ? 0 : Y, Z]); return V.length - 1; };
      const face = (f, nu, nv, flip) => { for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => put(...f(u / nu * 2 - 1, v / nv * 2 - 1))); const v = flip ? c.reverse() : c; F.push({ v }); surf.push(v); } };
      face((u, v) => [u, v, 1], nx, ny); face((u, v) => [u, v, -1], nx, ny, 1); face((u, v) => [u, 1, -v], nx, nz); face((u, v) => [1, v, -u], nz, ny); face((u, v) => [-1, v, u], nz, ny); F.push({ v: [put(-1, -1, -1), put(1, -1, -1), put(1, -1, 1), put(-1, -1, 1)] });
      b.push(V, F, { at: [0, y0, 0], mat: 'bush', smooth: 180 });
      const spot = () => { const v = surf[Math.floor(q.next() * (nx * ny * 2 + nx * nz))], a = q.next(), c = q.next(), L = (u, w2, t) => [0, 1, 2].map(i => lerp(V[u][i], V[w2][i], t)), P0 = L(v[0], v[1], a), P1 = L(v[3], v[2], a), P = [0, 1, 2].map(i => lerp(P0[i], P1[i], c)), N = PS.norm(PS.cross(PS.sub(V[v[1]], V[v[0]]), PS.sub(V[v[3]], V[v[0]]))); return [[P[0], P[1] + y0, P[2]], [Math.acos(clamp(N[1], -1, 1)) * 180 / PI, Math.atan2(N[0], N[2]) * 180 / PI, 0]]; }; // local y points out of the hedge
      const n = round((w * h * 2 + w * d) * 26 * p.leaves * [0.4, 1, 1.8][b.detail]); for (let i = 0; i < n; i++) { const [P, rot] = spot(), s = q.range(0.06, 0.11); if (abs(P[0]) > w / 2 - 0.05) continue; b.group(P, rot, () => b.group([0, -0.006, 0], [0, q.range(0, 360), 0], () => leaf(b, s * 0.9, { rot: [68, 0, 0], mat: 'leaf', tint: q.sym(1), smooth: 20 }))); }
      for (let i = 0; i < p.flowers; i++) { const [P, rot] = spot(), s = q.range(0.035, 0.055); if (abs(P[0]) > w / 2 - 0.06) continue; b.group(P, rot, () => { b.lathe([[s * 0.35, 0.005], [s * 1.25, 0.03], [s * 0.9, 0.042], [0, 0.026]], 10, { mat: 'flower', caps: 'bottom', smooth: 50, rFn: (t, y, R0, r, j) => R0 * (r && r < 3 && j % 2 ? 0.68 : 1), tint: q.sym(0.6) }); b.lathe([[s * 0.34, 0.024], [s * 0.26, 0.05], [0, 0.056]], 6, { mat: 'heart', caps: false }); }); }
      if (p.box) { const B = 0.36, D = d + 0.1; b.box(w - 0.06, 0.05, D - 0.08, { at: [0, B - 0.05, 0], mat: 'soil', bev: 0 }); for (const s of [0, 180]) b.group([0, 0, 0], [0, s, 0], () => { for (let i = 0; i < 2; i++) b.plank(w, B / 2 * 0.96, 0.04, { at: [0, B / 2 * (i + 0.5), D / 2 - 0.02], both: true }); }); for (const s of [1, -1]) b.box(0.04, B, D - 0.08, { at: [s * (w / 2 - 0.022), B / 2, 0], mat: 'wood', bev: 0.008 }); for (const s of [1, -1]) for (const z of [1, -1]) b.box(0.08, B + 0.03, 0.05, { at: [s * (w / 2 - 0.04), (B + 0.03) / 2, z * (D / 2 + 0.016)], mat: 'wood', bev: 0.01, tint: -0.8 }); }
    };
    PS.run(b, p, l, (d + (p.box ? 0.12 : 0)) / 2 * 0.98, K => bush(l, K), () => bush(d + (p.box ? 0.1 : 0.02), 3));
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
})();
