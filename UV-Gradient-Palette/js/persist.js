'use strict';
// Project files: one JSON document holding the source model (so the file is
// self-contained), the atlas, and every group with its mapping.

var GA = GA || {};

GA.persist = (() => {
  const { DEFAULT_MAPPING } = GA.project;
  const { normalizeHex } = GA.gradient;
  const { DEFAULT_AO } = GA.ao;

  const PROJECT_SUFFIX = '.gradient-atlas.json';
  const FORMAT = 'gradient-atlas-project';
  const VERSION = 1;

  // type Source = { kind: 'sample' } | { kind: 'files'; files: File[] };

  // interface StoredFile {
  //   name: string;
  //   data: string; // base64
  // }

  // interface ProjectFile {
  //   format: typeof FORMAT;
  //   version: number;
  //   name: string;
  //   source: { kind: 'sample' } | { kind: 'files'; files: StoredFile[] };
  //   state: {
  //     mode: Snapshot['mode'];
  //     angle: number;
  //     cols: number;
  //     rows: number;
  //     atlasSize: number;
  //     inset: number;
  //     space: Snapshot['space'];
  //     filter?: Snapshot['filter'];
  //     ao?: Partial<AOSettings>;
  //     decalImages?: DecalImage[];
  //     decals?: Decal[];
  //     slots: (Cell | null)[];
  //     activeCell: number | null;
  //     faceCount: number;
  //     /** Group index per face: base64 of a little-endian Uint32Array. */
  //     faceGroup: string;
  //     groups: (Mapping & { name: string; cell: number })[];
  //   };
  // }

  function toBase64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }

  function fromBase64(text) {
    const raw = atob(text);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  async function serializeProject(project, source) {
    const model = project.model;
    const faceGroup = new Uint32Array(model.faceCount);
    project.groups.forEach((g, i) => {
      for (let k = 0; k < g.faces.length; k++) faceGroup[g.faces[k]] = i;
    });
    const snap = project.snapshot();
    const file = {
      format: FORMAT,
      version: VERSION,
      name: project.fileName,
      source:
        source.kind === 'sample'
          ? { kind: 'sample' }
          : {
              kind: 'files',
              files: await Promise.all(
                source.files.map(async (f) => ({ name: f.name, data: toBase64(new Uint8Array(await f.arrayBuffer())) })),
              ),
            },
      state: {
        mode: snap.mode,
        angle: snap.angle,
        cols: snap.cols,
        rows: snap.rows,
        atlasSize: snap.atlasSize,
        inset: snap.inset,
        space: snap.space,
        filter: snap.filter,
        ao: snap.ao,
        decalImages: snap.decalImages,
        decals: snap.decals,
        slots: snap.slots,
        activeCell: snap.activeCell,
        faceCount: model.faceCount,
        faceGroup: toBase64(new Uint8Array(faceGroup.buffer)),
        groups: snap.groups.map((g) => ({
          name: g.name, cell: g.cell, axis: g.axis, flip: g.flip, range: g.range,
          scale: g.scale, offset: g.offset, offset2: g.offset2,
        })),
      },
    };
    return JSON.stringify(file);
  }

  /** Parse a project file. Returns null when the text is some other JSON document. */
  function parseProject(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return null;
    }
    if (!data || data.format !== FORMAT) return null;
    if (data.version > VERSION) throw new Error('This project was saved by a newer version of Gradient Atlas.');
    if (!data.state || !data.source) throw new Error('The project file is incomplete.');
    return data;
  }

  function sourceFiles(file) {
    if (file.source.kind !== 'files') return [];
    return file.source.files.map((f) => new File([fromBase64(f.data)], f.name));
  }

  /** Rebuild an editable snapshot from a project file, checked against the loaded model. */
  function snapshotFromFile(file, faceCount) {
    const s = file.state;
    if (s.faceCount !== faceCount) {
      throw new Error('The project does not match its model: the triangle count differs.');
    }
    const bytes = fromBase64(s.faceGroup);
    const faceGroup = new Uint32Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 4));
    if (faceGroup.length !== faceCount) throw new Error('The project file is damaged: the face table has the wrong size.');

    const lists = s.groups.map(() => []);
    for (let f = 0; f < faceCount; f++) {
      const list = lists[faceGroup[f]];
      if (!list) throw new Error('The project file is damaged: a face points at a missing group.');
      list.push(f);
    }
    const slots = s.slots.map((c) => {
      if (!c) return null;
      const top = normalizeHex(String(c.gradient?.top ?? ''));
      const bottom = normalizeHex(String(c.gradient?.bottom ?? ''));
      if (!top || !bottom) throw new Error('The project file is damaged: a gradient has an invalid color.');
      const mid = c.gradient.mid ? normalizeHex(String(c.gradient.mid)) : null;
      return {
        id: Number(c.id),
        kind: c.kind === 'radial' || c.kind === 'square' ? c.kind : 'linear',
        gradient: { top, bottom, mid, midPos: Number(c.gradient.midPos) || 0.5 },
        // Files saved before steps and dithering existed have none of these.
        steps: Number.isFinite(c.steps) && c.steps >= 2 ? Math.min(64, Math.round(c.steps)) : 0,
        dither: c.dither === 'ordered' || c.dither === 'noise' ? c.dither : 'none',
        amount: Number.isFinite(c.amount) ? Math.min(1, Math.max(0, c.amount)) : 0,
      };
    });
    if (slots.length !== s.cols * s.rows) {
      throw new Error('The project file is damaged: the atlas grid is inconsistent.');
    }
    const groups = s.groups
      .map((g, i) => ({
        ...DEFAULT_MAPPING,
        id: i + 1,
        name: String(g.name),
        faces: Uint32Array.from(lists[i]),
        cell: Number(g.cell),
        axis: g.axis === 'x' || g.axis === 'z' ? g.axis : ('y'),
        flip: !!g.flip,
        range: g.range === 'model' || g.range === 'island' ? g.range : ('group'),
        scale: Number.isFinite(g.scale) ? g.scale : 1,
        offset: Number.isFinite(g.offset) ? g.offset : 0,
        offset2: Number.isFinite(g.offset2) ? g.offset2 : 0,
      }))
      .filter((g) => g.faces.length > 0);
    return {
      mode: s.mode,
      angle: s.angle,
      cols: s.cols,
      rows: s.rows,
      atlasSize: s.atlasSize,
      inset: s.inset,
      space: s.space,
      filter: s.filter === 'nearest' ? 'nearest' : 'linear',
      ao: readAO(s.ao),
      ...readDecals(s.decalImages, s.decals),
      activeDecal: null,
      slots,
      groups,
      selection: [],
      activeCell: s.activeCell,
    };
  }

  function readAO(raw) {
    const num = (v, lo, hi, fallback) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
    return {
      enabled: !!raw?.enabled,
      strength: num(raw?.strength, 0, 1, DEFAULT_AO.strength),
      distance: num(raw?.distance, 0.01, 1, DEFAULT_AO.distance),
      samples: Math.round(num(raw?.samples, 8, 256, DEFAULT_AO.samples)),
      ground: raw?.ground === undefined ? DEFAULT_AO.ground : !!raw.ground,
      perObject: !!raw?.perObject,
      size: [128, 256, 512, 1024].includes(raw?.size) ? raw.size : DEFAULT_AO.size,
    };
  }

  function readDecals(rawImages, rawDecals) {
    const decalImages = [];
    for (const i of Array.isArray(rawImages) ? rawImages : []) {
      if (typeof i?.url !== 'string' || !i.url.startsWith('data:image/') || !(i.width > 0) || !(i.height > 0)) continue;
      decalImages.push({ id: Number(i.id), name: String(i.name ?? 'Decal'), url: i.url, width: i.width, height: i.height });
    }
    const known = new Set(decalImages.map((i) => i.id));
    const vec = (v) =>
      Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));
    const decals = [];
    for (const d of Array.isArray(rawDecals) ? rawDecals : []) {
      if (!known.has(d?.image) || !vec(d.position) || !vec(d.normal) || !(d.size > 0)) continue;
      decals.push({
        id: Number(d.id),
        name: String(d.name ?? 'Decal'),
        image: d.image,
        mesh: Math.max(0, Math.round(Number(d.mesh) || 0)),
        position: [d.position[0], d.position[1], d.position[2]],
        normal: [d.normal[0], d.normal[1], d.normal[2]],
        rotation: Number.isFinite(d.rotation) ? d.rotation : 0,
        size: d.size,
        // Files saved before tint, opacity and spanning existed have none of these.
        tint: normalizeHex(String(d.tint ?? '')) ?? '#ffffff',
        opacity: typeof d.opacity === 'number' && Number.isFinite(d.opacity) ? Math.min(1, Math.max(0, d.opacity)) : 1,
        spread: !!d.spread,
      });
    }
    return { decalImages: decalImages.filter((i) => decals.some((d) => d.image === i.id)), decals };
  }

  return {
    PROJECT_SUFFIX, serializeProject, parseProject, sourceFiles, snapshotFromFile,
  };
})();
