'use strict';
// Constants, lookup tables and small helpers shared by every file.

const $ = s => document.querySelector(s);
const IMG_RE = /\.(png|jpe?g|webp|bmp|gif|tga)$/i;
const MODEL_RE = /\.(fbx|glb|gltf)$/i;
// glTF compression needs external decoders, which this tool doesn't load
const COMPRESSED = { KHR_draco_mesh_compression: 'Draco', EXT_meshopt_compression: 'Meshopt', KHR_meshopt_compression: 'Meshopt', KHR_texture_basisu: 'KTX2' };
const SLOT_KEYS = ['base', 'normal', 'rough', 'metal', 'ao'];
const SLOT_NAMES = { base: 'Base', normal: 'Normal', rough: 'Rough', metal: 'Metal', ao: 'AO' };
// the channel three.js samples from each data map — so packed occlusion / roughness / metalness (ORM) maps work as-is
const SLOT_CH = { ao: 'r', rough: 'g', metal: 'b' };
// packed maps recognised by file name, and the slots they fill
const PACKED = { orm: ['ao', 'rough', 'metal'], rm: ['rough', 'metal'] };
const UV_NAMES = { uv: 'UV0', uv1: 'UV1', uv2: 'UV2', uv3: 'UV3' };
const UV_CH = { uv: 0, uv1: 1, uv2: 2, uv3: 3 };
const MISSING = '\u0000missing:';
const fmt = n => n.toLocaleString('en-US');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const baseName = p => { try { p = decodeURIComponent(p); } catch {} return p.split(/[\\/]/).pop().toLowerCase(); };
// file name a loaded texture came from: keyed by image URL (FBX) or by the image itself (glTF)
const srcOf = (t, srcName) => t?.image ? srcName.get(t.image) ?? (t.image.src ? srcName.get(t.image.src) : undefined) : undefined;
// blank PNG served for referenced textures that weren't dropped; a promise, as only modules can await at the top level
const PLACEHOLDER = new Promise(r => { const c = document.createElement('canvas'); c.width = c.height = 2; c.toBlob(r, 'image/png'); });
