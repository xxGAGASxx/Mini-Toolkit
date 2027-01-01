/* Industrial: metal cage. A welded frame filled with bars or wire, as a holding cell, a storage cage, an animal cage or a
 * roll cage on castors, and a round cage that hangs from a chain.
 *
 * The square cages share one generator; their types only bring other defaults. The front stands at z = d / 2. Heights are
 * measured from the ground everywhere, also inside doors, so that crossbars and solid lower panels line up all round. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, quad, circle } = PS;
const { min, max, sin, cos, PI, round, abs, hypot, floor, ceil } = Math;
const DEG = 180 / PI, R2 = Math.SQRT2;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- pieces ---------- */
/* Straight bar from y0 to y1. Its ends are left open, as they always end inside the frame. */
const bar = (b, kind, t, x, y0, y1, o) => {
  const at = [x, (y0 + y1) / 2, 0], h = (y1 - y0) / 2, O = Object.assign({ at, mat: 'bars', caps: false }, o);
  if (kind === 'round') return b.lathe([[t / 2, -h], [t / 2, h]], b.seg(8, 5), Object.assign(O, { smooth: 80 }));
  const w = (kind === 'flat' ? t * 1.5 : t * 0.9) / 2, d = (kind === 'flat' ? t * 0.5 : t * 0.9) / 2, C = [[-w, d], [w, d], [w, -d], [-w, -d]], V = [-h, h].flatMap(y => C.map(c => [c[0], y, c[1]]));
  return b.push(V, [0, 1, 2, 3].map(i => ({ v: [i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4] })), Object.assign(O, { smooth: 20 }));
};
/* Many thin square wires as one part. Each is [from, to] in the plane z = 0, moved forward by its third value. */
const wires = (b, t, list) => {
  const V = [], F = [], r = t / 2;
  for (const [p, q, z] of list) {
    const l = hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [-(q[1] - p[1]) / l * r, (q[0] - p[0]) / l * r], k = V.length;
    for (const e of [p, q]) V.push([e[0] - n[0], e[1] - n[1], z + r], [e[0] + n[0], e[1] + n[1], z + r], [e[0] + n[0], e[1] + n[1], z - r], [e[0] - n[0], e[1] - n[1], z - r]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; F.push({ v: [k + i, k + i + 4, k + j + 4, k + j] }); }
  }
  if (F.length) b.push(V, F, { mat: 'bars', smooth: 20 });
};
/* Closed U of round steel between two points at distance l along y, standing out by r along +z. */
const grip = (b, l, out, t, o) => b.group(o.at, o.rot, () => b.sweep([[0, -l / 2, -t], [0, -l / 2, out * 0.6], [0, -l / 2 + out * 0.4, out], [0, l / 2 - out * 0.4, out], [0, l / 2, out * 0.6], [0, l / 2, -t]], t / 2, b.seg(8, 5), { mat: 'metal', up: [1, 0, 0] }));
/* Padlock whose shackle hangs on the origin; its front faces +z. */
const padlock = (b, s, o) => b.group(o.at, o.rot, () => {
  const n = [4, 7, 11][b.detail], r = s * 0.3, P = [[-r, -s * 0.62, 0]]; for (let i = 0; i <= n; i++) { const a = PI * (1 - i / n); P.push([cos(a) * r, -r + s * 0.07 + sin(a) * r, 0]); } P.push([r, -s * 0.62, 0]);
  b.sweep(P, s * 0.07, b.seg(8, 5), { mat: 'metal', up: [0, 0, 1] });
  b.box(s, s * 0.86, s * 0.42, { at: [0, -s * 0.98, 0], mat: 'lock', bev: s * 0.09 });
  b.decal(circle(s * 0.13, b.seg(10, 6)), { at: [0, -s * 0.94, s * 0.211], mat: 'dark' }); quad(b, s * 0.09, s * 0.26, { at: [0, -s * 1.08, s * 0.212], mat: 'dark' });
});
/* Castor on the ground below the origin, r is the radius of the wheel, h the height of its mounting. */
const castor = (b, r, h, x, z, turn) => b.group([x, 0, z], [0, turn, 0], () => {
  const t = r * 0.5, off = r * 0.38, k = r * 0.1;
  b.cyl(r, t, b.seg(18, 10), { at: [0, r, -off], rot: [0, 0, 90], mat: 'wheel', bev: r * 0.14 }); b.cyl(r * 0.56, t * 1.12, b.seg(14, 8), { at: [0, r, -off], rot: [0, 0, 90], mat: 'metal', bev: r * 0.05 });
  for (const s of [1, -1]) { b.extrude([[off - r * 0.24, r * 0.82], [off + r * 0.24, r * 0.82], [r * 0.52, h - r * 0.22], [-r * 0.52, h - r * 0.22]], k, { at: [s * (t / 2 + k * 0.9), 0, 0], rot: [0, 90, 0], mat: 'metal', bev: 0 }); b.stud(r * 0.14, [s * (t / 2 + k * 1.4), r, -off], s > 0 ? 'x' : '-x', { mat: 'metal' }); }
  b.box(t + k * 3, k, r * 1.05, { at: [0, h - r * 0.24, 0], mat: 'metal', bev: 0 }); b.cyl(r * 0.4, r * 0.16, b.seg(12, 7), { at: [0, h - r * 0.13, 0], mat: 'dark', bev: 0 }); b.box(r * 1.35, r * 0.1, r * 1.35, { at: [0, h - r * 0.04, 0], mat: 'metal', bev: r * 0.02 });
});
/* Warning plate that faces +z. */
const notice = (b, kind, s, at) => b.group(at, null, () => { b.box(s, s * 1.06, 0.006, { mat: 'sign', bev: 0.0015 }); const f = s * 0.035, z = 0.0042; for (const e of [1, -1]) { quad(b, s * 0.9, f, { at: [0, e * s * 0.47, z], mat: 'ink' }); quad(b, f, s * 0.94 + f, { at: [e * s * 0.45, 0, z], mat: 'ink' }); } PS.mark(b, kind, s * 0.66, { at: [0, 0, z], mat: 'ink' }); for (const x of [1, -1]) for (const y of [1, -1]) b.stud(s * 0.025, [x * s * 0.39, y * s * 0.4, 0.003], 'z', { mat: 'metal' }); });

/* Rust as brightness per vertex, in the ratio between rust and the default color of each slot. Long parts are cut first,
 * so that patches have vertices to end on. It starts at the foot of the cage and where water stays. */
const RUST = PS.hexLin('#8a4a26'), METAL = ['frame', 'bars', 'sheet', 'floor', 'metal', 'chain'];
const weather = (b, p, def) => {
  if (p.rust <= 0) return;
  const base = PS.defaults(def, p).colors, sd = b.seed * 13 + 5, to = {}, step = [0.7, 0.42, 0.22][b.detail], n3 = (v, k, s) => PS.noise(v[0] * k, v[1] * k, v[2] * k, sd + s);
  for (const s of METAL) { const c = PS.hexLin(base[s]); to[s] = RUST.map((x, i) => x / max(c[i], 0.01)); }
  for (const x of b.parts) {
    const t = to[x.mat]; if (!t || x.over) continue;
    const at = b.nodes[x.node].at || [0, 0, 0], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const v of x.V) for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], v[k]); hi[k] = max(hi[k], v[k]); }
    if (x.F.length < 60) for (let k = 0; k < 3; k++) { const L = hi[k] - lo[k], n = min(14, ceil(L / step)); if (L > step * 0.8) { PS.slice(x, k, lo[k] + min(0.1, L * 0.2)); for (let i = 1; i < n; i++) PS.slice(x, k, lo[k] + L * i / n); } }
    const own = (x.tint || 0) * 0.08; x.k = x.V.map(v => { const w = [v[0] + at[0], v[1] + at[1], v[2] + at[2]], m = smooth(1.02 - p.rust * 1.05, 1.5 - p.rust * 1.05, 0.5 + n3(w, 2.3, 0) * 0.42 + n3(w, 7.5, 1) * 0.3 + own + 0.42 * smooth(0.35, 0, w[1])), d = 0.85 + 0.3 * (n3(w, 11, 2) * 0.5 + 0.5); return t.map(c => lerp(1, c * d, m)); });
  }
};

/* ---------- square cages ---------- */
const boxCage = (b, p) => {
  const { w, d } = p, q = b.fork(1), f = min(p.f / 1000, w * 0.16, d * 0.16, p.h * 0.12), jf = f * 0.85, W = w - f * 2, D = d - f * 2, t = min(p.t / 1000, f * 0.85), sunk = min(f * 0.25, 0.012), low = b.detail === 0;
  const rw = clamp(0.032 + 0.022 * max(w, d), 0.035, 0.085), y0 = { none: 0, plates: 0.012, castors: rw * 2.55, skids: clamp(p.h * 0.06, 0.06, 0.12) }[p.base], H = p.h, yb = y0 + f, yt = H - f, Hi = yt - yb, yl = p.low > 0.02 ? yb + Hi * p.low : yb, X = w / 2 - f / 2, Z = d / 2 - f / 2;
  // Very close bars on a large cage are moved apart to keep the face count down
  const kind = p.fill, runs = kind === 'bars' ? 2 * (w + d) + w : (2 * (w + d) + 4 * Hi) * (kind === 'diamond' ? 1 : 1.1) + w + d, gap = max(p.gap / 1000, t * 1.6, runs / (kind === 'bars' ? [90, 210, 270] : [260, 800, 1300])[b.detail]);
  const bands = Array.from({ length: p.bands }, (_, i) => lerp(yl, yt, (i + 1) / (p.bands + 1)));
  let bent = kind === 'bars' ? p.bent : 0;
  const box = (x0, x1, a, c, z0, z1, mat, o) => b.box(x1 - x0, c - a, z1 - z0, Object.assign({ at: [(x0 + x1) / 2, (a + c) / 2, (z0 + z1) / 2], mat }, o));

  /* Bars or wire from x0 to x1 and y0 to y1 in the plane z = 0, held by crossbars at the heights in `across`. */
  const infill = (x0, x1, a, c, across, pry) => {
    const L = x1 - x0, M = c - a; if (L < t || M < t) return; const A = a - sunk, C = c + sunk, mid = (x0 + x1) / 2;
    if (kind === 'bars') {
      const n = max(1, round(L / gap)), g = L / n, pair = pry && bent > 0 && n >= 7 ? q.int(3, n - 4) : 0; let from = A, to = C;
      if (pair) { bent--; const E = [a, ...across, c]; let best = -1; E.slice(1).forEach((y, i) => { const s = (y - E[i]) * (1 - 0.3 * abs((y + E[i]) / 2 - lerp(a, c, 0.45)) / M); if (s > best) { best = s; from = E[i]; to = y; } }); }
      for (let i = 1; i < n; i++) {
        const x = x0 + g * i, tint = q.sym(1), side = i <= pair ? -1 : 1, off = pair ? [0.95, 0.42, 0.1][i <= pair ? pair - i : i - pair - 1] || 0 : 0;
        if (!off) { bar(b, p.bar, t, x, A, C, { tint }); continue; }
        const m = [6, 10, 16][b.detail], P = [[x, A, 0]], lean = q.range(0.1, 0.5) * t, peak = q.range(0.42, 0.58); for (let k = 0; k <= m; k++) { const u = k / m, s = u < peak ? u / peak / 2 : 0.5 + (u - peak) / (1 - peak) / 2; P.push([x + side * off * g * Math.pow(sin(PI * s), 2), lerp(from, to, u), lean * sin(PI * s)]); } P.push([x, C, 0]);
        const sq = p.bar !== 'round', flat = p.bar === 'flat', path = P.filter((v, k) => !k || v[1] - P[k - 1][1] > 1e-4);
        b.sweep(path, sq ? (flat ? t * 0.25 : t * 0.45) * R2 : t / 2, sq ? 4 : b.seg(8, 5), { mat: 'bars', tint, up: [0, 0, 1], wide: flat ? 3 : 1, open: true });
      }
    } else if (kind === 'mesh') {
      const n = max(1, round(L / gap)), m = max(1, round(M / gap)), list = []; for (let i = 1; i < n; i++) { const x = x0 + L * i / n; list.push([[x, A], [x, C], 0]); } for (let i = 1; i < m; i++) { const y = a + M * i / m; list.push([[x0 - sunk, y], [x1 + sunk, y], t * 0.85]); } wires(b, t, list);
    } else { // diamonds: two sets of slanted wires, clipped to the opening
      const list = [], g = gap * R2, k = L + M, n = ceil(k / g), X0 = x0 - sunk, X1 = x1 + sunk;
      for (const s of [1, -1]) for (let i = 0; i <= n; i++) { const e = -k / 2 + (i + 0.5) * k / (n + 1), y = (a + c) / 2, u0 = max(X0 - mid, s > 0 ? A - y - e : e - (C - y)), u1 = min(X1 - mid, s > 0 ? C - y - e : e - (A - y)); if (u1 - u0 > t * 2) list.push([[mid + u0, y + (s > 0 ? u0 + e : e - u0)], [mid + u1, y + (s > 0 ? u1 + e : e - u1)], s * t * 0.42]); }
      wires(b, t, list);
    }
    for (const y of across) box(x0 - sunk, x1 + sunk, y - bh / 2, y + bh / 2, -bd / 2, bd / 2, 'bars', { bev: min(bh, bd) * 0.15 });
  };
  const bh = kind === 'bars' ? max(t * 1.15, 0.006) : max(f * 0.3, 0.012), bd = min(kind === 'bars' ? t * 2.1 : f * 0.55, f * 0.92); // crossbars: flat steel with the bars through it
  /* Part of a wall: a solid lower panel when there is one, and the filling above it. */
  const panel = (x0, x1, a, c, pry) => {
    if (x1 - x0 < 0.004) return; const split = yl > a + 0.02;
    if (split) { const y = min(yl, c), th = min(0.008, f * 0.3), r = f * 0.5; box(x0 - sunk, x1 + sunk, a - sunk, y + sunk * 0.5, -th / 2, th / 2, 'sheet', { bev: 0 });
      if (y < c - r) box(x0 - sunk, x1 + sunk, y - r / 2, y + r / 2, -f * 0.36, f * 0.36, 'frame', { bev: r * 0.14 });
      const n = max(2, round((x1 - x0) / 0.24)); if (!low && x1 - x0 > 0.14 && y - a > 0.1) for (const v of [a + f * 0.3 + 0.006, y - r / 2 - 0.012]) for (let i = 0; i < n; i++) b.stud(min(0.007, f * 0.14), [lerp(x0 + 0.02, x1 - 0.02, (i + 0.5) / n), v, th / 2], 'z', { mat: 'metal' }); }
    const s = split ? yl : a; if (s < c - 0.02) infill(x0, x1, s, c, bands.filter(y => y > s + bh * 1.5 && y < c - bh * 1.5), pry);
  };
  const wall = (half, at, rot) => b.group(at, [0, rot, 0], () => panel(-half, half, yb, yt, true));

  // Frame
  const edge = { bev: f * 0.12 }; for (const x of [X, -X]) for (const z of [Z, -Z]) box(x - f / 2, x + f / 2, y0, H, z - f / 2, z + f / 2, 'frame', edge);
  for (const y of [y0, yt]) { for (const z of [Z, -Z]) box(-W / 2, W / 2, y, y + f, z - f / 2, z + f / 2, 'frame', edge); for (const x of [X, -X]) box(x - f / 2, x + f / 2, y, y + f, -D / 2, D / 2, 'frame', edge); }

  // Base
  if (p.base === 'plates') for (const x of [1, -1]) for (const z of [1, -1]) { const s = f * 2.4, e = f * 0.7; b.box(s, 0.012, s, { at: [x * (X + e * 0.35), 0.006, z * (Z + e * 0.35)], mat: 'metal', bev: 0.002 }); b.stud(f * 0.2, [x * (X + f * 1.05), 0.012, z * (Z + f * 1.05)], 'y', { mat: 'metal' }); }
  if (p.base === 'castors') { const inset = min(rw * 0.3, f * 0.5); for (const x of [1, -1]) for (const z of [1, -1]) castor(b, rw, y0, x * (w / 2 - rw * 0.7 - inset), z * (d / 2 - rw * 0.7 - inset), z > 0 ? q.sym(35) + 180 : 0); }
  if (p.base === 'skids') { const sw = min(w * 0.22, 0.2), e = y0 * 0.09; for (const x of [1, -1]) { const c = x * w * 0.27; // hollow, for the forks of a lift truck
    for (const s of [1, -1]) box(c + s * sw / 2 - e, c + s * sw / 2 + e, 0, y0, -d / 2, d / 2, 'frame', { bev: e * 0.3 }); for (const y of [0, y0 - e * 2]) box(c - sw / 2, c + sw / 2, y, y + e * 2, -d / 2, d / 2, 'frame', { bev: 0 }); } }

  // Floor, roof and shelves
  const flatFill = (y) => b.group([0, y, 0], [-90, W > D ? 0 : 90, 0], () => { const long = max(W, D), short = min(W, D), n = kind === 'bars' ? floor(short / 0.9) : 0; infill(-long / 2, long / 2, -short / 2, short / 2, Array.from({ length: n }, (_, i) => -short / 2 + short * (i + 1) / (n + 1)), false); });
  const sheetAt = (y, mat, o) => box(-W / 2 - sunk, W / 2 + sunk, y - 0.004, y + 0.004, -D / 2 - sunk, D / 2 + sunk, mat, Object.assign({ bev: 0 }, o));
  if (p.floor === 'plate') { const y = y0 + f * 0.8; sheetAt(y, 'floor'); if (!low && min(W, D) > 0.3) { // tread pattern
    const s = max(0.11, Math.sqrt(W * D / [1, 260, 620][b.detail])), nx = floor(W / s), nz = floor(D / s), l = s * 0.24, r = s * 0.05; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.decal([[-l, 0], [0, -r], [l, 0], [0, r]], { at: [(i + 0.5 - nx / 2) * W / nx, y + 0.0055, (j + 0.5 - nz / 2) * D / nz], rot: [-90, (i + j) % 2 ? 45 : -45, 0], mat: 'sheet' }); } }
  if (p.floor === 'grate') { const long = W > D, L = long ? W : D, n = clamp(round(L / max(0.045, t * 2.4)), 2, [16, 36, 64][b.detail]), y = y0 + f * 0.55, h = f * 0.45, e = 0.006; for (let i = 1; i < n; i++) { const c = -L / 2 + L * i / n; if (long) box(c - e / 2, c + e / 2, y - h / 2, y + h / 2, -D / 2 - sunk, D / 2 + sunk, 'floor', { bev: 0 }); else box(-W / 2 - sunk, W / 2 + sunk, y - h / 2, y + h / 2, c - e / 2, c + e / 2, 'floor', { bev: 0 }); }
    const S = long ? D : W, m = max(1, round(S / 0.3)); for (let i = 1; i < m; i++) { const c = -S / 2 + S * i / m, r = f * 0.1; if (long) box(-W / 2 - sunk, W / 2 + sunk, y - r, y + r, c - r, c + r, 'floor', { bev: 0 }); else box(c - r, c + r, y - r, y + r, -D / 2 - sunk, D / 2 + sunk, 'floor', { bev: 0 }); } }
  if (p.tray && y0 > 0.045 && p.base === 'castors') { const h = min(0.045, y0 * 0.3), m = f * 1.1 + rw * 1.5, tw = w - m * 2; if (tw > 0.1) { box(-tw / 2, tw / 2, y0 - h, y0 - 0.002, -D / 2, d / 2 + 0.006, 'sheet', { bev: 0.003 }); box(-tw / 2 - 0.01, tw / 2 + 0.01, y0 - h * 1.05, y0 + 0.006, d / 2 + 0.004, d / 2 + 0.014, 'sheet', { bev: 0.003 }); grip(b, min(0.14, tw * 0.5), 0.022, 0.007, { at: [0, y0 - h * 0.5, d / 2 + 0.014], rot: [0, 0, 90] }); } }
  if (p.roof === 'same') flatFill(H - f / 2);
  if (p.roof === 'sheet') { box(-w / 2 - 0.01, w / 2 + 0.01, H - 0.001, H + 0.007, -d / 2 - 0.01, d / 2 + 0.01, 'sheet', { bev: 0.002 }); if (!low) for (const z of [1, -1]) { const n = max(2, round(w / 0.3)); for (let i = 0; i < n; i++) b.stud(min(0.009, f * 0.16), [lerp(-X, X, i / (n - 1)), H + 0.007, z * Z], 'y', { mat: 'metal' }); } }
  for (let i = 0; i < p.shelves; i++) { const y = lerp(yb, yt, (i + 1) / (p.shelves + 1)), e = f * 0.5; sheetAt(y, 'sheet'); for (const s of [1, -1]) { box(-W / 2 - sunk, W / 2 + sunk, y - e, y - 0.003, s * (D / 2 - e * 0.5) - e * 0.2, s * (D / 2 - e * 0.5) + e * 0.2, 'frame', { bev: 0 }); } }

  // Front, with an opening from a to c. An opening that nearly reaches a post or the top rail goes all the way.
  const front = p.front, door = front === 'single' || front === 'double' || front === 'lift'; let dw = min(p.dw, W), dh = min(p.dh, Hi), a = (W - dw) * (1 + p.dx) / 2, c = W - dw - a; const need = jf * 1.9;
  if (a < need) { c += a; a = 0; } if (c < need) { if (a) a += c; else dw += c; c = 0; } if (Hi - dh < need) dh = Hi;
  const xa = -W / 2 + a, xc = W / 2 - c, zf = d / 2, lz = Z;
  if (!door) { if (front === 'closed') wall(W / 2, [0, 0, lz], 0); }
  else {
    const post = (x0, x1) => box(x0, x1, yb - 0.001, yt + 0.001, zf - jf, zf, 'frame', { bev: jf * 0.12 });
    b.group([0, 0, lz], null, () => { if (a) panel(-W / 2, xa - jf, yb, yt, true); if (c) panel(xc + jf, W / 2, yb, yt, true); if (dh < Hi) { if (yt - yb - dh - jf > 0.01) infill(xa, xc, yb + dh + jf, yt, bands.filter(y => y > yb + dh + jf + bh * 1.5 && y < yt - bh * 1.5), false); } });
    if (a) post(xa - jf, xa); if (c) post(xc, xc + jf); if (dh < Hi) box(xa, xc, yb + dh, yb + dh + jf, zf - jf, zf, 'frame', { bev: jf * 0.12 });
  }
  wall(D / 2, [X, 0, 0], 90); wall(D / 2, [-X, 0, 0], -90); wall(W / 2, [0, 0, -Z], 180);

  const gapD = min(0.006, dw * 0.01), ld = front === 'lift' ? clamp(f * 0.45, 0.01, 0.03) : f * 0.78, lf = f * 0.7, hr = clamp(f * 0.2, 0.005, 0.014), ly = yb + clamp(dh * 0.48, 0.08, 1.05), lb = clamp(dh * 0.085, 0.045, 0.15), sz = clamp(min(front === 'double' ? dw / 2 : dw, dh) * 0.42, 0.09, 0.3);
  /* Door leaf from x = -L/2 to L/2 and y0 to y1, centered on z = 0. */
  const leaf = (L, h0, h1) => { const o = { bev: lf * 0.13 }; for (const s of [1, -1]) box(s * (L - lf) / 2 - lf / 2, s * (L - lf) / 2 + lf / 2, h0, h1, -ld / 2, ld / 2, 'frame', o); for (const y of [h0, h1 - lf]) box(-L / 2 + lf, L / 2 - lf, y, y + lf, -ld / 2, ld / 2, 'frame', o); panel(-L / 2 + lf, L / 2 - lf, h0 + lf, h1 - lf, false); };
  const signOn = (x, y) => { if (p.sign !== 'none') notice(b, p.sign, sz, [x, y, max(ld / 2, bd / 2) + 0.004]); };
  /* Sliding bolt or lock box at the latch edge of a leaf; s points from the hinge to the edge, x is the edge. */
  const latch = (x, s) => {
    const z = ld / 2;
    if (p.lock === 'box') {
      b.box(lb * 0.78, lb * 1.3, ld + lb * 0.16, { at: [x - s * lb * 0.41, ly, lb * 0.02], mat: 'metal', bev: lb * 0.06 }); const zz = z + lb * 0.1 + 0.001; b.decal(circle(lb * 0.085, b.seg(10, 6)), { at: [x - s * lb * 0.4, ly - lb * 0.28, zz], mat: 'dark' }); quad(b, lb * 0.06, lb * 0.2, { at: [x - s * lb * 0.4, ly - lb * 0.4, zz + 0.0004], mat: 'dark' });
      b.cyl(lb * 0.12, lb * 0.34, b.seg(10, 6), { at: [x - s * lb * 0.34, ly + lb * 0.3, z + lb * 0.22], rot: [90, 0, 0], mat: 'metal', bev: lb * 0.02 }); b.box(lb * 0.72, lb * 0.15, lb * 0.12, { at: [x - s * lb * 0.62, ly + lb * 0.3, z + lb * 0.36], mat: 'metal', bev: lb * 0.03 });
    } else if (p.lock === 'padlock') {
      const r = lb * 0.1, y = ly, zz = z + r * 1.6; b.box(lb * 1.5, lb * 0.62, lb * 0.06, { at: [x - s * lb * 0.78, y, z + lb * 0.02], mat: 'metal', bev: lb * 0.012 }); b.cyl(r, lb * 2.1, b.seg(9, 6), { at: [x - s * lb * 0.62, y, zz], rot: [0, 0, 90], mat: 'metal', bev: r * 0.2 }); for (const e of [0.3, 1.3]) b.box(lb * 0.16, r * 3.2, r * 2.8, { at: [x - s * lb * e, y, z + r * 1.4], mat: 'metal', bev: r * 0.3 });
      b.cyl(r * 0.7, lb * 0.5, 6, { at: [x - s * lb * 1.02, y - lb * 0.14, zz + r * 0.4], rot: [20, 0, 0], mat: 'metal', bev: 0 }); padlock(b, lb * 0.62, { at: [x - s * lb * 0.62, y - r * 0.9, zz + lb * 0.05], rot: [0, 0, q.sym(5)] });
    }
  };
  const keeper = (x, s, z) => { if (p.lock === 'padlock') { const r = lb * 0.1; b.box(lb * 0.24, r * 3.4, r * 2.9, { at: [x + s * lb * 0.27, ly, z + r * 1.4], mat: 'metal', bev: r * 0.3 }); } };
  if (front === 'single' || front === 'double') {
    const two = front === 'double', mid = (xa + xc) / 2, sides = two ? [1, -1] : [p.hinge === 'left' ? 1 : -1], L = (two ? dw / 2 : dw) - gapD * (two ? 1.5 : 2), nh = dh > 1.5 ? 3 : 2, hh = clamp(dh * 0.06, 0.03, 0.11);
    for (const s of sides) { // s is the direction from the hinge to the latch
      const xh = s > 0 ? xa : xc, pz = zf + hr * 0.7, hy = Array.from({ length: nh }, (_, i) => lerp(yb + dh * 0.12, yb + dh * 0.88, i / (nh - 1))), hinge = (y, mat, dir) => { b.cyl(hr, hh / 2, b.seg(10, 6), { at: [0, y, 0], mat, bev: hr * 0.15 }); b.box(hr * 2.6, hh / 2, hr * 0.7, { at: [dir * hr * 1.4, y, -hr * 0.45], mat, bev: 0 }); };
      b.group([xh, 0, pz], null, () => { for (const y of hy) hinge(y - hh * 0.26, 'metal', -s); });
      b.moving(two ? (s > 0 ? 'Door_L' : 'Door_R') : 'Door', [xh, yb, pz], [0, -s * p.open, 0], () => b.group([0, -yb, 0], null, () => {
        for (const y of hy) hinge(y + hh * 0.26, 'metal', s);
        b.group([s * (gapD + L / 2), 0, -hr * 0.7 - ld / 2], null, () => {
          leaf(L, yb + gapD, yb + dh - gapD); if (!two || s < 0) latch(s * L / 2, s); else { keeper(L / 2 - lb * 0.5, 1, ld / 2); const r = lf * 0.16, l = min(dh * 0.3, 0.4); b.cyl(r, l, b.seg(8, 5), { at: [L / 2 - lf / 2, yb + gapD + l / 2, ld / 2 + r * 1.3], mat: 'metal', bev: 0 }); for (const e of [0.25, 0.8]) b.box(lf * 0.7, lf * 0.35, r * 3, { at: [L / 2 - lf / 2, yb + gapD + l * e, ld / 2 + r * 1.1], mat: 'metal', bev: 0 }); }
          if (!two || s < 0) signOn(0, yb + dh * 0.72);
        });
      }));
      if (!two) keeper(s > 0 ? xc : xa, s, zf);
    }
  }
  if (front === 'lift') { // slides up in two channels in front of the frame
    const L = dw + lf * 1.1, h1 = dh + lf * 0.5, gw = lf * 0.7, cx = (xa + xc) / 2, z = zf + ld / 2 + 0.003, top = max(H, yb + dh * 1.4), e = min(0.005, gw * 0.3), yc = yb - lf * 0.3;
    for (const s of [1, -1]) { const x = cx + s * (L / 2 + 0.003); box(min(x, x + s * gw), max(x, x + s * gw), yc, top, zf - 0.002, z + ld / 2 + e * 2, 'frame', { bev: e * 0.5 }); box(min(x - s * lf * 0.45, x + s * gw), max(x - s * lf * 0.45, x + s * gw), yc, top, z + ld / 2 + 0.002, z + ld / 2 + 0.002 + e, 'frame', { bev: 0 }); }
    box(cx - L / 2 - gw, cx + L / 2 + gw, top - 0.002, top + gw, zf - 0.002, z + ld / 2 + e * 2, 'frame', { bev: e * 0.5 });
    b.moving('Door', [cx, yb, z].map((v, i) => i === 1 ? v + p.raise * dh * 0.9 : v), [0, 0, 0], () => b.group([0, -yb, 0], null, () => { leaf(L, yb, yb + h1); grip(b, min(0.14, L * 0.4), 0.032, 0.009, { at: [0, yb + h1 - lf / 2, ld / 2], rot: [0, 0, 90] }); signOn(0, yb + dh * 0.5); }));
    if (p.lock === 'box') { const x = cx + L / 2 + gw * 0.3, zz = z + ld / 2 + e * 2; b.box(lb * 0.9, lb * 1.2, lb * 0.36, { at: [x, ly, zz + lb * 0.16], mat: 'metal', bev: lb * 0.05 }); b.decal(circle(lb * 0.1, b.seg(10, 6)), { at: [x, ly + lb * 0.08, zz + lb * 0.341], mat: 'dark' }); quad(b, lb * 0.08, lb * 0.3, { at: [x, ly - lb * 0.08, zz + lb * 0.342], mat: 'dark' }); }
    if (p.lock === 'padlock') { const x = cx + L / 2 + gw / 2, zz = z + ld / 2 + e * 2; b.box(gw * 1.1, lb * 0.5, 0.005, { at: [x, ly, zz + 0.002], mat: 'metal', bev: 0 }); b.ring(lb * 0.16, lb * 0.045, b.seg(10, 6), 4, { at: [x, ly, zz + lb * 0.16], rot: [0, 0, 90], mat: 'metal' }); padlock(b, lb * 0.6, { at: [x, ly - lb * 0.06, zz + lb * 0.24] }); }
  }
  if (!door && p.sign !== 'none' && front === 'closed') b.group([0, 0, Z], null, () => notice(b, p.sign, clamp(min(W, Hi) * 0.3, 0.09, 0.32), [0, lerp(yb, yt, 0.62), max(bd / 2, t * 1.4) + 0.004]));
  if (front === 'open' && p.straps) for (const v of [0.34, 0.68]) { const y = lerp(yb, yt, v), sh = clamp(Hi * 0.026, 0.02, 0.05); box(-w / 2 + f * 0.1, w / 2 - f * 0.1, y - sh / 2, y + sh / 2, zf - 0.001, zf + 0.004, 'strap', { bev: 0 }); b.box(sh * 1.7, sh * 1.35, 0.012, { at: [w * 0.12, y, zf + 0.007], mat: 'metal', bev: 0.002 }); for (const s of [1, -1]) b.box(f * 0.5, sh * 1.2, 0.008, { at: [s * X, y, zf + 0.004], mat: 'metal', bev: 0.001 }); }
  if (p.grips) for (const s of [1, -1]) grip(b, min(D * 0.5, 0.2), 0.05, clamp(f * 0.3, 0.008, 0.016), { at: [s * w / 2, H - f / 2, 0], rot: [90, s * 90, 0] });
};

/* ---------- round hanging cage ---------- */
const roundCage = (b, p) => {
  const q = b.fork(2), Ro = p.w / 2, H = p.h, t = min(p.t / 1000, Ro * 0.12), f = min(p.f / 1000, H * 0.08), dome = min(max(p.dome * H, Ro * 0.15), H * 0.6), ys = H - dome, rb = Ro - t * 0.8, th = clamp(t * 0.5, 0.003, 0.012), cap = max(Ro * 0.14, t * 1.6);
  const n = clamp(round(2 * PI * rb / max(p.gap / 1000, t * 1.6) / 2) * 2, 6, [20, 44, 64][b.detail]), da = 2 * PI / n, arcs = b.seg(36, 18), at = (r, a, y) => [sin(a) * r, y, cos(a) * r];
  /* Band of flat steel, h high, outside radius r, from angle g0 to g1; a full ring when they are left out. */
  const hoop = (r, y, h, thick, mat, g0, g1) => { const full = g0 == null, m = full ? arcs : max(2, ceil((g1 - g0) / (2 * PI) * arcs)), P = Array.from({ length: full ? m : m + 1 }, (_, i) => at(r, full ? 2 * PI * i / m : lerp(g0, g1, i / m), y)); b.sweep(P, h / 2 * R2, 4, { closed: full, mat, up: [0, 1, 0], wide: thick / h, smooth: 40 }); };
  const domeAt = u => { const a = PI / 2 * u; return [lerp(cap * 0.8, rb, cos(a)), ys + sin(a) * dome]; }; // from the shoulder (0) to the crown (1)
  const upper = 0.62, [ru, yu] = domeAt(upper), sq = p.bar !== 'round', flat = p.bar === 'flat', rad = sq ? (flat ? t * 0.75 : t * 0.45) * R2 : t / 2, wide = flat ? 1 / 3 : 1, side = sq ? 4 : b.seg(8, 5), m = [4, 7, 12][b.detail]; // flat bars show their broad side
  // Door: covers a whole number of bars round the front, between two bands
  const nd = p.gate ? clamp(round(p.dw / (rb * da)), 2, max(2, floor(n * 0.3))) : 0, first = -floor(nd / 2), low = f, dh = min(p.dh, ys - low - f * 0.6), y1 = low + dh;
  const half = nd * da / 2, isDoor = i => { const k = ((i - first) % n + n) % n; return nd && k > 0 && k < nd; };
  const turn = nd ? -(first + nd / 2) * da : 0; // turns the cage so that the door faces the front
  const line = (i, ya) => { const a = i * da + turn, top = i % 2 ? upper : 1, P = [at(rb, a, ya), at(rb, a, lerp(ya, ys, 0.5))]; for (let k = 0; k <= m; k++) { const [r, y] = domeAt(top * k / m); P.push(at(r, a, y)); } b.sweep(P, rad, side, { mat: 'bars', tint: q.sym(1), up: [cos(a), 0, -sin(a)], wide, open: true }); };
  for (let i = 0; i < n; i++) line(i, isDoor(i) ? y1 : low * 0.5);
  const bands = Array.from({ length: p.bands }, (_, i) => lerp(low, ys, (i + 1) / (p.bands + 1))), h2 = f * 0.62;
  for (const y of bands) if (nd && y < y1 + h2 * 0.8) hoop(Ro, y, h2, th, 'frame', half, 2 * PI - half); else hoop(Ro, y, h2, th, 'frame');
  if (nd) hoop(Ro, y1 + h2 * 0.5, h2, th * 1.15, 'frame', -half - da * 0.25, half + da * 0.25);
  hoop(Ro, ys, f * 0.8, th, 'frame'); hoop(ru + t * 0.5, yu, h2, th, 'frame');
  // Floor
  b.cyl(Ro * 1.02, f * 0.34, arcs, { at: [0, f * 0.17, 0], mat: 'floor', bev: f * 0.06 }); hoop(Ro, f * 0.55, f * 0.9, th * 1.3, 'frame');
  const studs = b.detail > 1 ? n : n / 2; if (b.detail) for (const y of [f * 0.58, ys]) for (let i = 0; i < studs; i++) { const a = (i * (n / studs)) * da + turn; b.stud(f * 0.12, at(Ro + th * 0.5, a, y), [90, a * DEG, 0], { mat: 'metal' }); }
  // Crown, eye and chain
  const ct = clamp(t * 0.9, 0.008, 0.03); b.cyl(cap, ct * 2.4, b.seg(16, 9), { at: [0, H, 0], mat: 'frame', bev: ct * 0.4 }); b.cyl(cap * 0.5, ct * 1.6, b.seg(12, 7), { at: [0, H + ct * 1.9, 0], mat: 'frame', bev: ct * 0.3 });
  const er = max(0.028, Ro * 0.09), et = er * 0.24; let y = H + ct * 2.5 + er * 0.9; b.ring(er, et, b.seg(18, 9), b.seg(7, 4), { at: [0, y, 0], rot: [90, 0, 0], mat: 'chain' }); y += er - et;
  if (p.chain > 0.02) { const r = er * 0.62, k = r * 0.27, long = 1.5, pitch = 2 * (r * long - k * 1.15), c = clamp(round(p.chain / pitch), 1, 90); for (let i = 0; i < c; i++) b.ring(r, k, b.seg(12, 7), b.detail > 1 ? 6 : 4, { at: [0, y - et + r * long - k + i * pitch, 0], rot: [90, i % 2 ? 0 : 90, 0], scale: [1, 1, long], mat: 'chain' }); }

  if (nd) { // hinge on the left, latch on the right
    const g = min(0.004, rb * da * 0.06), e = g / rb, l0 = -half + e + t * 0.55 / rb, l1 = half - e - t * 0.55 / rb, hz = Ro + th * 0.5, piv = at(hz, -half, 0), dy0 = f * 1.05 + g, dy1 = y1 - g, hr = clamp(t * 0.4, 0.005, 0.014), hh = clamp(dh * 0.07, 0.03, 0.08), hy = [0.16, 0.84].map(v => lerp(dy0, dy1, v)), lh = h2 * 0.9;
    b.group([piv[0], 0, piv[2]], [0, -half * DEG, 0], () => { for (const v of hy) { b.cyl(hr, hh / 2, b.seg(10, 6), { at: [0, v - hh * 0.26, hr * 0.6], mat: 'metal', bev: 0 }); b.box(hr * 3, hh / 2, hr * 0.7, { at: [-hr * 1.5, v - hh * 0.26, 0], mat: 'metal', bev: 0 }); } });
    b.moving('Door', [piv[0], dy0, piv[2]], [0, -p.open, 0], () => b.group([-piv[0], -dy0, -piv[2]], null, () => {
      for (const a of [l0, l1]) b.sweep([at(rb, a, dy0), at(rb, a, dy1)], t * 0.5 * R2, 4, { mat: 'frame', up: [cos(a), 0, -sin(a)], smooth: 20 });
      for (let i = 1; i < nd; i++) { const a = -half + i * da; b.sweep([at(rb, a, dy0 + lh / 2), at(rb, a, dy1 - lh / 2)], rad, side, { mat: 'bars', tint: q.sym(1), up: [cos(a), 0, -sin(a)], wide, open: true }); }
      const k = t * 0.5 / rb; for (const v of [dy0 + lh / 2, dy1 - lh / 2, ...bands.filter(v => v > dy0 + lh * 2 && v < dy1 - lh * 2)]) hoop(Ro, v, lh, th, 'frame', l0 - k, l1 + k);
      b.group([piv[0], 0, piv[2]], [0, -half * DEG, 0], () => { for (const v of hy) { b.cyl(hr, hh / 2, b.seg(10, 6), { at: [0, v + hh * 0.26, hr * 0.6], mat: 'metal', bev: 0 }); b.box(hr * 3.4, hh / 2, hr * 0.7, { at: [hr * 1.8, v + hh * 0.26, 0], mat: 'metal', bev: 0 }); } });
      const lb = min(clamp(dh * 0.1, 0.04, 0.1), dh * 0.28), v = lerp(dy0, dy1, 0.5); b.group(at(Ro + th, l1, v), [0, l1 * DEG, 0], () => {
        if (p.lock === 'box') { b.box(lb * 0.9, lb * 1.2, lb * 0.4, { at: [-lb * 0.35, 0, lb * 0.1], mat: 'metal', bev: lb * 0.05 }); b.decal(circle(lb * 0.1, b.seg(10, 6)), { at: [-lb * 0.35, lb * 0.08, lb * 0.301], mat: 'dark' }); quad(b, lb * 0.08, lb * 0.3, { at: [-lb * 0.35, -lb * 0.08, lb * 0.302], mat: 'dark' }); }
        if (p.lock === 'padlock') { b.box(lb * 1.3, lb * 0.5, lb * 0.1, { at: [-lb * 0.2, 0, lb * 0.02], mat: 'metal', bev: 0 }); b.ring(lb * 0.17, lb * 0.05, b.seg(10, 6), 4, { at: [-lb * 0.1, 0, lb * 0.16], rot: [0, 0, 90], mat: 'metal' }); padlock(b, lb * 0.7, { at: [-lb * 0.1, -lb * 0.08, lb * 0.26], rot: [0, 0, q.sym(5)] }); }
      });
    }));
  }
};

const on = (c, fn) => Object.assign(c, { when: fn }), hung = p => p.type === 'hanging', square = p => !hung(p), swings = p => hung(p) ? p.gate : p.front === 'single' || p.front === 'double', hasDoor = p => swings(p) || (square(p) && p.front === 'lift');
const def = {
  id: 'cage', name: 'Metal cage', cat: 'Industrial', style: { wonk: 0, wear: 0, grad: 0.3, edge: 0.45, tint: 0.5 },
  params: [
    S('type', 'Type', { cell: 'Holding cell', storage: 'Storage cage', animal: 'Animal cage', roll: 'Roll cage', hanging: 'Hanging cage' }, 'cell'),
    R('w', 'Width', 0.4, 5, 0.05, 2.2, 'm'), on(R('d', 'Depth', 0.4, 5, 0.05, 2, 'm'), square), R('h', 'Height', 0.4, 3.5, 0.05, 2.3, 'm'),
    on(S('fill', 'Walls', { bars: 'Bars', mesh: 'Square mesh', diamond: 'Diamond mesh' }, 'bars'), square), on(S('bar', 'Bar shape', { round: 'Round', square: 'Square', flat: 'Flat' }, 'round'), p => hung(p) || p.fill === 'bars'),
    R('gap', 'Spacing', 25, 300, 5, 120, 'mm'), R('t', 'Bar thickness', 3, 50, 1, 22, 'mm'), R('f', 'Frame size', 15, 120, 1, 65, 'mm'), R('bands', 'Crossbars', 0, 6, 1, 2), on(R('low', 'Solid lower part', 0, 0.7, 0.05, 0), square),
    on(R('dome', 'Dome', 0.1, 0.6, 0.05, 0.3), hung), on(R('chain', 'Chain', 0, 3, 0.1, 0.8, 'm'), hung),
    on(S('front', 'Front', { single: 'Door', double: 'Double door', lift: 'Lift-up door', closed: 'Closed', open: 'Open' }, 'single'), square), on(T('gate', 'Door', true), hung),
    on(R('dw', 'Door width', 0.2, 3, 0.05, 0.9, 'm'), hasDoor), on(R('dh', 'Door height', 0.2, 3, 0.05, 2, 'm'), hasDoor), on(R('dx', 'Door position', -1, 1, 0.1, 0), p => square(p) && hasDoor(p)), on(S('hinge', 'Hinges', { left: 'Left', right: 'Right' }, 'left'), p => square(p) && p.front === 'single'),
    on(R('open', 'Door opened', 0, 170, 1, 0, '°'), swings), on(R('raise', 'Door raised', 0, 1, 0.05, 0), p => square(p) && p.front === 'lift'), on(S('lock', 'Lock', { box: 'Lock box', padlock: 'Padlock', none: 'None' }, 'box'), hasDoor), on(T('straps', 'Straps', true), p => square(p) && p.front === 'open'),
    on(S('roof', 'Roof', { same: 'Like the walls', sheet: 'Sheet metal', open: 'Open' }, 'same'), square), on(S('floor', 'Floor', { plate: 'Steel plate', grate: 'Grating', open: 'None' }, 'plate'), square), on(R('shelves', 'Shelves', 0, 4, 1, 0), square),
    on(S('base', 'Base', { none: 'Flat on the floor', plates: 'Anchor plates', castors: 'Castors', skids: 'Forklift skids' }, 'plates'), square), on(T('tray', 'Pull-out tray', false), p => square(p) && p.base === 'castors'), on(T('grips', 'Carry handles', false), square),
    on(S('sign', 'Sign', { none: 'None', warning: 'Warning', bolt: 'Bolt', flame: 'Flame', star: 'Star' }, 'none'), p => square(p) && p.front !== 'open'), on(R('bent', 'Bars pried open', 0, 4, 1, 0), p => square(p) && p.fill === 'bars'), R('rust', 'Rust', 0, 1, 0.05, 0.25)
  ],
  colors: {
    frame: ['Frame', '#4f5b63', 0.5, 0.45], bars: ['Bars', '#8a959b', 0.42, 0.6], sheet: ['Sheet metal', '#717d84', 0.5, 0.45], floor: ['Floor', '#59646a', 0.55, 0.45], metal: ['Hinges and fittings', '#b4bdc1', 0.35, 0.75], chain: ['Chain', '#7e878b', 0.4, 0.75],
    lock: ['Padlock', '#d3a23a', 0.35, 0.6], wheel: ['Wheels', '#33383b', 0.8], strap: ['Straps', '#e0662f', 0.8], sign: ['Sign', '#f7c832', 0.6], ink: ['Symbol', '#26221f', 0.8], dark: ['Keyholes and dark parts', '#1f2427', 0.9]
  },
  looks: { type: {
    storage: { colors: { frame: '#2f6c94', bars: '#a9b4ba', sheet: '#7f8d95' }, params: { w: 2.4, d: 1.2, h: 2.1, fill: 'mesh', gap: 60, t: 5, f: 45, bands: 1, front: 'double', dw: 1.5, dh: 1.95, lock: 'padlock', floor: 'open', shelves: 2, sign: 'warning', rust: 0.1 } },
    animal: { colors: { frame: '#5d6a51', bars: '#98a29d', sheet: '#7d8a80', floor: '#636d66' }, params: { w: 1.5, d: 0.85, h: 1.05, gap: 70, t: 11, f: 35, bands: 1, front: 'lift', dw: 0.55, dh: 0.65, dx: 0, raise: 0.35, lock: 'none', base: 'castors', tray: true, grips: true, rust: 0.2 } },
    roll: { colors: { frame: '#a3afb6', bars: '#b9c3c8', sheet: '#8e9aa1', floor: '#87939a' }, params: { w: 0.8, d: 0.7, h: 1.75, fill: 'mesh', gap: 85, t: 6, f: 28, bands: 1, front: 'open', roof: 'open', shelves: 1, base: 'castors', rust: 0 } },
    hanging: { colors: { frame: '#45494b', bars: '#5d6365', floor: '#4d5254', metal: '#868d90', chain: '#6a7173' }, params: { w: 0.95, h: 1.9, bar: 'flat', gap: 130, t: 20, f: 50, bands: 2, dw: 0.45, dh: 1.15, lock: 'padlock', rust: 0.5 } }
  } },
  shows: (slot, p) => {
    const door = hasDoor(p), sq = square(p);
    return slot === 'sheet' ? sq && (p.low > 0.02 || p.roof === 'sheet' || p.shelves > 0 || p.floor === 'plate' || (p.tray && p.base === 'castors')) : slot === 'floor' ? !sq || p.floor !== 'open' : slot === 'chain' ? !sq : slot === 'lock' ? door && p.lock === 'padlock' : slot === 'dark' ? (door && p.lock !== 'none') || (sq && p.base === 'castors')
      : slot === 'wheel' ? sq && p.base === 'castors' : slot === 'strap' ? sq && p.front === 'open' && p.straps : slot === 'sign' || slot === 'ink' ? sq && p.front !== 'open' && p.sign !== 'none' : true;
  },
  make(b, p) { b.foot = [0, 0]; (hung(p) ? roundCage : boxCage)(b, p); PS.drop(b); weather(b, p, def); } // an open door does not move the pivot
};
prop(def);
})();
