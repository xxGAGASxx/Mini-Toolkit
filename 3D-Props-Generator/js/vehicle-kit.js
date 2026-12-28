/* Pieces the Vehicles props are built from (PS.vehicle).
 *
 * A vehicle faces +z, so its left side is +x. skin() makes a closed body with wheel arches. Windows, seams, lights
 * and lettering are flat outlines that wrap() projects onto the body, so they follow its curves. */
(function () {
'use strict';
const PS = globalThis.PS, { lerp, xform, matMul, invApply, apply, sub, dot, cross, norm, circle } = PS;
const { min, max, sin, cos, PI, abs, hypot, asin, round } = Math;

/* Broken line through [x, y] points with rising x. A number stands for a constant. */
const line = pts => {
  if (typeof pts === 'function') return pts; if (!Array.isArray(pts)) return () => pts || 0;
  return x => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const a = pts[i - 1], c = pts[i]; return lerp(a[1], c[1], (x - a[0]) / (c[0] - a[0])); } return pts[pts.length - 1][1]; };
};

/* ---------- body shell ---------- */
/* s.w width, s.low height of the sill, s.top height of the upper edge by z, s.t heights of the rows from 0 (sill) to 1 (upper edge).
 * By row height t: s.side inset of the sides, s.front and s.back z of the two ends, s.rf and s.rb corner radius.
 * s.bow and s.bowB how far the ends curve back at the corners, s.crown rise of the top in the middle, s.plan inset of the sides by z,
 * s.z stations along the sides, s.arches wheel arches { z, y, r }, s.flare how far the arch lips stand out, s.pin [front, back]:
 * beyond these z the stations close up when an upper row is shorter, s.hole [z0, z1] leaves the top open,
 * s.slot(row, z, inArch) and s.deck color slots. */
const skin = (b, s) => {
  const d = b.detail, nf = s.nf || [1, 2, 3][d], nc = [1, 2, 4][d], T = s.t, J = T.length, top = line(s.top), inn = line(s.side), zf = line(s.front), zb = line(s.back), rf = line(s.rf), rb = line(s.rb == null ? s.rf : s.rb);
  const bow = s.bow || 0, bowB = s.bowB == null ? bow : s.bowB, plan = line(s.plan), low = s.low, crown = s.crown || 0, flare = s.flare || 0;
  const st = []; // stations: z, height of the lower edge, true on an arch
  for (const a of s.arches || []) {
    const n = [6, 10, 16][d], a0 = low > a.y ? asin(min(0.9, (low - a.y) / a.r)) : 0; if (!a0) st.push([a.z + a.r + 0.018, low, 0], [a.z - a.r - 0.018, low, 0]);
    for (let i = 0; i <= n; i++) { const t = lerp(a0, PI - a0, i / n); st.push([a.z + cos(t) * a.r, a.y + sin(t) * a.r, 1]); }
  }
  for (const z of s.z) if (!(s.arches || []).some(a => abs(z - a.z) < a.r + 0.05)) st.push([z, low, 0]);
  st.sort((p, q) => q[0] - p[0]); const zMax = st[0][0], zMin = st[st.length - 1][0], want = s.pin || [zMax, zMin], pin = [min(want[0], ...T.map(t => zf(t) - bow - rf(t) - 0.1)), max(want[1], ...T.map(t => zb(t) + bowB + rb(t) + 0.1))];
  const V = [], F = [], half = (nf + 1 + nc) * 2 + st.length, n = half * 2 - 2, F0 = zf(0.5), B0 = zb(0.5);
  const right = j => {
    const t0 = T[j], out = [], end = (e, zEnd, r, bw) => { // e is 1 for the front end and -1 for the back
      const h0 = s.w / 2 - inn(t0), R = min(r, h0 * 0.9), h = h0 - plan(zEnd - e * (bw + R)), P = [], put = (x, z) => P.push([x, low + t0 * (top(z) - low) + (j === J - 1 ? crown * (1 - (x / h) * (x / h)) : 0), z]);
      for (let i = 0; i <= nf; i++) { const a = i / nf, x = a * (h - R); put(x, zEnd - e * bw * a * a); }
      for (let i = 1; i <= nc; i++) { const a = PI / 2 * i / nc, x = h - R + sin(a) * R; put(x, zEnd - e * (bw + R * (1 - cos(a)))); } return P;
    };
    out.push(...end(1, zf(t0), rf(t0), bow)); const zA = zf(t0) - bow - rf(t0), zB = zb(t0) + bowB + rb(t0);
    for (const [z0, lo, arch] of st) {
      let z = z0; if (z0 > pin[0] && zMax > pin[0]) z = pin[0] + (z0 - pin[0]) * min(1, (zA - 0.012 - pin[0]) / (zMax - pin[0])); if (z0 < pin[1] && zMin < pin[1]) z = pin[1] + (z0 - pin[1]) * min(1, (zB + 0.012 - pin[1]) / (zMin - pin[1]));
      const H = top(z) - low; let y = low + t0 * H, f = 0; if (arch && y < lo + j * 0.024) { y = lo + j * 0.024; if (j < 2) f = flare; } out.push([s.w / 2 - inn((y - low) / H) - plan(z) + f, y, z]);
    }
    out.push(...end(-1, zb(t0), rb(t0), bowB).reverse()); return out;
  };
  for (let j = 0; j < J; j++) { const r = right(j); V.push(...r); for (let i = half - 2; i > 0; i--) V.push([-r[i][0], r[i][1], r[i][2]]); }
  const col = [...Array.from({ length: nf + 1 + nc }, () => [F0, 0]), ...st.map(q => [q[0], q[2]]), ...Array.from({ length: nc + nf + 1 }, () => [B0, 0])];
  for (let j = 0; j < J - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, c = i < half - 1 ? [col[i], col[i + 1]] : [col[n - i], col[(n - i) - 1]]; F.push({ v: [j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i], s: s.slot ? s.slot(j, (c[0][0] + c[1][0]) / 2, c[0][1] && c[1][1]) : undefined }); }
  const lid = (base, up, slot, hole) => { // closes the top or the bottom with strips from side to side
    const lines = [Array.from({ length: nf * 2 + 1 }, (_, i) => base + (nf - i + n) % n)];
    for (let m = nf + 1; m < half - 1 - nf; m++) { const a = V[base + m], l = [base + m]; for (let i = 1; i < nf * 2; i++) { const f = 1 - i / nf; V.push([a[0] * f, a[1] + up * (1 - f * f), a[2]]); l.push(V.length - 1); } l.push(base + n - m); lines.push(l); }
    lines.push(Array.from({ length: nf * 2 + 1 }, (_, i) => base + half - 1 - nf + i));
    for (let m = 0; m < lines.length - 1; m++) { const A = lines[m], B = lines[m + 1], z = [V[A[0]][2], V[B[0]][2]]; if (hole && z[0] < hole[1] + 1e-4 && z[1] > hole[0] - 1e-4) continue; for (let i = 0; i < nf * 2; i++) { const v = [A[i], B[i], B[i + 1], A[i + 1]]; F.push({ v: base ? v : v.reverse(), s: slot }); } }
  };
  lid((J - 1) * n, crown, s.deck, s.hole); if (s.floor !== false) lid(0, 0, s.under || 'dark');
  const part = b.push(V, F, { mat: s.mat || 'body', smooth: s.smooth || 48 }), tOf = (y, z) => (y - low) / (top(z) - low), end = (y, z, fn) => { for (let i = 0; i < 6; i++) z = fn(tOf(y, z)); return z; };
  part.low = low; part.top = top; part.zf = y => end(y, F0, t => zf(t) - bow - rf(t)); part.zb = y => end(y, B0, t => zb(t) + bowB + rb(t)); // ends of the sides at height y
  part.hw = (y, z) => s.w / 2 - inn(tOf(y, z)) - plan(z); return part;
};

/* ---------- projection onto a body ---------- */
const area = o => { let a = 0; o.forEach((p, i) => { const q = o[(i + 1) % o.length]; a += p[0] * q[1] - q[0] * p[1]; }); return a / 2; };
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const convex = o => o.every((p, i) => turn(p, o[(i + 1) % o.length], o[(i + 2) % o.length]) > -1e-9);
const clip = (poly, a, c) => { const out = [], D = p => turn(a, c, p); poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], x = D(p), y = D(q); if (x >= 0) out.push(p); if (x * y < 0) { const t = x / (x - y); out.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); } }); return out; };
/* Facets of a part seen from +z of the frame at/rot, in the coordinates of that frame. */
const facets = (b, part, at, rot, least) => {
  const M = matMul(b.m, xform(at, rot)), key = M.map(x => x.toFixed(4)).join(); part.seen = part.seen || {}; if (part.seen[key]) return part.seen[key];
  const N = part.cn = part.cn || PS.cornerNormals(part), V = part.V.map(v => invApply(M, v)), R = M.slice(); R[3] = R[7] = R[11] = 0; const out = [];
  part.F.forEach((f, i) => {
    if (f.s === 'dark') return; const P = f.v.map(k => V[k]), whole = PS.newell(P, P.map((_, k) => k)), l = PS.len(whole); if (l < 1e-9 || whole[2] / l < 0.02) return;
    const nn = norm(whole), flat = P.length < 4 || P.every(p => abs(dot(sub(p, P[0]), nn)) < 4e-4), W = N[i].map(q => invApply(R, q));
    for (const t of flat && convex(P) ? [P.map((_, k) => k)] : PS.triangulate(P, P.map((_, k) => k))) {
      const p = t.map(k => P[k]), m = norm(PS.newell(p, p.map((_, k) => k))); if (m[2] < least) continue;
      out.push({ p, n: t.map(k => W[k]), m, d: dot(m, p[0]), z0: min(...p.map(q => q[2])), z1: max(...p.map(q => q[2])), box: [min(...p.map(q => q[0])), min(...p.map(q => q[1])), max(...p.map(q => q[0])), max(...p.map(q => q[1]))] });
    }
  });
  return part.seen[key] = out;
};
const mixNormal = (f, x, y) => { // blends the corner normals of a facet
  const P = f.p; for (let i = 1; i < P.length - 1; i++) { const A = P[0], B = P[i], C = P[i + 1], D = turn(A, B, C); if (abs(D) < 1e-12) continue; const u = turn(A, [x, y], C) / D, v = turn(A, B, [x, y]) / D; if (i === P.length - 2 || (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6)) return norm([0, 1, 2].map(k => f.n[0][k] * (1 - u - v) + f.n[i][k] * u + f.n[i + 1][k] * v)); }
  return f.m;
};
/* Lays outlines (lists of [x, y] in the frame o.at, o.rot, looking down its z) onto a part. o.lift is the distance from the surface.
 * o.deep leaves out what lies further back than that behind the nearest point.
 * With o.raise the patch is a slab of that thickness; o.edge colors its rim. */
const wrap = (b, part, outlines, o) => {
  let Q = facets(b, part, o.at, o.rot, o.least || 0.14); if (o.deep && Q.length) { const z = max(...Q.map(f => f.z1)) - o.deep; Q = Q.filter(f => f.z0 > z); }
  const V = [], S = [], F = [], ids = new Map(), up = o.raise || o.lift || 0.003;
  const put = (f, x, y) => { const k = round(x * 5e3) + ',' + round(y * 5e3), m = mixNormal(f, x, y); if (ids.has(k)) { const i = ids.get(k); S[i] = PS.add(S[i], m); return i; } ids.set(k, V.length); V.push([x, y, (f.d - f.m[0] * x - f.m[1] * y) / f.m[2]]); S.push(m); return V.length - 1; };
  for (let g of outlines) {
    if (area(g) < 0) g = g.slice().reverse(); const list = convex(g) ? [g] : PS.triangulate(g.map(p => [p[0], p[1], 0]), g.map((_, i) => i)).map(t => t.map(i => g[i]));
    for (const q of list) { const lo = [min(...q.map(p => p[0])), min(...q.map(p => p[1]))], hi = [max(...q.map(p => p[0])), max(...q.map(p => p[1]))];
      for (const f of Q) {
        if (f.box[0] > hi[0] || f.box[2] < lo[0] || f.box[1] > hi[1] || f.box[3] < lo[1]) continue; let c = q; for (let i = 0; i < f.p.length && c.length > 2; i++) c = clip(c, f.p[i], f.p[(i + 1) % f.p.length]);
        if (c.length < 3 || abs(area(c)) < 2e-7) continue; const v = c.map(p => put(f, p[0], p[1])).filter((x, i, l) => x !== l[(i + 1) % l.length]); if (new Set(v).size > 2) F.push({ v, s: o.slot });
      } }
  }
  if (!F.length) return null; const nrm = S.map(norm), base = V.slice(), P = V.map((v, i) => PS.add(v, PS.mul(nrm[i], up)));
  if (o.raise && b.detail) { const E = new Set(); for (const f of F) f.v.forEach((x, i) => E.add(x + '_' + f.v[(i + 1) % f.v.length])); for (const f of F.slice()) f.v.forEach((x, i) => { const y = f.v[(i + 1) % f.v.length]; if (E.has(y + '_' + x)) return; const m = norm(cross(sub(base[y], base[x]), nrm[x])), k = P.length; P.push(PS.sub(base[x], PS.mul(nrm[x], 0.001)), PS.sub(base[y], PS.mul(nrm[y], 0.001)), P[y], P[x]); nrm.push(m, m, m, m); F.push({ v: [k, k + 1, k + 2, k + 3], s: o.edge }); }); }
  return b.push(P, F, { over: true, nrm, mat: o.mat, at: o.at, rot: o.rot, tint: o.tint, shade: o.shade });
};
/* Height of a part's surface over the point x, y of a frame, or null beside it. */
const touch = (b, part, at, rot, x, y) => { let z = null; for (const f of facets(b, part, at, rot, 0.14)) if (f.box[0] <= x + 1e-6 && f.box[2] >= x - 1e-6 && f.box[1] <= y + 1e-6 && f.box[3] >= y - 1e-6 && f.p.every((p, i) => turn(p, f.p[(i + 1) % f.p.length], [x, y]) >= -1e-7)) { const h = (f.d - f.m[0] * x - f.m[1] * y) / f.m[2]; if (z == null || h > z) z = h; } return z; };

/* Outlines: rounded corners, bands along a path, rectangles. */
const soft = (b, P, r) => { const n = [1, 3, 5][b.detail], out = []; if (area(P) < 0) P = P.slice().reverse(); P.forEach((p, i) => { const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length], R = p[2] == null ? r : p[2], la = hypot(a[0] - p[0], a[1] - p[1]), lc = hypot(c[0] - p[0], c[1] - p[1]), k = min(R, la * 0.45, lc * 0.45); if (k < 1e-3) { out.push([p[0], p[1]]); return; } const A = [lerp(p[0], a[0], k / la), lerp(p[1], a[1], k / la)], C = [lerp(p[0], c[0], k / lc), lerp(p[1], c[1], k / lc)]; for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * C[0], u * u * A[1] + 2 * u * t * p[1] + t * t * C[1]]); } }); return out; };
const rect = (x0, y0, x1, y1) => [[min(x0, x1), min(y0, y1)], [max(x0, x1), min(y0, y1)], [max(x0, x1), max(y0, y1)], [min(x0, x1), max(y0, y1)]];
const band = (path, w, closed) => { // quads with mitred joints
  const n = path.length, L = path.map((p, i) => {
    const a = i || closed ? path[(i + n - 1) % n] : null, c = i < n - 1 || closed ? path[(i + 1) % n] : null, dir = (u, v) => { const l = hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[0] - u[0]) / l, (v[1] - u[1]) / l]; };
    const e1 = a ? dir(a, p) : dir(p, c), e2 = c ? dir(p, c) : e1, m = [-(e1[1] + e2[1]), e1[0] + e2[0]], k = max(0.5, (m[0] * -e1[1] + m[1] * e1[0]) || 1); return [[p[0] + m[0] / k * w / 2, p[1] + m[1] / k * w / 2], [p[0] - m[0] / k * w / 2, p[1] - m[1] / k * w / 2]];
  }), out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const A = L[i], B = L[(i + 1) % n]; out.push([A[1], B[1], B[0], A[0]]); } return out;
};
/* Stroke letters on a grid 4 wide and 6 tall. A stroke marked / is cut level at both ends, which keeps sharp corners full. */
const FONT = { A: '00 05 16 36 45 40|03 43', B: '00 06 36 45 44 33 03|33 42 41 30 00', C: '45 36 16 05 01 10 30 41', D: '00 06 36 45 41 30 00', E: '46 06 00 40|03 33', F: '46 06 00|03 33', G: '45 36 16 05 01 10 30 41 43 23', H: '00 06|40 46|03 43', I: '00 06', J: '46 41 30 10 01', K: '00 06|/46 03|/03 40', L: '06 00 40', M: '00 06|40 46|/06 22|/46 22', N: '00 06|40 46|/06 40', O: '05 16 36 45 41 30 10 01 05', P: '00 06 36 45 44 33 03', R: '00 06 36 45 44 33 03|23 40', S: '45 36 16 05 04 13 33 42 41 30 10 01', T: '06 46|26 20', U: '06 01 10 30 41 46', V: '/06 20|/46 20', W: '/06 10|/10 23|/23 30|/30 46', X: '/00 46|/06 40', Y: '/06 23|/46 23|23 20', Z: '06 46|/46 00|00 40', 0: '05 16 36 45 41 30 10 01 05', 1: '05 26 20', 2: '05 16 36 45 44|/44 00|00 40', 3: '05 16 36 45 44 33 13|33 42 41 30 10 01', 4: '30 36 02 42', 5: '46 06 03 33 42 41 30 10 01', 6: '45 36 16 05 01 10 30 41 42 33 03', 7: '06 46|/46 10', 8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33', 9: '01 10 30 41 45 36 16 05 04 13 43', '-': '03 43' };
/* Outlines of a word, h tall, centered on x, y. o.bold is the stroke width and o.wide the letter width, as parts of h. */
const text = (word, h, x, y, o) => {
  o = o || {}; const t = h * (o.bold || 0.17), w = h * (o.wide || 0.56), gap = h * 0.14, W = c => c === ' ' ? w * 0.55 : c === 'I' ? t : c === '1' ? w * 0.6 : w, list = String(word).split(''), out = []; let at = (x || 0) - (list.reduce((s, c) => s + W(c) + gap, 0) - gap) / 2;
  for (const c of list) { const k = c === 'I' ? 0 : ((c === '1' ? w * 1.2 : w) - t) / 4, v = (h - t) / 6; for (const s of (FONT[c] || '').split('|')) if (s) { if (s[0] === '/') { const e = s.slice(1).split(' ').map(q => [+q[0], (y || 0) - h / 2 + t / 2 + +q[1] * v + (q[1] === '6' ? t / 2 : q[1] === '0' ? -t / 2 : 0)]), dx = abs(e[1][0] - e[0][0]) * k, dy = abs(e[1][1] - e[0][1]), g = min(t * hypot(dx, dy) / dy, t * 1.6), X = c => at + t / 2 + c * k + (c === 0 ? (g - t) / 2 : c === 4 ? (t - g) / 2 : 0); out.push([[X(e[0][0]) - g / 2, e[0][1]], [X(e[1][0]) - g / 2, e[1][1]], [X(e[1][0]) + g / 2, e[1][1]], [X(e[0][0]) + g / 2, e[0][1]]]); continue; } const P = s.split(' ').map(q => [at + t / 2 + +q[0] * k, (y || 0) - h / 2 + t / 2 + +q[1] * v]), ring = P.length > 2 && s.slice(0, 2) === s.slice(-2), end = (i, j) => { const a = P[i], c = P[j], l = hypot(a[0] - c[0], a[1] - c[1]); if (l && (abs(a[0] - c[0]) < 1e-6 || abs(a[1] - c[1]) < 1e-6)) P[i] = [a[0] + (a[0] - c[0]) / l * t / 2, a[1] + (a[1] - c[1]) / l * t / 2]; }; if (!ring) { end(0, 1); end(P.length - 1, P.length - 2); } out.push(...band(ring ? P.slice(0, -1) : P, t, ring)); } at += W(c) + gap; } return out.map(g => area(g) < 0 ? g.reverse() : g);
};
const wordWidth = (word, h, o) => { const P = text(word, h, 0, 0, o).flat().map(p => p[0]); return max(...P) - min(...P); };

/* Short forms for one body: side() takes [z, y] outlines for both sides (or one: only = 1 left, -1 right), label() takes outlines that
 * are read from the outside, around the point z, y. front() and rear() take [x, y], roof() takes [x, z]. */
const on = (b, part) => {
  const O = [0, 0, 0], put = (P, o, rot, at) => wrap(b, part, P, Object.assign({}, o, { at: at || O, rot }));
  return {
    part, side: (P, o) => { for (const s of o.only ? [o.only] : [1, -1]) put(P.map(g => g.map(p => [-s * p[0], p[1]])), o, [0, 90 * s, 0]); },
    label: (s, P, z, y, o) => put(P.map(g => g.map(p => [p[0] - s * z, p[1] + y])), o, [0, 90 * s, 0]),
    front: (P, o) => put(P, Object.assign({ deep: 0.5 }, o), O), rear: (P, o) => put(P, Object.assign({ deep: 0.5 }, o), [0, 180, 0]), roof: (P, o) => put(P.map(g => g.map(p => [p[0], -p[1]])), o, [-90, 0, 0]),
    x: (z, y) => touch(b, part, O, [0, 90, 0], -z, y), zf: (x, y) => touch(b, part, O, O, x, y), zb: (x, y) => { const z = touch(b, part, O, [0, 180, 0], -x, y); return z == null ? null : -z; }, y: (x, z) => touch(b, part, O, [-90, 0, 0], x, -z),
    seam(paths, o) { this.side(paths.flatMap(q => band(q, (o && o.w) || 0.011)), Object.assign({ mat: 'dark', lift: 0.0035 }, o)); }
  };
};
/* A window: dark seal, glass and a soft reflection. put is one of the methods of on(). */
const pane = (b, put, P, o) => {
  o = o || {}; const r = o.r == null ? 0.05 : o.r, seal = o.seal == null ? 0.024 : o.seal, A = soft(b, P, r); if (seal) put([A], Object.assign({ mat: 'trim', raise: 0.006 }, o.o)); const G = seal ? PS.inset(A, seal) : A;
  put([G], Object.assign({ mat: o.mat || 'glass', lift: seal ? 0.0085 : o.lift || 0.0085 }, o.o));
  if (o.shine !== false && b.detail) { const x = G.map(p => p[0]), y = G.map(p => p[1]), x0 = min(...x), x1 = max(...x), y0 = min(...y), y1 = max(...y), h = y1 - y0, w = min(h * 0.5, (x1 - x0) * 0.3), s = o.flip ? -1 : 1, cx = lerp(x0, x1, 0.5); for (const [a, k] of [[-0.45, 0.62], [0.42, 0.22]]) { let g = [[cx + s * (a * w - h * 0.18), y0], [cx + s * (a * w + k * w - h * 0.18), y0], [cx + s * (a * w + k * w + h * 0.18), y1], [cx + s * (a * w + h * 0.18), y1]]; if (area(g) < 0) g.reverse(); if (area(G) < 0) G.reverse(); for (let i = 0; i < G.length && g.length > 2; i++) g = clip(g, G[i], G[(i + 1) % G.length]); if (g.length > 2) put([g], Object.assign({ mat: 'shine', lift: 0.0105 }, o.o)); } }
};

/* ---------- wheels ---------- */
/* Wheel with its center at `at`; the sign of x says which side it is on. o.kind alloy, steel, truck; o.steer degrees; o.lugs coarse tread;
 * o.dual adds the inner tire of a twin wheel, o.pose turns the place of the wheel with a trailer. */
const wheel = (b, name, at, r, w, o) => {
  const s = at[0] < 0 ? -1 : 1, h = w / 2, kind = o.kind || 'steel', n = 4 * round(b.seg(kind === 'truck' ? 20 : 24, 10) / 4), k = o.rim || (kind === 'truck' ? 0.56 : 0.66), ri = r * k, deep = o.deep ? 0.25 : 0.72;
  const tire = (y, inner) => { if (inner) { b.lathe([[ri, y - h * 0.8], [r * 0.93, y - h * 0.95], [r, y - h * 0.7], [r, y + h * 0.7], [r * 0.93, y + h * 0.95]], n, { caps: false, mat: 'tire', smooth: 48 }); return; } const P = [[ri, y - h * 0.8], [r * lerp(k, 1, 0.55), y - h, 0], [r * 0.955, y - h * 0.9], [r, y - h * 0.68]]; if (b.detail > (kind === 'truck' ? 1 : 0)) for (const c of b.detail > 1 ? [-0.3, 0.3] : [0]) P.push([r, y + h * (c - 0.07)], [r * 0.965, y + h * (c - 0.05)], [r * 0.965, y + h * (c + 0.05)], [r, y + h * (c + 0.07)]); P.push([r, y + h * 0.68], [r * 0.955, y + h * 0.9], [r * lerp(k, 1, 0.55), y + h, 0], [ri, y + h * 0.8]); b.lathe(P, n, { caps: false, mat: 'tire', smooth: 48 }); };
  const place = o.pose ? apply(o.pose, at) : at;
  b.moving(name, place, [0, (o.steer || 0) + (o.yaw || 0), 0], () => b.group([0, 0, 0], [0, 0, -90 * s], () => {
    tire(0); if (o.dual) tire(-w * 1.12, true);
    if (o.lugs && b.detail) { const m = 18; for (let i = 0; i < m; i++) for (const e of [1, -1]) b.group([0, 0, 0], [0, (i + (e > 0 ? 0 : 0.5)) * 360 / m, 0], () => b.box(r * 0.17, h * 0.74, r * 0.07, { at: [0, e * h * 0.52, r * 0.968], mat: 'tire', bev: 0, top: e > 0 ? [0.75, 1] : [1.2, 1] })); }
    const in0 = -h * 0.6 - (o.dual ? w * 1.12 : 0); b.lathe([[0, in0], [ri * 1.01, in0]], n, { caps: false, mat: 'dark' });
    if (kind === 'alloy') {
      b.lathe([[ri * 1.02, h * 0.78], [ri * 1.0, h * 0.88], [ri * 0.93, h * 0.86], [ri * 0.88, h * 0.3]], n, { caps: false, mat: 'rim', smooth: 40 }); b.lathe([[ri * 0.9, h * 0.3], [0, h * 0.3]], n, { caps: false, mat: 'dark' });
      const m = o.spokes || 5; for (let i = 0; i < m; i++) b.group([0, 0, 0], [0, i * 360 / m, 0], () => { const a = ri * 0.13, c = ri * (m > 5 ? 0.075 : 0.105), e = ri * (m > 5 ? 0.095 : 0.16); if (b.detail) for (const q of [1, -1]) b.extrude([[q * a * 0.45 - c * 0.5, ri * 0.16], [q * a * 0.45 + c * 0.5, ri * 0.16], [q * e + c * 0.55, ri * 0.93], [q * e - c * 0.55, ri * 0.93]], h * 0.3, { at: [0, h * 0.62, 0], rot: [-90, 0, 0], mat: 'rim', back: false, bev: h * 0.05 }); else b.extrude([[-a, ri * 0.16], [a, ri * 0.16], [a * 1.3, ri * 0.93], [-a * 1.3, ri * 0.93]], h * 0.3, { at: [0, h * 0.62, 0], rot: [-90, 0, 0], mat: 'rim', back: false, bev: 0 }); });
      b.cyl(ri * 0.25, h * 0.5, b.seg(12, 8), { at: [0, h * 0.58, 0], mat: 'rim', bev: h * 0.06 }); b.cyl(ri * 0.12, h * 0.2, b.seg(10, 6), { at: [0, h * 0.76, 0], mat: 'trim', bev: h * 0.03 });
    } else {
      const big = kind === 'truck', y0 = h * (big ? (o.deep ? 0.1 : 0.62) : 0.42); // face of the disc
      b.lathe([[ri * 1.02, h * 0.78], [ri, h * 0.9], [ri * 0.92, h * 0.88], [ri * 0.86, y0], [ri * 0.62, y0 + h * 0.1], [ri * 0.42, y0 + h * (big && o.deep ? -0.02 : 0.16)], [0, y0 + h * 0.16]], n, { caps: false, mat: 'rim', smooth: 42 });
      const m = big ? 8 : 10; if (b.detail) for (let i = 0; i < m; i++) { const a = PI * 2 * i / m; b.decal(circle(ri * (big ? 0.085 : 0.062), b.detail > 1 ? 10 : 7).map(p => [p[0] * 1.35, p[1]]), { at: [sin(a) * ri * 0.735, y0 + h * 0.058 + 0.003, cos(a) * ri * 0.735], rot: [-90, 0, 0], mat: 'dark' }); }
      if (big && b.detail) for (let i = 0; i < 8; i++) { const a = PI * 2 * (i + 0.5) / 8; b.stud(ri * 0.052, [sin(a) * ri * 0.5, y0 + h * 0.07, cos(a) * ri * 0.5], 'y', { mat: 'metal', tall: 1.1 }); }
      const c = big ? 0.27 : o.cap ? 0.6 : 0.22, H = h * (big ? (o.deep ? 0.95 : 0.55) : 0.34); b.lathe([[ri * c, y0], [ri * c * 0.92, y0 + H * 0.8], [ri * c * 0.6, y0 + H], [0, y0 + H]], b.seg(big ? 12 : 16, 8), { caps: false, mat: big ? 'metal' : 'rim', smooth: 45 });
    }
  }));
};
/* Four or more wheels. axles: [{ z, steer, twin, kind, deep, lugs }], x is the outer face of the tires. */
const axles = (b, list, x, r, w, o) => list.forEach((a, i) => { for (const s of [1, -1]) wheel(b, 'Wheel' + (s > 0 ? 'L' : 'R') + (i + 1 + (o.from || 0)), [s * (x - w / 2), r, a.z], r, w, Object.assign({}, o, a)); });

/* ---------- fittings ---------- */
/* Number plate, front +z. */
const plate = (b, q, at, rot, w) => b.group(at, rot, () => { w = w || 0.46; const h = w * 0.24; b.box(w + 0.02, h + 0.02, 0.016, { at: [0, 0, 0.004], mat: 'trim', bev: 0.004 }); PS.quad(b, w, h, { at: [0, 0, 0.0135], mat: 'plate' }); const L = 'ABCDEFGHKLMNPRSTUVXYZ', word = q.pick(L) + q.pick(L) + ' ' + q.int(100, 999); if (b.detail) for (const g of text(word, h * 0.62, 0, 0, { bold: 0.16 })) b.decal(g, { at: [0, 0, 0.015], mat: 'trim' }); });
/* Door mirror; s is the side, at the point where its arm leaves the body. */
const mirror = (b, s, at, k, o) => b.group(at, null, () => { o = o || {}; const w = 0.2 * k, h = (o.tall || 0.13) * k, d = 0.1 * k; b.box(0.1 * k, 0.035 * k, 0.05 * k, { at: [s * 0.03 * k, 0, 0], rot: [0, 0, s * 12], mat: 'trim' }); b.box(w, h, d, { at: [s * (0.06 * k + w / 2), h * 0.28, 0], rot: [0, s * -6, 0], mat: o.mat || 'body', bev: 0.032 * k, top: [0.9, 0.86] }); b.group([s * (0.06 * k + w / 2), h * 0.28, -d / 2 - 0.001], [0, 180 + s * -6, 0], () => PS.quad(b, w * 0.8, h * 0.68, { mat: 'shine' })); });
/* Truck mirror on a tube frame. */
const bigMirror = (b, s, at, h) => b.group(at, null, () => { const x = s * 0.2; b.sweep([[0, h * 0.62, -0.02], [x, h * 0.66, 0.04], [x, -h * 0.3, 0.04], [0, -h * 0.34, -0.02]], 0.011, b.seg(6, 4), { mat: 'trim' }); b.box(0.2, h, 0.07, { at: [x + s * 0.01, h * 0.16, 0], mat: 'trim', bev: 0.02 }); b.group([x + s * 0.01, h * 0.16, -0.0365], [0, 180, 0], () => { PS.quad(b, 0.16, h * 0.62, { at: [0, h * 0.12, 0], mat: 'shine' }); PS.quad(b, 0.16, h * 0.19, { at: [0, -h * 0.34, 0], mat: 'shine' }); }); });
/* Roof bar with warning lights, centered on at. cols: color slots from +x to -x. */
const lightbar = (b, at, w, o) => b.group(at, null, () => {
  o = o || {}; const cols = o.cols || ['red', 'blue'], h = o.h || 0.11, d = o.d || 0.26; for (const s of [1, -1]) b.box(0.05, 0.05, d * 0.7, { at: [s * w * 0.34, 0.012, 0], mat: 'trim', bev: 0.01 });
  b.box(w, h * 0.3, d, { at: [0, 0.03 + h * 0.15, 0], mat: 'trim', bev: 0.012 }); const m = w * 0.16, l = (w - m) / 2; b.box(m, h * 0.8, d * 0.9, { at: [0, 0.03 + h * 0.6, 0], mat: 'trim', bev: 0.014 });
  for (const s of [1, -1]) { b.box(l - 0.012, h * 0.74, d * 0.94, { at: [s * (m / 2 + l / 2), 0.03 + h * 0.64, 0], mat: cols[s > 0 ? 0 : 1], bev: 0.03, top: [0.97, 0.8] }); if (b.detail) for (const q of [-0.24, 0.24]) b.box(0.012, h * 0.78, d * 0.96, { at: [s * (m / 2 + l * (0.5 + q)), 0.03 + h * 0.64, 0], mat: 'trim', bev: 0.004, top: [1, 0.82] }); }
});
/* Round warning lamp. */
const beacon = (b, at, r, mat) => b.group(at, null, () => { b.cyl(r * 1.15, r * 0.5, b.seg(12, 7), { at: [0, r * 0.25, 0], mat: 'trim' }); b.lathe([[r, r * 0.45], [r * 0.96, r * 1.4], [r * 0.6, r * 1.95], [0, r * 2.05]], b.seg(12, 7), { caps: false, mat, smooth: 60 }); });
/* Wiper lying on a front window: from its axle to the tip, both [x, y]. */
const wiper = (b, S, a, c) => { if (!b.detail) return; const P = u => { const x = lerp(a[0], c[0], u), y = lerp(a[1], c[1], u), z = S.zf(x, y); return z == null ? null : [x, y, z + 0.016]; }, L = [0, 0.33, 0.66, 1].map(P).filter(Boolean); if (L.length > 1) b.sweep(L, 0.0085, 4, { mat: 'trim' }); };
const handle = (b, S, z, y, o) => { o = o || {}; for (const s of o.only ? [o.only] : [1, -1]) { const x = S.x(z, y); if (x != null) b.box(0.022, o.h || 0.026, o.l || 0.15, { at: [s * (x + 0.012), y, z], mat: o.mat || 'trim', bev: 0.007 }); } };
/* Tube along a path given for the left side and mirrored to the right. */
const pair = (fn) => { for (const s of [1, -1]) fn(s); };
/* Frame rails with cross members, from z0 to z1; y is the upper edge. */
const chassis = (b, z0, z1, y, o) => { o = o || {}; const x = o.x || 0.42, h = o.h || 0.2; for (const s of [1, -1]) b.box(0.08, h, z1 - z0, { at: [s * x, y - h / 2, (z0 + z1) / 2], mat: 'frame', bev: 0.01 }); const n = max(2, round((z1 - z0) / 1.1)); for (let i = 0; i <= n; i++) b.box(x * 2, h * 0.6, 0.07, { at: [0, y - h * 0.52, lerp(z0 + 0.05, z1 - 0.05, i / n)], mat: 'frame', bev: 0 }); };
/* Axle beam with a differential. */
const beam = (b, z, r, x) => { b.cyl(0.065, x * 2, b.seg(8, 5), { at: [0, r, z], rot: [0, 0, 90], mat: 'frame', bev: 0 }); PS.ball(b, 0.17, { at: [0, r, z], mat: 'frame', seg: 10, rings: 4 + b.detail }); for (const s of [1, -1]) b.box(0.07, 0.06, 0.95, { at: [s * 0.5, r + 0.13, z], mat: 'frame', bev: 0 }); };
/* Curved mudguard over one wheel or a pair of axles. */
const guard = (b, s, x, z0, z1, y, r, w, o) => { const n = 3 + b.detail * 3, P = [], a = (o && o.a) || 78; for (let i = 0; i <= n; i++) { const t = a * PI / 180 * (1 - i / n); P.push([z1 + sin(t) * r, y + cos(t) * r]); } for (let i = 0; i <= n; i++) { const t = -a * PI / 180 * i / n; P.push([z0 + sin(t) * r, y + cos(t) * r]); } const pts = P.filter((p, i) => !i || hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-3); PS.sheet(b, pts.length - 1, 1, (u, v, side) => { const p = pts[round(u * (pts.length - 1))]; return [x - w / 2 + (s > 0 ? v : 1 - v) * w, p[1] + (side > 0 ? 0.012 : 0), p[0]]; }, { mat: (o && o.mat) || 'trim', smooth: 40, scale: 1 }); };
/* Brackets that carry something of length l beside the frame, out to x. */
const hang = (b, x, y, z, l) => { const s = Math.sign(x), a = 0.36; for (const e of [-0.32, 0.32]) b.box(abs(x) - a, 0.1, 0.07, { at: [s * (abs(x) + a) / 2, y, z + e * l], mat: 'frame', bev: 0 }); };
/* Fuel tank along z, hung on the frame. */
const fuel = (b, at, r, l) => { hang(b, at[0], at[1] + r * 0.85, at[2], l); b.group(at, [90, 0, 0], () => { b.cyl(r, l, b.seg(16, 9), { mat: 'chrome', bev: r * 0.16 }); if (b.detail) for (const y of [-0.3, 0.3]) b.cyl(r * 1.02, 0.045, b.seg(16, 9), { at: [0, y * l, 0], mat: 'trim', bev: 0 }); }); };
/* Round or square lamp facing +z. */
const lamp = (b, at, rot, r, mat, o) => b.group(at, rot, () => { b.cyl(r * 1.18, r * 0.5, b.seg(14, 8), { at: [0, 0, r * 0.1], rot: [90, 0, 0], mat: (o && o.ring) || 'chrome', bev: r * 0.1 }); b.lathe([[r, 0], [r * 0.72, r * 0.16], [0, r * 0.24]], b.seg(14, 8), { at: [0, 0, r * 0.34], rot: [90, 0, 0], caps: false, mat, smooth: 60 }); });
const boxLamp = (b, at, rot, w, h, mat, o) => b.group(at, rot, () => { b.box(w + 0.03, h + 0.03, 0.05, { mat: (o && o.ring) || 'trim', bev: 0.012 }); const list = Array.isArray(mat) ? mat : [mat], k = w / list.length; list.forEach((m, i) => b.box(k - 0.006, h, 0.03, { at: [-w / 2 + k * (i + 0.5), 0, 0.022], mat: m, bev: 0.01 })); });
const ladder = (b, at, rot, w, h, o) => b.group(at, rot, () => { for (const s of [1, -1]) b.box(0.03, h, 0.02, { at: [s * w / 2, h / 2, 0], mat: (o && o.mat) || 'metal', bev: 0.004 }); const n = max(2, round(h / 0.28)); for (let i = 0; i < n; i++) b.cyl(0.012, w, b.seg(6, 4), { at: [0, h * (i + 0.5) / n, 0], rot: [0, 0, 90], mat: (o && o.mat) || 'metal', bev: 0 }); });

/* Colors shared by the vehicles; a prop names the slots it uses and what it changes. */
const COLORS = {
  body: ['Body', '#3f74ad', 0.32, 0.2], body2: ['Second color', '#eef0ee', 0.35, 0.1], cab: ['Cab', '#c9452f', 0.35, 0.15], box: ['Cargo body', '#e9ebe8', 0.5, 0.1], frame: ['Chassis', '#2c3237', 0.6, 0.4],
  trim: ['Black trim', '#23282c', 0.65], dark: ['Gaps and underside', '#14181b', 0.95], glass: ['Glass', '#2f4d5d', 0.1, 0.15], shine: ['Reflections', '#54788a', 0.1, 0.15], chrome: ['Bright metal', '#c3cbd0', 0.22, 0.85], metal: ['Metal parts', '#8f9aa1', 0.4, 0.75],
  head: ['Headlights', '#fff4d6', 0.2, 0, 0.45], tail: ['Rear lights', '#d8231c', 0.25, 0, 0.35], amber: ['Turn signals', '#f79a1c', 0.25, 0, 0.35], red: ['Warning light, red', '#ee2a22', 0.2, 0, 0.6], blue: ['Warning light, blue', '#2565f0', 0.2, 0, 0.6],
  tire: ['Tires', '#24282b', 0.92], rim: ['Wheel rims', '#b6bfc5', 0.3, 0.75], plate: ['Number plates', '#f2f1e8', 0.55], paint: ['Lettering', '#1f2a44', 0.6]
};
const colors = (list, own) => { const o = {}; for (const k of list.split(' ')) o[k] = (own && own[k]) || COLORS[k]; for (const k in own || {}) if (!o[k]) o[k] = own[k]; return o; };
const STYLE = { wonk: 0, wear: 0, grad: 0.32, edge: 0.4, tint: 0.4 };

PS.vehicle = { line, skin, wrap, touch, soft, rect, band, text, wordWidth, on, pane, wheel, axles, plate, mirror, bigMirror, lightbar, beacon, wiper, handle, pair, chassis, beam, guard, hang, fuel, lamp, boxLamp, ladder, colors, STYLE, clip, area };
})();
