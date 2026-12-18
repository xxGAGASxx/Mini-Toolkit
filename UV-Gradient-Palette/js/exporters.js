'use strict';
// Export: GLB with the atlas embedded, ASCII FBX that references the atlas
// PNG, and the PNG itself.

var GA = GA || {};

GA.exporters = (() => {
  const { GLTFExporter } = THREE;
  const { mergeGeometries, mergeVertices } = THREE.BufferGeometryUtils;
  const { clone: cloneSkinned } = THREE.SkeletonUtils;
  const { zipSync } = fflate;

  const MATERIAL_NAME = 'GradientAtlas';
  const DECAL_MATERIAL_NAME = 'Decals';

  /** Decals to export: their geometry in world space, grouped by the object they lie on. */
  // interface DecalExport {
  //   canvas: HTMLCanvasElement;
  //   /** Object index (into model.meshes) to the decal geometries on that object. */
  //   byMesh: Map<number, THREE.BufferGeometry[]>;
  // }

  /**
   * One decal mesh per object, in that object's own space, so the decals move
   * with it. Returns object index to geometry.
   */
  function localDecals(model, decals) {
    const out = new Map();
    for (const [index, list] of decals.byMesh) {
      const owner = model.meshes[index]?.mesh;
      if (!owner || !list.length) continue;
      const merged = mergeGeometries(list.map((g) => g.clone()), false);
      if (!merged) continue;
      merged.applyMatrix4(owner.matrixWorld.clone().invert());
      out.set(index, merged);
    }
    return out;
  }

  /** Encode a canvas (the atlas or the AO map) as PNG. */
  function atlasPng(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(async (blob) => {
        if (!blob) return reject(new Error('Could not encode the texture as PNG.'));
        resolve(new Uint8Array(await blob.arrayBuffer()));
      }, 'image/png');
    });
  }

  /**
   * GLB: original hierarchy, names and animations, welded vertices, one material
   * with the atlas and, when baked, the AO map as its occlusion texture.
   */
  async function exportGlb(
    model,
    canvas,
    filter = 'linear',
    ao = null,
    decals = null,
  ) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.name = 'atlas';
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    if (filter === 'nearest') {
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
    }
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.9,
      metalness: 0,
      side: model.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    });
    material.name = MATERIAL_NAME;
    // glTF reads occlusion from the red channel, here through the second UV set.
    let aoTexture = null;
    if (ao) {
      aoTexture = new THREE.CanvasTexture(ao.canvas);
      aoTexture.name = 'ao';
      aoTexture.flipY = false;
      aoTexture.channel = 1;
      aoTexture.wrapS = aoTexture.wrapT = THREE.ClampToEdgeWrapping;
      material.aoMap = aoTexture;
      material.aoMapIntensity = ao.strength;
    }

    const work = new Set(model.meshes.map((m) => m.mesh));
    const copy = cloneSkinned(model.root);
    const originals = [];
    const copies = [];
    model.root.traverse((o) => originals.push(o));
    copy.traverse((o) => copies.push(o));
    const made = [];
    copies.forEach((node, i) => {
      const mesh = node;
      if (!mesh.isMesh) return;
      if (work.has(originals[i])) {
        // The preview's own attribute has no meaning outside the tool.
        const source = originals[i].geometry.clone();
        source.deleteAttribute('unpainted');
        mesh.geometry = mergeVertices(source);
        source.dispose();
        made.push(mesh.geometry);
      }
      mesh.material = material;
    });

    // Decals: a second, blended material; each decal mesh hangs under the object it lies on.
    let decalMaterial = null;
    let decalTexture = null;
    if (decals) {
      const local = localDecals(model, decals);
      if (local.size) {
        decalTexture = new THREE.CanvasTexture(decals.canvas);
        decalTexture.name = 'decals';
        decalTexture.colorSpace = THREE.SRGBColorSpace;
        decalTexture.flipY = false;
        decalTexture.wrapS = decalTexture.wrapT = THREE.ClampToEdgeWrapping;
        decalMaterial = new THREE.MeshStandardMaterial({ map: decalTexture, transparent: true, roughness: 0.9, metalness: 0 });
        decalMaterial.name = DECAL_MATERIAL_NAME;
        for (const [index, geometry] of local) {
          const at = originals.indexOf(model.meshes[index].mesh);
          const welded = mergeVertices(geometry);
          geometry.dispose();
          made.push(welded);
          const mesh = new THREE.Mesh(welded, decalMaterial);
          mesh.name = `${copies[at].name || 'Object'}_decals`;
          copies[at].add(mesh);
        }
      }
    }

    const scene = new THREE.Scene();
    scene.add(copy);
    try {
      const result = await new GLTFExporter().parseAsync(scene, {
        binary: true,
        animations: model.animations,
      });
      return new Uint8Array(result);
    } finally {
      made.forEach((g) => g.dispose());
      material.dispose();
      texture.dispose();
      aoTexture?.dispose();
      decalMaterial?.dispose();
      decalTexture?.dispose();
    }
  }

  // ---- FBX (ASCII 7.4) ----------------------------------------------------

  const num = (n) => {
    if (!Number.isFinite(n)) return '0';
    const s = n.toFixed(6);
    return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') || '0' : s;
  };

  function block(values, perLine = 48) {
    const lines = [];
    for (let i = 0; i < values.length; i += perLine) lines.push(values.slice(i, i + perLine).join(','));
    return lines.join(',\n');
  }

  const fbxName = (s, fallback) => (s || fallback).replace(/["\r\n]/g, "'").replace(/::/g, '_');

  function fbxGeometry(id, name, geometry) {
    const pos = geometry.getAttribute('position');
    const nor = geometry.getAttribute('normal');
    const uv = geometry.getAttribute('uv');
    const uv2 = geometry.getAttribute('uv1');
    const count = pos.count;

    // Control points are welded by position; normals and UVs stay per polygon corner.
    const pointIndex = new Map();
    const points = [];
    const polygons = [];
    const normals = [];
    const uvIndex = new Map();
    const uvs = [];
    const uvRefs = [];
    const uv2Index = new Map();
    const uv2s = [];
    const uv2Refs = [];

    for (let i = 0; i < count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const key = `${x},${y},${z}`;
      let p = pointIndex.get(key);
      if (p === undefined) {
        p = pointIndex.size;
        pointIndex.set(key, p);
        points.push(x, y, z);
      }
      // The last corner of each polygon is stored as -(index + 1).
      polygons.push(i % 3 === 2 ? -(p + 1) : p);
      normals.push(num(nor.getX(i)), num(nor.getY(i)), num(nor.getZ(i)));

      // FBX puts v = 0 at the bottom of the image.
      const uvKey = `${num(uv.getX(i))},${num(1 - uv.getY(i))}`;
      let t = uvIndex.get(uvKey);
      if (t === undefined) {
        t = uvIndex.size;
        uvIndex.set(uvKey, t);
        uvs.push(uvKey);
      }
      uvRefs.push(t);

      if (uv2) {
        const key = `${num(uv2.getX(i))},${num(1 - uv2.getY(i))}`;
        let c = uv2Index.get(key);
        if (c === undefined) {
          c = uv2Index.size;
          uv2Index.set(key, c);
          uv2s.push(key);
        }
        uv2Refs.push(c);
      }
    }

    // The AO map's UV set goes into a second layer, which engines read as UV2.
    const uv2Element = uv2s.length
      ? `\t\tLayerElementUV: 1 {
\t\t\tVersion: 101
\t\t\tName: "AO"
\t\t\tMappingInformationType: "ByPolygonVertex"
\t\t\tReferenceInformationType: "IndexToDirect"
\t\t\tUV: *${uv2s.length * 2} {
\t\t\t\ta: ${block(uv2s, 24)}
\t\t\t}
\t\t\tUVIndex: *${uv2Refs.length} {
\t\t\t\ta: ${block(uv2Refs)}
\t\t\t}
\t\t}
`
      : '';
    const uv2Layer = uv2s.length
      ? `\t\tLayer: 1 {
\t\t\tVersion: 100
\t\t\tLayerElement:  {
\t\t\t\tType: "LayerElementUV"
\t\t\t\tTypedIndex: 1
\t\t\t}
\t\t}
`
      : '';

    return `\tGeometry: ${id}, "Geometry::${name}", "Mesh" {
\t\tVertices: *${points.length} {
\t\t\ta: ${block(points.map(num))}
\t\t}
\t\tPolygonVertexIndex: *${polygons.length} {
\t\t\ta: ${block(polygons)}
\t\t}
\t\tGeometryVersion: 124
\t\tLayerElementNormal: 0 {
\t\t\tVersion: 101
\t\t\tName: ""
\t\t\tMappingInformationType: "ByPolygonVertex"
\t\t\tReferenceInformationType: "Direct"
\t\t\tNormals: *${normals.length} {
\t\t\t\ta: ${block(normals)}
\t\t\t}
\t\t}
\t\tLayerElementUV: 0 {
\t\t\tVersion: 101
\t\t\tName: "UVMap"
\t\t\tMappingInformationType: "ByPolygonVertex"
\t\t\tReferenceInformationType: "IndexToDirect"
\t\t\tUV: *${uvs.length * 2} {
\t\t\t\ta: ${block(uvs, 24)}
\t\t\t}
\t\t\tUVIndex: *${uvRefs.length} {
\t\t\t\ta: ${block(uvRefs)}
\t\t\t}
\t\t}
${uv2Element}\t\tLayerElementMaterial: 0 {
\t\t\tVersion: 101
\t\t\tName: ""
\t\t\tMappingInformationType: "AllSame"
\t\t\tReferenceInformationType: "IndexToDirect"
\t\t\tMaterials: *1 {
\t\t\t\ta: 0
\t\t\t}
\t\t}
\t\tLayer: 0 {
\t\t\tVersion: 100
\t\t\tLayerElement:  {
\t\t\t\tType: "LayerElementNormal"
\t\t\t\tTypedIndex: 0
\t\t\t}
\t\t\tLayerElement:  {
\t\t\t\tType: "LayerElementMaterial"
\t\t\t\tTypedIndex: 0
\t\t\t}
\t\t\tLayerElement:  {
\t\t\t\tType: "LayerElementUV"
\t\t\t\tTypedIndex: 0
\t\t\t}
\t\t}
${uv2Layer}\t}
`;
  }

  function fbxModel(id, name, type, node) {
    // FBX's default rotation order (X, then Y, then Z) is three.js Euler order 'ZYX'.
    const e = new THREE.Euler().setFromQuaternion(node.quaternion, 'ZYX');
    const deg = THREE.MathUtils.radToDeg;
    return `\tModel: ${id}, "Model::${name}", "${type}" {
\t\tVersion: 232
\t\tProperties70:  {
\t\t\tP: "RotationOrder", "enum", "", "",0
\t\t\tP: "InheritType", "enum", "", "",1
\t\t\tP: "DefaultAttributeIndex", "int", "Integer", "",0
\t\t\tP: "Lcl Translation", "Lcl Translation", "", "A",${num(node.position.x)},${num(node.position.y)},${num(node.position.z)}
\t\t\tP: "Lcl Rotation", "Lcl Rotation", "", "A",${num(deg(e.x))},${num(deg(e.y))},${num(deg(e.z))}
\t\t\tP: "Lcl Scaling", "Lcl Scaling", "", "A",${num(node.scale.x)},${num(node.scale.y)},${num(node.scale.z)}
\t\t}
\t\tShading: T
\t\tCulling: "CullingOff"
\t}
`;
  }

  /**
   * ASCII FBX 7.4, Y-up, right-handed, one unit = one meter. Static geometry
   * and hierarchy only: skinning and animation are not written. The AO map is
   * not linked in the file (FBX has no standard slot for it); its UV set is
   * written as the second UV layer. Decals become a child mesh of the object
   * they lie on, with a second material that refers to the decal PNG.
   */
  function exportFbx(
    model,
    textureFile,
    decals = null,
  ) {
    let nextId = 1000000;
    const objects = [];
    const connections = [];
    const materialId = nextId++;
    const textureId = nextId++;
    const videoId = nextId++;
    const decalGeometry = decals ? localDecals(model, decals) : new Map();
    const decalMaterialId = nextId++;
    const decalTextureId = nextId++;
    const decalVideoId = nextId++;
    const identity = new THREE.Object3D();
    const work = new Map(model.meshes.map((m) => [m.mesh, m]));
    let modelCount = 0;
    let geometryCount = 0;
    let nullCount = 0;

    const visit = (node, parentId) => {
      const id = nextId++;
      const wm = work.get(node);
      const name = fbxName(node.name, wm ? `Mesh${modelCount + 1}` : `Node${modelCount + 1}`);
      modelCount++;
      if (wm) {
        const geometryId = nextId++;
        geometryCount++;
        objects.push(fbxGeometry(geometryId, name, wm.mesh.geometry));
        connections.push(`\tC: "OO",${geometryId},${id}`, `\tC: "OO",${materialId},${id}`);
        const decal = decalGeometry.get(model.meshes.indexOf(wm));
        if (decal) {
          // The decals of this object: a child mesh with no transform of its own.
          const decalId = nextId++;
          const decalGeometryId = nextId++;
          const decalName = `${name}_decals`;
          modelCount++;
          geometryCount++;
          objects.push(fbxGeometry(decalGeometryId, decalName, decal), fbxModel(decalId, decalName, 'Mesh', identity));
          connections.push(
            `\tC: "OO",${decalId},${id}`,
            `\tC: "OO",${decalGeometryId},${decalId}`,
            `\tC: "OO",${decalMaterialId},${decalId}`,
          );
        }
      } else {
        const attributeId = nextId++;
        nullCount++;
        objects.push(`\tNodeAttribute: ${attributeId}, "NodeAttribute::${name}", "Null" {
\t\tTypeFlags: "Null"
\t}
`);
        connections.push(`\tC: "OO",${attributeId},${id}`);
      }
      objects.push(fbxModel(id, name, wm ? 'Mesh' : 'Null', node));
      connections.push(`\tC: "OO",${id},${parentId}`);
      for (const child of node.children) visit(child, id);
    };
    visit(model.root, 0);

    const surface = (ids, material, texture, textureFile) => {
      const file = textureFile.replace(/"/g, "'");
      objects.push(`\tMaterial: ${ids[0]}, "Material::${material}", "" {
\t\tVersion: 102
\t\tShadingModel: "lambert"
\t\tMultiLayer: 0
\t\tProperties70:  {
\t\t\tP: "ShadingModel", "KString", "", "", "lambert"
\t\t\tP: "DiffuseColor", "Color", "", "A",1,1,1
\t\t\tP: "DiffuseFactor", "Number", "", "A",1
\t\t\tP: "AmbientColor", "Color", "", "A",0,0,0
\t\t\tP: "EmissiveColor", "Color", "", "A",0,0,0
\t\t}
\t}
\tTexture: ${ids[1]}, "Texture::${texture}", "" {
\t\tType: "TextureVideoClip"
\t\tVersion: 202
\t\tTextureName: "Texture::${texture}"
\t\tProperties70:  {
\t\t\tP: "UseMaterial", "bool", "", "",1
\t\t\tP: "WrapModeU", "enum", "", "",1
\t\t\tP: "WrapModeV", "enum", "", "",1
\t\t}
\t\tMedia: "Video::${texture}"
\t\tFileName: "${file}"
\t\tRelativeFilename: "${file}"
\t\tModelUVTranslation: 0,0
\t\tModelUVScaling: 1,1
\t\tTexture_Alpha_Source: "${texture === 'decals' ? 'Alpha_Black' : 'None'}"
\t\tCropping: 0,0,0,0
\t}
\tVideo: ${ids[2]}, "Video::${texture}", "Clip" {
\t\tType: "Clip"
\t\tProperties70:  {
\t\t\tP: "Path", "KString", "XRefUrl", "", "${file}"
\t\t}
\t\tUseMipMap: 0
\t\tFilename: "${file}"
\t\tRelativeFilename: "${file}"
\t}
`);
      connections.push(`\tC: "OP",${ids[1]},${ids[0]}, "DiffuseColor"`, `\tC: "OO",${ids[2]},${ids[1]}`);
    };
    surface([materialId, textureId, videoId], MATERIAL_NAME, 'atlas', textureFile);
    const surfaces = decalGeometry.size ? 2 : 1;
    if (decals && decalGeometry.size) {
      surface([decalMaterialId, decalTextureId, decalVideoId], DECAL_MATERIAL_NAME, 'decals', decals.textureFile);
      // The decal texture's alpha drives the material's transparency.
      connections.push(`\tC: "OP",${decalTextureId},${decalMaterialId}, "TransparentColor"`);
    }

    const definitions = [
      ['GlobalSettings', 1],
      ['Model', modelCount],
      ['Geometry', geometryCount],
      ['NodeAttribute', nullCount],
      ['Material', surfaces],
      ['Texture', surfaces],
      ['Video', surfaces],
    ];
    const used = definitions.filter(([, n]) => n > 0);
    const total = used.reduce((n, [, c]) => n + c, 0);

    return `; FBX 7.4.0 project file
; Created by Gradient Atlas
; ----------------------------------------------------

FBXHeaderExtension:  {
\tFBXHeaderVersion: 1003
\tFBXVersion: 7400
\tCreator: "Gradient Atlas"
}
GlobalSettings:  {
\tVersion: 1000
\tProperties70:  {
\t\tP: "UpAxis", "int", "Integer", "",1
\t\tP: "UpAxisSign", "int", "Integer", "",1
\t\tP: "FrontAxis", "int", "Integer", "",2
\t\tP: "FrontAxisSign", "int", "Integer", "",1
\t\tP: "CoordAxis", "int", "Integer", "",0
\t\tP: "CoordAxisSign", "int", "Integer", "",1
\t\tP: "OriginalUpAxis", "int", "Integer", "",1
\t\tP: "OriginalUpAxisSign", "int", "Integer", "",1
\t\tP: "UnitScaleFactor", "double", "Number", "",100
\t\tP: "OriginalUnitScaleFactor", "double", "Number", "",100
\t}
}

Documents:  {
\tCount: 1
\tDocument: 999999, "", "Scene" {
\t\tProperties70:  {
\t\t\tP: "SourceObject", "object", "", ""
\t\t\tP: "ActiveAnimStackName", "KString", "", "", ""
\t\t}
\t\tRootNode: 0
\t}
}

References:  {
}

Definitions:  {
\tVersion: 100
\tCount: ${total}
${used.map(([type, n]) => `\tObjectType: "${type}" {\n\t\tCount: ${n}\n\t}`).join('\n')}
}

Objects:  {
${objects.join('')}}

Connections:  {
${connections.join('\n')}
}
`;
  }

  // ---- Saving -------------------------------------------------------------

  function zip(files) {
    return zipSync(files, { level: 6 });
  }

  /** Save a file through a download link. */
  function saveFile(filename, data) {
    const url = URL.createObjectURL(new Blob([data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  return {
    MATERIAL_NAME, DECAL_MATERIAL_NAME, atlasPng, exportGlb, exportFbx, zip, saveFile,
  };
})();
