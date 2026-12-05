'use strict';
// Clips: posing the model at a time, frame times for a clip, and "in place" (removing the root's
// travel along the ground so walks and runs stay in the frame).
const Anim = (() => {
  let root = null, mixer = null, rest = [];
  let lastClip, action = null;
  let uid = 0;

  // Clips whose names suggest a one-shot are not looped by default.
  const ONE_SHOT = /(attack|hit|hurt|damage|death|die|dying|jump|shoot|fire|cast|slash|punch|kick|fall|land|throw|draw|sheath|stand.?up|get.?up|knock|react|emote|open|close|use|pick)/i;

  function attach(r) {
    root = r;
    mixer = new THREE.AnimationMixer(r);
    lastClip = undefined;
    action = null;
    rest = [];
    r.traverse(o => rest.push({
      o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(),
      m: o.morphTargetInfluences ? o.morphTargetInfluences.slice() : null
    }));
  }

  function restore() {
    for (const r of rest) {
      r.o.position.copy(r.p);
      r.o.quaternion.copy(r.q);
      r.o.scale.copy(r.s);
      if (r.m) for (let i = 0; i < r.m.length; i++) r.o.morphTargetInfluences[i] = r.m[i];
    }
  }

  // Puts the model in the pose of `entry` at time t (seconds). A null entry or one without a
  // clip gives the rest pose. Updates world matrices.
  function pose(entry, t) {
    if (!root) return;
    const clip = entry ? entry.clip : null;
    if (clip !== lastClip) {
      mixer.stopAllAction();
      restore();
      lastClip = clip;
      action = null;
      if (clip) {
        action = mixer.clipAction(clip);
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.reset();
        action.play();
      }
    }
    if (action) {
      action.time = t;
      mixer.update(0);
    }
    Stage.updateWorld();
  }

  function makeEntry(clip, name, origin) {
    return {
      id: ++uid, src: clip, clip, name, origin, include: true, fps: 0,
      loop: !ONE_SHOT.test(name), start: 0, end: clip ? clip.duration : 0, travel: 0
    };
  }

  // The still pose used for models without clips.
  const STILL = { id: 0, src: null, clip: null, name: 'still', include: true, fps: 0, loop: false, start: 0, end: 0, travel: 0 };

  // Frame times for an entry: a looping clip leaves out the end (it equals the start);
  // a one-shot clip keeps both ends. Frames are spread evenly over the range, so `ms` can be a
  // little off 1000 / fps.
  function frameTimes(entry, fpsGlobal) {
    const fps = (entry && entry.fps) || fpsGlobal;
    if (!entry || !entry.clip) return { times: [0], ms: 1000 / fps, fps };
    const d = Math.max(0, entry.end - entry.start);
    if (d < 1e-6) return { times: [entry.start], ms: 1000 / fps, fps };
    const n = U.clamp(Math.round(d * fps), 1, 600);
    const times = [];
    if (entry.loop) {
      for (let i = 0; i < n; i++) times.push(entry.start + d * i / n);
      return { times, ms: 1000 * d / n, fps };
    }
    for (let i = 0; i <= n; i++) times.push(entry.start + d * i / n);
    return { times, ms: 1000 * d / n, fps };
  }

  // Whether a position track moves at all (exporters often key every bone's fixed offset).
  function moves(tr) {
    const v = tr.values;
    for (let c = 0; c < 3; c++) {
      let lo = Infinity, hi = -Infinity;
      for (let i = c; i < v.length; i += 3) { if (v[i] < lo) lo = v[i]; if (v[i] > hi) hi = v[i]; }
      if (hi - lo > 1e-6 * (1 + Math.abs(hi))) return true;
    }
    return false;
  }

  // The moving node closest to the top of the hierarchy: the hips (or root) bone of a skeleton,
  // or the root node of a rigid model.
  function findRoot(clip) {
    let best = null;
    clip.tracks.forEach((tr, index) => {
      const p = THREE.PropertyBinding.parseTrackName(tr.name);
      if (p.propertyName !== 'position' || p.objectName || !moves(tr)) return;
      const node = THREE.PropertyBinding.findNode(root, p.nodeName);
      if (!node || !node.parent) return;
      let depth = 0;
      for (let o = node; o && o !== root; o = o.parent) depth++;
      if (!best || depth < best.depth) best = { index, node, depth };
    });
    return best;
  }

  // Rebuilds entry.clip: the source clip, or with "in place" a copy whose root position track has
  // the straight-line travel between the range's start and end taken out (side-to-side sway and
  // up-and-down movement stay).
  function buildClip(entry, inPlace) {
    const old = entry.clip;
    entry.clip = entry.src;
    entry.travel = 0;
    if (entry.src && inPlace) {
      const info = findRoot(entry.src);
      if (info) {
        const A = new THREE.Vector3(), B = new THREE.Vector3();
        const tmp = { clip: entry.src };
        pose(tmp, entry.start);
        info.node.getWorldPosition(A);
        pose(tmp, entry.end);
        info.node.getWorldPosition(B);
        const d = B.sub(A);
        d.y = 0;
        const size = (ST.model && ST.model.info && ST.model.info.size) || 1;
        if (d.length() > 1e-4 * size) {
          const inv = new THREE.Matrix4().copy(info.node.parent.matrixWorld).invert();
          const local = d.clone().applyMatrix3(new THREE.Matrix3().setFromMatrix4(inv));
          const clip = entry.src.clone();
          const tr = clip.tracks[info.index];
          const span = Math.max(1e-6, entry.end - entry.start);
          for (let i = 0; i < tr.times.length; i++) {
            const f = U.clamp((tr.times[i] - entry.start) / span, 0, 1);
            tr.values[i * 3] -= local.x * f;
            tr.values[i * 3 + 1] -= local.y * f;
            tr.values[i * 3 + 2] -= local.z * f;
          }
          entry.clip = clip;
          entry.travel = d.length();
        }
      }
    }
    if (old && old !== entry.clip && old !== entry.src && mixer) {
      if (lastClip === old) { mixer.stopAllAction(); lastClip = undefined; action = null; }
      mixer.uncacheClip(old);
    }
  }

  function restPose() {
    if (!root) return;
    mixer.stopAllAction();
    restore();
    lastClip = null;
    action = null;
    Stage.updateWorld();
  }

  // How many of a clip's tracks find their node in the loaded model.
  function matchCount(clip, r) {
    let hit = 0;
    for (const tr of clip.tracks) {
      const p = THREE.PropertyBinding.parseTrackName(tr.name);
      if (THREE.PropertyBinding.findNode(r || root, p.nodeName)) hit++;
    }
    return hit;
  }

  return { attach, pose, restPose, makeEntry, STILL, frameTimes, buildClip, matchCount };
})();
