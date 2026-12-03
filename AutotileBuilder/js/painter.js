'use strict';
// A zoomable canvas view (fit or a fixed zoom) and the paintable test map.
AT.View = class View {
  constructor(stage, canvas) {
    this.stage = stage;
    this.canvas = canvas;
    this.zoom = 'fit';
    this.w = 1;
    this.h = 1;
    this.s = 1;
  }
  setContent(w, h) { this.w = Math.max(1, w); this.h = Math.max(1, h); }
  scale() {
    if (this.zoom !== 'fit') return +this.zoom;
    const aw = Math.max(40, this.stage.clientWidth - 26), ah = Math.max(40, this.stage.clientHeight - 26);
    let s = Math.min(aw / this.w, ah / this.h);
    // Whole-number zoom keeps pixels even; below 4× that would waste too much room, so keep the exact fit.
    if (s >= 4) s = Math.min(16, Math.floor(s));
    return s;
  }
  // draw(g, k): g has an identity transform; k = device pixels per content pixel.
  render(draw) {
    const s = (this.s = this.scale());
    const dpr = window.devicePixelRatio || 1;
    const cw = Math.max(1, Math.round(this.w * s)), ch = Math.max(1, Math.round(this.h * s));
    this.canvas.style.width = cw + 'px';
    this.canvas.style.height = ch + 'px';
    const W = Math.max(1, Math.round(cw * dpr)), H = Math.max(1, Math.round(ch * dpr));
    if (this.canvas.width !== W) this.canvas.width = W;
    if (this.canvas.height !== H) this.canvas.height = H;
    const g = this.canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    const k = W / this.w;
    g.imageSmoothingEnabled = k < 1;
    g.imageSmoothingQuality = 'high';
    draw(g, k);
  }
  toContent(ev) {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * this.w, y: ((ev.clientY - r.top) / r.height) * this.h };
  }
  // Draw an image covering content rect (x, y, w, h), snapped to device pixels.
  static place(g, k, img, x, y, w, h) {
    const x0 = Math.round(x * k), y0 = Math.round(y * k);
    g.drawImage(img, x0, y0, Math.round((x + w) * k) - x0, Math.round((y + h) * k) - y0);
  }
};

AT.MapPainter = class MapPainter {
  constructor(stage, canvas, hooks) {
    this.view = new AT.View(stage, canvas);
    this.canvas = canvas;
    this.hooks = hooks;
    this.w = 24;
    this.h = 16;
    this.cells = new Uint8Array(this.w * this.h);
    this.setKey = 'blob';
    this.T = 16;
    this.tiles = null;
    this.bg = null;
    this.showGrid = true;
    this.showNums = false;
    this.hover = null;
    this.paint = null;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', (e) => this.up(e));
    canvas.addEventListener('pointerleave', () => { if (!this.paint) { this.hover = null; this.render(); this.hooks.onHover(null); } });
  }

  filled(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.cells[y * this.w + x] === 1; }

  setMap(w, h, cells) {
    const old = this.cells, ow = this.w, oh = this.h;
    this.w = w; this.h = h;
    this.cells = new Uint8Array(w * h);
    if (cells) this.cells.set(cells.subarray(0, w * h));
    else for (let y = 0; y < Math.min(h, oh); y++) for (let x = 0; x < Math.min(w, ow); x++) this.cells[y * w + x] = old[y * ow + x];
  }
  setTiles(setKey, T, tiles, bg) { this.setKey = setKey; this.T = T; this.tiles = tiles; this.bg = bg; }

  // Smooth random blobs: value noise on the cell grid, thresholded, then one smoothing pass.
  random(seed) {
    const r = AT.util.rng(seed);
    const sc = 3.5 + r() * 3;
    const gw = Math.ceil(this.w / sc) + 2, gh = Math.ceil(this.h / sc) + 2;
    const lat = Array.from({ length: gw * gh }, () => r());
    const at = (i, j) => lat[j * gw + i];
    const v = new Float32Array(this.w * this.h);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const u = x / sc, w = y / sc, i = Math.floor(u), j = Math.floor(w);
        let fx = u - i, fy = w - j;
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const a = at(i, j) + (at(i + 1, j) - at(i, j)) * fx, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx;
        v[y * this.w + x] = a + (b - a) * fy + (r() - 0.5) * 0.18;
      }
    }
    for (let i = 0; i < v.length; i++) this.cells[i] = v[i] > 0.5 ? 1 : 0;
    const next = new Uint8Array(this.cells.length);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && this.filled(x + dx, y + dy)) n++;
        const c = this.cells[y * this.w + x];
        next[y * this.w + x] = n >= 5 ? 1 : n <= 2 ? 0 : c;
      }
    }
    this.cells = next;
  }
  fill(v) { this.cells.fill(v ? 1 : 0); }

  cellAt(e) {
    const p = this.view.toContent(e);
    return { x: Math.floor(p.x / this.T), y: Math.floor(p.y / this.T), px: p.x, py: p.y };
  }
  set(x, y, v) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    const i = y * this.w + x;
    if (this.cells[i] === v) return false;
    this.cells[i] = v;
    return true;
  }
  down(e) {
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    try { this.canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic events */ }
    const c = this.cellAt(e);
    this.paint = { v: e.button === 2 ? 0 : 1, x: c.x, y: c.y };
    this.set(c.x, c.y, this.paint.v);
    this.hover = c;
    this.render();
    this.reportHover();
  }
  move(e) {
    const c = this.cellAt(e);
    if (this.paint) {
      // Bresenham line from the last cell so fast strokes leave no gaps.
      let x0 = this.paint.x, y0 = this.paint.y;
      const x1 = c.x, y1 = c.y, dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        this.set(x0, y0, this.paint.v);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
      this.paint.x = c.x; this.paint.y = c.y;
    }
    const changed = !this.hover || this.hover.x !== c.x || this.hover.y !== c.y || this.setKey === 'corner';
    this.hover = c;
    if (changed || this.paint) { this.render(); this.reportHover(); }
  }
  up() {
    if (!this.paint) return;
    this.paint = null;
    this.hooks.onChange();
  }

  // Tile under the pointer: a cell (blob / edge) or a shifted tile (corner).
  hoverTile() {
    const h = this.hover;
    if (!h) return null;
    const T = this.T;
    if (this.setKey === 'corner') {
      const i = Math.floor((h.px - T / 2) / T), j = Math.floor((h.py - T / 2) / T);
      return { i, j, x: i * T + T / 2, y: j * T + T / 2, id: AT.rules.tileAt('corner', (a, b) => this.filled(a, b), i, j) };
    }
    if (h.x < 0 || h.y < 0 || h.x >= this.w || h.y >= this.h) return null;
    const f = this.filled(h.x, h.y);
    return { i: h.x, j: h.y, x: h.x * T, y: h.y * T, id: f ? AT.rules.tileAt(this.setKey, (a, b) => this.filled(a, b), h.x, h.y) : -1 };
  }
  reportHover() {
    const t = this.hoverTile();
    if (!t) { this.hooks.onHover(null); return; }
    const R = AT.rules;
    if (t.id < 0) { this.hooks.onHover(`Cell ${t.i}, ${t.j} · empty`); return; }
    const mask = R.maskOfId(this.setKey, t.id);
    const nb = R.neighbours(this.setKey, mask);
    const on = Object.keys(nb).filter((k) => nb[k]);
    if (this.setKey === 'corner') this.hooks.onHover(`Tile ${t.i}, ${t.j} · tile ${t.id} · inside corners: ${on.join(' ') || 'none'}`);
    else this.hooks.onHover(`Cell ${t.i}, ${t.j} · tile ${t.id} · mask ${mask} · neighbours: ${on.join(' ') || 'none'}`);
  }

  render() {
    const T = this.T, W = this.w * T, H = this.h * T;
    this.view.setContent(W, H);
    this.view.render((g, k) => {
      if (!this.tiles) return;
      const P = AT.View.place;
      const filled = (a, b) => this.filled(a, b);
      if (this.setKey === 'corner') {
        for (let j = -1; j < this.h; j++) for (let i = -1; i < this.w; i++) P(g, k, this.tiles[AT.rules.tileAt('corner', filled, i, j)], i * T + T / 2, j * T + T / 2, T, T);
      } else {
        for (let y = 0; y < this.h; y++) {
          for (let x = 0; x < this.w; x++) {
            if (this.filled(x, y)) P(g, k, this.tiles[AT.rules.tileAt(this.setKey, filled, x, y)], x * T, y * T, T, T);
            else if (this.bg) P(g, k, this.bg, x * T, y * T, T, T);
          }
        }
      }
      const off = this.setKey === 'corner' ? T / 2 : 0;
      if (this.showGrid && T * k >= 8) {
        g.save();
        g.strokeStyle = 'rgba(255,255,255,.35)';
        g.lineWidth = 1;
        g.beginPath();
        for (let x = off; x <= W; x += T) { const X = Math.round(x * k) + 0.5; g.moveTo(X, 0); g.lineTo(X, H * k); }
        for (let y = off; y <= H; y += T) { const Y = Math.round(y * k) + 0.5; g.moveTo(0, Y); g.lineTo(W * k, Y); }
        g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.25)';
        g.beginPath();
        for (let x = off; x <= W; x += T) { const X = Math.round(x * k) + 1.5; g.moveTo(X, 0); g.lineTo(X, H * k); }
        for (let y = off; y <= H; y += T) { const Y = Math.round(y * k) + 1.5; g.moveTo(0, Y); g.lineTo(W * k, Y); }
        g.stroke();
        if (this.setKey === 'corner' && T * k >= 10) {
          // The painted samples are the tiles' corner points.
          const r = Math.max(2, Math.min(5, T * k * 0.08));
          for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
              g.beginPath();
              g.arc((x + 0.5) * T * k, (y + 0.5) * T * k, r, 0, Math.PI * 2);
              g.fillStyle = this.filled(x, y) ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.35)';
              g.strokeStyle = 'rgba(0,0,0,.6)';
              g.fill(); g.stroke();
            }
          }
        }
        g.restore();
      }
      if (this.showNums && T * k >= 16) {
        g.save();
        g.font = `600 ${Math.max(9, Math.min(14, T * k * 0.3))}px ui-monospace, Consolas, monospace`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(0,0,0,.75)';
        g.fillStyle = '#fff';
        const label = (id, cx, cy) => { g.strokeText(String(id), cx * k, cy * k); g.fillText(String(id), cx * k, cy * k); };
        if (this.setKey === 'corner') {
          for (let j = -1; j < this.h; j++) for (let i = -1; i < this.w; i++) label(AT.rules.tileAt('corner', filled, i, j), (i + 1) * T, (j + 1) * T);
        } else {
          for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.filled(x, y)) label(AT.rules.tileAt(this.setKey, filled, x, y), (x + 0.5) * T, (y + 0.5) * T);
        }
        g.restore();
      }
      const t = this.hoverTile();
      if (t) {
        g.save();
        g.strokeStyle = '#2dd4bf';
        g.lineWidth = 2;
        g.strokeRect(Math.round(t.x * k) + 1, Math.round(t.y * k) + 1, Math.round(T * k) - 2, Math.round(T * k) - 2);
        g.restore();
      }
    });
  }
};
