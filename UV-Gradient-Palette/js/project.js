'use strict';
// Project state: face groups, the atlas (a hand-managed grid of gradient
// cells), and the UVs that map every group onto the cell it is assigned to.
//
// Cells are never created, merged or removed behind the user's back. The only
// automatic step is seeding the atlas once from the source colors on import.
// A group without a gradient is "unpainted": it shows a built-in black-to-white
// gradient that is not part of the atlas, until a gradient is assigned to it.

var GA = GA || {};

GA.project = (() => {
  const { DEFAULT_AO } = GA.ao;
  const { computeGroups } = GA.grouping;
  const {
    NO_EFFECT, applyEffect, cloneGradient, evalGradient, gradientFromColor, hexToRgb, paletteColor,
    rgbToOklab, variesAcross,
  } = GA.gradient;

  // type Axis = 'x' | 'y' | 'z';
  // type CellKind = 'linear' | 'radial' | 'square';

  /**
   * One gradient in the atlas. Linear cells run bottom (t = 0) to top (t = 1).
   * Radial and square cells run edge (t = 0) to center (t = 1), so `top` is the center color.
   * Radial measures distance from the center as a circle, square as concentric rectangles.
   */
  // interface Cell extends Effect {
  //   id: number;
  //   kind: CellKind;
  //   gradient: Gradient;
  // }

  /** Texture filtering for the preview and the exported GLB. */
  // type Filter = 'linear' | 'nearest';

  /** How a group's faces are projected into its cell. */
  // interface Mapping {
  //   /** Linear: the gradient runs along this axis. Radial and square: the projection faces along it. */
  //   axis: Axis;
  //   flip: boolean;
  //   /** Fit to this group's extent, to each connected part of it separately, or to the whole model. */
  //   range: 'group' | 'island' | 'model';
  //   /** UV scale about the middle of the cell. 1 = the fit exactly fills the cell. */
  //   scale: number;
  //   /** UV offset as a fraction of the cell (linear: along the gradient; radial and square: horizontal). */
  //   offset: number;
  //   /** Radial and square only: vertical offset. */
  //   offset2: number;
  // }

  // interface Group extends Mapping {
  //   id: number;
  //   name: string;
  //   faces: Uint32Array;
  //   /** Id of the cell this group is painted with. */
  //   cell: number;
  // }

  /** The `cell` of a group that has not been painted with any gradient yet. */
  const UNPAINTED = -1;

  /**
   * What unpainted groups show: black at the bottom to white at the top. It is
   * not part of the atlas: it has no slot, and cannot be edited or removed.
   */
  const BUILTIN = {
    id: UNPAINTED,
    kind: 'linear',
    gradient: { top: '#ffffff', bottom: '#000000', mid: null, midPos: 0.5 },
    ...NO_EFFECT,
  };

  const DEFAULT_MAPPING = { axis: 'y', flip: false, range: 'group', scale: 1, offset: 0, offset2: 0 };

  // interface Snapshot {
  //   mode: GroupMode;
  //   angle: number;
  //   cols: number;
  //   rows: number;
  //   atlasSize: number;
  //   inset: number;
  //   space: ColorSpace;
  //   filter: Filter;
  //   ao: AOSettings;
  //   decalImages: DecalImage[];
  //   decals: Decal[];
  //   activeDecal: number | null;
  //   slots: (Cell | null)[];
  //   groups: Group[];
  //   selection: number[];
  //   activeCell: number | null;
  // }

  const MAX_COLS = 32;
  const MAX_ROWS = 16;

  const cloneCell = (c) => (c ? { ...c, gradient: cloneGradient(c.gradient) } : null);
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  let nextGroupId = 1;
  let nextCellId = 1;
  let nextDecalId = 1;
  let nextImageId = 1;

  class Project {
    model = null;
    fileName = '';
    mode = 'material';
    angle = 30;
    groups = [];
    faceGroup = new Int32Array(0);
    selection = new Set();

    /** Atlas grid, row by row. A null slot is empty. */
    slots = [];
    cols = 8;
    rows = 1;
    atlasSize = 256;
    /** Texels kept clear at the edges of every cell. */
    inset = 1;
    space = 'oklab';
    /** Smooth (bilinear) or pixel (nearest) texture sampling. */
    filter = 'linear';
    /** Ambient occlusion settings. The baked map itself is kept outside the project state. */
    ao = { ...DEFAULT_AO };
    /** Images used by decals, and the decals themselves, in drawing order. */
    decalImages = [];
    decals = [];
    activeDecal = null;
    /** The cell shown in the gradient editor. */
    activeCell = null;
    canvas = document.createElement('canvas');
    /** Connected-island id per face, computed on first use. */
    islands = null;

    get cellW() {
      return this.atlasSize / this.cols;
    }
    get cellH() {
      return this.atlasSize / this.rows;
    }
    get cells() {
      return this.slots.filter((c) => !!c);
    }
    cell(id) {
      return id == null ? null : this.slots.find((c) => c?.id === id) ?? null;
    }
    slotOf(id) {
      return this.slots.findIndex((c) => c?.id === id);
    }
    groupsUsing(id) {
      return this.groups.filter((g) => g.cell === id);
    }
    groupOfFace(face) {
      return this.groups[this.faceGroup[face]] ?? null;
    }

    // ---- Model and grouping ------------------------------------------------

    setModel(model, fileName, mode) {
      this.model = model;
      this.fileName = fileName;
      this.islands = null;
      this.ao = { ...this.ao, enabled: false };
      this.decalImages = [];
      this.decals = [];
      this.activeDecal = null;
      this.selection.clear();
      this.mode = mode ?? this.pickMode(model);

      // Seed the atlas once: one linear gradient per distinct source color, or a
      // small starter palette when the source carries no color information.
      const colors = [...new Set(model.materials.map((m) => m.color))];
      const hasColor = colors.length > 1;
      const seeds = hasColor ? colors.slice(0, 255) : Array.from({ length: 6 }, (_, i) => paletteColor(i));
      let cols = 8;
      let rows = 1;
      while (cols * rows < seeds.length + 1) {
        if (rows * 2 <= cols && rows < MAX_ROWS) rows *= 2;
        else if (cols < MAX_COLS) cols *= 2;
        else rows *= 2;
      }
      this.cols = cols;
      this.rows = Math.min(rows, MAX_ROWS);
      this.slots = new Array(this.cols * this.rows).fill(null);
      seeds.slice(0, this.slots.length).forEach((color, i) => {
        this.slots[i] = { id: nextCellId++, kind: 'linear', gradient: gradientFromColor(color), ...NO_EFFECT };
      });
      const seeded = this.cells;
      this.activeCell = seeded[0].id;

      const result = computeGroups(model, this.mode, this.angle);
      const cellFor = (groupIndex) => {
        if (!hasColor) return seeded[groupIndex % seeded.length].id;
        const color = model.materials[result.material[groupIndex]].color;
        const at = colors.indexOf(color);
        return (seeded[at] ?? nearestCell(seeded, color)).id;
      };
      this.adopt(result.faceGroup, result.names, cellFor);
    }

    pickMode(model) {
      if (model.materials.length > 1) return 'material';
      if (model.meshes.length > 1) return 'object';
      return computeGroups(model, 'island', 0).names.length > 1 ? 'island' : 'angle';
    }

    /** Regroup the faces. Each new group keeps the gradient most of its faces already had. */
    setMode(mode, angle = this.angle) {
      const model = this.model;
      if (!model) return;
      const previous = new Int32Array(model.faceCount);
      for (const g of this.groups) for (let i = 0; i < g.faces.length; i++) previous[g.faces[i]] = g.cell;
      this.mode = mode;
      this.angle = angle;
      this.selection.clear();
      const result = computeGroups(model, mode, angle);
      const votes = result.names.map(() => new Map());
      for (let f = 0; f < model.faceCount; f++) {
        const tally = votes[result.faceGroup[f]];
        tally.set(previous[f], (tally.get(previous[f]) ?? 0) + 1);
      }
      this.adopt(result.faceGroup, result.names, (i) => {
        let best = -1;
        let count = -1;
        for (const [cell, n] of votes[i]) if (n > count) (best = cell), (count = n);
        return best;
      });
    }

    adopt(faceGroup, names, cellFor) {
      const lists = names.map(() => []);
      for (let f = 0; f < faceGroup.length; f++) lists[faceGroup[f]].push(f);
      this.groups = names.map((name, i) => ({
        id: nextGroupId++,
        name,
        faces: Uint32Array.from(lists[i]),
        cell: cellFor(i),
        ...DEFAULT_MAPPING,
      }));
      this.faceGroup = faceGroup;
      this.rebuild();
    }

    reindex() {
      const fg = new Int32Array(this.model.faceCount);
      this.groups.forEach((g, i) => {
        for (let k = 0; k < g.faces.length; k++) fg[g.faces[k]] = i;
      });
      this.faceGroup = fg;
    }

    /** Merge the selected groups into the first one selected in list order. */
    mergeSelection() {
      const picked = this.groups.filter((g) => this.selection.has(g));
      if (picked.length < 2) return null;
      const target = picked[0];
      const faces = new Uint32Array(picked.reduce((n, g) => n + g.faces.length, 0));
      let o = 0;
      for (const g of picked) {
        faces.set(g.faces, o);
        o += g.faces.length;
      }
      faces.sort();
      target.faces = faces;
      const removed = new Set(picked.slice(1));
      this.groups = this.groups.filter((g) => !removed.has(g));
      this.selection = new Set([target]);
      this.reindex();
      this.rebuild();
      return target;
    }

    // ---- Atlas cells -------------------------------------------------------

    /** Add a gradient in the first empty slot. Returns null when the grid is full. */
    addCell(kind, gradient, effect = NO_EFFECT) {
      const slot = this.slots.indexOf(null);
      if (slot < 0) return null;
      const cell = {
        id: nextCellId++,
        kind,
        gradient: cloneGradient(gradient),
        steps: effect.steps,
        dither: effect.dither,
        amount: effect.amount,
      };
      this.slots[slot] = cell;
      this.activeCell = cell.id;
      this.rebuild();
      return cell;
    }

    /**
     * Add several linear gradients at once, into the free slots in order.
     * Returns the cells that fit; the rest are left out when the grid is full.
     */
    addCells(gradients) {
      const added = [];
      for (const gradient of gradients) {
        const slot = this.slots.indexOf(null);
        if (slot < 0) break;
        const cell = { id: nextCellId++, kind: 'linear', gradient: cloneGradient(gradient), ...NO_EFFECT };
        this.slots[slot] = cell;
        added.push(cell);
      }
      if (added.length) {
        this.activeCell = added[0].id;
        this.rebuild();
      }
      return added;
    }

    /** Recolor several gradients in one go: one redraw of the atlas. */
    setCellGradients(changes) {
      for (const { id, patch } of changes) {
        const cell = this.cell(id);
        if (cell) Object.assign(cell.gradient, patch);
      }
      this.drawAtlas();
    }

    /** Remove a gradient. Refused while groups are still painted with it. */
    removeCell(id) {
      const slot = this.slotOf(id);
      if (slot < 0) return 'missing';
      if (this.groupsUsing(id).length) return 'in-use';
      this.slots[slot] = null;
      if (this.activeCell === id) {
        const near = this.slots.slice(0, slot).reverse().find((c) => c) ?? this.cells[0];
        this.activeCell = near?.id ?? null;
      }
      this.rebuild();
      return 'removed';
    }

    /**
     * Remove every gradient and leave every group unpainted. The grid and the
     * texture settings stay as they are, and so does each group's mapping.
     */
    clearAtlas() {
      this.slots = new Array(this.slots.length).fill(null);
      for (const g of this.groups) g.cell = UNPAINTED;
      this.activeCell = null;
      this.rebuild();
    }

    /** Groups that are not painted with any gradient and show the built-in one. */
    unpaintedGroups() {
      return this.groups.filter((g) => !this.cell(g.cell));
    }

    /**
     * The free slot that unpainted groups are laid out in, or -1 when there are
     * none or the atlas is full. In the working atlas that slot stays empty; the
     * built-in gradient is drawn into it only when the atlas is exported.
     */
    parkingSlot() {
      return this.unpaintedGroups().length ? this.slots.indexOf(null) : -1;
    }

    /**
     * The atlas as it is exported. While groups are still unpainted this is a
     * copy with the built-in gradient written into the parking slot, so the
     * exported model looks as it does in the preview. Throws when there is no
     * free slot to write it into.
     */
    exportCanvas() {
      const unpainted = this.unpaintedGroups().length;
      if (!unpainted) return this.canvas;
      const slot = this.parkingSlot();
      if (slot < 0) {
        throw new Error(
          `${unpainted} ${unpainted === 1 ? 'group is' : 'groups are'} still unpainted and the atlas has no free slot for the built-in gradient. Paint them, or add a column or row.`,
        );
      }
      const size = this.atlasSize;
      const copy = document.createElement('canvas');
      copy.width = copy.height = size;
      const ctx = copy.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(this.canvas, 0, 0);
      const image = ctx.getImageData(0, 0, size, size);
      this.paintCell(image.data, slot, BUILTIN);
      ctx.putImageData(image, 0, 0);
      return copy;
    }

    setCellGradient(id, patch) {
      const cell = this.cell(id);
      if (!cell) return;
      Object.assign(cell.gradient, patch);
      this.drawAtlas();
    }

    /** Change a cell's steps or dithering. Dithering changes how linear groups are mapped, so UVs are rewritten. */
    setCellEffect(id, patch) {
      const cell = this.cell(id);
      if (!cell) return;
      Object.assign(cell, patch);
      this.rebuild();
    }

    setCellKind(id, kind) {
      const cell = this.cell(id);
      if (!cell || cell.kind === kind) return;
      cell.kind = kind;
      this.rebuild();
    }

    assignCell(groups, id) {
      if (!this.cell(id)) return;
      for (const g of groups) g.cell = id;
      this.rebuild();
    }

    setMapping(groups, patch) {
      for (const g of groups) Object.assign(g, patch);
      this.writeUVs();
    }

    /** Resize the grid. Refused (returns false) when the gradients would not fit. */
    setGrid(cols, rows) {
      const cells = this.cells;
      if (cells.length > cols * rows) return false;
      const next = new Array(cols * rows).fill(null);
      const overflow = [];
      this.slots.forEach((c, i) => {
        if (!c) return;
        if (i < next.length) next[i] = c;
        else overflow.push(c);
      });
      // Cells that fall outside a smaller grid move into the first free slots.
      for (const c of overflow) next[next.indexOf(null)] = c;
      this.slots = next;
      this.cols = cols;
      this.rows = rows;
      this.rebuild();
      return true;
    }

    setAtlasOptions(patch) {
      Object.assign(this, patch);
      this.rebuild();
    }

    // ---- Drawing and UVs ---------------------------------------------------

    rebuild() {
      if (!this.model) return;
      // A group whose gradient is gone is unpainted, and the editor never shows a gradient that is gone.
      for (const g of this.groups) if (!this.cell(g.cell)) g.cell = UNPAINTED;
      if (!this.cell(this.activeCell)) this.activeCell = this.cells[0]?.id ?? null;
      this.drawAtlas();
      this.writeUVs();
    }

    insets() {
      return {
        x: Math.min(this.inset, Math.max(0.5, this.cellW / 2 - 0.5)),
        y: Math.min(this.inset, Math.max(0.5, this.cellH / 2 - 0.5)),
      };
    }

    drawAtlas() {
      const size = this.atlasSize;
      const canvas = this.canvas;
      if (canvas.width !== size) canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const image = ctx.createImageData(size, size);
      const data = image.data;
      // Empty slots: neutral grey, opaque (alpha would switch engines to blended import).
      for (let i = 0; i < data.length; i += 4) {
        data[i] = data[i + 1] = data[i + 2] = 96;
        data[i + 3] = 255;
      }
      this.slots.forEach((cell, i) => {
        if (cell) this.paintCell(data, i, cell);
      });
      ctx.putImageData(image, 0, 0);
    }

    /** Draw one gradient into the pixels of a slot. `data` is the RGBA of a whole atlas. */
    paintCell(data, i, cell) {
      const size = this.atlasSize;
      const { cols, cellW, cellH } = this;
      const inset = this.insets();
      const x0 = Math.round((i % cols) * cellW);
      const x1 = Math.round(((i % cols) + 1) * cellW);
      const y0 = Math.round(Math.floor(i / cols) * cellH);
      const y1 = Math.round((Math.floor(i / cols) + 1) * cellH);
      // Colors along the gradient, looked up per texel.
      const steps = 256;
      const lut = new Uint8Array((steps + 1) * 3);
      for (let k = 0; k <= steps; k++) {
        const c = evalGradient(cell.gradient, k / steps, this.space);
        lut[k * 3] = Math.round(c[0] * 255);
        lut[k * 3 + 1] = Math.round(c[1] * 255);
        lut[k * 3 + 2] = Math.round(c[2] * 255);
      }
      const plain = cell.steps < 2 && !variesAcross(cell);
      const linear = cell.kind === 'linear';
      const square = cell.kind === 'square';
      // Linear: rows past the inset repeat the end colors, which pads the cell against bleeding.
      const span = Math.max(1e-6, cellH - 2 * inset.y);
      // Radial: the unit circle of the projection maps onto the ellipse inscribed in the cell.
      // Square: the bounding rectangle of the projection maps onto the cell itself.
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const rx = Math.max(0.5, cellW / 2 - inset.x), ry = Math.max(0.5, cellH / 2 - inset.y);
      for (let y = y0; y < y1; y++) {
        const rowT = clamp((cellH - inset.y - (y - y0 + 0.5)) / span, 0, 1);
        const ny = (y + 0.5 - cy) / ry;
        let o = (y * size + x0) * 4;
        for (let x = x0; x < x1; x++, o += 4) {
          let t = rowT;
          if (!linear) {
            const nx = (x + 0.5 - cx) / rx;
            t = 1 - Math.min(1, square ? Math.max(Math.abs(nx), Math.abs(ny)) : Math.hypot(nx, ny));
          }
          if (!plain) t = applyEffect(t, x - x0, y - y0, cell, cell.id);
          const k = Math.round(t * steps) * 3;
          data[o] = lut[k];
          data[o + 1] = lut[k + 1];
          data[o + 2] = lut[k + 2];
        }
      }
    }

    writeUVs() {
      const model = this.model;
      if (!model) return;
      const { positions, faceMesh, meshes, bounds } = model;
      const size = this.atlasSize;
      const { cols, cellW, cellH } = this;
      const inset = this.insets();
      const lo = [bounds.min.x, bounds.min.y, bounds.min.z];
      const hi = [bounds.max.x, bounds.max.y, bounds.max.z];

      const park = this.parkingSlot();
      for (const g of this.groups) {
        // An unpainted group is laid out like a linear gradient in the parking slot, where
        // the built-in gradient is written on export. The preview does not read that slot:
        // it draws the built-in gradient from the `unpainted` attribute, set below.
        const own = this.cell(g.cell);
        const cell = own ?? BUILTIN;
        const slot = own ? this.slotOf(g.cell) : Math.max(0, park);
        const x0 = (slot % cols) * cellW;
        const y0 = Math.floor(slot / cols) * cellH;
        const a = g.axis === 'x' ? 0 : g.axis === 'y' ? 1 : 2;
        for (const faces of this.parts(g)) {
          if (cell.kind === 'linear') {
            let min = lo[a];
            let max = hi[a];
            if (g.range !== 'model') {
              min = Infinity;
              max = -Infinity;
              for (let i = 0; i < faces.length; i++) {
                const o = faces[i] * 9 + a;
                for (let k = 0; k < 9; k += 3) {
                  const d = positions[o + k];
                  if (d < min) min = d;
                  if (d > max) max = d;
                }
              }
            }
            const extent = max - min;
            const span = cellH - 2 * inset.y;
            // A plain cell is the same across its width, so every vertex sits on its center
            // column. A dithered cell is not: each face is laid across the width along
            // whichever of the two other axes lies more in its plane.
            const spread = variesAcross(cell);
            const p1 = a === 0 ? 2 : 0;
            const p2 = a === 1 ? 2 : 1;
            let lo1 = lo[p1], lo2 = lo[p2], width = Math.max(hi[p1] - lo[p1], hi[p2] - lo[p2]);
            if (spread && g.range !== 'model') {
              let hi1 = -Infinity, hi2 = -Infinity;
              lo1 = lo2 = Infinity;
              for (let i = 0; i < faces.length; i++) {
                const o = faces[i] * 9;
                for (let k = 0; k < 9; k += 3) {
                  const p = positions[o + k + p1], q = positions[o + k + p2];
                  if (p < lo1) lo1 = p;
                  if (p > hi1) hi1 = p;
                  if (q < lo2) lo2 = q;
                  if (q > hi2) hi2 = q;
                }
              }
              width = Math.max(hi1 - lo1, hi2 - lo2);
            }
            const uLeft = x0 + inset.x;
            const uSpan = cellW - 2 * inset.x;
            for (let i = 0; i < faces.length; i++) {
              const f = faces[i];
              const wm = meshes[faceMesh[f]];
              const local = (f - wm.faceStart) * 3;
              let across = -1;
              if (spread && width > 1e-9) {
                const o = f * 9;
                const ex = positions[o + 3] - positions[o], ey = positions[o + 4] - positions[o + 1], ez = positions[o + 5] - positions[o + 2];
                const fx = positions[o + 6] - positions[o], fy = positions[o + 7] - positions[o + 1], fz = positions[o + 8] - positions[o + 2];
                const normal = [ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx];
                across = Math.abs(normal[p1]) <= Math.abs(normal[p2]) ? p1 : p2;
              }
              for (let k = 0; k < 3; k++) {
                let t = extent > 1e-9 ? (positions[f * 9 + k * 3 + a] - min) / extent : 0.5;
                if (g.flip) t = 1 - t;
                t = clamp((t - 0.5) * g.scale + 0.5 + g.offset, 0, 1);
                wm.unpainted[local + k] = own ? -1 : t;
                const o = (local + k) * 2;
                const u =
                  across < 0
                    ? x0 + cellW / 2
                    : uLeft + clamp((positions[f * 9 + k * 3 + across] - (across === p1 ? lo1 : lo2)) / width, 0, 1) * uSpan;
                wm.uv[o] = u / size;
                // v = 0 is the top row of the image (glTF convention, texture.flipY = false).
                wm.uv[o + 1] = (y0 + inset.y + (1 - t) * span) / size;
              }
            }
          } else {
            // Planar projection along the axis. Radial fits the bounding circle to the
            // cell's ellipse; square fits the bounding rectangle to the cell's rectangle.
            const i1 = a === 0 ? 2 : 0;
            const i2 = a === 1 ? 2 : 1;
            let min1 = lo[i1], max1 = hi[i1], min2 = lo[i2], max2 = hi[i2];
            if (g.range !== 'model') {
              min1 = min2 = Infinity;
              max1 = max2 = -Infinity;
              for (let i = 0; i < faces.length; i++) {
                const o = faces[i] * 9;
                for (let k = 0; k < 9; k += 3) {
                  const p = positions[o + k + i1], q = positions[o + k + i2];
                  if (p < min1) min1 = p;
                  if (p > max1) max1 = p;
                  if (q < min2) min2 = q;
                  if (q > max2) max2 = q;
                }
              }
            }
            const c1 = (min1 + max1) / 2;
            const c2 = (min2 + max2) / 2;
            let reach1 = (max1 - min1) / 2;
            let reach2 = (max2 - min2) / 2;
            if (cell.kind === 'radial') {
              let radius = Math.hypot(reach1, reach2);
              if (g.range !== 'model') {
                radius = 0;
                for (let i = 0; i < faces.length; i++) {
                  const o = faces[i] * 9;
                  for (let k = 0; k < 9; k += 3) {
                    const d = Math.hypot(positions[o + k + i1] - c1, positions[o + k + i2] - c2);
                    if (d > radius) radius = d;
                  }
                }
              }
              reach1 = reach2 = radius;
            }
            const inv1 = reach1 > 1e-9 ? 1 / reach1 : 0;
            const inv2 = reach2 > 1e-9 ? 1 / reach2 : 0;
            const cx = x0 + cellW / 2, cy = y0 + cellH / 2;
            const rx = Math.max(0.5, cellW / 2 - inset.x), ry = Math.max(0.5, cellH / 2 - inset.y);
            for (let i = 0; i < faces.length; i++) {
              const f = faces[i];
              const wm = meshes[faceMesh[f]];
              const local = (f - wm.faceStart) * 3;
              for (let k = 0; k < 3; k++) {
                const p = f * 9 + k * 3;
                const dx = clamp((positions[p + i1] - c1) * inv1 * g.scale + g.offset, -1, 1);
                const dy = clamp((positions[p + i2] - c2) * inv2 * g.scale + g.offset2, -1, 1);
                const o = (local + k) * 2;
                wm.unpainted[local + k] = -1;
                wm.uv[o] = (cx + dx * rx) / size;
                wm.uv[o + 1] = (cy - dy * ry) / size;
              }
            }
          }
        }
      }
      for (const wm of meshes) {
        wm.uvAttr.needsUpdate = true;
        wm.unpaintedAttr.needsUpdate = true;
      }
    }

    /** The face sets a group is fitted to: the whole group, or each connected part on its own. */
    parts(g) {
      if (g.range !== 'island') return [g.faces];
      this.islands ??= computeGroups(this.model, 'island', 0).faceGroup;
      const byIsland = new Map();
      for (let i = 0; i < g.faces.length; i++) {
        const id = this.islands[g.faces[i]];
        let list = byIsland.get(id);
        if (!list) byIsland.set(id, (list = []));
        list.push(g.faces[i]);
      }
      return [...byIsland.values()].map((list) => Uint32Array.from(list));
    }

    /** Bounds of each face set a group is fitted to (at most `limit`), for drawing guides. */
    fitBounds(g, limit = 16) {
      const model = this.model;
      const p = model.positions;
      const cell = this.cell(g.cell);
      const a = g.axis === 'x' ? 0 : g.axis === 'y' ? 1 : 2;
      const i1 = a === 0 ? 2 : 0;
      const i2 = a === 1 ? 2 : 1;
      return this.parts(g).slice(0, limit).map((faces) => {
        const min = [Infinity, Infinity, Infinity];
        const max = [-Infinity, -Infinity, -Infinity];
        if (g.range === 'model') {
          model.bounds.min.toArray(min);
          model.bounds.max.toArray(max);
        } else {
          for (let i = 0; i < faces.length; i++) {
            const o = faces[i] * 9;
            for (let k = 0; k < 9; k++) {
              const v = p[o + k];
              if (v < min[k % 3]) min[k % 3] = v;
              if (v > max[k % 3]) max[k % 3] = v;
            }
          }
        }
        // Same circle the radial projection is fitted to.
        const c1 = (min[i1] + max[i1]) / 2;
        const c2 = (min[i2] + max[i2]) / 2;
        let radius = Math.hypot(max[i1] - min[i1], max[i2] - min[i2]) / 2;
        if (g.range !== 'model') {
          radius = 0;
          for (let i = 0; i < faces.length; i++) {
            const o = faces[i] * 9;
            for (let k = 0; k < 9; k += 3) radius = Math.max(radius, Math.hypot(p[o + k + i1] - c1, p[o + k + i2] - c2));
          }
        }
        return { kind: cell?.kind ?? ('linear'), axis: g.axis, flip: g.flip, min, max, radius };
      });
    }

    /**
     * Give the meshes the AO map's UV set (pixel positions per face corner, as
     * unwrapped for a map of the given size), or remove it when given null.
     */
    setAOUVs(uv, size = 1) {
      const model = this.model;
      if (!model) return;
      for (const wm of model.meshes) {
        const geometry = wm.mesh.geometry;
        if (!uv) {
          geometry.deleteAttribute('uv1');
          continue;
        }
        let attr = geometry.getAttribute('uv1');
        if (!attr) {
          attr = new THREE.BufferAttribute(new Float32Array(wm.faceCount * 6), 2);
          geometry.setAttribute('uv1', attr);
        }
        const out = attr.array;
        const first = wm.faceStart * 6;
        // v = 0 is the top row of the image, as for the atlas UVs.
        for (let i = 0; i < wm.faceCount * 6; i++) out[i] = uv[first + i] / size;
        attr.needsUpdate = true;
      }
    }

    // ---- Decals -------------------------------------------------------------

    newImageId() {
      return nextImageId++;
    }

    decal(id) {
      return id == null ? null : this.decals.find((d) => d.id === id) ?? null;
    }

    decalImage(id) {
      return this.decalImages.find((i) => i.id === id) ?? null;
    }

    /** Place an image on the surface. The image is registered on first use. */
    addDecal(image, mesh, position, normal, size) {
      if (!this.decalImage(image.id)) this.decalImages.push(image);
      const decal = {
        id: nextDecalId++,
        name: image.name,
        image: image.id,
        mesh,
        position: [position.x, position.y, position.z],
        normal: [normal.x, normal.y, normal.z],
        rotation: 0,
        size,
        tint: '#ffffff',
        opacity: 1,
        spread: false,
      };
      this.decals.push(decal);
      this.activeDecal = decal.id;
      return decal;
    }

    /** Remove a decal, and its image when no other decal shows it. */
    removeDecal(id) {
      const decal = this.decal(id);
      if (!decal) return;
      this.decals = this.decals.filter((d) => d !== decal);
      if (!this.decals.some((d) => d.image === decal.image)) {
        this.decalImages = this.decalImages.filter((i) => i.id !== decal.image);
      }
      if (this.activeDecal === id) this.activeDecal = null;
    }

    /** Flat list of face ids covered by the selection. */
    selectedFaces() {
      let total = 0;
      for (const g of this.selection) total += g.faces.length;
      const out = new Uint32Array(total);
      let o = 0;
      for (const g of this.selection) {
        out.set(g.faces, o);
        o += g.faces.length;
      }
      return out;
    }

    // ---- Snapshots (undo, redo, project files) -----------------------------

    /** A copy of everything editable. Face lists are shared: they are never changed in place. */
    snapshot() {
      return {
        mode: this.mode,
        angle: this.angle,
        cols: this.cols,
        rows: this.rows,
        atlasSize: this.atlasSize,
        inset: this.inset,
        space: this.space,
        filter: this.filter,
        ao: { ...this.ao },
        // Image records are never changed after loading, so snapshots share them.
        decalImages: [...this.decalImages],
        decals: this.decals.map((d) => ({ ...d, position: [...d.position], normal: [...d.normal] })),
        activeDecal: this.activeDecal,
        slots: this.slots.map(cloneCell),
        groups: this.groups.map((g) => ({ ...g })),
        selection: this.groups.filter((g) => this.selection.has(g)).map((g) => g.id),
        activeCell: this.activeCell,
      };
    }

    restore(s) {
      if (!this.model) return;
      this.mode = s.mode;
      this.angle = s.angle;
      this.cols = s.cols;
      this.rows = s.rows;
      this.atlasSize = s.atlasSize;
      this.inset = s.inset;
      this.space = s.space;
      this.filter = s.filter;
      this.ao = { ...s.ao };
      this.decalImages = [...s.decalImages];
      this.decals = s.decals.map((d) => ({ ...d, position: [...d.position], normal: [...d.normal] }));
      this.activeDecal = this.decals.some((d) => d.id === s.activeDecal) ? s.activeDecal : null;
      for (const d of this.decals) nextDecalId = Math.max(nextDecalId, d.id + 1);
      for (const i of this.decalImages) nextImageId = Math.max(nextImageId, i.id + 1);
      this.slots = s.slots.map(cloneCell);
      this.groups = s.groups.map((g) => ({ ...g }));
      const picked = new Set(s.selection);
      this.selection = new Set(this.groups.filter((g) => picked.has(g.id)));
      this.activeCell = s.activeCell;
      for (const c of this.cells) nextCellId = Math.max(nextCellId, c.id + 1);
      for (const g of this.groups) nextGroupId = Math.max(nextGroupId, g.id + 1);
      this.reindex();
      this.rebuild();
    }
  }

  function nearestCell(cells, color) {
    const target = rgbToOklab(hexToRgb(color));
    let best = cells[0];
    let bestD = Infinity;
    for (const c of cells) {
      const a = rgbToOklab(hexToRgb(c.gradient.top));
      const b = rgbToOklab(hexToRgb(c.gradient.bottom));
      const d = Math.hypot((a[0] + b[0]) / 2 - target[0], (a[1] + b[1]) / 2 - target[1], (a[2] + b[2]) / 2 - target[2]);
      if (d < bestD) (best = c), (bestD = d);
    }
    return best;
  }

  return {
    UNPAINTED, BUILTIN, DEFAULT_MAPPING, MAX_COLS, MAX_ROWS, Project,
  };
})();
