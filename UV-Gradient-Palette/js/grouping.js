'use strict';
// Automatic face grouping: by source material, by object, by connected
// island, or by normal angle (flood fill across edges flatter than a threshold).

var GA = GA || {};

GA.grouping = (() => {
  // type GroupMode = 'material' | 'object' | 'island' | 'angle';

  // interface Grouping {
  //   /** Group index per face. */
  //   faceGroup: Int32Array;
  //   names: string[];
  //   /** Dominant source material per group. */
  //   material: number[];
  // }

  class UnionFind {
    parent;
    constructor(n) {
      this.parent = new Int32Array(n);
      for (let i = 0; i < n; i++) this.parent[i] = i;
    }
    find(i) {
      const p = this.parent;
      while (p[i] !== i) {
        p[i] = p[p[i]];
        i = p[i];
      }
      return i;
    }
    union(a, b) {
      const ra = this.find(a);
      const rb = this.find(b);
      if (ra !== rb) this.parent[rb] = ra;
    }
  }

  /** Welded vertex id per face corner. Welding never crosses a mesh or material. */
  function weld(model) {
    const { positions, faceCount, faceMesh, faceMaterial, bounds } = model;
    const size = bounds.max.distanceTo(bounds.min) || 1;
    const inv = 1 / (size * 1e-5);
    const ids = new Int32Array(faceCount * 3);
    const map = new Map();
    for (let f = 0; f < faceCount; f++) {
      const part = faceMesh[f] + ':' + faceMaterial[f] + ':';
      for (let k = 0; k < 3; k++) {
        const o = (f * 3 + k) * 3;
        const key =
          part +
          Math.round(positions[o] * inv) + ',' +
          Math.round(positions[o + 1] * inv) + ',' +
          Math.round(positions[o + 2] * inv);
        let id = map.get(key);
        if (id === undefined) {
          id = map.size;
          map.set(key, id);
        }
        ids[f * 3 + k] = id;
      }
    }
    return ids;
  }

  function faceNormals(model) {
    const { positions: p, faceCount } = model;
    const n = new Float32Array(faceCount * 3);
    for (let f = 0; f < faceCount; f++) {
      const o = f * 9;
      const ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2];
      const bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      const len = Math.hypot(x, y, z) || 1;
      n[f * 3] = x / len;
      n[f * 3 + 1] = y / len;
      n[f * 3 + 2] = z / len;
    }
    return n;
  }

  function computeGroups(model, mode, angleDeg) {
    const { faceCount, faceMesh, faceMaterial } = model;
    const raw = new Int32Array(faceCount);

    if (mode === 'material') {
      raw.set(faceMaterial);
    } else if (mode === 'object') {
      raw.set(faceMesh);
    } else {
      const ids = weld(model);
      const uf = new UnionFind(faceCount);
      if (mode === 'island') {
        const firstFace = new Map();
        for (let f = 0; f < faceCount; f++) {
          for (let k = 0; k < 3; k++) {
            const v = ids[f * 3 + k];
            const other = firstFace.get(v);
            if (other === undefined) firstFace.set(v, f);
            else uf.union(other, f);
          }
        }
      } else {
        const normals = faceNormals(model);
        const limit = Math.cos((angleDeg * Math.PI) / 180) - 1e-6;
        const edgeFace = new Map();
        const stride = ids.length + 1;
        for (let f = 0; f < faceCount; f++) {
          for (let k = 0; k < 3; k++) {
            const a = ids[f * 3 + k];
            const b = ids[f * 3 + ((k + 1) % 3)];
            const key = a < b ? a * stride + b : b * stride + a;
            const other = edgeFace.get(key);
            if (other === undefined) {
              edgeFace.set(key, f);
            } else {
              const dot =
                normals[f * 3] * normals[other * 3] +
                normals[f * 3 + 1] * normals[other * 3 + 1] +
                normals[f * 3 + 2] * normals[other * 3 + 2];
              if (dot >= limit) uf.union(other, f);
            }
          }
        }
      }
      for (let f = 0; f < faceCount; f++) raw[f] = uf.find(f);
    }

    // Compact raw ids to 0..n-1 in order of first appearance.
    const remap = new Map();
    const sizes = [];
    const firstFaceOf = [];
    const faceGroup = new Int32Array(faceCount);
    for (let f = 0; f < faceCount; f++) {
      let g = remap.get(raw[f]);
      if (g === undefined) {
        g = remap.size;
        remap.set(raw[f], g);
        sizes.push(0);
        firstFaceOf.push(f);
      }
      sizes[g]++;
      faceGroup[f] = g;
    }

    let order = sizes.map((_, i) => i);
    if (mode === 'island' || mode === 'angle') {
      // Largest surfaces first: they are the ones worth coloring first.
      order.sort((a, b) => sizes[b] - sizes[a] || a - b);
      const rank = new Int32Array(order.length);
      order.forEach((g, i) => (rank[g] = i));
      for (let f = 0; f < faceCount; f++) faceGroup[f] = rank[faceGroup[f]];
    }

    const names = [];
    const material = [];
    order.forEach((g, i) => {
      const f = firstFaceOf[g];
      material.push(faceMaterial[f]);
      if (mode === 'material') names.push(model.materials[faceMaterial[f]].name);
      else if (mode === 'object') names.push(model.meshes[faceMesh[f]].mesh.name || `Object ${i + 1}`);
      else names.push(`${mode === 'island' ? 'Island' : 'Surface'} ${i + 1}`);
    });

    return { faceGroup, names, material };
  }

  return {
    computeGroups,
  };
})();
