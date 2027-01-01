/* Wooden column: a hewn post on its own or with iron bands, and the frames built from such posts: a T, a corner, and twin posts.
 *
 * All wood comes from timber(), one squared log. Its four sides are grids whose columns of points run with the grain: they part
 * round the knots and close again behind them. Cracks follow three neighboring columns, the middle one pushed in and dark, so
 * they stay sharp without many faces. The relief only goes inward. A band or board that is wider than the log therefore
 * covers it everywhere, and logs can touch each other at their full size. */
(function () {
'use strict';
const PS = globalThis.PS, { R, S, T, prop, lerp, clamp, noise } = PS, { fbm, smooth } = PS.nature;
const { min, max, sin, cos, PI, abs, sqrt, round, ceil, hypot, sign } = Math, TAU = PI * 2, DEG = 180 / PI, when = (r, f) => Object.assign(r, { when: f });

/* Squared log along +y from 0 to L, w wide (x) and d deep (z).
 *   mat        color slot                       knots   number of knots
 *   grain      0..1, number and depth of cracks    chips  0..1, notches along the edges
 *   crook      how far the middle bends aside    flat    true keeps the lower end level, to stand on the ground
 *   skew       [k0, k1]: the ends are cut along y = k * x, for braces
 *   open       [low, high]: an end that is sunk into another part needs no face
 *   plain      how much coarser the mesh is, for small boards
 *   dark       [[y, reach], ...]: shadow next to the parts that touch it
 * Returns { at, side, mid }: at(f, u, y, out) is a point on side f (0 front, 1 right, 2 back, 3 left), side(f, fn) runs fn in the
 * space of that side with its surface facing +z, mid(y) is the center line. */
function timber(b, q, L, w, d, o) {
  const lod = b.detail, sd = q.int(1, 99999), size = min(w, d), gauge = sqrt(w * d), plain = (o.plain || 1) * max(1, sqrt(L / gauge / 14)), half = [w / 2, d / 2], grain = o.grain == null ? 0.6 : o.grain, skew = o.skew || [0, 0], open = o.open || [], knots = [], nicks = [[], [], [], []];
  const A = f => half[f % 2], B = f => half[(f + 1) % 2]; // half the width of a side, and how far it lies from the middle
  const bow = [q.sym(1), q.sym(1)].map(x => x * (o.crook || 0)), mid = y => { const t = sin(PI * clamp(y / L, 0, 1)); return [bow[0] * t, bow[1] * t]; };

  // Knots keep clear of the edges and of each other.
  if (lod) for (let i = 0, n = 0; i < 60 && n < (o.knots || 0); i++) {
    const f = q.chance(0.6) ? q.pick([0, 0, 2]) : q.pick([1, 3]), r = size * q.range(0.085, 0.16), u = q.sym(A(f) * 0.42), v = q.range(0.07, 0.93) * L; if (v < r * 5 || v > L - r * 5 || A(f) < r * 2.4) continue;
    if (knots.some(k => abs(k.v - v) < (k.f === f ? (k.r + r) * 5 : 0)) || (o.dark || []).some(s => abs(s[0] - v) < r * 2 + s[1] * 0.5)) continue; knots.push({ f, r, u, v, hole: q.chance(0.3) }); n++;
  }
  // Notches are short at one end and run out at the other, as a splinter torn off along the grain.
  const chips = o.chips || 0; if (lod && chips > 0.02) { b.canChip = true; for (let c = 0; c < 4; c++) for (let i = 0, n = round(L / (gauge * plain * 5) * (0.4 + chips * 2) + q.next() - 0.5); i < n; i++) { const k = { v: q.range(0.03, 0.97) * L, h: gauge * q.range(0.16, 0.5), g: q.chance(0.5) ? 1 : -1, d: size * q.range(0.06, 0.2) * (0.5 + chips) }; if (b.chips) nicks[c].push(k); } }
  const nick = (c, y) => { let s = 0; for (const k of nicks[c]) { const t = (y - k.v) * k.g / k.h; s = max(s, k.d * (t < 0 ? clamp(1 + t * 2.6, 0, 1) : clamp(1 - t * 0.55, 0, 1) ** 1.5)); } return s; };

  // Columns of each side as [u, crack, place in it]; u runs from -1 to 1 and place is -1, 0 or 1.
  const sides = []; b.canCrack = b.canCrack || (lod > 0 && grain > 0);
  for (let f = 0; f < 4; f++) {
    const a = A(f), cracks = [], C = []; let n = lod && grain > 0 ? max(1, round(min([0, 3.4, 5.4][lod] * sqrt(a * 2 / gauge) / plain, 9) * (0.45 + grain * 0.8))) : 0; const gw = min(gauge * 0.018, a * 0.3 / (n || 1));
    for (let i = 0; i < n; i++) { const u = (-0.86 + 1.72 * (i + 0.5 + q.sym(0.28)) / n) * a; cracks.push({ u, s: q.range(0, 99), k: q.range(0.55, 1.15), ends: [q.chance(0.45) ? q.range(0.8, 2.6) * size : 0, q.chance(0.45) ? q.range(0.8, 2.6) * size : 0] }); C.push([u - gw, i, -1], [u, i, 0], [u + gw, i, 1]); }
    const gap = gauge * plain * [2, 0.2, 0.09][lod], all = [[-a, -1, 0], ...C, [a, -1, 0]], out = [];
    all.forEach((c, i) => { if (i) { const p = all[i - 1], m = c[1] >= 0 && c[1] === p[1] ? 1 : max(1, ceil((c[0] - p[0]) / gap - 0.3)); for (let j = 1; j < m; j++) out.push([lerp(p[0], c[0], j / m), -1, 0]); } out.push(c); });
    sides.push({ C: out, cracks });
  }

  // Rows: evenly spaced, with more of them at knots, notches and ends
  const bev = max(0.0012, min(b.bev(size * (o.bev == null ? 0.055 : o.bev)), size * 0.2)), tip = min(bev, L * 0.05), Y = [[0, 9], [L, 9]]; if (!open[0]) Y.push([tip, 8]); if (!open[1]) Y.push([L - tip, 8]);
  const step = gauge * plain * [3.2, 0.58, 0.3][lod], rows = max(lod ? 3 : 1, round(L / step)); for (let i = 1; i < rows; i++) Y.push([L * (i + q.sym(0.2)) / rows, 1]);
  for (const k of knots) for (const e of lod > 1 ? [-3.4, -2.2, -1.2, 0, 1.2, 2.2, 3.4] : [-2.8, -1.1, 1.1, 2.8]) Y.push([k.v + k.r * e, 3]); for (const c of nicks) for (const k of c) for (const e of [-0.38, 0, 0.8, 1.8]) Y.push([k.v + k.h * k.g * e, 5 - abs(e)]);
  if (lod && grain > 0) for (const e of plain > 1.5 ? [0.6] : [0.35, 0.9]) Y.push([gauge * e, 2], [L - gauge * e, 2]);
  const ys = []; for (const [y, k] of Y.filter(e => e[0] >= 0 && e[0] <= L).sort((a, c) => c[1] - a[1])) if (!ys.some(z => abs(z - y) < (k > 7 ? 1e-4 : step * 0.3))) ys.push(y); ys.sort((a, c) => a - c);

  const wave = 1.1 / size, hew = size * (0.012 + 0.03 * b.wonk) * (lod ? 1 : 0.4);
  const worn = (f, y) => (0.5 + 0.5 * clamp(fbm(y * wave * 0.55, f * 7.7, 0.5, sd, 2), -1, 1)) * hew; // how far a side lies below its full size
  const depth = (c, f, y) => { let s = smooth(-0.05, 0.42, noise(y * wave * 0.42 + c.s, c.s, f, sd + 3)); for (const e of [0, 1]) if (c.ends[e]) s = max(s, 1.25 * smooth(c.ends[e], c.ends[e] * 0.2, e ? L - y : y)); return s * c.k; };
  const part = (f, u, y) => { // the grain steps aside for knots
    for (const k of knots) if (k.f === f) { const e = k.r * 1.25 * Math.exp(-(((y - k.v) / (k.r * 2.3)) ** 2)), x = u - k.u; u += (x < 0 ? -1 : 1) * (sqrt(x * x + e * e) - abs(x)) * 0.85 * (1 - (u / A(f)) ** 2); }
    return u + noise(y * wave * 0.5, u / size * 1.5, f, sd + 7) * size * 0.05 * (1 - (u / A(f)) ** 2);
  };
  const fit = (u, a, lo, hi) => { const h = a * 0.45, s = u < 0 ? lo : hi; return abs(u) <= h ? u : u - sign(u) * min(s, a * 0.4) * (abs(u) - h) / (a - h); };
  const turn = (f, u, n) => [[u, n], [n, -u], [-u, -n], [-n, u]][f]; // side space to x and z
  const near = y => { let k = 1; for (const [s, r] of o.dark || []) k = min(k, lerp(0.56, 1, smooth(0, r, abs(y - s)))); return k; };
  const zone = min(size * 1.6, L / 2), lean = (x, y) => y + x * (skew[0] * clamp(1 - y / zone, 0, 1) + skew[1] * clamp(1 - (L - y) / zone, 0, 1));
  const edge = (c, y) => min(bev * (1 + 0.45 * noise(y * wave * 1.7, c * 5.1, 0.5, sd + 11)) + nick(c, y), size * 0.3); // corner c lies between side c and the next one

  const V = [], K = [], F = [], rings = [], soft = lod ? 1 : 0;
  ys.forEach((y, i) => {
    const ring = [], m = mid(y), E = [0, 1, 2, 3].map(f => worn(f, y)), G = [0, 1, 2, 3].map(c => edge(c, y)), first = i === 0 && !open[0], last = i === ys.length - 1 && !open[1], tuck = first || last ? tip : 0, sh = near(y);
    const put = (f, u, n, k, drop) => { const [x, z] = turn(f, u, n); V.push([x + m[0], lean(x, y) - (last ? drop || 0 : first && !o.flat ? -(drop || 0) : 0), z + m[1]]); K.push(k); ring.push(V.length - 1); };
    for (let f = 0; f < 4; f++) {
      const { C, cracks } = sides[f], a = A(f), l = (f + 3) % 4, r = (f + 1) % 4;
      C.forEach(([u0, c, pl], j) => {
        const u = fit(part(f, u0, y), a, E[l] + G[l] + tuck, E[r] + G[f] + tuck); let n = B(f) - E[f] - tuck, k = 1 + (0.3 * noise(j * 2.7 + f * 31, y * wave * 0.5, 0.5, sd + 5) + 0.2 * fbm(y * wave * 0.5, u / size * 2, f * 9, sd + 6, 2)) * soft, drop = 0;
        if (c >= 0 && pl === 0) { const s = depth(cracks[c], f, y); if (b.cracks) { n -= s * size * (0.02 + 0.035 * grain); k = lerp(k, 0.24, min(1, s * (0.75 + 0.3 * grain))); if (first || last) drop = s * size * 0.07; } }
        for (const g of knots) if (g.f === f) k *= 1 - 0.36 * Math.exp(-(((u - g.u) / (g.r * 1.7)) ** 2) - ((y - g.v) / (g.r * 2.4)) ** 2);
        const hurt = smooth(a * 0.35, a, abs(u0)) * nick(u0 < 0 ? l : f, y) / size; k *= 1 - min(0.25, hurt * 1.6); const t = noise(y * wave * 0.3, f * 3.1, u / size, sd + 9) * 0.06;
        put(f, u, n, [k * sh * (1 + t), k * sh, k * sh * (1 - t)], drop);
      });
      if (lod) { const g = G[f], z = 0.3, e = (1.13 - min(0.4, nick(f, y) / size * 3.2)) * sh; put(f, A(f) - E[r] - g * z - tuck, B(f) - E[f] - g * z - tuck, e); } // worn edge
    }
    rings.push(ring);
  });
  const m = rings[0].length, rim = new Set(); { let j = 0; for (let f = 0; f < 4; f++) { j += sides[f].C.length; rim.add(j - 1); if (lod) rim.add(j++); } }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m; F.push({ v: [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]], e: rim.has(j) ? 1 : 0 }); }

  // Sawn ends: growth rings that turn from the outline into circles, split where a crack reaches the end
  const sawn = top => {
    const ring = rings[top ? rings.length - 1 : 0], P = ring.map(i => V[i]), nk = top || !o.flat ? [1, plain > 1.5 ? 2 : 4, plain > 1.5 ? 4 : 7][lod] : 1, c = [q.sym(0.14) * w, q.sym(0.14) * d], y0 = top ? L : 0, r0 = size * 0.44, slot = o.end || 'end', e = top ? -1 : 1, from = V.length, M = mid(y0); let prev = null;
    if (nk === 1) { F.push({ v: top ? ring.slice() : ring.slice().reverse(), s: slot }); return; }
    const spin = P.map(p => Math.atan2(p[0] - M[0] - c[0], p[2] - M[1] - c[1]));
    for (let t = nk; t >= 1; t--) {
      const s = t / nk, now = P.map((p, j) => {
        const k = smooth(0.25, 1, s), x = lerp(c[0] + sin(spin[j]) * r0 * s, lerp(c[0], p[0] - M[0], s), k), z = lerp(c[1] + cos(spin[j]) * r0 * s, lerp(c[1], p[2] - M[1], s), k), split = abs(p[1] - lean(p[0], y0)) / (size * 0.07);
        V.push([x + M[0], lean(x, y0) + (p[1] - lean(p[0], y0)) * s * s + (t < nk ? e * (o.flat && !top ? 0 : size * 0.008 * (t % 2)) : 0), z + M[1]]);
        const g = (t === nk ? 0.8 : t % 2 ? 0.72 : 1.06) * (1 + 0.14 * noise(sin(spin[j]) * 3, t * 1.7, cos(spin[j]) * 3, sd)); K.push(g * lerp(1, 0.3, min(1, split * s * s))); return V.length - 1;
      });
      if (prev) for (let j = 0; j < m; j++) { const k = (j + 1) % m, v = [prev[j], prev[k], now[k], now[j]]; F.push({ v: top ? v : v.reverse(), s: slot }); } prev = now;
    }
    const ci = V.push([c[0] + M[0], lean(c[0], y0), c[1] + M[1]]) - 1; K.push(0.6); for (let j = 0; j < m; j++) { const v = [prev[j], prev[(j + 1) % m], ci]; F.push({ v: top ? v : v.reverse(), s: slot }); }
  };
  if (!open[1] || !b.cull) sawn(true); if (!open[0] || !b.cull) sawn(false);
  b.push(V, F, { mat: o.mat, smooth: 42, shade: K, tint: q.sym(1) });

  const side = (f, fn) => b.group([0, 0, 0], [0, f * 90, 0], fn), skin = (f, u, y) => B(f) - worn(f, y) + [[0, 1], [1, 0], [0, -1], [-1, 0]][f].reduce((s, x, i) => s + x * mid(y)[i], 0), off = (f, y) => [[1, 0], [0, -1], [-1, 0], [0, 1]][f].reduce((s, x, i) => s + x * mid(y)[i], 0);
  for (const k of knots) side(k.f, () => knot(b, q, k, [k.u + off(k.f, k.v), lean(turn(k.f, k.u, 0)[0], k.v), skin(k.f, k.u, k.v)], o.knot || 'knot', sd));
  return { side, mid, at: (f, u, y, out) => [u + off(f, y), y, skin(f, u, y) + (out || 0)] };
}
/* Oval knot with growth rings on a surface facing +z. A hollow one is dark in the middle. */
function knot(b, q, k, at, mat, sd) {
  const n = [8, 12, 18][b.detail], R = k.hole ? [[1.12, -0.3, 0.3], [1, 0.1, 0.5], [0.8, 0.16, 1.05], [0.62, 0.1, 0.62], [0.46, 0.13, 0.9], [0.34, 0.05, 0.28], [0, 0.02, 0.14]] : [[1.12, -0.3, 0.3], [1, 0.08, 0.45], [0.82, 0.15, 1.08], [0.64, 0.1, 0.55], [0.46, 0.17, 1], [0.28, 0.11, 0.5], [0, 0.16, 0.85]], V = [], K = [], F = [], o = R.length - 1;
  R.forEach(([r, h, c], i) => { for (let j = 0; j < (i === o ? 1 : n); j++) { const a = TAU * j / n, s = k.r * r * (1 + 0.13 * noise(cos(a) * 1.3 + k.v * 9, sin(a) * 1.3, i * 0.25, sd)); V.push([cos(a) * s * 0.86, sin(a) * s * 1.3, h * k.r * 0.4]); K.push(c * (1 + 0.1 * noise(cos(a) * 3, sin(a) * 3, i, sd))); } });
  for (let i = 0; i < o; i++) for (let j = 0; j < n; j++) { const e = (j + 1) % n; F.push({ v: i === o - 1 ? [i * n + j, i * n + e, o * n] : [i * n + j, i * n + e, (i + 1) * n + e, (i + 1) * n + j] }); }
  b.push(V, F, { at, rot: [0, 0, q.sym(14)], mat, smooth: 45, shade: K });
}

/* Iron band round a w by d post, h high, its middle at the origin: beaten, rusty at the rims, with bolts on every side. */
function band(b, q, w, d, h, size) {
  const t = size * 0.055, c = max(0.0008, min(b.bev(t * 0.45), t * 0.8)), sd = q.int(1, 9999), n = [1, 4, 7][b.detail], W = w / 2, D = d / 2, r = t * 1.1, O = [], V = [], K = [], F = [];
  for (let f = 0; f < 4; f++) { const a = f % 2 ? D : W, e = f % 2 ? W : D, P = (u, v) => [[u, v], [v, -u], [-u, -v], [-v, u]][f]; for (let i = 0; i <= n; i++) O.push([f, P(lerp(-a, a, i / n), e), P(0, 1)]); if (b.detail > 1) { const g = P(1, 1); O.push([f, P(a, e), g.map(x => x * 0.76)]); } } // outline, and the way out of it
  const prof = [[-size * 0.045, -0.5, 0.5], [t - c, -0.5, 0.72], [t, -0.5 + c / h, 1.08], ...(b.detail ? [[t, -0.17, 1], [t, 0.17, 1]] : []), [t, 0.5 - c / h, 1.12], [t - c, 0.5, 0.95], [-size * 0.045, 0.5, 0.5]], m = O.length;
  prof.forEach(([e, y, k], i) => O.forEach(([, p, g], j) => {
    const u = [p[0] / size * 5, y * h / size * 5, p[1] / size * 5], dent = b.detail ? fbm(u[0], u[1], u[2], sd, 2) : 0, x = e > 0 ? e + dent * t * 0.16 : e, rust = smooth(0.05, 0.6, fbm(u[0] * 0.9 + 4, u[1] * 0.9, u[2] * 0.9, sd + 3, 2) + (abs(y) > 0.3 ? 0.18 : 0)) * (b.detail ? 1 : 0), z = k * (1 + dent * 0.16);
    V.push([p[0] + g[0] * x, y * h + (e > 0 ? dent * h * 0.03 : 0), p[1] + g[1] * x]); K.push([z * (1 + rust * 0.55), z * (1 + rust * 0.08), z * (1 - rust * 0.25)]);
  }));
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m; F.push({ v: [i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j], e: i === 1 || i === prof.length - 3 ? 1 : 0 }); }
  b.push(V, F, { mat: 'metal', smooth: 40, shade: K, tint: q.sym(0.6) });
  for (let f = 0; f < 4; f++) b.group([0, 0, 0], [0, f * 90, 0], () => { const a = f % 2 ? D : W, e = f % 2 ? W : D; for (const s of a > size * 0.35 ? [-1, 1] : [0]) bolt(b, q, size * 0.07, [s * a * 0.5, q.sym(h * 0.05), e + t]); });
}
/* Round forged head facing +z. */
const bolt = (b, q, r, at) => b.stud(r * q.range(0.9, 1.1), [at[0], at[1], at[2] - r * 0.05], 'z', { mat: 'bolt', tall: 0.62, tint: q.sym(1) });

/* ---------- the prop ---------- */

const TYPES = { post: 'Plain post', banded: 'Post with iron bands', tee: 'T-shaped', yoke: 'T-shaped, double beam', corner: 'Corner', twin: 'Twin posts' };
const framed = p => p.type !== 'post' && p.type !== 'banded', FRAMES = { tee: 1, yoke: 1, corner: 1, twin: 1 };

prop({
  id: 'woodcolumn', name: 'Wooden column', cat: 'Walls', style: { wonk: 0.5, wear: 0.45, tint: 0.45, grad: 0.25, edge: 0.1 },
  params: [
    S('type', 'Type', TYPES, 'post'), R('h', 'Height', 0.6, 6, 0.1, 3, 'm'), R('w', 'Post width', 0.1, 0.6, 0.01, 0.26, 'm'), R('deep', 'Post depth', 0.5, 1.5, 0.05, 1, '×'),
    when(R('gap', 'Space between posts', 0.1, 2, 0.05, 0.22, 'm'), p => p.type === 'twin'),
    when(R('l', 'Beam length', 0.6, 6, 0.1, 2.4, 'm'), framed), when(R('bh', 'Beam height', 0.1, 0.6, 0.01, 0.3, 'm'), framed), when(T('pair', 'Two beams', false), framed),
    when(T('braces', 'Braces', true), framed), when(R('reach', 'Brace size', 0.2, 1, 0.05, 0.7), p => framed(p) && p.braces),
    when(T('clamp', 'Wooden clamps', false), framed), T('collar', 'Wooden collar', false), when(R('cy', 'Collar height', 0.1, 0.9, 0.05, 0.4), p => p.collar),
    R('bands', 'Iron bands', 0, 6, 1, 0), when(R('bw', 'Band height', 0.5, 2, 0.05, 1, '×'), p => p.bands > 0), when(T('nails', 'Nails', true), p => framed(p) || p.collar),
    R('grain', 'Wood cracks', 0, 1, 0.05, 0.7), R('knots', 'Knots', 0, 1, 0.05, 0.5)
  ],
  colors: { wood: ['Posts', '#77604b', 0.9], beam: ['Beams', '#705945', 0.9], brace: ['Braces', '#685340', 0.9], block: ['Clamps and collar', '#7f6750', 0.9], end: ['Cut ends', '#94795c', 0.92], knot: ['Knots', '#5d4a39', 0.9], metal: ['Iron bands', '#5d564f', 0.55, 0.45], bolt: ['Nails and bolts', '#57514c', 0.5, 0.5] },
  looks: { type: {
    banded: { params: { h: 1.6, bands: 2 } },
    tee: { params: { h: 3, w: 0.24, collar: true } },
    yoke: { params: { h: 3, w: 0.24, bh: 0.2, pair: true, clamp: true, collar: true, bands: 1 } },
    corner: { params: { h: 3, w: 0.3, l: 1.7, bh: 0.32, reach: 0.65 } },
    twin: { params: { h: 3, w: 0.24, l: 1.2, bh: 0.2, pair: true, clamp: true, collar: true, bands: 1, braces: false } }
  } },
  shows: (slot, p) => slot === 'beam' ? framed(p) : slot === 'brace' ? framed(p) && p.braces : slot === 'block' ? p.collar || (framed(p) && p.clamp) : slot === 'metal' ? p.bands > 0 : slot === 'bolt' ? p.bands > 0 || (p.nails && (framed(p) || p.collar)) : slot === 'knot' ? p.knots > 0 : true,
  make(b, p) {
    const frame = !!FRAMES[p.type], w = p.w, d = p.w * p.deep, size = min(w, d), twin = p.type === 'twin', corner = p.type === 'corner', chips = b.wear, wood = o => Object.assign({ grain: p.grain, chips }, o);
    const many = (L, k) => round(p.knots * k * clamp(L / 0.75, 0.8, 8)), sunk = size * 0.05; // parts are let into each other by this much, more than the relief takes off
    const nb = frame ? (p.pair ? 2 : 1) : 0, bh = frame ? min(p.bh, p.h * 0.4 / nb) : 0, H = p.h - nb * bh, dist = twin ? w + p.gap : 0, l = max(p.l, dist + w * 1.25), bd = d * 1.06;
    const px = twin ? [-dist / 2, dist / 2] : corner ? [l / 2 - w / 2 - w * 0.04] : [0]; if (corner) b.foot = [px[0], 0];

    // Where everything sits along the post, so that the bands find a free place
    const arm = corner ? l - w * 1.04 : (l - dist - w) / 2, tb = size * 0.72, reach = frame && p.braces ? min(arm - tb * 0.75, H * 0.6, H - tb * 0.85, max(0.35, p.reach * 1.15 * max(arm, 0.5))) : 0, brace = reach > tb * 1.1, foot = H - reach;
    const ch = min(size * (twin ? 0.62 : 0.5), H * 0.4), ct = size * 0.24, cy = p.collar ? clamp(p.cy * p.h, ch / 2 + 0.01 + (dist + w * 1.8) * 0.015, H - ch * 0.6) : -9, hb = size * 0.42 * p.bw, drop = frame && p.clamp ? size * 0.3 : 0, B = [];
    if (p.bands) {
      const top = frame ? H - drop - hb * 0.5 - size * 0.02 : H - max(hb, p.h * 0.13), low = frame ? max(hb, p.h * 0.08) : p.h - top, n = p.bands, free = brace ? foot - tb * 0.95 - hb : top;
      for (let i = 0; i < n; i++) { let y = n === 1 && !frame ? top : frame ? (i ? lerp(low, min(free, top - hb * 1.3), n > 2 ? (i - 1) / (n - 2) : 0) : top) : lerp(low, top, i / (n - 1)); if (p.collar && abs(y - cy) < (ch + hb) * 0.55) y = cy + (y < cy ? -1 : 1) * (ch + hb) * 0.55; if (y > hb * 0.5 + (w + d) * 0.02 && y < H - hb * 0.5 + 1e-6 && !B.some(z => abs(z - y) < hb * 1.05)) B.push(y); }
    }

    px.forEach((x, i) => {
      const q = b.fork(10 + i), s = size * 0.3, dark = B.flatMap(y => [[y - hb / 2, s], [y + hb / 2, s]]); if (p.collar) dark.push([cy - ch / 2, s], [cy + ch / 2, s]); if (frame) dark.push([H, size * 0.7]);
      b.group([x, 0, 0], [0, 0, 0], () => {
        const post = timber(b, q, frame ? H + sunk : p.h, w, d, wood({ mat: 'wood', knots: many(p.h, 1.7), flat: true, open: [false, frame], crook: p.h * 0.0035 * b.wonk, dark }));
        B.forEach((y, j) => { const m = post.mid(y); b.group([m[0], y, m[1]], [b.fork(40 + i * 10 + j).sym(1.2) * b.wonk, 0, b.fork(60 + i * 10 + j).sym(1.6) * b.wonk], () => band(b, b.fork(80 + i * 10 + j), w, d, hb, size)); });
      });
    });

    if (frame) {
      for (let k = 0; k < nb; k++) { // lying along x: the local x of the log points up, its front stays in front
        const q = b.fork(200 + k), L = l * (nb > 1 ? 1 - q.next() * 0.02 * b.wonk : 1), y = H + bh * (k + 0.5) - (k ? sunk / 4 : 0), at = corner ? l / 2 : L / 2, dark = px.flatMap(x => p.clamp ? [-1, 1].map(s => [at - x + s * w * 0.4, size * 0.3]) : []);
        b.group([at, y, 0], [0, 0, 90], () => {
          const beam = timber(b, q, L, bh + (k ? sunk * 0.5 : 0), bd, wood({ mat: 'beam', bev: nb > 1 ? 0.1 : 0.055, knots: many(l, 1.1 / nb), dark }));
          if (p.nails && !p.clamp) for (const f of [0, 2]) beam.side(f, () => { const r = b.fork(220 + k * 4 + f), g = f ? -1 : 1, put = (x, u) => bolt(b, r, size * 0.065, beam.at(f, u * bh * g, at - x)); for (const x of px) put(x + r.sym(w * 0.12), nb > 1 ? 0 : 0.18), nb > 1 || put(x + r.sym(w * 0.12), -0.22); if (l > dist + w * (corner ? 4 : 3.2)) for (const s of corner ? [-1] : [-1, 1]) put(s * (l / 2 - size * 0.55), r.sym(0.2)); });
        });
      }
      // Braces at 45 degrees from the post to the underside of the beam, with both ends cut to fit
      if (brace) for (const s of corner ? [-1] : [-1, 1]) {
        const q = b.fork(300 + s), x0 = (s < 0 ? px[0] - w / 2 : px[px.length - 1] + w / 2) - s * sunk, L = (reach + sunk * 2) * Math.SQRT2, dd = d * 0.7;
        b.group([x0, foot - sunk, 0], [0, 0, -45 * s], () => {
          const t = timber(b, q, L, tb, dd, wood({ mat: 'brace', knots: many(L, 0.5), skew: [-s, s], open: [true, true], dark: [[sunk * 1.5, size * 0.5], [L - sunk * 1.5, size * 0.5]] }));
          if (p.nails && L > tb * 3.4) for (const f of [0, 2]) t.side(f, () => { for (const y of [tb * 0.95, L - tb * 0.95]) bolt(b, q, size * 0.055, t.at(f, q.sym(tb * 0.1), y)); });
        });
      }
      // Clamps: a board in front and one behind hold the beams on the post
      if (p.clamp) px.forEach((x, i) => { for (const f of [0, 180]) {
        const q = b.fork(400 + i * 4 + f), up = size * q.range(0.1, 0.2), y0 = H - drop, L = nb * bh + drop + up, cw = w * 0.84, t = size * 0.3;
        b.group([x, y0, 0], [0, f, 0], () => b.group([q.sym(w * 0.02) * b.wonk, 0, bd / 2 + t / 2 - sunk * 0.6], [0, 0, q.sym(1.2) * b.wonk], () => {
          const c = timber(b, q, L, cw, t, wood({ mat: 'block', plain: 1.8, bev: 0.12, chips: chips * 0.7 })); if (p.nails) c.side(0, () => { for (const v of nb > 1 ? [drop + bh * 0.5, drop + bh * 1.5] : [drop + bh * 0.25, drop + bh * 0.75]) bolt(b, q, size * 0.07, c.at(0, q.sym(cw * 0.12), v)); });
        }));
      } });
    }
    // Collar: two long boards with two short ones between them. Round twin posts it is the crosspiece that ties them.
    if (p.collar) {
      const W = dist + w, over = size * 0.16, L = W + (ct + over) * 2, cx = corner ? px[0] : 0;
      for (const f of [0, 180]) { const q = b.fork(500 + f); b.group([cx, cy, 0], [0, f, 0], () => b.group([L / 2, 0, d / 2 + ct / 2 - sunk * 0.6], [0, 0, 90 + q.sym(0.8) * b.wonk], () => {
        const c = timber(b, q, L, ch, ct, wood({ mat: 'block', plain: 1.8, bev: 0.12, chips: chips * 0.7 })); if (p.nails) c.side(0, () => { for (const x of px) bolt(b, q, size * 0.07, c.at(0, q.sym(ch * 0.1), L / 2 - (x - cx) + q.sym(w * 0.1))); });
      })); }
      for (const s of [-1, 1]) { const q = b.fork(520 + s), D = d - sunk * 0.4; b.group([cx + s * (W / 2 + ct / 2 - sunk * 0.6), cy, D / 2], [-90, 0, 0], () => timber(b, q, D, ct, ch * 0.86, wood({ mat: 'block', plain: 1.8, bev: 0.12, chips: 0, open: [true, true] }))); }
    }
  }
});
})();
