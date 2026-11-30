'use strict';
// Screenshot button: the 3D view as a PNG at the canvas's pixel size, over the viewport's background.
// Only what WebGL draws (model, grid, normals, skeleton) — not the sidebar, UV panel or labels.

function screenshot() {
  const gl = renderer.domElement, W = gl.width, H = gl.height;
  if (!W || !H) return;
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
  // #view's background: radial-gradient(120% 90% at 50% 35%, #2a3039 0%, #171a1f 58%, #0e1013 100%)
  g.save();
  g.translate(W * 0.5, H * 0.35);
  g.scale(W * 1.2, H * 0.9);
  const bg = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  bg.addColorStop(0, '#2a3039'); bg.addColorStop(0.58, '#171a1f'); bg.addColorStop(1, '#0e1013');
  g.fillStyle = bg;
  g.fillRect(-0.5 / 1.2, -0.35 / 0.9, 1 / 1.2, 1 / 0.9);
  g.restore();
  drawFrame();          // WebGL keeps the picture readable only until this task ends, so draw it again now
  g.drawImage(gl, 0, 0);
  c.toBlob(blob => {
    if (!blob) return toast('Couldn\'t make the screenshot.');
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const name = `${(model?.name || '3d-debug').replace(/\.[^.]+$/, '')}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.png`;
    const url = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast(`Saved ${name} · ${W}×${H}`);
  }, 'image/png');
}

$('#shotBtn').addEventListener('click', screenshot);
