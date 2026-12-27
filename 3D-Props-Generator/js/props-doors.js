/* Doors: steel, wooden, vented, barred, glass, French, fire exit, cabinet and screen doors.
 *
 * Every door is a frame with one or two hinged leaves. A leaf is a slab with real openings, each closed by glass, slats,
 * bars, blinds, wire or a panel. Leaves are built in their own space: x runs from the hinge edge to the free edge, y is up,
 * and +z is the side they swing to. A right-hand leaf is the same thing mirrored in x, a door that opens away from the
 * viewer is mirrored in z. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, quad } = PS;
const { min, max, sin, cos, PI, round, abs, hypot, sqrt } = Math;
const THICK = 0.045, GAP = 0.004, FOOT = 0.012, PIN = 0.007; // leaf thickness, gap round a leaf, gap below it, hinge pin in front of its face
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- surfaces ---------- */

/* Brightness of a point on a leaf of W x H: dirt that gathers at the foot, the edges and in streaks. a is the amount, 0..1. */
const grime = (seed, W, H, a, wood) => (x, y, z) => {
  const f = PS.nature.fbm, n = f(x * 2.6, y * 1.7, z * 9, seed), run = f(x * 11, y * 0.8, z * 9 + 4, seed + 5), foot = 1 - step(0, 0.55, y + n * 0.14), e = min(x, W - x, H - y), rim = 1 - step(0, 0.1, e);
  const d = clamp(a * (step(-0.1, 0.55, n) * 0.4 + foot * (0.62 + n * 0.5) + rim * 0.3 + max(0, run) * 0.45), 0, 0.85), k = wood ? 1 + 0.13 * f(x * 26, y * 0.7, z * 7, seed + 9) : 1;
  return [k * (1 - d * 0.72), k * (1 - d * 0.78), k * (1 - d * 0.87)];
};
const cuts = (len, at, size) => { // grid lines from 0 to len through every value in `at`, no further apart than size
  const P = [...new Set([0, len, ...at].map(v => round(v * 1e5) / 1e5))].sort((a, b) => a - b), o = [];
  for (let i = 0; i < P.length - 1; i++) { const n = max(1, Math.ceil((P[i + 1] - P[i]) / size - 0.01)); for (let j = 0; j < n; j++) o.push(lerp(P[i], P[i + 1], j / n)); }
  o.push(P[P.length - 1]); return o;
};
/* Leaf of W x H with rectangular holes [x0, y0, x1, y1]. Its surface is a grid, which carries the shading. */
const slab = (b, W, H, t, holes, o) => {
  const c = [9, 0.13, 0.075][b.detail], X = cuts(W, holes.flatMap(h => [h[0], h[2]]), o.wood && b.detail ? c * 0.45 : c), Y = cuts(H, holes.flatMap(h => [h[1], h[3]]).concat(b.detail ? [] : [H * 0.2]), o.wood ? c * 1.8 : c);
  const v = max(0.0004, b.bev(0.0025)), V = [], F = [], K = [], key = new Map(), nx = X.length - 1, ny = Y.length - 1;
  const full = (i, j) => { if (i < 0 || j < 0 || i >= nx || j >= ny) return -1; const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; return holes.some(h => x > h[0] && x < h[2] && y > h[1] && y < h[3]) ? 0 : 1; };
  // s: 1 front face, -1 back face, 2 and -2 the outer edge just behind them
  const put = (i, j, s) => { const id = (s + 2) * 1e6 + i * 1e3 + j; if (key.has(id)) return key.get(id); const on = abs(s) === 1, e = on ? v : 0, x = i === 0 ? e : i === nx ? W - e : X[i], y = j === 0 ? e : j === ny ? H - e : Y[j], z = Math.sign(s) * (on ? t / 2 : t / 2 - v); key.set(id, V.length); V.push([x, y, z]); K.push(o.shade(x, y, z)); return V.length - 1; };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    if (full(i, j) !== 1) continue; const C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    F.push({ v: C.map(q => put(...q, 1)) }, { v: C.map(q => put(...q, -1)).reverse() });
    [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([di, dj], k) => {
      const n = full(i + di, j + dj), a = C[k], c2 = C[(k + 1) % 4]; if (n === 1) return;
      if (n === 0) { F.push({ v: [put(...a, -1), put(...c2, -1), put(...c2, 1), put(...a, 1)] }); return; }
      F.push({ v: [put(...a, 2), put(...c2, 2), put(...c2, 1), put(...a, 1)], e: 1 }, { v: [put(...a, -2), put(...c2, -2), put(...c2, 2), put(...a, 2)] }, { v: [put(...a, -1), put(...c2, -1), put(...c2, -2), put(...a, -2)], e: 1 });
    });
  }
  return b.push(V, F, { mat: 'door', smooth: 28, shade: K });
};
/* Mitred border round a w x h rectangle. prof: [offset outwards, z] from the inside to the outside. */
const border = (b, w, h, prof, o) => {
  const V = [], F = []; for (const [e, z] of prof) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) V.push([x * (w / 2 + e), y * (h / 2 + e), z]);
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; F.push({ v: [i * 4 + 4 + j, i * 4 + 4 + k, i * 4 + k, i * 4 + j] }); }
  if (o.fill) F.push({ v: [0, 1, 2, 3], s: o.fill });
  return b.push(V, F, Object.assign({ smooth: 25 }, o));
};
/* Both faces of a leaf: fn draws the +z one, and again mirrored. */
const both = (b, fn) => { for (const s of [1, -1]) b.group([0, 0, 0], null, () => fn(s), [1, 1, s]); };

/* ---------- what fills an opening ---------- */

const pane = (b, p, w, h, q) => { // +z face of the glass
  const z = 0.003;
  if (p.glass === 'none') return;
  if (p.glass === 'broken') {
    const cx = q.sym(w * 0.12), cy = q.sym(h * 0.14), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(c => (Math.atan2(c[1] * h / 2 - cy, c[0] * w / 2 - cx) + PI * 2) % (PI * 2)), m = [8, 14, 20][b.detail];
    const A = Array.from({ length: m }, (_, i) => PI * 2 * (i + 0.5) / m).filter(a => !C.some(c => abs(c - a) < 0.07)).concat(C).sort((i, j) => i - j), V = [], F = [], n = A.length;
    for (const a of A) { const e = cos(a), s = sin(a), L = min(abs(e) < 1e-6 ? 1e9 : ((e > 0 ? w / 2 : -w / 2) - cx) / e, abs(s) < 1e-6 ? 1e9 : ((s > 0 ? h / 2 : -h / 2) - cy) / s), u = L * q.range(0.35, 0.93); V.push([cx + e * L, cy + s * L, z], [cx + e * u, cy + s * u, z]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push({ v: [i * 2, j * 2, j * 2 + 1, i * 2 + 1] }); } b.push(V, F, { over: true, mat: 'glass', smooth: 5 }); return;
  }
  const nx = b.detail ? max(2, round(w / 0.12)) : 1, ny = b.detail ? max(3, round(h / 0.14)) : 1, V = [], F = [], K = [], sd = b.seed + round(h * 90);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const x = w * (i / nx - 0.5), y = h * (j / ny - 0.5), e = min(w / 2 - abs(x), h / 2 - abs(y)), n = PS.nature.fbm(x * 4, y * 3, 0, sd); V.push([x, y, z]); const k = lerp(0.86, 1.06, j / ny) + p.age * ((1 - step(0, 0.1, e)) * 0.16 + n * 0.2); K.push([k, k, k * (1 - p.age * 0.05)]); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j; F.push({ v: [a, a + ny + 1, a + ny + 2, a + 1] }); }
  b.push(V, F, { over: true, mat: 'glass', shade: K });
  const L = h * 0.5; for (const [u, s] of [[-0.18, 0.12], [0.02, 0.05]]) { const x = w * u - L / 2, P = PS.clipRect([[x, -h / 2], [x + w * s, -h / 2], [x + w * s + L * 1.3, h / 2 + L * 0.1], [x + L * 1.3, h / 2 + L * 0.1]], w * 0.97, h * 0.97); if (P) b.decal(P, { at: [0, 0, z + 0.0006], mat: 'shine' }); }
  if (p.glass === 'wired') wires(b, w, h, 0.026, 0.0011, 45, z + 0.0012);
};
/* Thin crossed wires on z, turned by deg. */
const wires = (b, w, h, gap, t, deg, z, mat) => {
  const g = max(gap * [2.4, 1, 0.8][b.detail], hypot(w, h) / 90), a = deg * PI / 180, L = hypot(w, h);
  for (const r of [a, a + PI / 2]) { const c = cos(r), s = sin(r), n = Math.ceil(L / 2 / g); for (let i = -n; i <= n; i++) { const d = i * g, P = PS.clipRect([[-L, d - t], [L, d - t], [L, d + t], [-L, d + t]].map(q => [q[0] * c - q[1] * s, q[0] * s + q[1] * c]), w, h); if (P) b.decal(P, { at: [0, 0, z], mat: mat || 'metal' }); } }
};
const slats = (b, w, h, gap, mat, deg, t) => {
  const n = max(2, round(h / gap)), g = h / n, a = min(deg * PI / 180, Math.atan(THICK * 0.8 / g)), L = g / cos(a) * 1.12;
  for (let i = 0; i < n; i++) b.box(w, L, t, { at: [0, h * ((i + 0.5) / n - 0.5), 0], rot: [-a * 180 / PI, 0, 0], mat, bev: 0, tint: ((i * 7) % 5 - 2) * 0.12 });
};
const crossBars = (b, w, h, nx, ny, t, d, mat) => { for (let i = 1; i < nx; i++) b.box(t, h, d, { at: [w * (i / nx - 0.5), 0, 0], mat, bev: min(t, d) * 0.15 }); for (let i = 1; i < ny; i++) b.box(w, t, d * 0.94, { at: [0, h * (i / ny - 0.5), 0], mat, bev: min(t, d) * 0.15 }); };
/* o: { r: [x0, y0, x1, y1], f: kind, trim: false for none, nx, ny } */
const opening = (b, p, o, shade) => {
  const [x0, y0, x1, y1] = o.r, w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, z = THICK / 2, q = b.fork(), g = [2.2, 1, 0.8][b.detail], sh = { shade: v => shade(v[0] + cx, v[1] + cy, v[2]) };
  b.group([cx, cy, 0], null, () => {
    const lip = o.f === 'panel' || o.f === 'fold';
    if (lip) both(b, () => {
      if (o.f === 'panel') { const m = min(0.045, w * 0.18, h * 0.18); border(b, w, h, [[-m - 0.012, z * 0.72], [-m, z * 0.7], [-0.012, z * 0.2], [0, z * 0.2]], Object.assign({ mat: 'panel', fill: 'panel' }, sh)); }
      else { // sheet creased from corner to corner to stiffen it; each facet has its own brightness
        const c = min(w, h) * 0.5, P = w > h ? [[-w / 2 + c, 0], [w / 2 - c, 0]] : [[0, -h / 2 + c], [0, h / 2 - c]], Q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], P[0], P[1]], V = [], F = [], K = [];
        for (const [f, m] of w > h ? [[[0, 1, 5, 4], 0.8], [[1, 2, 5], 0.93], [[2, 3, 4, 5], 1.08], [[3, 0, 4], 1]] : [[[0, 1, 4], 0.8], [[1, 2, 5, 4], 0.93], [[2, 3, 5], 1.08], [[3, 0, 4, 5], 1]]) F.push({ v: f.map(e => { const [x, y] = Q[e]; V.push([x, y, z * (e < 4 ? 0.16 : 0.85)]); K.push(shade(x + cx, y + cy, 0).map(u => u * m)); return V.length - 1; }) });
        b.push(V, F, { mat: 'panel', smooth: 5, shade: K });
      }
    });
    if (o.f === 'glass' || o.f === 'grid' || o.f === 'muntin') { both(b, () => pane(b, p, w, h, b.fork(900 + o.i))); }
    if (o.f === 'louver') slats(b, w, h, 0.036 * g, 'panel', 42, 0.0035);
    if (o.f === 'jalousie') { slats(b, w, h, 0.1, 'glass', 24, 0.006); for (const s of [1, -1]) b.box(0.012, h, THICK * 0.7, { at: [s * (w / 2 - 0.006), 0, 0], mat: 'metal', bev: 0.002 }); }
    if (o.f === 'blind' || o.f === 'muntinblind') { const n = round(h / (0.021 * g)); for (let i = 0; i < n; i++) b.box(w - 0.004, 0.0195 * g, 0.0014, { at: [0, h * ((i + 0.5) / n - 0.5), 0], rot: [-38 + q.sym(5) * p.age, 0, q.sym(0.35) * p.age], mat: 'blind', bev: 0 }); for (const s of [-0.3, 0.3]) for (const e of [1, -1]) b.box(0.002, h, 0.001, { at: [s * w, 0, e * 0.0105], mat: 'blind', bev: 0 }); }
    if (o.f === 'grid') crossBars(b, w, h, max(2, round(w / o.g)), max(2, round(h / o.g)), 0.0085, THICK * 0.86, 'bars');
    if (o.f === 'muntin' || o.f === 'muntinblind') crossBars(b, w, h, p.cols, p.rows, 0.018, THICK * 0.8, 'door');
    if (o.f === 'screen') both(b, () => wires(b, w, h, o.g || 0.022, 0.0012, o.deg || 0, 0.0012));
    if (o.trim !== false) { const m = o.m || 0.024, u = 0.009; both(b, () => border(b, w, h, [[-0.007, lip ? z * 0.1 : -0.001], [-0.007, z + u * 0.5], [-0.002, z + u], [m * 0.65, z + u], [m, z + u * 0.35], [m, z - 0.001]], Object.assign({ mat: 'trim' }, sh))); }
  });
};
/* Diamond window let into both faces. */
const diamond = (b, p, x, y, s) => both(b, k => b.group([x, y, THICK / 2], null, () => {
  const d = r => [[r, 0], [0, r], [-r, 0], [0, -r]];
  if (p.glass === 'none' || p.glass === 'broken') b.decal(d(s), { at: [0, 0, 0.0008], mat: 'worn', shade: () => 0.12 });
  if (p.glass === 'broken') for (const [a, u] of [[0, 0.42], [90, 0.25], [180, 0.5], [270, 0.34]]) b.group([0, 0, 0], [0, 0, a], () => b.decal([[s, 0], [s * 0.4, s * 0.6], [s * 0.36, s * 0.24], [s * u, s * 0.05], [s * 0.6, -s * 0.12], [s * 0.42, -s * 0.58]], { at: [0, 0, 0.0016], mat: 'glass' }));
  if (p.glass === 'clean' || p.glass === 'wired') { b.push([...d(s).map(v => [...v, 0.0012])], [{ v: [0, 1, 2, 3] }], { over: true, mat: 'glass', shade: v => 0.96 + v[1] / s * 0.1 }); b.decal([[-s * 0.5, -s * 0.3], [-s * 0.3, -s * 0.5], [s * 0.3, s * 0.5], [s * 0.1, s * 0.7]], { at: [0, 0, 0.0018], mat: 'shine' }); if (p.glass === 'wired') b.group([0, 0, 0], [0, 0, 45], () => wires(b, s * 1.41, s * 1.41, 0.026, 0.0011, 0, 0.0026)); }
  b.group([0, 0, 0], [0, 0, 45], () => border(b, s * 1.414, s * 1.414, [[-0.006, 0], [-0.006, 0.006], [-0.002, 0.01], [0.016, 0.01], [0.024, 0.004], [0.024, -0.001]], { mat: 'trim' }));
}));

/* ---------- wear ---------- */

/* Flaked paint, rust and scratches on the +z face, kept off openings and plates. busy: rectangles to stay clear of. */
const flakes = (b, p, W, H, busy, hx, hy, q) => {
  b.canChip = true; const n = round(p.age ** 1.5 * [6, 26, 46][b.detail]); let count = 0;
  const patch = (x, y, rx, ry, m, k) => {
    const P = []; let lo = 9, hi = -9, l2 = 9, h2 = -9, u = q.range(0.7, 1);
    for (let j = 0; j < m; j++) { const a = PI * 2 * (j + q.sym(0.3)) / m; u = lerp(u, q.range(0.35, 1.25), 0.75); const X = x + cos(a) * rx * u, Y = y + sin(a) * ry * u; P.push([X, Y]); lo = min(lo, X); hi = max(hi, X); l2 = min(l2, Y); h2 = max(h2, Y); }
    if (!b.chips || busy.some(c => hi > c[0] && lo < c[2] && h2 > c[1] && l2 < c[3])) return;
    const C = PS.clipRect(P.map(v => [v[0] - W / 2, v[1] - H / 2]), W - 0.005, H - 0.005); if (C) b.decal(C, { at: [W / 2, H / 2, THICK / 2 + 0.0005 + ++count * 0.000008], mat: 'worn', shade: () => k });
  };
  for (let i = 0; i < n; i++) {
    const u = q.next(), r = lerp(0.004, 0.022, q.next() ** 2); let x, y, tall = q.range(0.8, 1.6);
    if (u < 0.3) { x = q.range(0, W); y = q.next() ** 2 * 0.07; tall = q.range(0.35, 0.8); } // along the foot
    else if (u < 0.6) { x = q.chance(0.5) ? q.next() * 0.006 : W - q.next() * 0.006; y = q.next() ** 1.4 * H; tall = q.range(2, 5.5); } // up the edges
    else if (u < 0.75) { x = hx + q.sym(0.07); y = hy + q.sym(0.14); } else { x = q.range(0, W); y = q.next() ** 1.3 * H; }
    patch(x, y, r, r * tall, [6, 9, 13][b.detail], q.range(0.7, 1.1));
    if (b.detail) for (let j = q.int(1, 2 + b.detail); j > 0; j--) { const e = r * q.range(0.12, 0.35); patch(x + q.sym(r * 2.4), y + q.sym(r * tall * 1.9), e, e * q.range(0.8, 1.8), 5, q.range(0.7, 1.1)); }
    if (b.detail && q.chance(0.35)) { const l = q.range(0.04, 0.16), a = q.range(-0.9, 0.9), sx = q.range(0.08, W - 0.08), sy = q.range(0.1, H * 0.7), g = 0.0008, c = cos(a) * l, e = sin(a) * l, X = [sx, sx + c], Y = [sy, sy + e]; if (b.chips && max(...X) < W - 0.01 && min(...Y) > 0.02 && !busy.some(o => max(...X) > o[0] && min(...X) < o[2] && max(...Y) > o[1] && min(...Y) < o[3])) b.decal([[sx, sy], [sx + c * 0.5 + sin(a) * g, sy + e * 0.5 - cos(a) * g], [sx + c, sy + e], [sx + c * 0.5 - sin(a) * g, sy + e * 0.5 + cos(a) * g]], { at: [0, 0, THICK / 2 + 0.0004], mat: 'worn', shade: () => 0.9 }); } // scratch
  }
};

/* ---------- hardware, drawn on a face at z = 0 with the free edge on +x ---------- */

const rose = (b, r, y) => b.cyl(r, 0.009, b.seg(16, 9), { at: [0, y || 0, 0.0045], rot: [90, 0, 0], mat: 'metal', bev: 0.002 });
const keyhole = (b, y) => { b.cyl(0.0165, 0.016, b.seg(14, 8), { at: [0, y, 0.008], rot: [90, 0, 0], mat: 'metal', bev: 0.003 }); quad(b, 0.003, 0.014, { at: [0, y, 0.0167], mat: 'worn', shade: () => 0.3 }); };
const HANDLE = {
  lever(b) { rose(b, 0.027); b.cyl(0.0095, 0.045, b.seg(10, 6), { at: [0, 0, 0.026], rot: [90, 0, 0], mat: 'metal', bev: 0 }); const n = 3 + b.detail * 2; b.sweep([[0.006, 0, 0.052], [-0.012, 0, 0.054], ...Array.from({ length: n }, (_, i) => { const u = (i + 1) / n; return [-0.012 - u * 0.105, -0.004 * sin(u * PI), 0.054 - 0.014 * u * u]; })], u => 0.0098 - 0.0024 * u, b.seg(9, 6), { mat: 'metal', wide: 0.72 }); },
  knob(b) { rose(b, 0.03); b.lathe([[0.012, 0.004], [0.0105, 0.026], [0.016, 0.034], [0.0265, 0.042], [0.029, 0.053], [0.025, 0.063], [0.014, 0.068], [0, 0.069]], b.seg(18, 10), { rot: [90, 0, 0], mat: 'metal', smooth: 60, caps: false }); },
  pull(b) { const h = 0.15, z = 0.055, n = 1 + b.detail * 2, P = [[0, -h, 0]]; for (const s of [-1, 1]) for (let i = 0; i <= n; i++) { const a = PI / 2 * (s < 0 ? i / n : 1 - i / n); P.push([0, s * (h - 0.03 + 0.03 * cos(a)), z - 0.03 + 0.03 * sin(a)]); } P.push([0, h, 0]); b.sweep(P, 0.0105, b.seg(10, 6), { mat: 'metal', up: [1, 0, 0] }); for (const s of [1, -1]) rose(b, 0.019, s * h); },
  plate(b) { b.box(0.085, 0.34, 0.003, { at: [0, 0.05, 0.0015], mat: 'metal', bev: 0.001, back: false }); for (const x of [1, -1]) for (const y of [1, -1]) b.stud(0.0042, [x * 0.034, 0.05 + y * 0.158, 0.003], 'z', { mat: 'metal' }); },
  latch(b, p) { // swing handle of a control cabinet, with a hasp for a padlock
    b.box(0.044, 0.2, 0.012, { at: [0, 0, 0.006], mat: 'metal', bev: 0.003, back: false }); b.cyl(0.015, 0.03, b.seg(12, 8), { at: [0, 0.062, 0.022], rot: [90, 0, 0], mat: 'metal', bev: 0.003 }); b.box(0.022, 0.15, 0.014, { at: [0, -0.002, 0.037], rot: [-3, 0, 0], top: [1.25, 1], mat: 'metal', bev: 0.004 });
    for (const y of [1, -1]) b.stud(0.005, [0, y * 0.09, 0.012], 'z', { mat: 'metal' });
    if (p.lock) b.group([0, -0.1, 0.02], [0, 0, 6], () => { b.box(0.02, 0.012, 0.03, { at: [0, 0.008, -0.006], mat: 'metal', bev: 0.002 }); b.sweep([[-0.013, -0.035, 0], [-0.013, -0.006, 0], [-0.008, 0.006, 0], [0.008, 0.006, 0], [0.013, -0.006, 0], [0.013, -0.035, 0]], 0.0035, b.seg(7, 5), { mat: 'metal', up: [0, 0, 1] }); b.box(0.042, 0.038, 0.018, { at: [0, -0.052, 0], mat: 'sign', bev: 0.004 }); });
  }
};
/* Panic bar from x0 to x1. */
const panicBar = (b, x0, x1) => {
  const L = x1 - x0, c = (x0 + x1) / 2; b.box(L, 0.052, 0.022, { at: [c, 0, 0.011], mat: 'metal', bev: 0.004, back: false });
  b.box(L * 0.66, 0.036, 0.03, { at: [c - L * 0.03, 0.002, 0.036], mat: 'metal', bev: 0.007 }); for (const [x, w] of [[x0 + 0.035, 0.07], [x1 - 0.045, 0.09]]) b.box(w, 0.066, 0.05, { at: [x, 0, 0.025], mat: 'metal', bev: 0.007, back: false });
  quad(b, 0.05, 0.007, { at: [c - L * 0.03, 0.002, 0.0516], mat: 'sign' });
};
const signPlate = (b, kind, s) => { // about s wide
  const red = kind === 'bolt', w = s, h = s * 0.72; b.box(w, h, 0.002, { at: [0, 0, 0.001], mat: 'sign', bev: 0, back: false }); const t = s * 0.022, z = 0.0028; for (const e of [1, -1]) { quad(b, w * 0.94, t, { at: [0, e * h * 0.45, z], mat: 'ink' }); quad(b, t, h * 0.9, { at: [e * w * 0.46, 0, z], mat: 'ink' }); }
  PS.mark(b, kind, h * 0.58, { at: [-w * 0.24, 0, z], mat: 'ink' }); if (b.detail) for (let i = 0; i < 4; i++) quad(b, w * (red ? [0.34, 0.4, 0.28, 0.36] : [0.4, 0.32, 0.38, 0.26])[i], h * (i ? 0.055 : 0.12), { at: [w * 0.17, h * [0.24, 0.05, -0.1, -0.25][i], z], mat: 'ink' });
};

/* ---------- the whole door ---------- */

/* plan(W, H, p) returns { holes: openings, dia: [x, y, size], ribs, sign: [x, y, width], heavy: outside hinges }.
 * o: wood, stile (width of the border the handle sits on), salt (a number per prop, so that props do not share their chips) */
const door = (b, p, plan, o) => {
  const W = p.w, H = p.h, t = THICK, foot = p.frame ? FOOT : 0, twin = p.leaves === 'double', out = p.swing === 'back' ? -1 : 1, OW = twin ? W * 2 + GAP * 3 : W + GAP * 2, OH = foot + H + GAP, zp = t / 2 + PIN, wood = !!o.wood, ribbed = !!plan(W, H, p).ribs, hy = ribbed ? H * 0.435 : min(1.02, H * 0.49), hx = W - (ribbed ? 0.092 : (o.stile || 0.115) * 0.52);
  const fw = p.fw, fd = 0.12;
  if (p.frame) b.group([0, 0, 0], null, () => {
    const c = max(0.0006, b.bev(0.003)), zf = t / 2, zs = -t / 2 - 0.0015, zb = zf - fd, face = wood && fw > 0.045 ? [[fw * 0.42, zf], [fw * 0.5, zf + 0.007], [fw - 0.006, zf + 0.007]] : [[fw - c, zf]];
    const P = [[c, zf], ...face, [fw, zf + (face.length > 1 ? 0.001 : -c)], [fw, zb], [-0.014, zb], [-0.014, zs], [0, zs], [0, zf - c]], up = b.detail ? [0, 0.16, 0.5, 1.1] : [0, 0.3], X = OW / 2, V = [], F = [], K = [], n = P.length, sh = grime(b.seed + 77, 9, 9, p.age, wood);
    const path = up.map(y => [-1, y]).concat([[-1, null], [1, null]], up.slice().reverse().map(y => [1, y])); for (const [s, y] of path) for (const [e, z] of P) { const v = [s * (X + e), y == null ? OH + e : y, z]; V.push(v); K.push(sh(v[0] + 3, v[1], z)); }
    for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; F.push({ v: [i * n + j, i * n + n + j, i * n + n + k, i * n + k] }); } F.push({ v: P.map((_, j) => j) }, { v: P.map((_, j) => (path.length - 1) * n + n - 1 - j) });
    b.push(V, F, { mat: 'frame', smooth: 25, shade: K });
    b.box(OW, 0.007, fd * 0.8, { at: [0, 0.0035, zf - fd * 0.4], mat: 'metal', bev: 0.002 });
  }, [1, 1, out]);

  for (const sx of twin ? [1, -1] : [p.side === 'right' ? -1 : 1]) {
    const first = !twin || sx === 1, a = first ? p.open : p.open2, name = twin ? (sx === 1 ? 'DoorLeft' : 'DoorRight') : 'Door', px = -sx * OW / 2, q = b.fork(sx + 5 + o.salt * 10), pl = plan(W, H, p, sx), sh = grime(b.seed + (sx > 0 ? 0 : 31), W, H, p.age, wood);
    const holes = pl.holes || [], kick = p.kick ? min(0.2, H * 0.1) : 0;
    b.moving(name, [px, 0, out * zp], [0, -a * sx * out, 0], () => b.group([0, 0, 0], null, () => {
      b.group([GAP, foot, -zp], null, () => {
        slab(b, W, H, t, holes.map(h => h.r), { shade: sh, wood }); holes.forEach((h, i) => opening(b, p, Object.assign({ i }, h), sh)); if (pl.dia) diamond(b, p, ...pl.dia);
        const rib = (x, y, w, h, z) => both(b, () => b.box(w, h, z, { at: [x, y, t / 2 + z / 2 - 0.0005], mat: 'trim', bev: 0.002, back: false, shade: v => sh(v[0] + x, v[1] + y, t / 2) }));
        if (pl.ribs) { for (const y of pl.ribs) rib(W / 2, y, W - 0.084, 0.042, 0.014); for (const x of [0.021, W - 0.021]) rib(x, H / 2, 0.042, H, 0.014); for (const y of [0.021, H - 0.021]) rib(W / 2, y, W - 0.084, 0.042, 0.014); }
        if (kick) both(b, () => { const w = W - 0.03; b.box(w, kick, 0.0016, { at: [W / 2, 0.012 + kick / 2, t / 2 + 0.0008], mat: 'kick', bev: 0, back: false, shade: v => sh(v[0] + W / 2, v[1] + 0.1, t / 2) }); const m = [0, 4, 6][b.detail]; for (let i = 0; i < m; i++) for (const y of [0.026, kick - 0.002]) b.stud(0.0036, [W / 2 + (w - 0.03) * (i / (m - 1) - 0.5), y, t / 2 + 0.0016], 'z', { mat: 'metal' }); });
        const wide = 0.034, busy = holes.map(h => [h.r[0] - wide, h.r[1] - wide, h.r[2] + wide, h.r[3] + wide]); if (kick) busy.push([-1, -1, W + 1, kick + 0.016]); if (pl.dia) { const [x, y, s] = pl.dia, e = s + 0.04; busy.push([x - e, y - e, x + e, y + e]); } if (pl.ribs) for (const y of pl.ribs) busy.push([-1, y - 0.024, W + 1, y + 0.024]); if (pl.ribs) busy.push([-1, -1, 0.044, 9], [W - 0.044, -1, 9, 9], [-1, -1, 9, 0.044], [-1, H - 0.044, 9, 9]);
        const sg = p.sign !== 'none' && pl.sign; if (sg) busy.push([sg[0] - sg[2] * 0.55, sg[1] - sg[2] * 0.42, sg[0] + sg[2] * 0.55, sg[1] + sg[2] * 0.42]);
        both(b, () => flakes(b, p, W, H, busy, hx, hy, q));
        if (wood) both(b, () => { const m = [0, 14, 30][b.detail]; for (let i = 0; i < m; i++) { const l = q.range(0.12, 0.5), x = q.range(0.03, W - 0.03), y = q.range(0.05, H - l - 0.05), g = q.range(0.0005, 0.0011), c = q.sym(0.006); if (busy.some(r => x > r[0] - 0.01 && x < r[2] + 0.01 && y + l > r[1] && y < r[3])) continue; b.crack([[x, y], [x + g + c, y + l * 0.5], [x, y + l], [x - g + c, y + l * 0.5]], { at: [0, 0, t / 2 + 0.0004], mat: 'grain' }); } });
        // hardware: f is the face that looks at the viewer
        const at = (s, x, y, fn, up) => b.group([x, y, s * (t / 2 + (up || 0))], null, fn, [1, 1, s]), bar = p.handle === 'bar';
        for (const s of [1, -1]) { const f = s === out; if (bar && f) at(s, 0, hy, () => panicBar(b, 0.035, W - 0.02), ribbed ? 0.0135 : 0); else if (p.handle !== 'none') at(s, hx, hy, () => { const h = bar ? 'lever' : p.handle; if (h === 'latch' && s < 0) return; HANDLE[h](b, p); if (p.lock && h !== 'latch') keyhole(b, h === 'pull' ? 0.24 : h === 'plate' ? 0.27 : 0.085); }); }
        if (sg) b.group([sg[0], sg[1], out * t / 2], null, () => signPlate(b, p.sign, sg[2]), [sx, 1, out]);
        if (p.handle !== 'none') b.box(0.003, 0.09, 0.024, { at: [W + 0.0002, hy, 0], mat: 'metal', bev: 0 }); // strike side of the lock
        if (p.closer && p.frame) { b.box(0.25, 0.05, 0.042, { at: [0.215, H - 0.036, t / 2 + 0.021], mat: 'metal', bev: 0.006, back: false }); b.cyl(0.014, 0.024, b.seg(12, 7), { at: [0.2, H - 0.001, t / 2 + 0.022], mat: 'metal', bev: 0.002 }); }
      });
      const m = H > 2.35 ? 4 : 3, r = pl.heavy ? 0.013 : 0.0075, l = pl.heavy ? 0.13 : 0.1; for (let i = 0; i < m; i++) { const y = foot + lerp(0.2, H - 0.2, i / (m - 1)); b.cyl(r, l, b.seg(10, 6), { at: [0, y, pl.heavy ? 0.007 : 0], mat: 'metal', bev: 0.001 }); if (b.detail) for (const s of [1, -1]) b.cyl(r * 1.25, 0.006, b.seg(10, 6), { at: [0, y + s * (l / 2 + 0.002), pl.heavy ? 0.007 : 0], mat: 'metal', bev: 0.0015 }); if (pl.heavy) { b.box(0.075, l * 0.86, 0.006, { at: [0.045, y, -PIN + 0.003], mat: 'metal', bev: 0.0015, back: false }); for (const x of [0.04, 0.068]) for (const s of [1, -1]) b.stud(0.006, [x, y + s * l * 0.28, -PIN + 0.006], 'z', { mat: 'metal' }); } }
    }, [sx, 1, out]));
    if (p.closer && p.frame) { // two arms between the closer on the leaf and a shoe on the frame, seen from above
      const L = 0.27, an = a * PI / 180, lx = GAP + 0.2, lz = 0.022 - PIN, A = [lx * cos(an) - lz * sin(an), lx * sin(an) + lz * cos(an)], B = [GAP + 0.31, 0.012 - PIN], d = [B[0] - A[0], B[1] - A[1]], D = min(hypot(...d), L * 1.99), u = [d[0] / D, d[1] / D], h = sqrt(L * L - D * D / 4), E = [1, -1].map(s => [A[0] + u[0] * D / 2 - u[1] * h * s, A[1] + u[1] * D / 2 + u[0] * h * s]).sort((i, j) => j[1] - i[1])[0];
      const w = v => [px + sx * v[0], out * (zp + v[1])], arm = (nm, P, Q, y) => { const a0 = w(P), a1 = w(Q), len = hypot(a1[0] - a0[0], a1[1] - a0[1]); b.moving(nm + (twin ? (sx === 1 ? 'Left' : 'Right') : ''), [a0[0], y, a0[1]], [0, Math.atan2(-(a1[1] - a0[1]), a1[0] - a0[0]) * 180 / PI, 0], () => { b.box(len + 0.02, 0.005, 0.02, { at: [len / 2, 0, 0], mat: 'metal', bev: 0.0015 }); b.cyl(0.011, 0.009, b.seg(10, 6), { at: [len, 0, 0], mat: 'metal', bev: 0.002 }); }); };
      const y = foot + H + 0.014; arm('CloserArm', A, E, y); arm('CloserLink', E, B, y + 0.0055); const s = w(B); b.box(0.06, 0.03, 0.022, { at: [s[0], y + 0.018, out * (t / 2 + 0.009)], mat: 'metal', bev: 0.003 });
    }
  }
};

/* ---------- layouts ---------- */

const WINDOWS = { none: 'None', slit: 'Narrow', square: 'Small square', diamond: 'Diamond', half: 'Large', two: 'Two panes' };
const windowed = (W, H, p) => {
  const low = p.kick ? 0.32 : 0.15, k = p.window, s = 0.15;
  if (k === 'slit') { const w = min(0.16, W * 0.24); return { holes: [{ r: [W - 0.15 - w, H * 0.565, W - 0.15, H * 0.9], f: 'glass' }], sign: [W * 0.42, H * 0.46, 0.2] }; }
  if (k === 'square') { const w = min(0.3, W * 0.36), y = H * 0.755; return { holes: [{ r: [W / 2 - w / 2, y - w / 2, W / 2 + w / 2, y + w / 2], f: 'glass' }], sign: [W / 2, H * 0.6, 0.2] }; }
  if (k === 'diamond') return { dia: [W / 2, H * 0.765, min(0.17, W * 0.2)], sign: [W / 2, H * 0.6, 0.2] };
  if (k === 'half') return { holes: [{ r: [s, H * 0.565, W - s, H - 0.15], f: 'glass' }], sign: [W * 0.45, H * 0.5, 0.17] };
  if (k === 'two') return { holes: [{ r: [s, H * 0.545, W - s, H - 0.14], f: 'glass' }, { r: [s, low, W - s, H * 0.42], f: 'glass' }] };
  return { sign: [W / 2, H * 0.68, 0.24] };
};

/* ---------- parameters shared by all doors ---------- */

const when = (c, f) => Object.assign(c, { when: f }), HANDLES = { lever: 'Lever', knob: 'Knob', pull: 'Pull handle', plate: 'Push plate', bar: 'Panic bar', latch: 'Cabinet latch', none: 'None' }, GLASS = { clean: 'Whole', wired: 'With wire inside', broken: 'Broken', none: 'Missing' };
/* own: the prop's own controls. d: defaults. glazed(p) tells whether the door has glass. */
const params = (own, d, glazed) => { const v = (k, x) => d[k] == null ? x : d[k]; return [...own, S('leaves', 'Leaves', { single: 'Single', double: 'Double' }, v('leaves', 'single')), R('w', 'Leaf width', 0.55, 1.4, 0.05, v('w', 0.9), 'm'), R('h', 'Leaf height', 1.7, 3, 0.05, v('h', 2.1), 'm'),
  R('open', 'Open', 0, 150, 1, v('open', 0), '°'), when(R('open2', 'Second leaf open', 0, 150, 1, v('open2', 0), '°'), p => p.leaves === 'double'), when(S('side', 'Hinges', { left: 'On the left', right: 'On the right' }, v('side', 'left')), p => p.leaves !== 'double'), S('swing', 'Opens', { front: 'Towards the front', back: 'Towards the back' }, v('swing', 'front')),
  S('handle', 'Handle', HANDLES, v('handle', 'lever')), when(T('lock', 'Lock', v('lock', true)), p => p.handle !== 'none'), when(S('glass', 'Glass', GLASS, v('glass', 'clean')), glazed || (() => true)), T('kick', 'Kick plate', v('kick', false)), T('frame', 'Frame', true), when(R('fw', 'Frame width', 0.02, 0.2, 0.005, v('fw', 0.05), 'm'), p => p.frame), when(T('closer', 'Door closer', v('closer', false)), p => p.frame),
  S('sign', 'Sign', { none: 'None', warning: 'Warning', bolt: 'High voltage', flame: 'Fire' }, v('sign', 'none')), R('age', 'Wear and dirt', 0, 1, 0.05, v('age', 0.45))]; };
const BASE = { door: ['Door', '#b9bcb6', 0.6, 0.1], panel: ['Panels and slats', '#c3c6c1', 0.6, 0.15], trim: ['Trim', '#a9aca8', 0.55, 0.2], frame: ['Frame', '#c9ccc8', 0.6, 0.15], bars: ['Bars', '#d4d6d2', 0.5, 0.4], glass: ['Glass', '#7d8a86', 0.15, 0.1], shine: ['Glass glints', '#86938f', 0.15, 0.1], blind: ['Blinds', '#d3cfc0', 0.7], kick: ['Kick plate', '#8b8f8e', 0.4, 0.65], metal: ['Handles and hinges', '#b4b8b9', 0.35, 0.8], worn: ['Chips and rust', '#7a4a2c', 0.9], grain: ['Wood grain', '#7a4a20', 0.85], sign: ['Sign', '#e9bb32', 0.6], ink: ['Sign print', '#2a2623', 0.8] };
const colors = (list, over) => Object.fromEntries(list.split(' ').map(k => { const c = BASE[k].slice(); if (over && over[k]) c[1] = over[k]; return [k, c]; }));
const STYLE = { wonk: 0, wear: 0, grad: 0.2, edge: 0.35 };

prop({
  id: 'steeldoor', name: 'Steel door', cat: 'Doors', style: STYLE,
  params: params([S('window', 'Window', WINDOWS, 'slit')], {}, p => p.window !== 'none'),
  looks: { window: { none: { colors: { door: '#2f8f8c', frame: '#8f9695', worn: '#6b5a48' } }, square: { colors: { door: '#d8d5c8' } }, diamond: { colors: { door: '#5b97b8', frame: '#70777a', trim: '#cfd2cc' } }, half: { colors: { door: '#bfc3bf' } }, two: { colors: { door: '#a7adab' } } } },
  colors: colors('door trim frame glass shine kick metal worn sign ink', { door: '#a5403a', trim: '#cfd2cd' }),
  make(b, p) { door(b, p, windowed, { salt: 1 }); }
});

prop({
  id: 'wooddoor', name: 'Wooden door', cat: 'Doors', style: STYLE,
  params: params([S('window', 'Design', Object.assign({}, WINDOWS, { none: 'Plain', slit: 'Narrow window', square: 'Small window', diamond: 'Diamond window', half: 'Large window', two: 'Two windows', vent: 'Tall vent', four: 'Four panels', six: 'Six panels' }), 'slit')], { fw: 0.06, age: 0.35 }, p => ['slit', 'square', 'diamond', 'half', 'two'].includes(p.window)),
  looks: { window: { diamond: { colors: { door: '#cf8133', frame: '#6d6f6c' } }, vent: { colors: { door: '#d3a263', panel: '#a8a79f', trim: '#c9c9c2' } }, square: { colors: { door: '#d29a52', frame: '#77736a' } }, four: { colors: { door: '#8a5a35', panel: '#94623b', trim: '#7a4d2c', frame: '#7a4d2c', grain: '#4a2c17' }, params: { handle: 'knob' } }, six: { colors: { door: '#ded8c8', panel: '#e4dfd0', trim: '#d0c9b7', frame: '#d6d0bf', grain: '#b9b09a', worn: '#9a7148' }, params: { handle: 'knob' } } } },
  colors: colors('door panel trim frame glass shine kick metal worn grain sign ink', { door: '#cf8a43', trim: '#c4c7c2', frame: '#bcbfba', worn: '#8a5a30', panel: '#b8803f' }),
  make(b, p) {
    door(b, p, (W, H) => {
      const k = p.window, low = p.kick ? 0.3 : 0.2, s = 0.12;
      if (k === 'vent') { const w = min(0.34, W * 0.4); return { holes: [{ r: [W / 2 - w / 2, max(low, H * 0.14), W / 2 + w / 2, H * 0.9], f: 'louver' }] }; }
      if (k === 'four' || k === 'six') { const m = 0.1, w = (W - s * 2 - m) / 2, Y = k === 'four' ? [[low, H * 0.42], [H * 0.53, H - s]] : [[low, H * 0.4], [H * 0.51, H * 0.775], [H * 0.775 + m, H - s]]; return { holes: Y.flatMap(([a, c]) => [0, 1].map(i => ({ r: [s + i * (w + m), a, s + i * (w + m) + w, c], f: 'panel', m: 0.012 }))) }; }
      return windowed(W, H, p);
    }, { salt: 2, wood: true });
  }
});

prop({
  id: 'ventdoor', name: 'Vented door', cat: 'Doors', style: STYLE,
  params: params([S('type', 'Design', { top: 'Vent above a panel', bottom: 'Vent at the bottom', tall: 'Tall vent', ribs: 'Crossbars and vent' }, 'top')], { sign: 'bolt', age: 0.6 }, () => false),
  looks: { type: { bottom: { colors: { door: '#c98f63', panel: '#a98a70', trim: '#bd8559', worn: '#d9d4c8' }, params: { sign: 'none', handle: 'latch' } }, tall: { colors: { door: '#2f7f9c', panel: '#a9aeac', trim: '#c5c9c5' }, params: { sign: 'none' } }, ribs: { colors: { door: '#dcdcd6', panel: '#7d6552', trim: '#5a4a40', frame: '#6a5a4e' }, params: { sign: 'none', age: 0.7 } } } },
  colors: colors('door panel trim frame kick metal worn sign ink', { sign: '#d4573f' }),
  make(b, p) {
    door(b, p, (W, H) => {
      const s = 0.12, k = p.type, low = p.kick ? 0.3 : 0.15;
      if (k === 'bottom') return { holes: [{ r: [s, low, W - s, low + H * 0.17], f: 'louver' }], sign: [W * 0.45, H * 0.72, 0.24] };
      if (k === 'tall') { const w = min(0.36, W * 0.42); return { holes: [{ r: [W / 2 - w / 2, max(low, H * 0.13), W / 2 + w / 2, H * 0.9], f: 'louver' }], sign: null }; }
      if (k === 'ribs') return { holes: [{ r: [s, p.kick ? 0.27 : 0.12, W - s, H * 0.27], f: 'louver' }], ribs: [H * 0.32, H * 0.55, H * 0.78], sign: [W / 2, H * 0.66, 0.22] };
      return { holes: [{ r: [s, H * 0.55, W - s, H - 0.13], f: 'louver' }, { r: [s, low, W - s, H * 0.44], f: 'fold', m: 0.018 }], sign: [W * 0.44, H * 0.495, 0.13] };
    }, { salt: 3 });
  }
});

prop({
  id: 'bardoor', name: 'Barred window door', cat: 'Doors', style: STYLE,
  params: params([S('type', 'Window', { half: 'Upper half', small: 'Small', tall: 'Tall' }, 'half'), R('mesh', 'Bar spacing', 0.05, 0.2, 0.01, 0.09, 'm'), T('low', 'Lower panel', true)], { handle: 'knob', age: 0.6 }),
  colors: colors('door panel trim frame bars glass shine kick metal worn sign ink', { door: '#aeb2ae', panel: '#b6bab6' }),
  make(b, p) {
    door(b, p, (W, H) => {
      const s = 0.125, low = p.kick ? 0.3 : 0.15, g = p.mesh, k = p.type, r = k === 'half' ? [s, H * 0.56, W - s, H - 0.14] : k === 'small' ? [W * 0.27, H * 0.66, W * 0.73, H * 0.88] : [s, H * 0.31 + 0.05, W - s, H - 0.14], holes = [{ r, f: 'grid', g }];
      if (p.low) holes.push({ r: [s, low, W - s, k === 'tall' ? H * 0.29 : H * 0.44], f: 'panel', m: 0.014 }); return { holes: holes.filter(h => h.r[3] - h.r[1] > 0.12), sign: k === 'tall' ? null : [W * 0.44, H * 0.5, 0.14] };
    }, { salt: 4 });
  }
});

prop({
  id: 'glassdoor', name: 'Glass door', cat: 'Doors', style: STYLE,
  params: params([S('type', 'Panes', { one: 'One', two: 'Two', three: 'Three' }, 'one'), R('stile', 'Border width', 0.06, 0.2, 0.005, 0.1, 'm'), S('metal', 'Material', { alu: 'Aluminium', wood: 'Wood' }, 'alu')], { handle: 'pull', kick: true, age: 0.35 }),
  looks: { metal: { wood: { colors: { door: '#b97440', trim: '#a96636', worn: '#6d4526', frame: '#8f9492' } } } },
  colors: colors('door trim frame glass shine kick metal worn grain sign ink', { door: '#b7bbb9', trim: '#a4a8a6', worn: '#74706a' }),
  make(b, p) {
    const s = p.stile; door(b, p, (W, H) => {
      const low = p.kick ? 0.25 : s + 0.03, top = H - s, n = { one: 1, two: 2, three: 3 }[p.type], mid = min(1.02, H * 0.49), r = max(s, 0.08), Y = n === 1 ? [[low, top]] : n === 2 ? [[low, mid - r / 2], [mid + r / 2, top]] : [[low, mid - r / 2], [mid + r / 2, (mid + top) / 2], [(mid + top) / 2 + r / 2, top]];
      return { holes: Y.map(([a, c]) => ({ r: [s, a, W - s, c], f: 'glass', m: min(0.018, s * 0.25) })), sign: n > 1 ? null : [W / 2, H * 0.66, 0.2] };
    }, { salt: 5, wood: p.metal === 'wood', stile: s });
  }
});

prop({
  id: 'frenchdoor', name: 'French door', cat: 'Doors', style: STYLE,
  params: params([S('type', 'Behind the glass', { none: 'Nothing', blind: 'Blinds' }, 'none'), R('cols', 'Panes across', 1, 5, 1, 3), R('rows', 'Panes up', 1, 8, 1, 5), T('low', 'Lower panel', false)], { leaves: 'double', w: 0.75, handle: 'knob', fw: 0.08, age: 0.25 }, p => p.type !== 'blind'),
  looks: { type: { blind: { colors: { door: '#d8a765', trim: '#cf9c59', frame: '#cf9c59' }, params: { cols: 2, rows: 6 } } } },
  colors: colors('door panel trim frame glass shine blind kick metal worn grain sign ink', { door: '#b3934f', panel: '#b3934f', trim: '#c2a35e', frame: '#8f7540', worn: '#6f5327', grain: '#7d6129' }),
  make(b, p) {
    door(b, p, (W, H) => {
      const s = min(0.135, W * 0.2), low = p.kick ? 0.3 : 0.24, y = p.low ? H * 0.42 : low, plain = p.cols * p.rows === 1, f = p.type === 'blind' ? (plain ? 'blind' : 'muntinblind') : plain ? 'glass' : 'muntin', holes = [{ r: [s, y, W - s, H - 0.14], f, m: 0.028 }];
      if (p.low) holes.push({ r: [s, low, W - s, H * 0.42 - 0.12], f: 'panel', m: 0.02 }); return { holes: holes.filter(h => h.r[3] - h.r[1] > 0.1), sign: null };
    }, { salt: 6, wood: true, stile: min(0.135, p.w * 0.2) });
  }
});

prop({
  id: 'firedoor', name: 'Fire exit', cat: 'Doors', style: STYLE,
  params: params([S('window', 'Window', WINDOWS, 'square')], { handle: 'bar', closer: true, swing: 'back', glass: 'wired', kick: true, fw: 0.06 }, p => p.window !== 'none'),
  looks: { window: { slit: { colors: { door: '#a5403a', frame: '#c9ccc8', trim: '#cfd2cd' } }, two: { colors: { door: '#c07a3a', frame: '#bfc3c0', trim: '#c9ccc8' } }, none: { colors: { door: '#5f7a5c', frame: '#c4c7c1' } } } },
  colors: colors('door trim frame glass shine kick metal worn sign ink', { door: '#8c7d68', frame: '#4a4742', trim: '#55504a' }),
  make(b, p) { door(b, p, windowed, { salt: 7 }); }
});

prop({
  id: 'cabinetdoor', name: 'Cabinet doors', cat: 'Doors', style: STYLE,
  params: params([S('type', 'Vents', { both: 'Top and bottom', top: 'Top', none: 'None' }, 'both')], { leaves: 'double', w: 0.7, h: 1.9, handle: 'latch', sign: 'bolt', age: 0.8 }, () => false),
  colors: colors('door panel trim frame kick metal worn sign ink', { door: '#b3b4ac', panel: '#8d877b', trim: '#a5a59c', frame: '#8b8a82', metal: '#9a9c9a' }),
  make(b, p) {
    door(b, p, (W, H) => { const s = min(0.15, W * 0.2), v = H * 0.15, low = p.kick ? 0.3 : 0.17, k = p.type, holes = []; if (k !== 'none') holes.push({ r: [s, H - 0.16 - v, W - s, H - 0.16], f: 'louver' }); if (k === 'both') holes.push({ r: [s, low, W - s, low + v], f: 'louver' }); return { holes, heavy: true, sign: [W * 0.46, H * 0.62, 0.2] }; }, { salt: 8 });
  }
});

prop({
  id: 'screendoor', name: 'Screen door', cat: 'Doors', style: STYLE,
  params: params([S('type', 'Upper part', { jalousie: 'Glass slats', screen: 'Insect screen', full: 'Full-height screen' }, 'jalousie'), S('low', 'Lower part', { mesh: 'Wire mesh', panel: 'Panel' }, 'mesh')], { w: 0.85, fw: 0.04, age: 0.65, kick: false }, () => false),
  looks: { type: { screen: { colors: { door: '#c9c8bd', trim: '#b9b8ac', frame: '#b5b3a7' }, params: { low: 'panel', handle: 'knob' } }, full: { colors: { door: '#5d7a62', trim: '#6b8a70', frame: '#7d8a7c' }, params: { handle: 'pull', lock: false } } } },
  colors: colors('door panel trim frame glass kick metal worn sign ink', { door: '#cbcabf', panel: '#c3c2b6', trim: '#a08d78', glass: '#9aa6a2' }),
  make(b, p) {
    door(b, p, (W, H) => { const s = min(0.13, W * 0.17), low = p.kick ? 0.29 : 0.14, k = p.type; if (k === 'full') return { holes: [{ r: [s, low, W - s, H * 0.46], f: 'screen' }, { r: [s, H * 0.53, W - s, H - 0.12], f: 'screen' }] };
      return { holes: [{ r: [s, H * 0.56, W - s, H - 0.14], f: k }, p.low === 'mesh' ? { r: [s, low, W - s, H * 0.4], f: 'screen', g: 0.028, deg: 45 } : { r: [s, low, W - s, H * 0.42], f: 'panel', m: 0.014 }], sign: [W * 0.44, H * 0.48, 0.14] }; }, { salt: 9 });
  }
});
})();
