// Vitrine : un seul emballage face à l'utilisateur, posé sur une ombre.
// Le fond est transparent : le dégradé de la page (DA) passe dessous.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { startLoop } from '../../engine/loop';
import { castsShadow } from './finish';
import { createProduct } from './models';
import { releasePrints } from './prints';
import type { ShelfTrend } from './trends';

const MAX_PIXEL_RATIO = 2;
const FOV = 26;
/** Hauteur du produit une fois mis à l'échelle (unités de scène). */
const PRODUCT_HEIGHT = 1;
/** Largeur (et profondeur) max : un sachet large ne passe pas sous les flèches. */
const PRODUCT_WIDTH = 0.7;
/** Part de la hauteur du canvas occupée par le produit. */
const FILL = 0.62;
/** Distance d'entrée / de sortie latérale d'un produit. */
const SLIDE = 2.6;
const MINT = 0x6cf5c8;

export interface ShowcaseExperience {
  /** `direction` : 1 = suivant (entre par la droite), -1 = précédent. */
  show(trend: ShelfTrend | null, direction: 1 | -1): void;
  dispose(): void;
}

interface Item {
  group: THREE.Group;
  target: number;
}

function createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

function addLights(scene: THREE.Scene): void {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3540, 0.7));
  const key = new THREE.DirectionalLight(0xfff4ea, 2.2);
  key.position.set(-2, 4, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -2;
  key.shadow.camera.right = key.shadow.camera.top = 2;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  // Contre-jour menthe : la touche néon de la DA
  const rim = new THREE.DirectionalLight(MINT, 1.6);
  rim.position.set(2.5, 2, -3);
  scene.add(rim);
}

function createGround(): THREE.Mesh {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.ShadowMaterial({ opacity: 0.28 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

/** Emballage en cotes réelles → hauteur fixe, centré, ombres portées. */
function buildItem(trend: ShelfTrend, direction: 1 | -1): Item {
  const product = createProduct(trend);
  const size = new THREE.Box3()
    .setFromObject(product)
    .getSize(new THREE.Vector3());
  const fit = Math.max(
    size.y / PRODUCT_HEIGHT,
    size.x / PRODUCT_WIDTH,
    size.z / PRODUCT_WIDTH,
    1e-3,
  );
  product.scale.setScalar(1 / fit);
  product.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const list = Array.isArray(node.material) ? node.material : [node.material];
    node.castShadow = list.some(castsShadow);
  });
  const group = new THREE.Group();
  group.add(product);
  group.position.x = direction * SLIDE;
  return { group, target: 0 };
}

/** Matières encore à l'écran : les impressions des autres sont libérées. */
function materialsOf(items: readonly Item[]): Set<THREE.Material> {
  const used = new Set<THREE.Material>();
  for (const { group } of items) {
    group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      for (const material of [node.material].flat()) used.add(material);
    });
  }
  return used;
}

/** Caméra de face : le produit tient en hauteur comme en largeur. */
function frame(
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
): void {
  camera.aspect = width / height;
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
  const fitH = PRODUCT_HEIGHT / (2 * tan * FILL);
  const fitW = (PRODUCT_WIDTH * 1.3) / (2 * tan * camera.aspect * FILL);
  const dist = Math.max(fitH, fitW);
  camera.position.set(0, PRODUCT_HEIGHT * 0.62, dist);
  camera.lookAt(0, PRODUCT_HEIGHT * 0.45, 0);
  camera.updateProjectionMatrix();
}

/** Glisse l'entrant vers le centre, le sortant hors champ ; léger balancement. */
function animate(items: Item[], dt: number, time: number): Item[] {
  for (const item of items) {
    item.group.position.x = THREE.MathUtils.damp(
      item.group.position.x,
      item.target,
      6,
      dt,
    );
    item.group.rotation.y = Math.sin(time * 0.6) * 0.4;
  }
  const gone = items.filter(
    (item) =>
      item.target !== 0 && Math.abs(item.group.position.x - item.target) < 0.05,
  );
  for (const item of gone) item.group.removeFromParent();
  return gone.length ? items.filter((item) => !gone.includes(item)) : items;
}

/** Monte la vitrine dans `container`. `dispose` retire le canvas et le GPU. */
export function createShowcaseExperience(
  container: HTMLElement,
): ShowcaseExperience {
  const canvas = document.createElement('canvas');
  canvas.className = 'block h-full w-full';
  container.append(canvas);
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
  addLights(scene);
  const ground = createGround();
  scene.add(ground);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    frame(camera, w, h);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  let items: Item[] = [];
  let shown: number | null = null;
  const stop = startLoop((dt, time) => {
    const before = items.length;
    items = animate(items, dt, time);
    if (items.length < before) releasePrints(materialsOf(items));
    renderer.render(scene, camera);
  });

  return {
    show(trend, direction) {
      if ((trend?.id ?? null) === shown) return;
      shown = trend?.id ?? null;
      for (const item of items) item.target = -direction * SLIDE;
      if (!trend) return;
      const item = buildItem(trend, direction);
      scene.add(item.group);
      items.push(item);
    },
    dispose() {
      stop();
      observer.disconnect();
      for (const item of items) item.group.removeFromParent();
      releasePrints(new Set());
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
