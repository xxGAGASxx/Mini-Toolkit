'use strict';
// Where every frame goes. Each clip-and-direction is a strip of frames starting on a new row; a
// strip longer than the sheet is wide wraps onto more rows, and rows that do not fit under the
// maximum sheet size continue on another sheet.
const Layout = (() => {
  const pot = v => { let p = 1; while (p < v) p *= 2; return p; };

  // clips: [{ name, frames }] (export names, already unique); dirs: rendered directions.
  // Returns { sheets: [{ name, w, h }], place: Map('ci|di' → [{ sheet, x, y }]) } or { error }.
  function plan(cfg, clips, dirs) {
    const W = cfg.cellW, H = cfg.cellH, sp = cfg.spacing, mg = cfg.sheetMargin, max = cfg.maxSheet;
    if (cfg.layout === 'files') return { files: true, sheets: [], place: new Map() };
    if (W + 2 * mg > max || H + 2 * mg > max) return { error: 'The frame is bigger than the largest sheet allowed.' };
    const maxCols = Math.max(1, Math.floor((max - 2 * mg + sp) / (W + sp)));
    const maxRows = Math.max(1, Math.floor((max - 2 * mg + sp) / (H + sp)));
    const base = U.safeName(cfg.baseName, 'sprite');
    const groups = cfg.layout === 'single'
      ? [{ name: base, items: clips.map((c, ci) => ({ c, ci })) }]
      : clips.map((c, ci) => ({ name: base + '_' + c.name, items: [{ c, ci }] }));
    const sheets = [], place = new Map();
    for (const g of groups) {
      // A strip that has to wrap is split into equal rows (24 frames in 10 columns → 3 rows of 8).
      const longest = Math.max(...g.items.map(it => it.c.frames));
      const cols = Math.ceil(longest / Math.ceil(longest / maxCols));
      let sheet = null, row = 0, part = 0;
      const newSheet = () => {
        part++;
        sheet = { name: g.name + (part > 1 ? '_' + part : ''), cols, rows: 0, w: 0, h: 0 };
        sheets.push(sheet);
        row = 0;
      };
      newSheet();
      for (const { c, ci } of g.items) {
        for (let di = 0; di < dirs.length; di++) {
          const need = Math.ceil(c.frames / cols);
          if (row > 0 && row + need > maxRows) newSheet();
          const list = [];
          let col = 0;
          for (let f = 0; f < c.frames; f++) {
            if (col === cols) { col = 0; row++; }
            if (row >= maxRows) newSheet();
            list.push({ sheet: sheets.length - 1, x: mg + col * (W + sp), y: mg + row * (H + sp) });
            sheet.rows = Math.max(sheet.rows, row + 1);
            col++;
          }
          row++;
          place.set(ci + '|' + di, list);
        }
      }
    }
    const used = new Set();
    for (const s of sheets) {
      s.name = U.uniqueName(s.name, used);
      s.w = 2 * mg + s.cols * W + (s.cols - 1) * sp;
      s.h = 2 * mg + s.rows * H + (s.rows - 1) * sp;
      if (cfg.pot) { s.w = pot(s.w); s.h = pot(s.h); }
    }
    return { sheets, place };
  }

  return { plan };
})();
