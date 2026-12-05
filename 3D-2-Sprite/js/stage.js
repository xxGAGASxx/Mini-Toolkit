'use strict';
// The three.js side: renderer, scene, lights, ground shadow, shading modes, the interactive 3D view
// and the off-screen sprite renders. Sprite renders go into a float render target and come back in
// linear light with premultiplied alpha; pixel.js turns them into sprite pixels.
//
// The model turns on a turntable (one yaw per direction) while camera and lights stay put, so the
// light falls on the sprite from the same side of the screen in every direction.
const Stage = (() => {
  let renderer, canvas, scene, turntable, holder, model = null;
  let viewCam, controls, orthoCam, perspCam;
  let hemi, key, rim, plane, grid, axes;
  let rt = null, floatRT = true, raw = null, rawF = null;
  let dirty = true, viewMode = 'camera', letterbox = null, showPlane = false;
  let size = 2, centerY = 1, reach = 2;
  const matCache = new Map();
  const toonTex = new Map();
  let casterMat = null;
  const DEG = Math.PI / 180;

  function init(c) {
    canvas = c;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    floatRT = renderer.extensions.has('EXT_color_buffer_float');

    scene = new THREE.Scene();
    turntable = new THREE.Group();
    holder = new THREE.Group();
    turntable.add(holder);
    scene.add(turntable);

    hemi = new THREE.HemisphereLight(0xffffff, 0x9aa0aa, 1);
    key = new THREE.DirectionalLight(0xffffff, 3);
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    rim = new THREE.DirectionalLight(0xffffff, 0);
    scene.add(hemi, key, key.target, rim, rim.target);

    plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.35, depthWrite: false }));
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    plane.visible = false;
    scene.add(plane);

    // Helpers live on layer 1, which only the free view camera sees.
    grid = new THREE.GridHelper(1, 10, 0x6b7380, 0x3b414b);
    grid.layers.set(1);
    axes = new THREE.AxesHelper(1);
    axes.layers.set(1);
    scene.add(grid, axes);

    viewCam = new THREE.PerspectiveCamera(35, 1, 0.01, 1000);
    viewCam.layers.enable(1);
    controls = new THREE.OrbitControls(viewCam, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.15;
    controls.addEventListener('change', () => { dirty = true; });
    orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 100);
    perspCam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    casterMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

    new ResizeObserver(() => { dirty = true; }).observe(canvas);
    setViewMode(viewMode);
  }

  function disposeTree(root) {
    const mats = new Set(), texs = new Set();
    root.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      [].concat(o.userData.t2sOrig || o.material || []).forEach(m => {
        if (!m) return;
        mats.add(m);
        for (const k in m) { const v = m[k]; if (v && v.isTexture) texs.add(v); }
      });
    });
    mats.forEach(m => m.dispose());
    texs.forEach(t => t.dispose());
  }

  function setModel(root) {
    if (model) { holder.remove(model); disposeTree(model); }
    matCache.forEach(m => m.dispose());
    matCache.clear();
    model = root;
    root.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = false;
      o.frustumCulled = false; // animated bounds go stale; never cull
      o.userData.t2sOrig = o.material;
    });
    holder.position.set(0, 0, 0);
    holder.rotation.set(0, 0, 0);
    holder.add(root);
    dirty = true;
  }

  // Model placement inside the turntable: a turn about Y (which axis is the front) and an offset.
  function setPlacement(rotY, offset) {
    holder.rotation.set(0, rotY, 0);
    holder.position.copy(offset);
    updateWorld();
  }
  function setTurn(rad) { turntable.rotation.y = rad; }
  function updateWorld() { turntable.updateMatrixWorld(true); dirty = true; }

  // Model extent (turntable space): sizes the lights' shadow box, the ground and the helpers.
  function setInfo(info) {
    size = Math.max(info.size, 1e-4);
    centerY = info.centerY;
    reach = Math.max(info.reach, size * 0.5);
    grid.scale.setScalar(reach * 3);
    axes.scale.setScalar(size * 0.25);
    if (ST.cfg) placeLights(ST.cfg);
  }

  // Direction towards a light. Azimuth: 0 = from the camera, +90 = from the right of the screen.
  function lightDir(azDeg, elDeg) {
    const az = azDeg * DEG, el = elDeg * DEG;
    return new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  }

  function placeLights(cfg) {
    const tgt = new THREE.Vector3(0, centerY, 0);
    const R = Math.max(reach, size, 1e-3);
    const d = lightDir(cfg.lightAz, cfg.lightEl);
    key.position.copy(tgt).addScaledVector(d, R * 6);
    key.target.position.copy(tgt);
    const sc = key.shadow.camera;
    sc.left = -R * 1.4; sc.right = R * 1.4; sc.top = R * 1.4; sc.bottom = -R * 1.4;
    sc.near = R * 0.5;
    sc.far = R * 8 + R * 3 / Math.max(Math.sin(cfg.lightEl * DEG), 0.05);
    sc.updateProjectionMatrix();
    rim.position.copy(tgt).addScaledVector(lightDir(cfg.lightAz + 180, 25), R * 6);
    rim.target.position.copy(tgt);
    key.target.updateMatrixWorld();
    rim.target.updateMatrixWorld();
    plane.scale.set(R * 16, R * 16, 1);
    dirty = true;
  }

  function applyLook(cfg) {
    const ex = cfg.exposure;
    hemi.intensity = cfg.ambient * ex;
    key.intensity = cfg.lightInt * ex;
    rim.intensity = cfg.rim * ex;
    plane.material.opacity = cfg.shadowOpacity;
    showPlane = cfg.shadow !== 'off';
    plane.visible = showPlane;
    key.castShadow = showPlane;
    placeLights(cfg);
    if (model) model.traverse(o => { if (o.isMesh) o.material = materialsFor(o.userData.t2sOrig, cfg.shading, cfg); });
    dirty = true;
  }

  function toon(steps) {
    let t = toonTex.get(steps);
    if (t) return t;
    const data = new Uint8Array(steps);
    for (let i = 0; i < steps; i++) data[i] = Math.round(255 * (i + 1) / steps);
    t = new THREE.DataTexture(data, steps, 1, THREE.RedFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    toonTex.set(steps, t);
    return t;
  }

  function materialsFor(orig, mode, cfg) {
    if (mode === 'lit') return orig;
    return Array.isArray(orig) ? orig.map(m => convert(m, mode, cfg)) : convert(orig, mode, cfg);
  }

  // The model's material redone for a shading mode; textures and alpha settings carry over.
  function convert(m, mode, cfg) {
    const k = m.uuid + '|' + mode + (mode === 'toon' ? '|' + cfg.toonSteps : '') + (mode === 'silhouette' ? '|' + cfg.silColor : '');
    let out = matCache.get(k);
    if (out) return out;
    const base = {
      side: m.side, transparent: !!m.transparent, opacity: m.opacity ?? 1,
      alphaTest: m.alphaTest || 0, alphaMap: m.alphaMap || null
    };
    const color = m.color ? m.color.clone() : new THREE.Color(1, 1, 1);
    if (mode === 'unlit') {
      out = new THREE.MeshBasicMaterial({ ...base, color, map: m.map || null, vertexColors: !!m.vertexColors });
    } else if (mode === 'toon') {
      out = new THREE.MeshToonMaterial({
        ...base, color, map: m.map || null, vertexColors: !!m.vertexColors, gradientMap: toon(cfg.toonSteps),
        emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0), emissiveMap: m.emissiveMap || null,
        emissiveIntensity: m.emissiveIntensity ?? 1, normalMap: m.normalMap || null
      });
      if (m.normalScale) out.normalScale.copy(m.normalScale);
    } else if (mode === 'silhouette') {
      // One flat color; the texture is kept only for its alpha (cut-out hair, leaves...).
      out = new THREE.MeshBasicMaterial({ ...base, color: new THREE.Color(cfg.silColor), map: m.map || null });
      out.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <alphamap_fragment>', 'diffuseColor.rgb = diffuse;\n#include <alphamap_fragment>');
      };
      out.customProgramCacheKey = () => 't2s-silhouette';
    } else {
      // View-space normals: x right, y up, z towards the camera, which is what 2D sprite lights expect.
      out = new THREE.MeshNormalMaterial({ side: m.side, normalMap: m.normalMap || null, normalMapType: m.normalMapType ?? THREE.TangentSpaceNormalMap });
      if (m.normalScale) out.normalScale.copy(m.normalScale);
    }
    matCache.set(k, out);
    return out;
  }

  function ensureRT(w, h) {
    if (!rt) rt = new THREE.WebGLRenderTarget(w, h, { type: floatRT ? THREE.FloatType : THREE.UnsignedByteType, depthBuffer: true });
    else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    const n = w * h * 4;
    if (!rawF || rawF.length !== n) {
      rawF = new Float32Array(n);
      raw = floatRT ? null : new Uint8Array(n);
    }
  }

  // Renders one pass of the posed model into a w×h target. Returns linear, premultiplied RGBA
  // floats, bottom row first. Passes: 'color', 'normal', 'shadow' (only the ground shadow).
  function renderPass(pass, cam, w, h) {
    ensureRT(w, h);
    const swapped = [];
    if (pass !== 'color' && model) {
      model.traverse(o => {
        if (!o.isMesh) return;
        swapped.push(o, o.material);
        if (pass === 'normal') o.material = materialsFor(o.userData.t2sOrig, 'normal', ST.cfg);
        else o.material = Array.isArray(o.material) ? o.material.map(() => casterMat) : casterMat;
      });
    }
    plane.visible = pass === 'shadow';
    key.castShadow = pass === 'shadow';
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, floatRT ? rawF : raw);
    renderer.setRenderTarget(null);
    for (let i = 0; i < swapped.length; i += 2) swapped[i].material = swapped[i + 1];
    plane.visible = showPlane;
    key.castShadow = showPlane;
    if (!floatRT) for (let i = 0; i < raw.length; i++) rawF[i] = raw[i] / 255;
    return rawF;
  }

  function setViewMode(mode) {
    viewMode = mode;
    if (controls) controls.enabled = mode === 'free';
    dirty = true;
  }

  // Points the free camera at the model from roughly the sprite camera's side.
  function frameView(pitchDeg) {
    const tgt = new THREE.Vector3(0, centerY, 0);
    const p = U.clamp(pitchDeg, 5, 80) * DEG, yaw = 28 * DEG;
    const dir = new THREE.Vector3(Math.cos(p) * Math.sin(yaw), Math.sin(p), Math.cos(p) * Math.cos(yaw));
    viewCam.position.copy(tgt).addScaledVector(dir, Math.max(size, 1e-3) * 3.4);
    viewCam.near = size * 0.01;
    viewCam.far = size * 200 + reach * 20;
    controls.target.copy(tgt);
    controls.update();
    dirty = true;
  }

  // Draws the 3D view. In camera view it shows exactly what the sprite camera sees, letterboxed
  // to the frame's shape; letterbox() then gives that area in CSS pixels for the overlay.
  function renderView(cfg, spriteCam) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const pr = renderer.getPixelRatio();
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) renderer.setSize(w, h, false);
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    if (viewMode === 'camera' && spriteCam) {
      renderer.setClearColor(0x15171b, 1);
      renderer.clear();
      const a = cfg.cellW / cfg.cellH, pad = 28;
      let vw = Math.max(1, w - pad * 2), vh = vw / a;
      if (vh > h - pad * 2) { vh = Math.max(1, h - pad * 2); vw = vh * a; }
      const x = (w - vw) / 2, y = (h - vh) / 2;
      renderer.setViewport(x, y, vw, vh);
      renderer.setScissor(x, y, vw, vh);
      renderer.setScissorTest(true);
      renderer.setClearColor(0x353a43, 1);
      renderer.render(scene, spriteCam);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, w, h);
      letterbox = { x, y, w: vw, h: vh };
    } else {
      renderer.setClearColor(0x1c1f24, 1);
      viewCam.aspect = w / h;
      viewCam.updateProjectionMatrix();
      renderer.render(scene, viewCam);
      letterbox = null;
    }
    dirty = false;
  }

  // One step of the main loop.
  function frame(cfg, spriteCamFn) {
    if (viewMode === 'free') controls.update();
    if (dirty) { renderView(cfg, viewMode === 'camera' ? spriteCamFn() : null); return true; }
    return false;
  }

  return {
    init, setModel, setPlacement, setTurn, updateWorld, setInfo, applyLook, lightDir, renderPass,
    setViewMode, frameView, renderView, frame,
    markDirty: () => { dirty = true; },
    letterbox: () => letterbox,
    get orthoCam() { return orthoCam; },
    get perspCam() { return perspCam; },
    get holder() { return holder; },
    get turntable() { return turntable; },
    get renderer() { return renderer; },
    get floatRT() { return floatRT; }
  };
})();
