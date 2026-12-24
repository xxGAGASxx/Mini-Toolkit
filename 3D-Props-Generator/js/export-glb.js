/* Binary glTF 2.0 writer. Input: the result of PS.compile(). Output: Uint8Array. */
(function () {
'use strict';
const PS = globalThis.PS;

PS.quat = r => { // degrees, R = Rz * Ry * Rx
  const [x, y, z] = r.map(v => v * Math.PI / 360), cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  return [sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz];
};

PS.writeGLB = model => {
  const { root, materials, colors } = model, bin = [], views = [], acc = [], meshes = [], nodes = [];
  let size = 0, needStrength = false;
  const view = (arr, target) => {
    const u8 = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - u8.length % 4) % 4;
    views.push({ buffer: 0, byteOffset: size, byteLength: u8.length, target }); bin.push(u8); if (pad) bin.push(new Uint8Array(pad)); size += u8.length + pad;
    return views.length - 1;
  };
  const names = Object.keys(materials);
  const mats = names.map(k => {
    const m = materials[k], out = { name: m.name, pbrMetallicRoughness: { baseColorFactor: [...m.base.map(x => +x.toFixed(5)), 1], metallicFactor: m.metal, roughnessFactor: m.rough } };
    if (m.glow) {
      const t = Math.max(1, ...m.glow); out.emissiveFactor = m.glow.map(x => +(x / t).toFixed(5));
      if (t > 1.001) { needStrength = true; out.extensions = { KHR_materials_emissive_strength: { emissiveStrength: +t.toFixed(4) } }; }
    }
    return out;
  });
  const mesh = n => {
    const groups = {}; for (const f of n.faces) (groups[f.s] = groups[f.s] || []).push(f);
    const primitives = Object.keys(groups).map(s => {
      const g = PS.indexed(groups[s], colors), count = g.pos.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      const pos = new Float32Array(g.pos); for (let i = 0; i < pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], pos[i]); hi[k] = Math.max(hi[k], pos[i]); }
      acc.push({ bufferView: view(pos, 34962), componentType: 5126, count, type: 'VEC3', min: lo, max: hi });
      const nor = new Float32Array(g.nor); for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
      acc.push({ bufferView: view(nor, 34962), componentType: 5126, count, type: 'VEC3' });
      const at = { POSITION: acc.length - 2, NORMAL: acc.length - 1 };
      if (g.col.length) { // linear RGBA, 16-bit normalised
        const c = new Uint16Array(count * 4); for (let i = 0; i < count; i++) { for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.round(PS.clamp(g.col[i * 3 + k], 0, 1) * 65535); c[i * 4 + 3] = 65535; }
        acc.push({ bufferView: view(c, 34962), componentType: 5123, normalized: true, count, type: 'VEC4' }); at.COLOR_0 = acc.length - 1;
      }
      const idx = count < 65535 ? new Uint16Array(g.idx) : new Uint32Array(g.idx);
      acc.push({ bufferView: view(idx, 34963), componentType: count < 65535 ? 5123 : 5125, count: g.idx.length, type: 'SCALAR' });
      return { attributes: at, indices: acc.length - 1, material: names.indexOf(s) };
    });
    meshes.push({ name: n.name, primitives }); return meshes.length - 1;
  };
  const node = n => {
    const o = { name: n.name }, i = nodes.push(o) - 1;
    if (n.at.some(x => x)) o.translation = n.at.slice();
    if (n.rot.some(x => x)) o.rotation = PS.quat(n.rot);
    if (n.faces.length) o.mesh = mesh(n);
    if (n.kids.length) o.children = n.kids.map(node);
    return i;
  };
  const top = node(root);
  const json = { asset: { version: '2.0', generator: 'Propsmith' }, scene: 0, scenes: [{ nodes: [top] }], nodes, meshes, materials: mats, accessors: acc, bufferViews: views, buffers: [{ byteLength: size }] };
  if (needStrength) json.extensionsUsed = ['KHR_materials_emissive_strength'];
  let txt = new TextEncoder().encode(JSON.stringify(json)); const jp = (4 - txt.length % 4) % 4;
  const out = new Uint8Array(12 + 8 + txt.length + jp + 8 + size), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);
  dv.setUint32(12, txt.length + jp, true); dv.setUint32(16, 0x4E4F534A, true); out.set(txt, 20); out.fill(32, 20 + txt.length, 20 + txt.length + jp);
  let p = 20 + txt.length + jp; dv.setUint32(p, size, true); dv.setUint32(p + 4, 0x004E4942, true); p += 8;
  for (const b of bin) { out.set(b, p); p += b.length; }
  return out;
};
})();
