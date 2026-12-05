'use strict';
// Directions, the sprite camera, and framing: measuring how far the model reaches over every
// frame of every direction, then choosing one scale and one pivot that fit them all.
//
// Angles are on the ground, counter-clockwise from screen-right: 0 = E (facing right),
// 90 = N (facing away from the camera), 180 = W, 270 = S (facing the camera).
const Cam = (() => {
  const DEG = Math.PI / 180;
  const NAMES16 = ['E', 'ENE', 'NE', 'NNE', 'N', 'NNW', 'NW', 'WNW', 'W', 'WSW', 'SW', 'SSW', 'S', 'SSE', 'SE', 'ESE'];
  const norm = a => ((a % 360) + 360) % 360;

  function dirName(angle) {
    const a = norm(angle);
    const i = Math.round(a / 22.5);
    if (Math.abs(a - i * 22.5) < 0.01) return NAMES16[i % 16];
    return 'A' + (Math.round(a * 10) / 10).toString().replace('.', '_');
  }

  // All directions in order. With "one side" the directions on the other half of the screen are
  // marked as mirrors of their partner (angle 180 - a), which must be rendered.
  function directions(cfg) {
    const n = Math.max(1, Math.round(cfg.dirCount));
    const sign = cfg.dirOrder === 'ccw' ? 1 : -1;
    const list = [];
    for (let k = 0; k < n; k++) {
      let angle = +norm(cfg.dirStart + sign * k * 360 / n).toFixed(4);
      if (angle >= 360) angle -= 360;
      list.push({ index: k, angle, name: dirName(angle), mirrorOf: -1, render: true });
    }
    if (cfg.oneSide && n > 1) {
      for (const d of list) {
        const c = Math.cos(d.angle * DEG);
        const other = cfg.side === 'right' ? c < -1e-6 : c > 1e-6;
        if (!other) continue;
        const want = norm(180 - d.angle);
        const p = list.find(q => Math.abs(norm(q.angle - want + 180) - 180) < 0.01);
        if (p) { d.mirrorOf = p.index; d.render = false; }
      }
    }
    return list;
  }

  // Turntable yaw that makes a +Z-facing model face `angle`.
  const yawOf = angle => (angle + 90) * DEG;

  // Camera orientation and position. Orthographic: on the axis through the pivot (the origin).
  // Perspective: `distance` model sizes from the model's middle.
  function place(cam, cfg, info) {
    const p = cfg.pitch * DEG;
    cam.rotation.set(-p, 0, 0);
    const back = new THREE.Vector3(0, Math.sin(p), Math.cos(p));
    if (cfg.projection === 'persp') {
      cam.position.set(0, info.centerY, 0).addScaledVector(back, cfg.distance * info.size);
    } else {
      cam.position.copy(back).multiplyScalar(info.reach * 4 + info.size);
    }
    cam.updateMatrixWorld(true);
    return cam;
  }

  // Where the pivot lands on the image plane (0, 0 for orthographic).
  function pivotUV(cam, cfg) {
    if (cfg.projection !== 'persp') return [0, 0];
    const v = new THREE.Vector3(0, 0, 0).applyMatrix4(cam.matrixWorldInverse);
    return [v.x / -v.z, v.y / -v.z];
  }

  // The camera for a sprite: `fit.scale` pixels per image-plane unit, pivot at (px, py)
  // pixels from the frame's top-left corner.
  function spriteCamera(cfg, fit, info) {
    const W = cfg.cellW, H = cfg.cellH, s = fit.scale, px = fit.px, py = fit.py;
    if (cfg.projection !== 'persp') {
      const c = place(Stage.orthoCam, cfg, info);
      c.left = -px / s;
      c.right = (W - px) / s;
      c.top = py / s;
      c.bottom = -(H - py) / s;
      c.near = 0;
      c.far = info.reach * 8 + info.size * 2;
      c.updateProjectionMatrix();
      return c;
    }
    const c = place(Stage.perspCam, cfg, info);
    const [u0, v0] = pivotUV(c, cfg);
    const D = cfg.distance * info.size;
    const n = Math.max(info.size * 0.01, D - info.reach * 2.5);
    const f = D + info.reach * 3;
    c.projectionMatrix.makePerspective(n * (u0 - px / s), n * (u0 + (W - px) / s), n * (v0 + py / s), n * (v0 - (H - py) / s), n, f);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    return c;
  }

  // ---- vertex sampler: the model's vertices in world space for the current pose ----
  // Positions are deduplicated; very heavy models are thinned on a voxel grid and `err` says how
  // far a dropped vertex can be from a kept one. Morph targets are not applied.
  const BUDGET = 40000;

  function buildSampler(root) {
    root.updateMatrixWorld(true);
    const list = [];
    let total = 0;
    root.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      const g = o.geometry, pa = g.attributes.position;
      const skinned = !!(o.isSkinnedMesh && o.skeleton && g.attributes.skinIndex && g.attributes.skinWeight);
      const bind = skinned ? o.bindMatrix : null;
      const seen = new Map();
      const keep = [];
      const v = new THREE.Vector3();
      for (let i = 0; i < pa.count; i++) {
        const k = pa.getX(i) + ',' + pa.getY(i) + ',' + pa.getZ(i);
        if (seen.has(k)) continue;
        seen.set(k, 1);
        keep.push(i);
      }
      const n = keep.length;
      const pos = new Float32Array(n * 3);
      const si = skinned ? new Uint16Array(n * 4) : null;
      const sw = skinned ? new Float32Array(n * 4) : null;
      keep.forEach((i, j) => {
        v.fromBufferAttribute(pa, i);
        if (bind) v.applyMatrix4(bind);
        pos[j * 3] = v.x; pos[j * 3 + 1] = v.y; pos[j * 3 + 2] = v.z;
        if (skinned) {
          for (let c = 0; c < 4; c++) {
            si[j * 4 + c] = g.attributes.skinIndex.getComponent(i, c);
            sw[j * 4 + c] = g.attributes.skinWeight.getComponent(i, c);
          }
        }
      });
      list.push({ mesh: o, skinned, n, pos, si, sw, err: 0 });
      total += n;
    });
    let err = 0;
    if (total > BUDGET) {
      for (const m of list) {
        const target = Math.max(64, Math.round(BUDGET * m.n / total));
        if (m.n <= target) continue;
        const box = new THREE.Box3();
        for (let i = 0; i < m.n; i++) box.expandByPoint(new THREE.Vector3(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]));
        const sz = box.getSize(new THREE.Vector3());
        let cell = Math.cbrt(Math.max(sz.x * sz.y * sz.z, 1e-12) / target) || sz.length() / 50;
        let picked = null;
        for (let it = 0; it < 8; it++) {
          const grid = new Map();
          for (let i = 0; i < m.n; i++) {
            const k = Math.floor((m.pos[i * 3] - box.min.x) / cell) + ',' + Math.floor((m.pos[i * 3 + 1] - box.min.y) / cell) + ',' + Math.floor((m.pos[i * 3 + 2] - box.min.z) / cell);
            if (!grid.has(k)) grid.set(k, i);
          }
          picked = [...grid.values()];
          if (picked.length <= target * 1.3) break;
          cell *= 1.35;
        }
        const pos = new Float32Array(picked.length * 3);
        const si = m.skinned ? new Uint16Array(picked.length * 4) : null;
        const sw = m.skinned ? new Float32Array(picked.length * 4) : null;
        picked.forEach((i, j) => {
          pos.set(m.pos.subarray(i * 3, i * 3 + 3), j * 3);
          if (m.skinned) { si.set(m.si.subarray(i * 4, i * 4 + 4), j * 4); sw.set(m.sw.subarray(i * 4, i * 4 + 4), j * 4); }
        });
        const scale = m.skinned ? 1 : m.mesh.matrixWorld.getMaxScaleOnAxis();
        m.err = Math.sqrt(3) * cell * scale;
        err = Math.max(err, m.err);
        m.pos = pos; m.si = si; m.sw = sw; m.n = picked.length;
      }
    }
    return { meshes: list, count: list.reduce((s, m) => s + m.n, 0), err };
  }

  function shown(o) {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  }

  // Writes world positions (x, y, z triples) of the posed model into `out`. Returns the count.
  const tmpM = new THREE.Matrix4();
  function samplePoints(S, out) {
    let k = 0;
    for (const m of S.meshes) {
      const mesh = m.mesh;
      if (!shown(mesh)) continue;
      const P = m.pos;
      if (m.skinned) {
        mesh.skeleton.update();
        const bm = mesh.skeleton.boneMatrices;
        const e = tmpM.multiplyMatrices(mesh.matrixWorld, mesh.bindMatrixInverse).elements;
        for (let i = 0; i < m.n; i++) {
          const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
          let sx = 0, sy = 0, sz = 0;
          for (let j = 0; j < 4; j++) {
            const w = m.sw[i * 4 + j];
            if (w === 0) continue;
            const b = m.si[i * 4 + j] * 16;
            sx += w * (bm[b] * x + bm[b + 4] * y + bm[b + 8] * z + bm[b + 12]);
            sy += w * (bm[b + 1] * x + bm[b + 5] * y + bm[b + 9] * z + bm[b + 13]);
            sz += w * (bm[b + 2] * x + bm[b + 6] * y + bm[b + 10] * z + bm[b + 14]);
          }
          out[k++] = e[0] * sx + e[4] * sy + e[8] * sz + e[12];
          out[k++] = e[1] * sx + e[5] * sy + e[9] * sz + e[13];
          out[k++] = e[2] * sx + e[6] * sy + e[10] * sz + e[14];
        }
      } else {
        const e = mesh.matrixWorld.elements;
        for (let i = 0; i < m.n; i++) {
          const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
          out[k++] = e[0] * x + e[4] * y + e[8] * z + e[12];
          out[k++] = e[1] * x + e[5] * y + e[9] * z + e[13];
          out[k++] = e[2] * x + e[6] * y + e[10] * z + e[14];
        }
      }
    }
    return k / 3;
  }

  // Bounding box (turntable space) of the current pose with the turntable at 0.
  function poseBox(S) {
    Stage.setTurn(0);
    Stage.updateWorld();
    const pts = new Float32Array(S.count * 3);
    const n = samplePoints(S, pts);
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) box.expandByPoint(v.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]));
    return box;
  }

  // Extent of the model over every frame of `entries` in every rendered direction, in image-plane
  // units relative to the pivot (x right, y up). Also how far it reaches from the origin.
  // Returns null if `cancelled()` turns true on the way.
  async function measure(cfg, info, entries, cancelled, onProgress) {
    const S = ST.model.sampler;
    const dirs = ST.dirs.filter(d => d.render);
    const cam = place(cfg.projection === 'persp' ? Stage.perspCam : Stage.orthoCam, cfg, info);
    const persp = cfg.projection === 'persp';
    const [u0, v0] = pivotUV(cam, cfg);
    const V = cam.matrixWorldInverse.elements;
    const mats = dirs.map(d => new THREE.Matrix4().multiplyMatrices(cam.matrixWorldInverse, new THREE.Matrix4().makeRotationY(yawOf(d.angle))).elements.slice());
    const yaws = dirs.map(d => [Math.cos(yawOf(d.angle)), Math.sin(yawOf(d.angle))]);
    const shadow = cfg.shadow !== 'off';
    const L = Stage.lightDir(cfg.lightAz, Math.max(cfg.lightEl, 3)).negate(); // travel direction, L.y < 0
    const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    let reach = 0;
    const pts = new Float32Array(S.count * 3);
    const add = (xc, yc, zc) => {
      let u = xc, v = yc;
      if (persp) { const d = Math.max(-zc, 1e-6); u = xc / d - u0; v = yc / d - v0; }
      if (u < b.x0) b.x0 = u;
      if (u > b.x1) b.x1 = u;
      if (v < b.y0) b.y0 = v;
      if (v > b.y1) b.y1 = v;
    };
    const poses = [];
    for (const e of entries) for (const t of Anim.frameTimes(e, cfg.fps).times) poses.push([e, t]);
    let t0 = performance.now();
    for (let pi = 0; pi < poses.length; pi++) {
      Stage.setTurn(0);
      Anim.pose(poses[pi][0], poses[pi][1]);
      const n = samplePoints(S, pts);
      for (let i = 0; i < n; i++) {
        const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2];
        const r = x * x + y * y + z * z;
        if (r > reach) reach = r;
      }
      for (let di = 0; di < mats.length; di++) {
        const e = mats[di];
        for (let i = 0; i < n; i++) {
          const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2];
          add(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
        }
        if (shadow) {
          // Where each point's shadow lands on the ground, for this direction's turn.
          const [c, s] = yaws[di];
          for (let i = 0; i < n; i++) {
            const y = pts[i * 3 + 1];
            if (y <= 0) continue;
            const x = pts[i * 3], z = pts[i * 3 + 2];
            const wx = c * x + s * z - L.x * y / L.y, wz = -s * x + c * z - L.z * y / L.y;
            add(V[0] * wx + V[8] * wz + V[12], V[1] * wx + V[9] * wz + V[13], V[2] * wx + V[10] * wz + V[14]);
          }
        }
      }
      if (performance.now() - t0 > 24) {
        if (onProgress) onProgress((pi + 1) / poses.length);
        await U.tick();
        if (cancelled()) return null;
        t0 = performance.now();
      }
    }
    if (!isFinite(b.x0)) Object.assign(b, { x0: -0.5, x1: 0.5, y0: 0, y1: 1 });
    // Thinned vertices: widen by the largest possible miss (image-plane units, approximately).
    const errUV = persp ? S.err / Math.max(cfg.distance * info.size, 1e-6) : S.err;
    b.x0 -= errUV; b.x1 += errUV; b.y0 -= errUV; b.y1 += errUV;
    b.reach = Math.sqrt(reach);
    b.poses = poses.length;
    return b;
  }

  // Extra pixels kept clear around the sprite: the margin, the outline and a soft shadow edge.
  function margin(cfg) {
    return cfg.margin + (cfg.mode === 'pixel' && cfg.outline === 'outer' ? 1 : 0) + (cfg.shadow !== 'off' && cfg.mode === 'smooth' ? 1 : 0);
  }

  // The largest scale that fits the bounds in the frame with the pivot centered horizontally
  // (so flipped sprites keep their pivot), feet at the bottom or the whole sprite centered.
  function fitFrom(b, cfg) {
    const W = cfg.cellW, H = cfg.cellH, m = margin(cfg);
    const ext = Math.max(-b.x0, b.x1, 1e-9);
    const sx = (W / 2 - m) / ext;
    const sy = (H - 2 * m) / Math.max(b.y1 - b.y0, 1e-9);
    const s = Math.max(1e-6, Math.min(sx, sy) * 0.999);
    const px = W / 2;
    const py = cfg.fitAlign === 'center' ? Math.round(H / 2 + (b.y1 + b.y0) / 2 * s) : Math.floor(H - m + b.y0 * s);
    return { scale: +s.toPrecision(6), px, py };
  }

  // Which frame edges the sprite crosses at a given framing (pixels outside on each side).
  function crop(b, fit, cfg) {
    const s = fit.scale;
    const l = fit.px + b.x0 * s, r = fit.px + b.x1 * s, t = fit.py - b.y1 * s, btm = fit.py - b.y0 * s;
    return {
      left: Math.max(0, -l), right: Math.max(0, r - cfg.cellW), top: Math.max(0, -t), bottom: Math.max(0, btm - cfg.cellH),
      w: r - l, h: btm - t
    };
  }

  return { directions, dirName, yawOf, spriteCamera, buildSampler, poseBox, measure, fitFrom, crop, margin };
})();
