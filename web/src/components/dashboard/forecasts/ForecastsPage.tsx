import type { GeoCode, Origin, SegmentCode } from '../../../api/types';
import { usePriorities, useRadar } from '../../../hooks/useTrendsApi';
import {
  GEO_LABELS,
  ORIGIN_LABELS,
  SEGMENT_LABELS,
  formatMonth,
} from '../../../lib/format';
import { ResourceView } from '../states';
import { CARD, FIELD } from '../ui';
import { PriorityBoard } from './PriorityBoard';
import { RadarTable } from './RadarTable';

/** Pays et segment choisis : partagés avec la fiche ouverte depuis cette page. */
export interface ForecastScope {
  geo: GeoCode;
  segment: SegmentCode | undefined;
}

interface ForecastsPageProps {
  scope: ForecastScope;
  onScope: (scope: ForecastScope) => void;
  onSelect: (trendId: number) => void;
}

/** Que faire de chaque arôme dans un pays (`/priorities`), et ce qui arrive d'ailleurs (`/diffusion/radar`). */
export function ForecastsPage({
  scope,
  onScope,
  onSelect,
}: ForecastsPageProps) {
  const priorities = usePriorities(scope.geo, scope.segment);
  const radar = useRadar(scope.geo);
  const data = priorities.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] leading-[1.3] font-semibold">
            Prévisions
          </h1>
          {data && (
            <p className="mt-1 text-[13px] text-[#71717A]">
              Recherches jusqu'à {formatMonth(data.data.data_until_month)} ·{' '}
              {ORIGIN_LABELS[data.origin]}
            </p>
          )}
        </div>
        <ScopeSelects scope={scope} onScope={onScope} />
      </div>
      <CacheNote origin={data?.origin} />
      <section aria-label="Priorités" className={`${CARD} p-5`}>
        <ResourceView
          resource={priorities}
          loadingLabel="Calcul des priorités…"
        >
          {({ data }) => (
            <PriorityBoard priorities={data} onSelect={onSelect} />
          )}
        </ResourceView>
      </section>
      <section aria-labelledby="radar-heading" className={CARD}>
        <ResourceView resource={radar} loadingLabel="Chargement du radar…">
          {({ data }) => (
            <RadarTable items={data} geo={scope.geo} onSelect={onSelect} />
          )}
        </ResourceView>
      </section>
    </div>
  );
}

interface ScopeSelectsProps {
  scope: ForecastScope;
  onScope: (scope: ForecastScope) => void;
}

function ScopeSelects({ scope, onScope }: ScopeSelectsProps) {
  return (
    <div className="flex flex-wrap gap-2.5">
      <select
        value={scope.geo}
        onChange={(event) =>
          onScope({ ...scope, geo: event.target.value as GeoCode })
        }
        aria-label="Pays"
        className={`${FIELD} cursor-pointer`}
      >
        {Object.entries(GEO_LABELS).map(([code, label]) => (
          <option key={code} value={code}>
            {label}
          </option>
        ))}
      </select>
      <select
        value={scope.segment ?? ''}
        onChange={(event) =>
          onScope({
            ...scope,
            segment: (event.target.value || undefined) as
              SegmentCode | undefined,
          })
        }
        aria-label="Segment de marché"
        className={`${FIELD} cursor-pointer`}
      >
        <option value="">Tous les segments</option>
        {Object.entries(SEGMENT_LABELS).map(([code, label]) => (
          <option key={code} value={code}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Cache pré-calculé (ADR 0016) : chiffres figés, sans preuves détaillées. */
function CacheNote({ origin }: { origin: Origin | undefined }) {
  if (origin !== 'cache') return null;
  return (
    <div
      role="status"
      className="rounded-[8px] border border-[#F5D9A8] bg-[#FFFBEB] px-4 py-3 text-[13px] text-[#92400E]"
    >
      <strong className="font-semibold">Cache pré-calculé :</strong> l'API
      Data/IA ne répond pas. Les prévisions sont celles du dernier calcul, sans
      parts de segment ni preuves détaillées.
    </div>
  );
}
