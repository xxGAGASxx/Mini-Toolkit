'use strict';
// UI: settings, the three panes, exports, drag & drop and autosave.
(() => {
  const U = AT.util, R = AT.rules, TPL = AT.templates, PROC = AT.procedural, C = AT.compose, X = AT.exporter;
  const { $, $$ } = U;
  const STORE = 'mini-toolkit.autotile-builder.v1';

  const DEFAULTS = {
    set: 'blob',
    source: 'tiles',
    tiles: { template: 't10', T: 16, slots: null, pictureName: 'Sample' },
    proc: {
      T: 32,
      inside: { kind: 'builtin', builtin: 'grass', color: '#4f9a3f' },
      outside: { kind: 'builtin', builtin: 'water', color: '#7a5634' },
      border: 0.22, roundOut: 0.6, roundIn: 0.5, rough: 0.45, detail: 5, seed: 7,
      outlineW: 2, outlineColor: '#e2cc8c', bevel: 0.35, bevelW: 4, hard: false,
    },
    sheet: { layout: 'packed', spacing: 0, extrude: 0, pot: false, name: 'autotile' },
    godotFolder: 'res://',
    view: { sourceZoom: 'fit', sheetZoom: 'fit', mapZoom: 'fit', numbers: 'off', seams: true, mapGrid: true, mapNums: false, mapSize: '24x16' },
  };
  // The sample picture: a 16 px grass-on-dirt island in the 10-tile layout.
  const SAMPLE = { border: 0.25, roundOut: 0.5, roundIn: 0.5, rough: 0.3, detail: 3, seed: 4, outlineW: 1, outlineColor: '#2c5a26', bevel: 0.6, bevelW: 3, hard: true };

  const clone = (o) => JSON.parse(JSON.stringify(o));
  function merge(def, val) {
    if (val === undefined || val === null) return clone(def);
    if (typeof def !== 'object' || def === null) return typeof val === typeof def ? val : def;
    const out = {};
    for (const k of Object.keys(def)) out[k] = def[k] === null ? (val[k] ?? null) : merge(def[k], val[k]);
    return out;
  }

  let S = clone(DEFAULTS);
  const img = { picture: null, pictureData: null, pictureIsSample: true, inside: null, outside: null };
  let built = null;
  let activeSlot = null;
  let note = '', noteTimer = 0;

  const sourceView = new AT.View($('#source-stage'), $('#source-canvas'));
  const sheetView = new AT.View($('#sheet-stage'), $('#sheet-canvas'));
  const painter = new AT.MapPainter($('#map-stage'), $('#map-canvas'), {
    onChange: () => save(),
    onHover: (t) => { $('#map-info').textContent = t || 'Paint to test the set. Hover a tile to see which one it picked.'; },
  });

  // ---------------------------------------------------------------- helpers
  const tplNow = () => TPL.BY_KEY[S.tiles.template] || TPL.BY_KEY.t10;
  function defaultSlots(tpl, ox, oy) {
    const o = {};
    for (const s of tpl.slots) o[s.id] = [ox + s.col, oy + s.row];
    return o;
  }
  function setNote(text) {
    note = text;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { note = ''; updateStatus(); }, 5000);
    updateStatus();
  }
  function samplePicture() {
    const T = 16;
    const P = PROC.params(SAMPLE, T, { inside: AT.samples.texture('grass', T), outside: AT.samples.texture('dirt', T) });
    return PROC.renderTemplate(TPL.BY_KEY.t10, P, PROC.backgroundTile(P)).canvas;
  }
  function setPicture(c, name, isSample) {
    img.picture = c;
    img.pictureData = U.canvasImageData(c);
    img.pictureIsSample = isSample;
    S.tiles.pictureName = name;
  }
  function useSample() {
    setPicture(samplePicture(), 'Sample', true);
    S.tiles.template = 't10';
    S.tiles.T = 16;
    S.tiles.slots = defaultSlots(TPL.BY_KEY.t10, 0, 0);
    activeSlot = null;
    savePicture();
  }

  function extractSlots(tpl, T) {
    const out = {};
    const pic = img.pictureData;
    const cols = pic ? Math.floor(pic.width / T) : 0, rows = pic ? Math.floor(pic.height / T) : 0;
    for (const s of tpl.slots) {
      const a = S.tiles.slots && S.tiles.slots[s.id];
      if (!pic || !a || a[0] < 0 || a[1] < 0 || a[0] >= cols || a[1] >= rows) { out[s.id] = null; continue; }
      const im = new ImageData(T, T);
      U.blit(im, pic, a[0] * T, a[1] * T, 0, 0, T, T);
      out[s.id] = im;
    }
    return out;
  }
  const procSource = (which) => ({ ...S.proc[which], image: img[which] });

  // ---------------------------------------------------------------- build
  let pending = 0;
  function scheduleRebuild() {
    if (pending) return;
    pending = requestAnimationFrame(() => { pending = 0; rebuild(); });
  }
  function rebuild() {
    const setKey = S.set;
    let tpl, T, picture, slotTiles;
    if (S.source === 'tiles') {
      tpl = tplNow();
      T = S.tiles.T;
      picture = img.picture;
      slotTiles = extractSlots(tpl, T);
    } else {
      tpl = TPL.BY_KEY.t10;
      T = S.proc.T;
      const tex = { inside: PROC.resolveSource(procSource('inside'), T, false), outside: PROC.resolveSource(procSource('outside'), T, true) };
      const P = PROC.params(S.proc, T, tex);
      const r = PROC.renderTemplate(tpl, P, PROC.backgroundTile(P));
      picture = r.canvas;
      slotTiles = r.slotTiles;
    }
    const pset = TPL.pieceSet(tpl, slotTiles, T);
    const b = { setKey, tpl, T, picture, slotTiles, pset, missing: TPL.missingSlots(tpl, slotTiles), ok: C.canBuild(setKey, T) };
    if (b.ok) {
      b.tiles = C.buildTiles(setKey, pset);
      b.seams = TPL.seamCheck(pset, setKey);
      b.layout = R.layout(setKey, S.sheet.layout);
      b.sheet = C.buildSheet(b.tiles, b.layout, T, S.sheet.spacing, S.sheet.extrude, S.sheet.pot);
      b.sheetCanvas = U.imageDataToCanvas(b.sheet.image);
      b.tileCanvases = b.tiles.map(U.imageDataToCanvas);
      b.bgCanvas = pset.bg ? U.imageDataToCanvas(pset.bg) : null;
    }
    built = b;
    painter.setTiles(setKey, T, b.ok ? b.tileCanvases : null, b.ok ? b.bgCanvas : null);
    renderAll();
  }

  // ---------------------------------------------------------------- render
  function renderAll() {
    syncControls();
    renderSlots();
    renderSource();
    renderSheet();
    painter.render();
    updateStatus();
    updateSeamInfo();
  }

  function updateStatus() {
    const el = $('#status');
    if (!built) return;
    const set = R.SETS[built.setKey];
    let text = '', warn = false;
    if (!built.ok) { text = `${set.title}: needs an even tile size (now ${built.T} px)`; warn = true; } else {
      text = `${set.title} · ${set.count} tiles · ${built.T} px · sheet ${built.sheet.width} × ${built.sheet.height}`;
      if (built.missing.length) { text += ` · not set: ${built.missing.map((s) => s.label).join(', ')}`; warn = true; }
    }
    if (note) { text = note; warn = false; }
    el.textContent = text;
    el.classList.toggle('warn', warn);
  }

  function updateSeamInfo() {
    const el = $('#seam-info');
    if (!built || !built.ok) { el.textContent = ''; return; }
    const bad = built.seams.bad;
    el.classList.toggle('bad', bad.length > 0);
    if (!bad.length) { el.textContent = 'Seam check: every join lines up.'; return; }
    const name = (p) => {
      const s = built.tpl.slotById[p.slot];
      return (s ? s.label.replace(/ \(.*\)$/, '') : p.slot) + (p.rot ? ' (turned)' : '');
    };
    const pairs = new Set(bad.map((j) => { const a = name(j.a), b = name(j.b); return a === b ? a : [a, b].sort().join(' ↔ '); }));
    el.textContent = `Seam check: ${bad.length} join${bad.length > 1 ? 's' : ''} may not line up (red on the sheet): ${Array.from(pairs).join(', ')}.`;
  }

  // Source pane: the picture with its grid and the template slots on it.
  let sourceHover = null;
  function renderSource() {
    const b = built, pic = b.picture, T = b.T;
    const tilesMode = S.source === 'tiles';
    $('#source-title').textContent = tilesMode ? 'Source picture' : 'Generated source tiles';
    $('#source-canvas').classList.toggle('pick', tilesMode && !!pic);
    if (!pic) { sourceView.setContent(1, 1); sourceView.render(() => {}); $('#source-info').textContent = 'Load a picture'; return; }
    $('#source-info').textContent = tilesMode
      ? `${S.tiles.pictureName} · ${pic.width} × ${pic.height} · ${Math.floor(pic.width / T)} × ${Math.floor(pic.height / T)} tiles`
      : `${b.tpl.cols} × ${b.tpl.rows} tiles · ${T} px`;
    sourceView.setContent(pic.width, pic.height);
    sourceView.render((g, k) => {
      AT.View.place(g, k, pic, 0, 0, pic.width, pic.height);
      const cols = Math.floor(pic.width / T), rows = Math.floor(pic.height / T);
      if (T * k >= 6) {
        g.strokeStyle = 'rgba(128,128,128,.45)';
        g.lineWidth = 1;
        g.beginPath();
        for (let c = 0; c <= cols; c++) { const x = Math.round(c * T * k) + 0.5; g.moveTo(x, 0); g.lineTo(x, rows * T * k); }
        for (let r = 0; r <= rows; r++) { const y = Math.round(r * T * k) + 0.5; g.moveTo(0, y); g.lineTo(cols * T * k, y); }
        g.stroke();
      }
      const fs = Math.max(9, Math.min(15, T * k * 0.32));
      g.font = `600 ${fs}px ui-monospace, Consolas, monospace`;
      g.textBaseline = 'top';
      for (const s of b.tpl.slots) {
        const a = tilesMode ? S.tiles.slots && S.tiles.slots[s.id] : [s.col, s.row];
        if (!a || a[0] >= cols || a[1] >= rows) continue;
        const x = Math.round(a[0] * T * k), y = Math.round(a[1] * T * k), w = Math.round(T * k);
        const active = tilesMode && s.id === activeSlot;
        g.lineWidth = active ? 3 : 1.5;
        g.strokeStyle = 'rgba(0,0,0,.6)';
        g.strokeRect(x + 1.5, y + 1.5, w - 3, w - 3);
        g.strokeStyle = active ? '#2dd4bf' : 'rgba(255,255,255,.85)';
        g.strokeRect(x + 0.5, y + 0.5, w - 1, w - 1);
        if (T * k >= 14) {
          g.lineWidth = 3;
          g.strokeStyle = 'rgba(0,0,0,.8)';
          g.fillStyle = '#fff';
          g.strokeText(s.short, x + 3, y + 3);
          g.fillText(s.short, x + 3, y + 3);
        }
      }
      if (tilesMode && sourceHover && sourceHover.c < cols && sourceHover.r < rows) {
        g.fillStyle = 'rgba(45,212,191,.25)';
        g.fillRect(Math.round(sourceHover.c * T * k), Math.round(sourceHover.r * T * k), Math.round(T * k), Math.round(T * k));
      }
    });
  }

  // Slot buttons in the rail, laid out like the template.
  const guideCache = new Map();
  function guideFor(tpl, T) {
    const key = tpl.key + ':' + T;
    if (!guideCache.has(key)) guideCache.set(key, PROC.guide(tpl, T));
    return guideCache.get(key);
  }
  let slotsKey = '';
  function renderSlots() {
    if (S.source !== 'tiles') return;
    const tpl = built.tpl, T = built.T, box = $('#slots');
    if (slotsKey !== tpl.key) {
      slotsKey = tpl.key;
      box.innerHTML = '';
      box.style.gridTemplateColumns = `repeat(${tpl.cols}, 48px)`;
      for (const s of tpl.slots) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'slot';
        btn.dataset.slot = s.id;
        btn.style.gridColumn = s.col + 1;
        btn.style.gridRow = s.row + 1;
        btn.innerHTML = `<canvas width="96" height="96"></canvas><span class="tag"></span>`;
        btn.querySelector('.tag').textContent = s.short;
        if (s.optional) {
          const x = document.createElement('span');
          x.className = 'clear';
          x.textContent = '×';
          x.title = 'No background (transparent)';
          x.setAttribute('role', 'button');
          x.addEventListener('click', (e) => { e.stopPropagation(); S.tiles.slots[s.id] = null; changed(); });
          btn.appendChild(x);
        }
        btn.addEventListener('click', () => { activeSlot = s.id; renderSlots(); renderSource(); });
        box.appendChild(btn);
      }
    }
    const guide = guideFor(tpl, T);
    for (const btn of box.children) {
      const s = tpl.slotById[btn.dataset.slot];
      const tile = built.slotTiles[s.id];
      const cv = btn.querySelector('canvas');
      const g = cv.getContext('2d');
      g.clearRect(0, 0, 96, 96);
      g.imageSmoothingEnabled = T > 96;
      if (tile) g.drawImage(U.imageDataToCanvas(tile), 0, 0, 96, 96);
      else g.drawImage(guide, s.col * T, s.row * T, T, T, 0, 0, 96, 96);
      btn.classList.toggle('empty', !tile);
      btn.classList.toggle('active', s.id === activeSlot);
      btn.title = s.label + (tile ? '' : s.optional ? ' — none: transparent' : ' — not set');
      btn.setAttribute('aria-label', btn.title);
      const clear = btn.querySelector('.clear');
      if (clear) clear.hidden = !tile;
    }
  }

  // Sheet pane.
  let sheetHover = -1;
  function renderSheet() {
    const b = built, msg = $('#sheet-msg');
    if (!b.ok) {
      msg.hidden = false;
      msg.textContent = `Corner sets move each quarter across by half a tile, so they need an even tile size. These tiles are ${b.T} px.`;
      $('#sheet-info').textContent = '';
      sheetView.setContent(1, 1);
      sheetView.render(() => {});
      return;
    }
    msg.hidden = true;
    const sh = b.sheet, T = b.T;
    $('#sheet-info').textContent = `${sh.cols} × ${sh.rows} · ${sh.width} × ${sh.height} px`;
    sheetView.setContent(sh.width, sh.height);
    sheetView.render((g, k) => {
      AT.View.place(g, k, b.sheetCanvas, 0, 0, sh.width, sh.height);
      if (S.view.seams && b.seams.bad.length) drawSeams(g, k);
      if (S.view.numbers !== 'off' && T * k >= 14) {
        g.font = `600 ${Math.max(9, Math.min(14, T * k * 0.3))}px ui-monospace, Consolas, monospace`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(0,0,0,.75)';
        g.fillStyle = '#fff';
        sh.pos.forEach((p, id) => {
          const t = String(S.view.numbers === 'id' ? id : R.maskOfId(b.setKey, id));
          const cx = (p.x + T / 2) * k, cy = (p.y + T / 2) * k;
          g.strokeText(t, cx, cy);
          g.fillText(t, cx, cy);
        });
      }
      if (sheetHover >= 0 && sh.pos[sheetHover]) {
        const p = sh.pos[sheetHover];
        g.strokeStyle = '#2dd4bf';
        g.lineWidth = 2;
        g.strokeRect(Math.round(p.x * k) + 1, Math.round(p.y * k) + 1, Math.round(T * k) - 2, Math.round(T * k) - 2);
      }
    });
  }

  // Red marks where pieces from different source tiles may not meet cleanly.
  function drawSeams(g, k) {
    const b = built, T = b.T, h = T >> 1, keys = b.seams.badKeys;
    const pk = (e) => `${e.quad}:${e.state}`;
    const side = { hA: new Set(), hB: new Set(), vA: new Set(), vB: new Set() };
    for (const j of b.seams.bad) { side[j.dir + 'A'].add(pk(j.a)); side[j.dir + 'B'].add(pk(j.b)); }
    g.save();
    g.strokeStyle = '#ff2d55';
    g.lineWidth = Math.max(2, Math.min(4, k * 0.2));
    g.lineCap = 'round';
    const seg = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0 * k, y0 * k); g.lineTo(x1 * k, y1 * k); g.stroke(); };
    b.sheet.pos.forEach((p, id) => {
      const r = R.recipe(b.setKey, R.maskOfId(b.setKey, id));
      const x = p.x, y = p.y;
      const real = (e) => e.state !== R.BG;
      const join = (dir, a, c) => real(a) && real(c) && keys.has(`${dir}|${pk(a)}|${pk(c)}`);
      if (join('h', r[0], r[1])) seg(x + h, y, x + h, y + h);
      if (join('h', r[2], r[3])) seg(x + h, y + h, x + h, y + T);
      if (join('v', r[0], r[2])) seg(x, y + h, x + h, y + h);
      if (join('v', r[1], r[3])) seg(x + h, y + h, x + T, y + h);
      const on = (set, e) => real(e) && set.has(pk(e));
      if (on(side.hA, r[1])) seg(x + T, y, x + T, y + h);
      if (on(side.hA, r[3])) seg(x + T, y + h, x + T, y + T);
      if (on(side.hB, r[0])) seg(x, y, x, y + h);
      if (on(side.hB, r[2])) seg(x, y + h, x, y + T);
      if (on(side.vB, r[0])) seg(x, y, x + h, y);
      if (on(side.vB, r[1])) seg(x + h, y, x + T, y);
      if (on(side.vA, r[2])) seg(x, y + T, x + h, y + T);
      if (on(side.vA, r[3])) seg(x + h, y + T, x + T, y + T);
    });
    g.restore();
  }

  function sheetTileAt(p) {
    const sh = built.sheet, T = built.T;
    const cx = p.x - sh.margin, cy = p.y - sh.margin;
    const col = Math.floor(cx / sh.step), row = Math.floor(cy / sh.step);
    if (col < 0 || row < 0 || col >= sh.cols || row >= sh.rows) return -1;
    if (cx - col * sh.step >= T || cy - row * sh.step >= T) return -1;
    return sh.cells[row * sh.cols + col];
  }

  // 3×3 picture of a tile's rule: the tile itself in the middle, its neighbours around it.
  function ruleDiagram(setKey, mask) {
    const d = document.createElement('div');
    d.className = 'nb' + (setKey === 'corner' ? ' corner' : '');
    const order = ['NW', 'N', 'NE', 'W', '', 'E', 'SW', 'S', 'SE'];
    const nb = R.neighbours(setKey, mask);
    for (const key of order) {
      const c = document.createElement('span');
      if (!key) c.className = 'self';
      else if (!(key in nb)) c.className = 'none';
      else {
        let cls = nb[key] ? 'on' : '';
        if (setKey === 'blob' && key.length === 2 && !(nb[key[0]] && nb[key[1]])) cls = 'any';
        if (setKey === 'corner') cls += ' dot';
        c.className = cls;
      }
      d.appendChild(c);
    }
    return d;
  }
  function showSheetTip(e, id) {
    const tip = $('#sheet-tip');
    if (id < 0) { tip.hidden = true; return; }
    const setKey = built.setKey, mask = R.maskOfId(setKey, id), nb = R.neighbours(setKey, mask);
    const on = Object.keys(nb).filter((k) => nb[k]);
    tip.innerHTML = '';
    tip.appendChild(ruleDiagram(setKey, mask));
    const t = document.createElement('div');
    t.className = 'txt';
    const p = built.sheet.pos[id];
    t.textContent = `tile ${id} · cell ${p.col}, ${p.row}\nmask ${mask}\n${setKey === 'corner' ? 'inside corners' : 'filled'}: ${on.join(' ') || 'none'}`;
    t.style.whiteSpace = 'pre';
    tip.appendChild(t);
    if (setKey === 'blob') tip.title = 'Dashed corners do not matter for this tile';
    tip.hidden = false;
    const stage = $('#sheet-stage'), r = stage.getBoundingClientRect();
    let x = e.clientX - r.left + stage.scrollLeft + 16, y = e.clientY - r.top + stage.scrollTop + 16;
    if (x + tip.offsetWidth > stage.scrollLeft + stage.clientWidth - 4) x = e.clientX - r.left + stage.scrollLeft - tip.offsetWidth - 12;
    if (y + tip.offsetHeight > stage.scrollTop + stage.clientHeight - 4) y = e.clientY - r.top + stage.scrollTop - tip.offsetHeight - 12;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }

  // ---------------------------------------------------------------- controls
  function setPressed(seg, v) { $$('button', seg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v))); }
  function texValue(src) { return src.kind === 'builtin' ? 'b:' + src.builtin : src.kind; }

  function fmtSlider(key, v) {
    if (key === 'border') return `${Math.round(v * 100)}% · ${Math.round(v * S.proc.T * 10) / 10} px`;
    if (key === 'outlineW' || key === 'bevelW') return `${v} px`;
    if (key === 'detail') return String(v);
    return `${Math.round(v * 100)}%`;
  }

  function syncControls() {
    setPressed($('#set-seg'), S.set);
    $('#set-blurb').textContent = R.SETS[S.set].blurb;
    setPressed($('#source-seg'), S.source);
    $('#tiles-panel').hidden = S.source !== 'tiles';
    $('#proc-panel').hidden = S.source !== 'procedural';
    $('#tpl').value = S.tiles.template;
    if (document.activeElement !== $('#tile-size')) $('#tile-size').value = S.tiles.T;
    $('#pic-info').textContent = img.picture
      ? (img.pictureIsSample ? 'Sample: 16 px grass island in the 10-tile layout.' : `${S.tiles.pictureName} · ${img.picture.width} × ${img.picture.height} px`)
      : 'No picture yet. Load one, or drop it anywhere.';
    if (document.activeElement !== $('#p-size')) $('#p-size').value = S.proc.T;
    for (const which of ['inside', 'outside']) {
      const pre = which === 'inside' ? 'in' : 'out';
      $(`#${pre}-kind`).value = texValue(S.proc[which]);
      $(`#${pre}-color`).value = S.proc[which].color;
      $(`#${pre}-color`).hidden = S.proc[which].kind !== 'color';
    }
    $$('.slider').forEach((el) => {
      const key = el.dataset.key;
      const input = el.querySelector('input');
      if (document.activeElement !== input) input.value = S.proc[key];
      el.querySelector('output').textContent = fmtSlider(key, S.proc[key]);
    });
    if (document.activeElement !== $('#p-seed')) $('#p-seed').value = S.proc.seed;
    setPressed($('#edge-seg'), S.proc.hard ? 'hard' : 'smooth');
    $('#p-line').value = S.proc.outlineColor;
    setPressed($('#layout-seg'), S.sheet.layout);
    if (document.activeElement !== $('#spacing')) $('#spacing').value = S.sheet.spacing;
    if (document.activeElement !== $('#extrude')) $('#extrude').value = S.sheet.extrude;
    $('#pot').checked = S.sheet.pot;
    if (document.activeElement !== $('#name')) $('#name').value = S.sheet.name;
    if (document.activeElement !== $('#godot-folder')) $('#godot-folder').value = S.godotFolder;
    $('#sheet-seams').checked = S.view.seams;
    $('#sheet-numbers').value = S.view.numbers;
    $('#map-grid').checked = S.view.mapGrid;
    $('#map-nums').checked = S.view.mapNums;
    $('#map-size').value = S.view.mapSize;
    $('#source-zoom').value = S.view.sourceZoom;
    $('#sheet-zoom').value = S.view.sheetZoom;
    $('#map-zoom').value = S.view.mapZoom;
    sourceView.zoom = S.view.sourceZoom;
    sheetView.zoom = S.view.sheetZoom;
    painter.view.zoom = S.view.mapZoom;
    painter.showGrid = S.view.mapGrid;
    painter.showNums = S.view.mapNums;
    const ok = built && built.ok;
    $$('[data-export]').forEach((b) => { b.disabled = !ok; });
    $('#zip-btn').disabled = !ok;
    $('#export-hint').textContent = S.set === 'corner'
      ? 'Unity Rule Tiles match neighbouring cells, not corners, so the Unity files for a corner set are the sliced sprites and the lookup code.'
      : 'The .zip holds everything: sheet, rules for Godot, Tiled and Unity, and lookup code.';
  }

  function changed(rebuildNow) {
    save();
    if (rebuildNow) rebuild(); else scheduleRebuild();
  }

  function bindSeg(seg, fn) {
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (b) fn(b.dataset.v);
    });
  }

  function initControls() {
    $('#tpl').innerHTML = TPL.LIST.map((t) => `<option value="${t.key}">${t.title}</option>`).join('');
    const texOpts = (none) => [
      ...Object.entries(AT.samples.NAMES).map(([k, v]) => `<option value="b:${k}">${v}</option>`),
      '<option value="color">Flat colour</option>',
      '<option value="image">Your image…</option>',
      none ? '<option value="none">Transparent</option>' : '',
    ].join('');
    $('#in-kind').innerHTML = texOpts(false);
    $('#out-kind').innerHTML = texOpts(true);
    const zooms = ['fit', '0.25', '0.5', '1', '2', '3', '4', '6', '8', '12', '16'];
    for (const id of ['#source-zoom', '#sheet-zoom', '#map-zoom']) {
      $(id).innerHTML = zooms.map((z) => `<option value="${z}">${z === 'fit' ? 'Fit' : z + '×'}</option>`).join('');
    }
    $$('.slider').forEach((el) => {
      const key = el.dataset.key;
      const id = 'sl-' + key;
      el.innerHTML = `<label for="${id}">${el.dataset.label}</label><output for="${id}"></output><input type="range" id="${id}" min="${el.dataset.min}" max="${el.dataset.max}" step="${el.dataset.step}">`;
      el.querySelector('input').addEventListener('input', (e) => {
        S.proc[key] = +e.target.value;
        el.querySelector('output').textContent = fmtSlider(key, S.proc[key]);
        changed();
      });
    });

    bindSeg($('#set-seg'), (v) => { S.set = v; changed(true); });
    bindSeg($('#source-seg'), (v) => { S.source = v; slotsKey = ''; changed(true); });
    bindSeg($('#layout-seg'), (v) => { S.sheet.layout = v; changed(true); });
    bindSeg($('#edge-seg'), (v) => { S.proc.hard = v === 'hard'; changed(); });

    $('#tpl').addEventListener('change', (e) => {
      S.tiles.template = e.target.value;
      S.tiles.slots = defaultSlots(tplNow(), 0, 0);
      activeSlot = null;
      changed(true);
    });
    $('#tile-size').addEventListener('change', (e) => {
      S.tiles.T = U.clamp(Math.round(+e.target.value) || 16, 4, 512);
      changed(true);
    });
    $('#pic-file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) loadPicture(f); });
    $('#sample-btn').addEventListener('click', () => { useSample(); setNote('Sample picture restored.'); changed(true); });
    $('#place-btn').addEventListener('click', () => { S.tiles.slots = defaultSlots(tplNow(), 0, 0); changed(true); });
    $('#guide-btn').addEventListener('click', async () => {
      const tpl = tplNow(), T = S.tiles.T;
      U.download(`template-${tpl.key}-${T}px.png`, await U.canvasToBlob(PROC.guide(tpl, T)));
    });

    $('#p-size').addEventListener('change', (e) => { S.proc.T = U.clamp(Math.round(+e.target.value) || 32, 8, 256); changed(true); });
    for (const which of ['inside', 'outside']) {
      const pre = which === 'inside' ? 'in' : 'out';
      $(`#${pre}-kind`).addEventListener('change', (e) => {
        const v = e.target.value;
        if (v === 'image' && !img[which]) { e.target.value = texValue(S.proc[which]); $(`#${pre}-file`).click(); return; }
        if (v.startsWith('b:')) { S.proc[which].kind = 'builtin'; S.proc[which].builtin = v.slice(2); } else S.proc[which].kind = v;
        changed(true);
      });
      $(`#${pre}-color`).addEventListener('input', (e) => { S.proc[which].color = e.target.value; changed(); });
      $(`#${pre}-file`).addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) loadTexture(which, f); });
    }
    $('#p-seed').addEventListener('change', (e) => { S.proc.seed = U.clamp(Math.round(+e.target.value) || 0, 0, 99999); changed(true); });
    $('#seed-btn').addEventListener('click', () => { S.proc.seed = Math.floor(Math.random() * 99999); changed(true); });
    $('#p-line').addEventListener('input', (e) => { S.proc.outlineColor = e.target.value; changed(); });

    $('#spacing').addEventListener('change', (e) => { S.sheet.spacing = U.clamp(Math.round(+e.target.value) || 0, 0, 16); changed(true); });
    $('#extrude').addEventListener('change', (e) => { S.sheet.extrude = U.clamp(Math.round(+e.target.value) || 0, 0, 8); changed(true); });
    $('#pot').addEventListener('change', (e) => { S.sheet.pot = e.target.checked; changed(true); });
    $('#name').addEventListener('input', (e) => { S.sheet.name = e.target.value; save(); });
    $('#godot-folder').addEventListener('input', (e) => { S.godotFolder = e.target.value; save(); });

    $('#sheet-seams').addEventListener('change', (e) => { S.view.seams = e.target.checked; save(); renderSheet(); });
    $('#sheet-numbers').addEventListener('change', (e) => { S.view.numbers = e.target.value; save(); renderSheet(); });
    $('#source-zoom').addEventListener('change', (e) => { S.view.sourceZoom = sourceView.zoom = e.target.value; save(); renderSource(); });
    $('#sheet-zoom').addEventListener('change', (e) => { S.view.sheetZoom = sheetView.zoom = e.target.value; save(); renderSheet(); });
    $('#map-zoom').addEventListener('change', (e) => { S.view.mapZoom = painter.view.zoom = e.target.value; save(); painter.render(); });
    $('#map-grid').addEventListener('change', (e) => { S.view.mapGrid = painter.showGrid = e.target.checked; save(); painter.render(); });
    $('#map-nums').addEventListener('change', (e) => { S.view.mapNums = painter.showNums = e.target.checked; save(); painter.render(); });
    $('#map-size').addEventListener('change', (e) => {
      S.view.mapSize = e.target.value;
      const [w, h] = S.view.mapSize.split('x').map(Number);
      painter.setMap(w, h);
      save();
      painter.render();
    });
    $('#map-random').addEventListener('click', () => { painter.random(Math.floor(Math.random() * 1e9)); save(); painter.render(); });
    $('#map-fill').addEventListener('click', () => { painter.fill(1); save(); painter.render(); });
    $('#map-clear').addEventListener('click', () => { painter.fill(0); save(); painter.render(); });
    $('#map-png').addEventListener('click', async () => {
      if (!built.ok) return;
      const im = C.renderMap(built.setKey, built.tiles, built.pset.bg, painter.cells, painter.w, painter.h, built.T);
      U.download(`${U.fileName(S.sheet.name)}-test-map.png`, await U.canvasToBlob(U.imageDataToCanvas(im)));
    });

    // Picture: click assigns the active slot, shift-click places the whole template.
    const sc = $('#source-canvas');
    const cellOf = (e) => { const p = sourceView.toContent(e); return { c: Math.floor(p.x / built.T), r: Math.floor(p.y / built.T) }; };
    sc.addEventListener('pointermove', (e) => {
      if (S.source !== 'tiles' || !img.picture) return;
      const c = cellOf(e);
      if (!sourceHover || sourceHover.c !== c.c || sourceHover.r !== c.r) { sourceHover = c; renderSource(); }
    });
    sc.addEventListener('pointerleave', () => { if (sourceHover) { sourceHover = null; renderSource(); } });
    sc.addEventListener('click', (e) => {
      if (S.source !== 'tiles' || !img.picture) return;
      const { c, r } = cellOf(e);
      const T = S.tiles.T, cols = Math.floor(img.picture.width / T), rows = Math.floor(img.picture.height / T);
      if (c < 0 || r < 0 || c >= cols || r >= rows) return;
      const tpl = tplNow();
      if (!S.tiles.slots) S.tiles.slots = defaultSlots(tpl, 0, 0);
      if (e.shiftKey) {
        S.tiles.slots = defaultSlots(tpl, c, r);
        setNote(`Template placed at tile ${c}, ${r}.`);
      } else {
        const id = activeSlot || tpl.slots[0].id;
        S.tiles.slots[id] = [c, r];
        const i = tpl.slots.findIndex((s) => s.id === id);
        activeSlot = tpl.slots[(i + 1) % tpl.slots.length].id;
      }
      changed(true);
    });

    // Sheet hover: the tile's rule.
    const shc = $('#sheet-canvas');
    shc.addEventListener('pointermove', (e) => {
      if (!built || !built.ok) return;
      const id = sheetTileAt(sheetView.toContent(e));
      if (id !== sheetHover) { sheetHover = id; renderSheet(); }
      showSheetTip(e, id);
    });
    shc.addEventListener('pointerleave', () => { sheetHover = -1; $('#sheet-tip').hidden = true; renderSheet(); });

    // Exports.
    $('#zip-btn').addEventListener('click', () => run(async () => {
      const f = await exportFiles();
      const list = [f.png, f.json, f.godot, f.tiled, f.cs, f.gd, f.js, ...f.unity, f.readme];
      U.download(`${f.base}.zip`, X.zip(list));
      setNote(`Saved ${f.base}.zip`);
    }));
    $$('[data-export]').forEach((btn) => btn.addEventListener('click', () => run(async () => {
      const f = await exportFiles();
      const k = btn.dataset.export;
      if (k === 'unity') {
        // Unzip into Assets: everything sits under "Autotile Builder/".
        U.download(`${f.base}-unity.zip`, X.zip(f.unity.map((x) => ({ name: x.name.replace(/^Unity\//, ''), data: x.data }))));
        return;
      }
      const file = f[k];
      U.download(file.name.replace(/^code\//, ''), new Blob([file.data], { type: k === 'png' ? 'image/png' : 'text/plain' }));
    })));

    // Drag & drop anywhere.
    let depth = 0;
    const hint = $('#drop-hint');
    window.addEventListener('dragenter', (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes('Files')) return;
      depth++;
      $('#drop-text').textContent = S.source === 'tiles' ? 'Drop to load the source picture' : 'Drop to use as the inside texture';
      hint.hidden = false;
    });
    window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) hint.hidden = true; });
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      depth = 0;
      hint.hidden = true;
      const f = Array.from(e.dataTransfer.files).find((x) => x.type.startsWith('image/'));
      if (!f) return;
      if (S.source === 'tiles') loadPicture(f); else loadTexture('inside', f);
    });

    const ro = new ResizeObserver(U.debounce(() => { if (built) { renderSource(); renderSheet(); painter.render(); } }, 30));
    for (const id of ['#source-stage', '#sheet-stage', '#map-stage']) ro.observe($(id));
  }

  async function run(fn) {
    try { await fn(); } catch (err) { console.error(err); setNote('Error: ' + err.message); }
  }

  async function exportFiles() {
    if (!built || !built.ok) throw new Error('nothing to export');
    const base = U.fileName(S.sheet.name, 'autotile');
    const png = await U.blobBytes(await U.canvasToBlob(built.sheetCanvas));
    const f = X.files({ name: base, setKey: built.setKey, T: built.T, sheet: built.sheet, godotFolder: S.godotFolder }, png);
    f.base = base;
    return f;
  }

  // ---------------------------------------------------------------- loading
  function detect(w, h) {
    const cur = tplNow();
    const fits = (t) => {
      const T = h / t.rows;
      if (!Number.isInteger(T) || T < 4) return 0;
      return w === t.cols * T || (t.key === 'rot4' && w === 4 * T) ? T : 0;
    };
    if (fits(cur)) return { tpl: cur, T: fits(cur), exact: true };
    const others = TPL.LIST.filter((t) => t !== cur && fits(t));
    if (others.length === 1) return { tpl: others[0], T: fits(others[0]), exact: true };
    for (const T of [16, 32, 48, 64, 24, 8, 128, 96, 256, 12, 20, 40, 80]) if (w % T === 0 && h % T === 0) return { tpl: cur, T, exact: false };
    return { tpl: cur, T: S.tiles.T, exact: false };
  }
  async function loadPicture(file) {
    await run(async () => {
      const c = U.imageToCanvas(await U.loadImageFromBlob(file));
      setPicture(c, file.name, false);
      const d = detect(c.width, c.height);
      S.tiles.template = d.tpl.key;
      S.tiles.T = d.T;
      S.tiles.slots = defaultSlots(d.tpl, 0, 0);
      activeSlot = null;
      S.source = 'tiles';
      savePicture();
      setNote(d.exact
        ? `${file.name}: matches “${d.tpl.title}” at ${d.T} px.`
        : `${file.name}: ${d.T} px tiles guessed. Assign the slots (click a slot, then a tile).`);
      changed(true);
    });
  }
  async function loadTexture(which, file) {
    await run(async () => {
      const c = U.imageToCanvas(await U.loadImageFromBlob(file));
      img[which] = U.canvasImageData(c);
      S.proc[which].kind = 'image';
      saveTexture(which);
      setNote(`${which === 'inside' ? 'Inside' : 'Outside'} texture: ${file.name}`);
      changed(true);
    });
  }

  // ---------------------------------------------------------------- autosave
  const save = U.debounce(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify({ v: 1, S, map: { w: painter.w, h: painter.h, cells: Array.from(painter.cells).join('') } }));
    } catch (_) { /* storage full or blocked */ }
  }, 300);
  function storeImage(key, canvasOrNull) {
    try {
      if (!canvasOrNull) { localStorage.removeItem(key); return; }
      const url = canvasOrNull.toDataURL('image/png');
      if (url.length > 3.5e6) { localStorage.removeItem(key); return; }
      localStorage.setItem(key, url);
    } catch (_) { /* too big for storage: it just won't come back after a reload */ }
  }
  function savePicture() { storeImage(STORE + '.picture', img.pictureIsSample ? null : img.picture); }
  function saveTexture(which) { storeImage(STORE + '.' + which, img[which] ? U.imageDataToCanvas(img[which]) : null); }

  async function restore() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (_) { data = null; }
    if (data && data.S) S = merge(DEFAULTS, data.S);
    const pic = localStorage.getItem(STORE + '.picture');
    let picOk = false;
    if (pic) {
      try { setPicture(U.imageToCanvas(await U.loadImageFromUrl(pic)), S.tiles.pictureName || 'Picture', false); picOk = true; } catch (_) { /* fall back to the sample */ }
    }
    if (!picOk) {
      const keep = data && data.S && !pic ? { template: S.tiles.template, T: S.tiles.T, slots: S.tiles.slots } : null;
      useSample();
      if (keep && keep.slots) Object.assign(S.tiles, keep);
    }
    if (!S.tiles.slots) S.tiles.slots = defaultSlots(tplNow(), 0, 0);
    for (const which of ['inside', 'outside']) {
      const u = localStorage.getItem(STORE + '.' + which);
      if (u) { try { img[which] = U.canvasImageData(U.imageToCanvas(await U.loadImageFromUrl(u))); } catch (_) { img[which] = null; } }
      if (S.proc[which].kind === 'image' && !img[which]) S.proc[which].kind = 'builtin';
    }
    const [w, h] = S.view.mapSize.split('x').map(Number);
    if (data && data.map && data.map.w === w && data.map.h === h && typeof data.map.cells === 'string') {
      painter.setMap(w, h, Uint8Array.from(data.map.cells, (ch) => (ch === '1' ? 1 : 0)));
    } else {
      painter.setMap(w, h);
      painter.random(3);
    }
  }

  initControls();
  restore().then(() => {
    rebuild();
    $('#map-info').textContent = 'Paint to test the set. Hover a tile to see which one it picked.';
  });

  // For tests: read-only access to the current build and state.
  AT.app = { get built() { return built; }, get state() { return S; }, painter, rebuild, exportFiles, setState: (fn) => { fn(S); rebuild(); } };
})();
