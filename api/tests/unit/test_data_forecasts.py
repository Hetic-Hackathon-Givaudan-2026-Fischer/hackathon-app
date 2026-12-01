"""Prévisions et IA de Data/IA sur les réponses de tests/fixtures/data_ai/."""

import json

import httpx
import pytest

from app.clients.data_forecasts import DataTeamAssistant, DataTeamForecastSource
from app.core.errors import DataSourceUnavailableError, NotFoundError
from tests.unit.test_data_trends import DATA_DATE, fixture, http

UBE, PITAYA = 13, 22  # identifiants entiers Data/IA
ROUTES = {
    "/api/v2/health": "health.json",
    f"/api/v2/flavors/{UBE}/forecast": "forecast_ube.json",
    f"/api/v2/flavors/{UBE}/insight": "insight_ube.json",
    "/api/v2/ask": "ask.json",
    "/api/v2/ai/health": "ai_health.json",
}
NO_FORECAST = {"detail": "Pas de prévision pour Pitaya / FR", "code": "no_forecast"}


def serve_routes(request: httpx.Request) -> httpx.Response:
    name = ROUTES.get(request.url.path)
    if name is None:
        return httpx.Response(404, json=NO_FORECAST)
    return httpx.Response(200, json=fixture(name))


async def test_forecast_is_read_with_data_date() -> None:
    result = await DataTeamForecastSource(http(serve_routes)).forecast(UBE, "WORLD")

    assert result.status.origin == "data_ai"
    assert result.status.data_date == DATA_DATE
    assert (result.value.flavor_id, result.value.action.level) == (UBE, "act")
    assert result.value.segment and result.value.segment.all[0].share == 0.444


async def test_json_404_keeps_data_ai_detail() -> None:
    """La phrase de Data/IA dit si l'arôme est inconnu ou sans prévision."""
    with pytest.raises(NotFoundError, match="Pas de prévision pour Pitaya / FR"):
        await DataTeamForecastSource(http(serve_routes)).forecast(PITAYA, "FR")


async def test_unexpected_format_is_unavailable() -> None:
    def broken(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/health"):
            return serve_routes(request)
        return httpx.Response(200, json={"flavor_id": UBE})

    with pytest.raises(DataSourceUnavailableError, match="format inattendu"):
        await DataTeamForecastSource(http(broken)).forecast(UBE, "WORLD")


async def test_assistant_forwards_options_with_llm_timeout() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return serve_routes(request)

    assistant = DataTeamAssistant(http(handler), llm_timeout=60)
    insight = await assistant.insight(UBE, "business", use_llm=False)
    answer = await assistant.ask("Quels arômes en France ?", use_llm=False)

    assert (insight.flavor_id, insight.generated_by) == (UBE, "fallback")
    assert answer.generated_by == "computed" and answer.facts
    assert seen[0].url.params["focus"] == "business"
    assert seen[0].url.params["use_llm"] == "false"
    assert seen[0].extensions["timeout"]["read"] == 60
    assert json.loads(seen[1].content)["use_llm"] is False
    assert (await assistant.health()).model_installed is False
