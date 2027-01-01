/* Propsmith geometry kernel.
 *
 * A model is a list of parts. A part is a small polygon mesh:
 *   V       [[x,y,z], ...]        welded positions
 *   F       [{v:[index...], s:slot, e:isEdge, h:isHidden}]
 *   convex  true when the part can hide other faces inside it
 *   smooth  crease angle in degrees, used for face-weighted normals
 *   k       optional brightness per vertex, a number or [r,g,b], multiplied onto the part color
 *   nrm     optional normal per vertex, used instead of the computed ones (foliage)
 * Units are meters, Y is up, +Z is the front.
 *
 * Nothing here touches the DOM, so it also runs in Node.
 */
(function (root) {
'use strict';
const PS = root.PS = root.PS || {};
const { sin, cos, abs, min, max, sqrt, PI, floor, round, hypot, acos } = Math;
const TAU = PI * 2, RAD = PI / 180;

/* ---------- small maths ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => hypot(a[0], a[1], a[2]);
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

/* 3x4 affine matrix: rows [m0 m1 m2 tx] [m3 m4 m5 ty] [m6 m7 m8 tz] */
const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
function matMul(a, b) {
  const r = new Array(12);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++)
    r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0);
  return r;
}
const apply = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
  m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
  m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
/* Rotation order: X first, then Y, then Z (R = Rz * Ry * Rx). Degrees. */
function xform(at, rot, scale) {
  const [x, y, z] = at || [0, 0, 0], r = rot || [0, 0, 0];
  const s = scale == null ? [1, 1, 1] : typeof scale === 'number' ? [scale, scale, scale] : scale;
  const cx = cos(r[0] * RAD), sx = sin(r[0] * RAD), cy = cos(r[1] * RAD), sy = sin(r[1] * RAD), cz = cos(r[2] * RAD), sz = sin(r[2] * RAD);
  return [
    cz * cy * s[0], (cz * sy * sx - sz * cx) * s[1], (cz * sy * cx + sz * sx) * s[2], x,
    sz * cy * s[0], (sz * sy * sx + cz * cx) * s[1], (sz * sy * cx - cz * sx) * s[2], y,
    -sy * s[0], cy * sx * s[1], cy * cx * s[2], z];
}

/* ---------- random numbers ---------- */
class Rng {
  constructor(seed) { this.a = (seed * 2654435761) >>> 0 || 1; for (let i = 0; i < 4; i++) this.next(); }
  next() { // mulberry32
    let t = this.a += 0x6D2B79F5; this.a |= 0;
    t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  sym(a) { return (this.next() * 2 - 1) * a; }
  int(a, b) { return floor(this.range(a, b + 1)); }
  chance(p) { return this.next() < p; }
  pick(l) { return l[floor(this.next() * l.length)]; }
}

/* ---------- polygons ---------- */
function newell(V, f) { // unnormalised normal, length = 2 * area
  let x = 0, y = 0, z = 0;
  for (let i = 0, n = f.length; i < n; i++) {
    const a = V[f[i]], b = V[f[(i + 1) % n]];
    x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return [x, y, z];
}
/* Splits a polygon into triangles. Convex ones get a strip-like fan, concave ones ear clipping. */
function triangulate(V, f) {
  const n = f.length;
  if (n === 3) return [f];
  const N = norm(newell(V, f));
  const ax = abs(N[0]) > abs(N[1]) && abs(N[0]) > abs(N[2]) ? 0 : abs(N[1]) > abs(N[2]) ? 1 : 2;
  const u = (ax + 1) % 3, v = (ax + 2) % 3, sg = N[ax] > 0 ? 1 : -1;
  const P = f.map(i => [V[i][u], V[i][v]]);
  const ar = (a, b, c) => sg * ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  let convex = true;
  for (let i = 0; i < n && convex; i++) if (ar(P[i], P[(i + 1) % n], P[(i + 2) % n]) < -1e-10) convex = false;
  const out = [];
  if (convex) {
    if (n === 4) {
      const d1 = len(sub(V[f[0]], V[f[2]])), d2 = len(sub(V[f[1]], V[f[3]]));
      return d1 <= d2 + 1e-9 ? [[f[0], f[1], f[2]], [f[0], f[2], f[3]]] : [[f[0], f[1], f[3]], [f[1], f[2], f[3]]];
    }
    let lo = 0, hi = n - 1, side = 0; // zig-zag gives fatter triangles than a fan
    while (hi - lo > 1) {
      if (side) { out.push([f[lo], f[hi - 1], f[hi]]); hi--; } else { out.push([f[lo], f[lo + 1], f[hi]]); lo++; }
      side ^= 1;
    }
    return out;
  }
  const idx = f.map((_, i) => i);
  let guard = 0;
  while (idx.length > 3 && guard++ < 2000) {
    let best = -1, bestQ = -Infinity;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
      const A = ar(P[a], P[b], P[c]);
      if (A <= 1e-12) continue;
      let ok = true;
      for (const k of idx) if (k !== a && k !== b && k !== c &&
        ar(P[a], P[b], P[k]) >= -1e-12 && ar(P[b], P[c], P[k]) >= -1e-12 && ar(P[c], P[a], P[k]) >= -1e-12) { ok = false; break; }
      if (!ok) continue;
      const l = max(hypot(P[a][0] - P[c][0], P[a][1] - P[c][1]), hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]), hypot(P[b][0] - P[c][0], P[b][1] - P[c][1]));
      const q = A / (l * l);
      if (q > bestQ) { bestQ = q; best = i; }
    }
    if (best < 0) best = 0;
    out.push([f[idx[(best + idx.length - 1) % idx.length]], f[idx[best]], f[idx[(best + 1) % idx.length]]]);
    idx.splice(best, 1);
  }
  out.push(idx.map(i => f[i]));
  return out;
}
/* Offsets a closed 2D outline (counter-clockwise) inward by d, with mitred corners. */
function inset(o, d) {
  const n = o.length;
  return o.map((p, i) => {
    const a = o[(i + n - 1) % n], b = o[(i + 1) % n];
    let e1 = [p[0] - a[0], p[1] - a[1]], e2 = [b[0] - p[0], b[1] - p[1]];
    const l1 = hypot(...e1) || 1, l2 = hypot(...e2) || 1;
    const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2];
    let m = [n1[0] + n2[0], n1[1] + n2[1]];
    const k = m[0] * n1[0] + m[1] * n1[1];
    const s = d / max(k, 0.35);
    return [p[0] + m[0] * s, p[1] + m[1] * s];
  });
}
/* Cuts the corners of a lathe profile. A point may carry its own amount as a third value. */
function chamfer(profile, b, closed) {
  const n = profile.length, out = [];
  profile.forEach((p, i) => {
    const c = p[2] == null ? b : p[2] * b;
    if (!c || (!closed && (i === 0 || i === n - 1))) { out.push([p[0], p[1], 0]); return; }
    const a = profile[(i + n - 1) % n], q = profile[(i + 1) % n];
    const la = hypot(a[0] - p[0], a[1] - p[1]), lq = hypot(q[0] - p[0], q[1] - p[1]);
    const ca = min(c, la * 0.45), cq = min(c, lq * 0.45);
    out.push([p[0] + (a[0] - p[0]) * ca / la, p[1] + (a[1] - p[1]) * ca / la, 1]);
    out.push([p[0] + (q[0] - p[0]) * cq / lq, p[1] + (q[1] - p[1]) * cq / lq, 0]);
  });
  return out; // third value now marks the segment that starts here as an edge
}

/* ---------- builder ---------- */
class Builder {
  constructor(o) {
    this.seed = o.seed; this.detail = o.detail; this.soft = o.soft; this.wonk = o.wonk; this.wear = o.wear; this.cull = o.cull; this.chips = o.chips !== false; this.canChip = false; this.cracks = o.cracks !== false; this.canCrack = false; this.arcLimit = 0;
    this.rng = new Rng(o.seed); this.parts = []; this.nodes = [{ name: 'Body' }];
    this.m = IDENT; this.node = 0; this.count = 0; this.foot = null; // [x, z] of the base pivot, when it is not the middle of the prop
  }
  /* Segment count for round things: base value at medium detail. */
  seg(n, lo) { return max(lo || 5, round(n * [0.55, 1, 1.7][this.detail])); }
  bev(x) { return x * this.soft; }
  fork(k) { return new Rng(this.seed * 7919 + (k == null ? ++this.count : 100000 + k) * 104729); }

  group(at, rot, fn, scale) {
    const old = this.m; this.m = matMul(old, xform(at, rot, scale)); fn(); this.m = old;
  }
  /* A moving part: built closed in its own space, then rotated about its pivot. With child set, it hangs on the moving part
   * that is being built, as a wheel does on a door, and `at` and `rot` are relative to that part. */
  moving(name, at, rot, fn, child) {
    const old = this.m, on = this.node;
    this.nodes.push({ name, at, rot, up: child ? on : 0 }); this.node = this.nodes.length - 1; this.m = IDENT;
    fn(); this.m = old; this.node = on;
  }
  push(V, F, o) {
    const m = matMul(this.m, xform(o.at, o.rot, o.scale));
    const flip = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]) < 0;
    const part = {
      V: V.map(p => apply(m, p)), convex: !!o.convex, smooth: o.smooth == null ? 62 : o.smooth,
      tint: (o.tint || 0), node: this.node, over: !!o.over, mat: o.mat,
      F: F.map(f => ({ v: flip ? f.v.slice().reverse() : f.v, s: f.s || o.mat, e: f.e ? 1 : 0, h: 0 }))
    };
    // o.shade is a list with one entry per vertex, or a function of the local position; o.nrm is a list of normals
    if (o.shade) part.k = typeof o.shade === 'function' ? V.map((p, i) => o.shade(p, i)) : o.shade;
    if (o.nrm) part.nrm = o.nrm.map(n => norm([m[0] * n[0] + m[1] * n[1] + m[2] * n[2], m[4] * n[0] + m[5] * n[1] + m[6] * n[2], m[8] * n[0] + m[9] * n[1] + m[10] * n[2]]));
    this.parts.push(part); return part;
  }

  /* Box with one-segment bevel. top:[sx,sz] scales the top face,
   * slots colors the sides in the order -x, +x, -y, +y, -z, +z.
   * back:false leaves out everything that faces -z, back:'flat' closes it without bevels. */
  box(w, h, d, o) {
    o = o || {};
    let b = min(this.bev(o.bev == null ? min(w, h, d) * 0.14 : o.bev), min(w, h, d) * 0.45);
    if (!this.detail && min(w, h, d) < 0.075) b = 0; // low detail: thin parts lose their bevels
    let V = [], F = []; const H = [w / 2, h / 2, d / 2], top = o.top || [1, 1], cut = o.back === false || (o.back === 'flat' && b > 1e-4);
    const put = (x, y, z) => { const t = (y + H[1]) / h; if (cut && z < 0) z = -H[2]; V.push([x * lerp(1, top[0], t), y, z * lerp(1, top[1], t)]); return V.length - 1; };
    if (b < 1e-4) {
      const c = []; for (let i = 0; i < 8; i++) c.push(put(i & 1 ? H[0] : -H[0], i & 2 ? H[1] : -H[1], i & 4 ? H[2] : -H[2]));
      for (const f of [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]]) F.push({ v: f.map(i => c[i]) });
    } else {
      const c = []; // c[corner][axis]
      for (let i = 0; i < 8; i++) {
        const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
        c.push([0, 1, 2].map(a => put(...[0, 1, 2].map(k => s[k] * (H[k] - (k === a ? 0 : b))))));
      }
      for (let a = 0; a < 3; a++) {
        const u = 1 << (a + 1) % 3, v = 1 << (a + 2) % 3, bit = 1 << a;
        for (const s of [0, bit]) F.push({ v: [c[s][a], c[s | u][a], c[s | u | v][a], c[s | v][a]] });
      }
      for (let a = 0; a < 3; a++) { // edges parallel to axis a
        const p = (a + 1) % 3, q = (a + 2) % 3, bit = 1 << a;
        for (let k = 0; k < 4; k++) {
          const i = (k & 1 ? 1 << p : 0) | (k & 2 ? 1 << q : 0);
          F.push({ v: [c[i][p], c[i | bit][p], c[i | bit][q], c[i][q]], e: 1 });
        }
      }
      for (let i = 0; i < 8; i++) F.push({ v: [c[i][0], c[i][1], c[i][2]], e: 1 });
    }
    orient(V, F);
    if (o.slots) o.slots.forEach((s, i) => { if (s) F[i].s = s; });
    if (cut) {
      F = F.filter(f => newell(V, f.v)[2] > -1e-9);
      if (o.back === 'flat') {
        const a = []; V.forEach((p, i) => { if (p[2] < -H[2] + 1e-9 && F.some(f => f.v.includes(i))) a.push(i); });
        a.sort((i, j) => Math.atan2(V[j][1] / h, V[j][0] / w) - Math.atan2(V[i][1] / h, V[i][0] / w)); F.push({ v: a });
      }
    }
    return this.push(V, F, Object.assign({ convex: o.back !== false }, o));
  }

  /* Surface of revolution round Y. profile: [r, y, edgeFlag?], bottom to top on the outside. */
  lathe(profile, seg, o) {
    o = o || {};
    const V = [], F = [], rings = [], full = !o.arc, cols = full ? seg : seg + 1, n = profile.length;
    const arc = (o.arc || 360) * RAD, off = (o.phase || 0) * RAD;
    profile.forEach((p, i) => {
      if (p[0] < 1e-6) { V.push([0, p[1], 0]); rings.push(new Array(cols).fill(V.length - 1)); return; }
      const r = [];
      for (let j = 0; j < cols; j++) {
        const t = off + arc * j / seg, k = o.rFn ? o.rFn(t, p[1], p[0], i, j) : p[0];
        const y = o.yFn ? o.yFn(t, p[1], p[0], i, j) : p[1];
        r.push(V.length); V.push([sin(t) * k, y, cos(t) * k]);
      }
      rings.push(r);
    });
    const R = o.closed ? n : n - 1;
    for (let i = 0; i < R; i++) {
      const a = rings[i], b = rings[(i + 1) % n];
      for (let j = 0; j < seg; j++) {
        const k = full ? (j + 1) % seg : j + 1;
        const q = [a[j], a[k], b[k], b[j]].filter((x, z, l) => l.indexOf(x) === z);
        if (q.length < 3) continue;
        F.push({ v: q, e: profile[i][2] === 1 ? 1 : 0, s: o.slot ? o.slot(i, j) : undefined });
      }
    }
    if (!o.closed && o.caps !== false && full) {
      if (o.caps !== 'top' && profile[0][0] > 1e-6) F.push({ v: rings[0].slice().reverse(), s: o.capMat });
      if (o.caps !== 'bottom' && profile[n - 1][0] > 1e-6) F.push({ v: rings[n - 1].slice(), s: o.capMat });
    }
    return this.push(V, F, o);
  }
  cyl(r, h, seg, o) {
    o = o || {};
    const b = min(this.bev(o.bev == null ? min(r, h) * 0.14 : o.bev), min(r, h) * 0.45), r2 = o.r2 == null ? r : o.r2;
    let p = [[0, -h / 2], [r, -h / 2], [r2, h / 2], [0, h / 2]];
    if (b > 1e-4) p = chamfer(p, b);
    p = p.slice(1, -1);
    return this.lathe(p, seg, Object.assign({ convex: true }, o));
  }
  tube(rOut, rIn, h, seg, o) {
    o = o || {};
    const b = min(this.bev(o.bev == null ? min(rOut - rIn, h) * 0.2 : o.bev), min(rOut - rIn, h) * 0.45);
    let p = [[rOut, -h / 2], [rOut, h / 2], [rIn, h / 2], [rIn, -h / 2]];
    p = b > 1e-4 ? chamfer(p, b, true) : p;
    return this.lathe(p, seg, Object.assign({ closed: true }, o));
  }
  /* Torus, or an arc of one. */
  ring(R, r, seg, side, o) {
    const p = []; for (let i = 0; i < side; i++) { const t = TAU * (i + 0.5) / side; p.push([R + cos(t) * r, sin(t) * r * ((o && o.flat) || 1)]); }
    return this.lathe(p, seg, Object.assign({ closed: true, smooth: side < 5 ? 40 : 80 }, o));
  }

  /* Solid from a 2D outline (counter-clockwise, x/y), thickness along z, bevelled front and back. */
  extrude(outline, depth, o) {
    o = o || {};
    const b = min(this.bev(o.bev == null ? depth * 0.15 : o.bev), depth * 0.45), n = outline.length;
    const V = [], F = [], ring = (pts, z) => pts.map(p => (V.push([p[0], p[1], z]), V.length - 1));
    const h = depth / 2, link = (a, c, e) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push({ v: [a[i], a[j], c[j], c[i]], e, s: !e && o.side ? o.side : undefined }); } };
    const small = b > 1e-4 ? inset(outline, b) : outline;
    if (b > 1e-4) {
      const front = ring(small, h), f1 = ring(outline, h - b);
      F.push({ v: front }); link(f1, front, 1);
      if (o.back === false || o.back === 'flat') { const f0 = ring(outline, -h); link(f0, f1, 0); if (o.back) F.push({ v: f0.slice().reverse() }); }
      else { const b1 = ring(outline, -h + b), back = ring(small, -h); link(b1, f1, 0); link(back, b1, 1); F.push({ v: back.slice().reverse() }); }
    } else {
      const f1 = ring(outline, h), f0 = ring(outline, -h);
      F.push({ v: f1 }); link(f0, f1, 0); if (o.back !== false) F.push({ v: f0.slice().reverse() });
    }
    return this.push(V, F, o);
  }
  /* A flat polygon that sits just above a surface: painted marks, cracks, labels. */
  decal(outline, o) {
    return this.push(outline.map(p => [p[0], p[1], 0]), [{ v: outline.map((_, i) => i) }], Object.assign({ over: true }, o));
  }
  /* A crack or grain line: a dark sliver that is left out when cracks are switched off. */
  crack(outline, o) { this.canCrack = true; if (this.cracks) this.decal(outline, o); }
  /* Tube that follows a path of 3D points. r may be a number or a function of 0..1. */
  sweep(path, r, side, o) {
    o = o || {};
    const n = path.length, V = [], F = [], rings = [];
    let N = null;
    for (let i = 0; i < n; i++) {
      const a = path[o.closed ? (i + n - 1) % n : max(0, i - 1)], c = path[o.closed ? (i + 1) % n : min(n - 1, i + 1)];
      const T = norm(sub(c, a));
      if (!N) { const u = o.up || (abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]); N = norm(cross(cross(T, u), T)); }
      else N = norm(sub(N, mul(T, dot(N, T))));
      const B = cross(T, N), R = typeof r === 'function' ? r(i / (n - 1)) : r, ring = [];
      for (let j = 0; j < side; j++) {
        const t = TAU * (j + 0.5) / side, x = cos(t) * R * (o.wide || 1), y = sin(t) * R;
        ring.push(V.length); V.push([0, 1, 2].map(k => path[i][k] + B[k] * x + N[k] * y));
      }
      rings.push(ring);
    }
    for (let i = 0; i < (o.closed ? n : n - 1); i++) {
      const a = rings[i], b = rings[(i + 1) % n];
      for (let j = 0; j < side; j++) { const k = (j + 1) % side; F.push({ v: [a[j], a[k], b[k], b[j]] }); }
    }
    if (!o.closed && !o.open) { F.push({ v: rings[0].slice().reverse() }); F.push({ v: rings[n - 1].slice() }); }
    // The frame may be left- or right-handed; test one face against the path center.
    const f = F[0].v, c = mul(f.reduce((s, i) => add(s, V[i]), [0, 0, 0]), 1 / f.length);
    const mid = mul(add(path[0], path[1]), 0.5);
    if (dot(newell(V, f), sub(c, mid)) < 0) F.forEach(q => q.v.reverse());
    return this.push(V, F, Object.assign({ smooth: side < 5 ? 40 : 75 }, o));
  }
  /* Convex solid from half-spaces [nx,ny,nz,distance], with optional chamfered edges. */
  hull(planes, o) {
    o = o || {};
    let P = clipSolid(planes, o.size || 10);
    const c = this.bev(o.bev || 0);
    if (c > 1e-4) {
      const extra = [];
      for (const [fa, fb, p] of P.edges) {
        const na = P.N[fa], nb = P.N[fb];
        if (dot(na, nb) > 0.94) continue;
        const m = norm(add(na, nb)); extra.push([m[0], m[1], m[2], dot(m, p) - c, 1]);
      }
      P = clipSolid(planes.concat(extra), o.size || 10);
    }
    return this.push(P.V, P.F, Object.assign({ convex: true, smooth: 50 }, o));
  }
  /* Stuffed bag: a box pushed towards an ellipsoid. */
  pillow(w, h, d, n, o) {
    o = o || {};
    const V = [], F = [], key = new Map(), e = o.round == null ? 0.55 : o.round;
    const put = (x, y, z) => {
      const id = round(x * 1e4) + ',' + round(y * 1e4) + ',' + round(z * 1e4);
      if (key.has(id)) return key.get(id);
      const l = hypot(x, y, z), k = lerp(1, 1 / l, e), pinch = 1 - (o.pinch || 0) * x * x;
      const q = [x * k * w / 2, y * k * h / 2 * pinch, z * k * d / 2];
      if (o.fn) o.fn(q, [x, y, z]);
      key.set(id, V.length); V.push(q); return V.length - 1;
    };
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => {
        const p = [0, 0, 0]; p[a] = s; p[(a + 1) % 3] = u / n * 2 - 1; p[(a + 2) % 3] = v / n * 2 - 1; return put(...p);
      });
      F.push({ v: s < 0 ? q.reverse() : q });
    }
    return this.push(V, F, Object.assign({ smooth: 180 }, o));
  }

  /* ---------- shared details ---------- */

  /* Wooden plank: length along x, width along y, thickness along z, front face +z. */
  plank(l, w, t, o) {
    o = Object.assign({ mat: 'wood' }, o);
    const r = this.fork(), k = o.wonk == null ? this.wonk : this.wonk * o.wonk;
    w *= 1 - r.next() * 0.07 * k; t *= 1 + r.sym(0.14) * k; l *= 1 + r.sym(0.012) * k;
    const at = o.at || [0, 0, 0], rot = (o.rot || [0, 0, 0]);
    this.group(at, rot, () => {
      const O = { mat: o.mat, tint: r.sym(1), rot: [0, 0, r.sym(1.5) * k], bev: !this.detail ? 0 : o.bev == null ? min(t * 0.28, w * 0.12) : o.bev, back: o.back };
      const chips = o.chips === false ? 0 : this.wear * (this.detail ? 1 : 0);
      const L = l / 2, W = w / 2;
      if (chips > 0.02) this.canChip = true;
      if (chips > 0.02 && r.chance(0.35 + chips * 0.6)) {
        // Outline with uneven ends and a few notches along the long edges.
        const e = min(w * 0.35, l * 0.08) * chips, pts = [];
        const side = (y, dir) => {
          const c = r.chance(0.3 + chips * 0.5) && l > w * 1.5 ? 1 : 0;
          for (let i = 0; i < c; i++) {
            const x = r.range(-0.38, 0.38) * l, s = w * r.range(0.1, 0.22) * (0.5 + chips), q = w * r.range(0.06, 0.14) * (0.4 + chips);
            pts.push([x - s * dir, y], [x + s * 0.2 * dir, y - Math.sign(y) * q], [x + s * 1.1 * dir, y]);
          }
        };
        pts.push([-L + r.next() * e, -W]); side(-W, 1);
        pts.push([L - r.next() * e, -W]); if (r.chance(chips)) pts.push([L - r.next() * e, r.range(-0.25, 0.25) * w]);
        pts.push([L - r.next() * e, W]); side(W, -1);
        pts.push([-L + r.next() * e, W]); if (r.chance(chips)) pts.push([-L + r.next() * e, r.range(-0.25, 0.25) * w]);
        // With chips switched off the outline is still rolled, so cracks and later planks stay where they were.
        if (this.chips) this.extrude(pts, t, O); else this.box(l, w, t, O);
      } else this.box(l, w, t, O);
      if (this.detail && o.grain !== false) { // cracks and grain: thin dark slivers on the face
        const n = this.detail === 2 ? 3 : r.int(1, 2);
        for (let i = 0; i < n; i++) {
          const gl = l * r.range(0.1, 0.3), gw = min(w * 0.05, 0.012) * r.range(0.7, 1.3), y = r.range(-0.3, 0.3) * w, end = r.chance(0.45);
          const x = end ? (r.chance(0.5) ? 1 : -1) * (L - gl / 2 - (this.wear * 0.06 + 0.02) * l - O.bev) : r.sym(L - gl * 0.7);
          for (const z of o.both ? [1, -1] : [1]) this.crack([[-gl / 2, 0], [-gl * 0.1, -gw], [gl / 2, -gw * 0.2], [gl * 0.15, gw]],
            { mat: o.grainMat || 'woodDark', at: [x, y, z * (t / 2 + 0.0012)], rot: z < 0 ? [0, 180, 0] : [0, 0, 0] });
        }
      }
    });
  }
  /* Nail or bolt head at a point, facing 'x','-x','y','-y','z','-z'. */
  stud(r, at, dir, o) {
    if (!this.detail && !(o && o.always)) return;
    const h = r * ((o && o.tall) || 0.7), rot = { z: [90, 0, 0], '-z': [-90, 0, 0], y: [0, 0, 0], '-y': [180, 0, 0], x: [0, 0, -90], '-x': [0, 0, 90] }[dir] || dir;
    this.lathe(this.detail === 2 ? [[r, -h * 0.3], [r * 0.95, h * 0.55, 1], [r * 0.5, h]] : [[r * 1.05, -h * 0.3], [r * 0.62, h]], (o && o.seg) || (this.detail === 2 ? 8 : 6),
      Object.assign({ caps: 'top', mat: 'metal', smooth: 40 }, o, { at, rot }));
  }
  /* Flat stencil digits, front face +z, centerd. */
  digits(text, h, o) {
    const w = h * 0.58, t = h * 0.16, g = h * 0.014, list = String(text).split('');
    const S = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
    const total = list.length * w + (list.length - 1) * h * 0.2;
    this.group(o.at, o.rot, () => list.forEach((ch, i) => {
      const cx = -total / 2 + w / 2 + i * (w + h * 0.2);
      const X = w / 2, Y = h / 2;
      const hz = (y, a, b) => [[-X + g + a, y - t / 2], [X - g - a, y - t / 2], [X - g - b, y + t / 2], [-X + g + b, y + t / 2]];
      const vt = (x, y0, y1, k) => k > 0
        ? [[x - t, y0 + t * (y0 > 0 ? 0.5 : 1)], [x, y0], [x, y1], [x - t, y1 - t * (y0 > 0 ? 1 : 0.5)]]
        : [[x, y0], [x + t, y0 + t * (y0 > 0 ? 0.5 : 1)], [x + t, y1 - t * (y0 > 0 ? 1 : 0.5)], [x, y1]];
      const seg = {
        a: hz(Y - t / 2, t, 0), d: hz(-Y + t / 2, 0, t), g: hz(0, t * 0.75, t * 0.75),
        b: vt(X, g, Y - g, 1), c: vt(X, -Y + g, -g, 1), f: vt(-X, g, Y - g, -1), e: vt(-X, -Y + g, -g, -1)
      };
      for (const s of S[ch] || '') this.decal(seg[s].map(p => [p[0] + cx, p[1]]), { mat: o.mat });
    }));
  }
}

/* Makes every face of a star-shaped solid point away from its center. */
function orient(V, F) {
  const c = mul(V.reduce(add, [0, 0, 0]), 1 / V.length);
  for (const f of F) {
    const m = mul(f.v.reduce((s, i) => add(s, V[i]), [0, 0, 0]), 1 / f.v.length);
    if (dot(newell(V, f.v), sub(m, c)) < 0) f.v.reverse();
  }
}

function clipSolid(planes, size) {
  const S = size, q = (a, s) => {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const p = [0, 0, 0]; p[a] = s * S; p[u] = x * S; p[v] = y * S; return p; });
  };
  let polys = [];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[a] = s; const p = q(a, s); polys.push({ n, p: s < 0 ? p.reverse() : p, e: 0 }); }
  const E = 1e-7;
  for (const pl of planes) {
    const D = p => dot(pl, p) - pl[3], out = [], cut = [];
    for (const g of polys) {
      const d = g.p.map(D);
      if (d.every(x => x <= E)) { out.push(g); d.forEach((x, i) => { if (abs(x) <= E) cut.push(g.p[i]); }); continue; }
      if (d.every(x => x >= -E)) { d.forEach((x, i) => { if (abs(x) <= E) cut.push(g.p[i]); }); continue; }
      const r = [];
      g.p.forEach((p, i) => {
        const j = (i + 1) % g.p.length;
        if (d[i] <= E) r.push(p);
        if (abs(d[i]) <= E) cut.push(p);
        if ((d[i] < -E && d[j] > E) || (d[i] > E && d[j] < -E)) {
          const t = d[i] / (d[i] - d[j]), x = [0, 1, 2].map(k => p[k] + (g.p[j][k] - p[k]) * t); r.push(x); cut.push(x);
        }
      });
      if (r.length > 2) out.push({ n: g.n, p: r, e: g.e });
    }
    const u = []; for (const p of cut) if (!u.some(x => len(sub(x, p)) < 1e-6)) u.push(p);
    if (u.length > 2 && out.length < polys.length + 1) {
      const c = mul(u.reduce(add, [0, 0, 0]), 1 / u.length), X = norm(sub(u[0], c)), Y = cross(pl, X);
      u.sort((a, b) => Math.atan2(dot(sub(a, c), Y), dot(sub(a, c), X)) - Math.atan2(dot(sub(b, c), Y), dot(sub(b, c), X)));
      if (!out.some(g => dot(g.n, pl) > 0.99999 && abs(dot(sub(g.p[0], u[0]), pl)) < 1e-6)) out.push({ n: pl.slice(0, 3), p: u, e: pl[4] ? 1 : 0 });
    }
    polys = out;
  }
  const V = [], F = [], N = [];
  const id = p => { for (let i = 0; i < V.length; i++) if (len(sub(V[i], p)) < 2e-5) return i; V.push(p); return V.length - 1; };
  for (const g of polys) {
    const v = g.p.map(id).filter((x, i, l) => x !== l[(i + 1) % l.length]);
    if (v.length > 2) { F.push({ v, e: g.e }); N.push(g.n); }
  }
  const map = new Map(), edges = [];
  F.forEach((f, fi) => f.v.forEach((a, i) => {
    const b = f.v[(i + 1) % f.v.length], k = min(a, b) + '_' + max(a, b);
    if (map.has(k)) edges.push([map.get(k), fi, V[a]]); else map.set(k, fi);
  }));
  return { V, F, N, edges };
}

/* ---------- finishing: hidden faces, deformers, normals, colors ---------- */

/* Marks faces that lie completely inside another convex part. */
function cullHidden(parts) {
  const info = parts.map(p => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const v of p.V) for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], v[k]); hi[k] = max(hi[k], v[k]); }
    const planes = p.convex ? p.F.map(f => { const n = norm(newell(p.V, f.v)); return [n[0], n[1], n[2], dot(n, p.V[f.v[0]])]; }) : null;
    return { lo, hi, planes };
  });
  const E = 2e-4;
  parts.forEach((p, i) => {
    const near = [];
    parts.forEach((q, j) => {
      if (i === j || !q.convex || q.node !== p.node) return;
      const a = info[i], b = info[j];
      for (let k = 0; k < 3; k++) if (a.lo[k] > b.hi[k] + E || a.hi[k] < b.lo[k] - E) return;
      near.push(b.planes);
    });
    if (!near.length || p.over) return;
    for (const f of p.F) {
      const n = norm(newell(p.V, f.v));
      for (const planes of near) {
        let inside = true;
        for (const pl of planes) {
          let flush = true;
          for (const v of f.v) { const d = pl[0] * p.V[v][0] + pl[1] * p.V[v][1] + pl[2] * p.V[v][2] - pl[3]; if (d > E) { inside = false; break; } if (d < -E) flush = false; }
          if (inside && flush && dot(pl, n) > -0.5) inside = false; // coplanar and facing out: visible
          if (!inside) break;
        }
        if (inside) { f.h = 1; break; }
      }
    }
  });
}

/* Cuts every polygon where the given axis (0 x, 1 y, 2 z) equals c, so that curved deformers have vertices to move. */
function slice(p, axis, c) {
  const side = p.V.map(v => abs(v[axis] - c) < 1e-5 ? 0 : v[axis] > c ? 1 : -1);
  if (!side.some(s => s > 0) || !side.some(s => s < 0)) return;
  const cut = new Map(), out = [];
  const mid = (a, b) => {
    const k = min(a, b) + '_' + max(a, b);
    if (!cut.has(k)) { const A = p.V[a], B = p.V[b], t = (c - A[axis]) / (B[axis] - A[axis]), m = [0, 1, 2].map(i => i === axis ? c : lerp(A[i], B[i], t)); cut.set(k, p.V.length); p.V.push(m); side.push(0);
      if (p.k) { const K = i => typeof p.k[i] === 'number' ? [p.k[i], p.k[i], p.k[i]] : p.k[i], u = K(a), w = K(b); p.k.push(u.map((x, i) => lerp(x, w[i], t))); }
      if (p.nrm) p.nrm.push(norm(p.nrm[a].map((x, i) => lerp(x, p.nrm[b][i], t)))); }
    return cut.get(k);
  };
  for (const f of p.F) {
    if (!f.v.some(i => side[i] > 0) || !f.v.some(i => side[i] < 0)) { out.push(f); continue; }
    let crossings = 0; f.v.forEach((a, i) => { const b = f.v[(i + 1) % f.v.length]; if (side[a] * side[b] < 0) crossings++; else if (side[a] === 0) crossings++; });
    const list = crossings > 2 ? triangulate(p.V, f.v) : [f.v];
    for (const g of list) {
      if (!g.some(i => side[i] > 0) || !g.some(i => side[i] < 0)) { out.push(Object.assign({}, f, { v: g })); continue; }
      const A = [], B = [];
      g.forEach((a, i) => {
        const b = g[(i + 1) % g.length];
        if (side[a] >= 0) A.push(a); if (side[a] <= 0) B.push(a);
        if (side[a] * side[b] < 0) { const m = mid(a, b); A.push(m); B.push(m); }
      });
      if (A.length > 2) out.push(Object.assign({}, f, { v: A }));
      if (B.length > 2) out.push(Object.assign({}, f, { v: B }));
    }
  }
  p.F = out;
}

/* Face-weighted normals: big flat faces keep their own direction, bevels blend between them. */
function cornerNormals(p) {
  if (p.nrm) return p.F.map(f => f.v.map(v => p.nrm[v]));
  const n = p.F.map(f => newell(p.V, f.v)), a = n.map(len), u = n.map(norm), at = p.V.map(() => []);
  p.F.forEach((f, i) => f.v.forEach(v => at[v].push(i)));
  const c = cos(min(p.smooth, 179.9) * RAD) - 1e-4;
  return p.F.map((f, i) => f.v.map(v => {
    let x = 0, y = 0, z = 0;
    for (const g of at[v]) if (g === i || dot(u[i], u[g]) >= c) { const w = a[g] * a[g]; x += u[g][0] * w; y += u[g][1] * w; z += u[g][2] * w; }
    const l = hypot(x, y, z); return l > 1e-20 ? [x / l, y / l, z / l] : u[i];
  }));
}

const toLin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
const toSrgb = c => c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
const hexLin = h => [1, 3, 5].map(i => toLin(parseInt(h.slice(i, i + 2), 16) / 255));

/* Runs a generator and returns a finished model:
 *  { nodes:[{name, at, rot, faces:[{p:[[x,y,z]], n:[], c:[linear rgb], s:slot}]}], slots, stats, bounds, hull } */
function build(def, state) {
  const g = state.style, P = Object.assign({}, state.params);
  const b = new Builder({ seed: state.seed, detail: g.detail, soft: g.soft, wonk: g.wonk, wear: g.wear, cull: g.cull !== false, chips: g.chips, cracks: g.cracks });
  def.make(b, P);
  const parts = b.parts;
  if (b.cull) cullHidden(parts);

  const nodeM = []; for (const n of b.nodes) { const m = n.at ? xform(n.at, n.rot) : null; nodeM.push(n.up ? matMul(nodeM[n.up], m) : m); }
  const posed = p => nodeM[p.node] ? p.V.map(v => apply(nodeM[p.node], v)) : p.V;
  const L = [1e9, 1e9, 1e9], T = [-1e9, -1e9, -1e9]; // bounds before deforming
  for (const p of parts) for (const v of posed(p)) for (let i = 0; i < 3; i++) { L[i] = min(L[i], v[i]); T[i] = max(T[i], v[i]); }
  const Y0 = L[1], H = T[1] - Y0 || 1;
  /* The deformers run along axis A (0 x, 1 y, 2 z); U and W span the cross-section, with U, A, W right-handed.
   * Twist is measured from the base along y and from the middle along x and z. pin is the spot (0..1) that the bend leaves in place.
   * A prop whose base may have moved is set back on the ground afterwards. */
  const A = g.axis === 'x' ? 0 : g.axis === 'z' ? 2 : 1, U = (A + 2) % 3, W = (A + 1) % 3, flat = A !== 1, still = flat ? 0.5 : 0;
  const pin = { left: 0, center: 0.5, right: 1 }[flat ? g.bendPivot : g.bendPivotY];
  const A0 = L[A], span = T[A] - A0 || 1, mid = [0, flat ? Y0 + H / 2 : 0, 0], at = v => clamp((v[A] - A0) / span, 0, 1);
  const curved = abs(g.bulge) > 0.005 || abs(g.twist) > 0.5 || abs(g.bend) > 0.5, slices = [6, 8, 12][g.detail];
  const shape = (v, t) => { // taper, bulge and twist at t (0..1) along the axis, as cross-section coordinates
    const k = 1 + g.taper * (t - 0.5) * 2 + g.bulge * (1 - (2 * t - 1) * (2 * t - 1));
    const a = g.twist * RAD * (t - still), u = (v[U] - mid[U]) * k, w = (v[W] - mid[W]) * k;
    const q = [u * cos(a) + w * sin(a), -u * sin(a) + w * cos(a)];
    if (flat) q[U === 1 ? 0 : 1] += H / 2 * (k - 1); // thinner and thicker sections keep standing on the ground
    return q;
  };
  // Bend rolls the axis into an arc whose free ends lean toward the bend direction. 0 degrees is +z along y, and up along x and z.
  const dir = (A === 2 ? 90 - g.bendDir : g.bendDir) * RAD, du = sin(dir) * (g.bend < 0 ? -1 : 1), dw = cos(dir) * (g.bend < 0 ? -1 : 1);
  let bend = abs(g.bend) > 0.5 ? abs(g.bend) * RAD : 0, bendLimit = 0;
  if (bend) { // a prop thicker than the arc's radius would fold through itself
    let reach = 1e-6; for (const p of parts) for (const v of posed(p)) { const q = shape(v, at(v)); reach = max(reach, q[0] * du + q[1] * dw); }
    const top = 0.85 * span / reach; if (bend > top) { bend = top; bendLimit = top / RAD; }
  }
  const curve = (v, t) => {
    const q = shape(v, t), r = [0, 0, 0]; let move = 0; r[A] = A0 + span * t;
    if (bend) { const R = span / bend, u = q[0] * du + q[1] * dw, a = bend * (t - pin); move = R - (R - u) * cos(a) - u; r[A] = A0 + span * pin + (R - u) * sin(a); }
    r[U] = mid[U] + q[0] + du * move; r[W] = mid[W] + q[1] + dw * move; return r;
  };
  // Straight between slices, so painted marks stay on the faceted surface under them.
  const deform = v => {
    const t = at(v); if (!curved) return curve(v, t);
    const i = min(floor(t * slices), slices - 1), f = t * slices - i, a = curve(v, i / slices), b = curve(v, (i + 1) / slices);
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
  };
  const bent = curved || abs(g.taper) > 0.002;
  // A bent prop keeps its pivot on the prop itself, under the same spot as before, not at the center of its new bounds.
  let foot = b.foot ? [b.foot[0], Y0, b.foot[1]] : bend ? [(L[0] + T[0]) / 2, Y0, (L[2] + T[2]) / 2] : null;
  if (foot) { if (flat && bend && !b.foot) foot[1] = mid[1]; foot = deform(foot); foot[1] = Y0; }

  // Moving parts are deformed in their posed place, then taken back to pivot space.
  const slots = {}, nodes = b.nodes.map(n => ({ name: n.name, at: n.at || [0, 0, 0], rot: n.rot || [0, 0, 0], faces: [] }));
  b.nodes.forEach((n, i) => { if (n.up) { nodes[i].up = nodes[n.up]; nodes[i].m = nodeM[i]; } });
  const lin = {};
  for (const s in def.colors) lin[s] = hexLin(state.colors[s] || def.colors[s][1]);
  if (bent) {
    let low = 1e9;
    for (const p of parts) {
      const M = nodeM[p.node]; if (M) p.V = p.V.map(v => apply(M, v));
      if (curved) for (let i = 1; i < slices; i++) slice(p, A, A0 + span * i / slices);
      if (p.nrm) p.nrm = p.nrm.map((n, i) => norm(sub(deform(add(p.V[i], mul(n, span * 1e-3))), deform(p.V[i]))));
      p.V = p.V.map(deform); for (const f of p.F) if (!f.h) for (const i of f.v) low = min(low, p.V[i][1]);
      if (M) p.V = p.V.map(v => invApply(M, v));
    }
    const lift = flat || (bend && pin) ? Y0 - low : 0;
    if (abs(lift) > 1e-9) { // moving parts are lifted together with their pivots
      for (const p of parts) if (!nodeM[p.node]) p.V = p.V.map(v => [v[0], v[1] + lift, v[2]]);
      nodeM.forEach((m, i) => { if (!m) return; const k = m.slice(); k[7] += lift; nodeM[i] = k; if (nodes[i].up) nodes[i].m = k; else nodes[i].at = add(nodes[i].at, [0, lift, 0]); });
    }
  }
  let tris = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], cloud = [];
  const top = [1.06, 1.03, 0.97], bot = [0.52, 0.5, 0.66];
  parts.forEach((p, pi) => {
    const M = nodeM[p.node];
    const N = cornerNormals(p), world = M ? p.V.map(v => apply(M, v)) : p.V;
    p.F.forEach((f, i) => {
      if (f.h) return;
      const v = f.v, base = lin[f.s];
      if (!base) throw new Error('Unknown color slot "' + f.s + '" in ' + def.id);
      slots[f.s] = (slots[f.s] || 0) + v.length - 2; tris += v.length - 2;
      const k = (1 + p.tint * 0.22 * g.tint) * (f.e ? 1 + 0.55 * g.edge : 1);
      const c = v.map(q => {
        const w = world[q], t = clamp((w[1] - Y0) / H, 0, 1);
        for (let a = 0; a < 3; a++) { lo[a] = min(lo[a], w[a]); hi[a] = max(hi[a], w[a]); }
        const s = p.k ? p.k[q] : 1;
        return [0, 1, 2].map(a => clamp(base[a] * k * (s[a] == null ? s : s[a]) * lerp(1, lerp(bot[a], top[a], Math.pow(t, 0.7)), g.grad), 0, 1));
      });
      nodes[p.node].faces.push({ p: v.map(q => p.V[q]), n: N[i], c, s: f.s, g: pi });
    });
    for (const w of world) cloud.push(w);
  });
  const live = nodes.filter((n, i) => i === 0 || n.faces.length || nodes.some(k => k.up === n && k.faces.length));
  return { nodes: live, slots, tris, lo, hi, foot, bendLimit, arcLimit: b.arcLimit, canChip: b.canChip, canCrack: b.canCrack, cloud, colors: lin, def, state };
}
function invApply(m, p) { // rigid inverse
  const q = [p[0] - m[3], p[1] - m[7], p[2] - m[11]];
  return [m[0] * q[0] + m[4] * q[1] + m[8] * q[2], m[1] * q[0] + m[5] * q[1] + m[9] * q[2], m[2] * q[0] + m[6] * q[1] + m[10] * q[2]];
}

/* Simple convex collision shape: a 42-direction hull round the point cloud. */
function collision(cloud) {
  const pl = [];
  for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) {
    if (!x && !y && !z) continue;
    const n = norm([x, y, z]); let d = -1e9; for (const p of cloud) d = max(d, dot(n, p));
    pl.push([n[0], n[1], n[2], d + 1e-5 * (abs(x) + abs(y) + abs(z))]);
  }
  for (let i = 0; i < 8; i++) for (const y of [-0.3, 0.3]) { // steep sides fit cones and other tapered props
    const n = norm([cos(i * PI / 4), y, sin(i * PI / 4)]); let d = -1e9; for (const p of cloud) d = max(d, dot(n, p)); pl.push([...n, d + 2e-5]);
  }
  pl.sort((a, b) => max(abs(b[0]), abs(b[1]), abs(b[2])) - max(abs(a[0]), abs(a[1]), abs(a[2])));
  let size = 1; for (const p of cloud) size = max(size, abs(p[0]) * 2, abs(p[1]) * 2, abs(p[2]) * 2);
  const h = clipSolid(pl, size);
  return h.F.map((f, i) => ({ p: f.v.map(v => h.V[v]), n: f.v.map(() => h.N[i]), c: f.v.map(() => [1, 1, 1]), s: '_collision' }));
}

/* Applies the export options and returns nodes of plain triangle or polygon faces. */
function compile(model, opt) {
  opt = opt || {};
  const st = model.state, mode = opt.color || 'both', out = [];
  const off = opt.pivot === 'center' ? mul(add(model.lo, model.hi), -0.5) : [0, 0, 0];
  if (opt.pivot === 'base') {
    const f = model.foot || [(model.lo[0] + model.hi[0]) / 2, 0, (model.lo[2] + model.hi[2]) / 2];
    off[0] = -f[0]; off[1] = -model.lo[1]; off[2] = -f[2];
  }
  // Material color is the brightest value in the slot, vertex color is the ratio to it.
  const top = {};
  for (const n of model.nodes) for (const f of n.faces) for (const c of f.c) { const t = top[f.s] || (top[f.s] = [1e-4, 1e-4, 1e-4]); for (let k = 0; k < 3; k++) t[k] = max(t[k], c[k]); }
  const conv = f => ({
    p: f.p, n: f.n, g: f.g, s: mode === 'vertex' ? (glow(model.def, f.s) ? f.s : '_vertex') : f.s,
    c: mode === 'vertex' ? f.c : mode === 'both' ? f.c.map(c => c.map((x, k) => x / top[f.s][k])) : null
  });
  const materials = {};
  const use = s => {
    if (materials[s]) return;
    const src = s === '_vertex' ? null : model.def.colors[s];
    const base = s === '_vertex' ? [1, 1, 1] : mode === 'both' ? top[s] : mode === 'vertex' ? [1, 1, 1] : model.colors[s];
    materials[s] = {
      name: s === '_vertex' ? 'VertexColor' : model.def.id + '_' + s, base,
      rough: src ? src[2] : 0.75, metal: src ? src[3] || 0 : 0, glow: src && src[4] ? model.colors[s].map(x => x * src[4]) : null
    };
  };
  const body = { name: st.name || model.def.id, at: off, rot: [0, 0, 0], faces: [], kids: [] };
  const made = new Map(); // moving parts by node, so that children find their parent
  model.nodes.forEach((n, i) => {
    let faces = n.faces.map(conv);
    faces.forEach(f => use(f.s));
    if (i === 0) { for (const f of faces) body.faces.push(f); return; } // one by one: a large model has more faces than a call takes arguments
    if (opt.split) { const k = { name: n.name, at: n.at, rot: n.rot, faces, kids: [] }; made.set(n, k); (n.up ? made.get(n.up) : body).kids.push(k); return; }
    const m = n.m || xform(n.at, n.rot), r = m.map((x, j) => j % 4 === 3 ? 0 : x);
    for (const f of faces) body.faces.push({ p: f.p.map(p => apply(m, p)), n: f.n.map(p => apply(r, p)), c: f.c, s: f.s, g: f.g });
  });
  // Bake the pivot shift into the vertices so the root node stays at the origin.
  if (off.some(x => abs(x) > 1e-9)) {
    body.faces = body.faces.map(f => Object.assign({}, f, { p: f.p.map(p => add(p, off)) }));
    body.kids.forEach(k => { k.at = add(k.at, off); });
  }
  body.at = [0, 0, 0];
  if (opt.collision) {
    const faces = collision(model.cloud).map(f => ({ p: f.p.map(p => add(p, off)), n: f.n, c: mode === 'both' || mode === 'vertex' ? f.c : null, s: '_collision' }));
    materials._collision = { name: 'Collision', base: [0.1, 0.8, 0.3], rough: 1, metal: 0 };
    body.kids.push({ name: 'UCX_' + body.name + '_00', at: [0, 0, 0], rot: [0, 0, 0], faces, kids: [], collision: true });
  }
  return { root: body, materials, colors: mode !== 'materials' };
}
const glow = (def, s) => def.colors[s] && def.colors[s][4];

/* Indexed vertex buffers for one list of faces. */
function indexed(faces, withColor) {
  const map = new Map(), pos = [], nor = [], col = [], idx = [], q = x => round(x * 1e5);
  for (const f of faces) {
    const V = f.p, ids = f.p.map((_, i) => i);
    const local = ids.map(i => {
      const p = f.p[i], n = f.n[i], c = withColor && f.c ? f.c[i] : null;
      const k = q(p[0]) + ',' + q(p[1]) + ',' + q(p[2]) + ',' + round(n[0] * 1e3) + ',' + round(n[1] * 1e3) + ',' + round(n[2] * 1e3) + (c ? ',' + round(c[0] * 2e3) + ',' + round(c[1] * 2e3) + ',' + round(c[2] * 2e3) : '');
      let id = map.get(k);
      if (id == null) { id = pos.length / 3; map.set(k, id); pos.push(...p); nor.push(...n); if (c) col.push(...c); }
      return id;
    });
    for (const t of triangulate(V, ids)) {
      const a = local[t[0]], b = local[t[1]], c = local[t[2]];
      if (a !== b && b !== c && a !== c) idx.push(a, b, c);
    }
  }
  return { pos, nor, col, idx };
}

Object.assign(PS, { Builder, matMul, invApply, cornerNormals, clipSolid, newell, cullHidden, slice, Rng, build, compile, indexed, triangulate, xform, apply, norm, dot, cross, sub, add, mul, len, lerp, clamp, inset, chamfer, toLin, toSrgb, hexLin, collision, TAU, RAD });
if (typeof module !== 'undefined') module.exports = PS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
