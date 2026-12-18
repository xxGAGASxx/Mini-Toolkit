'use strict';
/* ================= example level: start -> two encounters -> high ground -> boss -> exit ================= */
function sampleLevel() {
  const L = blankLevel();
  L.name = 'Level flow & encounters';
  L.legend.title = 'Level flow & encounters';
  const O = (type, pos, over) => { const o = newObject(type, over); o.pos = pos; L.objects.push(o); return o; };
  const FLOOR = '#5e6269', WALL = '#989ca4', BLOCK = '#83878f';
  const floor = (x1, z1, x2, z2, name) => O('floor', [(x1 + x2) / 2, -.2, (z1 + z2) / 2], { name, scale: [x2 - x1, .2, z2 - z1], color: FLOOR });
  const wall = (x1, z1, x2, z2, h = 4) => {
    const t = .5, horiz = z1 === z2, len = Math.abs(horiz ? x2 - x1 : z2 - z1) + t;
    O('wall', [(x1 + x2) / 2, 0, (z1 + z2) / 2], { scale: horiz ? [len, h, t] : [t, h, len], color: WALL, pattern: 'concrete' });
  };
  const line = (kind, name, pts, over = {}) => {
    const k = L.legend.kinds.find(q => q.id === kind), p0 = pts[0], y = over.y || 0;
    O('line', [p0[0], y, p0[1]], { name, points: pts.map(p => [r3(p[0] - p0[0]), 0, r3(p[1] - p0[1])]), params: Object.assign({ kind, width: k.width, smooth: !k.dash, arrowStart: k.arrows === 'both', arrowEnd: k.arrows !== 'none' }, over.params) });
  };
  const poi = (n, label, x, z, y = 0) => O('poi', [x, y, z], { name: 'POI ' + n + ' · ' + label, params: { number: String(n), label } });

  /* floors */
  floor(-17, -20, 29, 19, 'Floor · main');
  floor(-30, -6, -17, 10, 'Floor · room A');
  floor(-28, -20, -17, -6, 'Floor · room B');
  floor(-27, 10, -21, 19, 'Floor · start corridor');
  floor(29, -10, 34, -4, 'Floor · exit');

  /* walls */
  wall(-28, -20, 29, -20); wall(29, -20, 29, -10); wall(29, -4, 29, 19); wall(-17, 19, 29, 19);
  wall(29, -10, 34, -10); wall(29, -4, 34, -4); wall(34, -10, 34, -4);
  wall(-28, -20, -28, -6);
  wall(-30, -6, -30, 10); wall(-30, -6, -25.5, -6); wall(-21.5, -6, -17, -6); wall(-30, 10, -27, 10); wall(-21, 10, -17, 10);
  wall(-27, 10, -27, 19); wall(-21, 10, -21, 19); wall(-27, 19, -21, 19);
  wall(-17, -20, -17, -15.5); wall(-17, -11, -17, -.5); wall(-17, 5, -17, 19);
  wall(-13, 3, -3, 3); wall(-13, 3, -13, 17); wall(-13, 17, -3, 17); wall(-3, 3, -3, 11.5);
  wall(12, -20, 12, -14.5); wall(12, -9.5, 12, -8); wall(12, -4, 12, -2); wall(12, -2, 29, -2);
  O('windowwall', [12, 0, -6], { name: 'One-way window', rot: [0, 90, 0], color: WALL, pattern: 'concrete', params: { width: 4, height: 4, winWidth: 3, winHeight: 1, sill: 2.7, thickness: .5 } });
  O('doorwall', [29, 0, -7], { name: 'Exit doorway', rot: [0, 90, 0], color: WALL, pattern: 'concrete', params: { width: 5.5, height: 4, doorWidth: 1.6, doorHeight: 2.4, thickness: .5 } });
  O('door', [29, 0, -7], { name: 'Exit door', rot: [0, 90, 0], color: '#c9a35a', params: { width: 1.6, height: 2.4, open: 35 } });

  /* high ground */
  O('box', [8, 0, -6], { name: 'High ground', scale: [6, 2, 6], color: BLOCK, pattern: 'checker' });
  O('stairs', [8, 0, 0], { name: 'Stairs to high ground', rot: [0, 180, 0], color: BLOCK, params: { steps: 10, width: 2.5, rise: .2, run: .3 } });
  O('fence', [8, 2, -8.9], { name: 'Railing', params: { length: 6, height: 1.1 } });

  /* lower yard */
  O('box', [5, 0, 11], { name: 'Block west', scale: [6, 3, 6], color: BLOCK });
  O('box', [17, 0, 8], { name: 'Block east', scale: [6, 3, 8], color: BLOCK });
  O('box', [24.5, 0, 15], { name: 'Block tall', scale: [5, 6, 6], color: BLOCK });
  O('stairs', [5, 0, 3.5], { name: 'Stairs to block', color: BLOCK, params: { steps: 15, width: 3, rise: .2, run: .3 } });
  O('bridge', [11, 2.7, 10], { name: 'Bridge', rot: [0, 90, 0], params: { length: 6, width: 2.5 } });
  O('ladder', [20.15, 0, 8], { name: 'Ladder', rot: [0, 90, 0], params: { height: 3.2, width: .5 } });
  O('ramp', [17, 0, 17], { name: 'Ramp to block', rot: [0, 180, 0], color: BLOCK, params: { width: 3, height: 3, length: 5 } });
  O('spline', [20, 0, 1.5], { name: 'Curved cover wall', points: [[0, 0, 0], [2.5, 0, 1.3], [5, 0, .9], [7, 0, -.8]], color: WALL, pattern: 'brick', params: { width: .4, height: 1.2 } });
  O('spline', [-15.5, 3.2, -19.3], { name: 'Pipe run', points: [[0, 0, 0], [20, 0, 0], [22, 0, 1.6], [26, 0, 1.6]], color: '#b06a3a', pattern: 'none', params: { profile: 'pipe', width: .45, smooth: false } });
  O('spline', [-30.5, 0, 12], { name: 'Yard fence', points: [[0, 0, 0], [-2.5, 0, 3], [-2, 0, 7], [1.5, 0, 9.5]], pattern: 'none', params: { profile: 'fence', width: .1, height: 1.1 } });
  O('car', [24.5, 0, 4.5], { rot: [0, 105, 0] });
  O('truck', [8, 0, 16.8], { rot: [0, 90, 0] });

  /* cover */
  for (const c of [[-24.7, 1.1, 20], [-21.5, .9, -15], [-23.9, 3.7, 40], [-21.9, 3.5, 5]]) O('crate', [c[0], 0, c[1]], { rot: [0, c[2], 0], scale: [1.2, 1.2, 1.2] });
  O('barrier', [-26.5, 0, -3], { rot: [0, 20, 0] }); O('crate', [-19, 0, 7.6]); O('barrel', [-28.8, 0, 8.6]); O('barrel', [-28, 0, 9]);
  for (let i = 0; i < 5; i++) { const a = (i * 72 + 18) * D2R; O('barrier', [r3(-3 + Math.cos(a) * 2.6), 0, r3(-8 + Math.sin(a) * 2.6)], { rot: [0, r3(-(i * 72 + 18) - 90), 0] }); }
  for (let i = 0; i < 8; i++) { const a = i * 45 * D2R; O('crate', [r3(20 + Math.cos(a) * 2.5), 0, r3(-11 + Math.sin(a) * 2.5)], { rot: [0, -i * 45, 0], scale: [1.2, 1.4, 1.2], color: '#8d8377' }); }
  O('crate', [-8.7, 0, 9.3], { rot: [0, 15, 0] }); O('crate', [-7.3, 0, 10.6], { rot: [0, -10, 0] }); O('sandbags', [-6, 0, 6.2]);
  O('barrel', [-11.6, 0, 4.6]); O('barrel', [-11.6, 0, 5.6]); O('barrel', [-10.6, 0, 4.6]);
  O('crate', [-25.5, 0, -17.6]); O('crate', [-24.3, 0, -17.6]); O('crate', [-25.5, 0, -16.4]); O('crate', [-25.2, 1, -17.4], { rot: [0, 25, 0] });
  for (const c of [[14.5, -17.5], [26.5, -17.5], [14.5, -4.5], [26.5, -4.5]]) O('column', [c[0], 0, c[1]], { params: { height: 4, radius: .4 } });

  /* cast */
  O('player', [-25.6, 0, 16.6], { rot: [0, 180, 0] });
  O('enemy', [-25.6, 0, -.4], { rot: [0, 10, 0] }); O('enemy', [-20.4, 0, -2.6], { rot: [0, -20, 0] }); O('enemy', [-19.6, 0, 5.2], { rot: [0, -60, 0] });
  O('enemy', [-3, 0, -9.3], { rot: [0, -100, 0] }); O('enemy', [-4.5, 0, -6.8], { rot: [0, -120, 0] }); O('enemy', [-1.3, 0, -7], { rot: [0, -90, 0] });
  O('enemy', [8, 2, -7.4], { name: 'Sniper', rot: [0, -90, 0] });
  O('boss', [20, 0, -12.6], { rot: [0, -90, 0] });
  O('npc', [31.5, 0, -5.2], { name: 'Extraction NPC', rot: [0, -90, 0] });

  /* outside dressing */
  O('pine', [-32, 0, -12]); O('pine', [-33.5, 0, -16.5], { scale: [1.3, 1.3, 1.3] }); O('tree', [-31.5, 0, -2], { scale: [.9, .9, .9] });
  O('bush', [-32, 0, -8]); O('stone', [-33, 0, 6], { params: { seed: 3 } }); O('stone', [-19.3, 0, 21.5], { scale: [1.5, 1.2, 1.5], params: { seed: 7 } });
  O('tree', [-15, 0, 22.5]); O('pine', [32, 0, 3]); O('house', [38, 0, 10], { rot: [0, -90, 0] }); O('tower', [36, 0, -16]);

  /* lights */
  O('dirlight', [2, 22, 24], { name: 'Sun', rot: [38, 30, 0] });
  O('pointlight', [20, 3.4, -11], { name: 'Boss arena light', params: { color: '#ff7a5c', intensity: 1.7, distance: 17 } });
  O('pointlight', [-8, 3, 10], { name: 'Loot room light', params: { color: '#ffe08a', intensity: 1.3, distance: 12 } });
  O('pointlight', [-22.5, 3, -13], { name: 'Flank room light', params: { color: '#8ab4ff', intensity: 1.2, distance: 13 } });

  /* flow */
  line('primary', 'Primary · start', [[-24, 15.3], [-24, 6.3]], { params: { arrowStart: true } });
  line('primary', 'Primary · to boss', [[-23.2, 5.4], [-20, 3.2], [-16.5, 2.4], [-13.5, .5], [-11, -2.6], [-6, -3.2], [0, -3.4], [2.6, -7], [4.5, -11], [9, -12.2], [14, -12], [16, -11.6]]);
  line('primary', 'Primary · to exit', [[23.9, -10.2], [26.6, -7.6], [30.4, -7]], { params: { arrowStart: true } });
  line('optional', 'Optional · loot room', [[-14.2, 1.2], [-1, 1.2], [-1, 14.5], [-7, 14.5], [-8, 12.5]], { params: { smooth: false } });
  line('secondary', 'Secondary · flank', [[-11, -13.2], [-17, -13.2], [-21.5, -12.8], [-23.5, -9.5], [-23.5, -2]], { params: { arrowStart: true } });
  line('sight-enemy', 'Enemy sightline', [[-15, -17.6], [-5.6, -10.6]]);
  line('sight-enemy', 'Enemy sightline', [[9.6, -15.6], [0, -10]]);
  line('sight-long', 'Long sightline · hall', [[-15, -18.4], [10.5, -16.8]]);
  line('sight-long', 'Long sightline · yard', [[14.4, 6.6], [1, -2]]);
  line('sight-oneway', 'One-way · window', [[9.8, -6], [16, -8.6]], { y: 2 });

  O('ring', [-23, 0, 2], { name: 'Encounter 1', params: { kind: 'combat', radius: 3.4, rays: 8, rayLength: 2.2 } });
  O('ring', [-3, 0, -8], { name: 'Encounter 2', params: { kind: 'combat', radius: 4.2 } });
  O('ring', [20, 0, -11], { name: 'Boss arena', params: { kind: 'combat', radius: 3.9, rays: 12, rayLength: 2.6 } });
  O('ring', [-8, 0, 10], { name: 'Optional area', params: { kind: 'optional', radius: 2.6 } });

  poi(1, 'Start', -24, 17.4); poi(2, 'First encounter', -23, 2); poi(3, 'Optional area', -8, 10); poi(4, 'Second encounter', -3, -8);
  poi(5, 'High ground', 8, -5, 2); poi(6, 'Boss encounter', 20, -11); poi(7, 'Exit', 31.5, -7.6);

  O('zone', [12, 0, -12], { name: 'Boss trigger', scale: [2, 3.5, 5] });
  O('pin', [-11, 0, 15], { name: 'Loot pin' });
  O('text', [-9, 1.6, 15.2], { name: 'Note · loot', params: { text: 'Loot cache', size: .9 } });
  O('text', [17, 3.3, 8], { name: 'Note · perch', color: '#2fd6e8', params: { text: 'Sniper perch', size: .9 } });
  return L;
}
