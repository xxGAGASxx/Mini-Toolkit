'use strict';
// Built-in debug textures (UV checker, UV gradient) and helpers to show or draw loaded textures.

const checkerTex = (() => {
  const N = 8, S = 1024, cs = S / N, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${cs * 0.3}px system-ui, sans-serif`;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const odd = (x + y) % 2;
    g.fillStyle = `hsl(${(x / N) * 330} 55% ${odd ? 64 : 36}%)`;
    g.fillRect(x * cs, y * cs, cs, cs);
    g.fillStyle = odd ? 'rgba(0,0,0,.78)' : 'rgba(255,255,255,.92)';
    g.fillText(String.fromCharCode(65 + x) + (N - y), x * cs + cs / 2, y * cs + cs / 2);   // A1 = bottom-left (u0,v0)
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  return t;
})();
const uvGradTex = (() => {
  const N = 256, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    d[i] = Math.round(x * 255 / (N - 1)); d[i + 1] = Math.round(y * 255 / (N - 1)); d[i + 2] = 0; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N);
  t.colorSpace = THREE.SRGBColorSpace;      // so the displayed value equals the raw u / v
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

// normal / roughness maps are linear data; to *look at* them we show the texels as-is
const dispCache = new WeakMap();
function displayTex(t) {
  let d = dispCache.get(t);
  if (!d) { d = t.clone(); d.colorSpace = THREE.SRGBColorSpace; d.needsUpdate = true; dispCache.set(t, d); }
  return d;
}
// texture → something drawable on a 2D canvas
const srcCache = new WeakMap();
function texSource(tex) {
  const img = tex?.image;
  if (!img) return null;
  if (!img.data) return img.width ? img : null;            // HTMLImageElement / ImageBitmap / canvas
  if (srcCache.has(tex)) return srcCache.get(tex);
  let c = null;
  if (img.data.length === img.width * img.height * 4) {    // DataTexture (TGA)
    c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'), id = g.createImageData(img.width, img.height);
    id.data.set(img.data); g.putImageData(id, 0, 0);
    if (tex.flipY !== !model?.gltf) { const f = document.createElement('canvas'); f.width = c.width; f.height = c.height; const fg = f.getContext('2d'); fg.scale(1, -1); fg.drawImage(c, 0, -c.height); c = f; }
  }
  srcCache.set(tex, c);
  return c;
}
const hasImage = t => !!t?.image && (t.image.data ? !!t.image.data : t.image.width > 0);
