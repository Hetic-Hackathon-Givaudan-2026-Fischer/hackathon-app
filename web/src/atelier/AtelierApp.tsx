import { useCallback, useMemo, useState, type ReactNode } from 'react';
import type { ProductTypeRead, TrendListRead } from '../api/types';
import { AssistantPanel } from '../components/dashboard/assistant/AssistantPanel';
import { TrendSheet } from '../components/dashboard/drawer/TrendSheet';
import { FallbackBanner } from '../components/dashboard/FallbackBanner';
import { SearchField } from '../components/dashboard/Topbar';
import { ErrorState, LoadingState } from '../components/dashboard/states';
import type { Resource } from '../hooks/useApiResource';
import type { AssistantController } from '../hooks/useAssistant';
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
import { GLASS_HEADER, GLASS_SHEET } from './glass';
import { IndicatorBanner } from './IndicatorBanner';
import { ShelfControls, ShelfLineup } from './ShelfMenu';
import { ShelfStage } from './ShelfStage';

const NO_TYPES: readonly ProductTypeRead[] = [];

/** Showroom plein écran : cartes glass flottantes, sans panneau intermédiaire. */
export function AtelierApp({ assistant }: { assistant: AssistantController }) {
  const summary = useSummary();
  const catalog = useAllTrends();
  const types = useProductTypes();
  const productTypes = types.data?.items ?? NO_TYPES;
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search, 250);
  const [ranking, setRanking] = useState<RankingId>('trending');
  const [selectedTypes, setSelectedTypes] =
    useState<ReadonlySet<string> | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const closeSheet = useCallback(() => setSelectedId(null), []);
  const typeIds = useMemo(
    () => productTypes.map((item) => item.code),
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

  useWindowKey('Escape', selectedId !== null ? closeSheet : undefined);

  return (
    <div className="relative h-full overflow-hidden text-[#18181B]">
      <ShelfStage
        trends={trends}
        selectedId={selectedId}
        settled={settled}
        onSelect={setSelectedId}
      />
      <div
        className={`pointer-events-none relative flex h-full flex-col justify-end lg:flex-row lg:justify-end ${selectedId !== null ? 'z-50' : 'z-10'}`}
      >
        <div className="pointer-events-auto relative flex max-h-[46vh] w-full min-h-0 flex-col bg-transparent lg:h-full lg:max-h-none lg:w-[min(780px,68vw)]">
          <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto bg-transparent p-3 lg:p-5">
            <IndicatorBanner summary={summary} />
            <FallbackBanner
              origin={summary.data?.origin}
              dataDate={summary.data?.data_date}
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
            <ShelfLineup
              picks={catalog.error ? [] : picks}
              selectedId={selectedId}
              onSelect={setSelectedId}
              search={
                <SearchField
                  value={search}
                  onChange={setSearch}
                  placeholder="Nom du produit…"
                  label="Rechercher un produit par nom"
                  className="ml-auto w-[min(260px,calc(100%-9rem))]"
                />
              }
              status={lineupStatus(catalog, picks.length)}
            />
          </div>
          {selectedId !== null && (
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
      <AssistantPanel assistant={assistant} onSelect={setSelectedId} />
    </div>
  );
}

/** Corps de la liste : chargement, erreur, vide, ou les lignes elles-mêmes. */
function lineupStatus(
  catalog: Resource<TrendListRead>,
  count: number,
): ReactNode | undefined {
  if (catalog.error) {
    return <ErrorState error={catalog.error} onRetry={catalog.reload} />;
  }
  if (!catalog.data) {
    return <LoadingState label="Chargement des arômes…" />;
  }
  if (count === 0) {
    return (
      <p className="mt-3 text-[13px] text-[#71717A]">
        Aucun arôme ne correspond à ces choix.
      </p>
    );
  }
  return undefined;
}
