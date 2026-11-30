'use strict';
// Opening files: loading an FBX or glTF / GLB with its textures, collecting meshes and materials, freeing a model.

const openInput = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: '.fbx,.glb,.gltf,.bin,.png,.jpg,.jpeg,.tga,.webp,.bmp,.gif' });
openInput.onchange = () => { const f = Array.from(openInput.files); openInput.value = ''; handleFiles(f); };
$('#openBtn').onclick = $('#browseBtn').onclick = () => openInput.click();

async function handleFiles(files) {
  if (!files.length) return;
  if (busy) return toast('Still loading — one moment.');
  const models = files.filter(f => MODEL_RE.test(f.name));
  if (models.length) {
    if (models.length > 1) toast(`Loading ${models[0].name} — one model at a time.`);
    return loadModel(models[0], files);
  }
  const other = files.find(f => /\.(obj|dae|stl|ply|3ds|usdz?|blend)$/i.test(f.name));
  if (other) return toast(`${other.name}: this format isn't supported. Drop an FBX or glTF / GLB.`);
  const imgs = files.filter(f => IMG_RE.test(f.name));
  if (imgs.length) {
    if (!model) return toast('Load a model first, then drop textures.');
    const { done, skipped } = await assignImages(imgs, false);
    const parts = [];
    if (done.length) parts.push(`Assigned ${done.join(', ')}`);
    if (skipped.length) parts.push(`Couldn't tell the type of ${skipped.join(', ')} — drop it on a slot`);
    return toast(parts.join('. ') || 'Nothing assigned.');
  }
  toast('Unsupported file. Drop .fbx, .glb or .gltf (plus textures / .bin).');
}

// the JSON part of a .gltf, or of a .glb (first chunk after the 12-byte header)
function gltfJson(buf) {
  const dv = new DataView(buf);
  const glb = dv.byteLength >= 20 && dv.getUint32(0, true) === 0x46546C67;   // 'glTF'
  return JSON.parse(new TextDecoder().decode(glb ? new Uint8Array(buf, 20, dv.getUint32(12, true)) : buf));
}

async function loadModel(file, files) {
  busy = true;
  setLoading(`Loading ${file.name}…`);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const placeholder = await PLACEHOLDER;
  clearModel();
  const blobs = [], fileMap = new Map(), srcName = new Map(), missing = new Set(), requested = new Set();
  const isGltf = /\.(glb|gltf)$/i.test(file.name);
  for (const f of files) {
    if (MODEL_RE.test(f.name)) continue;
    const u = URL.createObjectURL(f);
    blobs.push(u); fileMap.set(f.name.toLowerCase(), u); srcName.set(u, f.name);
  }
  // Resolve every texture the file references by bare file name against the dropped files.
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(url => {
    if (/^(blob|data):/i.test(url)) return url;
    const b = baseName(url);
    requested.add(b);
    if (fileMap.has(b)) return fileMap.get(b);
    missing.add(b);
    const u = URL.createObjectURL(placeholder);
    blobs.push(u); srcName.set(u, MISSING + b);
    return u;
  });
  manager.addHandler(/\.tga$/i, new TGALoader(manager));
  let pending = 0, idle = null;
  const _s = manager.itemStart, _e = manager.itemEnd;
  manager.itemStart = u => { pending++; _s(u); };
  manager.itemEnd = u => { _e(u); if (--pending <= 0 && idle) { idle(); idle = null; } };
  try {
    const buf = await file.arrayBuffer();
    let root;
    if (/\.fbx$/i.test(file.name)) {
      root = new FBXLoader(manager).parse(buf, '');
    } else {   // .glb / .gltf
      const json = gltfJson(buf);
      // Draco is refused whenever it's listed; Meshopt / KTX2 only when there's no plain fallback
      const comp = [...new Set([...(json.extensionsRequired || []), ...(json.extensionsUsed || []).filter(x => x === 'KHR_draco_mesh_compression')]
        .filter(x => COMPRESSED[x]).map(x => COMPRESSED[x]))];
      if (comp.length) throw new Error(`it uses ${comp.join(' + ')} compression, which isn't supported — export it uncompressed`);
      // geometry may live in .bin files — fail clearly if one wasn't dropped
      const lost = (json.buffers || []).map(b => b.uri).filter(u => u && !/^data:/i.test(u) && !fileMap.has(baseName(u))).map(baseName);
      if (lost.length) throw new Error(`missing ${lost.join(', ')} — drop it together with the .gltf`);
      const gltf = await new Promise((res, rej) => new GLTFLoader(manager).parse(buf, '', res, rej));
      root = gltf.scene || gltf.scenes?.[0];
      if (!root) throw new Error('No scene in this file.');
      root.animations = gltf.animations || [];   // where FBXLoader puts its clips too
      // glTF lights (KHR_lights_punctual) are in physical units and would wash out the debug lighting
      const lights = [];
      root.traverse(o => { if (o.isLight) lights.push(o); });
      for (const l of lights) l.removeFromParent();
      bakeQuantizedUVs(root);
      // glTF textures are ImageBitmaps with no URL — map each image back to its file via the JSON
      for (const [t, ref] of gltf.parser.associations) {
        if (!t.isTexture || ref?.textures === undefined || !t.image) continue;
        const td = json.textures?.[ref.textures] || {};
        const si = Object.values(td.extensions || {}).find(x => x?.source !== undefined)?.source ?? td.source;
        const uri = json.images?.[si]?.uri;
        if (!uri || /^data:/i.test(uri)) continue;
        const b = baseName(uri);
        srcName.set(t.image, fileMap.has(b) ? srcName.get(fileMap.get(b)) : MISSING + b);
      }
    }
    setLoading('Loading textures…');
    await new Promise(r => { if (pending <= 0) r(); else { idle = r; setTimeout(r, 30000); } });
    setLoading('Counting vertices…');
    await new Promise(r => requestAnimationFrame(r));
    const m = buildModel(root, file.name, missing, srcName, blobs);
    if (!m.meshes.length) throw new Error('No meshes found in this file.');
    m.gltf = isGltf;      // glTF: UV origin at the image's top-left, roughness packed in G
    m.clips = root.animations.filter(c => c.tracks.length);
    model = m;
    scene.add(root);
    root.rotation.x = state.zUp ? -Math.PI / 2 : 0;
    initAnimation();
    updateBounds();
    // dropped images the file didn't reference → assign by name to empty slots
    // (glTF: skip every image it references, e.g. its emissive / occlusion maps, which have no slot here)
    const used = new Set(m.entries.flatMap(e => SLOT_KEYS.map(k => e.slots[k].file)).filter(Boolean));
    const extra = files.filter(f => IMG_RE.test(f.name) && !used.has(f.name.toLowerCase()) && !(isGltf && requested.has(f.name.toLowerCase())));
    if (extra.length) await assignImages(extra, true);
    $('#empty').hidden = true;
    $('#fileName').textContent = file.name;
    $('#fileName').title = file.name;
    buildUVOptions();
    renderAll();
    frame(root, true);
    fitUV();
    toast(`Loaded ${file.name}` + (missing.size ? ` · ${missing.size} referenced file(s) missing` : ''));
  } catch (err) {
    console.error(err);
    for (const u of blobs) URL.revokeObjectURL(u);
    model = null;
    renderAll();
    $('#empty').hidden = false;
    $('#fileName').textContent = 'No file loaded';
    toast(`Couldn't load ${file.name}: ${err.message || err}`);
  } finally {
    setLoading(null);
    busy = false;
  }
}

// Quantized UVs (KHR_mesh_quantization) are integers that only mean something through the material's
// KHR_texture_transform. Bake that transform into float UVs so the UV panel, checker and UV views show
// real 0–1 coordinates. Float UVs are left alone (their transform is deliberate tiling).
function bakeQuantizedUVs(root) {
  const identity = new THREE.Matrix3();
  root.traverse(o => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const [name, ch] of Object.entries(UV_CH)) {
      const a = o.geometry.attributes[name];
      if (!a || (a.isInterleavedBufferAttribute ? a.data.array : a.array) instanceof Float32Array) continue;
      const texs = [...new Set(mats.flatMap(m => Object.values(m)).filter(t => t?.isTexture && t.channel === ch))];
      if (!texs.length) continue;
      for (const t of texs) t.updateMatrix();
      const M = texs[0].matrix.clone();
      if (M.equals(identity) || !texs.every(t => t.matrix.equals(M))) continue;
      const out = new Float32Array(a.count * 2), v = new THREE.Vector2();
      for (let i = 0; i < a.count; i++) { v.set(a.getX(i), a.getY(i)).applyMatrix3(M); out[i * 2] = v.x; out[i * 2 + 1] = v.y; }
      o.geometry.setAttribute(name, new THREE.BufferAttribute(out, 2));
      for (const t of texs) { t.offset.set(0, 0); t.repeat.set(1, 1); t.rotation = 0; t.updateMatrix(); }
    }
  });
}

function buildModel(root, name, missing, srcName, blobs) {
  const m = { root, name, missing, srcName, blobs, meshes: [], entries: [], origMats: [], genNormals: 0 };
  const byKey = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry;
    if (!g.attributes.position) return;
    if (!g.attributes.normal) { g.computeVertexNormals(); o.userData.genNormals = true; m.genNormals++; }
    if (o.isSkinnedMesh) o.frustumCulled = false;
    o.userData.multi = Array.isArray(o.material);
    const list = o.userData.multi ? o.material : [o.material];
    o.userData.entries = list.map(mat => {
      const key = mat.name ? `n:${mat.name}:${mat.map?.uuid || ''}` : mat.map ? mat.uuid : 'default';
      let e = byKey.get(key);
      if (!e) { e = makeEntry(mat, m.entries.length, srcName); byKey.set(key, e); m.entries.push(e); m.origMats.push(mat); }
      if (!e.meshes.includes(o)) e.meshes.push(o);
      return e;
    });
    o.userData.label = o.name || o.parent?.name || `Mesh ${m.meshes.length + 1}`;
    o.userData.stats = meshStats(g);
    m.meshes.push(o);
  });
  return m;
}

function slotFrom(tex, srcName) {
  if (!tex) return { tex: null };
  const n = srcOf(tex, srcName);
  if (n?.startsWith(MISSING)) return { tex: null, missing: n.slice(MISSING.length) };
  if (!hasImage(tex)) return { tex: null, missing: tex.name || 'unreadable texture' };
  tex.anisotropy = maxAniso;
  return { tex, label: n || tex.name || 'embedded', file: n?.toLowerCase() };
}
function makeEntry(mat, i, srcName) {
  // normal maps often arrive in the bump slot (Max / Maya FBX "Bump")
  const texName = t => srcOf(t, srcName)?.replace(MISSING, '') || t?.name || '';
  const nrm = mat.normalMap || (mat.bumpMap && classify(texName(mat.bumpMap)) === 'normal' ? mat.bumpMap : null);
  return {
    id: i,
    name: mat.name || (i ? `Material ${i + 1}` : 'Default'),
    color: mat.color ? mat.color.clone() : new THREE.Color(1, 1, 1),
    opacity: mat.opacity ?? 1, transparent: !!mat.transparent, alphaTest: mat.alphaTest || 0,
    roughness: mat.roughness ?? 0.6,
    roughMul: mat.isMeshStandardMaterial ? mat.roughness : 1,   // glTF: roughness = factor × map
    metalness: mat.metalness ?? 0,
    metalMul: mat.isMeshStandardMaterial ? mat.metalness : 1,   // glTF: metalness = factor × map
    aoIntensity: mat.aoMapIntensity ?? 1,                       // glTF occlusion strength
    // glTF flips Y when the mesh has no tangents (its UVs run top-down); FBX stays (1, 1)
    normalScale: mat.normalScale ? mat.normalScale.clone() : new THREE.Vector2(1, 1),
    // FBX: AO from Maya's TEX_ao_map; its metal / roughness links are skipped by FBXLoader → matched by file name
    slots: { base: slotFrom(mat.map, srcName), normal: slotFrom(nrm, srcName), rough: slotFrom(mat.roughnessMap, srcName),
             metal: slotFrom(mat.metalnessMap, srcName), ao: slotFrom(mat.aoMap, srcName) },
    meshes: [],
  };
}

function clearModel() {
  if (!model) return;
  freeAnimation();
  for (const mesh of model.meshes) {
    const h = mesh.userData.nh;
    if (h) { helpers.remove(h); h.geometry.dispose(); h.material.dispose(); }
  }
  scene.remove(model.root);
  for (const m of matCache.values()) m.dispose();
  matCache.clear();
  // everything the file brought: every object's geometry, skeletons' bone textures, and the original
  // materials (meshes wear debug materials now; lines, points and skipped meshes still wear their own)
  const mats = new Set(model.origMats), debugged = new Set(model.meshes);
  model.root.traverse(o => {
    o.geometry?.dispose();
    o.skeleton?.dispose();
    if (o.material && !debugged.has(o)) for (const m of [o.material].flat()) mats.add(m);
  });
  const texs = new Set();
  for (const mat of mats) for (const v of Object.values(mat)) if (v?.isTexture) texs.add(v);
  for (const e of model.entries) for (const k of SLOT_KEYS) if (e.slots[k].tex) texs.add(e.slots[k].tex);
  for (const t of texs) {
    t.dispose(); dispCache.get(t)?.dispose();
    if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) t.image.close();   // glTF images: free now, not at GC
  }
  for (const mat of mats) mat.dispose();
  for (const m of Object.values(uvBgMats)) { m.map = null; m.needsUpdate = true; }   // don't pin the old model's images
  slotCb = null;
  toFree.clear();
  for (const u of model.blobs) URL.revokeObjectURL(u);
  for (const g of uvCache.values()) g?.dispose();
  uvCache.clear();
  uvGroup.clear();
  model = null;
}
