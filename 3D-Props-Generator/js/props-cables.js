/* Industrial: cables. Loose on the floor, coiled, slung between ceiling hooks, hanging down, clamped to a wall, or in a tray. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, circle, noise } = PS;
const { min, max, sin, cos, PI, round, abs, hypot, floor, ceil, sqrt, atan2 } = Math;
const when = (c, f) => Object.assign(c, { when: f }), is = (...t) => p => t.includes(p.type), sum = l => l.reduce((a, x) => a + x, 0);
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const TONES = ['c1', 'c2', 'c1', 'c3', 'c4', 'c1', 'c5']; // black comes up most

/* ---------- paths ---------- */
/* The way a run of cables or a tray takes over the ground. s is the distance along it, v the offset to the side (+z on a
 * straight run, the inner side of a turn), w the height. W is the width that has to get round the corner; in a turn l is
 * the length of each leg up to the outer corner. */
const track = (p, W, loose) => {
  if (p.plan !== 'turn') return { L: p.l, legs: [[0, p.l]], at: (s, v, w) => [s - p.l / 2, w, v], deg: () => 0, stops: () => [0, p.l] };
  const Rb = W / 2 + 0.12 + loose * 0.15, leg = max(0.05, p.l - Rb - W / 2), arc = Rb * PI / 2, L = leg * 2 + arc, ox = (leg - Rb - W / 2) / 2, oz = (W / 2 - Rb - leg) / 2;
  const turn = s => clamp((s - leg) / Rb, 0, PI / 2);
  return {
    L, legs: [[0, leg], [leg + arc, L]], deg: s => -turn(s) * 180 / PI,
    at: (s, v, w) => { const a = turn(s), before = min(0, s - leg), after = max(0, s - leg - arc); return [sin(a) * (Rb - v) + before + ox, w, Rb - cos(a) * (Rb - v) + after + oz]; },
    stops: n => [0, ...Array.from({ length: n + 1 }, (_, i) => leg + arc * i / n), L]
  };
};
/* Middles of equal cells about `gap` long, in every [from, to]. */
const spots = (legs, gap) => legs.flatMap(([a, c]) => { const n = max(1, round((c - a) / gap)); return Array.from({ length: n }, (_, i) => a + (c - a) * (i + 0.5) / n); });

/* Lays cables on the ground in order, each one resting on those below it. A path has x and z lists, a radius r, and
 * `low`, the least height of its axis at each point. Adds the list y. With `self`, one path is laid over itself; points closer
 * than `self` steps apart are neighbors on the cable and do not count. */
const drape = (paths, self) => {
  const lift = (A, i, B, last) => { // height that point i of A needs to clear B
    const x = A.x[i], z = A.z[i], D = A.r + B.r; let y = 0;
    for (let k = 0; k < last; k++) {
      const ax = B.x[k], az = B.z[k], ex = B.x[k + 1] - ax, ez = B.z[k + 1] - az, dx = x - ax, dz = z - az; if (abs(dx) > D + abs(ex) || abs(dz) > D + abs(ez)) continue;
      const t = clamp((dx * ex + dz * ez) / (ex * ex + ez * ez || 1), 0, 1), d = (dx - ex * t) ** 2 + (dz - ez * t) ** 2;
      if (d < D * D) y = max(y, lerp(B.y[k], B.y[k + 1], t) + sqrt(D * D - d));
    }
    return y;
  };
  const relax = A => { // a stiff cable leaves a bump in a wide curve
    const n = A.x.length, K = 1 / (22 * A.r), at = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1] + hypot(A.x[i] - A.x[i - 1], A.z[i] - A.z[i - 1]));
    const from = A.y.slice(), reach = sqrt(max(...from) / K);
    for (let i = 0; i < n; i++) for (const s of [1, -1]) for (let j = i + s; j >= 0 && j < n && abs(at[j] - at[i]) < reach; j += s) A.y[i] = max(A.y[i], from[j] - K * (at[j] - at[i]) ** 2);
    for (let k = 0; k < 2; k++) { const y = A.y.slice(); for (let i = 1; i < n - 1; i++) A.y[i] = max(y[i], (y[i - 1] + y[i + 1]) / 2); }
  };
  paths.forEach((A, a) => {
    A.y = A.low.slice();
    if (self) for (let k = 0; k < 4; k++) { for (let i = self; i < A.x.length; i++) A.y[i] = max(A.y[i], lift(A, i, A, i - self)); relax(A); }
    else { for (let i = 0; i < A.x.length; i++) for (let k = 0; k < a; k++) A.y[i] = max(A.y[i], lift(A, i, paths[k], paths[k].x.length - 1)); relax(A); }
  });
};
/* Drops the points of a path that lie within tol of a straight line. */
const thin = (P, tol) => {
  const keep = new Set([0, P.length - 1]), cut = (a, c) => {
    const A = P[a], d = P[c].map((x, k) => x - A[k]), q = sum(d.map(x => x * x)) || 1e-9; let far = tol, at = -1;
    for (let i = a + 1; i < c; i++) { const e = P[i].map((x, k) => x - A[k]), t = clamp(sum(e.map((x, k) => x * d[k])) / q, 0, 1), m = hypot(...e.map((x, k) => x - d[k] * t)); if (m > far) { far = m; at = i; } }
    if (at > 0) { keep.add(at); cut(a, at); cut(at, c); }
  };
  cut(0, P.length - 1); return P.filter((_, i) => keep.has(i));
};
/* n points of a honeycomb with spacing d around the origin, as [y, z]. */
const pack = (n, d) => {
  const P = []; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) P.push([j * d * sqrt(0.75), (i + (j & 1) / 2) * d]);
  P.sort((a, c) => round((hypot(...a) - hypot(...c)) * 1e5) || atan2(...a) - atan2(...c)); P.length = n;
  const c = [0, 1].map(k => sum(P.map(q => q[k])) / n); return P.map(q => [q[0] - c[0], q[1] - c[1]]);
};
/* Centers of cables with radii rs, side by side. */
const row = rs => { const W = sum(rs) * 2.06; let x = -W / 2; return rs.map(r => { x += r * 2.06; return x - r * 1.03; }); };

/* ---------- parts ---------- */
const PLUG = 2.5; // radius of a connector in cable radii
/* Builds things along +z at a point, facing direction d. */
const aim = (b, at, d, fn) => b.group(at, [0, atan2(d[0], d[2]) * 180 / PI, 0], () => b.group(null, [-atan2(d[1], hypot(d[0], d[2])) * 180 / PI, 0, 0], fn));
const finish = (b, kind, r, mat, q) => {
  const tube = (R, z0, z1, m, bev) => b.cyl(R, z1 - z0, b.seg(12, 7), { at: [0, 0, (z0 + z1) / 2], rot: [90, 0, 0], mat: m, bev: bev == null ? R * 0.12 : bev });
  if (kind === 'plug') {
    tube(r * 1.45, -r * 1.4, r * 1.6, 'plugDark'); tube(r * 2.1, r * 1.4, r * 6, 'plug'); tube(r * PLUG, r * 5.6, r * 8.6, 'plug');
    if (b.detail) for (let i = 0; i < 3; i++) tube(r * 2.24, r * (2.2 + i), r * (2.7 + i), 'plugDark', 0);
    b.decal(circle(r * 2, b.seg(12, 7)), { at: [0, 0, r * 8.6 + 0.0006], mat: 'plugDark' });
    for (let i = 0; i < 3; i++) { const a = PI * 2 * i / 3 + PI / 2; b.cyl(r * 0.32, r * 1.8, b.seg(7, 5), { at: [cos(a) * r * 1.1, sin(a) * r * 1.1, r * 9.4], rot: [90, 0, 0], mat: 'copper', bev: r * 0.06 }); }
  } else if (kind === 'cut' && b.detail) {
    ['c2', 'c5', 'c4'].forEach((m, i) => { // three cores, bent apart, with bare tips
      const a = PI * 2 * i / 3 + PI / 2, x = cos(a) * r * 0.46, y = sin(a) * r * 0.46, L = r * q.range(4, 7), ox = x * q.range(1.5, 4), oy = max(y, -r * 0.1) * q.range(1.5, 4);
      const P = [0, 0.35, 0.7, 1].map(t => [x + ox * t * t, y + oy * t * t, -r * 0.2 + L * t]), e = P[3], d = P[3].map((c, k) => c - P[2][k]), l = hypot(...d);
      b.sweep(P, r * 0.4, b.seg(6, 5), { mat: m }); b.sweep([e, e.map((c, k) => c + d[k] / l * r * 2.4)], r * 0.24, 5, { mat: 'copper' });
    });
    b.decal(circle(r * 0.9, b.seg(7, 5)), { at: [0, 0, 0.0006], mat: 'plugDark' });
  } else if (kind === 'cut') tube(r * 0.5, -r, r * 3, 'copper', 0);
  else b.decal(circle(r * 0.55, b.seg(7, 5)), { at: [0, 0, 0.0006], mat: 'copper' });
};
/* One cable. o.flat keeps what is on its ends level, o.start is the kind of its first end if that differs. */
const cable = (b, P, c, kind, q, o) => {
  P = thin(P, c.r * 0.07); const n = P.length, dir = (a, z) => { const d = P[a].map((x, k) => x - P[z][k]); if (o && o.flat) d[1] = 0; return d; };
  b.sweep(P, c.r, b.seg(7, 5), { mat: c.mat, tint: c.tint });
  aim(b, P[0], dir(0, 1), () => finish(b, o && o.start || kind, c.r, c.mat, q)); aim(b, P[n - 1], dir(n - 1, n - 2), () => finish(b, kind, c.r, c.mat, q));
};
/* Tie pulled tight round cables that cross a plane at [u, w, radius]; to() takes a point of the plane into the model. */
const tie = (b, spots, to, wide) => {
  const t = 0.0016, P = spots.flatMap(([u, w, r]) => circle(r + t, 10).map(c => [u + c[0], w + c[1]])).sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  const half = l => { const H = []; for (const p of l) { while (H.length > 1 && (H[H.length - 1][0] - H[H.length - 2][0]) * (p[1] - H[H.length - 2][1]) - (H[H.length - 1][1] - H[H.length - 2][1]) * (p[0] - H[H.length - 2][0]) <= 1e-9) H.pop(); H.push(p); } H.pop(); return H; };
  const H = half(P).concat(half(P.reverse())), path = H.map(h => to(h[0], h[1])), d = path[1].map((x, k) => x - path[0][k]), up = path[path.length >> 1].map((x, k) => path[0][k] - x);
  if (hypot(...d) > 0) b.sweep(path, t * 1.42, 4, { closed: true, wide: wide / t / 2, up, mat: 'tie' });
};
/* Bar with a constant section, given as [v, w] points, along a track. */
const rail = (b, way, outline, stops, o) => {
  const area = sum(outline.map((a, i) => { const c = outline[(i + 1) % outline.length]; return a[0] * c[1] - c[0] * a[1]; })), O = area > 0 ? outline.slice().reverse() : outline, n = O.length, m = stops.length, F = [];
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; F.push({ v: [i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j] }); }
  F.push({ v: O.map((_, j) => n - 1 - j) }, { v: O.map((_, j) => (m - 1) * n + j) });
  b.push(stops.flatMap(s => O.map(q => way.at(s, q[0], q[1]))), F, Object.assign({ smooth: 30 }, o));
};
const box4 = (v0, v1, w0, w1) => [[v0, w0], [v1, w0], [v1, w1], [v0, w1]];

/* ---------- types ---------- */
/* Evenly spaced points on a run of length L, close enough together for cables of radius r to bend. */
const steps = (b, L, r) => clamp(ceil(L / max(0.05, r * 3)), 8, [44, 80, 130][b.detail]);

const onFloor = (b, p, C) => {
  const n = C.length, r = max(...C.map(c => c.r)), free = p.ends !== 'plain', q = b.fork(1), seed = b.seed;
  // Tied cables start as a pile: rows that get one shorter as they go up. Others lie side by side.
  let base = n; if (p.ties) { base = 1; while (base * (base + 1) / 2 < n) base++; if (n > 2) base = max(base, 2); }
  const lane = []; for (let i = 0, m = base; i < n; i += m, m = max(1, m - 1)) lane.push(...row(C.slice(i, i + m).map(c => c.r)));
  const W = max(...lane) - min(...lane) + r * 2, way = track(p, W, p.loose), L = way.L;
  const rank = lane.map((_, i) => i).sort((i, j) => lane[i] - lane[j]), pitch = r * (p.ends === 'plug' ? 3.9 : 2.8), fan = min(L * 0.36, 0.22 + n * pitch * 0.55), k = r * 11;
  const knots = p.ties ? spots([[0, L]], p.gap).filter(s => !free || (s > fan && s < L - fan)) : []; if (p.ties && !knots.length) knots.push(L / 2);
  const marks = [0, ...knots, L], drift = s => p.loose * 0.22 * noise(s * 0.9, 3.7, 1.3, seed) * (free ? 1 : ease(s / 0.4) * ease((L - s) / 0.4));
  const side = (i, s) => {
    const wave = noise(s * 1.9, i * 5.31, 7.7, seed); let far = lane[i], amp = p.loose * (0.09 + r * 3);
    if (p.ties) { let j = 0; while (j < marks.length - 2 && s > marks[j + 1]) j++; const gap = marks[j + 1] - marks[j], t = clamp((s - marks[j]) / gap, 0, 1), open = free && (j === 0 || j === marks.length - 2) ? 0 : 1; amp = min(amp, gap * 0.16) * sin(PI * t) ** 2 * (open ? 1.5 : 1); }
    else if (!free) amp *= ease(s / 0.3) * ease((L - s) / 0.3);
    if (free) { const e = max(ease(1 - s / fan), ease(1 - (L - s) / fan)); far = lerp(far, (rank.indexOf(i) - (n - 1) / 2) * pitch, e); amp *= 1 - e; }
    return far + wave * amp + drift(s);
  };
  const m = steps(b, L, r), rest = p.ends === 'plug' ? PLUG : 1;
  const A = C.map((c, i) => {
    // Neighboring connectors are set back from each other, so that they fit side by side.
    const back = () => !free ? 0 : p.ends === 'plug' ? k * (rank.indexOf(i) % 2) + k * 0.7 * q.next() : (0.03 + p.loose * 0.16) * q.next(), s0 = min(back(), L * 0.3), s1 = L - min(back(), L * 0.3), o = { r: c.r, x: [], z: [], low: [], s0, s1 };
    for (let j = 0; j <= m; j++) { const s = lerp(s0, s1, j / m), P = way.at(s, side(i, s), 0); o.x.push(P[0]); o.z.push(P[2]); o.low.push(c.r * (min(s - s0, s1 - s) < k * 0.5 ? rest : 1)); }
    return o;
  });
  drape(A); A.forEach((a, i) => cable(b, a.x.map((x, j) => [x, a.y[j], a.z[j]]), C[i], p.ends, q, { flat: true }));
  if (p.ties) for (const s of knots) {
    const turn = way.deg(s) - atan2(drift(s + 0.01) - drift(s - 0.01), 0.02) * 180 / PI, mid = way.at(s, drift(s), 0), a = turn * PI / 180;
    tie(b, A.map((o, i) => { const f = clamp((s - o.s0) / (o.s1 - o.s0), 0, 1) * m, j = min(m - 1, floor(f)); return [side(i, s) - drift(s), lerp(o.y[j], o.y[j + 1], f - j), C[i].r]; }), (u, w) => [mid[0] + sin(a) * u, w, mid[2] + cos(a) * u], max(0.012, r * 0.9));
  }
};

const coil = (b, p, C) => {
  const c = C[0], r = c.r, Rc = max(p.dia / 2, r * 5), per = [16, 32, 44][b.detail], q = b.fork(1), seed = b.seed, end = PI * 2 * p.turns + 2.3, m = ceil(end / PI / 2 * per), spread = r * sqrt(p.turns) * (1 + p.loose * 1.6), tail = Rc * 0.9 + r * 10, bits = 8, a0 = 3.4;
  const slack = a => p.ties ? lerp(0.35, 1, sin(1.5 * (a - a0)) ** 2) : 1; // the ties pull the turns together
  const at = a => { const k = slack(a), R = Rc + spread * 1.5 * k * noise(a * 0.55, 1.7, 4.2, seed), o = p.loose * Rc * 0.16 * k; return [sin(a) * R + o * noise(a * 0.16, 8.1, 2.3, seed), cos(a) * R + o * noise(a * 0.16, 2.9, 6.6, seed)]; };
  const X = [], Z = [], leave = (a, s) => { const P = at(a), Q = at(a - s * 0.05), dx = P[0] - Q[0], dz = P[1] - Q[1], d = hypot(dx, dz), ux = dx / d, uz = dz / d, o = [sin(a), cos(a)]; return Array.from({ length: bits }, (_, i) => { const t = tail * (i + 1) / bits, k = 0.1 * t * t / tail; return [P[0] + ux * t + o[0] * k, P[1] + uz * t + o[1] * k]; }); };
  for (const P of [...leave(0, -1).reverse(), ...Array.from({ length: m + 1 }, (_, i) => at(end * i / m)), ...leave(end, 1)]) { X.push(P[0]); Z.push(P[1]); }
  const last = X.length - 1, A = { r, x: X, z: Z, low: X.map((_, i) => r * (p.ends === 'plug' && (i < 2 || i > last - 2) ? PLUG : 1)) };
  drape([A], max(4, round(per / 4))); cable(b, X.map((x, i) => [x, A.y[i], Z[i]]), c, p.ends, q, { flat: true });
  if (p.ties) for (let i = 0; i < 3; i++) {
    const a = PI * 2 * i / 3 + a0, hits = []; // where the turns cross the half plane at angle a
    for (let t = a % (PI * 2); t <= end; t += PI * 2) { const f = t / end * m, j = min(m - 1, floor(f)) + bits, g = f - floor(f), x = lerp(X[j], X[j + 1], g), z = lerp(Z[j], Z[j + 1], g); hits.push([x * sin(a) + z * cos(a), lerp(A.y[j], A.y[j + 1], g), r * 1.06]); }
    tie(b, hits, (u, w) => [sin(a) * u, w, cos(a) * u], max(0.018, r * 1.3));
  }
};

/* Slung along x from hook to hook; the axis of the bundle is at y = 0 on the hooks. */
const slung = (b, p, C) => {
  const n = C.length, r = max(...C.map(c => c.r)), P = pack(n, r * 2.14), B = max(...P.map(a => hypot(...a))) + r, q = b.fork(1), low = P.map((_, i) => i).sort((i, j) => P[j][0] - P[i][0]), step = p.l / p.spans, m = [7, 12, 20][b.detail];
  // The lower a cable is in the bundle, the deeper it hangs, so they never pass through each other.
  const sag = Array.from({ length: p.spans }, () => { const d = P.map(() => q.next()).sort((x, y) => x - y), o = []; low.forEach((i, k) => { o[i] = p.sag * (1 + p.loose * 0.7 * d[k]); }); return o; });
  const free = p.ends !== 'plain', wide = p.ends === 'plug' ? 2.7 : 1.7, bend = B + r * 5;
  C.forEach((c, i) => {
    const [y, z] = P[i], path = [];
    for (let k = 0; k < p.spans; k++) for (let j = k ? 1 : 0; j <= m; j++) { const t = j / m, f = 4 * t * (1 - t), g = f * f / (f + 0.1) * 1.1; path.push([-p.l / 2 + step * (k + t), y - sag[k][i] * g, z * (1 + p.loose * 1.6 * g)]); }
    if (free) for (const s of [-1, 1]) { // the end bends down behind the last hook
      const L = (0.16 + p.sag * 0.25) * q.range(0.7, 1.5) + r * 4, T = [], x0 = s * p.l / 2, a = 3 + b.detail; for (let j = 1; j <= a; j++) { const u = PI / 2 * j / a, R = bend + y; T.push([x0 + s * sin(u) * R, cos(u) * R - bend, z]); }
      for (let j = 1; j <= 4; j++) { const t = j / 4, k = lerp(1, wide, ease(t * L / (0.112 + p.sag * 0.175 + r * 4))); T.push([x0 + s * (bend + y * k), -bend - L * t, z * k]); }
      if (s < 0) path.unshift(...T.reverse()); else path.push(...T);
    }
    cable(b, path, c, p.ends, q);
  });
  if (p.hooks) for (let i = 0; i <= p.spans; i++) {
    const t = clamp(r * 0.3, 0.003, 0.008), up = B + 0.14, w = max(0.035, B * 0.9);
    b.group([-p.l / 2 + step * i, 0, 0], null, () => { b.ring(B + t * 1.1, t, b.seg(18, 10), b.detail ? 6 : 4, { rot: [0, 0, 90], mat: 'steel' }); b.cyl(t, up - B - t, b.seg(7, 5), { at: [0, (up + B + t) / 2, 0], mat: 'steel', bev: 0 }); b.cyl(t * 2, t * 2.4, 6, { at: [0, up - 0.006 - t * 1.2, 0], mat: 'bolt', bev: t * 0.2, smooth: 25 }); b.box(w * 2, 0.008, w * 1.2, { at: [0, up - 0.004, 0], mat: 'steel', bev: 0.002 }); for (const s of [1, -1]) b.stud(0.006, [s * w * 0.72, up - 0.008, 0], '-y', { mat: 'bolt' }); });
  }
};

/* Out of the ceiling at y = 0 and down. */
const hanging = (b, p, C) => {
  const n = C.length, r = max(...C.map(c => c.r)), P = pack(n, r * 2.14), B = max(...P.map(a => hypot(...a))) + r, q = b.fork(1), seed = b.seed, len = C.map((_, i) => p.l * (i ? 1 - (0.12 + p.loose * 0.5) * q.next() : 1)), least = min(...len);
  const wide = lerp(p.ends === 'plug' ? 2.7 : 1.25, 5, p.loose * 0.6), open = d => lerp(1, wide, ease((d - 0.12) / max(0.1, least - 0.12))), sway = (d, k) => p.loose * 0.35 * min(1, d / 1.5) * noise(d * 0.9, k, 2.2, seed), m = [8, 16, 28][b.detail];
  C.forEach((c, i) => { const L = len[i], path = Array.from({ length: m + 1 }, (_, j) => { const d = L * j / m, k = open(d); return [P[i][0] * k + sway(d, 1.1), -d, P[i][1] * k + sway(d, 9.6)]; }); cable(b, path, c, p.ends, q, { start: 'plain' }); });
  if (p.ties) { const d = min(0.14, least * 0.3); tie(b, P.map((a, i) => [a[0] + sway(d, 1.1), a[1] + sway(d, 9.6), C[i].r * 1.04]), (u, w) => [u, -d, w], max(0.012, r * 0.9)); }
  const R0 = B * 1.35 + 0.035, seg = b.seg(20, 10); b.cyl(R0, 0.012, seg, { at: [0, -0.006, 0], mat: 'steel', bev: 0.003 }); b.tube(B * 1.12 + 0.012, B * 1.04, 0.04, seg, { at: [0, -0.03, 0], mat: 'steel', bev: 0.003 });
  for (const a of circle(R0 - 0.012, 4, 0.5)) b.stud(0.006, [a[0], -0.012, a[1]], '-y', { mat: 'bolt' });
};

/* Side by side on a wall, built lying on the ground and stood up afterwards. */
const onWall = (b, p, C) => {
  const r = max(...C.map(c => c.r)), lane = row(C.map(c => c.r)), H = sum(C.map(c => c.r)) * 1.03, t = 0.0025, ear = 0.026, way = track(p, H * 2 + ear * 2, 0), L = way.L, at = spots([[0, L]], p.gap), marks = [0, ...at, L], q = b.fork(1), m = steps(b, L, r), give = marks.map(() => q.range(0.4, 1)), droop = min(0.7, 0.04 / H);
  C.forEach((c, i) => cable(b, Array.from({ length: m + 1 }, (_, k) => { const s = L * k / m; let j = 0; while (j < marks.length - 2 && s > marks[j + 1]) j++; const gap = marks[j + 1] - marks[j], g = p.loose * give[j] * sin(PI * (s - marks[j]) / gap) ** 2 * min(1, gap / 0.4); return way.at(s, lane[i] + (lane[i] + H) * g * droop + g * r, c.r); }), c, 'plain', q));
  for (const s of at) b.group(way.at(s, 0, 0), [0, way.deg(s), 0], () => {
    const w = max(0.016, r * 1.2), h = r * 2 + t, O = { mat: 'steel', bev: 0.0006 };
    b.box(w, t, H * 2 + t * 2, Object.assign({}, O, { at: [0, h - t / 2 + 0.0004, 0] })); for (const e of [1, -1]) { b.box(w, h, t, Object.assign({}, O, { at: [0, h / 2, e * (H + t / 2)] })); b.box(w, t, ear, Object.assign({}, O, { at: [0, t / 2, e * (H + ear / 2)] })); b.stud(0.0055, [0, t, e * (H + ear * 0.58)], 'y', { mat: 'bolt' }); }
  });
};

const inTray = (b, p, C) => {
  const r = max(...C.map(c => c.r)), W = p.tw, E = W / 2, H = 0.085, q = b.fork(1), seed = b.seed, way = track(p, W + 0.04, 0), L = way.L, stops = way.stops([4, 7, 12][b.detail]), wire = p.tray === 'mesh', solid = p.tray === 'solid', w0 = wire ? 0.008 : solid ? 0.003 : 0.022;
  const O = { mat: 'tray' };
  if (wire) {
    const g = 0.004, lines = max(3, round(W / 0.05)), many = round(L / [0.2, 0.1, 0.1][b.detail]);
    const along = (v, w) => b.sweep(thin(stops.map(s => way.at(s, v, w)), 1e-4), g / 1.6, 5, O);
    for (let i = 0; i <= lines; i++) along(-E + W * i / lines, g * 1.4); for (const e of [1, -1]) for (const w of [H * 0.55, H]) along(e * (E + g), w);
    for (let i = 0; i < many; i++) { const s = L * (i + 0.5) / many; b.sweep([[E, H], [E, g / 2], [-E, g / 2], [-E, H]].map(a => way.at(s, a[0], a[1])), g / 1.6, 5, Object.assign({ smooth: 40 }, O)); }
  } else {
    const t = 0.003, f = 0.02; for (const e of [1, -1]) rail(b, way, [[0, 0], [f, 0], [f, t], [t, t], [t, H - t], [f, H - t], [f, H], [0, H]].map(a => [e * (E + a[0]), a[1]]), stops, O);
    if (solid) { rail(b, way, box4(-E - 0.0005, E + 0.0005, 0, t), stops, O); if (b.detail) { const many = round(L / 0.12), cols = max(2, round(W / 0.1)); for (let i = 0; i < many; i++) for (let j = 0; j < cols; j++) { const s = L * (i + 0.5) / many, v = W * ((j + 0.5) / cols - 0.5); b.group(way.at(s, v, 0), [0, way.deg(s), 0], () => { for (const u of [1, -1]) b.decal([[-0.025, -0.005], [0.025, -0.005], [0.025, 0.005], [-0.025, 0.005]], { at: [0, u > 0 ? t + 0.0006 : -0.0006, 0], rot: [-90 * u, 0, 0], mat: 'slot' }); }); } } }
    else { const many = max(1, round(L / 0.25)); for (let i = 0; i < many; i++) { const s = L * (i + 0.5) / many; b.group(way.at(s, 0, w0 - 0.009), [0, way.deg(s), 0], () => b.box(0.03, 0.018, W + 0.002, { mat: 'tray', bev: 0.002 })); } }
  }
  // cables, in as many layers as it takes
  const room = W - r * 2 - 0.008, cap = max(1, floor(room / (r * 2.1)) + 1), m = steps(b, L, r), n = C.length, edge = room / 2;
  const A = C.map((c, i) => {
    const layer = floor(i / cap), all = min(cap, n - layer * cap), base = all < 2 ? 0 : lerp(-1, 1, (i % cap) / (all - 1)) * min(edge, (all - 1) * r * 1.6) + (layer & 1 ? r : 0), a = { r: c.r, x: [], z: [], low: [] };
    for (let j = 0; j <= m; j++) { const s = L * j / m, e = ease(s / 0.35) * ease((L - s) / 0.35), P = way.at(s, clamp(base + e * p.loose * W * 0.55 * noise(s * 1.3, i * 5.31, 7.7, seed), -edge, edge), 0); a.x.push(P[0]); a.z.push(P[2]); a.low.push(w0 + c.r); }
    return a;
  });
  drape(A); A.forEach((a, i) => cable(b, a.x.map((x, j) => [x, a.y[j], a.z[j]]), C[i], 'plain', q, { flat: true }));
  if (p.mount !== 'none') for (const s of spots(way.legs, p.gap)) b.group(way.at(s, 0, 0), [0, way.deg(s), 0], () => {
    const z = E + 0.055, M = { mat: 'steel', bev: 0.003 };
    if (p.mount === 'hang') {
      b.box(0.035, 0.03, z * 2 + 0.05, Object.assign({ at: [0, -0.015, 0] }, M));
      for (const e of [1, -1]) { const top = H + p.rod; b.cyl(0.006, top + 0.055, b.seg(7, 5), { at: [0, (top - 0.055) / 2, e * z], mat: 'bolt', bev: 0 }); for (const y of [0.005, -0.035, top - 0.013]) b.cyl(0.012, 0.01, 6, { at: [0, y, e * z], mat: 'bolt', bev: 0.001, smooth: 25 }); b.box(0.07, 0.008, 0.07, Object.assign({}, M, { at: [0, top - 0.004, e * z], bev: 0.002 })); }
    } else { // arm on a plate; the wall is on the outer side of a turn
      const D = W + 0.09, h = clamp(W * 0.3, 0.07, 0.2), y = z => -h + (h - 0.03) * z;
      b.extrude([[0, -h], [D, -0.03], [D, 0], [0, 0]], 0.03, { at: [0, 0, -E - 0.06], rot: [0, -90, 0], mat: 'steel', bev: 0.003 });
      b.box(0.07, h + 0.1, 0.008, Object.assign({}, M, { at: [0, -h / 2 + 0.01, -E - 0.06], bev: 0.002 })); for (const e of [0.045, -h - 0.025]) b.stud(0.008, [0, e, -E - 0.056], 'z', { mat: 'bolt' });
    }
  });
};

const MAKE = { floor: onFloor, coil, slung, down: hanging, wall: onWall, tray: inTray };
prop({
  id: 'cables', name: 'Cables', cat: 'Industrial', style: { wonk: 0, wear: 0, grad: 0.25, edge: 0.3, tint: 0.4 },
  params: [
    S('type', 'Type', { floor: 'On the floor', coil: 'Coil', slung: 'Hanging across', down: 'Hanging down', wall: 'Along a wall', tray: 'Cable tray' }, 'floor'),
    when(S('plan', 'Layout', { straight: 'Straight', turn: '90° turn' }, 'straight'), is('floor', 'wall', 'tray')),
    when(R('l', 'Length', 0.5, 10, 0.1, 1.2, 'm'), p => p.type !== 'coil'), when(R('n', 'Cables', 1, 24, 1, 5), p => p.type !== 'coil'),
    when(R('dia', 'Coil diameter', 0.2, 1.6, 0.05, 0.55, 'm'), is('coil')), when(R('turns', 'Turns', 1, 20, 1, 8), is('coil')),
    R('r', 'Cable radius', 0.004, 0.05, 0.001, 0.016, 'm'), when(R('mix', 'Mixed thickness', 0, 1, 0.05, 0.4), p => p.type !== 'coil' && p.n > 1), when(R('tones', 'Cable colors', 1, 5, 1, 5), p => p.type !== 'coil' && p.n > 1),
    R('loose', 'Looseness', 0, 1, 0.05, 0.5), when(R('sag', 'Sag', 0, 2, 0.05, 0.35, 'm'), is('slung')), when(R('spans', 'Spans', 1, 6, 1, 2), is('slung')), when(T('hooks', 'Ceiling hooks', true), is('slung')),
    when(S('ends', 'Ends', { cut: 'Bare wires', plug: 'Connectors', plain: 'Flat, copies join up' }, 'cut'), p => p.type !== 'wall' && p.type !== 'tray'),
    when(S('tray', 'Tray', { ladder: 'Ladder', mesh: 'Wire basket', solid: 'Slotted sheet' }, 'ladder'), is('tray')), when(R('tw', 'Tray width', 0.1, 1, 0.05, 0.35, 'm'), is('tray')),
    when(S('mount', 'Mounting', { hang: 'Ceiling hangers', wall: 'Wall brackets', none: 'None' }, 'hang'), is('tray')), when(R('rod', 'Hanger length', 0.1, 2, 0.05, 0.4, 'm'), p => p.type === 'tray' && p.mount === 'hang'),
    when(T('ties', 'Cable ties', true), is('floor', 'coil', 'down')), when(R('gap', 'Fixing spacing', 0.2, 3, 0.05, 0.4, 'm'), p => p.type === 'wall' || p.type === 'tray' && p.mount !== 'none' || p.type === 'floor' && p.ties)
  ],
  looks: { type: { coil: { params: { r: 0.012, ends: 'plug' } }, slung: { params: { l: 3, n: 6, r: 0.014 } }, down: { params: { l: 1.4, n: 7, r: 0.01 } }, wall: { params: { l: 1.6, n: 4, r: 0.012, loose: 0.3, gap: 0.5 } }, tray: { params: { l: 2.4, n: 9, r: 0.014, gap: 1.2 } } } },
  colors: {
    c1: ['Cable 1', '#30353a', 0.6], c2: ['Cable 2', '#cf3a2c', 0.55], c3: ['Cable 3', '#e8ac2c', 0.55], c4: ['Cable 4', '#2f74b8', 0.55], c5: ['Cable 5', '#8fa0a6', 0.6], copper: ['Copper', '#d98a4e', 0.35, 0.8],
    plug: ['Connectors', '#2f74b8', 0.5], plugDark: ['Connector grips', '#23282c', 0.7], tie: ['Cable ties', '#eceae0', 0.6], steel: ['Clamps and hangers', '#8a979e', 0.4, 0.7], tray: ['Tray', '#b3bfc5', 0.4, 0.7], slot: ['Tray slots', '#2a3034', 0.9], bolt: ['Bolts', '#5e686e', 0.4, 0.8]
  },
  make(b, p) {
    const q = b.fork(0), one = p.type === 'coil', used = one ? ['c1'] : TONES.filter(t => +t[1] <= p.tones);
    const C = Array.from({ length: one ? 1 : p.n }, (_, i) => ({ mat: used[i % used.length], tint: q.sym(0.8), r: p.r * (one || p.n < 2 ? 1 : lerp(1, q.range(0.5, 1.5), p.mix)) }));
    if (p.type === 'wall') b.group(null, [90, 0, 0], () => onWall(b, p, C)); else MAKE[p.type](b, p, C);
    PS.drop(b);
  }
});
})();
