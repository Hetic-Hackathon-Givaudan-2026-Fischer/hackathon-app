// Ordre du carrousel : niveaux d'action Data/IA (`/priorities`, déjà dans
// l'ordre act → watch → caution → decline → neutral), puis, dans un niveau,
// le score le plus haut d'abord (probabilité de durée pour « Agir maintenant »).
import type {
  ActionLevel,
  PriorityItem,
  PriorityLevel,
  TrendRead,
} from '../api/types';
import type { ShelfTrend } from './engine/trends';

export type LevelFilter = ActionLevel | 'all';

/** Libellés vendeurs : « Agir maintenant » devient une opportunité. */
export const LEVEL_LABELS: Readonly<Record<ActionLevel, string>> = {
  act: 'Opportunité immédiate',
  watch: 'À surveiller',
  caution: 'Prudence',
  decline: 'En recul',
  neutral: 'Sans signal',
};

export interface Showcase extends ShelfTrend {
  level: ActionLevel;
}

const byScore = (left: PriorityItem, right: PriorityItem) =>
  (right.score ?? -Infinity) - (left.score ?? -Infinity);

function toShowcase(item: PriorityItem, trend?: TrendRead): Showcase {
  return {
    id: item.flavor_id,
    name: item.flavor_name,
    family: trend?.family ?? '',
    productType: trend?.main_product_type ?? null,
    level: item.level,
  };
}

/**
 * Arômes du type de produit choisi (`null` : tous), du plus prometteur au
 * moins prometteur. L'emballage 3D suit ce même `main_product_type`.
 */
export function buildLineup(
  levels: readonly PriorityLevel[],
  trends: readonly TrendRead[],
  productType: string | null,
): Showcase[] {
  const byId = new Map(trends.map((trend) => [trend.id, trend]));
  return levels
    .flatMap((level) => [...level.flavors].sort(byScore))
    .map((item) => toShowcase(item, byId.get(item.flavor_id)))
    .filter((item) => productType === null || item.productType === productType);
}

/** Index circulaire : avant le premier, on repart du dernier. */
export const wrap = (index: number, count: number) =>
  count === 0 ? 0 : ((index % count) + count) % count;

/** Arômes par niveau, dans l'ordre de l'API (niveaux vides compris). */
export function countByLevel(
  levels: readonly PriorityLevel[],
  pool: readonly Showcase[],
): Map<ActionLevel, number> {
  const counts = new Map(levels.map((level) => [level.level, 0]));
  for (const item of pool)
    counts.set(item.level, (counts.get(item.level) ?? 0) + 1);
  return counts;
}
