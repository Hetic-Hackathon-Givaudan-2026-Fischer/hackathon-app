// Appels de nos routes v1 : chemins, paramètres et réponses vérifiés par `tsc`.
import { api, unwrap } from './client';
import {
  GROWTH_INDICATOR,
  type AskCreate,
  type GeoCode,
  type SegmentCode,
  PAGE_SIZE_MAX,
  type TrendListQuery,
  type TrendListRead,
} from './types';

type Signal = AbortSignal;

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

export const fetchTrendReport = (trendId: number, signal: Signal) =>
  unwrap(
    api.GET('/api/v1/report/trends/{trend_id}', {
      params: { path: { trend_id: trendId } },
      signal,
    }),
  );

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

/** Rapport d'opportunité (ADR 0023) : le PDF et son nom (`Content-Disposition`). */
export async function fetchOpportunityReport(trendId: number, geo: GeoCode) {
  const call = api.GET('/api/v1/trends/{trend_id}/opportunity-report', {
    params: { path: { trend_id: trendId }, query: { geo } },
    parseAs: 'blob',
  });
  const [blob, { response }] = await Promise.all([unwrap(call), call]);
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1];
  return { blob, filename: filename ?? 'rapport-opportunite.pdf' };
}
