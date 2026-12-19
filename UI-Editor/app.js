/* HUDsmith editor: document state, canvas interaction, panels and export.
   Depends on render.js (model + renderer) and presets.js (themes + elements). */
'use strict';

/* ---------- small helpers ---------- */

const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r2 = v => Math.round(v * 100) / 100;
const rotv = (x, y, deg) => { const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return [x * c - y * s, x * s + y * c]; };

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) {
    const v = props[k];
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;                    // only ever fed our own icon markup
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c);
  return e;
}

const ICONS = {
  rect: '<rect x="2.5" y="3.5" width="11" height="9" rx="1.5"/>',
  ellipse: '<circle cx="8" cy="8" r="5.5"/>',
  polygon: '<path d="M8 2l5.2 3v6L8 14l-5.2-3V5z"/>',
  star: '<path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z"/>',
  ring: '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2.5"/>',
  shape: '<path d="M2 6h7V3l5 5-5 5v-3H2z"/>',
  text: '<path d="M3 4.5V3h10v1.5M8 3v10M6 13h4"/>',
  image: '<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M2.5 11.5l3.5-3.5 3 3 2-2 2.5 2.5"/><circle cx="10.5" cy="6" r="1"/>',
  frame: '<path d="M4.5 1.5v13M11.5 1.5v13M1.5 4.5h13M1.5 11.5h13"/>',
  undo: '<path d="M5.5 3l-3 3 3 3M2.5 6h7a4 4 0 010 8H6"/>',
  redo: '<path d="M10.5 3l3 3-3 3M13.5 6h-7a4 4 0 000 8H10"/>',
  group: '<rect x="2" y="2" width="7.5" height="7.5" rx="1"/><rect x="6.5" y="6.5" width="7.5" height="7.5" rx="1"/>',
  ungroup: '<rect x="1.5" y="1.5" width="6" height="6" rx="1"/><rect x="8.5" y="8.5" width="6" height="6" rx="1"/>',
  front: '<path d="M8 13.5v-9M4.5 7.5L8 4l3.5 3.5M3 2h10"/>',
  back: '<path d="M8 2.5v9M4.5 8.5L8 12l3.5-3.5M3 14h10"/>',
  dup: '<rect x="5.5" y="5.5" width="8.5" height="8.5" rx="1.5"/><path d="M10.5 5.5v-2A1.5 1.5 0 009 2H3.5A1.5 1.5 0 002 3.500V9a1.5 1.5 0 001.5 1.5h2"/>',
  del: '<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 9h5.8l.6-9"/>',
  al: '<path d="M2.5 2v12"/><rect x="5" y="3.5" width="8" height="3.5"/><rect x="5" y="9" width="5" height="3.5"/>',
  ac: '<path d="M8 2v12"/><rect x="3.5" y="3.5" width="9" height="3.5"/><rect x="5.5" y="9" width="5" height="3.5"/>',
  ar: '<path d="M13.500 2v12"/><rect x="3" y="3.5" width="8" height="3.5"/><rect x="6" y="9" width="5" height="3.5"/>',
  at: '<path d="M2 2.5h12"/><rect x="3.5" y="5" width="3.5" height="8"/><rect x="9" y="5" width="3.5" height="5"/>',
  am: '<path d="M2 8h12"/><rect x="3.5" y="3.500" width="3.5" height="9"/><rect x="9" y="5.500" width="3.5" height="5"/>',
  ab: '<path d="M2 13.5h12"/><rect x="3.5" y="3" width="3.5" height="8"/><rect x="9" y="6" width="3.5" height="5"/>',
  dh: '<path d="M2.5 2v12M13.500 2v12"/><rect x="6" y="4" width="4" height="8"/>',
  dv: '<path d="M2 2.5h12M2 13.5h12"/><rect x="4" y="6" width="8" height="4"/>',
  snap: '<path d="M3.5 2.5v6a4.5 4.5 0 009 0v-6h-3v6a1.5 1.5 0 01-3 0v-6zM3.5 5.5h3M9.500 5.5h3"/>',
  grid: '<path d="M2.5 2.5h11v11h-11zM6.200 2.5v11M9.800 2.5v11M2.5 6.200h11M2.5 9.800h11"/>',
  eye: '<path d="M1.5 8s2.400-4.500 6.500-4.500S14.500 8 14.500 8s-2.400 4.500-6.500 4.500S1.500 8 1.500 8z"/><circle cx="8" cy="8" r="2"/>',
  eyeoff: '<path d="M2 2l12 12M6.500 3.700A6.300 6.300 0 018 3.500c4.100 0 6.500 4.500 6.500 4.500a11 11 0 01-2 2.500M4.200 5.200A11 11 0 001.500 8S3.900 12.500 8 12.500a6.300 6.300 0 002.300-.4"/>',
  lock: '<rect x="3.500" y="7" width="9" height="6.500" rx="1.5"/><path d="M5.500 7V5a2.500 2.500 0 015 0v2"/>',
  unlock: '<rect x="3.500" y="7" width="9" height="6.500" rx="1.5"/><path d="M5.500 7V5a2.500 2.500 0 014.800-1"/>',
};
const icon = k => `<svg viewBox="0 0 16 16" aria-hidden="true">${ICONS[k] || ''}</svg>`;

let toastT = 0;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }

/* ---------- state ---------- */

const KEY = 'hudsmith.project.v1';
const ST = {
  doc: null,                                                   // { w, h, bg, nodes }
  assets: {},                                                  // image id → data URL
  sel: [],                                                     // selected node ids
  view: { x: 0, y: 0, z: 1 },                                  // screen = world * z + (x, y), CSS px
  snap: { obj: true, grid: false, size: 8 },
  hist: [], hi: -1,
  theme: THEMES[0].id,
};
const IMG = {};                                                // image id → HTMLImageElement
const env = { cache: new Map(), images: IMG, epoch: 0 };      // render cache for the editor view
let IDX = new Map();                                           // node id → { n, p }

function walk(list, fn, p = null) { for (const n of list) { fn(n, p); walk(n.children, fn, n); } }
function reindex() {
  IDX = new Map();
  walk(ST.doc.nodes, (n, p) => IDX.set(n.id, { n, p }));
  for (const id of env.cache.keys()) if (!IDX.has(id)) env.cache.delete(id);
  ST.sel = ST.sel.filter(id => IDX.has(id));
}
const node = id => (IDX.get(id) || {}).n;
const parentOf = n => (n && IDX.get(n.id) || {}).p || null;
const siblings = n => { const p = parentOf(n); return p ? p.children : ST.doc.nodes; };
const selNodes = () => ST.sel.map(node).filter(Boolean);
function topSel() {                                            // selection minus nodes whose ancestor is selected too
  const s = new Set(ST.sel);
  return selNodes().filter(n => { for (let p = parentOf(n); p; p = parentOf(p)) if (s.has(p.id)) return false; return true; });
}
function ordered(ns) { const o = new Map(); let i = 0; walk(ST.doc.nodes, n => o.set(n.id, i++)); return [...ns].sort((a, b) => o.get(a.id) - o.get(b.id)); }
const theme = () => THEMES.find(t => t.id === ST.theme) || THEMES[0];

/* ---------- geometry in the tree ---------- */

function wm(n) {                                               // node space → artboard space
  const p = parentOf(n), m = p ? wm(p) : new DOMMatrix();
  return m.translate(n.x + n.w / 2, n.y + n.h / 2).rotate(n.rot).translate(-n.w / 2, -n.h / 2);
}
const pm = n => { const p = parentOf(n); return p ? wm(p) : new DOMMatrix(); };
const worldRot = n => { let r = 0; for (let p = n; p; p = parentOf(p)) r += p.rot; return r; };
const tp = (m, x, y) => { const p = m.transformPoint(new DOMPoint(x, y)); return [p.x, p.y]; };
const corners = n => { const m = wm(n); return [[0, 0], [n.w, 0], [n.w, n.h], [0, n.h]].map(([x, y]) => tp(m, x, y)); };
function aabb(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
const worldBox = n => aabb(corners(n));
function unionBox(bs) {
  const x = Math.min(...bs.map(b => b.x)), y = Math.min(...bs.map(b => b.y));
  return { x, y, w: Math.max(...bs.map(b => b.x + b.w)) - x, h: Math.max(...bs.map(b => b.y + b.h)) - y };
}
/* Box of a node in its parent's space; with pad=true it includes effects and children. */
function localBox(n, pad) {
  const b = pad ? fullBounds(n) : { x0: 0, y0: 0, x1: n.w, y1: n.h }, cx = n.x + n.w / 2, cy = n.y + n.h / 2;
  return aabb([[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => { const [rx, ry] = rotv(x - n.w / 2, y - n.h / 2, n.rot); return [cx + rx, cy + ry]; }));
}
const normRot = r => r2(((r % 360) + 360) % 360);

/* ---------- anchors and layouts ---------- */

function resizeNode(n, w, h) { const ow = n.w, oh = n.h; n.w = Math.max(1, w); n.h = Math.max(1, h); applyAnchors(n, ow, oh); }

/* The parent went from ow×oh to its current size: move or resize each child by its anchors. */
function applyAnchors(p, ow, oh) {
  const dw = p.w - ow, dh = p.h - oh;
  if (!dw && !dh) return;
  for (const k of p.children) {
    const kw = k.w, kh = k.h;
    if (dw) {
      if (k.ax === 'center') k.x += dw / 2; else if (k.ax === 'end') k.x += dw;
      else if (k.ax === 'stretch') k.w = Math.max(1, k.w + dw);
      else if (k.ax === 'scale') { const s = p.w / ow; k.x = Math.round(k.x * s); k.w = Math.max(1, Math.round(k.w * s)); }
    }
    if (dh) {
      if (k.ay === 'center') k.y += dh / 2; else if (k.ay === 'end') k.y += dh;
      else if (k.ay === 'stretch') k.h = Math.max(1, k.h + dh);
      else if (k.ay === 'scale') { const s = p.h / oh; k.y = Math.round(k.y * s); k.h = Math.max(1, Math.round(k.h * s)); }
    }
    if (k.w !== kw || k.h !== kh) applyAnchors(k, kw, kh);
  }
}

/* Row, column and grid layouts place the children; "fit" also sizes the container around them. */
function applyLayout(n) {
  const L = n.layout, kids = n.children.filter(k => k.visible && k.mask === 'none');
  if (L.type === 'none' || !kids.length) return;
  if (L.type === 'grid') {
    const cols = Math.max(1, Math.round(L.cols)), cw = Math.max(...kids.map(k => k.w)), ch = Math.max(...kids.map(k => k.h));
    kids.forEach((k, i) => { k.x = L.pad + (i % cols) * (cw + L.gap) + (cw - k.w) / 2; k.y = L.pad + Math.floor(i / cols) * (ch + L.gap) + (ch - k.h) / 2; });
    if (L.fit) { const rows = Math.ceil(kids.length / cols), c = Math.min(cols, kids.length); n.w = 2 * L.pad + c * cw + (c - 1) * L.gap; n.h = 2 * L.pad + rows * ch + (rows - 1) * L.gap; }
    return;
  }
  const row = L.type === 'row', main = row ? 'w' : 'h', cross = row ? 'h' : 'w', mp = row ? 'x' : 'y', cp = row ? 'y' : 'x';
  if (L.fit) n[cross] = Math.max(...kids.map(k => k[cross])) + 2 * L.pad;
  const inner = n[cross] - 2 * L.pad;
  let cur = L.pad;
  for (const k of kids) {
    if (L.align === 'stretch' && k[cross] !== inner) resizeNode(k, row ? k.w : Math.max(1, inner), row ? Math.max(1, inner) : k.h);
    k[cp] = L.pad + (L.align === 'center' ? (inner - k[cross]) / 2 : L.align === 'end' ? inner - k[cross] : 0);
    k[mp] = cur; cur += k[main] + L.gap;
  }
  if (L.fit) n[main] = cur - L.gap + L.pad;
}
function layoutPass(list) { for (const n of list) { layoutPass(n.children); applyLayout(n); } }

/* ---------- change pipeline ---------- */

let raf = 0, artDirty = true;
function redraw(art = true) { if (art) artDirty = true; if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
/* touch: geometry or style changed (also mid-gesture).  refresh: structure or selection changed. */
function touch() { layoutPass(ST.doc.nodes); layoutPass(ST.doc.nodes); redraw(); }
function refresh() { reindex(); touch(); renderLayers(); renderInspector(); }
function select(ids) { ST.sel = ids; renderLayers(); renderInspector(); redraw(false); }

function commit() {                                            // one undo step
  const s = JSON.stringify(ST.doc);
  if (s === ST.hist[ST.hi]) return;
  ST.hist.length = ST.hi + 1; ST.hist.push(s);
  if (ST.hist.length > 120) ST.hist.shift();
  ST.hi = ST.hist.length - 1;
  autosave(); updateBar();
}
function undo(d) {
  const i = ST.hi + d;
  if (i < 0 || i >= ST.hist.length) return;
  ST.hi = i; ST.doc = JSON.parse(ST.hist[i]);
  refresh(); autosave(); updateBar();
}
function updateBar() {
  $('#undoBtn').disabled = ST.hi <= 0; $('#redoBtn').disabled = ST.hi >= ST.hist.length - 1;
  $('#snapBtn').setAttribute('aria-pressed', ST.snap.obj); $('#gridBtn').setAttribute('aria-pressed', ST.snap.grid);
}

let saveT = 0;
function usedAssets() {
  const used = {};
  walk(ST.doc.nodes, n => { for (const p of [n.fill, n.outline.paint]) if (p.type === 'image' && ST.assets[p.asset]) used[p.asset] = ST.assets[p.asset]; });
  return used;
}
function autosave() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify({ doc: ST.doc, assets: usedAssets(), theme: ST.theme })); } catch (e) { /* storage full or unavailable */ } }, 600);
}

function loadAsset(id) {
  return new Promise(res => {
    const im = new Image();
    im.onload = im.onerror = () => { env.epoch++; redraw(); res(im); };
    im.src = ST.assets[id]; IMG[id] = im;
  });
}
function addAsset(url) { const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); ST.assets[id] = url; return loadAsset(id).then(im => ({ id, im })); }

function loadProject(p) {
  ST.doc = { w: p.doc.w || 960, h: p.doc.h || 540, bg: p.doc.bg || '#00000000', nodes: (p.doc.nodes || []).map(revive) };
  ST.assets = p.assets || {};
  for (const k in IMG) delete IMG[k];
  Object.keys(ST.assets).forEach(loadAsset);
  ST.sel = []; ST.hist = []; ST.hi = -1; env.cache.clear();
  refresh(); commit(); fitView();
}

/* ---------- drawing the view ---------- */

const view = $('#view'), vctx = view.getContext('2d');
let DPR = 1, art = null, artS = 1, guides = [], drag = null, spaceDown = false;
const HANDLES = [[0, 0], [.5, 0], [1, 0], [1, .5], [1, 1], [.5, 1], [0, 1], [0, .5]];   // 8 = rotate
const CURSORS = ['nwse-resize', 'ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize', 'ew-resize', 'grab'];

const toScreen = ([wx, wy]) => [wx * ST.view.z + ST.view.x, wy * ST.view.z + ST.view.y];
const toWorldXY = (sx, sy) => [(sx - ST.view.x) / ST.view.z, (sy - ST.view.y) / ST.view.z];
const evScreen = e => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

function resizeView() {
  DPR = window.devicePixelRatio || 1;
  const r = view.parentElement.getBoundingClientRect();
  view.width = Math.max(1, Math.round(r.width * DPR)); view.height = Math.max(1, Math.round(r.height * DPR));
  redraw(false);
}
function setZoomLabel() { $('#zoomLbl').textContent = Math.round(ST.view.z * 100) + '%'; }
function zoomAt(f, sx, sy) {
  const v = ST.view, z = clamp(v.z * f, .05, 32);
  v.x = sx - (sx - v.x) * z / v.z; v.y = sy - (sy - v.y) * z / v.z; v.z = z;
  setZoomLabel(); redraw(false);
}
function fitView() {
  const r = view.getBoundingClientRect(), d = ST.doc;
  if (!r.width || !r.height) return;
  const z = clamp(Math.min((r.width - 72) / d.w, (r.height - 96) / d.h), .05, 4);
  ST.view = { z, x: (r.width - d.w * z) / 2, y: (r.height - d.h * z) / 2 - 8 };
  setZoomLabel(); redraw(false);
}

let chk = null;
function checker(a, b) {
  if (chk && chk.key === a + b) return chk.pat;
  const c = mkCanvas(16, 16), x = c.getContext('2d');
  x.fillStyle = a; x.fillRect(0, 0, 16, 16); x.fillStyle = b; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8);
  chk = { key: a + b, pat: vctx.createPattern(c, 'repeat') };
  return chk.pat;
}
function handlePts(n) {
  const m = wm(n), z = ST.view.z, pts = HANDLES.map(([hx, hy]) => toScreen(tp(m, hx * n.w, hy * n.h)));
  pts.push(toScreen(tp(m, n.w / 2, -26 / z)));
  return pts;
}
/* Edge handles hide on small nodes so the body stays grabbable. */
const handleShown = (n, i) => i === 8 || i % 2 === 0 || ((i === 1 || i === 5) ? n.w : n.h) * ST.view.z >= 30;
function handleAt(n, sx, sy) {
  const pts = handlePts(n);
  for (let i = 8; i >= 0; i--) if (handleShown(n, i) && Math.hypot(pts[i][0] - sx, pts[i][1] - sy) <= (i === 8 ? 10 : 8)) return i;
  return null;
}

function draw() {
  const { x, y, z } = ST.view, d = ST.doc, cs = getComputedStyle(document.documentElement), tok = k => cs.getPropertyValue(k).trim();
  const S = (z * DPR > 1.3 && d.w * d.h <= 3e6) ? 2 : 1;      // render the scene at 2x when it is shown larger than 1:1
  if (artDirty || S !== artS || !art) { art = composeScene(d.nodes, { x: 0, y: 0, w: d.w, h: d.h }, S, env, d.bg); artS = S; artDirty = false; }
  const c = vctx, W = view.width / DPR, H = view.height / DPR;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = tok('--ws'); c.fillRect(0, 0, W, H);
  c.save(); c.translate(x, y); c.fillStyle = checker(tok('--chk1'), tok('--chk2')); c.fillRect(0, 0, d.w * z, d.h * z); c.restore();
  c.imageSmoothingEnabled = z * DPR / S < 3;                   // show real pixels when zoomed far in
  c.drawImage(art, x, y, d.w * z, d.h * z);
  c.strokeStyle = tok('--line'); c.lineWidth = 1; c.strokeRect(x - .5, y - .5, d.w * z + 1, d.h * z + 1);

  if (ST.snap.grid) {
    const step = ST.snap.size * Math.ceil(8 / (ST.snap.size * z));   // thin the lines out when zoomed far out
    c.beginPath();
    for (let g = 0; g <= d.w; g += step) { const X = Math.round(x + g * z) + .5; c.moveTo(X, y); c.lineTo(X, y + d.h * z); }
    for (let g = 0; g <= d.h; g += step) { const Y = Math.round(y + g * z) + .5; c.moveTo(x, Y); c.lineTo(x + d.w * z, Y); }
    c.strokeStyle = tok('--grid'); c.stroke();
  }

  const acc = tok('--accent');
  const poly = pts => { c.beginPath(); pts.forEach((p, i) => { const [X, Y] = toScreen(p); i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.closePath(); };
  // an empty container paints nothing, so give it a faint dashed frame to find it by
  c.setLineDash([4, 4]); c.strokeStyle = tok('--dim'); c.globalAlpha = .55;
  walk(d.nodes, n => { if (n.visible && n.type !== 'text' && n.fill.type === 'none' && !n.outline.on && !n.pattern.on && !n.children.length) { poly(corners(n)); c.stroke(); } });
  c.setLineDash([]); c.globalAlpha = 1;

  const sel = selNodes();
  c.strokeStyle = acc; c.lineWidth = 1.5;
  for (const n of sel) { poly(corners(n)); c.stroke(); }
  if (sel.length === 1 && !sel[0].locked && !(drag && drag.mode === 'move')) {
    const n = sel[0], pts = handlePts(n);
    c.beginPath(); c.moveTo(...pts[1]); c.lineTo(...pts[8]); c.lineWidth = 1; c.stroke();
    c.fillStyle = '#fff'; c.lineWidth = 1.5;
    pts.forEach((p, i) => {
      if (!handleShown(n, i)) return;
      c.beginPath(); i === 8 ? c.arc(p[0], p[1], 5, 0, 7) : c.rect(p[0] - 4, p[1] - 4, 8, 8);
      c.fill(); c.stroke();
    });
  }
  c.lineWidth = 1; c.strokeStyle = acc;
  for (const g of guides) {
    c.beginPath();
    if (g.x != null) { const X = Math.round(g.x * z + x) + .5; c.moveTo(X, 0); c.lineTo(X, H); }
    else { const Y = Math.round(g.y * z + y) + .5; c.moveTo(0, Y); c.lineTo(W, Y); }
    c.stroke();
  }
  if (drag && drag.mode === 'marquee') {
    const [ax, ay] = toScreen(drag.a), [bx, by] = toScreen(drag.b);
    c.fillStyle = acc; c.globalAlpha = .12; c.fillRect(ax, ay, bx - ax, by - ay); c.globalAlpha = 1;
    c.strokeRect(Math.round(ax) + .5, Math.round(ay) + .5, Math.round(bx - ax), Math.round(by - ay));
  }
}

/* ---------- picking ---------- */

/* Nodes under a point, outermost first. Empty groups are picked through their children. */
function hitChain(list, pt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const n = list[i];
    if (!n.visible || n.locked) continue;
    const [lx, ly] = tp(wm(n).inverse(), pt[0], pt[1]), inside = lx >= 0 && ly >= 0 && lx <= n.w && ly <= n.h;
    if (!n.clip || inside) { const sub = hitChain(n.children, pt); if (sub) return [n, ...sub]; }
    if (inside && (n.fill.type !== 'none' || n.outline.on || n.type === 'text' || !n.children.length)) return [n];
  }
  return null;
}
/* Which node of the chain a click means: stay at the level being worked on, else take the outermost. */
function pick(chain, deep) {
  if (deep) return chain[chain.length - 1];
  for (let i = chain.length - 1; i >= 0; i--) if (ST.sel.includes(chain[i].id)) return chain[i];
  const parents = new Set(selNodes().map(n => parentOf(n)));
  for (let i = chain.length - 1; i >= 1; i--) if (parents.has(parentOf(chain[i]))) return chain[i];
  return chain[0];
}

/* ---------- snapping ---------- */

function snapCands(skip) {
  const xs = [0, ST.doc.w / 2, ST.doc.w], ys = [0, ST.doc.h / 2, ST.doc.h];
  (function rec(list) {
    for (const n of list) {
      if (!n.visible || skip.has(n.id)) continue;
      const b = worldBox(n); xs.push(b.x, b.x + b.w / 2, b.x + b.w); ys.push(b.y, b.y + b.h / 2, b.y + b.h);
      rec(n.children);
    }
  })(ST.doc.nodes);
  return { xs, ys };
}
function snap1(vals, cands, tol) {
  let best = null;
  for (const v of vals) for (const c of cands) { const d = c - v; if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at: c }; }
  return best;
}
/* Snap a set of x (or y) values: other layers first, then the grid. Returns the correction and sets a guide. */
function snapAxis(vals, axis, cands, e) {
  if (e.altKey) return 0;
  const hit = ST.snap.obj && snap1(vals, cands[axis + 's'], 6 / ST.view.z);
  if (hit) { guides.push({ [axis]: hit.at }); return hit.d; }
  if (ST.snap.grid) { const g = ST.snap.size; return Math.round(vals[0] / g) * g - vals[0]; }
  return 0;
}

/* ---------- pointer interaction ---------- */

view.addEventListener('pointerdown', e => {
  view.focus({ preventScroll: true });
  const [sx, sy] = evScreen(e), w = toWorldXY(sx, sy);
  if (e.button === 1 || (e.button === 0 && spaceDown)) { e.preventDefault(); drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: ST.view.x, vy: ST.view.y }; }
  else if (e.button !== 0) return;
  else {
    const one = ST.sel.length === 1 && node(ST.sel[0]), h = one && !one.locked ? handleAt(one, sx, sy) : null;
    if (h != null) startTransform(one, h, w);
    else {
      const chain = hitChain(ST.doc.nodes, w);
      if (chain) {
        const n = pick(chain, e.ctrlKey || e.metaKey);
        if (e.shiftKey) select(ST.sel.includes(n.id) ? ST.sel.filter(i => i !== n.id) : [...ST.sel, n.id]);
        else if (!ST.sel.includes(n.id)) select([n.id]);
        const items = topSel().filter(m => !m.locked).map(m => ({ n: m, x: m.x, y: m.y, pr: worldRot(parentOf(m)) }));
        if (items.length) drag = { mode: 'move', w0: w, items, box: unionBox(items.map(i => worldBox(i.n))), cands: snapCands(new Set(ST.sel)), moved: false };
      } else {
        if (!e.shiftKey) select([]);
        drag = { mode: 'marquee', a: w, b: w, base: [...ST.sel] };
      }
    }
  }
  if (drag) view.setPointerCapture(e.pointerId);
});

function startTransform(n, h, w) {
  const orig = clone(n);
  if (h === 8) { const c = tp(wm(n), n.w / 2, n.h / 2); drag = { mode: 'rot', n, orig, c, a0: Math.atan2(w[1] - c[1], w[0] - c[0]) }; return; }
  const [hx, hy] = HANDLES[h], hw = tp(wm(n), hx * n.w, hy * n.h);
  drag = { mode: 'size', n, orig, hx, hy, inv: pm(n).inverse(), off: [w[0] - hw[0], w[1] - hw[1]], cands: snapCands(new Set([n.id])), straight: Math.abs(worldRot(n) % 360) < .01 };
}

view.addEventListener('pointermove', e => {
  const [sx, sy] = evScreen(e), w = toWorldXY(sx, sy), z = ST.view.z;
  if (!drag) {
    const one = ST.sel.length === 1 && node(ST.sel[0]), h = one && !one.locked ? handleAt(one, sx, sy) : null;
    view.style.cursor = spaceDown ? 'grab' : h != null ? CURSORS[h] : '';
    return;
  }
  guides = [];
  if (drag.mode === 'pan') { ST.view.x = drag.vx + e.clientX - drag.sx; ST.view.y = drag.vy + e.clientY - drag.sy; redraw(false); return; }
  if (drag.mode === 'marquee') { drag.b = w; redraw(false); return; }

  if (drag.mode === 'move') {
    let dx = w[0] - drag.w0[0], dy = w[1] - drag.w0[1];
    if (!drag.moved && Math.hypot(dx, dy) * z < 3) return;
    drag.moved = true;
    if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    const b = drag.box;
    dx += snapAxis([b.x + dx, b.x + b.w / 2 + dx, b.x + b.w + dx], 'x', drag.cands, e);
    dy += snapAxis([b.y + dy, b.y + b.h / 2 + dy, b.y + b.h + dy], 'y', drag.cands, e);
    for (const it of drag.items) { const [lx, ly] = rotv(dx, dy, -it.pr); it.n.x = Math.round(it.x + lx); it.n.y = Math.round(it.y + ly); }
    redraw(); syncXform();                                     // no layout pass here: children of a layout follow the pointer until dropped
    return;
  }

  const n = drag.n, o = drag.orig;
  if (drag.mode === 'rot') {
    const r = o.rot + (Math.atan2(w[1] - drag.c[1], w[0] - drag.c[0]) - drag.a0) / D2R;
    n.rot = normRot(e.shiftKey ? Math.round(r / 15) * 15 : Math.round(r));
    touch(); syncXform();
    return;
  }
  // resize: the handle opposite the dragged one stays put
  let mx = w[0] - drag.off[0], my = w[1] - drag.off[1];
  if (drag.straight) { if (drag.hx !== .5) mx += snapAxis([mx], 'x', drag.cands, e); if (drag.hy !== .5) my += snapAxis([my], 'y', drag.cands, e); }
  const [px, py] = tp(drag.inv, mx, my), ox = 1 - drag.hx, oy = 1 - drag.hy;
  const [ax, ay] = rotv((ox - .5) * o.w, (oy - .5) * o.h, o.rot), A = [o.x + o.w / 2 + ax, o.y + o.h / 2 + ay];
  const [dx, dy] = rotv(px - A[0], py - A[1], -o.rot);
  let nw = drag.hx === .5 ? o.w : Math.max(1, Math.round(dx * (drag.hx - ox))), nh = drag.hy === .5 ? o.h : Math.max(1, Math.round(dy * (drag.hy - oy)));
  if (e.shiftKey && drag.hx !== .5 && drag.hy !== .5) { const k = o.w / o.h; if (nw / nh > k) nh = Math.max(1, Math.round(nw / k)); else nw = Math.max(1, Math.round(nh * k)); }
  const [cx, cy] = rotv((drag.hx - ox) * nw / 2, (drag.hy - oy) * nh / 2, o.rot);
  for (const k in o) n[k] = clone(o[k]);                       // start again from the original so anchors never accumulate error
  n.x = r2(A[0] + cx - nw / 2); n.y = r2(A[1] + cy - nh / 2);
  resizeNode(n, nw, nh);
  reindex(); touch(); syncXform();
});

function endDrag() {
  if (!drag) return;
  const d = drag; drag = null; guides = [];
  if (d.mode === 'move' && d.moved) {
    // dropping inside a layout re-orders the children by where they landed
    for (const p of new Set(d.items.map(i => parentOf(i.n)).filter(p => p && p.layout.type !== 'none'))) {
      const L = p.layout, cols = Math.max(1, L.cols);
      const rank = k => L.type === 'row' ? k.x + k.w / 2 : L.type === 'column' ? k.y + k.h / 2 : Math.floor((k.y + k.h / 2) / (p.h / Math.ceil(p.children.length / cols))) * 1e5 + k.x;
      p.children.sort((a, b) => rank(a) - rank(b));
    }
    reindex(); touch(); commit(); renderLayers(); syncXform();
  }
  if (d.mode === 'size' || d.mode === 'rot') { reindex(); commit(); }
  if (d.mode === 'marquee') {
    const m = { x: Math.min(d.a[0], d.b[0]), y: Math.min(d.a[1], d.b[1]), w: Math.abs(d.a[0] - d.b[0]), h: Math.abs(d.a[1] - d.b[1]) };
    const hit = ST.doc.nodes.filter(n => { if (!n.visible || n.locked) return false; const b = worldBox(n); return b.x < m.x + m.w && b.x + b.w > m.x && b.y < m.y + m.h && b.y + b.h > m.y; }).map(n => n.id);
    if (m.w * ST.view.z > 3 || m.h * ST.view.z > 3) select([...new Set([...d.base, ...hit])]);
  }
  redraw(false);
}
view.addEventListener('pointerup', endDrag);
view.addEventListener('pointercancel', endDrag);

view.addEventListener('dblclick', e => {
  const chain = hitChain(ST.doc.nodes, toWorldXY(...evScreen(e)));
  if (!chain) return;
  const i = chain.findIndex(n => ST.sel.includes(n.id)), t = chain[Math.min(chain.length - 1, i + 1)];
  select([t.id]);
  if (t.type === 'text') { const f = $('#f-text'); if (f) { f.focus(); f.select(); } }
});

view.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0025)), ...evScreen(e));
  else { const k = e.deltaMode ? 16 : 1; ST.view.x -= e.deltaX * k; ST.view.y -= e.deltaY * k; redraw(false); }
}, { passive: false });

/* ---------- commands ---------- */

const NEW = {
  rect: { w: 180, h: 110, radius: 14, fill: '#5b8def' },
  ellipse: { w: 130, h: 130, fill: '#f2a23a' },
  polygon: { w: 130, h: 130, sides: 6, fill: '#39b98a' },
  star: { w: 130, h: 130, round: 3, fill: '#f2c94c' },
  ring: { w: 130, h: 130, ringSweep: 270, fill: '#e0569b' },
  shape: { w: 180, h: 96, kind: 'arrow', fill: '#9b6cf0' },
  text: { w: 240, h: 56, text: 'New text', size: 36, fill: '#ffffff', shadow: { x: 0, y: 2, blur: 0, color: '#000000a0' } },
  group: { type: 'rect', name: 'Container', w: 260, h: 160, fill: { type: 'none' }, layout: { type: 'column', gap: 8, pad: 12, align: 'start' } },
};

/* Put a new node on the artboard, or into the layout container that is selected or holds the selection. */
function insert(n) {
  layoutPass([n]); layoutPass([n]);
  const one = ST.sel.length === 1 && node(ST.sel[0]), up = one && parentOf(one);
  const host = one && one.layout.type !== 'none' ? one : up && up.layout.type !== 'none' ? up : null;   // the selected layout, or the one the selection sits in
  if (host) host.children.push(n);
  else {
    const r = view.getBoundingClientRect(), c = toWorldXY(r.width / 2, r.height / 2);
    n.x = Math.round(clamp(c[0], 0, ST.doc.w) - n.w / 2); n.y = Math.round(clamp(c[1], 0, ST.doc.h) - n.h / 2);
    while (ST.doc.nodes.some(m => m.x === n.x && m.y === n.y)) { n.x += 16; n.y += 16; }
    ST.doc.nodes.push(n);
  }
  ST.sel = [n.id]; refresh(); commit();
}
function addShape(type) { insert(mk({ type, ...NEW[type] })); }

async function addImages(files) {
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    const url = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(f); });
    const { id, im } = await addAsset(url);
    const iw = im.naturalWidth || 200, ih = im.naturalHeight || 200, s = Math.min(1, ST.doc.w * .6 / iw, ST.doc.h * .6 / ih);
    insert(mk({ name: f.name.replace(/\.\w+$/, '') || 'Image', w: Math.round(iw * s), h: Math.round(ih * s), fill: { type: 'image', asset: id, fit: 'cover' } }));
  }
}

function group() {
  const ns = ordered(topSel());
  if (!ns.length) return;
  const p = parentOf(ns[0]);
  if (ns.some(n => parentOf(n) !== p)) return toast('Group works on layers that share the same parent.');
  const list = siblings(ns[0]), b = unionBox(ns.map(n => localBox(n))), gx = Math.floor(b.x), gy = Math.floor(b.y);
  const g = mk({ name: 'Group', x: gx, y: gy, w: Math.ceil(b.x + b.w) - gx, h: Math.ceil(b.y + b.h) - gy, fill: { type: 'none' } });
  list.splice(Math.max(...ns.map(n => list.indexOf(n))) + 1, 0, g);
  for (const n of ns) { list.splice(list.indexOf(n), 1); n.x -= gx; n.y -= gy; n.ax = n.ay = 'scale'; }
  g.children = ns;
  ST.sel = [g.id]; refresh(); commit();
}
function ungroup() {
  const out = [];
  for (const g of topSel()) {
    if (!g.children.length) continue;
    const list = siblings(g), P = pm(g).inverse();
    const placed = g.children.map(k => { const L = P.multiply(wm(k)), c = L.transformPoint(new DOMPoint(k.w / 2, k.h / 2)); return [k, normRot(Math.atan2(L.b, L.a) / D2R), r2(c.x - k.w / 2), r2(c.y - k.h / 2)]; });
    for (const [k, rot, x, y] of placed) { k.rot = rot; k.x = x; k.y = y; out.push(k.id); }
    list.splice(list.indexOf(g), 1, ...g.children);
  }
  if (out.length) { ST.sel = out; refresh(); commit(); }
}
function dup() {
  const ids = [];
  for (const n of topSel()) { const c = cloneFresh(n), list = siblings(n); c.x += 16; c.y += 16; list.splice(list.indexOf(n) + 1, 0, c); ids.push(c.id); }
  if (ids.length) { ST.sel = ids; refresh(); commit(); }
}
function del() {
  const ns = topSel();
  if (!ns.length) return;
  for (const n of ns) { const l = siblings(n); l.splice(l.indexOf(n), 1); }
  ST.sel = []; refresh(); commit();
}
function order(d) {
  const ns = ordered(topSel());
  if (!ns.length) return;
  if (d < 0) ns.reverse();
  for (const n of ns) { const l = siblings(n), i = l.indexOf(n); l.splice(i, 1); l.splice(clamp(i + d, 0, l.length), 0, n); }
  refresh(); commit();
}
function nudgeWorld(n, dx, dy) { const [lx, ly] = rotv(dx, dy, -worldRot(parentOf(n))); n.x = r2(n.x + lx); n.y = r2(n.y + ly); }
/* One layer aligns to its parent (or the artboard); several align to their shared bounds. */
function align(mode) {
  const ns = topSel().filter(n => !n.locked);
  if (!ns.length) return;
  const boxes = ns.map(worldBox), p = parentOf(ns[0]);
  const T = ns.length > 1 ? unionBox(boxes) : p ? worldBox(p) : { x: 0, y: 0, w: ST.doc.w, h: ST.doc.h };
  ns.forEach((n, i) => {
    const b = boxes[i];
    const dx = mode === 'l' ? T.x - b.x : mode === 'c' ? T.x + T.w / 2 - b.x - b.w / 2 : mode === 'r' ? T.x + T.w - b.x - b.w : 0;
    const dy = mode === 't' ? T.y - b.y : mode === 'm' ? T.y + T.h / 2 - b.y - b.h / 2 : mode === 'b' ? T.y + T.h - b.y - b.h : 0;
    nudgeWorld(n, dx, dy);
  });
  touch(); commit(); syncXform();
}
function dist(axis) {
  const ns = topSel().filter(n => !n.locked);
  if (ns.length < 3) return toast('Select three or more layers to distribute them.');
  const k = axis === 'h' ? 'x' : 'y', s = axis === 'h' ? 'w' : 'h';
  const items = ns.map(n => ({ n, b: worldBox(n) })).sort((a, b) => a.b[k] - b.b[k]);
  const first = items[0].b, last = items[items.length - 1].b;
  const gap = (last[k] + last[s] - first[k] - items.reduce((t, i) => t + i.b[s], 0)) / (items.length - 1);
  let cur = first[k];
  for (const it of items) { const d = cur - it.b[k]; nudgeWorld(it.n, axis === 'h' ? d : 0, axis === 'h' ? 0 : d); cur += it.b[s] + gap; }
  touch(); commit(); syncXform();
}

let clipboard = [];
function copy() { clipboard = ordered(topSel()).map(n => ({ n: clone(n), pid: (parentOf(n) || {}).id })); }
function paste() {
  if (!clipboard.length) return;
  const ids = [];
  for (const item of clipboard) {
    item.n.x += 16; item.n.y += 16;
    const c = cloneFresh(item.n), p = node(item.pid);
    (p ? p.children : ST.doc.nodes).push(c); ids.push(c.id);
  }
  ST.sel = ids; refresh(); commit();
}

function fitText(n) {
  const x = mkCanvas(1, 1).getContext('2d');
  x.font = `${n.italic ? 'italic ' : ''}${n.weight} ${n.size}px "${n.font}", sans-serif`;
  if ('letterSpacing' in x) x.letterSpacing = n.spacing + 'px';
  const lines = String(n.text).split('\n');
  resizeNode(n, Math.ceil(Math.max(...lines.map(l => x.measureText(l).width)) + n.size * .5), Math.ceil(lines.length * n.size * n.lineH + n.size * .3));
}

/* Move a layer next to or into another (layers panel drag and drop), keeping it where it is on screen. */
function moveNode(id, tid, pos) {
  const n = node(id), t = node(tid);
  if (!n || !t) return;
  for (let p = t; p; p = parentOf(p)) if (p === n) return toast('A layer cannot go inside itself.');
  const M = wm(n), np = pos === 'inside' ? t : parentOf(t), P = np ? wm(np) : new DOMMatrix();
  const from = siblings(n); from.splice(from.indexOf(n), 1);
  const dest = np ? np.children : ST.doc.nodes;
  dest.splice(pos === 'inside' ? dest.length : dest.indexOf(t) + (pos === 'above' ? 1 : 0), 0, n);
  const L = P.inverse().multiply(M), c = L.transformPoint(new DOMPoint(n.w / 2, n.h / 2));
  n.rot = normRot(Math.atan2(L.b, L.a) / D2R); n.x = r2(c.x - n.w / 2); n.y = r2(c.y - n.h / 2);
  refresh(); commit();
}

function applyStyle(st) {
  const ns = selNodes();
  if (!ns.length) return toast('Select a layer first, then pick a style.');
  const full = mk({ ...st });
  for (const n of ns) for (const k of STYLE_KEYS) { if (st[k] === undefined && (k === 'radius' || k === 'corner' || k === 'corners')) continue; n[k] = clone(full[k]); }
  touch(); commit(); renderInspector();
}

function buildKit() {
  const t = theme(), K = kit(t), W = 1180, gap = 44;
  const nodes = ELEMENTS.map(([id]) => mk(K[id]()));
  layoutPass(nodes); layoutPass(nodes);
  nodes.sort((a, b) => b.h - a.h);                             // tallest first, then fill rows left to right
  let x = gap, y = gap, rowH = 0;
  for (const n of nodes) {
    if (x + n.w > W - gap && x > gap) { x = gap; y += rowH + gap; rowH = 0; }
    n.x = x; n.y = y; x += n.w + gap; rowH = Math.max(rowH, n.h);
  }
  ST.doc = { w: W, h: y + rowH + gap + 8, bg: t.bg, nodes };
  ST.sel = []; refresh(); commit(); fitView();
  toast(`Built the ${t.name} kit. Undo brings back the previous artboard.`);
}

function buildScreen(id, name) {
  const t = theme(), d = screenDoc(id, t);
  ST.doc = { ...d, nodes: d.nodes.map(mk) };
  ST.sel = []; refresh(); commit(); fitView();
  toast(`Built the ${t.name} ${name}. Undo brings back the previous artboard.`);
}

function newDoc() {
  ST.doc = { w: 960, h: 540, bg: '#00000000', nodes: [] };
  ST.sel = []; refresh(); commit(); fitView();
  toast('Started a blank artboard. Undo brings back the previous one.');
}

const ACT = {
  add: t => t === 'image' ? $('#imgFile').click() : addShape(t),
  undo: () => undo(-1), redo: () => undo(1),
  group, ungroup, dup, del, align, dist,
  front: () => order(1e6), back: () => order(-1e6),
  snap: () => { ST.snap.obj = !ST.snap.obj; updateBar(); },
  grid: () => { ST.snap.grid = !ST.snap.grid; updateBar(); redraw(false); },
  zoom: a => { const r = view.getBoundingClientRect(); a === 'fit' ? fitView() : zoomAt(a === 'in' ? 1.25 : .8, r.width / 2, r.height / 2); },
  new: newDoc, open: () => $('#projFile').click(), save: saveProject, export: openExport,
  panel: side => { document.body.classList.toggle('show-' + side); document.body.classList.remove('show-' + (side === 'left' ? 'right' : 'left')); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) { const [a, arg] = b.dataset.act.split(':'); ACT[a](arg); }
});

window.addEventListener('keydown', e => {
  if (e.target.matches('input, textarea, select')) { if (e.key === 'Escape') e.target.blur(); return; }
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if ($('#exportDlg').open || (e.target.closest('button') && (k === ' ' || k === 'enter'))) return;
  let done = true;
  if (k === ' ') { spaceDown = true; view.style.cursor = 'grab'; }
  else if (mod && k === 'z') undo(e.shiftKey ? 1 : -1);
  else if (mod && k === 'y') undo(1);
  else if (mod && k === 'd') dup();
  else if (mod && k === 'c') copy();
  else if (mod && k === 'x') { copy(); del(); }
  else if (mod && k === 'g') e.shiftKey ? ungroup() : group();
  else if (mod && k === 'a') select(ST.doc.nodes.filter(n => n.visible && !n.locked).map(n => n.id));
  else if (mod && k === '0') fitView();
  else if (mod && k === '1') { const r = view.getBoundingClientRect(); zoomAt(1 / ST.view.z, r.width / 2, r.height / 2); }
  else if (mod) done = false;
  else if (k === 'delete' || k === 'backspace') del();
  else if (k === 'escape') select([]);
  else if (e.code === 'BracketRight') order(e.shiftKey ? 1e6 : 1);
  else if (e.code === 'BracketLeft') order(e.shiftKey ? -1e6 : -1);
  else if (k.startsWith('arrow')) {
    const s = e.shiftKey ? 10 : 1, dx = k === 'arrowleft' ? -s : k === 'arrowright' ? s : 0, dy = k === 'arrowup' ? -s : k === 'arrowdown' ? s : 0;
    const ns = topSel().filter(n => !n.locked);
    if (ns.length) { for (const n of ns) { n.x += dx; n.y += dy; } touch(); commit(); syncXform(); }
  }
  else if (k === 'r') addShape('rect');
  else if (k === 'o') addShape('ellipse');
  else if (k === 't') addShape('text');
  else done = false;
  if (done) e.preventDefault();
});
window.addEventListener('keyup', e => { if (e.key === ' ') { spaceDown = false; view.style.cursor = ''; } });
window.addEventListener('paste', e => {
  if (e.target.matches('input, textarea')) return;
  const files = [...(e.clipboardData ? e.clipboardData.files : [])].filter(f => f.type.startsWith('image/'));
  if (files.length) addImages(files); else paste();
  e.preventDefault();
});

/* ---------- layers panel ---------- */

const TYPE_ICON = { rect: 'rect', ellipse: 'ellipse', polygon: 'polygon', star: 'star', ring: 'ring', shape: 'shape', text: 'text' };
function renderLayers() {
  const box = $('#layers'), top = box.scrollTop, rows = [];
  (function rec(list, depth) {
    for (let i = list.length - 1; i >= 0; i--) {
      const n = list[i], r = el('div', { class: 'layer' + (ST.sel.includes(n.id) ? ' on' : '') + (n.visible ? '' : ' hid'), draggable: true });
      r.dataset.id = n.id; r.style.paddingLeft = (8 + depth * 14) + 'px';
      const flag = (key, on, off, label) => el('button', { class: n[key] === (key === 'locked') ? '' : 'quiet', html: icon(n[key] ? on : off), title: label, 'aria-label': label, onclick: ev => { ev.stopPropagation(); n[key] = !n[key]; refresh(); commit(); } });
      r.append(...[
        el('span', { class: 'ico', html: icon(n.fill.type === 'image' ? 'image' : n.children.length ? 'frame' : TYPE_ICON[n.type]) }),
        el('span', { class: 'nm', textContent: n.name }),
        n.mask !== 'none' && el('span', { class: 'tag', textContent: 'mask' }),
        flag('locked', 'lock', 'unlock', n.locked ? 'Unlock' : 'Lock'),
        flag('visible', 'eye', 'eyeoff', n.visible ? 'Hide' : 'Show')].filter(Boolean));
      rows.push(r); rec(n.children, depth + 1);
    }
  })(ST.doc.nodes, 0);
  box.textContent = '';
  if (rows.length) box.append(...rows); else box.append(el('p', { class: 'empty', textContent: 'No layers yet. Add a shape from the toolbar or pick a preset.' }));
  box.scrollTop = top;
}
(function layerEvents() {
  const box = $('#layers');
  let dragId = null, pos = null;
  const clear = () => box.querySelectorAll('.drop-above,.drop-below,.drop-inside').forEach(r => r.classList.remove('drop-above', 'drop-below', 'drop-inside'));
  box.addEventListener('click', e => {
    const r = e.target.closest('.layer');
    if (!r || e.target.closest('input')) return;
    const id = r.dataset.id;
    select(e.shiftKey || e.ctrlKey || e.metaKey ? (ST.sel.includes(id) ? ST.sel.filter(i => i !== id) : [...ST.sel, id]) : [id]);
  });
  box.addEventListener('dblclick', e => {
    const r = e.target.closest('.layer'), n = r && node(r.dataset.id), nm = r && $('.nm', r);
    if (!n || !nm) return;
    const i = el('input', { type: 'text', class: 'rename', id: 'rename', value: n.name, 'aria-label': 'Layer name' });
    nm.replaceWith(i); i.focus(); i.select();
    i.onkeydown = ev => { if (ev.key === 'Enter') i.blur(); };
    i.onblur = () => { n.name = i.value.trim() || n.name; commit(); renderLayers(); renderInspector(); };
  });
  box.addEventListener('dragstart', e => { const r = e.target.closest('.layer'); if (!r) return; dragId = r.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
  box.addEventListener('dragover', e => {
    const r = e.target.closest('.layer');
    if (!r || !dragId) return;
    e.preventDefault(); clear();
    const b = r.getBoundingClientRect(), f = (e.clientY - b.top) / b.height;
    pos = f < .3 ? 'above' : f > .7 ? 'below' : 'inside';
    r.classList.add('drop-' + pos);
  });
  box.addEventListener('dragleave', clear);
  box.addEventListener('drop', e => {
    e.preventDefault(); clear();
    const r = e.target.closest('.layer');
    if (r && dragId && r.dataset.id !== dragId) moveNode(dragId, r.dataset.id, pos);
    dragId = null;
  });
  box.addEventListener('dragend', () => { dragId = null; clear(); });
})();

/* ---------- inspector ---------- */

const get = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
const set = (o, p, v) => { const ks = p.split('.'), last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };
const fidOf = p => 'f-' + p.replace(/\W/g, '-');
const opts = list => list.map(v => Array.isArray(v) ? v : [v, String(v)[0].toUpperCase() + String(v).slice(1)]);

/* One labelled control bound to a property path on every selected node.
   Typing updates the canvas live; the undo step is taken when the control settles. */
function F(label, path, type = 'num', o = {}) {
  const n0 = selNodes()[0], id = fidOf(path), mul = o.mul || 1;
  let val = get(n0, path);
  const write = v => { for (const n of selNodes()) o.fn ? o.fn(n, v) : set(n, path, v); touch(); };
  const done = () => { commit(); if (o.rebuild) { renderInspector(); renderLayers(); } };
  const lim = v => clamp(v, o.min != null ? o.min : -1e5, o.max != null ? o.max : 1e5);
  let ctl;
  if (type === 'num') {
    ctl = el('input', { id, type: 'number', step: o.step || 1, value: r2(val * mul) });
    ctl.oninput = () => { const v = parseFloat(ctl.value); if (!isNaN(v)) write(lim(v) / mul); };
    ctl.onchange = done;
  } else if (type === 'range') {
    const a = { min: o.min || 0, max: o.max != null ? o.max : 100, step: o.step || 1 };
    const r = el('input', { id: id + '-r', type: 'range', ...a, value: val * mul, 'aria-label': label }), nb = el('input', { id, type: 'number', ...a, value: r2(val * mul) });
    r.oninput = () => { nb.value = r.value; write(+r.value / mul); };
    nb.oninput = () => { const v = parseFloat(nb.value); if (isNaN(v)) return; r.value = v; write(lim(v) / mul); };
    r.onchange = nb.onchange = done;
    ctl = el('div', { class: 'duo' }, r, nb);
  } else if (type === 'color') {
    const c = el('input', { id, type: 'color', value: hex6(val) }), al = el('input', { id: id + '-a', type: 'range', min: 0, max: 100, value: Math.round(rgba(val)[3] * 100), title: 'Opacity', 'aria-label': label + ' opacity' });
    c.oninput = al.oninput = () => write(withAlpha(c.value, al.value / 100));
    c.onchange = al.onchange = done;
    ctl = el('div', { class: 'duo color' }, c, al);
  } else if (type === 'select') {
    ctl = el('select', { id }, opts(o.options).map(([v, t]) => el('option', { value: v, textContent: t })));
    ctl.value = val;
    ctl.onchange = () => { write(o.num ? +ctl.value : ctl.value); done(); };
  } else if (type === 'check') {
    ctl = el('input', { id, type: 'checkbox', checked: !!val });
    ctl.onchange = () => { write(ctl.checked); done(); };
  } else if (type === 'text') {
    ctl = el('textarea', { id, rows: 2, value: val });
    ctl.oninput = () => write(ctl.value);
    ctl.onchange = done;
  }
  return el('div', { class: 'row' }, el('label', { for: id, textContent: label }), ctl);
}

function sect(title, body, onPath) {
  const on = onPath ? !!get(selNodes()[0], onPath) : true, s = el('section', { class: 'sec' + (on ? '' : ' off') }), head = el('div', { class: 'sech' });
  if (onPath) {
    const cb = el('input', { type: 'checkbox', id: 'on-' + fidOf(onPath), checked: on });
    cb.onchange = () => { for (const n of selNodes()) set(n, onPath, cb.checked); s.classList.toggle('off', !cb.checked); touch(); commit(); };
    head.append(cb, el('label', { for: cb.id, textContent: title }));
  } else head.append(el('span', { textContent: title }));
  s.append(head, el('div', { class: 'secb' }, body));
  return s;
}

const PAINTS = [['none', 'None'], ['solid', 'Solid'], ['linear', 'Linear gradient'], ['radial', 'Radial gradient'], ['conic', 'Conic gradient'], ['image', 'Image']];
function paintUI(path) {
  const p = get(selNodes()[0], path), rows = [F('Paint', path + '.type', 'select', { options: PAINTS, rebuild: true })];
  if (p.type === 'solid') rows.push(F('Color', path + '.color', 'color'));
  if (p.type === 'linear' || p.type === 'radial' || p.type === 'conic') {
    if (p.type !== 'radial') rows.push(F('Angle', path + '.angle', 'range', { max: 360 }));
    if (p.type !== 'linear') rows.push(F('Center X', path + '.cx', 'range', { mul: 100 }), F('Center Y', path + '.cy', 'range', { mul: 100 }));
    if (p.type === 'radial') rows.push(F('Size', path + '.scale', 'range', { min: 10, max: 300, mul: 100 }));
    rows.push(stopsUI(path + '.stops'));
  }
  if (p.type === 'image') {
    const im = IMG[p.asset], pickId = fidOf(path) + '-file';
    const file = el('input', { type: 'file', id: pickId, accept: 'image/*', hidden: true });
    file.onchange = async () => {
      const f = file.files[0]; if (!f) return;
      const url = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(f); });
      const { id } = await addAsset(url);
      for (const n of selNodes()) set(n, path + '.asset', id);
      touch(); commit(); renderInspector();
    };
    rows.push(el('div', { class: 'row' }, el('label', { for: pickId, textContent: 'File' }),
      el('button', { class: 'mini', textContent: im && im.naturalWidth ? `Replace (${im.naturalWidth} × ${im.naturalHeight})` : 'Choose an image', onclick: () => file.click() }), file),
      F('Fit', path + '.fit', 'select', { options: ['cover', 'contain', 'stretch', 'tile'] }));
  }
  return rows;
}
function stopsUI(path) {
  const cur = () => get(selNodes()[0], path), box = el('div', { class: 'stops' }), bar = el('div', { class: 'gbar' });
  const paintBar = () => { bar.style.backgroundImage = `linear-gradient(90deg, ${cur().map(([t, c]) => `${c} ${t * 100}%`).join(', ')})`; };
  const each = fn => { for (const n of selNodes()) fn(get(n, path)); touch(); };
  paintBar(); box.append(bar);
  cur().forEach((s, i) => {
    const id = fidOf(path) + '-' + i;
    const c = el('input', { type: 'color', id, value: hex6(s[1]), 'aria-label': 'Stop colour' });
    const a = el('input', { type: 'range', id: id + '-a', min: 0, max: 100, value: Math.round(rgba(s[1])[3] * 100), title: 'Opacity', 'aria-label': 'Stop opacity' });
    const t = el('input', { type: 'number', id: id + '-t', min: 0, max: 100, value: Math.round(s[0] * 100), title: 'Position %', 'aria-label': 'Stop position' });
    const x = el('button', { textContent: '×', title: 'Remove this stop', disabled: cur().length <= 2 });
    c.oninput = a.oninput = t.oninput = () => { each(st => { if (st[i]) { st[i][1] = withAlpha(c.value, a.value / 100); st[i][0] = clamp((parseFloat(t.value) || 0) / 100, 0, 1); } }); paintBar(); };
    c.onchange = a.onchange = commit;
    t.onchange = () => { each(st => st.sort((p, q) => p[0] - q[0])); commit(); renderInspector(); };
    x.onclick = () => { each(st => st.splice(i, 1)); commit(); renderInspector(); };
    box.append(el('div', { class: 'stop' }, c, a, t, x));
  });
  box.append(el('button', { class: 'mini', textContent: 'Add a stop', onclick: () => {
    each(st => { let k = 0; for (let j = 1; j < st.length - 1; j++) if (st[j + 1][0] - st[j][0] > st[k + 1][0] - st[k][0]) k = j; st.splice(k + 1, 0, [(st[k][0] + st[k + 1][0]) / 2, st[k][1]]); });
    commit(); renderInspector();
  } }));
  return box;
}

const AX = { ax: [['start', 'Left'], ['center', 'Center'], ['end', 'Right'], ['stretch', 'Stretch'], ['scale', 'Scale']], ay: [['start', 'Top'], ['center', 'Middle'], ['end', 'Bottom'], ['stretch', 'Stretch'], ['scale', 'Scale']] };
function anchorsUI(n) {
  const g = el('div', { class: 'anch', role: 'group', 'aria-label': 'Pin to a corner, edge or the center' });
  for (const ay of ['start', 'center', 'end']) for (const ax of ['start', 'center', 'end']) {
    const name = `${AX.ay.find(v => v[0] === ay)[1]} ${AX.ax.find(v => v[0] === ax)[1].toLowerCase()}`;
    g.append(el('button', { class: n.ax === ax && n.ay === ay ? 'on' : '', title: name, 'aria-label': name, onclick: () => { for (const m of selNodes()) { m.ax = ax; m.ay = ay; } commit(); renderInspector(); } }));
  }
  return [el('div', { class: 'row' }, el('label', { textContent: 'Pin to' }), g),
    F('Horizontal', 'ax', 'select', { options: AX.ax, rebuild: true }), F('Vertical', 'ay', 'select', { options: AX.ay, rebuild: true }),
    el('p', { class: 'note', textContent: parentOf(n) ? 'Applies when the parent layer is resized.' : 'Applies when the artboard is resized.' })];
}

const TYPES = [['rect', 'Rectangle'], ['ellipse', 'Ellipse'], ['polygon', 'Polygon'], ['star', 'Star'], ['ring', 'Ring / arc'], ['shape', 'Preset shape'], ['text', 'Text']];
const FONTS = [['Barlow Semi Condensed', [400, 500, 600, 700]], ['Cinzel', [700, 900]], ['Orbitron', [500, 700, 900]], ['Press Start 2P', [400]], ['Rajdhani', [500, 700]], ['Fredoka', [500, 700]], ['Bangers', [400]], ['VT323', [400]], ['Black Ops One', [400]], ['Patrick Hand', [400]]];
const FONT_LIST = [...FONTS.map(f => f[0]), 'system-ui', 'Georgia', 'Courier New', 'Impact', 'Arial Black'];
function shapeUI(n) {
  const rows = [F('Type', 'type', 'select', { options: TYPES, rebuild: true })];
  if (n.type === 'rect') rows.push(
    F('Radius', 'radius', 'range', { max: Math.max(8, Math.ceil(Math.min(n.w, n.h) / 2)) }),
    F('Corner style', 'corner', 'select', { options: [['round', 'Round'], ['chamfer', 'Chamfer (cut)'], ['notch', 'Notch (scooped)']] }),
    el('div', { class: 'row' }, el('label', { textContent: 'Corners' }), el('div', { class: 'cgrid' }, [0, 1, 3, 2].map(i => {
      const c = el('input', { type: 'checkbox', id: 'f-corner-' + i, checked: !!n.corners[i], title: ['Top left', 'Top right', 'Bottom right', 'Bottom left'][i] });
      c.setAttribute('aria-label', c.title);
      c.onchange = () => { for (const m of selNodes()) m.corners[i] = c.checked ? 1 : 0; touch(); commit(); };
      return c;
    }))));
  if (n.type === 'polygon') rows.push(F('Sides', 'sides', 'range', { min: 3, max: 12 }), F('Roundness', 'round', 'range', { max: 60 }));
  if (n.type === 'star') rows.push(F('Points', 'points', 'range', { min: 3, max: 16 }), F('Inner radius', 'inner', 'range', { min: 10, max: 95, mul: 100 }), F('Roundness', 'round', 'range', { max: 40 }));
  if (n.type === 'ring') rows.push(F('Thickness', 'ringT', 'range', { min: 2, max: 100, mul: 100 }), F('Start', 'ringStart', 'range', { max: 360 }), F('Sweep', 'ringSweep', 'range', { min: 1, max: 360 }));
  if (n.type === 'shape') rows.push(F('Shape', 'kind', 'select', { options: Object.keys(KINDS) }), F('Amount', 'amt', 'range', { mul: 100 }), F('Roundness', 'round', 'range', { max: 40 }), F('Mirror', 'flip', 'check'));
  if (n.type === 'text') rows.push(
    F('Text', 'text', 'text'), F('Font', 'font', 'select', { options: FONT_LIST.map(f => [f, f]) }), F('Size', 'size', 'range', { min: 6, max: 200 }),
    F('Weight', 'weight', 'select', { options: [[400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [900, 'Black']], num: true }),
    F('Italic', 'italic', 'check'), F('Align', 'align', 'select', { options: ['left', 'center', 'right'] }),
    F('Spacing', 'spacing', 'range', { min: -5, max: 40, step: .5 }), F('Line height', 'lineH', 'range', { min: 80, max: 250, mul: 100 }),
    el('button', { class: 'mini', textContent: 'Fit the box to the text', onclick: () => { selNodes().filter(m => m.type === 'text').forEach(fitText); touch(); commit(); syncXform(); } }));
  return rows;
}

function renderInspector() {
  const box = $('#insp'), top = box.scrollTop, ns = selNodes(), n = ns[0];
  $('#selName').textContent = !n ? 'Artboard' : ns.length > 1 ? ns.length + ' layers' : n.name;
  box.textContent = '';
  if (!n) { box.append(...artboardUI()); return; }
  const xf = (k, lab, cls, fn) => {
    const i = el('input', { type: 'number', id: 't-' + k, step: 1, value: r2(n[k]) });
    i.oninput = () => { const v = parseFloat(i.value); if (isNaN(v)) return; for (const m of selNodes()) fn ? fn(m, v) : (m[k] = v); touch(); };
    i.onchange = commit;
    return el('div', { class: 'xf ' + cls }, el('label', { for: i.id, textContent: lab }), i);
  };
  const L = n.layout.type;
  box.append(
    sect('Transform', [
      el('div', { class: 'xgrid' }, xf('x', 'X', 'x'), xf('y', 'Y', 'y'), xf('w', 'W', '', (m, v) => resizeNode(m, v, m.h)), xf('h', 'H', '', (m, v) => resizeNode(m, m.w, v))),
      F('Rotation', 'rot', 'range', { max: 360 }), F('Opacity', 'opacity', 'range', { mul: 100 }), F('Blend', 'blend', 'select', { options: BLENDS })]),
    sect('Anchors', anchorsUI(n)),
    sect('Shape', shapeUI(n)),
    sect('Fill', paintUI('fill')),
    sect('Outline', [F('Width', 'outline.width', 'range', { max: 40, step: .5 }), F('Position', 'outline.align', 'select', { options: ['inside', 'center', 'outside'] }),
      F('Dash', 'outline.dash', 'check', { rebuild: true }),
      ...(n.outline.dash ? [F('Dash length', 'outline.dashLen', 'range', { min: 1, max: 60, step: .5 }), F('Dash gap', 'outline.dashGap', 'range', { max: 60, step: .5 })] : []),
      ...paintUI('outline.paint')], 'outline.on'),
    sect('Shadow', [F('Color', 'shadow.color', 'color'), F('X', 'shadow.x', 'range', { min: -60, max: 60 }), F('Y', 'shadow.y', 'range', { min: -60, max: 60 }), F('Blur', 'shadow.blur', 'range', { max: 80 })], 'shadow.on'),
    sect('Inner shadow', [F('Color', 'inShadow.color', 'color'), F('X', 'inShadow.x', 'range', { min: -40, max: 40 }), F('Y', 'inShadow.y', 'range', { min: -40, max: 40 }), F('Blur', 'inShadow.blur', 'range', { max: 60 })], 'inShadow.on'),
    sect('Glow', [F('Color', 'glow.color', 'color'), F('Size', 'glow.size', 'range', { max: 80 }), F('Strength', 'glow.strength', 'range', { min: .2, max: 5, step: .1 })], 'glow.on'),
    sect('Inner glow', [F('Color', 'inGlow.color', 'color'), F('Size', 'inGlow.size', 'range', { max: 60 }), F('Strength', 'inGlow.strength', 'range', { min: .2, max: 5, step: .1 })], 'inGlow.on'),
    sect('Bevel', [F('Size', 'bevel.size', 'range', { min: 1, max: 30 }), F('Strength', 'bevel.strength', 'range', { max: 100, mul: 100 }), F('Light angle', 'bevel.angle', 'range', { max: 360 }), F('Highlight', 'bevel.hi', 'color'), F('Shade', 'bevel.lo', 'color'), F('Soft', 'bevel.soft', 'check')], 'bevel.on'),
    sect('Pattern', [F('Pattern', 'pattern.type', 'select', { options: Object.keys(PATTERNS) }), F('Color', 'pattern.color', 'color'), F('Size', 'pattern.size', 'range', { min: 2, max: 80 }), F('Thickness', 'pattern.thick', 'range', { min: 5, max: 100, mul: 100 }), F('Angle', 'pattern.angle', 'range', { max: 180 }), F('Blend', 'pattern.blend', 'select', { options: BLENDS })], 'pattern.on'),
    sect('Noise', [F('Amount', 'noise.amount', 'range', { max: 100, mul: 100 }), F('Grain size', 'noise.scale', 'range', { min: .5, max: 8, step: .5 }), F('Monochrome', 'noise.mono', 'check'), F('Seed', 'noise.seed', 'num', { min: 0, max: 9999 }), F('Blend', 'noise.blend', 'select', { options: BLENDS })], 'noise.on'),
    sect('Blur', [F('Amount', 'blur.size', 'range', { max: 60 })], 'blur.on'),
    sect('Dither', [F('Levels', 'dither.levels', 'range', { min: 2, max: 16 }), F('Pixel size', 'dither.size', 'range', { min: 1, max: 8 }), F('Matrix', 'dither.matrix', 'select', { options: [[2, 'Bayer 2 × 2'], [4, 'Bayer 4 × 4'], [8, 'Bayer 8 × 8']], num: true }), F('Dither alpha', 'dither.alpha', 'check')], 'dither.on'),
    sect('Children', [
      F('Clip to shape', 'clip', 'check'),
      F('Layout', 'layout.type', 'select', { options: [['none', 'Free'], ['row', 'Row'], ['column', 'Column'], ['grid', 'Grid']], rebuild: true }),
      ...(L === 'none' ? [] : [F('Gap', 'layout.gap', 'range', { max: 80 }), F('Padding', 'layout.pad', 'range', { max: 80 }),
        L === 'grid' ? F('Columns', 'layout.cols', 'range', { min: 1, max: 12 }) : F('Align', 'layout.align', 'select', { options: ['start', 'center', 'end', 'stretch'] }),
        F('Fit to content', 'layout.fit', 'check')]),
      F('Use as mask', 'mask', 'select', { options: [['none', 'No'], ['alpha', 'Mask its siblings'], ['invert', 'Mask its siblings, inverted']], rebuild: true }),
      el('p', { class: 'note', textContent: 'Drag layers onto this one in the Layers panel to make them its children.' })]),
  );
  box.scrollTop = top;
}
/* Keep the transform fields in step while dragging on the canvas. */
function syncXform() {
  const n = selNodes()[0];
  if (!n) return;
  const put = (id, v) => { const i = document.getElementById(id); if (i && document.activeElement !== i) i.value = r2(v); };
  for (const k of ['x', 'y', 'w', 'h']) put('t-' + k, n[k]);
  put('f-rot', n.rot); put('f-rot-r', n.rot);
}

function artboardUI() {
  const d = ST.doc;
  const resize = (w, h) => { const ow = d.w, oh = d.h; d.w = clamp(Math.round(w) || ow, 16, 8192); d.h = clamp(Math.round(h) || oh, 16, 8192); applyAnchors({ w: d.w, h: d.h, children: d.nodes }, ow, oh); touch(); commit(); fitView(); renderInspector(); };
  const num = (lab, k) => { const i = el('input', { type: 'number', id: 'ab-' + k, min: 16, max: 8192, value: d[k] }); i.onchange = () => resize(k === 'w' ? i.value : d.w, k === 'h' ? i.value : d.h); return el('div', { class: 'row' }, el('label', { for: i.id, textContent: lab }), i); };
  const sizes = [[960, 540], [1280, 720], [1920, 1080], [1080, 1920], [512, 512], [1024, 1024]];
  const pre = el('select', { id: 'ab-size' }, el('option', { value: '', textContent: 'Choose a size' }), sizes.map(([w, h]) => el('option', { value: w + 'x' + h, textContent: `${w} × ${h}` })));
  pre.onchange = () => { if (pre.value) resize(...pre.value.split('x').map(Number)); };
  const c = el('input', { type: 'color', id: 'ab-bg', value: hex6(d.bg) }), a = el('input', { type: 'range', id: 'ab-bg-a', min: 0, max: 100, value: Math.round(rgba(d.bg)[3] * 100), title: 'Opacity', 'aria-label': 'Background opacity' });
  c.oninput = () => { if (+a.value === 0) a.value = 100; d.bg = withAlpha(c.value, a.value / 100); redraw(); };
  a.oninput = () => { d.bg = withAlpha(c.value, a.value / 100); redraw(); };
  c.onchange = a.onchange = commit;
  const keys = [['Drag', 'Move. Shift locks the axis, Alt ignores snapping'], ['Handles', 'Resize. Shift keeps proportions'], ['Round handle', 'Rotate. Shift steps by 15°'],
    ['Double-click', 'Step inside a group'], ['Ctrl + click', 'Pick the deepest layer'], ['Ctrl + G', 'Group. Add Shift to ungroup'], ['Ctrl + D', 'Duplicate'],
    ['[ and ]', 'Send backward, bring forward. Shift goes all the way'], ['Arrows', 'Nudge 1 px. Shift for 10'], ['R, O, T', 'Add a rectangle, ellipse, text'], ['Ctrl + V', 'Paste layers or an image']];
  return [
    sect('Artboard', [num('Width', 'w'), num('Height', 'h'), el('div', { class: 'row' }, el('label', { for: 'ab-size', textContent: 'Preset' }), pre),
      el('div', { class: 'row' }, el('label', { for: 'ab-bg', textContent: 'Background' }), el('div', { class: 'duo color' }, c, a)),
      el('p', { class: 'note', textContent: 'Resizing the artboard moves top-level layers by their anchors. The background is only exported if you ask for it.' })]),
    sect('Shortcuts', [el('dl', { class: 'keys' }, keys.map(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]))]),
    sect('How things nest', [el('p', { class: 'note', html: 'Any layer can hold children. <b>Clip</b> cuts them to the parent shape, a <b>layout</b> places them in a row, column or grid, and a child marked as a <b>mask</b> cuts its siblings. Select a layer to see these under Children.' })]),
  ];
}

/* ---------- presets panel ---------- */

function drawThumb(c, tree, bg) {
  const n = mk(tree);
  layoutPass([n]); layoutPass([n]);
  const b = fullBounds(n), s = Math.min((c.width - 16) / (b.x1 - b.x0), (c.height - 16) / (b.y1 - b.y0), 2);
  const r = renderNode(n, s, { cache: new Map(), images: IMG, epoch: 0 }), x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(r.c, Math.round((c.width - r.c.width) / 2), Math.round((c.height - r.c.height) / 2));
}
let libRun = 0;
async function renderLibrary() {
  const run = ++libRun, t = theme(), K = kit(t), wbox = $('#screens'), sbox = $('#styles'), ebox = $('#elements'), jobs = [];
  wbox.textContent = ''; sbox.textContent = ''; ebox.textContent = '';
  for (const [k, name] of STYLE_SLOTS) {
    const c = el('canvas', { width: 96, height: 76 });
    sbox.append(el('button', { class: 'thumb', title: `Apply the ${name.toLowerCase()} style to the selected layers: fill, outline and effects`, onclick: () => applyStyle(t[k]) }, c, el('span', { textContent: name })));
    jobs.push([c, { w: 60, h: 40, radius: Math.min(t.r, 12), corner: t.corner || 'round', corners: t.corners || [1, 1, 1, 1], ...t[k] }]);
  }
  for (const [id, name] of ELEMENTS) {
    const c = el('canvas', { width: 232, height: 136 });
    ebox.append(el('button', { class: 'thumb', title: `Add: ${name}`, onclick: () => insert(mk(kit(theme())[id]())) }, c, el('span', { textContent: name })));
    jobs.push([c, K[id]()]);
  }
  for (const [id, name] of SCREENS) {
    const c = el('canvas', { width: 232, height: 136 }), d = screenDoc(id, t);
    wbox.append(el('button', { class: 'thumb', title: `${name}: replaces the artboard. Undo brings the old one back.`, onclick: () => buildScreen(id, name) }, c, el('span', { textContent: name })));
    jobs.push([c, { w: d.w, h: d.h, fill: d.bg, clip: true, children: d.nodes }]);
  }
  for (const [c, tree] of jobs) {                               // one thumbnail per tick keeps the page responsive
    if (run !== libRun) return;
    drawThumb(c, tree, t.bg);
    await new Promise(r => setTimeout(r));
  }
}

/* ---------- export ---------- */

const radio = name => (document.querySelector(`input[name="${name}"]:checked`) || {}).value;
const intBox = b => { const x = Math.floor(b.x), y = Math.floor(b.y); return { x, y, w: Math.max(1, Math.ceil(b.x + b.w) - x), h: Math.max(1, Math.ceil(b.y + b.h) - y) }; };
/* A copy of a nested node, re-expressed in artboard space so it can be rendered on its own. */
function bake(n) {
  const c = clone(n), ctr = wm(n).transformPoint(new DOMPoint(n.w / 2, n.h / 2));
  c.rot = worldRot(n); c.x = ctr.x - n.w / 2; c.y = ctr.y - n.h / 2; c.mask = 'none'; c.visible = true;
  return c;
}
/* What each export mode produces: [{ name, nodes, box }] with box in artboard pixels. */
function exportItems(mode) {
  const d = ST.doc, safe = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'layer';
  if (mode === 'artboard') return d.nodes.length ? [{ name: 'artboard', nodes: d.nodes, box: { x: 0, y: 0, w: d.w, h: d.h } }] : [];
  if (mode === 'selection') {
    const ns = ordered(topSel()).map(bake);
    return ns.length ? [{ name: ns.length === 1 ? safe(ns[0].name) : 'selection', nodes: ns, box: intBox(unionBox(ns.map(n => localBox(n, true)))) }] : [];
  }
  const seen = {};
  return d.nodes.filter(n => n.visible && n.mask === 'none').map(n => {
    let name = safe(n.name);
    seen[name] = (seen[name] || 0) + 1; if (seen[name] > 1) name += '-' + seen[name];
    return { name, nodes: [n], box: intBox(localBox(n, true)), src: n };
  });
}

const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c; } return t; })();
function crc32(u8) { let c = -1; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
/* A plain ZIP archive, files stored without compression (PNG and WebP are compressed already). */
function zip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
    const lh = new DataView(new ArrayBuffer(30)), ch = new DataView(new ArrayBuffer(46));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, size, true); lh.setUint32(22, size, true); lh.setUint16(26, name.length, true);
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, size, true); ch.setUint32(24, size, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
    parts.push(new Uint8Array(lh.buffer), name, f.data); central.push(new Uint8Array(ch.buffer), name);
    off += 30 + name.length + size;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, central.reduce((s, c) => s + c.length, 0), true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

/* Inside Claude the page cannot start a download itself; the "downloads" capability does it instead.
   Anywhere else (the source opened locally or on your own host) a normal download link is used. */
const hostSave = window.claude && window.claude.use ? window.claude.use('downloads').catch(() => null) : null;
async function saveFile(name, blob) {
  if (hostSave) {
    const dl = await hostSave;
    if (!dl) return toast('Saving files is not available in this view. Open the page in a browser tab, or run the source locally.');
    try { await dl.save({ filename: name, data: blob }); toast('Saved ' + name); }
    catch (e) { toast(e && e.code === 'declined' ? 'Save cancelled.' : `Could not save ${name} here (${(e && e.code) || 'error'}).`); }
    return;
  }
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('Saved ' + name);
}

function exportInfo() {
  const mode = radio('xmode'), svg = $('#xt-svg');
  svg.disabled = mode === 'atlas';
  if (svg.disabled && svg.checked) $('#xt-png').checked = true;
  const type = radio('xtype'), sc = +$('#xscale').value, items = exportItems(mode), T = type.toUpperCase();
  let msg;
  if (!items.length) msg = mode === 'selection' ? 'Nothing is selected. Close this, select the layers you want, and export again.' : 'The artboard is empty.';
  else if (mode === 'artboard' || mode === 'selection') msg = `One ${T} file, ${Math.round(items[0].box.w * sc)} × ${Math.round(items[0].box.h * sc)} px.`;
  else if (mode === 'kit') msg = `${items.length} ${T} files plus kit.json in ui-kit.zip. Each file is trimmed to its layer, effects included.`;
  else msg = `${items.length} sprites packed into atlas.${type}, with frame rectangles in atlas.json, in ui-atlas.zip.`;
  $('#exportInfo').textContent = msg; $('#exportGo').disabled = !items.length;
}
function openExport() { exportInfo(); $('#exportDlg').showModal(); }

async function runExport() {
  const mode = radio('xmode'), type = radio('xtype'), scale = +$('#xscale').value, bg = $('#xbg').checked ? ST.doc.bg : null;
  const items = exportItems(mode);
  if (!items.length) return;
  $('#exportDlg').close();
  const xenv = { cache: new Map(), images: IMG, epoch: 0 }, mime = type === 'webp' ? 'image/webp' : 'image/png';
  const raster = it => composeScene(it.nodes, it.box, scale, xenv, bg);
  const blobOf = c => new Promise(res => c.toBlob(res, mime, .95));
  const fileOf = async it => type === 'svg' ? new Blob([svgDoc(it.nodes, it.box, { scale, bg, assets: ST.assets, images: IMG })], { type: 'image/svg+xml' }) : blobOf(raster(it));
  const bytes = async blob => new Uint8Array(await blob.arrayBuffer());
  const json = o => new TextEncoder().encode(JSON.stringify(o, null, 2));
  const tag = scale > 1 && type !== 'svg' ? `@${scale}x` : '';

  if (mode === 'artboard' || mode === 'selection') return saveFile(`${items[0].name}${tag}.${type}`, await fileOf(items[0]));

  if (mode === 'kit') {
    const files = [], manifest = { app: 'HUDsmith', scale, format: type, artboard: { w: ST.doc.w, h: ST.doc.h }, elements: [] };
    for (const it of items) {
      files.push({ name: `${it.name}.${type}`, data: await bytes(await fileOf(it)) });
      manifest.elements.push({ name: it.name, file: `${it.name}.${type}`, x: it.box.x, y: it.box.y, w: it.box.w, h: it.box.h, anchor: [it.src.ax, it.src.ay] });
    }
    files.push({ name: 'kit.json', data: json(manifest) });
    return saveFile('ui-kit.zip', zip(files));
  }

  // sprite atlas: tallest first, packed into rows
  const pad = 2, sprites = items.map(it => ({ it, c: raster(it) })).sort((a, b) => b.c.height - a.c.height);
  const area = sprites.reduce((s, p) => s + (p.c.width + pad) * (p.c.height + pad), 0);
  const W = Math.max(Math.ceil(Math.sqrt(area) * 1.15), ...sprites.map(p => p.c.width + pad * 2));
  let x = pad, y = pad, rowH = 0;
  for (const p of sprites) {
    if (x + p.c.width + pad > W) { x = pad; y += rowH + pad; rowH = 0; }
    p.x = x; p.y = y; x += p.c.width + pad; rowH = Math.max(rowH, p.c.height);
  }
  const H = y + rowH + pad, sheet = mkCanvas(W, H), sx = sheet.getContext('2d'), frames = {};
  for (const p of sprites) { sx.drawImage(p.c, p.x, p.y); frames[p.it.name] = { frame: { x: p.x, y: p.y, w: p.c.width, h: p.c.height }, sourceSize: { w: p.it.box.w, h: p.it.box.h } }; }
  saveFile('ui-atlas.zip', zip([
    { name: `atlas.${type}`, data: await bytes(await blobOf(sheet)) },
    { name: 'atlas.json', data: json({ frames, meta: { app: 'HUDsmith', image: `atlas.${type}`, size: { w: W, h: H }, scale } }) }]));
}

function saveProject() { saveFile('ui-project.json', new Blob([JSON.stringify({ app: 'HUDsmith', v: 1, doc: ST.doc, assets: usedAssets() })], { type: 'application/json' })); }
async function openFiles(files) {
  const list = [...files], proj = list.find(f => /\.json$/i.test(f.name) || f.type === 'application/json');
  if (proj) {
    try { const p = JSON.parse(await proj.text()); if (!p.doc || !Array.isArray(p.doc.nodes)) throw 0; loadProject(p); toast('Opened ' + proj.name); }
    catch (e) { toast(`${proj.name} is not a project saved by this editor. Open a .json file saved with Save.`); }
    return;
  }
  addImages(list);
}

/* ---------- start ---------- */

(function init() {
  for (const b of document.querySelectorAll('[data-icon]')) { b.innerHTML = icon(b.dataset.icon); b.setAttribute('aria-label', b.title); }

  const themeSel = $('#theme');
  themeSel.append(...THEMES.map(t => el('option', { value: t.id, textContent: t.name })));
  themeSel.onchange = () => { ST.theme = themeSel.value; autosave(); renderLibrary(); };
  $('#kitBtn').onclick = buildKit;
  $('#gridSize').oninput = e => { ST.snap.size = clamp(parseInt(e.target.value) || 8, 1, 256); redraw(false); };
  $('#imgFile').onchange = e => { addImages([...e.target.files]); e.target.value = ''; };
  $('#projFile').onchange = e => { openFiles(e.target.files); e.target.value = ''; };
  $('#exportDlg').addEventListener('change', exportInfo);
  $('#exportCancel').onclick = () => $('#exportDlg').close();
  $('#exportGo').onclick = runExport;
  const stage = $('#stage');
  stage.addEventListener('dragover', e => e.preventDefault());
  stage.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files.length) openFiles(e.dataTransfer.files); });
  new ResizeObserver(resizeView).observe(stage);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => redraw(false));
  new MutationObserver(() => redraw(false)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* no storage */ }
  if (saved && saved.doc && Array.isArray(saved.doc.nodes)) { ST.theme = saved.theme || ST.theme; loadProject(saved); }
  else loadProject({ doc: starterDoc(), assets: {} });
  themeSel.value = theme().id;
  resizeView(); fitView(); updateBar(); renderLibrary();

  // canvas text needs the web fonts loaded; draw again once they are in
  if (document.fonts && document.fonts.load) {
    Promise.allSettled(FONTS.flatMap(([f, ws]) => ws.map(w => document.fonts.load(`${w} 16px "${f}"`)))).then(() => { env.epoch++; redraw(); renderLibrary(); });
  }
})();
