// Matières partagées des emballages. Jamais libérées une à
// une : les maillages les réutilisent, le contexte WebGL part avec la scène.
import * as THREE from 'three';
import { cached } from '../../engine/scene/shared/cache';

const finishes = new Map<string, THREE.Material>();

function remember<T extends THREE.Material>(key: string, create: () => T): T {
  return cached(finishes, key, create) as T;
}

/** Faux pour le verre et les impressions collées sur un corps. */
export function castsShadow(material: THREE.Material): boolean {
  return material.userData.shadowless !== true;
}

/** Marque une matière qui ne projette pas d'ombre. */
export function shadowless<T extends THREE.Material>(material: T): T {
  material.userData.shadowless = true;
  return material;
}

/** Verre des bouteilles et bocaux : transmission et reflets. */
export function glass(): THREE.MeshPhysicalMaterial {
  return remember('glass', () =>
    shadowless(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.06,
        metalness: 0,
        transmission: 0.86,
        thickness: 0.018,
        ior: 1.48,
        transparent: true,
        opacity: 1,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.4,
        depthWrite: false,
      }),
    ),
  );
}

/** Jus, sirop ou confiture vus à travers le verre. */
export function content(tone: string): THREE.MeshPhysicalMaterial {
  return remember(
    `content:${tone}`,
    () =>
      new THREE.MeshPhysicalMaterial({
        color: tone,
        roughness: 0.16,
        clearcoat: 0.6,
        clearcoatRoughness: 0.08,
      }),
  );
}

/** Aluminium des canettes. */
export function aluminium(): THREE.MeshStandardMaterial {
  return remember(
    'aluminium',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xcfd3d7,
        roughness: 0.22,
        metalness: 1,
        envMapIntensity: 1.25,
      }),
  );
}

/** Couvercle des boîtes métal, laiton brossé. */
export function brass(): THREE.MeshStandardMaterial {
  return remember(
    'brass',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xc9a25b,
        roughness: 0.3,
        metalness: 1,
      }),
  );
}

/** Laque brillante d'une capsule, d'un couvercle ou d'une boîte métal. */
export function enamel(tone: string): THREE.MeshPhysicalMaterial {
  return remember(
    `enamel:${tone}`,
    () =>
      new THREE.MeshPhysicalMaterial({
        color: tone,
        roughness: 0.3,
        metalness: 0.35,
        clearcoat: 0.8,
        clearcoatRoughness: 0.1,
      }),
  );
}

/** Carton imprimé des flancs et du dessus. */
export function carton(tone: string): THREE.MeshStandardMaterial {
  return remember(
    `carton:${tone}`,
    () =>
      new THREE.MeshStandardMaterial({
        color: tone,
        roughness: 0.68,
        metalness: 0.04,
        envMapIntensity: 0.45,
      }),
  );
}

/** Plastique blanc des bouchons. */
export function plastic(): THREE.MeshStandardMaterial {
  return remember(
    'plastic',
    () => new THREE.MeshStandardMaterial({ color: 0xf5f3ee, roughness: 0.34 }),
  );
}
