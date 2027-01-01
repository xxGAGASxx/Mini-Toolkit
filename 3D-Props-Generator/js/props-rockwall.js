/* Rock wall: weathered rock in thin layers, rough stones stacked with mortar, or a dark jagged cliff.
 *
 * The wall follows a center line (straight, corner or arc). Its outside is unrolled into strips: u runs along the surface,
 * v up and z out of it. Every strip is a list of columns that know their place on the outline and their normal.
 *   shell()   one surface over all strips and the top: the layered rock itself, or the bed that stones lie in
 *   stones()  packs a strip with stones and bends them onto the outline
 * Near a joined end all shapes blend into a fixed pattern that does not depend on the seed, so any two pieces with the
 * same settings fit each other.
 */
(function () {
'use strict';
const PS = globalThis.PS, { R, S, prop, lerp, clamp, norm } = PS, N = PS.nature, { fbm, smooth } = N, noise = PS.noise;
const { min, max, sin, cos, PI, abs, sqrt, floor, ceil, round, hypot } = Math, when = (r, f) => Object.assign(r, { when: f });
const hash = (a, c, s) => noise(a + 0.5, c * 7.3 + 0.5, 0.5, s) * 1.4; // about -1..1, one value per pair of whole numbers

/* ---------- outline ---------- */

/* Center line: L is its length, at(c) gives [x, z, tangent x, tangent z], bow(c) the curvature. The front is to the left of
 * the way the line runs, +z on a straight wall. */
const line = (b, p) => {
  const { d } = p; let L = p.l, closed = false, at = c => [c - L / 2, 0, 1, 0], bow = () => 0, foot = [0, 0];
  if (p.plan === 'corner') {
    const side = max(p.l, d + 0.7), r = d / 2 + 0.1, a = side - d / 2 - r, q = r * PI / 2, x = side / 2 - d / 2; L = 2 * a + q;
    at = c => { if (c <= a) return [c - side / 2, x, 1, 0]; if (c >= a + q) return [x, x - r - (c - a - q), 0, -1]; const t = (c - a) / r; return [x - r + sin(t) * r, x - r + cos(t) * r, cos(t), -sin(t)]; };
    bow = c => c > a - 0.02 && c < a + q + 0.02 ? 1 / r : 0;
  }
  if (p.plan === 'arc' && p.arc) {
    const most = L / (d / 2 + 0.15) / PS.RAD, deg = clamp(p.arc, -most, most), T = deg * PS.RAD, r = L / T; if (deg !== p.arc) b.arcLimit = most; closed = abs(deg) >= 359.9;
    let lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (let i = 0; i <= 90; i++) { const t = (i / 90 - 0.5) * T; [sin(t) * r, cos(t) * r].forEach((v, k) => { lo[k] = min(lo[k], v); hi[k] = max(hi[k], v); }); }
    const m = [0, 1].map(k => (lo[k] + hi[k]) / 2); at = c => { const t = (c / L - 0.5) * T; return [sin(t) * r - m[0], cos(t) * r - m[1], cos(t), -sin(t)]; }; bow = () => abs(1 / r); foot = closed ? [0, 0] : [-m[0], r - m[1]];
  }
  return { L, at, bow, closed, foot };
};
/* Columns round the wall, `step` apart. Returns the strips, and the ridge: the line in the middle of the top, or the back
 * edge of it when the back is flat. */
const outline = (p, g, step) => {
  const { L, at, e, closed, flat, open } = g, D = p.d / 2, deep = min(e * 0.95, L * 0.3), a0 = closed || open[0] ? 0 : deep, a1 = closed || open[1] ? L : L - deep, M = 400, sum = [0];
  for (let i = 0; i < M; i++) sum.push(sum[i] + (a1 - a0) / M * (1 + e * g.bow(lerp(a0, a1, (i + 0.5) / M)))); // closer together where the outside of a curve is longer
  const n = max(2, ceil(sum[M] / step)), C = []; for (let i = 0, j = 0; i <= n; i++) { const s = sum[M] * i / n; while (j < M - 1 && sum[j + 1] < s) j++; C.push(lerp(a0, a1, (j + (s - sum[j]) / (sum[j + 1] - sum[j])) / M)); }
  const ridge = C.map(c => { const [x, z, tx, tz] = at(c), o = flat ? -D : 0; return { x: x - tz * o, z: z + tx * o, c }; });
  const side = s => C.map((c, i) => { const [x, z, tx, tz] = at(c); return { x: x - tz * e * s, z: z + tx * e * s, nx: -tz * s, nz: tx * s, c, i, s, off: e * s }; });
  const end = k => { // round a free end, k = 1 at the far one
    const c = k > 0 ? a1 : a0, [x, z, tx, tz] = at(c), w = deep - (D - e), P = [], m = 60, pow = v => Math.sign(v) * sqrt(abs(v)); for (let i = 0; i <= m; i++) { const t = PI * i / m * (flat ? 0.5 : 1); P.push([w * pow(max(0, sin(t))), e * pow(i === m ? (flat ? 0 : -1) : cos(t))]); } if (flat) P.push([w, -D]);
    const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const all = s[s.length - 1], q = max(3, round(all / step)), O = [];
    for (let i = 1, j = 0; i < (flat ? q + 1 : q); i++) { const v = all * i / q; while (j < P.length - 2 && s[j + 1] < v) j++; const f = (v - s[j]) / (s[j + 1] - s[j]), u = lerp(P[j][0], P[j + 1][0], f), o = lerp(P[j][1], P[j + 1][1], f); O.push({ x: x + tx * u * k - tz * o, z: z + tz * u * k + tx * o, c, i: k > 0 ? n : 0, s: 0, off: o }); }
    if (flat) Object.assign(O[O.length - 1], { nx: tx * k, nz: tz * k, last: k }); return k > 0 ? O : O.reverse();
  };
  const F = side(1), B = flat ? [] : side(-1).reverse(), far = closed || open[1] ? [] : end(1), near = closed || open[0] ? [] : end(-1), strip = (cols, loop, from, to) => ({ cols, loop, from, to }); // from and to: the joined end a strip starts or stops at
  let T; if (closed) { F.pop(); B.pop(); T = [strip(F, true), ...flat ? [] : [strip(B, true)]]; }
  else if (flat) T = [strip([...near, ...F, ...far], false, open[0] && 'front', open[1] && 'front')];
  else if (!open[0] && !open[1]) T = [strip([...F, ...far, ...B, ...near], true)];
  else if (open[0] && !open[1]) T = [strip([...F, ...far, ...B], false, 'front', 'back')];
  else if (!open[0]) T = [strip([...B, ...near, ...F], false, 'back', 'front')];
  else T = [strip(F, false, 'front', 'front'), strip(B, false, 'back', 'back')];
  for (const t of T) {
    const k = t.cols, m = k.length, go = i => t.loop ? (i + m) % m : clamp(i, 0, m - 1); let u = 0;
    k.forEach((c, i) => { if (c.nx == null) { const a = k[go(i - 1)], d = k[go(i + 1)], l = hypot(d.x - a.x, d.z - a.z) || 1; c.nx = -(d.z - a.z) / l; c.nz = (d.x - a.x) / l; } if (i) u += hypot(c.x - k[i - 1].x, c.z - k[i - 1].z); c.u = u; });
    t.U = t.loop ? u + hypot(k[0].x - k[m - 1].x, k[0].z - k[m - 1].z) : u; for (const c of k) tie(t, c, g);
  }
  return { strips: T, ridge, step };
};
/* How much a place on a strip follows the fixed pattern (w), its distance from the joint (t) and the key of the pattern. */
const tie = (s, c, g) => { const B = min(g.band, s.U / 2), a = s.from ? smooth(B, 0.04, c.u) : 0, e = s.to ? smooth(B, 0.04, s.U - c.u) : 0; c.w = max(a, e); c.t = a >= e ? c.u : c.u - s.U; c.key = (a >= e ? s.from : s.to) === 'back' ? 1 : 0; return c; };
/* The place u on a strip, between its columns. */
const place = (s, u, g) => {
  const k = s.cols, m = k.length, v = s.loop ? (u % s.U + s.U) % s.U : clamp(u, 0, s.U); let lo = 0, hi = m; while (hi - lo > 1) { const i = (lo + hi) >> 1; if (k[i].u <= v) lo = i; else hi = i; }
  if (!s.loop && lo === m - 1) lo--; const a = k[lo], b = k[(lo + 1) % m], f = (v - a.u) / ((lo === m - 1 ? s.U : b.u) - a.u || 1), q = { u }; for (const i of ['x', 'z', 'nx', 'nz', 'c', 'off']) q[i] = lerp(a[i], b[i], f); const l = hypot(q.nx, q.nz); q.nx /= l; q.nz /= l; return tie(s, q, g);
};
/* Runs fn(u, x, y, z, seed) with the place itself and with its place in the fixed pattern, and blends the results. */
const mixed = (c, y, g, fn) => { const own = () => fn(c.u, c.x, y, c.z, g.sd), set = () => fn(c.t, c.t, y, c.key * 9 + 3, 77 + c.key); if (c.w <= 0) return own(); if (c.w >= 1) return set(); const a = own(), b = set(); return typeof a === 'number' ? lerp(a, b, c.w) : a.map((v, i) => lerp(v, b[i], c.w)); };

/* ---------- one surface over the whole wall ---------- */

/* o.rows(c, i, strip) lists the rows of a column from the ground up as { y, z, k, d, s, m }: height, relief, brightness, dust, slot of
 * the face above and shift along the wall.
 * o.top is the height of the top before it is made uneven. Returns the part. */
const shell = (b, p, g, O, o) => {
  const V = [], K = [], F = [], dust = o.dust || [1, 1, 1], tint = (k, d) => dust.map(x => k * lerp(1, x, clamp(d, 0, 1))), T = max(2, round((g.flat ? p.d : p.d / 2) / (O.step * 1.15))), R0 = [];
  const top = (c, x, z, off) => { const q = { u: c.c, x, z, w: 0 }; for (const k of [0, 1]) if (g.open[k] && !g.closed) { const t = k ? c.c - g.L : c.c, w = smooth(min(g.band, g.L / 2), 0.04, abs(t)); if (w > q.w) Object.assign(q, { w, t, key: 0 }); } return g.rise(c.c, o.top) + mixed(q, off, g, (u, X, Y, Z, s) => fbm(X * 2.3, s === g.sd ? 0.5 : Y * 2.3, Z * 2.3, s + 60, 3)) * (o.lump == null ? 0.04 : o.lump); };
  const half = g.flat ? -p.d / 2 : 0; for (const r of O.ridge) { R0.push(V.length); const y = top(r, r.x, r.z, half); V.push([r.x, y, r.z], [r.x, 0, r.z]); K.push(tint(o.topk || 1, 0.25), 0.6); }
  const ends = []; for (const s of O.strips) {
    const G = s.cols.map((c, i) => o.rows(c, i, s)), m = G[0].length, n = s.cols.length, id = s.cols.map(() => []), go = i => s.loop ? (i + n) % n : clamp(i, 0, n - 1);
    s.cols.forEach((c, i) => {
      const A = G[i]; A.forEach((r, j) => { // dark under ledges and in hollows
        let occ = 0; for (let k = j + 1; k < m && A[k].y - r.y < 0.3; k++) { const h = max(0.004, A[k].y - r.y); occ = max(occ, (A[k].z - r.z - h * 0.2) / (0.035 + h * 0.9)); } let far = 0; for (const k of [-3, -2, -1, 1, 2, 3]) far += max(0, G[go(i + k)][j].z - r.z) / (abs(k) * O.step);
        const e = clamp(occ, 0, 1) * 0.62 + clamp(far * 0.22, 0, 0.35), lit = A[max(0, j - 1)].z - r.z < -0.012 && j ? 0.12 : 0, bt = g.batter * r.y / p.h; id[i].push(V.length); const a = r.m || 0; V.push([c.x + c.nx * (r.z - bt) + c.nz * a, r.y, c.z + c.nz * (r.z - bt) - c.nx * a]); K.push(tint(max(0.12, r.k * (1 - min(e, 0.82)) + lit), r.d));
      });
      const E = O.ridge[c.i], e = V[id[i][m - 1]]; for (let q = 1; q < T; q++) { const t = q / T, x = lerp(e[0], E.x, t), z = lerp(e[2], E.z, t), y = top(c, x, z, lerp(c.off, half, t)), f = smooth(0, 0.35, t); id[i].push(V.length); V.push([x, lerp(e[1], y, max(f, 0.35)), z]); K.push(tint((o.topk || 1) * (1 + fbm(x * 5, 0.5, z * 5, g.sd + 61, 2) * 0.3), 0.3)); }
      id[i].push(R0[c.i]);
    });
    for (let i = 0; i < (s.loop ? n : n - 1); i++) { const a = id[i], c = id[(i + 1) % n]; for (let j = 0; j < a.length - 1; j++) { const v = [a[j], c[j], c[j + 1], a[j + 1]].filter((x, k, l) => l.indexOf(x) === k); if (v.length > 2) F.push({ v, s: j < m - 1 ? G[i][j].s : o.topSlot }); } const r = s.cols[i].i, t = s.cols[(i + 1) % n].i, v = [c[0], a[0], R0[r] + 1, R0[t] + 1].filter((x, k, l) => l.indexOf(x) === k); if (v.length > 2) F.push({ v }); }
    if (!s.loop) ends.push([s.cols[0], id[0], 0], [s.cols[n - 1], id[n - 1], 1]);
  }
  const part = b.push(V, F, { mat: o.mat, smooth: o.smooth || 34, shade: K });
  grow(part, g);
  // flat closings: joined ends, and the back when it is flat
  const W = [], Q = [], put = v => { W.push(v.slice()); return W.length - 1; }, quad = (l, flip) => { const v = l.filter((x, i) => l.findIndex(y => hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 1e-6) === i); if (v.length > 2) { const f = v.map(put); Q.push({ v: flip ? f.reverse() : f }); } };
  for (const [c, id, k] of ends) {
    if (c.last) { const E = O.ridge[c.i], X = y => [E.x, y, E.z], r = c.last > 0; for (let j = 0; j < id.length - 1; j++) quad([V[id[j]], X(V[id[j]][1]), X(V[id[j + 1]][1]), V[id[j + 1]]], !r); continue; }
    if (c.s < 0) continue; const far = c.c > g.L / 2, o2 = g.flat ? null : ends.find(x => x[0].s < 0 && x[0].c > g.L / 2 === far), E = O.ridge[c.i]; for (let j = 0; j < id.length - 1; j++) { const a = V[id[j]], e = V[id[j + 1]], h = V[R0[c.i]][1], B = o2 ? [V[o2[1][j]], V[o2[1][j + 1]]] : [[E.x, min(a[1], h), E.z], [E.x, min(e[1], h), E.z]]; quad([a, B[0], B[1], e], !far); }
  }
  if (g.flat) { const m = O.ridge.length; for (let i = 0; i < m - 1; i++) { const a = V[R0[i]], c = V[R0[i + 1]]; quad([[c[0], 0, c[2]], [a[0], 0, a[2]], a, c]); } }
  if (Q.length) b.push(W, Q, { mat: 'rock', smooth: 12, shade: () => 0.75 });
  return part;
};

/* Moss or snow on whatever looks up. Faces are split where the cover ends, so its outline does not follow the mesh. */
const grow = (part, g) => {
  if (!g.cover) return; const snow = g.cover === 'snow', V = part.V, n = N.normals(V, part.F), out = [], twin = new Map(), cuts = new Map(), ends = [0, 1].filter(k => g.open[k] && !g.closed).map(k => g.at(k * g.L));
  const m = V.map((p, i) => p[1] < 0.015 ? -1 : n[i][1] + fbm(p[0] * 2.6, p[1] * 2.6, p[2] * 2.6, g.sd + 31, 3) * (snow ? 0.22 : 0.6) - (snow ? 0.48 : 0.56)); if (!m.some(x => x > 0)) return;
  const copy = i => { if (!twin.has(i)) { const p = V[i].slice(), f = noise(p[0] * 17, p[1] * 17, p[2] * 17, g.sd), still = ends.some(e => abs((p[0] - e[0]) * e[2] + (p[2] - e[1]) * e[3]) < 1e-3), old = part.k[i], dim = clamp(typeof old === 'number' ? old : old[1], 0.45, 1); twin.set(i, V.length); if (!still) p[1] += (snow ? 0.03 : 0.012) * clamp(m[i] * 4, 0, 1) * (1 + f * 0.5); V.push(p); part.k.push(snow ? lerp(0.8, 1, dim) : [0.95, 0.85, 0.95].map(x => x * (0.45 + 0.5 * dim) * (1 + f * 0.35))); m.push(m[i]); } return twin.get(i); };
  const mid = (i, j) => { const k = min(i, j) + '_' + max(i, j); if (!cuts.has(k)) { const t = m[i] / (m[i] - m[j]), c = x => typeof x === 'number' ? [x, x, x] : x; cuts.set(k, V.length); V.push(V[i].map((x, a) => lerp(x, V[j][a], t))); const u = c(part.k[i]), w = c(part.k[j]); part.k.push(u.map((x, a) => lerp(x, w[a], t))); m.push(0); } return cuts.get(k); };
  for (const f of part.F) {
    if (f.v.every(i => m[i] <= 0)) { out.push(f); continue; } if (f.v.every(i => m[i] > 0)) { out.push(Object.assign({}, f, { v: f.v.map(copy), s: g.cover })); continue; }
    for (const t of PS.triangulate(V, f.v)) { const A = [], B = []; t.forEach((i, a) => { const j = t[(a + 1) % 3]; (m[i] > 0 ? A : B).push(i); if (m[i] > 0 !== m[j] > 0) { const c = mid(i, j); A.push(c); B.push(c); } }); if (A.length > 2) out.push(Object.assign({}, f, { v: A.map(copy), s: g.cover })); if (B.length > 2) out.push(Object.assign({}, f, { v: B })); }
  }
  part.F = out;
};

/* ---------- weathered layers ---------- */

const layered = (b, p, g) => {
  const size = p.size, rel = g.rel, f = 1 / size, rs = [0.075, 0.0205, 0.0116][b.detail] * max(1, sqrt(p.h / 2.5)), cs = max([0.14, 0.045, 0.029][b.detail], g.around * p.h / rs / [5200, 24000, g.cover ? 38000 : 52000][b.detail]); // columns are wider apart than rows, as the grain runs along the wall
  const per = [3, 7, 12][b.detail], n = max(2, round(p.h / max(0.15 * size, rs * per))), r = new PS.Rng(round(n * 97 + 11)), W = Array.from({ length: n }, () => r.range(0.5, 1.5)), all = W.reduce((x, y) => x + y), Y = [0]; W.forEach(w => Y.push(Y[Y.length - 1] + w / all));
  const ck = p.crack, top = p.h, O = outline(p, g, cs), fib = [0.5, 1, 1][b.detail];
  /* The rock splits into sheets. The surface steps from one sheet to the next wherever a slow noise passes a whole number, and as every
   * row has an offset of its own there, the sheets end in splinters. k is the bed the row lies in, tt its place in it. */
  const field = (k, tt, row) => (u, x, y, z, s) => { // [relief, lift, brightness, dust]
    const grain = noise(x * 2.6, row * 1.37, z * 2.6, s + 20), fine = noise(x * 8, row * 2.11, z * 8, s + 21), rough = fbm(x * 8, y * 8, z * 8, s + 22, 2);
    const mass = fbm(x * 0.8 * f, y * 1.15 * f, z * 0.8 * f, s, 3), cave = smooth(0.18, 0.5, noise(x * 1.3 * f, y * 2.1 * f + 4, z * 1.3 * f, s + 3) + grain * 0.05);
    const t = (fbm(x * 1.25 * f, y * 3.6 * f, z * 1.25 * f, s + 5, 3) + 0.13 * grain * fib + 0.05 * fine) * 4.2, lv = floor(t), q = lv + smooth(0.7, 1, t - lv), tone = hash(lv, k, s + 6);
    const bed = tt < 0.01 && k ? smooth(-0.05, 0.3, noise(x * 0.9 * f, k * 3.1, z * 0.9 * f, s + 7)) : 0;
    const wob = rough * 0.05 + noise(x * 5, y * 5, z * 5, s + 32) * 0.05, v = abs(noise(x * 1.2 * f + wob, y * 0.42 * f, z * 1.2 * f + wob, s + 30)), cleft = smooth(0.075, 0.01, v) * smooth(-0.15, 0.3, noise(x * 0.9, y * 1.1, z * 0.9, s + 31)) * ck, loose = smooth(0.2, 0.02, v) * smooth(-0.15, 0.3, noise(x * 0.9, y * 1.1, z * 0.9, s + 31)) * (0.4 + 0.6 * ck) * 0.7;
    return [rel * (0.085 * mass + 0.03 * q - 0.085 * cave - 0.045 * bed - 0.045 * cleft + 0.0085 * grain * fib + 0.005 * fine + 0.012 * rough), 0,
      Math.exp(0.5 * grain + 0.32 * fine + 0.3 * rough + 0.16 * tone + 0.3 * mass) * (1 - 0.3 * cave) * (1 - 0.6 * bed) * (1 - 0.3 * cleft), (smooth(0.15, 0.8, cleft + loose) * 0.85 + smooth(0.15, 0.75, fbm(x * 1.3, y * 1.5, z * 1.3, s + 40, 3) + cave * 0.4 + rough * 0.3) * 0.5) * p.dust];
  };
  shell(b, p, g, O, { mat: 'rock', top: p.h, dust: [1.45, 2, 2.7], smooth: 24, topk: 1.05, rows: (c, i, s) => {
    const out = [], fixed = c.w >= 1 || (!s.loop && (i === 0 || i === s.cols.length - 1)); for (let k = 0; k < n; k++) for (let j = 0; j < per; j++) {
      const tt = j / per, row = k * per + j, y0 = lerp(Y[k], Y[k + 1], tt) * top, wave = smooth(0, 0.35, y0) * smooth(top, top - 0.3, y0), y = y0 + wave * mixed(c, y0, g, (u, x, v, z, s) => fbm(x * 0.6, v * 0.5, z * 0.6, s + 50, 3)) * 0.16 * min(size, 1.4);
      const m = fixed || !row ? 0 : hash(row, i, 17) * 0.42 * (1 - c.w) * cs, at = m ? Object.assign({}, c, { u: c.u + m, x: c.x + c.nz * m, z: c.z - c.nx * m }) : c; const [z, , kk, d] = mixed(at, y, g, field(k, tt, row)), last = row === n * per - 1; out.push({ m, y: row ? max(0.001 * row, g.rise(c.c, y)) : 0, z: z - (last ? 0.02 * rel : 0), k: kk, d, s: hash(k, 8, 13) > 0.35 ? 'rock2' : undefined });
    } return out;
  } });
};

/* ---------- stones ---------- */

/* Ellipses of mixed sizes thrown at a rectangle, large ones first, each kept when it has room. sets: [share, long radius, short radius, tries]. */
const scatter = (q, W, H, sets, size, got, loop, o) => {
  for (const [lo, hi, tall, tries] of sets) if (!o.plain || hi > 0.1) for (let i = 0, n = ceil(W * H / size / size * tries); i < n; i++) {
    const a = q.range(lo, hi) * size, slab = q.chance(o.slab), b = a * (slab ? q.range(0.3, 0.44) : q.range(tall, min(1, tall + 0.3))), th = (slab ? q.sym(o.lean) - 0.12 : q.sym(o.lean * 0.7)), e = { u: q.range(o.from || 0, W + (o.from || 0)), v: q.range(-b * 0.2, H + b * 0.2), a, b, th, slab, fan: q.chance(0.4), c: cos(th), s: sin(th), id: q.int(1, 1e9) };
    if ((!o.clear || (e.u > (o.clear[0] ? a * o.wide + 0.1 : -1) && e.u < W - (o.clear[1] ? a * o.wide + 0.1 : -1))) && got.every(f => { const d = gapTo(e, f, loop), l = hypot(...d); return l > 1e-6 && l > o.near * (reach(e, d[0] / l, d[1] / l) + reach(f, d[0] / l, d[1] / l)); })) got.push(e);
  }
  return got;
};
const reach = (e, x, y) => hypot(e.a * (x * e.c + y * e.s), e.b * (y * e.c - x * e.s));
const gapTo = (e, f, loop) => { let u = f.u - e.u; if (loop) u -= round(u / loop) * loop; return [u, f.v - e.v]; };
const away = (e, d) => { const x = (d[0] * e.c + d[1] * e.s) / e.a / e.a, y = (d[1] * e.c - d[0] * e.s) / e.b / e.b; return [x * e.c - y * e.s, x * e.s + y * e.c]; };

const KIND = {
  rubble: { sets: [[0.26, 0.4, 0.55, 14], [0.16, 0.25, 0.55, 60], [0.085, 0.14, 0.5, 130], [0.05, 0.075, 0.55, 110]], slab: 0.45, lean: 0.6, near: 0.76, gap: 0.004, wide: 1.42, bed: -0.016 },
  cliff: { sets: [[0.3, 0.5, 0.36, 12], [0.16, 0.28, 0.4, 80], [0.09, 0.14, 0.45, 110]], slab: 0, lean: 0.42, near: 0.72, gap: 0, wide: 2, bed: -0.09 }
};
const stacked = (b, p, g, kind) => {
  const T = KIND[kind], cliff = kind === 'cliff', area = g.around * p.h + g.L * p.d, most = [26, 46, 60][b.detail], size = max(p.size * (cliff ? 1.1 : 1), sqrt(area / most)), load = max(1, area / size / size / [13, 18, 24][b.detail]), plain = load > 1.5 || !b.detail, rel = g.rel, cap = clamp((cliff ? 0.19 : 0.13) * size, 0.05, p.h * 0.25), top = p.h - cap, mesh = (cliff ? 0.118 : 0.12) * size * [0.9, 1, (cliff ? 1.55 : 1.35) * (g.cover ? 1.2 : 1)][b.detail] * Math.pow(load, 0.75), // large walls get larger and plainer stones
    q = b.fork(5);
  const O = outline(p, g, [0.2, 0.105, 0.065][b.detail] * max(1, sqrt(area / 20)));
  const bend = (c, v) => { const k = smooth(0, 0.22 * size, v) * smooth(top, top - 0.22 * size, v), f = 1 / size, [a, e] = mixed(c, v, g, (u, x, y, z, s) => [fbm(x * 1.9 * f, y * 1.9 * f, z * 1.9 * f, s + 70, 3), fbm(x * 1.9 * f, y * 1.9 * f, z * 1.9 * f, s + 71, 3)]); return [a * 0.055 * size, e * 0.07 * size * k]; };
  // the bed between and behind the stones
  const nr = max(4, round(top / (O.step * 0.9))); shell(b, p, g, O, { mat: 'bed', top, lump: 0.01, dust: [1, 1, 1], topk: 0.7, smooth: 30, rows: c => Array.from({ length: nr + 1 }, (_, j) => {
    const y = top * j / nr, [z, k] = mixed(c, y, g, (u, x, v, w, s) => { const a = fbm(x * 4, v * 4, w * 4, s + 80, 3); const e = noise(x * 13, v * 13, w * 13, s + 81); return cliff ? [a * 0.045 + e * 0.01, a * 0.5 + e * 0.15] : [a * 0.022 + e * 0.007, a * 0.4 + e * 0.22]; }); return { y: g.rise(c.c, y), z: T.bed * rel + z * rel - (cliff ? 0 : 0.006), k: cliff ? 0.9 + k : 1 + k + p.dust * 0.25, d: 0 };
  }) });

  /* Puts a stone that was built flat onto the wall: lights it, wears it, cuts it at joined ends and bends it round. */
  const settle = (part, s, e, r) => {
    const fan = cliff && e.fan, cleave = !cliff && !e.slab ? r.range(0.3, 1) : 0, ca = e.th + r.sym(0.5), cx = -sin(ca), cy = cos(ca), fu = r.sym(e.a * 0.9), fv = r.sym(e.b) + e.b * 0.5, turn = r.range(0, 9), bw = r.range(0.7, 1.3); part.k = part.k.map((k, i) => {
      const v = part.V[i], c = typeof k === 'number' ? [k, k, k] : k; let m = lerp(cliff ? 0.35 : 0.5, 1.04, smooth(T.bed * 1.2, 0.03 * rel, v[2]));
      if (fan && v[2] > -0.01) { const x = v[0] - fu, y = v[1] - fv, l = hypot(x, y), a = Math.atan2(y, x), w = noise(a * 5 + turn, l * 2, 0.5, e.id % 999) + 0.5 * sin(l / (0.036 * size) * bw + noise(a * 2, 0.5, 0.5, e.id % 997) * 3); v[2] += w * 0.011 * rel * smooth(0.02, 0.1, l); m *= 1 + w * 0.22; }
      if (cleave && v[2] > -0.01) { const t = ((v[0] * cx + v[1] * cy) / (0.055 * size) + noise(v[0] * 6, v[1] * 6, 0.5, e.id % 999) * 1.1 + 50), w = t - floor(t), h = smooth(-0.2, 0.3, noise(v[0] * 4, v[1] * 4, 3.5, e.id % 991)) * cleave; v[2] += (w - 0.5) * 0.014 * rel * h; m *= 1 + (w - 0.5) * 0.4 * h; }
      const d = p.dust * (cliff ? 0.55 : 0.5) * smooth(0.1, 0.9, fbm((v[0] + e.u) * 2.1, (v[1] + e.v) * 2.1, 0.5, 91, 3) + smooth(0.03, -0.02, v[2]) * 0.6); return c.map((x, j) => x * m * lerp(1, (cliff ? [1.5, 1.6, 1.66] : [1.35, 1.25, 1.08])[j], clamp(d, 0, 1)));
    });
    for (const v of part.V) { const c = place(s, v[0] + e.u, g); if (!s.loop && (v[0] + e.u < 0 || v[0] + e.u > s.U)) { c.w = s[v[0] + e.u < 0 ? 'from' : 'to'] ? 1 : 0; c.t = v[0] + e.u < 0 ? v[0] + e.u : v[0] + e.u - s.U; c.key = s[v[0] + e.u < 0 ? 'from' : 'to'] === 'back' ? 1 : 0; } if (e.mates) c.w = 1; const y = clamp(v[1] + e.v, 0, top), w = bend(c, y), last = !s.loop && ((!s.from && v[0] + e.u < 0.12) || (!s.to && v[0] + e.u > s.U - 0.12)); v[0] += e.u + (last ? 0 : w[0]); v[1] = max(0, v[1] + e.v + w[1]); }
    if (!s.loop) for (const [sg, lim] of [[-1, 0], [1, s.U]]) cut(b, part, sg, lim);
    for (const v of part.V) { const c = place(s, v[0], g), z = v[2] - g.batter * v[1] / p.h; v[0] = c.x + c.nx * z; v[1] = g.rise(c.c, v[1]); v[2] = c.z + c.nz * z; } grow(part, g);
  };
  const mat = r => r.chance(0.34) ? 'rock2' : 'rock', opt = (S0, k, o) => Object.assign({ size: [S0, S0, S0], fine: mesh * k / S0, rough: cliff ? 0.55 : 0.85, crack: p.crack * 0.55, chips: 0 }, o);
  const build = (r, P, S0, k, o) => { for (const v of P) v[3] /= S0; return PS.clipSolid(P, 3).F.length < 4 ? null : N.stone(b, r, P, opt(S0, k, o)); };

  const set = {}, B = 1.05 * size, fixed = key => set[key] || (set[key] = scatter(new PS.Rng(key === 'back' ? 4211 : 977), 2 * B, top, T.sets, size, [], 0, { from: -B, slab: T.slab, lean: T.lean, near: T.near, plain }));
  for (const s of O.strips) {
    const near = [], cells = []; for (const [key, at] of [[s.from, 0], [s.to, s.U]]) if (key) { const all = fixed(key).map(e => Object.assign({}, e, { u: e.u + at })); for (const e of all) { e.mates = abs(e.u - at) < e.a * T.wide + 0.1 ? all : null; if (e.mates || (at ? e.u > s.U / 2 : e.u < s.U / 2)) near.push(e); } }
    scatter(q, s.U, top, T.sets, size, near, s.loop ? s.U : 0, { clear: [s.from, s.to], wide: T.wide, slab: T.slab, lean: T.lean, near: T.near, plain }); cells.push(...near);
    for (const e of cells) {
      if (!s.loop && (e.u < -e.a * T.wide || e.u > s.U + e.a * T.wide)) continue; const r = new PS.Rng(e.id % 99991 + 1), P = [], far = max(e.a, e.b) * T.wide, S0 = far * 1.02;
      for (const f of e.mates || cells) { if (f.id === e.id && f.u === e.u) continue; const d = gapTo(e, f, s.loop ? s.U : 0); if (hypot(...d) > far + max(f.a, f.b) * T.wide + 0.02) continue; const m = away(e, d), w = away(f, d), l = hypot(m[0] + w[0], m[1] + w[1]), x = (m[0] + w[0]) / l, y = (m[1] + w[1]) / l, D = d[0] * x + d[1] * y, i = reach(e, x, y), j = reach(f, x, y); P.push([x, y, 0, D * i / (i + j) - T.gap]); }
      P.sort((a, c) => round((a[3] - c[3]) * 1e6) || round((a[0] - c[0]) * 1e6) || a[1] - c[1]); P.length = min(P.length, 18);
      for (let i = 0; i < 7; i++) { const t = (i + r.sym(0.3)) / 7 * PI * 2, x = cos(t), y = sin(t); P.push([x, y, 0, reach(e, x, y) * T.wide * r.range(0.9, 1)]); }
      P.push([0, -1, 0, e.v], [0, 1, 0, top - e.v + 0.02]); if (!s.loop) { if (!s.from) P.push([-1, 0, 0, e.u]); if (!s.to) P.push([1, 0, 0, s.U - e.u]); }
      const box = PS.clipSolid(P.map(v => [v[0], v[1], v[2], v[3] / S0]).concat([[0, 0, 1, 0.1], [0, 0, -1, 0.1]]), 3).V.map(v => v.map(x => x * S0)); if (box.length < 6) continue; const wide = n => max(...box.map(v => PS.dot(v, n))), plane = (n, at) => { n = norm(n); return [...n, PS.dot(n, at)]; }, back = [0, 0, -1, -(T.bed - 0.035) * max(rel, 0.6)];
      const m0 = mat(r), drop = v => v.every(x => x[2] < (T.bed - 0.034) * max(rel, 0.6) + 0.004);
      const slabs = e.slab && b.detail ? clamp(round((wide([-e.s, e.c, 0]) + wide([e.s, -e.c, 0])) / (0.055 * size)), 2, plain ? 3 : 5) : 1;
      if (slabs > 1) { // slate: a few sheets along the stone, each broken off at its own depth
        const ax = [e.c, e.s], cr = [-e.s, e.c], lo = -wide([e.s, -e.c, 0]), hi = wide([...cr, 0]), C = []; for (let i = 1; i < slabs; i++) { const t = r.sym(0.07), k = r.sym(0.25), n = norm([cr[0] + ax[0] * t, cr[1] + ax[1] * t, k]); C.push([...n, lerp(lo, hi, (i + r.sym(0.28)) / slabs) * PS.dot(n, [...cr, 0])]); }
        const out = rel * r.range(0.03, 0.065), slope = r.range(-0.2, 0.35), tint = r.sym(0.6);
        for (let i = 0; i < slabs; i++) {
          const Q = P.map(v => v.slice()); if (i) Q.push(C[i - 1].map(x => -x)); if (i < slabs - 1) Q.push(C[i].slice()); const mid = lerp(lo, hi, (i + 0.5) / slabs), z = out + rel * r.sym(0.022) - abs(mid) / (hi - lo) * 0.03 * rel, t = r.range(0.02, 0.5) * (r.chance(0.75) ? 1 : -1); Q.push(back.slice(), plane([ax[0] * slope * 0.3 + cr[0] * t, ax[1] * slope * 0.3 + cr[1] * t, 1], [cr[0] * mid, cr[1] * mid, z]));
          for (const sg of [1, -1]) { const x = wide([ax[0] * sg, ax[1] * sg, 0]) * r.range(0.62, 0.98); Q.push(plane([ax[0] * sg, ax[1] * sg, r.range(0.35, 1.1)], [ax[0] * x * sg, ax[1] * x * sg, z * 0.4])); }
          const part = build(r, Q, S0, 1.45, { mat: m0, rough: 0.26, crack: 0, round: 0, drop, push: { smooth: 24, tint: clamp(tint + r.sym(0.5), -1, 1) } }); if (part) settle(part, s, e, r);
        }
        continue;
      }
      const out = rel * (cliff ? r.range(0.005, 0.065) : r.range(0.025, 0.065)) * (e.a > 0.15 * size ? 1 : 0.7), lean = (x, n) => min(0.5, x * rel / max(0.02, wide(n))); P.push(back, plane([r.sym(1) * lean(cliff ? 0.06 : 0.035, [1, 0, 0]), r.range(-1, 0.75) * lean(cliff ? 0.085 : 0.04, [0, 1, 0]), 1], [0, 0, out])); // it may lean only so far that its rim stays above the bed
      for (let i = 0, a0 = r.range(0, 7), m = plain ? 4 : cliff ? 9 : 6; i < m; i++) { const a = a0 + (i + r.sym(0.35)) / m * PI * (cliff ? 4 : 2), n = [cos(a), sin(a), 0], w = max(0.01, wide(n)), at = w * r.range(cliff ? 0.05 : 0.25, 0.8), fall = r.range(cliff ? 0.006 : 0.02, cliff ? 0.045 : 0.075) * rel / (w - at); P.push(plane([n[0] * fall, n[1] * fall, 1], [n[0] * at, n[1] * at, out + r.sym(0.012) * rel])); }
      const part = build(r, P, S0, e.fan && !plain ? 0.62 : 1, { mat: m0, round: 0, chips: plain ? 0 : cliff ? 6 : 3, drop, push: { smooth: 20 } }); if (part) settle(part, s, e, r);
    }
  }

  // stones across the top
  const et = g.e - g.batter, z0 = g.flat ? -p.d / 2 : -et, z1 = et, rows = clamp(round((z1 - z0) / (0.42 * size)), 1, 5), Z = [z0]; for (let i = 1; i < rows; i++) Z.push(lerp(z0, z1, (i + q.sym(0.2)) / rows)); Z.push(z1);
  const C0 = g.closed || g.open[0] ? 0 : p.d / 2 - g.e, C1 = g.closed || g.open[1] ? g.L : g.L - (p.d / 2 - g.e), run = C1 - C0;
  for (let j = 0; j < rows; j++) {
    const n = max(1, round(run / (size * 0.5))), X = [C0]; for (let i = 1; i < n; i++) X.push(lerp(C0, C1, (i + q.sym(0.34) + (j % 2 ? 0.25 : -0.25) * (n > 2 ? 1 : 0)) / n)); X.push(C1); const skew = X.map((_, i) => i && i < n ? q.sym(0.3) : 0);
    for (let i = 0; i < n; i++) {
      const r = b.fork(), x0 = X[i], x1 = X[i + 1], cx = (x0 + x1) / 2, cz = (Z[j] + Z[j + 1]) / 2, hw = (x1 - x0) / 2, hd = (Z[j + 1] - Z[j]) / 2, S0 = max(hw, hd, cap) * 1.5, gap = T.gap + 0.003, P = [], plane = (v, at) => { v = norm(v); P.push([...v, PS.dot(v, at)]); }, front = j === rows - 1, rear = j === 0 && !g.flat, up = cap * r.range(cliff ? 0.4 : 0.72, 1);
      const edge = k => !g.closed && !g.open[k > 0 ? 1 : 0] && (k > 0 ? i === n - 1 : i === 0), joint = k => !edge(k) && (k > 0 ? i === n - 1 : i === 0);
      plane([-1, 0, skew[i]], [-hw + (joint(-1) ? 0.001 : gap), 0, 0]); plane([1, 0, -skew[i + 1]], [hw - (joint(1) ? 0.001 : gap), 0, 0]); plane([0, -1, 0], [0, -0.06, 0]); plane([r.sym(0.12), 1, r.sym(0.14)], [0, up, 0]);
      const face = (nx, nz, at) => { const o = (cliff ? r.range(-0.03, 0.03) : r.range(0, 0.045)) * rel; plane([nx || r.sym(0.2), r.range(-0.1, 0.3), nz || r.sym(0.2)], [nx * (at + o), 0, nz * (at + o)]); plane([nx || r.sym(0.4), r.range(0.5, 1.2), nz || r.sym(0.4)], [nx * at * r.range(0.72, 0.92), up, nz * at * r.range(0.72, 0.92)]); };
      if (front) face(0, 1, hd); else plane([0, 0, 1], [0, 0, hd - gap]); if (rear) face(0, -1, hd); else plane([0, 0, -1], [0, 0, (g.flat && !j ? 0 : gap) - hd]);
      for (const k of [-1, 1]) if (edge(k)) { face(k, 0, hw); for (const [on, d] of [[front, 1], [rear, -1]]) if (on) plane([k, 0.15, d], [k * (hw - 0.06), 0, d * hd]); }
      for (let t = 0; t < 2; t++) { const a = r.range(0, 7); plane([cos(a), r.range(1.2, 2.4), sin(a)], [cos(a) * hw * 0.5, up * r.range(0.8, 1), sin(a) * hd * 0.5]); }
      const part = build(r, P, S0, 1.1, { mat: mat(r), round: cliff ? 0 : 0.06, rough: 0.5, drop: v => v.every(x => x[1] < -0.05) || (front || rear ? false : v.every(x => x[1] < cap * 0.2)), push: { smooth: cliff ? 22 : 30 } }); if (!part) continue;
      const lim = g.flat ? -p.d / 2 : -1e9; part.k = part.k.map((c, t) => { const y = part.V[t][1], m = lerp(0.5, 1.04, smooth(-0.02, cap * 0.6, y)); return typeof c === 'number' ? c * m : c.map(x => x * m); });
      for (const v of part.V) { const c = clamp(v[0] + cx, joint(-1) ? 0 : -1, joint(1) ? g.L : 1e9), [x, z, tx, tz] = g.at(clamp(c, 0, g.L)), o = max(lim, v[2] + cz), e = c - clamp(c, 0, g.L); v[1] += g.rise(clamp(c, 0, g.L), top); v[0] = x - tz * o + tx * e; v[2] = z + tx * o + tz * e; } grow(part, g);
    }
  }
};
/* Cuts a stone off where u passes lim and closes it there. */
const cut = (b, part, sg, lim) => {
  if (!part.V.some(v => v[0] * sg > lim * sg + 1e-6)) return; PS.slice(part, 0, lim); part.F = part.F.filter(f => f.v.every(i => part.V[i][0] * sg <= lim * sg + 1e-5)); if (!part.F.length) { b.parts.splice(b.parts.indexOf(part), 1); return; }
  const rim = [...new Set(part.F.flatMap(f => f.v))].filter(i => abs(part.V[i][0] - lim) < 1e-5); if (rim.length < 3) return;
  const V = part.V, m = [1, 2].map(k => rim.reduce((s, i) => s + V[i][k], 0) / rim.length), a = i => Math.atan2(V[i][2] - m[1], V[i][1] - m[0]), v = rim.sort((i, j) => a(i) - a(j)); if (PS.newell(V, v)[0] * sg < 0) v.reverse(); part.F.push({ v, s: part.mat, e: 0, h: 0 });
};

prop({
  id: 'rockwall', name: 'Rock wall', cat: 'Walls', style: { wonk: 0.5, wear: 0.4, tint: 0.55, grad: 0.2, edge: 0 },
  params: [S('type', 'Type', { layered: 'Weathered layers', rubble: 'Stacked stones', cliff: 'Dark cliff' }, 'layered'), R('l', 'Length', 1, 12, 0.1, 3.2, 'm'), R('h', 'Height', 0.5, 6, 0.1, 2.4, 'm'), R('d', 'Thickness', 0.3, 2, 0.05, 0.7, 'm'), ...PS.PLAN,
    when(S('ends', 'Ends', { free: 'Rough all round', right: 'Right end joins', left: 'Left end joins', both: 'Both ends join' }, 'free'), p => p.plan !== 'arc' || abs(p.arc) < 360), S('back', 'Back', { rock: 'Rock', flat: 'Flat' }, 'rock'),
    R('size', 'Stone and layer size', 0.5, 2.5, 0.05, 1), R('relief', 'Relief', 0.2, 1.6, 0.05, 1), R('batter', 'Wider base', 0, 0.5, 0.01, 0.06, 'm'), R('uneven', 'Uneven top', 0, 1, 0.05, 0.3), R('crack', 'Cracks', 0, 1, 0.05, 0.6), R('dust', 'Dust', 0, 1, 0.05, 0.5), S('cover', 'Cover', { none: 'None', moss: 'Moss', snow: 'Snow' }, 'none')],
  colors: { rock: ['Rock', '#8a715a', 0.94], rock2: ['Second rock', '#7b6450', 0.94], bed: ['Mortar', '#8b877d', 1], moss: ['Moss', '#4f5a2c', 0.98], snow: ['Snow', '#e9eff4', 0.7] },
  looks: { type: {
    rubble: { colors: { rock: '#85847f', rock2: '#77716a', bed: '#7f7b72' }, params: { uneven: 0.15, batter: 0.04 } },
    cliff: { colors: { rock: '#4c5a61', rock2: '#424f57', bed: '#1d2428' }, params: { uneven: 0.45, batter: 0.1, dust: 0.35, relief: 1.2 } }
  } },
  shows: (slot, p) => slot === 'bed' ? p.type !== 'layered' : slot === 'moss' || slot === 'snow' ? p.cover === slot : true,
  make(b, p) {
    const g = line(b, p), rel = p.relief * min(1, p.d / 0.45), e = p.d / 2 - min(0.075 * rel, p.d * 0.25), open = [p.ends === 'left' || p.ends === 'both', p.ends === 'right' || p.ends === 'both'];
    Object.assign(g, { e, rel, open, flat: p.back === 'flat', sd: b.fork(1).int(200, 99999), batter: min(p.batter, e - 0.08), band: 0.75 * max(1, p.size), cover: p.cover === 'none' ? null : p.cover }); g.around = g.L * (g.flat ? 1 : 2) + (g.closed ? 0 : p.d * 2);
    const slow = 0.7 * min(1, 2.2 / p.h), wave = c => 0.5 + 0.5 * clamp(fbm(c * slow, 0.5, 0.5, g.sd + 90, 3) * 1.25, -1, 1);
    g.rise = (c, y) => y * (1 - (1 - g.high(c)) * y / p.h); // an uneven top bends the upper part of the wall most
    g.high = c => { const a = g.closed ? c / g.L * PI * 2 : 0, r = g.L / PI / 2; let v = g.closed ? 0.5 + 0.5 * clamp(fbm(cos(a) * r * slow, sin(a) * r * slow, 0.5, g.sd + 90, 3) * 1.25, -1, 1) : wave(c); for (const k of [0, 1]) if (open[k] && !g.closed) v = lerp(v, 0.35, smooth(min(g.band, g.L / 2), 0.04, abs(c - k * g.L))); return 1 - p.uneven * 0.42 * v; };
    if (p.type === 'layered') layered(b, p, g); else stacked(b, p, g, p.type); b.foot = g.foot;
  }
});
})();
