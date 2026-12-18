'use strict';
// Decals: transparent images laid over the gradients. They are separate from
// the atlas on purpose. Each decal is projected onto the surface as its own
// thin piece of geometry, and all decal images share one RGBA texture and one
// material, so a model with decals draws in two calls instead of one.

var GA = GA || {};

GA.decals = (() => {
  const { DecalGeometry } = THREE;
  const { mergeGeometries } = THREE.BufferGeometryUtils;

  // interface DecalImage {
  //   id: number;
  //   name: string;
  //   /** PNG data URL, so a project file can carry the image. */
  //   url: string;
  //   width: number;
  //   height: number;
  // }

  // interface Decal {
  //   id: number;
  //   name: string;
  //   /** Id of the DecalImage it shows. */
  //   image: number;
  //   /** Index of the object it lies on; the decal follows that object in the export. */
  //   mesh: number;
  //   /** Center on the surface and the direction it faces, in world space. */
  //   position: [number, number, number];
  //   normal: [number, number, number];
  //   /** Turn around the normal, in degrees. */
  //   rotation: number;
  //   /** Width in world units; the height follows the image's proportions. */
  //   size: number;
  //   /** Color the image is multiplied by; '#ffffff' leaves it as it is. */
  //   tint: string;
  //   /** 0 = invisible, 1 = as in the image. */
  //   opacity: number;
  //   /** Project onto every object the decal reaches, not only the one it was placed on. */
  //   spread: boolean;
  // }

  /**
   * Tint and opacity are painted into the decal texture, so they need nothing
   * special from the engine's material. Decals that share an image, a tint and
   * an opacity share one place in the texture; this names that place.
   */
  const decalVariant = (d) =>
    `${d.image}|${d.tint}|${Math.round(d.opacity * 100)}`;

  // interface Rect {
  //   x: number;
  //   y: number;
  //   w: number;
  //   h: number;
  // }

  /** Largest side an imported image keeps. Larger images are scaled down. */
  const MAX_IMAGE = 1024;
  const PAD = 2;

  const elements = new Map();

  function decode(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('The image could not be read.'));
      img.src = url;
    });
  }

  /** Read an image file, scale it down if needed, and keep it as a PNG data URL. */
  async function loadDecalImage(file, id) {
    const objectUrl = URL.createObjectURL(file);
    let source;
    try {
      source = await decode(objectUrl);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
    if (!source.naturalWidth || !source.naturalHeight) {
      throw new Error('The image has no size. For SVG files, set a width and height in the file.');
    }
    const scale = Math.min(1, MAX_IMAGE / Math.max(source.naturalWidth, source.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/png');
    elements.set(id, await decode(url));
    return { id, name: file.name.replace(/\.[^.]+$/, '') || 'Decal', url, width: canvas.width, height: canvas.height };
  }

  /** Make sure every image of a restored project is decoded and ready to draw. */
  async function restoreDecalImages(images) {
    await Promise.all(
      images.map(async (image) => {
        const img = await decode(image.url);
        elements.set(image.id, img);
      }),
    );
  }

  /**
   * Draw every image variant in use (image × tint × opacity) into one texture
   * and return where each one landed, keyed by decalVariant. The texture is the
   * smallest power-of-two square that holds them at full size; past 2048 px
   * they are scaled down together.
   */
  function packDecals(images, decals, canvas) {
    const rects = new Map();
    const byId = new Map(images.map((i) => [i.id, i]));
    const variants = new Map();
    for (const d of decals) {
      const image = byId.get(d.image);
      if (image) variants.set(decalVariant(d), { image, tint: d.tint, opacity: d.opacity });
    }
    if (!variants.size) {
      canvas.width = canvas.height = 4;
      return rects;
    }
    const order = [...variants].sort(([, a], [, b]) => b.image.height - a.image.height || b.image.width - a.image.width);
    const attempt = (size, scale) => {
      rects.clear();
      let x = 0, y = 0, shelf = 0;
      for (const [key, { image }] of order) {
        const w = Math.max(1, Math.round(image.width * scale));
        const h = Math.max(1, Math.round(image.height * scale));
        if (w + PAD * 2 > size) return false;
        if (x + w + PAD * 2 > size) {
          y += shelf;
          x = 0;
          shelf = 0;
        }
        if (y + h + PAD * 2 > size) return false;
        rects.set(key, { x: x + PAD, y: y + PAD, w, h });
        x += w + PAD * 2;
        shelf = Math.max(shelf, h + PAD * 2);
      }
      return true;
    };
    let size = 64;
    while (size < 2048 && !attempt(size, 1)) size *= 2;
    if (!attempt(size, 1)) {
      let low = 0, high = 1;
      for (let i = 0; i < 20; i++) {
        const mid = (low + high) / 2;
        if (attempt(size, mid)) low = mid;
        else high = mid;
      }
      attempt(size, low);
    }
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    const scratch = document.createElement('canvas');
    for (const [key, { image, tint, opacity }] of variants) {
      const rect = rects.get(key);
      const element = elements.get(image.id);
      if (!rect || !element) continue;
      let source = element;
      if (tint !== '#ffffff') {
        // Multiply the picture by the tint, then cut it back to the picture's own alpha.
        scratch.width = rect.w;
        scratch.height = rect.h;
        const sc = scratch.getContext('2d');
        sc.globalCompositeOperation = 'source-over';
        sc.clearRect(0, 0, rect.w, rect.h);
        sc.drawImage(element, 0, 0, rect.w, rect.h);
        sc.globalCompositeOperation = 'multiply';
        sc.fillStyle = tint;
        sc.fillRect(0, 0, rect.w, rect.h);
        sc.globalCompositeOperation = 'destination-in';
        sc.drawImage(element, 0, 0, rect.w, rect.h);
        source = scratch;
      }
      ctx.globalAlpha = opacity;
      ctx.drawImage(source, rect.x, rect.y, rect.w, rect.h);
    }
    ctx.globalAlpha = 1;
    return rects;
  }

  /** Projector frame of a decal: looks at the surface from outside, turned by its rotation. */
  function projector(decal) {
    const helper = new THREE.Object3D();
    const position = new THREE.Vector3(...decal.position);
    helper.position.copy(position);
    helper.lookAt(position.clone().add(new THREE.Vector3(...decal.normal)));
    helper.rotateZ(THREE.MathUtils.degToRad(decal.rotation));
    helper.updateMatrixWorld(true);
    return helper;
  }

  const meshBoxes = new WeakMap();

  /** World-space bounds of every object, from the model's world-space corners. */
  function boxesOf(model) {
    let boxes = meshBoxes.get(model);
    if (!boxes) {
      const p = model.positions;
      const v = new THREE.Vector3();
      boxes = model.meshes.map((wm) => {
        const box = new THREE.Box3();
        for (let i = wm.faceStart * 9; i < (wm.faceStart + wm.faceCount) * 9; i += 3) box.expandByPoint(v.set(p[i], p[i + 1], p[i + 2]));
        return box;
      });
      meshBoxes.set(model, boxes);
    }
    return boxes;
  }

  /**
   * The decal's geometry in world space, one piece per object it lands on: the
   * part of that object's surface inside the projector, lifted slightly off the
   * surface, with UVs pointing at the decal's place in the decal texture. A
   * decal lands on the object it was placed on, or, when spread, on every
   * object within its reach.
   */
  function decalPieces(
    model,
    decal,
    image,
    rect,
    textureSize,
  ) {
    const pieces = new Map();
    if (decal.size <= 0 || !model.meshes[decal.mesh]) return pieces;
    const helper = projector(decal);
    const width = decal.size;
    const height = (decal.size * image.height) / image.width;
    // Deep enough to follow a curved surface, shallow enough not to reach through thin parts.
    const depth = Math.max(width, height) * 0.5;
    const size = new THREE.Vector3(width, height, depth);
    const facing = new THREE.Vector3(...decal.normal).normalize();
    const lift = (model.bounds.max.distanceTo(model.bounds.min) || 1) * 0.001;

    let targets = [decal.mesh];
    if (decal.spread) {
      const reach = size.length() / 2;
      targets = boxesOf(model)
        .map((box, i) => (box.distanceToPoint(helper.position) <= reach ? i : -1))
        .filter((i) => i >= 0);
    }

    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (const index of targets) {
      const raw = new DecalGeometry(model.meshes[index].mesh, helper.position, helper.rotation, size);
      const position = raw.getAttribute('position');
      const uv = raw.getAttribute('uv');
      const normalAttr = raw.getAttribute('normal');
      const outPos = [];
      const outUv = [];
      const outNormal = [];
      for (let i = 0; position && i + 2 < position.count; i += 3) {
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, i + 1);
        c.fromBufferAttribute(position, i + 2);
        n.subVectors(b, a).cross(c.clone().sub(a));
        const area = n.length();
        // Drop slivers and anything that faces away from the projector (back sides, edges).
        if (area < 1e-12 || n.dot(facing) / area < 0.2) continue;
        for (let k = 0; k < 3; k++) {
          const p = k === 0 ? a : k === 1 ? b : c;
          outPos.push(p.x + facing.x * lift, p.y + facing.y * lift, p.z + facing.z * lift);
          // The projector's v runs up; the texture's v = 0 is its top row.
          outUv.push(
            (rect.x + uv.getX(i + k) * rect.w) / textureSize,
            (rect.y + (1 - uv.getY(i + k)) * rect.h) / textureSize,
          );
          if (normalAttr) outNormal.push(normalAttr.getX(i + k), normalAttr.getY(i + k), normalAttr.getZ(i + k));
          else outNormal.push(facing.x, facing.y, facing.z);
        }
      }
      raw.dispose();
      if (!outPos.length) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(outNormal, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
      pieces.set(index, geometry);
    }
    return pieces;
  }

  /** A decal's pieces as one geometry, for the preview. */
  function joinPieces(pieces) {
    const list = [...pieces.values()];
    if (!list.length) return null;
    return list.length === 1 ? list[0].clone() : mergeGeometries(list, false);
  }

  /** The four corners of the decal's frame in world space, for drawing its outline. */
  function decalOutline(model, decal, image) {
    const helper = projector(decal);
    const w = decal.size / 2;
    const h = (decal.size * image.height) / image.width / 2;
    const lift = (model.bounds.max.distanceTo(model.bounds.min) || 1) * 0.003;
    return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) =>
      new THREE.Vector3(x, y, lift).applyMatrix4(helper.matrixWorld),
    );
  }

  return {
    decalVariant, loadDecalImage, restoreDecalImages, packDecals, decalPieces, joinPieces,
    decalOutline,
  };
})();
