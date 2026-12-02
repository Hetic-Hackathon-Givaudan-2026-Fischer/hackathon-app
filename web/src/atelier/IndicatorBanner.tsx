import { useState } from 'react';
import type { DashboardSummaryRead } from '../api/types';
import { bannerKpis } from '../components/dashboard/kpis';
import { ErrorState, LoadingState } from '../components/dashboard/states';
import { EYEBROW } from '../components/dashboard/ui';
import type { Resource } from '../hooks/useApiResource';
import { GLASS } from './glass';

/** Indicateurs globaux, repliés sur demande, en tête du menu. */
export function IndicatorBanner({
  summary,
}: {
  summary: Resource<DashboardSummaryRead>;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section aria-label="Indicateurs clés" className={GLASS}>
      <div className="flex items-center gap-2 px-4 py-2.5">
        <h2 className={EYEBROW}>Indicateurs</h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="indicator-banner"
          onClick={() => setOpen((current) => !current)}
          className="ml-auto inline-flex cursor-pointer items-center gap-1 text-[12px] font-medium text-[#008075]"
        >
          <svg
            viewBox="0 0 20 20"
            aria-hidden="true"
            className={`size-3.5 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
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
          {open ? 'Masquer' : 'Afficher'}
        </button>
      </div>
      {open && (
        <div id="indicator-banner" className="border-t border-white/50">
          {summary.error ? (
            <ErrorState error={summary.error} onRetry={summary.reload} />
          ) : !summary.data ? (
            <LoadingState label="Calcul des indicateurs…" />
          ) : (
            <div
              className={`grid grid-cols-2 gap-2 px-3 py-3 lg:grid-cols-4 ${summary.loading ? 'opacity-60 transition-opacity' : ''}`}
              aria-busy={summary.loading}
            >
              {bannerKpis(summary.data).map((kpi) => (
                <article
                  key={kpi.id}
                  className="min-w-0 border-l-2 pl-2.5"
                  style={{ borderLeftColor: kpi.accent }}
                >
                  <span className={`${EYEBROW} block leading-snug`}>
                    {kpi.label}
                  </span>
                  <div className="mt-0.5 truncate text-[18px] leading-tight font-semibold text-[#18181B]">
                    {kpi.value}
                  </div>
                  <span className="mt-0.5 block truncate text-[11px] text-[#3F3F46]">
                    {kpi.detail}
                  </span>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
