import type {
  IndicatorSourceRead,
  QualityMetricRead,
  TrendReportRead,
} from '../../../api/types';
import type { Resource } from '../../../hooks/useApiResource';
import { formatIndicator, formatShare } from '../../../lib/format';
import { ErrorState, LoadingState } from '../states';
import { DrawerDisclosure } from './Disclosure';

const QUALITY_TONES: Record<QualityMetricRead['status'], string> = {
  ok: 'text-[#6CF5C8]',
  warning: 'text-[#F5C86C]',
  error: 'text-[#FF8F7A]',
};

function groupBySource(indicators: IndicatorSourceRead[]) {
  const groups = new Map<string, IndicatorSourceRead[]>();
  for (const indicator of indicators) {
    const group = groups.get(indicator.source_label) ?? [];
    groups.set(indicator.source_label, [...group, indicator]);
  }
  return [...groups.entries()];
}

/** Chaque indicateur rattaché à sa source, avec la qualité calculée par l'API. */
export function IndicatorSources({
  report,
}: {
  report: Resource<TrendReportRead>;
}) {
  if (report.error)
    return <ErrorState error={report.error} onRetry={report.reload} />;
  const indicators = report.data?.indicators ?? [];
  const quality = report.data?.quality ?? [];
  return (
    <DrawerDisclosure title="Indicateurs par source">
      {report.loading || !report.data ? (
        <LoadingState label="Chargement des sources…" />
      ) : (
        <>
          <div className="space-y-3">
            {groupBySource(indicators).map(([source, items]) => (
              <SourceGroup key={source} source={source} items={items} />
            ))}
          </div>
          <QualityList quality={quality} />
        </>
      )}
    </DrawerDisclosure>
  );
}

function SourceGroup({
  source,
  items,
}: {
  source: string;
  items: IndicatorSourceRead[];
}) {
  return (
    <div className="rounded-[8px] border border-white/10">
      <div className="border-b border-white/10 bg-white/[0.03] px-3 py-2 text-[12px] font-semibold">
        {source}
      </div>
      <dl className="divide-y divide-white/10 text-[13px]">
        {items.map((item) => (
          <div
            key={item.key}
            className="flex justify-between gap-3 px-3 py-1.5"
          >
            <dt className="text-white/80">
              {item.label}{' '}
              <span className="text-[11px] text-white/40">· {item.period}</span>
            </dt>
            <dd className="font-medium tabular-nums">
              {formatIndicator(item.key, item.value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function QualityList({ quality }: { quality: QualityMetricRead[] }) {
  if (quality.length === 0) return null;
  return (
    <ul className="mt-3 space-y-1 text-[12px]">
      {quality.map((metric) => (
        <li key={metric.key} className="flex justify-between gap-3">
          <span className="text-white/80">{metric.label}</span>
          <span className={`font-medium ${QUALITY_TONES[metric.status]}`}>
            {formatShare(metric.value)} (seuil {formatShare(metric.threshold)})
          </span>
        </li>
      ))}
    </ul>
  );
}
