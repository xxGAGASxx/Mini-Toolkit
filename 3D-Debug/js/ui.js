'use strict';
// View settings: sidebar toggles, keyboard shortcuts, the note under the view buttons, toast and loading overlay.

const segs = { '#modeSeg': 'mode', '#chanSeg': 'channel', '#uvSetSeg': 'uvSet' };
for (const [sel, key] of Object.entries(segs)) {
  $(sel).addEventListener('click', ev => { const b = ev.target.closest('button[data-v]'); if (b) setState(key, b.dataset.v); });
}
document.querySelectorAll('input[data-k]').forEach(cb => cb.addEventListener('change', () => setState(cb.dataset.k, cb.checked)));

function syncUI() {
  for (const [sel, key] of Object.entries(segs)) $(sel).querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === state[key]));
  document.querySelectorAll('input[data-k]').forEach(cb => { cb.checked = !!state[cb.dataset.k]; });
  $('#nLenRow').hidden = !state.normals;
  $('#uvSetRow').hidden = $('#uvSetSeg').children.length < 2;
  $('#uvPanel').hidden = !state.uvPanel;
}

function setState(key, val) {
  if (state[key] === val) return;
  state[key] = val;
  syncUI();
  switch (key) {
    case 'mode': case 'channel': case 'back': case 'flipY': applyMaterials(); break;
    case 'uvSet': applyMaterials(); fitUV(); break;
    case 'wire': requestRender(); break;
    case 'normals': updateNormalHelpers(); break;
    case 'uvPanel': if (val) { fitUV(); } break;
    case 'grid': updateGrid(); break;
    case 'zUp': applyUp(); break;
    case 'skeleton': updateSkeleton(); break;
  }
  updateNote();
}

addEventListener('keydown', ev => {
  if (ev.target.matches('select, textarea, input:not([type=checkbox])') || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const k = ev.key.toLowerCase();
  // play / pause; preventDefault also stops Space from pressing a focused button or checkbox
  if (k === ' ' && model?.clips.length) { ev.preventDefault(); return togglePlay(); }
  const modes = { 1: 'wire', 2: 'unlit', 3: 'shaded' };
  if (modes[k]) return setState('mode', modes[k]);
  const tog = { w: 'wire', n: 'normals', u: 'uvPanel', b: 'back', g: 'grid', k: 'skeleton' }[k];
  if (tog) return setState(tog, !state[tog]);
  if (k === 'f') frame();
});

function updateNote() {
  let t = '';
  if (model) {
    const ms = model.meshes, ch = state.channel, uvn = UV_NAMES[state.uvSet], lit = state.mode === 'shaded';
    const lacking = a => ms.filter(m => !m.geometry.attributes[a]).length;
    const anySlot = k => model.entries.some(e => e.slots[k].tex);
    if (ch === 'material') t = lit ? 'Base × color with normal, roughness, metalness and AO maps, lit (PBR).' : state.mode === 'unlit' ? 'Base color × material color, no lighting.' : 'Plain wireframe. Pick another view to color the lines.';
    else if (ch === 'base') t = anySlot('base') ? 'Base color texture only.' : 'No base color texture — showing material color.';
    else if (ch === 'normal') t = !anySlot('normal') ? 'No normal map assigned.' : lit ? 'Grey clay + normal map. Unlit (2) shows the raw texture.' : 'Raw normal map texels. Shaded (3) shows it lit on grey clay.';
    else if (ch === 'rough') t = !anySlot('rough') ? 'No roughness map assigned — drop one on a slot below.' : lit ? 'Chrome + roughness map: blurry = rough, sharp = smooth.' : 'Raw roughness texels — the green channel, which the shader reads (white = rough).';
    else if (ch === 'metal') t = !anySlot('metal') ? 'No metalness map assigned — drop one on a slot below.' : lit ? 'Shiny clay + metalness map: mirror-like = metal, matte = non-metal.' : 'Raw metalness texels — the blue channel, which the shader reads (white = metal).';
    else if (ch === 'ao') t = !anySlot('ao') ? 'No occlusion map assigned — drop one on a slot below.' : lit ? 'Clay + AO map. As in engines, AO only darkens ambient light.' : 'Raw AO texels — the red channel, which the shader reads (dark = occluded).';
    else if (ch === 'checker' || ch === 'uv') {
      const n = lacking(state.uvSet);
      t = ch === 'uv' ? `Red = U, Green = V on ${uvn} (wraps every 1.0). Always unlit.` : `A1 = bottom-left of ${uvn}. Mirrored letters = mirrored UVs.`;
      if (n) t += ` ${n} mesh(es) have no ${uvn}.`;
    }
    else if (ch === 'vcolor') { const n = lacking('color'); t = n === ms.length ? 'This file has no vertex colors.' : n ? `${n} of ${ms.length} meshes have no vertex colors (dark grey).` : 'Raw vertex colors (RGB).'; }
    else if (ch === 'normals') t = 'World-space normals: R = +X, G = +Y, B = +Z. Always unlit.' + (model.genNormals ? ` ${model.genNormals} mesh(es) had none — generated flat.` : '');
  }
  $('#chanNote').textContent = t;
}

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3800);
}
function setLoading(text) { $('#loading').hidden = !text; if (text) $('#loadingText').textContent = text; }
