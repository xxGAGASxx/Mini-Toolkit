/* Nature, ground pieces: rocks, crystals, log, stump, mushrooms. The plants are in props-plants.js. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, norm, add, sub, mul, dot, cross } = PS, N = PS.nature, { Soup, fbm, smooth } = N;
const { min, max, sin, cos, PI, round, abs, sqrt, floor } = Math, TAU = PI * 2, DEG = 180 / PI;
const FLOOR = d => [0, -1, 0, d];

/* Chunky stone made of cut planes, for loads and heaps on other props. */
PS.rock = (b, q, r, h, cuts, mat, o) => {
  o = o || {};
  const P = [], sharp = o.sharp == null ? 0.5 : o.sharp;
  for (let i = 0; i < cuts; i++) { const y = 1 - 2 * (i + 0.5) / cuts, a = i * 2.399963 + q.sym(0.5), c = Math.sqrt(1 - y * y); const n = norm([cos(a) * c + q.sym(0.22), y + q.sym(0.22), sin(a) * c + q.sym(0.22)]); P.push([n[0], n[1], n[2], 1 * q.range(lerp(0.88, 0.62, sharp), 1)]); }
  P.push([0, -1, 0, 0.72]);
  return b.hull(P, Object.assign({ bev: b.detail ? 0.055 / Math.max(b.soft, 0.3) * b.soft : 0, size: 3, mat, tint: q.sym(1), scale: [r, h, r * (o.dz || 1)], smooth: 40 }, o));
};

/* ---------- rocks ---------- */
prop({
  id: 'rock', name: 'Rocks', cat: 'Nature', rev: 2, style: { wonk: 0.5, tint: 0.45, grad: 0.22, edge: 0 },
  params: [S('type', 'Type', { boulder: 'Boulders', crag: 'Jagged crag', layered: 'Layered ledge', river: 'River stones', spire: 'Standing stone', basalt: 'Basalt columns', scree: 'Broken rubble' }, 'boulder'), R('r', 'Radius', 0.1, 3, 0.05, 0.9, 'm'), R('h', 'Height', 0.1, 5, 0.05, 1, 'm'), R('cuts', 'Facets', 6, 30, 1, 15), R('sharp', 'Irregularity', 0, 1, 0.05, 0.6), R('round', 'Weathering', 0, 1, 0.05, 0.25), R('crack', 'Cracks', 0, 1, 0.05, 0.5), R('count', 'Rocks', 1, 12, 1, 3), S('cover', 'Cover', { none: 'None', moss: 'Moss', snow: 'Snow' }, 'none'), T('pebbles', 'Pebbles', true)],
  colors: { stone: ['Stone', '#86847d', 0.92], stone2: ['Second stone', '#77736b', 0.92], moss: ['Moss', '#4f5a2c', 0.98], snow: ['Snow', '#e9eff4', 0.7] },
  looks: { type: {
    crag: { colors: { stone: '#7a7c7e', stone2: '#6b6a68' }, params: { h: 2, r: 1.1, cuts: 10, sharp: 0.8, round: 0.05, count: 6 } },
    layered: { colors: { stone: '#9c866d', stone2: '#836c57' }, params: { h: 1.1, r: 1.2, cuts: 10, round: 0.15, count: 6, crack: 0.3 } },
    river: { colors: { stone: '#85898a', stone2: '#8f7f70' }, params: { h: 0.35, r: 0.8, cuts: 20, sharp: 0.3, round: 0.9, count: 9, crack: 0 } },
    spire: { colors: { stone: '#7f7d77', stone2: '#6f6b63' }, params: { h: 2.6, r: 0.6, cuts: 10, round: 0.2, count: 3 } },
    basalt: { colors: { stone: '#5d6063', stone2: '#6a6862' }, params: { h: 1.8, r: 1, cuts: 6, sharp: 0.35, round: 0.05, crack: 0, count: 8 } },
    scree: { colors: { stone: '#8d877c', stone2: '#75706a' }, params: { h: 0.6, r: 1.1, cuts: 9, sharp: 0.85, round: 0, count: 10, crack: 0 } }
  } },
  make(b, p) {
    const q = b.fork(), { r, h, type } = p, cover = p.cover === 'none' ? null : p.cover, mat = () => q.chance(0.3) ? 'stone2' : 'stone';
    const O = (size, o) => Object.assign({ size, mat: 'stone', round: p.round, crack: p.crack, cover }, o), loose = (n, d0, d1, s) => { if (p.pebbles) N.pebbles(b, q, n, d0, d1, s, 'stone'); };
    const block = (x, z, rr, hh, o) => b.group([x, hh * 0.27, z], [0, q.range(0, 360), 0], () => N.stone(b, q, N.cuts(q, p.cuts, p.sharp).concat([FLOOR(0.35)]), O([rr, hh / 1.25, rr * q.range(0.72, 1)], o)));
    if (type === 'boulder') {
      block(0, 0, r, h); let a = q.range(0, TAU);
      for (let i = 1; i < p.count; i++) { const s = q.range(0.3, 0.58) * (i > 3 ? 0.7 : 1); a += q.range(1.5, 2.6); const d = r * (0.84 + s * 0.5); block(cos(a) * d, sin(a) * d, r * s, h * s * q.range(0.65, 0.95), { fine: 0.24, mat: mat() }); }
      loose(9, r * 0.95, r * 1.6, r * 0.11);
    }
    if (type === 'crag') {
      const lean = q.range(0, 360); b.group([0, 0, 0], [0, lean, 0], () => { for (let i = 0; i < p.count; i++) {
        const k = i ? q.range(0.4, 0.85) : 1, a = i * 2.4 + q.sym(0.4), d = i ? r * 0.55 * sqrt(i / p.count) * 1.25 : 0, H = h * k, w = r * q.range(0.42, 0.6) * lerp(0.7, 1, k);
        b.group([cos(a) * d, -H * 0.12, sin(a) * d], [q.sym(7), q.sym(30), -14 + q.sym(9)], () => { const P = N.cuts(q, p.cuts, p.sharp, 0.72); for (let j = 0; j < 3; j++) { const t = q.range(0, TAU), e = q.range(0.5, 1); P.push([...norm([cos(t), e, sin(t)]), q.range(0.62, 0.8)]); } N.stone(b, q, P.concat([FLOOR(0.1)]), O([w * 1.25, H * 1.1, w], { fine: i ? 0.24 : 0.16, chips: 12, mat: i % 3 === 2 ? 'stone2' : 'stone', rough: 0.8 })); });
      } });
      for (let i = 0; i < 4; i++) { const a = q.range(0, TAU), s = q.range(0.14, 0.26); block(cos(a) * r * 1.05, sin(a) * r * 1.05, r * s, r * s * 1.1, { fine: 0.35, mat: mat() }); } loose(10, r, r * 1.7, r * 0.09);
    }
    if (type === 'layered') {
      const m = p.cuts, A = Array.from({ length: m }, (_, i) => [TAU * (i + q.sym(0.3)) / m, q.range(lerp(0.95, 0.72, p.sharp), 1)]), W = Array.from({ length: p.count }, () => q.range(0.5, 1.5)), sum = W.reduce((x, y) => x + y); let y = 0, back = 0;
      W.forEach((w, i) => {
        const t = h * w / sum, P = A.map(([a, d]) => [...norm([cos(a), q.sym(0.05), sin(a)]), d * (1 - back * (0.6 + 0.4 * cos(a - 1))) * q.range(0.9, 1.04)]); back = clamp(back + q.range(-0.05, 0.16), 0, 0.4);
        b.group([0, y + t / 2, 0], [q.sym(1.2), 0, q.sym(1.2)], () => N.stone(b, q, P.concat([[0, 1, 0, t * 0.56 / r], FLOOR(i ? t * 0.56 / r : t * 0.5 / r)]), O([r, r, r * 0.8], { fine: 0.17, chips: 0, rough: 0.7, strata: 9 * r / t, drop: v => i < p.count - 1 && v.every(e => e[1] > t * 0.3 && Math.hypot(e[0], e[2] / 0.8) < r * 0.36) || i > 0 && v.every(e => e[1] < -t * 0.3 && Math.hypot(e[0], e[2] / 0.8) < r * 0.6), mat: i % 2 ? 'stone2' : 'stone', cover: i === p.count - 1 || cover === 'snow' ? cover : null }))); y += t;
      });
      for (let i = 0; i < 4; i++) { const a = q.range(-0.4, 2.4), s = q.range(0.14, 0.3); b.group([cos(a) * r * 1.08, r * s * 0.12, sin(a) * r * 0.95], [q.sym(10), q.range(0, 360), q.sym(10)], () => N.stone(b, q, N.cuts(q, 7, 0.4, 0.9).concat([[0, 1, 0, 0.2], FLOOR(0.2)]), O([r * s, r * s, r * s * 0.7], { fine: 0.3, rough: 0.5, mat: mat() }))); } loose(8, r, r * 1.6, r * 0.08);
    }
    if (type === 'river') for (let i = 0; i < p.count; i++) {
      const s = i ? q.range(0.26, 0.6) : 0.72, a = i * 2.4 + q.sym(0.3), d = i ? r * lerp(0.62, 1.15, sqrt(i / p.count)) : 0, H = h * lerp(0.55, 1, s) * q.range(0.75, 1.1);
      b.group([cos(a) * d, H * 0.42, sin(a) * d], [q.sym(9), q.range(0, 360), q.sym(9)], () => N.stone(b, q, N.cuts(q, p.cuts, p.sharp), O([r * s * 0.95, H * 0.72, r * s * q.range(0.6, 0.8)], { fine: 0.34, chips: 0, rough: 0.35, mat: i % 3 === 1 ? 'stone2' : 'stone', strata: q.chance(0.4) ? 4 : 0 }))); if (i === p.count - 1) loose(12, r * 0.6, r * 1.45, r * 0.1);
    }
    if (type === 'spire') {
      const P = []; for (let i = 0; i < p.cuts; i++) { const a = TAU * (i + q.sym(0.35)) / p.cuts; P.push([...norm([cos(a), q.range(0.08, 0.34), sin(a)]), q.range(lerp(0.85, 0.5, p.sharp), 0.85)]); } for (let i = 0; i < 3; i++) { const a = q.range(0, TAU); P.push([...norm([cos(a) * 1.5, 1, sin(a) * 1.5]), q.range(0.5, 0.75)]); }
      b.group([0, 0, 0], [0, q.range(0, 360), q.range(1, 5)], () => N.stone(b, q, P.concat([[0, 1, 0, 0.97], FLOOR(0.02)]), O([r, h, r * 0.7], { fine: 0.08, chips: 22, rough: 0.6 })));
      for (let i = 1; i < p.count; i++) { const a = i * 2.2 + q.sym(0.4), s = q.range(0.3, 0.5); block(cos(a) * r * 0.95, sin(a) * r * 0.85, r * s, r * s * 0.9, { fine: 0.24, mat: mat() }); } loose(8, r * 0.9, r * 1.7, r * 0.12);
    }
    if (type === 'basalt') {
      const w = r * 2 / (p.count * 0.8), n = Math.ceil(r / w) + 1, tilt = q.range(0, TAU);
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const x = (i + (j & 1) / 2) * w, z = j * w * 0.866, d = Math.hypot(x, z) / r, e = d + PS.noise(i * 0.9, j * 0.9, 0, b.seed) * 0.16; if (e > 0.95) continue;
        const H = max(w * 0.35, h * (1 - 0.75 * e * e + 0.25 * cos(tilt - Math.atan2(z, x)) * d) * q.range(0.8, 1.05) * 0.95), m = clamp(round(H / (w * 1.9)), 1, 4), sides = min(p.cuts, 8); let y = 0;
        const P = Array.from({ length: sides }, (_, k) => { const a = TAU * (k + 0.5) / sides + q.sym(0.1); return [cos(a), 0, sin(a), 0.5 * q.range(lerp(1, 0.92, p.sharp), 1.02)]; });
        for (let k = 0; k < m; k++) { const t = H / m, top = k === m - 1; if (d < 0.6 && !top && b.cull) { y += t; continue; } b.group([x + q.sym(w * 0.012), y, z + q.sym(w * 0.012)], [0, q.sym(1.5), 0], () => N.stone(b, q, P.concat([top ? [...norm([q.sym(0.16), 1, q.sym(0.16)]), t / w] : [0, 1, 0, t / w * 0.99], FLOOR(0)]), { size: [w, w, w], fine: 0.8, rough: 0.35, chips: 0, round: p.round, mat: (i * 3 + j * 5 + k) % 4 ? 'stone' : 'stone2', cover: top ? cover : null })); y += t; }
      }
      for (let i = 0; i < 6; i++) { const a = q.range(0, TAU), s = w * q.range(0.5, 0.95); b.group([cos(a) * r * 1.1, s * 0.3, sin(a) * r * 1.1], [90 + q.sym(12), q.range(0, 360), 0], () => N.stone(b, q, Array.from({ length: 6 }, (_, k) => [cos(k * PI / 3), 0, sin(k * PI / 3), 0.42]).concat([[0, 1, 0, 0.6], FLOOR(0.5)]), { size: [s, s, s], fine: 0.8, rough: 0.5, mat: mat() })); } loose(8, r * 1.05, r * 1.6, w * 0.3);
    }
    if (type === 'scree') {
      const n = p.count * 4; for (let i = 0; i < n; i++) { const d = sqrt((i + 0.4) / n), a = i * 2.4 + q.sym(0.5), s = r * q.range(0.12, 0.27) * lerp(1.15, 0.65, d), y = h * (1 - d) * 0.72; b.group([cos(a) * d * r, y + s * 0.25, sin(a) * d * r], [q.sym(35), q.range(0, 360), q.sym(35)], () => N.stone(b, q, N.cuts(q, p.cuts, p.sharp), { size: [s * 1.15, s * 0.7, s], fine: 0.95, rough: 0.6, round: p.round, mat: mat(), cover })); }
      N.stone(b, q, N.cuts(q, 14, 0.2).concat([FLOOR(0)]), { size: [r * 0.85, h * 0.75, r * 0.85], fine: 0.3, mat: 'stone2' }); loose(16, r * 0.9, r * 1.6, r * 0.09);
    }
    N.ground(b, h);
  }
});

/* ---------- crystals ---------- */
/* Prism that grows from p along d and ends in an uneven point. o.flat squeezes it into a blade. */
const shard = (s, q, p, d, H, r, m, tip, k, o) => {
  o = o || {}; const X = N.turn(N.side(d), d, q.range(0, TAU)), Y = cross(d, X), fi = q.range(0, TAU), tl = min(H * 0.6, H * tip * q.range(0.75, 1.3)), J = Array.from({ length: m }, () => [q.sym(0.13), q.range(0.84, 1.08)]), from = s.V.length, cut = o.rings || [0, 0.3, 0.65], flat = o.flat || 1;
  const ring = (y, g, e) => J.forEach(([t, u], j) => { const a = TAU * (j + t) / m, x = cos(a) * r * u * g, z = sin(a) * r * u * g * flat, yy = y == null ? H - tl * (1 + 0.45 * cos(a - fi) + (j % 2 ? 0.22 : -0.1)) : y; s.v(add(p, add(mul(d, yy), add(mul(X, x), mul(Y, z)))), N.mix(k, e * (1 + (o.band ? PS.noise(yy / r * 2.2, j * 3.3, fi) * 0.14 : 0)))); });
  const body = H - tl * 1.55; for (const t of cut) ring(max(body, 0) * t, lerp(0.93, 1, t), lerp(o.root == null ? 0.5 : o.root, 1, t)); ring(null, q.range(0.9, 0.98), 1.12);
  const top = s.v(add(p, add(mul(d, H), add(mul(X, cos(fi) * r * 0.25), mul(Y, sin(fi) * r * 0.25 * flat)))), N.mix(k, 1.35)), n = cut.length + 1, id = (i, j) => from + i * m + j % m;
  for (let j = 0; j < m; j++) { for (let i = 0; i < n - 1; i++) s.f([id(i, j + 1), id(i, j), id(i + 1, j), id(i + 1, j + 1)], o.slot); s.f([id(n - 1, j + 1), id(n - 1, j), top], o.slot); }
};
prop({
  id: 'crystal', name: 'Crystals', cat: 'Nature', rev: 2, style: { wonk: 0.5, grad: 0.15, edge: 0.3, tint: 0.5 },
  params: [S('type', 'Type', { quartz: 'Quartz cluster', geode: 'Geode', fluorite: 'Fluorite cubes', pyrite: 'Pyrite cubes', needle: 'Needle spray', blade: 'Selenite blades' }, 'quartz'), R('h', 'Height', 0.1, 3, 0.05, 1, 'm'), R('count', 'Crystals', 1, 40, 1, 13), R('r', 'Thickness', 0.02, 0.3, 0.01, 0.1), R('sides', 'Sides', 4, 8, 1, 6), R('spread', 'Spread', 0, 80, 1, 42, '°'), R('tip', 'Tip length', 0.05, 0.6, 0.05, 0.2), R('druse', 'Small crystals', 0, 1, 0.05, 0.6), T('rock', 'Rock base', true)],
  colors: { crystal: ['Crystals', '#ccd6d8', 0.12, 0, 0.06], core: ['Second color', '#b3b8c4', 0.12, 0, 0.06], metal: ['Pyrite', '#a3946f', 0.34, 0.85], band: ['Agate bands', '#cfc3b4', 0.35], stone: ['Rock', '#6f6a64', 0.95] },
  looks: { type: {
    geode: { colors: { crystal: '#6a5088', core: '#86739e', band: '#a89c8e', stone: '#6f655c' }, params: { h: 0.8, count: 30, r: 0.05, tip: 0.35 } },
    fluorite: { colors: { crystal: '#6d8781', core: '#706786' }, params: { h: 0.5, count: 22, r: 0.13 } },
    pyrite: { colors: { stone: '#57534f' }, params: { h: 0.45, count: 18, r: 0.14 } },
    needle: { colors: { crystal: '#d9c4a8', core: '#c79f7c' }, params: { h: 0.6, count: 26, r: 0.02, sides: 5, spread: 78, tip: 0.3, druse: 0 } },
    blade: { colors: { crystal: '#dcd3bf', core: '#c9b896', stone: '#8d7a64' }, params: { h: 0.9, count: 12, r: 0.12, spread: 58, tip: 0.15, druse: 0.2 } }
  } },
  make(b, p) {
    const q = b.fork(), { type, h } = p, n = p.count, s = new Soup(), w = h * p.r, cubes = type === 'fluorite' || type === 'pyrite', big = max(w, 0.09 * h), base = h * (cubes ? 0.36 : type === 'needle' ? 0.2 : 0.2 + big * 1.1 / h), slot = i => i && q.chance(0.3) ? 'core' : 'crystal';
    const matrix = (rr, hh) => { if (p.rock) b.group([0, hh * 0.2, 0], [0, q.range(0, 360), 0], () => N.stone(b, q, N.cuts(q, 13, 0.6).concat([FLOOR(0.25)]), { size: [rr, hh, rr * 0.85], fine: 0.17, rough: 0.7, mat: 'stone' })); };
    if (type === 'geode') { // half a hollow nodule, tipped back so that the opening shows
      const m = b.seg(26, 14), R0 = h * 0.62, sd = q.int(1, 99), wall = [[1, 'stone'], [0.975, 'stone'], [0.94, 'band'], [0.925, 'stone'], [0.87, 'band'], [0.81, 'crystal']], P = [], sl = [], k0 = [4, 6, 9][b.detail];
      const lump = (t, y) => 1 + fbm(sin(t) * 1.3, y / R0 * 1.3, cos(t) * 1.3, sd, 3) * 0.14; for (let i = 0; i <= k0; i++) { const a = -PI / 2 + PI / 2 * i / k0; P.push([i ? cos(a) * R0 : 0, sin(a) * R0 * 0.95]); sl.push('stone'); }
      wall.slice(1).forEach(([k], i) => { P.push([R0 * k, i > 3 ? -R0 * 0.12 : q.sym(R0 * 0.008)]); sl[sl.length - 1] = wall[i + 1 > 4 ? 4 : i][1]; sl.push('crystal'); }); for (let i = 1; i <= 4; i++) { const a = PI / 2 * i / 4; P.push([i === 4 ? 0 : cos(a) * R0 * 0.78, -R0 * 0.12 - sin(a) * R0 * 0.62]); sl.push('crystal'); }
      b.group([0, R0 * 0.8, 0], [52, 0, q.sym(6)], () => {
        b.lathe(P, m, { mat: 'stone', caps: false, smooth: 45, slot: i => sl[i], rFn: (t, y, r, i) => r * lump(t, i > k0 + 4 ? 0 : y) * (i > k0 && i < k0 + 5 ? 1 + PS.noise(sin(t) * 4, i, cos(t) * 4, sd) * 0.012 : 1) * (i <= k0 ? 1 + PS.noise(sin(t) * 6, y / R0 * 6, cos(t) * 6, sd) * 0.05 : 1), shade: (v) => { const inn = Math.hypot(v[0], v[2]) < R0 * 0.84 && v[1] > -R0 * 0.8; return (inn ? 0.42 : Math.hypot(v[0], v[2]) < R0 * 0.93 && v[1] > -R0 * 0.1 ? 1.25 : 1) * (1 + fbm(v[0] / R0 * 3, v[1] / R0 * 3, v[2] / R0 * 3, sd + 2, 3) * 0.25); } });
        const N0 = round(n * [2.5, 7, 12][b.detail]); for (let i = 0; i < N0; i++) { const u = (i + 0.5) / N0, a = i * 2.399963, e = lerp(0.02, PI / 2, 1 - sqrt(1 - u * 0.98)), c = cos(e) * R0 * 0.8 * lump(a, 0), P0 = [sin(a) * c, -R0 * 0.1 - sin(e) * R0 * 0.62, cos(a) * c], d = norm(add(norm(mul(sub(P0, [0, R0 * 0.25, 0]), -1)), [q.sym(0.3), q.sym(0.3), q.sym(0.3)])), k = q.range(0.6, 1.3); shard(s, q, sub(P0, mul(d, w * 0.6)), d, w * 4 * k, w * 0.95 * q.range(0.7, 1.2), b.detail ? p.sides : 4, p.tip, q.range(0.75, 1.1), { rings: [0], root: 0.45, slot: u > 0.35 && q.chance(0.5) ? 'core' : 'crystal' }); }
        s.push(b, 'crystal', { smooth: 8 });
      });
      PS.drop(b); for (const x of b.parts) for (const v of x.V) v[1] = max(0, v[1] - R0 * 0.05); return;
    }
    if (cubes) {
      matrix(h * 0.6, h * 0.5); const top = p.rock ? h * 0.3 : 0, mat = i => type === 'pyrite' ? 'metal' : i % 4 === 3 ? 'core' : 'crystal', at = [];
      for (let i = 0; i < n; i++) { const k = i ? q.range(0.3, 0.8) : 1, S0 = min(h - top, w * 3.4) * k * (i > n / 2 ? 0.6 : 1), a = i * 2.4 + q.sym(0.4), d = i ? h * 0.5 * sqrt(i / n) : 0, y = top * (1.05 - (d / h) ** 2 * 2.2) + S0 * 0.3; at.push([cos(a) * d, y, sin(a) * d]); b.group(at[i], i ? [q.sym(32), q.range(0, 360), q.sym(32)] : [8, 24, 6], () => {
        const bit = (S1, c, fine) => { const V = [], F = [], g = fine ? [2, 3, 6][b.detail] : max(1, b.detail), sd = q.int(0, 99); for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) { const o = V.length; for (let u = 0; u <= g; u++) for (let v = 0; v <= g; v++) { const e = [0, 0, 0]; e[ax] = sg; e[(ax + 1) % 3] = u / g * 2 - 1; e[(ax + 2) % 3] = v / g * 2 - 1; V.push(e.map((x, i) => c[i] + x * S1 / 2)); } for (let u = 0; u < g; u++) for (let v = 0; v < g; v++) { const f = [o + u * (g + 1) + v, o + (u + 1) * (g + 1) + v, o + (u + 1) * (g + 1) + v + 1, o + u * (g + 1) + v + 1]; F.push({ v: sg > 0 ? f : f.reverse() }); } } b.push(V, F, { mat: mat(i), smooth: 20, tint: q.sym(0.8), shade: V.map((v, i) => { const f = floor(i / (g + 1) ** 2), stripe = type === 'pyrite' ? (floor(i / (g + 1)) % 2 ? 0.1 : -0.1) : 0; return 1 + PS.noise(v[0] / S1 * 3, v[1] / S1 * 3, v[2] / S1 * 3 + f, sd) * 0.22 + stripe; }) }); };
        bit(S0, [0, 0, 0], true); if (b.detail) for (let j = 0; j < 4; j++) { const t = S0 * q.range(0.25, 0.5), e = [q.sym(0.3) * S0, q.sym(0.3) * S0, q.sym(0.3) * S0], ax = q.int(0, 2); e[ax] = (q.chance(0.5) ? 1 : -1) * (S0 / 2 - t / 2 + S0 * q.range(0.03, 0.12)); bit(t, e); }
      }); }
      N.ground(b, h); return;
    }
    matrix(base * (type === 'needle' ? 1.15 : 1.25), base * 0.85);
    const y0 = p.rock ? base * 0.32 : 0, centers = type === 'needle' ? 3 : 1;
    if (type === 'needle') for (let c = 0; c < centers; c++) { const a = c * 2.2, C = [cos(a) * base * 0.55 * (c ? 1 : 0), y0 * 0.6, sin(a) * base * 0.55 * (c ? 1 : 0)], K = c ? 0.62 : 1, m = round(n * [1.2, 2.6, 5][b.detail] * K); for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, el = PI / 2 - (p.spread / DEG) * sqrt(u), d = N.polar(i * 2.399963 + q.sym(0.2), el + q.sym(0.12)); shard(s, q, C, norm(add(d, [cos(a) * 0.25 * (c ? 1 : 0), 0, sin(a) * 0.25 * (c ? 1 : 0)])), (h - C[1]) * K * q.range(0.65, 1), w * q.range(0.5, 1.1), p.sides, p.tip, q.range(0.85, 1.1), { root: 0.5, rings: [0, 0.6], slot: slot(i) }); } }
    else for (let i = 0; i < n; i++) {
      const k = i ? q.range(0.3, 0.75) * (1 - i / n * 0.35) : 1, H = (h - y0 * 0.6) * k, r = w * (0.4 + k * 0.6) * q.range(0.8, 1.15), a = i * 2.4 + q.sym(0.5), tilt = (i ? p.spread * (0.35 + 0.65 * i / n) * q.range(0.7, 1.15) : q.sym(5)) / DEG, d = i ? base * (0.3 + 0.62 * sqrt(i / n)) : 0;
      shard(s, q, [sin(a) * d, y0 * 0.5 - r * 0.2, cos(a) * d], N.polar(a, PI / 2 - tilt), H, r, p.sides, p.tip, q.range(0.85, 1.12), { flat: type === 'blade' ? 0.22 : q.range(0.72, 1), band: true, rings: b.detail ? [0, 0.2, 0.45, 0.72, 1] : [0, 0.6], root: type === 'blade' ? 0.7 : 0.45, slot: slot(i) });
    }
    if (p.rock) for (let i = 0, m = round(p.druse * [16, 46, 100][b.detail]); i < m; i++) { const a = i * 2.4, u = sqrt((i + 0.5) / m), d = N.polar(a + q.sym(0.5), lerp(1.4, 0.35, u) + q.sym(0.25)); shard(s, q, [sin(a) * u * base * 0.98, y0 * 1.05 * (1 - u * u * 0.85), cos(a) * u * base * 0.85], d, h * q.range(0.05, 0.15), h * q.range(0.012, 0.028), b.detail ? p.sides : 4, 0.35, q.range(0.7, 1), { rings: [0], root: 0.4, slot: slot(i) }); }
    s.push(b, 'crystal', { smooth: 8 }); N.ground(b, h);
  }
});

/* ---------- wood ---------- */

/* Black dashes of birch bark on a tube T of radius r. */
const birchMarks = (b, s, q, T, r, n, t0, t1, slot) => { for (let i = 0; i < n; i++) { const t = q.range(t0, t1), a = q.range(0, TAU), big = q.chance(0.14), w = big ? q.range(0.3, 0.6) : q.range(0.1, 0.45), h = r * (big ? q.range(0.08, 0.17) : q.range(0.03, 0.08)) / T.L, m = big ? 4 : 2, top = [], bot = []; for (let j = 0; j <= m; j++) { const u = j / m * 2 - 1, k = big ? 1 - u * u * 0.9 : 1 - abs(u) * 0.9; top.push(s.v(T.at(clamp(t + h * k, 0, 1), a + u * w, r * 0.012), 1)); bot.push(s.v(T.at(clamp(t - h * k * 0.8, 0, 1), a + u * w, r * 0.012), 0.85)); } for (let j = 0; j < m; j++) s.f([bot[j], bot[j + 1], top[j + 1], top[j]], slot); } };
N.birchMarks = birchMarks;
/* Half-round shelf fungi: grows out of a wall at the origin towards +z. */
N.bracket = (b, q, r, o) => { const m = b.seg(12, 7), P = [[0.02, -0.05], [0.7, -0.1], [0.98, -0.03], [1, 0.04], [0.8, 0.16], [0.45, 0.27], [0.02, 0.33]].map(([x, y]) => [x * r, y * r]), sd = q.int(1, 99); b.lathe(P, m, Object.assign({ arc: 190, phase: -95, caps: false, smooth: 50, mat: 'fungus', rFn: (t, y, R) => R * (1 + PS.noise(t * 2, 0, 1, sd) * 0.18), shade: v => { const d = Math.hypot(v[0], v[2]) / r; return v[1] < 0 ? 1.25 : d > 0.93 ? 1.4 : 0.75 + 0.28 * sin(d * 22) + d * 0.2; } }, o)); };
/* Cross-section of a tube end as a flat outline. dir 1 is the far end, -1 the near one. */
const endOutline = (V, ring, dir, c, X, Y) => { const o = ring.map(i => { const d = sub(V[i], c); return [dot(d, X), dot(d, Y)]; }); return dir > 0 ? o : o.reverse(); };

const WOOD = { oak: 'furrow', birch: 'smooth', pine: 'plate', rotten: 'furrow', drift: 'bare' };
/* One log along z, centered on the origin. */
const logPiece = (b, p, q, o) => {
  const { l, r } = p, type = p.type, rot = type === 'rotten', drift = type === 'drift', many = p.pile > 2, m = [10, many ? 24 : 33, many ? 36 : 54][b.detail], n = max(4, min([8, many ? 14 : 24, 46][b.detail], round(l / r * [1.6, 3.2, 6][b.detail]))), s = new Soup(), sd = q.int(1, 999), bow = q.sym(0.05) * l, bow2 = q.sym(0.03) * l * (drift ? 3 : 1), path = [];
  for (let i = 0; i <= n; i++) { const t = i / n, k = sin(t * PI); path.push([bow * k + bow2 * sin(t * TAU) * k, k * k * bow2, (t - 0.5) * l]); }
  const rad = t => r * lerp(1.04, drift ? 0.55 : 0.9, t) * (drift ? lerp(1, 0.25, smooth(0.75, 1, t)) * lerp(1, 0.6, smooth(0.12, 0, t)) : 1), T = N.tube(s, path, rad, { kind: WOOD[type], sides: m, seed: sd, base: r, lump: drift ? 0.3 : 0.12, relief: p.ridges, tip: drift, foot: drift, up: [0, 1, 0], push: drift ? null : (t, a) => { let e = 0; for (const [z, c, w] of knots) e += r * 0.16 * Math.exp(-(((t - z) * l / w) ** 2 + ((((a - c) / TAU + 1.5) % 1 - 0.5) * TAU * r / w) ** 2)); return e; } });
  const ring = i => Array.from({ length: m }, (_, j) => i * m + j);
  if (rot) for (const [i, d] of [[0, -1], [n, 1]]) for (const j of ring(i)) { const a = TAU * (j % m) / m, e = fbm(cos(a) * 2, sin(a) * 2, d, sd, 3); s.V[j] = add(s.V[j], [0, 0, d * r * (e * 0.55 - 0.1)]); }
  else if (!drift) for (const i of [0, n]) for (const j of ring(i)) s.V[j] = [s.V[j][0], s.V[j][1], path[i][2]]; // sawn straight
  const V = s.V, C = [path[0], path[n]]; if (type === 'birch') birchMarks(b, s, q, T, r, round(l / r * [2, 6, 10][b.detail]), 0.02, 0.98, 'mark');
  s.push(b, 'bark', { smooth: 48, tint: o.tint });
  if (!drift) for (const dir of [1, -1]) {
    const c = C[dir > 0 ? 1 : 0], R0 = ring(dir > 0 ? n : 0), O = endOutline(V, R0, dir, c, [dir, 0, 0], [0, 1, 0]), z = R0.map(i => (V[i][2] - c[2]) * dir); if (dir < 0) z.reverse(); const hol = p.hollow, e = new Soup(), sc = hol ? [1, 0.9, 0.86, 0.62, 0.55] : [1, 0.91], deep = hol ? [0, 0, -0.02, -0.12, -1.2] : [0, 0], sl = ['bark', 'cut', 'cut', 'inside'], kk = hol ? [1, 0.9, 1, 0.7, 0.35] : [0.8, 0.75];
    sc.forEach((k, i) => O.forEach((v, j) => { const a = Math.atan2(v[1], v[0]), g = k * (i > 2 ? 1 + fbm(cos(a) * 1.5, sin(a) * 1.5, i, sd + 3, 2) * 0.2 : 1); e.v([v[0] * g, v[1] * g, z[j] * (i > 3 ? 0 : 1) + deep[i] * r], kk[i]); })); for (let i = 0; i < sc.length - 1; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m; e.f([i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j], sl[i]); }
    if (hol) e.f(Array.from({ length: m }, (_, j) => (sc.length - 1) * m + j), 'inside');
    b.group(c, [0, dir < 0 ? 180 : 0, 0], () => { e.push(b, 'bark', { smooth: 35 }); if (!hol) N.cutFace(b, q, O.map(v => [v[0] * 0.91, v[1] * 0.91]), { rings: p.rings, at: [0, 0, 0] }); });
  }
  // branch stubs: sawn, or broken to a point
  for (const [t, a, w] of o.knots) {
    const P0 = T.at(t, a), d = norm(add(T.nrm(t, a), [0, 0, q.sym(0.5)])), L = w * (drift ? q.range(4, 8) : q.range(1.1, 2.6)), e = new Soup(), sharp = rot || drift || q.chance(0.35), B = N.curve([sub(P0, mul(d, w)), add(P0, mul(d, L * 0.4)), add(P0, add(mul(d, L), [q.sym(L * 0.2), q.sym(L * 0.2), 0]))], 3 + b.detail);
    N.tube(e, B, u => w * lerp(1.15, sharp ? 0.15 : 0.8, u), { kind: WOOD[type], sides: [6, 9, 14][b.detail], seed: sd + 5, base: w, cap: 'cut', relief: p.ridges }); e.push(b, 'bark', { smooth: 48 });
  }
  return T;
};
let knots = []; // branch swellings of the log being built
prop({
  id: 'log', name: 'Fallen log', cat: 'Nature', rev: 2, style: { wonk: 0.6, grad: 0.2, edge: 0, tint: 0.5 },
  params: [S('type', 'Type', { oak: 'Oak', pine: 'Pine', birch: 'Birch', rotten: 'Rotten and hollow', drift: 'Driftwood', split: 'Split firewood' }, 'oak'), R('l', 'Length', 0.2, 6, 0.05, 2.2, 'm'), R('r', 'Radius', 0.05, 0.8, 0.01, 0.26, 'm'), R('ridges', 'Bark ridges', 0, 2, 0.1, 1), R('stubs', 'Branch stubs', 0, 8, 1, 3), R('rings', 'Growth rings', 0, 9, 1, 5), T('hollow', 'Hollow', false), R('moss', 'Moss', 0, 1, 0.05, 0.4), R('fungi', 'Bracket fungi', 0, 14, 1, 0), R('pile', 'Logs in the pile', 1, 21, 1, 1)],
  colors: { bark: ['Bark', '#776a5d', 0.96], cut: ['Cut wood', '#b4966f', 0.9], mark: ['Dark bark marks', '#38322e', 0.95], moss: ['Moss', '#565c38', 0.98], fungus: ['Bracket fungi', '#a08466', 0.85], inside: ['Inside and cracks', '#3b2f26', 1] },
  looks: { type: {
    pine: { colors: { bark: '#7f6d61', cut: '#bd9d74' }, params: { rings: 6, stubs: 4 } },
    birch: { colors: { bark: '#c4beb3', cut: '#bfa27c' }, params: { r: 0.16, l: 2.4, ridges: 0.6, stubs: 2, moss: 0.15 } },
    rotten: { colors: { bark: '#6a5d50', cut: '#86705a' }, params: { r: 0.36, l: 2.6, hollow: true, moss: 0.8, fungi: 7, ridges: 1.3 } },
    drift: { colors: { bark: '#a39a8d', cut: '#8f8576' }, params: { r: 0.14, l: 2.4, stubs: 5, moss: 0, ridges: 1.3 } },
    split: { colors: { bark: '#74645a', cut: '#b99b74' }, params: { l: 0.4, r: 0.12, pile: 13, moss: 0, stubs: 0 } }
  } },
  make(b, p) {
    const q = b.fork(), { l, r } = p; let n = 1;
    if (p.type === 'split') { // wedges stacked with the bark at random sides
      while (n * (n + 1) / 2 < p.pile * 1.15) n++; let k = 0; const D = r * 1.12;
      const wedge = () => {
        const f = b.fork(), A = f.range(1.1, 1.75), m = [4, 8, 14][b.detail], g = [2, 5, 9][b.detail], c = r * 0.52, sd = f.int(1, 99), s = new Soup(), R1 = r * f.range(0.88, 1.06), O = [[0, -c]], nr = b.detail ? p.rings * 2 + 2 : 3; for (let j = 0; j <= m; j++) { const a = (j / m - 0.5) * A; O.push([sin(a) * R1, cos(a) * R1 - c]); }
        const K = O.length, id = (i, j) => i * K + (j + K) % K; for (let i = 0; i <= g; i++) { const z = (i / g - 0.5) * l; O.forEach((v, j) => { const e = fbm(v[0] / r * 2, z / l * 1.4, v[1] / r * 2, sd, 2) * r * 0.05, bark = j > 0; s.v([v[0] + e, v[1] + e * 0.7, z], bark ? 0.85 + 0.35 * abs(PS.noise(j * 1.7, z / r * 0.4, 0, sd)) : 1); }); }
        for (let i = 0; i < g; i++) for (let j = 1; j < m + 1; j++) s.f([id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)], 'bark');
        const flat = (j0, rev) => { const h = [3, 6, 10][b.detail], from = s.V.length; for (let i = 0; i <= g; i++) for (let u = 0; u <= h; u++) { const x = s.V[id(i, 0)], y = s.V[id(i, j0)], t = u / h, w = PS.noise(t * 9, i / g * 0.7, j0, sd); s.v([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)].map((v, a) => a === 2 || !u || u === h ? v : v + w * r * 0.025), lerp(0.85, 1.05, t) + w * 0.24); } for (let i = 0; i < g; i++) for (let u = 0; u < h; u++) { const a = from + i * (h + 1) + u, v = [a, a + 1, a + h + 2, a + h + 1]; s.f(rev ? v.reverse() : v, 'cut'); } };
        flat(1, true); flat(m + 1, false);
        for (const z of [1, -1]) { const from = s.V.length; for (let i = 0; i <= nr; i++) for (let j = 0; j <= m; j++) { const t = i / nr, a = s.V[id(z > 0 ? g : 0, 0)], e = s.V[id(z > 0 ? g : 0, j + 1)]; s.v([0, 1, 2].map(k => lerp(a[k], e[k], t)), (i % 2 ? 1.08 : 0.8) * lerp(0.86, 1.04, t) + PS.noise(j * 1.3, 0, z, sd) * 0.1); } for (let i = 0; i < nr; i++) for (let j = 0; j < m; j++) { const a = from + i * (m + 1) + j, v = [a, a + m + 1, a + m + 2, a + 1]; const w = i ? v : [a, a + m + 1, a + m + 2]; s.f(z > 0 ? w.reverse() : w, 'cut'); } }
        s.push(b, 'cut', { smooth: 32, tint: f.sym(1) });
      };
      for (let y = 0; y < n && k < p.pile; y++) for (let i = 0; i < n - y && k < p.pile; i++, k++) b.group([(i - (n - y - 1) / 2) * D * 1.12 + q.sym(r * 0.04), y * D * 0.8, q.sym(l * 0.05)], [q.sym(2), q.sym(5), 60 * q.int(0, 5) + q.sym(14)], wedge);
      PS.drop(b); return;
    }
    while (n * (n + 1) / 2 < p.pile) n++; let k = 0; const D = r * 2.04;
    for (let y = 0; y < n && k < p.pile; y++) for (let i = 0; i < n - y && k < p.pile; i++, k++) {
      const f = b.fork(), top = y === n - 1 || p.pile === 1, kn = Array.from({ length: p.pile > 1 ? min(1, p.stubs) : p.stubs }, (_, j) => [clamp((j + 0.5) / p.stubs + f.sym(0.1), 0.08, 0.92), PI * (top ? f.range(-0.6, 0.6) : f.sym(0.12)), r * f.range(0.17, 0.32)]); knots = kn.map(v => [v[0], v[1], v[2] * 2.2]);
      b.group([(i - (n - y - 1) / 2) * D, r + y * D * 0.866, f.sym(l * 0.05) * b.wonk], [0, f.sym(2) * b.wonk, 0], () => {
        const T0 = logPiece(b, p, f, { knots: kn, tint: f.sym(1) }), wrap = (t0, a0, dt, da) => (u, v, h) => T0.at(clamp(t0 + v * dt, 0.004, 0.996), a0 + u * da, h);
        if (top || y === n - 1) for (let j = 0, m = round(p.moss * 9); j < m; j++) N.patch(b, f, wrap(f.range(0.08, 0.92), f.sym(0.7), f.range(0.05, 0.14) * min(1.6, 1.4 * r / l * 6), f.range(0.35, 0.75)), r * 0.09, { mat: 'moss', tint: f.sym(1) });
        if (k === 0) for (let j = 0; j < p.fungi; j++) { const t = clamp(0.2 + (j % 3) * 0.27 + f.sym(0.07), 0.05, 0.95), a = (j % 2 ? -1 : 1) * f.range(0.9, 1.9), P0 = T0.at(t, a), d = T0.nrm(t, a); b.group(P0, [0, Math.atan2(d[0], d[2]) * DEG, 0], () => N.bracket(b, f, r * f.range(0.3, 0.6), { tint: f.sym(1) })); }
      });
    }
    PS.drop(b); if (p.pile === 1) for (const x of b.parts) for (const v of x.V) v[1] = max(0, v[1] - r * 0.06);
  }
});

/* ---------- stump ---------- */
prop({
  id: 'stump', name: 'Tree stump', cat: 'Nature', rev: 2, style: { wonk: 0.6, grad: 0.2, edge: 0, tint: 0.5 },
  params: [S('type', 'Type', { sawn: 'Sawn', hewn: 'Felled with an axe', snapped: 'Snapped by wind', hollow: 'Old and hollow', roots: 'Exposed roots' }, 'sawn'), S('kind', 'Bark', { furrow: 'Oak', plate: 'Pine', smooth: 'Birch', bare: 'Bare wood' }, 'furrow'), R('h', 'Height', 0.1, 3, 0.05, 0.5, 'm'), R('r', 'Radius', 0.1, 1, 0.02, 0.36, 'm'), R('roots', 'Roots', 3, 10, 1, 7), R('flare', 'Root spread', 0, 2, 0.05, 0.9), R('ridges', 'Bark ridges', 0, 2, 0.1, 1), R('rings', 'Growth rings', 0, 12, 1, 7), R('slant', 'Slanted cut', 0, 1, 0.05, 0.15), R('moss', 'Moss', 0, 1, 0.05, 0.35), R('fungi', 'Bracket fungi', 0, 12, 1, 0), T('axe', 'Axe in the stump', false), T('shroom', 'Mushrooms', false)],
  colors: { bark: ['Bark', '#776a5d', 0.96], cut: ['Cut wood', '#b4966f', 0.9], inside: ['Inside and cracks', '#3b2f26', 1], mark: ['Birch marks', '#38322e', 0.95], moss: ['Moss', '#565c38', 0.98], fungus: ['Bracket fungi', '#a08466', 0.85], shroom: ['Mushroom caps', '#9a6236', 0.6], stem: ['Mushroom stems', '#d8c9ac', 0.9], steel: ['Axe head', '#8f969b', 0.35, 0.85], wood: ['Axe handle', '#94693f', 0.8] },
  looks: { type: { hewn: { params: { h: 0.6, slant: 0 } }, snapped: { params: { h: 1.3, r: 0.32 } }, hollow: { colors: { bark: '#6a5d50', cut: '#86705a' }, params: { h: 0.65, r: 0.48, moss: 0.8, fungi: 5, ridges: 1.4 } }, roots: { params: { h: 0.75, r: 0.32, roots: 9, flare: 1.5, moss: 0.5 } } }, kind: { plate: { colors: { bark: '#7f6d61' } }, smooth: { colors: { bark: '#c4beb3' } }, bare: { colors: { bark: '#a39a8d' } } } },
  make(b, p) {
    const { h, r, type } = p, q = b.fork(), n = p.roots, m = [16, 45, 72][b.detail], ph = q.range(0, TAU), J = Array.from({ length: n }, () => [q.range(0.65, 1.3), q.sym(0.22)]), stilt = type === 'roots', jag = type === 'snapped' || type === 'hollow', sd = q.int(1, 999), s = new Soup();
    const lobe = a => { let e = 0; J.forEach(([k, o], i) => { const d = ((a - ph - TAU * (i + o) / n) / TAU % 1 + 1.5) % 1 - 0.5; e = max(e, k * Math.exp(-((d * n * 2.6) ** 2))); }); return e; };
    const ys = [[0, 0.1, 0.3, 0.65, 1], [0, 0.04, 0.1, 0.18, 0.28, 0.4, 0.54, 0.7, 0.86, 1], Array.from({ length: 20 }, (_, i) => Math.pow(i / 19, 1.35))][b.detail], F0 = min(h, r * 1.7), tall = min(1, F0 / h), push = (t, a) => lobe(a) * p.flare * r * 0.95 * Math.pow(max(0, 1 - t / tall), 2.4) + r * 0.12 * Math.pow(max(0, 1 - t / tall), 3);
    const T0 = N.tube(s, ys.map(t => [0, t * h, 0]), t => r * lerp(1.03, 0.92, t), { kind: p.kind, sides: m, seed: sd, base: r, relief: p.ridges, lump: 0.14, push, tip: false, up: [1, 0, 0], dark: t => lerp(p.kind === 'smooth' ? 0.42 : 0.72, 1, smooth(0, p.kind === 'smooth' ? 0.55 : 0.25, t)) }), top = Array.from({ length: m }, (_, j) => (ys.length - 1) * m + j), tx = p.slant * 0.45, V = s.V;
    // how high the wood stands at the rim, by angle, above the nominal height
    const rim = j => { const a = TAU * j / m, x = cos(a), z = sin(a); if (type === 'snapped') return h * (-0.32 + 0.3 * x + fbm(x * 1.7, 0, z * 1.7, sd, 2) * 0.22 + PS.noise(x * 7, 0, z * 7, sd) * 0.13); if (type === 'hollow') return h * (-0.22 + 0.22 * x + fbm(x * 1.6, 0, z * 1.6, sd, 3) * 0.32); if (type === 'hewn') return -r * 0.05; return x * r * tx; };
    top.forEach((i, j) => { const e = rim(j); for (let k = 1; k <= ys.length - 1; k++) { const v = V[k * m + j]; v[1] += e * Math.pow(ys[k], 1.5); } });
    if (p.kind === 'smooth') birchMarks(b, s, q, T0, r * 0.4, [10, 34, 60][b.detail], 0.25, 0.9, 'mark'); s.push(b, 'bark', { smooth: 48 });
    const O = top.map(i => [V[i][0], -V[i][2]]), e = new Soup();
    if (jag) { // splintered wood: rings that dip into the trunk
      const hol = type === 'hollow', sc = hol ? [1, 0.9, 0.78, 0.7, 0.62, 0] : [1, 0.92, 0.75, 0.55, 0.3, 0], dip = hol ? [0, 0.01, -0.12, -0.45, -0.72, -0.75] : [0, 0.02, -0.12, -0.2, -0.16, -0.2], K0 = hol ? [0.8, 1, 0.8, 0.7, 0.8, 0.7] : [0.8, 1.05, 0.85, 0.7, 0.75, 0.7];
      sc.forEach((k, i) => top.forEach((t, j) => { const a = TAU * j / m, y = max(h * 0.05, V[t][1] * (hol && i > 3 ? 0 : 1) + (hol && i > 3 ? h : 0) + dip[i] * h + (i > 0 && k ? PS.noise(cos(a) * 5 * k, i * 2.3, sin(a) * 5 * k, sd + 6) * h * (hol ? 0.05 : 0.13) : 0)); e.v([V[t][0] * k, y, V[t][2] * k], K0[i] * (1 + PS.noise(j * 1.9, i, 0, sd) * 0.25)); }));
      for (let i = 0; i < sc.length - 1; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m; e.f(i === sc.length - 2 ? [i * m + j, i * m + k, (i + 1) * m] : [i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j], i ? hol && i > 2 ? 'inside' : 'cut' : 'bark'); }
      if (!hol) for (let i = 0, c = [8, 26, 50][b.detail]; i < c; i++) { const a = q.range(0, TAU), k = sqrt(q.range(0.02, 0.85)), j = floor(a / TAU * m) % m, P0 = [V[top[j]][0] * k, V[top[j]][1] - h * 0.16, V[top[j]][2] * k], H = h * q.range(0.1, 0.3), w = r * q.range(0.1, 0.24); N.blade(e, [P0, add(P0, [q.sym(w), H * 0.6, q.sym(w)]), add(P0, [q.sym(w), H, q.sym(w)])], [cos(a), 0, sin(a)], t => w * (1 - t), q.range(0.8, 1.15), { slot: 'cut' }); }
      e.push(b, 'cut', { smooth: 30 });
    } else {
      O.forEach((v, j) => e.v([v[0], V[top[j]][1], -v[1]], 0.8)); O.forEach((v, j) => e.v([v[0] * 0.9, V[top[j]][1] - V[top[j]][0] * 0.1 * tx, -v[1] * 0.9], 0.72)); for (let j = 0; j < m; j++) { const k = (j + 1) % m; e.f([j, k, m + k, m + j], 'bark'); } e.push(b, 'bark', { smooth: 30 }); const inn = O.map(v => [v[0] * 0.9, v[1] * 0.9]);
      if (type === 'hewn') { // a low bite from one side, a higher one from the other, and a ridge of torn fibers between
        const c = new Soup(), g = [5, 10, 18][b.detail], y0 = V[top[0]][1], hm = x => { const u = x / r; return u > 0.12 ? y0 - r * 0.02 + (u - 0.12) * -r * 0.28 : u < -0.05 ? y0 + r * 0.02 + (u + 0.05) * -r * 0.12 : y0 + r * 0.12; };
        for (let i = 0; i <= g; i++) inn.forEach((v, j) => { const k = i / g, x = v[0] * k, z = -v[1] * k, f = PS.noise(x / r * 5, 0, z / r * 5, sd); c.v([x, i === g ? V[top[j]][1] : hm(x) + f * r * 0.045 + (abs(x / r - 0.04) < 0.1 ? PS.noise(z / r * 11, 1, 0, sd) * r * 0.07 : 0), z], 0.95 + f * 0.25 + (abs(x / r - 0.04) < 0.1 ? 0.12 : 0)); }); for (let i = 0; i < g; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m, a = i * m; c.f(i ? [a + j, a + m + j, a + m + k, a + k] : [a, a + m + j, a + m + k], 'cut'); } c.push(b, 'cut', { smooth: 24 });
        for (let i = 0; i < [3, 9, 14][b.detail]; i++) { const a = q.range(0, TAU), d = r * q.range(1.3, 2.3) * (1 + p.flare * 0.3), w = r * q.range(0.12, 0.26); b.box(w * 1.7, w * 0.2, w, { at: [cos(a) * d, w * 0.12, sin(a) * d], rot: [q.sym(14), q.range(0, 360), q.sym(10)], mat: 'cut', bev: 0, top: [0.7, 0.8], tint: q.sym(1) }); }
      } else b.group([0, h, 0], [0, 0, Math.atan(tx) * DEG], () => b.group([0, 0, 0], [-90, 0, 0], () => N.cutFace(b, q, inn.map(v => [v[0] / cos(Math.atan(tx)), v[1]]), { rings: p.rings, at: [0, 0, 0] })));
    }
    // roots that leave the flare and run over the ground
    const rs = new Soup(); J.forEach(([k, o], i) => {
      const a = ph + TAU * (i + o) / n, d = [cos(a), 0, -sin(a)], L = r * p.flare * k * (stilt ? q.range(1.6, 2.6) : q.range(1, 1.9)), w = r * (stilt ? 0.24 : 0.2) * lerp(0.8, 1.15, k), c = q.sym(0.5), at = (u, y) => [d[0] * u + d[2] * c * u * u / (L * 3 + r), y, d[2] * u - d[0] * c * u * u / (L * 3 + r)], R1 = r * (stilt ? 0.55 : 0.75); if (L < r * 0.2) return;
      const P = stilt ? [at(R1, h * 0.55), at(R1 + r * 0.45, h * 0.34), at(R1 + r * 0.45 + L * 0.35, w * 0.7), at(R1 + r * 0.4 + L * 0.75, w * 0.15), at(R1 + r * 0.4 + L * 1.15, -w * 0.6)] : [at(R1, r * 0.4), at(R1 + r * p.flare * k * 0.55, r * 0.16), at(R1 + r * p.flare * k * 0.75 + L * 0.35, w * 0.25), at(R1 + r * p.flare * k * 0.75 + L * 0.7, w * 0.1), at(R1 + r * p.flare * k * 0.75 + L, -w * 0.7)];
      const cv = N.curve(P, [6, 12, 20][b.detail]).map((v, j) => [v[0], v[1] + PS.noise(j * 0.6, i * 3, 0, sd) * w * 0.35, v[2]]); N.tube(rs, cv, t => w * lerp(1.15, 0.3, t), { kind: p.kind === 'plate' ? 'furrow' : p.kind, sides: [6, 9, 14][b.detail], base: w, seed: sd + i, lump: 0.25, relief: p.ridges * 0.8, dark: () => p.kind === 'smooth' ? 0.45 : 0.9 });
      if (b.detail && k > 0.85) { const j = round(cv.length * 0.55), P0 = cv[j], g = a + q.pick([-0.7, 0.7]); N.tube(rs, N.curve([P0, add(P0, [cos(g) * L * 0.3, w * 0.05, -sin(g) * L * 0.3]), add(P0, [cos(g) * L * 0.6, -w * 0.6, -sin(g) * L * 0.6])], 5), t => w * lerp(0.6, 0.2, t), { kind: 'furrow', sides: 6, base: w, seed: sd + i }); }
    }); rs.push(b, 'bark', { smooth: 48 });
    for (let j = 0, c = round(p.moss * 10); j < c; j++) { const a0 = q.range(0, TAU), low = j % 3 < 2, t0 = low ? q.range(0.12, 0.3) : q.range(0.5, 0.75), da = q.range(0.18, 0.34), dt = q.range(0.1, 0.2); if (jag && !low) continue; N.patch(b, q, (u, v, k) => T0.at(clamp(t0 + v * dt, 0.01, 0.95), a0 + u * da, k), r * 0.045, { mat: 'moss', tint: q.sym(1) }); }
    if (p.moss > 0.3 && !jag && type !== 'hewn') for (let j = 0; j < 2; j++) { const a = q.range(0, TAU), c = [cos(a) * r * 0.62, sin(a) * r * 0.62], w = r * q.range(0.18, 0.3); N.patch(b, q, (u, v, k) => { const x = c[0] + u * w, z = c[1] + v * w, d = Math.hypot(x, z), g = min(1, r * 0.86 / d); return [x * g, h + x * g * tx + k * 0.6, z * g]; }, r * 0.07, { mat: 'moss' }); }
    for (let j = 0; j < p.fungi; j++) { const t = jag ? lerp(0.2, 0.55, (j * 0.37) % 1) : lerp(0.25, 0.85, (j * 0.37) % 1), a = 4.9 + floor(j / 3) * 1.5 + q.sym(0.35), P0 = T0.at(t, a, -r * 0.03), d = T0.nrm(t, a); b.group(P0, [0, Math.atan2(d[0], d[2]) * DEG, 0], () => N.bracket(b, q, r * q.range(0.18, 0.36), { tint: q.sym(1) })); }
    if (p.axe) b.group([r * 0.12, (jag ? h * 0.75 : h) + 0.02, 0], [0, 28, 0], () => b.group([0, 0, 0], [0, 0, 38], () => { const k = 0.2; b.hull([[1, 0, 0, k * 0.62], [-1, 0, 0, k * 0.62], [0, 0, 1, 0.026], [0, 0, -1, 0.026], [...norm([0, -0.2, 1]), 0.03], [...norm([0, -0.2, -1]), 0.03], [0, 1, 0, k * 0.95], [0, -1, 0, k * 0.12], [...norm([1, -0.35, 0]), k * 0.48], [...norm([-1, -0.35, 0]), k * 0.48]], { at: [0, 0.02, 0], mat: 'steel', bev: 0.005, size: 1, smooth: 30 }); const L = 0.62; b.sweep([[-0.08, k * 0.66, 0], [L * 0.35, k * 0.68, 0], [L * 0.75, k * 0.62, 0], [L, k * 0.7, 0]], 0.019, b.seg(9, 5), { mat: 'wood', wide: 0.8 }); }));
    if (p.shroom) for (let i = 0; i < 9; i++) { const c = floor(i / 5), a = 5 + c * 1.6 + q.sym(0.45), k = r * q.range(0.1, 0.2), d = T0.at(0.03, a); b.group([d[0] * 1.02 + q.sym(k), 0, d[2] * 1.02 + q.sym(k)], null, () => shroom(b, q, 'honey', k * q.range(2, 3), k, { cap: 'shroom', stem: 'stem', gill: 'stem', dark: 'shroom', spots: 0, gills: false, lean: [d[0], d[2]] })); }
    N.ground(b, p.axe ? 0 : h);
  }
});

/* ---------- mushrooms ---------- */
/* Cap outline from the stem outwards along the underside, over the rim and up to the middle, in cap radii.
 * The number before | is how many of the points belong to the underside. */
const CAPS = {
  fly: { cap: [[0.16, 0.1], [0.55, 0.06], [0.93, 0.0], [0.99, 0.02], [1, 0.07], [0.93, 0.21], [0.78, 0.36], [0.56, 0.48], [0.3, 0.55], [0, 0.57]], under: 3, stem: [1.75, 1.6, 1.05, 0.9, 0.88, 0.85], ring: 0.72, tone: d => 1.12 - 0.3 * (1 - d) },
  bolete: { cap: [[0.2, 0.02], [0.6, -0.06], [0.92, 0.0], [1, 0.1], [1, 0.2], [0.93, 0.36], [0.76, 0.53], [0.5, 0.65], [0.25, 0.7], [0, 0.71]], under: 3, stem: [1.5, 1.95, 1.8, 1.45, 1.2, 1.1], tone: d => 0.88 + 0.35 * smooth(0.7, 1, d) },
  parasol: { cap: [[0.08, 0.12], [0.55, 0.07], [0.95, -0.02], [1, -0.02], [0.98, 0.02], [0.8, 0.11], [0.55, 0.18], [0.3, 0.22], [0.15, 0.27], [0, 0.31]], under: 3, stem: [1.7, 1.0, 0.7, 0.62, 0.6, 0.6], ring: 0.72, tone: d => d < 0.2 ? 0.55 : 1.08 },
  chanterelle: { cap: [[0.2, -0.72], [0.34, -0.42], [0.6, -0.12], [0.94, 0.08], [1, 0.1], [0.96, 0.13], [0.7, 0.05], [0.42, -0.12], [0.2, -0.26], [0, -0.32]], under: 4, stem: [0.75, 0.82, 0.88, 0.95, 1.05, 1.2], wave: 0.17, tone: d => 0.72 + 0.42 * d },
  inkcap: { cap: [[0.3, 0.12], [0.8, 0.02], [0.96, 0.0], [1, 0.05], [0.97, 0.4], [0.88, 0.85], [0.7, 1.25], [0.45, 1.5], [0.2, 1.62], [0, 1.66]], under: 2, stem: [1.2, 0.85, 0.75, 0.7, 0.68, 0.65], tone: d => d > 0.95 ? 0.42 : 1.02, streak: 0.2 },
  honey: { cap: [[0.18, 0.08], [0.6, 0.04], [0.94, 0.0], [1, 0.03], [0.99, 0.09], [0.88, 0.22], [0.68, 0.34], [0.44, 0.42], [0.2, 0.49], [0, 0.52]], under: 3, stem: [0.9, 0.85, 0.8, 0.78, 0.76, 0.75], ring: 0.8, tone: d => 0.68 + 0.45 * d }
};
/* One mushroom at the origin: H tall, cap radius c. o names the color slots. */
const shroom = (b, q, type, H, c, o) => {
  const D = CAPS[type], sg = b.seg(o.many ? 16 : 24, 9), ds = o.dome || 1, prof = D.cap.map(([x, y], i) => [type === 'chanterelle' && !i ? (o.thick || c * 0.17) * 1.17 : x * c, y * c * ds]), topY = prof[prof.length - 1][1], hi = max(...prof.map(v => v[1])), y = H - hi, sr = o.thick || c * 0.17, sd = q.int(1, 999), lean = o.lean ? norm([o.lean[0], 0, o.lean[1]]) : N.polar(q.range(0, TAU), 0), off = H * q.range(0.04, 0.14) * (o.lean ? 2 : 1) * b.wonk * 1.6;
  const reach = type === 'chanterelle' ? y - c * 0.66 * ds : y + c * 0.09, A = N.curve([[0, 0, 0], [lean[0] * off * 0.15, reach * 0.35, lean[2] * off * 0.15], [lean[0] * off * 0.55, reach * 0.7, lean[2] * off * 0.55], [lean[0] * off, reach, lean[2] * off]], [4, 8, 14][b.detail]), st = new Soup();
  N.tube(st, A, t => { const u = t * 5, i = min(4, floor(u)); return sr * lerp(D.stem[i], D.stem[i + 1], smooth(0, 1, u - i)); }, { kind: (x, yy, z, s) => { const e = PS.noise(x * 5, yy * 0.5, z * 5, s), f = type === 'bolete' ? PS.noise(x * 9, yy * 6, z * 9, s) * 0.1 : 0; return [e * 0.045, 1 + e * 0.12 + f]; }, sides: b.seg(12, 6), seed: sd, dark: t => lerp(0.72, 1.05, smooth(0, 0.3, t)), tip: type !== 'chanterelle' }); st.push(b, type === 'chanterelle' ? o.gill : o.stem, { smooth: 70 });
  b.group([lean[0] * off, y, lean[2] * off], [lean[2] * off / H * 60 + q.sym(5), 0, -lean[0] * off / H * 60 + q.sym(5)], () => {
    const w = (D.wave || 0.035) * (0.6 + b.wonk), wob = (t, d) => 1 + PS.noise(sin(t) * 1.7, 0, cos(t) * 1.7, sd) * w * d * 1.5, flap = (t, d) => PS.noise(sin(t) * 2.4, 5, cos(t) * 2.4, sd) * w * c * d * d * 1.4;
    b.lathe(prof, sg, { mat: o.cap, caps: false, smooth: 60, tint: q.sym(1), slot: i => i < D.under ? o.gill : o.cap, rFn: (t, Y, R) => R * wob(t, R / c), yFn: (t, Y, R) => Y + flap(t, R / c), shade: (v, i) => { const d = Math.hypot(v[0], v[2]) / c, a = Math.atan2(v[0], v[2]), row = floor(i / sg), f = fbm(v[0] / c * 2.4, v[1] / c * 2.4, v[2] / c * 2.4, sd, 3); return row < D.under ? lerp(0.62, 0.95, d) : D.tone(d) * (1 + f * 0.16 + (D.streak || 0.05) * PS.noise(sin(a) * 9, 1, cos(a) * 9, sd) * d); } });
    const f = new Soup(), P = (a, t) => { let i = D.under; const u = clamp(t, 0, 0.999) * (prof.length - 1 - i); i += floor(u); const g = u - floor(u), R0 = lerp(prof[i][0], prof[i + 1][0], g), Y = lerp(prof[i][1], prof[i + 1][1], g); return [sin(a) * R0 * wob(a, R0 / c), Y + flap(a, R0 / c), cos(a) * R0 * wob(a, R0 / c)]; };
    const nrm = (a, t) => { const e = 0.02, x = sub(P(a + e, t), P(a - e, t)), z = sub(P(a, min(0.98, t + e)), P(a, t - e)); return norm(cross(x, z)); };
    if (o.gills && b.detail && type !== 'bolete') { const g = [0, o.many ? 12 : 34, o.many ? 30 : 64][b.detail], U = D.under, long = type === 'chanterelle'; for (let i = 0; i < g; i++) { const a = TAU * i / g, z = i % 2 && !long ? 1 : 0, L = []; for (let k = z; k <= U; k++) { const R0 = prof[k][0] * (k === U ? 0.97 : k ? 1 : long ? 1 : 1.2), t = c * (long ? 0.035 : 0.06) * (k === U ? 0.1 : k === z && z ? 0.3 : 1); L.push([R0 * wob(a, R0 / c), prof[k][1] + flap(a, R0 / c), t]); } const e = c * 0.006, dx = cos(a) * e, dz = -sin(a) * e, V = L.map(([R0, Y, t]) => [[sin(a) * R0, Y, cos(a) * R0], [sin(a) * R0, Y - t, cos(a) * R0]]); for (const sg2 of [1, -1]) { const id = V.map(v => v.map((x, k) => f.v([x[0] + dx * sg2, x[1], x[2] + dz * sg2], k ? 1.2 : 0.7))); for (let k = 0; k < id.length - 1; k++) { const v = [id[k][0], id[k][1], id[k + 1][1], id[k + 1][0]]; f.f(sg2 > 0 ? v : v.reverse(), o.gill); } } } }
    if (type === 'fly') for (let i = 0; i < o.spots; i++) { const t = clamp(1 - sqrt((i + 0.6) / o.spots) * 0.86 + q.sym(0.03), 0.05, 0.97), a = i * 2.4 + q.sym(0.35), nn = nrm(a, t), P0 = P(a, t), s = c * q.range(0.035, 0.085) * lerp(0.75, 1.15, t), X = N.turn(N.side(nn), nn, q.range(0, 6)), Y = cross(nn, X), m = 6, ids = [[], []]; for (let k = 0; k < m; k++) { const g = TAU * k / m, e = s * q.range(0.7, 1.25), d = add(mul(X, cos(g) * e), mul(Y, sin(g) * e)); ids[0].push(f.v(add(P0, add(d, mul(nn, -s * 0.25))), 0.8)); ids[1].push(f.v(add(P0, add(mul(d, 0.62), mul(nn, s * q.range(0.25, 0.5)))), 1.05)); } for (let k = 0; k < m; k++) { const g = (k + 1) % m; f.f([ids[0][k], ids[0][g], ids[1][g], ids[1][k]], o.spot); } f.f(ids[1].slice(), o.spot); }
    if ((type === 'parasol' || type === 'inkcap' || type === 'honey') && o.spots) for (let i = 0, m = o.spots * [1, 4, 7][b.detail]; i < m; i++) { const t = 1 - sqrt((i + 0.5) / m) * 0.9, a = i * 2.4 + q.sym(0.2), nn = nrm(a, t), out = norm(sub(P(a, max(0.01, t - 0.05)), P(a, t))), s = c * q.range(0.05, 0.1) * (type === 'honey' ? 0.55 : type === 'inkcap' ? 2.6 : 1); N.leaf(f, add(P(a, t), mul(nn, s * 0.05)), norm(add(out, mul(nn, type === 'inkcap' ? 0.5 : 0.22))), nn, s * 1.4, s * 1.1, type === 'inkcap' ? 0.9 : 0.85, null, { slot: type === 'inkcap' ? o.spot : o.dark, fold: 0.1 }); }
    f.push(b, o.cap, { smooth: 40 });
  });
  if (D.ring && H > c * 0.6) { const i = round((A.length - 1) * D.ring), k = sr * D.stem[4]; b.group(A[i], [q.sym(6), 0, q.sym(6)], () => b.lathe([[k * 0.95, -k * 0.1], [k * 1.75, -k * 0.95], [k * 1.85, -k * 0.85], [k * 1.4, -k * 0.1], [k * 0.9, k * 0.25]], b.seg(16, 8), { mat: o.stem, caps: false, smooth: 60, rFn: (t, Y, R, j) => R * (j === 1 || j === 2 ? 1 + PS.noise(sin(t) * 4, 0, cos(t) * 4, sd) * 0.14 : 1), shade: (v, j) => 0.95 + 0.12 * PS.noise(v[0] / k * 4, 0, v[2] / k * 4, sd) })); }
  if (type === 'fly') for (let j = 0; j < 3; j++) b.lathe([[sr * 1.62, 0], [sr * 1.86, sr * 0.16], [sr * 1.55, sr * 0.34]], b.seg(12, 7), { at: [0, sr * (0.5 + j * 0.5), 0], scale: 1 - j * 0.12, mat: o.stem, caps: false, smooth: 40, yFn: (t, Y) => Y + PS.noise(t * 3, j, 0, sd) * sr * 0.12 });
};
N.shroom = shroom;
prop({
  id: 'mushroom', name: 'Mushrooms', cat: 'Nature', rev: 2, style: { wonk: 0.5, grad: 0.15, edge: 0, tint: 0.5 },
  params: [S('type', 'Type', { fly: 'Fly agaric', bolete: 'Porcini', parasol: 'Parasol', chanterelle: 'Chanterelle', inkcap: 'Shaggy ink cap', honey: 'Honey fungus' }, 'fly'), R('h', 'Height', 0.04, 3, 0.02, 0.24, 'm'), R('cap', 'Cap width', 0.3, 2, 0.05, 1), R('dome', 'Cap height', 0.4, 1.8, 0.05, 1), R('stem', 'Stem thickness', 0.4, 2, 0.05, 1), R('spots', 'Spots or scales', 0, 60, 1, 34), R('count', 'Mushrooms', 1, 24, 1, 3), T('gills', 'Gills', true), T('bed', 'Forest floor', true)],
  colors: { cap: ['Cap', '#9e3423', 0.42], spot: ['Spots', '#e6dcc6', 0.9], stem: ['Stem', '#ddd3bd', 0.85], gill: ['Gills', '#e0d5bb', 0.9], dark: ['Scales', '#6a4a30', 0.9], moss: ['Moss', '#53583a', 0.98], grass: ['Grass', '#6b7647', 0.85], soil: ['Dead leaves', '#7b6248', 0.95] },
  looks: { type: {
    bolete: { colors: { cap: '#77543a', stem: '#c6b596', gill: '#bfb183' }, params: { h: 0.17, count: 3, spots: 0 } },
    parasol: { colors: { cap: '#cdb692', stem: '#b29a78', gill: '#ddd0b2', dark: '#6e4d32' }, params: { h: 0.32, count: 3, spots: 22 } },
    chanterelle: { colors: { cap: '#c4933f', stem: '#c69c54', gill: '#c99f56' }, params: { h: 0.11, count: 6, spots: 0 } },
    inkcap: { colors: { cap: '#d8cdb8', spot: '#b89c78', gill: '#4a413c', stem: '#ddd6c6' }, params: { h: 0.24, count: 4, spots: 16 } },
    honey: { colors: { cap: '#a17a4c', stem: '#ad9572', gill: '#cbbb9a', dark: '#5f452e' }, params: { h: 0.14, count: 14, spots: 8 } }
  } },
  make(b, p) {
    const q = b.fork(), { h, type } = p, tuft = type === 'honey', ratio = { fly: 0.44, bolete: 0.5, parasol: 0.46, chanterelle: 0.46, inkcap: 0.17, honey: 0.23 }[type], o = { many: p.count > 7, cap: 'cap', stem: 'stem', gill: 'gill', spot: 'spot', dark: 'dark', spots: p.spots, gills: p.gills, dome: p.dome }, C = h * ratio * p.cap, thick = { fly: 0.055, bolete: 0.125, parasol: 0.04, chanterelle: 0.085, inkcap: 0.055, honey: 0.04 }[type] * h * p.stem; let reach = C;
    const spots = []; for (let i = 0; i < p.count; i++) {
      const k = i ? q.range(tuft ? 0.55 : 0.42, tuft ? 0.95 : 0.82) : 1, c = C * k * (i && !tuft && q.chance(0.3) ? 0.75 : 1); let x = 0, z = 0;
      for (let t = 0; i && t < 60; t++) { const a = q.range(0, TAU), d = tuft ? C * 0.55 * sqrt(q.next()) * sqrt(p.count) * 0.42 : lerp(C * 1.3, C * (1.6 + p.count * 0.28), q.next()) * (0.75 + t * 0.012); x = sin(a) * d; z = cos(a) * d; if (tuft || spots.every(s => Math.hypot(s[0] - x, s[1] - z) > (s[2] + c) * 0.95)) break; }
      spots.push([x, z, c]); reach = max(reach, Math.hypot(x, z) + c * 0.7); b.group([x, 0, z], null, () => shroom(b, q, type, h * k, c, Object.assign({ thick: thick * lerp(1, k, 0.7) }, o, tuft && i ? { lean: [x, z], spots: p.spots } : {})));
    }
    if (p.bed) { // low mossy mound with grass and a few dead leaves
      const R0 = reach * 1.12, H0 = min(h * 0.07, R0 * 0.12), hill = (x, z) => H0 * (1 - (Math.hypot(x, z) / R0) ** 2) * (1 + PS.noise(x / R0 * 5, 0, z / R0 * 5, b.seed) * 0.5), m = [10, 28, 44][b.detail], P = [[R0, 0]], g = new Soup(); for (let i = 1; i <= [3, 6, 11][b.detail]; i++) P.push([R0 * (1 - i / [3, 6, 11][b.detail]), 0]);
      b.lathe(P, m, { mat: 'moss', caps: false, smooth: 70, rFn: (t, y, r, i) => r * (1 + PS.noise(sin(t) * 2.2, 3, cos(t) * 2.2, b.seed) * 0.16 + PS.noise(sin(t) * 7, 3, cos(t) * 7, b.seed) * 0.06), yFn: (t, y, r, i, j) => i ? hill(sin(t) * r, cos(t) * r) + PS.noise(i * 3.1, j * 1.7, 0, b.seed) * H0 * 0.3 : -0.001, shade: v => { const f = fbm(v[0] / R0 * 5, v[1], v[2] / R0 * 5, b.seed, 3); return [1 + f * 0.6, 1 + f * 0.45, 1 + f * 0.4]; } });
      for (let i = 0, n = [24, 90, 190][b.detail]; i < n; i++) { const a = i * 2.4, d = R0 * Math.pow((i + 0.5) / n, 0.36), x = sin(a) * d, z = cos(a) * d; if (spots.some(s => Math.hypot(s[0] - x, s[1] - z) < thick * 1.6)) continue; const y = hill(x, z) - H0 * 0.1, L = h * q.range(0.07, 0.28), e = N.polar(q.range(0, TAU), 0), c = L * q.range(0.15, 0.6); N.blade(g, [[x, y, z], [x + e[0] * c * 0.3, y + L * 0.6, z + e[2] * c * 0.3], [x + e[0] * c, y + L, z + e[2] * c]], e, t => h * 0.02 * (1 - t), q.range(0.75, 1.2), { slot: 'grass' }); }
      for (let i = 0; i < 7; i++) { const a = q.range(0, TAU), d = R0 * q.range(0.35, 1), x = sin(a) * d, z = cos(a) * d, L = h * q.range(0.14, 0.24); N.leaf(g, [x, hill(x, z) + H0 * 0.35, z], N.polar(q.range(0, TAU), q.sym(0.15)), norm([q.sym(0.3), 1, q.sym(0.3)]), L, L * 0.55, q.range(0.7, 1.2), null, { slot: 'soil', fold: 0.3 }); }
      g.push(b, 'grass', { smooth: 60 });
    }
    N.ground(b);
  }
});
})();
