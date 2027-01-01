/* Weathered buildings: garage row, loading shed, boarded-up building, workshop garage, corner workshop, factory hall, brick depot, block workshop.
 * Built from facade-kit.js (PS.facade). Unlike the buildings in props-buildings.js their doors and windows lie in real openings,
 * and gates that swing open have a room behind them. Front faces +z. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, noise } = PS, { fbm, smooth } = PS.nature, { pt, rect, hole, lines, between, Net, pad } = PS.place, { when, DEG, face, bar } = PS.building, F = PS.facade;
const { times, ratio, opening, gable, grime, rusting, rusty, bricks, plaster, reveal, plain, sheets, slope, mass, room, steelWindow, boarded, quadBack, plate, doorRust, manDoor, notice, number, pair, lamp, cable, downpipe } = F;
const { min, max, sin, cos, tan, PI, round, abs, floor, ceil, hypot, atan2 } = Math;

const LOOK = { wonk: 0.4, wear: 0.4, grad: 0.22, edge: 0.3, tint: 0.5 }, RUST = '#7b4a2e';
const C = {
  brick: ['Bricks', '#93503b', 0.92], brick2: ['Second bricks', '#7c3f33', 0.92], mortar: ['Mortar', '#8b8073', 1], base: ['Concrete', '#96928a', 0.95], roof: ['Roof', '#8f8d88', 0.8, 0.1], trim: ['Roof edges', '#8b9196', 0.65, 0.3], wood: ['Boards', '#8d7355', 0.92], woodDark: ['Grain', '#4a3a2a', 0.95],
  door: ['Doors', '#5d7a72', 0.6, 0.15], frame: ['Door frames', '#46554f', 0.65, 0.2], steel: ['Window frames', '#7d97a0', 0.6, 0.3], glass: ['Window glass', '#5f747d', 0.2, 0.15], sheet: ['Metal sheets', '#8e8a82', 0.6, 0.35], metal: ['Metal parts', '#4c4a47', 0.6, 0.5], dark: ['Dark openings', '#1d2022', 0.95], inside: ['Inside', '#8d877b', 0.95], glow: ['Lamps', '#ffe3a0', 0.4, 0, 1.4], sign: ['Signs', '#d9a92f', 0.6], ink: ['Print', '#262626', 0.8]
};
const colors = (list, own) => { const o = {}; for (const k of list.split(' ')) o[k] = (own && own[k]) || C[k]; for (const k in own) o[k] = own[k]; return o; };
const DAMAGE = v => R('damage', 'Bare brick', 0, 1, 0.05, v), WORN = v => R('worn', 'Dirt', 0, 1, 0.05, v), RUSTY = v => R('rust', 'Rust', 0, 1, 0.05, v), BRICK = v => R('size', 'Brick length', 0.24, 0.8, 0.02, v, 'm'), OPEN = v => R('open', 'Doors open', 0, 110, 5, v, '°');
const GLASS = { whole: 'Glazed', broken: 'Broken panes', boards: 'Boarded up', mixed: 'Mixed' };

/* Runs fn(side, length, s) on each side of a w x d block, s being the distance of its middle along the outline. */
const around = (b, w, d, fn) => [['front', w, 0], ['right', d, (w + d) / 2], ['back', w, w + d], ['left', d, -(w + d) / 2]].forEach(([side, L, s]) => face(b, side, w, d, () => fn(side, L, s)));
/* Sides of an opening in the material of the wall round it. */
const brickJambs = (b, q, H, deep, o, r) => reveal(b, H, deep, (k, W) => bricks(b, q, W, Object.assign({}, o, { tone: k === 't' ? () => [0.6, 0.6, 0.6] : k === 'b' ? () => [0.92, 0.92, 0.92] : (u, v) => times(o.tone(W.s, v), 0.88) })), r);
const plasterJambs = (b, H, deep, tone, band, r) => reveal(b, H, deep, (k, W) => {
  const t = k === 't' ? () => 0.7 : k === 'b' ? () => 0.8 : (u, v) => times(tone(W.s, v), 0.92), y = band ? clamp(band[0], W.y0, W.y1) : 0;
  if (!band || k === 't') plain(b, W, 'plaster', t, 0.5); else if (k === 'b') plain(b, W, H[2] < band[0] ? band[1] : 'plaster', t, 0.5); else for (const [a, c, s] of [[W.y0, y, band[1]], [y, W.y1, 'plaster']]) if (c - a > 0.01) plain(b, Object.assign({}, W, { y0: a, y1: c }), s, t, 0.5);
}, r);
/* What closes a window opening: glass or boards, in the plane z = -deep. x, y is its middle. */
const fill = (b, q, x, y, w, h, deep, kind, o) => b.group([x, y, -deep], null, () => {
  const k = kind === 'mixed' ? q.pick(['broken', 'boards', 'boards']) : kind; if (k === 'boards') boarded(b, q, w, h, { gaps: 0.6, rust: o.rust, coarse: o.coarse });
  else steelWindow(b, q, w, h, Object.assign({ broken: k === 'broken' ? 1 : 0, dirt: 0.5 }, o));
});
/* Sill of concrete under an opening. */
const sill = (b, q, x, y, w, deep) => b.box(w + 0.16, 0.1, deep + 0.1, { at: [x, y - 0.045, 0.1 - (deep + 0.1) / 2], mat: 'base', tint: q.sym(0.8), bev: 0.014 });
/* Pitched roof with its ridge along x over a block of len x span with its eaves at h. cover(W, side) lays what is on top of its deck.
 * o: over (eaves), end (gables), deck, thick, rake (height of the boards along the gables), cap (height of the cover, for the ridge). */
const pitched = (b, len, span, h, rise, o, cover) => {
  const t = o.thick || 0.06, a = atan2(rise, span / 2), run = span / 2 + o.over, up = rise * run / (span / 2), E = len / 2 + o.end;
  for (const r of [0, 180]) b.group([0, 0, 0], [0, r, 0], () => slope(b, h + rise - up, run, run, up, L => {
    b.box(E * 2 + 0.05, L + 0.045 + t * tan(a) * 0.9, t, { at: [0, (L - 0.045 + t * tan(a) * 0.9) / 2, t / 2], mat: o.deck || 'trim', bev: 0 }); b.group([0, 0, t], null, () => cover({ x0: -E - 0.03, x1: E + 0.03, y0: -0.05, y1: L + t * tan(a) }, r ? -1 : 1));
    if (o.rake) for (const e of [1, -1]) b.box(0.05, L + 0.05, o.rake, { at: [e * (E + 0.05), L / 2, t + o.cap - o.rake / 2 + 0.02], mat: 'trim', bev: 0.008 });
    const z = t + o.cap, y = L + (z + 0.02) * tan(a), W = 0.24; if (o.cap) b.box(E * 2 + 0.12, W, 0.03, { at: [0, y - W / 2, z + 0.015], mat: o.ridge || 'trim', bev: 0 });
  }));
};
const laps = (L, size) => { const n = max(1, round(L / size)); return Array.from({ length: n - 1 }, (_, i) => L * (i + 1) / n); };
/* Steel leaf of a gate, w wide and h high, from its hinge at the origin towards s. Its face lies at z = 0. */
const steelLeaf = (b, s, w, h, tone, o) => b.group([s * w / 2, 0, 0], null, () => {
  const f = o.edge || 0.06; b.box(w - 0.012, h - 0.03, 0.035, { at: [0, h / 2, -0.022], mat: o.slot, bev: 0 }); b.group([0, 0.015, 0.002], null, () => plate(b, w - 0.012, h - 0.03, o.slot, tone));
  for (const e of [1, -1]) b.box(f, h - 0.03, 0.03, { at: [e * (w - 0.012 - f) / 2, h / 2, 0.01], mat: o.slot, tint: -0.5, bev: 0.006, shade: p => tone(e * w / 2, p[1] + h / 2) }); for (const y of [f / 2 + 0.015, ...(o.rails || []), h - f / 2 - 0.015]) b.box(w - 0.012 - f * 2, f, 0.028, { at: [0, y, 0.009], mat: o.slot, tint: -0.5, bev: 0.006, shade: p => tone(p[0], y) });
  for (const v of [0.12, 0.88]) { if (o.strap) { b.box(w * 0.4, 0.05, 0.014, { at: [-s * w * 0.3, h * v, 0.03], mat: o.slot, tint: -1, bev: 0.003 }); } b.cyl(0.024, 0.15, b.detail ? 7 : 5, { at: [-s * w / 2, h * v, 0.012], mat: 'metal', bev: 0 }); }
});

/* ---------- garage row ---------- */
prop({
  id: 'garagerow', name: 'Garage row', cat: 'Buildings', style: LOOK,
  params: [R('n', 'Garages', 1, 10, 1, 4), R('bw', 'Garage width', 2.6, 4.6, 0.1, 3.3, 'm'), R('d', 'Depth', 4, 9, 0.1, 5.4, 'm'), R('h', 'Wall height', 2.4, 4, 0.05, 2.9, 'm'), R('rise', 'Roof slope', 0, 1.2, 0.05, 0.45, 'm'), R('plinth', 'Base height', 0.05, 0.6, 0.05, 0.25, 'm'), OPEN(0), S('which', 'Open doors', { all: 'All', some: 'Some' }, 'some'), T('step', 'Stepped roof', true), T('odd', 'Repainted door', true), T('nums', 'Numbers', true), T('lamps', 'Lamps and cable', true), DAMAGE(0.5), RUSTY(0.55), WORN(0.5)],
  colors: colors('plaster brick brick2 mortar base roof wood door door2 metal inside glow ink', { plaster: ['Plaster', '#d3a380', 0.95], brick: ['Bricks', '#9a5f4b', 0.92], brick2: ['Second bricks', '#80493b', 0.92], roof: ['Roof sheets', '#a7a099', 0.7, 0.2], door: ['Doors', '#8fb89a', 0.65, 0.1], door2: ['Repainted door', '#2d6b5b', 0.6, 0.1], base: ['Concrete base', '#a19a8c', 0.95], ink: ['Numbers', '#dfe3d8', 0.8] }),
  make(b, p) {
    const { n, bw, d, h, rise } = p, q = b.fork(1), sd = q.int(1, 9999), w = n * bw + 0.4, y = p.plinth, gw = bw * 0.7, gh = min(h * 0.77, h - 0.55), X = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * bw), size = F.brickSize(b, 0.3, 2 * (w + d) * h * p.damage * 0.9), deep = 0.12, odd = n > 1 ? q.int(1, min(n - 1, 2)) : 0;
    mass(b, q, w + 0.3, y, d + 0.55, { at: [0, 0, 0.13], worn: p.worn, bev: 0.03 });
    b.group([0, y, 0], null, () => around(b, w, d, (side, L, s) => {
      const e = 0.3, k = rise / d * e, W = { x0: -L / 2, x1: L / 2, y0: 0, y1: side === 'back' ? h - rise : h, s, holes: [] };
      if (side === 'front') W.holes = X.map(x => opening(x - gw / 2, x + gw / 2, -0.1, gh)); if (rise && side === 'right') W.holes = [hole([[-d / 2 - e, h + k], [d / 2 + e, h - rise - k], [d / 2 + e, h + k]])]; if (rise && side === 'left') W.holes = [hole([[-d / 2 - e, h - rise - k], [d / 2 + e, h + k], [-d / 2 - e, h + k]])];
      const tone = grime(W, sd, p.worn, { top: W.y1 }); plaster(b, q, W, { size, tone, sd, damage: p.damage }); if (side !== 'front') return;
      X.forEach(x => { const H = [x - gw / 2, x + gw / 2, 0, gh]; plasterJambs(b, H, deep, tone, null, { skip: 'b' }); room(b, H[0] - 0.4, H[1] + 0.4, 0.01, h - 0.25 - rise * 0.9, -d + 0.25, -deep, { wall: 'inside', floor: 'inside', dark: 0.22 }); for (const e of [1, -1]) b.box(0.05, gh, 0.07, { at: [x + e * (gw / 2 - 0.02), gh / 2, -deep + 0.03], mat: 'metal', bev: 0 }); b.box(gw, 0.05, 0.07, { at: [x, gh - 0.02, -deep + 0.03], mat: 'metal', bev: 0 }); });
      if (p.lamps) { const Y = h - 0.24, P = [[-w / 2 + 0.1, Y - 0.1]]; for (let i = 0; i <= n; i++) P.push([clamp((i - n / 2) * bw, -w / 2 + 0.25, w / 2 - 0.25), Y + q.sym(0.025)]); cable(b, P, 0.012); for (let i = 0; i <= n; i++) lamp(b, P[i + 1][0], Y - 0.1); }
    }));
    X.forEach((x, i) => {
      const slot = p.odd && i === odd ? 'door2' : 'door', W = gw - 0.05, H = gh - 0.05, r = q.next(), open = p.which === 'all' || r < 0.5 || n === 1 ? p.open * (p.which === 'all' ? 1 : 0.55 + r * 0.9) : 0, rust = ratio(RUST, i === odd && p.odd ? '#2d6b5b' : '#8fb89a');
      pair(b, 'Door ' + (i + 1), x, y + 0.01, d / 2 - 0.05, W, min(110, open), (s, w1) => {
        const g = q.int(1, 9999), W0 = { x0: -w1 / 2, x1: w1 / 2, y0: 0, y1: H, s: i * 9 + s }; steelLeaf(b, s, w1, H, rusty(grime(W0, g, p.worn * 0.8), doorRust(g, p.rust * 0.8, w1, H), rust), { slot, edge: 0.05 });
        if (p.nums && s > 0) number(b, i + 1, 0.36, { at: [w1 * 0.55, H * 0.79, 0.012], mat: 'ink' }); b.box(0.06, 0.2, 0.03, { at: [s * (w1 - 0.08), H * 0.5, 0.03], mat: 'metal', bev: 0.006 }); if (s > 0) { b.box(0.17, 0.035, 0.03, { at: [w1 - 0.02, H * 0.53, 0.04], mat: 'metal', bev: 0.006 }); b.box(0.07, 0.08, 0.035, { at: [w1 - 0.02, H * 0.47, 0.05], mat: 'metal', bev: 0.01 }); }
      });
    });
    // roof: the low side is at the back
    const cut = p.step && n > 1 ? w / 2 - bw * (n > 3 ? 1.15 : 1) : null, parts = cut == null ? [[-w / 2 - 0.22, w / 2 + 0.22, 0, 0]] : [[-w / 2 - 0.22, cut + 0.05, 0, 0], [cut - 0.05, w / 2 + 0.22, 0.09, 0.32]];
    for (const [x0, x1, up, back] of parts) { const over = 0.24, k = rise / d; b.group([0, y + up, 0], [0, 180, 0], () => slope(b, h - rise - k * (over + back), d / 2 + over + back, d + over * 2 + back, k * (d + over * 2 + back), L => { const l = x1 - x0, x = -(x0 + x1) / 2; b.box(l - 0.01, L - 0.01, 0.05 + up, { at: [x, L / 2, 0.025 - up / 2], mat: 'wood', bev: 0 }); b.group([x, 0, 0.05], null, () => sheets(b, q, { x0: -l / 2, x1: l / 2, y0: 0, y1: L }, { kind: 'wave', pitch: 0.17, deep: 0.045, laps: laps(L, 2), slot: 'roof', step: Infinity, edges: true, wide: 0.95, tone: rusty((u, v) => { const m = 1 + fbm(u * 0.5, v * 0.5, 0.4, sd + 7, 3) * 0.14 * p.worn * 2; return [m, m, m]; }, rusting(sd + up * 50, p.rust, 0.85, 0.42), ratio(RUST, '#a7a099')) })); })); }
  }
});

/* ---------- loading shed ---------- */
prop({
  id: 'loadshed', name: 'Loading shed', cat: 'Buildings', style: LOOK,
  params: [R('w', 'Width', 5, 16, 0.2, 7.6, 'm'), R('d', 'Depth', 5, 30, 0.2, 9.6, 'm'), R('h', 'Wall height', 3.2, 9, 0.1, 5, 'm'), R('rise', 'Roof rise', 0.4, 4, 0.1, 1.5, 'm'), R('low', 'Concrete wall', 0, 2.4, 0.05, 1.1, 'm'), R('ph', 'Platform height', 0, 1.6, 0.05, 0.75, 'm'), R('gw', 'Door width', 2, 6, 0.1, 3.5, 'm'), R('gh', 'Door height', 2.2, 6, 0.1, 3.7, 'm'), R('lift', 'Door raised', 0, 1, 0.05, 0.42), when(T('ramp', 'Ramp', true), p => p.ph > 0.05), T('light', 'Light inside', true), T('pipes', 'Rain pipes', true), RUSTY(0.35), WORN(0.55)],
  colors: colors('base roof trim door metal dark inside glow', { wall: ['Wall sheets', '#7d8d97', 0.55, 0.3], roof: ['Roof sheets', '#76828a', 0.55, 0.3], trim: ['Edges and pipes', '#869aa6', 0.55, 0.3], door: ['Rolling door', '#667a86', 0.5, 0.3], base: ['Concrete', '#8f9089', 0.95], lit: ['Lit inside', '#b7a67c', 0.95, 0, 0.42], guard: ['Yellow marks', '#c79a2a', 0.7] }),
  make(b, p) {
    const { w, d, h, rise, ph, low } = p, q = b.fork(1), sd = q.int(1, 9999), gw = min(p.gw, w - 1.4), gh = min(p.gh, h - 0.5), side = 0.75, front = 1.35, rear = 0.55, lb = min(low, h - 1), deep = 0.16, to = ratio(RUST, '#7d8d97'), a = atan2(rise, w / 2);
    if (ph > 0.01) mass(b, q, w + side * 2, ph, d + front + rear, { at: [0, 0, (front - rear) / 2], worn: p.worn, bev: 0.04 });
    b.group([0, ph, 0], null, () => {
      around(b, w, d, (sideOf, L, s) => {
        const end = sideOf === 'front' || sideOf === 'back', W = { x0: -L / 2, x1: L / 2, y0: lb, y1: end ? h + rise : h, s, holes: end ? gable(w, h, rise) : [] }, G = sideOf === 'front' ? [[-gw / 2, gw / 2]] : []; if (G.length) W.holes.push(opening(-gw / 2, gw / 2, -0.1, gh));
        const tone = rusty(grime(W, sd, p.worn, { top: h, foot: lb }), (u, v) => p.rust <= 0 ? 0 : max(rusting(sd + 11, p.rust * 0.8, 0.9, 0.3)(u + s, v), smooth(0.7, 0, v - lb) * smooth(-0.1, 0.6, noise((u + s) * 1.9, v * 0.5, 0.5, sd + 12)) * p.rust * 1.5, G.length ? smooth(0.7, 0, hypot(max(0, abs(u) - gw / 2), max(0, v - gh))) * smooth(-0.2, 0.6, noise(u * 2.4, v * 1.1, 0.5, sd + 13)) * p.rust * 1.4 : 0) * 0.9, to);
        sheets(b, q, W, { kind: 'trap', pitch: 0.24, deep: 0.04, y: 0.002, laps: h - lb > 3 ? [lb + (h - lb) * 0.52] : [], slot: 'wall', step: 0.45, wide: 0.96, tone });
        if (lb > 0.05) for (const [x0, x1] of between(-L / 2 - (end ? 0.09 : -0.09), L / 2 + (end ? 0.09 : -0.09), G, 0.1)) { mass(b, q, x1 - x0, lb, 0.2, { at: [(x0 + x1) / 2, 0, -0.01], worn: p.worn * 1.2, bev: 0.015 }); b.box(x1 - x0, 0.025, 0.24, { at: [(x0 + x1) / 2, lb + 0.012, 0.005], mat: 'trim', bev: 0 }); }
        if (!end) for (const x of p.pipes ? [-d / 2 + 0.3, d / 2 - 0.3] : []) downpipe(b, x, h - 0.12, 0.34, 0);
        for (const x of [-1, 1]) if (end) b.box(0.2, h - lb + 0.02, 0.2, { at: [x * (w / 2 - 0.02), (h + lb) / 2, -0.02], mat: 'trim', bev: 0.012 });
      });
      face(b, 'front', w, d, () => {
        const H = [-gw / 2, gw / 2, 0, gh], y1 = max(0.14, gh * p.lift), W = gw - 0.1, tone = rusty((u, v) => [1, 1, 1], doorRust(sd + 5, p.rust * 0.6, W, gh), ratio(RUST, '#667a86'));
        for (const e of [1, -1]) { b.box(0.13, gh + 0.13, 0.36, { at: [e * (gw / 2 + 0.02), (gh + 0.13) / 2, -0.06], mat: 'trim', bev: 0.015 }); b.box(0.12, 1.04, 0.12, { at: [e * (gw / 2 + 0.03), 0.52, 0.18], mat: 'guard', bev: 0.02 }); } b.box(gw - 0.09, 0.13, 0.36, { at: [0, gh + 0.065, -0.06], mat: 'trim', bev: 0.015 });
        if (gh - y1 > 0.1) b.group([0, 0, -deep], [0, 0, 90], () => { const t = (u, v) => tone(-v, u - y1 + (y1 > 0.5 ? 0.25 : 0)); sheets(b, q, { x0: y1, x1: gh, y0: -W / 2, y1: W / 2 }, { kind: 'wave', pitch: 0.125, deep: 0.03, slot: 'door', step: 0.35, tone: t }); });
        b.box(W, 0.14, 0.07, { at: [0, y1, -deep + 0.01], mat: 'door', tint: -0.6, bev: 0.015 }); b.box(0.2, 0.035, 0.05, { at: [0, y1 + 0.2, -deep + 0.06], mat: 'metal', bev: 0.01 }); if (y1 < gh * 0.97) PS.quad(b, W, 0.06, { at: [0, y1, -deep - 0.05], mat: 'dark' });
        const m = p.light ? 'lit' : 'inside'; room(b, -w / 2 + 0.2, w / 2 - 0.2, 0.004, h - 0.05, -d + 0.2, -deep - 0.04, { wall: m, floor: m, top: p.light ? 'lit' : 'inside', dark: p.light ? 0.6 : 0.2, step: 1.2 });
        if (p.light) for (let i = 0, k = max(1, round(d / 4)); i < k; i++) b.box(1.3, 0.05, 0.14, { at: [0, h - 0.12, -d * (i + 0.5) / k], mat: 'glow', bev: 0 });
        b.box(gw - 0.1, 0.012, 0.3, { at: [0, 0.006, -0.05], mat: 'metal', bev: 0 });
      });
      b.group([0, 0, 0], [0, 90, 0], () => pitched(b, d, w, h, rise, { over: 0.28, end: 0.22, rake: 0.2, cap: 0.06 }, (W, s) => sheets(b, q, W, { kind: 'trap', pitch: 0.26, deep: 0.045, y: 0.015, laps: laps(W.y1, 3.6), slot: 'roof', step: 0.55, edges: true, wide: 1.04, tone: rusty((u, v) => { const g = fbm(u * 0.4, v * 0.5, s, sd + 21, 3), r = smooth(0, 0.8, noise(u * 2.2, v * 0.3, s, sd + 22)), k = 1 + g * 0.14 - r * 0.32 * p.worn; return [k, k, k * 1.02]; }, rusting(sd + 24 + s, p.rust * 0.95, 0.6, 0.4), ratio(RUST, '#76828a')) })));
      for (const s of [1, -1]) b.box(0.13, 0.11, d + 0.46, { at: [s * (w / 2 + 0.34), h - 0.28 * tan(a) - 0.03, 0], mat: 'trim', bev: 0.02 });
    });
    if (p.ramp && ph > 0.05) { // ramp with kerbs that start at the door
      const z0 = d / 2 + 0.2, z1 = d / 2 + front, run = max(1.4, ph * 3.6), rw = gw + 0.5, c = 0.17, z2 = z1 + run;
      slope(b, 0, z2, run, ph, L => {
        const tracks = Array.from({ length: 7 }, () => [q.sym(rw * 0.36), q.range(0, L * 0.7), q.range(0.5, 1.3), q.range(0.25, 0.5)]);
        plain(b, { x0: -rw / 2, x1: rw / 2, y0: 0, y1: L }, 'base', (u, v) => { let k = 0.84 + fbm(u, v, 0.5, sd + 31, 3) * 0.12; for (const [x, y, l, e] of tracks) k *= 1 - e * p.worn * smooth(0.13, 0.04, abs(u - x)) * smooth(0, 0.2, v - y) * smooth(0, 0.3, y + l - v); return [k, k, k * 0.98]; }, [0.8, 0.13, 0.08][b.detail]);
        b.group([0, 0, 0.007], null, () => { for (const e of [1, -1]) for (let y = 0.05; y < L - 0.1;) { const l = min(L - 0.05 - y, q.range(0.5, 1.4)); PS.quad(b, 0.075, l, { at: [e * (rw / 2 - 0.16), y + l / 2, 0], mat: 'guard', tint: q.sym(1) }); y += l + q.range(0, 0.22) * p.worn; } PS.quad(b, 0.018, L, { at: [0, L / 2, 0], mat: 'dark' }); PS.quad(b, rw - 0.4, 0.018, { at: [0, L * 0.5, 0], mat: 'dark' }); });
      });
      for (const e of [1, -1]) b.group([e * (rw / 2 + 0.08), 0, 0], [0, -90, 0], () => b.extrude([[z1, 0], [z2, 0], [z2, c * 0.75], [z1, ph + c], [z0, ph + c], [z0, ph - 0.02], [z1 - 0.01, ph - 0.02]], 0.18, { mat: 'base', bev: 0.02, tint: 0.3, smooth: 20 }));
    }
  }
});

/* ---------- boarded-up building ---------- */
/* Steel stairs along a wall that climb along x from x0 to x1 and end on a landing up to x2 at the height y. */
const fireStairs = (b, q, x0, x1, x2, y) => {
  const n = max(3, round(y / 0.2)), r = y / n, t = (x1 - x0) / n, z0 = 0.14, z1 = 0.98, k = b.detail, sd = k ? 5 : 4, I = { mat: 'iron', bev: 0 }, at = (x, up) => [x, (x - x0) / (x1 - x0) * y + up], beam = (A, B, z, R) => b.sweep([[A[0], A[1], z], [B[0], B[1], z]], R || 0.022, sd, { mat: 'iron', up: [0, 0, 1] });
  for (const z of [z0, z1]) b.extrude([at(x0, 0), [x0 + 0.24, 0], at(x1, -0.2), at(x1, 0.05), at(x0, 0.05)].map(v => [v[0], max(0, v[1])]), 0.045, { at: [0, 0, z], mat: 'iron', bev: 0 });
  for (let i = 0; i < n - 1; i++) { const x = x0 + t * (i + 0.5), Y = r * (i + 1), m = k ? 3 : 1, a = (t + 0.03) / m; for (let j = 0; j < m; j++) b.box(a * 0.72, 0.03, z1 - z0, { at: [x - (t + 0.03) / 2 + a * (j + 0.5), Y, (z0 + z1) / 2], mat: 'iron', tint: q.sym(1), bev: 0 }); }
  const L = x2 - x1, m = max(3, round(L / [0.4, 0.13, 0.1][k])); for (let i = 0; i < m; i++) b.box(L / m * 0.72, 0.035, z1 - 0.02, { at: [x1 + L * (i + 0.5) / m, y - 0.02, z1 / 2], mat: 'iron', tint: q.sym(1), bev: 0 });
  b.box(L, 0.16, 0.05, { at: [(x1 + x2) / 2, y - 0.09, z1], ...I }); b.box(L, 0.16, 0.05, { at: [(x1 + x2) / 2, y - 0.09, 0.04], ...I }); for (const x of [x1, x2]) b.box(0.05, 0.16, z1, { at: [x, y - 0.09, z1 / 2], ...I });
  for (const x of [x1 + 0.12, x2 - 0.12]) { b.sweep([[x, y - 0.14, z1 - 0.05], [x, max(0.1, y - 1.05), 0.02]], 0.03, 4, { mat: 'iron', up: [1, 0, 0] }); }
  const H = 1.0, posts = max(2, round((x1 - x0) / 1.15)); for (const z of [z0, z1]) { const e = z === z0 ? -0.35 : 0; beam(at(x0 + 0.1, H), at(x1 + e, H), z, 0.026); beam(at(x0 + 0.1, H * 0.52), at(x1 + e, H * 0.52), z); for (let i = 0; i <= posts; i++) { const x = lerp(x0 + 0.1, x1 + e, i / posts), [, Y] = at(x, 0); b.box(0.04, H, 0.04, { at: [x, Y + H / 2, z], ...I }); } }
  for (const u of [H, H * 0.52]) { b.sweep([[x1, y + u, z1], [x2, y + u, z1], [x2, y + u, 0.05]], 0.024, sd, { mat: 'iron' }); } const c = max(1, round(L / 0.7)); for (let i = 0; i <= c; i++) b.box(0.04, H, 0.04, { at: [x1 + L * i / c, y + H / 2, z1], ...I }); b.box(0.04, H, 0.04, { at: [x2, y + H / 2, 0.06], ...I });
};
prop({
  id: 'boardedup', name: 'Boarded-up building', cat: 'Buildings', style: LOOK,
  params: [R('w', 'Width', 4, 16, 0.2, 5.8, 'm'), R('d', 'Depth', 4, 14, 0.2, 5.2, 'm'), R('floors', 'Floors', 1, 5, 1, 2), R('fh', 'Floor height', 2.8, 4.2, 0.1, 3.3, 'm'), R('ph', 'Roof edge height', 0.2, 1.2, 0.05, 0.6, 'm'), S('glass', 'Windows', GLASS, 'boards'), when(T('stairs', 'Outside stairs', true), p => p.floors > 1), T('signs', 'Signs', true), T('box', 'Fuse box', true), BRICK(0.38), WORN(0.55)],
  colors: colors('brick brick2 mortar base roof wood woodDark sheet door frame steel glass metal dark sign ink', { brick: ['Bricks', '#7d443a', 0.92], brick2: ['Second bricks', '#8e5a43', 0.92], mortar: ['Mortar', '#4d3d38', 1], wood: ['Boards', '#887763', 0.92], base: ['Concrete', '#8f8b79', 0.95], roof: ['Roof', '#9a937c', 0.95], door: ['Doors', '#4d5e54', 0.65, 0.1], frame: ['Door frames', '#3f4e46', 0.65, 0.1], iron: ['Stairs', '#54382c', 0.8, 0.3], panel: ['Fuse box', '#80563c', 0.8, 0.2], notice: ['Red signs', '#a8432f', 0.7] }),
  make(b, p) {
    const { w, d, floors, fh, ph } = p, q = b.fork(1), sd = q.int(1, 9999), H = floors * fh + 0.2, size = F.brickSize(b, p.size, 2 * (w + d) * H * 0.88), deep = 0.2, ww = 1.1, wh = min(1.45, fh * 0.45), wy = fh * 0.3 + wh / 2 + 0.05, stairs = p.stairs && floors > 1, rust = ratio(RUST, C.sheet[1]), dh = min(2.25, fh - 0.45), dw = 1.02;
    const coarse = clamp(Math.sqrt(floors * 2 * (w + d) / 2.8 / 24), 1, 1.7);
    const x2 = d / 2 + 0.05, x1 = max(-d / 2 + 0.6, x2 - 1.45), x0 = max(-d / 2 - 1.3, x1 - fh / 0.9), dx = x2 - 0.75; // stairs on the right side, whose x runs from the front to the back
    around(b, w, d, (side, L, s) => {
      const W = { x0: -L / 2, x1: L / 2, y0: 0, y1: H, s, holes: [], drips: [] }, n = max(1, round(L / (side === 'back' ? 3.2 : 2.7))), O = [];
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
        const x = L * ((i + 0.5) / n - 0.5) * (n > 1 ? 1.04 : 1), y = f * fh; if (side === 'front' && f === 0 && i === n - 1 && n > 1 || side === 'front' && f === 0 && n === 1) { O.push({ door: 1, x: n > 1 ? x + 0.1 : 0, y: 0.1, w: dw, h: dh }); continue; }
        if (side === 'right' && stairs && f < 2) { if (f === 0) continue; if (i === n - 1) { O.push({ door: 2, x: dx, y: fh + 0.03, w: dw, h: dh }); continue; } if (abs(x - dx) < 1.3) continue; } O.push({ x, y: y + wy, w: ww, h: wh });
      }
      for (const o of O) { o.H = o.door ? [o.x - o.w / 2, o.x + o.w / 2, o.y, o.y + o.h] : [o.x - o.w / 2, o.x + o.w / 2, o.y - o.h / 2, o.y + o.h / 2]; W.holes.push(opening(...o.H)); W.drips.push([o.x, o.H[2] - 0.08, o.w + 0.16]); }
      const o = { size, sd, loose: 0.6, tone: grime(W, sd, p.worn, { top: H }) }; bricks(b, q, W, o);
      for (const v of O) {
        brickJambs(b, q, v.H, deep, o, { skip: 'b' }); sill(b, q, v.x, v.H[2], v.w, deep);
        if (v.door) b.group([v.x, v.H[2] + 0.005, -deep + 0.05], null, () => { manDoor(b, q, v.w, v.h, { panels: 2, glass: v.door === 1 ? 0.36 : 0.42 }); if (p.signs) b.group([0, v.h * 0.56, 0.034], [0, 0, q.sym(2)], () => notice(b, q, 0.42, 0.3, 'notice', { bare: true })); });
        else fill(b, q, v.x, v.y, v.w, v.h, deep - 0.05, p.glass, { nx: 3, ny: 4, rust, dirt: 0.7, coarse });
      }
      if (side === 'front') { const door = O.find(v => v.door), left = O.filter(v => !v.door && v.y < fh).map(v => v.H[1]), bx = (max(-w / 2 + 0.2, ...left) + door.H[0]) / 2;
        if (p.box && door.H[0] - max(-w / 2, ...left) > 0.85) { b.box(0.46, 0.5, 0.17, { at: [bx, 1.35, 0.085], mat: 'panel', bev: 0.015 }); b.box(0.38, 0.42, 0.02, { at: [bx, 1.35, 0.175], mat: 'panel', tint: 0.7, bev: 0.006 }); b.box(0.02, 0.07, 0.02, { at: [bx + 0.13, 1.35, 0.19], mat: 'metal', bev: 0 }); b.cyl(0.032, 1.12, b.detail ? 7 : 5, { at: [bx, 0.56, 0.06], mat: 'panel', bev: 0 }); b.stud(0.012, [bx - 0.13, 1.5, 0.185], 'z'); }
        b.box(1.4, 0.1, 0.62, { at: [door.x, 0.05, 0.3], mat: 'base', bev: 0.02 }); }
      if (side === 'right') { if (p.signs) b.group([-d / 2 + 0.48, 1.75, 0.012], [0, 0, q.sym(1.5)], () => notice(b, q, 0.5, 0.6, 'sign')); if (stairs) fireStairs(b, q, x0, x1, x2, fh); }
    });
    // concrete edge, a plain flat roof and two drains
    const t = 0.28, o = 0.07; b.group([0, H, 0], null, () => { for (const s of [1, -1]) { mass(b, q, w + o * 2, ph, t, { at: [0, 0, s * (d / 2 + o - t / 2)], worn: p.worn * 1.3, bev: 0.03 }); mass(b, q, d + o * 2 - t * 2 + 0.06, ph, t, { at: [s * (w / 2 + o - t / 2), 0, 0], rot: [0, 90, 0], worn: p.worn * 1.3, bev: 0.03 }); }
      const y = max(0.05, ph - 0.22); PS.quad(b, w - 0.3, d - 0.3, { at: [0, y, 0], rot: [-90, 0, 0], mat: 'roof' });
      for (const [x, z] of [[-1, -1], [1, -1]]) { b.tube(0.13, 0.09, 0.07, b.seg(12, 7), { at: [x * (w / 2 - 0.55), y + 0.03, z * (d / 2 - 0.55)], mat: 'panel', bev: 0.01 }); b.cyl(0.092, 0.02, b.seg(12, 7), { at: [x * (w / 2 - 0.55), y + 0.02, z * (d / 2 - 0.55)], mat: 'dark', bev: 0 }); } });
  }
});

/* ---------- workshop garage ---------- */
prop({
  id: 'workgarage', name: 'Workshop garage', cat: 'Buildings', style: LOOK,
  params: [R('w', 'Width', 6, 16, 0.2, 8, 'm'), R('d', 'Depth', 4, 12, 0.2, 5.6, 'm'), R('h', 'Wall height', 2.4, 4.5, 0.05, 2.9, 'm'), R('rise', 'Roof rise', 0.6, 5, 0.1, 2.2, 'm'), R('over', 'Eaves', 0.1, 1.2, 0.05, 0.6, 'm'), R('band', 'Painted base', 0, 1.8, 0.05, 1.1, 'm'), R('gw', 'Gate width', 2.2, 5.5, 0.1, 3.9, 'm'), T('wicket', 'Door in the gate', true), T('side', 'Side door', true), T('windows', 'Windows', true), T('lamp', 'Lamp', true), DAMAGE(0.1), WORN(0.45)],
  colors: colors('plaster brick brick2 mortar base roof wood gate door frame steel glass metal dark glow', { plaster: ['Plaster', '#d2c7a9', 0.95], paint: ['Painted base', '#84837d', 0.9], roof: ['Roof sheets', '#878a87', 0.92], wood: ['Roof boards', '#6d5c48', 0.92], gate: ['Gate', '#7a6156', 0.75], door: ['Side door', '#5c6065', 0.65, 0.1], frame: ['Door frame', '#6d7278', 0.65, 0.1], steel: ['Window bars', '#a3a9ac', 0.55, 0.4], glass: ['Window glass', '#56636c', 0.2, 0.15] }),
  make(b, p) {
    const { w, d, h, rise } = p, q = b.fork(1), sd = q.int(1, 9999), size = F.brickSize(b, 0.3, 2 * (w + d) * (h + rise * 0.3) * p.damage), deep = 0.3, band = [min(p.band, h - 0.6), 'paint'], gh = min(2.35, h - 0.45), dh = min(2.1, h - 0.4), dw = 1.0, door = p.side && w > 5.6, gw = min(p.gw, w - (door ? 3.1 : 1.2)), gx = door ? -(w / 2 - 0.65 - gw / 2) : 0, dx = w / 2 - 0.65 - dw / 2, ww = min(2, d * 0.4), wh = 0.8, wy = min(h * 0.68, h - 0.55);
    around(b, w, d, (side, L, s) => {
      const end = side === 'left' || side === 'right', W = { x0: -L / 2, x1: L / 2, y0: 0, y1: end ? h + rise : h, s, holes: end ? gable(d, h, rise) : [], drips: [] }, O = [];
      if (side === 'front') { O.push([gx - gw / 2, gx + gw / 2, 0, gh, 'gate']); if (door) O.push([dx - dw / 2, dx + dw / 2, 0.06, dh, 'door']); } else if (p.windows) { const n = side === 'back' ? max(1, round(w / 3.6)) : 1; for (let i = 0; i < n; i++) { const x = L * ((i + 0.5) / n - 0.5); O.push([x - ww / 2, x + ww / 2, wy - wh / 2, wy + wh / 2, 'window']); W.drips.push([x, wy - wh / 2, ww]); } }
      for (const o of O) W.holes.push(opening(o[0], o[1], o[4] === 'gate' ? -0.1 : o[4] === 'door' ? -0.1 : o[2], o[3])); const tone = grime(W, sd, p.worn, { top: h + (end ? rise * 0.4 : 0) }); plaster(b, q, W, { size, tone, sd, damage: p.damage, band }); if (band[0] > 0.1) for (const [x0, x1] of between(-L / 2, L / 2, O.filter(o => o[2] < band[0] && o[3] > band[0]), 0.05)) if (p.damage < 0.12) PS.quad(b, x1 - x0, 0.012, { at: [(x0 + x1) / 2, band[0], 0.005], mat: 'mortar' });
      for (const o of O) {
        const x = (o[0] + o[1]) / 2, W1 = o[1] - o[0], H1 = o[3] - o[2]; plasterJambs(b, o.slice(0, 4), deep, tone, band, { skip: o[4] === 'window' ? '' : 'b' });
        if (o[4] === 'window') b.group([x, wy, -deep + 0.04], null, () => { steelWindow(b, q, W1, H1, { nx: 6, ny: 3, mx: 2, dirt: 0.6, broken: 0 }); const n = round(W1 / 0.16); for (let i = 1; i < n; i++) b.cyl(0.009, H1, 4, { at: [-W1 / 2 + W1 * i / n, 0, 0.09], mat: 'steel', bev: 0 }); for (const e of [0.3, -0.3]) b.box(W1, 0.025, 0.012, { at: [0, H1 * e, 0.09], mat: 'steel', bev: 0 }); });
        if (o[4] === 'door') { b.group([x, 0.06, -deep + 0.06], null, () => manDoor(b, q, W1, H1, { panels: 3, glass: 0.42, hand: 1 })); b.box(W1, 0.06, deep + 0.3, { at: [x, 0.03, 0.15 - deep / 2], mat: 'base', bev: 0.012 }); if (p.lamp) lamp(b, x, min(h - 0.35, dh + 0.3)); }
        if (o[4] === 'gate') b.group([x, 0, -deep + 0.06], null, () => { // coffered panels
          const nx = max(4, round(W1 / 0.5)), ny = 4, a = W1 / nx, c = (H1 - 0.04) / ny, f = 0.05, dirt = (X, Y) => { const k = 1 + noise(X * 2.1, Y * 1.7, 0.5, sd + 5) * 0.12, g = smooth(H1 * 0.7, 0, Y) * p.worn * 0.9; return [lerp(k, 0.95, g), lerp(k, 1.25, g), lerp(k, 1.45, g)]; }, box = (X, Y, A, B, D, z, o1) => b.box(A, B, D, Object.assign({ at: [X, Y, z], mat: 'gate', bev: 0.008, shade: v => dirt(X + v[0], Y + v[1]) }, o1));
          box(0, H1 / 2, W1, H1, 0.03, -0.015, { bev: 0 }); for (let j = 0; j <= ny; j++) box(0, max(0.036, 0.02 + c * j), W1, j % ny ? f : f * 1.4, 0.05, 0.025, { bev: 0.006 }); for (let i = 0; i <= nx; i++) box(-W1 / 2 + a * i, H1 / 2, f, H1, 0.044, 0.02, { bev: 0.006 });
          for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) box(-W1 / 2 + a * (i + 0.5), 0.02 + c * (j + 0.5), a - f - 0.05, c - f - 0.05, 0.026, 0.012, { tint: q.sym(0.6), bev: 0.012, back: false }); for (let j = 1; j < ny; j++) PS.quad(b, W1, 0.012, { at: [0, 0.02 + c * j, 0.053], mat: 'dark' });
          if (p.wicket && nx >= 5) { const i0 = nx - 3, x0 = -W1 / 2 + a * i0, x1 = x0 + a * 2, y1 = 0.02 + c * 3; for (const X of [x0, x1]) { box(X, y1 / 2 + 0.03, 0.075, y1, 0.05, 0.035); PS.quad(b, 0.012, y1, { at: [X, y1 / 2 + 0.03, 0.063], mat: 'dark' }); } box((x0 + x1) / 2, y1 + 0.02, x1 - x0 + 0.075, 0.075, 0.05, 0.038); PS.quad(b, x1 - x0, 0.012, { at: [(x0 + x1) / 2, y1 + 0.02, 0.066], mat: 'dark' }); b.box(0.04, 0.16, 0.012, { at: [x0 + 0.07, H1 * 0.46, 0.066], mat: 'metal', bev: 0.003 }); PS.ball(b, 0.028, { at: [x0 + 0.07, H1 * 0.48, 0.095], mat: 'metal', seg: 8 }); for (const v of [0.2, 0.8]) b.cyl(0.015, 0.12, 6, { at: [x1 + 0.03, y1 * v, 0.066], mat: 'metal', bev: 0 }); }
        });
      }
    });
    b.box(gw + 0.1, 0.05, 0.75, { at: [gx, 0.025, d / 2 + 0.05], mat: 'base', bev: 0.012 });
    pitched(b, w, d, h, rise, { over: p.over, end: min(0.5, p.over), deck: 'wood', cap: 0.06, ridge: 'roof', thick: 0.05 }, (W, s) => sheets(b, q, W, { kind: 'wave', pitch: 0.18, deep: 0.055, laps: laps(W.y1, 1.05), slot: 'roof', step: Infinity, edges: true, wide: 1.1, tone: (u, v) => { const g = fbm(u * 0.6, v * 0.7, s, sd + 21, 3), r = smooth(-0.1, 0.8, noise(u * 2.6, v * 0.35, s, sd + 22)), k = 1.04 + g * 0.14 - r * 0.42 * p.worn, m = smooth(0.25, 0.9, g + 0.3 * noise(u * 4, v * 4, s, sd + 23)) * p.worn * 0.5; return [k * (1 - m * 0.25), k * (1 - m * 0.05), k * (1 - m * 0.42)]; } }));
    const a = atan2(rise, d / 2), n = max(3, round(w / 1.1)); if (p.over > 0.2) for (const e of [1, -1]) for (let i = 0; i <= n; i++) b.group([-w / 2 + 0.05 + (w - 0.1) * i / n, h, e * d / 2], [0, e > 0 ? 0 : 180, 0], () => b.box(0.07, 0.12, p.over / cos(a) * 0.94, { at: [0, -p.over * 0.46 * tan(a) - 0.05, p.over * 0.46], rot: [a * DEG, 0, 0], mat: 'wood', tint: q.sym(1), bev: 0 }));
  }
});

/* ---------- corner workshop ---------- */
prop({
  id: 'cornershop', name: 'Corner workshop', cat: 'Buildings', style: LOOK,
  params: [R('w', 'Width', 7, 18, 0.2, 10, 'm'), R('d', 'Depth', 3.4, 10, 0.2, 4.4, 'm'), R('ww', 'Wing width', 2.6, 8, 0.2, 4.4, 'm'), R('wd', 'Wing depth', 1.6, 7, 0.1, 3, 'm'), R('h', 'Wall height', 2.6, 5, 0.05, 3.4, 'm'), R('gw', 'Gate width', 1.8, 4.4, 0.1, 2.9, 'm'), OPEN(0), T('corner', 'Corner window', true), S('glass', 'Windows', GLASS, 'whole'), BRICK(0.36), WORN(0.55)],
  colors: colors('brick brick2 mortar base roof wood woodDark sheet door frame steel glass metal dark inside', { brick: ['Bricks', '#985e49', 0.92], brick2: ['Second bricks', '#7f4c3d', 0.92], mortar: ['Mortar', '#a2978a', 1], base: ['Roof edge and sills', '#85817a', 0.95], roof: ['Roof', '#6b6c74', 0.95], wood: ['Gate boards', '#807d78', 0.95], woodDark: ['Grain', '#4d4844', 0.95], door: ['Door', '#94a08e', 0.7], frame: ['Door frame', '#7f8c7c', 0.7], steel: ['Window frames', '#2f3130', 0.6, 0.3], glass: ['Window glass', '#9aa09c', 0.45, 0.05], metal: ['Metal parts', '#5e4f45', 0.7, 0.4] }),
  make(b, p) {
    const { d, h } = p, w = p.w, wing = min(p.ww, w - 3), wd = p.wd, q = b.fork(1), sd = q.int(1, 9999), Z = (d + wd) / 2, zm = -Z + d, xw = -w / 2 + wing, main = w - wing, gw = min(p.gw, main - 0.9), gh = min(h - 0.65, 2.75), deep = 0.2, y0 = min(1.2, h * 0.36), y1 = min(h - 0.65, y0 + 1.35), dw = 1.15, dh = min(h - 0.6, 2.5), rust = ratio(RUST, C.sheet[1]);
    const sideDoor = wd > 1.75, room0 = wd - (sideDoor ? dw + 0.65 : 0.4), cs = p.corner && room0 > 0.55 ? min(room0, 1.6) : 0, cw = min(wing - 0.9, 3.2), size = F.brickSize(b, p.size, 2 * (w + d + wd) * h * 0.88), rust2 = p.worn;
    const walls = [['wing', -w / 2 + wing / 2, Z, 0, wing], ['inner', xw, (Z + zm) / 2, 90, wd], ['front', (xw + w / 2) / 2, zm, 0, main], ['right', w / 2, (zm - Z) / 2, 90, d], ['back', 0, -Z, 180, w], ['left', -w / 2, 0, -90, d + wd]]; let s = -wing / 2;
    for (const [id, x, z, rot, L] of walls) { const mid = s + L / 2; s += L; b.group([x, 0, z], [0, rot, 0], () => {
      const W = { x0: -L / 2, x1: L / 2, y0: 0, y1: h, s: mid, holes: [], drips: [] }, O = [], win = (a, c, e, f, o) => { O.push(Object.assign({ k: 'win', H: [a, c, e, f] }, o)); W.drips.push([(a + c) / 2, e - 0.05, c - a]); };
      if (id === 'wing') { if (cs) win(L / 2 - cw, L / 2, y0, y1, { skip: 'r' }); else win(-cw / 2, cw / 2, y0, y1); }
      if (id === 'inner') { if (cs) win(-L / 2, -L / 2 + cs, y0, y1, { skip: 'l', cut: [deep, 0] }); if (sideDoor) O.push({ k: 'door', H: [L / 2 - 0.35 - dw, L / 2 - 0.35, 0.08, dh] }); }
      if (id === 'front') O.push({ k: 'gate', H: [-gw / 2, gw / 2, 0, gh] }); if (id === 'right') win(-min(0.7, L * 0.18), min(0.7, L * 0.18), y0 + 0.1, y1);
      if (id === 'back' || id === 'left') { const n = max(1, round(L / 3.6)); for (let i = 0; i < n; i++) { const X = L * ((i + 0.5) / n - 0.5); win(X - 0.75, X + 0.75, y0 + 0.25, y1); } }
      for (const o of O) W.holes.push(opening(o.H[0] - (o.skip === 'l' ? 0.1 : 0), o.H[1] + (o.skip === 'r' ? 0.1 : 0), o.k === 'win' ? o.H[2] : -0.1, o.H[3])); const B = { size, sd, loose: 1, tone: grime(W, sd, p.worn, { top: h }) }; bricks(b, q, W, B);
      for (const o of O) {
        const [a, c, e, f] = o.H, m = (a + c) / 2, l = c - a; brickJambs(b, q, o.H, deep, B, { skip: (o.skip || '') + (o.k === 'win' ? '' : 'b'), cut: o.cut });
        b.box(l + (o.skip ? 0.1 : 0.2), 0.07, 0.03, { at: [m + (o.skip === 'r' ? -0.05 : o.skip === 'l' ? 0.05 : 0), f + 0.03, 0.006], mat: 'metal', bev: 0 });
        if (o.k === 'win') { const g0 = o.skip === 'l' ? a + deep - 0.06 : a, g1 = o.skip === 'r' ? c - deep + 0.06 : c, l1 = g1 - g0; fill(b, q, (g0 + g1) / 2, (e + f) / 2, l1, f - e, deep - 0.06, o.skip && p.glass === 'mixed' ? 'broken' : o.skip && p.glass === 'boards' ? 'whole' : p.glass, { nx: max(2, round(l1 / 0.3)), ny: 4, mx: max(3, round(l1 / 0.6)), rust, dirt: 1.2 * p.worn + 0.3 }); }
        if (o.k === 'door') { b.group([m, 0.08, -deep + 0.05], null, () => { for (const t of [1, -1]) b.group([t * l / 4, 0, 0], null, () => manDoor(b, q, l / 2, f - 0.08, { glass: 0.6, hand: -t })); }); b.box(l, 0.08, deep + 0.15, { at: [m, 0.04, 0.075 - deep / 2], mat: 'base', bev: 0.012 }); }
        if (o.k === 'gate') { room(b, max(-L / 2, a - 0.5), min(L / 2 - 0.2, c + 0.5), 0.02, h - 0.2, -d + 0.25, -deep, { wall: 'inside', floor: 'inside', dark: 0.22 }); for (const t of [1, -1]) b.box(0.08, f, 0.1, { at: [m + t * (l / 2 - 0.03), f / 2, -0.14], mat: 'wood', tint: -0.6, bev: 0.01 }); }
      }
    }); }
    b.box(0.03, h - 0.01, 0.03, { at: [xw, h / 2, zm], mat: 'mortar', bev: 0 }); // closes the inner corner behind the bricks
    // old gate of boards with crossed braces
    pair(b, 'Gate', (xw + w / 2) / 2, 0.03, zm - 0.04, gw - 0.14, p.open, (t, l) => b.group([t * l / 2, 0, 0], null, () => {
      const H = gh - 0.05, n = max(4, round(l / 0.17)), a = (l - 0.02) / n, rails = [0.13, H * 0.52, H - 0.13]; b.box(l - 0.05, H - 0.04, 0.012, { at: [0, H / 2, -0.055], mat: 'woodDark', bev: 0 }); for (let i = 0; i < n; i++) b.plank(H - 0.02, a - 0.006, 0.032, { at: [-(l - 0.02) / 2 + a * (i + 0.5), H / 2, -0.03], rot: [0, 0, 90], wonk: 0.8 });
      for (const y of rails) b.plank(l - 0.04, 0.14, 0.032, { at: [0, y, 0.004], wonk: 0.4 }); for (let j = 0; j < 2; j++) { const lo = rails[j] + 0.07, hi = rails[j + 1] - 0.07, g = atan2(hi - lo, l - 0.12), k = hypot(hi - lo, l - 0.12) - 0.1; for (const e of [1, -1]) b.plank(k, 0.11, 0.024, { at: [0, (lo + hi) / 2, e > 0 ? 0.004 : 0.02], rot: [0, 0, e * g * DEG], wonk: 0.4 }); }
      for (const y of [rails[0], rails[2]]) { b.box(l * 0.55, 0.05, 0.012, { at: [-t * l * 0.22, y, 0.026], mat: 'metal', bev: 0.003 }); b.cyl(0.022, 0.13, 7, { at: [-t * l / 2, y, 0.01], mat: 'metal', bev: 0 }); for (const x of [0.1, 0.3, 0.48]) b.stud(0.013, [-t * l * (0.5 - x), y, 0.032], 'z'); } b.box(0.04, 0.24, 0.03, { at: [t * (l / 2 - 0.07), H * 0.42, 0.03], mat: 'metal', bev: 0.008 });
    }));
    // roof slab with a concrete edge, its felt a single flat face
    const O = [[-w / 2, -Z], [xw, -Z], [xw, -zm], [w / 2, -zm], [w / 2, Z], [-w / 2, Z]], out = PS.inset(O, -0.12), t = 0.17; b.group([0, h, 0], [-90, 0, 0], () => {
      b.extrude(out, t, { at: [0, 0, t / 2], mat: 'base', bev: 0.02 }); b.decal(PS.inset(O, -0.02), { at: [0, 0, t + 0.006], mat: 'roof' });
    });
    for (const [, x, z, rot, L] of walls) b.group([x, h, z], [0, rot, 0], () => { const n = max(1, round(L / 1.6)); for (let i = 1; i < n; i++) PS.quad(b, 0.014, t - 0.03, { at: [L * (i / n - 0.5) + q.sym(0.05), t / 2, 0.129], mat: 'dark' }); });
    if (b.detail) { const x = -w / 2 + wing * 0.5; b.cyl(0.07, 0.45, b.seg(10, 6), { at: [x + w * 0.4, h + t + 0.2, -Z + d * 0.35], mat: 'metal', bev: 0 }); b.lathe([[0.13, 0], [0.12, 0.03], [0, 0.1]], b.seg(10, 6), { at: [x + w * 0.4, h + t + 0.45, -Z + d * 0.35], mat: 'metal', caps: 'bottom', smooth: 35 }); }
  }
});

/* ---------- factory hall ---------- */
prop({
  id: 'factoryhall', name: 'Factory hall', cat: 'Buildings', style: LOOK,
  params: [R('w', 'Width', 8, 26, 0.5, 11, 'm'), R('l', 'Length', 6, 50, 0.5, 12, 'm'), R('h', 'Wall height', 4, 10, 0.1, 5.2, 'm'), R('rise', 'Roof rise', 0.4, 5, 0.1, 1.3, 'm'), R('ph', 'Base height', 0.2, 1.6, 0.05, 0.95, 'm'), R('n', 'Windows per side', 0, 12, 1, 3), S('glass', 'Windows', { whole: 'Glazed', broken: 'Broken panes' }, 'whole'), R('gw', 'Gate width', 2.4, 7, 0.1, 3.8, 'm'), T('top', 'Window over the gate', true), OPEN(0), T('vents', 'Vent caps', true), BRICK(0.36), RUSTY(0.55), WORN(0.5)],
  colors: colors('brick brick2 mortar base roof trim door steel glass metal dark inside', { brick: ['Bricks', '#80483d', 0.92], brick2: ['Second bricks', '#6c3c35', 0.92], mortar: ['Mortar', '#85695e', 1], base: ['Base and sills', '#b5a683', 0.95], roof: ['Roof felt', '#796e64', 0.95], trim: ['Roof edges', '#6a625a', 0.8, 0.1], door: ['Gate', '#7597a0', 0.6, 0.15], steel: ['Window frames and brackets', '#7da0a8', 0.6, 0.25], glass: ['Window glass', '#8d9a9f', 0.25, 0.1], metal: ['Metal parts', '#4d3f38', 0.7, 0.4] }),
  make(b, p) {
    const { w, l, h, rise, ph } = p, q = b.fork(1), sd = q.int(1, 9999), size = F.brickSize(b, p.size, (2 * (w + l) * (h - ph) + w * rise) * 0.72), deep = 0.2, gw = min(p.gw, w - 3.4), y1 = h - 0.55, gh = p.top ? min(y1 - 1.15, 3.6) : min(y1, 4.2), wy = ph + 0.12, to = ratio(RUST, '#7597a0'), pt0 = 0.14;
    const glazing = (W1, H1) => { const nx = max(2, round(W1 / 0.3)), ny = max(2, round(H1 / 0.3)); return { nx, ny, mx: max(2, round(nx / max(1, round(W1 / 1.05)))), my: max(2, round(ny / max(1, round(H1 / 1.15)))), dirt: 0.4 + p.worn * 0.6, frame: 0.07 }; };
    around(b, w, l, (side, L, s) => {
      const end = side === 'front' || side === 'back', W = { x0: -L / 2, x1: L / 2, y0: max(0, ph - 0.1), y1: end ? h + rise : h, s, holes: end ? gable(w, h, rise) : [], drips: [] }, O = [], gap = side === 'front' ? [[-gw / 2, gw / 2]] : [];
      if (side === 'front') { const room0 = (w - gw) / 2, a = min(room0 - 1, 2.2); O.push({ k: 'gate', H: [-gw / 2, gw / 2, 0, p.top ? y1 : gh] }); if (a > 0.6) for (const e of [-1, 1]) { const x = e * (gw / 2 + room0 / 2); O.push({ H: [x - a / 2, x + a / 2, wy, y1] }); } }
      else { const n = end ? max(1, round(w / 4)) : p.n; for (let i = 0; i < n; i++) { const a = min(L / n - 0.75, 2.7), x = L * ((i + 0.5) / n - 0.5); if (a > 0.5) O.push({ H: [x - a / 2, x + a / 2, wy, y1] }); } }
      for (const o of O) { W.holes.push(opening(o.H[0], o.H[1], o.k ? -0.2 : o.H[2], o.H[3])); if (!o.k) W.drips.push([(o.H[0] + o.H[1]) / 2, o.H[2], o.H[1] - o.H[0]]); } const B = { size, sd, loose: 0.4, tone: grime(W, sd, p.worn, { top: h + (end ? rise * 0.5 : 0), foot: ph }) }; bricks(b, q, W, B);
      for (const [x0, x1] of between(-L / 2 - (end ? pt0 : -0.05), L / 2 + (end ? pt0 : -0.05), gap, 0.1)) mass(b, q, x1 - x0, ph, 0.3 + pt0, { at: [(x0 + x1) / 2, 0, pt0 - (0.3 + pt0) / 2], worn: p.worn, bev: 0.03 });
      for (const o of O) {
        const [a, c, e, f] = o.H, m = (a + c) / 2, W1 = c - a; brickJambs(b, q, o.k ? [a, c, max(0, ph - 0.1), f] : o.H, deep, B, { skip: 'b' }); if (!o.k) { sill(b, q, m, e, W1, deep); fill(b, q, m, (e + f) / 2, W1, f - e, deep - 0.08, p.glass, glazing(W1, f - e)); continue; }
        for (const t of [1, -1]) b.box(0.1, f, 0.16, { at: [m + t * (W1 / 2 - 0.045), f / 2, -0.1], mat: 'steel', bev: 0.012 }); if (p.top) { b.box(W1 - 0.18, 0.12, 0.16, { at: [m, gh + 0.06, -0.1], mat: 'steel', bev: 0.012 }); const g = glazing(W1 - 0.18, f - gh - 0.12); fill(b, q, m, (gh + 0.12 + f) / 2, W1 - 0.18, f - gh - 0.12, 0.11, p.glass, Object.assign(g, { my: 0, mx: max(2, round(g.nx / 4)) })); }
        room(b, -w / 2 + 0.3, w / 2 - 0.3, 0.02, h - 0.2, -l + 0.3, -deep, { wall: 'inside', floor: 'inside', dark: 0.16, step: 2 }); b.box(W1, 0.03, 0.4, { at: [m, 0.015, 0], mat: 'base', bev: 0 });
        if (p.vents) for (const t of [1, -1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const X = t * (W1 / 2 - 0.1 + i * 0.25 - 0.25), Y = f + 0.24 + j * 0.24; if (Y + 0.15 < h + rise * (1 - abs(X) / (w / 2)) - 0.1) { b.cyl(0.095, 0.07, b.seg(11, 6), { at: [X, Y, 0.03], rot: [90, 0, 0], mat: 'metal', bev: 0.02 }); b.stud(0.03, [X, Y, 0.065], 'z', { mat: 'metal' }); } }
      }
      // ends of the beams under the roof
      if (!end) { const n = max(2, round(L / 1.15)); for (let i = 0; i <= n; i++) b.box(0.08, 0.13, 0.34, { at: [-L / 2 + 0.12 + (L - 0.24) * i / n, h - 0.1, 0.12], mat: 'steel', bev: 0 }); } else { const n = max(2, round(w / 2 / 1.25)); for (const e of [1, -1]) for (let i = e > 0 ? 0 : 1; i <= n; i++) { const x = e * (w / 2 - 0.12) * i / n; b.box(0.09, 0.13, 0.4, { at: [x, h + rise * (1 - abs(x) / (w / 2)) - 0.08, 0.14], rot: [0, 0, -e * atan2(rise, w / 2) * DEG], mat: 'steel', bev: 0 }); } }
    });
    pair(b, 'Gate', 0, 0.03, l / 2 - 0.06, gw - 0.2, p.open, (s, w1) => { const g = q.int(1, 9999), H = gh - 0.05, W0 = { x0: -w1 / 2, x1: w1 / 2, y0: 0, y1: H, s: s * 7 }; steelLeaf(b, s, w1, H, rusty(grime(W0, g, p.worn * 0.8), doorRust(g, p.rust, w1, H), to), { slot: 'door', edge: 0.09, rails: [H * 0.46], strap: true }); b.box(0.05, 0.3, 0.05, { at: [s * (w1 - 0.09), H * 0.4, 0.05], mat: 'metal', bev: 0.01 }); });
    // roof felt laid in strips with their joints apart
    b.group([0, 0, 0], [0, 90, 0], () => pitched(b, l, w, h, rise, { over: 0.42, end: 0.42, cap: 0.022, thick: 0.09, ridge: 'roof' }, (W, side) => {
      const n = new Net(), L = W.y1 - W.y0, X = W.x1 - W.x0, rows = max(2, round(L / max(0.62, X * L / [90, 420, 900][b.detail]))), c = L / rows; for (let i = 0; i < rows; i++) { let x = W.x0 - q.range(0, 1.6); while (x < W.x1) { const g = q.range(1.6, 3.4) * max(1, c / 0.75), a = max(W.x0, x), z = min(W.x1, x + g); x += g; if (z - a < 0.05) continue; const t = q.range(0.88, 1.1), f = v => fbm(v[0] * 0.4, v[1] * 0.6, side, sd + 51, 3); const Y0 = W.y0 + c * i, Y1 = Y0 + c, m = max(1, round((z - a) / 0.9)); for (let j = 0; j < m; j++) { const u0 = lerp(a, z, j / m) + (j ? 0 : 0.012), u1 = lerp(a, z, (j + 1) / m) - (j < m - 1 ? 0 : 0.012), k = v => { const e = t * (1 + f(v) * 0.16 * p.worn * 2) * (v[1] > Y1 - 0.01 ? 0.82 : 1); return [e, e * 0.99, e * 0.97]; }; const T = 0.026, P = [[u0, Y0], [u1, Y0], [u1, Y1], [u0, Y1]].map((v, r) => pt(v[0], v[1], r < 2 ? T : 0.008, k(v))); n.face(F.FLAT, P, 'roof'); const low = r => pt(P[r][0], P[r][1], 0, times(k(P[r]), 0.45)); n.face(F.FLAT, [low(0), low(1), P[1], P[0]], 'roof', 1); } } }
      for (const [x, e] of [[W.x0, -1], [W.x1, 1]]) { const f = [[x, W.y0, 0], [x, W.y1, 0], [x, W.y1, 0.012], [x, W.y0, 0.02]].map(v => pt(...v, 0.6)); n.face(F.FLAT, e > 0 ? f : f.reverse(), 'roof'); } n.out(b, 'roof', { smooth: 10 });
    }));
  }
});

/* ---------- brick depot ---------- */
/* Glazed ridge on a flat roof, centered on the origin. Its ridge runs along x, l long and w wide. */
const skylight = (b, q, l, w, rise) => {
  const c = 0.16, n = max(2, round(l / 0.72)), a = l / n, run = w / 2, k = b.detail ? 0.012 : 0; b.box(l + 0.1, c, w + 0.1, { at: [0, c / 2, 0], mat: 'sky', bev: k });
  for (const r of [0, 180]) b.group([0, 0, 0], [0, r, 0], () => slope(b, c, run, run, rise, L => {
    const net = new Net(); for (let i = 0; i < n; i++) { const t = q.range(0.8, 1.15), x = -l / 2 + a * i; net.face(F.FLAT, rect(x, x + a, 0, L).map(v => pt(v[0], v[1], 0, t * (v[1] ? 1.12 : 0.8)))  , 'glass'); } net.out(b, 'glass');
    for (let i = 0; i <= n; i++) b.box(i % n ? 0.045 : 0.08, L, 0.05, { at: [-l / 2 + a * i + (i ? i === n ? -0.04 : 0 : 0.04), L / 2, 0.018], mat: 'sky', bev: 0 }); b.box(l, 0.08, 0.055, { at: [0, 0.04, 0.02], mat: 'sky', bev: 0 }); b.box(l, 0.08, 0.055, { at: [0, L - 0.035, 0.02], mat: 'sky', bev: 0 });
  }));
  for (const e of [1, -1]) b.group([e * (l / 2 - 0.005), c, 0], [0, e * 90, 0], () => b.decal([[-run, 0], [run, 0], [0, rise]], { mat: 'sky', shade: () => 1.5 }));
};
/* Ventilation unit of w x h x d on a flat roof: panels, a lid with a fan under a grille and louvres on two sides. */
const roofUnit = (b, q, w, h, d, worn) => {
  for (const e of [1, -1]) b.box(w - 0.2, 0.1, 0.12, { at: [0, 0.05, e * (d / 2 - 0.2)], mat: 'metal', bev: 0 }); mass(b, q, w, h - 0.1, d, { at: [0, 0.1, 0], slot: 'unit', bev: 0.015, worn: worn * 1.2, step: 0.4 }); mass(b, q, w + 0.12, 0.08, d + 0.12, { at: [0, h - 0.02, 0], slot: 'unit', bev: 0.015, worn });
  const louvre = (L, x, W) => { const H = h * 0.5, y = h * 0.56, n = [4, 8, 11][b.detail]; PS.quad(b, W, H, { at: [x, y, 0.004], mat: 'dark' }); for (let i = 0; i < n; i++) b.box(W, H / n * 0.75, 0.012, { at: [x, y - H / 2 + H * (i + 0.5) / n, 0.022], rot: [-32, 0, 0], mat: 'unit', tint: -0.4, bev: 0 }); for (const e of [1, -1]) { b.box(0.045, H + 0.09, 0.045, { at: [x + e * W / 2, y, 0.02], mat: 'unit', bev: 0 }); b.box(W, 0.045, 0.045, { at: [x, y + e * H / 2, 0.02], mat: 'unit', bev: 0 }); } };
  const seams = (L, m) => { for (let i = 1; i < m; i++) PS.quad(b, 0.016, h - 0.16, { at: [L * (i / m - 0.5), h / 2 + 0.04, 0.004], mat: 'dark' }); };
  for (const [side, L] of [['front', w], ['right', d], ['back', w], ['left', d]]) face(b, side, w, d, () => { const m = max(2, round(L / 0.95)); seams(L, m); if (side === 'right' || side === 'front') louvre(L, side === 'front' ? L * (0.5 - 0.5 / m) : 0, side === 'front' ? L / m - 0.2 : min(L / m - 0.12, 0.9)); else if (b.detail) for (let i = 0; i < m; i++) b.box(0.03, 0.12, 0.03, { at: [L * ((i + 0.85) / m - 0.5), h * 0.55, 0.015], mat: 'metal', bev: 0 }); });
  const a = min(w, d) * 0.62, y = h + 0.06, n = b.seg(14, 8); b.tube(a / 2 + 0.05, a / 2, 0.12, n, { at: [0, y + 0.05, 0], mat: 'unit', tint: -0.5, bev: 0 }); b.cyl(a / 2, 0.03, n, { at: [0, y + 0.02, 0], mat: 'dark', bev: 0 }); for (let i = 0; i < 4; i++) b.box(a, 0.012, 0.03, { at: [0, y + 0.1, 0], rot: [0, i * 45, 0], mat: 'metal', bev: 0 }); b.cyl(0.08, 0.05, 8, { at: [0, y + 0.09, 0], mat: 'metal', bev: 0 });
};
prop({
  id: 'brickdepot', name: 'Brick depot', cat: 'Buildings', style: LOOK,
  params: [R('nx', 'Bays, front', 2, 10, 1, 5), R('nz', 'Bays, side', 1, 5, 1, 2), R('bw', 'Bay width, front', 3, 6.5, 0.1, 4.2, 'm'), R('bd', 'Bay width, side', 3, 6.5, 0.1, 4.6, 'm'), R('floors', 'Floors', 1, 4, 1, 2), R('fh', 'Floor height', 3, 5, 0.1, 3.6, 'm'), R('ph', 'Roof edge height', 0.15, 1.2, 0.05, 0.35, 'm'), R('pt', 'Pillar depth', 0.06, 0.4, 0.02, 0.2, 'm'), R('base', 'Base height', 0.1, 1, 0.05, 0.3, 'm'),
    R('gates', 'Rolling doors', 0, 10, 1, 3), when(R('gw', 'Rolling door width', 1.6, 5.5, 0.1, 3.1, 'm'), p => p.gates > 0), when(R('gh', 'Rolling door height', 2, 4.4, 0.1, 2.8, 'm'), p => p.gates > 0), when(R('lift', 'Doors raised', 0, 1, 0.05, 0), p => p.gates > 0), when(T('awn', 'Awning', true), p => p.gates > 0), when(R('ad', 'Awning depth', 0.6, 3, 0.1, 1.6, 'm'), p => p.gates > 0 && p.awn), T('door', 'Door and sign', true),
    S('win', 'Window sizes', { mixed: 'Wide and narrow', wide: 'Wide', narrow: 'Narrow pairs' }, 'mixed'), S('glass', 'Windows', GLASS, 'whole'), T('low', 'Ground windows all round', false), R('sky', 'Skylights', 0, 10, 1, 3), T('unit', 'Roof unit', true), T('pipes', 'Rain pipes at the back', true), BRICK(0.36), RUSTY(0.2), WORN(0.5)],
  colors: colors('brick brick2 mortar base roof wood woodDark sheet door frame steel glass metal dark inside sign ink', { brick: ['Bricks', '#7d7063', 0.92], brick2: ['Second bricks', '#6e6156', 0.92], mortar: ['Mortar', '#655b51', 1], base: ['Concrete', '#aba697', 0.95], roof: ['Roof felt', '#83847e', 0.95], sheet: ['Awning', '#a59f90', 0.65, 0.25], gate: ['Rolling doors', '#91887a', 0.65, 0.2], door: ['Door', '#74797a', 0.6, 0.2], frame: ['Door frame', '#8e908b', 0.65, 0.15], steel: ['Window frames', '#c4c6c1', 0.6, 0.1], glass: ['Window glass', '#46525a', 0.2, 0.2], sky: ['Skylight frames', '#34393b', 0.55, 0.4], unit: ['Roof unit', '#77756a', 0.6, 0.25], sign: ['Sign', '#ded8d6', 0.6], ink: ['Print', '#6a4a72', 0.8] }),
  make(b, p) {
    const { nx, nz, bw, bd, fh, floors, pt: out } = p, q = b.fork(1), sd = q.int(1, 9999), w = nx * bw, d = nz * bd, H = floors * fh, pw = 0.62, cq = 0.74, ov = 0.08, cope = 0.32, deep = 0.17, roofY = H + cope - p.ph, rust = ratio(RUST, C.sheet[1]), low = min(p.base, 0.9);
    const size = max(p.size, Math.sqrt(2 * (w + d) * H * 0.95 / ([700, 5400, 5400][b.detail] * 0.36))), coarse = clamp(Math.sqrt(floors * 2 * (nx + nz) / 20), 1, 1.7), worn = p.worn;
    const gates = min(p.gates, nx - (p.door ? 1 : 0)), g0 = gates >= nx ? 0 : max(p.door ? 1 : 0, floor((nx - gates) / 2)), gh = min(p.gh, fh - 0.65), foot = min(0.08, low);
    // concrete that lies along a wall or round a pillar, with its underside
    const band = (W, h, D, x, y, z, o) => { mass(b, q, W, h, D, Object.assign({ at: [x, y, z], worn: worn * 1.3, bev: 0.022, step: [3, 0.9, 0.5][b.detail] }, o)); if (y > 0.05) PS.quad(b, W, D, { at: [x, y, z], rot: [90, 0, 0], mat: 'base', tint: -1.5 }); };
    /* A course of concrete on a wall L long, stepping out round the pillars at X. It reaches `inn` behind the wall. */
    const course = (L, X, y, h, inn, gaps, k) => {
      for (const [a, c] of between(-L / 2, L / 2, gaps || [], 0.12)) band(c - a, h, ov + inn, (a + c) / 2, y, (ov - inn) / 2);
      for (const x of X) band(pw + ov * 2, h + k * 2, out + ov + inn + k, x, max(0, y - k), (out + ov - inn - k) / 2);
    };
    const corners = (y, h, k) => { for (const sx of [1, -1]) for (const sz of [1, -1]) band(cq + ov * 2, h + k * 2, cq + ov * 2, sx * (w / 2 + out - cq / 2), max(0, y - k), sz * (d / 2 + out - cq / 2)); };
    around(b, w, d, (side, L, s) => {
      const long = side === 'front' || side === 'back', n = long ? nx : nz, a = L / n, X = Array.from({ length: n - 1 }, (_, i) => a * (i + 1) - L / 2), O = [], drips = [], front = side === 'front';
      const range = i => [i ? -L / 2 + a * i + pw / 2 : -L / 2 - out + cq, i < n - 1 ? -L / 2 + a * (i + 1) - pw / 2 : L / 2 + out - cq];
      for (let i = 0; i < n; i++) for (let f = 0; f < floors; f++) {
        const [x0, x1] = range(i), m = (x0 + x1) / 2, room0 = x1 - x0, y = f * fh;
        if (!f && front && i >= g0 && i < g0 + gates) { const g = min(p.gw, room0 - 0.24); O.push({ k: 'gate', i, H: [m - g / 2, m + g / 2, 0, gh] }); continue; }
        if (!f && front && p.door && i === g0 - 1) { O.push({ k: 'door', i, H: [m - 0.52 + room0 * 0.04, m + 0.52 + room0 * 0.04, foot, foot + min(2.2, fh - 0.75)], room: x1 }); continue; }
        if (!f && !front && !p.low) continue;
        const kind = !f && front ? 'narrow' : p.win === 'mixed' ? (long && i % 2 ? 'narrow' : 'wide') : p.win, h = min(1.55, fh * 0.44), y0 = max(y + fh * 0.54 - h / 2, y + (f ? 0.3 : low + 0.25)), l = kind === 'wide' ? min(2.2, room0 - 0.7) : min(0.78, room0 * 0.28);
        for (const x of kind === 'wide' ? [m] : [m - l * 0.88, m + l * 0.88]) { O.push({ k: kind, i, H: [x - l / 2, x + l / 2, y0, y0 + h] }); drips.push([x, y0 - 0.08, l + 0.16]); }
      }
      for (let f = 1; f < floors; f++) drips.push([0, f * fh, L * 2]);
      const tone = grime({ x0: -L / 2, x1: L / 2, y0: 0, y1: H, s, drips }, sd, worn, { top: H }), B = { size, sd, loose: 0.7, tone };
      for (let i = 0; i < n; i++) { const [x0, x1] = range(i); bricks(b, q, { x0, x1, y0: 0, y1: H, s, holes: O.filter(o => o.i === i).map(o => opening(o.H[0], o.H[1], o.k === 'gate' || o.k === 'door' ? -0.1 : o.H[2], o.H[3])) }, B); }
      // pillars; those at the corners are shared with the next side
      const pier = (x0, x1, l, r) => { b.group([0, 0, out], null, () => bricks(b, q, { x0, x1, y0: 0, y1: H, s }, B)); for (const [on, x] of [[l, x0 + 0.012], [r, x1 - 0.012]]) if (on) b.box(0.024, H, 0.024, { at: [x, H / 2, -0.012], mat: 'mortar', bev: 0 }); /* closes the inner corner behind the bricks */ const dim = x => (u, v) => times(tone(x, v), 0.9); if (r) b.group([x1, 0, 0], [0, 90, 0], () => bricks(b, q, { x0: -out, x1: 0, y0: 0, y1: H, s: s + x1 }, Object.assign({}, B, { tone: dim(x1) }))); if (l) b.group([x0, 0, 0], [0, -90, 0], () => bricks(b, q, { x0: 0, x1: out, y0: 0, y1: H, s: s + x0 }, Object.assign({}, B, { tone: dim(x0) }))); };
      pier(-L / 2 - out, -L / 2 - out + cq, false, true); for (const x of X) pier(x - pw / 2, x + pw / 2, true, true); pier(L / 2 + out - cq, L / 2 + out, true, false);
      course(L, X, 0, low, 0.1, O.filter(o => o.k === 'gate' || o.k === 'door').map(o => [o.H[0], o.H[1]]), 0.03); for (let f = 1; f < floors; f++) course(L, X, f * fh - 0.1, 0.2, 0.1, null, 0.03); course(L, X, H, cope, 0.38, null, 0.04);
      if (roofY < H - 0.01) b.group([0, 0, -0.3], [0, 180, 0], () => bricks(b, q, { x0: -L / 2 + 0.3, x1: L / 2 - 0.3, y0: roofY, y1: H, s: s + 40 }, Object.assign({}, B, { tone: () => [0.85, 0.85, 0.85] })));
      for (const o of O) {
        const [x0, x1, y0, y1] = o.H, m = (x0 + x1) / 2, W1 = x1 - x0, H1 = y1 - y0; brickJambs(b, q, o.H, deep, B, { skip: 'b' });
        if (o.k === 'wide' || o.k === 'narrow') { const big = o.k === 'wide'; sill(b, q, m, y0, W1, deep); fill(b, q, m, (y0 + y1) / 2, W1, H1, deep - 0.05, p.glass, { nx: big ? max(1, round(W1 / 0.72)) * 2 : 2, ny: 3, mx: big ? 2 : 0, rust, dirt: 0.3 + worn * 0.5, frame: 0.06, coarse }); }
        if (o.k === 'door') {
          const g = q.int(1, 9999), D = W1 - 0.14, h = H1 - 0.07, T0 = rusty(grime({ x0: -D / 2, x1: D / 2, y0: 0, y1: h, s: 3 }, g, worn * 0.7), doorRust(g, p.rust * 0.7, D, h), ratio(RUST, '#74797a')); b.box(W1 + 0.1, foot, deep + 0.35, { at: [m, foot / 2, 0.175 - deep / 2], mat: 'base', bev: 0.015 });
          b.group([m, y0, -deep + 0.08], null, () => {
            for (const e of [1, -1]) b.box(0.08, H1, 0.13, { at: [e * (W1 / 2 - 0.04), H1 / 2, 0.02], mat: 'frame', bev: 0.01 }); b.box(W1 - 0.16, 0.08, 0.13, { at: [0, H1 - 0.04, 0.02], mat: 'frame', bev: 0.01 }); plate(b, D, h, 'door', T0, { at: [0, 0, 0.02] }); b.box(D * 0.86, 0.24, 0.008, { at: [0, 0.18, 0.024], mat: 'metal', tint: 1, bev: 0 });
            b.box(0.05, 0.22, 0.014, { at: [D / 2 - 0.1, h * 0.47, 0.028], mat: 'metal', bev: 0.003 }); b.box(0.14, 0.028, 0.03, { at: [D / 2 - 0.14, h * 0.49, 0.066], mat: 'metal', bev: 0.006 }); b.box(0.022, 0.022, 0.05, { at: [D / 2 - 0.085, h * 0.49, 0.045], mat: 'metal', bev: 0 }); for (const v of [0.12, 0.5, 0.88]) b.cyl(0.016, 0.12, 6, { at: [-D / 2, h * v, 0.045], mat: 'metal', bev: 0 });
          });
          if (o.room - x1 > 0.6) b.group([(x1 + min(o.room, x1 + 1.3)) / 2, 1.95, 0.012], [0, 0, q.sym(1.2)], () => notice(b, q, min(0.5, o.room - x1 - 0.2), 0.34, 'sign'));
        }
        if (o.k === 'gate') {
          const Y = max(0.09, gh * p.lift), W2 = W1 - 0.08, g = q.int(1, 9999), T0 = rusty(grime({ x0: -W2 / 2, x1: W2 / 2, y0: 0, y1: gh, s: o.i * 7 }, g, worn * 1.1), doorRust(g, p.rust * 0.9, W2, gh), ratio(RUST, '#91887a')), shift = p.lift > 0.02 ? Y : 0;
          for (const e of [1, -1]) b.box(0.09, gh, 0.12, { at: [m + e * (W1 / 2 - 0.045), gh / 2, -deep + 0.05], mat: 'gate', tint: -0.6, bev: 0.01 }); b.box(W1 - 0.18, 0.2, 0.15, { at: [m, gh - 0.1, -deep + 0.06], mat: 'gate', tint: -0.4, bev: 0.015 });
          if (gh - 0.2 - Y > 0.1) b.group([m, 0, -deep], [0, 0, 90], () => sheets(b, q, { x0: Y, x1: gh - 0.15, y0: -W2 / 2, y1: W2 / 2 }, { kind: 'wave', pitch: 0.12, deep: 0.028, slot: 'gate', step: 0.6, wide: 9, tone: (u, v) => T0(-v, u - shift) }));
          b.box(W2, 0.13, 0.06, { at: [m, Y - 0.02, -deep + 0.015], mat: 'gate', tint: -0.6, bev: 0.012 }); b.box(0.2, 0.035, 0.05, { at: [m, Y + 0.16, -deep + 0.055], mat: 'metal', bev: 0.01 }); b.box(W1, 0.03, 0.3, { at: [m, 0.015, -0.02], mat: 'base', bev: 0 });
          if (p.lift > 0.02) { PS.quad(b, W2, 0.06, { at: [m, Y, -deep - 0.04], mat: 'dark' }); const [r0, r1] = range(o.i); room(b, r0, r1, 0.03, fh - 0.2, -d + 0.4, -deep - 0.03, { wall: 'inside', floor: 'inside', dark: 0.18, step: 2 }); }
        }
      }
      if (front && gates && p.awn) { // sheets on a light frame, one length per bay
        const y1 = fh - 0.16, D = p.ad, drop = D * 0.34, z0 = 0.02, sl = drop / D; for (let i = g0; i < g0 + gates; i++) {
          const x0 = -L / 2 + a * i - (i === g0 ? pw / 2 + 0.05 : 0), x1 = -L / 2 + a * (i + 1) + (i === g0 + gates - 1 ? pw / 2 + 0.05 : 0), e = q.range(0, 0.07) * (0.3 + b.wonk), D1 = D + e, g = q.int(1, 9999);
          slope(b, y1 - drop - sl * e, D1, D1 - z0, sl * (D1 - z0), S1 => { b.box(x1 - x0 - 0.012, S1 - 0.03, 0.016, { at: [(x0 + x1) / 2, S1 / 2, 0.004], mat: 'sheet', tint: -1.6, bev: 0 }); b.group([0, 0, 0.012], null, () => sheets(b, q, { x0, x1, y0: 0, y1: S1 }, { kind: 'wave', pitch: 0.16, deep: 0.035, slot: 'sheet', step: 0.5, edges: true, wide: 0.95, tone: rusty((u, v) => { const n0 = fbm(u * 0.7, v * 0.5, 0.4, sd + 61, 3), r = smooth(0, 0.8, noise(u * 3.1, v * 0.35, 0.4, sd + 62)), k = 1 + n0 * 0.16 - r * 0.34 * worn; return [k, k * 0.99, k * (1 - 0.06 * worn)]; }, rusting(g, p.rust, 1.1, 0.6), rust) })); });
        }
        const A = -L / 2 + a * g0, Z = -L / 2 + a * (g0 + gates), at = z => y1 - drop * z / D - 0.05; for (const z of [D * 0.5, D - 0.08]) b.box(Z - A + pw * 0.8, 0.06, 0.05, { at: [(A + Z) / 2, at(z), z], mat: 'metal', bev: 0 });
        for (let i = 0; i <= gates; i++) { const x = A + a * i, k = i === 0 && g0 === 0 ? 0.35 : i === gates && g0 + gates === nx ? -0.35 : 0; for (const e of [1, -1]) if (!(k && e * k < 0)) { const X1 = x + (k || e * 0.2); b.sweep([[X1, at(out) - 0.05, out - 0.02], [X1, at(D - 0.08) - 0.05, D - 0.08]], 0.028, 4, { mat: 'metal', up: [1, 0, 0] }); b.sweep([[X1, at(out) - 0.75, out - 0.02], [X1, at(D * 0.62) - 0.05, D * 0.62]], 0.024, 4, { mat: 'metal', up: [1, 0, 0] }); } }
      }
      if (side === 'back' && p.pipes) for (const i of nx > 3 ? [1, nx - 2] : [0]) downpipe(b, range(i)[1] - 0.16, H - 0.02, 0.1, 0, 'frame');
    });
    corners(0, low, 0.03); for (let f = 1; f < floors; f++) corners(f * fh - 0.1, 0.2, 0.03); corners(H, cope, 0.06);
    // flat roof of felt
    b.group([0, roofY, 0], null, () => {
      const X = w / 2 - 0.28, Z = d / 2 - 0.28, n = new Net(), cols = max(1, round(X * 2 / 2.1)), c = X * 2 / cols, step = max([2, 0.8, 0.5][b.detail], Math.sqrt(4 * X * Z / 700)), J = [];
      for (let i = 0; i < cols; i++) { const x = -X + c * i; let z = -Z; const z1 = q.range(2.4, 5); for (let j = 0; z < Z - 0.01; j++) { let e = z + (j ? 5 : z1); if (Z - e < 0.8) e = Z; const t = q.range(0.93, 1.07); PS.place.skin(n, { at: (u, v, y) => [u, y, -v] }, lines(x, x + c, step), lines(-e, -z, step), [], 'roof', { k: (u, v) => { const g = fbm(u * 0.35, v * 0.35, 0.5, sd + 71, 3), edge = smooth(0.9, 0, min(X - abs(u), Z - abs(v))), k = t * (1 + g * 0.2 * worn * 2) * (1 - edge * 0.3 * worn); return [k, k, k * (1 - 0.03 * worn)]; } }); if (e < Z) J.push([x + c / 2, e, c, 0.035]); z = e; } if (i) J.push([x, 0, 0.035, Z * 2]); }
      n.out(b, 'roof', { smooth: 40 }); for (const [x, z, a, e] of J) PS.quad(b, a, e, { at: [x, 0.006, z], rot: [-90, 0, 0], mat: 'roof', shade: () => 0.68 });
      const I = w - 1.3, K = d - 1.3, uw = min(2.7, I * 0.45), ud = min(1.9, K * 0.7), space = p.unit ? uw + 0.9 : 0, sw = 1.7, m = min(p.sky, floor((I - space) / (sw + 0.45))), cell = (I - space) / m; for (let i = 0; i < m; i++) b.group([-I / 2 + cell * (i + 0.5), 0, 0], [0, 90, 0], () => skylight(b, q, max(1.4, K * 0.8), sw, 0.62));
      if (p.unit) b.group([I / 2 - space / 2 + 0.1, 0, -max(0, K / 2 - ud / 2 - 0.4) * 0.6], null, () => roofUnit(b, q, uw, 1.35, ud, worn));
    });
    b.foot = [0, 0];
  }
});
/* ---------- block workshop ---------- */
/* Flat steel door with its foot at the origin. */
const steelDoor = (b, q, w, h, worn, rust) => {
  const g = q.int(1, 9999), D = w - 0.12, H = h - 0.06, tone = rusty(grime({ x0: -D / 2, x1: D / 2, y0: 0, y1: H, s: g % 50 }, g, worn * 0.8), doorRust(g, rust * 0.7, D, H), ratio(RUST, '#66666a'));
  for (const e of [1, -1]) b.box(0.07, h, 0.12, { at: [e * (w / 2 - 0.035), h / 2, 0.02], mat: 'frame', bev: 0.01 }); b.box(w - 0.14, 0.07, 0.12, { at: [0, h - 0.035, 0.02], mat: 'frame', bev: 0.01 }); plate(b, D, H, 'door', tone, { at: [0, 0, 0.02] });
  b.box(D * 0.9, 0.2, 0.008, { at: [0, 0.14, 0.024], mat: 'metal', tint: 0.6, bev: 0 }); b.box(0.05, 0.2, 0.014, { at: [D / 2 - 0.09, H * 0.47, 0.028], mat: 'metal', bev: 0.003 }); b.box(0.13, 0.028, 0.03, { at: [D / 2 - 0.12, H * 0.49, 0.062], mat: 'metal', bev: 0.006 }); for (const v of [0.12, 0.5, 0.88]) b.cyl(0.016, 0.12, 6, { at: [-D / 2, H * v, 0.045], mat: 'metal', bev: 0 });
};
/* Leaf of a framed wooden gate from its hinge at the origin towards s, with `cols` panels side by side in two rows. Old paint has come off. */
const framedLeaf = (b, q, s, w, h, cols, worn) => b.group([s * w / 2, 0, 0], null, () => {
  const g = q.int(1, 9999), W = w - 0.014, f = 0.12, bare = ratio('#6d5b45', '#9db5a4'), a = (W - f) / cols, mid = h * 0.5, rows = [[f * 0.5, mid], [mid, h - f * 0.5]];
  const tone = flake => (u, v) => { const n = fbm(u * 1.8, v * 0.9, 0.4, g, 3), m = smooth(1.02 - worn * 1.1, 1.08 - worn * 1.1, n + noise(u * 13, v * 3.6, 1.5, g + 1) * 0.5 + smooth(0.5, 0, v) * 0.45 + flake), d = smooth(0.7, 0, v) * worn * 0.4 + 0.12 * worn * noise(u * 6, v * 0.8, 2.5, g + 2), k = 1 + n * 0.08 - d; return F.blend([k, k, k], times(bare, k), m); };
  const bar1 = (x, y, A, B, z) => b.box(A, B, 0.045, { at: [x, y, z], mat: 'gate', tint: q.sym(0.5), bev: 0.008, shade: v => tone(-0.25)(x + v[0], y + v[1]) });
  b.box(W, h - 0.02, 0.03, { at: [0, h / 2, -0.035], mat: 'gate', bev: 0 });
  for (let i = 0; i < cols; i++) rows.forEach(([y0, y1], r) => { const x = -W / 2 + f / 2 + a * (i + 0.5), slot = r && cols > 1 ? 'panel' : 'gate'; plate(b, a - f + 0.02, y1 - y0 - f + 0.02, slot, tone(r ? 0.05 : 0.12), { at: [x, y0 + f / 2 - 0.01, -0.018], step: [0.5, 0.075, 0.05][b.detail] }); if (b.detail) for (let j = 1, n = max(2, round((a - f) / 0.24)); j < n; j++) PS.quad(b, 0.012, y1 - y0 - f, { at: [x + (a - f) * (j / n - 0.5), (y0 + y1) / 2, -0.015], mat: 'dark' }); });
  for (let i = 0; i <= cols; i++) bar1(-W / 2 + f / 2 + a * i, h / 2, f, h - 0.02, 0); for (let i = 0; i < cols; i++) for (const y of [f / 2 + 0.01, mid, h - f / 2 - 0.01]) bar1(-W / 2 + f / 2 + a * (i + 0.5), y, a - f, f, -0.002);
  for (const v of [0.1, 0.5, 0.9]) { b.box(min(0.5, w * 0.45), 0.05, 0.012, { at: [-s * (W / 2 - min(0.25, w * 0.22)), h * v, 0.028], mat: 'metal', bev: 0.003 }); b.cyl(0.022, 0.13, b.detail ? 7 : 5, { at: [-s * w / 2, h * v, 0.02], mat: 'metal', bev: 0 }); } b.box(0.035, 0.22, 0.03, { at: [s * (W / 2 - f / 2), h * 0.44, 0.04], mat: 'metal', bev: 0.008 });
});
/* Mushroom cap of a vent on a roof. */
const ventCap = (b, q) => { const n = b.seg(12, 7), k = q.range(0.72, 0.88); b.lathe([[0.2, 0], [0.19, 0.03], [0.1, 0.07], [0.09, 0.34]], n, { mat: 'vent', caps: false, smooth: 35, scale: k }); b.lathe([[0.1, 0.34], [0.17, 0.35], [0.175, 0.45], [0.15, 0.5], [0.05, 0.53], [0, 0.53]], n, { mat: 'vent', tint: 0.5, smooth: 40, scale: k }); if (b.detail) b.lathe([[0.13, 0.27], [0.13, 0.3]], n, { mat: 'metal', caps: false, scale: k }); };
prop({
  id: 'blockworkshop', name: 'Block workshop', cat: 'Buildings', style: LOOK,
  params: [R('w', 'Length', 6, 30, 0.2, 14.4, 'm'), R('d', 'Depth', 5, 18, 0.2, 9.4, 'm'), R('h', 'Wall height', 3, 7, 0.1, 4.2, 'm'), R('ph', 'Roof edge height', 0.2, 1.4, 0.05, 0.55, 'm'), R('rise', 'Roof slope', 0, 1, 0.05, 0.15, 'm'), R('n', 'Bays, long side', 2, 14, 1, 7), S('glass', 'Windows', GLASS, 'whole'), T('rear', 'Windows on the other sides', true), T('side', 'Door, long side', true),
    R('gw', 'Gate width', 2, 5, 0.1, 3.2, 'm'), R('gh', 'Gate height', 2.2, 5, 0.1, 3.1, 'm'), T('top', 'Window over the gate', true), OPEN(0), T('end', 'Door and window, gate side', true), T('guard', 'Corner guard', true), T('pipes', 'Rain pipes', true), T('cables', 'Cables', true), T('box', 'Meter box', true), T('stack', 'Chimney', true), R('vents', 'Roof vents', 0, 8, 1, 3), BRICK(0.6), RUSTY(0.35), WORN(0.5)],
  colors: colors('brick brick2 mortar base roof wood woodDark sheet trim door frame steel glass metal dark inside', { brick: ['Blocks', '#cfb474', 0.93], brick2: ['Second blocks', '#c0a361', 0.93], mortar: ['Mortar', '#978462', 1], base: ['Sills and corner guard', '#8d8a82', 0.95], cope: ['Roof edge', '#a4a497', 0.95], roof: ['Roof felt', '#4c4d4d', 0.95], felt: ['Inside of the roof edge', '#3b3c3c', 0.95], trim: ['Gutter and pipes', '#77858b', 0.6, 0.3], gate: ['Gate', '#9db5a4', 0.8], panel: ['Gate panels', '#a5a180', 0.85], door: ['Doors', '#66666a', 0.6, 0.15], frame: ['Door frames', '#57585c', 0.6, 0.15], steel: ['Window frames', '#566069', 0.55, 0.3], glass: ['Window glass', '#3b424d', 0.2, 0.2], vent: ['Roof vents', '#85888a', 0.65, 0.15], panelbox: ['Meter box', '#7f938e', 0.6, 0.2], red: ['Red line', '#9c4a3b', 0.8] }),
  make(b, p) {
    const { w, d, h, ph, rise } = p, q = b.fork(1), sd = q.int(1, 9999), top = h + rise + ph, t = 0.3, deep = 0.24, worn = p.worn, size = F.brickSize(b, p.size, 2 * (w + d) * (h + 0.3) * 0.92), rust = ratio(RUST, C.sheet[1]), stain = ratio('#93774c', '#cfb474');
    const wy0 = min(1.25, h * 0.31), wy1 = min(h - 0.55, wy0 + 2.05), dh = min(2.1, h - 0.5), dw = 1.02, n = min(p.n, max(2, floor(w / 1.5))), bay = w / n, ww = min(1.02, bay - 0.5), door = p.side ? floor(n / 2) : -1, bays = i => w * ((i + 0.5) / n - 0.5);
    const gh = min(p.gh, h - 0.45), gw = min(p.gw, d - 1.5), gx0 = -d / 2 + min(0.85, (d - gw) / 2), gx1 = gx0 + gw, gm = (gx0 + gx1) / 2, tr = p.top && gh > 2.75 ? min(0.85, gh - 2.1) : 0, leafH = gh - (tr ? tr + 0.1 : 0) - 0.05, left = d / 2 - gx1, dx = d / 2 - 0.5 - dw / 2, eDoor = p.end && left > dw + 1, eWin = eDoor && left > dw + 2.1, ex = (gx1 + dx - dw / 2) / 2;
    around(b, w, d, (side, L, s) => {
      const front = side === 'front', gateSide = side === 'right', W = { x0: -L / 2, x1: L / 2, y0: 0, y1: top, s, holes: [], drips: [] }, O = [], win = (x, l, y0, y1, k) => { O.push({ k: k || 'win', H: [x - l / 2, x + l / 2, y0, y1] }); W.drips.push([x, y0 - 0.07, l + 0.14]); };
      if (front) { W.holes.push(opening(-L / 2 + t, L / 2 - t, h, top + 0.1)); for (let i = 0; i < n; i++) if (i === door) O.push({ k: 'door', H: [bays(i) - dw / 2, bays(i) + dw / 2, 0, dh] }); else win(bays(i), ww, wy0, wy1); }
      else if (gateSide) { O.push({ k: 'gate', H: [gx0, gx1, 0, gh] }); if (eDoor) O.push({ k: 'door', H: [dx - dw / 2, dx + dw / 2, 0, dh + 0.1] }); if (eWin) win(ex, 0.8, 0.95, min(2.35, h - 0.5), 'bars'); }
      else if (p.rear) { const m = side === 'back' ? n : max(1, round(L / 3.4)); for (let i = 0; i < m; i++) win(L * ((i + 0.5) / m - 0.5), ww, wy0, wy1); }
      for (const o of O) W.holes.push(opening(o.H[0], o.H[1], o.H[2] ? o.H[2] : -0.1, o.H[3]));
      const g0 = grime(W, sd, worn, { top: front ? h : top }), tone = (u, v) => { const m = smooth(0.35, 0.95, fbm((u + s) * 0.55, v * 0.6, 0.7, sd + 41, 3) + smooth(1.6, 0, v) * 0.22) * worn; return F.blend(g0(u, v), times(stain, g0(u, v)), min(1, m)); }, B = { size, sd, loose: 0.6, tone }; bricks(b, q, W, B);
      for (const o of O) {
        const [a, c, e, f] = o.H, m = (a + c) / 2, l = c - a; brickJambs(b, q, o.H, deep, B, { skip: 'b' });
        if (o.k === 'win' || o.k === 'bars') {
          sill(b, q, m, e, l, deep); fill(b, q, m, (e + f) / 2, l, f - e, deep - 0.05, o.k === 'bars' ? 'whole' : p.glass, { nx: o.k === 'bars' ? 2 : 3, ny: o.k === 'bars' ? 3 : 4, my: o.k === 'bars' ? 0 : 2, rust, dirt: 0.3 + worn * 0.6, frame: 0.06, coarse: clamp(Math.sqrt(n / 7), 1, 1.7) });
          if (o.k === 'bars') { const k = max(3, round(l / 0.14)); for (let i = 1; i < k; i++) b.cyl(0.011, f - e, b.detail ? 5 : 4, { at: [a + l * i / k, (e + f) / 2, -0.07], mat: 'metal', bev: 0 }); for (const v of [0.2, 0.8]) b.box(l, 0.03, 0.014, { at: [m, lerp(e, f, v), -0.07], mat: 'metal', bev: 0 }); }
        }
        if (o.k === 'door') { b.group([m, 0.03, -deep + 0.05], null, () => steelDoor(b, q, l, f - 0.03, worn, p.rust)); b.box(l, 0.03, deep + 0.12, { at: [m, 0.015, 0.06 - deep / 2], mat: 'base', bev: 0.008 }); }
        if (o.k === 'gate') {
          for (const e1 of [1, -1]) b.box(0.07, f, 0.12, { at: [m + e1 * (l / 2 - 0.03), f / 2, -deep + 0.06], mat: 'gate', tint: -0.7, bev: 0.01 }); b.box(l, 0.05, 0.12, { at: [m, f - 0.02, -deep + 0.06], mat: 'gate', tint: -0.7, bev: 0.008 });
          if (tr) { b.box(l - 0.08, 0.1, 0.13, { at: [m, f - tr - 0.05, -deep + 0.065], mat: 'gate', tint: -0.4, bev: 0.012 }); b.group([m, f - tr / 2 - 0.02, -deep + 0.03], null, () => steelWindow(b, q, l - 0.1, tr - 0.04, { nx: max(3, round(l / 0.4)), ny: 2, dirt: 0.4 + worn * 0.5, broken: p.glass === 'whole' || p.glass === 'boards' ? 0 : 1, slot: 'gate', frame: 0.05 })); }
          room(b, a - 0.45, min(L / 2 - 0.4, c + 0.5), 0.02, h - 0.15, -min(w - 0.5, 9), -deep, { wall: 'inside', floor: 'inside', dark: 0.18, step: 1.6 }); b.box(l, 0.03, 0.42, { at: [m, 0.015, -0.08], mat: 'base', bev: 0 });
        }
      }
      if (front) {
        if (p.pipes) { const at = [...new Set([0, 3, 5].map(i => i * n / 7).map(round))].filter(i => i < n); for (const i of at) { const x = i ? -L / 2 + bay * i : -L / 2 + 0.16; downpipe(b, x, h - 0.06, 0.12, 0); b.cyl(0.066, 0.5, b.detail ? 8 : 5, { at: [x, 0.45, 0.09], mat: 'metal', bev: 0 }); } }
        if (p.box) { const x = bays(0) + (bay > 1.6 ? 0.1 : 0.2), y = min(0.62, wy0 - 0.4); b.box(0.56, 0.36, 0.2, { at: [x, y, 0.1], mat: 'panelbox', bev: 0.015 }); b.box(0.6, 0.03, 0.25, { at: [x, y + 0.19, 0.115], mat: 'panelbox', tint: 0.6, bev: 0.006 }); b.box(0.44, 0.24, 0.016, { at: [x, y - 0.01, 0.205], mat: 'panelbox', tint: -0.5, bev: 0.005 }); b.cyl(0.03, y - 0.18, b.detail ? 7 : 4, { at: [x, (y - 0.18) / 2, 0.08], mat: 'metal', bev: 0 }); }
      }
      if (gateSide) {
        if (p.guard && gx0 + d / 2 > 0.5) { const G = 1.3, l = 0.52, x = -L / 2 + l / 2 - 0.03; b.box(l, G, 0.05, { at: [x, G / 2, 0.022], mat: 'base', tint: 0.6, bev: 0.012 }); b.box(0.05, G, 0.2, { at: [-L / 2 - 0.022, G / 2, -0.06], mat: 'base', tint: 0.2, bev: 0.012 }); PS.quad(b, l - 0.16, G - 0.13, { at: [x, (G - 0.13) / 2, 0.049], mat: 'brick', shade: () => 0.85 }); for (const e of [1, -1]) PS.quad(b, 0.028, G - 0.13, { at: [x + e * (l / 2 - 0.08), (G - 0.13) / 2, 0.051], mat: 'red' }); PS.quad(b, l - 0.13, 0.028, { at: [x, G - 0.13, 0.051], mat: 'red' }); }
        if (eDoor) { const y = min(h - 0.35, 3.3); b.box(0.22, 0.34, 0.12, { at: [ex + 0.1, y, 0.06], mat: 'trim', bev: 0.014 }); for (let i = 0; i < 4; i++) PS.quad(b, 0.16, 0.02, { at: [ex + 0.1, y - 0.1 + i * 0.065, 0.1215], mat: 'dark' }); b.box(0.26, 0.03, 0.17, { at: [ex + 0.1, y + 0.185, 0.08], mat: 'trim', tint: -0.5, bev: 0.005 }); }
        if (p.cables) { const sag = (x0, y0, x1, y1, k) => { const P = []; for (let i = 0; i <= 8; i++) { const v = i / 8; P.push([lerp(x0, x1, v), lerp(y0, y1, v) - k * 4 * v * (1 - v)]); } cable(b, P, 0.011); }, Y = top - 0.42; sag(-L / 2 + 0.1, Y - 0.12, L * 0.04, Y, 0.2); sag(-L / 2 + 0.1, Y - 0.2, L * 0.04, Y - 0.03, 0.06); sag(L * 0.04, Y, L / 2 - 0.15, Y + 0.08, 0.13); if (eDoor) cable(b, [[ex + 0.1, min(h - 0.35, 3.3) + 0.2], [ex + 0.1, Y - 0.05]], 0.011); }
      }
    });
    // gate: a narrow leaf to walk through and a wide one
    const X = w / 2 - deep + 0.1, W1 = gw - 0.1, w1 = W1 / 3, leaf = (name, hinge, s, l, cols) => b.moving(name, [X, 0.03, -hinge], [0, 90 - s * p.open, 0], () => framedLeaf(b, q, s, l, leafH, cols, worn)); // right of the building: local x runs to -z
    leaf('Gate left', gm - W1 / 2, 1, w1, 1); leaf('Gate right', gm + W1 / 2, -1, W1 - w1, 2);

    // roof edge on three sides, lined with felt
    const o = 0.05, cw = t + o * 2, ch = 0.1, cope = (L, x, z, rot) => mass(b, q, L, ch, cw, { at: [x, top, z], rot: [0, rot, 0], slot: 'cope', worn: worn * 1.3, bev: 0.02 });
    cope(d + o * 2, w / 2 - t / 2, 0, 90); cope(d + o * 2, -w / 2 + t / 2, 0, 90); cope(w - t * 2 - o * 2 + 0.02, 0, -d / 2 + t / 2, 0);
    const joints = (L, fn) => { const m = max(1, round(L / 1.3)); for (let i = 1; i < m; i++) fn(L * (i / m - 0.5) + q.sym(0.06)); }; for (const e of [1, -1]) joints(d, z => PS.quad(b, cw - 0.04, 0.016, { at: [e * (w / 2 - t / 2), top + ch + 0.002, z], rot: [-90, 0, 0], mat: 'felt' })); joints(w - 1, x => PS.quad(b, 0.016, cw - 0.04, { at: [x, top + ch + 0.002, -d / 2 + t / 2], rot: [-90, 0, 0], mat: 'felt' }));
    const lining = (L, x, z, rot, k) => b.group([x, h - 0.03, z], [0, rot, 0], () => plate(b, L, top - h + 0.04, 'felt', (u, v) => { const r = smooth(-0.1, 0.7, noise(u * 4.2, v * 0.4, k, sd + 61)), g = 1 + fbm(u * 0.8, v, k, sd + 62, 2) * 0.2 + r * 0.45 * worn; return [g, g, g * 0.98]; }, { step: [1.2, 0.26, 0.16][b.detail] }));
    lining(d - t, w / 2 - t, t / 2, -90, 1); lining(d - t, -w / 2 + t, t / 2, 90, 2); lining(w - t * 2, 0, -d / 2 + t, 0, 3);
    const run = d - t + 0.1, rw = w - t * 2; b.group([0, 0, 0], null, () => slope(b, h + 0.01, d / 2 + 0.1, run, rise, L => {
      b.box(rw, L, 0.05, { at: [0, L / 2, -0.022], mat: 'roof', tint: -1, bev: 0 });
      const N = new Net(), cols = max(3, round(rw / max(0.66, Math.sqrt(rw * L / [60, 330, 900][b.detail]) * 0.5))), c = rw / cols, dust = (u, v) => { const g = fbm(u * 0.34, v * 0.3, 0.5, sd + 71, 3), f = noise(u * 5, v * 1.2, 0.5, sd + 72), m = smooth(0.15, 0.95, g + f * 0.25) * worn; return 1 + g * 0.12 + f * 0.05 + m * 1.1; };
      for (let i = 0; i < cols; i++) { const x0 = -rw / 2 + c * i, x1 = x0 + c; let y = -q.range(0, 3); while (y < L) { const l = q.range(2.6, 5.5), a = max(0, y), z = min(L, y + l); y += l; if (z - a < 0.04) continue; const tt = q.range(0.84, 1.14), m = max(1, round((z - a) / [3, 0.8, 0.45][b.detail])), T1 = 0.022, T0 = 0.006, at = (u, v, D) => { const k = dust(u, v) * tt; return pt(u, v, D, [k, k * 0.985, k * 0.965]); };
        for (let j = 0; j < m; j++) { const v0 = lerp(a, z, j / m) + (j || a === 0 ? 0 : 0.014), v1 = lerp(a, z, (j + 1) / m), up = F.FLAT; N.face(up, [at(x0, v0, T0), at(x1, v0, T1), at(x1, v1, T1), at(x0, v1, T0)], 'roof'); N.face({ at: (v, D) => [x1, v, D] }, [[v0, 0], [v1, 0], [v1, T1], [v0, T1]].map(e => pt(e[0], e[1], 0, 0.55)), 'roof'); }
      } }
      N.out(b, 'roof', { smooth: 12 });
      // chimney along the left edge, covered with slabs, and vent caps
      const plumb = -atan2(rise, run) * DEG, stand = (x, v, fn) => b.group([x, v, 0.02], [90 + plumb, 0, 0], fn), cl = min(3.1, L * 0.4), cx = -rw / 2 + 0.95, cy = L * 0.34, taken = p.stack ? [[cx, cy, cl / 2 + 0.3]] : [];
      if (p.stack) stand(cx, cy, () => { const H = 0.62, cd = 0.56; around(b, cd, cl, (sd0, l1, s1) => { const W = { x0: -l1 / 2, x1: l1 / 2, y0: -0.12, y1: H, s: s1 + 90, holes: [] }; bricks(b, q, W, { size: max(0.4, size * 0.8), sd: sd + 5, loose: 0.6, tone: grime(W, sd + 5, worn) }); }); const m = max(2, round(cl / 0.62)); for (let i = 0; i < m; i++) b.box(cd + 0.2, 0.12, cl / m + 0.03, { at: [0, H + 0.05, cl * ((i + 0.5) / m - 0.5)], rot: [q.sym(2) * b.wonk, q.sym(2) * b.wonk, q.sym(2.5) * b.wonk], mat: 'roof', tint: q.sym(1), bev: 0.022 }); });
      const spots = [[0.165, 0.42], [0.27, 0.17], [0.51, 0.17]]; for (let i = 0, k = 0; k < p.vents && i < 60; i++) { const [u, v] = spots[i] || [q.range(0.1, 0.94), q.range(0.12, 0.88)], x = (u - 0.5) * rw, y = v * L; if (taken.some(e => hypot(e[0] - x, e[1] - y) < (e[2] || 0.3) + 0.45)) continue; taken.push([x, y]); k++; stand(x, y, () => ventCap(b, q)); }
    }));
    // gutter along the eaves
    b.extrude([[0, 0], [0.13, 0], [0.17, 0.04], [0.18, 0.14], [0.155, 0.14], [0.145, 0.05], [0.025, 0.03], [0.02, 0.14], [0, 0.14]], w - 0.02, { at: [0, h - 0.12, d / 2], rot: [0, -90, 0], mat: 'trim', bev: 0 });
    b.foot = [0, 0];
  }
});
})();
