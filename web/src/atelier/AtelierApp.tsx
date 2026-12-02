import { useCallback, useMemo, useState } from 'react';
import type { ProductTypeRead } from '../api/types';
import { TrendSheet } from '../components/dashboard/drawer/TrendSheet';
import { FallbackBanner } from '../components/dashboard/FallbackBanner';
import { KpiCards } from '../components/dashboard/KpiCards';
import { Topbar } from '../components/dashboard/Topbar';
import { ErrorState, LoadingState } from '../components/dashboard/states';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useWindowKey } from '../hooks/useWindowKey';
import {
  useAllTrends,
  useProductTypes,
  useSummary,
} from '../hooks/useTrendsApi';
import { pickShelf, type RankingId } from './assortment';
import type { ShelfTrend } from './engine/trends';
import { CAPACITY } from './engine/metrics';
import { GLASS, GLASS_BAR, GLASS_HEADER, GLASS_SHEET } from './glass';
import { ShelfControls, ShelfLineup } from './ShelfMenu';
import { ShelfStage } from './ShelfStage';

const NO_TYPES: readonly ProductTypeRead[] = [];

/** Showroom plein écran : cartes glass flottantes, sans panneau intermédiaire. */
export function AtelierApp() {
  const summary = useSummary();
  const catalog = useAllTrends();
  const types = useProductTypes();
  const productTypes = types.data?.items ?? NO_TYPES;
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search, 250);
  const [ranking, setRanking] = useState<RankingId>('trending');
  const [selectedTypes, setSelectedTypes] =
    useState<ReadonlySet<string> | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const closeSheet = useCallback(() => setSelectedId(null), []);
  const typeIds = useMemo(
    () => productTypes.map((item) => item.id),
    [productTypes],
  );
  const toggleType = useCallback(
    (id: string) => {
      setSelectedTypes((current) => {
        const next = new Set(current ?? typeIds);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next.size === typeIds.length ? null : next;
      });
    },
    [typeIds],
  );
  const { picks, matched } = useMemo(
    () =>
      pickShelf(catalog.data?.items ?? [], {
        ranking,
        productTypes: selectedTypes,
        search: query,
        limit: CAPACITY,
      }),
    [catalog.data, ranking, selectedTypes, query],
  );
  const trends = useMemo<ShelfTrend[]>(
    () =>
      picks.map(({ trend }) => ({
        id: trend.id,
        name: trend.name,
        family: trend.family,
        productType: trend.main_product_type,
      })),
    [picks],
  );
  const settled = catalog.data !== undefined || catalog.error !== undefined;

  useWindowKey('Escape', selectedId ? closeSheet : undefined);

  return (
    <div className="relative h-full overflow-hidden text-[#18181B]">
      <ShelfStage
        trends={trends}
        selectedId={selectedId}
        settled={settled}
        onSelect={setSelectedId}
      />
      <div className="pointer-events-none relative z-10 flex h-full flex-col justify-end lg:flex-row lg:justify-end">
        <div className="pointer-events-auto relative flex max-h-[46vh] w-full min-h-0 flex-col bg-transparent lg:h-full lg:max-h-none lg:w-[min(780px,68vw)]">
          <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto bg-transparent p-3 lg:p-5">
            <Topbar
              className={GLASS_BAR}
              search={search}
              onSearch={setSearch}
            />
            <header className={`${GLASS} px-4 py-3`}>
              <p className="text-[11px] font-medium tracking-[0.16em] text-[#BE5800] uppercase">
                Givaudan
              </p>
              <h1 className="text-[22px] leading-tight font-medium text-[#0B1215]">
                Tendances d'arômes
              </h1>
            </header>
            <FallbackBanner
              origin={summary.data?.origin}
              dataDate={summary.data?.data_date}
            />
            <KpiCards
              summary={summary}
              className={GLASS}
              panelClassName={GLASS}
              gridClassName="grid grid-cols-2 gap-3"
            />
            <ShelfControls
              ranking={ranking}
              onRanking={setRanking}
              productTypes={productTypes}
              selectedTypes={selectedTypes}
              onToggleType={toggleType}
              onAllTypes={() => setSelectedTypes(null)}
              onNoTypes={() => setSelectedTypes(new Set())}
              shown={picks.length}
              matched={matched}
              capacity={CAPACITY}
              pending={!catalog.data && !catalog.error}
              typesPending={!types.data && !types.error}
            />
            {catalog.error ? (
              <div className={GLASS}>
                <ErrorState error={catalog.error} onRetry={catalog.reload} />
              </div>
            ) : !catalog.data ? (
              <div className={GLASS}>
                <LoadingState label="Chargement des arômes…" />
              </div>
            ) : null}
            <ShelfLineup
              picks={picks}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          </div>
          {selectedId && (
            <div className="absolute inset-3 z-20 flex min-h-0 flex-col">
              <TrendSheet
                key={selectedId}
                trendId={selectedId}
                onClose={closeSheet}
                className={GLASS_SHEET}
                headerClassName={GLASS_HEADER}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
