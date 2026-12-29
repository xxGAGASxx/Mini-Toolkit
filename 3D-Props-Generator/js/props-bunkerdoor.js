/* Bunker door: hinged blast door, round vault door, ship-style bulkhead door, rolling cog door and sliding blast doors.
 *
 * All of them share a concrete wall with a steel-lined opening whose front is at z = 0. The opening is described by a function
 * that gives its outline moved outwards by k meters, always with the same number of points, so that the wall, the lining, the
 * door and the painted borders are all skins stretched over a list of such outlines. Doors sit in front of the wall and
 * open towards the front. A right-hand door is the left-hand one mirrored in x. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, quad } = PS;
const { min, max, sin, cos, PI, round, abs, hypot, sqrt, atan2, exp, ceil, floor } = Math, DEG = 180 / PI;
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const FF = 0.03; // how far the steel frame stands out from the wall
const HINGED = ['blast', 'vault', 'bulkhead'], BOXY = ['blast', 'bulkhead'];
// lap: how far the door covers the frame, piv: from the door's edge to the hinge pin, fl: width of the frame, hr: hinge radius
const FIT = { blast: { lap: 0.06, piv: 0.055, fl: 0.2, hr: 0.045 }, vault: { lap: 0.08, piv: 0.09, fl: 0.3, hr: 0.075 }, bulkhead: { lap: 0.045, piv: 0.04, fl: 0.15, hr: 0.028 }, gear: { lap: 0, piv: 0, fl: 0.05 }, slide: { lap: 0.08, piv: 0, fl: 0.07 } };

/* Sizes that several parts need. */
const measure = p => {
  const g = Object.assign({}, FIT[p.type]), circle = g.circle = p.type === 'vault' || p.type === 'gear'; g.rx = p.w / 2; g.ry = circle ? g.rx : p.h / 2; g.sill = p.sill;
  if (p.type === 'gear') { const n = p.teeth, hd = g.hd = clamp(PI * 2 * (g.rx + 0.15) / n * 0.22, 0.04, 0.16); g.Rp = g.rx + hd + 0.06; g.Ro = g.Rp + hd; g.pitch = PI * 2 * g.Rp / n; g.rack = 0.065 + hd; g.sill = g.rack + g.Rp - g.rx; g.travel = g.Ro + g.rx + 0.03; }
  if (p.type === 'slide') { g.twin = p.leaves === 'double'; g.travel = g.twin ? g.rx + g.lap : p.w + g.lap * 2; }
  g.cy = g.sill + g.ry; const top = g.cy + g.ry;
  g.side = p.type === 'gear' ? g.Ro - g.rx : p.type === 'slide' ? 0.3 : g.fl; // what the door and its frame cover next to and above the opening
  g.tape = p.wall && (p.hazard === 'wall' || p.hazard === 'both') ? 0.16 : 0;
  g.over = p.type === 'gear' ? g.Ro - g.rx + 0.16 : p.type === 'slide' ? 0.48 : g.fl; g.lampY = top + max(g.over, g.tape ? g.side + g.tape : 0) + 0.12;
  g.panel = p.panel && p.wall && !g.twin; g.X = g.rx + max(p.fw, g.side + g.tape + (g.panel ? 0.32 : 0.05)); g.Y = max(top + max(p.fw, g.over + 0.05, g.side + g.tape + 0.05), p.lamp ? g.lampY + 0.12 : 0); return g;
};

/* ---------- surfaces and skins ---------- */

/* Brightness of a point: dirt that gathers at the foot and runs down. a is the amount, 0..1; dx, dy move the point to the prop's space. */
const dirt = (seed, a, dx, dy) => v => {
  const f = PS.nature.fbm, x = v[0] + (dx || 0), y = v[1] + (dy || 0), z = v[2], n = f(x * 1.9, y * 1.5, z * 4, seed), run = f(x * 8, y * 0.7, z * 4 + 4, seed + 5), foot = 1 - step(0, 0.7, y + n * 0.2);
  const d = clamp(a * (step(-0.1, 0.6, n) * 0.42 + foot * (0.5 + n * 0.4) + max(0, run) * 0.5), 0, 0.8); return [1 - d * 0.7, 1 - d * 0.76, 1 - d * 0.85];
};
/* Skin over rings { P: outline, z, s: color of the band that starts here, e: 1 for a bevel }, or { c: 1, z } for a point in the
 * middle. The outside is on the outer side of an outline while z grows, and on the front while the outlines shrink. */
const skin = (b, rings, o) => {
  const n = rings.find(r => r.P).P.length, V = [], F = [], id = rings.map(r => { if (r.c) { V.push([0, 0, r.z]); return Array(n).fill(V.length - 1); } return r.P.map(v => { V.push([v[0], v[1], r.z]); return V.length - 1; }); });
  for (let i = 0; i < (o.loop ? rings.length : rings.length - 1); i++) { const A = id[i], B = id[(i + 1) % rings.length]; for (let j = 0; j < n; j++) { const k = (j + 1) % n, v = [A[j], A[k], B[k], B[j]].filter((x, q, l) => l.indexOf(x) === q); if (v.length > 2) F.push({ v, s: rings[i].s, e: rings[i].e }); } }
  return b.push(V, F, Object.assign({ smooth: 30 }, o));
};
/* Rings that close an outline: from its edge to the middle for a front, the other way round for a back. */
const cap = (b, P, z, s, back) => { const r = [[0.5], [0.76, 0.52, 0.27], [0.86, 0.7, 0.54, 0.37, 0.19]][b.detail].map(k => ({ P: P.map(v => [v[0] * k, v[1] * k]), z, s })).concat([{ c: 1, z, s }]); return back ? r.reverse() : r; };
/* Outline of the opening, moved outwards by k, round the origin. */
const outline = (b, g, corner) => {
  if (g.circle) { const n = b.seg(40, 20); return k => PS.circle(g.rx + k, n, 0.5); }
  const c = max(corner, 0.006), n = [2, 4, 7][b.detail], raw = k => PS.rrect(2 * (g.rx + k), 2 * (g.ry + k), max(c + k, 0.004), n), B = raw(0), cut = B.map((v, i) => { const w = B[(i + 1) % B.length]; return max(1, ceil(hypot(w[0] - v[0], w[1] - v[1]) / [9, 0.24, 0.13][b.detail])); });
  return k => { const A = raw(k); return A.flatMap((v, i) => { const w = A[(i + 1) % A.length]; return Array.from({ length: cut[i] }, (_, j) => [lerp(v[0], w[0], j / cut[i]), lerp(v[1], w[1], j / cut[i])]); }); };
};
/* Points spread evenly along a closed outline. */
const along = (P, n) => {
  const L = [0]; P.forEach((v, i) => { const w = P[(i + 1) % P.length]; L.push(L[i] + hypot(w[0] - v[0], w[1] - v[1])); });
  let j = 0; return Array.from({ length: n }, (_, i) => { const s = L[P.length] * (i + 0.5) / n; while (L[j + 1] < s) j++; const v = P[j], w = P[(j + 1) % P.length], t = (s - L[j]) / (L[j + 1] - L[j] || 1); return [lerp(v[0], w[0], t), lerp(v[1], w[1], t)]; });
};
/* Painted border between the outlines k0 and k1: yellow with slanted black bars. ok(point) leaves parts out. */
const tape = (b, K, k0, k1, z, ok) => {
  const A = K(k0), B = K(k1), n = A.length, L = [0]; for (let i = 0; i < n; i++) { const j = (i + 1) % n, q = [B[i], B[j], A[j], A[i]]; L.push(L[i] + hypot(B[j][0] - B[i][0], B[j][1] - B[i][1])); if (!ok || q.every(ok)) b.decal(q, { at: [0, 0, z], mat: 'hazard' }); }
  const at = (P, s) => { s = (s % L[n] + L[n]) % L[n]; let i = 0; while (i < n - 1 && L[i + 1] < s) i++; const t = (s - L[i]) / (L[i + 1] - L[i]), v = P[i], w = P[(i + 1) % n]; return [lerp(v[0], w[0], t), lerp(v[1], w[1], t)]; };
  const d = k1 - k0, m = round(L[n] / (d * 1.7)), w = L[n] / m; for (let i = 0; i < m; i++) { const s = w * i, q = [at(B, s), at(B, s + w / 2), at(A, s + w / 2 + d * 0.8), at(A, s + d * 0.8)]; if (!ok || q.every(ok)) b.decal(q, { at: [0, 0, z + 0.0015], mat: 'ink' }); }
};
/* Bar of radius r between two points of a face. */
const rod = (b, x0, y0, x1, y1, z, r, mat, bev) => b.cyl(r, hypot(x1 - x0, y1 - y0), b.seg(10, 6), { at: [(x0 + x1) / 2, (y0 + y1) / 2, z], rot: [0, 0, atan2(y1 - y0, x1 - x0) * DEG - 90], mat: mat || 'metal', bev: bev || 0 });
/* Flaked paint on a face. pick() gives a point, ok(x, y, r) says whether a flake of radius r fits there. */
const flakes = (b, q, n, z, pick, ok) => {
  b.canChip = true; const m = [6, 8, 12][b.detail]; for (let i = 0; i < n; i++) {
    const [x, y] = pick(), r = lerp(0.008, 0.045, q.next() ** 2), tall = q.range(0.7, 2.2); let u = 1; const P = Array.from({ length: m }, (_, j) => { u = lerp(u, q.range(0.35, 1.25), 0.75); const a = PI * 2 * (j + q.sym(0.3)) / m; return [x + cos(a) * r * u, y + sin(a) * r * tall * u]; }), k = q.range(0.7, 1.1);
    if (b.chips && ok(x, y, r * 1.25 * max(1, tall))) b.decal(P, { at: [0, 0, z + i * 0.00002], mat: 'worn', shade: () => k });
  }
};
const stripeBoard = (b, w, h, at) => { quad(b, w, h, { at, mat: 'hazard' }); PS.stripes(b, w, h, max(3, round(w / h / 1.25)), { at: [at[0], at[1], at[2] + 0.0015], mat: 'ink' }); };

/* ---------- wall and frame ---------- */

const wall = (b, p, g, K, q) => {
  const D = p.depth, { X, Y, cy } = g, hole = K(g.fl * 0.4), bv = max(0.002, b.bev(0.018)), A = hole.map(v => ({ a: atan2(v[1] - cy, v[0]), v }));
  const hit = a => { const c = cos(a), s = sin(a); for (let i = 0; i < hole.length; i++) { const v = hole[i], w = hole[(i + 1) % hole.length], x = v[0], y = v[1] - cy, dx = w[0] - x, dy = w[1] - v[1], k = c * dy - s * dx, u = (x * dy - y * dx) / k, t = (x * s - y * c) / k; if (abs(k) > 1e-9 && u > 0 && t > -1e-6 && t < 1 + 1e-6) return [c * u, s * u + cy]; } return hole[0]; };
  const C = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(c => { const a = atan2(c[1] * Y - cy, c[0] * X); return { a, v: hit(a), c }; }), L = A.filter(e => !C.some(c => abs(c.a - e.a) < 0.012)).concat(C).sort((i, j) => i.a - j.a);
  const out = k => L.map(e => { if (e.c) return [e.c[0] * (X - k), e.c[1] * (Y - k)]; const c = cos(e.a), s = sin(e.a), t = min(abs(c) < 1e-9 ? 1e9 : (X - k) / abs(c), abs(s) < 1e-9 ? 1e9 : s > 0 ? (Y - k - cy) / s : -cy / s); return [c * t, cy + s * t]; });
  const I = L.map(e => e.v), O = out(bv), mid = [[], [0.5], [0.25, 0.5, 0.75]][b.detail].map(t => O.map((v, i) => [lerp(v[0], I[i][0], t), lerp(v[1], I[i][1], t)])), sh = dirt(b.seed + 40, 0.25 + p.age * 0.6);
  skin(b, [{ P: out(0), z: -D + bv }, { P: out(0), z: -bv, e: 1 }, { P: O, z: 0 }, ...mid.map(P => ({ P, z: 0 })), { P: I, z: 0 }, { P: I, z: -D }, ...mid.slice().reverse().map(P => ({ P, z: -D })), { P: O, z: -D, e: 1 }], { loop: true, mat: 'wall', smooth: 25, shade: sh });
  // board joints, tie holes, cracks and broken spots, on both faces
  const f = g.fl + 0.012, half = y => { const v = abs(y - cy); return g.circle ? (v < g.rx + f ? sqrt((g.rx + f) ** 2 - v * v) : 0) : v < g.ry + f ? g.rx + f : 0; };
  for (const s of [1, -1]) b.group([0, 0, s > 0 ? 0 : -D], null, () => {
    const E = X - bv, clear = (x, y, r) => abs(x) + r < E && y - r > 0.02 && y + r < Y - bv && (g.circle ? hypot(x, y - cy) > g.rx + f + r : abs(x) > g.rx + f + r || abs(y - cy) > g.ry + f + r);
    if (b.detail) { const n = max(2, round(Y / 0.55)), u = Y / n; for (let i = 0; i < n; i++) {
      const y = u * (i + 1), h = half(y); if (i < n - 1) for (const e of h ? [1, -1] : [0]) { const l = e ? E - h : E * 2; if (l > 0.03) quad(b, l, 0.012, { at: [e * (h + l / 2), y, 0.0012], mat: 'joint' }); }
      for (const e of [1, -1]) { const x = e * (X - 0.13), t = y - u / 2; if (clear(x, t, 0.03)) { b.decal(PS.circle(0.026, b.seg(10, 7)), { at: [x, t, 0.0012], mat: 'wall', shade: () => 0.72 }); b.decal(PS.circle(0.014, b.seg(8, 6)), { at: [x, t, 0.0022], mat: 'joint', shade: () => 0.45 }); } }
    } }
    const spot = () => [q.sym(E), q.range(0.05, Y)]; if (b.detail) for (let i = 0; i < 26; i++) { const [x, y] = spot(), l = q.range(0.1, 0.24), a = q.range(0, 180), k = q.sym(0.05); if (clear(x, y, l) && i < 4 + p.age * 22) b.crack([[-l, 0.01], [-l * 0.35, k], [l * 0.3, -k * 0.5], [l, k], [l * 0.3, -k * 0.5 - 0.006], [-l * 0.35, k - 0.007]], { at: [x, y, 0.0026], rot: [0, 0, a], mat: 'joint', shade: () => 0.7 }); }
    b.canChip = true; const m = round(p.age * [6, 16, 30][b.detail]); for (let i = 0; i < m; i++) { const e = q.sym(1), low = q.chance(0.6), x = low ? Math.sign(e) * (E - q.range(0.02, 0.07)) : e * E, y = q.range(0.06, Y - 0.06), r = q.range(0.018, 0.055), N = [6, 8, 11][b.detail], k = q.range(0.62, 0.8), P = Array.from({ length: N }, (_, j) => { const t = PI * 2 * j / N, w = r * q.range(0.55, 1); return [cos(t) * w, sin(t) * w * 1.3]; }); if (b.chips && clear(x, y, r * 1.3 > E - abs(x) ? E - abs(x) - 0.001 : r * 1.3)) { const c = PS.clipRect(P.map(v => [v[0] + x, v[1]]), E * 2, 9); if (c) b.decal(c, { at: [0, y, 0.003 + i * 0.00002], mat: 'wall', shade: () => k }); } }
  }, [1, 1, s]);
};
/* Steel lining of the opening with a flange on both faces of the wall. */
const lining = (b, p, g, K) => {
  const D = p.depth, v = max(0.001, b.bev(0.007)), f = g.fl, back = max(f * 0.6, 0.06), sh = dirt(b.seed + 60, p.age), deep = b.detail ? [0.33, 0.66].map(t => ({ P: K(0), z: -D * t })) : [];
  const R = [{ P: K(f), z: 0 }, { P: K(f), z: FF - v, e: 1 }, { P: K(f - v), z: FF }, { P: K(v), z: FF, e: 1 }, { P: K(0), z: FF - v }, ...deep, { P: K(0), z: -D - FF + v, e: 1 }, { P: K(v), z: -D - FF }, { P: K(back - v), z: -D - FF, e: 1 }, { P: K(back), z: -D - FF + v }, { P: K(back), z: -D }];
  if (!p.wall) R.push({ P: K(back), z: 0 }); skin(b, R, { loop: !p.wall, mat: 'frame', shade: sh });
  if (!p.wall && HINGED.includes(p.type)) { const w = g.circle ? g.rx * 1.2 : g.rx * 2 - min(p.corner, g.rx, g.ry), h = g.sill - 0.012; b.box(w, h, D, { at: [0, h / 2, -D / 2], mat: 'frame', bev: 0.006, shade: v => sh([v[0], v[1] + h / 2, v[2]]) }); } // without a wall the frame stands on a block
  if (b.detail && f > 0.1) for (const [x, y] of along(K(f - 0.028), round((g.rx + g.ry) * 4 / 0.3))) if (y > 0.05) b.stud(0.013, [x, y, FF], 'z', { mat: 'metal' });
};
/* Lamp that faces +z, 0.07 in radius. */
const lamp = b => {
  b.cyl(0.075, 0.03, b.seg(16, 9), { at: [0, 0, 0.015], rot: [90, 0, 0], mat: 'frame', bev: 0.006 }); b.group([0, 0, 0.03], [90, 0, 0], () => PS.ball(b, 0.05, { from: 0, ry: 1.25, mat: 'lamp', rings: [3, 4, 7][b.detail] }));
  if (!b.detail) return; const r = 0.0045, n = 5 + b.detail * 2; b.ring(0.061, r, b.seg(16, 10), 5, { at: [0, 0, 0.055], rot: [90, 0, 0], mat: 'metal' }); for (const a of [0, 90]) b.group([0, 0, 0.03], [0, 0, a], () => b.sweep(Array.from({ length: n }, (_, i) => { const t = PI * i / (n - 1); return [cos(t) * 0.061, 0, sin(t) * 0.076]; }), r, 5, { mat: 'metal', up: [0, 1, 0] }));
};
/* Control panel with a keypad, and the pipe its cable runs in up to height top above it. */
const keypad = (b, top) => {
  b.box(0.2, 0.3, 0.06, { at: [0, 0, 0.03], mat: 'frame', bev: 0.008, back: false }); b.box(0.15, 0.075, 0.008, { at: [0, 0.085, 0.063], mat: 'ink', bev: 0.002, back: false }); quad(b, 0.13, 0.055, { at: [0, 0.085, 0.0685], mat: 'screen' });
  for (let i = 0; i < 9; i++) b.box(0.03, 0.03, 0.012, { at: [(i % 3 - 1) * 0.044 - 0.02, 0.012 - floor(i / 3) * 0.044, 0.065], mat: 'metal', bev: 0.003, back: false }); b.box(0.024, 0.074, 0.012, { at: [0.076, -0.01, 0.065], mat: 'hazard', bev: 0.003, back: false }); b.cyl(0.011, 0.014, b.seg(10, 6), { at: [0.076, -0.075, 0.066], rot: [90, 0, 0], mat: 'lamp', bev: 0.002 });
  const l = top - 0.15; if (l > 0.05) { b.cyl(0.014, l, b.seg(10, 6), { at: [0, 0.15 + l / 2, 0.022], mat: 'metal', bev: 0 }); for (let y = 0.35; y < top - 0.05; y += 0.45) b.box(0.05, 0.02, 0.04, { at: [0, y, 0.02], mat: 'frame', bev: 0.004, back: false }); }
};

/* ---------- hinged doors ---------- */

const handwheel = (b, r, z, n, grips) => { // in front of the origin, axis along z
  const t = clamp(r * 0.085, 0.012, 0.024); b.cyl(t * 1.7, z, b.seg(12, 7), { at: [0, 0, z / 2], rot: [90, 0, 0], mat: 'metal', bev: 0 }); b.cyl(t * 2.6, t * 2.2, b.seg(16, 8), { at: [0, 0, z], rot: [90, 0, 0], mat: 'wheel', bev: 0.006 });
  b.ring(r, t, b.seg(28, 14), b.seg(8, 5), { at: [0, 0, z], rot: [90, 0, 0], mat: 'wheel' });
  for (let i = 0; i < n; i++) b.group([0, 0, z], [0, 0, 90 + i * 360 / n], () => { b.box(r - t, t * 1.7, t * 1.1, { at: [(r + t) / 2, 0, 0], mat: 'wheel', bev: t * 0.25 }); if (grips) { b.cyl(t * 0.8, r * 0.3, b.seg(9, 6), { at: [r * 1.15, 0, 0], rot: [0, 0, 90], mat: 'wheel', bev: 0 }); PS.ball(b, t * 1.35, { at: [r * 1.32, 0, 0], mat: 'wheel', seg: 10, rings: 3 + b.detail * 2 }); } });
};
/* Armored window on a face at z = 0. */
const viewport = (b, kind, s) => {
  if (kind === 'round') { const n = b.seg(20, 12), r = s * 0.42; b.tube(r * 1.42, r, 0.05, n, { at: [0, 0, 0.025], rot: [90, 0, 0], mat: 'trim', bev: 0.008 }); b.decal(PS.circle(r * 1.02, n), { at: [0, 0, 0.016], mat: 'glass' }); b.decal([[-r * 0.62, -r * 0.3], [-r * 0.36, -r * 0.6], [r * 0.6, r * 0.36], [r * 0.34, r * 0.66]], { at: [0, 0, 0.0175], mat: 'shine' }); for (let i = 0; i < 8; i++) { const a = PI * (i + 0.5) / 4; b.stud(r * 0.09, [cos(a) * r * 1.21, sin(a) * r * 1.21, 0.05], 'z', { mat: 'metal' }); } return; }
  const w = s * 1.25, h = s * 0.34, f = s * 0.13; for (const e of [1, -1]) { b.box(w + f * 2, f, 0.05, { at: [0, e * (h + f) / 2, 0.025], mat: 'trim', bev: 0.007, back: false }); b.box(f, h, 0.05, { at: [e * (w + f) / 2, 0, 0.025], mat: 'trim', bev: 0, back: false }); for (const x of [-1, 0, 1]) b.stud(f * 0.2, [x * (w + f) / 2, e * (h + f) / 2, 0.05], 'z', { mat: 'metal' }); }
  quad(b, w, h, { at: [0, 0, 0.014], mat: 'glass' }); b.decal([[-w * 0.36, -h / 2], [-w * 0.22, -h / 2], [w * 0.02, h / 2], [-w * 0.12, h / 2]], { at: [0, 0, 0.0155], mat: 'shine' });
};

const hinged = (b, p, g, O, q) => {
  const { rx, ry, cy, lap, piv, hr } = g, vault = p.type === 'vault', thin = p.type === 'bulkhead', sx = p.side === 'right' ? -1 : 1, D = p.depth, tf = clamp(p.t * 0.4, 0.035, 0.16), tt = clamp(p.t, tf + 0.02, tf + D), zp = FF + 0.008 + tf, dish = vault ? 0.04 : thin ? 0.018 : 0.03, sh = dirt(b.seed, p.age, 0, cy), v = max(0.001, b.bev(0.01));
  const rim = vault ? 0 : thin ? 0.075 : 0.105, wheel = vault || p.lock === 'wheel', ax = rx + lap + piv, W = rx + lap - rim, H = ry + lap - rim, wr = vault ? rx * 0.36 : clamp(min(rx, ry) * 0.36, 0.12, 0.34), gb = clamp(wr * 1.25, 0.18, 0.38), win = !vault && p.window !== 'none', rz = 0.04, wy = win ? -ry * 0.08 : 0;
  const inside = (x, y, k) => { if (g.circle) return hypot(x, y) < rx + k; const c = max(p.corner + k, 0.001), dx = abs(x) - (rx + k - c), dy = abs(y) - (ry + k - c); return hypot(max(dx, 0), max(dy, 0)) + min(max(dx, dy), 0) < c; };
  const plate = (w, h, d, x, y, z, o) => b.box(w, h, d, Object.assign({ at: [x, y, z + d / 2], mat: 'trim', bev: 0.006, back: false, shade: u => sh([u[0] + x, u[1] + y, 0]) }, o));
  const hy = vault ? [ry * 0.3, -ry * 0.3] : ry > 1.15 && !thin ? [ry * 0.68, 0, -ry * 0.68] : [ry * 0.58, -ry * 0.58], hh = vault ? 0.22 : thin ? 0.075 : 0.12;
  // levers round the edge: position, and the angle that points outwards
  const dogs = []; if (!wheel) { const c = clamp(p.corner, 0.05, min(rx, ry)), Y = ry - c * 0.6 - 0.09, X = rx - c * 0.6 - 0.09; for (const y of ry > 0.85 ? [Y, 0, -Y] : [Y, -Y]) dogs.push([rx, y, 0]); if (hy.every(y => abs(y) > 0.15)) dogs.push([-rx, 0, 180]); for (const x of X > 0.28 ? [X, -X] : [0]) dogs.push([x, ry, 90], ...(g.sill > lap + 0.1 ? [[x, -ry, -90]] : [])); } // none at the foot when the sill is too low for them
  const reach = p.locked ? lap + 0.075 : lap - 0.03, rods = wheel && !vault ? [[1, wy, 1], [-1, wy, 0]].concat(ry > 1.3 ? [[1, wy + ry * 0.52, 1], [1, wy - ry * 0.52, 1]] : []) : [];

  // what is fixed to the frame: hinge blocks, sockets for the bolts, wedges for the levers
  b.group([0, cy, 0], null, () => {
    for (const y of hy) for (const s of [1, -1]) { const h = hh * 0.55, yy = y + s * (hh + h) / 2 + s * 0.003; b.box(hr * 1.7, h, zp - FF, { at: [-ax, yy, (zp + FF) / 2], mat: 'frame', bev: 0.004 }); b.box(hr * 2.9, h * 1.25, 0.014, { at: [-ax, yy, FF + 0.007], mat: 'frame', bev: 0.003, back: false }); b.cyl(hr, h, b.seg(14, 8), { at: [-ax, yy, zp], mat: 'frame', bev: 0.005 }); b.cyl(hr * 0.55, 0.02, b.seg(10, 6), { at: [-ax, yy + s * (h / 2 + 0.008), zp], mat: 'metal', bev: 0.004 }); }
    if (vault) b.cyl(hr * 0.62, hy[0] - hy[1] - hh, b.seg(12, 7), { at: [-ax, 0, zp], mat: 'metal', bev: 0 });
    const socket = (x, y, w, h) => { b.box(w, h, zp + rz + 0.04 - FF, { at: [x, y, (zp + rz + 0.04 + FF) / 2], mat: 'frame', bev: 0.007, back: false }); b.stud(0.011, [x, y, zp + rz + 0.04], 'z', { mat: 'metal' }); };
    for (const [s, y, out] of rods) if (out) socket(rx + lap + 0.055, y, 0.075, 0.12); if (rods.length && !win) socket(0, ry + lap + 0.055, 0.12, 0.075);
    for (const [x, y, a] of dogs) b.group([x, y, FF], [0, 0, a], () => b.box(0.05, 0.07, zp + 0.018 - FF, { at: [lap + 0.05, 0, (zp + 0.018 - FF) / 2], mat: 'frame', bev: 0.005, back: false }));
  }, [sx, 1, 1]);

  b.moving('Door', [-sx * ax, 0, zp], [0, -p.open * sx, 0], () => b.group([sx * ax, cy, 0], null, () => {
    const k0 = -0.014, k1 = k0 - (tt - tf) * 0.12, back = vault ? 0.05 : dish; let plug;
    if (vault) { plug = []; const n = 3, d = (tt - tf) / n; for (let i = n; i > 0; i--) { const k = k0 - (i - 1) * rx * 0.055; plug.push({ P: O(k - v), z: -tf - d * i, s: 'metal', e: 1 }, { P: O(k), z: -tf - d * i + v, s: 'metal' }, { P: O(k), z: -tf - d * (i - 1), s: 'metal' }); } }
    else plug = [{ P: O(k1 - v), z: -tt, s: 'trim', e: 1 }, { P: O(k1), z: -tt + v, s: 'trim' }, { P: O(k0), z: -tf, s: 'door' }];
    const inner = vault ? -rx * 0.24 : k1 - 0.07, face = vault ? [{ P: O(-rx * 0.045), z: 0, s: 'door' }, { P: O(-rx * 0.06), z: -dish, s: 'trim' }, { P: O(-rx * 0.52), z: -dish, s: 'trim' }, { P: O(-rx * 0.535), z: 0.012, s: 'door', e: 1 }, { P: O(-rx * 0.55), z: 0.022, s: 'door' }, ...cap(b, O(-rx * 0.55), 0.022, 'door')] : [{ P: O(lap - rim), z: 0, s: 'door' }, { P: O(lap - rim - dish * 0.5), z: -dish, s: 'door' }, ...cap(b, O(lap - rim - dish * 0.5), -dish, 'door')];
    skin(b, [...cap(b, O(inner - 0.02), -tt + back, 'door', true), { P: O(inner - 0.02), z: -tt + back, s: 'door' }, { P: O(inner), z: -tt, s: 'door' }, ...plug, { P: O(lap), z: -tf, s: 'door' }, { P: O(lap), z: -v, s: 'door', e: 1 }, { P: O(lap - v), z: 0, s: 'door' }, ...face], { mat: 'door', shade: sh });
    skin(b, [{ P: O(0.012), z: -tf - 0.007 }, { P: O(lap - 0.014), z: -tf - 0.007 }, { P: O(lap - 0.014), z: -tf }], { mat: 'rubber' });

    // hinge straps
    for (const y of hy) { const e = vault ? rx * 0.36 : thin ? 0.16 : min(0.34, rx * 0.5), L = piv + lap + e, x = -ax + L / 2, z = 0.03; b.cyl(hr, hh, b.seg(14, 8), { at: [-ax, y, 0], mat: 'trim', bev: 0.005 }); plate(L, hh * 0.86, z, x, y, 0, { bev: 0.007 }); if (b.detail) for (let i = 0; i < (vault ? 4 : 2) && L - hh * (0.28 + i * 0.62) > hr * 1.5; i++) for (const s of [1, -1]) b.stud(hh * 0.1, [-ax + L - hh * (0.28 + i * 0.62), y + s * hh * 0.24, z], 'z', { mat: 'metal' }); }

    if (vault) {
      const n = 8, r = clamp(rx * 0.035, 0.018, 0.05), z = -dish + r + 0.008; for (let i = 0; i < n; i++) b.group([0, 0, 0], [0, 0, (i + 0.5) * 360 / n], () => { rod(b, rx * 0.42, 0, rx * 0.945, 0, z, r); b.box(rx * 0.1, r * 4.2, dish + r * 2, { at: [rx * 0.72, 0, r], mat: 'door', bev: 0.008, shade: () => 0.92 }); for (const s of [1, -1]) b.stud(r * 0.42, [rx * 0.72, s * r * 1.6, r * 2 + dish / 2], 'z', { mat: 'metal' }); });
      if (b.detail) { for (const [x, y] of along(O(lap / 2 - rx * 0.0225), b.detail > 1 ? 40 : 28)) if (x > -rx * 0.86 || abs(y) > ry * 0.5) b.stud(0.018, [x, y, 0], 'z', { mat: 'metal' }); for (const [x, y] of along(O(-rx * 0.585), 12)) b.stud(0.014, [x, y, 0.022], 'z', { mat: 'metal' }); }
      const m = [8, 12, 16][b.detail], d = (tt - tf) / 3, br = min(d * 0.32, 0.055), l = p.locked ? 0.1 : 0.03; for (let i = 0; i < m; i++) b.group([0, 0, -tf - d / 2], [0, 0, (i + 0.5) * 360 / m], () => { b.cyl(br, l + 0.05, b.seg(12, 7), { at: [rx + k0 + l / 2 - 0.025, 0, 0], rot: [0, 0, -90], mat: 'metal', bev: 0.008 }); });
    } else {
      // reinforcement of both faces; z is the height of a rib over the sunken panel
      const brace = (w, h, z, k) => { const O2 = { back: false }; if (p.face === 'ribs') { for (const s of [1, -1]) { const y = wy + s * ry * (win && s > 0 ? 0.36 : 0.44); plate(w * 2, thin ? 0.05 : 0.075, z, 0, y, 0, O2); } if (!thin && k) for (const s of [1, -1]) plate(0.06, h * 2, z * 0.92, s * w * 0.62, 0, 0, O2); }
        if (p.face === 'cross') for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const c = max(0, p.corner - 0.05) * 0.29, X = i * (w - c), Y = j * (h - c), x0 = i * gb * 0.3, y0 = wy + j * gb * 0.3, l = hypot(X - x0, Y - y0), t = thin ? 0.05 : 0.075; b.box(l - t * 0.3, t, z, { at: [(X + x0) / 2, (Y + y0) / 2, z / 2], rot: [0, 0, atan2(Y - y0, X - x0) * DEG], mat: 'trim', bev: 0.006, back: false, shade: u => sh([(X + x0) / 2, (Y + y0) / 2 + u[0] * j, 0]) }); } };
      const ws = min(W * 0.62, H * 0.26, 0.34), winY = min(ry * 0.68, H - ws * 0.42 - 0.03);
      b.group([0, 0, -dish], null, () => { brace(W, H, dish + 0.008); if (win) b.group([0, winY, 0], null, () => viewport(b, p.window, ws)); });
      b.group([0, 0, -tt + dish], null, () => { brace(rx + inner, ry + inner, dish * 0.95, true); if (win) b.group([0, winY, 0], null, () => viewport(b, p.window, min(ws, (rx + inner) * 1.1))); }, [1, 1, -1]);
      if (b.detail) for (const [x, y] of along(O(lap - rim * 0.5), round((rx + ry) * 4 / (thin ? 0.22 : 0.16)))) if (!hy.some(h => x < 0 && abs(y - h) < hh * 0.7) && !dogs.some(d => hypot(d[0] - x, d[1] - y) < 0.06) && !rods.some(r => x * r[0] > 0 && abs(y - r[1]) < 0.055) && !(wheel && abs(x) < 0.05)) b.stud(thin ? 0.007 : 0.012, [x, y, 0], 'z', { mat: 'metal' });

      if (wheel) {
        const r = 0.021, z = rz, guide = (x, y, turn) => b.box(turn ? 0.1 : 0.05, turn ? 0.05 : 0.1, z + 0.032, { at: [x, y, (z + 0.032) / 2], mat: 'trim', bev: 0.006, back: false }), E = rx + lap - rim / 2;
        plate(gb, gb, dish + 0.065, 0, wy, -dish, { mat: 'door', bev: 0.012 }); for (const x of [1, -1]) for (const y of [1, -1]) b.stud(0.012, [x * gb * 0.4, wy + y * gb * 0.4, 0.065], 'z', { mat: 'metal' }); b.cyl(gb * 0.3, 0.02, b.seg(18, 10), { at: [0, wy, 0.072], rot: [90, 0, 0], mat: 'trim', bev: 0.005 });
        const far = rods.length > 2, xl = min(W * 0.72, E - 0.13); for (const [s, y, out] of rods) { const x0 = y === wy ? gb * 0.45 : xl; rod(b, s * x0, y, s * (out ? rx + reach : E), y, z, r, 'metal', 0.004); guide(s * E, y); } if (far) { rod(b, xl, wy - ry * 0.52, xl, wy + ry * 0.52, z, r * 0.9); for (const y of [wy - ry * 0.52, wy, wy + ry * 0.52]) b.box(0.075, 0.075, 0.06, { at: [xl, y, z], mat: 'trim', bev: 0.01 }); }
        const F = ry + lap - rim / 2; rod(b, 0, wy - gb * 0.45, 0, -F, z, r); guide(0, -F, true); if (!win) { rod(b, 0, wy + gb * 0.45, 0, ry + reach, z, r, 'metal', 0.004); guide(0, F, true); }
      }
      for (const [x, y, a] of dogs) b.group([x, y, 0], [0, 0, a + (p.locked ? 0 : 72)], () => { b.cyl(0.026, 0.045, b.seg(12, 7), { at: [0, 0, 0.0225], rot: [90, 0, 0], mat: 'metal', bev: 0.005 }); b.box(0.1, 0.034, 0.02, { at: [0.045, 0, 0.032], mat: 'wheel', bev: 0.005 }); b.box(0.13, 0.024, 0.017, { at: [-0.075, 0, 0.05], rot: [0, 10, 0], mat: 'wheel', bev: 0.005 }); });
      if (!wheel) { const x = rx * 0.5, h = min(0.13, ry * 0.2); b.sweep([[x, wy - h, -dish], [x, wy - h, 0.03], [x, wy - h + 0.02, 0.05], [x, wy + h - 0.02, 0.05], [x, wy + h, 0.03], [x, wy + h, -dish]], 0.011, b.seg(8, 6), { mat: 'metal', up: [1, 0, 0] }); }

      // paint: number on the hinge side, stripes along the bottom
      if (p.num) { const x0 = wheel ? wr + 0.02 : -W * 0.35, w = W - x0, s = min(0.24, w * (wheel ? 0.64 : 0.52), ry * 0.24), x = wheel ? -(x0 + W) / 2 : p.face === 'cross' ? -W * 0.55 : 0, y = wheel ? wy + ry * 0.22 : wy + (p.face === 'cross' ? 0 : ry * 0.12); b.group([x, y, -dish + 0.003], null, () => b.digits(String(p.num).padStart(2, '0'), s, { mat: 'print' }), [sx, 1, 1]); }
      if (p.hazard === 'door' || p.hazard === 'both') { const h = min(0.15, ry * 0.14), c = max(0, p.corner - rim), y = -H + c * 0.45 + h / 2 + dish * 0.5 + 0.006, w = 2 * (W - c * 0.45 - dish * 0.5 - 0.006); stripeBoard(b, w, h, [0, y, -dish + 0.002]); }
    }
    // worn paint on the rim and on the panel
    const n = p.age ** 1.4 * [8, 34, 70][b.detail], E = along(O(vault ? lap - 0.03 : lap - 0.02), 400);
    flakes(b, q, round(n), 0.0022, () => { const e = q.pick(E), k = 1 - q.next() ** 2 * 0.03; return [e[0] * k, e[1] * k]; }, (x, y, r) => inside(x, y, lap - 0.004 - min(r, 0.016)) && r < 0.05);
    if (!vault) flakes(b, q, round(n * 0.6), -dish + 0.0048, () => [q.sym(W), lerp(-H, H, q.next() ** 1.5)], (x, y, r) => inside(x, y, lap - rim - dish - r)); else flakes(b, q, round(n * 0.3), 0.0242, () => [q.sym(rx * 0.42), q.sym(rx * 0.42)], (x, y, r) => hypot(x, y) + r < rx * 0.42);

    if (wheel) b.moving(vault ? 'VaultWheel' : 'Wheel', PS.apply(b.m, [0, wy, 0]), [0, 0, -p.turn], () => {
      if (vault) b.group([0, 0, 0.022], null, () => handwheel(b, wr, clamp(rx * 0.17, 0.1, 0.24), 5, true));
      else { b.group([0, 0, 0.08], null, () => handwheel(b, wr, 0.09, 4)); b.group([0, 0, -tt + dish], null, () => handwheel(b, min(wr, 0.2), 0.1, 3), [1, 1, -1]); }
    }, true);
  }, [sx, 1, 1]));
};

/* ---------- rolling cog ---------- */

const cog = (b, p, g, q) => {
  const { cy, Rp, Ro, hd, pitch, rack, travel } = g, n = p.teeth, dir = p.dir === 'left' ? -1 : 1, t = p.t, z0 = FF + 0.02, root = Rp - hd, x = travel * p.slide / 100, sh = dirt(b.seed, p.age, 0, cy), tau = PI * 2 / n, v = max(0.002, b.bev(0.014)), A = [];
  for (let i = 0; i < n; i++) { const a = -PI / 2 + i * tau; A.push([a - tau * 0.3, root], [a - tau * 0.16, Ro], ...(b.detail ? [[a, Ro]] : []), [a + tau * 0.16, Ro], [a + tau * 0.3, root], ...(b.detail > 1 ? [[a + tau * 0.4, root], [a + tau * 0.5, root], [a + tau * 0.6, root]] : [[a + tau * 0.5, root]])); }
  const Teeth = d => A.map(([a, r]) => [cos(a) * (r - d), sin(a) * (r - d)]), C = r => A.map(([a]) => [cos(a) * r, sin(a) * r]), r1 = root * 0.8, r2 = root * 0.4, dish = min(0.06, t * 0.3);
  b.moving('Door', [dir * x, cy, z0], [0, 0, -dir * x / Rp * DEG], () => {
    const mid = b.detail ? [{ P: C(root * 0.6), z: t - dish, s: 'trim' }] : []; skin(b, [...cap(b, C(r1), 0, 'door', true), { P: C(r1), z: 0, s: 'door' }, { P: Teeth(v), z: 0, s: 'door', e: 1 }, { P: Teeth(0), z: v, s: 'metal' }, { P: Teeth(0), z: t - v, s: 'metal', e: 1 }, { P: Teeth(v), z: t, s: 'door' }, { P: C(root * 0.96), z: t, s: 'door' }, { P: C(r1), z: t, s: 'door' }, { P: C(r1 - dish * 0.4), z: t - dish, s: 'trim' }, ...mid, { P: C(r2 + dish * 0.4), z: t - dish, s: 'door' }, { P: C(r2), z: t - 0.008, s: 'door', e: 1 }, { P: C(r2 - 0.012), z: t + 0.004, s: 'door' }, ...cap(b, C(r2 - 0.012), t + 0.004, 'door')], { mat: 'door', shade: sh, smooth: 28 });
    const m = max(4, round(n / 2)); for (let i = 0; i < m; i++) b.group([0, 0, 0], [0, 0, (i + 0.5) * 360 / m], () => { const l = r1 - r2 - 0.02; b.box(l, root * 0.1, dish * 0.85, { at: [(r1 + r2) / 2, 0, t - dish * 0.575], mat: 'door', bev: 0.008, back: false }); b.stud(0.02, [(r1 + r2) / 2, 0, t - dish * 0.15], 'z', { mat: 'metal' }); });
    if (p.hazard === 'door' || p.hazard === 'both') tape(b, k => PS.circle(root + k, b.seg(48, 24)), -root * 0.18, -root * 0.055, t + 0.002);
    if (b.detail) { for (const [a, r] of A.filter((_, i) => i % (A.length / n) === 2)) b.stud(0.018, [cos(a) * (r - hd), sin(a) * (r - hd), t], 'z', { mat: 'metal' }); for (const [u, w] of along(C(r2 * 0.86), 12)) b.stud(0.014, [u, w, t + 0.004], 'z', { mat: 'metal' }); }
    if (p.num) b.digits(String(p.num).padStart(2, '0'), r2 * 0.78, { at: [0, 0, t + 0.0065], mat: 'print' }); else b.cyl(r2 * 0.4, 0.05, b.seg(16, 9), { at: [0, 0, t + 0.02], rot: [90, 0, 0], mat: 'metal', bev: 0.01 });
    const c = p.age ** 1.4 * [8, 34, 70][b.detail]; flakes(b, q, round(c), t + 0.0045, () => { const a = q.range(0, PI * 2), r = lerp(r1, root, 1 - q.next() ** 2 * 0.95); return [cos(a) * r, sin(a) * r]; }, (u, w, r) => hypot(u, w) + r < root - 0.004 && hypot(u, w) - r > r1 + 0.004); flakes(b, q, round(c * 0.3), t + 0.0085, () => [q.sym(r2), q.sym(r2)], (u, w, r) => hypot(u, w) + r < r2 - 0.02);
  });
  // toothed rail on the floor, guide along the top and a post at its far end
  const a = -Ro * 0.7, e = travel + Ro * 0.7, L = e - a, m = dir * (a + e) / 2, zc = z0 + t / 2, base = rack - hd * 0.92, dd = t + 0.05; b.box(L, base, dd + 0.12, { at: [m, base / 2, zc], mat: 'frame', bev: 0.008, shade: () => 0.85 });
  for (let i = ceil(a / pitch); (i + 0.8) * pitch < e; i++) { const u = (i + 0.5) * pitch, h = hd * 1.8; b.extrude([[-pitch * 0.29, 0], [pitch * 0.29, 0], [pitch * 0.155, h], [-pitch * 0.155, h]], t * 0.94, { at: [dir * u, base - 0.001, zc], mat: 'metal', bev: 0.006, shade: k => lerp(0.62, 1, k[1] / h) }); }
  const y = cy + Ro + 0.015, h = 0.11, z = z0 + t + 0.035; b.box(L, h, z, { at: [m, y + h / 2, z / 2], mat: 'frame', bev: 0.01 }); b.box(L, h + hd * 0.9, 0.025, { at: [m, y + h / 2 - hd * 0.45, z + 0.0125], mat: 'frame', bev: 0.006 }); if (b.detail) for (let i = 0, k = round(L / 0.35); i < k; i++) b.stud(0.014, [m + L * ((i + 0.5) / k - 0.5), y + h / 2, z + 0.025], 'z', { mat: 'metal' });
  b.box(0.14, y + h, 0.12, { at: [dir * (e - 0.07), (y + h) / 2, -0.06], mat: 'frame', bev: 0.01, shade: u => dirt(b.seed + 9, p.age, 0, (y + h) / 2)(u) }); b.box(0.3, 0.03, 0.26, { at: [dir * (e - 0.07), 0.015, -0.06], mat: 'frame', bev: 0.006 });
};

/* ---------- sliding doors ---------- */

const sliding = (b, p, g, q) => {
  const { rx, ry, cy, lap, travel, twin } = g, t = p.t, z0 = FF + 0.015, y0 = cy - ry - 0.05, y1 = cy + ry + 0.09, H = y1 - y0, X = rx + lap, go = travel * p.slide / 100, amp = twin ? min(0.1, rx * 0.16) : 0, sh = dirt(b.seed, p.age, 0, y0);
  // the edge where two leaves meet steps in and out
  const Q = twin ? [[0, -1], [0.2, -1], [0.27, 1], [0.47, 1], [0.54, -1], [0.74, -1], [0.81, 1], [1, 1]] : [[0, 0], [1, 0]], edge = y => { const u = clamp(y / H, 0, 1); let i = 0; while (i < Q.length - 2 && Q[i + 1][0] < u) i++; return amp * lerp(Q[i][1], Q[i + 1][1], (u - Q[i][0]) / (Q[i + 1][0] - Q[i][0])); };
  const Y = Q.flatMap(([u], i) => { if (i === Q.length - 1) return [H]; const d = (Q[i + 1][0] - u) * H, n = max(1, ceil(d / [9, 0.26, 0.14][b.detail])); return Array.from({ length: n }, (_, j) => u * H + d * j / n); });
  /* Leaf from x = -X to end(y), which slides towards -x; k is -1 when it is drawn mirrored. */
  const leaf = (end, k, num) => {
    const nu = [1, 5, 10][b.detail], nv = Y.length - 1, v = max(0.001, b.bev(0.012)), hz = p.hazard === 'door' || p.hazard === 'both', w = clamp(rx * 0.2, 0.09, 0.18), inn = hz ? w + 0.03 : 0.05; // the front is a little smaller than the back: a bevel
    PS.sheet(b, nu, nv, (i, j, s) => { const y = Y[round(j * nv)], e = end(y); return [lerp(-X, e, i), y, s > 0 ? t : 0]; }, { mat: 'door', shade: sh, smooth: 25 });
    const rib = (x0, x1, y, h, d) => { const l = x1 - x0; if (l > 0.04) b.box(l, h, d, { at: [(x0 + x1) / 2, y, t + d / 2 - 0.001], mat: 'trim', bev: 0.008, back: false, shade: u => sh([u[0] + x0, u[1] + y, 0]) }); }, rows = [0.1, 0.37, 0.64, 0.905].map(u => u * H), d = 0.03;
    rib(-X + 0.02, -X + 0.1, H * 0.5, H * 0.96, d); for (const y of rows) { const e = min(end(y - 0.05), end(y + 0.05)) - inn; rib(-X + 0.1, e, y, 0.1, d); if (b.detail) for (const x of [-X + 0.16, e - 0.05]) b.stud(0.014, [x, y, t + d], 'z', { mat: 'metal' }); } if (b.detail) for (let i = 0; i < 7; i++) b.stud(0.013, [-X + 0.06, H * (0.06 + 0.88 * i / 6), t + d], 'z', { mat: 'metal' });
    const mx = (end(H / 2) - inn - X + 0.1) / 2; if (!twin && b.detail) rib(mx - 0.04, mx + 0.04, H * 0.235, H * 0.27 - 0.1, d);
    if (hz) { const a = 0.012, z = t + 0.002; for (let i = 0; i < nv; i++) b.decal([[end(Y[i]) - w, Y[i]], [end(Y[i]) - a, Y[i]], [end(Y[i + 1]) - a, Y[i + 1]], [end(Y[i + 1]) - w, Y[i + 1]]], { at: [0, 0, z], mat: 'hazard' }); const m = round(H / (w * 1.5)), s = H / m, up = w * 0.75, N = twin ? 3 : 1;
      for (let i = -1; i < m; i++) for (let j = 0; j < N; j++) { const f0 = j / N, f1 = (j + 1) / N, u = f => [clamp(i * s + up * f, 0, H), clamp(i * s + s / 2 + up * f, 0, H)], A = u(f0), B = u(f1), at = (f, y) => [end(y) - lerp(w, a, f), y], P = [at(f0, A[0]), at(f1, B[0]), at(f1, B[1]), at(f0, A[1])]; if (A[1] - A[0] > 0.002 || B[1] - B[0] > 0.002) b.decal(P.filter((c, e) => { const o = P[(e + 1) % 4]; return hypot(c[0] - o[0], c[1] - o[1]) > 1e-4; }), { at: [0, 0, z + 0.002], mat: 'ink' }); } }
    if (num && p.num) { const x0 = -X + 0.1, x1 = min(end(H * 0.44), end(H * 0.57)) - inn, s = min(H * 0.17, (x1 - x0) * 0.62); b.group([(x0 + x1) / 2, H * 0.505, t + 0.0025], null, () => b.digits(String(p.num).padStart(2, '0'), s, { mat: 'print' }), [k, 1, 1]); }
    flakes(b, q, round(p.age ** 1.4 * [6, 26, 56][b.detail]), t + 0.0058, () => { const y = q.next() ** 1.5 * H, e = end(y); return [q.chance(0.5) ? e - q.next() * 0.12 : q.range(-X, e), y]; }, (x, y, r) => y - r > 0.01 && y + r < H - 0.18 && x - r > -X + 0.1 && x + r < min(end(y - r), end(y + r), end(y)) - 0.004);
  };
  const G = 0.004; if (twin) { b.moving('DoorLeft', [-go, y0, z0], [0, 0, 0], () => leaf(y => edge(y) - G, 1, true)); b.moving('DoorRight', [go, y0, z0], [0, 0, 0], () => b.group([0, 0, 0], null, () => leaf(y => -edge(y) - G, -1, false), [-1, 1, 1])); }
  else { const d = p.dir === 'left' ? 1 : -1; b.moving('Door', [-d * go, y0, z0], [0, 0, 0], () => b.group([0, 0, 0], null, () => leaf(() => X, d, true), [d, 1, 1])); }
  // housing of the rollers, floor guide, posts at the ends
  const d = p.dir === 'left' ? -1 : 1, x0 = twin ? -X - travel - 0.03 : d > 0 ? -X - 0.03 : -X - travel - 0.03, x1 = twin ? -x0 : d > 0 ? X + travel + 0.03 : X + 0.03, L = x1 - x0, m = (x0 + x1) / 2, top = cy + ry, z = z0 + t + 0.085, hb = 0.25, yb = top + 0.05, sh2 = dirt(b.seed + 9, p.age, m, yb + hb / 2);
  b.box(L + 0.24, hb, z, { at: [m, yb + hb / 2, z / 2], mat: 'frame', bev: 0.015, shade: sh2 }); b.box(L + 0.24, 0.03, 0.02, { at: [m, yb + hb * 0.2, z + 0.009], mat: 'trim', bev: 0.004, back: false }); if (b.detail) for (let i = 0, k = round(L / 0.32); i < k; i++) b.stud(0.015, [m + L * ((i + 0.5) / k - 0.5), yb + hb * 0.62, z], 'z', { mat: 'metal' });
  b.box(L, 0.055, 0.03, { at: [m, 0.0275, z0 + t + 0.05], mat: 'metal', bev: 0.005 }); b.box(L, 0.016, z0 + t + 0.04, { at: [m, 0.008, (z0 + t + 0.04) / 2], mat: 'metal', bev: 0, shade: () => 0.7 });
  for (const s of [-1, 1]) b.box(0.12, yb, z * 0.94, { at: [m + s * (L / 2 + 0.06), yb / 2, z * 0.47], mat: 'frame', bev: 0.012, shade: u => dirt(b.seed + 11, p.age, s * 3, yb / 2)(u) });
  const mo = twin ? 0 : m; b.box(0.42, 0.16, z * 0.8, { at: [mo, yb + hb + 0.08, z * 0.42], mat: 'trim', bev: 0.015 }); for (const s of [1, -1]) b.cyl(0.06, 0.12, b.seg(14, 8), { at: [mo + s * 0.26, yb + hb + 0.085, z * 0.42], rot: [0, 0, 90], mat: 'metal', bev: 0.01 });
};

/* ---------- the prop ---------- */

const when = (c, f) => Object.assign(c, { when: f }), on = (c, ...t) => when(c, p => t.includes(p.type));
prop({
  id: 'bunkerdoor', name: 'Bunker door', cat: 'Doors', style: { wonk: 0, wear: 0, grad: 0.25, edge: 0.4 },
  params: [S('type', 'Type', { blast: 'Blast door', vault: 'Round vault door', bulkhead: 'Bulkhead door', gear: 'Rolling cog door', slide: 'Sliding blast door' }, 'blast'), on(S('leaves', 'Leaves', { single: 'Single', double: 'Double' }, 'double'), 'slide'),
    R('w', 'Opening width', 0.6, 5, 0.05, 1.2, 'm'), on(R('h', 'Opening height', 1, 5, 0.05, 2.1, 'm'), 'blast', 'bulkhead', 'slide'), when(R('sill', 'Sill height', 0.08, 0.6, 0.01, 0.1, 'm'), p => p.type !== 'gear'), on(R('corner', 'Corner radius', 0, 0.6, 0.01, 0.06, 'm'), ...BOXY), R('t', 'Door thickness', 0.06, 1, 0.01, 0.22, 'm'), on(R('teeth', 'Teeth', 8, 24, 1, 12), 'gear'),
    on(R('open', 'Open', 0, 150, 1, 0, '°'), ...HINGED), on(R('slide', 'Open', 0, 100, 1, 0, '%'), 'gear', 'slide'), on(S('side', 'Hinges', { left: 'On the left', right: 'On the right' }, 'left'), ...HINGED), when(S('dir', 'Opens to', { left: 'The left', right: 'The right' }, 'right'), p => p.type === 'gear' || (p.type === 'slide' && p.leaves === 'single')),
    on(S('lock', 'Lock', { wheel: 'Wheel and bolts', levers: 'Levers round the edge' }, 'wheel'), ...BOXY), on(T('locked', 'Bolts out', true), ...HINGED), when(R('turn', 'Wheel turn', 0, 360, 5, 0, '°'), p => p.type === 'vault' || (BOXY.includes(p.type) && p.lock === 'wheel')), on(S('face', 'Reinforcement', { ribs: 'Ribs', cross: 'Cross brace', plain: 'None' }, 'ribs'), ...BOXY), on(S('window', 'Window', { none: 'None', slit: 'Slit', round: 'Porthole' }, 'none'), ...BOXY),
    T('wall', 'Concrete wall', true), when(R('fw', 'Wall around the opening', 0.1, 2, 0.05, 0.5, 'm'), p => p.wall), R('depth', 'Wall thickness', 0.1, 1.5, 0.05, 0.45, 'm'), when(R('num', 'Number', 0, 99, 1, 7), p => p.type !== 'vault'), S('hazard', 'Warning stripes', { none: 'None', door: 'On the door', wall: 'Around the opening', both: 'Both' }, 'door'), T('lamp', 'Warning lamp', true), when(T('panel', 'Control panel', true), p => p.wall && !(p.type === 'slide' && p.leaves === 'double')), R('age', 'Wear and dirt', 0, 1, 0.05, 0.5)],
  looks: { type: {
    vault: { colors: { door: '#7f8a8d', trim: '#5d676b', frame: '#6a7377', wheel: '#b9bdbb' }, params: { w: 2.2, sill: 0.34, t: 0.55, depth: 0.7, hazard: 'none', age: 0.35 } },
    bulkhead: { colors: { door: '#a9aea4', trim: '#9aa096', frame: '#7f877f', wheel: '#a63d31' }, params: { w: 0.85, h: 1.7, sill: 0.3, corner: 0.28, t: 0.1, depth: 0.25, lock: 'levers', window: 'round', hazard: 'none', num: 0 } },
    gear: { colors: { door: '#8a7a4c', trim: '#5e5a4c', frame: '#5d6466' }, params: { w: 2.4, t: 0.35, depth: 0.6, num: 13 } },
    slide: { colors: { door: '#5c6e7c', trim: '#4e5d69', frame: '#575f64' }, params: { w: 2.6, h: 2.5, t: 0.16, num: 4 } }
  } },
  colors: { door: ['Door', '#66735f', 0.55, 0.3], trim: ['Ribs and straps', '#56624f', 0.55, 0.3], frame: ['Steel frame', '#626a6b', 0.55, 0.45], wall: ['Concrete', '#a09d92', 0.95], joint: ['Joints and cracks', '#6d6b62', 0.95], metal: ['Bolts and rods', '#a4a9aa', 0.35, 0.8], wheel: ['Wheel and levers', '#a63d31', 0.5, 0.2], rubber: ['Seal', '#262829', 0.9], hazard: ['Stripes, yellow', '#dba928', 0.65], ink: ['Stripes, black', '#26262a', 0.7], print: ['Number', '#e6e1cf', 0.7], glass: ['Glass', '#5d7476', 0.12, 0.1], shine: ['Glass glints', '#8fa4a4', 0.12, 0.1], worn: ['Chips and rust', '#74452a', 0.9], lamp: ['Lamp', '#ff5a36', 0.3, 0, 1.2], screen: ['Screen', '#6be3a4', 0.3, 0, 1] },
  make(b, p) {
    const g = measure(p), O = outline(b, g, BOXY.includes(p.type) ? p.corner : 0.02), q = b.fork(3), m = g.sill * 0.6, K = k => O(k).map(([x, y]) => { y += g.cy; return [x, y < m ? m * exp((y - m) / m) : y]; }); // a frame wider than the sill is squeezed above the floor
    if (p.wall) wall(b, p, g, K, b.fork(1)); lining(b, p, g, K);
    if (g.tape) tape(b, k => O(k).map(v => [v[0], v[1] + g.cy]), g.side + 0.03, g.side + g.tape, 0.004, v => v[1] > 0.02);
    if (p.type === 'gear') cog(b, p, g, q); else if (p.type === 'slide') sliding(b, p, g, q); else hinged(b, p, g, O, q);
    const side = p.type === 'gear' || p.type === 'slide' ? (p.dir === 'left' ? 1 : -1) : p.side === 'right' ? -1 : 1, px = side * (g.rx + g.side + g.tape + 0.17), py = min(1.3, g.Y - 0.3); // the panel is on the side the door does not swing or roll to
    if (g.panel) b.group([px, py, 0], null, () => keypad(b, g.Y - py - 0.02));
    if (p.lamp) { if (p.wall) b.group([0, g.lampY, 0], null, () => lamp(b)); else b.group([p.type === 'slide' ? 0.6 : 0, g.cy + g.ry + (HINGED.includes(p.type) ? g.fl : p.type === 'gear' ? g.over : 0.3), p.type === 'gear' || p.type === 'slide' ? 0.1 : -min(p.depth, 0.2) / 2], [-90, 0, 0], () => lamp(b)); }
  }
});
})();
