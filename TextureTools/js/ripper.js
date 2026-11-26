'use strict';
// Texture Ripper math: unwarping an area of a photo into a flat rectangle.
//
// An area is { c, e, w, h }:
//   c  four corners in image px: the texture's top-left, top-right, bottom-right and bottom-left
//   e  bend points per edge (top, right, bottom, left): lists of { t, u, v } sorted by t. The edge
//      passes through (u, v) of the flat space at t (0..1, from the edge's first corner to its second)
//   w, h  output size, 0 = auto
//
// The corners give a perspective mapping (homography) from the unit square, the "flat space". Each
// edge is a smooth curve through its bend points in that flat space, and the inside is a Coons patch
// of the four curves, which is then projected. With no bends the patch is the unit square itself, so
// straight edges give exactly the perspective result. Bends are stored in flat space, so they move
// along when a corner moves.

const RIP_UNIT = [[0, 0], [1, 0], [1, 1], [0, 1]];
const RIP_EDGES = [[0, 1], [1, 2], [3, 2], [0, 3]];   // top, right, bottom, left: [first corner, second corner]
const RIP_MAX_BENDS = 12;                             // per edge
// Corner relabelings: perm[j] is the old corner that becomes corner j.
const RIP_TURNS = [[0, 1, 2, 3], [3, 0, 1, 2], [2, 3, 0, 1], [1, 2, 3, 0]];   // 0..3 quarter turns clockwise
const RIP_FLIP_H = [1, 0, 3, 2], RIP_FLIP_V = [3, 2, 1, 0];

const ripNewArea = (c) => ({ c: c.map((p) => [p[0], p[1]]), e: [[], [], [], []], w: 0, h: 0 });

/* ---------- perspective */
// The homography taking the unit square's corners to q (Heckbert's square-to-quad), as a row-major
// 3 × 3 matrix, or null when the corners are degenerate.
function ripHomography(q) {
  const [x0, y0] = q[0], [x1, y1] = q[1], [x2, y2] = q[2], [x3, y3] = q[3];
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  let g = 0, h = 0;
  if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) {
    const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(den) < 1e-9) return null;
    g = (sx * dy2 - dx2 * sy) / den;
    h = (dx1 * sy - sx * dy1) / den;
  }
  const m = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
  return m.every(Number.isFinite) ? m : null;
}
function ripProject(m, u, v) {
  const w = m[6] * u + m[7] * v + m[8];
  return [(m[0] * u + m[1] * v + m[2]) / w, (m[3] * u + m[4] * v + m[5]) / w];
}
function ripInvert(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = c * h - b * i, C = b * f - c * e;
  const det = a * A + d * B + g * C;
  if (!det) return null;
  const k = 1 / det;
  return [A * k, B * k, C * k, (f * g - d * i) * k, (a * i - c * g) * k, (c * d - a * f) * k,
    (d * h - e * g) * k, (b * g - a * h) * k, (a * e - b * d) * k];
}
// The four corners make a proper (convex, not self-crossing) shape: every turn goes the same way.
function ripConvex(c) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4], d = c[(i + 2) % 4];
    const cr = (b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]);
    if (!(Math.abs(cr) > 1e-6)) return false;
    if (sign && Math.sign(cr) !== sign) return false;
    sign = Math.sign(cr);
  }
  return true;
}

/* ---------- edges */
// Edge k as a curve in flat space: t -> [u, v]. Cubic Hermite pieces through the corners and bends,
// with tangents from the neighbouring points (exact for straight lines and for one bend's parabola).
// Outside 0..1 the end pieces carry on, which the sampler uses for its edge pixels.
function ripCurve(k, bends) {
  const [s, f] = RIP_EDGES[k];
  const P = [RIP_UNIT[s], ...bends.map((b) => [b.u, b.v]), RIP_UNIT[f]];
  const T = [0, ...bends.map((b) => b.t), 1], n = P.length;
  const D = [];
  for (let i = 0; i < n - 1; i++) {
    const h = T[i + 1] - T[i];
    D.push([(P[i + 1][0] - P[i][0]) / h, (P[i + 1][1] - P[i][1]) / h]);
  }
  const M = new Array(n);
  if (n === 2) M[0] = M[1] = D[0];
  else {
    for (let i = 1; i < n - 1; i++) {
      const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i];
      M[i] = [(h1 * D[i - 1][0] + h0 * D[i][0]) / (h0 + h1), (h1 * D[i - 1][1] + h0 * D[i][1]) / (h0 + h1)];
    }
    M[0] = [2 * D[0][0] - M[1][0], 2 * D[0][1] - M[1][1]];
    M[n - 1] = [2 * D[n - 2][0] - M[n - 2][0], 2 * D[n - 2][1] - M[n - 2][1]];
  }
  return (t) => {
    let j = 0;
    while (j < n - 2 && t > T[j + 1]) j++;
    const h = T[j + 1] - T[j], s1 = (t - T[j]) / h, s2 = s1 * s1, s3 = s2 * s1;
    const a = 2 * s3 - 3 * s2 + 1, b = (s3 - 2 * s2 + s1) * h, c = 3 * s2 - 2 * s3, d = (s3 - s2) * h;
    return [a * P[j][0] + b * M[j][0] + c * P[j + 1][0] + d * M[j + 1][0], a * P[j][1] + b * M[j][1] + c * P[j + 1][1] + d * M[j + 1][1]];
  };
}

// Everything needed to draw and sample an area. ok: the corners make a proper shape (only then is
// the area extracted); m is null when they are too degenerate to map at all.
function ripGeo(area) {
  const m = ripHomography(area.c);
  if (!m) return { ok: false, m: null };
  const curves = [0, 1, 2, 3].map((k) => ripCurve(k, area.e[k]));
  // Coons patch: both pairs of opposite edges blended, minus the corners' bilinear blend, which for
  // the unit square is just (u, v).
  const flat = (u, v) => {
    const T = curves[0](u), R = curves[1](v), B = curves[2](u), L = curves[3](v);
    return [(1 - v) * T[0] + v * B[0] + (1 - u) * L[0] + u * R[0] - u, (1 - v) * T[1] + v * B[1] + (1 - u) * L[1] + u * R[1] - v];
  };
  return {
    ok: ripConvex(area.c),
    m,
    mi: ripInvert(m),
    curves,
    flat,
    map: (u, v) => { const f = flat(u, v); return ripProject(m, f[0], f[1]); },
    edge: (k, t) => { const f = curves[k](t); return ripProject(m, f[0], f[1]); },
  };
}

// The area's outline in image px, clockwise from the top-left corner, n points per edge.
function ripOutline(g, n = 32) {
  const pts = [];
  for (let i = 0; i < n; i++) pts.push(g.edge(0, i / n));
  for (let i = 0; i < n; i++) pts.push(g.edge(1, i / n));
  for (let i = n; i > 0; i--) pts.push(g.edge(2, i / n));
  for (let i = n; i > 0; i--) pts.push(g.edge(3, i / n));
  return pts;
}
function ripPolyHas(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function ripInside(area, x, y) {
  const g = ripGeo(area);
  return ripPolyHas(g.ok ? ripOutline(g, 16) : area.c, x, y);
}

/* ---------- output size */
// Auto: the longer of top / bottom by the longer of left / right, measured along the curves, so the
// best-resolved part of the photo keeps every pixel.
function ripAutoSize(area, g) {
  g = g || ripGeo(area);
  let len;
  if (g.m) {
    len = (k) => {
      let s = 0, p = g.edge(k, 0);
      for (let i = 1; i <= 64; i++) { const q = g.edge(k, i / 64); s += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
      return s;
    };
  } else {
    len = (k) => { const [a, b] = RIP_EDGES[k].map((i) => area.c[i]); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  }
  const side = (v) => clamp(Math.round(Number.isFinite(v) ? v : 1), 1, MAX_SIDE);
  return { w: side(Math.max(len(0), len(2))), h: side(Math.max(len(1), len(3))) };
}
const ripSize = (area, g) => (area.w > 0 && area.h > 0 ? { w: area.w, h: area.h } : ripAutoSize(area, g));

/* ---------- placing and following transforms */
// Four clicked points in any order -> top-left first (smallest x + y), then clockwise.
function ripSortCorners(pts) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const s = pts.slice().sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
  let k = 0;
  for (let i = 1; i < s.length; i++) if (s[i][0] + s[i][1] < s[k][0] + s[k][1]) k = i;
  return s.map((_, j) => s[(k + j) % s.length].slice());
}

// The area after its image went through a Transform step: pt maps image points (any of the steps is
// affine, so bends, being in flat space, stay as they are). perm relabels the corners so the texture
// turns or flips the way the image did; the bends move to their new edges with it.
function ripMapArea(a, pt, perm) {
  const c = a.c.map((p) => pt(p[0], p[1]));
  if (!perm || perm.every((v, i) => v === i)) return { c, e: a.e.map((l) => l.map((b) => ({ ...b }))), w: a.w, h: a.h };
  const inv = [];
  perm.forEach((old, j) => { inv[old] = j; });
  // The square's symmetry taking each old corner to its new place.
  const A = RIP_UNIT[inv[0]], B = RIP_UNIT[inv[1]], D = RIP_UNIT[inv[3]];
  const sym = (u, v) => [A[0] + u * (B[0] - A[0]) + v * (D[0] - A[0]), A[1] + u * (B[1] - A[1]) + v * (D[1] - A[1])];
  const e = [[], [], [], []];
  let swap = false;
  a.e.forEach((list, k) => {
    const s = inv[RIP_EDGES[k][0]], f = inv[RIP_EDGES[k][1]];
    const k2 = RIP_EDGES.findIndex(([p, q]) => (p === s && q === f) || (p === f && q === s));
    if (k === 0) swap = k2 === 1 || k2 === 3;
    const rev = RIP_EDGES[k2][0] !== s;
    for (const b of list) { const [u, v] = sym(b.u, b.v); e[k2].push({ t: rev ? 1 - b.t : b.t, u, v }); }
  });
  for (const l of e) l.sort((p, q) => p.t - q.t);
  return { c: perm.map((i) => c[i]), e, w: swap ? a.h : a.w, h: swap ? a.w : a.h };
}
// All areas through a Transform step; areas left entirely outside the new w × h image are dropped.
function ripFollow(areas, pt, perm, w, h) {
  return areas.map((a) => ripMapArea(a, pt, perm)).filter((a) => {
    const g = ripGeo(a), pts = g.ok ? ripOutline(g, 8) : a.c;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return Math.max(...xs) > 0 && Math.min(...xs) < w && Math.max(...ys) > 0 && Math.min(...ys) < h;
  });
}

/* ---------- extracting */
// The area as a new W × H image. Each output pixel is found in the photo through the patch. Where the
// photo is enlarged a bicubic sample is taken; where it is shrunk, a grid of bilinear samples spread
// over the pixel's footprint (up to maxN per side) is averaged, so detail doesn't alias. Samples are
// premultiplied, so transparent pixels don't bleed their color; points off the photo are transparent.
function ripArea(img, area, W, H, maxN = 8) {
  const g = ripGeo(area);
  if (!g.ok) throw new Error('the area\'s corners must make a 4-sided shape that doesn\'t cross itself');
  checkSize(W, H);
  const m = g.m, C = g.curves, sw = img.w, sh = img.h, sd = img.d;
  // Top and bottom curves per column (one extra on each side for the footprint).
  const cols = new Float64Array((W + 2) * 4);
  for (let x = -1; x <= W; x++) {
    const u = (x + 0.5) / W, t = C[0](u), b = C[2](u), o = (x + 1) * 4;
    cols[o] = t[0]; cols[o + 1] = t[1]; cols[o + 2] = b[0]; cols[o + 3] = b[1];
  }
  const row = (y, arr) => {
    const v = (y + 0.5) / H, l = C[3](v), r = C[1](v);
    for (let x = -1; x <= W; x++) {
      const u = (x + 0.5) / W, o = (x + 1) * 4;
      const fu = (1 - v) * cols[o] + v * cols[o + 2] + (1 - u) * l[0] + u * r[0] - u;
      const fv = (1 - v) * cols[o + 1] + v * cols[o + 3] + (1 - u) * l[1] + u * r[1] - v;
      const w = m[6] * fu + m[7] * fv + m[8], q = (x + 1) * 2;
      arr[q] = (m[0] * fu + m[1] * fv + m[2]) / w;
      arr[q + 1] = (m[3] * fu + m[4] * fv + m[5]) / w;
    }
  };

  const acc = new Float64Array(4), wx = new Float64Array(4), wy = new Float64Array(4);
  // Adds pixel (ix, iy), premultiplied, times k. Taps past the border repeat the edge pixel.
  const tap = (ix, iy, k) => {
    ix = ix < 0 ? 0 : ix >= sw ? sw - 1 : ix;
    iy = iy < 0 ? 0 : iy >= sh ? sh - 1 : iy;
    const i = (iy * sw + ix) * 4, a = sd[i + 3] * k, p = a / 255;
    acc[0] += sd[i] * p; acc[1] += sd[i + 1] * p; acc[2] += sd[i + 2] * p; acc[3] += a;
  };
  const inside = (x, y) => x >= 0 && y >= 0 && x <= sw && y <= sh;
  const bilinear = (x, y, k) => {
    if (!inside(x, y)) return;
    x -= 0.5; y -= 0.5;
    const x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
    tap(x0, y0, (1 - tx) * (1 - ty) * k); tap(x0 + 1, y0, tx * (1 - ty) * k);
    tap(x0, y0 + 1, (1 - tx) * ty * k); tap(x0 + 1, y0 + 1, tx * ty * k);
  };
  const cr = (t, w) => {   // Catmull-Rom weights
    const t2 = t * t, t3 = t2 * t;
    w[0] = (-t3 + 2 * t2 - t) / 2; w[1] = (3 * t3 - 5 * t2 + 2) / 2; w[2] = (-3 * t3 + 4 * t2 + t) / 2; w[3] = (t3 - t2) / 2;
  };
  const bicubic = (x, y) => {
    if (!inside(x, y)) return;
    x -= 0.5; y -= 0.5;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    cr(x - x0, wx); cr(y - y0, wy);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) tap(x0 - 1 + i, y0 - 1 + j, wx[i] * wy[j]);
  };

  const out = newImg(W, H), d = out.d;
  let prev = new Float64Array((W + 2) * 2), cur = new Float64Array((W + 2) * 2), next = new Float64Array((W + 2) * 2);
  row(-1, prev); row(0, cur);
  for (let y = 0; y < H; y++) {
    row(y + 1, next);
    for (let x = 0; x < W; x++) {
      const q = (x + 1) * 2, sx = cur[q], sy = cur[q + 1];
      // How far one output pixel reaches in the photo, across and down.
      const ax = (cur[q + 2] - cur[q - 2]) / 2, ay = (cur[q + 3] - cur[q - 1]) / 2;
      const bx = (next[q] - prev[q]) / 2, by = (next[q + 1] - prev[q + 1]) / 2;
      const nx = clamp(Math.ceil(Math.hypot(ax, ay) - 0.3), 1, maxN), ny = clamp(Math.ceil(Math.hypot(bx, by) - 0.3), 1, maxN);
      acc[0] = acc[1] = acc[2] = acc[3] = 0;
      if (!Number.isFinite(sx + sy)) { /* off the map: stays transparent */ } else if (nx === 1 && ny === 1) bicubic(sx, sy);
      else {
        const k = 1 / (nx * ny);
        for (let j = 0; j < ny; j++) {
          const fv = (j + 0.5) / ny - 0.5;
          for (let i = 0; i < nx; i++) {
            const fu = (i + 0.5) / nx - 0.5;
            bilinear(sx + fu * ax + fv * bx, sy + fu * ay + fv * by, k);
          }
        }
      }
      const a = acc[3];
      if (a < 0.5) continue;
      const o = (y * W + x) * 4, inv = 255 / a;
      d[o] = acc[0] * inv; d[o + 1] = acc[1] * inv; d[o + 2] = acc[2] * inv; d[o + 3] = a;
    }
    const t = prev; prev = cur; cur = next; next = t;
  }
  return out;
}
