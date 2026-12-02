// Gondole de supermarché : montants, fond laqué, tablettes, réglettes,
// LED. Le fond est en z = 0, l'allée vers +z.
import * as THREE from 'three';
import { anthracite, castsShadow, lacquer, led } from './finish';
import { MENU } from '../../brand';
import {
  BACK,
  BAY,
  CANOPY,
  COLS,
  FRONT_LINE,
  HEADER,
  LEVELS,
  OUTER_WIDTH,
  PANEL,
  PLINTH,
  RAIL,
  SHELF,
  SHELF_DEPTH,
  UPRIGHT,
  UPRIGHT_DEPTH,
  shelfTop,
  slotX,
} from './metrics';
import { headerSign, shelfTag } from './surfaces';

function shade(mesh: THREE.Mesh): THREE.Mesh {
  mesh.castShadow = castsShadow(mesh.material as THREE.Material);
  mesh.receiveShadow = true;
  return mesh;
}

function box(
  width: number,
  height: number,
  depth: number,
  material: THREE.Material,
  [x, y, z]: readonly [number, number, number],
): THREE.Mesh {
  const mesh = shade(
    new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material),
  );
  mesh.position.set(x, y, z);
  return mesh;
}

/** Libère géométries et textures locales. Les matières partagées restent. */
export function disposeOwned(object: THREE.Object3D): void {
  const shared = new Set<THREE.Material>([lacquer(), anthracite(), led()]);
  const materials = new Set<THREE.Material>();
  object.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node.userData.ownedGeometry) node.geometry.dispose();
    else node.geometry.dispose();
    const list = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of list) {
      if (shared.has(material)) continue;
      materials.add(material);
    }
  });
  for (const material of materials) {
    const map = (material as THREE.MeshStandardMaterial).map;
    const bump = (material as THREE.MeshStandardMaterial).bumpMap;
    map?.dispose();
    bump?.dispose();
    material.dispose();
  }
}

export interface Cabinet {
  group: THREE.Group;
  dispose(): void;
}

function addBack(group: THREE.Group): void {
  const height = CANOPY - PLINTH;
  group.add(
    box(BAY, height, BACK, lacquer(), [0, PLINTH + height / 2, BACK / 2]),
  );
}

function addUprights(group: THREE.Group): void {
  const height = CANOPY - PLINTH;
  const y = PLINTH + height / 2;
  for (const side of [-1, 1]) {
    const x = side * (BAY / 2 + UPRIGHT / 2);
    group.add(
      box(UPRIGHT, height, SHELF_DEPTH, lacquer(), [x, y, SHELF_DEPTH / 2]),
      box(PANEL, height, SHELF_DEPTH + 0.01, lacquer(), [
        side * (BAY / 2 + UPRIGHT + PANEL / 2),
        y,
        SHELF_DEPTH / 2,
      ]),
      box(UPRIGHT * 0.7, height, UPRIGHT_DEPTH, anthracite(), [
        x,
        y,
        FRONT_LINE - UPRIGHT_DEPTH / 2,
      ]),
    );
  }
}

function addShelf(group: THREE.Group, level: number): void {
  const y = shelfTop(level);
  const boardY = y - SHELF / 2;
  const depth = SHELF_DEPTH - 0.01;
  group.add(
    box(BAY, SHELF, depth, lacquer(), [0, boardY, depth / 2 + 0.004]),
    box(BAY, RAIL, 0.014, anthracite(), [0, y - RAIL / 2, FRONT_LINE + 0.005]),
    box(BAY - 0.03, 0.005, 0.014, led(), [
      0,
      y - SHELF - 0.008,
      SHELF_DEPTH * 0.62,
    ]),
  );

  for (let col = 0; col < COLS; col += 1) {
    const x = slotX(col);
    const tagMap = shelfTag(
      MENU[(level * COLS + col) % MENU.length] ?? MENU[0],
    );
    const tag = shade(
      new THREE.Mesh(
        new THREE.PlaneGeometry(0.06, 0.022),
        new THREE.MeshStandardMaterial({
          map: tagMap,
          roughness: 0.85,
          metalness: 0,
        }),
      ),
    );
    tag.position.set(x, y - RAIL / 2, FRONT_LINE + 0.011);
    group.add(tag);
  }
}

function addHeader(group: THREE.Group): void {
  group.add(
    box(OUTER_WIDTH, HEADER, SHELF_DEPTH + 0.02, lacquer(), [
      0,
      CANOPY + HEADER / 2,
      SHELF_DEPTH / 2,
    ]),
    box(BAY, 0.006, SHELF_DEPTH - 0.06, anthracite(), [
      0,
      CANOPY + 0.01,
      SHELF_DEPTH / 2,
    ]),
  );
  const width = OUTER_WIDTH * 0.94;
  const height = HEADER * 0.86;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      map: headerSign(width / height),
      transparent: true,
    }),
  );
  sign.position.set(0, CANOPY + HEADER / 2, SHELF_DEPTH + 0.012);
  group.add(sign);
}

/** Meuble fixe, quatre tablettes, indépendant du nombre de produits. */
export function createCabinet(): Cabinet {
  const group = new THREE.Group();
  group.add(
    box(OUTER_WIDTH + 0.02, PLINTH, SHELF_DEPTH + 0.03, anthracite(), [
      0,
      PLINTH / 2,
      SHELF_DEPTH / 2,
    ]),
  );
  addUprights(group);
  addBack(group);
  for (let level = 0; level < LEVELS; level += 1) addShelf(group, level);
  addHeader(group);

  return {
    group,
    dispose() {
      disposeOwned(group);
    },
  };
}
