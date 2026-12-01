"""Prévisions et IA générative de l'API Data/IA (contrat v2.0.0).

Les réponses sont validées par les schémas de app/schemas/forecast.py et ai.py :
un champ absent ou d'un type inattendu → DataSourceUnavailableError (le cache
prend le relais pour les prévisions). Un 404 JSON reste un 404, avec la phrase
de Data/IA (arôme inconnu ou pas de prévision).
"""

import asyncio
from typing import Any

from pydantic import TypeAdapter

from app.clients.data_ai_http import DataAiHttp
from app.clients.data_trends import DataTeamTrendSource, parse_payload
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
from app.services.ports import Sourced


def _params(**values: str | None) -> dict[str, str]:
    """Paramètres de requête, sans les filtres absents."""
    return {key: value for key, value in values.items() if value is not None}


def _not_found(trend_id: int | str, geo: str | None = None) -> str:
    where = f" / {geo}" if geo else ""
    return f"Pas de prévision pour {trend_id}{where}"


class DataTeamForecastSource:
    """ForecastSource sur l'API Data/IA ; la date des données vient de /health."""

    def __init__(self, client: DataAiHttp) -> None:
        self._client = client
        self._status_source = DataTeamTrendSource(client)

    async def _get[T](
        self, path: str, shape: Any, params: dict[str, str], not_found: str | None
    ) -> Sourced[T]:
        payload, status = await asyncio.gather(
            self._client.get_json(path, params=params, not_found=not_found),
            self._status_source.data_status(),
        )
        return Sourced(
            parse_payload(TypeAdapter(shape).validate_python, payload), status
        )

    async def forecast(self, trend_id: int, geo: GeoCode) -> Sourced[ForecastCard]:
        path = f"/flavors/{trend_id}/forecast"
        return await self._get(
            path, ForecastCard, _params(geo=geo), _not_found(trend_id, geo)
        )

    async def forecasts(
        self, geo: GeoCode, horizon_months: HorizonMonths, confidence: Confidence | None
    ) -> Sourced[list[ForecastItem]]:
        params = _params(
            geo=geo, horizon_months=str(horizon_months), confidence=confidence
        )
        return await self._get("/forecasts", list[ForecastItem], params, None)

    async def scenarios(self, trend_id: int, geo: GeoCode) -> Sourced[ScenarioCard]:
        path = f"/flavors/{trend_id}/scenarios"
        return await self._get(
            path, ScenarioCard, _params(geo=geo), _not_found(trend_id, geo)
        )

    async def radar(self, geo: GeoCode | None) -> Sourced[list[RadarItem]]:
        return await self._get(
            "/diffusion/radar", list[RadarItem], _params(geo=geo), None
        )

    async def priorities(
        self, geo: GeoCode, segment: SegmentCode | None
    ) -> Sourced[Priorities]:
        params = _params(geo=geo, segment=segment)
        return await self._get("/priorities", Priorities, params, _not_found(geo))

    async def region_priorities(
        self, region: RegionCode, segment: SegmentCode | None
    ) -> Sourced[RegionPriorities]:
        path = f"/regions/{region}/priorities"
        return await self._get(path, RegionPriorities, _params(segment=segment), None)

    async def signals(self, geo: GeoCode) -> Sourced[Signals]:
        return await self._get("/signals", Signals, _params(geo=geo), _not_found(geo))

    async def countries(self, trend_id: int) -> Sourced[list[CountryForecast]]:
        path = f"/flavors/{trend_id}/countries"
        return await self._get(path, list[CountryForecast], {}, _not_found(trend_id))

    async def reliability(self) -> Sourced[Reliability]:
        return await self._get("/reliability", Reliability, {}, None)


class DataTeamAssistant:
    """AiAssistant sur l'API Data/IA : délai long (LLM sur CPU), jamais de repli."""

    def __init__(self, client: DataAiHttp, llm_timeout: float) -> None:
        self._client = client
        self._llm_timeout = llm_timeout

    async def health(self) -> AiHealth:
        payload = await self._client.get_json("/ai/health")
        return parse_payload(AiHealth.model_validate, payload)

    async def insight(
        self, trend_id: int, focus: InsightFocus, use_llm: bool
    ) -> Insight:
        payload = await self._client.get_json(
            f"/flavors/{trend_id}/insight",
            params={"focus": focus, "use_llm": str(use_llm).lower()},
            time_limit=self._llm_timeout,
            not_found=f"Arôme inconnu : {trend_id}",
        )
        return parse_payload(Insight.model_validate, payload)

    async def ask(self, question: str, use_llm: bool) -> AskRead:
        body = {"question": question, "use_llm": use_llm}
        payload = await self._client.post_json(
            "/ask", body, time_limit=self._llm_timeout
        )
        return parse_payload(AskRead.model_validate, payload)
