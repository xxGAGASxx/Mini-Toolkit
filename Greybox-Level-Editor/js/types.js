'use strict';
/* ================= object types ================= */
const TYPES = {}, LIB = [];
const CATS = ['Primitives', 'Structure', 'Props', 'Nature', 'Characters', 'Vehicles', 'Buildings', 'Lights', 'Splines', 'Markers'];
const GREY = '#9a9da3';
function def(id, cat, label, o) {
  TYPES[id] = Object.assign({ id, cat, label, color: GREY, pattern: 'grid', scale: [1, 1, 1], params: {}, schema: [], mat: 'full' }, o);
  if (!o.nolib) LIB.push({ type: id, cat, label, over: {} });
}
const preset = (type, cat, label, over) => LIB.push({ type, cat, label, over });
const N = (key, label, min, max, step) => ({ key, label, type: 'number', min, max, step });
const Bo = (key, label) => ({ key, label, type: 'bool' });
const Sel = (key, label, options) => ({ key, label, type: 'select', options });
const Tx = (key, label) => ({ key, label, type: 'text' });
const Co = (key, label) => ({ key, label, type: 'color' });

/* ---- primitives ---- */
const unitBox = () => B().box(1, 1, 1);
def('box', 'Primitives', 'Box', { scale: [2, 2, 2], geo: unitBox });
def('sphere', 'Primitives', 'Sphere', { geo: () => B().sph(1, 0, 1, 0) });
def('capsule', 'Primitives', 'Capsule', { geo: () => B().add(new T.CapsuleGeometry(.5, 1, 8, 20).translate(0, 1, 0)) });
def('cone', 'Primitives', 'Cone', { geo: () => B().add(new T.ConeGeometry(1, 2, 28).translate(0, 1, 0)) });
def('cylinder', 'Primitives', 'Cylinder', { geo: () => B().cyl(1, 1, 2, 0, 0, 0, 1, 28) });
def('tube', 'Primitives', 'Tube', {
  double: true, params: { inner: .75 }, schema: [N('inner', 'Inner radius', .1, .95, .05)],
  geo: p => {
    const i = clamp(p.inner, .1, .95);
    return B().add(new T.CylinderGeometry(1, 1, 2, 28, 1, true).translate(0, 1, 0))
      .add(new T.CylinderGeometry(i, i, 2, 28, 1, true).translate(0, 1, 0), .8)
      .add(new T.RingGeometry(i, 1, 28).rotateX(-Math.PI / 2).translate(0, 2, 0))
      .add(new T.RingGeometry(i, 1, 28).rotateX(Math.PI / 2));
  }
});
def('wedge', 'Primitives', 'Wedge', { scale: [2, 1, 3], geo: () => B().add(prism([[-.5, 0], [.5, 0], [.5, 1]], 1)) });
def('pyramid', 'Primitives', 'Pyramid', { scale: [2, 2, 2], geo: () => B().add(new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0)) });
def('floor', 'Primitives', 'Floor slab', { scale: [8, .2, 8], geo: unitBox });
def('wall', 'Primitives', 'Wall', { scale: [4, 3, .3], geo: unitBox });

/* ---- structure ---- */
def('stairs', 'Structure', 'Stairs', {
  params: { steps: 10, width: 2, rise: .2, run: .3 },
  schema: [N('steps', 'Steps', 1, 80, 1), N('width', 'Width', .2, 30, .1), N('rise', 'Step height', .05, 2, .05), N('run', 'Step depth', .1, 4, .05)],
  geo: p => { const b = B(), n = Math.round(p.steps); for (let i = 0; i < n; i++) b.box(p.width, p.rise * (i + 1), p.run, 0, 0, p.run * (i + .5), i % 2 ? 1 : .93); return b; }
});
def('ramp', 'Structure', 'Ramp', {
  params: { width: 2, height: 2, length: 5 }, schema: [N('width', 'Width', .2, 40, .1), N('height', 'Height', .1, 30, .1), N('length', 'Length', .2, 60, .1)],
  geo: p => B().add(prism([[0, 0], [p.length, 0], [p.length, p.height]], p.width))
});
def('ladder', 'Structure', 'Ladder', {
  pattern: 'none', params: { height: 3, width: .5 }, schema: [N('height', 'Height', .5, 40, .1), N('width', 'Width', .3, 2, .05)],
  geo: p => { const b = B(); b.box(.07, p.height, .07, -p.width / 2, 0, 0).box(.07, p.height, .07, p.width / 2, 0, 0); for (let y = .3; y < p.height - .05; y += .3) b.box(p.width, .04, .04, 0, y, 0, .85); return b; }
});
def('bridge', 'Structure', 'Bridge', {
  pattern: 'plank', params: { length: 8, width: 2.5 }, schema: [N('length', 'Length', 1, 80, .5), N('width', 'Width', .6, 20, .1)],
  geo: p => {
    const b = B(), x = p.width / 2 - .06, n = Math.max(1, Math.round(p.length / 2));
    b.box(p.width, .3, p.length);
    for (const s of [-1, 1]) {
      b.box(.08, .08, p.length, s * x, 1.3, 0, .8).box(.05, .05, p.length, s * x, .8, 0, .8);
      for (let i = 0; i <= n; i++) b.box(.1, 1.05, .1, s * x, .3, -p.length / 2 + .05 + (p.length - .1) * i / n, .8);
    }
    return b;
  }
});
def('door', 'Structure', 'Door', {
  pattern: 'none', params: { width: 1.2, height: 2.2, open: 30 }, schema: [N('width', 'Width', .5, 8, .1), N('height', 'Height', 1, 10, .1), N('open', 'Open angle', 0, 120, 5)],
  geo: p => {
    const b = B(), w = p.width, h = p.height;
    b.box(.15, h + .15, .22, -w / 2 - .075, 0, 0).box(.15, h + .15, .22, w / 2 + .075, 0, 0).box(w, .15, .22, 0, h, 0);
    b.add(new T.BoxGeometry(w, h, .07).translate(w / 2, h / 2, 0).rotateY(-p.open * D2R).translate(-w / 2, 0, 0), .7);
    return b;
  }
});
def('doorwall', 'Structure', 'Wall + doorway', {
  params: { width: 4, height: 3, doorWidth: 1.2, doorHeight: 2.2, thickness: .3 },
  schema: [N('width', 'Width', 1, 60, .1), N('height', 'Height', 1, 30, .1), N('doorWidth', 'Opening width', .4, 20, .1), N('doorHeight', 'Opening height', .5, 20, .1), N('thickness', 'Thickness', .05, 3, .05)],
  geo: p => {
    const b = B(), dw = Math.min(p.doorWidth, p.width - .2), dh = Math.min(p.doorHeight, p.height - .1), sw = (p.width - dw) / 2;
    b.box(sw, p.height, p.thickness, -(dw + sw) / 2, 0, 0).box(sw, p.height, p.thickness, (dw + sw) / 2, 0, 0).box(dw, p.height - dh, p.thickness, 0, dh, 0);
    return b;
  }
});
def('windowwall', 'Structure', 'Wall + window', {
  params: { width: 4, height: 3, winWidth: 1.6, winHeight: 1.2, sill: 1, thickness: .3 },
  schema: [N('width', 'Width', 1, 60, .1), N('height', 'Height', 1, 30, .1), N('winWidth', 'Window width', .3, 20, .1), N('winHeight', 'Window height', .3, 20, .1), N('sill', 'Sill height', .1, 20, .1), N('thickness', 'Thickness', .05, 3, .05)],
  geo: p => {
    const b = B(), ww = Math.min(p.winWidth, p.width - .2), sill = Math.min(p.sill, p.height - .3), wh = Math.min(p.winHeight, p.height - sill - .1), sw = (p.width - ww) / 2;
    b.box(sw, p.height, p.thickness, -(ww + sw) / 2, 0, 0).box(sw, p.height, p.thickness, (ww + sw) / 2, 0, 0).box(ww, sill, p.thickness, 0, 0, 0).box(ww, p.height - sill - wh, p.thickness, 0, sill + wh, 0);
    return b;
  }
});
def('column', 'Structure', 'Column', {
  pattern: 'concrete', params: { height: 4, radius: .35 }, schema: [N('height', 'Height', 1, 40, .1), N('radius', 'Radius', .1, 4, .05)],
  geo: p => { const w = p.radius * 2.8; return B().box(w, .3, w).cyl(p.radius, p.radius, Math.max(.1, p.height - .6), 0, .3, 0).box(w, .3, w, 0, p.height - .3, 0); }
});
def('platform', 'Structure', 'Platform', {
  pattern: 'checker', params: { width: 4, depth: 4, height: 2 }, schema: [N('width', 'Width', .5, 60, .5), N('depth', 'Depth', .5, 60, .5), N('height', 'Height', .4, 30, .1)],
  geo: p => {
    const b = B(), x = p.width / 2 - .15, z = p.depth / 2 - .15, lh = p.height - .2;
    b.box(p.width, .2, p.depth, 0, lh, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(.2, lh, .2, sx * x, 0, sz * z, .8);
    return b;
  }
});
def('fence', 'Structure', 'Fence', {
  pattern: 'none', params: { length: 4, height: 1.1 }, schema: [N('length', 'Length', .5, 80, .5), N('height', 'Height', .3, 6, .1)],
  geo: p => {
    const b = B(), n = Math.max(1, Math.round(p.length));
    b.box(p.length, .07, .05, 0, p.height - .1, 0, .9).box(p.length, .07, .05, 0, p.height * .45, 0, .9);
    for (let i = 0; i <= n; i++) b.box(.1, p.height, .1, -p.length / 2 + .05 + (p.length - .1) * i / n, 0, 0, .8);
    return b;
  }
});

/* ---- props ---- */
def('crate', 'Props', 'Crate', {
  color: '#b59a6c', pattern: 'plank',
  geo: () => {
    const b = B().box(1, 1, 1), c = .47;
    for (const a of [-c, c]) for (const d of [-c, c]) { b.box(1.04, .1, .1, 0, a + .45, d, .72); b.box(.1, .1, 1.04, d, a + .45, 0, .72); b.box(.1, 1.04, .1, a, -.02, d, .72); }
    return b;
  }
});
def('barrel', 'Props', 'Barrel', {
  color: '#b06a3a', pattern: 'none',
  geo: () => { const b = B().cyl(.32, .32, .9); for (const y of [.08, .42, .76]) b.cyl(.345, .345, .06, 0, y, 0, .7); return b; }
});
def('barrier', 'Props', 'Barrier', { pattern: 'concrete', geo: () => B().add(prism([[-.32, 0], [.32, 0], [.12, .95], [-.12, .95]], 2.4)) });
def('sandbags', 'Props', 'Sandbags', {
  color: '#a89f86', pattern: 'none',
  geo: () => { const b = B(); for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) b.add(new T.CapsuleGeometry(.17, .42, 4, 10).rotateZ(Math.PI / 2).scale(1, .8, 1.5).translate(-.8 + i * .8 + r * .4, .14 + r * .25, 0), r % 2 ? .9 : 1); return b; }
});

/* ---- nature ---- */
def('stone', 'Nature', 'Stone', {
  color: '#8a8d92', pattern: 'concrete', params: { seed: 1 }, schema: [N('seed', 'Shape', 1, 99, 1)],
  geo: p => B().add(lump(.9, 1, .38, p.seed).scale(1, .7, .85).translate(0, .5, 0))
});
def('pine', 'Nature', 'Pine tree', { color: '#6f9a68', pattern: 'none', geo: () => B().cyl(.14, .2, 1.3, 0, 0, 0, .5, 10).add(new T.ConeGeometry(1.35, 1.9, 12).translate(0, 1.75, 0)).add(new T.ConeGeometry(1.05, 1.6, 12).translate(0, 2.75, 0), .93).add(new T.ConeGeometry(.72, 1.4, 12).translate(0, 3.7, 0), .86) });
def('tree', 'Nature', 'Round tree', { color: '#7ba36a', pattern: 'none', params: { seed: 2 }, schema: [N('seed', 'Shape', 1, 99, 1)], geo: p => B().cyl(.16, .26, 2.2, 0, 0, 0, .5, 10).add(lump(1.6, 1, .3, p.seed).translate(0, 3.2, 0)) });
def('bush', 'Nature', 'Bush', { color: '#7ba36a', pattern: 'none', geo: () => B().add(lump(.7, 1, .3, 4).translate(0, .5, 0)).add(lump(.5, 1, .3, 5).translate(.65, .38, .15), .92).add(lump(.45, 1, .3, 6).translate(-.55, .34, -.25), .88) });

/* ---- characters (they face +Z; the dark block is the visor) ---- */
function person(s) {
  return B().add(new T.CapsuleGeometry(.3 * s, .85 * s, 6, 16).translate(0, .725 * s, 0)).sph(.21 * s, 0, 1.62 * s, 0, .92).box(.17 * s, .1 * s, .2 * s, 0, 1.57 * s, .2 * s, .4);
}
def('player', 'Characters', 'Player', { color: '#4f9dff', pattern: 'none', geo: () => person(1) });
def('enemy', 'Characters', 'Enemy', { color: '#e0564a', pattern: 'none', geo: () => person(1) });
def('boss', 'Characters', 'Boss', { color: '#b3261e', pattern: 'none', geo: () => person(1.7).box(1.6, .42, .75, 0, 1.75, 0, .8) });
def('npc', 'Characters', 'NPC', { color: '#d9c25a', pattern: 'none', geo: () => person(1) });

/* ---- vehicles (front is +Z) ---- */
def('car', 'Vehicles', 'Car', {
  color: '#8d9299', pattern: 'none',
  geo: () => { const b = B().box(1.8, .62, 4.2, 0, .32, 0).box(1.6, .58, 2.1, 0, .94, -.25, .8); for (const x of [-.9, .9]) for (const z of [-1.3, 1.3]) b.cylX(.36, .26, x, .36, z, .42); return b; }
});
def('truck', 'Vehicles', 'Truck', {
  color: '#8d9299', pattern: 'none',
  geo: () => { const b = B().box(2.3, 1.9, 1.9, 0, .55, 2.75, .85).box(2.4, 2.5, 5.2, 0, .7, -.9).box(2.1, .25, 7.2, 0, .45, 0, .6); for (const x of [-1.1, 1.1]) for (const z of [2.75, -1.6, -2.8]) b.cylX(.5, .32, x, .5, z, .42); return b; }
});
def('tank', 'Vehicles', 'Tank', {
  color: '#7f8a72', pattern: 'none',
  geo: () => B().box(2.6, .9, 5.6, 0, .35, 0).box(.62, .85, 6, -1.5, 0, 0, .55).box(.62, .85, 6, 1.5, 0, 0, .55).box(1.9, .7, 2.3, 0, 1.25, -.3, .85).cylZ(.13, 3.2, 0, 1.6, 2.4, .65)
});

/* ---- buildings ---- */
def('house', 'Buildings', 'House', {
  color: '#a7a39c', pattern: 'brick',
  geo: () => B().box(6, 3, 5).add(prism([[-2.95, 0], [2.95, 0], [0, 1.9]], 6.5).translate(0, 3, 0), .72).box(1, 2.1, .1, -1.2, 0, 2.5, .5).box(1.3, 1.1, .1, 1.4, 1.1, 2.5, .6)
});
def('tower', 'Buildings', 'Tower', {
  pattern: 'concrete',
  geo: () => { const b = B().box(4, 10, 4).box(4.7, .5, 4.7, 0, 10, 0, .85); for (const x of [-1.9, 1.9]) for (const z of [-1.9, 1.9]) b.box(.9, .8, .9, x, 10.5, z, .85); return b.box(1.1, 2.2, .1, 0, 0, 2, .5); }
});
def('block', 'Buildings', 'Office block', {
  geo: () => {
    const b = B().box(10, 9, 8);
    b.box(10, .6, .3, 0, 9, 3.85, .85).box(10, .6, .3, 0, 9, -3.85, .85).box(.3, .6, 7.4, 4.85, 9, 0, .85).box(.3, .6, 7.4, -4.85, 9, 0, .85);
    for (const y of [3.6, 6.4]) for (const x of [-3.6, -1.2, 1.2, 3.6]) for (const z of [-4, 4]) b.box(1.5, 1.6, .1, x, y, z, .55);
    return b.box(1.8, 2.4, .12, 0, 0, 4, .45);
  }
});
def('shed', 'Buildings', 'Shed', { pattern: 'plank', geo: () => B().box(4, 2.4, 3).add(prism([[-1.7, 0], [1.7, 0], [1.7, .7]], 4.3).translate(0, 2.4, 0), .75).box(1.6, 2, .1, 0, 0, 1.5, .5) });

/* ---- groups: empty parents that only carry a transform ---- */
def('group', 'Groups', 'Group', { nolib: true, group: true, mat: 'none', params: { cat: '' }, build() {} });

/* ---- lights ---- */
const helperMat = color => new T.MeshBasicMaterial({ color: isHex(color) ? color : '#ffffff' });
def('dirlight', 'Lights', 'Directional light', {
  mat: 'none', light: true, yOffset: 14,
  params: { color: '#fff3dd', intensity: 1.3, shadow: true },
  schema: [Co('color', 'Colour'), N('intensity', 'Intensity', 0, 5, .05), Bo('shadow', 'Casts shadows')],
  build(o, root) {
    const p = o.params, L = new T.DirectionalLight(isHex(p.color) ? p.color : '#ffffff', clamp(+p.intensity || 0, 0, 5));
    L.target.position.set(0, -1, 0); root.add(L, L.target);
    if (p.shadow && flags.shadows) {
      L.castShadow = true; L.shadow.mapSize.set(2048, 2048);
      const c = L.shadow.camera; c.left = c.bottom = -60; c.right = c.top = 60; c.near = -150; c.far = 250; c.updateProjectionMatrix();
      L.shadow.bias = -.0004; L.shadow.normalBias = .05;
    }
    const m = helperMat(p.color);
    const icon = new T.Group(); icon.userData.helper = true; root.add(icon);
    icon.add(new T.Mesh(new T.SphereGeometry(.5, 16, 10), m), new T.Mesh(new T.CylinderGeometry(.06, .06, 2.2, 8).translate(0, -1.6, 0), m), new T.Mesh(new T.ConeGeometry(.24, .6, 12).rotateX(Math.PI).translate(0, -3, 0), m));
  }
});
def('pointlight', 'Lights', 'Point light', {
  mat: 'none', light: true, yOffset: 3,
  params: { color: '#ffd9a0', intensity: 1.2, distance: 14, shadow: false },
  schema: [Co('color', 'Colour'), N('intensity', 'Intensity', 0, 10, .05), N('distance', 'Range', 1, 200, .5), Bo('shadow', 'Casts shadows')],
  build(o, root) {
    const p = o.params, L = new T.PointLight(isHex(p.color) ? p.color : '#ffffff', clamp(+p.intensity || 0, 0, 10), clamp(+p.distance || 1, 1, 200), 1.2);
    if (p.shadow && flags.shadows) { L.castShadow = true; L.shadow.mapSize.set(512, 512); L.shadow.bias = -.002; L.shadow.normalBias = .04; }
    root.add(L);
    const m = helperMat(p.color);
    const icon = new T.Group(); icon.userData.helper = true; root.add(icon);
    icon.add(new T.Mesh(new T.SphereGeometry(.24, 14, 10), m), new T.Mesh(new T.OctahedronGeometry(.42), new T.MeshBasicMaterial({ color: m.color, wireframe: true })));
  }
});

/* ---- spline meshes ---- */
function splineSamples(pts, smooth, closed, step) {
  if (smooth && pts.length > 2) {
    const c = new T.CatmullRomCurve3(pts, closed, 'centripetal'), L = c.getLength();
    const sp = c.getSpacedPoints(clamp(Math.ceil(L / step), 2, 900));
    if (closed) sp.pop();
    return sp;
  }
  return pts.slice();
}
function buildSpline(o, root) {
  const p = o.params, pts = dedupe((o.points || []).map(v => V3(v[0], v[1], v[2])));
  if (pts.length < 2) return;
  const closed = !!p.closed && pts.length > 2, w = clamp(+p.width || .1, .02, 60), h = clamp(+p.height || .1, .02, 60);
  const mat = triMat(o.color, o.pattern), geos = [];
  if (p.profile === 'pipe') {
    const path = pathFrom(pts, p.smooth, closed), L = path.getLength();
    geos.push(new T.TubeGeometry(path, clamp(Math.ceil(L / .4), 4, 900), w / 2, 12, closed).translate(0, w / 2, 0));
  } else if (p.profile === 'fence') {
    const P = splineSamples(pts, p.smooth, closed, .5), path = pathFrom(pts, p.smooth, closed), L = path.getLength(), n = clamp(Math.round(L / 2), 1, 400);
    for (const y of [h * .45, h - .14]) { const g = sweepGeo(P, closed, Math.max(.04, w * .5), y, y + .08); if (g) geos.push(g); }
    for (let i = 0; i <= n - (closed ? 1 : 0); i++) { const q = path.getPointAt(i / n); geos.push(new T.BoxGeometry(w, h, w).translate(q.x, q.y + h / 2, q.z)); }
  } else {
    const g = sweepGeo(splineSamples(pts, p.smooth, closed, .5), closed, w, 0, h); if (g) geos.push(g);
  }
  for (const g of geos) { const m = new T.Mesh(tint(g), mat); m.castShadow = m.receiveShadow = true; root.add(m); }
}
const SPLINE_SCHEMA = [Sel('profile', 'Profile', [['box', 'Wall / road'], ['pipe', 'Pipe'], ['fence', 'Fence']]), N('width', 'Width', .05, 60, .05), N('height', 'Height', .05, 60, .05), Bo('smooth', 'Smooth curve'), Bo('closed', 'Closed loop')];
def('spline', 'Splines', 'Spline wall', {
  points: true, params: { profile: 'box', width: .4, height: 3, smooth: true, closed: false }, schema: SPLINE_SCHEMA, build: buildSpline,
  thumbPoints: [[0, 0, 0], [2.2, 0, 1.8], [4.6, 0, -.2], [6.8, 0, 1.6]]
});
preset('spline', 'Splines', 'Spline road', { name: 'Spline road', pattern: 'checker', params: { width: 3, height: .12 } });
preset('spline', 'Splines', 'Spline pipe', { name: 'Spline pipe', pattern: 'none', params: { profile: 'pipe', width: .5 } });
preset('spline', 'Splines', 'Spline fence', { name: 'Spline fence', pattern: 'none', params: { profile: 'fence', width: .1, height: 1.1 } });

/* ---- markers ---- */
function markMesh(geo, color, onTop = true) {
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: isHex(color) ? color : '#888888', side: T.DoubleSide, transparent: true, depthTest: !(onTop && flags.xray), depthWrite: false }));
  m.renderOrder = 10;
  return m;
}
const kindOpts = ring => () => level.legend.kinds.filter(k => ring || k.shape !== 'ring').map(k => [k.id, k.label]);
def('line', 'Markers', 'Path', {
  nolib: true, marker: true, points: true, mat: 'none',
  params: { kind: 'primary', width: .4, smooth: true, arrowStart: false, arrowEnd: true },
  schema: [Sel('kind', 'Legend entry', kindOpts(false)), N('width', 'Width', .04, 3, .02), Bo('smooth', 'Smooth curve'), Bo('arrowStart', 'Arrow at start'), Bo('arrowEnd', 'Arrow at end')],
  build(o, root) {
    const p = o.params, k = kindOf(p.kind);
    root.add(markMesh(ribbonGeo((o.points || []).map(v => V3(v[0], v[1], v[2])), clamp(+p.width || .1, .04, 3), { dash: k.dash, smooth: p.smooth, a0: p.arrowStart, a1: p.arrowEnd }), k.color));
  }
});
def('ring', 'Markers', 'Encounter ring', {
  nolib: true, marker: true, mat: 'none',
  params: { kind: 'combat', radius: 3, rays: 0, rayLength: 2.4 },
  schema: [Sel('kind', 'Legend entry', kindOpts(true)), N('radius', 'Radius', .3, 60, .1), N('rays', 'Sightline rays', 0, 24, 1), N('rayLength', 'Ray length', .5, 30, .1)],
  build(o, root) {
    const p = o.params, k = kindOf(p.kind), r = clamp(+p.radius || 1, .3, 60), w = .2;
    root.add(markMesh(new T.RingGeometry(Math.max(.02, r - w / 2), r + w / 2, 80).rotateX(-Math.PI / 2).translate(0, LIFT, 0), k.color));
    const n = clamp(Math.round(+p.rays || 0), 0, 24), sk = level.legend.kinds.find(q => q.id === 'sight-enemy') || k;
    for (let i = 0; i < n; i++) {
      const a = (i + .5) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r1 = r + .35, r2 = r + .35 + clamp(+p.rayLength || 1, .5, 30);
      root.add(markMesh(ribbonGeo([V3(c * r1, 0, s * r1), V3(c * r2, 0, s * r2)], .1, { dash: true }), sk.color));
    }
  }
});
def('poi', 'Markers', 'Point of interest', {
  marker: true, mat: 'none', params: { number: '1', label: 'Point of interest', size: 1.7 },
  schema: [Tx('number', 'Number'), Tx('label', 'Legend label'), N('size', 'Size', .4, 10, .1)],
  build(o, root) {
    const s = spriteFrom(poiCanvas(o.params.number), !flags.xray), z = clamp(+o.params.size || 1, .4, 10);
    s.scale.set(z, z, 1); s.position.y = 1; root.add(s);
  }
});
def('text', 'Markers', 'Text note', {
  marker: true, mat: 'color', color: '#ff9d2e', params: { text: 'Note', size: 1 }, schema: [Tx('text', 'Text'), N('size', 'Size', .3, 10, .1)],
  build(o, root) {
    const c = textCanvas(o.params.text, o.color), s = spriteFrom(c, !flags.xray), z = clamp(+o.params.size || 1, .3, 10);
    s.scale.set(z * c.width / c.height, z, 1); s.position.y = 1; root.add(s);
  }
});
// a trigger volume: a faint fill that clicks pass through (to reach what is inside) and an outline that picks the zone
function zoneParts(o, root, fillGeo, lineGeo) {
  const col = isHex(o.color) ? o.color : '#ff9d2e';
  const fill = new T.Mesh(fillGeo, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .14, depthWrite: false, side: T.DoubleSide }));
  fill.raycast = () => {}; fill.renderOrder = 8;
  root.add(fill, new T.LineSegments(lineGeo, new T.LineBasicMaterial({ color: col })));
}
// line segments around circles: f(angle) gives a point, n segments per circle
function circleSegs(out, n, f) {
  for (let i = 0; i < n; i++) out.push(...f(i / n * Math.PI * 2), ...f((i + 1) / n * Math.PI * 2));
  return out;
}
def('zone', 'Markers', 'Trigger zone', {
  marker: true, mat: 'color', color: '#ff9d2e', scale: [4, 3, 4],
  build(o, root) {
    const g = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0);
    zoneParts(o, root, g, new T.EdgesGeometry(g));
  }
});
// unit sphere standing on its origin, so the scale is its diameter (uneven scale makes an ellipsoid)
def('spherezone', 'Markers', 'Sphere trigger zone', {
  marker: true, mat: 'color', color: '#ff9d2e', scale: [4, 4, 4],
  build(o, root) {
    const r = .5, s = [], k = Math.SQRT1_2;
    circleSegs(s, 64, a => [Math.cos(a) * r, r, Math.sin(a) * r]);                   // equator
    circleSegs(s, 64, a => [Math.cos(a) * r, r + Math.sin(a) * r, 0]);               // two meridians
    circleSegs(s, 64, a => [0, r + Math.sin(a) * r, Math.cos(a) * r]);
    for (const y of [-k, k]) circleSegs(s, 48, a => [Math.cos(a) * r * k, r + y * r, Math.sin(a) * r * k]);   // 45 degrees north and south
    const lines = new T.BufferGeometry(); lines.setAttribute('position', new T.Float32BufferAttribute(s, 3));
    zoneParts(o, root, new T.SphereGeometry(r, 32, 16).translate(0, r, 0), lines);
    // the circles cross the middle of the view, so they do not pick; the rim of the bubble does (see rimRaycast)
    root.children[0].raycast = rimRaycast; root.children[1].raycast = () => {};
  }
});
// picks a sphere zone only near its outline (the outer quarter of its radius, as seen along the ray),
// so a click in the middle reaches what is inside it
const _rimInv = new T.Matrix4(), _rimRay = new T.Ray(), _rimSphere = new T.Sphere(new T.Vector3(0, .5, 0), .5), _rimP = new T.Vector3();
function rimRaycast(raycaster, hits) {
  _rimRay.copy(raycaster.ray).applyMatrix4(_rimInv.copy(this.matrixWorld).invert());   // into the unit sphere's own space
  const d = Math.sqrt(_rimRay.distanceSqToPoint(_rimSphere.center)) / _rimSphere.radius;
  if (d < .75 || d > 1 || !_rimRay.intersectSphere(_rimSphere, _rimP)) return;
  _rimP.applyMatrix4(this.matrixWorld);
  hits.push({ distance: raycaster.ray.origin.distanceTo(_rimP), point: _rimP.clone(), object: this });
}
def('pin', 'Markers', 'Objective pin', {
  marker: true, mat: 'color', color: '#ffe63b',
  build(o, root) {
    root.add(markMesh(new T.ConeGeometry(.42, .9, 4).rotateX(Math.PI).translate(0, 2.75, 0), o.color, false),
      markMesh(new T.CylinderGeometry(.035, .035, 2.3, 6).translate(0, 1.15, 0), o.color, false),
      markMesh(new T.RingGeometry(.38, .55, 32).rotateX(-Math.PI / 2).translate(0, LIFT, 0), o.color, false));
    root.children.forEach(m => { m.material.transparent = false; m.material.depthWrite = true; });
  }
});
// a flag on a pole; the cloth flies towards +X, so the object's rotation sets which way it points
def('flag', 'Markers', 'Flag pin', {
  marker: true, mat: 'color', color: '#ff5a36',
  build(o, root) {
    const H = 2.6, W = 1.1, FH = .7, cloth = new T.PlaneGeometry(W, FH, 12, 1).translate(W / 2 + .035, H - FH / 2 - .03, 0);
    const p = cloth.attributes.position, shade = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) - .035) / W;                     // 0 at the pole, 1 at the free end
      p.setZ(i, Math.sin(u * 9) * .07 * u);                 // a wave that grows away from the pole
      shade.fill(.8 + .2 * Math.cos(u * 9), i * 3, i * 3 + 3);   // folds a little darker, since the material is unlit
    }
    cloth.setAttribute('color', new T.BufferAttribute(shade, 3));
    const flag = markMesh(cloth, o.color, false);
    flag.material.vertexColors = true;
    root.add(flag,
      markMesh(new T.CylinderGeometry(.035, .035, H, 8).translate(0, H / 2, 0), o.color, false),
      markMesh(new T.SphereGeometry(.07, 12, 8).translate(0, H + .05, 0), o.color, false),
      markMesh(new T.RingGeometry(.3, .45, 32).rotateX(-Math.PI / 2).translate(0, LIFT, 0), o.color, false));
    root.children.forEach(m => { m.material.transparent = false; m.material.depthWrite = true; });
  }
});

const DEFAULT_KINDS = [
  { id: 'primary', label: 'Primary path', color: '#2fe04a', shape: 'line', dash: false, arrows: 'end', width: .4 },
  { id: 'secondary', label: 'Secondary path', color: '#1f8bff', shape: 'line', dash: false, arrows: 'end', width: .4 },
  { id: 'optional', label: 'Optional path', color: '#ffe63b', shape: 'line', dash: false, arrows: 'end', width: .32 },
  { id: 'combat', label: 'Combat encounter', color: '#ff2d2d', shape: 'ring' },
  { id: 'sight-enemy', label: 'Enemy sightline', color: '#b45cff', shape: 'line', dash: true, arrows: 'none', width: .12 },
  { id: 'sight-long', label: 'Long sightline', color: '#2fd6e8', shape: 'line', dash: true, arrows: 'both', width: .14 },
  { id: 'sight-oneway', label: 'One-way sightline', color: '#ffffff', shape: 'line', dash: true, arrows: 'end', width: .14 }
];
function kindOf(id) { return level.legend.kinds.find(k => k.id === id) || { id: '', label: 'Missing entry', color: '#888888', shape: 'line', dash: false }; }

function swatch(k) {
  const c = isHex(k.color) ? k.color : '#888888', a = 'class="sw" viewBox="0 0 36 16" width="36" height="16" aria-hidden="true"';
  if (k.shape === 'ring') return `<svg ${a}><circle cx="18" cy="8" r="6.2" fill="none" stroke="${c}" stroke-width="2"/></svg>`;
  if (k.dash) return `<svg ${a}><line x1="2" y1="8" x2="35" y2="8" stroke="${c}" stroke-width="2.4" stroke-dasharray="6 4"/></svg>`;
  return `<svg ${a}><line x1="2" y1="8" x2="25" y2="8" stroke="${c}" stroke-width="3.6"/><path d="M22 2 35 8 22 14Z" fill="${c}"/></svg>`;
}
const ICON = {
  dirlight: '<svg viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="20" r="7" fill="#ffe9b0"/><g stroke="#ffe9b0" stroke-width="2.4" stroke-linecap="round"><path d="M25 6v4M11 20h4M35 20h4M15 10l3 3M35 10l-3 3"/><path d="M19 31l-3 10M25 32v11M31 31l3 10" stroke-dasharray="3 3"/></g></svg>',
  pointlight: '<svg viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="6" fill="#ffd9a0"/><circle cx="25" cy="25" r="13" fill="none" stroke="#ffd9a0" stroke-width="1.6" stroke-dasharray="3 4"/><circle cx="25" cy="25" r="20" fill="none" stroke="#ffd9a0" stroke-width="1" stroke-dasharray="2 6" opacity=".6"/></svg>',
  poi: '<svg viewBox="0 0 50 50" aria-hidden="true"><rect x="11" y="11" width="28" height="28" fill="#0a0a0b" stroke="#fff" stroke-width="2.5"/><text x="25" y="33" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="22" fill="#fff">1</text></svg>',
  text: '<svg viewBox="0 0 50 50" aria-hidden="true"><rect x="6" y="16" width="38" height="18" fill="#0a0a0b"/><rect x="6" y="16" width="4" height="18" fill="#ff9d2e"/><text x="27" y="30" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="600" font-size="14" fill="#fff">NOTE</text></svg>',
  zone: '<svg viewBox="0 0 50 50" aria-hidden="true"><path d="M10 18l15-7 15 7v16l-15 7-15-7z" fill="rgba(255,157,46,.18)" stroke="#ff9d2e" stroke-width="1.6"/><path d="M10 18l15 7 15-7M25 25v16" fill="none" stroke="#ff9d2e" stroke-width="1.6"/></svg>',
  pin: '<svg viewBox="0 0 50 50" aria-hidden="true"><path d="M16 8h18l-9 16z" fill="#ffe63b"/><path d="M25 24v14" stroke="#ffe63b" stroke-width="2"/><ellipse cx="25" cy="40" rx="9" ry="3.5" fill="none" stroke="#ffe63b" stroke-width="2"/></svg>',
  spherezone: '<svg viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="15" fill="rgba(255,157,46,.18)" stroke="#ff9d2e" stroke-width="1.6"/><ellipse cx="25" cy="25" rx="15" ry="5" fill="none" stroke="#ff9d2e" stroke-width="1.4"/><ellipse cx="25" cy="25" rx="6" ry="15" fill="none" stroke="#ff9d2e" stroke-width="1.4"/></svg>',
  flag: '<svg viewBox="0 0 50 50" aria-hidden="true"><path d="M17 8v31" stroke="#ff5a36" stroke-width="2"/><path d="M18 9c5-2 9 2 14 0s5-1 6-1v12c-1 0-2-1-6 1s-9-2-14 0z" fill="#ff5a36"/><circle cx="17" cy="7.5" r="1.6" fill="#ff5a36"/><ellipse cx="17" cy="40" rx="8" ry="3" fill="none" stroke="#ff5a36" stroke-width="2"/></svg>'
};
