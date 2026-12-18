'use strict';
// UI wiring: connects the page's controls to the project, the viewport and the exporters.

(() => {
  const { ACCEPT, loadFiles } = GA.loaders;
  const { prepareModel } = GA.model;
  const { BUILTIN, MAX_COLS, MAX_ROWS, Project } = GA.project;
  const { Viewport } = GA.viewport;
  const { buildSampleTruck } = GA.sample;
  const { adjustHex, cloneGradient, evalGradient, gradientFromColor, normalizeHex } = GA.gradient;
  const { PALETTE_ACCEPT, extractColors, loadPalette } = GA.palette;
  const { atlasPng, exportFbx, exportGlb, saveFile, zip } = GA.exporters;
  const { History } = GA.history;
  const { aoKey, bakeAOMap, unwrapForAO } = GA.ao;
  const {
    decalOutline, decalPieces, decalVariant, joinPieces, loadDecalImage, packDecals,
    restoreDecalImages,
  } = GA.decals;
  const {
    PROJECT_SUFFIX, parseProject, serializeProject, snapshotFromFile, sourceFiles,
  } = GA.persist;

  const $ = (id) => document.getElementById(id);
  const MAX_LIST_ROWS = 400;

  const project = new Project();
  const viewport = new Viewport($('viewport'));
  const atlasFrame = $('atlas-frame');
  atlasFrame.appendChild(project.canvas);
  let source = { kind: 'sample' };

  const history = new History(
    () => project.snapshot(),
    (state) => project.restore(state),
  );

  /**
   * Call right before any change, so it can be undone. A color adjustment that
   * is still open on the sliders is closed first: the change starts from the
   * colors as they now are.
   */
  function checkpoint(key = '') {
    endAdjust();
    history.checkpoint(key);
  }

  // ---- Toast --------------------------------------------------------------

  let toastTimer = 0;
  function toast(message, error = false) {
    const el = $('toast');
    el.textContent = message;
    el.classList.toggle('error', error);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (el.hidden = true), error ? 7000 : 3500);
  }

  // ---- Loading ------------------------------------------------------------

  function openModel(root, animations, name, from, mode) {
    const model = prepareModel(root, animations);
    project.setModel(model, name, mode);
    modelSerial++;
    placing = null;
    moving = false;
    source = from;
    history.clear();
    viewport.setModel(model);
    renderAll();
  }

  function loadSample() {
    openModel(buildSampleTruck(), [], 'Sample truck', { kind: 'sample' }, 'material');
  }

  async function openProject(text) {
    const file = parseProject(text);
    if (!file) return false;
    if (file.source.kind === 'sample') {
      openModel(buildSampleTruck(), [], file.name || 'Sample truck', { kind: 'sample' }, 'material');
    } else {
      const files = sourceFiles(file);
      const loaded = await loadFiles(files);
      openModel(loaded.root, loaded.animations, file.name || loaded.name, { kind: 'files', files: loaded.files });
    }
    const snapshot = snapshotFromFile(file, project.model.faceCount);
    snapshot.decals = snapshot.decals.filter((d) => d.mesh < project.model.meshes.length);
    await restoreDecalImages(snapshot.decalImages);
    project.restore(snapshot);
    renderAll();
    return true;
  }

  async function openFiles(files) {
    if (!files.length) return;
    try {
      const json = files.find((f) => f.name.toLowerCase().endsWith('.json'));
      if (json) {
        if (await openProject(await json.text())) {
          toast(`Opened project ${json.name}`);
          return;
        }
        if (files.length === 1) throw new Error('This .json file is not a Gradient Atlas project.');
      }
      const loaded = await loadFiles(files);
      openModel(loaded.root, loaded.animations, loaded.name, { kind: 'files', files: loaded.files });
      toast(`Opened ${loaded.name}`);
    } catch (err) {
      console.error(err);
      toast(err?.message || 'The file could not be read.', true);
    }
  }

  // ---- Rendering the panels -----------------------------------------------

  const selected = () => project.groups.filter((g) => project.selection.has(g));
  const activeCell = () => project.cell(project.activeCell);
  /** Draw a cell exactly as it is in the atlas, steps and dithering included, into a swatch. */
  function paintSwatch(canvas, cellId, builtin = false) {
    const ctx = canvas.getContext('2d');
    const slot = cellId == null ? -1 : project.slotOf(cellId);
    if (slot < 0) {
      if (!builtin) {
        ctx.fillStyle = '#606060';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        return;
      }
      // An unpainted group: the built-in gradient, drawn here because it has no place in the atlas.
      for (let y = 0; y < canvas.height; y++) {
        const c = evalGradient(BUILTIN.gradient, 1 - (y + 0.5) / canvas.height, project.space);
        ctx.fillStyle = `rgb(${Math.round(c[0] * 255)} ${Math.round(c[1] * 255)} ${Math.round(c[2] * 255)})`;
        ctx.fillRect(0, y, canvas.width, 1);
      }
      return;
    }
    const { cols, cellW, cellH } = project;
    ctx.imageSmoothingEnabled = project.filter === 'linear';
    ctx.drawImage(
      project.canvas,
      (slot % cols) * cellW, Math.floor(slot / cols) * cellH, cellW, cellH,
      0, 0, canvas.width, canvas.height,
    );
  }
  const pushAtlas = () => {
    viewport.setBuiltinBlend(project.space);
    viewport.setAtlas(project.canvas, project.filter);
  };

  function renderAll() {
    endAdjust();
    pushAtlas();
    renderHeader();
    renderGroups();
    renderAtlas();
    renderGradient();
    renderMapping();
    viewport.setSelection(project.selectedFaces());
    syncGuides();
    syncAO();
    syncDecals();
    renderAdjust();
  }

  /** Show the gradient direction of the selected groups on the model. */
  function syncGuides() {
    const guides = [];
    for (const g of selected()) {
      if (guides.length >= 24) break;
      guides.push(...project.fitBounds(g));
    }
    viewport.setGuides(guides.slice(0, 24));
  }

  function renderHeader() {
    const model = project.model;
    $('file-name').textContent = project.fileName;
    $('stats').textContent = model
      ? `${model.faceCount.toLocaleString('en-US')} triangles · ${model.meshes.length} ${model.meshes.length === 1 ? 'object' : 'objects'}`
      : '';
    $('btn-undo').disabled = !history.canUndo;
    $('btn-redo').disabled = !history.canRedo;
  }

  function setPressed(segId, attr, value) {
    for (const b of $(segId).querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(b.dataset[attr] === value));
    }
  }

  function renderGroups() {
    const list = $('group-list');
    list.textContent = '';
    const groups = project.groups;
    $('group-count').textContent = String(groups.length);
    setPressed('mode-seg', 'mode', project.mode);
    $('angle-field').hidden = project.mode !== 'angle';
    $('angle').value = String(project.angle);
    $('angle-out').textContent = `${project.angle}°`;

    const frag = document.createDocumentFragment();
    for (const g of groups.slice(0, MAX_LIST_ROWS)) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'group-row';
      row.dataset.id = String(g.id);
      row.setAttribute('aria-pressed', String(project.selection.has(g)));
      const chip = document.createElement('canvas');
      chip.className = 'chip';
      chip.width = 28;
      chip.height = 60;
      paintSwatch(chip, g.cell, true);
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = g.name;
      const count = document.createElement('span');
      count.className = 'mono';
      count.textContent = g.faces.length.toLocaleString('en-US');
      count.title = `${g.faces.length} triangles`;
      row.append(chip, name, count);
      frag.appendChild(row);
    }
    list.appendChild(frag);
    const more = $('group-more');
    more.hidden = groups.length <= MAX_LIST_ROWS;
    more.textContent = `Showing ${MAX_LIST_ROWS} of ${groups.length} groups. Click the model to select the others, or raise the angle to get fewer groups.`;
    $('btn-merge').disabled = project.selection.size < 2;
  }

  /** Cheap refresh of the list after selection or color changes: no DOM rebuild. */
  function refreshGroupRows() {
    const byId = new Map(project.groups.map((g) => [String(g.id), g]));
    for (const row of $('group-list').querySelectorAll('.group-row')) {
      const g = byId.get(row.dataset.id);
      if (!g) continue;
      row.setAttribute('aria-pressed', String(project.selection.has(g)));
      paintSwatch(row.firstElementChild, g.cell, true);
    }
    $('btn-merge').disabled = project.selection.size < 2;
  }

  function renderAtlas() {
    const { cols, rows, slots } = project;
    const used = project.cells.length;
    $('atlas-meta').textContent =
      `${used} of ${slots.length} cells · ${project.atlasSize} px · ${Math.round(project.cellW)}×${Math.round(project.cellH)} each`;
    $('atlas-cols').value = String(cols);
    $('atlas-rows').value = String(rows);
    $('atlas-size').value = String(project.atlasSize);
    $('atlas-inset').value = String(project.inset);
    $('atlas-space').value = project.space;
    $('atlas-filter').value = project.filter;

    // The picked set only ever names gradients that exist, and includes the one being edited.
    pickedCells = new Set([...pickedCells].filter((id) => project.cell(id)));
    if (project.activeCell != null) pickedCells.add(project.activeCell);

    for (const el of atlasFrame.querySelectorAll('.cell-mark, .slot-empty')) el.remove();
    const place = (el, slot) => {
      el.style.left = `${((slot % cols) / cols) * 100}%`;
      el.style.top = `${(Math.floor(slot / cols) / rows) * 100}%`;
      el.style.width = `${100 / cols}%`;
      el.style.height = `${100 / rows}%`;
      atlasFrame.appendChild(el);
    };
    slots.forEach((cell, slot) => {
      if (cell) return;
      const el = document.createElement('div');
      el.className = 'slot-empty';
      place(el, slot);
    });
    for (const id of pickedCells) {
      if (id === project.activeCell) continue;
      const el = document.createElement('div');
      el.className = 'cell-mark used';
      place(el, project.slotOf(id));
    }
    if (project.activeCell != null) {
      const el = document.createElement('div');
      el.className = 'cell-mark';
      place(el, project.slotOf(project.activeCell));
    }
    const cell = activeCell();
    $('btn-remove-cell').disabled = !cell;
    $('btn-clear-atlas').disabled = !used;
    const unpainted = project.unpaintedGroups().length;
    const note = $('unpainted-note');
    note.hidden = !unpainted;
    note.textContent =
      `${unpainted} ${unpainted === 1 ? 'group is' : 'groups are'} unpainted and ${unpainted === 1 ? 'shows' : 'show'} the built-in black-to-white gradient. ` +
      'Select groups, then click or add a gradient to paint them.';
    renderAdjust();
  }

  function renderGradient() {
    const cell = activeCell();
    // With no gradient to edit, the whole editor is switched off.
    $('gradient-body').toggleAttribute('inert', !cell);
    if (!cell) {
      $('cell-usage').textContent = project.cells.length ? '' : 'The atlas is empty';
      paintSwatch($('gradient-bar'), null);
      return;
    }
    const users = project.groupsUsing(cell.id).length;
    $('cell-usage').textContent = users === 0 ? 'Not used yet' : `Used by ${users} ${users === 1 ? 'group' : 'groups'}`;
    setPressed('kind-seg', 'kind', cell.kind);
    const planar = cell.kind !== 'linear';
    $('l-top').textContent = planar ? 'Center' : 'Top';
    $('l-bottom').textContent = planar ? 'Edge' : 'Bottom';
    const g = cell.gradient;
    $('c-top').value = g.top;
    $('h-top').value = g.top;
    $('c-bottom').value = g.bottom;
    $('h-bottom').value = g.bottom;
    $('mid-on').checked = !!g.mid;
    $('c-mid').disabled = !g.mid;
    $('mid-pos').disabled = !g.mid;
    if (g.mid) $('c-mid').value = g.mid;
    $('mid-pos').value = String(Math.round(g.midPos * 100));
    paintSwatch($('gradient-bar'), cell.id);
    $('cell-steps').value = String(cell.steps);
    setPressed('dither-seg', 'dither', cell.dither);
    $('amount-row').hidden = cell.dither === 'none';
    $('cell-amount').value = String(Math.round(cell.amount * 100));
    $('cell-amount-out').textContent = `${Math.round(cell.amount * 100)}%`;
  }

  const percent = (v) => `${Math.round(v * 100)}%`;

  function renderMapping() {
    const sel = selected();
    const first = sel[0];
    $('no-selection').hidden = !!first;
    $('mapping').hidden = !first;
    $('selection-name').textContent = !first ? '' : sel.length === 1 ? first.name : `${sel.length} groups`;
    if (!first) return;
    // Radial and square gradients are projected flat, so they take a 2D offset and no direction.
    const kind = project.cell(first.cell)?.kind ?? 'linear';
    const planar = kind !== 'linear';
    $('axis-label').textContent = planar ? 'Faces along' : 'Runs along';
    $('flip-wrap').hidden = planar;
    $('offset2-row').hidden = !planar;
    $('l-offset').textContent = planar ? 'Offset U' : 'Offset';
    setPressed('axis-seg', 'axis', first.axis);
    setPressed('range-seg', 'range', first.range);
    $('flip').checked = first.flip;
    $('map-scale').value = String(Math.round(first.scale * 100));
    $('map-scale-out').textContent = percent(first.scale);
    $('map-offset').value = String(Math.round(first.offset * 100));
    $('map-offset-out').textContent = percent(first.offset);
    $('map-offset2').value = String(Math.round(first.offset2 * 100));
    $('map-offset2-out').textContent = percent(first.offset2);
  }

  /** After a color-only change: new atlas pixels, same layout. */
  function afterColorChange() {
    pushAtlas();
    const cell = activeCell();
    paintSwatch($('gradient-bar'), cell?.id ?? null);
    refreshGroupRows();
    renderHeader();
  }

  /** After a change that keeps the group list as it is. */
  function afterEdit() {
    pushAtlas();
    refreshGroupRows();
    renderHeader();
    renderAtlas();
    renderGradient();
    renderMapping();
    syncGuides();
  }

  // ---- Undo and redo ------------------------------------------------------

  function undo() {
    if (!history.undo()) return;
    renderAll();
  }
  function redo() {
    if (!history.redo()) return;
    renderAll();
  }
  $('btn-undo').addEventListener('click', undo);
  $('btn-redo').addEventListener('click', redo);

  // ---- Selection ----------------------------------------------------------

  function select(group, additive) {
    if (!group) {
      if (!additive) project.selection.clear();
    } else if (additive) {
      if (project.selection.has(group)) project.selection.delete(group);
      else project.selection.add(group);
    } else {
      project.selection = new Set([group]);
    }
    afterSelection();
  }

  function afterSelection() {
    endAdjust();
    // Selecting groups picks their gradients in the atlas and brings one into the editor.
    // Unpainted groups have none.
    const cells = new Set(selected().map((g) => g.cell).filter((id) => project.cell(id)));
    if (cells.size) {
      pickedCells = cells;
      if (project.activeCell == null || !cells.has(project.activeCell)) project.activeCell = [...cells][0];
    }
    refreshGroupRows();
    renderAtlas();
    renderGradient();
    renderMapping();
    viewport.setSelection(project.selectedFaces());
    syncGuides();
  }

  viewport.onPick = (hit, additive) => {
    // Placing or moving a decal takes the click.
    if (placing || moving) {
      placeDecalAt(hit);
      return;
    }
    if (hit.decal != null) {
      project.activeDecal = hit.decal;
      syncDecals();
      return;
    }
    const group = hit.face == null ? null : project.groupOfFace(hit.face);
    select(group, additive);
    if (group) {
      $('group-list').querySelector(`[data-id="${group.id}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  };

  $('group-list').addEventListener('click', (e) => {
    const row = e.target.closest('.group-row');
    if (!row) return;
    const group = project.groups.find((g) => String(g.id) === row.dataset.id);
    if (group) select(group, e.shiftKey || e.ctrlKey || e.metaKey);
  });

  $('btn-all').addEventListener('click', () => {
    project.selection = new Set(project.groups);
    afterSelection();
  });

  $('btn-merge').addEventListener('click', () => {
    const count = project.selection.size;
    if (count < 2) return;
    checkpoint();
    const merged = project.mergeSelection();
    if (!merged) return;
    renderAll();
    toast(`Merged ${count} groups into ${merged.name}`);
  });

  // ---- Grouping controls --------------------------------------------------

  $('mode-seg').addEventListener('click', (e) => {
    const mode = e.target.closest('button')?.dataset.mode;
    if (!mode || mode === project.mode || !project.model) return;
    checkpoint();
    project.setMode(mode);
    renderAll();
  });

  $('angle').addEventListener('input', (e) => {
    $('angle-out').textContent = `${e.target.value}°`;
  });
  $('angle').addEventListener('change', (e) => {
    if (!project.model) return;
    checkpoint();
    project.setMode('angle', Number(e.target.value));
    renderAll();
  });

  // ---- Atlas: cells are added, removed and assigned by hand -----------------

  /** Gradients picked in the atlas. The one in the editor is always among them. */
  let pickedCells = new Set();

  function slotAt(e) {
    const rect = atlasFrame.getBoundingClientRect();
    const col = Math.min(project.cols - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * project.cols)));
    const row = Math.min(project.rows - 1, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * project.rows)));
    return row * project.cols + col;
  }

  atlasFrame.addEventListener('click', (e) => {
    const cell = project.slots[slotAt(e)];
    if (!cell) {
      toast('That slot is empty. Use the Add buttons to put a gradient in the atlas.');
      return;
    }
    endAdjust();
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      // Shift-click adds or removes a gradient from the picked set and paints nothing.
      if (pickedCells.has(cell.id) && pickedCells.size > 1) {
        pickedCells.delete(cell.id);
        if (project.activeCell === cell.id) project.activeCell = [...pickedCells][0];
      } else {
        pickedCells.add(cell.id);
        project.activeCell = cell.id;
      }
      afterEdit();
      return;
    }
    pickedCells = new Set([cell.id]);
    const sel = selected();
    if (sel.some((g) => g.cell !== cell.id)) {
      checkpoint();
      project.activeCell = cell.id;
      project.assignCell(sel, cell.id);
    } else {
      project.activeCell = cell.id;
    }
    afterEdit();
  });

  function addCell(kind) {
    if (!project.model) return;
    if (!project.slots.includes(null)) {
      toast('The atlas is full. Add columns or rows first.', true);
      return;
    }
    // A new gradient starts as a copy of the one being edited, in the chosen fill.
    const from = activeCell();
    const base = from?.gradient ?? { top: '#d0d0d0', bottom: '#707070', mid: null, midPos: 0.5 };
    checkpoint();
    const cell = project.addCell(kind, cloneGradient(base), from ?? undefined);
    pickedCells = new Set([cell.id]);
    const sel = selected();
    if (sel.length) project.assignCell(sel, cell.id);
    afterEdit();
    toast(
      sel.length
        ? `Added a ${kind} gradient and painted ${sel.length} ${sel.length === 1 ? 'group' : 'groups'} with it`
        : `Added a ${kind} gradient`,
    );
  }
  $('btn-add-linear').addEventListener('click', () => addCell('linear'));
  $('btn-add-radial').addEventListener('click', () => addCell('radial'));
  $('btn-add-square').addEventListener('click', () => addCell('square'));

  $('btn-remove-cell').addEventListener('click', () => {
    const cell = activeCell();
    if (!cell) return;
    const users = project.groupsUsing(cell.id).length;
    if (users) {
      toast(`${users} ${users === 1 ? 'group uses' : 'groups use'} this gradient. Paint them with another one first.`, true);
      return;
    }
    checkpoint();
    project.removeCell(cell.id);
    afterEdit();
  });

  $('btn-clear-atlas').addEventListener('click', () => {
    const count = project.cells.length;
    if (!project.model || !count) return;
    checkpoint();
    project.clearAtlas();
    pickedCells = new Set();
    afterEdit();
    toast(`Cleared ${count} ${count === 1 ? 'gradient' : 'gradients'}. Every group shows the built-in black-to-white gradient until you paint it.`);
  });

  function setGrid(cols, rows) {
    if (project.cells.length > cols * rows) {
      toast(`${project.cells.length} gradients do not fit in ${cols} × ${rows}. Remove some first.`, true);
      renderAtlas();
      return;
    }
    checkpoint();
    project.setGrid(cols, rows);
    afterEdit();
  }
  $('atlas-cols').addEventListener('change', (e) =>
    setGrid(Math.min(MAX_COLS, Number(e.target.value)), project.rows),
  );
  $('atlas-rows').addEventListener('change', (e) =>
    setGrid(project.cols, Math.min(MAX_ROWS, Number(e.target.value))),
  );
  $('atlas-size').addEventListener('change', (e) => {
    checkpoint();
    project.setAtlasOptions({ atlasSize: Number(e.target.value) });
    afterEdit();
  });
  $('atlas-inset').addEventListener('change', (e) => {
    checkpoint();
    project.setAtlasOptions({ inset: Number(e.target.value) });
    afterEdit();
  });
  $('atlas-space').addEventListener('change', (e) => {
    checkpoint();
    project.setAtlasOptions({ space: e.target.value });
    afterEdit();
  });
  $('atlas-filter').addEventListener('change', (e) => {
    checkpoint();
    project.setAtlasOptions({ filter: e.target.value });
    afterEdit();
  });

  // ---- Gradient editing (the active cell) -----------------------------------

  function patchGradient(key, patch) {
    const cell = activeCell();
    if (!cell) return;
    checkpoint(key ? `${key}:${cell.id}` : '');
    project.setCellGradient(cell.id, patch);
    afterColorChange();
  }

  function bindColor(colorId, hexId, key) {
    const color = $(colorId);
    const hex = hexId ? $(hexId) : null;
    color.addEventListener('input', () => {
      if (hex) hex.value = color.value;
      patchGradient(key, { [key]: color.value });
    });
    hex?.addEventListener('change', () => {
      const value = normalizeHex(hex.value);
      if (!value) {
        hex.value = color.value;
        toast('Enter a hex color such as #3f8fd0.', true);
        return;
      }
      hex.value = color.value = value;
      patchGradient('', { [key]: value });
    });
  }
  bindColor('c-top', 'h-top', 'top');
  bindColor('c-bottom', 'h-bottom', 'bottom');
  bindColor('c-mid', null, 'mid');

  $('mid-on').addEventListener('change', (e) => {
    const on = e.target.checked;
    patchGradient('', { mid: on ? $('c-mid').value : null });
    renderGradient();
  });
  $('mid-pos').addEventListener('input', (e) => {
    patchGradient('midPos', { midPos: Number(e.target.value) / 100 });
  });
  $('btn-swap').addEventListener('click', () => {
    const g = activeCell()?.gradient;
    if (!g) return;
    patchGradient('', { top: g.bottom, bottom: g.top, midPos: 1 - g.midPos });
    renderGradient();
  });
  $('btn-flat').addEventListener('click', () => {
    const g = activeCell()?.gradient;
    if (!g) return;
    patchGradient('', { bottom: g.top, mid: null });
    renderGradient();
  });
  $('kind-seg').addEventListener('click', (e) => {
    const kind = e.target.closest('button')?.dataset.kind;
    const cell = activeCell();
    if (!kind || !cell || cell.kind === kind) return;
    checkpoint();
    project.setCellKind(cell.id, kind);
    afterEdit();
  });

  // Steps and dithering of the active cell.
  function patchEffect(key, patch) {
    const cell = activeCell();
    if (!cell) return;
    checkpoint(key ? `${key}:${cell.id}` : '');
    project.setCellEffect(cell.id, patch);
    afterEdit();
  }
  $('cell-steps').addEventListener('change', (e) => {
    patchEffect('', { steps: Number(e.target.value) });
  });
  $('dither-seg').addEventListener('click', (e) => {
    const dither = e.target.closest('button')?.dataset.dither;
    const cell = activeCell();
    if (!dither || !cell || cell.dither === dither) return;
    // Turning dithering on with a zero amount would show nothing, so start at half strength.
    patchEffect('', dither !== 'none' && cell.amount === 0 ? { dither, amount: 0.5 } : { dither });
  });
  $('cell-amount').addEventListener('input', (e) => {
    patchEffect('amount', { amount: Number(e.target.value) / 100 });
  });

  // ---- Adjust colors: hue, saturation, brightness --------------------------

  let adjustScope = 'selected';
  /**
   * The colors as they were when the sliders first moved, by gradient id. While
   * this is set, the sliders describe one change from these colors, and that
   * change is one step to undo. Any other edit closes it (see checkpoint).
   */
  let adjustBase = null;

  const adjustTargets = () =>
    adjustScope === 'all' ? project.cells : project.cells.filter((c) => pickedCells.has(c.id));

  const adjustValue = (id) => Number($(id).value);

  function renderAdjust() {
    setPressed('adjust-seg', 'scope', adjustScope);
    const n = adjustTargets().length;
    $('adjust-count').textContent = adjustScope === 'all' ? `All ${n} gradients` : `${n} ${n === 1 ? 'gradient' : 'gradients'}`;
    const hue = adjustValue('adj-hue'), sat = adjustValue('adj-sat'), light = adjustValue('adj-light');
    $('adj-hue-out').textContent = `${hue > 0 ? '+' : ''}${hue}°`;
    $('adj-sat-out').textContent = `${sat > 0 ? '+' : ''}${sat}%`;
    $('adj-light-out').textContent = `${light > 0 ? '+' : ''}${light}%`;
    $('btn-adjust-apply').disabled = !adjustBase;
    $('btn-adjust-reset').disabled = !adjustBase;
  }

  /** Close the open adjustment, keeping its colors, and put the sliders back to zero. */
  function endAdjust() {
    const idle = !adjustBase && !adjustValue('adj-hue') && !adjustValue('adj-sat') && !adjustValue('adj-light');
    if (idle) return;
    adjustBase = null;
    for (const id of ['adj-hue', 'adj-sat', 'adj-light']) $(id).value = '0';
    renderAdjust();
  }

  function applyAdjust() {
    if (!project.model) return;
    const hue = adjustValue('adj-hue'), sat = adjustValue('adj-sat') / 100, light = adjustValue('adj-light') / 100;
    if (!adjustBase) {
      const targets = adjustTargets();
      if ((!hue && !sat && !light) || !targets.length) return;
      history.checkpoint();
      adjustBase = new Map(targets.map((c) => [c.id, cloneGradient(c.gradient)]));
    }
    project.setCellGradients(
      [...adjustBase].map(([id, g]) => ({
        id,
        patch: {
          top: adjustHex(g.top, hue, sat, light),
          bottom: adjustHex(g.bottom, hue, sat, light),
          mid: g.mid ? adjustHex(g.mid, hue, sat, light) : null,
        },
      })),
    );
    afterColorChange();
    renderGradient();
    renderAdjust();
  }
  for (const id of ['adj-hue', 'adj-sat', 'adj-light']) $(id).addEventListener('input', applyAdjust);

  $('adjust-seg').addEventListener('click', (e) => {
    const scope = e.target.closest('button')?.dataset.scope;
    if (!scope || scope === adjustScope) return;
    endAdjust();
    adjustScope = scope;
    renderAdjust();
  });
  $('btn-adjust-apply').addEventListener('click', endAdjust);
  $('btn-adjust-reset').addEventListener('click', () => {
    if (!adjustBase) return;
    // The step taken when the sliders first moved is the newest one: undoing it restores the colors.
    adjustBase = null;
    for (const id of ['adj-hue', 'adj-sat', 'adj-light']) $(id).value = '0';
    undo();
  });

  // ---- Palette import ------------------------------------------------------

  /** Imported colors wait here until they are added to the atlas. Not part of the project. */
  let palette
  = null;
  let paletteStyle = 'gradient';

  const paletteColors = () => (palette ? [...new Set([...palette.found, ...palette.picked])] : []);

  function renderPalette() {
    const colors = paletteColors();
    $('palette-name').textContent = palette ? palette.name : '';
    $('palette-note').hidden = !!palette;
    $('btn-palette-clear').hidden = !palette;
    $('palette-image-wrap').hidden = !palette?.image;
    $('palette-actions').hidden = !colors.length;
    setPressed('palette-style-seg', 'style', paletteStyle);

    const tray = $('palette-tray');
    tray.textContent = '';
    for (const color of colors) {
      const swatch = document.createElement('button');
      swatch.type = 'button';
      swatch.className = 'swatch';
      swatch.dataset.color = color;
      swatch.style.setProperty('--color', color);
      swatch.title = color;
      swatch.setAttribute('aria-label', color);
      swatch.setAttribute('aria-pressed', String(palette.chosen.has(color)));
      tray.appendChild(swatch);
    }
    const n = colors.filter((c) => palette.chosen.has(c)).length;
    const add = $('btn-palette-add');
    add.textContent = `Add ${n} to the atlas`;
    add.disabled = !n;
    $('btn-palette-toggle').textContent = n === colors.length ? 'Select none' : 'Select all';
  }

  function drawPaletteImage() {
    const image = palette?.image;
    if (!image) return;
    const canvas = $('palette-image');
    // Internal size: up to 584 px wide (twice the panel) and never taller than 1.2× its width.
    const scale = Math.min(1, 584 / image.naturalWidth, 700 / image.naturalHeight);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d', { willReadFrequently: true }).drawImage(image, 0, 0, canvas.width, canvas.height);
  }

  const paletteInput = $('palette-input');
  paletteInput.accept = PALETTE_ACCEPT;
  $('btn-import-palette').addEventListener('click', () => paletteInput.click());
  paletteInput.addEventListener('change', async () => {
    const file = paletteInput.files?.[0];
    paletteInput.value = '';
    if (!file) return;
    try {
      const loaded = await loadPalette(file, Number($('palette-count').value));
      palette = { name: loaded.name, image: loaded.image, found: loaded.colors, picked: [], chosen: new Set(loaded.colors) };
      drawPaletteImage();
      renderPalette();
      toast(`${loaded.colors.length} ${loaded.colors.length === 1 ? 'color' : 'colors'} from ${loaded.name}`);
    } catch (err) {
      console.error(err);
      toast(err?.message || 'The file could not be read.', true);
    }
  });
  $('btn-palette-clear').addEventListener('click', () => {
    palette = null;
    renderPalette();
  });
  $('palette-count').addEventListener('change', (e) => {
    if (!palette?.image) return;
    const image = palette.image;
    const before = new Set(palette.found);
    palette.found = extractColors(image, image.naturalWidth, image.naturalHeight, Number(e.target.value));
    for (const c of before) palette.chosen.delete(c);
    for (const c of palette.found) palette.chosen.add(c);
    renderPalette();
  });
  $('palette-image').addEventListener('click', (e) => {
    if (!palette?.image) return;
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width)));
    const y = Math.min(canvas.height - 1, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height)));
    // Average a small patch, so one stray pixel does not decide the color.
    const x0 = Math.max(0, x - 1), y0 = Math.max(0, y - 1);
    const patch = canvas.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, Math.min(3, canvas.width - x0), Math.min(3, canvas.height - y0)).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < patch.length; i += 4) {
      if (patch[i + 3] < 128) continue;
      r += patch[i];
      g += patch[i + 1];
      b += patch[i + 2];
      n++;
    }
    if (!n) {
      toast('That spot is transparent. Pick somewhere else.');
      return;
    }
    const hex = '#' + [r, g, b].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('');
    if (!paletteColors().includes(hex)) palette.picked.push(hex);
    palette.chosen.add(hex);
    renderPalette();
  });
  $('palette-tray').addEventListener('click', (e) => {
    const color = e.target.closest('.swatch')?.dataset.color;
    if (!palette || !color) return;
    if (palette.chosen.has(color)) palette.chosen.delete(color);
    else palette.chosen.add(color);
    renderPalette();
  });
  $('btn-palette-toggle').addEventListener('click', () => {
    if (!palette) return;
    const colors = paletteColors();
    palette.chosen = colors.every((c) => palette.chosen.has(c)) ? new Set() : new Set(colors);
    renderPalette();
  });
  $('palette-style-seg').addEventListener('click', (e) => {
    const style = e.target.closest('button')?.dataset.style;
    if (!style) return;
    paletteStyle = style;
    renderPalette();
  });
  $('btn-palette-add').addEventListener('click', () => {
    if (!palette || !project.model) return;
    const colors = paletteColors().filter((c) => palette.chosen.has(c));
    if (!colors.length) return;
    const free = project.slots.filter((slot) => !slot).length;
    if (!free) {
      toast('The atlas is full. Add columns or rows first.', true);
      return;
    }
    checkpoint();
    const added = project.addCells(
      colors.slice(0, free).map((c) =>
        paletteStyle === 'flat' ? { top: c, bottom: c, mid: null, midPos: 0.5 } : gradientFromColor(c),
      ),
    );
    pickedCells = new Set(added.map((c) => c.id));
    // What went in is unticked, so a second press after enlarging the grid adds the rest.
    for (const c of colors.slice(0, added.length)) palette.chosen.delete(c);
    afterEdit();
    renderPalette();
    const what = paletteStyle === 'flat' ? 'flat colors' : 'gradients';
    if (added.length < colors.length) {
      toast(`Added ${added.length} of ${colors.length}: the atlas is full. Add columns or rows, then add the rest.`, true);
    } else {
      toast(`Added ${added.length} ${added.length === 1 ? what.slice(0, -1) : what} to the atlas`);
    }
  });

  // ---- Mapping (the selected groups) ----------------------------------------

  function patchMapping(key, patch) {
    const sel = selected();
    if (!sel.length) return;
    checkpoint(key);
    project.setMapping(sel, patch);
    viewport.invalidate();
    renderHeader();
    renderMapping();
    syncGuides();
  }
  $('axis-seg').addEventListener('click', (e) => {
    const axis = e.target.closest('button')?.dataset.axis;
    if (axis) patchMapping('', { axis });
  });
  $('range-seg').addEventListener('click', (e) => {
    const range = e.target.closest('button')?.dataset.range;
    if (range) patchMapping('', { range });
  });
  $('flip').addEventListener('change', (e) => {
    patchMapping('', { flip: e.target.checked });
  });
  const bindSlider = (id, key) =>
    $(id).addEventListener('input', (e) => {
      patchMapping(key, { [key]: Number(e.target.value) / 100 });
    });
  bindSlider('map-scale', 'scale');
  bindSlider('map-offset', 'offset');
  bindSlider('map-offset2', 'offset2');
  $('btn-reset-map').addEventListener('click', () => patchMapping('', { scale: 1, offset: 0, offset2: 0 }));

  // ---- Decals --------------------------------------------------------------

  /** All decal images live on this canvas: the decal texture of the preview and the exports. */
  const decalCanvas = document.createElement('canvas');
  /** Where each image variant (image × tint × opacity) sits in the decal texture. */
  let decalRects = new Map();
  let decalPacked = '';
  /** An image that was just loaded and waits for a click on the model. */
  let placing = null;
  /** The selected decal waits for a click on the model to move there. */
  let moving = false;

  const modelSize = () => (project.model ? project.model.bounds.max.distanceTo(project.model.bounds.min) || 1 : 1);

  /** World-space geometry of every decal, grouped by the object it lies on. */
  function buildDecals() {
    const model = project.model;
    // Image ids restart with every opened model or project, so the model is part of the key.
    const key = `${modelSerial}|${[...new Set(project.decals.map(decalVariant))].join(',')}`;
    if (key !== decalPacked) {
      decalRects = packDecals(project.decalImages, project.decals, decalCanvas);
      decalPacked = key;
    }
    const items = [];
    const byMesh = new Map();
    for (const decal of project.decals) {
      const image = project.decalImage(decal.image);
      const rect = decalRects.get(decalVariant(decal));
      if (!image || !rect) continue;
      const pieces = decalPieces(model, decal, image, rect, decalCanvas.width);
      const joined = joinPieces(pieces);
      if (!joined) continue;
      items.push({ id: decal.id, geometry: joined });
      // Each piece belongs to the object it lies on, and follows that object in the export.
      for (const [mesh, geometry] of pieces) {
        const list = byMesh.get(mesh) ?? [];
        list.push(geometry);
        byMesh.set(mesh, list);
      }
    }
    return { items, byMesh };
  }

  /** Decals as they should be exported, or null when there are none. */
  function decalExport() {
    if (!project.model || !project.decals.length) return null;
    const { byMesh } = buildDecals();
    return byMesh.size ? { canvas: decalCanvas, byMesh } : null;
  }

  function syncDecals() {
    const model = project.model;
    if (!model) return;
    const { items } = buildDecals();
    viewport.setDecals(items, items.length ? decalCanvas : null);

    const active = project.decal(project.activeDecal);
    const activeImage = active ? project.decalImage(active.image) : null;
    viewport.setDecalFrame(active && activeImage ? decalOutline(model, active, activeImage) : null);

    const list = $('decal-list');
    list.textContent = '';
    for (const decal of project.decals) {
      const image = project.decalImage(decal.image);
      if (!image) continue;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'decal-row';
      row.dataset.id = String(decal.id);
      row.setAttribute('aria-pressed', String(decal.id === project.activeDecal));
      // The thumbnail is cut from the decal texture, so it shows the tint and opacity too.
      const thumb = document.createElement('canvas');
      thumb.width = 80;
      thumb.height = 60;
      const rect = decalRects.get(decalVariant(decal));
      if (rect) {
        const fit = Math.min(thumb.width / rect.w, thumb.height / rect.h);
        const w = rect.w * fit, h = rect.h * fit;
        thumb.getContext('2d').drawImage(decalCanvas, rect.x, rect.y, rect.w, rect.h, (thumb.width - w) / 2, (thumb.height - h) / 2, w, h);
      }
      const name = document.createElement('span');
      name.textContent = decal.name;
      row.append(thumb, name);
      list.appendChild(row);
    }
    const count = project.decals.length;
    $('decal-count').textContent = count ? `${count} · ${decalCanvas.width} px texture` : '';
    $('decal-note').hidden = count > 0;
    $('decal-controls').hidden = !active;
    $('btn-move-decal').disabled = !active;
    $('btn-remove-decal').disabled = !active;
    $('btn-move-decal').setAttribute('aria-pressed', String(moving && !!active));
    $('btn-decal-png').hidden = !count;
    if (active) {
      const share = (active.size / modelSize()) * 100;
      $('decal-size').value = String(share);
      $('decal-size-out').textContent = `${share.toFixed(share < 10 ? 1 : 0)}%`;
      $('decal-rotation').value = String(active.rotation);
      $('decal-rotation-out').textContent = `${Math.round(active.rotation)}°`;
      $('decal-opacity').value = String(Math.round(active.opacity * 100));
      $('decal-opacity-out').textContent = percent(active.opacity);
      $('decal-tint').value = active.tint;
      $('btn-decal-untint').disabled = active.tint === '#ffffff';
      $('decal-spread').checked = active.spread;
    }
    const banner = $('placing');
    banner.hidden = !placing && !(moving && active);
    banner.textContent = placing
      ? `Click the model to place “${placing.name}”. Esc cancels.`
      : 'Click the model where the decal should go. Esc cancels.';
  }

  function stopPlacing() {
    placing = null;
    moving = false;
    syncDecals();
  }

  // type SurfaceHit = { face: number | null; point: import('three').Vector3 | null };

  /** The object and the outward direction of the surface at a hit, or null where there is none. */
  function surfaceAt(hit) {
    const model = project.model;
    if (!model || hit.face == null || !hit.point) return null;
    // The direction is the face's own normal, taken from the model's world-space corners.
    const p = model.positions;
    const o = hit.face * 9;
    const e1 = [p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]];
    const e2 = [p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]];
    const normal = hit.point.clone().set(
      e1[1] * e2[2] - e1[2] * e2[1],
      e1[2] * e2[0] - e1[0] * e2[2],
      e1[0] * e2[1] - e1[1] * e2[0],
    );
    if (normal.lengthSq() < 1e-20) return null;
    return { mesh: model.faceMesh[hit.face], point: hit.point, normal: normal.normalize() };
  }

  function moveDecal(decal, at) {
    decal.mesh = at.mesh;
    decal.position = [at.point.x, at.point.y, at.point.z];
    decal.normal = [at.normal.x, at.normal.y, at.normal.z];
  }

  function placeDecalAt(hit) {
    if (!project.model) return;
    const at = surfaceAt(hit);
    if (!at) {
      toast('Click on the model itself to place the decal.');
      return;
    }
    checkpoint();
    if (placing) {
      project.addDecal(placing, at.mesh, at.point, at.normal, modelSize() * 0.18);
    } else {
      const decal = project.decal(project.activeDecal);
      if (decal) moveDecal(decal, at);
    }
    placing = null;
    moving = false;
    syncDecals();
    renderHeader();
  }

  // Dragging the selected decal slides it over the surface. Other decals, and
  // drags that start off the decal, leave the gesture to the camera.
  let dragStarted = false;
  viewport.onDecalGrab = (id) => {
    if (placing || moving || id !== project.activeDecal) return null;
    dragStarted = false;
    return project.decal(id)?.position ?? null;
  };
  viewport.onDecalDrag = (hit) => {
    const decal = project.decal(project.activeDecal);
    const at = surfaceAt(hit);
    // Off the model the decal waits where it last was.
    if (!decal || !at) return;
    if (!dragStarted) {
      checkpoint();
      dragStarted = true;
    }
    moveDecal(decal, at);
    syncDecals();
  };
  viewport.onDecalDrop = () => renderHeader();

  const decalInput = $('decal-input');
  $('btn-add-decal').addEventListener('click', () => decalInput.click());
  decalInput.addEventListener('change', async () => {
    const file = decalInput.files?.[0];
    decalInput.value = '';
    if (!file || !project.model) return;
    try {
      const loaded = await loadDecalImage(file, project.newImageId());
      // The same picture loaded again is the same image: its decals can then share texture space.
      placing = project.decalImages.find((i) => i.url === loaded.url) ?? loaded;
      moving = false;
      syncDecals();
    } catch (err) {
      console.error(err);
      toast(err?.message || 'The image could not be read.', true);
    }
  });
  $('decal-list').addEventListener('click', (e) => {
    const row = e.target.closest('.decal-row');
    if (!row) return;
    project.activeDecal = Number(row.dataset.id);
    moving = false;
    syncDecals();
  });
  $('btn-move-decal').addEventListener('click', () => {
    if (!project.decal(project.activeDecal)) return;
    moving = !moving;
    placing = null;
    syncDecals();
  });
  $('btn-remove-decal').addEventListener('click', () => {
    const decal = project.decal(project.activeDecal);
    if (!decal) return;
    checkpoint();
    project.removeDecal(decal.id);
    moving = false;
    syncDecals();
    renderHeader();
  });
  function patchDecal(key, patch) {
    const decal = project.decal(project.activeDecal);
    if (!decal) return;
    checkpoint(key ? `${key}:${decal.id}` : '');
    Object.assign(decal, patch);
    syncDecals();
    renderHeader();
  }
  $('decal-size').addEventListener('input', (e) =>
    patchDecal('decal-size', { size: (Number(e.target.value) / 100) * modelSize() }),
  );
  $('decal-rotation').addEventListener('input', (e) =>
    patchDecal('decal-rotation', { rotation: Number(e.target.value) }),
  );
  $('decal-opacity').addEventListener('input', (e) =>
    patchDecal('decal-opacity', { opacity: Number(e.target.value) / 100 }),
  );
  $('decal-tint').addEventListener('input', (e) =>
    patchDecal('decal-tint', { tint: e.target.value }),
  );
  $('btn-decal-untint').addEventListener('click', () => patchDecal('', { tint: '#ffffff' }));
  $('decal-spread').addEventListener('change', (e) =>
    patchDecal('', { spread: e.target.checked }),
  );

  // ---- Ambient occlusion --------------------------------------------------

  let modelSerial = 0;
  /** The baked map lives on this canvas; the preview, the exports and the panel all read it. */
  const aoCanvas = document.createElement('canvas');
  $('ao-frame').appendChild(aoCanvas);
  /** The last finished bake. Strength is a material setting, so it is not part of the key. */
  let aoBaked = null;
  let aoRunning = '';
  let aoJob = 0;
  let aoBakes = 0;
  let aoPending = Promise.resolve();

  const aoReady = () => !!aoBaked && project.ao.enabled && aoBaked.key === `${modelSerial}|${aoKey(project.ao)}`;

  /** Bring the AO map in line with the settings, baking when they changed. */
  function syncAO() {
    const model = project.model;
    if (!model) return;
    const s = project.ao;
    $('ao-on').checked = s.enabled;
    $('ao-controls').hidden = !s.enabled;
    $('ao-strength').value = String(Math.round(s.strength * 100));
    $('ao-strength-out').textContent = percent(s.strength);
    $('ao-distance').value = String(Math.round(s.distance * 100));
    $('ao-distance-out').textContent = percent(s.distance);
    $('ao-size').value = String(s.size);
    $('ao-samples').value = String(s.samples);
    $('ao-ground').checked = s.ground;
    $('ao-per-object').checked = s.perObject;

    const status = $('ao-status');
    const show = (on) => {
      project.setAOUVs(on ? aoBaked.unwrap.uv : null, on ? aoBaked.unwrap.size : 1);
      viewport.setAOMap(on ? aoCanvas : null, s.strength);
      $('btn-ao-png').hidden = !on;
    };
    if (!s.enabled) {
      aoJob++;
      aoRunning = '';
      show(false);
      status.textContent = 'Off';
      return;
    }
    const key = `${modelSerial}|${aoKey(s)}`;
    if (aoBaked?.key === key) {
      aoJob++;
      aoRunning = '';
      show(true);
      status.textContent = `Baked · ${aoBaked.unwrap.charts} charts`;
      return;
    }
    if (aoRunning === key) return;
    const job = ++aoJob;
    aoRunning = key;
    // Until the new map is ready the model shows no AO: the old map may not fit the new UVs.
    show(false);
    status.textContent = 'Baking 0%';
    const settings = { ...s };
    aoPending = (async () => {
      try {
        const unwrap = unwrapForAO(model, settings.size);
        const map = await bakeAOMap(
          model,
          settings,
          unwrap,
          (p) => {
            if (job === aoJob) status.textContent = `Baking ${p}%`;
          },
          () => job !== aoJob,
        );
        if (!map || job !== aoJob) return;
        aoBakes++;
        aoCanvas.width = aoCanvas.height = unwrap.size;
        const ctx = aoCanvas.getContext('2d', { willReadFrequently: true });
        const image = ctx.createImageData(unwrap.size, unwrap.size);
        for (let i = 0; i < map.length; i++) {
          image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = map[i];
          image.data[i * 4 + 3] = 255;
        }
        ctx.putImageData(image, 0, 0);
        aoBaked = { key, unwrap };
        aoRunning = '';
        show(true);
        status.textContent = `Baked · ${unwrap.charts} charts`;
      } catch (err) {
        console.error(err);
        if (job === aoJob) {
          aoRunning = '';
          status.textContent = 'Failed';
          toast(err?.message || 'The AO bake failed.', true);
        }
      }
    })();
  }

  function patchAO(key, patch) {
    if (!project.model) return;
    checkpoint(key);
    Object.assign(project.ao, patch);
    syncAO();
    renderHeader();
  }
  $('ao-on').addEventListener('change', (e) => patchAO('', { enabled: e.target.checked }));
  $('ao-strength').addEventListener('input', (e) =>
    patchAO('ao-strength', { strength: Number(e.target.value) / 100 }),
  );
  // Reach needs a new bake, so it applies when the slider is released.
  $('ao-distance').addEventListener('input', (e) => {
    $('ao-distance-out').textContent = `${e.target.value}%`;
  });
  $('ao-distance').addEventListener('change', (e) =>
    patchAO('', { distance: Number(e.target.value) / 100 }),
  );
  $('ao-samples').addEventListener('change', (e) =>
    patchAO('', { samples: Number(e.target.value) }),
  );
  $('ao-size').addEventListener('change', (e) =>
    patchAO('', { size: Number(e.target.value) }),
  );
  $('ao-ground').addEventListener('change', (e) => patchAO('', { ground: e.target.checked }));
  $('ao-per-object').addEventListener('change', (e) =>
    patchAO('', { perObject: e.target.checked }),
  );

  // ---- Save and export ----------------------------------------------------

  const baseName = () =>
    project.fileName
      .replace(/\.gradient-atlas\.json$/i, '')
      .replace(/\.[^.]+$/, '')
      .replace(/[^\w.-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'model';

  async function runSave(button, label, make) {
    if (!project.model) return;
    const original = button.textContent;
    button.disabled = true;
    button.textContent = 'Working…';
    try {
      // An export must carry the finished bake, not a half-painted one.
      if (project.ao.enabled) await aoPending;
      const [filename, data] = await make();
      saveFile(filename, data);
      toast(`${label} saved as ${filename}`);
    } catch (err) {
      console.error(err);
      toast(err?.message || `${label} could not be saved.`, true);
    } finally {
      button.disabled = false;
      button.textContent = original;
    }
  }

  $('btn-save').addEventListener('click', (e) =>
    runSave(e.currentTarget, 'Project', async () => [
      `${baseName()}${PROJECT_SUFFIX}`,
      new TextEncoder().encode(await serializeProject(project, source)),
    ]),
  );
  $('btn-glb').addEventListener('click', (e) =>
    runSave(e.currentTarget, 'GLB', async () => {
      const base = `${baseName()}_gradient`;
      const ao = aoReady() ? { canvas: aoCanvas, strength: project.ao.strength } : null;
      const decals = decalExport();
      // While groups are unpainted, the exported atlas carries the built-in gradient in a free slot.
      const atlas = project.exportCanvas();
      const glb = await exportGlb(project.model, atlas, project.filter, ao, decals);
      return [`${base}.glb`, glb];
    }),
  );
  $('btn-fbx').addEventListener('click', (e) =>
    runSave(e.currentTarget, 'FBX', async () => {
      const base = `${baseName()}_gradient`;
      const texture = `${base}_atlas.png`;
      const decals = decalExport();
      const decalTexture = `${base}_decals.png`;
      const fbx = new TextEncoder().encode(
        exportFbx(project.model, texture, decals ? { ...decals, textureFile: decalTexture } : null),
      );
      const files = { [`${base}.fbx`]: fbx, [texture]: await atlasPng(project.exportCanvas()) };
      if (decals) files[decalTexture] = await atlasPng(decalCanvas);
      if (aoReady()) files[`${base}_ao.png`] = await atlasPng(aoCanvas);
      return [`${base}_fbx.zip`, zip(files)];
    }),
  );
  $('btn-png').addEventListener('click', (e) =>
    runSave(e.currentTarget, 'Atlas', async () => [
      `${baseName()}_gradient_atlas.png`,
      await atlasPng(project.exportCanvas()),
    ]),
  );

  $('btn-ao-png').addEventListener('click', (e) =>
    runSave(e.currentTarget, 'AO map', async () => {
      if (!aoReady()) throw new Error('The AO map is not baked yet.');
      return [`${baseName()}_gradient_ao.png`, await atlasPng(aoCanvas)];
    }),
  );

  $('btn-decal-png').addEventListener('click', (e) =>
    runSave(e.currentTarget, 'Decal texture', async () => {
      if (!decalExport()) throw new Error('There are no decals to save.');
      return [`${baseName()}_gradient_decals.png`, await atlasPng(decalCanvas)];
    }),
  );

  $('export-note').textContent = 'GLB embeds the atlas and, when baked, the AO map. FBX is saved as a .zip with its textures.';

  // ---- Stage controls, files, keys ---------------------------------------

  $('shade-seg').addEventListener('click', (e) => {
    const value = e.target.closest('button')?.dataset.lit;
    if (value === undefined) return;
    setPressed('shade-seg', 'lit', value);
    viewport.setLit(value === '1');
  });
  $('btn-frame').addEventListener('click', () => viewport.frame());
  $('btn-axes').addEventListener('click', (e) => {
    const button = e.currentTarget;
    const on = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(on));
    viewport.setAxesVisible(on);
  });
  $('btn-sample').addEventListener('click', loadSample);

  const fileInput = $('file-input');
  fileInput.accept = ACCEPT;
  $('btn-open').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    openFiles([...(fileInput.files ?? [])]);
    fileInput.value = '';
  });

  let dragDepth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');
  window.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    dragDepth++;
    $('drop').hidden = false;
  });
  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) $('drop').hidden = true;
  });
  window.addEventListener('dragover', (e) => {
    if (hasFiles(e)) e.preventDefault();
  });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    $('drop').hidden = true;
    openFiles([...(e.dataTransfer?.files ?? [])]);
  });

  window.addEventListener('keydown', (e) => {
    const target = e.target;
    const typing = !!target.closest('input[type="text"], textarea');
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey && !typing) {
      const key = e.key.toLowerCase();
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (key === 'y') {
        e.preventDefault();
        redo();
      } else if (key === 's') {
        e.preventDefault();
        $('btn-save').click();
      }
      return;
    }
    if (mod || e.altKey) return;
    if (target.closest('input, select, textarea')) {
      // Escape leaves the field; a second press clears the selection.
      if (e.key === 'Escape') target.blur();
      return;
    }
    if (e.key === 'f' || e.key === 'F') viewport.frame();
    else if (e.key === 'Escape') {
      // Esc backs out one step: placing first, then the decal selection, then the groups.
      if (placing || moving) stopPlacing();
      else if (project.activeDecal != null) {
        project.activeDecal = null;
        syncDecals();
      } else select(null, false);
    }
  });

  loadSample();

  // Handle for tests and for poking at the state from the console.
  window.gradientAtlas = {
    project, viewport, history, exportGlb, exportFbx, atlasPng, openFiles, loadFiles,
    ao: { get pending() { return aoPending; }, get bakes() { return aoBakes; }, get baked() { return aoBaked; }, canvas: aoCanvas },
    decals: {
      canvas: decalCanvas, get rects() { return decalRects; }, rectOf: (d) => decalRects.get(decalVariant(d)),
      export: decalExport, get placing() { return placing; },
    },
    get pickedCells() { return [...pickedCells]; },
    get palette() { return palette; },
  };
})();
