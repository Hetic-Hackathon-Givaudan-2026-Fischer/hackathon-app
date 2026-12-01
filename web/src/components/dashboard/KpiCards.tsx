import type { ReactNode } from 'react';
import { GROWTH_INDICATOR, type DashboardSummaryRead } from '../../api/types';
import { formatCount, formatIndicator, familyLabel } from '../../lib/format';
import { ErrorState, LoadingState } from './states';
import { CARD, EYEBROW } from './ui';
import type { Resource } from '../../hooks/useApiResource';

interface Kpi {
  label: string;
  value: string;
  detail: string;
  accent: string;
}

function sumOf(totals: Record<string, number>, keys: string[]): number {
  return keys.reduce((sum, key) => sum + (totals[key] ?? 0), 0);
}

/** KPI calculés par l'API (`/dashboard/summary`), quelle que soit l'origine. */
function kpisOf(summary: DashboardSummaryRead): Kpi[] {
  const { totals } = summary;
  const scored = summary.scored_count > 0;
  return [
    {
      label: 'Arômes suivis',
      value: formatCount(summary.trend_count),
      detail: `${summary.family_count} familles`,
      accent: '#008075',
    },
    {
      label: 'Arômes notés par le modèle',
      value: scored ? formatCount(summary.scored_count) : 'Non calculé',
      detail: scored
        ? `sur ${summary.trend_count} arômes`
        : 'Repli CSV : aucun modèle appliqué',
      accent: '#C29B38',
    },
    {
      label: 'Produits en rayon',
      value: formatCount(totals.produits_total ?? 0),
      detail: 'Open Food Facts, cumul',
      accent: '#C86D51',
    },
    {
      label: 'Mentions sur 30 jours',
      value: formatCount(
        sumOf(totals, ['mentions_presse_30j', 'mentions_reseaux_30j']),
      ),
      detail: 'Presse et réseaux sociaux',
      accent: '#78608D',
    },
  ];
}

export function KpiCards({
  summary,
  className,
  gridClassName,
  panelClassName,
}: {
  summary: Resource<DashboardSummaryRead>;
  /** Remplace le fond opaque de chaque carte. */
  className?: string;
  /** Grille des cartes. Utile quand la colonne est étroite. */
  gridClassName?: string;
  /** Remplace le fond de l'encart repliable. */
  panelClassName?: string;
}) {
  const card = className ?? CARD;
  const panel = panelClassName ?? CARD;

  let body: ReactNode;
  if (summary.error) {
    body = <ErrorState error={summary.error} onRetry={summary.reload} />;
  } else if (!summary.data) {
    body = <LoadingState label="Calcul des KPI…" />;
  } else {
    body = (
      <div
        className={
          gridClassName ??
          'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'
        }
      >
        {kpisOf(summary.data).map((kpi) => (
          <article
            key={kpi.label}
            style={{ borderTopColor: kpi.accent }}
            className={`${card} border-t-[3px] p-5`}
          >
            <span className={EYEBROW}>{kpi.label}</span>
            <div className="mt-2 text-[28px] leading-[1.2] font-semibold text-[#18181B]">
              {kpi.value}
            </div>
            <span className="mt-1 block text-[12px] text-[#3F3F46]">
              {kpi.detail}
            </span>
          </article>
        ))}
      </div>
    );
  }

  return (
    <details className={`group ${panel}`}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="size-3.5 shrink-0 text-[#71717A] transition-transform group-open:rotate-90"
        >
          <path
            d="M7 5l6 5-6 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className={EYEBROW}>Statistiques générales</span>
      </summary>
      <div className="border-t border-[#E5E7EB]/80 px-5 pt-4 pb-5">{body}</div>
    </details>
  );
}

/** Les arômes à la plus forte croissance relative sur 12 mois. */
export function TopGrowing({
  summary,
  onSelect,
  className,
  listClassName,
}: {
  summary: DashboardSummaryRead | undefined;
  onSelect: (id: string) => void;
  /** Remplace le fond opaque du bloc. */
  className?: string;
  /** Grille de la liste. */
  listClassName?: string;
}) {
  if (!summary || summary.top_growing.length === 0) return null;
  return (
    <section
      aria-labelledby="top-growing"
      className={`${className ?? CARD} p-5`}
    >
      <h2 id="top-growing" className={EYEBROW}>
        Plus fortes croissances (Wikipédia, 12 mois relative)
      </h2>
      <ol
        className={
          listClassName ??
          'mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5'
        }
      >
        {summary.top_growing.map((trend, index) => (
          <li key={trend.id}>
            <button
              type="button"
              onClick={() => onSelect(trend.id)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-[6px] border border-[#E5E7EB] bg-[#FAFAFA] p-3 text-left transition hover:border-[#008075]"
            >
              <span className="text-[18px] font-semibold text-[#A1A1AA]">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium text-[#18181B]">
                  {trend.name}
                </span>
                <span className="block truncate text-[11px] text-[#71717A]">
                  {familyLabel(trend.family)}
                </span>
              </span>
              <span className="text-[13px] font-semibold text-[#047857]">
                {formatIndicator(
                  GROWTH_INDICATOR,
                  trend.indicators[GROWTH_INDICATOR],
                )}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
