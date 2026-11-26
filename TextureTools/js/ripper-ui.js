'use strict';
// Ripper tab (Texture Ripper): the areas drawn over the image and how the mouse and keys edit them,
// the panel (area list, output size, preview), Extract and exporting every area.
// The areas live in state.rip (undoable); the math is in ripper.js.

const rp = {
  sel: 0,          // selected area
  pt: null,        // the point arrow keys and Delete act on: { a, kind: 'c', i } or { a, kind: 'b', e, k }
  placing: null,   // corners clicked so far for a new area (image px)
  hover: null,     // pointer in image px, for the rubber band while placing
  loupe: null,     // image point the magnifier shows while a point is dragged
  lock: true,      // keep proportions when typing a size
};
const RP_GREEN = '#2fe04f', RP_RED = '#ff5a5a', RP_INK = 'rgba(0, 0, 0, .55)';
const RP_HIT = 10, RP_HIT_SM = 8;   // screen px

const rpe = {
  list: $('#rp-list'), add: $('#rp-new'), area: $('#rp-area'), title: $('#rp-title'), del: $('#rp-del'), straight: $('#rp-straight'),
  prevBox: $('#rp-prev-box'), prev: $('#rp-prev'), prevMsg: $('#rp-prev-msg'), warn: $('#rp-warn'),
  auto: $('#rp-auto'), autoOut: $('#rp-auto-out'), w: $('#rp-w'), h: $('#rp-h'), lock: $('#rp-lock'),
  extract: $('#rp-extract'), zip: $('#rp-zip'),
};

const ripOn = () => state.tab === 'ripper' && !!state.base;
const curArea = () => state.rip[rp.sel] || null;
const toScreen = (p) => { const { ox, oy } = origin(); return [ox + p[0] * view.z, oy + p[1] * view.z]; };
const bendAt = (g, b) => ripProject(g.m, b.u, b.v);

// Leaving the tab (or the image changing under it) drops what was half done.
function ripLeave() { rp.placing = null; rp.hover = null; rp.loupe = null; rp.pt = null; }

/* ---------- drawing */
// Ring handles: the middle of each stretch of edge between corners and bends. Dragging one adds a bend.
function rpRings(a, g) {
  const out = [];
  if (!g.ok) return out;
  for (let k = 0; k < 4; k++) {
    if (a.e[k].length >= RIP_MAX_BENDS) continue;
    const ts = [0, ...a.e[k].map((b) => b.t), 1];
    for (let j = 0; j < ts.length - 1; j++) {
      const p0 = toScreen(g.edge(k, ts[j])), p1 = toScreen(g.edge(k, ts[j + 1]));
      if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 30) continue;   // too short on screen to hold one
      const t = (ts[j] + ts[j + 1]) / 2;
      out.push({ e: k, t, p: g.edge(k, t) });
    }
  }
  return out;
}

// Grid cells close to square in the output, 8 along the longer side.
function rpGridN(a, g) {
  const { w, h } = ripSize(a, g), n = (s, l) => clamp(Math.round((8 * s) / l), 2, 8);
  return w >= h ? [8, n(h, w)] : [n(w, h), 8];
}

function rpPath(pts, close) {
  vx.beginPath();
  pts.forEach((p, i) => (i ? vx.lineTo(p[0], p[1]) : vx.moveTo(p[0], p[1])));
  if (close) vx.closePath();
}
function rpDot(p, r, color, active) {
  if (active) {
    vx.beginPath(); vx.arc(p[0], p[1], r + 3.5, 0, Math.PI * 2);
    vx.lineWidth = 2; vx.strokeStyle = '#fff'; vx.stroke();
  }
  vx.beginPath(); vx.arc(p[0], p[1], r, 0, Math.PI * 2);
  vx.fillStyle = color; vx.fill();
  vx.lineWidth = 1.25; vx.strokeStyle = RP_INK; vx.stroke();
}
function rpRing(p) {
  vx.beginPath(); vx.arc(p[0], p[1], 4.5, 0, Math.PI * 2);
  vx.fillStyle = 'rgba(0, 0, 0, .4)'; vx.fill();
  vx.lineWidth = 2; vx.strokeStyle = RP_GREEN; vx.stroke();
}
function rpBadge(p, n, bad) {
  const s = String(n);
  vx.font = '700 12px ' + cssVar('--font');
  const w = Math.max(20, vx.measureText(s).width + 10), h = 20;
  vx.fillStyle = bad ? 'rgba(130, 20, 24, .85)' : 'rgba(26, 26, 26, .78)';
  vx.beginPath(); vx.roundRect(p[0] - w / 2, p[1] - h / 2, w, h, 4); vx.fill();
  vx.fillStyle = '#fff'; vx.textAlign = 'center'; vx.textBaseline = 'middle';
  vx.fillText(s, p[0], p[1] + 0.5);
}
const isActive = (ai, kind, x, y) => !!rp.pt && rp.pt.a === ai && rp.pt.kind === kind &&
  (kind === 'c' ? rp.pt.i === x : rp.pt.e === x && rp.pt.k === y);

function rpDrawArea(a, ai, sel) {
  const g = ripGeo(a);
  vx.save();
  vx.lineJoin = 'round';
  if (!g.ok) {
    // Corners that cross over: a dashed red outline, and the corners to fix it with.
    const pts = a.c.map(toScreen);
    rpPath(pts, true);
    vx.setLineDash([6, 4]); vx.lineWidth = 2; vx.strokeStyle = RP_RED; vx.stroke(); vx.setLineDash([]);
    rpBadge([pts.reduce((s, p) => s + p[0], 0) / 4, pts.reduce((s, p) => s + p[1], 0) / 4], ai + 1, true);
    a.c.forEach((c, i) => rpDot(toScreen(c), sel ? 7 : 4.5, RP_RED, sel && isActive(ai, 'c', i)));
    vx.restore();
    return;
  }
  const outline = ripOutline(g, 32).map(toScreen);
  rpPath(outline, true);
  vx.fillStyle = sel ? 'rgba(255, 236, 120, .16)' : 'rgba(255, 236, 120, .07)';
  vx.fill();
  if (state.view.ripGrid) {
    const [nu, nv] = rpGridN(a, g), N = 24;
    vx.beginPath();
    for (let i = 1; i < nu; i++) for (let j = 0; j <= N; j++) { const p = toScreen(g.map(i / nu, j / N)); j ? vx.lineTo(p[0], p[1]) : vx.moveTo(p[0], p[1]); }
    for (let i = 1; i < nv; i++) for (let j = 0; j <= N; j++) { const p = toScreen(g.map(j / N, i / nv)); j ? vx.lineTo(p[0], p[1]) : vx.moveTo(p[0], p[1]); }
    vx.lineWidth = 1;
    vx.strokeStyle = sel ? 'rgba(255, 214, 0, .75)' : 'rgba(255, 214, 0, .4)';
    vx.stroke();
  }
  rpPath(outline, true);
  vx.lineWidth = sel ? 4 : 3; vx.strokeStyle = 'rgba(0, 0, 0, .35)'; vx.stroke();
  vx.lineWidth = sel ? 2 : 1.5; vx.strokeStyle = RP_GREEN; vx.stroke();
  rpBadge(toScreen(g.map(0.5, 0.5)), ai + 1, false);
  if (sel) {
    for (const r of rpRings(a, g)) rpRing(toScreen(r.p));
    a.e.forEach((list, k) => list.forEach((b, j) => rpDot(toScreen(bendAt(g, b)), 5, RP_GREEN, isActive(ai, 'b', k, j))));
  }
  a.c.forEach((c, i) => rpDot(toScreen(c), sel ? 7 : 4.5, RP_GREEN, sel && isActive(ai, 'c', i)));
  vx.restore();
}

function rpDrawPlacing() {
  const pts = rp.placing;
  if (!pts) return;
  const line = (rp.hover ? [...pts, [rp.hover.x, rp.hover.y]] : pts).map(toScreen);
  vx.save();
  rpPath(line, line.length === 4);
  vx.setLineDash([6, 4]);
  vx.lineWidth = 3; vx.strokeStyle = 'rgba(0, 0, 0, .35)'; vx.stroke();
  vx.lineWidth = 1.5; vx.strokeStyle = RP_GREEN; vx.stroke();
  vx.setLineDash([]);
  for (const p of pts) rpDot(toScreen(p), 6, RP_GREEN, false);
  vx.restore();
}

// A magnifier beside the point being dragged, so corners can be put exactly on the photo's corners.
function rpDrawLoupe() {
  const p = rp.loupe;
  if (!p || !shown.out) return;
  const src = view.before ? shown.baseC : shown.outC, [sx, sy] = toScreen(p);
  const R = 58, mag = clamp(view.z * 4, 4, 48), half = R / mag, gap = R + 24;
  let cx = sx - gap, cy = sy - gap;
  if (cx - R < 4) cx = sx + gap;
  if (cy - R < 4) cy = sy + gap;
  vx.save();
  vx.beginPath(); vx.arc(cx, cy, R, 0, Math.PI * 2);
  vx.fillStyle = checker(); vx.fill();
  vx.save();
  vx.clip();
  vx.imageSmoothingEnabled = false;
  vx.drawImage(src, p[0] - half, p[1] - half, half * 2, half * 2, cx - R, cy - R, R * 2, R * 2);
  vx.restore();
  vx.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { vx.moveTo(cx + dx * 5, cy + dy * 5); vx.lineTo(cx + dx * 16, cy + dy * 16); }
  vx.lineWidth = 3; vx.strokeStyle = 'rgba(0, 0, 0, .55)'; vx.stroke();
  vx.lineWidth = 1.25; vx.strokeStyle = '#fff'; vx.stroke();
  vx.beginPath(); vx.arc(cx, cy, R, 0, Math.PI * 2);
  vx.lineWidth = 3; vx.strokeStyle = 'rgba(0, 0, 0, .45)'; vx.stroke();
  vx.lineWidth = 1.5; vx.strokeStyle = RP_GREEN; vx.stroke();
  vx.restore();
}

// Called by the viewer after it drew the image, while the Ripper tab is open.
function drawRip() {
  state.rip.forEach((a, i) => { if (i !== rp.sel) rpDrawArea(a, i, false); });
  if (curArea()) rpDrawArea(curArea(), rp.sel, true);
  rpDrawPlacing();
  rpDrawLoupe();
  ripPreviewSoon();
}

/* ---------- mouse */
// What is under a screen point: the selected area's corners, bends and rings first, then other
// areas' corners, then the inside of an area (selected one first), else empty image.
function rpHit(sx, sy) {
  const near = (p, r) => { const s = toScreen(p); return Math.hypot(s[0] - sx, s[1] - sy) <= r; };
  const a = curArea();
  if (a) {
    for (let i = 0; i < 4; i++) if (near(a.c[i], RP_HIT)) return { type: 'corner', a: rp.sel, i };
    const g = ripGeo(a);
    if (g.ok) {
      for (let k = 0; k < 4; k++) for (let j = 0; j < a.e[k].length; j++) if (near(bendAt(g, a.e[k][j]), RP_HIT_SM)) return { type: 'bend', a: rp.sel, e: k, k: j };
      for (const r of rpRings(a, g)) if (near(r.p, RP_HIT_SM)) return { type: 'ring', a: rp.sel, e: r.e, t: r.t, p: r.p };
    }
  }
  for (let i = state.rip.length - 1; i >= 0; i--) {
    if (i === rp.sel) continue;
    for (let j = 0; j < 4; j++) if (near(state.rip[i].c[j], RP_HIT_SM)) return { type: 'corner', a: i, i: j };
  }
  const p = toContent(sx, sy);
  for (const i of [rp.sel, ...state.rip.map((_, j) => j).reverse()]) {
    if (state.rip[i] && ripInside(state.rip[i], p.x, p.y)) return { type: 'inside', a: i };
  }
  return { type: 'empty' };
}

function ripCursor(sx, sy) {
  if (rp.placing) return 'crosshair';
  const t = rpHit(sx, sy).type;
  return t === 'inside' ? 'grab' : t === 'empty' ? 'crosshair' : 'move';
}
const ripDragCursor = (d) => (d.type === 'move' ? 'grabbing' : ['new', 'rect', 'place'].includes(d.type) ? 'crosshair' : 'move');

// Pointer pressed on the image (left button, not panning). Returns the drag the viewer keeps.
function ripDown(sx, sy) {
  rpFlush();
  const p = toContent(sx, sy), s0 = [sx, sy];
  if (rp.placing) return { mode: 'rip', type: 'place', s0 };
  const h = rpHit(sx, sy);
  if (h.type === 'empty') return { mode: 'rip', type: 'new', s0, p0: [p.x, p.y] };
  if (h.a !== rp.sel) { rp.sel = h.a; schedule(); }
  const a = state.rip[h.a];
  if (h.type === 'corner') {
    rp.pt = { a: h.a, kind: 'c', i: h.i };
    return { mode: 'rip', type: 'corner', a: h.a, i: h.i, off: [a.c[h.i][0] - p.x, a.c[h.i][1] - p.y] };
  }
  if (h.type === 'bend') {
    const g = ripGeo(a), q = bendAt(g, a.e[h.e][h.k]);
    rp.pt = { a: h.a, kind: 'b', e: h.e, k: h.k };
    return { mode: 'rip', type: 'bend', a: h.a, e: h.e, k: h.k, mi: g.mi, off: [q[0] - p.x, q[1] - p.y] };
  }
  if (h.type === 'ring') return { mode: 'rip', type: 'ring', a: h.a, e: h.e, t: h.t, s0, off: [h.p[0] - p.x, h.p[1] - p.y] };
  rp.pt = null;
  return { mode: 'rip', type: 'move', a: h.a, p0: [p.x, p.y], c0: a.c.map((c) => c.slice()) };
}

function ripMove(d, sx, sy) {
  const p = toContent(sx, sy), moved = d.s0 ? Math.hypot(sx - d.s0[0], sy - d.s0[1]) : 0;
  if (d.type === 'new' && moved > 4) {
    state.rip.push(ripNewArea([d.p0, d.p0, d.p0, d.p0]));
    rp.sel = d.a = state.rip.length - 1;
    rp.pt = null;
    d.type = 'rect';
  }
  const a = state.rip[d.a];
  if (d.type === 'ring' && moved > 3) {
    // The ring becomes a bend point, placed on the curve as it is, then follows the pointer.
    const g = ripGeo(a), f = g.curves[d.e](d.t), list = a.e[d.e];
    list.push({ t: d.t, u: f[0], v: f[1] });
    list.sort((x, y) => x.t - y.t);
    Object.assign(d, { type: 'bend', k: list.findIndex((b) => b.t === d.t), mi: g.mi });
    rp.pt = { a: d.a, kind: 'b', e: d.e, k: d.k };
  }
  if (!a && d.type !== 'new' && d.type !== 'place') return;   // the area went away (undo mid-drag)
  switch (d.type) {
    case 'corner':
      a.c[d.i] = [p.x + d.off[0], p.y + d.off[1]];
      rp.loupe = a.c[d.i];
      break;
    case 'bend': {
      const b = a.e[d.e][d.k], q = [p.x + d.off[0], p.y + d.off[1]];
      if (d.mi && b) { const f = ripProject(d.mi, q[0], q[1]); b.u = f[0]; b.v = f[1]; }
      rp.loupe = q;
      break;
    }
    case 'move': {
      const dx = p.x - d.p0[0], dy = p.y - d.p0[1];
      a.c = d.c0.map((c) => [c[0] + dx, c[1] + dy]);
      break;
    }
    case 'rect': {
      const x0 = Math.min(d.p0[0], p.x), x1 = Math.max(d.p0[0], p.x), y0 = Math.min(d.p0[1], p.y), y1 = Math.max(d.p0[1], p.y);
      a.c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      break;
    }
    default:
      rp.hover = p;
  }
  drawSoon();
}

function ripUp(d, sx, sy) {
  rp.loupe = null;
  const p = toContent(sx, sy);
  if (d.type === 'new') {
    // A click on empty image: the first corner of a new area.
    rp.placing = [[p.x, p.y]];
    rp.hover = p;
    rp.pt = null;
    toast('Corner 1 placed. Click the other 3 (Esc cancels).');
  } else if (d.type === 'place') {
    const last = toScreen(rp.placing[rp.placing.length - 1]);
    if (Math.hypot(last[0] - sx, last[1] - sy) > 4) rp.placing.push([p.x, p.y]);
    if (rp.placing.length === 4) rpFinishPlacing();
  } else if (d.type === 'rect') {
    const ar = state.rip[d.a];
    if (ar) {
      const s0 = toScreen(ar.c[0]), s1 = toScreen(ar.c[2]);
      if (s1[0] - s0[0] < 6 || s1[1] - s0[1] < 6) state.rip.splice(d.a, 1);   // too small to mean it
    }
    commit();
  } else if (d.type !== 'ring') commit();
  schedule();
}

function rpFinishPlacing() {
  const a = ripNewArea(ripSortCorners(rp.placing));
  rp.placing = null;
  state.rip.push(a);
  rp.sel = state.rip.length - 1;
  rp.pt = null;
  commit();
  if (!ripGeo(a).ok) toast('Those corners fold in on themselves. Drag the red corners into a 4-sided shape.');
}

function ripHover(sx, sy) {
  if (!rp.placing) return;
  rp.hover = toContent(sx, sy);
  drawSoon();
}

// Double-click a bend point to remove it.
function ripDblClick(sx, sy) {
  rpFlush();
  const h = rpHit(sx, sy);
  if (h.type !== 'bend') return;
  state.rip[h.a].e[h.e].splice(h.k, 1);
  rp.pt = null;
  commit();
}

/* ---------- keys */
let rpNudgeT = 0;
function rpNudge(dx, dy) {
  const pt = rp.pt, a = state.rip[pt.a];
  if (!a) return;
  if (pt.kind === 'c') a.c[pt.i] = [a.c[pt.i][0] + dx, a.c[pt.i][1] + dy];
  else {
    const g = ripGeo(a), b = a.e[pt.e][pt.k];
    if (!g.ok || !b || !g.mi) return;
    const q = bendAt(g, b), f = ripProject(g.mi, q[0] + dx, q[1] + dy);
    b.u = f[0]; b.v = f[1];
  }
  schedule();
  clearTimeout(rpNudgeT);
  rpNudgeT = setTimeout(rpFlush, 500);   // a run of nudges is one undo step
}
// Commits nudges still waiting, so the next edit gets an undo step of its own.
function rpFlush() {
  if (!rpNudgeT) return;
  clearTimeout(rpNudgeT);
  rpNudgeT = 0;
  commit();
}
function rpDelete() {
  rpFlush();
  const pt = rp.pt, a = curArea();
  if (pt && pt.kind === 'b' && state.rip[pt.a]?.e[pt.e][pt.k]) {
    state.rip[pt.a].e[pt.e].splice(pt.k, 1);
    rp.pt = null;
    commit();
    return;
  }
  if (!a) return;
  state.rip.splice(rp.sel, 1);
  rp.pt = null;
  commit();
}
// Keys while the Ripper tab is open. onPage: nothing in the panel has focus. Returns true when used.
function ripKey(e, onPage) {
  const k = e.key;
  if (k === 'Escape') {
    if (rp.placing) { rp.placing = null; drawSoon(); return true; }
    if (rp.pt) { rp.pt = null; drawSoon(); return true; }
    return false;
  }
  if (!onPage) return false;
  if (k === 'Enter') { e.preventDefault(); ripExtract(); return true; }
  if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); rpDelete(); return true; }
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (dir && rp.pt) {
    e.preventDefault();
    const n = e.shiftKey ? 10 : 1;
    rpNudge(dir[0] * n, dir[1] * n);
    return true;
  }
  return false;
}

/* ---------- panel */
function rpSetSize(a, w, h) {
  a.w = clamp(Math.round(w) || 1, 1, MAX_SIDE);
  a.h = clamp(Math.round(h) || 1, 1, MAX_SIDE);
}

// Called on every render.
function syncRipper() {
  const img = state.base, areas = state.rip;
  rp.sel = clamp(rp.sel, 0, Math.max(0, areas.length - 1));
  if (rp.pt && (rp.pt.a !== rp.sel || (rp.pt.kind === 'b' && !areas[rp.pt.a]?.e[rp.pt.e][rp.pt.k]) || !areas[rp.pt.a])) rp.pt = null;
  if (!img) rp.placing = null;
  if (rpe.list.children.length !== areas.length) {
    rpe.list.replaceChildren(...areas.map((_, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.dataset.area = i; b.textContent = i + 1;
      b.title = `Select area ${i + 1}`;
      return b;
    }));
  }
  for (const b of rpe.list.children) b.setAttribute('aria-pressed', String(+b.dataset.area === rp.sel));
  rpe.add.disabled = !img;
  rpe.zip.disabled = busy || !img || !areas.some((a) => ripGeo(a).ok);
  for (const el of $$('.vbar [data-v="tiled"]')) el.disabled = state.tab === 'ripper';
  const a = curArea();
  rpe.area.hidden = !a;
  if (!a) return;
  const g = ripGeo(a), size = ripSize(a, g), auto = !(a.w > 0 && a.h > 0);
  rpe.title.textContent = `Area ${rp.sel + 1}`;
  rpe.warn.hidden = g.ok;
  rpe.straight.disabled = !a.e.some((l) => l.length);
  rpe.auto.checked = auto;
  rpe.autoOut.textContent = auto ? `${size.w} × ${size.h}` : '';
  for (const [el, v] of [[rpe.w, size.w], [rpe.h, size.h]]) {
    el.disabled = auto;
    if (el !== document.activeElement) el.value = v;
  }
  rpe.lock.setAttribute('aria-pressed', String(rp.lock));
  rpe.extract.disabled = busy || !g.ok;
  ripPreviewSoon();
}

/* ---------- preview of the selected area */
let rpPrevT = 0, rpPrevKey = '';
function ripPreviewSoon() { if (!rpPrevT) rpPrevT = setTimeout(rpPreview, 30); }
function rpPreview() {
  rpPrevT = 0;
  const a = curArea(), img = state.base;
  if (!ripOn() || !a) return;
  const boxW = rpe.prevBox.clientWidth - 18, boxH = 180;
  if (boxW <= 0) return;
  const g = ripGeo(a);
  if (!g.ok) {
    rpe.prev.hidden = true; rpe.prevMsg.hidden = false;
    rpe.prevMsg.textContent = 'No preview while the corners cross over.';
    rpPrevKey = '';
    return;
  }
  const { w, h } = ripSize(a, g), k = Math.min(boxW / w, boxH / h);
  const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k)), dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pw = Math.max(1, Math.min(w, Math.round(cw * dpr))), ph = Math.max(1, Math.min(h, Math.round(ch * dpr)));
  const key = `${img.id}|${JSON.stringify(a)}|${pw}|${ph}`;
  if (key === rpPrevKey) return;
  rpPrevKey = key;
  try {
    imgToCanvas(ripArea(img, a, pw, ph, 3), rpe.prev);
    rpe.prev.style.width = cw + 'px'; rpe.prev.style.height = ch + 'px';
    rpe.prev.classList.toggle('px', k > 1);   // enlarged: show the pixels square
    rpe.prev.hidden = false; rpe.prevMsg.hidden = true;
  } catch (err) {
    console.error(err);
    rpe.prev.hidden = true; rpe.prevMsg.hidden = false;
    rpe.prevMsg.textContent = `No preview: ${err.message || err}.`;
  }
}

/* ---------- extract and export */
function ripExtract() {
  rpFlush();
  const a = curArea();
  if (!a) { toast('Mark an area first: click its 4 corners on the image.'); return; }
  const g = ripGeo(a);
  if (!g.ok) { toast(`Area ${rp.sel + 1}'s corners cross over. Drag them into a 4-sided shape first.`); return; }
  const { w, h } = ripSize(a, g), n = rp.sel + 1, area = clonePar(a);
  ripLeave();
  applyTransform((img) => ripArea(img, area, w, h), (o) => `Extracted area ${n} as ${o.w} × ${o.h}. Ctrl+Z goes back to the photo.`);
}

const ripExportAll = () => runBusy(async () => {
  const base = state.base;
  if (!base) return;
  const list = state.rip.map((a, i) => ({ a, i, g: ripGeo(a) })).filter((o) => o.g.ok);
  if (!list.length) { toast('No areas to export.'); return; }
  const ext = FORMATS[state.ex.fmt].ext, stem = fileSafe(state.ex.name || state.name), files = [];
  for (const { a, i, g } of list) {
    const { w, h } = ripSize(a, g), img = runPipeline(ripArea(base, a, w, h), state.p);
    const blob = await encodeImage(img, state.ex);
    files.push({ name: `${stem}-${i + 1}.${ext}`, data: new Uint8Array(await blob.arrayBuffer()), blob, w: img.w, h: img.h });
  }
  if (files.length === 1) {
    const f = files[0];
    saveBlob(f.blob, f.name);
    toast(`Saved ${f.name} (${f.w} × ${f.h}, ${fmtBytes(f.blob.size)}).`);
    return;
  }
  const zip = encodeZip(files), name = `${stem}-areas.zip`;
  saveBlob(zip, name);
  toast(`Saved ${files.length} areas in ${name} (${fmtBytes(zip.size)}).`);
});

/* ---------- panel events */
// Any use of the panel first settles a run of arrow-key nudges into its own undo step.
for (const ev of ['pointerdown', 'keydown', 'input']) $('#pan-ripper').addEventListener(ev, rpFlush, true);
rpe.list.addEventListener('click', (e) => {
  const b = e.target.closest('[data-area]');
  if (!b) return;
  rp.sel = +b.dataset.area;
  rp.pt = null;
  schedule();
});
rpe.add.addEventListener('click', () => {
  const img = state.base;
  if (!img) return;
  // A rectangle over the middle of what is visible of the image.
  const p0 = toContent(0, 0), p1 = toContent(vW, vH);
  const x0 = clamp(p0.x, 0, img.w), x1 = clamp(p1.x, 0, img.w), y0 = clamp(p0.y, 0, img.h), y1 = clamp(p1.y, 0, img.h);
  const mx = (x1 - x0) * 0.2, my = (y1 - y0) * 0.2;
  rp.placing = null;
  state.rip.push(ripNewArea([[x0 + mx, y0 + my], [x1 - mx, y0 + my], [x1 - mx, y1 - my], [x0 + mx, y1 - my]]));
  rp.sel = state.rip.length - 1;
  rp.pt = null;
  commit();
});
rpe.del.addEventListener('click', () => { rp.pt = null; rpDelete(); });
rpe.straight.addEventListener('click', () => {
  const a = curArea();
  if (!a) return;
  a.e = [[], [], [], []];
  rp.pt = null;
  commit();
});
rpe.auto.addEventListener('change', () => {
  const a = curArea();
  if (!a) return;
  if (rpe.auto.checked) a.w = a.h = 0;
  else { const s = ripAutoSize(a); rpSetSize(a, s.w, s.h); }
  commit();
});
rpe.lock.addEventListener('click', () => { rp.lock = !rp.lock; schedule(); });
for (const [el, other, mine] of [[rpe.w, rpe.h, 'w'], [rpe.h, rpe.w, 'h']]) {
  el.addEventListener('input', () => {
    const a = curArea(), v = intIn(el);
    if (!a || v < 1) return;
    const cur = ripSize(a), ratio = mine === 'w' ? cur.h / cur.w : cur.w / cur.h;
    const o = rp.lock ? Math.max(1, Math.round(v * ratio)) : intIn(other) || 1;
    if (mine === 'w') rpSetSize(a, v, o); else rpSetSize(a, o, v);
    if (rp.lock) other.value = mine === 'w' ? a.h : a.w;
    schedule();
  });
  el.addEventListener('change', () => commit());
}
for (const chip of $$('[data-rps]')) {
  chip.addEventListener('click', () => {
    const a = curArea();
    if (!a) return;
    const { w, h } = ripSize(a), k = chip.dataset.rps, m = Math.max(w, h);
    if (k === 'pot') rpSetSize(a, pot(w), pot(h));
    else if (k === 'square') rpSetSize(a, m, m);
    else rpSetSize(a, w * +k, h * +k);
    commit();
  });
}
rpe.extract.addEventListener('click', ripExtract);
rpe.zip.addEventListener('click', ripExportAll);
