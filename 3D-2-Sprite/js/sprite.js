'use strict';
// One sprite frame: pose, turn, render the passes, turn them into pixels. The preview, the palette
// sampling and the export all go through render(), so what the preview shows is what gets saved.
const Sprite = (() => {
  let lin = null;

  // Render size multiplier: supersampling for smooth output; for pixel art either one sample per
  // pixel (sharp) or 4×4 averaged before the hard alpha cut.
  function factor(cfg) {
    const cap = Math.max(1, Math.floor(4096 / Math.max(cfg.cellW, cfg.cellH)));
    if (cfg.mode === 'pixel') return cfg.pixelSampling === 'sharp' ? 1 : Math.min(4, cap);
    return U.clamp(cfg.ss, 1, Math.min(4, cap));
  }

  function camera() {
    return Cam.spriteCamera(ST.cfg, ST.fit, ST.model.info);
  }

  // opt.raw: color only, before color limit and outline (palette sampling).
  // opt.normal: also the normal map. opt.composeShadow: shadow under the sprite even when the
  // shadow has its own sheet (preview, GIF).
  // Returns { color, normal, shadow }: RGBA byte arrays of the frame (null when not asked for).
  function render(entry, t, dir, opt = {}) {
    const cfg = ST.cfg, W = cfg.cellW, H = cfg.cellH, k = factor(cfg);
    Stage.setTurn(Cam.yawOf(dir.angle));
    Anim.pose(entry, t);
    const cam = camera();
    if (!lin || lin.length !== W * H * 4) lin = new Float32Array(W * H * 4);
    Pix.downsample(Stage.renderPass('color', cam, W * k, H * k), W, H, k, lin);
    const color = Pix.color(lin, W, H, opt.raw ? Object.assign({}, cfg, { outline: 'none' }) : cfg, opt.raw ? null : ST.palette);
    if (opt.raw) return { color, normal: null, shadow: null };
    let normal = null, shadow = null;
    if (opt.normal) {
      Pix.downsample(Stage.renderPass('normal', cam, W * k, H * k), W, H, k, lin);
      normal = Pix.normal(lin, W, H, color, cfg.normalFlipY);
    }
    if (cfg.shadow !== 'off') {
      Pix.downsample(Stage.renderPass('shadow', cam, W * k, H * k), W, H, k, lin);
      shadow = Pix.shadow(lin, W, H, cfg);
      if (cfg.shadow === 'in' || opt.composeShadow) {
        Pix.under(color, shadow);
        if (cfg.shadow === 'in') shadow = null;
      }
    }
    if (cfg.mode === 'smooth' && cfg.bleed && !opt.composeShadow) Pix.bleed(color, W, H);
    return { color, normal, shadow };
  }

  return { render, factor, camera };
})();
