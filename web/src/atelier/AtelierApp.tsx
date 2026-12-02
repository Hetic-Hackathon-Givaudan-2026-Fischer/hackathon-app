import { useCallback, useMemo, useState } from 'react';
import type {
  GeoCode,
  PriorityLevel,
  ProductTypeRead,
  TrendRead,
} from '../api/types';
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
import { CAPACITY } from './engine/metrics';
import { BACKDROP, CARD, SHEET } from './glass';
import { buildLineup, countByLevel, wrap, type LevelFilter } from './lineup';
import { ShowroomSidebar } from './ShowroomSidebar';
import { ShowroomStage } from './ShowroomStage';
import { FocusOverlay, OverviewOverlay } from './StageOverlays';

const NONE: readonly never[] = [];

interface Cursor {
  index: number;
  direction: 1 | -1;
  /** Faux : vue d'ensemble de l'étagère. */
  focused: boolean;
}

const OVERVIEW: Cursor = { index: 0, direction: 1, focused: false };

/**
 * Showroom : on arrive face à l'étagère (les plus prometteurs en haut à
 * gauche) ; un clic amène l'arôme au premier plan, avec ses cartes.
 */
export function AtelierApp({ assistant }: { assistant: AssistantController }) {
  const [geo, setGeo] = useState<GeoCode>('WORLD');
  const priorities = usePriorities(geo);
  const catalog = useAllTrends();
  const types = useProductTypes();
  const [level, setLevel] = useState<LevelFilter>('all');
  const [productType, setProductType] = useState<string | null>(null);
  const [cursor, setCursor] = useState<Cursor>(OVERVIEW);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [sheetId, setSheetId] = useState<number | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  // Le type de produit (donc l'emballage) vient du catalogue : on l'attend
  const ready = catalog.data !== undefined || catalog.error !== undefined;
  const levels = (ready && priorities.data?.data.levels) || NONE;
  const { pool, lineup, shelf } = useLineup(
    levels,
    catalog.data?.items ?? NONE,
    productType,
    level,
  );
  const index = wrap(cursor.index, lineup.length);
  const current = cursor.focused ? (lineup[index] ?? null) : null;
  const step = useCallback(
    (direction: 1 | -1) =>
      setCursor((c) => ({ ...c, index: c.index + direction, direction })),
    [],
  );
  const previous = useCallback(() => step(-1), [step]);
  const next = useCallback(() => step(1), [step]);
  const back = useCallback(
    () => setCursor((c) => ({ ...c, focused: false })),
    [],
  );
  const pick = useCallback(
    (id: number) => {
      const at = lineup.findIndex((item) => item.id === id);
      if (at >= 0) setCursor({ index: at, direction: 1, focused: true });
    },
    [lineup],
  );
  const closeSheet = useCallback(() => setSheetId(null), []);
  const browsing = current !== null && sheetId === null;

  useWindowKey('ArrowLeft', previous, browsing, true);
  useWindowKey('ArrowRight', next, browsing, true);
  useWindowKey(
    'Escape',
    sheetId !== null ? closeSheet : browsing ? back : undefined,
  );

  const status = priorities.error ? (
    <div className={CARD}>
      <ErrorState error={priorities.error} onRetry={priorities.reload} />
    </div>
  ) : !priorities.data || !ready ? (
    <LoadingState label="Classement des arômes…" />
  ) : lineup.length === 0 ? (
    <p className={`${CARD} text-[14px] text-white/70`}>
      Aucun arôme pour ces filtres.
    </p>
  ) : null;

  return (
    <div
      className={`relative flex h-full gap-5 overflow-hidden p-5 ${BACKDROP}`}
    >
      <section
        aria-label="Étagère des arômes"
        className="relative min-w-0 flex-1"
      >
        <ShowroomStage
          shelf={shelf}
          focused={current}
          direction={cursor.direction}
          onPick={pick}
          onHover={setHoveredId}
        />
        {current ? (
          <FocusOverlay
            showcase={current}
            geo={geo}
            position={`${index + 1} / ${lineup.length}`}
            onPrevious={previous}
            onNext={next}
            onBack={back}
            onOpenSheet={() => setSheetId(current.id)}
          />
        ) : (
          <OverviewOverlay
            hovered={shelf.find((item) => item.id === hoveredId)}
            status={status}
          />
        )}
      </section>
      <ShowroomSidebar
        geo={geo}
        onGeo={(value) => {
          setGeo(value);
          setCursor(OVERVIEW);
        }}
        counts={countByLevel(levels, pool)}
        level={level}
        onLevel={(value) => {
          setLevel(value);
          setCursor(OVERVIEW);
        }}
        productTypes={(types.data?.items ?? NONE).filter(hasFlavors)}
        productType={productType}
        onProductType={(value) => {
          setProductType(value);
          setCursor(OVERVIEW);
        }}
        onAssistant={() => setAssistantOpen(true)}
      />
      {sheetId !== null && (
        <div className="absolute inset-0 z-30 flex justify-end p-5">
          {/* Clic hors de la fiche : retour à l'arôme et ses cartes */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={closeSheet}
            className="absolute inset-0 cursor-zoom-out bg-black/25"
          />
          <div className="relative flex w-[min(720px,100%)] min-h-0 flex-col">
            <TrendSheet
              key={sheetId}
              trendId={sheetId}
              geo={geo}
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

/**
 * Tous les arômes du type choisi (pour les compteurs), ceux du niveau (pour
 * les flèches), et les premiers d'entre eux, posés sur l'étagère.
 */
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
    return { pool, lineup, shelf: lineup.slice(0, CAPACITY) };
  }, [levels, trends, productType, level]);
}
