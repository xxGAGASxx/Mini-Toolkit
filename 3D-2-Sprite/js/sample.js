'use strict';
// The built-in sample: a blocky robot made of boxes on a node hierarchy, facing +Z with its feet
// at y = 0, and three clips (idle, walk with forward travel, attack). Its sword is in the right
// hand, so mirrored directions visibly swap hands.
const Sample = (() => {
  function build() {
    const mat = (hex, o) => new THREE.MeshStandardMaterial(Object.assign({ color: hex, roughness: 0.55, metalness: 0.05 }, o || {}));
    const M = {
      body: mat(0x3b7dd8),
      dark: mat(0x2b3242),
      head: mat(0xdfe3e8),
      visor: mat(0x161a22, { roughness: 0.25 }),
      eye: mat(0x67f0ff, { emissive: 0x67f0ff, emissiveIntensity: 1.4 }),
      core: mat(0xffb020, { emissive: 0xff9a00, emissiveIntensity: 1.0 }),
      red: mat(0xe5484d),
      blade: mat(0xd5dde8, { metalness: 0.6, roughness: 0.3 }),
      grip: mat(0x7a5230)
    };
    const node = (name, x = 0, y = 0, z = 0) => {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(x, y, z);
      return g;
    };
    const box = (parent, name, w, h, d, m, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.name = name;
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };

    const root = node('Robot');
    const hips = node('Hips', 0, 0.95, 0);
    root.add(hips);
    box(hips, 'Pelvis', 0.46, 0.18, 0.3, M.dark, 0, 0.02, 0);

    const torso = node('Torso', 0, 0.1, 0);
    hips.add(torso);
    box(torso, 'Chest', 0.62, 0.52, 0.38, M.body, 0, 0.3, 0);
    box(torso, 'Core', 0.2, 0.16, 0.05, M.core, 0, 0.34, 0.2);

    const head = node('Head', 0, 0.58, 0);
    torso.add(head);
    box(head, 'Skull', 0.44, 0.36, 0.38, M.head, 0, 0.2, 0);
    box(head, 'Visor', 0.36, 0.12, 0.04, M.visor, 0, 0.22, 0.19);
    box(head, 'EyeL', 0.07, 0.05, 0.02, M.eye, 0.08, 0.22, 0.215);
    box(head, 'EyeR', 0.07, 0.05, 0.02, M.eye, -0.08, 0.22, 0.215);
    box(head, 'Antenna', 0.03, 0.18, 0.03, M.dark, 0.12, 0.46, 0);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), M.red);
    ball.name = 'AntennaTip';
    ball.position.set(0.12, 0.57, 0);
    head.add(ball);

    // Facing +Z, the robot's left side is +X.
    const arm = (side, sx) => {
      const a = node('Arm' + side, 0.41 * sx, 0.5, 0);
      torso.add(a);
      box(a, 'UpperArm' + side, 0.16, 0.34, 0.16, M.dark, 0, -0.15, 0);
      const f = node('Forearm' + side, 0, -0.32, 0);
      a.add(f);
      box(f, 'LowerArm' + side, 0.15, 0.3, 0.15, M.body, 0, -0.14, 0);
      box(f, 'Hand' + side, 0.17, 0.12, 0.17, M.dark, 0, -0.33, 0);
      return f;
    };
    arm('L', 1);
    const foreR = arm('R', -1);
    const sword = node('Sword', 0, -0.36, 0.02);
    sword.rotation.x = 0.35;
    foreR.add(sword);
    box(sword, 'Grip', 0.05, 0.16, 0.05, M.grip, 0, 0.02, 0);
    box(sword, 'Guard', 0.05, 0.05, 0.24, M.dark, 0, -0.07, 0);
    box(sword, 'Blade', 0.03, 0.62, 0.09, M.blade, 0, -0.41, 0);

    const leg = (side, sx) => {
      const l = node('Leg' + side, 0.15 * sx, -0.04, 0);
      hips.add(l);
      box(l, 'Thigh' + side, 0.2, 0.42, 0.22, M.dark, 0, -0.2, 0);
      const s = node('Shin' + side, 0, -0.42, 0);
      l.add(s);
      box(s, 'LowerLeg' + side, 0.18, 0.36, 0.2, M.body, 0, -0.18, 0);
      box(s, 'Foot' + side, 0.2, 0.1, 0.32, M.dark, 0, -0.44, 0.05);
    };
    leg('L', 1);
    leg('R', -1);

    return { root, animations: [idle(), walk(), attack()] };
  }

  // Tracks sampled from functions of time.
  const e = new THREE.Euler(), q = new THREE.Quaternion();
  function sampled(name, duration, step, fns) {
    const times = [];
    for (let t = 0; t <= duration + 1e-9; t += step) times.push(+t.toFixed(5));
    if (times[times.length - 1] < duration) times.push(duration);
    const tracks = [];
    for (const [node, f] of Object.entries(fns.rot || {})) {
      const v = [];
      for (const t of times) { const [x, y, z] = f(t); q.setFromEuler(e.set(x, y, z)); v.push(q.x, q.y, q.z, q.w); }
      tracks.push(new THREE.QuaternionKeyframeTrack(node + '.quaternion', times, v));
    }
    for (const [node, f] of Object.entries(fns.pos || {})) {
      const v = [];
      for (const t of times) v.push(...f(t));
      tracks.push(new THREE.VectorKeyframeTrack(node + '.position', times, v));
    }
    return new THREE.AnimationClip(name, duration, tracks);
  }

  function idle() {
    const P = 2 * Math.PI / 2;
    return sampled('idle', 2, 1 / 24, {
      pos: { Hips: t => [0, 0.95 - 0.012 * (1 - Math.cos(P * t)), 0] },
      rot: {
        Torso: t => [0.03 * Math.sin(P * t), 0, 0],
        Head: t => [0.04 * Math.sin(P * t + 1), 0.18 * Math.sin(P * t * 0.5), 0],
        ArmL: t => [0.04 * Math.sin(P * t), 0, 0.09 + 0.03 * Math.sin(P * t)],
        ArmR: t => [0.04 * Math.sin(P * t), 0, -0.09 - 0.03 * Math.sin(P * t)],
        ForearmL: () => [-0.2, 0, 0],
        ForearmR: () => [-0.25, 0, 0]
      }
    });
  }

  function walk() {
    const P = 2 * Math.PI;
    return sampled('walk', 1, 1 / 24, {
      pos: {
        Robot: t => [0, 0, 1.4 * t],
        Hips: t => [0, 0.93 + 0.03 * Math.cos(2 * P * t), 0]
      },
      rot: {
        Torso: t => [0.06, 0.12 * Math.sin(P * t), 0],
        Head: t => [-0.04, -0.08 * Math.sin(P * t), 0],
        LegL: t => [-0.5 * Math.sin(P * t), 0, 0],
        LegR: t => [0.5 * Math.sin(P * t), 0, 0],
        ShinL: t => [0.1 + 0.7 * Math.max(0, Math.cos(P * t)), 0, 0],
        ShinR: t => [0.1 + 0.7 * Math.max(0, -Math.cos(P * t)), 0, 0],
        ArmL: t => [0.45 * Math.sin(P * t), 0, 0.08],
        ArmR: t => [-0.45 * Math.sin(P * t), 0, -0.08],
        ForearmL: () => [-0.35, 0, 0],
        ForearmR: () => [-0.35, 0, 0]
      }
    });
  }

  // Keyframes with smoothstep easing between them.
  function keyed(times, values) {
    return t => {
      let i = 0;
      while (i < times.length - 2 && t > times[i + 1]) i++;
      const a = times[i], b = times[i + 1];
      let u = U.clamp((t - a) / (b - a), 0, 1);
      u = u * u * (3 - 2 * u);
      return values[i].map((v, k) => v + (values[i + 1][k] - v) * u);
    };
  }

  function attack() {
    const T = [0, 0.3, 0.42, 0.6, 0.9];
    return sampled('attack', 0.9, 1 / 30, {
      pos: { Hips: keyed(T, [[0, 0.95, 0], [0, 0.95, -0.03], [0, 0.89, 0.06], [0, 0.9, 0.05], [0, 0.95, 0]]) },
      rot: {
        ArmR: keyed(T, [[0, 0, -0.08], [-2.7, 0, -0.3], [-0.4, 0, -0.1], [-0.5, 0, -0.1], [0, 0, -0.08]]),
        ForearmR: keyed(T, [[-0.2, 0, 0], [-0.6, 0, 0], [-0.05, 0, 0], [-0.1, 0, 0], [-0.2, 0, 0]]),
        Torso: keyed(T, [[0, 0, 0], [-0.05, 0.45, 0], [0.18, -0.35, 0], [0.12, -0.3, 0], [0, 0, 0]]),
        Head: keyed(T, [[0, 0, 0], [0.05, -0.25, 0], [0.1, 0.2, 0], [0.08, 0.18, 0], [0, 0, 0]]),
        ArmL: keyed(T, [[0, 0, 0.08], [0.35, 0, 0.25], [-0.3, 0, 0.15], [-0.2, 0, 0.12], [0, 0, 0.08]]),
        LegL: keyed(T, [[0, 0, 0], [0.05, 0, 0], [-0.45, 0, 0], [-0.4, 0, 0], [0, 0, 0]]),
        ShinL: keyed(T, [[0, 0, 0], [0.1, 0, 0], [0.4, 0, 0], [0.35, 0, 0], [0, 0, 0]]),
        LegR: keyed(T, [[0, 0, 0], [0.05, 0, 0], [0.3, 0, 0], [0.25, 0, 0], [0, 0, 0]]),
        ShinR: keyed(T, [[0, 0, 0], [0.05, 0, 0], [0.15, 0, 0], [0.12, 0, 0], [0, 0, 0]])
      }
    });
  }

  return { build };
})();
