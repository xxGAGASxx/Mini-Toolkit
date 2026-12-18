'use strict';
// Model import. Everything is parsed from memory: no network requests, and
// source textures are dropped because the tool replaces them with the atlas.

var GA = GA || {};

GA.loaders = (() => {
  const { GLTFLoader, OBJLoader, MTLLoader, FBXLoader } = THREE;

  // interface Loaded {
  //   root: THREE.Object3D;
  //   animations: THREE.AnimationClip[];
  //   name: string;
  //   /** The files the model was read from, kept so a project file can embed them. */
  //   files: File[];
  // }

  const ACCEPT = '.glb,.gltf,.obj,.fbx,.mtl,.bin,.json';

  const BLANK_PNG =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4//8/AwAI/AL+p5qgoAAAAABJRU5ErkJggg==';

  /** Any texture a loader asks for resolves to a blank pixel instead of a request. */
  function offlineManager() {
    const manager = new THREE.LoadingManager();
    manager.setURLModifier(() => BLANK_PNG);
    return manager;
  }

  const ext = (name) => name.slice(name.lastIndexOf('.') + 1).toLowerCase();

  async function loadFiles(files) {
    const byExt = (e) => files.find((f) => ext(f.name) === e);
    const main = byExt('glb') ?? byExt('gltf') ?? byExt('fbx') ?? byExt('obj');
    if (!main) throw new Error('Choose a .glb, .gltf, .fbx or .obj file.');
    const kind = ext(main.name);

    if (kind === 'glb' || kind === 'gltf') {
      const glb = kind === 'glb' ? repackGlb(await main.arrayBuffer()) : await gltfToGlb(main, files);
      const gltf = await new GLTFLoader(offlineManager()).parseAsync(glb, '');
      const root = gltf.scene ?? gltf.scenes[0];
      if (!root) throw new Error('The glTF file has no scene.');
      return { root, animations: gltf.animations ?? [], name: main.name, files: kind === 'glb' ? [main] : files.filter((f) => f === main || ext(f.name) === 'bin') };
    }

    if (kind === 'fbx') {
      const root = new FBXLoader(offlineManager()).parse(await main.arrayBuffer(), '');
      return { root, animations: root.animations ?? [], name: main.name, files: [main] };
    }

    const loader = new OBJLoader();
    const mtl = byExt('mtl');
    if (mtl) {
      const materials = new MTLLoader(offlineManager()).parse(await mtl.text(), '');
      materials.preload();
      loader.setMaterials(materials);
    }
    return { root: loader.parse(await main.text()), animations: [], name: main.name, files: mtl ? [main, mtl] : [main] };
  }

  // ---- glTF preprocessing -------------------------------------------------

  const GLB_MAGIC = 0x46546c67;
  const CHUNK_JSON = 0x4e4f534a;
  const CHUNK_BIN = 0x004e4942;

  function readGlb(buffer) {
    const view = new DataView(buffer);
    if (buffer.byteLength < 20 || view.getUint32(0, true) !== GLB_MAGIC) {
      throw new Error('This is not a valid .glb file.');
    }
    if (view.getUint32(4, true) !== 2) throw new Error('Only glTF 2.0 files are supported.');
    let json = null;
    let bin = null;
    let offset = 12;
    while (offset + 8 <= buffer.byteLength) {
      const length = view.getUint32(offset, true);
      const type = view.getUint32(offset + 4, true);
      const data = new Uint8Array(buffer, offset + 8, length);
      if (type === CHUNK_JSON) json = JSON.parse(new TextDecoder().decode(data));
      else if (type === CHUNK_BIN && !bin) bin = data;
      offset += 8 + length;
    }
    if (!json) throw new Error('The .glb file has no JSON chunk.');
    return { json, bin };
  }

  function writeGlb(json, bin) {
    const pad4 = (n) => (4 - (n % 4)) % 4;
    let text = new TextEncoder().encode(JSON.stringify(json));
    const jsonPad = pad4(text.length);
    const binPad = bin ? pad4(bin.length) : 0;
    const total = 12 + 8 + text.length + jsonPad + (bin ? 8 + bin.length + binPad : 0);
    const out = new Uint8Array(total);
    const view = new DataView(out.buffer);
    view.setUint32(0, GLB_MAGIC, true);
    view.setUint32(4, 2, true);
    view.setUint32(8, total, true);
    view.setUint32(12, text.length + jsonPad, true);
    view.setUint32(16, CHUNK_JSON, true);
    out.set(text, 20);
    out.fill(0x20, 20 + text.length, 20 + text.length + jsonPad);
    if (bin) {
      const o = 20 + text.length + jsonPad;
      view.setUint32(o, bin.length + binPad, true);
      view.setUint32(o + 4, CHUNK_BIN, true);
      out.set(bin, o + 8);
    }
    return out.buffer;
  }

  /** Remove textures and anything that would need a decoder or a network fetch. */
  function simplify(json) {
    const required = json.extensionsRequired ?? [];
    if (required.includes('KHR_draco_mesh_compression') || required.includes('EXT_meshopt_compression')) {
      throw new Error('This file uses Draco or Meshopt compression, which is not supported yet. Export it again without compression.');
    }
    delete json.images;
    delete json.textures;
    delete json.samplers;
    for (const m of json.materials ?? []) {
      const color =
        m.pbrMetallicRoughness?.baseColorFactor ??
        m.extensions?.KHR_materials_pbrSpecularGlossiness?.diffuseFactor;
      for (const key of Object.keys(m)) {
        if (key !== 'name' && key !== 'doubleSided') delete m[key];
      }
      if (color) m.pbrMetallicRoughness = { baseColorFactor: color };
    }
    const keep = (e) => !/texture|materials/i.test(e);
    for (const key of ['extensionsUsed', 'extensionsRequired']) {
      if (!json[key]) continue;
      json[key] = json[key].filter(keep);
      if (!json[key].length) delete json[key];
    }
  }

  function repackGlb(buffer) {
    const { json, bin } = readGlb(buffer);
    if ((json.buffers ?? []).some((b, i) => i > 0 || b.uri)) {
      throw new Error('This .glb refers to external buffers. Export it as a single self-contained .glb.');
    }
    simplify(json);
    return writeGlb(json, bin);
  }

  function decodeDataUri(uri) {
    const comma = uri.indexOf(',');
    const body = uri.slice(comma + 1);
    if (!/;base64$/i.test(uri.slice(0, comma))) return new TextEncoder().encode(decodeURIComponent(body));
    const raw = atob(body);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  /** Fold a .gltf and its buffers (embedded or dropped alongside) into one in-memory .glb. */
  async function gltfToGlb(main, files) {
    let json;
    try {
      json = JSON.parse(await main.text());
    } catch {
      throw new Error('The .gltf file is not valid JSON.');
    }
    const parts = [];
    const offsets = [];
    let total = 0;
    for (const buffer of json.buffers ?? []) {
      let bytes;
      const uri = buffer.uri ?? '';
      if (uri.startsWith('data:')) {
        bytes = decodeDataUri(uri);
      } else {
        const wanted = decodeURIComponent(uri).split(/[\\/]/).pop().toLowerCase();
        const file = files.find((f) => f.name.toLowerCase() === wanted);
        if (!file) throw new Error(`This .gltf needs "${wanted}". Select or drop both files together.`);
        bytes = new Uint8Array(await file.arrayBuffer());
      }
      offsets.push(total);
      parts.push(bytes);
      total += bytes.length + ((4 - (bytes.length % 4)) % 4);
    }
    const bin = new Uint8Array(total);
    parts.forEach((p, i) => bin.set(p, offsets[i]));
    for (const view of json.bufferViews ?? []) {
      view.byteOffset = (view.byteOffset ?? 0) + offsets[view.buffer];
      view.buffer = 0;
    }
    json.buffers = total ? [{ byteLength: total }] : [];
    simplify(json);
    return writeGlb(json, total ? bin : null);
  }

  return {
    ACCEPT, loadFiles,
  };
})();
