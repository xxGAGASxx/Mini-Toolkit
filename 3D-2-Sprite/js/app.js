'use strict';
// Start-up, settings, model loading, UI wiring and the main loop.
const App = (() => {
  const DEFAULTS = {
    front: 0, recenter: false,
    fps: 12, inPlace: true,
    pitch: 30, projection: 'ortho', distance: 3,
    dirCount: 8, dirStart: 270, dirOrder: 'cw', oneSide: false, side: 'right',
    cellW: 128, cellH: 128, autoFit: true, fitAlign: 'bottom', margin: 2, scale: 50, pivotX: 64, pivotY: 124,
    shading: 'lit', toonSteps: 3, silColor: '#1b1e24',
    lightAz: -40, lightEl: 50, lightInt: 3, ambient: 1.2, rim: 0, exposure: 1,
    shadow: 'off', shadowOpacity: 0.35, normalPass: false, normalFlipY: false,
    mode: 'smooth', ss: 4, bleed: true,
    pixelSampling: 'avg', alphaCut: 50,
    outline: 'none', outlineColor: '#14121c', outlineCorners: false, outlineShade: false,
    palMode: 'off', colors: 16, filePalette: null, dither: 'none', ditherAmt: 50,
    layout: 'clip', maxSheet: 4096, spacing: 0, sheetMargin: 0, pot: false, baseName: 'sprite',
    view: 'camera', zoom: 2, bg: 'checker', ring: false,
    gifScale: 2, gifBg: 'transparent', gifColor: '#2a2e35'
  };
  const STORE = '3d2sprite.settings.v1';

  // Settings that change the measured extent of the model.
  const MEASURE = new Set(['front', 'recenter', 'inPlace', 'fps', 'pitch', 'projection', 'distance', 'dirCount', 'dirStart', 'dirOrder', 'oneSide', 'side', 'shadow']);
  const SHADOW_MEASURE = new Set(['lightAz', 'lightEl']);
  // Settings that only change how the extent is fitted into the frame.
  const REFIT = new Set(['cellW', 'cellH', 'autoFit', 'fitAlign', 'margin', 'mode', 'outline', 'scale', 'pivotX', 'pivotY']);
  const DIRS = new Set(['dirCount', 'dirStart', 'dirOrder', 'oneSide', 'side']);
  const LOOK = new Set(['shading', 'toonSteps', 'silColor', 'lightAz', 'lightEl', 'lightInt', 'ambient', 'rim', 'exposure', 'shadow', 'shadowOpacity']);
  // Settings that leave the rendered frames as they are.
  const NOT_FRAMES = new Set(['view', 'zoom', 'bg', 'ring', 'layout', 'maxSheet', 'spacing', 'sheetMargin', 'pot', 'baseName', 'gifScale', 'gifBg', 'gifColor']);
  const PRESETS = { side: 0, threeq: 45, iso2: 30, iso: 35.264, top: 90 };
  const GENERIC = /^(mixamo\.com|take\s*0*\d*|animation|anim|clip|default|scene|layer\d*|unreal take|armature)?$/i;

  let cfg;

  // ---- settings ----
  function loadCfg() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { saved = {}; }
    const c = {};
    for (const k in DEFAULTS) {
      const d = DEFAULTS[k], v = saved[k];
      if (k === 'filePalette') c[k] = Array.isArray(v) ? v.filter(x => Array.isArray(x) && x.length === 3).slice(0, 256) : null;
      else c[k] = typeof v === typeof d && (typeof v !== 'number' || isFinite(v)) ? v : d;
    }
    return c;
  }
  const save = U.debounce(() => { try { localStorage.setItem(STORE, JSON.stringify(cfg)); } catch (e) { /* storage full or blocked */ } }, 300);

  function setKey(k, v) {
    if (k === 'palMode' && v === 'file' && !(cfg.filePalette && cfg.filePalette.length)) { U.$('#pal-input').click(); return; }
    if (cfg[k] === v) return;
    cfg[k] = v;
    const keys = [k];
    if (k === 'scale' || k === 'pivotX' || k === 'pivotY') { cfg.autoFit = false; keys.push('autoFit'); }
    changed(keys);
  }

  function changed(keys) {
    save();
    if (keys.some(k => DIRS.has(k))) { ST.dirs = Cam.directions(cfg); Preview.buildCompass(); }
    if (keys.some(k => LOOK.has(k))) Stage.applyLook(cfg);
    if (keys.includes('front') || keys.includes('recenter')) placeModel();
    if (keys.includes('inPlace')) rebuildClips();
    if (keys.includes('view')) Stage.setViewMode(cfg.view);
    if (keys.some(k => MEASURE.has(k) || (SHADOW_MEASURE.has(k) && cfg.shadow !== 'off'))) scheduleMeasure();
    else if (keys.some(k => REFIT.has(k))) refit();
    if (!keys.every(k => NOT_FRAMES.has(k))) framesChanged();
    syncUI();
    updateSummary();
    Stage.markDirty();
    Preview.invalidate();
  }

  function framesChanged() {
    ST.version++;
    schedulePalette();
  }

  // ---- framing ----
  let measureToken = 0;
  const measureSoon = U.debounce(runMeasure, 120);
  function scheduleMeasure() { ST.fitPending = true; measureSoon(); }

  async function runMeasure() {
    if (!ST.model) { ST.fitPending = false; return; }
    const token = ++measureToken;
    fitInfo('Measuring the model over every frame…');
    const b = await Cam.measure(cfg, ST.model.info, Exporter.clips().map(c => c.entry), () => token !== measureToken,
      p => fitInfo(`Measuring the model… ${Math.round(p * 100)}%`));
    if (!b || token !== measureToken) return;
    ST.bounds = b;
    const reach = Math.max(ST.model.bindReach, b.reach);
    if (Math.abs(reach - ST.model.info.reach) > 1e-6 * reach) {
      ST.model.info.reach = reach;
      Stage.setInfo(ST.model.info);
    }
    ST.fitPending = false;
    refit();
    ST.version++;
    schedulePalette();
    Preview.invalidate();
    Stage.markDirty();
    updateSummary();
  }

  function refit() {
    if (ST.bounds && cfg.autoFit) {
      const f = Cam.fitFrom(ST.bounds, cfg);
      cfg.scale = f.scale;
      cfg.pivotX = f.px;
      cfg.pivotY = f.py;
      save();
    }
    ST.fit = { scale: cfg.scale, px: cfg.pivotX, py: cfg.pivotY };
    syncUI();
    showFitInfo();
  }

  function fitInfo(text, warn) {
    const el = U.$('#fit-info');
    el.textContent = text;
    el.classList.toggle('warn', !!warn);
  }

  function showFitInfo() {
    if (!ST.bounds || !ST.fit) return;
    const c = Cam.crop(ST.bounds, ST.fit, cfg);
    const sides = ['top', 'bottom', 'left', 'right'].filter(s => c[s] > 0.5);
    const size = `Sprite reaches about ${Math.round(c.w)} × ${Math.round(c.h)} px over all frames.`;
    if (sides.length) fitInfo(`${size} It is cut off at the ${sides.join(', ')}: lower the scale or turn on fitting.`, true);
    else fitInfo(size + (ST.clips.some(e => e.include && e.travel > 0) && cfg.inPlace ? ' Walking clips are kept in place.' : ''));
  }

  const whenIdle = test => new Promise(res => { const chk = () => (test() ? res() : setTimeout(chk, 40)); chk(); });
  const ready = () => whenIdle(() => !ST.fitPending && !ST.palettePending);

  // ---- color limit ----
  let palToken = 0;
  const paletteSoon = U.debounce(runPalette, 350);
  function schedulePalette() {
    if (cfg.mode !== 'pixel' || cfg.palMode === 'off') {
      palToken++;
      ST.palette = null;
      ST.palettePending = false;
    } else if (cfg.palMode === 'file') {
      palToken++;
      ST.palette = cfg.filePalette && cfg.filePalette.length ? cfg.filePalette : null;
      ST.palettePending = false;
    } else {
      ST.palettePending = true;
      paletteSoon();
    }
    renderSwatches();
  }

  const pick = (arr, n) => (arr.length <= n ? arr.slice() : Array.from({ length: n }, (_, i) => arr[Math.floor(i * arr.length / n)]));

  // The automatic palette comes from a sample of frames: up to 4 per clip in up to 4 directions.
  async function runPalette() {
    const token = ++palToken;
    await whenIdle(() => !ST.fitPending);
    if (token !== palToken) return;
    if (!ST.model || !ST.fit) { ST.palettePending = false; return; }
    const h = Pix.newHist();
    const dirs = pick(ST.dirs.filter(d => d.render), 4);
    for (const c of Exporter.clips().slice(0, 8)) {
      for (const t of pick(c.times, 4)) for (const d of dirs) Pix.histAdd(h, Sprite.render(c.entry, t, d, { raw: true }).color);
      await U.tick();
      if (token !== palToken) return;
    }
    ST.palette = Pix.medianCut(h, cfg.colors);
    ST.palettePending = false;
    ST.version++;
    Preview.invalidate();
    renderSwatches();
  }

  function renderSwatches() {
    const box = U.$('#swatches');
    const pal = cfg.mode === 'pixel' && cfg.palMode !== 'off' ? (cfg.palMode === 'file' ? cfg.filePalette : ST.palette) : null;
    box.textContent = '';
    if (!pal || !pal.length) {
      U.$('#pal-count').textContent = cfg.palMode === 'auto' && ST.palettePending ? 'Picking colors…' : '';
      return;
    }
    for (const c of pal) {
      const s = document.createElement('span');
      s.style.background = U.rgbToHex(c[0], c[1], c[2]);
      s.title = U.rgbToHex(c[0], c[1], c[2]);
      box.appendChild(s);
    }
    U.$('#pal-count').textContent = pal.length + ' colors' + (cfg.palMode === 'auto' ? ', picked from the renders' : '');
  }

  async function loadPaletteFile(file) {
    try {
      let pal;
      if (/\.(png|gif|bmp|jpe?g|webp)$/i.test(file.name)) {
        const bmp = await createImageBitmap(file);
        const c = document.createElement('canvas');
        c.width = bmp.width;
        c.height = bmp.height;
        const g = c.getContext('2d');
        g.drawImage(bmp, 0, 0);
        pal = Pix.paletteFromImage(g.getImageData(0, 0, c.width, c.height).data);
      } else {
        pal = Pix.parsePalette(await file.text());
      }
      if (pal.length < 2) throw new Error('fewer than 2 colors found');
      cfg.filePalette = pal;
      cfg.palMode = 'file';
      changed(['filePalette', 'palMode']);
      U.status(`Loaded ${pal.length} colors from ${file.name}.`, '', 5000);
    } catch (e) {
      U.status(`Could not read a palette from ${file.name}: ${e.message}`, 'error', 8000);
    }
  }

  // ---- model ----
  function disposeRoot(root) {
    root.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      [].concat(o.material || []).forEach(m => m && m.dispose && m.dispose());
    });
  }

  function clipName(clip, origin, count, i) {
    const n = (clip.name || '').replace(/^.*\|/, '').trim();
    if (GENERIC.test(n) || /mixamo\.com/i.test(n)) return count > 1 ? `${origin}_${i + 1}` : origin;
    return n;
  }

  function addEntry(clip, origin, count, i) {
    if (!clip || !clip.tracks.length) return null;
    const used = new Set(ST.clips.map(c => c.name.toLowerCase()));
    const name = U.uniqueName(clipName(clip, origin || 'clip', count, i) || 'clip', used);
    const e = Anim.makeEntry(clip, name, origin);
    e.matched = Anim.matchCount(clip, ST.model.root);
    e.tracks = clip.tracks.length;
    ST.clips.push(e);
    return e;
  }

  // Puts the model inside the turntable (front axis, optional re-centering) and measures its size.
  function placeModel() {
    if (!ST.model) return;
    const S = ST.model.sampler;
    Stage.setPlacement(0, new THREE.Vector3());
    Anim.restPose();
    const box0 = Cam.poseBox(S);
    const rot = cfg.front * U.DEG;
    const off = new THREE.Vector3();
    if (cfg.recenter && !box0.isEmpty()) {
      off.set((box0.min.x + box0.max.x) / 2, box0.min.y, (box0.min.z + box0.max.z) / 2)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).negate();
    }
    Stage.setPlacement(rot, off);
    const box = Cam.poseBox(S);
    let size = 1, centerY = 0.5, reach = 1, height = 1;
    if (!box.isEmpty()) {
      height = box.max.y - box.min.y;
      size = Math.max(box.max.y - Math.min(box.min.y, 0), box.max.x - box.min.x, box.max.z - box.min.z, 1e-4);
      centerY = (Math.max(box.max.y, 0) + Math.min(box.min.y, 0)) / 2;
      reach = 0;
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) reach = Math.max(reach, Math.hypot(x, y, z));
    }
    ST.model.bindReach = reach;
    ST.model.info = { size, centerY, reach: Math.max(reach, size * 0.5), height };
    Stage.setInfo(ST.model.info);
    renderModelInfo();
  }

  function rebuildClips() {
    for (const e of ST.clips) Anim.buildClip(e, cfg.inPlace);
    renderClipMeta();
  }

  function setModel(root, animations, meta) {
    Stage.setModel(root);
    Anim.attach(root);
    ST.model = {
      root, name: meta.name, sample: !!meta.sample, stats: meta.stats || Loader.stats(root),
      missing: meta.missing || [], errors: meta.errors || [], sampler: Cam.buildSampler(root),
      info: { size: 1, centerY: 0.5, reach: 1, height: 1 }, bindReach: 1
    };
    ST.clips = [];
    ST.bounds = null;
    animations.forEach((clip, i) => addEntry(clip, meta.origin, animations.length, i));
    placeModel();
    rebuildClips();
    Stage.frameView(cfg.pitch);
    Preview.reset();
    Preview.setClipList();
    renderClips();
    U.$('#anim-btn').disabled = ST.model.sample;
    scheduleMeasure();
    framesChanged();
    updateSummary();
    syncUI();
  }

  function loadSample() {
    const s = Sample.build();
    setModel(s.root, s.animations, { name: 'Robot sample', sample: true, origin: 'robot' });
    U.status('Robot sample loaded. Open or drop your own FBX, glTF or GLB.', '', 5000);
  }

  async function openFiles(files, mode) {
    files = Array.from(files || []);
    const models = files.filter(f => Loader.MODEL.test(f.name));
    if (!models.length) { U.status('No FBX, glTF or GLB file there. Drop the model together with its textures.', 'error', 7000); return; }
    U.status(`Reading ${models.map(f => f.name).join(', ')}…`);
    let res;
    try {
      res = await Loader.load(files);
    } catch (e) {
      U.status('Could not read the files: ' + (e.message || e), 'error', 9000);
      return;
    }
    if (!res.parsed.length) {
      res.revoke();
      U.status('Could not read ' + res.errors.map(e => `${e.file.name} (${e.error})`).join('; '), 'error', 12000);
      return;
    }
    if (mode === 'add' && ST.model && !ST.model.sample) {
      addClips(res.parsed);
      res.parsed.forEach(p => disposeRoot(p.root));
      res.revoke();
      return;
    }
    const sorted = res.parsed.slice().sort((a, b) => b.stats.verts - a.stats.verts);
    const main = sorted[0];
    if (!main.stats.meshes) {
      res.revoke();
      U.status('None of those files has a mesh. Open the character first, then add animation files to it.', 'error', 9000);
      return;
    }
    Loader.keep(res.revoke);
    setModel(main.root, main.animations, { name: main.file.name, stats: main.stats, missing: res.missing, errors: res.errors, origin: U.stem(main.file.name) });
    if (sorted.length > 1) {
      addClips(sorted.slice(1));
      sorted.slice(1).forEach(p => disposeRoot(p.root));
    } else {
      const n = ST.clips.length;
      U.status(`Loaded ${main.file.name}: ${n ? n + ' clip' + (n > 1 ? 's' : '') : 'no animation'}.` + (res.missing.length ? ` ${res.missing.length} texture${res.missing.length > 1 ? 's' : ''} missing.` : ''), res.missing.length ? 'warn' : '', 8000);
    }
  }

  function addClips(list) {
    let added = 0;
    const skipped = [];
    for (const p of list) {
      if (!p.animations.length) { skipped.push(p.file.name + ' (no animation)'); continue; }
      p.animations.forEach((clip, i) => {
        if (!Anim.matchCount(clip, ST.model.root)) { skipped.push(p.file.name + ' (no matching bones)'); return; }
        const e = addEntry(clip, U.stem(p.file.name), p.animations.length, i);
        if (e) { Anim.buildClip(e, cfg.inPlace); added++; }
      });
    }
    renderClips();
    Preview.setClipList();
    scheduleMeasure();
    framesChanged();
    updateSummary();
    const msg = (added ? `Added ${added} clip${added > 1 ? 's' : ''}.` : 'No clip added.') + (skipped.length ? ' Skipped: ' + skipped.join(', ') + '.' : '');
    U.status(msg, added ? (skipped.length ? 'warn' : '') : 'error', 9000);
  }

  // ---- model and clip panels ----
  function renderModelInfo() {
    const m = ST.model;
    if (!m) return;
    U.$('#model-name').textContent = m.name;
    const s = m.stats;
    const parts = [`${s.meshes} mesh${s.meshes === 1 ? '' : 'es'}`, `${s.verts.toLocaleString()} vertices`];
    if (s.bones) parts.push(`${s.bones} bones`);
    if (s.morphs) parts.push(`${s.morphs} shape keys`);
    parts.push(`${U.fmtNum(m.info.height, 3)} units tall`);
    U.$('#model-stats').textContent = parts.join(' · ');
    const warn = U.$('#model-warn');
    const items = [];
    if (m.missing.length) items.push(`Missing textures (drawn white): ${m.missing.slice(0, 8).join(', ')}${m.missing.length > 8 ? '…' : ''}. Drop them together with the model.`);
    for (const e of m.errors) items.push(`${e.file.name}: ${e.error}`);
    warn.innerHTML = items.map(t => `<li>${U.esc(t)}</li>`).join('');
    warn.hidden = !items.length;
  }

  function renderClips() {
    const list = U.$('#clip-list');
    list.textContent = '';
    U.$('#clip-empty').hidden = ST.clips.length > 0;
    ST.clips.forEach((c, i) => {
      const row = document.createElement('div');
      row.className = 'clip';
      row.dataset.i = i;
      row.innerHTML = `
        <div class="clip-top">
          <input type="checkbox" class="c-inc" ${c.include ? 'checked' : ''} aria-label="Export this clip">
          <input type="text" class="c-name" value="${U.esc(c.name)}" spellcheck="false" aria-label="Clip name">
          <button type="button" class="c-play" title="Show in the preview" aria-label="Show in the preview">▶</button>
          <button type="button" class="c-del" title="Remove this clip" aria-label="Remove this clip">×</button>
        </div>
        <div class="clip-sub">
          <label class="mini-check" title="On: the last frame is left out because it equals the first">
            <input type="checkbox" class="c-loop" ${c.loop ? 'checked' : ''}> Loops</label>
          <label title="Empty: the value above">fps <input type="number" class="c-fps" min="1" max="60" step="1" value="${c.fps || ''}" placeholder="${cfg.fps}"></label>
        </div>
        <div class="clip-sub">
          <label>from <input type="number" class="c-start" min="0" max="${U.fmtNum(c.src.duration, 3)}" step="0.01" value="${U.fmtNum(c.start, 3)}"></label>
          <label>to <input type="number" class="c-end" min="0" max="${U.fmtNum(c.src.duration, 3)}" step="0.01" value="${U.fmtNum(c.end, 3)}"> s</label>
        </div>
        <p class="clip-meta"></p>`;
      list.appendChild(row);
    });
    renderClipMeta();
  }

  function renderClipMeta() {
    U.$$('#clip-list .clip').forEach(row => {
      const c = ST.clips[+row.dataset.i];
      if (!c) return;
      const ft = Anim.frameTimes(c, cfg.fps);
      const bits = [`${ft.times.length} frame${ft.times.length > 1 ? 's' : ''}`, `${U.fmtNum(c.end - c.start, 2)} s`];
      if (c.travel > 0) bits.push(`travel of ${U.fmtNum(c.travel, 2)} removed`);
      if (c.matched < c.tracks) bits.push(`${c.matched} of ${c.tracks} tracks match this model`);
      row.querySelector('.clip-meta').textContent = bits.join(' · ');
      row.classList.toggle('off', !c.include);
    });
  }

  function clipEvent(e) {
    const row = e.target.closest('.clip');
    if (!row) return;
    const i = +row.dataset.i, c = ST.clips[i];
    if (!c) return;
    const t = e.target;
    if (e.type === 'click') {
      if (t.classList.contains('c-play')) Preview.showClip(i);
      else if (t.classList.contains('c-del')) {
        ST.clips.splice(i, 1);
        renderClips();
        Preview.setClipList();
        clipsChanged();
      }
      return;
    }
    if (t.classList.contains('c-inc')) { c.include = t.checked; Preview.setClipList(); clipsChanged(); }
    else if (t.classList.contains('c-name')) {
      const used = new Set(ST.clips.filter(x => x !== c).map(x => x.name.toLowerCase()));
      c.name = U.uniqueName(t.value.trim() || c.name, used);
      t.value = c.name;
      Preview.setClipList();
      updateSummary();
    } else if (t.classList.contains('c-loop')) { c.loop = t.checked; clipsChanged(); }
    else if (t.classList.contains('c-fps')) {
      const v = parseFloat(t.value);
      c.fps = isFinite(v) && v > 0 ? U.clamp(Math.round(v), 1, 60) : 0;
      t.value = c.fps || '';
      clipsChanged();
    } else if (t.classList.contains('c-start') || t.classList.contains('c-end')) {
      const d = c.src.duration;
      let s = parseFloat(row.querySelector('.c-start').value), en = parseFloat(row.querySelector('.c-end').value);
      s = U.clamp(isFinite(s) ? s : 0, 0, d);
      en = U.clamp(isFinite(en) ? en : d, 0, d);
      if (en - s < 1e-3) { if (t.classList.contains('c-start')) s = Math.max(0, en - 0.01); else en = Math.min(d, s + 0.01); }
      c.start = s;
      c.end = en;
      row.querySelector('.c-start').value = U.fmtNum(s, 3);
      row.querySelector('.c-end').value = U.fmtNum(en, 3);
      Anim.buildClip(c, cfg.inPlace);
      clipsChanged();
    }
  }

  function clipsChanged() {
    renderClipMeta();
    scheduleMeasure();
    framesChanged();
    updateSummary();
    Preview.invalidate();
  }

  // ---- export panel ----
  function updateSummary() {
    const box = U.$('#sum');
    if (!ST.model) { box.textContent = ''; return; }
    const p = Exporter.plan();
    const W = cfg.cellW, H = cfg.cellH;
    const nR = p.dirs.length, nAll = ST.dirs.length;
    const frames = p.clips.reduce((s, c) => s + c.times.length, 0);
    const lines = [];
    if (ST.clips.length && !ST.clips.some(c => c.include)) lines.push('<b class="warn">No clip is ticked: only the still pose will be exported.</b>');
    lines.push(`${p.clips.length} clip${p.clips.length > 1 ? 's' : ''} × ${nR} direction${nR > 1 ? 's' : ''}${nAll > nR ? ` (+${nAll - nR} mirrored)` : ''} = <b>${frames * nR}</b> frames of ${W}×${H}`);
    let pngOk = false;
    if (p.lay.error) lines.push(`<b class="warn">${U.esc(p.lay.error)}</b>`);
    else if (p.lay.files) lines.push(`${frames * nR} PNG files in folders per clip`);
    else {
      const sh = p.lay.sheets;
      const show = sh.slice(0, 5).map(s => `${U.esc(s.name)}.png <span class="dim">${s.w}×${s.h}</span>`);
      if (sh.length > 5) show.push(`…and ${sh.length - 5} more`);
      lines.push(show.join('<br>'));
      pngOk = sh.length === 1;
    }
    const extra = [];
    if (cfg.normalPass) extra.push('normal maps (_n)');
    if (cfg.shadow === 'sheet') extra.push('shadows (_shadow)');
    extra.push(U.esc(Exporter.baseName()) + '.json');
    lines.push('Plus ' + extra.join(', '));
    box.innerHTML = lines.map(l => `<p>${l}</p>`).join('');
    const png = U.$('#png-btn');
    png.disabled = !pngOk;
    png.title = pngOk ? 'Only the sprite sheet (no normal map, shadow or JSON)' : 'Available when everything fits on one sheet';
  }

  let busyCancel = false;
  function busy(on, text) {
    ST.busy = on;
    document.body.classList.toggle('busy', on);
    U.$('#busy').hidden = !on;
    if (on) { busyCancel = false; progress(0, text || 'Working…'); }
    else { Preview.invalidate(); Stage.markDirty(); }
  }
  function progress(p, text) {
    U.$('#busy-bar').value = p;
    if (text) U.$('#busy-text').textContent = text;
  }

  async function runBake(done) {
    if (ST.busy || !ST.model) return;
    busy(true, 'Getting ready…');
    try {
      await ready();
      const res = await Exporter.bake(progress, () => busyCancel);
      if (!res) { U.status('Export cancelled.', '', 4000); return; }
      await done(res);
    } catch (e) {
      console.error(e);
      U.status('Export failed: ' + (e.message || e), 'error', 10000);
    } finally {
      busy(false);
    }
  }

  function exportZip() {
    return runBake(async res => {
      progress(1, 'Packing the .zip');
      const blob = await Zip.build(res.files);
      const name = Exporter.baseName() + '.zip';
      U.download(blob, name);
      U.status(`Saved ${name} (${res.files.length} files, ${U.fmtBytes(blob.size)}).`, '', 8000);
    });
  }

  function exportPng() {
    return runBake(async res => {
      const sheet = res.plan.lay.sheets[0];
      const f = res.files.find(x => x.name === sheet.name + '.png');
      U.download(f.data, f.name, 'image/png');
      U.status(`Saved ${f.name}. The .zip also has the JSON${cfg.normalPass ? ', normal map' : ''}${cfg.shadow === 'sheet' ? ', shadow sheet' : ''}.`, '', 8000);
    });
  }

  async function exportJson() {
    if (!ST.model) return;
    await ready();
    const p = Exporter.plan();
    if (p.lay.error) { U.status(p.lay.error, 'error', 8000); return; }
    const name = Exporter.baseName() + '.json';
    U.download(JSON.stringify(Exporter.buildJson(p), null, 2), name, 'application/json');
    U.status(`Saved ${name}.`, '', 5000);
  }

  async function exportGif() {
    if (ST.busy || !ST.model) return;
    const cur = Preview.current();
    busy(true, 'Rendering the GIF…');
    try {
      await ready();
      const data = await Exporter.gif(cur.entry, cur.dir, { scale: cfg.gifScale, bg: cfg.gifBg, color: cfg.gifColor }, progress, () => busyCancel);
      if (!data) { U.status('GIF cancelled.', '', 4000); return; }
      const clip = U.safeName(cur.entry.clip ? cur.entry.name : 'still');
      const name = `${Exporter.baseName()}_${clip}_${cur.dir.name}.gif`;
      U.download(data, name, 'image/gif');
      U.status(`Saved ${name} (${U.fmtBytes(data.length)}).`, '', 6000);
    } catch (e) {
      console.error(e);
      U.status('GIF failed: ' + (e.message || e), 'error', 10000);
    } finally {
      busy(false);
    }
  }

  // ---- generic UI binding ----
  function fmtOut(k, v) {
    switch (k) {
      case 'pitch': return U.fmtNum(v, 2) + '°';
      case 'lightAz': return Math.round(v) + '°' + (v < -10 ? ' left' : v > 10 ? ' right' : '');
      case 'lightEl': return Math.round(v) + '°';
      case 'alphaCut': case 'ditherAmt': return Math.round(v) + '%';
      case 'shadowOpacity': return Math.round(v * 100) + '%';
      case 'distance': return U.fmtNum(v, 1) + '×';
      case 'toonSteps': return String(v);
      default: return U.fmtNum(v, 2);
    }
  }

  function shows(expr) {
    return expr.split('&').every(part => {
      const neg = part[0] === '!';
      const p = neg ? part.slice(1) : part;
      const [k, vals] = p.split('=');
      const ok = vals === undefined ? !!cfg[k] : vals.split('|').includes(String(cfg[k]));
      return neg ? !ok : ok;
    });
  }

  function syncUI() {
    U.$$('[data-k]').forEach(el => {
      const v = cfg[el.dataset.k];
      if (el.classList.contains('seg')) {
        U.$$('button[data-v]', el).forEach(b => { const on = String(v) === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      } else if (el.type === 'checkbox') el.checked = !!v;
      else if (el.type === 'range' || document.activeElement !== el) el.value = typeof v === 'number' && el.type === 'number' ? +v.toFixed(el.step === '1' ? 0 : 4) : v;
    });
    U.$$('output[data-for]').forEach(o => { o.textContent = fmtOut(o.dataset.for, cfg[o.dataset.for]); });
    U.$$('[data-show]').forEach(el => { el.hidden = !shows(el.dataset.show); });
    U.$$('#preset-seg button').forEach(b => b.classList.toggle('on', Math.abs(PRESETS[b.dataset.p] - cfg.pitch) < 0.01));
    U.$('#scale-label').textContent = cfg.projection === 'persp' ? 'Zoom' : 'Pixels per unit';
    U.$('#pv-box').dataset.bg = cfg.bg;
    U.$('#pv-box').classList.toggle('ring', !!cfg.ring);
    renderClipMeta();
  }

  function bindUI() {
    U.$$('[data-k]').forEach(el => {
      const k = el.dataset.k;
      const num = 'num' in el.dataset;
      if (el.classList.contains('seg')) {
        el.addEventListener('click', e => {
          const b = e.target.closest('button[data-v]');
          if (!b || b.disabled) return;
          setKey(k, num ? +b.dataset.v : b.dataset.v);
        });
      } else if (el.type === 'checkbox') el.addEventListener('change', () => setKey(k, el.checked));
      else if (el.type === 'range') el.addEventListener('input', () => setKey(k, +el.value));
      else if (el.type === 'number') {
        el.addEventListener('change', () => {
          let v = parseFloat(el.value);
          if (!isFinite(v)) { syncUI(); return; }
          if (el.min !== '') v = Math.max(+el.min, v);
          if (el.max !== '') v = Math.min(+el.max, v);
          if (el.step === '1') v = Math.round(v);
          setKey(k, v);
          syncUI();
        });
      } else if (el.tagName === 'SELECT') el.addEventListener('change', () => setKey(k, num ? +el.value : el.value));
      else if (el.type === 'color') el.addEventListener('input', () => setKey(k, el.value));
      else el.addEventListener('change', () => setKey(k, el.value));
    });

    U.$('#preset-seg').addEventListener('click', e => {
      const b = e.target.closest('button[data-p]');
      if (!b) return;
      cfg.pitch = PRESETS[b.dataset.p];
      const keys = ['pitch'];
      if (b.dataset.p === 'iso' || b.dataset.p === 'iso2') { cfg.projection = 'ortho'; keys.push('projection'); }
      changed(keys);
    });
    U.$('#cell-preset').addEventListener('change', e => {
      const v = +e.target.value;
      e.target.value = '';
      if (!v) return;
      cfg.cellW = v;
      cfg.cellH = v;
      changed(['cellW', 'cellH']);
    });
    U.$('#fit-now').addEventListener('click', () => {
      cfg.autoFit = true;
      changed(['autoFit']);
    });

    U.$('#clip-list').addEventListener('change', clipEvent);
    U.$('#clip-list').addEventListener('click', clipEvent);

    const openInput = U.$('#open-input'), animInput = U.$('#anim-input'), palInput = U.$('#pal-input');
    U.$('#open-btn').addEventListener('click', () => openInput.click());
    U.$('#anim-btn').addEventListener('click', () => animInput.click());
    U.$('#sample-btn').addEventListener('click', loadSample);
    openInput.addEventListener('change', () => { openFiles(openInput.files, 'open'); openInput.value = ''; });
    animInput.addEventListener('change', () => { openFiles(animInput.files, 'add'); animInput.value = ''; });
    U.$('#pal-btn').addEventListener('click', () => palInput.click());
    palInput.addEventListener('change', () => { if (palInput.files[0]) loadPaletteFile(palInput.files[0]); palInput.value = ''; });

    U.$('#zip-btn').addEventListener('click', exportZip);
    U.$('#zip-btn2').addEventListener('click', exportZip);
    U.$('#png-btn').addEventListener('click', exportPng);
    U.$('#json-btn').addEventListener('click', exportJson);
    U.$('#gif-btn').addEventListener('click', exportGif);
    U.$('#busy-cancel').addEventListener('click', () => { busyCancel = true; });

    bindDrop();
    document.addEventListener('keydown', e => {
      if (e.target.closest('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey || ST.busy) return;
      if (e.key === ' ') { e.preventDefault(); Preview.togglePlay(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); Preview.stepDir(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); Preview.stepDir(-1); }
      else if (e.key === '.') Preview.step(1);
      else if (e.key === ',') Preview.step(-1);
    });
  }

  function bindDrop() {
    const drop = U.$('#drop');
    let depth = 0;
    const hasFiles = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    const show = on => {
      drop.hidden = !on;
      drop.classList.toggle('two', !!(ST.model && !ST.model.sample));
    };
    window.addEventListener('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); depth++; show(true); });
    window.addEventListener('dragleave', e => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) show(false); });
    window.addEventListener('dragover', e => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      U.$$('.drop-zone', drop).forEach(z => z.classList.toggle('hot', z.contains(e.target)));
    });
    window.addEventListener('drop', e => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      const zone = e.target.closest && e.target.closest('.drop-zone');
      const mode = zone && zone.dataset.act === 'add' && ST.model && !ST.model.sample ? 'add' : 'open';
      show(false);
      if (ST.busy) return;
      Loader.collectDrop(e.dataTransfer).then(files => openFiles(files, mode));
    });
  }

  // ---- main loop ----
  function placeOverlay() {
    const box = U.$('#frame-box');
    const lb = Stage.letterbox();
    if (!lb || cfg.view !== 'camera' || !ST.fit) { box.hidden = true; return; }
    box.hidden = false;
    box.style.left = lb.x + 'px';
    box.style.top = lb.y + 'px';
    box.style.width = lb.w + 'px';
    box.style.height = lb.h + 'px';
    const pm = U.$('#pivot-mark');
    pm.style.left = (ST.fit.px / cfg.cellW * 100) + '%';
    pm.style.top = (ST.fit.py / cfg.cellH * 100) + '%';
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (!ST.busy) Preview.tick(now);
    if (ST.model && ST.fit && Stage.frame(cfg, Sprite.camera)) placeOverlay();
  }

  function start() {
    cfg = loadCfg();
    ST.cfg = cfg;
    Stage.init(U.$('#view'));
    ST.dirs = Cam.directions(cfg);
    ST.fit = { scale: cfg.scale, px: cfg.pivotX, py: cfg.pivotY };
    Stage.applyLook(cfg);
    Stage.setViewMode(cfg.view);
    Preview.init();
    Preview.buildCompass();
    bindUI();
    syncUI();
    loadSample();
    requestAnimationFrame(loop);
  }

  return { start, ready, openFiles, setKey, loadSample, get cfg() { return cfg; } };
})();

App.start();
