'use strict';
// Greybox Level Editor. The scripts in js/ are classic scripts that share one global scope; index.html loads
// them in order (core, types, types-more, editor, ui, sample, boot) after three.js r147 from js/vendor/.

/* ================= start-up checks ================= */
const T = window.THREE;
// covers the whole page with a message; used when three.js or WebGL is missing
function showFail(msg) { const f = document.getElementById('fail'); f.textContent = msg; f.hidden = false; }
if (!T || !T.OrbitControls || !T.TransformControls) {
  showFail('three.js did not load: files are missing from the js/vendor folder next to this page. Copy the whole Greybox-Level-Editor folder again, then reload.');
  throw new Error('three.js is missing');
}
if (T.ColorManagement) T.ColorManagement.legacyMode = false;

/* ================= core helpers ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const D2R = Math.PI / 180;
const r3 = v => Math.round(v * 1000) / 1000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clone = o => JSON.parse(JSON.stringify(o));
const V3 = (x, y, z) => new T.Vector3(x, y, z);
const isHex = s => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
const LIFT = 0.06;   // markers sit this far above the surface they are drawn on

function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/* ================= built-in pattern textures (each tile = 2 m x 2 m) ================= */
const PATTERNS = { none: 'Flat', grid: 'Grid', checker: 'Checker', brick: 'Brick', plank: 'Planks', tile: 'Tiles', concrete: 'Concrete', hazard: 'Hazard', dots: 'Dots', arrows: 'Arrows' };

function patternCanvas(name, s = 256) {
  const c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
  const k = s / 256;
  const hl = (y, w, col) => { g.fillStyle = col; g.fillRect(0, y - w / 2, s, w); };
  const vl = (x, w, col) => { g.fillStyle = col; g.fillRect(x - w / 2, 0, w, s); };
  if (name === 'grid') {
    g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 8; i++) { hl(i * s / 8, 1 * k, 'rgba(0,0,0,.16)'); vl(i * s / 8, 1 * k, 'rgba(0,0,0,.16)'); }
    for (let i = 0; i <= 2; i++) { hl(i * s / 2, 4 * k, 'rgba(0,0,0,.5)'); vl(i * s / 2, 4 * k, 'rgba(0,0,0,.5)'); }
  } else if (name === 'checker') {
    g.fillStyle = '#a9a9a9'; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
  } else if (name === 'brick') {
    g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, s, s);
    const rows = 8, rh = s / rows, bw = s / 4, r = rng(7);
    for (let y = 0; y < rows; y++) for (let x = -1; x < 4; x++) {
      const v = 200 + Math.floor(r() * 45); g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x * bw + (y % 2 ? bw / 2 : 0), y * rh, bw, rh);
    }
    for (let y = 0; y <= rows; y++) hl(y * rh, 3 * k, 'rgba(0,0,0,.55)');
    g.fillStyle = 'rgba(0,0,0,.55)';
    for (let y = 0; y < rows; y++) for (let x = 0; x <= 4; x++) g.fillRect(((x * bw + (y % 2 ? bw / 2 : 0)) % s) - 1.5 * k, y * rh, 3 * k, rh);
  } else if (name === 'plank') {
    const n = 4, pw = s / n, r = rng(11);
    for (let i = 0; i < n; i++) {
      const v = 205 + Math.floor(r() * 45); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * pw, 0, pw, s);
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(i * pw, Math.floor(r() * s), pw, 2.5 * k);
    }
    for (let i = 0; i <= n; i++) vl(i * pw, 3 * k, 'rgba(0,0,0,.5)');
  } else if (name === 'tile') {
    const n = 4, tw = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? '#e4e4e4' : '#d2d2d2'; g.fillRect(x * tw, y * tw, tw, tw); }
    for (let i = 0; i <= n; i++) { hl(i * tw, 3 * k, 'rgba(0,0,0,.45)'); vl(i * tw, 3 * k, 'rgba(0,0,0,.45)'); }
  } else if (name === 'concrete') {
    g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, s, s);
    const r = rng(3);
    for (let i = 0; i < 2600 * k * k; i++) { const v = r(); g.fillStyle = v > .5 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.16)'; const d = (1 + r() * 2.2) * k; g.fillRect(r() * s, r() * s, d, d); }
    hl(0, 2 * k, 'rgba(0,0,0,.3)'); hl(s, 2 * k, 'rgba(0,0,0,.3)'); vl(0, 2 * k, 'rgba(0,0,0,.3)'); vl(s, 2 * k, 'rgba(0,0,0,.3)');
  } else if (name === 'hazard') {
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, s, s); g.fillStyle = '#4a4a4a';
    const p = s / 2, w = s / 4;
    for (let x = -s; x < 2 * s; x += p) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w - s, s); g.lineTo(x - s, s); g.closePath(); g.fill(); }
  } else if (name === 'dots') {
    g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(0,0,0,.5)';
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.beginPath(); g.arc((x + .5) * s / 4, (y + .5) * s / 4, s / 22, 0, 7); g.fill(); }
  } else if (name === 'arrows') {
    g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(0,0,0,.5)';
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const cx = (x + .5) * s / 2, cy = (y + .5) * s / 2, a = s / 9;
      g.beginPath(); g.moveTo(cx, cy - a * 1.4); g.lineTo(cx + a, cy); g.lineTo(cx + a * .35, cy); g.lineTo(cx + a * .35, cy + a * 1.4);
      g.lineTo(cx - a * .35, cy + a * 1.4); g.lineTo(cx - a * .35, cy); g.lineTo(cx - a, cy); g.closePath(); g.fill();
    }
  }
  return c;
}

const texCache = {};
let maxAniso = 4;
function patternTex(name) {
  if (!PATTERNS[name] || name === 'none') return null;
  if (!texCache[name]) {
    const t = new T.CanvasTexture(patternCanvas(name));
    t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = maxAniso;
    texCache[name] = t;
  }
  return texCache[name];
}
const patThumbs = {};
function patternThumb(name) { return patThumbs[name] || (patThumbs[name] = patternCanvas(name, 64).toDataURL()); }

/* ================= greybox material: world-space triplanar pattern, so textures never stretch ================= */
const TRI_DECL = '\nvarying vec3 vTriP;\nvarying vec3 vTriN;\n';
const TRI_VERT = '\n{ mat3 triM = mat3(modelMatrix); vec3 triS = vec3(dot(triM[0],triM[0]), dot(triM[1],triM[1]), dot(triM[2],triM[2]));\n  vTriP = (modelMatrix * vec4(transformed, 1.0)).xyz; vTriN = triM * (objectNormal / triS); }\n';
const TRI_FRAG = `
#ifdef USE_MAP
  vec3 triW = pow(abs(normalize(vTriN)), vec3(6.0));
  triW /= (triW.x + triW.y + triW.z);
  vec3 triP = vTriP * 0.5;
  diffuseColor *= texture2D(map, triP.zy) * triW.x + texture2D(map, triP.xz) * triW.y + texture2D(map, triP.xy) * triW.z;
#endif
`;
function triMat(color, pattern, double) {
  const m = new T.MeshStandardMaterial({
    color: isHex(color) ? color : '#9a9da3', roughness: .9, metalness: 0, vertexColors: true,
    map: patternTex(pattern), side: double ? T.DoubleSide : T.FrontSide
  });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + TRI_DECL).replace('#include <project_vertex>', '#include <project_vertex>' + TRI_VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + TRI_DECL).replace('#include <map_fragment>', TRI_FRAG);
  };
  m.customProgramCacheKey = () => 'triplanar-1';
  return m;
}

/* ================= geometry building ================= */
function tint(geo, t = 1) {
  const n = geo.attributes.position.count;
  geo.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(t), 3));
  return geo;
}
// join an object's parts into one geometry, so each object is a single draw call
function mergeParts(parts) {
  if (parts.length === 1) return parts[0];
  const list = parts.map(g => g.index ? g.toNonIndexed() : g);
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let at = 0;
  for (const g of list) {
    const a = g.attributes, c = a.position.count;
    pos.set(a.position.array.subarray(0, c * 3), at * 3);
    if (a.normal) nor.set(a.normal.array.subarray(0, c * 3), at * 3);
    if (a.color) col.set(a.color.array.subarray(0, c * 3), at * 3); else col.fill(1, at * 3, (at + c) * 3);
    if (a.uv) uv.set(a.uv.array.subarray(0, c * 2), at * 2);
    at += c;
  }
  for (const g of parts) g.dispose();
  for (const g of list) g.dispose();
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(nor, 3));
  out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return out;
}
// prism: a 2D outline in (z, y), extruded across x and centred on x
function prism(pts, w) {
  const sh = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
  const g = new T.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
  g.rotateY(-Math.PI / 2); g.translate(w / 2, 0, 0);
  return g;
}
// lumpy ball for stones and tree crowns
function lump(r, detail, amt, seed) {
  const g = new T.IcosahedronGeometry(r, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = Math.sin(Math.round(x * 50) * 12.9898 * (seed + 1) + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719) * 43758.5453;
    const f = 1 + ((h - Math.floor(h)) - .5) * amt;
    p.setXYZ(i, x * f, y * f, z * f);
  }
  g.computeVertexNormals();
  return g;
}
// part builder; y is always the bottom of the part, so objects stand on their origin
function B() {
  const parts = [];
  const api = {
    parts,
    add(g, t = 1) { parts.push(tint(g, t)); return api; },
    box(w, h, d, x = 0, y = 0, z = 0, t = 1) { return api.add(new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z), t); },
    cyl(rt, rb, h, x = 0, y = 0, z = 0, t = 1, seg = 20) { return api.add(new T.CylinderGeometry(rt, rb, h, seg).translate(x, y + h / 2, z), t); },
    cylX(r, len, x, y, z, t = 1, seg = 16) { return api.add(new T.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2).translate(x, y, z), t); },
    cylZ(r, len, x, y, z, t = 1, seg = 16) { return api.add(new T.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(x, y, z), t); },
    sph(r, x = 0, y = 0, z = 0, t = 1) { return api.add(new T.SphereGeometry(r, 22, 14).translate(x, y, z), t); }
  };
  return api;
}

/* ---- curves ---- */
function dedupe(pts) {
  const out = [];
  for (const p of pts) if (!out.length || out[out.length - 1].distanceToSquared(p) > 1e-6) out.push(p);
  return out;
}
function pathFrom(pts, smooth, closed) {
  if (smooth && pts.length > 2) return new T.CatmullRomCurve3(pts, !!closed, 'centripetal');
  const cp = new T.CurvePath();
  for (let i = 0; i < pts.length - 1; i++) cp.add(new T.LineCurve3(pts[i], pts[i + 1]));
  if (closed && pts.length > 2) cp.add(new T.LineCurve3(pts[pts.length - 1], pts[0]));
  return cp;
}
// flat ribbon for paths and sightlines, with optional dashes and arrow heads
function ribbonGeo(ptsIn, width, opt = {}) {
  const g = new T.BufferGeometry(), pts = dedupe(ptsIn);
  if (pts.length < 2) return g;
  const path = pathFrom(pts, opt.smooth, false), L = path.getLength();
  if (!(L > .02)) return g;
  const N = clamp(Math.ceil(L / .15), 2, 3000), sp = path.getSpacedPoints(N), ds = L / N;
  const al = Math.min(Math.max(width * 3.2, .5), L * .45), aw = Math.max(width * 3.2, .5);
  const side = [];
  for (let i = 0; i <= N; i++) {
    const a = sp[Math.max(0, i - 1)], b = sp[Math.min(N, i + 1)];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
    side.push([tz / l * width / 2, -tx / l * width / 2]);
  }
  const pos = [], s0 = opt.a0 ? al : 0, s1 = L - (opt.a1 ? al : 0), per = 1.05, on = .6;
  for (let i = 0; i < N; i++) {
    const sm = (i + .5) * ds;
    if (sm < s0 || sm > s1) continue;
    if (opt.dash && (sm % per) > on) continue;
    const p = sp[i], q = sp[i + 1], a = side[i], b = side[i + 1];
    pos.push(p.x - a[0], p.y + LIFT, p.z - a[1], p.x + a[0], p.y + LIFT, p.z + a[1], q.x + b[0], q.y + LIFT, q.z + b[1],
             p.x - a[0], p.y + LIFT, p.z - a[1], q.x + b[0], q.y + LIFT, q.z + b[1], q.x - b[0], q.y + LIFT, q.z - b[1]);
  }
  const arrow = (ti, bi) => {
    const tip = sp[ti], base = sp[bi];
    let dx = tip.x - base.x, dz = tip.z - base.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const bx = tip.x - dx * al, bz = tip.z - dz * al;
    pos.push(tip.x, tip.y + LIFT, tip.z, bx + dz * aw / 2, base.y + LIFT, bz - dx * aw / 2, bx - dz * aw / 2, base.y + LIFT, bz + dx * aw / 2);
  };
  const k = Math.max(1, Math.round(al / ds));
  if (opt.a1) arrow(N, Math.max(0, N - k));
  if (opt.a0) arrow(0, Math.min(N, k));
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  return g;
}
// box section swept along a list of points, keeping the section upright (walls, roads, rails)
function sweepGeo(P, closed, w, y0, y1) {
  const n = P.length;
  if (n < 2) return null;
  if (n < 3) closed = false;
  const segN = closed ? n : n - 1, sd = [];
  for (let i = 0; i < segN; i++) {
    const a = P[i], b = P[(i + 1) % n], tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz);
    sd.push(l > 1e-6 ? [tz / l, -tx / l] : (sd[i - 1] || [1, 0]));
  }
  const M = [];
  for (let i = 0; i < n; i++) {
    const a = sd[closed ? (i - 1 + segN) % segN : Math.max(0, i - 1)], b = sd[closed ? i % segN : Math.min(segN - 1, i)];
    let mx = a[0] + b[0], mz = a[1] + b[1]; const l = Math.hypot(mx, mz);
    if (l < 1e-6) { mx = b[0]; mz = b[1]; } else { mx /= l; mz /= l; }
    const k = (w / 2) / Math.max(.3, mx * a[0] + mz * a[1]);
    M.push([mx * k, mz * k]);
  }
  const pos = [];
  const v = (i, s, y) => [P[i].x + M[i][0] * s, P[i].y + y, P[i].z + M[i][1] * s];
  const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < segN; i++) {
    const j = (i + 1) % n;
    const bl = v(i, -1, y0), br = v(i, 1, y0), tl = v(i, -1, y1), tr = v(i, 1, y1);
    const bl2 = v(j, -1, y0), br2 = v(j, 1, y0), tl2 = v(j, -1, y1), tr2 = v(j, 1, y1);
    quad(tl, tl2, tr2, tr); quad(bl, br, br2, bl2); quad(br, tr, tr2, br2); quad(bl, bl2, tl2, tl);
  }
  if (!closed) {
    const e = n - 1;
    quad(v(0, -1, y0), v(0, -1, y1), v(0, 1, y1), v(0, 1, y0));
    quad(v(e, 1, y0), v(e, 1, y1), v(e, -1, y1), v(e, -1, y0));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/* ---- label sprites ---- */
const LABEL_FONT = '"Barlow Condensed","Arial Narrow","Roboto Condensed",sans-serif';
function spriteFrom(canvas, depthTest) {
  const t = new T.CanvasTexture(canvas); t.encoding = T.sRGBEncoding; t.anisotropy = maxAniso;
  const m = new T.SpriteMaterial({ map: t, transparent: true, depthTest, depthWrite: false });
  m.userData.ownMap = true;
  const s = new T.Sprite(m); s.renderOrder = 14;
  return s;
}
function poiCanvas(text) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0a0b'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(6.5, 6.5, 115, 115);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const str = String(text).slice(0, 3);
  g.font = `700 ${str.length > 2 ? 58 : str.length > 1 ? 74 : 88}px ${LABEL_FONT}`;
  g.fillText(str, 64, 69);
  return c;
}
function textCanvas(text, color) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = `600 44px ${LABEL_FONT}`;
  g.font = font;
  const str = String(text || ' ').slice(0, 60).toUpperCase(), w = Math.ceil(g.measureText(str).width) + 36;
  c.width = w; c.height = 72;
  g.fillStyle = 'rgba(10,10,11,.88)'; g.fillRect(0, 0, w, 72);
  g.fillStyle = isHex(color) ? color : '#fff'; g.fillRect(0, 0, 7, 72);
  g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(str, 22, 38);
  return c;
}
