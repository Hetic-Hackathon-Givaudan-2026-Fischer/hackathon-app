// Gondole de face : tablettes profondes, décor Taste & Wellbeing.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { startLoop } from '../../engine/loop';
import {
  createCabinet,
  createSelectionMark,
  disposeOwned,
  type Cabinet,
} from './furniture';
import {
  FOV,
  HEIGHT,
  OUTER_WIDTH,
  PANEL_FRAC,
  PANEL_MAX,
  SHELF_DEPTH,
  VIEW,
  VIEW_FILL,
  VIEW_FILL_Y,
} from './metrics';
import {
  clearProducts,
  placeProducts,
  poseProducts,
  prunePrints,
  type PlacedProduct,
} from './products';
import { ART_AIM_Y, ART_Z, createRoom, type Room } from './room';
import type { ShelfTrend } from './trends';

const MAX_PIXEL_RATIO = 2;

export interface ShelfEvents {
  onSelect(id: number): void;
  onHover(id: number | null): void;
}

export interface ShelfExperience {
  setTrends(trends: readonly ShelfTrend[]): void;
  setSelected(id: number | null): void;
  dispose(): void;
}

interface View {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  container: HTMLElement;
}

const SHOWROOM = 0xf3efe6;
const cameraRight = new THREE.Vector3();

function createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.setClearColor(SHOWROOM, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

function createView(container: HTMLElement): View {
  const canvas = document.createElement('canvas');
  canvas.className = 'block h-full w-full';
  container.append(canvas);
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SHOWROOM);
  scene.fog = new THREE.Fog(SHOWROOM, 12, 32);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.48;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.12, 50);
  return { renderer, scene, camera, canvas, container };
}

function addLights(scene: THREE.Scene): void {
  const focus = new THREE.Vector3(0, HEIGHT * 0.42, SHELF_DEPTH * 0.45);
  scene.add(new THREE.HemisphereLight(0xfff7ec, 0xbdb6ab, 0.48));
  const key = new THREE.DirectionalLight(0xfff1e2, 1.7);
  key.position.set(-3.2, 5.2, 5.5);
  key.target.position.copy(focus);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 28;
  key.shadow.camera.left = -6;
  key.shadow.camera.right = 6;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -5;
  key.shadow.bias = -0.00035;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xdde8f2, 0.45);
  fill.position.set(5.5, 3.2, 2.5);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffe6c8, 0.55);
  rim.position.set(2.5, 4.5, -4);
  scene.add(rim);
  const pool = new THREE.SpotLight(0xfff6ea, 18, 14, 0.55, 0.45, 1.2);
  pool.position.set(0, 4.6, 3.2);
  pool.target.position.copy(focus);
  scene.add(pool, pool.target);
}

/**
 * Cadre la pièce (la caméra reste braquée sur son centre, le fond derrière
 * les cartes ne bouge pas) et renvoie le décalage du meuble, le long de la
 * droite caméra, pour le poser au milieu de la bande libre à gauche des cartes.
 * Négatif : vers la gauche de l'écran.
 */
function metricsPanel(cssWidth: number): number {
  return cssWidth >= 1024 ? Math.min(PANEL_MAX, cssWidth * PANEL_FRAC) : 0;
}

function frameShelf(
  camera: THREE.PerspectiveCamera,
  cssWidth: number,
  cssHeight: number,
): { shift: number; dist: number } {
  const panel = metricsPanel(cssWidth);
  const usable = Math.max(cssWidth - panel, cssWidth * 0.55);
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const fullAspect = Math.max(cssWidth / cssHeight, 0.4);
  const usableAspect = Math.max(usable / cssHeight, 0.4);
  const hFovFull = 2 * Math.atan(Math.tan(vFov / 2) * fullAspect);
  const hFovUsable = 2 * Math.atan(Math.tan(vFov / 2) * usableAspect);
  const dir = new THREE.Vector3(VIEW.x, VIEW.y, VIEW.z).normalize();
  const azimuth = Math.atan2(dir.x, dir.z);
  const spanX =
    OUTER_WIDTH * Math.abs(Math.cos(azimuth)) +
    SHELF_DEPTH * Math.abs(Math.sin(azimuth));
  const target = new THREE.Vector3(0, HEIGHT * 0.45, SHELF_DEPTH * 0.4);
  // Le plus loin des deux : toute la hauteur tient, sans déborder la zone libre.
  const distH = HEIGHT / (2 * Math.tan(vFov / 2) * VIEW_FILL_Y);
  const distW = spanX / (2 * Math.tan(hFovUsable / 2) * VIEW_FILL);
  const dist = Math.max(distH, distW);
  camera.position.copy(target).addScaledVector(dir, dist);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  const freeCenterNdc = panel > 0 ? (cssWidth - panel) / cssWidth - 1 : 0;
  const shift = freeCenterNdc * dist * Math.tan(hFovFull / 2);
  return { shift, dist };
}

/**
 * Cale les fresques sur la largeur de la gondole.
 * Le bord droit s'arrête avant les cartes : rien derrière les métriques.
 * La rangée couvre le mur visible au-dessus des tablettes.
 */
function placeArtwork(
  room: Room,
  camera: THREE.PerspectiveCamera,
  cssWidth: number,
  cssHeight: number,
  dist: number,
): void {
  const panel = metricsPanel(cssWidth);
  const forward = new THREE.Vector3();
  camera.getWorldDirection(forward);
  const depth =
    (ART_Z - camera.position.z) * forward.z +
    (ART_AIM_Y - camera.position.y) * forward.y;
  const aspect = Math.max(cssWidth / Math.max(cssHeight, 1), 0.4);
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * aspect;
  if (depth <= 0.5 || dist <= 0.5 || tanHalf <= 0) return;
  const wallHalf = depth * tanHalf;
  const centerNdc = panel > 0 ? (cssWidth - panel) / cssWidth - 1 : 0;
  let halfNdc = OUTER_WIDTH / 2 / (dist * tanHalf);
  if (panel > 0) {
    const limit = ((cssWidth - panel) / cssWidth) * 2 - 1 - 0.05;
    if (centerNdc + halfNdc > limit)
      halfNdc = Math.max(0.04, limit - centerNdc);
  }
  room.placeArt(
    (centerNdc - halfNdc) * wallHalf,
    (centerNdc + halfNdc) * wallHalf,
  );
}

function placeBay(
  bay: THREE.Group,
  camera: THREE.PerspectiveCamera,
  shift: number,
): void {
  cameraRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
  bay.position.copy(cameraRight).multiplyScalar(shift);
}

function fit(view: View, bay: THREE.Group, room: Room): void {
  const cssWidth = view.container.clientWidth;
  const cssHeight = view.container.clientHeight;
  if (cssWidth === 0 || cssHeight === 0) return;
  view.camera.aspect = cssWidth / cssHeight;
  view.renderer.setSize(cssWidth, cssHeight, false);
  const framed = frameShelf(view.camera, cssWidth, cssHeight);
  placeBay(bay, view.camera, framed.shift);
  placeArtwork(room, view.camera, cssWidth, cssHeight, framed.dist);
}

function sameTrends(
  left: readonly ShelfTrend[],
  right: readonly ShelfTrend[],
): boolean {
  if (left.length !== right.length) return false;
  return left.every(
    (item, index) =>
      item.id === right[index]?.id &&
      item.name === right[index]?.name &&
      item.family === right[index]?.family &&
      item.productType === right[index]?.productType,
  );
}

function trendIdOf(object: THREE.Object3D): number | null {
  let current: THREE.Object3D | null = object;
  while (current) {
    const id = current.userData.trendId;
    if (typeof id === 'number') return id;
    current = current.parent;
  }
  return null;
}

function bindPointer(
  view: View,
  picks: () => THREE.Object3D[],
  onSelect: (id: number) => void,
  onHover: (id: number | null) => void,
): () => void {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  const aim = (event: PointerEvent) => {
    const rect = view.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, view.camera);
    return true;
  };

  const hitId = () => {
    const hit = raycaster.intersectObjects(picks(), true)[0];
    return hit ? trendIdOf(hit.object) : null;
  };

  const onMove = (event: PointerEvent) => {
    if (!aim(event)) return;
    const id = hitId();
    view.canvas.style.cursor = id ? 'pointer' : 'default';
    onHover(id);
  };

  const onDown = (event: PointerEvent) => {
    if (!aim(event)) return;
    const id = hitId();
    if (id) onSelect(id);
  };

  const onLeave = () => {
    view.canvas.style.cursor = 'default';
    onHover(null);
  };

  view.canvas.addEventListener('pointermove', onMove);
  view.canvas.addEventListener('pointerdown', onDown);
  view.canvas.addEventListener('pointerleave', onLeave);
  return () => {
    view.canvas.removeEventListener('pointermove', onMove);
    view.canvas.removeEventListener('pointerdown', onDown);
    view.canvas.removeEventListener('pointerleave', onLeave);
  };
}

/** Monte la scène dans `container`. `dispose` retire le canvas et le GPU. */
export function createShelfExperience(
  container: HTMLElement,
  events: ShelfEvents,
): ShelfExperience {
  const view = createView(container);
  addLights(view.scene);
  const room: Room = createRoom();
  view.scene.add(room.group);
  // La pièce reste centrée ; la gondole glisse dans la bande libre à gauche.
  const bay = new THREE.Group();
  view.scene.add(bay);
  const cabinet: Cabinet = createCabinet();
  bay.add(cabinet.group);
  const stock = new THREE.Group();
  bay.add(stock);
  const mark = createSelectionMark();
  mark.visible = false;
  bay.add(mark);

  let placed: PlacedProduct[] = [];
  let trends: readonly ShelfTrend[] = [];
  let selectedId: number | null = null;
  let hoveredId: number | null = null;

  const resize = () => fit(view, bay, room);
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const hover = (id: number | null) => {
    if (id === hoveredId) return;
    hoveredId = id;
    events.onHover(id);
  };

  const unbind = bindPointer(
    view,
    () => placed.map((item) => item.group),
    events.onSelect,
    hover,
  );
  const stop = startLoop((dt) => {
    poseProducts(placed, selectedId, hoveredId, mark, dt);
    view.renderer.render(view.scene, view.camera);
  });

  const restock = (next: readonly ShelfTrend[]) => {
    clearProducts(placed);
    placed = placeProducts(stock, next);
    prunePrints(placed);
    if (hoveredId !== null && !placed.some((item) => item.id === hoveredId))
      hover(null);
    poseProducts(placed, selectedId, hoveredId, mark, 0);
    trends = next;
  };

  return {
    setTrends(next) {
      if (sameTrends(trends, next)) return;
      restock(next);
    },
    setSelected(id) {
      selectedId = id;
    },
    dispose() {
      stop();
      unbind();
      observer.disconnect();
      clearProducts(placed);
      prunePrints([]);
      cabinet.dispose();
      room.dispose();
      disposeOwned(mark);
      view.scene.environment?.dispose();
      view.renderer.dispose();
      view.renderer.forceContextLoss();
      view.canvas.remove();
    },
  };
}
