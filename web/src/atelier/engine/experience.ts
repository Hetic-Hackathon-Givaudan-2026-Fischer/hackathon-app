// Showroom : vue d'ensemble d'une étagère design ; l'arôme choisi quitte sa
// tablette et vient face à l'utilisateur, l'étagère passe sous un voile.
// Fond transparent : le dégradé de la page (DA) passe dessous.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { startLoop } from '../../engine/loop';
import { canvasTexture, createSurface } from '../../engine/scene/shared/canvas';
import { createCabinet } from './furniture';
import {
  FOV,
  HEIGHT,
  OUTER_WIDTH,
  PRODUCT_SCALE,
  SHELF_DEPTH,
  VIEW,
  VIEW_FILL,
  VIEW_FILL_Y,
} from './metrics';
import { createProduct } from './models';
import { releasePrints } from './prints';
import {
  clearProducts,
  placeProducts,
  poseProducts,
  usedMaterials,
  type PlacedProduct,
} from './products';
import type { ShelfTrend } from './trends';

/** Colonne des cartes à droite du canvas en mode focus (lue aussi par React). */
export const FOCUS_PANEL = { max: 460, frac: 0.42, gap: 20 } as const;

const MAX_PIXEL_RATIO = 2;
const MINT = 0x6cf5c8;
const NIGHT = 0x120d16;
/** Le produit en focus flotte à cette part de la distance caméra → étagère. */
const FOCUS_DEPTH = 0.42;
/** Part de la hauteur visible occupée par le produit en focus. */
const FOCUS_FILL = 0.6;
const VEIL_OPACITY = 0.72;
const ARRIVED = 0.004;

export interface ShowroomEvents {
  onPick(id: number): void;
  onHover(id: number | null): void;
}

export interface ShowroomExperience {
  setShelf(trends: readonly ShelfTrend[]): void;
  /** `null` : retour à la vue d'ensemble. `direction` : sens du glissement. */
  focus(trend: ShelfTrend | null, direction: 1 | -1): void;
  dispose(): void;
}

/** Produit au premier plan (enfant de la caméra), vers sa destination. */
interface Flyer {
  id: number;
  group: THREE.Group;
  size: THREE.Vector3;
  goal: 'focus' | 'slot' | 'out';
  side: number;
}

/** Emplacement du focus, en repère caméra, recalculé au redimensionnement. */
interface Spot {
  anchor: THREE.Vector3;
  height: number;
  width: number;
  halfWidth: number;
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
  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3540, 0.8));
  const key = new THREE.DirectionalLight(0xfff4ea, 2);
  key.position.set(-2, 4, 4);
  key.target.position.set(0, HEIGHT / 2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = key.shadow.camera.bottom = -2;
  key.shadow.camera.right = key.shadow.camera.top = 2;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  // Contre-jour menthe : la touche néon de la DA
  const rim = new THREE.DirectionalLight(MINT, 1.4);
  rim.position.set(2.5, 2.5, -3);
  scene.add(rim);
}

function createGround(): THREE.Mesh {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.ShadowMaterial({ opacity: 0.3 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

/** Opaque au centre, nul aux bords : le voile n'a pas d'arête visible. */
function vignette(): THREE.CanvasTexture {
  const { canvas, ctx } = createSurface(256, 256);
  const fade = ctx.createRadialGradient(128, 128, 40, 128, 128, 128);
  fade.addColorStop(0, '#FFFFFF');
  fade.addColorStop(1, '#000000');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 256, 256);
  return canvasTexture(canvas, { srgb: false });
}

function createVeil(): THREE.Mesh<
  THREE.PlaneGeometry,
  THREE.MeshBasicMaterial
> {
  const material = new THREE.MeshBasicMaterial({
    color: NIGHT,
    alphaMap: vignette(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
}

/** Caméra de face, étagère entière dans le cadre. Renvoie la distance. */
function frameShelf(camera: THREE.PerspectiveCamera, aspect: number): number {
  camera.aspect = aspect;
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
  const distH = HEIGHT / (2 * tan * VIEW_FILL_Y);
  const distW = OUTER_WIDTH / (2 * tan * aspect * VIEW_FILL);
  const dist = Math.max(distH, distW);
  const target = new THREE.Vector3(0, HEIGHT * 0.47, SHELF_DEPTH * 0.4);
  camera.position
    .copy(target)
    .addScaledVector(new THREE.Vector3(VIEW.x, VIEW.y, VIEW.z), dist);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  return dist;
}

/** Focus centré dans la zone libre à gauche des cartes. */
function focusSpot(
  camera: THREE.PerspectiveCamera,
  width: number,
  dist: number,
): Spot {
  const depth = dist * FOCUS_DEPTH;
  const halfH = depth * Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
  const halfW = halfH * camera.aspect;
  const panel =
    Math.min(FOCUS_PANEL.max, width * FOCUS_PANEL.frac) + FOCUS_PANEL.gap;
  const free = Math.max(width - panel, width * 0.4) / width;
  const height = 2 * halfH * FOCUS_FILL;
  return {
    anchor: new THREE.Vector3((free - 1) * halfW, -height / 2, -depth),
    height,
    width: free * 2 * halfW * 0.6,
    halfWidth: halfW,
  };
}

function placeVeil(
  veil: THREE.Mesh,
  camera: THREE.PerspectiveCamera,
  spot: Spot,
): void {
  const depth = -spot.anchor.z * 1.6;
  const halfH = depth * Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
  veil.position.set(0, 0, -depth);
  veil.scale.set(2 * halfH * camera.aspect, 2 * halfH, 1);
}

function focusScale(spot: Spot, size: THREE.Vector3): number {
  return Math.min(spot.height / size.y, spot.width / Math.max(size.x, size.z));
}

function createFlyer(trend: ShelfTrend): Flyer {
  const product = createProduct(trend);
  const size = new THREE.Box3()
    .setFromObject(product)
    .getSize(new THREE.Vector3());
  const group = new THREE.Group();
  group.add(product);
  return {
    id: trend.id,
    group,
    size: size.max(new THREE.Vector3(1e-3, 1e-3, 1e-3)),
    goal: 'focus',
    side: 0,
  };
}

/** Position du produit de tête d'un facing, en repère caméra. */
function slotInCamera(
  camera: THREE.Camera,
  facing: PlacedProduct,
): THREE.Vector3 {
  return camera.worldToLocal(
    facing.front.getWorldPosition(new THREE.Vector3()),
  );
}

interface FlyTarget {
  position: THREE.Vector3;
  scale: number;
}

function targetOf(
  flyer: Flyer,
  spot: Spot,
  camera: THREE.Camera,
  facing: PlacedProduct | undefined,
): FlyTarget {
  const scale = focusScale(spot, flyer.size);
  if (flyer.goal === 'slot' && facing) {
    return { position: slotInCamera(camera, facing), scale: PRODUCT_SCALE };
  }
  const position = spot.anchor.clone();
  if (flyer.goal !== 'focus') position.x += flyer.side * spot.halfWidth * 2.4;
  return { position, scale };
}

/** Rapproche chaque produit de sa cible ; renvoie ceux qui restent. */
function fly(
  flyers: Flyer[],
  dt: number,
  time: number,
  target: (flyer: Flyer) => FlyTarget,
): Flyer[] {
  return flyers.filter((flyer) => {
    const { position, scale } = target(flyer);
    const { group } = flyer;
    group.position.lerp(position, 1 - Math.exp(-7 * dt));
    group.scale.setScalar(THREE.MathUtils.damp(group.scale.x, scale, 7, dt));
    const sway = flyer.goal === 'focus' ? Math.sin(time * 0.6) * 0.4 : 0;
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, sway, 5, dt);
    const done =
      flyer.goal !== 'focus' && group.position.distanceTo(position) < ARRIVED;
    if (done) group.removeFromParent();
    return !done;
  });
}

function bindPointer(
  canvas: HTMLCanvasElement,
  camera: THREE.Camera,
  targets: () => THREE.Object3D[],
  events: ShowroomEvents,
): () => void {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const hitId = (event: PointerEvent): number | null => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    let node: THREE.Object3D | null =
      raycaster.intersectObjects(targets(), true)[0]?.object ?? null;
    while (node && typeof node.userData.trendId !== 'number')
      node = node.parent;
    return node ? (node.userData.trendId as number) : null;
  };
  const onMove = (event: PointerEvent) => {
    const id = hitId(event);
    canvas.style.cursor = id === null ? 'default' : 'pointer';
    events.onHover(id);
  };
  const onDown = (event: PointerEvent) => {
    const id = hitId(event);
    if (id !== null) events.onPick(id);
  };
  const onLeave = () => events.onHover(null);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerleave', onLeave);
  return () => {
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointerleave', onLeave);
  };
}

/** Monte le showroom dans `container`. `dispose` retire le canvas et le GPU. */
export function createShowroomExperience(
  container: HTMLElement,
  events: ShowroomEvents,
): ShowroomExperience {
  const canvas = document.createElement('canvas');
  canvas.className = 'block h-full w-full';
  container.append(canvas);
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 50);
  scene.add(camera);
  addLights(scene);
  const ground = createGround();
  const cabinet = createCabinet();
  const stock = new THREE.Group();
  const veil = createVeil();
  scene.add(ground, cabinet.group, stock);
  camera.add(veil);

  let spot: Spot = focusSpot(camera, 1, 1);
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    spot = focusSpot(camera, w, frameShelf(camera, w / h));
    placeVeil(veil, camera, spot);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  let placed: PlacedProduct[] = [];
  let flyers: Flyer[] = [];
  let focusedId: number | null = null;
  let hoveredId: number | null = null;
  const facingOf = (id: number) => placed.find((item) => item.id === id);
  const release = () =>
    releasePrints(
      usedMaterials([stock, ...flyers.map((flyer) => flyer.group)]),
    );

  const hover = (id: number | null) => {
    const next = focusedId === null ? id : null;
    if (next === hoveredId) return;
    hoveredId = next;
    events.onHover(next);
  };
  const unbind = bindPointer(
    canvas,
    camera,
    () => (focusedId === null ? placed.map((item) => item.group) : []),
    { onPick: events.onPick, onHover: hover },
  );

  const stop = startLoop((dt, time) => {
    const before = flyers.length;
    flyers = fly(flyers, dt, time, (flyer) =>
      targetOf(flyer, spot, camera, facingOf(flyer.id)),
    );
    if (flyers.length < before) release();
    // Le produit au premier plan a quitté sa tablette
    for (const item of placed)
      item.front.visible = !flyers.some((f) => f.id === item.id);
    poseProducts(placed, hoveredId, dt);
    const veilTarget = focusedId === null ? 0 : VEIL_OPACITY;
    veil.material.opacity = THREE.MathUtils.damp(
      veil.material.opacity,
      veilTarget,
      6,
      dt,
    );
    veil.visible = veil.material.opacity > 0.01;
    renderer.render(scene, camera);
  });

  const launch = (trend: ShelfTrend, direction: 1 | -1, fromShelf: boolean) => {
    const flyer = createFlyer(trend);
    const facing = facingOf(trend.id);
    if (fromShelf && facing) {
      flyer.group.position.copy(slotInCamera(camera, facing));
      flyer.group.scale.setScalar(PRODUCT_SCALE);
    } else {
      flyer.group.position
        .copy(spot.anchor)
        .setX(spot.anchor.x + direction * spot.halfWidth * 2.4);
      flyer.group.scale.setScalar(focusScale(spot, flyer.size));
    }
    camera.add(flyer.group);
    flyers.push(flyer);
  };

  return {
    setShelf(trends) {
      clearProducts(placed);
      placed = placeProducts(stock, trends);
      release();
      hover(null);
    },
    focus(trend, direction) {
      if ((trend?.id ?? null) === focusedId) return;
      const leaving = flyers.find((flyer) => flyer.goal === 'focus');
      if (leaving) {
        const home = trend === null && facingOf(leaving.id);
        leaving.goal = home ? 'slot' : 'out';
        leaving.side = -direction;
      }
      focusedId = trend?.id ?? null;
      hover(null);
      if (trend) launch(trend, direction, !leaving);
    },
    dispose() {
      stop();
      unbind();
      observer.disconnect();
      clearProducts(placed);
      for (const flyer of flyers) flyer.group.removeFromParent();
      releasePrints(new Set());
      cabinet.dispose();
      veil.material.alphaMap?.dispose();
      for (const mesh of [ground, veil]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
