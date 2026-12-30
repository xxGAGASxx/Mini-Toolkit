/* Stairs: wooden, metal, concrete, and a catwalk. Each of the stairs comes straight, with a half landing (turns back) or a
 * quarter landing (turns 90°). The catwalk has its own layouts and uses the steps and railings of the metal stairs.
 *
 * plan() splits the climb into flights and a landing and lists the railing runs; the props only dress it.
 * It works in the space of the first flight: x climbs, z points to the right, y = 0 is the ground.
 * The last step is level with the floor the stairs lead to, and railings stand inside the width. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, RAD } = PS;
const { min, max, sin, cos, asin, atan2, round, floor, ceil, hypot } = Math;

const when = (r, f) => Object.assign(r, { when: f }), turns = p => p.plan !== 'straight', half = p => p.plan === 'half';
const LAYOUT = (type, h, w) => [S('plan', 'Layout', { straight: 'Straight', half: 'Half landing', quarter: 'Quarter landing' }, type), when(S('turn', 'Turn', { left: 'Left', right: 'Right' }, 'left'), turns),
  R('h', 'Height', 0.4, 8, 0.05, h, 'm'), R('w', 'Width', 0.6, 4, 0.05, w, 'm'), R('rise', 'Step height', 0.1, 0.3, 0.005, 0.18, 'm'), R('t', 'Step depth', 0.2, 0.45, 0.01, 0.28, 'm'),
  when(R('split', 'Landing position', 0.15, 0.85, 0.05, 0.5), turns), when(R('land', 'Landing depth', 0.6, 4, 0.05, w, 'm'), half), when(R('gap', 'Gap between flights', 0, 1.5, 0.05, 0.15, 'm'), half)];
const RAIL = (styles, def) => [S('rail', 'Railing', styles, def), when(S('sides', 'Railing sides', { both: 'Both', left: 'Left', right: 'Right' }, 'both'), p => p.rail !== 'none'), when(R('rh', 'Railing height', 0.5, 1.3, 0.05, 0.9, 'm'), p => p.rail !== 'none')];

/* ---------- layout ---------- */
/* Collects railing runs. e is the distance from the edge to the middle of a railing. flat() adds a level run at height y
 * between two points [x, z], climb() one beside a flight, z from its middle. */
const rails = e => {
  const posts = [], segs = [];
  const post = (x, z, foot, line) => { let o = posts.find(q => hypot(q.x - x, q.z - z) < 0.02); if (!o) posts.push(o = { x, z, foot, line }); o.line = max(o.line, line); };
  const run = (A, B, o) => { const len = hypot(B[0] - A[0], B[1] - A[1]); if (len < 0.02) return; const g = Object.assign({ A, len, yaw: atan2(A[1] - B[1], B[0] - A[0]) / RAD, at: d => [lerp(A[0], B[0], d / len), lerp(A[1], B[1], d / len)] }, o); post(...A, g.foot(0), g.line(0)); post(...B, g.foot(len), g.line(len)); segs.push(g); };
  const flat = (A, B, y) => run(A, B, { line: () => y, foot: () => y, snap: d => d, spots: gap => { const l = hypot(B[0] - A[0], B[1] - A[1]), c = max(1, round(l / gap)); return Array.from({ length: c - 1 }, (_, i) => l * (i + 1) / c); } });
  const climb = (f, z) => { const { r, t } = f; // from the middle of the first step, or from the landing, to the end of the flight
    const u0 = f.hang ? -e : t / 2, u1 = f.to ? f.L + e : f.L - min(e, t / 2), c = cos(f.rot * RAD), q = sin(f.rot * RAD), at = u => [f.at[0] + c * u + q * z, f.at[2] - q * u + c * z];
    const spots = gap => { const m = max(1, round(t / gap)), l = []; for (let k = 0; k < f.n; k++) for (let j = 0; j < m; j++) { const d = (k + (j + 0.5) / m) * t - u0; if (d > 0.06 && d < u1 - u0 - 0.06) l.push(d); } return l; };
    run(at(u0), at(u1), { slope: true, line: d => f.y0 + r + (u0 + d) * r / t, foot: d => f.y0 + r * clamp(floor((u0 + d) / t + 1e-6) + 1, 0, f.to ? f.n + 1 : f.n), snap: d => (floor((u0 + d) / t) + 0.5) * t - u0, spots });
  };
  return { posts, segs, flat, climb };
};
/* e is the distance from the edge of the stairs to the middle of a railing. Returns
 *   r, t       height and depth of a step (r is rounded so that whole steps fill the height)
 *   flights    { n, y0, at, rot, to, hang }: n steps from level y0; `to` when a landing follows, `hang` when one comes before
 *   land       the landing { x0, x1, z0, z1, y }, or null
 *   posts      { x, z, foot, line } where railing runs meet
 *   segs       runs between posts, with functions of the distance d along them: line(d) is the height the railing is
 *              measured from, foot(d) the surface below */
const plan = (p, e) => {
  const turn = turns(p), back = half(p), { t, w } = p, n = clamp(round(p.h / p.rise), turn ? 3 : 2, 90), r = p.h / n, s = p.turn === 'right' ? -1 : 1;
  const n1 = turn ? clamp(round((n - 1) * p.split), 1, n - 2) : n, y = (n1 + 1) * r, L = n1 * t, a = w / 2 - e, deep = back ? p.land : w, off = back ? w + p.gap : 0;
  const flights = [{ n: n1, y0: 0, at: [0, 0, 0], rot: 0, to: turn }]; let land = null;
  if (turn) {
    flights.push({ n: n - n1 - 1, y0: y, at: back ? [L, y, -s * off] : [L + w / 2, y, -s * w / 2], rot: back ? 180 : s * 90, hang: true });
    const z = [s * w / 2, -s * (off + w / 2)].sort((i, j) => i - j); land = { x0: L, x1: L + deep, z0: z[0], z1: z[1], y };
  }
  for (const f of flights) Object.assign(f, { r, t, w, L: f.n * t });

  const { posts, segs, flat, climb } = rails(e), level = (A, B) => flat(A, B, y);
  if (p.rail !== 'none') for (const side of [1, -1]) { // 1 is the right side of the first flight
    if (p.sides === 'left' && side > 0 || p.sides === 'right' && side < 0) continue;
    climb(flights[0], side * a); if (!turn) continue; climb(flights[1], side * a);
    if (side === s) { // round the outside of the landing
      const far = L + deep - e, z = s * a, z2 = back ? -s * (off + a) : -s * a; level([L + e, z], [far, z]); level([far, z], [far, z2]); if (back) level([far, z2], [L + e, z2]);
    } else if (back) level([L + e, -s * a], [L + e, -s * (off - a)]);
  }
  return { n, r, t, w, s, off, flights, land, posts, segs };
};

/* Runs fn in the space of a flight: x climbs, z points to the right, y = 0 is the level it starts from. */
const on = (b, f, fn) => b.group(f.at, [0, f.rot, 0], () => fn(f));
/* Turns the finished stairs so that the first step faces the front, and centers them on the ground. */
const stand = b => {
  const lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (const x of b.parts) for (const v of x.V) { const q = [v[2], -v[0]]; v[0] = q[0]; v[2] = q[1]; q.forEach((c, i) => { lo[i] = min(lo[i], c); hi[i] = max(hi[i], c); }); }
  for (const x of b.parts) for (const v of x.V) { v[0] -= (lo[0] + hi[0]) / 2; v[1] = max(v[1], 0); v[2] -= (lo[1] + hi[1]) / 2; } PS.drop(b);
};
/* Straight bar between two points. */
const bar = (b, p, q, tall, deep, o) => { const d = [0, 1, 2].map(k => q[k] - p[k]), L = hypot(...d); b.group([0, 1, 2].map(k => (p[k] + q[k]) / 2), [0, atan2(-d[2], d[0]) / RAD, 0], () => b.box(L, tall, deep, Object.assign({ rot: [0, 0, asin(d[1] / L) / RAD] }, o))); };

/* ---------- side profiles of a flight, counter-clockwise ---------- */
/* Underside: a slope that lies D below the inner corners of the steps, cut off by the ground. */
const under = (f, D) => { const { r, t, L } = f, end = f.n * r - D; if (f.hang) return [[0, -D], [L, end]]; return end > 0.01 ? [[D * t / r, 0], [L, end]] : [[L, 0]]; };
/* Stepped profile. tt and tr leave room for the thickness of treads and risers. D = Infinity fills it down to the ground.
 * Front edges of the steps carry a 1 as their third value, for PS.chamfer. */
const stepped = (f, tt, tr, D) => {
  const { n, r, t, L, y0 } = f, P = D === Infinity ? [[0, -y0, 0], [L, -y0, 0]] : (f.hang ? [] : [[tr, 0, 0]]).concat(under(f, D).map(v => [v[0], v[1], 0]));
  P.push([L, n * r - tt, 0]); for (let k = n; k > 0; k--) { P.push([(k - 1) * t + tr, k * r - tt, 1]); if (k > 1) P.push([(k - 1) * t + tr, (k - 1) * r - tt, 0]); }
  if (f.hang && tr && D !== Infinity) P.push([tr, -tt, 0], [0, -tt, 0]); return P;
};
/* Straight board. Its top lies hi above the front edges of the steps and is cut level where the flight ends. Also returns
 * the lines along its top and bottom. */
const board = (f, D, hi) => {
  const { r, t, L } = f, top = (f.to ? f.n + 1 : f.n) * r, xc = (top - r - hi) * t / r, low = under(f, D), up = xc > 0.01 ? [[L, top], [xc, top], [0, r + hi]] : [[L, top], [0, top]];
  return { P: (f.hang ? [] : [[0, 0]]).concat(low, up), up, low };
};

/* ---------- railings ---------- */
const inRun = (b, g, fn) => b.group([g.A[0], 0, g.A[1]], [0, g.yaw, 0], fn);
/* Bar along a run, between two heights above its line. */
const slant = (b, g, d0, d1, lo, hi, deep, o) => b.extrude([[d0, g.line(d0) + lo], [d1, g.line(d1) + lo], [d1, g.line(d1) + hi], [d0, g.line(d0) + hi]], deep, Object.assign({ convex: true, smooth: 30 }, o));
/* Distances of the posts along a run, no more than about `size` apart. */
const bays = (g, size) => { const c = max(1, ceil(g.len / size - 0.15)), D = [0]; for (let i = 1; i < c; i++) { const d = g.snap(g.len * i / c); if (d > D[D.length - 1] + 0.25 && d < g.len - 0.25) D.push(d); } return D.concat(g.len); };
const between = (g, D, fn) => D.slice(1, -1).forEach(d => fn(...g.at(d), g.foot(d), g.line(d)));

const steelRail = (b, L, p, style, o) => {
  const H = p.rh, pipe = style === 'pipe' || style === 'cable', m = { mat: 'rail' }, sd = b.seg(8, 5), rr = pipe ? 0.022 : 0.02;
  const post = (x, z, y0, y1) => {
    if (pipe) { b.cyl(rr, y1 - y0, sd, { at: [x, (y0 + y1) / 2, z], mat: 'rail', bev: 0 }); PS.ball(b, rr * 1.12, { at: [x, y1, z], mat: 'rail', seg: 8, rings: b.detail + 3 }); b.cyl(0.045, 0.01, b.seg(10, 6), { at: [x, y0 + 0.005, z], mat: 'rail', bev: 0, tint: -0.5 }); }
    else { b.box(0.04, y1 - y0, 0.04, { at: [x, (y0 + y1) / 2, z], mat: 'rail', bev: 0.005 }); b.box(0.1, 0.01, 0.1, { at: [x, y0 + 0.005, z], mat: 'rail', bev: 0.002, tint: -0.5 }); }
    if (b.detail) for (const i of [1, -1]) b.stud(0.007, [x + i * (pipe ? 0.034 : 0.037), y0 + 0.01, z + i * (pipe ? 0 : 0.037)], 'y', { mat: 'bolt' });
  };
  for (const q of L.posts) post(q.x, q.z, q.foot, q.line + H - (pipe ? rr : 0));
  for (const g of L.segs) {
    const D = bays(g, 1.35), tube = (h, r) => b.sweep([[0, g.line(0) + h, 0], [g.len, g.line(g.len) + h, 0]], r, r < 0.01 ? 4 : sd, m); between(g, D, (x, z, y0, y1) => post(x, z, y0, y1 + H - (pipe ? rr : 0)));
    inRun(b, g, () => {
      if (pipe) { tube(H - rr, rr); const c = max(2, round(H / (style === 'pipe' ? 0.36 : 0.11))); for (let i = 1; i < c; i++) tube((H - rr) * i / c, style === 'pipe' ? 0.014 : 0.005); }
      else slant(b, g, 0, g.len, H - 0.03, H, 0.05, { mat: 'rail', bev: 0.006 });
      if (o.kick && !g.slope && g.len > 0.3) slant(b, g, 0, g.len, 0.01, 0.1, 0.008, { mat: 'rail', bev: 0, tint: -0.5 });
      if (style === 'bars') { slant(b, g, 0, g.len, 0.08, 0.105, 0.03, { mat: 'rail', bev: 0.004 }); const c = round(g.len / [0.2, 0.125, 0.11][b.detail]); for (let i = 1; i < c; i++) { const d = g.len * i / c; if (D.some(x => Math.abs(x - d) < 0.04)) continue; b.box(0.014, H - 0.12, 0.014, { at: [d, g.line(d) + 0.095 + (H - 0.12) / 2, 0], mat: 'rail', bev: 0 }); } }
      if (style === 'glass') for (let i = 1; i < D.length; i++) { const x0 = D[i - 1] + 0.05, x1 = D[i] - 0.05; if (x1 - x0 < 0.08) continue; slant(b, g, x0, x1, 0.07, H - 0.07, 0.014, { mat: 'glass', bev: 0.002 }); for (const x of [x0, x1]) for (const k of [0.25, 0.75]) b.box(0.06, 0.04, 0.03, { at: [x + (x === x0 ? -0.012 : 0.012), g.line(x) + lerp(0.07, H - 0.07, k), 0], mat: 'rail', bev: 0.004, tint: -0.4 }); }
    });
  }
};

/* ---------- wood ---------- */
/* Boards that run along z between z0 and z1, their tops at y. */
const boards = (b, x0, x1, z0, z1, y, t, size, o) => { const c = max(1, round((x1 - x0) / size)), s = (x1 - x0) / c; for (let i = 0; i < c; i++) b.plank(z1 - z0, s - (c > 1 ? 0.006 : 0), t, Object.assign({ at: [x0 + s * (i + 0.5), y - t / 2, (z0 + z1) / 2], rot: [-90, -90, 0], wonk: 0.4 }, o)); };

const woodRail = (b, L, p, q) => {
  const H = p.rh, style = p.rail, ps = 0.085, solid = style === 'spindle' || style === 'square';
  const post = (x, z, y0, y1) => {
    b.plank(y1 - y0, ps, ps, { at: [x, (y0 + y1) / 2, z], rot: [0, 0, 90], mat: 'rail', both: true, bev: 0.011, wonk: 0.2, chips: false });
    b.box(ps + 0.03, 0.024, ps + 0.03, { at: [x, y1 + 0.01, z], mat: 'rail', bev: 0.007 }); if (style === 'spindle') PS.ball(b, 0.042, { at: [x, y1 + 0.056, z], mat: 'rail', seg: 12 }); else b.box(ps - 0.01, 0.022, ps - 0.01, { at: [x, y1 + 0.032, z], top: [0.5, 0.5], mat: 'rail', bev: 0 });
  };
  for (const o of L.posts) post(o.x, o.z, o.foot, o.line + H + 0.045);
  for (const g of L.segs) {
    const D = solid ? [0, g.len] : bays(g, 1.5); between(g, D, (x, z, y0, y1) => post(x, z, y0, y1 + H + 0.045));
    inRun(b, g, () => {
      slant(b, g, 0, g.len, H - 0.05, H, 0.066, { mat: 'rail', bev: 0.012, tint: q.sym(0.6) });
      if (solid) for (const d of g.spots(0.135)) {
        if (q.next() < p.broken * 0.3) continue; const y = g.foot(d), l = g.line(d) + H - 0.04 - y, R = 0.021;
        if (style === 'square') b.box(0.032, l, 0.032, { at: [d, y + l / 2, 0], mat: 'spindle', bev: 0.004, tint: q.sym(0.6) });
        else b.lathe([[R, 0], [R, l * 0.14], [R * 0.6, l * 0.18], [R * 1.05, l * 0.34], [R * 0.55, l * 0.7], [R * 0.95, l * 0.78], [R * 0.6, l * 0.83], [R * 0.75, l]].filter((_, i) => b.detail || i % 2 || !i), b.seg(7, 5), { at: [d, y, 0], mat: 'spindle', caps: false, smooth: 50, tint: q.sym(0.6) });
      } else for (let i = 1; i < D.length; i++) {
        const x0 = D[i - 1], x1 = D[i], w = x1 - x0; if (w < 0.14) continue;
        const tie = (h0, h1, z, wide) => { const a = g.line(x0) + h0, c = g.line(x1) + h1, skip = q.next() < p.broken * 0.3; if (!skip) b.plank(hypot(w, c - a), wide, 0.028, { at: [(x0 + x1) / 2, (a + c) / 2, z], rot: [0, 0, atan2(c - a, w) / RAD], mat: 'spindle', both: true, wonk: 0.4 }); };
        if (style === 'cross') { tie(0.1, H - 0.1, 0.015, 0.06); tie(H - 0.1, 0.1, -0.015, 0.06); } else { const c = max(2, round(H / 0.24)); for (let j = 1; j < c; j++) tie((H - 0.02) * j / c, (H - 0.02) * j / c, 0, 0.1); }
      }
    });
  }
};

prop({
  id: 'woodstairs', name: 'Wooden stairs', cat: 'Stairs', style: { wonk: 0.4, wear: 0.2, tint: 0.6 },
  params: [...LAYOUT('straight', 2.6, 1), S('side', 'Side boards', { saw: 'Stepped', board: 'Straight', beam: 'Center beam' }, 'saw'), T('risers', 'Closed risers', true),
    ...RAIL({ spindle: 'Turned spindles', square: 'Square bars', boards: 'Boards', cross: 'Crossed', none: 'None' }, 'spindle'), when(T('legs', 'Landing posts', true), turns),
    R('broken', 'Broken steps', 0, 1, 0.05, 0), when(T('carpet', 'Carpet', false), p => !p.broken), T('nails', 'Nails', true)],
  colors: { wood: ['Steps', '#b27a46', 0.8], riser: ['Risers', '#d8c8a8', 0.85], side: ['Side boards', '#8c5b34', 0.85], rail: ['Handrail and posts', '#7b4a2a', 0.7], spindle: ['Spindles', '#dccfb2', 0.8], woodDark: ['Grain', '#4f3019', 0.95], carpet: ['Carpet', '#9c3f3a', 1], metal: ['Nails', '#5a6166', 0.5, 0.7] },
  make(b, p) {
    const e = 0.062, L = plan(p, e), { r, t, w, land } = L, q = b.fork(1), tt = min(0.04, r * 0.3), tr = 0.02, no = 0.025, ts = 0.045, D = tt + 0.2, straight = p.side === 'board', open = !p.risers, carpet = p.carpet && !p.broken;
    const cw = w * 0.62, c = 0.008, rug = (x0, x1, y0, y1, z0, z1) => b.box(x1 - x0, y1 - y0, z1 - z0, { at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], mat: 'carpet', bev: 0.002 });
    /* Carpet over the front edge of a board whose top is at y, and down the riser below it. */
    const fold = (x, y) => { rug(x - no - c, x - no + 0.002, y - tt - c, y + c, -cw / 2, cw / 2); if (open) rug(x - no - c, x - no + 0.05, y - tt - c, y - tt + 0.002, -cw / 2, cw / 2); else { rug(x - no - c, x, y - tt - c, y - tt + 0.001, -cw / 2, cw / 2); rug(x - c, x + 0.002, y - r + c, y - tt - c + 0.001, -cw / 2, cw / 2); } };
    const carrier = p.side === 'beam' ? (w > 1.7 ? [-w * 0.27, w * 0.27] : [0]) : [ts / 2 + (straight ? 0 : 0.02) - w / 2, w / 2 - ts / 2 - (straight ? 0 : 0.02)].concat(w > 1.7 ? [0] : []);
    const long = straight ? w - ts : w;

    for (const f of L.flights) on(b, f, () => {
      for (const z of carrier) if (straight && z) b.extrude(board(f, 0.1, 0.035).P, ts, { at: [0, 0, z], mat: 'side', bev: 0.007, tint: q.sym(0.8), smooth: 25 }); else b.extrude(stepped(f, tt, tr, D), p.side === 'beam' ? 0.13 : ts, { at: [0, 0, z], mat: 'side', bev: 0.006, tint: q.sym(0.8), smooth: 25 });
      for (let k = 1; k <= f.n + (f.to ? 1 : 0); k++) {
        const x = (k - 1) * t, y = k * r, a = q.next(), g = q.next(), part = q.range(0.4, 0.7), side = q.chance(0.5) ? 1 : -1;
        if (!open) b.box(tr, r - tt, long - (straight ? 0 : 0.012), { at: [x + tr / 2, y - tt - (r - tt) / 2, 0], mat: 'riser', bev: 0, tint: q.sym(0.5) });
        if (carpet) { fold(x, y); if (k <= f.n) rug(x - no, k < f.n || f.to ? x + t : f.L, y, y + c, -cw / 2, cw / 2); }
        if (k > f.n || a < p.broken * 0.3 && k > 1 && (k < f.n || f.to)) continue; // the last step stays, it meets the floor
        const snap = g < p.broken * 0.35, len = snap ? long * part : long, z = snap ? side * (long - len) / 2 : 0;
        boards(b, x - no, k < f.n || f.to ? x + t + (open ? 0 : tr) : f.L, z - len / 2, z + len / 2, y, tt, 0.5, snap ? { rot: [-90, -90 + q.sym(3), 0] } : null);
        if (p.nails && !carpet) for (const s of carrier) { const zz = straight && s ? s - Math.sign(s) * 0.05 : s; if (Math.abs(zz - z) < len / 2) for (const u of [0.25, 0.7]) b.stud(0.006, [x + t * u, y, zz], 'y'); }
      }
    });

    if (land) {
      const { x0, x1, z0, z1, y } = land, zm = (z0 + z1) / 2, lz = z1 - z0, dr = 0.18, yb = y - tt - dr, ym = yb + dr / 2, i = 0.012, beam = (lx, h, dz, x, yy, z) => b.box(lx, h, dz, { at: [x, yy, z], mat: 'side', bev: 0.007, tint: q.sym(0.8) });
      boards(b, x0 - no, x1, z0, z1, y, tt, 0.15);
      beam(ts, dr, lz - i * 2, x0 + tr + ts / 2, ym, zm); beam(ts, dr, lz - i * 2, x1 - i - ts / 2, ym, zm); for (const z of [z0 + i + ts / 2, z1 - i - ts / 2]) beam(x1 - x0 - tr - i, dr, ts, (x0 + tr + x1 - i) / 2, ym, z);
      for (let k = 1, m = max(1, round(lz / 0.5)); k < m; k++) beam(x1 - x0 - 0.1, dr - 0.03, ts * 0.8, (x0 + x1) / 2, ym + 0.01, z0 + lz * k / m);
      const drop = r + D - tt - dr; if (!straight && drop > 0.01) beam(ts, drop + 0.02, w - 0.03, x0 + tr + ts / 2, yb - drop / 2 + 0.01, 0); // the first flight leans on this board
      if (p.legs && yb > 0.05) {
        const ls = 0.1, m = 0.07 + ts, Z = lz > 2.6 ? [z0 + m, zm, z1 - m] : [z0 + m, z1 - m], X = [x0 + m + 0.02, x1 - m], arm = min(0.4, yb * 0.35, (x1 - x0) * 0.35);
        for (const x of X) for (const z of Z) {
          b.plank(yb, ls, ls, { at: [x, yb / 2, z], rot: [0, 0, 90], mat: 'side', both: true, bev: 0.013, wonk: 0.3 });
          if (yb > 0.9) { const sx = x === X[0] ? 1 : -1, O = () => ({ mat: 'side', bev: 0.007, tint: q.sym(0.8) }); bar(b, [x, yb - arm, z], [x + sx * arm, yb + 0.02, z], 0.07, 0.06, O()); if (z !== zm) { const sz = z < zm ? 1 : -1; bar(b, [x, yb - arm, z], [x, yb + 0.02, z + sz * arm], 0.07, 0.06, O()); } }
        }
      }
      if (carpet) { const lw = min(cw, (x1 - x0) * 0.75), xc = (x0 + x1) / 2, s = L.s, zz = (u, v) => [min(u, v), max(u, v)]; rug(x0 - no, xc + lw / 2, y, y + c, -cw / 2, cw / 2); if (p.plan === 'half') { rug(xc - lw / 2, xc + lw / 2, y, y + c, ...zz(-s * cw / 2, -s * (L.off - cw / 2))); rug(x0, xc + lw / 2, y, y + c, ...zz(-s * (L.off - cw / 2), -s * (L.off + cw / 2))); } else rug(xc - cw / 2, xc + cw / 2, y, y + c, ...zz(-s * cw / 2, -s * w / 2)); }
    }
    woodRail(b, L, p, q); stand(b);
  }
});

/* ---------- metal ---------- */
/* Steel steps w wide, for the settings tread, side, risers and stripes. deck() lays a walking surface, flight() builds a
 * flight in its own space. tt is the thickness of a surface, D how far channels reach below the steps, long what lies between them. */
const metal = (b, p, q, w) => {
  const d = b.detail, tt = 0.034, kind = p.tread, fl = 0.05, web = 0.012, D = 0.07, channel = p.side === 'channel', zw = w / 2 - fl + web / 2, long = channel ? (w - fl * 2) : w;
  /* Walking surface with its top at y. A step is a small one, a landing is cut into panels. */
  const deck = (x0, x1, z0, z1, y, big) => {
    const lx = x1 - x0, lz = z1 - z0, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
    if (kind === 'wood') boards(b, x0, x1, z0, z1, y, tt, 0.15);
    else if (kind === 'plate') {
      b.box(lx, tt, lz, { at: [xm, y - tt / 2, zm], mat: 'deck', bev: 0.005, tint: q.sym(0.6) });
      if (d) { const u = d === 2 ? 0.085 : 0.12, a = max(1, floor((lx - 0.07) / u)), c = floor((lz - 0.05) / u), k = u * 0.36; for (let i = 0; i < a; i++) for (let j = 0; j < c; j++) b.decal([[-k, 0], [0, -k * 0.26], [k, 0], [0, k * 0.26]], { at: [xm + 0.02 + (i - (a - 1) / 2) * u, y + 0.002, zm + (j - (c - 1) / 2) * u], rot: [-90, (i + j) % 2 ? 45 : -45, 0], mat: 'mark' }); }
    } else {
      const O = { mat: 'deck', bev: 0 }; for (const s of [1, -1]) { b.box(0.012, tt, lz, Object.assign({ at: [xm + s * (lx / 2 - 0.006), y - tt / 2, zm] }, O)); b.box(lx - 0.024, tt, 0.01, Object.assign({ at: [xm, y - tt / 2, zm + s * (lz / 2 - 0.005)] }, O)); }
      const a = round(lx / (big ? [0.16, 0.08, 0.055] : [0.1, 0.055, 0.04])[d]), c = round(lz / (big ? [0.4, 0.22, 0.15] : [0.25, 0.13, 0.09])[d]);
      for (let i = 1; i < a; i++) b.box(0.006, tt * 0.85, lz - 0.02, Object.assign({ at: [x0 + lx * i / a, y - tt * 0.43 - 0.001, zm] }, O)); for (let j = 1; j < c; j++) b.box(lx - 0.024, 0.008, 0.008, { at: [xm, y - 0.006, z0 + lz * j / c], mat: 'mark', bev: 0 });
    }
  };
  const edge = (x, y, len) => { if (p.stripes) b.box(0.036, 0.012, len, { at: [x + 0.017, y - 0.003, 0], mat: 'stripe', bev: 0.002 }); };
  /* C-shaped channel along the lines of a side board, its flanges pointing outwards (s). */
  const flange = (P, up, z) => b.extrude(P.map(v => [v[0], v[1] - (up ? web : 0)]).concat(P.slice().reverse().map(v => [v[0], v[1] + (up ? 0 : web)])), fl, { at: [0, 0, z], mat: 'beam', bev: 0.002, tint: 0.4, smooth: 25 });

  const flight = f => on(b, f, () => {
    const { r, t } = f;
    if (channel) { const B = board(f, D, 0.03); for (const s of [1, -1]) {
      b.extrude(B.P, web, { at: [0, 0, s * zw], mat: 'beam', bev: 0, tint: q.sym(0.4), smooth: 25 }); const z = s * (w / 2 - fl / 2); flange(B.up.slice().reverse(), true, z); if (B.low.length > 1) flange(B.low, false, z);
      if (d) for (let k = 1; k <= f.n; k++) for (const u of [0.3, 0.7]) b.stud(0.009, [(k - 1 + u) * t, k * r - tt - 0.02, s * (zw + web / 2)], s > 0 ? 'z' : '-z', { mat: 'bolt' });
      if (!f.hang) { b.box(0.16, 0.012, fl + 0.06, { at: [0.08, 0.006, s * (w / 2 - fl / 2 - 0.03)], mat: 'beam', bev: 0.002, tint: -0.4 }); b.stud(0.011, [0.12, 0.012, s * (w / 2 - fl - 0.028)], 'y', { mat: 'bolt' }); }
    } } else if (p.side === 'plate') for (const s of w > 2 ? [1, 0, -1] : [1, -1]) b.extrude(stepped(f, tt, 0.006, tt + 0.13), 0.016, { at: [0, 0, s * (w / 2 - 0.05)], mat: 'beam', bev: 0.002, tint: q.sym(0.4), smooth: 25 });
    else for (const z of w > 2 ? [-w * 0.27, w * 0.27] : [0]) {
      const lo = tt + 0.02, h = 0.17, P = under(f, lo + h), x0 = f.hang ? 0 : 0.03, y0 = f.hang ? -lo : max(0, x0 * r / t - lo), end = f.n * r - lo;
      b.extrude((y0 > 0 && !f.hang ? [[x0, 0]] : []).concat(P, [[f.L, end]], y0 > 0 || f.hang ? [[x0, y0]] : [[max(x0, lo * t / r), 0]]).filter((v, i, l) => { const u = l[(i + 1) % l.length]; return hypot(v[0] - u[0], v[1] - u[1]) > 1e-3; }), 0.13, { at: [0, 0, z], mat: 'beam', bev: 0.01, tint: q.sym(0.4), smooth: 25 });
      for (let k = 1; k <= f.n; k++) { const a = (k - 1) * t + 0.05, c = k * t - 0.01, ln = x => max(f.hang || k > 1 ? -9 : 0, x * r / t - lo - 0.01); b.extrude([[a, ln(a)], [c, ln(c)], [c, k * r - tt], [a, k * r - tt]], 0.05, { at: [0, 0, z], mat: 'beam', bev: 0.003, tint: 0.4 }); b.box(t - 0.05, 0.012, min(0.42, w * 0.5), { at: [(k - 0.5) * t, k * r - tt - 0.006, z], mat: 'beam', bev: 0.002, tint: 0.4 }); }
    }
    for (let k = 1; k <= f.n + (f.to ? 1 : 0); k++) {
      const x = (k - 1) * t, y = k * r; if (p.risers) b.box(0.006, r - tt + 0.004, long, { at: [x + 0.003, y - tt - (r - tt) / 2 + 0.002, 0], mat: 'deck', bev: 0, tint: -0.5 });
      if (k <= f.n) deck(x - 0.012, k < f.n || f.to ? x + t - (p.risers ? 0 : 0.008) : f.L, -long / 2, long / 2, y, false); edge(x - 0.013, y, long - 0.004);
    }
  });
  return { flight, deck, tt, D, channel, long };
};

prop({
  id: 'metalstairs', name: 'Metal stairs', cat: 'Stairs', style: { wonk: 0.1, wear: 0.2, grad: 0.35, edge: 0.4 },
  params: [...LAYOUT('half', 3, 1), S('tread', 'Steps', { plate: 'Tread plate', grate: 'Grating', wood: 'Boards' }, 'plate'), S('side', 'Side beams', { channel: 'Channels', plate: 'Stepped plates', beam: 'Center beam' }, 'channel'), T('risers', 'Closed risers', false),
    ...RAIL({ pipe: 'Pipes', bars: 'Bars', cable: 'Cables', glass: 'Glass', none: 'None' }, 'pipe'), when(T('legs', 'Landing posts', true), turns), T('stripes', 'Marked step edges', true)],
  colors: { deck: ['Steps', '#8b979d', 0.45, 0.7], mark: ['Tread pattern', '#b9c3c7', 0.4, 0.7], beam: ['Side beams', '#3f5a66', 0.5, 0.5], leg: ['Landing posts', '#4d5a61', 0.55, 0.5], rail: ['Railing', '#d1a02f', 0.45, 0.3], stripe: ['Step edges', '#f0b62f', 0.6], glass: ['Glass', '#a9cbd2', 0.12, 0.1], wood: ['Boards', '#b98550', 0.9], woodDark: ['Grain', '#54331a', 0.95], bolt: ['Bolts', '#d5dadd', 0.35, 0.8] },
  make(b, p) {
    const L = plan(p, 0.05), { r, w, land } = L, q = b.fork(1), { flight, deck, tt, D, channel, long } = metal(b, p, q, w);
    L.flights.forEach(flight);

    if (land) {
      const { x0, x1, z0, z1, y } = land, zm = (z0 + z1) / 2, lz = z1 - z0, h = 0.16, top = y - tt, ym = top - h / 2, n = max(1, round(lz / 1.3)), m = max(1, round((x1 - x0) / 1.5)), O = o => Object.assign({ mat: 'beam', bev: 0.004, tint: q.sym(0.4) }, o);
      for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) deck(lerp(x0 - (i ? 0 : 0.012), x1, i / m), lerp(x0, x1, (i + 1) / m), z0 + lz * j / n + (j ? 0.002 : 0), z0 + lz * (j + 1) / n, y, true);
      // Frame of I-beams under the landing
      const ib = (len, at, rot) => b.group(at, rot, () => { b.box(len, h - 0.02, 0.012, O({ bev: 0 })); for (const s of [1, -1]) b.box(len, 0.012, 0.07, O({ at: [0, s * (h / 2 - 0.006), 0], bev: 0.002 })); });
      for (const x of [x0 + 0.045, x1 - 0.045]) ib(lz - 0.02, [x, ym, zm], [0, 90, 0]); for (let j = 0, c = max(1, round(lz / 0.8)); j <= c; j++) ib(x1 - x0 - 0.1, [(x0 + x1) / 2, ym, lerp(z0 + 0.045, z1 - 0.045, j / c)], null);
      const low = r + (channel ? D : tt + (p.side === 'plate' ? 0.13 : 0.19)) - tt - h; if (low > 0.005) b.box(0.012, low + 0.02, channel ? long : w * 0.94, O({ at: [x0 + 0.016, top - h - low / 2 + 0.01, 0], bev: 0 })); // the first flight is welded to this plate
      const yb = top - h; if (p.legs && yb > 0.06) {
        const ls = 0.09, X = [x0 + 0.07, x1 - 0.07], Z = lz > 3 ? [z0 + 0.07, zm, z1 - 0.07] : [z0 + 0.07, z1 - 0.07];
        for (const x of X) for (const z of Z) { b.box(ls, yb, ls, { at: [x, yb / 2, z], mat: 'leg', bev: 0.008, tint: q.sym(0.4) }); b.box(0.2, 0.016, 0.2, { at: [x + (x === X[0] ? 0.03 : -0.03), 0.008, z + (z === Z[0] ? 0.03 : z === zm ? 0 : -0.03)], mat: 'leg', bev: 0.003, tint: -0.4 }); for (const i of [1, -1]) b.stud(0.011, [x + (x === X[0] ? 1 : -1) * 0.1, 0.016, z + i * 0.05 + (z === Z[0] ? 0.03 : z === zm ? 0 : -0.03)], 'y', { mat: 'bolt' }); }
        if (yb > 0.7) { const a = 0.12, c = yb - 0.06, tie = (u, v, k) => bar(b, u, v, 0.045, 0.012, { mat: 'leg', bev: 0.002, tint: k }); for (let i = 1; i < Z.length; i++) { tie([X[1] + 0.008, a, Z[i - 1]], [X[1] + 0.008, c, Z[i]], 0.3); tie([X[1] - 0.008, c, Z[i - 1]], [X[1] - 0.008, a, Z[i]], -0.3); } for (const z of [Z[0], Z[Z.length - 1]]) { tie([X[0], a, z + 0.008], [X[1], c, z + 0.008], 0.3); tie([X[0], c, z - 0.008], [X[1], a, z - 0.008], -0.3); } }
      }
    }
    if (p.rail !== 'none') steelRail(b, L, p, p.rail, { kick: true }); stand(b);
  }
});

/* ---------- catwalk ---------- */
/* Outline of a catwalk seen from above, clockwise from the back left corner: [x, z, tag of the edge that starts here].
 * Tags: w an outer edge that can stand against a wall, b another edge at the back, f one at the front, e0.. the ends.
 * A and B are half the length and width of the main walkway, Z is how far side arms reach. */
const OUTLINE = {
  straight: (A, B) => [[-A, -B, 'w'], [A, -B, 'e1'], [A, B, 'f'], [-A, B, 'e0']],
  corner: (A, B, Z) => [[-A, -B, 'w'], [A, -B, 'w'], [A, Z, 'e1'], [A - 2 * B, Z, 'f'], [A - 2 * B, B, 'f'], [-A, B, 'e0']],
  tee: (A, B, Z) => [[-A, -B, 'w'], [A, -B, 'e1'], [A, B, 'f'], [B, B, 'f'], [B, Z, 'e2'], [-B, Z, 'f'], [-B, B, 'f'], [-A, B, 'e0']],
  cross: (A, B, Z) => [[-A, -B, 'w'], [-B, -B, 'b'], [-B, -Z, 'e3'], [B, -Z, 'b'], [B, -B, 'w'], [A, -B, 'e1'], [A, B, 'f'], [B, B, 'f'], [B, Z, 'e2'], [-B, Z, 'f'], [-B, B, 'f'], [-A, B, 'e0']],
  u: (A, B, Z) => [[-A, -B, 'w'], [A, -B, 'w'], [A, Z, 'e1'], [A - 2 * B, Z, 'f'], [A - 2 * B, B, 'f'], [2 * B - A, B, 'f'], [2 * B - A, Z, 'e0'], [-A, Z, 'w']]
};
const spur = p => p.plan === 'tee' || p.plan === 'cross', climbs = p => p.access === 'stairs', bent = p => p.legs === 'columns' || p.legs === 'mast' || p.legs === 'wall' && spur(p), grounded = p => p.access !== 'none' || bent(p);

prop({
  id: 'catwalk', name: 'Catwalk platform', cat: 'Stairs', style: { wonk: 0.1, wear: 0.2, grad: 0.35, edge: 0.4 },
  params: [S('plan', 'Layout', { straight: 'Straight', corner: 'Corner', tee: 'T-junction', cross: 'Crossing', u: 'U-shape' }, 'straight'), R('l', 'Length', 1, 16, 0.1, 5, 'm'), R('w', 'Width', 0.6, 4, 0.05, 1.2, 'm'), when(R('arm', 'Side arm length', 0.4, 8, 0.1, 2, 'm'), turns), when(R('h', 'Deck height', 0.3, 8, 0.05, 2.4, 'm'), grounded),
    S('tread', 'Deck', { grate: 'Grating', plate: 'Tread plate', wood: 'Boards' }, 'grate'),
    S('rail', 'Railing', { pipe: 'Pipes', bars: 'Bars', cable: 'Cables', glass: 'Glass', none: 'None' }, 'pipe'), ...[S('sides', 'Railing sides', { both: 'Both', front: 'Front', back: 'Back' }, 'both'), R('rh', 'Railing height', 0.5, 1.3, 0.05, 1, 'm'), T('kick', 'Toe boards', true), T('closed', 'Railing across the ends', true)].map(x => when(x, p => p.rail !== 'none')),
    S('legs', 'Supports', { columns: 'Columns', mast: 'Center columns', wall: 'Wall brackets', hang: 'Hanging rods', none: 'None' }, 'columns'), when(R('gap', 'Support spacing', 1, 6, 0.1, 2.4, 'm'), p => p.legs !== 'none'), when(S('brace', 'Bracing', { cross: 'Crossed', knee: 'Corner braces', none: 'None' }, 'cross'), p => p.legs === 'columns' || p.legs === 'wall' && spur(p)), when(R('rod', 'Rod length', 1.2, 6, 0.1, 2.4, 'm'), p => p.legs === 'hang'),
    S('access', 'Way up', { stairs: 'Stairs', ladder: 'Ladder', none: 'None' }, 'stairs'), when(S('place', 'Way up at', { one: 'One end', two: 'Two ends', all: 'All ends' }, 'one'), p => p.access !== 'none'),
    ...[R('sw', 'Stairs width', 0.6, 4, 0.05, 1.2, 'm'), R('rise', 'Step height', 0.1, 0.3, 0.005, 0.2, 'm'), R('t', 'Step depth', 0.2, 0.45, 0.01, 0.26, 'm'), T('risers', 'Closed risers', false)].map(x => when(x, climbs)), when(T('cage', 'Safety cage', true), p => p.access === 'ladder' && p.h > 2.6), T('stripes', 'Warning stripes', true)],
  colors: { deck: ['Deck and steps', '#8b979d', 0.45, 0.7], mark: ['Deck pattern', '#b9c3c7', 0.4, 0.7], beam: ['Frame', '#3f5a66', 0.5, 0.5], leg: ['Supports', '#4d5a61', 0.55, 0.5], rail: ['Railing and ladder', '#d1a02f', 0.45, 0.3], stripe: ['Stripes and step edges', '#f0b62f', 0.6], dark: ['Stripe base', '#2a2d30', 0.7], glass: ['Glass', '#a9cbd2', 0.12, 0.1], wood: ['Boards', '#b98550', 0.9], woodDark: ['Grain', '#54331a', 0.95], bolt: ['Bolts', '#d5dadd', 0.35, 0.8] },
  looks: { legs: { wall: { params: { sides: 'front' } } } },
  make(b, p) {
    const { w, plan: form } = p, B = w / 2, A = max(p.l, form === 'u' ? 2 * w + 0.3 : form === 'corner' ? w + 0.3 : spur(p) ? w + 0.6 : 0) / 2, Z = B + p.arm, h = grounded(p) ? p.h : 3, e = 0.05, q = b.fork(1);
    const sw = w - p.sw < 0.4 ? w : p.sw, { flight, deck, tt } = metal(b, Object.assign({}, p, { side: 'channel' }), q, sw), fh = 0.16, yf = h - tt, yb = yf - fh; // the frame lies between yb and yf
    const arms = { straight: [], corner: [[A - B, 1]], tee: [[0, 1]], cross: [[0, 1], [0, -1]], u: [[B - A, 1], [A - B, 1]] }[form]; // middle in x, direction in z
    const steel = (o, k) => Object.assign({ mat: 'beam', bev: 0.004, tint: q.sym(k || 0.4) }, o);

    /* Edges with their direction d, inward normal n and middle m. An end has a way up, a railing, or is open. */
    const P = OUTLINE[form](A, B, Z), E = P.map((a, i) => {
      const c = P[(i + 1) % P.length], len = hypot(c[0] - a[0], c[1] - a[1]), d = [(c[0] - a[0]) / len, (c[1] - a[1]) / len], tag = a[2], end = tag[0] === 'e', way = end && p.access !== 'none' && +tag[1] < { one: 1, two: 2, all: 9 }[p.place];
      return { len, d, n: [-d[1], d[0]], m: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], tag, end, way, open: end && !way && !(p.closed && p.rail !== 'none') };
    });
    /* The outline moved inward by f(edge). */
    const ring = f => P.map((a, i) => { const u = E[(i + P.length - 1) % P.length], v = E[i]; return [0, 1].map(k => a[k] + u.n[k] * f(u) + v.n[k] * f(v)); });
    /* Space of an edge: x runs along it, z points inward, y = 0 is the ground. */
    const along = (g, fn) => b.group([g.m[0], 0, g.m[1]], [0, atan2(-g.d[1], g.d[0]) / RAD, 0], fn);
    /* Runs fn in the space of an arm, where x runs outward from the middle of the main walkway. */
    const out = (a, fn) => b.group([a[0], 0, 0], [0, -a[1] * 90, 0], fn);

    // Deck panels, with a joist under every joint
    const panels = (x0, x1) => { const c = max(1, round(x1 - x0)), s = (x1 - x0) / c; for (let i = 0; i < c; i++) { deck(x0 + s * i + (i ? 0.002 : 0), x0 + s * (i + 1) - (i < c - 1 ? 0.002 : 0), -B, B, h, true); if (i) b.box(0.05, 0.1, w - 0.13, steel({ at: [x0 + s * i, yf - 0.05, 0] })); } };
    panels(-A, A); for (const a of arms) out(a, () => { panels(B, Z); b.box(0.05, 0.12, w - 0.1, steel({ at: [B, yf - 0.06, 0] })); });

    // Frame of channels round the deck, their flanges pointing outwards
    const lip = 0.012, r0 = ring(() => 0.004), r1 = ring(() => 0.054), r2 = ring(() => 0.066);
    E.forEach((g, i) => {
      const j = (i + 1) % P.length, k = q.sym(0.4), slab = (u, v, y, tall, o) => b.extrude([u[i], u[j], v[j], v[i]], tall, Object.assign({ at: [0, y, 0], rot: [90, 0, 0], mat: 'beam', bev: 0, tint: k }, o));
      slab(r1, r2, (yf + yb) / 2, fh - lip * 2, { tint: k - 0.3 }); for (const y of [yf - lip / 2, yb + lip / 2]) slab(r0, r2, y, lip);
      if (!g.end && b.detail) along(g, () => { const c = max(1, round(g.len / 0.9)); for (let u = 0; u < c; u++) { const x = g.len * ((u + 0.5) / c - 0.5); b.box(0.008, fh - lip * 2, 0.046, { at: [x, (yf + yb) / 2, 0.031], mat: 'beam', bev: 0, tint: k }); for (const s of [-1, 1]) for (const v of [-1, 1]) b.stud(0.009, [x + s * 0.05, (yf + yb) / 2 + v * 0.035, 0.054], '-z', { mat: 'bolt' }); } });
    });

    // Railings and ways up
    const Rl = rails(e), V = ring(g => g.open ? 0.024 : e), N = max(2, round(h / p.rise)), r = h / N, L = (N - 1) * p.t, reach = B - e, lad = reach - 0.26 < 0.1 ? reach : 0.26;
    E.forEach((g, i) => {
      const a = V[i], c = V[(i + 1) % P.length], fenced = p.rail !== 'none', to = x => [0, 1].map(k => g.m[k] + g.n[k] * e + g.d[k] * x);
      if (!g.end) { if (fenced && (p.sides === 'both' || p.sides === 'front' === (g.tag === 'f'))) Rl.flat(a, c, h); return; }
      if (g.way) {
        const gate = climbs(p) ? sw / 2 - e : lad; if (fenced && reach - gate > 0.05) { Rl.flat(a, to(-gate), h); Rl.flat(to(gate), c, h); }
        if (climbs(p)) { const f = { n: N - 1, y0: 0, at: [g.m[0] - g.n[0] * L, 0, g.m[1] - g.n[1] * L], rot: atan2(-g.n[1], g.n[0]) / RAD, to: true, r, t: p.t, w: sw, L }; flight(f); if (fenced) for (const s of [1, -1]) Rl.climb(f, s * gate); }
        else along(g, () => ladder(lad));
      } else if (!g.open) Rl.flat(a, c, h);
      if (p.stripes && (g.open || g.way && !climbs(p))) along(g, () => { b.box(w - 0.01, 0.01, 0.1, { at: [0, h + 0.001, 0.055], mat: 'dark', bev: 0 }); b.group([0, h + 0.0075, 0.055], [-90, 0, 0], () => PS.stripes(b, w - 0.02, 0.092, max(3, round(w / 0.17)), { mat: 'stripe' })); });
    });
    if (p.rail !== 'none') steelRail(b, Rl, p, p.rail, { kick: p.kick });

    /* Ladder in front of an end. Its side rails run over the edge and come down on the deck, x apart from the middle. */
    function ladder(x) {
      const z = -0.17, top = h + (p.rail === 'none' ? 1 : p.rh), sd = b.seg(8, 5), rr = 0.021, O = { mat: 'rail' }, c = 0.09, m = [2, 4, 6][b.detail], arc = (z0, y0, a0) => Array.from({ length: m + 1 }, (_, i) => { const a = (a0 - 90 * i / m) * RAD; return [y0 + sin(a) * c, z0 + cos(a) * c]; });
      for (const s of [1, -1]) {
        b.sweep([[0, z], ...arc(z + c, top - rr - c, 180), ...arc(e - c, top - rr - c, 90), [h, e]].map(v => [s * x, v[0], v[1]]), rr, sd, O);
        b.box(0.1, 0.012, 0.1, { at: [s * x, 0.006, z], mat: 'rail', bev: 0.002, tint: -0.5 }); b.box(0.09, 0.01, 0.09, { at: [s * x, h + 0.006, e], mat: 'rail', bev: 0.002, tint: -0.5 }); b.stud(0.01, [s * (x + 0.034), 0.012, z - 0.03], 'y', { mat: 'bolt' });
        b.box(0.03, 0.05, 0.05 - z, { at: [s * x, yf - fh / 2, (z + 0.05) / 2], mat: 'rail', bev: 0.004, tint: -0.4 });
      }
      const k = max(1, round(h / 0.28)); for (let i = 1; i <= k; i++) b.cyl(0.014, x * 2, b.seg(6, 5), { at: [0, h * i / k, z], rot: [0, 0, 90], mat: 'rail', bev: 0, tint: q.sym(0.4) });
      if (!p.cage || h <= 2.6) return;
      const y0 = 2.2, y1 = top - 0.12, n = max(1, round((y1 - y0) / 0.75)), g = [6, 10, 14][b.detail], X = max(0.34, x + 0.05), at = a => [cos(a) * X, z - 0.04 - sin(a) * 0.62];
      for (let i = 0; i <= n; i++) { const y = lerp(y0, y1, i / n), H = Array.from({ length: g + 1 }, (_, j) => at(Math.PI * j / g)); b.sweep([[x, z], ...H, [-x, z]].map(v => [v[0], y, v[1]]), 0.012, 4, O); }
      for (let i = 0; i < 5; i++) { const v = at(Math.PI * (i + 0.5) / 5); b.cyl(0.01, y1 - y0 + 0.04, 4, { at: [v[0], (y0 + y1) / 2, v[1]], mat: 'rail', bev: 0 }); }
    }

    // Supports. Main walkway and arms get them at even distances, the arms from their outer end on.
    const spots = (x0, x1) => { const s = x1 - x0, c = max(1, ceil(s / p.gap - 0.15)); return s < 0.5 ? [(x0 + x1) / 2] : Array.from({ length: c + 1 }, (_, i) => lerp(x0, x1, i / c)); }, inset = 0.16;
    const rows = fn => { if (p.legs !== 'wall') { const X = spots(-A + inset, A - inset); X.forEach((x, i) => fn(x, i > 0, i < X.length - 1, (u, v) => [u, v])); } for (const a of arms) out(a, () => { const X = spots(B, Z - inset); (X.length > 1 ? X.slice(1) : [Z - inset]).forEach((x, i, l) => fn(x, true, i < l.length - 1, (u, v) => [a[0] - a[1] * v, a[1] * u])); }); };
    const foot = (x, z, s) => { b.box(s, 0.016, s, { at: [x, 0.008, z], mat: 'leg', bev: 0.003, tint: -0.4 }); for (const i of [1, -1]) for (const j of [1, -1]) b.stud(0.011, [x + i * (s / 2 - 0.026), 0.016, z + j * (s / 2 - 0.026)], 'y', { mat: 'bolt' }); };
    const leg = o => Object.assign({ mat: 'leg', bev: 0.008, tint: q.sym(0.4) }, o);
    if ((p.legs === 'columns' || p.legs === 'wall' && spur(p)) && yb > 0.12) rows((x, lo, hi) => {
      const cz = B - 0.06, top = yb - 0.08, arm = min(0.5, top * 0.35, w * 0.4), thin = k => ({ mat: 'leg', bev: 0.002, tint: k });
      b.box(0.1, 0.08, w - 0.02, leg({ at: [x, yb - 0.04, 0] })); for (const s of [1, -1]) { b.box(0.09, top, 0.09, leg({ at: [x, top / 2, s * cz] })); foot(x, s * cz, 0.2); }
      if (p.brace === 'none' || top < 0.6) return;
      for (const s of [1, -1]) for (const i of [1, -1]) if (i > 0 ? hi : lo) bar(b, [x, yb - arm, s * cz], [x + i * arm, yb + 0.01, s * cz], 0.05, 0.05, leg({ bev: 0.005 }));
      if (p.brace === 'knee') { for (const s of [1, -1]) bar(b, [x, top - arm, s * cz], [x, top + 0.01, s * (cz - arm)], 0.05, 0.05, leg({ bev: 0.005 })); return; }
      const m = max(1, round(top / clamp(w * 1.4, 1.3, 2.6))); for (let i = 0; i < m; i++) {
        const y0 = max(0.12, top * i / m + 0.04), y1 = top * (i + 1) / m - 0.05; bar(b, [x + 0.008, y0, -cz], [x + 0.008, y1, cz], 0.045, 0.012, thin(0.3)); bar(b, [x - 0.008, y1, -cz], [x - 0.008, y0, cz], 0.045, 0.012, thin(-0.3));
        if (i) b.box(0.05, 0.05, 2 * cz - 0.08, leg({ at: [x, top * i / m, 0], bev: 0.005 }));
      }
    });
    if (p.legs === 'mast' && yb > 0.12) rows(x => {
      const k = 0.16, deep = min(0.32, yb * 0.5), z = B - 0.075; b.box(k, yb - 0.02, k, leg({ at: [x, yb / 2 - 0.01, 0] })); foot(x, 0, 0.38);
      b.group([x, yb, 0], [0, 90, 0], () => b.extrude([[-k / 2, -deep], [k / 2, -deep], [z, -0.07], [z, 0], [-z, 0], [-z, -0.07]], 0.09, leg({ bev: 0.006 })));
      if (yb > 0.5) for (const a of [0, 90, 180, 270]) b.group([x, 0.014, 0], [0, a, 0], () => b.extrude([[k / 2 - 0.005, 0], [k / 2 + 0.085, 0], [k / 2 + 0.085, 0.03], [k / 2 - 0.005, 0.17]], 0.012, { mat: 'leg', bev: 0, tint: -0.3 }));
    });
    if (p.legs === 'wall') E.forEach((g, i) => {
      const tall = min(w * 0.8 + 0.15, 1.3, yb - 0.04); if (g.tag !== 'w' || tall < 0.25) return; const from = E[(i + P.length - 1) % P.length].tag === 'w' ? w + 0.12 : inset; // the corner belongs to the other wall
      along(g, () => { for (const x of spots(from - g.len / 2, g.len / 2 - inset)) {
        b.box(0.16, tall, 0.014, leg({ at: [x, yb - tall / 2, 0.007], bev: 0.003 })); b.box(0.06, 0.08, w - 0.03, leg({ at: [x, yb - 0.04, w / 2 + 0.005], bev: 0.006 })); bar(b, [x, yb - tall + 0.09, 0.03], [x, yb - 0.06, w * 0.82], 0.055, 0.05, leg({ bev: 0.005 }));
        for (const s of [1, -1]) for (const y of [0.05, tall / 2, tall - 0.05]) b.stud(0.012, [x + s * 0.056, yb - y, 0.014], 'z', { mat: 'bolt' });
      } });
    });
    if (p.legs === 'hang') {
      const rects = [[-A, A, -B, B]].concat(arms.map(a => [a[0] - B, a[0] + B, min(a[1] * B, a[1] * Z), max(a[1] * B, a[1] * Z)])), y1 = h + max(p.rod, p.rail === 'none' ? 0 : p.rh + 0.2), yl = yf - 0.05;
      rows((x, lo, hi, world) => { for (const s of [1, -1]) {
        const z = s * (B + 0.035), [u, v] = world(x, z); if (rects.some(c => u > c[0] - 0.02 && u < c[1] + 0.02 && v > c[2] - 0.02 && v < c[3] + 0.02)) continue;
        b.box(0.1, 0.014, 0.13, leg({ at: [x, yl, s * (B + 0.012)], bev: 0.003 })); b.box(0.012, 0.07, 0.1, leg({ at: [x + 0.03, yl - 0.04, s * (B - 0.002)], bev: 0 })); b.cyl(0.013, y1 - yl + 0.05, b.seg(8, 5), { at: [x, (y1 + yl - 0.05) / 2, z], mat: 'leg', bev: 0 });
        b.cyl(0.024, 0.02, 6, { at: [x, yl - 0.018, z], mat: 'bolt', bev: 0 }); b.cyl(0.026, 0.18, 6, leg({ at: [x, lerp(h, y1, 0.72), z], bev: 0.005 })); b.box(0.16, 0.014, 0.16, leg({ at: [x, y1 - 0.007, z], bev: 0.003 })); for (const i of [1, -1]) for (const j of [1, -1]) b.stud(0.011, [x + i * 0.055, y1 - 0.014, z + j * 0.055], '-y', { mat: 'bolt' });
      } });
    }

    // Nothing sticks out of an open end, so that copies line up. The pivot is the middle of the main walkway.
    for (const g of E) if (g.open) for (const x of b.parts) {
      let cut = false; for (const v of x.V) { const u = v[0] - g.m[0], c = v[2] - g.m[1], k = u * g.n[0] + c * g.n[1]; if (k < 0 && Math.abs(u * g.d[0] + c * g.d[1]) < B + 0.1) { v[0] -= k * g.n[0]; v[2] -= k * g.n[1]; cut = true; } }
      if (cut) x.F = x.F.filter(f => PS.len(PS.newell(x.V, f.v)) > 1e-9); // edges that were pressed flat
    }
    b.foot = [0, 0]; PS.drop(b);
  }
});

/* ---------- concrete ---------- */
/* Uneven round outline for broken-off patches. */
const blot = (q, rx, ry, n) => Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n, k = q.range(0.72, 1.05); return [cos(a) * rx * k, sin(a) * ry * k]; });

const stoneRail = (b, L, p, q) => {
  const H = p.rh, wall = p.rail === 'wall', deep = wall ? 0.14 : 0.13, ps = 0.2;
  for (const o of L.posts) { const y0 = o.foot - 0.02, y1 = o.line + H + 0.06; b.box(ps, y1 - y0, ps, { at: [o.x, (y0 + y1) / 2, o.z], mat: 'side', bev: 0.014, tint: q.sym(0.5) }); b.box(ps - 0.02, 0.05, ps - 0.02, { at: [o.x, y1 + 0.02, o.z], mat: 'cap', top: [0.6, 0.6], bev: 0.008 }); }
  for (const g of L.segs) inRun(b, g, () => {
    const O = { mat: 'side', bev: 0.012, tint: q.sym(0.5) }; slant(b, g, 0, g.len, H - 0.07, H, wall ? 0.19 : 0.17, { mat: 'cap', bev: 0.014, tint: q.sym(0.4) });
    if (wall) { slant(b, g, 0, g.len, g.slope ? -L.r - 0.03 : -0.02, H - 0.05, deep, O); if (b.detail && g.len > 0.6) for (const s of [1, -1]) { const lo = 0.12, hi = H - 0.16, x0 = ps / 2 + 0.08, x1 = g.len - x0, k = 0.012, line = (a, c, u, v) => b.decal([[a, g.line(a) + u], [c, g.line(c) + u], [c, g.line(c) + v], [a, g.line(a) + v]][s > 0 ? 'slice' : 'reverse'](), { at: [0, 0, s * (deep / 2 + 0.002)], mat: 'joint' }); if (x1 - x0 > 0.2 && hi - lo > 0.1) { line(x0, x1, lo, lo + k); line(x0, x1, hi - k, hi); line(x0, x0 + k, lo, hi); line(x1 - k, x1, lo, hi); } } return; }
    for (const d of g.spots(0.17)) {
      if (d < ps / 2 + 0.05 || d > g.len - ps / 2 - 0.05) continue; const y = g.foot(d), l = g.line(d) + H - 0.05 - y, k = min(0.055, L.t * 0.22), h = l - 0.04; if (q.next() < p.damage * 0.25) continue;
      b.box(k * 2, 0.04, k * 2, { at: [d, y + 0.019, 0], mat: 'side', bev: 0.005 }); b.lathe([[k * 0.9, 0], [k * 0.55, h * 0.1], [k, h * 0.32], [k * 0.45, h * 0.76], [k * 0.85, h * 0.86], [k * 0.85, h]], b.seg(9, 6), { at: [d, y + 0.038, 0], mat: 'side', caps: false, smooth: 50, tint: q.sym(0.6) });
    }
  });
};

prop({
  id: 'concretestairs', name: 'Concrete stairs', cat: 'Stairs', style: { wonk: 0.3, wear: 0.3, grad: 0.35, edge: 0.4, tint: 0.4 },
  params: [...LAYOUT('quarter', 2.4, 1.4), S('body', 'Body', { solid: 'Solid', slab: 'Slab', beam: 'Center beam' }, 'solid'), S('top', 'Step surface', { plain: 'Concrete', stone: 'Stone slabs' }, 'plain'), T('strips', 'Grip strips', true),
    ...RAIL({ wall: 'Solid wall', baluster: 'Balusters', pipe: 'Steel pipes', bars: 'Steel bars', none: 'None' }, 'pipe'), when(T('legs', 'Landing columns', true), p => turns(p) && p.body !== 'solid'), T('stains', 'Water stains', true), R('damage', 'Damage', 0, 1, 0.05, 0)],
  colors: { stone: ['Concrete', '#b3afa4', 0.95], slab: ['Stone slabs', '#9a938a', 0.8], side: ['Side walls', '#bfbbb0', 0.92], cap: ['Wall caps', '#cbc7bb', 0.9], strip: ['Grip strips', '#4a4d4f', 0.95], joint: ['Joints and cracks', '#6b6961', 1], stain: ['Water stains', '#979389', 1], rail: ['Steel railing', '#4d5a61', 0.45, 0.6], bolt: ['Bolts', '#c9ced1', 0.35, 0.8], inner: ['Broken concrete', '#857f74', 1], rebar: ['Steel bars', '#8a4f36', 0.7, 0.4] },
  make(b, p) {
    const thick = p.rail === 'wall' || p.rail === 'baluster', L = plan(p, thick ? 0.105 : 0.075), { r, t, w, land } = L, q = b.fork(1), d = b.detail, stone = p.top === 'stone', spine = p.body === 'beam', solid = p.body === 'solid';
    const st = stone ? min(0.032, r * 0.25) : 0, tt = spine ? min(0.075, r * 0.45) + st : st, waist = spine ? 0.3 + st : 0.2 + st, bw = spine ? clamp(w * 0.32, 0.2, 0.8) : w, c = d ? b.bev(0.014) : 0, faces = [];
    /* Stone slabs over a rectangle, their tops at y. */
    const slabs = (x0, x1, z0, z1, y, size) => { const m = max(1, round((z1 - z0) / size)), k = size > 0.6 ? 1 : max(1, round((x1 - x0) / size)); for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) b.box((x1 - x0) / k - 0.004, st, (z1 - z0) / m - 0.004, { at: [lerp(x0, x1, (i + 0.5) / k), y - st / 2, lerp(z0, z1, (j + 0.5) / m)], mat: 'slab', bev: 0.005, tint: q.sym(1) }); };
    const quad = (wide, tall, at, rot, mat) => PS.quad(b, wide, tall, { at, rot, mat }), UP = [-90, -90, 0], FRONT = [0, -90, 0], xf = stone ? 0.016 : 0; // xf: how far slabs stick out

    for (const f of L.flights) on(b, f, () => {
      const P = stepped(f, tt, 0, solid ? Infinity : waist); b.extrude(c && !tt ? PS.chamfer(P, c, true).map(v => [v[0], v[1]]) : P.map(v => [v[0], v[1]]), bw, { mat: 'stone', bev: d ? 0.012 : 0, smooth: 25, tint: q.sym(0.4) });
      if (f.to && !solid) { const x = f.L, y = f.n * r; b.extrude([[x - t * 0.5, y - r * 0.5 - waist + 0.01], [x + t, y + r - waist + 0.01], [x + t, y + r - tt - 0.04], [x, y + r - tt - 0.04], [x, y - tt - 0.02], [x - t * 0.5, y - tt - 0.02]], bw - 0.03, { mat: 'stone', bev: 0, smooth: 25 }); } // runs on into the landing
      const bad = [];
      for (let k = 1; k <= f.n + (f.to ? 1 : 0); k++) {
        const x = (k - 1) * t, y = k * r, last = k > f.n, X = last ? x + t : k < f.n || f.to ? x + t + (spine ? 0.02 : 0) : f.L;
        if (spine && !last) b.box(X - x, tt - st, w, { at: [(X + x) / 2, y - st - (tt - st) / 2, 0], mat: 'stone', bev: 0.012, tint: q.sym(0.8) });
        if (stone && !last) slabs(x - xf, X, -w / 2, w / 2, y, 0.7);
        const zi = w / 2 - (p.rail === 'none' ? 0.08 : thick ? 0.24 : 0.16), hit = q.next() < p.damage * 0.55, zq = q.sym(max(0, zi - 0.15)), rx = q.range(0.08, 0.2);
        if (p.strips && !(hit && !stone)) for (const u of [0.035, 0.075]) quad(zi * 2, 0.02, [x + u, y + 0.0025, 0], UP, 'strip');
        const rh = spine ? tt - st : r - st;
        if (p.stains && d && !spine) for (let i = 0, m = round(w * 0.8 + q.next()); i < m; i++) { const a = q.range(0.015, 0.05), l = rh * q.range(0.3, 0.8); b.decal([[-a, 0], [-a * 0.7, -l * 0.5], [0, -l], [a * 0.6, -l * 0.4], [a, 0]], { at: [x - 0.0025, y - st - c - 0.002, q.sym(w / 2 - 0.1)], rot: FRONT, mat: 'stain' }); }
        if (hit && !stone && !last) { // a piece of the front edge has broken off
          const n = [5, 7, 10][d], h = min(rh * 0.6, 0.11), g = min(t * 0.4, 0.12), arc = (lx, ly) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [cos(a) * lx, i % n ? sin(a) * ly * q.range(0.75, 1.1) : 0]; });
          b.decal(arc(rx, g), { at: [x + c, y + 0.004, zq], rot: [-90, -90, 0], mat: 'inner' }); b.decal(arc(rx, h).map(v => [-v[0], -v[1]]), { at: [x - 0.004, y - c, zq], rot: FRONT, mat: 'inner' });
          if (c) b.group([x + c / 2 - 0.003, y - c / 2 + 0.003, zq], FRONT, () => quad(rx * 2, c * 1.5, [0, 0, 0], [-45, 0, 0], 'inner'));
          b.box(rx * 1.3, 0.012, 0.012, { at: [x + 0.012, y - 0.004, zq], rot: [0, 90, 0], mat: 'rebar', bev: 0 }); bad.push([k, zq]);
        }
        if (d && !last && q.next() < b.wear * 0.5 + p.damage * 0.4) { const l = t * q.range(0.5, 0.85), g = 0.005; b.crack([[0, l / 2], [-g * 2, l * 0.12], [g * 1.5, -l * 0.1], [0, -l / 2], [g * 3.4, -l * 0.08], [0, l * 0.13]], { at: [x + t * 0.5, y + 0.004, q.sym(max(0.05, zi - 0.08))], rot: [-90, 90 + q.sym(35), 0], mat: 'joint' }); }
      }
      for (const [k, z] of bad) for (let i = 0; i < 1 + d; i++) { const s = q.range(0.018, 0.045), kk = max(0, k - 1), x = kk ? (kk - 0.5) * t + q.sym(t * 0.3) : -q.range(0.03, 0.2); if (f.hang && !kk) continue; b.box(s * 1.4, s, s * 1.1, { at: [x, kk * r + s * 0.35, clamp(z + q.sym(0.2), -w / 2 + 0.05, w / 2 - 0.05)], rot: [q.sym(20), q.range(0, 360), q.sym(20)], mat: 'inner', bev: s * 0.15, tint: q.sym(1) }); }
      if (!spine) for (const s of [1, -1]) faces.push({ f, s });
    });

    if (land) {
      const { x0, x1, z0, z1, y } = land, zm = (z0 + z1) / 2, lz = z1 - z0, h = solid ? y - st : 0.2, yt = y - st, yb = yt - h, box = (lx, ly, dz, x, yy, z) => b.box(lx, ly, dz, { at: [x, yy, z], mat: 'stone', bev: 0.014, tint: q.sym(0.4) });
      box(x1 - x0, h, lz, (x0 + x1) / 2, yt - h / 2, zm); if (stone) slabs(x0 - xf, x1, z0, z1, y, 0.5);
      if (!solid && p.legs && yb > 0.1) { const k = min(0.24, (x1 - x0) * 0.25), foot = min(0.12, yb * 0.3), e = k / 2 + 0.04; for (const x of [x0 + e, x1 - e]) for (const z of lz > 3.4 ? [z0 + e, zm, z1 - e] : [z0 + e, z1 - e]) { box(k, yb + 0.01, k, x, yb / 2, z); b.box(k + 0.06, foot, k + 0.06, { at: [x, foot / 2, z], mat: 'stone', bev: 0.014, tint: -0.5 }); } }
      if (solid) for (const [at, rot, fw] of [[[x1, 0, zm], 90, lz], [[(x0 + x1) / 2, 0, L.s > 0 ? z1 : z0], L.s > 0 ? 0 : 180, x1 - x0]]) b.group(at, [0, rot, 0], () => marks(fw, () => yt, () => 0));
    }
    /* Stains and cracks on an upright face that reaches from lo(x) to hi(x), x = 0 being its middle. */
    function marks(fw, hi, lo) {
      if (p.stains) for (let i = 0, m = round(fw * [0.8, 1.5, 2.2][d]); i < m; i++) { const x = q.sym(fw / 2 - 0.08), H = hi(x), l = (H - lo(x)) * q.range(0.15, 0.6), a = min(0.08, l * 0.2) * q.range(0.5, 1); if (l > 0.05) b.decal([[-a, 0], [-a * 0.75, -l * 0.45], [-a * 0.1, -l], [a * 0.25, -l * 0.8], [a * 0.6, -l * 0.4], [a, 0]], { at: [x, H - 0.02, 0.0025], mat: 'stain' }); }
      if (d) for (let i = 0, m = round(fw * (b.wear + p.damage) * 0.8); i < m; i++) { const x = q.sym(max(0, fw / 2 - 0.3)), H = hi(x), u = lo(x), l = min(0.7, (H - u) * 0.6), g = 0.008; if (l > 0.12) b.crack([[0, l / 2], [-g * 2, l * 0.12], [g * 1.5, -l * 0.1], [0, -l / 2], [g * 3.4, -l * 0.08], [0, l * 0.13]], { at: [x, (H + u) / 2, 0.005], rot: [0, 0, q.sym(18)], mat: 'joint' }); }
    }
    for (const { f, s } of faces) on(b, f, () => b.group([f.L / 2, 0, s * w / 2], [0, s > 0 ? 0 : 180, 0], () => {
      const step = x => { const u = f.L / 2 + s * x; return min(...[-0.08, 0, 0.08].map(o => clamp(floor((u + o) / t) + 1, 1, f.n))) * r - st; }; marks(f.L, step, x => solid ? -f.y0 : max(f.hang ? -9 : 0, (f.L / 2 + s * x) * r / t - waist + 0.05));
    }));
    if (thick) stoneRail(b, L, p, q); else if (p.rail !== 'none') steelRail(b, L, p, p.rail, {});
    stand(b);
  }
});
})();
