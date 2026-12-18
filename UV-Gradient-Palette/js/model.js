'use strict';
// Turns a loaded scene into a working model: every mesh becomes non-indexed
// (so neighboring face groups can carry different UVs on shared vertices),
// and faces get global ids across all meshes.

var GA = GA || {};

GA.model = (() => {
  const { deinterleaveGeometry } = THREE.BufferGeometryUtils;

  // interface WorkMesh {
  //   mesh: THREE.Mesh;
  //   faceStart: number;
  //   faceCount: number;
  //   uv: Float32Array;
  //   uvAttr: THREE.BufferAttribute;
  //   /**
  //    * Per vertex: -1 where the face is painted with a gradient of the atlas, or
  //    * the position (0 bottom .. 1 top) along the built-in gradient where it is not.
  //    */
  //   unpainted: Float32Array;
  //   unpaintedAttr: THREE.BufferAttribute;
  // }

  // interface SourceMaterial {
  //   name: string;
  //   color: string; // '#rrggbb'
  // }

  // interface Model {
  //   root: THREE.Object3D;
  //   animations: THREE.AnimationClip[];
  //   meshes: WorkMesh[];
  //   faceCount: number;
  //   /** World-space corner positions, 9 floats per face. */
  //   positions: Float32Array;
  //   faceMesh: Uint32Array;
  //   faceMaterial: Uint32Array;
  //   materials: SourceMaterial[];
  //   bounds: THREE.Box3;
  //   doubleSided: boolean;
  // }

  function prepareModel(root, animations = []) {
    root.updateMatrixWorld(true);

    const found = [];
    root.traverse((o) => {
      const m = o;
      if (m.isMesh && m.geometry?.getAttribute('position')) found.push(m);
    });
    if (!found.length) throw new Error('The file has no mesh geometry.');

    const materials = [];
    const materialIds = new Map();
    let doubleSided = false;
    const materialId = (mat) => {
      const key = mat ? mat.uuid : 'none';
      let id = materialIds.get(key);
      if (id === undefined) {
        id = materials.length;
        const color = mat?.color;
        materials.push({
          name: mat?.name || `Material ${id + 1}`,
          color: color ? '#' + color.getHexString() : '#c8c8c8',
        });
        materialIds.set(key, id);
        if (mat && mat.side === THREE.DoubleSide) doubleSided = true;
      }
      return id;
    };

    const meshes = [];
    const perMeshMaterial = [];
    let faceCount = 0;

    for (const mesh of found) {
      let g = mesh.geometry;
      const interleaved = Object.values(g.attributes).some(
        (a) => a.isInterleavedBufferAttribute,
      );
      g = g.index ? g.toNonIndexed() : g.clone();
      if (interleaved) deinterleaveGeometry(g);

      const vertexCount = g.getAttribute('position').count;
      const faces = Math.floor(vertexCount / 3);
      if (!faces) continue;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const faceMat = new Uint32Array(faces).fill(materialId(mats[0]));
      for (const grp of g.groups) {
        const id = materialId(mats[grp.materialIndex ?? 0] ?? mats[0]);
        const end = Math.min(faces, Math.floor((grp.start + grp.count) / 3));
        for (let f = Math.floor(grp.start / 3); f < end; f++) faceMat[f] = id;
      }
      g.clearGroups();

      // Vertex colors would tint the atlas colors in most engines.
      g.deleteAttribute('color');
      for (const name of Object.keys(g.attributes)) {
        if (/^uv\d+$/.test(name)) g.deleteAttribute(name);
      }
      if (!g.getAttribute('normal')) g.computeVertexNormals();

      const uv = new Float32Array(vertexCount * 2);
      const uvAttr = new THREE.BufferAttribute(uv, 2);
      g.setAttribute('uv', uvAttr);
      const unpainted = new Float32Array(vertexCount).fill(-1);
      const unpaintedAttr = new THREE.BufferAttribute(unpainted, 1);
      g.setAttribute('unpainted', unpaintedAttr);

      mesh.geometry = g;
      meshes.push({ mesh, faceStart: faceCount, faceCount: faces, uv, uvAttr, unpainted, unpaintedAttr });
      perMeshMaterial.push(faceMat);
      faceCount += faces;
    }
    if (!faceCount) throw new Error('The file has no triangles.');

    const positions = new Float32Array(faceCount * 9);
    const faceMesh = new Uint32Array(faceCount);
    const faceMaterial = new Uint32Array(faceCount);
    const bounds = new THREE.Box3();
    const v = new THREE.Vector3();

    meshes.forEach((wm, mi) => {
      const pos = wm.mesh.geometry.getAttribute('position');
      const world = wm.mesh.matrixWorld;
      for (let i = 0; i < wm.faceCount * 3; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(world);
        const o = (wm.faceStart * 3 + i) * 3;
        positions[o] = v.x;
        positions[o + 1] = v.y;
        positions[o + 2] = v.z;
        bounds.expandByPoint(v);
      }
      faceMesh.fill(mi, wm.faceStart, wm.faceStart + wm.faceCount);
      faceMaterial.set(perMeshMaterial[mi], wm.faceStart);
    });

    return { root, animations, meshes, faceCount, positions, faceMesh, faceMaterial, materials, bounds, doubleSided };
  }

  return {
    prepareModel,
  };
})();
