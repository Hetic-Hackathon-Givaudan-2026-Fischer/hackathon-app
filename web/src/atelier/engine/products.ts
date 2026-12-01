// Pose les arômes sur la gondole : un facing par saveur, plusieurs rangées
// en profondeur (même SKU), comme un rayon de supermarché.
import * as THREE from 'three';
import { castsShadow } from './finish';
import { createProduct, packOf } from './models';
import {
  CAPACITY,
  PRODUCT_SCALE,
  productZ,
  rowsFor,
  shelfTop,
  slotOf,
  slotX,
} from './metrics';
import { releasePrints } from './prints';
import type { ShelfTrend } from './trends';

const LIFT = 0.05;
const FORWARD = 0.045;

export interface PlacedProduct {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Groupe du facing (toutes les rangées). */
  group: THREE.Group;
  /** Produit de tête : seul à s'avancer au survol. */
  front: THREE.Object3D;
  frontBaseZ: number;
  /** 0 au repos, 1 quand le produit est choisi. Le survol s'arrête à mi-chemin. */
  shown: number;
}

function shade(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const material = node.material;
    const list = Array.isArray(material) ? material : [material];
    node.castShadow = list.some(castsShadow);
    node.receiveShadow = true;
  });
}

function usedMaterials(root: THREE.Object3D): Set<THREE.Material> {
  const used = new Set<THREE.Material>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const list = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of list) used.add(material);
  });
  return used;
}

/** Un facing par arôme, garni en profondeur jusqu'au fond de gondole. */
export function placeProducts(
  parent: THREE.Object3D,
  trends: readonly ShelfTrend[],
): PlacedProduct[] {
  const placed: PlacedProduct[] = [];
  for (const [index, trend] of trends.slice(0, CAPACITY).entries()) {
    const { col, level } = slotOf(index);
    const pack = packOf(trend);
    const rows = rowsFor(pack.depth);
    const x = slotX(col);
    const y = shelfTop(level);
    const frontZ = productZ(pack.depth, 0, rows);

    const facing = new THREE.Group();
    facing.userData.trendId = trend.id;

    let front: THREE.Object3D = facing;
    let frontBaseZ = 0;
    for (let row = rows - 1; row >= 0; row -= 1) {
      const item = createProduct(trend);
      const z = productZ(pack.depth, row, rows) - frontZ;
      const peek = -row * Math.min(pack.width * 0.08, 0.01);
      const nudge = ((index * 17 + row * 13) % 5) * 0.001 - 0.002;
      item.position.set(peek + nudge, 0, z);
      item.rotation.y = -row * 0.012 + nudge * 0.3;
      item.scale.setScalar(PRODUCT_SCALE * (1 - row * 0.006));
      shade(item);
      facing.add(item);
      if (row === 0) {
        front = item;
        frontBaseZ = z;
      }
    }

    facing.position.set(x, y, frontZ);
    parent.add(facing);
    placed.push({
      id: trend.id,
      x,
      y,
      z: frontZ,
      group: facing,
      front,
      frontBaseZ,
      shown: 0,
    });
  }
  return placed;
}

/** Avance le produit de tête survolé ou choisi. La pastille reste sur la tablette. */
export function poseProducts(
  placed: readonly PlacedProduct[],
  selectedId: string | null,
  hoveredId: string | null,
  mark: THREE.Mesh,
  dt: number,
): void {
  let chosen: PlacedProduct | undefined;
  for (const item of placed) {
    const selected = item.id === selectedId;
    if (selected) chosen = item;
    const target = selected ? 1 : item.id === hoveredId ? 0.5 : 0;
    item.shown = THREE.MathUtils.damp(item.shown, target, 9, dt);
    item.front.position.y = item.shown * LIFT;
    item.front.position.z = item.frontBaseZ + item.shown * FORWARD;
  }
  mark.visible = chosen !== undefined;
  if (chosen) mark.position.set(chosen.x, chosen.y + 0.004, chosen.z);
}

/** Retire les facings du parent. */
export function clearProducts(placed: readonly PlacedProduct[]): void {
  for (const item of placed) item.group.removeFromParent();
}

/** Libère les impressions qui ne sont plus en rayon. */
export function prunePrints(placed: readonly PlacedProduct[]): void {
  const used = new Set<THREE.Material>();
  for (const item of placed) {
    for (const material of usedMaterials(item.group)) used.add(material);
  }
  releasePrints(used);
}
