/* Locations: pieces of places to walk through. Tunnel, and what the sewer in props-sewer.js shares with it (PS.place).
 *
 * Everything that covers a wall or a floor is laid out flat, on a sheet with the coordinates u and v, and then put in place.
 * A sheet is { at(u, v, d), flip, lines }: at() returns the point d above the sheet, flip tells that a polygon that runs
 * counter-clockwise in (u, v) has to be turned round to face up, and lines are the v at which the sheet is folded.
 * Points on a sheet are lists [u, v, d, red, green, blue, m]: the color is a brightness and m the value of a mask.
 *
 * The tunnel runs along z. Its section is a path from the foot of the left wall over the crown to the foot of the right one,
 * and v on the wall is the distance along that path. Whatever changes with the seed fades out towards both ends (g.vary), so
 * tunnels with the same section fit each other end to end.
 */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, norm, add, sub, mul, cross } = PS, { fbm, smooth } = PS.nature;
const { min, max, sin, cos, PI, round, abs, sqrt, floor, ceil, hypot, atan2 } = Math, DEG = 180 / PI;
const when = (param, f) => Object.assign(param, { when: f });

/* ---------- flat polygons ---------- */

const pt = (u, v, d, k) => k && k.length ? [u, v, d, k[0], k[1], k[2]] : [u, v, d, k == null ? 1 : k, k == null ? 1 : k, k == null ? 1 : k];
const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
/* The part of a polygon where f(point) is not negative. New points get everything in between. */
const keep = (P, f) => {
  const D = P.map(f), out = []; if (D.every(x => x >= 0)) return P; if (D.every(x => x <= 0)) return [];
  P.forEach((p, i) => { const j = (i + 1) % P.length, q = P[j]; if (D[i] >= 0) out.push(p); if (D[i] * D[j] < 0) { const t = D[i] / (D[i] - D[j]); out.push(p.map((x, k) => lerp(x, q[k], t))); } });
  return out.length > 2 ? out : [];
};
/* A convex polygon without the part under a convex hole, as convex pieces. */
const without = (P, holes) => {
  let list = [P];
  for (const H of holes) list = list.flatMap(p => {
    const lo = [0, 1].map(a => min(...p.map(v => v[a]))), hi = [0, 1].map(a => max(...p.map(v => v[a]))); if (hi[0] <= H.lo[0] || lo[0] >= H.hi[0] || hi[1] <= H.lo[1] || lo[1] >= H.hi[1]) return [p];
    const out = []; let rest = p; for (let i = 0; i < H.P.length && rest.length; i++) { const a = H.P[i], c = H.P[(i + 1) % H.P.length], left = v => (c[0] - a[0]) * (v[1] - a[1]) - (c[1] - a[1]) * (v[0] - a[0]), o = keep(rest, v => -left(v)); if (o.length && area(o) > 1e-7) out.push(o); rest = keep(rest, left); }
    return rest.length && area(rest) > 1e-7 ? out : [p];
  });
  return list;
};
const hole = P => ({ P, lo: [0, 1].map(a => min(...P.map(v => v[a]))), hi: [0, 1].map(a => max(...P.map(v => v[a]))) });
const wider = (H, e) => hole(PS.inset(H.P, -e));
const inHole = (holes, u, v) => holes.some(H => H.P.every((a, i) => { const c = H.P[(i + 1) % H.P.length]; return (c[0] - a[0]) * (v - a[1]) - (c[1] - a[1]) * (u - a[0]) >= 0; }));
const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
const lines = (a, c, step) => { const n = max(1, round((c - a) / step)); return Array.from({ length: n + 1 }, (_, i) => lerp(a, c, i / n)); };

/* Collects the faces of one part. */
class Net {
  constructor() { this.V = []; this.F = []; this.K = []; this.map = new Map(); }
  v(p, k) { const id = p.map(x => round(x * 2e4)).join() + ',' + round(k[0] * 200) + ',' + round(k[2] * 200); let i = this.map.get(id); if (i == null) { i = this.V.length; this.map.set(id, i); this.V.push(p); this.K.push(k); } return i; }
  /* One face through points on a sheet. */
  face(f, P, s, e) {
    const v = P.map(p => this.v(f.at(p[0], p[1], p[2]), [p[3], p[4], p[5]])).filter((x, i, l) => x !== l[(i + 1) % l.length]); if (v.length < 3 || new Set(v).size < v.length || PS.len(PS.newell(this.V, v)) < 1e-6) return;
    this.F.push({ v: f.flip ? v.reverse() : v, s, e });
  }
  /* The same, cut where the sheet is folded. */
  put(f, P, s, e) {
    if (!f.lines) return this.face(f, P, s, e); const lo = min(...P.map(p => p[1])), hi = max(...P.map(p => p[1])); let rest = P;
    for (const y of f.lines) { if (y <= lo + 1e-5 || y >= hi - 1e-5) continue; const a = keep(rest, p => y - p[1]); if (a.length) this.face(f, a, s, e); rest = keep(rest, p => p[1] - y); }
    if (rest.length) this.face(f, rest, s, e);
  }
  out(b, mat, o) { if (this.F.length) b.push(this.V, this.F, Object.assign({ mat, smooth: 40, shade: this.K }, o)); }
}
/* Grid over a sheet with holes in it. o.d and o.k give the height and the brightness of a point, o.jog(i, j) moves points inside the grid by a part of a cell. */
const skin = (n, f, us, vs, holes, s, o) => {
  o = o || {}; const at = us.map((x, i) => vs.map((y, j) => {
    let u = x, v = y; if (o.jog && i && j && i < us.length - 1 && j < vs.length - 1) { const [a, c] = o.jog(i, j); u += a * min(x - us[i - 1], us[i + 1] - x); v += c * min(y - vs[j - 1], vs[j + 1] - y); }
    return pt(u, v, o.d ? o.d(u, v) : o.y || 0, o.k ? o.k(u, v) : 1);
  }));
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) for (const p of without([at[i][j], at[i + 1][j], at[i + 1][j + 1], at[i][j + 1]], holes)) n.face(f, p, s);
};
/* Triangles of a flat convex outline that may have points in the middle of its sides. None of them is without an area. */
const trim = P => {
  const out = [], L = P.slice(), ar = (a, c, e) => (c[0] - a[0]) * (e[1] - a[1]) - (c[1] - a[1]) * (e[0] - a[0]);
  while (L.length > 3) {
    let best = -1, top = 0; L.forEach((c, i) => {
      const a = L[(i + L.length - 1) % L.length], e = L[(i + 1) % L.length], A = ar(a, c, e); if (A < 1e-7) return;
      const m = A / max(hypot(c[0] - a[0], c[1] - a[1]), hypot(e[0] - c[0], e[1] - c[1]), hypot(e[0] - a[0], e[1] - a[1])) ** 2; if (m <= top || L.some(p => p !== a && p !== c && p !== e && ar(a, c, p) > -1e-9 && ar(c, e, p) > -1e-9 && ar(e, a, p) > -1e-9)) return;
      best = i; top = m;
    });
    if (best < 0) break; out.push([L[(best + L.length - 1) % L.length], L[best], L[(best + 1) % L.length]]); L.splice(best, 1);
  }
  if (L.length > 3 || ar(...L) > 1e-9) out.push(L); return out;
};
/* Lays the calm areas of a grid in large faces: blocks of cells that the layer covers completely and whose brightness is off by less than
 * `loose` when only their corners are left. A face keeps the corners of its neighbors on its sides, so there are no gaps. Returns done(i, j),
 * the cells that are taken care of. */
const merge = (n, f, us, vs, holes, at, s, loose) => {
  const nu = us.length, nv = vs.length, used = new Uint8Array(nu * nv), done = new Uint8Array(nu * nv), B = [], box = holes.filter(H => H.P.length !== 3), E = 1e-6;
  const calm = (i0, i1, j0, j1) => {
    const c = [at[i0][j0], at[i1][j0], at[i1][j1], at[i0][j1]];
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const p = at[i][j]; if (p[6] < 0) return false; const x = (us[i] - us[i0]) / (us[i1] - us[i0]), y = (vs[j] - vs[j0]) / (vs[j1] - vs[j0]); for (const k of [3, 5]) if (abs(lerp(lerp(c[0][k], c[1][k], x), lerp(c[3][k], c[2][k], x), y) - p[k]) > loose) return false; }
    return true;
  };
  const walk = (i0, i1, j0, j1) => {
    const H = box.find(H => H.lo[0] < us[i1] - E && H.hi[0] > us[i0] + E && H.lo[1] < vs[j1] - E && H.hi[1] > vs[j0] + E), one = i1 - i0 === 1 && j1 - j0 === 1;
    if (H && H.P.length === 4 && H.lo[0] < us[i0] + E && H.hi[0] > us[i1] - E && H.lo[1] < vs[j0] + E && H.hi[1] > vs[j1] - E) return;
    if (one || !H && calm(i0, i1, j0, j1)) { for (const i of [i0, i1]) for (const j of [j0, j1]) used[i * nv + j] = 1; if (!one) B.push([i0, i1, j0, j1]); return; }
    const on = (l, a, c, k) => { if (H) for (let i = a + 1; i < c; i++) if (abs(l[i] - H.lo[k]) < E || abs(l[i] - H.hi[k]) < E) return i; return 0; }, a = on(us, i0, i1, 0), c = a ? 0 : on(vs, j0, j1, 1);
    if (a || !c && i1 - i0 > 1 && (j1 - j0 === 1 || us[i1] - us[i0] > vs[j1] - vs[j0])) { const m = a || (i0 + i1) >> 1; walk(i0, m, j0, j1); walk(m, i1, j0, j1); } else { const m = c || (j0 + j1) >> 1; walk(i0, i1, j0, m); walk(i0, i1, m, j1); }
  };
  walk(0, nu - 1, 0, nv - 1);
  for (const [i0, i1, j0, j1] of B) {
    const P = [], go = (i, j) => { if (used[i * nv + j]) P.push(at[i][j]); };
    for (let i = i0; i < i1; i++) go(i, j0); for (let j = j0; j < j1; j++) go(i1, j); for (let i = i1; i > i0; i--) go(i, j1); for (let j = j1; j > j0; j--) go(i0, j);
    for (const p of without(P, holes)) for (const t of p.length > 4 ? trim(p) : [p]) n.face(f, t, s); for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) done[i * nv + j] = 1;
  }
  return (i, j) => done[i * nv + j];
};
/* Layer that covers a sheet only where mask(u, v) is above 0, with a ragged edge that goes down by o.edge. With o.merge, calm areas get
 * large faces: the brightness may then be off by that much. */
const film = (n, f, us, vs, holes, mask, s, o) => {
  const at = us.map(u => vs.map(v => { const m = mask(u, v); return [...pt(u, v, o.d ? o.d(u, v) : o.y, o.k ? o.k(u, v) : 1), abs(m) < 1e-5 ? 1e-5 : m]; })), done = o.merge ? merge(n, f, us, vs, holes, at, s, o.merge) : null;
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) {
    if (done && done(i, j)) continue; const c = [at[i][j], at[i + 1][j], at[i + 1][j + 1], at[i][j + 1]]; if (c.every(p => p[6] < 0)) continue;
    if (c.every(p => p[6] > 0)) { for (const p of without(c, holes)) n.face(f, p, s); continue; }
    for (const t of (i + j) % 2 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) {
      const P = keep(t.map(x => c[x]), p => p[6]); if (P.length < 3) continue; for (const p of without(P, holes)) n.face(f, p, s);
      if (o.edge) P.forEach((p, a) => { const q = P[(a + 1) % P.length]; if (abs(p[6]) > 1e-9 || abs(q[6]) > 1e-9 || inHole(holes, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) return; const low = x => [x[0], x[1], x[2] - o.edge, x[3] * 0.4, x[4] * 0.4, x[5] * 0.4]; n.face(f, [low(p), low(q), q, p], o.edgeSlot || s); });
    }
  }
};
/* Raised piece on a convex outline: a brick, a plate, a stone. o: d0, d1 bottom and top, bev, k, raw (follows no folds), lift (uneven top). */
const pad = (n, f, P, s, o) => {
  const m = P.length, k = o.k == null ? 1 : o.k, K = e => typeof k === 'number' ? k * e : k.map(x => x * e), c = [0, 1].map(a => P.reduce((t, p) => t + p[a], 0) / m), go = o.raw ? 'face' : 'put';
  let r = 1e9; P.forEach((a, i) => { const q = P[(i + 1) % m], l = hypot(q[0] - a[0], q[1] - a[1]) || 1; r = min(r, abs((q[0] - a[0]) * (c[1] - a[1]) - (q[1] - a[1]) * (c[0] - a[0])) / l); }); if (r < (o.least || 0.006)) return;
  const e = min(o.bev || 0, r * 0.6), top = !e ? P : m === 4 && o.square ? PS.inset(P, e) : P.map(p => [lerp(p[0], c[0], e / r), lerp(p[1], c[1], e / r)]), up = P.map(() => o.lift ? o.lift() : 0), ground = o.dark == null ? 0.5 : o.dark, mid = o.d1 - min(e, (o.d1 - o.d0) * 0.7);
  if (e && o.wall !== false) P.forEach((p, i) => { const j = (i + 1) % m, q = P[j]; n[go](f, [pt(p[0], p[1], o.d0, K(ground)), pt(q[0], q[1], o.d0, K(ground)), pt(q[0], q[1], mid + up[j], K(0.85)), pt(p[0], p[1], mid + up[i], K(0.85))], s); });
  P.forEach((p, i) => { const j = (i + 1) % m, q = P[j], a = top[i], z = top[j], y0 = e && o.wall !== false ? mid : o.d0, g = e && o.wall !== false ? 0.85 : ground; n[go](f, [pt(p[0], p[1], y0 + (y0 === mid ? up[i] : 0), K(g)), pt(q[0], q[1], y0 + (y0 === mid ? up[j] : 0), K(g)), pt(z[0], z[1], o.d1 + up[j], K(1)), pt(a[0], a[1], o.d1 + up[i], K(1))], o.side || s, e ? 1 : 0); });
  n[go](f, top.map((p, i) => pt(p[0], p[1], o.d1 + up[i], K(1))), s);
  if (o.under) n[go](f, P.map(p => pt(p[0], p[1], o.d0, K(0.7))).reverse(), s);
};
/* Rough stones that fill the rectangle [u0, u1, v0, v1]: cells round scattered points. */
const cobbles = (b, q, n, f, box, size, holes, o) => {
  const [u0, u1, v0, v1] = box, flat = o.flat || 1.45, nu = max(1, round((u1 - u0) / (size * flat))), nv = max(1, round((v1 - v0) / size)), du = (u1 - u0) / nu, dv = (v1 - v0) / nv, G = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) G.push([u0 + (i + 0.5 + (j % 2 ? 0.22 : -0.22) + q.sym(0.3)) * du, v0 + (j + 0.5 + q.sym(0.3)) * dv]);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const c = G[i * nv + j]; let P = rect(u0, u1, v0, v1);
    for (let a = max(0, i - 2); a <= min(nu - 1, i + 2); a++) for (let e = max(0, j - 2); e <= min(nv - 1, j + 2); e++) { if (a === i && e === j) continue; const g = G[a * nv + e], x = g[0] - c[0], y = g[1] - c[1], w = (g[0] * g[0] + g[1] * g[1] - c[0] * c[0] - c[1] * c[1]) / 2; if (P.length) P = keep(P, p => w - x * p[0] - y * p[1]); }
    P = P.filter((p, a) => { const z = P[(a + 1) % P.length]; return hypot(p[0] - z[0], p[1] - z[1]) > size * 0.05; }); if (P.length < 3) continue;
    const k = q.range(0.78, 1.14), tone = q.sym(0.05), s = q.chance(o.second == null ? 0.3 : o.second) ? o.slots[1] : o.slots[0];
    for (const p of without(P, holes)) pad(n, f, p, s, { d0: o.d0, d1: o.d1, bev: size * (o.round || 0.2), k: [k * (1 + tone), k, k * (1 - tone)], raw: true, dark: 0.42, wall: b.detail > 1, lift: () => -q.next() * o.rough, least: 0.012 });
  }
};
/* Rivet or bolt head on a sheet. */
const rivet = (b, n, f, u, v, d, r, k) => {
  if (!b.detail) return; const p = f.at(u, v, d), N = norm(sub(f.at(u, v, d + 0.01), p)), X = norm(cross(abs(N[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1], N)), Y = cross(N, X), m = b.detail > 1 ? 7 : 5, o = n.V.length;
  for (const [e, h] of [[r, -0.002], [r * 0.6, r * 0.55]]) for (let i = 0; i < m; i++) { const a = PI * 2 * i / m; n.V.push(add(p, add(mul(N, h), add(mul(X, cos(a) * e), mul(Y, sin(a) * e))))); n.K.push([k || 1, k || 1, k || 1]); }
  for (let i = 0; i < m; i++) { const j = (i + 1) % m; n.F.push({ v: [o + i, o + j, o + m + j, o + m + i] }); } n.F.push({ v: Array.from({ length: m }, (_, i) => o + m + i) });
};
/* Thin dark line along points on a sheet, wide in the middle. */
const crack = (b, n, f, P, w) => { b.canCrack = true; if (!b.cracks) return; const m = P.length - 1; for (let i = 0; i < m; i++) { const a = P[i], c = P[i + 1], l = hypot(c[0] - a[0], c[1] - a[1]) || 1, x = -(c[1] - a[1]) / l, y = (c[0] - a[0]) / l, W = j => w * (j && j < m ? 1 : 0.1); n.put(f, [pt(a[0] - x * W(i), a[1] - y * W(i), a[2]), pt(c[0] - x * W(i + 1), c[1] - y * W(i + 1), c[2]), pt(c[0] + x * W(i + 1), c[1] + y * W(i + 1), c[2]), pt(a[0] + x * W(i), a[1] + y * W(i), a[2])], undefined); } };

/* ---------- section ---------- */

/* Section w wide and h high over the floor, from `deep` under the floor. It is widest at the height c; under that the walls
 * curve back in by `curve` (0 is upright). c gives way where the arch would get too pointed or too flat. The path is folded into n equal pieces. */
const section = (w, h, deep, c, curve, n) => {
  c = clamp(c, max(0, h - w * 0.8), max(0, h - w * 0.18)); const rx = w / 2, ry = h - c, rl = max(ry, (c + deep) * 1.25), A = [], m = 240, low = y => -rx * lerp(1, sqrt(max(0, 1 - ((c - y) / rl) ** 2)), curve);
  for (let i = 0; i < m; i++) { const y = lerp(-deep, c, i / m); A.push([low(y), y]); } for (let i = 0; i <= m; i++) { const a = PI / 2 * i / m; A.push([-rx * cos(a), c + ry * sin(a)]); }
  for (let i = A.length - 2; i >= 0; i--) A.push([-A[i][0], A[i][1]]);
  const D = [0]; for (let i = 1; i < A.length; i++) D.push(D[i - 1] + hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1]));
  const all = D[D.length - 1], Q = []; for (let i = 0, j = 0; i <= n; i++) { const s = all * i / n; while (j < A.length - 2 && D[j + 1] < s) j++; const t = clamp((s - D[j]) / (D[j + 1] - D[j]), 0, 1); Q.push([lerp(A[j][0], A[j + 1][0], t), lerp(A[j][1], A[j + 1][1], t)]); }
  const dir = Q.slice(1).map((p, i) => { const x = p[0] - Q[i][0], y = p[1] - Q[i][1], l = hypot(x, y); return [y / l, -x / l]; }), M = Q.map((_, i) => { if (!i || i === n) return [1 / (i ? min(-0.6, dir[n - 1][0]) : max(0.6, dir[0][0])), 0]; const a = dir[max(0, i - 1)], e = dir[min(n - 1, i)], k = max(1.5, 1 + a[0] * e[0] + a[1] * e[1]); return [(a[0] + e[0]) / k, (a[1] + e[1]) / k]; });
  const f = { Q, n, c, top: h, all, step: all / n, folds: Array.from({ length: n + 1 }, (_, i) => all * i / n) };
  /* Point [x, y] at the distance s along the path, d further into the tunnel. */
  f.P = (s, d) => { const i = clamp(floor(s / f.step + 1e-9), 0, n - 1), t = s / f.step - i, x = lerp(Q[i][0] + M[i][0] * d, Q[i + 1][0] + M[i + 1][0] * d, t), y = lerp(Q[i][1] + M[i][1] * d, Q[i + 1][1] + M[i + 1][1] * d, t); return [x, max(y, -deep)]; };
  /* Distance along the path at which the left wall reaches the height y. */
  f.rise = (y, d) => { let a = 0, e = all / 2; for (let i = 0; i < 40; i++) { const m2 = (a + e) / 2; if (f.P(m2, d || 0)[1] < y) a = m2; else e = m2; } return (a + e) / 2; };
  f.left = (y, d) => f.P(f.rise(y, d), d || 0)[0];
  /* Lines from v0 to v1 at every fold, with others in between. */
  f.cuts = (v0, v1, step) => { const k = max(1, round(f.step / step)), L = [v0]; for (let i = 0; i <= n * k; i++) { const s = all * i / (n * k); if (s > v0 + f.step / k * 0.2 && s < v1 - f.step / k * 0.2 || i % k === 0 && s > v0 + 1e-4 && s < v1 - 1e-4) L.push(s); } L.push(v1); return L; };
  return f;
};

/* ---------- walls ---------- */

/* Finishes the inside of a tube. w: f section, S length of its path, z0, z1 its ends, I the sheet, holes, wide the holes for bricks and plates,
 * kind, size, damage, rust, marks, shade(z, s). */
const finish = (b, q, g, w) => {
  const { f, S: L, z0, z1, I, holes, wide, kind, shade } = w, k = b.detail, ar = L * (z1 - z0), sd = q.int(1, 9999), fine = max([0.3, 0.15, 0.09][k], sqrt(ar / [500, 2200, 5000][k])), us = lines(z0, z1, fine), vs = f.cuts(0, L, fine), n = new Net();
  const cr = new Net(), wander = (u, v, a, l, d) => { const P = [], m = 3 + k * 2; for (let i = 0; i <= m; i++) { if (u < z0 + 0.05 || u > z1 - 0.05 || v < 0.2 || v > L - 0.1 || inHole(wide, u, v) || kind === 'plaster' && bare(u, v) > -0.1) break; P.push([u, v, d]); a += q.sym(0.7); u += cos(a) * l / m; v += sin(a) * l / m; } if (P.length > 2) crack(b, cr, I, P, 0.003 + 0.0025 * k); };
  const cracks = (m, d) => { if (k) for (let i = 0; i < m; i++) wander(q.range(z0, z1), q.range(0.3, L), q.range(0, PI * 2), q.range(0.4, 1.3), d); };
  const bare = (u, v) => { const y = f.P(v, 0)[1] / f.top; return g.vary(u, v * 0.62, 0.3, sd + 3, 0.62, 3) * 0.85 + PS.noise(u * 5, v * 5, 1.5, sd + 4) * 0.13 + PS.noise(u * 12, v * 12, 1.5, sd + 5) * 0.08 + smooth(0.75, 0, y) * 0.5 - 0.2 - lerp(1.3, -1.35, w.damage); }; // above 0 where the plaster has come off
  if (kind === 'concrete') {
    skin(n, I, us, vs, holes, 'concrete', { k: shade }); n.out(b, 'concrete', { smooth: 60 });
    const j = new Net(), size = max(w.size, sqrt(ar / 60)), rows = max(1, round((L - w.s0) / size)), cols = max(1, round((z1 - z0) / (size * 1.4))), e = 0.006, strip = P => { for (const p of without(P.map(v => pt(v[0], v[1], 0.002, 1)), holes)) j.put(I, p, 'groove'); };
    if (w.marks) {
      for (let i = 1; i < rows; i++) { const v = w.s0 + (L - w.s0) * i / rows; strip(rect(z0, z1, v - e, v + e)); } for (let i = 1; i < cols; i++) { const u = lerp(z0, z1, i / cols); strip(rect(u - e, u + e, w.s0, L)); }
      if (k) for (let i = 0; i < rows; i++) for (let c = 0; c < cols; c++) for (const x of [0.2, 0.8]) for (const y of [0.25, 0.75]) { const u = lerp(z0, z1, (c + x) / cols), v = w.s0 + (L - w.s0) * (i + y) / rows; if (!inHole(wide, u, v)) j.face(I, PS.circle(0.018, 6).map(p => pt(u + p[0], v + p[1], 0.0025, 0.8)), 'groove'); }
    }
    j.out(b, 'groove', { over: true });
    if (w.damage) { const m = new Net(); film(m, I, us, vs, holes, (u, v) => bare(u, v) * (0.8 + w.damage * 0.2) - 0.32, 'spall', { y: 0.0032, k: (u, v) => mul(shade(u, v), 0.9 + PS.noise(u * 9, v * 9, 0.5, sd + 8) * 0.25) }); m.out(b, 'spall', { over: true, smooth: 60 }); }
    cracks(round(min(24, ar * (0.12 + w.damage * 0.5))), 0.0045);
  } else if (kind === 'rock') {
    const e = 0.22, U = lines(z0, z1, max(e * [1.5, 0.8, 0.5][k], fine)), W = f.cuts(0, L, max(e * [1.5, 0.8, 0.5][k], fine)), away = (u, v) => holes.reduce((m, H) => min(m, smooth(0, 0.3, hypot(max(H.lo[0] - u, 0, u - H.hi[0]), max(H.lo[1] - v, 0, v - H.hi[1])))), 1), D = (u, v) => { const x = g.vary(u, v * 1.1, 0.7, sd, 1.1, 3), c = smooth(0.16, 0, abs(g.vary(u, v * 1.7, 5.2, sd + 1, 0.9, 1))); return (x * 0.17 - c * 0.1 + PS.noise(u * 4.5, v * 4.5, 2.2, sd + 2) * 0.04 * g.fade(u) + 0.03) * away(u, v); };
    skin(n, I, U, W, holes, 'rock', { d: D, jog: () => [q.sym(0.42), q.sym(0.42)], k: (u, v) => mul(shade(u, v), clamp(0.98 + D(u, v) * 2.4, 0.45, 1.4)) }); n.out(b, 'rock', { smooth: 6 });
  } else if (kind === 'metal') {
    const back = -0.014, size = max(w.size, sqrt(ar / 110)), rows = max(1, round(L / (size * 0.85))), cols = max(1, round((z1 - z0) / size)), rv = new Net(), gap = max(0.13, 4 * ar / size / [1, 1300, 2000][k]), rr = 0.015;
    skin(n, I, [z0, z1], f.cuts(0, L, 9), holes, 'groove', { y: back }); n.out(b, 'groove', { smooth: 60 }); const m = new Net();
    for (let i = 0; i < rows; i++) for (let c = 0; c <= cols; c++) {
      const v0 = L * i / rows, v1 = L * (i + 1) / rows, off = i % 2 ? 0.5 : 0, u0 = max(z0, lerp(z0, z1, (c - off) / cols)), u1 = min(z1, lerp(z0, z1, (c + 1 - off) / cols)); if (u1 - u0 < 0.02) continue; const e = 0.004, t = q.range(0.86, 1.1);
      for (const P of without(rect(u0 + e, u1 - e, v0 + e, v1 - e), wide)) {
        const x = (P[0][0] + P[2][0]) / 2, y = (v0 + v1) / 2; pad(m, I, P, 'metal', { d0: back, d1: 0, bev: 0.007, k: mul(shade(x, y), t), square: P.length === 4, least: 0.02 });
      }
      const s = 0.045; for (const v of [v0 + s, v1 - s]) for (const u of lines(u0 + s, u1 - s, gap)) if (v < L && !inHole(wide, u, v)) rivet(b, rv, I, u, v, 0, rr); for (const u of [u0 + s, u1 - s]) for (const v of lines(v0 + s, v1 - s, gap).slice(1, -1)) if (!inHole(wide, u, v)) rivet(b, rv, I, u, v, 0, rr);
    }
    m.out(b, 'metal', { smooth: 35 }); rv.out(b, 'bolt', { smooth: 60 });
    if (w.rust) { // patches that hang from the seams and run down
      const seam = v => { const t = v / L * rows; return 1 - abs(t - round(t)) * 2; }, M = (u, v) => g.vary(u, v * 0.9, 0.3, sd + 21, 2.3, 3) * 0.75 + PS.noise(u * 7, v * 5, 0.5, sd + 22) * 0.22 + seam(v) ** 3 * 0.32 - lerp(1.15, -0.45, w.rust), r = new Net(), r2 = new Net(), kk = (u, v) => 0.95 + PS.noise(u * 9, v * 9, 0.5, sd + 23) * 0.25, F2 = max(fine * 0.75, 0.07), U = lines(z0, z1, F2), W = f.cuts(0, L, F2);
      film(r, I, U, W, wide, M, 'rust', { y: 0.0022, k: kk }); film(r2, I, U, W, wide, (u, v) => M(u, v) - 0.24, 'rustDark', { y: 0.0036, k: kk }); r.out(b, 'rust', { over: true, smooth: 60 }); r2.out(b, 'rustDark', { over: true, smooth: 60 });
    }
  } else { // bricks, plaster on bricks, blocks of stone
    const block = kind === 'stone', most = [500, 1500, 2600][k], flat = block ? 0.52 : 0.3, size = max(w.size, sqrt(ar / (most * flat * (kind === 'plaster' ? 1.6 : 1)))), top = kind === 'plaster' ? -0.014 : 0, back = top - (block ? 0.028 : 0.014), rows = max(1, round(L / (size * flat))), ch = L / rows, cols = max(1, round((z1 - z0) / size)), e = block ? 0.007 : 0.0055, m = new Net(), slots = block ? ['stone', 'stone2'] : ['brick', 'brick2'];
    const hidden = (u0, u1, v0, v1) => { if (kind !== 'plaster') return false; for (const x of [0, 0.25, 0.5, 0.75, 1]) for (const y of [0, 0.5, 1]) if (bare(lerp(u0, u1, x), lerp(v0, v1, y)) > -0.16) return false; return true; };
    skin(n, I, [z0, z1], f.cuts(0, L, 9), holes, 'mortar', { y: back }); n.out(b, 'mortar', { smooth: 60 });
    for (let i = 0; i < rows; i++) {
      const v0 = ch * i, v1 = v0 + ch, U = [z0]; if (block) { let u = z0; while (u < z1) { u += size * q.range(0.75, 1.35); if (z1 - u < size * 0.5) u = z1; U.push(u); } } else for (let c = i % 2 ? 0.5 : 1; c < cols - 0.01; c++) U.push(lerp(z0, z1, c / cols)); if (!block) U.push(z1);
      for (let c = 0; c < U.length - 1; c++) {
        const u0 = U[c], u1 = U[c + 1], x = (u0 + u1) / 2, y = (v0 + v1) / 2, dark = PS.noise(x * 1.1, i * 0.61, 0.5, sd + 31) + q.sym(0.45) > (block ? 0.35 : 0.52), t = q.range(0.82, 1.12), h = q.sym(0.05), out = q.next(), lost = kind !== 'plaster' && !block && q.chance(w.damage * 0.16) && v0 > w.s0 + ch; if (lost || hidden(u0, u1, v0, v1)) continue;
        const kk = shade(x, y).map((s, a) => lerp(1, s, 0.75) * t * (1 + (a ? a === 2 ? -h : 0 : h)));
        for (const P of without(rect(u0 + (c ? e : 0), u1 - (c < U.length - 2 ? e : 0), v0 + e, v1 - e), wide)) pad(m, I, P, dark ? slots[1] : slots[0], { d0: back, d1: top - (block ? out * 0.012 : out * out * 0.007 * (0.5 + w.damage)), bev: block ? 0.014 : 0.005, k: kk, raw: !block, square: P.length === 4, wall: k > 1 || block && k > 0, dark: 0.55 });
      }
    }
    m.out(b, slots[0], { smooth: 35 });
    if (kind === 'plaster') { const m2 = new Net(), F2 = min(fine, 0.12) * (ar > 60 ? sqrt(ar / 60) : 1); film(m2, I, lines(z0, z1, F2), f.cuts(0, L, F2), holes, (u, v) => -bare(u, v), 'concrete', { y: 0, edge: 0.03, k: shade }); m2.out(b, 'concrete', { smooth: 50 }); cracks(round(min(20, ar * 0.35)), 0.002); }
  }
  cr.out(b, 'groove', { over: true });
};
/* Cut through the wall at one end of a tube: the lining, then the rock round it. s is 1 at the front and -1 at the back.
 * w.seal closes the step between the two. */
const cap = (b, q, g, w, s) => {
  const { f, S: L, T: t, R: r, kind } = w, z = s > 0 ? w.z1 : w.z0, E = { at: (u, v, d) => { const p = f.P(u, -v); return [p[0], p[1], z + s * d]; }, flip: s < 0 }, n = new Net(), us = f.cuts(0, L, b.detail ? 0.2 : 9);
  if (kind === 'brick' || kind === 'plaster' || kind === 'stone') { // rings of bricks
    const st = kind === 'stone', rings = st ? 1 : max(1, round(t / 0.14)), rows = max(1, round(L / max(st ? 0.35 : 0.1, L / 160))); skin(n, E, f.cuts(0, L, 9), [0, t], [], 'mortar', { y: -0.012 });
    for (let j = 0; j < rings; j++) for (let i = 0; i < rows; i++) pad(n, E, rect(L * i / rows + 0.005, L * (i + 1) / rows - 0.005, t * j / rings + (j ? 0.005 : 0.016), t * (j + 1) / rings - 0.005), PS.noise(i * 0.9, j * 3.3, 0.5, 4) > 0.3 ? st ? 'stone2' : 'brick2' : st ? 'stone' : 'brick', { d0: -0.012, d1: 0, bev: 0.005, k: 0.92 + PS.noise(i * 3.7, j * 7.1, 0.5, 9) * 0.16, raw: true, wall: false });
    n.out(b, 'mortar', { smooth: 30 });
  } else { skin(n, E, us, [0, t * 0.5, t], [], kind === 'rock' ? 'rock' : 'concrete', { k: (u, v) => 0.8 + PS.noise(u * 2.3, v * 5, 0.5, 6) * 0.14 }); n.out(b, 'concrete'); }
  if (r) { const m = new Net(); if (w.seal) skin(m, { at: (u, v) => { const p = f.P(u, -t); return [p[0], p[1], z + s * v]; }, flip: s > 0 }, f.cuts(0, L, 9), [-0.06, -0.005], [], 'rock', { k: () => 0.5 }); skin(m, E, f.cuts(0, L, 9), [t, t + r], [], 'rock', { y: -0.05, k: () => 0.4 }); cobbles(b, q, m, E, [0, L, t, t + r], clamp(r * 0.6, 0.12, 0.3), [], { d0: -0.05, d1: 0, rough: 0.02, slots: ['rock', 'rock2'] }); m.out(b, 'rock', { smooth: 30 }); }
};
/* Outside of a tube: rough rock, or the plain back of the lining. */
const outside = (b, q, w, O, z0, z1, holes) => {
  const { f, S: L, R: r } = w, n = new Net();
  if (!r) { skin(n, O, lines(z0, z1, 0.4), f.cuts(0, L, 0.4), holes, 'concrete', { k: (u, v) => 0.85 + fbm(u, v, 0.5, 31, 2) * 0.2 }); n.out(b, 'concrete', { smooth: 60 }); return; }
  skin(n, O, lines(z0, z1, 0.4), f.cuts(0, L, 0.4), holes, 'rock', { y: 0.004, k: () => 0.4 }); cobbles(b, q, n, O, [z0, z1, 0, L], max(0.3, sqrt((z1 - z0) * L * (1 + w.f.all / 40) / (1.45 * [130, 330, 520][b.detail]))), holes, { d0: -0.02, d1: 0.085, rough: 0.05, slots: ['rock', 'rock2'] }); n.out(b, 'rock', { smooth: 30 });
};

/* ---------- ribs ---------- */

const RIBS = {
  channel: (w, d) => [[-w, -0.03], [w, -0.03], [w, d], [w * 0.68, d], [w * 0.62, d * 0.55], [-w * 0.62, d * 0.55], [-w * 0.68, d], [-w, d]],
  beam: (w, d) => { const t = d * 0.16, e = w * 0.16; return [[-w, -0.03], [w, -0.03], [w, t * 0.7], [e, t], [e, d - t], [w, d - t * 0.7], [w, d], [-w, d], [-w, d - t * 0.7], [-e, d - t], [-e, t], [-w, t * 0.7]]; },
  concrete: (w, d) => { const c = min(w, d) * 0.22; return [[-w, -0.03], [w, -0.03], [w, d * 0.5], [w * 0.82, d * 0.6], [w * 0.82, d - c], [w * 0.82 - c, d], [c - w * 0.82, d], [-w * 0.82, d - c], [-w * 0.82, d * 0.6], [-w, d * 0.5]]; }
};
/* Rib over the arc from s0 to s1 with its middle at z. Its plates stay within -end and end; zoom makes its mesh coarser. */
const rib = (b, q, f, I, z, s0, s1, kind, rw, rd, rust, feet, end, zoom) => {
  const O = RIBS[kind](rw / 2, rd), m = O.length, steel = kind !== 'concrete', vs = f.cuts(s0, s1, [9, 0.17, 0.1][b.detail] * zoom), V = [], K = [], F = [], sd = q.int(1, 9999), flat = steel ? 'iron' : 'ribstone', B = new Net(), pl = new Net();
  vs.forEach((s, i) => O.forEach((o, j) => { V.push(I.at(z + o[0], s, o[1])); const a = fbm(z + o[0] * 2.5, s * 1.7, o[1] * 3, sd, 3), h = PS.noise(o[0] * 20, s * 6, o[1] * 20, sd + 1), wet = 0.78 + 0.22 * smooth(0, 0.7, s), r = steel ? smooth(0.55 - rust * 1.15, 1.05 - rust * 1.15, a + h * 0.25 + 0.15) * (rust ? 1 : 0) : 0, e = (1 + (steel ? 0.12 : 0.2) * a + 0.09 * h) * wet * (o[1] > rd * 0.9 ? 1.08 : o[1] < rd * 0.7 ? 0.82 : 1); K.push([e * lerp(1, 1.5, r), e * lerp(1, 0.98, r), e * lerp(1, 0.76, r)]); }));
  for (let i = 0; i < vs.length - 1; i++) for (let j = 0; j < m; j++) { const J = (j + 1) % m; if (j) F.push({ v: [i * m + j, i * m + J, (i + 1) * m + J, (i + 1) * m + j] }); }
  F.push({ v: O.map((_, j) => m - 1 - j) }, { v: O.map((_, j) => (vs.length - 1) * m + j) }); b.push(V, F, { mat: flat, smooth: 34, shade: K });
  const L = s1 - s0, parts = max(1, round(L / 1.9)), slab = (u, v0, v1, d0, d1, s) => pad(pl, I, rect(max(z - u, -end), min(z + u, end), v0, v1), s, { d0, d1, bev: b.detail ? 0.006 : 0, k: 0.95, square: true, dark: 0.8, under: true }), deep = kind === 'beam' ? rd : rd * 0.55;
  if (steel) {
    for (let i = 1; i < parts; i++) { const s = s0 + L * i / parts, h = 0.16, u = rw * (kind === 'beam' ? 0.42 : 0.29); slab(u, s - h, s + h, deep - 0.002, deep + 0.014, 'iron'); for (const y of [-0.7, -0.25, 0.25, 0.7]) for (const x of [-0.55, 0.55]) rivet(b, B, I, z + u * x, s + h * y, deep + 0.014, clamp(rw * 0.05, 0.007, 0.018)); }
    if (b.detail) for (const s of lines(s0 + 0.12, s1 - 0.12, 0.32 * zoom)) if (!Array.from({ length: parts - 1 }, (_, i) => s0 + L * (i + 1) / parts).some(c => abs(c - s) < 0.22)) rivet(b, B, I, z, s, deep, clamp(rw * 0.055, 0.008, 0.02));
  } else if (b.detail) for (let i = 1; i < parts; i++) { const s = s0 + L * i / parts, j = new Net(), u = rw * 0.41; j.put(I, rect(z - u + 0.02, z + u - 0.02, s - 0.006, s + 0.006).map(p => pt(p[0], p[1], rd + 0.0015, 1)), 'groove'); j.out(b, 'groove', { over: true }); }
  if (feet[0]) { const e = rw * 0.62; slab(e, s0, s0 + 0.035, -0.02, rd * 1.35, steel ? 'iron' : 'ribstone'); if (steel) for (const x of [-0.7, 0.7]) rivet(b, B, { at: (u, v, d) => add(I.at(z + e * x, s0 + 0.035 + d, rd * 1.16), [u, 0, v]) }, 0, 0, 0, 0.016); }
  if (feet[1] === 'foot') { const e = rw * 0.62; slab(e, s1 - 0.035, s1, -0.02, rd * 1.35, steel ? 'iron' : 'ribstone'); if (steel) for (const x of [-0.7, 0.7]) rivet(b, B, { at: (u, v, d) => add(I.at(z + e * x, s1 - 0.035 - d, rd * 1.16), [u, 0, v]) }, 0, 0, 0, 0.016); }
  if (feet[1] === 'end') { const e = rw * 0.56, y = s1 - 0.03; slab(e, s1 - 0.16, y, -0.05, rd * 1.12, steel ? 'iron' : 'ribstone'); slab(e * 1.06, y, s1 + 0.012, -0.08, rd * 1.25, steel ? 'iron' : 'ribstone'); if (steel) for (const x of [-0.6, 0.6]) for (const d of [0.2, 0.75]) rivet(b, B, { at: (u, v, h) => add(I.at(z + e * x, s1 + 0.012 + h, rd * d), [0, 0, u]) }, 0, 0, 0, 0.014); }
  pl.out(b, flat, { smooth: 30 }); B.out(b, steel ? 'bolt' : 'ribstone', { smooth: 60 });
};
/* Parts of [a, c] outside the gaps, each a list [from, to]. */
const between = (a, c, gaps, least) => { let list = [[a, c]]; for (const [x, y] of gaps) list = list.flatMap(([p, r]) => y <= p || x >= r ? [[p, r]] : [[p, x], [y, r]]); return list.filter(([p, r]) => r - p > least); };

/* Oval lamp in a cage, L long. It stands on y = 0 and points up. */
const bulb = (b, L) => {
  const k = b.detail;
  b.cyl(0.5, 0.05, b.seg(14, 8), { at: [0, 0.025, 0], scale: [L * 0.8, 1, L * 1.25], mat: 'iron', bev: 0.012 }); PS.ball(b, 0.5, { seg: 14, from: 0, scale: [L * 0.6, L * 0.62, L], at: [0, 0.045, 0], mat: 'lamp', caps: false, rings: [2, 4, 6][k] });
  if (k) for (const y of [-0.28, 0, 0.28]) { const w = sqrt(1 - (y / 0.62) ** 2); b.sweep(lines(-90, 90, 30).map(a => [sin(a / DEG) * L * 0.37 * w, 0.045 + cos(a / DEG) * L * 0.36 * w, y * L * 1.6]), 0.006, 4, { mat: 'iron' }); } if (k) b.sweep(lines(-90, 90, 22).map(a => [0, 0.05 + cos(a / DEG) * L * 0.37, sin(a / DEG) * L * 0.56]), 0.006, 4, { mat: 'iron' });
};
/* What other places are built from. */
PS.place = { when, pt, area, keep, without, hole, rect, lines, Net, skin, film, pad, cobbles, rivet, finish, cap, outside, rib, between, bulb };

/* ---------- tunnel ---------- */

const semi = p => p.shape === 'semi', sided = p => p.side !== 'none', vented = p => p.vents > 0, ribbed = p => p.ribs !== 'none';
prop({
  id: 'tunnel', name: 'Tunnel', cat: 'Locations', style: { wonk: 0.5, wear: 0.4, tint: 0.4, grad: 0.12, edge: 0.25 },
  params: [S('shape', 'Shape', { semi: 'Half arc, open side', full: 'Full arc' }, 'semi'), R('l', 'Length', 1, 12, 0.5, 4, 'm'), R('w', 'Width', 1.5, 9, 0.1, 4.2, 'm'), R('h', 'Height', 1.8, 8, 0.1, 3.8, 'm'),
    R('spring', 'Widest at', 0, 60, 1, 40, '%'), R('curve', 'Lower wall curve', 0, 1, 0.05, 0.75), when(R('cut', 'Arc reach', 60, 165, 1, 118, '°'), semi), R('t', 'Wall thickness', 0.08, 0.6, 0.02, 0.16, 'm'), R('shell', 'Rock around', 0, 1, 0.05, 0.2, 'm'),
    S('wall', 'Walls', { concrete: 'Concrete', plaster: 'Plaster on bricks', brick: 'Bricks', stone: 'Stone blocks', metal: 'Metal plates', rock: 'Rough rock' }, 'plaster'), when(R('size', 'Brick or panel size', 0.16, 2, 0.02, 0.28, 'm'), p => p.wall !== 'rock' && (p.wall !== 'concrete' || p.marks)), when(T('marks', 'Panel joints', true), p => p.wall === 'concrete'),
    when(R('damage', 'Damage', 0, 1, 0.05, 0.4), p => ['concrete', 'plaster', 'brick'].includes(p.wall)), R('grime', 'Dirt', 0, 1, 0.05, 0.6),
    S('ribs', 'Ribs', { none: 'None', channel: 'Metal channel', beam: 'Metal beam', concrete: 'Concrete' }, 'channel'), when(R('ribn', 'Number of ribs', 1, 12, 1, 2), ribbed), when(S('ribat', 'Rib places', { ends: 'From end to end', inside: 'Away from the ends' }, 'ends'), p => ribbed(p) && p.ribn > 1), when(R('ribw', 'Rib width', 0.08, 0.6, 0.02, 0.26, 'm'), ribbed), when(R('ribd', 'Rib depth', 0.04, 0.5, 0.01, 0.14, 'm'), ribbed),
    S('floor', 'Ground', { concrete: 'Concrete', cobble: 'Cobblestones', brick: 'Bricks', metal: 'Metal plates', earth: 'Earth and gravel' }, 'concrete'), when(R('fsize', 'Slab or stone size', 0.12, 2, 0.02, 1.6, 'm'), p => p.floor !== 'earth'), when(R('reach', 'Ground reach', 0.2, 1.3, 0.05, 0.85), semi), R('fh', 'Ground thickness', 0.08, 0.6, 0.02, 0.22, 'm'), R('base', 'Rock under it', 0, 3, 0.1, 0.9, 'm'), when(R('broken', 'Broken edges', 0, 1, 0.05, 0.5), semi),
    R('water', 'Water', 0, 1, 0.05, 0), T('rails', 'Rails', false),
    S('side', 'Side tunnel', { none: 'None', open: 'Open', bars: 'With bars' }, 'none'), when(S('sidepos', 'Side tunnel in', { left: 'Left wall', right: 'Right wall', both: 'Both walls' }, 'left'), p => sided(p) && !semi(p)), when(R('sw', 'Side tunnel width', 0.5, 4, 0.1, 1.7, 'm'), sided), when(R('sh', 'Side tunnel height', 0.5, 4, 0.1, 2, 'm'), sided), when(R('sl', 'Side tunnel length', 0.2, 6, 0.1, 2, 'm'), sided), when(R('sz', 'Side tunnel position', -1, 1, 0.05, 0), sided),
    R('vents', 'Ceiling grates', 0, 4, 1, 0), when(R('vl', 'Grate length', 0.4, 2.5, 0.05, 1.2, 'm'), vented), when(R('vw', 'Grate width', 0.3, 1.5, 0.05, 0.7, 'm'), vented), when(R('va', 'Grate angle', 45, 90, 1, 74, '°'), vented), when(T('light', 'Daylight', true), vented),
    R('pipes', 'Pipes', 0, 4, 1, 0), R('lamps', 'Lamps', 0, 6, 1, 0), R('rust', 'Rust', 0, 1, 0.05, 0.5), R('rubble', 'Rubble', 0, 1, 0.05, 0)],
  looks: {
    wall: { concrete: { params: { size: 1.2 } }, stone: { params: { size: 0.6 } }, metal: { params: { size: 0.9 } } },
    floor: { cobble: { params: { fsize: 0.2 } }, brick: { params: { fsize: 0.26 } }, metal: { params: { fsize: 0.9 } } }
  },
  colors: {
    concrete: ['Concrete and plaster', '#8b9084', 0.93], spall: ['Broken concrete', '#6c6f66', 1], groove: ['Joints and cracks', '#45463f', 1], brick: ['Bricks', '#96705f', 0.92], brick2: ['Dark bricks', '#5b504a', 0.92], mortar: ['Mortar', '#5d574d', 1], stone: ['Stone blocks', '#8f8c80', 0.93], stone2: ['Second stone blocks', '#77756c', 0.93],
    metal: ['Metal plates', '#7c8e8e', 0.5, 0.35], rust: ['Rust', '#7f5543', 0.95], rustDark: ['Deep rust', '#574137', 1], iron: ['Metal ribs', '#5f605b', 0.6, 0.35], bolt: ['Bolts', '#8b8f8d', 0.45, 0.6], ribstone: ['Concrete ribs', '#a5a698', 0.93],
    slab: ['Concrete ground', '#b3b6a8', 0.92], cobble: ['Cobblestones', '#8a8b84', 0.9], cobble2: ['Second cobblestones', '#75736b', 0.9], paver: ['Ground bricks', '#8b6d5f', 0.92], paver2: ['Second ground bricks', '#6d574d', 0.92], deck: ['Ground plates', '#7b898b', 0.5, 0.4], earth: ['Earth', '#7b6b59', 0.98], pebble: ['Gravel', '#948f84', 0.95], bed: ['Under the ground', '#6d685e', 1],
    rock: ['Rock', '#72736a', 0.95], rock2: ['Second rock', '#5e5e55', 0.95], water: ['Water', '#4c625f', 0.08, 0.1], rail: ['Rails', '#8d8782', 0.35, 0.7], wood: ['Sleepers', '#5e4937', 0.95], pipe: ['Pipes', '#7a6053', 0.6, 0.35], lamp: ['Lamps', '#ffd99a', 0.4, 0, 1.6], light: ['Light on the ground', '#eef4ee', 0.8, 0, 0.35], sky: ['Daylight', '#e8f3f5', 0.8, 0, 1]
  },
  make(b, p) {
    const k = b.detail, q = b.fork(1), sd = q.int(1, 9999), half = semi(p), Z = p.l / 2, th = p.fh, F = p.base + th, t = p.t, r = p.shell, D = t + r;
    const f = section(p.w, p.h, th, p.h * p.spring / 100, p.curve, [14, 26, 40][k]);
    let S1 = f.all; if (half) { const c = f.c, a = p.cut / DEG; let lo = 0, hi = f.all; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, v = f.P(m, 0); if (atan2(max(0, v[1] - c), -v[0]) < a) lo = m; else hi = m; } S1 = lo; }
    const s0 = f.rise(0), g = {}, fade = z => smooth(0, 0.5, Z - abs(z)); g.fade = fade;
    /* Layered noise that is the same for every seed at both ends. */
    g.vary = (z, y, x, s, zoom, n) => { const w = fade(z); return (w < 1 ? fbm(0.37, y, x, 7, n) * (1 - w) : 0) + (w ? fbm(z * zoom, y, x, s, n) * w : 0); };
    /* Brightness of the wall: stains, streaks that run down, a damp foot. */
    const dirt = (sec, seed) => (u, v) => { const y = sec.P(v, 0)[1], a = g.vary(u, v * 0.7, 0.5, seed, 0.7, 4) * 0.42, c = PS.noise(u * 4.2, v * 0.5, 0.5, seed + 1) * 0.16 * fade(u), e = PS.noise(u * 13, v * 13, 0.5, seed + 2) * 0.07, m = 1 + (a + c + e - 0.42 * smooth(0.65, 0, y + a * 0.5) - 0.12) * p.grime; return [m * (1 - 0.03 * p.grime), m, m * (1 - 0.05 * p.grime)]; };
    const I = { at: (u, v, d) => { const x = f.P(v, d); return [x[0], x[1], u]; }, flip: true, lines: f.folds };
    /* The rock over the open edge of a half arc is broken off unevenly. */
    const ragged = z => half ? p.broken * fade(z) * PS.noise(z * 1.7, 0.5, 0.5, sd + 70) * 0.22 : 0;
    const O = { at: (u, v, d) => { const x = f.P(v + ragged(u) * smooth(S1 - 0.6, S1, v), -D - d); return [x[0], x[1], u]; }, flip: false, lines: f.folds };

    /* Openings: a side tunnel is an arch in z and y, a grate a rectangle on the wall. */
    const crown = half ? min(p.h, f.P(min(S1, f.all / 2), 0)[1]) : p.h, holes = [], outer = [], branches = [], vents = [], rw = p.ribw;
    if (sided(p)) {
      const sh = min(p.sh, crown * 0.74), hw = min(p.sw / 2, Z - 0.15), c = sh - min(hw, sh * 0.6), fb = section(hw * 2, sh, th, c, 0, [10, 16, 26][k]), z0 = clamp(p.sz, -1, 1) * max(0, Z - hw - 0.15), bt = min(0.14, t), br = r ? min(0.16, r) : 0; 
      const A = [[-hw, 0], ...fb.Q.filter(v => v[1] > 0.01), [hw, 0]];
      for (const s of half ? [-1] : p.sidepos === 'both' ? [-1, 1] : p.sidepos === 'left' ? [-1] : [1]) {
        const on = (out, d) => hole(A.map(v => { const e = out ? [v[0] * (1 + out / hw), v[1] > 0 ? v[1] * (1 + out / sh) : -out] : v, y = f.rise(e[1], d); return s < 0 ? [z0 - e[0], y] : [z0 + e[0], f.all - y]; }));
        holes.push(on(0, 0)); outer.push(on(bt * 0.5, -D)); branches.push({ s, z0, fb, hw, sh, bt, br, H: holes[holes.length - 1] });
      }
    }
    const doors = holes.slice(), sideTop = doors.length ? (branches[0].s < 0 ? doors[0].hi[1] : f.all - doors[0].lo[1]) : s0;
    if (p.vents) {
      const c = f.c, a = p.va / DEG; let lo = 0, hi = f.all / 2; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, v = f.P(m, 0); if (atan2(max(0, v[1] - c), -v[0]) < a) lo = m; else hi = m; }
      const vw = min(p.vw, (S1 - s0) * 0.3), cv = max(sideTop + vw / 2 + 0.22, min(lo, S1 - vw / 2 - 0.2)), n = min(p.vents, floor(p.l / 0.55)), vl = min(p.vl, p.l / n - 0.2); for (let i = 0; i < n && cv + vw / 2 < S1 - 0.08; i++) { const u = lerp(-Z, Z, (i + 0.5) / n), H = hole(rect(u - vl / 2, u + vl / 2, cv - vw / 2, cv + vw / 2)); vents.push(H); holes.push(H); outer.push(H); }
    }
    const trimW = 0.13, wide = [...doors.map(H => wider(H, trimW * 0.6)), ...vents.map(H => wider(H, 0.03))], W = { f, S: S1, s0, z0: -Z, z1: Z, I, holes, wide, kind: p.wall, size: p.size, damage: p.damage, rust: p.rust, marks: p.marks, T: t, R: r, shade: dirt(f, sd) };

    /* Free edge of the ground in a half arc; it draws back further down. y counts from the bottom. */
    const foot = f.left(0), inX = y => f.left(clamp(y - F, -th, 0)), X0 = min(...lines(0, f.all / 4, f.step / 6).map(v => f.P(v, -D)).filter(v => v[1] < 0.001 - th).map(v => v[0])), X1 = half ? max(foot + 0.5, foot + p.w * p.reach) : -X0;
    const edge = (z, y) => { if (!half) return X1; const w = fade(z), dep = p.base ? (1 - clamp(y / F, 0, 1)) * min(p.base, 1.2) * 0.4 : 0, a = lerp(PS.noise(0.5, y * 1.3, 0.5, 3), fbm(z * 0.9, y * 0.9, 0.5, sd + 60, 3), w), e = (PS.noise(z * 4.3, 0.5, 0.5, sd + 65) * 0.13 + PS.noise(z * 11, 0.5, 0.5, sd + 66) * 0.05) * w; return X1 + p.broken * (a * 0.3 + e - dep * (0.7 + 0.5 * a)); };

    b.group([0, F, 0], null, () => {
      finish(b, q, g, W); cap(b, b.fork(2), g, W, 1); cap(b, b.fork(3), g, W, -1); outside(b, q, W, O, -Z, Z, outer);
      if (half) { // the open edge, from the lining to the rock
        const n = new Net(), E = { at: (u, v, d) => { const s = S1 + ragged(u) * smooth(0, 1, v / D), x = f.P(s, -v), y = f.P(s + 0.1, -v), l = hypot(y[0] - x[0], y[1] - x[1]); return [x[0] + (y[0] - x[0]) / l * d, x[1] + (y[1] - x[1]) / l * d, u]; }, flip: true };
        skin(n, E, lines(-Z, Z, [0.4, 0.14, 0.09][k]), r ? [0, t * 0.5, t, t + r * 0.5, D + 0.02] : [0, t * 0.5, t], [], 'concrete', { d: (u, v) => v > 0.001 && v < D ? PS.noise(u * 5, v * 9, 0.5, sd + 71) * 0.035 * p.broken * fade(u) : 0, k: (u, v) => 0.86 + PS.noise(u * 4, v * 9, 0.5, sd + 72) * 0.2 });
        for (const x of n.F) { let v = 0; for (const i of x.v) { const P = n.V[i], y = f.P(S1, 0); v += hypot(P[0] - y[0], P[1] - y[1]); } if (v / x.v.length > t) x.s = 'rock'; else if (p.wall === 'brick' || p.wall === 'stone') x.s = p.wall === 'brick' ? 'brick' : 'stone'; } n.out(b, 'concrete', { smooth: 30 });
      }
      side(); grates(); ribs(); fittings(); ground();
    });
    under(); b.foot = [0, 0];

    /* ---------- openings ---------- */
    function side() {
      for (const B of branches) b.group([0, 0, B.z0], [0, B.s < 0 ? 90 : -90, 0], () => { // here the side tunnel runs along z, and the main one is in front
        const { fb, hw, sh, bt, br } = B, far = -(p.w / 2 + D + p.sl), nearIn = y => f.left(clamp(y, -th, sh + 0.2), 0), nearOut = y => f.left(clamp(y, -th, sh + 0.5), -D) + 0.14, z1 = foot, fit = (near, z, y) => lerp(far, near(y), (z - far) / (z1 - far));
        const Ib = { at: (u, v, d) => { const x = fb.P(v, d); return [x[0], x[1], fit(nearIn, u, x[1])]; }, flip: true, lines: fb.folds }, Ob = { at: (u, v, d) => { const x = fb.P(v, -bt - br - d); return [x[0], x[1], fit(nearOut, u, x[1])]; }, flip: false, lines: fb.folds };
        const deep = dirt(fb, sd + 200 + B.s), w = { f: fb, S: fb.all, s0: fb.rise(0), z0: far, z1, I: Ib, holes: [], wide: [], kind: p.wall === 'rock' ? 'rock' : 'concrete', size: 1.2, damage: 0.15, rust: 0, marks: false, T: bt, R: br, shade: (u, v) => mul(deep(clamp(u, -Z, Z) * 0.4, v), lerp(0.62, 1, smooth(far, z1, u))) };
        if (w.kind === 'rock') { const at = Ib.at; Ib.at = (u, v, d) => at(u, v, d * smooth(0, 0.4, z1 - u)); }
        finish(b, q, { fade: () => 1, vary: (z, y, x, s, zoom, n) => fbm(z * zoom, y, x, s, n) }, w); cap(b, q, g, w, -1); outside(b, q, w, Ob, far, z1, []);
        const n = new Net(), Fl = { at: (u, v, d) => [u, d, fit(nearIn, v, 0)], flip: true }, dark = (u, v) => lerp(0.6, 1, smooth(far, z1, v)) * (0.95 + fbm(u * 1.5, v * 1.5, 0.5, sd + 81, 3) * 0.2);
        skin(n, Fl, lines(-hw - 0.02, hw + 0.02, [0.6, 0.25, 0.15][k]), lines(far, z1 + 0.02, [0.6, 0.25, 0.15][k]), [], 'slab', { k: dark });
        const e = fb.P(0, -bt - br)[0], E = { at: (u, v, d) => [u, v, far + 0.003 - d], flip: true }, U = { at: (u, v, d) => [u, -th - d, v], flip: false }; n.face(E, rect(-hw, hw, -th, 0).map(v => pt(v[0], v[1], 0, 0.8)), 'slab'); n.face(U, rect(e, -e, far, foot - D * 0.5).map(v => pt(v[0], v[1], 0, 0.6)), r ? 'rock' : 'slab'); n.out(b, 'slab', { smooth: 60 });
        if (ribbed(p)) { const rn = max(1, round((z1 - far) / 0.85)), sw = clamp(rw * 0.35, 0.05, 0.12); for (let i = 0; i < rn; i++) rib(b, q, fb, Ib, lerp(far, z1, (i + (i ? 0.5 : 0.08)) / rn) + sw / 2, w.s0, fb.all - w.s0, p.ribs === 'concrete' ? 'concrete' : 'beam', sw, min(0.07, p.ribd), p.rust, [false, ''], 1e9, 1.3); }
        if (p.pipes && k) { const y = min(sh * 0.45, 1), a = fb.P(fb.rise(y), 0.12), rr = 0.035; b.sweep([[a[0], a[1], far + 0.01], [a[0], a[1], fit(nearIn, z1 - 0.12, y)]], rr, b.seg(8, 5), { mat: 'pipe' }); }
        if (p.side === 'bars') {
          const zb = min(...[0, 0.25, 0.5, 0.75, 1].map(x => nearIn(x * sh))) - 0.06, m = max(2, round(hw * 2 / 0.17)), rr = 0.013, c = fb.c, up = x => abs(x) >= hw ? 0 : c + (sh - c) * sqrt(max(0, 1 - (x / hw) ** 2)), rusty = v => { const a = smooth(0.2, 0.8, PS.noise(v[0] * 5, v[1] * 3, B.z0, sd + 90) + p.rust * 0.9 - 0.2); return [lerp(1, 1.6, a), lerp(1, 0.95, a), lerp(1, 0.7, a)]; };
          for (let i = 1; i < m; i++) { const x = lerp(-hw, hw, i / m), y = up(x) + 0.01; b.sweep([[x, 0, zb], [x, y * 0.5, zb], [x, y, zb]], rr, b.seg(6, 5), { mat: 'iron', shade: rusty }); }
          for (const y of [0.12, 0.5, 0.82].map(v => v * sh)) { const x = y < c ? hw : hw * sqrt(max(0, 1 - ((y - c) / (sh - c)) ** 2)); b.box(x * 2 + 0.02, 0.035, 0.012, { at: [0, y, zb + rr], mat: 'iron', bev: 0.002 }); }
        }
      });
      for (const B of branches) { // surround of the opening
        const A = B.H.P, m = A.length, n = new Net(), out = wider(B.H, trimW).P, brick = ['brick', 'plaster', 'stone'].includes(p.wall), slot = { brick: 'brick', plaster: 'brick', stone: 'stone', metal: 'iron', rock: 'ribstone', concrete: 'concrete' }[p.wall], low = B.s < 0 ? s0 : f.all - s0, y = v => B.s < 0 ? max(v, low) : min(v, low), L = [0], d1 = 0.028;
        for (let i = 1; i < m; i++) L.push(L[i - 1] + hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1])); const all = L[m - 1], cnt = brick ? max(6, round(all / (p.wall === 'stone' ? 0.32 : 0.13))) : (m - 1) * 2;
        const on = (P, s) => { let i = 0; while (i < m - 2 && L[i + 1] < s) i++; const x = clamp((s - L[i]) / (L[i + 1] - L[i]), 0, 1); return [lerp(P[i][0], P[i + 1][0], x), y(lerp(P[i][1], P[i + 1][1], x))]; }, V = brick ? lines(0, all, all / cnt) : L.flatMap((s, i) => i < m - 1 ? [s, (s + L[i + 1]) / 2] : [s]);
        for (let i = 0; i < V.length - 1; i++) {
          const g0 = brick ? 0.006 : 0, a = V[i] + g0, c = V[i + 1] - g0, P = [on(A, a), on(out, a), on(out, c), on(A, c)], kk = brick ? q.range(0.82, 1.1) : 0.96; if (area(P) < 0) P.reverse(); if (abs(area(P)) < 1e-5) continue;
          if (brick) pad(n, I, P, q.chance(0.25) ? slot + '2' : slot, { d0: -0.03, d1: d1 + q.next() * 0.008, bev: 0.006, k: kk, dark: 0.55, wall: false }); else pad(n, I, P, slot, { d0: -0.03, d1, k: kk, dark: 0.7 });
        }
        n.out(b, slot, { smooth: 40 });
      }
    }
    function grates() {
      const n = new Net(), m = new Net(), sky = new Net(), B = new Net(), lit = new Net(), e = 0.07;
      for (const H of vents) {
        const [u0, v0] = H.lo, [u1, v1] = H.hi, deep = -(D - 0.02), bars = max(2, round((u1 - u0) / 0.16)), cross2 = max(1, round((v1 - v0) / 0.45)), bw = 0.022, dep = [-0.075, -0.03];
        H.P.forEach((a, i) => { const c = H.P[(i + 1) % 4]; n.put(I, [pt(...a, 0, 0.95), pt(...c, 0, 0.95), pt(...c, -D, 0.75), pt(...a, -D, 0.75)], r ? 'spall' : 'concrete'); });
        for (const P of [rect(u0 - e, u1 + e, v0 - e, v0), rect(u0 - e, u1 + e, v1, v1 + e), rect(u0 - e, u0, v0, v1), rect(u1, u1 + e, v0, v1)]) pad(m, I, P, 'iron', { d0: -0.02, d1: 0.022, bev: 0.004, square: true, dark: 0.7, wall: false });
        for (let i = 1; i < bars; i++) { const u = lerp(u0, u1, i / bars); pad(m, I, rect(u - bw / 2, u + bw / 2, v0, v1), 'iron', { d0: dep[0], d1: dep[1], under: true, dark: 0.8 }); } for (let i = 1; i <= cross2; i++) { const v = lerp(v0, v1, i / (cross2 + 1)); pad(m, I, rect(u0, u1, v - bw * 0.6, v + bw * 0.6), 'iron', { d0: dep[1] - 0.012, d1: dep[1] + 0.008, under: true, dark: 0.8 }); }
        for (const [x, y] of H.P) rivet(b, B, I, x + (x > u0 ? e : -e) / 2, y + (y > v0 ? e : -e) / 2, 0.022, 0.013);
        if (p.light) { // a bright sky, and the gaps between the bars on the ground
          sky.put(I, H.P.map(v => pt(...v, deep, 1)), 'sky');
          for (let i = 0; i < bars; i++) for (let j = 0; j <= cross2; j++) {
            const a = bw * 0.9, P = rect(lerp(u0, u1, i / bars) + a, lerp(u0, u1, (i + 1) / bars) - a, lerp(v0, v1, j / (cross2 + 1)) + a, lerp(v0, v1, (j + 1) / (cross2 + 1)) - a).map(v => { const x = I.at(v[0], v[1], 0), run = x[1]; return pt(x[0] + run * 0.1 * (half ? 1 : 0.4), x[2] + run * 0.06, 0, 1); });
            let G = area(P) < 0 ? P.reverse() : P; for (const c of [v => v[0] - foot - 0.02, v => (half ? edge(v[1], F) : -foot) - 0.03 - v[0], v => Z - 0.02 - v[1], v => v[1] + Z - 0.02]) if (G.length) G = keep(G, c);
            if (G.length) lit.G = (lit.G || []).concat([G]);
          }
        }
      }
      n.out(b, 'concrete', { smooth: 30 }); m.out(b, 'iron', { smooth: 30 }); B.out(b, 'bolt', { smooth: 60 }); sky.out(b, 'sky'); g.lit = lit.G || [];
    }

    /* ---------- ribs, pipes, lamps ---------- */
    function ribPlaces() { if (!ribbed(p)) return []; const n = min(p.ribn, max(1, floor(p.l / (rw * 1.15)))), e = Z - rw / 2; return Array.from({ length: n }, (_, i) => n === 1 ? 0 : p.ribat === 'ends' ? lerp(-e, e, i / (n - 1)) : lerp(-Z, Z, (i + 0.5) / n)); }
    function ribs() {
      const at = ribPlaces(), zoom = max(1, sqrt(at.length * S1 / 45)); for (const z of at) {
        const gaps = holes.map((H, i) => [H, i < doors.length ? trimW : 0.075]).filter(([H, e]) => H.lo[0] - e < z + rw / 2 && H.hi[0] + e > z - rw / 2).map(([H, e]) => [H.lo[1] - e, H.hi[1] + e]), end = half ? S1 + min(0.16, p.w * 0.04) : f.all - s0;
        for (const [a, c] of between(s0 + (half ? -min(0.06, th * 0.5) : 0), end, gaps, 0.25)) rib(b, q, f, I, z, a, c, p.ribs, rw, p.ribd, p.rust, [a < s0 + 0.01 && !half, c !== end ? '' : half ? 'end' : 'foot'], Z, zoom);
      }
    }
    function fittings() {
      const zs = ribPlaces(), proud = zs.length ? p.ribd : 0, top = min(half ? S1 - 0.25 : f.all / 2 - 0.2, vents.length ? vents[0].lo[1] - 0.15 : 1e9), from = max(sideTop + trimW + 0.12, s0 + (f.all / 2 - s0) * 0.42), rr = clamp(p.w * 0.013, 0.03, 0.09), C = new Net();
      const rusty = v => { const a = smooth(0.35, 0.8, fbm(v[0] * 3, v[1] * 3, v[2] * 1.6, sd + 95, 3) + p.rust - 0.35), e = 0.95 + PS.noise(v[0] * 7, v[1] * 7, v[2] * 4, sd + 96) * 0.12; return [e * lerp(1, 1.35, a), e * lerp(1, 0.9, a), e * lerp(1, 0.68, a)]; };
      let s = from, last = from; for (let i = 0; i < p.pipes; i++) {
        const e = rr * [1.25, 0.8, 1, 0.65][i], sp = s + e; if (sp + e > top) break; s = sp + e + 0.05; last = s; const d = proud + e + 0.03, x = f.P(sp, d), gaps = vents.filter(H => H.hi[1] + 0.1 > sp && H.lo[1] - 0.1 < sp).map(H => [H.lo[0], H.hi[0]]), sides = b.seg(10, 6);
        for (const [a, c] of between(-Z, Z, gaps, 0.2)) { b.sweep(lines(a, c, 0.35).map(z => [x[0], x[1], z]), e, sides, { mat: 'pipe', shade: rusty }); const m = floor((c - a) / 1.6); for (let j = 1; j <= m; j++) { const z = lerp(a, c, (j - 0.35) / m) + i * 0.13; if (z > c - 0.1) continue; b.sweep([[x[0], x[1], z - 0.03], [x[0], x[1], z + 0.03]], e * 1.4, sides, { mat: 'pipe', shade: rusty }); } }
        for (const z of proud ? zs : lines(-Z + 0.2, Z - 0.2, 1.2)) { if (abs(z) > Z - 0.02) continue; pad(C, I, rect(z - 0.02, z + 0.02, sp - e - 0.03, sp + e + 0.03), 'iron', { d0: 0, d1: proud + 0.03, dark: 0.9 }); b.sweep([[x[0], x[1], z - 0.02], [x[0], x[1], z + 0.02]], e * 1.14, sides, { mat: 'iron' }); }
      }
      C.out(b, 'iron', { smooth: 30 });
      if (!p.lamps) return; const sl = clamp(p.pipes ? last + 0.24 : lerp(from, top, 0.55), s0 + 0.5, max(s0 + 0.5, half ? S1 - 0.2 : f.all / 2)), n = p.lamps, L = clamp(p.w * 0.05, 0.12, 0.24), N = norm([...sub([...f.P(sl, 0.1), 0], [...f.P(sl, 0), 0])]), done = [];
      for (let i = 0; i < n; i++) {
        let z = lerp(-Z, Z, (i + 0.5) / n); for (const y of zs) if (abs(y - z) < rw / 2 + L * 0.75) z = y + (z < y || y > Z - 1 ? -1 : 1) * (rw / 2 + L * 0.8); if (abs(z) > Z - L * 0.7 || done.some(y => abs(y - z) < L * 1.4) || holes.some(H => H.lo[0] - 0.1 < z + L && H.hi[0] + 0.1 > z - L && H.lo[1] - 0.1 < sl + L * 0.5 && H.hi[1] + 0.1 > sl - L * 0.5)) continue; done.push(z);
        b.group([...f.P(sl, -0.004), z], [0, 0, atan2(-N[0], N[1]) * DEG], () => bulb(b, L)); // y points into the tunnel
      }
      if (done.length) { const y = sl + L * 0.4 + 0.05 < (half ? S1 : f.all) - 0.05 ? sl + L * 0.4 + 0.02 : sl, a = f.P(y, 0.014), gaps = [...vents.filter(H => H.hi[1] + 0.1 > y && H.lo[1] - 0.1 < y).map(H => [H.lo[0] - 0.08, H.hi[0] + 0.08]), ...zs.map(z => [z - rw / 2 + 0.01, z + rw / 2 - 0.01])]; for (const [c, e] of between(-Z, Z, gaps, 0.06)) b.sweep([[a[0], a[1], c], [a[0], a[1], e]], 0.011, 5, { mat: 'groove' }); } // cable from lamp to lamp
    }

    /* ---------- ground ---------- */
    function ground() {
      const kind = p.floor, sunk = { cobble: 0.045, brick: 0.022, metal: 0.014 }[kind] || 0, x0 = foot - min(0.05, t * 0.5), x1 = half ? X1 : -x0, ar = (x1 - x0) * p.l, G = { at: (u, v, d) => [u + (half ? (edge(v, F) - X1) * smooth(max(foot + 0.2, X1 - 0.9), X1, u) : 0), d, v], flip: true };
      const fine = max([0.35, 0.16, 0.1][k], sqrt(ar / [400, 1700, 4000][k])), us = lines(x0, x1, fine), vs = lines(-Z, Z, fine), stain = (u, v) => { const a = g.vary(v, u * 0.8, 0.5, sd + 41, 0.8, 4), e = PS.noise(u * 11, v * 11, 0.5, sd + 42) * 0.07 * fade(v), m = 1 + (a * 0.32 + e - 0.22 * smooth(0.5, 0, u - foot) - (half ? 0 : 0.22 * smooth(0.5, 0, -foot - u))) * (0.25 + 0.75 * p.grime); return [m, m, m * (1 - a * 0.08)]; };
      const hill = (u, v) => kind === 'earth' ? (fbm(u * 1.1, v * 1.1, 0.5, sd + 43, 3) * 0.06 - 0.02) * fade(v) * (half ? smooth(0, 0.3, X1 - u) : 1) : 0, n = new Net(), size = p.fsize, top = new Net(), B = new Net(), mark = new Net();
      skin(n, G, us, vs, [], kind === 'earth' ? 'earth' : sunk ? 'bed' : 'slab', { d: (u, v) => sunk ? -sunk : hill(u, v), k: sunk ? () => 0.62 : stain }); n.out(b, 'slab', { smooth: 60 });
      if (kind === 'concrete') {
        const e = 0.007, nz = round(p.l / size), nx = round((x1 - x0) / size), line = P => mark.face(G, P.map(v => pt(...v, 0.002, 1)), 'groove'), seg = lines(x0, x1, 0.3), sv = lines(-Z, Z, 0.3); if (nz > 1) for (let i = 1; i < min(nz, 40); i++) { const z = lerp(-Z, Z, i / nz); for (let j = 0; j < seg.length - 1; j++) line(rect(seg[j], seg[j + 1], z - e, z + e)); } if (nx > 1) for (let i = 1; i < min(nx, 40); i++) { const x = lerp(x0, x1, i / nx); for (let j = 0; j < sv.length - 1; j++) line(rect(x - e, x + e, sv[j], sv[j + 1])); }
        if (k) for (let i = 0, m = round(min(12, ar * (0.15 + p.damage * 0.4))); i < m; i++) { let u = q.range(foot + 0.2, x1 - 0.1), v = q.range(-Z + 0.1, Z - 0.1), a = q.range(0, PI * 2); const l = q.range(0.4, 1.2), P = []; for (let j = 0; j < 6; j++) { if (u < foot + 0.05 || u > x1 - 0.02 || abs(v) > Z - 0.03) break; P.push([u, v, 0.003]); a += q.sym(0.7); u += cos(a) * l / 6; v += sin(a) * l / 6; } if (P.length > 2) crack(b, mark, G, P, 0.0055); }
      } else if (kind === 'cobble') cobbles(b, q, top, G, [x0, x1, -Z, Z], max(size, sqrt(ar / [200, 700, 1100][k])), [], { d0: -sunk, d1: 0, rough: 0.008, flat: 1.15, round: 0.17, slots: ['cobble', 'cobble2'] });
      else if (kind === 'brick') {
        const s = max(size, sqrt(ar / (0.46 * [250, 1000, 1700][k]))), rows = max(1, round(p.l / (s * 0.46))), cols = max(1, round((x1 - x0) / s)), e = 0.005; for (let i = 0; i < rows; i++) for (let c = 0; c <= cols; c++) { const o = i % 2 ? 0.5 : 0, u0 = max(x0, lerp(x0, x1, (c - o) / cols)), u1 = min(x1, lerp(x0, x1, (c + 1 - o) / cols)), z = -Z + p.l * i / rows; if (u1 - u0 < 0.03) continue; const h = q.range(0.82, 1.12); pad(top, G, rect(u0 + e, u1 - e, z + e, z + p.l / rows - e), q.chance(0.25) ? 'paver2' : 'paver', { d0: -sunk, d1: -q.next() * 0.005, bev: 0.007, k: stain((u0 + u1) / 2, z).map(x => x * h), square: true, dark: 0.5, wall: k > 1 }); }
      } else if (kind === 'metal') {
        const s = max(size, sqrt(ar / 60)), rows = max(1, round(p.l / s)), cols = max(1, round((x1 - x0) / s)), e = 0.004, dx = (x1 - x0) / cols, dz = p.l / rows, bar = new Net(), gap = max(0.12, sqrt(ar / 500));
        for (let i = 0; i < rows; i++) for (let c = 0; c < cols; c++) {
          const u = x0 + dx * c, z = -Z + dz * i, h = q.range(0.88, 1.08); pad(top, G, rect(u + e, u + dx - e, z + e, z + dz - e), 'deck', { d0: -sunk, d1: 0, bev: 0.006, k: stain(u + dx / 2, z + dz / 2).map(x => x * h), square: true });
          for (const x of [0.05, 0.95]) for (const y of [0.05, 0.5, 0.95]) rivet(b, B, G, u + dx * x, z + dz * y, 0, 0.012); if (k) for (let a = 1, m = floor(dx / gap); a < m; a++) for (let y = 1, l = floor(dz / gap); y < l; y++) { const X = u + dx * a / m, Y = z + dz * y / l, L = gap * 0.24, w = L * 0.22, v = (a + y) % 2 ? 1 : -1; if (half && X > x1 - 0.12) continue; bar.face(G, [[-L, -L * v], [-w * 0.6, w * v * 0.6 - 0], [L, L * v], [w * 0.6, -w * v * 0.6]].map(o => [X + o[0], Y + o[1]]).map(o => pt(o[0], o[1], 0.004, 1.12)).sort((m1, m2) => atan2(m1[1] - Y, m1[0] - X) - atan2(m2[1] - Y, m2[0] - X)), 'deck'); }
        }
        bar.out(b, 'deck', { over: true }); if (p.rust) { const m = new Net(), M = (u, v) => fbm(u * 1.4, v * 1.4, 0.5, sd + 45, 3) + PS.noise(u * 7, v * 7, 0.5, sd + 46) * 0.2 - lerp(1.1, -0.3, p.rust); film(m, G, us, vs, [], M, 'rust', { y: 0.0025, k: (u, v) => 0.95 + PS.noise(u * 9, v * 9, 0.5, sd + 47) * 0.25 }); m.out(b, 'rust', { over: true, smooth: 60 }); }
      } else if (k) { const s = new PS.nature.Soup(); for (let i = 0, m = min(round(ar * 34), [0, 700, 1400][k]); i < m; i++) { const u = q.range(foot + 0.02, x1 - 0.04), v = q.sym(Z - 0.08), e = q.range(0.01, 0.034) * (i % 9 ? 1 : 1.7), c = q.range(0.75, 1.15); PS.nature.blob(s, add(G.at(u, v, hill(u, v)), [0, e * 0.15, 0]), [e * 1.2, e * 0.75, e], c, { seg: 5, rings: 3, seed: i, amp: 0.5, slot: i % 4 ? 'pebble' : 'earth' }); } s.N.length = 0; s.push(b, 'pebble', { smooth: 30 }); }
      top.out(b, { cobble: 'cobble', brick: 'paver', metal: 'deck' }[kind], { smooth: 35 }); mark.out(b, 'groove', { over: true }); B.out(b, 'bolt', { smooth: 60 });

      // daylight that falls through the grates, on top of whatever lies there
      if (g.lit.length) { const m = new Net(), cells = kind === 'earth' ? 0.14 : 9; for (const P of g.lit) { const lo = [0, 1].map(a => min(...P.map(v => v[a]))), hi = [0, 1].map(a => max(...P.map(v => v[a]))), U = lines(lo[0], hi[0], cells), V = lines(lo[1], hi[1], cells); for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < V.length - 1; j++) { let c = P; for (const h of [v => v[0] - U[i], v => U[i + 1] - v[0], v => v[1] - V[j], v => V[j + 1] - v[1]]) if (c.length) c = keep(c, h); if (c.length) m.face(G, c.map(v => pt(v[0], v[1], hill(v[0], v[1]) + (kind === 'earth' ? 0.012 : 0.0045), 1)), 'light'); } } m.out(b, 'light', { over: true, smooth: 60 }); }
      if (p.water) { const m = new Net(), lvl = lerp(-1.15, 1.25, p.water), M = (u, v) => lvl + fbm(u * 0.75, v * 0.75, 0.5, sd + 51, 3) * 0.9 - PS.noise(u * 4, v * 4, 0.5, sd + 52) * 0.06 - (half ? smooth(0.35, 0, X1 - u) * 1.2 : 0); film(m, G, us, vs, [], M, 'water', { d: (u, v) => kind === 'earth' ? max(0.006, hill(u, v) + 0.006) : 0.0065, k: (u, v) => 0.95 + PS.noise(u * 1.5, v * 1.5, 0.5, sd + 53) * 0.12 }); m.out(b, 'water', { over: true, smooth: 80 }); }
      if (p.rails) {
        const a = foot + (ribbed(p) ? p.ribd : 0), c = half ? X1 - 0.12 - 0.15 * p.broken : -a, mid = (a + c) / 2, gauge = min(1.435, (c - a) * 0.56), s = clamp(gauge / 1.435, 0.35, 1), w = min(gauge * 1.55, (c - a) * 0.94), n2 = max(1, round(p.l / (0.62 * max(0.6, s)))), O = [[-0.065, 0], [0.065, 0], [0.065, 0.018], [0.013, 0.04], [0.013, 0.1], [0.036, 0.112], [0.036, 0.145], [-0.036, 0.145], [-0.036, 0.112], [-0.013, 0.1], [-0.013, 0.04], [-0.065, 0.018]].map(v => [v[0] * s, v[1] * s]), hs = 0.09 * s;
        for (let i = 0; i < n2; i++) { const z = lerp(-Z, Z, (i + 0.5) / n2); b.box(w * q.range(0.96, 1), hs + 0.04, 0.22 * s, { at: [mid + q.sym(0.015), hs / 2 - 0.02, z], rot: [0, q.sym(1.4), 0], mat: 'wood', tint: q.sym(1), bev: 0.012 }); for (const x of [-1, 1]) if (k) b.box(0.2 * s, 0.014, 0.14 * s, { at: [mid + x * gauge / 2, hs + 0.006, z], mat: 'iron', bev: 0.002 }); }
        for (const x of [-1, 1]) b.extrude(O, p.l, { at: [mid + x * gauge / 2, hs + 0.012, 0], mat: 'rail', bev: 0, smooth: 25 });
      }
      if (p.rubble) for (let i = 0, m = round((6 + ar * 1.6) * p.rubble * [0.6, 1, 1.4][k]); i < min(m, 130); i++) {
        const big = q.chance(0.15), s = (big ? q.range(0.09, 0.17) : q.range(0.025, 0.08)) * clamp(p.w / 4, 0.7, 1.3), right = !half && q.chance(0.5), far = q.next() ** 2.2 * (x1 - foot) * 0.8 + s, u = right ? -foot - far : foot + far, v = q.sym(Z - max(s, 0.12) - 0.02), H = []; if (u > x1 - s - 0.05) continue; for (let j = 0; j < 9; j++) { const a = q.range(0, PI * 2), y = q.range(-0.6, 1), o = sqrt(1 - y * y); H.push([cos(a) * o, y, sin(a) * o, s * q.range(0.6, 0.95)]); } for (const v2 of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) H.push([...v2, s]); H.push([0, -1, 0, s * 0.45]);
        const brick = ['brick', 'plaster'].includes(p.wall) && q.chance(0.55); if (brick) b.box(0.2 * q.range(0.5, 1), 0.075, 0.1, { at: G.at(u, v, 0.035 + hill(u, v)), rot: [q.sym(8), q.range(0, 180), q.sym(8)], mat: q.chance(0.3) ? 'brick2' : 'brick', bev: 0.008, tint: q.sym(1) }); else b.hull(H, { at: G.at(u, v, s * 0.42 + hill(u, v)), size: s * 3, mat: { stone: 'stone', rock: 'rock', brick: 'mortar' }[p.wall] || 'concrete', tint: q.sym(1), smooth: 20 });
      }

      // cut faces of the ground
      const slot = kind === 'earth' ? 'earth' : sunk ? 'bed' : 'slab', y0 = -th, y1 = -sunk, m = new Net(), vy = lines(y0, y1, k ? 0.07 : 9), sh = (u, v) => 0.8 + fbm(u * 2.5, v * 6, 0.5, 61, 2) * 0.16;
      for (const s of [1, -1]) skin(m, { at: (u, v, d) => { const y = v + F, a = inX(y) - 0.008; return [lerp(a, half ? edge(s * Z, y) : -a, u), v, s * (Z - 0.003)]; }, flip: s < 0 }, lines(0, 1, k ? 0.05 : 0.5), vy, [], slot, { k: sh });
      if (half) skin(m, { at: (u, v, d) => [edge(-u, v + F) + d, v, -u], flip: false }, vs, vy, [], slot, { d: (u, v) => v > y0 + 0.01 && v < y1 - 0.01 ? PS.noise(u * 6, v * 8, 0.5, sd + 63) * 0.045 * p.broken * fade(u) : 0, k: (u, v) => 0.84 + PS.noise(u * 5, v * 7, 0.5, sd + 64) * 0.2 });
      m.out(b, slot, { smooth: 28 });
    }
    function under() {
      const n = new Net(), H = p.base, zl = lines(-Z, Z, 0.4); skin(n, { at: (u, v, d) => [lerp(X0, half ? edge(v, 0) : X1, u), 0, v], flip: false }, [0, 1], zl, [], H ? 'rock' : 'slab', { k: () => 0.55 });
      if (H) {
        const size = max(0.27, sqrt((p.l * 2 + (X1 - X0) * 2) * H / (1.45 * [90, 260, 420][k]))), c = { d0: -0.05, d1: 0, rough: 0.025, slots: ['rock', 'rock2'] }, back = (f2, a, e) => skin(n, f2, lines(a, e, 0.3), lines(0, H, 0.3), [], 'rock', { y: -0.05, k: () => 0.4 });
        for (const s of [1, -1]) { const f2 = { at: (u, v, d) => { const x = (s > 0 ? u : X0 + X1 - u); return [lerp(X0, half ? edge(s * Z, v) : X1, (x - X0) / (X1 - X0)), v, s * (Z + d)]; }, flip: false }; back(f2, X0, X1); cobbles(b, b.fork(s > 0 ? 4 : 5), n, f2, [X0, X1, 0, H], size, [], c); }
        for (const s of [1, -1]) { const f2 = { at: (u, v, d) => s > 0 ? [(half ? edge(-u, v) : X1) + d + 0.03, v, -u] : [X0 - d - 0.03, v, u], flip: false }; back(f2, -Z, Z); cobbles(b, q, n, f2, [-Z, Z, 0, H], size, [], { ...c, d1: 0.05, rough: 0.045 }); }
      }
      n.out(b, H ? 'rock' : 'slab', { smooth: 30 });
    }
  }
});
})();
