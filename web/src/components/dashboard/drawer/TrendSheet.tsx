import type { TrendDetailRead } from '../../../api/types';
import { useTrend, useTrendReport } from '../../../hooks/useTrendsApi';
import { ORIGIN_LABELS, familyLabel, formatDate } from '../../../lib/format';
import { ErrorState, LoadingState } from '../states';
import { StatusBadge } from '../StatusBadge';
import { BUTTON_SECONDARY, EYEBROW } from '../ui';
import { AnalysisSection } from './AnalysisSection';
import { ForecastSection } from './ForecastSection';
import { IndicatorSources } from './IndicatorSources';
import { InsightSection } from './InsightSection';
import { IssueForm } from './IssueForm';
import { ScenariosSection } from './ScenariosSection';
import { SignalsSection } from './SignalsSection';

interface TrendSheetProps {
  trendId: number;
  onClose: () => void;
  /** Présent dans le tiroir du dashboard : ouvre la vue immersive. */
  onEnter3D?: () => void;
  className?: string;
  headerClassName?: string;
}

const HEADER =
  'flex items-start justify-between gap-4 border-b border-[#E5E7EB] bg-[#FAFAFA] px-6 py-5';

/** Fiche d'un arôme (atelier) : prévision mondiale Data/IA, analyse, sources, signaux. */
export function TrendSheet({
  trendId,
  onClose,
  onEnter3D,
  className,
  headerClassName,
}: TrendSheetProps) {
  const trend = useTrend(trendId);
  const report = useTrendReport(trendId);
  const detail = trend.loading ? undefined : trend.data;

  return (
    <div
      className={
        className ??
        'flex h-full min-h-0 flex-col overflow-hidden text-[#18181B]'
      }
    >
      <SheetHeader
        detail={detail}
        onClose={onClose}
        onEnter3D={onEnter3D}
        className={headerClassName ?? HEADER}
      />
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        {trend.error && (
          <ErrorState error={trend.error} onRetry={trend.reload} />
        )}
        {!detail && !trend.error && (
          <LoadingState label="Chargement de la fiche…" />
        )}
        {detail && (
          <>
            <p className="text-[12px] text-[#71717A]">
              Origine : {ORIGIN_LABELS[detail.origin]} · données du{' '}
              {formatDate(detail.data_date)}
            </p>
            {/* Pas de ModelSection : le nouveau backend ne note plus (score V2 et verdict V1 nuls) */}
            <ForecastSection trendId={detail.id} geo="WORLD" />
            <ScenariosSection trendId={detail.id} geo="WORLD" />
            <InsightSection trendId={detail.id} />
            <AnalysisSection trend={detail} />
            <IndicatorSources report={report} />
            <SignalsSection trend={detail} />
            <IssueForm trendId={detail.id} trendName={detail.name} />
          </>
        )}
      </div>
    </div>
  );
}

interface SheetHeaderProps {
  detail: TrendDetailRead | undefined;
  onClose: () => void;
  onEnter3D?: () => void;
  className: string;
}

function SheetHeader({
  detail,
  onClose,
  onEnter3D,
  className,
}: SheetHeaderProps) {
  return (
    <header className={className}>
      <div className="min-w-0">
        <span className={`${EYEBROW} text-[#008075]`}>Fiche arôme</span>
        <h2
          id="fiche-arome-titre"
          className="mt-1 truncate text-[22px] font-semibold"
        >
          {detail?.name ?? '…'}
        </h2>
        {detail && (
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-[#3F3F46]">
            {familyLabel(detail.family)} <StatusBadge status={detail.status} />
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {onEnter3D && (
          <button
            type="button"
            onClick={onEnter3D}
            className={BUTTON_SECONDARY}
          >
            Voir en 3D
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer la fiche"
          className={BUTTON_SECONDARY}
        >
          ✕
        </button>
      </div>
    </header>
  );
}
