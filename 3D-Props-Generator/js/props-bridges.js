/* Bridges: metal, wooden, stone. They run along x and end exactly at their length, so copies line up end to end.
 * Railings stand inside the width. A deck follows a curve D(x), the height of its walking surface. */
(function () {
'use strict';
const PS = globalThis.PS, { R, T, S, prop, lerp, clamp, RAD } = PS;
const { min, max, sin, cos, atan, atan2, PI, round, floor, ceil, abs, hypot, sqrt } = Math;

const when = (r, f) => Object.assign(r, { when: f });
const SIZE = (l, w) => [R('l', 'Length', 3, 15, 0.1, l, 'm'), R('w', 'Width', 1, 3, 0.1, w, 'm')];
/* Height curve of a deck: y at both ends, y + rise in the middle. */
const bow = (l, y, rise) => x => y + rise * (1 - (2 * x / l) ** 2);
const slope = (D, x) => atan((D(x + 0.01) - D(x - 0.01)) / 0.02) / RAD;
/* n + 1 even steps from a to b. */
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
/* How many straight pieces a curved length needs. */
const cuts = (b, l, rise) => abs(rise) < 0.01 ? 1 : max(4, round(l * [0.8, 1.4, 2.4][b.detail]));
/* Beam from x0 to x1 between two offsets from the curve D, `deep` along z. */
const band = (b, D, x0, x1, n, lo, hi, deep, z, o) => {
  const X = steps(x0, x1, n);
  return b.extrude(X.map(x => [x, D(x) + lo]).concat(X.slice().reverse().map(x => [x, D(x) + hi])), deep, Object.assign({ at: [0, 0, z], smooth: 40 }, o));
};
/* Straight bar between two points that share a z (or, for `across`, share an x). */
const bar = (b, p, q, t, deep, o) => {
  const L = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), at = [0, 1, 2].map(k => (p[k] + q[k]) / 2);
  if (o.across) b.box(deep, t, L, Object.assign({}, o, { at, rot: [-atan2(q[1] - p[1], q[2] - p[2]) / RAD, 0, 0] }));
  else b.box(L, t, deep, Object.assign({}, o, { at, rot: [0, 0, atan2(q[1] - p[1], q[0] - p[0]) / RAD] }));
};
/* Boards laid across the deck, top on D. broken (0..1) leaves some out and snaps others. */
const boards = (b, D, l, w, o) => {
  const q = b.fork(40), n = max(3, round(l / o.size)), step = l / n, t = o.t;
  for (let i = 0; i < n; i++) {
    const x = -l / 2 + step * (i + 0.5), a = q.next(), c = q.next(), side = q.chance(0.5) ? 1 : -1, tilt = q.sym(1), part = q.range(0.35, 0.7), inner = i > 0 && i < n - 1;
    if (inner && a < o.broken * 0.4) continue;
    const snap = inner && c < o.broken * 0.35, len = snap ? w * part : w;
    b.group([x, D(x) - t / 2, snap ? side * (w - len) / 2 : 0], [0, tilt * (o.loose || 0) * b.wonk, slope(D, x)], () => {
      b.plank(len, step - o.gap, t, { rot: [-90, -90, 0], mat: o.mat || 'wood', wonk: 0.8 });
      if (o.nails) for (const s of [1, -1]) { const z = s * (w / 2 - o.nails); if (!snap || s === side) b.stud(0.013, [0, t / 2, z - (snap ? side * (w - len) / 2 : 0)], 'y', { mat: o.nail || 'metal' }); }
    });
  }
};
/* Cuts off what tilted end pieces push past the length, then stands the bridge on the ground. */
const finish = (b, l) => { for (const x of b.parts) for (const v of x.V) v[0] = clamp(v[0], -l / 2, l / 2); PS.drop(b); };
/* x positions of n supports: the ends when there are two or more, otherwise the middle. */
const stands = (n, l, edge) => n < 1 ? [] : n === 1 ? [0] : steps(-l / 2 + edge, l / 2 - edge, n - 1);

/* ---------- metal ---------- */
prop({
  id: 'metalbridge', name: 'Metal bridge', cat: 'Bridges', style: { wonk: 0.1, wear: 0.2, grad: 0.35, edge: 0.4 },
  params: [...SIZE(8, 2), S('side', 'Sides', { truss: 'Truss', arch: 'Arch', rail: 'Railing', none: 'None' }, 'truss'), when(R('sh', 'Side height', 0.6, 2.4, 0.05, 1.2, 'm'), p => p.side !== 'none'),
    S('deck', 'Deck', { plate: 'Tread plate', grate: 'Grating', wood: 'Boards' }, 'plate'), R('h', 'Deck height', 0.3, 5, 0.1, 1.4, 'm'), R('rise', 'Curve up', 0, 1.5, 0.05, 0, 'm'), R('legs', 'Supports', 0, 6, 1, 2), T('stripes', 'Warning stripes', true)],
  colors: { beam: ['Girders', '#3f5a66', 0.5, 0.5], side: ['Sides', '#c8553d', 0.5, 0.35], deck: ['Deck', '#8b979d', 0.45, 0.7], mark: ['Tread pattern', '#b9c3c7', 0.4, 0.7], wood: ['Boards', '#b98550', 0.9], woodDark: ['Grain', '#54331a', 0.95], leg: ['Supports', '#4d5a61', 0.55, 0.5], foot: ['Footings', '#a9a69d', 0.95], bolt: ['Bolts', '#d5dadd', 0.35, 0.8], stripe: ['Stripes', '#f5b82e', 0.6], dark: ['Stripe base', '#2a2d30', 0.7] },
  make(b, p) {
    const { l, w, h } = p, rise = min(p.rise, l * 0.15), D = bow(l, h, rise), n = cuts(b, l, rise), q = b.fork(1), t = p.deck === 'wood' ? 0.045 : 0.03;
    const gh = 0.22, gw = 0.09, zg = w / 2 - gw / 2, bays = max(2, round(l / 1.25 / 2) * 2), bay = l / bays, X = steps(-l / 2, l / 2, bays);
    // I-beam girders under both edges, joined by cross beams.
    for (const s of [1, -1]) {
      band(b, D, -l / 2, l / 2, n, -t - gh + 0.02, -t - 0.02, 0.028, s * zg, { mat: 'beam', bev: 0 });
      for (const y of [-t - 0.026, -t - gh]) band(b, D, -l / 2, l / 2, n, y, y + 0.026, gw, s * zg, { mat: 'beam', bev: 0.006 });
      X.forEach((x, i) => { const e = i === 0 ? 0.02 : i === bays ? -0.02 : 0; b.box(0.02, gh - 0.05, gw - 0.02, { at: [x + e, D(x + e) - t - gh / 2, s * zg], mat: 'beam', bev: 0 }); });
    }
    X.forEach((x, i) => { const e = i === 0 ? 0.035 : i === bays ? -0.035 : 0; b.box(0.07, 0.12, w - gw * 1.4, { at: [x + e, D(x + e) - t - 0.075, 0], rot: [0, 0, slope(D, x + e)], mat: 'beam', bev: 0.008 }); });

    // Deck. Plates and gratings are flat pieces, short enough to follow the curve.
    if (p.deck === 'wood') boards(b, D, l, w, { size: 0.19, gap: 0.012, t, broken: 0, nails: gw / 2, nail: 'bolt' });
    else {
      const m = rise ? max(bays, n) : bays;
      steps(-l / 2, l / 2, m).slice(0, -1).forEach((x0, i) => {
        const x1 = x0 + l / m, y0 = D(x0), y1 = D(x1), L = hypot(x1 - x0, y1 - y0), g = b.fork();
        b.group([(x0 + x1) / 2, (y0 + y1) / 2, 0], [0, 0, atan2(y1 - y0, x1 - x0) / RAD], () => {
          if (p.deck === 'plate') {
            b.box(L - 0.006, t, w, { at: [0, -t / 2, 0], mat: 'deck', tint: g.sym(1), bev: 0.005 });
            if (b.detail) {
              const u = b.detail === 2 ? 0.14 : 0.2, a = max(1, floor((L - 0.06) / u)), c = floor((w - 0.26) / u), r = u * 0.34;
              for (let j = 0; j < a; j++) for (let k = 0; k < c; k++) b.decal([[-r, 0], [0, -r * 0.24], [r, 0], [0, r * 0.24]], { at: [(j - (a - 1) / 2) * u, 0.002, (k - (c - 1) / 2) * u], rot: [-90, (j + k) % 2 ? 45 : -45, 0], mat: 'mark' });
            }
          } else {
            const c = round((w - 0.06) / [0.16, 0.09, 0.06][b.detail]), a = max(1, round(L / [0.4, 0.22, 0.14][b.detail]));
            for (let k = 0; k <= c; k++) b.box(L, t, k % c ? 0.012 : 0.03, { at: [0, -t / 2, lerp(-w / 2 + 0.015, w / 2 - 0.015, k / c)], mat: 'deck', bev: 0 });
            for (let j = 0; j < a; j++) b.box(0.012, t * 0.6, w - 0.03, { at: [-L / 2 + L * (j + 0.5) / a, -t * 0.36, 0], mat: 'mark', bev: 0 });
          }
        });
      });
    }
    if (p.stripes) for (const s of [1, -1]) {
      const x = s * (l / 2 - 0.09); b.group([x, D(x) + 0.003, 0], [0, 0, slope(D, x)], () => {
        b.box(0.18, 0.012, w, { mat: 'dark', bev: 0.002 }); b.group([0, 0.0075, 0], [-90, -90, 0], () => PS.stripes(b, w - 0.01, 0.17, round(w / 0.24), { mat: 'stripe' }));
      });
    }

    // Sides
    const zs = w / 2 - 0.05, H = p.sh, bolts = (x, y, s, r) => { for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.stud(0.013, [x + i * r, y + j * r, s * (zs + 0.041)], s > 0 ? 'z' : '-z', { mat: 'bolt' }); };
    const plate = (x, y, s, r) => { b.box(r * 2, r * 2, 0.078, { at: [x, y, s * zs], mat: 'side', bev: 0.008, tint: -0.4 }); bolts(x, y, s, r * 0.58); };
    const rail = (y, r, s) => b.sweep(steps(-l / 2 + 0.03, l / 2 - 0.03, n).map(x => [x, D(x) + y, s * zs]), r, b.seg(8, 5), { mat: 'side' });
    const uprights = (y, step) => { const c = max(1, round((l - 0.1) / step)); for (const x of steps(-l / 2 + 0.05, l / 2 - 0.05, c)) for (const s of [1, -1]) { b.box(0.05, y + 0.1, 0.05, { at: [x, D(x) + y / 2 - 0.05, s * zs], mat: 'side', bev: 0.006 }); b.box(0.12, 0.014, 0.09, { at: [x + clamp(-x, -0.01, 0.01), D(x) + 0.009, s * zs], mat: 'side', bev: 0.003, tint: -0.4 }); } };
    for (const s of [1, -1]) {
      if (p.side === 'truss') {
        const top = (x, y) => [x, D(x) + y, s * zs], O = { mat: 'side', bev: 0.008 }, last = bays - 1;
        band(b, D, -l / 2, l / 2, n, 0, 0.09, 0.07, s * zs, O);
        band(b, D, X[1] - 0.045, X[last] + 0.045, rise ? max(2, n) : 1, H - 0.09, H, 0.07, s * zs, O);
        const T0 = 0.045, T1 = H - 0.045;
        for (let i = 1; i <= last; i++) bar(b, top(X[i], T0), top(X[i], T1), 0.055, 0.055, Object.assign({ tint: q.sym(0.6) }, O));
        bar(b, top(X[0] + 0.05, T0), top(X[1], T1), 0.085, 0.068, O); bar(b, top(X[last], T1), top(X[bays] - 0.05, T0), 0.085, 0.068, O);
        for (let i = 1; i < last; i++) { const down = i < bays / 2; bar(b, top(X[i], down ? T1 : T0), top(X[i + 1], down ? T0 : T1), 0.042, 0.04, Object.assign({ tint: q.sym(0.6) }, O)); }
        for (let i = 1; i <= last; i++) { plate(X[i], D(X[i]) + T1 - 0.01, s, 0.085); plate(X[i], D(X[i]) + T0 + 0.02, s, 0.075); }
      }
      if (p.side === 'arch') {
        const A = x => D(x) + 0.06 + (H - 0.06) * (1 - (2 * x / l) ** 2), k = max(8, round(l * [1, 1.8, 3][b.detail])), at = x => min(D(x) + 0.5, A(x));
        band(b, D, -l / 2, l / 2, n, 0, 0.07, 0.07, s * zs, { mat: 'side', bev: 0.008 });
        band(b, A, -l / 2, l / 2, k, -0.06, 0.05, 0.085, s * zs, { mat: 'side', bev: 0.012 });
        const c = bays * 2; for (let i = 1; i < c; i++) { const x = -l / 2 + l * i / c; if (A(x) - D(x) > 0.2) { b.box(0.036, A(x) - D(x), 0.036, { at: [x, (A(x) + D(x)) / 2, s * zs], mat: 'side', bev: 0.005 }); if (i % 2 === 0) plate(x, D(x) + 0.05, s, 0.07); } }
        const e = l / 2 * sqrt(max(0, 1 - 0.44 / max(0.45, H - 0.06))); if (H > 0.75) b.sweep(steps(-e, e, max(1, n)).map(x => [x, at(x), s * zs]), 0.02, b.seg(8, 5), { mat: 'side' });
      }
      if (p.side === 'rail') {
        rail(H - 0.028, 0.028, s); const c = max(1, round(H / 0.4)); for (let i = 1; i < c; i++) rail((H - 0.028) * i / c, 0.016, s);
        band(b, D, -l / 2, l / 2, n, 0.012, 0.11, 0.014, s * (zs - 0.018), { mat: 'side', bev: 0, tint: -0.5 });
      }
    }
    if (p.side === 'rail') uprights(H - 0.028, 1.3);

    // Supports: two columns with a head beam, footings and cross braces.
    for (const x of stands(p.legs, l, 0.16)) {
      const y = D(x) - t - gh, z = w / 2 - 0.12, f = 0.12; if (y < 0.08) continue;
      b.box(0.14, 0.1, w - 0.02, { at: [x, y - 0.045, 0], mat: 'leg', bev: 0.01 }); if (y < 0.3) continue;
      for (const s of [1, -1]) {
        b.box(0.11, y - 0.09, 0.11, { at: [x, (y - 0.09) / 2, s * z], mat: 'leg', bev: 0.012, tint: q.sym(0.5) });
        b.box(0.3, f, 0.24, { at: [x, f / 2, s * z], mat: 'foot', bev: 0.02 }); b.box(0.2, 0.02, 0.18, { at: [x, f + 0.008, s * z], mat: 'leg', bev: 0.004 });
        for (const i of [1, -1]) b.stud(0.014, [x + i * 0.075, f + 0.018, s * z], 'y', { mat: 'bolt' });
      }
      const y0 = f + 0.1, y1 = y - 0.16, k = max(1, round((y1 - y0) / max(1, w * 0.9))); if (y1 - y0 > 0.35) for (let i = 0; i < k; i++) {
        const a = lerp(y0, y1, i / k), c = lerp(y0, y1, (i + 1) / k);
        for (const s of [1, -1]) bar(b, [x + s * 0.02, a, -s * z], [x + s * 0.02, c, s * z], 0.045, 0.02, { across: true, mat: 'leg', bev: 0.004 });
        if (i) b.box(0.05, 0.06, z * 2, { at: [x, a, 0], mat: 'leg', bev: 0.006 });
      }
    }
    finish(b, l);
  }
});

/* ---------- wood ---------- */
prop({
  id: 'woodbridge', name: 'Wooden bridge', cat: 'Bridges', style: { wonk: 0.6, wear: 0.4, tint: 0.7 },
  params: [...SIZE(6, 1.6), S('type', 'Type', { beam: 'Beams', rope: 'Rope bridge' }, 'beam'), when(R('rise', 'Curve up', 0, 1.5, 0.05, 0.45, 'm'), p => p.type === 'beam'), when(R('sag', 'Sag', 0, 1.5, 0.05, 0.5, 'm'), p => p.type === 'rope'),
    when(S('rail', 'Railing', { cross: 'Crossed', rails: 'Rails', rope: 'Rope', none: 'None' }, 'cross'), p => p.type === 'beam'), when(R('rh', 'Railing height', 0.4, 1.4, 0.05, 0.85, 'm'), p => p.type === 'rope' || p.rail !== 'none'),
    when(R('h', 'Deck height', 0.25, 4, 0.05, 0.6, 'm'), p => p.type === 'beam'), when(R('legs', 'Supports', 0, 6, 1, 2), p => p.type === 'beam'), R('board', 'Board width', 0.12, 0.4, 0.02, 0.2, 'm'), R('broken', 'Broken boards', 0, 1, 0.05, 0), T('nails', 'Nails', true)],
  colors: { wood: ['Boards', '#c08a50', 0.9], beam: ['Beams and supports', '#8d5f38', 0.9], rail: ['Railing', '#a8713f', 0.9], woodDark: ['Grain', '#4f3019', 0.95], rope: ['Rope', '#d9c08c', 0.95], metal: ['Nails', '#5a6166', 0.5, 0.7] },
  make(b, p) {
    const { l, w, rh } = p, q = b.fork(1), side = b.seg(6, 4), rope = (P, r) => b.sweep(P, r, side, { mat: 'rope' });
    /* Square post standing on y0. */
    const post = (x, y0, y1, z, s, mat) => b.plank(y1 - y0, s, s, { at: [x, (y0 + y1) / 2, z], rot: [0, 0, 90], mat, both: true, bev: s * 0.12, wonk: 0.4 });
    /* Coils of rope round a post. */
    const wrap = (x, y, z, r, n) => { for (let i = 0; i < n; i++) b.ring(r, 0.013, b.seg(10, 6), 4, { at: [x, y + i * 0.024, z], mat: 'rope' }); };

    if (p.type === 'rope') {
      const sag = min(p.sag, l * 0.14), D = bow(l, 0, -sag), t = 0.04, z = w / 2 - 0.075, xp = l / 2 - 0.08, n = max(6, round(l * [1, 1.8, 3][b.detail]));
      boards(b, D, l, w, { size: p.board + 0.03, gap: 0.035, t, broken: p.broken, loose: 4, nails: p.nails ? 0.13 : 0 });
      const top = rh * 1.02, hand = x => lerp(D(x) + rh * 0.86, top, (2 * x / l) ** 2);
      for (const s of [1, -1]) {
        rope(steps(-xp, xp, n).map(x => [x, D(x) - t - 0.016, s * (w / 2 - 0.13)]), 0.02);
        rope(steps(-xp, xp, n).map(x => [x, hand(x), s * z]), 0.022);
        rope(steps(-xp, xp, n).map(x => [x, lerp(D(x), hand(x), 0.5), s * z]), 0.013);
        const c = max(2, round(l / 0.7)); for (let i = 1; i < c; i++) {
          const x = -l / 2 + l * i / c + q.sym(0.04) * b.wonk; rope([[x, D(x) - t - 0.016, s * (w / 2 - 0.13)], [x, D(x) - t / 2, s * (w / 2 + 0.004 - 0.012)], [x, hand(x), s * z]], 0.011);
          if (b.detail) b.ring(0.024, 0.011, b.seg(8, 5), 4, { at: [x, hand(x), s * z], rot: [0, 0, 90], mat: 'rope' });
        }
        for (const e of [1, -1]) {
          const lean = q.sym(2) * b.wonk; b.group([e * xp, 0, s * z], [0, 0, lean], () => { b.cyl(0.07, rh + 0.62, b.seg(10, 6), { at: [0, (rh + 0.62) / 2 - 0.45, 0], r2: 0.062, mat: 'beam', bev: 0.012, tint: q.sym(1) }); });
          if (b.detail) { wrap(e * xp, top - 0.03, s * z, 0.071, 3); wrap(e * xp, top * 0.5 - 0.02, s * z, 0.073, 2); }
        }
      }
      for (const e of [1, -1]) b.box(0.16, 0.12, w - 0.04, { at: [e * xp, -t - 0.075, 0], mat: 'beam', bev: 0.02, tint: q.sym(1) });
      finish(b, l); return;
    }

    const rise = min(p.rise, l * 0.15), D = bow(l, p.h, rise), n = cuts(b, l, rise), t = 0.045, bh = 0.17, zb = w / 2 - 0.14, m = w > 2 ? 3 : 2;
    for (let i = 0; i < m; i++) band(b, D, -l / 2, l / 2, n, -t - bh, -t + 0.002, 0.11, lerp(-zb, zb, i / (m - 1)), { mat: 'beam', bev: 0.014, tint: q.sym(1) });
    boards(b, D, l, w, { size: p.board, gap: 0.012, t, broken: p.broken, loose: 1.2, nails: p.nails ? 0.14 : 0 });

    if (p.rail !== 'none') {
      const s0 = 0.085, z = w / 2 - s0 / 2 - 0.004, c = max(1, round(l / 1.45)), X = steps(-l / 2 + s0 / 2 + 0.012, l / 2 - s0 / 2 - 0.012, c), solid = p.rail !== 'rope';
      for (const s of [1, -1]) {
        for (const x of X) post(x, D(x) - t - bh * 0.8, D(x) + rh - (solid ? 0.05 : -0.05), s * z, s0, 'rail');
        if (solid) band(b, D, -l / 2, l / 2, n, rh - 0.055, rh, 0.12, s * (w / 2 - 0.06), { mat: 'rail', bev: 0.014, tint: q.sym(1) });
        for (let i = 0; i < c; i++) {
          const x0 = X[i], x1 = X[i + 1], tie = (y0, y1, dz, wide) => { const a = D(x0) + y0, e = D(x1) + y1, L = hypot(x1 - x0, e - a); b.plank(L, wide, 0.03, { at: [(x0 + x1) / 2, (a + e) / 2, s * z + dz], rot: [0, 0, atan2(e - a, x1 - x0) / RAD], mat: 'rail', both: true, wonk: 0.5 }); };
          if (p.rail === 'cross') { const y1 = rh - 0.09; tie(0.09, y1, 0.016, 0.065); tie(y1, 0.09, -0.016, 0.065); }
          if (p.rail === 'rails') { const k = max(1, round(rh / 0.4)); for (let j = 1; j <= k; j++) tie(rh * j / (k + 1), rh * j / (k + 1), 0, 0.09); }
          if (p.rail === 'rope') for (const y of [rh - 0.04, rh * 0.5]) { const g = 0.07 + q.next() * 0.06 * b.wonk, k = [4, 6, 10][b.detail]; rope(steps(0, 1, k).map(f => [lerp(x0, x1, f), lerp(D(x0), D(x1), f) + y - g * 4 * f * (1 - f), s * z]), 0.019); }
        }
        if (p.rail === 'rope' && b.detail) for (const x of X) for (const y of [rh - 0.052, rh * 0.5 - 0.012]) b.box(s0 + 0.024, 0.05, s0 + 0.012, { at: [x, D(x) + y, s * (z - 0.004)], mat: 'rope', bev: 0.012 });
      }
    }

    for (const x of stands(p.legs, l, 0.14)) {
      const y = D(x) - t - bh, z = w / 2 - 0.14; if (y < 0.08) continue;
      b.box(0.14, 0.1, w - 0.03, { at: [x, y - 0.045, 0], mat: 'beam', bev: 0.016, tint: q.sym(1) }); if (y < 0.22) continue;
      for (const s of [1, -1]) post(x, 0, y - 0.09, s * z, 0.13, 'beam');
      const y0 = 0.12, y1 = y - 0.16, k = max(1, round((y1 - y0) / max(1, w * 0.9))); if (y1 - y0 > 0.3) for (let i = 0; i < k; i++) {
        const a = lerp(y0, y1, i / k), e = lerp(y0, y1, (i + 1) / k);
        for (const s of [1, -1]) bar(b, [x + s * 0.075, a, -s * (z + 0.03)], [x + s * 0.075, e, s * (z + 0.03)], 0.09, 0.032, { across: true, mat: 'beam', bev: 0.007, tint: q.sym(1) });
      }
    }
    finish(b, l);
  }
});

/* ---------- stone ---------- */
prop({
  id: 'stonebridge', name: 'Stone bridge', cat: 'Bridges', style: { wonk: 0.5, tint: 0.8, grad: 0.5, edge: 0.4 },
  params: [...SIZE(7, 2.2), R('h', 'Height', 0.8, 5, 0.1, 1.9, 'm'), R('hump', 'Hump', 0, 1, 0.05, 0.6), R('arches', 'Arches', 1, 5, 1, 1), when(T('points', 'Pointed piers', true), p => p.arches > 1),
    S('side', 'Side walls', { wall: 'Low wall', castle: 'Battlements', none: 'None' }, 'wall'), when(R('sh', 'Side wall height', 0.2, 1.2, 0.05, 0.5, 'm'), p => p.side !== 'none'), when(T('pillars', 'End pillars', true), p => p.side !== 'none'), when(R('broken', 'Broken walls', 0, 1, 0.05, 0), p => p.side !== 'none'),
    S('pave', 'Paving', { cobble: 'Cobbles', slab: 'Slabs' }, 'cobble'), R('block', 'Stone size', 0.7, 2, 0.1, 1.1), T('moss', 'Moss', true)],
  colors: { stone: ['Stones', '#a09e96', 0.95], stone2: ['Second stone', '#8b8780', 0.95], arch: ['Arch stones', '#bab5a8', 0.95], cap: ['Ledge and caps', '#b3aea2', 0.95], pave: ['Paving', '#8f8b84', 0.95], mortar: ['Gaps', '#5f5b55', 1], moss: ['Moss', '#7fa443', 0.95] },
  make(b, p) {
    const { l, w, h } = p, k = b.wonk, B = p.block, q = b.fork(1), end = max(min(h, 0.6), h - min(h * 0.6, l * 0.15) * p.hump), C = bow(l, end, h - end);
    const ledge = 0.2, wb = w - 0.08, mat = f => f.chance(0.32) ? 'stone2' : 'stone', side = p.side !== 'none', pt = clamp(0.1 + 0.05 * w, 0.15, 0.24), ps = pt * 1.25, g = 0.007;

    if (!b.detail) b.soft = 0; // low detail: square stones

    // Arches share one springing height ys. Each is an ellipse as tall as the deck above it allows.
    const ring = min(0.24 * sqrt(B), end * 0.3), pier = max(0.45, ring * 2 + 0.06), foot = max(ring + 0.12, l * 0.06), n = max(1, min(p.arches, floor((l - foot * 2 + pier) / (0.75 + pier)))), a = (l - foot * 2 - pier * (n - 1)) / n / 2;
    const mid = Array.from({ length: n }, (_, i) => -l / 2 + foot + a + i * (a * 2 + pier));
    const tall = ys => mid.map(c => { let m = 1e9; for (let i = -9; i <= 9; i++) { const f = i / 10; m = min(m, (C(c + f * (a + ring)) - ledge - ys) / sqrt(1 - f * f)); } return m - ring; });
    let ys = min(...tall(0)) - a; if (ys < 0.2) ys = 0; const rises = tall(ys);
    const under = (x, o) => { for (let i = 0; i < n; i++) { const f = (x - mid[i]) / (a + o); if (abs(f) < 1) return ys + (rises[i] + o) * sqrt(1 - f * f); } return -1; };

    // Core that shows between the stones.
    const core = [[-l / 2 + 0.008, 0]], top = steps(-l / 2 + 0.008, l / 2 - 0.008, max(8, round(l * 2)));
    for (let i = 0; i < n; i++) {
      const c = mid[i], A = a + ring / 2, H = rises[i] + ring / 2, m = [8, 12, 18][b.detail]; if (ys) core.push([c - a - 0.03, 0], [c - a - 0.03, ys]);
      for (let j = 0; j <= m; j++) { const t = PI * (1 - j / m); core.push([c + cos(t) * A, ys + sin(t) * H]); } if (ys) core.push([c + a + 0.03, ys], [c + a + 0.03, 0]);
    }
    core.push([l / 2 - 0.008, 0], ...top.reverse().map(x => [x, C(x) - 0.05])); b.extrude(core, wb - 0.05, { mat: 'mortar', bev: 0 });

    // One wall stone: the part of a rectangle that lies above the arches and under the ledge.
    const stone = (x0, x1, y0, y1, arch) => {
      const f = b.fork(), m = arch ? 12 : 4, tint = f.sym(1), M = mat(f), deep = wb * (1 + f.sym(0.012) * k), dz = f.sym(0.008) * k; let run = [];
      const flush = () => {
        if (run.length > 1) {
          const lo = run.map(r => [r[0], r[1]]), hi = run.map(r => [r[0], r[2]]).reverse(); let O = lo.concat(hi);
          O = O.filter((v, i) => { const u = O[(i + 1) % O.length]; return hypot(v[0] - u[0], v[1] - u[1]) > 0.004; });
          for (let again = true; again && O.length > 3;) { again = false; for (let i = 0; i < O.length; i++) { const u = O[(i + O.length - 1) % O.length], v = O[i], e = O[(i + 1) % O.length], cr = (v[0] - u[0]) * (e[1] - v[1]) - (v[1] - u[1]) * (e[0] - v[0]); if (abs(cr) < 0.012 * hypot(e[0] - u[0], e[1] - u[1])) { O.splice(i, 1); again = true; break; } } }
          let area = 0; O.forEach((v, i) => { const u = O[(i + 1) % O.length]; area += (v[0] * u[1] - u[0] * v[1]) / 2; });
          if (O.length > 2 && area > 0.004) {
            const parts = abs(x0) > l / 2 - 0.02 || abs(x1) > l / 2 - 0.02 ? max(1, round(w / 0.9)) : 1, off = parts > 1 ? f.sym(0.26) : 0; // ends show their depth, so they get joints
            const Z = steps(-deep / 2, deep / 2, parts).map((z, i) => i % parts ? z + off * deep / parts : z);
            for (let i = 0; i < parts; i++) b.extrude(O, Z[i + 1] - Z[i] - (parts > 1 ? g : 0), { at: [0, 0, dz + (Z[i] + Z[i + 1]) / 2], mat: M, tint: parts > 1 ? f.sym(1) : tint, bev: min(0.02 * B, sqrt(area) * 0.12), smooth: 45 });
          }
        }
        run = [];
      };
      for (const x of steps(x0 + g, x1 - g, m)) { const lo = max(y0 + g, arch ? under(x, ring * 0.5) : -1), hi = min(y1 - g, C(x) - ledge + 0.03); if (hi - lo > 0.012) run.push([x, lo, hi]); else flush(); }
      flush();
    };
    /* A course of stones from x0 to x1 with staggered joints. */
    const course = (x0, x1, y0, y1, odd, arch) => { const m = max(1, round((x1 - x0) / (0.5 * B))), s = (x1 - x0) / m, J = [x0]; for (let i = odd ? 0.5 : 1; i < m; i++) J.push(x0 + s * (i + q.sym(0.14) * k)); J.push(x1); for (let i = 1; i < J.length; i++) stone(J[i - 1], J[i], y0, y1, arch); };
    if (ys) { const r = max(1, round(ys / (0.27 * B))), H = ys / r, E = [-l / 2, ...mid.flatMap(c => [c - a, c + a]), l / 2]; for (let i = 0; i < r; i++) for (let j = 0; j < E.length; j += 2) course(E[j], E[j + 1], H * i, H * (i + 1), i % 2 && E[j + 1] - E[j] > 0.4 * B, false); }
    { const r = max(1, round((h - ledge - ys) / (0.27 * B))), H = (h - ledge + 0.03 - ys) / r; for (let i = 0; i < r; i++) course(-l / 2, l / 2, ys + H * i, ys + H * (i + 1), i % 2, true); }

    // Arch rings: wedge stones of equal length along the curve, with a larger keystone.
    mid.forEach((c, i) => {
      const H = rises[i], N = 80, P = steps(PI, 0, N).map(t => [cos(t) * a, sin(t) * H, t]), S0 = [0]; for (let j = 1; j <= N; j++) S0.push(S0[j - 1] + hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]));
      const m = max(5, round(S0[N] / (0.27 * B) / 2) * 2 + 1), nz = max(1, round(w / 1.1)), deep = w - 0.03;
      const at = s => { let j = 1; while (j < N && S0[j] < s) j++; const t = lerp(P[j - 1][2], P[j][2], clamp((s - S0[j - 1]) / (S0[j] - S0[j - 1]), 0, 1)), nx = cos(t) * H, ny = sin(t) * a, L = hypot(nx, ny); return [cos(t) * a, sin(t) * H, nx / L, ny / L]; };
      for (let j = 0; j < m; j++) {
        const key = j === (m - 1) / 2, L = S0[N] / m, u = at(L * j + g * 0.7), v = at(L * (j + 1) - g * 0.7), f = b.fork(), o = ring + (key ? 0.03 : f.sym(0.012) * k), d = key ? -0.03 : 0, pt2 = (r, e) => [c + r[0] + r[2] * e, ys + r[1] + r[3] * e], O = [pt2(v, d), pt2(v, o), pt2(u, o), pt2(u, d)];
        for (let z = 0; z < nz; z++) b.extrude(O, deep / nz - (nz > 1 ? g : 0) + (key && nz === 1 ? 0.014 : 0), { at: [0, 0, -deep / 2 + deep / nz * (z + 0.5)], mat: key ? 'cap' : 'arch', tint: f.sym(1), bev: 0.018, smooth: 45 });
      }
    });

    // Pointed piers that split the water, on both sides.
    if (p.points && n > 1) for (let i = 1; i < n; i++) {
      const x = (mid[i - 1] + mid[i]) / 2, hw = pier / 2 + 0.03, out = pier * 0.62, H = max(ys, min(rises[i - 1], rises[i]) * 0.4), r = max(1, round(H / (0.27 * B)));
      for (const s of [0, 180]) b.group([x, 0, 0], [0, s, 0], () => {
        for (let j = 0; j < r; j++) { const f = b.fork(); b.extrude([[-hw, -wb / 2 - out * 0.12], [-hw, -wb / 2 + 0.06], [hw, -wb / 2 + 0.06], [hw, -wb / 2 - out * 0.12], [0, -wb / 2 - out]].reverse(), H / r - g * 2, { at: [0, H / r * (j + 0.5), 0], rot: [-90, 0, 0], mat: mat(f), tint: f.sym(1), bev: 0.016 }); }
        const e = hw + 0.03, z = wb / 2 + out + 0.04, y = H - g, t = 0.07, zi = wb / 2 - 0.03, up = 0.3;
        b.push([[-e, y, zi], [e, y, zi], [e, y, zi + out * 0.2], [0, y, z], [-e, y, zi + out * 0.2], [-e, y + t, zi], [e, y + t, zi], [e, y + t, zi + out * 0.2], [0, y + t, z], [-e, y + t, zi + out * 0.2], [0, y + t + up, zi]],
          [{ v: [0, 1, 2, 3, 4] }, { v: [1, 0, 5, 10, 6] }, { v: [1, 6, 7, 2] }, { v: [2, 7, 8, 3] }, { v: [3, 8, 9, 4] }, { v: [4, 9, 5, 0] }, { v: [6, 10, 7] }, { v: [7, 10, 8] }, { v: [8, 10, 9] }, { v: [9, 10, 5] }], { mat: 'cap', smooth: 20 });
      });
    }

    /* Stone that follows the deck curve, from offset lo to hi. */
    const strip = (x0, x1, lo, hi, deep, z, o) => b.extrude([[x0, C(x0) + lo], [x1, C(x1) + lo], [x1, C(x1) + hi], [x0, C(x0) + hi]], deep, Object.assign({ at: [0, 0, z], smooth: 45 }, o));
    /* Ledge under the deck, then the paving. */
    { const m = max(3, round(l / (0.6 * B))), s = l / m; for (let i = 0; i < m; i++) { const f = b.fork(), x = -l / 2 + s * i; strip(x + (i ? g : 0), x + s - (i < m - 1 ? g : 0), -ledge, -0.05, w, 0, { mat: 'cap', tint: f.sym(0.8), bev: 0.022 }); } }
    const inner = side ? w - pt * 2 - 0.07 : w - 0.03, size = (p.pave === 'slab' ? 0.55 : 0.32) * sqrt(B), nx = max(4, round(l / size)), dx = l / nx;
    for (let i = 0; i < nx; i++) {
      const x = -l / 2 + dx * (i + 0.5), m = max(1, round(inner / (size * (p.pave === 'slab' ? 1.15 : 1)))), odd = i % 2 && m > 1, Z = [-inner / 2]; for (let j = odd ? 0.5 : 1; j < m; j++) Z.push(-inner / 2 + inner / m * (j + q.sym(0.12) * k)); Z.push(inner / 2);
      b.group([x, C(x), 0], [0, 0, slope(C, x)], () => { for (let j = 1; j < Z.length; j++) { const f = b.fork(), d = Z[j] - Z[j - 1]; b.box(dx - 0.014, d - 0.014, 0.09, { at: [0, -0.045 + f.sym(0.007) * k, (Z[j] + Z[j - 1]) / 2], rot: [-90, 0, 0], mat: 'pave', tint: f.sym(1), bev: p.pave === 'slab' ? 0.012 : 0.026, back: false }); } });
    }

    // Side walls
    const spots = [];
    if (side) {
      const castle = p.side === 'castle', x9 = l / 2 - (p.pillars ? ps * 0.9 : 0), z = w / 2 - pt / 2 - 0.02, cap = 0.08, H = max(0.1, p.sh - cap), rows = max(1, round(H / (0.24 * B))), rh = H / rows, m = max(2, round(x9 * 2 / (0.44 * B))), s = x9 * 2 / m;
      for (const e of [1, -1]) {
        const lim = x => rows * (1 - p.broken * 1.15 * clamp(0.55 + PS.noise(x * 0.9 + 7, 0, e * 9, b.seed) * 0.9, 0, 1)), top = [];
        for (let r = 0; r < rows; r++) {
          const J = [-x9]; for (let i = r % 2 ? 0.5 : 1; i < m; i++) J.push(-x9 + s * (i + q.sym(0.13) * k)); J.push(x9);
          for (let i = 1; i < J.length; i++) {
            const x0 = J[i - 1], x1 = J[i], f = b.fork(), M = mat(f), tint = f.sym(1), dz = f.sym(0.008) * k; if (p.broken && r + 0.5 > lim((x0 + x1) / 2)) continue;
            strip(x0 + g, x1 - g, -0.055 + (r ? rh * r + 0.055 + g : 0), rh * (r + 1) - g, pt, e * z + dz, { mat: M, tint, bev: 0.018 });
            strip(x0 + 0.02, x1 - 0.02, max(-0.05, rh * (r - 0.3)), rh * (r + 1) - 0.03, pt - 0.05, e * z, { mat: 'mortar', bev: 0 });
          }
        }
        const whole = x => !p.broken || rows - 0.5 <= lim(x), cm = max(2, round(x9 * 2 / (0.62 * B))), cs = x9 * 2 / cm;
        for (let i = 0; i < cm; i++) { const f = b.fork(), x = -x9 + cs * i, tint = f.sym(1); if (!whole(x + cs * 0.15) || !whole(x + cs * 0.5) || !whole(x + cs * 0.85)) continue; strip(x + g, x + cs - g, H - 0.004, H + cap, pt + 0.04, e * z, { mat: 'cap', tint, bev: 0.018 }); top.push([x + cs / 2, cs]); }
        if (castle) { const c = max(2, round(x9 * 2 / 0.75)), cw = x9 * 2 / c; for (let i = 0; i < c; i++) { const x = -x9 + cw * (i + 0.5), f = b.fork(), tint = f.sym(1); if (!whole(x) || !whole(x - cw * 0.3) || !whole(x + cw * 0.3)) continue; strip(x - cw * 0.29, x + cw * 0.29, H + cap - 0.01, H + cap + 0.26, pt, e * z, { mat: 'stone', tint, bev: 0.022 }); strip(x - cw * 0.33, x + cw * 0.33, H + cap + 0.255, H + cap + 0.31, pt + 0.04, e * z, { mat: 'cap', tint: -tint, bev: 0.014 }); } }
        else for (const [x, c] of top) spots.push([x, C(x) + H + cap, e * z, c, pt]);
        if (p.pillars) for (const f of [1, -1]) { const x = f * (l / 2 - ps * 0.62); b.group([x, C(x) - 0.12, e * (w / 2 - ps * 0.62)], null, () => PS.pillar(b, ps, H + cap + 0.12 + (castle ? 0.36 : 0.1), { mat: 'stone' })); }
      }
    }
    if (p.moss) {
      for (const [x, y, z, c, d] of spots) if (q.chance(0.3)) { const L = c * q.range(0.35, 0.7), sl = slope(C, x); b.pillow(L, 0.055, d * q.range(0.6, 0.95), 2 + b.detail, { at: [x + q.sym(c * 0.12), y + 0.004, z], rot: [0, 0, sl], round: 0.5, mat: 'moss', tint: q.sym(1), fn: v => { v[1] += PS.noise(v[0] * 11, v[2] * 11, x, 5) * 0.01; } }); }
      const c = round(l * 0.9); for (let i = 0; i < c; i++) { const x = q.sym(l / 2 - 0.25), s = q.chance(0.5) ? 1 : -1, L = q.range(0.12, 0.34); b.pillow(L, 0.05, 0.09, 2 + b.detail, { at: [x, C(x) - 0.052, s * (w / 2 - 0.045)], rot: [0, 0, slope(C, x)], round: 0.55, mat: 'moss', tint: q.sym(1) }); }
    }
  }
});
})();
