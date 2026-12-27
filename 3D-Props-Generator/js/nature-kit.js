/* Building blocks for the Nature props: weathered stone, bark, moss, leaves and blades.
 *
 * Detail comes from two things besides the outline: small relief in the mesh, and a brightness per vertex (shade)
 * that darkens hollows and lights worn edges. Leaves carry the normals of the crown they belong to, so a tree is
 * lit as one soft volume. Every leaf is drawn from both sides, with the back on points of its own, because
 * importers drop faces that share them.
 */
(function () {
'use strict';
const PS = globalThis.PS, { lerp, clamp, norm, add, sub, mul, dot, cross, len } = PS;
const { min, max, sin, cos, PI, abs, sqrt, floor, round } = Math, TAU = PI * 2, UP = [0, 1, 0];
const N = PS.nature = {};

/* Layered noise, about -1..1 */
const fbm = N.fbm = (x, y, z, s, n) => { let a = 1, f = 1, r = 0, t = 0; for (let i = 0; i < (n || 3); i++) { r += a * PS.noise(x * f, y * f, z * f, s + i * 17); t += a; a *= 0.5; f *= 2.03; } return r / t * 1.5; };
const smooth = N.smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* Any vector at a right angle to d. */
const side = N.side = d => norm(cross(d, abs(d[1]) > 0.9 ? [1, 0, 0] : UP));
/* Turns v round the unit axis k by a radians. */
const turn = N.turn = (v, k, a) => { const c = cos(a), s = sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [0, 1, 2].map(i => v[i] * c + x[i] * s + k[i] * d); };
const polar = N.polar = (a, el) => [sin(a) * cos(el), sin(el), cos(a) * cos(el)];
/* Rotation for b.group() that takes +y to the unit vector n. */
N.aim = n => [Math.acos(clamp(n[1], -1, 1)) * 180 / PI, Math.atan2(n[0], n[2]) * 180 / PI, 0];

/* Collects many small pieces into one part. */
class Soup {
  constructor() { this.V = []; this.F = []; this.K = []; this.N = []; }
  v(p, k, n) { this.V.push(p); this.K.push(k == null ? 1 : k); if (n) this.N.push(n); return this.V.length - 1; }
  f(v, s) { this.F.push({ v, s }); }
  push(b, mat, o) { if (this.F.length) return b.push(this.V, this.F, Object.assign({ mat, smooth: 60, shade: this.K, nrm: this.N.length === this.V.length ? this.N : undefined }, o)); }
}
N.Soup = Soup;

/* ---------- stone ---------- */

/* Splits long edges until every edge is shorter than L. Shared edges split once, so the surface stays closed. */
const refine = N.refine = (V, F, L, limit) => {
  let T = []; for (const f of F) for (const v of PS.triangulate(V, f.v)) T.push({ v, s: f.s });
  for (let n = 0; n < (limit || 6); n++) {
    const mid = new Map(), out = []; let any = false;
    const cut = (a, b) => { if (len(sub(V[a], V[b])) <= L) return -1; const k = min(a, b) + '_' + max(a, b); if (!mid.has(k)) { mid.set(k, V.length); V.push(mul(add(V[a], V[b]), 0.5)); } return mid.get(k); };
    for (const t of T) {
      let [a, b, c] = t.v, m = [cut(a, b), cut(b, c), cut(c, a)]; const k = m.filter(x => x >= 0).length, go = (...l) => l.forEach(v => out.push({ v, s: t.s }));
      if (!k) { out.push(t); continue; } any = true;
      if (k === 3) { go([a, m[0], m[2]], [m[0], b, m[1]], [m[2], m[1], c], [m[0], m[1], m[2]]); continue; }
      while (k === 1 ? m[0] < 0 : m[2] >= 0) { [a, b, c] = [b, c, a]; m = [m[1], m[2], m[0]]; }
      if (k === 1) go([a, m[0], c], [m[0], b, c]);
      else if (len(sub(V[a], V[m[1]])) < len(sub(V[m[0]], V[c]))) go([m[0], b, m[1]], [a, m[0], m[1]], [a, m[1], c]);
      else go([m[0], b, m[1]], [a, m[0], c], [m[0], m[1], c]);
    }
    T = out; if (!any) break;
  }
  return T;
};
const links = (V, T) => { const at = V.map(() => new Set()); for (const { v } of T) v.forEach((a, i) => { const b = v[(i + 1) % v.length]; at[a].add(b); at[b].add(a); }); return at.map(s => [...s]); };
const normals = N.normals = (V, T) => { const n = V.map(() => [0, 0, 0]); for (const { v } of T) { const m = PS.newell(V, v); for (const i of v) for (let k = 0; k < 3; k++) n[i][k] += m[k]; } return n.map(norm); };
/* How hollow (positive) or exposed (negative) each point is. */
const hollow = N.hollow = (V, n, at) => V.map((p, i) => { if (!at[i].length) return 0; let c = [0, 0, 0], l = 0; for (const j of at[i]) { const d = sub(V[j], p); c = add(c, d); l += len(d); } return dot(c, n[i]) / (l || 1); });

/* Half-spaces of a rock with `cuts` faces. o.sharp makes the faces uneven, o.rise favors steep faces. */
N.cuts = (q, cuts, sharp, rise) => { const P = []; for (let i = 0; i < cuts; i++) { const y = (1 - 2 * (i + 0.5) / cuts) * (1 - (rise || 0)), a = i * 2.399963 + q.sym(0.5), c = sqrt(1 - y * y), n = norm([cos(a) * c + q.sym(0.22), y + q.sym(0.22), sin(a) * c + q.sym(0.22)]); P.push([...n, q.range(lerp(0.9, 0.6, sharp), 1)]); } return P; };
/* Weathered stone cut from half-spaces.
 *   size [x,y,z]  scale of the unit solid     fine   edge length of the mesh, as a part of the largest size
 *   round 0..1    how far edges are worn       rough  height of the surface relief
 *   crack 0..1    strength of cracks           cover  slot that settles on faces that look up
 *   chips         corners knocked off             strata number of sediment bands */
N.stone = (b, q, planes, o) => {
  const S = max(...o.size), chips = o.chips == null ? ((o.fine || 0.16) < 0.3 && b.detail ? 16 : 0) : o.chips; let C = PS.clipSolid(planes, 3);
  if (chips) { const P = []; for (let i = 0; i < chips; i++) { const v = C.V[q.int(0, C.V.length - 1)], n = norm(add(norm(v), [q.sym(0.5), q.sym(0.5), q.sym(0.5)])); if (n[1] < -0.3) continue; P.push([...n, max(...C.V.map(p => dot(p, n))) - q.range(0.015, 0.09)]); } C = PS.clipSolid(planes.concat(P), 3); }
  const V = C.V.map(p => p.map((x, i) => x * o.size[i])), sd = q.int(1, 9999);
  const T = refine(V, C.F, S * (o.fine || 0.16) * [2.1, 1, 0.55][b.detail], 7), at = links(V, T), floorY = min(...V.map(p => p[1])) + S * 1e-4, low = V.map(p => p[1] <= floorY);
  const passes = round((o.round || 0) * [2, 5, 14][b.detail]); // wear: pull every point towards its neighbors
  for (let k = 0; k < passes; k++) { const W = V.map((p, i) => { const c = mul(at[i].reduce((s, j) => add(s, V[j]), [0, 0, 0]), 1 / at[i].length); return p.map((x, a) => a === 1 && low[i] ? x : lerp(x, c[a], 0.5)); }); W.forEach((p, i) => { V[i] = p; }); }
  let n = normals(V, T); const rough = o.rough == null ? 1 : o.rough, deep = V.map(() => 0);
  V.forEach((p, i) => {
    const u = p.map(x => x / S), w = fbm(u[0] * 2.2, u[1] * 2.2, u[2] * 2.2, sd + 3, 2) * 0.35, c = o.crack ? smooth(0.1, 0, abs(PS.noise(u[0] * 1.5 + w, u[1] * 0.8 + w, u[2] * 1.5 - w, sd + 9))) * o.crack : 0; deep[i] = c;
    const e = (fbm(u[0] * 2.1, u[1] * 2.1, u[2] * 2.1, sd, 2) * 0.032 + fbm(u[0] * 7, u[1] * 7, u[2] * 7, sd + 5, 2) * 0.017) * rough * S - c * 0.045 * S; V[i] = add(p, mul(n[i], e)); if (low[i]) V[i][1] = p[1];
  });
  n = normals(V, T); let slots = null;
  if (o.cover) { // growth or snow: points that look up swell a little and take the other color
    const snow = o.cover === 'snow', m = V.map((p, i) => { const u = p.map(x => x / S * 2.6); return smooth(snow ? 0.35 : 0.42, snow ? 0.7 : 0.85, n[i][1] + fbm(u[0], u[1], u[2], sd + 31, 3) * (snow ? 0.16 : 0.42) - deep[i] * (snow ? 0 : -0.3)); });
    V.forEach((p, i) => { if (m[i] > 0.25 && !low[i]) { const h = m[i] * S * (snow ? 0.055 : 0.035); V[i] = snow ? [p[0], p[1] + h, p[2]] : add(p, mul(n[i], h * (1 + 0.6 * PS.noise(p[0] / S * 19, p[1] / S * 19, p[2] / S * 19, sd)))); } });
    slots = T.map(t => t.v.reduce((s, i) => s + m[i], 0) > 1.5); T.forEach((t, i) => { t.s = slots[i] ? o.cover : o.mat; }); n = normals(V, T);
  }
  const h = hollow(V, n, at), soft = V.map(() => 0), all = V.map(() => 0); if (slots) T.forEach((t, i) => t.v.forEach(j => { all[j]++; soft[j] += slots[i] ? 1 : 0; }));
  const K = V.map((p, i) => {
    const u = p.map(x => x / S), g = soft[i] / (all[i] || 1) > 0.5, a = fbm(u[0] * 1.6, u[1] * 1.6, u[2] * 1.6, sd + 40, 3), f = PS.noise(u[0] * 13, u[1] * 13, u[2] * 13, sd + 41);
    if (g) return o.cover === 'snow' ? 1 - clamp(h[i], 0, 0.4) * 0.3 : [0.95 + a * 0.4 + f * 0.25, 0.95 + a * 0.25 + f * 0.25, 0.95 + a * 0.15 + f * 0.1];
    const band = o.strata ? PS.noise(0.3, (p[1] / o.size[1] + a * 0.05) * o.strata, 0.7, sd + 50) * 0.22 : 0, k = clamp(1 + a * 0.26 + f * 0.1 + band - h[i] * 1.5 - deep[i] * 0.5, 0.35, 1.5);
    return [k * (1 + a * 0.09 + band * 0.25), k, k * (1 - a * 0.1 - band * 0.2)];
  });
  return b.push(V, o.drop && b.cull ? T.filter(t => !o.drop(t.v.map(i => V[i]))) : T, Object.assign({ mat: o.mat, smooth: 27 + (o.round || 0) * 50, tint: q.sym(1), shade: K }, o.push));
};

/* ---------- bark ---------- */

/* Surface of a trunk: returns [height, brightness] for the direction (x, z) and the height y counted in radii. m is the number of sides. */
const groove = (x, y, z, s, m) => { // [is a groove, ridge number]: grooves follow the columns of points, so they stay sharp, and step aside now and then
  const w = m > 12 ? 3 : 2, c = round(Math.atan2(z, x) / TAU * m + m) + round(PS.noise(x * 1.2, y * 0.2, z * 1.2, s) * 2.2), r = floor(c / w) % max(1, round(m / w)); return [c % w === 0 ? 1 : 0, r];
};
const BARK = N.BARK = {
  furrow: (x, y, z, s, m) => { const [c, r] = groove(x, y, z, s, m), g = c * (PS.noise(r * 3.7, y * 0.6, 0.5, s) > -0.45 ? 1 : 0.25), f = PS.noise(x * 6, y * 0.9, z * 6, s + 4); return [-0.14 * g + 0.02 + f * 0.035, 1.16 - 0.68 * g + f * 0.2]; },
  plate: (x, y, z, s, m) => { const [c, r] = groove(x, y, z, s, m), v = y * 0.62 + PS.noise(r * 5.3, 0.5, 0.5, s) * 3, t = v - floor(v), g = max(c, t < 0.3 ? 0.75 : 0), f = PS.noise(r * 3.1, floor(v) * 2.3, 0.5, s + 4), k = 1.15 - 0.62 * g; return [-0.11 * g + 0.02 + f * 0.02, [k * (1 + f * 0.22), k * (1 + f * 0.12), k * (1 + f * 0.04)]]; },
  smooth: (x, y, z, s) => { const e = fbm(x * 1.7, y * 0.7, z * 1.7, s, 2), f = PS.noise(x * 4, y * 5, z * 4, s + 4); return [e * 0.04, 1 + e * 0.13 + f * 0.07]; },
  bare: (x, y, z, s) => { const e = PS.noise(x * 5, y * 0.16, z * 5, s), c = smooth(0.2, 0, abs(e)), f = PS.noise(x * 9, y * 0.4, z * 9, s + 4); return [-0.05 * c + e * 0.03, 1.08 - 0.38 * c + f * 0.14]; }
};
/* Adds a tube along `path` to the soup. rad(t) is its radius for t = 0..1 along the path.
 *   kind  a key of BARK, or a function like those    sides  points round it
 *   base  radius the bark pattern is scaled to        lump   unevenness of the outline
 *   tip   true closes the end in a point              push(t, ang) adds to the radius (roots)
 * Returns at(t, angle, lift), a point on the finished surface, and nrm(t, angle). */
N.tube = (s, path, rad, o) => {
  const n = path.length, m = o.sides, sd = o.seed || 1, B0 = o.base || rad(0), D = [0], fn = typeof o.kind === 'function' ? o.kind : BARK[o.kind || 'smooth'], P = [], X = [], Y = [], from = s.V.length; let U = null;
  for (let i = 1; i < n; i++) D.push(D[i - 1] + len(sub(path[i], path[i - 1]))); const L = D[n - 1] || 1;
  for (let i = 0; i < n; i++) {
    const T = norm(sub(path[min(n - 1, i + 1)], path[max(0, i - 1)])); U = U ? norm(sub(U, mul(T, dot(U, T)))) : o.up ? norm(sub(o.up, mul(T, dot(o.up, T)))) : side(T); const W = cross(T, U), t = D[i] / L, R = rad(t); X.push(U); Y.push(W);
    for (let j = 0; j < m; j++) {
      const a = TAU * j / m, x = cos(a), z = sin(a), [h, k] = fn(x, D[i] / B0, z, sd, m), g = R * (1 + h * (o.relief == null ? 1 : o.relief) + (o.lump ? fbm(x * 0.9, D[i] / B0 * 0.35, z * 0.9, sd + 8, 2) * o.lump : 0)) + (o.push ? o.push(t, a) : 0);
      const e = o.dark ? o.dark(t) : 1; P.push(add(path[i], add(mul(U, x * g), mul(W, z * g)))); s.v(P[P.length - 1], typeof k === 'number' ? k * e : k.map(c => c * e));
    }
  }
  const id = (i, j) => from + i * m + (j % m + m) % m;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) s.f([id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)], o.slot ? o.slot(D[i] / L, TAU * (j + 0.5) / m) : undefined);
  if (o.tip !== false) s.f(Array.from({ length: m }, (_, j) => id(n - 1, j)), o.cap);
  if (o.foot) s.f(Array.from({ length: m }, (_, j) => id(0, m - 1 - j)), o.cap);
  const at = (t, a, up) => { // on the facets themselves, so overlays lie flat
    let i = 0; const d = clamp(t, 0, 1) * L; while (i < n - 2 && D[i + 1] < d) i++; const f = (d - D[i]) / (D[i + 1] - D[i] || 1), u = ((a / TAU) % 1 + 1) % 1 * m, j = floor(u) % m, g = u - floor(u), k = (j + 1) % m, p = P[i * m + j], q = P[i * m + k], r = P[(i + 1) * m + k], w = P[(i + 1) * m + j];
    const e = [0, 1, 2].map(c => lerp(lerp(p[c], q[c], g), lerp(w[c], r[c], g), f)); return up ? add(e, mul(nrm(t, a), up)) : e;
  };
  const nrm = (t, a) => { let i = 0; const d = t * L; while (i < n - 2 && D[i + 1] < d) i++; return norm(add(mul(X[i], cos(a)), mul(Y[i], sin(a)))); };
  return { at, nrm, L, X, Y };
};
/* Smooth path through a few points. */
N.curve = (P, n) => { const o = [], m = P.length - 1; for (let i = 0; i <= n; i++) { const u = i / n * m, k = min(floor(u), m - 1), t = u - k, a = P[max(0, k - 1)], b = P[k], c = P[k + 1], d = P[min(m, k + 2)]; o.push([0, 1, 2].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } return o; };

/* Moss or snow that hugs a surface: at(u, v, lift) for u, v in -1..1 gives points on it. */
N.patch = (b, q, at, h, o) => {
  const m = [4, 7, 12][b.detail], V = [], K = [], T = [], id = (i, j) => i * (m + 1) + j, sd = q.int(1, 999);
  for (let i = 0; i <= m; i++) for (let j = 0; j <= m; j++) {
    const u = i / m * 2 - 1, v = j / m * 2 - 1, k = sqrt(1 - v * v * 0.5), l = sqrt(1 - u * u * 0.5), x = u * k, y = v * l, a = Math.atan2(y, x), w = 1 + fbm(cos(a) * 1.8, 0, sin(a) * 1.8, sd, 2) * 0.35, d = Math.hypot(x, y), f = PS.noise(x * 6, y * 6, 0, sd);
    V.push(at(x * w, y * w, d > 0.97 ? -h * 0.5 : h * (sqrt(1 - d * d) * 0.8 + 0.2 + f * 0.35))); K.push([1 + f * 0.25, 1 + f * 0.2 + (1 - d) * 0.1, 0.95 + f * 0.1]);
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) T.push({ v: [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)] });
  const c = id(m >> 1, m >> 1), f = PS.newell(V, [c, id((m >> 1) + 1, m >> 1), id(m >> 1, (m >> 1) + 1)]); if (dot(f, sub(at(0, 0, h), at(0, 0, 0))) < 0) T.forEach(t => t.v.reverse());
  return b.push(V, T, Object.assign({ smooth: 70, shade: K }, o));
};
/* Sawn or split wood facing +z inside the outline: growth rings, radial cracks and a dark rim. */
N.cutFace = (b, q, outline, o) => {
  o = o || {}; const R = o.rings == null ? 4 : o.rings, m = outline.length, V = [[0, 0, 0]], K = [o.heart || 0.8], F = [], c = [q.sym(0.12), q.sym(0.12)], nk = max(2, R * 2 + 1), r0 = max(...outline.map(p => Math.hypot(...p))); V[0] = [c[0] * r0, c[1] * r0, 0];
  const tone = outline.map((_, j) => 1 + PS.noise(cos(TAU * j / m) * 6, sin(TAU * j / m) * 6, 1, b.seed) * 0.13);
  for (let i = 1; i <= nk; i++) for (let j = 0; j < m; j++) { const t = i / nk, p = outline[j]; V.push([lerp(V[0][0], p[0], t), lerp(V[0][1], p[1], t), 0]); K.push((i === nk ? 0.62 : R ? (i % 2 ? 1.08 : 0.74) : 1) * lerp(0.88, 1.05, t) * tone[j]); }
  for (let j = 0; j < m; j++) { const k = (j + 1) % m; F.push({ v: [0, 1 + j, 1 + k] }); for (let i = 0; i < nk - 1; i++) F.push({ v: [1 + i * m + j, 1 + (i + 1) * m + j, 1 + (i + 1) * m + k, 1 + i * m + k] }); }
  b.group(o.at || [0, 0, 0], o.rot, () => {
    b.push(V, F, { mat: o.mat || 'cut', smooth: 20, shade: K });
    if (b.detail && o.splits !== 0) for (let i = 0, n = o.splits || q.int(2, 4); i < n; i++) { const a = q.range(0, TAU), l = r0 * q.range(0.35, 0.8), w = r0 * q.range(0.015, 0.035), d = [cos(a), sin(a)], P = (u, v) => [V[0][0] + d[0] * u - d[1] * v, V[0][1] + d[1] * u + d[0] * v]; b.crack([P(r0 * 0.04, 0), P(l * 0.5, -w), P(l, 0), P(l * 0.55, w)], { mat: o.dark || 'inside', at: [0, 0, r0 * 0.004] }); }
  });
};

/* ---------- leaves ---------- */

/* Pointed leaf from p along d, folded on its midrib. up is the way its face looks, n the normal it is lit with. */
N.leaf = (s, p, d, up, L, W, k, n, o) => {
  o = o || {}; const w = norm(cross(d, up)), u = cross(w, d), f = W * (o.fold == null ? 0.22 : o.fold), g = L * (o.droop || 0), wide = L * (o.wide || 0.42), e = max(L * 0.012, 6e-5);
  const P = [p, add(p, add(mul(d, wide), add(mul(w, W / 2), mul(u, f)))), add(add(p, mul(d, L)), [0, -g, 0]), add(p, add(mul(d, wide), add(mul(w, -W / 2), mul(u, f))))], K = [mix(k, 0.72), k, mix(k, 1.14), k];
  const a = P.map((x, i) => s.v(x, K[i], n || u)), b = P.map((x, i) => s.v(sub(x, mul(u, e)), mix(K[i], 0.86), n || mul(u, -1)));
  s.f([a[0], a[1], a[2]], o.slot); s.f([a[0], a[2], a[3]], o.slot); s.f([b[2], b[1], b[0]], o.slot); s.f([b[3], b[2], b[0]], o.slot);
};
const mix = N.mix = (k, m) => typeof k === 'number' ? k * m : k.map(x => x * m);
/* Long blade through the points of a path, flat side towards up(i). w(t) is its width. */
N.blade = (s, path, up, w, k, o) => {
  o = o || {}; const n = path.length, A = [], B = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), d = norm(sub(path[min(n - 1, i + 1)], path[max(0, i - 1)])), x = norm(cross(d, up)), u = cross(x, d), W = w(t) / 2, f = (o.fold || 0) * W, K = typeof k === 'function' ? k(t) : mix(k, lerp(0.7, 1.12, t)), nn = o.n || u, e = max(w(0.4) * 0.05, 6e-5);
    const P = W < 1e-6 ? [path[i]] : o.fold ? [add(path[i], add(mul(x, W), mul(u, f))), path[i], add(path[i], add(mul(x, -W), mul(u, f)))] : [add(path[i], mul(x, W)), add(path[i], mul(x, -W))];
    A.push(P.map(p => s.v(p, K, nn))); B.push(P.map(p => s.v(sub(p, mul(u, e)), mix(K, 0.85), o.n || mul(u, -1))));
  }
  const quad = (a, b, r) => { const v = [...new Set(a.concat(b))]; if (v.length > 2) s.f(r ? v.reverse() : v, o.slot); };
  for (let i = 0; i < n - 1; i++) for (const [Q, r] of [[A, false], [B, true]]) { const a = Q[i], c = Q[i + 1], m = max(a.length, c.length); for (let j = 0; j < m - 1; j++) quad([a[min(j, a.length - 1)], c[min(j, c.length - 1)]], [c[min(j + 1, c.length - 1)], a[min(j + 1, a.length - 1)]], r); }
};
/* Lumpy closed ball used as the dark inside of foliage, and for buds and berries. */
N.blob = (s, c, r, k, o) => {
  o = o || {}; const m = o.seg || 7, n = o.rings || 4, sd = o.seed || 1, R = typeof r === 'number' ? [r, r, r] : r, from = s.V.length, amp = o.amp == null ? 0.2 : o.amp, sh = o.shade || (() => 1);
  for (let i = 0; i <= n; i++) for (let j = 0; j < (i % n ? m : 1); j++) { const e = -PI / 2 + PI * i / n, d = polar(TAU * (j + (i % 2) / 2) / m, e), g = 1 + PS.noise(d[0] * 1.5 + c[0], d[1] * 1.5 + c[1], d[2] * 1.5 + c[2], sd) * amp; s.v([0, 1, 2].map(a => c[a] + d[a] * R[a] * g), mix(k, sh(d)), norm(d.map((x, a) => x / R[a]))); }
  const id = (i, j) => i === 0 ? from : i === n ? from + 1 + (n - 1) * m : from + 1 + (i - 1) * m + j % m;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const v = i === 0 ? [id(0, 0), id(1, j + 1), id(1, j)] : i === n - 1 ? [id(i, j), id(i, j + 1), id(n, 0)] : null; if (v) s.f(v, o.slot); else { const z = i % 2, a = id(i, j), b = id(i, j + 1), c2 = id(i + 1, j), d2 = id(i + 1, j + 1); if (z) { s.f([a, b, d2], o.slot); s.f([a, d2, c2], o.slot); } else { s.f([a, b, c2], o.slot); s.f([b, d2, c2], o.slot); } } }
};
/* Everything below the ground is pressed onto it; faces that end up flat on it are dropped. h stretches the model to that height. */
N.ground = (b, h) => { let top = 0; if (h) for (const x of b.parts) for (const v of x.V) top = max(top, v[1]); const k = top > 0 ? clamp(h / top, 0.6, 1.6) : 1; for (const x of b.parts) { for (const v of x.V) v[1] = max(0, v[1] * k); x.F = x.F.filter(f => f.v.some(i => x.V[i][1] > 1e-6)); } };
/* Small stones scattered between two radii. */
N.pebbles = (b, q, n, r0, r1, size, mat) => { for (let i = 0; i < n; i++) { const s = size * q.range(0.5, 1), a = q.range(0, TAU), d = q.range(r0, r1); b.group([cos(a) * d, s * 0.1, sin(a) * d], [q.sym(20), q.range(0, 360), 0], () => N.stone(b, q, N.cuts(q, 9, 0.6), { size: [s, s * 0.62, s * 0.8], fine: 0.7, round: 0.15, rough: 0.6, mat })); } };
})();
