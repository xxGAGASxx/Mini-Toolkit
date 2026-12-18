'use strict';
// A small procedural box truck, so the tool opens in a working state.

var GA = GA || {};

GA.sample = (() => {
  function buildSampleTruck() {
    const root = new THREE.Group();
    root.name = 'Truck';

    const mat = (name, color) => {
      const m = new THREE.MeshStandardMaterial({ color });
      m.name = name;
      return m;
    };
    const M = {
      cargo: mat('Cargo box', 0x9a8f4a),
      roof: mat('Box roof', 0xd9cf7c),
      trim: mat('Trim', 0x8a8d94),
      cab: mat('Cab', 0x3f8fd0),
      glass: mat('Glass', 0xa9c8ea),
      chassis: mat('Chassis', 0x3b3d44),
      tyre: mat('Tyres', 0x5a4f48),
      hub: mat('Hubs', 0xc9cbd1),
      lamp: mat('Lamps', 0xf2a53a),
    };

    const add = (name, geometry, material, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.position.set(x, y, z);
      root.add(mesh);
      return mesh;
    };
    const box = (x0, x1, y0, y1, halfZ) => {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, halfZ * 2);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
      return g;
    };

    add('Chassis', box(-2.9, 2.7, 0.55, 0.78, 0.5), M.chassis);
    add('Cargo box', box(-3.0, 0.3, 0.86, 2.9, 1.05), M.cargo);
    add('Box roof', box(-3.06, 0.36, 2.9, 3.0, 1.11), M.roof);
    add('Box rail', box(-3.04, 0.34, 0.76, 0.86, 1.09), M.trim);

    // Cab and hood: one side profile extruded across the width.
    const profile = new THREE.Shape();
    profile.moveTo(0.45, 0.78);
    profile.lineTo(0.45, 2.3);
    profile.lineTo(1.35, 2.3);
    profile.lineTo(1.72, 1.55);
    profile.lineTo(2.78, 1.4);
    profile.lineTo(2.92, 0.78);
    profile.closePath();
    const cab = new THREE.ExtrudeGeometry(profile, { depth: 1.9, bevelEnabled: false });
    cab.translate(0, 0, -0.95);
    add('Cab', cab, M.cab);

    for (const side of [-1, 1]) {
      add('Side window', box(0.62, 1.22, 1.62, 2.12, 0.012), M.glass, 0, 0, side * 0.955);
      add('Headlamp', box(2.86, 2.94, 0.95, 1.12, 0.14), M.lamp, 0, 0, side * 0.7);
      add('Tail lamp', box(-3.03, -2.99, 0.92, 1.04, 0.1), M.lamp, 0, 0, side * 0.85);
    }
    const windshield = add('Windshield', new THREE.BoxGeometry(0.03, 0.66, 1.66), M.glass, 1.546, 1.93, 0);
    windshield.rotation.z = Math.atan2(0.37, 0.75);

    add('Bumper', box(2.84, 3.02, 0.52, 0.8, 1.02), M.trim);

    const tank = new THREE.CylinderGeometry(0.26, 0.26, 0.95, 10);
    tank.rotateZ(Math.PI / 2);
    add('Fuel tank', tank, M.chassis, -0.45, 0.5, 0.78);

    const tyre = new THREE.CylinderGeometry(0.56, 0.56, 0.42, 14);
    tyre.rotateX(Math.PI / 2);
    const hub = new THREE.CylinderGeometry(0.3, 0.26, 0.46, 10);
    hub.rotateX(Math.PI / 2);
    for (const [x, label] of [[2.0, 'Front'], [-1.9, 'Rear']]) {
      for (const side of [-1, 1]) {
        const wheel = new THREE.Group();
        wheel.name = `${label} wheel ${side < 0 ? 'L' : 'R'}`;
        wheel.position.set(x, 0.56, side * 0.92);
        wheel.rotation.y = side < 0 ? Math.PI : 0;
        const t = new THREE.Mesh(tyre, M.tyre);
        t.name = 'Tyre';
        const h = new THREE.Mesh(hub, M.hub);
        h.name = 'Hub';
        wheel.add(t, h);
        root.add(wheel);
      }
    }
    return root;
  }

  return {
    buildSampleTruck,
  };
})();
