"""Routes Prévisions et IA : vrai cache CSV, Data/IA remplacée par des faux."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_assistant, get_forecast_cache, get_forecast_source
from app.clients.data_forecasts import DataTeamAssistant
from app.clients.fallback import FallbackForecastSource, UnavailableAssistant
from app.main import app
from tests.fakes import FailingSource
from tests.unit.test_data_forecasts import UBE, serve_routes
from tests.unit.test_data_trends import http


@pytest.fixture
def forecast_client(client: TestClient) -> Iterator[TestClient]:
    """Data/IA coupée : les prévisions viennent du cache, l'IA répond 503."""
    source = FallbackForecastSource(FailingSource(), get_forecast_cache())
    app.dependency_overrides |= {
        get_forecast_source: lambda: source,
        get_assistant: UnavailableAssistant,
    }
    yield client


def test_forecast_falls_back_on_cache(forecast_client: TestClient) -> None:
    response = forecast_client.get(
        f"/api/v1/trends/{UBE}/forecast", params={"geo": "WORLD"}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["origin"] == "cache"
    assert body["data"]["action"]["level"] == "act"


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/forecasts?geo=FR&horizon_months=6&confidence=medium",
        f"/api/v1/trends/{UBE}/scenarios",
        "/api/v1/diffusion/radar?geo=ES",
        "/api/v1/priorities?geo=FR&segment=boissons",
        "/api/v1/regions/europe/priorities",
        "/api/v1/signals?geo=FR",
        f"/api/v1/trends/{UBE}/countries",
        "/api/v1/reliability",
    ],
)
def test_every_forecast_route_answers_from_cache(
    forecast_client: TestClient, path: str
) -> None:
    response = forecast_client.get(path)

    assert response.status_code == 200
    assert response.json()["origin"] == "cache"


def test_unknown_flavor_is_404_and_bad_params_422(forecast_client: TestClient) -> None:
    unknown = forecast_client.get("/api/v1/trends/999/forecast")
    assert (unknown.status_code, unknown.json()["detail"]) == (
        404,
        "Arôme inconnu : 999",
    )
    for path in (
        "/api/v1/trends/ube/forecast",  # un slug n'est pas un identifiant
        "/api/v1/priorities?geo=XX",
        "/api/v1/forecasts?horizon_months=7",
    ):
        assert forecast_client.get(path).status_code == 422, path


def test_ai_routes_are_503_without_data_ai(forecast_client: TestClient) -> None:
    assert forecast_client.get("/api/v1/ai/health").status_code == 503
    assert forecast_client.get(f"/api/v1/trends/{UBE}/insight").status_code == 503
    response = forecast_client.post(
        "/api/v1/ask", json={"question": "Quoi en France ?"}
    )
    assert response.status_code == 503


def test_ask_is_relayed_and_validated(client: TestClient) -> None:
    assistant = DataTeamAssistant(http(serve_routes), llm_timeout=60)
    app.dependency_overrides[get_assistant] = lambda: assistant

    response = client.post("/api/v1/ask", json={"question": "Quoi ?", "use_llm": False})
    too_short = client.post("/api/v1/ask", json={"question": "ok"})

    assert response.status_code == 200
    assert response.json()["generated_by"] == "computed"
    assert response.json()["blocks"][0]["kind"] == "text"
    assert too_short.status_code == 422
