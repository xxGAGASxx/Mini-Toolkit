'use strict';
// Source templates → the 20 quarter pieces, plus the seam check.
// A template is a small layout of source tiles (slots). Each slot knows its neighbour pattern (what the
// tile shows), and the template's map says which slot's quarter becomes each of the 20 pieces.
AT.templates = (() => {
  const R = AT.rules;
  const { OUT, EDGE_H, EDGE_V, INNER, FILL, N, NE, E, SE, S, SW, W, NW } = R;
  const ALL = 255;

  // Neighbour mask of tile (r, c) inside a filled n×n island.
  function islandMask(n, r, c) {
    let m = 0;
    for (const d of R.DIRS) {
      const rr = r + d.dy, cc = c + d.dx;
      if (rr >= 0 && rr < n && cc >= 0 && cc < n) m |= d.bit;
    }
    return m;
  }
  const LABELS3 = [['Top-left', 'Top', 'Top-right'], ['Left', 'Centre', 'Right'], ['Bottom-left', 'Bottom', 'Bottom-right']];
  const LABELS2 = [['Top-left', 'Top-right'], ['Bottom-left', 'Bottom-right']];
  const SHORT3 = [['┌', '─', '┐'], ['│', '■', '│'], ['└', '─', '┘']];
  const SHORT2 = [['┌', '┐'], ['└', '┘']];

  function island(n, ox, oy) {
    const slots = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        slots.push({
          id: `i${r}${c}`, label: (n === 3 ? LABELS3 : LABELS2)[r][c], short: (n === 3 ? SHORT3 : SHORT2)[r][c],
          col: ox + c, row: oy + r, mask: islandMask(n, r, c), group: 'island', gr: r, gc: c,
        });
      }
    }
    return slots;
  }
  const cross = (col, row) => ({ id: 'x', label: 'Cross (4 inner corners)', short: '✚', col, row, mask: N | E | S | W });
  const bg = (col, row) => ({ id: 'bg', label: 'Background (optional)', short: 'BG', col, row, mask: 0, optional: true, background: true });

  // map[state] = slot (or {slot, rot}) for quarters [TL, TR, BL, BR].
  const LIST = [
    {
      key: 't5', title: '5 tiles · 2×2 island + cross', cols: 3, rows: 2,
      slots: [...island(2, 0, 0), cross(2, 0), bg(2, 1)],
      map: {
        [OUT]: ['i00', 'i01', 'i10', 'i11'],
        [EDGE_H]: ['i01', 'i00', 'i11', 'i10'],
        [EDGE_V]: ['i10', 'i11', 'i00', 'i01'],
        [INNER]: ['x', 'x', 'x', 'x'],
        [FILL]: ['i11', 'i10', 'i01', 'i00'],
      },
    },
    {
      key: 't10', title: '10 tiles · 3×3 island + cross', cols: 4, rows: 3,
      slots: [...island(3, 0, 0), cross(3, 0), bg(3, 1)],
      map: {
        [OUT]: ['i00', 'i02', 'i20', 'i22'],
        [EDGE_H]: ['i01', 'i01', 'i21', 'i21'],
        [EDGE_V]: ['i10', 'i12', 'i10', 'i12'],
        [INNER]: ['x', 'x', 'x', 'x'],
        [FILL]: ['i11', 'i11', 'i11', 'i11'],
      },
    },
    {
      key: 't13', title: '13 tiles · 3×3 island + 2×2 hole', cols: 5, rows: 3,
      slots: [
        ...island(3, 0, 0),
        { id: 'h00', label: 'Hole top-left (notch bottom-right)', short: '◢', col: 3, row: 0, mask: ALL & ~SE, group: 'hole', gr: 0, gc: 0 },
        { id: 'h01', label: 'Hole top-right (notch bottom-left)', short: '◣', col: 4, row: 0, mask: ALL & ~SW, group: 'hole', gr: 0, gc: 1 },
        { id: 'h10', label: 'Hole bottom-left (notch top-right)', short: '◥', col: 3, row: 1, mask: ALL & ~NE, group: 'hole', gr: 1, gc: 0 },
        { id: 'h11', label: 'Hole bottom-right (notch top-left)', short: '◤', col: 4, row: 1, mask: ALL & ~NW, group: 'hole', gr: 1, gc: 1 },
        bg(3, 2),
      ],
      map: {
        [OUT]: ['i00', 'i02', 'i20', 'i22'],
        [EDGE_H]: ['i01', 'i01', 'i21', 'i21'],
        [EDGE_V]: ['i10', 'i12', 'i10', 'i12'],
        [INNER]: ['h11', 'h10', 'h01', 'h00'],
        [FILL]: ['i11', 'i11', 'i11', 'i11'],
      },
    },
    {
      key: 'rot4', title: '4 tiles + rotation (top-down art)', cols: 5, rows: 1, rotated: true,
      slots: [
        { id: 'f', label: 'Fill', short: '■', col: 0, row: 0, mask: ALL },
        { id: 'e', label: 'Top edge', short: '─', col: 1, row: 0, mask: E | SE | S | SW | W },
        { id: 'c', label: 'Top-left outer corner', short: '┌', col: 2, row: 0, mask: E | SE | S },
        { id: 'n', label: 'Inner corner (notch top-left)', short: '◤', col: 3, row: 0, mask: ALL & ~NW },
        bg(4, 0),
      ],
      // rot = clockwise quarter turns of the source tile.
      map: {
        [OUT]: [{ slot: 'c', rot: 0 }, { slot: 'c', rot: 1 }, { slot: 'c', rot: 3 }, { slot: 'c', rot: 2 }],
        [EDGE_H]: [{ slot: 'e', rot: 0 }, { slot: 'e', rot: 0 }, { slot: 'e', rot: 2 }, { slot: 'e', rot: 2 }],
        [EDGE_V]: [{ slot: 'e', rot: 3 }, { slot: 'e', rot: 1 }, { slot: 'e', rot: 3 }, { slot: 'e', rot: 1 }],
        [INNER]: [{ slot: 'n', rot: 0 }, { slot: 'n', rot: 1 }, { slot: 'n', rot: 3 }, { slot: 'n', rot: 2 }],
        [FILL]: [{ slot: 'f', rot: 0 }, { slot: 'f', rot: 0 }, { slot: 'f', rot: 0 }, { slot: 'f', rot: 0 }],
      },
    },
  ];
  const BY_KEY = Object.fromEntries(LIST.map((t) => [t.key, t]));
  for (const t of LIST) {
    t.slotById = Object.fromEntries(t.slots.map((s) => [s.id, s]));
    for (const s of [OUT, EDGE_H, EDGE_V, INNER, FILL]) {
      t.map[s] = t.map[s].map((e) => (typeof e === 'string' ? { slot: e, rot: 0 } : e));
    }
  }

  // Neighbour mask turned clockwise k quarter turns.
  function rotateMask(m, k) {
    for (let i = 0; i < k; i++) m = ((m << 2) | (m >> 6)) & 255;
    return m;
  }

  // Rotate a square ImageData clockwise k quarter turns.
  function rotateImage(img, k) {
    k &= 3;
    if (!k) return img;
    const T = img.width;
    const out = new ImageData(T, T);
    const s = new Uint32Array(img.data.buffer), d = new Uint32Array(out.data.buffer);
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        let sx, sy;
        if (k === 1) { sx = y; sy = T - 1 - x; } else if (k === 2) { sx = T - 1 - x; sy = T - 1 - y; } else { sx = T - 1 - y; sy = x; }
        d[y * T + x] = s[sy * T + sx];
      }
    }
    return out;
  }

  // slotTiles: { slotId: ImageData (T×T) | null }. Returns pieces[q][state] = { src, quad, slot, rot }.
  function pieceSet(tpl, slotTiles, T) {
    const cache = new Map();
    const srcFor = (slot, rot) => {
      const base = slotTiles[slot];
      if (!base) return null;
      if (!rot) return base;
      const key = slot + ':' + rot;
      if (!cache.has(key)) cache.set(key, rotateImage(base, rot));
      return cache.get(key);
    };
    const pieces = [[], [], [], []];
    for (let q = 0; q < 4; q++) {
      for (const s of [OUT, EDGE_H, EDGE_V, INNER, FILL]) {
        const e = tpl.map[s][q];
        pieces[q][s] = { src: srcFor(e.slot, e.rot), quad: q, slot: e.slot, rot: e.rot, state: s };
      }
    }
    return { tpl, T, pieces, bg: slotTiles.bg || null, slotTiles };
  }

  // Slots the user still has to fill in (the background is optional).
  function missingSlots(tpl, slotTiles) {
    return tpl.slots.filter((s) => !s.optional && !slotTiles[s.id]);
  }

  // ---- Seam check -------------------------------------------------------------------------------
  // Where two pieces from different source tiles meet, compare the pixels against what the art had
  // there originally (the "natural" neighbour: the next quarter in the same source tile, or the next
  // tile in the template's island / hole). Texture detail differs a little anyway, so a join is only
  // flagged when it differs clearly more than two neighbouring pixel lines inside the piece do.
  function quadRect(T, q) {
    const h = T >> 1;
    return { x: q & 1 ? h : 0, y: q & 2 ? h : 0, w: q & 1 ? T - h : h, h: q & 2 ? T - h : h };
  }
  // A pixel line of a quarter: side 'L' / 'R' columns, 'T' / 'B' rows; inset 0 = the outermost line.
  function line(src, T, quad, side, inset) {
    const r = quadRect(T, quad);
    const out = [];
    const d = src.data;
    if (side === 'L' || side === 'R') {
      const x = side === 'L' ? r.x + inset : r.x + r.w - 1 - inset;
      for (let y = r.y; y < r.y + r.h; y++) out.push((y * T + x) * 4);
    } else {
      const y = side === 'T' ? r.y + inset : r.y + r.h - 1 - inset;
      for (let x = r.x; x < r.x + r.w; x++) out.push((y * T + x) * 4);
    }
    return { d, idx: out };
  }
  // Premultiplied colours of a line, blurred along it (3 taps) so single texture specks fade
  // while runs of a different colour (inside vs outside, an outline) stay.
  function profile(l) {
    const n = l.idx.length, raw = new Float32Array(n * 3), out = new Float32Array(n * 3), alpha = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const k = l.idx[i], a = l.d[k + 3] / 255;
      alpha[i] = l.d[k + 3];
      for (let c = 0; c < 3; c++) raw[i * 3 + c] = l.d[k + c] * a;
    }
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) {
        const p = raw[Math.max(0, i - 1) * 3 + c], q = raw[i * 3 + c], r = raw[Math.min(n - 1, i + 1) * 3 + c];
        out[i * 3 + c] = (p + 2 * q + r) / 4;
      }
    }
    return { n, col: out, alpha };
  }
  function diffCount(a, b) {
    const pa = profile(a), pb = profile(b);
    const len = Math.min(pa.n, pb.n);
    let n = 0;
    for (let i = 0; i < len; i++) {
      if (Math.abs(pa.alpha[i] - pb.alpha[i]) > 100) { n++; continue; }
      let m = 0;
      for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(pa.col[i * 3 + c] - pb.col[i * 3 + c]));
      if (m > 34) n++;
    }
    return n;
  }
  function natural(pset, piece, dir) {
    const q = piece.quad;
    const left = !(q & 1), top = !(q & 2);
    const inner = (dq) => ({ src: piece.src, quad: dq });
    if (dir === 'right' && left) return inner(q + 1);
    if (dir === 'left' && !left) return inner(q - 1);
    if (dir === 'down' && top) return inner(q + 2);
    if (dir === 'up' && !top) return inner(q - 2);
    if (piece.rot) return null;
    const slot = pset.tpl.slotById[piece.slot];
    if (!slot || !slot.group) return null;
    const dr = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
    const dc = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
    const other = pset.tpl.slots.find((s) => s.group === slot.group && s.gr === slot.gr + dr && s.gc === slot.gc + dc);
    if (!other || !pset.slotTiles[other.id]) return null;
    const dq = dir === 'right' ? q - 1 : dir === 'left' ? q + 1 : dir === 'down' ? q - 2 : q + 2;
    return { src: pset.slotTiles[other.id], quad: dq };
  }
  // A, B: pieces; dir 'h' (A left of B) or 'v' (A above B).
  function joinBad(pset, A, B, dir) {
    if (!A.src || !B.src) return false;
    const T = pset.T;
    const len = dir === 'h' ? quadRect(T, B.quad).h : quadRect(T, B.quad).w;
    const thr = Math.max(2, Math.ceil(len * 0.15));
    let checks = 0, bad = 0;
    const sideB = dir === 'h' ? 'L' : 'T', sideA = dir === 'h' ? 'R' : 'B';
    const natB = natural(pset, A, dir === 'h' ? 'right' : 'down');
    if (natB && natB.src) {
      checks++;
      const b0 = line(B.src, T, B.quad, sideB, 0), b1 = line(B.src, T, B.quad, sideB, 1), n0 = line(natB.src, T, natB.quad, sideB, 0);
      if (diffCount(b0, n0) >= diffCount(b0, b1) + thr) bad++;
    }
    const natA = natural(pset, B, dir === 'h' ? 'left' : 'up');
    if (natA && natA.src) {
      checks++;
      const a0 = line(A.src, T, A.quad, sideA, 0), a1 = line(A.src, T, A.quad, sideA, 1), n0 = line(natA.src, T, natA.quad, sideA, 0);
      if (diffCount(a0, n0) >= diffCount(a0, a1) + thr) bad++;
    }
    return checks > 0 && bad === checks;
  }

  // Every pair of pieces that can meet in a map: enumerate small windows of cells around two filled
  // neighbours. Corner sets use the same pieces as blob (dual grid), so they share blob's joins.
  const joinCache = {};
  function joins(setKey) {
    const key = setKey === 'corner' ? 'blob' : setKey;
    if (joinCache[key]) return joinCache[key];
    const seen = new Map();
    const add = (dir, a, b) => {
      if (a.state < 0 || b.state < 0) return;
      const k = `${dir}|${a.quad}:${a.state}|${b.quad}:${b.state}`;
      if (!seen.has(k)) seen.set(k, { dir, a: { quad: a.quad, state: a.state }, b: { quad: b.quad, state: b.state } });
    };
    const recipeAt = (cells, w, x, y) => {
      const filled = (xx, yy) => xx >= 0 && yy >= 0 && xx < w && yy < cells.length / w && cells[yy * w + xx];
      return R.recipe(key, R.maskAt(key, filled, x, y));
    };
    for (const [w, h, bx, by, dir] of [[4, 3, 2, 1, 'h'], [3, 4, 1, 2, 'v']]) {
      for (let bits = 0; bits < 1 << (w * h - 2); bits++) {
        const cells = new Uint8Array(w * h);
        let k = 0;
        for (let i = 0; i < w * h; i++) {
          if (i === 1 * w + 1 || i === by * w + bx) cells[i] = 1;
          else cells[i] = (bits >> k++) & 1;
        }
        const A = recipeAt(cells, w, 1, 1), B = recipeAt(cells, w, bx, by);
        add('h', A[0], A[1]); add('h', A[2], A[3]); add('v', A[0], A[2]); add('v', A[1], A[3]);
        if (dir === 'h') { add('h', A[1], B[0]); add('h', A[3], B[2]); } else { add('v', A[2], B[0]); add('v', A[3], B[1]); }
      }
    }
    return (joinCache[key] = Array.from(seen.values()));
  }

  // Returns { bad: [{dir, a, b}], badKeys: Set } using pieces of pset.
  function seamCheck(pset, setKey) {
    const bad = [];
    const badKeys = new Set();
    for (const j of joins(setKey)) {
      const A = pset.pieces[j.a.quad][j.a.state], B = pset.pieces[j.b.quad][j.b.state];
      if (joinBad(pset, A, B, j.dir)) {
        bad.push({ dir: j.dir, a: A, b: B });
        badKeys.add(`${j.dir}|${j.a.quad}:${j.a.state}|${j.b.quad}:${j.b.state}`);
      }
    }
    return { bad, badKeys };
  }

  return { LIST, BY_KEY, rotateMask, rotateImage, pieceSet, missingSlots, seamCheck, joins, quadRect };
})();
