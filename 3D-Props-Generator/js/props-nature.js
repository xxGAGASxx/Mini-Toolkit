/* Nature: rock, crystals, log, stump, mushroom, tree, pine, bush, cactus, flowers */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, norm } = PS;
const { min, max, sin, cos, PI, round, abs } = Math;

/* Chunky stone made of cut planes. Used by several props. */
PS.rock = (b, q, r, h, cuts, mat, o) => {
  o = o || {};
  const P = [], sharp = o.sharp == null ? 0.5 : o.sharp;
  for (let i = 0; i < cuts; i++) { const y = 1 - 2 * (i + 0.5) / cuts, a = i * 2.399963 + q.sym(0.5), c = Math.sqrt(1 - y * y); const n = norm([cos(a) * c + q.sym(0.22), y + q.sym(0.22), sin(a) * c + q.sym(0.22)]); P.push([n[0], n[1], n[2], 1 * q.range(lerp(0.88, 0.62, sharp), 1)]); }
  P.push([0, -1, 0, 0.72]);
  return b.hull(P, Object.assign({ bev: b.detail ? 0.055 / Math.max(b.soft, 0.3) * b.soft : 0, size: 3, mat, tint: q.sym(1), scale: [r, h, r * (o.dz || 1)], smooth: 40 }, o));
};

prop({
  id: 'rock', name: 'Rocks', cat: 'Nature', style: { wonk: 0.5, tint: 0.4, grad: 0.55, edge: 0.45 },
  params: [R('r', 'Radius', 0.2, 2, 0.05, 0.8, 'm'), R('h', 'Height', 0.2, 2.5, 0.05, 0.9, 'm'), R('cuts', 'Facets', 6, 30, 1, 15), R('sharp', 'Irregularity', 0, 1, 0.05, 0.5), R('count', 'Rocks', 1, 8, 1, 3), S('cover', 'Cover', { none: 'None', moss: 'Moss', snow: 'Snow' }, 'none'), T('pebbles', 'Pebbles', true)],
  colors: { stone: ['Stone', '#8b9196', 0.95], moss: ['Moss', '#7fa443', 0.95], snow: ['Snow', '#f3f8fc', 0.8] },
  make(b, p) {
    const q = b.fork(), put = (x, z, r, h, turn) => b.group([x, h * 0.66, z], [q.sym(8), turn, q.sym(8)], () => {
      const R0 = PS.rock(b, q, r, h, p.cuts, 'stone', { sharp: p.sharp, dz: q.range(0.75, 1.1) });
      if (p.cover !== 'none') { // the same solid, slightly larger, kept only where it faces up
        const c = R0.V.reduce((s, v) => PS.add(s, v), [0, 0, 0]).map(v => v / R0.V.length), top = Math.max(...R0.V.map(v => v[1])), lo = top - h * 0.5, V = R0.V.map(v => { const t = PS.clamp((v[1] - lo) / (top - lo), 0, 1), k = 1.0 + 0.07 * t; return [c[0] + (v[0] - c[0]) * (t > 0 ? k : 0.96), v[1] + (t > 0 ? 0.05 * h * t : -0.03 * h), c[2] + (v[2] - c[2]) * (t > 0 ? k : 0.96)]; });
        const keep = R0.F.filter(f => f.v.some(i => R0.V[i][1] > lo)).map(f => ({ v: f.v.slice(), e: f.e, s: p.cover })); const m = b.m; b.m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; b.push(V, keep, { mat: p.cover, smooth: 60, tint: q.sym(0.6) }); b.m = m;
      }
    });
    put(0, 0, p.r, p.h * 0.72, q.range(0, 360)); let a = q.range(0, 6.28);
    for (let i = 1; i < p.count; i++) { const s = q.range(0.3, 0.58) * (i > 3 ? 0.7 : 1); a += q.range(1.5, 2.6); const d = p.r * (0.86 + s * 0.55); put(cos(a) * d, sin(a) * d, p.r * s, p.h * s * q.range(0.6, 0.85), q.range(0, 360)); }
    if (p.pebbles) for (let i = 0; i < 5; i++) { const s = p.r * q.range(0.06, 0.12), t = q.range(0, 6.28), d = p.r * q.range(1.1, 1.6); b.group([cos(t) * d, s * 0.45, sin(t) * d], [q.sym(20), q.range(0, 360), 0], () => PS.rock(b, q, s, s * 0.8, 8, 'stone', { bev: 0 })); }
    // Rest on the ground: flatten anything that pokes through
    PS.drop(b); const lift = p.h * 0.05; for (const x of b.parts) for (const v of x.V) v[1] = max(0, v[1] - lift);
  }
});

prop({
  id: 'crystal', name: 'Crystals', cat: 'Nature', style: { wonk: 0.5, grad: 0.5, edge: 0.6, tint: 0.7 },
  params: [R('h', 'Height', 0.3, 3, 0.1, 1.2, 'm'), R('count', 'Crystals', 1, 16, 1, 8), R('r', 'Thickness', 0.06, 0.3, 0.01, 0.15), R('sides', 'Sides', 4, 8, 1, 6), R('spread', 'Spread', 0, 60, 1, 32, '°'), R('tip', 'Tip length', 0.1, 0.6, 0.05, 0.28), T('rock', 'Rock base', true)],
  colors: { crystal: ['Crystals', '#58c8f2', 0.15, 0, 0.35], core: ['Second color', '#8f7bf0', 0.15, 0, 0.35], stone: ['Rock', '#6f7280', 0.95] },
  make(b, p) {
    const q = b.fork(), n = p.count;
    for (let i = 0; i < n; i++) {
      const k = i ? q.range(0.35, 0.78) * (1 - i / n * 0.3) : 1, H = p.h * k, r = p.h * p.r * (0.45 + k * 0.55), a = i * 2.4 + q.sym(0.4), tilt = i ? p.spread * (0.45 + 0.55 * i / n) * q.range(0.75, 1.15) : q.sym(4) * b.wonk, d = i ? p.h * p.r * (0.6 + 1.1 * i / n) : 0;
      b.group([sin(a) * d, -r * 0.2, cos(a) * d], [tilt, a * 180 / PI, 0], () => { const P = [], m = p.sides, tp = H * p.tip; for (let j = 0; j < m; j++) { const t = PI * 2 * (j + q.sym(0.12)) / m; P.push([cos(t), 0.02, sin(t), r * q.range(0.82, 1.05)].map((v, u) => v)); const s = tp * q.range(0.8, 1.3), nn = norm([cos(t) * s, r, sin(t) * s]); P.push([...nn, nn[1] * H * q.range(0.95, 1)]); } P.push([0, -1, 0, 0]); P.forEach(v => { const l = Math.hypot(v[0], v[1], v[2]); v[0] /= l; v[1] /= l; v[2] /= l; }); b.hull(P, { rot: [0, q.range(0, 60), 0], bev: b.detail ? r * 0.06 : 0, size: p.h * 2, mat: q.chance(0.28) && i ? 'core' : 'crystal', tint: q.sym(1), smooth: 8 }); });
    }
    if (p.rock) { const m = 7; for (let i = 0; i < m; i++) { const a = PI * 2 * i / m + q.sym(0.3), s = p.h * p.r * q.range(0.75, 1.25), d = p.h * p.r * 1.65; b.group([cos(a) * d, s * 0.3, sin(a) * d], [q.sym(15), q.range(0, 360), q.sym(15)], () => PS.rock(b, q, s, s * 0.7, 10, 'stone')); } }
    for (const x of b.parts) for (const v of x.V) v[1] = max(0, v[1]);
  }
});

/* Bark cross-section with ridges and a lumpy outline. */
const bark = (b, k, sd) => (t, y, R, i, j) => R * (1 + PS.noise(sin(t) * 1.6 + sd, y * 1.1, cos(t) * 1.6, b.seed) * 0.12 * b.wonk * 1.4 + (j % 2 ? -0.05 : 0.03) * k);
const ringsOf = (b, r, n, o) => { // growth rings on a cut face, +z
  const k = b.seg(14, 9); b.decal(PS.circle(r, k), Object.assign({}, o, { mat: 'cut' }));
  if (!b.detail) return; for (let i = 0; i < n; i++) { const a = r * (1 - (i + 0.6) / (n + 0.4)), w = r * 0.045, V = [], F = []; for (let j = 0; j < k; j++) { const t = PI * 2 * j / k; V.push([cos(t) * a, sin(t) * a, 0.0015], [cos(t) * (a - w), sin(t) * (a - w), 0.0015]); } for (let j = 0; j < k; j++) { const u = j * 2, v = (j + 1) % k * 2; F.push({ v: [u, v, v + 1, u + 1] }); } b.push(V, F, Object.assign({ over: true }, o, { mat: 'ring' })); }
};

prop({
  id: 'log', name: 'Fallen log', cat: 'Nature', style: { wonk: 0.6, grad: 0.5 },
  params: [R('l', 'Length', 0.6, 5, 0.1, 2.2, 'm'), R('r', 'Radius', 0.1, 0.7, 0.02, 0.28, 'm'), R('ridges', 'Bark ridges', 0, 2, 0.1, 1), R('stubs', 'Branch stubs', 0, 5, 1, 2), R('rings', 'Growth rings', 0, 5, 1, 3), T('hollow', 'Hollow', false), T('moss', 'Moss', true), R('pile', 'Logs in the pile', 1, 6, 1, 1)],
  colors: { bark: ['Bark', '#7a5236', 0.95], cut: ['Cut wood', '#e0b57c', 0.9], ring: ['Growth rings', '#b98450', 0.9], moss: ['Moss', '#86a845', 0.95], inside: ['Inside', '#3f2818', 1] },
  make(b, p) {
    const { l, r } = p, one = K => {
      const q = b.fork(), seg = b.seg(16, 10) & ~1, m = [3, 5, 9][b.detail], sd = q.range(0, 50), f = bark(b, p.ridges, sd), P = [], c = r * 0.09; P.push([r * 0.93, -l / 2]); for (let i = 0; i <= m; i++) P.push([r, lerp(-l / 2 + c, l / 2 - c, i / m)]); P.push([r * 0.93, l / 2]);
      b.lathe(P, seg, { rot: [90, 0, 0], mat: 'bark', caps: false, smooth: 48, rFn: f, tint: q.sym(1) });
      for (const s of [1, -1]) { const e = b.lathe([[r * 0.93, 0], [r * 0.83, 0]], seg, { at: [0, 0, s * l / 2], rot: [90, 0, 0], mat: 'bark', caps: false, rFn: (t, y, R, i, j) => f(t, s * l / 2, r * 0.93, 0, j) * R / (r * 0.93) }); if (s < 0) e.F.forEach(g => g.v.reverse());
        b.group([0, 0, s * (l / 2 - (p.hollow ? 0 : 0.0))], [0, s < 0 ? 180 : 0, 0], () => { if (p.hollow) { b.lathe([[r * 0.86, 0], [r * 0.62, 0], [r * 0.6, -l * 0.3]], b.seg(14, 9), { rot: [90, 0, 0], mat: 'cut', caps: false, smooth: 30, slot: i => i ? 'inside' : 'cut' }); b.decal(PS.circle(r * 0.61, b.seg(14, 9)), { at: [0, 0, -l * 0.3], mat: 'inside' }); } else ringsOf(b, r * 0.86, p.rings, { at: [0, 0, 0.001] }); }); }
      for (let i = 0; i < p.stubs; i++) { const a = q.range(-100, 100), z = q.sym(l * 0.36), s = r * q.range(0.22, 0.36), L = r * q.range(0.35, 0.8); b.group([0, 0, z], [0, 0, a], () => b.group([0, r * 0.88, 0], [q.sym(35), 0, 0], () => { b.lathe([[s * 1.35, -r * 0.1], [s, r * 0.12], [s * 0.9, L]], b.seg(9, 6), { mat: 'bark', caps: false, smooth: 60, tint: q.sym(1) }); b.decal(PS.circle(s * 0.9, b.seg(9, 6)), { rot: [-90, 0, 0], at: [0, L, 0], mat: 'cut' }); })); }
      if (p.moss && K === 0) for (let i = 0; i < 3; i++) { const z = q.sym(l * 0.36), L = l * q.range(0.1, 0.2), w = q.range(28, 48), N = b.detail + 2, V = [], F = [], a0 = q.sym(30); for (let u = 0; u <= N; u++) for (let v = 0; v <= N; v++) { const x = u / N * 2 - 1, y = v / N * 2 - 1, k = Math.sqrt(max(0, 1 - y * y * 0.85)), e = max(abs(x), abs(y)) > 0.99 ? -0.05 : 0.085 + PS.noise(u * 1.3, v * 1.3, i, b.seed) * 0.03, t = (a0 + x * w * k) * PI / 180; const Z = z + y * L; const R1 = r * (1.02 + e); V.push([sin(t) * R1, cos(t) * R1, Z]); } for (let u = 0; u < N; u++) for (let v = 0; v < N; v++) { const g = u * (N + 1) + v; F.push({ v: [g, g + 1, g + N + 2, g + N + 1] }); } b.push(V, F, { mat: 'moss', smooth: 80, tint: q.sym(1) }); }
    };
    let n = 1; while (n * (n + 1) / 2 < p.pile) n++; let k = 0; const D = r * 2.02; for (let y = 0; y < n && k < p.pile; y++) for (let i = 0; i < n - y && k < p.pile; i++, k++) { const q = b.fork(); b.group([(i - (n - y - 1) / 2) * D, r + y * D * 0.866, q.sym(l * 0.05) * b.wonk], [0, q.sym(2) * b.wonk, 0], () => one(p.pile > 1 ? (y === n - 1 ? 0 : 1) : 0)); }
    PS.drop(b);
  }
});

prop({
  id: 'stump', name: 'Tree stump', cat: 'Nature', style: { wonk: 0.6, grad: 0.55 },
  params: [R('h', 'Height', 0.2, 1.4, 0.05, 0.5, 'm'), R('r', 'Radius', 0.15, 0.9, 0.02, 0.38, 'm'), R('roots', 'Roots', 3, 9, 1, 6), R('flare', 'Root spread', 0.2, 1.4, 0.05, 0.8), R('rings', 'Growth rings', 0, 6, 1, 4), R('slant', 'Slanted cut', 0, 1, 0.05, 0.25), T('axe', 'Axe in the stump', true), T('shroom', 'Mushrooms', true)],
  colors: { bark: ['Bark', '#80563a', 0.95], cut: ['Cut wood', '#e6bd85', 0.9], ring: ['Growth rings', '#bd8a55', 0.9], shroom: ['Mushroom caps', '#e0563f', 0.6], stem: ['Stems', '#f3e6cd', 0.9], steel: ['Axe head', '#b7bfc6', 0.3, 0.85], wood: ['Axe handle', '#b27a42', 0.85] },
  make(b, p) {
    const { h, r } = p, q = b.fork(), n = p.roots, seg = max(b.seg(18, 12), n * [2, 3, 4][b.detail]), sd = q.range(0, 40), ph = q.range(0, 6.28), J = Array.from({ length: n }, () => q.range(0.7, 1.25));
    const root = t => { const u = (((t + ph) / (PI * 2) * n) % n + n) % n, i = Math.floor(u), k = 0.5 + 0.5 * cos((u - i - 0.5) * PI * 2); return Math.pow(max(0, k), 1.7) * J[i % n]; }, ys = b.detail ? [0, 0.07, 0.2, 0.42, 0.7, 1] : [0, 0.2, 0.5, 1];
    const rF = (t, y, R) => { const f = y / h; return R * (1 + PS.noise(sin(t) * 1.5 + sd, y * 2 / r * 0.4, cos(t) * 1.5, b.seed) * 0.16 * b.wonk) + root(t) * p.flare * r * Math.pow(max(0, 1 - f * 1.25), 2.6) * 1.15; }, tx = p.slant * 0.45;
    const yF = (t, y) => y + (y > h * 0.6 ? cos(t) * r * tx * (y / h - 0.6) / 0.4 * -1 : 0) + (y > 0 && y < h * 0.4 ? -root(t) * h * 0.06 : 0);
    const P = ys.map(y => [r * lerp(1.08, 0.92, y), y * h]); P.push([r * 0.86, h * 1.015]); P.push([r * 0.78, h * 1.0]); b.lathe(P, seg, { mat: 'bark', caps: false, smooth: 55, rFn: rF, yFn: yF, tint: 0 });
    b.group([0, h, 0], [Math.atan(tx) * 180 / PI, 0, 0], () => b.group([0, 0.002, 0], [-90, 0, 0], () => ringsOf(b, r * 0.83, p.rings, {})));
    if (p.axe) b.group([r * 0.12, h + 0.02, 0], [0, 28, 0], () => b.group([0, 0, 0], [0, 0, 38], () => { const s = 0.2; b.hull([[1, 0, 0, s * 0.62], [-1, 0, 0, s * 0.62], ...[[0.0, 0.0]].flatMap(() => [norm([0, 0.0, 1]).concat(0.026), norm([0, 0, -1]).concat(0.026), norm([0, -0.2, 1]).concat(0.03), norm([0, -0.2, -1]).concat(0.03)]), [0, 1, 0, s * 0.95], [0, -1, 0, s * 0.12], [...norm([1, -0.35, 0]), s * 0.48], [...norm([-1, -0.35, 0]), s * 0.48]], { at: [0, 0.02, 0], mat: 'steel', bev: 0.005, size: 1, smooth: 30 }); const L = 0.62; b.sweep([[-0.08, s * 0.66, 0], [L * 0.35, s * 0.68, 0], [L * 0.75, s * 0.62, 0], [L, s * 0.7, 0]], 0.019, b.seg(7, 5), { mat: 'wood', wide: 0.8 }); }));
    if (p.shroom) for (let i = 0; i < 4; i++) { const a = -0.5 + i * 0.42 + q.sym(0.12), s = r * q.range(0.12, 0.22), t = a, R0 = rF(t, h * 0.06, r) + s * 0.4; b.group([sin(t) * R0, 0, cos(t) * R0], [q.sym(10), 0, q.sym(10)], () => { const H = s * q.range(1.2, 2); b.cyl(s * 0.32, H, b.seg(8, 6), { at: [0, H / 2, 0], r2: s * 0.24, mat: 'stem', bev: 0 }); b.lathe([[s * 0.25, H * 0.93], [s * 0.9, H * 0.9], [s, H], [s * 0.72, H + s * 0.42], [s * 0.3, H + s * 0.6], [0, H + s * 0.64]], b.seg(10, 7), { mat: 'shroom', caps: false, smooth: 75, slot: k => k ? 'shroom' : 'stem' }); }); }
  }
});

prop({
  id: 'mushroom', name: 'Giant mushroom', cat: 'Nature', style: { wonk: 0.5, grad: 0.45 },
  params: [R('h', 'Height', 0.3, 3, 0.1, 1.2, 'm'), R('cap', 'Cap radius', 0.2, 1.6, 0.05, 0.62, 'm'), R('dome', 'Cap height', 0.2, 1.2, 0.05, 0.65), R('stem', 'Stem thickness', 0.06, 0.4, 0.02, 0.18), R('spots', 'Spots', 0, 16, 1, 9), R('count', 'Mushrooms', 1, 5, 1, 3), T('gills', 'Gills', true)],
  colors: { cap: ['Cap', '#d9483b', 0.55], spot: ['Spots', '#fff2dd', 0.8], stem: ['Stem', '#f0dfc2', 0.9], gill: ['Gills', '#d9b792', 0.95] },
  make(b, p) {
    const q = b.fork(), one = (H, R0) => {
      const f = b.fork(), sg = b.seg(18, 10), sr = H * p.stem * 0.62, bend = f.sym(0.12) * H * b.wonk, D = R0 * p.dome, y = H - D * 0.75, A = [], n = 3 + b.detail * 2, tilt = [f.sym(9) * b.wonk, 0, -bend / H * 80]; for (let i = 0; i <= n; i++) { const t = i / n; A.push([bend * t * t, y * 1.04 * t, 0]); } b.sweep(A, t => sr * (1.35 - 0.55 * t + (t < 0.05 ? 0.25 : 0)), b.seg(10, 7), { mat: 'stem' });
      b.group([bend, y, 0], tilt, () => {
        const m = [4, 6, 10][b.detail], P = [[sr * 0.6, R0 * 0.05], [R0 * 0.8, -R0 * 0.03], [R0 * 0.95, -R0 * 0.05], [R0, R0 * 0.02]], S0 = ['gill', 'cap', 'cap', 'cap'], prof = a => [cos(a) * R0, R0 * 0.02 + sin(a) * D]; for (let i = 1; i <= m; i++) { const a = PI / 2 * i / m; const v = prof(a); P.push([i === m ? 0 : v[0], v[1]]); S0.push('cap'); } b.lathe(P, sg, { mat: 'cap', caps: false, smooth: 70, slot: i => S0[i], rFn: (t, Y, R) => R * (1 + PS.noise(sin(t) * 1.3 + f.a % 7, 0, cos(t) * 1.3, b.seed) * 0.07 * b.wonk) });
        if (p.gills && b.detail) { const g = 12 * b.detail; for (let i = 0; i < g; i++) b.group([0, 0, 0], [0, i / g * 360, 0], () => b.push([[0, R0 * 0.045, sr], [0, -R0 * 0.035, sr * 1.6], [0, -R0 * 0.07, R0 * 0.6], [0, -R0 * 0.03, R0 * 0.8]].flatMap(v => [[-0.006, v[1], v[2]], [0.006, v[1], v[2]]]), [{ v: [0, 2, 4, 6] }, { v: [7, 5, 3, 1] }, { v: [2, 3, 5, 4] }, { v: [4, 5, 7, 6] }], { mat: 'gill', smooth: 20 })); }
        for (let i = 0; i < p.spots; i++) { const a = i ? lerp(1.15, 0.22, Math.sqrt(i / p.spots)) : 1.45, t = i * 2.4 + f.sym(0.3), v = prof(a), s = R0 * f.range(0.08, 0.17), nn = norm([cos(a) / R0, sin(a) / D, 0]), el = Math.acos(nn[1]) * 180 / PI; b.group([sin(t) * v[0] * 0.975, v[1] * 0.985, cos(t) * v[0] * 0.975], [el, t * 180 / PI, 0], () => b.lathe([[s, -s * 0.12], [s * 0.8, s * 0.16], [s * 0.35, s * 0.27]], b.seg(8, 6), { mat: 'spot', caps: 'top', smooth: 60 })); }
      });
    };
    one(p.h, p.cap); let a = q.range(0, 6); for (let i = 1; i < p.count; i++) { a += q.range(1.7, 2.5); const k = q.range(0.32, 0.6), d = p.cap * (0.75 + k * 0.6); b.group([sin(a) * d, 0, cos(a) * d], [0, q.range(0, 360), 0], () => one(p.h * k, p.cap * k)); }
    for (const x of b.parts) for (const v of x.V) v[1] = max(0, v[1]);
  }
});

/* Clump of leaves: a lumpy ball with facets shaped by noise. */
const clump = (b, r, o) => { const sd = b.fork().int(0, 999), n = 3 + b.detail; b.pillow(r * 2, r * 1.8, r * 2, n, Object.assign({ round: 1, smooth: o.flat ? 25 : 180, fn: v => { const k = 1 + PS.noise(v[0] / r * 1.6, v[1] / r * 1.6, v[2] / r * 1.6, sd) * 0.26 * (0.4 + (o.lumpy == null ? 0.6 : o.lumpy)); v[0] *= k; v[1] *= k * (v[1] < 0 ? 0.78 : 1); v[2] *= k; } }, o)); };

prop({
  id: 'tree', name: 'Tree', cat: 'Nature', style: { wonk: 0.6, grad: 0.55, tint: 0.7, edge: 0.3 },
  params: [R('h', 'Height', 1, 8, 0.1, 3.2, 'm'), R('trunk', 'Trunk thickness', 0.5, 2, 0.05, 1), R('crown', 'Crown size', 0.4, 1.8, 0.05, 1), R('clumps', 'Leaf clumps', 0, 14, 1, 7), R('lumpy', 'Leaf shape', 0, 1, 0.05, 0.6), R('branches', 'Branches', 0, 8, 1, 4), R('bend', 'Trunk bend', 0, 1, 0.05, 0.4), R('fruit', 'Fruit', 0, 24, 1, 0), T('roots', 'Roots', true)],
  colors: { bark: ['Bark', '#8a5c3c', 0.95], leaf: ['Leaves', '#6fa83f', 0.9], leaf2: ['Second leaves', '#8cbf4a', 0.9], fruit: ['Fruit', '#e2453a', 0.4] },
  make(b, p) {
    const { h } = p, q = b.fork(), r = h * 0.05 * p.trunk, th = h * (p.clumps ? 0.62 : 0.86), dir = q.range(0, 6.28), bow = p.bend * h * 0.11, n = 4 + b.detail * 2, at = t => { const k = sin(t * PI * 0.9) * bow; return [cos(dir) * k, th * t, sin(dir) * k]; }, A = []; for (let i = 0; i <= n; i++) A.push(at(i / n));
    b.sweep(A, t => r * (1 + 0.75 * Math.pow(1 - t, 5) - 0.5 * t), b.seg(10, 7), { mat: 'bark', smooth: 70 }); if (p.roots) for (let i = 0; i < 5; i++) { const a = i * PI * 2 / 5 + q.sym(0.3), L = r * q.range(1.9, 2.7); b.sweep([[0, r * 1.15, 0], [sin(a) * L * 0.5, r * 0.6, cos(a) * L * 0.5], [sin(a) * L, -r * 0.1, cos(a) * L]], t => r * lerp(0.62, 0.2, t), b.seg(7, 5), { mat: 'bark' }); }
    const tips = [[...at(1), 1]]; for (let i = 0; i < p.branches; i++) { const t = lerp(p.clumps ? 0.55 : 0.4, 0.95, (i + 0.5) / p.branches), o = at(t), a = i * 2.4 + q.sym(0.4), L = h * q.range(0.16, 0.25) * p.crown * (p.clumps ? 1 : 1.5), u = q.range(0.55, 1.0), e = [o[0] + sin(a) * L, o[1] + L * u, o[2] + cos(a) * L]; b.sweep([o, [lerp(o[0], e[0], 0.5), lerp(o[1], e[1], 0.38), lerp(o[2], e[2], 0.5)], e], s => r * lerp(0.42, 0.14, s) * (1.25 - t * 0.35), b.seg(6, 4), { mat: 'bark' }); if (!p.clumps) for (const s of [1, -1]) { const m = [lerp(o[0], e[0], 0.6), lerp(o[1], e[1], 0.55), lerp(o[2], e[2], 0.6)]; b.sweep([m, [m[0] + sin(a + s * 0.8) * L * 0.4, m[1] + L * 0.42, m[2] + cos(a + s * 0.8) * L * 0.4]], s2 => r * lerp(0.17, 0.05, s2), 4, { mat: 'bark' }); } tips.push([...e, 0.72]); }
    const top = at(1), C = []; for (let i = 0; i < p.clumps; i++) { let c, s; if (i < tips.length) { const v = tips[i]; c = [v[0], v[1] + (i ? 0 : h * 0.1), v[2]]; s = v[3]; } else { const a = i * 2.4, R1 = h * 0.15 * p.crown; c = [top[0] + sin(a) * R1, top[1] + h * q.range(0.0, 0.18), top[2] + cos(a) * R1]; s = q.range(0.55, 0.8); } const R0 = h * 0.21 * p.crown * s * q.range(0.9, 1.12); C.push([c, R0]); b.group(c, [q.sym(20), q.range(0, 360), q.sym(20)], () => clump(b, R0, { mat: i % 3 === 1 ? 'leaf2' : 'leaf', tint: q.sym(1), lumpy: p.lumpy })); }
    if (C.length) for (let i = 0; i < p.fruit; i++) { const [c, R0] = C[i % C.length], a = q.range(0, 6.28), u = q.range(-0.5, 0.35), k = Math.sqrt(1 - u * u), s = h * 0.017; PS.ball(b, s, { at: [c[0] + sin(a) * k * R0 * 0.98, c[1] + u * R0 * 0.8, c[2] + cos(a) * k * R0 * 0.98], mat: 'fruit', rings: 4 + b.detail, seg: 8, tint: q.sym(1) }); }
    for (const x of b.parts) for (const v of x.V) v[1] = max(0, v[1]);
  }
});

prop({
  id: 'pine', name: 'Pine tree', cat: 'Nature', style: { wonk: 0.5, grad: 0.55, tint: 0.6, edge: 0.4 },
  params: [R('h', 'Height', 0.8, 9, 0.1, 3.4, 'm'), R('w', 'Width', 0.2, 0.8, 0.02, 0.42), R('tiers', 'Layers', 2, 9, 1, 5), R('points', 'Branch tips', 6, 16, 1, 9), R('droop', 'Droop', 0, 1, 0.05, 0.5), R('bare', 'Bare trunk', 0.05, 0.5, 0.01, 0.16), T('snow', 'Snow', false), T('star', 'Star on top', false)],
  colors: { bark: ['Bark', '#7a4f33', 0.95], leaf: ['Needles', '#3f8052', 0.9], under: ['Underside', '#2c5c40', 0.95], snow: ['Snow', '#f4f9fc', 0.8], star: ['Star', '#ffd044', 0.35, 0.3, 0.8] },
  make(b, p) {
    const { h } = p, W = h * p.w / 2, y0 = h * p.bare, n = p.tiers, q = b.fork(), seg = p.points * 2; b.cyl(h * 0.045, y0 + h * 0.25, b.seg(9, 6), { at: [0, (y0 + h * 0.25) / 2, 0], r2: h * 0.026, mat: 'bark', bev: 0 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + q.sym(0.3); b.sweep([[0, h * 0.05, 0], [sin(a) * h * 0.05, h * 0.02, cos(a) * h * 0.05], [sin(a) * h * 0.085, -h * 0.008, cos(a) * h * 0.085]], t => h * lerp(0.026, 0.01, t), 5, { mat: 'bark' }); }
    const H = h - y0, step = H / (n + 0.55); for (let i = 0; i < n; i++) { const t = i / n, R0 = W * (1 - t * 0.78), y = y0 + step * i, th = step * lerp(1.75, 1.55, t), f = b.fork(), dr = p.droop * step * 0.42, J = Array.from({ length: seg }, () => f.sym(1)); b.group([f.sym(h * 0.006) * b.wonk, y, f.sym(h * 0.006) * b.wonk], [f.sym(2.5) * b.wonk, f.range(0, 360), f.sym(2.5) * b.wonk], () => { const o = { rFn: (a, Y, r, k, j) => r * (k === 1 || k === 0 ? (j % 2 ? 0.76 : 1 + J[j % seg] * 0.07) : k === 2 ? (j % 2 ? 0.93 : 1) : 1), yFn: (a, Y, r, k, j) => Y - (k < 2 && !(j % 2) ? dr : 0) + (k < 2 ? J[j % seg] * step * 0.05 : 0) }; b.lathe([[R0 * 0.97, -step * 0.05], [R0, 0], [R0 * 0.52, th * 0.48], [0, th]], seg, Object.assign({ mat: 'leaf', caps: false, smooth: 24, tint: f.sym(1) }, o)); b.lathe([[0, step * 0.32], [R0 * 0.97, -step * 0.05]], seg, { mat: 'under', caps: false, smooth: 24, rFn: (a, Y, r, k, j) => k ? o.rFn(a, Y, r, 0, j) : r, yFn: (a, Y, r, k, j) => k ? o.yFn(a, Y, r, 0, j) : Y });
      if (p.snow) { b.lathe([[R0 * 0.99, step * 0.015], [R0 * 1.0, step * 0.055], [R0 * 0.56, th * 0.48 + step * 0.05], [0, th + step * 0.05]], seg, { mat: 'snow', caps: false, smooth: 30, rFn: (a, Y, r, k, j) => (k < 2 ? r * (j % 2 ? 0.55 : lerp(0.7, 0.92, J[j % seg] * 0.5 + 0.5)) : r), yFn: (a, Y, r, k, j) => { if (k > 1) return Y; const s = j % 2 ? 0.55 : lerp(0.7, 0.92, J[j % seg] * 0.5 + 0.5), u = (1 - s) / 0.48, base = -(j % 2 ? 0 : dr) * (1 - min(1, u)); return base + th * 0.48 * min(1.02, u) + (k ? step * 0.05 : -step * 0.02); } }); } }); }
    if (p.star) { const s = h * 0.075; b.extrude(PS.marks.star[0].map(v => [v[0] * s * 1.6, v[1] * s * 1.6]), s * 0.34, { at: [0, h + s * 0.62, 0], mat: 'star', bev: s * 0.12 }); } for (const x of b.parts) for (const v of x.V) v[1] = max(0, v[1]);
  }
});

prop({
  id: 'bush', name: 'Bush', cat: 'Nature', style: { wonk: 0.5, grad: 0.55, tint: 0.7 },
  params: [R('r', 'Width', 0.2, 2, 0.05, 0.6, 'm'), R('h', 'Height', 0.2, 2, 0.05, 0.75, 'm'), R('clumps', 'Clumps', 1, 10, 1, 5), R('lumpy', 'Lumpiness', 0, 1, 0.05, 0.6), R('leaves', 'Loose leaves', 0, 60, 2, 26), R('berries', 'Berries', 0, 40, 1, 12), S('kind', 'Berries as', { berry: 'Berries', flower: 'Flowers' }, 'berry')],
  colors: { leaf: ['Bush', '#5f9440', 0.9], leaf2: ['Loose leaves', '#86b94c', 0.85], berry: ['Berries', '#d63a56', 0.3], heart: ['Flower centers', '#ffd84f', 0.8], bark: ['Stems', '#7a5236', 0.95] },
  make(b, p) {
    const { r } = p, q = b.fork(), n = p.clumps, C = []; for (let i = 0; i < n; i++) { const a = i * 2.4, k = i ? q.range(0.5, 0.72) : 0.82, d = i ? r * 0.62 : 0, R0 = r * k, ry = p.h * k * 0.62; C.push([[sin(a) * d, ry * 0.78, cos(a) * d], R0, ry]); b.group(C[i][0], [0, q.range(0, 360), 0], () => clump(b, 1, { mat: 'leaf', tint: q.sym(1), lumpy: p.lumpy, scale: [R0, ry, R0] })); }
    const spot = () => { for (let t = 0; t < 40; t++) { const c = q.int(0, n - 1), [o, R0, ry] = C[c], a = q.range(0, 6.28), u = q.range(-0.1, 0.95), k = Math.sqrt(1 - u * u), P = [o[0] + sin(a) * k * R0 * 0.98, o[1] + u * ry * 0.9, o[2] + cos(a) * k * R0 * 0.98]; if (P[1] < p.h * 0.12 || C.some((e, i) => i !== c && ((P[0] - e[0][0]) ** 2 + (P[2] - e[0][2]) ** 2) / e[1] ** 2 + ((P[1] - e[0][1]) / e[2]) ** 2 < 0.86)) continue; const N = PS.norm([sin(a) * k / R0, u / ry, cos(a) * k / R0]); return [P, [Math.acos(PS.clamp(N[1], -1, 1)) * 180 / PI, Math.atan2(N[0], N[2]) * 180 / PI, 0]]; } return null; };
    for (let i = 0; i < round(p.leaves * [0.5, 1, 1.5][b.detail]); i++) { const S0 = spot(); if (!S0) continue; const s = r * q.range(0.09, 0.15); b.group(S0[0], S0[1], () => b.group([0, -s * 0.06, 0], [0, q.range(0, 360), 0], () => PS.leaf(b, s, { rot: [66, 0, 0], mat: 'leaf2', tint: q.sym(1), smooth: 20 }))); }
    for (let i = 0; i < p.berries; i++) { const S0 = spot(); if (!S0) continue; const s = r * 0.045; b.group(S0[0], S0[1], () => { if (p.kind === 'berry') PS.ball(b, s, { at: [0, s * 0.5, 0], mat: 'berry', rings: 4 + b.detail, seg: 8, tint: q.sym(1) }); else { b.lathe([[s * 0.5, 0], [s * 2, s * 0.8], [s * 1.5, s * 1.05], [0, s * 0.6]], 10, { mat: 'berry', caps: 'bottom', smooth: 50, rFn: (t, y, R0, k, j) => R0 * (k && k < 3 && j % 2 ? 0.66 : 1), tint: q.sym(0.6) }); b.lathe([[s * 0.55, s * 0.55], [s * 0.4, s * 1.1], [0, s * 1.2]], 6, { mat: 'heart', caps: false }); } }); }
    b.cyl(r * 0.1, p.h * 0.3, 7, { at: [0, p.h * 0.15, 0], mat: 'bark', bev: 0 }); for (const x of b.parts) for (const v of x.V) v[1] = max(0, v[1]);
  }
});

prop({
  id: 'cactus', name: 'Cactus', cat: 'Nature', style: { wonk: 0.4, grad: 0.45, tint: 0.4 },
  params: [R('h', 'Height', 0.15, 4, 0.05, 1.5, 'm'), R('r', 'Thickness', 0.5, 2, 0.05, 1), R('ribs', 'Ribs', 5, 14, 1, 8), R('arms', 'Arms', 0, 5, 1, 2), R('spines', 'Spines', 0, 1, 0.05, 0.6), T('flower', 'Flowers', true), S('base', 'Base', { sand: 'Sand', pot: 'Pot', none: 'None' }, 'sand')],
  colors: { body: ['Cactus', '#5c9c57', 0.7], spine: ['Spines', '#f5efcf', 0.7], flower: ['Flowers', '#f0628f', 0.7], heart: ['Flower centers', '#ffd84f', 0.8], pot: ['Pot', '#cf6f42', 0.8], soil: ['Sand or soil', '#d9b478', 0.95] },
  make(b, p) {
    const q = b.fork(), pot = p.base === 'pot', y0 = pot ? p.h * 0.24 : 0, pr = min(p.h * 0.17 * p.r, y0 * 0.8), h = p.h - y0, R0 = h * 0.12 * p.r * (pot ? 1.05 : 1), ribs = p.ribs, tips = [], limb = (path, rad) => { // ribbed tube with a rounded end
      const N = path.length, m = [3, 4, 6][b.detail], Q = path.map((v, i) => [v, rad]), T1 = norm(PS.sub(path[N - 1], path[N - 2])); for (let i = 1; i <= m; i++) { const a = PI / 2 * i / m; Q.push([PS.add(path[N - 1], PS.mul(T1, sin(a) * rad)), cos(a) * rad]); } const V = [], F = [], K = ribs * 2; let U = null; Q.forEach(([c], i) => { const T0 = i >= N - 1 ? T1 : norm(PS.sub(path[Math.min(N - 1, i + 1)], path[max(0, i - 1)])); if (!U) U = norm(PS.cross(abs(T0[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], T0)); U = norm(PS.sub(U, PS.mul(T0, PS.dot(U, T0)))); const B = PS.cross(T0, U), r2 = Q[i][1]; for (let j = 0; j < K; j++) { const a = PI * 2 * j / K, g = r2 * (j % 2 ? 0.8 : 1); V.push([0, 1, 2].map(k => c[k] + U[k] * cos(a) * g + B[k] * sin(a) * g)); if (b.detail && p.spines && !(j % 2) && i > 0 && i < N && q.chance(p.spines)) { const nn = norm([0, 1, 2].map(k => U[k] * cos(a) + B[k] * sin(a))); for (const s of [1, -1]) spk.push([V[V.length - 1], nn, T0, s]); } } }); const L = Q.length - 2; for (let j = 0; j < K; j++) F.push({ v: [L * K + j, L * K + (j + 1) % K, (L + 1) * K] }); V.length = (L + 1) * K + 1; for (let i = 0; i < L; i++) for (let j = 0; j < K; j++) { const e = (j + 1) % K; F.push({ v: [i * K + j, i * K + e, (i + 1) * K + e, (i + 1) * K + j] }); } b.push(V, F, { mat: 'body', smooth: 28, tint: q.sym(1) }); tips.push([PS.add(path[N - 1], PS.mul(T1, rad * 0.97)), rad, T1]); }, spk = [];
    b.group([0, y0, 0], null, () => {
      const n = 4 + b.detail * 3, A = []; for (let i = 0; i <= n; i++) { const t = i / n; A.push([sin(t * 2) * h * 0.02 * b.wonk, (h - R0) * t, 0]); } limb(A, R0); for (let i = 0; i < p.arms; i++) { const a = i * PI + i * 0.55 + q.sym(0.3) + 1.2, y = h * q.range(0.28, 0.52), L = h * q.range(0.17, 0.2) + R0 * 0.5, H = h * q.range(0.18, 0.3), s = sin(a), c = cos(a), r2 = R0 * 0.64, P = [[s * R0 * 0.4, y, c * R0 * 0.4], [s * L * 0.7, y + r2 * 0.1, c * L * 0.7]]; const m = 2 + b.detail; for (let k = 1; k <= m; k++) { const t = PI / 2 * k / m, B = L * 0.42; P.push([s * (L * 0.7 + sin(t) * B), y + r2 * 0.1 + (1 - cos(t)) * B, c * (L * 0.7 + sin(t) * B)]); } const e = P[P.length - 1]; P.push([e[0], e[1] + H * 0.5, e[2]], [e[0], e[1] + H, e[2]]); limb(P, r2); }
      for (const [P, N, T0, s] of spk) { const L = R0 * 0.24, w = R0 * 0.022, E = PS.add(P, PS.add(PS.mul(N, L), PS.mul(T0, s * L * 0.55))), S0 = norm(PS.cross(N, T0)); b.push([PS.sub(PS.add(P, PS.mul(S0, w)), PS.mul(N, w)), PS.sub(PS.sub(P, PS.mul(S0, w)), PS.mul(N, w)), PS.add(P, PS.mul(T0, w * 1.6)), E], [{ v: [1, 3, 0] }, { v: [2, 3, 1] }, { v: [0, 3, 2] }], { mat: 'spine', smooth: 10 }); }
      if (p.flower) for (const [P, r2, N] of tips) { const s = r2 * 0.34; b.group(P, [Math.acos(PS.clamp(N[1], -1, 1)) * 180 / PI, Math.atan2(N[0], N[2]) * 180 / PI, 0], () => { b.lathe([[s * 0.4, -s * 0.2], [s * 1.7, s * 0.8], [s * 1.35, s * 1.0], [0, s * 0.45]], 12, { mat: 'flower', caps: 'bottom', smooth: 50, rFn: (t, y, R1, k, j) => R1 * (k && k < 3 && j % 2 ? 0.66 : 1) }); b.lathe([[s * 0.45, s * 0.4], [s * 0.32, s * 1.0], [0, s * 1.1]], 7, { mat: 'heart', caps: false }); }); }
    });
    if (pot) { const H = y0 * 1.02; b.lathe([[pr * 0.92, 0], [pr * 1.2, H * 0.72], [pr * 1.4, H * 0.73, 1], [pr * 1.42, H], [pr * 1.24, H], [pr * 1.2, H * 0.9]], b.seg(20, 10), { mat: 'pot', caps: 'bottom', smooth: 40 }); b.lathe([[pr * 1.22, H * 0.92], [pr * 0.6, H * 0.97], [0, H * 0.99]], b.seg(20, 10), { mat: 'soil', caps: false, smooth: 70 }); }
    if (p.base === 'sand') b.lathe([[R0 * 3.2, 0], [R0 * 2.6, R0 * 0.24], [R0 * 1.5, R0 * 0.48], [0, R0 * 0.62]], b.seg(16, 9), { mat: 'soil', caps: false, smooth: 80, rFn: (t, y, r) => r * (1 + PS.noise(sin(t) * 1.5, y * 3, cos(t) * 1.5, b.seed) * 0.2) });
  }
});

prop({
  id: 'flowers', name: 'Flowers and grass', cat: 'Nature', style: { wonk: 0.6, grad: 0.55, tint: 0.7 },
  params: [R('r', 'Patch radius', 0.05, 1.5, 0.05, 0.3, 'm'), R('h', 'Height', 0.1, 1.2, 0.02, 0.42, 'm'), R('count', 'Flowers', 0, 24, 1, 6), R('petals', 'Petals', 4, 12, 1, 7), S('kind', 'Flower', { daisy: 'Daisy', tulip: 'Tulip', sun: 'Sunflower' }, 'daisy'), R('grass', 'Grass blades', 0, 120, 2, 34), R('lean', 'Lean', 0, 1, 0.05, 0.4)],
  colors: { petal: ['Petals', '#f7f3ff', 0.75], petal2: ['Second petals', '#f27aa6', 0.75], heart: ['Centers, sunflower petals', '#f6bd35', 0.8], seed: ['Sunflower centers', '#6b4326', 0.9], stem: ['Stems', '#5c8f3c', 0.85], leaf: ['Grass', '#79ad45', 0.85] },
  make(b, p) {
    const { r, h } = p, q = b.fork(), blade = (H, w, lean, m) => { const n = 2 + b.detail; PS.sheet(b, 1, n, (u, v, f) => { const W = w * (1 - Math.pow(v, 1.6) * 0.97); return [(u - 0.5) * W, v * H - v * v * lean * H * 0.28, v * v * lean * H * 0.75 + f * w * 0.05]; }, { mat: m, tint: q.sym(1), smooth: 60 }); };
    for (let i = 0; i < round(p.grass * [0.6, 1, 1.4][b.detail]); i++) { const a = i * 2.4, d = r * Math.sqrt((i + 0.5) / (p.grass * [0.6, 1, 1.4][b.detail])); b.group([sin(a) * d, 0, cos(a) * d], [0, q.range(0, 360), 0], () => blade(h * q.range(0.3, 0.68), h * 0.055, q.range(0.2, 1) * (0.4 + p.lean), 'leaf')); }
    for (let i = 0; i < p.count; i++) { const f = b.fork(), a = i * 2.4 + 0.7, d = p.count === 1 ? 0 : r * 0.78 * Math.sqrt((i + 0.3) / p.count), H = h * f.range(0.72, 1), ln = p.lean * f.range(0.2, 1) * H * 0.35, la = f.sym(1.7), e = [sin(la) * ln, H, cos(la) * ln], m = p.kind === 'sun' ? 'heart' : f.chance(0.5) ? 'petal' : 'petal2'; b.group([sin(a) * d, 0, cos(a) * d], null, () => { b.sweep([[0, 0, 0], [e[0] * 0.3, H * 0.5, e[2] * 0.3], e], h * 0.011, 5, { mat: 'stem' }); for (let k = 0; k < 2; k++) b.group([e[0] * 0.15, H * (0.16 + k * 0.17), e[2] * 0.15], [32, k * 170 + i * 50, 0], () => blade(H * 0.36, h * 0.07, 0.5, 'stem')); const s = h * 0.115 * (p.kind === 'sun' ? 1.25 : 1), tl = p.kind === 'tulip' ? 0.35 : p.kind === 'sun' ? 1.5 : 1; b.group(e, [Math.min(68, 18 * tl + ln / H * 60), la * 180 / PI, 0], () => {
      if (p.kind === 'tulip') { b.lathe([[0, -s * 0.05], [s * 0.42, s * 0.06], [s * 0.66, s * 0.6], [s * 0.6, s * 1.1], [s * 0.5, s * 1.62], [s * 0.4, s * 1.1], [0, s * 0.6]], 12, { mat: m, caps: false, smooth: 60, tint: f.sym(1), yFn: (t, y, R0, k, j) => y - (k === 4 && j % 4 !== 0 ? s * (j % 2 ? 0.32 : 0.55) : 0) }); return; }
      const n = p.petals, L = s * (p.kind === 'sun' ? 0.95 : 1.05), c = s * (p.kind === 'sun' ? 0.62 : 0.38), w = min(L * 0.75, PI * 2 * (c + L * 0.5) / n * 0.92); for (let k = 0; k < n; k++) b.group([0, 0, 0], [0, k * 360 / n + f.sym(4), 0], () => PS.sheet(b, 2, 2 + b.detail, (u, v, z) => { const W = w * sin(PI * PS.clamp(0.16 + v * 0.8, 0, 1)), x = u * 2 - 1; return [x * W / 2, s * 0.1 + sin(v * PI * 0.8) * s * 0.16 - abs(x) * s * 0.03 - z * s * 0.012, c * 0.7 + v * L]; }, { mat: m, tint: f.sym(1), smooth: 50 })); b.lathe([[c * 0.6, -s * 0.06], [c, s * 0.08], [c * 0.86, s * 0.26], [c * 0.4, s * 0.36], [0, s * 0.37]], b.seg(11, 7), { mat: p.kind === 'sun' ? 'seed' : 'heart', caps: 'bottom', smooth: 60 });
    }); }); }
    for (const x of b.parts) for (const v of x.V) v[1] = max(0, v[1]);
  }
});
})();
