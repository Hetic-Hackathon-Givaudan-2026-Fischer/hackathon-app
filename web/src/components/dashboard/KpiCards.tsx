import { GROWTH_INDICATOR, type DashboardSummaryRead } from '../../api/types';
import type { Resource } from '../../hooks/useApiResource';
import { formatIndicator, familyLabel } from '../../lib/format';
import { summaryKpis } from './kpis';
import { ErrorState, LoadingState } from './states';
import { CARD, EYEBROW } from './ui';

export function KpiCards({
  summary,
  className = CARD,
  gridClassName = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4',
}: {
  summary: Resource<DashboardSummaryRead>;
  /** Fond de chaque carte. */
  className?: string;
  /** Grille des cartes, pour une colonne étroite. */
  gridClassName?: string;
}) {
  if (summary.error)
    return (
      <section className={className}>
        <ErrorState error={summary.error} onRetry={summary.reload} />
      </section>
    );
  if (!summary.data)
    return (
      <section className={className}>
        <LoadingState label="Calcul des KPI…" />
      </section>
    );
  return (
    <section aria-label="Indicateurs clés" className={gridClassName}>
      {summaryKpis(summary.data).map((kpi) => (
        <article
          key={kpi.id}
          style={{ borderTopColor: kpi.accent }}
          className={`${className} border-t-[3px] p-5`}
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
    </section>
  );
}

/** Les arômes à la plus forte croissance relative sur 12 mois. */
export function TopGrowing({
  summary,
  onSelect,
}: {
  summary: DashboardSummaryRead | undefined;
  onSelect: (id: number) => void;
}) {
  if (!summary || summary.top_growing.length === 0) return null;
  return (
    <section aria-labelledby="top-growing" className={`${CARD} p-5`}>
      <h2 id="top-growing" className={EYEBROW}>
        Plus fortes croissances (Wikipédia, 12 mois relative)
      </h2>
      <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">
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
