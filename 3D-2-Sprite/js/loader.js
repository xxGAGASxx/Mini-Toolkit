'use strict';
// Reads picked or dropped files into three.js objects: FBX (binary or ASCII) and glTF / GLB.
// Textures and .bin files from the same drop are matched by file name, whatever folder the model
// says they are in. A texture that is not in the drop is drawn white and reported.
const Loader = (() => {
  const MODEL = /\.(fbx|glb|gltf)$/i;
  const IMAGE = /\.(png|jpe?g|webp|gif|bmp|tga|tiff?|dds|ktx2?|exr|hdr|psd)$/i;
  let white = '';
  let lastRevoke = null;

  function whitePixel() {
    if (!white) {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 1, 1);
      white = c.toDataURL('image/png');
    }
    return white;
  }

  // Files from a drop, folders included. Must be called synchronously inside the drop event.
  function collectDrop(dt) {
    const items = dt.items ? Array.from(dt.items) : [];
    const entries = items.map(i => (i.kind === 'file' && i.webkitGetAsEntry ? i.webkitGetAsEntry() : null)).filter(Boolean);
    const plain = Array.from(dt.files || []);
    if (!entries.length) return Promise.resolve(plain);
    const out = [];
    const walk = async (entry, depth) => {
      if (entry.isFile) {
        await new Promise(res => entry.file(f => { out.push(f); res(); }, () => res()));
      } else if (entry.isDirectory && depth < 8) {
        const reader = entry.createReader();
        let batch;
        do {
          batch = await new Promise(res => reader.readEntries(res, () => res([])));
          for (const e of batch) await walk(e, depth + 1);
        } while (batch.length);
      }
    };
    return (async () => {
      for (const e of entries) await walk(e, 0);
      return out.length ? out : plain;
    })();
  }

  function makeManager(files, missing) {
    const urls = new Map();
    for (const f of files) {
      const k = f.name.toLowerCase();
      if (!urls.has(k)) urls.set(k, URL.createObjectURL(f));
    }
    const manager = new THREE.LoadingManager();
    let pending = 0;
    const idle = [];
    manager.onStart = () => { pending = 1; };
    manager.onLoad = () => { pending = 0; idle.splice(0).forEach(f => f()); };
    manager.onError = url => { if (!/^(blob|data):/i.test(url)) missing.add(U.baseName(url)); };
    manager.setURLModifier(url => {
      if (/^(blob|data):/i.test(url)) return url;
      let name = url;
      try { name = decodeURIComponent(url); } catch (e) { /* keep as is */ }
      name = U.baseName(name.split(/[?#]/)[0]);
      const hit = urls.get(name.toLowerCase());
      if (hit) return hit;
      missing.add(name);
      return IMAGE.test(name) ? whitePixel() : url;
    });
    manager.addHandler(/\.tga$/i, new THREE.TGALoader(manager));
    const settled = () => new Promise(res => {
      if (!pending) return res();
      idle.push(res);
      setTimeout(res, 15000);
    });
    return { manager, settled, revoke: () => urls.forEach(u => URL.revokeObjectURL(u)) };
  }

  function parseOne(file, manager) {
    return new Promise((resolve, reject) => {
      (async () => {
        const ext = U.ext(file.name);
        if (ext === 'fbx') {
          const root = new THREE.FBXLoader(manager).parse(await file.arrayBuffer(), '');
          resolve({ root, animations: root.animations || [] });
        } else {
          const data = ext === 'gltf' ? await file.text() : await file.arrayBuffer();
          new THREE.GLTFLoader(manager).parse(data, '', g => {
            resolve({ root: g.scene || (g.scenes && g.scenes[0]), animations: g.animations || [] });
          }, err => reject(err));
        }
      })().catch(reject);
    });
  }

  // Lights and cameras inside a model file would change the lighting of every sprite.
  function strip(root) {
    const drop = [];
    root.traverse(o => { if (o.isLight || o.isCamera) drop.push(o); });
    drop.forEach(o => o.parent && o.parent.remove(o));
  }

  function stats(root) {
    let meshes = 0, verts = 0, tris = 0, skinned = 0, morphs = 0;
    const bones = new Set();
    root.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      const g = o.geometry;
      meshes++;
      verts += g.attributes.position.count;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      if (o.isSkinnedMesh && o.skeleton) { skinned++; o.skeleton.bones.forEach(b => bones.add(b)); }
      if (g.morphAttributes && g.morphAttributes.position) morphs = Math.max(morphs, g.morphAttributes.position.length);
    });
    return { meshes, verts, tris: Math.round(tris), skinned, bones: bones.size, morphs };
  }

  // Reads every model file in `files`. The others (textures, .bin) are only there to be found.
  // Returns { parsed: [{ file, root, animations, stats }], errors: [{ file, error }], missing: [] }.
  async function load(files) {
    const models = files.filter(f => MODEL.test(f.name));
    const missing = new Set();
    const m = makeManager(files, missing);
    const parsed = [], errors = [];
    for (const file of models) {
      try {
        const r = await parseOne(file, m.manager);
        if (!r.root) throw new Error('the file has no scene');
        strip(r.root);
        r.file = file;
        r.stats = stats(r.root);
        parsed.push(r);
      } catch (e) {
        console.error(file.name, e);
        errors.push({ file, error: (e && e.message) || String(e) });
      }
    }
    await m.settled();
    return { parsed, errors, missing: [...missing], revoke: m.revoke };
  }

  // Keeps the blob URLs of the model on screen alive until the next one replaces it
  // (textures finish loading after parse returns).
  function keep(revoke) {
    if (lastRevoke) lastRevoke();
    lastRevoke = revoke;
  }

  return { MODEL, collectDrop, load, keep, stats };
})();
