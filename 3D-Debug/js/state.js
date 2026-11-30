'use strict';
// View settings and the loaded model.

const state = { mode: 'shaded', channel: 'material', wire: false, normals: false, nLen: 1, uvPanel: false, uvSet: 'uv', back: false, grid: true, zUp: false, flipY: false, skeleton: false };
let model = null;      // { root, name, meshes, entries, missing, blobs, origMats, box, diag, genNormals, clips, rig }
let busy = false;
