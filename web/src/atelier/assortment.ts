// Choix de ce qui tient sur la gondole : un classement, puis les types de
// produits cochés. Le calcul reste ici, sur les arômes déjà chargés : l'API
// ne trie que sur un indicateur et ne filtre qu'un type à la fois.
import { GROWTH_INDICATOR, type TrendRead } from '../api/types';
import { formatIndicator } from '../lib/format';

export type RankingId =
  'trending' | 'stable' | 'balanced' | 'emerging' | 'buzz' | 'established';

export interface RankingChoice {
  id: RankingId;
  label: string;
  hint: string;
}

export const RANKINGS: readonly RankingChoice[] = [
  {
    id: 'trending',
    label: 'Les plus tendance',
    hint: 'Plus forte croissance Wikipédia sur 12 mois',
  },
  {
    id: 'stable',
    label: 'Les plus stables',
    hint: 'Plus faible volatilité sur 26 semaines',
  },
  {
    id: 'balanced',
    label: 'Tendance et stables',
    hint: 'Forts sur la croissance et sur la stabilité, en même temps',
  },
  {
    id: 'emerging',
    label: 'Les émergents',
    hint: 'Plus forte accélération récente (13 semaines ou 3 mois)',
  },
  {
    id: 'buzz',
    label: 'Les plus en vue',
    hint: 'Buzz, sinon mentions presse et réseaux, sinon vues Wikipédia',
  },
  {
    id: 'established',
    label: 'Les plus installés',
    hint: 'Déjà présents dans le plus de produits',
  },
];

const WIKI_VOLATILITY = 'wiki_volatilite_26s';
const SEARCH_VOLATILITY = 'recherche_volatilite_26s';
const EMERGING_KEYS = [
  'recherche_croissance_13s_pct',
  'wiki_croissance_3m_relative',
  'wiki_croissance_3m_pct',
] as const;
const PRODUCTS = 'produits_total';

export interface ShelfPick {
  trend: TrendRead;
  /** Mesure du classement, déjà mise en forme. */
  detail: string;
}

/** `null` : tous les types (y compris les arômes sans type, en repli CSV). */
export interface Assortment {
  ranking: RankingId;
  productTypes: ReadonlySet<string> | null;
  search: string;
  limit: number;
}

function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
}

function indicator(trend: TrendRead, key: string): number | null {
  const value = trend.indicators[key];
  return value == null ? null : value;
}

function firstPresent(
  trends: readonly TrendRead[],
  keys: readonly string[],
): string {
  return (
    keys.find((key) => trends.some((trend) => indicator(trend, key) != null)) ??
    keys[0] ??
    GROWTH_INDICATOR
  );
}

function volatilityKey(trends: readonly TrendRead[]): string {
  return firstPresent(trends, [SEARCH_VOLATILITY, WIKI_VOLATILITY]);
}

function emergingKey(trends: readonly TrendRead[]): string {
  return firstPresent(trends, [...EMERGING_KEYS, GROWTH_INDICATOR]);
}

/** Type principal seulement : l'emballage suit `main_product_type`, et une
 *  part secondaire (ex. boissons sur un arôme chocolat) ne doit pas remplir
 *  la gondole d'un autre rayon — mieux vaut laisser des facings vides. */
function concerns(trend: TrendRead, typeId: string): boolean {
  return trend.main_product_type === typeId;
}

function matchesSearch(trend: TrendRead, needle: string): boolean {
  if (!needle) return true;
  const haystack = [trend.name, trend.name_en, trend.id]
    .filter((part): part is string => Boolean(part))
    .map(fold)
    .join(' ');
  return haystack.includes(needle);
}

function matchesTypes(
  trend: TrendRead,
  selected: ReadonlySet<string> | null,
): boolean {
  if (selected === null) return true;
  if (selected.size === 0) return false;
  for (const typeId of selected) {
    if (concerns(trend, typeId)) return true;
  }
  return false;
}

interface Scored {
  trend: TrendRead;
  /** Plus haut = mieux placé. `null` : mesure absente, en fin de gondole. */
  score: number | null;
  detail: string;
}

function bounds(values: readonly number[]): { min: number; max: number } {
  let min = values[0] ?? 0;
  let max = min;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return { min, max };
}

/** 1 au meilleur bout de l'échelle, 0 à l'autre. Échelle plate : 1. */
function unit(
  value: number,
  min: number,
  max: number,
  higherBetter: boolean,
): number {
  if (max === min) return 1;
  const ratio = (value - min) / (max - min);
  return higherBetter ? ratio : 1 - ratio;
}

function byIndicator(
  trends: readonly TrendRead[],
  key: string,
  higherBetter: boolean,
): Scored[] {
  return trends.map((trend) => {
    const value = indicator(trend, key);
    return {
      trend,
      score: value == null ? null : higherBetter ? value : -value,
      detail: formatIndicator(key, value),
    };
  });
}

function byBalanced(trends: readonly TrendRead[]): Scored[] {
  const growthKey = GROWTH_INDICATOR;
  const stableKey = volatilityKey(trends);
  const growths = trends.flatMap((trend) => {
    const value = indicator(trend, growthKey);
    return value == null ? [] : [value];
  });
  const stables = trends.flatMap((trend) => {
    const value = indicator(trend, stableKey);
    return value == null ? [] : [value];
  });
  const growthSpan = bounds(growths);
  const stableSpan = bounds(stables);
  return trends.map((trend) => {
    const growth = indicator(trend, growthKey);
    const stable = indicator(trend, stableKey);
    if (growth == null || stable == null) {
      return { trend, score: null, detail: '—' };
    }
    const score =
      (unit(growth, growthSpan.min, growthSpan.max, true) +
        unit(stable, stableSpan.min, stableSpan.max, false)) /
      2;
    return {
      trend,
      score,
      detail: `${formatIndicator(growthKey, growth)} · vol. ${formatIndicator(stableKey, stable)}`,
    };
  });
}

function attention(trend: TrendRead): { score: number; detail: string } | null {
  const buzz = trend.analysis?.buzz_score;
  if (buzz != null) {
    return {
      score: buzz,
      detail: `Buzz ${formatIndicator('buzz_score', buzz)}`,
    };
  }
  const press = indicator(trend, 'mentions_presse_30j');
  const social = indicator(trend, 'mentions_reseaux_30j');
  if (press != null || social != null) {
    const total = (press ?? 0) + (social ?? 0);
    return {
      score: total,
      detail: formatIndicator('mentions_presse_30j', total),
    };
  }
  const views = indicator(trend, 'wiki_vues_30j');
  if (views == null) return null;
  return { score: views, detail: formatIndicator('wiki_vues_30j', views) };
}

function byBuzz(trends: readonly TrendRead[]): Scored[] {
  return trends.map((trend) => {
    const seen = attention(trend);
    return seen
      ? { trend, score: seen.score, detail: seen.detail }
      : { trend, score: null, detail: '—' };
  });
}

function scoreOf(trends: readonly TrendRead[], ranking: RankingId): Scored[] {
  switch (ranking) {
    case 'trending':
      return byIndicator(trends, GROWTH_INDICATOR, true);
    case 'stable':
      return byIndicator(trends, volatilityKey(trends), false);
    case 'balanced':
      return byBalanced(trends);
    case 'emerging':
      return byIndicator(trends, emergingKey(trends), true);
    case 'buzz':
      return byBuzz(trends);
    case 'established':
      return byIndicator(trends, PRODUCTS, true);
  }
}

function byRank(left: Scored, right: Scored): number {
  if (left.score == null && right.score == null) {
    return left.trend.name.localeCompare(right.trend.name, 'fr');
  }
  if (left.score == null) return 1;
  if (right.score == null) return -1;
  if (left.score !== right.score) return right.score - left.score;
  return left.trend.name.localeCompare(right.trend.name, 'fr');
}

/** Arômes éligibles, du mieux classé au moins bien classé, tronqués à la gondole. */
export function pickShelf(
  trends: readonly TrendRead[],
  assortment: Assortment,
): { picks: ShelfPick[]; matched: number } {
  const needle = fold(assortment.search.trim());
  const eligible = trends.filter(
    (trend) =>
      matchesSearch(trend, needle) &&
      matchesTypes(trend, assortment.productTypes),
  );
  const ranked = scoreOf(eligible, assortment.ranking).sort(byRank);
  return {
    matched: ranked.length,
    picks: ranked.slice(0, assortment.limit).map(({ trend, detail }) => ({
      trend,
      detail,
    })),
  };
}
