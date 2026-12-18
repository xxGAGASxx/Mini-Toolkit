'use strict';
/* ================= small UI helpers ================= */
let toastTimer = 0;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200);
}
function updateStatus() {
  const o = sel();
  $('#st-hint').textContent = state.view === 'top' ? 'Hold WASD or drag to pan · wheel to zoom · click to select · right-click to deselect · double-click to frame'
    : 'Hold WASD to move · drag to orbit · middle-drag to pan · wheel to zoom · click to select · right-click to deselect · double-click to frame';
  let size = '';
  if (o) {
    const b = new T.Box3().setFromObject(views.get(o.id));
    if (!b.isEmpty()) { const s = b.getSize(V3(0, 0, 0)); size = `Size <b>${s.x.toFixed(2)} × ${s.y.toFixed(2)} × ${s.z.toFixed(2)} m</b>`; }
  }
  $('#st-size').innerHTML = size;
}

/* ================= library ================= */
const thumbs = {};   // "type|label" -> data URL
function libItems() {
  const items = LIB.slice();
  for (const k of level.legend.kinds) {
    if (k.shape === 'ring') items.push({ type: 'ring', cat: 'Markers', label: k.label, over: { params: { kind: k.id } }, svg: swatch(k) });
    else items.push({ type: 'line', cat: 'Markers', label: k.label, svg: swatch(k), over: { params: { kind: k.id, width: k.width || .3, arrowEnd: k.arrows !== 'none', arrowStart: k.arrows === 'both', smooth: !k.dash } } });
  }
  return items;
}
let libCache = [];
function renderLibrary() {
  const box = $('#lib-list'), closed = new Set($$('details', box).filter(d => !d.open).map(d => d.dataset.cat));
  libCache = libItems();
  let h = '';
  for (const cat of CATS) {
    h += `<details data-cat="${cat}"${closed.has(cat) ? '' : ' open'}><summary>${cat}</summary><div class="items">`;
    libCache.forEach((it, i) => {
      if (it.cat !== cat) return;
      const th = thumbs[it.type + '|' + it.label];
      const pic = it.svg ? it.svg.replace('class="sw"', '').replace('width="36" height="16"', '') : ICON[it.type] || (th ? `<img src="${th}" alt="">` : '<svg viewBox="0 0 50 50" aria-hidden="true"></svg>');
      h += `<button class="item" data-lib="${i}" title="Add ${esc(it.label)}">${pic}<span>${esc(it.label)}</span></button>`;
    });
    h += '</div></details>';
  }
  box.innerHTML = h;
  markLibrary();
}
function markLibrary() {
  const m = state.placing || state.drawing, item = m && m.item;
  $$('#lib-list .item').forEach(b => b.setAttribute('aria-pressed', !!item && libCache[+b.dataset.lib] === item));
}
$('#lib-list').addEventListener('click', e => {
  const b = e.target.closest('.item');
  if (b) beginAdd(libCache[+b.dataset.lib]);
});
function makeThumbs() {
  let r;
  try { r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return; }
  r.setPixelRatio(1); r.setSize(100, 100, false); r.outputEncoding = T.sRGBEncoding;
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 800), dl = new T.DirectionalLight('#ffffff', .95);
  dl.position.set(-3, 7, 5); sc.add(new T.HemisphereLight('#ffffff', '#555a63', .85), dl);
  const dir = V3(.62, .5, .78).normalize();
  for (const it of LIB) {
    const d = TYPES[it.type];
    if (d.marker || d.light) continue;
    const o = newObject(it.type, it.over);
    if (d.thumbPoints) o.points = clone(d.thumbPoints);
    const root = new T.Group(); buildChildren(o, root); root.scale.fromArray(o.scale); sc.add(root); root.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(root);
    if (!box.isEmpty()) {
      const c = box.getCenter(V3(0, 0, 0)), s = box.getSize(V3(0, 0, 0)).length();
      cam.position.copy(c).addScaledVector(dir, s * 2.15); cam.lookAt(c);
      r.render(sc, cam);
      thumbs[it.type + '|' + it.label] = r.domElement.toDataURL();
    }
    sc.remove(root); disposeChildren(root);
  }
  r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
}

/* ================= outliner ================= */
function dotColor(o) {
  const d = TYPES[o.type];
  if (o.type === 'line' || o.type === 'ring') return kindOf(o.params.kind).color;
  if (d.light) return o.params.color;
  if (o.type === 'poi') return '#ffffff';
  return o.color;
}
const closedGroups = new Set();   // collapsed groups; view state only, so it is not saved with the level
function renderOutliner() {
  const by = {};
  for (const o of level.objects) (by[o.parent || ''] = by[o.parent || ''] || []).push(o);
  let h = '', count = 0;
  const walk = (pid, depth) => {
    for (const o of by[pid] || []) {
      if (state.placing && state.placing.id === o.id) continue;
      const id = esc(o.id), name = esc(o.name), off = o.visible ? '' : ' off';
      const eye = `<button class="eye" data-eye="${id}" title="${o.visible ? 'Hide' : 'Show'}" aria-label="${o.visible ? 'Hide' : 'Show'} ${name}">${o.visible ? 'ON' : 'OFF'}</button>`;
      if (isGroup(o)) {
        const open = !closedGroups.has(o.id), n = (by[o.id] || []).length;
        h += `<div class="row grp${off}" data-id="${id}" style="padding-left:${6 + depth * 14}px"><button class="tw" data-tog="${id}" aria-expanded="${open}" title="${open ? 'Collapse' : 'Expand'}" aria-label="${open ? 'Collapse' : 'Expand'} ${name}">${open ? '\u2212' : '+'}</button><span class="nm">${name}</span><span class="ty">${n}</span>${eye}</div>`;
        if (open) walk(o.id, depth + 1);
      } else {
        const c = dotColor(o); count++;
        h += `<div class="row${off}" data-id="${id}" draggable="true" style="padding-left:${12 + depth * 14}px"><i class="dot" style="background:${isHex(c) ? c : '#888'}"></i><span class="nm">${name}</span>${eye}</div>`;
      }
    }
  };
  walk('', 0);
  $('#outliner').innerHTML = h || '<p class="note" style="padding:0 12px">Nothing here yet. Pick something from the library, then click in the viewport.</p>';
  const total = level.objects.filter(o => !isGroup(o)).length;
  $('#count').textContent = total ? '· ' + total : '';
  markOutliner();
}
function markOutliner() {
  $$('#outliner .row').forEach(r => r.classList.toggle('sel', r.dataset.id === state.sel));
  const cur = $('#outliner .row.sel');
  if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
}
$('#outliner').addEventListener('click', e => {
  const tw = e.target.closest('[data-tog]');
  if (tw) { const id = tw.dataset.tog; if (!closedGroups.delete(id)) closedGroups.add(id); renderOutliner(); return; }
  const eye = e.target.closest('[data-eye]');
  if (eye) {
    const o = byId(eye.dataset.eye);
    o.visible = !o.visible; rebuild(o);
    if (state.sel === o.id) { buildHandles(); attachGizmo(); }
    renderOutliner(); commit(); return;
  }
  const row = e.target.closest('.row');
  if (row && !state.placing && !state.drawing) select(row.dataset.id);
});
$('#outliner').addEventListener('dblclick', e => { if (e.target.closest('.row') && !e.target.closest('button')) focusSel(); });

/* ---- drag rows to regroup and reorder ---- */
let dragId = null;
function clearDrop() {
  $$('#outliner .drop-in, #outliner .drop-before, #outliner .drop-after').forEach(r => r.classList.remove('drop-in', 'drop-before', 'drop-after'));
}
function dropTarget(e) {
  const row = e.target.closest('.row'), d = byId(dragId), t = row && byId(row.dataset.id);
  if (!d || !t || t === d || isGroup(t) || t.parent !== d.parent) return null;   // reorder inside the same group only
  const r = row.getBoundingClientRect();
  return { id: t.id, row, mode: (e.clientY - r.top) / r.height < .5 ? 'before' : 'after' };
}
function moveInTree(id, t) {
  const o = byId(id), tg = byId(t.id), arr = level.objects;
  if (!o || !tg) return;
  arr.splice(arr.indexOf(o), 1); arr.splice(arr.indexOf(tg) + (t.mode === 'after' ? 1 : 0), 0, o);
  renderOutliner(); select(o.id); commit();
}
$('#outliner').addEventListener('dragstart', e => {
  const row = e.target.closest && e.target.closest('.row');
  if (!row || row.classList.contains('grp') || state.placing || state.drawing) { e.preventDefault(); return; }
  dragId = row.dataset.id; row.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', dragId); } catch (err) { /* not needed for an in-page drag */ }
});
$('#outliner').addEventListener('dragover', e => {
  if (!dragId) return;
  const t = dropTarget(e);
  clearDrop();
  if (!t) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'move';
  t.row.classList.add('drop-' + t.mode);
});
$('#outliner').addEventListener('dragleave', e => { if (!$('#outliner').contains(e.relatedTarget)) clearDrop(); });
$('#outliner').addEventListener('drop', e => {
  if (!dragId) return;
  e.preventDefault();
  const t = dropTarget(e), id = dragId;
  clearDrop(); dragId = null;
  if (t) moveInTree(id, t);
});
$('#outliner').addEventListener('dragend', () => { dragId = null; clearDrop(); $$('#outliner .dragging').forEach(r => r.classList.remove('dragging')); });

/* ---- group commands ---- */
function centrePivot(g) {
  const box = new T.Box3(), ch = kids(g.id);
  objLayer.updateMatrixWorld(true);
  for (const x of descendants(g.id)) if (!isGroup(x)) box.expandByObject(bodyOf(x.id));
  if (box.isEmpty()) { toast('This group has nothing in it yet.'); return; }
  const c = box.getCenter(V3(0, 0, 0)); c.y = box.min.y;
  const root = views.get(g.id), roots = ch.map(x => views.get(x.id));
  roots.forEach(r => objLayer.attach(r));                 // park the contents so they stay put
  const q = toLocalPos(g, c); g.pos = [r3(q.x), r3(q.y), r3(q.z)]; applyTransform(g);
  roots.forEach(r => root.attach(r));
  ch.forEach(x => { readTransform(x); applyTransform(x); });
  select(g.id); commit();
}


/* ================= inspector ================= */
const SWATCHES = ['#5b5f66', '#7d8189', '#9a9da3', '#c3c6cb', '#e6e7ea', '#b59a6c', '#6f9a68', '#4f9dff', '#e0564a', '#ffe63b'];
const fmt = v => String(r3(v));
function vecRow(label, key, arr, step) {
  return `<div class="vec"><span>${label}</span>` + ['X', 'Y', 'Z'].map((a, i) =>
    `<label class="ax"><b>${a}</b><input class="num" type="number" id="f-${key}-${i}" data-k="${key}.${i}" step="${step}" value="${fmt(arr[i])}" aria-label="${label} ${a}"></label>`).join('') + '</div>';
}
function fieldRow(f, v) {
  const id = 'p-' + f.key, k = `data-k="params.${f.key}"`;
  let c;
  if (f.type === 'number') c = `<input class="num" type="number" id="${id}" ${k} min="${f.min}" max="${f.max}" step="${f.step}" value="${fmt(+v || 0)}">`;
  else if (f.type === 'bool') c = `<input type="checkbox" id="${id}" ${k}${v ? ' checked' : ''}>`;
  else if (f.type === 'color') c = `<input type="color" id="${id}" ${k} value="${isHex(v) ? v : '#ffffff'}">`;
  else if (f.type === 'select') {
    const opts = typeof f.options === 'function' ? f.options() : f.options;
    c = `<select id="${id}" ${k}>` + opts.map(o => `<option value="${esc(o[0])}"${o[0] === v ? ' selected' : ''}>${esc(o[1])}</option>`).join('') + '</select>';
  } else c = `<input type="text" id="${id}" ${k} maxlength="60" value="${esc(v)}">`;
  return `<label class="f" for="${id}"><span>${esc(f.label)}</span>${c}</label>`;
}
function renderInspector() {
  const o = sel(), box = $('#insp');
  if (!o) {
    box.innerHTML = `<div class="sec" style="border-top:0;margin-top:2px;padding-top:0">Level</div>
      <label class="f" for="env-bg"><span>Background</span><input type="color" id="env-bg" data-k="env.bg" value="${level.env.bg}"></label>
      <label class="f" for="env-amb"><span>Ambient light</span><input type="range" id="env-amb" data-k="env.ambient" min="0" max="1.5" step="0.05" value="${level.env.ambient}"></label>
      <p class="note">1 grid unit is 1 metre. The player is 1.8 m tall. Patterns tile every 2 m in world space, so they never stretch when you scale a block.</p>
      <div class="sec">Shortcuts</div>
      <dl class="keys"><dt>Q W E R</dt><dd>Select, move, rotate, scale (tap W for move)</dd><dt>Hold W A S D</dt><dd>Move the camera over the ground, with Shift for faster; Cam speed in the top bar sets the pace</dd><dt>Middle drag</dt><dd>Pan the view</dd><dt>Wheel</dt><dd>Zoom</dd><dt>Right click</dt><dd>Deselect</dd><dt>Hold V</dt><dd>Vertex snap: drag a corner onto another object's corner</dd><dt>G</dt><dd>Snap on or off</dd><dt>L</dt><dd>Show or hide the legend</dd><dt>T</dt><dd>3D or top-down camera</dd><dt>F</dt><dd>Frame the selection</dd>
      <dt>Arrows</dt><dd>Nudge by one grid step</dd><dt>PgUp PgDn</dt><dd>Nudge up or down</dd><dt>Ctrl+D</dt><dd>Duplicate</dd><dt>Del</dt><dd>Delete object or point</dd><dt>Ctrl+Z</dt><dd>Undo, with Shift to redo</dd><dt>Esc</dt><dd>Cancel or deselect</dd><dt>Drag a number</dt><dd>Drag left or right on a number field to change it; click it to type</dd></dl>`;
    return;
  }
  const d = TYPES[o.type];
  let h = `<div class="ihead"><input type="text" id="f-name" data-k="name" maxlength="80" value="${esc(o.name)}" aria-label="Name"><span class="type">${esc(d.label)}</span></div>`;
  h += '<div class="sec" style="margin-top:8px">Transform</div>' + vecRow('Position', 'pos', o.pos, state.grid) + vecRow('Rotation', 'rot', o.rot, state.angle) + vecRow(d.geo === unitBox ? 'Size' : 'Scale', 'scale', o.scale, .25);
  if (d.mat !== 'none') {
    h += `<div class="sec">${d.mat === 'full' ? 'Material' : 'Colour'}</div><div class="swatches"><input type="color" id="f-color" data-k="color" value="${isHex(o.color) ? o.color : '#888888'}" aria-label="Colour">` +
      SWATCHES.map(c => `<button data-color="${c}" style="background:${c}" title="${c}" aria-label="Colour ${c}"></button>`).join('') + '</div>';
    if (d.mat === 'full') h += '<div class="pats">' + Object.keys(PATTERNS).map(p =>
      `<button data-pattern="${p}" aria-pressed="${o.pattern === p}" title="${PATTERNS[p]} pattern"${p === 'none' ? '' : ` style="background-image:url(${patternThumb(p)})"`}><span>${PATTERNS[p]}</span></button>`).join('') + '</div>';
  }
  if (d.schema.length) h += `<div class="sec">${esc(d.label)}</div>` + d.schema.map(f => fieldRow(f, o.params[f.key])).join('');
  if (o.points) {
    h += `<div class="sec">Points · ${o.points.length}</div>`;
    if (state.selPoint >= 0) h += vecRow('Point ' + (state.selPoint + 1), 'pt', o.points[state.selPoint], state.grid);
    else h += '<p class="note" style="margin:0 0 6px">Click a white handle in the viewport to move one point.</p>';
    h += `<div class="acts"><button class="btn" data-act="addpt">Add point</button><button class="btn" data-act="delpt"${state.selPoint < 0 || o.points.length <= 2 ? ' disabled' : ''}>Delete point</button><button class="btn" data-act="draw">Keep drawing</button></div>`;
  }
  const grp = isGroup(o), home = o.parent && byId(o.parent);
  if (grp) { const n = kids(o.id).length; h += `<div class="sec">Group</div><p class="note" style="margin:0">Made automatically: every ${esc(o.params.cat)} object lives here. Move, rotate or scale the group and the ${n} object${n === 1 ? '' : 's'} inside follow${n === 1 ? 's' : ''}.</p>`; }
  h += '<div class="sec">Object</div>' + (home ? `<div class="f"><span>Group</span><span>${esc(home.name)}</span></div>` : '') +
    `<div class="acts" style="margin-top:8px"><button class="btn" data-act="focus">Frame</button>${grp ? '<button class="btn" data-act="pivot" title="Move the origin of the group to the middle of its contents, at floor level">Centre pivot</button>' : '<button class="btn" data-act="dup">Duplicate</button>'}<button class="btn" data-act="snap">Snap to grid</button>${home ? '<button class="btn" data-act="selparent">Select group</button>' : ''}<button class="btn" data-act="del"${grp ? ' title="Deletes the group and everything inside it"' : ''}>Delete</button></div>`;
  box.innerHTML = h;
}
function syncFields(o) {
  const set = (id, v) => { const e = document.getElementById(id); if (e && e !== document.activeElement) e.value = fmt(v); };
  for (let i = 0; i < 3; i++) {
    set('f-pos-' + i, o.pos[i]); set('f-rot-' + i, o.rot[i]); set('f-scale-' + i, o.scale[i]);
    if (state.selPoint >= 0 && o.points && o.points[state.selPoint]) set('f-pt-' + i, o.points[state.selPoint][i]);
  }
}
function onField(e, final) {
  const t = e.target, k = t.dataset.k;
  if (!k) return;
  let v = t.type === 'checkbox' ? t.checked : (t.type === 'number' || t.type === 'range') ? parseFloat(t.value) : t.value;
  if (typeof v === 'number') { if (!isFinite(v)) return; if (t.min !== '') v = Math.max(+t.min, v); if (t.max !== '') v = Math.min(+t.max, v); }
  const [a, b] = k.split('.');
  if (a === 'env') { if (b === 'bg' && !isHex(v)) return; level.env[b] = v; applyEnv(); if (final) commit(); return; }
  const o = sel();
  if (!o) return;
  if (a === 'pos' || a === 'rot' || a === 'scale') {
    if (a === 'scale' && Math.abs(v) < .01) v = .01;
    o[a][+b] = v; applyTransform(o); positionHandles();
  } else if (a === 'pt') {
    if (state.selPoint < 0) return;
    o.points[state.selPoint][+b] = v; rebuild(o); positionHandles();
  } else if (a === 'params') {
    o.params[b] = v; rebuild(o);
    if (o.type === 'poi') renderLegend();
    if (b === 'kind' || b === 'color') renderOutliner();
  } else if (k === 'name') { o.name = String(v); renderOutliner(); }
  else if (k === 'color') { if (!isHex(v)) return; o.color = v; rebuild(o); if (final) renderOutliner(); }
  updateStatus(); invalidate();
  if (final) commit();
}
$('#insp').addEventListener('input', e => onField(e, false));
$('#insp').addEventListener('change', e => onField(e, true));

/* ---- number fields (inspector and top bar): hold the left button and drag sideways to change the value;
   a click without a drag types. The field gets ordinary input events while dragging and one change event at the end ---- */
const SCRUB_PX = 8;   // pixels of drag for one step of the field (its step attribute: the grid, the snap angle, ...)
let scrub = null;
const fieldEvent = (t, type) => t.dispatchEvent(new Event(type, { bubbles: true }));
document.addEventListener('pointerdown', e => {
  if (!(e.target instanceof Element)) return;
  const ax = e.target.closest('.ax'), t = ax ? ax.querySelector('input.num') : e.target;   // the X / Y / Z letter drags too
  if (e.button !== 0 || e.pointerType === 'touch' || !t || !t.matches('input.num') || t === document.activeElement) return;
  if (!t.closest('.ax') && e.clientX > t.getBoundingClientRect().right - 18) return;   // the browser's spin arrows keep working
  e.preventDefault();   // no focus and no text selection yet: that waits for a click without a drag
  const v = parseFloat(t.value), step = parseFloat(t.step);
  scrub = { t, id: e.pointerId, x: e.clientX, start: isFinite(v) ? v : 0, step: step > 0 ? step : .1, moved: false };
  try { t.setPointerCapture(e.pointerId); } catch (err) { /* capture is a nicety */ }
});
document.addEventListener('mousedown', e => { if (scrub) e.preventDefault(); });
window.addEventListener('pointermove', e => {
  const s = scrub;
  if (!s || e.pointerId !== s.id) return;
  const dx = e.clientX - s.x;
  if (!s.moved && Math.abs(dx) < 3) return;   // a small wobble is still a click
  if (!s.moved) { s.moved = true; document.body.classList.add('scrubbing'); }
  let v = s.start + Math.round(dx / SCRUB_PX) * s.step;
  if (s.t.min !== '') v = Math.max(+s.t.min, v);
  if (s.t.max !== '') v = Math.min(+s.t.max, v);
  if (fmt(v) !== s.t.value) { s.t.value = fmt(v); fieldEvent(s.t, 'input'); }
});
function endScrub(apply) {
  const s = scrub;
  scrub = null; document.body.classList.remove('scrubbing');
  try { s.t.releasePointerCapture(s.id); } catch (err) { /* already released */ }
  if (!s.moved) { if (apply && s.t.isConnected) { s.t.focus(); s.t.select(); } return; }
  if (apply) fieldEvent(s.t, 'change');   // the whole drag is one change, so one undo step in the inspector
  else { s.t.value = fmt(s.start); fieldEvent(s.t, 'input'); }
  // the click that follows the drag would land on the field's label and start typing in it
  scrubClick = true; setTimeout(() => { scrubClick = false; }, 0);
}
let scrubClick = false;
document.addEventListener('click', e => { if (scrubClick) { scrubClick = false; e.preventDefault(); e.stopPropagation(); } }, true);
window.addEventListener('pointerup', e => { if (scrub && e.pointerId === scrub.id) endScrub(true); });
window.addEventListener('pointercancel', e => { if (scrub && e.pointerId === scrub.id) endScrub(false); });
// Esc during a drag puts the value back (and is kept from also clearing the selection)
window.addEventListener('keydown', e => { if (scrub && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); endScrub(false); } }, true);
$('#insp').addEventListener('click', e => {
  const o = sel(), b = e.target.closest('button');
  if (!o || !b) return;
  if (b.dataset.pattern) { o.pattern = b.dataset.pattern; rebuild(o); renderInspector(); commit(); return; }
  if (b.dataset.color) { o.color = b.dataset.color; rebuild(o); renderInspector(); renderOutliner(); commit(); return; }
  const act = b.dataset.act;
  if (act === 'focus') focusSel();
  else if (act === 'dup') duplicate();
  else if (act === 'del') { const n = descendants(o.id).length; removeObject(o.id); if (n) toast(`Deleted the group and the ${n} items inside it. Undo brings them back.`); }
  else if (act === 'pivot') centrePivot(o);
  else if (act === 'selparent') select(o.parent);
  else if (act === 'snap') { const g = state.grid; o.pos = o.pos.map(v => r3(Math.round(v / g) * g)); applyTransform(o); positionHandles(); renderInspector(); invalidate(); commit(); }
  else if (act === 'draw') startDraw(o);
  else if (act === 'delpt') deleteSelection();
  else if (act === 'addpt') {
    const P = o.points, i = state.selPoint >= 0 ? state.selPoint : P.length - 1;
    let np;
    if (i < P.length - 1) np = P[i].map((v, j) => r3((v + P[i + 1][j]) / 2));
    else if (P.length > 1) { const a = P[i - 1], c = P[i], l = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1; np = [r3(c[0] + (c[0] - a[0]) / l * 2), c[1], r3(c[2] + (c[2] - a[2]) / l * 2)]; }
    else np = [(P[0] ? P[0][0] : 0) + 2, 0, 0];
    P.splice(i + 1, 0, np); rebuild(o); select(o.id, i + 1); commit();
  }
});

/* ================= legend ================= */
function renderLegend() {
  const box = $('#legend'), lg = level.legend, E = state.legendEdit, pois = poiList();
  box.hidden = !flags.legend; box.classList.toggle('editing', E);
  $('#legend-show').hidden = flags.legend;
  let h = E
    ? `<input type="text" class="edit-t" id="lg-title" data-lk="title" maxlength="80" value="${esc(lg.title)}" aria-label="Legend title"><input type="text" id="lg-sub" data-lk="subtitle" maxlength="80" value="${esc(lg.subtitle)}" aria-label="Legend subtitle">`
    : `<h1>${esc(lg.title)}</h1><p class="sub">${esc(lg.subtitle)}</p>`;
  h += '<hr><h2>Legend</h2><ul>';
  lg.kinds.forEach((k, i) => {
    const style = k.shape === 'ring' ? 'ring' : k.dash ? 'dash' : 'solid';
    h += E
      ? `<li class="ed"><input type="color" id="lgk-c-${i}" data-ki="${i}" data-kf="color" value="${isHex(k.color) ? k.color : '#888888'}" aria-label="Colour"><input type="text" id="lgk-l-${i}" data-ki="${i}" data-kf="label" maxlength="60" value="${esc(k.label)}" aria-label="Label"><select id="lgk-s-${i}" data-ki="${i}" data-kf="style" aria-label="Style">${[['solid', 'Line'], ['dash', 'Dashed'], ['ring', 'Ring']].map(s => `<option value="${s[0]}"${s[0] === style ? ' selected' : ''}>${s[1]}</option>`).join('')}</select><button class="x" data-kdel="${i}" title="Remove this entry" aria-label="Remove ${esc(k.label)}">×</button></li>`
      : `<li>${swatch(k)}<span>${esc(k.label)}</span></li>`;
  });
  h += '</ul>';
  h += '<h2>Points of interest</h2><ol>';
  if (!pois.length) h += '<li class="empty">Add a Point of interest marker and it is listed here.</li>';
  for (const o of pois) h += `<li><button class="poi" data-poi="${esc(o.id)}" title="Select this marker"><b>${esc(String(o.params.number).slice(0, 3))}</b><span>${esc(o.params.label)}</span></button></li>`;
  h += '</ol><div class="lgbtns">' + (E ? '<button class="btn" data-kadd="line">Add line</button><button class="btn" data-kadd="ring">Add ring</button>' : '') + `<button class="btn" id="lg-edit">${E ? 'Done' : 'Edit legend'}</button><button class="btn" id="lg-hide" title="Hide the legend (L)">Hide</button></div>`;
  box.innerHTML = h;
}
function kindsChanged(structural) {
  rebuildWhere(o => o.type === 'line' || o.type === 'ring');
  renderLibrary(); renderOutliner();
  if (structural) { renderLegend(); if (sel()) renderInspector(); }
}
function onLegendField(e, final) {
  const t = e.target, lg = level.legend;
  if (t.dataset.lk) { lg[t.dataset.lk] = t.value; if (final) commit(); return; }
  if (t.dataset.kf === undefined) return;
  const k = lg.kinds[+t.dataset.ki];
  if (!k) return;
  if (t.dataset.kf === 'color') { if (isHex(t.value)) k.color = t.value; }
  else if (t.dataset.kf === 'label') k.label = t.value;
  else if (t.dataset.kf === 'style') { k.shape = t.value === 'ring' ? 'ring' : 'line'; k.dash = t.value === 'dash'; }
  rebuildWhere(o => (o.type === 'line' || o.type === 'ring') && (o.params.kind === k.id || o.type === 'ring'));
  if (final) { kindsChanged(false); commit(); }
}
$('#legend').addEventListener('input', e => onLegendField(e, false));
$('#legend').addEventListener('change', e => onLegendField(e, true));
$('#legend').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'lg-hide') { setFlag('legend', false); return; }
  if (b.id === 'lg-edit') { state.legendEdit = !state.legendEdit; renderLegend(); return; }
  if (b.dataset.poi) { if (!state.placing && !state.drawing) { select(b.dataset.poi); focusSel(); } return; }
  if (b.dataset.kadd) {
    const ring = b.dataset.kadd === 'ring';
    level.legend.kinds.push({ id: uid(), label: ring ? 'New area' : 'New path', color: ring ? '#ff9d2e' : '#ff7ad1', shape: ring ? 'ring' : 'line', dash: false, arrows: 'end', width: .3 });
    kindsChanged(true); commit(); return;
  }
  if (b.dataset.kdel !== undefined) { level.legend.kinds.splice(+b.dataset.kdel, 1); kindsChanged(true); commit(); }
});

/* ================= top bar ================= */
$('#tools').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTool(b.dataset.tool); });
$('#space').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.space = b.dataset.space;
  $$('#space button').forEach(x => x.setAttribute('aria-pressed', x === b));
  attachGizmo(); invalidate();
});
$('#views').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setView(b.dataset.view); });
function toggleSnap() { state.snap = !state.snap; $('#tg-snap').setAttribute('aria-pressed', state.snap); applySnap(); }
$('#tg-snap').addEventListener('click', toggleSnap);
$('#grid-size').addEventListener('change', e => { state.grid = +e.target.value; applySnap(); buildGrid(); if (sel()) renderInspector(); invalidate(); });
$('#angle-size').addEventListener('change', e => { state.angle = +e.target.value; applySnap(); if (sel()) renderInspector(); });
// camera speed for W A S D: a multiplier, kept in this browser (an editor setting, not part of the level)
const CAM_SPEED_STORE = 'greybox-camera-speed';
function setCamSpeed(v) {
  cam.speed = clamp(Math.round((isFinite(v) && v > 0 ? v : 1) * 100) / 100, .1, 10);
  $('#cam-speed').value = fmt(cam.speed);
  try { localStorage.setItem(CAM_SPEED_STORE, String(cam.speed)); } catch (e) { /* storage is optional */ }
}
try { const v = parseFloat(localStorage.getItem(CAM_SPEED_STORE)); if (v > 0) setCamSpeed(v); } catch (e) { /* storage is optional */ }
$('#cam-speed').addEventListener('input', e => { const v = parseFloat(e.target.value); if (v > 0) cam.speed = clamp(v, .1, 10); });
$('#cam-speed').addEventListener('change', e => setCamSpeed(parseFloat(e.target.value) || cam.speed));
// Enter (or Esc) leaves the field, so the next W A S D moves the camera instead of typing into it
$('#cam-speed').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
function applyFlag(f) {
  if (f === 'grid') gridFine.visible = gridMajor.visible = flags.grid;
  else if (f === 'markers') { rebuildWhere((o, d) => d.marker); buildHandles(); attachGizmo(); }
  else if (f === 'xray') rebuildWhere((o, d) => d.marker);
  else if (f === 'legend') renderLegend();
  else if (f === 'shadows') rebuildWhere((o, d) => d.light);
  invalidate();
}
$('#flags').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  setFlag(b.dataset.flag, !flags[b.dataset.flag]);
});
function setFlag(f, on) {
  flags[f] = !!on;
  const b = $(`#flags [data-flag="${f}"]`);
  if (b) b.setAttribute('aria-pressed', flags[f]);
  applyFlag(f);
}
$('#legend-show').addEventListener('click', () => setFlag('legend', true));
$('#btn-undo').addEventListener('click', undo);
$('#btn-redo').addEventListener('click', redo);
$('#lvl-name').addEventListener('change', e => { level.name = e.target.value.trim() || 'Untitled level'; e.target.value = level.name; commit(); });
$('#btn-new').addEventListener('click', () => { loadLevel(blankLevel()); commit(); toast('Started an empty level. Undo brings the previous one back.'); });
$('#btn-sample').addEventListener('click', () => { loadLevel(sampleLevel()); commit(); focusSel(); toast('Loaded the example level. Undo brings the previous one back.'); });
$('#tg-lib').addEventListener('click', e => { const on = document.body.classList.toggle('no-lib'); e.currentTarget.setAttribute('aria-pressed', !on); });
$('#tg-side').addEventListener('click', e => { const on = document.body.classList.toggle('no-side'); e.currentTarget.setAttribute('aria-pressed', !on); });
$('#hint-ok').addEventListener('click', finishDraw);
$('#hint-cancel').addEventListener('click', () => cancelModes());

/* ================= import / export ================= */
function levelJSON() { return JSON.stringify(level, null, 2).replace(/\[[\s\d.,eE+-]+\]/g, m => m.replace(/\s+/g, '').replace(/,/g, ', ')); }
const fileBase = () => (level.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'level');
function ioMsg(m) { $('#io-msg').textContent = m; }
function openIO() { cancelModes(); $('#io-text').value = levelJSON(); ioMsg(''); $('#dlg').hidden = false; $('#io-text').focus(); }
function closeIO() { $('#dlg').hidden = true; }
function loadText(text) {
  let lv;
  try { lv = normalizeLevel(JSON.parse(text)); }
  catch (err) {
    // a dropped file arrives with the dialog closed: open it so the reason is visible
    if ($('#dlg').hidden) { cancelModes(); $('#dlg').hidden = false; }
    ioMsg(err instanceof SyntaxError ? 'That text is not valid JSON. Paste the whole exported level, from the first { to the last }.' : err.message);
    return;
  }
  loadLevel(lv); commit(); focusSel(); closeIO();
  toast(`Loaded "${lv.name}" with ${lv.objects.length} objects.`);
}
$('#btn-io').addEventListener('click', openIO);
$('#io-close').addEventListener('click', closeIO);
$('#dlg').addEventListener('pointerdown', e => { if (e.target.id === 'dlg') closeIO(); });
$('#io-load').addEventListener('click', () => loadText($('#io-text').value));
$('#io-pick').addEventListener('click', () => $('#io-file').click());
function openFile(f) {
  const rd = new FileReader();
  rd.onload = () => { $('#io-text').value = String(rd.result); ioMsg(''); loadText(String(rd.result)); };
  rd.onerror = () => { const m = 'That file could not be read. Try again, or paste its contents here.'; ioMsg(m); toast(m); };
  rd.readAsText(f);
}
$('#io-file').addEventListener('change', e => {
  const f = e.target.files[0];
  if (!f) return;
  openFile(f); e.target.value = '';
});
// a .json level dropped anywhere on the page opens it; other drops are ignored instead of opening the file in the tab
window.addEventListener('dragover', e => {
  if (dragId || !e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
});
window.addEventListener('drop', e => {
  if (dragId || !e.dataTransfer || !e.dataTransfer.files.length) return;
  e.preventDefault();
  const f = [...e.dataTransfer.files].find(x => /\.json$/i.test(x.name) || x.type === 'application/json');
  if (!f) { toast('Drop a level saved as .json to open it.'); return; }
  openFile(f);
});
$('#io-copy').addEventListener('click', () => {
  const ta = $('#io-text'), done = () => ioMsg('Copied the level JSON.');
  const fallback = () => { ta.focus(); ta.select(); try { document.execCommand('copy') ? done() : ioMsg('Copying is blocked here. The text is selected, so press Ctrl+C.'); } catch (e) { ioMsg('Copying is blocked here. The text is selected, so press Ctrl+C.'); } };
  try { navigator.clipboard.writeText(ta.value).then(done, fallback); } catch (e) { fallback(); }
});
// a normal browser download: it goes wherever the browser saves files
function saveFile(filename, data) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = filename; a.hidden = true;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  const m = 'Downloaded ' + filename + '.';
  toast(m); ioMsg(m);
}
$('#io-save').addEventListener('click', () => saveFile(fileBase() + '.json', $('#io-text').value));

/* ---- PNG of the viewport with the legend drawn in ---- */
function drawLegend(g, s) {
  const lg = level.legend, pois = poiList(), x0 = 12 * s, y0 = 12 * s, pad = 16 * s, w = 236 * s;
  const F = (wt, px) => `${wt} ${px * s}px ${LABEL_FONT}`;
  // wrap the title onto as many lines as it needs
  g.font = F(600, 21);
  const lines = [''];
  for (const word of lg.title.toUpperCase().split(/\s+/)) {
    const cur = lines[lines.length - 1], next = cur ? cur + ' ' + word : word;
    if (cur && g.measureText(next).width > w - pad * 2) lines.push(word); else lines[lines.length - 1] = next;
  }
  const h = pad * 2 + (lines.length * 23 + 3 + 20 + 24 + 24 + lg.kinds.length * 23 + 12 + 24 + Math.max(1, pois.length) * 25) * s;
  g.fillStyle = 'rgba(10,11,13,.86)'; g.fillRect(x0, y0, w, h);
  let y = y0 + pad; const x = x0 + pad;
  g.textBaseline = 'middle'; g.fillStyle = '#fff';
  for (const ln of lines) { g.fillText(ln, x, y + 10 * s, w - pad * 2); y += 23 * s; }
  y += 3 * s;
  g.font = F(500, 14); g.fillText(lg.subtitle.toUpperCase(), x, y + 8 * s, w - pad * 2); y += 20 * s;
  g.fillStyle = '#6c7078'; g.fillRect(x, y + 6 * s, 150 * s, 1 * s); y += 24 * s;
  g.fillStyle = '#fff'; g.font = F(600, 15); g.fillText('LEGEND', x, y + 6 * s); y += 24 * s;
  g.font = F(500, 13);
  for (const k of lg.kinds) {
    const c = isHex(k.color) ? k.color : '#888888', cy = y + 8 * s;
    g.strokeStyle = g.fillStyle = c; g.setLineDash([]);
    if (k.shape === 'ring') { g.lineWidth = 2 * s; g.beginPath(); g.arc(x + 18 * s, cy, 6.2 * s, 0, 7); g.stroke(); }
    else if (k.dash) { g.lineWidth = 2.4 * s; g.setLineDash([6 * s, 4 * s]); g.beginPath(); g.moveTo(x + 2 * s, cy); g.lineTo(x + 35 * s, cy); g.stroke(); g.setLineDash([]); }
    else { g.lineWidth = 3.6 * s; g.beginPath(); g.moveTo(x + 2 * s, cy); g.lineTo(x + 25 * s, cy); g.stroke(); g.beginPath(); g.moveTo(x + 22 * s, cy - 6 * s); g.lineTo(x + 35 * s, cy); g.lineTo(x + 22 * s, cy + 6 * s); g.fill(); }
    g.fillStyle = '#fff'; g.fillText(k.label.toUpperCase(), x + 46 * s, cy + 1 * s, w - pad * 2 - 46 * s); y += 23 * s;
  }
  y += 12 * s; g.font = F(600, 15); g.fillText('POINTS OF INTEREST', x, y + 6 * s); y += 24 * s;
  for (const o of pois) {
    const cy = y + 10 * s;
    g.fillStyle = '#0a0a0b'; g.fillRect(x, y, 20 * s, 20 * s); g.strokeStyle = '#fff'; g.lineWidth = 1.5 * s; g.strokeRect(x, y, 20 * s, 20 * s);
    g.fillStyle = '#fff'; g.font = F(700, 13); g.textAlign = 'center'; g.fillText(String(o.params.number).slice(0, 3), x + 10 * s, cy + 1 * s); g.textAlign = 'left';
    g.font = F(500, 13); g.fillText(String(o.params.label).toUpperCase(), x + 30 * s, cy + 1 * s, w - pad * 2 - 30 * s); y += 25 * s;
  }
}
function capture() {
  const keep = [tc.visible, handles.visible, selBox && selBox.visible], icons = [];
  tc.visible = handles.visible = false; if (selBox) selBox.visible = false;
  objLayer.traverse(n => { if (n.userData.helper) icons.push(n); });
  icons.forEach(n => { n.visible = false; });
  renderNow();
  icons.forEach(n => { n.visible = true; });
  const out = document.createElement('canvas'); out.width = canvas.width; out.height = canvas.height;
  const g = out.getContext('2d'); g.drawImage(canvas, 0, 0);
  tc.visible = keep[0]; handles.visible = keep[1]; if (selBox) selBox.visible = keep[2];
  invalidate();
  if (flags.legend) drawLegend(g, canvas.width / Math.max(1, canvas.clientWidth));
  return new Promise(res => out.toBlob(res, 'image/png'));
}
$('#btn-shot').addEventListener('click', () => { capture().then(blob => { if (blob) saveFile(fileBase() + '.png', blob); else toast('The image could not be made. Try a smaller window.'); }); });
