'use strict';
// Tile rules: neighbour masks, the 256 → 47 blob reduction, the two 16-tile Wang sets, sheet layouts,
// and the "recipe" that says which quarter piece goes into each quarter of every tile.
//
// Every tile is four quarters (TL, TR, BL, BR). A quarter of a filled cell only depends on the three
// neighbours on its side — the vertical one (N or S), the horizontal one (W or E) and the diagonal
// between them — so it is always one of five pieces:
//   OUT    both edge neighbours empty        → outer corner
//   EDGE_H vertical empty, horizontal filled  → border along the top / bottom
//   EDGE_V vertical filled, horizontal empty  → border along the left / right
//   INNER  both filled, diagonal empty        → inner corner
//   FILL   all three filled                   → plain inside
// 5 pieces × 4 quarter positions = 20 pieces build all three sets.
AT.rules = (() => {
  const N = 1, NE = 2, E = 4, SE = 8, S = 16, SW = 32, W = 64, NW = 128;
  const DIRS = [
    { key: 'N', bit: N, dx: 0, dy: -1 },
    { key: 'NE', bit: NE, dx: 1, dy: -1 },
    { key: 'E', bit: E, dx: 1, dy: 0 },
    { key: 'SE', bit: SE, dx: 1, dy: 1 },
    { key: 'S', bit: S, dx: 0, dy: 1 },
    { key: 'SW', bit: SW, dx: -1, dy: 1 },
    { key: 'W', bit: W, dx: -1, dy: 0 },
    { key: 'NW', bit: NW, dx: -1, dy: -1 },
  ];
  // Wang 16, edges: N=1 E=2 S=4 W=8.  Wang 16, corners: NE=1 SE=2 SW=4 NW=8.
  const EDGE_DIRS = [
    { key: 'N', bit: 1, dx: 0, dy: -1 }, { key: 'E', bit: 2, dx: 1, dy: 0 },
    { key: 'S', bit: 4, dx: 0, dy: 1 }, { key: 'W', bit: 8, dx: -1, dy: 0 },
  ];
  // Corner (x, y) offsets are grid points: tile (x, y) has corners (x, y) NW … (x+1, y+1) SE.
  const CORNER_DIRS = [
    { key: 'NE', bit: 1, dx: 1, dy: 0 }, { key: 'SE', bit: 2, dx: 1, dy: 1 },
    { key: 'SW', bit: 4, dx: 0, dy: 1 }, { key: 'NW', bit: 8, dx: 0, dy: 0 },
  ];

  const OUT = 0, EDGE_H = 1, EDGE_V = 2, INNER = 3, FILL = 4;
  const STATE_NAMES = ['outer corner', 'top / bottom edge', 'left / right edge', 'inner corner', 'fill'];
  const TL = 0, TR = 1, BL = 2, BR = 3;
  const QUAD_NAMES = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
  const BG = -1; // recipe state for a background quarter

  function qstate(v, h, d) {
    if (!v && !h) return OUT;
    if (!v) return EDGE_H;
    if (!h) return EDGE_V;
    return d ? FILL : INNER;
  }

  // A diagonal only counts when both edges beside it are filled.
  function reduce(m) {
    if (!(m & N && m & E)) m &= ~NE;
    if (!(m & S && m & E)) m &= ~SE;
    if (!(m & S && m & W)) m &= ~SW;
    if (!(m & N && m & W)) m &= ~NW;
    return m;
  }

  const BLOB_MASKS = Array.from(new Set(Array.from({ length: 256 }, (_, m) => reduce(m)))).sort((a, b) => a - b);
  const BLOB_ID = new Map(BLOB_MASKS.map((m, i) => [m, i]));
  const BLOB_LOOKUP = Array.from({ length: 256 }, (_, m) => BLOB_ID.get(reduce(m)));

  function edgeToBlob(e) {
    return (e & 1 ? N : 0) | (e & 2 ? E : 0) | (e & 4 ? S : 0) | (e & 8 ? W : 0);
  }

  // Quarter pieces of a filled cell with an 8-bit neighbour mask.
  function cellQuads(m) {
    return [
      qstate(m & N, m & W, m & NW),
      qstate(m & N, m & E, m & NE),
      qstate(m & S, m & W, m & SW),
      qstate(m & S, m & E, m & SE),
    ];
  }

  // For each quarter slot of a tile: which quarter of the source to copy (quad) and which piece (state).
  // Blob and edge tiles copy quarter q into slot q. Corner tiles are the same pieces on a grid shifted by
  // half a tile (the "dual grid"): slot TL shows the BR quarter of the cell sitting on the NW corner, etc.
  function recipe(setKey, mask) {
    if (setKey === 'blob') return cellQuads(mask).map((state, q) => ({ quad: q, state }));
    if (setKey === 'edge') return cellQuads(edgeToBlob(mask)).map((state, q) => ({ quad: q, state }));
    const ne = mask & 1, se = mask & 2, sw = mask & 4, nw = mask & 8;
    return [
      { quad: BR, state: nw ? qstate(sw, ne, se) : BG },
      { quad: BL, state: ne ? qstate(se, nw, sw) : BG },
      { quad: TR, state: sw ? qstate(nw, se, ne) : BG },
      { quad: TL, state: se ? qstate(ne, sw, nw) : BG },
    ];
  }

  const BLANK = 256;
  const SETS = {
    blob: {
      key: 'blob', title: 'Blob 47', count: 47, masks: BLOB_MASKS, dirs: DIRS, lookupSize: 256,
      tiledType: 'mixed', godotMode: 0,
      packed: { cols: 8, rows: 6 },
      // 7×7: neighbouring tiles join up and the outer ring faces outward, so the sheet reads as one island.
      connected: {
        cols: 7, rows: 7, grid: [
          0, 4, 68, 84, 64, 16, BLANK,
          20, 80, 28, 125, 116, 81, BLANK,
          29, 117, 87, 223, 245, 93, 112,
          23, 213, 85, 95, 253, 127, 241,
          17, 5, 65, 31, 255, 247, 209,
          21, 92, 124, 119, 215, 221, 113,
          1, 7, 199, 197, 69, 71, 193,
        ],
      },
      blurb: '8 neighbours. A corner counts only when both edges beside it are filled, so 256 cases become 47 tiles.',
    },
    corner: {
      key: 'corner', title: 'Wang 16 · corners', count: 16, masks: Array.from({ length: 16 }, (_, i) => i), dirs: CORNER_DIRS,
      lookupSize: 16, tiledType: 'corner', godotMode: 1,
      packed: { cols: 4, rows: 4 },
      // 4×4 that also wraps around: the sheet repeats seamlessly.
      connected: { cols: 4, rows: 4, grid: [0, 1, 10, 4, 2, 6, 7, 12, 5, 11, 15, 14, 8, 3, 13, 9] },
      blurb: 'Terrain changes (grass to dirt): each tile is picked by its 4 corners. Built from the same pieces, half a tile offset.',
    },
    edge: {
      key: 'edge', title: 'Wang 16 · edges', count: 16, masks: Array.from({ length: 16 }, (_, i) => i), dirs: EDGE_DIRS,
      lookupSize: 16, tiledType: 'edge', godotMode: 2,
      packed: { cols: 4, rows: 4 },
      connected: { cols: 4, rows: 4, grid: [0, 1, 2, 8, 4, 6, 10, 12, 5, 7, 14, 13, 3, 15, 11, 9] },
      blurb: 'Walls, fences, rivers, wide paths: only the N / E / S / W connections count.',
    },
  };

  function idOf(setKey, mask) { return setKey === 'blob' ? BLOB_ID.get(mask) : mask; }

  function layout(setKey, kind) {
    const set = SETS[setKey];
    const spec = kind === 'connected' ? set.connected : set.packed;
    const cells = new Array(spec.cols * spec.rows).fill(-1);
    if (kind === 'connected') spec.grid.forEach((m, i) => { if (m !== BLANK) cells[i] = idOf(setKey, m); });
    else for (let id = 0; id < set.count; id++) cells[id] = id;
    const pos = [];
    cells.forEach((id, i) => { if (id >= 0) pos[id] = { col: i % spec.cols, row: Math.floor(i / spec.cols) }; });
    return { cols: spec.cols, rows: spec.rows, cells, pos };
  }

  // Neighbour pattern of a tile as { key: 0 | 1 } in the set's own directions.
  function neighbours(setKey, mask) {
    const o = {};
    for (const d of SETS[setKey].dirs) o[d.key] = mask & d.bit ? 1 : 0;
    return o;
  }

  // Lookup table: raw neighbour mask → tile id. For blob every one of the 256 raw masks is listed.
  function lookup(setKey) {
    if (setKey === 'blob') return BLOB_LOOKUP.slice();
    return Array.from({ length: 16 }, (_, i) => i);
  }

  // Which tile a map position takes. filled(x, y) samples the map (outside = empty).
  // blob / edge: (x, y) is a filled cell. corner: (x, y) is a tile whose corners are the grid points
  // (x, y) … (x+1, y+1); with a dual grid the data cells are those grid points.
  function maskAt(setKey, filled, x, y) {
    let m = 0;
    if (setKey === 'corner') {
      for (const d of CORNER_DIRS) if (filled(x + d.dx, y + d.dy)) m |= d.bit;
      return m;
    }
    if (setKey === 'edge') {
      for (const d of EDGE_DIRS) if (filled(x + d.dx, y + d.dy)) m |= d.bit;
      return m;
    }
    for (const d of DIRS) if (filled(x + d.dx, y + d.dy)) m |= d.bit;
    return m;
  }
  function tileAt(setKey, filled, x, y) {
    const m = maskAt(setKey, filled, x, y);
    return setKey === 'blob' ? BLOB_LOOKUP[m] : m;
  }
  function maskOfId(setKey, id) { return SETS[setKey].masks[id]; }

  return {
    N, NE, E, SE, S, SW, W, NW, DIRS, EDGE_DIRS, CORNER_DIRS,
    OUT, EDGE_H, EDGE_V, INNER, FILL, BG, STATE_NAMES, TL, TR, BL, BR, QUAD_NAMES, BLANK,
    qstate, reduce, cellQuads, recipe, edgeToBlob, BLOB_MASKS, BLOB_LOOKUP, SETS, idOf, layout,
    neighbours, lookup, maskAt, tileAt, maskOfId,
  };
})();
