"""Rapport d'opportunité : contenu rédigé depuis le vrai cache, IA facultative."""

import json
from dataclasses import replace
from datetime import date
from pathlib import Path

import pytest

from app.api.deps import get_forecast_cache
from app.clients.fallback import UnavailableAssistant
from app.schemas.ai import Insight
from app.services import french
from app.services.opportunity import OpportunityReportService, build_content, filename
from app.services.ports import OpportunityContent
from tests.fakes import FakeTrendSource, make_trend, with_product_types
from tests.unit.test_data_forecasts import UBE

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "data_ai"
TODAY = date(2026, 12, 2)
UBE_TREND = with_product_types(replace(make_trend("ube"), id=UBE), "boissons")


def insight() -> Insight:
    payload = json.loads((FIXTURES / "insight_ube.json").read_text())
    return Insight.model_validate(payload)


class RecordingRenderer:
    def __init__(self) -> None:
        self.contents: list[OpportunityContent] = []

    def render(self, content: OpportunityContent) -> bytes:
        self.contents.append(content)
        return b"%PDF-test"


async def test_content_reads_verdict_proofs_and_last_12_months() -> None:
    forecast = await get_forecast_cache().forecast(UBE, "WORLD")

    content = build_content(UBE_TREND, forecast, insight(), TODAY)

    assert content.level_label == "Opportunité immédiate"
    values = [fact.value for fact in content.facts]
    assert values == ["Durable · 86,9\u00a0%", "+66\u00a0%", "205 produits"]
    assert content.chart and len(content.chart.history) == 12
    assert content.chart.start_label == "nov. 2025"
    assert content.horizons[1].range_80 == "-31\u00a0% à +45\u00a0%"
    assert content.insight and content.insight.byline.startswith("Texte modèle")
    assert [outlet.label for outlet in content.outlets] == ["Boissons"]
    assert "2 déc. 2026" in content.footer


async def test_report_without_ai_still_renders() -> None:
    renderer = RecordingRenderer()
    service = OpportunityReportService(
        FakeTrendSource([UBE_TREND]),
        get_forecast_cache(),
        UnavailableAssistant(),
        renderer,
    )

    report = await service.report(UBE, "WORLD")

    assert report.content == b"%PDF-test"
    assert report.filename == "rapport-opportunite-ube.pdf"
    assert renderer.contents[0].insight is None


def test_filename_keeps_only_safe_characters() -> None:
    assert filename('Thé "vert"/x') == "rapport-opportunite-th-vert-x.pdf"
    assert filename("") == "rapport-opportunite-arome.pdf"


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (french.change(-0.309), "-31\u00a0%"),
        (french.times(2.9999), "\u00d73"),
        (french.times(1.46), "\u00d71,5"),
        (french.month("2026-13"), "2026-13"),
        (french.add_months("2026-11", 3), "2027-02"),
    ],
)
def test_french_formats(value: str, expected: str) -> None:
    assert value == expected
