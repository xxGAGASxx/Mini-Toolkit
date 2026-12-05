'use strict';
// Export: renders every frame of every exported clip in every rendered direction into sheets (or
// single PNGs), writes the JSON that says where each frame is, and makes GIFs.
const Exporter = (() => {
  // Exported clips with unique, file-safe names and their frame times.
  function clips() {
    const cfg = ST.cfg;
    const list = ST.clips.length ? ST.clips.filter(c => c.include) : [Anim.STILL];
    const used = new Set();
    return list.map(e => {
      const ft = Anim.frameTimes(e, cfg.fps);
      return { entry: e, name: U.uniqueName(U.safeName(e.name, 'clip'), used), times: ft.times, ms: ft.ms, fps: ft.fps, loop: e.clip ? !!e.loop : false };
    });
  }

  function plan() {
    const cl = clips();
    const dirs = ST.dirs.filter(d => d.render);
    const lay = Layout.plan(ST.cfg, cl.map(c => ({ name: c.name, frames: c.times.length })), dirs);
    return { clips: cl, dirs, lay };
  }

  const baseName = () => U.safeName(ST.cfg.baseName, 'sprite');
  const fileName = (c, d, fi, suffix) => `${c.name}/${d.name}_${U.pad(fi)}${suffix}.png`;

  function buildJson(p) {
    const cfg = ST.cfg, fit = ST.fit, persp = cfg.projection === 'persp';
    const out = {
      generator: '3D-2-Sprite',
      version: 1,
      frame: { w: cfg.cellW, h: cfg.cellH },
      pivot: { x: fit.px, y: fit.py, nx: +(fit.px / cfg.cellW).toFixed(5), ny: +(1 - fit.py / cfg.cellH).toFixed(5) },
      pixelsPerUnit: persp ? null : +fit.scale.toFixed(4),
      camera: persp ? { projection: 'perspective', pitch: cfg.pitch, distance: cfg.distance } : { projection: 'orthographic', pitch: cfg.pitch },
      style: cfg.mode === 'pixel' ? 'pixel' : 'smooth',
      angles: 'degrees on the ground, counter-clockwise: 0 = facing right (E), 90 = facing away (N), 180 = left (W), 270 = facing the camera (S)',
      directions: ST.dirs.map(d => (d.render ? { name: d.name, angle: d.angle } : { name: d.name, angle: d.angle, mirrorOf: ST.dirs[d.mirrorOf].name, flipX: true }))
    };
    if (cfg.normalPass) out.normalMap = cfg.normalFlipY ? 'directx (green down)' : 'opengl (green up)';
    if (!p.lay.files) {
      out.sheets = p.lay.sheets.map(s => {
        const o = { image: s.name + '.png', w: s.w, h: s.h };
        if (cfg.normalPass) o.normal = s.name + '_n.png';
        if (cfg.shadow === 'sheet') o.shadow = s.name + '_shadow.png';
        return o;
      });
    }
    out.clips = p.clips.map((c, ci) => {
      const dirs = {};
      p.dirs.forEach((d, di) => {
        if (p.lay.files) {
          dirs[d.name] = c.times.map((t, fi) => {
            const o = { image: fileName(c, d, fi, '') };
            if (cfg.normalPass) o.normal = fileName(c, d, fi, '_n');
            if (cfg.shadow === 'sheet') o.shadow = fileName(c, d, fi, '_shadow');
            return o;
          });
        } else {
          dirs[d.name] = p.lay.place.get(ci + '|' + di).map(f => ({ sheet: f.sheet, x: f.x, y: f.y }));
        }
      });
      return { name: c.name, fps: c.fps, frameMs: +c.ms.toFixed(3), loop: c.loop, frames: c.times.length, directions: dirs };
    });
    return out;
  }

  function blit(src, w, h, dst, dw, x, y) {
    for (let r = 0; r < h; r++) dst.set(src.subarray(r * w * 4, (r + 1) * w * 4), ((y + r) * dw + x) * 4);
  }

  function flatNormals(n) {
    const a = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) { a[i * 4] = 128; a[i * 4 + 1] = 128; a[i * 4 + 2] = 255; }
    return a;
  }

  // Returns { files: [{ name, data, compress }], plan, json } or null when cancelled.
  async function bake(onProgress, cancelled) {
    const cfg = ST.cfg, W = cfg.cellW, H = cfg.cellH;
    const p = plan();
    if (p.lay.error) throw new Error(p.lay.error);
    const withN = cfg.normalPass, withS = cfg.shadow === 'sheet';
    const total = p.clips.reduce((s, c) => s + c.times.length, 0) * p.dirs.length;
    const files = [];
    const bufs = p.lay.files ? [] : p.lay.sheets.map(s => ({
      color: new Uint8ClampedArray(s.w * s.h * 4),
      normal: withN ? flatNormals(s.w * s.h) : null,
      shadow: withS ? new Uint8ClampedArray(s.w * s.h * 4) : null
    }));
    let done = 0, t0 = performance.now();
    for (let ci = 0; ci < p.clips.length; ci++) {
      const c = p.clips[ci];
      for (let di = 0; di < p.dirs.length; di++) {
        const d = p.dirs[di];
        for (let fi = 0; fi < c.times.length; fi++) {
          const r = Sprite.render(c.entry, c.times[fi], d, { normal: withN });
          if (p.lay.files) {
            files.push({ name: fileName(c, d, fi, ''), data: await Png.encode(r.color, W, H) });
            if (r.normal) files.push({ name: fileName(c, d, fi, '_n'), data: await Png.encode(r.normal, W, H) });
            if (r.shadow) files.push({ name: fileName(c, d, fi, '_shadow'), data: await Png.encode(r.shadow, W, H) });
          } else {
            const f = p.lay.place.get(ci + '|' + di)[fi];
            const sw = p.lay.sheets[f.sheet].w, b = bufs[f.sheet];
            blit(r.color, W, H, b.color, sw, f.x, f.y);
            if (r.normal) blit(r.normal, W, H, b.normal, sw, f.x, f.y);
            if (r.shadow) blit(r.shadow, W, H, b.shadow, sw, f.x, f.y);
          }
          done++;
          if (performance.now() - t0 > 30) {
            onProgress(0.9 * done / total, `Rendering frame ${done} of ${total}`);
            await U.tick();
            if (cancelled()) return null;
            t0 = performance.now();
          }
        }
      }
    }
    for (let si = 0; si < bufs.length; si++) {
      const s = p.lay.sheets[si], b = bufs[si];
      onProgress(0.9 + 0.1 * si / bufs.length, `Writing ${s.name}.png`);
      await U.tick();
      if (cancelled()) return null;
      files.push({ name: s.name + '.png', data: await Png.encode(b.color, s.w, s.h) });
      if (b.normal) files.push({ name: s.name + '_n.png', data: await Png.encode(b.normal, s.w, s.h) });
      if (b.shadow) files.push({ name: s.name + '_shadow.png', data: await Png.encode(b.shadow, s.w, s.h) });
    }
    const json = buildJson(p);
    files.push({ name: baseName() + '.json', data: JSON.stringify(json, null, 2), compress: true });
    onProgress(1, 'Done');
    return { files, plan: p, json };
  }

  // Animated GIF of one clip in one direction (mirrored directions are flipped).
  // opt: { scale, bg: 'transparent' | 'color', color: '#rrggbb' }
  async function gif(entry, dir, opt, onProgress, cancelled) {
    const cfg = ST.cfg, W = cfg.cellW, H = cfg.cellH, sc = opt.scale;
    const src = dir.render ? dir : ST.dirs[dir.mirrorOf];
    const flip = !dir.render;
    const ft = Anim.frameTimes(entry, cfg.fps);
    const frames = [];
    for (let i = 0; i < ft.times.length; i++) {
      frames.push(Sprite.render(entry, ft.times[i], src, { composeShadow: true }).color);
      if (i % 4 === 3) {
        if (onProgress) onProgress(0.8 * (i + 1) / ft.times.length, `Rendering frame ${i + 1} of ${ft.times.length}`);
        await U.tick();
        if (cancelled && cancelled()) return null;
      }
    }
    const solid = opt.bg === 'color' ? U.hexToRgb(opt.color) : null;
    for (const px of frames) {
      for (let i = 0; i < px.length; i += 4) {
        const a = px[i + 3];
        if (solid) {
          const k = a / 255;
          px[i] = px[i] * k + solid[0] * (1 - k);
          px[i + 1] = px[i + 1] * k + solid[1] * (1 - k);
          px[i + 2] = px[i + 2] * k + solid[2] * (1 - k);
          px[i + 3] = 255;
        } else {
          px[i + 3] = a >= 128 ? 255 : 0;
        }
      }
    }
    // Exact colors when there are few enough, else a median-cut palette.
    const reserve = solid ? 0 : 1;
    const exact = new Map();
    let fits = true;
    outer: for (const px of frames) {
      for (let i = 0; i < px.length; i += 4) {
        if (!px[i + 3]) continue;
        const k = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
        if (!exact.has(k)) {
          exact.set(k, exact.size);
          if (exact.size > 256 - reserve) { fits = false; break outer; }
        }
      }
    }
    let palette, lookup;
    if (fits) {
      palette = [...exact.keys()].map(k => [(k >> 16) & 255, (k >> 8) & 255, k & 255]);
      lookup = k => exact.get(k);
    } else {
      const h = Pix.newHist();
      frames.forEach(px => Pix.histAdd(h, px));
      palette = Pix.medianCut(h, 256 - reserve);
      const memo = new Map();
      lookup = k => {
        let v = memo.get(k);
        if (v !== undefined) return v;
        const r = (k >> 16) & 255, g = (k >> 8) & 255, b = k & 255;
        let bd = Infinity;
        palette.forEach((c, i) => {
          const d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2;
          if (d < bd) { bd = d; v = i; }
        });
        memo.set(k, v);
        return v;
      };
    }
    if (!solid) palette = [[0, 0, 0]].concat(palette);
    const GW = W * sc, GH = H * sc;
    const idxFrames = frames.map(px => {
      const idx = new Uint8Array(GW * GH);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = (y * W + (flip ? W - 1 - x : x)) * 4;
          const v = px[i + 3] ? lookup((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]) + reserve : 0;
          for (let yy = 0; yy < sc; yy++) idx.fill(v, (y * sc + yy) * GW + x * sc, (y * sc + yy) * GW + x * sc + sc);
        }
      }
      return idx;
    });
    // GIF delays are in 1/100 s; carry the rounding so the clip keeps its length.
    let acc = 0;
    const delays = idxFrames.map(() => {
      const a0 = Math.round(acc / 10);
      acc += ft.ms;
      return Math.max(2, Math.round(acc / 10) - a0);
    });
    if (onProgress) onProgress(0.95, 'Writing GIF');
    await U.tick();
    return Gif.encode(GW, GH, palette, idxFrames.map((idx, i) => ({ idx, delay: delays[i] })), solid ? -1 : 0);
  }

  return { clips, plan, buildJson, bake, gif, baseName };
})();
