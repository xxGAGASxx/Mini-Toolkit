'use strict';
// Camera framing, grid and axes, vertex normal lines, skeleton lines, Z-up.

// Skinned meshes keep the box of the pose they were first measured in; poseVersion goes up whenever bones
// or morph weights move (animation.js), so the next measure uses the pose shown
let poseVersion = 1;
function measurePose(obj) {
  model.root.updateMatrixWorld(true);
  obj.traverse(o => {
    if (o.isSkinnedMesh && o.userData.poseV !== poseVersion) { o.computeBoundingBox(); o.userData.poseV = poseVersion; }
  });
}

function updateBounds() {
  measurePose(model.root);
  model.box = new THREE.Box3().setFromObject(model.root);
  model.diag = model.box.getSize(new THREE.Vector3()).length() || 1;
}
function frame(obj = model?.root, resetDir = false) {
  if (!obj) return;
  measurePose(obj);
  const box = new THREE.Box3().setFromObject(obj);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3()).length() || 1, c = box.getCenter(new THREE.Vector3());
  const fit = Math.min(camera.aspect, 1);
  const dist = size / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / fit * 1.12;
  const dir = resetDir ? new THREE.Vector3(1, 0.65, 1.35) : camera.position.clone().sub(controls.target);
  if (dir.lengthSq() < 1e-12) dir.set(1, 0.65, 1.35);
  controls.target.copy(c);
  camera.position.copy(c).addScaledVector(dir.normalize(), dist);
  controls.update();
  requestRender();
}

let grid = null, axes = null;
function gridSize(d) { const t = d * 1.6, p = 10 ** Math.floor(Math.log10(t)), r = t / p; return (r <= 2 ? 2 : r <= 5 ? 5 : 10) * p; }
function updateGrid() {
  for (const o of [grid, axes]) if (o) { helpers.remove(o); o.geometry.dispose(); o.material.dispose(); }
  grid = axes = null;
  if (state.grid) {
    const size = model ? gridSize(model.diag) : 10, step = size / 20;
    grid = new THREE.GridHelper(size, 20, 0x4a5462, 0x2b313a);
    if (model) {
      const c = model.box.getCenter(new THREE.Vector3());
      grid.position.set(Math.round(c.x / step) * step, model.box.min.y, Math.round(c.z / step) * step);
    }
    axes = new THREE.AxesHelper(size * 0.08);
    for (const o of [grid, axes]) { o.layers.set(1); o.material.toneMapped = false; helpers.add(o); }
  }
  requestRender();
}

function updateNormalHelpers() {
  if (!model) return;
  for (const m of model.meshes) {
    const h = m.userData.nh;
    if (h) { helpers.remove(h); h.geometry.dispose(); h.material.dispose(); delete m.userData.nh; }
  }
  if (state.normals) {
    const size = model.diag * 0.008 * state.nLen;
    for (const m of model.meshes) {
      const h = new VertexNormalsHelper(m, size, 0xffd23f);
      if (m.isSkinnedMesh || m.geometry.morphAttributes.position) { h.update = () => posedNormals(h); h.update(); }
      h.visible = m.visible; h.layers.set(1); h.material.toneMapped = false;
      helpers.add(h); m.userData.nh = h;
    }
  }
  requestRender();
}

// Normal lines of a skinned or morphing mesh in the pose shown: the vertex shader's morph + skinning, on the CPU
// (VertexNormalsHelper draws them on the mesh as modelled)
const _pnK = new THREE.Matrix4(), _pnN = new THREE.Matrix3(), _pnI = new THREE.Matrix4();
function posedNormals(h) {
  const mesh = h.object, g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal;
  mesh.updateMatrixWorld(true);
  const inf = mesh.morphTargetInfluences, mp = g.morphAttributes.position, mn = g.morphAttributes.normal, rel = g.morphTargetsRelative;
  const morphs = mp && inf ? mp.map((a, k) => [inf[k], a, mn?.[k]]).filter(([w]) => w) : [];
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, sk = mesh.isSkinnedMesh && si && sw ? mesh.skeleton : null;
  let K = null;   // per bone: bindMatrixInverse · bone.matrixWorld · boneInverse · bindMatrix, as the shader builds it
  if (sk) {
    K = new Float32Array(sk.bones.length * 16);
    sk.bones.forEach((b, i) => K.set(_pnK.multiplyMatrices(mesh.bindMatrixInverse, b ? b.matrixWorld : _pnI)
      .multiply(sk.boneInverses[i]).multiply(mesh.bindMatrix).elements, i * 16));
  }
  const M = mesh.matrixWorld.elements, N = _pnN.getNormalMatrix(mesh.matrixWorld).elements;
  const out = h.geometry.attributes.position, o = out.array, size = h.size, W = [0, 0, 0, 0], J = [0, 0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    let px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i), nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    if (morphs.length) {
      const bx = rel ? 0 : px, by = rel ? 0 : py, bz = rel ? 0 : pz, cx = rel ? 0 : nx, cy = rel ? 0 : ny, cz = rel ? 0 : nz;
      for (const [w, a, an] of morphs) {
        px += w * (a.getX(i) - bx); py += w * (a.getY(i) - by); pz += w * (a.getZ(i) - bz);
        if (an) { nx += w * (an.getX(i) - cx); ny += w * (an.getY(i) - cy); nz += w * (an.getZ(i) - cz); }
      }
    }
    if (K) {
      W[0] = sw.getX(i); W[1] = sw.getY(i); W[2] = sw.getZ(i); W[3] = sw.getW(i);
      J[0] = si.getX(i); J[1] = si.getY(i); J[2] = si.getZ(i); J[3] = si.getW(i);
      let ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
      for (let c = 0; c < 4; c++) {
        const w = W[c];
        if (!w) continue;
        const e = J[c] * 16;
        ax += w * (K[e] * px + K[e + 4] * py + K[e + 8] * pz + K[e + 12]);
        ay += w * (K[e + 1] * px + K[e + 5] * py + K[e + 9] * pz + K[e + 13]);
        az += w * (K[e + 2] * px + K[e + 6] * py + K[e + 10] * pz + K[e + 14]);
        bx += w * (K[e] * nx + K[e + 4] * ny + K[e + 8] * nz);
        by += w * (K[e + 1] * nx + K[e + 5] * ny + K[e + 9] * nz);
        bz += w * (K[e + 2] * nx + K[e + 6] * ny + K[e + 10] * nz);
      }
      px = ax; py = ay; pz = az; nx = bx; ny = by; nz = bz;
    }
    const x = M[0] * px + M[4] * py + M[8] * pz + M[12], y = M[1] * px + M[5] * py + M[9] * pz + M[13], z = M[2] * px + M[6] * py + M[10] * pz + M[14];
    const qx = N[0] * nx + N[3] * ny + N[6] * nz, qy = N[1] * nx + N[4] * ny + N[7] * nz, qz = N[2] * nx + N[5] * ny + N[8] * nz;
    const s = size / (Math.hypot(qx, qy, qz) || 1), j = i * 6;
    o[j] = x; o[j + 1] = y; o[j + 2] = z; o[j + 3] = x + qx * s; o[j + 4] = y + qy * s; o[j + 5] = z + qz * s;
  }
  out.needsUpdate = true;
}

// skeleton lines, drawn over the model: each bone runs from its parent's joint (white) to its own (pink)
let skelHelper = null;
function removeSkeleton() {
  if (!skelHelper) return;
  helpers.remove(skelHelper); skelHelper.geometry.dispose(); skelHelper.material.dispose();
  skelHelper = null;
  requestRender();
}
function updateSkeleton() {
  removeSkeleton();
  if (state.skeleton && model?.rig.bones) {
    const h = skelHelper = new THREE.SkeletonHelper(model.root), c = h.geometry.attributes.color;
    const joint = new THREE.Color(0xff4fd8), parent = new THREE.Color(0xffffff);
    for (let i = 0; i < c.count; i += 2) { c.setXYZ(i, joint.r, joint.g, joint.b); c.setXYZ(i + 1, parent.r, parent.g, parent.b); }
    h.layers.set(1);
    helpers.add(h);
  }
  requestRender();
}
let nLenQueued = false;
$('#nLen').addEventListener('input', ev => {
  state.nLen = +ev.target.value;
  if (nLenQueued) return;
  nLenQueued = true;
  requestAnimationFrame(() => {
    nLenQueued = false;
    if (!model) return;
    const size = model.diag * 0.008 * state.nLen;
    for (const m of model.meshes) { const h = m.userData.nh; if (h) { h.size = size; h.update(); } }
    requestRender();
  });
});

function applyUp() {
  if (!model) return;
  model.root.rotation.x = state.zUp ? -Math.PI / 2 : 0;
  updateBounds();
  for (const m of model.meshes) m.userData.nh?.update();
  updateGrid();
  renderStats();
  frame(model.root);
}
