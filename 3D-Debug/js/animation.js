'use strict';
// Rig & animation: playing and scrubbing the file's clips, the bind (rest) pose, rig stats and their sidebar section.

// pose: 'file' (as loaded) · 'clip' (a clip at `time`) · 'bind' (as skinned)
const anim = { mixer: null, action: null, index: 0, time: 0, playing: false, loop: true, speed: 1, last: 0, pose: 'file', fps: [] };
const _am = new THREE.Matrix4();

// the frame rate a clip was sampled at, from its closest keys; 30 when they're too sparse to tell
function clipFps(clip) {
  let step = Infinity;
  for (const t of clip.tracks) for (let i = 1; i < t.times.length; i++) { const d = t.times[i] - t.times[i - 1]; if (d > 1e-4 && d < step) step = d; }
  const raw = 1 / step;
  if (!(raw >= 10 && raw <= 240)) return 30;
  return [12, 15, 24, 25, 30, 48, 50, 60, 90, 100, 120, 240].find(r => Math.abs(r - raw) / r < 0.02) || Math.round(raw);
}

function rigStats(m) {
  const bones = new Set();
  let maxInf = 0, morphs = 0, morphMeshes = 0;
  for (const mesh of m.meshes) {
    const g = mesh.geometry, n = g.morphAttributes.position?.length || 0;
    if (n) { morphs += n; morphMeshes++; }
    if (!mesh.isSkinnedMesh) continue;
    for (const b of mesh.skeleton.bones) if (b) bones.add(b);
    // glTF can carry a second set of 4 (JOINTS_1 / WEIGHTS_1); three.js skins with the first set only
    const sets = [g.attributes.skinWeight, g.attributes.weights_1].filter(Boolean);
    for (let i = 0, count = sets[0]?.count || 0; i < count; i++) {
      let k = 0;
      for (const w of sets) k += (w.getX(i) > 0) + (w.getY(i) > 0) + (w.getZ(i) > 0) + (w.getW(i) > 0);
      if (k > maxInf) maxInf = k;
    }
  }
  return { bones: bones.size, maxInf, morphs, morphMeshes };
}

function initAnimation() {   // a model was just loaded (in its file pose)
  Object.assign(anim, { mixer: model.clips.length ? new THREE.AnimationMixer(model.root) : null, action: null, index: 0, time: 0, playing: false, pose: 'file' });
  anim.fps = model.clips.map(clipFps);
  model.rig = rigStats(model);
}
function freeAnimation() {
  if (anim.mixer) { anim.mixer.stopAllAction(); anim.mixer.uncacheRoot(model.root); }
  Object.assign(anim, { mixer: null, action: null, playing: false });
  removeSkeleton();
}

// bones or morph weights moved: update world matrices now (the skeleton lines read them before the model
// updates during the render), the posed normal lines, and the skinned boxes on their next measure
function showPose() {
  poseVersion++;
  model.root.updateMatrixWorld(true);
  if (state.normals) for (const m of model.meshes) m.userData.nh?.update();
  requestRender();
}
// after a pose reset (clip change, rest pose): stats bounds and grid follow; they stay put during playback
function remeasure() { updateBounds(); updateGrid(); renderStats(); }

function useClip() {
  if (anim.action) return;
  anim.action = anim.mixer.clipAction(model.clips[anim.index]);
  anim.action.play();            // remembers the pose it starts from, and puts it back when stopped
  anim.action.paused = true;     // its time is set from here (seek), not by the mixer's clock
  anim.pose = 'clip';
}
function seek(t) {
  useClip();
  anim.time = Math.min(Math.max(t, 0), model.clips[anim.index].duration);
  anim.action.time = anim.time;
  anim.mixer.update(0);
  showPose();
  syncAnim();
}
function setClip(i) {
  anim.mixer.stopAllAction();    // undo what the previous clip moved
  anim.action = null;
  anim.index = i;
  seek(0);
  remeasure();
}
function togglePlay(on = !anim.playing) {
  if (!model?.clips.length) return;
  if (on) {
    if (!anim.action || anim.time >= model.clips[anim.index].duration) seek(0);
    anim.last = performance.now();
  }
  anim.playing = on;
  syncAnim();
}
function tickAnimation() {
  if (!anim.playing || !model) return;
  const now = performance.now(), dt = Math.min((now - anim.last) / 1000, 0.1), d = model.clips[anim.index].duration;
  anim.last = now;
  let t = anim.time + dt * anim.speed;
  if (t >= d) {
    if (anim.loop && d > 0) t %= d;
    else { t = d; anim.playing = false; }
  }
  seek(t);
}
frameHooks.push(tickAnimation);

// Bones back in the pose the meshes were skinned in: bone world = (where the bind space is now) · boneInverse⁻¹.
// glTF binds in scene space (the skinned mesh's own node is ignored); FBX binds where the mesh was, so follow it.
function bindPose() {
  model.root.updateMatrixWorld(true);
  const want = new Map();
  for (const mesh of model.meshes) {
    if (!mesh.isSkinnedMesh) continue;
    const sk = mesh.skeleton;
    const space = model.gltf ? model.root.matrixWorld.clone() : mesh.matrixWorld.clone().multiply(_am.copy(mesh.bindMatrix).invert());
    sk.bones.forEach((b, i) => { if (b && !want.has(b)) want.set(b, space.clone().multiply(_am.copy(sk.boneInverses[i]).invert())); });
  }
  const depth = o => { let d = 0; for (; o.parent; o = o.parent) d++; return d; };
  for (const b of [...want.keys()].sort((a, c) => depth(a) - depth(c))) {   // parents first
    if (!b.parent) continue;
    b.parent.updateWorldMatrix(true, false);
    _am.copy(b.parent.matrixWorld).invert().multiply(want.get(b)).decompose(b.position, b.quaternion, b.scale);
    b.updateWorldMatrix(false, false);
  }
}
function restPose() {
  if (!model) return;
  anim.playing = false;
  anim.mixer?.stopAllAction();   // what a clip moved goes back first (other nodes, morph weights)
  Object.assign(anim, { action: null, time: 0, pose: 'bind' });
  bindPose();
  showPose();
  remeasure();
  syncAnim();
}

// ---------------------------------------------------------------- sidebar
function renderAnimation() {
  const rig = model?.rig, clips = model?.clips || [];
  $('#skelRow').hidden = !rig?.bones;
  $('#animSec').hidden = !rig || (!rig.bones && !rig.morphs && !clips.length);
  if ($('#animSec').hidden) return;
  const row = (k, v, title = '') => `<dt>${k}</dt><dd title="${esc(title)}">${v}</dd>`;
  $('#rigStats').innerHTML = [
    rig.bones && row('Bones', fmt(rig.bones)),
    rig.bones && row('Influences', `${rig.maxInf} max per vertex`, 'The most bones any one vertex is weighted to. Many engines skin with up to 4.'),
    rig.morphs && row('Morph targets', fmt(rig.morphs) + (rig.morphMeshes > 1 ? ` on ${rig.morphMeshes} meshes` : '')),
    row('Clips', clips.length ? fmt(clips.length) : 'none'),
  ].filter(Boolean).join('');
  $('#animClips').hidden = $('#animKey').hidden = !clips.length;
  $('#animClip').innerHTML = clips.map((c, i) => `<option value="${i}">${esc(c.name || `Clip ${i + 1}`)} · ${c.duration.toFixed(2)} s</option>`).join('');
  $('#animRest').hidden = !rig.bones && !clips.length;
  syncAnim();
}

function syncAnim() {
  if (!model) return;
  $('#animSpeed').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.v === anim.speed));
  $('#animLoop').checked = anim.loop;
  const pose = $('#animPose');
  pose.textContent = anim.pose === 'bind' ? 'Bind pose' : 'File pose';
  pose.title = anim.pose === 'bind' ? 'The bones as the meshes were skinned' : 'The pose stored in the file';
  if (!model.clips.length) return;
  const d = model.clips[anim.index].duration, fps = anim.fps[anim.index], tl = $('#animTime'), play = $('#animPlay');
  $('#animClip').value = String(anim.index);
  play.classList.toggle('on', anim.playing);
  play.title = anim.playing ? 'Pause (Space)' : 'Play (Space)';
  tl.max = d; tl.value = anim.time; tl.disabled = !(d > 0);
  $('#animClock').textContent = `${anim.time.toFixed(2)} s`;
  if (anim.pose === 'clip') {
    pose.textContent = `Frame ${Math.round(anim.time * fps)} / ${Math.round(d * fps)} · ${fps} fps`;
    pose.title = 'Frame rate guessed from the spacing of the keys';
  }
}

$('#animClip').addEventListener('change', ev => { setClip(+ev.target.value); ev.target.blur(); });
$('#animPlay').addEventListener('click', () => togglePlay());
$('#animTime').addEventListener('input', ev => { anim.playing = false; seek(+ev.target.value); });
$('#animTime').addEventListener('pointerup', ev => ev.target.blur());   // so Space and the other keys work again
$('#animSpeed').addEventListener('click', ev => { const b = ev.target.closest('button[data-v]'); if (b) { anim.speed = +b.dataset.v; syncAnim(); } });
$('#animLoop').addEventListener('change', ev => { anim.loop = ev.target.checked; });
$('#animRest').addEventListener('click', restPose);
