'use strict';
// The 3D view: renderer, scene, lights, orbit controls, render loop and resizing.

const view = $('#view');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.domElement.className = 'gl';
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.autoClear = false;
renderer.toneMapping = THREE.NeutralToneMapping;
view.prepend(renderer.domElement);
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 1000);
camera.position.set(6, 4, 8);
scene.add(camera);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.75;
const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
keyLight.position.set(0.6, 1, 0.5);
keyLight.target.position.set(0, 0, -1);
camera.add(keyLight, keyLight.target);
const helpers = new THREE.Group();
scene.add(helpers);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.15;
controls.zoomToCursor = true;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };

let needsRender = true;
const requestRender = () => { needsRender = true; };
controls.addEventListener('change', requestRender);

const overlayMat = new THREE.MeshBasicMaterial({ color: 0x07090c, wireframe: true, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });

// per-frame work added by later files (animation playback); each asks for a render when it changes the view
const frameHooks = [];

renderer.setAnimationLoop(() => {
  for (const hook of frameHooks) hook();
  const moved = controls.update();
  if (!moved && !needsRender) return;
  needsRender = false;
  drawFrame();
});

// the model with its helpers, then the wireframe overlay pass (also called by the screenshot)
function drawFrame() {
  // keep the depth range proportional to the orbit distance
  const d = camera.position.distanceTo(controls.target) || 1;
  camera.near = d / 300;
  camera.far = d * 30 + (model ? model.diag * 4 : 100);
  camera.updateProjectionMatrix();
  renderer.clear();
  camera.layers.enableAll();
  renderer.render(scene, camera);
  if (state.wire && state.mode !== 'wire' && model) {
    camera.layers.set(0);            // model only — helpers live on layer 1
    scene.overrideMaterial = overlayMat;
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    camera.layers.enableAll();
  }
}

new ResizeObserver(() => {
  const w = view.clientWidth, h = view.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  requestRender();
}).observe(view);
