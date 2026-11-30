'use strict';
// Triangle, vertex and split-vertex counts of a mesh.

const _h = new Int32Array(12);
function hashN(n) {   // 53-bit hash of _h[0..n) — collisions are astronomically rare at mesh sizes
  let a = 0x811c9dc5 | 0, b = 0x9747b28c | 0;
  for (let i = 0; i < n; i++) { const v = _h[i]; a = Math.imul(a ^ v, 16777619); b = Math.imul(b ^ v, 0x5bd1e995); b ^= b >>> 13; }
  return (a >>> 0) * 2097152 + ((b >>> 0) & 2097151);
}
function meshStats(g) {
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, col = g.attributes.color;
  if (!g.boundingBox) g.computeBoundingBox();
  const k = 1e6 / (g.boundingBox.getSize(new THREE.Vector3()).length() || 1);
  const n = pos.count, P = new Set(), S = new Set(), R = Math.round;
  for (let i = 0; i < n; i++) {
    _h[0] = R(pos.getX(i) * k); _h[1] = R(pos.getY(i) * k); _h[2] = R(pos.getZ(i) * k);
    P.add(hashN(3));
    let c = 3;
    if (nor) { _h[c++] = R(nor.getX(i) * 1e4); _h[c++] = R(nor.getY(i) * 1e4); _h[c++] = R(nor.getZ(i) * 1e4); }
    if (uv) { _h[c++] = R(uv.getX(i) * 1e5); _h[c++] = R(uv.getY(i) * 1e5); }
    if (col) { _h[c++] = R(col.getX(i) * 1e3); _h[c++] = R(col.getY(i) * 1e3); _h[c++] = R(col.getZ(i) * 1e3); }
    S.add(hashN(c));
  }
  return { tris: Math.floor((g.index ? g.index.count : n) / 3), verts: P.size, split: S.size, buffer: n };
}
