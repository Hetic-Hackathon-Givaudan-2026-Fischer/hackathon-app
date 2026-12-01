// Tris nommés de la liste d'arômes. La croissance est la métrique commune aux
// deux origines. La stabilité est la plus faible volatilité sur 26 semaines
// (écart-type / moyenne), selon la source réellement fournie.
import {
  GROWTH_INDICATOR,
  type Origin,
  type SortOrder,
  type TrendSortField,
} from '../api/types';

export interface SortChoice {
  id: 'growth' | 'stability';
  label: string;
  hint: string;
  field: TrendSortField;
  order: SortOrder;
}

const WIKI_VOLATILITY: TrendSortField = 'wiki_volatilite_26s';
const SEARCH_VOLATILITY: TrendSortField = 'recherche_volatilite_26s';

/** Premier clic sur la colonne : du plus stable au plus volatil. */
export const LOW_FIRST: ReadonlySet<TrendSortField> = new Set([
  'name',
  WIKI_VOLATILITY,
  SEARCH_VOLATILITY,
]);

export function sortChoices(origin: Origin | undefined): SortChoice[] {
  const search = origin === 'data_ai';
  return [
    {
      id: 'growth',
      label: 'Plus de croissance',
      hint: "Croissance Wikipédia relative sur 12 mois, la plus forte d'abord",
      field: GROWTH_INDICATOR,
      order: 'desc',
    },
    {
      id: 'stability',
      label: 'Plus de stabilité',
      hint: search
        ? 'Plus faible volatilité des recherches Google sur 26 semaines'
        : 'Plus faible volatilité Wikipédia sur 26 semaines',
      field: search ? SEARCH_VOLATILITY : WIKI_VOLATILITY,
      order: 'asc',
    },
  ];
}
