/**
 * Dev-only model viewer (open /model-viewer.html under `npm run dev`). Shows the glTF files in
 * art/export with the game's own look: its toon shading, its meadow daylight, ACES tone mapping
 * at the game's exposure, and the game camera's field of view. Not part of the game build.
 */
import {
  ACESFilmicToneMapping,
  AnimationMixer,
  CircleGeometry,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Timer,
  WebGLRenderer,
  type AnimationClip,
  type Object3D,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { applyToonShading } from '../game/rendering/toon';

/** The model is built with a 0.78-unit body; a Sproutling is 0.6 tall in the game. */
const SPROUT_SCALE = 0.6 / 0.78;

applyToonShading();

const view = new URLSearchParams(location.search).get('view') ?? 'game';
const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new Scene();
scene.background = new Color('#9ec3d8');
scene.fog = new Fog('#9ec3d8', 60, 140);
// The meadow morning stop of the game's daylight (src/game/rendering/theme.ts).
scene.add(new HemisphereLight('#cfe6ff', '#5d7a3a', 1.1));
const sun = new DirectionalLight('#ffd2a0', 2.6);
sun.position.set(14, 22, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun);

const ground = new Mesh(
  new CircleGeometry(120, 64),
  new MeshStandardMaterial({ color: '#6fa645', roughness: 1 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const camera = new PerspectiveCamera(42, innerWidth / innerHeight, 0.05, 320);
const controls = new OrbitControls(camera, renderer.domElement);
const shots: Record<string, [number[], number[]]> = {
  game: [
    [0, 13, 9.5],
    [-1, 0, -1],
  ],
  close: [
    [1.1, 1.6, 3.2],
    [0, 0.45, 0],
  ],
  pot: [
    [6, 9, 13],
    [-1, 3, 0],
  ],
  poses: [
    [0, 1.5, 4.6],
    [0, 0.45, 0],
  ],
};
const [eye, target] = shots[view] ?? shots.game;
camera.position.set(eye[0], eye[1], eye[2]);
controls.target.set(target[0], target[1], target[2]);
controls.update();

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const mixers: AnimationMixer[] = [];

function shadows(root: Object3D): void {
  root.traverse((o) => {
    if ((o as Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });
}

function sprout(
  model: Object3D,
  clips: AnimationClip[],
  clip: string,
  x: number,
  z: number,
  turn: number,
  phase: number,
): void {
  const copy = cloneSkinned(model);
  copy.scale.setScalar(SPROUT_SCALE);
  copy.position.set(x, 0, z);
  copy.rotation.y = turn;
  shadows(copy);
  scene.add(copy);
  const mixer = new AnimationMixer(copy);
  const found = clips.find((c) => c.name === clip) ?? clips[0];
  const action = mixer.clipAction(found);
  action.play();
  action.time = phase * found.duration;
  mixers.push(mixer);
}

async function main(): Promise<void> {
  const base = '/art/export/';
  const [ember, pot] = await Promise.all([
    loader.loadAsync(base + 'emberling.glb'),
    loader.loadAsync(base + 'flowerpot.glb'),
  ]);
  const clips = ember.animations;

  if (view === 'poses') {
    ['Idle', 'Walk', 'Run', 'Carry', 'Thrown'].forEach((clip, i) =>
      sprout(ember.scene, clips, clip, (i - 2) * 0.95, 0, 0.35, 0.3),
    );
  } else if (view === 'close') {
    sprout(ember.scene, clips, 'Idle', 0, 0, 0.3, 0);
    sprout(ember.scene, clips, 'Walk', -1.1, -0.9, 0.9, 0.2);
    sprout(ember.scene, clips, 'Carry', 1.0, -1.2, -0.4, 0.5);
  } else {
    // A squad round the Warden's spot, some idle, some walking off, two carrying.
    let i = 0;
    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 8 : 12;
      for (let k = 0; k < count; k++, i++) {
        const a = (k / count) * Math.PI * 2 + ring * 0.3;
        const r = 1.1 + ring * 0.9;
        const clip = i % 7 === 3 ? 'Carry' : i % 3 === 0 ? 'Walk' : 'Idle';
        sprout(
          ember.scene,
          clips,
          clip,
          Math.cos(a) * r,
          Math.sin(a) * r,
          -a + Math.PI / 2,
          (i * 0.37) % 1,
        );
      }
    }
    for (let k = 0; k < 6; k++) {
      sprout(ember.scene, clips, k % 2 ? 'Run' : 'Walk', 3 + k * 0.7, -2 - k * 0.5, 2.3, k * 0.21);
    }
  }
  const potScene = pot.scene;
  shadows(potScene);
  potScene.position.set(view === 'pot' ? 0 : -7, 0, view === 'pot' ? 0 : -6);
  scene.add(potScene);

  const timer = new Timer();
  let frames = 0;
  renderer.setAnimationLoop(() => {
    timer.update();
    const dt = timer.getDelta();
    for (const m of mixers) m.update(dt);
    controls.update();
    renderer.render(scene, camera);
    if (++frames === 30) (window as unknown as { viewerReady: boolean }).viewerReady = true;
  });
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

void main();
