// Pièce vaste : la gondole est au centre, les murs s'éloignent.
// Fresques Givaudan, plage de lumière et dallage pierre (ancien magasin).
import * as THREE from 'three';
import { COPPER } from '../../brand';
import { stoneTexture } from '../../engine/scene/market/stone';
import { OUTER_WIDTH, SHELF_DEPTH } from './metrics';
import { leafShade, plaster } from './surfaces';

/** Emprise du dallage, en mètres. */
const FLOOR_W = 24;
const FLOOR_D = 20;
/** Plan des fresques, sur le mur du fond. */
export const ART_Z = -6.45;
/**
 * Haut des cadres. Aligné pour que les photos remplissent le mur
 * au-dessus de la gondole ; le bas reste masqué par les tablettes.
 */
export const ART_TOP = 2.9;
/** Milieu approximatif des cadres, pour les projeter dans le cadrage. */
export const ART_AIM_Y = 2.05;
/**
 * Côté d'une dalle. L'ancien magasin posait des dalles de 0,82 m sous une
 * gondole de 2,95 m (environ 3,6 dalles en largeur). On garde ce rapport
 * pour que la travée ne paraisse pas posée sur des carreaux plus grands qu'elle.
 */
const TILE = (OUTER_WIDTH * 0.82) / 2.95;

/** Épaisseur visuelle du cadre, de chaque côté. */
const FRAME = 0.05;
/** Rapports hauteur / largeur des fichiers (macro et pétales 1920×1280, goût 864×1020). */
const LANDSCAPE = 1280 / 1920;
const PORTRAIT = 1020 / 864;

function shade(mesh: THREE.Mesh, cast = false): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

export interface Room {
  group: THREE.Group;
  /**
   * Répartit les fresques entre `left` et `right` (repère monde, sur le mur).
   * Elles se recouvrent si l'intervalle est plus étroit que la rangée.
   */
  placeArt(left: number, right: number): void;
  dispose(): void;
}

function loadMap(url: string, textures: THREE.Texture[]): THREE.Texture {
  const map = new THREE.TextureLoader().load(url);
  map.colorSpace = THREE.SRGBColorSpace;
  textures.push(map);
  return map;
}

/** Sol large, murs lointains, fresques et lumières — la gondole respire. */
export function createRoom(): Room {
  const group = new THREE.Group();
  const owned: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const floorMaps = stoneTexture(FLOOR_W / TILE, FLOOR_D / TILE);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorMaps.map,
    bumpMap: floorMaps.bumpMap,
    roughnessMap: floorMaps.roughnessMap,
    bumpScale: 0.016,
    roughness: 0.92,
    metalness: 0.02,
    color: 0xf0e9de,
  });
  owned.push(floorMat);

  const wallMap = plaster([10, 5]);
  textures.push(wallMap);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallMap,
    color: 0xf6f2ea,
    roughness: 0.95,
    metalness: 0,
  });
  owned.push(wallMat);

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xfaf8f4,
    roughness: 0.92,
    metalness: 0,
  });
  owned.push(ceilingMat);

  const copperMat = new THREE.MeshStandardMaterial({
    color: COPPER,
    roughness: 0.4,
    metalness: 0.35,
  });
  owned.push(copperMat);

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x2a3034,
    roughness: 0.55,
    metalness: 0.18,
  });
  owned.push(darkMat);

  // Sol centré sur la gondole, très large.
  const floor = shade(
    new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W, 0.22, FLOOR_D), floorMat),
  );
  floor.position.set(0, -0.11, 2);

  // Murs éloignés : fond, gauche, droite.
  const back = shade(new THREE.Mesh(new THREE.PlaneGeometry(28, 7), wallMat));
  back.position.set(0, 3.1, -6.5);

  const left = shade(new THREE.Mesh(new THREE.PlaneGeometry(20, 7), wallMat));
  left.rotation.y = Math.PI / 2;
  left.position.set(-10, 3.1, 2);

  const right = shade(new THREE.Mesh(new THREE.PlaneGeometry(20, 7), wallMat));
  right.rotation.y = -Math.PI / 2;
  right.position.set(10, 3.1, 2);

  const ceiling = shade(
    new THREE.Mesh(new THREE.PlaneGeometry(28, 22), ceilingMat),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 5.6, 2);

  // Bandes LED au plafond, jeux de lumière.
  for (const x of [-4.5, -1.5, 1.5, 4.5]) {
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xfff6ea,
      emissive: 0xffe4b8,
      emissiveIntensity: 1.6,
    });
    owned.push(stripMat);
    const strip = shade(
      new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 11), stripMat),
    );
    strip.position.set(x, 5.28, 1.8);
    group.add(strip);
  }

  // Spots au plafond (géométrie) au-dessus de la gondole.
  for (const x of [-1.1, 0, 1.1]) {
    const can = shade(
      new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 20), darkMat),
      true,
    );
    can.position.set(x, 5.15, SHELF_DEPTH * 0.5);
    group.add(can);
  }

  // Fresques : plus hautes et plus larges, rapport d'image respecté.
  const macro = loadMap('/atelier/macro.webp', textures);
  const petals = loadMap('/atelier/petales.webp', textures);
  const gout = loadMap('/atelier/gout.jpg', textures);

  const boards: { board: THREE.Group; width: number }[] = [];
  const hang = (
    map: THREE.Texture,
    width: number,
    ratio: number,
    order: number,
  ) => {
    const height = width * ratio;
    const mat = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.88,
      metalness: 0,
    });
    owned.push(mat);
    const board = new THREE.Group();
    const frame = shade(
      new THREE.Mesh(
        new THREE.BoxGeometry(width + FRAME * 2, height + FRAME * 2, 0.04),
        darkMat,
      ),
      true,
    );
    frame.position.z = -0.02;
    const picture = shade(
      new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat),
    );
    picture.position.z = 0.012 + order * 0.008;
    board.add(frame, picture);
    board.position.set(0, ART_TOP - height / 2, ART_Z + order * 0.02);
    group.add(board);
    boards.push({ board, width: width + FRAME * 2 });
  };

  // Même ligne de ciel : le haut dépasse au-dessus de la gondole.
  hang(macro, 2.5, LANDSCAPE, 0);
  hang(gout, 1.65, PORTRAIT, 1);
  hang(petals, 2.1, LANDSCAPE, 2);

  // Liseré cuivre bas de mur, discret.
  for (const [w, x, z, yaw] of [
    [24, 0, -6.45, 0],
    [16, -9.95, 2, Math.PI / 2],
    [16, 9.95, 2, -Math.PI / 2],
  ] as const) {
    const rail = shade(
      new THREE.Mesh(new THREE.BoxGeometry(w, 0.018, 0.03), copperMat),
      true,
    );
    rail.position.set(x, 0.38, z);
    rail.rotation.y = yaw;
    group.add(rail);
  }

  const skirting = shade(
    new THREE.Mesh(new THREE.BoxGeometry(28, 0.1, 0.06), darkMat),
  );
  skirting.position.set(0, 0.05, -6.46);

  const foliage = leafShade();
  textures.push(foliage);
  const foliageMat = new THREE.MeshBasicMaterial({
    map: foliage,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    color: 0x2a241c,
  });
  owned.push(foliageMat);
  for (const [x, z] of [
    [-3.5, 4.2],
    [3.8, 3.6],
    [-5.5, 1.2],
  ] as const) {
    const blot = shade(
      new THREE.Mesh(new THREE.PlaneGeometry(4.5, 3.6), foliageMat),
    );
    blot.rotation.x = -Math.PI / 2;
    blot.position.set(x, 0.012, z);
    group.add(blot);
  }

  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 7),
    new THREE.ShadowMaterial({ opacity: 0.24 }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(0, 0.004, SHELF_DEPTH * 0.4 + 0.6);
  contact.receiveShadow = true;
  owned.push(contact.material as THREE.Material);

  // Banc bas / plinth latéral, loin de la gondole.
  const benchMat = new THREE.MeshStandardMaterial({
    color: 0xe7e0d4,
    roughness: 0.7,
    metalness: 0.04,
  });
  owned.push(benchMat);
  const bench = shade(
    new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.55), benchMat),
    true,
  );
  bench.position.set(5.2, 0.21, 3.8);

  group.add(floor, back, left, right, ceiling, skirting, contact, bench);

  return {
    group,
    placeArt(left: number, right: number) {
      const content = boards.reduce((sum, item) => sum + item.width, 0);
      const gaps = Math.max(boards.length - 1, 1);
      const gap = (right - left - content) / gaps;
      let cursor = left;
      for (const item of boards) {
        item.board.position.x = cursor + item.width / 2;
        cursor += item.width + gap;
      }
    },
    dispose() {
      group.traverse((node) => {
        if (node instanceof THREE.Mesh) node.geometry.dispose();
      });
      for (const material of owned) material.dispose();
      for (const texture of textures) texture.dispose();
      floorMaps.map.dispose();
      floorMaps.bumpMap.dispose();
      floorMaps.roughnessMap.dispose();
    },
  };
}
