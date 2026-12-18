'use strict';
/* ================= more library items ================= */
// outline in the front (x, y) plane, extruded along z and centred on it
function extXY(pts, depth) {
  const sh = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
  return new T.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -depth / 2);
}
// outline in the ground (x, z) plane, extruded upward from y = 0
function extUp(pts, h) {
  const sh = new T.Shape(pts.map(p => new T.Vector2(p[0], -p[1])));
  return new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
}
// points on an ellipse arc, from angle a0 to a1 (radians), both ends included
function arcPts(cx, cy, rx, ry, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  return out;
}
// a small round base under a floating pickup
const pedestal = b => b.cyl(.36, .36, .04, 0, 0, 0, .45, 24);

/* ---- primitives ---- */
def('arch', 'Primitives', 'Arch', {
  params: { width: 4, height: 4, depth: 1, thickness: .8 },
  schema: [N('width', 'Width', 1, 40, .1), N('height', 'Height', 1, 40, .1), N('depth', 'Depth', .1, 20, .1), N('thickness', 'Thickness', .1, 10, .05)],
  geo: p => {
    const w = p.width, h = p.height, t = clamp(p.thickness, .05, Math.min(w / 2 - .1, h - .1));
    const rx = w / 2 - t, ry = Math.min(rx, h - t), spring = h - t - ry, raised = spring > .001;
    const pts = [[-w / 2, 0], ...(raised ? [[-rx, 0]] : []), ...arcPts(0, spring, rx, ry, Math.PI, 0, 32), ...(raised ? [[rx, 0]] : []), [w / 2, 0], [w / 2, h], [-w / 2, h]];
    return B().add(extXY(pts, p.depth));
  }
});
def('torus', 'Primitives', 'Torus', {
  params: { tube: .3 }, schema: [N('tube', 'Tube radius', .05, .9, .05)],
  geo: p => { const t = clamp(p.tube, .05, .9); return B().add(new T.TorusGeometry(1, t, 16, 48).rotateX(Math.PI / 2).translate(0, t, 0)); }
});
def('halfcyl', 'Primitives', 'Half cylinder', { geo: () => B().add(prism(arcPts(0, 0, 1, 1, 0, Math.PI, 28), 2)) });
def('dome', 'Primitives', 'Dome', {
  geo: () => B().add(new T.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2)).add(new T.CircleGeometry(1, 32).rotateX(Math.PI / 2))
});
def('triprism', 'Primitives', 'Triangle prism', { geo: () => B().add(prism([[-1, 0], [1, 0], [0, 1.73]], 2)) });
def('lblock', 'Primitives', 'L-block', {
  params: { armX: 4, armZ: 4, thickness: 1, height: 2 },
  schema: [N('armX', 'Arm length X', .5, 60, .5), N('armZ', 'Arm length Z', .5, 60, .5), N('thickness', 'Thickness', .1, 20, .1), N('height', 'Height', .1, 40, .1)],
  geo: p => {
    const t = Math.min(p.thickness, p.armX - .05, p.armZ - .05);
    return B().box(p.armX, p.height, t, 0, 0, -p.armZ / 2 + t / 2).box(t, p.height, p.armZ - t, -p.armX / 2 + t / 2, 0, t / 2);
  }
});

/* ---- props ---- */
def('container', 'Props', 'Container 20 ft', {
  color: '#b3563c', pattern: 'none', params: { length: 6.06 }, schema: [N('length', 'Length', 2, 20, .01)],
  geo: p => {
    const L = p.length, W = 2.44, H = 2.59, b = B();
    b.box(L - .1, H - .1, W - .1, 0, .05, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(.16, H, .16, x * (L / 2 - .08), 0, z * (W / 2 - .08), .75);
    for (const y of [0, H - .14]) {
      for (const z of [-1, 1]) b.box(L, .14, .16, 0, y, z * (W / 2 - .08), .75);
      for (const x of [-1, 1]) b.box(.16, .14, W, x * (L / 2 - .08), y, 0, .75);
    }
    const n = Math.max(2, Math.floor((L - .4) / .55));
    for (let i = 0; i <= n; i++) { const x = -L / 2 + .2 + (L - .4) * i / n; for (const z of [-1, 1]) b.box(.12, H - .3, .05, x, .15, z * (W / 2 - .03), .85); }
    for (const z of [-.75, -.3, .3, .75]) b.box(.05, H - .4, .05, L / 2 - .02, .2, z, .6);
    return b;
  }
});
preset('container', 'Props', 'Container 40 ft', { name: 'Container 40 ft', color: '#4f7aa0', params: { length: 12.19 } });
def('pallet', 'Props', 'Pallet', {
  color: '#b59a6c', pattern: 'none',
  geo: () => {
    const b = B();
    for (const z of [-.45, 0, .45]) { b.box(1.2, .022, .1, 0, 0, z, .8); for (const x of [-.55, 0, .55]) b.box(.1, .078, .1, x, .022, z, .7); }
    for (const x of [-.55, 0, .55]) b.box(.1, .022, 1, x, .1, 0, .85);
    for (let i = 0; i < 7; i++) b.box(1.2, .022, .1, 0, .122, -.45 + i * .15);
    return b;
  }
});
def('table', 'Props', 'Table', {
  color: '#b59a6c', pattern: 'none',
  geo: () => { const b = B().box(1.6, .05, .9, 0, .7, 0); for (const x of [-.74, .74]) for (const z of [-.39, .39]) b.box(.06, .7, .06, x, 0, z, .75); return b; }
});
def('chair', 'Props', 'Chair', {
  color: '#b59a6c', pattern: 'none',
  geo: () => {
    const b = B().box(.46, .05, .44, 0, .43, 0);
    for (const x of [-.2, .2]) { b.box(.04, .43, .04, x, 0, .19, .75); b.box(.04, .92, .04, x, 0, -.2, .75); }
    return b.box(.44, .32, .03, 0, .58, -.2, .9);
  }
});
def('shelf', 'Props', 'Shelf', {
  color: '#7d8189', pattern: 'none',
  geo: () => {
    const b = B();
    for (const x of [-.97, .97]) for (const z of [-.27, .27]) b.box(.06, 2.2, .06, x, 0, z, .7);
    for (const y of [.1, .75, 1.4, 2.05]) b.box(2, .04, .6, 0, y, 0);
    return b;
  }
});
def('locker', 'Props', 'Lockers', {
  color: '#6f8aa0', pattern: 'none',
  geo: () => {
    const b = B().box(1.5, 1.9, .45, 0, 0, 0);
    for (const x of [-.5, 0, .5]) {
      b.box(.46, 1.8, .02, x, .05, .235, .88);
      for (const y of [1.55, 1.62, 1.69]) b.box(.26, .025, .01, x, y, .25, .45);
      b.box(.03, .14, .03, x + .17, .95, .255, .5);
    }
    return b;
  }
});
def('dumpster', 'Props', 'Dumpster', {
  color: '#4f7a52', pattern: 'none',
  geo: () => {
    const b = B().add(prism([[-.55, .15], [.55, .15], [.7, 1.2], [-.6, 1.2]], 1.9)).add(prism([[-.64, 1.2], [.74, 1.2], [.74, 1.26], [-.64, 1.31]], 1.96), .8);
    for (const x of [-.75, .75]) for (const z of [-.4, .4]) b.cylX(.08, .05, x, .08, z, .35, 12);
    for (const x of [-1, 1]) b.box(.08, .2, .5, x * .98, .55, 0, .7);
    return b;
  }
});
def('tires', 'Props', 'Tire stack', {
  color: '#3f4246', pattern: 'none',
  geo: () => { const b = B(); for (let i = 0; i < 4; i++) b.add(new T.TorusGeometry(.3, .13, 10, 28).rotateX(Math.PI / 2).translate(0, .13 + i * .25, 0), i % 2 ? .85 : 1); return b; }
});
def('spool', 'Props', 'Cable spool', {
  color: '#b59a6c', pattern: 'none',
  geo: () => B().cylX(.75, .07, -.45, .75, 0, 1, 28).cylX(.75, .07, .45, .75, 0, 1, 28).cylX(.55, .83, 0, .75, 0, .45, 24)
});
def('generator', 'Props', 'Generator', {
  color: '#d9b23c', pattern: 'none',
  geo: () => B().box(1.5, .12, .9, 0, 0, 0, .55).box(1.3, .8, .8, 0, .12, 0).box(.04, .6, .6, .66, .22, 0, .45)
    .box(.4, .3, .04, -.3, .5, .41, .5).cyl(.05, .05, .5, .45, .92, -.25, .5, 10).cyl(.09, .09, .05, -.35, .92, 0, .6, 14)
});
def('lamppost', 'Props', 'Lamp post', {
  color: '#7d8189', pattern: 'none',
  geo: () => B().cyl(.18, .22, .3, 0, 0, 0, .8).cyl(.07, .09, 5.2, 0, .3, 0, 1, 12).box(.08, .08, 1.4, 0, 5.3, .6).box(.36, .14, .62, 0, 5.18, 1.28, .9).box(.28, .02, .5, 0, 5.16, 1.28, 1.5)
});
def('sign', 'Props', 'Sign', {
  color: '#c3c6cb', pattern: 'none',
  geo: () => B().cyl(.04, .04, 2.4, -.45, 0, 0, .5, 10).cyl(.04, .04, 2.4, .45, 0, 0, .5, 10).box(1.3, .8, .05, 0, 1.55, .06)
});
def('trafficcone', 'Props', 'Traffic cone', {
  color: '#ff7a1a', pattern: 'none',
  geo: () => B().box(.42, .03, .42, 0, 0, 0, .55).add(new T.ConeGeometry(.16, .7, 20).translate(0, .38, 0))
    .add(new T.CylinderGeometry(.098, .122, .12, 20, 1, true).translate(0, .38, 0), 1.6)
});
def('bench', 'Props', 'Bench', {
  color: '#b59a6c', pattern: 'none',
  geo: () => {
    const b = B();
    for (const x of [-.8, .8]) { b.box(.06, .45, .45, x, 0, 0, .5); b.box(.06, .4, .06, x, .45, -.22, .5); }
    for (const z of [-.15, 0, .15]) b.box(1.8, .04, .12, 0, .45, z);
    for (const y of [.62, .76]) b.box(1.8, .1, .03, 0, y, -.24);
    return b;
  }
});
def('health', 'Props', 'Health pickup', {
  color: '#e0564a', pattern: 'none',
  geo: () => pedestal(B()).box(.5, .32, .32, 0, .3, 0).box(.22, .07, .02, 0, .425, .165, .35).box(.07, .22, .02, 0, .35, .165, .35).box(.22, .02, .07, 0, .62, 0, .35).box(.07, .02, .22, 0, .62, 0, .35)
});
def('ammo', 'Props', 'Ammo pickup', {
  color: '#7f9a52', pattern: 'none',
  geo: () => {
    const b = pedestal(B()).box(.5, .28, .3, 0, .3, 0).box(.52, .03, .32, 0, .5, 0, .75);
    for (const x of [-.12, 0, .12]) b.cyl(.035, .035, .1, x, .58, 0, 1.3, 10).add(new T.ConeGeometry(.035, .07, 10).translate(x, .715, 0), 1.3);
    return b;
  }
});
def('weapon', 'Props', 'Weapon pickup', {
  color: '#8d9299', pattern: 'none',
  geo: () => pedestal(B()).box(.5, .12, .06, 0, .45, 0).cylX(.022, .45, .47, .5, 0, .6, 10).box(.28, .14, .05, -.38, .41, 0, .75)
    .box(.07, .18, .05, .06, .3, 0, .6).box(.05, .13, .05, -.12, .33, 0, .6).box(.2, .05, .04, .05, .58, 0, .5)
});
def('key', 'Props', 'Key pickup', {
  color: '#ffd23b', pattern: 'none',
  geo: () => pedestal(B()).add(new T.TorusGeometry(.12, .035, 10, 24).translate(-.24, .5, 0)).box(.42, .05, .05, .06, .475, 0)
    .box(.05, .1, .05, .16, .38, 0).box(.05, .07, .05, .24, .41, 0)
});
preset('barrel', 'Props', 'Explosive barrel', { name: 'Explosive barrel', color: '#cf3a2c' });

/* ---- characters (they face +Z) ---- */
def('turret', 'Characters', 'Turret', {
  color: '#e0564a', pattern: 'none',
  geo: () => B().cyl(.55, .65, .25, 0, 0, 0, .55, 20).cyl(.14, .14, .75, 0, .25, 0, .7, 12).box(.7, .5, .8, 0, .95, -.05)
    .cylZ(.05, 1.1, -.14, 1.2, .85, .6, 12).cylZ(.05, 1.1, .14, 1.2, .85, .6, 12).box(.9, .55, .06, 0, .92, .38, .82).box(.16, .08, .04, 0, 1.36, .42, .3)
});
def('drone', 'Characters', 'Drone', {
  color: '#e0564a', pattern: 'none',
  geo: () => {
    const y = 1.8, b = B().cyl(.34, .34, .01, 0, 0, 0, .4, 24).box(.5, .16, .5, 0, y, 0);
    for (const a of [1, -1]) b.add(new T.BoxGeometry(1.3, .05, .07).rotateY(a * Math.PI / 4).translate(0, y + .1, 0), .75);
    for (const x of [-.46, .46]) for (const z of [-.46, .46]) { b.cyl(.27, .27, .015, x, y + .16, z, .5, 24).cyl(.035, .035, .06, x, y + .1, z, .6, 8); b.box(.03, .22, .03, x * .45, y - .22, z * .45, .6); }
    return b.sph(.09, 0, y + .02, .27, .3);
  }
});
def('creature', 'Characters', 'Creature', {
  color: '#b8653c', pattern: 'none',
  geo: () => {
    const b = B().add(new T.CapsuleGeometry(.32, .9, 6, 16).rotateX(Math.PI / 2).translate(0, .85, -.05));
    for (const x of [-.2, .2]) for (const z of [-.5, .45]) b.cyl(.06, .09, .78, x, 0, z, .85, 10);
    b.box(.38, .36, .48, 0, .9, .82).box(.24, .18, .3, 0, .9, 1.16, .9).box(.3, .06, .04, 0, 1.12, 1.07, .3);
    for (const x of [-.12, .12]) b.add(new T.ConeGeometry(.06, .18, 8).translate(x, 1.35, .74), .85);
    return b.add(new T.CylinderGeometry(.04, .09, .7, 8).rotateX(-1).translate(0, 1.05, -.95), .9);
  }
});

/* ---- vehicles (front is +Z) ---- */
def('helicopter', 'Vehicles', 'Helicopter', {
  color: '#8d9299', pattern: 'none',
  geo: () => {
    const b = B().add(new T.CapsuleGeometry(1.05, 3.2, 8, 20).rotateX(Math.PI / 2).translate(0, 1.6, .6))
      .add(new T.SphereGeometry(.9, 20, 12).scale(1, .75, 1.15).translate(0, 1.95, 2.35), .45)
      .add(new T.CylinderGeometry(.42, .16, 5.2, 12).rotateX(Math.PI / 2).translate(0, 1.95, -4.4))
      .box(.08, 1.3, .9, 0, 1.9, -6.9, .85).box(1.6, .06, .45, 0, 1.95, -6.2, .85)
      .add(new T.CylinderGeometry(.75, .75, .03, 20).rotateZ(Math.PI / 2).translate(.18, 2.35, -6.9), .5)
      .cyl(.12, .12, .5, 0, 2.6, .4, .6, 10);
    for (const a of [1, -1]) b.add(new T.BoxGeometry(11, .04, .3).rotateY(a * Math.PI / 4).translate(0, 3.12, .4), .5);
    for (const x of [-.95, .95]) { b.cylZ(.06, 4.2, x, .06, .6, .55, 8); for (const z of [-.5, 1.6]) b.box(.07, .5, .07, x * .9, .08, z, .55); }
    return b;
  }
});
def('boat', 'Vehicles', 'Boat', {
  color: '#c3c6cb', pattern: 'none',
  geo: () => B().add(extUp([[-1.2, -3], [1.2, -3], [1.25, .6], [.8, 2.6], [0, 3.6], [-.8, 2.6], [-1.25, .6]], .9))
    .add(extUp([[-1, -2.8], [1, -2.8], [1.05, .5], [.65, 2.4], [0, 3.2], [-.65, 2.4], [-1.05, .5]], .02).translate(0, .9, 0), .8)
    .box(1.5, .9, 1.4, 0, .9, -.7, .9).add(new T.BoxGeometry(1.7, .55, .05).rotateX(-.5).translate(0, 1.15, .35), .45)
    .box(.4, .9, .35, 0, .25, -3.15, .5).box(.46, .42, .48, 0, 1.05, -3.15, .6)
});
def('motorbike', 'Vehicles', 'Motorbike', {
  color: '#8d9299', pattern: 'none',
  geo: () => {
    const b = B().cylX(.33, .14, 0, .33, .72, .35, 22).cylX(.33, .16, 0, .33, -.72, .35, 22)
      .box(.28, .35, .8, 0, .3, -.05, .6).box(.3, .22, .5, 0, .72, .25).box(.3, .1, .7, 0, .74, -.38, .55)
      .box(.2, .06, .45, 0, .66, -.78, .8).box(.7, .04, .04, 0, 1.02, .5, .5).sph(.08, 0, .92, .66, 1.3).cylZ(.05, .6, .18, .38, -.45, .5, 10);
    for (const x of [-.1, .1]) b.add(new T.BoxGeometry(.05, .75, .05).rotateX(-.25).translate(x, .68, .62), .6);
    return b;
  }
});
def('wagon', 'Vehicles', 'Train wagon', {
  color: '#9a5a3c', pattern: 'none',
  geo: () => {
    const b = B().box(2.9, .25, 14, 0, 1, 0, .55).box(3, 2.8, 13.6, 0, 1.25, 0).box(3.1, .12, 13.8, 0, 4.05, 0, .85);
    for (const s of [-1, 1]) {
      b.box(.04, 2.4, 2.6, s * 1.52, 1.4, 0, .8).box(.06, .06, 5.6, s * 1.53, 3.85, 0, .5);
      for (let z = -6.2; z <= 6.21; z += 1.24) if (Math.abs(z) > 1.6) b.box(.06, 2.8, .1, s * 1.52, 1.25, z, .85);
    }
    for (const z of [-5, 5]) {
      b.box(2.2, .4, 2.6, 0, .45, z, .45);
      for (const dz of [-.85, .85]) for (const x of [-.75, .75]) b.cylX(.45, .14, x, .45, z + dz, .35, 18);
    }
    for (const z of [-7.1, 7.1]) b.box(.3, .25, .5, 0, .85, z, .4);
    return b;
  }
});
def('forklift', 'Vehicles', 'Forklift', {
  color: '#e8b923', pattern: 'none',
  geo: () => {
    const b = B().box(1.2, .7, 2.2, 0, .25, 0).box(1.2, .75, .5, 0, .4, -1.1, .7).box(.5, .15, .5, 0, .95, -.35, .5).box(.5, .5, .1, 0, 1.05, -.62, .5)
      .box(1.2, .06, 1.3, 0, 2.25, -.15, .55).box(.8, .1, .1, 0, 2.6, 1.2, .5).box(.9, .5, .08, 0, .15, 1.3, .45).cyl(.025, .025, .45, 0, .95, .3, .5, 8).cyl(.16, .16, .03, 0, 1.4, .3, .5, 16);
    for (const x of [-.55, .55]) for (const z of [-.75, .45]) b.box(.08, 1.3, .08, x, .95, z, .55);
    for (const x of [-.35, .35]) b.box(.1, 2.6, .12, x, .1, 1.2, .5);
    for (const x of [-.25, .25]) b.box(.12, .05, 1.1, x, .08, 1.85, .4);
    for (const x of [-.62, .62]) { b.cylX(.3, .22, x, .3, .7, .35, 18); b.cylX(.24, .2, x, .24, -.75, .35, 18); }
    return b;
  }
});

/* ---- buildings (entrance faces +Z) ---- */
def('hangar', 'Buildings', 'Hangar', {
  color: '#a7aab0',
  params: { width: 18, length: 24, doorWidth: 11, doorHeight: 7 },
  schema: [N('width', 'Width', 6, 80, .5), N('length', 'Length', 4, 120, .5), N('doorWidth', 'Door width', 1, 70, .5), N('doorHeight', 'Door height', 1, 40, .5)],
  geo: p => {
    const R = p.width / 2, t = .4, Ri = R - t, L = p.length, b = B();
    b.add(extXY([...arcPts(0, 0, R, R, 0, Math.PI, 40), ...arcPts(0, 0, Ri, Ri, Math.PI, 0, 40)], L));
    b.add(extXY(arcPts(0, 0, Ri, Ri, 0, Math.PI, 40), .3).translate(0, 0, -L / 2 + .15), .9);
    const dw = clamp(p.doorWidth, 1, 2 * Ri - 1), dh = clamp(p.doorHeight, 1, Math.sqrt(Ri * Ri - dw * dw / 4) - .3);
    b.add(extXY([[-Ri, 0], [-dw / 2, 0], [-dw / 2, dh], [dw / 2, dh], [dw / 2, 0], ...arcPts(0, 0, Ri, Ri, 0, Math.PI, 40).slice(0, -1)], .3).translate(0, 0, L / 2 - .15), .9);
    const n = Math.max(1, Math.round(L / 4));
    for (let i = 0; i <= n; i++) b.add(extXY([...arcPts(0, 0, R + .1, R + .1, 0, Math.PI, 40), ...arcPts(0, 0, R - .05, R - .05, Math.PI, 0, 40)], .25).translate(0, 0, -L / 2 + .125 + (L - .25) * i / n), .8);
    return b;
  }
});
def('bunker', 'Buildings', 'Bunker', {
  color: '#8a8d92', pattern: 'concrete',
  geo: () => {
    const W = 7, zf = y => 3 - .6 * y / 2.2, b = B(), slitW = 4, side = (W - slitW) / 2;
    b.add(prism([[-3, 0], [zf(0), 0], [zf(1.3), 1.3], [-3, 1.3]], W));
    b.add(prism([[-3, 1.6], [zf(1.6), 1.6], [zf(2.2), 2.2], [-3, 2.2]], W));
    for (const s of [-1, 1]) b.add(prism([[-3, 1.3], [zf(1.3), 1.3], [zf(1.6), 1.6], [-3, 1.6]], side).translate(s * (slitW + side) / 2, 0, 0));
    b.add(prism([[-3, 1.3], [zf(1.3) - 1, 1.3], [zf(1.6) - 1, 1.6], [-3, 1.6]], slitW), .3);
    return b.box(1.2, 1.9, .06, 0, 0, -3.02, .25).cyl(.2, .2, .5, 2, 2.2, -1.5, .6, 12).cyl(.3, .3, .06, 2, 2.7, -1.5, .6, 12);
  }
});
def('watchtower', 'Buildings', 'Watchtower', {
  color: '#a8875c', pattern: 'plank',
  geo: () => {
    const b = B(), a = Math.atan2(4.4, 2.8);
    for (const x of [-1.4, 1.4]) for (const z of [-1.4, 1.4]) b.box(.25, 5, .25, x, 0, z, .8);
    for (const s of [-1.4, 1.4]) for (const r of [a, -a]) {
      b.add(new T.BoxGeometry(5.2, .12, .12).rotateZ(r).translate(0, 2.5, s), .7);
      b.add(new T.BoxGeometry(.12, .12, 5.2).rotateX(r).translate(s, 2.5, 0), .7);
    }
    b.box(3.6, .2, 3.6, 0, 5, 0);
    b.box(3.6, 1, .1, 0, 5.2, 1.75, .9).box(.1, 1, 3.6, -1.75, 5.2, 0, .9).box(.1, 1, 3.6, 1.75, 5.2, 0, .9);
    for (const x of [-1.1, 1.1]) b.box(1.4, 1, .1, x, 5.2, -1.75, .9);
    for (const x of [-1.7, 1.7]) for (const z of [-1.7, 1.7]) b.box(.12, 2.2, .12, x, 5.2, z, .8);
    b.add(new T.ConeGeometry(2.9, 1.3, 4).rotateY(Math.PI / 4).translate(0, 8.05, 0), .8);
    for (const x of [-.3, .3]) b.box(.06, 5.2, .06, x, 0, -1.95, .6);
    for (let y = .3; y < 5.1; y += .3) b.box(.6, .04, .04, 0, y, -1.95, .6);
    return b;
  }
});
def('tent', 'Buildings', 'Tent', {
  color: '#7f8a62', pattern: 'none',
  geo: () => B().add(extXY([[-1.5, 0], [1.5, 0], [0, 1.9]], 4)).add(extXY([[-.6, 0], [.6, 0], [0, 1.25]], .04).translate(0, 0, 2.01), .3)
    .cyl(.03, .03, 2.05, 0, 0, 2.05, .5, 8).cyl(.03, .03, 2.05, 0, 0, -2.05, .5, 8)
});
