'use strict';
// 3D preview: orbit camera, the atlas-textured model, click picking and a
// wireframe overlay on the selected faces.

var GA = GA || {};

GA.viewport = (() => {
  const { OrbitControls, ViewHelper } = THREE;

  /** Where and how a group's gradient lies in the scene, for the on-model axis guide. */
  // interface Guide {
  //   kind: 'linear' | 'radial' | 'square';
  //   axis: 'x' | 'y' | 'z';
  //   flip: boolean;
  //   min: [number, number, number];
  //   max: [number, number, number];
  //   /** Radial only: radius of the fitted circle. */
  //   radius: number;
  // }

  /** What a click in the viewport landed on. */
  // interface PickHit {
  //   /** Global face id of the surface under the pointer, or null. */
  //   face: number | null;
  //   /** Where the surface was hit, in world space. */
  //   point: THREE.Vector3 | null;
  //   /** Id of the decal under the pointer, when one lies in front of the surface. */
  //   decal: number | null;
  // }

  /** Same colors as the corner gizmo: X red, Y green, Z blue. */
  const AXIS_COLOR = { x: 0xff4466, y: 0x88ff44, z: 0x4488ff };

  class Viewport {
    renderer;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(32, 1, 0.01, 1000);
    controls;
    onPick = null;
    /**
     * The pointer went down on a decal. Return the decal's center (world space)
     * to let a drag move it, or null to leave the gesture to the camera.
     */
    onDecalGrab = null;
    /** The grabbed decal is being dragged: where its center now points on the model. */
    onDecalDrag = null;
    onDecalDrop = null;

    litMaterial = new THREE.MeshLambertMaterial();
    unlitMaterial = new THREE.MeshBasicMaterial();
    lit = true;
    texture = null;
    model = null;
    meshLookup = new Map();
    overlay;
    shadow;
    dirty = true;
    /**
     * Exponent that turns a position along the built-in gradient into linear
     * light, so the preview matches what the same gradient looks like in a texture.
     */
    builtinCurve = { value: 3 };
    gizmo;
    decalLayer = new THREE.Group();
    decalLit = new THREE.MeshLambertMaterial();
    decalUnlit = new THREE.MeshBasicMaterial();
    decalTexture = null;
    decalFrame;
    guides = new THREE.Group();
    axesVisible = true;
    raycaster = new THREE.Raycaster();

    constructor(host) {
      this.host = host;
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setClearColor(0x000000, 0);
      host.appendChild(this.renderer.domElement);
      this.renderer.domElement.setAttribute('aria-label', '3D preview of the model');

      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a90a2, 2.3));
      const key = new THREE.DirectionalLight(0xffffff, 1.2);
      key.position.set(3, 6, 4);
      this.scene.add(key);

      for (const m of [this.litMaterial, this.unlitMaterial]) {
        // Push the surface back a little so the selection wireframe sits cleanly on top.
        m.polygonOffset = true;
        m.polygonOffsetFactor = 1;
        m.polygonOffsetUnits = 1;
        // Faces that are not painted yet draw the built-in black-to-white gradient straight
        // from their `unpainted` attribute, so that gradient needs no place in the atlas.
        m.onBeforeCompile = (shader) => {
          shader.uniforms.builtinCurve = this.builtinCurve;
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float unpainted;\nvarying float vUnpainted;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUnpainted = unpainted;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying float vUnpainted;\nuniform float builtinCurve;')
            .replace(
              '#include <map_fragment>',
              '#include <map_fragment>\nif ( vUnpainted >= 0.0 ) diffuseColor.rgb = vec3( pow( clamp( vUnpainted, 0.0, 1.0 ), builtinCurve ) );',
            );
        };
      }

      this.overlay = new THREE.LineSegments(
        new THREE.BufferGeometry(),
        new THREE.LineBasicMaterial({ color: 0xff8a1f }),
      );
      this.overlay.frustumCulled = false;
      this.scene.add(this.overlay);

      this.shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
      );
      this.scene.add(this.shadow);

      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.12;
      this.controls.addEventListener('change', () => (this.dirty = true));

      // Corner gizmo: shows where X, Y and Z point; clicking an end snaps the view to it.
      this.renderer.autoClear = false;
      this.gizmo = new ViewHelper(this.camera, this.renderer.domElement);
      this.gizmo.center = this.controls.target;
      this.gizmo.setLabels('X', 'Y', 'Z');
      this.scene.add(this.guides);

      for (const m of [this.decalLit, this.decalUnlit]) {
        // Decals blend over the surface and are pulled toward the camera, never written to depth.
        m.transparent = true;
        m.depthWrite = false;
        m.polygonOffset = true;
        m.polygonOffsetFactor = -4;
        m.polygonOffsetUnits = -4;
      }
      this.scene.add(this.decalLayer);
      this.decalFrame = new THREE.LineLoop(
        new THREE.BufferGeometry(),
        new THREE.LineBasicMaterial({ color: 0xff8a1f, depthTest: false, transparent: true }),
      );
      this.decalFrame.renderOrder = 11;
      this.decalFrame.frustumCulled = false;
      this.decalFrame.visible = false;
      this.scene.add(this.decalFrame);

      this.bindPicking();
      new ResizeObserver(() => this.resize()).observe(host);
      this.resize();
      const clock = new THREE.Clock();
      const loop = () => {
        requestAnimationFrame(loop);
        const delta = clock.getDelta();
        if (this.gizmo.animating) {
          this.gizmo.update(delta);
          this.dirty = true;
        } else {
          this.controls.update();
        }
        if (this.dirty) {
          this.dirty = false;
          this.renderer.clear();
          this.renderer.render(this.scene, this.camera);
          if (this.axesVisible) this.gizmo.render(this.renderer);
        }
      };
      loop();
    }

    invalidate() {
      this.dirty = true;
    }

    resize() {
      const w = Math.max(1, this.host.clientWidth);
      const h = Math.max(1, this.host.clientHeight);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.dirty = true;
    }

    setModel(model) {
      if (this.model) {
        this.scene.remove(this.model.root);
        for (const wm of this.model.meshes) wm.mesh.geometry.dispose();
      }
      this.model = model;
      this.meshLookup.clear();
      const side = model.doubleSided ? THREE.DoubleSide : THREE.FrontSide;
      this.litMaterial.side = this.unlitMaterial.side = side;
      for (const wm of model.meshes) {
        wm.mesh.material = this.lit ? this.litMaterial : this.unlitMaterial;
        this.meshLookup.set(wm.mesh, wm);
      }
      this.scene.add(model.root);
      this.setSelection(null);
      this.setGuides([]);
      this.setDecals([], null);
      this.setDecalFrame(null);

      const size = model.bounds.getSize(new THREE.Vector3());
      const center = model.bounds.getCenter(new THREE.Vector3());
      this.shadow.scale.set(size.x * 1.5 + size.y * 0.3, 1, size.z * 1.5 + size.y * 0.3);
      this.shadow.position.set(center.x, model.bounds.min.y - size.y * 0.002, center.z);
      this.frame();
    }

    frame() {
      if (!this.model) return;
      const sphere = this.model.bounds.getBoundingSphere(new THREE.Sphere());
      const r = sphere.radius || 1;
      const fit = r / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2));
      const distance = fit * (this.camera.aspect < 1 ? 1 / this.camera.aspect : 1) * 1.1;
      const dir = new THREE.Vector3(0.62, 0.3, 0.72).normalize();
      this.camera.position.copy(sphere.center).addScaledVector(dir, distance);
      this.camera.near = distance / 200;
      this.camera.far = distance * 20;
      this.camera.updateProjectionMatrix();
      this.controls.target.copy(sphere.center);
      this.controls.update();
      this.dirty = true;
    }

    /** Match the built-in gradient to the color space the atlas blends its gradients in. */
    setBuiltinBlend(space) {
      this.builtinCurve.value = space === 'oklab' ? 3 : space === 'linear' ? 1 : 2.2;
      this.dirty = true;
    }

    /** Point the preview at the atlas canvas. Call again after the canvas is redrawn. */
    setAtlas(canvas, filter = 'linear') {
      const t = this.texture;
      if (!t || t.image !== canvas || t.userData.size !== canvas.width || t.userData.filter !== filter) {
        t?.dispose();
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.flipY = false;
        texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
        if (filter === 'nearest') {
          // Pixel look: every texel stays a hard-edged block, at any distance.
          texture.magFilter = THREE.NearestFilter;
          texture.minFilter = THREE.NearestFilter;
          texture.generateMipmaps = false;
        }
        texture.userData.size = canvas.width;
        texture.userData.filter = filter;
        this.texture = texture;
        this.litMaterial.map = this.unlitMaterial.map = texture;
        this.litMaterial.needsUpdate = this.unlitMaterial.needsUpdate = true;
      } else {
        t.needsUpdate = true;
      }
      this.dirty = true;
    }

    /**
     * Show the baked AO map (read through the meshes' second UV set), or remove
     * it when given null. Call again after the canvas is redrawn.
     */
    setAOMap(canvas, strength = 1) {
      const materials = [this.litMaterial, this.unlitMaterial];
      const current = this.litMaterial.aoMap;
      if (!canvas) {
        if (current) {
          current.dispose();
          for (const m of materials) {
            m.aoMap = null;
            m.needsUpdate = true;
          }
        }
      } else if (!current || current.image !== canvas || current.userData.size !== canvas.width) {
        current?.dispose();
        const texture = new THREE.CanvasTexture(canvas);
        texture.flipY = false;
        texture.channel = 1;
        texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.userData.size = canvas.width;
        for (const m of materials) {
          m.aoMap = texture;
          m.needsUpdate = true;
        }
      } else {
        current.needsUpdate = true;
      }
      for (const m of materials) m.aoMapIntensity = strength;
      this.dirty = true;
    }

    /** Replace the decal layer: one mesh per decal (world space), all reading the decal texture. */
    setDecals(items, canvas) {
      for (const child of [...this.decalLayer.children]) {
        this.decalLayer.remove(child);
        child.geometry.dispose();
      }
      if (canvas && items.length) {
        const t = this.decalTexture;
        if (!t || t.image !== canvas || t.userData.size !== canvas.width) {
          t?.dispose();
          const texture = new THREE.CanvasTexture(canvas);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.flipY = false;
          texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
          texture.userData.size = canvas.width;
          this.decalTexture = texture;
          this.decalLit.map = this.decalUnlit.map = texture;
          this.decalLit.needsUpdate = this.decalUnlit.needsUpdate = true;
        } else {
          t.needsUpdate = true;
        }
      }
      for (const item of items) {
        const mesh = new THREE.Mesh(item.geometry, this.lit ? this.decalLit : this.decalUnlit);
        mesh.userData.decal = item.id;
        mesh.renderOrder = 5;
        this.decalLayer.add(mesh);
      }
      this.dirty = true;
    }

    /** Outline the selected decal's frame, or hide the outline when given null. */
    setDecalFrame(corners) {
      this.decalFrame.visible = !!corners;
      if (corners) this.decalFrame.geometry.setFromPoints(corners);
      this.dirty = true;
    }

    setLit(lit) {
      this.lit = lit;
      for (const child of this.decalLayer.children) child.material = lit ? this.decalLit : this.decalUnlit;
      if (this.model) {
        for (const wm of this.model.meshes) wm.mesh.material = lit ? this.litMaterial : this.unlitMaterial;
      }
      this.dirty = true;
    }

    /** Draw the edges of the given faces (global face ids) as the selection overlay. */
    setSelection(faces) {
      const geometry = this.overlay.geometry;
      if (!faces || !faces.length || !this.model) {
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
        this.overlay.visible = false;
      } else {
        const p = this.model.positions;
        const lines = new Float32Array(faces.length * 18);
        for (let i = 0; i < faces.length; i++) {
          const o = faces[i] * 9;
          const w = i * 18;
          for (let e = 0; e < 3; e++) {
            const a = o + e * 3;
            const b = o + ((e + 1) % 3) * 3;
            lines[w + e * 6] = p[a];
            lines[w + e * 6 + 1] = p[a + 1];
            lines[w + e * 6 + 2] = p[a + 2];
            lines[w + e * 6 + 3] = p[b];
            lines[w + e * 6 + 4] = p[b + 1];
            lines[w + e * 6 + 5] = p[b + 2];
          }
        }
        geometry.setAttribute('position', new THREE.BufferAttribute(lines, 3));
        this.overlay.visible = true;
      }
      this.dirty = true;
    }

    /** Show or hide the corner gizmo and the gradient guides on the selection. */
    setAxesVisible(visible) {
      this.axesVisible = visible;
      this.guides.visible = visible;
      this.dirty = true;
    }

    /**
     * Draw each guide on the model: an arrow from the bottom to the top of a
     * linear gradient, the fitted circle of a radial one, or the fitted rectangle
     * of a square one. Drawn over the mesh.
     */
    setGuides(guides) {
      for (const child of [...this.guides.children]) {
        this.guides.remove(child);
        child.traverse((o) => {
          const m = o;
          m.geometry?.dispose();
          m.material?.dispose();
        });
      }
      const onTop = (object) =>
        object.traverse((o) => {
          const material = o.material;
          if (material) {
            material.depthTest = false;
            material.depthWrite = false;
            material.transparent = true;
          }
          o.renderOrder = 10;
        });
      const modelSize = this.model ? this.model.bounds.getSize(new THREE.Vector3()).length() : 1;

      for (const g of guides) {
        const a = g.axis === 'x' ? 0 : g.axis === 'y' ? 1 : 2;
        const color = AXIS_COLOR[g.axis];
        const center = new THREE.Vector3(
          (g.min[0] + g.max[0]) / 2,
          (g.min[1] + g.max[1]) / 2,
          (g.min[2] + g.max[2]) / 2,
        );
        const unit = new THREE.Vector3().setComponent(a, 1);

        if (g.kind === 'linear') {
          const length = g.max[a] - g.min[a];
          if (length < 1e-9) continue;
          // The arrow points from the bottom color to the top color.
          const origin = center.clone().setComponent(a, g.flip ? g.max[a] : g.min[a]);
          const dir = g.flip ? unit.clone().negate() : unit;
          const head = Math.min(length * 0.3, modelSize * 0.05);
          const arrow = new THREE.ArrowHelper(dir, origin, length, color, head, head * 0.5);
          onTop(arrow);
          this.guides.add(arrow);
        } else {
          if (g.radius < 1e-9) continue;
          const i1 = a === 0 ? 2 : 0;
          const i2 = a === 1 ? 2 : 1;
          const points = [];
          if (g.kind === 'square') {
            for (const [s1, s2] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
              const p = center.clone();
              p.setComponent(i1, s1 ? g.max[i1] : g.min[i1]);
              p.setComponent(i2, s2 ? g.max[i2] : g.min[i2]);
              points.push(p);
            }
          } else {
            for (let i = 0; i < 64; i++) {
              const angle = (i / 64) * Math.PI * 2;
              const p = center.clone();
              p.setComponent(i1, p.getComponent(i1) + Math.cos(angle) * g.radius);
              p.setComponent(i2, p.getComponent(i2) + Math.sin(angle) * g.radius);
              points.push(p);
            }
          }
          const material = new THREE.LineBasicMaterial({ color });
          const circle = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), material);
          // A short line through the center marks the direction the projection faces.
          const half = Math.max(g.radius * 0.6, (g.max[a] - g.min[a]) / 2);
          const normal = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              center.clone().addScaledVector(unit, -half),
              center.clone().addScaledVector(unit, half),
            ]),
            material.clone(),
          );
          onTop(circle);
          onTop(normal);
          this.guides.add(circle, normal);
        }
      }
      this.dirty = true;
    }

    bindPicking() {
      const el = this.renderer.domElement;
      let down = null;
      // A drag that started on the selected decal: the pointer's offset from the decal's center.
      let drag = null;
      let queued = null;

      // Capture phase, so this runs before the orbit controls and can keep the camera still.
      el.addEventListener(
        'pointerdown',
        (e) => {
          if (e.button !== 0) return;
          down = { x: e.clientX, y: e.clientY };
          if (!this.model || !this.onDecalGrab) return;
          const hit = this.pick(e.clientX, e.clientY);
          const center = hit.decal == null ? null : this.onDecalGrab(hit.decal);
          if (!center) return;
          const rect = el.getBoundingClientRect();
          const ndc = new THREE.Vector3(...center).project(this.camera);
          drag = {
            dx: e.clientX - (rect.left + ((ndc.x + 1) / 2) * rect.width),
            dy: e.clientY - (rect.top + ((1 - ndc.y) / 2) * rect.height),
            moved: false,
            pointer: e.pointerId,
          };
          el.setPointerCapture(e.pointerId);
          e.stopImmediatePropagation();
        },
        { capture: true },
      );
      el.addEventListener('pointermove', (e) => {
        if (!drag || !down || e.pointerId !== drag.pointer) return;
        if (!drag.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 4) return;
        drag.moved = true;
        const first = !queued;
        queued = { x: e.clientX - drag.dx, y: e.clientY - drag.dy };
        // At most one update per frame, however fast the pointer reports.
        if (first) {
          requestAnimationFrame(() => {
            const at = queued;
            queued = null;
            if (drag && at) this.onDecalDrag?.(this.pick(at.x, at.y));
          });
        }
      });
      const endDrag = (e) => {
        if (!drag || e.pointerId !== drag.pointer) return false;
        const moved = drag.moved;
        if (moved && queued) this.onDecalDrag?.(this.pick(queued.x, queued.y));
        queued = null;
        drag = null;
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
        if (moved) this.onDecalDrop?.();
        return moved;
      };
      el.addEventListener('pointercancel', (e) => {
        endDrag(e);
        down = null;
      });
      el.addEventListener('pointerup', (e) => {
        // A finished drag is not a click.
        if (endDrag(e)) {
          down = null;
          return;
        }
        if (!down || e.button !== 0) return;
        const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
        down = null;
        if (moved > 4 || !this.model) return;
        // Clicks in the gizmo's corner belong to the gizmo, even when they miss an axis end.
        const rect = el.getBoundingClientRect();
        if (this.axesVisible && e.clientX > rect.right - 128 && e.clientY > rect.bottom - 128) {
          this.gizmo.handleClick(e);
          this.dirty = true;
          return;
        }
        this.onPick?.(this.pick(e.clientX, e.clientY), e.shiftKey || e.ctrlKey || e.metaKey);
      });
    }

    /** What lies under a client-space point: the surface, and a decal when one is in front of it. */
    pick(clientX, clientY) {
      const hit = { face: null, point: null, decal: null };
      if (!this.model) return hit;
      const rect = this.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      let surfaceDistance = Infinity;
      for (const h of this.raycaster.intersectObjects(this.model.meshes.map((m) => m.mesh), false)) {
        const wm = this.meshLookup.get(h.object);
        if (wm && h.faceIndex != null) {
          hit.face = wm.faceStart + h.faceIndex;
          hit.point = h.point.clone();
          surfaceDistance = h.distance;
          break;
        }
      }
      const decalHit = this.raycaster.intersectObjects(this.decalLayer.children, false)[0];
      // A decal floats a hair above its surface, so it counts when it is not clearly behind it.
      if (decalHit && decalHit.distance <= surfaceDistance * 1.001 + 1e-6) hit.decal = decalHit.object.userData.decal;
      return hit;
    }
  }

  function shadowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(20,22,30,0.42)');
    g.addColorStop(0.55, 'rgba(20,22,30,0.16)');
    g.addColorStop(1, 'rgba(20,22,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  return {
    Viewport,
  };
})();
