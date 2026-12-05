'use strict';
// The sprite preview: plays a clip in one direction (or every direction on a ring) through the
// export pipeline, at real pixel size times a zoom, with the direction compass. It also keeps
// the 3D view posed at the frame on show.
const Preview = (() => {
  const st = { clip: 0, dir: 0, frame: 0, playing: true, last: 0, dirty: true };
  const cache = new Map();
  let ver = -1, canvas, ctx, cell, cellCtx;

  function init() {
    canvas = U.$('#pv-canvas');
    ctx = canvas.getContext('2d');
    cell = document.createElement('canvas');
    cellCtx = cell.getContext('2d');
    U.$('#pv-play').addEventListener('click', togglePlay);
    U.$('#pv-prev').addEventListener('click', () => step(-1));
    U.$('#pv-next').addEventListener('click', () => step(1));
    U.$('#pv-frame').addEventListener('input', e => { st.frame = +e.target.value; st.playing = false; syncPlay(); st.dirty = true; });
    U.$('#pv-clip').addEventListener('change', e => { st.clip = +e.target.value; st.frame = 0; st.dirty = true; });
    canvas.addEventListener('click', e => {
      if (!ST.cfg.ring) return;
      // Clicking a sprite on the ring picks its direction.
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * canvas.width, y = (e.clientY - r.top) / r.height * canvas.height;
      let best = -1, bd = Infinity;
      ringSpots().forEach((p, i) => { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = i; } });
      if (best >= 0) { st.dir = best; st.dirty = true; }
    });
    syncPlay();
  }

  const clips = () => (ST.clips.length ? ST.clips : [Anim.STILL]);
  function entry() {
    const l = clips();
    if (st.clip >= l.length) st.clip = 0;
    return l[st.clip];
  }
  const times = () => Anim.frameTimes(entry(), ST.cfg.fps);
  function dir() {
    if (st.dir >= ST.dirs.length) st.dir = 0;
    return ST.dirs[st.dir];
  }

  function frameAt(e, d, fi, t) {
    if (ver !== ST.version) { cache.clear(); ver = ST.version; }
    const src = d.render ? d : ST.dirs[d.mirrorOf];
    const key = e.id + '|' + src.index + '|' + fi + '|' + (e.clip ? e.clip.uuid : '');
    let px = cache.get(key);
    if (!px) {
      px = Sprite.render(e, t, src, { composeShadow: true }).color;
      cache.set(key, px);
      if (cache.size > 800) cache.delete(cache.keys().next().value);
    }
    return { px, flip: !d.render };
  }

  function drawCell(x, y, f, W, H, z) {
    if (cell.width !== W || cell.height !== H) { cell.width = W; cell.height = H; }
    cellCtx.putImageData(new ImageData(f.px, W, H), 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (f.flip) { ctx.translate(x + W * z, y); ctx.scale(-1, 1); ctx.drawImage(cell, 0, 0, W * z, H * z); }
    else ctx.drawImage(cell, x, y, W * z, H * z);
    ctx.restore();
  }

  function ringGeom() {
    const W = ST.cfg.cellW, H = ST.cfg.cellH, N = ST.dirs.length, sz = Math.max(W, H);
    const R = N === 1 ? 0 : Math.max(sz * 0.8, sz * 1.08 * N / (2 * Math.PI));
    return { W, H, R, size: Math.ceil(2 * R + sz + 8) };
  }
  function ringSpots() {
    const g = ringGeom();
    return ST.dirs.map(d => {
      const a = d.angle * Math.PI / 180;
      return { x: g.size / 2 + g.R * Math.cos(a), y: g.size / 2 - g.R * Math.sin(a) };
    });
  }

  function draw() {
    if (!ST.model || !ST.fit || !ST.dirs.length) return;
    const cfg = ST.cfg, W = cfg.cellW, H = cfg.cellH;
    const e = entry(), ft = times(), n = ft.times.length;
    if (st.frame >= n) st.frame = 0;
    const t = ft.times[st.frame], d = dir();
    if (cfg.ring) {
      const g = ringGeom();
      if (canvas.width !== g.size || canvas.height !== g.size) { canvas.width = g.size; canvas.height = g.size; }
      ctx.clearRect(0, 0, g.size, g.size);
      const spots = ringSpots();
      ST.dirs.forEach((dd, i) => {
        const x = Math.round(spots[i].x - W / 2), y = Math.round(spots[i].y - H / 2);
        drawCell(x, y, frameAt(e, dd, st.frame, t), W, H, 1);
        if (i === st.dir) {
          ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--accent') || '#7c7cf0';
          ctx.lineWidth = Math.max(1, Math.round(Math.max(W, H) / 64));
          ctx.strokeRect(x - 0.5, y - 0.5, W + 1, H + 1);
        }
      });
      canvas.style.setProperty('--w', g.size + 'px');
    } else {
      const z = cfg.zoom;
      if (canvas.width !== W * z || canvas.height !== H * z) { canvas.width = W * z; canvas.height = H * z; }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawCell(0, 0, frameAt(e, d, st.frame, t), W, H, z);
      canvas.style.setProperty('--w', W * z + 'px');
    }
    // Keep the 3D view on the frame shown.
    Stage.setTurn(Cam.yawOf(d.angle));
    Anim.pose(e, t);
    const slider = U.$('#pv-frame');
    slider.max = n - 1;
    slider.value = st.frame;
    U.$('#pv-count').textContent = `${st.frame + 1} / ${n}`;
    U.$('#pv-label').textContent = d.render ? d.name : `${d.name} = ${ST.dirs[d.mirrorOf].name} flipped`;
    U.$$('#compass .cdir').forEach((b, i) => b.classList.toggle('on', i === st.dir));
    U.$('#stage-info').textContent = `${d.name} · ${e.clip ? e.name : 'still'} · frame ${st.frame + 1}/${n}`;
  }

  function tick(now) {
    if (!ST.model || ST.busy || !ST.fit) return;
    const ft = times();
    if (st.playing && ft.times.length > 1) {
      if (!st.last) st.last = now;
      if (now - st.last >= ft.ms) {
        const steps = Math.floor((now - st.last) / ft.ms);
        st.frame = (st.frame + steps) % ft.times.length;
        st.last += steps * ft.ms;
        if (now - st.last > 250) st.last = now;
        st.dirty = true;
      }
    }
    if (st.dirty) { st.dirty = false; draw(); }
  }

  function syncPlay() {
    const b = U.$('#pv-play');
    b.textContent = st.playing ? '❚❚' : '▶';
    b.setAttribute('aria-label', st.playing ? 'Pause' : 'Play');
  }
  function togglePlay() { st.playing = !st.playing; st.last = 0; syncPlay(); }
  function step(d) {
    const n = times().times.length;
    st.playing = false;
    syncPlay();
    st.frame = (st.frame + d + n) % n;
    st.dirty = true;
  }
  function stepDir(d) {
    const n = ST.dirs.length;
    if (!n) return;
    st.dir = (st.dir + d + n) % n;
    st.dirty = true;
  }

  function buildCompass() {
    const box = U.$('#compass');
    box.textContent = '';
    const N = ST.dirs.length;
    box.classList.toggle('dense', N > 16);
    ST.dirs.forEach((d, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cdir' + (d.render ? '' : ' mirror');
      b.textContent = N > 16 ? '' : d.name;
      b.title = d.render ? `${d.name} (${d.angle}°)` : `${d.name} (${d.angle}°), mirror of ${ST.dirs[d.mirrorOf].name}`;
      const a = d.angle * Math.PI / 180;
      b.style.left = (50 + 40 * Math.cos(a)) + '%';
      b.style.top = (50 - 40 * Math.sin(a)) + '%';
      b.addEventListener('click', () => { st.dir = i; st.dirty = true; });
      box.appendChild(b);
    });
    if (st.dir >= N) st.dir = 0;
    st.dirty = true;
  }

  function setClipList() {
    const sel = U.$('#pv-clip');
    sel.textContent = '';
    clips().forEach((c, i) => {
      const o = document.createElement('option');
      o.value = i;
      o.textContent = c.clip ? c.name + (c.include ? '' : ' (not exported)') : 'Still pose';
      sel.appendChild(o);
    });
    if (st.clip >= clips().length) st.clip = 0;
    sel.value = st.clip;
    st.dirty = true;
  }

  function showClip(i) { st.clip = i; st.frame = 0; U.$('#pv-clip').value = i; st.dirty = true; }
  function reset() { st.clip = 0; st.frame = 0; st.dir = 0; st.dirty = true; cache.clear(); }

  return {
    init, tick, buildCompass, setClipList, showClip, reset, togglePlay, step, stepDir,
    invalidate: () => { st.dirty = true; },
    current: () => ({ entry: entry(), dir: dir(), frame: st.frame })
  };
})();
