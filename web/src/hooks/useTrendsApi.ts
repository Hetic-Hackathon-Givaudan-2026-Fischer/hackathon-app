// Ressources de l'API pour les vues : une par route, toutes via `useApiResource`.
import {
  fetchAiHealth,
  fetchAllTrends,
  fetchForecast,
  fetchPriorities,
  fetchScenarios,
  fetchProductTypes,
  fetchTrend,
  fetchTrendReport,
} from '../api/endpoints';
import type { GeoCode, SegmentCode } from '../api/types';
import { useApiResource } from './useApiResource';

/** Types de produits (rayons) : vide en repli CSV. */
export const useProductTypes = () =>
  useApiResource({ key: 'product-types', load: fetchProductTypes });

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

/** Showroom : tous les arômes (type de produit et famille de chaque emballage). */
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

export const useAiHealth = () =>
  useApiResource({ key: 'ai-health', load: fetchAiHealth });
