/* Containers and packaging: crate, barrel (metal, wood, plastic), container, cardboard box, case, pallet, cable spool */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, chamfer } = PS;
const { min, max, sin, cos, PI, round, abs, sqrt, pow } = Math;

const WOOD = { wood: ['Planks', '#c98a4b', 0.85], frame: ['Frame', '#a4652f', 0.85], woodDark: ['Gaps and grain', '#5b3418', 0.95], metal: ['Metal', '#6f7681', 0.45, 0.8] };

/* Steel caps on the eight corners of a crate. f is the width of its frame. */
const crateCorners = (b, p, f) => {
  const { w, h, d } = p;
  const c = f * 1.12, t = f * 0.09 + 0.004;
  for (const x of [-1, 1]) for (const y of [0, 1]) for (const z of [-1, 1]) {
    b.box(c, c, c, { at: [x * (w / 2 - c / 2 + t), y ? h - c / 2 + t : c / 2 - 0.001, z * (d / 2 - c / 2 + t)], mat: 'metal', bev: c * 0.13 });
    b.stud(f * 0.12, [x * (w / 2 - c / 2 + t), y ? h - c / 2 + t : c / 2, z * (d / 2 + t)], z > 0 ? 'z' : '-z');
    b.stud(f * 0.12, [x * (w / 2 + t), y ? h - c / 2 + t : c / 2, z * (d / 2 - c / 2 + t)], x > 0 ? 'x' : '-x');
  }
};
/* Steel crate: a frame of beams with pressed sheets set into it. */
const metalCrate = (b, p) => {
  const { w, h, d } = p, f = min(p.frame, min(w, h, d) * 0.24), ft = f * 0.42, back = 0.012, hollow = p.top !== 'closed', q = b.fork(), flip = q.chance(0.5);
  const scratch = (W, H, z) => { if (!b.detail) return; const l = min(W, H) * q.range(0.12, 0.3) + 0.02, t = min(0.004, l * 0.04); b.crack([[-l / 2, 0], [0, -t], [l / 2, 0], [l * 0.1, t]], { mat: 'scratch', at: [q.sym(max(W - l, 0) / 2), q.sym(H * 0.36), z + 0.0012], rot: [0, 0, W > H * 3 ? q.sym(6) : q.range(-40, 40)] }); };
  const panel = (W, H, o) => { // the outer frame plane is z = 0, as on the wooden crate
    const iw = W - (o.inset || 0), in2 = iw - f * 2, y2 = H - f * 2, z0 = -ft * 0.8, zr = -ft * 0.42; // sheet, and the top of its pressed relief
    b.box(iw - ft * 1.2, H - ft * 0.4, back + ft * 0.2, { at: [0, 0, (z0 - ft - back) / 2], mat: 'panel', bev: 0, tint: q.sym(0.4), back: hollow || 'flat' });
    const raised = (rw, rh, x, y) => b.box(rw, rh, zr - z0 + 0.004, { at: [x, y, (z0 + zr) / 2 - 0.002], mat: 'panel', bev: (zr - z0) * 0.7, back: false });
    if (p.sheet === 'ribs') { const n = max(2, round(p.ribs * in2 / (w - f * 2))), g = in2 / n; for (let i = 0; i < n; i++) raised(g * 0.56, y2 * 0.88, g * (i - (n - 1) / 2), 0); }
    if (p.sheet === 'plate') raised(in2 * 0.8, y2 * 0.8, 0, 0);
    const beam = (l, x, y, rot, z, wide, thick) => b.group([x, y, z], [0, 0, rot], () => { b.box(l, f * (wide || 1), ft * (thick || 1), { mat: 'beam', tint: q.sym(0.35), bev: f * 0.07, back: 'flat' }); if (q.next() < b.wear * 1.6) scratch(l * 0.8, f * 0.7, ft * (thick || 1) / 2); });
    for (const e of [1, -1]) { beam(H, e * (iw / 2 - f / 2), 0, 90, -ft / 2); beam(in2, 0, e * (H / 2 - f / 2), 0, -ft / 2); }
    if (o.side) {
      const t = Math.atan2(y2 - f * 0.9, in2 - f * 0.9) * 180 / PI, l = Math.hypot(in2, y2) - f * 1.05, D = s => beam(l, 0, 0, t * s, -ft * 0.62 - (s < 0 ? 0.004 : 0), 0.8, 0.8);
      if (p.brace === 'diag') D(o.flip ? -1 : 1); if (p.brace === 'cross') { D(1); D(-1); } if (p.brace === 'mid') beam(in2, 0, 0, 0, -ft / 2 - 0.003);
      const m = min(W, H) * 0.42, top = -ft * 0.08, sign = (sw, sh) => b.box(sw, sh, top - z0, { at: [0, 0, (top + z0) / 2], mat: 'beam', tint: -0.5, bev: f * 0.05, back: false }); // stands in front of the bracing
      if (o.mark && p.mark !== 'none') { sign(m * 1.22, m * 1.22); PS.mark(b, p.mark, m, { mat: 'paint', at: [0, 0, top + 0.0015] }); }
      if (o.grip && p.grips) { const g = min(in2 * 0.5, y2 * 0.7, 0.34), k = g * 0.055, out = top + k * 2.6; sign(g * 1.25, g * 0.62); b.sweep([[-g * 0.42, g * 0.1, top - k], [-g * 0.42, g * 0.06, out], [-g * 0.36, -g * 0.12, out], [g * 0.36, -g * 0.12, out], [g * 0.42, g * 0.06, out], [g * 0.42, g * 0.1, top - k]], k, b.seg(8, 5), { mat: 'metal' }); }
    }
    if (p.nails) { // rivets along the frame, clear of the corner caps
      const row = (l, put) => { const a = l / 2 - f * (p.corners ? 1.5 : 0.5), n = max(1, round(a * 2 / max(f * 1.9, 0.16))); for (let i = 0; i <= n; i++) put(a * (i / n * 2 - 1)); }, r = f * 0.1;
      for (const e of [1, -1]) { row(H, y => b.stud(r, [e * (iw / 2 - f / 2), y, 0], 'z')); row(iw - f * 2, x => abs(x) < in2 / 2 - r && b.stud(r, [x, e * (H / 2 - f / 2), 0], 'z')); }
    }
    for (let i = 0; i < 3; i++) if (q.next() < b.wear * 1.6 && p.sheet !== 'ribs') scratch(in2 * 0.7, y2 * 0.7, p.sheet === 'plate' ? zr : z0);
  };
  [[0, d / 2], [w / 2, 0], [0, -d / 2], [-w / 2, 0]].forEach(([x, z], i) => b.group([x, h / 2, z], [0, i * 90, 0], () => panel(i % 2 ? d : w, h, { side: true, inset: i % 2 ? ft * 2 : 0, flip: i % 2 ? !flip : flip, mark: i % 2 === 0, grip: i % 2 === 1 })));
  const lid = () => panel(w - ft * 2 - 0.006, d - ft * 2 - 0.006, {});
  if (!hollow) b.group([0, h - 0.004, 0], [-90, 0, 0], lid);
  b.box(w - ft * 2, 0.02, d - ft * 2, { at: [0, ft * 0.5 + 0.01, 0], mat: 'panel', bev: 0 });
  if (p.top === 'ajar') b.group([w * 0.16, h + ft + back + 0.003, d * 0.05], [-90, 14 + q.sym(6), 0], lid);
  if (p.corners) crateCorners(b, p, f);
};

prop({
  id: 'crate', name: 'Crate', cat: 'Industrial',
  params: [
    S('type', 'Type', { wood: 'Wood', metal: 'Metal' }, 'wood'),
    R('w', 'Width', 0.4, 2.4, 0.05, 1, 'm'), R('h', 'Height', 0.4, 2.4, 0.05, 1, 'm'), R('d', 'Depth', 0.4, 2.4, 0.05, 1, 'm'),
    Object.assign(R('planks', 'Planks per side', 2, 9, 1, 4), { when: p => p.type === 'wood' }), Object.assign(S('sheet', 'Panels', { ribs: 'Ribbed', plate: 'Raised plate', flat: 'Flat' }, 'ribs'), { when: p => p.type === 'metal' }), Object.assign(R('ribs', 'Ribs per side', 2, 10, 1, 5), { when: p => p.type === 'metal' && p.sheet === 'ribs' }), R('frame', 'Frame width', 0.05, 0.2, 0.01, 0.12, 'm'),
    S('brace', 'Bracing', { none: 'None', diag: 'Diagonal', cross: 'Cross', mid: 'Middle bar' }, 'diag'),
    S('top', 'Top', { closed: 'Closed', open: 'Open', ajar: 'Lid moved aside' }, 'closed'),
    S('mark', 'Painted mark', { none: 'None', arrow: 'This way up', star: 'Star', cross: 'Cross', flame: 'Flame', bolt: 'Bolt' }, 'none'),
    T('corners', 'Metal corners', true), T('nails', 'Nails or rivets', true), Object.assign(T('grips', 'Handles', true), { when: p => p.type === 'metal' })
  ],
  colors: Object.assign({}, WOOD, { paint: ['Paint', '#f3ead7', 0.8], panel: ['Steel panels', '#a3b1b3', 0.5, 0.25], beam: ['Steel frame', '#6d7a82', 0.45, 0.35], scratch: ['Scratches', '#d3dadb', 0.4, 0.4] }),
  make(b, p) {
    if (p.type === 'metal') { metalCrate(b, p); return; }
    const { w, h, d } = p, f = min(p.frame, min(w, h, d) * 0.24), ft = f * 0.42, pt = 0.035, B = Math.floor(b.rng.next() * 2);
    const hollow = p.top !== 'closed';
    if (!hollow) b.box(w - ft * 2 - pt, h - ft * 2 - pt, d - ft * 2 - pt, { at: [0, h / 2, 0], mat: 'woodDark', bev: 0 });
    const panel = (W, H, n, o) => { // outer frame plane is z = 0
      const iw = W - (o.inset || 0), ph = (H - 0.004) / n; // planks sit behind the frame
      for (let i = 0; i < n; i++) b.plank(iw - ft * 1.2, ph * 0.955, pt, { at: [0, -H / 2 + ph * (i + 0.5), -ft - pt / 2], both: hollow, back: hollow || 'flat' });
      const F = (l, x, y, rot, k) => b.plank(l, f, ft, { mat: 'frame', grainMat: 'woodDark', at: [x, y, -ft / 2 + (k || 0)], rot: [0, 0, rot], wonk: 0.4, back: 'flat' });
      const fh = H, in2 = iw - f * 2;
      if (o.posts !== false) { F(fh, -iw / 2 + f / 2, 0, 90); F(fh, iw / 2 - f / 2, 0, 90); }
      F(in2, 0, H / 2 - f / 2, 0); F(in2, 0, -H / 2 + f / 2, 0);
      if (o.brace) {
        const x = in2, y = H - f * 2, t = Math.atan2(y - f * 0.9, x - f * 0.9) * 180 / PI, l = Math.hypot(x, y) - f * 1.05;
        const D = s => b.plank(l, f * 0.92, ft * 0.8, { mat: 'frame', grainMat: 'woodDark', at: [0, 0, -ft * 0.62 - (s < 0 ? 0.004 : 0)], rot: [0, 0, t * s], wonk: 0.3, chips: false, back: 'flat' });
        if (p.brace === 'diag') D(o.flip ? -1 : 1);
        if (p.brace === 'cross') { D(1); D(-1); }
        if (p.brace === 'mid') F(in2, 0, 0, 0, -0.003);
      }
      if (p.nails) for (const x of [-1, 1]) for (const y of [-1, 1]) if (o.posts !== false)
        for (const k of [0, 1]) if (!p.corners || k) b.stud(f * 0.11, [x * (iw / 2 - f / 2), y * (H / 2 - f / 2 - k * f * 1.05), 0], 'z');
      if (p.mark !== 'none' && o.mark) PS.mark(b, p.mark, min(W, H) * 0.42, { mat: 'paint', at: [0, 0, (p.brace === 'none' ? -ft : -ft * 0.22) + 0.006] });
    };
    const side = (i, W, o) => b.group([[0, h / 2, d / 2], [w / 2, h / 2, 0], [0, h / 2, -d / 2], [-w / 2, h / 2, 0]][i], [0, i * 90, 0], () => panel(W, h, p.planks, o));
    side(0, w, { brace: 1, mark: 1, flip: B }); side(2, w, { brace: 1, mark: 1, flip: B });
    side(1, d, { inset: ft * 2, brace: 1, flip: !B }); side(3, d, { inset: ft * 2, brace: 1, flip: !B });
    const lid = () => panel(w - ft * 2 - 0.006, d - ft * 2 - 0.006, max(2, round(p.planks * d / h)), {});
    if (!hollow) b.group([0, h - 0.004, 0], [-90, 0, 0], lid);
    b.group([0, ft + pt + 0.01, 0], [-90, 0, 0], () => { const n = max(2, round(p.planks * d / h)), ph = (d - ft * 2) / n; if (hollow) for (let i = 0; i < n; i++) b.plank(w - ft * 2, ph * 0.96, pt, { at: [0, -(d - ft * 2) / 2 + ph * (i + 0.5), -pt / 2], both: true }); });
    if (p.top === 'ajar') b.group([w * 0.16, h + ft + pt + 0.004, d * 0.05], [-90, 14 + b.rng.sym(6), 0], lid);
    if (p.corners) crateCorners(b, p, f);
  }
});

/* Coopered barrel: bellied staves, plank heads and hoops. */
const woodBarrel = (b, p) => {
  const { h, r } = p, rad = y => { const t = y / h * 2 - 1; return r * (1 + p.belly * (1 - t * t)); };
  const n = p.staves, K = [3, 5, 8][b.detail], th = r * 0.12, deep = h * 0.045, open = p.top !== 'closed';
  const lying = p.lying, body = () => {
    const floor = open ? h * 0.1 : h - deep;
    for (let i = 0; i < n; i++) {
      const q = b.fork(), a0 = PI * 2 * i / n, a1 = PI * 2 * (i + 1) / n, g = 0.012 / r * b.soft + 0.004, dr = q.sym(0.012) * b.wonk * r * 1.6, ext = q.sym(0.008) * b.wonk;
      const V = [], F = [], ring = (y, off, cut) => [a0 + 0.002, a0 + g * 2, a1 - g * 2, a1 - 0.002].map((a, j) => { const R = rad(y) + dr - off - (j % 3 ? 0 : (cut == null ? 0.011 * b.soft : cut)); V.push([sin(a) * R, y, cos(a) * R]); return V.length - 1; });
      const L = []; for (let k = 0; k <= K; k++) L.push(ring(k === K ? h + ext : k === 0 ? 0 : h * k / K, 0));
      for (let k = 0; k < K; k++) for (let j = 0; j < 3; j++) F.push({ v: [L[k][j], L[k][j + 1], L[k + 1][j + 1], L[k + 1][j]], e: j !== 1 && b.soft ? 1 : 0 });
      const inn = y => [a0, a1].map(a => { const R = rad(y) - th; V.push([sin(a) * R, y, cos(a) * R]); return V.length - 1; });
      const T0 = L[K], it = inn(h + ext), ys = open ? [h * 0.55, floor] : [floor];
      F.push({ v: [T0[0], T0[1], T0[2], T0[3], it[1], it[0]], e: 1 });
      let up = it; for (const y of ys) { const lo = inn(y); F.push({ v: [up[0], up[1], lo[1], lo[0]] }); up = lo; }
      const ib = inn(0), id = inn(deep); F.push({ v: [ib[0], ib[1], L[0][3], L[0][2], L[0][1], L[0][0]], e: 1 }); F.push({ v: [id[0], id[1], ib[1], ib[0]] });
      b.push(V, F, { mat: 'wood', tint: q.sym(1), smooth: 50 });
      if (b.detail && q.chance(0.5 + b.detail * 0.2)) { // grain
        const am = (a0 + a1) / 2 + q.sym(0.2) * (a1 - a0), y0 = h * q.range(0.15, 0.6), l = h * q.range(0.12, 0.25), w = 0.006;
        const P = (y, o) => { const R = rad(y) + dr + 0.002; return [sin(am) * R + cos(am) * o, y, cos(am) * R - sin(am) * o]; };
        b.canCrack = true; if (b.cracks) b.push([P(y0, 0), P(y0 + l * 0.45, w), P(y0 + l, 0), P(y0 + l * 0.6, -w)], [{ v: [0, 1, 2, 3] }], { mat: 'woodDark', over: true });
      }
    }
    const lids = (y, rot, m) => { // disc made of planks
      const c = max(3, round(n / 3)), R0 = rad(y) - th * 0.9;
      for (let i = 0; i < c; i++) {
        const y0 = -R0 + 2 * R0 * i / c, y1 = -R0 + 2 * R0 * (i + 1) / c, q = b.fork();
        const o = PS.discStrip(R0, y0 + 0.003, y1 - 0.003, b.detail ? 3 : 2); if (o.length < 3) continue;
        b.extrude(o, 0.03, { at: [0, y + q.sym(0.004) * b.wonk, 0], rot, mat: m, tint: q.sym(1), bev: 0.006, back: false });
      }
    };
    if (p.top === 'closed') lids(h - deep - 0.012, [-90, 0, 0], 'lid');
    else if (p.top === 'open') lids(floor + 0.004, [-90, 0, 0], 'woodDark');
    else b.lathe([[rad(h * 0.9) - th * 0.8, h * 0.88], [rad(h * 0.9) - th * 0.8, h * 0.9]], b.seg(20), { mat: 'fill', caps: 'top' });
    lids(deep + 0.012, [90, 0, 0], 'woodDark');
    if (!open) b.cyl(r * 0.8, h * 0.8, 8, { at: [0, h / 2, 0], mat: 'woodDark', bev: 0 });
    for (let i = 0; i < p.hoops; i++) {
      const t = p.hoops === 1 ? 0.5 : i / (p.hoops - 1), k = t < 0.5 ? pow(t * 2, 0.8) / 2 : 1 - pow(2 - t * 2, 0.8) / 2, hw = h * 0.055 * (i === 0 || i === p.hoops - 1 ? 1.15 : 1);
      const y = lerp(hw * 0.75, h - hw * 0.75, k), y0 = y - hw / 2, y1 = y + hw / 2, e = 0.012 + r * 0.02;
      b.lathe(chamfer([[rad(y0) - 0.012, y0, 0], [rad(y0) + e, y0], [rad(y1) + e, y1], [rad(y1) - 0.012, y1, 0]], b.bev(0.006)), max(n, b.seg(18)), { mat: 'metal', caps: false, smooth: 50 });
      const a = i * 1.7 + 0.4; for (const s of [-1, 1]) { const q = a + s * 0.022 / r; b.stud(hw * 0.2, [sin(q) * (rad(y) + e), y, cos(q) * (rad(y) + e)], [90, q * 180 / PI, 0]); }
    }
    if (p.tap) {
      const y = lying ? h - 0.02 : h * 0.18, R = lying ? 0 : rad(y);
      const T = () => {
        b.cyl(0.026, 0.13, 8, { at: [0, 0, 0.05], rot: [90, 0, 0], mat: 'lid', bev: 0.005 });
        b.cyl(0.02, 0.07, 8, { at: [0, -0.03, 0.09], mat: 'lid', bev: 0.004 });
        b.cyl(0.011, 0.07, 6, { at: [0, 0.05, 0.09], mat: 'metal', bev: 0 }); b.box(0.09, 0.022, 0.022, { at: [0, 0.088, 0.09], mat: 'metal' });
      };
      if (lying) b.group([0, h - deep, r * 0.62], [-90, 0, 0], T); else b.group([0, y, R], [0, 0, 0], T);
    }
  };
  if (!lying) return body();
  const R = rad(h / 2) + 0.012 + r * 0.02;
  b.group([0, R, -h / 2], [90, 0, 0], body);
};
/* Pieces the metal and plastic barrels share. */
const BANDS = { one: [0.36, 0.64], ends: [0.24, 0.76] };
const inBand = p => { const l = BANDS[p.band]; return y => !!l && (y > p.h * l[0] && y < p.h * l[1]) === (p.band === 'one'); };
/* Side of a barrel from y0 to y1, as a lathe profile. bump is the outline of one rib as [height in rh, outward, edge];
 * the profile is also cut at the borders of the painted band and at the extra heights, given as parts of h. */
const barrelWall = (p, y0, y1, ribs, rh, bump, extra) => {
  const { h, r } = p, P = [[r, y0, 0]], end = bump[bump.length - 1][0] * rh; let last = y0;
  const cuts = ribs.map(y => [y, 1]).concat((BANDS[p.band] || []).concat(extra).map(k => [h * k, 0])).sort((a, c) => a[0] - c[0]);
  for (const [y, isRib] of cuts) {
    if (isRib) { for (const [k, out, e] of bump) P.push([r + out, y + k * rh, e]); last = y + end; }
    else if (!ribs.some(c => abs(c - y) < end * 1.3) && y - last > 0.01 && y1 - y > 0.005) { P.push([r, y, 0]); last = y; }
  }
  P.push([r, y1, 0]); return P;
};
/* Warning sign on the front, or on the upper side of a lying barrel: a thin plate wrapped on the wall. P and seg are the profile and
 * the segments of that wall. The plate and its symbol are made flat, cut where the wall has edges, and then laid on its facets. */
const signSize = p => min(p.r * 0.62, p.h * 0.3) * 0.62, signTurn = p => p.lying ? 130 * PI / 180 : 0;
const hazard = (b, p, P, seg) => {
  if (p.sign === 'none') return;
  const { h, r } = p, s = signSize(p), t0 = signTurn(p), step = PI * 2 / seg, thick = max(0.004, r * 0.02), from = b.parts.length, m = b.m;
  b.m = PS.xform(); // flat: x runs along the wall, y is the height, z stands off the wall
  b.extrude([[s, 0], [0, s], [-s, 0], [0, -s]], thick + 0.002, { at: [0, h / 2, thick / 2 - 0.001], mat: 'sign', bev: thick * 0.5, back: false, smooth: 50 });
  PS.mark(b, p.sign, s, { at: [0, h / 2, thick + 0.0015], mat: 'ink', smooth: 50 });
  b.m = m;
  const radius = y => { let i = 0; while (i < P.length - 2 && P[i + 1][1] < y) i++; return lerp(P[i][0], P[i + 1][0], (y - P[i][1]) / (P[i + 1][1] - P[i][1])); };
  for (const x of b.parts.slice(from)) {
    for (let j = Math.ceil((t0 - s / r) / step); j * step < t0 + s / r; j++) PS.slice(x, 0, (j * step - t0) * r);
    for (const q of P) if (abs(q[1] - h / 2) < s) PS.slice(x, 1, q[1]);
    x.convex = false;
    x.V = x.V.map(([u, y, z]) => { const t = (t0 + u / r) / step, j = Math.floor(t), a = j * step, c = a + step, R = radius(y) + z; return PS.apply(m, [lerp(sin(a), sin(c), t - j) * R, y, lerp(cos(a), cos(c), t - j) * R]); });
  }
};
/* Tells which points of the wall the sign is fixed to. The wall keeps its shape there, so dents stop at the sign. */
const signHold = (p, P, seg) => {
  if (p.sign === 'none') return () => false;
  const s = signSize(p), wide = s / p.r + PI * 2 / seg, Y = P.map(q => q[1]), lo = max(...Y.filter(y => y <= p.h / 2 - s)) - 1e-6, hi = min(...Y.filter(y => y >= p.h / 2 + s)) + 1e-6;
  return (t, y) => { const d = abs(t - signTurn(p)); return min(d, PI * 2 - d) < wide && y > lo && y < hi; };
};
/* Steel drum: pressed ribs, rolled rims, dents. */
const metalBarrel = (b, p) => {
  const { h, r } = p, seg = b.seg(20, 10), q = b.fork(), D = [];
  for (let i = 0; i < 4; i++) D.push([q.range(0.7, 5.6), q.range(0.15, 0.85) * h, q.range(0.5, 1) * p.dents]);
  const body = () => {
    const rib = r * 0.05, rh = h * 0.022, ribs = Array.from({ length: p.ribs }, (_, i) => h * (i + 1) / (p.ribs + 1));
    const P = barrelWall(p, 0.02, h - 0.02, ribs, rh, [[-2, 0, 0], [-1, rib, 1], [1, rib, 0], [2, 0, 0]], p.dents && b.detail ? [0.15, 0.5, 0.85] : []), band = inBand(p), held = signHold(p, P, seg);
    const rFn = (t, y, R) => { if (held(t, y)) return R; let k = 0; for (const [a, dy, s] of D) { const da = min(abs(t - a), abs(t - a + PI * 2), abs(t - a - PI * 2)) * r, e = (da * da + (y - dy) * (y - dy)) / (r * r * 0.22); k += s * Math.exp(-e); } return R - k * r * 0.16; };
    const mid = i => (P[i][1] + P[i + 1][1]) / 2;
    const open = p.top !== 'closed';
    b.lathe(P, seg, { mat: 'body', rFn, caps: false, slot: i => band(mid(i)) ? 'band' : 'body', smooth: 50 });
    const e = r * 0.055, rim = y => b.lathe(chamfer([[r - e * 1.2, y - e * 0.7, 0], [r + e * 0.7, y - e * 0.7], [r + e * 0.7, y + e * 0.7], [r - e * 1.2, y + e * 0.7]].concat(y > h / 2 ? [[r - e * 1.2, y - e * 1.2, 0]] : []), b.bev(e * 0.45)), seg, { mat: 'rim', caps: false, smooth: 50 });
    rim(e * 0.7); rim(h - e * 0.7);
    b.lathe([[r - e * 1.1, 0.012]], seg, { mat: 'rim', caps: false });
    b.push(PS.circle(r - e, seg).map(c => [c[0], 0.008, c[1]]), [{ v: Array.from({ length: seg }, (_, i) => i) }], { mat: 'rim' });
    const lidY = h - e * 1.6;
    if (!open) {
      b.lathe([[r - e * 0.9, lidY], [r * 0.82, lidY], [r * 0.79, lidY + e * 0.3], [0, lidY + e * 0.3]], seg, { mat: 'body', caps: false, smooth: 30 });
      const cap = (x, z, k) => { b.cyl(r * 0.14 * k, e * 1.1, b.seg(10, 6), { at: [x, lidY + e * 0.7, z], mat: 'cap', bev: e * 0.25 }); b.box(r * 0.2 * k, e * 0.5, r * 0.055 * k, { at: [x, lidY + e * 1.4, z], rot: [0, 30, 0], mat: 'cap', bev: 0.003 }); };
      cap(r * 0.5, r * 0.15, 1); cap(-r * 0.48, -r * 0.2, 0.62);
    } else {
      const lq = p.top === 'filled', y = lq ? h * 0.92 : 0.03;
      const L = r * (p.dents && !lq ? 0.93 : 0.955), up = lq ? [1, 0] : [1, 0.85, 0.65, 0.5, 0.35, 0.15, 0]; // the lining follows the dents
      b.lathe(up.map(k => [k === 1 ? r * 0.955 : L, lerp(y, h - e * 0.4, k)]), seg, { mat: 'rim', caps: false, smooth: 40, rFn: lq ? null : rFn });
      b.push(PS.circle(r * 0.955, seg).map(c => [c[0], y, -c[1]]), [{ v: Array.from({ length: seg }, (_, i) => i) }], { mat: lq ? 'liquid' : 'rim' });
    }
    hazard(b, p, P, seg);
  };
  if (p.lying) b.group([0, r * 1.05, -h / 2], [90, 0, 0], body); else body();
};
/* Molded barrel: rounded foot and shoulder, soft ribs, and one of three lids. */
const plasticBarrel = (b, p) => {
  const { h, r } = p, seg = b.seg(24, 12), u = min(r, h * 0.45), closed = p.top === 'closed', lid = closed ? p.lid : 'open';
  const body = () => {
    const y0 = u * 0.13, y1 = h - u * { caps: 0.26, clamp: 0.2, screw: 0.5, open: 0.12 }[lid], rib = r * 0.045, rh = (y1 - y0) * 0.024;
    const ribs = Array.from({ length: p.ribs }, (_, i) => lerp(y0, y1, (i + 1) / (p.ribs + 1)));
    const bump = b.detail ? [[-2, 0, 0], [-1.3, rib * 0.7, 0], [-0.5, rib, 0], [0.5, rib, 0], [1.3, rib * 0.7, 0], [2, 0, 0]] : [[-2, 0, 0], [-0.7, rib, 0], [0.7, rib, 0], [2, 0, 0]];
    const wall = barrelWall(p, y0, y1, ribs, rh, bump, []), band = inBand(p), foot = [[r * 0.88, 0, 0], [r * 0.955, u * 0.03, 0], [r * 0.99, u * 0.075, 0]];
    const at = l => l.map(([k, d]) => [r * k, h - u * d, 0]); // rings above the wall: part of the radius, and depth below the top
    const top = at({
      caps: [[0.985, 0.2], [0.94, 0.15], [0.9, 0.125], [0.9, 0.1], [0.96, 0.08], [0.965, 0.015], [0.95, 0], [0.89, 0], [0.87, 0.015], [0.86, 0.09], [0.8, 0.1], [0, 0.085]],
      clamp: [[0.97, 0.17], [0.95, 0.15], [0.95, 0.08]],
      screw: [[0.985, 0.42], [0.94, 0.34], [0.86, 0.28], [0.76, 0.25], [0.72, 0.23], [0.72, 0.1]],
      open: [[1.03, 0.1], [1.035, 0.02], [1.02, 0], [0.95, 0], [0.935, 0.02]]
    }[lid]);
    if (!closed) { const y = p.top === 'filled' ? h * 0.88 : 0.03; top.push([r * 0.93, y, 0], [0, y, 0]); }
    const P = foot.concat(wall, top), a = foot.length, z = a + wall.length - 1;
    b.lathe(P, seg, { mat: 'poly', caps: 'bottom', smooth: 50, slot: i => p.top === 'filled' && i === P.length - 2 ? 'fill' : i >= a && i < z && band((P[i][1] + P[i + 1][1]) / 2) ? 'band' : 'poly' });
    if (lid === 'caps') for (const [x, z, k] of [[0.52, 0.12, 1], [-0.5, -0.12, 0.8]]) {
      const y = h - u * 0.09, c = r * 0.15 * k;
      b.cyl(c * 1.25, u * 0.05, b.seg(14, 8), { at: [r * x, y, r * z], mat: 'poly', bev: u * 0.012 });
      b.cyl(c, u * 0.06, b.seg(12, 7), { at: [r * x, y + u * 0.045, r * z], mat: 'plug', bev: u * 0.014 });
      b.box(c * 1.5, u * 0.03, c * 0.34, { at: [r * x, y + u * 0.08, r * z], rot: [0, 35, 0], mat: 'plug', bev: 0.003 });
    }
    if (lid === 'clamp') {
      b.lathe(at([[0.99, 0.1], [1, 0.03], [0.975, 0], [0.86, 0], [0.83, 0.045], [0.45, 0.045], [0.42, 0.025], [0, 0.025]]), seg, { mat: 'plug', caps: false, smooth: 40 });
      const y = h - u * 0.115, R = r * 1.02, t = u * 0.035;
      b.lathe(chamfer([[r * 0.94, y - t, 0], [R, y - t], [R, y + t], [r * 0.94, y + t, 0]], b.bev(t * 0.6)), seg, { mat: 'metal', caps: false, smooth: 50 });
      b.group([0, y, 0], [0, p.lying ? 90 : 28, 0], () => { // lever that closes the ring
        const l = r * 0.34, pts = []; for (let i = 0; i <= 5; i++) { const q = (i / 5 - 0.5) * l / r, o = R + r * 0.03; pts.push([sin(q) * o, 0, cos(q) * o]); }
        b.sweep(pts, t * 0.42, 4, { mat: 'metal', up: [0, 1, 0], wide: 1.5 });
        for (const s of [-1, 1]) { const q = s * 0.5 * l / r; b.box(r * 0.07, t * 2.1, r * 0.07, { at: [sin(q) * R, 0, cos(q) * R], rot: [0, q * 180 / PI, 0], mat: 'metal', bev: 0.003 }); }
      });
    }
    if (lid === 'screw') {
      const n = b.seg(28, 14) * 2, C = at([[0.8, 0.2], [0.8, 0.035], [0.77, 0], [0.62, 0], [0.6, 0.02], [0, 0.02]]);
      b.lathe([[r * 0.7, h - u * 0.2, 0]].concat(C), n, { mat: 'plug', caps: false, smooth: 35, rFn: (t, y, q, i, j) => i === 1 || i === 2 ? q * (j % 4 < 2 ? 1 : 0.965) : q }); // grip ribs
    }
    if (p.grips) {
      const from = p.ribs ? ribs[p.ribs - 1] + rh * 2 : lerp(y0, y1, 0.5), y = (from + y1) / 2, w = r * 0.24, k = min(r * 0.045, (y1 - from) * 0.2), out = r * 0.13;
      for (const s of [-1, 1]) b.group([0, y, 0], [0, s * 90, 0], () => {
        const z0 = cos(w / r) * r - k * 0.6;
        b.sweep([[-w, 0, z0], [-w * 0.92, 0, r + out * 0.6], [-w * 0.65, 0, r + out], [w * 0.65, 0, r + out], [w * 0.92, 0, r + out * 0.6], [w, 0, z0]], k, b.detail ? 8 : 5, { mat: 'plug', up: [0, 1, 0] });
      });
    }
    hazard(b, p, P, seg);
  };
  if (p.lying) b.group([0, r * 1.045, -h / 2], [90, 0, 0], body); else body();
};

const BARREL = { metal: ['body', 'band', 'rim', 'cap', 'sign', 'ink', 'liquid'], wood: ['wood', 'woodDark', 'lid', 'metal', 'fill'], plastic: ['poly', 'plug', 'band', 'metal', 'sign', 'ink', 'fill'] };
const only = (c, ...l) => Object.assign(c, { when: p => l.includes(p.type) });
prop({
  id: 'barrel', name: 'Barrel', cat: 'Industrial', rev: 1,
  params: [
    S('type', 'Type', { metal: 'Metal', wood: 'Wood', plastic: 'Plastic' }, 'metal'),
    R('h', 'Height', 0.5, 1.8, 0.01, 0.88, 'm'), R('r', 'Radius', 0.18, 0.7, 0.01, 0.29, 'm'),
    only(R('belly', 'Belly', 0, 0.5, 0.01, 0.24), 'wood'), only(R('staves', 'Staves', 8, 26, 1, 14), 'wood'), only(R('hoops', 'Hoops', 2, 6, 1, 4), 'wood'),
    only(R('ribs', 'Ribs', 0, 5, 1, 2), 'metal', 'plastic'),
    S('top', 'Top', { closed: 'Closed', open: 'Open', filled: 'Open, filled' }, 'closed'),
    Object.assign(S('lid', 'Lid', { caps: 'Two caps', clamp: 'Clamp ring', screw: 'Screw lid' }, 'caps'), { when: p => p.type === 'plastic' && p.top === 'closed' }),
    only(S('band', 'Painted band', { none: 'None', one: 'Middle', ends: 'Top and bottom' }, 'one'), 'metal', 'plastic'),
    only(S('sign', 'Warning sign', { none: 'None', flame: 'Flame', bolt: 'Bolt', warning: 'Warning', cross: 'Cross' }, 'flame'), 'metal', 'plastic'),
    only(R('dents', 'Dents', 0, 1, 0.05, 0.3), 'metal'), only(T('grips', 'Handles', true), 'plastic'), only(T('tap', 'Tap', false), 'wood'), T('lying', 'Lying on its side', false)
  ],
  colors: {
    body: ['Body', '#c8402c', 0.5, 0.2], poly: ['Body', '#2f6fb0', 0.42], plug: ['Lid, caps and handles', '#23282e', 0.55], band: ['Band', '#f2e6cf', 0.55, 0.1], rim: ['Rims', '#8f2a1d', 0.45, 0.4], cap: ['Caps', '#3c4048', 0.5, 0.7],
    wood: ['Staves', '#b9763a', 0.8], woodDark: ['Gaps and grain', '#54301a', 0.95], lid: ['Lid', '#cd9152', 0.85], metal: ['Hoops and rings', '#5f6670', 0.45, 0.85],
    sign: ['Sign', '#ffc52e', 0.6], ink: ['Symbol', '#26221f', 0.8], liquid: ['Liquid', '#7bd13b', 0.2, 0, 0.6], fill: ['Contents', '#3f8fb0', 0.15]
  },
  looks: { type: { wood: { params: { h: 1, r: 0.31 } }, plastic: { params: { h: 0.93, band: 'none', sign: 'none' } } } },
  shows: (slot, p) => BARREL[p.type].includes(slot),
  make(b, p) { ({ metal: metalBarrel, wood: woodBarrel, plastic: plasticBarrel })[p.type](b, p); }
});

/* Corrugated sheet in the x/y plane, visible from both sides. */
function corrugated(b, w, h, n, depth, o) {
  const pts = [], s = w / n;
  for (let i = 0; i < n; i++) { const x = -w / 2 + i * s; pts.push([x + s * 0.12, 0], [x + s * 0.32, -depth], [x + s * 0.68, -depth], [x + s * 0.88, 0]); }
  pts.unshift([-w / 2, 0]); pts.push([w / 2, 0]);
  const V = [], F = [], t = 0.012, m = pts.length;
  for (const [x, z] of pts) V.push([x, -h / 2, z], [x, h / 2, z]);
  for (const [x, z] of pts) V.push([x, -h / 2, z - t], [x, h / 2, z - t]);
  for (let i = 0; i < m - 1; i++) { const a = i * 2, c = a + 2, k = m * 2; F.push({ v: [a, c, c + 1, a + 1] }); if (o.both) F.push({ v: [k + a + 1, k + c + 1, k + c, k + a] }); }
  b.push(V, F, Object.assign({ smooth: 20 }, o));
}

PS.corrugated = corrugated;

prop({
  id: 'container', name: 'Shipping container', cat: 'Industrial', style: { wear: 0.2, wonk: 0.2, grad: 0.35 },
  params: [
    R('l', 'Length', 2, 12.2, 0.1, 6.1, 'm'), R('h', 'Height', 1.8, 3.2, 0.05, 2.6, 'm'), R('w', 'Width', 1.6, 3.2, 0.05, 2.44, 'm'),
    R('ribs', 'Corrugation', 0.4, 2, 0.1, 1), R('open', 'Doors open', 0, 130, 5, 0, '°'),
    R('number', 'Number', 0, 99, 1, 24), T('marks', 'Show number', true), T('bars', 'Locking bars', true)
  ],
  colors: { body: ['Walls', '#2f7f86', 0.6, 0.2], frame: ['Frame', '#235f68', 0.55, 0.3], door: ['Doors', '#358b92', 0.6, 0.2], cast: ['Corner castings', '#39454d', 0.5, 0.6], bars: ['Bars', '#c9ced2', 0.4, 0.7], floor: ['Floor', '#8a5a35', 0.9], paint: ['Number', '#f4f1e6', 0.7], hole: ['Holes', '#12181b', 1] },
  make(b, p) {
    const { l, h, w } = p, f = 0.15, c = 0.2, open = p.open > 0, dep = 0.05, X = l / 2, Z = w / 2;
    // Long axis is x, doors at +x
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      b.box(f, h - c * 2 + 0.02, f, { at: [x * (X - f / 2), h / 2, z * (Z - f / 2)], mat: 'frame', bev: 0.02 });
      for (const y of [c / 2, h - c / 2]) {
        b.box(c * 1.1, c, c, { at: [x * (X - c * 0.55 + 0.012), y, z * (Z - c / 2 + 0.012)], mat: 'cast', bev: 0.022 });
        if (b.detail) { const o = PS.rrect(0.09, 0.055, 0.026, b.detail + 1); b.decal(o, { at: [x * (X - c * 0.55), y, z * (Z + 0.0145)], rot: [0, z > 0 ? 0 : 180, 0], mat: 'hole' }); b.decal(o, { at: [x * (X + 0.0145), y, z * (Z - c / 2)], rot: [0, x * 90, 0], mat: 'hole' }); }
      }
    }
    const L = l - c * 2, W = w - c * 2 + 0.04, r = f * 0.8;
    for (const z of [-1, 1]) for (const y of [r / 2 + 0.03, h - r / 2 - 0.02]) b.box(L + 0.06, r, r, { at: [0, y, z * (Z - r / 2 - 0.01)], mat: 'frame', bev: 0.016 });
    for (const x of [-1, 1]) for (const y of [r / 2 + 0.03, h - r / 2 - 0.02]) b.box(r, r, W, { at: [x * (X - r / 2 - 0.01), y, 0], mat: 'frame', bev: 0.016 });
    const n = v => max(3, round(v * 2.9 * p.ribs * [0.6, 1, 1.35][b.detail])), wl = l - f * 2 + 0.02, wh = h - r * 2, wy = h / 2 + 0.005;
    for (const s of [0, 1]) b.group([0, wy, s ? -Z + 0.03 : Z - 0.03], [0, s * 180, 0], () => corrugated(b, wl, wh, n(wl), dep, { mat: 'body', both: open }));
    b.group([-X + 0.04, wy, 0], [0, -90, 0], () => corrugated(b, w - f * 2 + 0.02, wh, n(w - f * 2), dep, { mat: 'body', both: open }));
    b.group([0, h - 0.035, 0], [-90, 90, 0], () => corrugated(b, w - r * 2, l - r * 2, max(3, round(n(w) * 0.6)), 0.03, { mat: 'body', both: open }));
    b.group([0, 0.1, 0], [90, 0, 0], () => b.decal([[-X + 0.1, -Z + 0.1], [X - 0.1, -Z + 0.1], [X - 0.1, Z - 0.1], [-X + 0.1, Z - 0.1]], { mat: 'hole' }));
    if (open) { const k = max(3, round(w / 0.3)), s = (w - 0.12) / k; for (let i = 0; i < k; i++) b.plank(l - 0.2, s * 0.97, 0.03, { at: [0, 0.16, -w / 2 + 0.06 + s * (i + 0.5)], rot: [-90, 0, 0], mat: 'floor', grain: false, chips: false, wonk: 0.2 }); }
    if (p.marks) for (const s of [0, 1]) b.group([0, 0, 0], [0, s * 180, 0], () => {
      const H = h * 0.26, x = l * 0.5 - f - H * 1.1;
      b.box(H * 1.55, H * 1.35, 0.03, { at: [x, h * 0.66, Z - 0.022], mat: 'frame', bev: 0.01 });
      b.digits(String(p.number).padStart(2, '0'), H, { at: [x, h * 0.66, Z - 0.005], mat: 'paint' });
    });
    const dw = (w - f * 2) / 2 - 0.004, dh = h - r * 2 - 0.06, dt = 0.07;
    for (const s of [1, -1]) b.moving(s > 0 ? 'DoorL' : 'DoorR', [X - 0.012, h / 2 + 0.005, s * (w / 2 - f - 0.002)], [0, -s * p.open, 0], () => { // pivot at hinge, door spans towards the center
      const zc = -s * dw / 2;
      b.box(dt, dh, dw, { at: [-dt / 2, 0, zc], mat: 'door', bev: 0.012 });
      const m = 5; for (let i = 0; i < m; i++) b.box(0.03, dh / m * 0.52, dw * 0.86, { at: [0.004, -dh / 2 + dh / m * (i + 0.5), zc], mat: 'door', bev: 0.013, tint: 0.6 });
      if (p.bars) for (const k of [0.3, 0.72]) {
        const z = -s * dw * k; b.cyl(0.022, dh * 0.99, b.seg(8, 5), { at: [0.05, 0, z], mat: 'bars', bev: 0 });
        for (const y of [-0.42, -0.14, 0.16, 0.42]) b.box(0.05, 0.05, 0.09, { at: [0.04, y * dh, z], mat: 'cast', bev: 0.008 });
        for (const y of [-0.485, 0.485]) b.box(0.07, 0.07, 0.07, { at: [0.045, y * dh, z], mat: 'bars', bev: 0.012 });
        b.box(0.022, 0.045, dw * 0.3, { at: [0.085, -dh * 0.1 + (k > 0.5 ? 0.05 : 0), z + s * dw * 0.13], mat: 'bars', bev: 0.006 });
      }
      for (const y of [-0.4, -0.13, 0.13, 0.4]) b.box(0.05, 0.13, 0.1, { at: [0.012, y * dh, -s * 0.03], mat: 'cast', bev: 0.012 });
    });
  }
});

prop({
  id: 'cardboard', name: 'Cardboard box', cat: 'Industrial', style: { wonk: 0.5, wear: 0.4, edge: 0.4 },
  params: [
    R('w', 'Width', 0.2, 1.4, 0.02, 0.62, 'm'), R('h', 'Height', 0.15, 1.2, 0.02, 0.44, 'm'), R('d', 'Depth', 0.2, 1.2, 0.02, 0.48, 'm'),
    R('open', 'Flaps open', 0, 230, 5, 0, '°'), R('dent', 'Crumple', 0, 1, 0.05, 0.35),
    S('mark', 'Printed mark', { none: 'None', arrow: 'This way up', flame: 'Flame', warning: 'Warning', star: 'Star' }, 'arrow'),
    T('tape', 'Tape', true), T('label', 'Shipping label', true), T('holes', 'Hand holes', false)
  ],
  colors: { card: ['Cardboard', '#cf9d62', 0.95], inner: ['Inside', '#a87443', 0.95], tape: ['Tape', '#e9d6a6', 0.4], ink: ['Print', '#4d3423', 0.95], label: ['Label', '#f7f4ec', 0.8] },
  make(b, p) {
    const { w, h, d } = p, t = 0.012 * (0.6 + b.soft * 0.4), open = p.open > 0, q = b.fork(), bv = 0.35 * t;
    if (!open) b.box(w, h - t, d, { at: [0, (h - t) / 2, 0], mat: 'card', bev: 0.008 });
    else {
      b.box(w, h - t, t, { at: [0, (h - t) / 2, d / 2 - t / 2], mat: 'card', bev: bv, slots: [0, 0, 0, 0, 'inner', 0] });
      b.box(w, h - t, t, { at: [0, (h - t) / 2, -d / 2 + t / 2], mat: 'card', bev: bv, slots: [0, 0, 0, 0, 0, 'inner'] });
      b.box(t, h - t, d - t * 2, { at: [w / 2 - t / 2, (h - t) / 2, 0], mat: 'card', bev: bv, slots: ['inner'] });
      b.box(t, h - t, d - t * 2, { at: [-w / 2 + t / 2, (h - t) / 2, 0], mat: 'card', bev: bv, slots: [0, 'inner'] });
      b.box(w - t, t, d - t, { at: [0, t / 2 + 0.002, 0], mat: 'card', bev: 0, slots: [0, 0, 0, 'inner'] });
    }
    const flap = (name, at, ry, len, dep, y, k) => {
      const ang = open ? p.open * k + q.sym(9) * b.wonk : 0; // x opens the flap, y turns it to its side
      b.moving(name, [at[0], h - t + y, at[1]], [-ang, ry, 0], () => {
        const cut = open ? 0.012 : 0.002, W = len - cut * 2, D = dep - 0.002;
        const s = open ? 0.03 : 0; // slightly tapered flaps look hand-folded
        const o = [[-W / 2, 0], [W / 2, 0], [W / 2 - s * W, D], [-W / 2 + s * W, D]];
        const part = b.extrude(o, t, { rot: [-90, 0, 0], at: [0, t / 2, 0], mat: 'card', bev: bv, tint: q.sym(0.6) });
        if (open) part.F[part.F.length - 1].s = 'inner';
        if (p.tape && b.detail && open && k > 0.9) b.decal([[-0.03, D * 0.45], [0.03, D * 0.45], [0.034, D + 0.012], [0.008, D + 0.004], [-0.012, D + 0.014], [-0.03, D + 0.002]], { rot: [-90, 0, 0], at: [w * 0.02, t + 0.0015, 0], mat: 'tape' });
      });
    };
    const y1 = open ? 0 : 0.001;
    if (open) { flap('FlapRight', [w / 2, 0], 90, d - t * 2, min(d / 2, w / 2), 0, 0.86); flap('FlapLeft', [-w / 2, 0], -90, d - t * 2, min(d / 2, w / 2), 0, 0.93); }
    flap('FlapFront', [0, d / 2], 0, w, d / 2, y1, 1); flap('FlapBack', [0, -d / 2], 180, w, d / 2, y1, 1.04);
    if (p.tape) {
      const tw = min(0.055, w * 0.12), z = 0.002;
      if (!open) {
        b.decal([[-w / 2 + 0.004, -tw / 2], [w / 2 - 0.004, -tw / 2], [w / 2 - 0.004, tw / 2], [-w / 2 + 0.004, tw / 2]], { rot: [-90, 0, 0], at: [0, h + y1 + z, 0], mat: 'tape' });
        for (const s of [1, -1]) b.decal([[-tw / 2, -h * 0.22], [-tw / 5, -h * 0.2], [tw / 5, -h * 0.225], [tw / 2, -h * 0.205], [tw / 2, 0.002], [-tw / 2, 0.002]], { rot: [0, s * 90, 0], at: [s * (w / 2 + z), h + y1, 0], mat: 'tape' });
      }
    }
    const m = min(w, h) * 0.34;
    if (p.mark !== 'none') { for (const s of [0, 1]) b.group([0, 0, 0], [0, s * 180, 0], () => { PS.mark(b, p.mark, m, { at: [w / 2 - m * 0.72, h * 0.4, d / 2 + 0.002], mat: 'ink' }); if (p.mark === 'arrow') PS.mark(b, p.mark, m, { at: [w / 2 - m * 1.55, h * 0.4, d / 2 + 0.002], mat: 'ink' }); }); }
    if (p.label) {
      const lw = w * 0.32, lh = h * 0.34, x = -w / 2 + lw * 0.72, y = h * 0.52, r = q.sym(5) * b.wonk;
      b.group([x, y, d / 2 + 0.002], [0, 0, r], () => {
        b.decal([[-lw / 2, -lh / 2], [lw / 2, -lh / 2], [lw / 2, lh / 2], [-lw / 2, lh / 2]], { mat: 'label' });
        if (b.detail) {
          for (const [k, l] of [[0.28, 0.8], [0.12, 0.55]]) b.decal([[-lw * 0.4, lh * k], [-lw * 0.4 + lw * l, lh * k], [-lw * 0.4 + lw * l, lh * (k + 0.07)], [-lw * 0.4, lh * (k + 0.07)]], { at: [0, 0, 0.0015], mat: 'ink' });
          let u = -0.4; const g = b.fork(3); while (u < 0.36) { const s = g.pick([0.03, 0.05, 0.08]); b.decal([[lw * u, -lh * 0.4], [lw * (u + s), -lh * 0.4], [lw * (u + s), -lh * 0.05], [lw * u, -lh * 0.05]], { at: [0, 0, 0.0015], mat: 'ink' }); u += s + g.pick([0.03, 0.05]); }
        }
      });
    }
    if (b.detail) for (let i = 0; i < Math.round(p.dent * 8); i++) { // creases near the corners
      const L = min(w, h, d) * q.range(0.12, 0.3), f = i % 4, W = f % 2 ? d : w, x = (q.chance(0.5) ? 1 : -1) * (W / 2 - L * 0.42), y = q.chance(0.5) ? L * 0.42 : h - t - L * 0.42;
      b.group([0, y, 0], [0, f * 90, 0], () => b.decal([[-L / 2, 0], [0, -0.0022], [L / 2, 0], [0, 0.0028]], { at: [x, 0, (f % 2 ? w : d) / 2 + 0.0015], rot: [0, 0, (x > 0 ? -1 : 1) * (y > h / 2 ? -1 : 1) * -45 + q.sym(14)], mat: 'inner' }));
    }
    if (p.holes) for (const s of [1, -1]) b.decal(PS.rrect(min(0.11, d * 0.3), 0.032, 0.015, b.detail + 1), { rot: [0, s * 90, 0], at: [s * (w / 2 + 0.002), h * 0.74, 0], mat: 'ink' });
    // Skew and taper the whole box. This keeps every wall flat, so prints and tape stay on the surface.
    const k = p.dent * 0.13, c = [0, 1, 2, 3, 4, 5].map(() => q.sym(k)), bend = v => {
      const Y = v[1] * (1 + c[0] * 0.5 * v[0] / w + c[1] * 0.5 * v[2] / d), y = Y / h;
      return [v[0] * (1 + c[2] * y) + c[3] * y * w, Y, v[2] * (1 + c[4] * y) + c[5] * y * d];
    };
    const M = b.nodes.map(n => n.at && PS.xform(n.at, n.rot));
    for (const x of b.parts) x.V = x.V.map(v => {
      if (!x.node) return bend(v);
      const g = bend(PS.apply(M[x.node], v)), m = M[x.node], u = PS.sub(g, [m[3], m[7], m[11]]);
      return [0, 1, 2].map(i => m[i] * u[0] + m[4 + i] * u[1] + m[8 + i] * u[2]);
    });
    PS.drop(b);
  }
});

prop({
  id: 'case', name: 'Supply case', cat: 'Tools', style: { wonk: 0, wear: 0.1, edge: 0.4, grad: 0.35 },
  params: [
    R('w', 'Width', 0.4, 2, 0.05, 1.1, 'm'), R('h', 'Height', 0.25, 1.2, 0.05, 0.6, 'm'), R('d', 'Depth', 0.3, 1.2, 0.05, 0.65, 'm'),
    R('ribs', 'Ribs', 0, 8, 1, 4), R('open', 'Lid open', 0, 110, 5, 0, '°'), R('number', 'Number', 0, 99, 1, 7),
    S('badge', 'Badge', { number: 'Number', cross: 'Medical', bolt: 'Energy', star: 'Star', none: 'None' }, 'number'), T('light', 'Light strip', true)
  ],
  colors: { shell: ['Shell', '#5d7350', 0.65], trim: ['Bumpers', '#2f3a33', 0.75], metal: ['Latches', '#c5c9c2', 0.35, 0.8], badge: ['Badge plate', '#e8772e', 0.55], paint: ['Badge symbol', '#fbf6e8', 0.7], glow: ['Light', '#8dffd2', 0.3, 0, 1.5], inner: ['Foam', '#222826', 1] },
  make(b, p) {
    const { w, h, d } = p, lh = h * 0.34, bh = h - lh, c = min(w, h, d) * 0.2, open = p.open > 0, f = 0.03;
    const half = (H, up) => { // shell half, y from 0 to H, seam at y = 0 for the lid and y = H for the body
      const y = H / 2, bvl = min(0.045, H * 0.2);
      if (!open) b.box(w - f, H - 0.006, d - f, { at: [0, y, 0], mat: 'shell', bev: bvl });
      else {
        const t = 0.05, F = up ? H - t / 2 : t / 2;
        b.box(w - f, t, d - f, { at: [0, F, 0], mat: 'shell', bev: 0.02 });
        for (const s of [1, -1]) { b.box(w - f, H - 0.006, t, { at: [0, y, s * (d / 2 - f / 2 - t / 2)], mat: 'shell', bev: 0.014 }); b.box(t, H - 0.006, d - f - t, { at: [s * (w / 2 - f / 2 - t / 2), y, 0], mat: 'shell', bev: 0.014 }); }
        b.box(w - t * 2, H * 0.55, d - t * 2, { at: [0, up ? H * 0.68 : H * 0.36, 0], mat: 'inner', bev: 0 });
      }
      for (const x of [1, -1]) for (const z of [1, -1]) b.box(c, min(c, H * 0.8), c, { at: [x * (w / 2 - c / 2 + 0.004), up ? H - min(c, H * 0.8) / 2 + 0.004 : min(c, H * 0.8) / 2 - 0.002, z * (d / 2 - c / 2 + 0.004)], mat: 'trim', bev: c * 0.2 });
      const sy = up ? 0.022 : H - 0.022; for (const s of [1, -1]) { b.box(w + 0.004, 0.036, 0.03, { at: [0, sy, s * (d / 2 - 0.011)], mat: 'trim', bev: 0.007 }); b.box(0.03, 0.036, d - 0.04, { at: [s * (w / 2 - 0.011), sy, 0], mat: 'trim', bev: 0.007 }); }
    };
    half(bh, false);
    const n = p.ribs, iw = w - c * 2, rib = (y, H, zs) => { for (let i = 0; i < n; i++) { const x = -iw / 2 + iw * (i + 0.5) / n; for (const s of zs) b.box(iw / n * 0.42, H, 0.024, { at: [x, y, s * (d / 2 - f / 2 + 0.004)], mat: 'shell', bev: 0.009, tint: -0.6 }); } };
    const wide = p.badge !== 'none', bs = min(bh * 0.74, w * 0.3);
    if (n) { rib(bh * 0.44, bh * 0.56, [-1]); if (!wide) rib(bh * 0.44, bh * 0.56, [1]); else for (let i = 0; i < n; i++) { const x = -iw / 2 + iw * (i + 0.5) / n; if (abs(x) > bs * 0.78 + iw / n * 0.21) b.box(iw / n * 0.42, bh * 0.56, 0.024, { at: [x, bh * 0.44, d / 2 - f / 2 + 0.004], mat: 'shell', bev: 0.009, tint: -0.6 }); } }
    if (wide) {
      b.box(bs * 1.36, bs * 0.94, 0.03, { at: [0, bh * 0.45, d / 2 - 0.006], mat: 'badge', bev: 0.01 });
      const z = d / 2 + 0.0105; if (p.badge === 'number') b.digits(String(p.number).padStart(2, '0'), bs * 0.62, { at: [0, bh * 0.45, z], mat: 'paint' }); else PS.mark(b, p.badge, bs * 0.68, { at: [0, bh * 0.45, z], mat: 'paint' });
    }
    for (const s of [1, -1]) b.group([s * w / 2, bh * 0.56, 0], [0, s * 90, 0], () => {
      b.box(d * 0.36, bh * 0.3, 0.02, { at: [0, 0, -0.008], mat: 'trim', bev: 0.008 });
      b.sweep([[-d * 0.13, 0.02, 0], [-d * 0.12, 0.02, 0.04], [d * 0.12, 0.02, 0.04], [d * 0.13, 0.02, 0]], 0.014, b.seg(6, 4), { mat: 'metal' });
    });
    b.moving('Lid', [0, bh, -d / 2], [-p.open, 0, 0], () => b.group([0, 0, d / 2], null, () => {
      half(lh, true);
      for (const x of [-0.28, 0.28]) { b.box(0.085, 0.15, 0.034, { at: [x * w, -0.012, d / 2 + 0.012], mat: 'metal', bev: 0.01 }); b.box(0.055, 0.035, 0.022, { at: [x * w, -0.055, d / 2 + 0.03], mat: 'trim', bev: 0.006 }); }
      const m = max(2, n - 1), rw = d - c * 2; for (let i = 0; i < m; i++) b.box(iw * 1.02, 0.026, rw / m * 0.5, { at: [0, lh - 0.006, -rw / 2 + rw * (i + 0.5) / m], mat: 'shell', bev: 0.01, tint: -0.5 });
      if (p.light) b.box(w * 0.3, 0.026, 0.02, { at: [0, lh * 0.55, d / 2 - 0.006], mat: 'glow', bev: 0.007 });
    }));
  }
});

prop({
  id: 'pallet', name: 'Pallet', cat: 'Industrial',
  params: [
    R('w', 'Width', 0.6, 1.6, 0.05, 1.2, 'm'), R('d', 'Depth', 0.6, 1.6, 0.05, 0.9, 'm'), R('h', 'Height', 0.1, 0.3, 0.01, 0.17, 'm'),
    R('boards', 'Top boards', 3, 12, 1, 7), R('stack', 'Stack', 1, 8, 1, 1), S('type', 'Support', { block: 'Blocks', beam: 'Beams' }, 'block'), T('missing', 'Missing board', false)
  ],
  colors: { wood: ['Boards', '#d3a066', 0.9], frame: ['Supports', '#b07b43', 0.9], woodDark: ['Grain', '#6b4322', 0.95], metal: ['Nails', '#70757c', 0.5, 0.8] },
  make(b, p) {
    const { w, d, h } = p, t = h * 0.15, R0 = b.fork(1);
    for (let s = 0; s < p.stack; s++) b.group([s ? R0.sym(0.035) * b.wonk * 2 : 0, s * (h + 0.004), s ? R0.sym(0.035) * b.wonk * 2 : 0], [0, s ? R0.sym(4) * b.wonk : 0, 0], () => {
      const bw = d / p.boards, gone = p.missing ? R0.int(1, p.boards - 2) : -1;
      for (let i = 0; i < p.boards; i++) if (i !== gone) {
        const z = -d / 2 + bw * (i + 0.5); b.plank(w, bw * 0.82, t, { at: [0, h - t / 2, z], rot: [-90, 0, 0] });
        for (const x of [-1, 0, 1]) b.stud(0.009, [x * (w / 2 - 0.05), h, z + 0.01 * x], 'y');
      }
      for (const x of [-1, 0, 1]) {
        const X = x * (w / 2 - 0.055);
        if (p.type === 'block') { for (const z of [-1, 0, 1]) b.box(0.11, h - t * 3, 0.13, { at: [X, h / 2 - t * 0.5, z * (d / 2 - 0.065)], mat: 'frame', tint: R0.sym(1), bev: 0.01 }); b.plank(d, 0.11, t, { at: [X, h - t * 1.5, 0], rot: [-90, 90, 0], mat: 'frame', grain: false, wonk: 0.3 }); b.plank(d, 0.12, t, { at: [X, t / 2, 0], rot: [-90, 90, 0], mat: 'wood', grain: false }); }
        else { b.box(0.06, h - t * 2, d, { at: [X, h / 2, 0], mat: 'frame', tint: R0.sym(1), bev: 0.008 }); }
      }
      if (p.type === 'beam') for (const z of [-1, 0, 1]) b.plank(w, 0.11, t, { at: [0, t / 2, z * (d / 2 - 0.06)], rot: [-90, 0, 0], grain: false });
    });
  }
});

prop({
  id: 'spool', name: 'Cable spool', cat: 'Industrial',
  params: [R('r', 'Radius', 0.25, 1.2, 0.05, 0.6, 'm'), R('w', 'Width', 0.25, 1.4, 0.05, 0.6, 'm'), R('planks', 'Planks', 3, 10, 1, 6), R('cable', 'Cable', 0, 1, 0.05, 0.6), R('turns', 'Turns', 3, 14, 1, 8), T('lying', 'Used as a table', false)],
  colors: { wood: ['Discs', '#c79055', 0.9], frame: ['Core', '#9a6635', 0.9], woodDark: ['Grain', '#5d391d', 0.95], cable: ['Cable', '#2c3138', 0.55], metal: ['Bolts', '#7c838b', 0.45, 0.8] },
  make(b, p) {
    const { r, w } = p, t = r * 0.11, core = r * 0.42, m = () => {
      for (const s of [1, -1]) b.group([0, 0, s * (w / 2 - t / 2)], [0, s < 0 ? 180 : 0, 0], () => {
        const n = p.planks;
        for (let i = 0; i < n; i++) {
          const y0 = -r + 2 * r * i / n, y1 = -r + 2 * r * (i + 1) / n, q = b.fork(), k = [2, 3, 5][b.detail];
          b.extrude(PS.discStrip(r, y0 + 0.004, y1 - 0.004, i === 0 || i === n - 1 ? k + 1 : k), t * (1 + q.sym(0.12) * b.wonk), { mat: 'wood', tint: q.sym(1), bev: t * 0.18 });
          if (b.detail) { const x = q.sym(r * 0.4), l = r * q.range(0.2, 0.5), y = lerp(y0, y1, q.range(0.3, 0.7)); b.decal([[x - l / 2, y], [x, y - 0.006], [x + l / 2, y], [x, y + 0.006]], { at: [0, 0, t * 0.57 + 0.002], mat: 'woodDark' }); }
        }
        for (const x of [-0.5, 0.5]) b.plank(r * 1.5, r * 0.17, t * 0.4, { at: [x * r * 0.9, 0, t * 0.68], rot: [0, 0, 90], mat: 'frame', grain: false });
        b.cyl(r * 0.17, t * 0.5, b.seg(12, 8), { at: [0, 0, t * 0.6], rot: [90, 0, 0], mat: 'metal' }); b.decal(PS.circle(r * 0.1, b.seg(12, 8)), { at: [0, 0, t * 0.86], mat: 'woodDark' });
        for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; b.stud(r * 0.04, [cos(a) * r * 0.32, sin(a) * r * 0.32, t * 0.55], 'z'); }
      });
      b.cyl(core, w - t * 2, b.seg(14, 8), { rot: [90, 0, 0], mat: 'frame', bev: 0 });
      if (p.cable > 0) {
        const L = w - t * 2, n = p.turns, R = lerp(core * 1.08, r * 0.9, p.cable), c = L / n / 2, P = [], k = b.detail ? 4 : 2;
        for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = PI * (j + 0.5) / k; P.push([R - c + sin(a) * c, -L / 2 + c * 2 * i + c - cos(a) * c]); }
        P.unshift([core, -L / 2]); P.push([core, L / 2]);
        b.lathe(P, b.seg(20, 10), { rot: [90, 0, 0], mat: 'cable', caps: false, smooth: 60 });
        const E = []; for (let i = 0; i <= 6; i++) { const a = -0.3 - i * 0.09; E.push([R * cos(a) + i * i * 0.0022 * r, R * sin(a) - i * 0.012 * r, L * 0.18 + i * 0.01]); }
        b.sweep(E, c * 0.95, b.seg(6, 4), { mat: 'cable' });
      }
    };
    if (p.lying) b.group([0, w / 2 + t * 0.25, 0], [90, 0, 0], m); else b.group([0, r, 0], [0, 0, 0], m);
    PS.drop(b);
  }
});
})();
