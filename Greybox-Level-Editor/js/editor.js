'use strict';
/* ================= editor state ================= */
let level = null;
const views = new Map();           // object id -> THREE.Group
const state = { sel: null, selPoint: -1, tool: 'translate', space: 'world', snap: true, grid: 1, angle: 15, view: 'persp', placing: null, drawing: null, legendEdit: false };
const flags = { grid: true, markers: true, xray: true, legend: true, shadows: true };
const STORE = 'greybox-level-v1';

function blankLevel() {
  return { version: 1, name: 'Untitled level', env: { bg: '#0c0d0f', ambient: .62 }, legend: { title: 'Level map', subtitle: 'Top-down map', kinds: clone(DEFAULT_KINDS) }, objects: [] };
}
function newObject(type, over) {
  const d = TYPES[type];
  const o = { id: uid(), type, name: d.label, parent: null, pos: [0, 0, 0], rot: [0, 0, 0], scale: d.scale.slice(), visible: true, color: d.color, pattern: d.pattern, params: Object.assign({}, d.params) };
  if (d.points) o.points = [];
  if (over) for (const k in over) { if (k === 'params') Object.assign(o.params, over.params); else o[k] = clone(over[k]); }
  return o;
}
const byId = id => level.objects.find(o => o.id === id);
const sel = () => state.sel ? byId(state.sel) : null;
const poiList = () => level.objects.filter(o => o.type === 'poi').sort((a, b) => (parseFloat(a.params.number) || 0) - (parseFloat(b.params.number) || 0));

function normalizeLevel(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.objects)) throw new Error('This is not a level file: it has no "objects" list.');
  const lv = blankLevel(), vec = (v, d) => Array.isArray(v) && v.length === 3 && v.every(n => typeof n === 'number' && isFinite(n)) ? v.slice() : d;
  if (typeof raw.name === 'string') lv.name = raw.name.slice(0, 80);
  if (raw.env) { if (isHex(raw.env.bg)) lv.env.bg = raw.env.bg; if (isFinite(raw.env.ambient)) lv.env.ambient = clamp(+raw.env.ambient, 0, 2); }
  if (raw.legend && typeof raw.legend === 'object') {
    if (typeof raw.legend.title === 'string') lv.legend.title = raw.legend.title.slice(0, 80);
    if (typeof raw.legend.subtitle === 'string') lv.legend.subtitle = raw.legend.subtitle.slice(0, 80);
    if (Array.isArray(raw.legend.kinds)) lv.legend.kinds = raw.legend.kinds.filter(k => k && typeof k.id === 'string').slice(0, 40).map(k => ({
      id: k.id.slice(0, 24), label: String(k.label || 'Entry').slice(0, 60), color: isHex(k.color) ? k.color : '#888888', shape: k.shape === 'ring' ? 'ring' : 'line',
      dash: !!k.dash, arrows: ['end', 'both', 'none'].includes(k.arrows) ? k.arrows : 'end', width: clamp(+k.width || .3, .04, 3)
    }));
  }
  const seen = new Set();
  for (const r of raw.objects.slice(0, 5000)) {
    if (!r || !TYPES[r.type]) continue;
    const d = TYPES[r.type], o = newObject(r.type);
    if (typeof r.id === 'string' && r.id && !seen.has(r.id.slice(0, 24))) o.id = r.id.slice(0, 24);
    seen.add(o.id);
    if (typeof r.name === 'string') o.name = r.name.slice(0, 80);
    o.pos = vec(r.pos, o.pos); o.rot = vec(r.rot, o.rot); o.scale = vec(r.scale, o.scale).map(v => Math.abs(v) < .01 ? .01 : v);
    o.visible = r.visible !== false;
    if (typeof r.parent === 'string') o.parent = r.parent.slice(0, 24);
    if (isHex(r.color)) o.color = r.color;
    if (PATTERNS[r.pattern]) o.pattern = r.pattern;
    if (r.params && typeof r.params === 'object') for (const k in d.params) {
      const v = r.params[k];
      if (typeof v === typeof d.params[k] && (typeof v !== 'number' || isFinite(v))) o.params[k] = typeof v === 'string' ? v.slice(0, 80) : v;
    }
    if (d.points) o.points = (Array.isArray(r.points) ? r.points : []).slice(0, 2000).map(p => vec(p, null)).filter(Boolean);
    lv.objects.push(o);
  }
  // a parent must be an existing group, and the chain up to the scene root must end
  const map = new Map(lv.objects.map(o => [o.id, o]));
  for (const o of lv.objects) { const p = o.parent && map.get(o.parent); if (!p || p.type !== 'group' || p === o) o.parent = null; }
  for (const o of lv.objects) { let n = 0; for (let p = o; p && p.parent; p = map.get(p.parent)) if (++n > lv.objects.length) { o.parent = null; break; } }
  return lv;
}

/* ================= three.js scene ================= */
const canvas = $('#c'), viewEl = $('#view');
let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: true }); }
catch (e) { showFail('This editor needs WebGL, and the browser could not start it. Turn on hardware acceleration in the browser settings, then reload.'); throw e; }
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputEncoding = T.sRGBEncoding;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

const scene = new T.Scene();
const persp = new T.PerspectiveCamera(45, 1, .1, 3000);
persp.position.set(-7, 62, 46);
const ortho = new T.OrthographicCamera(-1, 1, 1, -1, .1, 3000);
ortho.userData.half = 30;
let camera = persp;

const hemi = new T.HemisphereLight('#dfe6f2', '#4b4e55', .62);
scene.add(hemi);
const objLayer = new T.Group(); scene.add(objLayer);
const handles = new T.Group(); scene.add(handles);
const shadowFloor = new T.Mesh(new T.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: .32 }));
shadowFloor.position.y = -.02; shadowFloor.receiveShadow = true; scene.add(shadowFloor);
let gridFine = null, gridMajor = null;
function buildGrid() {
  for (const g of [gridFine, gridMajor]) if (g) { scene.remove(g); g.geometry.dispose(); g.material.dispose(); }
  const size = 240;
  gridFine = new T.GridHelper(size, Math.round(size / state.grid), '#2a2e35', '#2a2e35');
  gridMajor = new T.GridHelper(size, size / 10, '#4a4f58', '#4a4f58');
  gridFine.position.y = -.012; gridMajor.position.y = -.01;
  gridFine.material.transparent = true; gridFine.material.opacity = state.grid < .5 ? .5 : .9;
  gridFine.visible = gridMajor.visible = flags.grid;
  scene.add(gridFine, gridMajor);
}

const orbit = new T.OrbitControls(persp, canvas);
orbit.target.set(-7, 0, 1); orbit.maxPolarAngle = Math.PI * .495; orbit.minDistance = 2; orbit.maxDistance = 600; orbit.screenSpacePanning = true; orbit.zoomSpeed = 1.2;
// left drag orbits (pans in the top view), middle drag pans, wheel zooms; the right button does nothing
orbit.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.PAN, RIGHT: -1 };   // a right click deselects (see canvas input)
orbit.update();
const tc = new T.TransformControls(persp, canvas);
tc.setSize(.85); scene.add(tc);
// three.js draws each move arrow and scale cube at both ends of its axis: keep only the positive end,
// and drop the invisible pick zone of the mirrored one too, so empty space there does not grab the axis
(function dropMirroredHandles() {
  const g = tc._gizmo, c = V3(0, 0, 0), axis = { X: 'x', Y: 'y', Z: 'z' };
  if (!g) return;
  for (const set of [g.gizmo.translate, g.gizmo.scale, g.picker.translate, g.picker.scale]) {
    for (const h of set.children.slice()) {
      if (!axis[h.name] || !h.geometry) continue;
      h.geometry.computeBoundingBox();
      if (h.geometry.boundingBox.getCenter(c)[axis[h.name]] < -1e-6) { set.remove(h); h.geometry.dispose(); }
    }
  }
})();

let dirty = true;
const invalidate = () => { dirty = true; };
orbit.addEventListener('change', invalidate);
tc.addEventListener('change', invalidate);

let selBox = null;
const handleGeo = new T.SphereGeometry(1, 14, 10); handleGeo.userData.shared = true;
const handleMat = new T.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true });
const handleMatSel = new T.MeshBasicMaterial({ color: '#ff9d2e', depthTest: false, transparent: true });

function resize() {
  const w = Math.max(1, viewEl.clientWidth), h = Math.max(1, viewEl.clientHeight), a = w / h;
  renderer.setSize(w, h, false);
  persp.aspect = a; persp.updateProjectionMatrix();
  const hf = ortho.userData.half;
  ortho.left = -hf * a; ortho.right = hf * a; ortho.top = hf; ortho.bottom = -hf; ortho.updateProjectionMatrix();
  invalidate();
}
function renderNow() {
  const hs = camera.isOrthographicCamera ? (ortho.userData.half / ortho.zoom) * .02 : 0;
  for (const h of [...handles.children, vsSrcDot, vsDstDot]) h.scale.setScalar(hs || Math.max(.05, camera.position.distanceTo(h.position) * .0105));
  if (selBox) selBox.update();
  renderer.render(scene, camera);
}
function frame(now) { requestAnimationFrame(frame); camTick(now || performance.now()); if (!dirty) return; dirty = false; renderNow(); }

function applyEnv() {
  const c = isHex(level.env.bg) ? level.env.bg : '#0c0d0f';
  renderer.setClearColor(new T.Color().setRGB(parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255), 1);
  viewEl.style.background = c;
  hemi.intensity = level.env.ambient;
  invalidate();
}

/* ================= object views ================= */
function disposeChildren(root) {
  for (const c of [...root.children]) {
    root.remove(c);
    c.traverse(n => {
      if (n.geometry && !n.isSprite && !n.geometry.userData.shared) n.geometry.dispose();
      if (n.material) for (const m of Array.isArray(n.material) ? n.material : [n.material]) { if (m.userData.ownMap && m.map) m.map.dispose(); m.dispose(); }
      if (n.isLight && n.dispose) n.dispose();
    });
  }
}
function buildChildren(o, root) {
  const d = TYPES[o.type];
  if (d.build) d.build(o, root);
  else {
    const mat = triMat(o.color, o.pattern, d.double);
    const m = new T.Mesh(mergeParts(d.geo(o.params, o).parts), mat); m.castShadow = m.receiveShadow = true; root.add(m);
  }
}
// every object is a root group holding a "body" (its own meshes) plus the roots of its children
const bodyOf = id => views.get(id).userData.body;
function setVis(o) { views.get(o.id).visible = o.visible && (!TYPES[o.type].marker || flags.markers); }
function shown(o) { let n = views.get(o.id); while (n && n !== objLayer) { if (!n.visible) return false; n = n.parent; } return true; }
function applyTransform(o) {
  const root = views.get(o.id);
  root.position.fromArray(o.pos);
  root.rotation.set(o.rot[0] * D2R, o.rot[1] * D2R, o.rot[2] * D2R);
  root.scale.fromArray(o.scale);
  root.updateMatrixWorld(true);
}
function createView(o) {
  const root = new T.Group(), body = new T.Group();
  root.userData.id = o.id; root.userData.body = body; root.rotation.order = 'YXZ'; root.add(body);
  views.set(o.id, root); ((o.parent && views.get(o.parent)) || objLayer).add(root);
  applyTransform(o); buildChildren(o, body); setVis(o);
  return root;
}
function rebuild(o) {
  const root = views.get(o.id);
  if (!root) return;
  disposeChildren(root.userData.body); buildChildren(o, root.userData.body); setVis(o); root.updateMatrixWorld(true);
  invalidate();
}
function rebuildWhere(test) { for (const o of level.objects) if (test(o, TYPES[o.type])) rebuild(o); }
function removeView(id) {
  const root = views.get(id);
  if (!root) return;
  if (tc.object === root) tc.detach();
  disposeChildren(root.userData.body); root.removeFromParent(); views.delete(id);
}

/* ================= hierarchy ================= */
const isGroup = o => !!o && TYPES[o.type].group === true;
const kids = id => level.objects.filter(o => (o.parent || null) === (id || null));
function descendants(id) { const out = []; const walk = p => { for (const o of level.objects) if (o.parent === p) { out.push(o); walk(o.id); } }; walk(id); return out; }
function isInside(o, gid) { for (let p = o; p; p = p.parent ? byId(p.parent) : null) if (p.id === gid) return true; return false; }
function readTransform(o) {
  const t = views.get(o.id);
  o.pos = t.position.toArray().map(r3); o.rot = [t.rotation.x, t.rotation.y, t.rotation.z].map(v => r3(v / D2R));
  o.scale = t.scale.toArray().map(v => Math.abs(v) < .01 ? .01 : r3(v));
}
function toLocalPos(o, world) { return o.parent && views.get(o.parent) ? views.get(o.parent).worldToLocal(world.clone()) : world; }
// move an object under another group (or the scene root) without it moving in the world
function setParent(o, pid) {
  pid = pid || null;
  if ((o.parent || null) === pid) return;
  if (pid && (!isGroup(byId(pid)) || isInside(byId(pid), o.id))) return;
  objLayer.updateMatrixWorld(true);
  (pid ? views.get(pid) : objLayer).attach(views.get(o.id));
  o.parent = pid; readTransform(o); applyTransform(o);
}
// groups are automatic: one per library section, made when its first object appears and removed when it empties
function sortGroups() {
  const rank = o => isGroup(o) ? CATS.indexOf(o.params.cat) : 999;
  level.objects = level.objects.map((o, i) => [o, i]).sort((a, b) => (rank(a[0]) - rank(b[0])) || (a[1] - b[1])).map(x => x[0]);
}
function groupFor(cat) {
  let g = level.objects.find(o => isGroup(o) && o.params.cat === cat);
  if (!g) { g = newObject('group', { name: cat, params: { cat } }); level.objects.push(g); createView(g); sortGroups(); }
  return g;
}
function syncGroups() {
  const before = JSON.stringify(level.objects.map(o => [o.id, o.parent]));
  objLayer.updateMatrixWorld(true);
  // adopt section-named groups from older saves
  for (const g of level.objects) if (isGroup(g) && !g.params.cat && !g.parent && CATS.includes(g.name) && !level.objects.some(x => isGroup(x) && x.params.cat === g.name)) g.params.cat = g.name;
  for (const o of level.objects.slice()) if (!isGroup(o)) { const g = groupFor(TYPES[o.type].cat); if (o.parent !== g.id) setParent(o, g.id); }
  const keep = new Set();
  for (const g of level.objects.filter(isGroup)) {
    const first = level.objects.find(x => isGroup(x) && x.params.cat === g.params.cat);
    if (CATS.includes(g.params.cat) && first === g && level.objects.some(x => x.parent === g.id && !isGroup(x))) keep.add(g.id);
  }
  for (const g of level.objects) if (keep.has(g.id) && g.parent) setParent(g, null);
  for (const g of level.objects.filter(o => isGroup(o) && !keep.has(o.id))) removeView(g.id);
  level.objects = level.objects.filter(o => !isGroup(o) || keep.has(o.id));
  sortGroups();
  if (state.sel && !byId(state.sel)) state.sel = null;
  return before !== JSON.stringify(level.objects.map(o => [o.id, o.parent]));
}

/* ================= history ================= */
let hist = [], hi = -1;
function save() { try { localStorage.setItem(STORE, hist[hi]); } catch (e) { /* storage is optional */ } }
function commit() {
  const s = JSON.stringify(level);
  if (hist[hi] === s) return;
  hist.splice(hi + 1); hist.push(s);
  if (hist.length > 120) hist.shift();
  hi = hist.length - 1;
  save(); syncHistoryButtons();
}
function loadLevel(lv, keepSel, keepTree) {
  cancelModes(true);
  tc.detach();
  for (const id of [...views.keys()]) removeView(id);
  level = lv;
  applyEnv();
  for (const o of level.objects) createView(o);
  for (const o of level.objects) if (o.parent && views.get(o.parent)) views.get(o.parent).add(views.get(o.id));
  objLayer.updateMatrixWorld(true);
  syncGroups();
  if (!keepTree) { closedGroups.clear(); for (const o of level.objects) if (isGroup(o)) closedGroups.add(o.id); }
  $('#lvl-name').value = level.name;
  renderLegend(); renderLibrary(); renderOutliner();
  select(keepSel && byId(keepSel) ? keepSel : null);
}
function resetHistory() { hist = [JSON.stringify(level)]; hi = 0; save(); syncHistoryButtons(); }
function undo() { if (state.placing || state.drawing) { cancelModes(); return; } if (hi > 0) { hi--; loadLevel(JSON.parse(hist[hi]), state.sel, true); save(); syncHistoryButtons(); } }
function redo() { if (hi < hist.length - 1) { hi++; loadLevel(JSON.parse(hist[hi]), state.sel, true); save(); syncHistoryButtons(); } }
function syncHistoryButtons() { $('#btn-undo').disabled = hi <= 0; $('#btn-redo').disabled = hi >= hist.length - 1; }

/* ================= selection, gizmo, point handles ================= */
function buildHandles() {
  if (tc.object && tc.object.userData.handle) tc.detach();
  handles.clear();
  const o = sel();
  if (!o || !o.points || state.drawing) return;
  const root = views.get(o.id);
  if (!shown(o)) return;
  o.points.forEach((p, i) => {
    const h = new T.Mesh(handleGeo, i === state.selPoint ? handleMatSel : handleMat);
    h.userData = { handle: true, id: o.id, index: i }; h.renderOrder = 20;
    h.position.copy(root.localToWorld(V3(p[0], p[1], p[2])));
    handles.add(h);
  });
}
function positionHandles() {
  const o = sel();
  if (!o || !o.points) return;
  const root = views.get(o.id);
  handles.children.forEach((h, i) => { if (tc.dragging && tc.object === h) return; const p = o.points[i]; if (p) h.position.copy(root.localToWorld(V3(p[0], p[1], p[2]))); });
}
function applySnap() {
  tc.setTranslationSnap(state.snap ? state.grid : null);
  tc.setRotationSnap(state.snap ? state.angle * D2R : null);
  tc.setScaleSnap(state.snap ? .25 : null);
}
function attachGizmo() {
  tc.detach();
  const o = sel();
  if (!o || state.placing || state.drawing || vs.on) return;
  const root = views.get(o.id);
  if (!shown(o)) return;
  if (state.selPoint >= 0) {
    const h = handles.children[state.selPoint];
    if (h) { tc.setMode('translate'); tc.setSpace('world'); tc.attach(h); }
    return;
  }
  if (state.tool === 'select') return;
  tc.setMode(state.tool); tc.setSpace(state.tool === 'scale' ? 'local' : state.space); tc.attach(root);
}
function select(id, pt = -1) {
  state.sel = id && byId(id) ? id : null;
  const o = sel();
  state.selPoint = o && o.points && pt >= 0 && pt < o.points.length ? pt : -1;
  if (selBox) { scene.remove(selBox); selBox.geometry.dispose(); selBox.material.dispose(); selBox = null; }
  if (o) {
    let opened = false;
    for (let p = o.parent; p; p = (byId(p) || {}).parent) if (closedGroups.delete(p)) opened = true;
    if (opened) renderOutliner();
    selBox = new T.BoxHelper(views.get(o.id), '#ff9d2e');
    selBox.material.depthTest = false; selBox.material.transparent = true; selBox.renderOrder = 18;
    scene.add(selBox);
  }
  buildHandles(); attachGizmo(); renderInspector(); markOutliner(); updateStatus(); invalidate();
  if (vs.on) vsRefresh();
}
function setTool(t) {
  state.tool = t;
  $$('#tools button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t));
  if (state.selPoint >= 0 && t !== 'translate') state.selPoint = -1, buildHandles();
  attachGizmo(); invalidate();
}

let pointRebuildQueued = false;
function onGizmoChange() {
  const t = tc.object;
  if (!t) return;
  const o = sel();
  if (!o) return;
  const root = views.get(o.id);
  if (t.userData.handle) {
    const p = root.worldToLocal(t.position.clone());
    o.points[t.userData.index] = [r3(p.x), r3(p.y), r3(p.z)];
    if (!pointRebuildQueued) { pointRebuildQueued = true; requestAnimationFrame(() => { pointRebuildQueued = false; const s = sel(); if (s) rebuild(s); }); }
    syncFields(o);
  } else {
    for (const a of ['x', 'y', 'z']) if (Math.abs(t.scale[a]) < .01) t.scale[a] = .01;
    o.pos = t.position.toArray().map(r3);
    o.rot = [t.rotation.x, t.rotation.y, t.rotation.z].map(v => r3(v / D2R));
    o.scale = t.scale.toArray().map(r3);
    root.updateMatrixWorld(true);
    syncFields(o); positionHandles();
  }
  updateStatus();
}
tc.addEventListener('objectChange', onGizmoChange);
let gizmoUsed = false;
tc.addEventListener('dragging-changed', e => {
  orbit.enabled = !e.value;
  if (e.value) gizmoUsed = true;
  else { const o = sel(); if (o) { if (o.points) rebuild(o); positionHandles(); } commit(); }
});

/* ================= add / remove ================= */
function addObject(o, opts = {}) {
  if (!isGroup(o)) o.parent = groupFor(TYPES[o.type].cat).id;
  level.objects.push(o); createView(o); renderOutliner();
  if (o.type === 'poi') renderLegend();
  if (opts.select !== false) select(o.id);
  if (opts.commit !== false) commit();
  return o;
}
function removeObject(id, doCommit = true) {
  const o = byId(id);
  if (!o) return;
  const gone = [o, ...descendants(id)], ids = new Set(gone.map(x => x.id));
  if (ids.has(state.sel)) select(null);
  for (const x of gone.slice().reverse()) removeView(x.id);
  level.objects = level.objects.filter(x => !ids.has(x.id));
  syncGroups();
  renderOutliner();
  if (gone.some(x => x.type === 'poi')) renderLegend();
  invalidate();
  if (doCommit) commit();
}
function duplicate() {
  const o = sel();
  if (!o) return;
  if (isGroup(o)) { toast('Groups are automatic, one per library section, so they cannot be duplicated. Duplicate the objects inside instead.'); return; }
  const ids = {}, copies = [o, ...descendants(o.id)].map(x => { const c = clone(x); c.id = ids[x.id] = uid(); return c; });
  copies.forEach((c, i) => { if (i) c.parent = ids[c.parent]; });
  copies[0].pos[0] = r3(copies[0].pos[0] + Math.max(1, state.grid));
  for (const c of copies) { if (c.type === 'poi') c.params.number = String(nextPoiNumber()); level.objects.push(c); createView(c); }
  objLayer.updateMatrixWorld(true);
  renderOutliner();
  if (copies.some(c => c.type === 'poi')) renderLegend();
  select(copies[0].id); commit();
}
function nextPoiNumber() { return level.objects.reduce((m, o) => o.type === 'poi' ? Math.max(m, parseInt(o.params.number, 10) || 0) : m, 0) + 1; }

/* ================= pointing at the world ================= */
const ray = new T.Raycaster(); ray.params.Line.threshold = .18;
const groundPlane = new T.Plane(V3(0, 1, 0), 0), ndc = new T.Vector2(), tmpV = V3(0, 0, 0);
function setRay(ev) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
const snapV = v => state.snap ? Math.round(v / state.grid) * state.grid : v;
// where a new thing would land: the first upward-facing surface under the cursor, else the ground
function surfacePoint(ev, exceptId) {
  if (ev) setRay(ev); else { ndc.set(0, 0); ray.setFromCamera(ndc, camera); }
  const roots = [];
  for (const o of level.objects) { const d = TYPES[o.type]; if (!d.marker && !d.light && !d.group && o.id !== exceptId && shown(o)) roots.push(bodyOf(o.id)); }
  let pt = null;
  for (const h of ray.intersectObjects(roots, true)) {
    if (!h.face) continue;
    if (tmpV.copy(h.face.normal).transformDirection(h.object.matrixWorld).y > .6) { pt = h.point.clone(); break; }
  }
  if (!pt) { pt = V3(0, 0, 0); if (!ray.ray.intersectPlane(groundPlane, pt)) return null; }
  if (pt.length() > 2000) return null;
  return V3(r3(snapV(pt.x)), r3(Math.max(0, pt.y) < .001 ? 0 : pt.y), r3(snapV(pt.z)));
}
function pick(ev) {
  setRay(ev);
  const hh = ray.intersectObjects(handles.children, false);
  if (hh.length) { const u = hh[0].object.userData; select(u.id, u.index); return; }
  const rootOf = n => { while (n && !n.userData.id) n = n.parent; return n; };
  const passes = flags.xray ? [true, false] : [null];
  for (const pass of passes) {
    const roots = [];
    for (const o of level.objects) if (!isGroup(o) && shown(o) && (pass === null || !!TYPES[o.type].marker === pass)) roots.push(bodyOf(o.id));
    for (const h of ray.intersectObjects(roots, true)) { const n = rootOf(h.object); if (n) { select(n.userData.id); return; } }
  }
  select(null);
}

/* ================= place and draw modes ================= */
function setHint(text, finish, noCancel) {
  $('#hint-cancel').hidden = !!noCancel;
  $('#hint').hidden = !text;
  $('#hint-text').textContent = text || '';
  $('#hint-ok').hidden = !finish;
}
function beginAdd(item) {
  cancelModes();
  const d = TYPES[item.type], o = newObject(item.type, item.over);
  o.parent = groupFor(d.cat).id;   // every new object goes straight into its section's group
  if (item.over && item.over.name) o.name = item.over.name;
  if (o.type === 'poi') { const n = nextPoiNumber(); o.params.number = String(n); o.name = 'POI ' + n; }
  if (o.type === 'line' || o.type === 'ring') o.name = kindOf(o.params.kind).label;
  if (d.points) {
    level.objects.push(o); createView(o);
    state.drawing = { id: o.id, isNew: true, committed: [], item };
    select(o.id);
    setHint('Click to add points. Enter or double-click finishes, Backspace removes the last point.', true);
  } else {
    const p = surfacePoint(null, null) || V3(0, 0, 0), q = toLocalPos(o, V3(p.x, p.y + (d.yOffset || 0), p.z));
    o.pos = [r3(q.x), r3(q.y), r3(q.z)];
    level.objects.push(o); createView(o);
    state.placing = { id: o.id, item };
    select(o.id);
    setHint('Click in the viewport to place ' + o.name + '. Shift+click places several.', false);
  }
  markLibrary();
}
function movePlacing(ev) {
  const o = byId(state.placing.id), p = surfacePoint(ev, o.id);
  if (!p) return;
  const q = toLocalPos(o, V3(p.x, p.y + (TYPES[o.type].yOffset || 0), p.z));
  o.pos = [r3(q.x), r3(q.y), r3(q.z)];
  applyTransform(o); syncFields(o); invalidate();
}
function commitPlacing(ev) {
  movePlacing(ev);
  const item = state.placing.item, id = state.placing.id;
  state.placing = null; setHint(''); markLibrary();
  renderOutliner(); if (byId(id).type === 'poi') renderLegend();
  commit(); select(id);
  if (ev.shiftKey) beginAdd(item);
}
function startDraw(o) {
  cancelModes();
  state.drawing = { id: o.id, isNew: false, committed: clone(o.points), before: clone(o.points) };
  select(o.id);
  setHint('Click to add points. Enter or double-click finishes, Backspace removes the last point.', true);
}
function drawLocal(o, p) { const q = views.get(o.id).worldToLocal(p.clone()); return [r3(q.x), r3(q.y), r3(q.z)]; }
function moveDrawing(ev) {
  const dr = state.drawing, o = byId(dr.id), p = surfacePoint(ev, o.id);
  if (!p || !dr.committed.length) return;
  o.points = dr.committed.concat([drawLocal(o, p)]);
  rebuild(o);
}
function clickDrawing(ev) {
  const dr = state.drawing, o = byId(dr.id), p = surfacePoint(ev, o.id);
  if (!p) return;
  if (!dr.committed.length) { const q = toLocalPos(o, p); o.pos = [r3(q.x), r3(q.y), r3(q.z)]; applyTransform(o); dr.committed.push([0, 0, 0]); }
  else {
    const q = drawLocal(o, p), l = dr.committed[dr.committed.length - 1];
    if (Math.hypot(q[0] - l[0], q[1] - l[1], q[2] - l[2]) > .05) dr.committed.push(q);
  }
  o.points = dr.committed.slice(); rebuild(o);
}
function finishDraw() {
  const dr = state.drawing;
  if (!dr) return;
  const o = byId(dr.id);
  state.drawing = null; setHint(''); markLibrary();
  if (dr.committed.length < 2) {
    if (dr.isNew) { removeObject(o.id, false); toast('A line needs at least two points, so nothing was added.'); return; }
    o.points = dr.before;
  } else o.points = dr.committed.slice();
  rebuild(o); renderOutliner(); commit(); select(o.id);
}
function cancelModes(silent) {
  if (state.placing) { const id = state.placing.id; state.placing = null; removeObject(id, false); }
  if (state.drawing) {
    const dr = state.drawing, o = byId(dr.id); state.drawing = null;
    if (o) { if (dr.isNew) removeObject(o.id, false); else { o.points = dr.before; rebuild(o); } }
  }
  setHint('');
  if (!silent) { markLibrary(); attachGizmo(); buildHandles(); invalidate(); }
}

/* ================= camera ================= */
let perspDir = V3(0, .8, .6);
function setView(v) {
  if (v === state.view) return;
  const t = orbit.target, tan = Math.tan(persp.fov * D2R / 2);
  if (v === 'top') {
    perspDir.copy(persp.position).sub(t).normalize();
    ortho.userData.half = Math.max(2, persp.position.distanceTo(t) * tan); ortho.zoom = 1;
    ortho.up.set(0, 0, -1); ortho.position.set(t.x, 800, t.z); t.y = 0; ortho.lookAt(t);
    camera = ortho; orbit.enableRotate = false; orbit.mouseButtons.LEFT = T.MOUSE.PAN; orbit.touches.ONE = T.TOUCH.PAN;
  } else {
    const d = clamp((ortho.userData.half / ortho.zoom) / tan, 3, 580);
    persp.position.copy(t).addScaledVector(perspDir, d);
    camera = persp; orbit.enableRotate = true; orbit.mouseButtons.LEFT = T.MOUSE.ROTATE; orbit.touches.ONE = T.TOUCH.ROTATE;
  }
  state.view = v;
  orbit.object = camera; tc.camera = camera;
  resize(); orbit.update();
  $$('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v));
  updateStatus(); invalidate();
}
function focusSel() {
  const o = sel(), box = new T.Box3();
  if (o) box.setFromObject(views.get(o.id)); else for (const x of level.objects) if (shown(x)) box.expandByObject(bodyOf(x.id));
  if (box.isEmpty()) { if (!o) return; box.setFromCenterAndSize(V3(o.pos[0], o.pos[1], o.pos[2]), V3(2, 2, 2)); }
  const c = box.getCenter(V3(0, 0, 0)), size = box.getSize(V3(0, 0, 0)), rad = Math.max(1, size.length() / 2);
  // framing the whole level leaves room for the legend on the left
  const w = Math.max(1, viewEl.clientWidth), h = Math.max(1, viewEl.clientHeight);
  const lgW = !o && flags.legend && w > 560 ? $('#legend').offsetWidth + 12 : 0, effW = w - lgW;
  if (state.view === 'top') {
    const need = o ? rad * 1.25 + 1 : Math.max(size.z / 2 * 1.08 + 1, (size.x / 2 * 1.08 + 1) * h / effW);
    const cx = c.x - (lgW / 2) * (2 * need / h);
    orbit.target.set(cx, 0, c.z); ortho.position.set(cx, 800, c.z);
    ortho.zoom = ortho.userData.half / need; ortho.updateProjectionMatrix();
  } else {
    const dir = persp.position.clone().sub(orbit.target).normalize(), tan = Math.tan(persp.fov * D2R / 2);
    const d = (o ? rad * 1.15 : rad * .78) / Math.min(tan, tan * effW / h) + 1;
    const shift = V3(1, 0, 0).applyQuaternion(persp.quaternion).multiplyScalar(-(lgW / 2) * (2 * d * tan / h));
    orbit.target.copy(c).add(shift); persp.position.copy(orbit.target).addScaledVector(dir, d);
  }
  orbit.update(); invalidate();
}

/* ================= W A S D: hold to glide the camera over the ground; a quick tap of W still picks the Move tool ================= */
// keys by position (event.code), so they work with any keyboard layout; [sideways, forward]
const CAM_KEYS = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] };
const CAM_TAP = 200;    // ms: a W released sooner than this is a tap
const camHeld = new Set();
const cam = { vel: V3(0, 0, 0), boost: 0, fast: false, speed: 1, last: 0, wAt: 0, wAlone: false, ptr: null, f: V3(0, 0, 0), want: V3(0, 0, 0) };
function camKeyDown(e) {
  if (!CAM_KEYS[e.code]) return false;
  e.preventDefault(); cam.fast = e.shiftKey;
  if (!e.repeat && !camHeld.has(e.code)) {
    if (e.code === 'KeyW') { cam.wAt = performance.now(); cam.wAlone = camHeld.size === 0; } else cam.wAlone = false;
    camHeld.add(e.code); invalidate();
  }
  return true;
}
window.addEventListener('keyup', e => {
  cam.fast = e.shiftKey;
  if (!camHeld.delete(e.code)) return;
  if (e.code === 'KeyW' && cam.wAlone && performance.now() - cam.wAt < CAM_TAP) {
    if (!camHeld.size) { cam.vel.set(0, 0, 0); cam.boost = 0; }   // a tap leaves the camera where it was
    if (!state.placing && !state.drawing) setTool('translate');
  }
});
window.addEventListener('keydown', e => { if (e.key === 'Shift') cam.fast = true; });
window.addEventListener('blur', () => camHeld.clear());   // a key let go in another window never sends its keyup here
canvas.addEventListener('pointermove', e => { cam.ptr = e; });
canvas.addEventListener('pointerleave', () => { cam.ptr = null; });
// called every animation frame: eases the speed in while keys are held and out after they are let go
function camTick(now) {
  const dt = Math.min(.1, Math.max(0, (now - (cam.last || now)) / 1000));   // true speed down to 10 fps, no leap after a stall
  cam.last = now;
  if (!camHeld.size && cam.vel.lengthSq() === 0) { cam.boost = 0; return; }
  let x = 0, z = 0;
  for (const c of camHeld) { x += CAM_KEYS[c][0]; z += CAM_KEYS[c][1]; }
  const want = cam.want.set(0, 0, 0);
  if (x || z) {
    // forward is where the camera faces, flattened onto the ground; looking straight down, it is screen up
    const f = camera.getWorldDirection(cam.f).setY(0);
    if (f.lengthSq() < 1e-6) f.set(0, 1, 0).applyQuaternion(camera.quaternion).setY(0);
    f.normalize();
    cam.boost = Math.min(1, cam.boost + dt / .35);
    // faster when zoomed out: about half the camera's distance (or half the map's visible height) per second,
    // times the Cam speed field in the top bar
    const reach = camera.isOrthographicCamera ? ortho.userData.half / ortho.zoom : camera.position.distanceTo(orbit.target);
    const speed = Math.max(1.5, reach * .5) * cam.speed * (cam.fast ? 2.5 : 1) * cam.boost * cam.boost;
    want.set(-f.z * x + f.x * z, 0, f.x * x + f.z * z).normalize().multiplyScalar(speed);
  } else cam.boost = 0;
  cam.vel.lerp(want, 1 - Math.exp(-dt / .08));
  if (!camHeld.size && cam.vel.lengthSq() < 1e-4) { cam.vel.set(0, 0, 0); return; }
  const step = want.copy(cam.vel).multiplyScalar(dt);
  camera.position.add(step); orbit.target.add(step); orbit.update();
  // what is being placed or drawn stays under the cursor while the view slides
  if (cam.ptr && !down) { if (state.placing) movePlacing(cam.ptr); else if (state.drawing) moveDrawing(cam.ptr); }
  invalidate();
}

/* ================= vertex snap: hold V, drag a corner of the selected object onto a corner of another ================= */
const vs = { on: false, verts: [], src: -1, srcPx: 1e9, drag: null };
const vsSrcDot = new T.Mesh(handleGeo, new T.MeshBasicMaterial({ color: '#ffe63b', depthTest: false, transparent: true }));
const vsDstDot = new T.Mesh(handleGeo, new T.MeshBasicMaterial({ color: '#2fd6e8', depthTest: false, transparent: true }));
vsSrcDot.renderOrder = vsDstDot.renderOrder = 26; vsSrcDot.visible = vsDstDot.visible = false; scene.add(vsSrcDot, vsDstDot);
const vsMat = new T.Matrix4(), VS_GRAB = 40, VS_NEAR = 16;   // pixels

// every distinct vertex of an object, in world space, as a flat [x, y, z, ...] list
function worldVerts(id) {
  const out = [], seen = new Set(), v = V3(0, 0, 0), body = bodyOf(id);
  body.updateWorldMatrix(true, true);
  body.traverse(n => {
    const p = n.isMesh && n.geometry.attributes.position;
    if (!p) return;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld);
      const k = Math.round(v.x * 500) + ',' + Math.round(v.y * 500) + ',' + Math.round(v.z * 500);
      if (!seen.has(k)) { seen.add(k); out.push(v.x, v.y, v.z); }
    }
  });
  return out;
}
// index of the vertex closest to the cursor on screen (the nearer one wins when two overlap), or -1
function nearestOnScreen(verts, ev, maxPx) {
  const r = canvas.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
  const e = vsMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements, lim = maxPx * maxPx;
  let best = -1, bd = Infinity, bz = Infinity;
  for (let i = 0; i < verts.length; i += 3) {
    const x = verts[i], y = verts[i + 1], z = verts[i + 2], w = e[3] * x + e[7] * y + e[11] * z + e[15];
    if (w <= 0) continue;
    const sx = ((e[0] * x + e[4] * y + e[8] * z + e[12]) / w * .5 + .5) * r.width, sy = (.5 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w * .5) * r.height;
    const d = (sx - mx) * (sx - mx) + (sy - my) * (sy - my), zz = (e[2] * x + e[6] * y + e[10] * z + e[14]) / w;
    if (d > lim) continue;
    if (best < 0 || d < bd - 9 || (d < bd + 9 && zz < bz)) { best = i; bd = d; bz = zz; }
  }
  nearestOnScreen.px = Math.sqrt(bd);
  return best;
}
function vsRefresh() {
  const o = sel();
  vs.verts = o && !isGroup(o) && !TYPES[o.type].light && shown(o) ? worldVerts(o.id) : [];
  vs.src = -1; vs.srcPx = 1e9; vsSrcDot.visible = vsDstDot.visible = false;
}
function vsHover(ev) {
  vs.src = nearestOnScreen(vs.verts, ev, Infinity); vs.srcPx = nearestOnScreen.px;
  vsSrcDot.visible = vs.src >= 0;
  if (vs.src >= 0) vsSrcDot.position.set(vs.verts[vs.src], vs.verts[vs.src + 1], vs.verts[vs.src + 2]);
}
function vsStart() {
  if (vs.on || state.placing || state.drawing) return;
  const o = sel();
  if (!o) { toast('Select an object first. Vertex snap moves the selected object.'); return; }
  if (isGroup(o)) { toast('Vertex snap works on single objects, not on groups.'); return; }
  vs.on = true; vsRefresh();
  if (!vs.verts.length) { vs.on = false; toast('This object has no corners to snap.'); return; }
  tc.detach();
  setHint('Vertex snap: drag the yellow corner onto a corner of another object.', false, true);
  invalidate();
}
function vsBeginDrag(ev) {
  const o = sel(), bodies = [], byObj = {}, all = [];
  for (const x of level.objects) {
    const d = TYPES[x.type];
    if (x.id === o.id || d.marker || d.light || d.group || !shown(x)) continue;
    const v = worldVerts(x.id);
    bodies.push(bodyOf(x.id)); byObj[x.id] = v; for (let i = 0; i < v.length; i++) all.push(v[i]);
  }
  vs.drag = { id: o.id, before: o.pos.slice(), startRoot: views.get(o.id).getWorldPosition(V3(0, 0, 0)), startV: V3(vs.verts[vs.src], vs.verts[vs.src + 1], vs.verts[vs.src + 2]), bodies, byObj, all, pointerId: ev.pointerId };
  try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* capture is a nicety */ }
}
function vsDragMove(ev) {
  const d = vs.drag, o = byId(d.id);
  setRay(ev);
  let dest = null;
  // 1. the object under the cursor: its vertex closest to the point being pointed at, once the cursor is near it
  const hit = ray.intersectObjects(d.bodies, true)[0];
  if (hit) {
    let n = hit.object; while (n && !n.userData.id) n = n.parent;
    const v = n && d.byObj[n.userData.id];
    if (v) {
      let bi = -1, bd = Infinity;
      for (let i = 0; i < v.length; i += 3) { const q = (v[i] - hit.point.x) ** 2 + (v[i + 1] - hit.point.y) ** 2 + (v[i + 2] - hit.point.z) ** 2; if (q < bd) { bd = q; bi = i; } }
      if (bi >= 0 && nearestOnScreen([v[bi], v[bi + 1], v[bi + 2]], ev, VS_GRAB) === 0) dest = V3(v[bi], v[bi + 1], v[bi + 2]);
    }
  }
  // 2. otherwise any target vertex right next to the cursor
  if (!dest) { const i = nearestOnScreen(d.all, ev, VS_NEAR); if (i >= 0) dest = V3(d.all[i], d.all[i + 1], d.all[i + 2]); }
  vsDstDot.visible = !!dest;
  if (dest) vsDstDot.position.copy(dest);
  // 3. otherwise follow the cursor at the height the corner started at
  if (!dest) { dest = ray.ray.intersectPlane(new T.Plane(V3(0, 1, 0), -d.startV.y), V3(0, 0, 0)); if (!dest || dest.length() > 2000) return; }
  const q = toLocalPos(o, d.startRoot.clone().add(dest).sub(d.startV));
  o.pos = [r3(q.x), r3(q.y), r3(q.z)];
  applyTransform(o); vsSrcDot.position.copy(dest);
  syncFields(o); positionHandles(); updateStatus(); invalidate();
}
function vsEndDrag(cancel) {
  const d = vs.drag;
  if (!d) return;
  vs.drag = null;
  try { canvas.releasePointerCapture(d.pointerId); } catch (e) { /* already released */ }
  const o = byId(d.id);
  if (o) {
    if (cancel) { o.pos = d.before; applyTransform(o); syncFields(o); }
    positionHandles(); updateStatus();
    if (!cancel) commit();
  }
  const dot = vsSrcDot.position.clone(), keep = !cancel && vs.on;
  vsRefresh();
  if (keep) { vsSrcDot.position.copy(dot); vsSrcDot.visible = true; }
  invalidate();
}
function vsEnd() {
  if (!vs.on) return;
  vsEndDrag(false);
  vs.on = false; vsSrcDot.visible = vsDstDot.visible = false;
  setHint(''); attachGizmo(); invalidate();
}
viewEl.addEventListener('pointerdown', e => {
  if (!vs.on || vs.drag || e.target !== canvas || e.button !== 0) return;
  vsHover(e);
  if (vs.src < 0 || vs.srcPx > VS_GRAB) return;     // not on a corner: leave the camera controls alone
  e.stopPropagation(); e.preventDefault(); down = null;
  vsBeginDrag(e);
}, true);
canvas.addEventListener('pointercancel', () => vsEndDrag(true));
window.addEventListener('keyup', e => { if (e.key && e.key.toLowerCase() === 'v') vsEnd(); });
window.addEventListener('blur', vsEnd);

/* ================= canvas input ================= */
let down = null;
canvas.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });   // no browser auto-scroll on middle press
// a point handle under the cursor wins over the gizmo arrows that may cross it
viewEl.addEventListener('pointerdown', e => {
  if (vs.on || e.target !== canvas || e.button !== 0 || state.placing || state.drawing || !handles.children.length) return;
  setRay(e);
  const hh = ray.intersectObjects(handles.children, false);
  if (!hh.length || tc.object === hh[0].object) return;
  e.stopPropagation(); down = null;
  select(hh[0].object.userData.id, hh[0].object.userData.index);
}, true);
canvas.addEventListener('pointerdown', e => {
  gizmoUsed = false;
  down = { x: e.clientX, y: e.clientY, button: e.button, onGizmo: tc.dragging || (!!tc.object && tc.axis !== null) };
});
canvas.addEventListener('pointerup', e => {
  if (vs.drag) { if (e.button === 0) vsEndDrag(false); return; }
  const d = down; down = null;
  // a right click (not a drag) clears the selection, or drops out of placing and drawing
  if (d && d.button === 2 && e.button === 2 && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 5) { if (state.placing || state.drawing) cancelModes(); else select(null); return; }
  if (!d || d.button !== 0 || e.button !== 0 || gizmoUsed || d.onGizmo) return;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) return;
  if (state.placing) commitPlacing(e);
  else if (state.drawing) clickDrawing(e);
  else pick(e);
});
canvas.addEventListener('pointermove', e => {
  if (vs.drag) vsDragMove(e); else if (vs.on) { vsHover(e); invalidate(); }
  if (state.placing && !down) movePlacing(e);
  else if (state.drawing && !down) moveDrawing(e);
  setRay(e);
  const p = V3(0, 0, 0);
  $('#st-cursor').innerHTML = ray.ray.intersectPlane(groundPlane, p) && p.length() < 2000 ? `Cursor <b>X ${p.x.toFixed(1)} · Z ${p.z.toFixed(1)}</b>` : '';
});
canvas.addEventListener('dblclick', () => { if (state.drawing) finishDraw(); else if (sel()) focusSel(); });

function nudge(dx, dy, dz) {
  const o = sel();
  if (!o) return;
  const g = state.grid;
  if (state.selPoint >= 0) { const p = o.points[state.selPoint]; p[0] = r3(p[0] + dx * g); p[1] = r3(p[1] + dy * g); p[2] = r3(p[2] + dz * g); rebuild(o); positionHandles(); }
  else { const q = toLocalPos(o, views.get(o.id).getWorldPosition(V3(0, 0, 0)).add(V3(dx * g, dy * g, dz * g))); o.pos = [r3(q.x), r3(q.y), r3(q.z)]; applyTransform(o); positionHandles(); }
  syncFields(o); updateStatus(); invalidate(); commit();
}
function deleteSelection() {
  const o = sel();
  if (!o) return;
  if (state.selPoint >= 0) {
    // with a point picked, Delete removes only that point; a line keeps at least two
    if (o.points.length <= 2) { toast('A line needs at least two points. Press Esc to pick the whole object, then Delete removes it.'); return; }
    o.points.splice(state.selPoint, 1); rebuild(o); select(o.id); commit();
  } else removeObject(o.id);
}
window.addEventListener('keydown', e => {
  const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  if (!$('#dlg').hidden) { if (e.key === 'Escape') closeIO(); return; }
  if (typing) { if (e.key === 'Escape') t.blur(); return; }
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (mod && k === 'd') { e.preventDefault(); duplicate(); return; }
  if (mod || e.altKey) return;
  if (k === 'v') { if (!e.repeat) vsStart(); return; }
  if (camKeyDown(e)) return;   // W A S D move the camera in every mode; a tap of W picks the Move tool on keyup
  if (state.drawing) {
    if (k === 'enter') finishDraw();
    else if (k === 'escape') cancelModes();
    else if (k === 'backspace' || k === 'delete') { const dr = state.drawing, o = byId(dr.id); if (dr.committed.length > 1) { dr.committed.pop(); o.points = dr.committed.slice(); rebuild(o); } e.preventDefault(); }
    return;
  }
  if (k === 'escape') { if (vs.drag) vsEndDrag(true); else if (state.placing) cancelModes(); else if (state.selPoint >= 0) select(state.sel); else select(null); return; }
  if (state.placing) return;
  const map = { q: 'select', e: 'rotate', r: 'scale' };   // W (Move) is a tap of the W key, see camKeyDown
  if (map[k]) setTool(map[k]);
  else if (k === 'f') focusSel();
  else if (k === 't') setView(state.view === 'top' ? 'persp' : 'top');
  else if (k === 'g') toggleSnap();
  else if (k === 'l') setFlag('legend', !flags.legend);
  else if (k === 'delete' || k === 'backspace') { e.preventDefault(); deleteSelection(); }
  else if (k === 'arrowleft') { e.preventDefault(); nudge(-1, 0, 0); }
  else if (k === 'arrowright') { e.preventDefault(); nudge(1, 0, 0); }
  else if (k === 'arrowup') { e.preventDefault(); nudge(0, 0, -1); }
  else if (k === 'arrowdown') { e.preventDefault(); nudge(0, 0, 1); }
  else if (k === 'pageup') { e.preventDefault(); nudge(0, 1, 0); }
  else if (k === 'pagedown') { e.preventDefault(); nudge(0, -1, 0); }
});
