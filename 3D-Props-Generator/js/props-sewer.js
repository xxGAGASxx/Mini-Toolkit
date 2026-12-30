/* Locations: sewer. Straight pieces, bends and junction chambers that fit each other end to end.
 *
 * Built from the sheets of props-locations.js (PS.place). y = 0 is the top of the walkways and the channel lies under it. A piece
 * runs along z; a bend is a straight piece that is rolled round afterwards. The section is a path from the foot of the left wall
 * over the crown to the foot of the right one, and floors are paths too, from right to left, so that both face inwards.
 *
 * A chamber is a square room whose openings have the section of the other pieces. Its channels cross in the middle: the one
 * along x is the one along z turned by 90 degrees, so a walkway on one side only stays on its side.
 */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, norm, mul } = PS, { fbm, smooth } = PS.nature, { when, pt, area, hole, rect, lines, Net, skin, film, pad, cobbles, rivet, finish, cap, outside, rib, between, bulb } = PS.place;
const { min, max, sin, cos, PI, round, abs, sqrt, floor, hypot, atan2 } = Math, DEG = 180 / PI;

/* Path through the points Q, folded at each of them. d is the distance to its right. Walls end level, floors at a right angle. */
const track = (Q, level) => {
  const n = Q.length - 1, D = [0], dir = []; for (let i = 0; i < n; i++) { const x = Q[i + 1][0] - Q[i][0], y = Q[i + 1][1] - Q[i][1], l = hypot(x, y); D.push(D[i] + l); dir.push([y / l, -x / l]); }
  const M = Q.map((_, i) => { if (!i || i === n) { const a = dir[i ? n - 1 : 0]; return level ? [1 / (i ? min(-0.6, a[0]) : max(0.6, a[0])), 0] : a; } const a = dir[i - 1], e = dir[i], k = max(0.5, 1 + a[0] * e[0] + a[1] * e[1]); return [(a[0] + e[0]) / k, (a[1] + e[1]) / k]; });
  const f = { Q, all: D[n], folds: D, top: max(0.01, ...Q.map(p => p[1])) };
  f.P = (s, d) => { let i = 0; while (i < n - 1 && s >= D[i + 1] - 1e-9) i++; const t = (s - D[i]) / (D[i + 1] - D[i]); const P = [0, 1].map(a => lerp(Q[i][a] + M[i][a] * d, Q[i + 1][a] + M[i + 1][a] * d, t)); if (level) P[1] = max(P[1], 0); return P; };
  const find = (a, e, low) => { for (let i = 0; i < 40; i++) { const m = (a + e) / 2; if (low(m)) a = m; else e = m; } return (a + e) / 2; };
  /* Distance along the path at which the left wall reaches the height y, and at which the arch reaches x. */
  f.rise = (y, d) => find(0, f.all / 2, s => f.P(s, d || 0)[1] < y); f.left = (y, d) => f.P(f.rise(y, d), d || 0)[0];
  let w = 0; Q.forEach((p, i) => { if (p[0] <= Q[w][0] + 1e-6) w = i; }); f.over = (x, d) => find(D[w], f.all - D[w], s => f.P(s, d || 0)[0] < x);
  f.cuts = (v0, v1, step) => { const L = [v0]; for (let i = 0; i < n; i++) for (const s of lines(D[i], D[i + 1], step)) if (s > L[L.length - 1] + 1e-4 && s < v1 - 1e-4) L.push(s); L.push(v1); return L; };
  return f;
};
/* Face through points in space that is seen from the side N points to. */
const XYZ = { at: (x, y, z) => [x, y, z] };
const facing = (n, P, N, s, k) => { const c = PS.newell(P, P.map((_, i) => i)); if (c[0] * N[0] + c[1] * N[1] + c[2] * N[2] < 0) P = P.slice().reverse(); n.face(XYZ, P.map(p => pt(p[0], p[1], p[2], typeof k === 'function' ? k(p) : k)), s); };
/* Gives the parts from index `from` on other color slots. */
const reslot = (b, from, map) => { for (const x of b.parts.slice(from)) { x.mat = map[x.mat] || x.mat; for (const f of x.F) f.s = map[f.s] || f.s; } };

const LAID = { concrete: 'slab', groove: 'groove', spall: 'slab2', brick: 'paver', brick2: 'paver2', mortar: 'bed', stone: 'flag', stone2: 'flag2' };
const SIZE = { concrete: 1.3, brick: 0.26, plaster: 0.26, stone: 0.52 };
const ARMS = { tee: [1, 1, 0, 1], cross: [1, 1, 1, 1], corner: [1, 1, 0, 0], end: [1, 0, 0, 0] }; // openings towards +z, +x, -z ... in steps of 90 degrees
const room = p => p.plan in ARMS, piece = p => !room(p), bowl = p => p.shape === 'pipe' && p.ledge === 'none', shaft = p => p.hatches > 0 && !(room(p) && p.cut), solidWall = p => p.plan !== 'cross';

prop({
  id: 'sewer', name: 'Sewer', cat: 'Locations', style: { wonk: 0.5, wear: 0.4, tint: 0.4, grad: 0.12, edge: 0.25 },
  params: [S('plan', 'Piece', { straight: 'Straight', arc: 'Bend', corner: 'Corner chamber', tee: 'T junction', cross: 'Crossing', end: 'End chamber' }, 'straight'), S('shape', 'Shape', { vault: 'Vault', pipe: 'Round pipe', box: 'Square' }, 'vault'), T('cut', 'Cut open', true),
    when(R('reach', 'Roof reach', 25, 90, 1, 60, '%'), p => p.cut && piece(p)), when(R('l', 'Length', 1, 12, 0.5, 4, 'm'), piece), when(R('arc', 'Bend angle', -90, 90, 5, 45, '°'), p => p.plan === 'arc'),
    R('w', 'Width', 1.4, 8, 0.1, 3.6, 'm'), R('h', 'Height over the walkway', 1.2, 6, 0.1, 2.6, 'm'), when(R('spring', 'Upright wall', 0, 80, 1, 42, '%'), p => p.shape === 'vault'), when(R('room', 'Chamber margin', 0.3, 3, 0.1, 0.8, 'm'), room), when(R('rise', 'Chamber above the openings', 0.2, 3, 0.1, 0.6, 'm'), room),
    R('t', 'Wall thickness', 0.12, 0.6, 0.02, 0.24, 'm'), R('shell', 'Rock around', 0, 1, 0.05, 0.2, 'm'), R('base', 'Rock under it', 0, 3, 0.1, 0.3, 'm'),
    S('wall', 'Walls', { brick: 'Bricks', plaster: 'Plaster on bricks', stone: 'Stone blocks', concrete: 'Concrete' }, 'brick'), S('floor', 'Ground', { concrete: 'Concrete', brick: 'Bricks', stone: 'Stone slabs' }, 'stone'), R('size', 'Brick and block size', 0.6, 2, 0.05, 1, '×'), R('damage', 'Damage', 0, 1, 0.05, 0.35), R('grime', 'Dirt', 0, 1, 0.05, 0.6), R('slime', 'Slime', 0, 1, 0.05, 0.45),
    S('ledge', 'Walkways', { both: 'Both sides', left: 'Left side', none: 'None' }, 'both'), when(R('lw', 'Walkway width', 0.3, 2, 0.05, 0.85, 'm'), p => p.ledge !== 'none'), R('cd', 'Channel depth', 0.15, 2, 0.05, 0.7, 'm'), when(S('bed', 'Channel shape', { flat: 'Square', slope: 'Sloped sides', round: 'Round' }, 'round'), p => !bowl(p)),
    R('water', 'Water', 0, 1.5, 0.05, 0.55), when(R('scum', 'Scum on the water', 0, 1, 0.05, 0.35), p => p.water > 0), T('rail', 'Railings', false), when(R('bridge', 'Footbridges', 0, 3, 1, 0), piece),
    when(R('inlets', 'Inlet pipes', 0, 4, 1, 1), solidWall), when(R('ir', 'Inlet size', 0.1, 0.6, 0.01, 0.24, 'm'), p => solidWall(p) && p.inlets > 0), when(R('iy', 'Inlet height', 0.2, 3, 0.05, 1, 'm'), p => solidWall(p) && p.inlets > 0), when(T('flow', 'Water from the inlets', true), p => solidWall(p) && p.inlets > 0), when(T('ibars', 'Bars in the inlets', false), p => solidWall(p) && p.inlets > 0),
    when(R('hatches', 'Manholes', 0, 3, 1, 0), p => !(room(p) && p.cut)), when(S('hatch', 'Manhole cover', { grate: 'Grate', closed: 'Closed', open: 'Open' }, 'grate'), shaft),
    S('bars', 'Barred ends', { none: 'None', front: 'Front', both: 'Front and back' }, 'none'), when(R('ribs', 'Concrete arches', 0, 6, 1, 0), piece), when(R('pipes', 'Pipes on the wall', 0, 3, 1, 1), piece), R('lamps', 'Lamps', 0, 6, 1, 1), R('rubble', 'Rubble', 0, 1, 0.05, 0.15)],
  looks: { shape: { pipe: { params: { wall: 'concrete', floor: 'concrete', w: 3.4, h: 2.4, ledge: 'none', cd: 0.6, iy: 1.1 } }, box: { params: { wall: 'concrete', floor: 'concrete', w: 3.4, h: 2.3, bed: 'flat', reach: 58 } } } },
  colors: {
    brick: ['Bricks', '#84695c', 0.92], brick2: ['Dark bricks', '#5e514a', 0.92], mortar: ['Mortar', '#57534a', 1], concrete: ['Concrete and plaster', '#8b9085', 0.92], spall: ['Broken concrete', '#6b6e65', 1], groove: ['Joints and cracks', '#3f413a', 1], stone: ['Stone blocks', '#8c8a7e', 0.92], stone2: ['Second stone blocks', '#73726a', 0.92], trim: ['Arch stones', '#94907f', 0.92],
    slab: ['Concrete ground', '#9da093', 0.9], slab2: ['Worn ground', '#7f8178', 0.95], paver: ['Ground bricks', '#836859', 0.9], paver2: ['Second ground bricks', '#64534a', 0.9], flag: ['Stone slabs', '#8b897d', 0.9], flag2: ['Second stone slabs', '#77746a', 0.9], bed: ['Under the ground', '#59564d', 1], kerb: ['Channel edge', '#aba796', 0.9],
    rock: ['Rock', '#6f7068', 0.95], rock2: ['Second rock', '#5c5c54', 0.95], water: ['Water', '#525a45', 0.08, 0.1], stream: ['Running water', '#858d78', 0.12, 0.05], scum: ['Scum', '#7e8456', 0.6], slime: ['Slime', '#5a6148', 0.55],
    iron: ['Iron', '#5b5c58', 0.6, 0.35], bolt: ['Bolts', '#868a88', 0.45, 0.6], pipe: ['Pipes', '#785e51', 0.6, 0.35], dark: ['Inside of the pipes', '#1d1f1b', 1], ribstone: ['Concrete arches', '#a19f90', 0.93], wood: ['Planks', '#6b543f', 0.95], lamp: ['Lamps', '#ffd99a', 0.4, 0, 1.6], light: ['Light on the ground', '#eef4ee', 0.8, 0, 0.35]
  },
  make(b, p) {
    if (p.plan !== 'arc' || !p.arc) { sewer(b, p); b.foot = [0, 0]; return; }
    PS.run(b, p, p.l, 0, () => b.group([0, 0, 0], [0, -90, 0], () => sewer(b, p))); b.foot = b.arcMid;
  }
});

function sewer(b, p) {
  const k = b.detail, q = b.fork(1), sd = q.int(1, 9999), chamber = room(p), arms = ARMS[p.plan] || [1, 0, 1, 0], t = p.t, r = p.shell, D = t + r, cd = p.cd, h = p.h, open = p.cut, brick = p.wall === 'brick' || p.wall === 'plaster';

  /* ---------- section ---------- */
  const m = [10, 18, 32][k], hw = p.w / 2; let Q;
  if (p.shape === 'box') { const c = min(0.16, hw * 0.3, h * 0.2); Q = [[-hw, 0], [-hw, h - c], [c - hw, h], [hw - c, h], [hw, h - c], [hw, 0]]; }
  else if (p.shape === 'pipe') { const c = (h - cd) / 2, ry = (h + cd) / 2, a = Math.asin(clamp(-c / ry, -1, 1)); Q = lines(0, m, 1).map(i => { const e = lerp(PI - a, a, i / m); return [cos(e) * hw, i % m ? c + sin(e) * ry : 0]; }); }
  else { const c = clamp(h * p.spring / 100, max(0, h - p.w * 0.8), max(0, h - p.w * 0.15)); Q = lines(0, m, 1).map(i => { const e = PI * (1 - i / m); return [cos(e) * hw, c + sin(e) * (h - c)]; }); if (c > 0.02) Q = [[-hw, 0], ...Q, [hw, 0]]; }
  const f = track(Q, true), a = -Q[0][0], wide = max(...Q.map(v => v[0]));

  /* The channel lies between ca and cb. Its bottom is a function of x and has corners at the points xs. */
  const lw = p.ledge === 'none' ? 0 : min(p.lw, p.ledge === 'both' ? a - 0.2 : 2 * a - 0.4), ca = -a + lw, cb = p.ledge === 'both' ? a - lw : a, c0 = (ca + cb) / 2, ch = (cb - ca) / 2, bed = bowl(p) ? 'bowl' : p.bed, cy = (h - cd) / 2, ry = (h + cd) / 2;
  const bottom = x => { const u = clamp(abs(x - c0) / ch, 0, 1); return bed === 'flat' ? -cd : bed === 'slope' ? lerp(-cd, 0, max(0, (u - 0.5) / 0.5)) : bed === 'bowl' ? min(0, u > 0.9999 ? 0 : cy - ry * sqrt(max(0, 1 - (x / hw) ** 2))) : -cd * sqrt(1 - u * u); };
  const xs = bed === 'flat' ? [ca, cb] : bed === 'slope' ? [ca, c0 - ch / 2, c0 + ch / 2, cb] : lines(0, [8, 14, 24][k], 1).map((i, _, l) => c0 - ch * cos(PI * i / (l.length - 1)));
  const level = p.water <= 1 ? -cd + max(0.02, (cd - 0.03) * p.water) : 0.02 + (p.water - 1) * 0.8, wet = p.water > 0;
  const shore = level >= 0 ? null : bed === 'flat' ? [ca, cb] : (() => { let lo = 0, hi = ch; for (let i = 0; i < 30; i++) { const e = (lo + hi) / 2; if (bottom(c0 + e) < level) lo = e; else hi = e; } return [c0 - lo, c0 + lo]; })();
  const kw = min(0.16, lw * 0.4 || 0.16), kh = 0.018;

  /* ---------- size of the piece ---------- */
  const Hc = wide + p.room, Hh = h + p.rise, Z = chamber ? Hc + D : p.l / 2, G = cd + 0.16, F = G + p.base, S1 = open && !chamber ? f.all * p.reach / 100 : f.all, X0 = f.P(0, -D)[0], X1 = open && !chamber ? a + max(0.22, t) : -X0;
  /* Changes with the seed fade out towards the ends, where the next piece begins. */
  const fade = z => smooth(0, 0.5, Z - abs(z)), grain = e => (z, y, x, s, zoom, n) => { const w = e(z); return (w < 1 ? fbm(0.37, y, x, 7, n) * (1 - w) : 0) + (w ? fbm(z * zoom, y, x, s, n) * w : 0); };
  const g = { fade, vary: grain(fade) }, still = { fade: () => 0, vary: grain(() => 0) }, free = { fade: () => 1, vary: grain(() => 1) };
  /* The free edge of the ground where the piece is cut open. */
  const zone = min(0.6, (X1 - (cb < a ? cb + kw : a)) * 0.9), edge = (z, y) => open && !chamber ? (fbm(z * 0.9, y * 0.9, 0.5, sd + 60, 3) * 0.6 + PS.noise(z * 4.3, y * 3, 0.5, sd + 65) * 0.3) * min(0.16, zone * 0.45) * fade(z) - smooth(0, -G, y) * 0.04 : 0, warp = (x, y, z) => x + (zone > 0.01 && x > X1 - zone ? edge(z, y) * smooth(X1 - zone, X1, x) : 0);

  /* Brightness: stains, streaks that run down, a damp foot, and a dark band where the water stands. */
  const tone = (e, along) => { const w = e * p.grime, gr = p.grime; return [1 + w * 0.95 - 0.03 * gr, 1 + w + 0.015 * gr, 1 + w * 1.05 - 0.05 * gr].map(x => max(0.2, x * (along || 1))); };
  const wallShade = (gr, seed) => (u, y, v) => { const x = gr.vary(u, v * 0.7, 0.5, seed, 0.7, 4) * 0.42, c = PS.noise(u * 4.2, v * 0.5, 0.5, seed + 1) * 0.17 * gr.fade(u), e = PS.noise(u * 13, v * 13, 0.5, seed + 2) * 0.07 * gr.fade(u); return tone(x + c + e - 0.45 * smooth(0.8, 0, y + x * 0.5) - 0.1); };
  const near = chamber ? (x, z) => smooth(0, 0.5, Z - max(abs(x), abs(z))) : (x, z) => fade(z);
  const groundShade = (x, y, z) => { const w = near(x, z), e = (fbm(x * 0.8, z * 0.8, 0.5, sd + 41, 4) * 0.34 + PS.noise(x * 11, z * 11, y, sd + 42) * 0.07) * w, low = y < -0.01 ? 0.14 + 0.2 * clamp(-y / cd, 0, 1) + (wet ? 0.2 * smooth(level + 0.1, level, y) : 0) : 0, foot = chamber ? smooth(0.45, 0, Hc - max(abs(x), abs(z))) : max(smooth(0.45, 0, x + a), open ? 0 : smooth(0.45, 0, a - x)); return tone(e - low - 0.22 * foot * (y > -0.01 ? 1 : 0)); };

  /* ---------- floors ---------- */
  /* Lays the floor along a path from z0 to z1. turned: inside a group turned by 90 degrees. */
  const lay = (pts, z0, z1, turned) => {
    const e = track(pts), from = b.parts.length, I = { at: (u, v, d) => { const x = e.P(v, d); return [warp(x[0], x[1], u), x[1], u]; }, flip: true, lines: e.folds }; if (z1 - z0 < 0.01 || e.all < 0.01) return;
    finish(b, q, still, { f: e, S: e.all, s0: 0, z0, z1, I, holes: [], wide: [], kind: p.floor, size: max(SIZE[p.floor] * p.size, chamber && p.floor !== 'concrete' ? sqrt(4 * Z * Z / ((p.floor === 'stone' ? 0.52 : 0.3) * [250, 1100, 2000][k])) : 0), damage: p.damage * 0.5, rust: 0, marks: e.all > 0.3, shade: (u, v) => { const x = e.P(v, 0); return turned ? groundShade(u, x[1], -x[0]) : groundShade(x[0], x[1], u); } }); reslot(b, from, LAID);
  };
  const channel = (z0, z1, turned) => {
    if (bed === 'flat' || bed === 'slope') { const P = xs.map(x => [x, bottom(x)]); if (bed === 'flat') P.unshift([ca, 0]), P.push([cb, 0]); for (let i = P.length - 1; i > 0; i--) lay([P[i], P[i - 1]], z0, z1, turned); }
    else lay(xs.map(x => [x, bottom(x)]).reverse(), z0, z1, turned);
  };
  const flat = (y, turned) => ({ at: (u, v, d) => [warp(u, y, v), y + d, v], flip: true }), laid = flat(0);
  const kerbs = [], kerb = (x0, x1, z0, z1) => {
    kerbs.push([x0, x1, z0, z1]); const n = new Net(), al = z1 - z0 > x1 - x0, L = al ? z1 - z0 : x1 - x0, c = max(1, round(L / 0.8)), e = 0.004;
    for (let i = 0; i < c; i++) { const s0 = L * i / c + (i ? e : 0), s1 = L * (i + 1) / c - (i < c - 1 ? e : 0), P = al ? rect(x0, x1, z0 + s0, z0 + s1) : rect(x0 + s0, x0 + s1, z0, z1), x = (P[0][0] + P[2][0]) / 2, z = (P[0][1] + P[2][1]) / 2; pad(n, laid, P, 'kerb', { d0: -0.07, d1: kh - (near(x, z) > 0.9 ? q.next() * 0.004 : 0), bev: 0.012, k: mul(groundShade(x, 0, z), near(x, z) > 0.9 ? q.range(0.9, 1.08) : 1), square: true, dark: 0.75, under: true }); }
    n.out(b, 'kerb', { smooth: 35 });
  };
  /* The ground cut through at z; s is the side it is seen from. */
  const section = (z, s) => {
    const n = new Net(), sh = (x, y) => 0.8 + fbm(x * 2.5, y * 6, 0.5, 61, 2) * 0.16, B = [...(X0 < ca ? lines(X0, ca, 0.4) : [ca]).map(x => [x, 0]), ...xs.map(x => [x, bottom(x)]), ...(cb < X1 ? lines(cb, X1, 0.4) : [cb]).map(x => [x, 0])], X = B.map(v => v[0]), Y = B.map(v => v[1]);
    for (let i = 0; i < X.length - 1; i++) { if (X[i + 1] - X[i] < 1e-6) continue; const lo = [-G, -G], c = [Y[i], Y[i + 1]], N = k ? 3 : 1; for (let j = 0; j < N; j++) { const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => { const e = lerp(lo[0], c[x - i], y / N); return [warp(X[x], e, z), e, z]; }); facing(n, P, [0, 0, s], 'slab2', v => sh(v[0], v[1])); } }
    for (const [P, N] of [[[[X0, -G], [X1, -G]], [0, -1, 0]], [[[X0, -G], [X0, 0]], [-1, 0, 0]], [[[X1, -G], [X1, 0]], [1, 0, 0]], [[[X0, 0], [-a, 0]], [0, 1, 0]], ...(open && !chamber ? [] : [[[[a, 0], [X1, 0]], [0, 1, 0]]])]) facing(n, [[P[0], 0], [P[1], 0], [P[1], 1], [P[0], 1]].map(([v, e]) => [warp(v[0], v[1], z), v[1], z - s * e * 0.06]), N, 'slab2', 0.6); // closes the steps to the rock
    if (wet) { const [w0, w1] = shore || [-shoreAt(), open && !chamber ? X1 : shoreAt()], L = [...new Set([w0, ...xs.filter(x => x > w0 + 1e-4 && x < w1 - 1e-4), w1])]; for (let i = 0; i < L.length - 1; i++) { const y = x => x < ca || x > cb ? 0 : bed === 'flat' ? -cd : min(level, bottom(x)), mid = (L[i] + L[i + 1]) / 2, inside = mid > ca && mid < cb, A = inside ? y(L[i]) : 0, C = inside ? y(L[i + 1]) : 0; facing(n, [[L[i], A, z], [L[i + 1], C, z], [L[i + 1], level, z], [L[i], level, z]].filter((v, j) => j < 2 || v[1] > (j === 2 ? C : A) + 1e-5), [0, 0, s], 'water', v => 0.62 + 0.3 * smooth(-cd, level, v[1])); } }
    n.out(b, 'slab2', { smooth: 20 });
  };
  const shoreAt = () => -f.left(level);

  /* ---------- water ---------- */
  const pool = (x0, x1, z0, z1) => {
    if (!wet || x1 - x0 < 0.02 || z1 - z0 < 0.02) return; const step = [0.4, 0.17, 0.1][k], n = new Net(), us = lines(x0, x1, step), vs = lines(z0, z1, step), W = flat(level);
    const wave = (x, z) => near(x, z) * (PS.noise(x * 2.2, z * 1.3, 0.5, sd + 51) * 0.008 + PS.noise(x * 6, z * 4, 0.5, sd + 52) * 0.004); skin(n, W, us, vs, [], 'water', { d: wave, k: (x, z) => 0.94 + near(x, z) * PS.noise(x * 1.3, z * 0.8, 0.5, sd + 53) * 0.16 }); n.out(b, 'water', { smooth: 80 });
    if (p.scum) { const s = new Net(), M = (x, z) => fbm(x * 1.9, z * 1.05, 0.5, sd + 54, 3) + PS.noise(x * 9, z * 7, 0.5, sd + 55) * 0.22 - lerp(1.05, -0.1, p.scum) - (1 - near(x, z)) * 1.2; film(s, W, lines(x0, x1, step * 0.7), lines(z0, z1, step * 0.7), [], M, 'scum', { d: (x, z) => wave(x, z) + 0.006, k: (x, z) => 0.95 + PS.noise(x * 12, z * 12, 0.5, sd + 56) * 0.3 }); s.out(b, 'scum', { over: true, smooth: 80 }); }
  };

  /* ---------- wall pieces ---------- */
  const slots = { brick: 'brick', plaster: 'brick', stone: 'stone', concrete: 'concrete' }, plain = brick ? 'brick' : slots[p.wall], size = max(SIZE[p.wall] * p.size, chamber && p.wall !== 'concrete' ? sqrt(8 * Hc * Hh / ((p.wall === 'stone' ? 0.52 : 0.3) * [800, 3000, 4800][k])) : 0), taken = [];
  /* A free place for something 2 * e wide, as close to z as there is one. */
  const spot = (z, e, lim) => { for (let i = 0; i < 40; i++) { const x = z + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.12; if (abs(x) <= lim - e && !taken.some(([y, d]) => abs(x - y) < e + d)) { taken.push([x, e]); return x; } } return null; };
  const slime = (e, I, z0, z1, L, holes, gr, runs) => {
    if (!p.slime) return; const st = max([0.25, 0.085, 0.05][k], sqrt(L * (z1 - z0) / [500, 4000, 9000][k])), n = new Net();
    film(n, I, lines(z0, z1, st), e.cuts(0, L, st), holes, (u, v) => { const y = e.P(v, 0)[1]; let x = gr.vary(u, v * 0.7, 0.3, sd + 21, 1.4, 3) * 0.75 + (PS.noise(u * 7, v * 1.6, 0.5, sd + 22) * 0.3 + PS.noise(u * 14, v * 11, 0.5, sd + 23) * 0.14) * gr.fade(u) + smooth(1.0, 0, y - max(0, level)) ** 1.5 * 1.35 - lerp(1.7, 0.3, p.slime); for (const R2 of runs) if (y < R2.y && (!R2.side || R2.side > 0 === v > e.all / 2)) x = max(x, 0.5 + PS.noise(u * 9, v * 2, 0.5, sd + 24) * 0.35 - abs(u - R2.z) / R2.r * 0.75); return x; }, 'slime', { y: 0.0045, k: (u, v) => 0.92 + PS.noise(u * 8, v * 8, 0.5, sd + 25) * 0.3 * gr.fade(u) });
    n.out(b, 'slime', { over: true, smooth: 60 });
  };
  /* Pipe that comes out of a wall whose sheet has the path e, at the place z and the height y. */
  const mouth = (e, z, y, R1) => {
    const x = e.P(e.rise(y), 0)[0], out = R1 * 1.22, deep = max(0.1, D - 0.03), x1 = x + 0.1 + (e.P(e.rise(y - R1), 0)[0] - x > 0 ? e.P(e.rise(y - R1), 0)[0] - x : 0) + max(0, e.P(e.rise(y + R1), 0)[0] - x), L = x1 - x + deep, dim = v => lerp(0.35, 1, smooth(-L / 2, L / 2, v[1])), seg = b.seg(16, 8);
    b.group([(x1 + x - deep) / 2, y, z], [0, 0, -90], () => { b.tube(out, R1, L, seg, { mat: 'ribstone', bev: 0.015, shade: dim }); b.lathe([[out, L / 2 - 0.09], [out * 1.13, L / 2 - 0.08], [out * 1.13, L / 2 - 0.012], [out * 1.1, L / 2 + 0.002], [R1 + 0.004, L / 2 + 0.002]], seg, { caps: false, mat: 'ribstone', smooth: 30 }); b.cyl(R1 * 1.05, 0.02, seg, { at: [0, 0.02 - L / 2, 0], mat: 'dark', bev: 0 }); });
    if (p.ibars) for (const i of [-0.6, -0.2, 0.2, 0.6]) { const e2 = R1 * sqrt(1 - i * i) + 0.01; b.sweep([[x1 - 0.05, y - e2, z + i * R1], [x1 - 0.05, y + e2, z + i * R1]], 0.012, b.seg(6, 5), { mat: 'iron' }); }
    if (!p.flow) return; // a film of water in the pipe, the falling stream, and the puddle on its way to the channel
    const y0 = y - R1 * 0.72, land = max(ca + lw * 0 - 1e9, x1), floorY = X => X > ca + 0.02 && !chamber || lw === 0 && !chamber ? level > -cd && wet ? level : bottom(clamp(X, ca, cb)) : max(0, wet ? level : 0), v = 0.75, fall = s => [x1 + v * s, y0 - 4.9 * s * s]; let s1 = 0.02; while (s1 < 3 && fall(s1)[1] > floorY(fall(s1)[0])) s1 += 0.01;
    const w = R1 * 0.55, P = [[x1 - 0.12, y0 + 0.012, z], ...lines(0, s1, s1 / [4, 8, 14][k]).map(s => [...fall(s), z])]; P[P.length - 1][1] -= 0.02; b.sweep(P, i => w * lerp(0.55, 0.42, i) * (1 + 0.12 * sin(i * 21)), b.seg(8, 6), { mat: 'stream', wide: 1.7, smooth: 80, shade: c => 0.92 + PS.noise(c[0] * 9, c[1] * 3, c[2] * 24, sd + 31) * 0.24 });
    const xl = fall(s1)[0]; if (floorY(xl) === 0) spills.push([xl, z, w]);
  };
  const spills = [];

  /* Square shaft through the roof, 2 * e wide, with a collar, a cover and a ladder that ends at the height foot. lo and hi: roof seen from inside and from outside. */
  const chimney = (xm, zm, e, lo, hi, foot) => {
    const n = new Net(), c = 0.14, X = lines(xm - e, xm + e, e / 3), Xo = lines(xm - e - c, xm + e + c, e / 3), top = max(...Xo.map(hi)) + (r ? 0.2 : 0.14), sh = v => 0.62 + 0.3 * smooth(h, top, v[1]) + PS.noise(v[0] * 5, v[1] * 5, v[2] * 5, sd) * 0.05, wallAt = (L, y0, z, N) => { for (let i = 0; i < L.length - 1; i++) facing(n, [[L[i], y0(L[i]), z], [L[i + 1], y0(L[i + 1]), z], [L[i + 1], top, z], [L[i], top, z]], N, 'concrete', sh); };
    for (const s of [-1, 1]) {
      wallAt(X, lo, zm + s * e, [0, 0, -s]); wallAt(Xo, x => hi(x) - 0.12, zm + s * (e + c), [0, 0, s]); const x = xm + s * e, xo = x + s * c;
      facing(n, [[x, lo(x), zm - e], [x, lo(x), zm + e], [x, top, zm + e], [x, top, zm - e]], [-s, 0, 0], 'concrete', sh); facing(n, [[xo, hi(xo) - 0.12, zm - e - c], [xo, hi(xo) - 0.12, zm + e + c], [xo, top, zm + e + c], [xo, top, zm - e - c]], [s, 0, 0], 'concrete', sh);
      facing(n, [[x, top, zm - e - c], [xo, top, zm - e - c], [xo, top, zm + e + c], [x, top, zm + e + c]], [0, 1, 0], 'concrete', 1); facing(n, [[xm - e, top, zm + s * e], [xm + e, top, zm + s * e], [xm + e, top, zm + s * (e + c)], [xm - e, top, zm + s * (e + c)]], [0, 1, 0], 'concrete', 1);
    }
    n.out(b, 'concrete', { smooth: 30 }); const cover = 2 * e + 0.1;
    if (p.hatch === 'grate') { for (const s of [-1, 1]) { b.box(cover, 0.04, 0.06, { at: [xm, top + 0.012, zm + s * (e + 0.02)], mat: 'iron', bev: 0.005 }); b.box(0.06, 0.04, cover - 0.08, { at: [xm + s * (e + 0.02), top + 0.012, zm], mat: 'iron', bev: 0.005 }); } const c2 = round(e * 2 / 0.09); for (let i = 1; i < c2; i++) b.box(0.022, 0.035, 2 * e, { at: [xm - e + 2 * e * i / c2, top + 0.01, zm], mat: 'iron', bev: 0 }); b.box(2 * e, 0.02, 0.03, { at: [xm, top - 0.002, zm], mat: 'iron', bev: 0 }); }
    else {
      const lid = () => { b.box(cover, 0.05, cover, { at: [0, 0, cover / 2], mat: 'iron', bev: 0.012 }); if (k) { const c2 = 5; for (let i = 0; i < c2; i++) for (let j = 0; j < c2; j++) b.box(0.075, 0.008, 0.018, { at: [(i + 0.5) / c2 * cover - cover / 2, 0.027, (j + 0.5) / c2 * cover], rot: [0, (i + j) % 2 ? 45 : -45, 0], mat: 'iron', bev: 0 }); } for (const x of [-0.18, 0.18]) b.box(0.07, 0.03, 0.05, { at: [x * cover, 0.02, 0], mat: 'bolt', bev: 0.006 }); };
      b.group([xm, top + 0.025, zm - cover / 2], [p.hatch === 'open' ? -112 : 0, 0, 0], lid);
    }
    const xl = xm - e + 0.11, ye = top - 0.12, N = round((ye - foot) / 0.29), rw = min(0.19, e * 0.6); for (const s of [-1, 1]) b.sweep([[xl, foot, zm + s * rw], [xl, ye, zm + s * rw]], 0.02, b.seg(8, 5), { mat: 'iron' }); for (let i = 1; i < N; i++) b.sweep([[xl, foot + (ye - foot) * i / N, zm - rw], [xl, foot + (ye - foot) * i / N, zm + rw]], 0.013, b.seg(6, 5), { mat: 'iron' });
    for (const y of [lo(xm - e) + 0.25, top - 0.3]) for (const s of [-1, 1]) if (y < top - 0.1) b.box(0.13, 0.03, 0.025, { at: [xl - 0.06, y, zm + s * rw], mat: 'iron', bev: 0 });
    if (p.hatch !== 'closed' && level < 0) { const m2 = new Net(), z0 = zm - e * 0.8, z1 = zm + e * 0.8, x0 = max(chamber ? -Hc + 0.02 : -a + 0.02, xm - e * 0.8), x1 = min(chamber ? 1e9 : ca - kw - 0.01, xm + e * 0.8), c2 = p.hatch === 'grate' ? round(e * 2 / 0.09) : 1; if (x1 - x0 > 0.05) for (let i = 0; i < c2; i++) { const w = (x1 - x0) / c2, o = c2 > 1 ? w * 0.16 : 0; m2.face(laid, rect(x0 + w * i + o, x0 + w * (i + 1) - o, z0, z1).map(v => pt(v[0], v[1], 0.0065, 1)), 'light'); } m2.out(b, 'light', { over: true }); }
  };
  /* Bars that close the section at z. */
  const gate = z => {
    const n = max(3, round(2 * a / 0.15)), rr = 0.014, rusty = v => { const e = smooth(0.1, 0.8, PS.noise(v[0] * 5, v[1] * 3, z, sd + 90) + 0.25); return [lerp(1, 1.5, e), lerp(1, 0.95, e), lerp(1, 0.72, e)]; }, path = f.cuts(0, f.all, 0.4).map(s => [...f.P(s, 0.025), z]);
    b.sweep(path, 0.03, b.seg(8, 5), { mat: 'iron', shade: rusty }); for (let i = 1; i < n; i++) { const x = lerp(-a, a, i / n), y0 = x > ca && x < cb ? bottom(x) : 0, y1 = f.P(f.over(x), 0)[1]; b.sweep([y0, lerp(y0, y1, 0.33), lerp(y0, y1, 0.66), y1].map(y => [x, y, z]), rr, b.seg(6, 5), { mat: 'iron', shade: rusty }); }
    for (const y of [0.1, h * 0.38, h * 0.7]) { const x = -f.left(y); b.box(2 * x, 0.05, 0.014, { at: [0, y, z + rr], mat: 'iron', bev: 0.002 }); }
  };
  const rail = (x0, z0, x1, z1) => {
    const L = hypot(x1 - x0, z1 - z0); if (L < 0.3) return; const n = max(1, round(L / 1.2)), at = (s, y) => [lerp(x0, x1, s / L), y, lerp(z0, z1, s / L)], rusty = v => { const e = smooth(0.25, 0.8, PS.noise(v[0] * 4, v[1] * 5, v[2] * 4, sd + 91) + 0.3); return [lerp(1, 1.4, e), lerp(1, 0.94, e), lerp(1, 0.74, e)]; };
    for (const y of [0.98, 0.52]) b.sweep(lines(0, L, 0.4).map(s => at(s, y)), y > 0.6 ? 0.024 : 0.017, b.seg(8, 5), { mat: 'iron', shade: rusty }); for (let i = 0; i < n; i++) { const P = at(L * (i + 0.5) / n, 0); b.sweep([[P[0], kh - 0.01, P[2]], [P[0], 0.5, P[2]], [P[0], 0.98, P[2]]], 0.021, b.seg(8, 5), { mat: 'iron', shade: rusty }); b.box(0.12, 0.014, 0.12, { at: [P[0], kh + 0.005, P[2]], mat: 'iron', bev: 0.003 }); }
  };
  const light = (x, y, N, z) => b.group([x, y, z], [0, 0, atan2(-N[0], N[1]) * DEG], () => bulb(b, clamp(p.w * 0.05, 0.13, 0.22)));

  b.group([0, F, 0], null, () => { if (chamber) hall(); else tube(); spill(); debris(); });

  /* ---------- straight piece ---------- */
  function tube() {
    const holes = [], outer = [], runs = [], roof = x => f.P(f.over(x), 0)[1], back = x => f.P(f.over(x, -D), -D)[1], top = open ? S1 : f.all / 2;
    const zr = p.ribs ? Array.from({ length: min(p.ribs, floor(p.l / 0.5)) }, (_, i, l) => lerp(-Z, Z, (i + 0.5) / min(p.ribs, floor(p.l / 0.5)))) : [], rw = 0.3, rd = 0.12; zr.forEach(z => taken.push([z, rw / 2 + 0.03]));
    const shafts = [], e = min(0.36, a * 0.4), xm = clamp(-a + max(lw - kw, 0.7) / 2 + (p.shape === 'box' ? 0.1 : 0), -a * 0.86 + e, 0); if (p.hatches) for (let i = 0; i < p.hatches; i++) {
      const z = spot(lerp(-Z, Z, (i + 0.5) / p.hatches), e + 0.16, Z), v0 = f.over(xm - e), v1 = f.over(xm + e); if (z == null || open && v1 > S1 - 0.1) continue; shafts.push(z); holes.push(hole(rect(z - e, z + e, v0, v1))); outer.push(hole(rect(z - e - 0.1, z + e + 0.1, f.over(xm - e - 0.1, -D), f.over(xm + e + 0.1, -D))));
    }
    const R1 = min(p.ir, Z * 0.6, h * 0.22), iy = clamp(p.iy, R1 * 1.35 + 0.03, h * 0.72 - R1), pipesIn = []; // inlets
    for (let i = 0; i < p.inlets; i++) { const s = open || i % 2 === 0 ? -1 : 1, z = spot(lerp(-Z, Z, (i + 0.5) / p.inlets), R1 * 1.35 + 0.05, Z); if (z == null) continue; const ring = PS.circle(R1 * 1.17, 12).map(v => { const y = f.rise(iy + v[1]); return s < 0 ? [z + v[0], y] : [z + v[0], f.all - y]; }), H = hole(area(ring) < 0 ? ring.reverse() : ring); holes.push(H); pipesIn.push([s, z]); runs.push({ z, y: iy, r: R1, side: s }); }

    const I = { at: (u, v, d) => [...f.P(v, d), u], flip: true, lines: f.folds }, ragged = z => open ? fade(z) * PS.noise(z * 1.7, 0.5, 0.5, sd + 70) * 0.11 : 0, O = { at: (u, v, d) => [...f.P(v + ragged(u) * smooth(S1 - 0.6, S1, v), -D - d), u], flip: false, lines: f.folds };
    const ws = wallShade(g, sd), W = { f, S: S1, s0: 0, z0: -Z, z1: Z, I, holes, wide: holes, kind: p.wall, size, damage: p.damage, rust: 0, marks: true, T: t, R: r, seal: true, shade: (u, v) => ws(u, f.P(v, 0)[1], v) };
    finish(b, q, g, W); cap(b, b.fork(2), g, W, 1); cap(b, b.fork(3), g, W, -1); outside(b, q, W, O, -Z, Z, outer); slime(f, I, -Z, Z, S1, holes, g, runs);
    if (open) { // the open edge, from the lining to the rock
      const n = new Net(), E = { at: (u, v, d) => { const s = S1 + ragged(u) * smooth(0, 1, v / D), x = f.P(s, -v), y = f.P(s - 0.1, -v), l = hypot(y[0] - x[0], y[1] - x[1]) || 1; return [x[0] - (y[0] - x[0]) / l * d, x[1] - (y[1] - x[1]) / l * d, u]; }, flip: true };
      skin(n, E, lines(-Z, Z, [0.4, 0.14, 0.09][k]), r ? [0, t * 0.5, t, t + r * 0.5, D + 0.02] : [0, t * 0.5, t], [], 'concrete', { d: (u, v) => v > 0.001 && v < D ? PS.noise(u * 5, v * 9, 0.5, sd + 71) * 0.03 * fade(u) : 0, k: (u, v) => 0.86 + PS.noise(u * 4, v * 9, 0.5, sd + 72) * 0.2 });
      n.F.forEach((x, i) => { const y = i % (r ? 4 : 2); x.s = y > 1 ? 'rock' : plain; }); n.out(b, plain, { smooth: 30 });
    }
    shafts.forEach(z => chimney(xm, z, e, roof, back, lw > 0.3 ? 0 : max(0.25, level + 0.15)));
    for (const [s, z] of pipesIn) if (s < 0) mouth(f, z, iy, R1); else b.group([0, 0, 0], [0, 180, 0], () => { const n = spills.length; mouth(f, -z, iy, R1); for (let i = n; i < spills.length; i++) spills[i] = p.ledge === 'both' ? [-spills[i][0], z, spills[i][2]] : null; });

    channel(-Z, Z); if (lw) { lay([[ca - kw + 0.02, 0], [-a - 0.02, 0]], -Z, Z); kerb(ca - kw, ca + 0.015, -Z, Z); }
    const right = p.ledge === 'both'; if (right || X1 > a && open) lay([[open ? X1 : a + 0.02, 0], [cb + (right ? kw - 0.02 : 0), 0]], -Z, Z); if (right) kerb(cb - 0.015, cb + kw, -Z, Z);
    if (wet) pool(...(shore || [-shoreAt() - 0.005, open ? X1 : shoreAt() + 0.005]), -Z, Z);
    section(Z, 1); section(-Z, -1);

    // rock under it, and the sides of the ground
    const n = new Net(), len2 = 2 * Z, area2 = len2 * F * 2 + (X1 - X0) * p.base * 2, big = max(0.27, sqrt(area2 / (1.45 * [90, 220, 380][k]))), c = { d0: -0.05, d1: 0, rough: 0.025, slots: ['rock', 'rock2'] }, stony = r > 0 || p.base > 0;
    skin(n, { at: (u, v) => [warp(u, -F, v), -F, v], flip: false }, [X0, X1 - zone, X1].filter((x, i, l) => !i || x > l[i - 1] + 1e-4), lines(-Z, Z, 0.4), [], stony ? 'rock' : 'slab2', { k: () => 0.55 });
    if (p.base) for (const s of [1, -1]) { const E = { at: (u, v, d) => [warp(s * u, v, s * Z), v, s * (Z + d)], flip: false }, u0 = s > 0 ? X0 : -X1, u1 = s > 0 ? X1 : -X0; skin(n, E, lines(u0, u1, 0.3), [-F, -G], [], 'rock', { y: -0.05, k: () => 0.4 }); cobbles(b, b.fork(s > 0 ? 4 : 5), n, E, [u0, u1, -F, -G], big, [], c); }
    for (const s of [1, -1]) { // s 1 is the side that may be cut open
      const lay2 = open && s > 0, E = { at: (u, v, d) => s > 0 ? [X1 + edge(-u, v) + d, v, -u] : [X0 - d, v, u], flip: false }, y1 = lay2 || !stony ? -G : 0;
      if (y1 < 0) skin(n, E, lines(-Z, Z, [0.4, 0.16, 0.1][k]), lines(-G, 0, k ? 0.11 : 9), [], 'slab2', { d: (u, v) => lay2 && v > -G + 0.01 && v < -0.01 ? PS.noise(u * 6, v * 8, 0.5, sd + 63) * 0.03 * fade(u) : 0, k: (u, v) => 0.82 + PS.noise(u * 5, v * 7, 0.5, sd + 64) * 0.18 });
      if (-F < y1 - 0.01) { skin(n, E, lines(-Z, Z, 0.3), [-F, y1], [], 'rock', { y: -0.05, k: () => 0.4 }); cobbles(b, q, n, E, [-Z, Z, -F, y1], big, [], { ...c, d1: 0.045, rough: 0.04 }); }
    }
    n.out(b, 'rock', { smooth: 28 });

    // fittings
    const zoom = max(1, sqrt(zr.length * S1 / 45)); for (const z of zr) rib(b, q, f, I, z, 0, S1, 'concrete', rw, rd, 0, [false, open ? 'end' : ''], Z, zoom);
    if (p.rail) { const gaps = p.bridge && lw ? places(p.bridge).map(z => [z - 0.5, z + 0.5]) : []; for (const x of [lw ? ca - kw / 2 : null, p.ledge === 'both' ? cb + kw / 2 : null]) if (x != null) for (const [z0, z1] of between(-Z, Z, gaps, 0.3)) rail(x, z0, x, z1); }
    for (const z of p.bridge ? places(p.bridge) : []) { const x0 = ca - (lw ? min(0.3, lw * 0.6) : 0), x1 = cb + (p.ledge === 'both' ? min(0.3, lw * 0.6) : open ? 0.15 : 0), y = kh + 0.05; for (const s of [-1, 1]) b.box(x1 - x0, 0.09, 0.07, { at: [(x0 + x1) / 2, y, z + s * 0.32], mat: 'wood', bev: 0.01, tint: q.sym(1) }); const c2 = max(3, round((x1 - x0) / 0.2)); for (let i = 0; i < c2; i++) b.box((x1 - x0) / c2 - 0.012, 0.035, 0.86 + q.sym(0.04), { at: [lerp(x0, x1, (i + 0.5) / c2), y + 0.062, z + q.sym(0.015)], rot: [0, q.sym(1.2), 0], mat: 'wood', bev: 0.007, tint: q.sym(1) }); }
    if (p.bars !== 'none') gate(Z - 0.12); if (p.bars === 'both') gate(0.12 - Z);
    const proud = zr.length ? rd : 0, limit = min(top - 0.12, shafts.length ? f.over(xm - e) - 0.12 : 1e9), rr = clamp(p.w * 0.014, 0.03, 0.07), from = max(f.rise(h * 0.55), pipesIn.some(v => v[0] < 0) ? f.rise(iy + R1 * 1.4) + 0.06 : 0), C = new Net(); let last = from;
    for (let i = 0, s = from; i < p.pipes; i++) {
      const w = rr * [1.2, 0.75, 0.95][i], sp = s + w; if (sp + w > limit) break; s = sp + w + 0.05; last = s; const x = f.P(sp, proud + w + 0.03), rusty = v => { const c1 = smooth(0.3, 0.8, fbm(v[0] * 3, v[1] * 3, v[2] * 1.6, sd + 95, 3) + 0.2); return [lerp(0.95, 1.3, c1), lerp(0.95, 0.9, c1), lerp(0.95, 0.7, c1)]; };
      b.sweep(lines(-Z, Z, 0.35).map(z => [...x, z]), w, b.seg(10, 6), { mat: 'pipe', shade: rusty }); for (let z = -Z + 0.7 + i * 0.13; z < Z - 0.1; z += 1.6) b.sweep([[...x, z - 0.03], [...x, z + 0.03]], w * 1.4, b.seg(10, 6), { mat: 'pipe', shade: rusty });
      for (const z of proud ? zr : lines(-Z + 0.3, Z - 0.3, 1.2)) { pad(C, I, rect(z - 0.02, z + 0.02, sp - w - 0.03, sp + w + 0.03), 'iron', { d0: 0, d1: proud + 0.03, dark: 0.9 }); b.sweep([[...x, z - 0.02], [...x, z + 0.02]], w * 1.14, b.seg(10, 6), { mat: 'iron' }); }
    }
    C.out(b, 'iron', { smooth: 30 });
    if (p.lamps) { const sl = clamp(last + (p.pipes ? 0.2 : f.rise(h * 0.72) - from), 0.4, open ? S1 - 0.2 : f.all / 2), N = f.P(sl, 1).map((x, i) => x - f.P(sl, 0)[i]), high = shafts.length || zr.length; if (!high) taken.length = 0; else if (f.rise(iy + R1 * 1.4) < sl) taken.splice(zr.length + shafts.length); for (let i = 0; i < p.lamps; i++) { const z = spot(lerp(-Z, Z, (i + 0.5) / p.lamps), 0.15, Z); if (z != null) light(...f.P(sl, -0.004), N, z); } }
  }
  function places(n) { return Array.from({ length: n }, (_, i) => lerp(-Z, Z, (i + 0.5) / n)); }

  /* ---------- chamber ---------- */
  function hall() {
    const e0 = -cb, e1 = -ca, wall = track([[-Hc, 0], [-Hc, Hh]], true), roofY = Hh + (open ? 0 : D), stony = r > 0; // the channel along x lies between z = e0 and e1
    const turn = i => b.group.bind(b, [0, 0, 0], [0, i * 90, 0]), [north, east, south, west] = arms, blind = [0, 1, 2, 3].filter(i => !arms[i]), Hi = [[-Hc, ca], [cb, Hc]];
    const n2 = blind.length ? p.inlets : 0, R1 = min(p.ir, h * 0.2, Hc * 0.4), iy = clamp(p.iy, R1 * 1.35 + 0.03, Hh - R1 * 1.35 - 0.1), e = min(0.36, Hc * 0.3), xs2 = -Hc + e + 0.1, manhole = p.hatches && !open, arch = f.Q.slice().reverse(), trimW = brick ? 0.24 : 0.2;

    // walls. In the frame of each, the wall is on the left.
    for (let i = 0; i < 4; i++) turn(i + 1)(() => {
      const holes = [], full = [], runs = [], mouths = [], I = { at: (u, v, d) => [...wall.P(v, d), u], flip: true, lines: wall.folds }, gw = { fade: () => 1, vary: grain(() => 1) }, ws = wallShade(gw, sd + i * 13), over = i * 7.3;
      if (arms[i]) { holes.push(hole(arch)); full.push(hole(f.cuts(0, f.all, 9).map(s => f.P(s, 0.0001 - trimW * 0.7)).reverse())); } else {
        const at = blind.indexOf(i), c = Array.from({ length: n2 }, (_, j) => j).filter(j => j % blind.length === at).length; taken.length = 0;
        for (let j = 0; j < c; j++) { const z = spot(lerp(-Hc, Hc, (j + 0.5) / c), R1 * 1.4 + 0.05, Hc); if (z == null) continue; const H = hole(PS.circle(R1 * 1.17, 12).map(v => [z + v[0], iy + v[1]])); holes.push(H); full.push(H); runs.push({ z, y: iy, r: R1 }); mouths.push(z); }
      }
      const w = { f: wall, S: Hh, s0: 0, z0: -Hc, z1: Hc, I, holes, wide: full, kind: p.wall, size, damage: p.damage, rust: 0, marks: true, T: t, R: r, shade: (u, v) => ws(u + over, v, v) }; finish(b, q, gw, w); slime(wall, I, -Hc, Hc, Hh, full, gw, runs); for (const z of mouths) { const n = spills.length; mouth(wall, z, iy, R1); for (let j = n; j < spills.length; j++) spills[j] = spun(spills[j], i + 1); }
      if (arms[i]) { // stones round the opening
        const n = new Net(), c = max(7, round(f.all / (brick ? 0.13 : 0.34))), pts = f.cuts(0, f.all, 9), corner = pts.slice(1, -1); for (let j = 0; j < c; j++) { const s0 = f.all * j / c + 0.005, s1 = f.all * (j + 1) / c - 0.005, S2 = [s0, ...corner.filter(s => s > s0 + 0.01 && s < s1 - 0.01), s1], kk = q.range(0.84, 1.08), T2 = tone(-0.4 * smooth(0.7, 0, f.P((s0 + s1) / 2, 0)[1])); for (let x = 0; x < S2.length - 1; x++) { const P = [[S2[x], 0], [S2[x], -trimW], [S2[x + 1], -trimW], [S2[x + 1], 0]].map(([s, d]) => f.P(s, d)); if (area(P) < 0) P.reverse(); pad(n, I, P, brick && j % 4 === 1 ? 'brick2' : brick ? 'brick' : 'trim', { d0: -0.03, d1: 0.035, bev: 0.006, k: mul(T2, kk), dark: 0.55 }); } } n.out(b, 'trim', { smooth: 35 });
      }
      if (p.lamps > i) { const free2 = Hc - (arms[i] ? wide + trimW : 0), z = arms[i] ? -(Hc + wide + trimW) / 2 : 0, y = arms[i] ? min(h * 0.75, Hh - 0.3) : min(max(iy + (n2 ? R1 * 1.4 + 0.25 : 0), h * 0.75), Hh - 0.2); if (free2 > 0.24) light(-Hc - 0.004, y, [1, 0], z); }
    });
    // passages through the walls
    for (let i = 0; i < 4; i++) turn(i)(() => {
      const face = { at: (u, v, d) => [u, v, Z + d], flip: false }, n = new Net(), holes = [];
      if (arms[i]) {
        const I = { at: (u, v, d) => [...f.P(v, d), u], flip: true, lines: f.folds }, ws = wallShade(still, sd), w = { f, S: f.all, s0: 0, z0: Hc - 0.01, z1: Z, I, holes: [], wide: [], kind: p.wall, size, damage: p.damage, rust: 0, marks: false, T: t, R: r, seal: true, shade: (u, v) => ws(Z, f.P(v, 0)[1], v) }; finish(b, q, still, w); cap(b, b.fork(2), still, w, 1);
        holes.push(hole(f.cuts(0, f.all, 9).map(s => f.P(s, -D)).reverse()), hole(rect(X0, X1, -G, 0.0005)));
      }
      const lo = stony ? -F : -F, us = [-Z, Z], vs = lines(lo, roofY, 0.5);
      if (stony) { skin(n, face, lines(-Z, Z, 0.5), vs, holes, 'rock', { y: -0.05, k: () => 0.4 }); cobbles(b, q, n, face, [-Z, Z, lo, roofY], max(0.3, sqrt(2 * Z * (roofY + F) * 4 / (1.45 * [160, 420, 700][k]))), holes, { d0: -0.05, d1: arms[i] ? 0 : 0.045, rough: arms[i] ? 0.025 : 0.045, slots: ['rock', 'rock2'] }); }
      else skin(n, face, lines(-Z, Z, 0.4), lines(lo, roofY, 0.4), holes, 'concrete', { k: (u, v) => 0.85 + fbm(u, v, i, 31, 2) * 0.2 });
      n.out(b, stony ? 'rock' : 'concrete', { smooth: 30 }); if (i === 0 && p.bars !== 'none' || i === 2 && p.bars === 'both' && arms[2]) gate(Z - 0.12);
    });

    // roof, or the tops of the walls where it is cut off
    const n = new Net(), S4 = [xs2 - e, xs2 + e], gap = manhole ? [hole(rect(S4[0], S4[1], S4[0], S4[1]))] : [], up = { at: (u, v, d) => [u, roofY + d, v], flip: true }, st = [0.5, 0.25, 0.15][k];
    if (open) for (const [o, i, s, d] of [[Hc + t, Hc, plain, 0], [Z, Hc + t, 'rock', 1]]) { if (o - i < 0.01) continue; for (const P of [[-o, o, i, o], [-o, o, -o, -i], [-o, -i, -i, i], [i, o, -i, i]]) if (d) { skin(n, up, [P[0], P[1]], [P[2], P[3]], [], 'rock', { y: -0.04, k: () => 0.4 }); cobbles(b, q, n, up, P, clamp(r * 0.7, 0.14, 0.3), [], { d0: -0.04, d1: 0.004, rough: 0.02, slots: ['rock', 'rock2'] }); } else courses(n, up, P); }
    else {
      const down = { at: (u, v, d) => [u, Hh - d, v], flip: false }; skin(n, down, lines(-Hc, Hc, st), lines(-Hc, Hc, st), gap, 'concrete', { k: (x, z) => tone(fbm(x * 0.8, z * 0.8, 0.5, sd + 43, 4) * 0.4 + PS.noise(x * 11, z * 11, 0.5, sd + 44) * 0.07 - 0.12) });
      for (const s of [-1, 1]) b.box(2 * Hc + 0.04, 0.2, 0.24, { at: [0, Hh - 0.09, s * min(Hc * 0.34, Hc - 2 * e - 0.4)], mat: 'ribstone', bev: 0.02 });
      const og = manhole ? [hole(rect(S4[0] - 0.1, S4[1] + 0.1, S4[0] - 0.1, S4[1] + 0.1))] : []; if (stony) { skin(n, up, lines(-Z, Z, 1), lines(-Z, Z, 1), og, 'rock', { y: -0.05, k: () => 0.4 }); cobbles(b, q, n, up, [-Z, Z, -Z, Z], max(0.34, sqrt(4 * Z * Z / (1.45 * [60, 150, 260][k]))), og, { d0: -0.05, d1: 0.05, rough: 0.05, slots: ['rock', 'rock2'] }); } else skin(n, up, lines(-Z, Z, st), lines(-Z, Z, st), og, 'concrete', { k: (x, z) => 0.95 + fbm(x, z, 0.5, 33, 2) * 0.15 });
    }
    skin(n, { at: (u, v) => [u, -F, v], flip: false }, lines(-Z, Z, 1), lines(-Z, Z, 1), [], stony ? 'rock' : 'slab2', { k: () => 0.55 }); n.out(b, 'concrete', { smooth: 30 });
    if (manhole) chimney(xs2, xs2, e, () => Hh, () => roofY, 0);

    // ground: walkways in the corners and where there is no opening, channels to the openings, and the place where they meet
    const E = Hc + 0.01, flatAt = (x0, x1, z0, z1) => lay([[x1, 0], [x0, 0]], z0, z1), kIn = lw ? kw : 0;
    for (const [x0, x1] of [[-E, ca], [cb, E]]) for (const [z0, z1] of [[-E, e0], [e1, E]]) flatAt(x0, x1, z0, z1);
    if (!north) flatAt(ca, cb, e1, E); if (!south) flatAt(ca, cb, -E, e0); if (!east) flatAt(cb, E, e0, e1); if (!west) flatAt(-E, ca, e0, e1);
    const sills = () => { if (lw) flatT(-a - 0.01, ca); if (p.ledge === 'both') flatT(cb, a + 0.01); }; let zs = [0, 0], tn = false; const flatT = (x0, x1) => lay([[x1, 0], [x0, 0]], zs[0], zs[1], tn);
    const along = (plus, minus, lo, hi, turned) => { tn = turned; if (plus) { channel(hi, Z, turned); zs = [E, Z]; sills(); section(Z, 1); } if (minus) { channel(-Z, lo, turned); zs = [-Z, -E]; sills(); section(-Z, -1); } }; // lo and hi: where the crossing begins
    along(north, south, e0, e1, false); turn(1)(() => along(east, west, ca, cb, true));
    if (bed === 'flat') {
      lay([[cb, -cd], [ca, -cd]], e0, e1); if (!west) lay([[ca, -cd], [ca, 0]], e0, e1); if (!east) lay([[cb, 0], [cb, -cd]], e0, e1);
      turn(1)(() => { if (!north) lay([[ca, -cd], [ca, 0]], ca, cb, true); if (!south) lay([[cb, 0], [cb, -cd]], ca, cb, true); });
    } else {
      const c = new Net(), fill = L => L.flatMap((x, i) => i ? lines(L[i - 1], x, [0.4, 0.2, 0.12][k]).slice(1) : [x]), X = fill([...new Set([...xs, c0])].sort((x, y) => x - y)), Zs = X.map(x => -x).reverse(), H = X.map(x => Zs.map(z => { const A = bottom(x), B = bottom(-z), ax = x > c0 ? east : x < c0 ? west : 1, az = z > -c0 ? north : z < -c0 ? south : 1; return ax && az ? min(A, B) : az ? A : ax ? B : max(A, B); }));
      for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Zs.length - 1; j++) { const P = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([x, z]) => [X[x], H[x][z], Zs[z]]), same = (X[i] + X[i + 1]) / 2 > c0 === (Zs[j] + Zs[j + 1]) / 2 > -c0; for (const v of same ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) c.face(XYZ, v.map(o => pt(...P[o], mul(groundShade(...P[o]), p.floor === 'concrete' ? 1 : 0.84))), 'slab'); } c.out(b, 'slab', { smooth: 50 });
    }
    // edges of the channels; the ones along z take the corners
    const Zk = lw ? Z : Hc, right = p.ledge === 'both' ? Z : Hc, o = 0.015;
    for (const [on, s, y] of [[north, 1, e1], [south, -1, e0]]) { const go = (x0, x1, za, zb) => kerb(x0, x1, min(za, zb), max(za, zb)); if (on) { go(ca - kw, ca + o, y, s * Zk); go(cb - o, cb + kw, y, s * right); } else go(ca - kw, cb + kw, y - s * o, y + s * kw); }
    for (const [on, s, x] of [[east, 1, cb], [west, -1, ca]]) { const go = (xa, xb, z0, z1) => kerb(min(xa, xb), max(xa, xb), z0, z1); if (on) { go(x + s * kw, s * Zk, e1 - o, e1 + kw); go(x + s * kw, s * right, e0 - kw, e0 + o); } else go(x - s * o, x + s * kw, e0, e1); }
    if (p.rail) {
      const m2 = kw / 2; for (const [on, s, y] of [[north, 1, e1 + m2], [south, -1, e0 - m2]]) if (on) { rail(ca - m2, y, ca - m2, s * Zk); rail(cb + m2, y, cb + m2, s * right); } else rail(ca - m2, y, cb + m2, y);
      for (const [on, s, x] of [[east, 1, cb + m2], [west, -1, ca - m2]]) if (on) { rail(x, e1 + m2, s * Zk, e1 + m2); rail(x, e0 - m2, s * right, e0 - m2); } else rail(x, e0 - m2, x, e1 + m2);
    }
    if (wet) {
      const [w0, w1] = shore || [-Hc, Hc], v0 = shore ? w0 : -shoreAt(), v1 = shore ? w1 : shoreAt(); pool(w0, w1, -w1, -w0);
      if (north) pool(v0, v1, -w0, Z); if (south) pool(v0, v1, -Z, -w1); if (east) pool(w1, Z, -v1, -v0); if (west) pool(-Z, w0, -v1, -v0);
    }
  }
  function spun(v, i) { const c = [1, 0, -1, 0][i % 4], s = [0, 1, 0, -1][i % 4]; return [v[0] * c + v[1] * s, v[1] * c - v[0] * s, v[2], i % 4]; }
  /* Top of a wall: a row of bricks or stones, or concrete. */
  function courses(n, f2, [x0, x1, z0, z1]) {
    if (p.wall === 'concrete') { skin(n, f2, lines(x0, x1, 0.3), lines(z0, z1, 0.3), [], 'concrete', { k: (x, z) => 0.95 + PS.noise(x * 4, z * 4, 0.5, 7) * 0.1 }); return; }
    skin(n, f2, [x0, x1], [z0, z1], [], 'mortar', { y: -0.012 }); const al = x1 - x0 > z1 - z0, L = al ? x1 - x0 : z1 - z0, W = al ? z1 - z0 : x1 - x0, rows = brick ? max(1, round(W / 0.13)) : 1, cols = max(1, round(L / (brick ? 0.27 : 0.45)));
    for (let i = 0; i < rows; i++) for (let j = 0; j <= cols; j++) { const s0 = max(0, L * (j - (i % 2) / 2) / cols) + 0.005, s1 = min(L, L * (j + 1 - (i % 2) / 2) / cols) - 0.005, w0 = W * i / rows + 0.005, w1 = W * (i + 1) / rows - 0.005; if (s1 - s0 < 0.02) continue; pad(n, f2, al ? rect(x0 + s0, x0 + s1, z0 + w0, z0 + w1) : rect(x0 + w0, x0 + w1, z0 + s0, z0 + s1), q.chance(0.25) ? plain + '2' : plain, { d0: -0.012, d1: -q.next() * 0.004, bev: 0.005, k: q.range(0.86, 1.1), square: true }); }
  }

  /* ---------- things on the ground ---------- */
  function spill() { // water from the inlets on its way to the channel
    for (const v of spills) {
      if (!v) continue; const [x, z, w, i] = v, n = new Net(), side = i == null ? x < c0 ? 0 : 2 : i % 4, to = [ca, -ca, cb, -cb][side], ax = side % 2 ? 1 : 0, s = side === 0 || side === 3 ? 1 : -1; // direction in which the channel lies: +x, +z, -x, -z by the wall it comes from
      const inward = side === 0 ? 1 : side === 2 ? -1 : side === 1 ? -1 : 1, P0 = ax ? z : x, C = ax ? x : z, end = to + (ax ? 0 : 0) - 0, A = P0 - inward * w * 1.5, B2 = end, lo = min(A, B2), hi = max(A, B2); if (hi - lo < 0.05 || s === 0) continue;
      const M = (u, c) => 1 - abs(c - C) / (w * (0.95 + smooth(0, 0.6, abs(u - P0)) * 0.5)) + PS.noise(u * 5, c * 5, 0.5, sd + 35) * 0.45 - smooth(w * 0.7, w * 1.5, inward * (P0 - u)) * 1.2, us = lines(lo, hi, 0.07), vs = lines(C - w * 2.6, C + w * 2.6, 0.07); film(n, ax ? { at: (u, c, d) => [c, d, u], flip: false } : laid, us, vs, [], M, 'stream', { y: kh + 0.006, k: (u, c) => 0.78 + PS.noise(u * 7, c * 7, 0.5, sd + 36) * 0.2 }); n.out(b, 'stream', { over: true, smooth: 80 });
    }
  }
  function debris() {
    if (!p.rubble) return; const lots = []; // strips along the walls: [axis, wall, inward, from, to, width]
    if (chamber) { for (const s of [-1, 1]) for (const [c, e] of Hc - a > 0.3 ? [[-Hc, -a - 0.1], [a + 0.1, Hc]] : []) lots.push([0, s * Hc, -s, c, e, Hc - (s < 0 ? -ca : cb) - kw], [1, s * Hc, -s, c, e, Hc - (s < 0 ? cb : -ca) - kw]); }
    else { if (lw > 0.25) lots.push([0, -a, 1, -Z, Z, lw - kw]); if (p.ledge === 'both') lots.push([0, a, open ? 0.6 : -1, -Z, Z, open ? min(0.2, X1 - a) : lw - kw]); }
    for (const [ax, at, s, c, e, w] of lots) for (let i = 0, m2 = min(40, round((2 + (e - c) * 9) * p.rubble * [0.6, 1, 1.5][k])); i < m2; i++) {
      const big = q.chance(0.15), sz = big ? q.range(0.06, 0.12) : q.range(0.015, 0.05), far = sz + q.next() ** 2 * max(0, w - 2 * sz), u = at + s * far, v = q.range(c + sz + 0.03, e - sz - 0.03), P = ax ? [v, 0, u] : [u, 0, v]; if (e - c < 4 * sz || w < 2.4 * sz) continue;
      if (brick && q.chance(0.45)) { b.box(0.2 * q.range(0.5, 1), 0.07, 0.1, { at: [P[0], 0.034, P[2]], rot: [q.sym(7), q.range(0, 180), q.sym(7)], mat: q.chance(0.3) ? 'brick2' : 'brick', bev: 0.008, tint: q.sym(1) }); continue; }
      const H = []; for (let j = 0; j < 8; j++) { const o = q.range(0, PI * 2), y = q.range(-0.6, 1), l = sqrt(1 - y * y); H.push([cos(o) * l, y, sin(o) * l, sz * q.range(0.6, 0.95)]); } for (const v2 of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) H.push([...v2, sz]); H.push([0, -1, 0, sz * 0.45]); b.hull(H, { at: [P[0], sz * 0.42, P[2]], size: sz * 3, mat: p.wall === 'stone' ? 'stone2' : 'concrete', tint: q.sym(1), smooth: 20 });
    }
  }
}
})();
