// Fusion de produits identiques : un seul appel de rendu par matériau.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cached } from './cache';

/** Géométries d'un même matériau, à fusionner en un seul maillage. */
interface MaterialBucket {
  material: THREE.Material;
  geometries: THREE.BufferGeometry[];
}

function bucketFor(
  buckets: Map<string, MaterialBucket>,
  material: THREE.Material,
): MaterialBucket {
  return cached(buckets, material.uuid, () => ({ material, geometries: [] }));
}

/** Range les géométries de `root`, passées dans le repère de son parent, par matériau. */
function bakeInto(
  buckets: Map<string, MaterialBucket>,
  root: THREE.Object3D,
): void {
  root.updateMatrixWorld(true);
  const toParent = root.matrixWorld.clone().invert().premultiply(root.matrix);
  const matrix = new THREE.Matrix4();
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    if (!(child.material instanceof THREE.Material)) return;
    const geometry = child.geometry.clone();
    geometry.applyMatrix4(matrix.multiplyMatrices(toParent, child.matrixWorld));
    bucketFor(buckets, child.material).geometries.push(geometry);
  });
}

/** Fusionne puis libère les copies (mergeGeometries rend null en cas d'échec). */
function mergeBucket(bucket: MaterialBucket): THREE.BufferGeometry | null {
  const merged = mergeGeometries(bucket.geometries, false);
  for (const geometry of bucket.geometries) geometry.dispose();
  return merged;
}

/**
 * Un maillage par matériau, dans le repère du parent des `roots`.
 * La géométrie fusionnée appartient au maillage : à libérer avec lui.
 */
export function mergeByMaterial(
  roots: readonly THREE.Object3D[],
): THREE.Mesh[] {
  const buckets = new Map<string, MaterialBucket>();
  for (const root of roots) bakeInto(buckets, root);
  const meshes: THREE.Mesh[] = [];
  for (const bucket of buckets.values()) {
    const merged = mergeBucket(bucket);
    if (merged) meshes.push(new THREE.Mesh(merged, bucket.material));
  }
  return meshes;
}
