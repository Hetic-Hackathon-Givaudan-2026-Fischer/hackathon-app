"""Bascule entre deux sources (tendances, prévisions) ; modèle absent sans Data/IA."""

import logging
from collections.abc import Awaitable, Callable

from app.core.errors import DataSourceUnavailableError
from app.schemas.ai import AiHealth, AskRead, Insight, InsightFocus
from app.schemas.forecast import (
    Confidence,
    CountryForecast,
    ForecastCard,
    ForecastItem,
    GeoCode,
    HorizonMonths,
    Priorities,
    RadarItem,
    RegionCode,
    RegionPriorities,
    Reliability,
    ScenarioCard,
    SegmentCode,
    Signals,
)
from app.services.ports import (
    DataStatus,
    ForecastSource,
    ModelMetrics,
    SimulationInput,
    SimulationResult,
    Sourced,
    TrendRecord,
    TrendSource,
)

logger = logging.getLogger(__name__)


async def first_available[S, T](
    primary: S, fallback: S, call: Callable[[S], Awaitable[T]]
) -> T:
    """`call` sur `primary` ; sur `fallback` si `primary` est injoignable.

    Un NotFoundError de `primary` remonte tel quel : un arôme inconnu de l'API
    Data/IA n'est pas une panne.
    """
    try:
        return await call(primary)
    except DataSourceUnavailableError as exc:
        logger.warning("API Data/IA indisponible, bascule sur le CSV : %s", exc)
        return await call(fallback)


class FallbackTrendSource:
    """TrendSource : `primary` d'abord, `fallback` (CSV) si elle est injoignable."""

    def __init__(self, primary: TrendSource, fallback: TrendSource) -> None:
        self._primary = primary
        self._fallback = fallback

    async def data_status(self) -> DataStatus:
        return await self._call(lambda source: source.data_status())

    async def list_trends(self) -> Sourced[list[TrendRecord]]:
        return await self._call(lambda source: source.list_trends())

    async def get_trend(self, trend_id: int) -> Sourced[TrendRecord]:
        return await self._call(lambda source: source.get_trend(trend_id))

    async def _call[T](self, call: Callable[[TrendSource], Awaitable[T]]) -> T:
        return await first_available(self._primary, self._fallback, call)


class FallbackForecastSource:
    """ForecastSource : Data/IA d'abord, cache CSV si elle est injoignable."""

    def __init__(self, primary: ForecastSource, fallback: ForecastSource) -> None:
        self._primary = primary
        self._fallback = fallback

    async def _call[T](self, call: Callable[[ForecastSource], Awaitable[T]]) -> T:
        return await first_available(self._primary, self._fallback, call)

    async def forecast(self, trend_id: int, geo: GeoCode) -> Sourced[ForecastCard]:
        return await self._call(lambda s: s.forecast(trend_id, geo))

    async def forecasts(
        self, geo: GeoCode, horizon_months: HorizonMonths, confidence: Confidence | None
    ) -> Sourced[list[ForecastItem]]:
        return await self._call(lambda s: s.forecasts(geo, horizon_months, confidence))

    async def scenarios(self, trend_id: int, geo: GeoCode) -> Sourced[ScenarioCard]:
        return await self._call(lambda s: s.scenarios(trend_id, geo))

    async def radar(self, geo: GeoCode | None) -> Sourced[list[RadarItem]]:
        return await self._call(lambda s: s.radar(geo))

    async def priorities(
        self, geo: GeoCode, segment: SegmentCode | None
    ) -> Sourced[Priorities]:
        return await self._call(lambda s: s.priorities(geo, segment))

    async def region_priorities(
        self, region: RegionCode, segment: SegmentCode | None
    ) -> Sourced[RegionPriorities]:
        return await self._call(lambda s: s.region_priorities(region, segment))

    async def signals(self, geo: GeoCode) -> Sourced[Signals]:
        return await self._call(lambda s: s.signals(geo))

    async def countries(self, trend_id: int) -> Sourced[list[CountryForecast]]:
        return await self._call(lambda s: s.countries(trend_id))

    async def reliability(self) -> Sourced[Reliability]:
        return await self._call(lambda s: s.reliability())


NOT_CONFIGURED = "API Data/IA non configurée"


class UnavailableModelMetrics:
    """ModelMetricsSource quand aucun modèle n'est joignable (DATA_AI_URL vide)."""

    def __init__(self, reason: str = NOT_CONFIGURED) -> None:
        self._reason = reason

    async def model_metrics(self) -> ModelMetrics:
        raise DataSourceUnavailableError(self._reason)


class UnavailableSimulator:
    """PerennitySimulator sans API Data/IA : le CSV n'a pas de modèle (→ 503)."""

    def __init__(self, reason: str = NOT_CONFIGURED) -> None:
        self._reason = reason

    async def simulate(self, inputs: SimulationInput) -> SimulationResult:
        raise DataSourceUnavailableError(self._reason)


class UnavailableAssistant:
    """AiAssistant sans API Data/IA : aucun LLM chez nous, aucun cache (→ 503)."""

    def __init__(self, reason: str = NOT_CONFIGURED) -> None:
        self._reason = reason

    async def health(self) -> AiHealth:
        raise DataSourceUnavailableError(self._reason)

    async def insight(
        self, trend_id: int, focus: InsightFocus, use_llm: bool
    ) -> Insight:
        raise DataSourceUnavailableError(self._reason)

    async def ask(self, question: str, use_llm: bool) -> AskRead:
        raise DataSourceUnavailableError(self._reason)
