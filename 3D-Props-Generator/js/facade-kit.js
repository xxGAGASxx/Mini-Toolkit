/* Pieces the weathered buildings in props-workshops.js are built from (PS.facade): walls with real openings, laid in bricks,
 * covered with plaster or clad with corrugated sheets, sheet roofs, concrete blocks, windows, boards and doors.
 *
 * A wall is described as { x0, x1, y0, y1, holes, s } in the space of one side of a building: x runs along it, y up and z outward,
 * the face of the wall is z = 0. `holes` are convex outlines from PS.place.hole(). A gable is a rectangle with its two upper corners
 * cut off by holes. s is the distance of x = 0 along the outline of the building, so that stains and bare patches run round corners.
 *
 * Dirt and rust are brightness per vertex. A tone is a function (u, v) => [red, green, blue], and rust is the ratio between the
 * color of rust and the default color of the slot it lies on.
 */
(function () {
'use strict';
const PS = globalThis.PS, { lerp, clamp, noise } = PS, { fbm, smooth } = PS.nature, { pt, rect, hole, lines, between, without, Net, skin, film, pad } = PS.place, { DEG } = PS.building;
const { min, max, sin, cos, PI, round, abs, sqrt, floor, ceil, hypot, atan2 } = Math;

const FLAT = { at: (u, v, d) => [u, v, d] }; // sheet on the face of a wall
const times = (a, k) => a.map((x, i) => x * (typeof k === 'number' ? k : k[i]));
const blend = (a, c, t) => a.map((x, i) => lerp(x, c[i], t));
/* What a slot of color `from` has to be multiplied with to look like color `to`. */
const ratio = (to, from) => { const f = PS.hexLin(from); return PS.hexLin(to).map((x, i) => x / max(0.004, f[i])); };
/* Lines from a to c no more than about `step` apart, with a line at every stop. */
const cuts = (a, c, step, stops) => {
  const S = [a]; for (const s of (stops || []).slice().sort((x, y) => x - y)) if (s > S[S.length - 1] + 0.02 && s < c - 0.02) S.push(s); S.push(c);
  return S.flatMap((x, i) => i ? lines(S[i - 1], x, step).slice(1) : [x]);
};
const stops = (W, k) => (W.holes || []).flatMap(H => [H.lo[k], H.hi[k]]);
const opening = (x0, x1, y0, y1) => hole(rect(x0, x1, y0, y1));
/* Holes that cut the corners off a wall from -w / 2 to w / 2 with its eaves at h and its ridge at h + rise. */
const gable = (w, h, rise) => { const e = 0.2, a = w / 2 + e, y = h - e * rise / (w / 2), t = h + rise; return [hole([[-a, y], [0, t], [-a, t]]), hole([[a, y], [a, t], [0, t]])]; };

/* ---------- dirt ---------- */
/* Tone of a wall: uneven patches, dark streaks from the top, splashes at the foot and drips under the sills in W.drips, each [x, y, width]. */
const grime = (W, sd, worn, o) => {
  o = o || {}; const s0 = W.s || 0, top = o.top == null ? W.y1 : o.top, foot = o.foot == null ? W.y0 : o.foot;
  return (u, v) => {
    const s = u + s0, n = fbm(s * 0.45, v * 0.5, 0.3, sd, 3), run = smooth(0.05, 0.75, noise(s * 2.3, v * 0.22, 1.7, sd + 1) + 0.25 * noise(s * 6, v * 0.4, 2.7, sd + 2)) * smooth(top - 2.6, top, v);
    let d = run * 0.34 + smooth(foot + 1, foot, v) * (0.3 + 0.2 * noise(s * 1.6, 0, 3.3, sd + 3)) + smooth(0.15, 0.9, n) * 0.22;
    for (const [x, y, w] of W.drips || []) { const a = abs(u - x) / (w / 2); if (a < 1.1 && v < y && v > y - 1.7) d += (1 - (y - v) / 1.7) * smooth(1.1, 0.75, a) * (0.2 + 0.16 * noise(s * 5, 0, 4.1, sd + 4)); }
    d = clamp(d * worn * 1.5, 0, 0.75); const k = 1 + n * 0.09; return [k * (1 - d * 0.88), k * (1 - d * 0.94), k * (1 - d)];
  };
};
/* 0..1, how rusty a sheet is. The patches are long along v, where the water runs. */
const rusting = (sd, rust, su, sv) => (u, v) => rust <= 0 ? 0 : smooth(0.62 - rust * 0.75, 1.02 - rust * 0.62, fbm(u * (su || 0.7), v * (sv || 0.35), 0.4, sd, 3) + noise(u * 3.1, v * 0.9, 1.4, sd + 5) * 0.3);
/* Tone with rust in it. */
const rusty = (tone, mask, to) => (u, v) => { const m = mask(u, v), k = tone(u, v); return m > 0 ? blend(k, times(to, 0.8 + 0.4 * (k[0] - 0.5)), m) : k; };

/* ---------- walls ---------- */
/* Length of the bricks. Large walls get larger ones, so that a building stays below a number of faces. */
const brickSize = (b, size, area) => max(size, sqrt(area / ([420, 2100, 3600][b.detail] * 0.36)));
/* Bricks on mortar. Only high detail bevels them; at medium detail wider joints make up for it. o: size, top (height of their faces), tone, sd, show(u0, u1, v0, v1) leaves bricks out, bare (no mortar behind), loose (0..1). */
const bricks = (b, q, W, o) => {
  const { x0, x1, y0, y1 } = W, holes = W.holes || [], top = o.top || 0, back = top - 0.016, rows = max(1, round((y1 - y0) / (o.size * 0.36))), ch = (y1 - y0) / rows, cols = max(1, round((x1 - x0) / o.size)), cw = (x1 - x0) / cols, e = b.detail === 1 ? min(0.012, ch * 0.09) : min(0.008, ch * 0.06), s0 = W.s || 0, n = new Net(), sd = o.sd;
  if (!o.bare) skin(n, FLAT, [x0, x1], cuts(y0, y1, 3, stops(W, 1)), holes, 'mortar', { y: back, k: (u, v) => times(o.tone(u, v), 0.9) });
  for (let i = 0; i < rows; i++) {
    const v0 = y0 + ch * i, v1 = v0 + ch, U = [x0]; for (let c = i % 2 ? 0.5 : 1; c < cols - 0.01; c++) U.push(x0 + cw * c); U.push(x1);
    for (let c = 0; c < U.length - 1; c++) {
      const u0 = U[c], u1 = U[c + 1], x = (u0 + u1) / 2, y = (v0 + v1) / 2, t = q.range(0.8, 1.14), h = q.sym(0.06), out = q.next(), second = noise((x + s0) * 0.8, y * 1.1, 0.5, sd + 31) * 0.7 + q.sym(0.5) > 0.36; if (o.show && !o.show(u0, u1, v0, v1)) continue;
      const k = times(o.tone(x, y), [t * (1 + h), t, t * (1 - h)]), d1 = top - out * out * 0.008 * (o.loose || 0), S = second ? 'brick2' : 'brick';
      for (const P of without(rect(u0 + (c ? e : 0), u1 - (c < U.length - 2 ? e : 0), v0 + e, v1 - e), holes)) { if (b.detail > 1) pad(n, FLAT, P, S, { d0: back, d1, bev: 0.007, k, raw: true, square: P.length === 4, wall: false, dark: 0.62, least: 0.012 }); else n.face(FLAT, P.map(p => pt(p[0], p[1], d1, k)), S); }
    }
  }
  n.out(b, 'brick', { smooth: 30 });
};
/* Mask that is above 0 where plaster has come off: at corners, at the foot, under the eaves and round openings first. */
const peeling = (W, sd, damage) => {
  const s0 = W.s || 0; if (damage <= 0) return null;
  return (u, v) => {
    const s = u + s0, corner = smooth(0.8, 0, min(u - W.x0, W.x1 - u)), foot = smooth(1.1, 0, v - W.y0), eave = smooth(0.5, 0, W.y1 - v); let near = 0;
    for (const H of W.holes || []) if (H.P.length === 4) near = max(near, smooth(0.5, 0, hypot(max(H.lo[0] - u, 0, u - H.hi[0]), max(H.lo[1] - v, 0, v - H.hi[1]))));
    return fbm(s * 0.62, v * 0.7, 0.3, sd + 3, 3) * 0.8 + noise(s * 4.6, v * 4.6, 1.5, sd + 4) * 0.13 + noise(s * 11, v * 11, 1.5, sd + 5) * 0.06 + max(corner * 0.42, near * 0.24) + foot * 0.24 + eave * 0.1 - lerp(1.12, -0.25, damage);
  };
};
/* Plaster over bricks. o: size (of the bricks), tone, sd, damage, band [height, slot] for a painted base, slot. */
const plaster = (b, q, W, o) => {
  const holes = W.holes || [], bare = peeling(W, o.sd, o.damage), step = max([0.42, 0.17, 0.11][b.detail], sqrt((W.x1 - W.x0) * (W.y1 - W.y0) / [400, 1200, 3800][b.detail])), n = new Net();
  const lay = (y0, y1, slot) => { if (y1 - y0 < 0.01) return; const us = cuts(W.x0, W.x1, step, stops(W, 0)), vs = cuts(y0, y1, step, stops(W, 1)); film(n, FLAT, us, vs, holes, bare ? (u, v) => -bare(u, v) : () => 1, slot, { y: 0, edge: 0.03, k: o.tone, merge: [0.14, 0.1, 0.07][b.detail] }); };
  if (o.band) { const y = clamp(o.band[0], W.y0, W.y1); lay(W.y0, y, o.band[1]); lay(y, W.y1, o.slot || 'plaster'); } else lay(W.y0, W.y1, o.slot || 'plaster');
  n.out(b, 'plaster', { smooth: 40 });
  if (bare) bricks(b, q, W, { size: o.size, top: -0.016, tone: o.tone, sd: o.sd, loose: 0.8, show: (u0, u1, v0, v1) => { for (const x of [0, 0.25, 0.5, 0.75, 1]) for (const y of [0, 0.5, 1]) if (bare(lerp(u0, u1, x), lerp(v0, v1, y)) > -0.14) return true; return false; } });
  if (b.detail) for (let i = 0, m = round((W.x1 - W.x0) * (W.y1 - W.y0) * (0.04 + o.damage * 0.12)); i < m; i++) { // cracks
    let u = q.range(W.x0 + 0.3, W.x1 - 0.3), v = q.range(W.y0 + 0.3, W.y1 - 0.2), a = q.range(0, PI * 2); const L = q.range(0.4, 1.1), P = [[u, v]]; for (let j = 0; j < 5; j++) { a += q.sym(0.8); u += cos(a) * L / 5; v += sin(a) * L / 5; P.push([u, v]); }
    if (P.some(p => p[0] < W.x0 + 0.1 || p[0] > W.x1 - 0.1 || p[1] < W.y0 + 0.1 || p[1] > W.y1 - 0.1 || holes.some(H => p[0] > H.lo[0] - 0.1 && p[0] < H.hi[0] + 0.1 && p[1] > H.lo[1] - 0.1 && p[1] < H.hi[1] + 0.1) || bare && bare(...p) > -0.12)) continue;
    const w = q.range(0.005, 0.01); b.crack(P.map((p, j) => [p[0], p[1] - w * sin(PI * j / 5)]).concat(P.map((p, j) => [p[0], p[1] + w * sin(PI * j / 5)]).slice(1, -1).reverse()), { at: [0, 0, 0.004], mat: 'mortar', shade: P.map(() => 0.55).concat(P.slice(1, -1).map(() => 0.55)) });
  }
};
/* Runs fn(side, W) for the four inner sides of an opening [x0, x1, y0, y1], `deep` into the wall. W is the wall that lies there.
 * o.skip leaves out sides, o.cut shortens the sill and the lintel at one end: [left, right]. */
const reveal = (b, H, deep, fn, o) => {
  const [x0, x1, y0, y1] = H, skip = o && o.skip || '', [c0, c1] = o && o.cut || [0, 0], on = k => !skip.includes(k);
  if (on('l')) b.group([x0, 0, 0], [0, 90, 0], () => fn('l', { x0: 0, x1: deep, y0, y1, holes: [], s: x0 }));
  if (on('r')) b.group([x1, 0, 0], [0, -90, 0], () => fn('r', { x0: -deep, x1: 0, y0, y1, holes: [], s: x1 }));
  if (on('t')) b.group([0, y1, 0], [90, 0, 0], () => fn('t', { x0: x0 + c0, x1: x1 - c1, y0: -deep, y1: 0, holes: [], s: 0 }));
  if (on('b')) b.group([0, y0, 0], [-90, 0, 0], () => fn('b', { x0: x0 + c0, x1: x1 - c1, y0: 0, y1: deep, holes: [], s: 0 }));
};
/* A plain patch of one color. */
const plain = (b, W, slot, tone, step) => { const n = new Net(); skin(n, FLAT, cuts(W.x0, W.x1, step || 9, stops(W, 0)), cuts(W.y0, W.y1, step || 9, stops(W, 1)), W.holes || [], slot, { k: tone }); n.out(b, slot, { smooth: 40 }); };

/* ---------- corrugated sheets ---------- */
/* Points of a profile from a to c: [x, height]. 'wave' for old roofing sheets, 'trap' for cladding. */
const profile = (b, kind, a, c, pitch, deep) => {
  const m = max(1, round((c - a) / pitch)), p = (c - a) / m, P = [], k = [2, 4, 8][b.detail], one = kind === 'wave' ? Array.from({ length: k }, (_, i) => [i / k, 0.5 - 0.5 * cos(PI * 2 * i / k)]) : [[0, 0], [0.42, 0], [0.54, 1], [0.88, 1]];
  for (let i = 0; i < m; i++) for (const [x, h] of one) P.push([a + p * (i + x), h * deep]); P.push([c, 0]); return P;
};
/* Sheets with their ribs along y. o: kind, pitch, deep, laps (heights at which a row overlaps the one below), tone, slot, step, y (height
 * above the face), wide (width of a sheet; long roofs get wider ribs), edges (closes the cut ends at x0..x1 and y0, y1 down to z = 0). */
const sheets = (b, q, W, o) => {
  const P = profile(b, o.kind, W.x0, W.x1, max(o.pitch, (W.x1 - W.x0) / [40, 90, 170][b.detail]), o.deep), step = max(o.step || 0.6, (W.y1 - W.y0) * P.length / [500, 2300, 5000][b.detail]), H = new Map(P.map(p => [p[0], p[1]])), us = P.map(p => p[0]), y = o.y || 0, L = [W.y0, ...(o.laps || []), W.y1], n = new Net(), wide = o.wide || 1, sd = q.int(1, 9999), lift = o.laps && o.laps.length ? 0.022 : 0, dh = (u, v, a, c) => y + H.get(u) + lift * (c - v) / (c - a);
  for (let r = 0; r < L.length - 1; r++) {
    const a = L[r], c = L[r + 1], sheet = u => { const i = floor((u - W.x0) / wide + (r % 2) * 0.4); return 1 + noise(i * 3.7, r * 5.3, 0.5, sd) * 0.16; };
    skin(n, FLAT, us, cuts(a, c, step, stops(W, 1)), W.holes || [], o.slot, { d: (u, v) => dh(u, v, a, c), k: (u, v) => times(o.tone(u, v), sheet(u) * (0.84 + 0.16 * H.get(u) / o.deep) * (r < L.length - 2 && c - v < 0.02 ? 0.7 : 1)) });
    if (o.edges) for (let i = 0; i < us.length - 1; i++) { const k = u => times(o.tone(u, a), 0.55), at = (u, d) => pt(a, u, d, k(u)); if (!r || lift) n.face({ at: (v, u, d) => [u, v, d] }, [at(us[i], r ? y : 0), at(us[i + 1], r ? y : 0), at(us[i + 1], dh(us[i + 1], a, a, c)), at(us[i], dh(us[i], a, a, c))], o.slot); if (r === L.length - 2) n.face({ at: (v, u, d) => [u, v, d] }, [pt(c, us[i + 1], 0, k(us[i])), pt(c, us[i], 0, k(us[i])), pt(c, us[i], dh(us[i], c, a, c), k(us[i])), pt(c, us[i + 1], dh(us[i + 1], c, a, c), k(us[i]))], o.slot); }
    if (o.edges) for (const [x, s] of [[W.x0, -1], [W.x1, 1]]) { const f = [[x, a, 0], [x, c, 0], [x, c, y], [x, a, y + lift]].map(v => pt(...v, 0.6)); n.face(FLAT, s > 0 ? f : f.reverse(), o.slot); }
  }
  n.out(b, o.slot, { smooth: o.kind === 'wave' ? 70 : 24 });
};
/* Runs fn(L) in the space of a roof slope: x along the eaves, y uphill, z out of the roof. The slope faces +z and starts at its lower
 * edge at the height y and depth z; run is its width seen from above, rise its height. */
const slope = (b, y, z, run, rise, fn) => { const a = atan2(rise, run); b.group([0, y, z], [a * DEG - 90, 0, 0], () => fn(hypot(run, rise), a)); };

/* ---------- concrete ---------- */
/* Block standing on the origin with worn faces. o: slot, bev, tone(sd) or worn, step, skip ('b' has no bottom anyway). */
const mass = (b, q, w, h, d, o) => {
  const e = b.detail ? min(o.bev == null ? 0.025 : o.bev, h * 0.4, w * 0.4, d * 0.4) : 0, n = new Net(), S = o.slot || 'base', sd = q.int(1, 9999), step = max(o.step || [2, 0.5, 0.3][b.detail], sqrt(2 * (w + d) * (h + min(w, d)) / 900)), worn = o.worn == null ? 0.5 : o.worn;
  const K = (x, y, z) => { const m = fbm(x * 0.8, z * 0.8, y * 0.8, sd, 3), run = smooth(0.1, 0.8, noise((x + z) * 2.6, y * 0.4, 0.5, sd + 1)), side = y < h - 1e-4 ? run * 0.3 + smooth(0.5, 0, y) * 0.22 : smooth(0.1, 0.8, m) * 0.2; const k = (1 + m * 0.12) * (1 - side * worn * 1.3) * (o.dark || 1); return [k, k * (1 - side * 0.03), k * (1 - side * 0.12 * worn)]; };
  const X = w / 2, Z = d / 2, sides = [[X, Z, (u, y, v) => [u, y, v]], [Z, X, (u, y, v) => [v, y, -u]], [X, Z, (u, y, v) => [-u, y, -v]], [Z, X, (u, y, v) => [-v, y, u]]];
  for (const [A, C, to] of sides) {
    const f = { at: (u, y, v) => to(u, y, v) }, p = (u, y, v, k) => pt(u, y, v, times(K(...to(u, y, v)), k || 1));
    skin(n, { at: (u, y, v) => to(u, y, C + v) }, lines(-A + e, A - e, step), lines(0, h - e, step), [], S, { k: (u, y) => K(...to(u, y, C)) });
    if (e) { n.face(f, [p(-A + e, h - e, C), p(A - e, h - e, C), p(A - e, h, C - e), p(-A + e, h, C - e)], S, 1); n.face(f, [p(A - e, 0, C), p(A, 0, C - e), p(A, h - e, C - e), p(A - e, h - e, C)], S, 1); n.face(f, [p(A - e, h - e, C), p(A, h - e, C - e), p(A - e, h, C - e)], S, 1); }
  }
  skin(n, { at: (u, v, y) => [u, h + y, -v] }, lines(-X + e, X - e, step), lines(-Z + e, Z - e, step), [], o.top || S, { k: (u, v) => K(u, h, -v) });
  b.group(o.at || [0, 0, 0], o.rot, () => n.out(b, S, { smooth: 30 }));
};
/* Inside of a room, seen from in front: back, side walls, floor and ceiling between z0 (back) and z1. slots: wall, floor, top; low [height, slot] for a base. */
const room = (b, x0, x1, y0, y1, z0, z1, o) => {
  const n = new Net(), dark = o.dark == null ? 0.45 : o.dark, L = z1 - z0, k = z => lerp(dark, 1, clamp((z - z0) / L, 0, 1)) , st = o.step || 1.5, put = (at, us, vs, slot, K) => skin(n, { at }, us, vs, [], slot, { k: K });
  const parts = o.low ? [[y0, o.low[0], o.low[1]], [o.low[0], y1, o.wall]] : [[y0, y1, o.wall]];
  for (const [a, c, s] of parts) { const vs = lines(a, c, st); put((u, v) => [u, v, z0], lines(x0, x1, st), vs, s, () => k(z0)); put((u, v) => [x0, v, -u], lines(-z1, -z0, st), vs, s, u => k(-u)); put((u, v) => [x1, v, u], lines(z0, z1, st), vs, s, u => k(u)); }
  put((u, v) => [u, y0, -v], lines(x0, x1, st), lines(-z1, -z0, st), o.floor, (u, v) => { const m = 1 + fbm(u * 0.7, v * 0.7, 0.5, 9, 2) * 0.22; return k(-v) * m; }); put((u, v) => [u, y1, v], lines(x0, x1, st), lines(z0, z1, st), o.top || o.wall, (u, v) => k(v) * 0.8);
  n.out(b, o.wall, { smooth: 30 });
};

/* ---------- windows and doors, in the plane z = 0 ---------- */
/* Steel window with small panes, centered on the origin. o: nx, ny panes, mx, my: a heavier bar every so many panes, dirt 0..1, broken 0..1, frame width, slot. */
const steelWindow = (b, q, w, h, o) => {
  const f = o.frame || 0.05, m = o.slot || 'steel', nx = max(1, o.nx), ny = max(1, o.ny), a = (w - f * 2) / nx, c = (h - f * 2) / ny, n = new Net(), sd = q.int(1, 9999);
  for (const s of [1, -1]) { b.box(f, h, 0.07, { at: [s * (w - f) / 2, 0, 0.02], mat: m, bev: 0.006 }); b.box(w - f * 2, f, 0.07, { at: [0, s * (h - f) / 2, 0.02], mat: m, bev: 0.006 }); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x0 = -w / 2 + f + a * i, y0 = -h / 2 + f + c * j, t = q.range(0.72, 1.16), out = q.next() < o.broken * 0.35, x = x0 + a / 2, y = y0 + c / 2, K = (u, v) => { const g = fbm(u * 1.4, v * 0.8, 0.5, sd, 2), s = smooth(0, 0.8, noise(u * 7, v * 1.1, 0.5, sd + 1)) * o.dirt, e = 1 + 0.16 * (v / h); return times([1 + g * 0.1, 1, 1 - g * 0.1], t * e * (1 - s * 0.45)); };
    if (out) { n.face(FLAT, rect(x0, x0 + a, y0, y0 + c).map(p => pt(p[0], p[1], -0.004, 1)), 'dark'); const r = Array.from({ length: 7 }, (_, i) => q.range(0.2, 0.44)); const C = [[x0, y0], [x0 + a, y0], [x0 + a, y0 + c], [x0, y0 + c]]; for (let g = 0; g < 4; g++) { if (q.chance(0.25)) continue; const A = C[g], B = C[(g + 1) % 4]; n.face(FLAT, [A, B, [lerp(lerp(A[0], B[0], r[g] + 0.2), x, r[g + 1]), lerp(lerp(A[1], B[1], r[g] + 0.2), y, r[g + 1])]].map(p => pt(p[0], p[1], 0.002, K(p[0], p[1]))), 'glass'); } }
    else n.face(FLAT, rect(x0, x0 + a, y0, y0 + c).map(p => pt(p[0], p[1], 0, K(p[0], p[1]))), 'glass');
  }
  n.out(b, 'glass'); const thin = b.detail > 1 ? 0.026 : 0.03;
  for (let i = 1; i < nx; i++) { const big = o.mx && i % o.mx === 0; b.box(big ? 0.055 : thin, h - f * 2, big ? 0.055 : 0.034, { at: [-w / 2 + f + a * i, 0, big ? 0.02 : 0.012], mat: m, bev: 0 }); }
  for (let j = 1; j < ny; j++) { const big = o.my && j % o.my === 0; b.box(w - f * 2, big ? 0.055 : thin, big ? 0.05 : 0.03, { at: [0, -h / 2 + f + c * j, big ? 0.018 : 0.01], mat: m, bev: 0 }); }
};
/* Opening nailed up with boards, now and then with a sheet of metal over a part of it. o: gaps 0..1, rust, coarse (1 or more, wider boards without nails). */
const boarded = (b, q, w, h, o) => {
  quadBack(b, w, h, 'dark', -0.03); const up = q.chance(0.4), L = up ? h : w, B = up ? w : h, tin = q.chance(0.45), t0 = q.range(0.4, 0.6), n = max(2, round(B / (0.24 * (o.coarse || 1)))), s = B / n;
  b.group([0, 0, 0], [0, 0, up ? 90 : 0], () => { for (let i = 0; i < n; i++) { const g = q.next() < o.gaps * 0.22; if (g && n > 2) continue; const y = -B / 2 + s * (i + 0.5), z = 0.012 + q.next() * 0.02, tilt = q.sym(3.2) * b.wonk * (q.chance(0.25) ? 2.4 : 1), l = min(L - 0.02, (L - 0.02) / cos(tilt / DEG) - abs(sin(tilt / DEG)) * s); b.plank(l, s * 0.93, 0.03, { at: [0, y, z], rot: [0, 0, tilt], mat: 'wood', grainMat: 'woodDark' }); if (!(o.coarse > 1)) for (const e of [1, -1]) b.stud(0.011, [e * (L / 2 - 0.08), y + e * tilt / DEG * L / 2, z + 0.017], 'z', { mat: 'metal' }); } });
  if (tin) { const W = up ? w * t0 : w * 0.55, H = h * (up ? 0.5 : t0), x = (w - W) / 2 * (q.chance(0.5) ? 1 : -1), y = (h - H) / 2 * (q.chance(0.6) ? 1 : -1); b.group([x * 0.96, y * 0.96, 0.052], [0, 0, q.sym(2)], () => sheets(b, q, { x0: -W / 2, x1: W / 2, y0: -H / 2, y1: H / 2 }, { kind: 'wave', pitch: 0.09, deep: 0.018, slot: 'sheet', edges: true, tone: rusty(() => [1, 1, 1], rusting(q.int(1, 999), 0.55, 1.6, 1.2), o.rust || [1, 1, 1]) })); }
};
const quadBack = (b, w, h, mat, z) => PS.quad(b, w, h, { at: [0, 0, z], mat });
/* Flat sheet of w x h with its foot at y = 0, whose tone shows rust and dirt. */
const plate = (b, w, h, slot, tone, o) => { const n = new Net(), s = max((o && o.step) || [0.6, 0.2, 0.12][b.detail], sqrt(w * h / 500)); skin(n, FLAT, lines(-w / 2, w / 2, s), lines(0, h, s), [], slot, { k: tone }); b.group(o && o.at || [0, 0, 0], null, () => n.out(b, slot, { smooth: 30 })); };
/* Rust for painted doors: from the lower edge up, along the sides and in blotches. */
const doorRust = (sd, rust, w, h) => (u, v) => rust <= 0 ? 0 : smooth(0.62 - rust * 0.62, 1.05 - rust * 0.62, fbm(u * 1.3, v * 0.9, 0.4, sd, 3) * 0.75 + noise(u * 5, v * 2.2, 1.4, sd + 5) * 0.22 + smooth(0.4, 0, v) * 0.55 + smooth(0.18, 0, w / 2 - abs(u)) * 0.2);
/* Door for people with its foot at the origin: a steel frame, a glazed upper part and panels below. o: w, h, sign, tone, rust. */
const manDoor = (b, q, w, h, o) => {
  const f = 0.07, W = w - f * 2, H = h - f, g = o.glass == null ? 0.44 : o.glass, r = 0.11, s = o.hand || 1; for (const e of [1, -1]) b.box(f, h, 0.12, { at: [e * (w - f) / 2, h / 2, 0.02], mat: 'frame', bev: 0.01 }); b.box(W, f, 0.12, { at: [0, h - f / 2, 0.02], mat: 'frame', bev: 0.01 });
  b.box(W - 0.01, H - 0.02, 0.04, { at: [0, H / 2 + 0.005, -0.02], mat: 'door', bev: 0 }); const y1 = H - r, y0 = H * (1 - g), box = (x, y, a, c, d) => b.box(a, c, d || 0.03, { at: [x, y, 0.012], mat: 'door', bev: 0.007, back: false });
  for (const e of [1, -1]) box(e * (W - r) / 2, H / 2, r, H - 0.02); box(0, H - r / 2 - 0.005, W - r * 2, r); box(0, y0 - r / 2, W - r * 2, r); box(0, 0.12, W - r * 2, 0.22);
  const G = W - r * 2; PS.quad(b, G, y1 - y0, { at: [0, (y0 + y1) / 2, 0.004], mat: 'glass' }); if (b.detail && y1 - y0 > 0.3) b.decal([[-G * 0.4, y0 + 0.06], [-G * 0.12, y0 + 0.06], [G * 0.3, y1 - 0.06], [G * 0.02, y1 - 0.06]], { at: [0, 0, 0.007], mat: 'glass', shade: () => 1.35 });
  const lo = 0.23, hi = y0 - r, m = o.panels || 1; for (let i = 0; i < m; i++) { const a = (hi - lo) / m, y = lo + a * (i + 0.5); if (i) box(0, lo + a * i, G, 0.05, 0.028); b.box(G - 0.07, a - 0.09, 0.02, { at: [0, y, 0.006], mat: 'door', tint: -0.4, bev: 0.007, back: false }); }
  b.box(0.045, 0.2, 0.012, { at: [s * (W / 2 - r / 2), H * 0.47, 0.032], mat: 'metal', bev: 0.003 }); b.box(0.13, 0.026, 0.028, { at: [s * (W / 2 - r / 2 - 0.045), H * 0.49, 0.062], mat: 'metal', bev: 0.006 }); b.box(0.02, 0.02, 0.05, { at: [s * (W / 2 - r / 2), H * 0.49, 0.045], mat: 'metal', bev: 0 }); for (const v of [0.13, 0.5, 0.87]) b.cyl(0.015, 0.11, 6, { at: [-s * W / 2, H * v, 0.045], mat: 'metal', bev: 0 });
};
/* Printed notice, centered: a colored head and lines of small print. */
const notice = (b, q, w, h, slot, o) => { const n = [2, 3, 4][b.detail], T = 0.006; b.box(w, h, 0.012, { mat: slot, bev: 0.002 }); PS.quad(b, w * 0.86, h * 0.2, { at: [0, h * 0.31, T + 0.003], mat: 'ink' }); for (let i = 0; i < n; i++) { const l = w * q.range(0.5, 0.82); PS.quad(b, l, h * 0.42 / n * 0.5, { at: [0, h * 0.1 - h * 0.5 * i / n, T + 0.003], mat: 'ink' }); } if (b.detail && !(o && o.bare)) for (const x of [1, -1]) for (const y of [1, -1]) b.stud(0.008, [x * w * 0.46, y * h * 0.45, T], 'z', { mat: 'metal' }); };
/* Painted number, centered and h high, drawn with a brush. */
const STROKES = { 0: [[0.5, 1], [0.12, 0.82], [0, 0.5], [0.12, 0.18], [0.5, 0], [0.88, 0.18], [1, 0.5], [0.88, 0.82], [0.5, 1]], 1: [[0.2, 0.76], [0.58, 1], [0.58, 0]], 2: [[0.05, 0.78], [0.25, 0.97], [0.65, 1], [0.93, 0.8], [0.85, 0.52], [0.02, 0], [1, 0]], 3: [[0.05, 0.9], [0.45, 1], [0.88, 0.88], [0.85, 0.62], [0.42, 0.53], [0.9, 0.42], [0.95, 0.14], [0.5, 0], [0.03, 0.1]], 4: [[0.72, 0], [0.72, 1], [0, 0.3], [1, 0.3]], 5: [[0.92, 1], [0.15, 1], [0.08, 0.56], [0.55, 0.62], [0.95, 0.42], [0.88, 0.1], [0.45, 0], [0.03, 0.1]], 6: [[0.85, 0.97], [0.35, 0.8], [0.05, 0.4], [0.18, 0.06], [0.6, 0], [0.95, 0.2], [0.85, 0.48], [0.45, 0.54], [0.08, 0.36]], 7: [[0, 1], [1, 1], [0.38, 0]], 8: [[0.5, 0.54], [0.12, 0.74], [0.3, 0.98], [0.7, 0.98], [0.88, 0.74], [0.5, 0.54], [0.04, 0.28], [0.25, 0.02], [0.75, 0.02], [0.96, 0.28], [0.5, 0.54]], 9: [[0.92, 0.64], [0.55, 0.46], [0.15, 0.52], [0.05, 0.8], [0.4, 1], [0.82, 0.94], [0.95, 0.6], [0.65, 0.2], [0.15, 0.03]] };
const number = (b, text, h, o) => { const w = h * 0.5, gap = h * 0.22, L = String(text), t = h * 0.055, W = L.length * w + (L.length - 1) * gap, n = new Net(); [...L].forEach((c, i) => { const P = STROKES[c].map(p => [p[0] * w - W / 2 + i * (w + gap), (p[1] - 0.5) * h]); for (let j = 0; j < P.length - 1; j++) { const [x0, y0] = P[j], [x1, y1] = P[j + 1], l = hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l * t, dy = (y1 - y0) / l * t, e = 0.45; n.face(FLAT, [[x0 - dx * e + dy, y0 - dy * e - dx], [x1 + dx * e + dy, y1 + dy * e - dx], [x1 + dx * e - dy, y1 + dy * e + dx], [x0 - dx * e - dy, y0 - dy * e + dx]].map(p => pt(p[0], p[1], 0, 1)), o.mat); } }); b.group(o.at, o.rot, () => n.out(b, o.mat, { over: true })); };
/* A pair of doors that swing outward. x is the middle of the opening, z the plane of the hinges. leaf(s, w) builds one leaf that reaches from
 * its hinge at the origin towards s * x. */
const pair = (b, name, x, y, z, w, open, leaf) => { for (const s of [1, -1]) b.moving(name + (s > 0 ? ' left' : ' right'), [x - s * w / 2, y, z], [0, -s * open, 0], () => leaf(s, w / 2)); };
/* Wall lamp under a tin hat, and a cable clipped to a wall along points [x, y]. */
const lamp = (b, x, y) => b.group([x, y, 0], null, () => { b.box(0.1, 0.13, 0.05, { at: [0, 0, 0.025], mat: 'metal', bev: 0.01 }); b.sweep([[0, 0.02, 0.04], [0, 0.07, 0.12], [0, 0.05, 0.2]], 0.014, b.detail ? 6 : 4, { mat: 'metal', up: [1, 0, 0] }); const n = b.seg(12, 7); b.lathe([[0.12, -0.05], [0.09, 0.02], [0.035, 0.05]], n, { at: [0, 0.02, 0.21], mat: 'metal', caps: 'top', smooth: 45 }); b.lathe([[0.03, 0.03], [0.085, 0.01], [0.12, -0.05]], n, { at: [0, 0.02, 0.21], mat: 'metal', caps: false, smooth: 45 }); PS.ball(b, 0.055, { at: [0, -0.015, 0.21], mat: 'glow', seg: 8, rings: 3 + b.detail }); });
const cable = (b, P, r) => { b.sweep(P.map(p => [p[0], p[1], r + 0.004]), r, b.detail ? 5 : 3, { mat: 'metal', up: [0, 0, 1] }); if (b.detail) for (let i = 0; i < P.length - 1; i++) { const l = hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), m = round(l / 0.9); for (let j = 0; j < m; j++) { const t = (j + 0.5) / m; b.box(0.035, 0.045, 0.03, { at: [lerp(P[i][0], P[i + 1][0], t), lerp(P[i][1], P[i + 1][1], t), 0.012], mat: 'metal', bev: 0 }); } } };
/* Rain pipe down a wall from the gutter at [y1, z1] to y0. */
const downpipe = (b, x, y1, z1, y0, slot) => { const r = 0.05, z = 0.09, n = b.detail ? 7 : 4; b.sweep([[x, y1, z1], [x, y1 - 0.12, z1], [x, y1 - 0.12 - max(0.15, (z1 - z) * 0.8), z], [x, y0 + 0.2, z], [x, y0 + 0.1, z + 0.13]], r, n, { mat: slot || 'trim', up: [1, 0, 0] }); const m = max(2, round((y1 - y0) / 1.6)); for (let i = 1; i < m; i++) b.box(0.15, 0.04, 0.13, { at: [x, y0 + (y1 - y0) * i / m, 0.06], mat: slot || 'trim', tint: -0.6, bev: 0 }); };

PS.facade = { FLAT, times, blend, ratio, cuts, stops, opening, gable, grime, rusting, rusty, brickSize, bricks, plaster, reveal, plain, sheets, slope, mass, room, steelWindow, boarded, quadBack, plate, doorRust, manDoor, notice, number, pair, lamp, cable, downpipe, between };
})();
