'use strict';
// Ambient occlusion baked into its own greyscale texture.
//
// The gradient atlas UVs overlap on purpose, so the AO map gets a second UV
// set: the model is cut into nearly flat charts, each chart is projected onto
// its own plane, and the charts are packed side by side at one texel density.
// Every covered texel then casts rays over the hemisphere above its face; the
// share that hits nearby geometry darkens it.

var GA = GA || {};

GA.ao = (() => {
  // interface AOSettings {
  //   enabled: boolean;
  //   /** How strongly the map darkens, 0..1. A material setting: it needs no rebake. */
  //   strength: number;
  //   /** How far rays reach, as a fraction of the model's diagonal. */
  //   distance: number;
  //   /** Rays per texel. */
  //   samples: number;
  //   /** Treat the floor under the model as an occluder. */
  //   ground: boolean;
  //   /** Each object is only shaded by itself: for parts that move, such as wheels. */
  //   perObject: boolean;
  //   /** Width and height of the AO texture in pixels. */
  //   size: number;
  // }

  const DEFAULT_AO = {
    enabled: false,
    strength: 1,
    distance: 0.25,
    samples: 32,
    ground: true,
    perObject: false,
    size: 512,
  };

  /** Identifies a bake: two settings with the same key give the same map. */
  const aoKey = (s) => `${s.size}|${s.samples}|${s.distance}|${s.ground}|${s.perObject}`;

  // ---- Bounding volume hierarchy over the model's triangles -----------------

  // interface BVH {
  //   min: Float32Array; // 3 per node
  //   max: Float32Array;
  //   /** Inner node: left child. Leaf: first entry in `tris`. */
  //   a: Int32Array;
  //   /** Inner node: right child. Leaf: minus the triangle count. */
  //   b: Int32Array;
  //   tris: Uint32Array;
  // }

  const bvhCache = new WeakMap();

  function buildBVH(pos, count) {
    const cent = new Float32Array(count * 3);
    for (let t = 0; t < count; t++) {
      const o = t * 9;
      cent[t * 3] = (pos[o] + pos[o + 3] + pos[o + 6]) / 3;
      cent[t * 3 + 1] = (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3;
      cent[t * 3 + 2] = (pos[o + 2] + pos[o + 5] + pos[o + 8]) / 3;
    }
    const tris = new Uint32Array(count);
    for (let t = 0; t < count; t++) tris[t] = t;
    const maxNodes = Math.max(1, count * 2);
    const min = new Float32Array(maxNodes * 3);
    const max = new Float32Array(maxNodes * 3);
    const a = new Int32Array(maxNodes);
    const b = new Int32Array(maxNodes);
    let nodes = 0;

    const build = (start, end) => {
      const node = nodes++;
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      const clo = [Infinity, Infinity, Infinity];
      const chi = [-Infinity, -Infinity, -Infinity];
      for (let i = start; i < end; i++) {
        const t = tris[i];
        for (let k = 0; k < 9; k++) {
          const v = pos[t * 9 + k];
          if (v < lo[k % 3]) lo[k % 3] = v;
          if (v > hi[k % 3]) hi[k % 3] = v;
        }
        for (let k = 0; k < 3; k++) {
          const c = cent[t * 3 + k];
          if (c < clo[k]) clo[k] = c;
          if (c > chi[k]) chi[k] = c;
        }
      }
      min.set(lo, node * 3);
      max.set(hi, node * 3);
      if (end - start <= 4) {
        a[node] = start;
        b[node] = -(end - start);
        return node;
      }
      let axis = 0;
      if (chi[1] - clo[1] > chi[axis] - clo[axis]) axis = 1;
      if (chi[2] - clo[2] > chi[axis] - clo[axis]) axis = 2;
      const mid = (clo[axis] + chi[axis]) / 2;
      let i = start;
      let j = end - 1;
      while (i <= j) {
        if (cent[tris[i] * 3 + axis] < mid) {
          i++;
        } else {
          const swap = tris[i];
          tris[i] = tris[j];
          tris[j] = swap;
          j--;
        }
      }
      // All centroids on one side (stacked triangles): split the list in half instead.
      if (i === start || i === end) i = (start + end) >> 1;
      const left = build(start, i);
      const right = build(i, end);
      a[node] = left;
      b[node] = right;
      return node;
    };
    build(0, count);
    return { min, max, a, b, tris };
  }

  const stack = new Int32Array(128);

  /** Distance to the nearest triangle hit within `limit`, or `limit` when nothing is hit. */
  function trace(
    bvh, pos,
    ox, oy, oz,
    dx, dy, dz,
    limit, only, faceMesh,
  ) {
    // A zero component would turn the slab test into 0 × Infinity.
    if (Math.abs(dx) < 1e-12) dx = 1e-12;
    if (Math.abs(dy) < 1e-12) dy = 1e-12;
    if (Math.abs(dz) < 1e-12) dz = 1e-12;
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    const { min, max, a, b, tris } = bvh;
    let best = limit;
    let sp = 0;
    stack[sp++] = 0;
    while (sp > 0) {
      const node = stack[--sp];
      const n3 = node * 3;
      let t0 = (min[n3] - ox) * ix, t1 = (max[n3] - ox) * ix;
      let near = t0 < t1 ? t0 : t1, far = t0 < t1 ? t1 : t0;
      t0 = (min[n3 + 1] - oy) * iy;
      t1 = (max[n3 + 1] - oy) * iy;
      if (t0 > t1) { const s = t0; t0 = t1; t1 = s; }
      if (t0 > near) near = t0;
      if (t1 < far) far = t1;
      t0 = (min[n3 + 2] - oz) * iz;
      t1 = (max[n3 + 2] - oz) * iz;
      if (t0 > t1) { const s = t0; t0 = t1; t1 = s; }
      if (t0 > near) near = t0;
      if (t1 < far) far = t1;
      if (far < 0 || near > far || near > best) continue;

      if (b[node] >= 0) {
        if (sp + 2 > stack.length) continue;
        stack[sp++] = a[node];
        stack[sp++] = b[node];
        continue;
      }
      const first = a[node];
      const end = first - b[node];
      for (let i = first; i < end; i++) {
        const t = tris[i];
        if (only >= 0 && faceMesh[t] !== only) continue;
        const o = t * 9;
        // Möller–Trumbore, both sides of the triangle count.
        const e1x = pos[o + 3] - pos[o], e1y = pos[o + 4] - pos[o + 1], e1z = pos[o + 5] - pos[o + 2];
        const e2x = pos[o + 6] - pos[o], e2y = pos[o + 7] - pos[o + 1], e2z = pos[o + 8] - pos[o + 2];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-14 && det < 1e-14) continue;
        const inv = 1 / det;
        const sx = ox - pos[o], sy = oy - pos[o + 1], sz = oz - pos[o + 2];
        const u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const hit = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (hit > 0 && hit < best) best = hit;
      }
    }
    return best;
  }

  /** Evenly spread, cosine-weighted directions over the hemisphere around +Z. */
  function hemisphere(count) {
    const dirs = new Float32Array(count * 3);
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt((i + 0.5) / count);
      const phi = i * golden;
      dirs[i * 3] = r * Math.cos(phi);
      dirs[i * 3 + 1] = r * Math.sin(phi);
      dirs[i * 3 + 2] = Math.sqrt(Math.max(0, 1 - r * r));
    }
    return dirs;
  }

  // ---- Second UV set: flat charts, packed -----------------------------------

  // interface Unwrap {
  //   size: number;
  //   /** Position of every face corner in the AO texture, in pixels (x right, y down). */
  //   uv: Float32Array;
  //   charts: number;
  //   /** Texels per world unit. */
  //   density: number;
  // }

  /** Faces join a chart while their normal stays within this angle of the chart's first face. */
  const CHART_ANGLE = 35;

  /** Cut the model into nearly flat charts and pack them into a square texture. */
  function unwrapForAO(model, size) {
    const { positions: pos, faceCount, faceMesh, bounds } = model;
    const extent = bounds.max.distanceTo(bounds.min) || 1;
    const quant = 1 / (extent * 1e-5);

    // Weld corners by position (per object) to find which faces share an edge.
    const ids = new Int32Array(faceCount * 3);
    const idOf = new Map();
    for (let f = 0; f < faceCount; f++) {
      for (let k = 0; k < 3; k++) {
        const o = (f * 3 + k) * 3;
        const key = `${faceMesh[f]}:${Math.round(pos[o] * quant)},${Math.round(pos[o + 1] * quant)},${Math.round(pos[o + 2] * quant)}`;
        let id = idOf.get(key);
        if (id === undefined) {
          id = idOf.size;
          idOf.set(key, id);
        }
        ids[f * 3 + k] = id;
      }
    }
    const neighbor = new Int32Array(faceCount * 3).fill(-1);
    const edgeOwner = new Map();
    const stride = idOf.size + 1;
    for (let f = 0; f < faceCount; f++) {
      for (let k = 0; k < 3; k++) {
        const a = ids[f * 3 + k];
        const b = ids[f * 3 + ((k + 1) % 3)];
        const key = a < b ? a * stride + b : b * stride + a;
        const other = edgeOwner.get(key);
        if (other === undefined) {
          edgeOwner.set(key, f * 3 + k);
        } else if (neighbor[other] < 0) {
          neighbor[other] = f;
          neighbor[f * 3 + k] = Math.floor(other / 3);
        }
      }
    }

    const normal = new Float32Array(faceCount * 3);
    const flat = new Uint8Array(faceCount);
    for (let f = 0; f < faceCount; f++) {
      const o = f * 9;
      const e1x = pos[o + 3] - pos[o], e1y = pos[o + 4] - pos[o + 1], e1z = pos[o + 5] - pos[o + 2];
      const e2x = pos[o + 6] - pos[o], e2y = pos[o + 7] - pos[o + 1], e2z = pos[o + 8] - pos[o + 2];
      const x = e1y * e2z - e1z * e2y, y = e1z * e2x - e1x * e2z, z = e1x * e2y - e1y * e2x;
      const length = Math.hypot(x, y, z);
      if (length < 1e-20) {
        flat[f] = 1;
        continue;
      }
      normal[f * 3] = x / length;
      normal[f * 3 + 1] = y / length;
      normal[f * 3 + 2] = z / length;
    }

    // Grow charts across shared edges.
    const chartOf = new Int32Array(faceCount).fill(-1);
    const limit = Math.cos((CHART_ANGLE * Math.PI) / 180);
    const seeds = [];
    const queue = [];
    for (let seed = 0; seed < faceCount; seed++) {
      if (chartOf[seed] >= 0 || flat[seed]) continue;
      const chart = seeds.length;
      seeds.push(seed);
      chartOf[seed] = chart;
      queue.length = 0;
      queue.push(seed);
      const sx = normal[seed * 3], sy = normal[seed * 3 + 1], sz = normal[seed * 3 + 2];
      while (queue.length) {
        const f = queue.pop();
        for (let k = 0; k < 3; k++) {
          const g = neighbor[f * 3 + k];
          if (g < 0 || chartOf[g] >= 0 || flat[g]) continue;
          if (normal[g * 3] * sx + normal[g * 3 + 1] * sy + normal[g * 3 + 2] * sz < limit) continue;
          chartOf[g] = chart;
          queue.push(g);
        }
      }
    }

    // Project every chart onto the plane of its first face.
    const local = new Float32Array(faceCount * 6);
    const count = seeds.length;
    const minX = new Float32Array(count).fill(Infinity), minY = new Float32Array(count).fill(Infinity);
    const maxX = new Float32Array(count).fill(-Infinity), maxY = new Float32Array(count).fill(-Infinity);
    const frame = new Float32Array(count * 6);
    seeds.forEach((seed, c) => {
      const nx = normal[seed * 3], ny = normal[seed * 3 + 1], nz = normal[seed * 3 + 2];
      let tx, ty, tz;
      if (Math.abs(ny) < 0.99) {
        tx = nz; ty = 0; tz = -nx;
      } else {
        // Nearly vertical normal: start from X and remove what is not in the plane.
        const d = nx;
        tx = 1 - nx * d; ty = -ny * d; tz = -nz * d;
      }
      const tl = Math.hypot(tx, ty, tz);
      tx /= tl; ty /= tl; tz /= tl;
      frame.set([tx, ty, tz, ny * tz - nz * ty, nz * tx - nx * tz, nx * ty - ny * tx], c * 6);
    });
    for (let f = 0; f < faceCount; f++) {
      const c = chartOf[f];
      if (c < 0) continue;
      for (let k = 0; k < 3; k++) {
        const o = (f * 3 + k) * 3;
        const x = pos[o] * frame[c * 6] + pos[o + 1] * frame[c * 6 + 1] + pos[o + 2] * frame[c * 6 + 2];
        const y = pos[o] * frame[c * 6 + 3] + pos[o + 1] * frame[c * 6 + 4] + pos[o + 2] * frame[c * 6 + 5];
        local[(f * 3 + k) * 2] = x;
        local[(f * 3 + k) * 2 + 1] = y;
        if (x < minX[c]) minX[c] = x;
        if (x > maxX[c]) maxX[c] = x;
        if (y < minY[c]) minY[c] = y;
        if (y > maxY[c]) maxY[c] = y;
      }
    }

    // Lay charts on their long side and pack them on shelves, tallest first, at
    // the largest texel density that still fits.
    const turned = new Uint8Array(count);
    const w = new Float32Array(count), h = new Float32Array(count);
    for (let c = 0; c < count; c++) {
      const cw = maxX[c] - minX[c], ch = maxY[c] - minY[c];
      turned[c] = ch > cw ? 1 : 0;
      w[c] = Math.max(cw, ch);
      h[c] = Math.min(cw, ch);
    }
    const order = Array.from({ length: count }, (_, c) => c).sort((a, b) => h[b] - h[a] || w[b] - w[a]);
    const pad = Math.max(2, Math.round(size / 128));
    const rectX = new Float32Array(count), rectY = new Float32Array(count);
    const pack = (density) => {
      let x = 0, y = 0, shelf = 0;
      for (const c of order) {
        const pw = Math.max(1, Math.ceil(w[c] * density)) + pad;
        const ph = Math.max(1, Math.ceil(h[c] * density)) + pad;
        if (pw > size) return false;
        if (x + pw > size) {
          y += shelf;
          x = 0;
          shelf = 0;
        }
        if (y + ph > size) return false;
        rectX[c] = x;
        rectY[c] = y;
        x += pw;
        if (ph > shelf) shelf = ph;
      }
      return true;
    };
    let low = 0;
    let high = 1;
    let widest = 1e-9;
    for (let c = 0; c < count; c++) if (w[c] > widest) widest = w[c];
    high = size / widest;
    for (let i = 0; i < 28; i++) {
      const mid = (low + high) / 2;
      if (pack(mid)) low = mid;
      else high = mid;
    }
    const density = low;
    if (!count || !pack(density)) {
      throw new Error('The model has too many separate surfaces to fit an AO map of this size. Choose a larger map.');
    }

    const uv = new Float32Array(faceCount * 6).fill(0.5);
    for (let f = 0; f < faceCount; f++) {
      const c = chartOf[f];
      if (c < 0) continue;
      for (let k = 0; k < 3; k++) {
        const i = (f * 3 + k) * 2;
        const x = (local[i] - minX[c]) * density;
        const y = (local[i + 1] - minY[c]) * density;
        uv[i] = rectX[c] + pad / 2 + (turned[c] ? y : x);
        uv[i + 1] = rectY[c] + pad / 2 + (turned[c] ? x : y);
      }
    }
    return { size, uv, charts: count, density };
  }

  // ---- The bake -----------------------------------------------------------

  /**
   * Bake the AO map: one byte per texel, 255 = open, 0 = fully occluded.
   * Runs in slices so the page stays responsive. Resolves to null when cancelled.
   */
  async function bakeAOMap(
    model,
    settings,
    unwrap,
    onProgress,
    cancelled,
  ) {
    const { positions: pos, faceCount, faceMesh, bounds } = model;
    let bvh = bvhCache.get(model);
    if (!bvh) {
      bvh = buildBVH(pos, faceCount);
      bvhCache.set(model, bvh);
    }
    const size = unwrap.size;
    const uv = unwrap.uv;
    const extent = bounds.max.distanceTo(bounds.min) || 1;
    const reach = Math.max(1e-6, settings.distance * extent);
    const bias = extent * 1e-4;
    const groundY = bounds.min.y - bias * 2;

    // Which face each texel belongs to. A texel whose center lies inside a
    // triangle wins over one that the triangle merely touches.
    const cover = new Uint8Array(size * size);
    const texFace = new Int32Array(size * size);
    const texA = new Float32Array(size * size);
    const texB = new Float32Array(size * size);
    for (let f = 0; f < faceCount; f++) {
      const i = f * 6;
      const ax = uv[i], ay = uv[i + 1], bx = uv[i + 2], by = uv[i + 3], cx = uv[i + 4], cy = uv[i + 5];
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 1e-9) continue;
      const sign = area < 0 ? -1 : 1;
      const lab = Math.hypot(bx - ax, by - ay) || 1, lbc = Math.hypot(cx - bx, cy - by) || 1, lca = Math.hypot(ax - cx, ay - cy) || 1;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 1)), x1 = Math.min(size - 1, Math.ceil(Math.max(ax, bx, cx) + 1));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 1)), y1 = Math.min(size - 1, Math.ceil(Math.max(ay, by, cy) + 1));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5;
          // Edge functions, positive inside.
          const eab = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) * sign;
          const ebc = ((cx - bx) * (py - by) - (cy - by) * (px - bx)) * sign;
          const eca = ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) * sign;
          const inside = eab >= 0 && ebc >= 0 && eca >= 0;
          if (!inside && (eab / lab < -0.75 || ebc / lbc < -0.75 || eca / lca < -0.75)) continue;
          const level = inside ? 2 : 1;
          const t = y * size + x;
          if (cover[t] >= level) continue;
          cover[t] = level;
          texFace[t] = f;
          // Barycentric weights of corners a and b, pulled back into the triangle.
          let wa = Math.max(0, ebc), wb = Math.max(0, eca);
          const wc = Math.max(0, eab);
          const total = wa + wb + wc || 1;
          wa /= total;
          wb /= total;
          texA[t] = wa;
          texB[t] = wb;
        }
      }
    }
    const texels = [];
    for (let t = 0; t < cover.length; t++) if (cover[t]) texels.push(t);

    const value = new Float32Array(size * size).fill(-1);
    const dirs = hemisphere(settings.samples);
    let sliceStart = performance.now();
    for (let n = 0; n < texels.length; n++) {
      const t = texels[n];
      const f = texFace[t];
      const o = f * 9;
      const wa = texA[t], wb = texB[t], wc = 1 - wa - wb;
      const e1x = pos[o + 3] - pos[o], e1y = pos[o + 4] - pos[o + 1], e1z = pos[o + 5] - pos[o + 2];
      const e2x = pos[o + 6] - pos[o], e2y = pos[o + 7] - pos[o + 1], e2z = pos[o + 8] - pos[o + 2];
      let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      let tx, ty, tz;
      if (Math.abs(ny) < 0.99) {
        tx = nz; ty = 0; tz = -nx;
      } else {
        tx = 0; ty = -nz; tz = ny;
      }
      const tl = Math.hypot(tx, ty, tz);
      tx /= tl; ty /= tl; tz /= tl;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      const ox = pos[o] * wa + pos[o + 3] * wb + pos[o + 6] * wc + nx * bias;
      const oy = pos[o + 1] * wa + pos[o + 4] * wb + pos[o + 7] * wc + ny * bias;
      const oz = pos[o + 2] * wa + pos[o + 5] * wb + pos[o + 8] * wc + nz * bias;
      const only = settings.perObject ? faceMesh[f] : -1;
      let blocked = 0;
      for (let i = 0; i < settings.samples; i++) {
        const lx = dirs[i * 3], ly = dirs[i * 3 + 1], lz = dirs[i * 3 + 2];
        const dx = tx * lx + bx * ly + nx * lz;
        const dy = ty * lx + by * ly + ny * lz;
        const dz = tz * lx + bz * ly + nz * lz;
        let limit = reach;
        if (settings.ground && dy < -1e-9) {
          const floor = (groundY - oy) / dy;
          if (floor < limit) limit = Math.max(0, floor);
        }
        const hit = trace(bvh, pos, ox, oy, oz, dx, dy, dz, limit, only, faceMesh);
        // Nearer occluders darken more; anything at the full reach does not count.
        blocked += 1 - hit / reach;
      }
      value[t] = 1 - blocked / settings.samples;

      if ((n & 63) === 63 && performance.now() - sliceStart > 24) {
        onProgress(Math.floor((n / texels.length) * 100));
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (cancelled()) return null;
        sliceStart = performance.now();
      }
    }

    // Grow every chart a few texels into the gutter around it, so that smooth
    // sampling at a chart's edge never picks up empty texels.
    const rounds = Math.max(2, Math.round(size / 128));
    let current = value;
    for (let r = 0; r < rounds; r++) {
      const next = current.slice();
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const t = y * size + x;
          if (current[t] >= 0) continue;
          let sum = 0;
          let found = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const yy = y + dy;
            if (yy < 0 || yy >= size) continue;
            for (let dx = -1; dx <= 1; dx++) {
              const xx = x + dx;
              if (xx < 0 || xx >= size) continue;
              const v = current[yy * size + xx];
              if (v >= 0) {
                sum += v;
                found++;
              }
            }
          }
          if (found) next[t] = sum / found;
        }
      }
      current = next;
    }

    const out = new Uint8ClampedArray(size * size);
    for (let t = 0; t < out.length; t++) out[t] = current[t] < 0 ? 255 : Math.round(current[t] * 255);
    return cancelled() ? null : out;
  }

  return {
    DEFAULT_AO, aoKey, unwrapForAO, bakeAOMap,
  };
})();
