/* Bridges: metal, wooden, stone, concrete. They run along x and end exactly at their length, so copies line up end to end.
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

/* ---------- concrete ---------- */
/* Solid along x through the points X. prof(x) lists its cross-section as [z, y, edge?], in either direction; every x must
 * give the same number of points. slot(j) picks the color of the side that starts at point j. */
const along = (b, X, prof, o) => {
  let R = X.map(prof); const n = R[0].length, id = Array.from({ length: n }, (_, j) => j); let area = 0; R[0].forEach((p, j) => { const q = R[0][(j + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; });
  if (area > 0) { R = R.map(r => r.slice().reverse()); id.forEach((_, j) => { id[j] = (2 * n - 2 - j) % n; }); }
  const V = R.flatMap((r, i) => r.map(p => [X[i], p[1], p[0]])), F = [], P = X.map(prof)[0];
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = i * n, c = a + n; F.push({ v: [a + j, a + k, c + k, c + j], s: o.slot && o.slot(id[j]), e: P[id[j]][2] === 1 ? 1 : 0 }); }
  F.push({ v: id.map((_, j) => n - 1 - j), s: o.end }, { v: id.map((_, j) => (X.length - 1) * n + j), s: o.end });
  return b.push(V, F, Object.assign({ smooth: 30 }, o));
};
/* Uneven round outline for potholes and broken-off patches. */
const blot = (q, rx, ry, n) => Array.from({ length: n }, (_, i) => { const t = 2 * PI * i / n, r = q.range(0.72, 1.05); return [cos(t) * rx * r, sin(t) * ry * r]; });

const CONCRETE = { beam: 'Girders', box: 'Box girder', arch: 'Arch', slab: 'Footbridge' };
prop({
  id: 'concretebridge', name: 'Concrete bridge', cat: 'Bridges', style: { wonk: 0.3, wear: 0.3, grad: 0.35, edge: 0.4, tint: 0.4 },
  params: [S('type', 'Type', CONCRETE, 'beam'), R('l', 'Length', 4, 40, 0.5, 18, 'm'), R('w', 'Width', 1.5, 12, 0.1, 7, 'm'), R('h', 'Deck height', 1, 14, 0.1, 4.6, 'm'), R('rise', 'Curve up', 0, 2, 0.05, 0, 'm'),
    when(R('haunch', 'Deeper at piers', 0, 1, 0.05, 0.6), p => p.type === 'box' && p.piers > 0), when(R('piers', 'Piers', 0, 6, 1, 1), p => p.type !== 'arch'), when(S('pier', 'Pier shape', { hammer: 'T-shaped', columns: 'Columns', wall: 'Wall' }, 'hammer'), p => p.type !== 'arch' && p.piers > 0), T('abut', 'End walls', true),
    S('side', 'Sides', { barrier: 'Road barrier', panel: 'Panel wall', baluster: 'Balusters', rail: 'Steel railing', none: 'None' }, 'barrier'), when(R('sh', 'Side height', 0.4, 1.5, 0.05, 0.9, 'm'), p => p.side !== 'none'),
    S('road', 'Surface', { asphalt: 'Asphalt', slab: 'Concrete' }, 'asphalt'), when(S('lines', 'Road lines', { dash: 'Dashed', solid: 'Double', none: 'None' }, 'dash'), p => p.w >= 4), when(T('walk', 'Sidewalks', true), p => p.w >= 4),
    when(T('pipes', 'Drain pipes', true), p => p.type !== 'arch' && p.piers > 0), T('stains', 'Water stains', true), R('damage', 'Damage', 0, 1, 0.05, 0)],
  colors: { deck: ['Deck and girders', '#b9b6ab', 0.95], pier: ['Piers and end walls', '#a9a69b', 0.95], side: ['Sides', '#c6c3b8', 0.9], road: ['Road', '#565a5e', 0.95], walk: ['Sidewalks', '#a4a299', 0.95], paint: ['Road lines', '#eeeade', 0.7], joint: ['Joints', '#6b6961', 1], stain: ['Water stains', '#97948a', 1], steel: ['Steel', '#6f7f88', 0.45, 0.6], pad: ['Bearings', '#33373a', 0.8], inner: ['Broken concrete', '#8d877b', 1], rebar: ['Steel bars', '#8a4f36', 0.7, 0.4] },
  looks: { type: {
    box: { params: { l: 32, w: 8, h: 7.5, piers: 2, pier: 'wall', side: 'rail', sh: 1.05 } },
    arch: { params: { l: 24, w: 6, h: 7, side: 'baluster', sh: 0.95 }, colors: { deck: '#c2bba9', pier: '#b0a996', side: '#cdc6b4', stain: '#9f9886' } },
    slab: { params: { l: 11, w: 2.4, h: 2.8, piers: 2, pier: 'columns', side: 'rail', sh: 1.05, road: 'slab' } }
  } },
  make(b, p) {
    const { l, w, h, type, sh, damage } = p, d = b.detail, q = b.fork(1), W = w / 2, wide = w >= 4, rise = min(p.rise, l * 0.1), arch = type === 'arch';
    // The deck is straight inside a bay and bends only where bays meet, so flat marks always lie on it.
    const m = max(2, round(l / 2.3)), bay = l / m, N = steps(-l / 2, l / 2, m), C = bow(l, h, rise), D = x => { const i = clamp(floor((x + l / 2) / bay), 0, m - 1); return lerp(C(N[i]), C(N[i + 1]), (x - N[i]) / bay); };
    const span = (x0, x1) => [x0, ...(rise ? N.filter(x => x > x0 + 0.01 && x < x1 - 0.01) : []), x1], cut = (P, c) => d && b.bev(c) > 1e-4 ? PS.chamfer(P, b.bev(c), true) : P;
    /* Cross-section P, with heights measured from the deck, from x0 to x1. */
    const beam = (x0, x1, P, o) => { const Q = cut(P, o.bev || 0); return along(b, span(x0, x1), x => Q.map(v => [v[0], D(x) + v[1], v[2]]), o); };
    const rect = (z0, z1, y0, y1) => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];

    // Piers. Without end walls they are spread so that copies placed end to end keep the same spacing.
    const np = arch ? 0 : p.piers, PX = Array.from({ length: np }, (_, i) => p.abut ? -l / 2 + l * (i + 1) / (np + 1) : -l / 2 + l * (i + 0.5) / np), reach = np ? l / (p.abut ? np + 1 : np) : l;
    const at = p.abut ? min(0.9, l * 0.12) : 0, back = at * 0.35, ends = l / 2 - back;

    // Deck
    const top = -0.045, ts = type === 'slab' ? clamp(reach / 20, 0.24, 0.6) : 0.24, lip = type === 'slab' ? min(0.2, ts) : 0.4, under = type === 'box' ? 0.4 : ts;
    const half = type === 'slab' ? [[W, top], [W, -lip], [W * 0.62, -ts - 0.02]] : type === 'box' ? [[W, top], [W, -0.27], [W * 0.62, -under]] : [[W, top], [W, -lip], [W - 0.26, -lip], [W - 0.32, -ts]];
    beam(-l / 2, l / 2, half.concat(half.slice().reverse().map(v => [-v[0], v[1]])), { mat: 'deck', bev: 0.025 });

    // What carries the deck. U is the depth of its underside below the road.
    const room = max(0.1, (h - under) * 0.42); let U = () => under, hold = W * 0.6; const outer = [];
    if (type === 'beam') {
      const gh = min(clamp(reach / 15, 0.45, 1.5), room), n = clamp(round(w / 1.8), 2, 7), zg = W - min(0.75, w * 0.17), tw = 0.1, f = 0.22, ZG = steps(-zg, zg, n - 1), E = [-ends, ...PX, ends]; U = () => under + gh; hold = zg + f;
      for (let i = 1; i < E.length; i++) for (const z of ZG) beam(E[i - 1] + 0.025, E[i] - 0.025, [[z - f, -under - gh], [z + f, -under - gh], [z + f, -under - gh * 0.78], [z + tw, -under - gh * 0.62], [z + tw, -under - gh * 0.16], [z + f * 0.85, -under + 0.02], [z - f * 0.85, -under + 0.02], [z - tw, -under - gh * 0.16], [z - tw, -under - gh * 0.62], [z - f, -under - gh * 0.78]], { mat: 'deck', tint: q.sym(1), bev: 0.018 });
      const tie = max(1, round(reach / 5)); for (let i = 1; i < E.length; i++) for (let j = 0; j <= tie; j++) { const x = lerp(E[i - 1] + 0.18, E[i] - 0.18, j / tie); b.box(0.2, gh * 0.7, zg * 2, { at: [x, D(x) - under - gh * 0.36, 0], mat: 'deck', tint: -0.6, bev: 0 }); }
      outer.push(...[1, -1].map(s => [s, zg + tw, under + gh * 0.4, gh * 0.4]));
    }
    if (type === 'box') {
      const g0 = min(clamp(reach / 20, 0.6, 1.6), room * 0.7), deep = x => { let k = 0; for (const c of PX) k = max(k, 1 - abs(x - c) / (reach / 2)); return min(room, g0 * (1 + p.haunch * 1.3 * k * k)); }, zt = W * 0.62, zb = W * 0.44; U = x => under + deep(x); hold = zb;
      const X = [...new Set([-ends, ends, ...PX, ...(rise ? N : []), ...PX.flatMap(c => steps(c - reach / 2, c + reach / 2, [8, 14, 24][d]))].filter(x => abs(x) <= ends).map(x => +x.toFixed(4)))].sort((a, c) => a - c);
      along(b, X.filter((x, i) => !i || x - X[i - 1] > 0.02), x => { const y = D(x), u = y - U(x), c = b.bev(0.05); return [[-zb + c, u], [zb - c, u], [zb, u + c], [zt, y - under + 0.05], [-zt, y - under + 0.05], [-zb, u + c]]; }, { mat: 'deck', smooth: 25 });
    }

    /* Marks on an upright face: local z = 0 is the surface, y runs from 0 to fh. */
    const marks = (fw, fh, busy) => {
      if (fw < 0.15 || fh < 0.25) return;
      if (d) { const r = max(1, round(fh / 1.2)), c = max(1, round(fw / 1.5)); for (let i = 1; i < r; i++) PS.quad(b, fw, 0.014, { at: [0, fh * i / r, 0.005], mat: 'joint' }); for (let i = 1; i < c; i++) PS.quad(b, 0.014, fh, { at: [-fw / 2 + fw * i / c, fh / 2, 0.005], mat: 'joint' });
        if (fw / c > 0.5 && fh / r > 0.5) for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) for (const [u, v] of [[0.22, 0.25], [0.78, 0.25], [0.22, 0.75], [0.78, 0.75]]) b.decal(PS.circle(0.022, 6), { at: [-fw / 2 + fw * (j + u) / c, fh * (i + v) / r, 0.006], mat: 'joint' }); }
      if (p.stains) for (let i = 0, c = round(fw * [0.8, 1.6, 2.4][d]); i < c; i++) { const x = q.sym(fw / 2 - 0.12), L = fh * q.range(0.2, 0.75), a = q.range(0.03, 0.1); b.decal([[-a, 0], [-a * 0.75, -L * 0.45], [-a * 0.1, -L], [a * 0.25, -L * 0.8], [a * 0.6, -L * 0.4], [a, 0]], { at: [x, fh - 0.01, 0.003], mat: 'stain' }); }
      if (d) for (let i = 0, c = 1 + round(b.wear * 2 + damage * 3); i < c; i++) { const L = min(fw, fh) * q.range(0.12, 0.3), g = 0.011; b.crack([[0, L / 2], [-g * 2, L * 0.12], [g * 1.5, -L * 0.1], [0, -L / 2], [g * 3.4, -L * 0.08], [0, L * 0.13]], { at: [q.sym(fw / 2 - 0.15), fh * q.range(0.25, 0.85), 0.008], rot: [0, 0, q.sym(40)], mat: 'joint' }); }
      if (!busy) for (let i = 0, c = round(damage * (1 + fw * fh * 0.14)); i < c; i++) patch(q.sym(max(0, fw / 2 - 0.5)), fh * q.range(0.25, 0.8), min(0.5, fw * 0.3) * q.range(0.6, 1), min(0.42, fh * 0.3) * q.range(0.6, 1));
    };
    /* Broken-off patch with bare steel bars. */
    const patch = (x, y, rx, ry) => b.group([x, y, 0], null, () => {
      const O = blot(q, rx, ry, [7, 9, 13][d]); b.decal(O, { at: [0, 0, 0.01], mat: 'inner' }); b.decal(O.map(v => [v[0] * 0.8 + 0.01, v[1] * 0.78 - 0.01]), { at: [0, 0, 0.014], mat: 'joint' });
      const bars = (n, L, up) => { for (let i = 0; i < n; i++) { const t = n > 1 ? lerp(-0.42, 0.42, i / (n - 1)) : 0, k = L * sqrt(1 - t * t * 1.4) * 0.74; b.box(up ? 0.018 : k * 2, up ? k * 2 : 0.018, 0.018, { at: up ? [t * rx * 1.3, 0, 0.016] : [0, t * ry * 1.3, 0.024], mat: 'rebar', bev: 0 }); } }; bars(max(2, round(rx / 0.14)), ry, true); bars(max(1, round(ry / 0.16)), rx, false);
    });

    // Piers: cap, shaft and footing, with bearings under the girders.
    const cx = clamp(0.45 + w * 0.05, 0.5, 1.05);
    for (const x of PX) {
      const y1 = D(x) - U(x) - (type === 'slab' ? -0.01 : 0.07), cap = min(clamp(w * 0.09, 0.28, 0.85), y1 * 0.4), hw = max(0.25, min(W - 0.2, hold + 0.12)), foot = min(0.35, y1 * 0.2); if (y1 < 0.25) continue;
      if (type !== 'slab') for (const z of type === 'box' ? [hold * 0.7, -hold * 0.7] : steps(-hold + 0.22, hold - 0.22, clamp(round(w / 1.8), 2, 7) - 1)) b.box(cx * 0.72, 0.09, 0.34, { at: [x, y1 + 0.035, z], mat: 'pad', bev: 0 });
      let face = hw, sx = cx, pipe = hw * 0.5;
      if (p.pier === 'hammer') {
        const s = max(0.22, hw * 0.42), yk = max(foot, y1 - cap * 2.1); face = s; pipe = s * 0.6;
        b.group([x, 0, 0], [0, 90, 0], () => b.extrude([[-s, 0], [s, 0], [s, yk], [hw, y1 - cap * 0.75], [hw, y1], [-hw, y1], [-hw, y1 - cap * 0.75], [-s, yk]], cx, { mat: 'pier', tint: q.sym(1), bev: 0.035, smooth: 25 }));
        for (const e of [1, -1]) b.group([x + e * cx / 2, foot, 0], [0, e * 90, 0], () => marks(s * 2 - 0.08, yk - foot));
        for (const e of [1, -1]) b.group([x, foot, e * s], [0, e > 0 ? 0 : 180, 0], () => marks(cx - 0.08, yk - foot, true));
        b.box(cx + 0.7, foot, s * 2 + 0.7, { at: [x, foot / 2, 0], mat: 'pier', tint: -0.6, bev: 0.03 });
      } else {
        b.box(cx, cap, hw * 2, { at: [x, y1 - cap / 2, 0], mat: 'pier', tint: q.sym(1), bev: 0.03 });
        if (p.pier === 'columns') {
          const n = max(hw < 0.5 ? 1 : 2, round(hw * 2 / 2.4)), r = clamp(cx * 0.36, 0.16, 0.36), zc = n > 1 ? hw - r - 0.08 : 0; sx = r * 2; pipe = n > 1 ? zc : 0;
          for (const z of n > 1 ? steps(-zc, zc, n - 1) : [0]) { b.cyl(r, y1 - cap + 0.02, b.seg(16, 8), { at: [x, (y1 - cap + 0.02) / 2, z], mat: 'pier', tint: q.sym(1), bev: 0 }); b.box(r * 2 + 0.4, foot, r * 2 + 0.4, { at: [x, foot / 2, z], mat: 'pier', tint: -0.6, bev: 0.03 }); if (d) for (let y = foot + 1.2; y < y1 - cap - 0.3; y += 1.2) b.cyl(r + 0.004, 0.018, b.seg(16, 8), { at: [x, y, z], mat: 'joint', bev: 0, caps: false, convex: false }); }
        } else {
          sx = cx * 0.8; face = max(0.2, hw - 0.12); pipe = face * 0.6; const o = sx * 0.3;
          b.extrude([[-sx / 2, -face + o], [-sx / 2 + o, -face], [sx / 2 - o, -face], [sx / 2, -face + o], [sx / 2, face - o], [sx / 2 - o, face], [-sx / 2 + o, face], [-sx / 2, face - o]], y1 - cap + 0.02, { at: [x, (y1 - cap + 0.02) / 2, 0], rot: [-90, 0, 0], mat: 'pier', tint: q.sym(1), bev: 0, smooth: 20, convex: true });
          for (const e of [1, -1]) b.group([x + e * sx / 2, foot, 0], [0, e * 90, 0], () => marks((face - o) * 2, y1 - cap - foot));
          b.box(sx + 0.7, foot, face * 2 + 0.6, { at: [x, foot / 2, 0], mat: 'pier', tint: -0.6, bev: 0.03 });
        }
      }
      if (p.pipes && y1 > 1) { // runs down in front of the cap, held by brackets
        const r = 0.055, X = x + cx / 2 + r + 0.03, n = b.seg(8, 6), yt = D(X) - under + 0.02; b.sweep([[X, yt, pipe], [X, foot + 0.32, pipe], [X + 0.05, foot + 0.17, pipe], [X + 0.2, foot + 0.1, pipe]], r, n, { mat: 'steel', open: false });
        for (let y = foot + 0.6; y < y1 - 0.1; y += 1.3) { const x0 = x + (y > y1 - cap ? cx : sx) / 2 - 0.02; b.box(X - x0 + r + 0.012, 0.045, r * 2 + 0.03, { at: [(x0 + X + r + 0.012) / 2, y, pipe], mat: 'steel', bev: 0, tint: -0.5 }); }
      }
    }

    // End walls: a seat for the girders, a wall behind it, and cheeks that close the sides.
    if (p.abut) for (const e of [1, -1]) {
      const x = e * (l / 2 - at / 2), Y = D(e * (l / 2 - at)), y1 = arch ? Y - under + 0.02 : Y - U(e * ends) - (type === 'slab' ? -0.02 : 0.07), z = W - 0.1, foot = min(0.35, h * 0.12); if (y1 < 0.1) continue;
      b.box(at, y1, z * 2, { at: [x, y1 / 2, 0], mat: 'pier', tint: q.sym(1), bev: 0.03 }); b.box(at + 0.3, foot, z * 2 + 0.1, { at: [e * (l / 2 - at / 2 - 0.15), foot / 2, 0], mat: 'pier', tint: -0.6, bev: 0.03 });
      if (!arch && type !== 'slab') { const yb = D(e * ends) - under + 0.02; b.box(back - 0.02, yb - y1 + 0.1, z * 2, { at: [e * (l / 2 - back / 2 + 0.01), (yb + y1 - 0.1) / 2, 0], mat: 'pier', bev: 0 }); for (const s of [1, -1]) b.box(at, yb - y1 + 0.1, 0.16, { at: [x, (yb + y1 - 0.1) / 2, s * (z - 0.08)], mat: 'pier', tint: 0.3, bev: 0.02 }); for (const c of type === 'box' ? [hold * 0.7, -hold * 0.7] : steps(-hold + 0.22, hold - 0.22, clamp(round(w / 1.8), 2, 7) - 1)) b.box((at - back) * 0.6, 0.09, 0.34, { at: [e * (l / 2 - back - (at - back) * 0.45), y1 + 0.035, c], mat: 'pad', bev: 0 }); }
      b.group([e * (l / 2 - at), foot, 0], [0, -e * 90, 0], () => marks(z * 2 - 0.1, y1 - foot, arch)); for (const s of [1, -1]) b.group([x, foot, s * z], [0, s > 0 ? 0 : 180, 0], () => marks(at - 0.08, y1 - foot, true));
    }

    // Open arch: ribs, columns up to the deck, and struts between the ribs.
    if (arch) {
      const a = l / 2 - (at || 0.25), y0 = min(0.7, h * 0.12), rz = clamp(w * 0.09, 0.22, 0.75), nr = w > 9 ? 3 : 2, zr = W - 0.35 - rz / 2, ZR = steps(-zr, zr, nr - 1), thick = x => lerp(0.36, 0.62, (x / a) ** 2) * clamp(l / 22, 0.6, 1.4), yc = D(0) - ts - thick(0) / 2 + 0.03, H = max(0.1, yc - y0), A = x => y0 + H * (1 - (x / a) ** 2), tall = x => thick(x) / 2 * hypot(1, 2 * H * x / a / a);
      const X = steps(-a - (at ? 0.1 : 0), a + (at ? 0.1 : 0), [12, 22, 40][d]), low = x => max(0.02, A(x) - tall(x)); for (const z of ZR) { const Q = [[z - rz / 2, 0], [z + rz / 2, 0], [z + rz / 2, 1], [z - rz / 2, 1]], c = d ? b.bev(0.03) : 0; along(b, X, x => { const u = low(x), v = A(x) + tall(x); return c ? [[Q[0][0] + c, u], [Q[1][0] - c, u], [Q[1][0], u + c, 1], [Q[1][0], v - c, 1], [Q[1][0] - c, v], [Q[0][0] + c, v], [Q[0][0], v - c, 1], [Q[0][0], u + c, 1]] : Q.map(t => [t[0], t[1] ? v : u]); }, { mat: 'deck', tint: q.sym(1), smooth: 35 }); }
      for (const e of [1, -1]) b.box(at + 0.75, y0 + 0.3, w - 0.3, { at: [e * (l / 2 - (at + 0.75) / 2), (y0 + 0.3) / 2, 0], mat: 'pier', tint: -0.5, bev: 0.05 });
      const c = max(4, round(l / 2.4 / 2) * 2), bh = 0.3; for (let i = at ? 1 : 0; i <= (at ? c - 1 : c); i++) {
        const x = clamp(-l / 2 + l * i / c, -l / 2 + 0.2, l / 2 - 0.2), yt = D(x) - ts, foot = abs(x) < a ? A(x) + tall(x) * 0.6 : y0; if (yt - bh - (A(x) + tall(x)) < 0.12 && abs(x) < a) continue;
        b.box(0.32, bh + 0.02, zr * 2 + rz + 0.2, { at: [x, yt - bh / 2 + 0.01, 0], mat: 'deck', tint: -0.3, bev: 0.02 });
        for (const z of ZR) b.box(0.28, yt - bh - foot + 0.02, rz * 0.85, { at: [x, (yt - bh + foot + 0.02) / 2, z], mat: 'deck', tint: q.sym(1), bev: 0.02 });
        if (abs(x) < a && yt - A(x) > 1.2) b.box(0.24, min(0.32, tall(x) * 1.2), zr * 2, { at: [x, A(x), 0], mat: 'deck', tint: -0.4, bev: 0.02 });
      }
    }
    for (const [s, z, y, r] of outer) for (let i = 0, c = round(damage * l / 5); i < c; i++) { const x = q.sym(l / 2 - 1.4), n = N[floor((x + l / 2) / bay)] + bay / 2; if (PX.some(t => abs(t - n) < 0.7)) continue; b.group([n, D(n) - y, s * z], [0, s > 0 ? 0 : 180, 0], () => patch(0, 0, q.range(0.3, 0.6), r * 0.75)); }

    // Road and sidewalks
    const thickSide = { barrier: 0.4, panel: 0.26, baluster: 0.26, rail: 0.24, none: 0.16 }[p.side], zo = W - 0.04, zi = zo - thickSide, sw = wide && p.walk ? clamp(zi * 0.3, 0.55, 1.6) : 0, zr = zi - sw, mr = p.road === 'asphalt' ? 'road' : 'walk';
    beam(-l / 2, l / 2, rect(-zr - 0.02, zr + 0.02, top - 0.03, 0), { mat: mr });
    /* Flat strip on the road between x0 and x1 of one bay. */
    const flat = (x0, x1, z0, z1, y, mat) => b.push([[x0, D(x0 + 1e-6) + y, z0], [x0, D(x0 + 1e-6) + y, z1], [x1, D(x1 - 1e-6) + y, z1], [x1, D(x1 - 1e-6) + y, z0]], [{ v: [0, 1, 2, 3] }], { mat, over: true });
    if (sw) for (const s of [1, -1]) {
      const K = 0.15, zk = zr + 0.16; beam(-l / 2, l / 2, rect(s * zk, s * (zi + 0.02), top - 0.03, K - 0.008), { mat: 'walk' }); beam(-l / 2, l / 2, rect(s * zr, s * zk, top - 0.03, K), { mat: 'side', bev: 0.02 });
      if (d) for (let i = 0; i < m; i++) for (let j = 0, c = [1, 2, 4][d]; j < c; j++) { const x = N[i] + bay * (j + 0.5) / c; flat(x - 0.007, x + 0.007, min(s * zk, s * zi), max(s * zk, s * zi), K - 0.002, 'joint'); }
    }
    if (p.road === 'slab') for (let i = 0; i < m; i++) { const x = N[i] + bay / 2; flat(x - 0.01, x + 0.01, -zr, zr, 0.005, 'joint'); if (i) flat(N[i], N[i] + 0.02, -zr, zr, 0.005, 'joint'); }
    if (wide && p.lines !== 'none') for (let i = 0; i < m; i++) {
      const x = N[i], X = x + bay; if (p.lines === 'dash') flat(x + bay * 0.22, X - bay * 0.22, -0.06, 0.06, 0.006, 'paint'); else for (const s of [1, -1]) flat(x, X, s * 0.12 - 0.05, s * 0.12 + 0.05, 0.006, 'paint');
      if (zr > 2) for (const s of [1, -1]) flat(x, X, s * (zr - 0.24) - 0.05, s * (zr - 0.24) + 0.05, 0.006, 'paint');
    }
    // Steel joints across the road where the deck is split
    for (const x of [...PX, -l / 2 + 0.12, l / 2 - 0.12]) b.group([x, D(x), 0], [0, 0, slope(D, x)], () => { b.box(0.2, 0.03, zr * 2, { at: [0, -0.005, 0], mat: 'steel', bev: 0 }); PS.quad(b, 0.035, zr * 2, { at: [0, 0.013, 0], rot: [-90, 0, 0], mat: 'pad' }); });
    for (let i = 0; i < m; i++) { // cracks and potholes
      const x = N[i] + bay / 2; b.group([x, D(x), 0], [0, 0, slope(D, x)], () => {
        if (d && q.chance(0.3 + damage * 0.6)) { const L = q.range(0.5, 0.95) * min(bay, zr); b.crack([[0, L / 2], [-0.05, L * 0.14], [0.03, -L * 0.1], [0, -L / 2], [0.055, -L * 0.09], [-0.022, L * 0.15]], { at: [q.sym(bay * 0.16), 0.009, q.sym(zr * 0.5)], rot: [-90, q.range(0, 180), 0], mat: 'pad' }); }
        if (q.next() < damage * 0.6) { const r = min(0.55, zr * 0.35, bay * 0.3) * q.range(0.6, 1), O = blot(q, r, r * 0.75, [7, 10, 14][d]), at = [q.sym(bay * 0.12), 0, q.sym(zr - r * 1.1)]; b.decal(O, { at: [at[0], 0.011, at[2]], rot: [-90, 0, 0], mat: 'inner' }); b.decal(O.map(v => [v[0] * 0.78, v[1] * 0.76]), { at: [at[0], 0.015, at[2]], rot: [-90, 0, 0], mat: 'joint' }); for (let j = 0; j < 2 + d * 2; j++) { const c = q.range(0.03, 0.09), t = q.range(0, 6.28); b.box(c * 1.4, c, c, { at: [at[0] + cos(t) * r * 1.05, c * 0.4, at[2] + sin(t) * r * 0.8], rot: [q.sym(20), q.range(0, 360), q.sym(20)], mat: 'inner', tint: q.sym(1), bev: c * 0.2 }); } }
      });
    }

    // Sides, one bay at a time
    if (p.side !== 'none') for (const s of [1, -1]) {
      const f = b.fork(), bad = N.slice(1).map((_, i) => f.next() < damage * 0.55 && (i > 0 || damage > 0.6)), Z = v => v.map(t => [s * (zo - t[0]), t[1], t[2]]), y0 = top - 0.01, g = 0.008, cz = zo - thickSide / 2;
      /* Broken stump of a wall with bars sticking out. */
      const stump = (x0, x1, P, full) => {
        const n = [4, 6, 10][d], X = steps(x0, x1, n), K = X.map((_, i) => clamp((i === 0 || i === n ? 0.6 : 0.24) + f.sym(0.2), 0.08, 0.85)), k = x => K[X.indexOf(x)], Q = Z(P), hi = max(...P.map(v => v[1])); along(b, X, x => Q.map(v => [v[0], D(x) + (v[1] > 0 ? v[1] * k(x) : v[1])]), { mat: 'side', smooth: 20, slot: j => P[j][1] > hi - 0.03 && P[(j + 1) % P.length][1] > hi - 0.03 ? 'inner' : undefined });
        for (let i = 1; i < n; i++) if (d || i % 2) { const x = X[i] + f.sym(0.05), y = D(x) + full * k(X[i]) - 0.05, L = full * f.range(0.3, 0.7), a = f.sym(0.14), c = f.sym(0.14); b.sweep([[x, y, s * (zo - thickSide * 0.35)], [x + a * 0.3, y + L * 0.5, s * (zo - thickSide * 0.35) + c * 0.3], [x + a, y + L, s * (zo - thickSide * 0.35) + c]], 0.011, d ? 5 : 3, { mat: 'rebar' }); }
        for (let i = 0; i < 1 + d * 2; i++) { const c = f.range(0.06, 0.16), x = f.range(x0 + 0.2, x1 - 0.2); b.box(c * 1.4, c, c * 1.1, { at: [x, D(x) + c * 0.35 + (sw ? 0.14 : 0), s * (zi - f.range(0.12, 0.45))], rot: [f.sym(25), f.range(0, 360), f.sym(25)], mat: 'inner', tint: f.sym(1), bev: c * 0.15 }); }
      };
      const post = (x, y1, t, deep, mat) => { const X = clamp(x, -l / 2 + t / 2, l / 2 - t / 2); b.box(t, y1 - y0, deep, { at: [X, D(X) + (y0 + y1) / 2, s * cz], mat, tint: f.sym(1), bev: 0.018 }); return X; };
      const streaks = (x0, x1, y) => { if (p.stains) for (let i = 0, c = 1 + d; i < c; i++) { const x = f.range(x0 + 0.12, x1 - 0.12), a = f.range(0.02, 0.06), L = y * f.range(0.35, 0.95); b.group([x, D(x) + y, s * zo], [0, s > 0 ? 0 : 180, 0], () => b.decal([[-a, 0], [-a * 0.7, -L * 0.5], [0, -L], [a * 0.6, -L * 0.45], [a, 0]], { at: [0, 0, 0.004], mat: 'stain' })); } };
      const S = [[0, y0], [0, sh], [0.17, sh], [0.23, sh * 0.42], [0.4, 0.13], [0.4, y0]];
      for (let i = 0; i < m; i++) {
        const x0 = N[i] + (i ? g : 0), x1 = N[i + 1] - (i < m - 1 ? g : 0), tint = f.sym(1);
        if (p.side === 'barrier') { if (bad[i]) stump(x0, x1, S, sh); else { beam(x0, x1, Z(S), { mat: 'side', tint, bev: 0.022 }); streaks(x0, x1, sh - 0.03); } }
        if (p.side === 'panel') {
          const a = N[i] + 0.13, c = N[i + 1] - 0.13, P = [[0.05, y0], [0.05, sh - 0.1], [0.21, sh - 0.1], [0.21, y0]];
          if (bad[i]) stump(a, c, P, sh); else { beam(a, c, Z(P), { mat: 'side', tint }); beam(a, c, Z([[0.02, y0], [0.02, 0.18], [0.24, 0.18], [0.24, y0]]), { mat: 'side', tint: -tint, bev: 0.02 }); beam(a - 0.02, c + 0.02, Z([[0, sh - 0.12], [0, sh], [0.26, sh], [0.26, sh - 0.12]]), { mat: 'side', tint: 0.5, bev: 0.02 });
            for (const o of [0.05, 0.21]) { const n = max(1, round((c - a) / 1)), L = (c - a) / n; if (d && sh > 0.5) for (let j = 0; j < n; j++) { const X0 = a + L * j + 0.09, X1 = a + L * (j + 1) - 0.09, z = s * (zo - o + (o < 0.1 ? 0.004 : -0.004) ), t = 0.014, B = 0.25, T1 = sh - 0.19, face = (o < 0.1) === (s > 0); const line = (u0, u1, v0, v1) => { const V = [[u0, D(u0) + v0, z], [u1, D(u1) + v0, z], [u1, D(u1) + v1, z], [u0, D(u0) + v1, z]]; b.push(V, [{ v: face ? [0, 1, 2, 3] : [3, 2, 1, 0] }], { mat: 'joint', over: true }); }; line(X0, X1, B, B + t); line(X0, X1, T1 - t, T1); line(X0, X0 + t, B, T1); line(X1 - t, X1, B, T1); } } }
        }
        if (p.side === 'baluster') {
          const a = N[i] + 0.14, c = N[i + 1] - 0.14, y1 = 0.16, y2 = sh - 0.13, H = y2 - y1, n = max(2, round((c - a) / 0.27)), r = min(0.075, H * 0.16); beam(a, c, Z([[0.02, y0], [0.02, y1], [0.24, y1], [0.24, y0]]), { mat: 'side', tint, bev: 0.02 });
          if (!bad[i]) beam(a - 0.02, c + 0.02, Z([[0, sh - 0.13], [0, sh], [0.26, sh], [0.26, sh - 0.13]]), { mat: 'side', tint: 0.5, bev: 0.025 });
          for (let j = 0; j < n; j++) { const x = lerp(a, c, (j + 0.5) / n), k = bad[i] ? (f.chance(0.45) ? 0 : f.range(0.15, 0.6)) : 1; if (!k) continue; const P = [[r, -0.01], [r, H * 0.1], [r * 0.6, H * 0.16], [r * 1.02, H * 0.36], [r * 0.5, H * 0.8], [r * 0.95, H * 0.88], [r * 0.95, H + 0.01]].filter(v => v[1] < H * k + 0.02); if (bad[i]) P.push([r * 0.5, H * k + 0.03]); b.lathe(P, b.seg(8, 5), { at: [x, D(x) + y1, s * cz], mat: 'side', tint: f.sym(1), caps: bad[i] ? undefined : false, smooth: 45 }); if (bad[i] && d) b.sweep([[x, D(x) + y1 + H * k, s * cz], [x + f.sym(0.06), D(x) + y1 + H * k + 0.2, s * cz + f.sym(0.06)]], 0.009, 4, { mat: 'rebar' }); }
        }
        if (p.side === 'rail') { beam(x0, x1, Z([[0, y0], [0, 0.22], [0.24, 0.22], [0.24, y0]]), { mat: 'side', tint, bev: 0.022 }); streaks(x0, x1, 0.2); }
      }
      if (p.side === 'panel' || p.side === 'baluster') N.forEach(x => { const X = post(x, sh + 0.05, 0.3, 0.32, 'side'); b.box(0.36, 0.07, 0.334, { at: [clamp(X, -l / 2 + 0.18, l / 2 - 0.18), D(X) + sh + 0.08, s * cz], mat: 'side', tint: 0.6, bev: 0.02 }); });
      if (p.side === 'rail') {
        const n = m * max(1, round(bay / 1.5)), rows = max(1, round((sh - 0.22) / 0.28)), z = s * cz, y1 = sh - 0.035, P = steps(-l / 2 + 0.06, l / 2 - 0.06, n), torn = (x) => bad[clamp(floor((x + l / 2) / bay), 0, m - 1)];
        for (const x of P) { const lean = torn(x) ? -s * f.range(0, 22) : 0; b.group([x, D(x) + 0.21, z], [lean, 0, lean * 0.4], () => { b.box(0.05, y1 - 0.21, 0.07, { at: [0, (y1 - 0.21) / 2, 0], mat: 'steel', bev: 0.006 }); b.box(0.13, 0.02, 0.15, { at: [0, 0.018, 0], mat: 'steel', tint: -0.5, bev: 0.004 }); }); }
        const runs = []; let from = 0; for (let i = 0; i <= m; i++) if (i === m || bad[i]) { if (i > from) runs.push([from, i]); from = i + 1; }
        for (const [i, j] of runs) for (let r = 0; r <= rows; r++) { const lo = i ? N[i] - 0.1 : -l / 2, hi = j < m ? N[j] + 0.1 : l / 2; b.sweep(span(lo, hi).map(x => [x, D(x) + (r ? lerp(y1, 0.24, r / (rows + 0.6)) : y1), z]), r ? 0.018 : 0.036, b.seg(r ? 6 : 10, r ? 4 : 6), { mat: 'steel' }); }
      }
    } else for (const s of [1, -1]) beam(-l / 2, l / 2, rect(s * zi, s * zo, top - 0.01, 0.16), { mat: 'side', bev: 0.025 });
    for (const x of b.parts) for (const v of x.V) v[2] = clamp(v[2], -W, W); // bent bars stay inside the width
    finish(b, l);
  }
});
})();
