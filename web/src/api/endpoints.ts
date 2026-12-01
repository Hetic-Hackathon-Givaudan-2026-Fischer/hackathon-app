// Appels de nos routes v1 : chemins, paramètres et réponses vérifiés par `tsc`.
import { api, unwrap } from './client';
import {
  GROWTH_INDICATOR,
  type AskCreate,
  type GeoCode,
  type SegmentCode,
  PAGE_SIZE_MAX,
  type DataIssueCreate,
  type SimulationCreate,
  type TrendListQuery,
  type TrendListRead,
} from './types';

type Signal = AbortSignal;

export const fetchHealth = (signal: Signal) =>
  unwrap(api.GET('/api/v1/health', { signal }));

export const fetchSummary = (signal: Signal) =>
  unwrap(api.GET('/api/v1/dashboard/summary', { signal }));

export const fetchFamilies = (signal: Signal) =>
  unwrap(api.GET('/api/v1/families', { signal }));

export const fetchProductTypes = (signal: Signal) =>
  unwrap(api.GET('/api/v1/product-types', { signal }));

export const fetchTrends = (query: TrendListQuery, signal: Signal) =>
  unwrap(api.GET('/api/v1/trends', { params: { query }, signal }));

export const fetchTrend = (trendId: number, signal: Signal) =>
  unwrap(
    api.GET('/api/v1/trends/{trend_id}', {
      params: { path: { trend_id: trendId } },
      signal,
    }),
  );

export const fetchDatasetReport = (signal: Signal) =>
  unwrap(api.GET('/api/v1/report', { signal }));

export const fetchTrendReport = (trendId: number, signal: Signal) =>
  unwrap(
    api.GET('/api/v1/report/trends/{trend_id}', {
      params: { path: { trend_id: trendId } },
      signal,
    }),
  );

export const reportIssue = (body: DataIssueCreate) =>
  unwrap(api.POST('/api/v1/report/issues', { body }));

/** Modèle V2 de Data/IA : 503 en repli CSV (aucun modèle). */
export const simulate = (body: SimulationCreate) =>
  unwrap(api.POST('/api/v1/simulate', { body }));

/** Tous les arômes, page après page (102 arômes pour 100 par page au plus). */
export async function fetchAllTrends(signal: Signal): Promise<TrendListRead> {
  const query = (page: number): TrendListQuery => ({
    sort: GROWTH_INDICATOR,
    order: 'desc',
    page,
    page_size: PAGE_SIZE_MAX,
  });
  const first = await fetchTrends(query(1), signal);
  const remaining = Math.max(Math.ceil(first.total / PAGE_SIZE_MAX) - 1, 0);
  const rest = await Promise.all(
    Array.from({ length: remaining }, (_, i) =>
      fetchTrends(query(i + 2), signal),
    ),
  );
  return { ...first, items: [first, ...rest].flatMap((page) => page.items) };
}

// Prévisions Data/IA (ADR 0016) : `data` + `origin` (`cache` en repli)

export const fetchForecast = (trendId: number, geo: GeoCode, signal: Signal) =>
  unwrap(
    api.GET('/api/v1/trends/{trend_id}/forecast', {
      params: { path: { trend_id: trendId }, query: { geo } },
      signal,
    }),
  );

export const fetchScenarios = (trendId: number, geo: GeoCode, signal: Signal) =>
  unwrap(
    api.GET('/api/v1/trends/{trend_id}/scenarios', {
      params: { path: { trend_id: trendId }, query: { geo } },
      signal,
    }),
  );

export const fetchPriorities = (
  geo: GeoCode,
  segment: SegmentCode | undefined,
  signal: Signal,
) =>
  unwrap(
    api.GET('/api/v1/priorities', {
      params: { query: { geo, segment } },
      signal,
    }),
  );

export const fetchSignals = (geo: GeoCode, signal: Signal) =>
  unwrap(api.GET('/api/v1/signals', { params: { query: { geo } }, signal }));

/** `geo` : pays suiveur ; absent : tous les décollages. */
export const fetchRadar = (geo: GeoCode | undefined, signal: Signal) =>
  unwrap(
    api.GET('/api/v1/diffusion/radar', { params: { query: { geo } }, signal }),
  );

// IA générative : 503 sans Data/IA, jamais de cache

export const fetchAiHealth = (signal: Signal) =>
  unwrap(api.GET('/api/v1/ai/health', { signal }));

/** 20 à 60 s la première fois (LLM sur processeur). */
export const fetchInsight = (trendId: number, signal?: Signal) =>
  unwrap(
    api.GET('/api/v1/trends/{trend_id}/insight', {
      params: { path: { trend_id: trendId } },
      signal,
    }),
  );

/** 10 à 60 s avec le LLM ; `use_llm: false` : réponse calculée immédiate. */
export const ask = (body: AskCreate, signal: Signal) =>
  unwrap(api.POST('/api/v1/ask', { body, signal }));
