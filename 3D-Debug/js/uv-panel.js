'use strict';
// The floating UV layout panel, drawn by a second small WebGL renderer.

const uvc = $('#uvCanvas');
const uvView = { cx: 0.5, cy: 0.5, zoom: 1 };
const uvCache = new Map();
let uvQueued = false;

function buildUVOptions() {
  const sets = ['uv', 'uv1', 'uv2', 'uv3'].filter(s => model?.meshes.some(m => m.geometry.attributes[s]));
  if (!sets.length) sets.push('uv');
  if (!sets.includes(state.uvSet)) state.uvSet = sets[0];
  $('#uvSetSeg').innerHTML = sets.map(s => `<button data-v="${s}">${UV_NAMES[s]}</button>`).join('');
  $('#uvMesh').innerHTML = '<option value="all">All visible meshes</option>' +
    (model ? model.meshes.map((m, i) => `<option value="${i}">${esc(m.userData.label)}</option>`).join('') : '');
  $('#uvBg').value = model?.entries.some(e => e.slots.base.tex) ? 'base' : '';
  uvBgTouched = false;
}
function onUVMesh() {
  const v = $('#uvMesh').value;
  document.querySelectorAll('.mrow').forEach(r => r.classList.toggle('sel', r.dataset.i === v));
  fitUV();
}
$('#uvMesh').addEventListener('change', onUVMesh);
let uvBgTouched = false;
$('#uvBg').addEventListener('change', () => { uvBgTouched = true; scheduleUV(); });
$('#uvClose').addEventListener('click', () => setState('uvPanel', false));

function uvMeshes() {
  if (!model) return [];
  const v = $('#uvMesh').value;
  return v === 'all' || v === '' ? model.meshes.filter(m => m.visible) : [model.meshes[+v]].filter(Boolean);
}
// UVs drawn with a small second WebGL view: Canvas 2D gets very slow past ~50k triangles
const uvR = new THREE.WebGLRenderer({ canvas: uvc, antialias: true });
uvR.setPixelRatio(Math.min(devicePixelRatio, 2));
uvR.setClearColor(0x0b0d10, 1);
const uvScene = new THREE.Scene(), uvCam = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10);
// DoubleSide: the camera is flipped for glTF (V runs down), which reverses the winding
// one background material per displayed channel (data maps show only the channel the shader reads)
const uvBgMats = {};
const uvBgMat = chan => uvBgMats[chan || ''] ??= (() => {
  const m = new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide });
  patchShader(m, false, false, chan);
  return m;
})();
const uvBg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, -2), uvBgMat());
const vSign = () => model?.gltf ? -1 : 1;   // +1: V up (FBX) · −1: V down, image upright (glTF)
const uvGroup = new THREE.Group();
const uvLineMat = new THREE.MeshBasicMaterial({ wireframe: true, toneMapped: false, transparent: true, opacity: 0.85, depthTest: false });
const uvGrid = (() => {
  const p = [], c = [], add = (x0, y0, x1, y1, k) => { p.push(x0, y0, -1, x1, y1, -1); c.push(k, k, k, k, k, k); };
  for (let i = -32; i <= 33; i++) { add(i, -32, i, 33, 0.16); add(-32, i, 33, i, 0.16); }
  for (let i = 1; i < 8; i++) { add(i / 8, 0, i / 8, 1, 0.1); add(0, i / 8, 1, i / 8, 0.1); }
  for (const [x0, y0, x1, y1] of [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]]) add(x0, y0, x1, y1, 0.55);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, toneMapped: false }));
})();
uvScene.add(uvBg, uvGrid, uvGroup);

function uvGeom(mesh, set) {
  const key = mesh.uuid + set;
  if (uvCache.has(key)) return uvCache.get(key);
  const src = mesh.geometry, a = src.attributes[set];
  let g = null;
  if (a) {
    const n = a.count, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = a.getX(i); pos[i * 3 + 1] = a.getY(i); }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (src.index) g.setIndex(src.index.clone());
    const idx = src.index, tn = Math.floor((idx ? idx.count : n) / 3);
    let out = 0;
    const off = j => { const u = pos[j * 3], v = pos[j * 3 + 1]; return u < 0 || u > 1 || v < 0 || v > 1; };
    for (let t = 0; t < tn; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      if (off(i0) || off(i1) || off(i2)) out++;
    }
    g.userData = { tris: tn, outside: out };
  }
  uvCache.set(key, g);
  return g;
}
function fitUV() {
  // fit 0..1 plus where most UVs are; a few stray verts far away shouldn't shrink the view
  const gs = uvMeshes().map(m => uvGeom(m, state.uvSet)).filter(Boolean);
  const n = gs.reduce((a, g) => a + g.attributes.position.count, 0);
  let x0 = 0, y0 = 0, x1 = 1, y1 = 1;
  if (n) {
    const U = new Float32Array(n), V = new Float32Array(n);
    let o = 0;
    for (const g of gs) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) { U[o] = p[i]; V[o++] = p[i + 1]; } }
    U.sort(); V.sort();
    const q = a => [a[Math.floor((n - 1) * 0.003)], a[Math.ceil((n - 1) * 0.997)]];
    const [ua, ub] = q(U), [va, vb] = q(V);
    if (isFinite(ua) && isFinite(ub)) { x0 = Math.min(0, ua); x1 = Math.max(1, ub); }
    if (isFinite(va) && isFinite(vb)) { y0 = Math.min(0, va); y1 = Math.max(1, vb); }
  }
  uvView.cx = (x0 + x1) / 2; uvView.cy = (y0 + y1) / 2;
  uvView.zoom = 1 / Math.max(x1 - x0, y1 - y0, 1e-6);
  scheduleUV();
}
function scheduleUV() {
  if (!state.uvPanel || uvQueued) return;
  uvQueued = true;
  requestAnimationFrame(() => { uvQueued = false; drawUV(); });
}
const ppuOf = () => Math.min(uvc.clientWidth, uvc.clientHeight) * 0.88 * uvView.zoom;

function drawUV() {
  const W = uvc.clientWidth, H = uvc.clientHeight;
  if (!W || !H) return;
  const sz = uvR.getSize(new THREE.Vector2());
  if (sz.x !== W || sz.y !== H) uvR.setSize(W, H, false);
  const ppu = ppuOf();
  uvCam.left = uvView.cx - W / 2 / ppu; uvCam.right = uvView.cx + W / 2 / ppu;
  const s = vSign();
  uvCam.bottom = uvView.cy - s * H / 2 / ppu; uvCam.top = uvView.cy + s * H / 2 / ppu;
  uvCam.updateProjectionMatrix();
  const meshes = uvMeshes();
  // texture behind 0..1 — normal / roughness shown as raw texels
  const bgKey = $('#uvBg').value, bgTex = bgKey && meshes[0]?.userData.entries[0]?.slots[bgKey].tex;
  uvBg.visible = !!bgTex;
  if (bgTex) {
    const t = bgKey === 'base' ? bgTex : displayTex(bgTex);
    uvBg.material = uvBgMat(SLOT_CH[bgKey]);
    if (uvBg.material.map !== t) { uvBg.material.map = t; uvBg.material.needsUpdate = true; }
  }
  uvLineMat.color.set(bgTex ? 0xff9a3c : 0x4cc2ff);
  uvGroup.clear();
  let tris = 0, outside = 0, lacking = 0;
  for (const m of meshes) {
    const g = uvGeom(m, state.uvSet);
    if (!g) { lacking++; continue; }
    tris += g.userData.tris; outside += g.userData.outside;
    uvGroup.add(new THREE.Mesh(g, uvLineMat));
  }
  uvR.render(uvScene, uvCam);
  const uvn = UV_NAMES[state.uvSet];
  $('#uvInfo').textContent = !model ? 'No model' : !tris ? `No ${uvn} on this selection`
    : `${fmt(tris)} tris · ${uvn}${outside ? ` · ${fmt(outside)} outside 0–1` : ''}${lacking ? ` · ${lacking} without ${uvn}` : ''}`;
}

let uvDrag = null;
uvc.addEventListener('pointerdown', e => { uvDrag = { x: e.clientX, y: e.clientY }; uvc.setPointerCapture(e.pointerId); });
uvc.addEventListener('pointermove', e => {
  if (!uvDrag) return;
  const ppu = ppuOf();
  uvView.cx -= (e.clientX - uvDrag.x) / ppu;
  uvView.cy += vSign() * (e.clientY - uvDrag.y) / ppu;
  uvDrag = { x: e.clientX, y: e.clientY };
  scheduleUV();
});
uvc.addEventListener('pointerup', () => { uvDrag = null; });
uvc.addEventListener('pointercancel', () => { uvDrag = null; });
uvc.addEventListener('dblclick', fitUV);
uvc.addEventListener('wheel', e => {
  e.preventDefault();
  const r = uvc.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2;
  const s = vSign(), p0 = ppuOf(), u = uvView.cx + mx / p0, v = uvView.cy - s * my / p0;
  uvView.zoom = Math.min(Math.max(uvView.zoom * Math.exp(-e.deltaY * 0.0015), 1e-3), 1e4);
  const p1 = ppuOf();
  uvView.cx = u - mx / p1; uvView.cy = v + s * my / p1;
  scheduleUV();
}, { passive: false });
new ResizeObserver(() => scheduleUV()).observe(uvc);
