// Ressources de l'API pour les vues : une par route, toutes via `useApiResource`.
import {
  fetchAiHealth,
  fetchAllTrends,
  fetchForecast,
  fetchPriorities,
  fetchRadar,
  fetchScenarios,
  fetchSignals,
  fetchDatasetReport,
  fetchFamilies,
  fetchHealth,
  fetchProductTypes,
  fetchSummary,
  fetchTrend,
  fetchTrendReport,
  fetchTrends,
} from '../api/endpoints';
import type { GeoCode, SegmentCode, TrendListQuery } from '../api/types';
import { useApiResource } from './useApiResource';

export const useHealth = () =>
  useApiResource({ key: 'health', load: fetchHealth });

export const useSummary = () =>
  useApiResource({ key: 'summary', load: fetchSummary });

export const useFamilies = () =>
  useApiResource({ key: 'families', load: fetchFamilies });

/** Types de produits (rayons) : vide en repli CSV. */
export const useProductTypes = () =>
  useApiResource({ key: 'product-types', load: fetchProductTypes });

/** Rapport global : sert de catalogue des indicateurs (libellé, source). */
export const useDatasetReport = () =>
  useApiResource({ key: 'report', load: fetchDatasetReport });

export const useTrendList = (query: TrendListQuery) =>
  useApiResource({
    key: JSON.stringify(query),
    load: (signal) => fetchTrends(query, signal),
  });

export const useTrend = (trendId: number | null) =>
  useApiResource(
    trendId !== null
      ? { key: String(trendId), load: (signal) => fetchTrend(trendId, signal) }
      : null,
  );

export const useTrendReport = (trendId: number | null) =>
  useApiResource(
    trendId !== null
      ? {
          key: String(trendId),
          load: (signal) => fetchTrendReport(trendId, signal),
        }
      : null,
  );

/** Vue immersive interne : tous les arômes, pour les fiches de scan. */
export const useAllTrends = () =>
  useApiResource({ key: 'all-trends', load: fetchAllTrends });

// Prévisions Data/IA : une clé par pays (et segment), relancées au changement

export const useForecast = (trendId: number, geo: GeoCode) =>
  useApiResource({
    key: `${trendId}/${geo}`,
    load: (signal) => fetchForecast(trendId, geo, signal),
  });

export const useScenarios = (trendId: number, geo: GeoCode) =>
  useApiResource({
    key: `${trendId}/${geo}`,
    load: (signal) => fetchScenarios(trendId, geo, signal),
  });

export const usePriorities = (geo: GeoCode, segment?: SegmentCode) =>
  useApiResource({
    key: `${geo}/${segment ?? ''}`,
    load: (signal) => fetchPriorities(geo, segment, signal),
  });

export const useSignals = (geo: GeoCode) =>
  useApiResource({ key: geo, load: (signal) => fetchSignals(geo, signal) });

/** Monde : tous les décollages ; un pays : ceux qu'il devrait suivre. */
export const useRadar = (geo: GeoCode) =>
  useApiResource({
    key: geo,
    load: (signal) => fetchRadar(geo === 'WORLD' ? undefined : geo, signal),
  });

export const useAiHealth = () =>
  useApiResource({ key: 'ai-health', load: fetchAiHealth });
