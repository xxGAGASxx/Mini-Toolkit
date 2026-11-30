'use strict';
// Sidebar panels: stats, materials & textures, meshes.

function renderAll() { renderStats(); renderMaterials(); renderMeshes(); applyMaterials(); updateGrid(); updateNormalHelpers(); renderAnimation(); updateSkeleton(); updateNote(); syncUI(); scheduleUV(); }

function renderStats() {
  const set = (id, v) => { $(id).textContent = v; };
  if (!model) { ['#stTris', '#stVerts', '#stSplit', '#stMeshes', '#stMats', '#stBounds'].forEach(id => set(id, '–')); $('#attrChips').textContent = ''; return; }
  const vis = model.meshes.filter(m => m.visible);
  const sum = k => vis.reduce((a, m) => a + m.userData.stats[k], 0);
  set('#stTris', fmt(sum('tris')));
  set('#stVerts', fmt(sum('verts')));
  set('#stSplit', fmt(sum('split')));
  $('#stSplitBox').title = `Unique position + normal + UV + color — roughly what a game engine uploads.\nRaw buffer vertices: ${fmt(sum('buffer'))}`;
  set('#stMeshes', vis.length === model.meshes.length ? fmt(vis.length) : `${vis.length} of ${model.meshes.length} visible`);
  set('#stMats', fmt(model.entries.length));
  const s = model.box.getSize(new THREE.Vector3()), p = v => +v.toPrecision(4);
  set('#stBounds', `${p(s.x)} × ${p(s.y)} × ${p(s.z)}`);
  const total = vis.length, cnt = a => vis.filter(m => m.geometry.attributes[a]).length;
  const chip = (label, n, extra = '') => `<span class="chip ${total && n === total ? 'on' : n ? 'part' : 'off'}" title="${n} of ${total} meshes${extra}">${label}${n && n < total ? ` ${n}/${total}` : ''}</span>`;
  const gen = vis.filter(m => m.userData.genNormals).length;
  const html = [chip('Normals', total - gen, gen ? ` · generated for ${gen}` : '')];
  for (const a of ['uv', 'uv1', 'uv2', 'uv3']) if (a === 'uv' || a === 'uv1' || cnt(a)) html.push(chip(UV_NAMES[a], cnt(a)));
  html.push(chip('Vertex colors', cnt('color')), chip('Skinned', vis.filter(m => m.isSkinnedMesh).length));
  $('#attrChips').innerHTML = html.join('');
}

const slotInput = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*,.tga' });
let slotCb = null;
slotInput.onchange = () => { const f = slotInput.files[0], cb = slotCb; slotInput.value = ''; slotCb = null; if (f && cb) cb(f); };

function renderMaterials() {
  const list = $('#matList');
  list.textContent = '';
  $('#missing').textContent = '';
  if (!model) { list.innerHTML = '<p class="note">—</p>'; return; }
  for (const e of model.entries) {
    const card = document.createElement('div');
    card.className = 'mat';
    card.innerHTML = `<div class="mat-h"><i class="sw" style="background:${e.color.getStyle()}"></i><span class="mat-n" title="${esc(e.name)}">${esc(e.name)}</span><small title="Used by ${e.meshes.length} mesh(es)">${e.meshes.length}</small></div><div class="slots"></div>`;
    const slots = card.querySelector('.slots');
    for (const k of SLOT_KEYS) slots.append(makeSlot(e, k));
    list.append(card);
  }
  const miss = [...model.missing];
  if (miss.length) $('#missing').innerHTML = `<div class="miss-box"><b>Missing files</b> — referenced by the model, not dropped<ul>${miss.map(m => `<li>${esc(m)}</li>`).join('')}</ul><span>Drop them on the viewport; they're matched by file name.</span></div>`;
}

function makeSlot(e, k) {
  const s = e.slots[k], el = document.createElement('div');
  el.className = 'slot' + (s.tex ? ' has' : s.missing ? ' miss' : '');
  const src = s.tex && texSource(s.tex);
  const res = src ? ` · ${src.width}×${src.height}` : '';
  el.title = s.tex ? `${s.label}${res}\nClick or drop to replace` : s.missing ? `Missing: ${s.missing}\nClick or drop an image` : `No ${SLOT_NAMES[k].toLowerCase()} texture\nClick or drop an image`;
  el.innerHTML = `<div class="th">${s.tex ? '' : s.missing ? 'missing' : '+'}</div><div class="lb">${SLOT_NAMES[k]}</div><div class="fn">${esc(s.tex ? s.label : s.missing || '—')}</div>${s.tex ? '<button class="x" title="Clear">×</button>' : ''}`;
  if (src) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 112;
    const g = cv.getContext('2d');
    g.drawImage(src, 0, 0, 112, 112);
    if (SLOT_CH[k]) {   // data maps: only the channel the shader reads (packed ORM maps would look colourful)
      const o = 'rgb'.indexOf(SLOT_CH[k]), id = g.getImageData(0, 0, 112, 112), d = id.data;
      for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = d[i + o];
      g.putImageData(id, 0, 0);
    }
    el.querySelector('.th').append(cv);
  }
  el.addEventListener('click', ev => {
    if (ev.target.closest('.x')) { setSlot(e, k, { tex: null }); return refreshTextures(); }
    slotCb = f => setSlotFile(e, k, f);
    slotInput.click();
  });
  el.addEventListener('dragover', ev => { ev.preventDefault(); ev.stopPropagation(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', ev => {
    ev.preventDefault(); ev.stopPropagation(); endDrag(); el.classList.remove('over');
    const f = Array.from(ev.dataTransfer?.files || []).find(x => IMG_RE.test(x.name));
    if (f) setSlotFile(e, k, f); else toast('Drop an image file (png, jpg, tga, webp).');
  });
  return el;
}

function renderMeshes() {
  const el = $('#meshList');
  el.textContent = '';
  if (!model) { el.innerHTML = '<p class="note" style="margin:0">—</p>'; return; }
  model.meshes.forEach((m, i) => {
    const s = m.userData.stats, a = m.geometry.attributes;
    const attrs = [['uv', 'UV0'], ['uv1', 'UV1'], ['uv2', 'UV2'], ['color', 'vertex colors']].filter(([x]) => a[x]).map(([, l]) => l);
    if (m.isSkinnedMesh) attrs.push('skinned');
    const row = document.createElement('div');
    row.className = 'mrow';
    row.dataset.i = i;
    row.title = `${fmt(s.tris)} tris · ${fmt(s.verts)} verts · ${fmt(s.split)} split\n${attrs.join(', ') || 'no UVs'}${m.userData.genNormals ? '\nnormals generated (none in file)' : ''}\nClick: show in UV panel · Double-click: frame`;
    row.innerHTML = `<input type="checkbox" ${m.visible ? 'checked' : ''}><span class="mn">${esc(m.userData.label)}</span><small>${fmt(s.tris)}</small>`;
    row.querySelector('input').addEventListener('change', ev => {
      m.visible = ev.target.checked;
      if (m.userData.nh) m.userData.nh.visible = m.visible;
      renderStats(); scheduleUV(); requestRender();
    });
    const mn = row.querySelector('.mn');
    mn.addEventListener('click', () => { $('#uvMesh').value = String(i); onUVMesh(); });
    mn.addEventListener('dblclick', () => frame(m));
    el.append(row);
  });
}
