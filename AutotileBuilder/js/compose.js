'use strict';
// Builds the output tiles from the quarter pieces, lays them out on a sheet (gaps, edge padding,
// power-of-two size) and renders test maps pixel-exactly.
AT.compose = (() => {
  const U = AT.util, R = AT.rules;
  const quadRect = AT.templates.quadRect;

  // Magenta / black checker for pieces whose source slot is still empty.
  const missingCache = new Map();
  function missing(T) {
    if (!missingCache.has(T)) {
      const img = new ImageData(T, T), d = img.data, c = Math.max(2, T >> 2);
      for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
          const i = (y * T + x) * 4, on = (Math.floor(x / c) + Math.floor(y / c)) % 2 === 0;
          d[i] = on ? 255 : 20; d[i + 1] = on ? 0 : 20; d[i + 2] = on ? 200 : 20; d[i + 3] = 255;
        }
      }
      missingCache.set(T, img);
    }
    return missingCache.get(T);
  }

  // Corner tiles move quarters across (TL slot ← BR quarter), which needs an even tile size.
  function canBuild(setKey, T) { return setKey !== 'corner' || T % 2 === 0; }

  // tiles[id] = ImageData (T×T).
  function buildTiles(setKey, pset) {
    const T = pset.T, set = R.SETS[setKey];
    const tiles = [];
    for (let id = 0; id < set.count; id++) {
      const rec = R.recipe(setKey, set.masks[id]);
      const out = new ImageData(T, T);
      for (let q = 0; q < 4; q++) {
        const e = rec[q];
        let src = e.state === R.BG ? pset.bg : pset.pieces[e.quad][e.state].src;
        if (!src) { if (e.state === R.BG) continue; src = missing(T); }
        const s = quadRect(T, e.quad), d = quadRect(T, q);
        U.blit(out, src, s.x, s.y, d.x, d.y, Math.min(s.w, d.w), Math.min(s.h, d.h));
      }
      tiles.push(out);
    }
    return tiles;
  }

  // Sheet geometry: every tile cell is T + 2·extrude wide, with `spacing` between cells.
  // Engines read it as margin = extrude, separation / spacing = 2·extrude + spacing.
  function sheetGeometry(lay, T, spacing, extrude, pot) {
    const cellW = T + 2 * extrude;
    let width = lay.cols * cellW + (lay.cols - 1) * spacing;
    let height = lay.rows * cellW + (lay.rows - 1) * spacing;
    const used = { width, height };
    if (pot) { width = U.nextPow2(width); height = U.nextPow2(height); }
    return { width, height, used, margin: extrude, spacing: 2 * extrude + spacing, step: cellW + spacing, T };
  }

  function buildSheet(tiles, lay, T, spacing, extrude, pot) {
    const geo = sheetGeometry(lay, T, spacing, extrude, pot);
    const img = new ImageData(geo.width, geo.height);
    const d32 = new Uint32Array(img.data.buffer);
    const W = geo.width;
    const pos = [];
    lay.cells.forEach((id, i) => {
      if (id < 0) return;
      const col = i % lay.cols, row = Math.floor(i / lay.cols);
      const x = extrude + col * geo.step, y = extrude + row * geo.step;
      pos[id] = { col, row, x, y };
      U.blit(img, tiles[id], 0, 0, x, y, T, T);
      if (extrude > 0) {
        // Repeat the outermost pixels outward so filtering never pulls in a neighbour's colours.
        for (let k = 1; k <= extrude; k++) {
          for (let t = 0; t < T; t++) {
            d32[(y - k) * W + x + t] = d32[y * W + x + t];
            d32[(y + T - 1 + k) * W + x + t] = d32[(y + T - 1) * W + x + t];
            d32[(y + t) * W + x - k] = d32[(y + t) * W + x];
            d32[(y + t) * W + x + T - 1 + k] = d32[(y + t) * W + x + T - 1];
          }
        }
        for (let ky = 1; ky <= extrude; ky++) {
          for (let kx = 1; kx <= extrude; kx++) {
            d32[(y - ky) * W + x - kx] = d32[y * W + x];
            d32[(y - ky) * W + x + T - 1 + kx] = d32[y * W + x + T - 1];
            d32[(y + T - 1 + ky) * W + x - kx] = d32[(y + T - 1) * W + x];
            d32[(y + T - 1 + ky) * W + x + T - 1 + kx] = d32[(y + T - 1) * W + x + T - 1];
          }
        }
      }
    });
    return { image: img, pos, ...geo, cols: lay.cols, rows: lay.rows, cells: lay.cells };
  }

  // Pixel-exact test map. cells: Uint8Array w×h (1 = filled). Blob / edge: empty cells show the
  // background tile. Corner: cells are the corner samples; tiles sit on the grid shifted half a tile.
  function renderMap(setKey, tiles, bg, cells, w, h, T) {
    const img = new ImageData(w * T, h * T);
    const filled = (x, y) => x >= 0 && y >= 0 && x < w && y < h && cells[y * w + x] === 1;
    const W = w * T, H = h * T;
    const put = (src, dx, dy) => {
      const x0 = Math.max(0, dx), y0 = Math.max(0, dy), x1 = Math.min(W, dx + T), y1 = Math.min(H, dy + T);
      if (x1 > x0 && y1 > y0) U.blit(img, src, x0 - dx, y0 - dy, x0, y0, x1 - x0, y1 - y0);
    };
    if (setKey === 'corner') {
      const half = T >> 1;
      for (let j = -1; j < h; j++) for (let i = -1; i < w; i++) put(tiles[R.tileAt('corner', filled, i, j)], i * T + half, j * T + half);
    } else {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (filled(x, y)) put(tiles[R.tileAt(setKey, filled, x, y)], x * T, y * T);
          else if (bg) put(bg, x * T, y * T);
        }
      }
    }
    return img;
  }

  return { buildTiles, buildSheet, sheetGeometry, renderMap, canBuild, missing };
})();
