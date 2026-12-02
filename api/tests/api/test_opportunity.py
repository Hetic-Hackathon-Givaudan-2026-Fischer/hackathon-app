"""Route du rapport d'opportunité : PDF en pièce jointe, 404 sans arôme."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_assistant, get_forecast_cache, get_forecast_source
from app.clients.fallback import UnavailableAssistant
from app.main import app
from tests.fakes import FakeTrendSource
from tests.unit.test_data_forecasts import UBE
from tests.unit.test_opportunity_service import UBE_TREND


@pytest.fixture
def trend_source() -> FakeTrendSource:
    return FakeTrendSource([UBE_TREND], origin="data_ai")


@pytest.fixture
def report_client(client: TestClient) -> Iterator[TestClient]:
    """Prévisions du cache, IA coupée : le rapport sort sans analyse."""
    app.dependency_overrides |= {
        get_forecast_source: get_forecast_cache,
        get_assistant: UnavailableAssistant,
    }
    yield client


def test_report_is_a_pdf_attachment(report_client: TestClient) -> None:
    response = report_client.get(f"/api/v1/trends/{UBE}/opportunity-report")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"] == (
        'attachment; filename="rapport-opportunite-ube.pdf"'
    )
    assert response.content.startswith(b"%PDF")


def test_unknown_trend_is_404(report_client: TestClient) -> None:
    response = report_client.get("/api/v1/trends/9999/opportunity-report")

    assert response.status_code == 404
