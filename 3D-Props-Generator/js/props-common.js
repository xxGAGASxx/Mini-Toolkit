/* Shared helpers for the prop generators, and the registry they add themselves to.
 *
 * A prop definition:
 *   id, name, cat (one of PS.cats)
 *   params  list built with R (range), T (toggle), S (select)
 *   colors  slot: [label, '#hex', roughness, metalness, glow]
 *   style   optional overrides of the default style sliders
 *   looks   optional { paramId: { value: { colors: { slot: '#hex' }, params: { id: number } } } }: defaults that
 *           change with the value of a select, such as the species of a tree
 *   shows   optional (slot, p) => boolean: hides the colors that the type picked in a select with looks does not use
 *   rev     optional number; raise it when a prop is redesigned, so that settings saved for the old one are dropped
 *   make(b, p)  adds parts to the Builder b using parameter values p
 */
(function () {
'use strict';
const PS = globalThis.PS;
PS.props = [];
PS.cats = ['Industrial', 'Tools', 'Electronics', 'Furniture', 'Food', 'Nature', 'Grounds', 'Walls', 'Doors', 'Stairs', 'Buildings', 'Bridges', 'Locations', 'Vehicles'];
PS.R = (id, label, min, max, step, def, unit) => ({ id, label, type: 'range', min, max, step, def, unit: unit == null ? '' : unit });
PS.T = (id, label, def) => ({ id, label, type: 'bool', def });
PS.S = (id, label, opts, def) => ({ id, label, type: 'select', opts, def });
/* Layout parameters for walls and fences. `when` hides a control that has no effect. */
const ARC = Object.assign(PS.R('arc', 'Arc angle', -360, 360, 5, 90, '°'), { when: p => p.plan === 'arc' });
PS.PLAN = [PS.S('plan', 'Layout', { straight: 'Straight', corner: 'Corner', arc: 'Arc' }, 'straight'), ARC];
PS.PLAN_ARC = [PS.S('plan', 'Layout', { straight: 'Straight', arc: 'Arc' }, 'straight'), ARC];
/* Builds a wall in the chosen layout. arm(k) builds a piece of length l centered on x, front facing +z.
 * k is 0 for a piece with two free ends. In a corner, k is 1 for the arm whose high-x end touches the joint
 * and 2 for the arm whose low-x end does. A closed ring is one k = 2 arm that meets itself.
 * g is half the joint's width. Arms of a corner face outward. */
PS.run = (b, p, l, g, arm, joint) => {
  if (p.plan === 'arc' && p.arc) {
    const from = b.parts.length, closed = Math.abs(p.arc) >= 360; arm(closed ? 2 : 0);
    if (curve(b, from, l, p.arc) && closed) { b.parts.length = from; arm(0); curve(b, from, l, p.arc); } // held short of a ring: both ends are free
    return;
  }
  if (p.plan !== 'corner' || !joint) { arm(0); return; }
  b.group([l / 2, 0, l / 2], null, () => { joint(); b.group([-g - l / 2, 0, 0], null, () => arm(1)); b.group([0, 0, -g - l / 2], [0, 90, 0], () => arm(2)); });
};
/* Rolls the parts from index `from` on round a vertical axis. l is the arc length, deg its angle; positive puts the front
 * on the outside. The curve is made of flat facets, and every part is cut where facets meet, so painted marks stay on
 * their surface. Returns true when the angle had to be held back because the wall is too thick for so tight a curve. */
const curve = (b, from, l, deg) => {
  const parts = b.parts.slice(from), s = Math.sign(deg); if (b.cull) PS.cullHidden(parts); // while the parts are still convex
  let inner = 0.01; for (const x of parts) for (const v of x.V) inner = Math.max(inner, -v[2] * s);
  const most = 0.85 * l / inner / PS.RAD, held = Math.abs(deg) > most; if (held) { deg = most * s; b.arcLimit = most; }
  const n = Math.max(2, Math.ceil(Math.abs(deg) / [24, 15, 9][b.detail])), step = l / n, turn = deg * PS.RAD / n, R = l / (deg * PS.RAD), lo = [1e9, 1e9], hi = [-1e9, -1e9];
  for (const x of parts) {
    for (let i = -1; i <= n + 1; i++) PS.slice(x, 0, -l / 2 + i * step);
    x.convex = false;
    for (const v of x.V) {
      const t = (v[0] + l / 2) / step, i = Math.floor(t), f = t - i, a = (i - n / 2) * turn, c = a + turn, r = R + v[2];
      v[0] = r * PS.lerp(Math.sin(a), Math.sin(c), f); v[2] = r * PS.lerp(Math.cos(a), Math.cos(c), f) - R;
      lo[0] = Math.min(lo[0], v[0]); hi[0] = Math.max(hi[0], v[0]); lo[1] = Math.min(lo[1], v[2]); hi[1] = Math.max(hi[1], v[2]);
    }
  }
  for (const x of parts) for (const v of x.V) { v[0] -= (lo[0] + hi[0]) / 2; v[2] -= (lo[1] + hi[1]) / 2; } b.arcMid = [-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2]; // where the middle of the path has gone
  return held;
};
/* Ball or part of one. o.from is the start angle in degrees (-90 is the bottom), o.ry squashes the height. */
PS.ball = (b, r, o) => {
  o = o || {}; const n = o.rings || [5, 8, 12][b.detail], a0 = (o.from == null ? -90 : o.from) * PS.RAD, a1 = (o.to == null ? 90 : o.to) * PS.RAD, P = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a) * r; P.push([c < r * 1e-3 ? 0 : c, Math.sin(a) * r * (o.ry || 1)]); }
  return b.lathe(P, b.seg(o.seg || 14, 7), Object.assign({ caps: false, smooth: 80 }, o));
};
/* Flat rectangle facing +z. */
PS.quad = (b, w, h, o) => b.decal([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], o);
/* Grid surface with thickness: at(u, v, side) returns a point for u, v in 0..1; side is 1 for the front and -1 for the back. */
PS.sheet = (b, nu, nv, at, o) => {
  const V = [], F = [], id = (s, i, j) => s * (nu + 1) * (nv + 1) + i * (nv + 1) + j, slot = o.slot || (() => undefined);
  for (const s of [1, -1]) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) V.push(at(i / nu, j / nv, s));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { F.push({ v: [id(0, i, j), id(0, i + 1, j), id(0, i + 1, j + 1), id(0, i, j + 1)], s: slot(i, j, 1) }, { v: [id(1, i, j + 1), id(1, i + 1, j + 1), id(1, i + 1, j), id(1, i, j)], s: slot(i, j, -1) }); }
  for (let i = 0; i < nu; i++) F.push({ v: [id(1, i, 0), id(1, i + 1, 0), id(0, i + 1, 0), id(0, i, 0)], s: slot(i, 0, 0) }, { v: [id(0, i, nv), id(0, i + 1, nv), id(1, i + 1, nv), id(1, i, nv)], s: slot(i, nv - 1, 0) });
  for (let j = 0; j < nv; j++) F.push({ v: [id(0, nu, j), id(1, nu, j), id(1, nu, j + 1), id(0, nu, j + 1)], s: slot(nu - 1, j, 0) }, { v: [id(1, 0, j), id(0, 0, j), id(0, 0, j + 1), id(1, 0, j + 1)], s: slot(0, j, 0) });
  return b.push(V, F, Object.assign({ smooth: 50 }, o));
};
/* Solid or surface through a stack of closed rings, each a list of [x, y, z] running the same way as a lathe (+z towards +x).
 * o.slot(i) picks the color of the band above ring i, o.edge lists bands that count as edges. */
PS.loft = (b, rings, o) => {
  const n = rings[0].length, V = rings.flat(), F = [], m = rings.length;
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; F.push({ v: [i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j], s: o.slot ? o.slot(i) : undefined, e: o.edge && o.edge.includes(i) ? 1 : 0 }); }
  if (o.caps !== 'top') F.push({ v: Array.from({ length: n }, (_, j) => n - 1 - j), s: o.slot ? o.slot(0) : undefined });
  F.push({ v: Array.from({ length: n }, (_, j) => (m - 1) * n + j), s: o.slot ? o.slot(m - 2) : undefined });
  return b.push(V, F, Object.assign({ smooth: 50 }, o));
};
/* Upright or lying pose for hand-held things built along +y with their front on +z. */
PS.POSE = PS.S('pose', 'Pose', { up: 'Upright', lie: 'Lying' }, 'up');
PS.pose = (b, p, fn) => { if (p.pose === 'lie') b.group([0, 0, 0], [-90, 0, 0], fn); else fn(); PS.drop(b); };
PS.STYLE = { detail: 1, soft: 1, wonk: 0.5, wear: 0.35, axis: 'y', taper: 0, bulge: 0, twist: 0, bend: 0, bendDir: 90, bendPivot: 'center', bendPivotY: 'left', grad: 0.45, tint: 0.5, edge: 0.3, cull: true, chips: true, cracks: true };
PS.prop = def => { PS.props.push(def); };
/* Default colors and parameters of a prop, given the parameter values that decide its looks. */
PS.defaults = (d, params) => {
  const o = { params: Object.fromEntries(d.params.map(p => [p.id, p.def])), colors: Object.fromEntries(Object.entries(d.colors).map(([k, v]) => [k, v[1]])) };
  for (const id in d.looks || {}) { const v = params ? params[id] : o.params[id], l = d.looks[id][v] || {}; Object.assign(o.colors, l.colors); Object.assign(o.params, l.params); o.params[id] = v; }
  return o;
};

/* Smooth value noise in 3D, -1..1 */
const h3 = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 2147483648 - 1; };
PS.noise = (x, y, z, s) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), L = PS.lerp;
  const c = (i, j, k) => h3(X + i, Y + j, Z + k, s);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
};
/* Moves the whole model so that it stands on the ground. */
PS.drop = b => {
  let lo = 1e9; for (const p of b.parts) if (p.node === 0) for (const v of p.V) lo = Math.min(lo, v[1]);
  for (const p of b.parts) if (p.node === 0) for (const v of p.V) v[1] -= lo;
  for (const n of b.nodes) if (n.at && !n.up) n.at = [n.at[0], n.at[1] - lo, n.at[2]];
};
/* Clips a 2D polygon to a rectangle centerd on the origin. */
PS.clipRect = (poly, w, h) => {
  for (const [a, s, d] of [[0, 1, w / 2], [0, -1, w / 2], [1, 1, h / 2], [1, -1, h / 2]]) {
    const out = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], x = p[a] * s - d, y = q[a] * s - d;
      if (x <= 0) out.push(p);
      if (x * y < 0) { const t = x / (x - y); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    });
    poly = out; if (poly.length < 3) return null;
  }
  return poly;
};
/* Slanted warning stripes on a w x h board, front face +z. */
PS.stripes = (b, w, h, n, o) => {
  const s = w / (n * 2 + 1) * 1.12;
  for (let x = -w / 2 - h, i = 0; x < w / 2 + h; x += s * 2, i++) {
    const p = PS.clipRect([[x, -h / 2], [x + s, -h / 2], [x + s + h, h / 2], [x + h, h / 2]], w, h);
    if (p) b.decal(p, o);
  }
};
PS.rrect = (w, h, r, n) => { // rounded rectangle outline
  const o = []; n = n || 3; r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
  for (const [sx, sy, a] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]])
    for (let i = 0; i <= n; i++) { const t = (a + 90 * i / n) * PS.RAD; o.push([sx * (w / 2 - r) + Math.cos(t) * r, sy * (h / 2 - r) + Math.sin(t) * r]); }
  return o;
};
PS.circle = (r, n, off) => Array.from({ length: n }, (_, i) => { const t = PS.TAU * (i + (off || 0)) / n; return [Math.cos(t) * r, Math.sin(t) * r]; });
/* The part of a disc between y0 and y1, for round lids made of planks. */
PS.discStrip = (r, y0, y1, n) => {
  const x = y => Math.sqrt(Math.max(0, r * r - y * y)), o = [];
  for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; o.push([x(y), y]); }
  for (let i = n; i >= 0; i--) { const y = y0 + (y1 - y0) * i / n; o.push([-x(y), y]); }
  return o.filter((p, i) => { const q = o[(i + 1) % o.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
};
/* Painted symbols, about 1 unit tall. */
PS.marks = {
  arrow: [[[0, 0.5], [-0.36, 0.08], [-0.14, 0.08], [-0.14, -0.34], [0.14, -0.34], [0.14, 0.08], [0.36, 0.08]], [[-0.36, -0.52], [0.36, -0.52], [0.36, -0.42], [-0.36, -0.42]]],
  star: [Array.from({ length: 10 }, (_, i) => { const t = PS.TAU * i / 10 + Math.PI / 2, r = i % 2 ? 0.22 : 0.54; return [Math.cos(t) * r, Math.sin(t) * r]; })],
  cross: [[[-0.16, -0.5], [0.16, -0.5], [0.16, -0.16], [0.5, -0.16], [0.5, 0.16], [0.16, 0.16], [0.16, 0.5], [-0.16, 0.5], [-0.16, 0.16], [-0.5, 0.16], [-0.5, -0.16], [-0.16, -0.16]]],
  bolt: [[[0.12, 0.52], [-0.3, -0.06], [-0.04, -0.06], [-0.14, -0.52], [0.3, 0.1], [0.04, 0.1]]],
  flame: [[[0.02, 0.55], [-0.06, 0.26], [-0.22, 0.08], [-0.34, -0.16], [-0.26, -0.4], [0, -0.52], [0.26, -0.4], [0.34, -0.14], [0.26, 0.12], [0.17, 0.02], [0.13, 0.32]]],
  warning: [[[-0.1, 0.45], [-0.06, -0.12], [0.06, -0.12], [0.1, 0.45]], [[-0.09, -0.42], [0.09, -0.42], [0.09, -0.24], [-0.09, -0.24]]]
};
PS.mark = (b, name, size, o) => {
  if (!PS.marks[name]) return;
  for (const p of PS.marks[name]) b.decal(p.map(q => [q[0] * size, q[1] * size]), o);
};
})();
