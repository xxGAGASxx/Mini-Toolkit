/* Grounds: modular blocks of ground cut open at the sides, with a surface (grass, concrete or bricks) on soil on rock,
 * a layer of concrete or metal on a layer of bricks, or stone on soil; and a block of solid rock.
 *
 * A piece is a rectangle whose sides are either finished, with the layers showing, or joined, cut flat so that the
 * next piece fits. Everything that touches a joined side (bands of soil, relief, turf) runs into a profile that does
 * not depend on the seed there, so pieces of the same depth and layer settings fit each other in any variation.
 * The pivot stays under the middle of the rectangle, whatever hangs over its edges.
 *
 * Walls are built along a path of [x, z] points that keeps the outside on the same hand:
 * front towards +x, right towards -z, back towards -x, left towards +z.
 */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, norm, add, sub, mul } = PS, N = PS.nature, { Soup, fbm, smooth, polar, mix } = N;
const { min, max, sin, cos, PI, round, abs, sqrt, floor, ceil, hypot } = Math, TAU = PI * 2, DEG = 180 / PI, UP = [0, 1, 0];
const mod = (a, n) => (a % n + n) % n;

/* ---------- pieces and their layers ---------- */

/* Which sides are finished: front, right, back, left. */
const PIECES = { block: [1, 1, 1, 1], mid: [1, 0, 1, 0], left: [1, 0, 1, 1], right: [1, 1, 1, 0], edge: [1, 0, 0, 0], cornerl: [1, 0, 0, 1], cornerr: [1, 1, 0, 0], fill: [0, 0, 0, 0] };
const PIECE = S('piece', 'Piece', { block: 'Whole block', left: 'Left end', mid: 'Middle', right: 'Right end', cornerl: 'Front left corner', edge: 'Front edge', cornerr: 'Front right corner', fill: 'Center' }, 'block');
const joined = p => p.piece !== 'block', hasFront = p => !!PIECES[p.piece][0], hasBack = p => !!PIECES[p.piece][2], hasSide = p => PIECES[p.piece].some(x => x);
const only = (when, param) => Object.assign(param, { when });
const SIZE = () => [PIECE, R('l', 'Length', 1, 20, 0.5, 6, 'm'), R('d', 'Width', 1, 5, 0.5, 2, 'm'), S('earth', 'Soil', { loam: 'Brown soil', clay: 'Red clay', sand: 'Sand' }, 'loam')];
const LAYERS = top => [R('top', 'Surface thickness', 0.06, 0.4, 0.01, top, 'm'), R('soil', 'Soil depth', 0, 4, 0.05, 0.55, 'm'), R('rock', 'Rock depth', 0, 3, 0.05, 0.35, 'm'), only(hasSide, R('bands', 'Soil bands', 1, 10, 1, 5)), only(hasSide, R('relief', 'Wall relief', 0, 1.5, 0.05, 1)), only(hasSide, R('stones', 'Stones in soil', 0, 1, 0.05, 0.5))];
const CLOSE = () => only(joined, T('close', 'Close joined sides', true));
const EARTH = { soil: ['Topsoil', '#554438', 0.97], clay: ['Light soil', '#97795a', 0.97], loam: ['Dark soil', '#6b5140', 0.97], stone: ['Rock', '#8d8980', 0.93], stone2: ['Second rock', '#7a6b5c', 0.93] };
const SOILS = {
  clay: { colors: { soil: '#593b31', clay: '#a06c52', loam: '#774838', stone: '#8c8079', stone2: '#7b5e50' } },
  sand: { colors: { soil: '#85735a', clay: '#bfa882', loam: '#9d8566', stone: '#9b9384', stone2: '#8a7860' } }
};
const INSET = 0.07; // how far the walls stand back from the edge of the surface
/* Most faces a piece may have. A browser cannot take many more in one step, so long and deep pieces get larger stones and wider,
 * fewer blades of grass. WALL and ROCK are the shares of the soil and of the rock under it. */
const FACES = 58000, WALL = 9000, ROCK = 13000;

/* Works out the layers of a piece. All of it is the same for every seed, except g.sd. */
const plan = (b, p, q) => {
  const open = PIECES[p.piece], X = p.l / 2, Z = p.d / 2, hr = p.rock, y1 = hr + p.soil, f = new PS.Rng(77), bands = [];
  if (hr > 0) bands.push({ s: 'loam', h: hr, out: -0.03, dark: 0.62 });
  if (p.soil > 0) {
    const m = p.bands, W = Array.from({ length: m }, () => f.range(0.6, 1.5)), sum = W.reduce((x, y) => x + y), n0 = bands.length;
    for (let i = 0; i < m; i++) bands.push({ s: i === m - 1 ? 'soil' : (m - i) % 2 ? 'loam' : 'clay', h: p.soil * W[i] / sum, out: (m - i) % 2 ? f.range(0, 0.015) : f.range(0.022, 0.045), dark: 1 });
    if (n0) bands[n0].out = max(bands[n0].out, 0.02);
  }
  const B = [0]; for (const x of bands) B.push(B[B.length - 1] + x.h);
  const A = B.map((_, i) => i && i < bands.length ? min(bands[i - 1].h, bands[i].h, 0.3) * 0.42 : 0); // how far a border between bands may wander
  b.foot = [0, 0]; const long = (open[0] + open[2]) * p.l + (open[1] + open[3]) * p.d, T = [[0, 0.5], [0, 0.16, 0.5, 0.82], [0, 0.1, 0.28, 0.5, 0.72, 0.9]][b.detail > 1 && p.bands > 6 ? 1 : b.detail];
  const g = { p, q, X, Z, open, hr, y1, H: y1 + p.top, bands, B, A, sd: q.int(1, 9999), T, long, step: max([0.27, 0.135, 0.07][b.detail], long * bands.length * T.length / WALL) };
  /* 0 at a joined side, 1 well inside or at a finished one */
  g.free = (x, z, w) => { const D = [Z - z, X - x, z + Z, x + X]; let k = 1; D.forEach((d, i) => { if (!open[i]) k = min(k, smooth(0, w || 0.4, d)); }); return k; };
  /* distance to the nearest finished side */
  g.rim = (x, z) => { const D = [Z - z, X - x, z + Z, x + X]; let k = 1e9; D.forEach((d, i) => { if (open[i]) k = min(k, d); }); return k; };
  return g;
};

/* ---------- walls ---------- */

/* Splits a path into columns. pts are [x, z, tag]; the tag belongs to the stretch that starts there. ends tells which ends are joined. */
const walk = (pts, closed, step, ends) => {
  const n = pts.length, m = closed ? n : n - 1, C = [], nrm = i => { const a = pts[i], c = pts[(i + 1) % n], l = hypot(c[0] - a[0], c[1] - a[1]); return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l, l]; }; let s = 0;
  for (let i = 0; i < m; i++) {
    const [nx, nz, l] = nrm(i), a = pts[i], c = pts[(i + 1) % n], k = max(1, round(l / step)), was = i || closed ? nrm(mod(i - 1, m)) : null;
    for (let j = 0; j < k; j++) C.push({ x: lerp(a[0], c[0], j / k), z: lerp(a[1], c[1], j / k), nx: nx + (!j && was ? was[0] : 0), nz: nz + (!j && was ? was[1] : 0), tag: a[2], s: s + l * j / k, turn: !j });
    s += l;
  }
  if (!closed) { const e = pts[n - 1], v = nrm(m - 1); C.push({ x: e[0], z: e[1], nx: v[0], nz: v[1], s, turn: true }); }
  for (const c of C) c.w = min(ends && ends[0] ? smooth(0, 0.4, c.s) : 1, ends && ends[1] ? smooth(0, 0.4, s - c.s) : 1);
  return C;
};
/* The finished sides as paths; neighboring sides share one. front is the path of the front side without its last corner. */
const runs = (g, front) => {
  const { X, Z, open } = g, P = [front || [[-X, Z]], [[X, Z]], [[X, -Z]], [[-X, -Z]]], out = [];
  if (open.every(x => x)) return [{ pts: P.flat(), closed: true }];
  for (let i = 0; i < 4; i++) if (open[i] && !open[mod(i - 1, 4)]) { const pts = []; let k = i; while (open[k % 4]) pts.push(...P[k++ % 4]); pts.push(P[k % 4][0]); out.push({ pts, closed: false, ends: [true, true] }); }
  return out;
};
/* One column of a wall, from the bottom up: positions and brightness. w is 0 where it has to fit the next piece. */
const column = (g, x, z, nx, nz, w) => {
  const { bands, B, A, sd, T, p } = g, n = bands.length, Y = B.map((y, i) => y + A[i] * lerp(PS.noise(i * 3.7 + 0.4, 0.5, 0.5, 5) * 0.8, clamp(fbm(x * 0.75, i * 5.3, z * 0.75, sd, 3) * 1.25, -1, 1), w)), V = [], K = [];
  const put = (i, t, y) => {
    const c = bands[i], u = Math.pow(sin(PI * t), 0.6), rough = (a, e, s) => { const crease = smooth(0.13, 0, abs(PS.noise(a * 1.9 + y * 2, y * 2.6, e * 1.9, s + 9))); return fbm(a * 2.9, y * 5.5, e * 2.9, s, 3) * 0.062 - crease * 0.032; };
    const e = lerp(rough(0.3, 0.3, 11), rough(x, z, sd + 60), w), o = -INSET + (c.out * u + e) * p.relief, f = lerp(PS.noise(0.5, y * 9, 0.5, 21), fbm(x * 1.7, y * 7, z * 1.7, sd + 90, 2), w);
    const k = clamp((0.72 + 0.32 * u + e * 5 + f * 0.27) * c.dark, 0.3, 1.5); V.push([x + nx * o, y, z + nz * o]); K.push([k * (1 + f * 0.07), k, k * (1 - f * 0.08)]);
  };
  for (let i = 0; i < n; i++) for (const t of T) put(i, t, lerp(Y[i], Y[i + 1], t)); if (n) put(n - 1, 1, Y[n]);
  return { V, K };
};
/* Wall of layers along a path. Returns at(u, y), a point on the wall at the column u (may be a fraction), and the columns.
 * skip(tag, y) leaves out faces, top cuts the wall off at that height. */
const cliff = (b, g, C, closed, o) => {
  o = o || {}; const n = C.length, cols = C.map(c => column(g, c.x, c.z, c.nx, c.nz, c.w)), m = cols[0].V.length, F = [], r = g.T.length; if (!m) return null;
  for (let j = 0; j < (closed ? n : n - 1); j++) { const k = (j + 1) % n; for (let i = 0; i < m - 1; i++) { if (o.skip && o.skip(C[j].tag, max(cols[j].V[i + 1][1], cols[k].V[i + 1][1]))) continue; F.push({ v: [j * m + i, k * m + i, k * m + i + 1, j * m + i + 1], s: g.bands[floor(i / r)].s }); } }
  const part = b.push(cols.flatMap(c => c.V.map(v => v.slice())), F, { mat: 'soil', smooth: 30, shade: cols.flatMap(c => c.K) });
  if (o.top != null) { PS.slice(part, 1, o.top); part.F = part.F.filter(f => f.v.every(i => part.V[i][1] <= o.top + 1e-5)); }
  const on = (j, y) => { const V = cols[mod(j, n)].V; let i = 0; while (i < m - 2 && V[i + 1][1] < y) i++; const t = clamp((y - V[i][1]) / (V[i + 1][1] - V[i][1] || 1), 0, 1); return [0, 1, 2].map(a => lerp(V[i][a], V[i + 1][a], t)); };
  return { C, n, closed, at: (u, y) => { const j = floor(u), A = on(j, y), D = on(closed ? j + 1 : min(j + 1, n - 1), y); return [0, 1, 2].map(a => lerp(A[a], D[a], u - j)); } };
};
/* Flat faces on the joined sides, and the underside. */
const close = (b, g, turf) => {
  const { X, Z, open, p } = g, P = [[-X, Z], [X, Z], [X, -Z], [-X, -Z]], NR = [[0, 1], [1, 0], [0, -1], [-1, 0]], r = g.T.length;
  if (g.bands.length) b.push([[-X, Z], [-X, -Z], [X, -Z], [X, Z]].map(([x, z]) => [x - Math.sign(x) * INSET * (open[x > 0 ? 1 : 3] ? 1.3 : 0), 0, z - Math.sign(z) * INSET * (open[z > 0 ? 0 : 2] ? 1.3 : 0)]), [{ v: [0, 1, 2, 3] }], { mat: 'loam', shade: () => 0.6 });
  if (!p.close) return;
  for (let i = 0; i < 4; i++) {
    if (open[i]) continue; const a = P[i], c = P[(i + 1) % 4], l = open[mod(i - 1, 4)] ? NR[mod(i - 1, 4)] : [0, 0], h = open[(i + 1) % 4] ? NR[(i + 1) % 4] : [0, 0], A = column(g, a[0], a[1], l[0], l[1], 0), C = column(g, c[0], c[1], h[0], h[1], 0), m = A.V.length, F = [];
    for (let j = 0; j < m - 1; j++) F.push({ v: [j, m + j, m + j + 1, j + 1], s: g.bands[floor(j / r)].s }); if (m) b.push(A.V.concat(C.V), F, { mat: 'soil', smooth: 1, shade: A.K.concat(C.K) });
    if (turf) turf(a, c, l, h);
  }
};
/* Keeps solid parts behind the cuts of the joined sides and above the floor. */
const trim = (b, g) => { const { X, Z, open } = g; for (const x of b.parts) for (const v of x.V) { v[0] = clamp(v[0], open[3] ? -1e9 : -X, open[1] ? 1e9 : X); v[2] = clamp(v[2], open[2] ? -1e9 : -Z, open[0] ? 1e9 : Z); v[1] = max(0, v[1]); } };

/* Blocky stone, w x h x d, with its face towards +z. Faces turned into the wall are left out. */
const block = (b, q, w, h, d, o) => {
  const P = []; for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const n = [q.sym(0.16), q.sym(0.16), q.sym(0.16)]; n[a] = s; P.push([...norm(n), q.range(0.92, 1)]); }
  for (let i = 0; i < 6; i++) P.push([...norm([(i & 1 ? 1 : -1) * q.range(0.4, 1), (i & 2 ? 1 : -1) * q.range(0.4, 1), q.range(0.2, 1)]), q.range(1.08, 1.36)]);
  N.stone(b, q, P, Object.assign({ size: [w / 2, h / 2, d / 2], fine: 0.95, round: 0, rough: 0.45, chips: 0, drop: v => v.every(e => e[2] < d * 0.08) }, o));
};
/* Courses of rock at the foot of a path. */
const rocks = (b, g, pts, closed) => {
  const { q, hr } = g, n = pts.length; if (hr <= 0) return;
  const heavy = b.detail > 1 && g.long * hr * 110 / (1.85 * 0.17 * 0.17) > ROCK, low = max(0.17, sqrt(g.long * hr * (b.detail > 1 && !heavy ? 110 : b.detail ? 80 : 25) / (1.85 * ROCK))), m = max(1, hr / low < 1.5 ? 1 : floor(hr / low + 0.35)), ch = hr / m; // height of a course
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i], c = pts[(i + 1) % n], l = hypot(c[0] - a[0], c[1] - a[1]), d = [(c[0] - a[0]) / l, (c[1] - a[1]) / l], nr = [-d[1], d[0]]; if (a[2] === 'void') continue;
    for (let k = 0; k < m; k++) for (let s = 0; s < l - 0.02;) {
      let w = max(ch, 0.12) * q.range(1, 2.7); if (l - s - w < ch * 0.8) w = l - s;
      const big = !k && m > 1 && q.chance(0.25), hh = min(ch * (big ? 1.75 : q.range(0.85, 1.15)), hr * 1.1), dp = 0.2, out = -INSET + q.range(0.005, 0.06) * (0.4 + 0.6 * g.p.relief), gone = k === m - 1 && m > 1 && q.chance(0.14), x = s + w / 2, mat = q.chance(k ? 0.25 : 0.6) ? 'stone2' : 'stone'; s += w; if (gone) continue;
      b.group([a[0] + d[0] * x + nr[0] * (out - dp / 2), k * ch + hh / 2, a[1] + d[1] * x + nr[1] * (out - dp / 2)], [0, Math.atan2(nr[0], nr[1]) * DEG, q.sym(2) * b.wonk], () => block(b, q, w * 1.03, hh * 1.05, dp, { mat, fine: heavy ? 1.75 : 0.95 }));
    }
  }
};
/* Stones and grit stuck in the soil. */
const studs = (b, g, w) => {
  const { q, p } = g; if (!w || !p.stones || p.soil < 0.1) return; const L = w.n * g.step, area = L * p.soil, many = area * 5 * p.stones, big = round(min(many, [90, 60, 45][b.detail])), grow = min(1.7, sqrt(many / max(1, big))), s = new Soup();
  const spot = low => { const u = q.range(0, w.closed ? w.n : w.n - 1.001), c = w.C[floor(u)], y = lerp(g.hr, g.y1, q.range(0.04, low)); return c.w > 0.8 && c.tag !== 'void' && !(w.top && y > w.top - 0.06) ? [w.at(u, y), norm([c.nx, 0, c.nz])] : null; };
  for (let i = 0; i < big; i++) { const at = spot(0.86), e = q.range(0.028, 0.075) * (i % 5 ? 1 : 1.5) * grow, a = q.range(0, 360), mat = q.chance(0.3) ? 'stone2' : 'stone', planes = N.cuts(q, 10, 0.6); if (at) b.group(add(at[0], mul(at[1], -e * 0.1)), [q.sym(25), a, q.sym(25)], () => N.stone(b, q, planes, { size: [e * 1.2, e * 0.8, e], fine: 1.6, round: 0, rough: 0.5, chips: 0, mat })); }
  if (b.detail) for (let i = 0, m = min(round(area * 26 * p.stones), 180); i < m; i++) { const at = spot(0.99), e = q.range(0.006, 0.014); if (at) N.blob(s, at[0], [e * 1.2, e * 0.8, e], q.range(0.75, 1.15), { seg: 4, rings: 3, seed: i, amp: 0.5, slot: q.chance(0.4) ? 'stone2' : 'stone' }); }
  s.N.length = 0; s.push(b, 'stone', { smooth: 30 });
};

/* ---------- grass ---------- */

prop({
  id: 'grassground', name: 'Grass ground', cat: 'Grounds', style: { wonk: 0.5, wear: 0.3, tint: 0.5, grad: 0.2, edge: 0 },
  params: [SIZE()[0], S('type', 'Type', { meadow: 'Meadow', lawn: 'Lawn', dry: 'Dry grass', snow: 'Snow' }, 'meadow'), ...SIZE().slice(1), R('grass', 'Grass density', 0, 1.5, 0.05, 0.8), R('blade', 'Grass length', 0.02, 0.2, 0.005, 0.06, 'm'), R('tufts', 'Tall tufts', 0, 1, 0.05, 0.5), R('dirt', 'Bare earth', 0, 1, 0.05, 0.45), R('bumps', 'Bumps', 0, 1, 0.05, 0.4), R('rocks', 'Rocks', 0, 20, 1, 5), R('flowers', 'Flowers', 0, 40, 1, 10), only(hasSide, R('roots', 'Roots', 0, 1, 0.05, 0.5)), ...LAYERS(0.1), CLOSE()],
  colors: Object.assign({ turf: ['Ground cover', '#5b6a3a', 0.95], blade: ['Grass', '#7b8e4c', 0.85], dry: ['Dry grass', '#a39a58', 0.9], dirt: ['Bare earth', '#86705a', 0.98], petal: ['Petals', '#ebe7da', 0.75], heart: ['Yellow flowers', '#d3a63a', 0.8], root: ['Roots', '#b59b78', 0.95] }, EARTH),
  looks: { earth: SOILS, type: {
    lawn: { colors: { turf: '#55702f', blade: '#6f9040' }, params: { grass: 1.1, blade: 0.04, tufts: 0, dirt: 0, bumps: 0.1, rocks: 0, flowers: 0 } },
    dry: { colors: { turf: '#857643', blade: '#a59653', dry: '#c0ad70', dirt: '#99795a' }, params: { grass: 0.65, blade: 0.08, tufts: 0.8, dirt: 0.65, flowers: 0, rocks: 6 } },
    snow: { colors: { turf: '#e6ecf0', blade: '#8d8f60', dry: '#a99c6c', dirt: '#cfd8df' }, params: { grass: 0.08, blade: 0.09, tufts: 0.45, dirt: 0.3, flowers: 0, top: 0.14, bumps: 0.7 } }
  } },
  make(b, p) {
    const q = b.fork(), g = plan(b, p, q), { X, Z, open, H, y1, sd } = g, snow = p.type === 'snow', area = p.l * p.d, R0 = runs(g);
    /* How bare the ground is: a winding track and some patches. Above 0 is earth; joined sides are always covered. */
    const bare = (x, z) => { if (!p.dirt) return -1; const c = PS.noise(x * 0.42, 3.3, 0.5, sd + 11) * Z * 0.75, w = (0.05 + 0.3 * p.dirt) * (0.75 + 0.6 * PS.noise(x * 0.8, 7.7, 0.5, sd + 12)) * min(1, Z * 0.9), e = PS.noise(x * 2.7, 0.5, z * 2.7, sd + 13) * 0.17, track = w - abs(z - c) + e, spot = (fbm(x * 0.95, 9.5, z * 0.95, sd + 14, 2) - 0.82 + p.dirt * 0.5) * 0.45 + e * 0.6; return min(max(track, spot), (min(g.free(x, z, 0.5), smooth(0, 0.35, g.rim(x, z))) - 0.55) * 0.4); };
    const ground = (x, z) => H + fbm(x * 0.9, 0.5, z * 0.9, sd + 20, 2) * 0.075 * p.bumps * g.free(x, z, 0.5) * smooth(0, 0.3, g.rim(x, z)) - 0.018 * (1 - smooth(0, 0.12, g.rim(x, z))) - (snow ? 0.045 : 0.022) * smooth(-0.02, 0.1, bare(x, z)); // a joined side is level, and rounded off only towards finished ones

    for (const r of R0) { // layers, then the edge of the turf that hangs over them
      const C = walk(r.pts, r.closed, g.step, r.ends), w = cliff(b, g, C, r.closed); rocks(b, g, r.pts, r.closed); studs(b, g, w); if (w && p.roots && p.soil >= 0.15 && !snow) hang(w);
      const m = 6, V = [], K = [], F = [], n = C.length; for (const c of C) { const rag = lerp(0.25, PS.noise(c.x * 6.5, 0.5, c.z * 6.5, sd + 30) * 0.6 + PS.noise(c.x * 17, 0.5, c.z * 17, sd + 31) * 0.6, c.w) * (snow ? 0.02 : 0.035), o = lerp(0, PS.noise(c.x * 3, 2.5, c.z * 3, sd + 32), c.w) * 0.014, b0 = min(y1, H - 0.05) - 0.012 - rag; for (const [e, y, k] of [[-0.05, ground(c.x - Math.sign(c.nx) * 0.05, c.z - Math.sign(c.nz) * 0.05) - 0.002, 1], [-0.012, H - 0.02, 1.02], [0.014 + o, H - 0.045, 1], [0.016 + o, lerp(H, b0, 0.7), 0.86], [0 + o, b0, 0.6], [-INSET - 0.03, b0 + 0.012, 0.4]]) { V.push([c.x + c.nx * e, y, c.z + c.nz * e]); K.push(k); } }
      for (let j = 0; j < (r.closed ? n : n - 1); j++) { const k = (j + 1) % n; for (let i = 0; i < m - 1; i++) F.push({ v: [j * m + i, j * m + i + 1, k * m + i + 1, k * m + i] }); }
      if (!r.closed && p.close) F.push({ v: Array.from({ length: m }, (_, i) => m - 1 - i) }, { v: Array.from({ length: m }, (_, i) => (n - 1) * m + i) }); b.push(V, F, { mat: 'turf', smooth: 60, shade: K });
    }
    close(b, g, (a, c, l, h) => { const e = -0.045, y = [min(y1, H - 0.05) - 0.012, H - 0.004]; b.push([[a[0] + l[0] * e, y[0], a[1] + l[1] * e], [c[0] + h[0] * e, y[0], c[1] + h[1] * e], [c[0] + h[0] * e, y[1], c[1] + h[1] * e], [a[0] + l[0] * e, y[1], a[1] + l[1] * e]], [{ v: [0, 1, 2, 3] }], { mat: 'turf', shade: () => 0.8 }); });

    // surface: a grid whose points move onto the border between grass and earth
    const x0 = -X + (open[3] ? 0.035 : 0), x1 = X - (open[1] ? 0.035 : 0), z0 = -Z + (open[2] ? 0.035 : 0), z1 = Z - (open[0] ? 0.035 : 0), cell = max([0.25, 0.1, 0.06][b.detail], sqrt(area / [700, 2600, 3600][b.detail])), nx = max(2, round((x1 - x0) / cell)), nz = max(2, round((z1 - z0) / cell)), V = [], M = [], id = (i, j) => i * (nz + 1) + j;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const in1 = i && i < nx && j && j < nz ? cell * 0.22 : 0; const x = lerp(x0, x1, i / nx) + q.sym(in1), z = lerp(z0, z1, j / nz) + q.sym(in1); V.push([x, 0, z]); M.push(bare(x, z)); }
    const W = V.map(v => v.slice()), M2 = M.slice(); if (p.dirt) for (let i = 1; i < nx; i++) for (let j = 1; j < nz; j++) { const a = id(i, j); let best = 0.5, to = null; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = id(i + u, j + v); if (M[a] * M[c] < 0) { const t = M[a] / (M[a] - M[c]); if (t < best) { best = t; to = c; } } } if (to != null) { W[a] = V[a].map((x, k) => lerp(x, V[to][k], best)); M2[a] = 0; } }
    const F = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const [a, c, d, e] = [id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)]; for (const v of (i + j) % 2 ? [[a, c, d], [a, d, e]] : [[a, c, e], [c, d, e]]) F.push({ v, s: M2[v[0]] + M2[v[1]] + M2[v[2]] > 0 ? 'dirt' : 'turf' }); }
    for (const v of W) v[1] = ground(v[0], v[2]);
    b.push(W, F, { mat: 'turf', smooth: 60, shade: W.map(v => { const w = g.free(v[0], v[2]), a = fbm(v[0] * 1.6, 0.5, v[2] * 1.6, sd + 40, 3) * w, f = PS.noise(v[0] * 11, 0.5, v[2] * 11, sd + 41) * w; return snow ? 1 + a * 0.06 : [1 + a * 0.24 + f * 0.09, 1 + a * 0.18 + f * 0.09, 1 + a * 0.12 + f * 0.06]; }) });

    // rocks, alone and in twos and threes
    const stones = []; for (let i = 0, a = 0; i < p.rocks; i++) {
      const s = min(X, Z, 1.4) * (i % 3 === 0 ? q.range(0.16, 0.24) : q.range(0.06, 0.13)); let x = 0, z = 0, ok = false;
      for (let t = 0; t < 14 && !ok; t++) { if (i % 3 === 1 && stones.length && t < 7) { const o = stones[stones.length - 1]; a = q.range(0, TAU); x = o[0] + cos(a) * (o[2] + s) * 0.92; z = o[1] + sin(a) * (o[2] + s) * 0.92; } else { x = q.range(-X, X); z = q.range(-Z, Z); } ok = abs(x) < X - s - 0.1 && abs(z) < Z - s - 0.1 && !stones.some(o => hypot(x - o[0], z - o[1]) < (o[2] + s) * 0.85); }
      const pl = N.cuts(q, 13, 0.55).concat([[0, 1, 0, q.range(0.42, 0.62)], [0, -1, 0, 0.3]]), turn = q.range(0, 360), hh = q.range(0.8, 1.25), mat = q.chance(0.25) ? 'stone2' : 'stone'; if (!ok) continue; stones.push([x, z, s]);
      b.group([x, ground(x, z) - s * 0.08, z], [q.sym(6), turn, q.sym(6)], () => N.stone(b, q, pl, { size: [s, s * hh, s * 0.8], fine: (i % 3 ? 0.8 : 0.42) * (p.rocks > 8 ? [1, 1.3, 1.8][b.detail] : 1), round: 0.12, rough: 0.8, crack: 0.4, chips: i % 3 ? 0 : 5, mat, cover: snow ? 'turf' : null }));
    }
    if (p.dirt && b.detail && !snow) { const t = new Soup(); for (let i = 0, m = min(round(area * 60 * b.detail), 4000); i < m; i++) { const x = q.range(-X, X), z = q.range(-Z, Z), e = q.range(0.007, 0.018), k = q.range(0.8, 1.15); if (bare(x, z) > 0.02) N.blob(t, [x, ground(x, z) + e * 0.2, z], [e * 1.2, e * 0.7, e], k, { seg: 5, rings: 3, seed: i, amp: 0.5, slot: i % 3 ? 'stone' : 'stone2' }); } t.N.length = 0; t.push(b, 'stone', { smooth: 30 }); }
    trim(b, g);

    const s = new Soup(), under = (x, z, k) => stones.some(o => hypot(x - o[0], z - o[1]) < o[2] * (k || 0.72)), hue = (x, z, k) => { const e = fbm(x * 1.3, 4.5, z * 1.3, sd + 50, 2) * 0.17 + q.sym(0.12), h = q.sym(0.06) + e * 0.35; return [k * (1 + e + h), k * (1 + e + h * 0.3), k * (1 + e - h)]; }, slot = () => q.chance(p.type === 'dry' ? 0.35 : 0.07) ? 'dry' : 'blade';
    // short grass: single triangles, both sides, lit like the ground they stand on
    const want = area * 440 * p.grass, count = round(want * [0.28, 1, 1.9][b.detail]),
      edge = min(round(g.long * [14, 44, 85][b.detail] * min(1.3, 0.35 + p.grass)) * (snow ? 0.4 : 1), [900, 1700, 1900][b.detail]), clumps = min(round(area * 4.2 * p.tufts), [160, 90, 60][b.detail]), // fringe and tufts, which take 4 and about 45 faces each
      rest = FACES - b.parts.reduce((k, x) => k + x.F.length, 0) - edge * 4 - clumps * [12, 45, 60][b.detail] - p.flowers * [100, 150, 190][b.detail], n = floor(min(count, max(3000, rest / 2))), wide = clamp(sqrt(want / max(1, n)), 0.8, 2.6), fine = min(p.blade, 0.12);
    for (let i = 0; i < n; i++) {
      const x = -X + p.l * ((i * 0.7548776662 + 0.37) % 1), z = -Z + p.d * ((i * 0.5698402910 + 0.61) % 1), m = bare(x, z), a = q.range(0, TAU), l = q.range(0.15, 0.75), h = p.blade * q.range(0.55, 1.2) * (m > -0.05 ? 0.7 : 1), kind = slot(), c = hue(x, z, 1); if (m > (q.chance(0.1) ? 0.05 : -0.012) || under(x, z)) continue;
      const w = fine * 0.13 * wide * q.range(0.8, 1.25) + 0.0022, y = ground(x, z) - 0.004, d = [sin(a), cos(a)], t = q.range(0, TAU), u = [cos(t) * w, sin(t) * w], nn = norm([d[0] * 0.35, 1, d[1] * 0.35 + 0.12]), P = [[x - u[0], y, z - u[1]], [x + u[0], y, z + u[1]], [x + d[0] * l * h, y + h, z + d[1] * l * h]], K = [mix(c, 0.74), mix(c, 0.74), mix(c, 1.2)];
      const f = P.map((v, k) => s.v(v, K[k], nn)), r = P.map((v, k) => s.v(v, mix(K[k], 0.92), nn)); s.f([f[0], f[1], f[2]], kind); s.f([r[1], r[0], r[2]], kind);
    }
    const sg = 2 + b.detail, bend = (x, y, z, d, h, out, w, c, kind) => { const P = []; for (let i = 0; i <= sg; i++) { const t = i / sg; P.push([x + d[0] * out * t * t, y + h * (t - 0.3 * t * t * t * min(1, out / h)), z + d[2] * out * t * t]); } N.blade(s, P, d, t => t > 0.99 ? 0 : w * (1 - t * t * 0.75), t => mix(c, lerp(0.66, 1.18, t)), { slot: kind, n: norm(add(mul(d, 0.4), [0, 1, 0.15])) }); };
    // tall tufts, many of them beside the rocks
    for (let i = 0, m = clumps; i < m; i++) {
      const o = stones.length && i % 3 === 0 ? stones[i % stones.length] : null, a = q.range(0, TAU), x = o ? o[0] + cos(a) * o[2] * 1.02 : q.range(-X, X), z = o ? o[1] + sin(a) * o[2] * 0.9 : q.range(-Z, Z), k = q.int(5, 9) - (b.detail ? 0 : 3), big = q.range(0.7, 1.25); if (bare(x, z) > 0.02 || (!o && under(x, z, 0.95)) || abs(x) > X - 0.05 || abs(z) > Z - 0.05) continue;
      for (let j = 0; j < k; j++) { const t = q.range(0, TAU), d = polar(t, 0), h = p.blade * 2.3 * big * q.range(0.55, 1.1); bend(x + d[0] * h * 0.1, ground(x, z) - 0.005, z + d[2] * h * 0.1, d, h, h * q.range(0.15, 0.8), 0.004 + h * 0.05, hue(x, z, 1), slot()); }
    }
    // fringe that falls over the finished sides
    if (p.grass) for (const r of R0) { const C = walk(r.pts, r.closed, 0.05, null), L = C[C.length - 1].s, m = edge * L / g.long, k = clamp(L * 44 / max(1, m), 1, 2); for (let i = 0; i < m; i++) {
      const c = C[floor((i + q.next()) / m * (C.length - 1))], a = q.sym(0.05), o = norm([c.nx + c.nz * q.sym(0.55), 0, c.nz - c.nx * q.sym(0.55)]), l = (0.035 + p.blade * 0.75) * q.range(0.6, 1.25), e = -q.range(0, 0.035), y = H - 0.018 - e * 0.2, x = clamp(c.x + c.nz * a, -X, X) + Math.sign(round(c.nx)) * e, z = clamp(c.z - c.nx * a, -Z, Z) + Math.sign(round(c.nz)) * e, drop = q.range(0.55, 1.25), P = [[x, y, z], [x + o[0] * l * 0.42, y + l * 0.12, z + o[2] * l * 0.42], [x + o[0] * l * 0.66, y - l * 0.4 * drop, z + o[2] * l * 0.66], [x + o[0] * l * 0.7, y - l * 1.05 * drop, z + o[2] * l * 0.7]], cc = hue(x, z, 1); if (!b.detail) P.splice(1, 1);
      N.blade(s, P, UP, t => t > 0.99 ? 0 : (0.007 + l * 0.055) * k * (1 - t * 0.45), t => mix(cc, lerp(0.95, 0.88, t)), { slot: slot(), n: norm(add(mul(o, 0.75), [0, 0.8, 0])) });
    } }
    // flowers with clover round them
    for (let i = 0; i < p.flowers; i++) { const cx = q.range(-X + 0.1, X - 0.1), cz = q.range(-Z + 0.1, Z - 0.1), yellow = q.chance(0.4); for (let j = 0, m = q.int(3, 6); j < m; j++) {
      const a = q.range(0, TAU), d = q.range(0.01, 0.13), x = cx + cos(a) * d, z = cz + sin(a) * d, h = p.blade * q.range(1, 1.7) + 0.01, e = q.range(0.013, 0.019), t = polar(q.range(0, TAU), 0), l = h * q.range(0, 0.3), y = ground(x, z), top = [x + t[0] * l, y + h, z + t[2] * l], nn = norm([q.sym(0.35), 1, q.sym(0.35) + 0.25]), U = N.side(nn), V0 = PS.cross(nn, U), z0 = q.range(0, 1), pc = yellow ? 5 : [5, 7, 9][b.detail]; if (abs(x) > X - 0.02 || abs(z) > Z - 0.02 || bare(x, z) > 0 || under(x, z, 1)) continue;
      N.blade(s, [[x, y, z], top], U, () => 0.0035, 0.85, { slot: 'blade', n: UP });
      for (let k = 0; k < pc; k++) { const v = TAU * (k + z0) / pc, o = add(mul(U, cos(v)), mul(V0, sin(v))); N.leaf(s, top, norm(add(o, mul(nn, 0.18))), nn, e, e * (yellow ? 0.95 : 0.6), q.range(0.92, 1.05), nn, { slot: yellow ? 'heart' : 'petal', wide: 0.65, fold: 0.1 }); }
      N.blob(s, add(top, mul(nn, 0.002)), e * 0.3, yellow ? 0.75 : 1, { seg: 5, rings: 2, amp: 0, slot: 'heart' });
      if (b.detail) for (let k = 0; k < 2; k++) { const v = q.range(0, TAU), x2 = x + cos(v) * 0.03, z2 = z + sin(v) * 0.03, c = [x2, ground(x2, z2) + p.blade * q.range(0.5, 0.9), z2], cc = hue(x2, z2, 0.92); for (let u = 0; u < 3; u++) N.leaf(s, c, norm([cos(v + u * TAU / 3), 0.12, sin(v + u * TAU / 3)]), UP, 0.02, 0.019, cc, norm([cos(v + u * 2.1) * 0.3, 1, sin(v + u * 2.1) * 0.3]), { slot: 'blade', wide: 0.62, fold: 0.15 }); }
    } }
    for (const v of s.V) v[1] = max(0, v[1]); // the fringe of a bare turf lies on the floor
    s.push(b, 'blade');

    /* Roots that come out under the turf and run down the wall w. */
    function hang(w) {
      const t = new Soup(), L = w.n * g.step, m = min(round(L * 3.2 * p.roots), 70);
      const grow = (u, y, len, r, dir, k) => { const P = [], c = w.C[floor(mod(u, w.n))], o = norm([c.nx, 0, c.nz]); let v = u, h = y; for (let i = 0; i <= 5; i++) { if (h < g.hr * 0.9 + 0.02) break; const f = clamp(v, 0, w.closed ? w.n - 0.001 : w.n - 1.001); P.push(add(w.at(f, h), mul(o, r * 0.7 + (i % 2) * 0.004))); v += (dir + q.sym(0.9)) * len / 5 / g.step * 0.6; h -= len / 5 * q.range(0.7, 1.1); if (k && i === 2) grow(v, h, len * 0.55, r * 0.6, dir + (q.chance(0.5) ? 1 : -1) * 0.9, k - 1); } if (P.length > 2) N.tube(t, P, a => r * lerp(1, 0.25, a), { kind: () => [0, 1], sides: 3 + (b.detail > 1 ? 2 : 0), dark: a => lerp(0.75, 1.1, a) }); };
      for (let i = 0; i < m; i++) { const u = q.range(0, w.closed ? w.n : w.n - 1.001), len = min(q.range(0.08, 0.26), p.soil * 0.7), r = q.range(0.003, 0.0065), dir = q.sym(0.7), c = w.C[floor(u)]; if (c.w > 0.9) grow(u, y1 - 0.01, len, r, dir, b.detail ? 1 : 0); }
      t.push(b, 'root', { smooth: 80 });
    }
  }
});

/* ---------- paving ---------- */

/* Flat stone or brick on the rectangle r = { x0, x1, z0, z1, cut }. cut marks sides (left, right, back, front) that go on in the next piece:
 * they get no gap and no bevel. o.y is the top, o.yb the bottom, o.sub the size of the squares its top is divided into for stains. */
const tile = (b, q, r, o) => {
  const cut = r.cut || [], G = (o.gap || 0) / 2, x0 = r.x0 + (cut[0] ? 0 : G), x1 = r.x1 - (cut[1] ? 0 : G), z0 = r.z0 + (cut[2] ? 0 : G), z1 = r.z1 - (cut[3] ? 0 : G), w = x1 - x0, d = z1 - z0; if (w < 0.012 || d < 0.012) return;
  const any = cut.some(x => x), bv = min(b.bev(o.bev), w * 0.3, d * 0.3, (o.y - o.yb) * 0.8), nx = b.detail && o.sub ? clamp(round(w / o.sub), 1, 12) : 1, nz = b.detail && o.sub ? clamp(round(d / o.sub), 1, 12) : 1, V = [], K = [], F = [], id = (i, j) => i * (nz + 1) + j;
  const still = any || o.flat, dy = still ? 0 : q.sym(0.004) * b.wonk, lean = 0.004 / max(w, d), tx = still ? 0 : q.sym(lean) * b.wonk, tz = still ? 0 : q.sym(lean) * b.wonk, X0 = x0 + (cut[0] ? 0 : bv), X1 = x1 - (cut[1] ? 0 : bv), Z0 = z0 + (cut[2] ? 0 : bv), Z1 = z1 - (cut[3] ? 0 : bv), hy = (x, z) => o.y + dy + tx * (x - (x0 + x1) / 2) + tz * (z - (z0 + z1) / 2), sh = o.shade || (() => 1);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = lerp(X0, X1, i / nx), z = lerp(Z0, Z1, j / nz); V.push([x, hy(x, z), z]); K.push(sh(x, z)); }
  const loop = []; for (let i = 0; i < nx; i++) loop.push([i, nz, 0, 1]); for (let j = nz; j > 0; j--) loop.push([nx, j, 1, 0]); for (let i = nx; i > 0; i--) loop.push([i, 0, 0, -1]); for (let j = 0; j < nz; j++) loop.push([0, j, -1, 0]);
  const m = loop.length, from = V.length, chip = b.wear * (o.chip || 0); if (chip) b.canChip = true;
  const rim = loop.map(([i, j]) => { const t = id(i, j), corner = (i === 0 || i === nx) && (j === 0 || j === nz), c = q.chance(chip * (corner ? 1.3 : 0.7)) ? q.range(0.4, 1) * o.chipSize : 0, on = c && b.chips && !(cut[0] && !i || cut[1] && i === nx || cut[2] && !j || cut[3] && j === nz), ix = i === 0 ? 1 : i === nx ? -1 : 0, iz = j === 0 ? 1 : j === nz ? -1 : 0; if (on) { V[t] = [V[t][0] + ix * c, V[t][1], V[t][2] + iz * c]; K[t] = mix(K[t], 1.06); } return [i === 0 ? x0 : i === nx ? x1 : V[t][0], V[t][1] - bv - (on ? c * 0.7 : 0), j === 0 ? z0 : j === nz ? z1 : V[t][2], ix * (on ? c * 0.5 : 0), iz * (on ? c * 0.5 : 0), K[t]]; });
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) F.push({ v: [id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)] });
  for (const e of rim) { V.push([e[0] + e[3], max(e[1], o.yb + 0.004), e[2] + e[4]]); K.push(e[5]); } for (const e of rim) { V.push([e[0], o.yb, e[2]]); K.push(mix(e[5], 0.8)); }
  for (let k = 0; k < m; k++) { const l = (k + 1) % m, a = id(loop[k][0], loop[k][1]), c = id(loop[l][0], loop[l][1]); if (bv > 1e-4) F.push({ v: [from + k, from + l, c, a], e: 1 }); F.push({ v: [from + m + k, from + m + l, from + l, from + k] }); }
  if (bv <= 1e-4) rim.forEach((e, k) => { V[from + k] = V[id(loop[k][0], loop[k][1])]; });
  b.push(V, F, { mat: o.mat, tint: o.tint == null ? q.sym(1) : o.tint, smooth: 40, shade: K });
};
/* Cuts a rectangle into uneven smaller ones of about the given size. */
const flags = (q, r, size) => {
  const w = r.x1 - r.x0, d = r.z1 - r.z0, long = max(w, d); if (long < size * 1.35 || (long < size * 1.9 && w * d < size * size * 1.7 && q.chance(0.5))) return [r];
  const t = q.range(0.36, 0.64), x = w > d * q.range(0.8, 1.2), c = x ? lerp(r.x0, r.x1, long > size * 3 ? round(t * 8) / 8 : t) : lerp(r.z0, r.z1, t);
  return x ? [...flags(q, Object.assign({}, r, { x1: c }), size), ...flags(q, Object.assign({}, r, { x0: c }), size)] : [...flags(q, Object.assign({}, r, { z1: c }), size), ...flags(q, Object.assign({}, r, { z0: c }), size)];
};
const row = (r, n, along) => Array.from({ length: n }, (_, i) => along === 'z' ? Object.assign({}, r, { z0: lerp(r.z0, r.z1, i / n), z1: lerp(r.z0, r.z1, (i + 1) / n) }) : Object.assign({}, r, { x0: lerp(r.x0, r.x1, i / n), x1: lerp(r.x0, r.x1, (i + 1) / n) }));
/* Cast iron grate that lies on the surface. */
const drain = (b, x, y, z, w, turned) => b.group([x, y, z], [0, turned ? 90 : 0, 0], () => {
  const f = w * 0.09, h = 0.014, n = [5, 7, 9][b.detail], i = w - f * 2; b.decal([[-i / 2, -i / 2], [i / 2, -i / 2], [i / 2, i / 2], [-i / 2, i / 2]], { at: [0, 0.003, 0], rot: [-90, 0, 0], mat: 'dark' });
  for (const s of [-1, 1]) { b.box(w, h * 2, f, { at: [0, h * 0.4, s * (w - f) / 2], mat: 'iron', bev: 0.005 }); b.box(f, h * 2, i, { at: [s * (w - f) / 2, h * 0.4, 0], mat: 'iron', bev: 0.005 }); }
  for (let k = 0; k < n; k++) b.box(i / n * 0.5, h, i, { at: [lerp(-i / 2, i / 2, (k + 0.5) / n), h * 0.4, 0], mat: 'iron', bev: 0 }); b.box(i, h * 1.1, f * 0.7, { at: [0, h * 0.45, 0], mat: 'iron', bev: 0 });
});

const PAVED = () => [only(hasBack, T('walk', 'Raised walkway', true)), only(hasFront, T('edge', 'Raised front edge', true)), R('drains', 'Drains', 0, 8, 1, 3), only(hasFront, R('holes', 'Recesses', 0, 5, 1, 2)), only(p => hasFront(p) && p.holes > 0, R('hw', 'Recess width', 0.4, 4, 0.1, 1.2, 'm')), only(p => hasFront(p) && p.holes > 0, R('hd', 'Recess depth', 0.2, 3, 0.05, 0.7, 'm')), only(p => hasFront(p) && p.holes > 0, T('quoin', 'Brick corners', true)), CLOSE()];
/* Soil, rock and recesses under a paved surface. holes are the recesses, [x0, x1] each, hd their depth. */
const earthwork = (b, g, kit, holes, hd, back) => {
  const { p, q, X, Z, y1 } = g, yl = g.hr + p.soil * 0.42, front = [[-X, Z]]; // yl is the floor of the recesses
  for (const [a, c] of holes) front.push([a, Z, 'void'], [a, Z - hd, 'void'], [c, Z - hd, 'void'], [c, Z]);
  for (const r of runs(g, front)) { const w = cliff(b, g, walk(r.pts, r.closed, g.step, r.ends), r.closed, { skip: (t, y) => t === 'void' && y < yl - 0.08 }); rocks(b, g, r.pts, r.closed); studs(b, g, w); }
  for (const [a, c] of holes) {
    const w = cliff(b, g, walk([[a - 0.13, Z - back], [c + 0.13, Z - back]], false, g.step), false, { top: yl }); if (w) w.top = yl; rocks(b, g, [[a - 0.03, Z - back], [c + 0.03, Z - back]], false); // runs on behind the walls beside it
    studs(b, g, w);
    kit.edge({ x0: a - INSET * 0.6, x1: c + INSET * 0.6, z0: Z - hd - INSET * 0.4, z1: Z - back + 0.02 }, yl + 0.06, yl - 0.012, 'x', true);
    if (p.quoin) { const ch = kit.corner ? 0.13 : 0.078, long = kit.corner ? 1.35 : 1, slot = kit.corner || (() => 'brick'), y0 = yl - ch * 1.5, m = max(1, floor((y1 - y0) / ch)), h = (y1 - y0) / m; for (const [x, s] of [[a, -1], [c, 1]]) { for (let i = 0; i < m; i++) { const f = i % 2, w0 = (f ? 0.12 : 0.23) * long, mat = slot(), d0 = f ? 0.25 : 0.13, j = q.range(0, 0.008); b.box(w0, h - 0.009, d0, { at: [x + s * (w0 / 2 - INSET * 0.35 - j), y0 + (i + 0.5) * h, Z - 0.012 + j - d0 / 2], mat, bev: 0.008, tint: q.sym(1) }); if (!f && q.chance(0.55)) b.box(0.11, h - 0.009, 0.1, { at: [x + s * (w0 + 0.057 - INSET * 0.35), y0 + (i + 0.5) * h, Z - 0.02 - 0.05], mat, bev: 0.008, tint: q.sym(1) }); } b.box(0.1, y1 - y0 - 0.02, 0.11, { at: [x + s * (0.062 - INSET * 0.35), (y0 + y1) / 2, Z - 0.022 - 0.055], mat: 'mortar', bev: 0 }); } }
  }
};
/* Bricks and recesses under a paved surface, in running bond that turns the corners: at a finished corner the courses take turns
 * to show the long side of the brick that both walls share. At a joined side every other course is cut through the middle of a brick.
 * p.soil is the depth of the layer, p.brick the length of a brick. */
const FACE = 0.045, JOINT = 0.014; // how far the bricks stand back from the edge of the surface, and the mortar behind the bricks
const masonry = (b, g, kit, holes, hd) => {
  const { p, q, X, Z, open, y1, sd } = g, size = max(p.brick, sqrt((g.long + holes.length * hd) * p.soil / (0.3 * 3600))), m = max(p.soil >= 0.25 ? 2 : 1, round(p.soil / (size * 0.3))), ch = p.soil / m, low = holes.length ? clamp(round(m * 0.42), 1, m - 1) : m, yl = low * ch; // very large pieces get larger bricks; ch is the height of a course
  const hash = k => clamp(PS.noise(k * 1.37 + 0.5, 0.5, 0.5, 9) * 1.6, -1, 1), edge = (x, z) => [x - Math.sign(x) * (open[x > 0 ? 1 : 3] ? FACE + JOINT : 0), z - Math.sign(z) * (open[z > 0 ? 0 : 2] ? FACE + JOINT : 0)];
  const grime = (x, y, z) => { const w = g.free(x, z), a = fbm(x * 1.3, y * 1.3, z * 1.3, sd + 400, 3) * 0.32 * p.stain * w, run = smooth(0.45, 0, y1 - y) * smooth(-0.1, 0.5, PS.noise(x * 5, 0.5, z * 5, sd + 401)) * 0.3 * p.stain * w, k = (1 + a - run) * (1 - 0.22 * smooth(0.4, 0, y)); return kit.rusty ? [k * (1 + run * 0.4), k * (1 - run * 0.6), k * (1 - run * 1.2)] : [k, k, k * (1 + run * 0.15)]; };
  /* Courses k0 to k1 along the finished sides. */
  const lay = (front, k0, k1) => { for (const r of runs(g, front)) {
    const P = r.pts, n = P.length, L = r.closed ? n : n - 1, D = Array.from({ length: L }, (_, i) => { const a = P[i], c = P[(i + 1) % n], l = hypot(c[0] - a[0], c[1] - a[1]); return [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; });
    const end = i => !r.closed && (i === 0 || i === n - 1), out = i => { if (end(i)) return false; const a = D[mod(i - 1, n)], c = D[i % n]; return a[0] * c[1] - a[1] * c[0] < 0; }; // out: a corner that points outwards
    const at = (i, e) => { let [x, z] = P[i % n]; for (const d of end(i) ? [D[min(i, L - 1)]] : [D[mod(i - 1, n)], D[i % n]]) { x += d[1] * e; z -= d[0] * e; } return [x, z]; };
    const S = D.map((d, i) => { const a = at(i, FACE), c = at(i + 1, FACE), l = hypot(c[0] - a[0], c[1] - a[1]), o0 = out(i), o1 = out(r.closed ? (i + 1) % n : i + 1), odd = o0 ? 1 : 0, c0 = max(odd ? (o1 ? 3 : 1) : 2, 2 * round((l / (size / 2) - odd) / 2) + odd); return { a, d, o0, o1, n: c0, w: l / c0 }; }); // w is half a brick
    S.forEach((s, i) => {
      const nr = [-s.d[1], s.d[0]], e0 = at(i, FACE + JOINT), e1 = at(i + 1, FACE + JOINT), M = ceil(s.n / 2); b.push(Array.from({ length: M + 1 }, (_, j) => [k0, k1].map(k => [lerp(e0[0], e1[0], j / M), k * ch, lerp(e0[1], e1[1], j / M)])).flat(), Array.from({ length: M }, (_, j) => ({ v: [j * 2, j * 2 + 2, j * 2 + 3, j * 2 + 1] })), { mat: 'mortar', shade: () => 0.85 }); // in strips, so that it stays behind the bricks when the block is twisted
      b.group([s.a[0], 0, s.a[1]], [0, Math.atan2(nr[0], nr[1]) * DEG, 0], () => b.group([0, 0, 0], [90, 0, 0], () => { // a wall is paving stood on its side
        for (let k = k0; k < k1; k++) {
          const odd = k % 2, last = s.o1 && odd ? s.n - 1 : s.n;
          for (let c = s.o0 ? 1 - odd : -odd; c < last; c += 2) {
            const c0 = max(c, 0), c1 = min(c + 2, last), turn0 = s.o0 && c === 0, turn1 = s.o1 && !odd && c1 === s.n, cut = [c < 0 && end(i), c + 2 > last && end(i + 1), false, false], fit = cut[0] || cut[1], G = p.gap / 2;
            const deep = turn0 ? S[mod(i - 1, L)].w : turn1 ? S[(i + 1) % L].w : 0, worn = !fit && !deep && q.chance(0.05 * p.relief), y = fit ? 0 : max(-0.006, q.sym(0.005) * p.relief - (worn ? 0.006 : 0));
            tile(b, q, { x0: c0 * s.w - (turn0 ? G : 0), x1: c1 * s.w + (turn1 ? G : 0), z0: -(k + 1) * ch, z1: -k * ch, cut }, { y, yb: deep ? G - deep : -JOINT, mat: !fit && q.chance(0.24) ? 'brick2' : 'brick', tint: fit ? hash(k + 3) : undefined, gap: p.gap, bev: 0.007, chip: worn ? 1.5 : 0.25, chipSize: 0.022, shade: (x, v) => grime(s.a[0] + s.d[0] * x, -v, s.a[1] + s.d[1] * x) });
          }
        }
      }));
    });
  } };
  const front = [[-X, Z]]; for (const [a, c] of holes) front.push([a, Z], [a, Z - hd], [c, Z - hd], [c, Z]);
  lay(null, 0, low); if (low < m) lay(front, low, m);
  for (const [a, c] of holes) { // floor of a recess
    const x0 = a - FACE, x1 = c + FACE, z0 = Z - hd - FACE, z1 = Z - FACE + 0.03; b.box(x1 - x0, 0.036, z1 - z0 - 0.015, { at: [(x0 + x1) / 2, yl + 0.016, (z0 + z1 - 0.015) / 2], mat: 'mortar', bev: 0 }); kit.edge({ x0, x1, z0, z1 }, yl + 0.05, yl - 0.002, 'x', true);
  }
  // underside, and the cut through the bricks on the joined sides
  const C = [[-X, Z], [X, Z], [X, -Z], [-X, -Z]], E = C.map(c => edge(...c)); b.push(E.map(([x, z]) => [x, 0, z]), [{ v: [3, 2, 1, 0] }], { mat: 'mortar', shade: () => 0.6 });
  if (p.close) for (let i = 0; i < 4; i++) {
    if (open[i]) continue; const a = E[i], c = E[(i + 1) % 4], l = hypot(c[0] - a[0], c[1] - a[1]), n = max(1, round(l / (size / 2))), V = [], F = [], face = (u0, u1, v0, v1, s) => { const o = V.length; for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) V.push([lerp(a[0], c[0], u), v, lerp(a[1], c[1], u)]); F.push({ v: [o, o + 1, o + 2, o + 3], s }); }, e = p.gap / l;
    for (let k = 0; k < m; k++) { face(0, 1, k * ch, k * ch + p.gap, 'mortar'); for (let j = 0, u = 0; u < 1; j++) { const t = min(1, (j + (k % 2 ? 0.5 : 1)) / n); if (t - u > e) { face(u, t - e, k * ch + p.gap, (k + 1) * ch, 'brick'); face(t - e, t, k * ch + p.gap, (k + 1) * ch, 'mortar'); } u = t; } }
    b.push(V, F, { mat: 'brick', smooth: 1 });
  }
};
/* The strips a paved surface is divided into, on the soil and rock or on kit.body(b, g, kit, holes, hd).
 * kit: snapX, snapZ  move a line to the grid of the pattern;  bed, sink, rim  color of the bed, how deep it lies and how far inside the finished sides;
 *       edge(r, y, yb)  a course along a side, `along` it;  lane(r, y, yb), walk(r, y, yb), kerb(r, y, yb) */
const paved = (b, p, g, kit) => {
  const { X, Z, open, y1, H, q } = g, [F0, R0, B0, L0] = open, up = 0.05, holes = [], n = F0 && p.soil >= 0.25 ? p.holes : 0;
  if (n) { const hw = min(p.hw, (p.l - (n + 1) * 0.35) / n), s = (p.l - n * hw) / (n + 1); if (hw >= 0.25) for (let i = 0; i < n; i++) { const a = kit.snapX(-X + s + i * (hw + s)); holes.push([a, kit.snapX(a + hw)]); } }
  const back = kit.body ? 0 : 0.05; (kit.body || earthwork)(b, g, kit, holes, min(p.hd, p.d - 0.3), back);
  // bed of mortar that the stones lie in
  const bed = H - (kit.sink || 0.016), under = kit.bed || 'mortar', in0 = (i, v) => v - (open[i] ? kit.rim || 0.02 : 0), bx = [-in0(3, X), in0(1, X)], bz = [-in0(2, Z), in0(0, Z) - (holes.length ? back : 0)]; b.box(bx[1] - bx[0], bed - y1 + 0.004, bz[1] - bz[0], { at: [(bx[0] + bx[1]) / 2, (bed + y1 - 0.004) / 2, (bz[0] + bz[1]) / 2], mat: under, bev: 0 });
  const e = kit.border, cut = (x0, x1, z0, z1) => [!L0 && x0 <= -X + 1e-6, !R0 && x1 >= X - 1e-6, !B0 && z0 <= -Z + 1e-6, !F0 && z1 >= Z - 1e-6], rect = (x0, x1, z0, z1) => ({ x0, x1, z0, z1, cut: cut(x0, x1, z0, z1) });
  const wide = B0 && p.walk ? kit.snapZ(-Z + clamp(p.d * 0.27, 0.3, 1.5)) : 0, ze = F0 ? kit.snapZ(Z - e) : Z, za = B0 ? (p.walk ? kit.snapZ(wide + kit.kerbW) : kit.snapZ(-Z + e)) : -Z, xa = L0 ? kit.snapX(-X + e) : -X, xb = R0 ? kit.snapX(X - e) : X, low = bed - 0.006;
  if (B0) { if (p.walk) { b.box(bx[1] - bx[0], up, za - bz[0] - 0.04, { at: [(bx[0] + bx[1]) / 2, bed + up / 2, (za - 0.04 + bz[0]) / 2], mat: under, bev: 0 }); kit.walk(rect(-X, X, -Z, wide), H + up, y1, L0, R0); kit.kerb(rect(-X, X, wide, za), H + up, y1); } else kit.edge(rect(-X, X, -Z, za), H, y1, 'x'); }
  if (F0) { let x = -X; for (const [a, c] of holes.concat([[X, X]])) { if (a > x) kit.edge(rect(x, a, ze, Z), H + (p.edge ? up : 0), y1 - 0.012, 'x'); if (c > a) kit.edge(rect(a, c, ze, Z - back), H, y1 - 0.02, 'x'); x = c; } }
  if (ze > za) { if (L0) kit.edge(rect(-X, xa, za, ze), H, y1, 'z'); if (R0) kit.edge(rect(xb, X, za, ze), H, y1, 'z'); if (xb > xa) kit.lane(rect(xa, xb, za, ze), H, low); }
  const dw = min(0.36, (ze - za) * 0.7, p.l * 0.3); if (dw > 0.1) for (let i = 0; i < p.drains; i++) { const t = (i + 0.5 + q.sym(0.2)) / p.drains, up0 = wide && i % 3 === 2 && wide + Z > dw * 0.95, x = lerp(xa + dw * 0.7, xb - dw * 0.7, t), z = up0 ? (wide - Z) / 2 : lerp(za + dw * 0.62, ze - dw * 0.62, i % 2 ? 0.25 : 0.72); if (kit.drains) kit.drains.push([x, z, dw / 2 + 0.015]); drain(b, x, up0 ? H + up + 0.003 : H + 0.003, z, dw, q.chance(0.5)); }
  if (!kit.body) close(b, g); trim(b, g);
};
const TRIM = { brick: ['Brick', '#8b5848', 0.92], mortar: ['Mortar', '#6f675b', 1], iron: ['Drains', '#5e473f', 0.6, 0.4], dark: ['Holes', '#17120f', 1] }, BRICK2 = ['Second brick', '#74493e', 0.92];

/* Concrete slabs: settings, colors, and the kit that paved() lays them with. */
const SLABS = () => [S('pave', 'Paving', { flags: 'Uneven slabs', grid: 'Square slabs', cast: 'Large cast slabs' }, 'flags'), R('size', 'Slab size', 0.25, 2, 0.05, 0.45, 'm'), R('stain', 'Stains', 0, 1, 0.05, 0.5), R('crack', 'Cracked slabs', 0, 1, 0.05, 0.3)];
const SLAB = { slab: ['Concrete', '#a19f95', 0.9], slab2: ['Second concrete', '#8e8d85', 0.9], crack: ['Cracks', '#5a564f', 1] }, SLABSIZE = { cast: { params: { size: 1.4 } }, grid: { params: { size: 0.5 } } };
const slabs = (b, p, g) => {
  const { q, sd } = g, stain = (x, z) => { const a = fbm(x * 1.5, 0.5, z * 1.5, sd + 200, 3) * 0.3 * p.stain, f = PS.noise(x * 9, 0.5, z * 9, sd + 201) * 0.07 * p.stain, k = 1 + a + f; return [k, k * (1 - abs(a) * 0.04), k * (1 - max(0, -a) * 0.3)]; };
  const O = (y, yb, mat, o) => Object.assign({ y, yb, mat, gap: 0.012, bev: 0.012, sub: 0.17, shade: stain, chip: 0.5, chipSize: 0.028 }, o), any = () => q.chance(0.22) ? 'slab2' : 'slab', joint = r => Object.assign({}, r, { cut: null });
  const put = (r, y, yb, o) => {
    tile(b, q, joint(r), O(y, yb, any(), o)); const w = r.x1 - r.x0, d = r.z1 - r.z0; if (!b.detail || min(w, d) < 0.2) return; const f = b.fork(); if (!f.chance(p.crack * 0.8)) return; // a crack runs in from one side
    const a = f.int(0, 3), E = [[r.x0, lerp(r.z0, r.z1, f.range(0.25, 0.75)), 1, 0], [r.x1, lerp(r.z0, r.z1, f.range(0.25, 0.75)), -1, 0], [lerp(r.x0, r.x1, f.range(0.25, 0.75)), r.z0, 0, 1], [lerp(r.x0, r.x1, f.range(0.25, 0.75)), r.z1, 0, -1]][a], L = min(a < 2 ? w : d, 0.7) * f.range(0.45, 0.85), m = 5, up = [], dn = [], sw = f.sym(0.4); let e = 0;
    for (let i = 0; i <= m; i++) { const t = i / m, u = 0.024 + L * t, h = 0.0045 * (1 - t) + 0.0006, x = E[0] + E[2] * u + E[3] * e, z = E[1] + E[3] * u + E[2] * e; up.push([x + E[3] * h, -(z + E[2] * h)]); dn.push([x - E[3] * h, -(z - E[2] * h)]); e = clamp(e + (sw + f.sym(1)) * L * 0.09, -0.08, 0.08); }
    let P = up.concat(dn.reverse()); if (P.reduce((s, v, i) => { const n = P[(i + 1) % P.length]; return s + v[0] * n[1] - n[0] * v[1]; }, 0) < 0) P = P.reverse(); b.crack(P, { at: [0, y + 0.006, 0], rot: [-90, 0, 0], mat: 'crack' });
  };
  const course = (r, len, along) => row(r, max(1, round((along === 'z' ? r.z1 - r.z0 : r.x1 - r.x0) / len)), along);
  return {
    snapX: x => x, snapZ: z => z, border: clamp(p.d * 0.15, 0.18, 0.4), kerbW: 0.1,
    edge: (r, y, yb, along) => { for (const t of course(r, 0.48, along)) put(t, y, yb, { bev: 0.018 }); },
    kerb: (r, y, yb) => { for (const t of course(r, 0.6)) tile(b, q, joint(t), O(y, yb, 'slab', { bev: 0.016, sub: 0.3 })); },
    walk: (r, y, yb) => { for (const t of course(r, max(0.4, min(0.7, r.z1 - r.z0)))) put(t, y, yb); },
    lane: (r, y, yb) => {
      const w = r.x1 - r.x0, d = r.z1 - r.z0, s = max(p.size, sqrt(w * d / 500)); // very large pieces get larger slabs
      const L = p.pave === 'flags' ? flags(q, r, s * 1.25) : row(r, max(1, round(d / s)), 'z').flatMap(t => row(t, max(1, round(w / s))));
      for (const t of L) put(t, y, yb);
    }
  };
};
prop({
  id: 'concreteground', name: 'Concrete ground', cat: 'Grounds', style: { wonk: 0.5, wear: 0.4, tint: 0.55, grad: 0.22, edge: 0.3 },
  params: [...SIZE(), ...SLABS(), ...LAYERS(0.12), ...PAVED()],
  colors: Object.assign({}, SLAB, EARTH, TRIM),
  looks: { earth: SOILS, pave: SLABSIZE },
  make(b, p) {
    const g = plan(b, p, b.fork()); paved(b, p, g, slabs(b, p, g));
  }
});
/* Two layers: the paving of a kit on bricks. */
const BRICKS = () => [R('soil', 'Brick layer depth', 0.1, 4, 0.05, 0.9, 'm'), only(hasSide, R('brick', 'Brick length', 0.14, 0.6, 0.02, 0.26, 'm')), only(hasSide, R('gap', 'Brick joints', 0.004, 0.03, 0.001, 0.012, 'm')), only(hasSide, R('relief', 'Uneven bricks', 0, 1.5, 0.05, 0.8)), ...PAVED().filter(x => x.id !== 'quoin')];
const onBricks = (b, p, make) => { const g = plan(b, Object.assign({}, p, { rock: 0, bands: 1 }), b.fork()), kit = Object.assign(make(b, p, g), { body: masonry }); paved(b, p, g, kit); if (kit.done) kit.done(); };
prop({
  id: 'concretebrickground', name: 'Concrete brick', cat: 'Grounds', style: { wonk: 0.5, wear: 0.4, tint: 0.75, grad: 0.22, edge: 0.3 },
  params: [...SIZE().filter(x => x.id !== 'earth'), ...SLABS(), R('top', 'Concrete thickness', 0.06, 0.4, 0.01, 0.18, 'm'), ...BRICKS()],
  colors: Object.assign({}, SLAB, { brick: TRIM.brick, brick2: BRICK2, mortar: TRIM.mortar, iron: TRIM.iron, dark: TRIM.dark }),
  looks: { pave: SLABSIZE },
  make(b, p) { onBricks(b, p, slabs); }
});

/* Steel deck: the kit that paved() lays diamond plate, riveted plates or grating with, in a frame of channels.
 * Rivets and the raised pattern are collected, and added by kit.done(). */
const steel = (b, p, g) => {
  const { q, sd, X, Z, open } = g, area = p.l * p.d, E = 1e-6, wide = max(1, sqrt(area / 25)), th = 0.014, inset = 0.02, lip = 0.012, rows = 0.2 * max(1, area / max(p.size, sqrt(area / 300)) / 45 / wide), bolts = [[], []], marks = [[], []]; // very large pieces get fewer rivets, bars and marks
  const rust = (x, y, z, to) => { const [tr, tg, tb] = to || [1.02, 0.42, 0.2]; const a = fbm(x * 1.5, y * 1.5, z * 1.5, sd + 500, 3) * 0.8 + PS.noise(x * 9, y * 9, z * 9, sd + 501) * 0.22, e = lerp(0.75, -0.7, p.stain), t = p.stain ? smooth(e, e + 0.4, a) * 0.85 : 0, k = 1 + a * 0.14; return [k * lerp(1, tr, t), k * lerp(1, tg, t), k * lerp(1, tb, t)]; };
  const O = (y, yb, mat, o) => Object.assign({ y, yb, mat, flat: true, gap: 0.006, bev: 0.004, sub: max(0.12, sqrt(area / 3500)), shade: (x, z) => rust(x, y, z) }, o), bare = r => Object.assign({}, r, { cut: null });
  const bar = (x0, x1, y0, y1, z0, z1, mat, o) => { const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]; if (x1 - x0 > 1e-3 && y1 - y0 > 1e-3 && z1 - z0 > 1e-3) b.box(x1 - x0, y1 - y0, z1 - z0, Object.assign({ at: c, mat, bev: 0, shade: v => rust(v[0] + c[0], v[1] + c[1], v[2] + c[2]) }, o)); };
  const rivet = (at, n, r) => { const [V, F] = bolts, m = b.detail > 1 ? 8 : 6, o = V.length, u = abs(n[1]) > 0.5 ? [1, 0, 0] : [0, 1, 0], v = PS.cross(n, u), h = r * 0.55; for (const [e, y] of [[r, -0.001], [r * 0.62, h]]) for (let i = 0; i < m; i++) { const a = TAU * i / m; V.push(add(add(at, mul(n, y)), add(mul(u, cos(a) * e), mul(v, sin(a) * e)))); } for (let i = 0; i < m; i++) { const k = (i + 1) % m; F.push({ v: [o + i, o + k, o + m + k, o + m + i] }); } F.push({ v: Array.from({ length: m }, (_, i) => o + m + i) }); };
  /* Rivets from a to c, half a gap away from either end. */
  const seam = (a, c, n, r, gap) => { if (!p.rivets || !b.detail) return; const l = hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), m = max(1, round(l / (gap * wide))); for (let i = 0; i < m; i++) rivet(a.map((x, k) => lerp(x, c[k], (i + 0.5) / m)), n, r); };
  const plate = (r, y, yb, kind) => {
    tile(b, q, bare(r), O(y, yb, 'metal')); const e = p.rivets && b.detail ? 0.028 : 0, x0 = r.x0 + e, x1 = r.x1 - e, z0 = r.z0 + e, z1 = r.z1 - e;
    if (e && x1 - x0 > 0.1 && z1 - z0 > 0.1) { for (const z of [z0, z1]) seam([x0, y, z], [x1, y, z], UP, 0.011, rows); for (const x of [x0, x1]) seam([x, y, z0], [x, y, z1], UP, 0.011, rows); }
    if (kind !== 'tread') return; const [V, F] = marks, u = max([0.17, 0.1, 0.08][b.detail], sqrt(area / 3000)), w = x1 - x0 - 0.05, d = z1 - z0 - 0.05, n = floor(w / u), m = floor(d / u), k = u * 0.42, h = 0.0045;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { // lozenges with a ridge, turned by 90 degrees from one to the next
      const x = (x0 + x1) / 2 + (i - (n - 1) / 2) * u, z = (z0 + z1) / 2 + (j - (m - 1) / 2) * u, s = (i + j) % 2 ? 0.7071 : -0.7071, o = V.length, P = (a, c, t) => V.push([x + a * 0.7071 + c * s, y + t, z + a * s - c * 0.7071]); P(-k, 0, 0); P(0, -k * 0.27, 0); P(k, 0, 0); P(0, k * 0.27, 0); P(-k * 0.5, 0, h); P(k * 0.5, 0, h);
      for (const v of [[0, 1, 5, 4], [1, 2, 5], [2, 3, 4, 5], [3, 0, 4]]) F.push({ v: v.map(c => o + c) });
    }
  };
  const grate = (r, y) => {
    const G = 0.003, x0 = r.x0 + G, x1 = r.x1 - G, z0 = r.z0 + G, z1 = r.z1 - G, f = 0.02, yb = y - 0.032, nx = max(2, round((x1 - x0) / ([0.11, 0.06, 0.045][b.detail] * wide))), nz = max(2, round((z1 - z0) / ([0.4, 0.2, 0.15][b.detail] * wide))), tint = q.sym(0.5);
    for (const [a, c] of [[z0, z0 + f], [z1 - f, z1]]) bar(x0, x1, yb, y, a, c, 'metal', { tint }); for (const [a, c] of [[x0, x0 + f], [x1 - f, x1]]) bar(a, c, yb, y, z0 + f, z1 - f, 'metal', { tint });
    for (let i = 1; i < nx; i++) { const x = lerp(x0, x1, i / nx); bar(x - 0.004 * wide, x + 0.004 * wide, yb, y - 0.002, z0 + f, z1 - f, 'metal', { tint }); } for (let j = 1; j < nz; j++) { const z = lerp(z0, z1, j / nz); bar(x0 + f, x1 - f, y - 0.013, y - 0.004, z - 0.004, z + 0.004, 'mark', { tint }); }
  };
  /* Channel under the rectangle t, open towards the finished sides that t touches. Its top is at y, where a plate goes on. */
  const channel = (t, y, yb) => {
    const o = [t.z1 > Z - E && open[0], t.x1 > X - E && open[1], t.z0 < -Z + E && open[2], t.x0 < -X + E && open[3]], at = e => [t.x0 + (o[3] ? e : 0), t.x1 - (o[1] ? e : 0), t.z0 + (o[2] ? e : 0), t.z1 - (o[0] ? e : 0)], [a0, a1, c0, c1] = at(inset), [f0, f1, h0, h1] = at(0.004), D = 0.075, y0 = yb + lip, ym = (y + y0) / 2, tint = q.sym(0.4), T = { tint };
    bar(a0, a1, y0, y, c0, c1, 'beam', T); const rib = (x0, x1, z0, z1) => bar(x0, x1, y0, y, z0, z1, 'beam', T), ribs = (a, c) => { const m = max(1, round((c - a) / 0.6)); return Array.from({ length: m }, (_, i) => lerp(a, c, (i + 0.5) / m)); }, r = min(0.012, (y - y0) * 0.22);
    if (o[0]) bar(f0, f1, yb, y0, h1 - D, h1, 'beam', T); if (o[2]) bar(f0, f1, yb, y0, h0, h0 + D, 'beam', T); const s0 = h0 + (o[2] ? D : 0), s1 = h1 - (o[0] ? D : 0); if (o[3]) bar(f0, f0 + D, yb, y0, s0, s1, 'beam', T); if (o[1]) bar(f1 - D, f1, yb, y0, s0, s1, 'beam', T);
    for (const [on, z, s] of [[o[0], c1, 1], [o[2], c0, -1]]) if (on) { for (const x of ribs(a0, a1)) rib(x - 0.006, x + 0.006, s > 0 ? z : z - 0.014, s > 0 ? z + 0.014 : z); seam([a0, ym, z], [a1, ym, z], [0, 0, s], r, 0.15); }
    for (const [on, x, s] of [[o[1], a1, 1], [o[3], a0, -1]]) if (on) { for (const z of ribs(c0, c1)) rib(s > 0 ? x : x - 0.014, s > 0 ? x + 0.014 : x, z - 0.006, z + 0.006); seam([x, ym, c0], [x, ym, c1], [s, 0, 0], r, 0.15); }
  };
  const course = (r, len, along) => row(r, max(1, round((along === 'z' ? r.z1 - r.z0 : r.x1 - r.x0) / len)), along);
  return {
    snapX: x => x, snapZ: z => z, border: clamp(p.d * 0.07, 0.1, 0.2), kerbW: 0.06, bed: p.pave === 'grate' ? 'dark' : 'beam', sink: p.pave === 'grate' ? 0.036 : 0.016, rim: 0.05, rusty: true,
    edge: (r, y, yb, along, floor0) => { for (const t of course(r, 1.2, along)) { if (floor0) { plate(t, y, yb); continue; } tile(b, q, bare(t), O(y, y - th, 'beam', { gap: 0.004, sub: 0.3 })); channel(t, y - th, yb); } },
    kerb: (r, y, yb) => { for (const t of course(r, 1.5)) tile(b, q, bare(t), O(y, yb, p.paint ? 'paint' : 'beam', { gap: 0.004, bev: 0.008, shade: (x, z) => rust(x, y, z, p.paint ? [0.32, 0.2, 0.7] : null) })); },
    walk: (r, y, yb) => { for (const t of course(r, max(0.5, p.size))) { channel(t, y - th, yb); plate(t, y, y - th, p.pave === 'plate' ? 'plate' : 'tread'); } },
    lane: (r, y, yb) => { const w = r.x1 - r.x0, d = r.z1 - r.z0, s = max(p.size, sqrt(w * d / 300)); for (const t of row(r, max(1, round(d / s)), 'z').flatMap(c => row(c, max(1, round(w / s))))) if (p.pave === 'grate') grate(t, y); else plate(t, y, yb, p.pave); },
    done: () => { for (const [[V, F], mat] of [[bolts, 'bolt'], [marks, 'mark']]) if (F.length) b.push(V, F, { mat, smooth: mat === 'bolt' ? 50 : 20, shade: V.map(v => mul(rust(...v), 1.05)) }); }
  };
};
prop({
  id: 'metalbrickground', name: 'Metal brick', cat: 'Grounds', style: { wonk: 0.5, wear: 0.4, tint: 0.7, grad: 0.22, edge: 0.3 },
  params: [...SIZE().filter(x => x.id !== 'earth'), S('pave', 'Deck', { tread: 'Diamond plate', plate: 'Riveted plates', grate: 'Grating' }, 'tread'), R('size', 'Plate size', 0.4, 3, 0.05, 1, 'm'), T('rivets', 'Rivets', true), R('stain', 'Rust', 0, 1, 0.05, 0.35), R('top', 'Metal thickness', 0.06, 0.4, 0.01, 0.14, 'm'), ...BRICKS(), only(p => hasBack(p) && p.walk, T('paint', 'Painted step edge', true))],
  colors: { metal: ['Plates', '#8b979d', 0.45, 0.6], beam: ['Frame', '#4a5a63', 0.5, 0.5], mark: ['Tread pattern', '#a9b4b9', 0.4, 0.65], bolt: ['Rivets', '#b3bbbf', 0.4, 0.7], paint: ['Step edge', '#d1a02f', 0.6], brick: TRIM.brick, brick2: BRICK2, mortar: TRIM.mortar, iron: TRIM.iron, dark: TRIM.dark },
  looks: { pave: { grate: { params: { drains: 0 } } } },
  make(b, p) { onBricks(b, p, steel); }
});

/* Natural stone: the kit that paved() lays flagstones, cobbles or cut blocks with. What grows in the joints is added by kit.done(). */
const stonework = (b, p, g) => {
  let kit = null;
  const { q, sd, X, Z, open } = g, area = p.l * p.d, d = b.detail, wide = max(1, sqrt(area / 25)), s = max(p.size, sqrt(area / 480)), joints = [], border = clamp(p.d * 0.1, 0.14, 0.24), gap = min(p.gap, s * 0.18); // very large pieces get larger and simpler stones
  const tone = (x, y, z) => { const a = fbm(x * 1.4, y * 1.4, z * 1.4, sd + 600, 3) * 0.3 * p.stain, f = PS.noise(x * 13, y * 13, z * 13, sd + 601) * 0.07 + PS.noise(x * 31, y * 31, z * 31, sd + 602) * 0.04, k = 1 + a + f; return [k, k * (1 - abs(a) * 0.05), k * (1 - max(0, -a) * 0.35)]; };
  const kind = () => { const k = q.next(); return k < 0.24 ? 'slab2' : k < 0.36 ? 'slab3' : 'slab'; };
  /* One stone on the convex outline P, [x, z] in the order front, right, back, left. o.cut rounds its corners, o.rise is the height of its rounded rim. */
  const stone = (P, y, yb, o) => {
    P = P.filter((v, i) => { const c = P[(i + 1) % P.length]; return hypot(c[0] - v[0], c[1] - v[1]) > 2e-3; }); if (P.length < 3) return; // corners that fall together count once
    const xs = P.map(v => v[0]), zs = P.map(v => v[1]), hx = (max(...xs) - min(...xs)) / 2, hz = (max(...zs) - min(...zs)) / 2; if (hx < 0.018 || hz < 0.018) return;
    const Q = [], n = P.length; P.forEach((v, i) => { // corners cut off, long sides divided
      const a = P[mod(i - 1, n)], c = P[(i + 1) % n], la = hypot(a[0] - v[0], a[1] - v[1]), lc = hypot(c[0] - v[0], c[1] - v[1]), ca = min(o.cut, la * 0.34) / la, cc = min(o.cut, lc * 0.34) / lc;
      if (d) Q.push([lerp(v[0], a[0], ca), lerp(v[1], a[1], ca)]); else Q.push(v); if (d) Q.push([lerp(v[0], c[0], cc), lerp(v[1], c[1], cc)]);
      const m = d ? min(8, round(lc / ((d > 1 ? 0.11 : 0.17) * wide * wide))) : 0; for (let k = 1; k < m; k++) { const t = lerp(cc, 1 - min(o.cut, lc * 0.34) / lc, k / m); Q.push([lerp(v[0], c[0], t), lerp(v[1], c[1], t)]); }
    });
    const m = Q.length, cx = Q.reduce((e, v) => e + v[0], 0) / m, cz = Q.reduce((e, v) => e + v[1], 0) / m, rise = min(o.rise * b.soft, (y - yb) * 0.7), low = q.range(0, 0.006) * b.wonk * 2, tx = q.sym(0.006) * b.wonk / hx, tz = q.sym(0.006) * b.wonk / hz, V = [], K = [], F = [], seed = q.int(1, 999);
    const ring = (e, h, rough, dark) => { for (const [x0, z0] of Q) { const l = hypot(x0 - cx, z0 - cz) || 1, out = rough * PS.noise(x0 * 9, h * 14, z0 * 9, seed), x = cx + (x0 - cx) * max(0.1, 1 - e / hx) + (x0 - cx) / l * out, z = cz + (z0 - cz) * max(0.1, 1 - e / hz) + (z0 - cz) / l * out; V.push([x, h, z]); K.push(mix(tone(x, h, z), dark)); } };
    const lift = (from, amp) => { for (let i = from; i < V.length; i++) { const v = V[i]; v[1] = min(y + 0.001, v[1] - low + tx * (v[0] - cx) + tz * (v[2] - cz) + fbm(v[0] * 7, 0.5, v[2] * 7, seed, 2) * amp); } };
    ring(0, yb, 0, 0.62); const tall = y - yb - rise, lv = d && tall > 0.05 ? min(wide > 1.4 ? 2 : 4, round(tall / 0.05)) : 0; for (let i = 1; i < lv; i++) ring(0, yb + tall * i / lv, 0.014, 0.92);
    const from = V.length; ring(0, y - rise, 0.008, 0.86); ring(rise * 0.75, y - rise * 0.25, 0.006, 1.02); if (d) ring(min(hx, hz) * 0.5 + rise * 0.4, y, 0, 1); lift(from, o.rough);
    const rows = V.length / m; for (let j = 0; j < rows - 1; j++) for (let i = 0; i < m; i++) { const k = (i + 1) % m; F.push({ v: [j * m + i, j * m + k, (j + 1) * m + k, (j + 1) * m + i], e: j === rows - (d ? 3 : 2) ? 1 : 0 }); }
    F.push({ v: Array.from({ length: m }, (_, i) => (rows - 1) * m + i) }); b.push(V, F, { mat: o.mat || kind(), tint: q.sym(1), smooth: o.smooth || 42, shade: K });
  };
  const rect = (r, e) => [[r.x0 + e, r.z1 - e], [r.x1 - e, r.z1 - e], [r.x1 - e, r.z0 + e], [r.x0 + e, r.z0 + e]];
  const block = (r, y, yb) => stone(rect(r, gap / 2), y, yb, { cut: 0.018, rise: 0.016, rough: 0.006 });
  /* The part of P that lies more than e behind the line through a with the normal n. */
  const clip = (P, a, n, e) => { const out = [], f = v => (v[0] - a[0]) * n[0] + (v[1] - a[1]) * n[1] + e; P.forEach((v, i) => { const w = P[(i + 1) % P.length], s0 = f(v), s1 = f(w); if (s0 <= 0) out.push(v); if (s0 * s1 < 0) { const t = s0 / (s0 - s1); out.push([lerp(v[0], w[0], t), lerp(v[1], w[1], t)]); } }); return out; };
  const pave = (r, y, yb) => {
    const w = r.x1 - r.x0, h = r.z1 - r.z0, G = gap / 2; if (w < 0.05 || h < 0.05) return;
    const keep = (P, o) => { stone(P, y, yb, o); P.forEach((v, i) => { const c = P[(i + 1) % P.length], l = hypot(c[0] - v[0], c[1] - v[1]); if (l < 0.03) return; const n = [-(c[1] - v[1]) / l, (c[0] - v[0]) / l]; joints.push([v[0] + n[0] * G, v[1] + n[1] * G, c[0] + n[0] * G, c[1] + n[1] * G, y, l]); }); };
    if (p.pave === 'setts') { // courses of cut blocks of uneven length
      const m = max(1, round(h / (s * 0.72))); for (let j = 0; j < m; j++) { const z0 = r.z0 + h * j / m, z1 = r.z0 + h * (j + 1) / m; for (let x = r.x0, first = j % 2; x < r.x1 - 1e-6; first = 0) { let e = x + s * q.range(0.8, 1.35) * (first ? 0.55 : 1); if (r.x1 - e < s * 0.5) e = r.x1; keep(rect({ x0: x, x1: e, z0, z1 }, G).map(v => [v[0] + q.sym(0.004), v[1] + q.sym(0.004)]), { cut: 0.02, rise: 0.02, rough: 0.008 }); x = e; } }
      return;
    }
    const cob = p.pave === 'cobble', nx = max(1, round(w / s)), nz = max(1, round(h / (s * (cob ? 0.88 : 1)))), ax = w / nx, az = h / nz, j0 = cob ? 0.15 : 0.36, C = []; // cells round scattered points; a point left out makes larger flagstones
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) C.push(!cob && nx * nz > 6 && q.chance(0.2) ? null : [r.x0 + (i + 0.5 + (cob ? (j % 2 ? 0.25 : -0.25) : 0) + q.sym(j0)) * ax, r.z0 + (j + 0.5 + q.sym(j0)) * az]);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const c = C[i * nz + j]; if (!c) continue; let P = rect(r, G); for (let u = max(0, i - 4); u <= min(nx - 1, i + 4); u++) for (let v = max(0, j - 4); v <= min(nz - 1, j + 4); v++) { const e = C[u * nz + v]; if (!e || e === c) continue; const l = hypot(e[0] - c[0], e[1] - c[1]); P = clip(P, [(c[0] + e[0]) / 2, (c[1] + e[1]) / 2], [(e[0] - c[0]) / l, (e[1] - c[1]) / l], G); }
      keep(P, cob ? { cut: s * 0.3, rise: min(0.034, s * 0.17), rough: 0.006, smooth: 65 } : { cut: 0.03, rise: 0.014, rough: 0.009 });
    }
  };
  const course = (r, len, along) => { const l = along === 'z' ? r.z1 - r.z0 : r.x1 - r.x0, a0 = along === 'z' ? r.z0 : r.x0, m = max(1, round(l / len)), C = Array.from({ length: m + 1 }, (_, i) => a0 + l * (i + (i && i < m ? q.sym(0.2) : 0)) / m); return Array.from({ length: m }, (_, i) => Object.assign({}, r, along === 'z' ? { z0: C[i], z1: C[i + 1] } : { x0: C[i], x1: C[i + 1] })); };
  return kit = {
    snapX: x => x, snapZ: z => z, border, kerbW: 0.13, corner: kind, drains: [], sink: 0.026, rim: 0.024 + gap / 2,
    edge: (r, y, yb, along, floor0) => { for (const c of floor0 ? row(r, max(1, round((r.z1 - r.z0) / (0.34 * wide))), 'z') : [r]) for (const t of course(c, floor0 ? 0.42 * wide : 0.42, along)) block(t, y, yb); },
    kerb: (r, y, yb) => { for (const t of course(r, 0.55)) block(t, y, yb); },
    walk: (r, y, yb, l, e) => { const zb = r.z0 + min(border, (r.z1 - r.z0) * 0.5), x0 = r.x0 + (l ? border : 0), x1 = r.x1 - (e ? border : 0); for (const t of course(Object.assign({}, r, { z1: zb }), 0.42)) block(t, y, yb); if (l) for (const t of course(Object.assign({}, r, { z0: zb, x1: x0 }), 0.42, 'z')) block(t, y, yb); if (e) for (const t of course(Object.assign({}, r, { z0: zb, x0: x1 }), 0.42, 'z')) block(t, y, yb); pave({ x0, x1, z0: zb, z1: r.z1 }, y, g.H - 0.012); },
    lane: pave,
    done: () => {
      if (!d || !joints.length) return; const moss = new Soup(), grass = new Soup(), sum = []; let all = 0; for (const e of joints) sum.push(all += e[5]);
      const spot = () => { const k = q.range(0, all); let lo = 0, hi = sum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < k) lo = m + 1; else hi = m; } const e = joints[lo], t = q.next(); return [lerp(e[0], e[2], t), e[4], lerp(e[1], e[3], t), (e[2] - e[0]) / e[5], (e[3] - e[1]) / e[5]]; }, far = (x, z) => abs(x) < X - 0.03 && abs(z) < Z - 0.03 && !kit.drains.some(e => abs(x - e[0]) < e[2] && abs(z - e[1]) < e[2]), lush = (x, z) => fbm(x * 1.1, 0.5, z * 1.1, sd + 610, 2);
      for (let i = 0, n = min(round(all * 11 * p.moss * d), 600); i < n; i++) { const [x, y, z, ux, uz] = spot(), e = q.range(0.45, 0.75) * gap + 0.003, l = q.range(1.2, 3); if (!far(x, z) || lush(x, z) + q.sym(0.2) < 0.02) continue; N.blob(moss, [x, y - 0.013, z], [e * lerp(1, l, abs(ux)), q.range(0.009, 0.015), e * lerp(1, l, abs(uz))], q.range(0.75, 1.2), { seg: 5, rings: 3, seed: i, amp: 0.4 }); }
      for (let i = 0, n = min(round(all * 5 * p.grass * d), 420); i < n; i++) { // tufts of single triangles, both sides
        const [x, y, z] = spot(); if (!far(x, z) || lush(x, z) + q.sym(0.25) < 0) continue; const big = q.range(0.6, 1.3), hue = q.sym(0.14);
        for (let k = 0; k < 6; k++) { const a = q.range(0, TAU), h = 0.055 * big * q.range(0.5, 1.2), o = h * q.range(0.15, 0.8), w = 0.0035 + h * 0.045, t = q.range(0, TAU), x0 = x + q.sym(0.012), z0 = z + q.sym(0.012), y0 = y - 0.022, P = [[x0 - cos(t) * w, y0, z0 - sin(t) * w], [x0 + cos(t) * w, y0, z0 + sin(t) * w], [x0 + sin(a) * o, y0 + h + 0.012, z0 + cos(a) * o]], nn = norm([sin(a) * 0.35, 1, cos(a) * 0.35 + 0.12]), c = [1 + hue + 0.05, 1 + hue, 1 + hue - 0.05], K = [mix(c, 0.7), mix(c, 0.7), mix(c, 1.2)], f = P.map((v, j) => grass.v(v, K[j], nn)), r = P.map((v, j) => grass.v(v, mix(K[j], 0.92), nn)); grass.f([f[0], f[1], f[2]], 'blade'); grass.f([r[1], r[0], r[2]], 'blade'); }
      }
      if (moss.V.length) { moss.N.length = 0; moss.push(b, 'moss', { smooth: 60 }); } if (grass.V.length) grass.push(b, 'blade');
    }
  };
};
prop({
  id: 'stonesoilground', name: 'Stone soil', cat: 'Grounds', style: { wonk: 0.5, wear: 0.4, tint: 0.65, grad: 0.22, edge: 0.15 },
  params: [...SIZE(), S('pave', 'Paving', { flags: 'Flagstones', cobble: 'Cobblestones', setts: 'Cut blocks' }, 'flags'), S('kind', 'Stone', { granite: 'Gray stone', sandstone: 'Sandstone', slate: 'Slate' }, 'granite'), R('size', 'Stone size', 0.12, 1.2, 0.02, 0.4, 'm'), R('gap', 'Joint width', 0.008, 0.05, 0.002, 0.022, 'm'), R('stain', 'Stains', 0, 1, 0.05, 0.5), R('moss', 'Moss in joints', 0, 1, 0.05, 0.4), R('grass', 'Grass in joints', 0, 1, 0.05, 0.3), ...LAYERS(0.14).filter(x => x.id !== 'rock').map(x => x.id === 'soil' ? Object.assign(x, { def: 0.9 }) : x), ...PAVED().map(x => x.id === 'quoin' ? Object.assign(x, { label: 'Stone corners' }) : x)],
  colors: Object.assign({ slab: ['Paving stone', '#96938a', 0.93], slab2: ['Second paving stone', '#7f7c75', 0.93], slab3: ['Third paving stone', '#9b8e7b', 0.93], moss: ['Moss', '#5d6334', 1], blade: ['Grass', '#75863f', 0.9] }, EARTH, { stone: ['Stones in soil', EARTH.stone[1], 0.93], stone2: ['Second stones in soil', EARTH.stone2[1], 0.93], mortar: ['Joints', '#5f5142', 1], iron: TRIM.iron, dark: TRIM.dark }),
  looks: { earth: SOILS, pave: { cobble: { params: { size: 0.2, gap: 0.018 } }, setts: { params: { size: 0.28, gap: 0.014 } } }, kind: { sandstone: { colors: { slab: '#b09a78', slab2: '#9b8262', slab3: '#b98f6b' } }, slate: { colors: { slab: '#646b71', slab2: '#535a61', slab3: '#726d73' } } } },
  make(b, p) { const g = plan(b, Object.assign({}, p, { rock: 0 }), b.fork()), kit = stonework(b, p, g); paved(b, p, g, kit); kit.done(); }
});

/* Bricks on a grid of square cells, each brick two cells long: [cell x, cell z, width, depth]. Every pattern repeats after 4 cells. */
const LAY = {
  herring: (i, j) => { const k = mod(i - j, 4); return k === 0 ? [i, j, 2, 1] : k === 2 ? [i, j - 1, 1, 2] : null; },
  running: (i, j) => mod(i + j, 2) ? null : [i, j, 2, 1],
  basket: (i, j) => (floor(i / 2) + floor(j / 2)) % 2 ? (mod(i, 2) ? null : [i, j, 2, 1]) : (mod(j, 2) ? null : [i, j, 1, 2]),
  stack: (i, j) => mod(i, 2) ? null : [i, j, 2, 1]
};
prop({
  id: 'brickground', name: 'Brick ground', cat: 'Grounds', style: { wonk: 0.6, wear: 0.4, tint: 0.95, grad: 0.22, edge: 0.3 },
  params: [...SIZE(), S('pave', 'Pattern', { herring: 'Herringbone', running: 'Running bond', basket: 'Basket weave', stack: 'Stacked' }, 'herring'), R('size', 'Brick length', 0.14, 0.6, 0.02, 0.26, 'm'), R('gap', 'Joint width', 0.004, 0.03, 0.001, 0.012, 'm'), R('moss', 'Moss in joints', 0, 1, 0.05, 0.3), ...LAYERS(0.12), ...PAVED()],
  colors: Object.assign({}, { brick: TRIM.brick, brick2: BRICK2, moss: ['Moss', '#5d6334', 1] }, EARTH, { mortar: TRIM.mortar, iron: TRIM.iron, dark: TRIM.dark }),
  looks: { earth: SOILS },
  make(b, p) {
    const q = b.fork(), g = plan(b, p, q), { X, Z, H } = g, big = max(p.size, sqrt(p.l * p.d / 1400) * sqrt(2)), fit = l => max(1, round(l / (big * 2))) * 4, nx = fit(p.l), nz = fit(p.d), ax = p.l / nx, az = p.d / nz; // whole patterns fit the piece, so they go on in the next one
    const O = (y, yb, o) => Object.assign({ y, yb, mat: q.chance(0.24) ? 'brick2' : 'brick', gap: p.gap, bev: 0.007, chip: 0.22, chipSize: 0.02 }, o), snapX = x => -X + round((x + X) / ax) * ax, snapZ = z => -Z + round((z + Z) / az) * az, hash = k => PS.noise(k * 1.37 + 0.5, 0.5, 0.5, 7) * 1.6;
    const lay = (r, fn, y, yb) => {
      const i0 = round((r.x0 + X) / ax), i1 = round((r.x1 + X) / ax), j0 = round((r.z0 + Z) / az), j1 = round((r.z1 + Z) / az);
      for (let i = i0 - 1; i < i1; i++) for (let j = j0 - 1; j <= j1; j++) {
        const c = fn(i, j); if (!c) continue; const a = max(c[0], i0), e = min(c[0] + c[2], i1), f = max(c[1], j0), h = min(c[1] + c[3], j1); if (a >= e || f >= h) continue;
        const cut = [r.cut[0] && c[0] < i0, r.cut[1] && c[0] + c[2] > i1, r.cut[2] && c[1] < j0, r.cut[3] && c[1] + c[3] > j1], side = cut[0] || cut[1], t = side ? hash(c[1] - j0 + 3) : cut[2] || cut[3] ? hash(c[0] - i0 + 40) : null; // both halves of a brick that is cut by a joined side look the same
        tile(b, q, { x0: -X + a * ax, x1: -X + e * ax, z0: -Z + f * az, z1: -Z + h * az, cut }, O(y, yb, t == null ? null : { tint: clamp(t, -1, 1), mat: 'brick' }));
      }
    };
    const soldier = (r, y, yb, along) => { const l = along === 'z' ? r.z1 - r.z0 : r.x1 - r.x0; for (const t of row(r, max(1, round(l / (along === 'z' ? az : ax))), along)) { t.cut = null; tile(b, q, t, O(y, yb, { bev: 0.01, chip: 0.5 })); } };
    paved(b, p, g, {
      snapX, snapZ, border: az * 2, kerbW: az,
      edge: (r, y, yb, along, floor0) => { if (floor0) { const n = max(1, round((r.z1 - r.z0) / (az * 2))); for (const t of row(r, n, 'z')) soldier(t, y, yb, 'x'); } else soldier(r, y, yb, along); },
      kerb: (r, y, yb) => { for (const t of row(r, max(1, round((r.x1 - r.x0) / (ax * 4))))) { t.cut = null; tile(b, q, t, O(y, yb, { bev: 0.01 })); } },
      walk: (r, y, yb, l, e) => { const x0 = l ? snapX(r.x0 + ax * 2) : r.x0, x1 = e ? snapX(r.x1 - ax * 2) : r.x1, back = r.z0 + az, S0 = z => ({ x0: r.x0, x1: r.x1, z0: r.z0, z1: z, cut: r.cut }); soldier(S0(back), y, yb, 'x'); if (l) for (const t of row(Object.assign(S0(r.z1), { z0: back, x1: x0 }), max(1, round((r.z1 - back) / az)), 'z')) { t.cut = null; tile(b, q, t, O(y, yb)); } if (e) for (const t of row(Object.assign(S0(r.z1), { z0: back, x0: x1 }), max(1, round((r.z1 - back) / az)), 'z')) { t.cut = null; tile(b, q, t, O(y, yb)); } lay({ x0, x1, z0: back, z1: r.z1, cut: r.cut }, LAY[p.pave === 'herring' ? 'basket' : p.pave], y, H - 0.01); },
      lane: (r, y, yb) => {
        lay(r, LAY[p.pave], y, yb); if (!p.moss || !b.detail) return;
        const s = new Soup(), n = min(round((r.x1 - r.x0) * (r.z1 - r.z0) * 90 * p.moss * b.detail), 700), seen = (x, z) => fbm(x * 1.1, 0.5, z * 1.1, g.sd + 300, 2) + g.q.sym(0.12); // little cushions along the joints
        for (let i = 0; i < n; i++) { const along = q.chance(0.5), u = q.int(0, along ? nz : nx), x = along ? q.range(r.x0, r.x1) : -X + u * ax, z = along ? -Z + u * az : q.range(r.z0, r.z1), e = q.range(0.007, 0.016), l = q.range(1, 2.6), far = seen(x, z); if (x < r.x0 + 0.02 || x > r.x1 - 0.02 || z < r.z0 + 0.02 || z > r.z1 - 0.02 || far < 0.05 || !onJoint(x, z)) continue; N.blob(s, [x, y - 0.006, z], [along ? e * l : e, 0.009, along ? e : e * l], q.range(0.75, 1.2), { seg: 5, rings: 3, seed: i, amp: 0.4 }); }
        s.push(b, 'moss', { smooth: 60 });
      }
    });
    /* True when the point lies between two bricks of the pattern and not on one. */
    function onJoint(x, z) { const u = (x + X) / ax, v = (z + Z) / az, own = (a, c) => { const i = floor(a), j = floor(c); for (let k = 0; k < 2; k++) for (let m = 0; m < 2; m++) { const r = LAY[p.pave](i - k, j + m); if (r && a >= r[0] && a < r[0] + r[2] && c >= r[1] && c < r[1] + r[3]) return r[0] + ',' + r[1]; } return ''; }, e = 0.08; return own(u - e, v) !== own(u + e, v) || own(u, v - e) !== own(u, v + e); }
  }
});

/* ---------- solid rock ---------- */

/* A block packed with rocks. Every rock is a cell of a Voronoi diagram: slabs on top, larger rocks in rows along the finished sides and
 * jagged ones underneath, with a dark core behind the cracks between them. Two columns of cells on either side of a joined side come
 * from a fixed pattern that looks the same after a quarter turn. So a rock that lies across the border is built whole in both pieces,
 * and each keeps its own part of it. */
const packed = (b, p, g) => {
  const { q, X, Z, open, H, sd } = g, wide = sqrt(p.l * p.d / 230), s = max(p.size, wide), rs = max(p.rocks, sqrt(g.long * p.h / 230)), rag = min(p.rag, H * 0.6), gap = p.gap / 2, tall = 1.5, cells = [], fixed = (...k) => new PS.Rng(k.reduce((h, x) => (Math.imul(h, 31) + x + 7) | 0, 17) >>> 0), own = () => new PS.Rng(q.int(1, 1e9));
  const uneven = w => Math.pow(min(w, 0.5), 2); // how much larger than its neighbor a rock may grow
  const spin = (x, z, t) => { for (let i = 0; i < mod(t, 4); i++) [x, z] = [z, -x]; return [x, z]; }; // quarter turns, as b.group() does with t * 90 degrees
  /* Cells of width w along one direction, from -half to half: j counts them from a joined end, k from the first free one. */
  const axis = (half, lo, hi, w, rim) => {
    const a = lo ? rim - half : 2 * w - half, c = hi ? half - rim : half - 2 * w, n = c - a > w * 0.4 ? max(1, round((c - a) / w)) : 0, out = [], mid = lo ? rim - half : hi ? half - rim : 0;
    for (let j = -2; j < 2; j++) { const u = (j + 0.5) * w; if (!lo && u - half < (hi ? half - rim : 0)) out.push({ at: u - half, j }); if (!hi && u + half > (lo ? rim - half : 0)) out.push({ at: u + half, j }); }
    for (let k = 0; k < n; k++) out.push({ at: lerp(a, c, (k + 0.5) / n), k, n }); return out;
  };
  const inset = min(rs * 0.42, 0.24, p.d * 0.14), rim = inset * 1.15;
  /* A layer of cells over the whole piece. The fixed ones are looked up in the turn that puts the joined side at the high x end. */
  const layer = (y, w, id, skip, kind) => { for (const a of axis(X, open[3], open[1], w, rim)) for (const c of axis(Z, open[2], open[0], w, rim)) {
    const ja = a.j != null, jc = c.j != null; let t = 0, r = null; if (!ja && !jc) r = own();
    else if (ja && jc) { let u = a.j, v = c.j; while (u >= 0 || v >= 0) { [u, v] = [v, -1 - u]; t++; } r = fixed(id, 1, u, v); }
    else { let [u, k, n] = ja ? [a.j, c.k, c.n] : [c.j, a.n - 1 - a.k, a.n]; t = ja ? 0 : 1; if (u >= 0) { u = -1 - u; k = n - 1 - k; t += 2; } r = fixed(id, 2, u, k); }
    const e = spin(r.sym(0.36) * w, r.sym(0.36) * w, -t), inner = !ja && !jc && a.k > 0 && a.k < a.n - 1 && c.k > 0 && c.k < c.n - 1 && (a.k + c.k) % 2 === 0; if (r.chance(skip) && inner) continue; // a slab left out makes its neighbors larger
     cells.push({ at: [a.at + e[0], y, c.at + e[1]], t: -t, r, kind, w, big: r.sym(0.16) * uneven(w) });
  } };
  layer(H - 0.1, s, 1, 0.3, 'slab'); if (rag > 0.04) layer(rag * 0.7, max(s, 0.4), 2, 0, 'under');
  const rows = max(1, round((H - rag) / (rs * tall))), rh = (H - rag) / rows;
  for (let i = 0; i < 4; i++) { if (!open[i]) continue;
    const L = i % 2 ? Z : X, D = i % 2 ? X : Z, put = (x, y, z, o) => { const c = spin(x, z, i); cells.push(Object.assign({ at: [c[0], y, c[1]], t: i, kind: 'wall' }, o)); };
    for (let row = 0; row < rows; row++) { const w = rs * (row ? 1.08 : 0.8), o = { w, h: rh, top: !row, foot: row === rows - 1 }, y = H - (row + 0.5) * rh;
      for (const a of axis(L, open[mod(i - 1, 4)], open[(i + 1) % 4], w, inset * 1.7)) { const r = a.j == null ? own() : fixed(3, row, a.j); if (a.j == null && row && !o.foot && a.k > 0 && a.k < a.n - 1 && r.chance(0.2)) continue; put(a.at + r.sym(0.34) * w, y + r.sym(0.33) * rh, D - inset, Object.assign({ r, big: r.sym(0.28) * uneven(w) }, o)); }
      if (open[(i + 1) % 4]) { const r = own(); put(L - inset, y + r.sym(0.33) * rh, D - inset, Object.assign({ r, big: r.range(0, 0.2) * uneven(w), corner: true }, o)); }
    }
  }

  const sides = [[2, 1, Z], [0, 1, X], [2, -1, Z], [0, -1, X]].filter((_, i) => !open[i]);
  /* Cuts a rock off at the joined sides and closes it there. */
  const cut = part => {
    for (const [a, sg, lim] of sides) {
      if (!part.V.some(v => v[a] * sg > lim)) continue; PS.slice(part, a, lim * sg); part.F = part.F.filter(f => f.v.every(i => part.V[i][a] * sg <= lim + 1e-6));
      const rim = [...new Set(part.F.flatMap(f => f.v))].filter(i => abs(part.V[i][a] * sg - lim) < 1e-5); if (!p.close || rim.length < 3) continue;
      const e = a ? 0 : 2, V = part.V, m = [e, 1].map(k => rim.reduce((x, i) => x + V[i][k], 0) / rim.length), ang = i => Math.atan2(V[i][1] - m[1], V[i][e] - m[0]), v = rim.sort((i, k) => ang(i) - ang(k)); if (PS.newell(V, v)[a] * sg < 0) v.reverse(); part.F.push({ v, s: part.mat, e: 0, h: 0 });
    }
    const map = new Map(), V = [], k = []; for (const f of part.F) f.v = f.v.map(i => { if (!map.has(i)) { map.set(i, V.length); V.push(part.V[i]); k.push(part.k[i]); } return map.get(i); }); part.V = V; part.k = k;
    if (!part.F.length) b.parts.splice(b.parts.indexOf(part), 1);
  };
  /* Dust lies where people walk: away from the finished sides, in drifts. */
  const dust = (x, z) => { const f = g.free(x, z), n = fbm(x * 0.8, 0.5, z * 0.8, sd + 70, 3) * f; return p.dust * smooth(0.12, min(0.75, p.d * 0.42), g.rim(x, z) + n * 0.3) * (0.8 + n * 0.45); };
  const dirt = p.type === 'basalt' || p.type === 'lava' ? [1.75, 1.15, 0.42] : [0.3, 0.17, -0.05]; // it shows most on dark rock
  const light = (part, kind) => { part.k = part.k.map((k, i) => { const [x, y, z] = part.V[i], c = typeof k === 'number' ? [k, k, k] : k; if (y > H - 0.05) { const d = clamp(dust(x, z), 0, 1) * (kind === 'slab' ? 1 : 0.5), e = kind === 'slab' ? 1 : 1.3; return [c[0] * e * (1 + d * dirt[0]), c[1] * e * (1 + d * dirt[1]), c[2] * e * (1 + d * dirt[2])]; } const e = kind === 'slab' ? 0.55 : lerp(0.72, 1.05, smooth(0, H, y)); return c.map(v => v * e); }); };

  const reach = max(s, rs * tall, 0.4) * 2.6, near = 0.62, flat = 1 / tall / tall; // rocks in the sides are taller than wide: heights count for less in the diagram
  const coarse = max(1, sqrt(cells.length * [70, 235, 760][b.detail] / 46000));
  const on = c => c.corner ? [c.t, (c.t + 1) % 4] : [c.t], meet = (a, c) => a.kind === c.kind && (a.kind !== 'wall' || on(a).some(i => on(c).includes(i))); // rocks of two sides only share a border with the corner between them
  for (const c of cells) {
    if (abs(c.at[0]) > X + (open[1] && open[3] ? 0 : c.w) || abs(c.at[2]) > Z + (open[0] && open[2] ? 0 : c.w)) continue; const { r, t } = c, P = [], S = c.w * near, y = c.at[1], wall = c.kind === 'wall';
    for (const o of cells) { if (o === c || !meet(o, c)) continue; const d = sub(o.at, c.at); if (abs(d[0]) > reach || abs(d[1]) > reach || abs(d[2]) > reach) continue; const m = [d[0], d[1] * flat, d[2]], l = hypot(...m); if (l < 1e-6) continue; const e = spin(m[0] / l, m[2] / l, -t); P.push([e[0], m[1] / l, e[1], (PS.dot(m, d) / 2 + (c.big - o.big) / 2) / l - (wall ? gap * 0.6 : gap)]); }
    P.sort((u, v) => round((u[3] - v[3]) * 1e6) || round((u[0] - v[0]) * 1e6) || u[2] - v[2]); P.length = min(P.length, 30); // same order in both pieces, so that they build the same rock
    const worn = r.range(0.008, 0.02); if (c.kind === 'slab') for (const v of P.slice(0, 14)) { const n = [v[0], v[1] + 1, v[2]], l = hypot(...n); P.push([n[0] / l, n[1] / l, n[2] / l, (v[3] + H - y - worn) / l]); } // worn edges
    const plane = (n, at) => { n = norm(n); P.push([...n, PS.dot(n, at)]); }, tip = c.foot || c.kind === 'under' ? rag * r.range(0, c.kind === 'under' ? 0.75 : 0.8) : 0;
    if (c.kind === 'slab') { plane([r.sym(0.014), 1, r.sym(0.014)], [0, H + r.sym(0.006) - y, 0]); plane([0, -1, 0], [0, H - 0.13 - y, 0]); }
    { const e = wall ? inset * 0.3 : inset + 0.04, mine = wall ? on(c) : []; [[0, 1, Z], [1, 0, X], [0, -1, Z], [-1, 0, X]].forEach(([nx, nz, lim], i) => { if (!open[i] || mine.includes(i)) return; const v = spin(nx, nz, -t); P.push([v[0], 0, v[1], lim - e - c.at[0] * nx - c.at[2] * nz]); }); }
    if (c.kind === 'under') plane([0, 1, 0], [0, rag + 0.05 - y, 0]);
    if (wall) {
      const box = PS.clipSolid(P.map(v => [v[0], v[1], v[2], v[3] / S]), 3).V.map(v => mul(v, S)); if (!box.length) continue; // how far the cell reaches, so that its sloping faces close up with the neighbors
      const face = (nx, nz) => { // one outer side: a tilted face with sloping ones round it
        const o = (n0, up, out) => [nx * out + nz * n0, up, nz * out - nx * n0], k = p.relief, out = inset + r.range(-0.05, 0.035) * k * min(1, rs / 0.32) - min(0.06, (H - y) * 0.03) * k, lean = k * min(1, 0.32 / rs); plane(o(r.sym(0.2) * lean, r.range(-0.2, 0.26) * lean, 1), o(0, 0, out));
        for (let i = 0, m = 5, a0 = r.range(0, TAU); i < m; i++) { const a = a0 + (i + r.sym(0.3)) * TAU / m, e = r.range(0.35, 1) * k; const n = o(cos(a), sin(a), 0), far = max(0.02, ...box.map(v => PS.dot(v, n))), at = far * r.range(0.3, 0.72), fall = min(0.09, inset * 0.45) * e / (far - at); plane(o(cos(a) * fall, sin(a) * fall, 1), add(mul(n, at), o(0, 0, out))); }
      };
      face(0, 1); if (c.corner) { face(1, 0); plane([1, r.sym(0.3) * min(1, 0.4 / c.h), r.range(0.7, 1.3)], [inset * 0.82, 0, inset * 0.82]); }
      const deep = 0.1 + (c.top ? r.range(0, 0.3) * min(s, 0.5) : 0.04), skew = c.top ? r.sym(0.4) : 0; if (c.corner) plane([-1, 0, -1], [-inset * 0.35 - c.w * 1.05, 0, inset]); else plane([skew, 0, -1], [0, 0, -deep]);
      if (c.top) { const up = H + 0.012 + r.range(0, 0.075) * p.rim - y; const e = min(1, 0.28 / c.w); plane([r.sym(0.13) * e, 1, r.range(0, 0.2) * e], [0, up, 0]); plane([r.sym(0.4) * e, 1, r.range(0.5, 1)], [0, up - 0.004, inset * r.range(0.35, 0.8)]); }
    }
    if (rag > 0.04 && (c.foot || c.kind === 'under')) for (let i = 0, a0 = r.range(0, TAU); i < 3; i++) { const a = a0 + i * TAU / 3 + r.sym(0.4), e = min(r.range(0.35, 1.1), (rag + 0.04 - tip) / (c.w * 0.55)); plane([cos(a) * e, -1, sin(a) * e], [0, tip - y, 0]); } else if (c.foot) plane([0, -1, 0], [0, -y, 0]);
    for (const v of P) v[3] /= S; if (PS.clipSolid(P, 3).F.length < 4) continue; const mat = r.chance(0.3) ? 'rock2' : 'rock', far = sides.some(([a, sg, lim]) => c.at[a] * sg > lim - c.w * 1.6);
    let part = null; const size = wall ? 0.62 : c.kind === 'slab' ? 0.62 : 1.6;
    b.group(c.at, [0, t * 90, 0], () => { part = N.stone(b, r, P, { size: [S, S, S], fine: size * (far ? [1, 1, 1.4][b.detail] : coarse), round: 0, rough: wall ? 0.45 : 0.3, crack: 0, chips: 0, mat, push: { smooth: wall ? 14 : 24 }, drop: far ? null : wall ? v => v.every(e => e[2] < -0.06 && (!c.corner || e[0] < -0.06) && e[1] < H - 0.06 - y) : c.kind === 'slab' ? v => v.every(e => e[1] < -0.02) : null }); });
    for (const v of part.V) v[1] = max(0, v[1]); if (sides.length) cut(part); light(part, c.kind);
  }

  if (rag > 0.04) { // one rock reaches the floor in every piece, away from joined sides, so that all pieces stand at the same height
    let best = null, low = 1e9; for (const x of b.parts) for (const v of x.V) { const w = g.free(v[0], v[2], 0.25), k = v[1] + (1 - w) * 9; if (k < low) { low = k; best = { x, y: v[1], w }; } }
    if (best && best.y > 0 && best.w > 0) for (const v of best.x.V) if (v[1] < rag) v[1] = max(0, v[1] - best.y * (rag - v[1]) / (rag - best.y) * min(1, g.free(v[0], v[2], 0.25) / best.w));
  }

  // the core, seen through the cracks
  const y0 = rag > 0.04 ? rag : 0, y1 = H - 0.045, d = inset + 0.07, x0 = open[3] ? d - X : 0.002 - X, x1 = open[1] ? X - d : X - 0.002, z0 = open[2] ? d - Z : 0.002 - Z, z1 = open[0] ? Z - d : Z - 0.002, core = p.type === 'lava' ? 'lava' : 'gap', C = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
  b.push(C.map(v => [v[0], y0, v[1]]).concat(C.map(v => [v[0], y1, v[1]])), [{ v: [4, 5, 6, 7] }, { v: [3, 2, 1, 0], s: 'rock' }].concat([0, 1, 2, 3].filter(i => open[i] || p.close).map(i => ({ v: [i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i], s: open[i] ? core : 'rock' }))), { mat: core, smooth: 1, shade: () => core === 'lava' ? 1 : 0.6 });
};
prop({
  id: 'rockground', name: 'Rock ground', cat: 'Grounds', style: { wonk: 0.5, wear: 0.4, tint: 0.6, grad: 0.22, edge: 0 },
  params: [PIECE, S('type', 'Type', { basalt: 'Dark volcanic rock', lava: 'Lava in the cracks', gray: 'Gray rock', red: 'Red desert rock' }, 'basalt'), R('l', 'Length', 1, 20, 0.5, 6, 'm'), R('d', 'Width', 1, 5, 0.5, 1.5, 'm'), R('h', 'Height', 0.3, 5, 0.05, 1, 'm'), R('size', 'Slab size', 0.25, 1.5, 0.05, 0.45, 'm'), only(hasSide, R('rocks', 'Rock size in the sides', 0.18, 1, 0.02, 0.32, 'm')), R('gap', 'Crack width', 0.004, 0.05, 0.002, 0.012, 'm'), only(hasSide, R('relief', 'Wall relief', 0, 1.5, 0.05, 1)), only(hasSide, R('rim', 'Raised rim', 0, 1, 0.05, 0.5)), R('rag', 'Jagged underside', 0, 1, 0.02, 0.24, 'm'), R('dust', 'Dust', 0, 1, 0.05, 0.6), R('boulders', 'Boulders', 0, 24, 1, 9), S('where', 'Boulder places', { back: 'Along the back', both: 'Along front and back', all: 'Anywhere' }, 'back'), R('pebbles', 'Pebbles', 0, 1, 0.05, 0.5), CLOSE()],
  colors: { rock: ['Rock', '#383b41', 0.9], rock2: ['Second rock', '#303339', 0.9], stone: ['Boulders', '#464a51', 0.88], stone2: ['Second boulders', '#3c4047', 0.88], gap: ['Cracks', '#0e0f12', 1], lava: ['Lava', '#ff6a1c', 0.6, 0, 1.4] },
  looks: { type: {
    lava: { colors: { rock: '#3f3e42', rock2: '#37363a', stone: '#47464b', stone2: '#3d3c41' }, params: { gap: 0.034, dust: 0 } },
    gray: { colors: { rock: '#74756f', rock2: '#686864', stone: '#7f807c', stone2: '#72726d', gap: '#36332e' }, params: { dust: 0.6 } },
    red: { colors: { rock: '#7d5c4b', rock2: '#6f5042', stone: '#876654', stone2: '#785747', gap: '#2c1c16' }, params: { dust: 0.6 } }
  } },
  shows: (slot, p) => slot === 'lava' ? p.type === 'lava' : slot === 'gap' ? p.type !== 'lava' : true,
  make(b, p) {
    const q = b.fork(), g = plan(b, Object.assign({}, p, { rock: 0, soil: 0, top: p.h, bands: 1 }), q), { X, Z, open, H } = g; packed(b, p, g);

    // boulders in groups of three, a large one and two that lean on it, with pebbles round them
    const got = [], line = (p.where === 'all' ? [] : p.where === 'both' ? [2, 0] : [2]).filter(i => open[i]), ok = (x, z, e, k) => abs(x) < X - e && abs(z) < Z - e && !got.some(o => hypot(x - o[0], z - o[1]) < (o[2] + e) * k), k0 = min(1, p.d / 1.5), groups = max(1, ceil(p.boulders / 3));
    for (let i = 0; i < p.boulders; i++) {
      const lead = i % 3 === 0, e = k0 * (lead ? q.range(0.19, 0.27) : q.range(0.08, 0.17)), on = got[got.length - 1], pl = N.cuts(q, 14, 0.35).concat([[0, 1, 0, q.range(0.62, 0.85)], [0, -1, 0, 0.25]]), hh = q.range(0.95, 1.35), turn = q.range(0, 360), mat = q.chance(0.3) ? 'stone2' : 'stone'; let x = 0, z = 0, fit = false;
      for (let t = 0; t < 16 && !fit; t++) {
        if (!lead && on && t < 9) { const o = got[got.length - (i % 3 === 2 && got.length > 1 ? 2 : 1)], a = q.range(0, TAU), far = (o[2] + e) * q.range(0.95, 1.25); x = o[0] + cos(a) * far * 1.1; z = o[1] + sin(a) * far * 0.6; }
        else { x = -X + p.l * ((floor(i / 3) + 0.5 + q.sym(0.42)) / groups); if (line.length) { const m = line[floor(i / 3) % line.length]; z = (m ? -1 : 1) * (Z - e - q.range(0.02, 0.12)); } else z = q.range(-Z, Z); }
        fit = ok(x, z, e, 0.92);
      }
      if (!fit) continue; got.push([x, z, e]); b.group([x, H - e * 0.06, z], [q.sym(5), turn, q.sym(5)], () => N.stone(b, q, pl, { size: [e * 1.08, e * hh, e * 0.95], fine: lead ? 0.5 : 0.8, round: 0.04, rough: 0.6, crack: 0.25, chips: 4, mat }));
    }
    for (let i = 0, n = round(min(p.l * 9, 90) * p.pebbles); i < n; i++) {
      const e = q.range(0.018, 0.05) * (i % 6 ? 1 : 1.5), o = got.length && i % 3 ? got[i % got.length] : null, a = q.range(0, TAU), far = o ? o[2] + e + q.range(0, 0.22) : 0, m = line.length ? line[i % line.length] : -1, x = o ? o[0] + cos(a) * far : q.range(-X, X), z = o ? o[1] + sin(a) * far : m < 0 ? q.range(-Z, Z) : (m ? -1 : 1) * (Z - 0.05 - abs(q.sym(1) * q.next()) * p.d * 0.8), pl = N.cuts(q, 9, 0.6), turn = q.range(0, 360), mat = q.chance(0.35) ? 'stone2' : 'stone';
      if (ok(x, z, e + 0.03, 0.95)) b.group([x, H + e * 0.25, z], [q.sym(15), turn, q.sym(15)], () => N.stone(b, q, pl, { size: [e * 1.15, e * 0.75, e], fine: 1.6, round: 0, rough: 0.5, chips: 0, mat }));
    }
  }
});
})();
