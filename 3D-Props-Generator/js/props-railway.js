/* Railway: track on gravel, on a slab or on the ground. Straight, curved, with a switch, or two tracks that cross.
 *
 * Tracks run along x. A line gives the middle of a track: at(s) is [x, z, heading] at the distance s along it, and an offset
 * points to the right of the heading (+z for a heading of 0). Rails, sleepers and gravel are laid along lines, end evenly
 * and are cut flat, so pieces with the same settings join end to end. The pivot is the middle of the main track. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, RAD } = PS, N = PS.nature;
const { min, max, sin, cos, tan, asin, atan, atan2, abs, round, floor, ceil, hypot, sqrt, sign, PI } = Math;

const when = (r, f) => Object.assign(r, { when: f }), plain = p => p.plan === 'straight' || p.plan === 'arc', road = p => p.plan === 'straight' && p.road !== 'none';
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* Straight bar between two points. */
const bar = (b, p, q, tall, deep, o) => { const d = [0, 1, 2].map(k => q[k] - p[k]), L = hypot(...d); b.group([0, 1, 2].map(k => (p[k] + q[k]) / 2), [0, atan2(-d[2], d[0]) / RAD, 0], () => b.box(L, tall, deep, Object.assign({ rot: [0, 0, asin(d[1] / L) / RAD] }, o))); };

/* ---------- lines ---------- */
const straight = (len, a) => ({ len, turn: 0, at: s => [(s - len / 2) * cos(a), (s - len / 2) * sin(a), a] });
const arc = (len, turn) => { const r = len / turn; return { len, turn, at: s => { const a = turn * (s / len - 0.5); return [r * sin(a), r * (1 - cos(a)), a]; } }; };
const point = (g, s, off) => { const [x, z, a] = g.at(s); return [x - sin(a) * off, z + cos(a) * off]; };
/* Distances at which a line is cut into straight pieces, from s0 to s1. */
const stops = (b, g, s0, s1) => { const c = max(1, ceil(abs(g.turn) * abs(s1 - s0) / g.len / RAD / [9, 5, 3][b.detail])); return Array.from({ length: c + 1 }, (_, i) => lerp(s0, s1, i / c)); };
/* Runs fn in the space of a line: x follows it, z points to the right. */
const on = (b, g, s, fn) => { const [x, z, a] = g.at(s); b.group([x, 0, z], [0, -a / RAD, 0], fn); };

/* ---------- rail ---------- */
/* Half widths of a rail that is h tall. */
const size = h => ({ head: h * 0.235, foot: h * 0.46, web: h * 0.06 });
/* Rail through the points [x, z] with its foot at y. o.n0 and o.n1 replace the direction across the rail at its ends, for slanted
 * cuts. o.wide(i) scales its width at a point. */
const rail = (b, P, y, h, o) => {
  o = o || {}; const { head: H, foot: F, web: w } = size(h), V = [], G = [], n = P.length;
  const right = b.detail === 2 ? [[F, 0], [F, 0.06], [w * 2, 0.15], [w, 0.24], [w, 0.66], [w * 2, 0.73], [H, 0.78], [H, 0.93], [H * 0.86, 0.985], [H * 0.6, 1]] : b.detail ? [[F, 0], [F, 0.07], [w, 0.18], [w, 0.7], [H, 0.78], [H, 0.93], [H * 0.72, 1]] : [[F, 0], [F, 0.08], [w, 0.16], [w, 0.74], [H, 0.78], [H, 1]];
  const Q = right.concat(right.slice().reverse().map(v => [-v[0], v[1]])), m = Q.length, top = right.length - 1;
  const dir = (a, c) => { const l = hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; };
  P.forEach((p, i) => {
    const u = i ? dir(P[i - 1], p) : dir(p, P[1]), v = i < n - 1 ? dir(p, P[i + 1]) : u, d = [u[0] + v[0], u[1] + v[1]], k = 2 / (d[0] * d[0] + d[1] * d[1]);
    const c = !i && o.n0 || i === n - 1 && o.n1 || [-d[1] * k, d[0] * k], e = o.wide ? o.wide(i) : 1; for (const q of Q) V.push([p[0] + c[0] * q[0] * e, y + q[1] * h, p[1] + c[1] * q[0] * e]);
  });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m; G.push({ v: [i * m + k, i * m + j, (i + 1) * m + j, (i + 1) * m + k], s: j === top ? 'shine' : undefined }); }
  G.push({ v: Array.from({ length: m }, (_, j) => j) }, { v: Array.from({ length: m }, (_, j) => n * m - 1 - j) });
  if (PS.newell(V, G[top].v)[1] < 0) G.forEach(f => f.v.reverse());
  return b.push(V, G, { mat: 'rail', smooth: 35, tint: o.tint || 0 });
};

/* ---------- bed ---------- */
/* Gravel between the offsets v0(s) and v1(s) of a line, `up` high, with slopes that reach `out` further. s0(v) and s1(v) say where it
 * starts and ends. Both ends get the same edge whatever the seed, unless they are hidden (o.hide0, o.hide1). */
const gravel = (b, q, g, o) => {
  const { v0, v1, up, out, cell } = o, wide = v1(g.len) - v0(g.len), nt = max(3, round(wide / cell)), ns = max(1, round(hypot(out, up) / cell)), U = [], P = [], V = [], F = [], K = [];
  for (let i = 0; i <= ns; i++) U.push([-1, i / ns]); for (let i = 1; i < nt; i++) U.push([0, i / nt]); for (let i = ns; i >= 0; i--) U.push([1, i / ns]);
  const len = o.s1(0) - o.s0(0), ni = max(2, round(len / cell)), edge = new PS.Rng(5), E = U.map(() => [edge.sym(0.5), edge.range(0.55, 1)]);
  for (let i = 0; i <= ni; i++) P.push(U.map(([side, u], j) => {
    const end = i === 0 || i === ni, rnd = end ? E[j] : [q.sym(1), q.next()], at = s => side < 0 ? v0(s) - out * (1 - u) : side > 0 ? v1(s) + out * (1 - u) : lerp(v0(s), v1(s), u);
    let v = at(clamp(lerp(o.s0(0), o.s1(0), i / ni), 0, g.len)), s = lerp(o.s0(v), o.s1(v), i / ni); if (!end) s += q.sym(cell * 0.3); v = at(s) + rnd[0] * cell * (side && u < 0.01 ? 0.35 : 0.22);
    const [x, z] = point(g, s, v); return [x, side && u < 0.01 ? 0 : max(0, (side ? up * u : up) + lerp(-0.045, 0.012, rnd[1]) * min(1, cell / 0.12) * (side && u < 1 ? 1.2 : 1)), z];
  }));
  const tri = (a, c, d, k) => { const i = V.length; V.push(a, c, d); K.push(k, k, k); F.push({ v: [i, i + 1, i + 2] }); };
  for (let i = 0; i < ni; i++) for (let j = 0; j < U.length - 1; j++) { const a = P[i][j], c = P[i][j + 1], d = P[i + 1][j + 1], e = P[i + 1][j], k = () => q.range(0.74, 1.1); if (q.chance(0.5)) { tri(a, c, d, k()); tri(a, d, e, k()); } else { tri(a, c, e, k()); tri(c, d, e, k()); } }
  for (const i of [0, ni]) { if (i ? o.hide1 : o.hide0) continue; const r = P[i]; for (let j = 0; j < r.length - 1; j++) { const a = r[j], c = r[j + 1], n = V.length, f = [n, n + 1, n + 2, n + 3]; V.push(a, c, [c[0], 0, c[2]], [a[0], 0, a[2]]); K.push(0.8, 0.8, 0.62, 0.62); F.push({ v: i ? f : f.reverse() }); } }
  b.push(V, F, { mat: 'gravel', smooth: 0, shade: K });
};
/* Flat-topped strip between two offsets of a line, in pieces about `part` long with narrow joints. */
const strip = (b, q, g, o) => {
  const c = max(1, round((o.s1(0) - o.s0(0)) / o.part)), j = 0.006, V = [], F = [], K = [];
  for (let k = 0; k < c; k++) {
    const m = max(o.bends || 1, stops(b, g, 0, g.len / c).length - 1), n0 = V.length, t = 1 + q.sym(0.05);
    for (let i = 0; i <= m; i++) for (const [side, y] of [[0, 0], [0, o.up], [1, o.up], [1, 0]]) {
      const at = s => side ? o.v1(s) : o.v0(s), u = (k + i / m) / c; let v = at(clamp(lerp(o.s0(0), o.s1(0), u), 0, g.len)); const s = lerp(o.s0(v), o.s1(v), u) + (i === 0 && k ? j : i === m && k < c - 1 ? -j : 0); v = at(s); const [x, z] = point(g, s, v); V.push([x, y, z]); K.push(t);
    }
    for (let i = 0; i < m; i++) for (let a = 0; a < 4; a++) { const n = n0 + i * 4, d = (a + 1) % 4; F.push({ v: [n + a, n + d, n + 4 + d, n + 4 + a] }); }
    F.push({ v: [n0 + 3, n0 + 2, n0 + 1, n0] }, { v: [0, 1, 2, 3].map(a => n0 + m * 4 + a) });
  }
  b.push(V, F, { mat: 'slab', smooth: 30, shade: K });
};

prop({
  id: 'railway', name: 'Railway', cat: 'Industrial', style: { wonk: 0.4, wear: 0.3, grad: 0.2, edge: 0.35, tint: 0.6 },
  params: [S('plan', 'Layout', { straight: 'Straight', arc: 'Curve', switch: 'Switch', cross: 'Crossing' }, 'straight'), R('l', 'Length', 2, 24, 0.1, 6, 'm'), when(R('arc', 'Arc angle', -180, 180, 5, 45, '°'), p => p.plan === 'arc'), when(R('angle', 'Crossing angle', 40, 90, 5, 60, '°'), p => p.plan === 'cross'), when(S('hand', 'Switch side', { right: 'Right', left: 'Left' }, 'right'), p => p.plan === 'switch'), when(S('set', 'Switch set to', { main: 'Main track', side: 'Side track' }, 'main'), p => p.plan === 'switch'),
    when(R('tracks', 'Tracks', 1, 3, 1, 1), plain), when(R('gap', 'Track spacing', 1.5, 6, 0.1, 3.6, 'm'), p => p.plan === 'switch' || plain(p) && p.tracks > 1), R('g', 'Track gauge', 0.6, 1.7, 0.005, 1.435, 'm'), R('rh', 'Rail height', 0.08, 0.22, 0.005, 0.16, 'm'),
    S('ties', 'Sleepers', { wood: 'Wood', concrete: 'Concrete', steel: 'Steel' }, 'wood'), R('step', 'Sleeper spacing', 0.4, 1, 0.02, 0.6, 'm'), S('bed', 'Bed', { gravel: 'Gravel', slab: 'Concrete slab', none: 'None' }, 'gravel'), when(R('bh', 'Bed height', 0.1, 0.8, 0.02, 0.28, 'm'), p => p.bed !== 'none'), when(R('stones', 'Loose stones', 0, 1, 0.05, 0.5), p => p.bed === 'gravel'),
    when(S('stop', 'Buffer stop', { none: 'None', one: 'One end', both: 'Both ends' }, 'none'), plain), when(S('road', 'Level crossing', { none: 'None', wood: 'Boards', concrete: 'Concrete panels' }, 'none'), p => p.plan === 'straight'), when(R('rl', 'Level crossing width', 1.5, 10, 0.1, 3, 'm'), road), when(T('ramps', 'Ramps', true), road),
    when(T('joints', 'Rail joints', true), plain), when(T('lever', 'Switch lever', true), p => p.plan === 'switch'), R('grass', 'Weeds', 0, 1, 0.05, 0), R('worn', 'Missing sleepers', 0, 1, 0.05, 0)],
  colors: { rail: ['Rail sides', '#6f5a4e', 0.75, 0.4], shine: ['Rail tops', '#c3c8ca', 0.25, 0.85], plate: ['Fastenings', '#554a45', 0.7, 0.45], wood: ['Wooden sleepers', '#6f5d4c', 0.95], woodDark: ['Grain', '#3c2c20', 1], concrete: ['Concrete sleepers', '#b9b5aa', 0.95], steel: ['Steel sleepers', '#6a5a52', 0.7, 0.5], gravel: ['Gravel', '#83817c', 1], stone: ['Loose stones', '#9a9892', 1], slab: ['Slab', '#aeaaa0', 0.95], panel: ['Crossing panels', '#a5a299', 0.95], ramp: ['Ramps', '#56585a', 1], frame: ['Buffer stop and lever', '#4a555b', 0.55, 0.5], white: ['White paint', '#ece8dd', 0.6], red: ['Red paint', '#c93a2b', 0.55], dark: ['Buffers and gaps', '#2c2f31', 0.6, 0.3], lamp: ['Lamp', '#ff4a38', 0.35, 0, 0.8], grass: ['Weeds', '#6d7f42', 0.95] },
  looks: { plan: { switch: { params: { l: 12 } }, cross: { params: { l: 8 } } } },
  make(b, p) {
    const d = b.detail, q = b.fork(1), { g, rh: H } = p, { head, foot: base } = size(H), k = g / 1.435, half = g * 0.875, tie = 0.24 * lerp(1, k, 0.5), thick = 0.16 * lerp(1, k, 0.5), shoulder = 0.28 * lerp(1, k, 0.5), W = half + shoulder;
    const slab = p.bed === 'slab', stony = p.bed === 'gravel', up = p.bed === 'none' ? 0 : p.bh, out = stony ? up * 1.4 : 0, tieTop = p.bed === 'none' ? thick : up + 0.035, yr = tieTop + 0.012, yt = yr + H, gap = max(p.gap, half * 2 + 0.2), way = 0.05 * lerp(1, k, 0.5);
    const form = p.plan === 'arc' && abs(p.arc) < 1 ? 'straight' : p.plan, count = plain(p) ? p.tracks : 1, offs = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * gap), wide = offs[count - 1] + W;
    const taken = [], beds = []; // sleepers as [x, z, heading, half length], and stretches of gravel for the stones and weeds

    /* ----- pieces of a track ----- */
    /* Sleeper from z0 to z1 across the space it is built in, with fastenings for the rails at the offsets `at`. */
    const sleeper = (z0, z1, at, tint) => {
      const len = z1 - z0, zm = (z0 + z1) / 2, y = tieTop - thick / 2;
      if (p.ties === 'wood') b.plank(len, tie, thick, { at: [0, y, zm], rot: [-90, -90, 0], bev: 0.012, wonk: 0.6 });
      else if (p.ties === 'steel') b.extrude([[-tie * 0.62, -thick / 2], [tie * 0.62, -thick / 2], [tie * 0.4, thick / 2], [-tie * 0.4, thick / 2]], len, { at: [0, y, zm], mat: 'steel', bev: 0.01, tint });
      else { const e = min(0.05, thick * 0.3), a = len / 2, c = min(a * 0.32, 0.4), P = [[-a, -thick / 2], [a, -thick / 2], [a, thick / 2 - e * 0.5], [a - 0.05, thick / 2]]; if (d) P.push([c + 0.14, thick / 2], [c, thick / 2 - e], [-c, thick / 2 - e], [-c - 0.14, thick / 2]); P.push([-a + 0.05, thick / 2], [-a, thick / 2 - e * 0.5]); b.extrude(at.length === 2 ? P : [P[0], P[1], P[2], P[3], P[P.length - 2], P[P.length - 1]], tie, { at: [0, y, zm], rot: [0, -90, 0], mat: 'concrete', bev: 0.018, tint }); }
      for (const z of at) {
        b.box(tie * 0.68, 0.014, base * 2 + 0.15 * k, { at: [0, tieTop + 0.005, z], mat: 'plate', bev: 0.003, tint: q.sym(0.6) }); if (!d) continue;
        for (const s of [1, -1]) {
          if (p.ties === 'wood') for (const x of d === 2 ? [-0.3, 0.3] : [s * 0.28]) b.box(0.032, 0.03, 0.045, { at: [x * tie, tieTop + 0.012 + H * 0.07 + 0.01, z + s * (base + 0.008)], mat: 'plate', bev: 0.005, tint: q.sym(1) }); // spikes that hold the foot of the rail
          else { b.box(0.05, 0.022, 0.07, { at: [0, tieTop + 0.012 + H * 0.07 + 0.008, z + s * (base + 0.012)], mat: 'plate', bev: 0.005, tint: 0.6 }); b.stud(0.017, [0, tieTop + H * 0.07 + 0.03, z + s * (base + 0.022)], 'y', { mat: 'plate' }); }
        }
      }
    };
    /* Places a sleeper on a line. Worn track loses some, but never the ones beside an end. */
    const lay = (line, s, off, z0, z1, at, keep) => {
      if (q.next() < p.worn * 0.45 && !keep) return; const turn = q.sym(1) * b.wonk * (1 + p.worn * 6) * (keep ? 0 : 1), slip = q.sym(0.02) * b.wonk; const [x, z] = point(line, s, off), a = line.at(s)[2], m = (z0 + z1) / 2;
      taken.push([x - sin(a) * m, z + cos(a) * m, a, (z1 - z0) / 2 + 0.02]); b.group([x, 0, z], [0, -a / RAD + turn, 0], () => sleeper(z0 + slip, z1 + slip, at, q.sym(1)));
    };
    const free = (x, z, r) => taken.every(t => { const u = x - t[0], v = z - t[1], c = cos(t[2]), s = sin(t[2]); return abs(u * c + v * s) > tie * 0.6 + r || abs(v * c - u * s) > t[3] + r; });
    const area = len => len * (wide * 2 + out * 2), cell = len => max([0.3, 0.17, 0.115][d], sqrt(area(len) / [700, 2600, 6500][d]));
    const bed = (line, o) => {
      o = Object.assign({ v0: () => -wide, v1: () => wide, s0: () => 0, s1: () => line.len }, o); if (p.bed === 'none') { beds.push([line, o]); return; }
      if (stony) { gravel(b, b.fork(20 + beds.length), line, Object.assign({ up, out, cell: cell(line.len) }, o)); } else strip(b, q, line, Object.assign({ up, part: 3 }, o)); beds.push([line, o]);
    };
    const spread = (len, step) => { const c = max(1, round(len / step)); return Array.from({ length: c }, (_, i) => len * (i + 0.5) / c); };

    /* ----- layouts ----- */
    const draw = () => {
      if (form === 'straight' || form === 'arc') {
        const most = (p.l / (wide + out + 0.4)) / RAD; if (form === 'arc' && abs(p.arc) > most) b.arcLimit = most;
        const line = form === 'arc' ? arc(p.l, sign(p.arc) * min(abs(p.arc), most) * RAD) : straight(p.l, 0); bed(line);
        for (const off of offs) {
          const S = spread(p.l, p.step), stretch = 1 - off * line.turn / p.l, C = stretch > 1.25 ? spread(p.l, p.step / stretch) : S; C.forEach((s, i) => lay(line, s, off, -half, half, [-g / 2, g / 2], !i || i === C.length - 1));
          for (const e of [1, -1]) rail(b, stops(b, line, 0, p.l).map(s => point(line, s, off + e * g / 2)), yr, H, { tint: q.sym(0.5) });
          if (p.joints && d) for (const s of spread(p.l, 6)) { const i = clamp(round(s / p.l * C.length), 1, max(1, C.length - 1)), at = C.length > 1 ? p.l * i / C.length : p.l / 2; b.group([0, 0, 0], null, () => { for (const e of [1, -1]) joint(line, at, off + e * g / 2); }); }
          for (const [n, s] of [[1, p.l], [2, 0]]) if (p.stop === 'both' || p.stop === 'one' && n === 1) { const [x, z] = point(line, s, off), a = line.at(s)[2]; b.group([x, 0, z], [0, -a / RAD + (n === 1 ? 180 : 0), 0], bumper); }
        }
        if (road(p)) crossingRoad();
      } else if (form === 'switch') b.group([0, 0, 0], null, () => turnout(), [1, 1, p.hand === 'left' ? -1 : 1]); else diamond();
    };

    /* Plates that join two rails, with the gap between them. */
    function joint(line, s, off) {
      const [x, z] = point(line, s, off), w = size(H).web; b.group([x, yr, z], [0, -line.at(s)[2] / RAD, 0], () => {
        b.box(0.007, H * 0.24, head * 2 + 0.003, { at: [0, H * 0.885, 0], mat: 'dark', bev: 0 });
        for (const e of [1, -1]) { b.box(min(0.56, p.step * 0.8), H * 0.42, 0.022, { at: [0, H * 0.45, e * (w + 0.012)], mat: 'plate', bev: 0.005, tint: 0.4 }); for (const u of [-0.36, -0.13, 0.13, 0.36]) b.stud(H * 0.085, [u * min(0.56, p.step * 0.8), H * 0.45, e * (w + 0.023)], e > 0 ? 'z' : '-z', { mat: 'plate', tint: 1 }); }
      });
    }

    /* Buffer stop. The end of the track is at x = 0, trains come from +x. */
    function bumper() {
      const y = yt + 0.62 * k, x = min(1.15 * k, p.l * 0.4), beam = g / 2 + 0.36 * k, O = o => Object.assign({ mat: 'frame', bev: 0.006, tint: q.sym(0.5) }, o);
      for (const s of [1, -1]) {
        const z = s * g / 2; b.box(0.11 * k, y - yr - H * 0.5, 0.12 * k, O({ at: [x, (y + yr + H * 0.5) / 2, z] })); bar(b, [x * 0.14, yt - 0.01, z], [x - 0.02, y - 0.02, z], 0.09 * k, 0.09 * k, O()); bar(b, [x + 0.42 * k, yt - 0.01, z], [x + 0.03, y - 0.22 * k, z], 0.07 * k, 0.07 * k, O());
        for (const u of [x * 0.14, x, x + 0.42 * k]) { b.box(0.2 * k, H * 0.34, head * 2 + 0.05, O({ at: [u, yt - H * 0.1, z], tint: -0.5 })); for (const e of [1, -1]) b.stud(0.013, [u, yt - H * 0.1, z + e * (head + 0.025)], e > 0 ? 'z' : '-z', { mat: 'plate' }); }
        const zb = s * 0.87 * k, xb = x + 0.13 * k; b.cyl(0.075 * k, 0.2 * k, b.seg(12, 7), { at: [xb + 0.1 * k, y, zb], rot: [0, 0, 90], mat: 'dark', bev: 0 }); b.cyl(0.2 * k, 0.035 * k, b.seg(18, 9), { at: [xb + 0.215 * k, y, zb], rot: [0, 0, 90], mat: 'dark', bev: 0.01 }); b.cyl(0.11 * k, 0.03 * k, b.seg(12, 7), { at: [xb + 0.012 * k, y, zb], rot: [0, 0, 90], mat: 'frame', bev: 0 });
      }
      b.box(0.13 * k, 0.36 * k, beam * 2, { at: [x + 0.06 * k, y, 0], mat: 'white', bev: 0.012 }); b.group([x + 0.126 * k, y, 0], [0, 90, 0], () => PS.stripes(b, beam * 2 - 0.03, 0.33 * k, 5, { mat: 'red' }));
      b.box(0.08 * k, 0.08 * k, g - 0.1 * k, O({ at: [x * 0.55, yt + 0.27 * k, 0] })); b.box(0.12 * k, 0.05 * k, 0.12 * k, O({ at: [x + 0.06 * k, y + 0.2 * k, 0] })); b.cyl(0.075 * k, 0.13 * k, b.seg(12, 7), { at: [x + 0.06 * k, y + 0.29 * k, 0], mat: 'lamp', bev: 0.015 }); b.cyl(0.088 * k, 0.025 * k, b.seg(12, 7), { at: [x + 0.06 * k, y + 0.365 * k, 0], mat: 'frame', bev: 0.004 });
    }

    /* Road over the tracks: panels level with the rails, and ramps down to the ground. */
    function crossingRoad() {
      const L = min(p.rl, p.l - 0.2), y0 = tieTop - 0.02, tall = yt - y0, timber = p.road === 'wood';
      const panel = (z0, z1) => {
        if (z1 - z0 < 0.03) return; const c = timber ? max(1, round((z1 - z0) / 0.22)) : 1, m = timber ? 1 : max(1, round(L / 1.5)), w = (z1 - z0) / c;
        for (let i = 0; i < c; i++) for (let j = 0; j < m; j++) { const z = z0 + w * (i + 0.5), x = L * ((j + 0.5) / m - 0.5); if (timber) b.plank(L, w - 0.008, tall, { at: [x, y0 + tall / 2 - 0.004, z], rot: [-90, 0, 0], bev: 0.01, wonk: 0.4 }); else b.box(L / m - 0.012, tall, w - 0.006, { at: [x, y0 + tall / 2 - 0.004, z], mat: 'panel', bev: 0.012, tint: q.sym(0.8) }); }
      };
      const edge = offs[count - 1] + half; let z = -edge; for (const o of offs) { panel(z, o - g / 2 - head - 0.012); panel(o - g / 2 + head + way + 0.01, o + g / 2 - head - way - 0.01); z = o + g / 2 + head + 0.012; } panel(z, edge);
      if (p.ramps) { const run = max(yt * 3.6, out + shoulder + 0.3); for (const s of [1, -1]) b.group([0, 0, s * (edge + 0.004)], [0, s > 0 ? -90 : 90, 0], () => b.extrude([[0, 0], [run, 0], [run, 0.012], [0, yt - 0.012]], L - 0.02, { mat: 'ramp', bev: 0.006, smooth: 20 })); }
    }

    /* A side track that leaves the main one and ends beside it. Its middle is D(x) away from the main track. */
    function turnout() {
      const L = max(p.l, gap * 2.6), A = L / 2, D = x => gap * smooth(-A, A, x), slope = x => { const t = clamp((x + A) / L, 0, 1); return atan(gap * 6 * t * (1 - t) / L); }, line = straight(L, 0);
      const side = off => x => { let t = x; for (let i = 0; i < 12; i++) t = x + off * sin(slope(t)); return D(t) + off * cos(slope(t)); }, main = off => () => off; // z of a rail at x
      const find = (f, v) => { let a = -A, c = A; for (let i = 0; i < 40; i++) { const m = (a + c) / 2; if (f(m) < v) a = m; else c = m; } return (a + c) / 2; }; // where a rising f reaches v
      const Z1 = main(-g / 2), Z2 = side(g / 2), Z3 = main(g / 2), Z4 = side(-g / 2), apart = way + head * 2, n = [10, 22, 36][d];
      const run = (f, x0, x1, o) => { const c = max(2, ceil(n * (x1 - x0) / L)); return rail(b, Array.from({ length: c + 1 }, (_, i) => { const x = lerp(x0, x1, i / c); return [x, f(x)]; }), yr, H, Object.assign({ tint: q.sym(0.4) }, o)); };
      bed(line, { v1: x => max(W, D(x - A) + W / cos(slope(x - A))), v0: () => -W, bends: n });

      // Blades start where the two tracks are half a rail apart. The one that is not in use stands off its neighbor.
      const toe = find(D, head * 0.9), cross = find(x => Z4(x), g / 2), near = find(x => Z4(x), g / 2 - apart), nose = find(x => Z4(x), g / 2 + head * 1.1), heel = lerp(toe, near, 0.55), wing = min(A, find(x => Z4(x), g / 2 + 0.22 * k) + 0.1);
      const open = x => 0.1 * k * (1 - smooth(toe, heel, x)), taper = c => ({ wide: i => lerp(0.3, 1, min(1, i / c * 2.2)) }), many = x1 => max(2, ceil(n * (x1 - toe) / L));
      run(Z1, -A, A); run(Z2, -A, A);
      b.group([0, -0.002, 0], null, () => {
        const f3 = x => max(Z3(x), Z4(x) + apart), f4 = x => min(Z4(x), Z3(x) - apart), shut = p.set === 'side';
        run(x => f3(x) - (shut ? open(x) : 0), toe, wing, taper(many(wing))); run(x => f4(x) + (shut ? 0 : open(x)), toe, wing, taper(many(wing)));
        run(Z3, nose, A); run(Z4, nose, A);
      });
      const check = min(L * 0.14, 1.4), mid = clamp(cross, -A + check, A - check), flare = x => 0.05 * k * smooth(0.55, 1, abs(x - mid) / check);
      run(x => Z1(x) + apart + flare(x), mid - check, mid + check); run(x => Z2(x) - apart - flare(x), mid - check, mid + check);
      b.box(max(0.3, (nose - near) * 1.3), 0.014, apart * 2 + 0.24, { at: [(near + nose) / 2, tieTop + 0.004, g / 2], mat: 'plate', bev: 0.002 });

      const X = spread(L, p.step), feet = (x, F) => { const l = []; for (const z of F.map(f => f(x))) if (l.every(v => abs(v - z) > base * 2 + 0.17 * k)) l.push(z); return l; }, lever = p.lever ? X.reduce((a, x, i) => abs(x - A - toe - 0.1) < abs(X[a] - A - toe - 0.1) ? i : a, 0) : -9;
      X.forEach((s, i) => {
        const x = s - A, w = D(x), keep = !i || i === X.length - 1 || i === lever || i === lever + 1, long = i === lever || i === lever + 1 ? 0.85 * k : 0;
        if (w < half * 2 + 0.12) lay(line, s, 0, -half - long, half + w, feet(x, x < toe ? [Z1, Z2] : x < near ? [Z1, Z2] : [Z1, Z2]).concat(x > heel && (x < near - 0.2 || x > nose + 0.2) ? [Z3(x), Z4(x)].filter((z, j) => abs(z - (j ? Z1(x) : Z2(x))) > base * 2 + 0.17 * k && abs(Z3(x) - Z4(x)) > base * 2 + 0.17 * k) : []), keep);
        else { lay(line, s, 0, -half, half, [-g / 2, g / 2], keep); const a = slope(x); lay({ at: () => [x, w, a] }, 0, 0, -half, half, [-g / 2, g / 2], keep); }
      });
      if (p.lever) {
        const x = X[lever] - A, x2 = X[min(lever + 1, X.length - 1)] - A, xm = (x + x2) / 2, z = -half - 0.5 * k, y = tieTop, O = o => Object.assign({ mat: 'frame', bev: 0.006 }, o), lean = p.set === 'main' ? 24 : -24;
        b.box(abs(x2 - x) + tie * 0.8, 0.03, 0.3 * k, O({ at: [xm, y + 0.013, z] })); b.box(0.2 * k, 0.2 * k, 0.22 * k, O({ at: [xm, y + 0.12 * k, z], top: [0.7, 0.8] })); b.cyl(0.05 * k, 0.28 * k, b.seg(10, 6), { at: [xm, y + 0.18 * k, z], rot: [90, 0, 0], mat: 'frame', bev: 0.004 });
        b.sweep([[xm, y + 0.045, z + 0.1 * k], [xm, y + 0.045, g / 2]], 0.016, b.seg(6, 4), { mat: 'plate' }); // the rod that moves the blades
        b.group([xm, y + 0.18 * k, z - 0.09 * k], [lean, 0, 0], () => { b.cyl(0.018 * k, 0.85 * k, b.seg(8, 5), { at: [0, 0.42 * k, 0], mat: 'white', bev: 0 }); b.cyl(0.024 * k, 0.2 * k, b.seg(8, 5), { at: [0, 0.9 * k, 0], mat: 'red', bev: 0.006 }); PS.ball(b, 0.075 * k, { at: [0, 0.12 * k, 0], mat: 'red', seg: 12 }); });
        const post = xm + 0.18 * k + 0.05; b.cyl(0.018 * k, 1.05 * k, b.seg(8, 5), { at: [post, y + 0.54 * k, z], mat: 'frame', bev: 0 }); b.group([post, y + 1.1 * k, z], [0, p.set === 'main' ? 0 : 90, 0], () => { b.cyl(0.15 * k, 0.014, b.seg(20, 10), { rot: [0, 0, 90], mat: 'red', bev: 0.002 }); for (const s of [1, -1]) b.group([s * 0.009, 0, 0], [0, s * 90, 0], () => PS.quad(b, 0.2 * k, 0.05 * k, { mat: 'white' })); });
      }
    }

    /* Two tracks that cross. The rails of the first run through, notched for the wheels on the second. */
    function diamond() {
      const a = p.angle * RAD, sa = sin(a), ca = abs(cos(a)) < 1e-9 ? 0 : cos(a), reach = W + out, L = max(p.l, 2 * ((W + reach * ca) / sa + 0.35)), A = straight(L, 0), B = straight(L, a), M = L / 2, tuck = stony ? 0.12 : 0;
      bed(A); for (const s of [1, -1]) { const from = v => M + (s * (W - tuck) - v * ca) / sa; bed(B, s > 0 ? { s0: from, hide0: true, s1: () => L } : { s0: () => 0, s1: from, hide1: true }); }
      spread(L, p.step).forEach((s, i, l) => lay(A, s, 0, -half, half, [-g / 2, g / 2], !i || i === l.length - 1 || abs(s - M) < g));
      // Sleepers of the second track stop short of those of the first one
      const clear = half + 0.06 + tie * 0.6 * ca; spread(L, p.step).forEach((s, i, l) => {
        const t = s - M, e = sign(t) || 1, need = clear + tie * 0.5 * sa - abs(t) * sa, from = ca > 0.01 ? need / ca : need > 0 ? half : -half, v0 = max(-half, from), at = [-g / 2, g / 2].filter(v => v > v0 + 0.16 * k);
        if (at.length) lay(B, s, 0, e > 0 ? v0 : -half, e > 0 ? half : -v0, e > 0 ? at : at.map(v => -v), !i || i === l.length - 1);
      });
      /* Rail along a line with stretches [from, to] left out, cut along the slant n. */
      const cut = (line, off, gaps, n) => { let s = 0; const G = gaps.map(v => [min(...v), max(...v)]).sort((u, v) => u[0] - v[0]); G.concat([[line.len, 0]]).forEach((v, i) => { if (v[0] - s > 0.02) rail(b, [point(line, s, off), point(line, v[0], off)], yr, H, { n0: i ? n : null, n1: i < G.length ? n : null }); s = v[1]; }); };
      for (const o of [-g / 2, g / 2]) {
        const e = sign(o); cut(A, o, [-g / 2, g / 2].map(c => [head, head + way].map(u => M + (o * ca - (c - sign(c) * u)) / sa)), [ca / sa, 1]);
        cut(B, o, [-g / 2, g / 2].map(c => [-head, head + way].map(u => M + (c - sign(c) * u - o * ca) / sa)), [-sa - ca * ca / sa, 0]);
        for (const c of [-g / 2, g / 2]) { const t = (c - o * ca) / sa; b.box(0.5 * k, 0.02, 0.5 * k, { at: [t * ca - o * sa, tieTop + 0.001, c], rot: [0, -p.angle / 2, 0], mat: 'plate', bev: 0.002, tint: e * 0.3 }); }
      }
    }

    draw();

    /* ----- loose stones and weeds ----- */
    const r = b.fork(2), height = (v, a, c) => up * (v < a ? 1 - (a - v) / max(out, 1e-6) : v > c ? 1 - (v - c) / max(out, 1e-6) : 1), rl = road(p) ? min(p.rl, p.l - 0.2) / 2 + 0.05 : 0;
    const spot = ([line, o], pad, lo, hi) => { let s = r.range(0, line.len); const a = o.v0(s) - lo, c = o.v1(s) + hi, v = r.range(a, c), s0 = o.s0(v) + pad, s1 = o.s1(v) - pad; if (s < s0 || s > s1) return null; const [x, z] = point(line, s, v); return abs(x) < rl ? null : [x, stony ? max(0, height(v, o.v0(s), o.v1(s))) : up, z]; };
    if (stony && p.stones) {
      const V = [], F = [], K = [], G = PS.xform; for (const e of beds) for (let i = 0, n = min(area(e[0].len) * [6, 32, 70][d], [200, 1300, 3200][d]) * p.stones / (beds.length > 1 ? 1.6 : 1); i < n; i++) {
        const t = r.range(0.03, 0.062) * (d ? 1 : 1.5), c = spot(e, 0.1, out + 0.12, out + 0.12); if (!c || !free(c[0], c[2], t * 0.7)) continue;
        const m = G([c[0], c[1] + t * 0.12, c[2]], [r.range(0, 360), r.range(0, 360), r.range(0, 360)]), n0 = V.length, tone = r.range(0.7, 1.18), D = [t, t * r.range(0.6, 0.95), t * r.range(0.6, 1)];
        for (let j = 0; j < 8; j++) V.push(PS.apply(m, [0, 1, 2].map(a => (j >> a & 1 ? 1 : -1) * D[a] * r.range(0.45, 1)))), K.push(tone); for (const f of [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]]) F.push({ v: f.map(j => n0 + j) });
      }
      if (F.length) b.push(V, F, { mat: 'stone', smooth: 0, shade: K });
    }
    if (p.grass) {
      const s = new N.Soup(); for (const e of beds) for (let i = 0, n = min(area(e[0].len) * 5, [50, 130, 220][d]) * p.grass; i < n; i++) {
        const c = spot(e, 0.22, out + 0.1, out + 0.1); if (!c || !free(c[0], c[2], 0.02)) continue; const tall = r.range(0.08, 0.24), tone = r.range(0.75, 1.2);
        for (let j = 0, m = [4, 7, 10][d]; j < m; j++) { const a = r.range(0, 2 * PI), h = tall * r.range(0.6, 1.1), lean = h * r.range(0.2, 0.75), x = c[0] + sin(a) * 0.02, z = c[2] + cos(a) * 0.02, w = r.range(0.008, 0.014) * (d ? 1 : 1.6), y = max(0, c[1] - 0.03); N.blade(s, [[x, y, z], [x + sin(a) * lean * 0.35, y + h * 0.6, z + cos(a) * lean * 0.35], [x + sin(a) * lean, y + h, z + cos(a) * lean]], [sin(a), 0.4, cos(a)], u => w * (1 - u * u), tone); }
      }
      s.push(b, 'grass');
    }
    b.foot = [0, 0]; N.ground(b); PS.drop(b);
  }
});
})();
