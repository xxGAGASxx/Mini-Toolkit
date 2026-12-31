/* Concrete panel fence: precast panels with a faceted field that stand in heavy blocks, with barbed wire on steel arms.
 *
 * The fence runs along nodes on the ground. A panel stands between two nodes, so corners, arcs and rings are made of flat panels,
 * and every node carries one block and one or two arms. A heading of a degrees points to [cos a, -sin a]; the front of a panel
 * faces the outside of a positive turn.
 *
 * Both sides of a panel are sheets, as in props-locations.js: lists of flat convex polygons of [u, v, d], where u runs along the
 * panel, v up and d is the height above the frame (0 or less). The rim is hung on the edges of these polygons that lie on the outline,
 * so it also closes the ragged edge of a broken panel. Cracks and pits are cut along the same polygons and follow every facet. */
(function () {
'use strict';
const PS = globalThis.PS, { R, S, T, prop, lerp, clamp, noise, RAD, norm, cross } = PS, { fbm, smooth } = PS.nature, { when, pt, area, keep, without, hole, rect, lines, Net } = PS.place, F = PS.facade;
const { min, max, sin, cos, tan, PI, round, abs, ceil, hypot, floor } = Math;

/* Facets of one cell of the field as [u, v, height], all from 0 to 1. a and c are the widths of the slopes of a flat-topped cell. */
const flatTop = (a, c) => [[[a, c, 1], [1 - a, c, 1], [1 - a, 1 - c, 1], [a, 1 - c, 1]], [[0, 0, 0], [1, 0, 0], [1 - a, c, 1], [a, c, 1]], [[1, 0, 0], [1, 1, 0], [1 - a, 1 - c, 1], [1 - a, c, 1]], [[1, 1, 0], [0, 1, 0], [a, 1 - c, 1], [1 - a, 1 - c, 1]], [[0, 1, 0], [0, 0, 0], [a, c, 1], [a, 1 - c, 1]]];
const fanOf = (P, tip) => P.map((p, i) => [p, P[(i + 1) % P.length], tip]);
const CELLS = {
  facet: () => { const a = 0.27, c = 0.1, y1 = 0.77, y0 = 0.08, z = c / a; return [[[c, y0, z], [1 - c, y0, z], [1 - a, y1, 1], [a, y1, 1]], [[a, y1, 1], [1 - a, y1, 1], [1, 1, 0], [0, 1, 0]], [[0, 0, 0], [c, y0, z], [a, y1, 1], [0, 1, 0]], [[1, 0, 0], [1, 1, 0], [1 - a, y1, 1], [1 - c, y0, z]], [[0, 0, 0], [1, 0, 0], [1 - c, y0, z], [c, y0, z]]]; },
  pyramid: () => fanOf([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [0.5, 0.5, 1]),
  diamond: () => { const M = [[0.5, 0, 0], [1, 0.5, 0], [0.5, 1, 0], [0, 0.5, 0]]; return [...fanOf(M, [0.5, 0.5, 1]), ...[[1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 0]].map((c, i) => [c, M[(i + 1) % 4], M[i]])]; },
  block: () => flatTop(0.14, 0.14),
  ribs: ch => flatTop(0.2, min(0.2, 0.05 / ch)),
  plain: () => [[[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]]
};
/* Outline moved inwards, by its own distance at every edge. Edge i runs from point i to the next one. */
const inward = (O, D) => O.map((p, i) => {
  const m = O.length, a = O[(i + m - 1) % m], c = O[(i + 1) % m], N = [[a, p], [p, c]].map(([s, t]) => { const l = hypot(t[0] - s[0], t[1] - s[1]); return [(s[1] - t[1]) / l, (t[0] - s[0]) / l]; }), d0 = D[(i + m - 1) % m], d1 = D[i], w = N[0][0] * N[1][1] - N[0][1] * N[1][0];
  return abs(w) < 1e-3 ? [p[0] + N[1][0] * max(d0, d1), p[1] + N[1][1] * max(d0, d1)] : [p[0] + (d0 * N[1][1] - d1 * N[0][1]) / w, p[1] + (N[0][0] * d1 - N[1][0] * d0) / w];
});
/* A polygon cut along the lines u = c or v = c. */
const slices = (P, k, L) => { const out = []; for (const c of L) { const a = keep(P, p => c - p[k]); if (a.length) out.push(a); P = keep(P, p => p[k] - c); if (!P.length) return out; } out.push(P); return out; };
const dice = (P, us, vs) => slices(P, 0, us).flatMap(Q => slices(Q, 1, vs));

/* One side of a panel. g is the outline: { O, D, slot (per edge), dent (per point), breaks, tenons }. o: fields, tone, thick. */
const side = (b, n, marks, q, g, o) => {
  const { O, thick } = g, m = O.length, I = inward(O, g.bevel), us = O.map(p => p[0]), vs = O.map(p => p[1]), u0 = min(...us), u1 = max(...us), v0 = min(...vs), v1 = max(...vs), sheet = [], f = o.sheet, step = [1.3, 0.4, 0.22][b.detail];
  const breaks = g.breaks.map(P => hole(P.map(i => i == null ? g.center : I[i]))), cut = g.corners.map(P => hole(P.map(([i, j]) => [i < 0 ? (i === -1 ? u0 : u1) : I[i][0], j < 0 ? v0 - 0.01 : I[j][1]]))), rims = I.map((p, i) => [p, I[(i + 1) % m]]);
  /* The part of rim i that the edge from p to r covers, as two places from 0 to 1 along the rim, or null. */
  const onRim = (p, r, i) => {
    const [a, c] = rims[i], x = c[0] - a[0], y = c[1] - a[1], l = hypot(x, y); if (l < 1e-6 || [p, r].some(v => abs((v[0] - a[0]) * y - (v[1] - a[1]) * x) / l > 2e-5)) return null;
    const [s, t] = [p, r].map(v => clamp(((v[0] - a[0]) * x + (v[1] - a[1]) * y) / l / l, 0, 1)); return abs(s - t) * l < 1e-5 ? null : [s, t];
  };
  const col = (p, k) => { const t = o.tone(p[0], p[1]), e = (k || 1) * (1 + 0.3 * p[2] / o.deep); return pt(p[0], p[1], p[2], t.map(x => x * e)); };
  const lay = (P, holes, e) => {
    for (const Q of without(P, holes)) {
      if (Q.length < 3 || abs(area(Q)) < 1e-7) continue; n.face(f, Q.map(p => col(p)), 'stone', e); sheet.push({ Q, lo: [0, 1].map(k => min(...Q.map(p => p[k]))), hi: [0, 1].map(k => max(...Q.map(p => p[k]))) });
      Q.forEach((p0, j) => { // the rim: a bevel, then down to the middle of the panel
        const r0 = Q[(j + 1) % Q.length], ax = abs(r0[0] - p0[0]) > abs(r0[1] - p0[1]) ? 0 : 1; for (let i = 0; i < m; i++) {
          const st = onRim(p0, r0, i); if (!st) continue; const [s, t] = st, [p, r] = st.map(x => { const v = lerp(rims[i][0][ax], rims[i][1][ax], x), e = clamp((v - p0[ax]) / (r0[ax] - p0[ax]), 0, 1); return p0.map((w, k) => lerp(w, r0[k], e)); }), i1 = (i + 1) % m, on = (x, L) => [0, 1].map(k => lerp(L[i][k], L[i1][k], x)), slot = g.slot[i], dk = slot === 'inner' ? 0.9 : 0.82;
          const [a, c] = [s, t].map(x => on(x, O)), [A, C] = [s, t].map(x => on(x, g.dent)), top = [p, r].map(x => x[2] - g.edge);
          n.face(f, [col(r), col(p), col([...a, top[0]]), col([...c, top[1]])], slot, 1); n.face(f, [col([...c, top[1]], dk), col([...a, top[0]], dk), pt(A[0], A[1], -thick / 2, col([...A, 0], dk * 0.9).slice(3)), pt(C[0], C[1], -thick / 2, col([...C, 0], dk * 0.9).slice(3))], slot);
        }
      });
    }
  };
  // Frame
  const X = F.cuts(I.reduce((a, p) => min(a, p[0]), 1e9), I.reduce((a, p) => max(a, p[0]), -1e9), step, o.fields.flatMap(P => P.P.map(p => p[0]))), Y = F.cuts(I.reduce((a, p) => min(a, p[1]), 1e9), I.reduce((a, p) => max(a, p[1]), -1e9), step, o.fields.flatMap(P => P.P.map(p => p[1])));
  const holes = [...o.fields.map(P => hole(P.P)), ...breaks, ...cut]; for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) lay(rect(X[i], X[i + 1], Y[j], Y[j + 1]).map(p => [...p, 0]), holes);
  // Recessed fields
  for (const { P, deep, slope, cells } of o.fields) {
    const W = PS.inset(P, slope); P.forEach((p, i) => { const j = (i + 1) % 4; for (const Q of dice([[...p, 0], [...P[j], 0], [...W[j], -deep], [...W[i], -deep]], X, Y)) lay(Q, breaks); });
    if (!cells) { for (const Q of dice(W.map(p => [...p, -deep]), X, Y)) lay(Q, breaks); continue; }
    const [x0, y0] = W[0], w = (W[1][0] - x0) / cells.nx, h = (W[3][1] - y0) / cells.ny, fine = [0.9, 0.5, 0.25][b.detail], cx = max(1, ceil(w / fine)), cy = max(1, ceil(h / fine)), at = (l, a, c) => Array.from({ length: c - 1 }, (_, i) => l + a * (i + 1) / c);
    for (let i = 0; i < cells.nx; i++) for (let j = 0; j < cells.ny; j++) for (const C of CELLS[cells.type](h)) for (const Q of dice(C.map(p => [x0 + w * (i + p[0]), y0 + h * (j + p[1]), -deep + p[2] * cells.relief]), at(x0 + w * i, w, cx), at(y0 + h * j, h, cy))) lay(Q, breaks);
  }
  // Marks that follow the surface
  const drape = (P, k) => {
    const lo = [0, 1].map(a => min(...P.map(p => p[a]))), hi = [0, 1].map(a => max(...P.map(p => p[a])));
    for (const s of sheet) {
      if (s.lo[0] >= hi[0] || s.hi[0] <= lo[0] || s.lo[1] >= hi[1] || s.hi[1] <= lo[1]) continue; let A = P; const Q = s.Q; for (let i = 0; i < Q.length && A.length; i++) { const a = Q[i], c = Q[(i + 1) % Q.length]; A = keep(A, p => (c[0] - a[0]) * (p[1] - a[1]) - (c[1] - a[1]) * (p[0] - a[0])); }
      if (A.length < 3 || area(A) < 1e-7) continue; const N = PS.newell(Q, Q.map((_, i) => i)); if (abs(N[2]) < 1e-9) continue; n.canMark = true; marks.face(f, A.map(p => pt(p[0], p[1], Q[0][2] - (N[0] * (p[0] - Q[0][0]) + N[1] * (p[1] - Q[0][1])) / N[2] + 0.0018, k)), 'stoneDark');
    }
  };
  if (!b.detail) return; const size = (u1 - u0) * (v1 - v0);
  b.canChip = true; { const r = b.fork(); for (let i = 0, c = round(size * (2 + b.wear * 14) * (b.detail > 1 ? 1.6 : 1)); i < c; i++) { const x = r.range(u0, u1), y = r.range(v0, v1), s = 0.003 + r.next() ** 4 * 0.012, a = r.range(0, 6), P = Array.from({ length: 5 }, (_, j) => { const t = a + PI * 2 * j / 5, e = s * r.range(0.6, 1.2); return [x + cos(t) * e * 1.3, y + sin(t) * e]; }); if (b.chips) drape(P, r.range(1.3, 3.2)); } }
  b.canCrack = true; { const r = b.fork(), walk = (u, v, a, len, wide, depth) => {
    const c = max(3, round(len / (b.detail > 1 ? 0.05 : 0.08))), P = [[u, v]]; let zig = 1; for (let i = 0; i < c; i++) { const t = a + zig * r.range(0.1, 0.65), l = len / c * r.range(0.7, 1.3); zig = -zig; a += r.sym(0.25); u += cos(t) * l; v += sin(t) * l; P.push([u, v]); if (depth < 2 && i > 0 && i < c - 1 && r.chance(0.16)) walk(u, v, a + (r.chance(0.5) ? 1 : -1) * r.range(0.6, 1.1), len * (1 - i / c) * 0.55, wide * 0.7, depth + 1); }
    if (b.cracks) P.slice(1).forEach((p, i) => { const s = P[i], l = hypot(p[0] - s[0], p[1] - s[1]) || 1, w = x => wide * (depth ? 1 - x : min(1, x * 5 + 0.1, (1 - x) * 1.6)) / 2 + 0.0004, x = -(p[1] - s[1]) / l, y = (p[0] - s[0]) / l, a0 = w(i / c), a1 = w((i + 1) / c); drape([[s[0] - x * a0, s[1] - y * a0], [p[0] - x * a1, p[1] - y * a1], [p[0] + x * a1, p[1] + y * a1], [s[0] + x * a0, s[1] + y * a0]], 0.9); });
  };
  for (let i = 0, c = round(size * (0.25 + b.wear * 0.7 + g.damage * 2)); i < c; i++) walk(r.range(u0, u1), r.range(v0, v1), r.range(0, PI * 2), r.range(0.12, 0.4) * (1 + g.damage * 1.6), 0.0045 + g.damage * 0.006, 0); }
};

/* Footing block with sloped sides. Its foot is at y = 0. */
const footing = (b, q, bb, bt, h, o) => {
  const n = new Net(), sd = q.int(1, 9999), e = b.detail ? b.bev(0.022) : 0, st = [0.6, 0.15, 0.09][b.detail], moss = F.ratio('#6f6a45', '#aeaba0');
  const put = (x, y, z) => { const k = lerp(bb, bt, y / h) / bb, r = b.detail ? 0.012 * b.wonk * smooth(0, 0.05, y) : 0; return [x * k + noise(x * 5, y * 5, z * 5, sd) * r, y + (y > 0.02 ? noise(x * 4, 3, z * 4, sd + 1) * r * 0.6 : 0), z * k + noise(z * 5, y * 5, x * 5, sd + 2) * r]; };
  const tone = (x, y, z) => { const m = fbm(x * 2, y * 2, z * 2, sd + 3, 3), run = smooth(0.1, 0.8, noise((x + z) * 7, y * 1.2, 0.5, sd + 4)), low = 1 - y / h, d = (low * 0.45 + run * 0.35 + 0.15) * o.dirt, k = (1 + m * 0.14) * (1 - d), g = smooth(0.3, 0.95, low * 1.1 + fbm(x * 4, y * 3, z * 4, sd + 5, 3) * 0.6 + run * 0.15) * o.moss * 1.5; return F.blend([k, k * 0.985, k * (1 - d * 0.16)], moss.map(v => v * (1 + m * 0.3)), min(0.88, g)); };
  const A = bb / 2, f = to => ({ at: (u, v, d) => put(...to(u, v, d)) }), top = h - e;
  for (const to of [(u, y, v) => [u, y, v], (u, y, v) => [v, y, -u], (u, y, v) => [-u, y, -v], (u, y, v) => [-v, y, u]]) {
    const s = f(to), p = (u, y, v) => pt(u, y, v, tone(...to(u, y, v))), us = lines(-A + e, A - e, st), vs = lines(0, top, st);
    for (let i = 0; i < us.length - 1; i++) { for (let j = 0; j < vs.length - 1; j++) n.face(s, [p(us[i], vs[j], A), p(us[i + 1], vs[j], A), p(us[i + 1], vs[j + 1], A), p(us[i], vs[j + 1], A)], 'block'); if (e) n.face(s, [p(us[i], top, A), p(us[i + 1], top, A), p(us[i + 1], h, A - e), p(us[i], h, A - e)], 'block', 1); }
    if (e) { for (let j = 0; j < vs.length - 1; j++) n.face(s, [p(A - e, vs[j], A), p(A, vs[j], A - e), p(A, vs[j + 1], A - e), p(A - e, vs[j + 1], A)], 'block', 1); n.face(s, [p(A - e, top, A), p(A, top, A - e), p(A - e, h, A - e)], 'block', 1); }
  }
  const us = lines(-A + e, A - e, st), up = { at: (u, v, d) => put(u, h + d, -v) }; for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < us.length - 1; j++) n.face(up, rect(us[i], us[i + 1], us[j], us[j + 1]).map(v => pt(v[0], v[1], 0, tone(v[0], h, -v[1]))), 'block');
  n.out(b, 'block', { smooth: 30, convex: true });
  for (const s of [1, -1]) b.group([s * bt * 0.32, h - 0.01, s * bt * 0.32], [q.sym(14), q.range(-50, 50), q.sym(10)], () => { const r = 0.042, k = [4, 6, 10][b.detail]; b.sweep([[-r * 0.9, -0.02, 0], ...Array.from({ length: k + 1 }, (_, i) => { const a = PI * (1 - i / k); return [cos(a) * r, 0.045 + sin(a) * r, 0]; }), [r * 0.9, -0.02, 0]], 0.0085, b.detail ? 6 : 4, { mat: 'rebar', up: [0, 0, 1] }); }); // lifting loops
};

const blocks = p => p.foot === 'block', wired = p => p.wire !== 'none', PLAN = PS.PLAN.slice(); PLAN[0] = S('plan', 'Layout', PLAN[0].opts, 'corner');
prop({
  id: 'panelfence', name: 'Concrete panel fence', cat: 'Walls', style: { wonk: 0.3, wear: 0.35, grad: 0.3, edge: 0.35, tint: 0.5 },
  params: [...PLAN, R('n', 'Panels', 1, 10, 1, 1), when(R('m', 'Panels round the corner', 1, 10, 1, 2), p => p.plan === 'corner'), R('pw', 'Panel width', 1.2, 4, 0.1, 2.2, 'm'), R('h', 'Height', 1.4, 4, 0.1, 2.5, 'm'), R('t', 'Thickness', 0.1, 0.3, 0.01, 0.16, 'm'),
    S('type', 'Pattern', { facet: 'Facets', pyramid: 'Pyramids', diamond: 'Diamonds', block: 'Raised squares', ribs: 'Ribs', plain: 'Plain' }, 'facet'), when(R('cols', 'Columns', 1, 12, 1, 5), p => p.type !== 'plain'), when(R('rows', 'Rows', 1, 10, 1, 4), p => p.type !== 'plain' && p.type !== 'ribs'), when(R('relief', 'Relief', 0.01, 0.07, 0.005, 0.035, 'm'), p => p.type !== 'plain'), when(T('both', 'Pattern on the back', false), p => p.type !== 'plain'), T('low', 'Lower field', true),
    S('foot', 'Footing', { block: 'Concrete blocks', none: 'Set in the ground' }, 'block'), when(R('bh', 'Block height', 0.25, 0.9, 0.05, 0.5, 'm'), blocks), when(R('gap', 'Gap under panels', 0, 0.3, 0.02, 0.16, 'm'), blocks), when(S('ends', 'Ends', { both: 'Finished', one: 'One open, to join', none: 'Both open, to join' }, 'both'), p => p.plan !== 'arc' || abs(p.arc) < 360),
    S('wire', 'Barbed wire', { none: 'None', out: 'Leaning out', in: 'Leaning in', up: 'Upright', both: 'Both sides' }, 'out'), when(R('wires', 'Wires', 1, 6, 1, 3), wired), when(R('arm', 'Wire height', 0.2, 1, 0.05, 0.6, 'm'), wired), R('dirt', 'Dirt', 0, 1, 0.05, 0.4), when(R('moss', 'Moss', 0, 1, 0.05, 0.5), blocks), R('damage', 'Damage', 0, 1, 0.05, 0.1)],
  colors: { stone: ['Panels', '#c0b9ac', 0.95], block: ['Blocks', '#aeaba0', 0.95], stoneDark: ['Cracks and gaps', '#4d4942', 1], inner: ['Broken concrete and joints', '#8f887b', 1], rebar: ['Steel bars and loops', '#5d473a', 0.7, 0.5], metal: ['Arms and brackets', '#54463e', 0.7, 0.5], wire: ['Barbed wire', '#574b43', 0.6, 0.6] },
  make(b, p) {
    const { pw, h, plan } = p, q = b.fork(), sd = q.int(1, 9999), N = p.n + (plan === 'corner' ? p.m : 0), n = b.detail;

    // Nodes and headings
    const most = 120, want = plan === 'arc' ? p.arc / N : 0, turn = clamp(want, -most, most), closed = plan === 'arc' && N > 2 && abs(turn * N) > 359.9; if (turn !== want && N > 1) b.arcLimit = most * N;
    const A = Array.from({ length: N }, (_, i) => plan === 'corner' ? (i < p.n ? 0 : 90) : turn * (i - (N - 1) / 2)), P = [[0, 0]]; for (const a of A) { const c = P[P.length - 1]; P.push([c[0] + pw * cos(a * RAD), c[1] - pw * sin(a * RAD)]); }
    const mid = [0, 1].map(k => (min(...P.map(v => v[k])) + max(...P.map(v => v[k]))) / 2); P.forEach(v => { v[0] -= mid[0]; v[1] -= mid[1]; }); b.foot = [0, 0];
    const J = Array.from({ length: closed ? N : N + 1 }, (_, i) => { // joints: the turn from the panel before to the one after
      const end = !closed && (i === 0 || i === N), before = i ? A[i - 1] : closed ? A[N - 1] : A[0], after = i < N ? A[i] : A[N - 1]; let f = end ? 0 : after - before; if (i === 0 && closed) f = turn;
      return { at: P[i], end, from: end ? before : after - f, f, to: after, open: end && (p.ends === 'none' || p.ends === 'one' && i === N) };
    });

    // Measures of a panel
    const t = p.t, standing = blocks(p), bh = min(p.bh, h * 0.4), bb = max(min(bh * 1.8, pw * 0.62), t + 0.3), bt = max(bb * 0.68, t + 0.18), y0 = standing ? min(p.gap, bh * 0.7) : 0, yb = standing ? bh : h * 0.2, sw = clamp(pw * 0.07, 0.08, 0.2), rail = clamp(h * 0.035, 0.05, 0.12), beam = clamp(h * 0.055, 0.08, 0.18);
    const relief = min(p.relief, t * 0.35), deep = p.type === 'plain' ? min(0.025, t * 0.25) : relief + 0.005, lowH = clamp(h * 0.095, 0.1, 0.3), hasLow = p.low && h - beam - yb - 0.07 - lowH - rail > 0.3, f0 = yb + 0.07 + (hasLow ? lowH + rail : 0), f1 = h - beam;
    const joint = f => { const d = ((f + 45) % 90 + 90) % 90 - 45, a = abs(d) / 2 * RAD, reach = y => lerp(bb, bt, y / bh) / 2 / cos(a) + t / 2 * tan(a) + 0.02, back = 0.007 + t / 2 * tan(abs(f) / 2 * RAD); return { turn: d / 2, back, wide: reach(yb), low: reach(y0), tenon: min(back + sw, reach(yb) - 0.07) }; };
    J.forEach(j => Object.assign(j, joint(j.f)));

    // Panels
    A.forEach((a, i) => {
      const f = b.fork(), L = J[i], Q = J[closed ? (i + 1) % N : i + 1], X = pw / 2, xl = -X + L.back, xr = X - Q.back, yn = yb + 0.014, yt = yb - 0.05, k = b.wonk;
      const O = standing ? [[-X + L.low, y0], [X - Q.low, y0], [X - Q.wide, yn], [X - Q.tenon, yn], [X - Q.tenon, yt], [xr, yt], [xr, h]] : [[xl, 0], [xr, 0], [xr, h]], tail = standing ? [[xl, h], [xl, yt], [-X + L.tenon, yt], [-X + L.tenon, yn], [-X + L.wide, yn]] : [[xl, h]], slot = O.map(() => 'stone'), breaks = []; let center = null;
      const bad = f.next() < p.damage * 1.1 - 0.12; if (bad) { // a bite out of the upper edge, or a corner when no arm stands there
        const c = f.pick([-1, 1]), corner = !wired(p) && f.chance(0.6), w = min((xr - xl) * 0.42, lerp(0.35, 1.3, p.damage) * f.range(0.7, 1.2)), d = min(h * 0.42, lerp(0.15, 1, p.damage) * f.range(0.6, 1.1)), m = 3 + n * 2, s = O.length;
        const cx = corner ? c > 0 ? xr : xl : clamp(f.sym((xr - xl) * 0.3), xl + 0.25 + w / 2, xr - 0.25 - w / 2), B = []; center = [cx, h]; if (corner && c > 0) O.pop(); // the corner itself is gone
        for (let j = 0; j <= m; j++) { const e = j / m, edge = j === 0 || j === m, r = edge ? 1 : f.range(0.78, 1.12), g = corner ? (c > 0 ? PI * 1.5 - e * PI / 2 : -e * PI / 2) : -e * PI; B.push([cx + cos(g) * w * (corner ? 1 : 0.5) * r, h + sin(g) * d * r]); }
        const s0 = O.length; O.push(...B); slot.length = s0; B.forEach((_, j) => slot.push(j < m ? 'inner' : 'stone')); for (let j = 0; j < m; j++) breaks.push([null, s0 + j, s0 + j + 1].reverse()); if (corner && c < 0) tail.shift(); if (s0 !== s) slot[s0 - 1] = 'stone';
      }
      O.push(...tail); while (slot.length < O.length) slot.push('stone');
      const bv = n ? b.bev(0.011) : 0, dent = O.map((v, j) => slot[j] === 'inner' && slot[(j + O.length - 1) % O.length] === 'inner' ? [v[0] + f.sym(0.05), v[1] - f.range(0, 0.07)] : v), last = O.length - 1;
      const corners = standing ? [[[1, 1], [3, -2], [3, 3], [2, 2]], [[4, -2], [-2, -2], [-2, 4], [4, 4]], [[0, 0], [last, last], [last - 1, last - 1], [last - 1, -2]], [[-1, -2], [last - 2, -2], [last - 2, last - 2], [-1, last - 2]]] : [];
      const g = { O, slot, dent, breaks, center, corners, thick: t, bevel: slot.map(s => s === 'inner' ? 0 : bv), edge: max(bv, 0.0005), damage: p.damage };
      // The same outline seen from behind: mirrored, and still counter-clockwise
      const M = O.length, r = j => M - 1 - j, turned = l => l.map(v => [-v[0], v[1]]).reverse(), G = { ...g, O: turned(O), dent: turned(dent), center: center && [-center[0], center[1]], slot: slot.map((_, j) => slot[r(j + 1 < M ? j + 1 : 0)]), breaks: breaks.map(B => B.map(j => j == null ? j : r(j)).reverse()), corners: corners.map(B => B.map(([x, y]) => [x === -1 ? -2 : x === -2 ? -1 : r(x), y < 0 ? y : r(y)]).reverse()) }; G.bevel = G.slot.map(s => s === 'inner' ? 0 : bv);
      const s0 = pw * i, tint = [f.range(0.93, 1.05), f.sym(0.018)], W = { x0: -X, x1: X, y0, y1: h }, tones = [F.grime({ ...W, s: s0 }, sd, p.dirt * 1.4, { top: h, foot: y0 }), F.grime({ ...W, s: -s0 }, sd + 50, p.dirt * 1.4, { top: h, foot: y0 })], tone = s => (u, v) => { const c = tones[s](u, v); return [c[0] * tint[0] * (1 + tint[1]), c[1] * tint[0], c[2] * tint[0] * (1 - tint[1])]; };
      const fields = (l, r, full) => { // l and r: the joints on the left and on the right, seen from this side
        const x0 = -X + l.back + sw, x1 = X - r.back - sw, D = full ? deep : min(0.02, t * 0.2), out = [{ P: rect(x0, x1, f0, f1), deep: D, slope: min(0.018, D), cells: full && p.type !== 'plain' ? { type: p.type, nx: p.type === 'ribs' ? p.cols * 2 : p.cols, ny: p.type === 'ribs' ? 1 : p.rows, relief } : null }], d = min(0.018, t * 0.2);
        if (hasLow) out.push({ P: rect(x0, x1, yb + 0.07, yb + 0.07 + lowH), deep: d, slope: d });
        const g0 = lerp(y0, yb, 0.45), g1 = lerp(y0, yb, 0.82), at = (j, y) => standing ? lerp(j.low, j.wide, (y - y0) / (yb + 0.014 - y0)) + 0.06 : j.back + sw; if (full && yb - y0 > 0.2) out.push({ P: [[-X + at(l, g0), g0], [X - at(r, g0), g0], [X - at(r, g1), g1], [-X + at(l, g1), g1]], deep: d * 0.8, slope: d });
        return out;
      };
      b.group([(P[i][0] + P[i + 1][0]) / 2, 0, (P[i][1] + P[i + 1][1]) / 2], [f.sym(0.35) * k, a, f.sym(0.25) * k], () => {
        const net = new Net(), marks = new Net(), full = p.both || p.type === 'plain';
        side(b, net, marks, f, g, { fields: fields(L, Q, true), tone: tone(0), deep, sheet: { at: (u, v, d) => [u, v, t / 2 + d] } });
        side(b, net, marks, f, G, { fields: fields(Q, L, full), tone: tone(1), deep, sheet: { at: (u, v, d) => [-u, v, -t / 2 - d] } });
        net.out(b, 'stone', { smooth: 5 }); marks.out(b, 'stoneDark', { over: true, smooth: 5 });
        if (bad) O.forEach((v, j) => { if (slot[j] !== 'inner' || slot[(j + O.length - 1) % O.length] !== 'inner' || !f.chance(0.75)) return; const l = (h - v[1]) * f.range(0.4, 1) + 0.05, x = f.sym(0.12), z = f.sym(0.1); b.sweep([[v[0], v[1] - 0.08, 0], [v[0] + x * 0.1, v[1] + l * 0.45, z * 0.2], [v[0] + x * 0.5, v[1] + l * 0.8, z * 0.7], [v[0] + x, v[1] + l, z]], 0.006, n ? 5 : 3, { mat: 'rebar' }); });
      });
    });

    // Joints: mortar, blocks and the slots the panels stand in
    J.forEach((j, i) => {
      const f = b.fork(), c = min(1, abs(j.f) / 90), s = Math.sign(j.f), y1 = h - 0.025, yl = standing ? yb - 0.04 : 0; b.group([j.at[0], 0, j.at[1]], [0, j.from, 0], () => {
        if (!j.end) b.group([0, 0, 0], [0, j.f / 2, 0], () => b.box(lerp(0.03, t * 0.5, c), y1 - yl, t * lerp(0.8, 0.6, c), { at: [0, (yl + y1) / 2, -s * 0.3 * t * c], mat: 'inner', bev: 0, tint: -0.4 }));
        if (!standing || j.open) return; b.group([0, 0, 0], [0, j.turn, 0], () => footing(b, f, bb, bt, bh, p));
        for (const [a, on] of [[180, i > 0 || closed], [j.f, i < N || closed]]) if (on) { const x0 = j.end ? -0.02 : 0, x1 = j.tenon + 0.022, z = t / 2 + 0.018; b.decal([[x0, -z], [x1, -z], [x1, z], [x0, z]], { at: [0, bh + 0.006 * b.wonk + 0.0025, 0], rot: [-90, a, 0], mat: 'stoneDark', shade: () => 0.45 }); b.decal([[x1, 0.004 - t / 2], [bt / 2 - 0.03, 0.004 - t / 2], [bt / 2 - 0.03, t / 2 - 0.004], [x1, t / 2 - 0.004]], { at: [0, bh + 0.006 * b.wonk + 0.0025, 0], rot: [-90, a, 0], mat: 'stoneDark', shade: () => 0.6 }); }
      });
    });

    // Arms and barbed wire
    if (wired(p)) for (const lean of { out: [1], in: [-1], up: [0], both: [1, -1] }[p.wire]) {
      const ar = p.arm, stops = [], dirOf = a => [sin(a * RAD), cos(a * RAD)], fwd = a => [cos(a * RAD), -sin(a * RAD)], slant = lean ? tan(40 * RAD) : 0, r0 = 0.02, hs = Array.from({ length: p.wires }, (_, i) => p.wires === 1 ? 0.94 : lerp(0.26, 0.94, i / (p.wires - 1)));
      J.forEach(j => {
        const add = (a, off, k, wide) => { const d = dirOf(a), u = fwd(a), at = [j.at[0] + fwd(j.from)[0] * off, j.at[1] + fwd(j.from)[1] * off]; stops.push({ at, a, d: d.map(x => x * k * slant * lean), u, wide, post: true }); };
        if (j.end) { const s = j === J[0] ? 1 : -1, e = { at: j.at, a: j.from, d: dirOf(j.from).map(x => x * slant * lean), u: fwd(j.from) }; if (j.open) stops.push(e); else if (s > 0) { stops.push(e); add(j.from, 0.1, 1, 0.16); } else { add(j.from, -0.1, 1, 0.16); stops.push(e); } return; }
        if (abs(j.f) < 31 || j.f * lean <= 0) { add(j.from + j.f / 2, 0, 1 / cos(j.f / 2 * RAD), abs(j.f) < 31 ? 0.24 : 0); return; } // one arm, bent into the corner
        const e = j.back + 0.11; add(j.from, -e, 1, 0.16); const u = fwd(j.to); stops.push({ at: [j.at[0] + u[0] * e, j.at[1] + u[1] * e], a: j.to, d: dirOf(j.to).map(x => x * slant * lean), u, wide: 0.16, post: true });
      });
      const V = (s, y) => [s.at[0] + s.d[0] * ar * y, h + ar * y, s.at[1] + s.d[1] * ar * y];
      for (const s of stops) if (s.post) {
        const f = b.fork(), rust = f.int(1, 999), shade = v => 1 + 0.4 * noise(v[0] * 14, v[1] * 9, v[2] * 14, rust), B = [s.at[0], h + 0.004, s.at[1]], E = V(s, 1), Tn = norm(PS.sub(E, B)), U = [s.u[0], 0, s.u[1]], Z = cross(Tn, U), w = 0.024, o = n ? [[-w, -w], [w, -w], [w, 0.009 - w], [0.009 - w, 0.009 - w], [0.009 - w, w], [-w, w]] : [[-w, -w], [w, -w], [w, w], [-w, w]], m = o.length;
        const R0 = [B, E].flatMap(c => o.map(v => [0, 1, 2].map(k => c[k] + U[k] * v[0] + Z[k] * v[1]))), Fs = [{ v: o.map((_, k) => m - 1 - k) }, { v: o.map((_, k) => m + k) }]; for (let k = 0; k < m; k++) { const l = (k + 1) % m; Fs.push({ v: [k, l, m + l, m + k] }); } b.push(R0, Fs, { mat: 'metal', smooth: 20, tint: f.sym(1), shade });
        if (lean < 0 && p.wire === 'both') continue; // the bracket is already there
        b.group([s.at[0], h, s.at[1]], [0, s.a, 0], () => { // steel bracket over the upper edge
          const g = 0.009, z = t / 2 + 0.004 + (s.wide > 0.2 ? 0.012 * tan(15 * RAD) + (s.wide / 2) * tan(abs(turn) / 2 * RAD) : 0), W = s.wide || t * 1.5; b.box(W, g, s.wide ? (z + g) * 2 : W, { at: [0, g / 2 + 0.002, 0], mat: 'metal', bev: 0.002, shade }); if (!s.wide) return;
          for (const e of [1, -1]) { b.box(W, 0.095, g, { at: [0, -0.0455, e * (z + g / 2)], mat: 'metal', bev: 0.002, shade }); for (const x of [-1, 1]) b.stud(0.012, [x * W * 0.32, -0.055, e * (z + g)], e > 0 ? 'z' : '-z', { seg: 6 }); }
        });
      }
      const loop = closed ? stops.concat([stops[0]]) : stops, wr = 0.0035;
      for (const y of hs) { // wires hang a little between the arms; the barbs of one wire are one part
        const f = b.fork(), path = [], tips = [], Vb = [], Fb = []; loop.forEach((s, i) => {
          const c = V(s, y); if (!i) { path.push(c); return; } const a = V(loop[i - 1], y), l = PS.len(PS.sub(c, a)); if (l < 0.02) return; const k = l < 0.3 ? 1 : [2, 4, 8][n], sag = l < 0.3 ? 0 : l * f.range(0.002, 0.012), on = e => [0, 1, 2].map(x => lerp(a[x], c[x], e) - (x === 1 ? sag * 4 * e * (1 - e) : 0));
          for (let j = 1; j <= k; j++) path.push(on(j / k)); const m = l < 0.3 ? 0 : round(l / [0.32, 0.17, 0.11][n]); for (let j = 0; j < m; j++) { const e = (j + 0.5 + f.sym(0.12)) / m * k, x = min(k - 1, floor(e)), A0 = on(x / k), C0 = on((x + 1) / k); tips.push([A0.map((v, z) => lerp(v, C0[z], e - x)), norm(PS.sub(c, a))]); }
        });
        b.sweep(path, wr, n > 1 ? 5 : 3, { mat: 'wire', tint: f.sym(1), up: [0, 1, 0] });
        for (const [c, u] of tips) { const s = norm(cross(u, [0, 1, 0])), v = cross(s, u), a0 = f.range(0, PI); for (let j = 0; j < (n ? 2 : 1); j++) { // thin double-pointed spikes
          const a = a0 + j * PI * f.range(0.35, 0.65), d = norm([0, 1, 2].map(k => s[k] * cos(a) + v[k] * sin(a) + u[k] * (j ? -0.45 : 0.45))), X = norm(cross(d, u)), Y = cross(d, X), l = 0.026 * f.range(0.85, 1.15), r = 0.0032, o = Vb.length, off = u.map(k => k * (j ? 0.005 : -0.005));
          Vb.push(PS.add(PS.add(c, off), PS.mul(d, -l))); for (let k = 0; k < 3; k++) { const g = PI * 2 * k / 3; Vb.push([0, 1, 2].map(z => c[z] + off[z] + X[z] * cos(g) * r + Y[z] * sin(g) * r)); } Vb.push(PS.add(PS.add(c, off), PS.mul(d, l))); for (let k = 0; k < 3; k++) { const g = (k + 1) % 3; Fb.push({ v: [o, o + 1 + g, o + 1 + k] }, { v: [o + 4, o + 1 + k, o + 1 + g] }); } } }
        if (Fb.length) b.push(Vb, Fb, { mat: 'wire', smooth: 60 });
      }
    }
    if (!standing) PS.drop(b); // panels lean a little
  }
});
})();
