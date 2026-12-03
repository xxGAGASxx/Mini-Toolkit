'use strict';
// Built-in textures, drawn in code at the tile size. All of them repeat seamlessly every tile.
AT.samples = (() => {
  const U = AT.util;

  // Periodic value noise on a g×g lattice over one tile; u, v in tile units.
  function lattice(seed, g) {
    const r = U.rng(seed);
    const v = new Float32Array(g * g);
    for (let i = 0; i < v.length; i++) v[i] = r();
    return (u, w) => {
      const x = u * g, y = w * g;
      const xi = Math.floor(x), yi = Math.floor(y);
      let fx = x - xi, fy = y - yi;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const at = (a, b) => v[(((b % g) + g) % g) * g + (((a % g) + g) % g)];
      const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx;
      const bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
      return top + (bot - top) * fy;
    };
  }
  // Fractal noise in [0, 1], periodic over the tile.
  function fbm(seed, T, base) {
    const octs = [];
    for (let g = base, a = 1, i = 0; g <= Math.max(base, T / 2) && i < 5; g *= 2, a *= 0.5, i++) octs.push([lattice(seed + i * 101, g), a]);
    const sum = octs.reduce((s, o) => s + o[1], 0);
    return (u, v) => octs.reduce((s, [f, a]) => s + f(u, v) * a, 0) / sum;
  }

  function make(T, fn) {
    const img = new ImageData(T, T);
    const d = img.data;
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const c = fn(x, y, (x + 0.5) / T, (y + 0.5) / T);
        const i = (y * T + x) * 4;
        d[i] = U.clamp(c[0], 0, 255); d[i + 1] = U.clamp(c[1], 0, 255); d[i + 2] = U.clamp(c[2], 0, 255); d[i + 3] = 255;
      }
    }
    return img;
  }
  const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  // Speck test on the tile grid, so specks also repeat with the tile.
  const speck = (x, y, T, s) => U.hash3(((x % T) + T) % T, ((y % T) + T) % T, s);

  const DEFS = {
    grass: (T) => {
      const n = fbm(11, T, 2);
      return make(T, (x, y, u, v) => {
        let c = shade([88, 158, 62], 0.84 + n(u, v) * 0.32);
        const h = speck(x, y, T, 5);
        if (h < 0.10) c = [62, 120, 46];
        else if (h > 0.93) c = [134, 196, 84];
        return c;
      });
    },
    dirt: (T) => {
      const n = fbm(23, T, 2);
      return make(T, (x, y, u, v) => {
        let c = shade([138, 98, 66], 0.85 + n(u, v) * 0.3);
        const h = speck(x, y, T, 7);
        if (h < 0.08) c = [104, 72, 49];
        else if (h > 0.95) c = [172, 130, 92];
        return c;
      });
    },
    sand: (T) => {
      const n = fbm(37, T, 2);
      return make(T, (x, y, u, v) => {
        let c = shade([224, 198, 140], 0.9 + n(u, v) * 0.2);
        const h = speck(x, y, T, 9);
        if (h < 0.07) c = [198, 170, 116];
        else if (h > 0.96) c = [240, 222, 176];
        return c;
      });
    },
    stone: (T) => {
      // Cobbles: periodic cells (distance to nearest / second-nearest point, wrapping around the tile).
      const r = U.rng(53);
      const count = U.clamp(Math.round((T * T) / 90), 3, 40);
      const pts = Array.from({ length: count }, () => [r() * T, r() * T, 0.82 + r() * 0.3]);
      const n = fbm(59, T, 2);
      return make(T, (x, y, u, v) => {
        let d1 = 1e9, d2 = 1e9, k = 1;
        const px = x + 0.5, py = y + 0.5;
        for (const p of pts) {
          let dx = Math.abs(px - p[0]), dy = Math.abs(py - p[1]);
          if (dx > T / 2) dx = T - dx;
          if (dy > T / 2) dy = T - dy;
          const d = Math.hypot(dx, dy);
          if (d < d1) { d2 = d1; d1 = d; k = p[2]; } else if (d < d2) d2 = d;
        }
        const edge = d2 - d1;
        const mortar = Math.max(0.6, T / 32);
        if (edge < mortar) return [86, 88, 96];
        const lit = U.clamp01((edge - mortar) / (T / 10));
        return shade([150, 152, 160], k * (0.88 + lit * 0.14) * (0.94 + n(u, v) * 0.12));
      });
    },
    water: (T) => {
      const n = fbm(71, T, 2);
      const m = fbm(73, T, 4);
      return make(T, (x, y, u, v) => {
        const c = shade([58, 124, 196], 0.9 + n(u, v) * 0.2);
        const wave = Math.sin(2 * Math.PI * (2 * v + 1.2 * m(u, v)));
        if (wave > 0.86) return [126, 182, 236];
        if (wave > 0.7) return shade(c, 1.12);
        return c;
      });
    },
  };
  const NAMES = { grass: 'Grass', dirt: 'Dirt', sand: 'Sand', stone: 'Stone', water: 'Water' };

  const cache = new Map();
  function texture(name, T) {
    const key = name + ':' + T;
    if (!cache.has(key)) cache.set(key, (DEFS[name] || DEFS.grass)(T));
    return cache.get(key);
  }

  return { texture, NAMES };
})();
