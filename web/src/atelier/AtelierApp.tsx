import { useCallback, useMemo, useState } from 'react';
import type { PriorityLevel, ProductTypeRead, TrendRead } from '../api/types';
import { AssistantPanel } from '../components/dashboard/assistant/AssistantPanel';
import { TrendSheet } from '../components/dashboard/drawer/TrendSheet';
import { ErrorState, LoadingState } from '../components/dashboard/states';
import type { AssistantController } from '../hooks/useAssistant';
import { useWindowKey } from '../hooks/useWindowKey';
import {
  useAllTrends,
  usePriorities,
  useProductTypes,
} from '../hooks/useTrendsApi';
import { BACKDROP, CARD, SHEET } from './glass';
import { buildLineup, countByLevel, wrap, type LevelFilter } from './lineup';
import { OpportunityPanel } from './OpportunityPanel';
import { ProductStage } from './ProductStage';
import { ShowroomSidebar } from './ShowroomSidebar';
import { StageArrows } from './StageDecor';

const NONE: readonly never[] = [];

interface Cursor {
  index: number;
  direction: 1 | -1;
}

/** Showroom : un arôme à la fois, du plus prometteur au moins prometteur. */
export function AtelierApp({ assistant }: { assistant: AssistantController }) {
  const priorities = usePriorities('WORLD');
  const catalog = useAllTrends();
  const types = useProductTypes();
  const [level, setLevel] = useState<LevelFilter>('all');
  const [productType, setProductType] = useState<string | null>(null);
  const [cursor, setCursor] = useState<Cursor>({ index: 0, direction: 1 });
  const [sheetId, setSheetId] = useState<number | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  // Le type de produit (donc l'emballage) vient du catalogue : on l'attend
  const ready = catalog.data !== undefined || catalog.error !== undefined;
  const levels = (ready && priorities.data?.data.levels) || NONE;
  const { pool, lineup } = useLineup(
    levels,
    catalog.data?.items ?? NONE,
    productType,
    level,
  );
  const index = wrap(cursor.index, lineup.length);
  const current = lineup[index] ?? null;
  const step = useCallback(
    (direction: 1 | -1) =>
      setCursor((c) => ({ index: c.index + direction, direction })),
    [],
  );
  const restart = () => setCursor({ index: 0, direction: 1 });
  const previous = useCallback(() => step(-1), [step]);
  const next = useCallback(() => step(1), [step]);
  const closeSheet = useCallback(() => setSheetId(null), []);

  useWindowKey('ArrowLeft', previous, sheetId === null, true);
  useWindowKey('ArrowRight', next, sheetId === null, true);
  useWindowKey('Escape', sheetId !== null ? closeSheet : undefined);

  return (
    <div
      className={`relative flex h-full gap-5 overflow-hidden p-5 ${BACKDROP}`}
    >
      <section aria-label="Produit" className="relative min-w-0 flex-[1.1]">
        <ProductStage trend={current} direction={cursor.direction} />
        {lineup.length > 1 && (
          <StageArrows onPrevious={previous} onNext={next} />
        )}
      </section>
      <main className="relative z-10 flex w-[min(460px,38vw)] shrink-0 flex-col justify-center overflow-y-auto">
        {priorities.error ? (
          <div className={CARD}>
            <ErrorState error={priorities.error} onRetry={priorities.reload} />
          </div>
        ) : !priorities.data || !ready ? (
          <LoadingState label="Classement des arômes…" />
        ) : current ? (
          <OpportunityPanel
            key={current.id}
            showcase={current}
            position={`${index + 1} / ${lineup.length}`}
            onOpenSheet={() => setSheetId(current.id)}
          />
        ) : (
          <p className={`${CARD} text-[14px] text-white/70`}>
            Aucun arôme pour ces filtres.
          </p>
        )}
      </main>
      <ShowroomSidebar
        counts={countByLevel(levels, pool)}
        level={level}
        onLevel={(value) => {
          setLevel(value);
          restart();
        }}
        productTypes={(types.data?.items ?? NONE).filter(hasFlavors)}
        productType={productType}
        onProductType={(value) => {
          setProductType(value);
          restart();
        }}
        onAssistant={() => setAssistantOpen(true)}
      />
      {sheetId !== null && (
        <div className="absolute inset-5 z-30 flex justify-end">
          <div className="flex w-[min(720px,100%)] min-h-0 flex-col">
            <TrendSheet
              key={sheetId}
              trendId={sheetId}
              onClose={closeSheet}
              className={SHEET}
            />
          </div>
        </div>
      )}
      <AssistantPanel
        assistant={assistant}
        onSelect={setSheetId}
        open={assistantOpen}
        onOpenChange={setAssistantOpen}
      />
    </div>
  );
}

const hasFlavors = (type: ProductTypeRead) => type.main_count > 0;

/** Tous les arômes du type choisi (pour les compteurs), puis ceux du niveau. */
function useLineup(
  levels: readonly PriorityLevel[],
  trends: readonly TrendRead[],
  productType: string | null,
  level: LevelFilter,
) {
  return useMemo(() => {
    const pool = buildLineup(levels, trends, productType);
    const lineup =
      level === 'all' ? pool : pool.filter((item) => item.level === level);
    return { pool, lineup };
  }, [levels, trends, productType, level]);
}
