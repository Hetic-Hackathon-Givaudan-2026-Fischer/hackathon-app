import type { DashboardSummaryRead } from '../../api/types';
import { formatCount } from '../../lib/format';

export interface SummaryKpi {
  id: 'tracked' | 'scored' | 'products' | 'mentions';
  label: string;
  value: string;
  detail: string;
  accent: string;
}

function sumOf(totals: Record<string, number>, keys: string[]): number {
  return keys.reduce((sum, key) => sum + (totals[key] ?? 0), 0);
}

/** KPI calculés par l'API (`/dashboard/summary`), quelle que soit l'origine. */
export function summaryKpis(summary: DashboardSummaryRead): SummaryKpi[] {
  const { totals } = summary;
  const scored = summary.scored_count > 0;
  return [
    {
      id: 'tracked',
      label: 'Arômes suivis',
      value: formatCount(summary.trend_count),
      detail: `${summary.family_count} familles`,
      accent: '#008075',
    },
    {
      id: 'scored',
      label: 'Arômes notés par le modèle',
      value: scored ? formatCount(summary.scored_count) : 'Non calculé',
      detail: scored
        ? `sur ${summary.trend_count} arômes`
        : 'Repli CSV : aucun modèle appliqué',
      accent: '#C29B38',
    },
    {
      id: 'products',
      label: 'Produits en rayon',
      value: formatCount(totals.produits_total ?? 0),
      detail: 'Open Food Facts, cumul',
      accent: '#C86D51',
    },
    {
      id: 'mentions',
      label: 'Mentions sur 30 jours',
      value: formatCount(
        sumOf(totals, ['mentions_presse_30j', 'mentions_reseaux_30j']),
      ),
      detail: 'Presse et réseaux sociaux',
      accent: '#78608D',
    },
  ];
}

/** Ordre du bandeau showroom : suivis, notés, mentions, produits en rayon. */
const BANNER_ORDER = ['tracked', 'scored', 'mentions', 'products'] as const;

export function bannerKpis(summary: DashboardSummaryRead): SummaryKpi[] {
  const kpis = summaryKpis(summary);
  return BANNER_ORDER.flatMap((id) => {
    const kpi = kpis.find((item) => item.id === id);
    return kpi ? [kpi] : [];
  });
}
