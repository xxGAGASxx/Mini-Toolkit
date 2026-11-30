'use strict';
// The debug materials each draw mode and view puts on the meshes.

function patchShader(m, worldNormals, backfaces, chan) {
  if (!worldNormals && !backfaces && !chan) return;
  m.onBeforeCompile = sh => {
    // data maps: show only the channel the shader samples (see SLOT_CH) as grey
    if (chan) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>',
      `#include <map_fragment>\n\tdiffuseColor.rgb = vec3( diffuseColor.${chan} );`);
    if (worldNormals) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n\tnormal = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );');
    if (backfaces) sh.fragmentShader = sh.fragmentShader.replace(/}\s*$/,
      '\tif ( ! gl_FrontFacing ) gl_FragColor = vec4( 0.95, 0.12, 0.2, 1.0 );\n}');
  };
  m.customProgramCacheKey = () => `dbg${+worldNormals}${+backfaces}${chan || ''}`;
}

function buildMat(e, hasColor) {
  const { mode, channel: ch } = state;
  const lit = mode === 'shaded';
  const { base: { tex: base }, normal: { tex: nrm }, rough: { tex: rgh }, metal: { tex: mtl }, ao: { tex: ao } } = e.slots;
  const B = p => new THREE.MeshBasicMaterial({ toneMapped: false, ...p });
  const L = p => new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.6, ...p });
  const grey = v => new THREE.Color().setRGB(v, v, v, THREE.SRGBColorSpace);
  let m;
  switch (ch) {
    case 'material':
      if (mode === 'wire') m = B({ color: 0xb9c6d8 });
      else if (!lit) m = B({ color: e.color, map: base });
      else m = L({ color: e.color, map: base, normalMap: nrm, roughnessMap: rgh, roughness: rgh ? e.roughMul : e.roughness,
                   metalnessMap: mtl, metalness: mtl ? e.metalMul : e.metalness, aoMap: ao, aoMapIntensity: e.aoIntensity });
      if (mode !== 'wire') { m.transparent = e.transparent; m.opacity = e.opacity; m.alphaTest = e.alphaTest; }
      break;
    case 'base': {
      const p = { map: base, color: base ? 0xffffff : e.color };
      m = lit ? L(p) : B(p); break;
    }
    case 'normal':
      m = lit ? L({ color: 0xb4b4b4, normalMap: nrm, roughness: 0.45 })
              : B(nrm ? { map: displayTex(nrm) } : { color: 0x8080ff });
      break;
    case 'rough':
      m = lit ? L({ color: 0xb8b8b8, metalness: 1, roughnessMap: rgh, roughness: rgh ? e.roughMul : e.roughness })
              : B(rgh ? { map: displayTex(rgh) } : { color: grey(e.roughness) });
      break;
    case 'metal':
      m = lit ? L({ color: 0xc4c4c4, roughness: 0.25, metalnessMap: mtl, metalness: mtl ? e.metalMul : e.metalness })
              : B(mtl ? { map: displayTex(mtl) } : { color: grey(e.metalness) });
      break;
    case 'ao':
      m = lit ? L({ color: 0xd8d8d8, roughness: 0.9, aoMap: ao, aoMapIntensity: e.aoIntensity })
              : B(ao ? { map: displayTex(ao) } : { color: 0xffffff });
      break;
    case 'checker': m = lit ? L({ map: checkerTex, roughness: 0.7 }) : B({ map: checkerTex }); break;
    case 'uv': m = B({ map: uvGradTex }); break;
    case 'vcolor': m = !hasColor ? B({ color: 0x3a3f48 }) : lit ? L({ vertexColors: true, roughness: 0.7 }) : B({ vertexColors: true }); break;
    case 'normals': m = new THREE.MeshNormalMaterial(); break;
  }
  if (mode === 'wire') m.wireframe = true;
  m.side = state.back ? THREE.DoubleSide : THREE.FrontSide;
  m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 1;
  if (m.normalScale) m.normalScale.set(e.normalScale.x, e.normalScale.y * (state.flipY ? -1 : 1));
  patchShader(m, ch === 'normals', state.back, !lit && e.slots[ch]?.tex ? SLOT_CH[ch] : null);
  return m;
}

const matCache = new Map();
function applyMaterials() {
  if (!model) return;
  for (const m of matCache.values()) m.dispose();
  matCache.clear();
  checkerTex.channel = uvGradTex.channel = UV_CH[state.uvSet] ?? 0;
  // glTF puts the UV origin at the image's top-left; flip the checker so its letters still read correctly
  if (checkerTex.flipY !== !model.gltf) { checkerTex.flipY = !model.gltf; checkerTex.needsUpdate = true; }
  for (const mesh of model.meshes) {
    const hasColor = !!mesh.geometry.attributes.color;
    const mats = mesh.userData.entries.map(e => {
      const key = e.id + (hasColor ? 'c' : '');
      if (!matCache.has(key)) matCache.set(key, buildMat(e, hasColor));
      return matCache.get(key);
    });
    mesh.material = mesh.userData.multi ? mats : mats[0];
  }
  requestRender();
}
