'use strict';
// Putting images in material slots: guessing the slot and material from file names, loading, freeing replaced ones.

// file name → slot kind, or a PACKED kind: 'orm' (occlusion / roughness / metalness in R / G / B, as glTF and
// Unreal pack them) or 'rm' (glTF metallicRoughness: G / B). Ambiguous packings (arm, mra, rma…) are left alone.
function classify(fname) {
  const n = fname.toLowerCase().replace(/\.[^.]+$/, '');
  const t = n.split(/[^a-z0-9]+/);
  const has = (...w) => w.some(x => t.includes(x));
  const inc = (...w) => w.some(x => n.includes(x));
  const late = (...w) => w.some(x => t.indexOf(x, 1) > 0);   // a map word after the asset name ("rock_metal", not "metal_plate")
  if (inc('occlusionroughnessmetal') || has('orm')) return 'orm';
  if (inc('metallicroughness', 'metalroughness', 'roughnessmetal')) return 'rm';
  if (inc('normal') || has('n', 'nrm', 'nor', 'norm', 'nml', 'nm')) return 'normal';
  if (inc('rough') || has('r', 'rgh')) return 'rough';
  if (inc('basecolor', 'base_color', 'albedo', 'diffuse') || has('d', 'diff', 'col', 'color', 'colour', 'base', 'bc', 'alb')) return 'base';
  if (inc('occlusion') || has('ao', 'occ')) return 'ao';
  if (inc('height', 'displace', 'emiss', 'opacity', 'gloss', 'smooth', 'specular', 'mask', 'bump', 'cavity', 'curvature')
      || has('arm', 'mra', 'mrao', 'rma', 'rm', 'mr', 'spec', 'e', 'h', 'a', 'o', 'alpha', 'disp', 'ms')) return null;
  if (late('metallic', 'metalness', 'metal', 'met', 'm')) return 'metal';   // after the skip list: "metal_plate_height" is a height map
  if (inc('metal') || has('m')) return null;   // "MetalPanel", "M_Rock": a metal material or a prefix, not a metalness map
  return 'base';
}
const normName = s => s.toLowerCase().replace(/\.[^.]+$/, '').replace(/^(m|mat|mi|mtl|material|t|tex|texture)[_\-\s]/, '').replace(/[^a-z0-9]/g, '');
function matchEntries(fname) {
  const n = normName(fname);
  const hits = model.entries.map(e => [e, normName(e.name)]).filter(([, m]) => m.length >= 3 && n.includes(m));
  if (!hits.length) return model.entries;
  const best = Math.max(...hits.map(([, m]) => m.length));
  return hits.filter(([, m]) => m.length === best).map(([e]) => e);
}

function loadImageTex(file, kind) {
  const url = URL.createObjectURL(file);
  model.blobs.push(url);
  const loader = /\.tga$/i.test(file.name) ? new TGALoader() : new THREE.TextureLoader();
  return new Promise(res => loader.load(url, t => {
    t.name = file.name;
    t.colorSpace = kind === 'base' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (model.gltf) t.flipY = false;    // match glTF's top-left UV origin
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    t.needsUpdate = true;
    res(t);
  }, undefined, () => { toast(`Couldn't read ${file.name}`); res(null); }));
}

async function assignImages(files, onlyEmpty) {
  const done = [], skipped = [];
  for (const f of files) {
    const name = f.name.toLowerCase();
    // 1) exact match with a texture the model references but was missing
    let targets = [];
    for (const e of model.entries) for (const k of SLOT_KEYS) if (e.slots[k].missing === name) targets.push([e, k]);
    // 2) otherwise guess the slot from the file name, and the material from the name prefix
    if (!targets.length) {
      const kind = classify(f.name);
      if (!kind) { skipped.push(f.name); continue; }
      const keys = PACKED[kind] || [kind];
      targets = matchEntries(f.name).flatMap(e => keys.filter(k => !onlyEmpty || !e.slots[k].tex).map(k => [e, k]));
    }
    if (!targets.length) continue;
    const tex = {};   // one texture per colour space: base colour is sRGB, the other maps are linear data
    for (const [e, k] of targets) {
      const cs = k === 'base' ? 'srgb' : 'data';
      if (!(cs in tex)) tex[cs] = await loadImageTex(f, k);
      if (tex[cs]) setSlot(e, k, { tex: tex[cs], label: f.name, file: name });
    }
    model.missing.delete(name);
    done.push(f.name);
  }
  refreshTextures();
  return { done, skipped };
}

async function setSlotFile(e, k, f) {
  if (!IMG_RE.test(f.name)) return toast('Use an image file (png, jpg, tga, webp).');
  const tex = await loadImageTex(f, k);
  if (!tex) return;
  setSlot(e, k, { tex, label: f.name, file: f.name.toLowerCase() });
  model.missing.delete(f.name.toLowerCase());
  refreshTextures();
}
function refreshTextures() {
  if (!uvBgTouched && !$('#uvBg').value && model.entries.some(e => e.slots.base.tex)) $('#uvBg').value = 'base';
  renderMaterials(); applyMaterials(); freeReplaced(); updateNote(); scheduleUV();
}

// A texture replaced or cleared in a slot is freed once no slot of any material still uses it
// (packed ORM maps and name-matched files are shared between slots and materials).
const toFree = new Set();
function setSlot(e, k, slot) {
  const old = e.slots[k].tex;
  if (old && old !== slot.tex) toFree.add(old);
  e.slots[k] = slot;
}
function freeReplaced() {   // runs after applyMaterials(), so no debug material still points at them
  for (const t of toFree) {
    if (model?.entries.some(e => SLOT_KEYS.some(k => e.slots[k].tex === t))) continue;
    const shown = dispCache.get(t);
    for (const m of Object.values(uvBgMats)) if (m.map === t || (shown && m.map === shown)) { m.map = null; m.needsUpdate = true; }
    shown?.dispose(); dispCache.delete(t);
    t.dispose();
  }
  toFree.clear();
}
